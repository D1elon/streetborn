#!/usr/bin/env python3
"""Pull fresh cat + merch data into site/data/.

    python3 sync.py

Cats come from Shelterluv's public embed feed (the same one the old site's
iframe used). Merch comes from the Shopify store's public product feed.
No API keys needed. Run this before each deploy, or on a schedule
(e.g. a nightly GitHub Action / Netlify build hook).

The site also re-checks the Shelterluv feed live in the browser, so a cat that
gets adopted disappears right away even between syncs.
"""
import html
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
    (OUT / "cats.json").write_text(json.dumps({"synced": int(time.time()), "cats": cats}, indent=1))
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
    (OUT / "products.json").write_text(json.dumps({"synced": int(time.time()), "products": products}, indent=1))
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
