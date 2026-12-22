// Runs every menu action of Code.gs against the mock, with the real API answers saved in fixtures/.
// Usage: node tests/workflows.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const FIX = path.join(__dirname, 'fixtures'), Y = Number(fs.readFileSync(path.join(FIX, 'year.txt'), 'utf8'));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg); } };
const fresh = () => { delete require.cache[require.resolve('./mock')]; return require('./mock'); };
const fx = k => fs.readFileSync(path.join(FIX, k + '.json'), 'utf8');
const keyOf = url => /migr_pop1ctz/.test(url) ? 'pop' : /cens_21/.test(url) ? 'census' : /prc_hicp/.test(url) ? 'food'
  : /comext/.test(url) ? (/reporter=DE&/.test(url) ? 'impDE' : /EXT_EU27_2020/.test(url) ? 'impEXT' : 'impEU')
    : /PA\.NUS\.FCRF/.test(url) ? 'FX' : /BX\.TRF/.test(url) ? 'REMIT' : /COST\.IB/.test(url) ? 'COST_IN' : /COST\.OB/.test(url) ? 'COST_DE' : /datamapper/.test(url) ? 'INFL' : '?';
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

console.log(`RESULT: ${pass} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
