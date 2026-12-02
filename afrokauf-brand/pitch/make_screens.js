// Makes the screenshots for the pitch deck and the setup guides from the real code and example data.
//   node afrokauf-brand/pitch/make_screens.js <out folder>
// Website: afroshop-directory/preview (run scripts/build.py and preview/make_preview.py first).
// Live: afrokauf-live/dist. Shop Manager + Hub: the real Code.gs / Hub.gs run on the fake sheet from erp/tests,
// then drawn as a Google-Sheets-like page (example data). Phone app + Android pages: the real HTML files.
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const { make } = require(path.join(ROOT, 'erp/tests/fake_gas'));
const OUT = process.argv[2] || 'shots';
fs.mkdirSync(OUT, { recursive: true });
const DAY = 864e5, ago = d => new Date(Date.now() - d * DAY), iso = d => ago(d).toISOString().slice(0, 10);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const HUB_URL = 'https://script.google.com/macros/s/AKfycbHUBexample1234567890/exec';
const APP_URL = 'https://script.google.com/macros/s/AKfycbSHOPexample1234567890/exec';

// ------------------------------------------------------------------ example data: 2 shops + hub (as in erp/tests/run_tests.js)
const hub = make(path.join(ROOT, 'erp/hub/Hub.gs'), { id: 'HUB' });
hub.ctx.setup(); hub.setting('Owner email', 'info@afrokauf.de'); hub.setting('Hub address (this web app)', HUB_URL);
const kA = hub.ctx.addShop_('AK-LTA-20261121-015412-347', 'Lagos Taste Afroshop', 'Frankfurt').key;
const kB = hub.ctx.addShop_('AK-DMA-20261122-101010-111', 'Douala Market', 'Offenbach').key;
hub.ctx.addShop_('AK-NBO-20261123-090909-222', 'Nairobi Corner', 'Mainz');
const toHub = (u, o) => { const r = hub.ctx.doPost({ postData: { contents: o.payload } }); return { getResponseCode: () => 200, getContentText: () => r.t }; };

const A = make(path.join(ROOT, 'erp/shop-manager/Code.gs'), { fetch: toHub });
A.ctx.setup();
[['Shop name', 'Lagos Taste Afroshop'], ['AfroKauf shop reference', 'AK-LTA-20261121-015412-347'], ['City', 'Frankfurt'],
 ['Owner email', 'owner@lagostaste.example'], ['Staff PIN (phone app)', '2468'], ['Phone app address', APP_URL],
 ['AfroKauf Hub address', HUB_URL], ['AfroKauf Hub key', kA], ['Share summary with AfroKauf', 'Yes']].forEach(([k, v]) => A.setting(k, v));
