// Run: node client-interest/tests/newslettertest.js
// The "Stay informed" box on the website posts { action: 'subscribe' } to the CRM web app
// (one-file/Code.gs). The person must land on the Contacts tab, group "Newsletter", OK to Email = Yes,
// and be reached by EFIC Outreach when the Newsletter group is ticked.
const path = require('path');
const G = require('../../booking/tests/gas-sim');
const ONE = path.join(__dirname, '..', 'apps-script', 'one-file', 'Code.gs');
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);

function fresh(outreach) {
  const sim = G.create({ now: '2026-12-29T10:00:00+01:00', code: [ONE], ui: true });
  sim.run('setupSpreadsheet');
  if (outreach) sim.run('setupOutreach');
  return sim;
}
const sub = (sim, o) => sim.post(Object.assign({ action: 'subscribe', email: 'reader@example.com', consent: true, lang: 'FR' }, o || {}));
const contacts = sim => sim.rows('Contacts').slice(1).filter(r => String(r[3]).trim());

// 1. A sign-up makes a Contacts row
{
  const sim = fresh(true);
  const r = sub(sim);
  const c = contacts(sim);
  ok(r.success === true, 'sign-up answers success');
  ok(c.length === 1 && c[0][0] === 'CON-0001' && c[0][3] === 'reader@example.com', 'one Contacts row with an ID: ' + JSON.stringify(c[0] && c[0].slice(0, 4)));
  ok(c[0][8] === 'Newsletter' && c[0][9] === 'Yes' && c[0][14] === 'FR', 'group Newsletter, OK to Email = Yes, language FR');
  ok(/Signed up for the newsletter on the website on 29 Dec 2026/.test(c[0][10]) && /agreed to receive emails/.test(c[0][10]), 'notes say when and that they agreed: ' + c[0][10]);
  ok(c[0][1] instanceof sim.ctx.Date || c[0][1] instanceof Date, '"Added On" is the date');

  // 2. The same address again: no second row (and no second write for 10 minutes)
  ok(sub(sim, { email: ' Reader@Example.com ' }).success && contacts(sim).length === 1, 'same address again (other capitals, spaces): still one row');

  // 3. Bad requests
  ok(sub(sim, { email: 'not-an-email' }).success === false, 'bad email is refused');
  ok(sub(sim, { email: 'new@example.com', consent: false }).success === false && contacts(sim).length === 1, 'no consent tick: refused, nothing saved');
  ok(sub(sim, { email: 'bot@example.com', hp: 'x' }).success === true && contacts(sim).length === 1, 'bot (hidden field filled): answers OK, saves nothing');
  ok(sub(sim, { email: '=HYPERLINK("x")@evil.com' }).success === false && contacts(sim).length === 1, 'formula-like address is refused');
  ok(sub(sim, { email: '<b>x</b>@evil.com' }).success === false, 'HTML in the address is refused');
  sub(sim, { email: 'de@example.com', lang: 'xx' });
  ok(contacts(sim).find(r => r[3] === 'de@example.com')[14] === 'EN', 'unknown language becomes EN');

  // 4. Outreach reaches them when the Newsletter group is ticked
  const aud = sim.run('outAudience_', { type: 'news', leads: false, contacts: true, groups: ['Newsletter'], stages: [], statuses: [] });
  ok(aud.list.map(p => p.email).sort().join(',') === 'de@example.com,reader@example.com', 'Send Batch Email to the Newsletter group reaches the sign-ups: ' + aud.list.map(p => p.email));
  sim.run('outAddDoNotEmail_', 'reader@example.com', 'Replied "Unsubscribe"');
  const aud2 = sim.run('outAudience_', { type: 'news', leads: false, contacts: true, groups: ['Newsletter'], stages: [], statuses: [] });
  ok(aud2.list.length === 1 && aud2.skipped.unsubscribed === 1, 'after Unsubscribe they get no more newsletters');
}

// 5. An existing contact signs up: their row is updated, not copied
{
  const sim = fresh(true);
  sim.run('outreachAddContact', { name: 'Amina Yusuf', email: 'amina@example.com', phone: '', company: '', country: 'Kenya', city: '', group: 'School friends', lang: 'SW', ok: 'No', notes: 'Met in Nairobi' });
  sim.advance(11 * 60000);
  ok(sub(sim, { email: 'AMINA@example.com' }).success, 'existing contact signs up');
  const c = contacts(sim);
  ok(c.length === 1 && c[0][2] === 'Amina Yusuf' && c[0][8] === 'School friends' && c[0][9] === 'Yes' && c[0][14] === 'SW', 'same row: name, group and language kept, OK to Email now Yes');
  ok(/^Met in Nairobi\nSigned up for the newsletter/.test(c[0][10]), 'the sign-up is added to the notes');
}

// 6. Outreach never set up: the Contacts tab is made on the first sign-up
{
  const sim = fresh(false);
  ok(!sim.sheet('Contacts'), '(no Contacts tab yet)');
  ok(sub(sim).success && contacts(sim).length === 1 && sim.rows('Contacts')[0][0] === 'Contact ID', 'first sign-up makes the Contacts tab with its headings');
}

// 7. A flood of sign-ups is cut off after 60 an hour
{
  const sim = fresh(true);
  let okCount = 0, last;
  for (let i = 0; i < 65; i++) { last = sub(sim, { email: 'p' + i + '@example.com' }); if (last.success) okCount++; }
  ok(okCount === 60 && last.success === false && /Too many/.test(last.message) && contacts(sim).length === 60, '60 sign-ups an hour, then a polite "try again"');
  sim.advance(3600000);
  ok(sub(sim, { email: 'later@example.com' }).success && contacts(sim).length === 61, 'an hour later it works again');
}

// 8. The website form still works next to it
{
  const sim = fresh(true);
  const r = sim.post({ action: 'submit', sid: 'news12345XYZ', data: {
    fullName: 'Jane Doe', email: 'jane@example.com', phone: '', company: '', country: 'Kenya', region: '', city: 'Nairobi',
    services: ['Quality Management'], needs: '', communication: 'email', followUpDate: '', source: 'website', comments: '', language: 'EN', consent: true } });
  ok(r.success && /^EFIC-/.test(r.clientNumber) && contacts(sim).length === 0, 'Client Interest Form still saves to Submissions, not Contacts');
}

const fails = R.filter(l => l.startsWith('FAIL'));
console.log(R.join('\n'));
console.log('\n' + (R.length - fails.length) + '/' + R.length + ' passed');
process.exit(fails.length ? 1 : 0);
