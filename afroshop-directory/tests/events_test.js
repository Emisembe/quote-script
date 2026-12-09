// Runs the CRM (Code.gs + QR.gs + Events.gs) in node with a fake Google environment and tests events and tickets.
//   node afroshop-directory/tests/events_test.js [folder to save rendered emails and pages]
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { make } = require('../../erp/tests/fake_gas');
const SIGNUP = path.join(__dirname, '..', 'signup');
const OUT = process.argv[2] || '';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message) ? e.message : false; } };

// one file, like the Apps Script project
const tmp = path.join(os.tmpdir(), 'ak-crm-' + process.pid + '.gs');
fs.writeFileSync(tmp, ['Code.gs', 'QR.gs', 'Events.gs'].map(f => fs.readFileSync(path.join(SIGNUP, f), 'utf8')).join('\n;\n'));
const G = make(tmp);
fs.unlinkSync(tmp);
const C = G.ctx;

// ---------- the parts of Google the fake does not have yet
const props = {}, files = [];
const proto = Object.getPrototypeOf(C.SpreadsheetApp.getActive().insertSheet('_x'));
delete G.sheets['_x'];
Object.assign(proto, { getMaxRows() { return 1000; }, setConditionalFormatRules() {}, getActiveRange() { return { getRow: () => G.activeRow }; } });
const chainAny = () => new Proxy(function () {}, { get: (t, k) => k === 'build' ? () => ({}) : chainAny(), apply: () => chainAny() });
C.SpreadsheetApp.newConditionalFormatRule = chainAny;
C.SpreadsheetApp.newDataValidation = chainAny;
C.SpreadsheetApp.getActiveSheet = () => G.sheets[G.activeTab];
const realUi = C.SpreadsheetApp.getUi;
C.SpreadsheetApp.getUi = () => Object.assign(realUi(), { alert: function (a, b) { G.alerts.push([a, b].filter(Boolean).join(' | ')); return 'OK'; } });
C.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) };
C.Session = { getEffectiveUser: () => ({ getEmail: () => 'owner@afrokauf.example' }) };
C.ScriptApp.getService = () => ({ getUrl: () => '' });
const folder = name => ({ getId: () => 'F-' + name, getUrl: () => 'https://drive.google.com/drive/folders/F-' + name,
  createFile: b => { files.push(b); return { getUrl: () => 'https://drive.google.com/file/d/' + files.length + '/view' }; }, createFolder: n => folder(n) });
C.DriveApp = { createFolder: folder, getFolderById: id => folder(id.replace(/^F-/, '')), getFileById: () => { if (!OUT) throw new Error('no logo in tests'); return { getBlob: () => blob([...fs.readFileSync(path.join(SIGNUP, 'afrokauf-email-logo.png'))], 'image/png', 'logo.png') }; } };
const blob = (data, type, name) => ({ data, type, name, getAs(t) { return blob(this.data, t, this.name); }, setName(n) { this.name = n; return this; },
  getBytes() { return data; }, getName() { return this.name; } });
Object.assign(C.Utilities, {
  newBlob: blob, base64Decode: s => [...Buffer.from(s, 'base64')],
  base64EncodeWebSafe: b => Buffer.from(b.map ? b.map(x => x & 255) : b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
  formatDate(d, tz, f) {
    d = new Date(d);
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
      minute: '2-digit', second: '2-digit', weekday: 'short', hourCycle: 'h23', timeZoneName: 'longOffset' }).formatToParts(d).map(p => [p.type, p.value]));
    const off = (parts.timeZoneName.replace('GMT', '') || '+00:00').replace(':', '');
    const u = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[parts.weekday];
    return f.replace(/'([^']*)'|yyyy|yy|MM|dd|HH|mm|ss|Z|u/g, (m, lit) => lit !== undefined ? lit : ({ yyyy: parts.year, yy: parts.year.slice(2), MM: parts.month,
      dd: parts.day, HH: parts.hour, mm: parts.minute, ss: parts.second, Z: off, u: String(u) }[m]));
  } });

