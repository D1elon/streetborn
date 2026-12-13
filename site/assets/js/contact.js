/* Contact form.
   Sent through Web3Forms (https://web3forms.com), which emails each message to the address its
   access key belongs to. Get a key at web3forms.com (it is emailed to the inbox that should
   receive the messages) and paste it below. The key is public by design: it can only send
   mail to that one inbox. */
(() => {
  const ACCESS_KEY = 'fd92375c-0f62-44ef-a2ae-7cc76342d8b4'; // public key (Web3Forms account: the rescue's Workspace)

  const form = document.getElementById('contact-form');
  const note = form.querySelector('[data-form-note]');
  const say = (msg) => { note.hidden = false; note.innerHTML = msg; };
  const insta = '<a class="link" href="https://www.instagram.com/streetbornrva" target="_blank" rel="noopener">Instagram @streetbornrva</a>';
  const thanks = 'Got it! We’ll get back to you in a few days. (We’re probably busy with a cat-related situation.)';
  const opened = Date.now();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (!ACCESS_KEY) { say(`This form isn’t hooked up yet. For now, message us on ${insta}.`); return; }
    const f = Object.fromEntries(new FormData(form));
    // bots fill the hidden field, or submit faster than a person can type: tell them it worked, send nothing
    if (f._gotcha || Date.now() - opened < 3000) { form.reset(); say(thanks); return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          from_name: 'Streetborn website',
          subject: `[${f.subject}] ${f.name}`,
          name: f.name,
          email: f.email,            // Web3Forms uses this as the reply-to address
          about: f.subject,
          message: f.message || '(no message)',
        }),
      });
      const out = await r.json();
      if (!r.ok || !out.success) throw new Error('failed');
      form.reset();
      say(thanks);
    } catch {
      say(`Hmm, that didn’t send. Try again, or message us on ${insta}.`);
    } finally { btn.disabled = false; }
  });
})();
