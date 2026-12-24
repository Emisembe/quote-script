// Run: node client-interest/tests/outreachtest.js
// Runs your real Code.gs + WebsiteBridge.gs + the new Outreach.gs together (like one Apps Script
// project) in the Apps Script stand-in, and checks Contacts, batch emails, unsubscribes and the
// Today tab. Then opens the Batch Email window in a real browser and takes screenshots.
const path = require('path');
const G = require('../../booking/tests/gas-sim');
const DIR = path.join(__dirname, '..', 'apps-script');
const CODE = [path.join(DIR, 'original', 'Code.gs'), path.join(DIR, 'WebsiteBridge.gs'), path.join(DIR, 'Outreach.gs')];
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);
const STAGES = ['Stage 1 \u2014 Lead In'];

function lead(sim, o) {
  sim.advance(2000);
  const data = Object.assign({ fullName: 'Jane Doe', email: 'jane@example.com', phone: '+254 700 111222', company: '',
    country: 'Kenya', region: 'Nairobi', city: 'Nairobi', services: ['Quality Management'], needs: '', communication: 'whatsapp',
    followUpDate: '', source: 'linkedin', comments: '', language: 'EN', consent: true }, o || {});
  const r = sim.post({ action: 'submit', sid: 'sid' + Math.random().toString(36).slice(2, 12), data });
  if (!r.success) throw new Error('submit failed ' + JSON.stringify(r));
  return r.clientNumber;
}
function subRow(sim, num) { return sim.sheet('Submissions').data.find(r => r && r[0] === num); }
function setLead(sim, num, col, v) { subRow(sim, num)[col] = v; }
function addContact(sim, name, email, group, okToEmail, notes) {
  sim.sheet('Contacts').appendRow(['', '', name, email, '+254 711 000000', '', 'Kenya', 'Nairobi', group, okToEmail, notes || '', '', '', '']);
}
const stagesAll = sim => sim.run('outreachDialogData').stages;
const statusesAll = sim => sim.run('outreachDialogData').statuses;

function world() {
  const sim = G.create({ now: '2026-12-24T16:00:00+01:00', code: CODE, ui: true });
  sim.run('setupSpreadsheet');
  sim.alerts.length = 0;
  sim.run('setupOutreach');
  const L = {};
  L.jane  = lead(sim, { fullName: 'Jane Doe', email: 'jane@example.com', followUpDate: '2026-12-20' });          // overdue
  L.omar  = lead(sim, { fullName: 'Omar Ali', email: 'OMAR@example.com', followUpDate: '2026-12-24' });          // today
  L.eva   = lead(sim, { fullName: 'Eva Karaya', email: 'eva@example.com', followUpDate: '2026-12-29' });         // in 5 days
  L.lost  = lead(sim, { fullName: 'Lost Lead', email: 'lost@example.com', followUpDate: '2026-12-01' });         // Lost: ignored
  L.done  = lead(sim, { fullName: 'Past Client', email: 'past@example.com' });
  L.dup   = lead(sim, { fullName: 'Jane Again', email: 'jane@example.com' });                                   // same inbox twice
  setLead(sim, L.lost, 18, 'Lost');
  setLead(sim, L.done, 18, 'Done'); setLead(sim, L.done, 17, 'Post-Service & Retention');
  setLead(sim, L.eva, 18, 'In Progress');
  // An old row without consent, typed in by hand.
  sim.sheet('Submissions').appendRow(['EFIC-OLD-1', new Date('2026-06-01T10:00:00Z'), 'No Consent', 'noconsent@example.com', '', '', 'Kenya', '', '', '', '', 'email', '', '', '', 'EN', 'No', STAGES[0], 'New', '', '']);
  addContact(sim, 'Peter Mwangi', 'peter@example.com', 'School friends', 'Yes', 'Coffee processing');
  addContact(sim, 'Grace Wanjiru', 'grace@example.com', 'School friends', 'Yes');
  addContact(sim, 'Not Asked Yet', 'notasked@example.com', 'School friends', '');
  addContact(sim, 'Eva Karaya', 'EVA@example.com', 'LinkedIn', 'Yes');                 // also a lead: one email only
  addContact(sim, 'No Email', 'not-an-email', 'LinkedIn', 'Yes');
  addContact(sim, 'Fair Contact', 'fair@example.com', '', 'Yes');                       // no group
  sim.mails.length = 0;
  return { sim, L };
}
const allSel = (sim, o) => Object.assign({ campaign: 'Newsletter December 2026', subject: 'News from EFIC for {{FirstName}}',
  body: 'Hi {{FirstName}},\n\nHere is what is new.\n\n- Machines from Europe\n- Inspections before shipping\n\nRead more: https://eficc.blogspot.com/p/services.html.',
  btnText: 'Tell us your plans', btnUrl: 'https://eficc.blogspot.com/p/client-interest-form.html',
  leads: true, contacts: true, stages: stagesAll(sim), statuses: statusesAll(sim).filter(s => s !== 'Lost'),
  groups: ['School friends', 'LinkedIn', '(no group)'] }, o || {});

