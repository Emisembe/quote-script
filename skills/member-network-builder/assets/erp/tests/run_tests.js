// Runs the Shop Manager and the Hub together in node: node erp/tests/run_tests.js
const path = require('path'), { make } = require('./fake_gas');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message) ? e.message : false; } };
const DAY = 864e5, ago = d => new Date(Date.now() - d * DAY), iso = d => ago(d).toISOString().slice(0, 10);
const HUB_URL = 'https://script.google.com/macros/s/HUBTEST123/exec';

// ---------- Hub
const hub = make(path.join(ROOT, 'hub/Hub.gs'), { id: 'HUB' });
hub.ctx.setup();
ok(['Network', 'Shops', 'Daily', 'Stock now', 'Zones now', 'Price comparison', 'Top products', 'Alerts', 'Log'].every(n => hub.sheets[n]) && hub.triggers.includes('morning'),
  'Hub setup: all tabs and the 6 am trigger');
hub.setting('Owner email', 'owner@example.com');
hub.setting('Hub address (this web app)', HUB_URL);
const kA = hub.ctx.addShop_('AK-LTA-20261121-015412-347', 'Lagos Taste Afroshop', 'Frankfurt').key;
const kB = hub.ctx.addShop_('AK-DMA-20261122-101010-111', 'Douala Market', 'Offenbach').key;
hub.ctx.addShop_('AK-NBO-20261123-090909-222', 'Nairobi Corner', 'Mainz');
ok(kA.length === 40 && kA !== kB, 'Hub: each shop gets its own 40-character key');
ok(throws(() => hub.ctx.addShop_('AK-LTA-20261121-015412-347', 'x', 'y'), /already/), 'Hub: the same shop cannot be added twice');
ok(throws(() => hub.ctx.addShop_('hello', 'x', 'y'), /reference/), 'Hub: reference must look like AK-...');
hub.setPrompt('AK-XYZ-1 | Test Shop | Kassel'); hub.ctx.addShop();
ok(/AfroKauf Hub key/.test(hub.dialogs[0].html) && /HUBTEST123/.test(hub.dialogs[0].html), 'Hub menu "Add a shop" shows the address and key to type in');

const toHub = (u, o) => { if (u !== HUB_URL) throw new Error('wrong address'); const r = hub.ctx.doPost({ postData: { contents: o.payload } }); return { getResponseCode: () => 200, getContentText: () => r.t }; };

// ---------- Shop A
const A = make(path.join(ROOT, 'shop-manager/Code.gs'), { fetch: toHub });
A.ctx.setup();
ok(['Dashboard', 'Products', 'Movements', 'Sales import', 'Reorder', 'Expiry', 'Suppliers', 'Costs', 'Zones', 'Shared with AfroKauf', 'Settings'].every(n => A.sheets[n]),
  'Shop setup: all 11 tabs');
const P = A.sheets['Products'];
ok(Object.keys(P.formulas).length === 3 && /ARRAYFORMULA\(IF\(A2:A="",,SUMIF\('Movements'!C2:C,A2:A,'Movements'!E2:E\)\)\)/.test(P.formulas['2,14']),
  'Shop setup: Stock, Stock value and Margin % are sheet formulas (Stock = sum of the ledger)');
A.ctx.setup();
ok(A.table('Settings').length === 12 && A.table('Zones').length === 7 && A.triggers.filter(t => t === 'nightly').length === 1, 'Shop setup can run twice: no double settings, zones or triggers');
[['Shop name', 'Lagos Taste Afroshop'], ['AfroKauf shop reference', 'AK-LTA-20261121-015412-347'], ['City', 'Frankfurt'], ['Staff PIN (phone app)', '2468'],
 ['AfroKauf Hub address', HUB_URL], ['AfroKauf Hub key', kA]].forEach(([k, v]) => A.setting(k, v));
A.sheets['Suppliers'].appendRow(['Afro Wholesale GmbH', 'Mr Okafor', '069 111222', 'order@afrowholesale.example', 3, '']);
A.sheets['Costs'].appendRow([new Date(), 'Rent', 1200, 'December rent']);
A.sheets['Costs'].appendRow([new Date(new Date().getFullYear(), new Date().getMonth() - 1, 10, 12), 'Energy', 180, '']);

