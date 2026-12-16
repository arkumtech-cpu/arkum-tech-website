<?php
/* ============================================================
   ARKUM TECH — TELEGRAM BOT WEBHOOK  (@ArkumTechBot_bot)
   ------------------------------------------------------------
   Visitors message the bot -> forwarded to the owner's Telegram.
   Owner replies (Telegram "Reply" on the forwarded message) -> sent back to the visitor.

   SECRETS live OUTSIDE public_html in:  ../arkum_config.php  (never committed)
     <?php return ['token'=>'BOT_TOKEN','owner_chat_id'=>123456789,'secret'=>'random-string'];
   ============================================================ */
$cfgFile = dirname(__DIR__) . '/arkum_config.php';
$cfg = is_file($cfgFile) ? include $cfgFile : null;
if (!is_array($cfg) || empty($cfg['token']) || empty($cfg['secret'])) { http_response_code(503); exit; }

// Telegram sends our secret in this header — reject anything else
$hdr = $_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? '';
if (!hash_equals($cfg['secret'], $hdr)) { http_response_code(403); exit; }

$update = json_decode(file_get_contents('php://input'), true);
$msg = $update['message'] ?? null;
if (!$msg || !isset($msg['chat']['id'])) { echo 'ok'; exit; }

function tg($cfg, $method, $params) {
  $ch = curl_init('https://api.telegram.org/bot' . $cfg['token'] . '/' . $method);
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $params, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
  $r = curl_exec($ch); curl_close($ch);
  return json_decode((string)$r, true);
}
$mapFile = dirname(__DIR__) . '/arkum_tg_map.json';
function loadMap($f) { $m = is_file($f) ? json_decode(file_get_contents($f), true) : []; return is_array($m) ? $m : []; }
function saveMap($f, $m) { if (count($m) > 500) $m = array_slice($m, -500, null, true); file_put_contents($f, json_encode($m), LOCK_EX); }

$chatId = $msg['chat']['id'];
$text   = trim($msg['text'] ?? '');
$owner  = (int)($cfg['owner_chat_id'] ?? 0);

/* ---------- Owner side ---------- */
if ($owner && (int)$chatId === $owner) {
  $replyTo = $msg['reply_to_message']['message_id'] ?? null;
  $map = loadMap($mapFile);
  if ($replyTo && isset($map[$replyTo]) && $text !== '') {
    tg($cfg, 'sendMessage', ['chat_id' => $map[$replyTo], 'text' => $text]);
    tg($cfg, 'sendMessage', ['chat_id' => $owner, 'text' => '✅ تم إرسال ردك للعميل.', 'reply_to_message_id' => $msg['message_id']]);
  } else {
    tg($cfg, 'sendMessage', ['chat_id' => $owner, 'text' => 'للرد على عميل: اضغط Reply على رسالته واكتب ردك.']);
  }
  echo 'ok'; exit;
}

/* ---------- Visitor side ---------- */
if ($text === '/start') {
  tg($cfg, 'sendMessage', ['chat_id' => $chatId, 'text' => "أهلاً بك في أركوم تك 👋\nاكتب هنا طلبك أو استفسارك (نوع الخدمة، المكان، التفاصيل) وسيرد عليك فريقنا في أقرب وقت.\n\nيمكنك أيضاً مراسلتنا على: info@arkumtech.com"]);
  echo 'ok'; exit;
}
if ($text === '') {
  tg($cfg, 'sendMessage', ['chat_id' => $chatId, 'text' => 'من فضلك اكتب رسالتك نصاً.']);
  echo 'ok'; exit;
}

// rate limit: 1 message / 3s per chat
$lock = sys_get_temp_dir() . '/arkum_tg_' . md5((string)$chatId);
if (file_exists($lock) && (time() - filemtime($lock)) < 3) { echo 'ok'; exit; }
@touch($lock);

$from = $msg['from'] ?? [];
$who = trim(($from['first_name'] ?? '') . ' ' . ($from['last_name'] ?? ''));
$user = !empty($from['username']) ? ' (@' . $from['username'] . ')' : '';
$out = "📩 رسالة جديدة من الموقع\n👤 {$who}{$user}\n\n" . mb_substr($text, 0, 3500);

if ($owner) {
  $res = tg($cfg, 'sendMessage', ['chat_id' => $owner, 'text' => $out]);
  if (!empty($res['result']['message_id'])) {
    $map = loadMap($mapFile); $map[$res['result']['message_id']] = $chatId; saveMap($mapFile, $map);
  }
}
@file_put_contents(dirname(__DIR__) . '/arkum_leads.log', "=== " . date('c') . " (telegram) ===\n$who$user: $text\n\n", FILE_APPEND | LOCK_EX);
tg($cfg, 'sendMessage', ['chat_id' => $chatId, 'text' => 'وصلتنا رسالتك ✅ سنرد عليك هنا في أقرب وقت.']);
echo 'ok';
