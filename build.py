#!/usr/bin/env python3
"""Tiny static-site builder. No dependencies.

    python3 build.py      ->  writes site/*.html from src/layout.html + src/pages/*.html

Each page file starts with a header block:

    ---
    title: Cats
    desc: One-line description for search + link previews
    scripts: cats            (optional, comma separated -> assets/js/<name>.js)
    ---

Editable words and photos live in content/<page>.json (that is what the CMS edits, see
.pages.yml). In a page template, data-edit="s1.heading" marks the element whose text comes
from that file, data-edit-html one whose value may contain formatting tags, and
data-edit-img a photo ({"image": ..., "alt": ...}). The text written in the template is
only the fallback. After adding or removing markers run: python3 tools/cms.py

Everything in site/ is the deployable website (drop it on Netlify, Cloudflare
Pages, GitHub Pages, or any static host).
"""
import html as htmllib
import json
import re
import time
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
OUT = ROOT / "site"
VERSION = str(int(time.time()))  # cache-buster for css/js
# Where the site lives. Link previews (the picture + title shown when a page is shared) need full
# addresses, so change this when the site moves to its real domain, then run build.py again.
SITE_URL = "https://streetborn.dyl-harrell.workers.dev"


# old address -> new page (keep in step with site/_redirects)
MOVED = {"support": "donate", "cart": "shop"}


def parse(text):
    m = re.match(r"\s*---\n(.*?)\n---\n(.*)", text, re.S)
    meta = dict(re.findall(r"^(\w+):\s*(.*)$", m.group(1), re.M)) if m else {}
    return meta, (m.group(2) if m else text)


def fill(body, slug):
    """Put the words and photos from content/<slug>.json into the elements marked data-edit*."""
    f = ROOT / "content" / f"{slug}.json"
    data = json.loads(f.read_text()) if f.exists() else {}

    def look(key):
        v = data
        for part in key.split("."):
            v = v.get(part) if isinstance(v, dict) else None
        return v

    def text(m):
        tag, before, raw, key, after, inner = m.groups()
        v = look(key)
        if isinstance(v, str) and v.strip():
            inner = v.strip() if raw else htmllib.escape(v.strip(), quote=False).replace("\n", "<br>")
        return f"<{tag}{before}{after}>{inner}</{tag}>"

    def img(m):
        key, attrs = m.groups()
        v = look(key)
        if isinstance(v, dict):
            if v.get("image"):
                attrs = re.sub(r'src="[^"]*"', lambda _: 'src="%s"' % htmllib.escape(v["image"].lstrip("/")), attrs, count=1)
            if isinstance(v.get("alt"), str):
                attrs = re.sub(r'alt="[^"]*"', lambda _: 'alt="%s"' % htmllib.escape(v["alt"]), attrs, count=1)
        return f"<img {attrs}>"

    body = re.sub(r'<(\w+)([^>]*?) data-edit(-html)?="([^"]+)"([^>]*)>(.*?)</\1>', text, body, flags=re.S)
    return re.sub(r'<img data-edit-img="([^"]+)" ([^>]*)>', img, body)


def split_rise(html):
    """Headlines with class="rise" come up word by word. The words are wrapped here, at build time,
    so the page arrives ready to animate. (Wrapping them in the browser meant a phone first showed
    the plain headline, then hid it and played it in: the page looked like it loaded twice.)"""
    def words(m):
        i, out = 0, []
        for part in re.split(r"(<[^>]+>|\s+)", m.group(2)):
            if not part or part.startswith("<") or part.isspace():
                out.append(part)
            else:
                out.append(f'<span class="w"><span style="--i:{i}">{part}</span></span>')
                i += 1
        return m.group(1) + "".join(out) + m.group(3)
    return re.sub(r'(<h1 class="rise">)(.*?)(</h1>)', words, html, flags=re.S)


def main():
    layout = (SRC / "layout.html").read_text()
    listed = []
    for page in sorted((SRC / "pages").glob("*.html")):
        meta, body = parse(page.read_text())
        slug = page.stem
        scripts = "".join(
            f'<script src="assets/js/{s.strip()}.js?v={VERSION}" defer></script>\n'
            for s in meta.get("scripts", "").split(",") if s.strip()
        )
        title = meta.get("title", "")
        html = (layout
                .replace("{{title}}", f"{title} · Streetborn Cat Rescue" if slug != "index" else "Streetborn · cat rescue · Richmond, VA")
                .replace("{{desc}}", meta.get("desc", "Radical cat welfare built by community. A foster-based 501(c)(3) cat rescue in Richmond, Virginia."))
                .replace("{{site}}", SITE_URL)
                .replace("{{slug}}", slug)
                .replace("{{url}}", "" if slug == "index" else slug)
                .replace("{{content}}", fill(body, slug))
                .replace("{{scripts}}", scripts)
                .replace("{{v}}", VERSION))
        # mark the current nav link
        html = html.replace(f'data-nav="{slug}"', f'data-nav="{slug}" aria-current="page"')
        if slug == "404":
            # shown for any missing address, however deep, so its links must start from the top of the site
            html = html.replace("<head>", '<head>\n<base href="/">\n<meta name="robots" content="noindex">', 1)
            html = re.sub(r'<link rel="canonical"[^>]*>\n|<meta property="og:url"[^>]*>\n', "", html)
        else:
            listed.append("" if slug == "index" else slug)
        (OUT / f"{slug}.html").write_text(split_rise(html))
        print("built", f"{slug}.html")
    # for search engines: the list of pages, and where to find it
    urls = "".join(f"  <url><loc>{SITE_URL}/{u}</loc></url>\n" for u in sorted(listed))
    (OUT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n")
    print("built sitemap.xml, robots.txt")
    # Old addresses that moved. Cloudflare uses site/_redirects; these small pages do the same job
    # on hosts that ignore that file (GitHub Pages).
    for old, new in MOVED.items():
        (OUT / old).mkdir(exist_ok=True)
        (OUT / old / "index.html").write_text(
            f'<!doctype html><meta charset="utf-8"><title>Moved</title>'
            f'<link rel="canonical" href="{SITE_URL}/{new}"><meta name="robots" content="noindex">'
            f'<meta http-equiv="refresh" content="0; url=../{new}">'
            f'<a href="../{new}">This page has moved.</a>\n')
    print("built", len(MOVED), "moved-page stand-ins")


if __name__ == "__main__":
    main()
