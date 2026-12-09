// =====================================================================================
// HELPERS
// =====================================================================================

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sh_(name) { return ss_().getSheetByName(name); }
function props_() { return PropertiesService.getDocumentProperties(); }
function nowText_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'GMT', 'yyyy-MM-dd HH:mm'); }
function thisYear_() { return new Date().getFullYear(); }

function indById_(id) {
  if (!indById_.map) { indById_.map = {}; INDICATORS.forEach(function (i) { indById_.map[i.id] = i; }); }
  return indById_.map[id];
}
function bizById_(id) { for (var i = 0; i < BUSINESSES.length; i++) if (BUSINESSES[i].id === id) return BUSINESSES[i]; return null; }
function bizByName_(name) { for (var i = 0; i < BUSINESSES.length; i++) if (BUSINESSES[i].name === name) return BUSINESSES[i]; return null; }
function pillarById_(id) { for (var i = 0; i < PILLARS.length; i++) if (PILLARS[i].id === id) return PILLARS[i]; return null; }
function scoredIndicators_() { return INDICATORS.filter(function (i) { return i.dir !== 0; }); }

/** Countries as objects. Reads the Country_Reference tab if it exists (so user edits count). */
function countries_() {
  var base = COUNTRIES.map(function (c) {
    return { iso: c[0], name: c[1], ct: c[2], region: c[3], landlocked: c[4], blocs: c[5], currency: c[6],
      ipa: c[7], regulator: c[8], sHdi: c[9], sPop: c[10] };
  });
  var sh = sh_(T.REF);
  if (!sh || sh.getLastRow() < L.CONTENT + 1) return base;
  var vals = sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 9).getValues();
  var byIso = {};
  vals.forEach(function (r) { if (r[0]) byIso[String(r[0]).trim()] = r; });
  base.forEach(function (c) {
    var r = byIso[c.iso];
    if (!r) return;
    if (r[1]) c.name = String(r[1]);
    if (r[2]) c.region = String(r[2]);
    var ll = String(r[3]).toLowerCase();
    if (ll === 'yes' || ll === '1') c.landlocked = 1; else if (ll === 'no' || ll === '0') c.landlocked = 0;
    if (r[4]) c.blocs = String(r[4]);
    if (r[5]) c.currency = String(r[5]);
    if (r[6]) c.ipa = String(r[6]);
    if (r[7]) c.regulator = String(r[7]);
  });
  return base;
}
function countryByName_(list, name) { for (var i = 0; i < list.length; i++) if (list[i].name === name) return list[i]; return null; }
function countryByIso_(list, iso) { for (var i = 0; i < list.length; i++) if (list[i].iso === iso) return list[i]; return null; }

// ---------- Settings ----------
function readSettings_() {
  var out = {}, problems = [];
  SETTINGS_DEFAULTS.forEach(function (s) { out[s[0]] = s[1]; });
  var sh = sh_(T.SETTINGS);
  if (sh && sh.getLastRow() > L.CONTENT) {
    var vals = sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 2).getValues();
    vals.forEach(function (r) {
      var k = String(r[0]).trim();
      if (!(k in out)) return;
      var def = out[k];
      if (typeof def === 'number') {
        var n = Number(r[1]);
        if (r[1] === '' || isNaN(n) || (n < 0 && k !== 'CONFLICT_LINE')) problems.push('Setting ' + k + ' is not a valid number ("' + r[1] + '"); the default ' + def + ' is used.');
        else out[k] = n;
      } else out[k] = String(r[1]).trim();
    });
  }
  out.START_YEAR = Math.max(1990, Math.min(thisYear_() - 5, Math.round(out.START_YEAR)));
  out.COMTRADE_YEARS = Math.max(1, Math.min(8, Math.round(out.COMTRADE_YEARS)));
  if (!benchByName_(out.TARGET_REGION)) {
    problems.push('Setting TARGET_REGION "' + out.TARGET_REGION + '" is not one of the regions in the list; South Asia is used.');
    out.TARGET_REGION = BENCH_REGIONS[0].name;
  }
  out._problems = problems;
  return out;
}
function writeSetting_(key, value) {
  var sh = sh_(T.SETTINGS);
  if (!sh) return;
  var last = sh.getLastRow();
  if (last <= L.CONTENT) return;
  var keys = sh.getRange(L.CONTENT + 1, 1, last - L.CONTENT, 1).getValues();
  for (var i = 0; i < keys.length; i++) if (keys[i][0] === key) { sh.getRange(L.CONTENT + 1 + i, 2).setValue(value); return; }
}

