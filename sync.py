#!/usr/bin/env python3
"""Pull fresh cat + merch data into site/data/.

    python3 sync.py

Cats come from Shelterluv's public embed feed (the same one the old site's
iframe used). Merch comes from the Shopify store's public product feed.
No API keys needed. Run this before each deploy, or on a schedule
(e.g. a nightly GitHub Action / Netlify build hook).

The site also re-checks the Shelterluv feed live in the browser, so a cat that
gets adopted disappears right away even between syncs.

Cat photos on Shelterluv are full-size uploads (often 200 KB+, some over 1 MB), which is a
lot for a phone to download and decode for a small card. So this also saves small WebP copies
into site/assets/cats/ (needs Pillow: pip install pillow). Without Pillow the sync still works
and the site simply uses the original photos.
"""
import hashlib
import html
import io
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

SHELTERLUV_GID = 100004170
SHELTERLUV = "https://new.shelterluv.com"
SHOP = "https://shop.streetborn.org"
OUT = Path(__file__).parent / "site" / "data"
THUMBS = Path(__file__).parent / "site" / "assets" / "cats"
CARD_W = 640      # card photo (first two photos of each cat)
THUMB_PX = 240    # gallery strip + blurred placeholder (every photo)
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"}


def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # rate limits etc.
            if i == tries - 1:
                raise
            print(f"  retrying {url} ({e})")
            time.sleep(3 * (i + 1))


def get_bytes(url, tries=3, limit=30_000_000):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                data = r.read(limit + 1)
                if len(data) > limit:
                    raise ValueError("file too large")
                return data
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(2 * (i + 1))


def make_thumbs(cats):
    """Save small WebP copies of the cat photos and record them on each cat as
    `cards` (first two photos, CARD_W wide) and `thumbs` (every photo, THUMB_PX).
    Files are named after a hash of the photo URL, so unchanged photos are skipped
    on the next run and copies of photos that are gone get cleaned up."""
    try:
        from PIL import Image, ImageOps
    except ImportError:
        print("! Pillow not installed (pip install pillow): skipping thumbnails, the site will use the original photos")
        for c in cats:
            c["cards"], c["thumbs"] = [], []
        return
    THUMBS.mkdir(parents=True, exist_ok=True)
    keep, made = set(), 0
    for c in cats:
        c["cards"], c["thumbs"] = [], []
        for i, url in enumerate(c["photos"]):
            key = hashlib.sha1(url.encode()).hexdigest()[:16]
            want = [("t", THUMB_PX)] + ([("c", CARD_W)] if i < 2 else [])
            paths = {kind: THUMBS / f"{key}-{kind}.webp" for kind, _ in want}
            try:
                if not all(f.exists() for f in paths.values()):
                    im = ImageOps.exif_transpose(Image.open(io.BytesIO(get_bytes(url)))).convert("RGB")
                    for kind, size in want:
                        out = im.copy()
                        if kind == "c":
                            out.thumbnail((size, size * 3), Image.LANCZOS)   # limit the width only
                        else:
                            out.thumbnail((size, size), Image.LANCZOS)
                        out.save(paths[kind], "WEBP", quality=76 if kind == "c" else 68, method=6)
                    made += 1
                    time.sleep(0.15)
            except Exception as e:
                print(f"  ! no thumbnail for {c['name']} photo {i + 1}: {e}")
                for f in paths.values():
                    f.unlink(missing_ok=True)
            ok = all(f.exists() for f in paths.values())
            keep.update(f.name for f in paths.values() if f.exists())
            c["thumbs"].append(f"assets/cats/{paths['t'].name}" if ok else "")
            if i < 2:
                c["cards"].append(f"assets/cats/{paths['c'].name}" if ok else "")
    stale = [f for f in THUMBS.glob("*.webp") if f.name not in keep]
    for f in stale:
        f.unlink()
    print(f"thumbnails: {made} new, {len(keep)} files kept, {len(stale)} old ones removed")


