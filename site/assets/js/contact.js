/* Contact form.
   Messages go to a Google Apps Script owned by Streetborn's Google Workspace, which emails them
   to the rescue's inbox and logs them in a Sheet. The script and its set-up steps are in
   tools/contact-form.gs. Paste the script's Web app URL (it ends in /exec) below. */
(() => {
  const ENDPOINT = ''; // 'https://script.google.com/macros/s/…/exec'

  const form = document.getElementById('contact-form');
  const note = form.querySelector('[data-form-note]');
  const say = (msg) => { note.hidden = false; note.innerHTML = msg; };
  const insta = '<a class="link" href="https://www.instagram.com/streetbornrva" target="_blank" rel="noopener">Instagram @streetbornrva</a>';
  const opened = Date.now();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!ENDPOINT) { say(`This form isn’t hooked up yet. For now, message us on ${insta}.`); return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      // sent as a plain form post (no custom headers), which Apps Script accepts from any site
      const body = new URLSearchParams(new FormData(form));
      body.set('_t', Date.now() - opened); // how long the form was open: bots submit instantly
      const r = await fetch(ENDPOINT, { method: 'POST', body });
      const out = await r.json();
      if (!out.ok) throw new Error(out.error || 'failed');
      form.reset();
      say('Got it! We’ll get back to you in a few days. (We’re probably busy with a cat-related situation.)');
    } catch {
      say(`Hmm, that didn’t send. Try again, or message us on ${insta}.`);
    } finally { btn.disabled = false; }
  });
})();
