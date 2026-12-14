/* STREETBORN — shared behaviour: nav, motion, bag, cat + merch sheets.
   Exposes a small global `SB` used by the page scripts. */
(() => {
  'use strict';

  const CONFIG = {
    shop: 'https://shop.streetborn.org',
    shelterluvFeed: 'https://new.shelterluv.com/api/v3/available-animals/100004170',
    shelterluv: 'https://new.shelterluv.com',
    donate: 'https://givebutter.com/streetborn',
    // What a donation covers (from the Donate page). Used for the little note in the bag.
    tiers: [
      [150, 'fully covers a spay/neuter & post-surgical care'],
      [75, 'funds core vaccinations, FIV/FeLV testing & a vet visit'],
      [35, 'supplies an adult foster cat with a month of food & litter'],
      [15, 'covers flea/tick preventative, a microchip & maybe a churu'],
    ],
  };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = (id, size = 20) => `<svg width="${size}" height="${size}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  /** Shopify CDN can resize on the fly. */
  const shopImg = (src, w) => (src ? src + (src.includes('?') ? '&' : '?') + 'width=' + w : '');

  /* ------------------------------------------------------- clean URLs */
  // Some hosts (Cloudflare) serve cats.html at /cats and answer every "cats.html" link with a redirect:
  // one wasted round trip per click. Once we have landed on such a URL we know the host does this,
  // so for the rest of the visit links go straight to the short address. Other hosts are untouched.
  let clean = false;
  try {
    clean = sessionStorage.getItem('sb-clean') === '1';
    if (!clean && /^\/(.*\/)?[^./]+$/.test(location.pathname)) { clean = true; sessionStorage.setItem('sb-clean', '1'); }
  } catch { /* storage blocked: links just keep their .html */ }
  if (clean) {
    const tidy = (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      const h = a && a.getAttribute('href');
      if (h && /^[a-z0-9-]+\.html(?=$|[#?])/.test(h)) a.setAttribute('href', h.replace('.html', '').replace(/^index(?=$|[#?])/, './'));
    };
    ['pointerdown', 'touchstart', 'click'].forEach((t) => document.addEventListener(t, tidy, { capture: true, passive: true }));
  }

  /* ---------------------------------------------------------------- nav */
  const header = $('.header');
  const burger = $('.burger');
  const menu = $('#menu');
  $$('#menu nav a').forEach((a, i) => a.style.setProperty('--i', i));
  const setMenu = (open) => {
    burger.setAttribute('aria-expanded', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 550); }
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  burger?.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') setMenu(false); });
  matchMedia('(min-width:1061px)').addEventListener('change', (e) => e.matches && setMenu(false));

  // hide header on scroll down, show on scroll up
  let lastY = scrollY, vel = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (y < 0 || y > document.documentElement.scrollHeight - innerHeight) return; // rubber-band overscroll (iOS)
    vel = y - lastY;
    if (Math.abs(vel) > 4) header.classList.toggle('is-hidden', vel > 0 && y > 300 && burger.getAttribute('aria-expanded') !== 'true');
    lastY = y;
  }, { passive: true });

  $$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ------------------------------------------------------------- motion */
  // reveal on scroll
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    : null;
  // cards inside a sideways rail come in together when the rail arrives, not one by one as you swipe
  const railIO = io ? new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.dataset.seen = '1'; $$('[data-reveal]', e.target).forEach((c) => c.classList.add('in')); railIO.unobserve(e.target); } }), { threshold: 0.08 }) : null;
  const reveal = (root = document) => $$('[data-reveal]:not(.in)', root).forEach((el) => {
    const rail = el.closest('.rail');
    if (!io) el.classList.add('in');
    else if (!rail) io.observe(el);
    else if (rail.dataset.seen) el.classList.add('in');
    else railIO.observe(rail);
  });
  reveal();

  // split headline into rising words (build.py already does this for page headlines, so this is only a fallback)
  $$('.rise').forEach((el) => {
    if ($('.w', el)) return;
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part.trim()) { frag.append(part); return; }
            const w = document.createElement('span'); w.className = 'w';
            const inner = document.createElement('span'); inner.textContent = part; inner.style.setProperty('--i', i++);
            w.append(inner); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
  });

  // marquees: seamless loop that speeds up / leans with scroll
  const marquees = $$('.marquee').map((el) => {
    const track = $('.marquee__track', el);
    const base = track.innerHTML; const count = track.children.length;
    const fill = () => { track.innerHTML = base; const w = track.scrollWidth || 1; const n = Math.ceil((innerWidth * 2) / w) + 1; track.innerHTML = base.repeat(n); [...track.children].slice(count).forEach((c) => { c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; }); return w; };
    return { el, track, w: fill(), fill, vis: true, x: 0, speed: +el.dataset.speed || 50, dir: el.dataset.dir === 'right' ? 1 : -1, hold: false };
  });
  // linked marquees slow to a stop under the cursor / keyboard focus so the words are easy to hit
  marquees.forEach((m) => {
    if (!m.el.querySelector('a')) return;
    m.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') m.hold = true; });
    m.el.addEventListener('pointerleave', () => { m.hold = false; });
    m.el.addEventListener('focusin', (e) => { if (!e.target.matches(':focus-visible')) return; m.hold = true; m.stop = true; m.x = Math.min(0, 24 - e.target.offsetLeft); m.track.style.transform = `translate3d(${m.x}px,0,0)`; m.el.scrollLeft = 0; });
    m.el.addEventListener('focusout', () => { m.hold = false; m.stop = false; });
  });
  if (marquees.length && !reduced) {
    // touch scrolling is fast and bursty, so the scroll "boost" is for mouse / trackpad only
    const canBoost = matchMedia('(hover:hover) and (pointer:fine)').matches;
    if ('IntersectionObserver' in window) {
      const mio = new IntersectionObserver((entries) => entries.forEach((e) => { const m = marquees.find((x) => x.el === e.target); if (m) m.vis = e.isIntersecting; }), { rootMargin: '80px 0px' });
      marquees.forEach((m) => mio.observe(m.el));
    }
    let t0 = performance.now(), boost = 0;
    const tick = (t) => {
      const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
      boost += ((canBoost ? Math.min(6, Math.abs(vel) / 12) : 0) - boost) * 0.08; vel *= 0.9;
      marquees.forEach((m) => {
        if (!m.vis) return;
        m.k = (m.k ?? 1) + ((m.stop ? 0 : m.hold ? 0.18 : 1) - (m.k ?? 1)) * 0.06;
        m.x += m.dir * m.speed * (1 + (m.hold ? 0 : boost)) * dt * m.k;
        if (m.x <= -m.w) m.x += m.w; if (m.x > 0) m.x -= m.w;
        m.track.style.transform = `translate3d(${m.x}px,0,0)`;
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    let rz, lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rz); rz = setTimeout(() => marquees.forEach((m) => (m.w = m.fill())), 200); });
    document.fonts?.ready.then(() => marquees.forEach((m) => (m.w = m.fill())));
  }

  // paw stamp wherever you click (desktop pointers only)
  if (!reduced && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    addEventListener('pointerdown', (e) => {
      if (e.target.closest('input,textarea,select,dialog')) return;
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('class', 'stamp'); s.setAttribute('viewBox', '0 0 64 64');
      s.innerHTML = '<use href="#i-paw"/>';
      s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
      s.style.setProperty('--r', (Math.random() * 60 - 30).toFixed(0) + 'deg');
      document.body.append(s);
      setTimeout(() => s.remove(), 1150);
    });
  }

  // rails: arrow buttons
  const wireRail = (rail) => {
    const nav = document.querySelector(`[data-rail-nav="${rail.id}"]`);
    if (!nav) return;
    const [prev, next] = $$('button', nav);
    const step = () => Math.max(260, rail.clientWidth * 0.8);
    prev.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: 'smooth' }));
  };
  $$('.rail[id]').forEach(wireRail);

  // toast
  const toastEl = $('[data-toast]'); let toastT;
  const toast = (msg) => { const host = document.querySelector('dialog[open]') || document.body; if (toastEl.parentNode !== host) host.append(toastEl); /* stay above an open sheet / bag */ toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2400); };

  /* --------------------------------------------------------------- data */
  const getJSON = (url, ms = 8000) => {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    return fetch(url, { signal: c.signal }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(() => clearTimeout(t));
  };
  let catsP, productsP, liveP;
  const cats = () => (catsP ??= getJSON('data/cats.json').then((d) => d.cats));
  /** Shopify's product feed, reshaped the same way sync.py does it. */
  const plain = (html) => new DOMParser().parseFromString(html, 'text/html').documentElement.textContent.trim();
  const fromShopify = (p) => {
    // keep the pitch + bullet list; drop the giant size-guide tables
    const body = (p.body_html || '').split('<p><strong class="size-guide-title"')[0];
    const lines = body.split(/<br\s*\/?>|<\/p>|\n/).map(plain).filter(Boolean);
    const images = new Map(p.images.map((i) => [i.id, i.src]));
    return {
      id: p.id, handle: p.handle, title: p.title, url: `${CONFIG.shop}/products/${p.handle}`,
      blurb: lines.filter((l) => !l.startsWith('•')),
      details: lines.filter((l) => l.startsWith('•')).map((l) => l.replace(/^[• ]+/, '').trim()),
      options: p.options.filter((o) => !(o.name === 'Title' && o.values.length === 1 && o.values[0] === 'Default Title')).map((o) => ({ name: o.name, values: o.values })),
      images: p.images.map((i) => i.src),
      variants: p.variants.map((v) => ({
        id: v.id, options: [v.option1, v.option2, v.option3].filter((o) => o != null),
        price: parseFloat(v.price), available: !!v.available,
        image: v.featured_image?.src || images.get(v.image_id) || null,
      })),
    };
  };
  /** Merch straight from Shopify, so new products, prices and sold-out sizes show without a rebuild.
      Kept for 5 minutes per tab (Shopify rate-limits bursts). If Shopify is slow or says no,
      the copy saved by sync.py (data/products.json) is used instead. */
  const LIVE_KEY = 'sb-products', LIVE_MS = 5 * 60 * 1000;
  const products = () => (productsP ??= (async () => {
    const snap = getJSON('data/products.json').then((d) => d.products);
    snap.catch(() => {});
    try {
      const saved = JSON.parse(sessionStorage.getItem(LIVE_KEY) || 'null');
      if (saved && Date.now() - saved.at < LIVE_MS) return saved.list;
    } catch { /* no storage: fetch every time */ }
    try {
      const list = (await getJSON(`${CONFIG.shop}/products.json?limit=250`, 4000)).products.map(fromShopify);
      if (!list.length) throw new Error('empty');
      try { sessionStorage.setItem(LIVE_KEY, JSON.stringify({ at: Date.now(), list })); } catch { /* full or blocked */ }
      return list;
    } catch { return snap; }
  })());

  /** Live check against Shelterluv so adopted cats vanish and new arrivals show up
      between site rebuilds. Resolves to a merged list, or null if the feed is unreachable. */
  const liveCats = () => (liveP ??= Promise.all([cats().catch(() => []), getJSON(CONFIG.shelterluvFeed, 6000)]).then(([snap, feed]) => {
    const byId = new Map(snap.map((c) => [c.id, c]));
    return feed.animals.map((a) => {
      const old = byId.get(a.uniqueId);
      const photos = [...(a.photos || [])].sort((x, y) => (y.isCover - x.isCover) || (x.order_column - y.order_column)).map((p) => p.url);
      // small local copies made by sync.py, matched by photo URL (a photo added since the last sync just uses the original)
      const small = (list) => photos.map((u) => { const i = old ? old.photos.indexOf(u) : -1; return (i >= 0 && list?.[i]) || ''; });
      return {
        id: a.uniqueId, name: (a.name || '').trim(), sex: a.sex || 'Unknown',
        birthday: a.birthday ? +a.birthday : null, intake: a.intake_date ? +a.intake_date : null,
        ageGroup: a.age_group?.name || '', breed: a.breed || '',
        color: [a.primary_color, a.secondary_color].filter(Boolean).join(' & '),
        attributes: a.attributes || [], photos, cards: small(old?.cards).slice(0, 2), thumbs: small(old?.thumbs),
        bio: old?.bio || [], fee: old?.fee || '',
        applyUrl: `${CONFIG.shelterluv}/matchme/adopt/${a.uniqueId}`,
        profileUrl: old ? '' : a.public_url,
      };
    });
  }).catch(() => null));

  const ageOf = (c) => {
    if (!c.birthday) return { months: null, text: c.ageGroup || 'Age unknown', kitten: /kitten/i.test(c.ageGroup) };
    const months = Math.max(0, Math.floor((Date.now() / 1000 - c.birthday) / (30.44 * 86400)));
    const y = Math.floor(months / 12), m = months % 12;
    const text = months < 1 ? 'Under 1 mo' : months < 12 ? `${months} mo` : m && y < 3 ? `${y} yr ${m} mo` : `${y} yr${y > 1 ? 's' : ''}`;
    return { months, text, kitten: c.ageGroup ? /kitten/i.test(c.ageGroup) : months < 6 };
  };

  /* ---------------------------------------------------------------- bag */
  const KEY = 'streetborn.bag.v1';
  const bag = {
    items: (() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } })(),
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.items)); } catch {} this.render(); },
    add(item) {
      const hit = this.items.find((i) => i.vid === item.vid);
      if (hit) hit.qty += item.qty || 1; else this.items.push({ ...item, qty: item.qty || 1 });
      this.save(); try { navigator.vibrate?.(14); } catch {} $$('[data-bag-count]').forEach((el) => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
    },
    setQty(vid, qty) {
      if (qty <= 0) this.items = this.items.filter((i) => i.vid !== vid); else this.items.find((i) => i.vid === vid).qty = Math.min(qty, 20);
      this.save();
    },
    get count() { return this.items.reduce((n, i) => n + i.qty, 0); },
    get total() { return this.items.reduce((n, i) => n + i.qty * i.price, 0); },
    checkoutUrl() { return `${CONFIG.shop}/cart/${this.items.map((i) => `${i.vid}:${i.qty}`).join(',')}`; },
    render() {
      $$('[data-bag-count]').forEach((el) => { el.textContent = this.count; el.hidden = !this.count; });
      const list = $('[data-bag-items]'), foot = $('[data-bag-foot]');
      if (!list) return;
      foot.hidden = !this.items.length;
      if (!this.items.length) {
        list.innerHTML = `<div class="bag-empty"><svg viewBox="0 0 64 64"><use href="#i-paw"/></svg><strong>nothing in here but cat hair.</strong><p>Get a sick shirt, save a sick cat.</p><a class="btn" href="shop.html">Shop the merch</a></div>`;
        return;
      }
      list.innerHTML = this.items.map((i) => `
        <div class="bag-line">
          <img src="${esc(shopImg(i.image, 160))}" alt="" width="72" height="72" loading="lazy">
          <div><h4>${esc(i.title)}</h4><small>${esc(i.variant || '')}</small>
            <span class="qty"><button type="button" data-qty="${i.vid}" data-d="-1" aria-label="Remove one">−</button><span>${i.qty}</span><button type="button" data-qty="${i.vid}" data-d="1" aria-label="Add one">+</button></span>
          </div>
          <strong>${money(i.price * i.qty)}</strong>
        </div>`).join('');
      $('[data-bag-total]').textContent = money(this.total);
      $('[data-bag-checkout]').href = this.checkoutUrl();
      const tier = CONFIG.tiers.find(([amt]) => this.total >= amt);
      $('[data-bag-impact]').innerHTML = tier
        ? `For scale: <b>$${tier[0]}</b> ${esc(tier[1])}. 100% of proceeds go to the cats.`
        : `100% of all proceeds help Streetborn cats get healthy &amp; find their forever homes.`;
    },
  };
  const bagEl = $('#bag');
  const openBag = () => { bag.render(); if (!bagEl.open) bagEl.showModal(); };
  $$('[data-bag-open]').forEach((b) => b.addEventListener('click', openBag));
  bagEl?.addEventListener('click', (e) => {
    if (e.target === bagEl || e.target.closest('[data-close]')) bagEl.close();
    const q = e.target.closest('[data-qty]');
    if (q) { const it = bag.items.find((i) => String(i.vid) === q.dataset.qty); if (it) bag.setQty(it.vid, it.qty + +q.dataset.d); }
  });
  addEventListener('storage', (e) => { if (e.key === KEY) { try { bag.items = JSON.parse(e.newValue) || []; } catch {} bag.render(); } });
  bag.render();

  /* -------------------------------------------------------------- cards */
  // the second photo only shows on hover, so touch devices skip it (halves the photos a phone downloads)
  const canHover = matchMedia('(hover:hover)').matches;
  const catCard = (c, i = 0) => {
    const age = ageOf(c);
    const tag = age.kitten ? 'kitten' : (c.intake && Date.now() / 1000 - c.intake < 21 * 86400 ? 'new' : '');
    return `<a class="cat" href="cats.html#cat/${esc(c.id)}" data-cat="${esc(c.id)}" data-cursor="meet ${esc(c.name)}" data-reveal style="--i:${i % 6};--tilt:${i % 2 ? 1 : -1}deg">
      <div class="cat__photo">${tag ? `<span class="cat__tag">${tag}</span>` : ''}
        ${c.photos[0] ? `<img src="${esc(c.cards?.[0] || c.photos[0])}" alt="${esc(c.name)}" loading="lazy" decoding="async">` : ''}
        ${canHover && c.photos[1] ? `<img src="${esc(c.cards?.[1] || c.photos[1])}" alt="" loading="lazy" decoding="async">` : ''}
      </div>
      <div class="cat__name">${esc(c.name)}</div>
      <div class="cat__meta">${esc([c.sex !== 'Unknown' ? c.sex : '', age.text, c.color].filter(Boolean).join(' · '))}</div>
    </a>`;
  };

  const productCard = (p, i = 0) => {
    const prices = p.variants.map((v) => v.price), min = Math.min(...prices);
    const soldOut = !p.variants.some((v) => v.available);
    const colors = p.options.find((o) => /colou?r/i.test(o.name));
    return `<a class="product" href="shop.html#merch/${esc(p.handle)}" data-product="${esc(p.handle)}" data-cursor="quick view" data-reveal style="--i:${i % 6}">
      <div class="product__photo">${soldOut ? '<span class="product__tag">sold out</span>' : ''}
        <img src="${esc(shopImg(p.images[0], 700))}" alt="${esc(p.title)}" loading="lazy" decoding="async" width="700" height="700">
        ${canHover && p.images[1] ? `<img src="${esc(shopImg(p.images[1], 700))}" alt="" loading="lazy" decoding="async" width="700" height="700">` : ''}
        <span class="product__add" aria-hidden="true">+</span>
      </div>
      <div class="product__title">${esc(p.title)}</div>
      <div class="product__meta"><span>${money(min)}${Math.max(...prices) > min ? '+' : ''}</span><span>${colors ? colors.values.length + ' colors' : ''}</span></div>
    </a>`;
  };

  /* -------------------------------------------------------------- sheet */
  const sheet = $('#sheet'), sheetBody = $('[data-sheet]');
  let sheetKeys = null;
  const closeSheet = () => sheet.open && sheet.close();
  sheet?.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]')) closeSheet(); });
  sheet?.addEventListener('close', () => {
    if (/^#(cat|merch)\//.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (sheetKeys) { removeEventListener('keydown', sheetKeys); sheetKeys = null; }
    sheetBody.innerHTML = '';
  });

  const galleryHTML = (photos, alt, contain, thumbs = []) => `
    <div class="gallery ${contain ? 'gallery--contain' : ''}">
      <div class="gallery__main"${thumbs[0] ? ` style="background-image:url('${esc(thumbs[0])}')"` : ''}><img src="${esc(photos[0] || '')}" alt="${esc(alt)}">
        ${photos.length > 1 ? `<button class="gallery__nav gallery__nav--prev" type="button" aria-label="Previous photo">${icon('arrow')}</button><button class="gallery__nav gallery__nav--next" type="button" aria-label="Next photo">${icon('arrow')}</button><span class="gallery__count">1 / ${photos.length}</span>` : ''}
      </div>
      ${photos.length > 1 ? `<div class="gallery__thumbs">${photos.map((p, i) => `<button type="button" data-i="${i}" aria-label="Photo ${i + 1}" ${i ? '' : 'aria-current="true"'}><img src="${esc(thumbs[i] || (contain ? shopImg(p, 120) : p))}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
    </div>`;

  const wireGallery = (photos, small = []) => {
    let idx = 0;
    const count = $('.gallery__count', sheet), thumbs = $$('.gallery__thumbs button', sheet);
    const goSafe = (i) => {
      idx = (i + photos.length) % photos.length;
      const old = $('.gallery__main img', sheet), img = old.cloneNode();
      old.parentNode.style.backgroundImage = small[idx] ? `url('${small[idx]}')` : '';
      img.src = photos[idx]; old.replaceWith(img); // swap node so the fade-in replays
      if (count) count.textContent = `${idx + 1} / ${photos.length}`;
      thumbs.forEach((t, j) => {
        if (j === idx) { t.setAttribute('aria-current', 'true'); t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }
        else t.removeAttribute('aria-current');
      });
    };
    $('.gallery__nav--prev', sheet)?.addEventListener('click', () => goSafe(idx - 1));
    $('.gallery__nav--next', sheet)?.addEventListener('click', () => goSafe(idx + 1));
    thumbs.forEach((t) => t.addEventListener('click', () => goSafe(+t.dataset.i)));
    // swipe
    let sx = null; const gm = $('.gallery', sheet);
    gm.addEventListener('touchstart', (e) => (sx = e.target.closest('.gallery__thumbs') ? null : e.touches[0].clientX), { passive: true });
    gm.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) goSafe(idx + (dx < 0 ? 1 : -1)); sx = null; }, { passive: true });
    sheetKeys = (e) => { if (e.key === 'ArrowRight') goSafe(idx + 1); if (e.key === 'ArrowLeft') goSafe(idx - 1); };
    addEventListener('keydown', sheetKeys);
    return { show: (src) => { const i = photos.indexOf(src); if (i >= 0) goSafe(i); } };
  };

  const share = async (title, hash) => {
    const url = location.origin + location.pathname.replace(/[^/]*$/, '') + hash;
    try { if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); toast('link copied — go tell a friend'); } } catch {}
  };

  const openCat = async (id) => {
    // open instantly from the local snapshot; only wait on the live feed for cats we don't know yet
    const key = String(id).toLowerCase();
    const pick = (list) => (list || []).find((x) => x.id.toLowerCase() === key || x.name.toLowerCase() === key);
    const c = pick(await cats().catch(() => [])) || pick(await liveCats());
    if (!c) { toast('that cat may have found a home!'); return; }
    const age = ageOf(c);
    const bio = c.bio.length ? c.bio.map((p) => `<p>${esc(p)}</p>`).join('')
      : `<p>${esc(c.name)} is still working on a bio (busy schedule: naps, snacks, zoomies).${c.profileUrl ? ` <a href="${esc(c.profileUrl)}" target="_blank" rel="noopener">See the full profile ↗</a>` : ' Reach out and we’ll tell you everything.'}</p>`;
    sheetBody.innerHTML = `
      <button class="icon-btn sheet__close" type="button" data-close aria-label="Close">${icon('x', 22)}</button>
      ${galleryHTML(c.photos, c.name, false, c.thumbs || [])}
      <div class="sheet__info">
        <div><span class="label">${esc(c.id)} · available now</span><h2>${esc(c.name)}</h2></div>
        <dl class="facts">
          <div><dt>Age</dt><dd>${esc(age.text)}</dd></div>
          <div><dt>Sex</dt><dd>${esc(c.sex)}</dd></div>
          <div><dt>Breed</dt><dd>${esc(c.breed || '—')}</dd></div>
          <div><dt>Adoption fee</dt><dd>${esc(c.fee || 'See adoption fees')}</dd></div>
        </dl>
        ${c.attributes.length ? `<div class="chips">${c.attributes.map((a) => `<span class="chip chip--static">${esc(a)}</span>`).join('')}</div>` : ''}
        <div class="prose">${bio}</div>
        <div class="also">
          <span class="label">Can’t adopt right now?</span>
          <div class="also__links"><a class="chip" href="foster.html">Foster</a><a class="chip" href="donate.html">Sponsor their care</a><a class="chip" href="shop.html">Wear the merch</a></div>
        </div>
        <div class="sheet__cta">
          <a class="btn" href="${esc(c.applyUrl)}" target="_blank" rel="noopener">Apply to adopt <span class="cta-name">${esc(c.name)}</span> ${icon('arrow', 18)}</a>
          <button class="btn btn--ghost" type="button" data-share>Share</button>
        </div>
      </div>`;
    $('[data-share]', sheet).addEventListener('click', () => share(`Meet ${c.name} — Streetborn Cat Rescue`, `cats.html#cat/${c.id}`));
    if (!sheet.open) sheet.showModal();
    wireGallery(c.photos, c.thumbs || []);
    history.replaceState(null, '', `#cat/${c.id}`);
  };

  const openProduct = async (handle) => {
    const p = (await products()).find((x) => x.handle === handle);
    if (!p) return;
    const sel = p.options.map((o, i) => (p.variants.find((v) => v.available) || p.variants[0]).options[i]);
    const find = () => p.variants.find((v) => v.options.every((o, i) => o === sel[i])) || p.variants.find((v) => !v.options.length);
    const details = p.details.length ? p.details : p.blurb.slice(1);
    sheetBody.innerHTML = `
      <button class="icon-btn sheet__close" type="button" data-close aria-label="Close">${icon('x', 22)}</button>
      ${galleryHTML(p.images.map((s) => shopImg(s, 1000)), p.title, true)}
      <div class="sheet__info">
        <div><span class="label">Streetborn merch</span><h2 style="font-size:clamp(1.9rem,4vw,2.8rem)">${esc(p.title)}</h2></div>
        <div class="price" data-price></div>
        ${p.options.map((o, oi) => `<div class="opt"><span class="label">${esc(o.name)}: <span data-optlabel="${oi}"></span></span><div class="opt__vals">${o.values.map((v) => `<button type="button" data-opt="${oi}" data-val="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>`).join('')}
        <p>${esc(p.blurb[0] || '')}</p>
        ${details.length ? `<ul class="bullets">${details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
        <p class="fine">100% of all proceeds help Streetborn cats get healthy &amp; find their forever homes. <a class="link" href="${esc(p.url)}" target="_blank" rel="noopener">Size guide &amp; full details ↗</a></p>
        <div class="sheet__cta">
          <button class="btn" type="button" data-add></button>
          <button class="btn btn--ghost" type="button" data-share>Share</button>
        </div>
      </div>`;
    if (!sheet.open) sheet.showModal();
    const photos = p.images.map((s) => shopImg(s, 1000));
    const gal = wireGallery(photos);
    const addBtn = $('[data-add]', sheet);
    const sync = (showImg) => {
      const v = find();
      $$('[data-opt]', sheet).forEach((b) => {
        const oi = +b.dataset.opt, on = sel[oi] === b.dataset.val;
        b.setAttribute('aria-pressed', on);
        const probe = sel.map((s, i) => (i === oi ? b.dataset.val : s));
        const pv = p.variants.find((x) => x.options.every((o, i) => o === probe[i]));
        b.classList.toggle('is-out', !pv || !pv.available);
      });
      $$('[data-optlabel]', sheet).forEach((el) => (el.textContent = sel[+el.dataset.optlabel]));
      $('[data-price]', sheet).textContent = money((v || p.variants[0]).price);
      addBtn.disabled = !v || !v.available;
      addBtn.innerHTML = !v || !v.available ? 'Sold out' : `Add to bag ${icon('arrow', 18)}`;
      if (showImg && v?.image) gal.show(shopImg(v.image, 1000));
    };
    $$('[data-opt]', sheet).forEach((b) => b.addEventListener('click', () => { sel[+b.dataset.opt] = b.dataset.val; sync(/colou?r/i.test(p.options[+b.dataset.opt].name)); }));
    addBtn.addEventListener('click', () => {
      const v = find(); if (!v) return;
      bag.add({ vid: v.id, handle: p.handle, title: p.title, variant: v.options.join(' / '), price: v.price, image: v.image || p.images[0] });
      closeSheet(); openBag(); toast('in the bag. the cats say thanks.');
    });
    $('[data-share]', sheet).addEventListener('click', () => share(p.title + ' — Streetborn', `shop.html#merch/${p.handle}`));
    sync(false);
    history.replaceState(null, '', `#merch/${p.handle}`);
  };

  // any cat / product card anywhere opens its sheet
  document.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const c = e.target.closest('[data-cat]'); if (c) { e.preventDefault(); openCat(c.dataset.cat); return; }
    const p = e.target.closest('[data-product]'); if (p) { e.preventDefault(); openProduct(p.dataset.product); }
  });
  const route = () => {
    const m = location.hash.match(/^#(cat|merch)\/(.+)$/);
    if (m) (m[1] === 'cat' ? openCat : openProduct)(decodeURIComponent(m[2]));
  };
  addEventListener('hashchange', route); route();

  window.SB = { CONFIG, $, $$, esc, money, icon, shopImg, reveal, toast, cats, liveCats, products, ageOf, catCard, productCard, bag, openBag, openCat, openProduct, wireRail };
  document.dispatchEvent(new Event('sb:ready'));
})();
