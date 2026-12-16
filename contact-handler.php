<?php
/* ============================================================
   ARKUM TECH — CONTACT / QUOTE FORM HANDLER (cPanel / PHP)
   POST multipart/form-data (or JSON): name, phone*, email, service*, message*, files[]
   Delivers to info@ (with attachments) + owner's Telegram, and keeps a backup log.
   TO CHANGE THE RECEIVING EMAIL: edit $RECIPIENT. FROM must be an address on this domain.
   ============================================================ */
require __DIR__ . '/includes/chat-lib.php';
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$RECIPIENT = 'info@arkumtech.com'; $FROM = 'no-reply@arkumtech.com';
function out($ok, $msg, $code = 200) { http_response_code($code); echo json_encode(['ok' => $ok, 'message' => $msg], JSON_UNESCAPED_UNICODE); exit; }
if ($_SERVER['REQUEST_METHOD'] === 'GET') { echo json_encode(['ok' => true] + ak_limits()); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(false, 'Method not allowed', 405);

$data = $_POST;
if (!$data && stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') === 0) $data = json_decode(file_get_contents('php://input'), true) ?: [];
if (!empty($data['company_website'])) out(true, 'OK'); // honeypot

function clean($v, $max) { $v = is_string($v) ? trim($v) : ''; $v = str_replace(["\r", "\0"], '', $v); return mb_substr($v, 0, $max); }
function oneline($v) { return preg_replace('/[\r\n]+/', ' ', $v); }

$name = oneline(clean($data['name'] ?? '', 100)); $email = oneline(clean($data['email'] ?? '', 150));
$phone = oneline(clean($data['phone'] ?? '', 40)); $service = oneline(clean($data['service'] ?? '', 100));
$message = clean($data['message'] ?? '', 4000);

$up = ak_collect_files('files'); if (!$up['ok']) out(false, $up['error'], 422); $files = $up['files'];

$digits = preg_replace('/\D+/', '', $phone);
if (mb_strlen($name) < 2) out(false, 'اكتب اسمك من فضلك.', 422);
if (strlen($digits) < 8 || strlen($digits) > 15 || !preg_match('/^[\d\s\-+()]+$/', $phone)) out(false, 'اكتب رقم هاتف صحيح.', 422);
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) out(false, 'اكتب بريداً إلكترونياً صحيحاً.', 422);
if ($service === '') out(false, 'اختر الخدمة المطلوبة.', 422);
if (mb_strlen($message) < 10) out(false, 'اكتب وصفاً مختصراً للمشروع.', 422);

$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown'; $lock = sys_get_temp_dir() . '/arkum_rl_' . md5($ip);
if (file_exists($lock) && (time() - filemtime($lock)) < 20) out(false, 'انتظر لحظات قبل الإرسال مرة أخرى.', 429);
@touch($lock);

$body = "طلب جديد من فورم الموقع\n------------------------------\nالاسم:   $name\nالهاتف:  $phone\nالبريد:  " . ($email ?: 'غير مذكور') . "\nالخدمة:  $service\n\nالتفاصيل:\n$message\n"
      . ak_files_summary($files) . "\n------------------------------\nIP: $ip | " . date('Y-m-d H:i:s') . "\n";
@file_put_contents(dirname(__DIR__) . '/arkum_leads.log', "=== " . date('c') . " (form) ===\n$body\n", FILE_APPEND | LOCK_EX);

$tgOk = false; $cfg = ak_config();
if ($cfg) {
  $tg = "📨 طلب جديد من فورم الموقع\n\n👤 الاسم: $name\n📞 الهاتف: \u{2066}$phone\u{2069}\n" . ($email ? "✉️ البريد: \u{2066}$email\u{2069}\n" : '') . "🛠 الخدمة: $service\n\n📝 التفاصيل:\n$message" . ($files ? "\n\n📎 مرفقات: " . count($files) : '');
  [$tgOk, $ids] = ak_deliver_telegram($cfg, $tg, $files); if ($tgOk) ak_remember($ids, 'form');
}
$mailOk = ak_mail($RECIPIENT, $FROM, "[طلب عرض سعر] $service — $name", $body, $files, $email ? "$name <$email>" : '');
if (!$tgOk && !$mailOk) out(false, 'تعذّر الإرسال حالياً.', 500);
out(true, 'تم الاستلام');
