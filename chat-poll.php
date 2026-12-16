<?php
/* ARKUM TECH — chat poll: returns owner replies for one visitor session.
   GET chat-poll.php?sid=<24 hex>&after=<last id seen>  ->  {ok, msgs:[{id,text}]} */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
$sid = $_GET['sid'] ?? '';
$after = (int)($_GET['after'] ?? 0);
if (!is_string($sid) || !preg_match('/^[a-f0-9]{24}$/', $sid)) { echo json_encode(['ok' => false, 'msgs' => []]); exit; }
$f = dirname(__DIR__) . '/arkum_chat/s_' . $sid . '.json';
$all = is_file($f) ? json_decode((string)file_get_contents($f), true) : [];
$out = [];
if (is_array($all)) foreach ($all as $m) if (($m['id'] ?? 0) > $after) { $o = ['id' => $m['id'], 'text' => $m['text']]; if (!empty($m['file'])) $o['file'] = ['n' => $m['file']['n'], 'k' => $m['file']['k'], 'u' => 'chat-file.php?sid=' . $sid . '&f=' . $m['file']['f']]; $out[] = $o; }
echo json_encode(['ok' => true, 'msgs' => $out], JSON_UNESCAPED_UNICODE);