// 1. Set-up: tabs, menu, trigger, nothing in Code.gs changed
{
  const { sim } = world();
  const names = sim.ss.getSheets().map(s => s.getName());
  ok(['Contacts', 'Email Log', 'Do Not Email', 'Today'].every(n => names.includes(n)), 'set-up adds the Contacts, Email Log, Do Not Email and Today tabs');
  ok(names[0] === 'Today', 'Today is the first tab');
  ok(['Submissions', 'Settings', 'Recipients', 'Marketing'].every(n => names.includes(n) || n === 'Marketing'), 'your own tabs are still there');
  ok(sim.rows('Contacts')[0].join('|') === 'Contact ID|Added On|Full Name|Email|Phone|Company|Country|City|Group|OK to Email (Yes/No)|Notes / Interests|Client Number|Last Emailed|Emails Sent', 'Contacts tab has 14 clear columns');
  ok(sim.triggers.filter(t => t.fn === 'outreachOnOpen').length === 1, 'one open trigger for the EFIC Outreach menu');
  sim.run('setupOutreach');
  ok(sim.triggers.filter(t => t.fn === 'outreachOnOpen').length === 1, 'running set-up again adds no second trigger');
  const m = sim.menus.find(x => x.name === 'EFIC Outreach');
  ok(m && m.items.map(i => i[1]).join(',') === 'openBatchEmail,refreshTodayMenu,addDoNotEmailMenu,setupOutreach', 'EFIC Outreach menu has 4 items');
  ok(m.items.every(i => typeof sim.ctx[i[1]] === 'function'), 'every menu item points to a real function');
  ok(/EFIC Outreach is ready/.test(sim.alerts.join('\n')), 'set-up says it is ready');
  sim.run('onOpen');
  const crm = sim.menus.find(x => x.name === 'CRM Setup');
  ok(crm && crm.items.length === 15, 'your CRM Setup menu (Code.gs onOpen) still works unchanged');
  sim.menus.length = 0;
  sim.run('outreachOnOpen', {});
  ok(sim.menus.some(x => x.name === 'EFIC Outreach'), 'menu comes back on every open');
  sim.run('setupTriggers');
  ok(!sim.triggers.some(t => t.fn === 'outreachOnOpen'), 'known: CRM "Set Up Report Triggers" removes the menu trigger (README says to run setupOutreach again)');
  sim.run('setupOutreach');
  ok(sim.triggers.some(t => t.fn === 'outreachOnOpen') && sim.triggers.some(t => t.fn === 'sendDailyReport'), '...and setupOutreach puts it back without touching your report triggers');
}

