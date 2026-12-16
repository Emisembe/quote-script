// Runs the real Apps Script code in Node against in-memory fakes.
// Usage: node tests/run-tests.js
'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { makeContext } = require('./gas-fakes');

const SRC = path.join(__dirname, '..', 'apps-script');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n       ')); }
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, (msg || '') + ' expected ' + b + ' got ' + a);

// A tiny valid-looking PNG data URL (real PNG header, long enough for the size check).
const SIG = 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(1500, 7)]).toString('base64');
const SETTINGS = { LOAN_MULTIPLIER: 3, LOAN_MULTIPLIER_GOOD: 4, MONTHLY_INTEREST_RATE: 0.01, MIN_MEMBERSHIP_MONTHS: 6,
  MAX_LOAN_MONTHS: 24, MAX_GUARANTORS: 3, MAX_INSTALLMENT_INCOME_RATIO: 0.333 };
function monthsAgo(n) { const d = new Date(); d.setMonth(d.getMonth() - n); d.setDate(d.getDate() - 1); return d; }

// =====================================================================
console.log('\nLoan rules');
{
  const G = makeContext(SRC).ctx;
  test('instalment on reducing balance matches the formula (100,000 over 12 months at 1%)', () => {
    near(G.instalmentOf_(100000, 12, 0.01), 8884.88);
  });
  test('instalment with 0% interest is amount / months', () => { near(G.instalmentOf_(1200, 12, 0), 100); });
  test('schedule pays off exactly: principal sums to the amount, last balance is 0', () => {
    const s = G.scheduleOf_(250000, 12, 0.01);
    assert.strictEqual(s.length, 12);
    near(s.reduce((t, r) => t + r.principal, 0), 250000);
    assert.strictEqual(s[11].balance, 0);
  });
  test('savings count only verified Saving and Share, minus Withdrawal; entrance fees excluded', () => {
    near(G.savingsOf_([
      { status: 'Verified', type: 'Saving', amount: 50000 }, { status: 'Verified', type: 'Share', amount: 10000 },
      { status: 'Pending', type: 'Saving', amount: 99999 }, { status: 'Verified', type: 'Entrance Fee', amount: 5000 },
      { status: 'Verified', type: 'Withdrawal', amount: 15000 }, { status: 'Rejected', type: 'Saving', amount: 7 }]), 45000);
  });
  test('free savings subtract own self cover and accepted pledges on open loans only', () => {
    near(G.freeSavingsOf_(100000,
      [{ status: 'Disbursed', selfCover: 30000 }, { status: 'Repaid', selfCover: 50000 }],
      [{ status: 'Accepted', amount: 20000, loanStatus: 'Disbursed' }, { status: 'Accepted', amount: 10000, loanStatus: 'Awaiting Guarantors' },
       { status: 'Released', amount: 40000, loanStatus: 'Repaid' }, { status: 'Declined', amount: 40000, loanStatus: 'Disbursed' }]), 40000);
  });
  test('free savings never go below 0', () => {
    assert.strictEqual(G.freeSavingsOf_(1000, [{ status: 'Late', selfCover: 5000 }], []), 0);
  });
  test('loan limit = savings x 3 minus balance owed; good record uses x 4', () => {
    near(G.loanLimitOf_(100000, [{ status: 'Disbursed', balance: 40000 }], SETTINGS, false), 260000);
    near(G.loanLimitOf_(100000, [], SETTINGS, true), 400000);
  });
  test('worked example from the design: Amina borrows 250,000 with 150,000 from guarantors', () => {
    const amina = { status: 'Active', joinedDate: monthsAgo(7), monthlyIncome: 300000,
      contributions: [{ status: 'Verified', type: 'Saving', amount: 100000 }], loans: [], pledges: [] };
    const r = G.checkLoan_(amina, 250000, 12, SETTINGS);
    assert.ok(r.ok, r.reasons.join(' / '));
    near(r.limit, 300000); near(r.selfCover, 100000); near(r.guaranteeRequired, 150000);
    near(r.instalment, G.instalmentOf_(250000, 12, 0.01));
  });
  test('every failing rule is reported, not only the first', () => {
    const m = { status: 'Suspended', joinedDate: monthsAgo(2), monthlyIncome: 1000,
      contributions: [{ status: 'Verified', type: 'Saving', amount: 1000 }], loans: [{ status: 'Late', balance: 0 }], pledges: [] };
    const r = G.checkLoan_(m, 999999, 36, SETTINGS);
    assert.strictEqual(r.ok, false);
    const text = r.reasons.join(' | ');
    ['not active', 'months of membership', 'late or in default', 'loan limit', 'longest repayment', 'monthly income']
      .forEach(k => assert.ok(text.indexOf(k) !== -1, 'missing reason: ' + k + ' in ' + text));
  });
  test('affordability: instalment above a third of income is refused', () => {
    const m = { status: 'Active', joinedDate: monthsAgo(12), monthlyIncome: 20000,
      contributions: [{ status: 'Verified', type: 'Saving', amount: 100000 }], loans: [], pledges: [] };
    assert.ok(G.checkLoan_(m, 80000, 12, SETTINGS).reasons.some(x => x.indexOf('monthly income') !== -1));
    assert.ok(G.checkLoan_(m, 80000, 24, SETTINGS).ok);
  });
  test('months of membership count whole months only', () => {
    assert.strictEqual(G.monthsBetween_(new Date(2026, 0, 31), new Date(2026, 6, 30)), 5);
    assert.strictEqual(G.monthsBetween_(new Date(2026, 0, 15), new Date(2026, 6, 15)), 6);
    assert.strictEqual(G.monthsBetween_('', new Date()), 0);
  });
  test('a guarantor cannot guarantee their own loan or pledge more than their free savings', () => {
    const g = { id: 'MEM-1', status: 'Active', contributions: [{ status: 'Verified', type: 'Saving', amount: 50000 }], loans: [], pledges: [] };
    assert.ok(G.checkPledge_(g, 'MEM-2', 50000).ok);
    assert.ok(!G.checkPledge_(g, 'MEM-1', 100).ok);
    assert.ok(!G.checkPledge_(g, 'MEM-2', 50001).ok);
  });
}

