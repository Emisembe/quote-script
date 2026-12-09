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
            if (ind.src === 'CT') s._base = Math.max(0.01, lo + (hi - lo) * h) * (1 + (rnd() * 2 - 1) * Math.min(0.9, nz)) * pop;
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
  setStatus_(status);
  writeSetting_('LAST_DOWNLOAD', '');
  props_().deleteProperty('LAST_DOWNLOAD_TEXT');
  log_('build', 'SAMPLE data created for ' + Object.keys(status).length + ' indicators.');
}

// =====================================================================================
// REAL DATA DOWNLOAD
// =====================================================================================
function downloadSteps_() {
  var s = readSettings_();
  var steps = [{ fn: 'stepPrepareDownload' }];
  var wb = INDICATORS.filter(function (i) { return i.src === 'WB' || i.src === 'WGI'; }).map(function (i) { return i.id; });
  for (var k = 0; k < wb.length; k += 6) steps.push({ fn: 'stepWorldBank', arg: { ids: wb.slice(k, k + 6) } });
  var slugs = {};
  INDICATORS.forEach(function (i) { if (i.src === 'OWID') slugs[i.code] = true; });
  Object.keys(slugs).forEach(function (sl) { steps.push({ fn: 'stepOwid', arg: { slug: sl } }); });
  steps.push({ fn: 'stepComtradeReset' });
  // the free preview returns at most 500 rows per call: 36 product codes x 9 countries fits
  var groups = s.COMTRADE_KEY ? 1 : 6;
  for (var y = thisYear_() - 1; y >= thisYear_() - s.COMTRADE_YEARS; y--) {
    for (var g = 0; g < groups; g++) steps.push({ fn: 'stepComtrade', arg: { year: y, group: g, groups: groups } });
  }
  steps.push({ fn: 'stepFinishDownload' });
  steps.push({ fn: 'stepCompute' });
  steps.push({ fn: 'stepRenderAll' });
  steps.push({ fn: 'stepAudit' });
  return steps;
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
  var responses = [];
  try {
    responses = UrlFetchApp.fetchAll(inds.map(function (ind) { return { url: wbUrl_(ind), muteHttpExceptions: true }; }));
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
    if (parsed && parsed.n > 0) {
      writeIndicatorInto_(D, ind.id, parsed.byIso);
      flushIndicator_(D, ind.id);
      markStatus_(ind.id, 'REAL', parsed.n + ' values from the World Bank');
    } else {
      failIndicator_(D, ind, err || 'The World Bank returned no values', job);
    }
  });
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
  inds.forEach(function (ind) {
    if (!rows || rows.length < 2) { failIndicator_(D, ind, err || 'Empty file from Our World in Data', job); return; }
    var head = rows[0].map(function (h) { return String(h).toLowerCase(); });
    var ci = -1;
    for (var c = 3; c < head.length; c++) if (head[c].indexOf(ind.col) >= 0) { ci = c; break; }
    var codeCol = head.indexOf('code'), yearCol = head.indexOf('year');
    if (ci < 0 || codeCol < 0 || yearCol < 0) { failIndicator_(D, ind, 'Column "' + ind.col + '" not found; the file layout changed', job); return; }
    var byIso = {}, n = 0;
    for (var r = 1; r < rows.length; r++) {
      var iso = rows[r][codeCol];
      if (!isoSet[iso]) continue;
      var v = toNum_(rows[r][ci]), y = Number(rows[r][yearCol]);
      if (v === null || !D.yearCol.hasOwnProperty(y)) continue;
      (byIso[iso] = byIso[iso] || {})[y] = v;
      n++;
    }
    if (n === 0) { failIndicator_(D, ind, 'No African values found in the file', job); return; }
    writeIndicatorInto_(D, ind.id, byIso);
    flushIndicator_(D, ind.id);
    markStatus_(ind.id, 'REAL', n + ' values from Our World in Data (' + (ind.id === 'HDI' ? 'UNDP' : 'FAO') + ')');
  });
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
