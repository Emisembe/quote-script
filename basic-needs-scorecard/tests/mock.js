// A strict stand-in for the Google Apps Script services the workbook uses.
// It copies the behaviour that has caused real bugs: ranges outside the sheet throw, setValues sizes
// must match, partial merges throw, and numeric-looking text turns into numbers unless the cell is '@'.
'use strict';
const fs = require('fs'), zlib = require('zlib');

function a1ToRC(a1) {
  const m = /^([A-Z]+)(\d+)$/.exec(a1);
  let c = 0; for (const ch of m[1]) c = c * 26 + (ch.charCodeAt(0) - 64);
  return [Number(m[2]), c];
}

class Range {
  constructor(sheet, r, c, nr, nc) {
    if (r < 1 || c < 1 || nr < 1 || nc < 1) throw new Error(`Bad range ${r},${c},${nr},${nc} on ${sheet.name}`);
    if (r + nr - 1 > sheet.maxRows || c + nc - 1 > sheet.maxCols)
      throw new Error(`The coordinates of the range are outside the dimensions of the sheet ${sheet.name}: ${r},${c},${nr},${nc} vs ${sheet.maxRows}x${sheet.maxCols}`);
    Object.assign(this, { sheet, r, c, nr, nc });
  }
  getRow() { return this.r; } getColumn() { return this.c; } getNumRows() { return this.nr; } getNumColumns() { return this.nc; }
  getSheet() { return this.sheet; }
  getA1Notation() { return `R${this.r}C${this.c}:${this.nr}x${this.nc}`; }
  each(fn) { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) fn(this.r + i, this.c + j, i, j); return this; }
  getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sheet.get(this.r + i, this.c + j).v); out.push(row); } return out; }
  getValue() { return this.sheet.get(this.r, this.c).v; }
  getFormula() { return this.sheet.get(this.r, this.c).f || ''; }
  getDisplayValue() { return String(this.getValue()); }
  setValues(vals) {
    if (!Array.isArray(vals) || vals.length !== this.nr) throw new Error(`The number of rows in the data does not match the number of rows in the range. The data has ${vals && vals.length} but the range has ${this.nr}.`);
    vals.forEach((row, i) => {
      if (row.length !== this.nc) throw new Error(`The number of columns in the data does not match the number of columns in the range. The data has ${row.length} but the range has ${this.nc}.`);
      row.forEach((v, j) => this.sheet.setCell(this.r + i, this.c + j, v));
    });
    return this;
  }
  setValue(v) { return this.each((r, c) => this.sheet.setCell(r, c, v)); }
  setFormula(f) { const cell = this.sheet.cell(this.r, this.c); cell.f = f; cell.v = ''; return this; }
  clear() { return this.each((r, c) => this.sheet.cells.delete(r + ',' + c)); }
  clearContent() { return this.each((r, c) => { const x = this.sheet.cells.get(r + ',' + c); if (x) { x.v = ''; delete x.f; } }); }
  clearFormat() { return this.each((r, c) => { const x = this.sheet.cells.get(r + ',' + c); if (x) x.fmt = undefined; }); }
  merge() {
    const me = [this.r, this.c, this.r + this.nr - 1, this.c + this.nc - 1];
    if (this.sheet.frozenCols && me[1] <= this.sheet.frozenCols && me[3] > this.sheet.frozenCols) throw new Error('You can\'t merge frozen and non-frozen columns (' + this.sheet.name + ')');
    if (this.sheet.frozen && me[0] <= this.sheet.frozen && me[2] > this.sheet.frozen) throw new Error('You can\'t merge frozen and non-frozen rows (' + this.sheet.name + ')');
    for (const m of this.sheet.merges) {
      const inter = !(m[2] < me[0] || m[0] > me[2] || m[3] < me[1] || m[1] > me[3]);
      if (inter) throw new Error('You must select all cells in a merged range to merge or unmerge them (merge over existing merge on ' + this.sheet.name + ')');
    }
    this.sheet.merges.push(me); return this;
  }
  mergeAcross() {
    for (let i = 0; i < this.nr; i++) new Range(this.sheet, this.r + i, this.c, 1, this.nc).merge();
    return this;
  }
  breakApart() {
    const me = [this.r, this.c, this.r + this.nr - 1, this.c + this.nc - 1];
    this.sheet.merges = this.sheet.merges.filter(m => {
      const inter = !(m[2] < me[0] || m[0] > me[2] || m[3] < me[1] || m[1] > me[3]);
      if (!inter) return true;
      const inside = m[0] >= me[0] && m[2] <= me[2] && m[1] >= me[1] && m[3] <= me[3];
      if (!inside) throw new Error('You must select all cells in a merged range to merge or unmerge them (breakApart on ' + this.sheet.name + ')');
      return false;
    });
    return this;
  }
  setNumberFormat(f) { return this.each((r, c) => { this.sheet.cell(r, c).fmt = f; }); }
  setDataValidation(rule) { return this.each((r, c) => { this.sheet.cell(r, c).dv = rule; }); }
  getDataValidation() { const x = this.sheet.cells.get(this.r + ',' + this.c); return x && x.dv ? x.dv : null; }
  getCell(i, j) { return new Range(this.sheet, this.r + i - 1, this.c + j - 1, 1, 1); }
  setBackground(b) { return this.each((r, c) => { this.sheet.cell(r, c).bg = b; }); }
  setFontColor(b) { return this.each((r, c) => { this.sheet.cell(r, c).color = b; }); }
}
['setFontWeight', 'setFontSize', 'setFontStyle', 'setWrap', 'setHorizontalAlignment', 'setVerticalAlignment', 'setBorder', 'setFontFamily']
  .forEach(m => { Range.prototype[m] = function () { return this; }; });

