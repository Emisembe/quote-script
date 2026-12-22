// Run: node booking/tests/pagetest.js   (needs blogger-theme/preview/page.html: python3 blogger-theme/scripts/preview.py)
// Browser test of the Blogger booking page. The page runs inside the real EFIC theme preview, served as
// https://eficc.blogspot.com/p/booking.html; its web app calls go to the real Code.gs running in gas-sim.js.
// Screenshots go to booking/preview/.
const { chromium } = (() => { try { return require('playwright'); } catch (e) { return require('/opt/node-tools/node_modules/playwright'); } })();
const path = require('path'), fs = require('fs');
const G = require('./gas-sim');
const ROOT = path.join(__dirname, '..'), SHOTS = path.join(ROOT, 'preview');
const PAGE_HTML = fs.readFileSync(path.join(ROOT, 'efic-booking-page.html'), 'utf8');
const WEBAPP = 'https://script.google.com/macros/s/AKfycbTEST/exec';
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);
fs.mkdirSync(SHOTS, {recursive: true});

// Blogger saves non-ASCII as &#N; (the file is ASCII, so this must change nothing).
const saved = s => s.replace(/[^\x00-\x7f]/gu, ch => '&#' + ch.codePointAt(0) + ';');
const LIVE_HTML = saved(PAGE_HTML).replace("'PASTE_YOUR_WEB_APP_URL_HERE'", "'" + WEBAPP + "'");
ok(saved(PAGE_HTML) === PAGE_HTML, 'page is ASCII-only: Blogger saves it unchanged');
const THEME = fs.readFileSync(path.join(ROOT, '..', 'blogger-theme', 'preview', 'page.html'), 'utf8');
function themed(body) {
  const i = THEME.indexOf("<div class='post-body entry-content'>"), j = THEME.indexOf('</div></article>', i);
  if (i < 0 || j < 0) throw new Error('post-body not found in preview/page.html');
  return THEME.slice(0, i) + "<div class='post-body entry-content'>" + body + THEME.slice(j);
}

