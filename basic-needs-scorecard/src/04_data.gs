// =====================================================================================
// DATA TAB: one block of 54 rows per indicator, one column per year
// =====================================================================================
var DATA_FIXED_COLS = 7; // ISO3, Country, Indicator ID, Indicator, Source, Latest value, Latest year

function dataYears_() { var s = readSettings_(); var out = []; for (var y = s.START_YEAR; y <= thisYear_(); y++) out.push(y); return out; }

/** Makes sure the Data tab has the header, every year column and one block per indicator. Never deletes data.
 *  Returns the years and indicator blocks it had to add. */
function ensureDataLayout_() {
  var sh = sh_(T.DATA);
  var head = L.CONTENT;
  var years = dataYears_();
  var lastCol = Math.max(sh.getLastColumn(), DATA_FIXED_COLS);
  var header = sh.getLastRow() >= head ? sh.getRange(head, 1, 1, lastCol).getValues()[0] : [];
  if (header[0] !== 'ISO3') {
    header = ['ISO3', 'Country', 'Indicator ID', 'Indicator', 'Source', 'Latest value', 'Latest year'];
  }
  var have = {};
  header.slice(DATA_FIXED_COLS).forEach(function (y) { if (y !== '') have[Number(y)] = true; });
  header = header.slice(0, DATA_FIXED_COLS).concat(header.slice(DATA_FIXED_COLS).filter(function (y) { return y !== ''; }));
  var newYears = [];
  years.forEach(function (y) { if (!have[y]) { header.push(y); newYears.push(y); } });
  ensureSize_(sh, Math.max(sh.getMaxRows(), head + 1), header.length, true);
  sh.getRange(head, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground(COLORS.head).setFontColor(COLORS.headText);
  sh.setFrozenRows(head);

  // Blocks
  var n = sh.getLastRow() - head;
  var ids = n > 0 ? sh.getRange(head + 1, 3, n, 1).getValues().map(function (r) { return r[0]; }) : [];
  var present = {};
  ids.forEach(function (id) { present[id] = true; });
  var add = [];
  INDICATORS.forEach(function (ind) {
    if (present[ind.id]) return;
    COUNTRIES.forEach(function (c) {
      var row = [c[0], c[1], ind.id, ind.name, ind.src];
      while (row.length < header.length) row.push('');
      add.push(row);
    });
  });
  if (add.length) {
    var start = head + 1 + n;
    if (sh.getMaxRows() < start + add.length) sh.insertRowsAfter(sh.getMaxRows(), start + add.length - sh.getMaxRows());
    sh.getRange(start, 1, add.length, header.length).setValues(add);
  }
  return { years: newYears, blocks: add.length / COUNTRIES.length };
}

/** First step of every download: adds a column for a new calendar year (and blocks for new indicators)
 *  so new data is never skipped, then redraws the charts so they include the new year. */
function prepareDownload_() {
  var had = sh_(T.DATA).getLastRow() > L.CONTENT;
  var added = ensureDataLayout_();
  ensureTargetsLayout_();
  ensureExtraLayout_();
  if (added.years.length && had) {
    buildCharts_();
    log_('download', 'Added year column(s) ' + added.years.join(', ') + ' to the Data tab.');
  }
  if (added.blocks) log_('download', 'Added ' + added.blocks + ' new indicator block(s) to the Data tab.');
}

/** Reads the whole Data tab into memory. */
function readData_() {
  var sh = sh_(T.DATA), head = L.CONTENT;
  var lastCol = sh.getLastColumn(), n = sh.getLastRow() - head;
  var header = sh.getRange(head, 1, 1, lastCol).getValues()[0];
  var rows = n > 0 ? sh.getRange(head + 1, 1, n, lastCol).getValues() : [];
  var yearCol = {}, years = [];
  for (var c = DATA_FIXED_COLS; c < header.length; c++) if (header[c] !== '') { yearCol[Number(header[c])] = c; years.push(Number(header[c])); }
  years.sort(function (a, b) { return a - b; });
  var index = {};
  rows.forEach(function (r, i) { var id = r[2]; if (!index[id]) index[id] = {}; index[id][r[0]] = i; });
  return { sh: sh, header: header, rows: rows, yearCol: yearCol, years: years, index: index, width: lastCol };
}

/** Series for one indicator and one country: {year: number}. */
function series_(D, id, iso) {
  var out = {};
  var i = D.index[id] && D.index[id][iso];
  if (i === undefined) return out;
  var r = D.rows[i];
  D.years.forEach(function (y) { var v = toNum_(r[D.yearCol[y]]); if (v !== null) out[y] = v; });
  return out;
}

/** Writes whole series for one indicator: byIso[iso] = {year: value}. Missing values are left empty. */
function writeIndicator_(id, byIso) {
  var D = readData_();
  writeIndicatorInto_(D, id, byIso);
  flushIndicator_(D, id);
}
function writeIndicatorInto_(D, id, byIso) {
  var idx = D.index[id];
  if (!idx) throw new Error('Indicator ' + id + ' has no block on the Data tab. Run "Update workbook".');
  Object.keys(idx).forEach(function (iso) {
    var r = D.rows[idx[iso]];
    var s = byIso[iso] || {};
    D.years.forEach(function (y) { var v = s[y]; r[D.yearCol[y]] = isNum_(v) ? v : ''; });
  });
}
function flushIndicator_(D, id) {
  var idx = D.index[id];
  var rowsIdx = Object.keys(idx).map(function (k) { return idx[k]; }).sort(function (a, b) { return a - b; });
  var first = rowsIdx[0], last = rowsIdx[rowsIdx.length - 1];
  var block = D.rows.slice(first, last + 1);
  D.sh.getRange(L.CONTENT + 1 + first, 1, block.length, D.width).setValues(block);
}

// ---------- Indicator status (SAMPLE / REAL / FAILED) ----------
// One document property per indicator (ST_<id>): a single property may hold only about 9 KB.
function getStatus_() {
  var all = props_().getProperties(), out = {};
  Object.keys(all).forEach(function (k) { if (k.indexOf('ST_') === 0) { try { out[k.slice(3)] = JSON.parse(all[k]); } catch (e) { /* ignore */ } } });
  return out;
}
function setStatus_(map) {
  var p = props_(), all = p.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('ST_') === 0 && !(k.slice(3) in map)) p.deleteProperty(k); });
  Object.keys(map).forEach(function (id) { p.setProperty('ST_' + id, JSON.stringify(map[id])); });
}
function markStatus_(id, status, msg) {
  props_().setProperty('ST_' + id, JSON.stringify({ s: status, when: nowText_(), msg: String(msg || '').slice(0, 300) }));
}
/** Records a problem in the running job, keeping the saved job small. */
function jobError_(job, msg) {
  if (!job) return;
  job.errorCount = (job.errorCount || 0) + 1;
  if (job.errors.length < 25) job.errors.push(String(msg).slice(0, 160));
}
/** 'SAMPLE' if any indicator still has sample data, otherwise 'REAL'. */
function dataMode_() {
  var m = getStatus_(), sample = 0, real = 0;
  INDICATORS.forEach(function (i) {
    if (i.src === 'CALC' || i.src === 'REF') return;
    var st = m[i.id] ? m[i.id].s : 'SAMPLE';
    if (st === 'SAMPLE') sample++; else if (st === 'REAL') real++;
  });
  return sample > 0 ? 'SAMPLE' : 'REAL';
}

