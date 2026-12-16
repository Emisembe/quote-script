/**
 * Cooperative Manager: small helpers for reading and writing tabs.
 * All reads and writes are done in blocks (one getValues / setValues per tab)
 * so the script stays fast as the Sheet grows.
 */

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheet_(tab) {
  var sh = ss_().getSheetByName(tab.name);
  if (!sh) throw new Error('The tab "' + tab.name + '" is missing. Open the Sheet and run Cooperative > Set up / repair sheets.');
  return sh;
}

function col_(tab, header) {
  var i = tab.headers.indexOf(header);
  if (i === -1) throw new Error('Unknown column "' + header + '" in ' + tab.name);
  return i + 1;
}

/** Reads a tab into objects keyed by header name. Each object has _row (sheet row number). */
function readTable_(tab) {
  var sh = sheet_(tab), n = sh.getLastRow() - 1, w = tab.headers.length;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, w).getValues().map(function (r, i) {
    var o = { _row: i + 2 };
    for (var j = 0; j < w; j++) o[tab.headers[j]] = r[j];
    return o;
  }).filter(function (o) { return o[tab.headers[0]] !== '' && o[tab.headers[0]] !== null; });
}

function objToRow_(tab, o) {
  return tab.headers.map(function (h) { return o[h] === undefined || o[h] === null ? '' : o[h]; });
}

/** Appends many rows in one write. Text columns are formatted as text first. */
function appendRows_(tab, rows) {
  if (!rows || !rows.length) return;
  var sh = sheet_(tab), at = sh.getLastRow() + 1, w = tab.headers.length;
  textFormat_(tab, sh, at, rows.length);
  sh.getRange(at, 1, rows.length, w).setValues(rows);
}

function textFormat_(tab, sh, fromRow, count) {
  var key = tabKey_(tab), cols = TEXT_COLUMNS[key] || [];
  cols.forEach(function (h) { sh.getRange(fromRow, col_(tab, h), count, 1).setNumberFormat('@'); });
}

function tabKey_(tab) {
  for (var k in TABS) if (TABS[k] === tab) return k;
  return '';
}

/** Writes a whole object back to its row (object must come from readTable_). */
function writeRow_(tab, o) {
  sheet_(tab).getRange(o._row, 1, 1, tab.headers.length).setValues([objToRow_(tab, o)]);
}

function setCell_(tab, row, header, value) {
  sheet_(tab).getRange(row, col_(tab, header)).setValue(value);
}

// ---- settings -------------------------------------------------------------
var SETTINGS_CACHE_ = null;
function settings_() {
  if (SETTINGS_CACHE_) return SETTINGS_CACHE_;
  var out = {};
  if (!ss_().getSheetByName(TABS.SETTINGS.name)) return out;   // first setup: defaults until the tab exists
  readTable_(TABS.SETTINGS).forEach(function (r) { out[String(r.Key).trim()] = r.Value; });
  SETTINGS_CACHE_ = out;
  return out;
}
function getSetting_(key, fallback) {
  var v = settings_()[key];
  return v === undefined || v === '' ? fallback : v;
}
function setSetting_(key, value) {
  var rows = readTable_(TABS.SETTINGS);
  var hit = rows.filter(function (r) { return String(r.Key).trim() === key; })[0];
  if (hit) setCell_(TABS.SETTINGS, hit._row, 'Value', value);
  else appendRows_(TABS.SETTINGS, [[key, value, '']]);
  SETTINGS_CACHE_ = null;
}

// ---- values ----------------------------------------------------------------
/** User/file text must never become a formula (= + - @ at the start). */
function plainText_(v) {
  return (v === null || v === undefined ? '' : v).toString().replace(/^[\s=+\-@]+/, '').trim();
}

function num_(v) {
  if (v === '' || v === null || v === undefined) return 0;
  var n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'));
  return isFinite(n) ? n : 0;
}

function round_(n, d) { var f = Math.pow(10, d || 0); return Math.round(n * f) / f; }

