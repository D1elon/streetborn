/* Cats page: live grid with filters + search. */
(() => {
  const { $, $$, cats, liveCats, catCard, ageOf, reveal } = window.SB;
  const grid = $('#cat-grid'), count = $('[data-count]'), search = $('#cat-search');
  let all = [], filter = 'all';

  const tests = {
    all: () => true,
    kitten: (c) => ageOf(c).kitten,
    adult: (c) => !ageOf(c).kitten,
    female: (c) => c.sex === 'Female',
    male: (c) => c.sex === 'Male',
    cats: (c) => c.attributes.includes('Good with Cats'),
    dogs: (c) => c.attributes.includes('Good with Dogs'),
  };

  const paint = (quiet) => {
    const q = search.value.trim().toLowerCase();
    const list = all.filter(tests[filter]).filter((c) => !q || [c.name, c.color, c.breed].join(' ').toLowerCase().includes(q));
    grid.innerHTML = list.length ? list.map(catCard).join('')
      : `<div class="empty"><strong>no cats match that.</strong><p>Loosen the filters — or check back soon, new friends arrive all the time.</p></div>`;
    count.textContent = `${list.length} of ${all.length} cats`;
    if (quiet === true) $$('[data-reveal]', grid).forEach((el) => el.classList.add('in')); // live update: swap in place, no second entrance
    reveal(grid);
  };
  const set = (list, quiet) => {
    all = list;
    $$('[data-filter]').forEach((b) => { const n = all.filter(tests[b.dataset.filter]).length; b.hidden = b.dataset.filter !== 'all' && !n; });
    paint(quiet === true);
  };

  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    paint();
  }));
  search.addEventListener('input', paint);

  // "surprise me": a quick shuffle across the cards, then open whoever it lands on
  const lucky = $('[data-lucky]');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  lucky?.addEventListener('click', async () => {
    const cards = $$('.cat', grid);
    if (!cards.length || lucky.disabled) return;
    lucky.disabled = true;
    cards.forEach((c) => c.classList.add('in'));
    const pick = cards[Math.floor(Math.random() * cards.length)];
    const hops = matchMedia('(prefers-reduced-motion: reduce)').matches || cards.length < 2 ? 0 : Math.min(11, cards.length * 2);
    let last = null;
    for (let i = 0; i < hops; i++) {
      let c; do { c = cards[Math.floor(Math.random() * cards.length)]; } while (c === last);
      last?.classList.remove('is-pick'); c.classList.add('is-pick'); last = c;
      await wait(70 + i * 24);
    }
    last?.classList.remove('is-pick'); pick.classList.add('is-pick');
    pick.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await wait(700);
    pick.classList.remove('is-pick'); lucky.disabled = false;
    window.SB.openCat(pick.dataset.cat);
  });

  let ids = '';
  cats().then((l) => { ids = l.map((c) => c.id).join(); set(l); }).catch(() => {});
  liveCats().then((l) => {
    if (l && l.map((c) => c.id).join() !== ids) set(l, !!ids);
    else if (!l && !all.length) grid.innerHTML = `<div class="empty"><strong>the cats are hiding.</strong><p>We couldn’t load the list. <a class="link" href="https://new.shelterluv.com/embed/100004170" target="_blank" rel="noopener">See adoptable cats on Shelterluv ↗</a></p></div>`;
  });
})();
