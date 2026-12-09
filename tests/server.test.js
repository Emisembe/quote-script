// Run with: npm test   (or: TZ=UTC node --test tests/)
'use strict';
process.env.TZ = 'UTC';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createGas } = require('./fake-gas');

function fresh() {
  const g = createGas();
  g.setupSheets_();
  g.loadDemo_();
  return g;
}
const tab = (g, name) => g.__ss.getSheetByName(name);
const rows = (g, t) => g.readTable_(g.TABS[t]);
const login = (g, id = 'DEMO-1', pin = '111111') => g.__post({ action: 'login', id, pin, device: 'test' });
let n = 0;
const op = (type, data) => ({ opId: 'op-' + (++n) + '-' + Math.random().toString(36).slice(2, 7), type, data });
const iso = (d) => d.toISOString().slice(0, 10);

test('setup is safe to run twice and seeds starter data once', () => {
  const g = createGas();
  g.setupSheets_();
  const again = g.setupSheets_();
  assert.match(again, /already in place/);
  assert.equal(rows(g, 'PRODUCTS').length, 4);
  assert.equal(rows(g, 'SETTINGS').length, 10);
  assert.equal(tab(g, 'Devices').hidden, true);
});

test('new members get unique IDs and 6-digit PINs; duplicate emails are refused', () => {
  const g = fresh();
  const sh = tab(g, 'Members');
  const at = sh.getLastRow() + 1;
  sh.getRange(at, 1, 4, 14).setValues([
    ['', 'Mary One', 'mary@example.org', '', '', '', '', '', 'North', '', '', 'chicken', 100, ''],
    ['', 'Peter Two', 'MARY@example.org', '', '', '', '', '', 'North', '', '', '', '', ''],
    ['', 'Ann Three', 'mary@example.org', '', '', 'Shared email', '', '', 'North', '', '', '', '', ''],
    ['', '=HYPERLINK("x")Bad', '', '', '', '', '', '', '', '', '', '', '', '']
  ]);
  const r = g.completeNewMembers_();
  assert.equal(r.created, 3);
  assert.equal(r.problems.length, 1);
  assert.match(r.problems[0], /already belongs/);
  const m = g.getMembers_().filter((x) => !/^DEMO/.test(x.id));
  assert.equal(new Set(m.map((x) => x.id)).size, 3);
  m.forEach((x) => { assert.match(x.pin, /^[1-9]\d{5}$/); assert.equal(x.status, 'Active'); });
  assert.ok(!m.some((x) => x.name.startsWith('=')), 'formula text must be stripped');
  assert.equal(JSON.stringify(m.find((x) => x.name === 'Mary One').products), '["CHICKEN"]');
});

test('login: wrong PIN is refused without saying which part, and is throttled', () => {
  const g = fresh();
  const bad = login(g, 'DEMO-1', '999999');
  assert.equal(bad.ok, false);
  assert.equal(bad.message, 'Member ID or PIN is incorrect.');
  for (let i = 0; i < 5; i++) login(g, 'DEMO-2', '000000');
  assert.match(login(g, 'DEMO-2', '222222').message, /Too many failed attempts/);
  const ok = login(g, 'demo-1', '111111');           // ID is not case-sensitive
  assert.equal(ok.ok, true);
  assert.ok(ok.token.length >= 60);
  assert.equal(JSON.stringify(ok.data.member.products), '["CHICKEN"]');
  assert.equal(ok.data.products.length, 1, 'member sees only their own products');
  assert.ok(ok.data.inputs.every((i) => i.products.includes('CHICKEN')));
  assert.ok(!JSON.stringify(ok).includes('111111'), 'PIN is never sent back');
  const stored = rows(g, 'DEVICES')[0]['Token Hash'];
  assert.notEqual(stored, ok.token, 'only a hash of the token is stored');
});

