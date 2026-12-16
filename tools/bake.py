#!/usr/bin/env python3
"""
ARKUM TECH — BAKE (dev tool, NOT needed on the server)
------------------------------------------------------------
Why: Google should see the navbar, footer, services grid and projects
grid in the raw HTML (no JavaScript needed). This script writes those
pieces INTO the pages between markers:

   <!--component:navbar-->  ...  <!--/component:navbar-->
   <!--render:services-->   ...  <!--/render:services-->

Re-run it any time you edit components/*.html or data/*.json:

   python3 tools/bake.py

It is idempotent (safe to run many times). Requires python3 + playwright
(only for the services/projects cards, which reuse js/data-loader.js).
The JS in the site still works as before; it simply finds nothing to load.
"""
import re, glob, os, sys, subprocess, threading, http.server, socketserver, functools

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

def read(p): return open(p, encoding='utf8').read()
def write(p, s): open(p, 'w', encoding='utf8').write(s)

# ---------- 1. components ----------
comp = {n: read(f'components/{n}.html').strip() for n in ('navbar', 'footer', 'cta-band')}

def set_active(html, page):
    # mark the current page link as active (JS also does this)
    def f(m):
        tag = m.group(0)
        if f'data-page="{page}"' in tag and 'active' not in tag:
            tag = tag.replace('class="navbar-link', 'class="navbar-link active', 1) if 'navbar-link' in tag else tag
        return tag
    return re.sub(r'<a [^>]*data-page="[^"]+"[^>]*>', f, html)

def ensure_main(h):
    """one <main> landmark per page (accessibility + page structure)"""
    if '<main' not in h:
        h = h.replace('<!--/component:navbar-->', '<!--/component:navbar-->\n<main id="main">', 1)
        h = h.replace('<!--component:footer-->', '</main>\n<!--component:footer-->', 1)
    else:
        h = h.replace('<main>', '<main id="main">', 1)
        # keep the CTA band inside <main> (not for service pages: JS owns their <main>)
        if 'id="svcMain"' not in h:
            i, j = h.find('</main>'), h.find('<!--component:cta-band-->')
            if i != -1 and j != -1 and i < j:
                h = h[:i] + h[i+len('</main>'):]
                h = h.replace('<!--component:footer-->', '</main>\n<!--component:footer-->', 1)
    return h

def bake_components(h, page):
    for name, body in comp.items():
        b = set_active(body, page) if name == 'navbar' else body
        block = f'<!--component:{name}-->\n{b}\n<!--/component:{name}-->'
        pat_marked = re.compile(rf'<!--component:{name}-->.*?<!--/component:{name}-->', re.S)
        pat_slot = re.compile(rf'<div data-component="{name}"></div>')
        if pat_marked.search(h):
            h = pat_marked.sub(lambda m: block, h)
        else:
            h = pat_slot.sub(lambda m: block, h)
    h = ensure_main(h)
    mid = re.search(r'<main[^>]*id="([^"]+)"', h)
    if mid and mid.group(1) != 'main':
        h = h.replace('href="#main"', f'href="#{mid.group(1)}"')
    return h

# ---------- 2. rendered lists (services / projects) ----------
def render_lists(pages):
    from playwright.sync_api import sync_playwright
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class Q(handler.func):
        def log_message(self, *a): pass
    handler = functools.partial(Q, directory=ROOT)
    srv = socketserver.TCPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for page_name in pages:
            pg = b.new_page()
            pg.goto(f'http://127.0.0.1:{port}/{page_name}', wait_until='networkidle')
            pg.wait_for_selector('[data-render] .card', timeout=8000)
            out[page_name] = pg.evaluate("""() => [...document.querySelectorAll('[data-render]')].map(e => ({kind: e.dataset.render, html: e.innerHTML}))""")
            pg.close()
        b.close()
    srv.shutdown()
    return out

def find_container_span(h, kind):
    """return (inner_start, inner_end) of <div ... data-render="kind"> ... </div> using depth matching"""
    m = re.search(rf'<div[^>]*data-render="{kind}"[^>]*>', h)
    if not m: return None
    i, depth = m.end(), 1
    for t in re.finditer(r'<(/?)div\b[^>]*>', h[i:]):
        depth += -1 if t.group(1) else 1
        if depth == 0:
            return i, i + t.start()
    return None

def bake_lists(h, items):
    for it in items:
        sp = find_container_span(h, it['kind'])
        if not sp: continue
        inner = f"<!--render:{it['kind']}-->\n{it['html'].strip()}\n<!--/render:{it['kind']}-->"
        h = h[:sp[0]] + inner + h[sp[1]:]
    return h

if __name__ == '__main__':
    pages = [p for p in glob.glob('*.html')]
    listed = {}
    want = [p for p in ('index.html', 'services.html', 'projects.html')]
    listed = render_lists(want)
    for f in sorted(pages):
        h = read(f); page = f[:-5]
        n = bake_components(h, page)
        if f in listed:
            n = bake_lists(n, listed[f])
        if n != h:
            write(f, n); print('baked', f)