// ---------- helpers
const post = d => JSON.parse(C.doPost({ postData: { contents: JSON.stringify(d) } }).t);
const get = p => C.doGet({ parameter: p });
const lastMail = () => G.mails[G.mails.length - 1];
const mailsTo = to => G.mails.filter(m => m.to === to);
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const save = (name, html) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name), html); } };
const saveMail = (name, m) => {
  if (!OUT) return;
  let html = m.htmlBody;
  Object.entries(m.inlineImages || {}).forEach(([k, b]) => { html = html.split('cid:' + k).join('data:' + b.type + ';base64,' + Buffer.from(b.data.map(x => x & 255)).toString('base64')); });
  html = html.split('cid:aklogo').join('LOGO');
  save(name, html);
};
const flyer = { name: 'flyer.jpg', data: Buffer.from('fake jpeg').toString('base64') };

// ---------- setup
C.setup();
ok(['Organisers', 'Events', 'Reservations', 'Tickets', 'Invoices'].every(n => G.sheets[n]), 'setup makes the 5 events tabs');
ok(G.triggers.includes('evHourly') && G.triggers.includes('onStatusEdit'), 'setup installs the hourly events job');
C.setup();
ok(G.triggers.filter(t => t === 'evHourly').length === 1 && G.table('Settings').filter(r => r.Setting === 'Events: standard rate %').length === 1, 'setup can run twice');
const EXEC = 'https://script.google.com/macros/s/AKfycbTESTTESTTESTTEST123/exec';
G.setting('Web app address (ends with /exec)', EXEC);
G.setting('Notify email (new sign-ups go here)', 'owner@afrokauf.example');
G.setting('Invoice: your legal name', 'AfroKauf Verbund (Inh. Test)');
G.setting('Invoice: your address', 'Musterstraße 1, 60311 Frankfurt am Main');
G.setting('Invoice: IBAN', 'DE00 0000 0000 0000 0000 00');
G.setting('Invoice: PayPal link for paying invoices', 'https://paypal.me/afrokauftest');

// ---------- organiser sends an event
const submit = (over = {}) => post(Object.assign({ kind: 'ev-submit', language: 'de', agree: true, promotion: true,
  organiser: { name: 'Naija Nights Events', person: 'Ada Obi', email: 'ada@naija.example', phone: '0151 2345678', street: 'Hauptstr. 5', zip: '60311', city: 'Frankfurt', paypal: 'https://paypal.me/naijanights', language: 'Deutsch' },
  event: { title: 'Afrobeats Night Frankfurt', date: day(30), start: '21:00', end: '03:00', venue: 'Club Kesselhaus', street: 'Hanauer Landstr. 100', zip: '60314', city: 'Frankfurt am Main',
    description: 'The biggest Afrobeats night of the year.\n\nDJ Kofi and friends.', capacity: 300, door: '25 € at the door', flyer,
    types: [{ name: 'Early bird', price: '15', qty: 3, until: day(10) }, { name: 'Regular', price: '20', qty: 5 }, { name: 'VIP', price: '40,00', qty: 2, note: 'with a drink' }] } }, over));
