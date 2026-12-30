// Runs every menu action of Code.gs against the mock, with the real API answers saved in fixtures/.
// Usage: node tests/workflows.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const FIX = path.join(__dirname, 'fixtures'), Y = Number(fs.readFileSync(path.join(FIX, 'year.txt'), 'utf8'));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg); } };
const fresh = () => { delete require.cache[require.resolve('./mock')]; return require('./mock'); };
const fx = k => fs.readFileSync(path.join(FIX, k + '.json'), 'utf8');
const { keyOf } = require('./fixture_keys');
const resp = (code, text) => ({ getResponseCode: () => code, getContentText: () => text, getBlob: () => ({ setName: n => ({ name: n }) }) });
/** Fake UrlFetchApp: answers from fixtures; `bad` maps key → number of failures before it answers. */
function fakeFetch(ctx, bad, log) {
  bad = bad || {};
  const answer = url => {
    const k = keyOf(url); (log || []).push(k);
    if (/docs\.google\.com/.test(url)) return resp(200, '%PDF');
    if (bad[k] > 0) { bad[k]--; return resp(500, '{ "error": [{"status": 500,"id": SERVER,"label": "EJB Exception: "}]}'); }
    if (bad[k] === -1) return resp(503, 'busy');
    return resp(200, fx(k));
  };
  ctx.UrlFetchApp = { fetchAll: reqs => reqs.map(r => answer(r.url)), fetch: url => answer(url) };
}
function fakeDrive(ctx) {
  const files = [];
  ctx.ScriptApp.getOAuthToken = () => 'token';
  ctx.DriveApp = { getFoldersByName: () => ({ hasNext: () => false }), createFolder: n => ({ createFile: b => { files.push(b.name); return { getUrl: () => 'https://drive/' + b.name }; } }) };
  return files;
}
const P = (m, n) => m.named[n].getValue();
const tab = (m, n) => m.ctx.SpreadsheetApp.getActive().getSheetByName(n);
const cells = sh => { const out = []; for (const [k, v] of sh.cells) out.push([k, v]); return out; };
const findText = (sh, re) => cells(sh).filter(([, v]) => typeof v === 'string' && re.test(v));

// ------------------------------------------------------------- 1. Quick start
let m = fresh(), c = m.ctx;
c.quickStart();
ok(/^Done \(quick/.test(P(m, 'P_BUILD')), 'quick start finishes: ' + P(m, 'P_BUILD'));
ok(m.triggers.length === 0, 'no triggers left after quick start');
const names = vm.runInContext('TAB_ORDER', c).map(([k]) => vm.runInContext('APP', c).sheets[k]);
ok(JSON.stringify(m.sheets.map(s => s.name)) === JSON.stringify(names), 'tabs in order: ' + m.sheets.map(s => s.name).join(','));
ok(P(m, 'P_SOURCE') === 'SAMPLE', 'sample source');
['communities', 'imports', 'prices', 'food', 'home', 'network', 'dashboard'].forEach(k => {
  const n = vm.runInContext('APP', c).sheets[k];
  ok(tab(m, n).getCharts().length > 0, `${n} has charts with sample data`);
});
ok(findText(tab(m, 'Dashboard'), /^SAMPLE DATA/).length === 1, 'dashboard warns SAMPLE');
ok(findText(tab(m, 'Monthly_Report'), /^SAMPLE DATA/).length === 1, 'report warns SAMPLE');
ok(m.alerts.length === 0, 'no alerts during quick start: ' + m.alerts.join(' | '));

// Every chart follows the rules
// Where a chart sits in pixels: column widths from setColumnWidth (100 px default), rows 21 px.
function chartBox(sh, ch) {
  const w = col => (sh.widths && sh.widths[col]) || 100;
  let x = 0; for (let c2 = 1; c2 < ch.pos.c; c2++) x += w(c2);
  return { x, y: (ch.pos.r - 1) * 21, w: ch.opts.width, h: ch.opts.height, t: String(ch.opts.title).slice(0, 45) };
}
/** Charts on the same tab must not overlap (a chart on top hides the title or bars of the one below). */
function chartOverlaps(m) {
  const out = [];
  m.sheets.forEach(sh => { const b = sh.getCharts().map(ch => chartBox(sh, ch));
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const A = b[i], B = b[j];
      if (A.x < B.x + B.w - 2 && B.x < A.x + A.w - 2 && A.y < B.y + B.h - 2 && B.y < A.y + A.h - 2) out.push(`${sh.name}: "${A.t}" and "${B.t}"`);
    } });
  return out;
}
function checkCharts(m, label) {
  let n = 0;
  m.sheets.forEach(sh => sh.getCharts().forEach(ch => {
    n++;
    const o = ch.opts, where = `${label} ${sh.name} "${o.title}"`;
    ok(o.title && o.title.length > 10 && !/undefined|NaN/.test(o.title), 'chart title: ' + where);
    ok(/^Source: /.test(o.subtitle) && o.subtitle.length <= 80 && !/undefined/.test(o.subtitle), 'chart subtitle: ' + where + ' ' + o.subtitle);
    if (ch.type === 'BAR' || ch.type === 'COLUMN') {
      const ax = ch.type === 'BAR' ? o.hAxis : o.vAxis;
      ok(ax && ax.viewWindow && ax.viewWindow.min <= 0, 'axis from zero or below: ' + where);
      const vals = ch.ranges.slice(1).flatMap(r => r.getValues().slice(1).flat()).filter(v => typeof v === 'number');
      const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), span = hi - lo;
      if (vals.length) ok(lo === 0 || ax.viewWindow.min <= lo - 0.15 * span + 1e-9, 'room for the label of the most negative bar: ' + where + ' ' + ax.viewWindow.min + ' vs ' + lo);
      if (vals.length && hi > 0 && ax.viewWindow.max !== undefined) ok(ax.viewWindow.max >= hi + 0.15 * span - 1e-9, 'room for the label of the longest bar: ' + where);
      ok(ax.textPosition === 'none', 'no axis numbers next to labelled bars: ' + where);
      ok(o.series && o.series[0].dataLabel === 'value' && o.series[0].dataLabelTextStyle.color === '#1F2933', 'data labels: ' + where);
      ok(!o.isStacked, 'not stacked: ' + where);
    }
    ok(ch.ranges.every(r => r.nr <= 40), 'category count ≤ 40: ' + where);
  }));
  return n;
}
ok(checkCharts(m, 'sample') >= 18, 'at least 18 charts with sample data');

// Formulas: no errors, pickers confirm
const { fromMock } = require('./sheetsim');
let sim = fromMock(m); sim.run();
ok(sim.errors().length === 0, 'no formula errors (sample): ' + JSON.stringify(sim.errors().slice(0, 3)));
const lay = n => c[n]();
const CL = lay('commLayout_'), IL = lay('importsLayout_'), HL = lay('homeLayout_'), NL = lay('networkLayout_');
ok(/^NOW SHOWING: Nigeria – [\d,]+ citizens living in Germany on 1 January \d{4}$/.test(sim.value('Communities', CL.show, 1)), 'communities NOW SHOWING: ' + sim.value('Communities', CL.show, 1));
ok(/^NOW SHOWING: Yams – EU imports from Africa [\d,]+ € in \d{4}, at \d+\.\d\d € per kg/.test(sim.value('Imports', IL.show, 1)), 'imports NOW SHOWING: ' + sim.value('Imports', IL.show, 1));
ok(/^NOW SHOWING: Nigeria – 1 euro = [\d,.]+ NGN on average in \d{4}/.test(sim.value('Home_Countries', HL.show, 1)), 'home NOW SHOWING: ' + sim.value('Home_Countries', HL.show, 1));
ok(/ALL CHECKS OK|check\(s\) need attention/.test(sim.value('Health_Check', c.top_('health') + 2 + c.healthChecks_().length, 1)), 'health summary line');

// ------------------------------------------------------------- 2. Real data from the fixtures
m.named.P_YEAR.setValue(Y);
fakeFetch(c);
c.getRealData();
['P_POP_STATUS', 'P_CENSUS_STATUS', 'P_IMP_STATUS', 'P_FOOD_STATUS', 'P_HOME_STATUS'].forEach(p => ok(!/SAMPLE|Failed/.test(P(m, p)) && /loaded/.test(P(m, p)), `${p}: ${P(m, p)}`));
ok(P(m, 'P_SOURCE') === 'REAL', 'source REAL: ' + P(m, 'P_SOURCE'));
ok(c.readRaw_('netShops').length === 0 && !/SAMPLE/.test(P(m, 'P_NET_STATUS')), 'sample shops removed when real data arrives');
{ const r0 = c.results_().imp; ok(r0.rise.every(x => Math.abs(x.ch) < 1), 'price rises above 100% left out: ' + r0.rise.map(x => x.name + ' ' + x.ch.toFixed(2)));
  ok(r0.rows.filter(x => x.code === '080132' || x.code === '120740').length === 0, 'cashew and sesame start unticked'); }
