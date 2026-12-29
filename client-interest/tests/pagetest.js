// Run: node client-interest/tests/pagetest.js   (needs blogger-theme/preview/page.html: python3 blogger-theme/scripts/preview.py)
// Browser test of the Blogger Client Interest Form page. The page runs inside the real EFIC theme preview,
// served as https://eficc.blogspot.com/p/client-interest-form.html; its web app calls go to your real
// Code.gs + WebsiteBridge.gs running in the Apps Script stand-in. Screenshots go to client-interest/preview/.
const { chromium } = (() => { try { return require('playwright'); } catch (e) { return require('/opt/node-tools/node_modules/playwright'); } })();
const path = require('path'), fs = require('fs');
const G = require('../../booking/tests/gas-sim');
const ROOT = path.join(__dirname, '..'), SHOTS = path.join(ROOT, 'preview');
const CODE = [path.join(ROOT, 'apps-script', 'original', 'Code.gs'), path.join(ROOT, 'apps-script', 'WebsiteBridge.gs')];
const PAGE_HTML = fs.readFileSync(path.join(ROOT, 'efic-client-interest-page.html'), 'utf8');
const WEBAPP = 'https://script.google.com/macros/s/AKfycbTEST/exec';
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);
fs.mkdirSync(SHOTS, {recursive: true});

const saved = s => s.replace(/[^\x00-\x7f]/gu, ch => '&#' + ch.codePointAt(0) + ';');
const LIVE_HTML = PAGE_HTML.replace("'PASTE_YOUR_WEB_APP_URL_HERE'", "'" + WEBAPP + "'");
ok(saved(PAGE_HTML) === PAGE_HTML, 'page is ASCII-only: Blogger saves it unchanged');
const THEME = fs.readFileSync(path.join(ROOT, '..', 'blogger-theme', 'preview', 'page.html'), 'utf8');
function themed(body) {
  const i = THEME.indexOf("<div class='post-body entry-content'>"), j = THEME.indexOf('</div></article>', i);
  if (i < 0 || j < 0) throw new Error('post-body not found in preview/page.html');
  return THEME.slice(0, i) + "<div class='post-body entry-content'>" + body + THEME.slice(j);
}
function newSim() { const s = G.create({now: '2026-12-24T15:42:13+01:00', code: CODE, ui: true}); s.run('setupSpreadsheet'); return s; }