// =====================================================================
console.log('\nExchange rates and currency');
{
  const G = makeContext(SRC).ctx;
  const d = s => new Date(s + 'T00:00:00Z');
  const R = [{ currency: 'USD', rate: 3700, from: d('2026-01-01') }, { currency: 'USD', rate: 3800, from: d('2026-06-01') },
    { currency: 'USD', rate: 3750, from: d('2026-06-01') }, { currency: 'EUR', rate: 4100, from: d('2026-03-01') }];
  test('the rate in force on a date is the latest one that started on or before it', () => {
    assert.strictEqual(G.rateOn_(R, 'USD', d('2026-05-31'), 'UGX'), 3700);
    assert.strictEqual(G.rateOn_(R, 'usd', d('2026-06-01'), 'UGX'), 3750, 'a later row on the same date wins');
    assert.strictEqual(G.rateOn_(R, 'EUR', d('2026-02-01'), 'UGX'), null, 'no rate before its first date');
    assert.strictEqual(G.rateOn_(R, 'UGX', d('2026-02-01'), 'UGX'), 1, 'home currency is always 1');
  });
  test('payments convert at the rate of their own date, and a missing rate is refused', () => {
    const c = G.toHome_(100, 'USD', R, d('2026-04-10'), 'UGX');
    assert.strictEqual(c.amount, 370000); assert.strictEqual(c.rate, 3700);
    assert.throws(() => G.toHome_(100, 'KES', R, d('2026-04-10'), 'UGX'), /no exchange rate for KES/);
    assert.strictEqual(G.fromHome_(375000, 'USD', R, d('2026-07-01'), 'UGX'), 100);
  });
  test('the current rates list has one line per currency', () => {
    const cur = G.currentRates_(R, 'UGX', d('2026-12-01'));
    assert.deepStrictEqual(cur.map(x => x.currency + '=' + x.rate), ['EUR=4100', 'USD=3750']);
  });
  test('rates are shown with 6 significant digits, small rates too', () => {
    assert.strictEqual(G.fmtRate_(3712.5), '3,712.5'); assert.strictEqual(G.fmtRate_(0.000269), '0.000269');
    assert.strictEqual(G.fmtRate_(0.00000027), '0.00000027');
  });
}
{
  const T = makeContext(SRC, { prompts: ['Rate Test Coop', 'UGX', 'Mia Manager', 'mia@example.org'] }), G = T.ctx;
  G.setupSystem();
  const alert = T.uiAlerts.find(a => a.indexOf('Staff ID:') !== -1);
  const mgr = { id: /Staff ID:\s+(\S+)/.exec(alert)[1], pin: /PIN:\s+(\d{6})/.exec(alert)[1] };
  const tel = G.addStaff_('Tia Teller', 'tia@example.org', 'Teller');
  test('only a manager can set a rate; codes, the home currency and the amount are checked', () => {
    assert.ok(/cannot do this/.test(G.apiSetRate(tel.id, tel.pin, 'USD', '3700', '', '').message));
    assert.ok(/3-letter/.test(G.apiSetRate(mgr.id, mgr.pin, 'DOLLAR', '3700', '', '').message));
    assert.ok(/home currency/.test(G.apiSetRate(mgr.id, mgr.pin, 'ugx', '1', '', '').message));
    assert.ok(/above 0/.test(G.apiSetRate(mgr.id, mgr.pin, 'USD', '0', '', '').message));
    const r = G.apiSetRate(mgr.id, mgr.pin, 'usd', '3,700', '2026-01-01', 'Bank rate');
    assert.ok(r.ok, r.message); assert.ok(/1 USD = 3,700 UGX/.test(r.message));
  });
  test('rates can be changed as often as needed; every change is kept and audited', () => {
    assert.ok(G.apiSetRate(mgr.id, mgr.pin, 'USD', '3800', '2026-06-01', '').ok);
    assert.ok(G.apiSetRate(mgr.id, mgr.pin, 'EUR', '4100', '', '').ok);
    assert.ok(G.apiSetRate(mgr.id, mgr.pin, 'USD', '3650', '', 'today').ok);
    const r = G.apiRates(tel.id, tel.pin);
    assert.ok(r.ok); assert.strictEqual(r.canEdit, false); assert.strictEqual(r.history.length, 4);
    assert.deepStrictEqual(r.current.map(x => x.currency + '=' + x.rate), ['EUR=4100', 'USD=3650']);
    assert.strictEqual(G.rows_('AuditLog').filter(a => a['Action'] === 'Exchange rate set').length, 4);
    assert.ok(T.sheet('ExchangeRates').protections.length === 1, 'rates tab protected');
  });
  test('a payment keeps the rate of its own date after the rate changes', () => {
    const old = G.convertPayment_(100, 'USD', new Date(2026, 2, 15));
    assert.strictEqual(old['Amount'], 370000); assert.strictEqual(old['Exchange Rate'], 3700);
    assert.strictEqual(G.convertPayment_(100, 'USD', new Date())['Exchange Rate'], 3650);
    assert.strictEqual(G.convertPayment_(5000, '', new Date())['Amount'], 5000, 'no currency means home currency');
  });
  test('CURRENCY_DECIMALS 0 shows whole amounts everywhere; 2 shows cents', () => {
    assert.strictEqual(G.money_(1200000.4), '1,200,000.40');
    G.setSetting_('CURRENCY_DECIMALS', 0);
    assert.strictEqual(G.money_(1200000.4), '1,200,000'); assert.strictEqual(G.publicConfig_('').decimals, 0);
    G.setSetting_('CURRENCY_DECIMALS', 2);
  });
}

