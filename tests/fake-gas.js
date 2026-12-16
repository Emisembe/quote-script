/*
 * A small in-memory stand-in for the Google Apps Script services the
 * cooperative code uses (SpreadsheetApp, Utilities, LockService, ...).
 * It loads every apps-script/*.gs file into one sandbox, like Apps Script does,
 * so the real server code can be tested in Node.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

function makeSpreadsheet() {
  const sheets = [];
  const ss = {
    active: null,
    getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
    getSheets: () => sheets.slice(),
    insertSheet(name, idx) {
      if (sheets.find((s) => s.name === name)) throw new Error('Sheet exists: ' + name);
      const sh = makeSheet(name);
      if (idx === undefined || idx > sheets.length) sheets.push(sh); else sheets.splice(idx, 0, sh);
      return sh;
    },
    tz: 'UTC',
    getSpreadsheetTimeZone: () => ss.tz,
    deleteSheet(sh) { sheets.splice(sheets.indexOf(sh), 1); },
    setActiveSheet(sh) { ss.active = sh; return sh; }
  };
  return ss;
}

function a1ToRC(a1) {
  const m = /^([A-Z]+)(\d+)$/.exec(a1);
  let c = 0;
  for (const ch of m[1]) c = c * 26 + (ch.charCodeAt(0) - 64);
  return [parseInt(m[2], 10), c];
}

function makeSheet(name) {
  const sh = {
    name, data: [], hidden: false, selection: [],
    getName: () => sh.name,
    getLastRow() {
      for (let r = sh.data.length; r > 0; r--) if ((sh.data[r - 1] || []).some((v) => v !== '' && v !== undefined && v !== null)) return r;
      return 0;
    },
    getLastColumn() { return sh.data.reduce((m, r) => Math.max(m, (r || []).reduce((x, v, i) => (v !== '' && v !== undefined ? i + 1 : x), 0)), 0); },
    maxRows: 1000,
    getMaxRows: () => Math.max(sh.maxRows, sh.data.length),
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') { [r, c] = a1ToRC(r); nr = 1; nc = 1; }
      return makeRange(sh, r, c, nr || 1, nc || 1);
    },
    setFrozenRows() {}, hideSheet() { sh.hidden = true; }, setColumnWidth() {}, clear() { sh.data = []; },
    deleteRow(r) {
      if (sh.getMaxRows() - 1 <= 1) throw new Error('Sorry, it is not possible to delete all non-frozen rows.');
      sh.data.splice(r - 1, 1); sh.maxRows = sh.getMaxRows() - 1;
    },
    insertRowsAfter(after, n) { sh.maxRows = sh.getMaxRows() + n; },
    getActiveRangeList: () => ({ getRanges: () => sh.selection.map(([r, n]) => makeRange(sh, r, 1, n, 1)) })
  };
  return sh;
}

function makeRange(sh, r, c, nr, nc) {
  const cell = (i, j) => { const row = sh.data[r - 1 + i]; const v = row ? row[c - 1 + j] : undefined; return v === undefined || v === null ? '' : v; };
  const put = (i, j, v) => {
    while (sh.data.length < r + i) sh.data.push([]);
    sh.data[r - 1 + i][c - 1 + j] = v instanceof Date ? new Date(v.getTime()) : v;
  };
  const rg = {
    getRow: () => r, getNumRows: () => nr,
    getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(cell(i, j)); out.push(row); } return out; },
    getValue: () => cell(0, 0),
    setValues(vals) {
      if (vals.length !== nr || vals.some((row) => row.length !== nc)) throw new Error(`setValues size mismatch on ${sh.name}: range ${nr}x${nc}, data ${vals.length}x${vals[0] && vals[0].length}`);
      vals.forEach((row, i) => row.forEach((v, j) => put(i, j, v))); return rg;
    },
    setValue(v) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) put(i, j, v); return rg; },
    clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (sh.data[r - 1 + i]) sh.data[r - 1 + i][c - 1 + j] = ''; return rg; }
  };
  ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor', 'setFontSize', 'setNote', 'setDataValidation', 'setHorizontalAlignment']
    .forEach((m) => { rg[m] = () => rg; });
  return rg;
}

function fmtDate(d, tz, f) {
  const p = (n) => String(n).padStart(2, '0');
  return f.replace(/yyyy|yy|MM|dd|HH|mm|ss/g, (t) => ({
    yyyy: d.getFullYear(), yy: String(d.getFullYear()).slice(2), MM: p(d.getMonth() + 1), dd: p(d.getDate()),
    HH: p(d.getHours()), mm: p(d.getMinutes()), ss: p(d.getSeconds())
  })[t]);
}
const signed = (buf) => Array.from(buf).map((b) => (b > 127 ? b - 256 : b));

function createGas() {
  const ss = makeSpreadsheet();
  const mail = [], alerts = [], files = [];
  const cache = new Map(), props = new Map();
  let promptAnswer = { button: 'OK', text: '' }, confirmAnswer = 'YES', promptQueue = [];
  const ui = {
    ButtonSet: { OK: 'OK', YES_NO: 'YES_NO', OK_CANCEL: 'OK_CANCEL' }, Button: { OK: 'OK', YES: 'YES', NO: 'NO', CANCEL: 'CANCEL' },
    alert(title, msg, buttons) { alerts.push(msg === undefined ? title : msg); return buttons === 'YES_NO' ? confirmAnswer : 'OK'; },
    prompt(title, msg) {
      alerts.push(msg);
      const a = promptQueue.length ? promptQueue.shift() : promptAnswer;
      return { getSelectedButton: () => a.button, getResponseText: () => a.text };
    },
    createMenu() { const m = { addItem: () => m, addSeparator: () => m, addSubMenu: () => m, addToUi: () => m }; return m; }
  };
  const blob = (content, type, name) => {
    const b = { content, type, name, getAs: (t) => blob(content, t, name), setName: (n) => { b.name = n; return b; }, getName: () => b.name };
    return b;
  };
  const makeFolder = (id) => {
    const f = {
      getId: () => id,
      createFolder: (n) => makeFolder(id + '/' + n),
      createFile(b) {
        const file = { getId: () => 'FILE' + files.length, getName: () => b.name, getUrl: () => 'https://drive.example/' + encodeURIComponent(b.name),
          getAs: () => b, html: b.content, folder: id, blob: b, moveTo: () => file };
        files.push(file); return file;
      }
    };
    return f;
  };
  const folder = makeFolder('FOLDER1');
  const created = [];
  let userEmail = '';
  const gas = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss, getUi: () => ui, getActiveSheet: () => ss.active,
      create(name) { const n = makeSpreadsheet(); n.name = name; n.getId = () => 'SS' + created.length; n.getUrl = () => 'https://sheets.example/' + created.length; created.push(n); return n; },
      newDataValidation() { const b = { requireValueInList: () => b, setAllowInvalid: () => b, build: () => ({}) }; return b; }
    },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      formatDate: fmtDate,
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, s) => signed(crypto.createHash('sha256').update(String(s), 'utf8').digest()),
      computeHmacSha256Signature: (s, k) => signed(crypto.createHmac('sha256', k).update(s).digest()),
      newBlob: blob, sleep: () => {},
      base64Decode: (s) => signed(Buffer.from(s, 'base64'))
    },
    Session: {
      getScriptTimeZone: () => 'UTC',
      getActiveUser: () => ({ getEmail: () => userEmail }), getEffectiveUser: () => ({ getEmail: () => userEmail })
    },
    CacheService: { getScriptCache: () => ({ get: (k) => (cache.has(k) ? cache.get(k) : null), put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, v) }) },
    MailApp: { sendEmail: (o) => mail.push(o), getRemainingDailyQuota: () => 100 },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ content: s, setMimeType() { return this; } }) },
    DriveApp: { createFolder: () => folder, getFolderById: (id) => (id === 'FOLDER1' ? folder : makeFolder(id)), getFileById: () => ({ moveTo: () => null }) },
    console
  };
  const ctx = vm.createContext(gas);
  const dir = path.join(__dirname, '..', 'apps-script');
  // Config.gs first (other files use its values at load time), then the rest, like an Apps Script project.
  const gsFiles = fs.readdirSync(dir).filter((f) => f.endsWith('.gs')).sort((a, b) => (a === 'Config.gs' ? -1 : b === 'Config.gs' ? 1 : a.localeCompare(b)));
  gsFiles.forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  });
  // helpers for tests
  ctx.__created = created; ctx.__user = (e) => { userEmail = e; };
  ctx.__ss = ss; ctx.__mail = mail; ctx.__alerts = alerts; ctx.__files = files; ctx.__cache = cache;
  ctx.__select = (tabName, rows) => { const sh = ss.getSheetByName(tabName); sh.selection = rows.map((r) => [r, 1]); ss.active = sh; };
  ctx.__prompt = (button, text) => { promptAnswer = { button, text }; };
  ctx.__prompts = (list) => { promptQueue = list.map(([button, text]) => ({ button, text })); };
  ctx.__confirm = (ans) => { confirmAnswer = ans; };
  ctx.__post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).content);
  ctx.__clearSettingsCache = () => { vm.runInContext('SETTINGS_CACHE_ = null; TEXTS_CACHE_ = null;', ctx); };
  return ctx;
}

module.exports = { createGas };
