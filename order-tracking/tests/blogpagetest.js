// Browser test of the Blogger tracking page (order-tracking/efic-tracking-page.html).
// Run: node order-tracking/tests/blogpagetest.js   (needs blogger-theme/preview/page.html)
// The page runs inside the EFIC theme preview as https://eficc.blogspot.com/p/track.html; its lookups
// go to the real tracking Code.gs running in the Apps Script stand-in. Pictures go to order-tracking/preview/.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const gas = require('../../booking/tests/gas-sim');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'apps-script'), SHOTS = path.join(ROOT, 'preview');
const PAGE = fs.readFileSync(path.join(ROOT, 'efic-tracking-page.html'), 'utf8');
const WEBAPP = 'https://script.google.com/macros/s/AKfycbTRACK/exec';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
fs.mkdirSync(SHOTS, { recursive: true });

const saved = s => s.replace(/[^\x00-\x7f]/gu, ch => '&#' + ch.codePointAt(0) + ';');   // what Blogger does on save
ok(saved(PAGE) === PAGE, 'page is ASCII-only: Blogger saves it unchanged');
const LIVE = PAGE.replace("'PASTE_YOUR_WEB_APP_URL_HERE'", "'" + WEBAPP + "'");
ok(LIVE !== PAGE, 'the page has one place for the web app link');
const THEME = fs.readFileSync(path.join(ROOT, '..', 'blogger-theme', 'preview', 'page.html'), 'utf8');
function themed(body) {
  const i = THEME.indexOf("<div class='post-body entry-content'>"), j = THEME.indexOf('</div></article>', i);
  return THEME.slice(0, i) + "<div class='post-body entry-content'>" + body + THEME.slice(j);
}

// The tracking Sheet, with a linked Client Leads Sheet
const LEADS_ID = 'LEADSBOOK1234567890abcd';
const HDR = ['Client Number', 'Timestamp', 'Full Name', 'Email', 'Phone', 'Company', 'Country', 'Region / State', 'City',
  'Services of Interest', 'Describe Needs', 'Preferred Communication', 'Follow-Up Date', 'How Did You Hear', 'Additional Comments',
  'Form Language', 'GDPR Consent', 'Stage', 'Status', 'Assigned To', 'Internal Notes'];
const lead = HDR.map(() => '');
Object.assign(lead, { 0: 'EFIC-20261224-183458', 1: new Date('2026-12-24T18:34:58+01:00'), 2: 'Ada Client', 3: 'ada@example.com',
  4: '+49 170 1234567', 9: 'Website, Branding', 12: '30 Dec 2026', 17: 'Stage 3', 18: 'In Progress', 20: 'secret note' });
function makeSim() {
  const sim = gas.create({ code: [path.join(DIR, 'Code.gs')], htmlDir: DIR, ui: true, now: '2026-12-24T12:00:00+01:00',
    books: { [LEADS_ID]: [['Submissions', [HDR, lead]]] } });
  Object.values(sim.books).forEach(b => b.sheets.forEach(s => s.data.forEach(r => r.forEach((v, i) => { if (v instanceof Date) r[i] = new sim.ctx.Date(v.getTime()); }))));
  sim.run('setupTracking');
  sim.setSetting('Client Leads Sheet', LEADS_ID);
  const o = sim.sheet('Orders'), e = sim.sheet('Events');
  o.appendRow(['EFIC-1001', 'Office chairs', 'In Transit', 'Dana Buyer', 'Main St 1, Berlin', '23 Dec 2026', 'Leave at reception', 'dana@example.com']);
  o.appendRow(['EFIC-1002', 'Desk', 'Delivered', 'Dana Buyer', 'Main St 1, Berlin', '24 Dec 2026', '', 'dana@example.com']);
  o.appendRow(['EFIC-1003', 'Lamp', 'On Hold', 'Dana Buyer', 'Main St 1, Berlin', '24 Dec 2026', 'Waiting for stock', 'dana@example.com']);
  e.appendRow(['EFIC-1001', '22 Dec 2026', '09:00', 'Hamburg hub', 'Parcel arrived at sorting centre']);
  e.appendRow(['EFIC-1001', '23 Dec 2026', '08:10', 'Berlin', 'Loaded onto the delivery vehicle']);
  e.appendRow(['EFIC-1002', '24 Dec 2026', '11:00', 'Berlin', 'Delivered <b>to reception</b>']);
  return sim;
}