// =====================================================================================
// SAMPLE DATA: invented but realistic numbers so the whole workbook can be tried at once
// =====================================================================================
function writeSampleData_() {
  ensureDataLayout_();
  var D = readData_();
  var lastYear = thisYear_() - 2;
  var status = {};
  INDICATORS.forEach(function (ind) {
    if (ind.src === 'CALC' || ind.src === 'REF') return;
    var byIso = {};
    COUNTRIES.forEach(function (c) {
      var iso = c[0], hdi = c[9], pop = c[10] * 1e6;
      var h = Math.max(0, Math.min(1, (hdi - 0.38) / 0.42));
      var rnd = rng_(iso + '|' + ind.id);
      var sparse = ['BFED', 'LPI', 'SMDW', 'POV', 'LEND', 'ELOSS', 'WAST'].indexOf(ind.id) >= 0 ? 0.25 : 0.04;
      if (ind.id !== 'POP' && ind.id !== 'HDI' && rnd() < sparse) return; // no data for this country
      var s = {};
      for (var y = D.years[0]; y <= lastYear; y++) {
        var dy = y - lastYear, v;
        if (ind.id === 'POP') v = pop * Math.pow(1.025, dy);
        else if (ind.id === 'HDI') v = Math.max(0.25, hdi + 0.004 * dy + (rnd() - 0.5) * 0.004);
        else if (ind.id === 'FX') {
          var base = Math.pow(10, 0.5 + seed_(iso) % 300 / 100);
          var dep = (1 - h) * 0.12 * ((seed_(iso + 'fx') % 100) / 100);
          v = base * Math.pow(1 + dep, dy);
        } else if (ind.s) {
          var lo = ind.s[0], hi = ind.s[1], nz = ind.s[2], tr = ind.s[3];
          if (!s._base) {
            var latest = lo + (hi - lo) * h;
            var spread = Math.abs(hi - lo) || Math.abs(lo) || 1;
            s._base = latest + (rnd() * 2 - 1) * nz * spread;
            if (ind.src === 'CT' || ind.perPop) s._base = Math.max(0.01, lo + (hi - lo) * h) * (1 + (rnd() * 2 - 1) * Math.min(0.9, nz)) * pop;
          }
          v = s._base * (1 + tr * dy) + (ind.unit.indexOf('-2.5') >= 0 ? (rnd() - 0.5) * 0.15 : s._base * (rnd() - 0.5) * 0.03);
        } else continue;
        if (ind.unit.indexOf('%') === 0 && ind.id !== 'URBG' && ind.id !== 'GDPG') v = Math.max(0.1, Math.min(100, v));
        if (ind.fmt === 'int' || ind.fmt === 'usd') v = Math.max(0, v);
        s[y] = round_(v, ind.fmt === 'dec3' ? 3 : 2);
      }
      delete s._base;
      byIso[iso] = s;
    });
    writeIndicatorInto_(D, ind.id, byIso);
    status[ind.id] = { s: 'SAMPLE', when: nowText_(), msg: 'Invented practice numbers' };
  });
  D.sh.getRange(L.CONTENT + 1, 1, D.rows.length, D.width).setValues(D.rows);
  writeSampleTargets_(D);
  writeSampleGrowth_();
  writeSampleLadder_();
  writeSampleCars_();
  writeSampleSkills_();
  writeSampleEcon_();
  setStatus_(status);
  writeSetting_('LAST_DOWNLOAD', '');
  props_().deleteProperty('LAST_DOWNLOAD_TEXT');
  log_('build', 'SAMPLE data created for ' + Object.keys(status).length + ' indicators.');
}