class RangeList {
  constructor(sheet, list) { this.ranges = list.map(a => { const [p, q] = a.split(':'); const [r1, c1] = a1ToRC(p); const [r2, c2] = a1ToRC(q || p); return new Range(sheet, r1, c1, r2 - r1 + 1, c2 - c1 + 1); }); }
}
['setBackground', 'setFontColor', 'setFontWeight', 'setFontSize', 'setFontStyle', 'setWrap', 'setNumberFormat', 'setHorizontalAlignment', 'setVerticalAlignment']
  .forEach(m => { RangeList.prototype[m] = function (...a) { this.ranges.forEach(r => r[m](...a)); return this; }; });

class ChartBuilder {
  constructor(sheet, chart) { this.sheet = sheet; this.c = chart ? JSON.parse(JSON.stringify(chart.spec)) : { type: null, ranges: [], options: {}, pos: null }; this.id = chart ? chart.id : null; }
  setChartType(t) { this.c.type = t; return this; }
  addRange(r) { if (!(r instanceof Range)) throw new Error('addRange needs a Range'); this.c.ranges.push([r.sheet.name, r.r, r.c, r.nr, r.nc]); return this; }
  setPosition(r, c, x, y) { this.c.pos = [r, c]; return this; }
  setOption(k, v) { this.c.options[k] = v; return this; }
  setNumHeaders(n) { this.c.headers = n; return this; }
  build() { return { spec: this.c, id: this.id, modify: function () { return new ChartBuilder(null, this); }, getRanges: () => [] }; }
}