A.sheets['Suppliers'].appendRow(['Afro Wholesale GmbH', 'Mr Okafor', '069 111222', 'order@afrowholesale.example', 3, 'Delivers Tue + Fri']);
A.sheets['Suppliers'].appendRow(['Beauty Import KG', 'Ms Mensah', '0611 555777', 'sales@beautyimport.example', 5, '']);
A.sheets['Costs'].appendRow([ago(1), 'Rent', 1200, 'December rent']);
A.sheets['Costs'].appendRow([ago(2), 'Energy', 180, 'Freezers']);
A.sheets['Costs'].appendRow([ago(3), 'Wages', 950, 'Part-time help']);
const add = p => A.ctx.addProduct_(p);
const P = [
  add({ name: 'Gari Ijebu', category: 'Food', unit: '1 kg', cost: 2.1, price: 3.49, level: 10, rqty: 40, supplier: 'Afro Wholesale GmbH', zone: 'Food', place: 'A2', barcode: '4006381333931' }),
  add({ name: 'Red palm oil', category: 'Food', unit: '1 l', cost: 3.2, price: 5.49, level: 4, rqty: 12, zone: 'Food', place: 'A4', supplier: 'Afro Wholesale GmbH', barcode: '5012345678900' }),
  add({ name: 'Raw shea butter', category: 'Hair & Beauty', unit: '200 g', cost: 3, price: 6.5, level: 5, zone: 'Hair & Beauty', place: 'C1', supplier: 'Beauty Import KG' }),
  add({ name: 'Egusi seeds', category: 'Food', unit: '500 g', cost: 2.5, price: 4.5, level: 3, zone: 'Food', place: 'A3', supplier: 'Afro Wholesale GmbH' }),
  add({ name: 'Plantain chips', category: 'Food', unit: '75 g', cost: 0.7, price: 1.49, level: 20, rqty: 48, zone: 'Food', place: 'B1', supplier: 'Afro Wholesale GmbH' }),
  add({ name: 'Malta Guinness', category: 'Drinks', unit: '330 ml', cost: 0.75, price: 1.29, level: 24, rqty: 48, zone: 'Drinks', place: 'Fridge 1', supplier: 'Afro Wholesale GmbH' }),
  add({ name: 'Frozen tilapia', category: 'Frozen', unit: '1 kg', cost: 5.2, price: 8.99, level: 6, rqty: 20, zone: 'Frozen', place: 'Freezer 2', supplier: 'Afro Wholesale GmbH' }),
  add({ name: 'X-pression braids', category: 'Hair & Beauty', unit: '1 pack', cost: 2.4, price: 4.99, level: 15, rqty: 30, zone: 'Hair & Beauty', place: 'C3', supplier: 'Beauty Import KG' }),
];
const book = m => A.ctx.bookMovement_(Object.assign({ by: 'Phone app' }, m));
book({ type: 'Goods in', code: P[0].sku, qty: 30, cost: 2.1, expiry: iso(-20), reference: 'LS-1001', date: iso(40) });
book({ type: 'Goods in', code: P[0].sku, qty: 20, cost: 2.3, expiry: iso(-60), reference: 'LS-1050', date: iso(5) });
book({ type: 'Goods in', code: P[1].sku, qty: 12, expiry: iso(-10), reference: 'LS-1051', date: iso(10) });
book({ type: 'Goods in', code: P[2].sku, qty: 10, date: iso(20), reference: 'BI-77' });
book({ type: 'Goods in', code: P[3].sku, qty: 6, date: iso(90), reference: 'LS-0920' });
book({ type: 'Goods in', code: P[4].sku, qty: 96, date: iso(25), expiry: iso(-120), reference: 'LS-1012' });
book({ type: 'Goods in', code: P[5].sku, qty: 72, date: iso(12), expiry: iso(-200), reference: 'LS-1040' });
book({ type: 'Goods in', code: P[6].sku, qty: 20, date: iso(8), expiry: iso(-90), reference: 'LS-1046' });
book({ type: 'Goods in', code: P[7].sku, qty: 40, date: iso(30), reference: 'BI-80' });
book({ type: 'Count correction', code: P[2].sku, qty: 7 });
book({ type: 'Waste', code: P[1].sku, qty: 1, note: 'bottle broken' });
const I = A.sheets['Sales import'];
[[1, P[0].sku, '', 30, 3.49], [1, '', 'Red palm oil', 3, 5.49], [12, '4006381333931', '', 12, ''], [2, P[2].sku, '', 1, 6.5],
 [3, P[4].sku, '', 70, 1.49], [2, P[5].sku, '', 40, 1.29], [4, P[6].sku, '', 15, 8.99], [6, P[7].sku, '', 28, 4.99]].forEach(r => I.appendRow([iso(r[0]), r[1], r[2], r[3], r[4], '']));
