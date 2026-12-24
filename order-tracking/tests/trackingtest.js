// Tests for order-tracking/apps-script (Code.gs, Index.html, Admin.html) in the Apps Script stand-in.
// Run: node order-tracking/tests/trackingtest.js        (add --shots DIR to save page pictures)
const path = require('path'), fs = require('fs');
const gas = require('../../booking/tests/gas-sim');
const DIR = path.join(__dirname, '..', 'apps-script');
const CODE = [path.join(DIR, 'Code.gs')];
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) pass++; else { fail++; console.log('FAIL', name); } }

const LEADS_ID = 'LEADSBOOK1234567890abcd';
const LEADS_LINK = 'https://docs.google.com/spreadsheets/d/' + LEADS_ID + '/edit#gid=0';
const HDR = ['Client Number','Timestamp','Full Name','Email','Phone','Company','Country','Region / State','City',
  'Services of Interest','Describe Needs','Preferred Communication','Follow-Up Date','How Did You Hear','Additional Comments',
  'Form Language','GDPR Consent','Stage','Status','Assigned To','Internal Notes'];
function lead(num, ts, name, email, services, follow, stage, status) {
  const r = HDR.map(() => ''); r[0] = num; r[1] = ts; r[2] = name; r[3] = email; r[4] = '+49 170 1234567';
  r[9] = services; r[12] = follow; r[17] = stage; r[18] = status; r[20] = 'secret note'; return r;
}
function make(opts) {
  return gas.create(Object.assign({ code: CODE, htmlDir: DIR, ui: true, now: '2026-12-24T12:00:00+01:00',
    books: { [LEADS_ID]: [['Submissions', [HDR,
      lead('EFIC-20261224-183458', new Date('2026-12-24T18:34:58+01:00'), 'Ada Client', 'ada@example.com', 'Website, Branding', '30 Dec 2026', 'Stage 1 \u2014 Lead In', 'New'),
      lead('EFIC-20261220-101500', new Date('2026-12-20T10:15:00+01:00'), 'Ben Lost', 'ben@example.com', 'Consulting', '', 'Stage 2 \u2014 Qualification', 'Lost'),
      lead('EFIC-20261221-090000', new Date('2026-12-21T09:00:00+01:00'), 'Cy Busy', '', 'Training', '', 'Stage 3 \u2014 Proposal', 'In Progress')
    ]]] } }, opts || {}));
}
// Dates from a Sheet are the script's own Date objects
function asSheetDates(sim) {
  Object.values(sim.books).forEach(b => b.sheets.forEach(s => s.data.forEach(row => row.forEach((v, i) => { if (v instanceof Date) row[i] = new sim.ctx.Date(v.getTime()); }))));
  return sim;
}
function setup(sim) {
  asSheetDates(sim);
  sim.run('setupTracking');
  sim.sheet('Orders').appendRow(['EFIC-1001', 'Office chairs', 'In Transit', 'Dana Buyer', 'Main St 1, Berlin', '23 Dec 2026', 'Leave at reception', 'dana@example.com']);
  const ev = sim.sheet('Events');
  ev.appendRow(['EFIC-1001', '22 Dec 2026', '09:00', 'Hamburg hub', 'Parcel arrived at sorting centre']);
  ev.appendRow(['EFIC-1001', '23 Dec 2026', new sim.ctx.Date('1899-12-30T14:30:00+01:00'), 'Berlin', 'Out for delivery']);
  ev.appendRow(['EFIC-20261224-183458', '27 Dec 2026', '10:00', '', 'We called you to talk about your website.']);
  return sim;
}
const has = (s, x) => String(s).indexOf(x) >= 0;

