/* ============================================================
   ARKUM TECH — ON-SITE CHAT WIDGET (two-way)
   - Floating button (#chatOpen) opens the chat. Name + phone are REQUIRED before the
     first send (asked once, then remembered in this browser; can be edited).
   - Messages go to chat-handler.php -> owner's Telegram bot + email.
   - Owner replies from Telegram (Reply) appear here via chat-poll.php.
   - Conversation is kept in this browser (localStorage).
   Edit texts in T, quick suggestions in CHIPS, endpoints in ENDPOINT/POLL.
   ============================================================ */
(function () {
  'use strict';
  var ENDPOINT = 'chat-handler.php', POLL = 'chat-poll.php', LOGO = 'assets/images/logo-mark.png';
  var T = {
    title: 'أركوم تك', sub: 'فريق الدعم الفني · نرد عليك في أقرب وقت',
    hello: 'أهلاً بك في أركوم تك 👋\nاكتب طلبك أو اختر من الاقتراحات، وسيتواصل معك فريقنا.',
    msgPh: 'اكتب رسالتك…', namePh: 'الاسم', phonePh: 'رقم الهاتف',
    askInfo: 'اكتب بياناتك ليتمكن فريقنا من التواصل معك:', edit: 'تعديل',
    needName: 'اكتب اسمك من فضلك.', needPhone: 'اكتب رقم هاتف صحيح للتواصل معك.', needMsg: 'اكتب طلبك أو استفسارك.',
    ok: 'تم استلام رسالتك ✓ سنتواصل معك على الرقم ', okTail: '. وإذا رددنا الآن سيظهر ردنا هنا.',
    team: 'فريق أركوم', fail: 'تعذّر الإرسال الآن. راسلنا على info@arkumtech.com', close: 'إغلاق الشات', send: 'إرسال', sending: 'جاري الإرسال'
  };
  var CHIPS = ['أريد عرض سعر لكاميرات مراقبة', 'أريد نظام تحكم في الدخول', 'أريد نظام حضور وانصراف', 'أحتاج معاينة واستشارة فنية'];
  var btn = document.getElementById('chatOpen');
  if (!btn) return;

  function st(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function hhmm(ts) { try { return new Date(ts).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  var ICON_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  var ICON_SEND = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>';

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
    '<div class="chat-compose"><textarea class="chat-msg" name="message" rows="1" placeholder="' + T.msgPh + '" aria-label="' + T.msgPh + '"></textarea>' +
    '<button type="submit" class="chat-send" aria-label="' + T.send + '">' + ICON_SEND + '</button></div></form>';
  document.body.appendChild(panel);

  var log = panel.querySelector('.chat-log'), chips = panel.querySelector('.chat-chips'), form = panel.querySelector('.chat-form'),
      err = panel.querySelector('.chat-err'), sendBtn = panel.querySelector('.chat-send'), details = panel.querySelector('.chat-details'),
      who = panel.querySelector('.chat-who'), whoT = panel.querySelector('.chat-who-t'),
      fName = form.elements.name, fPhone = form.elements.phone, fMsg = form.elements.message;

  /* ---------- messages (kept in localStorage) ---------- */
  var hist = [];
  try { hist = JSON.parse(st('ak_log') || '[]') || []; } catch (e) { hist = []; }
  function saveHist() { st('ak_log', JSON.stringify(hist.slice(-60))); }
  function render(kind, text, ts) {
    var row = document.createElement('div'); row.className = 'chat-m ' + kind;
    if (kind === 'team') { var a = document.createElement('img'); a.className = 'chat-m-av'; a.src = LOGO; a.alt = ''; a.width = 28; a.height = 28; row.appendChild(a); }
    var col = document.createElement('div'); col.className = 'chat-m-c';
    if (kind === 'team') { var l = document.createElement('span'); l.className = 'chat-m-l'; l.textContent = T.team; col.appendChild(l); }
    var b = document.createElement('div'); b.className = 'chat-b'; b.textContent = text; col.appendChild(b);
    if (ts && kind !== 'sys') { var t = document.createElement('span'); t.className = 'chat-m-t'; t.textContent = hhmm(ts); col.appendChild(t); }
    row.appendChild(col); log.appendChild(row); log.scrollTop = log.scrollHeight;
  }
  function add(kind, text) { var ts = Date.now(); render(kind, text, ts); hist.push([kind, text, ts]); saveHist(); refreshChips(); }
  render('team', T.hello, 0);
  hist.forEach(function (h) { render(h[0] === 'bot' ? 'team' : h[0], h[1], h[2]); });

  function refreshChips() {
    var sent = hist.some(function (h) { return h[0] === 'me'; });
    chips.hidden = sent;
  }
  CHIPS.forEach(function (c) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'chat-chip'; b.textContent = c;
    b.addEventListener('click', function () { fMsg.value = c; autosize(); fMsg.focus(); }); chips.appendChild(b);
  });
  refreshChips();

  /* ---------- details (name + phone) ---------- */
  function validPhone(p) { var d = p.replace(/\D/g, ''); return d.length >= 8 && d.length <= 15 && /^[\d\s\-+()]+$/.test(p); }
  var saved = { n: st('ak_n') || '', p: st('ak_p') || '' }, editing = false;
  fName.value = saved.n; fPhone.value = saved.p;
  function syncDetails() {
    var ok = saved.n.length >= 2 && validPhone(saved.p);
    details.hidden = ok && !editing; who.hidden = !(ok && !editing);
    whoT.textContent = saved.n + ' · ' + saved.p;
  }
  syncDetails();
  panel.querySelector('.chat-edit').addEventListener('click', function () { editing = true; syncDetails(); fName.focus(); });

  function autosize() { fMsg.style.height = 'auto'; fMsg.style.height = Math.min(fMsg.scrollHeight, 110) + 'px'; }
  fMsg.addEventListener('input', autosize);
  fMsg.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : sendBtn.click(); }
  });

  /* ---------- open / close ---------- */
  var sid = st('ak_sid') || '', lastId = parseInt(st('ak_last') || '0', 10) || 0, timer = null, activeUntil = 0;
  if (!/^[a-f0-9]{24}$/.test(sid)) {
    var arr = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(arr);
    sid = Array.prototype.map.call(arr, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); st('ak_sid', sid);
  }
  var dot = document.createElement('span'); dot.className = 'chat-dot'; dot.hidden = true; dot.setAttribute('aria-hidden', 'true'); btn.appendChild(dot);
  btn.setAttribute('aria-controls', 'chatPanel'); btn.setAttribute('aria-expanded', 'false');
  function open() { dot.hidden = true; panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); log.scrollTop = log.scrollHeight; (details.hidden ? fMsg : fName).focus(); }
  function close() { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  btn.addEventListener('click', function () { panel.hidden ? open() : close(); });
  panel.querySelector('.chat-x').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-open-chat]'); if (t) { e.preventDefault(); open(); } });

  /* ---------- receive owner replies ---------- */
  function poll() {
    fetch(POLL + '?sid=' + sid + '&after=' + lastId, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.msgs || !j.msgs.length) return;
      j.msgs.forEach(function (m) { add('team', m.text); lastId = Math.max(lastId, m.id); });
      st('ak_last', String(lastId)); activeUntil = Date.now() + 30 * 60 * 1000; if (panel.hidden) dot.hidden = false;
    }).catch(function () {});
  }
  function tick() { if (Date.now() < activeUntil) { poll(); timer = setTimeout(tick, panel.hidden ? 15000 : 5000); } else timer = null; }
  function startPolling() { activeUntil = Date.now() + 30 * 60 * 1000; if (!timer) tick(); }
  if (st('ak_sent')) { poll(); }

  /* ---------- send ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.textContent = '';
    var name = details.hidden ? saved.n : fName.value.trim(), phone = details.hidden ? saved.p : fPhone.value.trim(), msg = fMsg.value.trim();
    if (name.length < 2) { err.textContent = T.needName; editing = true; syncDetails(); fName.focus(); return; }
    if (!validPhone(phone)) { err.textContent = T.needPhone; editing = true; syncDetails(); fPhone.focus(); return; }
    if (msg.length < 3) { err.textContent = T.needMsg; fMsg.focus(); return; }
    sendBtn.disabled = true; sendBtn.classList.add('busy'); sendBtn.setAttribute('aria-label', T.sending);
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sid: sid, name: name, phone: phone, message: msg, page: location.pathname, company_website: form.elements.company_website.value }) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        if (j && j.ok) {
          saved = { n: name, p: phone }; st('ak_n', name); st('ak_p', phone); editing = false; syncDetails();
          add('me', msg); add('sys', T.ok + phone + T.okTail); fMsg.value = ''; autosize(); st('ak_sent', '1'); startPolling();
        } else { err.textContent = (j && j.message) || T.fail; }
      })
      .catch(function () { err.textContent = T.fail; })
      .then(function () { sendBtn.disabled = false; sendBtn.classList.remove('busy'); sendBtn.setAttribute('aria-label', T.send); });
  });
})();
