/* ============================================================
   ARKUM TECH — shared attachment helpers (chat widget + contact form)
   Allowed types / limits mirror includes/chat-lib.php (server re-validates everything).
   ============================================================ */
window.AkAttach = (function () {
  'use strict';
  var EXT = 'jpg,jpeg,png,webp,gif,heic,heif,pdf,doc,docx,xls,xlsx,ppt,pptx,txt,csv,zip,rar,7z,dwg,dxf,mp3,m4a,ogg,wav,webm,mp4,mov'.split(',');
  var IMG = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  var limits = { max_file: 10 * 1048576, max_total: 25 * 1048576, max_files: 5 };

  function ext(n) { var m = /\.([A-Za-z0-9]+)$/.exec(n || ''); return m ? m[1].toLowerCase() : ''; }
  function isImg(f) { return IMG.indexOf(ext(f.name)) > -1 && /^image\//.test(f.type || 'image/'); }
  function fmt(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function accept() { return EXT.map(function (e) { return '.' + e; }).join(','); }
  function loadLimits(url) {
    fetch(url + '?limits=1', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.max_file) { limits.max_file = j.max_file; limits.max_total = j.max_total; limits.max_files = j.max_files; }
    }).catch(function () {});
  }
  /* adds incoming File objects to list (array). returns array of error strings */
  function add(list, incoming) {
    var errs = [];
    Array.prototype.forEach.call(incoming, function (f) {
      if (list.length >= limits.max_files) { errs.push('الحد الأقصى ' + limits.max_files + ' ملفات في الرسالة.'); return; }
      if (EXT.indexOf(ext(f.name)) < 0) { errs.push('نوع الملف غير مدعوم: ' + f.name); return; }
      if (f.size > limits.max_file) { errs.push('الملف أكبر من ' + Math.round(limits.max_file / 1048576) + ' ميجا: ' + f.name); return; }
      var tot = f.size; list.forEach(function (x) { tot += x.size; });
      if (tot > limits.max_total) { errs.push('إجمالي حجم الملفات كبير.'); return; }
      if (list.some(function (x) { return x.name === f.name && x.size === f.size; })) return;
      list.push(f);
    });
    return errs.filter(function (e, i, a) { return a.indexOf(e) === i; });
  }
  /* files from a paste event (e.g. Ctrl+V after copying an image / screenshot / file) */
  function fromPaste(e) {
    var out = [], fl = (e.clipboardData && e.clipboardData.files) || [];
    for (var i = 0; i < fl.length; i++) {
      var f = fl[i];
      if (!f.name || /^image\.(png|jpe?g|gif|webp)$/i.test(f.name)) {
        var t = (f.type || 'image/png').split('/')[1] || 'png'; t = t === 'jpeg' ? 'jpg' : t;
        try { f = new File([f], 'screenshot-' + Date.now() + '-' + i + '.' + t, { type: f.type }); } catch (x) {}
      }
      out.push(f);
    }
    return out;
  }
  var svg = {
    clip: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
    file: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    img: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    cam: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    mic: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
    check: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
  };
  return { limits: limits, ext: ext, isImg: isImg, fmt: fmt, accept: accept, loadLimits: loadLimits, add: add, fromPaste: fromPaste, svg: svg, IMG: IMG };
})();
