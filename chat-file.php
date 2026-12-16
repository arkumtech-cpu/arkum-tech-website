<?php
/* ARKUM TECH — serves a file the owner sent to a visitor's chat. Requires the visitor's session id + the random file name. */
$sid = $_GET['sid'] ?? ''; $f = $_GET['f'] ?? '';
if (!preg_match('/^[a-f0-9]{24}$/', $sid) || !preg_match('/^[a-f0-9]{20}\.[a-z0-9]{2,4}$/', $f)) { http_response_code(404); exit; }
$dir = dirname(__DIR__) . '/arkum_chat';
$all = is_file("$dir/s_$sid.json") ? json_decode((string)file_get_contents("$dir/s_$sid.json"), true) : [];
$entry = null; if (is_array($all)) foreach ($all as $m) if (($m['file']['f'] ?? '') === $f) { $entry = $m['file']; break; }
$path = "$dir/files/$f";
if (!$entry || !is_file($path)) { http_response_code(404); exit; }
$ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
$img = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif'];
header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, max-age=3600');
if (isset($img[$ext])) { header('Content-Type: ' . $img[$ext]); header('Content-Disposition: inline'); }
else { header('Content-Type: application/octet-stream'); header('Content-Disposition: attachment; filename*=UTF-8\'\'' . rawurlencode($entry['n'])); }
header('Content-Length: ' . filesize($path)); readfile($path);
