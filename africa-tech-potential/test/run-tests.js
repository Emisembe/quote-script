/*
 * Offline test harness for AfricaTechPotential.gs.
 *   node africa-tech-potential/test/run-tests.js
 *
 * Mocks the parts of SpreadsheetApp the script uses, with Google Sheets' strict
 * rules: setValues sizes, merges vs frozen rows/columns, single-cell merges,
 * named ranges (incl. Apps Script's *deferred* errors), then:
 *   1. builds 3 times (first build, rebuild keeping inputs, reset)
 *   2. checks every named range used in a formula exists
 *   3. evaluates the model's formulas and prints the headline numbers
 *   4. audits every chart against the 5 chart standards
 * It cannot render charts or run SORTN/VLOOKUP; those are checked in Sheets.
 */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'AfricaTechPotential.gs');

function colNum(s) { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
function parseA1(a) {
  const m = a.split(':').map(p => { const x = /^([A-Z]+)(\d+)$/.exec(p); return [+x[2], colNum(x[1])]; });
  const e = m[1] || m[0];
  return [m[0][0], m[0][1], e[0] - m[0][0] + 1, e[1] - m[0][1] + 1];
}

let charts = [], named = {}, formulas = [], pending = null;
const MOCK_FORMULA_VALUE = 100;   // what any formula cell "evaluates" to inside chart_()
const sheets = {};
function flushPending() { if (pending) { const e = pending; pending = null; throw new Error(e); } }
const chain = () => { const B = new Proxy({}, { get(_, q) { return () => B; } }); return B; };

function mkRange(sh, r, c, nr = 1, nc = 1) {
  flushPending();
  if (r < 1 || c < 1 || nr < 1 || nc < 1 || c + nc - 1 > 26 || r + nr - 1 > 1000) throw new Error(`bad range ${sh.name} ${r},${c},${nr},${nc}`);
  const R = new Proxy({}, { get(t, p) {
    if (p === 'getNumRows') return () => nr;
    if (p === 'getNumColumns') return () => nc;
    if (p === 'getValue') return () => sh.cells[r + ',' + c];
    if (p === 'getFormulas') return () => { const o = []; for (let i = 0; i < nr; i++) { o.push([]); for (let j = 0; j < nc; j++) { const x = sh.cells[(r + i) + ',' + (c + j)]; o[i].push(typeof x === 'string' && x[0] === '=' ? x : ''); } } return o; };
    if (p === 'getA1Notation') return () => String.fromCharCode(64 + c) + r;
    if (p === 'getSheet') return () => sheets[sh.name];
    if (p === 'getDisplayValues') return () => { const o = []; for (let i = 0; i < nr; i++) { o.push([]); for (let j = 0; j < nc; j++) { const x = sh.cells[(r + i) + ',' + (c + j)]; o[i].push(x === undefined ? '' : String(x)); } } return o; };
    if (p === 'getValues') return () => { const o = []; for (let i = 0; i < nr; i++) { o.push([]); for (let j = 0; j < nc; j++) { const x = sh.cells[(r + i) + ',' + (c + j)]; const inSpill = x === undefined && sh.spills.some(([sr, sc]) => r + i >= sr && r + i < sr + 15 && c + j >= sc && c + j < sc + 4);
        o[i].push((typeof x === 'string' && x[0] === '=') || inSpill ? MOCK_FORMULA_VALUE : (x ?? '')); } } return o; };
    if (p === 'merge') return () => {
      if (nr * nc < 2) throw new Error(`single-cell merge ${sh.name} r${r}c${c}`);
      for (const m of sh.merges) if (!(r + nr <= m[0] || m[0] + m[2] <= r || c + nc <= m[1] || m[1] + m[3] <= c)) throw new Error(`overlapping merge ${sh.name} r${r}c${c}`);
      if (sh.fc && c <= sh.fc && c + nc - 1 > sh.fc) throw new Error(`merge crosses frozen cols ${sh.name}`);
      if (sh.fr && r <= sh.fr && r + nr - 1 > sh.fr) throw new Error(`merge crosses frozen rows ${sh.name}`);
      sh.merges.push([r, c, nr, nc]); return R;
    };
    if (p === 'breakApart') return () => { sh.merges = []; sh.spills = []; return R; };
    if (p === 'setBackgrounds') return v => { if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error(`setBackgrounds dims ${sh.name}`); return R; };
    if (p === 'setValues' || p === 'setFormulas') return v => {
      if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error(`${p} dim mismatch on ${sh.name} r${r}c${c} ${nr}x${nc} got ${v.length}x${v[0].length}`);
      v.forEach((row, i) => row.forEach((x, j) => { sh.cells[(r + i) + ',' + (c + j)] = x; if (typeof x === 'string' && x[0] === '=') formulas.push([sh.name, x]); }));
      return R;
    };
    if (p === 'setValue' || p === 'setFormula') return v => {
      sh.cells[r + ',' + c] = v;
      if (typeof v === 'string' && v[0] === '=') {
        formulas.push([sh.name, v]);
        if (/^=(SORTN|SORT|ARRAY_CONSTRAIN|ARRAYFORMULA)\(|^=\{/.test(v)) sh.spills.push([r, c]);   // array result spills down/right
      }
      return R;
    };
    return () => R;
  } });
  return R;
}
function mkSheet(name) {
  const sh = { name, cells: {}, merges: [], fr: 0, fc: 0, spills: [] };
  const S = new Proxy(sh, { get(t, p) {
    if (p === 'getRange') return (a, b, c, d) => typeof a === 'string' ? mkRange(sh, ...parseA1(a)) : mkRange(sh, a, b, c, d);
    if (p === 'getMaxRows') return () => 1000;
    if (p === 'getMaxColumns') return () => 26;
    if (p === 'getCharts') return () => charts.filter(c => c[0] === name);
    if (p === 'removeChart') return c => { charts = charts.filter(x => x !== c); };
    if (p === 'updateChart') return o => { const c = charts.find(x => x[2] === o); if (!c) throw new Error('updateChart: unknown chart on ' + name); };
    if (p === 'getBandings') return () => [];
    if (p === 'getLastRow') return () => 40;
    if (p === 'getLastColumn') return () => 26;
    if (p === 'getName') return () => name;
    if (p === 'setFrozenColumns') return k => { for (const m of sh.merges) if (k && m[1] <= k && m[1] + m[3] - 1 > k) throw new Error(`cannot freeze ${k} cols on ${name}: merged cells`); sh.fc = k; };
    if (p === 'setFrozenRows') return k => { for (const m of sh.merges) if (k && m[0] <= k && m[0] + m[2] - 1 > k) throw new Error(`cannot freeze ${k} rows on ${name}: merged cells`); sh.fr = k; };
    if (p === 'newChart') return () => {
      const o = { ranges: [], opts: {} };
      const B = new Proxy({}, { get(_, q) {
        if (q === 'build') return () => o;
        if (q === 'addRange') return r => { o.ranges.push(r); return B; };
        if (q === 'setChartType') return t => { o.type = t; return B; };
        if (q === 'setOption') return (k, v) => { o.opts[k] = v; return B; };
        return () => B;
      } });
      return B;
    };
    if (p === 'insertChart') return o => {
      const c = [name, o.opts.title, o];
      c.getOptions = () => ({ get: k => o.opts[k] });
      c.modify = () => { const M = { setOption: (k, v) => { o.opts[k] = v; return M; }, build: () => o }; return M; };
      charts.push(c);
    };
    if (p === '_raw') return sh;
    return () => S;
  } });
  return S;
}
const ss = new Proxy({}, { get(t, p) {
  if (p === 'getSheetByName') return n => sheets[n];
  if (p === 'insertSheet') return n => (sheets[n] = mkSheet(n));
  if (p === 'getRangeByName') return n => named[n] || null;
  if (p === 'toast') return () => {};
  if (p === 'removeNamedRange') return n => { if (!named[n]) pending = `Exception: The named range "${n}" does not exist.`; delete named[n]; };
  if (p === 'getNamedRanges') return () => Object.keys(named).map(n => ({ getName: () => n, setRange: r => { named[n] = r; }, getRange: () => named[n] }));
  if (p === 'setNamedRange') return (n, r) => { if (named[n]) throw new Error('named range already exists: ' + n); named[n] = r; };
  return () => {};
} });
let uiReplies = [], alerts = [];
const UI = {
  Button: { OK: 'OK', CANCEL: 'CANCEL' }, ButtonSet: { OK: 'ok', OK_CANCEL: 'okc' },
  alert: (...a) => { alerts.push(a.slice(0, 2).join(' | ')); return 'OK'; },
  prompt: () => { const t = uiReplies.shift(); return { getSelectedButton: () => 'OK', getResponseText: () => t }; },
  createMenu: () => { const M = { items: [], addItem: (l, f) => { menuFns.push(f); return M; }, addSeparator: () => M, addSubMenu: () => M, addToUi: () => M }; return M; }
};
const menuFns = [];
global.SpreadsheetApp = { getActive: () => ss, flush() {}, BorderStyle: {}, newConditionalFormatRule: chain, newDataValidation: chain, getUi: () => UI };
global.Utilities = { formatDate: () => '2026-12-17 10:00' };
global.Session = { getScriptTimeZone: () => 'UTC' };
global.Charts = { ChartType: { LINE: 'line', BAR: 'bar', COLUMN: 'column', PIE: 'pie' } };

// ---- 1. build three times ----
const api = new Function(fs.readFileSync(SRC, 'utf8') +
  '\nreturn { build_, refreshCharts, runChartTest, useSimpleCharts, useStyledCharts, onOpen, onEdit, changeCreditName, applyPreset_, runHealthCheck, updateChartCredits_, PRESETS, APP_VERSION, EXPECTED_CHARTS, fns: name => typeof eval(name) === "function", subtitle_, niceMax_, FIRMS, ASSUMPTIONS, COUNTRIES, CHART, TOP_N, SUBTITLE_MAX, CREDIT_MAX, DEFAULT_CREDIT };')();
api.build_(false); api.build_(false); api.build_(true); api.refreshCharts();
console.log(`1. BUILD OK x3 — sheets: ${Object.keys(sheets).join(', ')} | charts: ${charts.length} | named ranges: ${Object.keys(named).length} | models: ${api.FIRMS.length}`);

// ---- 2. named ranges ----
const used = new Set();
formulas.forEach(([, f]) => (f.replace(/"[^"]*"/g, '').match(/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b(?!\s*\()/g) || []).forEach(x => used.add(x)));
const missing = [...used].filter(x => !named[x]);
console.log(`2. Named ranges used in formulas: ${used.size}, undefined: ${missing.length ? missing.join(', ') : 'none'}`);

// ---- 3. evaluate the model ----
const A = {}; api.ASSUMPTIONS.forEach(a => A[a.name] = a.value); A.CREDIT_NAME = '"' + api.DEFAULT_CREDIT + '"';
function val(sheet, r, c) {
  const v = sheets[sheet]._raw.cells[r + ',' + c];
  if (typeof v !== 'string' || v[0] !== '=') return v;
  let f = v.slice(1);
  f = f.replace(/SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)/g, (m, c1, r1, c2, r2) => { let t = 0; for (let i = +r1; i <= +r2; i++) t += val(sheet, i, colNum(c1)); return t; });
  f = f.replace(/(?:'([^']+)'!)?\b([A-Z]{1,2})(\d+)\b/g, (m, s2, c2, r2) => JSON.stringify(val(s2 || sheet, +r2, colNum(c2))));
  f = f.replace(/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/g, m => A[m]);
  return eval(f);
}
const tot = 5 + api.FIRMS.length;
let aligned = true;
for (let r = 5; r < tot; r++) if (val('Global Firms', r, 2) !== val('Africa Potential', r, 1)) aligned = false;
const T = c => val('Africa Potential', tot, c);
console.log(`3. Rows aligned Firms↔Africa: ${aligned} | West revenue $${val('Global Firms', tot, 8).toFixed(0)} bn | Africa 2024 cons/base/bull $${[7, 8, 9].map(c => T(c).toFixed(1)).join(' / ')} bn | base 2050 $${T(10).toFixed(1)} bn | value 2050 $${T(11).toFixed(0)} bn`);

let failures = 0;
const NCH = Object.values(api.EXPECTED_CHARTS).reduce((a, b) => a + b, 0);
// ---- 4. chart standards audit (Styled style; the default is Simple) ----
const defaultSimple = charts.length === NCH && charts.every(c => !c[2].opts.series && c[2].opts.subtitle) && named.CHART_STYLE.getValue() === 'Simple';
named.CHART_STYLE.setValue('Standard');   // value saved by v1.6 must fall back to Simple
api.build_(false);
const oldFallsBack = named.CHART_STYLE.getValue() === 'Simple';
console.log(`   Default style Simple: ${defaultSimple ? 'ok' : 'FAIL'} | old "Standard" falls back to Simple: ${oldFallsBack ? 'ok' : 'FAIL'}`);
if (!defaultSimple || !oldFallsBack) failures++;
api.useStyledCharts();
const BRIGHT = /^#(f00|ff0000|e53935|d32f2f|c2410c|db2777|7c3aed|ff00ff)$/i;
const LIGHT_TEXT = /^#(b8c4cf|c0c6cc|d0d5db|ffffff|eeeeee)$/i;
const credit = api.DEFAULT_CREDIT;
console.log(`4. Chart standards (${charts.length} charts):`);
charts.forEach(([sh, t, o]) => {
  const O = o.opts, nS = Object.keys(O.series || {}).length;
  const isBar = o.type === 'bar';
  const va = isBar ? O.hAxis : O.vAxis;
  const items = o.ranges[0].getNumRows() - 1;
  const dataR = o.ranges.length === 1 ? [o.ranges[0]] : o.ranges.slice(1);
  const rowVals = Array.from({ length: items }, () => []);
  dataR.forEach(r => r.getValues().slice(1).forEach((row, i) => row.slice(o.ranges.length === 1 ? 1 : 0).forEach(x => { if (typeof x === 'number') rowVals[i].push(x); })));
  const peak = Math.max(...rowVals.map(a => a.length ? (O.isStacked ? a.reduce((p, x) => p + x, 0) : Math.max(...a)) : 0));
  const noteCell = Object.values(sheets[sh]._raw.cells).some(v => typeof v === 'string' && v.includes('Chart by "&CREDIT_NAME'));
  const checks = [
    ['1 exact period in title', /\b(19|20)\d\d\b/.test(t) && !/today|last year|this year|chosen|placeholder|\[|\{/i.test(t)],
    ['1 subtitle "Source: … | Chart by name" ≤70', typeof O.subtitle === 'string' && O.subtitle.length <= api.SUBTITLE_MAX && /^Source: [^|]+ \| Chart by /.test(O.subtitle) && O.subtitle.endsWith(credit)],
    ['2 axis headroom ≥15%', peak > 0 && va.viewWindow && va.viewWindow.max >= peak * 1.15],
    ['3 outside-end labels (dark)', nS > 0 && Object.values(O.series).every(x => x.dataLabel === 'value' && !LIGHT_TEXT.test(x.dataLabelTextStyle.color) && (O.isStacked || o.type === 'line' || x.dataLabelPlacement === 'outsideEnd'))],
    ['3 at most 12 items', items <= 12],
    ['4 label margin set', !isBar || (O.chartArea && O.chartArea.left >= 16)],
    ['5 legend rule', nS > 1 ? O.legend.position === 'top' : O.legend.position === 'none'],
    ['5 zero baseline, no gridlines', va.viewWindow.min === 0 && va.gridlines.count === 0],
    ['5 muted palette', (O.colors || []).length > 0 && !O.colors.some(c => BRIGHT.test(c))],
    ['credit note under chart', noteCell]
  ];
  const f = checks.filter(x => !x[1]).map(x => x[0]);
  if (f.length) failures++;
  console.log(`   ${f.length ? 'FAIL' : 'ok  '} ${sh.padEnd(16)} ${String(items).padStart(2)} items | max ${String(va.viewWindow.max).padStart(3)} vs peak ${String(peak).padStart(3)} | ${O.subtitle.length} ch subtitle | ${t}${f.length ? '  <- ' + f.join(', ') : ''}`);
});
// rule 4: category label lengths
const cats = [...api.FIRMS.map(f => f[0]), ...new Set(api.FIRMS.map(f => f[1])), ...api.COUNTRIES.map(c => c[0]),
  'Conservative 2024', 'Base 2024', 'Bull 2024', 'Base 2050', 'People 2024', 'People 2050', 'Online 2024', 'Online 2050'];
const longCats = cats.filter(c => c.length > 32);
console.log(`   Category labels: longest ${Math.max(...cats.map(c => c.length))} chars${longCats.length ? ' FAIL: ' + longCats.join(', ') : ' (limit 32) ok'}`);
// subtitle builder with the longest allowed credit name
const longName = 'X'.repeat(api.CREDIT_MAX);
const worst = Math.max(...[['UN WPP 2024'], ['UN WPP 2024', 'ITU'], ['Company reports 2024'], ['Company reports', 'UN', 'IMF']].map(sv => api.subtitle_(sv, longName).length));
console.log(`   Longest subtitle with a ${api.CREDIT_MAX}-char name: ${worst} chars ${worst <= api.SUBTITLE_MAX ? 'ok' : 'FAIL'}`);
console.log(`   niceMax_: 79.1×1.25→${api.niceMax_(79.1 * 1.25)}, 411.7×1.2→${api.niceMax_(411.7 * 1.2)}, 1083×1.2→${api.niceMax_(1083 * 1.2)}`);
const settingsOk = !!named.CREDIT_NAME && sheets.Settings;
console.log(`   Settings tab with CREDIT_NAME: ${settingsOk ? 'ok' : 'FAIL'}`);
if (longCats.length || worst > api.SUBTITLE_MAX || !settingsOk) failures++;
console.log(failures ? `   ${failures} check group(s) FAIL` : `   ALL CHARTS PASS`);

// ---- 4b. Markets tab ----
A.MK_SPEND = val('Markets', 15, 2);
const mkRows = Object.keys(sheets.Markets._raw.cells).filter(k => k.endsWith(',1') && +k.split(',')[0] >= 26 && +k.split(',')[0] <= 72).length;
const mkAfr = val('Markets', 26, 11), mkWest = val('Markets', 32, 11), mkAfrAge = val('Markets', 26, 10);
const mkOk = mkRows === 47 && Math.abs(mkAfr - T(8)) < 0.01 && Math.abs(mkWest - val('Global Firms', tot, 8)) < 0.01 && named.TARGET && named.TARGET.getValue() === 'Africa';
console.log(`4b. Markets: ${mkRows} places | Africa potential $${mkAfr.toFixed(1)} bn (Africa tab $${T(8).toFixed(1)}) | West $${mkWest.toFixed(1)} bn | Africa median age ${mkAfrAge} | target ${named.TARGET && named.TARGET.getValue()} ${mkOk ? 'ok' : 'FAIL'}`);
if (!mkOk) failures++;
named.TARGET.setValue('Nigeria'); api.build_(false);
console.log(`    Target kept on rebuild: ${named.TARGET.getValue() === 'Nigeria' ? 'ok' : 'FAIL'}`);
if (named.TARGET.getValue() !== 'Nigeria') failures++;

// ---- 5. menu and safety features ----
console.log('5. Menu and safety features:');
let bad5 = 0;
const ok5 = (label, cond, extra = '') => { if (!cond) bad5++; console.log(`   ${cond ? 'ok  ' : 'FAIL'} ${label}${extra ? ' — ' + extra : ''}`); };
api.onOpen();
const missingFns = menuFns.filter(f => !api.fns(f));
ok5(`menu: ${menuFns.length} items, all functions exist`, menuFns.length >= 12 && !missingFns.length, missingFns.join(', '));
ok5('status line says Done after build', /^Done: /.test(named.BUILD_STATUS && named.BUILD_STATUS.getValue()), named.BUILD_STATUS && named.BUILD_STATUS.getValue());
uiReplies.push('Jane Doe');
api.changeCreditName();
const subs = () => charts.map(c => c[2].opts.subtitle);
ok5('Change credit name updates all subtitles', charts.length === NCH && subs().every(t => t.endsWith('Chart by Jane Doe') && t.length <= 70));
uiReplies.push('Y'.repeat(31)); const before = named.CREDIT_NAME.getValue();
api.changeCreditName();
ok5('Credit name over 30 characters is refused', named.CREDIT_NAME.getValue() === before);
named.CREDIT_NAME.setValue('Murdock Emisembe');
api.onEdit({ source: ss, range: named.CREDIT_NAME });
ok5('onEdit on Settings!B5 updates subtitles without redraw', charts.length === NCH && subs().every(t => t.endsWith('Chart by Murdock Emisembe')));
api.onEdit({ source: ss, range: sheets.Assumptions.getRange('C5') });
ok5('onEdit on inputs shows a refresh reminder', /Refresh charts/.test(named.BUILD_STATUS.getValue()));
api.onEdit(undefined);
ok5('onEdit with no event does not throw', true);
api.applyPreset_('Ambitious');
ok5('Ambitious preset sets inputs and redraws all charts', named.MKT_SHARE.getValue() === 0.15 && named.AFR_NET_2050.getValue() === 0.9 && charts.length === NCH);
api.applyPreset_('Default');
ok5('Default preset restores defaults', named.MKT_SHARE.getValue() === 0.10 && named.VAL_MULT.getValue() === 5);
alerts = [];
api.runHealthCheck();
const hc = sheets['Health Check'];
const hcRows = hc ? Object.keys(hc._raw.cells).filter(k => k.endsWith(',3') && +k.split(',')[0] >= 5).map(k => hc._raw.cells[k]) : [];
ok5(`Health check: ${hcRows.length} checks, all OK on a fresh build`, hcRows.length >= 10 && hcRows.every(x => x === 'OK'), alerts[0]);
sheets.Population._raw.cells['30,3'] = '#DIV/0!';
api.runHealthCheck();
const hc2 = Object.keys(hc._raw.cells).filter(k => k.endsWith(',3') && +k.split(',')[0] >= 5).map(k => hc._raw.cells[k]);
ok5('Health check finds a #DIV/0! cell', hc2.includes('CHECK') && /1 item/.test(alerts[1] || ''), alerts[1]);
delete sheets.Population._raw.cells['30,3'];
api.build_(false);
ok5('Rebuild with Health Check tab present still works', charts.length === NCH && /^Done/.test(named.BUILD_STATUS.getValue()));
api.runChartTest();
const tc = charts.filter(c => c[0] === 'Chart Test');
ok5('Chart test draws 10 charts, each adding one option', tc.length === 10 && !!tc[9][2].opts.chartArea && !tc[0][2].opts.hAxis && tc[9][2].opts.hAxis.format === 'short' && tc[9][2].opts.hAxis.viewWindow.max === 60);
api.useSimpleCharts();
const main = charts.filter(c => c[0] !== 'Chart Test');
ok5('Use simple charts: all charts, no axis/label options, style saved', main.length === NCH && main.every(c => !c[2].opts.series && !c[2].opts.hAxis && !c[2].opts.vAxis && c[2].opts.width > 0) && named.CHART_STYLE.getValue() === 'Simple');
api.build_(false);
ok5('Rebuild keeps the Simple style', named.CHART_STYLE.getValue() === 'Simple' && charts.filter(c => c[0] !== 'Chart Test').every(c => !c[2].opts.series));
api.useStyledCharts();
ok5('Use styled charts restores full style', named.CHART_STYLE.getValue() === 'Styled' && charts.filter(c => c[0] !== 'Chart Test').every(c => !!c[2].opts.series));
console.log(bad5 ? `   ${bad5} feature check(s) FAIL` : '   ALL FEATURES PASS');
process.exit(missing.length || !aligned || failures || bad5 ? 1 : 0);
