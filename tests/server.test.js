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
  assert.equal(rows(g, 'PRODUCTS').length, 7);
  assert.equal(rows(g, 'SETTINGS').length, 9);
  assert.equal(rows(g, 'TEXTS').length, Object.keys(g.DEFAULT_APP_TEXTS).length);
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
    op('dailyRecord', { batchId: 'B261208-TEST', date: iso(new Date()), values: { loss: 3, feed_kg: 12.5, avg_weight_kg: 0.05, health: 'Good', vaccine: 'Newcastle' }, notes: 'ok' })
  ];
  const r1 = g.__post({ action: 'sync', token, ops });
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.results.map((x) => x.ok), [true, true]);
  const b = rows(g, 'BATCHES').find((x) => x['Batch ID'] === 'B261208-TEST');
  assert.equal(b['Losses'], 3);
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
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { loss: 1 } }),                        // feed + health missing
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { loss: 999, feed_kg: 1, health: 'Good' } }),
    op('dailyRecord', { batchId: 'DEMO-B2', date: iso(new Date()), values: { loss: 1, feed_kg: 1, health: 'Good' } }), // not my batch
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { loss: 1, feed_kg: 1, health: 'Bad word' } }),
    op('createBatch', { batchId: 'B1-PIGS', product: 'PIGS', startDate: iso(new Date()), startQty: 5 }),           // not registered for pigs
    op('dailyRecord', { batchId: 'DEMO-B1', date: iso(new Date()), values: { loss: 2, feed_kg: 20, health: 'Good' } })
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [false, false, false, false, false, true]);
  assert.match(res.results[0].message, /required/);
  assert.match(res.results[1].message, /^Deaths \(999\) is more than what is left/);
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
    op('harvest', { batchId: 'DEMO-B3', date: iso(new Date()), units: 500, output: 1000 }),
    op('harvest', { batchId: 'DEMO-B3', date: iso(new Date()), units: 10, output: 23.5, grade: 'A', forSale: true }),
    op('harvest', { batchId: 'DEMO-B3', date: iso(new Date()), qty: 20, weightKg: 44, final: true })   // an older phone
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [false, true, true]);
  assert.match(res.results[0].message, /only have 200 left/);
  const b = res.data.batches.find((x) => x.id === 'DEMO-B3');
  assert.equal(b.status, 'Harvested');
  assert.equal(b.currentQty, 170);
  assert.equal(b.unitsRemoved, 30);
  assert.equal(b.outputHarvested, 67.5);
  assert.equal(b.outputForSale, 23.5, 'only the harvest marked for sale goes to the store');
  const h = rows(g, 'HARVESTS').filter((x) => x['Batch ID'] === 'DEMO-B3');
  assert.equal(h[0]['Grade'], 'A');
  assert.equal(h[0]['Sale Unit'], 'kg');
  const again = g.__post({ action: 'sync', token, ops: [op('dailyRecord', { batchId: 'DEMO-B3', values: { loss: 0, feed_kg: 1, health: 'Good' } })] });
  assert.match(again.results[0].message, /records are closed/);
});

test('orders: shared fairly, farmer declines, rest re-shared, delivered and paid out', () => {
  const g = fresh();
  const order = rows(g, 'ORDERS')[0];
  assert.equal(order['Product'], 'CHICKEN');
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
  const d = login(g).data;
  assert.equal(d.coop.currency, '\u20ac');
  assert.equal(d.coop.decimals, 2);
  assert.equal(JSON.stringify(d.products[0].grades), '["A","B"]', 'grades come from each product');
});

