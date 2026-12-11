# Streetborn — new site

Static rebuild of streetborn.org. Same fonts, palette, photos, logo and copy; new layout, motion, and
on-site cat profiles + merch.

```
site/         the deployable website (upload this folder to any static host)
src/          page templates: layout.html + pages/*.html
build.py      python3 build.py  -> regenerates site/*.html from src/
sync.py       python3 sync.py   -> refreshes site/data/cats.json + products.json
```

## Hosting

- **Cloudflare Worker**: `wrangler.jsonc` serves the `site/` folder as static assets. `site/_headers` tells browsers how long
  to keep fonts, scripts, photos and data, so pages after the first load from the phone's own cache.
  It also sends `X-Robots-Tag: noindex` on any `*.workers.dev` address, so search engines skip the preview;
  the rule doesn't match streetborn.org, so the real domain stays searchable once it's live.
- **GitHub Pages**: `.github/workflows/pages.yml` publishes the same folder on every push to `main`.

## Preview locally

```bash
python3 -m http.server 4173 --directory site
```

Then open http://localhost:4173

## How the integrations work

- **Cats** — `sync.py` pulls every adoptable cat (photos, bio, fee, application link) from the rescue's
  public Shelterluv feed into `site/data/cats.json`. In the browser the site also checks the live feed,
  so adopted cats drop off and new cats appear without a rebuild. Applications still go through Shelterluv.
- **Shop** — `sync.py` pulls the Shopify catalogue into `site/data/products.json`. Visitors pick a
  size/color and add to a bag on-site; "Checkout" hands the bag to the real Shopify checkout at
  shop.streetborn.org. No API keys anywhere.
- **Events** — edit `site/data/events.json`. Past events move to "previously" on their own.
- **Donate** — links to Givebutter / Chewy / Amazon wishlists, same as before.
- **Contact form** — needs a form endpoint. Paste one into `site/assets/js/contact.js` (`ENDPOINT`).

Run `python3 sync.py` before deploying (or nightly on the host) to keep bios, fees and merch stock current.

`sync.py` also saves small WebP copies of the cat photos into `site/assets/cats/` (it needs Pillow:
`pip install pillow`). Cards and the gallery strip use those; the big gallery photo is still the
original from Shelterluv. A cat or photo added since the last sync shows the original until you sync again.

## The fun layer

All of it lives in `site/assets/js/fx.js` and is optional: the site works without it, and it respects
"reduce motion".

- Home hero: Aegon is a cutout (`assets/img/aegon.webp`, original kept in `tools/originals/`) over a
  spinning sunburst. Click him to boop.
- Cards lean toward the mouse and a small label follows the cursor ("meet Sisu", "quick view").
- Cats page: "Surprise me" picks a random cat. Press `/` to jump to the search box.
- Phones get a bottom tab bar (Cats / Shop / Donate / Foster / Bag), and cat + merch pop-ups become
  bottom sheets you can swipe down to close.
- Type `meow` anywhere (with a keyboard) for zoomies.
- `site/manifest.webmanifest` + icons make "Add to Home Screen" look right.

The picture shown when a link to the site is shared (Messages, Instagram, Facebook...) is
`site/assets/img/share.jpg`. Its design is `tools/share.html`; `python3 tools/share.py` re-renders it
(needs Chrome and Pillow). The preview needs the site's full address: set `SITE_URL` in `build.py`
when the site moves to its real domain.

`tools/audit.js` is a dev-only layout checker (clipped text, overflow, tiny tap targets). It is not part
of the site; instructions are at the top of the file.
