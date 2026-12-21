// Runs every menu action and every dropdown value against the mock, and checks what the user would see.
'use strict';
const { load, check, summary } = require('./harness');

function allCells(env, fn) {
  env.ss.getSheets().forEach(s => { for (const [k, x] of s.cells) fn(s, k, x); });
}
function noJunk(env, label) {
  let bad = [];
  allCells(env, (s, k, x) => { if (typeof x.v === 'string' && /undefined|NaN|\[object|Infinity/.test(x.v)) bad.push(s.name + '!' + k + ' "' + x.v.slice(0, 60) + '"'); });
  check(bad.length === 0, label + ': no undefined/NaN/[object] text in any cell. ' + bad.slice(0, 5).join(' | '));
}
function nowOk(env, tab, label) {
  const L = env.ctx.L;
  const now = String(env.val(tab, L.NOW, 1));
  const key = String(env.val(tab, L.PICK, L.KEY_COL));
  const picks = env.ctx.pickerValues_(env.sheet(tab)).join('|');
  check(now.indexOf('NOW SHOWING') === 0, `${label}: ${tab} NOW line ok ("${now.slice(0, 90)}")`);
  check(key === picks, `${label}: ${tab} redrawn for the current selection (${key} vs ${picks})`);
}
function auditCounts(env) {
  const v = env.props.LAST_AUDIT || '';
  const m = /(\d+) PASS, (\d+) WARN, (\d+) FAIL/.exec(v);
  return m ? { pass: +m[1], warn: +m[2], fail: +m[3] } : null;
}
function auditRows(env) {
  const sh = env.sheet(env.ctx.T.HEALTH), L = env.ctx.L, out = [];
  for (let r = L.CONTENT + 2; r < L.CONTENT + 60; r++) { const a = sh.getRange(r, 1).getValue(), b = sh.getRange(r, 2).getValue(); if (b === 'PASS' || b === 'WARN' || b === 'FAIL') out.push([a, b, sh.getRange(r, 3).getValue()]); }
  return out;
}

// ======================================================================
console.log('1. Build with SAMPLE data');
let env = load();
let { ctx } = env;
const T = ctx.T, L = ctx.L;
ctx.onOpen();
check(env.menu && env.menu.items.length >= 10, 'menu created');
env.menu.items.forEach(([label, fn]) => check(typeof ctx[fn] === 'function', 'menu item "' + label + '" calls an existing function ' + fn));
ctx.menuBuild();
check(!env.props.JOB, 'build job finished in one run');
check(env.ss.getSheets().map(s => s.name).join(',') === ctx.TAB_ORDER.join(','), 'tabs in the right order, Sheet1 removed: ' + env.ss.getSheets().map(s => s.name).join(','));
check(env.triggers.filter(t => /^job/.test(t.fn)).length === 0 && env.triggers.filter(t => t.fn === 'onEditInstalled').length === 1, 'no job triggers left after the build, one edit trigger (' + env.triggers.map(t => t.fn).join(',') + ')');
ctx.TAB_ORDER.forEach(n => check(/^SAMPLE DATA/.test(env.val(n, L.BANNER, 1)), n + ' shows the SAMPLE banner'));
ctx.TAB_ORDER.forEach(n => check(/^WHAT THIS SHOWS/.test(env.val(n, L.BOX, 1)) && /^WATCH OUT FOR/.test(env.val(n, L.BOX + 3, 1)), n + ' has the 4-line explanation box'));
Object.keys(ctx.PICKERS).forEach(n => nowOk(env, n, 'after build'));
let a = auditCounts(env);
check(a && a.fail === 0, 'audit after build has no FAIL: ' + env.props.LAST_AUDIT);
auditRows(env).filter(r => r[1] !== 'PASS').forEach(r => console.log('     audit ' + r[1] + ': ' + r[0] + ' - ' + String(r[2]).slice(0, 160)));
check(env.sheet(T.SCORES).getLastRow() === L.CONTENT + 54 * ctx.BUSINESSES.length, 'Scores has 54 x ' + ctx.BUSINESSES.length + ' rows');
check(env.sheet(T.DETAIL).getLastRow() === L.CONTENT + 54 * ctx.INDICATORS.length, 'Scores_Detail has 54 x indicators rows');
check(env.sheet(T.PROFILE).getCharts().length === 2 && env.sheet(T.RANK).getCharts().length === 1 && env.sheet(T.TRENDS).getCharts().length === 1, 'charts present');
check(/Kenya/.test(env.sheet(T.PROFILE).getCharts()[0].spec.options.title), 'profile chart title names the country');
// Trends year labels stay text (so the chart uses them as the x-axis)
const yearCell = env.val(T.TRENDS, L.CONTENT + 3, 1);
check(typeof yearCell === 'string' && /^\d{4}$/.test(yearCell), 'Trends year labels are text, got ' + typeof yearCell + ' ' + yearCell);
const hdYear = env.val(T.PROFILE, L.CONTENT + 1, L.CHART_COL + 3);
check(typeof hdYear === 'string', 'Profile HDI chart years are text');
noJunk(env, 'after build');
check(ctx.growthMeta_() && ctx.growthMeta_().mode === 'SAMPLE' && ctx.readGrowth_().list.length > 54, 'growth figures start as SAMPLE, with other regions for the world ranking');
check(ctx.ladderMeta_() && ctx.ladderMeta_().mode === 'SAMPLE' && ctx.readLadderRows_().length > 100, 'value ladders start as SAMPLE');
check(env.sheet(T.GROWTH).getCharts().length === 1 && env.sheet(T.LADDER).getCharts().length === 1, 'growth and ladder charts present');
const cells = env.ss.getSheets().reduce((s, x) => s + x.maxRows * x.maxCols, 0);
check(cells < 3000000, 'workbook size ' + cells + ' cells (Google limit 10,000,000)');

// ======================================================================
console.log('2. Every dropdown value');
const names = ctx.pickerList_('countries');
check(names.length === 54, '54 countries in the country dropdown');
names.forEach(n => { env.edit(T.PROFILE, L.PICK, 2, n); });
nowOk(env, T.PROFILE, 'profile last country');
// check a few profiles in detail
['Kenya', 'Libya', 'Nigeria', 'Seychelles', 'South Sudan'].forEach(n => {
  env.edit(T.PROFILE, L.PICK, 2, n);
  const now = String(env.val(T.PROFILE, L.NOW, 1));
  check(now.indexOf('NOW SHOWING: ' + n) === 0, 'profile NOW line names ' + n);
  const sh = env.sheet(T.PROFILE);
  const txt = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, 1).getValues().map(r => String(r[0])).join('\n');
  ['A. KEY FACTS', 'B. OPPORTUNITY SCORES', 'C. VERDICT', 'D. RED, AMBER', 'E. EVERY INDICATOR', 'F. WHERE THE FOOD COMES FROM', 'G. COUNTRY FACTS', 'H. NEXT STEPS'].forEach(s => check(txt.indexOf(s) >= 0, n + ' profile has section ' + s));
  check(/Best fits in /.test(txt), n + ' profile has a verdict sentence');
  check(/Why /.test(txt), n + ' profile explains why');
});
nowOk(env, T.PROFILE, 'profile');
ctx.BUSINESSES.forEach(b => ['All Africa'].concat(ctx.REGIONS).forEach(r => {
  env.edit(T.RANK, L.PICK, 2, b.name); env.edit(T.RANK, L.PICK, 5, r);
  const now = String(env.val(T.RANK, L.NOW, 1));
  check(now.indexOf('NOW SHOWING: ' + b.name + ' in ' + r) === 0, 'ranking shows ' + b.short + ' / ' + r);
}));
nowOk(env, T.RANK, 'ranking');
['All Africa'].concat(ctx.REGIONS).forEach(r => { env.edit(T.MAP, L.PICK, 2, r); check(String(env.val(T.MAP, L.NOW, 1)).indexOf('NOW SHOWING: ' + r) === 0, 'map shows ' + r); });
nowOk(env, T.MAP, 'map');
check(env.sheet(T.MAP).getConditionalFormatRules().length === 1, 'map has the colour scale');
[['Kenya', 'Nigeria', '(none)'], ['Egypt', 'Morocco', 'Tunisia'], ['Libya', 'Chad', 'Ghana']].forEach(([x, y, z]) => {
  env.edit(T.COMPARE, L.PICK, 2, x); env.edit(T.COMPARE, L.PICK, 5, y); env.edit(T.COMPARE, L.PICK, 8, z);
  check(String(env.val(T.COMPARE, L.NOW, 1)).indexOf('NOW SHOWING: ' + x + ' vs ' + y) === 0, 'compare ' + x + '/' + y + '/' + z);
});
nowOk(env, T.COMPARE, 'compare');
ctx.pickerList_('indicators').forEach(i => {
  env.edit(T.TRENDS, L.PICK, 2, i);
  const now = String(env.val(T.TRENDS, L.NOW, 1));
  const isRef = i === 'Has a sea coast';
  check(now.indexOf('NOW SHOWING: ' + i) === 0 || isRef, 'trends shows ' + i + ' (' + now.slice(0, 60) + ')');
});
env.edit(T.TRENDS, L.PICK, 2, 'Human Development Index (HDI)');
env.edit(T.TRENDS, L.PICK, 8, '(none)');
nowOk(env, T.TRENDS, 'trends');
// car, skills and ideas pages work on sample data too
['Kenya', 'Libya'].forEach(n => { env.edit(T.CARS, L.PICK, 2, n); nowOk(env, T.CARS, 'cars sample ' + n); env.edit(T.SKILLS, L.PICK, 2, n); nowOk(env, T.SKILLS, 'skills sample ' + n); });
ctx.pickerList_('ideas').forEach(t => { env.edit(T.IDEAS, L.PICK, 6, t); nowOk(env, T.IDEAS, 'ideas sample ' + t); });
env.edit(T.IDEAS, L.PICK, 6, 'All themes'); env.edit(T.CARS, L.PICK, 2, 'Kenya'); env.edit(T.SKILLS, L.PICK, 2, 'Kenya');
let threw = false;
try { env.edit(T.PROFILE, L.PICK, 2, 'Atlantis'); } catch (e) { threw = true; }
check(threw, 'dropdown refuses a value not in the list');
noJunk(env, 'after all dropdowns');

