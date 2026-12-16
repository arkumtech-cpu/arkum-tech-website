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
        validate: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
        error: 'من فضلك اكتب بريداً إلكترونياً صحيحاً.'
      },
      phone: {
        validate: v => v.trim() === '' || /^[\d\s\-+()]{7,}$/.test(v.trim()),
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
          const res = await fetch(CONFIG.FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error('Submission failed (' + res.status + ')');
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
        showStatus('error', 'تعذّر الإرسال تلقائياً. من فضلك راسلنا على ' + CONFIG.RECIPIENT_EMAIL + ' أو تواصل عبر بوت تليجرام @ArkumTechBot_bot. <a href="mailto:' + CONFIG.RECIPIENT_EMAIL + '?subject=' + subj + '&body=' + bod + '" style="text-decoration:underline">اضغط هنا للإرسال عبر البريد</a>.');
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