// =====================================================================================
// TARGETS TAB: the median of other world regions for each indicator (latest value of each country)
// =====================================================================================
var TARGET_FIXED_COLS = 4;
function targetHeader_() {
  return ['Indicator ID', 'Indicator', 'Unit', 'Better for people when'].concat(BENCH_REGIONS.map(function (r) { return r.name; }))
    .concat(['Countries counted (same order)', 'Years used', 'Data', 'Note']);
}
function benchIndicators_() { return INDICATORS.filter(function (i) { return i.src === 'WB' || i.src === 'WGI' || i.src === 'OWID'; }); }
function betterWhen_(id) { var p = playbook_(id); return !p ? 'no target' : (p.good > 0 ? 'higher' : 'lower'); }
function emptyTarget_() { return { vals: {}, n: {}, years: '', data: '', note: '' }; }

function targetRow_(ind, t) {
  t = t || emptyTarget_();
  return [ind.id, ind.name, ind.unit, betterWhen_(ind.id)]
    .concat(BENCH_REGIONS.map(function (r) { return isNum_(t.vals[r.id]) ? round_(t.vals[r.id], 4) : ''; }))
    .concat([BENCH_REGIONS.map(function (r) { return isNum_(t.n[r.id]) ? t.n[r.id] : 0; }).join(' / '), String(t.years || ''), t.data || '', t.note || '']);
}

/** Reads the Targets tab: byId[id] = {vals: {region id: median}, n: {region id: countries}, years, data, note}. */
function readTargets_() {
  var out = { byId: {} };
  var sh = sh_(T.TARGETS);
  if (!sh || sh.getLastRow() <= L.CONTENT) return out;
  var vals = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, sh.getLastColumn()).getValues();
  var col = {};
  vals[0].forEach(function (h, i) { col[h] = i; });
  if (!('Indicator ID' in col)) return out;
  var nCol = col['Countries counted (same order)'];
  vals.slice(1).forEach(function (r) {
    if (!r[0]) return;
    var t = emptyTarget_();
    var ns = nCol === undefined ? [] : String(r[nCol]).split('/');
    BENCH_REGIONS.forEach(function (reg, k) {
      if (reg.name in col) t.vals[reg.id] = toNum_(r[col[reg.name]]);
      t.n[reg.id] = toNum_(String(ns[k] || '').trim()) || 0;
    });
    t.years = r[col['Years used']] || ''; t.data = r[col.Data] || ''; t.note = r[col.Note] || '';
    out.byId[r[0]] = t;
  });
  return out;
}

/** Writes the whole Targets tab, replacing the rows given in updates (byId) and keeping the others. */
function writeTargets_(updates) {
  var sh = sh_(T.TARGETS);
  if (!sh) return;
  var old = readTargets_().byId;
  Object.keys(updates || {}).forEach(function (id) { old[id] = updates[id]; });
  writeTable_(sh, targetHeader_(), benchIndicators_().map(function (ind) { return targetRow_(ind, old[ind.id]); }));
}
/** Header and one row per indicator; keeps the numbers already there (adds rows for new indicators). */
function ensureTargetsLayout_() {
  var sh = sh_(T.TARGETS);
  if (!sh) return;
  writeTargets_({});
  sh.setColumnWidth(2, 260); sh.setColumnWidth(TARGET_FIXED_COLS + BENCH_REGIONS.length + 4, 300);
}

/** Region medians from each country's newest value (not older than MAX_DATA_AGE). byIso = {iso: {year: value}}. */
function targetFromSeries_(byIso, minYear) {
  var latest = {};
  Object.keys(byIso).forEach(function (iso) {
    var s = byIso[iso], best = null;
    Object.keys(s).forEach(function (y) { y = Number(y); if (y >= minYear && isNum_(s[y]) && (best === null || y > best)) best = y; });
    if (best !== null) latest[iso] = { v: s[best], y: best };
  });
  var m = regionMedians_(latest);
  var t = emptyTarget_();
  t.vals = m.vals; t.n = m.n;
  t.years = m.years.length ? (m.years[0] === m.years[m.years.length - 1] ? String(m.years[0]) : m.years[0] + '-' + m.years[m.years.length - 1]) : '';
  t.data = m.n.WORLD > 0 ? 'REAL' : 'FAILED';
  t.note = m.n.WORLD > 0 ? '' : 'No values for countries outside Africa';
  return t;
}
/** When the region figures could not be downloaded: keep older real ones, otherwise leave the row empty. */
function targetFailed_(old, msg) {
  if (old && old.data === 'REAL') { old.note = 'Refresh failed, older figures kept: ' + String(msg).slice(0, 120); return old; }
  var t = emptyTarget_();
  t.data = 'FAILED'; t.note = String(msg).slice(0, 150);
  return t;
}

/** SAMPLE targets: invented from the spread of the (sample) African values, so the pages can be tried. */
var SAMPLE_TARGET_PCT = { SASIA: 60, EASIA: 80, LATAM: 80, EU27: 95, NAMER: 97, LMIC: 65, WORLD: 75 };
var SAMPLE_TARGET_N = { SASIA: 8, EASIA: 16, LATAM: 33, EU27: 27, NAMER: 2, LMIC: 23, WORLD: 190 };
function writeSampleTargets_(D) {
  var up = {};
  benchIndicators_().forEach(function (ind) {
    var vals = [];
    var idx = D.index[ind.id] || {};
    Object.keys(idx).forEach(function (iso) {
      var r = D.rows[idx[iso]];
      for (var k = D.years.length - 1; k >= 0; k--) { var v = toNum_(r[D.yearCol[D.years[k]]]); if (v !== null) { vals.push(v); break; } }
    });
    var t = emptyTarget_();
    var p = playbook_(ind.id);
    if (vals.length >= 5) {
      BENCH_REGIONS.forEach(function (reg) {
        var pct = SAMPLE_TARGET_PCT[reg.id];
        t.vals[reg.id] = round_(percentile_(vals, p && p.good < 0 ? 100 - pct : pct), 3);
        t.n[reg.id] = SAMPLE_TARGET_N[reg.id];
      });
    }
    t.years = String(thisYear_() - 2); t.data = 'SAMPLE'; t.note = 'Invented practice numbers';
    up[ind.id] = t;
  });
  writeTargets_(up);
}

