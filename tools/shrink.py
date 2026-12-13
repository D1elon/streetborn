#!/usr/bin/env python3
"""Shrink oversized photos in site/assets/img (run by .github/workflows/photos.yml after an upload).

A photo straight off a phone is several MB and thousands of pixels wide. Anything over 450 KB or
wider than 1800px is scaled down and re-saved under the same name, so the pages keep working.
Needs Pillow.
"""
from pathlib import Path

from PIL import Image, ImageOps

IMG = Path(__file__).resolve().parent.parent / "site" / "assets" / "img"
MAX_W, MAX_BYTES = 1800, 450_000
FORMATS = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}

for f in sorted(IMG.rglob("*")):
    fmt = FORMATS.get(f.suffix.lower())
    if not fmt or not f.is_file():
        continue
    size = f.stat().st_size
    try:
        im = Image.open(f)
        if size <= MAX_BYTES and im.width <= MAX_W:
            continue
        im = ImageOps.exif_transpose(im)
        if fmt == "JPEG":
            im = im.convert("RGB")
        im.thumbnail((MAX_W, MAX_W * 4), Image.LANCZOS)
        tmp = f.with_name(f.name + ".tmp")
        opts = {"JPEG": dict(quality=82, optimize=True, progressive=True), "WEBP": dict(quality=80, method=6),
                "PNG": dict(optimize=True)}[fmt]
        im.save(tmp, fmt, **opts)
        if tmp.stat().st_size < size:
            tmp.replace(f)
            print(f"{f.name}: {size // 1024} KB -> {f.stat().st_size // 1024} KB")
        else:
            tmp.unlink()
    except Exception as e:  # never let one odd file stop the rest
        print(f"! skipped {f.name}: {e}")
