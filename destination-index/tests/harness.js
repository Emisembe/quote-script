// Minimal Google Sheets simulator: runs the real Code.gs end to end.
const fs = require('fs');
const __CODE__ = fs.readFileSync(require('path').join(__dirname, '..', 'Code.gs'), 'utf8');
const colNum = s => s.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
function Sheet(name) { this.name = name; this.g = {}; this.notes = {}; this.charts = []; this.filter = null; this.hidden = false; }
Sheet.prototype = {
  key(r, c) { return r + ',' + c; },
  get(r, c) { const v = this.g[this.key(r, c)]; return v === undefined ? '' : v; },
  set(r, c, v) { if (v === '' || v === null || v === undefined) delete this.g[this.key(r, c)]; else this.g[this.key(r, c)] = v; },
  getLastRow() { let m = 0; for (const k in this.g) m = Math.max(m, +k.split(',')[0]); return m; },
  getLastColumn() { let m = 0; for (const k in this.g) m = Math.max(m, +k.split(',')[1]); return m; },
  getMaxRows() { return Math.max(1000, this.getLastRow()); }, getMaxColumns() { return Math.max(26, this.getLastColumn()); },
  getName() { return this.name; },
  insertColumnBefore(c) {
    const ng = {}, nn = {};
    for (const k in this.g) { let [r, cc] = k.split(',').map(Number); if (cc >= c) cc++; ng[r + ',' + cc] = this.g[k]; }
    for (const k in this.notes) { let [r, cc] = k.split(',').map(Number); if (cc >= c) cc++; nn[r + ',' + cc] = this.notes[k]; }
    this.g = ng; this.notes = nn;
  },
  clear() { this.g = {}; this.notes = {}; },
  getFilter() { const sh = this; return sh.filter ? { remove() { sh.filter = null; } } : null; },
  getCharts() { return this.charts.slice(); }, removeChart(c) { this.charts = this.charts.filter(x => x !== c); },
  insertChart(c) { this.charts.push(c); },
  newChart() { const b = { opts: {}, ranges: [], type: null, pos: null };
    b.setChartType = t => { b.type = t; return b; }; b.setPosition = (r, c) => { b.pos = [r, c]; return b; };
    b.addRange = r => { b.ranges.push(r); return b; }; b.setOption = (k, v) => { b.opts[k] = v; return b; }; b.build = () => b; b.getOptions = () => ({ get: k => b.opts[k] }); b.modify = () => b; return b; },
  updateChart() {},
  hideSheet() { this.hidden = true; },
  appendRow(vals) { const r = this.getLastRow() + 1; vals.forEach((v, i) => this.set(r, i + 1, v)); },
  getRange(r, c, nr, nc) {
    if (typeof r === 'string') {
      const m = r.match(/^([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/);
      const c1 = colNum(m[1]), r1 = m[2] ? +m[2] : 1, c2 = m[3] ? colNum(m[3]) : c1, r2 = m[4] ? +m[4] : (m[3] && !m[4] ? 1000 : r1);
      r = r1; c = c1; nr = r2 - r1 + 1; nc = c2 - c1 + 1;
    }
    nr = nr || 1; nc = nc || 1; const sh = this;
    const self = {
      __r: r, __c: c, __nr: nr, __nc: nc, __sheet: sh, getRow() { return r; }, getColumn() { return c; }, getSheet() { return sh.__px || sh; },
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(sh.get(r + i, c + j)); o.push(row); } return o; },
      getValue() { return sh.get(r, c); },
      getNotes() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(sh.notes[(r + i) + ',' + (c + j)] || ''); o.push(row); } return o; },
      setValues(v) { if (v.length !== nr || v[0].length !== nc) throw new Error(`setValues size ${v.length}x${v[0].length} vs range ${nr}x${nc} on ${sh.name}`); v.forEach((row, i) => row.forEach((x, j) => sh.set(r + i, c + j, x))); return p; },
      setFormulas(v) { if (v.length !== nr || v[0].length !== nc) throw new Error(`setFormulas size mismatch on ${sh.name}`); return self.setValues(v); },
      setValue(v) { sh.set(r, c, v); return p; }, setFormula(v) { sh.set(r, c, v); return p; },
      setNote(t) { sh.notes[r + ',' + c] = t; return p; },
      createFilter() { sh.filter = [r, c, nr, nc]; return p; },
      insertCheckboxes() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (sh.get(r + i, c + j) === '') sh.set(r + i, c + j, false); return p; },
    };
    const p = new Proxy(self, { get(t, k) { if (k in t) return t[k]; return () => p; } });
    return p;
  },
};
const sheets = {}; let order = [];
const ss = {
  getSheetByName: n => sheets[n] || null,
  insertSheet: n => { if (sheets[n]) throw new Error('exists ' + n); const raw = new Sheet(n); let px; px = new Proxy(raw, { get(t, k) { if (k in t) return t[k]; if (typeof k === 'symbol') return undefined; return () => px; } }); raw.__px = px; sheets[n] = px; order.push(n); return px; },
  deleteSheet: sh => { delete sheets[sh.name]; order = order.filter(x => x !== sh.name); },
  getSheets: () => order.map(n => sheets[n]), setActiveSheet: sh => { ss.__active = sh; return sh; },
  moveActiveSheet: i => { const n = ss.__active.name; order = order.filter(x => x !== n); order.splice(i - 1, 0, n); },
  toast() {}, getSpreadsheetTimeZone: () => 'Europe/Berlin', __named: {}, setNamedRange(n, r) { ss.__named[n] = r; }, getRangeByName(n) { return ss.__named[n] || null; },
};
const chain = () => new Proxy({}, { get(t, k) { if (k === 'build') return () => ({ k: 'built' }); return () => chain(); } });
global.SpreadsheetApp = {
  flush() {}, getActive: () => ss, newDataValidation: chain, newConditionalFormatRule: chain,
  getUi: () => ({ createMenu: () => chain(), alert: () => 'YES', prompt: () => ({ getSelectedButton: () => 'OK', getResponseText: () => '' }),
    showSidebar() {}, showModalDialog() {}, Button: { YES: 'YES', OK: 'OK' }, ButtonSet: { YES_NO: 1, OK: 2, OK_CANCEL: 3 } }),
};
global.Charts = { ChartType: { BAR: 'BAR', COLUMN: 'COLUMN', LINE: 'LINE' } };
global.HtmlService = { createHtmlOutput: h => ({ setTitle() { return this; }, setWidth() { return this; }, setHeight() { return this; }, h }) };
global.Utilities = { formatDate: () => '2026-12-17', parseCsv: (t, d) => t.trim().split(/\r?\n/).map(l => l.split(d)) };
global.PropertiesService = { getDocumentProperties: () => ({ getProperty: () => null }), getUserProperties: () => ({ getProperty: () => null }) };
global.ScriptApp = { getScriptId: () => 'X', getOAuthToken: () => 't' };
// Eurostat mock: JSON-stat with geo x time for whatever geos are asked
global.UrlFetchApp = { fetch: (url) => {
  const geos = [...url.matchAll(/[&?]geo=([A-Z]+)/g)].map(m => m[1]);
  const index = {}; geos.forEach((g, i) => index[g] = i);
  const value = {}; geos.forEach((g, i) => { value[i * 2] = 10 + i; value[i * 2 + 1] = 11 + i; });
  const js = { id: ['freq', 'geo', 'time'], size: [1, geos.length, 2],
    dimension: { freq: { category: { index: { A: 0 } } }, geo: { category: { index } }, time: { category: { index: { '2022': 0, '2023': 1 } } } }, value };
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify(js) };
} };
eval(__CODE__);
module.exports = { sheets, ss, order };
global.__api = { styledChart_, refreshChartCredits_, onEdit, chartSubtitle_, niceMax_, getParam_, setupIndex, fetchAllSources, addLibraryItems, sendDiscriminationToData, rebuildFormulas, guideLines_, controlPanelHtml_, validateCode_ };