// =====================================================================================
// REAL DATA DOWNLOAD
// =====================================================================================
function downloadSteps_() {
  var s = readSettings_();
  var steps = [{ fn: 'stepPrepareDownload' }];
  var wb = INDICATORS.filter(function (i) { return i.src === 'WB' || i.src === 'WGI'; }).map(function (i) { return i.id; });
  // 3 indicators per step: each asks for the African countries and for every country in the world (targets)
  for (var k = 0; k < wb.length; k += 3) steps.push({ fn: 'stepWorldBank', arg: { ids: wb.slice(k, k + 3) } });
  var slugs = {};
  INDICATORS.forEach(function (i) { if (i.src === 'OWID') slugs[i.code] = true; });
  Object.keys(slugs).forEach(function (sl) { steps.push({ fn: 'stepOwid', arg: { slug: sl } }); });
  steps.push({ fn: 'stepFao' });
  steps.push({ fn: 'stepComtradeReset' });
  // the free preview returns at most 500 rows per call: 36 product codes x 9 countries fits
  var groups = s.COMTRADE_KEY ? 1 : 6;
  for (var y = thisYear_() - 1; y >= thisYear_() - s.COMTRADE_YEARS; y--) {
    for (var g = 0; g < groups; g++) steps.push({ fn: 'stepComtrade', arg: { year: y, group: g, groups: groups } });
  }
  // supplier countries: one country at a time (the free service returns at most 500 rows per call)
  for (var k2 = 0; k2 < COUNTRIES.length; k2 += SUPPLIER_BATCH) steps.push({ fn: 'stepSuppliers', arg: { isos: COUNTRIES.slice(k2, k2 + SUPPLIER_BATCH).map(function (c) { return c[0]; }) } });
  steps = steps.concat(extraSteps_());
  steps.push({ fn: 'stepFinishDownload' });
  steps = steps.concat(recalcSteps_());
  steps.push({ fn: 'stepAudit' });
  return steps;
}

/** Fetch a file (zip) with retries. Returns a Blob. */
function fetchBlob_(url) {
  var lastErr = '';
  for (var attempt = 0; attempt < 3; attempt++) {
    try {
      var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) return resp.getBlob();
      lastErr = 'HTTP ' + resp.getResponseCode();
    } catch (e) { lastErr = e.message; }
    Utilities.sleep(1500 * (attempt + 1));
  }
  throw new Error('Download failed after 3 tries: ' + lastErr);
}

/** Fetch with retries. Returns the text, or throws after 3 tries. Strips the invisible BOM some APIs add. */
function fetchText_(url, headers) {
  var lastErr = '';
  for (var attempt = 0; attempt < 3; attempt++) {
    try {
      var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: headers || {} });
      var code = resp.getResponseCode();
      var text = resp.getContentText().replace(/^﻿/, '');
      if (code === 200 && text.trim().length) return text;
      lastErr = 'HTTP ' + code + ' ' + text.slice(0, 150);
      if (code === 401 || code === 403) throw new Error('Access refused (' + code + '). If you entered a Comtrade key, check it on the Settings tab.');
    } catch (e) {
      if (/Access refused/.test(e.message)) throw e;
      lastErr = e.message;
    }
    Utilities.sleep(1500 * (attempt + 1));
  }
  throw new Error('Download failed after 3 tries: ' + lastErr);
}

function wbUrl_(ind) {
  var isos = COUNTRIES.map(function (c) { return c[0]; }).join(';');
  var y = dataYears_();
  return 'https://api.worldbank.org/v2/country/' + isos + '/indicator/' + ind.code + '?format=json&per_page=5000&date=' +
    y[0] + ':' + y[y.length - 1] + (ind.src === 'WGI' ? '&source=3' : '');
}

/** Newest value of every country in the world (one row each), for the region targets. */
function wbBenchUrl_(ind) {
  return 'https://api.worldbank.org/v2/country/all/indicator/' + ind.code + '?format=json&mrnev=1&per_page=1000' + (ind.src === 'WGI' ? '&source=3' : '');
}

function parseWorldBank_(text) {
  var j = JSON.parse(text);
  if (!Array.isArray(j) || j.length < 2 || !Array.isArray(j[1])) {
    var m = j && j[0] && j[0].message ? JSON.stringify(j[0].message).slice(0, 200) : 'unexpected answer';
    throw new Error('World Bank answer not understood: ' + m);
  }
  var byIso = {}, n = 0;
  j[1].forEach(function (r) {
    if (r.value === null || r.value === undefined) return;
    var iso = r.countryiso3code;
    (byIso[iso] = byIso[iso] || {})[Number(r.date)] = Number(r.value);
    n++;
  });
  return { byIso: byIso, n: n, pages: j[0].pages || 1 };
}

