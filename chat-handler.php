<?php
/* ============================================================
   ARKUM TECH — ON-SITE CHAT HANDLER
   Receives {name, phone, message, page} from js/chat-widget.js,
   delivers it to the owner's Telegram (via the bot) AND to info@ by email,
   and keeps a backup copy above public_html.
   SECRETS: ../arkum_config.php  =>  <?php return ['token'=>'..','owner_chat_id'=>123,'secret'=>'..'];
   ============================================================ */
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$RECIPIENT = 'info@arkumtech.com';
$FROM      = 'no-reply@arkumtech.com';

function out($ok, $msg, $code = 200) { http_response_code($code); echo json_encode(['ok' => $ok, 'message' => $msg], JSON_UNESCAPED_UNICODE); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(false, 'Method not allowed', 405);

$data = json_decode(file_get_contents('php://input'), true);
if (!is_array($data)) out(false, 'Bad request', 400);
if (!empty($data['company_website'])) out(true, 'OK'); // honeypot

function clean($v, $max) { $v = is_string($v) ? trim($v) : ''; $v = str_replace(["\r", "\0"], '', $v); return mb_substr($v, 0, $max); }
function oneline($v) { return preg_replace('/[\r\n]+/', ' ', $v); }

$name    = oneline(clean($data['name']  ?? '', 80));
$phone   = oneline(clean($data['phone'] ?? '', 30));
$message = clean($data['message'] ?? '', 3000);
$page    = oneline(clean($data['page']  ?? '', 200));

$digits = preg_replace('/\D+/', '', $phone);
if (mb_strlen($name) < 2)                         out(false, 'اكتب اسمك من فضلك.', 422);
if (strlen($digits) < 8 || strlen($digits) > 15 || !preg_match('/^[\d\s\-+()]+$/', $phone)) out(false, 'اكتب رقم هاتف صحيح.', 422);
if (mb_strlen($message) < 3)                      out(false, 'اكتب طلبك أو استفسارك.', 422);

// rate limit: 1 msg / 10s and 8 msgs / hour per IP
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rl = sys_get_temp_dir() . '/arkum_chat_' . md5($ip);
$hits = is_file($rl) ? array_filter(array_map('intval', explode(',', (string)@file_get_contents($rl))), fn($t) => $t > time() - 3600) : [];
if ($hits && (time() - max($hits)) < 10) out(false, 'انتظر لحظات قبل إرسال رسالة أخرى.', 429);
if (count($hits) >= 8) out(false, 'تجاوزت الحد المسموح. راسلنا على info@arkumtech.com', 429);
$hits[] = time(); @file_put_contents($rl, implode(',', $hits), LOCK_EX);

$body = "رسالة جديدة من شات الموقع\n------------------------------\n"
      . "الاسم:   $name\nالهاتف:  $phone\nالصفحة:  " . ($page ?: '-') . "\n\nالرسالة:\n$message\n"
      . "------------------------------\nIP: $ip | " . date('Y-m-d H:i:s') . "\n";

@file_put_contents(dirname(__DIR__) . '/arkum_leads.log', "=== " . date('c') . " (chat) ===\n$body\n", FILE_APPEND | LOCK_EX);

// 1) Telegram to owner
$tgOk = false;
$cfgFile = dirname(__DIR__) . '/arkum_config.php';
$cfg = is_file($cfgFile) ? include $cfgFile : null;
if (is_array($cfg) && !empty($cfg['token']) && !empty($cfg['owner_chat_id'])) {
  $ch = curl_init('https://api.telegram.org/bot' . $cfg['token'] . '/sendMessage');
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8,
    CURLOPT_POSTFIELDS => ['chat_id' => $cfg['owner_chat_id'], 'text' => "💬 " . $body]]);
  $res = json_decode((string)curl_exec($ch), true); curl_close($ch);
  $tgOk = !empty($res['ok']);
}

// 2) Email
$headers  = "From: Arkum Tech <$FROM>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n";
$mailOk = @mail($RECIPIENT, '=?UTF-8?B?' . base64_encode("[شات الموقع] $name — $phone") . '?=', $body, $headers, '-f' . $FROM);

if (!$tgOk && !$mailOk) out(false, 'تعذّر الإرسال. راسلنا على info@arkumtech.com', 500);
out(true, 'تم');
