// Run: node client-interest/tests/securitytest.js
// Your form's web address (/exec) is open to everyone, and from that page a
// browser can call any function of the project whose name does not end in "_".
// This plays a visitor who tries that against the new Code.gs (+ the bridge
// and Outreach), and checks that only the form itself works for them.
const fs = require('fs');
const path = require('path');
const G = require('../../booking/tests/gas-sim');
const DIR = path.join(__dirname, '..', 'apps-script');
const CODE = [path.join(DIR, 'Code.gs'), path.join(DIR, 'WebsiteBridge.gs'), path.join(DIR, 'Outreach.gs')];
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);

function world() {
  const sim = G.create({ now: '2026-12-24T16:00:00+01:00', code: CODE, ui: true });
  sim.run('setupSpreadsheet');
  sim.run('setupOutreach');
  sim.alerts.length = 0; sim.mails.length = 0;
  return sim;
}
const refused = (sim, fn, ...args) => {
  try { sim.run(fn, ...args); return false; } catch (e) { return /only be (run|used) from the Sheet/.test(e.message); }
};
const settingsVal = (sim, key) => (sim.rows('Settings').find(r => r[0] === key) || [])[1];
const good = {
  fullName: 'Jane Doe', email: 'jane@example.com', phone: '+254 700 111222', company: 'Acme',
  country: 'Kenya', region: 'Nairobi', city: 'Nairobi', services: ['Quality Management'],
  needs: 'ISO 9001', communication: 'email', followUpDate: '2027-01-10', source: 'linkedin',
  comments: '', language: 'EN', consent: true
};