function downloadWorldBank_(ids, job) {
  var D = readData_();
  var inds = ids.map(indById_);
  var responses = [], okSeries = [];
  try {
    responses = UrlFetchApp.fetchAll(inds.map(function (ind) { return { url: wbUrl_(ind), muteHttpExceptions: true }; })
      .concat(inds.map(function (ind) { return { url: wbBenchUrl_(ind), muteHttpExceptions: true }; })));
  } catch (e) { responses = []; }
  inds.forEach(function (ind, k) {
    var parsed = null, err = '';
    try {
      var r = responses[k];
      var text = r && r.getResponseCode() === 200 ? r.getContentText().replace(/^﻿/, '') : '';
      if (!text.trim()) text = fetchText_(wbUrl_(ind));
      try { parsed = parseWorldBank_(text); }
      catch (e1) { parsed = parseWorldBank_(fetchText_(wbUrl_(ind))); }
    } catch (e) { err = e.message; }
    okSeries[k] = !!(parsed && parsed.n > 0);
    if (parsed && parsed.n > 0) {
      writeIndicatorInto_(D, ind.id, parsed.byIso);
      flushIndicator_(D, ind.id);
      markStatus_(ind.id, 'REAL', parsed.n + ' values from the World Bank');
    } else {
      failIndicator_(D, ind, err || 'The World Bank returned no values', job);
    }
  });
  // the same indicators for every country in the world -> region medians (targets)
  var old = readTargets_().byId, up = {};
  var minYear = thisYear_() - readSettings_().MAX_DATA_AGE;
  inds.forEach(function (ind, k) {
    var parsed = null, err = '';
    try {
      var r = responses[inds.length + k];
      var text = r && r.getResponseCode() === 200 ? r.getContentText().replace(/^﻿/, '') : '';
      // ask again only if the country download worked (when the World Bank is down, do not wait twice)
      if (!text.trim() && okSeries[k]) text = fetchText_(wbBenchUrl_(ind));
      if (!text.trim()) throw new Error('The World Bank did not answer');
      parsed = parseWorldBank_(text);
    } catch (e) { err = e.message; }
    up[ind.id] = parsed && parsed.n > 0 ? targetFromSeries_(parsed.byIso, minYear) : targetFailed_(old[ind.id], err || 'The World Bank returned no values');
    if (!(parsed && parsed.n > 0)) log_(job ? job.name : 'download', 'Region targets for ' + ind.name + ': ' + (err || 'no values'));
  });
  writeTargets_(up);
}

/** On failure: keep older REAL data if there is any, otherwise remove SAMPLE numbers so nothing invented stays. */
function failIndicator_(D, ind, msg, job) {
  var st = getStatus_()[ind.id];
  if (st && st.s === 'REAL') {
    markStatus_(ind.id, 'REAL', 'Refresh failed, older real data kept: ' + msg);
  } else {
    writeIndicatorInto_(D, ind.id, {});
    flushIndicator_(D, ind.id);
    markStatus_(ind.id, 'FAILED', msg);
  }
  jobError_(job, ind.name + ': ' + msg);
  log_(job ? job.name : 'download', ind.name + ': ' + msg);
}

function owidUrl_(slug) { return 'https://ourworldindata.org/grapher/' + slug + '.csv?v=1&csvType=full&useColumnShortNames=true'; }

function downloadOwid_(slug, job) {
  var D = readData_();
  var inds = INDICATORS.filter(function (i) { return i.src === 'OWID' && i.code === slug; });
  var rows = null, err = '';
  try { rows = Utilities.parseCsv(fetchText_(owidUrl_(slug))); } catch (e) { err = e.message; }
  var isoSet = {};
  COUNTRIES.forEach(function (c) { isoSet[c[0]] = true; });
  var oldT = readTargets_().byId, up = {};
  var minYear = thisYear_() - readSettings_().MAX_DATA_AGE;
  inds.forEach(function (ind) {
    if (!rows || rows.length < 2) { up[ind.id] = targetFailed_(oldT[ind.id], err || 'Empty file'); failIndicator_(D, ind, err || 'Empty file from Our World in Data', job); return; }
    var head = rows[0].map(function (h) { return String(h).toLowerCase(); });
    var ci = -1;
    for (var c = 3; c < head.length; c++) if (head[c].indexOf(ind.col) >= 0) { ci = c; break; }
    var codeCol = head.indexOf('code'), yearCol = head.indexOf('year');
    if (ci < 0 || codeCol < 0 || yearCol < 0) { up[ind.id] = targetFailed_(oldT[ind.id], 'Column not found'); failIndicator_(D, ind, 'Column "' + ind.col + '" not found; the file layout changed', job); return; }
    var byIso = {}, n = 0, world = {};
    for (var r = 1; r < rows.length; r++) {
      var iso = rows[r][codeCol];
      var v = toNum_(rows[r][ci]), y = Number(rows[r][yearCol]);
      if (v !== null && y >= minYear && isCountryCode_(iso)) (world[iso] = world[iso] || {})[y] = v;
      if (!isoSet[iso]) continue;
      if (v === null || !D.yearCol.hasOwnProperty(y)) continue;
      (byIso[iso] = byIso[iso] || {})[y] = v;
      n++;
    }
    up[ind.id] = targetFromSeries_(world, minYear);
    if (n === 0) { failIndicator_(D, ind, 'No African values found in the file', job); return; }
    writeIndicatorInto_(D, ind.id, byIso);
    flushIndicator_(D, ind.id);
    markStatus_(ind.id, 'REAL', n + ' values from Our World in Data (' + (ind.id === 'HDI' ? 'UNDP' : (ind.id === 'MPW' ? 'Meijer and others' : 'FAO')) + ')');
  });
  writeTargets_(up);
}