// ---------- Log ----------
function log_(job, msg) {
  var sh = sh_(T.LOG);
  if (!sh) return;
  sh.insertRowsAfter(L.CONTENT, 1);
  sh.getRange(L.CONTENT + 1, 1, 1, 3).setValues([[nowText_(), job, String(msg).slice(0, 1000)]]);
  var max = 400;
  if (sh.getLastRow() > L.CONTENT + max) sh.deleteRows(L.CONTENT + max + 1, sh.getLastRow() - L.CONTENT - max);
}
function toast_(msg, title, secs) { try { ss_().toast(msg, title || APP.menu, secs || 6); } catch (e) { /* no UI */ } }
function alert_(msg) {
  try { SpreadsheetApp.getUi().alert(APP.name, msg, SpreadsheetApp.getUi().ButtonSet.OK); }
  catch (e) { toast_(msg); }
}
function confirm_(msg) {
  try {
    var ui = SpreadsheetApp.getUi();
    return ui.alert(APP.name, msg, ui.ButtonSet.YES_NO) === ui.Button.YES;
  } catch (e) { return true; }
}

// ---------- Numbers ----------
function isNum_(v) { return typeof v === 'number' && isFinite(v); }
function toNum_(v) {
  if (isNum_(v)) return v;
  if (v === '' || v === null || v === undefined) return null;
  var n = Number(String(v).replace(/,/g, ''));
  return isFinite(n) ? n : null;
}
function round_(v, d) { if (!isNum_(v)) return v; var f = Math.pow(10, d); return Math.round(v * f) / f; }
function median_(arr) {
  var a = arr.filter(isNum_).slice().sort(function (x, y) { return x - y; });
  if (!a.length) return null;
  var m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
/** p-th percentile (0-100) with straight-line interpolation, like PERCENTILE.INC in Sheets. */
function percentile_(arr, p) {
  var a = arr.filter(isNum_).slice().sort(function (x, y) { return x - y; });
  if (!a.length) return null;
  var pos = (a.length - 1) * p / 100, lo = Math.floor(pos), hi = Math.ceil(pos);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}
// ---------- Target regions ----------
function benchByName_(name) {
  for (var i = 0; i < BENCH_REGIONS.length; i++) if (BENCH_REGIONS[i].name === name || BENCH_REGIONS[i].id === name) return BENCH_REGIONS[i];
  return null;
}
/** True for a real country code (not a group such as WLD, SSF or OWID_AFR). */
function isCountryCode_(code) { return /^[A-Z]{3}$/.test(String(code)) && GROUP_CODES.indexOf(String(code)) < 0; }
/** Medians of the latest values per region. latest = {iso: {v: value, y: year}}. */
function regionMedians_(latest) {
  var out = { vals: {}, n: {}, years: [] };
  BENCH_REGIONS.forEach(function (reg) {
    var set = reg.isos === '*' ? null : reg.isos.split(' ');
    var list = [];
    Object.keys(latest).forEach(function (iso) {
      if (!isCountryCode_(iso)) return;
      if (set && set.indexOf(iso) < 0) return;
      list.push(latest[iso].v);
      if (out.years.indexOf(latest[iso].y) < 0) out.years.push(latest[iso].y);
    });
    out.vals[reg.id] = list.length ? median_(list) : null;
    out.n[reg.id] = list.length;
  });
  out.years.sort(function (a, b) { return a - b; });
  return out;
}
/** The playbook entry of an indicator (how its gap is closed), or null when it has no target. */
function playbook_(id) { return GAP_PLAYBOOK[id] || null; }

function mean_(arr) { var a = arr.filter(isNum_); if (!a.length) return null; return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }

var NUMBER_FORMATS = { text: '@', int: '#,##0', dec1: '#,##0.0', dec2: '#,##0.00', dec3: '0.000', pct: '0.0"%"', usd: '$#,##0', usd2: '$#,##0.00', score: '0' };

/** Human-readable value with unit, used in sentences. */
function fmtVal_(v, ind) {
  if (!isNum_(v)) return 'no data';
  var f = ind ? ind.fmt : 'dec1';
  var s;
  if (f === 'int' || f === 'usd') {
    var a = Math.abs(v);
    if (a >= 1e9) s = round_(v / 1e9, 1) + ' billion';
    else if (a >= 1e6) s = round_(v / 1e6, 1) + ' million';
    else s = Math.round(v).toLocaleString('en-US');
    if (f === 'usd') s = '$' + s;
  } else if (f === 'usd2') s = '$' + round_(v, 2).toFixed(2);
  else if (f === 'dec3') s = round_(v, 3).toFixed(3);
  else if (f === 'dec2') s = round_(v, 2).toFixed(2);
  else s = round_(v, 1).toFixed(1);
  return s;
}
function fmtWithUnit_(v, ind) {
  if (!isNum_(v)) return 'no data';
  var u = ind.unit;
  if (ind.fmt === 'usd' || ind.fmt === 'usd2') return fmtVal_(v, ind) + (u.indexOf('per person') >= 0 ? ' per person' : '');
  if (u.indexOf('%') === 0) return fmtVal_(v, ind) + '%' + u.slice(1);
  return fmtVal_(v, ind) + ' ' + u;
}
function scoreBand_(s) { if (!isNum_(s)) return 'grey'; return s >= 67 ? 'green' : (s >= 34 ? 'amber' : 'red'); }
function scoreWord_(s) { if (!isNum_(s)) return 'no data'; return s >= 67 ? 'strong' : (s >= 34 ? 'medium' : 'weak'); }

// ---------- Seeded random numbers for SAMPLE data ----------
function seed_(str) {
  var h = 2166136261;
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng_(str) {
  var a = seed_(str);
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function colLetter_(c) { var s = ''; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }
function a1_(r, c) { return colLetter_(c) + r; }

/** Make sure a sheet has at least rows x cols. With trim = true, extra empty columns are removed
 *  (empty cells count toward Google's 10 million cell limit). Never trims columns that hold data. */
function ensureSize_(sh, rows, cols, trim) {
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
  var keep = Math.max(cols + 2, sh.getLastColumn());
  if (trim && sh.getMaxColumns() > keep) sh.deleteColumns(keep + 1, sh.getMaxColumns() - keep);
}

// =====================================================================================
// CANVAS: collects everything a page shows, then writes it in a few fast calls
// =====================================================================================
function Canvas_(sheet, startRow, width) {
  this.sh = sheet; this.start = startRow; this.row = startRow; this.width = width || L.WIDTH;
  this.rows = []; this.styles = {}; this.merges = []; this.formats = {}; this.heights = [];
}
Canvas_.prototype.line = function (values, style) {
  var arr = [];
  for (var i = 0; i < this.width; i++) {
    var v = values && i < values.length ? values[i] : '';
    if (v === null || v === undefined || (typeof v === 'number' && !isFinite(v))) v = '';
    arr.push(v);
  }
  var r = this.row++;
  this.rows.push(arr);
  if (style) this.style(style, r, 1, 1, this.width);
  return r;
};
/** One line of text across the whole page width (merged, wrapped). */
Canvas_.prototype.text = function (text, style, chars) {
  var r = this.line([text], style);
  this.merges.push([r, 1, 1, this.width]);
  this.style('wrap', r, 1, 1, 1);
  var perLine = chars || 150;
  var lines = Math.max(1, Math.ceil(String(text).length / perLine) + (String(text).split('\n').length - 1));
  if (lines > 1) this.heights.push([r, Math.min(400, 21 * lines)]);
  return r;
};
Canvas_.prototype.blank = function () { return this.line([]); };
Canvas_.prototype.style = function (kind, r, c, nr, nc) {
  (this.styles[kind] = this.styles[kind] || []).push(a1_(r, c) + ':' + a1_(r + (nr || 1) - 1, c + (nc || 1) - 1));
};
Canvas_.prototype.fmt = function (fmt, r, c, nr, nc) {
  var f = NUMBER_FORMATS[fmt] || fmt;
  (this.formats[f] = this.formats[f] || []).push(a1_(r, c) + ':' + a1_(r + (nr || 1) - 1, c + (nc || 1) - 1));
};
Canvas_.prototype.merge = function (r, c, nr, nc) { this.merges.push([r, c, nr, nc]); };
Canvas_.prototype.height = function (r, h) { this.heights.push([r, h]); };
/** Clears the old page area, then writes values, merges, styles and number formats. */
Canvas_.prototype.flush = function (clearToCol) {
  var sh = this.sh;
  var maxR = sh.getMaxRows();
  var need = this.row + 5;
  if (maxR < need) { sh.insertRowsAfter(maxR, need - maxR); maxR = need; }
  var cw = clearToCol || this.width;
  var area = sh.getRange(this.start, 1, maxR - this.start + 1, cw);
  area.breakApart();
  area.clear();
  sh.setRowHeights(this.start, maxR - this.start + 1, 21);
  var self = this;
  // number formats first, so text such as years ("2000") stays text where the format is '@'
  Object.keys(this.formats).forEach(function (f) { sh.getRangeList(self.formats[f]).setNumberFormat(f); });
  if (this.rows.length) sh.getRange(this.start, 1, this.rows.length, this.width).setValues(this.rows);
  mergeBatched_(sh, this.merges);
  applyStyles_(sh, this.styles);
  heightsBatched_(sh, this.heights);
};

/** Merges cells with as few calls as possible: one-row merges with the same columns on consecutive rows
 *  become a single mergeAcross() call. (Each Google call costs about 50-100 ms; a page can have hundreds.) */
function mergeBatched_(sh, merges) {
  var single = {}, multi = [];
  merges.forEach(function (m) {
    if (m[2] === 1) (single[m[1] + ',' + m[3]] = single[m[1] + ',' + m[3]] || []).push(m[0]);
    else multi.push(m);
  });
  Object.keys(single).forEach(function (k) {
    var c = Number(k.split(',')[0]), nc = Number(k.split(',')[1]);
    if (nc < 2) return;
    var rows = single[k].sort(function (a, b) { return a - b; }).filter(function (r, i, a) { return i === 0 || r !== a[i - 1]; });
    runs_(rows).forEach(function (run) {
      var rg = sh.getRange(run[0], c, run[1], nc);
      if (run[1] > 1) rg.mergeAcross(); else rg.merge();
    });
  });
  multi.forEach(function (m) { sh.getRange(m[0], m[1], m[2], m[3]).merge(); });
}

/** Sets row heights with one call per run of consecutive rows that share a height. */
function heightsBatched_(sh, heights) {
  var byRow = {};
  heights.forEach(function (h) { byRow[h[0]] = h[1]; });
  var rows = Object.keys(byRow).map(Number).sort(function (a, b) { return a - b; });
  var i = 0;
  while (i < rows.length) {
    var j = i;
    while (j + 1 < rows.length && rows[j + 1] === rows[j] + 1 && byRow[rows[j + 1]] === byRow[rows[i]]) j++;
    if (j > i) sh.setRowHeights(rows[i], j - i + 1, byRow[rows[i]]); else sh.setRowHeight(rows[i], byRow[rows[i]]);
    i = j + 1;
  }
}

/** [[firstRow, count], ...] for runs of consecutive numbers in a sorted list. */
function runs_(rows) {
  var out = [];
  rows.forEach(function (r) {
    var last = out[out.length - 1];
    if (last && last[0] + last[1] === r) last[1]++; else out.push([r, 1]);
  });
  return out;
}

/** Style names used on every page. */
function applyStyles_(sh, styles) {
  Object.keys(styles).forEach(function (kind) {
    var rl = sh.getRangeList(styles[kind]);
    switch (kind) {
      case 'h1': rl.setFontSize(18).setFontWeight('bold').setFontColor(COLORS.title); break;
      case 'h2': rl.setFontSize(13).setFontWeight('bold').setFontColor(COLORS.title).setBackground(COLORS.sub); break;
      case 'head': rl.setFontWeight('bold').setFontColor(COLORS.headText).setBackground(COLORS.head).setWrap(true).setVerticalAlignment('middle'); break;
      case 'box': rl.setBackground(COLORS.box).setFontColor(COLORS.boxText).setWrap(true).setVerticalAlignment('top'); break;
      case 'note': rl.setFontStyle('italic').setFontColor('#666666'); break;
      case 'bold': rl.setFontWeight('bold'); break;
      case 'wrap': rl.setWrap(true).setVerticalAlignment('top'); break;
      case 'green': rl.setBackground(COLORS.green); break;
      case 'amber': rl.setBackground(COLORS.amber); break;
      case 'red': rl.setBackground(COLORS.red); break;
      case 'grey': rl.setBackground(COLORS.grey); break;
      case 'input': rl.setBackground(COLORS.input).setFontWeight('bold'); break;
      case 'center': rl.setHorizontalAlignment('center'); break;
      case 'redtext': rl.setFontColor(COLORS.warn).setFontWeight('bold'); break;
      case 'greentext': rl.setFontColor(COLORS.now).setFontWeight('bold'); break;
      case 'hidden': rl.setFontColor('#ffffff'); break;
      case 'big': rl.setFontSize(12).setFontWeight('bold'); break;
    }
  });
}
