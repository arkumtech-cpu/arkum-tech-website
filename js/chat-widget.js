/* ============================================================
   ARKUM TECH — ON-SITE CHAT WIDGET
   Floating button opens a chat box. Visitor must enter NAME and PHONE
   before the request can be sent. Posts to chat-handler.php (server delivers
   to the owner via Telegram bot + email). Nothing opens outside the site.
   To change texts: edit the T object below. Endpoint: ENDPOINT.
   ============================================================ */
(function () {
  'use strict';
  var ENDPOINT = 'chat-handler.php', POLL = 'chat-poll.php';
  var T = {
    title: 'تحدث مع أركوم تك',
    sub: 'اكتب طلبك وسنتواصل معك',
    hello: 'أهلاً بك 👋 اكتب طلبك أو استفسارك هنا (نوع الخدمة، المكان، التفاصيل). اكتب اسمك ورقم هاتفك ليتواصل معك فريقنا.',
    msgPh: 'اكتب طلبك هنا…', namePh: 'الاسم', phonePh: 'رقم الهاتف',
    send: 'إرسال', sending: 'جاري الإرسال…',
    needName: 'اكتب اسمك من فضلك.', needPhone: 'اكتب رقم هاتف صحيح للتواصل معك.', needMsg: 'اكتب طلبك أو استفسارك.',
    ok: 'وصلتنا رسالتك ✅ سيتواصل معك فريقنا على الرقم: ',
    team: 'فريق أركوم: ',
    fail: 'تعذّر الإرسال الآن. راسلنا على info@arkumtech.com', close: 'إغلاق الشات'
  };
  var btn = document.getElementById('chatOpen');
  if (!btn) return;

  var panel = document.createElement('div');
  panel.id = 'chatPanel'; panel.className = 'chat-panel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', T.title);
  panel.innerHTML =
    '<div class="chat-head"><div><strong>' + T.title + '</strong><span>' + T.sub + '</span></div>' +
    '<button type="button" class="chat-x" aria-label="' + T.close + '">&times;</button></div>' +
    '<div class="chat-log" role="log" aria-live="polite"></div>' +
    '<form class="chat-form" novalidate>' +
    '<div class="chat-hp" aria-hidden="true"><input type="text" name="company_website" tabindex="-1" autocomplete="off"></div>' +
    '<div class="chat-row"><input class="chat-in" name="name" type="text" placeholder="' + T.namePh + ' *" aria-label="' + T.namePh + '" autocomplete="name" required>' +
    '<input class="chat-in" name="phone" type="tel" dir="ltr" inputmode="tel" placeholder="' + T.phonePh + ' *" aria-label="' + T.phonePh + '" autocomplete="tel" required></div>' +
    '<textarea class="chat-in chat-msg" name="message" rows="3" placeholder="' + T.msgPh + '" aria-label="' + T.msgPh + '" required></textarea>' +
    '<p class="chat-err" role="alert"></p>' +
    '<button type="submit" class="chat-send">' + T.send + '</button></form>';
  document.body.appendChild(panel);

  var log = panel.querySelector('.chat-log'), form = panel.querySelector('.chat-form'),
      err = panel.querySelector('.chat-err'), sendBtn = panel.querySelector('.chat-send'),
      fName = form.elements.name, fPhone = form.elements.phone, fMsg = form.elements.message;

  /* conversation is kept in this browser (localStorage) so it survives page changes */
  var hist = [];
  function saveHist() { try { localStorage.setItem('ak_log', JSON.stringify(hist.slice(-60))); } catch (e) {} }
  function bubble(text, who, noSave) {
    var d = document.createElement('div'); d.className = 'chat-b ' + who; d.textContent = text;
    log.appendChild(d); log.scrollTop = log.scrollHeight;
    if (!noSave) { hist.push([who, text]); saveHist(); }
  }
  try { hist = JSON.parse(localStorage.getItem('ak_log') || '[]') || []; } catch (e) { hist = []; }
  bubble(T.hello, 'bot', true);
  hist.forEach(function (h) { bubble(h[1], h[0], true); });
  try { fName.value = sessionStorage.getItem('ak_n') || ''; fPhone.value = sessionStorage.getItem('ak_p') || ''; } catch (e) {}

  /* ---- two-way: owner replies (sent from Telegram) appear here ---- */
  var sid = '', lastId = 0, timer = null, activeUntil = 0, unread = 0;
  function st(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  sid = st('ak_sid') || '';
  if (!/^[a-f0-9]{24}$/.test(sid)) {
    var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a);
    sid = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); st('ak_sid', sid);
  }
  lastId = parseInt(st('ak_last') || '0', 10) || 0;
  var dot = document.createElement('span'); dot.className = 'chat-dot'; dot.hidden = true; dot.setAttribute('aria-hidden', 'true'); btn.appendChild(dot);
  function poll() {
    fetch(POLL + '?sid=' + sid + '&after=' + lastId, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.msgs) return;
      j.msgs.forEach(function (m) { bubble(T.team + m.text, 'bot'); lastId = Math.max(lastId, m.id); unread++; });
      if (j.msgs.length) { st('ak_last', String(lastId)); activeUntil = Date.now() + 30 * 60 * 1000; if (panel.hidden) dot.hidden = false; }
    }).catch(function () {});
  }
  function tick() { if (Date.now() < activeUntil) { poll(); timer = setTimeout(tick, panel.hidden ? 15000 : 5000); } else timer = null; }
  function startPolling() { activeUntil = Date.now() + 30 * 60 * 1000; if (!timer) tick(); }
  if (st('ak_sent')) poll();   // returning visitor: show any reply that arrived while away

  function open() { dot.hidden = true; unread = 0; panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); (fName.value ? fMsg : fName).focus(); }
  function close() { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  btn.setAttribute('aria-controls', 'chatPanel'); btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', function () { panel.hidden ? open() : close(); });
  panel.querySelector('.chat-x').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-open-chat]');
    if (t) { e.preventDefault(); open(); }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault(); err.textContent = '';
    var name = fName.value.trim(), phone = fPhone.value.trim(), msg = fMsg.value.trim();
    var digits = phone.replace(/\D/g, '');
    if (name.length < 2) { err.textContent = T.needName; fName.focus(); return; }
    if (digits.length < 8 || digits.length > 15 || !/^[\d\s\-+()]+$/.test(phone)) { err.textContent = T.needPhone; fPhone.focus(); return; }
    if (msg.length < 3) { err.textContent = T.needMsg; fMsg.focus(); return; }
    sendBtn.disabled = true; sendBtn.textContent = T.sending;
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sid: sid, name: name, phone: phone, message: msg, page: location.pathname, company_website: form.elements.company_website.value }) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        if (j && j.ok) {
          bubble(msg, 'me'); bubble(T.ok + phone + '\nإذا رددنا الآن سيظهر ردنا هنا.', 'bot'); fMsg.value = ''; st('ak_sent', '1'); startPolling();
          try { sessionStorage.setItem('ak_n', name); sessionStorage.setItem('ak_p', phone); } catch (e) {}
        } else { err.textContent = (j && j.message) || T.fail; }
      })
      .catch(function () { err.textContent = T.fail; })
      .then(function () { sendBtn.disabled = false; sendBtn.textContent = T.send; });
  });
})();
