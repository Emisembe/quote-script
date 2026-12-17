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
    if (p === 'getValues') return () => { const o = []; for (let i = 0; i < nr; i++) { o.push([]); for (let j = 0; j < nc; j++) o[i].push(sh.cells[(r + i) + ',' + (c + j)] ?? ''); } return o; };
    if (p === 'merge') return () => {
      if (nr * nc < 2) throw new Error(`single-cell merge ${sh.name} r${r}c${c}`);
      for (const m of sh.merges) if (!(r + nr <= m[0] || m[0] + m[2] <= r || c + nc <= m[1] || m[1] + m[3] <= c)) throw new Error(`overlapping merge ${sh.name} r${r}c${c}`);
      if (sh.fc && c <= sh.fc && c + nc - 1 > sh.fc) throw new Error(`merge crosses frozen cols ${sh.name}`);
      if (sh.fr && r <= sh.fr && r + nr - 1 > sh.fr) throw new Error(`merge crosses frozen rows ${sh.name}`);
      sh.merges.push([r, c, nr, nc]); return R;
    };
    if (p === 'breakApart') return () => { sh.merges = []; return R; };
    if (p === 'setBackgrounds') return v => { if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error(`setBackgrounds dims ${sh.name}`); return R; };
    if (p === 'setValues' || p === 'setFormulas') return v => {
      if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error(`${p} dim mismatch on ${sh.name} r${r}c${c} ${nr}x${nc} got ${v.length}x${v[0].length}`);
      v.forEach((row, i) => row.forEach((x, j) => { sh.cells[(r + i) + ',' + (c + j)] = x; if (typeof x === 'string' && x[0] === '=') formulas.push([sh.name, x]); }));
      return R;
    };
    if (p === 'setValue' || p === 'setFormula') return v => { sh.cells[r + ',' + c] = v; if (typeof v === 'string' && v[0] === '=') formulas.push([sh.name, v]); return R; };
    return () => R;
  } });
  return R;
}
function mkSheet(name) {
  const sh = { name, cells: {}, merges: [], fr: 0, fc: 0 };
  const S = new Proxy(sh, { get(t, p) {
    if (p === 'getRange') return (a, b, c, d) => typeof a === 'string' ? mkRange(sh, ...parseA1(a)) : mkRange(sh, a, b, c, d);
    if (p === 'getMaxRows') return () => 1000;
    if (p === 'getMaxColumns') return () => 26;
    if (p === 'getCharts') return () => { const own = charts.filter(c => c[0] === name); charts = charts.filter(c => c[0] !== name); return own; };
    if (p === 'getBandings') return () => [];
    if (p === 'getLastRow') return () => 40;
    if (p === 'setFrozenColumns') return k => { for (const m of sh.merges) if (k && m[1] <= k && m[1] + m[3] - 1 > k) throw new Error(`cannot freeze ${k} cols on ${name}: merged cells`); sh.fc = k; };
    if (p === 'setFrozenRows') return k => { for (const m of sh.merges) if (k && m[0] <= k && m[0] + m[2] - 1 > k) throw new Error(`cannot freeze ${k} rows on ${name}: merged cells`); sh.fr = k; };
    if (p === 'newChart') return () => {
      const o = { ranges: [], opts: {} };
      const B = new Proxy({}, { get(_, q) {
        if (q === 'build') return () => o;
        if (q === 'addRange') return r => { o.ranges.push(r); return B; };
        if (q === 'setOption') return (k, v) => { o.opts[k] = v; return B; };
        return () => B;
      } });
      return B;
    };
    if (p === 'insertChart') return o => { charts.push([name, o.opts.title, o]); };
    if (p === '_raw') return sh;
    return () => S;
  } });
  return S;
}
const ss = new Proxy({}, { get(t, p) {
  if (p === 'getSheetByName') return n => sheets[n];
  if (p === 'insertSheet') return n => (sheets[n] = mkSheet(n));
  if (p === 'getRangeByName') return () => null;
  if (p === 'removeNamedRange') return n => { if (!named[n]) pending = `Exception: The named range "${n}" does not exist.`; delete named[n]; };
  if (p === 'getNamedRanges') return () => Object.keys(named).map(n => ({ getName: () => n, setRange: () => {}, getRange: () => ({ getValue: () => 1 }) }));
  if (p === 'setNamedRange') return n => { if (named[n]) throw new Error('named range already exists: ' + n); named[n] = 1; };
  return () => {};
} });
global.SpreadsheetApp = { getActive: () => ss, flush() {}, BorderStyle: {}, newConditionalFormatRule: chain, newDataValidation: chain, getUi() {} };
global.Charts = { ChartType: { LINE: 'line', BAR: 'bar', COLUMN: 'column', PIE: 'pie' } };

// ---- 1. build three times ----
const api = new Function(fs.readFileSync(SRC, 'utf8') +
  '\nreturn { build_, FIRMS, ASSUMPTIONS, CHART };')();
api.build_(false); api.build_(false); api.build_(true);
console.log(`1. BUILD OK x3 — sheets: ${Object.keys(sheets).join(', ')} | charts: ${charts.length} | named ranges: ${Object.keys(named).length} | models: ${api.FIRMS.length}`);

// ---- 2. named ranges ----
const used = new Set();
formulas.forEach(([, f]) => (f.replace(/"[^"]*"/g, '').match(/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/g) || []).forEach(x => used.add(x)));
const missing = [...used].filter(x => !named[x]);
console.log(`2. Named ranges used in formulas: ${used.size}, undefined: ${missing.length ? missing.join(', ') : 'none'}`);

// ---- 3. evaluate the model ----
const A = {}; api.ASSUMPTIONS.forEach(a => A[a.name] = a.value);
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

// ---- 4. chart standards audit ----
const BRIGHT = /^#(f00|ff0000|e53935|d32f2f|c2410c|db2777|7c3aed|ff00ff)$/i;
let failures = 0;
console.log('4. Chart standards (1 title+year, 1 source, 2 labels, 3 legend, 4 axis, 5 colour):');
charts.forEach(([sh, t, o]) => {
  const O = o.opts, nS = Object.keys(O.series || {}).length;
  const isBar = o.opts.hAxis && o.opts.hAxis.minValue === 0;
  const va = isBar ? O.hAxis : O.vAxis;
  const checks = [
    ['exact year in title', /\b(19|20)\d\d\b/.test(t) && !/today|last year|this year/i.test(t)],
    ['source in subtitle', !!O.subtitle && /Source|Method/.test(O.subtitle)],
    ['data labels on', nS > 0 && Object.values(O.series).every(x => x.dataLabel === 'value')],
    ['legend rule', nS > 1 ? O.legend.position === 'top' : O.legend.position === 'none'],
    ['zero baseline, no gridlines', va.minValue === 0 && va.gridlines.count === 0],
    ['muted palette', (O.colors || []).length > 0 && !(O.colors || []).some(c => BRIGHT.test(c))],
    ['no pie chart', o.type !== 'pie']
  ];
  const f = checks.filter(x => !x[1]).map(x => x[0]);
  if (f.length) failures++;
  console.log(`   ${f.length ? 'FAIL' : 'ok  '} ${sh.padEnd(16)} ${String(nS).padStart(1)} series | ${t}${f.length ? '  <- ' + f.join(', ') : ''}`);
});
console.log(failures ? `   ${failures} chart(s) FAIL` : `   ALL ${charts.length} CHARTS PASS`);
process.exit(missing.length || !aligned || failures ? 1 : 0);