// =====================================================================
console.log('\nAccess and security');
{
  const T = makeContext(SRC), G = T.ctx;
  test('PINs are 6 digits, never start with 0, and vary', () => {
    const pins = new Set();
    for (let i = 0; i < 300; i++) { const p = G.generatePin_(); assert.ok(/^[1-9]\d{5}$/.test(p), p); pins.add(p); }
    assert.ok(pins.size > 290);
  });
  test('IDs created in the same second stay unique', () => {
    const a = G.nextId_('MEM', []), b = G.nextId_('MEM', [a]), c = G.nextId_('MEM', [a, b]);
    assert.ok(/^MEM-\d{8}-\d{6}$/.test(a)); assert.notStrictEqual(a, b); assert.notStrictEqual(b, c);
  });
  test('text that would become a formula is cleaned', () => {
    assert.strictEqual(G.plainText_('=HYPERLINK("x")'), 'HYPERLINK("x")');
    assert.strictEqual(G.plainText_('  +-@Bob   Smith '), 'Bob Smith');
  });
  test('PIN hashes depend on the ID and never contain the PIN', () => {
    const h1 = G.hashPin_('MEM-A', '123456'), h2 = G.hashPin_('MEM-B', '123456');
    assert.ok(/^[0-9a-f]{64}$/.test(h1)); assert.notStrictEqual(h1, h2); assert.strictEqual(h1, G.hashPin_('mem-a', '123456'));
  });
  test('wrong logins give one message and lock the ID after 5 tries', () => {
    const rec = { pinHash: G.hashPin_('MEM-X', '222222'), status: 'Active' };
    const find = id => (id === 'MEM-X' ? rec : null);
    assert.strictEqual(G.verifyLogin_('m', 'MEM-X', '111111', find).message, 'ID or PIN is incorrect.');
    assert.strictEqual(G.verifyLogin_('m', 'MEM-NOPE', '111111', find).message, 'ID or PIN is incorrect.');
    assert.ok(G.verifyLogin_('m', 'mem-x', '222222', find).ok, 'ID is not case-sensitive');
    for (let i = 0; i < 5; i++) G.verifyLogin_('m', 'MEM-X', '000001', find);
    assert.ok(/Too many/.test(G.verifyLogin_('m', 'MEM-X', '222222', find).message));
  });
  test('email codes work once, expire after 5 wrong tries, and are limited per email', () => {
    T.expireCache();
    assert.ok(G.sendEmailCode_('ann@example.org', 'apply', 'Test Coop').ok);
    const code = /code is (\d{6})/.exec(T.sent[T.sent.length - 1].body)[1];
    assert.strictEqual(G.checkEmailCode_('ann@example.org', 'apply', '000000'), false);
    assert.strictEqual(G.checkEmailCode_('ann@example.org', 'apply', code), true);
    assert.strictEqual(G.checkEmailCode_('ann@example.org', 'apply', code), false, 'second use refused');
    G.sendEmailCode_('ann@example.org', 'apply', 'Test Coop');
    const code2 = /code is (\d{6})/.exec(T.sent[T.sent.length - 1].body)[1];
    for (let i = 0; i < 5; i++) G.checkEmailCode_('ann@example.org', 'apply', '000000');
    assert.strictEqual(G.checkEmailCode_('ann@example.org', 'apply', code2), false, 'locked after 5 wrong tries');
    G.sendEmailCode_('ann@example.org', 'apply', 'Test Coop');
    assert.ok(!G.sendEmailCode_('ann@example.org', 'apply', 'Test Coop').ok, 'fourth code in 10 minutes refused');
  });
  test('receipts look like XXXX-XXXX and depend on a secret', () => {
    const ts = new Date(), r = G.receipt_('MEM-1', 'TXN-1', ts);
    assert.ok(/^[0-9A-F]{4}-[0-9A-F]{4}$/.test(r)); assert.strictEqual(r, G.receipt_('MEM-1', 'TXN-1', ts));
    assert.notStrictEqual(r, G.receipt_('MEM-1', 'TXN-2', ts));
  });
}

