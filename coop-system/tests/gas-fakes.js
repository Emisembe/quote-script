// Minimal in-memory fakes of the Google Apps Script services the Coop System
// uses, so the real .gs and .html files can run in Node for testing.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeContext(srcDir, opts) {
  opts = opts || {};
  const sent = [], uiAlerts = [], uiPrompts = (opts.prompts || []).slice();
  const props = {}, cache = {};
  let uuidCounter = 0;

  // ---------- Spreadsheet ----------
  function Range(sheet, r, c, nr, nc) { this.s = sheet; this.r = r; this.c = c; this.nr = nr || 1; this.nc = nc || 1; }
  Range.prototype.getValues = function () {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = [];
      for (let j = 0; j < this.nc; j++) {
        const v = (this.s.data[this.r - 1 + i] || [])[this.c - 1 + j];
        row.push(v === undefined ? '' : v);
      }
      out.push(row);
    }
    return out;
  };
  Range.prototype.setValues = function (vals) {
    if (vals.length !== this.nr || vals[0].length !== this.nc) throw new Error('setValues size mismatch');
    for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.s.set(this.r + i, this.c + j, vals[i][j]);
    return this;
  };
  Range.prototype.setValue = function (v) { this.s.set(this.r, this.c, v); return this; };
  ['setNumberFormat', 'setFontWeight', 'setBackground', 'setWrap', 'setNote'].forEach(function (m) {
    Range.prototype[m] = function () { return this; };
  });

  function Sheet(name) { this.name = name; this.data = []; this.protections = []; }
  Sheet.prototype.set = function (r, c, v) {
    while (this.data.length < r) this.data.push([]);
    const row = this.data[r - 1];
    while (row.length < c) row.push('');
    row[c - 1] = typeof v === 'string' && v.charAt(0) === "'" ? v.slice(1) : v;   // Sheets hides a leading apostrophe
  };
  Sheet.prototype.getName = function () { return this.name; };
  Sheet.prototype.getRange = function (r, c, nr, nc) { return new Range(this, r, c, nr, nc); };
  Sheet.prototype.getLastRow = function () {
    for (let i = this.data.length; i > 0; i--) if (this.data[i - 1].some(function (v) { return v !== '' && v !== undefined; })) return i;
    return 0;
  };
  Sheet.prototype.getMaxRows = function () { return 1000; };
  Sheet.prototype.appendRow = function (row) { const r = this.getLastRow() + 1; row.forEach((v, j) => this.set(r, j + 1, v)); return this; };
  Sheet.prototype.setFrozenRows = function () { return this; };
  Sheet.prototype.getProtections = function () { return this.protections; };
  Sheet.prototype.protect = function () {
    const p = { setDescription() { return p; }, removeEditors() { return p; }, getEditors() { return []; },
      canDomainEdit() { return false; }, setDomainEdit() { return p; } };
    this.protections.push(p); return p;
  };

  const sheets = [new Sheet('Sheet1')];
  const spreadsheet = {
    getSheetByName(n) { return sheets.find(s => s.name === n) || null; },
    insertSheet(n) { const s = new Sheet(n); sheets.push(s); return s; },
    getSheets() { return sheets.slice(); },
    deleteSheet(s) { sheets.splice(sheets.indexOf(s), 1); }
  };
  const ui = {
    ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL' }, Button: { OK: 'OK', CANCEL: 'CANCEL' },
    alert() { uiAlerts.push(Array.prototype.slice.call(arguments).filter(a => typeof a === 'string').join(' | ')); return 'OK'; },
    prompt(title) {
      const next = uiPrompts.length ? uiPrompts.shift() : null;
      return { getSelectedButton() { return next === null ? 'CANCEL' : 'OK'; }, getResponseText() { return next || ''; } };
    },
    createMenu() { const m = { addItem() { return m; }, addSeparator() { return m; }, addToUi() { return m; } }; return m; }
  };
  const SpreadsheetApp = { getActiveSpreadsheet() { return spreadsheet; }, getUi() { return ui; },
    ProtectionType: { SHEET: 'SHEET', RANGE: 'RANGE' } };

  // ---------- Drive and blobs ----------
  const files = {};
  function Blob(bytes, type, name) { this.bytes = Buffer.from(bytes); this.type = type; this.name = name; }
  Blob.prototype.getAs = function (type) { return new Blob(this.bytes, type, this.name); };
  Blob.prototype.setName = function (n) { this.name = n; return this; };
  Blob.prototype.getName = function () { return this.name; };
  Blob.prototype.getDataAsString = function () { return this.bytes.toString('utf8'); };
  Blob.prototype.getBytes = function () { return Array.from(this.bytes); };
  function Folder(name) { this.id = 'fld_' + (++uuidCounter); this.name = name; this.children = []; files[this.id] = this; }
  Folder.prototype.getId = function () { return this.id; };
  Folder.prototype.createFolder = function (n) { const f = new Folder(n); this.children.push(f); return f; };
  Folder.prototype.getFoldersByName = function (n) {
    const list = this.children.filter(c => c instanceof Folder && c.name === n); let i = 0;
    return { hasNext() { return i < list.length; }, next() { return list[i++]; } };
  };
  Folder.prototype.createFile = function (blob) {
    const f = { id: 'file_' + (++uuidCounter), blob: blob, getId() { return this.id; }, getBlob() { return blob; }, getName() { return blob.name; } };
    this.children.push(f); files[f.id] = f; return f;
  };
  const DriveApp = { createFolder(n) { return new Folder(n); }, getFolderById(id) { if (!files[id]) throw new Error('No folder ' + id); return files[id]; } };

  // ---------- Utilities and the rest ----------
  function signedBytes(buf) { return Array.from(buf).map(b => (b > 127 ? b - 256 : b)); }
  function fmt(d, tz, pattern) {
    d = new Date(d);
    const p = n => String(n).padStart(2, '0');
    const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return pattern.replace('yyyy', d.getUTCFullYear()).replace('MMM', M[d.getUTCMonth()]).replace('MM', p(d.getUTCMonth() + 1))
      .replace('dd', p(d.getUTCDate())).replace('HH', p(d.getUTCHours())).replace('mm', p(d.getUTCMinutes())).replace('ss', p(d.getUTCSeconds()));
  }
  const Utilities = {
    getUuid() { return crypto.randomUUID(); },
    formatDate: fmt,
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    computeDigest(alg, value) { return signedBytes(crypto.createHash(alg).update(String(value), 'utf8').digest()); },
    computeHmacSha256Signature(value, key) { return signedBytes(crypto.createHmac('sha256', key).update(String(value)).digest()); },
    base64Decode(s) { return Array.from(Buffer.from(s, 'base64')); },
    newBlob(data, type, name) { return new Blob(typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data.map(b => (b + 256) % 256)), type, name); },
    sleep() {}
  };
  const Session = { getScriptTimeZone() { return 'Etc/UTC'; }, getEffectiveUser() { return { getEmail() { return 'owner@example.org'; } }; } };
  const CacheService = { getScriptCache() { return {
    get(k) { const e = cache[k]; return e && e.exp > Date.now() ? e.v : null; },
    put(k, v, s) { cache[k] = { v: String(v), exp: Date.now() + (s || 600) * 1000 }; },
    remove(k) { delete cache[k]; } }; } };
  const LockService = { getScriptLock() { return { tryLock() { return true; }, waitLock() {}, releaseLock() {} }; } };
  const PropertiesService = { getScriptProperties() { return {
    getProperty(k) { return props[k] === undefined ? null : props[k]; }, setProperty(k, v) { props[k] = String(v); } }; } };
  const MailApp = { sendEmail(m) { sent.push(m); }, getRemainingDailyQuota() { return 100; } };
  const ScriptApp = { getService() { return { getUrl() { return 'https://script.google.com/macros/s/TEST/exec'; } }; } };

  // ---------- HtmlService with Apps Script scriptlets ----------
  function escHtml(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function readHtml(name) { return fs.readFileSync(path.join(srcDir, name + '.html'), 'utf8'); }
  function compile(src) {
    let code = 'var __o = [];\n', last = 0;
    const re = /<\?(!=|=)?([\s\S]*?)\?>/g; let m;
    while ((m = re.exec(src))) {
      code += '__o.push(' + JSON.stringify(src.slice(last, m.index)) + ');\n';
      if (m[1] === '=') code += '__o.push(__esc(' + m[2] + '));\n';
      else if (m[1] === '!=') code += '__o.push(String(' + m[2] + '));\n';
      else code += m[2] + '\n';
      last = re.lastIndex;
    }
    code += '__o.push(' + JSON.stringify(src.slice(last)) + ');\nreturn __o.join("");';
    return code;
  }
  function Output(html) { this.html = html; this.meta = {}; }
  ['setTitle', 'setXFrameOptionsMode', 'setSandboxMode'].forEach(m => { Output.prototype[m] = function (v) { this[m] = v; return this; }; });
  Output.prototype.addMetaTag = function (k, v) { this.meta[k] = v; return this; };
  Output.prototype.getContent = function () { return this.html; };
  const HtmlService = {
    XFrameOptionsMode: { DEFAULT: 'DEFAULT', ALLOWALL: 'ALLOWALL' },
    createHtmlOutputFromFile(name) { return new Output(readHtml(name)); },
    createTemplateFromFile(name) {
      const t = { evaluate() {
        const fn = vm.runInContext('(function(__t, __esc){ with (__t) { ' + compile(readHtml(name)) + ' } })', ctx);
        const vars = {}; Object.keys(t).forEach(k => { if (k !== 'evaluate') vars[k] = t[k]; });
        return new Output(fn(vars, escHtml));
      } };
      return t;
    }
  };

  const ctx = vm.createContext({ SpreadsheetApp, DriveApp, Utilities, Session, CacheService, LockService, PropertiesService,
    MailApp, ScriptApp, HtmlService, console, JSON, Date, Math, Number, String, Object, Array, Error, RegExp, parseInt, encodeURIComponent });
  fs.readdirSync(srcDir).filter(f => f.endsWith('.gs')).sort().forEach(f => {
    vm.runInContext(fs.readFileSync(path.join(srcDir, f), 'utf8'), ctx, { filename: f });
  });

  return { ctx, sent, uiAlerts, sheets, files, cache, props,
    sheet(name) { return spreadsheet.getSheetByName(name); },
    expireCache() { Object.keys(cache).forEach(k => delete cache[k]); },
    run(code) { return vm.runInContext(code, ctx); } };
}

module.exports = { makeContext };