// ======================================================================
console.log('3. Weights: edit, bad input, recalculate, reset');
const wsh = env.sheet(T.WEIGHTS);
let wRow = null, pRow = null;
for (let r = L.CONTENT; r <= wsh.getLastRow(); r++) { const id = wsh.getRange(r, 1).getValue(); if (id === 'PV') wRow = r; if (id === 'WAT') pRow = r; }
check(wRow && pRow, 'Weights tab has the PV indicator row and the WAT pillar row');
const before = env.val(T.SCORES, L.CONTENT + 1, 6);
env.edit(T.WEIGHTS, pRow, 3 + 3, 90); // WAT stability weight 15 -> 90
check(/^NOT YET APPLIED/.test(env.val(T.WEIGHTS, L.NOW, 1)), 'weights edit shows NOT YET APPLIED');
ctx.menuAudit();
check(auditRows(env).some(r => r[0] === 'Weights applied' && r[1] === 'WARN'), 'audit warns that weights are not applied');
env.edit(T.WEIGHTS, wRow, 5, 'abc');
ctx.menuRecalculate();
check(/^Weights in use/.test(env.val(T.WEIGHTS, L.NOW, 1)), 'recalculate clears the warning');
const after = env.val(T.SCORES, L.CONTENT + 1, 6);
check(before !== after, 'changing weights changed the score (' + before + ' -> ' + after + ')');
ctx.menuAudit();
check(auditRows(env).some(r => r[0] === 'Weights' && r[1] === 'WARN' && /abc/.test(r[2])), 'audit lists the bad weight "abc"');
ctx.menuResetWeights();
check(env.val(T.WEIGHTS, pRow, 6) === 15 && env.val(T.WEIGHTS, wRow, 5) === 4, 'reset brings back default weights');
check(env.val(T.SCORES, L.CONTENT + 1, 6) === before, 'scores return to the original after reset');

// settings
const ssh = env.sheet(T.SETTINGS);
let gateRow = null;
for (let r = L.CONTENT; r <= ssh.getLastRow(); r++) if (ssh.getRange(r, 1).getValue() === 'RISK_GATE') gateRow = r;
ssh.getRange(gateRow, 2).setValue('lots');
ctx.menuRecalculate(); ctx.menuAudit();
check(auditRows(env).some(r => r[0] === 'Settings' && r[1] === 'WARN'), 'audit warns about the invalid setting');
ssh.getRange(gateRow, 2).setValue(25);

// ======================================================================
console.log('4. Download real data (fixtures of real API answers)');
env.bomUrl = /SP\.POP\.TOTL/;           // World Bank sometimes adds an invisible BOM
env.flakyUrl = /EG\.ELC\.ACCS\.ZS/;     // first try fails, retry works
env.failUrl = /SH\.STA\.BFED\.ZS/;      // this one always fails
ctx.menuDownload();
check(!env.props.JOB, 'download finished');
const st = ctx.getStatus_();
const notReal = ctx.INDICATORS.filter(i => i.src !== 'CALC' && i.src !== 'REF' && st[i.id].s !== 'REAL').map(i => i.id + ':' + st[i.id].s);
check(notReal.length === 1 && notReal[0] === 'BFED:FAILED', 'all indicators REAL except the one made to fail: ' + notReal.join(', '));
check(ctx.dataMode_() === 'REAL', 'data mode REAL');
ctx.TAB_ORDER.forEach(n => check(/^REAL DATA/.test(env.val(n, L.BANNER, 1)), n + ' shows the REAL banner'));
// spot checks against the raw fixture
const fx = env.fixtures;
const wbVal = (code, iso, year) => { const j = JSON.parse(fx['WB|' + code]); const r = j[1].find(x => x.countryiso3code === iso && x.date === String(year)); return r ? r.value : null; };
const D = ctx.readData_();
const ser = (id, iso) => ctx.series_(D, id, iso);
check(ser('POP', 'KEN')[2025] === wbVal('SP.POP.TOTL', 'KEN', 2025), 'Kenya population 2025 matches the World Bank (' + ser('POP', 'KEN')[2025] + ')');
check(ser('ELEC', 'NGA')[2024] === wbVal('EG.ELC.ACCS.ZS', 'NGA', 2024), 'Nigeria electricity 2024 loaded after one failed try');
check(Object.keys(ser('BFED', 'KEN')).length === 0, 'failed indicator has no leftover SAMPLE numbers');
check(ser('HDI', 'LBY')[2010] === 0.755 && ser('HDI', 'LBY')[2011] === 0.718, 'Libya HDI 2010 0.755, 2011 0.718 (UNDP via Our World in Data)');
check(Math.abs(ser('PV', 'KEN')[2025] - wbVal('GOV_WGI_PV.EST', 'KEN', 2025)) < 1e-9, 'Kenya political stability from the governance source');
const ct = JSON.parse(fx['CT|2024|' + 404] || 'null');
const ctKen = JSON.parse(fx['CT|2024|' + ctx.COUNTRIES[ctx.COUNTRIES.findIndex(c => c[0] === 'KEN') - (ctx.COUNTRIES.findIndex(c => c[0] === 'KEN') % 9)][2]]);
const kenDairy = ctKen.data.filter(r => r.reporterCode === 404 && /^040[1-6]$/.test(r.cmdCode)).reduce((s, r) => s + r.primaryValue, 0);
check(Math.abs(ser('CT_DAI', 'KEN')[2024] - Math.round(kenDairy)) < 1, 'Kenya dairy imports 2024 = sum of HS 0401-0406 (' + Math.round(kenDairy) + ')');
const imp = ser('IMP_DAI', 'KEN')[2024], pop24 = ser('POP', 'KEN')[2024];
check(Math.abs(imp - ser('CT_DAI', 'KEN')[2024] / pop24) < 0.001, 'dairy imports per person = total / population');
const births = ser('BIRTHS', 'NGA')[2024];
check(Math.abs(births - Math.round(ser('CBRT', 'NGA')[2024] * ser('POP', 'NGA')[2024] / 1000)) <= 1, 'births per year calculated');
const fxK = ser('FX', 'NGA');
check(Math.abs(ser('FXDEP5', 'NGA')[2024] - (1 - fxK[2019] / fxK[2024]) * 100) < 0.01, 'Nigeria currency loss over 5 years calculated (' + ser('FXDEP5', 'NGA')[2024] + '%)');
check(ser('SEA', 'UGA')[2026] === 0 && ser('SEA', 'KEN')[2026] === 1, 'sea coast flag from Country_Reference');
let calls = env.calls.length;
check(env.calls.filter(u => /comtrade/.test(u) && /[?&]partnerCode=0&/.test(u) && !/flowCode=X/.test(u) && !/cmdCode=(8703|4011|4012|850710)/.test(u)).length === 24, 'UN Comtrade totals called 24 times (4 years x 6 groups)');
const supCalls = env.calls.filter(u => /comtrade/.test(u) && !/[?&]partnerCode=0&/.test(u));
check(supCalls.length >= 50, 'UN Comtrade supplier countries: ' + supCalls.length + ' calls');
check(supCalls.filter(u => /reporterCode=818&/.test(u)).length >= 2, 'Egypt (many suppliers) was split into several calls to stay under the 500-row limit');
a = auditCounts(env);
check(a && a.fail === 0, 'audit after download has no FAIL: ' + env.props.LAST_AUDIT);
auditRows(env).filter(r => r[1] !== 'PASS').forEach(r => console.log('     audit ' + r[1] + ': ' + r[0] + ' - ' + String(r[2]).slice(0, 200)));
Object.keys(ctx.PICKERS).forEach(n => nowOk(env, n, 'after download'));
noJunk(env, 'after download');
// Libya profile: the case the user asked about
env.edit(T.PROFILE, L.PICK, 2, 'Libya');
const lsh = env.sheet(T.PROFILE);
const ltxt = lsh.getRange(L.CONTENT, 1, lsh.getLastRow() - L.CONTENT + 1, 1).getValues().map(r => String(r[0])).join('\n');
console.log('     Libya verdict: ' + (ltxt.split('\n').find(l => /^Best fits/.test(l)) || '').slice(0, 220));
console.log('     Libya: ' + (ltxt.split('\n').find(l => /^(HIGH RISK|Stability score)/.test(l)) || '').slice(0, 220));
env.edit(T.PROFILE, L.PICK, 2, 'Kenya');
const ktxt = lsh.getRange(L.CONTENT, 1, lsh.getLastRow() - L.CONTENT + 1, 1).getValues().map(r => String(r[0])).join('\n');
console.log('     Kenya verdict: ' + (ktxt.split('\n').find(l => /^Best fits/.test(l)) || '').slice(0, 260));