/** Accepts a Date or a yyyy-mm-dd string; returns a Date at local midnight, or null. */
function toDate_(v) {
  if (!v) return null;
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? null : v;
  var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  var d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function fmtDate_(v) {
  var d = toDate_(v);
  return d ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd') : '';
}

function addDays_(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

function today_() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

/** Short readable unique ID: PREFIX-yyMMdd-XXXX */
function newId_(prefix) {
  var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
  var rnd = Utilities.getUuid().replace(/-/g, '').slice(0, 5).toUpperCase();
  return prefix + '-' + stamp + '-' + rnd;
}

function sha256Hex_(s) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return d.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function decimals_() {
  var d = parseInt(getSetting_('Currency Decimals', '2'), 10);
  return isFinite(d) && d >= 0 && d <= 4 ? d : 2;
}
function money_(n) {
  var d = decimals_(), parts = round_(num_(n), d).toFixed(d).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');      // 1,234,567
  return (getSetting_('Currency', '') + ' ' + parts.join('.')).trim();
}

function escHtml_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  }).replace(/[^\x00-\x7F]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
}

function yes_(v) { return /^(y|yes|true|1|ja)$/i.test(String(v).trim()); }

// ---- texts and languages (Texts tab: one column per language) ---------------------------
var TEXTS_CACHE_ = null;
/** {language: {key: text}} from the Texts tab, every column after "Used In" (office-added languages included). */
function textTable_() {
  if (TEXTS_CACHE_) return TEXTS_CACHE_;
  var out = {};
  try {
    var sh = sheet_(TABS.TEXTS), n = sh.getLastRow() - 1, w = sh.getLastColumn();
    if (n > 0 && w > 2) {
      var vals = sh.getRange(1, 1, n + 1, w).getValues(), head = vals[0];
      for (var c = 2; c < w; c++) {
        var lang = String(head[c] || '').trim();
        if (!lang) continue;
        var m = out[lang] = {};
        for (var r = 1; r <= n; r++) {
          var k = String(vals[r][0]).trim(), t = vals[r][c];
          if (k && t !== '' && t !== null && t !== undefined) m[k] = String(t);
        }
      }
    }
  } catch (e) { /* tab not set up yet: built-in texts */ }
  TEXTS_CACHE_ = out;
  return out;
}
var REQUEST_LANG_ = '';   // language of the member a phone request is for (set by the API)
/** A person's own language when given, else the phone user's, else the cooperative's (Settings > Language). */
function langOf_(personLang) {
  var l = String(personLang || '').trim() || REQUEST_LANG_ || String(getSetting_('Language', 'English')).trim();
  return l || 'English';
}
/** The cooperative's own language: for what is written into the Sheet. */
function officeLang_() { return String(getSetting_('Language', 'English')).trim() || 'English'; }
/** Text for a key in a language, {placeholders} filled: Texts tab, then built-in translation, then English. */
function tr_(key, vars, lang) {
  lang = langOf_(lang);
  var tab = textTable_(), t;
  if (tab[lang] && tab[lang][key] !== undefined) t = tab[lang][key];
  else if (typeof TEXT_TRANSLATIONS !== 'undefined' && TEXT_TRANSLATIONS[lang] && TEXT_TRANSLATIONS[lang][key] !== undefined) t = TEXT_TRANSLATIONS[lang][key];
  else if (tab.English && tab.English[key] !== undefined) t = tab.English[key];
  else t = (typeof DEFAULT_APP_TEXTS !== 'undefined' && DEFAULT_APP_TEXTS[key]) || key;
  return String(t).replace(/\{(\w+)\}/g, function (m, k) {
    return vars && vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m;
  });
}
/** Error with a translated message. */
function trErr_(key, vars, lang) { return new Error(tr_(key, vars, lang)); }
/** Every phone text in one language (sent to phones; the phone falls back to its own English copy). */
function phoneTexts_(lang) {
  var out = {};
  Object.keys(DEFAULT_APP_TEXTS).forEach(function (k) {
    if (TEXT_AREA_OF_(k) !== 'Phone') return;
    var t = tr_(k, null, lang);
    if (t !== DEFAULT_APP_TEXTS[k]) out[k] = t;
  });
  return out;
}
/** Where a text is used, from its key prefix. */
function TEXT_AREA_OF_(k) {
  if (/^menu_/.test(k)) return 'Menu';
  if (/^(off|dash)_/.test(k)) return 'Office';
  if (/^pdf_/.test(k)) return 'PDF';
  if (/^mail_/.test(k)) return 'Email';
  return 'Phone';
}
/** Items of a | list setting, e.g. Payment Methods. */
function listSetting_(key, fallback) {
  return String(getSetting_(key, fallback || '')).split('|').map(function (x) { return x.trim(); }).filter(String);
}

function isKgUnit_(u) { return /^(kg|kgs|kilo|kilos|kilogram|kilograms|kilogramme|kilogrammes)$/i.test(String(u || '').trim()); }
