<?php
/* ============================================================
   ARKUM TECH — shared helpers for chat-handler.php / contact-handler.php
   Uploads are validated (whitelist + real MIME sniff + size), stored OUTSIDE public_html
   in ../arkum_uploads/, then delivered to the owner (Telegram bot + email attachments).
   ============================================================ */

/* allowed extension => allowed sniffed MIME prefixes/values ('*' = any, only for formats finfo can't identify reliably) */
function ak_allowed_types() {
  $office = ['application/msword','application/vnd.ms-office','application/vnd.ms-excel','application/vnd.ms-powerpoint','application/CDFV2','application/x-ole-storage','application/zip','application/octet-stream','application/vnd.openxmlformats-officedocument'];
  return [
    'jpg'=>['image/jpeg'],'jpeg'=>['image/jpeg'],'png'=>['image/png'],'webp'=>['image/webp'],'gif'=>['image/gif'],
    'heic'=>['image/heic','image/heif','application/octet-stream'],'heif'=>['image/heic','image/heif','application/octet-stream'],
    'pdf'=>['application/pdf'],
    'doc'=>$office,'docx'=>$office,'xls'=>$office,'xlsx'=>$office,'ppt'=>$office,'pptx'=>$office,
    'txt'=>['text/plain','application/octet-stream'],'csv'=>['text/plain','text/csv','application/csv','application/octet-stream'],
    'zip'=>['application/zip','application/x-zip-compressed','application/octet-stream'],
    'rar'=>['application/x-rar','application/vnd.rar','application/x-rar-compressed','application/octet-stream'],
    '7z'=>['application/x-7z-compressed','application/octet-stream'],
    'dwg'=>['image/vnd.dwg','application/acad','application/octet-stream'],'dxf'=>['text/plain','image/vnd.dxf','application/dxf','application/octet-stream'],
    'mp3'=>['audio/','application/octet-stream'],'m4a'=>['audio/','video/mp4','application/octet-stream'],'ogg'=>['audio/','video/ogg','application/ogg'],'wav'=>['audio/'],
    'webm'=>['audio/','video/webm'],'mp4'=>['video/mp4','audio/mp4','application/octet-stream'],'mov'=>['video/quicktime','application/octet-stream'],
  ];
}
function ak_limits() {
  $toBytes = function ($v) { $v = trim((string)$v); $n = (float)$v; switch (strtolower(substr($v, -1))) { case 'g': $n *= 1024; case 'm': $n *= 1024; case 'k': $n *= 1024; } return (int)$n; };
  $up = $toBytes(ini_get('upload_max_filesize')); $post = $toBytes(ini_get('post_max_size'));
  $file  = min(15 * 1048576, $up ?: 15 * 1048576, $post ? $post - 262144 : 15 * 1048576);
  $total = min(25 * 1048576, $post ? $post - 262144 : 25 * 1048576);
  return ['max_file' => max($file, 0), 'max_total' => max($total, 0), 'max_files' => 5];
}
function ak_uploads_dir() { $d = dirname(__DIR__, 2) . '/arkum_uploads/' . date('Y-m'); if (!is_dir($d)) @mkdir($d, 0700, true); return $d; }

/* Returns ['ok'=>bool, 'error'=>string, 'files'=>[ ['path','name','mime','size','ext'] ]] */
function ak_collect_files($field = 'files') {
  $res = ['ok' => true, 'error' => '', 'files' => []];
  $lim = ak_limits();
  if (!empty($_SERVER['CONTENT_LENGTH']) && empty($_POST) && empty($_FILES) && stripos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/') === 0) {
    return ['ok' => false, 'error' => 'حجم المرفقات أكبر من المسموح. قلّل الحجم وحاول مرة أخرى.', 'files' => []];
  }
  if (empty($_FILES[$field])) return $res;
  $f = $_FILES[$field]; $names = (array)$f['name']; $n = count($names);
  if ($n > $lim['max_files']) return ['ok' => false, 'error' => 'الحد الأقصى ' . $lim['max_files'] . ' ملفات في الرسالة.', 'files' => []];
  $allowed = ak_allowed_types(); $total = 0; $fi = function_exists('finfo_open') ? finfo_open(FILEINFO_MIME_TYPE) : null;
  for ($i = 0; $i < $n; $i++) {
    $err = (array)$f['error']; if ($err[$i] === UPLOAD_ERR_NO_FILE) continue;
    if ($err[$i] !== UPLOAD_ERR_OK) return ['ok' => false, 'error' => 'تعذّر رفع أحد الملفات (قد يكون كبيراً جداً).', 'files' => []];
    $tmp = ((array)$f['tmp_name'])[$i]; $size = (int)((array)$f['size'])[$i];
    $orig = preg_replace('/[^\p{L}\p{N}._\- ]+/u', '_', basename((string)$names[$i])); $orig = mb_substr($orig, 0, 80);
    $ext = strtolower(pathinfo($orig, PATHINFO_EXTENSION));
    if (!isset($allowed[$ext])) return ['ok' => false, 'error' => 'نوع الملف غير مدعوم: ' . $orig, 'files' => []];
    if ($size <= 0 || $size > $lim['max_file']) return ['ok' => false, 'error' => 'الملف أكبر من الحد المسموح (' . round($lim['max_file'] / 1048576) . ' ميجا): ' . $orig, 'files' => []];
    $total += $size; if ($total > $lim['max_total']) return ['ok' => false, 'error' => 'إجمالي حجم الملفات أكبر من المسموح.', 'files' => []];
    if (!is_uploaded_file($tmp)) continue;
    $mime = $fi ? (string)finfo_file($fi, $tmp) : 'application/octet-stream';
    $okMime = false; foreach ($allowed[$ext] as $m) { if ($mime === $m || (substr($m, -1) === '/' && strpos($mime, $m) === 0) || (strpos($m, 'openxmlformats') !== false && strpos($mime, $m) === 0)) { $okMime = true; break; } }
    if (!$okMime) return ['ok' => false, 'error' => 'محتوى الملف لا يطابق نوعه: ' . $orig, 'files' => []];
    $dest = ak_uploads_dir() . '/' . bin2hex(random_bytes(6)) . '_' . preg_replace('/[^A-Za-z0-9._-]+/', '_', pathinfo($orig, PATHINFO_FILENAME)) . '.' . $ext;
    if (!@move_uploaded_file($tmp, $dest)) return ['ok' => false, 'error' => 'تعذّر حفظ الملف.', 'files' => []];
    $res['files'][] = ['path' => $dest, 'name' => $orig, 'mime' => $mime, 'size' => $size, 'ext' => $ext];
  }
  if ($fi) finfo_close($fi);
  return $res;
}

