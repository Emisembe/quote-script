// Run: node client-interest/tests/bridgetest.js
// Runs your real Code.gs plus WebsiteBridge.gs together (like one Apps Script project) in the
// Apps Script stand-in, and checks what a post from the website page does to the Sheet and emails.
const path = require('path');
const G = require('../../booking/tests/gas-sim');
const DIR = path.join(__dirname, '..', 'apps-script');
const CODE = [path.join(DIR, 'original', 'Code.gs'), path.join(DIR, 'WebsiteBridge.gs')];
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);

function fresh(now) {
  const sim = G.create({now: now || '2026-12-24T15:42:13+01:00', code: CODE, ui: true});
  sim.run('setupSpreadsheet');
  return sim;
}
const good = o => Object.assign({
  fullName: 'Jane Doe', email: 'jane@example.com', phone: '+254 700 111222', company: 'Acme & Sons Ltd',
  country: 'Kenya', region: 'Nairobi', city: 'Nairobi', services: ['Quality Management', 'IT Consulting'],
  needs: 'ISO 9001 help', communication: 'whatsapp', followUpDate: '2027-01-10', source: 'linkedin',
  comments: 'Thanks', language: 'EN', consent: true
}, o || {});
const submit = (sim, data, extra) => sim.post(Object.assign({action: 'submit', sid: 'abc12345XYZ', data: data}, extra || {}));
const subs = sim => sim.rows('Submissions').slice(1);

// 1. Set-up and config
{
  const sim = fresh();
  ok(sim.alerts.length === 1 && /Setup Complete/.test(sim.alerts[0]), 'your setupSpreadsheet() runs unchanged');
  ok(sim.rows('Submissions')[0].length === 21 && sim.rows('Submissions')[0][0] === 'Client Number', 'Submissions tab has your 21 columns');
  const c = sim.post({action: 'config'});
  ok(c.success && c.config.orgName === 'EFIC Consultancy' && c.config.clientPrefix === 'EFIC' && c.config.defaultLang === 'EN' && /GDPR/.test(c.config.gdprNotice), 'config comes from your Settings tab via getPublicConfig()');
  ok(sim.post({action: 'nope'}).success === false, 'unknown action is refused');
  ok(JSON.parse(sim.ctx.doPost({postData: {contents: 'not json'}}).content).success === false, 'broken request is refused, no crash');
  ok(JSON.parse(sim.ctx.doPost({}).content).success === false, 'empty request is refused, no crash');
}

// 2. A good submission: same row, number and emails as your existing form
{
  const sim = fresh();
  const r = submit(sim, good());
  ok(r.success && r.clientNumber === 'EFIC-20261224-154213', 'client number from your generateClientNumber(): ' + r.clientNumber);
  const row = subs(sim)[0] || [];
  ok(subs(sim).length === 1 && row[0] === r.clientNumber, 'one row in Submissions');
  ok(row[2] === 'Jane Doe' && row[3] === 'jane@example.com' && row[4] === '+254 700 111222' && row[5] === 'Acme & Sons Ltd', 'name, email, phone, company in columns C-F');
  ok(row[6] === 'Kenya' && row[7] === 'Nairobi' && row[8] === 'Nairobi', 'country, region, city in G-I');
  ok(row[9] === 'Quality Management, IT Consulting' && row[10] === 'ISO 9001 help', 'services and needs in J-K');
  ok(row[11] === 'whatsapp' && row[12] === '2027-01-10' && row[13] === 'linkedin' && row[14] === 'Thanks', 'communication, follow-up date, source, comments in L-O (same codes as before)');
  ok(row[15] === 'EN' && row[16] === 'Yes' && /^Stage 1/.test(row[17]) && row[18] === 'New' && row[20] === '', 'language, consent, stage, status, notes in P-U');
  const toClient = sim.mails.find(m => m.to === 'jane@example.com');
  const toTeam = sim.mails.find(m => m.to === 'manager@yourorg.com');
  ok(toClient && /Enquiry Received/.test(toClient.subject) && toClient.subject.indexOf(r.clientNumber) > 0 && toClient.via === 'GmailApp', 'client gets your confirmation email');
  ok(toTeam && /New Lead/.test(toTeam.subject), 'your team gets your New Lead alert');
  // same sid again: no second row
  const again = submit(sim, good());
  ok(again.success && again.clientNumber === r.clientNumber && subs(sim).length === 1 && sim.mails.length === 2, 'same submission sent twice: same number, still one row, no extra emails');
  // a real second enquiry (new sid) from the same person
  sim.advance(60000);
  const second = submit(sim, good({services: ['Logistics']}), {sid: 'second0001'});
  ok(second.success && second.clientNumber !== r.clientNumber && subs(sim).length === 2, 'a new enquiry from the same person is a new row');
  ok(/^Returning/.test(subs(sim)[1][20]) && subs(sim)[1][20].indexOf(r.clientNumber) > 0, 'your "Returning - previously ..." note still works: ' + subs(sim)[1][20]);
}