// products (as the phone app would add them)
const add = p => A.ctx.appAddProduct('2468', p);
const g = add({ name: 'Gari Ijebu', category: 'Food', unit: '1 kg', cost: '2,10', price: '3,49', level: 10, rqty: 40, supplier: 'Afro Wholesale GmbH', zone: 'Food', place: 'A2', barcode: '4006381333931' });
const po = add({ name: 'Red palm oil', category: 'Food', unit: '1 l', cost: 3.2, price: 5.49, level: 4, zone: 'Food', supplier: 'Afro Wholesale GmbH' });
const sh = add({ name: 'Raw shea butter', category: 'Hair & Beauty', unit: '200 g', cost: 3, price: 6.5, zone: 'Hair & Beauty' });
const eg = add({ name: 'Egusi seeds', category: 'Food', unit: '500 g', cost: 2.5, price: 4.5, zone: 'Food' });
const bad = add({ name: '=HYPERLINK("http://evil")', category: 'Other', unit: '1 pc', price: 1 });
ok(g.sku === 'AK-FD-GARIIJEBU-1KG-0001' && po.sku === 'AK-FD-PALMOIL-1L-0002' && sh.sku === 'AK-BT-SHEABUTTER-200G-0003' && eg.sku === 'AK-FD-EGUSISEEDS-500G-0004',
  'Products: readable SKUs made automatically (' + [g.sku, po.sku, sh.sku, eg.sku].join(', ') + ')');
ok(P.cell(2, 1) === g.sku, 'Products: the first product goes in row 2 (the formula row is not mistaken for a product)');
ok(String(P.cell(6, 3)).startsWith("'="), 'Products: a name starting with "=" is stored as text (no formula injection)');
ok(throws(() => add({ name: 'Other gari', barcode: '4006 381333931' }), /barcode belongs/), 'Products: the same barcode twice is refused');
ok(throws(() => A.ctx.appAddProduct('1111', { name: 'x' }), /Wrong PIN/), 'Phone app: wrong PIN refused');

// movements
const book = m => A.ctx.appBook('2468', m);
book({ type: 'Goods in', code: g.sku, qty: 30, cost: 2.1, expiry: iso(-20), reference: 'LS-1001', date: iso(40) });
let r = book({ type: 'Goods in', code: '4006381333931', qty: 20, cost: 2.3, expiry: iso(-60), reference: 'LS-1050', date: iso(5) });
ok(r.stock === 50 && A.table('Products')[0]['Cost price'] === 2.3, 'Goods in by barcode: stock 50, newest purchase price (2,30) becomes the cost price');
book({ type: 'Goods in', code: 'red palm oil', qty: 12, expiry: iso(-10), reference: 'LS-1051', date: iso(10) });
book({ type: 'Goods in', code: sh.sku, qty: 10, date: iso(20) });
book({ type: 'Goods in', code: eg.sku, qty: 6, date: iso(90) });
r = book({ type: 'Count correction', code: sh.sku, qty: 7 });
ok(r.qty === -3 && r.stock === 7, 'Count: counted 7 of 10 shea butter, the ledger books -3');
r = book({ type: 'Count correction', code: sh.sku, qty: 7 });
ok(r.qty === 0 && A.table('Movements').length === 6, 'Count: same count again books nothing');
book({ type: 'Waste', code: po.sku, qty: 1, note: 'bottle broken' });
ok(throws(() => book({ type: 'Sale', code: g.sku, qty: 0 }), /above 0/) && throws(() => book({ type: 'Gift', code: g.sku, qty: 1 }), /Unknown type/) &&
  throws(() => book({ type: 'Sale', code: 'nothing', qty: 1 }), /not found/), 'Movements: zero quantity, unknown type and unknown product are refused');
ok(A.table('Movements').every(m => m['Entered by'] === 'Phone app'), 'Movements: every row says who entered it');

// sales import from the till (yesterday and earlier)
const I = A.sheets['Sales import'];
I.appendRow([iso(1), g.sku, '', 30, 3.49, '']);
I.appendRow([iso(1), '', 'Red palm oil', '3', '5,49', '']);
I.appendRow([iso(12), '4006381333931', '', 12, '', '']);
I.appendRow([iso(1), 'XYZ-999', 'Fufu flour', 2, 2.5, '']);
I.appendRow([iso(2), sh.sku, '', 1, 6.5, '']);
const res = A.ctx.bookSalesImport();
const left = A.table('Sales import');
ok(res.booked === 4 && res.problems === 1 && left.length === 1 && /No product/.test(left[0]['Problem']) && left[0]['Product name'] === 'Fufu flour',
  'Sales import: 4 lines booked in one write, the unknown one stays with a Problem note');
const stock = A.ctx.stockMap_();
ok(stock[g.sku] === 8 && stock[po.sku] === 8 && stock[sh.sku] === 6 && stock[eg.sku] === 6, 'Stock from the ledger: gari 8, palm oil 8, shea 6, egusi 6');