ok(post({ kind: 'ev-submit', agree: false, organiser: {}, event: {} }).error, 'organiser form: missing fields are refused');
ok(/agreement/.test(submit({ agree: false }).error), 'organiser form: the agreement must be accepted');
ok(/PayPal/.test(submit({ organiser: { name: 'X', person: 'Y', email: 'x@y.example', phone: '01511111111' } }).error), 'organiser form: paid tickets need a PayPal link');
G.mails.length = 0;
const s1 = submit();
ok(s1.ok && s1.id === 'EV0001' && s1.rate === 5, 'organiser form: event EV0001 saved, founding rate 5 % (' + JSON.stringify(s1) + ')');
const org = G.table('Organisers')[0];
ok(org['Organiser ID'] === 'ORG-0001' && org.Founding === 'Yes' && /^Accepted .* version 2026-12$/.test(org.Agreement), 'Organisers tab: founding organiser, agreement time and version stored');
const ev1 = G.table('Events')[0];
ok(ev1.Status === 'New' && ev1['Ticket types'] === 'Early bird | 15 | 3 | ' + day(10) + '\nRegular | 20 | 5\nVIP | 40 | 2 |  | with a drink', 'Events tab: ticket types as readable lines');
ok(/data-event-id="EV0001"/.test(ev1['Post code (paste in HTML view)']) && ev1['Post labels'] === 'Events, Tickets, Frankfurt' && /^https:\/\/drive/.test(ev1.Flyer),
  'Events tab: Blogger post code, labels (city without "am Main") and flyer in Drive');
const orgMail = mailsTo('ada@naija.example')[0];
ok(orgMail && /5 %/.test(orgMail.htmlBody) && orgMail.attachments && /Vereinbarung/.test(orgMail.attachments[0].name) && orgMail.attachments[0].type === 'application/pdf',
  'organiser gets a German confirmation with the rate and the agreement PDF');
ok(mailsTo('owner@afrokauf.example').some(m => /New event EV0001/.test(m.subject)), 'AfroKauf gets an email about the new event');
saveMail('email-organiser-received.html', orgMail);
save('agreement-de.html', orgMail.attachments[0].data);
save('agreement-en.html', C.evAgreementHtml_(C.config_(), 'English', null));

// a second organiser, then three more: only 5 founding places
['b', 'c', 'd', 'e', 'f'].forEach(x => submit({ organiser: { name: 'Org ' + x, person: 'P ' + x, email: x + '@org.example', phone: '0151000000' + x.charCodeAt(0), paypal: 'https://paypal.me/' + x } }));
const orgs = G.table('Organisers');
ok(orgs.length === 6 && orgs.filter(o => o.Founding === 'Yes').length === 5 && orgs[5]['Rate %'] === 8, 'founding places: the 6th organiser pays the standard 8 %');
const again = submit();
ok(G.table('Organisers').length === 6 && G.table('Organisers')[0].Events === 2, 'the same organiser again: no second organiser row');

// ---------- not on sale yet
ok(post({ kind: 'ev-info', event: 'EV0001' }).state === 'soon', 'event page: "soon" before it is on sale');
ok(/closed/.test(post({ kind: 'ev-reserve', event: 'EV0001', type: 'Regular', qty: 1, name: 'A', email: 'a@b.example', consent: true }).error), 'no reservations before it is on sale');
ok(throws(() => C.evOnSale_('EV0001'), /Event page link/), 'on sale needs the event page link first');

// ---------- on sale
const E = G.sheets['Events'], col = n => G.sheets['Events'].grid[0].indexOf(n) + 1;
E.set(2, col('Event page link'), 'https://afrokauf.blogspot.com/2026/12/afrobeats-night.html');
E.set(2, col('Status'), 'On sale');
G.mails.length = 0;
C.evOnSale_('EV0001');
const sale = lastMail();
ok(sale.to === 'ada@naija.example' && sale.htmlBody.includes(EXEC + '?a=org&amp;r=EV0001') && sale.htmlBody.includes('?a=door&amp;r=EV0001') && /Werbepaket/.test(sale.htmlBody),
  'on sale: organiser gets dashboard and door links (German, promotion note)');
saveMail('email-organiser-on-sale.html', sale);
const info = post({ kind: 'ev-info', event: 'EV0001' });
ok(info.state === 'open' && info.types.length === 3 && info.types[0].left === 3 && info.types[2].priceText === '40,00 €' && !info.free, 'event page: live types, prices and tickets left');