test('sync: new batch and its first record in one go, sent twice without duplicates', () => {
  const g = fresh();
  const { token } = login(g);
  const ops = [
    op('createBatch', { batchId: 'B261208-TEST', product: 'CHICKEN', startDate: iso(new Date()), startQty: 250, notes: '=cmd' }),
    op('dailyRecord', { batchId: 'B261208-TEST', date: iso(new Date()), values: { deaths: 3, feed_kg: 12.5, avg_weight_kg: 0.05, health: 'Good', vaccine: 'Newcastle' }, notes: 'ok' })
  ];
  const r1 = g.__post({ action: 'sync', token, ops });
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.results.map((x) => x.ok), [true, true]);
  const b = rows(g, 'BATCHES').find((x) => x['Batch ID'] === 'B261208-TEST');
  assert.equal(b['Deaths'], 3);
  assert.equal(b['Current Qty'], 247);
  assert.equal(b['Total Feed (kg)'], 12.5);
  assert.equal(b['Latest Avg Weight (kg)'], 0.05);
  assert.equal(b['Notes'], 'cmd');
  assert.equal(b['Member ID'], 'DEMO-1');
  const recs = rows(g, 'RECORDS');
  assert.equal(recs.length, 6);   // 5 fields + notes
  const r2 = g.__post({ action: 'sync', token, ops });
  assert.ok(r2.results.every((x) => x.ok && x.duplicate));
  assert.equal(rows(g, 'RECORDS').length, 6);
  assert.equal(rows(g, 'BATCHES').filter((x) => x['Batch ID'] === 'B261208-TEST').length, 1);
  assert.equal(r2.data.batches.find((x) => x.id === 'B261208-TEST').currentQty, 247);
});

test('sync: bad records are refused one by one, good ones still saved', () => {
  const g = fresh();
  const { token } = login(g);
  const res = g.__post({ action: 'sync', token, ops: [
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { deaths: 1 } }),                        // feed + health missing
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { deaths: 999, feed_kg: 1, health: 'Good' } }),
    op('dailyRecord', { batchId: 'DEMO-B2', date: iso(new Date()), values: { deaths: 1, feed_kg: 1, health: 'Good' } }), // not my batch
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { deaths: 1, feed_kg: 1, health: 'Bad word' } }),
    op('createBatch', { batchId: 'B1-PIGS', product: 'PIGS', startDate: iso(new Date()), startQty: 5 }),           // not registered for pigs
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { deaths: 2, feed_kg: 20, health: 'Good' } })
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [false, false, false, false, false, true]);
  assert.match(res.results[0].message, /required/);
  assert.match(res.results[1].message, /more than the animals/);
  assert.match(res.results[2].message, /not found in your account/);
  assert.match(res.results[3].message, /unknown choice/);
  assert.match(res.results[4].message, /not registered/);
  assert.equal(res.data.batches.find((b) => b.id === 'DEMO-B1').currentQty, 298);
});

test('input request: delivered by the office is charged to the member', () => {
  const g = fresh();
  const { token } = login(g);
  const res = g.__post({ action: 'sync', token, ops: [op('inputRequest', { inputCode: 'FEED-GROW', qty: 200, batchId: 'DEMO-B1' })] });
  assert.equal(res.results[0].ok, true);
  const req = rows(g, 'REQUESTS')[0];
  assert.equal(req['Total'], 150);
  assert.equal(req['Status'], 'Requested');
  g.__select('Input Requests', [req._row]);
  g.menuDeliverRequests();
  assert.match(g.__alerts.pop(), /1 request\(s\) set to Delivered/);
  assert.equal(g.memberBalance_('DEMO-1'), -150);
  g.__select('Input Requests', [req._row]);
  g.menuDeliverRequests();
  assert.equal(g.memberBalance_('DEMO-1'), -150, 'delivering twice does not charge twice');
});