(async () => {
  const b = await chromium.launch();
  const sim = makeSim();
  async function open(o) {
    o = o || {};
    const c = await b.newContext({ viewport: { width: o.w || 1280, height: o.h || 900 }, deviceScaleFactor: o.dpr || 1 });
    const calls = [];
    await c.route(/^https?:\/\//, async r => {
      const u = r.request().url();
      if (u.startsWith(WEBAPP)) {
        calls.push(u);
        if (o.offline) return r.abort('internetdisconnected');
        return r.fulfill({ status: 200, contentType: 'application/javascript', body: sim.handle(u, 'GET') });
      }
      if (/^https:\/\/eficc\.blogspot\.com\//.test(u) && r.request().resourceType() === 'document') {
        const html = o.html || LIVE;
        return r.fulfill({ contentType: 'text/html', body: o.bare
          ? '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' + html + '</body></html>'
          : themed(html) });
      }
      if (/fonts\.(googleapis|gstatic)\.com|ajax\.googleapis\.com/.test(u)) return r.continue().catch(() => r.fulfill({ body: '' }));
      return r.fulfill({ body: '', contentType: /\.css/.test(u) ? 'text/css' : 'text/plain' });
    });
    const p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://eficc.blogspot.com/p/track.html' + (o.query || ''), { waitUntil: 'load', timeout: 60000 });
    await p.waitForTimeout(600);
    return { c, p, errs, calls };
  }
  const vis = (p, s) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, s);
  const txt = (p, s) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.textContent.trim() : ''; }, s);
  async function look(p, ref) {
    await p.fill('#etk-ref', ref);
    await p.click('#etk-go');
    await p.waitForFunction(() => !document.getElementById('etk-result').hidden || !document.getElementById('etk-msg').hidden, null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1200);
  }
  const stepClasses = p => p.$$eval('#etk-prog li', ls => ls.map(l => l.className).join('|'));

  // 1. In the theme: the site menu stays, the page title, share bar and comments go
  let { c, p, errs } = await open();
  ok(await vis(p, '#etk-app .etk-hero'), 'navy hero shows');
  ok(!(await vis(p, 'h1.post-title')) && !(await vis(p, '.share-box')) && !(await vis(p, '#comments')), 'page title, share bar and comments are hidden');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#etk-app .etk-hero')).backgroundColor) === 'rgb(20, 33, 61)', 'hero is EFIC navy');

  // 2. An order on its way
  await look(p, 'EFIC-1001');
  ok(await txt(p, '#etk-st') === 'In Transit' && await txt(p, '#etk-title') === 'Office chairs', 'order found: title and status');
  ok(await stepClasses(p) === 'is-done|is-done|is-now|is-todo', 'In Transit: two steps done, the truck is the current step');
  ok(await p.$eval('#etk-prog .is-now .etk-node', n => n.classList.contains('is-drive')), 'the truck moves');
  ok(await p.$eval('#etk-prog .etk-fill', f => Math.round(f.getBoundingClientRect().width / f.parentElement.getBoundingClientRect().width * 100)) === 67, 'gold bar filled two thirds');
  ok(await p.$eval('#etk-prog .is-now .etk-node', n => getComputedStyle(n).backgroundColor) === 'rgb(20, 33, 61)', 'current step is a navy disc');
  ok(await p.$$eval('#etk-prog svg', s => s.length) === 4, 'four SVG pictures on the track');
  const sum = await txt(p, '#etk-sum');
  ok(sum.indexOf('Dana Buyer') >= 0 && sum.indexOf('dana@example.com') < 0, 'details show the recipient, never the email');
  ok((await p.$$eval('.etk-ev .etk-text', e => e.map(x => x.textContent)))[0] === 'Loaded onto the delivery vehicle', 'history newest first');
  ok(await txt(p, '#etk-date') === '23 Dec 2026, 08:10', 'date of the latest step');
  await p.click('#etk-histbtn');
  ok(await p.$eval('#etk-tl', t => t.hidden) && await p.getAttribute('#etk-histbtn', 'aria-expanded') === 'false', 'history folds away');
  await p.click('#etk-histbtn');
  await p.screenshot({ path: path.join(SHOTS, 'blog-transit.png'), fullPage: true });

  // 3. Delivered, and typed text in the Sheet stays text
  await look(p, 'EFIC-1002');
  ok(await stepClasses(p) === 'is-done|is-done|is-done|is-now is-end', 'Delivered fills the whole track');
  ok(await p.$eval('#etk-ring', r => r.classList.contains('is-ok')), 'gold tick ring when delivered');
  ok(await p.$$eval('.etk-text b', x => x.length) === 0 && (await txt(p, '.etk-text')).indexOf('<b>') >= 0, 'HTML typed in the Sheet shows as text');

  // 4. On hold
  await look(p, 'EFIC-1003');
  ok(await vis(p, '#etk-prog .etk-hold') && !(await p.$('#etk-prog .is-now')), 'On Hold: note shows, no step lit');
  await p.screenshot({ path: path.join(SHOTS, 'blog-hold.png'), clip: { x: 0, y: 0, width: 1280, height: 900 } });

  // 5. A client number from Client Leads: no personal data on the page
  await look(p, 'EFIC-20261224-183458');
  const enq = await stepClasses(p);
  ok(enq === 'is-done|is-now|is-todo', 'enquiry: 3-step track, "working on it" (' + enq + ' / ' + await txt(p, '#etk-st') + ')');
  const page = await p.evaluate(() => document.getElementById('etk-app').textContent);
  ok(['Ada Client', 'ada@example.com', '+49 170', 'secret note'].every(x => page.indexOf(x) < 0), 'enquiry shows no name, email, phone or notes');

  // 6. Not found, empty, and typed HTML in the box
  await look(p, 'NOPE-1');
  ok((await txt(p, '#etk-msg')).indexOf('Nothing found') === 0 && await p.$eval('#etk-result', r => r.hidden), 'unknown number: friendly message');
  await p.fill('#etk-ref', ''); await p.click('#etk-go');
  ok((await txt(p, '#etk-msg')).indexOf('Please type') === 0, 'empty box: asks for the number');
  await look(p, '<img src=x onerror="window.__x=1">');
  ok(!(await p.evaluate(() => window.__x)) && !(await p.$('#etk-app img')), 'typed HTML never runs');
  await p.keyboard.press('Tab');
  ok(errs.length === 0, 'no script errors (' + errs.join('; ') + ')');
  await c.close();

  // 7. Opened from the email button: ?track=
  ({ c, p, errs } = await open({ query: '?track=EFIC-1001' }));
  await p.waitForFunction(() => !document.getElementById('etk-result').hidden, null, { timeout: 8000 }).catch(() => {});
  ok(await p.inputValue('#etk-ref') === 'EFIC-1001' && await txt(p, '#etk-st') === 'In Transit', '?track= looks the number up straight away');
  await c.close();

  // 8. Phones: nothing sticks out sideways
  for (const w of [390, 320]) {
    ({ c, p, errs } = await open({ w, h: 800, query: '?track=EFIC-1001', dpr: w === 390 ? 2 : 1 }));
    await p.waitForFunction(() => !document.getElementById('etk-result').hidden, null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const m = await p.evaluate(() => {
      const a = document.getElementById('etk-app').getBoundingClientRect();
      const lbl = [...document.querySelectorAll('#etk-prog .etk-lbl')].map(x => x.getBoundingClientRect());
      return { app: a.right <= window.innerWidth + 1, over: [...document.querySelectorAll('#etk-app *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).length, lbl: lbl.every((r, i) => i === 0 || r.left >= lbl[i - 1].right - 1) };
    });
    ok(m.app && m.over === 0, w + 'px: nothing sticks out sideways');
    ok(m.lbl, w + 'px: step labels do not overlap');
    if (w === 390) await p.screenshot({ path: path.join(SHOTS, 'blog-phone.png'), clip: { x: 0, y: 0, width: 390, height: 800 } });
    await c.close();
  }

  // 9. Bare page, not connected yet, offline, pasted twice
  ({ c, p, errs } = await open({ bare: true, query: '?track=EFIC-1002' }));
  await p.waitForFunction(() => !document.getElementById('etk-result').hidden, null, { timeout: 8000 }).catch(() => {});
  ok(await txt(p, '#etk-st') === 'Delivered' && !errs.length, 'works on a bare page without the theme');
  await c.close();
  ({ c, p, errs } = await open({ html: PAGE }));
  await look(p, 'EFIC-1001');
  ok((await txt(p, '#etk-msg')).indexOf('not connected yet') >= 0, 'no link pasted yet: says tracking is not connected');
  await c.close();
  ({ c, p, errs } = await open({ offline: true }));
  await p.fill('#etk-ref', 'EFIC-1001'); await p.click('#etk-go');
  await p.waitForFunction(() => !document.getElementById('etk-msg').hidden, null, { timeout: 10000 }).catch(() => {});
  ok((await txt(p, '#etk-msg')).indexOf('Could not reach') === 0 && await p.isEnabled('#etk-go'), 'offline: clear message, button works again');
  await c.close();
  const calls2 = [];
  ({ c, p, errs } = await open({ html: LIVE + LIVE }));
  await look(p, 'EFIC-1001');
  ok(await p.$$eval('#etk-result', r => r.filter(x => !x.hidden).length) === 1 && !errs.length, 'pasted twice: still one working tracker');
  await c.close();

  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