A.ctx.bookSalesImport();
I.appendRow([iso(1), '', 'Fufu flour', 2, 2.5, '']); I.appendRow([iso(1), '6001234500017', 'Suya spice', 1, 2.99, '']);
const importBefore = JSON.parse(JSON.stringify(I.grid));
A.ctx.bookSalesImport();
A.ctx.refreshReports_(true);
A.ctx.nightly();
const B = make(path.join(ROOT, 'erp/shop-manager/Code.gs'), { fetch: toHub });
B.ctx.setup();
[['Shop name', 'Douala Market'], ['AfroKauf shop reference', 'AK-DMA-20261122-101010-111'], ['City', 'Offenbach'], ['Staff PIN (phone app)', '1357'],
 ['AfroKauf Hub address', HUB_URL], ['AfroKauf Hub key', kB], ['Share summary with AfroKauf', 'Yes']].forEach(([k, v]) => B.setting(k, v));
[{ name: 'Gari Ijebu', category: 'Food', unit: '1 kg', cost: 2.9, price: 3.99, zone: 'Food', level: 8 },
 { name: 'Red palm oil', category: 'Food', unit: '1 l', cost: 3.6, price: 5.99, zone: 'Food', level: 4 },
 { name: 'Malta Guinness', category: 'Drinks', unit: '330 ml', cost: 0.69, price: 1.29, zone: 'Drinks', level: 24 }].forEach((p, i) => {
  const s = B.ctx.addProduct_(p).sku;
  B.ctx.bookMovement_({ type: 'Goods in', code: s, qty: [40, 15, 96][i], date: iso(15) });
  B.ctx.bookMovement_({ type: 'Sale', code: s, qty: [20, 9, 60][i], date: iso(3) });
});
B.ctx.nightly();
hub.ctx.refreshNetwork_();
// Products: the sheet calculates Stock / Stock value / Margin %; the fake sheet does not, so fill them for the picture
(function () {
  const sh = A.sheets['Products'], h = sh.grid[0], st = A.ctx.stockMap_();
  const c = n => h.indexOf(n);
  sh.grid.slice(1).forEach(r => { if (!r || !r[0]) return; const s = st[r[0]] || 0; r[c('Stock')] = s; r[c('Stock value')] = Math.round(s * r[c('Cost price')] * 100) / 100;
    r[c('Margin %')] = r[c('Sell price')] ? Math.round((r[c('Sell price')] - r[c('Cost price')]) / r[c('Sell price')] * 1000) / 10 : ''; });
})();