// ---------- buyers reserve
G.mails.length = 0;
const res = (o) => post(Object.assign({ kind: 'ev-reserve', event: 'EV0001', type: 'Early bird', qty: 2, name: 'Kemi Ade', email: 'Kemi@Example.com', phone: '0170 1111111',
  consent: true, marketing: true, language: 'en', source: 'live' }, o));
ok(/privacy/.test(res({ consent: false }).error) && /email/.test(res({ email: 'nope' }).error) && /1 to 10/.test(res({ qty: 11 }).error) && /ticket type/.test(res({ type: 'Gold' }).error),
  'reserve: consent, email, quantity and type are checked');
const r1 = res();
ok(r1.ok && /^RS-0001-[A-Z2-9]{4}$/.test(r1.ref) && r1.total === 30 && r1.payUrl === 'https://paypal.me/naijanights/30.00EUR', 'reserve: number, total and a PayPal link with the amount (' + r1.ref + ')');
const rRow = G.table('Reservations')[0];
ok(rRow.Status === 'Waiting for payment' && rRow.Email === 'kemi@example.com' && rRow.Source === 'live' && /^Yes /.test(rRow['Marketing consent']) && rRow['Pay by'] instanceof Date,
  'Reservations tab: waiting, source "live", marketing consent, pay-by date');
const bMail = mailsTo('kemi@example.com')[0], oMail = mailsTo('ada@naija.example')[0];
ok(bMail && /Goods and services/.test(bMail.htmlBody) && bMail.htmlBody.includes('paypal.me/naijanights/30.00EUR') && bMail.htmlBody.includes(r1.ref), 'buyer gets the reservation email with the PayPal button');
ok(oMail && /Neue Reservierung/.test(oMail.subject) && oMail.htmlBody.includes('?a=org'), 'organiser gets "new reservation" in German with the dashboard button');
saveMail('email-buyer-reserved.html', bMail);
saveMail('email-organiser-new-reservation.html', oMail);
ok(/Only 1/.test(res({ qty: 2 }).error), 'no overselling: only 1 early bird left');
const r2 = res({ qty: 1, name: '=HYPERLINK("x")', email: 'bob@example.com', source: '' });
ok(r2.ok && String(G.sheets['Reservations'].cell(3, 10)).startsWith("'="), 'a name starting with "=" is stored as text');
const info2 = post({ kind: 'ev-info', event: 'EV0001' });
ok(info2.types[0].soldOut && !info2.types[0].available, 'early bird shows as sold out');

// ---------- organiser dashboard
const sigOrg = C.sig_('org', 'EV0001'), sigDoor = C.sig_('door', 'EV0001');
ok(throws(() => C.evOrgData('EV0001', 'wrong'), /does not work/), 'dashboard: a wrong link is refused');
const dash = C.evOrgData('EV0001', sigOrg);
ok(dash.pending.length === 2 && dash.sold === 0 && dash.waiting === 3 && /^data:image\/gif/.test(dash.doorQr), 'dashboard: 2 waiting reservations and the door QR');
ok(throws(() => C.evOrgAction('EV0001', sigOrg, 'paid', 'RS-0002-ABCD'), /Unknown reservation/), 'dashboard: cannot touch another event\'s reservation');
G.mails.length = 0;
C.evOrgAction('EV0001', sigOrg, 'paid', r1.ref);
const tickets = G.table('Tickets');
ok(tickets.length === 2 && tickets.every(t => /^AK-EV0001-[A-Z2-9]{6}$/.test(t.Ticket) && t.Status === 'Valid' && t.Commission === 0.75), 'Paid: 2 unique tickets, commission 0.75 € each (5 % of 15 €)');
const tMail = lastMail();
ok(tMail.to === 'kemi@example.com' && tMail.inlineImages.qr0 && tMail.inlineImages.qr1 && tMail.htmlBody.includes(tickets[0].Ticket) && tMail.htmlBody.includes('?a=t&amp;r=' + r1.ref),
  'buyer gets the tickets email with 2 QR codes and the ticket page link');
