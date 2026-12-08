#!/usr/bin/env python3
"""Render tools/share.html (the link-preview picture) to site/assets/img/share.jpg.

Needs Google Chrome or Chromium, plus Pillow (pip install pillow).
Run it again whenever you change share.html:   python3 tools/share.py
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
W, H = 1200, 630

chrome = next((p for p in map(shutil.which, ("google-chrome", "chromium", "chromium-browser", "chrome")) if p), None)
if not chrome:
    sys.exit("Chrome / Chromium not found")

with tempfile.TemporaryDirectory() as tmp:
    png = Path(tmp) / "share.png"
    subprocess.run([chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    f"--user-data-dir={tmp}/profile", f"--window-size={W},{H}", "--virtual-time-budget=4000",
                    f"--screenshot={png}", (ROOT / "tools" / "share.html").as_uri()],
                   check=True, capture_output=True)
    im = Image.open(png).convert("RGB")
    assert im.size == (W, H), im.size
    out = ROOT / "site" / "assets" / "img" / "share.jpg"
    im.save(out, "JPEG", quality=88, optimize=True, progressive=True)
    print(f"wrote {out.relative_to(ROOT)}  {out.stat().st_size // 1024} KB")