var CT_IDS = BUSINESSES.map(function (b) { return b.imp; });

/** Before downloading imports: remove SAMPLE import numbers (real ones from last time are kept and overwritten). */
function resetComtrade_() {
  var D = readData_(), st = getStatus_();
  CT_IDS.forEach(function (id) {
    if (!st[id] || st[id].s !== 'REAL') { writeIndicatorInto_(D, id, {}); flushIndicator_(D, id); markStatus_(id, 'PENDING', 'Waiting for UN Comtrade'); }
  });
  props_().setProperty('CT_COUNT', '{}');
}

function comtradeGroup_(group, groups) {
  var size = Math.ceil(COUNTRIES.length / groups);
  return COUNTRIES.slice(group * size, (group + 1) * size);
}

function comtradeUrl_(year, list, key) {
  var reporters = list.map(function (c) { return c[2]; }).join(',');
  var codes = Object.keys(CT_CODES).join(',');
  var base = key ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS';
  return base + '?reporterCode=' + reporters + '&period=' + year + '&partnerCode=0&partner2Code=0&cmdCode=' + codes +
    '&flowCode=M&customsCode=C00&motCode=0&includeDesc=false';
}

function parseComtrade_(text) {
  var j = JSON.parse(text);
  if (!j || !Array.isArray(j.data)) throw new Error('UN Comtrade answer not understood: ' + String(j && (j.error || j.message) || text).slice(0, 200));
  var byCode = {};
  j.data.forEach(function (r) {
    if (r.flowCode !== 'M' || Number(r.partnerCode) !== 0) return;
    if (r.customsCode && r.customsCode !== 'C00') return;
    if (r.motCode !== undefined && Number(r.motCode) !== 0) return;
    if (r.partner2Code !== undefined && Number(r.partner2Code) !== 0) return;
    var id = CT_CODES[String(r.cmdCode)];
    if (!id) return;
    var rep = Number(r.reporterCode);
    var t = byCode[rep] = byCode[rep] || {};
    t[id] = (t[id] || 0) + Number(r.primaryValue || 0);
  });
  return byCode;
}

function downloadComtrade_(arg, job) {
  var s = readSettings_();
  var year = arg.year, group = arg.group;
  var list = comtradeGroup_(group, arg.groups || 6);
  var headers = s.COMTRADE_KEY ? { 'Ocp-Apim-Subscription-Key': s.COMTRADE_KEY } : {};
  var byCode;
  try { byCode = parseComtrade_(fetchText_(comtradeUrl_(year, list, s.COMTRADE_KEY), headers)); }
  catch (e) {
    jobError_(job, 'UN Comtrade ' + year + ' group ' + (group + 1) + ': ' + e.message);
    log_(job.name, 'UN Comtrade ' + year + ' group ' + (group + 1) + ': ' + e.message);
    return;
  }
  Utilities.sleep(1200); // the free preview service allows about one call per second
  var D = readData_();
  if (!D.yearCol.hasOwnProperty(year)) return;
  var col = D.yearCol[year];
  var count = JSON.parse(props_().getProperty('CT_COUNT') || '{}');
  CT_IDS.forEach(function (id) {
    var idx = D.index[id];
    var changed = false;
    list.forEach(function (c) {
      var t = byCode[c[2]];
      if (!t) return; // this country did not report imports for this year
      D.rows[idx[c[0]]][col] = round_(t[id] || 0, 0);
      count[id] = (count[id] || 0) + 1;
      changed = true;
    });
    if (changed) flushIndicator_(D, id);
  });
  props_().setProperty('CT_COUNT', JSON.stringify(count));
}

/** After all downloads: anything still SAMPLE or PENDING gets cleared and marked FAILED. */
function finishDownload_(job) {
  var D = readData_(), st = getStatus_();
  var count = JSON.parse(props_().getProperty('CT_COUNT') || '{}');
  CT_IDS.forEach(function (id) {
    if (count[id] > 0) markStatus_(id, 'REAL', count[id] + ' country-years from UN Comtrade');
  });
  st = getStatus_();
  INDICATORS.forEach(function (ind) {
    if (ind.src === 'CALC' || ind.src === 'REF') return;
    var s = st[ind.id] ? st[ind.id].s : 'SAMPLE';
    if (s === 'SAMPLE' || s === 'PENDING') failIndicator_(D, ind, 'Not downloaded (see Log)', job);
  });
  writeSetting_('LAST_DOWNLOAD', nowText_());
  props_().setProperty('LAST_DOWNLOAD_TEXT', nowText_());
}

// =====================================================================================
// FAO FOOD BALANCE SHEETS: production, imports, exports and food per person for each food
// One zip file for all of Africa (about 5 MB). Only the few lines needed are read.
// =====================================================================================
function faoIndicators_() { return INDICATORS.filter(function (i) { return i.src === 'FAO'; }); }

function downloadFao_(job) {
  var D = readData_();
  var inds = faoIndicators_();
  var parsed = null, err = '';
  try {
    var blob = fetchBlob_(readSettings_().FAO_FILE);
    parsed = parseFao_(faoCsvFromZip_(blob));
  } catch (e) { err = e.message; }
  inds.forEach(function (ind) {
    var byIso = parsed && parsed.byId[ind.id];
    if (!byIso || !Object.keys(byIso).length) { failIndicator_(D, ind, err || 'No values found in the FAO file; its layout may have changed', job); return; }
    var n = 0;
    Object.keys(byIso).forEach(function (iso) { n += Object.keys(byIso[iso]).length; });
    writeIndicatorInto_(D, ind.id, byIso);
    flushIndicator_(D, ind.id);
    markStatus_(ind.id, 'REAL', n + ' values from FAO food balance sheets (' + parsed.firstYear + '-' + parsed.lastYear + ')');
  });
  if (parsed) log_(job ? job.name : 'download', 'FAO food balance sheets: ' + parsed.lines + ' lines used, years ' + parsed.firstYear + '-' + parsed.lastYear + ', ' + parsed.countries + ' countries.');
}