(async () => {
  const b = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  async function open(o) {
    o = o || {};
    const sim = o.sim || (() => { const s = G.create({now: '2026-12-21T10:00:00+03:00'}); s.run('setup'); return s; })();
    const c = await b.newContext({viewport: {width: o.w || 1280, height: o.h || 900}, timezoneId: o.tz || 'Africa/Nairobi', acceptDownloads: true, deviceScaleFactor: o.dpr || 1});
    const calls = [];
    await c.route(/^https?:\/\//, async r => {
      const u = r.request().url();
      if (u.startsWith(WEBAPP)) {
        calls.push({method: r.request().method(), url: u, body: r.request().postData(), type: r.request().headers()['content-type']});
        if (o.offline) return r.abort('internetdisconnected');
        if (o.delay) await new Promise(res => setTimeout(res, o.delay));
        if (o.before) o.before(sim, r.request());
        return r.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body: sim.handle(u, r.request().method(), r.request().postData())});
      }
      if (/^https:\/\/eficc\.blogspot\.com\//.test(u) && r.request().resourceType() === 'document') return r.fulfill({contentType: 'text/html', body: o.bare ? '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' + (o.html || LIVE_HTML) + '</body></html>' : themed(o.html || LIVE_HTML)});
      if (/fonts\.(googleapis|gstatic)\.com|ajax\.googleapis\.com/.test(u)) return r.continue().catch(() => r.fulfill({body: ''}));
      return r.fulfill({body: '', contentType: /\.css/.test(u) ? 'text/css' : 'text/plain'});
    });
    const p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://eficc.blogspot.com/p/booking.html' + (o.query || ''), {waitUntil: 'load', timeout: 60000});
    await p.waitForTimeout(o.wait || 900);
    return {c, p, errs, sim, calls};
  }
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
  const txt = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; }, sel);
  const step = p => p.evaluate(() => { const s = [...document.querySelectorAll('#ebk-app section[data-step]')].find(x => !x.hidden); return s ? +s.dataset.step : 0; });
  async function toDetails(p, o) {
    o = o || {};
    await p.click(`#ebk-services input[value="${o.service || 'Free consultation'}"]`, {force: true});
    await p.click('#ebk-next1');
    await p.waitForSelector('.ebk-day.is-open');
    await p.click(`.ebk-day[data-date="${o.date || '2026-12-22'}"]`);
    await p.click(`.ebk-time[data-t="${o.time || '10:00'}"]`);
    await p.click('#ebk-next2');
    await p.waitForTimeout(250);
  }
  async function fill(p, o) {
    o = o || {};
    await p.fill('#ebk-name', o.name || 'Jane Doe');
    await p.fill('#ebk-email', o.email || 'jane@example.com');
    if (o.phone !== '') await p.fill('#ebk-phone', o.phone || '+254 700 111222');
    await p.fill('#ebk-company', 'Acme & Sons Ltd');
    await p.click(`#ebk-formats input[value="${o.format || 'Phone call'}"]`, {force: true});
    await p.fill('#ebk-message', o.message || 'We need help with ISO 9001 <certification> & audits.');
    if (o.consent !== false) await p.check('#ebk-consent');
  }

  // 1. Page in the theme: what is hidden and what stays
  {
    const {c, p, errs, calls} = await open({w: 1440});
    ok(!errs.length, 'no JavaScript errors on load ' + errs.join(' | '));
    ok(await vis(p, '#ebk-app .ebk-hero') && /Book an appointment/.test(await txt(p, '#ebk-app h1')), 'hero with "Book an appointment" shows');
    const hidden = await p.evaluate(() => ['h1.post-title', '.share-box', '#comments', '#sidebar-wrapper', '#HTML5', '.post-meta'].map(s => { const e = document.querySelector(s); return [s, !e || !(e.getBoundingClientRect().height > 0)]; }));
    ok(hidden.filter(h => !h[1] && h[0] !== '.post-meta').length === 0, 'page title, share bar, comments, sidebar and gadgets under the page are hidden: ' + hidden.filter(h => !h[1]).map(h => h[0]).join(','));
    ok(await vis(p, '.tm-menu, #header-wrapper') && await vis(p, '#jugas_footer, .footer-wrapper, #footer'), 'site menu and footer stay visible');
    ok(!(await vis(p, '#ebk-preview')), 'no preview banner when the web app link is filled in');
    const svc = await p.$$eval('#ebk-services .ebk-option', l => l.map(x => x.textContent));
    ok(svc.length === 2 && /Free consultation30 minutes/.test(svc[0]) && /Project meeting60 minutes/.test(svc[1]), 'services from the Sheet: ' + svc.join(' / '));
    ok(/Nairobi time/.test(await txt(p, '#ebk-tzfact')), 'time zone fact: ' + await txt(p, '#ebk-tzfact'));
    ok(await p.$eval('#ebk-next1', x => x.disabled), 'Continue is off until a service is chosen');
    ok(calls[0] && /action=config/.test(calls[0].url) && calls[0].method === 'GET', 'loads its settings from the web app');
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(w[0] <= w[1], 'no sideways scrolling at 1440px');
    await p.screenshot({path: path.join(SHOTS, 'step1-desktop.png')});
    await c.close();
  }

  // 2. Full booking on desktop
  {
    const {c, p, errs, sim, calls} = await open({w: 1280, dpr: 2});
    await p.click('#ebk-services input[value="Free consultation"]', {force: true});
    ok(/Free consultation \(30 min\)/.test(await txt(p, '#ebk-s-service')), 'summary shows the service');
    ok(calls.some(x => /action=availability/.test(x.url)), 'choosing a service already fetches the free times');
    await p.click('#ebk-next1');
    await p.waitForSelector('.ebk-day.is-open');
    ok(await step(p) === 2 && await txt(p, '#ebk-month') === 'December 2026', 'step 2 opens on December 2026');
    const days = await p.$$eval('.ebk-day.is-open', l => l.map(x => x.dataset.date));
    ok(days[0] === '2026-12-22' && !days.includes('2026-12-25') && !days.includes('2026-12-26') && !days.includes('2026-12-21'), 'free days start tomorrow; Christmas, weekend and today are off');
    ok(await p.$eval('#ebk-prev', x => x.disabled) && !(await p.$eval('#ebk-nextm', x => x.disabled)), 'month arrows: back off, forward on (range runs into January)');
    ok(/Nairobi time \(EAT, GMT\+3\)/.test(await txt(p, '#ebk-tznote')), 'note says which time zone the times are in');
    await p.click('.ebk-day[data-date="2026-12-22"]');
    const times = await p.$$eval('.ebk-time', l => l.map(x => x.textContent));
    ok(times.length === 16 && times[0] === '09:00' && !times.some(t => /your time/.test(t)), '16 times for Tue 22 Dec, no "your time" for a Nairobi visitor');
    ok(/Morning/.test(await txt(p, '#ebk-times')) && /Afternoon/.test(await txt(p, '#ebk-times')), 'times grouped into Morning and Afternoon');
    ok(await p.$eval('#ebk-next2', x => x.disabled), 'Continue is off until a time is chosen');
    await p.click('.ebk-time[data-t="10:00"]');
    ok(/Tuesday, 22 December 2026/.test(await txt(p, '#ebk-s-date')) && /10:00 . 10:30 \(Nairobi time\)/.test(await txt(p, '#ebk-s-time')), 'summary shows date and time: ' + await txt(p, '#ebk-s-time'));
    await p.screenshot({path: path.join(SHOTS, 'step2-desktop.png')});
    await p.click('#ebk-next2');
    await p.waitForTimeout(200);
    ok(await step(p) === 3, 'step 3: your details');
    // empty submit
    await p.click('#ebk-submit');
    const errsShown = await p.$$eval('.ebk-err', l => l.map(x => x.id));
    ok(['ebk-err-name', 'ebk-err-email', 'ebk-err-format', 'ebk-err-consent'].every(i => errsShown.includes(i)), 'empty form: name, email, meeting and consent are flagged (' + errsShown.join(',') + ')');
    ok(await p.evaluate(() => document.activeElement.id) === 'ebk-name', 'focus jumps to the first problem');
    ok(!calls.some(x => x.method === 'POST'), 'nothing is sent while the form has problems');
    await p.screenshot({path: path.join(SHOTS, 'step3-errors.png')});
    await fill(p, {phone: ''});
    await p.click('#ebk-submit');
    ok(await p.$('#ebk-err-phone') !== null && /call/.test(await txt(p, '#ebk-err-phone')), 'phone call without a number: asks for one');
    await p.fill('#ebk-phone', '+254 700 111222');
    ok(await p.$('#ebk-err-phone') === null, 'typing clears the message');
    await p.screenshot({path: path.join(SHOTS, 'step3-desktop.png')});
    await p.click('#ebk-submit');
    await p.waitForSelector('section[data-step="4"]:not([hidden])', {timeout: 10000});
    const post = calls.find(x => x.method === 'POST');
    ok(post && /^text\/plain/.test(post.type) && JSON.parse(post.body).time === '10:00' && JSON.parse(post.body).consent === true, 'booking is sent as a simple text/plain POST (works with Apps Script)');
    const ref = await txt(p, '#ebk-ref');
    ok(ref === 'B-JD-20261221-100000', 'booking number on screen: ' + ref);
    ok(sim.rows('Bookings').length === 2 && sim.rows('Bookings')[1][0] === ref && sim.rows('Bookings')[1][12] === 'Acme & Sons Ltd', 'booking saved in the Sheet');
    ok(sim.mails.length === 2 && /&lt;certification&gt; &amp; audits/.test(sim.mails[1].opts.htmlBody), 'emails sent; typed < & are safe in your notice');
    const list = await txt(p, '#ebk-done-list');
    ok(/Free consultation \(30 min\)/.test(list) && /Tuesday, 22 December 2026/.test(list) && /10:00 . 10:30 \(Nairobi time\)/.test(list) && /Phone call/.test(list), 'confirmation lists service, date, time, meeting');
    ok(/sent to jane@example\.com/.test(await txt(p, '#ebk-sent')), 'says where the confirmation went');
    const g = await p.$eval('#ebk-gcal', a => a.href);
    ok(/dates=20261222T070000Z\/20261222T073000Z/.test(g) && /text=Free%20consultation%20with%20EFIC/.test(g), 'Add to Google Calendar link has the right times');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#ebk-ics')]);
    const ics = fs.readFileSync(await dl.path(), 'utf8');
    ok(dl.suggestedFilename() === 'appointment-' + ref + '.ics' && /DTSTART:20261222T070000Z/.test(ics) && /BEGIN:VEVENT/.test(ics), 'calendar file downloads with the right times');
    ok(await p.$$eval('.ebk-step', l => l.every(x => x.disabled)), 'after booking the steps can no longer be changed');
    ok(!errs.length, 'no JavaScript errors in the whole booking ' + errs.join(' | '));
    await p.screenshot({path: path.join(SHOTS, 'step4-desktop.png')});
    // book another
    await p.click('#ebk-again');
    ok(await step(p) === 1 && /Not chosen/.test(await txt(p, '#ebk-s-service')) && await p.$eval('#ebk-name', x => x.value) === 'Jane Doe', 'Book another: starts again, keeps name and email');
    await c.close();
  }

  // 3. Someone else takes the time first
  {
    const {c, p, sim} = await open({w: 1280});
    await toDetails(p, {time: '11:00'});
    await fill(p);
    sim.post({action: 'book', service: 'Free consultation', date: '2026-12-22', time: '11:00', format: 'Phone call', name: 'Quick Person', email: 'q@example.com', consent: true});
    await p.click('#ebk-submit');
    await p.waitForTimeout(1200);
    ok(await step(p) === 2 && /just booked by someone else/.test(await txt(p, '#ebk-alert')), 'time taken meanwhile: back to step 2 with a clear message');
    const t = await p.$$eval('.ebk-time', l => l.map(x => x.dataset.t));
    ok(!t.includes('11:00') && t.includes('11:30'), 'the taken time is gone from the fresh list');
    ok(/Not chosen/.test(await txt(p, '#ebk-s-time')) && await p.$eval('#ebk-next2', x => x.disabled), 'the old time is cleared');
    await p.screenshot({path: path.join(SHOTS, 'taken.png')});
    await p.click('.ebk-time[data-t="11:30"]'); await p.click('#ebk-next2');
    ok(await p.$eval('#ebk-name', x => x.value) === 'Jane Doe', 'details typed before are kept');
    await p.click('#ebk-submit');
    await p.waitForSelector('section[data-step="4"]:not([hidden])', {timeout: 10000});
    ok(sim.rows('Bookings').length === 3, 'second try books 11:30');
    await c.close();
  }

  // 4. Double click on Confirm sends one booking
  {
    const {c, p, sim, calls} = await open({w: 1280, delay: 600});
    await toDetails(p); await fill(p);
    await p.click('#ebk-submit'); await p.click('#ebk-submit', {force: true}).catch(() => {});
    await p.waitForTimeout(150);
    ok(/Booking/.test(await txt(p, '#ebk-submit')) && await p.$eval('#ebk-submit', x => x.disabled), 'button shows "Booking..." and is off while sending');
    await p.waitForSelector('section[data-step="4"]:not([hidden])', {timeout: 10000});
    ok(calls.filter(x => x.method === 'POST').length === 1 && sim.rows('Bookings').length === 2, 'double click: one booking only');
    await c.close();
  }

  // 5. Server says no (limit) and the network fails
  {
    const sim = G.create({now: '2026-12-21T10:00:00+03:00'}); sim.run('setup');
    ['09:00', '09:30', '10:30'].forEach(t => sim.post({action: 'book', service: 'Free consultation', date: '2026-12-23', time: t, format: 'Phone call', name: 'Jane Doe', email: 'jane@example.com', consent: true}));
    const {c, p} = await open({sim});
    await toDetails(p); await fill(p); await p.click('#ebk-submit'); await p.waitForTimeout(800);
    ok(await step(p) === 3 && /3 upcoming appointments/.test(await txt(p, '#ebk-alert')) && /askeficc@gmail\.com/.test(await txt(p, '#ebk-alert')), 'limit reached: message with the contact email');
    await c.close();
    const off = await open({offline: true});
    ok(/not available right now/.test(await txt(off.p, '#ebk-alert')) && /askeficc|contact us/.test(await txt(off.p, '#ebk-alert')) && !(await vis(off.p, '#ebk-svc-loading')), 'booking service unreachable: friendly message, no endless spinner');
    ok(!off.errs.length, 'no JavaScript errors when offline');
    await off.c.close();
  }

  // 6. Link with ?service= picks the service; a visitor in another time zone sees their own time
  {
    const {c, p} = await open({query: '?service=Project+meeting', tz: 'Europe/Berlin'});
    ok(await p.$eval('#ebk-services input[value="Project meeting"]', x => x.checked) && !(await p.$eval('#ebk-next1', x => x.disabled)), '?service=Project+meeting is chosen already');
    await p.click('#ebk-next1');
    await p.waitForSelector('.ebk-day.is-open');
    await p.click('.ebk-day[data-date="2026-12-22"]');
    const first = await txt(p, '.ebk-time');
    ok(first === '09:0007:00 your time', 'Berlin visitor: 09:00 Nairobi shows "07:00 your time" (' + first + ')');
    ok(/Your own time is shown/.test(await txt(p, '#ebk-tznote')), 'note explains the "your time" labels');
    ok((await p.$$('.ebk-time')).length === 15, '60-minute meeting: 15 start times');
    await c.close();
  }

  // 7. Keyboard: choose a service with the arrow keys, steps work with Enter
  {
    const {c, p} = await open({});
    await p.focus('#ebk-services input[value="Free consultation"]');
    await p.keyboard.press('Space');
    await p.keyboard.press('ArrowRight');
    ok(await p.$eval('#ebk-services input[value="Project meeting"]', x => x.checked), 'arrow keys move between services');
    await p.focus('#ebk-next1'); await p.keyboard.press('Enter');
    await p.waitForSelector('.ebk-day.is-open');
    ok(await p.evaluate(() => document.activeElement.id) === 'ebk-h2', 'focus moves to the step heading');
    await p.focus('.ebk-day[data-date="2026-12-23"]'); await p.keyboard.press('Enter');
    ok(await p.$eval('.ebk-day[data-date="2026-12-23"]', x => x.getAttribute('aria-pressed')) === 'true', 'Enter picks a day (aria-pressed)');
    await p.click('.ebk-step[data-go="1"]');
    ok(await step(p) === 1, 'clicking step 1 in the step bar goes back');
    await c.close();
  }

  // 8. Phones and tablets: nothing sticks out, everything usable
  for (const w of [1024, 820, 390, 320]) {
    const {c, p, errs} = await open({w, h: w <= 390 ? 844 : 850, dpr: w <= 390 ? 2 : 1});
    const check = async (label) => {
      const m = await p.evaluate(() => {
        const app = document.getElementById('ebk-app'), ar = app.getBoundingClientRect();
        const out = [...app.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.ebk-trap') && getComputedStyle(e).position !== 'absolute' && (r.right > ar.right + 1 || r.left < ar.left - 1); }).map(e => e.className || e.tagName).slice(0, 4);
        return {sw: document.documentElement.scrollWidth, iw: window.innerWidth, out};
      });
      ok(m.sw <= m.iw && m.out.length === 0, `${w}px ${label}: no sideways overflow (${m.sw}/${m.iw}) ${m.out.join(',')}`);
    };
    await check('step 1');
    if (w === 390) await p.screenshot({path: path.join(SHOTS, 'phone-step1.png'), fullPage: false});
    await toDetails(p, {date: '2026-12-23', time: '14:30'}).catch(() => {});
    await p.click('.ebk-step[data-go="2"]'); await p.waitForTimeout(250);
    await check('step 2');
    const th = await p.$eval('.ebk-time', e => e.getBoundingClientRect().height), dh = await p.$eval('.ebk-day.is-open', e => e.getBoundingClientRect().height);
    ok(th >= 38 && dh >= 34, `${w}px: day and time buttons big enough to tap (${Math.round(dh)} / ${Math.round(th)}px)`);
    await p.click('#ebk-next2'); await p.waitForTimeout(250);
    await check('step 3');
    if (w === 390) {
      await p.click('.ebk-step[data-go="2"]'); await p.waitForTimeout(300);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.evaluate(() => window.scrollTo(0, document.getElementById('ebk-card').getBoundingClientRect().top + window.scrollY - 80)); await p.waitForTimeout(400);
      await p.screenshot({path: path.join(SHOTS, 'phone-step2.png')});
      await p.click('#ebk-next2'); await p.waitForTimeout(300);
    }
    const tap = Math.min(await p.$eval('#ebk-submit', e => e.getBoundingClientRect().height), await p.$eval('#ebk-name', e => e.getBoundingClientRect().height));
    ok(tap >= 40, `${w}px: buttons are big enough to tap (${Math.round(tap)}px)`);
    await fill(p); await p.click('#ebk-submit');
    await p.waitForSelector('section[data-step="4"]:not([hidden])', {timeout: 10000}).catch(async e => { console.log('DEBUG', w, await step(p), await txt(p, '#ebk-alert'), await p.$$eval('.ebk-err', l => l.map(x => x.textContent)), errs); throw e; });
    await check('confirmation');
    if (w === 390) {
      await p.evaluate(() => window.scrollTo(0, document.getElementById('ebk-card').getBoundingClientRect().top + window.scrollY - 80)); await p.waitForTimeout(400);
      await p.screenshot({path: path.join(SHOTS, 'phone-step4.png')});
    }
    ok(!errs.length, `${w}px: no JavaScript errors ` + errs.join(' | '));
    await c.close();
  }

  // 9. Bare page (no theme) and preview mode (no link yet)
  {
    const {c, p, errs} = await open({bare: true, w: 820});
    const m = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(m[0] <= m[1] && !errs.length, 'works on a bare page without the theme');
    await c.close();
    const pv = await open({html: PAGE_HTML, w: 1280});
    ok(await vis(pv.p, '#ebk-preview') && /Preview mode/.test(await txt(pv.p, '#ebk-preview')), 'no link yet: preview banner shows');
    ok(pv.calls.length === 0, 'preview mode makes no web requests');
    await toDetails(pv.p, {date: '2026-12-22', time: '10:00'}).catch(async () => {
      // the demo builds its own dates from today; take the first free day and time
      await pv.p.click('.ebk-day.is-open'); await pv.p.click('.ebk-time'); await pv.p.click('#ebk-next2');
    });
    await fill(pv.p); await pv.p.click('#ebk-submit');
    await pv.p.waitForSelector('section[data-step="4"]:not([hidden])', {timeout: 10000});
    ok(/^B-JD-\d{8}-\d{6}$/.test(await txt(pv.p, '#ebk-ref')) && /Preview mode: nothing was saved/.test(await txt(pv.p, '#ebk-sent')), 'preview mode: full booking works and says nothing was saved');
    ok(!pv.errs.length, 'preview mode: no JavaScript errors');
    await pv.p.screenshot({path: path.join(SHOTS, 'preview-mode.png')});
    await pv.c.close();
  }

  // 10. Pasted twice (or the theme runs it again): one app only
  {
    const twice = LIVE_HTML + LIVE_HTML.replace('id="ebk-app"', 'id="ebk-app-copy"');
    const {c, p, errs, calls} = await open({html: twice});
    ok(calls.filter(x => /action=config/.test(x.url)).length === 1 && !errs.length, 'script running twice starts the app once');
    await c.close();
  }

  await b.close();
  const res = R;
  const fails = res.filter(x => x.startsWith('FAIL'));
  console.log(res.join('\n'));
  console.log(`\n${res.length - fails.length}/${res.length} passed`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