saveMail('email-buyer-tickets.html', tMail);
ok(C.evMarkPaid_(r1.ref, 'x').already === true && G.table('Tickets').length === 2, 'Paid twice: no extra tickets');
const qrBytes = Buffer.from(tMail.inlineImages.qr0.data.map(x => x & 255));
if (OUT) fs.writeFileSync(path.join(OUT, 'qr-ticket.gif'), qrBytes);

// ---------- door
ok(throws(() => C.evDoorCheck('EV0001', 'wrong', tickets[0].Ticket, 'x'), /does not work/), 'door: a wrong link is refused');
const d1 = C.evDoorCheck('EV0001', sigDoor, tickets[0].Ticket.toLowerCase(), 'Entrance 1');
ok(d1.r === 'ok' && d1.name === 'Kemi Ade' && d1.stats.inside === 1 && d1.stats.total === 2, 'door: first scan lets the guest in');
const d2 = C.evDoorCheck('EV0001', sigDoor, 'AKT ' + tickets[0].Ticket, 'Entrance 2');
ok(d2.r === 'used' && /^\d\d:\d\d$/.test(d2.at) && d2.by === 'Entrance 1', 'door: second scan says "already used at HH:MM" (' + d2.at + ')');
ok(C.evDoorCheck('EV0001', sigDoor, 'AK-EV0001-ZZZZZZ', '').r === 'invalid' && C.evDoorCheck('EV0001', sigDoor, 'hello', '').r === 'invalid', 'door: unknown codes are invalid');
ok(G.table('Tickets')[0].Scans === 2, 'Tickets tab counts every scan');

// ---------- pages
const tp = get({ a: 't', r: r1.ref, l: 'English', s: C.sig_('t', r1.ref) });
ok(/data:image\/gif;base64/.test(tp.html) && tp.html.includes(tickets[1].Ticket), 'ticket page shows the QR codes');
save('page-tickets.html', tp.html);
ok(/does not work/.test(get({ a: 't', r: r1.ref, l: 'English', s: 'bad' }).html), 'ticket page: a wrong link shows "does not work"');
const op = get({ a: 'org', r: 'EV0001', l: 'Deutsch', s: sigOrg }), dp = get({ a: 'door', r: 'EV0001', l: 'English', s: sigDoor });
ok(/evOrgData/.test(op.html) && /evDoorCheck/.test(dp.html) && /AKBridge/.test(dp.html), 'dashboard and door pages are served');
save('page-dashboard-shell.html', op.html);
save('page-door-shell.html', dp.html);
save('dashboard-data.json', JSON.stringify(C.evOrgData('EV0001', sigOrg)));
ok(/connected/.test(get({}).t) && /does not work/i.test(get({ a: 'nl', r: 'x', s: 'y' }).html || ''), 'old doGet links still work');

// ---------- expiry
const R = G.sheets['Reservations'], rcol = n => R.grid[0].indexOf(n) + 1;
R.set(3, rcol('Pay by'), new Date(Date.now() - 3600e3));
G.mails.length = 0;
C.evHourly();
ok(G.table('Reservations')[1].Status === 'Expired' && /expired/i.test(lastMail().subject) && lastMail().to === 'bob@example.com', 'hourly: unpaid reservation expires and the buyer is told');
ok(post({ kind: 'ev-info', event: 'EV0001' }).types[0].left === 1, 'the expired early-bird ticket is free again');
ok(G.table('Events')[0].Sold === 2, 'hourly: totals on the Events tab');
C.evMarkPaid_(r2.ref, 'organiser');
ok(G.table('Reservations')[1].Status === 'Paid' && G.table('Tickets').length === 3, 'late payment of an expired reservation works while seats are free');

