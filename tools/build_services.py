#!/usr/bin/env python3
"""
ARKUM TECH — SERVICE PAGE BUILDER (dev tool, not needed on the server)
------------------------------------------------------------
Builds the 8 static service pages (cctv-systems.html, ...) from
data/services.json so the full content is in the raw HTML (good for SEO).

TO EDIT A SERVICE:  edit data/services.json, then run
    python3 tools/build_services.py && python3 tools/bake.py
TO ADD A SERVICE:   add an entry to data/services.json (id, slug, icon,
    name, nameEn, tagline, short, description, features, useCases,
    components), save an illustration to tools/parts/illo-<id>.svg.html,
    create <slug>.html once by copying another service page (the <head>
    SEO tags + the #seoText section are kept as-is), add it to sitemap.xml
    and to js/data-loader.js SERVICE_URLS.

Each page keeps its existing <head> (title, description, JSON-LD) and its
Arabic long-form section (<section id="seoText">). Only the visible
service content between them is regenerated.
"""
import json, re, os, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf8').read()
def wr(p, s): open(os.path.join(ROOT, p), 'w', encoding='utf8').write(s)

services = json.load(open(os.path.join(ROOT, 'data/services.json'), encoding='utf8'))['services']
icons = dict(re.findall(r'^\s*(\w+):\s*`(<svg.*?</svg>)`', rd('js/icons.js'), re.S | re.M))
CHECK = rd('tools/parts/check.svg.html')
ARROW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg>'
E = html.escape

def related(i):
    n = len(services)
    return [services[(i + 1) % n], services[(i + 2) % n]]

def build(i, s):
    f = s['slug'] + '.html'
    cur = rd(f)
    head = cur[:cur.index('</head>') + len('</head>')]
    head = re.sub(r'<html lang="[^"]*"( dir="[^"]*")?>', '<html lang="ar" dir="rtl">', head, count=1)
    seo = re.search(r'<!-- ===== SEO CONTENT.*?</section>', cur, re.S).group(0)
    illo = rd(f'tools/parts/illo-{s["id"]}.svg.html')
    icon = icons.get(s['icon'], icons['shield'])
    feats = ''.join(f'<div class="feat-row"><div class="feat-check">{CHECK}</div><span>{E(x)}</span></div>' for x in s['features'])
    ucs = ''.join(f'<div class="card"><div class="hex-icon" style="width:44px;height:44px;margin-bottom:16px;">{icons["shield"]}</div><h3 class="text-h4" style="margin-bottom:8px;">{E(u["title"])}</h3><p class="text-body" style="font-size:.9375rem;">{E(u["desc"])}</p></div>' for u in s['useCases'])
    comps = ''.join(f'<span class="tag tag-dot" style="font-size:.8125rem;padding:8px 16px;">{E(c)}</span>' for c in s['components'])
    rel = ''.join(f'<a href="{r["slug"]}.html" class="card service-card"><div class="hex-icon">{icons.get(r["icon"], icons["shield"])}</div><h3 class="text-h4" style="margin-bottom:8px;">{E(r["name"])}</h3><p class="text-body" style="font-size:.9375rem;">{E(r["short"])}</p></a>' for r in related(i))
    body = f'''<body>

<!--component:navbar--><!--/component:navbar-->
<main id="main">
  <section class="page-hero">
    <div class="hero-bg"><div class="orb orb-1"></div><div class="orb orb-2"></div><div class="hex-grid"></div></div>
    <div class="container" style="position:relative;z-index:2;">
      <nav class="breadcrumb" aria-label="مسار التنقل">
        <a href="index.html">الرئيسية</a><span class="breadcrumb-sep">/</span>
        <a href="services.html">الخدمات</a><span class="breadcrumb-sep">/</span>
        <span style="color:var(--color-electric-cyan);">{E(s['name'])}</span>
      </nav>
      <div class="svc-hero-grid" style="margin-top:var(--space-6);">
        <div>
          <div class="hex-icon" style="margin-bottom:var(--space-4);">{icon}</div>
          <span class="text-label accent-line">{E(s['tagline'])}</span>
          <h1 class="text-h1" style="margin:12px 0 20px;">{E(s['name'])}<span lang="en" dir="ltr" class="text-gradient" style="display:block;font-size:.5em;font-weight:600;margin-top:8px;text-align:right;">{E(s['nameEn'])}</span></h1>
          <p class="text-lead">{E(s['description'])}</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:28px;">
            <a href="contact.html" class="btn btn-primary btn-lg">اطلب عرض سعر {ARROW}</a>
            <a href="services.html" class="btn btn-secondary">كل الخدمات</a>
          </div>
        </div>
        <div><div class="svc-illo-wrap" aria-hidden="true">{illo}</div></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="section-header align-left" style="margin:0 0 32px;">
        <span class="text-label accent-line">المزايا</span>
        <h2 class="text-h2">المزايا الرئيسية</h2>
      </div>
      <div class="feat-grid">{feats}</div>
    </div>
  </section>

  <section class="section" style="background:var(--color-midnight);">
    <div class="container">
      <div class="section-header">
        <span class="text-label accent-line">حالات الاستخدام</span>
        <h2 class="text-h2" style="margin-bottom:12px;">أين يُستخدم هذا النظام؟</h2>
        <p class="text-lead">أمثلة لأماكن وسيناريوهات يخدمها هذا النظام.</p>
      </div>
      <div class="uc-grid">{ucs}</div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="section-header">
        <span class="text-label accent-line">مكوّنات النظام</span>
        <h2 class="text-h2">ما الذي يتكوّن منه النظام؟</h2>
      </div>
      <div class="comp-wrap">{comps}</div>
    </div>
  </section>

  <section class="section" style="background:var(--color-midnight);">
    <div class="container">
      <div class="section-header align-left" style="margin:0 0 28px;">
        <span class="text-label accent-line">خدمات مكمّلة</span>
        <h2 class="text-h2">خدمات قد تحتاجها أيضاً</h2>
      </div>
      <div class="related-grid">{rel}</div>
    </div>
  </section>

  {seo}

  <section class="section">
    <div class="container">
      <div class="cta-band">
        <span class="text-label accent-line">ابدأ الآن</span>
        <h2 class="text-h2" style="margin-bottom:16px;">جاهز لتنفيذ <span class="text-gradient">{E(s['name'])}</span>؟</h2>
        <p class="text-lead" style="max-width:560px;margin:0 auto 32px;">حدّثنا عن موقعك ونطاق العمل والمدة المطلوبة، ونتولى كل شيء من المعاينة حتى التشغيل.</p>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
          <a href="contact.html" class="btn btn-primary btn-lg">اطلب عرض سعر {ARROW}</a>
          <a href="https://wa.me/201111016335" target="_blank" rel="noopener" class="btn btn-secondary btn-lg">تواصل عبر واتساب</a>
        </div>
      </div>
    </div>
  </section>
</main>

<!--component:footer--><!--/component:footer-->
'''
    # tail: whatsapp aside + scripts (kept from the current page)
    wa = re.search(r'<aside aria-label="WhatsApp">.*?</aside>', cur, re.S).group(0)
    wa = re.sub(r'aria-label="Contact via WhatsApp"', 'aria-label="تواصل عبر واتساب"', wa)
    tail = f'\n{wa}\n\n<script src="js/icons.js?v=20261217"></script>\n<script src="js/main.js?v=20261217"></script>\n</body>\n</html>\n'
    wr(f, head + '\n' + body + tail)

for i, s in enumerate(services):
    build(i, s)
    print('built', s['slug'] + '.html')
