/* Shop page: product grid. Quick view + bag live in core.js. */
(() => {
  const { $, products, productCard, reveal } = window.SB;
  const grid = $('#shop-grid');
  products().then((list) => {
    // in-stock first, sold out last
    const sorted = [...list].sort((a, b) => b.variants.some((v) => v.available) - a.variants.some((v) => v.available));
    grid.innerHTML = sorted.map(productCard).join('');
    $('[data-count]').textContent = `${list.length} pieces`;
    reveal(grid);
  }).catch(() => {
    grid.innerHTML = `<div class="empty"><strong>the shop is napping.</strong><p><a class="link" href="https://shop.streetborn.org" target="_blank" rel="noopener">Browse merch on shop.streetborn.org ↗</a></p></div>`;
  });
})();