class Sheet {
  constructor(ss, name) { this.ss = ss; this.name = name; this.maxRows = 1000; this.maxCols = 26; this.cells = new Map(); this.merges = []; this.charts = []; this.cf = []; this.frozen = 0; this.heights = {}; }
  getName() { return this.name; }
  key(r, c) { return r + ',' + c; }
  get(r, c) { return this.cells.get(this.key(r, c)) || { v: '' }; }
  cell(r, c) { let x = this.cells.get(this.key(r, c)); if (!x) { x = { v: '' }; this.cells.set(this.key(r, c), x); } return x; }
  setCell(r, c, v) {
    if (v === undefined || v === null) v = '';
    if (typeof v === 'number' && !isFinite(v)) throw new Error('Cannot write ' + v + ' to ' + this.name + ' ' + r + ',' + c);
    if (typeof v === 'object' && !(v instanceof Date)) throw new Error('Cannot write an object to ' + this.name + ' ' + r + ',' + c + ': ' + JSON.stringify(v).slice(0, 80));
    const x = this.cell(r, c);
    delete x.f;
    if (typeof v === 'string' && x.fmt !== '@' && /^-?\d+(\.\d+)?$/.test(v.trim()) && v.trim() !== '') v = Number(v); // Sheets parses numeric text
    if (typeof v === 'boolean') v = v;
    x.v = v;
  }
  getRange(a, b, c, d) {
    if (typeof a === 'string') { const [p, q] = a.split(':'); const [r1, c1] = a1ToRC(p); const [r2, c2] = a1ToRC(q || p); return new Range(this, r1, c1, r2 - r1 + 1, c2 - c1 + 1); }
    return new Range(this, a, b, c || 1, d || 1);
  }
  getRangeList(list) { return new RangeList(this, list); }
  getLastRow() { let m = 0; for (const [k, x] of this.cells) if (x.v !== '' || x.f) m = Math.max(m, Number(k.split(',')[0])); return m; }
  getLastColumn() { let m = 0; for (const [k, x] of this.cells) if (x.v !== '' || x.f) m = Math.max(m, Number(k.split(',')[1])); return m; }
  getMaxRows() { return this.maxRows; } getMaxColumns() { return this.maxCols; }
  shiftRows(after, n) { // insert n rows after row `after`
    const nc = new Map();
    for (const [k, x] of this.cells) { const [r, c] = k.split(',').map(Number); nc.set((r > after ? r + n : r) + ',' + c, x); }
    this.cells = nc; this.maxRows += n;
    this.merges = this.merges.map(m => m[0] > after ? [m[0] + n, m[1], m[2] + n, m[3]] : m);
  }
  insertRowsAfter(after, n) { if (after > this.maxRows) throw new Error('insertRowsAfter beyond sheet'); this.shiftRows(after, n); return this; }
  insertColumnsAfter(after, n) {
    const nc = new Map();
    for (const [k, x] of this.cells) { const [r, c] = k.split(',').map(Number); nc.set(r + ',' + (c > after ? c + n : c), x); }
    this.cells = nc; this.maxCols += n; return this;
  }
  deleteRows(start, n) {
    if (start + n - 1 > this.maxRows) throw new Error('deleteRows beyond sheet');
    const nc = new Map();
    for (const [k, x] of this.cells) { const [r, c] = k.split(',').map(Number); if (r >= start && r < start + n) continue; nc.set((r >= start + n ? r - n : r) + ',' + c, x); }
    this.cells = nc; this.maxRows -= n;
    this.merges = this.merges.filter(m => m[2] < start || m[0] >= start + n).map(m => m[0] >= start + n ? [m[0] - n, m[1], m[2] - n, m[3]] : m);
  }
  deleteColumns(start, n) {
    if (start + n - 1 > this.maxCols) throw new Error('deleteColumns beyond sheet');
    if (this.maxCols - n < 1) throw new Error('cannot delete all columns');
    const nc = new Map();
    for (const [k, x] of this.cells) { const [r, c] = k.split(',').map(Number); if (c >= start && c < start + n) continue; nc.set(r + ',' + (c >= start + n ? c - n : c), x); }
    this.cells = nc; this.maxCols -= n;
    this.merges = this.merges.map(m => [m[0], m[1], m[2], Math.min(m[3], start - 1)]).filter(m => m[3] >= m[1]);
  }
  setColumnWidth() { return this; } setColumnWidths() { return this; }
  setRowHeight(r, h) { if (r > this.maxRows) throw new Error('setRowHeight beyond sheet'); this.heights[r] = h; return this; }
  setRowHeights(r, n, h) { if (r + n - 1 > this.maxRows) throw new Error('setRowHeights beyond sheet'); return this; }
  setFrozenRows(n) { this.frozen = n; return this; } setFrozenColumns(n) { this.frozenCols = n; return this; }
  setTabColor() { return this; } hideSheet() { return this; } showSheet() { return this; } activate() { this.ss.active = this; return this; }
  clear() { this.cells = new Map(); this.merges = []; return this; }
  getCharts() { return this.charts.slice(); }
  newChart() { return new ChartBuilder(this); }
  insertChart(ch) {
    ch.id = ch.id || ('c' + Math.random()); this.charts.push(ch);
    ch.spec.ranges.forEach(r => { const s = this.ss.getSheetByName(r[0]); new Range(s, r[1], r[2], r[3], r[4]); });
  }
  removeChart(ch) { this.charts = this.charts.filter(x => x.id !== ch.id); }
  updateChart(ch) { const i = this.charts.findIndex(x => x.id === ch.id); if (i < 0) throw new Error('updateChart: unknown chart'); this.charts[i] = ch; }
  setConditionalFormatRules(r) { this.cf = r; return this; }
  getConditionalFormatRules() { return this.cf; }
}