// 3. Other languages
{
  const sim = fresh();
  const r = submit(sim, good({language: 'DE', services: ['Qualit\u00e4tsmanagement']}));
  ok(r.success && subs(sim)[0][15] === 'DE' && subs(sim)[0][9] === 'Qualit\u00e4tsmanagement', 'German: language DE, German service name');
  ok(/Anfrage erhalten/.test(sim.mails.find(m => m.to === 'jane@example.com').subject), 'German confirmation email');
  const s2 = fresh(); submit(s2, good({language: 'XX'}));
  ok(subs(s2)[0][15] === 'EN', 'unknown language is saved as EN');
  const s3 = fresh(); submit(s3, good({language: 'AR', fullName: '\u0623\u062d\u0645\u062f \u0639\u0644\u064a'}));
  ok(subs(s3)[0][15] === 'AR' && subs(s3)[0][2] === '\u0623\u062d\u0645\u062f \u0639\u0644\u064a', 'Arabic name and language saved as typed');
}

// 4. Checks: nothing is saved
{
  const cases = [
    ['no name', {fullName: ' '}], ['bad email', {email: 'jane@'}], ['no country', {country: ''}], ['no city', {city: ''}],
    ['no services', {services: []}], ['services not a list', {services: 'Logistics'}], ['bad communication', {communication: 'fax'}],
    ['no consent', {consent: false}], ['consent as text', {consent: 'yes'}]
  ];
  cases.forEach(([name, o]) => {
    const sim = fresh();
    const r = submit(sim, good(o));
    ok(!r.success && r.message && subs(sim).length === 0 && sim.mails.length === 0, name + ': refused (' + r.message + '), nothing saved or emailed');
  });
  const sim = fresh();
  const r = submit(sim, good(), {hp: 'http://spam.example'});
  ok(r.success && subs(sim).length === 0 && sim.mails.length === 0, 'hidden bot field filled: looks fine to the bot, nothing saved');
  const r2 = sim.post({action: 'submit', sid: 'abc12345XYZ'});
  ok(!r2.success && subs(sim).length === 0, 'submit without answers: refused');
}

// 5. Cleaning
{
  const sim = fresh();
  submit(sim, good({
    fullName: '  <b>Jane</b> Doe  ', company: '=HYPERLINK("http://x","click")', needs: 'x'.repeat(5000),
    comments: 'line1\nline2\u0007', source: 'tv', followUpDate: 'tomorrow', services: ['<i>Logistics</i>', '', 42]
  }));
  const row = subs(sim)[0];
  ok(row[2] === 'bJane/b Doe', 'tags removed from text: ' + row[2]);
  ok(row[5].charAt(0) !== '=' && /HYPERLINK/.test(row[5]), 'text starting with "=" can never become a formula: ' + row[5]);
  ok(row[10].length === 3000, 'very long text is cut to 3000 characters');
  ok(row[14] === 'line1\nline2', 'line breaks kept, control characters removed');
  ok(row[13] === '' && row[12] === '', 'unknown source and a bad date are left empty');
  ok(row[9] === 'iLogistics/i, 42', 'service names cleaned, empty ones dropped');
  const alert = sim.mails.find(m => m.to === 'manager@yourorg.com');
  ok(alert && !/<b>Jane/.test(alert.opts.htmlBody), 'your team email gets no HTML from the visitor');
}

// 6. When things go wrong
{
  const sim = fresh();
  sim.ctx.__mailFail = true;
  const r = submit(sim, good());
  ok(r.success && subs(sim).length === 1, 'email down: still saved and the visitor gets the number (your submitForm handles this)');
  const s2 = fresh();
  s2.ctx.__lockBusy = true;
  const r2 = submit(s2, good());
  ok(!r2.success && subs(s2).length === 0, 'Sheet busy: clear failure, nothing half-saved (' + r2.message + ')');
  s2.ctx.__lockBusy = false;
  const r3 = submit(s2, good());
  ok(r3.success && subs(s2).length === 1, 'trying again after a failure saves it once');
}

// 7. Your existing form path is untouched
{
  const sim = fresh();
  const r = sim.run('submitForm', good());
  ok(r.success && subs(sim).length === 1, 'submitForm() called directly (google.script.run, your current form) works as before');
  ok(typeof sim.ctx.doGet === 'function' && typeof sim.ctx.doPost === 'function', 'doGet (your form) and doPost (the website) live side by side');
}

const fails = R.filter(x => x.startsWith('FAIL'));
console.log(R.join('\n'));
console.log('\n' + (R.length - fails.length) + '/' + R.length + ' passed');
process.exit(fails.length ? 1 : 0);