// =====================================================================
console.log('\nFull flow: setup, apply, approve, log in');
{
  const T = makeContext(SRC, { prompts: ['Harvest Savings Cooperative', 'ugx', 'Grace Manager', 'grace@example.org'] });
  const G = T.ctx;
  let mgr = {}, member = {};
  const form = () => ({ fullName: 'Amina Nakato', email: 'amina@example.org', phone: '+256700000001', dob: '1990-04-12',
    nationalId: 'CM900412', address: 'Plot 4, Kampala Road', occupation: 'Trader', income: '1,200,000', kin: 'John Nakato',
    kinPhone: '+256700000002', recruitedBy: '' });
  function codeFor(email) {
    T.expireCache();
    assert.ok(G.apiSendCode(email).ok);
    return /code is (\d{6})/.exec(T.sent[T.sent.length - 1].body)[1];
  }
  function fullApp(over) {
    const f = Object.assign(form(), over || {});
    return Object.assign(f, { consents: { rules: true, followup: true, setoff: true, data: true, esign: true },
      signedName: f.fullName, signature: SIG, code: codeFor(f.email) });
  }

  test('setup builds every tab, the settings, the records folder and the first manager', () => {
    G.setupSystem();
    Object.keys(G.TABS).forEach(n => assert.ok(T.sheet(n), 'missing tab ' + n));
    assert.strictEqual(T.sheet('Sheet1'), null, 'empty Sheet1 removed');
    const s = G.getSettings_();
    assert.strictEqual(s.COOP_NAME, 'Harvest Savings Cooperative'); assert.strictEqual(s.CURRENCY, 'UGX');
    assert.ok(T.files[s.RECORDS_FOLDER_ID]);
    const alert = T.uiAlerts.find(a => a.indexOf('Staff ID:') !== -1);
    mgr.id = /Staff ID:\s+(\S+)/.exec(alert)[1]; mgr.pin = /PIN:\s+(\d{6})/.exec(alert)[1];
    const row = G.rows_('Staff')[0];
    assert.strictEqual(row['Role'], 'Manager'); assert.notStrictEqual(row['PIN Hash'], mgr.pin);
    assert.ok(T.sheet('AuditLog').protections.length === 1, 'audit log protected');
  });
  test('running setup again adds nothing twice', () => {
    const before = G.rows_('Settings').length; G.setupSystem();
    assert.strictEqual(G.rows_('Settings').length, before); assert.strictEqual(G.rows_('Staff').length, 1);
  });
  test('the agreement preview is filled with the applicant details and escaped', () => {
    const r = G.apiPreviewAgreement(Object.assign(form(), { address: '<script>x</script> Road' }));
    assert.ok(r.ok, r.message); assert.ok(r.html.indexOf('Amina Nakato') !== -1); assert.ok(r.html.indexOf('<script>x') === -1);
    assert.ok(r.html.indexOf('Harvest Savings Cooperative') !== -1); assert.strictEqual(r.consents.length, 5);
  });
  test('an application without every consent, the right name, a signature or the code is refused', () => {
    let f = fullApp(); f.consents.followup = false; assert.ok(/tick every consent/.test(G.apiSubmitApplication(f).message));
    f = fullApp(); f.signedName = 'Someone Else'; assert.ok(/full name exactly/.test(G.apiSubmitApplication(f).message));
    f = fullApp(); f.signature = 'data:image/png;base64,AAAA'; assert.ok(/draw your signature/.test(G.apiSubmitApplication(f).message));
    f = fullApp(); f.code = '000000'; assert.ok(/code is wrong/.test(G.apiSubmitApplication(f).message));
    assert.strictEqual(G.rows_('Members').length, 0);
  });
  test('a complete application is saved as Pending with a signed PDF, signature file and email copy', () => {
    const r = G.apiSubmitApplication(fullApp({ fullName: '=Amina Nakato' }));
    assert.ok(r.ok, r.message); member.id = r.reference;
    const m = G.rows_('Members')[0];
    assert.strictEqual(m['Status'], 'Pending'); assert.strictEqual(m['Full Name'], 'Amina Nakato', 'formula sign stripped');
    assert.strictEqual(m['Monthly Income'], 1200000); assert.strictEqual(m['PIN Hash'], '');
    assert.strictEqual(m['Phone'], '+256700000001', 'leading + kept');
    const a = G.rows_('Agreements')[0];
    assert.strictEqual(a['Type'], 'Membership'); assert.strictEqual(a['Email Verified'], 'Yes');
    const pdf = T.files[a['PDF File']], sig = T.files[a['Signature File']];
    assert.ok(pdf && /Membership Application/.test(pdf.getName())); assert.ok(sig && sig.blob.type === 'image/png');
    const html = pdf.blob.getDataAsString();
    assert.ok(html.indexOf(SIG) !== -1, 'signature embedded in the signed agreement');
    assert.ok(html.indexOf(a['Agreement ID']) !== -1); assert.ok(html.indexOf('UGX 1,200,000.00') !== -1, 'income formatted'); assert.ok(html.indexOf('[  ]') === -1, 'consents shown as agreed');
    if (process.env.OUT_DIR) fs.writeFileSync(path.join(process.env.OUT_DIR, 'signed-agreement-sample.html'), html);
    const mail = T.sent[T.sent.length - 1];
    assert.strictEqual(mail.to, 'amina@example.org'); assert.strictEqual(mail.attachments.length, 1);
  });
  test('a second application with the same email is refused', () => {
    assert.ok(/already exists/.test(G.apiSubmitApplication(fullApp()).message));
  });
  test('staff log in with ID and PIN; a teller cannot approve', () => {
    assert.ok(G.apiStaffLogin(mgr.id, mgr.pin).ok); assert.ok(!G.apiStaffLogin(mgr.id, '000000').ok);
    const t = G.addStaff_('Tom Teller', 'tom@example.org', 'Teller');
    assert.strictEqual(G.apiPendingApplications(t.id, t.pin).list.length, 1);
    assert.ok(/cannot do this/.test(G.apiApproveApplication(t.id, t.pin, member.id).message));
  });
  test('a manager approves: member becomes Active with payment code C0001 and gets ID and PIN by email', () => {
    const r = G.apiApproveApplication(mgr.id, mgr.pin, member.id);
    assert.ok(r.ok, r.message);
    const m = G.findMember_(member.id);
    assert.strictEqual(m['Status'], 'Active'); assert.strictEqual(m['Payment Code'], 'C0001'); assert.ok(m['Credentials Sent']);
    const mail = T.sent[T.sent.length - 1];
    member.pin = /PIN: (\d{6})/.exec(mail.body)[1];
    assert.ok(mail.htmlBody.indexOf(member.pin) !== -1); assert.ok(m['PIN Hash'].indexOf(member.pin) === -1);
    assert.ok(/already Active/.test(G.apiApproveApplication(mgr.id, mgr.pin, member.id).message), 'cannot approve twice');
  });
  test('the member logs in and sees their account, without any PIN or hash in the reply', () => {
    const r = G.apiLogin(member.id, member.pin);
    assert.ok(r.ok, r.message);
    assert.strictEqual(r.account.paymentCode, 'C0001'); assert.strictEqual(r.account.canBorrow, false);
    assert.ok(r.account.blockers[0].indexOf('6 months') !== -1);
    const text = JSON.stringify(r);
    assert.ok(text.indexOf(member.pin) === -1 && !/[0-9a-f]{64}/.test(text));
  });
  test('after 7 months and 100,000 verified savings, the calculator approves a 250,000 loan', () => {
    const m = G.findMember_(member.id);
    G.update_('Members', m._row, { 'Joined Date': monthsAgo(7) });
    G.append_('Contributions', { 'Txn ID': 'TXN-1', 'Member ID': member.id, 'Amount': 100000, 'Type': 'Saving', 'Status': 'Verified' });
    G.append_('Contributions', { 'Txn ID': 'TXN-2', 'Member ID': member.id, 'Amount': 50000, 'Type': 'Saving', 'Status': 'Pending' });
    const acc = G.apiLogin(member.id, member.pin).account;
    assert.ok(acc.canBorrow); near(acc.savings, 100000); near(acc.limit, 300000); assert.strictEqual(acc.payments.length, 2);
    assert.deepStrictEqual(acc.rates, []);
    const c = G.apiCheckLoan(member.id, member.pin, 250000, 12).result;
    assert.ok(c.ok, c.reasons.join(' / ')); near(c.guaranteeRequired, 150000);
  });
  test('a PIN reset emails a new PIN and the old one stops working', () => {
    const r = G.apiResetMemberPin(mgr.id, mgr.pin, member.id);
    assert.ok(r.ok, r.message);
    const newPin = /PIN: (\d{6})/.exec(T.sent[T.sent.length - 1].body)[1];
    T.expireCache();
    assert.ok(!G.apiLogin(member.id, member.pin).ok); assert.ok(G.apiLogin(member.id, newPin).ok);
    member.pin = newPin;
  });
  test('a rejected application needs a reason and informs the applicant', () => {
    const r = G.apiSubmitApplication(fullApp({ fullName: 'Ben Okello', email: 'ben@example.org' }));
    assert.ok(r.ok, r.message);
    assert.ok(/give a reason/.test(G.apiRejectApplication(mgr.id, mgr.pin, r.reference, '').message));
    assert.ok(G.apiRejectApplication(mgr.id, mgr.pin, r.reference, 'Not living in the area').ok);
    assert.strictEqual(G.findMember_(r.reference)['Status'], 'Rejected');
    assert.ok(T.sent[T.sent.length - 1].body.indexOf('Not living in the area') !== -1);
  });
  test('staff search finds members by name or payment code', () => {
    assert.strictEqual(G.apiFindMember(mgr.id, mgr.pin, 'c0001').list[0].id, member.id);
    assert.strictEqual(G.apiFindMember(mgr.id, mgr.pin, 'amina').list.length, 1);
  });
  test('every action is in the audit log', () => {
    const actions = G.rows_('AuditLog').map(r => r['Action']);
    ['Setup', 'Staff added', 'Application submitted', 'Application approved', 'Member PIN reset', 'Application rejected']
      .forEach(a => assert.ok(actions.indexOf(a) !== -1, 'missing ' + a));
  });
  test('the pages render, with the coop name and settings, and the PIN never reaches them', () => {
    const idx = G.doGet({ parameter: {} }).getContent(), staff = G.doGet({ parameter: { page: 'staff' } }).getContent();
    assert.ok(idx.indexOf('"name":"Harvest Savings Cooperative"') !== -1); assert.ok(staff.indexOf('Staff log in') !== -1);
    assert.ok(G.doGet({ parameter: { page: 'apply', ref: '=MEM-1' } }).getContent().indexOf('"ref":"MEM-1"') !== -1);
    if (process.env.OUT_DIR) { fs.writeFileSync(path.join(process.env.OUT_DIR, 'index.html'), idx); fs.writeFileSync(path.join(process.env.OUT_DIR, 'staff.html'), staff); }
  });
  test('no emoji anywhere in the app files', () => {
    const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
    fs.readdirSync(SRC).forEach(f => assert.ok(!emoji.test(fs.readFileSync(path.join(SRC, f), 'utf8')), 'emoji in ' + f));
  });
}

console.log('\n' + passed + ' passed, ' + failed + ' failed\n');
process.exit(failed ? 1 : 0);
