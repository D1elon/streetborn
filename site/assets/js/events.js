/* Events page: renders site/data/events.json, upcoming first, past greyed out. */
(() => {
  const { $, esc, icon, reveal } = window.SB;
  const up = $('#events-upcoming'), past = $('#events-past');
  // events come from the editor, so be forgiving: optional fields may be missing or empty
  const paras = (b) => [].concat(b || []).flatMap((s) => String(s).split(/\n\s*\n/)).map((s) => s.trim()).filter(Boolean);
  const row = (e, isPast) => {
    const link = e.link && /^https?:\/\//.test(e.link.url || '') ? e.link : null;
    const d = new Date(e.date + 'T12:00:00');
    return `<article class="event ${isPast ? 'is-past' : ''}" data-reveal>
      <div class="event__date">${esc(d.toLocaleDateString('en-US', { month: 'short' }))}<strong>${d.getDate()}</strong>${esc(d.toLocaleDateString('en-US', { weekday: 'long' }))}</div>
      <div><span class="label">${esc(e.with || '')}</span><h3>${esc(e.title)}</h3>
        <p class="event__where">${esc([e.time, e.where].filter(Boolean).join(' · '))}</p>
        <div class="prose">${paras(e.body).map((p) => `<p>${esc(p)}</p>`).join('')}</div></div>
      ${link && !isPast ? `<a class="btn btn--sm" href="${esc(link.url)}" target="_blank" rel="noopener">${esc(link.label || 'More info')} ${icon('arrow', 16)}</a>` : '<span></span>'}
    </article>`;
  };
  fetch('data/events.json').then((r) => r.json()).then((d) => {
    const events = (d.events || []).filter((e) => e && e.title && /^\d{4}-\d\d-\d\d/.test(e.date || ''));
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const isPast = (e) => new Date(e.date + 'T23:59:59') < today;
    const u = events.filter((e) => !isPast(e)).sort((a, b) => a.date.localeCompare(b.date));
    const p = events.filter(isPast).sort((a, b) => b.date.localeCompare(a.date));
    up.innerHTML = u.length ? u.map((e) => row(e, false)).join('')
      : `<div class="empty"><strong>nothing on the calendar (yet).</strong><p>Follow <a class="link" href="https://www.instagram.com/streetbornrva" target="_blank" rel="noopener">@streetbornrva</a> to hear about the next one first.</p></div>`;
    if (p.length) { past.innerHTML = p.map((e) => row(e, true)).join(''); past.closest('section').hidden = false; }
    reveal();
  });
})();
