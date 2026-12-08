/* Home page: live cat rail, merch rail, next event, boop-able hero cat. */
(() => {
  const { $, $$, esc, cats, liveCats, products, catCard, productCard, reveal, icon } = window.SB;

  // --- cats rail
  const rail = $('#cat-rail');
  if (rail) {
    const paint = (list, quiet) => {
      const shown = list.slice(0, 8);
      rail.innerHTML = shown.map(catCard).join('') +
        `<a class="rail__more" href="cats.html"><strong>see all ${list.length} cats</strong><span class="label">the whole lineup →</span></a>`;
      $$('[data-cat-count]').forEach((n) => (n.textContent = list.length));
      if (quiet) $$('[data-reveal]', rail).forEach((c) => c.classList.add('in')); // live update: swap in place, no second entrance
      reveal(rail);
    };
    let ids = '';
    cats().then((l) => { ids = l.map((c) => c.id).join(); paint(l); }).catch(() => {});
    liveCats().then((l) => { if (l && l.map((c) => c.id).join() !== ids) paint(l, !!ids); });
  }

  // --- merch rail
  const merch = $('#merch-rail');
  if (merch) products().then((list) => {
    merch.innerHTML = list.filter((p) => p.variants.some((v) => v.available)).slice(0, 8).map(productCard).join('') +
      `<a class="rail__more" href="shop.html" style="border-color:var(--wine);color:var(--ink)"><strong>shop it all</strong><span class="label">${list.length} pieces →</span></a>`;
    reveal(merch);
  }).catch(() => { merch.innerHTML = `<a class="rail__more" href="shop.html"><strong>shop the merch</strong></a>`; });

  // --- next event teaser
  const next = $('[data-next-event]');
  if (next) fetch('data/events.json').then((r) => r.json()).then(({ events }) => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const e = events.filter((x) => new Date(x.date + 'T23:59:59') >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (!e) return;
    const d = new Date(e.date + 'T12:00:00');
    next.innerHTML = `<span class="sticker sticker--cream">next up</span>
      <h2 style="margin:1.2rem 0 .6rem">${esc(e.title)}</h2>
      <p class="label" style="margin-bottom:1.4rem">${esc(d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))} · ${esc(e.time)} · ${esc(e.where)}</p>
      <a class="btn btn--ink" href="events.html">All events ${icon('arrow', 18)}</a>`;
    next.closest('section').hidden = false;
  }).catch(() => {});

  // --- boop the cat
  const cat = $('.hero__cat'), bubble = $('.hero__bubble');
  if (cat) {
    const says = ['mrrp!', 'boop.', 'prrrt?', 'feed me.', 'adopt my friends', 'mlem.', 'again.', 'ok that’s enough', '…one more'];
    let n = 0, t;
    const boop = () => {
      cat.classList.remove('boop'); void cat.offsetWidth; cat.classList.add('boop');
      bubble.textContent = says[n++ % says.length]; bubble.classList.add('show'); try { navigator.vibrate?.(10); } catch {}
      clearTimeout(t); t = setTimeout(() => bubble.classList.remove('show'), 1400);
    };
    cat.addEventListener('click', boop);
    cat.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); boop(); } });
    // gentle parallax: Aegon and the sunburst drift in opposite directions
    if (matchMedia('(hover:hover) and (prefers-reduced-motion: no-preference)').matches) {
      const hero = $('.hero'), sun = $('.hero__sun');
      hero.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        cat.style.translate = `${(x * -16).toFixed(1)}px ${(y * -8).toFixed(1)}px`;
        if (sun) sun.style.translate = `${(x * 14).toFixed(1)}px ${(y * 8).toFixed(1)}px`;
      });
    }
  }
})();
