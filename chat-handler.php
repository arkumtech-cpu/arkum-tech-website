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

function out($ok, $msg, $code = 200) { http_response_code($code); echo json_encode(['ok' => $ok, 'message' => $msg, 'sid' => $GLOBALS['sid'] ?? null], JSON_UNESCAPED_UNICODE); exit; }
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
$sid     = is_string($data['sid'] ?? null) ? $data['sid'] : '';
if (!preg_match('/^[a-f0-9]{24}$/', $sid)) $sid = bin2hex(random_bytes(12));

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

// 1) Telegram to owner (clean RTL-friendly layout; owner replies with Telegram "Reply")
$pageLabel = $page === '' || $page === '/' ? 'الرئيسية' : ltrim($page, '/');
$tgText = "💬 رسالة جديدة من شات الموقع\n\n"
        . "👤 الاسم: $name\n"
        . "📞 الهاتف: \u{2066}$phone\u{2069}\n"
        . "📄 الصفحة: \u{2066}$pageLabel\u{2069}\n\n"
        . "📝 الرسالة:\n$message\n\n"
        . "↩️ للرد داخل الموقع: اضغط Reply على هذه الرسالة واكتب ردك.";
$tgOk = false;
$cfgFile = dirname(__DIR__) . '/arkum_config.php';
$cfg = is_file($cfgFile) ? include $cfgFile : null;
if (is_array($cfg) && !empty($cfg['token']) && !empty($cfg['owner_chat_id'])) {
  $ch = curl_init('https://api.telegram.org/bot' . $cfg['token'] . '/sendMessage');
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8,
    CURLOPT_POSTFIELDS => ['chat_id' => $cfg['owner_chat_id'], 'text' => $tgText]]);
  $res = json_decode((string)curl_exec($ch), true); curl_close($ch);
  $tgOk = !empty($res['ok']);
  if ($tgOk && !empty($res['result']['message_id'])) {            // remember which visitor this message belongs to
    $dir = dirname(__DIR__) . '/arkum_chat'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $mf = $dir . '/map.json'; $map = is_file($mf) ? json_decode((string)file_get_contents($mf), true) : []; if (!is_array($map)) $map = [];
    $map[$res['result']['message_id']] = $sid; if (count($map) > 1000) $map = array_slice($map, -1000, null, true);
    @file_put_contents($mf, json_encode($map), LOCK_EX);
  }
}

// 2) Email
$headers  = "From: Arkum Tech <$FROM>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n";
$mailOk = @mail($RECIPIENT, '=?UTF-8?B?' . base64_encode("[شات الموقع] $name — $phone") . '?=', $body, $headers, '-f' . $FROM);

if (!$tgOk && !$mailOk) out(false, 'تعذّر الإرسال. راسلنا على info@arkumtech.com', 500);
out(true, 'تم', 200);
