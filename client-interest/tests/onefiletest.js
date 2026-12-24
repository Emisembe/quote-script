// Run: node client-interest/tests/onefiletest.js
// apps-script/one-file/Code.gs is Code.gs + WebsiteBridge.gs + Outreach.gs in one file.
// Checks: it is built from the current parts, it works ALONE (like the project after
// deleting WebsiteBridge.gs and Outreach.gs), and what happens if those two are left in.
const path = require('path');
const { execFileSync } = require('child_process');
const G = require('../../booking/tests/gas-sim');
const DIR = path.join(__dirname, '..', 'apps-script');
const ONE = path.join(DIR, 'one-file', 'Code.gs');
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);

let upToDate = true;
try { execFileSync('python3', [path.join(__dirname, '..', 'build_onefile.py'), '--check'], { stdio: 'pipe' }); } catch (e) { upToDate = false; }
ok(upToDate, 'one-file/Code.gs is built from the current Code.gs, WebsiteBridge.gs and Outreach.gs');

const sim = G.create({ now: '2026-12-24T16:00:00+01:00', code: [ONE], ui: true });
sim.run('setupSpreadsheet');
sim.run('setupOutreach');
ok(sim.sheet('Submissions') && sim.sheet('Contacts') && sim.sheet('Today'), 'alone, it sets up your Sheet and EFIC Outreach');
sim.run('onOpen'); sim.run('outreachOnOpen', {});
ok(sim.menus.some(m => m.name === 'CRM Setup') && sim.menus.some(m => m.name === 'EFIC Outreach'), 'both menus are there (CRM Setup and EFIC Outreach)');
sim.mails.length = 0;
const r = sim.post({ action: 'submit', sid: 'one12345XYZ', data: {
  fullName: 'Jane Doe', email: 'jane@example.com', phone: '+254 700 111222', company: 'Acme', country: 'Kenya', region: 'Nairobi',
  city: 'Nairobi', services: ['Quality Management'], needs: 'ISO', communication: 'email', followUpDate: '2027-01-10',
  source: 'linkedin', comments: '', language: 'EN', consent: true } });
ok(r.success && /^EFIC-/.test(r.clientNumber) && sim.mails.some(m => m.to === 'jane@example.com'), 'your Blogger form works: lead saved, confirmation email sent');
ok(sim.post({ action: 'config' }).config.orgName === 'EFIC Consultancy', 'the Blogger page still gets its settings');
const add = sim.run('outreachAddContact', { name: 'Amina Yusuf', email: 'amina@example.com', phone: '', company: '', country: 'Kenya', city: '', group: 'Test', lang: 'EN', ok: 'Yes', notes: '' });
ok(add.ok && /CON-0001/.test(add.msg), 'Add a Contact works');

// Left in by mistake: the old files next to the one file
let clash = '';
try { G.create({ now: '2026-12-24T16:00:00+01:00', code: [ONE, path.join(DIR, 'Outreach.gs')], ui: true }); } catch (e) { clash = e.message; }
ok(/already been declared/.test(clash), 'if Outreach.gs is NOT deleted, the project stops with "already been declared" (so: delete it, as the steps say)');

R.forEach(x => console.log(x));
const fails = R.filter(x => x.startsWith('FAIL')).length;
console.log(`\n${R.length - fails}/${R.length} passed`);
process.exit(fails ? 1 : 0);
