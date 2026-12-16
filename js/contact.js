/* ============================================================
   ARKUM TECH — CONTACT FORM
   ------------------------------------------------------------
   Vanilla JS form validation with:
   - Per-field validation on blur and submit
   - Inline error messages
   - Success / error banner
   - Mailto fallback (works on static hosting / cPanel)
   ------------------------------------------------------------
   TO REPLACE WITH A REAL BACKEND:
   1. Set FORM_ENDPOINT to your handler URL
   2. Set USE_MAILTO_FALLBACK to false
   Backend should accept POST JSON: { name, email, phone, service, message }
   ============================================================ */

(() => {
  'use strict';

  // CONFIG — change these for production
  const CONFIG = {
    FORM_ENDPOINT: 'contact-handler.php',              // e.g. 'https://yourdomain.com/api/contact'
    RECIPIENT_EMAIL: 'info@arkumtech.com',
    USE_MAILTO_FALLBACK: false       // true = no backend needed; opens mail client
  };

  function init() {
    const form = document.getElementById('contactForm');
    if (!form) return;

    const fields = {
      name:    form.querySelector('#name'),
      email:   form.querySelector('#email'),
      phone:   form.querySelector('#phone'),
      service: form.querySelector('#service'),
      message: form.querySelector('#message')
    };

    const status = form.querySelector('#formStatus');
    const submitBtn = form.querySelector('button[type="submit"]');

    const rules = {
      name: {
        validate: v => v.trim().length >= 2,
        error: 'من فضلك اكتب اسمك بالكامل.'
      },
      email: {
        validate: v => v.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
        error: 'من فضلك اكتب بريداً إلكترونياً صحيحاً.'
      },
      phone: {
        validate: v => /^[\d\s\-+()]+$/.test(v.trim()) && v.replace(/\D/g, '').length >= 8 && v.replace(/\D/g, '').length <= 15,
        error: 'من فضلك اكتب رقم هاتف صحيحاً.'
      },
      service: {
        validate: v => v.trim() !== '',
        error: 'من فضلك اختر الخدمة المطلوبة.'
      },
      message: {
        validate: v => v.trim().length >= 10,
        error: 'من فضلك اكتب وصفاً مختصراً للمشروع (10 أحرف على الأقل).'
      }
    };

    /* ----------------------------------------------------------
       Per-field validation
       ---------------------------------------------------------- */
    function validateField(name) {
      const field = fields[name];
      if (!field) return true;

      const value = field.value;
      const rule = rules[name];
      const errorEl = form.querySelector(`#${name}-error`);
      const valid = rule.validate(value);

      if (!valid) {
        field.classList.add('invalid');
        if (errorEl) errorEl.textContent = rule.error;
      } else {
        field.classList.remove('invalid');
        if (errorEl) errorEl.textContent = '';
      }
      return valid;
    }

    // Validate on blur for immediate feedback
    Object.keys(fields).forEach(name => {
      const field = fields[name];
      if (!field) return;
      field.addEventListener('blur', () => validateField(name));
      field.addEventListener('input', () => {
        if (field.classList.contains('invalid')) validateField(name);
      });
    });

    /* ----------------------------------------------------------
       Submit handler
       ---------------------------------------------------------- */
    /* ---- attachments: click/drag-drop/paste (Ctrl+V), needs js/attachments.js ---- */
    const A = window.AkAttach, files = [];
    const zone = form.querySelector('#attachZone'), pick = form.querySelector('#attachInput'), list = form.querySelector('#attachList'), aErr = form.querySelector('#attach-error');
    function renderFiles() {
      list.innerHTML = '';
      files.forEach((f, i) => {
        const it = document.createElement('div'); it.className = 'chat-ti';
        const v = document.createElement('span'); v.className = 'chat-ti-v';
        if (A.isImg(f)) { const im = document.createElement('img'); im.src = URL.createObjectURL(f); im.alt = ''; v.appendChild(im); } else v.innerHTML = A.svg.file;
        const n = document.createElement('span'); n.className = 'chat-ti-n'; n.textContent = f.name; const sz = document.createElement('small'); sz.textContent = A.fmt(f.size); n.appendChild(sz);
        const x = document.createElement('button'); x.type = 'button'; x.className = 'chat-ti-x'; x.setAttribute('aria-label', 'حذف ' + f.name); x.innerHTML = A.svg.x;
        x.addEventListener('click', () => { files.splice(i, 1); renderFiles(); });
        it.append(v, n, x); list.appendChild(it);
      });
    }
    function addFiles(inc) { aErr.textContent = A.add(files, inc).join(' '); renderFiles(); }
    if (A && zone) {
      A.loadLimits(CONFIG.FORM_ENDPOINT); pick.accept = A.accept();
      zone.addEventListener('click', () => pick.click());
      zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.click(); } });
      pick.addEventListener('change', () => { addFiles(pick.files); pick.value = ''; });
      ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over'); }));
      ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('over'); }));
      zone.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
      form.addEventListener('paste', e => { const f = A.fromPaste(e); if (f.length) { e.preventDefault(); addFiles(f); } });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Validate all fields
      const allValid = Object.keys(fields)
        .map(name => validateField(name))
        .every(Boolean);

      if (!allValid) {
        showStatus('error', 'من فضلك صحّح الأخطاء أعلاه قبل الإرسال.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" style="animation: spin 1s linear infinite;">
          <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
        </svg>
        جاري الإرسال...
      `;

      const payload = {
        name: fields.name.value.trim(),
        email: fields.email.value.trim(),
        phone: fields.phone.value.trim(),
        service: fields.service.value,
        message: fields.message.value.trim(),
        company_website: (form.querySelector('[name=company_website]') || {}).value || ''
      };

      try {
        if (CONFIG.FORM_ENDPOINT && !CONFIG.USE_MAILTO_FALLBACK) {
          // Real backend
          const fd = new FormData();
          Object.keys(payload).forEach(k => fd.append(k, payload[k]));
          files.forEach(f => fd.append('files[]', f, f.name));
          const res = await fetch(CONFIG.FORM_ENDPOINT, { method: 'POST', body: fd });
          const out = await res.json().catch(() => ({}));
          if (!res.ok || !out.ok) { showStatus('error', out.message || 'تعذّر الإرسال. راسلنا على ' + CONFIG.RECIPIENT_EMAIL); return; }
          files.length = 0; renderFiles();
          showStatus('success', 'شكراً لك. وصلتنا رسالتك وسنرد عليك في أقرب وقت.');
          form.reset();
        } else {
          // Mailto fallback — opens user's mail client with prefilled message
          const subject = encodeURIComponent(`[Quote Request] ${payload.service} — ${payload.name}`);
          const body = encodeURIComponent(
            `Name: ${payload.name}\n` +
            `Email: ${payload.email}\n` +
            `Phone: ${payload.phone || 'Not provided'}\n` +
            `Service: ${payload.service}\n\n` +
            `Message:\n${payload.message}\n`
          );
          window.location.href = `mailto:${CONFIG.RECIPIENT_EMAIL}?subject=${subject}&body=${body}`;
          showStatus('success', 'سيفتح تطبيق البريد برسالة جاهزة. إن لم يفتح، راسلنا على ' + CONFIG.RECIPIENT_EMAIL);
          setTimeout(() => form.reset(), 1500);
        }
      } catch (err) {
        console.error('[Arkum] Form submission error:', err);
        // Backup path: open the visitor's mail app with the message prefilled
        const subj = encodeURIComponent('[Quote Request] ' + payload.service + ' — ' + payload.name);
        const bod  = encodeURIComponent('Name: ' + payload.name + '\nEmail: ' + payload.email + '\nPhone: ' + (payload.phone || 'Not provided') + '\nService: ' + payload.service + '\n\nMessage:\n' + payload.message + '\n');
        showStatus('error', 'تعذّر الإرسال تلقائياً. من فضلك راسلنا على ' + CONFIG.RECIPIENT_EMAIL + ' أو استخدم الشات في الموقع. <a href="mailto:' + CONFIG.RECIPIENT_EMAIL + '?subject=' + subj + '&body=' + bod + '" style="text-decoration:underline">اضغط هنا للإرسال عبر البريد</a>.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `إرسال الرسالة
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>`;
      }
    });

    function showStatus(type, message) {
      if (!status) return;
      status.className = `form-status show ${type}`;
      status.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          ${type === 'success'
            ? '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'
            : '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>'}
        </svg>
        <span>${message}</span>
      `;

      // Scroll to status if not visible
      status.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      if (type === 'success') {
        setTimeout(() => status.classList.remove('show'), 8000);
      }
    }
  }

  // Inject spin keyframe for loading state
  const styleSheet = document.createElement('style');
  styleSheet.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
  document.head.appendChild(styleSheet);

  // Wait for arkum:ready (components loaded) before initializing
  document.addEventListener('arkum:ready', init);
})();