/** Takes the data CSV out of the zip (prefers the version without flag columns). */
function faoCsvFromZip_(blob) {
  blob.setContentType('application/zip');
  var files = Utilities.unzip(blob);
  var pick = null;
  files.forEach(function (f) {
    var n = f.getName();
    if (!/\.csv$/i.test(n) || /AreaCodes|Elements|Flags|ItemCodes/i.test(n)) return;
    if (!pick || /NOFLAG/i.test(n)) pick = f;
  });
  if (!pick) throw new Error('No data file found inside the FAO zip');
  return pick.getDataAsString('UTF-8');
}

/** Reads only the lines for our foods and elements. Returns {byId: {indicatorId: {iso: {year: value}}}}. */
function parseFao_(text) {
  var nl = text.indexOf('\n');
  var header = Utilities.parseCsv(text.slice(0, nl).replace(/\r$/, ''))[0];
  var col = {}, yearCols = [];
  header.forEach(function (h, i) { h = String(h).trim(); col[h] = i; var m = /^Y(\d{4})$/.exec(h); if (m) yearCols.push([i, Number(m[1])]); });
  ['Area Code (M49)', 'Item Code', 'Element Code'].forEach(function (h) { if (!(h in col)) throw new Error('FAO file layout changed: column "' + h + '" missing'); });
  if (!yearCols.length) throw new Error('FAO file layout changed: no year columns');
  var isoByM49 = {}, isoByName = {};
  COUNTRIES.forEach(function (c) { isoByM49[Number(c[2])] = c[0]; isoByName[c[1].toLowerCase()] = c[0]; });
  var itemByCode = {};
  FOOD_ITEMS.forEach(function (f) { itemByCode[f.fao] = f; });
  var out = { byId: {}, lines: 0, firstYear: yearCols[0][1], lastYear: yearCols[yearCols.length - 1][1], countries: 0 };
  var seen = {};
  // quick test on the raw line before splitting it: item and element codes are quoted numbers
  var want = new RegExp('","(' + Object.keys(itemByCode).join('|') + ')",.*","(' + Object.keys(FAO_ELEMENTS).join('|') + ')","');
  var pos = nl + 1;
  while (pos < text.length) {
    var end = text.indexOf('\n', pos);
    if (end < 0) end = text.length;
    var line = text.slice(pos, end).replace(/\r$/, ''); // the FAO file uses Windows line endings
    pos = end + 1;
    if (!want.test(line)) continue;
    var r = Utilities.parseCsv(line)[0];
    var f = itemByCode[Number(r[col['Item Code']])], pre = FAO_ELEMENTS[Number(r[col['Element Code']])];
    if (!f || !pre) continue;
    var iso = isoByM49[Number(String(r[col['Area Code (M49)']]).replace(/\D/g, ''))] || isoByName[String(r[col.Area] || '').toLowerCase()];
    if (!iso) continue;
    var unit = String(r[col.Unit] || '');
    var mult = /^1000 t/.test(unit) ? 1000 : 1;
    var id = pre + f.k;
    var s = ((out.byId[id] = out.byId[id] || {})[iso] = out.byId[id][iso] || {});
    yearCols.forEach(function (yc) { var v = toNum_(r[yc[0]]); if (v !== null) s[yc[1]] = round_(v * mult, 2); });
    out.lines++;
    seen[iso] = true;
  }
  out.countries = Object.keys(seen).length;
  if (!out.lines) throw new Error('No lines for the chosen foods found in the FAO file');
  return out;
}

// =====================================================================================
// SUPPLIER COUNTRIES (UN Comtrade imports by partner): who sells each product to each country
// Stored on the Suppliers tab: top 5 suppliers per country and business for the newest year.
// =====================================================================================
var SUPPLIER_BATCH = 2;     // countries per background step
var SUPPLIER_TOP = 5;       // suppliers kept per country and business
var SUPPLIER_COLS = ['ISO3', 'Country', 'Business ID', 'Business', 'Year', 'Rank', 'Supplier country', 'Supplier code', 'Imports (US$)', 'Share of imports %', 'Tonnes', 'Downloaded', 'US$ per kg'];

function supplierUrl_(cCode, year, codes, key) {
  var base = key ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS';
  return base + '?reporterCode=' + cCode + '&period=' + year + '&partner2Code=0&cmdCode=' + codes.join(',') +
    '&flowCode=M&customsCode=C00&motCode=0&includeDesc=true';
}

/** Newest year with any UN Comtrade import value for this country on the Data tab. */
function latestImportYear_(D, iso) {
  var best = null;
  CT_IDS.forEach(function (id) {
    var s = series_(D, id, iso);
    Object.keys(s).forEach(function (y) { if (s[y] > 0 && (best === null || Number(y) > best)) best = Number(y); });
  });
  return best;
}