test('harvest: cannot take more than is left; final harvest closes the batch', () => {
  const g = fresh();
  const { token } = login(g, 'DEMO-3', '333333');
  const res = g.__post({ action: 'sync', token, ops: [
    op('harvest', { batchId: 'DEMO-B3', date: iso(new Date()), qty: 500 }),
    op('harvest', { batchId: 'DEMO-B3', date: iso(new Date()), qty: 20, weightKg: 44, grade: 'A', final: true })
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [false, true]);
  const b = res.data.batches.find((x) => x.id === 'DEMO-B3');
  assert.equal(b.status, 'Harvested');
  assert.equal(b.currentQty, 180);
  const again = g.__post({ action: 'sync', token, ops: [op('dailyRecord', { batchId: 'DEMO-B3', values: { deaths: 0, feed_kg: 1, health: 'Good' } })] });
  assert.match(again.results[0].message, /records are closed/);
});

test('orders: shared fairly, farmer declines, rest re-shared, delivered and paid out', () => {
  const g = fresh();
  const order = rows(g, 'ORDERS')[0];
  const r = g.allocateOrder_(order['Order ID']);
  // DEMO-B3 is ready after delivery date + 7 days, so only B1 (300 birds) and B2 (500 birds) qualify.
  let al = rows(g, 'ALLOCATIONS');
  assert.equal(al.length, 2);
  assert.equal(al.reduce((s, a) => s + a['Qty'], 0), 1500);
  const b1 = al.find((a) => a['Batch ID'] === 'DEMO-B1'), b2 = al.find((a) => a['Batch ID'] === 'DEMO-B2');
  assert.ok(Math.abs(b1['Qty'] / b2['Qty'] - 300 / 500) < 0.02, 'shares follow available stock');
  assert.ok(b1['Qty'] <= 660 && b2['Qty'] <= 1100);
  assert.equal(r.shortfall, 0);
  assert.equal(rows(g, 'ORDERS')[0]['Status'], 'Allocated');

  // member 1 declines in the app
  const { token, data } = login(g);
  assert.equal(data.allocations.length, 1);
  const dec = g.__post({ action: 'sync', token, ops: [op('allocationResponse', { allocationId: b1['Allocation ID'], accept: false })] });
  assert.equal(dec.results[0].ok, true);
  assert.equal(rows(g, 'ORDERS')[0]['Status'], 'Partly allocated');

  // re-share: the farmer who declined is not asked again; DEMO-B2 gives what it has left (max 1100 kg in total)
  const r2 = g.allocateOrder_(order['Order ID']);
  al = rows(g, 'ALLOCATIONS').filter((a) => a['Status'] !== 'Declined');
  assert.ok(al.every((a) => a['Batch ID'] === 'DEMO-B2'));
  const total = al.reduce((s, a) => s + a['Qty'], 0);
  assert.ok(total <= 1100 && total >= 1095, 'B2 is used up to its stock: ' + total);
  assert.equal(r2.shortfall, 1500 - total);
  assert.equal(rows(g, 'ORDERS')[0]['Status'], 'Partly allocated');

  // deliver: farmer credited, commission taken, batch reduced
  const msg = g.deliverOrder_(order['Order ID']);
  assert.match(msg, new RegExp('delivered: ' + total + ' kg'));
  const bal = g.memberBalance_('DEMO-2');
  assert.ok(Math.abs(bal - total * 6.5 * 0.95) < 0.05, 'credited sale minus 5% commission');
  const batch = rows(g, 'BATCHES').find((b) => b['Batch ID'] === 'DEMO-B2');
  assert.equal(batch['Current Qty'], 0);
  assert.equal(batch['Status'], 'Harvested');
  assert.equal(rows(g, 'ORDERS')[0]['Status'], 'Delivered');
  assert.throws(() => g.deliverOrder_(order['Order ID']), /already Delivered/);

  // invoice with traceability, statement, payout
  const inv = g.makeInvoice_(order['Order ID']);
  assert.match(inv.html, /Traceability/);
  assert.match(inv.html, /DEMO-B2/);
  assert.match(rows(g, 'ORDERS')[0]['Invoice Link'], /^https:/);
  g.recordPayout_('DEMO-2', 1000, 'cash');
  assert.equal(g.memberBalance_('DEMO-2'), Math.round((bal - 1000) * 100) / 100);
  const st = g.makeStatement_('DEMO-2');
  assert.match(st.html, /Payout/);
  // recalculation from raw tabs gives the same batch totals
  g.recalcAllBatches_();
  assert.equal(rows(g, 'BATCHES').find((b) => b['Batch ID'] === 'DEMO-B2')['Current Qty'], 0);
});

test('credentials email: shared address gets one email, sent only once; reset PIN logs phones out', () => {
  const g = fresh();
  g.setSetting_('App URL', 'https://example.org/app/');
  const sh = tab(g, 'Members');
  sh.getRange(sh.getLastRow() + 1, 1, 2, 14).setValues([
    ['', 'Kofi A', 'home@example.org', '', '', 'Shared email', '', '', '', '', '', '', '', ''],
    ['', 'Esi A', 'home@example.org', '', '', 'Shared email', '', '', '', '', '', '', '', '']
  ]);
  g.completeNewMembers_();
  const r = g.sendCredentials_();
  assert.equal(r.sent, 1);
  assert.equal(g.__mail.length, 1);
  assert.match(g.__mail[0].body, /2 separate logins/);
  assert.match(g.__mail[0].htmlBody, /example\.org\/app/);
  assert.equal(g.sendCredentials_().sent, 0, 'second run sends nothing');

  const { token } = login(g);
  assert.equal(g.__post({ action: 'data', token }).ok, true);
  const pin = g.resetPin_('DEMO-1');
  const after = g.__post({ action: 'data', token });
  assert.equal(after.ok, false);
  assert.equal(after.code, 'AUTH');
  assert.equal(login(g, 'DEMO-1', '111111').ok, false);
  assert.equal(login(g, 'DEMO-1', pin).ok, true);
});

test('suspended member is logged out; demo data can be removed', () => {
  const g = fresh();
  const { token } = login(g);
  const m = g.findMember_('DEMO-1');
  g.setCell_(g.TABS.MEMBERS, m.row, 'Status', 'Suspended');
  assert.equal(g.__post({ action: 'data', token }).code, 'AUTH');
  tab(g, 'Members').maxRows = 4;          // header + exactly the 3 demo rows: Sheets would refuse a plain delete
  g.removeDemo_();
  assert.equal(g.getMembers_().length, 0);
  assert.equal(rows(g, 'BATCHES').length, 0);
  assert.equal(rows(g, 'ORDERS').length, 0);
});

test('API answers bad input politely', () => {
  const g = fresh();
  assert.equal(JSON.parse(g.doPost({ postData: { contents: 'not json' } }).content).ok, false);
  assert.equal(g.__post({ action: 'nope' }).message, 'Unknown action.');
  assert.equal(g.__post({ action: 'sync', token: 'x' }).code, 'AUTH');
  assert.equal(g.__post({ action: 'ping' }).ok, true);
});

test('any currency: symbol or code, with or without cents', () => {
  const g = fresh();
  assert.equal(g.money_(1234567.5), 'USD 1,234,567.50');
  const s = rows(g, 'SETTINGS');
  const set = (k, v) => g.setCell_(g.TABS.SETTINGS, s.find((r) => r.Key === k)._row, 'Value', v);
  set('Currency', 'UGX'); set('Currency Decimals', '0'); g.__clearSettingsCache();
  assert.equal(g.money_(1234567.5), 'UGX 1,234,568');
  set('Currency', '\u20ac'); set('Currency Decimals', '2'); g.__clearSettingsCache();
  assert.equal(g.money_(-26.6), '\u20ac -26.60');
  set('Harvest Grades', 'Premium | Standard'); g.__clearSettingsCache();
  const d = login(g).data;
  assert.equal(d.coop.currency, '\u20ac');
  assert.equal(d.coop.decimals, 2);
  assert.equal(JSON.stringify(d.coop.grades), '["Premium","Standard"]');
});

test('upgrade: setup adds new setting keys without touching existing values', () => {
  const g = fresh();
  const sh = tab(g, 'Settings');
  const r = rows(g, 'SETTINGS').find((x) => x.Key === 'Harvest Grades');
  sh.deleteRow(r._row);                                    // an older Sheet without this key
  g.setCell_(g.TABS.SETTINGS, rows(g, 'SETTINGS').find((x) => x.Key === 'Currency')._row, 'Value', 'KES');
  const msg = g.setupSheets_();
  assert.match(msg, /Added settings: Harvest Grades/);
  g.__clearSettingsCache();
  assert.equal(g.getSetting_('Currency'), 'KES');
  assert.equal(g.getSetting_('Harvest Grades'), 'A|B|C');
});

test('setup warns when Sheet and script time zones differ', () => {
  const g = fresh();
  g.__ss.tz = 'Africa/Nairobi';
  assert.match(g.setupSheets_(), /time zone/);
});

test('delivery uses the corrected quantity and the current order price', () => {
  const g = fresh();
  const order = rows(g, 'ORDERS')[0];
  g.allocateOrder_(order['Order ID']);
  const a = rows(g, 'ALLOCATIONS').find((x) => x['Batch ID'] === 'DEMO-B1');
  g.setCell_(g.TABS.ALLOCATIONS, a._row, 'Qty', 220);        // farmer delivered only 220 kg
  g.setCell_(g.TABS.ORDERS, order._row, 'Price per Unit', 7); // price renegotiated
  g.deliverOrder_(order['Order ID']);
  const after = rows(g, 'ALLOCATIONS').find((x) => x['Batch ID'] === 'DEMO-B1');
  assert.equal(after['Value'], 1540);
  assert.equal(after['Est. Heads'], 100);                     // 220 kg / 2.2 kg target weight
  const b1 = rows(g, 'BATCHES').find((b) => b['Batch ID'] === 'DEMO-B1');
  assert.equal(b1['Current Qty'], 200);
  const sale = rows(g, 'LEDGER').find((l) => l['Member ID'] === 'DEMO-1' && l['Type'] === 'Sale');
  assert.equal(sale['Amount'], 1540);
});