// 2. Contacts: IDs, dates, link to the form
{
  const { sim, L } = world();
  sim.run('outreachDialogData');
  sim.run('refreshTodayMenu');
  const c = sim.rows('Contacts').slice(1);
  ok(c.map(r => r[0]).join(',') === 'CON-0001,CON-0002,CON-0003,CON-0004,CON-0005,CON-0006', 'new contacts get Contact IDs CON-0001...');
  ok(c.every(r => r[1] instanceof Date), 'and an Added On date');
  ok(c[3][11] === L.eva, 'a contact who filled in the form gets their Client Number (' + c[3][11] + ')');
  sim.sheet('Contacts').appendRow(['', '', 'Later Person', 'later@example.com', '', '', '', '', 'School friends', 'Yes', '', '', '', '']);
  sim.run('refreshTodayMenu');
  ok(sim.rows('Contacts')[7][0] === 'CON-0007' && sim.rows('Contacts')[1][0] === 'CON-0001', 'adding someone later keeps the old IDs and gives the next one');
  sim.sheet('Contacts').appendRow(['', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  sim.run('refreshTodayMenu');
  ok(sim.rows('Contacts').length === 8, 'an empty row is left alone');
}

// 3. Who gets it
{
  const { sim, L } = world();
  const c = sim.run('outreachCount', allSel(sim));
  // leads: jane, omar, eva, past (dup jane, lost and no-consent left out); contacts: peter, grace, fair (eva twice, notasked, bad email out)
  ok(c.ready === 7 && c.leads === 4 && c.contacts === 3, 'counts 7 people: 4 leads + 3 contacts (' + JSON.stringify(c) + ')');
  ok(c.skipped.noConsent === 1 && c.skipped.notOk === 1 && c.skipped.badEmail === 1 && c.skipped.duplicate === 2, 'and says who was left out and why');
  ok(sim.run('outreachCount', allSel(sim, { contacts: false })).ready === 4, 'leads only: 4');
  ok(sim.run('outreachCount', allSel(sim, { leads: false })).ready === 4, 'contacts only: 4 (Eva counts as a contact now)');
  ok(sim.run('outreachCount', allSel(sim, { leads: false, groups: ['School friends'] })).ready === 2, 'one group only: the 2 school friends with OK = Yes');
  ok(sim.run('outreachCount', allSel(sim, { contacts: false, statuses: ['New'] })).ready === 2, 'status New only: Jane and Omar');
  ok(sim.run('outreachCount', allSel(sim, { contacts: false, statuses: ['Lost'] })).ready === 1, 'you can still choose Lost on purpose');
  ok(sim.run('outreachCount', allSel(sim, { contacts: false, stages: ['Post-Service & Retention'] })).ready === 1, 'by stage: only the past client');
  ok(sim.run('outreachCount', allSel(sim, { leads: false, contacts: false })).ready === 0, 'nobody chosen: 0');
  // Unsubscribes, from the new tab and from your old Marketing tab
  sim.sheet('Do Not Email').appendRow(['peter@example.com', new Date(), 'test']);
  sim.run('refreshMarketingList', false);
  const mk = sim.sheet('Marketing');
  mk.data.forEach(r => { if (r && r[2] === 'past@example.com') r[4] = 'Yes'; });
  const c2 = sim.run('outreachCount', allSel(sim));
  ok(c2.ready === 5 && c2.skipped.unsubscribed === 2, 'Do Not Email and old Marketing "Unsubscribed = Yes" are both respected');
}

// 4. The email itself
{
  const { sim } = world();
  const p = sim.run('outreachPreview', allSel(sim));
  ok(p.subject === 'News from EFIC for Jane', 'subject is personal: "' + p.subject + '"');
  ok(/Hi Jane,/.test(p.html) && p.sampleName === 'Jane Doe', 'message is personal ({{FirstName}})');
  ok(/EFIC Consultancy/.test(p.html) && /background:#14213D/.test(p.html), 'uses your branded header and footer (wrapEmail)');
  ok(/<ul[^>]*><li[^>]*>Machines from Europe<\/li><li[^>]*>Inspections before shipping<\/li><\/ul>/.test(p.html), 'lines starting with "- " become a bullet list');
  ok(/<a href="https:\/\/eficc\.blogspot\.com\/p\/services\.html"[^>]*>https:\/\/eficc\.blogspot\.com\/p\/services\.html<\/a>\./.test(p.html), 'links become clickable (the full stop after a link stays outside it)');
  ok(/href="https:\/\/eficc\.blogspot\.com\/p\/client-interest-form\.html"[^>]*>Tell us your plans<\/a>/.test(p.html), 'optional gold button');
  ok(/mailto:owner@example\.com\?subject=Unsubscribe%20EFIC%20emails/.test(p.html) && /Prefer not to get these emails\?/.test(p.html), 'every email has an Unsubscribe link');
  const bad = sim.run('outreachPreview', allSel(sim, { body: '<script>alert(1)</script> & <b>x</b>', btnUrl: 'javascript:alert(1)' }));
  ok(!/<script>alert/.test(bad.html) && /&lt;script&gt;/.test(bad.html) && !/javascript:/.test(bad.html), 'typed HTML is shown as text, and a bad button link is dropped');
  const d = JSON.parse(sim.props.get('outreachDraft'));
  ok(d.subject === 'News from EFIC for {{FirstName}}' && d.groups.length === 3, 'your draft is saved, so it is there next time');
  ok(sim.run('outreachDialogData').draft.campaign === 'Newsletter December 2026', 'and comes back when the window opens again');
  ok(sim.run('outreachDialogData').suggested === 'Newsletter December 2026', 'suggested campaign name for a new email: Newsletter December 2026');
}

// 5. Test send
{
  const { sim } = world();
  const r = sim.run('outreachSendTest', allSel(sim));
  ok(r.ok && sim.mails.length === 1 && sim.mails[0].to === 'owner@example.com' && /^\[TEST\] News from EFIC for Jane/.test(sim.mails[0].subject), 'test goes only to you, marked [TEST]');
  ok(/Unsubscribe/.test(sim.mails[0].body) && /Here is what is new/.test(sim.mails[0].body), 'with a plain-text copy for old mail apps');
  ok(sim.run('outreachCount', allSel(sim)).ready === 7, 'a test does not count as sent');
  ok(!sim.run('outreachSendTest', allSel(sim, { subject: '' })).ok, 'no test without a subject');
}

// 6. Sending, daily limit, carrying on tomorrow, no doubles
{
  const { sim } = world();
  sim.ctx.__quota = 14;                       // 14 left today, 10 kept for the form -> 4 now
  let r = sim.run('outreachSend', allSel(sim));
  ok(r.ok && r.sent === 4 && r.left === 3 && /daily limit/.test(r.msg) && /tomorrow/.test(r.msg), 'sends 4 and keeps 10 for new form enquiries: "' + r.msg + '"');
  ok(sim.mails.length === 4 && sim.mails.every(m => m.via === 'GmailApp' && m.opts.htmlBody && m.opts.name === 'EFIC Consultancy'), 'sent from your Gmail with your name, as HTML');
  const to = sim.mails.map(m => m.to);
  ok(new Set(to).size === 4, 'nobody gets two copies');
  ok(sim.rows('Email Log').slice(1).filter(x => x[6] === 'Sent').length === 4, 'each one is in the Email Log');
  sim.mails.length = 0; sim.ctx.__quota = 100;  // next day
  r = sim.run('outreachSend', allSel(sim));
  ok(r.sent === 3 && r.left === 0 && /Everyone you chose has this email now/.test(r.msg), 'next day, same name: sends only the other 3');
  ok(!sim.mails.some(m => to.includes(m.to)), 'and none of yesterday\'s 4 again');
  sim.mails.length = 0;
  r = sim.run('outreachSend', allSel(sim));
  ok(r.sent === 0 && sim.mails.length === 0, 'third time: sends nothing');
  const peter = sim.rows('Contacts').find(x => x[3] === 'peter@example.com');
  ok(peter[12] instanceof Date && peter[13] === 1, 'contacts get "Last Emailed" and "Emails Sent"');
  r = sim.run('outreachSend', allSel(sim, { campaign: 'Offer January 2027' }));
  ok(r.sent === 7, 'a new campaign name goes to everyone again');
  ok(sim.rows('Contacts').find(x => x[3] === 'peter@example.com')[13] === 2, 'Emails Sent goes up to 2');
  ok(sim.run('outreachCount', allSel(sim)).alreadySent === 7, 'the window shows "7 already got this campaign"');
}

// 7. Test Mode Email Override (your Settings switch)
{
  const { sim } = world();
  sim.setSetting('Test Mode Email Override', 'tester@example.com');
  const r = sim.run('outreachSend', allSel(sim));
  ok(r.testMode && r.sent === 3 && sim.mails.length === 3 && sim.mails.every(m => m.to === 'tester@example.com'), 'test mode: only 3 emails, all to your override address');
  ok(/TEST MODE/.test(r.msg) && /Clear "Test Mode Email Override"/.test(r.msg), 'and says how to send for real');
  sim.setSetting('Test Mode Email Override', '');
  ok(sim.run('outreachCount', allSel(sim)).ready === 7, 'after test mode, the real people still get it');
}

// 8. Problems
{
  const { sim } = world();
  ok(/campaign name/.test(sim.run('outreachSend', allSel(sim, { campaign: '' })).msg), 'needs a campaign name');
  ok(/subject/.test(sim.run('outreachSend', allSel(sim, { subject: ' ' })).msg), 'needs a subject');
  ok(/Choose who/.test(sim.run('outreachSend', allSel(sim, { leads: false, contacts: false })).msg), 'needs people');
  ok(/https/.test(sim.run('outreachSend', allSel(sim, { btnUrl: 'eficc.blogspot.com' })).msg), 'button link must start with https://');
  sim.ctx.__lockBusy = true;
  ok(/Another batch/.test(sim.run('outreachSend', allSel(sim)).msg), 'two sends at once: the second waits');
  sim.ctx.__lockBusy = false;
  sim.ctx.__mailFail = true;
  const r = sim.run('outreachSend', allSel(sim));
  ok(r.failed === 7 && /Failed: 7/.test(r.msg) && sim.rows('Email Log').slice(1).every(x => x[6] === 'Failed' && /quota/i.test(x[7])), 'a failed email is logged with the reason, no crash');
  sim.ctx.__mailFail = false;
  ok(sim.run('outreachSend', allSel(sim)).sent === 7, 'failed ones are tried again next time');
}

// 9. Unsubscribe replies and the Do Not Email menu
{
  const { sim } = world();
  sim.inbox.push({ from: 'Peter Mwangi <PETER@example.com>' }, { from: 'owner@example.com' }, { from: 'grace@example.com' });
  sim.run('openBatchEmail');
  ok(sim.searches[0] === 'subject:"Unsubscribe EFIC emails" newer_than:365d', 'looks for Unsubscribe replies in your Gmail');
  const dne = sim.rows('Do Not Email').slice(1).map(x => x[0]);
  ok(dne.join(',') === 'peter@example.com,grace@example.com', 'adds their senders to Do Not Email (not you)');
  sim.run('openBatchEmail');
  ok(sim.rows('Do Not Email').length === 3, 'never twice');
  ok(sim.dialogs.length === 2 && sim.dialogs[0].title === 'Send Batch Email' && /Who gets it/.test(sim.dialogs[0].html.html), 'opens the Send Batch Email window');
  sim.prompts.push({ button: 'OK', text: ' Fair@Example.com ' });
  sim.run('addDoNotEmailMenu');
  ok(sim.rows('Do Not Email').slice(-1)[0][0] === 'fair@example.com' && /no more batch emails/.test(sim.alerts.slice(-1)[0]), 'menu: add an email by hand');
  sim.prompts.push({ button: 'OK', text: 'nonsense' });
  sim.run('addDoNotEmailMenu');
  ok(/does not look like an email/.test(sim.alerts.slice(-1)[0]), 'a typo is refused');
  ok(sim.run('outreachCount', allSel(sim)).ready === 4, 'unsubscribed people are left out');
  sim.ctx.__gmailFail = true;
  sim.run('openBatchEmail');
  ok(sim.dialogs.length === 3, 'if Gmail cannot be read, the window still opens');
}

// 10. Today tab
{
  const { sim, L } = world();
  setLead(sim, L.done, 12, new Date('2026-12-26T00:00:00+01:00'));   // a real date cell, Done: ignored
  const t = sim.run('refreshToday', true);
  ok(t.overdue === 1 && t.dueToday === 1 && t.next7 === 1, 'follow-ups: 1 overdue, 1 today, 1 in the next 7 days (' + JSON.stringify(t) + ')');
  ok(sim.rows('Today').some(r => r && r[2] === 'EFIC-OLD-1' && r[0] === '2026-06-01'), 'a date cell typed by hand shows as a date');
  ok(t.waiting === 4, 'new leads waiting: Jane, Omar, Jane Again and the old no-consent row (all still "New")');
  const rows = sim.rows('Today');
  const txt = rows.map(r => (r || []).join(' | ')).join('\n');
  ok(/^Today  \|  Thursday, 24 December 2026/.test(rows[0][0]), 'title with today\'s date');
  ok(rows[3][0] === 'Overdue follow-ups' && rows[4][0] === 1 && rows[4][1] === 1, 'number row: overdue and today');
  const fIdx = rows.findIndex(r => r && r[0] === 'Follow-Up Date');
  ok(rows[fIdx + 1][0] === '2026-12-20' && rows[fIdx + 1][1] === '4 days late' && rows[fIdx + 1][3] === 'Jane Doe', 'overdue first: Jane, 4 days late');
  ok(rows[fIdx + 2][1] === 'Today' && rows[fIdx + 3][1] === 'In 5 days', 'then today, then in 5 days');
  ok(rows[fIdx + 1][6] === 'WhatsApp' && rows[fIdx + 1][7] === '+254 700 111222', 'shows how to reach them');
  ok(!/Lost Lead/.test(txt) && !/Past Client/.test(txt.split('New leads waiting')[0]), 'Lost and Done leads are left out');
  ok(/Recent batch emails/.test(txt) && /No batch emails yet/.test(txt), 'email section, empty for now');
  sim.run('outreachSend', allSel(sim));
  const t2 = sim.run('refreshToday', true);
  const rows2 = sim.rows('Today');
  ok(t2.sent30 === 7 && rows2.some(r => r && r[0] === 'Newsletter December 2026' && r[1] === 7), 'after a batch: 7 sent, listed by campaign');
  ok(rows2.filter(r => r && r[0] === 'Follow-Up Date').length === 1, 'refreshing never doubles anything');
  sim.alerts.length = 0;
  sim.run('refreshTodayMenu');
  ok(/Today tab updated/.test(sim.alerts[0]), 'menu refresh says it is done');
}

// 11. Your existing CRM still works next to it
{
  const { sim } = world();
  ok(sim.post({ action: 'config' }).success, 'website form still gets its settings');
  lead(sim, { fullName: 'After Outreach', email: 'after@example.com' });
  ok(sim.mails.some(m => m.to === 'after@example.com') , 'form enquiries still get their confirmation email');
  sim.run('refreshMarketingList', false);
  ok(sim.sheet('Marketing') !== null, 'old Marketing list still builds');
}

console.log(R.join('\n'));
const fails = R.filter(r => r.startsWith('FAIL'));
console.log('\n' + (R.length - fails.length) + '/' + R.length + ' passed');

// 12. The window in a real browser (google.script.run answered by the stand-in)
(async () => {
  const { chromium } = require('playwright');
  const { sim } = world();
  sim.run('openBatchEmail');
  const html = sim.dialogs[0].html.html;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('__gas', (fn, arg) => JSON.stringify(sim.run(fn, arg === undefined ? undefined : JSON.parse(arg))));
  const STUB = '<script>(function(){' + "function runner(ok, bad) {       return new Proxy({}, { get: (t, k) => {         if (k === 'withSuccessHandler') return f => runner(f, bad);         if (k === 'withFailureHandler') return f => runner(ok, f);         return arg => window.__gas(k, arg === undefined ? undefined : JSON.stringify(arg)).then(r => ok && ok(JSON.parse(r)), e => bad && bad(e));       } });     }     window.google = { script: { run: runner(), host: { close: () => { window.__closed = true; } } } };" + '})();</script>';
  await p.setContent(html.replace('<script>', STUB + '<script>'));
  await p.waitForFunction(() => /people will get this email/.test(document.getElementById('count').textContent));
  const C = []; const chk = (c, m) => C.push((c ? 'PASS ' : 'FAIL ') + m);
  chk(/^Hi \{\{FirstName\}\},/.test(await p.inputValue('#body')), 'window: message starts with "Hi {{FirstName}},"');
  chk((await p.inputValue('#campaign')) === 'Newsletter December 2026', 'window: suggested campaign name');
  chk(await p.locator('#statuses input[value="Lost"]').isChecked() === false, 'window: Lost is not ticked at first');
  await p.fill('#subject', 'Something new from EFIC, {{FirstName}}');
  await p.fill('#body', 'Hi {{FirstName}},\n\nWe now help Kenyan businesses buy checked machines from Europe.\n\n- Coffee roasting and packing lines\n- Inspection before it ships\n- Cargo grouped to Mombasa\n\nWhat are you planning for 2027? Reply to this email or use the button.\n\nKind regards,\nMurdock');
  await p.fill('#btnText', 'Tell us your plans');
  await p.fill('#btnUrl', 'https://eficc.blogspot.com/p/client-interest-form.html');
  await p.waitForTimeout(1500);
  const pv = await p.frameLocator('#pv').locator('body').innerText();
  chk(/Hi Jane,/.test(pv) && /Coffee roasting/.test(pv) && /Unsubscribe/.test(pv), 'window: live preview shows the personal email');
  chk((await p.textContent('#pvSubject')) === 'Something new from EFIC, Jane', 'window: preview subject');
  chk(/^7 people will get this email \(4 leads, 3 contacts\)/.test(await p.textContent('#count')), 'window: count 7 (4 leads, 3 contacts)');
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'batch-email-window.png') });
  await p.click('#groups input[value="LinkedIn"]');
  await p.click('#useLeads');
  await p.waitForFunction(() => /^3 people/.test(document.getElementById('count').textContent));
  chk(true, 'window: untick leads and LinkedIn -> 3 people (2 school friends + 1 without a group)');
  await p.click('#useLeads'); await p.click('#groups input[value="LinkedIn"]');
  await p.waitForFunction(() => /^7 people/.test(document.getElementById('count').textContent));
  await p.click('#test');
  await p.waitForFunction(() => /Test sent/.test(document.getElementById('msg').textContent));
  chk(sim.mails.length === 1, 'window: Send a test -> 1 email to you');
  await p.click('#send');
  chk(/Yes, send to 7 now/.test(await p.textContent('#send')) && sim.mails.length === 1, 'window: first click only asks "Yes, send to 7 now"');
  await p.click('#send');
  await p.waitForFunction(() => /Sent: 7/.test(document.getElementById('msg').textContent));
  chk(sim.mails.length === 8, 'window: second click sends 7');
  await p.waitForFunction(() => /^0 people/.test(document.getElementById('count').textContent));
  chk(/7 already got this campaign/.test(await p.textContent('#count')), 'window: then shows 0 left, 7 already sent');
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'batch-email-sent.png') });
  // Today tab as a picture, so you can see what it shows
  sim.run('refreshToday', true);
  const rows = sim.rows('Today');
  const cell = v => String(v === undefined ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const tbl = '<html><body style="margin:0;font:13px Arial;color:#14213D"><table style="border-collapse:collapse">' + rows.map((r, i) => {
    r = r || [];
    const hdr = ['Follow-Up Date', 'Received', 'Campaign'].includes(r[0]);
    const big = i === 4, title = i === 0, sec = r.length === 1 && i > 5;
    return '<tr>' + Array.from({ length: 9 }, (_, j) => '<td style="padding:5px 8px;min-width:90px;border:1px solid #E2E2E2;white-space:nowrap;' +
      (hdr ? 'background:#14213D;color:#E7B165;font-weight:bold;' : '') + (i === 3 || i === 4 ? 'background:#F7F6F2;' : '') +
      (big ? 'font-size:22px;font-weight:bold;' : '') + (i === 3 ? 'font-size:10px;font-weight:bold;color:#4A5568;white-space:normal;' : '') +
      (title ? 'font-size:18px;font-weight:bold;' : '') + (sec ? 'font-size:14px;font-weight:bold;' : '') +
      (/late/.test(r[1]) ? 'font-weight:bold;background:#F7F6F2;' : '') + '">' + cell(r[j]) + '</td>').join('') + '</tr>';
  }).join('') + '</table></body></html>';
  await p.setViewportSize({ width: 1300, height: 640 });
  await p.setContent(tbl);
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'today-tab.png') });
  chk(errs.length === 0, 'window: no script errors ' + errs.join(';'));
  await b.close();
  console.log(C.join('\n'));
  const all = R.concat(C), f2 = all.filter(r => r.startsWith('FAIL'));
  console.log('\n' + (all.length - f2.length) + '/' + all.length + ' passed (with the browser checks)');
  process.exit(f2.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
