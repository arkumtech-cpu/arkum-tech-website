/* ============================================================
   ARKUM TECH — ON-SITE CHAT WIDGET (two-way, with attachments)
   - Name + phone are REQUIRED before the first send (asked once, remembered, editable).
   - Visitor can send: text, images/files (button, drag & drop, Ctrl+V paste, phone camera),
     a voice note, and their location. Everything goes to chat-handler.php -> owner's Telegram + email.
   - Owner replies from Telegram (Reply, text or photo/file) appear here via chat-poll.php.
   - Conversation is kept in this browser (localStorage).
   Depends on js/attachments.js. Edit texts in T, suggestions in CHIPS, endpoints below.
   ============================================================ */
(function () {
  'use strict';
  var A = window.AkAttach;
  var ENDPOINT = 'chat-handler.php', POLL = 'chat-poll.php', LOGO = 'assets/images/logo-mark.png';
  var T = {
    title: 'أركوم تك', sub: 'فريق الدعم الفني · نرد عليك في أقرب وقت',
    hello: 'أهلاً بك في أركوم تك 👋\nاكتب طلبك أو أرفق صورة/ملفاً (مخطط، صورة للموقع…)، وسيتواصل معك فريقنا.',
    msgPh: 'اكتب رسالتك…', namePh: 'الاسم', phonePh: 'رقم الهاتف',
    askInfo: 'اكتب بياناتك ليتمكن فريقنا من التواصل معك:', edit: 'تعديل',
    needName: 'اكتب اسمك من فضلك.', needPhone: 'اكتب رقم هاتف صحيح للتواصل معك.', needMsg: 'اكتب طلبك أو أرفق ملفاً.',
    ok: 'تم استلام رسالتك ✓ سنتواصل معك على الرقم ', okTail: '. وإذا رددنا الآن سيظهر ردنا هنا.',
    team: 'فريق أركوم', fail: 'تعذّر الإرسال الآن. راسلنا على info@arkumtech.com', close: 'إغلاق الشات',
    send: 'إرسال', sending: 'جاري الإرسال', attach: 'إرفاق',
    mFile: 'صورة أو ملف', mCam: 'التقاط صورة', mLoc: 'مشاركة موقعي', mMic: 'تسجيل رسالة صوتية',
    drop: 'أفلت الملفات هنا لإرفاقها', rec: 'جاري التسجيل', locLabel: 'موقعي الحالي', voice: 'رسالة صوتية',
    micDenied: 'لا يمكن استخدام الميكروفون. تأكد من السماح بالوصول له.', locDenied: 'تعذّر تحديد موقعك. تأكد من السماح بالوصول للموقع.',
    noMic: 'متصفحك لا يدعم التسجيل الصوتي.'
  };
  var CHIPS = ['أريد عرض سعر لكاميرات مراقبة', 'أريد نظام تحكم في الدخول', 'أريد نظام حضور وانصراف', 'أحتاج معاينة واستشارة فنية'];
  var btn = document.getElementById('chatOpen');
  if (!btn || !A) return;

  function st(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function hhmm(ts) { try { return new Date(ts).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  var ICON_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  var ICON_SEND = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>';

  var panel = document.createElement('div');
  panel.id = 'chatPanel'; panel.className = 'chat-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', T.title);
  panel.innerHTML =
    '<div class="chat-head"><img class="chat-av" src="' + LOGO + '" width="40" height="40" alt="">' +
    '<div class="chat-ht"><strong>' + T.title + '</strong><span>' + T.sub + '</span></div>' +
    '<button type="button" class="chat-x" aria-label="' + T.close + '">' + ICON_X + '</button></div>' +
    '<div class="chat-log" role="log" aria-live="polite"></div>' +
    '<div class="chat-chips"></div>' +
    '<form class="chat-form" novalidate>' +
    '<div class="chat-hp" aria-hidden="true"><input type="text" name="company_website" tabindex="-1" autocomplete="off"></div>' +
    '<div class="chat-details"><p>' + T.askInfo + '</p><div class="chat-row">' +
    '<input class="chat-in" name="name" type="text" placeholder="' + T.namePh + '" aria-label="' + T.namePh + '" autocomplete="name">' +
    '<input class="chat-in" name="phone" type="tel" dir="ltr" inputmode="tel" placeholder="' + T.phonePh + '" aria-label="' + T.phonePh + '" autocomplete="tel"></div></div>' +
    '<div class="chat-who"><span class="chat-who-t"></span><button type="button" class="chat-edit">' + T.edit + '</button></div>' +
    '<p class="chat-err" role="alert"></p>' +
    '<div class="chat-tray" hidden></div>' +
    '<div class="chat-prog" hidden><i></i></div>' +
    '<div class="chat-compose">' +
    '<button type="button" class="chat-attach" aria-label="' + T.attach + '" aria-haspopup="menu" aria-expanded="false">' + A.svg.clip + '</button>' +
    '<textarea class="chat-msg" name="message" rows="1" placeholder="' + T.msgPh + '" aria-label="' + T.msgPh + '"></textarea>' +
    '<button type="submit" class="chat-send" aria-label="' + T.send + '">' + ICON_SEND + '</button>' +
    '<div class="chat-menu" role="menu" hidden>' +
    '<button type="button" role="menuitem" data-a="file">' + A.svg.img + '<span>' + T.mFile + '</span></button>' +
    '<button type="button" role="menuitem" data-a="cam">' + A.svg.cam + '<span>' + T.mCam + '</span></button>' +
    '<button type="button" role="menuitem" data-a="loc">' + A.svg.pin + '<span>' + T.mLoc + '</span></button>' +
    '<button type="button" role="menuitem" data-a="mic">' + A.svg.mic + '<span>' + T.mMic + '</span></button></div>' +
    '<div class="chat-recbar" hidden><i class="chat-recdot"></i><b class="chat-rect">0:00</b><span>' + T.rec + '</span>' +
    '<button type="button" class="chat-rec-cancel" aria-label="إلغاء">' + A.svg.trash + '</button>' +
    '<button type="button" class="chat-rec-ok" aria-label="إنهاء التسجيل">' + A.svg.check + '</button></div>' +
    '</div>' +
    '<input type="file" class="chat-file" multiple hidden accept="' + A.accept() + '">' +
    '<input type="file" class="chat-cam" accept="image/*" capture="environment" hidden>' +
    '</form><div class="chat-drop" hidden><span>' + T.drop + '</span></div>';
  document.body.appendChild(panel);

  var $ = function (s) { return panel.querySelector(s); };
  var log = $('.chat-log'), chips = $('.chat-chips'), form = $('.chat-form'), err = $('.chat-err'), sendBtn = $('.chat-send'),
      details = $('.chat-details'), who = $('.chat-who'), whoT = $('.chat-who-t'), tray = $('.chat-tray'), prog = $('.chat-prog'),
      menu = $('.chat-menu'), attachBtn = $('.chat-attach'), fileIn = $('.chat-file'), camIn = $('.chat-cam'),
      recbar = $('.chat-recbar'), drop = $('.chat-drop'),
      fName = form.elements.name, fPhone = form.elements.phone, fMsg = form.elements.message;

  /* ---------- messages (kept in localStorage) ---------- */
  var hist = [];
  try { hist = JSON.parse(st('ak_log') || '[]') || []; } catch (e) { hist = []; }
  function saveHist() { st('ak_log', JSON.stringify(hist.slice(-60))); }
  function chip(att) {
    var el = document.createElement(att.u && att.k !== 'img' ? 'a' : 'div'); el.className = 'chat-att chat-att-' + (att.k || 'file');
    if (att.u && att.k !== 'img') { el.href = att.u; el.target = '_blank'; el.rel = 'noopener'; }
    el.innerHTML = (att.k === 'loc' ? A.svg.pin : att.k === 'audio' ? A.svg.mic : A.svg.file) + '<span></span>';
    el.lastChild.textContent = att.n || ''; return el;
  }
  function render(kind, text, ts, atts) {
    var row = document.createElement('div'); row.className = 'chat-m ' + kind;
    if (kind === 'team') { var a = document.createElement('img'); a.className = 'chat-m-av'; a.src = LOGO; a.alt = ''; a.width = 28; a.height = 28; row.appendChild(a); }
    var col = document.createElement('div'); col.className = 'chat-m-c';
    if (kind === 'team') { var l = document.createElement('span'); l.className = 'chat-m-l'; l.textContent = T.team; col.appendChild(l); }
    (atts || []).forEach(function (at) {
      if (at.k === 'img' && at.u) {
        var lk = document.createElement('a'); lk.className = 'chat-att-imgl'; lk.href = at.u; lk.target = '_blank'; lk.rel = 'noopener';
        var im = document.createElement('img'); im.src = at.u; im.alt = at.n || ''; im.loading = 'lazy'; lk.appendChild(im); col.appendChild(lk);
      } else col.appendChild(chip(at));
    });
    if (text) { var b = document.createElement('div'); b.className = 'chat-b'; b.textContent = text; col.appendChild(b); }
    if (ts && kind !== 'sys') { var t = document.createElement('span'); t.className = 'chat-m-t'; t.textContent = hhmm(ts); col.appendChild(t); }
    row.appendChild(col); log.appendChild(row); log.scrollTop = log.scrollHeight;
  }
  function add(kind, text, atts, persistAtts) {
    var ts = Date.now(); render(kind, text, ts, atts);
    hist.push([kind, text, ts, (persistAtts || atts || []).map(function (a) { return { k: a.k === 'img' && !a.u ? 'file' : a.k, n: a.n, u: a.persist ? a.u : undefined }; })]); saveHist(); refreshChips();
  }
  render('team', T.hello, 0);
  hist.forEach(function (h) { render(h[0] === 'bot' ? 'team' : h[0], h[1], h[2], h[3]); });
  function refreshChips() { chips.hidden = hist.some(function (h) { return h[0] === 'me'; }); }
  CHIPS.forEach(function (c) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'chat-chip'; b.textContent = c;
    b.addEventListener('click', function () { fMsg.value = c; autosize(); fMsg.focus(); }); chips.appendChild(b);
  });
  refreshChips();

  /* ---------- name + phone (required once) ---------- */
  function validPhone(p) { var d = p.replace(/\D/g, ''); return d.length >= 8 && d.length <= 15 && /^[\d\s\-+()]+$/.test(p); }
  var saved = { n: st('ak_n') || '', p: st('ak_p') || '' }, editing = false;
  fName.value = saved.n; fPhone.value = saved.p;
  function syncDetails() {
    var ok = saved.n.length >= 2 && validPhone(saved.p);
    details.hidden = ok && !editing; who.hidden = !(ok && !editing); whoT.textContent = saved.n + ' · ' + saved.p;
  }
  syncDetails();
  $('.chat-edit').addEventListener('click', function () { editing = true; syncDetails(); fName.focus(); });
  function autosize() { fMsg.style.height = 'auto'; fMsg.style.height = Math.min(fMsg.scrollHeight, 110) + 'px'; }
  fMsg.addEventListener('input', autosize);
  fMsg.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : sendBtn.click(); }
  });

  /* ---------- attachments: pending files, location, voice ---------- */
  var pending = [], loc = '', urls = [];
  function renderTray() {
    tray.innerHTML = ''; tray.hidden = !(pending.length || loc);
    pending.forEach(function (f, i) {
      var it = document.createElement('div'); it.className = 'chat-ti';
      var vis = document.createElement('span'); vis.className = 'chat-ti-v';
      if (A.isImg(f)) { var u = URL.createObjectURL(f); urls.push(u); var im = document.createElement('img'); im.src = u; im.alt = ''; vis.appendChild(im); }
      else vis.innerHTML = /^(voice|مقطع)/.test(f.name) || /\.(webm|m4a|ogg|mp3|wav)$/i.test(f.name) ? A.svg.mic : A.svg.file;
      var nm = document.createElement('span'); nm.className = 'chat-ti-n'; nm.textContent = /^voice-/.test(f.name) ? T.voice : f.name;
      var sz = document.createElement('small'); sz.textContent = A.fmt(f.size); nm.appendChild(sz);
      var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'chat-ti-x'; rm.setAttribute('aria-label', 'حذف'); rm.innerHTML = A.svg.x;
      rm.addEventListener('click', function () { pending.splice(i, 1); renderTray(); });
      it.appendChild(vis); it.appendChild(nm); it.appendChild(rm); tray.appendChild(it);
    });
    if (loc) {
      var l = document.createElement('div'); l.className = 'chat-ti'; l.innerHTML = '<span class="chat-ti-v">' + A.svg.pin + '</span><span class="chat-ti-n">' + T.locLabel + '</span>';
      var rm2 = document.createElement('button'); rm2.type = 'button'; rm2.className = 'chat-ti-x'; rm2.setAttribute('aria-label', 'حذف'); rm2.innerHTML = A.svg.x;
      rm2.addEventListener('click', function () { loc = ''; renderTray(); }); l.appendChild(rm2); tray.appendChild(l);
    }
    log.scrollTop = log.scrollHeight;
  }
  function addFiles(list) { var e = A.add(pending, list); err.textContent = e.join(' '); renderTray(); }

  function toggleMenu(show) { menu.hidden = !show; attachBtn.setAttribute('aria-expanded', show ? 'true' : 'false'); }
  attachBtn.addEventListener('click', function (e) { e.stopPropagation(); toggleMenu(menu.hidden); });
  document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target)) toggleMenu(false); });
  fileIn.addEventListener('change', function () { addFiles(fileIn.files); fileIn.value = ''; });
  camIn.addEventListener('change', function () { addFiles(camIn.files); camIn.value = ''; });
  menu.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b) return; toggleMenu(false);
    var a = b.getAttribute('data-a');
    if (a === 'file') fileIn.click(); else if (a === 'cam') camIn.click(); else if (a === 'loc') getLoc(); else if (a === 'mic') startRec();
  });
  function getLoc() {
    if (!navigator.geolocation) { err.textContent = T.locDenied; return; }
    navigator.geolocation.getCurrentPosition(function (p) { loc = p.coords.latitude.toFixed(6) + ',' + p.coords.longitude.toFixed(6); err.textContent = ''; renderTray(); },
      function () { err.textContent = T.locDenied; }, { enableHighAccuracy: true, timeout: 12000 });
  }

  /* voice note */
  var rec = null, recChunks = [], recTimer = null, recStart = 0, recStream = null, recCancel = false;
  function setRecUI(on) { recbar.hidden = !on; fMsg.hidden = on; attachBtn.hidden = on; sendBtn.hidden = on; }
  function startRec() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { err.textContent = T.noMic; return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recStream = stream; recChunks = []; recCancel = false;
      var types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'], mt = '';
      for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported(types[i])) { mt = types[i]; break; }
      rec = mt ? new MediaRecorder(stream, { mimeType: mt }) : new MediaRecorder(stream);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
      rec.onstop = function () {
        clearInterval(recTimer); recStream.getTracks().forEach(function (t) { t.stop(); }); setRecUI(false);
        if (recCancel || !recChunks.length) return;
        var type = rec.mimeType || mt || 'audio/webm', ex = /mp4/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm';
        var f = new File(recChunks, 'voice-' + Date.now() + '.' + ex, { type: type }); addFiles([f]);
      };
      rec.start(); recStart = Date.now(); setRecUI(true); $('.chat-rect').textContent = '0:00';
      recTimer = setInterval(function () {
        var s = Math.floor((Date.now() - recStart) / 1000); $('.chat-rect').textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
        if (s >= 120) rec.stop();
      }, 250);
    }).catch(function () { err.textContent = T.micDenied; });
  }
  $('.chat-rec-ok').addEventListener('click', function () { if (rec && rec.state !== 'inactive') rec.stop(); });
  $('.chat-rec-cancel').addEventListener('click', function () { recCancel = true; if (rec && rec.state !== 'inactive') rec.stop(); });

  /* paste (Ctrl+V of a copied image/screenshot/file) and drag & drop */
  panel.addEventListener('paste', function (e) {
    var f = A.fromPaste(e); if (f.length) { e.preventDefault(); addFiles(f); }
  });
  var dragN = 0;
  panel.addEventListener('dragenter', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') > -1) { dragN++; drop.hidden = false; } });
  panel.addEventListener('dragover', function (e) { if (!drop.hidden) e.preventDefault(); });
  panel.addEventListener('dragleave', function () { dragN = Math.max(0, dragN - 1); if (!dragN) drop.hidden = true; });
  panel.addEventListener('drop', function (e) { e.preventDefault(); dragN = 0; drop.hidden = true; if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

  /* ---------- open / close ---------- */
  var sid = st('ak_sid') || '', lastId = 0, timer = null, activeUntil = 0, limitsLoaded = false;
  if (!/^[a-f0-9]{24}$/.test(sid)) {
    var arr = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(arr);
    sid = Array.prototype.map.call(arr, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); st('ak_sid', sid);
  }
  var dot = document.createElement('span'); dot.className = 'chat-dot'; dot.hidden = true; dot.setAttribute('aria-hidden', 'true'); btn.appendChild(dot);
  btn.setAttribute('aria-controls', 'chatPanel'); btn.setAttribute('aria-expanded', 'false');
  function open() {
    dot.hidden = true; panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); log.scrollTop = log.scrollHeight;
    if (!limitsLoaded) { limitsLoaded = true; A.loadLimits(ENDPOINT); }
    (details.hidden ? fMsg : fName).focus();
  }
  function close() { toggleMenu(false); panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  btn.addEventListener('click', function () { panel.hidden ? open() : close(); });
  $('.chat-x').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!menu.hidden) toggleMenu(false); else if (!panel.hidden) close(); } });
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-open-chat]'); if (t) { e.preventDefault(); open(); } });

  /* ---------- receive owner replies (text / photo / file) ---------- */
  lastId = parseInt(st('ak_last_' + sid) || '0', 10) || 0; /* per-session counter: ids restart for every sid */
  function poll() {
    fetch(POLL + '?sid=' + sid + '&after=' + lastId, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.msgs || !j.msgs.length) return;
      j.msgs.forEach(function (m) {
        var at = m.file ? [{ k: m.file.k, n: m.file.n, u: m.file.u, persist: true }] : [];
        add('team', m.text, at); lastId = Math.max(lastId, m.id);
      });
      st('ak_last_' + sid, String(lastId)); activeUntil = Date.now() + 30 * 60 * 1000; if (panel.hidden) dot.hidden = false;
    }).catch(function () {});
  }
  function tick() { if (Date.now() < activeUntil) { poll(); timer = setTimeout(tick, panel.hidden ? 15000 : 5000); } else timer = null; }
  function startPolling() { activeUntil = Date.now() + 30 * 60 * 1000; if (!timer) tick(); }
  if (st('ak_sent')) poll();

  /* ---------- send ---------- */
  function setBusy(on, pct) {
    sendBtn.disabled = on; sendBtn.classList.toggle('busy', on); sendBtn.setAttribute('aria-label', on ? T.sending : T.send);
    prog.hidden = !(on && pending.length); if (pct != null) prog.firstChild.style.width = pct + '%';
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.textContent = '';
    var name = details.hidden ? saved.n : fName.value.trim(), phone = details.hidden ? saved.p : fPhone.value.trim(), msg = fMsg.value.trim();
    if (name.length < 2) { err.textContent = T.needName; editing = true; syncDetails(); fName.focus(); return; }
    if (!validPhone(phone)) { err.textContent = T.needPhone; editing = true; syncDetails(); fPhone.focus(); return; }
    if (msg.length < 3 && !pending.length && !loc) { err.textContent = T.needMsg; fMsg.focus(); return; }
    var fd = new FormData();
    fd.append('sid', sid); fd.append('name', name); fd.append('phone', phone); fd.append('message', msg); fd.append('page', location.pathname);
    fd.append('company_website', form.elements.company_website.value); if (loc) fd.append('loc', loc);
    pending.forEach(function (f) { fd.append('files[]', f, f.name); });
    var shown = pending.map(function (f) { var img = A.isImg(f); return { k: img ? 'img' : /\.(webm|m4a|ogg|mp3|wav)$/i.test(f.name) ? 'audio' : 'file', n: /^voice-/.test(f.name) ? T.voice : f.name, u: img ? URL.createObjectURL(f) : undefined }; });
    if (loc) shown.push({ k: 'loc', n: T.locLabel });
    setBusy(true, 0);
    var xhr = new XMLHttpRequest(); xhr.open('POST', ENDPOINT); xhr.responseType = 'text';
    xhr.upload.onprogress = function (ev) { if (ev.lengthComputable) setBusy(true, Math.round(ev.loaded / ev.total * 100)); };
    xhr.onload = function () {
      var j = {}; try { j = JSON.parse(xhr.responseText); } catch (x) {}
      setBusy(false);
      if (j && j.ok) {
        saved = { n: name, p: phone }; st('ak_n', name); st('ak_p', phone); editing = false; syncDetails();
        add('me', msg, shown); add('sys', T.ok + phone + T.okTail);
        fMsg.value = ''; autosize(); pending = []; loc = ''; renderTray(); st('ak_sent', '1'); startPolling();
      } else err.textContent = (j && j.message) || (xhr.status === 413 ? 'حجم المرفقات أكبر من المسموح.' : T.fail);
    };
    xhr.onerror = function () { setBusy(false); err.textContent = T.fail; };
    xhr.send(fd);
  });
})();
