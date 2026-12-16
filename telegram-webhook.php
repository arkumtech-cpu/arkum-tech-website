<?php
/* ============================================================
   ARKUM TECH — TELEGRAM BOT WEBHOOK (owner replies -> site chat)
   The owner presses "Reply" on a chat notification in Telegram; the reply is
   stored for that visitor session and shown in the on-site chat (chat-poll.php).
   Secrets: ../arkum_config.php (token, owner_chat_id, secret). Not committed.
   ============================================================ */
$cfgFile = dirname(__DIR__) . '/arkum_config.php';
$cfg = is_file($cfgFile) ? include $cfgFile : null;
if (!is_array($cfg) || empty($cfg['token']) || empty($cfg['secret'])) { http_response_code(503); exit; }
if (!hash_equals($cfg['secret'], $_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? '')) { http_response_code(403); exit; }

$u = json_decode(file_get_contents('php://input'), true);
$msg = $u['message'] ?? null;
if (!$msg || !isset($msg['chat']['id'])) { echo 'ok'; exit; }

function tg($cfg, $text, $chat, $reply = null) {
  $p = ['chat_id' => $chat, 'text' => $text]; if ($reply) $p['reply_to_message_id'] = $reply;
  $ch = curl_init('https://api.telegram.org/bot' . $cfg['token'] . '/sendMessage');
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $p, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8]);
  curl_exec($ch); curl_close($ch);
}
$chat = $msg['chat']['id'];
if ((int)$chat !== (int)($cfg['owner_chat_id'] ?? 0)) {               // anyone else: internal bot
  tg($cfg, 'هذا البوت للاستخدام الداخلي. للتواصل مع أركوم تك استخدم الشات في موقعنا: https://arkumtech.com', $chat);
  echo 'ok'; exit;
}
$text = trim($msg['text'] ?? '');
$to = $msg['reply_to_message']['message_id'] ?? null;
$dir = dirname(__DIR__) . '/arkum_chat';
$map = is_file("$dir/map.json") ? json_decode((string)file_get_contents("$dir/map.json"), true) : [];
if (!$to || !isset($map[$to]) || $text === '') {
  tg($cfg, 'للرد على زائر: اضغط Reply على رسالته (نصياً) واكتب ردك.', $chat, $msg['message_id']);
  echo 'ok'; exit;
}
$sid = $map[$to]; if (!preg_match('/^[a-f0-9]{24}$/', $sid)) { echo 'ok'; exit; }
$f = "$dir/s_$sid.json";
$fh = fopen($f, 'c+'); flock($fh, LOCK_EX);
$all = json_decode((string)stream_get_contents($fh), true); if (!is_array($all)) $all = [];
$id = $all ? end($all)['id'] + 1 : 1;
$all[] = ['id' => $id, 'text' => mb_substr($text, 0, 2000), 't' => time()];
$all = array_slice($all, -100);
ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode($all, JSON_UNESCAPED_UNICODE)); fflush($fh); flock($fh, LOCK_UN); fclose($fh);
tg($cfg, '✅ وصل ردك للزائر (يظهر له في شات الموقع).', $chat, $msg['message_id']);
echo 'ok';