def save(name, key, items):
    """Write site/data/<name> only when the list itself changed, so the hourly job
    (see .github/workflows/sync.yml) publishes nothing when nothing is new."""
    path = OUT / name
    try:
        if json.loads(path.read_text()).get(key) == json.loads(json.dumps(items)):
            print(f"{name}: no change")
            return
    except (OSError, ValueError):
        pass
    path.write_text(json.dumps({"synced": int(time.time()), key: items}, indent=1))
    print(f"{name}: updated")


def clean_bio(raw):
    """Shelterluv bios are HTML-ish text. Return a list of plain paragraphs."""
    text = html.unescape(raw or "")
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    return [p.strip() for p in re.split(r"\n+", text) if p.strip()]


def sync_cats():
    feed = json.loads(get(f"{SHELTERLUV}/api/v3/available-animals/{SHELTERLUV_GID}"))
    cats = []
    for a in feed["animals"]:
        uid = a["uniqueId"]
        detail = {}
        try:
            page = get(f"{SHELTERLUV}/embed/animal/{uid}")
            m = re.search(r'\s:animal="([^"]*)"', page)
            if m:
                detail = json.loads(html.unescape(m.group(1)))
        except Exception as e:
            print(f"  ! no profile detail for {a['name']}: {e}")
        photos = sorted(a.get("photos") or [], key=lambda p: (not p.get("isCover"), p.get("order_column") or 0))
        cats.append({
            "id": uid,
            "name": a["name"].strip(),
            "sex": a.get("sex") or "Unknown",
            "birthday": int(a["birthday"]) if a.get("birthday") else None,
            "intake": int(a["intake_date"]) if a.get("intake_date") else None,
            "ageGroup": (a.get("age_group") or {}).get("name") or "",
            "breed": a.get("breed") or "",
            "color": " & ".join(c for c in (a.get("primary_color"), a.get("secondary_color")) if c),
            "attributes": a.get("attributes") or [],
            "photos": [p["url"] for p in photos],
            "bio": clean_bio(detail.get("kennel_description")),
            "fee": detail.get("adoptionFee") or "",
            "applyUrl": f"{SHELTERLUV}/matchme/adopt/{uid}",
        })
        print(f"  cat: {a['name']}")
        time.sleep(0.4)
    make_thumbs(cats)
    save("cats.json", "cats", cats)
    print(f"{len(cats)} cats")


def sync_products():
    feed = json.loads(get(f"{SHOP}/products.json?limit=250"))
    products = []
    for p in feed["products"]:
        body = p.get("body_html") or ""
        # Keep the pitch + bullet list; drop the giant size-guide tables.
        body = re.split(r"<p><strong class=\"size-guide-title\"", body)[0]
        lines = [html.unescape(re.sub(r"<[^>]+>", "", l)).strip() for l in re.split(r"<br\s*/?>|</p>|\n", body)]
        lines = [l for l in lines if l]
        images = {i["id"]: i["src"] for i in p["images"]}
        products.append({
            "id": p["id"],
            "handle": p["handle"],
            "title": p["title"],
            "url": f"{SHOP}/products/{p['handle']}",
            "blurb": [l for l in lines if not l.startswith("•")],
            "details": [l.lstrip("• ").strip() for l in lines if l.startswith("•")],
            "options": [{"name": o["name"], "values": o["values"]} for o in p["options"]
                        if not (o["name"] == "Title" and o["values"] == ["Default Title"])],
            "images": [i["src"] for i in p["images"]],
            "variants": [{
                "id": v["id"],
                "options": [o for o in (v["option1"], v["option2"], v["option3"]) if o is not None],
                "price": float(v["price"]),
                "available": bool(v["available"]),
                "image": (v.get("featured_image") or {}).get("src") or images.get(v.get("image_id")),
            } for v in p["variants"]],
        })
    save("products.json", "products", products)
    print(f"{len(products)} products")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    what = sys.argv[1:] or ["cats", "products"]
    if "cats" in what:
        sync_cats()
    if "products" in what:
        try:
            sync_products()
        except Exception as e:
            # Shopify rate-limits bursts; the previous products.json stays in place.
            print(f"! could not refresh products ({e}); keeping existing site/data/products.json. Try again in a minute.")
