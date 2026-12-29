/*
 * Browser stand-in for the Google services the cooperative server code uses
 * (SpreadsheetApp, Utilities, LockService, ...). Same idea as tests/fake-gas.js,
 * but with no Node: the real apps-script/*.gs code runs inside this page on an
 * in-memory Sheet, so the demo needs no Google account and no internet.
 */
(function () {
  'use strict';

  // ---- SHA-256 (synchronous, as Apps Script's computeDigest is) ----------------------
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be,
    0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa,
    0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
    0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
    0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
    0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(bytes) {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var l = bytes.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
    m.set(bytes); m[l] = 0x80;
    var bits = l * 8;
    for (var i = 0; i < 8; i++) m[n - 1 - i] = (i < 4 ? (bits >>> (8 * i)) : Math.floor(bits / 4294967296) >>> (8 * (i - 4))) & 255;
    var w = new Array(64);
    for (var off = 0; off < n; off += 64) {
      for (var t = 0; t < 16; t++) w[t] = (m[off + 4 * t] << 24) | (m[off + 4 * t + 1] << 16) | (m[off + 4 * t + 2] << 8) | m[off + 4 * t + 3];
      for (t = 16; t < 64; t++) {
        var a = w[t - 15], b = w[t - 2];
        var s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        var s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var A = H[0], B = H[1], C = H[2], D = H[3], E = H[4], F = H[5], G = H[6], Hh = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = ((E >>> 6) | (E << 26)) ^ ((E >>> 11) | (E << 21)) ^ ((E >>> 25) | (E << 7));
        var ch = (E & F) ^ (~E & G);
        var t1 = (Hh + S1 + ch + K[t] + w[t]) | 0;
        var S0 = ((A >>> 2) | (A << 30)) ^ ((A >>> 13) | (A << 19)) ^ ((A >>> 22) | (A << 10));
        var maj = (A & B) ^ (A & C) ^ (B & C);
        var t2 = (S0 + maj) | 0;
        Hh = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      H[0] = (H[0] + A) | 0; H[1] = (H[1] + B) | 0; H[2] = (H[2] + C) | 0; H[3] = (H[3] + D) | 0;
      H[4] = (H[4] + E) | 0; H[5] = (H[5] + F) | 0; H[6] = (H[6] + G) | 0; H[7] = (H[7] + Hh) | 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) { out[4 * i] = H[i] >>> 24; out[4 * i + 1] = (H[i] >>> 16) & 255; out[4 * i + 2] = (H[i] >>> 8) & 255; out[4 * i + 3] = H[i] & 255; }
    return out;
  }
  var utf8 = function (s) { return new TextEncoder().encode(String(s)); };
  var signed = function (buf) { return Array.prototype.map.call(buf, function (b) { return b > 127 ? b - 256 : b; }); };
  function uuid() {
    var b = new Uint8Array(16); crypto.getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  // ---- the Sheet --------------------------------------------------------------------
  function makeSpreadsheet(name) {
    var sheets = [];
    var ss = {
      name: name, active: null, sheets: sheets, getName: function () { return ss.name; },
      getSheetByName: function (n) { return sheets.filter(function (s) { return s.name === n; })[0] || null; },
      getSheets: function () { return sheets.slice(); },
      insertSheet: function (n, idx) {
        if (ss.getSheetByName(n)) throw new Error('Sheet exists: ' + n);
        var sh = makeSheet(n);
        if (idx === undefined || idx > sheets.length) sheets.push(sh); else sheets.splice(idx, 0, sh);
        return sh;
      },
      getSpreadsheetTimeZone: function () { return 'UTC'; },
      deleteSheet: function (sh) { sheets.splice(sheets.indexOf(sh), 1); },
      setActiveSheet: function (sh) { ss.active = sh; return sh; },
      getId: function () { return 'DEMO-SHEET'; }, getUrl: function () { return '#'; }
    };
    return ss;
  }
  function a1ToRC(a1) {
    var m = /^([A-Z]+)(\d+)$/.exec(a1), c = 0;
    for (var i = 0; i < m[1].length; i++) c = c * 26 + (m[1].charCodeAt(i) - 64);
    return [parseInt(m[2], 10), c];
  }
  function makeSheet(name) {
    var sh = {
      name: name, data: [], hidden: false, selection: [], maxRows: 1000,
      getName: function () { return sh.name; },
      getLastRow: function () {
        for (var r = sh.data.length; r > 0; r--) if ((sh.data[r - 1] || []).some(function (v) { return v !== '' && v !== undefined && v !== null; })) return r;
        return 0;
      },
      getLastColumn: function () {
        return sh.data.reduce(function (m, r) { return Math.max(m, (r || []).reduce(function (x, v, i) { return v !== '' && v !== undefined ? i + 1 : x; }, 0)); }, 0);
      },
      getMaxRows: function () { return Math.max(sh.maxRows, sh.data.length); },
      getRange: function (r, c, nr, nc) {
        if (typeof r === 'string') { var rc = a1ToRC(r); r = rc[0]; c = rc[1]; nr = 1; nc = 1; }
        return makeRange(sh, r, c, nr || 1, nc || 1);
      },
      setFrozenRows: function () {}, hideSheet: function () { sh.hidden = true; }, setColumnWidth: function () {}, clear: function () { sh.data = []; },
      deleteRow: function (r) { sh.data.splice(r - 1, 1); sh.maxRows = sh.getMaxRows() - 1; },
      insertRowsAfter: function (after, n) { sh.maxRows = sh.getMaxRows() + n; },
      getActiveRangeList: function () { return { getRanges: function () { return sh.selection.map(function (x) { return makeRange(sh, x[0], 1, x[1], 1); }); } }; }
    };
    return sh;
  }
  function makeRange(sh, r, c, nr, nc) {
    var cell = function (i, j) { var row = sh.data[r - 1 + i]; var v = row ? row[c - 1 + j] : undefined; return v === undefined || v === null ? '' : v; };
    var put = function (i, j, v) {
      while (sh.data.length < r + i) sh.data.push([]);
      sh.data[r - 1 + i][c - 1 + j] = v instanceof Date ? new Date(v.getTime()) : v;
    };
    var rg = {
      getRow: function () { return r; }, getNumRows: function () { return nr; },
      getValues: function () { var out = []; for (var i = 0; i < nr; i++) { var row = []; for (var j = 0; j < nc; j++) row.push(cell(i, j)); out.push(row); } return out; },
      getValue: function () { return cell(0, 0); },
      setValues: function (vals) {
        if (vals.length !== nr || vals.some(function (row) { return row.length !== nc; })) throw new Error('setValues size mismatch on ' + sh.name);
        vals.forEach(function (row, i) { row.forEach(function (v, j) { put(i, j, v); }); }); return rg;
      },
      setValue: function (v) { for (var i = 0; i < nr; i++) for (var j = 0; j < nc; j++) put(i, j, v); return rg; },
      clearContent: function () { for (var i = 0; i < nr; i++) for (var j = 0; j < nc; j++) if (sh.data[r - 1 + i]) sh.data[r - 1 + i][c - 1 + j] = ''; return rg; }
    };
    ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor', 'setFontSize', 'setNote', 'setDataValidation', 'setHorizontalAlignment']
      .forEach(function (m) { rg[m] = function () { return rg; }; });
    return rg;
  }
  function fmtDate(d, tz, f) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return f.replace(/yyyy|yy|MM|dd|HH|mm|ss/g, function (t) {
      return { yyyy: d.getFullYear(), yy: String(d.getFullYear()).slice(2), MM: p(d.getMonth() + 1), dd: p(d.getDate()),
        HH: p(d.getHours()), mm: p(d.getMinutes()), ss: p(d.getSeconds()) }[t];
    });
  }

  /** Builds the services, loads the server code into them and returns helpers for the demo page. */
  window.createDemoServer = function (factory) {
    var ss = makeSpreadsheet('Cooperative'), mail = [], alerts = [], files = [], created = [];
    var cache = {}, props = {}, answers = [];
    var ui = {
      ButtonSet: { OK: 'OK', YES_NO: 'YES_NO', OK_CANCEL: 'OK_CANCEL' }, Button: { OK: 'OK', YES: 'YES', NO: 'NO', CANCEL: 'CANCEL' },
      alert: function (title, msg, buttons) { alerts.push(msg === undefined ? title : msg); return buttons === 'YES_NO' ? 'YES' : 'OK'; },
      prompt: function (title, msg) {
        var a = answers.length ? answers.shift() : '';
        return { getSelectedButton: function () { return 'OK'; }, getResponseText: function () { return a; } };
      },
      createMenu: function () { var m = { addItem: function () { return m; }, addSeparator: function () { return m; }, addSubMenu: function () { return m; }, addToUi: function () { return m; } }; return m; }
    };
    var blob = function (content, type, name) {
      var b = { content: content, type: type, name: name, getAs: function (t) { return blob(content, t, b.name); },
        setName: function (n) { b.name = n; return b; }, getName: function () { return b.name; }, getBytes: function () { return content; } };
      return b;
    };
    var makeFolder = function (id) {
      return {
        getId: function () { return id; },
        createFolder: function (n) { return makeFolder(id + '/' + n); },
        createFile: function (b) {
          var file = { id: 'FILE' + files.length, name: b.name, html: b.type === 'application/pdf' || /html/.test(b.type) ? b.content : '', type: b.type, when: new Date(),
            getId: function () { return file.id; }, getName: function () { return file.name; },
            getUrl: function () { return 'demo-file:' + file.id; }, moveTo: function () { return file; } };
          files.push(file); return file;
        }
      };
    };
    var folder = makeFolder('DEMO-FOLDER');
    var gas = {
      SpreadsheetApp: {
        getActiveSpreadsheet: function () { return ss; }, getUi: function () { return ui; }, getActiveSheet: function () { return ss.active; },
        create: function (n) { var x = makeSpreadsheet(n); x.getId = function () { return 'SS' + created.length; }; created.push(x); return x; },
        newDataValidation: function () { var b = { requireValueInList: function () { return b; }, setAllowInvalid: function () { return b; }, build: function () { return {}; } }; return b; }
      },
      Utilities: {
        getUuid: uuid, formatDate: fmtDate,
        DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
        computeDigest: function (alg, s) { return signed(sha256(utf8(s))); },
        newBlob: blob, sleep: function () {},
        base64Decode: function (s) { var bin = atob(s); var out = new Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return signed(out); }
      },
      Session: {
        getScriptTimeZone: function () { return 'UTC'; },
        getActiveUser: function () { return { getEmail: function () { return ''; } }; }, getEffectiveUser: function () { return { getEmail: function () { return ''; } }; }
      },
      CacheService: { getScriptCache: function () { return { get: function (k) { return k in cache ? cache[k] : null; }, put: function (k, v) { cache[k] = v; }, remove: function (k) { delete cache[k]; } }; } },
      LockService: { getScriptLock: function () { return { tryLock: function () { return true; }, waitLock: function () {}, releaseLock: function () {} }; } },
      PropertiesService: { getScriptProperties: function () { return { getProperty: function (k) { return k in props ? props[k] : null; }, setProperty: function (k, v) { props[k] = v; } }; } },
      MailApp: { sendEmail: function (o) { mail.push(o); }, getRemainingDailyQuota: function () { return 100; } },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: function (s) { return { content: s, setMimeType: function () { return this; } }; } },
      DriveApp: { createFolder: function () { return folder; }, getFolderById: function () { return folder; }, getFileById: function () { return { moveTo: function () { return null; } }; } }
    };
    var run = factory(gas.SpreadsheetApp, gas.Utilities, gas.Session, gas.CacheService, gas.LockService, gas.PropertiesService,
      gas.MailApp, gas.ContentService, gas.DriveApp, window.console);
    return {
      ss: ss, files: files, mail: mail,
      fn: function (name) { return run(name); },
      post: function (body) { return run('doPost')({ postData: { contents: body } }).content; },
      /** Runs an office action like the Cooperative menu would; returns what the menu would show. */
      office: function (action, promptAnswers) {
        alerts.length = 0; answers = (promptAnswers || []).slice();
        var r = action(run);
        return { result: r, alerts: alerts.slice() };
      },
      resetCaches: function () { run('SETTINGS_CACHE_ = null; TEXTS_CACHE_ = null;'); cache = {}; }
    };
  };
})();