class Spreadsheet {
  constructor() { this.sheets = [new Sheet(this, 'Sheet1')]; this.active = this.sheets[0]; this.toasts = []; this.cellsLimit = 10000000; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  getSheets() { return this.sheets.slice(); }
  insertSheet(name, idx) {
    if (this.getSheetByName(name)) throw new Error('A sheet with the name "' + name + '" already exists.');
    const s = new Sheet(this, name);
    if (idx === undefined || idx > this.sheets.length) this.sheets.push(s); else this.sheets.splice(idx, 0, s);
    this.checkCells();
    return s;
  }
  deleteSheet(s) { if (this.sheets.length === 1) throw new Error('You can\'t remove all the sheets in a document.'); this.sheets = this.sheets.filter(x => x !== s); }
  toast(msg) { this.toasts.push(String(msg)); }
  setActiveSheet(s) { this.active = s; return s; }
  getActiveSheet() { return this.active; }
  getId() { return 'mock'; }
  checkCells() { const n = this.sheets.reduce((a, s) => a + s.maxRows * s.maxCols, 0); if (n > this.cellsLimit) throw new Error('This action would increase the number of cells in the workbook above the limit of 10000000 cells.'); }
}

// =====================================================================================
// SIMULATED GOOGLE CLOCK
// Real Google Sheets calls are slow; Node is not. Each call below advances a simulated clock by roughly what
// it costs in a real spreadsheet (milliseconds, measured experience: about 40-80 ms per call, plus a little per
// cell). The workbook's Date.now() reads this clock, so the job runner's 6-minute logic is tested for real, and
// the harness records how long every menu action and trigger would take in Google.
// =====================================================================================
let CUR = null; // the environment whose clock is running
const COST = {
  Range: { getValues: [60, 0.01], getValue: [50, 0], getDisplayValue: [50, 0], getFormula: [50, 0], getDataValidation: [50, 0],
    setValues: [50, 0.04], setValue: [50, 0], setFormula: [60, 0], clear: [60, 0.002], clearContent: [60, 0.002], clearFormat: [60, 0.002],
    merge: [70, 0], mergeAcross: [90, 0], breakApart: [70, 0], setNumberFormat: [50, 0.005], setDataValidation: [80, 0], setBackground: [50, 0.005],
    setFontColor: [50, 0.005], setFontWeight: [50, 0.005], setFontSize: [50, 0.005], setFontStyle: [50, 0.005], setWrap: [50, 0.005],
    setHorizontalAlignment: [50, 0.005], setVerticalAlignment: [50, 0.005], setBorder: [60, 0.005], setFontFamily: [50, 0.005] },
  RangeList: { setBackground: [60, 0.005], setFontColor: [60, 0.005], setFontWeight: [60, 0.005], setFontSize: [60, 0.005], setFontStyle: [60, 0.005],
    setWrap: [60, 0.005], setNumberFormat: [60, 0.005], setHorizontalAlignment: [60, 0.005], setVerticalAlignment: [60, 0.005] },
  Sheet: { getLastRow: [30, 0], getLastColumn: [30, 0], insertRowsAfter: [200, 0], insertColumnsAfter: [200, 0], deleteRows: [200, 0], deleteColumns: [200, 0],
    setColumnWidth: [50, 0], setColumnWidths: [50, 0], setRowHeight: [50, 0], setRowHeights: [50, 0], setFrozenRows: [100, 0], setFrozenColumns: [100, 0],
    setTabColor: [100, 0], clear: [150, 0], getCharts: [150, 0], insertChart: [900, 0], removeChart: [400, 0], updateChart: [700, 0],
    setConditionalFormatRules: [250, 0], getConditionalFormatRules: [100, 0] },
  Spreadsheet: { insertSheet: [900, 0], deleteSheet: [700, 0], getSheets: [30, 0], getSheetByName: [15, 0], toast: [80, 0] }
};
function cellsOf(x) { if (x instanceof Range) return x.nr * x.nc; if (x instanceof RangeList) return x.ranges.reduce((a, r) => a + r.nr * r.nc, 0); return 0; }
[[Range, 'Range'], [RangeList, 'RangeList'], [Sheet, 'Sheet'], [Spreadsheet, 'Spreadsheet']].forEach(([K, name]) => {
  Object.keys(COST[name]).forEach(m => {
    const orig = K.prototype[m];
    if (!orig) return;
    K.prototype[m] = function (...a) {
      if (CUR && !CUR.internal) { const [base, perCell] = COST[name][m]; CUR.clock += base + perCell * cellsOf(this); CUR.apiCalls++; }
      if (!CUR) return orig.apply(this, a);
      const was = CUR.internal; CUR.internal = true; // calls made inside the mock itself are free
      try { return orig.apply(this, a); } finally { CUR.internal = was; }
    };
  });
});
// the car questions (Car_Imports): saved under flow|period|reporters|partners|codes
function ccKey(u) { const q = new URL(u).searchParams; return 'CC|' + q.get('flowCode') + '|' + q.get('period') + '|' + (q.get('reporterCode') || '') + '|' + (q.get('partnerCode') || '') + '|' + q.get('cmdCode'); }
function tick(ms) { if (CUR && !CUR.internal) CUR.clock += ms; }

function makeBlob(buf, name) {
  const b = { contentType: null, getBytes: () => buf, getName: () => name, setContentType(t) { b.contentType = t; return b; },
    getDataAsString: (cs) => buf.toString(/utf-?8/i.test(cs || 'UTF-8') ? 'utf8' : 'latin1') };
  return b;
}
/** Minimal zip reader (stored or deflated entries, sizes in the central directory) like Utilities.unzip. */
function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Could not unzip: not a zip file');
  const n = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const out = [];
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8');
    const lnlen = buf.readUInt16LE(off + 26), lxlen = buf.readUInt16LE(off + 28);
    const data = buf.slice(off + 30 + lnlen + lxlen, off + 30 + lnlen + lxlen + csize);
    out.push(makeBlob(method === 8 ? zlib.inflateRawSync(data) : data, name));
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

function makeEnv(opts) {
  opts = opts || {};
  const ss = new Spreadsheet();
  const fixtures = JSON.parse(zlib.gunzipSync(fs.readFileSync(__dirname + '/fixtures/fixtures.json.gz')));
  const props = {}; const triggers = []; const calls = []; const alerts = [];
  const env = { ss, props, triggers, calls, alerts, fixtures, failUrl: null, bomUrl: null, flakyUrl: null, flakySeen: {}, uiAnswer: 'YES',
    clock: Date.UTC(2026, 11, 9, 12, 0, 0), apiCalls: 0, internal: false, executions: [] };
  CUR = env;
  const RealDate = Date;
  class SimDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(env.clock); }
    static now() { return env.clock; }
  }

  function response(code, text, bytes) {
    return { getResponseCode: () => code, getContentText: () => (bytes ? bytes.toString('latin1') : text),
      getBlob: () => makeBlob(bytes || Buffer.from(text || '', 'utf8'), 'download') };
  }
  function serve(url) {
    calls.push(url);
    // network time in Google: big files and the UN Comtrade service are slow
    tick(/bulks-faostat/.test(url) ? 15000 : (/comtrade/.test(url) ? 3000 : (/ourworldindata|imf\.org/.test(url) ? 3000 : 2000)));
    if (env.failUrl && env.failUrl.test(url)) return response(500, 'Internal error');
    if (env.flakyUrl && env.flakyUrl.test(url) && !env.flakySeen[url]) { env.flakySeen[url] = true; return response(503, ''); }
    let key = null, m;
    if ((m = /api\.worldbank\.org\/v2\/country\/all\/indicator\/([^?]+)\?.*date=/.exec(url))) key = 'WBH|' + m[1];
    else if ((m = /api\.worldbank\.org\/v2\/country\/all\/indicator\/([^?]+)/.exec(url))) key = 'WBB|' + m[1];
    else if (/api\.worldbank\.org\/v2\/country\?/.test(url)) key = 'WBMETA';
    else if ((m = /api\.worldbank\.org\/v2\/country\/[^/]+\/indicator\/([^?]+)/.exec(url))) key = 'WB|' + m[1];
    else if ((m = /ourworldindata\.org\/grapher\/([^.]+)\.csv/.exec(url))) key = 'OWID|' + m[1];
    else if (/bulks-faostat\.fao\.org/.test(url)) {
      if (!fixtures['FAO|zip']) return response(404, 'not found');
      return response(200, null, Buffer.from(fixtures['FAO|zip'], 'base64'));
    }
    else if (/imf\.org\/external\/datamapper\/api\/v1\/NGDP_RPCH/.test(url)) key = 'IMF|growth';
    else if (/imf\.org\/external\/datamapper\/api\/v1\/countries/.test(url)) key = 'IMF|names';
    else if ((m = /imf\.org\/external\/datamapper\/api\/v1\/([A-Z_]+)$/.exec(url))) key = 'IMF|' + m[1];
    else if (/comtradeapi\.un\.org/.test(url) && fixtures[ccKey(url)]) key = ccKey(url);
    else if (/comtradeapi\.un\.org/.test(url) && /flowCode=X/.test(url) && (m = /period=(\d+)&.*cmdCode=([^&]+)/.exec(url))) key = 'CTX|' + m[1] + '|' + m[2];
    else if (/comtradeapi\.un\.org/.test(url) && /flowCode=M/.test(url) && !/reporterCode=/.test(url) && (m = /period=(\d+)&partnerCode=([^&]+)&.*cmdCode=([^&]+)/.exec(url))) key = 'CTM|' + m[1] + '|' + m[2] + '|' + m[3];
    else if (/comtradeapi\.un\.org/.test(url) && !/[?&]partnerCode=0(&|$)/.test(url) && (m = /reporterCode=(\d+)&period=(\d+)&.*cmdCode=([^&]+)/.exec(url))) key = 'CTP|' + m[1] + '|' + m[2] + '|' + m[3];
    else if ((m = /comtradeapi\.un\.org\/.*reporterCode=(\d+)[^&]*&period=(\d+)/.exec(url))) key = 'CT|' + m[2] + '|' + m[1];
    let text = key && fixtures[key];
    if (!text && key && /^CTP\|/.test(key)) {
      // the fixture holds only the split answers: a request for a larger product list was cut at 500 rows by the real service
      const pre = key.split('|').slice(0, 3).join('|') + '|';
      const codes = key.split('|')[3].split(',');
      const parts = Object.keys(fixtures).filter(k => k.indexOf(pre) === 0 && k.split('|')[3].split(',').every(c => codes.indexOf(c) >= 0));
      if (parts.length > 1) text = JSON.stringify({ count: 500, data: Array.from({ length: 500 }, () => ({ cmdCode: codes[0], partnerCode: 4, primaryValue: 1, flowCode: 'M' })) });
    }
    if (!text) {
      if (/comtrade/.test(url)) return response(200, JSON.stringify({ elapsedTime: '0', count: 0, data: [] }));
      return response(404, 'not found');
    }
    return response(200, (env.bomUrl && env.bomUrl.test(url) ? '﻿' : '') + text);
  }

  const g = {
    console,
    Date: SimDate,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss, getActive: () => ss,
      getUi: () => ({
        ButtonSet: { OK: 'OK', YES_NO: 'YES_NO' }, Button: { YES: 'YES', NO: 'NO' },
        alert: (t, m) => { alerts.push(String(m || t)); return env.uiAnswer; },
        createMenu: (n) => { const menu = { name: n, items: [], addItem(l, f) { this.items.push([l, f]); return this; }, addSeparator() { return this; }, addToUi() { env.menu = this; } }; return menu; }
      }),
      newDataValidation: () => { const r = { list: null }; const b = { requireValueInList(l) { r.list = l.slice(); return b; }, setAllowInvalid() { return b; }, setHelpText() { return b; }, build() { return { getCriteriaValues: () => [r.list], list: r.list }; } }; return b; },
      newConditionalFormatRule: () => { const r = {}; const b = {}; ['setGradientMinpointWithValue', 'setGradientMidpointWithValue', 'setGradientMaxpointWithValue', 'whenNumberLessThan', 'setBackground'].forEach(k => { b[k] = (...a) => { r[k] = a; return b; }; }); b.setRanges = (x) => { r.ranges = x; return b; }; b.build = () => r; return b; },
      InterpolationType: { NUMBER: 'NUMBER' }, BorderStyle: { SOLID_MEDIUM: 'SOLID_MEDIUM' }
    },
    Charts: { ChartType: { BAR: 'BAR', LINE: 'LINE', COLUMN: 'COLUMN' } },
    PropertiesService: { getDocumentProperties: () => ({
      getProperty: k => { tick(30); return (k in props ? props[k] : null); },
      setProperty: (k, v) => { tick(40); if (String(v).length > 9000) throw new Error('Property too large: ' + k); props[k] = String(v); },
      deleteProperty: k => { tick(30); delete props[k]; }, getProperties: () => { tick(50); return Object.assign({}, props); } }) },
    ScriptApp: {
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: t => { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); },
      newTrigger: fn => { const t = { fn, kind: null, getHandlerFunction: () => fn }; const b = {
        timeBased() { return b; }, after(ms) { t.kind = 'after'; t.ms = ms; return b; }, everyMinutes(n) { t.kind = 'every'; t.n = n; return b; },
        onMonthDay(d) { t.kind = 'month'; t.day = d; return b; }, atHour(h) { t.hour = h; return b; },
        forSpreadsheet() { return b; }, onEdit() { t.kind = 'edit'; return b; }, create() { triggers.push(t); return t; } }; return b; }
    },
    LockService: { getDocumentLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Session: { getScriptTimeZone: () => 'GMT' },
    Utilities: {
      formatDate: (d, tz, f) => d.toISOString().slice(0, 16).replace('T', ' '),
      sleep: (ms) => tick(ms),
      unzip: (blob) => {
        if (blob.contentType !== 'application/zip') throw new Error('unzip: blob content type must be application/zip');
        tick(4000);
        return readZip(blob.getBytes());
      },
      parseCsv: (text) => {
        tick(text.length / 20000); // about 1 second per 20 MB of CSV text
        const rows = []; let row = [], cur = '', q = false;
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
          else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; }
          else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch;
        }
        if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
        return rows;
      }
    },
    UrlFetchApp: {
      fetch: (url, o) => serve(url),
      fetchAll: (reqs) => reqs.map(r => serve(r.url))
    },
    Logger: { log: () => {} }
  };
  env.globals = g;
  return env;
}

module.exports = { makeEnv, Range, Sheet, Spreadsheet, readZip };