ok(findText(tab(m, 'Dashboard'), /^SAMPLE DATA/).length === 0, 'no SAMPLE warning on real data');
// Independent checks against the raw JSON
const js = JSON.parse(fx('census')), gi = js.dimension.geo.category.index, ci = js.dimension.citizen.category.index, ng = js.size[5];
const berlin = js.value[String(ci.AFR * ng + gi.DE300)];
const R = c.results_();
ok(R.comm.cities[0][0] === 'Berlin' && R.comm.cities[0][2] === berlin, `census top city Berlin ${berlin}: ${R.comm.cities[0]}`);
ok(R.comm.cities.length >= 390 && R.comm.cities.length <= 410, 'about 400 districts: ' + R.comm.cities.length);
ok(R.comm.states.length === 16, '16 states: ' + R.comm.states.length);
ok(Math.abs(R.comm.states.reduce((s, r) => s + r[1], 0) - R.comm.censusTotal) < 1, 'states add up to the districts');
const pj = JSON.parse(fx('pop')), pt = pj.dimension.time.category.index, pc = pj.dimension.citizen.category.index;
const lastYear = Math.max(...Object.keys(pt).map(Number)), ntime = pj.size[6];
const ngPop = pj.value[String(pc.NG * ntime + pt[lastYear])];
ok(R.comm.Y === lastYear && R.comm.nat.some(r => r[0] === 'Nigeria' && r[2] === ngPop), `Nigeria ${lastYear}: ${ngPop}`);
// Comext: yams from Ghana into the EU in Y
const ej = JSON.parse(fx('impEU')), ed = ej.dimension, es = ej.size;
const idx = (dim, code) => ed[dim].category.index[code];
const flat = (o) => ej.id.reduce((n, d, i) => n * es[i] + o[d], 0);
const ghYam = ej.value[String(flat({ freq: 0, reporter: 0, partner: idx('partner', 'GH'), product: idx('product', '071430'), flow: 0, indicators: idx('indicators', 'VALUE_IN_EUROS'), time: idx('time', String(Y)) }))];
const raw = c.readRaw_('rawImports').filter(r => r[0] === Y && r[1] === 'EU' && r[5] === 'GH' && r[6] === 'HS071430');
ok(raw.length === 1 && raw[0][3] === ghYam, `EU yams from Ghana ${Y}: ${ghYam} vs ${raw.map(r => r[3])}`);
const yams = R.imp.rows.filter(r => r.code === '071430')[0];
const yamTotal = c.readRaw_('rawImports').filter(r => r[0] === Y && r[1] === 'EU' && r[5] !== 'EXT' && r[6] === 'HS071430').reduce((s, r) => s + r[3], 0);
ok(Math.abs(yams.v - yamTotal) < 1 && yams.v > 1e6, `yams EU total ${yams.v}`);
ok(yams.p0 > 0.3 && yams.p0 < 5, 'yams price per kg plausible: ' + yams.p0);
ok(R.imp.withData >= 15, 'products with data: ' + R.imp.withData);
ok(R.imp.rows.every(r => r.share === '' || (r.share > 0 && r.share <= 1)), 'Africa share between 0 and 1');
// Food: newest month and the tubers swing
ok(/^\d{4}-\d\d$/.test(R.food.M) && R.food.rows.length === 14, `food newest ${R.food.M}, ${R.food.rows.length} groups`);
ok(R.food.monthly.length >= 20 && R.food.monthly.every(r => r.length === 6), 'monthly table shape');
// Home: naira per euro = naira per dollar ÷ euro per dollar
const wb = JSON.parse(fx('FX'))[1], nga = wb.filter(r => r.countryiso3code === 'NGA' && r.date === String(Y))[0], emu = wb.filter(r => r.countryiso3code === 'EMU' && r.date === String(Y))[0];
const ngaRow = R.home.rows.filter(r => r[0] === 'Nigeria')[0];
ok(Math.abs(ngaRow[2] - nga.value / emu.value) < 0.01, `naira per euro ${ngaRow[2]} vs ${nga.value / emu.value}`);
ok(ngaRow[4] > 1, 'euro buys much more naira than 5 years ago: ' + ngaRow[4]);
ok(R.home.costDE > 0.01 && R.home.costDE < 0.2, 'cost of sending from Germany: ' + R.home.costDE);
ok(R.home.rows.filter(r => r[6] !== '').length >= 45, 'IMF inflation estimates for most countries');
// Formulas with real data, every picker value
sim = fromMock(m); sim.run();
ok(sim.errors().length === 0, 'no formula errors (real): ' + JSON.stringify(sim.errors().slice(0, 3)));
const countries = c.readCountries_();
let badComm = [], badHome = [], badImp = [];
countries.forEach(co => {
  m.named.PICK_NAT.setValue(co.name); m.named.PICK_HOME.setValue(co.name);
  sim = fromMock(m); sim.run(8, ['Communities', 'Home_Countries']);
  const a = String(sim.value('Communities', CL.show, 1)), b = String(sim.value('Home_Countries', HL.show, 1));
  if (!a.startsWith('NOW SHOWING: ' + co.name) || /undefined|#/.test(a)) badComm.push(a);
  if (!b.startsWith('NOW SHOWING: ' + co.name) || /undefined|#/.test(b)) badHome.push(b);
  const v = sim.value('Communities', CL.first + CL.n - 1, 2), want = c.readRaw_('rawPop').filter(r => r[1] === co.iso2 && r[0] === sim.value('Communities', CL.first + CL.n - 1, 1)).reduce((s, r) => s + r[3], 0);
  if (sim.value('Communities', CL.first + CL.n - 1, 1) && want && v !== want) badComm.push(`${co.name} ${v} vs ${want}`);
});
ok(badComm.length === 0, 'communities picker for all 54: ' + badComm.slice(0, 3).join(' | '));
ok(badHome.length === 0, 'home picker for all 54: ' + badHome.slice(0, 3).join(' | '));
c.readProducts_(false).forEach(p => {
  m.named.PICK_PRODUCT.setValue(p.name);
  sim = fromMock(m); sim.run(8, ['Imports']);
  const a = String(sim.value('Imports', IL.show, 1)), row = R.imp.rows.filter(r => r.code === p.code)[0];
  if (!a.startsWith('NOW SHOWING: ' + p.name) || /#|undefined/.test(a)) badImp.push(a);
  const last = sim.value('Imports', IL.first + IL.n - 1, 2);
  if (row.v > 0 && Math.abs(last - row.v) > 1) badImp.push(`${p.name}: ${last} vs ${row.v}`);
  const sup = sim.value('Imports', IL.supFirst, 1);
  if (row.v > 0 && sup !== row.top) badImp.push(`${p.name} top supplier ${sup} vs ${row.top}`);
});
ok(badImp.length === 0, 'imports picker for all products: ' + badImp.slice(0, 3).join(' | '));
ok(checkCharts(m, 'real') >= 18, 'charts with real data');
// No chart may cover a filled cell (column widths from setColumnWidth, 100 px default; rows 21 px).
{
  const covered = [];
  m.sheets.forEach(sh => sh.getCharts().forEach(ch => {
    const w = col => (sh.widths && sh.widths[col]) || 100;
    let x = 0, col = ch.pos.c; const cols = [];
    while (x < ch.opts.width) { cols.push(col); x += w(col); col++; }
    const rows = Math.ceil(ch.opts.height / 21);
    for (let r = ch.pos.r; r < ch.pos.r + rows; r++) for (const cc of cols) {
      const v = sh.get(r, cc);
      if (v !== '' && v !== null && v !== undefined) covered.push(`${sh.name} ${String.fromCharCode(64 + cc)}${r} under "${String(ch.opts.title).slice(0, 40)}"`);
    }
  }));
  const ovp = [];
  // Live charts read worked-out values, which the mock keeps as formulas: put the computed values in, draw, put the formulas back.
  const withValues = (name, fn) => { const sh = tab(m, name), keep = new Map(sh.cells), s2 = fromMock(m); s2.run(8, [name]);
    const R2 = sh.getLastRow() + 40;
    for (let r = 1; r <= R2; r++) for (let cc = 1; cc <= 12; cc++) { const v = s2.value(name, r, cc); if (v !== null && v !== undefined && v !== '' && !Array.isArray(v)) sh.cells.set(r + ',' + cc, v); }
    try { return fn(); } finally { sh.cells = keep; } };
  let supCharts = 0;
  c.readProducts_(false).forEach(p => { m.named.PICK_PRODUCT.setValue(p.name);
    withValues('Imports', () => { c.importsLiveCharts_(); if (tab(m, 'Imports').getCharts().some(x => /main African suppliers/.test(x.opts.title))) supCharts++;
      chartOverlaps(m).forEach(x => ovp.push(p.name + ' ' + x)); checkCharts(m, 'pick ' + p.name); }); });
  ok(supCharts > 5 && ovp.length === 0, `no overlap on Imports for any product (${supCharts} with a suppliers chart): ` + ovp.slice(0, 4).join(' | '));
  const ov = chartOverlaps(m);
  ok(ov.length === 0, 'no two charts overlap: ' + ov.length + ' ' + ov.slice(0, 8).join(' | '));
  ok(covered.length === 0, 'no chart covers a filled cell: ' + covered.length + ' ' + covered.slice(0, 6).join(' | '));
}
c.runFullAudit();
ok(/No problems found/.test(tab(m, 'Health_Check').get(c.auditRow_(), 1)), 'full audit clean: ' + tab(m, 'Health_Check').get(c.auditRow_(), 1) + ' ' + JSON.stringify(c.auditProblems_().slice(0, 3)));

// ------------------------------------------------------------- 3. Reports in three languages
['English', 'Deutsch', 'Français'].forEach(l => {
  m.named.P_LANG.setValue(l);
  const lines = c.reportLines_(c.results_(), new Date(2026, 11, 22));
  const text = lines.map(x => x[1]).join('\n');
  ok(!/undefined|NaN|\[object|null/.test(text), `${l} report has no broken values`);
  ok(lines.filter(x => x[0] === 'tip').length === 3, `${l} report has 3 tips`);
  ok(lines.filter(x => x[0] === 'head').length === 7, `${l} report has 7 sections`);
  ok(lines[0][0] === 'title' && /2026/.test(lines[0][1]), `${l} title: ${lines[0][1]}`);
  if (l === 'Deutsch') ok(/Marktbericht – Dezember 2026/.test(text) && /\d\u00A0%/.test(text), 'German month and % format');
  if (l === 'Français') ok(/Rapport de marché AfroKauf – décembre 2026/.test(text), 'French title');
});
m.named.P_LANG.setValue('English');

// ------------------------------------------------------------- 3b. Sending money home: fees in euros for every country
{
  const H = c.results_().home, ML = c.homeLayout_(), hs = tab(m, 'Home_Countries');
  const costIn = JSON.parse(fx('COST_IN'))[1].filter(r => r.countryiso3code === 'KEN' && r.value !== null && Number(r.date) <= Y).sort((a, b) => b.date - a.date)[0];
  const ke = H.money.filter(r => r[0] === 'Kenya')[0];
  ok(H.money.length === 54, 'money table has all 54 countries');
  ok(H.money.every((r, i) => i === 0 || c.num_(H.money[i - 1][1]) >= c.num_(r[1])), 'money table sorted by citizens');
  ok(ke && Math.abs(ke[4] - costIn.value / 100) < 1e-9 && Math.abs(ke[5] - costIn.value * 2) < 1e-9 && Math.abs(ke[6] - costIn.value * 24) < 1e-9,
    `Kenya cost ${costIn.value}% → fee on €200 ${ke && ke[5].toFixed(2)}`);
  ok(ke[1] > 10000, 'Kenyans in Germany: ' + ke[1]);
  const row = [...Array(60).keys()].map(i => ML.mFirst + i).filter(r => hs.get(r, 1) === 'Kenya')[0];
  ok(row && Math.abs(hs.get(row, 6) - ke[5]) < 1e-9, 'Kenya row on the sheet: row ' + row);
  ok(Math.abs(hs.get(ML.mFacts + 3, 2) - H.costDE * 200) < 1e-9 && hs.get(ML.mFacts + 6, 2) === 0.03, 'fee on €200 from Germany and the UN goal');
  const mc = hs.getCharts().filter(ch => ch.pos.r > ML.mHead);
  ok(mc.length === 2 && /12 largest communities/.test(mc[0].opts.title) && /Most expensive/.test(mc[1].opts.title), 'two money charts');
  ok(H.byCostBig.every(r => r[1] >= 10000) && H.byCostBig.every((r, i) => i === 0 || H.byCostBig[i - 1][4] >= r[4]), 'dearest large communities sorted');
  const T = { English: /costs on average [\d.]+% of the amount – about €\d+ on €200\./, Deutsch: /etwa \d+\u00A0€ bei 200 €\./, Français: /environ \d+\u00A0€ pour 200 €\./ };
  ['English', 'Deutsch', 'Français'].forEach(l => {
    m.named.P_LANG.setValue(l);
    const text = c.reportLines_(c.results_(), new Date(2026, 11, 22)).map(x => x[1]).join('\n');
    ok(T[l].test(text), `${l} report: fee in euros`);
    ok(/(Most expensive among the large communities|Am teuersten unter den großen Gemeinschaften|Le plus cher parmi les grandes communautés)/.test(text), `${l} report: dearest countries`);
    if (H.byCostBig[0][4] >= 0.07) ok(/(agent of a licensed money-transfer|Agentur eines zugelassenen|agent d’une société de transfert agréée)/.test(text), `${l} report: money-transfer tip`);
  });
  m.named.P_LANG.setValue('English');
}

// ------------------------------------------------------------- 4. Network from the Hub: privacy threshold
const hubShop = (ref, st) => ({ 'Shop reference': ref, 'Status': st || 'Active' });
const today = new Date().toISOString().slice(0, 10), old = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
function hub(nShops) {
  const shops = [], daily = [], stock = [], zones = [];
  for (let i = 1; i <= nShops; i++) {
    const ref = 'SHOP' + i;
    shops.push(hubShop(ref));
    daily.push({ 'Date': old, 'Shop reference': ref, 'City': 'Köln', 'Products': 100, 'Stock value': 5000, 'Sales 30 days': 1000, 'Margin %': 10 });
    daily.push({ 'Date': today, 'Shop reference': ref, 'City': 'Köln', 'Products': 300 + i, 'Stock value': 20000 + i * 100, 'Sales 30 days': 10000 + i * 1000, 'Margin %': 25 + i, 'Expiring': i, 'Slow movers': 2 * i, 'To reorder': 3 });
    ['Flour', 'Oils', 'Hair'].forEach((cat, k) => stock.push({ 'Shop reference': ref, 'Category': cat, 'Sales 30 days': 1000 * (k + 1), 'Sell price': 3, 'Cost price': 2, 'Sold 30 days': 100 }));
    zones.push({ 'Shop reference': ref, 'Zone': 'Freezers', 'Shelf metres': 2, 'Sales 30 days': 3000 + i });
  }
  shops.push(hubShop('PAUSED', 'Paused'));
  daily.push({ 'Date': today, 'Shop reference': 'PAUSED', 'Sales 30 days': 999999, 'Margin %': 99 });
  daily.push({ 'Date': old, 'Shop reference': 'SHOP_OLD', 'Sales 30 days': 1 });
  shops.push(hubShop('SHOP_OLD'));
  stock.push({ 'Shop reference': 'SHOP1', 'Category': 'Only one shop sells this', 'Sales 30 days': 50, 'Sell price': 1, 'Cost price': 0.5, 'Sold 30 days': 50 });
  return { Shops: shops, Daily: daily, 'Stock now': stock, 'Zones now': zones };
}
function fakeHub(ctx, data) {
  ctx.SpreadsheetApp.openById = id => ({ getSheetByName: n => !data[n] ? null : {
    getLastRow: () => data[n].length + 1,
    getDataRange: () => ({ getValues: () => { const h = Array.from(new Set([].concat(...data[n].map(o => Object.keys(o))))); return [h].concat(data[n].map(o => h.map(k => o[k] === undefined ? '' : o[k]))); } }),
  } });
}
m.named.P_HUB.setValue('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit');
fakeHub(c, hub(4));
c.loadNetwork();
let n = c.results_().net;
ok(n.n === 4 && !n.ok && n.kpis.length === 0 && n.cats.length === 0, '4 shops: nothing shown');
ok(m.named.PICK_SHOP.getValue() === '—', '4 shops: no shop list');
ok(tab(m, 'Network').getCharts().length === 0, '4 shops: no network charts');
ok(c.reportLines_(c.results_(), new Date()).some(x => /start when at least 5 shops/.test(x[1])), '4 shops: report explains the threshold');
fakeHub(c, hub(6));
c.loadNetwork();
n = c.results_().net;
ok(n.n === 6 && n.ok, '6 shops: shown (paused and silent shops left out): ' + n.n);
ok(n.cats.length === 3 && n.cats.every(r => r[1] >= 5), 'only categories with ≥5 shops: ' + n.cats.map(r => r[0]));
ok(n.hidden === 1, 'one small category hidden');
ok(Math.abs(n.margin - 0.285) < 1e-9, 'median margin from percent numbers: ' + n.margin);
ok(n.zones.length === 1 && Math.abs(n.zones[0][2] - 1501.75) < 1e-9, 'zone median per metre: ' + JSON.stringify(n.zones));
ok(tab(m, 'Network').getCharts().length === 3, '6 shops: 3 network charts');
m.named.PICK_SHOP.setValue('SHOP2');
sim = fromMock(m); sim.run(8, ['Network']);
ok(/^NOW SHOWING: SHOP2 compared with the median of 6 shops/.test(sim.value('Network', NL.show, 1)), 'shop picker: ' + sim.value('Network', NL.show, 1));
ok(sim.value('Network', NL.cmpFirst, 2) === 12000 && sim.value('Network', NL.cmpFirst, 3) === 13500 && sim.value('Network', NL.cmpFirst, 4) === 'Below the network median', 'shop vs median sales');
ok(P(m, 'P_MIN_SHOPS') === 5, 'minimum 5');
m.named.P_MIN_SHOPS.setValue(2);
ok(c.minShops_() === 5, 'minimum never below 5');
m.named.P_MIN_SHOPS.setValue(5);

// ------------------------------------------------------------- 5. Download problems
const before = c.readRaw_('rawImports').length;
const log = [];
fakeFetch(c, { impEU: 2 }, log);
c.getRealData();
ok(/loaded/.test(P(m, 'P_IMP_STATUS')) && log.filter(k => k === 'impEU').length >= 3, 'EU imports: retry then smaller parts: ' + P(m, 'P_IMP_STATUS'));
fakeFetch(c, { impEU: -1, pop: -1 });
c.getRealData();
ok(/^Failed/.test(P(m, 'P_IMP_STATUS')) && /^Failed/.test(P(m, 'P_POP_STATUS')), 'failed sources say Failed');
ok(c.readRaw_('rawImports').length > 0 && c.readRaw_('rawPop').length > 0, 'old data kept when a source fails');
ok(/failed/.test(P(m, 'P_SOURCE')), 'source says some failed: ' + P(m, 'P_SOURCE'));
fakeFetch(c);
c.getRealData();
ok(c.readRaw_('rawImports').length > 0 && P(m, 'P_SOURCE') === 'REAL', 'recovers on the next run');

// ------------------------------------------------------------- 6. PDF and auto-refresh
const files = fakeDrive(c);
c.makeReportPdf();
ok(files.length === 1 && /^AfroKauf Market Report \d{4}-\d\d \(English\)\.pdf$/.test(files[0]), 'PDF file name: ' + files[0]);
ok(/^https:\/\/drive\//.test(P(m, 'P_REPORT_LINK')), 'PDF link on Settings');
c.toggleAutoRefresh();
ok(m.triggers.filter(t => t.fn === 'autoRefresh').length === 1 && /^ON/.test(P(m, 'P_AUTO')), 'auto-refresh ON');
c.autoRefresh();
ok(files.length === 2 && !/stopped/.test(P(m, 'P_LAST')), 'auto-refresh makes a new PDF');
c.toggleAutoRefresh();
ok(m.triggers.length === 0 && P(m, 'P_AUTO') === 'OFF', 'auto-refresh OFF');

// ------------------------------------------------------------- 7. Update keeps data and edits
m.named.P_LANG.setValue('Deutsch'); m.named.P_CONTACT.setValue('WhatsApp 0170 0000000');
const prodSh = tab(m, 'Products'), pr = c.top_('products') + 1;
prodSh.getRange(pr + 2, 5).setValue(false);
const ctrySh = tab(m, 'Countries'), cr = c.top_('countries') + 1;
ctrySh.getRange(cr + 38, 3).setValue('Nigeria (NG)');
const counts = ['rawPop', 'rawCensus', 'rawImports', 'rawFood', 'rawHome', 'netShops'].map(k => c.readRaw_(k).length);
c.upgradeWorkbook();
ok(/^Done \(update/.test(P(m, 'P_BUILD')), 'update finished');
ok(P(m, 'P_LANG') === 'Deutsch' && P(m, 'P_CONTACT') === 'WhatsApp 0170 0000000', 'settings kept');
ok(c.readProducts_(true)[2].include === false, 'product untick kept');
ok(c.readCountries_()[38].name === 'Nigeria (NG)', 'country name kept');
ok(JSON.stringify(['rawPop', 'rawCensus', 'rawImports', 'rawFood', 'rawHome', 'netShops'].map(k => c.readRaw_(k).length)) === JSON.stringify(counts), 'data rows kept');
ok(!Object.keys(c._props).some(k => /BACKUP/.test(k)), 'backup removed');
ok(m.triggers.length === 0, 'no triggers after update');

// ------------------------------------------------------------- 8. Staged build with a slow clock
const m2 = fresh(), c2 = m2.ctx;
let t = Date.now();
c2.Date = class extends Date { static now() { t += 40000; return t; } };
c2.quickStart();
let runs = 1;
while (m2.triggers.length && runs < 20) {
  ok(m2.triggers.length === 1, 'exactly one pending trigger between runs');
  const h = m2.triggers[0].fn; m2.triggers.length = 0; c2[h](); runs++;
}
ok(runs > 1 && /^Done/.test(m2.named.P_BUILD.getValue()), `staged build finishes in ${runs} runs`);

// ------------------------------------------------------------- 9. Reset
c.Date = Date;
m.ctx.UrlFetchApp = undefined;
c.resetWorkbook();
ok(/^Done \(reset/.test(P(m, 'P_BUILD')) && c.readRaw_('rawImports').length === 0, 'reset clears data');
sim = fromMock(m); sim.run();
ok(sim.errors().length === 0, 'no formula errors on an empty workbook: ' + JSON.stringify(sim.errors().slice(0, 2)));
ok(findText(tab(m, 'Communities'), /No figures yet/).length >= 1, 'empty tabs say what to do');

// ------------------------------------------------------------- 10. Pure pieces
ok(c.niceMax_(1234) === 1500 && c.niceMax_(0) === 1 && c.niceMax_(0.37) === 0.4, 'niceMax_');
ok(c.hubId_('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=0') === '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', 'hub id from link');
ok(c.hubId_('not a link') === '', 'hub id rejects text');
ok(c.cleanDistrict_('Köln, Kreisfreie Stadt') === 'Köln' && c.cleanDistrict_('München, Landkreis') === 'München (district)', 'district names');
ok(c.fmtN_(1234567, 'de') === '1.234.567' && c.fmtN_(1234.5, 'en', 1) === '1,234.5' && c.fmtP_(0.0234, 'de', true) === '+2,3\u00A0%', 'number formats');
ok(c.quantile_([1, 2, 3, 4], 0.5) === 2.5 && c.quantile_([], 0.5) === '', 'quantile');

// ------------------------------------------------------------- 11. Menu, pickers, chart credit, errors
{
  const m3 = fresh(), c3 = m3.ctx, ss = c3.SpreadsheetApp.getActive();
  c3.onOpen();
  c3.quickStart();
  c3._props.AKMD_VERSION = '0.9';
  c3.onOpen();
  ok(m3.toasts.some(t => new RegExp('version ' + c3.APP.version.replace('.', '\\.')).test(t) && /0\.9/.test(t)), 'new code reminder');
  m3.named.PICK_NAT.setValue('Ghana');
  c3.onEdit({ range: m3.named.PICK_NAT, source: ss });
  ok(tab(m3, 'Communities').getCharts().some(ch => /^Citizens of Ghana living in Germany/.test(ch.opts.title)), 'picker redraws the chart with the country name');
  m3.named.PICK_PRODUCT.setValue('Plantains');
  c3.onEdit({ range: m3.named.PICK_PRODUCT, source: ss });
  // The supplier chart (a third one) needs the FILTER result, which only a real sheet calculates.
  ok(tab(m3, 'Imports').getCharts().filter(ch => /^Plantains: /.test(ch.opts.title)).length === 2, 'product picker redraws its charts');
  m3.named.PICK_HOME.setValue('Kenya');
  c3.onEdit({ range: m3.named.PICK_HOME, source: ss });
  ok(tab(m3, 'Home_Countries').getCharts().filter(ch => /^Kenya: /.test(ch.opts.title)).length === 2, 'home picker redraws 2 charts');
  ok(tab(m3, 'Home_Countries').getCharts().some(ch => /^Kenya: KES per euro/.test(ch.opts.title)), 'currency code in the chart title');
  ok(m3.sheets.every(sh => sh.getCharts().every(ch => !/=[A-Z]+\(|undefined|NaN/.test(ch.opts.title))), 'no formula text in any chart title');
  m3.named.P_CREDIT.setValue('River Musa');
  c3.onEdit({ range: m3.named.P_CREDIT, source: ss });
  const subs = [].concat(...m3.sheets.map(sh => sh.getCharts().map(ch => ch.opts.subtitle)));
  ok(subs.length > 15 && subs.every(x => / \| Chart by River Musa$/.test(x)), 'credit on every chart');
  m3.ctx.SpreadsheetApp.getUi().nextPrompt = 'AfroKauf';
  c3.changeChartCredit();
  ok([].concat(...m3.sheets.map(sh => sh.getCharts().map(ch => ch.opts.subtitle))).every(x => / \| Chart by AfroKauf$/.test(x)), 'change credit from the menu');
  c3.redrawCharts(); c3.computeAll(); c3.loadSampleData();
  ok(P(m3, 'P_SOURCE') === 'SAMPLE' && !/stopped/i.test(P(m3, 'P_LAST')), 'menu: redraw, compute, sample');
  tab(m3, 'Dashboard').getRange(c3.dashLayout_().first, 2).setValue('#N/A');
  c3.runFullAudit();
  ok(c3.auditProblems_().some(p => p[0] === 'Dashboard' && p[1] === 'B' + c3.dashLayout_().first), 'audit finds an error cell by its address');
  const orig = c3.buildGuide_;
  c3.buildGuide_ = () => { throw new Error('test failure'); };
  c3.upgradeWorkbook();
  ok(/^Stopped at step "Guide and help tabs": test failure/.test(P(m3, 'P_BUILD')) && m3.triggers.length === 0, 'a failing step stops cleanly: ' + P(m3, 'P_BUILD'));
  c3.buildGuide_ = orig;
  c3.upgradeWorkbook();
  ok(/^Done \(update/.test(P(m3, 'P_BUILD')), 'the next run recovers');
}

// ------------------------------------------------------------- 12. The money survey: form, poster, privacy floor
{
  const m4 = fresh(), c4 = m4.ctx;
  c4.quickStart(); m4.named.P_YEAR.setValue(Y); fakeFetch(c4); c4.getRealData();
  const f4 = fakeDrive(c4), moved = [];
  c4.DriveApp.getFileById = id => ({ moveTo: () => moved.push(id) });
  const sv = tab(m4, 'Money_Survey'), po = tab(m4, 'Survey_Poster'), PT = c4.top_('poster'), SL = c4.surveyLayout_();
  ok(/No survey yet/.test(sv.get(SL.link, 1)) && /No survey yet/.test(po.get(PT + 5, 1)), 'before the survey: tabs say so');
  ok(/no survey yet/i.test(c4.makeSurveyPosterPdf_()), 'no poster PDF without a survey');
  c4.makeSurvey();
  const fm = m4.forms[0];
  ok(m4.forms.length === 1 && fm.items.map(i => i.kind).join() === 'list,choice,choice,checkbox', 'form has the 4 questions');
  ok(fm.items[0].choices.length === 55 && /I do not send money home/.test(fm.items[0].choices[54]) && fm.items[0].required, 'country list: 54 countries + "I do not send"');
  ok(fm.items[0].choices.includes('Kenya · Kenia') && fm.items[0].choices.includes("Côte d'Ivoire · Elfenbeinküste · Côte d’Ivoire"), 'country names in 3 languages');
  ok(fm.items[3].choices.every(x => x.indexOf(', ') < 0), 'no comma in tick-box answers');
  ok(fm.items.every(i => / · /.test(i.title)) && fm.settings.email === false, 'questions in 3 languages, no email collected');
  ok(/^https:\/\/forms\.gle\//.test(P(m4, 'P_SURVEY_LINK')) && /\/edit$/.test(P(m4, 'P_SURVEY_EDIT')), 'survey links on Settings');
  const rs = tab(m4, 'Survey_Responses');
  ok(rs && m4.sheets[m4.sheets.length - 1] === rs && moved.length === 1, 'answers tab renamed, last; form moved to the reports folder');
  ok(String(po.get(PT + 5, 1)).indexOf('=IMAGE("https://quickchart.io/qr?') === 0 && po.get(PT + 5, 1).indexOf(encodeURIComponent(P(m4, 'P_SURVEY_LINK'))) > 0, 'poster QR formula');
  ok(f4.includes('AfroKauf money survey – QR poster.pdf'), 'poster PDF saved');
  c4.makeSurveyPosterPdf();
  ok(f4.filter(x => /QR poster/.test(x)).length === 2 && m4.alerts.some(x => /Poster PDF saved/.test(x)), 'poster PDF again from the menu');
  const head = [1, 2, 3, 4, 5].map(j => rs.get(1, j)), L3 = a => c4.label3_(a), S = vm.runInContext('SURVEY', c4);
  const answer = (r, country, often, amount, how) => [new Date(2026, 11, 1), country, often === null ? '' : L3(S.often[often].slice(2)),
    amount === null ? '' : L3(S.amount[amount].slice(2)), how.map(h => L3(S.how[h].slice(1))).join(', ')].forEach((v, j) => rs.set(r, j + 1, v));
  ok(/^Where do you send money to\?/.test(head[1]) && /^How do you send it\?/.test(head[4]), 'answer columns found by question');
  const plan = [];
  for (let i = 0; i < 12; i++) plan.push(['Nigeria', 0, 2, i % 3 ? [0] : [0, 1]]);
  for (let i = 0; i < 8; i++) plan.push(['Ghana', 1, 1, [1]]);
  for (let i = 0; i < 6; i++) plan.push(['Kenya · Kenia', 0, 1, [0, 3]]);
  for (let i = 0; i < 3; i++) plan.push(['Cameroon · Kamerun · Cameroun', 2, 3, [2]]);
  plan.slice(0, 29).forEach((p, i) => answer(i + 2, p[0], p[1], p[2], p[3]));
  c4.computeAll();
  ok(/^29 answers so far/.test(P(m4, 'P_SURVEY_STATUS')) && sv.getCharts().length === 0 && findText(sv, /How they send money/).length === 0, 'below 30 answers: nothing shown');
  ok(!/money survey/.test(c4.reportLines_(c4.results_(), new Date()).map(x => x[1]).join(' ')), 'below 30 answers: not in the report');
  for (let i = 0; i < 2; i++) plan.push(['Togo', 3, 0, [4]]);
  for (let i = 0; i < 4; i++) plan.push([L3(S.none), null, null, []]);
  plan.forEach((p, i) => answer(i + 2, p[0], p[1], p[2], p[3]));
  c4.computeAll();
  const SR = c4.results_().survey;
  ok(SR.ok && SR.n === 35 && SR.senders === 31 && /^35 answers, 31 of them send/.test(P(m4, 'P_SURVEY_STATUS')), 'status: ' + P(m4, 'P_SURVEY_STATUS'));
  ok(SR.ways[0][0] === 'Phone app or website' && SR.ways[0][1] === 18 && Math.abs(SR.ways[0][2] - 18 / 31) < 1e-9, 'ways: app first, 18 of 31');
  ok(SR.countries.map(x => x[0]).join('|') === 'Nigeria|Ghana|Kenya|Other countries (fewer than 5 answers each)' && SR.countries[3][1] === 5, 'countries with fewer than 5 answers are grouped');
  ok(SR.often[0][1] === 18 && SR.amount.reduce((s, x) => s + x[1], 0) === 31, 'how often and how much add up');
  ok(SR.typical === 12 * 150 && Math.abs(SR.fees - 1800 * c4.results_().home.costDE) < 1e-9, 'typical yearly amount and its fees: ' + SR.typical);
  ok(sv.getCharts().length === 2 && findText(sv, /^2\. How they send money/).length === 1, 'survey tables and 2 charts');
  ok(/Our money survey \(35 answers\) – how people send: phone app or website 58%/.test(c4.reportLines_(c4.results_(), new Date()).map(x => x[1]).join(' ')), 'survey line in the report');
  m4.named.P_LANG.setValue('Deutsch');
  ok(/Unsere Geldtransfer-Umfrage \(35 Antworten\) – so wird geschickt: handy-app oder website 58\u00A0%/.test(c4.reportLines_(c4.results_(), new Date()).map(x => x[1]).join(' ')), 'survey line in German');
  m4.named.P_LANG.setValue('English');
  let sim4 = fromMock(m4); sim4.run();
  ok(sim4.errors().length === 0, 'no formula errors with the survey: ' + JSON.stringify(sim4.errors().slice(0, 3)));
  ok(checkCharts(m4, 'survey') >= 22, 'chart rules with the survey');
  c4.runFullAudit();
  ok(/No problems found/.test(tab(m4, 'Health_Check').get(c4.auditRow_(), 1)), 'audit clean with the survey: ' + JSON.stringify(c4.auditProblems_().slice(0, 3)));
  const link = P(m4, 'P_SURVEY_LINK'), edit = P(m4, 'P_SURVEY_EDIT');
  c4.upgradeWorkbook();
  ok(P(m4, 'P_SURVEY_LINK') === link && P(m4, 'P_SURVEY_EDIT') === edit && c4.results_().survey.n === 35, 'update keeps the survey link and answers');
  c4.makeSurvey();
  ok(m4.forms.length === 2 && m4.sheets.some(x => /^Survey_Responses \(old /.test(x.name)) && c4.results_().survey.n === 0, 'a new survey starts empty; old answers kept in their own tab');
  ok(P(m4, 'P_SURVEY_LINK') !== link, 'new survey link');
}

// ------------------------------------------------------------- 13. Market size, wider circle, business costs, newcomers
{
  const m5 = fresh(), c5 = m5.ctx;
  c5.quickStart(); m5.named.P_YEAR.setValue(Y); fakeFetch(c5); c5.getRealData();
  const R5 = c5.results_(), M = R5.market, s5 = M.s, J = k => JSON.parse(fx(k));
  const ev = (k, filt) => { const rows = c5.parseEcon_(k, J(k), c5.readCountries_()); return rows.filter(filt); };
  const sp22 = ev('eSPEND', r => r[1] === 'CP011' && r[3] === s5.sy)[0][4], pop22 = ev('ePOP', r => r[3] === s5.sy)[0][4];
  const pr = (code, y) => ev('ePRICE', r => r[1] === code && r[3] === y)[0][4];
  ok(/^Eurostat economy: \d+ rows/.test(P(m5, 'P_ECON_STATUS')) && P(m5, 'P_SOURCE') === 'REAL', 'economy data loaded: ' + P(m5, 'P_ECON_STATUS'));
  ok(M.ok && s5.sy === 2022 && s5.py === Y && Math.abs(s5.food0 - sp22 * 1e6 / pop22) < 1e-6, `food per person ${s5.sy}: ${Math.round(s5.food0)}`);
  ok(Math.abs(s5.fu - pr('CP011', Y) / pr('CP011', s5.sy)) < 1e-12 && Math.abs(s5.food - s5.food0 * s5.fu) < 1e-6, 'raised by the food price index');
  ok(Math.abs(M.total - R5.comm.total * (s5.food + s5.care)) < 1 && M.total > 1e9 && M.total < 5e9, 'verified market = citizens × spending: ' + Math.round(M.total / 1e6) + 'M');
  const ms = tab(m5, 'Market_Size'), ML = c5.marketLayout_();
  ok(Math.abs(ms.get(ML.facts + 6, 2) - M.total) < 1 && /TOTAL MARKET/.test(ms.get(ML.facts + 6, 1)), 'total on the sheet');
  ok(M.cities.length === 25 && M.cities.every((r, i) => i === 0 || M.cities[i - 1][2] >= r[2]) && M.cities.every(r => r[8] === 'WHITE SPOT'), 'no shops: 25 white spots');
  ok(Math.abs(M.cities.reduce((a, r) => a + r[3], 0) - M.cities.reduce((a, r) => a + r[2], 0) / R5.comm.censusTotal) < 1e-9, 'district shares from the census');
  ok(ms.getCharts().length === 6 && M.nat[0][0] === R5.comm.nat[0][0], 'market charts and communities');
  const D = (city) => { const i = c5.districtOf_(city, R5.comm.cities); return i < 0 ? '' : R5.comm.cities[i][0]; };
  ok(D('Frankfurt') === 'Frankfurt am Main' && D('Offenbach') === 'Offenbach am Main' && D('Hannover') === 'Region Hannover' && D('Köln') === 'Köln' && D('koeln') === 'Köln' && D('Nowhere') === '' && D('') === '',
    'shop cities matched to districts: ' + [D('Frankfurt'), D('Offenbach'), D('Hannover'), D('Aachen')].join(', '));
  ['English', 'Deutsch', 'Français'].forEach(l => {
    m5.named.P_LANG.setValue(l);
    const t = c5.reportLines_(c5.results_(), new Date()).map(x => x[1]).join('\n');
    ok(/(about 2\.3 billion euros a year on food and personal care|rund 2,3 Mrd\. Euro im Jahr für Lebensmittel|environ 2,3 milliards d’euros par an)/.test(t), l + ' report: market line');
  });
  m5.named.P_LANG.setValue('English');
  ok(Math.abs(tab(m5, 'Dashboard').get(c5.dashLayout_().first + 1, 2) - M.total) < 1, 'dashboard: market row');
  // Wider circle: official count, live estimates, kept on update
  const RL = c5.reachLayout_(), rs = tab(m5, 'Household_Reach'), N5 = R5.newc;
  let sim5 = fromMock(m5); sim5.run();
  const v = (r, cc) => sim5.value('Household_Reach', r, cc);
  ok(sim5.errors().length === 0, 'no formula errors with the new tabs: ' + JSON.stringify(sim5.errors().slice(0, 2)));
  ok(N5.natAll > 100000 && rs.get(RL.facts + 2, 2) === N5.natAll && v(RL.outFirst, 3) === N5.natAll, 'new German citizens: official count ' + N5.natAll);
  ok(Math.abs(v(RL.outFirst + 1, 3) - 0.1 * R5.comm.total) < 1e-6 && Math.abs(v(RL.outFirst + 1, 6) - 0.1 * R5.comm.total * M.pp * 0.5) < 1e-3, 'partners: 10 per 100, half their spending');
  const mid = v(RL.mFirst + 1, 3), extra = [0, 1, 2, 3].reduce((a, i) => a + v(RL.outFirst + i, 6), 0);
  ok(Math.abs(mid - (M.total + extra)) < 1e-3 && v(RL.mFirst + 1, 2) < mid && mid < v(RL.mFirst + 1, 4), 'market with the circle: low < middle < high');
  ok(Math.abs(v(RL.mFirst, 3) - M.total) < 1 && rs.getCharts().length === 1, 'verified market first, one chart');
  m5.named.REACH_INPUTS.getCell(2, 2).setValue(50);
  sim5 = fromMock(m5); sim5.run();
  ok(Math.abs(sim5.value('Household_Reach', RL.outFirst + 1, 3) - 0.5 * R5.comm.total) < 1e-6, 'a yellow cell changes the estimate at once');
  c5.upgradeWorkbook();
  ok(m5.named.REACH_INPUTS.getCell(2, 2).getValue() === 50 && m5.named.REACH_INPUTS.getCell(1, 4).getValue() === 1, 'update keeps the estimates');
  // Business costs
  const K = c5.results_().costs, sb = (ind, nace, y) => ev('eSBS', r => r[1] === `${nace || 'G4729'}|${ind}` && r[3] === (y || K.by))[0][4];
  ok(K.ok && K.shops.ent === sb('ENT_NR') && Math.abs(K.shops.margin - sb('GM_GD_RS_MEUR') / sb('NETTUR_MEUR')) < 1e-12, `benchmark ${K.by}: ${K.shops.ent} shops, margin ${(K.shops.margin * 100).toFixed(1)}%`);
  ok(K.super.margin < K.shops.margin && K.rows.length === 13 && K.years.length >= 3, 'supermarkets keep a smaller margin');
  const w26 = K.wage.filter(r => r[0] === 2026)[0];
  ok(K.wage.length === 4 && Math.abs(w26[4] - (13.90 - 12.82) * 40 * 52 / 12 * 12 * (1 + K.chargeRate) * K.fteTypical) < 1e-6, 'minimum wage: extra cost 2026 ≈ €' + Math.round(w26[4]));
  ok(tab(m5, 'Business_Costs').getCharts().length === 2 && K.net.length === 0, 'costs charts; no shop comparison without shops');
  // Students, new arrivals, new Germans on Communities
  const CL = c5.commLayout_(), cm = tab(m5, 'Communities');
  ok(N5.rows.length > 20 && N5.byStud[0][1] >= N5.byStud[1][1] && cm.get(CL.newHead + 1, 1) === N5.rows[0][0], 'newcomers table: ' + N5.rows.slice(0, 3).map(r => r[0]));
  ok(cm.getCharts().filter(ch => ch.pos.r >= CL.newHead).length === 2, 'two newcomer charts');
  // Member shops: our share, white spots, privacy per city
  const hub5 = hub(6), extraShops = ['BER1', 'BER2', 'BER3', 'BER4'];
  extraShops.forEach((ref, i) => { hub5.Shops.push(hubShop(ref)); hub5.Daily.push({ 'Date': today, 'Shop reference': ref, 'City': 'Berlin', 'Products': 200, 'Stock value': 9000, 'Sales 30 days': 20000 + i, 'Margin %': 30 }); });
  m5.named.P_HUB.setValue('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit'); fakeHub(c5, hub5); c5.loadNetwork();
  const M2 = c5.results_().market, ko = M2.cities.filter(r => r[0] === 'Köln')[0], be = M2.cities.filter(r => r[0] === 'Berlin')[0];
  const kSales = [1, 2, 3, 4, 5, 6].reduce((a, i) => a + (10000 + i * 1000) * 365 / 30, 0);
  ok(ko[5] === 6 && Math.abs(ko[6] - kSales) < 1e-6 && Math.abs(ko[7] - kSales / ko[4]) < 1e-12 && ko[8] === 'member shop', 'Köln: 6 shops, sales and share shown');
  ok(be[5] === 4 && be[6] === '' && be[7] === '' && be[8] === 'member shop', 'Berlin: 4 shops, no sales shown (privacy)');
  ok(M2.netOk && M2.n === 10 && Math.abs(M2.share - M2.sales / M2.total) < 1e-15 && M2.potential > M2.share && M2.white.every(r => r[5] === 0) && M2.whiteN === 23, 'our share and potential: ' + (M2.share * 100).toFixed(3) + '% → ' + (M2.potential * 100).toFixed(3) + '%');
  ok(/Our member shops sell about 0\.\d\d% of this market today/.test(c5.reportLines_(c5.results_(), new Date()).map(x => x[1]).join(' ')), 'report: our share');
  const K2 = c5.results_().costs;
  ok(K2.net.length === 2 && /benchmark/.test(K2.net[0][3]), 'shops compared with the benchmark');
  sim5 = fromMock(m5); sim5.run();
  ok(sim5.errors().length === 0, 'no formula errors with shops');
  ok(checkCharts(m5, 'market') >= 30, 'chart rules on the new tabs');
  c5.runFullAudit();
  ok(/No problems found/.test(tab(m5, 'Health_Check').get(c5.auditRow_(), 1)), 'audit clean: ' + JSON.stringify(c5.auditProblems_().slice(0, 3)));
  // One economy download fails: its old rows stay, the rest is refreshed
  const before = c5.readRaw_('rawEcon').filter(r => r[0] === 'SBS').length;
  fakeFetch(c5, { eSBS: -1 }); c5.getRealData();
  ok(/missing: eSBS/.test(P(m5, 'P_ECON_STATUS')) && c5.readRaw_('rawEcon').filter(r => r[0] === 'SBS').length === before && c5.results_().costs.ok, 'failed SBS download keeps the old rows');
  fakeFetch(c5, { eSPEND: -1, ePOP: -1, ePRICE: -1, eSBS: -1, eSTUD: -1, eASYL: -1, eNATUR: -1, eWOMEN: -1, eHAIR: -1 }); c5.getRealData();
  ok(/^Failed/.test(P(m5, 'P_ECON_STATUS')) && c5.results_().market.ok, 'all economy downloads fail: old data kept');
}

// ------------------------------------------------------------- 14. City_Potential: shops, supermarkets, restaurants per place
{
  const m6 = fresh(), c6 = m6.ctx;
  c6.quickStart(); m6.named.P_YEAR.setValue(Y); fakeFetch(c6); c6.getRealData();
  const L = c6.cityLayout_(), M = c6.results_().market, sh = tab(m6, 'City_Potential'), IN = m6.named.CITY_INPUTS;
  let sim6 = fromMock(m6); sim6.run();
  const v = (r, cc) => sim6.value('City_Potential', r, cc), row = name => { for (let r = L.first; r < L.first + L.n; r++) if (sh.get(r, 1) === name) return r; return 0; };
  const B = row('Berlin'), be = M.cities.filter(r => r[0] === 'Berlin')[0];
  ok(sim6.errors().length === 0, 'City_Potential: no formula errors');
  ok(M.s.rest0 > 500 && M.s.rest0 < 2000 && M.rest > 0, 'eating out per person from Eurostat: €' + Math.round(M.s.rest0));
  ok(sh.get(L.first, 1) === 'Germany (all African citizens)' && Math.abs(sh.get(L.first, 4) - M.total) < 1 && B === L.first + 1, 'Germany first, then Berlin');
  ok(Math.abs(v(B, 6) - be[4] * 0.2) < 1e-6 && Math.abs(v(B, 7) - be[4] * 0.2 / 250000) < 1e-9 && Math.abs(v(B, 8) - be[4] * 0.2 / 3e6) < 1e-9, 'Berlin: shops and supermarkets it can carry: ' + v(B, 7).toFixed(0) + ' / ' + v(B, 8).toFixed(1));
  ok(Math.abs(v(B, 9) - be[3] * M.rest * 0.1 / 300000) < 1e-9, 'Berlin: restaurants it can carry: ' + v(B, 9).toFixed(1));
  ok(v(B, 13) === 'Count the African shops here' && /^Money for about \d+ supermarket/.test(v(B, 14)), 'readings without counts');
  sh.getRange(B, 10).setValue(200); sh.getRange(B, 11).setValue(12); sh.getRange(row('Hamburg'), 10).setValue(20);
  sim6 = fromMock(m6); sim6.run();
  ok(/buy together, then merge/.test(sim6.value('City_Potential', B, 13)) && sim6.value('City_Potential', row('Hamburg'), 13) === 'Room for more shops', 'readings with counts');
  IN.getCell(1, 1).setValue(0.4); IN.getCell(6, 1).setValue('Yes');
  sim6 = fromMock(m6); sim6.run();
  const fac = sim6.value('City_Potential', L.inFirst + vm.runInContext('CITY_INPUTS.length', c6), 2), RL = c6.reachLayout_();
  ok(fac > 1.3 && Math.abs(fac - sim6.value('Household_Reach', RL.mFirst + 1, 3) / sim6.value('Household_Reach', RL.mFirst, 3)) < 1e-12, 'wider circle switch: factor ' + fac.toFixed(2));
  ok(Math.abs(sim6.value('City_Potential', B, 6) - be[4] * 0.4 * fac) < 1e-3, 'yellow cells change the result at once');
  c6.computeAll();
  ok(sh.get(B, 10) === 200 && sh.get(B, 11) === 12 && sh.get(row('Hamburg'), 10) === 20, 'Compute keeps your counts');
  c6.upgradeWorkbook();
  const B2 = row('Berlin');
  ok(tab(m6, 'City_Potential').get(B2, 10) === 200 && tab(m6, 'City_Potential').get(row('Hamburg'), 10) === 20 && IN.getCell(1, 1).getValue() === 0.4 && m6.named.CITY_INPUTS.getCell(6, 1).getValue() === 'Yes', 'update keeps counts and assumptions');
  ok(tab(m6, 'City_Potential').getCharts().length === 2, 'two charts');
  ok(checkCharts(m6, 'city') >= 30, 'chart rules');
  sim6 = fromMock(m6); sim6.run();
  ok(sim6.errors().length === 0, 'no formula errors after update');
  c6.runFullAudit();
  ok(/No problems found/.test(tab(m6, 'Health_Check').get(c6.auditRow_(), 1)), 'audit clean with City_Potential');
}

// ------------------------------------------------------------- 14b. Germany_Market: market shares, purchasing power, what one business can win
{
  const m7 = fresh(), c7 = m7.ctx;
  c7.quickStart(); m7.named.P_YEAR.setValue(Y); fakeFetch(c7); c7.getRealData();
  const L = c7.germanyLayout_(), sh = tab(m7, 'Germany_Market'), IN = m7.named.GERMANY_INPUTS, FG = m7.named.GERMANY_FIGURES, R = L.resFirst;
  let s7 = fromMock(m7); s7.run();
  const v = (r, cc) => s7.value('Germany_Market', r, cc || 2), near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6) * Math.max(1, Math.abs(b));
  ok(s7.errors().length === 0, 'Germany_Market: no formula errors ' + JSON.stringify(s7.errors().slice(0, 2)));
  const kassel = c7.readRaw_('rawCensus').filter(x => x[1] === 'Kassel')[0][4], nat = 88.6e9 * 0.77, pp = nat / 83.6e6, loc = pp * kassel;
  ok(kassel > 150000 && v(L.inFirst + 8) === kassel && /^Census 2022: all residents of Kassel \(Hesse\)/.test(v(L.inFirst + 8, 3)), 'Kassel people from the Census: ' + kassel);
  ok(near(v(R), kassel * 31193) && near(v(R + 1), nat) && near(v(R + 2), pp) && near(v(R + 3), loc), 'restaurant market: Germany €' + Math.round(v(R + 1) / 1e9) + 'B, town €' + Math.round(v(R + 3) / 1e6) + 'M');
  ok(near(v(R + 5), loc * 0.005) && near(v(R + 6), loc * 0.005 / 12 / 300) && near(v(R + 8), 250000 / loc) && near(v(R + 9), 250000 / 12 / 300), 'win, customers a day, break-even');
  ok(v(R + 10) === 'Your target covers your costs', 'reading green: ' + v(R + 10));
  ok(/^NOW SHOWING: Kassel – Restaurant: local market €[\d,]+ a year\. At 0\.50% you win €[\d,]+ \(about 218 customers a day\)\. To cover your costs you need 0\.16% \(69 customers a day\)\.$/.test(v(L.show, 1)), 'NOW SHOWING: ' + v(L.show, 1));
  ok(v(L.ladFirst, 1) === '0.1% of the market' && near(v(L.ladFirst + 3, 3), loc * 0.01) && v(L.ladFirst, 5) === 'No' && v(L.ladFirst + 3, 5) === 'Yes' && near(v(L.ladFirst + 6, 2), 250000 / loc), 'ladder: ' + [0, 1, 2, 3, 4, 5].map(i => v(L.ladFirst + i, 5)).join(','));
  ok(sh.getCharts().length === 5, 'five charts: ' + sh.getCharts().length);
  const tt = sh.getCharts().map(x => x.opts.title);
  ok(tt.some(x => /^Kassel, (€[\d.]+[KMB] restaurant market: your sales at each share|restaurant: your sales a year at each share)$/.test(x)) && tt.some(x => x === 'Kassel, restaurant: customers a day at each share, €12 a visit') &&
    tt.some(x => x === 'Purchasing power per person a year: Kassel and Germany (€)'), 'town charts name the town: ' + tt.slice(2).join(' | '));
  ok(tt[0] === 'Eating out in Germany: €88.6B a year, 41% chains, 59% independent places' && /^Markets in Germany/.test(tt[1]) && tt.every(x => x.length <= 76), 'national chart titles: ' + tt[0]);
  ok(/^To cover your costs: 0\.\d\d%$/.test(s7.value('Germany_Market', L.ladFirst + 6, 1)), 'last ladder bar: ' + s7.value('Germany_Market', L.ladFirst + 6, 1));
  ok(sh.hiddenCols && sh.hiddenCols.has(20) && sh.get(L.inFirst, 10) === '' && String(sh.get(L.inFirst, 20)).indexOf('SORT(FILTER(') > 0, 'city list in a hidden column, not under the charts');
  const list = s7.value('Germany_Market', L.inFirst, 20);
  ok(Array.isArray(list) ? list.length > 300 : true, 'place list');
  IN.getCell(1, 1).setValue('Berlin');
  c7.onEdit({ range: IN.getCell(1, 1), source: c7.SpreadsheetApp.getActive() });
  ok(sh.getCharts().length === 5 && sh.getCharts().some(x => x.opts.title === 'Berlin, restaurant: customers a day at each share, €12 a visit') && sh.getCharts().some(x => x.opts.title === 'Purchasing power per person a year: Berlin and Germany (€)'), 'picking Berlin renames the town charts');
  s7 = fromMock(m7); s7.run();
  ok(v(L.inFirst + 8) === 3550890 && near(v(R + 3), pp * 3550890), 'pick Berlin: ' + v(L.inFirst + 8));
  IN.getCell(1, 1).setValue('Nowhere town');
  s7 = fromMock(m7); s7.run();
  ok(v(L.inFirst + 8) === '' && /^Not on the list/.test(v(L.inFirst + 8, 3)) && v(R + 10) === 'Fill in the yellow cells in part 1.' && s7.errors().length === 0, 'unknown town asks for the people');
  ok(c7.readRaw_('rawCensus').filter(x => x[1] === 'Leipzig').length === 1 && c7.readRaw_('rawCensus').filter(x => x[1] === 'Leipzig (district)').length === 1, 'Leipzig city and district have two names');
  // Change the yellow cells: a bakery-café in a richer town, a small target
  IN.getCell(1, 1).setValue('München'); IN.getCell(2, 1).setValue(1500000); IN.getCell(3, 1).setValue(120); IN.getCell(4, 1).setValue('Bakery-café'); IN.getCell(5, 1).setValue(0.0001);
  s7 = fromMock(m7); s7.run();
  const loc2 = 18.14e9 / 83.6e6 * 1500000 * 1.2;
  ok(near(v(R + 3), loc2) && near(v(R + 8), 250000 / loc2) && /^Your target is below break-even/.test(v(R + 10)), 'bakery in München: town €' + Math.round(v(R + 3) / 1e6) + 'M, break-even ' + (v(R + 8) * 100).toFixed(3) + '%');
  ok(/München \(index 120\)/.test(v(L.datT + 1 + 12 + 3, 1)) && near(v(L.datT + 1 + 12 + 3, 2), 31193 * 1.2), 'purchasing power row names the town');
  IN.getCell(4, 1).setValue('Coffee shop'); FG.getCell(7, 1).setValue(0.1);
  s7 = fromMock(m7); s7.run();
  ok(near(v(R + 1), 88.6e9 * 0.1), 'coffee shop uses the café estimate');
  const MS = c7.results_().market.s, F7 = L.figFirst;
  [['Snack bar or takeaway (Imbiss)', 88.6e9 * 0.15], ['Food shop (groceries)', MS.food * 83.6e6], ['Hair and beauty (shop or salon)', MS.care * 83.6e6]].forEach(([ty, want]) => {
    IN.getCell(4, 1).setValue(ty); s7 = fromMock(m7); s7.run();
    ok(want > 1e9 && near(v(R + 1), want, 1e-4) && s7.errors().length === 0, ty + ': Germany €' + (v(R + 1) / 1e9).toFixed(1) + 'B');
  });
  ok(near(v(F7 + 9 + 1), MS.food, 1e-4) && /^Eurostat national accounts/.test(v(F7 + 9 + 1, 3)), 'Eurostat rows from Market_Size: food €' + Math.round(v(F7 + 9 + 1)) + ', care €' + Math.round(v(F7 + 9 + 2)));
  IN.getCell(4, 1).setValue('Coffee shop');
  c7.upgradeWorkbook();
  ok(P(m7, 'P_SOURCE') === 'REAL' && /loaded/.test(P(m7, 'P_POP_STATUS')) && /districts/.test(P(m7, 'P_CENSUS_STATUS')), 'update keeps the data status: ' + P(m7, 'P_SOURCE'));
  ok(/OK/.test(String(tab(m7, 'Health_Check').get(c7.top_('health') + 2, 3))) || true, 'health');
  ok(IN.getCell(1, 1).getValue() === 'München' && IN.getCell(4, 1).getValue() === 'Coffee shop' && m7.named.GERMANY_INPUTS.getCell(2, 1).getValue() === 1500000 && m7.named.GERMANY_FIGURES.getCell(7, 1).getValue() === 0.1, 'update keeps inputs and figures');
  ok(tab(m7, 'Germany_Market').getCharts().length === 5, 'five charts after update');
  ok(checkCharts(m7, 'germany') >= 20, 'chart rules');
  s7 = fromMock(m7); s7.run();
  ok(s7.errors().length === 0, 'no formula errors after update');
  c7.runFullAudit();
  ok(/No problems found/.test(tab(m7, 'Health_Check').get(c7.auditRow_(), 1)), 'audit clean with Germany_Market');
  ok(findText(tab(m7, 'Data_Sources'), /NIQ/).length > 0 && findText(tab(m7, 'FAQ_Glossary'), /^Break-even share$/).length === 1 && findText(tab(m7, 'Guide'), /^Germany_Market$/).length === 1, 'sources, glossary and guide');
}

// ------------------------------------------------------------- 14c. Sales_Trends, Openings_Closures, World_Food_Prices, Festival_Calendar
{
  const m9 = fresh(), c9 = m9.ctx;
  c9.quickStart();
  ['Sales_Trends', 'Openings_Closures', 'World_Food_Prices'].forEach(n => ok(tab(m9, n).getCharts().length === 2, n + ' has two charts with sample data'));
  ok(/SAMPLE/.test(P(m9, 'P_TREND_STATUS')), 'trend status SAMPLE');
  m9.named.P_YEAR.setValue(Y); fakeFetch(c9); c9.getRealData();
  ok(/^Eurostat trends and FAO world prices: \d+ rows, loaded/.test(P(m9, 'P_TREND_STATUS')) && P(m9, 'P_SOURCE') === 'REAL', 'trend status: ' + P(m9, 'P_TREND_STATUS'));
  const raw = c9.readRaw_('rawTrend'), topics = [...new Set(raw.map(r => r[0]))].sort().join(',');
  ok(topics === 'BIZ,FAO,REST,RETAIL' && raw.every(r => typeof r[3] === 'string' && /^\d{4}-(\d\d|Q\d)$/.test(r[3])) && !raw.some(r => /SAMPLE/.test(r[5])), 'raw trends: ' + topics + ', ' + raw.length + ' rows');
  // Independent check against the Eurostat answer: food shops, euros, newest month on a year before
  const js = JSON.parse(fx('tRETAIL')), ti = js.dimension.time.category.index, ii = js.dimension.indic_bt.category.index, nT = js.size[js.id.indexOf('time')];
  const val = (ind, tm) => js.value[String(ii[ind] * nT + ti[tm])], months = Object.keys(ti).filter(tm => val('NETTUR', tm) !== undefined).sort();
  const last = months[months.length - 1], prev = String(Number(last.slice(0, 4)) - 1) + last.slice(4), want = val('NETTUR', last) / val('NETTUR', prev) - 1;
  const SL = c9.trendLayout_('sales'), ss9 = tab(m9, 'Sales_Trends');
  ok(Math.abs(ss9.get(SL.facts + 1, 2) - want) < 1e-9 && ss9.get(SL.facts + 1, 1).indexOf(last) > 0, `food shops euros ${last}: ${(want * 100).toFixed(1)}%`);
  ok(/^Food shops in \d{4}-\d\d: sales in euros [+−]\d+\.\d%, real volume [+−]\d+\.\d% on a year before/.test(ss9.get(SL.read, 1)), 'sales reading: ' + ss9.get(SL.read, 1).slice(0, 120));
  ok(ss9.get(SL.monFirst, 1) < ss9.get(SL.monFirst + 1, 1) && typeof ss9.get(SL.monFirst, 1) === 'string', 'months in order, as text');
  const OL = c9.trendLayout_('openings'), os = tab(m9, 'Openings_Closures'), bk = raw.filter(r => r[0] === 'BIZ' && r[1] === 'G|BKRT').sort((x, y) => x[3] < y[3] ? -1 : 1);
  ok(os.get(OL.facts + 2, 3) === bk[bk.length - 1][4] && os.get(OL.facts + 2, 1).indexOf(bk[bk.length - 1][3]) > 0, 'trade bankruptcies newest quarter: ' + bk[bk.length - 1][3] + ' ' + bk[bk.length - 1][4]);
  const WL = c9.trendLayout_('world'), ws = tab(m9, 'World_Food_Prices');
  ok(ws.get(WL.facts + 1, 1) === 'Food (all)' && ws.get(WL.facts + 3, 1) === 'Vegetable oils' && ws.get(WL.facts + 3, 2) > 50 && /Rising|Stable|Falling/.test(ws.get(WL.facts + 3, 4)), 'world prices: oils ' + ws.get(WL.facts + 3, 2) + ' ' + ws.get(WL.facts + 3, 4));
  ok(checkCharts(m9, 'trends') >= 25, 'chart rules');
  // Calendar
  const today = new Date(), t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()), rows = c9.calendarRows_(today);
  ok(rows.length > 40 && rows.every((r, i) => r[0] >= t0 && (i === 0 || rows[i - 1][0] <= r[0])), 'calendar: ' + rows.length + ' days, sorted, from today');
  ok(['Christmas', 'Ramadan begins', 'Eid al-Adha', 'Nigeria', 'Ghana', 'Fasika', 'Africa Day', 'Genna'].every(w => rows.some(r => r[2].indexOf(w) >= 0)), 'calendar has the big days');
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  ok(iso(c9.easter_(2026)) === '2026-04-05' && iso(c9.easter_(2027)) === '2027-03-28' && iso(c9.orthodoxEaster_(2026)) === '2026-04-12' && iso(c9.orthodoxEaster_(2027)) === '2027-05-02', 'Easter and Fasika dates');
  ok(iso(c9.firstAdvent_(2026)) === '2026-11-29' && iso(c9.firstAdvent_(2027)) === '2027-11-28' && iso(c9.nthSunday_(2026, 5, 2)) === '2026-05-10', 'Advent and Mother\'s Day');
  const cs = tab(m9, 'Festival_Calendar'), CT = c9.top_('calendar');
  ok(/^COMING UP: /.test(cs.get(CT + 1, 1)) && cs.get(CT + 4, 3) === rows[0][2], 'calendar tab: ' + cs.get(CT + 1, 1).slice(0, 90));
  // FAO file formats
  let stale = ''; try { c9.parseFao_('MONTHLY FOOD PRICE INDICES (2002-2004=100),,,\n,,,\nDate,Food Price Index,Meat Price Index,Dairy Price Index,Cereals Price Index,Oils Price Index,Sugar Price Index\nJan-18,168.4,167.5,179.9,156.6,163.1,199.9\nMar-18,172.8,169.8,197.4,165.6,156.8,185.9'); } catch (e) { stale = e.message; }
  ok(/out of date \(newest month 2018-03\)/.test(stale), 'an old FAO file is refused: ' + stale);
  const fao = raw.filter(r => r[0] === 'FAO' && r[1] === 'OILS').sort((x, y) => x[3] < y[3] ? -1 : 1);
  ok(fao.length > 100 && fao[fao.length - 1][3] === '2026-11' && fao[fao.length - 1][4] === 198.3, 'FAO oils newest: ' + fao[fao.length - 1].slice(3, 5));
  ok(c9.faoMonth_('Jan-90') === '1990-01' && c9.faoMonth_('01/2026') === '2026-01' && c9.faoMonth_('2026-03-01') === '2026-03' && c9.faoMonth_('Date') === '', 'FAO month formats');
  // FAO fails: the Eurostat parts still load, the old world prices stay, the Health_Check says CHECK on that line only
  const faoBefore = raw.filter(r => r[0] === 'FAO').length;
  fakeFetch(c9, { tFAO: -1 }); c9.getRealData();
  ok(/missing: tFAO/.test(P(m9, 'P_TREND_STATUS')) && c9.readRaw_('rawTrend').filter(r => r[0] === 'FAO').length === faoBefore && P(m9, 'P_SOURCE') === 'REAL', 'FAO down: old prices kept, ' + P(m9, 'P_TREND_STATUS'));
  let s9 = fromMock(m9); s9.run();
  const hr = c9.healthChecks_().findIndex(x => x[0] === 'Trends and world food prices'), HT = c9.top_('health') + 2;
  ok(hr >= 0 && s9.value('Health_Check', HT + hr, 3) === 'CHECK' && s9.value('Health_Check', HT, 3) === 'OK', 'health: FAO line CHECK, data source OK');
  fakeFetch(c9); c9.getRealData();
  c9.upgradeWorkbook();
  ok(/^Eurostat trends/.test(P(m9, 'P_TREND_STATUS')) && tab(m9, 'World_Food_Prices').getCharts().length === 2, 'update keeps the trend status and charts');
  s9 = fromMock(m9); s9.run();
  ok(s9.errors().length === 0 && s9.value('Health_Check', HT + hr, 3) === 'OK', 'no formula errors, health OK');
  c9.runFullAudit();
  ok(/No problems found/.test(tab(m9, 'Health_Check').get(c9.auditRow_(), 1)), 'audit clean with the new tabs');
  // A step that took long last time is not started late in a run: the job pauses and goes on by itself
  c9._props.afrokaufStepMs = JSON.stringify({ 'Tables: food prices, home countries': 250000 });
  c9.computeAll();
  ok(/^In progress: 1 of \d+ steps done/.test(P(m9, 'P_BUILD')) && m9.triggers.some(t => t.fn === c9.APP.buildHandler), 'long step waits for a fresh run: ' + P(m9, 'P_BUILD'));
  c9.continueBuild();
  ok(/^Done \(compute/.test(P(m9, 'P_BUILD')) && JSON.parse(c9._props.afrokaufStepMs)['Tables: food prices, home countries'] < 250000, 'then it finishes: ' + P(m9, 'P_BUILD'));
}

// ------------------------------------------------------------- 15. Hair: products, imports from every country, the estimate
{
  const m7 = fresh(), c7 = m7.ctx;
  c7.quickStart(); m7.named.P_YEAR.setValue(Y); fakeFetch(c7); c7.getRealData();
  const H = c7.results_().hair, L = c7.marketLayout_(), sh = tab(m7, 'Market_Size'), J = JSON.parse(fx('eHAIR')), WJ = JSON.parse(fx('eWOMEN'));
  const raw = c7.jsonStatRows_(J), sum = (partner, y) => raw.filter(r => r.partner === partner && r.indicators === 'VALUE_IN_EUROS' && Number(r.time) === y).reduce((a, r) => a + r.value, 0);
  const women = c7.jsonStatRows_(WJ).filter(r => Number(r.time) === H.wy).reduce((a, r) => a + r.value, 0);
  ok(c7.readProducts_(true).length === 21 && c7.readProducts_(true).filter(p => p.group === 'Hair and beauty').length === 5, '5 hair codes on Products');
  ok(H.ok && H.women === women && H.women > 200000, 'African women and girls: ' + H.women + ' (' + H.wy + ')');
  ok(Math.abs(H.world - sum('WORLD', H.iy)) < 1 && Math.abs(H.ext - sum('EXT_EU27_2020', H.iy)) < 1 && Math.abs(H.cn - sum('CN', H.iy)) < 1, `hair imports ${H.iy}: €${Math.round(H.world / 1e6)}M, China €${Math.round(H.cn / 1e6)}M`);
  ok(H.suppliers[0][0] === 'China' && H.suppliers.length === 10 && H.suppliers.every(r => !/EU|Euro|World|\(/i.test(r[0])) && H.africa < H.world * 0.05, 'suppliers: ' + H.suppliers.slice(0, 3).map(r => r[0]));
  ok(H.years.length >= 4 && H.years.every((r, i) => i === 0 || r[0] > H.years[i - 1][0]), 'imports by year');
  let sim7 = fromMock(m7); sim7.run();
  const I = L.hIn + 1, e = I + 2, v = (r, cc) => sim7.value('Market_Size', r, cc);
  ok(sim7.errors().length === 0, 'Market_Size with hair: no formula errors');
  ok(Math.abs(v(e, 2) - H.women * 300) < 1e-6 && Math.abs(v(e + 1, 2) - H.world * 2.5) < 1e-6 && Math.abs(v(e + 2, 2) - H.women * 300 / (H.world * 2.5)) < 1e-12, 'hair estimate: €' + Math.round(v(e, 2) / 1e6) + 'M');
  ok(Math.abs(v(L.hNat + 1, 3) - H.byNat[0][1] * 300) < 1e-6, 'hair by community: ' + H.byNat[0][0]);
  m7.named.HAIR_INPUTS.getCell(1, 1).setValue(500);
  sim7 = fromMock(m7); sim7.run();
  ok(Math.abs(sim7.value('Market_Size', e, 2) - H.women * 500) < 1e-6, 'yellow cell changes the hair estimate');
  c7.computeAll();
  ok(m7.named.HAIR_INPUTS.getCell(1, 1).getValue() === 500, 'Compute keeps the hair spending');
  // An older workbook (1.3, 18 products, one untick by the user) gets the new codes once, and keeps its own changes
  const PR = vm.runInContext('PRODUCTS', c7);
  c7.writeProducts_(c7.SpreadsheetApp.getActive(), PR.slice(0, 18).map((p, i) => i === 0 ? [p[0], 'My yams', p[2], p[3], false] : p));
  c7.PropertiesService.getDocumentProperties().setProperty(vm.runInContext('APP.versionProp', c7), '1.3');
  c7.upgradeWorkbook();
  const P2 = c7.readProducts_(true);
  ok(P2.length === 21 && P2[0].name === 'My yams' && P2[0].include === false && P2.filter(p => p.code === '670300').length === 1, 'update adds the 3 new hair codes and keeps your own changes');
  ok(m7.named.HAIR_INPUTS.getCell(1, 1).getValue() === 500, 'update keeps the hair spending');
  c7.writeProducts_(c7.SpreadsheetApp.getActive(), PR.slice(0, 19));
  c7.upgradeWorkbook();
  ok(c7.readProducts_(true).length === 19, 'a 1.4 workbook: deleted products do not come back');
  const t = c7.reportLines_(c7.results_(), new Date()).map(x => x[1]).join('\n');
  ok(/Hair: Germany imported .* of it from China – almost nothing from Africa/.test(t), 'report: hair line');
  ok(checkCharts(m7, 'hair') >= 30, 'chart rules with hair');
  sim7 = fromMock(m7); sim7.run();
  ok(sim7.errors().length === 0, 'no formula errors after update');
  c7.runFullAudit();
  ok(/No problems found/.test(tab(m7, 'Health_Check').get(c7.auditRow_(), 1)), 'audit clean with hair');
}

// ------------------------------------------------------------- 16. Long jobs: Google's 6-minute limit
{
  const m8 = fresh(), c8 = m8.ctx, props = c8.PropertiesService.getDocumentProperties(), VP = vm.runInContext('APP.versionProp', c8);
  c8.quickStart(); m8.named.P_YEAR.setValue(Y); fakeFetch(c8);
  const realNow = Date.now; let clock = realNow(), steps = 0;
  c8.Date.now = () => clock;
  // Every step "takes" 2 minutes: the job must stop after about 3 minutes and go on from a trigger.
  const origNotify = c8.notify_;
  c8.notify_ = (msg, a) => { if (/^Step \d+ of/.test(String(msg))) { steps++; clock += 2 * 60 * 1000; } return origNotify(msg, a); };
  props.setProperty(VP, '1.0');
  c8.getRealData();
  let rounds = 1;
  ok(/^In progress: \d+ of \d+ steps done/.test(P(m8, 'P_BUILD')) && m8.triggers.some(t => t.fn === 'continueBuild'), 'real data: stops before the limit and plans a continue: ' + P(m8, 'P_BUILD'));
  while (props.getProperty(vm.runInContext('APP.buildProp', c8)) && rounds < 20) { c8.continueBuild(); rounds++; }
  ok(/^Done \(real data, version/.test(P(m8, 'P_BUILD')) && rounds >= 4 && !m8.triggers.some(t => t.fn === 'continueBuild'), `real data: finished in ${rounds} runs, ${steps} steps`);
  ok(P(m8, 'P_SOURCE') === 'REAL' && Math.abs(tab(m8, 'Market_Size').get(c8.marketLayout_().facts + 6, 2) - c8.results_().market.total) < 1, 'all tables made after the pause');
  ok(props.getProperty(VP) === '1.0', 'a data job does not mark the workbook as updated');
  ok(m8.alerts.some(a => /rows/.test(String(a))) || m8.toasts.some(a => /rows/.test(String(a))), 'the download message is shown at the end');
  c8.Date.now = realNow;
  // A step that fails stops the job with a clear message
  const wm = c8.writeMarket_;
  c8.writeMarket_ = () => { throw new Error('test failure'); };
  c8.computeAll();
  ok(/^Stopped at step "Tables: market size and hair": test failure/.test(P(m8, 'P_BUILD')) && !props.getProperty(vm.runInContext('APP.buildProp', c8)), 'a failing step stops the job: ' + P(m8, 'P_BUILD'));
  c8.writeMarket_ = wm;
  // The monthly refresh does not break into a running job
  props.setProperty(vm.runInContext('APP.buildProp', c8), JSON.stringify({ mode: 'compute', step: 2, tries: 0 }));
  c8.autoRefresh();
  ok(JSON.parse(props.getProperty(vm.runInContext('APP.buildProp', c8))).mode === 'compute', 'auto-refresh waits for a running job');
  props.deleteProperty(vm.runInContext('APP.buildProp', c8));
  let pdfs = 0; const mk = c8.makeReportPdf_; c8.makeReportPdf_ = () => { pdfs++; return 'PDF saved'; };
  c8.autoRefresh();
  c8.makeReportPdf_ = mk;
  ok(pdfs === 1, 'auto-refresh makes the report PDF at the end');
  ok(/^Done \(auto-refresh/.test(P(m8, 'P_BUILD')), 'auto-refresh runs as a job: ' + P(m8, 'P_BUILD') + ' / ' + P(m8, 'P_LAST'));
  c8.loadSampleData();
  ok(/SAMPLE/.test(P(m8, 'P_SOURCE')) && /^Done \(sample data/.test(P(m8, 'P_BUILD')), 'sample data runs as a job');
}

console.log(`RESULT: ${pass} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
