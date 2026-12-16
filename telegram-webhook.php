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
$text = trim($msg['text'] ?? ($msg['caption'] ?? ''));
$to = $msg['reply_to_message']['message_id'] ?? null;
$dir = dirname(__DIR__) . '/arkum_chat';
$map = is_file("$dir/map.json") ? json_decode((string)file_get_contents("$dir/map.json"), true) : [];
$hasFile = !empty($msg['photo']) || !empty($msg['document']) || !empty($msg['voice']) || !empty($msg['audio']);
if ($to && isset($map[$to]) && $map[$to] === 'form') {
  tg($cfg, 'هذا الطلب جاء من فورم الموقع (وليس الشات). تواصل مع العميل على هاتفه أو بريده المذكور في الطلب.', $chat, $msg['message_id']);
  echo 'ok'; exit;
}
if (!$to || !isset($map[$to]) || ($text === '' && !$hasFile)) {
  tg($cfg, 'للرد على زائر: اضغط Reply على رسالته (نصياً) واكتب ردك.', $chat, $msg['message_id']);
  echo 'ok'; exit;
}
$sid = $map[$to]; if (!preg_match('/^[a-f0-9]{24}$/', $sid)) { echo 'ok'; exit; }
$f = "$dir/s_$sid.json";
$fh = fopen($f, 'c+'); flock($fh, LOCK_EX);
$all = json_decode((string)stream_get_contents($fh), true); if (!is_array($all)) $all = [];
$id = $all ? end($all)['id'] + 1 : 1;
$entry = ['id' => $id, 'text' => mb_substr($text, 0, 2000), 't' => time()];
if ($hasFile) {                                   // owner sent a photo/file: download it from Telegram and store it for this visitor
  $fid = null; $fname = 'file'; $kind = 'file';
  if (!empty($msg['photo'])) { $ph = end($msg['photo']); $fid = $ph['file_id']; $fname = 'photo.jpg'; $kind = 'img'; }
  elseif (!empty($msg['document'])) { $fid = $msg['document']['file_id']; $fname = $msg['document']['file_name'] ?? 'file'; }
  elseif (!empty($msg['voice'])) { $fid = $msg['voice']['file_id']; $fname = 'voice.ogg'; }
  elseif (!empty($msg['audio'])) { $fid = $msg['audio']['file_id']; $fname = $msg['audio']['file_name'] ?? 'audio.mp3'; }
  $ext = strtolower(pathinfo($fname, PATHINFO_EXTENSION));
  $okExt = ['jpg','jpeg','png','webp','gif','pdf','doc','docx','xls','xlsx','ppt','pptx','txt','csv','zip','ogg','oga','mp3','m4a','mp4'];
  $fi = $fid ? json_decode((string)@file_get_contents('https://api.telegram.org/bot' . $cfg['token'] . '/getFile?file_id=' . urlencode($fid)), true) : null;
  if ($fi && !empty($fi['ok']) && in_array($ext, $okExt, true) && ($fi['result']['file_size'] ?? 0) < 15 * 1048576) {
    $bin = @file_get_contents('https://api.telegram.org/file/bot' . $cfg['token'] . '/' . $fi['result']['file_path']);
    if ($bin !== false) {
      if (!is_dir("$dir/files")) @mkdir("$dir/files", 0700, true);
      $stored = bin2hex(random_bytes(10)) . '.' . $ext; file_put_contents("$dir/files/$stored", $bin);
      $entry['file'] = ['f' => $stored, 'n' => mb_substr(preg_replace('/[^\p{L}\p{N}._\- ]+/u', '_', $fname), 0, 80), 'k' => in_array($ext, ['jpg','jpeg','png','webp','gif'], true) ? 'img' : 'file'];
    }
  }
  if (empty($entry['file']) && $entry['text'] === '') { tg($cfg, 'تعذّر إرسال هذا الملف (النوع غير مدعوم أو كبير). جرّب صورة أو PDF أقل من 15 ميجا.', $chat, $msg['message_id']); echo 'ok'; exit; }
}
$all[] = $entry;
$all = array_slice($all, -100);
ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode($all, JSON_UNESCAPED_UNICODE)); fflush($fh); flock($fh, LOCK_UN); fclose($fh);
tg($cfg, '✅ وصل ردك للزائر (يظهر له في شات الموقع).', $chat, $msg['message_id']);
echo 'ok';
