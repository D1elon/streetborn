/* Contact form.
   A static site needs somewhere to send the form. Create a free form endpoint
   (Formspree, Basin, Netlify Forms, etc.), paste its URL below, and you're live. */
(() => {
  const ENDPOINT = ''; // e.g. 'https://formspree.io/f/xxxxxxx'

  const form = document.getElementById('contact-form');
  const note = form.querySelector('[data-form-note]');
  const say = (msg) => { note.hidden = false; note.innerHTML = msg; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!ENDPOINT) {
      say('This form isn’t hooked up yet. For now, message us on <a class="link" href="https://www.instagram.com/streetbornrva" target="_blank" rel="noopener">Instagram @streetbornrva</a>.');
      return;
    }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
      if (!r.ok) throw new Error(r.status);
      form.reset();
      say('Got it! We’ll get back to you in a few days. (We’re probably busy with a cat-related situation.)');
    } catch {
      say('Hmm, that didn’t send. Try again, or message us on <a class="link" href="https://www.instagram.com/streetbornrva" target="_blank" rel="noopener">Instagram</a>.');
    } finally { btn.disabled = false; }
  });
})();
