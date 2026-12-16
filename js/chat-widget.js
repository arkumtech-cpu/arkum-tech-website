/* ============================================================
   ARKUM TECH — ON-SITE CHAT WIDGET
   Floating button opens a chat box. Visitor must enter NAME and PHONE
   before the request can be sent. Posts to chat-handler.php (server delivers
   to the owner via Telegram bot + email). Nothing opens outside the site.
   To change texts: edit the T object below. Endpoint: ENDPOINT.
   ============================================================ */
(function () {
  'use strict';
  var ENDPOINT = 'chat-handler.php';
  var T = {
    title: 'تحدث مع أركوم تك',
    sub: 'اكتب طلبك وسنتواصل معك',
    hello: 'أهلاً بك 👋 اكتب طلبك أو استفسارك هنا (نوع الخدمة، المكان، التفاصيل). اكتب اسمك ورقم هاتفك ليتواصل معك فريقنا.',
    msgPh: 'اكتب طلبك هنا…', namePh: 'الاسم', phonePh: 'رقم الهاتف',
    send: 'إرسال', sending: 'جاري الإرسال…',
    needName: 'اكتب اسمك من فضلك.', needPhone: 'اكتب رقم هاتف صحيح للتواصل معك.', needMsg: 'اكتب طلبك أو استفسارك.',
    ok: 'وصلتنا رسالتك ✅ سيتواصل معك فريقنا على الرقم: ',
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

  function bubble(text, who) {
    var d = document.createElement('div'); d.className = 'chat-b ' + who; d.textContent = text;
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  bubble(T.hello, 'bot');
  try { fName.value = sessionStorage.getItem('ak_n') || ''; fPhone.value = sessionStorage.getItem('ak_p') || ''; } catch (e) {}

  function open() { panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); (fName.value ? fMsg : fName).focus(); }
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
      body: JSON.stringify({ name: name, phone: phone, message: msg, page: location.pathname, company_website: form.elements.company_website.value }) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        if (j && j.ok) {
          bubble(msg, 'me'); bubble(T.ok + phone, 'bot'); fMsg.value = '';
          try { sessionStorage.setItem('ak_n', name); sessionStorage.setItem('ak_p', phone); } catch (e) {}
        } else { err.textContent = (j && j.message) || T.fail; }
      })
      .catch(function () { err.textContent = T.fail; })
      .then(function () { sendBtn.disabled = false; sendBtn.textContent = T.send; });
  });
})();