// 1. Every function a visitor's browser can reach is either the form, read-only, or checks who you are
{
  const code = CODE.map(f => fs.readFileSync(f, 'utf8')).join('\n');
  // The form (doGet, doPost, getPublicConfig, submitForm), menus that only draw themselves, and recounting the Dashboard
  const open = ['doGet', 'doPost', 'getPublicConfig', 'submitForm', 'onOpen', 'refreshDashboard', 'outreachOnOpen', 'addOutreachMenu'];
  // No side effects worth anything to a visitor (they compute, format or read public settings)
  const harmless = ['generateClientNumber', 'getEmailBranding', 'buildEmailHeader', 'buildEmailFooter', 'wrapEmail', 'computeBreakdowns',
    'getSettingValue', 'hexToRgb', 'rgbToHex', 'mixColors', 'lighten', 'darken', 'buildChartPalette', 'findChartByTitle',
    'dashOrgName', 'dashChartTitles', 'dashCredit', 'dashAxis', 'setIntegerAxisTicks', 'buildDashboardCharts', 'getISOWeek',
    'escapeReplacement', 'escapeRegex'];
  const re = /^function ([A-Za-z0-9]+)\(([^)]*)\) \{\n([^\n]*)/gm;
  const bad = []; let m, n = 0;
  while ((m = re.exec(code))) {
    n++;
    const [, name, , first] = m;
    if (open.includes(name) || harmless.includes(name)) continue;
    if (/crmGuard_\(\)|outGuard_\(\)/.test(first)) continue;
    bad.push(name);
  }
  ok(n > 60 && bad.length === 0, 'every public function (Code.gs, bridge, Outreach) is the form, harmless, or checks who started it' + (bad.length ? ' (not: ' + bad.join(', ') + ')' : ''));
  ok(!/^function (sendEmailSafe|sendClientConfirmation|sendNewLeadAlert|sendToRecipients)\(/m.test(code) &&
     /^function sendEmailSafe_\(/m.test(code) && /^function sendToRecipients_\(/m.test(code), 'the helpers that send email end in "_", so a web page cannot call them');
}

// 2. A visitor tries things from your form page
{
  const sim = world();
  sim.ctx.__activeUser = '';                    // anonymous visitor (what Google reports for them)
  ok(refused(sim, 'setSettingValue', 'Test Mode Email Override', 'thief@example.com') && settingsVal(sim, 'Test Mode Email Override') === '', 'cannot change your Settings (e.g. send every client email to themselves)');
  ok(refused(sim, 'sendMarketingBatch') && refused(sim, 'sendMarketingTestEmail') && refused(sim, 'resetMarketingCampaign') && refused(sim, 'refreshMarketingList', false), 'cannot send or reset your Marketing campaign');
  ok(refused(sim, 'setupSpreadsheet') && refused(sim, 'setupTriggers') && refused(sim, 'setupDashboard'), 'cannot run your set-up actions');
  ok(refused(sim, 'generateAndSendClientDocument', { to: 'x@example.com' }) && refused(sim, 'generateInvoiceForSelectedClient') && refused(sim, 'generateOfferForSelectedClient') &&
     refused(sim, 'sendFollowUpNotificationToSelectedClient') && refused(sim, 'createStarterInvoiceTemplate') && refused(sim, 'createStarterOfferTemplate'), 'cannot make or send offers, invoices or follow-ups');
  ok(refused(sim, 'getActiveInvoiceForClient', 'EFIC-1') && refused(sim, 'logInvoiceAndVoidPrevious', 'INV-X', 'EFIC-1', 'X', 1, 'EUR', new Date()) && refused(sim, 'getOrCreateInvoiceLogSheet'), 'cannot read or change your Invoice Log');
  ok(refused(sim, 'sendDailyReport') && refused(sim, 'sendWeeklyReport') && refused(sim, 'sendDailyReport', { triggerUid: 'guessed-123' }), 'cannot send your reports, not even with a made-up timer id');
  ok(refused(sim, 'outreachSend', {}) && refused(sim, 'openAddContact') && refused(sim, 'outreachAddContact', { name: 'X', email: 'x@example.com' }), 'cannot use EFIC Outreach');
  ok(refused(sim, 'outreachContinue') && refused(sim, 'outreachContinue', { triggerUid: 'guessed-123' }), 'cannot push on a waiting batch email (only Google\'s hourly timer or you)');
  ok(typeof sim.ctx.sendEmailSafe === 'undefined' && typeof sim.ctx.sendClientConfirmation === 'undefined' && typeof sim.ctx.sendToRecipients === 'undefined', 'no public way left to send an email with their own text');
  ok(sim.mails.length === 0, 'none of this sent a single email');
  // ...but the form still works for them
  const r = sim.post({ action: 'submit', sid: 'sec12345XYZ', data: good });
  ok(r.success && sim.rows('Submissions').length === 2, 'the form itself still works for visitors (lead saved)');
  ok(sim.mails.some(x => x.to === 'jane@example.com'), 'and they still get their confirmation email');
  ok(sim.run('getPublicConfig').orgName === 'EFIC Consultancy', 'the form page can still read its public settings');
}

// 3. You, and Google's timer, still can
{
  const sim = world();
  sim.run('setupTriggers');
  ok(sim.triggers.filter(t => t.fn === 'sendDailyReport').length === 1 && sim.triggers.filter(t => t.fn === 'sendWeeklyReport').length === 1, 'you: Set Up Report Triggers works (1 daily, 1 weekly)');
  ok(sim.triggers.some(t => t.fn === 'outreachOnOpen'), '...and keeps the EFIC Outreach menu trigger');
  sim.run('setupTriggers');
  ok(sim.triggers.filter(t => t.fn === 'sendDailyReport').length === 1, 'running it twice gives no doubles');
  sim.ctx.__activeUser = '';                    // the timer may not report who you are
  const daily = sim.triggers.find(t => t.fn === 'sendDailyReport');
  sim.mails.length = 0;
  let fine = true; try { sim.run('sendDailyReport', { triggerUid: daily.getUniqueId() }); } catch (e) { fine = false; }
  ok(fine && sim.mails.length > 0, "Google's timer: the daily report still goes out");
  let fine2 = true; try { sim.run('outreachContinue', { triggerUid: daily.getUniqueId() }); } catch (e) { fine2 = false; }
  ok(fine2, "Google's timer: the hourly batch check still runs");
  sim.ctx.__activeUser = 'editor@example.com'; sim.ctx.__editors = ['editor@example.com'];
  ok(!refused(sim, 'sendDailyReport'), 'an editor of the Sheet can send a report from the menu');
  sim.ctx.__activeUser = undefined;             // you
  sim.mails.length = 0;
  sim.run('setSettingValue', 'Weekly Report Day', 'Friday');
  ok(settingsVal(sim, 'Weekly Report Day') === 'Friday', 'you: changing a setting from the code works');
  sim.run('sendWeeklyReport');
  ok(sim.mails.length > 0, 'you: Send Weekly Report Now works');
}

R.forEach(r => console.log(r));
const fails = R.filter(r => r.startsWith('FAIL')).length;
console.log(`\n${R.length - fails}/${R.length} passed`);
process.exit(fails ? 1 : 0);