// ------------------------------------------------------------------ Google-Sheets-like picture of a tab
function fmt(v) {
  if (v instanceof Date) { const p = n => String(n).padStart(2, '0'); return p(v.getDate()) + '.' + p(v.getMonth() + 1) + '.' + v.getFullYear() + (v.getHours() && v.getHours() !== 12 ? ' ' + p(v.getHours()) + ':' + p(v.getMinutes()) : ''); }
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',');
  return String(v == null ? '' : v).replace(/^'/, '');
}
function sheetHtml(o) {
  // o: { doc, menu, tabs, active, grid, header (1|2), widths, maxRows, highlight: {row, col}, menuOpen: [items], hidePw }
  const g = Array.from(o.grid.slice(0, o.maxRows || 22), r => r || []), cols = Math.max(...g.map(r => (r || []).length), o.minCols || 6);
  const W = o.widths || [];
  const L = i => String.fromCharCode(65 + i);
  let rows = '';
  g.forEach((r, i) => {
    r = r || [];
    const hdr = o.header && i + 1 === o.header, note = o.header === 2 && i === 0;
    let tds = '';
    for (let j = 0; j < cols; j++) {
      let v = fmt(r[j]);
      if (o.hidePw && /key|pin/i.test(String(r[0])) && j === 1 && v) v = v.length > 8 ? v.slice(0, 6) + '••••••••••••' : v;
      const num = typeof r[j] === 'number';
      tds += `<td class="${hdr ? 'h' : ''}${note && j === 0 ? ' note' : ''}${num ? ' n' : ''}${o.mark && o.mark(i, j, r) ? ' mk' : ''}">${esc(v)}</td>`;
    }
    rows += `<tr><th>${i + 1}</th>${tds}</tr>`;
  });
  for (let i = g.length; i < (o.minRows || 18); i++) rows += `<tr><th>${i + 1}</th>${'<td></td>'.repeat(cols)}</tr>`;
  const colgroup = '<col style="width:46px">' + Array.from({ length: cols }, (_, j) => `<col style="width:${W[j] || 120}px">`).join('');
  const tabs = o.tabs.map(t => `<span class="tab${t === o.active ? ' on' : ''}">${esc(t)}</span>`).join('');
  const menus = ['File', 'Edit', 'View', 'Insert', 'Format', 'Data', 'Tools', 'Extensions', 'Help'].map(m => `<span>${m}</span>`).join('') + `<span class="ak${o.menuOpen ? ' open' : ''}">${esc(o.menu)}</span>`;
  const dd = o.menuOpen ? `<div class="dd">${o.menuOpen.map(x => x === '-' ? '<hr>' : `<div>${esc(x)}</div>`).join('')}</div>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;font:13px Arial,Helvetica,sans-serif;background:#f9fbfd;color:#202124;overflow:hidden}
  .top{height:46px;display:flex;align-items:center;gap:10px;padding:0 14px;background:#f9fbfd}
  .logo{width:26px;height:34px;border-radius:3px;background:#0f9d58;position:relative}.logo:after{content:"";position:absolute;inset:10px 6px;border:2px solid #fff;border-radius:1px}
  .doc{font-size:18px}.menus{display:flex;gap:2px;padding:0 54px;height:26px;align-items:center;position:relative}
  .menus span{padding:3px 7px;border-radius:4px}.menus .ak{font-weight:bold;color:#0E4D3A}.menus .ak.open{background:#e1e7ef}
  .dd{position:absolute;left:var(--ddl,560px);top:26px;background:#fff;box-shadow:0 2px 8px #0004;border-radius:4px;padding:6px 0;z-index:9;min-width:330px}
  .dd div{padding:7px 18px}.dd hr{border:0;border-top:1px solid #ddd;margin:5px 0}
  .tool{height:38px;margin:4px 10px;background:#edf2fa;border-radius:20px}
  .fx{height:26px;border-top:1px solid #e0e0e0;border-bottom:1px solid #e0e0e0;background:#fff;display:flex;align-items:center;font-style:italic;color:#666;padding-left:14px}
  .wrap{position:absolute;top:144px;bottom:40px;left:0;right:0;overflow:hidden;background:#fff}
  table{border-collapse:collapse;table-layout:fixed}
  th,td{border:1px solid #e2e3e3;height:22px;padding:0 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  th{background:#f8f9fa;color:#5f6368;font-weight:normal;text-align:center;font-size:11px}
  thead th{height:20px}td.h{background:#0E4D3A;color:#fff;font-weight:bold}td.n{text-align:right}td.note{font-style:italic;color:#5b6a63;overflow:visible}
  td.mk{background:#fdf0d5;outline:2px solid #E9A23B;outline-offset:-2px}
  .tabs{position:absolute;bottom:0;left:0;right:0;height:40px;background:#f1f3f4;display:flex;align-items:center;gap:2px;padding-left:56px;overflow:hidden}
  .tab{padding:9px 14px;color:#444;white-space:nowrap}.tab.on{background:#e1efe8;color:#0E4D3A;font-weight:bold;border-radius:4px}
  .modal{position:absolute;inset:0;background:#0006;display:flex;align-items:center;justify-content:center;z-index:20}
  .box{background:#fff;border-radius:8px;box-shadow:0 8px 30px #0006;width:var(--mw,560px);overflow:hidden}
  .box .t{font-size:18px;padding:18px 22px 6px}.box .b{padding:6px 22px 18px;max-height:var(--mh,520px);overflow:hidden}
  </style></head><body>
  <div class="top"><div class="logo"></div><div class="doc">${esc(o.doc)}</div></div>
  <div class="menus" style="--ddl:${o.ddLeft || 560}px">${menus}${dd}</div><div class="tool"></div>
  <div class="fx">fx</div>
  <div class="wrap"><table style="width:${46 + Array.from({ length: cols }, (_, j) => W[j] || 120).reduce((a, x) => a + x, 0)}px">${colgroup}<thead><tr><th></th>${Array.from({ length: cols }, (_, j) => `<th>${L(j)}</th>`).join('')}</tr></thead>${rows}</table></div>
  <div class="tabs">${tabs}</div>
  ${o.modal ? `<div class="modal"><div class="box" style="--mw:${o.modal.w || 560}px;--mh:${o.modal.h || 520}px"><div class="t">${esc(o.modal.title)}</div><div class="b">${o.modal.html}</div></div></div>` : ''}
  </body></html>`;
}
const SM_TABS = ['Dashboard', 'Products', 'Movements', 'Sales import', 'Reorder', 'Expiry', 'Suppliers', 'Costs', 'Zones', 'Shared with AfroKauf', 'Settings'];
const HUB_TABS = ['Network', 'Alerts', 'Price comparison', 'Top products', 'Shops', 'Daily', 'Stock now', 'Zones now', 'Log', 'Settings'];
const menuItems = file => { const s = fs.readFileSync(file, 'utf8').split('function setup')[0]; const out = []; s.replace(/addItem\('([^']+)'|addSeparator\(\)/g, (m, t) => { out.push(t || '-'); }); return out; };

(async () => {
  const b = await chromium.launch();
  const shot = async (name, html, w, h, opts) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: (opts && opts.dsf) || 1.5 });
    if (opts && opts.url) await p.goto(opts.url); else await p.setContent(html, { waitUntil: 'load' });
    if (opts && opts.before) await opts.before(p);
    await p.waitForTimeout((opts && opts.wait) || 150);
    await p.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!(opts && opts.full) });
    await p.close(); console.log('shot', name);
  };
  const sheetShot = (name, o, w, h) => shot(name, sheetHtml(o), w || 1440, h || 760);
  const grid = (S, n) => Array.from(S.sheets[n].grid, r => (r || []).slice());

  // ---------- Shop Manager tabs
  const smDoc = 'AfroKauf Shop Manager – Lagos Taste Afroshop';
  const sm = (name, tab, o) => sheetShot(name, Object.assign({ doc: smDoc, menu: 'AfroKauf Shop Manager', tabs: SM_TABS, active: tab, grid: grid(A, tab), header: 1 }, o || {}));
  await sm('sm-settings', 'Settings', { widths: [240, 420, 760], hidePw: true, mark: (i, j) => j === 1 && i >= 1 && i <= 9 });
  await sm('sm-products', 'Products', { widths: [215, 110, 130, 100, 70, 150, 75, 70, 100, 80, 95, 85, 55, 55, 85, 70], mark: (i, j) => i > 0 && j >= 13 });
  await sm('sm-movements', 'Movements', { widths: [130, 120, 215, 120, 50, 70, 70, 60, 85, 95, 150, 100, 110] });
  await sheetShot('sm-sales-import-before', { doc: smDoc, menu: 'AfroKauf Shop Manager', tabs: SM_TABS, active: 'Sales import', grid: importBefore, header: 1, widths: [100, 215, 140, 50, 105, 520] });
  await sm('sm-sales-import-after', 'Sales import', { widths: [100, 215, 140, 50, 105, 560], mark: (i, j) => i > 0 && j === 5 });
  await sm('sm-reorder', 'Reorder', { header: 2, widths: [170, 250, 215, 140, 70, 55, 95, 55, 75, 75, 90] });
  await sm('sm-expiry', 'Expiry', { header: 2, widths: [100, 75, 215, 130, 150, 140, 95, 100] });
  await sm('sm-dashboard', 'Dashboard', { header: 0, widths: [250, 190, 30, 260, 70, 110, 80], mark: (i, j, r) => (j <= 1 && i === 0) || (j >= 3 && (i === 0 || r[3] === 'Floor zone')) });
  await sm('sm-suppliers', 'Suppliers', { widths: [190, 140, 110, 230, 120, 200] });
  await sm('sm-costs', 'Costs', { widths: [110, 130, 90, 200] });
  await sm('sm-zones', 'Zones', { widths: [150, 110, 200] });
  await sm('sm-shared', 'Shared with AfroKauf', { widths: [150, 120, 560] });
  await sm('sm-menu', 'Dashboard', { header: 0, menuOpen: menuItems(path.join(ROOT, 'erp/shop-manager/Code.gs')), widths: [250, 190, 30, 260, 70, 110, 80] });
  // dialogs
  A.dialogs.length = 0; A.ctx.showShared(); const shared = A.dialogs.pop();
  await sm('sm-dialog-shared', 'Settings', { hidePw: true, widths: [240, 420, 760], modal: { title: 'What is shared with AfroKauf', html: shared.html.replace(/font-size:11px/, 'font-size:10px'), w: 720, h: 480 } });
  A.ctx.showAppQr(); const qr = A.dialogs.pop();
  const QRLIB = fs.readFileSync(path.join(ROOT, 'afrokauf-live/vendor/qrcode-generator.js'), 'utf8');
  const qrHtml = qr.html.replace(/<script src="[^"]+qrcode[^"]+"><\/script>/, () => '<script>' + QRLIB + '</script>');
  await sm('sm-dialog-qr', 'Dashboard', { header: 0, widths: [250, 190, 30, 260, 70, 110, 80], modal: { title: 'Connect the Android app', html: qrHtml, w: 420, h: 430 } });
  A.ctx.showAppLink(); const link = A.dialogs.pop();
  await sm('sm-dialog-applink', 'Dashboard', { header: 0, widths: [250, 190, 30, 260, 70, 110, 80], modal: { title: 'Phone app', html: link.html, w: 480, h: 200 } });

  // ---------- Hub
  const hubDoc = 'AfroKauf Hub';
  const hb = (name, tab, o) => sheetShot(name, Object.assign({ doc: hubDoc, menu: 'AfroKauf Hub', tabs: HUB_TABS, active: tab, grid: grid(hub, tab), header: 2, ddLeft: 560 }, o || {}));
  await hb('hub-network', 'Network', { header: 0, widths: [240, 170, 70, 105, 85, 75, 100, 105, 110, 75, 85, 75, 90],
    mark: (i, j, r) => (i === 0 && j === 0) || /^(Shop|Floor zone)/.test(String(r[0])) });
  await hb('hub-alerts', 'Alerts', { widths: [120, 190, 170, 600] });
  await hb('hub-prices', 'Price comparison', { widths: [200, 120, 60, 55, 95, 170, 100, 150, 95, 70, 90, 150], mark: (i, j) => i > 1 && j === 11 });
  await hb('hub-top', 'Top products', { widths: [210, 150, 70, 60, 100, 110, 130] });
  await hb('hub-shops', 'Shops', { header: 1, widths: [230, 170, 90, 120, 70, 130, 120, 75, 80],
    grid: grid(hub, 'Shops').map((r, i) => i && r[3] ? Object.assign(r.slice(), { 3: String(r[3]).slice(0, 6) + '••••••••' }) : r) });
  await hb('hub-daily', 'Daily', { header: 1, widths: [95, 220, 160, 90, 70, 90, 80, 70, 85, 95, 100, 105, 70, 110, 110, 120] });
  await hb('hub-menu', 'Network', { header: 0, menuOpen: menuItems(path.join(ROOT, 'erp/hub/Hub.gs')), widths: [240, 170, 70, 105, 85, 75, 100, 105, 110] });
  hub.setPrompt('AK-KMS-20261124-111111-333 | Kumasi Store | Wiesbaden'); hub.ctx.addShop();
  const added = hub.dialogs.pop();
  await hb('hub-dialog-addshop', 'Shops', { header: 1, widths: [230, 170, 90, 120, 70, 130, 120, 75, 80],
    grid: grid(hub, 'Shops').map((r, i) => i && r[3] ? Object.assign(r.slice(), { 3: String(r[3]).slice(0, 6) + '••••••••' }) : r),
    modal: { title: 'Shop added', html: added.html, w: 600, h: 320 } });

  // ---------- phone app (real App.html, google.script.run wired to the example shop)
  const appHtml = fs.readFileSync(path.join(ROOT, 'erp/shop-manager/App.html'), 'utf8');
  async function phone(name, steps, android) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await p.exposeFunction('gasCall', (fn, args) => { try { return { ok: A.ctx[fn].apply(null, args) }; } catch (e) { return { err: e.message }; } });
    await p.addInitScript(() => { const mk = (ok, fail) => new Proxy({}, { get: (t, k) => k === 'withSuccessHandler' ? f => mk(f, fail) : k === 'withFailureHandler' ? f => mk(ok, f) :
      (...a) => window.gasCall(k, JSON.parse(JSON.stringify(a))).then(r => r.err ? fail && fail(new Error(r.err)) : ok && ok(r.ok)) }); window.google = { script: { run: mk(null, null) } }; });
    if (android) await p.addInitScript(() => { window.AKBridge = { postMessage(s) { const m = JSON.parse(s); setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ id: m.id, ok: true, text: '4006381333931' }) }), 20); } }; });
    await p.route('**/*', r => r.request().url().startsWith('http://app.test/') ? r.fulfill({ body: appHtml, contentType: 'text/html' }) : r.fulfill({ body: '', contentType: 'text/javascript' }));
    p.on('dialog', d => d.dismiss());
    await p.goto('http://app.test/');
    await steps(p);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, name + '.png') }); await p.close(); console.log('shot', name);
  }
  const login = async p => { await p.fill('#pin', '2468'); await p.press('#pin', 'Enter'); await p.waitForSelector('#vFind:not(.hidden)'); };
  const openGari = async p => { await login(p); await p.fill('#q', '4006381333931'); await p.press('#q', 'Enter'); await p.waitForSelector('#vItem:not(.hidden)'); };
  await phone('app-1-pin', async p => { await p.fill('#pin', '2468'); });
  await phone('app-2-search', async p => { await login(p); await p.fill('#q', 'pa'); await p.press('#q', 'Enter'); await p.waitForSelector('#results .result'); });
  await phone('app-3-product', openGari);
  await phone('app-4-goods-in', async p => { await openGari(p); await p.click('#actions button:has-text("Goods in")'); await p.fill('#form input >> nth=0', '24');
    await p.fill('#fCost', '2,20'); await p.evaluate(() => { const d = document.querySelector('#form input[type=date]'); if (d) d.value = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10); });
    await p.fill('#form input >> nth=3', 'LS-1077'); await p.evaluate(() => window.scrollTo(0, 260)); });
  await phone('app-5-saved', async p => { await openGari(p); await p.click('#actions button:has-text("Goods in")'); await p.fill('#form input >> nth=0', '24'); await p.click('#fSave'); await p.waitForTimeout(400); });
  await phone('app-6-count', async p => { await openGari(p); await p.click('#actions button:has-text("Count")'); await p.fill('#form input >> nth=0', '41'); await p.evaluate(() => window.scrollTo(0, 260)); });
  await phone('app-7-new', async p => { await login(p); await p.fill('#q', 'Fufu flour'); await p.press('#q', 'Enter'); await p.waitForTimeout(300); await p.click('#newBtn');
    await p.fill('#nUnit', '1 kg'); await p.fill('#nBarcode', '6001234500024'); await p.fill('#nCost', '1,60'); await p.fill('#nPrice', '2,99'); await p.selectOption('#nZone', 'Food'); await p.fill('#nLevel', '6'); });
  await phone('app-8-android-scanned', async p => { await login(p); await p.click('#camBtn'); await p.waitForSelector('#vItem:not(.hidden)'); }, true);
  await phone('app-9-android-bar', async p => { await login(p); await p.evaluate(() => window.scrollTo(0, 9999)); }, true);

  // ---------- Android app's own pages
  const AS = path.join(ROOT, 'erp/android/app/src/main/assets');
  for (const [name, file] of [['android-connect', 'connect.html'], ['android-offline', 'offline.html']]) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await p.route('**/*', r => { const f = path.join(AS, new URL(r.request().url()).pathname.replace('/assets/', '')); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
    await p.goto('https://appassets.androidplatform.net/assets/' + file);
    if (file === 'connect.html') await p.fill('#url', APP_URL);
    await p.screenshot({ path: path.join(OUT, name + '.png') }); await p.close(); console.log('shot', name);
  }

  // ---------- website (preview pages = what the Blogger theme renders)
  const PV = path.join(ROOT, 'afroshop-directory/preview');
  const web = (name, file, w, h, o) => shot(name, null, w, h, Object.assign({ url: 'file://' + path.join(PV, file), wait: 600 }, o || {}));
  await web('web-home-desktop', 'home.html', 1440, 900);
  await web('web-home-phone', 'home.html', 390, 844, { dsf: 2 });
  await web('web-home-full', 'home.html', 1440, 900, { full: true, dsf: 1 });
  await web('web-city-desktop', 'city.html', 1440, 900);
  await web('web-shop-desktop', 'shop.html', 1440, 900);
  await web('web-shop-phone', 'shop.html', 390, 844, { dsf: 2 });
  await web('web-products-desktop', 'products.html', 1440, 900);
  await web('web-product-phone', 'product.html', 390, 844, { dsf: 2 });
  await web('web-cart-phone', 'products.html', 390, 844, { dsf: 2, before: async p => {
    const adds = await p.$$('.js-add'); for (const a of adds.slice(0, 2)) { await a.click(); await p.waitForTimeout(80); }
    await p.click('.cart-btn').catch(() => {}); await p.waitForTimeout(400); } });
  await web('web-lang-desktop', 'home.html', 1440, 640, { before: async p => { await p.click('.lang-btn').catch(() => {}); await p.waitForTimeout(250); } });
  await web('web-home-de', 'home.html?lang=de', 1440, 900);
  await web('web-home-fr', 'home.html?lang=fr', 1440, 900);
  // single sections of the home page (for slides)
  for (const [name, sel] of [['web-sec-owners', '#HTML8'], ['web-sec-howto', '#HTML14'], ['web-sec-deals', '#HTML20'], ['web-sec-cities', '#HTML6']]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
    await p.goto('file://' + path.join(PV, 'home.html')); await p.waitForTimeout(500);
    const el = await p.$(sel); if (el) { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: path.join(OUT, name + '.png') }); console.log('shot', name); }
    await p.close();
  }

  // ---------- live overlays on a studio-like background
  const LV = path.join(ROOT, 'afrokauf-live/dist');
  const studio = 'html,body{background:radial-gradient(circle at 30% 35%,#5b6f66 0,#2b3a34 45%,#121a17 100%)!important}';
  for (const [name, file, w, h] of [['live-newsbar-desktop', 'AfroKauf Live - News Bar - desktop 16x9.html', 1920, 1080], ['live-newsbar-mobile', 'AfroKauf Live - News Bar - mobile 9x16.html', 540, 960],
    ['live-break-desktop', 'AfroKauf Live - Break screen - desktop 16x9.html', 1920, 1080], ['live-break-mobile', 'AfroKauf Live - Break screen - mobile 9x16.html', 540, 960]]) {
    await shot(name, null, w, h, { url: 'file://' + path.join(LV, file), dsf: 1, wait: 2500, before: async p => { await p.addStyleTag({ content: studio }); } });
  }
  await b.close();
  console.log('done');
})().catch(e => { console.error(e); process.exit(1); });