(async () => {
  const b = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  async function open(o) {
    o = o || {};
    const sim = o.sim || newSim();
    const c = await b.newContext({viewport: {width: o.w || 1280, height: o.h || 900}, timezoneId: 'Europe/Berlin', deviceScaleFactor: o.dpr || 1});
    await c.grantPermissions(['clipboard-read', 'clipboard-write'], {origin: 'https://eficc.blogspot.com'});
    const calls = [];
    let n = 0;
    await c.route(/^https?:\/\//, async r => {
      const u = r.request().url();
      if (u.startsWith(WEBAPP)) {
        const body = r.request().postData();
        calls.push({method: r.request().method(), body, json: JSON.parse(body || '{}'), type: r.request().headers()['content-type']});
        n++;
        if (o.offline) return r.abort('internetdisconnected');
        if (o.delay) await new Promise(res => setTimeout(res, o.delay));
        const out = sim.handle(u, r.request().method(), body);
        if (o.loseReply && o.loseReply(n, JSON.parse(body || '{}'))) return r.abort('connectionreset'); // saved, but the answer never arrives
        return r.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body: out});
      }
      if (/^https:\/\/eficc\.blogspot\.com\//.test(u) && r.request().resourceType() === 'document') return r.fulfill({contentType: 'text/html', body: o.bare ? '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' + (o.html || LIVE_HTML) + '</body></html>' : themed(o.html || LIVE_HTML)});
      if (/fonts\.(googleapis|gstatic)\.com|ajax\.googleapis\.com/.test(u)) return r.continue().catch(() => r.fulfill({body: ''}));
      return r.fulfill({body: '', contentType: /\.css/.test(u) ? 'text/css' : 'text/plain'});
    });
    const p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://eficc.blogspot.com/p/client-interest-form.html' + (o.query || ''), {waitUntil: 'load', timeout: 60000});
    await p.waitForTimeout(o.wait || 700);
    return {c, p, errs, sim, calls};
  }
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
  const txt = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; }, sel);
  const step = p => p.evaluate(() => { const s = [...document.querySelectorAll('#eci-app section[data-step]')].find(x => !x.hidden); return s ? +s.dataset.step : 0; });
  const shownErrs = p => p.$$eval('#eci-app .eci-err', l => l.filter(x => !x.hidden).map(x => x.id.replace('eci-e-', '')));
  const subs = sim => sim.rows('Submissions').slice(1);
  async function fillAll(p, o) {
    o = o || {};
    await p.fill('#eci-fullName', o.name || 'Jane Doe');
    await p.fill('#eci-email', o.email || 'jane@example.com');
    await p.fill('#eci-phone', '+254 700 111222');
    await p.fill('#eci-company', 'Acme & Sons Ltd');
    await p.click('#eci-next');
    await p.selectOption('#eci-country', o.country || 'Kenya');
    if (o.country && o.country === 'Other') await p.fill('#eci-regionTxt', 'Lusaka Province'); else await p.selectOption('#eci-regionSel', 'Nairobi');
    await p.fill('#eci-city', 'Nairobi');
    await p.click('#eci-next');
    for (const k of (o.svcs || ['qm', 'itconsult'])) await p.click(`#eci-svcs input[value="${k}"]`, {force: true});
    if (o.other !== undefined) await p.fill('#eci-other', o.other);
    await p.fill('#eci-needs', 'We need help with ISO 9001 <certification> & audits.');
    await p.click('#eci-next');
    await p.click(`#eci-comms input[value="${o.comm || 'whatsapp'}"]`, {force: true});
    await p.fill('#eci-followUp', '2027-01-10');
    await p.selectOption('#eci-source', 'linkedin');
    await p.fill('#eci-comments', 'Thanks');
    await p.click('#eci-next');
  }

  // 1. Page in the theme
  {
    const {c, p, errs, calls} = await open({w: 1440});
    ok(!errs.length, 'no JavaScript errors on load ' + errs.join(' | '));
    ok(await vis(p, '#eci-app .eci-hero') && await txt(p, '#eci-title') === 'Client Interest Form', 'hero "Client Interest Form" shows');
    const hidden = await p.evaluate(() => ['h1.post-title', '.share-box', '#comments', '#sidebar-wrapper', '#HTML5'].filter(s => { const e = document.querySelector(s); return e && e.getBoundingClientRect().height > 0; }));
    ok(!hidden.length, 'page title, share bar, comments, sidebar and gadgets under the page are hidden ' + hidden.join(','));
    ok(await vis(p, '.tm-menu, #header-wrapper') && await vis(p, '#jugas_footer, .footer-wrapper, #footer'), 'site menu and footer stay visible');
    ok(!(await vis(p, '#eci-preview')), 'no preview banner when the web app link is filled in');
    ok(calls.length === 1 && calls[0].method === 'POST' && calls[0].json.action === 'config' && /^text\/plain/.test(calls[0].type), 'loads your Settings with one simple text/plain POST');
    ok(/GDPR/.test(await p.$eval('#eci-gdpr', x => x.textContent)), 'GDPR notice from your Settings tab');
    const steps = await p.$$eval('.eci-step .eci-lbl', l => l.map(x => x.textContent));
    ok(steps.join('|') === 'Personal Info|Location|Services|Preferences|Review & Consent', 'your 5 steps: ' + steps.join(' / '));
    ok(await p.$eval('.eci-lang[data-lang="EN"]', x => x.getAttribute('aria-pressed')) === 'true', 'EN is selected');
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(w[0] <= w[1], 'no sideways scrolling at 1440px');
    await p.screenshot({path: path.join(SHOTS, 'step1-desktop.png')});
    await c.close();
  }

  // 2. Full enquiry in English, with every check on the way
  {
    const {c, p, errs, sim, calls} = await open({w: 1280, dpr: 2});
    await p.click('#eci-next');
    ok(await step(p) === 1 && (await shownErrs(p)).join() === 'fullName,email', 'step 1 empty: name and email are flagged');
    ok(await p.evaluate(() => document.activeElement.id) === 'eci-fullName', 'focus jumps to the first problem');
    await p.screenshot({path: path.join(SHOTS, 'step1-errors.png')});
    await p.fill('#eci-fullName', 'Jane Doe');
    ok((await shownErrs(p)).join() === 'email', 'typing clears that message');
    await p.fill('#eci-email', 'jane@');
    await p.press('#eci-email', 'Enter');
    ok(await step(p) === 1 && (await shownErrs(p)).join() === 'email', 'Enter key = Next; a bad email is still flagged');
    await p.fill('#eci-email', 'jane@example.com');
    await p.click('#eci-next');
    ok(await step(p) === 2 && !(await vis(p, '#eci-region-field')), 'step 2; region shows only after a country');
    await p.click('#eci-next');
    ok((await shownErrs(p)).join() === 'country,city', 'step 2 empty: country and city are flagged');
    await p.selectOption('#eci-country', 'Kenya');
    const regions = await p.$$eval('#eci-regionSel option', l => l.length);
    ok(regions === 48 && await vis(p, '#eci-regionSel'), 'Kenya: your 47 counties in a list');
    await p.selectOption('#eci-regionSel', 'Nairobi');
    await p.fill('#eci-city', 'Nairobi');
    await p.screenshot({path: path.join(SHOTS, 'step2-desktop.png')});
    await p.click('#eci-next');
    ok(await step(p) === 3 && await p.$$eval('#eci-svcs .eci-option', l => l.length) === 11, 'step 3: your 11 services');
    await p.click('#eci-next');
    ok((await shownErrs(p)).join() === 'svc', 'no service: flagged');
    await p.click('#eci-svcs input[value="qm"]', {force: true});
    await p.click('#eci-svcs input[value="itconsult"]', {force: true});
    await p.click('#eci-svcs input[value="other_svc"]', {force: true});
    ok(await vis(p, '#eci-other') && await p.evaluate(() => document.activeElement.id) === 'eci-other', '"Other" opens its text box');
    await p.fill('#eci-other', 'Solar pumps');
    await p.fill('#eci-needs', 'We need help with ISO 9001 <certification> & audits.');
    await p.screenshot({path: path.join(SHOTS, 'step3-desktop.png')});
    await p.click('#eci-next');
    ok(await step(p) === 4, 'step 4: preferences');
    await p.click('#eci-next');
    ok((await shownErrs(p)).join() === 'comm', 'no contact method: flagged');
    await p.click('#eci-comms input[value="whatsapp"]', {force: true});
    const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    ok(await p.$eval('#eci-followUp', x => x.min) === today, 'follow-up date cannot be in the past (earliest: today, ' + today + ')');
    await p.fill('#eci-followUp', '2027-01-10');
    await p.selectOption('#eci-source', 'linkedin');
    await p.fill('#eci-comments', 'Thanks');
    await p.screenshot({path: path.join(SHOTS, 'step4-desktop.png')});
    await p.click('#eci-next');
    ok(await step(p) === 5 && await txt(p, '#eci-next') === 'Submit', 'step 5: review, button says Submit');
    const review = await p.$$eval('#eci-review div', l => l.map(x => x.children[0].textContent + '=' + x.children[1].textContent));
    ok(review.includes('Services=Quality Management, IT Consulting, Other: Solar pumps') && review.includes('Communication=WhatsApp') && review.includes('How Did You Hear=LinkedIn') && review.includes('Region=Nairobi'), 'review lists the answers: ' + review.slice(7, 12).join(' | '));
    await p.click('#eci-next');
    ok((await shownErrs(p)).join() === 'consent' && !calls.some(x => x.json.action === 'submit'), 'consent not ticked: flagged, nothing sent');
    await p.screenshot({path: path.join(SHOTS, 'step5-desktop.png')});
    await p.check('#eci-consent');
    await p.click('.eci-step[data-n="2"]');
    ok(await step(p) === 2 && await p.$eval('#eci-city', x => x.value) === 'Nairobi', 'step bar: go back to step 2, answers kept');
    for (let i = 0; i < 3; i++) await p.click('#eci-next');
    ok(await step(p) === 5 && await p.$eval('#eci-consent', x => x.checked), 'and forward again to step 5');
    await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    const post = calls.find(x => x.json.action === 'submit');
    ok(post && /^text\/plain/.test(post.type) && post.json.data.consent === true && /^[A-Za-z0-9]{20}$/.test(post.json.sid), 'answers are sent as a simple text/plain POST');
    const ref = await txt(p, '#eci-ref');
    ok(ref === 'EFIC-20261224-154213', 'client number on screen: ' + ref);
    const row = subs(sim)[0] || [];
    ok(subs(sim).length === 1 && row[0] === ref, 'one row in Submissions');
    ok(row[2] === 'Jane Doe' && row[3] === 'jane@example.com' && row[6] === 'Kenya' && row[7] === 'Nairobi' && row[8] === 'Nairobi', 'name, email, country, region, city saved');
    ok(row[9] === 'Quality Management, IT Consulting, Other: Solar pumps', 'services saved exactly like your old form does: ' + row[9]);
    ok(row[10] === 'We need help with ISO 9001 certification & audits.', 'needs saved (tags stripped): ' + row[10]);
    ok(row[11] === 'whatsapp' && row[12] === '2027-01-10' && row[13] === 'linkedin' && row[14] === 'Thanks' && row[15] === 'EN' && row[16] === 'Yes', 'communication, date, source, comments, language, consent saved');
    ok(sim.mails.some(m => m.to === 'jane@example.com' && /Enquiry Received/.test(m.subject)) && sim.mails.some(m => /New Lead/.test(m.subject)), 'your confirmation and New Lead emails go out');
    ok(await txt(p, '#eci-h6') === 'Thank You!' && /registered/.test(await txt(p, '#eci-confirm')), 'thank-you screen');
    ok(!(await vis(p, '#eci-nav')) && await p.$$eval('.eci-step', l => l.every(x => x.disabled)), 'after sending, the steps can no longer be changed');
    await p.click('#eci-copy');
    ok(await p.evaluate(() => navigator.clipboard.readText()) === ref && await txt(p, '#eci-copy') === 'Copied', 'Copy puts the number on the clipboard');
    ok(!errs.length, 'no JavaScript errors in the whole enquiry ' + errs.join(' | '));
    await p.screenshot({path: path.join(SHOTS, 'thanks-desktop.png')});
    await p.click('#eci-again');
    ok(await step(p) === 1 && await p.$eval('#eci-fullName', x => x.value) === '' && !(await p.$('#eci-svcs input:checked')), 'Submit Another Enquiry: empty form, step 1');
    sim.advance(5000);
    await fillAll(p, {name: 'Second Person', email: 'second@example.com'});
    await p.check('#eci-consent');
    await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    const sids = calls.filter(x => x.json.action === 'submit').map(x => x.json.sid);
    ok(subs(sim).length === 2 && sids.length === 2 && sids[0] !== sids[1], 'second enquiry is a new row');
    await c.close();
  }

  // 3. German
  {
    const {c, p, sim} = await open({w: 1280});
    await p.click('.eci-lang[data-lang="DE"]');
    ok(await txt(p, '#eci-title') === 'Kundeninteressenformular' && /Vollst/.test(await txt(p, '#eci-l-fullName')) && await txt(p, '#eci-next') === 'Weiter', 'DE: title, labels and buttons in German');
    await fillAll(p, {svcs: ['qm', 'logistics']});
    ok(/Qualit\u00e4tsmanagement, Logistik/.test(await txt(p, '#eci-review')), 'DE: German service names in the review');
    await p.check('#eci-consent');
    await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    const row = subs(sim)[0];
    ok(row[15] === 'DE' && row[9] === 'Qualit\u00e4tsmanagement, Logistik', 'DE: saved with language DE and German service names (as your form does)');
    ok(/Anfrage erhalten/.test(sim.mails.find(m => m.to === 'jane@example.com').subject), 'DE: German confirmation email');
    ok(await txt(p, '#eci-h6') === 'Vielen Dank!', 'DE: thank-you in German');
    await c.close();
  }

  // 4. Arabic: right to left, only inside the form
  {
    const {c, p, errs} = await open({w: 1280});
    await p.click('.eci-lang[data-lang="AR"]');
    const dirs = await p.evaluate(() => [document.getElementById('eci-app').dir, document.documentElement.dir || 'ltr', getComputedStyle(document.querySelector('#eci-app .eci-card')).direction]);
    ok(dirs[0] === 'rtl' && dirs[1] !== 'rtl' && dirs[2] === 'rtl', 'AR: the form reads right to left; the site menu and footer stay as they are');
    ok(await txt(p, '#eci-next') === '\u0627\u0644\u062a\u0627\u0644\u064a', 'AR: Arabic buttons');
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(w[0] <= w[1] && !errs.length, 'AR: no sideways scrolling, no errors');
    await p.click('#eci-next');
    await p.fill('#eci-fullName', 'x'); await p.fill('#eci-email', 'a@b.co'); await p.click('#eci-next');
    await p.selectOption('#eci-country', 'Tanzania'); await p.fill('#eci-city', 'Dar'); await p.click('#eci-next');
    await p.screenshot({path: path.join(SHOTS, 'arabic-step3.png')});
    await p.click('.eci-lang[data-lang="EN"]');
    ok(await p.evaluate(() => document.getElementById('eci-app').dir) === 'ltr' && await step(p) === 3 && await p.$eval('#eci-city', x => x.value) === 'Dar', 'back to EN: left to right again, still on step 3 with the answers kept');
    await c.close();
  }

  // 5. ?lang= link, Other country, "Other" service without text
  {
    const {c, p, sim} = await open({w: 1280, query: '?lang=fr'});
    ok(await txt(p, '#eci-title') === "Formulaire d'Int\u00e9r\u00eat Client" && await p.$eval('.eci-lang[data-lang="FR"]', x => x.getAttribute('aria-pressed')) === 'true', '?lang=fr opens the form in French');
    await fillAll(p, {country: 'Other', svcs: ['other_svc'], other: '', comm: 'email'});
    await p.check('#eci-consent');
    await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    const row = subs(sim)[0];
    ok(row[6] === 'Other' && row[7] === 'Lusaka Province', '"Other" country: region typed in a text box');
    ok(row[9] === 'Autre / Int\u00e9r\u00eat personnalis\u00e9' && row[15] === 'FR', '"Other" service with no text still counts (saved as its name), language FR');
    await c.close();
  }

  // 6. Double click, lost connection, Sheet busy
  {
    const {c, p, sim, calls} = await open({w: 1280, delay: 600});
    await fillAll(p); await p.check('#eci-consent');
    await p.click('#eci-next'); await p.click('#eci-next', {force: true}).catch(() => {});
    await p.waitForTimeout(150);
    ok(/Submitting/.test(await txt(p, '#eci-next')) && await p.$eval('#eci-next', x => x.disabled), 'button shows "Submitting..." and is off while sending');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    ok(calls.filter(x => x.json.action === 'submit').length === 1 && subs(sim).length === 1, 'double click: one enquiry only');
    await c.close();
  }
  {
    // The Sheet saves it but the answer is lost on the way back; the visitor tries again.
    const {c, p, sim, calls} = await open({w: 1280, loseReply: (n, j) => j.action === 'submit' && calls.filter(x => x.json.action === 'submit').length === 1});
    await fillAll(p); await p.check('#eci-consent');
    await p.click('#eci-next');
    await p.waitForTimeout(800);
    ok(await step(p) === 5 && /Something went wrong/.test(await txt(p, '#eci-alert')) && /askeficc@gmail\.com/.test(await txt(p, '#eci-alert')), 'lost answer: friendly message with your email, still on step 5');
    ok(subs(sim).length === 1, '(the Sheet did save it)');
    await p.screenshot({path: path.join(SHOTS, 'error.png')});
    await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    const s = calls.filter(x => x.json.action === 'submit');
    ok(s.length === 2 && s[0].json.sid === s[1].json.sid && subs(sim).length === 1 && await txt(p, '#eci-ref') === subs(sim)[0][0], 'trying again: same number, still one row, no duplicate emails (' + sim.mails.length + ' emails)');
    await c.close();
  }
  {
    const sim = newSim();
    const {c, p} = await open({sim});
    sim.ctx.__lockBusy = true;
    await fillAll(p); await p.check('#eci-consent');
    await p.click('#eci-next');
    await p.waitForTimeout(800);
    ok(await step(p) === 5 && (await txt(p, '#eci-alert')).length > 0 && subs(sim).length === 0, 'Sheet busy: message shown, nothing saved');
    sim.ctx.__lockBusy = false;
    await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    ok(subs(sim).length === 1, 'trying again works');
    await c.close();
  }
  {
    const {c, p} = await open({offline: true});
    ok(!(await txt(p, '#eci-alert')) && await vis(p, '#eci-fullName'), 'script unreachable on load: the form still works (default texts)');
    await fillAll(p); await p.check('#eci-consent'); await p.click('#eci-next'); await p.waitForTimeout(500);
    ok(/Something went wrong/.test(await txt(p, '#eci-alert')) && await txt(p, '#eci-next') === 'Submit' && !(await p.$eval('#eci-next', x => x.disabled)), 'offline on submit: message, button usable again');
    await c.close();
  }

  // 7. Phones
  for (const w of [390, 320]) {
    const {c, p, errs} = await open({w, h: 800, dpr: w === 390 ? 2 : 1});
    const over = async () => p.evaluate(() => [...document.querySelectorAll('#eci-app *')].filter(e => !e.closest('.eci-trap') && e.getBoundingClientRect().right > window.innerWidth + 1 && e.getBoundingClientRect().width > 0).map(e => e.className || e.tagName).slice(0, 5));
    ok(!(await over()).length, w + 'px step 1: nothing wider than the screen ' + (await over()).join(','));
    if (w === 390) await p.screenshot({path: path.join(SHOTS, 'phone-step1.png')});
    await p.fill('#eci-fullName', 'Jane Doe'); await p.fill('#eci-email', 'jane@example.com'); await p.click('#eci-next');
    await p.selectOption('#eci-country', 'Germany'); await p.selectOption('#eci-regionSel', 'Hesse (Hessen)'); await p.fill('#eci-city', 'Frankfurt'); await p.click('#eci-next');
    ok(!(await over()).length, w + 'px step 3: nothing wider than the screen ' + (await over()).join(','));
    const small = await p.evaluate(() => [...document.querySelectorAll('#eci-app .eci-option, #eci-app .eci-btn, #eci-app .eci-lang, #eci-app .eci-input')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 40; }).length);
    ok(small === 0, w + 'px: every button, card and box is at least 40px high (' + small + ' smaller)');
    if (w === 390) { await p.evaluate(() => window.scrollTo(0, document.getElementById('eci-steps').getBoundingClientRect().top + window.pageYOffset - 80)); await p.waitForTimeout(400); await p.screenshot({path: path.join(SHOTS, 'phone-step3.png')}); }
    await p.click('#eci-svcs input[value="logistics"]', {force: true}); await p.click('#eci-next');
    await p.click('#eci-comms input[value="phone"]', {force: true}); await p.click('#eci-next');
    await p.check('#eci-consent'); await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    ok(!(await over()).length && !errs.length, w + 'px thank-you: fits, no errors');
    if (w === 390) await p.screenshot({path: path.join(SHOTS, 'phone-thanks.png')});
    await c.close();
  }

  // 8. Preview mode, a bare page and the script running twice
  {
    const {c, p, errs, calls} = await open({html: PAGE_HTML});
    ok(await vis(p, '#eci-preview') && /Preview mode/.test(await txt(p, '#eci-preview')), 'no web app link yet: "Preview mode" banner');
    await fillAll(p); await p.check('#eci-consent'); await p.click('#eci-next');
    await p.waitForSelector('section[data-step="6"]:not([hidden])', {timeout: 10000});
    ok(/^EFIC-\d{8}-\d{6}$/.test(await txt(p, '#eci-ref')) && calls.length === 0 && !errs.length, 'preview mode: the whole form works, nothing is sent anywhere');
    await p.screenshot({path: path.join(SHOTS, 'preview-mode.png')});
    await c.close();
  }
  {
    const {c, p, errs} = await open({bare: true});
    ok(!errs.length && await vis(p, '#eci-fullName'), 'works on a bare page too (no theme)');
    await c.close();
  }
  {
    const twice = LIVE_HTML.replace(/<script>([\s\S]*)<\/script>/, (m, js) => '<script>' + js + '</script><script>' + js + '</script>');
    const {c, p, errs, calls} = await open({html: twice});
    await p.click('#eci-svcs input[value="qm"]', {force: true}).catch(() => {});
    ok(!errs.length && calls.length === 1 && await p.$$eval('.eci-step', l => l.length) === 5, 'pasted script running twice: starts once');
    await c.close();
  }

  await b.close();
  const fails = R.filter(x => x.startsWith('FAIL'));
  console.log(R.join('\n'));
  console.log('\n' + (R.length - fails.length) + '/' + R.length + ' passed');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
