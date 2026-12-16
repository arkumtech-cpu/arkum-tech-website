<?php
/* ============================================================
   ARKUM TECH — ON-SITE CHAT HANDLER
   POST (multipart/form-data): sid, name, phone, message, page, loc, files[]
   GET  ?limits=1 -> upload limits for the widget
   Delivers to owner's Telegram bot + info@ email; keeps a backup log + the files above public_html.
   SECRETS: ../arkum_config.php (token, owner_chat_id, secret). Not in the repo.
   ============================================================ */
require __DIR__ . '/includes/chat-lib.php';
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$RECIPIENT = 'info@arkumtech.com'; $FROM = 'no-reply@arkumtech.com';
function out($ok, $msg, $code = 200, $extra = []) { http_response_code($code); echo json_encode(array_merge(['ok' => $ok, 'message' => $msg], $extra), JSON_UNESCAPED_UNICODE); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'GET') { echo json_encode(['ok' => true] + ak_limits()); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(false, 'Method not allowed', 405);

$data = $_POST;
if (!$data && stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') === 0) $data = json_decode(file_get_contents('php://input'), true) ?: [];
if (!empty($data['company_website'])) out(true, 'OK'); // honeypot

function clean($v, $max) { $v = is_string($v) ? trim($v) : ''; $v = str_replace(["\r", "\0"], '', $v); return mb_substr($v, 0, $max); }
function oneline($v) { return preg_replace('/[\r\n]+/', ' ', $v); }

$name = oneline(clean($data['name'] ?? '', 80)); $phone = oneline(clean($data['phone'] ?? '', 30));
$message = clean($data['message'] ?? '', 3000); $page = oneline(clean($data['page'] ?? '', 200));
$sid = is_string($data['sid'] ?? null) ? $data['sid'] : ''; if (!preg_match('/^[a-f0-9]{24}$/', $sid)) $sid = bin2hex(random_bytes(12));
$loc = clean($data['loc'] ?? '', 40); if (!preg_match('/^-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?$/', $loc)) $loc = '';

$up = ak_collect_files('files');
if (!$up['ok']) out(false, $up['error'], 422);
$files = $up['files'];

$digits = preg_replace('/\D+/', '', $phone);
if (mb_strlen($name) < 2) out(false, 'اكتب اسمك من فضلك.', 422);
if (strlen($digits) < 8 || strlen($digits) > 15 || !preg_match('/^[\d\s\-+()]+$/', $phone)) out(false, 'اكتب رقم هاتف صحيح.', 422);
if (mb_strlen($message) < 3 && !$files && !$loc) out(false, 'اكتب طلبك أو أرفق ملفاً.', 422);

// rate limit: 1 msg / 6s and 12 msgs / hour per IP
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown'; $rl = sys_get_temp_dir() . '/arkum_chat_' . md5($ip);
$hits = is_file($rl) ? array_filter(array_map('intval', explode(',', (string)@file_get_contents($rl))), fn($t) => $t > time() - 3600) : [];
if ($hits && (time() - max($hits)) < 6) out(false, 'انتظر لحظات قبل إرسال رسالة أخرى.', 429);
if (count($hits) >= 12) out(false, 'تجاوزت الحد المسموح. راسلنا على info@arkumtech.com', 429);
$hits[] = time(); @file_put_contents($rl, implode(',', $hits), LOCK_EX);

$locLine = $loc ? "📍 الموقع: https://maps.google.com/?q=$loc\n" : '';
$pageLabel = ($page === '' || $page === '/') ? 'الرئيسية' : ltrim($page, '/');
$tgText = "💬 رسالة جديدة من شات الموقع\n\n👤 الاسم: $name\n📞 الهاتف: \u{2066}$phone\u{2069}\n📄 الصفحة: \u{2066}$pageLabel\u{2069}\n"
        . $locLine . ($message !== '' ? "\n📝 الرسالة:\n$message\n" : '') . ($files ? "\n📎 مرفقات: " . count($files) . "\n" : '')
        . "\n↩️ للرد داخل الموقع: اضغط Reply على هذه الرسالة واكتب ردك (أو أرسل صورة/ملف).";
$body = "رسالة جديدة من شات الموقع\n------------------------------\nالاسم:   $name\nالهاتف:  $phone\nالصفحة:  " . ($page ?: '-') . "\n"
      . ($loc ? "الموقع:  https://maps.google.com/?q=$loc\n" : '') . "\nالرسالة:\n$message\n" . ak_files_summary($files) . "------------------------------\nIP: $ip | " . date('Y-m-d H:i:s') . "\n";
@file_put_contents(dirname(__DIR__) . '/arkum_leads.log', "=== " . date('c') . " (chat) ===\n$body\n", FILE_APPEND | LOCK_EX);

$tgOk = false; $cfg = ak_config();
if ($cfg) { [$tgOk, $ids] = ak_deliver_telegram($cfg, $tgText, $files); if ($tgOk) ak_remember($ids, $sid); }
$mailOk = ak_mail($RECIPIENT, $FROM, "[شات الموقع] $name — $phone", $body, $files);
if (!$tgOk && !$mailOk) out(false, 'تعذّر الإرسال. راسلنا على info@arkumtech.com', 500);
out(true, 'تم', 200, ['sid' => $sid, 'files' => count($files)]);