test('upgrade: setup adds new setting keys without touching existing values', () => {
  const g = fresh();
  const sh = tab(g, 'Settings');
  const r = rows(g, 'SETTINGS').find((x) => x.Key === 'Contact Phone');
  sh.deleteRow(r._row);                                    // an older Sheet without this key
  g.setCell_(g.TABS.SETTINGS, rows(g, 'SETTINGS').find((x) => x.Key === 'Currency')._row, 'Value', 'KES');
  const t = rows(g, 'TEXTS').find((x) => x.Key === 'log_in');
  g.setCell_(g.TABS.TEXTS, t._row, 'Your Text', 'Ingia');      // own wording
  tab(g, 'App Texts').deleteRow(rows(g, 'TEXTS').find((x) => x.Key === 'nav_home')._row);   // a key from a newer version
  const msg = g.setupSheets_();
  assert.match(msg, /Added settings: Contact Phone/);
  assert.match(msg, /Added 1 app text/);
  g.__clearSettingsCache();
  assert.equal(g.getSetting_('Currency'), 'KES');
  assert.equal(rows(g, 'TEXTS').find((x) => x.Key === 'log_in')['Your Text'], 'Ingia', 'own wording is kept');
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
  assert.equal(after['Est. Units'], 100);                     // 220 kg / 2.2 kg per bird
  const b1 = rows(g, 'BATCHES').find((b) => b['Batch ID'] === 'DEMO-B1');
  assert.equal(b1['Current Qty'], 200);
  const sale = rows(g, 'LEDGER').find((l) => l['Member ID'] === 'DEMO-1' && l['Type'] === 'Sale');
  assert.equal(sale['Amount'], 1540);
});

// ---- any kind of product --------------------------------------------------------------------
const loginAs = (g, id, pin) => { const r = login(g, id, pin); assert.equal(r.ok, true, r.message); return r; };
const batch = (g, id) => rows(g, 'BATCHES').find((b) => b['Batch ID'] === id);
const order = (g, id) => rows(g, 'ORDERS').find((o) => o['Order ID'] === id);

