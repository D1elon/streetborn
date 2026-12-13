/**
 * Streetborn contact form  ->  Streetborn inbox
 *
 * This is a Google Apps Script. It runs inside Streetborn's Google Workspace, receives the
 * contact form from the website, emails it to the inbox below (hit Reply to answer the person)
 * and keeps a copy of every message in a Google Sheet.
 *
 * SET UP (once, signed in as a Streetborn Workspace account):
 *   1. Go to https://script.google.com  ->  New project. Name it "Streetborn contact form".
 *   2. Delete what is there, paste this whole file, and set INBOX below.
 *   3. Run the function "setup" once (Run button). Approve the permissions it asks for.
 *      It creates the "Website messages" sheet and sends a test email to the inbox.
 *   4. Deploy -> New deployment -> type "Web app".
 *        Execute as: Me        Who has access: Anyone
 *      Copy the Web app URL (it ends in /exec).
 *   5. Paste that URL into site/assets/js/contact.js (ENDPOINT) and publish the site.
 *
 * After changing this code: Deploy -> Manage deployments -> edit -> Version: New version.
 * (That keeps the same URL.)
 */

const INBOX = 'hello@streetborn.org';      // where messages go
const DAILY_LIMIT = 150;                   // stops a flood from using up the account's email quota
const TOPICS = ['Adoption', 'Fostering', 'Event', 'Cat Intake', 'Merch', 'Other'];

function doPost(e) {
  try {
    const p = (e && e.parameter) || {};
    const clean = (v, max) => String(v || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);

    // Bots fill the hidden field, or submit faster than a person can type. Pretend it worked.
    if (clean(p._gotcha, 100) || Number(p._t || 0) < 3000) return reply({ ok: true });

    const name = clean(p.name, 100).replace(/[\r\n]+/g, ' ');
    const email = clean(p.email, 200);
    const topic = TOPICS.indexOf(clean(p.subject, 40)) >= 0 ? clean(p.subject, 40) : 'Other';
    const message = clean(p.message, 2000);
    if (!name || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return reply({ ok: false, error: 'invalid' });

    // one counter per day
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    const props = PropertiesService.getScriptProperties();
    const today = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd');
    const count = props.getProperty('day') === today ? Number(props.getProperty('count') || 0) : 0;
    props.setProperties({ day: today, count: String(count + 1) });
    lock.releaseLock();
    const overLimit = count >= DAILY_LIMIT;

    // The sheet always gets a row, so nothing is lost even if email fails or the limit is hit.
    sheet_().appendRow([new Date(), safeCell(name), safeCell(email), topic, safeCell(message), overLimit ? 'not emailed (daily limit)' : 'emailed']);

    if (!overLimit) {
      MailApp.sendEmail({
        to: INBOX,
        replyTo: email,
        name: 'Streetborn website',
        subject: '[' + topic + '] ' + name,
        body: 'From: ' + name + ' <' + email + '>\nAbout: ' + topic + '\n\n' + (message || '(no message)') +
              '\n\n--\nSent from the contact form on the Streetborn website. Reply to this email to answer ' + name + '.',
      });
    }
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: 'server' });
  }
}

function doGet() {
  return reply({ ok: true, info: 'Streetborn contact form endpoint' });
}

/** Run once by hand: creates the sheet and sends a test email. */
function setup() {
  const s = sheet_();
  MailApp.sendEmail(INBOX, 'Streetborn contact form is connected',
    'This is a test from the website contact form script.\n\nMessages are also saved here:\n' + s.getParent().getUrl());
  console.log('Sheet: ' + s.getParent().getUrl());
}

function sheet_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('sheet');
  let book;
  try { book = id && SpreadsheetApp.openById(id); } catch (err) { book = null; }
  if (!book) {
    book = SpreadsheetApp.create('Website messages (Streetborn contact form)');
    book.getSheets()[0].appendRow(['When', 'Name', 'Email', 'About', 'Message', 'Status']);
    book.getSheets()[0].setFrozenRows(1);
    props.setProperty('sheet', book.getId());
  }
  return book.getSheets()[0];
}

/** A cell starting with = + - @ would be run as a formula; store it as plain text instead. */
function safeCell(v) {
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
