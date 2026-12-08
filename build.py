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


def parse(text):
    m = re.match(r"\s*---\n(.*?)\n---\n(.*)", text, re.S)
    meta = dict(re.findall(r"^(\w+):\s*(.*)$", m.group(1), re.M)) if m else {}
    return meta, (m.group(2) if m else text)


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
                .replace("{{slug}}", slug)
                .replace("{{url}}", "" if slug == "index" else f"{slug}.html")
                .replace("{{content}}", body)
                .replace("{{scripts}}", scripts)
                .replace("{{v}}", VERSION))
        # mark the current nav link
        html = html.replace(f'data-nav="{slug}"', f'data-nav="{slug}" aria-current="page"')
        (OUT / f"{slug}.html").write_text(html)
        print("built", f"{slug}.html")


if __name__ == "__main__":
    main()
