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
function addContact(sim, name, email, group, okToEmail, notes, lang) {
  sim.sheet('Contacts').appendRow(['', '', name, email, '+254 711 000000', '', 'Kenya', 'Nairobi', group, okToEmail, notes || '', '', '', '', lang || '']);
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
// The draft as the window sends it. subject/body/btnText/headline go into the English version.
const allSel = (sim, o) => {
  o = Object.assign({}, o || {});
  const v = { subject: 'News from EFIC for {{FirstName}}',
    body: 'Hi {{FirstName}},\n\nHere is what is new.\n\n- Machines from Europe\n- Inspections before shipping\n\nRead more: https://eficc.blogspot.com/p/services.html.',
    btnText: 'Tell us your plans', headline: '' };
  ['subject', 'body', 'btnText', 'headline'].forEach(k => { if (k in o) { v[k] = o[k]; delete o[k]; } });
  return Object.assign({ type: 'news', campaign: 'Newsletter December 2026', main: 'EN', versions: { EN: v },
    btnUrl: 'https://eficc.blogspot.com/p/client-interest-form.html', videoUrl: '', imageUrl: '', startAt: '',
    leads: true, contacts: true, stages: stagesAll(sim), statuses: statusesAll(sim).filter(s => s !== 'Lost'),
    groups: ['School friends', 'LinkedIn', '(no group)'] }, o);
};
const store = (sim, key) => { const r = sim.rows('_Outreach').find(x => x && x[0] === key); return r && r.slice(1).join('') ? JSON.parse(r.slice(1).join('')) : null; };
const contTriggers = sim => sim.triggers.filter(t => t.fn === 'outreachContinue').length;

// 1. Set-up: tabs, menu, trigger, nothing in Code.gs changed
{
  const { sim } = world();
  const names = sim.ss.getSheets().map(s => s.getName());
  ok(['Contacts', 'Email Log', 'Do Not Email', 'Today'].every(n => names.includes(n)), 'set-up adds the Contacts, Email Log, Do Not Email and Today tabs');
  ok(names[0] === 'Today', 'Today is the first tab');
  ok(['Submissions', 'Settings', 'Recipients', 'Marketing'].every(n => names.includes(n) || n === 'Marketing'), 'your own tabs are still there');
  ok(sim.rows('Contacts')[0].join('|') === 'Contact ID|Added On|Full Name|Email|Phone|Company|Country|City|Group|OK to Email (Yes/No)|Notes / Interests|Client Number|Last Emailed|Emails Sent|Language', 'Contacts tab has 15 clear columns (Language last)');
  ok(sim.triggers.filter(t => t.fn === 'outreachOnOpen').length === 1, 'one open trigger for the EFIC Outreach menu');
  sim.run('setupOutreach');
  ok(sim.triggers.filter(t => t.fn === 'outreachOnOpen').length === 1, 'running set-up again adds no second trigger');
  const m = sim.menus.find(x => x.name === 'EFIC Outreach');
  ok(m && m.items.map(i => i[1]).join(',') === 'openAddContact,openBatchEmail,outreachJobMenu,refreshTodayMenu,addDoNotEmailMenu,setupOutreach', 'EFIC Outreach menu has 6 items (new: Add a Contact, Batch Email Status)');
  ok(m.items.every(i => typeof sim.ctx[i[1]] === 'function'), 'every menu item points to a real function');
  ok(/EFIC Outreach is ready/.test(sim.alerts.join('\n')), 'set-up says it is ready');
  sim.run('onOpen');
  const crm = sim.menus.find(x => x.name === 'CRM Setup');
  ok(crm && crm.items.length === 15, 'your CRM Setup menu (Code.gs onOpen) still works unchanged');
  sim.menus.length = 0;
  sim.run('outreachOnOpen', {});
  ok(sim.menus.some(x => x.name === 'EFIC Outreach'), 'menu comes back on every open');
  sim.run('setupTriggers');
  if (/original/.test(CODE[0])) ok(!sim.triggers.some(t => t.fn === 'outreachOnOpen'), 'known with your current Code.gs: "Set Up Report Triggers" removes the menu trigger (fixed in the new Code.gs)');
  else ok(sim.triggers.some(t => t.fn === 'outreachOnOpen') && sim.triggers.filter(t => t.fn === 'sendDailyReport').length === 1, 'new Code.gs: "Set Up Report Triggers" keeps the EFIC Outreach menu trigger, and has 1 daily report trigger');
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
  sim.sheet('Contacts').appendRow(['', '', 'Later Person', 'later@example.com', '', '', '', '', 'School friends', 'Yes', '', '', '', '', '']);
  sim.run('refreshTodayMenu');
  ok(sim.rows('Contacts')[7][0] === 'CON-0007' && sim.rows('Contacts')[1][0] === 'CON-0001', 'adding someone later keeps the old IDs and gives the next one');
  sim.sheet('Contacts').appendRow(['', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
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
  const d = store(sim, 'draft');
  ok(d.versions.EN.subject === 'News from EFIC for {{FirstName}}' && d.groups.length === 3, 'your draft is saved (hidden _Outreach tab), so it is there next time');
  ok(sim.sheet('_Outreach').hidden === true, 'the _Outreach tab is hidden');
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
  ok(r.ok && r.sent === 4 && r.left === 3 && /daily limit/.test(r.msg) && /carries on by itself/.test(r.msg), 'sends 4 and keeps 10 for new form enquiries: "' + r.msg + '"');
  const batch = sim.mails.filter(m => m.to !== 'owner@example.com');
  ok(batch.length === 4 && batch.every(m => m.via === 'GmailApp' && m.opts.htmlBody && m.opts.name === 'EFIC Consultancy'), 'sent from your Gmail with your name, as HTML');
  const to = batch.map(m => m.to);
  ok(new Set(to).size === 4, 'nobody gets two copies');
  ok(sim.rows('Email Log').slice(1).filter(x => x[6] === 'Sent').length === 4, 'each one is in the Email Log');
  sim.mails.length = 0; sim.ctx.__quota = 100;  // next day
  r = sim.run('outreachSend', allSel(sim));
  ok(r.sent === 3 && r.left === 0 && /Everyone you chose has this email now/.test(r.msg), 'next day, same name: sends only the other 3');
  ok(!sim.mails.some(m => to.includes(m.to)), 'and none of yesterday\'s 4 again');
  ok(contTriggers(sim) === 0 && store(sim, 'job') === null, 'finished by hand: the waiting batch and its hourly check are cleared');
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
  ok(/main language \(Français\)/.test(sim.run('outreachSend', allSel(sim, { main: 'FR' })).msg), 'needs a version in the main language');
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
  ok(/must start with https/.test(sim.run('outreachSend', allSel(sim, { campaign: 'V', type: 'video', videoUrl: '' })).msg), 'a video email needs the video link');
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
  ok(!rows2.some(r => r && r[0] === '_Outreach'), 'the hidden _Outreach tab is not counted anywhere');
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


// 12. Languages: each person gets their own
{
  const { sim, L } = world();
  L.fr = lead(sim, { fullName: 'Amélie Dubois', email: 'amelie@example.com', language: 'FR', country: 'Senegal' });
  L.ar = lead(sim, { fullName: 'Karim Haddad', email: 'karim@example.com', language: 'AR', country: 'Morocco' });
  addContact(sim, 'Juma Hamisi', 'juma@example.com', 'School friends', 'Yes', '', 'Kiswahili');
  addContact(sim, 'Marco Rossi', 'marco@example.com', 'School friends', 'Yes', '', 'italian');
  ok(['EN', 'en', 'English'].every(x => sim.ctx.outLangCode_(x) === 'EN') && sim.ctx.outLangCode_('Français') === 'FR' && sim.ctx.outLangCode_('french') === 'FR' &&
    sim.ctx.outLangCode_('sw') === 'SW' && sim.ctx.outLangCode_('Kiswahili') === 'SW' && sim.ctx.outLangCode_('Klingon') === '', 'the Language column understands codes and names (fr, French, Français, Kiswahili ...)');
  let c = sim.run('outreachCount', allSel(sim));
  ok(c.ready === 11 && c.byLang.EN === 11, 'with only English written, all 11 get English (' + JSON.stringify(c.byLang) + ')');
  ok(c.fallback.FR === 1 && c.fallback.AR === 1 && c.fallback.SW === 1 && c.fallback.IT === 1, 'and the window says who has no version in their language yet');
  const tr = sim.run('outreachTranslate', allSel(sim), 'EN', 'FR');
  ok(tr.ok && /^\[fr\] News from EFIC for \{\{FirstName\}\}$/.test(tr.subject) && /\{\{FirstName\}\}/.test(tr.body), 'Translate from main: Google translates it and your tokens stay as they are');
  ok(sim.translations.every(t => !/\{\{/.test(t.text)), 'tokens are hidden from Google Translate, so it cannot change them');
  const fr = { subject: 'Nouvelles d\'EFIC pour {{FirstName}}', body: 'Bonjour {{FirstName}},\n\nVoici les nouveautés.', btnText: 'Parlez-nous de vos projets' };
  const ar = { subject: 'أخبار EFIC', body: 'مرحبا {{FirstName}}', btnText: '' };
  const sel = Object.assign(allSel(sim), {}); sel.versions.FR = fr; sel.versions.AR = ar;
  c = sim.run('outreachCount', sel);
  ok(c.byLang.EN === 9 && c.byLang.FR === 1 && c.byLang.AR === 1 && !c.fallback.FR && c.fallback.SW === 1, 'with French and Arabic written: 9 EN, 1 FR, 1 AR');
  const pf = sim.run('outreachPreview', sel, 'FR');
  ok(pf.subject === "Nouvelles d'EFIC pour Amélie" && pf.sampleName === 'Amélie Dubois', 'French preview uses a French-speaking lead: "' + pf.subject + '"');
  ok(/Se désabonner/.test(pf.html) && /Vous recevez cet e-mail/.test(pf.html) && !/Prefer not to get/.test(pf.html), 'the unsubscribe footer is in French too');
  const pa = sim.run('outreachPreview', sel, 'AR');
  ok(/dir="rtl"/.test(pa.html) && /text-align:right/.test(pa.html) && /إلغاء الاشتراك/.test(pa.html), 'Arabic is right-to-left, with an Arabic footer');
  sim.mails.length = 0;
  const r = sim.run('outreachSend', sel);
  ok(r.sent === 11, 'sends 11');
  const m = to => sim.mails.find(x => x.to === to);
  ok(m('amelie@example.com').subject === "Nouvelles d'EFIC pour Amélie" && m('karim@example.com').subject === 'أخبار EFIC' && m('jane@example.com').subject === 'News from EFIC for Jane', 'everyone got their own language');
  ok(/Unsubscribe/.test(m('juma@example.com').opts.htmlBody), 'Swahili speaker without a Swahili version gets English, in full');
  ok(sim.rows('Email Log').slice(1).find(x => x[2] === 'amelie@example.com')[7] === 'FR', 'the Email Log notes the language');
  // A language without ready-made footer words: Google translates them once, then they are remembered
  const it = allSel(sim, { campaign: 'IT' }); it.versions.IT = { subject: 'Notizie', body: 'Ciao {{FirstName}}', btnText: '' };
  const n0 = sim.translations.length;
  const pi = sim.run('outreachPreview', it, 'IT');
  ok(/\[it\] Unsubscribe/.test(pi.html), 'other languages (Italian here) get their footer words from Google Translate');
  sim.run('outreachPreview', it, 'IT');
  ok(sim.translations.length - n0 === 11, '...only once, then from memory');
  sim.ctx.__translateFail = true;
  ok(!sim.run('outreachTranslate', allSel(sim), 'EN', 'DE').ok, 'if Google Translate does not answer, it says so (no crash)');
}

// 12b. Your website form is public: a visitor can never use Outreach
{
  const { sim } = world();
  const A = allSel(sim);
  sim.ctx.__activeUser = '';                       // a website visitor (not signed in to your Sheet)
  const fns = [['outreachDialogData'], ['outreachCount', A], ['outreachPreview', A, 'EN'], ['outreachTranslate', A, 'EN', 'FR'],
    ['outreachSendTest', A], ['outreachSend', A], ['outreachStop'], ['refreshToday', true], ['openBatchEmail'], ['addDoNotEmailMenu'], ['setupOutreach'], ['openAddContact'], ['outreachAddData'], ['outreachAddContact', { name: 'Spam', email: 'spam@example.com', ok: 'Yes' }]];
  const refused = fns.filter(f => { try { sim.run(f[0], ...f.slice(1)); return false; } catch (e) { return /only be used from the Sheet/.test(e.message); } });
  ok(refused.length === fns.length && sim.mails.length === 0, 'a website visitor cannot read leads, preview or send anything (' + refused.length + '/' + fns.length + ' refused)');
  sim.ctx.__activeUser = 'stranger@gmail.com';
  ok((() => { try { sim.run('outreachDialogData'); return false; } catch (e) { return true; } })(), 'a stranger signed in to Google is refused too');
  sim.ctx.__activeUser = 'assistant@example.com'; sim.ctx.__editors = ['owner@example.com', 'assistant@example.com'];
  ok(sim.run('outreachCount', A).ready === 7, 'an editor of your Sheet can use it');
  sim.ctx.__activeUser = '';
  const anyTrig = sim.triggers.find(t => t.getUniqueId);
  sim.run('outreachOnOpen', {}); sim.run('outreachContinue', { triggerUid: anyTrig.getUniqueId() });
  ok(true, 'the open and hourly triggers still run (Google\'s timer names its trigger)');
  ok((() => { try { sim.run('outreachContinue'); return false; } catch (e) { return /only be used from the Sheet/.test(e.message); } })(), 'a visitor cannot push on a waiting batch');
}

// 13. Tokens: any column of the person's row
{
  const { sim, L } = world();
  setLead(sim, L.jane, 5, 'Jane Coffee Ltd');
  setLead(sim, L.jane, 12, new Date('2027-01-15T10:00:00+01:00'));
  const sh = sim.sheet('Contacts');
  sh.getRange(1, 16).setValue('Favourite Product');                         // a column you add yourself
  sh.data.forEach((row, i) => { if (row && row[3] === 'peter@example.com') row[15] = 'Coffee roaster'; });
  const body = 'Hi {{FirstName}} from {{country}}. Company: {{Company}}. Follow-up: {{Follow-Up Date}}. Interest: {{Notes / Interests}}. Product: {{Favourite Product}}. Size: {{Shoe Size}}. From {{OrgName}}.';
  const sel = allSel(sim, { body });
  const jane = sim.run('outreachPreview', Object.assign({}, sel, { contacts: false }), 'EN');
  ok(/from Kenya\. Company: Jane Coffee Ltd\. Follow-up: 15 Jan 2027\./.test(jane.html), 'lead columns work, any spelling ({{country}}), and dates read nicely');
  ok(/Size: \. From EFIC Consultancy\./.test(jane.html), 'a token with no column stays empty; {{OrgName}} is your brand name');
  const c = sim.run('outreachCount', sel);
  ok(c.unknownTokens.length === 1 && c.unknownTokens[0] === 'Shoe Size', 'the window warns about unknown tokens: ' + JSON.stringify(c.unknownTokens));
  sim.mails.length = 0;
  sim.run('outreachSend', Object.assign({}, sel, { leads: false, groups: ['School friends'] }));
  const peter = sim.mails.find(x => x.to === 'peter@example.com');
  ok(/Interest: Coffee processing\. Product: Coffee roaster\./.test(peter.opts.htmlBody), 'contact columns work too, also one you added yourself ({{Favourite Product}})');
  ok(/Interest: \. Product: \./.test(sim.mails.find(x => x.to === 'grace@example.com').opts.htmlBody), 'an empty cell gives an empty token');
  const d = sim.run('outreachDialogData');
  ok(d.tokens.contact.includes('Favourite Product') && d.tokens.lead.includes('Company') && d.tokens.invoice.includes('Amount'), 'the window lists every token you can use');
  const evil = sim.run('outreachPreview', allSel(sim, { body: 'X {{Company}} X', contacts: false }), 'EN');
  setLead(sim, L.jane, 5, '<img src=x onerror=alert(1)>');
  const evil2 = sim.run('outreachPreview', allSel(sim, { body: 'X {{Company}} X', contacts: false }), 'EN');
  ok(!/<img src=x/.test(evil2.html) && /&lt;img src=x/.test(evil2.html), 'what someone typed into the form is shown as text, never as code');
}

// 14. Payment reminders
{
  const { sim, L } = world();
  const inv = sim.sheet('Invoice Log') || (sim.run('getOrCreateInvoiceLogSheet'), sim.sheet('Invoice Log'));
  inv.appendRow(['INV-2026-001', L.jane, 'Jane Doe', 1250, 'EUR', new Date('2026-12-01T10:00:00+01:00'), 'Active']);
  inv.appendRow(['INV-2026-002', L.omar, 'Omar Ali', 300, 'USD', new Date('2026-11-01T10:00:00+01:00'), 'Voided']);
  inv.appendRow(['INV-2026-003', L.eva, 'Eva Karaya', 80, 'KES', new Date('2026-12-20T10:00:00+01:00'), 'Paid']);
  inv.appendRow(['INV-2026-004', 'EFIC-OLD-1', 'No Consent', 99.5, 'EUR', new Date('2026-12-10T10:00:00+01:00'), 'Active']);
  const sel = allSel(sim, { type: 'payment', campaign: 'Payment reminder December', subject: 'Reminder: invoice {{Invoice Number}}',
    body: 'Dear {{FirstName}},\n\nInvoice {{Invoice Number}} for {{Currency}} {{Amount}} from {{Date Issued}} is still open ({{Days Since Invoice}} days).', btnText: '' });
  sel.statuses = statusesAll(sim);
  const c = sim.run('outreachCount', sel);
  ok(c.ready === 2 && c.contacts === 0, 'goes only to leads with an Active invoice: Jane and the old row (' + JSON.stringify(c) + ')');
  ok(c.skipped.noInvoice >= 3, 'Voided and Paid invoices get no reminder');
  sim.mails.length = 0;
  const r = sim.run('outreachSend', sel);
  const jm = sim.mails.find(x => x.to === 'jane@example.com');
  ok(r.sent === 2 && jm.subject === 'Reminder: invoice INV-2026-001', 'reminder sent: "' + jm.subject + '"');
  ok(/EUR 1,250\.00 from 01 Dec 2026 is still open \(23 days\)/.test(jm.opts.htmlBody), 'invoice tokens filled in: EUR 1,250.00, 01 Dec 2026, 23 days');
  ok(/Payment reminder/.test(jm.opts.htmlBody) && />INV-2026-001</.test(jm.opts.htmlBody) && /Days open/.test(jm.opts.htmlBody), 'with a reminder banner and an invoice box');
  ok(!/Unsubscribe/.test(jm.opts.htmlBody) && !/#C0392B|#E74C3C|red/i.test(jm.opts.htmlBody.replace(/Reminder|reminder/g, '')), 'no unsubscribe line and no red (a bill is not advertising)');
  ok(sim.mails.some(x => x.to === 'noconsent@example.com'), 'a client without newsletter consent still gets their payment reminder');
  const boxSel = JSON.parse(JSON.stringify(sel)); boxSel.versions.EN.body = 'Dear {{FirstName}},\n\nStill open:\n\n{{Invoice Box}}\n\nKind regards';
  const bx = sim.run('outreachPreview', boxSel, 'EN').html;
  ok(bx.indexOf('<table') > bx.indexOf('Still open') && bx.indexOf('<table') < bx.indexOf('Kind regards') && !/QQINVOICEBOX/.test(bx), '{{Invoice Box}} puts the invoice box exactly where you write it');
  ok(/Invoice: INV-2026-001\nAmount: EUR 1,250\.00/.test(sim.ctx.outPlainText_(sim.ctx.outCleanDraft_(boxSel), { name: 'Jane', tokens: { invoicenumber: 'INV-2026-001', amount: '1,250.00', currency: 'EUR', dateissued: '01 Dec 2026' } }, sim.ctx.getEmailBranding())), '...also in the plain-text copy');
}

// 15. Video emails
{
  const { sim } = world();
  const sel = allSel(sim, { type: 'video', campaign: 'Video January', btnText: '', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', btnUrl: '' });
  const p = sim.run('outreachPreview', sel, 'EN');
  ok(/<img src="https:\/\/img\.youtube\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg"/.test(p.html), 'YouTube link: its picture shows by itself');
  ok(/<a href="https:\/\/youtu\.be\/dQw4w9WgXcQ"[^>]*>\u25B6 Watch the video<\/a>/.test(p.html), 'and a "Watch the video" button');
  ok(sim.ctx.outYouTubeId_('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10') === 'dQw4w9WgXcQ' && sim.ctx.outYouTubeId_('https://www.youtube.com/shorts/dQw4w9WgXcQ') === 'dQw4w9WgXcQ', 'works with every kind of YouTube link');
  const v2 = sim.run('outreachPreview', Object.assign({}, sel, { videoUrl: 'https://vimeo.com/123', imageUrl: 'https://example.com/thumb.jpg' }), 'EN');
  ok(/src="https:\/\/example\.com\/thumb\.jpg"/.test(v2.html) && /href="https:\/\/vimeo\.com\/123"/.test(v2.html), 'other video sites: your own picture link');
  const fr = Object.assign({}, sel); fr.versions = Object.assign({}, sel.versions, { FR: { subject: 'Vidéo', body: 'Bonjour', btnText: '' } });
  ok(/Regarder la vidéo/.test(sim.run('outreachPreview', fr, 'FR').html), 'the Watch button speaks French too');
  const n = sim.run('outreachPreview', allSel(sim, { imageUrl: 'https://example.com/banner.jpg' }), 'EN');
  ok(/<img src="https:\/\/example\.com\/banner\.jpg"/.test(n.html), 'news emails can have a picture at the top');
  ok(/<h2[^>]*>Big news, Jane<\/h2>/.test(sim.run('outreachPreview', allSel(sim, { headline: 'Big news, {{FirstName}}' }), 'EN').html), 'optional headline, with tokens');
}

// 15b. Dashboard charts inside an email
{
  const { sim } = world();
  let c0 = sim.run('outreachCount', allSel(sim, { body: 'Hi {{FirstName}}\n\n{{Chart: Pipeline}}' }));
  ok(c0.unknownTokens.join() === 'Chart: Pipeline', 'no Dashboard yet: the window warns that {{Chart: Pipeline}} has no chart');
  sim.alerts.length = 0; sim.run('setupDashboard');
  ok(sim.run('outreachDialogData').tokens.charts.length === 9 && sim.run('outreachDialogData').tokens.charts.includes('Chart: Pipeline'), 'with a Dashboard, the window lists 9 chart tokens');
  const sel = allSel(sim, { body: 'Hi {{FirstName}},\n\nHere is where our clients are:\n\n{{Chart: Countries}}\n\nAnd what they ask for:\n\n{{chart: services}}\n\n{{Chart: Profit}}\n\nKind regards' });
  const c = sim.run('outreachCount', sel);
  ok(c.unknownTokens.join() === 'Chart: Profit', 'known charts are fine, any spelling; an unknown one is warned about');
  const pv = sim.run('outreachPreview', sel, 'EN');
  const imgs = pv.html.match(/<img src="data:image\/png;base64,[^"]+" alt="[^"]+"/g) || [];
  ok(imgs.length === 2 && /alt="(Top 10 Countries|Leads by country \(top 10\))"/.test(imgs[0]) && /alt="(Services of Interest|Services leads asked about)"/.test(imgs[1]), 'preview shows the 2 charts as pictures, where you wrote them');
  const at = pv.html.indexOf(imgs[0]);
  ok(pv.html.indexOf('where our clients are') < at && at < pv.html.indexOf('And what they ask for'), '...in the right place in the text');
  ok(!/QQCHART|\{\{Chart/i.test(pv.html), 'no leftover token text');
  sim.mails.length = 0;
  sim.run('outreachSend', sel);
  const m = sim.mails[0];
  ok(m && m.opts.inlineImages && Object.keys(m.opts.inlineImages).join() === 'chart1,chart2' && /src="cid:chart1"/.test(m.opts.htmlBody) && /src="cid:chart2"/.test(m.opts.htmlBody), 'sent emails carry the charts inside (not as attachments to open)');
  ok(sim.mails.every(x => x.opts.inlineImages), 'every person gets the pictures');
  ok(/\[Chart: Countries\]/.test(m.body), 'the plain-text copy names the chart');
  sim.mails.length = 0;
  sim.run('outreachSendTest', sel);
  ok(sim.mails[0].opts.inlineImages && Object.keys(sim.mails[0].opts.inlineImages).length === 2, 'the test email has the charts too');
  sim.mails.length = 0;
  sim.run('outreachSend', allSel(sim, { campaign: 'No charts' }));
  ok(sim.mails.every(x => !x.opts.inlineImages), 'emails without a chart token carry no pictures');
}

// 16. Daily limit: pause, tell you, carry on by itself
{
  const { sim } = world();
  const owner = () => sim.mails.filter(x => x.to === 'owner@example.com');
  sim.ctx.__quota = 14;
  let r = sim.run('outreachSend', allSel(sim));
  ok(r.sent === 4 && r.left === 3 && r.stop === 'quota', 'Gmail limit reached after 4');
  ok(contTriggers(sim) === 1 && store(sim, 'job').campaign === 'Newsletter December 2026', 'the rest waits, with an hourly check');
  ok(owner().length === 1 && /^Batch email paused: Newsletter December 2026 \(3 still to go\)$/.test(owner()[0].subject) && /carries on by itself/.test(owner()[0].body), 'you get an email: "Batch email paused ... (3 still to go)"');
  ok(r.job && r.job.left === 3 && r.job.sent === 4, 'the window shows the running batch');
  sim.advance(3600000); sim.run('outreachContinue');
  ok(sim.mails.length === 5 && owner().length === 1, 'an hour later, limit still reached: sends nothing and does not email you again');
  ok(/carries on by itself/.test(sim.run('outreachDialogData').job.text), 'status: 4 sent, 3 still to go');
  ok(/Another batch is still going/.test(sim.run('outreachSend', allSel(sim, { campaign: 'Something else' })).msg), 'a different batch must wait until this one is finished');
  sim.run('setupTriggers');
  if (/original/.test(CODE[0])) ok(contTriggers(sim) === 0, 'known with your current Code.gs: "Set Up Report Triggers" removes the hourly check...');
  else ok(contTriggers(sim) === 1, 'new Code.gs: "Set Up Report Triggers" keeps the hourly check of a paused batch');
  sim.triggers.splice(0, sim.triggers.length, ...sim.triggers.filter(t => t.fn !== 'outreachContinue'));
  sim.run('outreachOnOpen', {});
  ok(contTriggers(sim) === 1, '...and opening the Sheet puts it back while a batch waits');
  sim.mails.length = 0; sim.ctx.__quota = 100;       // next day: Gmail allows 100 again
  sim.advance(20 * 3600000); sim.run('outreachContinue');
  const sent = sim.mails.filter(x => x.to !== 'owner@example.com');
  ok(sent.length === 3, 'next day it carries on by itself: the other 3 get it');
  ok(owner().length === 1 && owner()[0].subject === 'Batch email finished: Newsletter December 2026' && /7 sent in total/.test(owner()[0].body), 'and you get "Batch email finished" (7 sent in total)');
  ok(contTriggers(sim) === 0 && store(sim, 'job') === null, 'then the hourly check removes itself');
  sim.run('outreachContinue');
  ok(sim.mails.length === 4, 'nothing more happens after that');
  // 200 people, 100 a day
  const big = world().sim;
  for (let i = 0; i < 200; i++) addContact(big, 'Person ' + i, 'p' + i + '@example.com', 'Big list', 'Yes');
  const bigSel = allSel(big, { leads: false, groups: ['Big list'], campaign: 'Big' });
  big.ctx.__quota = 100;
  r = big.run('outreachSend', bigSel);
  ok(r.sent === 90 && r.left === 110, '200 people with 100 emails a day: day 1 sends 90 (10 kept for the form)... got ' + r.sent);
  let days = 1;
  while (big.run('outreachDialogData').job && days < 6) { big.mails.length = 0; big.ctx.__quota = 100; big.advance(86400000); big.run('outreachContinue'); days++; }
  const got = new Set(big.rows('Email Log').slice(1).filter(x => x[6] === 'Sent').map(x => x[2]));
  ok(got.size === 200 && days === 3, 'everyone has it after ' + days + ' days, nobody twice (' + got.size + ' sent)');
  // Speed: Google stops a run after 6 minutes; slow Sheet calls per email add up.
  {
    const fast = world().sim;
    for (let i = 0; i < 45; i++) addContact(fast, 'Quick ' + i, 'q' + i + '@example.com', 'Quick list', 'Yes');
    fast.ctx.__quota = 200;
    const count = {};
    ['Settings', 'Email Log', 'Contacts'].forEach(n => {
      const sh = fast.sheet(n);
      ['getDataRange', 'getRange', 'appendRow'].forEach(m => { const f = sh[m]; sh[m] = (...a) => { count[n] = (count[n] || 0) + 1; return f(...a); }; });
    });
    const rr = fast.run('outreachSend', allSel(fast, { leads: false, groups: ['Quick list'], campaign: 'Quick' }));
    ok(rr.sent === 45, '45 emails sent in one run');
    if (/original/.test(CODE[0])) ok((count.Settings || 0) > 45, 'with your current Code.gs, the Settings tab is read for every email (' + count.Settings + ' reads): the new Code.gs fixes that');
    else ok((count.Settings || 0) <= 3, 'with the new Code.gs, the Settings tab is read once per run, not for every email (' + (count.Settings || 0) + ' reads)');
    ok((count['Email Log'] || 0) <= 12, 'the Email Log is written in groups of 20 (' + count['Email Log'] + ' calls for 45 emails; was 45+)');
    ok((count.Contacts || 0) <= 12, 'Contacts "Times Emailed" read once and written in groups (' + count.Contacts + ' calls; was 90+)');
    const logged = fast.rows('Email Log').slice(1).filter(x => x[1] === 'Quick' && x[6] === 'Sent');
    ok(logged.length === 45 && new Set(logged.map(x => x[2])).size === 45, 'all 45 are in the Email Log, once each');
    const cons = fast.rows('Contacts').slice(1).filter(x => /^Quick /.test(x[2]));
    ok(cons.length === 45 && cons.every(x => Number(x[13]) === 1 && x[12]), 'every contact shows Times Emailed 1 and Last Emailed');
    // 300 contacts pasted at once get their IDs in one write, not 300
    for (let i = 0; i < 300; i++) addContact(fast, 'Pasted ' + i, 'paste' + i + '@example.com', 'Pasted', 'Yes');
    count.Contacts = 0;
    fast.run('setupOutreach');
    const pasted = fast.rows('Contacts').slice(1).filter(x => /^Pasted /.test(x[2]));
    ok(pasted.every(x => /^CON-\d{4}$/.test(x[0]) && x[1]) && new Set(pasted.map(x => x[0])).size === 300, '300 pasted contacts all get their own Contact ID and Added On date');
    ok(count.Contacts <= 15, '...in a few writes, not one per row (' + count.Contacts + ' calls)');
    fast.run('outreachSend', allSel(fast, { leads: false, groups: ['Quick list'], campaign: 'Quick 2' }));
    ok(fast.rows('Contacts').slice(1).filter(x => /^Quick /.test(x[2])).every(x => Number(x[13]) === 2), 'a second batch counts up to 2');
  }
  // Stop
  const s2 = world().sim; s2.ctx.__quota = 12;
  s2.run('outreachSend', allSel(s2));
  const st = s2.run('outreachStop');
  ok(st.ok && contTriggers(s2) === 0 && store(s2, 'job') === null && /Stopped/.test(st.msg), '"Stop the running batch" stops it');
  // Test mode never waits or carries on by itself
  const s3 = world().sim; s3.setSetting('Test Mode Email Override', 'tester@example.com'); s3.ctx.__quota = 12;
  s3.run('outreachSend', allSel(s3));
  ok(contTriggers(s3) === 0 && store(s3, 'job') === null, 'test mode never schedules anything');
}

// 17. Send later
{
  const { sim } = world();
  const r = sim.run('outreachSend', allSel(sim, { startAt: '2026-12-26T09:00' }));
  ok(r.ok && /Scheduled/.test(r.msg) && /Sat 26 Dec 2026, 09:00/.test(r.msg) && sim.mails.length === 0, 'schedule for Saturday 9:00: nothing sent yet ("' + r.msg + '")');
  ok(store(sim, 'job').startAt === Date.parse('2026-12-26T08:00:00Z'), '9:00 means 9:00 in your Settings time zone (Berlin)');
  sim.advance(3600000); sim.run('outreachContinue');
  ok(sim.mails.length === 0, 'before the time: still nothing');
  sim.advance(40 * 3600000); sim.run('outreachContinue');
  ok(sim.mails.filter(x => x.to !== 'owner@example.com').length === 7 && contTriggers(sim) === 0, 'at the time: all 7 sent, then it tidies up');
  ok(/Choose a start/.test(sim.run('outreachSend', allSel(sim, { campaign: 'X', startAt: 'tomorrow' })).msg), 'a broken date is refused');
}

// 18b. Add a Contact (a form instead of typing into the tab)
{
  const { sim, L } = world();
  sim.run('openAddContact');
  ok(sim.dialogs.slice(-1)[0].title === 'Add a Contact' && /Who are you adding\?/.test(sim.dialogs.slice(-1)[0].html.html), 'menu "Add a Contact" opens the form "Who are you adding?"');
  const d = sim.run('outreachAddData');
  ok(d.groups.join(',') === 'LinkedIn,School friends' && d.countries.includes('Kenya') && d.langs[1].code === 'FR', 'the form suggests your groups and countries, and offers the languages');
  const before = sim.rows('Contacts').length;
  let r = sim.run('outreachAddContact', { name: '  Amina Yusuf ', email: ' Amina@Example.com ', phone: '+254 722 333444', company: 'Yusuf Foods', country: 'Kenya', city: 'Mombasa',
    group: 'School friends', ok: 'Yes', notes: 'Wants a juice line', lang: 'SW' });
  const row = sim.rows('Contacts').slice(-1)[0];
  ok(r.ok && /^Added Amina Yusuf \(CON-0007\)\.$/.test(r.msg) && sim.rows('Contacts').length === before + 1, 'Save adds one row: "' + r.msg + '"');
  ok(row[0] === 'CON-0007' && row[1] instanceof Date && row[2] === 'Amina Yusuf' && row[3] === 'amina@example.com' && row[4] === '+254 722 333444' &&
    row[5] === 'Yusuf Foods' && row[6] === 'Kenya' && row[7] === 'Mombasa' && row[8] === 'School friends' && row[9] === 'Yes' && row[10] === 'Wants a juice line' && row[14] === 'SW',
    'every answer lands in the right column (ID, date, name, email, phone with +, company, country, city, group, OK, notes, language)');
  ok(sim.run('outreachCount', allSel(sim, { leads: false, groups: ['School friends'] })).ready === 3, 'she is in the next batch email to School friends');
  r = sim.run('outreachAddContact', { name: 'Amina Again', email: 'AMINA@example.com', ok: 'Yes' });
  ok(!r.ok && r.field === 'email' && /already on the Contacts tab: Amina Yusuf \(CON-0007, row 8\)/.test(r.msg), 'the same email twice is refused: "' + r.msg + '"');
  ok(!sim.run('outreachAddContact', { name: '', email: 'x@example.com', ok: 'Yes' }).ok, 'a name is needed');
  ok(sim.run('outreachAddContact', { name: 'No Contact', ok: 'Yes' }).field === 'email', 'an email or a phone is needed');
  ok(/does not look right/.test(sim.run('outreachAddContact', { name: 'Typo', email: 'typo@example', ok: 'Yes' }).msg), 'a typo in the email is refused');
  ok(sim.run('outreachAddContact', { name: 'Undecided', email: 'u@example.com' }).field === 'ok', 'Yes or No must be chosen');
  r = sim.run('outreachAddContact', { name: 'Phone Only', phone: '0711 222333', ok: 'No', group: 'Market' });
  ok(r.ok && /OK to Email" is No/.test(r.msg) && sim.rows('Contacts').slice(-1)[0][4] === '0711 222333', 'phone only and "Not yet" is fine (the 0 stays), and it says they get no batch emails yet');
  r = sim.run('outreachAddContact', { name: 'Eva Karaya', email: 'eva.k@example.com', ok: 'Yes' });
  sim.sheet('Contacts').data.slice(-1)[0][3] = 'eva@example.com';
  r = sim.run('outreachAddContact', { name: 'Omar Ali', email: 'omar@example.com', ok: 'Yes' });
  ok(r.ok && r.msg.indexOf('They also filled in your form: ' + L.omar) !== -1, 'someone who already filled in your form is linked to their Client Number');
  sim.sheet('Do Not Email').appendRow(['blocked@example.com', new Date(), 'test']);
  ok(/Do Not Email list/.test(sim.run('outreachAddContact', { name: 'Blocked', email: 'blocked@example.com', ok: 'Yes' }).msg), 'it warns if the email unsubscribed before');
  r = sim.run('outreachAddContact', { name: '=HYPERLINK("http://evil")', email: 'f@example.com', ok: 'Yes', notes: '@import', group: '+1' });
  const fr = sim.rows('Contacts').slice(-1)[0];
  ok(r.ok && fr[2] === '=HYPERLINK("http://evil")' && fr[10] === '@import' && fr[8] === '+1' && /^Added =HYPERLINK/.test(r.msg), 'text that looks like a formula is saved as plain text (the Sheet shows it, never runs it)');
  // Someone typed into a row further down by hand: the form never writes over them
  sim.sheet('Contacts').appendRow(['', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  sim.sheet('Contacts').appendRow(['', '', 'Typed By Hand', 'hand@example.com', '', '', '', '', '', 'Yes', '', '', '', '', '']);
  const n = sim.rows('Contacts').length;
  sim.run('outreachAddContact', { name: 'After Hand', email: 'after@example.com', ok: 'Yes' });
  ok(sim.rows('Contacts').length === n + 1 && sim.rows('Contacts').slice(-2)[0][2] === 'Typed By Hand' && sim.rows('Contacts').slice(-1)[0][2] === 'After Hand', 'it adds below the last person, never over someone');
  sim.ctx.__lockBusy = true;
  ok(/busy/.test(sim.run('outreachAddContact', { name: 'Busy', email: 'busy@example.com', ok: 'Yes' }).msg), 'if the Sheet is busy, it says so');
}

// 18. Upgrading from the first Outreach.gs
{
  const { sim } = world();
  sim.sheet('Contacts').data[0][14] = '';                       // old 14-column Contacts tab
  sim.props.set('outreachDraft', JSON.stringify({ campaign: 'Old draft', subject: 'Old subject', body: 'Old body', leads: true, contacts: true, stages: [], statuses: [], groups: [] }));
  sim.sheet('Contacts').data[1][14] = undefined;
  sim.run('setupOutreach');
  ok(sim.rows('Contacts')[0][14] === 'Language' && sim.rows('Contacts')[1][2] === 'Peter Mwangi', 'the Language column is added at the end; your contacts stay where they are');
  const d = sim.run('outreachDialogData').draft;
  ok(d.campaign === 'Old draft' && d.versions.EN.subject === 'Old subject', 'your draft from the first version comes back as the English version');
}

console.log(R.join('\n'));
const fails = R.filter(r => r.startsWith('FAIL'));
console.log('\n' + (R.length - fails.length) + '/' + R.length + ' passed');

// 19. The window in a real browser (google.script.run answered by the stand-in)
(async () => {
  const { chromium } = require('playwright');
  const { sim, L } = world();
  L.fr = lead(sim, { fullName: 'Amélie Dubois', email: 'amelie@example.com', language: 'FR', country: 'Senegal' });
  sim.mails.length = 0;
  sim.run('openBatchEmail');
  const html = sim.dialogs[0].html.html;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('__gas', (fn, args) => JSON.stringify(sim.run(fn, ...JSON.parse(args))));
  const STUB = '<script>(function(){' + "function runner(ok, bad) { return new Proxy({}, { get: (t, k) => { if (k === 'withSuccessHandler') return f => runner(f, bad); if (k === 'withFailureHandler') return f => runner(ok, f); return (...a) => window.__gas(k, JSON.stringify(a.filter(x => x !== undefined))).then(r => ok && ok(r === undefined ? undefined : JSON.parse(r)), e => bad && bad(e)); } }); } window.google = { script: { run: runner(), host: { close: () => { window.__closed = true; } } } };" + '})();</script>';
  await p.setContent(html.replace('<script>', STUB + '<script>'));
  await p.waitForFunction(() => /people will get this email/.test(document.getElementById('count').textContent));
  const C = []; const chk = (c, m) => C.push((c ? 'PASS ' : 'FAIL ') + m);
  const count = () => p.textContent('#count');
  chk(/^Hi \{\{FirstName\}\},/.test(await p.inputValue('#body')), 'window: message starts with "Hi {{FirstName}},"');
  chk((await p.inputValue('#campaign')) === 'Newsletter December 2026', 'window: suggested campaign name');
  chk(await p.locator('#statuses input[value="Lost"]').isChecked() === false, 'window: Lost is not ticked at first');
  chk((await p.locator('.lang').allTextContents()).join(',') === 'EN,FR,DE,SW,AR', 'window: language tabs EN, FR, DE, SW, AR');
  chk(await p.locator('.tok', { hasText: '{{Company}}' }).count() === 1 && await p.locator('.tok', { hasText: '{{Notes / Interests}}' }).count() === 1, 'window: token buttons for lead and contact columns');
  await p.fill('#subject', 'Something new from EFIC, {{FirstName}}');
  await p.fill('#body', 'Hi {{FirstName}},\n\nWe now help businesses in ');
  await p.click('.tok:text-is("{{Country}}")');
  await p.type('#body', ' buy checked machines from Europe.\n\n- Coffee roasting and packing lines\n- Inspection before it ships\n- Cargo grouped to Mombasa\n\nWhat are you planning for 2027? Reply to this email or use the button.\n\nKind regards,\nMurdock');
  await p.fill('#btnText', 'Tell us your plans');
  await p.fill('#btnUrl', 'https://eficc.blogspot.com/p/client-interest-form.html');
  await p.waitForTimeout(1500);
  chk(/businesses in \{\{Country\}\} buy/.test(await p.inputValue('#body')), 'window: clicking a token puts it where you are typing');
  const pv = await p.frameLocator('#pv').locator('body').innerText();
  chk(/Hi Jane,/.test(pv) && /businesses in Kenya buy/.test(pv) && /Unsubscribe/.test(pv), 'window: live preview fills in the tokens');
  chk((await p.textContent('#pvSubject')) === 'Something new from EFIC, Jane', 'window: preview subject');
  chk(/^8 people will get this email \(5 leads, 3 contacts\)/.test(await count()) && /No version yet in their language: 1 Français/.test(await count()), 'window: count 8, and 1 French speaker without a French version');
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'batch-email-window.png') });
  // French version with one click
  await p.click('.lang[data-lang="FR"]');
  chk((await p.inputValue('#subject')) === '' && await p.isVisible('#translate'), 'window: FR tab is empty, with a "Translate" button');
  await p.click('#translate');
  await p.waitForFunction(() => /Translated by Google/.test(document.getElementById('msg').textContent));
  chk(/^\[fr\] Something new from EFIC, \{\{FirstName\}\}$/.test(await p.inputValue('#subject')), 'window: Translate fills in the French version, tokens kept');
  await p.waitForFunction(() => /In: EN 7, FR 1/.test(document.getElementById('count').textContent));
  chk(true, 'window: count now says EN 7, FR 1');
  await p.waitForTimeout(900);
  chk(/Amélie/.test(await p.textContent('#pvName')) && /Se désabonner/.test(await p.frameLocator('#pv').locator('body').innerText()), 'window: French preview for the French lead, French footer');
  chk(await p.locator('.lang[data-lang="FR"] .dot').count() === 1, 'window: a dot marks the languages you have written');
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'batch-email-french.png') });
  await p.click('.lang[data-lang="EN"]');
  // Payment reminder fills in a template
  await p.click('.type:has-text("Payment reminder")');
  await p.waitForTimeout(700);
  chk((await p.inputValue('#subject')) === 'Something new from EFIC, {{FirstName}}', 'window: switching to payment keeps the text you already wrote');
  chk(await p.isVisible('#useContacts') === false && await p.locator('.tok', { hasText: '{{Amount}}' }).count() === 1, 'window: payment hides Contacts and shows invoice tokens');
  await p.click('.type:has-text("News")');
  await p.waitForTimeout(700);
  await p.click('#test');
  await p.waitForFunction(() => /Test \(English\) sent/.test(document.getElementById('msg').textContent));
  chk(sim.mails.length === 1, 'window: Send a test -> 1 email to you');
  await p.click('#send');
  chk(/Yes, send to 8 now/.test(await p.textContent('#send')) && sim.mails.length === 1, 'window: first click only asks "Yes, send to 8 now"');
  await p.click('#send');
  await p.waitForFunction(() => /Sent: 8/.test(document.getElementById('msg').textContent));
  chk(sim.mails.length === 9 && sim.mails.find(m => m.to === 'amelie@example.com').subject.startsWith('[fr]'), 'window: second click sends 8, the French lead gets French');
  await p.waitForFunction(() => /^0 people/.test(document.getElementById('count').textContent));
  chk(/8 already got this campaign/.test(await count()), 'window: then shows 0 left, 8 already sent');
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'batch-email-sent.png') });
  // Paused batch, as the window shows it
  const w2 = world().sim; w2.ctx.__quota = 14; w2.run('outreachSend', allSel(w2)); w2.run('openBatchEmail');
  const p2 = await b.newPage({ viewport: { width: 1100, height: 760 } });
  p2.on('pageerror', e => errs.push(e.message));
  await p2.exposeFunction('__gas', (fn, args) => JSON.stringify(w2.run(fn, ...JSON.parse(args))));
  await p2.setContent(w2.dialogs[0].html.html.replace('<script>', STUB + '<script>'));
  await p2.waitForFunction(() => /people will get this email/.test(document.getElementById('count').textContent));
  await p2.waitForFunction(() => /Jane/.test(document.getElementById('pvName').textContent));
  chk(await p2.isVisible('#job') && /4 sent, 3 still to go/.test(await p2.textContent('#job')), 'window: shows the paused batch: 4 sent, 3 still to go');
  await p2.screenshot({ path: path.join(__dirname, '..', 'preview', 'batch-email-paused.png') });
  await p2.click('#stop');
  await p2.waitForFunction(() => /Stopped/.test(document.getElementById('msg').textContent));
  chk(!(await p2.isVisible('#job')) && contTriggers(w2) === 0, 'window: "Stop the running batch" works');
  await p2.close();
  // Add a Contact window
  const w3 = world().sim; w3.run('openAddContact');
  const p3 = await b.newPage({ viewport: { width: 560, height: 720 } });
  p3.on('pageerror', e => errs.push(e.message));
  await p3.exposeFunction('__gas', (fn, args) => JSON.stringify(w3.run(fn, ...JSON.parse(args))));
  await p3.setContent(w3.dialogs.slice(-1)[0].html.html.replace('<script>', STUB + '<script>'));
  await p3.waitForFunction(() => document.getElementById('lang').options.length > 5);
  chk(await p3.evaluate(() => document.activeElement.id) === 'name', 'add form: the cursor starts in "Full name"');
  await p3.fill('#name', 'Amina Yusuf'); await p3.fill('#email', 'amina@example.com'); await p3.fill('#phone', '+254 722 333444');
  await p3.fill('#company', 'Yusuf Foods'); await p3.fill('#country', 'Kenya'); await p3.fill('#city', 'Mombasa');
  await p3.fill('#group', 'School friends'); await p3.selectOption('#lang', 'SW'); await p3.fill('#notes', 'Wants a juice line');
  await p3.screenshot({ path: path.join(__dirname, '..', 'preview', 'add-contact-form.png') });
  await p3.click('#save');
  await p3.waitForFunction(() => /Yes or No/.test(document.getElementById('msg').textContent));
  chk(await p3.evaluate(() => document.activeElement.name) === 'ok', 'add form: forgot Yes/No -> it asks and points there');
  await p3.click('.yn label:has-text("Yes")');
  await p3.click('#save');
  await p3.waitForFunction(() => /Added Amina Yusuf \(CON-0007\)/.test(document.getElementById('msg').textContent));
  const last = w3.rows('Contacts').slice(-1)[0];
  chk(last[2] === 'Amina Yusuf' && last[4] === '+254 722 333444' && last[8] === 'School friends' && last[14] === 'SW', 'add form: Save puts her on the Contacts tab');
  chk((await p3.inputValue('#name')) === '' && (await p3.inputValue('#group')) === 'School friends' && await p3.evaluate(() => document.activeElement.id) === 'name',
    'add form: ready for the next person (name empty, same group kept)');
  await p3.screenshot({ path: path.join(__dirname, '..', 'preview', 'add-contact-saved.png') });
  await p3.close();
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