function ak_config() { $f = dirname(__DIR__, 2) . '/arkum_config.php'; $c = is_file($f) ? include $f : null; return (is_array($c) && !empty($c['token']) && !empty($c['owner_chat_id'])) ? $c : null; }

function ak_tg($cfg, $method, $params) {
  $ch = curl_init('https://api.telegram.org/bot' . $cfg['token'] . '/' . $method);
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $params, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 40]);
  $r = json_decode((string)curl_exec($ch), true); curl_close($ch); return is_array($r) ? $r : [];
}

/* Sends text + files to the owner's Telegram. Returns [bool ok, int[] messageIds] */
function ak_deliver_telegram($cfg, $text, $files) {
  $ids = []; $ok = false;
  $r = ak_tg($cfg, 'sendMessage', ['chat_id' => $cfg['owner_chat_id'], 'text' => mb_substr($text, 0, 4000)]);
  if (!empty($r['ok'])) { $ok = true; $ids[] = $r['result']['message_id']; }
  foreach ($files as $fl) {
    $isImg = in_array($fl['ext'], ['jpg', 'jpeg', 'png', 'webp'], true) && $fl['size'] <= 9 * 1048576;
    $m = $isImg ? 'sendPhoto' : 'sendDocument'; $k = $isImg ? 'photo' : 'document';
    $p = ['chat_id' => $cfg['owner_chat_id'], $k => new CURLFile($fl['path'], $fl['mime'], $fl['name']), 'caption' => '📎 ' . $fl['name']];
    if ($ids) $p['reply_to_message_id'] = $ids[0];
    $r = ak_tg($cfg, $m, $p);
    if (!empty($r['ok'])) { $ok = true; $ids[] = $r['result']['message_id']; }
  }
  return [$ok, $ids];
}

function ak_remember($ids, $value) {
  if (!$ids) return;
  $dir = dirname(__DIR__, 2) . '/arkum_chat'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
  $mf = $dir . '/map.json'; $map = is_file($mf) ? json_decode((string)file_get_contents($mf), true) : []; if (!is_array($map)) $map = [];
  foreach ($ids as $id) $map[$id] = $value;
  if (count($map) > 1500) $map = array_slice($map, -1500, null, true);
  @file_put_contents($mf, json_encode($map), LOCK_EX);
}

/* Email with optional attachments (skipped if > 10MB total; they are still on Telegram + server) */
function ak_mail($to, $from, $subject, $body, $files, $replyTo = '') {
  $enc = '=?UTF-8?B?' . base64_encode($subject) . '?=';
  $h = "From: Arkum Tech <$from>\r\n" . ($replyTo ? "Reply-To: $replyTo\r\n" : '') . "MIME-Version: 1.0\r\n";
  $sum = 0; foreach ($files as $f) $sum += $f['size'];
  if (!$files || $sum > 10 * 1048576) {
    if ($files) $body .= "\n(المرفقات كبيرة ولم تُرسل بالإيميل — موجودة على تليجرام وعلى السيرفر)\n";
    return @mail($to, $enc, $body, $h . "Content-Type: text/plain; charset=UTF-8\r\n", '-f' . $from);
  }
  $b = '=_ak_' . bin2hex(random_bytes(8));
  $h .= "Content-Type: multipart/mixed; boundary=\"$b\"\r\n";
  $m = "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($body)) . "\r\n";
  foreach ($files as $f) {
    $n = '=?UTF-8?B?' . base64_encode($f['name']) . '?=';
    $m .= "--$b\r\nContent-Type: {$f['mime']}; name=\"$n\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"$n\"\r\n\r\n" . chunk_split(base64_encode(file_get_contents($f['path']))) . "\r\n";
  }
  return @mail($to, $enc, $m . "--$b--", $h, '-f' . $from);
}

function ak_files_summary($files) { if (!$files) return ''; $o = "\nالمرفقات:\n"; foreach ($files as $f) $o .= '- ' . $f['name'] . ' (' . round($f['size'] / 1024) . " KB)\n"; return $o; }
