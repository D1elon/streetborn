# Streetborn — new site

Static rebuild of streetborn.org. Same fonts, palette, photos, logo and copy; new layout, motion, and
on-site cat profiles + merch.

```
site/         the deployable website (css, js, photos, data; the .html pages are built into it)
src/          page templates: layout.html + pages/*.html
content/      the words and photos of each page (what the editor changes)
build.py      python3 build.py  -> builds site/*.html from src/ + content/
sync.py       python3 sync.py   -> refreshes site/data/cats.json + products.json
```

## Hosting

- **Cloudflare Worker**: `wrangler.jsonc` serves the `site/` folder as static assets. `site/_headers` tells browsers how long
  to keep fonts, scripts, photos and data, so pages after the first load from the phone's own cache.
- **GitHub Pages**: `.github/workflows/pages.yml` publishes the same folder on every push to `main`.

## Preview locally

The built pages are not kept in git, so build first:

```bash
python3 build.py
```

```bash
python3 -m http.server 4173 --directory site
```

Then open http://localhost:4173

## How the integrations work

- **Cats** — `sync.py` pulls every adoptable cat (photos, bio, fee, application link) from the rescue's
  public Shelterluv feed into `site/data/cats.json`. In the browser the site also checks the live feed,
  so adopted cats drop off and new cats appear without a rebuild. Applications still go through Shelterluv.
- **Shop** — `sync.py` pulls the Shopify catalogue into `site/data/products.json`. In the browser the site
  reads the live catalogue from Shopify first (kept 5 minutes per tab) and only falls back to that saved copy
  if Shopify is slow or rate-limits. Visitors pick a
  size/color and add to a bag on-site; "Checkout" hands the bag to the real Shopify checkout at
  shop.streetborn.org. No API keys anywhere.
- **Events** — `site/data/events.json`, edited through the editor (below). Past events move to "previously" on their own.
- **Donate** — links to Givebutter / Chewy / Amazon wishlists, same as before.
- **Contact form** — sent through Web3Forms, which emails each message to the hello@streetborn.org group (recipient is set in the Web3Forms dashboard). Its public
  access key goes in `site/assets/js/contact.js` (`ACCESS_KEY`).

`.github/workflows/sync.yml` runs `python3 sync.py` every hour and publishes when the cats or the merch
changed, so new products and updated bios appear on their own. You can also run it by hand.

`sync.py` also saves small WebP copies of the cat photos into `site/assets/cats/` (it needs Pillow:
`pip install pillow`). Cards and the gallery strip use those; the big gallery photo is still the
original from Shelterluv. A cat or photo added since the last sync shows the original until you sync again.

## Editing without code (the CMS)

The rescue edits events, page text and photos at https://app.pagescms.org (Pages CMS). It saves straight
to this repository, and both hosts rebuild in about a minute. `EDITING.md` is the guide for editors.

- `.pages.yml` describes the editor's forms. It is generated: run `python3 tools/cms.py`.
- A page's editable bits are the elements marked `data-edit="s1.heading"` (plain text),
  `data-edit-html` (may contain tags) or `data-edit-img` (photo) in `src/pages/*.html`; their values are in
  `content/<page>.json`. To make something else editable, add a marker and a value, then run `tools/cms.py`.
- Photos uploaded through the editor land in `site/assets/img/` and are shrunk by
  `.github/workflows/photos.yml` (`tools/shrink.py`).
- Set-up: install the Pages CMS GitHub App on this repository only, then invite editors by email from the
  editor's Collaborators page. Editors need no GitHub account and get no access to the code.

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