// ---------- the Regular type until sold out, a refund, VIP
const r3 = res({ type: 'Regular', qty: 5, name: 'Big Group', email: 'group@example.com', language: 'fr', source: 'whatsapp' });
ok(r3.ok && r3.total === 100, 'reserve 5 regular (100 €)');
ok(/sold out/.test(res({ type: 'Regular', qty: 1 }).error), 'regular is sold out');
C.evOrgAction('EV0001', sigOrg, 'paid', r3.ref);
const frMail = lastMail();
ok(/Vos billets/.test(frMail.subject) && Object.keys(frMail.inlineImages).length >= 5, 'tickets in French with 5 QR codes');
C.evOrgAction('EV0001', sigOrg, 'refund', r3.ref);
const regTickets = G.table('Tickets').filter(t => t.Reservation === r3.ref);
ok(regTickets.every(t => t.Status === 'Cancelled') && C.evDoorCheck('EV0001', sigDoor, regTickets[0].Ticket, '').r === 'cancelled', 'refund: those tickets stop working at the door');
ok(post({ kind: 'ev-info', event: 'EV0001' }).types[1].left === 5, 'refunded tickets are for sale again');
const r4 = res({ type: 'Regular', qty: 1, name: 'Cancel Me', email: 'c@example.com' });
C.evOrgAction('EV0001', sigOrg, 'cancel', r4.ref);
ok(G.table('Reservations').filter(r => r.Reservation === r4.ref)[0].Status === 'Cancelled', 'organiser can cancel an unpaid reservation');
ok(throws(() => C.evMarkPaid_(r4.ref, 'x'), /cancelled/), 'a cancelled reservation cannot be marked paid');
const sources = C.evOrgData('EV0001', sigOrg).sources;
ok(sources.length >= 1 && sources[0][0] === 'live', 'dashboard: where paid buyers came from (' + JSON.stringify(sources) + ')');

// ---------- invoices
G.mails.length = 0;
const inv1 = C.evInvoice_('EV0001', 'Commission', false);
const invRow = G.table('Invoices')[0];
ok(inv1 === 'AK-R-' + new Date().getFullYear() + '-0001' && invRow.Net === 2.25 && invRow.Total === 2.25 && invRow.Tickets === 3, 'commission invoice: 3 paid tickets × 0.75 € = 2.25 € (refunded ones not charged)');
ok(G.table('Tickets').filter(t => t.Invoice === inv1).length === 3 && C.evInvoice_('EV0001', 'Commission', false) === '', 'tickets are marked invoiced; nothing is invoiced twice');
const iMail = G.mails.filter(m => /Rechnung/.test(m.subject))[0];
ok(iMail && iMail.attachments[0].type === 'application/pdf' && /§ 19 UStG/.test(iMail.attachments[0].data) && iMail.bcc === 'owner@afrokauf.example', 'invoice email with PDF (§ 19 note), copy to AfroKauf');
save('invoice-commission.html', iMail.attachments[0].data);
saveMail('email-organiser-invoice.html', iMail);
const inv2 = C.evInvoice_('EV0001', 'Promotion', false);
ok(G.table('Invoices')[1].Total === 49 && G.table('Events')[0]['Promotion invoice'] === inv2, 'promotion invoice: 49 €');
G.setting('Invoice: small business, no VAT (§ 19 UStG)?', 'No');
res({ type: 'VIP', qty: 1, name: 'Vee Ip', email: 'vip@example.com' });
C.evMarkPaid_(G.table('Reservations').slice(-1)[0].Reservation, 'AfroKauf');
C.evInvoice_('EV0001', 'Commission', false);
const inv3 = G.table('Invoices')[2];
ok(inv3.Net === 2 && inv3.VAT === 0.38 && inv3.Total === 2.38, 'with VAT: 5 % of 40 € = 2.00 € + 19 % VAT = 2.38 €');

// ---------- guest list
G.mails.length = 0;
C.evOrgAction('EV0001', sigOrg, 'guests', '');
ok(/Gästeliste/.test(lastMail().subject) && /Kemi Ade/.test(lastMail().attachments[0].data), 'guest list CSV by email');

