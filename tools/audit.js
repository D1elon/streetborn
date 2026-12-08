// Dev-only layout audit. Not part of the site: copy into site/ temporarily, load it from the
// browser console, then run  await auditAll(1360)  or  await auditAll(375).
window.auditAll = async function (width, pages) {
  pages = pages || ['index', 'cats', 'shop', 'about', 'foster', 'volunteer', 'donate', 'events', 'resources', 'spay-neuter', 'fiv', 'contact'];
  const out = {};
  for (const p of pages) {
    const f = document.createElement('iframe');
    f.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:900px;border:0;opacity:0;pointer-events:none`;
    f.src = `${p}.html?audit=${Date.now()}`;
    document.body.append(f);
    await new Promise(r => (f.onload = r));
    const d = f.contentDocument;
    const st = d.createElement('style');
    st.textContent = '[data-reveal]{transform:none!important;opacity:1!important;transition:none!important}.rise .w>span{animation:none!important;transform:none!important}*{scroll-behavior:auto!important}';
    d.head.append(st);
    d.querySelectorAll('img[loading=lazy]').forEach(i => (i.loading = 'eager'));
    await d.fonts.ready;
    await new Promise(r => setTimeout(r, 1800));
    out[p] = auditDoc(d, f.contentWindow);
    f.remove();
  }
  return out;
};

function auditDoc(d, w) {
  const issues = [];
  const name = el => {
    const t = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''}"${t}"`;
  };
  const vw = d.documentElement.clientWidth;
  if (d.documentElement.scrollWidth > vw + 1) issues.push(`H-OVERFLOW page ${d.documentElement.scrollWidth} > ${vw}`);

  const visible = el => {
    const cs = w.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const inClosed = el => el.closest('dialog:not([open]),.menu,[hidden]');

  // 1. display-font ink clipped by an overflow container, or colliding with what sits above
  const walker = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || inClosed(el) || !visible(el)) continue;
    const cs = w.getComputedStyle(el);
    if (!/^"?Streetborn/.test(cs.fontFamily)) continue;
    const fs = parseFloat(cs.fontSize);
    const rg = d.createRange(); rg.selectNodeContents(n);
    const rects = [...rg.getClientRects()].filter(r => r.width > 0);
    if (!rects.length) continue;
    const top = Math.min(...rects.map(r => r.top)) - 0.23 * fs;
    const hasDesc = /[gjpqy,;]/.test(n.nodeValue);
    const bottom = Math.max(...rects.map(r => r.bottom)) + (hasDesc ? 0.19 : 0.02) * fs;
    for (let a = el; a && a !== d.documentElement; a = a.parentElement) {
      const as = w.getComputedStyle(a);
      if (as.overflowX !== 'visible' || as.overflowY !== 'visible') {
        if (a === d.body) break;
        const ar = a.getBoundingClientRect();
        const ct = ar.top + parseFloat(as.borderTopWidth), cb = ar.bottom - parseFloat(as.borderBottomWidth);
        if (top < ct - 0.5) issues.push(`CLIP-TOP ${(ct - top).toFixed(1)}px ${name(el)} by ${name(a).slice(0, 40)}`);
        if (bottom > cb + 0.5 && as.overflowY !== 'auto' && as.overflowY !== 'scroll') issues.push(`CLIP-BOTTOM ${(bottom - cb).toFixed(1)}px ${name(el)} by ${name(a).slice(0, 40)}`);
      }
    }
    // collision with previous flow sibling
    let blk = el; while (blk && w.getComputedStyle(blk).display.startsWith('inline')) blk = blk.parentElement;
    if (blk && !seen.has(blk)) {
      seen.add(blk);
      let prev = blk.previousElementSibling;
      while (prev && (!visible(prev) || ['absolute', 'fixed'].includes(w.getComputedStyle(prev).position))) prev = prev.previousElementSibling;
      if (prev) {
        const pr = prev.getBoundingClientRect(), br = blk.getBoundingClientRect();
        const sameCol = pr.left < br.right && pr.right > br.left;
        if (sameCol && pr.bottom <= br.top + 2 && pr.bottom > top + 1) issues.push(`TIGHT-ABOVE ${(pr.bottom - top).toFixed(1)}px ${name(blk)} under ${name(prev).slice(0, 40)}`);
      }
    }
  }

  // 2. content spilling out of its box / off the page
  d.querySelectorAll('body *').forEach(el => {
    if (inClosed(el) || !visible(el)) return;
    const cs = w.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && !el.closest('.rail,.collage,.marquee,.gallery__thumbs,.stk,.hero__stage,.page-hero__paw,.manifesto__paw,.photo--tilt,.photo--tilt-l,.zoomies,.cursor-tag') && cs.position !== 'fixed') {
      let clipped = false;
      for (let a = el.parentElement; a && a !== d.body; a = a.parentElement) { const s = w.getComputedStyle(a); if (s.overflowX !== 'visible') { clipped = true; break; } }
      issues.push(`OFF-RIGHT ${(r.right - vw).toFixed(0)}px${clipped ? ' (clipped)' : ''} ${name(el)}`);
    }
    if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 1 && cs.overflowX === 'hidden' && el.clientWidth > 0) issues.push(`TEXT-CUT-X ${name(el)}`);
  });

  // 3. images
  d.querySelectorAll('img').forEach(i => {
    if (inClosed(i)) return;
    if (i.complete && i.naturalWidth === 0) issues.push(`IMG-BROKEN ${i.getAttribute('src')}`);
    if (!i.hasAttribute('alt')) issues.push(`IMG-NO-ALT ${i.getAttribute('src')}`);
  });

  // 4. tap targets + tiny text on small screens
  if (vw < 600) {
    d.querySelectorAll('a,button,input,select,textarea,summary').forEach(el => {
      if (inClosed(el) || !visible(el)) return;
      const r = el.getBoundingClientRect();
      if (r.height < 30 && !el.closest('.prose,p,li,.footer__legal')) issues.push(`SMALL-TAP ${r.width.toFixed(0)}x${r.height.toFixed(0)} ${name(el)}`);
    });
  }
  // 5. links
  d.querySelectorAll('a[href]').forEach(a => { const h = a.getAttribute('href'); if (!h || h === '#') if (!a.hasAttribute('data-bag-checkout')) issues.push(`EMPTY-HREF ${name(a)}`); });
  return [...new Set(issues)];
}