// FAO food balance and supplier countries
const fst = ctx.getStatus_();
const faoInds = ctx.INDICATORS.filter(i => i.src === 'FAO');
check(faoInds.length === 40 && faoInds.every(i => fst[i.id].s === 'REAL' && /FAO food balance/.test(fst[i.id].msg)), '40 FAO food balance indicators loaded from the zip');
check(Object.keys(ser('PRD_POUL', 'KEN')).length >= 10 && ser('PRD_POUL', 'KEN')[2022] === 93000, 'Kenya chicken production 2022 = 93,000 tonnes (FAO gives 1000 t)');
check(Object.keys(ser('PRD_POUL', 'SOM')).length === 0, 'Somalia: no FAO food balance (not covered by FAO)');
const ssrK = ser('SSR_WHEAT', 'KEN');
check(ssrK[2022] === ctx.round_(100 * 369 / (369 + 1813 - 48), 1), 'Kenya wheat made in the country 2022 = 369 / (369 + 1813 - 48) = ' + ssrK[2022] + '%');
const fsec = (txt) => txt.slice(txt.indexOf('F. WHERE THE FOOD'), txt.indexOf('G. COUNTRY FACTS'));
const kF = fsec(ktxt);
check(/Chicken \(poultry meat\)/.test(kF) && /Wheat/.test(kF) && /WHO SELLS TO KENYA/.test(kF), 'Kenya profile section F lists the foods and the supplier countries');
const prow = (() => { for (let r = L.CONTENT; r <= lsh.getLastRow(); r++) if (lsh.getRange(r, 1).getValue() === 'Wheat (flour, bread)') return r; return null; })();
check(prow && typeof lsh.getRange(prow, 4).getValue() === 'number' && lsh.getRange(prow, 4).getValue() < 50, 'Kenya wheat row: under 50% made in the country (' + (prow && lsh.getRange(prow, 4).getValue()) + '%)');
check(prow && /Mostly imported/.test(lsh.getRange(prow, 12).getValue()), 'Kenya wheat reading says "Mostly imported"');
const supK = ctx.readSuppliers_().filter(r => r[0] === 'KEN');
check(supK.length > 30 && supK.some(r => r[2] === 'DAI' && r[5] === 0) && supK.some(r => r[2] === 'DAI' && r[5] === 1), 'Suppliers tab has Kenya: total and top suppliers per business');
const kDai = supK.filter(r => r[2] === 'DAI' && r[5] > 0);
check(kDai.length <= 5 && kDai.every((r, i) => i === 0 || r[8] <= kDai[i - 1][8]), 'Kenya dairy suppliers: at most 5, biggest first (' + kDai.map(r => r[6] + ' ' + r[9] + '%').join(', ') + ')');
const kRice = supK.find(r => r[2] === 'RIC' && r[5] === 1);
check(kRice && typeof kRice[12] === 'number' && Math.abs(kRice[12] - kRice[8] / (kRice[10] * 1000)) < 0.01, 'import price per kg = value / weight (Kenya rice from ' + (kRice && kRice[6]) + ': $' + (kRice && kRice[12]) + '/kg)');
check(lsh.getRange(L.CONTENT, 5, lsh.getLastRow() - L.CONTENT + 1, 1).getValues().some(r => /India \d+% \(\$[0-9.]+m, \$[0-9.,]+\/kg\)/.test(String(r[0]))), 'Kenya profile shows import prices per kg next to each supplier');
check(ctx.getStatus_().TARIFF.s === 'REAL' && ctx.getStatus_().ACCT.s === 'REAL', 'import duty and account ownership downloaded');
const kA = ktxt.slice(ktxt.indexOf('A. KEY FACTS'), ktxt.indexOf('B. OPPORTUNITY'));
check(['Import duty', 'Money sent home', 'Foreign direct investment', 'Internet users', 'bank or mobile-money account'].every(t => kA.indexOf(t) >= 0), 'key facts show import duty, remittances, foreign investment, internet and accounts');
console.log('     Kenya section F: ' + kF.split('\n').filter(l => /^(Chicken|Wheat|Rice)/.test(l)).join(' | ').slice(0, 300));
env.edit(T.PROFILE, L.PICK, 2, 'Somalia');
const stxt = lsh.getRange(L.CONTENT, 1, lsh.getLastRow() - L.CONTENT + 1, 1).getValues().map(r => String(r[0])).join('\n');
check(/FAO publishes no food balance figures for Somalia/.test(stxt), 'Somalia profile explains that FAO has no figures');
env.edit(T.PROFILE, L.PICK, 2, 'Kenya');

// ======================================================================
console.log('4b. Targets: medians of other regions, gaps and the businesses that close them');
const TG = ctx.readTargets_().byId;
const minY = new ctx.Date().getFullYear() - ctx.readSettings_().MAX_DATA_AGE;
const medOf = (arr) => { const a = arr.slice().sort((x, y) => x - y); const n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };
const benchMed = (code, isos) => {
  const j = JSON.parse(fx['WBB|' + code]);
  return medOf(j[1].filter(r => (isos === '*' ? ctx.isCountryCode_(r.countryiso3code) : isos.split(' ').includes(r.countryiso3code)) && Number(r.date) >= minY).map(r => r.value));
};
const SAS = ctx.BENCH_REGIONS[0], EU = ctx.BENCH_REGIONS.find(r => r.id === 'EU27');
check(TG.ELEC && TG.ELEC.data === 'REAL' && Math.abs(TG.ELEC.vals.SASIA - benchMed('EG.ELC.ACCS.ZS', SAS.isos)) < 1e-4,
  'South Asia median of electricity access = median of the World Bank figures for its 8 countries (' + (TG.ELEC && TG.ELEC.vals.SASIA) + '%)');