// ---------- free event
const free = submit({ organiser: { name: 'Community Hub', person: 'Sam', email: 'sam@hub.example', phone: '01519999999', language: 'English' },
  event: { title: 'Free Info Evening', date: day(5), start: '18:00', venue: 'Haus', city: 'Mainz', types: [{ name: 'Free entry', price: 0, qty: 50 }] }, promotion: false });
ok(free.ok, 'free event without PayPal link is accepted');
E.set(9, col('Status'), 'On sale');   // row 9 = the 8th event
G.mails.length = 0;
const fr = post({ kind: 'ev-reserve', event: free.id, type: 'Free entry', qty: 2, name: 'Lena', email: 'lena@example.com', consent: true, language: 'de' });
ok(fr.ok && fr.free && fr.tickets === 2 && G.table('Reservations').slice(-1)[0].Status === 'Paid' && /Ihre Tickets/.test(lastMail().subject), 'free tickets are sent at once (German)');
ok(G.table('Tickets').filter(t => t['Event ID'] === free.id).every(t => t.Commission === 0), 'no commission on free tickets');

// ---------- sales close and event over
E.set(2, col('Sales close'), day(-1));
C.CacheService.getScriptCache().put('eviEV0001', '', 1);
ok(post({ kind: 'ev-info', event: 'EV0001' }).state === 'closed', 'after "Sales close" the event page says closed');
E.set(2, col('Sales close'), '');

// ---------- cancel event
G.mails.length = 0;
const told = C.evCancelEvent_('EV0001');
ok(told >= 3 && G.table('Events')[0].Status === 'Cancelled' && G.mails.every(m => /cancel|abgesagt|annulé/i.test(m.subject)), 'event cancelled: ' + told + ' buyers told');
ok(G.table('Tickets').filter(t => t['Event ID'] === 'EV0001').every(t => t.Status !== 'Valid'), 'event cancelled: no ticket works any more');
saveMail('email-buyer-cancelled.html', G.mails[0]);

// ---------- onEdit: "Paid" typed in the sheet sends tickets
const r5 = post({ kind: 'ev-reserve', event: free.id, type: 'Free entry', qty: 1, name: 'Sheet', email: 'sheet@example.com', consent: true });
E.set(9, col('Status'), 'On sale');
const tRows = G.table('Tickets').length;
// a paid reservation for a paid event, edited by hand in the sheet
E.set(3, col('Status'), 'On sale'); E.set(3, col('Event page link'), 'https://afrokauf.blogspot.com/x.html');
const r6 = post({ kind: 'ev-reserve', event: 'EV0002', type: 'VIP', qty: 1, name: 'Hand Edit', email: 'hand@example.com', consent: true });
const row6 = G.table('Reservations').findIndex(r => r.Reservation === r6.ref) + 2;
R.set(row6, rcol('Status'), 'Paid');
C.onStatusEdit({ range: { getSheet: () => R, getRow: () => row6, getLastRow: () => row6, getColumn: () => rcol('Status'), getLastColumn: () => rcol('Status'), getNumRows: () => 1 }, oldValue: 'Waiting for payment' });
ok(G.table('Reservations')[row6 - 2].Status === 'Paid' && G.table('Tickets').length === tRows + 1 && lastMail().to === 'hand@example.com', 'typing "Paid" in the sheet issues and sends the ticket');

// ---------- QR decodes (python zxing-cpp, if installed)
if (OUT) {
  try {
    const out = require('child_process').execSync('python3 -c "import zxingcpp,sys;from PIL import Image;im=Image.open(sys.argv[1]).convert(\'RGB\');print(zxingcpp.read_barcodes(im)[0].text)" ' + path.join(OUT, 'qr-ticket.gif')).toString().trim();
    ok(out === tickets[0].Ticket, 'the QR code in the email reads back as ' + out);
  } catch (e) { console.log('(QR read-back skipped: ' + e.message.split('\n')[0] + ')'); }
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