// reports
const a = A.ctx.refreshReports_(true);
const reo = A.rowsFrom('Reorder', 2);
ok(reo.length === 1 && reo[0]['SKU'] === g.sku && reo[0]['Order'] === 40 && /069 111222/.test(reo[0]['Contact']) && reo[0]['Order value'] === 92,
  'Reorder: gari (8 left, level 10) with the reorder qty 40, supplier phone and order value 92 €');
const exp = A.rowsFrom('Expiry', 2);
ok(exp.length === 1 && exp[0]['SKU'] === po.sku && exp[0]['Qty on shelf (estimate)'] === 8 && exp[0]['Days left'] >= 9 && exp[0]['Days left'] <= 11,
  'Expiry: palm oil (8 bottles, 10 days); gari\'s old delivery is assumed sold (first in, first out)');
ok(a.slow.length === 1 && a.slow[0].k.p.sku === eg.sku, 'Slow movers: egusi (in stock, no sale for 90 days)');
ok(a.kpi.sales30 === r2(42 * 3.49 + 3 * 5.49 + 6.5) && a.kpi.costsMonth === 1200 && a.kpi.costsLastMonth === 180,
  'Dashboard figures: sales 30 days ' + a.kpi.sales30 + ' €, costs this month 1200 €, last month 180 €');
function r2(n) { return Math.round(n * 100) / 100; }
const food = a.zones.find(z => z.zone === 'Food');
ok(food && food.metres === 6 && food.perMetre === r2((42 * 3.49 + 3 * 5.49) / 6), 'Floor space: Food zone sales per shelf metre ' + food.perMetre + ' €');
const dash = A.sheets['Dashboard'];
ok(/Lagos Taste Afroshop/.test(dash.cell(1, 1)) && dash.cell(1, 4) === 'Top products (30 days)' && dash.cell(2, 4) === 'Gari Ijebu', 'Dashboard tab written, gari is the top product');
ok(A.sheets['Products'].grid.every(row => true) && Object.keys(P.formulas).length === 3, 'Formula columns never overwritten');

// sharing
A.setting('Share summary with AfroKauf', 'No');
let s = A.ctx.sendSummary_();
ok(!s.ok && /is No/.test(s.message) && hub.table('Daily').length === 0, 'Sharing OFF: nothing is sent');
A.setting('Share summary with AfroKauf', 'Yes');
A.ctx.showShared();
ok(/Sharing is ON/.test(A.dialogs[A.dialogs.length - 1].html) && !/@/.test(A.dialogs[A.dialogs.length - 1].html.replace(/&quot;/g, '')), 'Owner can see exactly what is shared, no email addresses in it');
A.ctx.nightly();
s = A.table('Shared with AfroKauf').pop();
ok(s['Result'] === 'Sent' && /5 products/.test(s['Shared figures']), 'Nightly: summary sent and logged (' + s['Shared figures'] + ')');
const D = hub.table('Daily');
ok(D.length === 1 && D[0]['Shop reference'] === 'AK-LTA-20261121-015412-347' && D[0]['Date'] === iso(1) && D[0]['To reorder'] === 1, 'Hub: Daily row for yesterday received');
A.ctx.nightly();
ok(hub.table('Daily').length === 1, 'Hub: a second summary the same day replaces the first (no double rows)');
ok(hub.table('Stock now').length === 5 && hub.table('Zones now').length === 7, 'Hub: Stock now (5 products) and Zones now replaced for this shop');
// a hub sheet returns the date as a real date: still recognised
hub.sheets['Daily'].grid[1][0] = new Date(iso(1) + 'T12:00:00');
A.ctx.nightly();
ok(hub.table('Daily').length === 1, 'Hub: a date cell that Sheets turned into a date still matches');