check(TG.STUNT && Math.abs(TG.STUNT.vals.EU27 - (benchMed('SH.STA.STNT.ME.ZS', EU.isos) || 0)) < 1e-4 || (TG.STUNT && !ctx.isNum_(TG.STUNT.vals.EU27)), 'EU median of child stunting matches the World Bank figures (or EU countries have none)');
check(Math.abs(TG.PV.vals.WORLD - benchMed('GOV_WGI_PV.EST', '*')) < 1e-4 && TG.PV.n.WORLD > 150, 'world median of political stability uses every country (' + TG.PV.n.WORLD + '), not groups of countries');
check(TG.MILK && TG.MILK.data === 'REAL' && TG.MILK.n.EU27 >= 20, 'milk supply targets from Our World in Data (EU countries counted: ' + (TG.MILK && TG.MILK.n.EU27) + ')');
check(TG.MPW && TG.MPW.data === 'REAL' && TG.MPW.vals.EU27 < TG.MPW.vals.SASIA, 'plastic waste not managed: Europe lower than South Asia (' + (TG.MPW && TG.MPW.vals.EU27) + ' vs ' + (TG.MPW && TG.MPW.vals.SASIA) + ' kg)');
const withPb = ctx.benchIndicators_().filter(i => ctx.playbook_(i.id));
check(withPb.filter(i => TG[i.id] && TG[i.id].data === 'REAL').length >= withPb.length - 2, 'region figures for ' + withPb.filter(i => TG[i.id] && TG[i.id].data === 'REAL').length + ' of ' + withPb.length + ' indicators with a target');
check(Object.keys(ctx.GAP_PLAYBOOK).every(id => ctx.indById_(id)) && Object.keys(ctx.GAP_PLAYBOOK).every(id => ctx.GAP_PLAYBOOK[id].biz.every(b => ctx.bizById_(b))), 'every gap rule names a real indicator and real businesses');
// the Gap_To_Target page for Kenya against South Asia
env.edit(T.GAPS, L.PICK, 2, 'Kenya');
env.edit(T.GAPS, L.PICK, 6, 'South Asia');
nowOk(env, T.GAPS, 'gap page Kenya vs South Asia');
const gsh = env.sheet(T.GAPS);
const gtxt = () => gsh.getRange(L.CONTENT, 1, gsh.getLastRow() - L.CONTENT + 1, 1).getValues().map(r => String(r[0])).join('\n');
const findRow = (sh, label) => { for (let r = L.CONTENT; r <= sh.getLastRow(); r++) if (String(sh.getRange(r, 1).getValue()) === label) return r; return null; };
const elec = ctx.indById_('ELEC');
const er = findRow(gsh, elec.name + ' (' + elec.unit + ')');
const kElec = ctx.readResults_().val.KEN.ELEC.v, kPop = ctx.readResults_().val.KEN.POP.v;
check(er && Math.abs(gsh.getRange(er, 5).getValue() - TG.ELEC.vals.SASIA) < 1e-6, 'Kenya electricity row shows the South Asia target');
const people = (TG.ELEC.vals.SASIA - kElec) / 100 * kPop;
check(er && String(gsh.getRange(er, 7).getValue()) === ctx.count_(people) + ' more people', 'size of the electricity gap = gap x population (' + (er && gsh.getRange(er, 7).getValue()) + ')');
check(er && /Solar \(\d+\)/.test(gsh.getRange(er, 12).getValue()), 'electricity gap names the solar business with its Kenya score (' + (er && gsh.getRange(er, 12).getValue()) + ')');
const gt = gtxt();
check(/A\. BUSINESSES THAT CLOSE THE MOST GAPS IN KENYA/.test(gt) && /B\. GAPS THAT ARE BUSINESS OPPORTUNITIES/.test(gt) && /E\. ALL REGIONS SIDE BY SIDE/.test(gt), 'gap page has its sections');
const nowSas = String(env.val(T.GAPS, L.NOW, 1));
const behindN = (t) => Number((/behind on (\d+) of/.exec(t) || [0, -1])[1]);
env.edit(T.GAPS, L.PICK, 6, 'European Union');
const nowEu = String(env.val(T.GAPS, L.NOW, 1));
check(behindN(nowEu) > behindN(nowSas), 'Kenya is behind on more indicators against the EU (' + behindN(nowEu) + ') than against South Asia (' + behindN(nowSas) + ')');
console.log('     ' + nowSas.slice(0, 260));
noJunk(env, 'gap page');
// the Profile shows the target column and the biggest gaps
const ktxt2 = lsh.getRange(L.CONTENT, 1, lsh.getLastRow() - L.CONTENT + 1, 1).getValues().map(r => String(r[0])).join('\n');
check(/D2\. BIGGEST GAPS TO THE TARGET \(South Asia median/.test(ktxt2), 'Kenya profile has the gap section (South Asia from Settings)');
check(lsh.getRange(L.CONTENT + 1, 5).getValue() === 'South Asia median (target)', 'key facts table has the target column');
console.log('     Kenya D2: ' + (ktxt2.split('\n').find(l => /^1\. /.test(l) && /South Asia/.test(l)) || '').slice(0, 300));
// the target region in Settings changes the Profile; a wrong value falls back to South Asia
const setRow = (key) => { const sh = env.sheet(T.SETTINGS); for (let r = L.CONTENT + 1; r <= sh.getLastRow(); r++) if (sh.getRange(r, 1).getValue() === key) return r; return null; };
env.sheet(T.SETTINGS).getRange(setRow('TARGET_REGION'), 2).setValue('European Union');
ctx.renderPage_(T.PROFILE);
check(lsh.getRange(L.CONTENT + 1, 5).getValue() === 'European Union median (target)', 'TARGET_REGION = European Union changes the Profile');
env.sheet(T.SETTINGS).getRange(setRow('TARGET_REGION'), 2).setValue('Mars');
check(ctx.readSettings_().TARGET_REGION === 'South Asia' && ctx.readSettings_()._problems.some(p => /TARGET_REGION/.test(p)), 'an unknown target region falls back to South Asia and is reported');
env.sheet(T.SETTINGS).getRange(setRow('TARGET_REGION'), 2).setValue('South Asia');
ctx.renderPage_(T.PROFILE);
// Trends shows the target line
env.edit(T.TRENDS, L.PICK, 2, elec.name);
const tsh = env.sheet(T.TRENDS);
const thead = tsh.getRange(L.CONTENT + 2, 1, 1, 6).getValues()[0];
check(thead[5] === 'South Asia (target)' && tsh.getRange(L.CONTENT + 3, 6).getValue() === TG.ELEC.vals.SASIA, 'Trends adds the South Asia target line for electricity');
env.edit(T.TRENDS, L.PICK, 2, 'Human Development Index (HDI)');
// recycling businesses
const ctKen2 = (codes) => ctKen.data.filter(r => r.reporterCode === 404 && codes.includes(r.cmdCode)).reduce((s2, r) => s2 + r.primaryValue, 0);
check(Math.abs(ser('CT_PLA', 'KEN')[2024] - Math.round(ctKen2(['3901', '3902', '3907']))) < 1, 'Kenya plastic imports 2024 = HS 3901 + 3902 + 3907 (' + ser('CT_PLA', 'KEN')[2024] + ')');
check(Math.abs(ser('CT_TEX', 'KEN')[2024] - Math.round(ctKen2(['6309']))) < 1 && ser('CT_TEX', 'KEN')[2024] > 0, 'Kenya used-clothes imports 2024 = HS 6309 (' + ser('CT_TEX', 'KEN')[2024] + ')');
check(ctx.getStatus_().MPW.s === 'REAL' && ctx.isNum_(ctx.readResults_().val.KEN.MPW.v), 'plastic waste per person loaded (Kenya ' + ctx.readResults_().val.KEN.MPW.v + ' kg)');
const rk = ctx.readResults_();
check(ctx.isNum_(rk.biz.KEN.PLA.total) && ctx.isNum_(rk.biz.KEN.TEX.total), 'Kenya has scores for plastic recycling (' + rk.biz.KEN.PLA.total + ') and textile recycling (' + rk.biz.KEN.TEX.total + ')');
// a Weights tab from an older version (without the recycling columns) still reads right
const wsh4b = env.sheet(T.WEIGHTS);
let hdrRow = null; for (let r = L.CONTENT; r <= wsh4b.getLastRow(); r++) if (wsh4b.getRange(r, 1).getValue() === 'Indicator ID') { hdrRow = r; break; }
const plaCol = wsh4b.getRange(hdrRow, 1, 1, wsh4b.getLastColumn()).getValues()[0].indexOf('Plastic recycling') + 1;
const keepHdr = wsh4b.getRange(hdrRow, plaCol).getValue(), keepCell = wsh4b.getRange(hdrRow + 1, plaCol).getValue();
wsh4b.getRange(hdrRow, plaCol).setValue(''); wsh4b.getRange(hdrRow + 1, plaCol).setValue('text');
const W2 = ctx.readWeights_();
check(W2.problems.length === 0 && W2.ind.MPW[ctx.BUSINESSES.findIndex(b => b.id === 'PLA')] === 5, 'Weights tab without a recycling column: defaults used, no false warning');
wsh4b.getRange(hdrRow, plaCol).setValue(keepHdr); wsh4b.getRange(hdrRow + 1, plaCol).setValue(keepCell);
env.edit(T.PROFILE, L.PICK, 2, 'Kenya');

// ======================================================================
console.log('4c. Growth ranking (IMF) and value ladders (UN Comtrade exports)');
{
  const pageText = (n) => { const sh = env.sheet(n); return sh.getRange(1, 1, sh.getLastRow(), 14).getValues().map(r => r.filter(v => v !== '').join(' | ')).join('\n'); };
  const gm = ctx.growthMeta_();
  check(gm && gm.mode === 'REAL' && gm.imf >= 150, 'growth figures REAL from the IMF (' + (gm && gm.imf) + ' countries)');
  const G = ctx.readGrowth_();
  check(!G.byIso.SSQ && !G.byIso.AFQ && !G.byIso.SAQ, 'IMF region totals (Africa, sub-Saharan Africa, South Asia) are not ranked as countries');
  // rank 1 = the biggest IMF figure for last year among real countries in the IMF answer
  const Y = ctx.thisYear_();
  const imf = JSON.parse(fx['IMF|growth']).values.NGDP_RPCH, imfNames = JSON.parse(fx['IMF|names']).countries;
  const best = Object.keys(imf).filter(k => imfNames[k] && imf[k][Y - 1] !== undefined && imf[k][Y - 1] !== null).sort((x, y) => imf[y][Y - 1] - imf[x][Y - 1])[0];
  const R = ctx.growthRanking_(G, 'LAST');
  check(R.list[0].row.iso === best && Math.abs(R.list[0].v - imf[best][Y - 1]) < 1e-9, 'fastest growing economy last year = the IMF\'s own top figure (' + best + ' ' + imf[best][Y - 1] + '%)');
  check(R.nAfrica === Object.keys(ctx.africaIsos_()).filter(k => R.byIso[k]).length && R.nAfrica >= 50, R.nAfrica + ' African countries ranked, Africa ranks run 1..' + R.nAfrica);
  const gh = R.byIso.GHA;
  check(gh && gh.rank > 1 && gh.arank >= 1 && gh.arank <= gh.rank, 'Ghana has a world rank (' + (gh && gh.rank) + ') and an Africa rank (' + (gh && gh.arank) + ')');
  check(/A\. THE 20 FASTEST|FASTEST/.test(pageText(T.GROWTH)) && pageText(T.GROWTH).indexOf('Ghana') >= 0, 'Growth_Ranking page shows the top 20 and Ghana');
  check(/Why/.test(pageText(T.GROWTH)) && !/undefined|NaN/.test(pageText(T.GROWTH)), 'Growth_Ranking explains why, with no broken text');
  ctx.GROWTH_MEASURES.forEach(m => { env.edit(T.GROWTH, L.PICK, 2, m.name); nowOk(env, T.GROWTH, 'growth ' + m.id); });
  ['Nigeria', 'Libya', 'South Sudan'].forEach(n => { env.edit(T.GROWTH, L.PICK, 6, n); check(String(env.val(T.GROWTH, L.NOW, 1)).indexOf(n) >= 0, 'growth page NOW line names ' + n); });
  env.edit(T.GROWTH, L.PICK, 2, 'Last year'); env.edit(T.GROWTH, L.PICK, 6, 'Ghana');

  const lm = ctx.ladderMeta_();
  check(lm && lm.mode === 'REAL' && !lm.failed && lm.done === lm.steps, 'value ladders REAL, every download step worked (' + (lm && lm.done) + ' of ' + (lm && lm.steps) + ')');
  const LR = ctx.readLadderRows_();
  check(LR.every(r => r[14] !== 'SAMPLE' && !/SAMPLE/.test(String(r[13]))) && LR.length > 500, 'no SAMPLE ladder rows left (' + LR.length + ' rows)');
  const lsh = env.sheet(T.LADDATA);
  const codeCells = lsh.getRange(L.CONTENT + 1, 4, lsh.getLastRow() - L.CONTENT, 1).getValues().map(r => r[0]);
  check(codeCells.every(v => typeof v === 'string' && /^HS \d{4,6}$/.test(v)) && codeCells.indexOf('HS 090111') >= 0, 'HS codes stored as text, coffee keeps its leading 0 (HS 090111)');
  // shares and ranks make sense for every product and year
  const bad = [];
  const groups = {};
  LR.forEach(r => { (groups[r[3] + '|' + r[4]] = groups[r[3] + '|' + r[4]] || []).push(r); });
  Object.keys(groups).forEach(k => {
    const g = groups[k], w = g.find(r => r[5] === 'WORLD');
    const af = g.filter(r => r[5] !== 'WORLD' && r[5] !== 'TOP');
    const sum = af.reduce((s, r) => s + (Number(r[7]) || 0), 0);
    if (!w || sum > Number(w[7]) * 1.0001) bad.push(k + ' Africa more than the world');
    af.concat(g.filter(r => r[5] === 'TOP')).forEach(r => { if (!(r[10] >= 1) || !(r[11] >= 0 && r[11] <= 100.0001)) bad.push(k + ' ' + r[6] + ' rank ' + r[10] + ' share ' + r[11]); });
    const ranks = af.map(r => r[10]); if (new Set(ranks).size < ranks.length - 2) bad.push(k + ' many equal ranks');
  });
  check(bad.length === 0, 'every product and year: Africa no bigger than the world, ranks from 1, shares 0-100%: ' + bad.slice(0, 4).join('; '));
  // countries that did not report: the buyers' figures fill the gap
  const LD = ctx.readLadder_();
  const gin = LD.idx['2606'] && LD.idx['2606'][Y - 2] && LD.idx['2606'][Y - 2].af.GIN;
  check(gin && gin.mirror && gin.v > 1e9 && gin.rank === 1, 'Guinea bauxite ' + (Y - 2) + ' from the buying countries: ' + (gin && Math.round(gin.v / 1e6)) + 'm US$, world rank ' + (gin && gin.rank));
  check(gin && gin.p > 0.02 && gin.p < 0.15, 'Guinea bauxite price per kg is realistic ($' + (gin && gin.p) + '): wrong weights from a buyer are left out');
  check(lm.mirror > 20, lm.mirror + ' figures from buying countries added for countries that did not report');
  const ghana = ctx.ladderSummary_(LD, ctx.LADDERS.find(l => l.id === 'COCOA'), 'GHA');
  check(ghana && ghana.raw.v > 5e8 && ghana.raw.p > 1 && ghana.raw.p < 15 && ghana.extra > 0, 'Ghana cocoa: beans ' + Math.round(ghana.raw.v / 1e6) + 'm US$ at $' + ghana.raw.p.toFixed(2) + '/kg, ' + Math.round(ghana.extra / 1e6) + 'm US$ more one step up');
  const africaCocoa = ctx.ladderSummary_(LD, ctx.LADDERS.find(l => l.id === 'COCOA'), null);
  check(africaCocoa.raw.share > 50 && africaCocoa.fin.share < 10, 'Africa sells ' + Math.round(africaCocoa.raw.share) + '% of the world\'s cocoa beans but ' + africaCocoa.fin.share.toFixed(1) + '% of its chocolate');
  env.edit(T.LADDER, L.PICK, 2, 'Guinea'); env.edit(T.LADDER, L.PICK, 6, 'Bauxite and aluminium');
  const gtxt = pageText(T.LADDER);
  check(/Guinea \*/.test(gtxt) && /did not report these exports itself/.test(gtxt), 'Guinea page marks the buyers\' figures with * and explains them');
  ctx.pickerList_('ladders').forEach(p => { env.edit(T.LADDER, L.PICK, 6, p); nowOk(env, T.LADDER, 'ladder ' + p); });
  ['Kenya', 'Nigeria', 'Seychelles'].forEach(n => { env.edit(T.LADDER, L.PICK, 2, n); nowOk(env, T.LADDER, 'ladder ' + n); });
  env.edit(T.LADDER, L.PICK, 2, 'Ghana'); env.edit(T.LADDER, L.PICK, 6, 'Cocoa');
  check(/B\. THE COCOA LADDER/.test(pageText(T.LADDER)) && /Germany/.test(pageText(T.LADDER)), 'cocoa ladder names the biggest chocolate seller');
  const prof = pageText(T.PROFILE);
  check(/D3\. HOW FAST/.test(prof) && /D4\. VALUE LOST/.test(prof), 'country profile has the growth and value-lost sections');
  noJunk(env, 'growth and ladder pages');
  const hr = auditRows(env);
  check(hr.some(r => /Growth figures/.test(r[0]) && r[1] === 'PASS') && hr.some(r => /Export ladders/.test(r[0]) && r[1] === 'PASS'), 'Health_Check: growth figures and export ladders PASS');

  // the short menu item: only growth and ladders, and a failing IMF keeps the old figures
  const before = ctx.readGrowth_().list.length, ghBefore = ctx.readGrowth_().byIso.GHA.imf[Y - 1];
  const popBefore = ctx.series_(ctx.readData_(), 'POP', 'KEN')[2025];
  env.failUrl = /imf\.org/;
  ctx.menuDownloadExtra();
  check(!env.props.JOB && !env.props.JOB_ERRORS, 'growth and ladder download finished, nothing left behind');
  const G2 = ctx.readGrowth_();
  check(G2.list.length === before && G2.byIso.GHA.imf[Y - 1] === ghBefore && ctx.growthMeta_().mode === 'REAL', 'IMF unreachable: the old growth figures are kept');
  check(/IMF/.test(String(ctx.growthMeta_().msg || '')) || /IMF/.test(env.props.LAST_JOB_ERRORS || ''), 'the IMF problem is reported');
  check(ctx.series_(ctx.readData_(), 'POP', 'KEN')[2025] === popBefore, 'the short download does not touch the other data');
  // buyers' figures fail but exports work: the old buyers' figures stay, counted once
  const ginV = ctx.readLadder_().idx['2606'][Y - 2].af.GIN.v, worldV = ctx.readLadder_().idx['2606'][Y - 2].world.v;
  env.failUrl = /flowCode=M/;
  ctx.menuDownloadExtra();
  const LD3 = ctx.readLadder_();
  check(LD3.idx['2606'][Y - 2].af.GIN && Math.abs(LD3.idx['2606'][Y - 2].af.GIN.v - ginV) < 2 && Math.abs(LD3.idx['2606'][Y - 2].world.v - worldV) < 5,
    'buyers unreachable: Guinea\'s old figures kept and the world total not counted twice');
  check(/download steps failed/.test(ctx.ladderMeta_().msg), 'ladder note says some steps failed: ' + ctx.ladderMeta_().msg);
  env.failUrl = null;
  ctx.menuDownloadExtra();
  const LD4 = ctx.readLadder_();
  check(Math.abs(LD4.idx['2606'][Y - 2].world.v - worldV) < 5 && !ctx.ladderMeta_().failed, 'downloading again gives the same world total (no double counting)');
  check(Object.keys(env.props).every(k => env.props[k].length < 9000), 'every saved property is under 9 KB');
}

// ======================================================================
console.log('4d. Car imports, recycling, skills and business ideas');
{
  const pageText = (n) => { const sh = env.sheet(n); return sh.getRange(1, 1, sh.getLastRow(), 14).getValues().map(r => r.filter(v => v !== '').join(' | ')).join('\n'); };
  const cm = ctx.carMeta_();
  check(cm && cm.mode === 'REAL' && !cm.failed && cm.done === cm.steps, 'car data REAL, every download step worked (' + (cm && cm.done) + ' of ' + (cm && cm.steps) + ')');
  const CR = ctx.readCarRows_();
  check(CR.length > 1000 && CR.every(r => r[10] !== 'SAMPLE'), 'no SAMPLE car rows left (' + CR.length + ' rows)');
  const csh = env.sheet(T.CARDATA);
  const cc = csh.getRange(L.CONTENT + 1, 7, csh.getLastRow() - L.CONTENT, 1).getValues().map(r => r[0]);
  check(cc.every(v => typeof v === 'string' && /^HS \d{4,6}$/.test(v)), 'car HS codes stored as text');
  const CD = ctx.readCars_();
  const A = ctx.carAfrica_(CD);
  check(A.countries === 54 && A.v > 5e9 && A.v < 60e9 && A.n > 5e5, 'Africa: ' + A.countries + ' countries, ' + Math.round(A.v / 1e9 * 10) / 10 + 'bn US$ of cars, ' + Math.round(A.n) + ' cars');
  check(A.outsideShare > 80, Math.round(A.outsideShare) + '% of the car money goes to sellers outside Africa');
  const ke = ctx.carSummary_(CD, 'KEN');
  check(ke && ke.n > 20000 && ke.usedNShare > 70 && ke.top && ke.top.iso === 'JPN', 'Kenya: ' + Math.round(ke.n) + ' cars, ' + Math.round(ke.usedNShare) + '% likely used, mostly from Japan');
  check(ke.price > 2000 && ke.price < 15000, 'Kenya price per car is realistic ($' + Math.round(ke.price) + ')');
  const za = ctx.carSummary_(CD, 'ZAF');
  check(za && za.usedNShare < 20, 'South Africa buys mostly new cars (' + Math.round(za.usedNShare) + '% likely used): it bans used imports');
  const ly = ctx.carSummary_(CD, 'LBY');
  check(ly && ly.mirror && ly.v > 1e8, 'Libya does not report: its sellers\' figures fill the gap (' + Math.round(ly.v / 1e6) + 'm US$)');
  const seller = ctx.carSellers_(A);
  check(seller.slice(0, 5).some(x => x.iso === 'JPN') && seller.slice(0, 5).some(x => x.iso === 'CHN'), 'Japan and China are among the five biggest sellers to Africa');
  const rc = ctx.carRecycling_(CD, ke);
  check(rc.carsYear > 1e6 && rc.perCar > 200 && rc.perCar < 3000 && rc.tyres && rc.tyres.v > 0, 'Kenya recycling: $' + Math.round(rc.perCar) + ' of materials per car, ' + Math.round(rc.total / 1e6) + 'm US$ a year');
  ['Kenya', 'South Africa', 'Libya', 'Nigeria', 'Seychelles', 'Eritrea'].forEach(n => { env.edit(T.CARS, L.PICK, 2, n); nowOk(env, T.CARS, 'cars ' + n); });
  env.edit(T.CARS, L.PICK, 2, 'Kenya');
  const ct = pageText(T.CARS);
  check(/F\. RECYCLING/.test(ct) && /Japan/.test(ct) && /likely used/.test(ct) && /E\. THE CAR LADDER/.test(ct), 'Car_Imports shows sellers, new or used, the car ladder and recycling');

  const sm = ctx.skillsMeta_();
  check(sm && sm.mode === 'REAL' && sm.n === ctx.SKILLS_WB.length, 'skills figures REAL (' + (sm && sm.n) + ' of ' + ctx.SKILLS_WB.length + ')');
  const SK = ctx.readSkills_();
  const mMed = ctx.skillsMedian_(SK, 'MANF', q => q.africa);
  check(SK.list.filter(q => q.africa).length >= 50 && mMed > 3 && mMed < 25, 'manufacturing: ' + SK.list.filter(q => q.africa).length + ' African countries, middle country ' + mMed.toFixed(1) + '%');
  check(SK.byIso.KEN && SK.byIso.KEN.v.MANF && SK.byIso.KEN.v.MANF.v > 3, 'Kenya has a manufacturing figure (' + (SK.byIso.KEN && SK.byIso.KEN.v.MANF && SK.byIso.KEN.v.MANF.v) + '%)');
  ctx.pickerList_('targets').forEach(t => { env.edit(T.SKILLS, L.PICK, 6, t); nowOk(env, T.SKILLS, 'skills vs ' + t); });
  env.edit(T.SKILLS, L.PICK, 6, 'South Asia');
  check(/Morocco/.test(pageText(T.SKILLS)) && /B\. WHO MAKES CARS/.test(pageText(T.SKILLS)), 'Skills_Industry lists the African car makers (Morocco)');

  // business ideas
  const ID = ctx.ideaData_();
  const kIdeas = ctx.ideasFor_(ID, ctx.countries_().find(c => c.iso === 'KEN'));
  const kinds = new Set(kIdeas.map(o => o.k));
  check(['BEST', 'FOOD', 'LADDER', 'CARS', 'RECYCLE'].every(k => kinds.has(k)), 'Kenya ideas cover businesses, food, processing, cars and recycling (' + [...kinds].join(', ') + ')');
  check(kIdeas.every(o => o.title && o.shows && o.assume && o.check && o.page), 'every Kenya idea has the numbers, the assumption, what to check and the page');
  const used = kIdeas.find(o => /used cars/.test(o.title));
  check(used && Math.abs(used.size - ke.n * ke.usedNShare / 100 * ctx.IDEA_SERVICE_USD) < 1, 'used-car parts idea = used cars x $' + ctx.IDEA_SERVICE_USD + ' (' + (used && Math.round(used.size / 1e6)) + 'm US$)');
  const ng = ctx.ideasFor_(ID, ctx.countries_().find(c => c.iso === 'NGA'));
  check(ng.some(o => o.k === 'CAUTION'), 'Nigeria ideas include a caution (conflict or currency)');
  ['Kenya', 'Nigeria', 'Libya', 'South Sudan', 'Seychelles'].forEach(n => { env.edit(T.IDEAS, L.PICK, 2, n); nowOk(env, T.IDEAS, 'ideas ' + n); });
  ctx.pickerList_('ideas').forEach(t => { env.edit(T.IDEAS, L.PICK, 6, t); nowOk(env, T.IDEAS, 'ideas theme ' + t); });
  env.edit(T.IDEAS, L.PICK, 6, 'Recycling');
  check(/B\. THE BIGGEST IDEAS IN AFRICA - RECYCLING/.test(pageText(T.IDEAS)), 'the theme picker filters both lists');
  env.edit(T.IDEAS, L.PICK, 6, 'All themes'); env.edit(T.IDEAS, L.PICK, 2, 'Kenya');
  const it = pageText(T.IDEAS);
  check(/Assumption behind it/.test(it) && /C\. HOW MANY COUNTRIES/.test(it) && /not investment advice/.test(it), 'Business_Ideas shows assumptions, counts and the warning');
  const ish = env.sheet(T.IDEAS);
  const cdata = ish.getRange(L.CONTENT + 1, L.CHART_COL, ctx.IDEA_CHART, 2).getValues().filter(r => r[0] !== '');
  check(ish.getCharts().length === 1 && cdata.length >= 5 && cdata.every((r, i) => r[1] > 0 && (i === 0 || r[1] <= cdata[i - 1][1])), 'Business_Ideas chart: ' + cdata.length + ' Kenya ideas, biggest first (' + (cdata[0] && cdata[0][0]) + ' ' + (cdata[0] && cdata[0][1]) + 'm)');
  // every chart follows the chart rules: exact year, source, labels, legend, tight axis, muted colours
  const chartProblems = [];
  [T.PROFILE, T.RANK, T.GROWTH, T.LADDER, T.CARS, T.SKILLS, T.ECON, T.IDEAS, T.TRENDS].forEach(tab => env.sheet(tab).getCharts().forEach((ch, i) => {
    const o = ch.spec.options, n = tab + ' chart ' + (i + 1), line = ch.spec.type === 'LINE';
    const series = Object.keys(o.series || {}).map(k => o.series[k]);
    if (!/\b20\d\d\b/.test(o.title || '') || /last year|this year|next year/i.test(o.title)) chartProblems.push(n + ': no exact year in "' + o.title + '"');
    if (!/^Source: .+ \| Chart by Murdock Emisembe$/.test(o.subtitle || '') || o.subtitle.length > 70) chartProblems.push(n + ': subtitle "' + o.subtitle + '"');
    if ((o.title || '').length > (tab === T.TRENDS ? 95 : 70)) chartProblems.push(n + ': title too long for the chart (' + o.title.length + ')');
    if (o.isStacked) chartProblems.push(n + ': stacked');
    if (series.length === 1 ? o.legend.position !== 'none' : o.legend.position !== 'top') chartProblems.push(n + ': legend ' + o.legend.position + ' for ' + series.length + ' series');
    if ((o.colors || []).some(c => /^#(ea4335|ff0000|db4437)$/i.test(c))) chartProblems.push(n + ': bright red');
    if (line) { if (series.some(x => x.dataLabel)) chartProblems.push(n + ': labels on a line chart'); return; }
    if (!series.every(x => x.dataLabel === 'value' && x.dataLabelPlacement === 'outsideEnd')) chartProblems.push(n + ': a series without labels after the bar');
    const val = o.hAxis && o.hAxis.viewWindow ? o.hAxis : o.vAxis;
    const [, r, c, nr, nc] = ch.spec.ranges[0];
    const rows = env.sheet(tab).getRange(r + 1, c + 1, nr - 1, nc - 1).getValues();
    const small = Math.min(0, ...rows.map(x => Math.min(...x.map(v => Number(v) || 0))));
    if (!val || !val.viewWindow || val.gridlines.count !== 0) chartProblems.push(n + ': no fixed axis or gridlines left');
    else if (small === 0 ? val.viewWindow.min !== 0 : !(val.viewWindow.min <= small && val.viewWindow.min >= small * 1.5 - 1)) chartProblems.push(n + ': axis starts at ' + val.viewWindow.min + ' for a smallest bar of ' + small);
    env.sheet(tab).getRange(r + 1, c, nr - 1, 1).getValues().forEach(x => { if (String(x[0]).length > 35) chartProblems.push(n + ': category "' + x[0] + '" over 35 characters'); });
    const big = Math.max(0, ...rows.map(x => o.isStacked ? x.reduce((a, v) => a + (Number(v) || 0), 0) : Math.max(...x.map(v => Number(v) || 0))));
    if (!(val.viewWindow.max >= big && val.viewWindow.max <= big * 1.5 + 1)) chartProblems.push(n + ': axis to ' + val.viewWindow.max + ' for a biggest bar of ' + big);
  }));
  check(chartProblems.length === 0, 'all 11 charts: exact year, source, labels, legend, tight axis from 0, no bright red. ' + chartProblems.slice(0, 4).join(' | '));
  const gch = env.sheet(T.GROWTH).getRange(L.CONTENT + 1, L.CHART_COL, 20, 2).getValues();
  check(gch.some(x => / \(Africa\)$/.test(x[0])) && gch.every((x, i) => i === 0 || x[1] <= gch[i - 1][1]), 'growth chart: African countries marked (Africa), fastest first');
  const cch = env.sheet(T.CARS).getRange(L.CONTENT + 1, L.CHART_COL, 10, 2).getValues();
  check(/^Japan \(used\)$/.test(cch[0][0]) && cch.every((x, i) => i === 0 || x[1] === '' || x[1] <= cch[i - 1][1]), 'car chart: Japan (used) first, biggest first');
  check(ctx.readSettings_().CHART_CREDIT === 'Murdock Emisembe', 'chart credit is a setting (CHART_CREDIT)');
  const prof = pageText(T.PROFILE);
  check(/D5\. CARS, RECYCLING AND SKILLS/.test(prof) && /D6\. BUSINESS IDEAS/.test(prof), 'country profile has the car and ideas sections');
  noJunk(env, 'car, skills and ideas pages');
  const hr = auditRows(env);
  check(hr.some(r => /Car imports/.test(r[0]) && r[1] === 'PASS') && hr.some(r => /Skills figures/.test(r[0]) && r[1] === 'PASS'), 'Health_Check: car imports and skills figures PASS');
  check(hr.some(r => r[0] === 'Page ' + T.IDEAS && r[1] === 'PASS'), 'Health_Check: Business_Ideas page PASS');

  // a failing car download keeps the old rows
  const kv = ctx.carSummary_(ctx.readCars_(), 'KEN').v;
  env.failUrl = /cmdCode=8703/;
  ctx.menuDownloadExtra();
  check(!env.props.JOB, 'car download with failures still finishes');
  check(ctx.carSummary_(ctx.readCars_(), 'KEN').v === kv && ctx.carMeta_().failed > 0, 'car sellers unreachable: Kenya\'s old car figures kept, the failure counted');
  env.failUrl = /worldbank\.org.*(NV\.IND\.MANF|SE\.TER)/;
  const mk = SK.byIso.KEN.v.MANF.v;
  ctx.menuDownloadExtra();
  check(ctx.readSkills_().byIso.KEN.v.MANF.v === mk, 'a skills figure unreachable: the old one is kept');
  env.failUrl = null;
  ctx.menuDownloadExtra();
  check(!ctx.carMeta_().failed && ctx.carSummary_(ctx.readCars_(), 'KEN').v === kv, 'downloading again: no failures, same Kenya figures');
  check(Object.keys(env.props).every(k => env.props[k].length < 9000), 'every saved property is under 9 KB');
}

// ======================================================================
console.log('4e. Economy: 12 figures, medians of Africa, the continents, high-income countries and the G7');
{
  const pageText = (n) => { const sh = env.sheet(n); return sh.getRange(1, 1, sh.getLastRow(), 14).getValues().map(r => r.filter(v => v !== '').join(' | ')).join('\n'); };
  const em = ctx.econMeta_();
  check(em && em.mode === 'REAL' && em.n === ctx.ECON_FIGS.length && em.list === 'World Bank', 'economy figures REAL (' + (em && em.n) + ' of ' + ctx.ECON_FIGS.length + '), regions from the World Bank list');
  const E = ctx.readEcon_();
  const g = (key, k) => ctx.econGet_(E, key, k);
  check(ctx.COUNTRIES.every(c => E.rows[c[0]]) && ['AFRICA', 'ECS', 'EAS', 'SAS', 'LCN', 'MEA', 'NAC', 'HIC', 'G7', 'WLD', 'AF_East', 'AF_North'].every(k => E.rows[k]), 'Economy_Data has the 54 countries, Africa, its regions, the continents, high-income, G7 and world');
  const ken = k => g('KEN', k) && g('KEN', k).v;
  check(['GROW', 'GDPPC', 'INFL', 'UNEM', 'VULN', 'DEBT', 'TRADE', 'CA', 'FX5', 'PROD', 'RES'].every(k => typeof ken(k) === 'number'), 'Kenya has 11 or 12 figures (lending rate: ' + ken('LEND') + ')');
  check(ken('GROW') > 2 && ken('GROW') < 9 && ken('INFL') > 0 && ken('INFL') < 15 && ken('DEBT') > 40 && ken('DEBT') < 100, 'Kenya: growth ' + ken('GROW') + '%, inflation ' + ken('INFL') + '%, debt ' + ken('DEBT') + '% of GDP (realistic)');
  check(ken('FX5') > 0 && ken('FX5') < 60 && g('NGA', 'FX5').v > 50, 'currency loss in 5 years: Kenya ' + ken('FX5') + '%, Nigeria ' + g('NGA', 'FX5').v + '%');
  check(typeof g('KEN', 'GROW').fc === 'number' && typeof g('AFRICA', 'GROW').fc === 'number' && g('KEN', 'UNEM').fc === null, 'IMF forecasts for IMF figures only');
  check(g('HIC', 'GDPPC').v > 20000 && g('AFRICA', 'GDPPC').v < 4000 && g('G7', 'GDPPC').n === 7 && g('HIC', 'GDPPC').n > 60, 'GDP per person: high-income median $' + Math.round(g('HIC', 'GDPPC').v) + ' (' + g('HIC', 'GDPPC').n + ' countries), Africa $' + Math.round(g('AFRICA', 'GDPPC').v) + ', G7 from 7 countries');
  check(g('AFRICA', 'GDPPC').n >= 50 && g('AFRICA', 'INFL').v > 2 && g('AFRICA', 'INFL').v < 12, 'Africa median inflation ' + g('AFRICA', 'INFL').v.toFixed(1) + '% (' + g('AFRICA', 'INFL').n + ' countries)');
  check(g('HIC', 'GROW').h[2020] < -2 && g('WLD', 'GROW').h[2020] < 0, 'the 2020 slump shows in the medians (high-income ' + g('HIC', 'GROW').h[2020].toFixed(1) + '%)');
  const M = ctx.econMembers_(JSON.parse(env.fixtures.WBMETA)[1]);
  check(M.PAK.includes('SAS') && !M.EGY.includes('MEA') && M.EGY.includes('AFRICA') && M.EGY.includes('AF_North') && M.SYC.includes('HIC') && M.DEU.includes('G7') && M.DEU.includes('ECS'), 'groups: Pakistan in South Asia, Egypt in Africa (not the Middle East), Seychelles high-income, Germany G7 and Europe');
  const MF = ctx.econMembers_(null);
  check(Object.keys(MF).length > 200 && MF.USA.includes('NAC') && MF.USA.includes('HIC'), 'the built-in list gives the same groups (' + Object.keys(MF).length + ' countries)');
  // the page
  ctx.pickerList_('econ').forEach(f => { env.edit(T.ECON, L.PICK, 6, f); nowOk(env, T.ECON, 'economy ' + f); });
  ['Kenya', 'Nigeria', 'South Sudan', 'Somalia', 'Eritrea', 'Seychelles', 'Egypt'].forEach(n => { env.edit(T.ECON, L.PICK, 2, n); nowOk(env, T.ECON, 'economy ' + n); });
  env.edit(T.ECON, L.PICK, 2, 'Kenya'); env.edit(T.ECON, L.PICK, 6, 'Inflation (consumer prices)');
  const et = pageText(T.ECON);
  check(['A. KENYA IN 12', 'B. HOW KENYA COMPARES', 'C. WHAT THE FIGURES SAY', 'D. BUSINESS IDEAS', 'E. ALL AFRICAN COUNTRIES', 'F. HOW TO READ'].every(x => et.includes(x)), 'Economy page has sections A to F');
  check(/High-income countries/.test(et) && /G7/.test(et) && /East Africa/.test(et) && /Latin America/.test(et), 'Economy page compares with East Africa, the continents, high-income countries and the G7');
  const RD = ctx.econReading_(E, ctx.countries_().find(c => c.iso === 'KEN'), ctx.readGrowth_());
  check(RD.lines.length >= 9 && /^Growing \(\d/.test(RD.verdict) && !/ (rise|fall)s? fast/.test(RD.verdict), 'Kenya reading: ' + RD.lines.length + ' lines; "' + RD.verdict + '"');
  const ki = ctx.econIdeas_(E, ctx.countries_().find(c => c.iso === 'KEN'));
  check(ki.length >= 3 && ki.every(o => o.title && o.shows && o.assume && o.check && o.page === 'Economy'), 'Kenya economy ideas: ' + ki.map(o => o.title.split(':')[0]).join('; '));
  const ni = ctx.econIdeas_(E, ctx.countries_().find(c => c.iso === 'NGA'));
  check(ni.some(o => /Export|Make at home/.test(o.title)), 'Nigeria (falling currency): import substitution or export ideas');
  const ID = ctx.ideaData_();
  check(ctx.ideasFor_(ID, ctx.countries_().find(c => c.iso === 'KEN')).some(o => o.k === 'ECON' && o.page === 'Economy'), 'Business_Ideas includes the economy ideas');
  env.edit(T.IDEAS, L.PICK, 6, 'The economy: prices, currency, jobs, credit'); nowOk(env, T.IDEAS, 'ideas theme economy');
  check(/A\. BUSINESS IDEAS FOR KENYA - THE ECONOMY/.test(pageText(T.IDEAS)), 'Business_Ideas filters the economy theme');
  env.edit(T.IDEAS, L.PICK, 6, 'All themes');
  // the charts
  const esh = env.sheet(T.ECON), ch = esh.getCharts();
  check(ch.length === 2 && ch[0].spec.type === 'BAR' && ch[1].spec.type === 'LINE', 'Economy: a bar chart and a line chart');
  const bars = esh.getRange(L.CONTENT + 1, L.CHART_COL, ctx.ECON_BARS, 2).getValues().filter(r => r[0] !== '');
  check(bars.length >= 11 && bars.some(r => r[0] === 'Kenya (this country)') && bars.some(r => r[0] === 'High-income countries') && bars.some(r => r[0] === 'G7') && bars.every((r, i) => i === 0 || r[1] <= bars[i - 1][1]),
    'bar chart: Kenya, its region, the continents, high-income and G7, biggest first (' + bars.length + ' bars)');
  const ln = esh.getRange(L.CONTENT, L.CHART_COL + 3, ctx.econHistYears_().length + 1, 4).getValues();
  check(ln[0].join('|') === 'Year|Kenya|Africa (median)|High-income (median)' && ln[1][0] === '2000' && ln.slice(1).filter(r => r[1] !== '').length >= 20, 'line chart: Kenya, Africa and high-income since 2000');
  check(ch[1].spec.options.series[1].lineDashStyle && !ch[1].spec.options.series[0].lineDashStyle, 'line chart: the medians dashed, the country solid');
  check(ch.every(x => !/…/.test(x.spec.options.subtitle)), 'economy chart sources are not cut: ' + ch.map(x => x.spec.options.subtitle).join(' / '));
  check(/^Inflation, 20\d\d: Kenya vs the world \(% a year\)$/.test(ch[0].spec.options.title) && ch[0].spec.options.title.length <= 70, 'bar chart title: "' + ch[0].spec.options.title + '"');
  env.edit(T.ECON, L.PICK, 6, 'Trade balance (% of GDP)');
  const tw = env.sheet(T.ECON).getCharts()[0].spec.options.hAxis.viewWindow;
  const tmin = Math.min(...env.sheet(T.ECON).getRange(L.CONTENT + 1, L.CHART_COL + 1, ctx.ECON_BARS, 1).getValues().map(r => Number(r[0]) || 0));
  check(tmin < 0 && tw.min <= tmin && tw.min < 0, 'negative bars (trade deficit ' + tmin + '%): the axis goes below 0 (' + tw.min + ')');
  ctx.pickerList_('countries').forEach(n => { const t = ctx.econChartTitle_('Currency loss in 5 years, 2025: ' + n + ' vs the world', '% of value lost'); if (t.length > 70) check(false, 'title too long for ' + n + ': ' + t); });
  env.edit(T.ECON, L.PICK, 6, 'Inflation (consumer prices)');
  check(/D7\. THE ECONOMY/.test(pageText(T.PROFILE)), 'Country_Profile has the economy section (D7)');
  const hr = auditRows(env);
  check(hr.some(r => r[0] === 'Economy figures' && r[1] === 'PASS') && hr.some(r => r[0] === 'Page ' + T.ECON && r[1] === 'PASS') && hr.some(r => r[0] === 'Charts on ' + T.ECON && r[1] === 'PASS'), 'Health_Check: economy figures, page and 2 charts PASS');
  // failures keep the old figures
  const inf0 = ken('INFL'), hic0 = g('HIC', 'GDPPC').v;
  env.failUrl = /imf\.org.*PCPIPCH/;
  ctx.menuDownloadExtra();
  check(ctx.econGet_(ctx.readEcon_(), 'KEN', 'INFL').v === inf0 && /Inflation/.test(ctx.econMeta_().msg) && ctx.econMeta_().n === ctx.ECON_FIGS.length - 1, 'IMF inflation unreachable: the old figures kept, the failure noted');
  env.failUrl = /worldbank\.org\/v2\/country\?/;
  ctx.menuDownloadExtra();
  const hic1 = ctx.econGet_(ctx.readEcon_(), 'HIC', 'GDPPC').v;
  check(ctx.econMeta_().list === 'built-in' && Math.abs(hic1 - hic0) / hic0 < 0.05, 'World Bank country list unreachable: built-in groups used (high-income $' + Math.round(hic1) + ')');
  env.failUrl = null;
  ctx.menuDownloadExtra();
  check(ctx.econMeta_().list === 'World Bank' && !ctx.econMeta_().msg, 'downloading again: no problems');
  noJunk(env, 'economy page');
  check(Object.keys(env.props).every(k => env.props[k].length < 9000), 'every saved property is under 9 KB');
}

// ======================================================================
console.log('5. Refresh where a source fails: older real data is kept');
env.failUrl = /SP\.URB\.TOTL\.IN\.ZS/;
env.flakyUrl = null; env.bomUrl = null;
const urbBefore = ser('URB', 'KEN')[2025];
ctx.menuDownload();
const D2 = ctx.readData_();
check(ctx.series_(D2, 'URB', 'KEN')[2025] === urbBefore, 'urban population kept from the last download');
check(ctx.getStatus_().URB.s === 'REAL', 'its status stays REAL with a note');
check(/older real data kept/.test(ctx.getStatus_().URB.msg), 'note says older data was kept');
// FAO file unreachable and Kenya's supplier download failing: old numbers and rows stay
const prdBefore = ctx.series_(D2, 'PRD_POUL', 'KEN')[2020];
const supBefore = ctx.readSuppliers_().filter(r => r[0] === 'KEN').length;
env.failUrl = /bulks-faostat|reporterCode=404&period/;
ctx.menuDownload();
check(ctx.series_(ctx.readData_(), 'PRD_POUL', 'KEN')[2020] === prdBefore && /older real data kept/.test(ctx.getStatus_().PRD_POUL.msg), 'FAO unreachable: food balance numbers kept');
check(ctx.readSuppliers_().filter(r => r[0] === 'KEN').length === supBefore && supBefore > 0, 'Kenya supplier download failed: its old supplier rows kept');
check(ctx.readSuppliers_().filter(r => r[0] === 'NGA').length > 0, 'other countries\' suppliers refreshed');
env.failUrl = null;

// ======================================================================
console.log('5b. Total network failure: job survives, real data kept, errors capped');
env.failUrl = /./;
const kenPopBefore = ctx.series_(ctx.readData_(), 'POP', 'KEN')[2025];
ctx.menuDownload();
check(!env.props.JOB, 'download with every source failing still finishes');
check(ctx.series_(ctx.readData_(), 'POP', 'KEN')[2025] === kenPopBefore, 'older real data kept when everything fails');
check(ctx.readGrowth_().list.length > 150 && ctx.growthMeta_().mode === 'REAL', 'growth figures kept when everything fails');
check(ctx.readLadderRows_().length > 500 && ctx.ladderMeta_().mode === 'REAL' && /older figures kept/.test(ctx.ladderMeta_().msg), 'value ladders kept when everything fails: ' + ctx.ladderMeta_().msg);
check(JSON.parse(env.props.LAST_JOB_ERRORS).length <= 25 && /problems/.test(env.props.LAST_JOB), 'errors capped: ' + env.props.LAST_JOB);
check(Object.keys(env.props).every(k => env.props[k].length < 9000), 'every saved property is under 9 KB');
env.failUrl = null;
ctx.menuDownload();

console.log('6. Long jobs continue across runs (6-minute limit)');
const realBudget = ctx.JOB_BUDGET_MS;
ctx.JOB_BUDGET_MS = -1; // every run stops after one step
env.autoRun = false;
ctx.menuDownload();
check(!!env.props.JOB, 'job saved its place after the first run');
check(env.triggers.some(t => t.fn === 'jobContinue'), 'a continuation trigger was created');
check(env.triggers.some(t => t.fn === 'jobSafetyNet'), 'a safety-net trigger was created');
ctx.menuProgress();
check(/Step \d+ of \d+/.test(env.alerts[env.alerts.length - 1]), 'progress message shows the step');
const runs = env.runTriggers();
check(!env.props.JOB && runs > 20, 'job finished after ' + runs + ' continued runs');
check(!env.triggers.some(t => /^job/.test(t.fn)), 'all job triggers removed at the end');
check(env.triggers.filter(t => t.fn === 'onEditInstalled').length === 1, 'exactly one installable edit trigger (dropdowns get 6 minutes, not 30 seconds)');
// safety net: a run killed by Google (no continuation trigger) is restarted
ctx.menuDownload();
env.triggers.splice(env.triggers.findIndex(t => t.fn === 'jobContinue'), 1);
const job = JSON.parse(env.props.JOB); job.beat = ctx.Date.now() - 9 * 60000; env.props.JOB = JSON.stringify(job);
ctx.jobSafetyNet();
check(JSON.parse(env.props.JOB || '{"pos":99}').pos >= 2 || !env.props.JOB, 'safety net continued the stuck job');
ctx.menuStop();
check(!env.props.JOB && !env.triggers.some(t => /^job/.test(t.fn)), 'Stop removes the job and its triggers');
ctx.JOB_BUDGET_MS = realBudget;
// a second job cannot start while one runs
ctx.JOB_BUDGET_MS = -1; ctx.menuDownload(); const n1 = env.alerts.length; ctx.menuDownload();
check(/still running/.test(env.alerts[env.alerts.length - 1]), 'a second download is refused while one runs');
env.runTriggers(); ctx.JOB_BUDGET_MS = realBudget;
env.autoRun = true;

// ======================================================================
console.log('7. Update workbook keeps user data');
const notesSh = env.sheet(T.REF);
notesSh.getRange(L.CONTENT + 26, 9).setValue('Met KenInvest on 3 March');  // Kenya row
notesSh.getRange(L.CONTENT + 26, 7).setValue('KenInvest (checked)');
env.edit(T.WEIGHTS, pRow, 3, 44);
ctx.menuRecalculate();
const chk = env.sheet(T.CHECKLIST);
let chkRow = null; for (let r = L.CONTENT; r <= chk.getLastRow(); r++) if (chk.getRange(r, 1).getValue() === 'Electricity price and outages') chkRow = r;
chk.getRange(chkRow, 12).setValue('yes'); chk.getRange(chkRow, 13).setValue('KPLC tariff saved');
env.edit(T.PROFILE, L.PICK, 2, 'Ghana');
// simulate an older workbook that lacks a newer indicator block
const dsh = env.sheet(T.DATA);
let firstCal = null; for (let r = L.CONTENT + 1; r <= dsh.getLastRow(); r++) if (dsh.getRange(r, 3).getValue() === 'CALORIES') { firstCal = r; break; }
dsh.deleteRows(firstCal, 54);
env.props.VERSION = '0.9.0';
const kenPop = ctx.series_(ctx.readData_(), 'POP', 'KEN')[2025];
ctx.menuUpdate();
check(!env.props.JOB, 'update finished');
check(env.val(T.REF, L.CONTENT + 26, 9) === 'Met KenInvest on 3 March' && env.val(T.REF, L.CONTENT + 26, 7) === 'KenInvest (checked)', 'country notes kept');
check(env.val(T.WEIGHTS, pRow, 3) === 44, 'user weight kept');
check(chk.getRange(chkRow, 12).getValue() === 'yes' && chk.getRange(chkRow, 13).getValue() === 'KPLC tariff saved', 'checklist ticks kept');
check(env.val(T.PROFILE, L.PICK, 2) === 'Ghana', 'dropdown choice kept');
check(ctx.series_(ctx.readData_(), 'POP', 'KEN')[2025] === kenPop, 'downloaded data kept');
check(ctx.readData_().index.CALORIES && Object.keys(ctx.readData_().index.CALORIES).length === 54, 'missing indicator block added back');
check(env.props.VERSION === ctx.APP.version, 'version recorded');
a = auditCounts(env);
check(a && a.fail === 0, 'audit after update has no FAIL: ' + env.props.LAST_AUDIT);
Object.keys(ctx.PICKERS).forEach(n => nowOk(env, n, 'after update'));
check(ctx.dataMode_() === 'REAL', 'still REAL data after update');

// ======================================================================
console.log('7b. A new calendar year: the download adds its column by itself');
{
  const ds = env.sheet(T.DATA);
  const yr = ctx.thisYear_();
  const head = ds.getRange(L.CONTENT, 1, 1, ds.getLastColumn()).getValues()[0];
  const col = head.findIndex(h => Number(h) === yr) + 1;
  check(col > 0, 'Data tab has a column for ' + yr);
  const keepPop = ctx.series_(ctx.readData_(), 'POP', 'KEN')[2025];
  ds.deleteColumns(col, 1);             // the workbook as it looked before this year began
  check(!(yr in ctx.readData_().yearCol), 'column for ' + yr + ' removed for the test');
  ctx.runAudit_();
  const sheetHas = (n, re) => { const sh = env.sheet(n); return sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues().some(r => r.some(v => re.test(String(v)))); };
  check(sheetHas(T.HEALTH, /Year columns/) && sheetHas(T.HEALTH, new RegExp('no column for ' + yr)), 'Health_Check warns that the ' + yr + ' column is missing');
  ctx.menuDownload();
  check(!env.props.JOB, 'download finished');
  const D2 = ctx.readData_();
  check(yr in D2.yearCol, 'download added the column for ' + yr + ' again');
  check(D2.years.join(',') === ctx.dataYears_().join(','), 'Data tab years match ' + ctx.dataYears_()[0] + '-' + yr);
  check(ctx.series_(D2, 'POP', 'KEN')[2025] === keepPop, 'older data kept');
  check(env.sheet(T.PROFILE).getCharts().length === 2 && env.sheet(T.TRENDS).getCharts().length === 1, 'charts redrawn, none duplicated');
  check(sheetHas(T.LOG, new RegExp('Added year column\\(s\\) ' + yr)), 'log says which year column was added');
  check(!sheetHas(T.HEALTH, /Year columns/), 'Health_Check no longer warns about year columns');
  a = auditCounts(env);
  check(a && a.fail === 0, 'audit after new-year download has no FAIL');
  const ds2 = ctx.readData_();
  ctx.menuDownload();
  check(ctx.readData_().width === ds2.width, 'a second download adds no extra columns');
}

// ======================================================================
console.log('8. Monthly update switch, About, refresh, rebuild protection');
ctx.menuToggleAuto();
check(env.triggers.some(t => t.fn === 'autoUpdate' && t.kind === 'month'), 'monthly trigger created');
check(ctx.readSettings_().AUTO_UPDATE === 'ON', 'setting shows ON');
ctx.menuToggleAuto();
check(!env.triggers.some(t => t.fn === 'autoUpdate') && ctx.readSettings_().AUTO_UPDATE === 'OFF', 'monthly trigger removed');
ctx.menuAbout(); check(/18 basic-needs businesses/.test(env.alerts[env.alerts.length - 1]), 'About names 18 businesses');
env.ss.setActiveSheet(env.sheet(T.RANK)); ctx.menuRefreshPage(); nowOk(env, T.RANK, 'refresh');
env.ss.setActiveSheet(env.sheet(T.START)); ctx.menuRefreshPage(); check(/no picker/.test(env.ss.toasts[env.ss.toasts.length - 1]), 'refresh on a tab without picker explains');
env.uiAnswer = 'NO'; ctx.menuBuild(); env.uiAnswer = 'YES';
check(ctx.dataMode_() === 'REAL', 'answering No to "build again" keeps the real data');
noJunk(env, 'end');

// ======================================================================
console.log('9. Fresh build again (sample) works on top of an existing workbook');
ctx.menuBuild();
check(ctx.dataMode_() === 'SAMPLE' && env.ss.getSheets().length === ctx.TAB_ORDER.length, 'rebuilt with SAMPLE data');
a = auditCounts(env); check(a && a.fail === 0, 'audit after rebuild has no FAIL');

// ======================================================================
console.log('10. Time limits in a real Google Sheet (simulated clock, see mock.js)');
const steps = Object.keys(env.stepTimes).map(k => [k, env.stepTimes[k]]).sort((a, b) => b[1].max - a[1].max);
steps.forEach(([k, t]) => console.log('     step ' + k.padEnd(20) + ' slowest ' + (t.max / 1000).toFixed(1).padStart(6) + ' s   (' + t.n + ' runs)'));
const byName = {};
env.executions.forEach(e => { if (!byName[e.name] || byName[e.name].ms < e.ms) byName[e.name] = e; });
Object.values(byName).sort((a, b) => b.ms - a.ms).forEach(e => console.log('     ' + e.name.padEnd(20) + ' slowest ' + (e.ms / 1000).toFixed(1).padStart(6) + ' s of ' + e.limit / 1000 + ' s allowed (' + e.calls + ' calls)'));
const slowest = Object.values(byName).sort((a, b) => b.ms - a.ms)[0];
if (slowest && slowest.steps && slowest.steps.length) console.log('     steps in the slowest run (seconds): ' + slowest.steps.join(', '));
check(env.overLimit().length === 0, 'no menu action or trigger runs past Google\'s limit (6 minutes; onEdit 30 seconds): ' +
  env.overLimit().slice(0, 5).map(e => e.name + ' ' + Math.round(e.ms / 1000) + ' s').join(', '));
check(steps.every(([k, t]) => t.max < 90000), 'every background step takes under 90 seconds: ' + steps.filter(([k, t]) => t.max >= 90000).map(([k]) => k).join(', '));
check(env.executions.every(e => e.ms < e.limit * 0.8), 'every run keeps a margin of at least 20% below Google\'s limit, because a real sheet can be slower than this model');

process.exitCode = summary('workflows') ? 1 : 0;