test('mushrooms (Yield): daily picking goes to the store, bags stay, order is filled from the store', () => {
  const g = fresh();
  const { token, data } = loginAs(g, 'DEMO-5', '555555');
  const mush = data.products.find((p) => p.code === 'MUSHROOM');
  assert.equal(mush.kind, 'Yield');
  assert.equal(mush.saleUnit, 'kg');
  assert.equal(mush.lossLabel, 'Bags spoiled');
  assert.equal(JSON.stringify(mush.grades), '["Premium","Standard"]');
  const res = g.__post({ action: 'sync', token, ops: [
    op('dailyRecord', { batchId: 'DEMO-B6', date: iso(new Date()), values: { output: 12.5, loss: 4, humidity_pct: 85 } }),
    op('harvest', { batchId: 'DEMO-B6', date: iso(new Date()), units: 0, output: 3, grade: 'Standard', forSale: false, notes: 'home use' })
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [true, true], JSON.stringify(res.results));
  let b = batch(g, 'DEMO-B6');
  assert.equal(b['Current Qty'], 196, 'spoiled bags are lost; picking does not reduce bags');
  assert.equal(b['Output Harvested'], 46 + 12.5 + 3);
  assert.equal(b['Output For Sale'], 46 + 12.5);
  const picked = rows(g, 'HARVESTS').filter((h) => h['Batch ID'] === 'DEMO-B6' && h['Notes'] === 'From the daily record');
  assert.equal(picked.length, 1);
  assert.equal(picked[0]['Output Qty'], 12.5);
  // A buyer orders 50 kg: 58.5 kg are in store, so it is shared from the store only.
  g.setCell_(g.TABS.ORDERS, order(g, 'DEMO-ORD2')._row, 'Quantity', 50);
  const r = g.allocateOrder_('DEMO-ORD2');
  assert.equal(r.fromStore, 50);
  assert.equal(r.shortfall, 0);
  const a = rows(g, 'ALLOCATIONS').find((x) => x['Order ID'] === 'DEMO-ORD2');
  assert.equal(a['Source'], 'Harvested');
  assert.equal(a['Est. Units'], '');
  // the same produce cannot be promised twice
  g.appendRows_(g.TABS.ORDERS, [['ORD-SECOND', new Date(), 'DEMO-BUY', 'Fresh Market Ltd (demo)', 'MUSHROOM', 20, 'kg', 4, 80, new Date(), 'Open', 0, '', '']]);
  const r2 = g.allocateOrder_('ORD-SECOND');
  assert.equal(r2.fromStore, 8, 'only what is left in store: 58.5 - 50, whole kg');
  g.deliverOrder_('DEMO-ORD2');
  b = batch(g, 'DEMO-B6');
  assert.equal(b['Output Sold'], 50);
  assert.equal(b['Current Qty'], 196, 'selling from the store does not touch the bags');
  assert.equal(b['Status'], 'Active');
  assert.ok(Math.abs(g.memberBalance_('DEMO-5') - 50 * 4 * 0.95) < 0.01);
  assert.match(g.makeInvoice_('DEMO-ORD2').html, /Harvested produce/);
  // recalculation from the raw tabs gives the same totals
  g.recalcAllBatches_();
  const re = batch(g, 'DEMO-B6');
  assert.equal(re['Output For Sale'], 58.5);
  assert.equal(re['Output Sold'], 50);
  assert.equal(re['Losses'], 4);
  assert.equal(re['Current Qty'], 196);
});

test('shelf life: produce older than the product\'s Shelf Life Days is not offered to buyers', () => {
  const g = fresh();
  // Mushroom shelf life is 4 days: move the demo pickings 10 days back.
  rows(g, 'HARVESTS').filter((h) => h['Batch ID'] === 'DEMO-B6').forEach((h) => {
    const d = new Date(); d.setDate(d.getDate() - 10);
    g.setCell_(g.TABS.HARVESTS, h._row, 'Harvest Date', d);
  });
  const r = g.allocateOrder_('DEMO-ORD2');
  assert.equal(r.created, 0);
  assert.match(r.message, /No farmer has Oyster mushrooms in store/);
  // Empty shelf life = produce keeps (e.g. grain): then it is offered again.
  const p = rows(g, 'PRODUCTS').find((x) => x.Code === 'MUSHROOM');
  g.setCell_(g.TABS.PRODUCTS, p._row, 'Shelf Life Days', '');
  assert.equal(g.allocateOrder_('DEMO-ORD2').fromStore, 30);
});

test('cabbages (Stock, sold by head): store first, then the field; plants removed on delivery', () => {
  const g = fresh();
  const { token, data } = loginAs(g, 'DEMO-4', '444444');
  const cab = data.products.find((p) => p.code === 'CABBAGE');
  assert.equal(cab.kind, 'Stock');
  assert.equal(cab.saleUnit, 'head');
  assert.equal(cab.perUnit, 0.9);
  const res = g.__post({ action: 'sync', token, ops: [
    op('dailyRecord', { batchId: 'DEMO-B5', date: iso(new Date()), values: { loss: 20, activity: 'Weeding', pests: 'Few', rain_mm: 4 } }),
    op('harvest', { batchId: 'DEMO-B5', date: iso(new Date()), units: 100, output: 95, grade: 'Grade 1', forSale: true })
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [true, true], JSON.stringify(res.results));
  let b = batch(g, 'DEMO-B5');
  assert.equal(b['Current Qty'], 1500 - 20 - 100);
  const r = g.allocateOrder_('DEMO-ORD3');                 // 800 heads
  assert.equal(r.fromStore, 95, 'harvested heads in store are sold first');
  assert.equal(r.fromFarms, 705);
  const live = rows(g, 'ALLOCATIONS').find((a) => a['Order ID'] === 'DEMO-ORD3' && a['Source'] === 'Live');
  assert.equal(live['Est. Units'], Math.ceil(705 / 0.9), 'plants needed for 705 heads');
  g.deliverOrder_('DEMO-ORD3');
  b = batch(g, 'DEMO-B5');
  assert.equal(b['Units Removed'], 100 + Math.ceil(705 / 0.9));
  assert.equal(b['Output Sold'], 800);
  assert.equal(b['Output For Sale'] - b['Output Sold'], 0, 'nothing left in store');
  g.recalcAllBatches_();
  const re = batch(g, 'DEMO-B5');
  assert.equal(re['Current Qty'], b['Current Qty']);
  assert.equal(re['Output Sold'], 800);
});

test('a product the office adds itself (honey in jars) works without code changes', () => {
  const g = fresh();
  g.appendRows_(g.TABS.PRODUCTS, [['HONEY', 'Forest honey', 'Yield', 'hives', 'jar', 20, '', 365, 'Hives lost', '', 'No', 'Yes']]);
  g.appendRows_(g.TABS.FIELDS, [
    ['HONEY', 'output', 'Jars filled today', 'number', 'jars', 'No', '', 1],
    ['HONEY', 'loss', 'Hives lost or absconded', 'number', 'hives', 'No', '', 2],
    ['HONEY', 'bees', 'Bee activity', 'select', '', 'Yes', 'Strong|Weak', 3]
  ]);
  const m = g.findMember_('DEMO-5');
  g.setCell_(g.TABS.MEMBERS, m.row, 'Products', 'MUSHROOM,EGGS,HONEY');
  const { token, data } = loginAs(g, 'DEMO-5', '555555');
  const honey = data.products.find((p) => p.code === 'HONEY');
  assert.equal(honey.saleUnit, 'jar');
  assert.equal(honey.fields.length, 3);
  const res = g.__post({ action: 'sync', token, ops: [
    op('createBatch', { batchId: 'B-HONEY-01', product: 'HONEY', startDate: iso(new Date()), startQty: 12 }),
    op('dailyRecord', { batchId: 'B-HONEY-01', date: iso(new Date()), values: { output: 40, bees: 'Strong' } })
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [true, true], JSON.stringify(res.results));
  const b = batch(g, 'B-HONEY-01');
  assert.equal(b['Expected Ready'], '', 'no cycle days: no ready date');
  assert.equal(b['Output For Sale'], 40);
  g.appendRows_(g.TABS.ORDERS, [['ORD-HONEY', new Date(), '', 'Hotel', 'HONEY', 30, 'jar', 9, 270, new Date(), 'Open', 0, '', '']]);
  assert.equal(g.allocateOrder_('ORD-HONEY').fromStore, 30);
  g.appendRows_(g.TABS.ORDERS, [['ORD-WRONG', new Date(), '', 'Hotel', 'HONEY', 5, 'kg', 9, 45, new Date(), 'Open', 0, '', '']]);
  assert.throws(() => g.allocateOrder_('ORD-WRONG'), /is in "kg" but Forest honey is sold in "jar"/);
});

test('eggs: trays collected every day become stock for sale; losses reduce the hens', () => {
  const g = fresh();
  const { token } = loginAs(g, 'DEMO-5', '555555');
  const res = g.__post({ action: 'sync', token, ops: [
    op('createBatch', { batchId: 'B-EGGS-01', product: 'EGGS', startDate: iso(new Date()), startQty: 500 }),
    op('dailyRecord', { batchId: 'B-EGGS-01', date: iso(new Date()), values: { output: 14, loss: 2, feed_kg: 55, broken: 6 } }),
    op('dailyRecord', { batchId: 'B-EGGS-01', date: iso(new Date()), values: { loss: 1, feed_kg: 55 } })     // trays are required
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [true, true, false]);
  assert.match(res.results[2].message, /"Trays collected today" is required/);
  const b = batch(g, 'B-EGGS-01');
  assert.equal(b['Current Qty'], 498);
  assert.equal(b['Output For Sale'], 14);
  assert.equal(b['Total Feed (kg)'], 55);
});

test('organic batch: a non-organic input is accepted but flagged for the office', () => {
  const g = fresh();
  const { token } = login(g);
  const res = g.__post({ action: 'sync', token, ops: [
    op('inputRequest', { inputCode: 'ANTIBIO', qty: 2, batchId: 'DEMO-B1', notes: 'vet visit' }),
    op('inputRequest', { inputCode: 'FEED-GROW', qty: 10, batchId: 'DEMO-B1' })
  ] });
  assert.deepEqual(res.results.map((x) => x.ok), [true, true]);
  const req = rows(g, 'REQUESTS');
  assert.match(req[0]['Notes'], /^Warning: Antibiotic treatment \(vet only\) is not organic-approved, but batch DEMO-B1 is organic\. vet visit$/);
  assert.equal(req[1]['Notes'], '');
});

test('app texts: the office\'s own wording replaces the English on phones and in server messages', () => {
  const g = fresh();
  const set = (k, v) => g.setCell_(g.TABS.TEXTS, rows(g, 'TEXTS').find((x) => x.Key === k)._row, 'Your Text', v);
  set('srv_wrong', 'Nambari au PIN si sahihi.');
  set('nav_home', 'Nyumbani');
  set('srv_loss_too_many', '{loss}: {n} > {left}');
  g.__clearSettingsCache();
  assert.equal(login(g, 'DEMO-1', '999999').message, 'Nambari au PIN si sahihi.');
  const { token, data } = login(g);
  assert.equal(data.texts.nav_home, 'Nyumbani');
  assert.equal(data.texts.log_in, undefined, 'only changed texts are sent');
  const r = g.__post({ action: 'sync', token, ops: [op('dailyRecord', { batchId: 'DEMO-B1', values: { loss: 900, feed_kg: 1, health: 'Good' } })] });
  assert.equal(r.results[0].message, 'Deaths: 900 > 300');
});

test('app texts: Texts.gs is in step with docs/texts.js, and every text the app uses exists', () => {
  const { loadTexts, render } = require('../tools/sync-texts');
  const fs = require('fs'), path = require('path');
  const gs = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Texts.gs'), 'utf8');
  assert.equal(gs, render(loadTexts()), 'run: node tools/sync-texts.js');
  const texts = loadTexts();
  const app = fs.readFileSync(path.join(__dirname, '..', 'docs', 'app.js'), 'utf8');
  const used = [...app.matchAll(/\b[TE]\('([a-zA-Z0-9_]+)'\s*[,)]/g)].map((m) => m[1]);
  assert.ok(used.length > 80, 'app uses T() for its texts: ' + used.length);
  const missing = [...new Set(used)].filter((k) => !(k in texts));
  assert.deepEqual(missing, []);
  const g = createGas();
  const serverKeys = ['Api.gs', 'Auth.gs', 'Production.gs'].flatMap((f) =>
    [...fs.readFileSync(path.join(__dirname, '..', 'apps-script', f), 'utf8').matchAll(/tr(?:Err)?_\('([a-zA-Z0-9_]+)'\s*[,)]/g)].map((m) => m[1]));
  assert.deepEqual([...new Set(serverKeys)].filter((k) => !(k in g.DEFAULT_APP_TEXTS)), []);
});

test('money: other entries (fees, share capital, bonus) from the menu; system types are refused', () => {
  const g = fresh();
  const m = g.findMember_('DEMO-1');
  g.__select('Members', [m.row]);
  g.__prompts([['OK', 'Share capital'], ['OK', '-50'], ['OK', 'Year 1 shares']]);
  g.menuOtherEntry();
  assert.match(g.__alerts.pop(), /New balance: USD -50\.00/);
  g.__prompts([['OK', 'Bonus'], ['OK', '12.5'], ['CANCEL', '']]);
  g.menuOtherEntry();
  assert.equal(g.memberBalance_('DEMO-1'), -37.5);
  const l = rows(g, 'LEDGER').find((x) => x.Type === 'Share capital');
  assert.equal(l.Notes, 'Year 1 shares');
  assert.throws(() => g.recordLedgerEntry_('DEMO-1', 'Sale', 10, ''), /made by the system/);
  assert.throws(() => g.recordLedgerEntry_('DEMO-1', 'Fee', 0, ''), /other than zero/);
  const { data } = login(g);
  assert.equal(data.account.balance, -37.5);
  assert.equal(data.account.entries[0].type, 'Bonus');
});

test('dashboard: one row per product with kind, sale unit and store figures', () => {
  const g = fresh();
  const sh = tab(g, 'Dashboard');
  const head = sh.data.find((r) => r && r[0] === 'Product');
  assert.equal(head.length, 13);
  assert.ok(head.includes('In store for sale'));
  const mush = sh.data.find((r) => r && r[0] === 'MUSHROOM');
  assert.match(mush[1], /INDEX\('Product Types'!C:C/);
  assert.match(mush[9], /'Batches'!P:P/, 'In store uses the Output For Sale column');
});
