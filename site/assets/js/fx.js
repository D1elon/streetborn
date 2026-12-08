/* STREETBORN — the fun layer.
   Everything in here is progressive enhancement: the site works fine without it.
   Loaded on every page right after core.js. */
(() => {
  'use strict';
  if (!window.SB) return;
  const { $, $$, toast } = window.SB;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const buzz = (ms = 12) => { try { navigator.vibrate?.(ms); } catch {} };

  /* ------------------------------------------- photos fade in when loaded */
  document.documentElement.classList.add('fx');
  const loaded = (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('is-loaded'); };
  document.addEventListener('load', loaded, true);
  document.addEventListener('error', loaded, true);
  $$('img').forEach((i) => i.complete && i.classList.add('is-loaded'));

  /* ---------------------------------- cards lean toward the cursor (mouse) */
  if (fine && !reduced) {
    let cur = null;
    const reset = () => {
      if (!cur) return;
      cur.classList.remove('is-tilting'); cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); cur = null;
    };
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest?.('.cat,.product');
      const ph = card ? card.querySelector('.cat__photo,.product__photo') : null;
      if (ph !== cur) reset();
      if (!ph) return;
      cur = ph;
      const r = ph.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      ph.classList.add('is-tilting');
      ph.style.setProperty('--ry', ((x - 0.5) * 11).toFixed(2) + 'deg');
      ph.style.setProperty('--rx', ((0.5 - y) * 9).toFixed(2) + 'deg');
      ph.style.setProperty('--gx', (x * 100).toFixed(0) + '%');
      ph.style.setProperty('--gy', (y * 100).toFixed(0) + '%');
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', reset);
    addEventListener('scroll', reset, { passive: true });
  }

  /* ------------------------------------- a little label that rides the cursor */
  if (fine) {
    const tag = document.createElement('div');
    tag.className = 'cursor-tag'; tag.setAttribute('aria-hidden', 'true');
    document.body.append(tag);
    let tx = 0, ty = 0, x = 0, y = 0, on = false, raf = 0;
    const hide = () => { on = false; tag.classList.remove('on'); };
    const loop = () => {
      x += (tx - x) * 0.24; y += (ty - y) * 0.24;
      tag.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      raf = on || Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = e.target.closest?.('[data-cursor]');
      tx = e.clientX + 16; ty = e.clientY + 20;
      if (el) {
        if (!on) { x = tx; y = ty; }
        if (tag.textContent !== el.dataset.cursor) tag.textContent = el.dataset.cursor;
        on = true; tag.classList.add('on');
      } else if (on) hide();
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    addEventListener('scroll', hide, { passive: true });
  }

  /* ---------------------------------------- rails: grab and drag with a mouse */
  $$('.rail').forEach((rail) => {
    let down = null, moved = false;
    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button) return;
      down = { x: e.clientX, left: rail.scrollLeft }; moved = false;
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!moved && Math.abs(dx) > 6) { moved = true; rail.classList.add('is-grabbing'); }
      if (moved) rail.scrollLeft = down.left - dx;
    });
    const up = () => {
      if (!down) return;
      down = null;
      if (moved) { rail.classList.remove('is-grabbing'); setTimeout(() => (moved = false), 0); }
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // a drag is not a click
    rail.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    rail.addEventListener('dragstart', (e) => e.preventDefault());
  });

  /* ------------------------------------------------- hero stickers: drag them */
  $$('.stk').forEach((el) => {
    let st = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch {}
      st = {
        x: e.clientX, y: e.clientY,
        dx: parseFloat(el.style.getPropertyValue('--dx')) || 0, dy: parseFloat(el.style.getPropertyValue('--dy')) || 0,
        box: (el.closest('.hero') || document.body).getBoundingClientRect(), r: el.getBoundingClientRect(),
      };
      el.classList.add('is-drag'); buzz(8);
    });
    el.addEventListener('pointermove', (e) => {
      if (!st) return;
      // can't be dragged out of the hero, so a sticker is never lost
      const dx = clamp(e.clientX - st.x, st.box.left - st.r.left + 4, st.box.right - st.r.right - 4);
      const dy = clamp(e.clientY - st.y, st.box.top - st.r.top + 4, st.box.bottom - st.r.bottom - 4);
      el.style.setProperty('--dx', st.dx + dx + 'px');
      el.style.setProperty('--dy', st.dy + dy + 'px');
    });
    const end = () => {
      if (!st) return;
      st = null; el.classList.remove('is-drag');
      el.style.setProperty('--rot', (Math.random() * 26 - 13).toFixed(1) + 'deg'); // lands a bit crooked
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  });

  /* ---------------------------------------------------------------- zoomies */
  let zooming = false;
  const zoomies = () => {
    if (zooming) return;
    toast('zoomies!!');
    if (reduced) return;
    zooming = true; buzz(30);
    const box = document.createElement('div');
    box.className = 'zoomies'; box.setAttribute('aria-hidden', 'true');
    const W = innerWidth, H = innerHeight, steps = Math.round(clamp(W / 68, 9, 22));
    const heading = Math.atan2(W, 0.5 * H) * 180 / Math.PI; // paws point the way they're running
    let html = '';
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1), side = i % 2 ? 1 : -1;
      const px = -30 + t * (W + 60) + side * 10, py = H * (0.8 - 0.5 * t) + side * 24;
      html += `<svg viewBox="0 0 64 64" style="left:${px.toFixed(0)}px;top:${py.toFixed(0)}px;--r:${(heading + side * 9).toFixed(0)}deg;animation-delay:${i * 75}ms"><use href="#i-paw"/></svg>`;
    }
    box.innerHTML = html;
    document.body.append(box);
    setTimeout(() => { box.remove(); zooming = false; }, steps * 75 + 1400);
  };
  window.SB.zoomies = zoomies;

  // type "meow" (or "pspsps") anywhere. "/" jumps to the cat search.
  let typed = '';
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    const search = $('#cat-search');
    if (e.key === '/' && search) { e.preventDefault(); search.focus(); return; }
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-8);
    if (typed.endsWith('meow') || typed.endsWith('pspsps')) { typed = ''; zoomies(); }
  });

  /* ------------------------------------------- the cat peeking over the footer */
  const peek = $('.peek');
  if (peek) {
    const btn = $('button', peek);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => peek.classList.toggle('is-up', e.isIntersecting), { rootMargin: '0px 0px -10% 0px' }).observe(peek);
    } else peek.classList.add('is-up');
    // eyes follow the cursor (or the last place you touched)
    const look = (cx, cy) => {
      if (!peek.classList.contains('is-up')) return;
      const r = peek.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height * 0.72);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 200);
      peek.style.setProperty('--px', (dx / d * 7.5 * k).toFixed(1) + 'px');
      peek.style.setProperty('--py', (dy / d * 1.8 * k).toFixed(1) + 'px');
    };
    addEventListener('pointermove', (e) => look(e.clientX, e.clientY), { passive: true });
    addEventListener('pointerdown', (e) => look(e.clientX, e.clientY), { passive: true });
    const lines = ['mrow.', 'no touching.', 'pspsps yourself.', 'i live here now.'];
    let boops = 0;
    btn.addEventListener('click', () => {
      buzz();
      peek.classList.add('is-duck');
      setTimeout(() => peek.classList.remove('is-duck'), 700);
      boops++;
      if (boops % 5 === 0) zoomies(); else toast(lines[(boops - 1) % lines.length]);
    });
  }

  /* ----------------------------- manifesto: words light up as you scroll past */
  const man = $('[data-words]');
  if (man && !reduced) {
    const words = [];
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part.trim()) { frag.append(part); return; }
          const s = document.createElement('span'); s.className = 'mw'; s.textContent = part;
          words.push(s); frag.append(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(man);
    let lit = -1, ticking = false;
    const paint = () => {
      ticking = false;
      const r = man.getBoundingClientRect(), vh = innerHeight;
      // 0 when the text enters near the bottom of the screen, 1 once its last line reaches the middle
      const p = clamp((vh * 0.88 - r.top) / (r.height + vh * 0.38), 0, 1);
      const n = Math.round(p * words.length);
      if (n === lit) return;
      lit = n; words.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
    addEventListener('resize', paint);
    paint();
  }

  /* --------------------------- phone: pull a bottom sheet down to dismiss it */
  const sheet = $('#sheet');
  if (sheet) {
    let t0 = null, pulling = false;
    sheet.addEventListener('touchstart', (e) => {
      t0 = null; pulling = false;
      if (innerWidth > 700 || e.touches.length !== 1) return;
      const sc = $('.sheet__inner', sheet);
      if (!sc || sc.scrollTop > 0) return; // only from the very top, otherwise it's just scrolling
      t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });
    sheet.addEventListener('touchmove', (e) => {
      if (!t0) return;
      const dx = e.touches[0].clientX - t0.x, dy = e.touches[0].clientY - t0.y;
      if (!pulling) {
        if ((Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) || dy < -6) { t0 = null; return; } // sideways = gallery, up = scroll
        if (dy <= 10) return;
        if (!e.cancelable) { t0 = null; return; } // the browser already started its own scroll / bounce: leave it alone
        pulling = true; sheet.classList.add('is-pulling');
      }
      if (e.cancelable) e.preventDefault();
      sheet.style.transform = `translateY(${Math.max(0, dy - 10)}px)`;
    }, { passive: false });
    const end = (e) => {
      if (!t0 || !pulling) { t0 = null; return; }
      const dy = e.changedTouches[0].clientY - t0.y;
      t0 = null; pulling = false; sheet.classList.remove('is-pulling');
      if (dy > 110) {
        sheet.style.transition = 'transform .24s ease-in'; sheet.style.transform = 'translateY(100%)';
        setTimeout(() => { if (sheet.open) sheet.close(); sheet.style.transition = ''; sheet.style.transform = ''; }, 240);
      } else {
        sheet.style.transition = 'transform .35s cubic-bezier(.2,.8,.2,1)'; sheet.style.transform = '';
        setTimeout(() => (sheet.style.transition = ''), 360);
      }
    };
    sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
  }
})();
