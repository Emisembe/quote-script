// A small stand-in for Google Sheets and Apps Script services, enough to run Code.gs / Hub.gs in node.
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
function chain(o) { return new Proxy(o, { get(t, k) { return k in t ? t[k] : () => new Proxy(t, this); } }); }
function Sheet(name) { this.name = name; this.grid = []; this.formulas = {}; }
Sheet.prototype = {
  getName() { return this.name; },
  getLastRow() { let n = 0; this.grid.forEach((r, i) => { if (r && r.some(v => v !== '' && v != null)) n = i + 1; }); return n; },
  getLastColumn() { let n = 0; this.grid.forEach(r => { if (r) r.forEach((v, j) => { if (v !== '' && v != null) n = Math.max(n, j + 1); }); }); return n; },
  cell(r, c) { this.grid[r - 1] = this.grid[r - 1] || []; return this.grid[r - 1][c - 1]; },
  set(r, c, v) { if (c == null || isNaN(c) || c < 1 || r < 1) throw new Error('bad cell ' + this.name + ' ' + r + ',' + c); this.grid[r - 1] = this.grid[r - 1] || []; this.grid[r - 1][c - 1] = v; },
  appendRow(a) { const r = this.getLastRow() + 1; a.forEach((v, j) => this.set(r, j + 1, v)); },
  clear() { this.grid = []; this.formulas = {}; },
  getRange(r, c, nr, nc) {
    if (typeof r === 'string') return chain({});
    const sh = this; nr = nr || 1; nc = nc || 1;
    if (nr < 1 || nc < 1) throw new Error('bad range size ' + sh.name);
    const R = chain({
      getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = sh.cell(r + i, c + j); row.push(v == null ? '' : v); } o.push(row); } return o; },
      getValue() { const v = sh.cell(r, c); return v == null ? '' : v; },
      setValues(vs) { if (vs.length !== nr || vs.some(x => x.length !== nc)) throw new Error('setValues size mismatch on ' + sh.name + ': range ' + nr + 'x' + nc + ', data ' + vs.length + 'x' + (vs[0] || []).length);
        vs.forEach((row, i) => row.forEach((v, j) => { if (sh.formulas[(r + i) + ',' + (c + j)]) throw new Error('wrote over a formula on ' + sh.name); sh.set(r + i, c + j, v); })); return R; },
      setValue(v) { sh.set(r, c, v); return R; },
      setFormula(f) { sh.formulas[r + ',' + c] = f; return R; },
      clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (sh.grid[r + i - 1]) sh.grid[r + i - 1][c + j - 1] = ''; return R; },
    });
    return R;
  },
  setFrozenRows() {}, setColumnWidth() {}, protect() { return chain({}); },
};
function make(file, opts) {
  opts = opts || {};
  const sheets = {}, mails = [], alerts = [], dialogs = [], triggers = [], cache = {};
  let PROMPT = '';
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)), setActiveSheet() {}, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + (opts.id || 'TEST') };
  const ui = { alert: m => { alerts.push(m); }, showModalDialog: (h, t) => dialogs.push({ t, html: h.html }), prompt: () => ({ getSelectedButton: () => 'OK', getResponseText: () => PROMPT }),
    Button: { OK: 'OK' }, ButtonSet: { OK_CANCEL: 2 }, createMenu: () => chain({}) };
  const pad = n => String(n).padStart(2, '0');
  const fmt = (d, tz, f) => { d = new Date(d); const b = new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Berlin' }));
    return f.replace('yyyy', b.getFullYear()).replace('MM', pad(b.getMonth() + 1)).replace('dd', pad(b.getDate())).replace('HH', pad(b.getHours())).replace('mm', pad(b.getMinutes())); };
  const ctx = { console, JSON, Math, Date, String, Number, Array, Object, RegExp, Error, parseInt, parseFloat, isNaN,
    ContentService: { createTextOutput: t => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => !opts.busy, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] == null ? null : cache[k], put: (k, v) => { cache[k] = v; } }) },
    Utilities: { formatDate: fmt, getUuid: () => crypto.randomUUID(), base64Encode: b => Buffer.from(b).toString('base64'),
      computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', k).update(v).digest()].map(x => x > 127 ? x - 256 : x) },
    SpreadsheetApp: { getActive: () => ss, getUi: () => ui, flush() {}, newDataValidation: () => chain({}) },
    ScriptApp: { getProjectTriggers: () => triggers.map(n => ({ getHandlerFunction: () => n, n })), deleteTrigger(t) { triggers.splice(triggers.indexOf(t.n), 1); },
      newTrigger: n => { triggers.push(n); return chain({}); } },
    HtmlService: { createHtmlOutput: h => chain({ html: h }), createHtmlOutputFromFile: f => chain({ file: f }) },
    MailApp: { sendEmail: m => mails.push(m) },
    UrlFetchApp: { fetch: (u, o) => opts.fetch(u, o) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
  const api = { ctx, sheets, mails, alerts, dialogs, triggers, cache, setPrompt: p => { PROMPT = p; },
    setting(k, v) { const st = sheets['Settings']; for (let r = 2; r <= st.getLastRow(); r++) if (st.cell(r, 1) === k) { st.set(r, 2, v); return; } throw new Error('no setting ' + k); },
    table(name) { const sh = sheets[name], h = (sh.grid[0] || []); return sh.grid.slice(1).filter(r => r && r.some(v => v !== '' && v != null)).map(r => Object.fromEntries(h.map((x, i) => [x, r[i] == null ? '' : r[i]]))); },
    rowsFrom(name, headerRow) { const sh = sheets[name], h = sh.grid[headerRow - 1] || []; return sh.grid.slice(headerRow).filter(r => r && r.some(v => v !== '' && v != null)).map(r => Object.fromEntries(h.map((x, i) => [x, r[i] == null ? '' : r[i]]))); } };
  return api;
}
module.exports = { make };