/** All import rows by partner for one country and year. Splits the product list when the 500-row limit is hit. */
function fetchSupplierRows_(c, year, S) {
  var limit = S.COMTRADE_KEY ? 100000 : 500;
  var headers = S.COMTRADE_KEY ? { 'Ocp-Apim-Subscription-Key': S.COMTRADE_KEY } : {};
  var queue = [Object.keys(CT_CODES)], rows = [], cut = false, calls = 0;
  while (queue.length) {
    var codes = queue.shift();
    var j = JSON.parse(fetchText_(supplierUrl_(c[2], year, codes, S.COMTRADE_KEY), headers));
    calls++;
    Utilities.sleep(1200); // the free preview service allows about one call per second
    if (!j || !Array.isArray(j.data)) throw new Error('UN Comtrade answer not understood: ' + String(j && (j.error || j.message) || '').slice(0, 150));
    if (j.data.length >= limit && codes.length > 1) {
      var h = Math.ceil(codes.length / 2);
      queue.unshift(codes.slice(h)); queue.unshift(codes.slice(0, h));
      continue;
    }
    if (j.data.length >= limit) cut = true;
    rows = rows.concat(j.data);
  }
  return { rows: rows, cut: cut, calls: calls };
}

/** Turns partner rows into the top suppliers per business. */
function topSuppliers_(c, year, rows) {
  var by = {};
  rows.forEach(function (r) {
    if (r.flowCode && r.flowCode !== 'M') return;
    if (r.partner2Code !== undefined && Number(r.partner2Code) !== 0) return;
    var id = CT_CODES[String(r.cmdCode)];
    if (!id) return;
    var b = by[id] = by[id] || { world: 0, worldT: 0, worldTV: 0, partners: {} };
    var v = Number(r.primaryValue || 0), t = Number(r.netWgt || 0) / 1000;
    if (Number(r.partnerCode) === 0) { b.world += v; if (t > 0) { b.worldT += t; b.worldTV += v; } return; }
    var key = r.partnerDesc || ('code ' + r.partnerCode);
    var p = b.partners[key] = b.partners[key] || { name: key, iso: r.partnerISO || '', v: 0, t: 0, tv: 0 };
    p.v += v;
    if (t > 0) { p.t += t; p.tv += v; } // price per kg only from rows that report a weight
  });
  var out = [], when = nowText_();
  BUSINESSES.forEach(function (biz) {
    var b = by[biz.imp];
    if (!b) return;
    var list = Object.keys(b.partners).map(function (k) { return b.partners[k]; }).filter(function (p) { return p.v > 0; });
    var sum = list.reduce(function (a, p) { return a + p.v; }, 0);
    var world = b.world > 0 ? b.world : sum;
    if (world <= 0) return;
    list.sort(function (x, y) { return y.v - x.v; });
    out.push([c[0], c[1], biz.id, biz.short, year, 0, 'All countries', 'WORLD', round_(world, 0), 100, b.worldT > 0 ? round_(b.worldT, 1) : '', when, perKgValue_(b.worldTV, b.worldT)]);
    list.slice(0, SUPPLIER_TOP).forEach(function (p, i) {
      out.push([c[0], c[1], biz.id, biz.short, year, i + 1, p.name, p.iso, round_(p.v, 0), round_(100 * p.v / world, 1), p.t > 0 ? round_(p.t, 1) : '', when, perKgValue_(p.tv, p.t)]);
    });
  });
  return out;
}

/** US$ per kg from value and tonnes; '' when the weight is missing or too small to trust. */
function perKgValue_(v, t) { return t >= 0.1 && v > 0 ? round_(v / (t * 1000), 3) : ''; }

function downloadSuppliers_(arg, job) {
  var S = readSettings_(), D = readData_();
  var done = {}, add = [];
  arg.isos.forEach(function (iso) {
    var c = null;
    COUNTRIES.forEach(function (x) { if (x[0] === iso) c = x; });
    if (!c) return;
    var year = latestImportYear_(D, iso);
    if (!year) { done[iso] = true; return; } // no import data at all: nothing to ask for
    try {
      var got = fetchSupplierRows_(c, year, S);
      add = add.concat(topSuppliers_(c, year, got.rows));
      done[iso] = true;
      if (got.cut) log_(job ? job.name : 'download', c[1] + ': supplier list may be incomplete (500-row limit of the free service). A free Comtrade key on Settings removes the limit.');
    } catch (e) {
      // keep the suppliers downloaded last time
      jobError_(job, 'Supplier countries for ' + c[1] + ': ' + e.message);
      log_(job ? job.name : 'download', 'Supplier countries for ' + c[1] + ': ' + e.message);
    }
  });
  writeSuppliers_(done, add);
}

/** Replaces the rows of the countries in `done` with `add`; other countries are kept. */
function writeSuppliers_(done, add) {
  var sh = sh_(T.SUPPLIERS);
  var keep = readSuppliers_().filter(function (r) { return !done[r[0]]; });
  var all = keep.concat(add);
  var order = {};
  COUNTRIES.forEach(function (c, i) { order[c[0]] = i; });
  var border = {};
  BUSINESSES.forEach(function (b, i) { border[b.id] = i; });
  all.sort(function (x, y) { return (order[x[0]] - order[y[0]]) || (border[x[2]] - border[y[2]]) || (x[5] - y[5]); });
  writeTable_(sh, SUPPLIER_COLS, all);
}

function readSuppliers_() {
  var sh = sh_(T.SUPPLIERS);
  if (!sh || sh.getLastRow() <= L.CONTENT) return [];
  var w = Math.min(SUPPLIER_COLS.length, sh.getMaxColumns());
  return sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, w).getValues().filter(function (r) { return r[0] !== ''; })
    .map(function (r) { while (r.length < SUPPLIER_COLS.length) r.push(''); return r; }); // rows saved by version 1.1.0 have no price column
}