// ---- 1. No emojis left in any file ----
['Code.gs', 'Index.html', 'Admin.html'].forEach(f => {
  const t = fs.readFileSync(path.join(DIR, f), 'utf8');
  const odd = [...t].filter(c => c.codePointAt(0) > 0x2000 && c !== '\u2014' && c !== '\u2026');
  ok(odd.length === 0, f + ': no emoji characters (' + odd.slice(0, 5).join(' ') + ')');
  const ents = (t.match(/&#(\d+);/g) || []).filter(e => +e.slice(2, -1) > 10003);
  ok(ents.length === 0, f + ': no emoji entities ' + ents.join(' '));
});

// ---- 2. A web visitor cannot run the menu items ----
{
  const sim = make({ ui: false });
  let threw = false; try { sim.run('setupTracking'); } catch (e) { threw = true; }
  ok(threw && !sim.sheet('Settings'), 'setupTracking refuses to run without the Sheet (no tabs made)');
  ['recreateGuide', 'applyDropdowns', 'checkReferenceFromMenu', 'sendNotificationFromMenu'].forEach(fn => {
    let t2 = false; try { sim.run(fn); } catch (e) { t2 = true; } ok(t2, fn + ' refuses to run without the Sheet');
  });
  ok(!sim.sheet('Guide'), 'no Guide tab made by a visitor');
}

// ---- 3. Setup and menu ----
const sim = setup(make());
['Orders', 'Events', 'Settings', 'Users', 'Guide'].forEach(n => ok(!!sim.sheet(n), 'setup made the ' + n + ' tab'));
sim.run('onOpen');
const menu = sim.menus[sim.menus.length - 1];
ok(menu.name === 'Tracking' && menu.items.some(i => i[1] === 'checkReferenceFromMenu'), 'menu has "Check a reference"');
ok(sim.alerts.some(a => has(a, 'Client Leads Sheet') && has(a, '1234')), 'setup message mentions Client Leads Sheet and the 1234 PIN');
const guide = sim.rows('Guide').map(r => r[0] + ' ' + r[1]).join('\n');
ok(has(guide, 'CLIENT ENQUIRIES') && has(guide, 'never their name') === false && has(guide, 'Never their name'), 'Guide explains client enquiries');
const keys = sim.rows('Settings').map(r => r[0]);
['Client Leads Sheet', 'Client Leads Tab', 'Enquiry Title', 'Enquiry Status Labels', 'Show Enquiry Stage', 'Enquiry Subject Prefix']
  .forEach(k => ok(keys.indexOf(k) >= 0, 'Settings has ' + k));
sim.run('setupTracking');
ok(sim.rows('Settings').length === keys.length, 'running setup again adds no duplicate Settings rows');

// ---- 4. Orders lookup ----
let r = sim.get({ ref: 'efic-1001' });
ok(r.found && r.kind === 'order' && r.status === 'In Transit' && r.title === 'Office chairs', 'order found (any letter case)');
ok(!has(JSON.stringify(r), 'dana@example.com'), 'order email is never sent to the public page');
ok(r.summary.some(x => x.label === 'Recipient') && r.summary.some(x => x.label === 'Note'), 'order details still shown');
ok(r.events.length === 2 && r.events[1].time === '14:30', 'a time cell shows as 14:30, not 30 Dec 1899 (' + (r.events[1] && r.events[1].time) + ')');
const raw = sim.page({ ref: 'EFIC-1001', callback: 'tkCb_1' }).content;
ok(/^tkCb_1\(/.test(raw), 'JSONP answer for the page');
const bad = sim.page({ ref: 'EFIC-1001', callback: 'alert(document.domain)//' }).content;
ok(!has(bad, 'alert') && JSON.parse(bad).found, 'a strange callback name gets plain JSON');
ok(sim.get({ ref: 'EFIC-1001' }).found, '?ref= without callback still answers JSON (older Blogger page)');

// ---- 5. Client Leads: off until linked ----
ok(!sim.get({ ref: 'EFIC-20261224-183458' }).found, 'client number not found before the link is set');
sim.setSetting('Client Leads Sheet', LEADS_LINK);
r = sim.get({ ref: ' efic-20261224-183458 ' });
ok(r.found && r.kind === 'enquiry' && r.reference === 'EFIC-20261224-183458', 'client number found after linking (link pasted as a full URL)');
ok(r.title === 'Your enquiry' && r.status === 'Received', 'New shows as Received');
const pub = JSON.stringify(r);
['Ada', 'ada@example.com', '+49 170', 'secret note', 'Lead In'].forEach(x => ok(!has(pub, x), 'enquiry view hides ' + x));
ok(r.summary.map(x => x.label).join(',') === 'Services,Received,Next contact', 'enquiry shows Services, Received, Next contact (' + r.summary.map(x => x.label) + ')');
ok(r.events[0].description === 'We received your enquiry.' && r.events[0].time === '18:34', 'first step: we received your enquiry, with the time');
ok(r.events.length === 2 && has(r.events[1].description, 'website'), 'steps from the Events tab show for a client number');
ok(sim.get({ ref: 'EFIC-20261220-101500' }).status === 'Closed', 'Lost shows as Closed');
ok(sim.get({ ref: 'EFIC-20261221-090000' }).status === 'In Progress', 'other statuses show as they are');
sim.setSetting('Show Enquiry Stage', 'Yes');
ok(sim.get({ ref: 'EFIC-20261224-183458' }).summary.some(x => x.label === 'Stage'), 'Show Enquiry Stage = Yes shows the stage');
sim.setSetting('Show Enquiry Stage', 'No');
sim.setSetting('Client Leads Sheet', LEADS_ID);
ok(sim.get({ ref: 'EFIC-20261224-183458' }).found, 'link pasted as a bare ID also works');
sim.setSetting('Client Leads Tab', 'Wrong Tab');
ok(!sim.get({ ref: 'EFIC-20261224-183458' }).found, 'wrong tab name: the page just says nothing found');
sim.prompts.push({ button: 'OK', text: 'EFIC-20261224-183458' }); sim.run('checkReferenceFromMenu');
ok(has(sim.alerts[sim.alerts.length - 1], 'no tab called "Wrong Tab"'), 'menu check explains a wrong tab name');
sim.setSetting('Client Leads Tab', 'Submissions');
sim.setSetting('Client Leads Sheet', 'nonsense');
ok(!sim.get({ ref: 'EFIC-20261224-183458' }).found && sim.get({ ref: 'EFIC-1001' }).found, 'a broken link does not break order lookups');
sim.setSetting('Client Leads Sheet', LEADS_LINK);
sim.prompts.push({ button: 'OK', text: 'EFIC-20261224-183458' }); sim.run('checkReferenceFromMenu');
const chk = sim.alerts[sim.alerts.length - 1];
ok(has(chk, 'Found in: Client Leads Sheet') && has(chk, 'Status: Received') && has(chk, 'ada@example.com'), 'menu check shows what the client sees');

// ---- 6. Pages ----
let pg = sim.page({});
ok(!has(pg.html, '<?') && has(pg.html, '"Brand Name":"Order Tracking"'), 'tracking page gets the Settings');
ok(!has(pg.html, LEADS_ID), 'the Client Leads link never reaches the public page');
ok(has(pg.title, 'Track your order or enquiry'), 'page title');
const scripts = h => [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
let syntaxOk = true; scripts(pg.html).forEach(s => { try { new Function(s); } catch (e) { syntaxOk = false; } });
ok(syntaxOk, 'tracking page script is valid');
pg = sim.page({ track: 'EFIC-20261224-183458' });
ok(has(pg.html, 'var START_REF = "EFIC-20261224-183458"'), '?track= fills in the number');
pg = sim.page({ track: '</script><script>alert(1)</script>' });
ok(!has(pg.html, '</script><script>alert'), 'a nasty ?track= value cannot break out of the script');
syntaxOk = true; scripts(pg.html).forEach(s => { try { new Function(s); } catch (e) { syntaxOk = false; } });
ok(syntaxOk, 'page script still valid with a nasty ?track=');
const ad = sim.page({ page: 'admin' });
syntaxOk = true; scripts(ad.html).forEach(s => { try { new Function(s); } catch (e) { syntaxOk = false; } });
ok(syntaxOk && !has(ad.html, '<?'), 'admin page script is valid');

// ---- 7. Admin actions ----
r = sim.get({ action: 'login', pin: '1234' });
ok(r.ok && r.name === 'Admin', 'login returns the user name');
ok(sim.get({ action: 'list', pin: '1234' }).rows.length === 1, 'list orders');
ok(has(sim.get({ action: 'list', pin: '9999' }).error, 'Wrong PIN'), 'wrong PIN refused');
r = sim.get({ action: 'addEvent', pin: '1234', data: JSON.stringify({ Reference: 'EFIC-20261224-183458', Date: '28 Dec 2026', Description: 'Proposal sent', SetStatus: 'Done' }) });
ok(r.ok && has(r.note, 'Client Leads Sheet'), 'adding a step to a client number explains where its status lives');
ok(!sim.rows('Orders').some(x => x[0] === 'EFIC-20261224-183458'), 'no Orders row made for a client number');
ok(sim.get({ ref: 'EFIC-20261224-183458' }).events.length === 3, 'the new step shows for the client');
r = sim.get({ action: 'addEvent', pin: '1234', data: JSON.stringify({ Reference: 'EFIC-1001', Date: '24 Dec 2026', Description: 'Delivered', SetStatus: 'Delivered' }) });
ok(r.ok && sim.get({ ref: 'EFIC-1001' }).status === 'Delivered', 'adding a step to an order still sets its status');
ok(has(r.note, 'Emailed dana@example.com (Delivered)'), 'setting Delivered in Add event emails the client by itself (' + r.note + ')');
sim.setSetting('Tracking Page URL', 'https://script.google.com/macros/s/LIVE/exec');
r = sim.get({ action: 'sendNotification', pin: '1234', ref: 'EFIC-20261224-183458' });
let m = sim.mails[sim.mails.length - 1];
ok(r.ok && m.to.to === 'ada@example.com', 'notification for a client number goes to the email in Client Leads');
ok(m.to.subject === 'Enquiry update: EFIC-20261224-183458 \u2014 Received', 'enquiry subject (' + m.to.subject + ')');
ok(has(m.to.htmlBody, '?track=EFIC-20261224-183458') && has(m.to.htmlBody, 'See your enquiry') && has(m.to.htmlBody, 'Proposal sent'), 'enquiry email: button opens the page with the number, history included');
ok(![...m.to.htmlBody].some(c => c.codePointAt(0) > 0x2600), 'email has no emoji');
r = sim.get({ action: 'sendNotification', pin: '1234', ref: 'EFIC-20261221-090000' });
ok(has(r.error, 'no email address'), 'client without email: clear message');
r = sim.get({ action: 'sendNotification', pin: '1234', ref: 'EFIC-1001' });
m = sim.mails[sim.mails.length - 1];
ok(r.ok && m.to.to === 'dana@example.com' && has(m.to.subject, 'Order Update: EFIC-1001') && has(m.to.htmlBody, 'Track your order'), 'order notification still works');
ok(['Order received', 'In the warehouse', 'On the way', 'Delivered'].every(x => has(m.to.htmlBody, x)) && (m.to.htmlBody.match(/&#10003;/g) || []).length >= 4, 'order email shows the progress track, all ticked at Delivered');
ok(!/<svg/i.test(m.to.htmlBody), 'email track has no SVG (Gmail blocks it)');
ok(has(m.to.htmlBody, '#14213D') && has(m.to.htmlBody, '#E7B165') && !/#00C0A8|#0D1C2E/i.test(m.to.htmlBody), 'email uses EFIC navy and gold only');
{
  const shotDir = process.argv.indexOf('--shots') > 0 ? process.argv[process.argv.indexOf('--shots') + 1] : '';
  sim.get({ action: 'saveOrder', pin: '1234', data: JSON.stringify({ Reference: 'EFIC-1001', Status: 'In Transit' }) });
  sim.get({ action: 'sendNotification', pin: '1234', ref: 'EFIC-1001' });
  const mt = sim.mails[sim.mails.length - 1].to.htmlBody;
  ok(has(mt, 'aria-label="Progress: step 3 of 4"'), 'In Transit email: track at step 3 of 4');
  if (shotDir) require('fs').writeFileSync(require('path').join(shotDir, 'email-transit.html'), mt);
  sim.get({ action: 'saveOrder', pin: '1234', data: JSON.stringify({ Reference: 'EFIC-1001', Status: 'On Hold' }) });
  sim.get({ action: 'sendNotification', pin: '1234', ref: 'EFIC-1001' });
  ok(!has(sim.mails[sim.mails.length - 1].to.htmlBody, 'aria-label="Progress'), 'On Hold email: no track, the banner says it');
  sim.get({ action: 'saveOrder', pin: '1234', data: JSON.stringify({ Reference: 'EFIC-1001', Status: 'Delivered' }) });
}
sim.prompts.push({ button: 'OK', text: 'EFIC-20261224-183458' }); sim.run('sendNotificationFromMenu');
ok(has(sim.alerts[sim.alerts.length - 1], 'To: ada@example.com'), 'menu notification works for a client number');

// ---- 7b. Old teal colours in Settings become EFIC navy and gold ----
{
  const s5 = setup(make());
  s5.setSetting('Brand Colour', '#0D1C2E'); s5.setSetting('Accent Colour', '#00c0a8');
  s5.run('setupTracking');
  const st = s5.run('getSettings_');
  ok(st['Brand Colour'] === '#14213D' && st['Accent Colour'] === '#E7B165', 'setup switches the old teal colours to EFIC navy and gold');
  ok(has(s5.alerts[s5.alerts.length - 1], 'Colours changed to EFIC navy and gold'), 'setup message says the colours changed');
  s5.setSetting('Accent Colour', '#123456'); s5.run('setupTracking');
  ok(s5.run('getSettings_')['Accent Colour'] === '#123456', 'a colour you chose yourself stays');
}

// ---- 8. PIN guessing is slowed down ----
{
  const s2 = setup(make());
  for (let i = 0; i < 10; i++) s2.get({ action: 'login', pin: String(1000 + i) });
  r = s2.get({ action: 'login', pin: '1234' });
  ok(!r.ok && has(r.error, 'Too many wrong PINs'), 'after 10 wrong PINs sign-in pauses, even for the right PIN');
  s2.clearCache();
  ok(s2.get({ action: 'login', pin: '1234' }).ok, 'after the pause the right PIN works again');
}

// ---- 9. Before setup there is no Users tab, so no PIN works ----
{
  const s3 = make();
  r = s3.get({ action: 'login', pin: '1234' });
  ok(!r.ok, 'no Users tab yet: 1234 is not a PIN');
}

// ---- 10. Automatic emails when the Status changes ----
{
  const s4 = setup(make());
  s4.run('setupTracking');
  const trigs = s4.triggers.filter(x => x.fn === 'onTrackingEdit');
  ok(trigs.length === 1 && trigs[0].kind === 'onEdit', 'setup switches on one edit trigger (even when run twice)');
  ok(s4.alerts.some(a => has(a, 'Automatic emails are on') && has(a, 'Out for Delivery')), 'setup message says which statuses email');
  const uid = trigs[0].uid, orders = s4.sheet('Orders');
  const last = () => s4.mails[s4.mails.length - 1];
  const edit = (row, val, extra) => { orders.getRange(row, 3).setValue(val); s4.run('onTrackingEdit', Object.assign({ range: orders.getRange(row, 3), value: val, triggerUid: uid }, extra || {})); };
  let n = s4.mails.length;
  edit(2, 'Packed');
  ok(s4.mails.length === n, 'Packed is not on the list: no email');
  edit(2, 'Out for Delivery');
  ok(s4.mails.length === n + 1 && last().to.to === 'dana@example.com' && has(last().to.subject, 'Out for Delivery'), 'Out for Delivery picked in the Sheet emails the client');
  ok(has(orders.getRange(2, 3).getNote(), 'Emailed dana@example.com (Out for Delivery)'), 'a note on the Status cell says it was emailed');
  edit(2, 'Out for Delivery');
  ok(s4.mails.length === n + 1, 'picking the same status again sends nothing');
  edit(2, 'Delivered');
  ok(s4.mails.length === n + 2 && has(last().to.subject, 'Delivered'), 'Delivered emails again');
  n = s4.mails.length;
  orders.getRange(2, 3).setValue('Cancelled');
  s4.run('onTrackingEdit', { range: orders.getRange(2, 3) });
  s4.run('onTrackingEdit', { range: orders.getRange(2, 3), triggerUid: 'made-up' });
  ok(s4.mails.length === n, 'not started by our trigger (e.g. a web visitor): nothing sent');
  s4.run('onTrackingEdit', { range: orders.getRange(2, 1), triggerUid: uid });
  ok(s4.mails.length === n, 'editing another column sends nothing');
  s4.run('onTrackingEdit', { range: orders.getRange(1, 3, 60, 1), triggerUid: uid });
  ok(s4.mails.length === n, 'a big paste (60 rows) sends nothing');
  orders.appendRow(['EFIC-2000', 'Desk', 'Order Received', 'Eve', 'Bonn', '', '', '']);
  edit(3, 'Dispatched');
  ok(s4.mails.length === n && has(orders.getRange(3, 3).getNote(), 'No email address'), 'order without email: note explains, nothing sent');
  s4.ctx.__quota = s4.mails.length;
  edit(2, 'On Hold');
  ok(s4.mails.length === n && has(orders.getRange(2, 3).getNote(), 'no emails left today'), 'no emails left today: note says so');
  delete s4.ctx.__quota;
  edit(2, 'On Hold');
  ok(s4.mails.length === n + 1, 'next try (emails left again) sends it');
  n = s4.mails.length;
  r = s4.get({ action: 'saveOrder', pin: '1234', data: JSON.stringify({ Reference: 'EFIC-1001', Status: 'Dispatched' }) });
  ok(s4.mails.length === n + 1 && has(r.mailNote, 'Emailed'), 'saving a new status on the Admin page emails the client');
  r = s4.get({ action: 'saveOrder', pin: '1234', data: JSON.stringify({ Reference: 'EFIC-1001', Status: 'Dispatched', Note: 'Gate 2' }) });
  ok(s4.mails.length === n + 1 && !r.mailNote, 'saving without a status change sends nothing');
  s4.setSetting('Auto Email Statuses', '');
  edit(2, 'Delivered');
  ok(s4.mails.length === n + 1, 'empty "Auto Email Statuses" switches it off');
}

console.log(pass + ' passed, ' + fail + ' failed');

// ---- 10. In a real browser (Playwright) ----
(async () => {
  let chromium; try { ({ chromium } = require('playwright')); } catch (e) { console.log('(playwright not available, browser part skipped)'); process.exit(fail ? 1 : 0); }
  const shots = process.argv.indexOf('--shots') > 0 ? process.argv[process.argv.indexOf('--shots') + 1] : '';
  const b = await chromium.launch();
  let bp = 0, bf = 0; const bok = (c, n) => { if (c) bp++; else { bf++; console.log('FAIL', n); } };
  const p = await b.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: shots ? 2 : 1 });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.route(/^https?:\/\//, async route => {
    const u = route.request().url();
    if (u.indexOf('script.google.com') < 0) return route.fulfill({ status: 200, body: '' });
    const body = sim.handle(u, 'GET');
    const js = /callback=/.test(u);
    await route.fulfill({ status: 200, contentType: js ? 'application/javascript' : 'text/html', body });
  });
  await p.goto('https://script.google.com/macros/s/TEST/exec?track=EFIC-20261224-183458');
  await p.waitForSelector('.tk-result.tk-show', { timeout: 5000 }).catch(() => {});
  bok(await p.textContent('#tkStatus') === 'Received', 'browser: opened from the email link, the enquiry shows "Received"');
  bok((await p.textContent('#tkSum')).indexOf('Website, Branding') >= 0, 'browser: services shown');
  bok((await p.$$('.tk-ev')).length === 3, 'browser: three steps in the history');
  bok(await p.$$eval('#tkProg li', ls => ls.length + ':' + ls.findIndex(l => l.classList.contains('tk-now'))) === '3:0', 'browser: enquiry track has 3 steps, at "Received"');
  if (shots) await p.screenshot({ path: path.join(shots, 'tracking-enquiry.png'), fullPage: true });
  await p.fill('#tkRef', 'EFIC-1001'); await p.click('#tkBtn');
  await p.waitForFunction(() => document.getElementById('tkStatus').textContent === 'Delivered', null, { timeout: 5000 }).catch(() => {});
  bok(await p.textContent('#tkStatus') === 'Delivered', 'browser: an order still tracks');
  bok(await p.$$eval('#tkProg li', ls => ls.map(l => l.className).join('|')) === 'tk-done|tk-done|tk-done|tk-now tk-end', 'browser: Delivered fills the whole track');
  const ord = sim.sheet('Orders');
  ord.appendRow(['EFIC-1002', 'Office desk', 'In Transit', 'Dana Buyer', 'Main St 1, Berlin', '23 Dec 2026', '', 'dana@example.com']);
  ord.appendRow(['EFIC-1003', 'Lamp', 'On Hold', 'Dana Buyer', 'Main St 1, Berlin', '23 Dec 2026', 'Waiting for stock', 'dana@example.com']);
  ord.appendRow(['EFIC-1004', 'Shelf', 'Packed', 'Dana Buyer', 'Main St 1, Berlin', '23 Dec 2026', '', 'dana@example.com']);
  sim.sheet('Events').appendRow(['EFIC-1002', '23 Dec 2026', '08:10', 'Hamburg hub', 'Left the warehouse']);
  const look = async ref => { await p.fill('#tkRef', ref); await p.click('#tkBtn'); await p.waitForFunction(r => document.getElementById('tkRefOut').textContent === r, ref, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(1200); };
  await look('EFIC-1002');
  bok(await p.$$eval('#tkProg li', ls => ls.findIndex(l => l.classList.contains('tk-now'))) === 2, 'browser: In Transit puts the truck on step 3');
  bok(await p.$eval('#tkProg .tk-now .tk-node', n => n.classList.contains('tk-drive')), 'browser: the truck moves');
  bok(await p.$eval('#tkFill', f => Math.round(f.getBoundingClientRect().width / f.parentElement.getBoundingClientRect().width * 100)) === 67, 'browser: track filled two thirds');
  if (shots) await p.screenshot({ path: path.join(shots, 'tracking-transit.png'), clip: { x: 0, y: 0, width: 760, height: 620 } });
  await look('EFIC-1004');
  bok(await p.$$eval('#tkProg li', ls => ls.findIndex(l => l.classList.contains('tk-now'))) === 1, 'browser: Packed is "In the warehouse"');
  await look('EFIC-1003');
  bok(await p.$('#tkProg .tk-hold-note') && !(await p.$('#tkProg .tk-now')), 'browser: On Hold shows the amber note, no step lit');
  if (shots) await p.screenshot({ path: path.join(shots, 'tracking-hold.png'), clip: { x: 0, y: 0, width: 760, height: 620 } });
  const ph = await b.newPage({ viewport: { width: 375, height: 760 }, deviceScaleFactor: shots ? 2 : 1 });
  await ph.route(/^https?:\/\//, async route => { const u = route.request().url(); if (u.indexOf('script.google.com') < 0) return route.fulfill({ status: 200, body: '' }); await route.fulfill({ status: 200, contentType: /callback=/.test(u) ? 'application/javascript' : 'text/html', body: sim.handle(u, 'GET') }); });
  await ph.goto('https://script.google.com/macros/s/TEST/exec?track=EFIC-1002');
  await ph.waitForSelector('.tk-result.tk-show', { timeout: 5000 }).catch(() => {}); await ph.waitForTimeout(1200);
  bok(await ph.evaluate(() => document.documentElement.scrollWidth <= 375), 'browser: phone, nothing sticks out sideways');
  if (shots) await ph.screenshot({ path: path.join(shots, 'tracking-phone.png'), clip: { x: 0, y: 0, width: 375, height: 640 } });
  await ph.close();
  await p.fill('#tkRef', 'EFIC-00000000-000000'); await p.click('#tkBtn');
  await p.waitForSelector('.tk-msg.tk-none', { timeout: 5000 }).catch(() => {});
  bok(/Nothing found/.test(await p.textContent('#tkMsg')), 'browser: unknown number gives a clear message');
  await p.goto('https://script.google.com/macros/s/TEST/exec?page=admin');
  await p.fill('#pin', '1234'); await p.click('#loginBtn');
  await p.waitForSelector('#app:not(.hidden)', { timeout: 5000 }).catch(() => {});
  bok(await p.textContent('#headerBadge') === 'Admin \u2014 Admin', 'browser: admin sign-in works');
  bok(errs.length === 0, 'browser: no script errors ' + errs.join(' | '));
  await b.close();
  console.log('browser: ' + bp + ' passed, ' + bf + ' failed');
  process.exit(fail || bf ? 1 : 0);
})();