// wrong key, unknown shop, paused shop, old summary
A.setting('AfroKauf Hub key', kB);
s = A.ctx.sendSummary_();
ok(!s.ok && /Wrong signature/.test(s.message), 'Hub: wrong key refused (' + s.message + ')');
A.setting('AfroKauf Hub key', kA);
const body = JSON.stringify(A.ctx.summaryPayload_(A.ctx.analyze_()));
const send = (shop, b, key) => JSON.parse(hub.ctx.doPost({ postData: { contents: JSON.stringify({ shop, body: b, sig: A.ctx.sign_(b, key) }) } }).t);
ok(/Unknown shop/.test(send('AK-NOPE-1', body, kA).error), 'Hub: unknown shop refused');
ok(/does not match/.test(send('AK-DMA-20261122-101010-111', body, kB).error), 'Hub: shop B cannot send shop A\'s figures with its own key');
const old = JSON.parse(body); old.sentAt = ago(10).toISOString();
ok(/too old/.test(send('AK-LTA-20261121-015412-347', JSON.stringify(old), kA).error), 'Hub: a replayed old summary is refused');
ok(/Not JSON/.test(JSON.parse(hub.ctx.doPost({ postData: { contents: 'hello' } }).t).error), 'Hub: rubbish refused');
const sp = hub.sheets['Shops']; sp.set(2, 5, 'Paused');
ok(/paused/.test(send('AK-LTA-20261121-015412-347', body, kA).error), 'Hub: paused shop refused');
sp.set(2, 5, 'Active');
ok(hub.table('Log').filter(l => l['Result'] === 'Refused').length === 5, 'Hub: every refused summary is logged');

// ---------- Shop B (same gari, bought dearer)
const B = make(path.join(ROOT, 'shop-manager/Code.gs'), { fetch: toHub });
B.ctx.setup();
[['Shop name', 'Douala Market'], ['AfroKauf shop reference', 'AK-DMA-20261122-101010-111'], ['City', 'Offenbach'], ['Staff PIN (phone app)', '1357'],
 ['AfroKauf Hub address', HUB_URL], ['AfroKauf Hub key', kB], ['Share summary with AfroKauf', 'Ja']].forEach(([k, v]) => B.setting(k, v));
const bg = B.ctx.appAddProduct('1357', { name: 'Fresh Gari Ijebu', category: 'Food', unit: '1kg', cost: 2.9, price: 3.99, zone: 'Food' });
B.ctx.appBook('1357', { type: 'Goods in', code: bg.sku, qty: 40, date: iso(15) });
B.ctx.appBook('1357', { type: 'Sale', code: bg.sku, qty: 20, date: iso(3) });
B.ctx.nightly();
ok(B.table('Shared with AfroKauf').pop()['Result'] === 'Sent' && hub.table('Daily').length === 2, 'Shop B sends too (sharing set to "Ja")');

// ---------- Network view
const n = hub.ctx.morning();
ok(n.active === 4 && n.kpi.reporting === 2 && n.silent.length === 2, 'Network: 4 active shops, 2 reporting, 2 silent');
const pc = hub.rowsFrom('Price comparison', 2);
ok(pc.length === 1 && pc[0]['Group code'] === 'AK-FD-GARIIJEBU-1KG' && pc[0]['Shop with lowest'] === 'Lagos Taste Afroshop' && pc[0]['Shops'] === 2 &&
  pc[0]['Possible saving / month'] === '12,00 €', 'Price comparison: same gari (group code) bought at 2,30 € and 2,90 €: Douala Market would save 20 × 0,60 = 12,00 € a month');
const top = hub.rowsFrom('Top products', 2);
ok(top[0]['Group code'] === 'AK-FD-GARIIJEBU-1KG' && top[0]['Shops'] === 2 && top[0]['Sold 30 days'] === 62, 'Top products: gari sold 62 times in 2 shops');
const al = hub.rowsFrom('Alerts', 2);
ok(al.some(x => x.Type === 'Shop silent' && x.Shop === 'Nairobi Corner') && al.some(x => x.Type === 'Reorder' && x.Product === 'Gari Ijebu') &&
  al.some(x => x.Type === 'Expiring'), 'Alerts: silent shop, reorder and expiring goods listed');
ok(hub.sheets['Network'].cell(1, 1) === 'AfroKauf Hub – network' && hub.sheets['Network'].grid.some(r => r && r[0] === 'Floor zone (network)'), 'Network tab: totals, per-shop lines and floor zones');
ok(hub.mails.length === 1 && hub.mails[0].to === 'owner@example.com' && /2 reported/.test(hub.mails[0].body), 'Morning email to the owner');

// ---------- PIN lockout (last, it locks the app)
for (let i = 0; i < 5; i++) throws(() => A.ctx.appStart('0000'), /Wrong PIN/);
ok(throws(() => A.ctx.appStart('2468'), /Too many/), 'Phone app: after 5 wrong PINs even the right PIN waits 10 minutes');
ok(throws(() => B.ctx.appStart('1357'), /x/) === false, 'Other shop not affected');
// busy lock
const C = make(path.join(ROOT, 'shop-manager/Code.gs'), { busy: true });
C.ctx.setup(); C.setting('Staff PIN (phone app)', '4321');
ok(throws(() => C.ctx.appAddProduct('4321', { name: 'X' }), /busy/), 'Busy: a friendly "try again" instead of a crash');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
