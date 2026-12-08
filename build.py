#!/usr/bin/env python3
"""Tiny static-site builder. No dependencies.

    python3 build.py      ->  writes site/*.html from src/layout.html + src/pages/*.html

Each page file starts with a header block:

    ---
    title: Cats
    desc: One-line description for search + link previews
    scripts: cats            (optional, comma separated -> assets/js/<name>.js)
    ---

Everything in site/ is the deployable website (drop it on Netlify, Cloudflare
Pages, GitHub Pages, or any static host).
"""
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


def parse(text):
    m = re.match(r"\s*---\n(.*?)\n---\n(.*)", text, re.S)
    meta = dict(re.findall(r"^(\w+):\s*(.*)$", m.group(1), re.M)) if m else {}
    return meta, (m.group(2) if m else text)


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
                .replace("{{url}}", "" if slug == "index" else f"{slug}.html")
                .replace("{{content}}", body)
                .replace("{{scripts}}", scripts)
                .replace("{{v}}", VERSION))
        # mark the current nav link
        html = html.replace(f'data-nav="{slug}"', f'data-nav="{slug}" aria-current="page"')
        (OUT / f"{slug}.html").write_text(split_rise(html))
        print("built", f"{slug}.html")


if __name__ == "__main__":
    main()
