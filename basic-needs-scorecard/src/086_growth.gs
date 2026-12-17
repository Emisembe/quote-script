// =====================================================================================
// GROWTH RANKING: the fastest-growing economies in the world, where African countries rank, and why.
// Growth by year (past years and forecasts) comes from the IMF World Economic Outlook (one file for every country);
// the World Bank adds its own newest growth figure and the facts used for the "why" (oil and metal exports,
// population, investment). Context only: growth does not change the scores.
// =====================================================================================

var IMF_GROWTH_URL = 'https://www.imf.org/external/datamapper/api/v1/NGDP_RPCH';
var IMF_NAMES_URL = 'https://www.imf.org/external/datamapper/api/v1/countries';
var GROWTH_BACK = 6, GROWTH_AHEAD = 5; // IMF years kept: 6 past years, this year and 5 years ahead

// The measures the page can rank by (picker). y = the years used, relative to this year.
var GROWTH_MEASURES = [
  { id: 'LAST', name: 'Last year', short: 'last year' },
  { id: 'NOW', name: 'This year (IMF estimate)', short: 'this year (IMF estimate)' },
  { id: 'NEXT', name: 'Next year (IMF forecast)', short: 'next year (IMF forecast)' },
  { id: 'AVG5', name: 'Average of the last 5 years', short: 'average of the last 5 years' },
  { id: 'FUT5', name: 'Average of the next 5 years (IMF forecast)', short: 'average of the next 5 years (IMF forecast)' },
  { id: 'WB', name: 'World Bank, newest year', short: 'World Bank, newest year' }
];
// World Bank figures for every country (newest value of each): a second opinion and the facts behind the "why".
var GROWTH_WB = [
  // age = the oldest a value may be (years before this year) to be used
  { k: 'WBG', code: 'NY.GDP.MKTP.KD.ZG', name: 'Economic growth, World Bank (%)', age: 4 },
  { k: 'PCG', code: 'NY.GDP.PCAP.KD.ZG', name: 'Growth per person, World Bank (%)', age: 4 },
  { k: 'POPG', code: 'SP.POP.GROW', name: 'Population growth (% a year)', age: 6 },
  { k: 'POP', code: 'SP.POP.TOTL', name: 'Population', age: 6 },
  { k: 'FUEL', code: 'TX.VAL.FUEL.ZS.UN', name: 'Oil and gas (% of goods exports)', age: 8 },
  { k: 'MET', code: 'TX.VAL.MMTL.ZS.UN', name: 'Ores and metals (% of goods exports)', age: 8 },
  { k: 'INV', code: 'NE.GDI.TOTL.ZS', name: 'Investment (% of GDP)', age: 8 }
];
// Names of countries outside Africa, used for SAMPLE data and when the IMF list of names cannot be downloaded.
var WORLD_NAMES = ('AFG Afghanistan|ARG Argentina|ATG Antigua and Barbuda|AUS Australia|AUT Austria|BEL Belgium|BGD Bangladesh|BGR Bulgaria|' +
  'BHS Bahamas|BLZ Belize|BOL Bolivia|BRA Brazil|BRB Barbados|BRN Brunei|BTN Bhutan|CAN Canada|CHE Switzerland|CHL Chile|CHN China|COL Colombia|' +
  'CRI Costa Rica|CUB Cuba|CYP Cyprus|CZE Czechia|DEU Germany|DMA Dominica|DNK Denmark|DOM Dominican Republic|ECU Ecuador|ESP Spain|EST Estonia|' +
  'FIN Finland|FRA France|GBR United Kingdom|GRC Greece|GRD Grenada|GTM Guatemala|GUY Guyana|HKG Hong Kong|HND Honduras|HRV Croatia|HTI Haiti|' +
  'HUN Hungary|IDN Indonesia|IND India|IRL Ireland|IRN Iran|IRQ Iraq|ISR Israel|ITA Italy|JAM Jamaica|JPN Japan|KAZ Kazakhstan|KGZ Kyrgyz Republic|' +
  'KHM Cambodia|KIR Kiribati|KNA St. Kitts and Nevis|KOR Korea|KWT Kuwait|LAO Lao P.D.R.|LBN Lebanon|LCA St. Lucia|LKA Sri Lanka|LTU Lithuania|' +
  'LUX Luxembourg|LVA Latvia|MDV Maldives|MEX Mexico|MLT Malta|MMR Myanmar|MNG Mongolia|MYS Malaysia|NIC Nicaragua|NLD Netherlands|NOR Norway|' +
  'NPL Nepal|NZL New Zealand|PAK Pakistan|PAN Panama|PER Peru|PHL Philippines|PNG Papua New Guinea|POL Poland|PRT Portugal|PRY Paraguay|' +
  'PSE West Bank and Gaza|QAT Qatar|ROU Romania|RUS Russia|SAU Saudi Arabia|SGP Singapore|SLB Solomon Islands|SLV El Salvador|SUR Suriname|' +
  'SVK Slovak Republic|SVN Slovenia|SWE Sweden|TJK Tajikistan|THA Thailand|TLS Timor-Leste|TTO Trinidad and Tobago|TUR Turkiye|UKR Ukraine|' +
  'ARE United Arab Emirates|URY Uruguay|USA United States|UZB Uzbekistan|VCT St. Vincent and the Grenadines|VEN Venezuela|VNM Vietnam|VUT Vanuatu|YEM Yemen')
  .split('|').reduce(function (m, x) { m[x.slice(0, 3)] = x.slice(4); return m; }, {});

function growthYears_() { var y = thisYear_(), out = []; for (var k = y - GROWTH_BACK; k <= y + GROWTH_AHEAD; k++) out.push(k); return out; }
function growthHeader_() {
  var h = ['ISO3', 'Country', 'In Africa'].concat(growthYears_().map(function (y) { return 'IMF ' + y; }));
  GROWTH_WB.forEach(function (w) { h.push(w.name, w.name + ' year'); });
  return h;
}
function growthMeasureByName_(n) { for (var i = 0; i < GROWTH_MEASURES.length; i++) if (GROWTH_MEASURES[i].name === n || GROWTH_MEASURES[i].id === n) return GROWTH_MEASURES[i]; return null; }
function growthMeta_() { try { return JSON.parse(props_().getProperty('GROWTH_META') || 'null'); } catch (e) { return null; } }
function setGrowthMeta_(m) { props_().setProperty('GROWTH_META', JSON.stringify(m)); }
function africaIsos_() { var s = {}; COUNTRIES.forEach(function (c) { s[c[0]] = true; }); return s; }

/** Reads the Growth_Data tab (by header names, so older or newer layouts still read). */
function readGrowth_() {
  var out = { list: [], byIso: {}, meta: growthMeta_() };
  var sh = sh_(T.GROWDATA);
  if (!sh || sh.getLastRow() <= L.CONTENT) return out;
  var vals = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, sh.getLastColumn()).getValues();
  var col = {};
  vals[0].forEach(function (h, i) { col[String(h)] = i; });
  if (!('ISO3' in col)) return out;
  var years = [];
  Object.keys(col).forEach(function (h) { var m = /^IMF (\d{4})$/.exec(h); if (m) years.push(Number(m[1])); });
  var af = africaIsos_();
  vals.slice(1).forEach(function (r) {
    var iso = String(r[col.ISO3] || '').trim();
    if (!iso) return;
    var row = { iso: iso, name: String(r[col.Country] || iso), africa: !!af[iso], imf: {}, wb: {} };
    years.forEach(function (y) { var v = toNum_(r[col['IMF ' + y]]); if (v !== null) row.imf[y] = v; });
    GROWTH_WB.forEach(function (w) {
      var v = w.name in col ? toNum_(r[col[w.name]]) : null;
      if (v !== null) row.wb[w.k] = { v: v, y: toNum_(r[col[w.name + ' year']]) };
    });
    out.list.push(row); out.byIso[iso] = row;
  });
  // the names typed on Country_Reference win for African countries
  try { countries_().forEach(function (c) { if (out.byIso[c.iso]) out.byIso[c.iso].name = c.name; }); } catch (e) { /* tab not ready */ }
  return out;
}

function writeGrowth_(byIso, meta) {
  var sh = sh_(T.GROWDATA);
  if (!sh) return;
  var years = growthYears_();
  var af = africaIsos_();
  var rows = Object.keys(byIso).map(function (iso) {
    var x = byIso[iso];
    var r = [iso, x.name || iso, af[iso] ? 'Yes' : 'No'].concat(years.map(function (y) { return isNum_(x.imf[y]) ? round_(x.imf[y], 2) : ''; }));
    GROWTH_WB.forEach(function (w) { var c = x.wb[w.k]; r.push(c && isNum_(c.v) ? round_(c.v, 3) : '', c && isNum_(c.y) ? c.y : ''); });
    return r;
  }).sort(function (a, b) { return (a[2] === b[2] ? 0 : (a[2] === 'Yes' ? -1 : 1)) || (a[1] < b[1] ? -1 : (a[1] > b[1] ? 1 : 0)); });
  writeTable_(sh, growthHeader_(), rows);
  sh.setColumnWidth(2, 200);
  if (meta) setGrowthMeta_(meta);
}

function wbAllUrl_(code) { return 'https://api.worldbank.org/v2/country/all/indicator/' + code + '?format=json&mrnev=1&per_page=1000'; }

/** One background step: the IMF file, the IMF country names and 7 World Bank figures for every country. */
function downloadGrowth_(job) {
  var urls = [IMF_GROWTH_URL, IMF_NAMES_URL].concat(GROWTH_WB.map(function (w) { return wbAllUrl_(w.code); }));
  var resp = [];
  try { resp = UrlFetchApp.fetchAll(urls.map(function (u) { return { url: u, muteHttpExceptions: true }; })); } catch (e) { resp = []; }
  var textOf = function (i, tries) {
    var r = resp[i];
    var t = r && r.getResponseCode() === 200 ? r.getContentText().replace(/^﻿/, '') : '';
    if (t.trim()) return t;
    if (tries > 1) { try { return fetchText_(urls[i]); } catch (e) { return ''; } }
    try { var r2 = UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true }); return r2.getResponseCode() === 200 ? r2.getContentText().replace(/^﻿/, '') : ''; }
    catch (e2) { return ''; }
  };
  var old = readGrowth_(), oldMeta = old.meta || {};
  var keepOld = oldMeta.mode === 'REAL';
  var byIso = {};
  if (keepOld) old.list.forEach(function (x) { byIso[x.iso] = { name: x.name, imf: x.imf, wb: x.wb }; });
  var get = function (iso) { return byIso[iso] = byIso[iso] || { name: '', imf: {}, wb: {} }; };
  var problems = [];

  // IMF growth: past years and forecasts (the file also holds regions such as SSQ or AFQ: kept only if named as a country below)
  var imfN = 0, imfRaw = {};
  try {
    var t = textOf(0, 1); // one retry only: a slow IMF must not stall the whole job
    if (!t) throw new Error('the IMF did not answer');
    var j = JSON.parse(t);
    var vals = j && j.values && j.values.NGDP_RPCH;
    if (!vals) throw new Error('IMF answer not understood');
    var years = growthYears_();
    Object.keys(vals).forEach(function (iso) {
      if (!isCountryCode_(iso)) return;
      var s = {}, n = 0;
      years.forEach(function (y) { var v = toNum_(vals[iso][y]); if (v !== null) { s[y] = v; n++; } });
      if (n) imfRaw[iso] = s;
    });
  } catch (e) { problems.push('IMF growth: ' + e.message); }
  // IMF names: the list of countries (regions are not in it)
  var names = {};
  try { var tn = textOf(1, 1); names = tn ? (JSON.parse(tn).countries || {}) : {}; } catch (e) { names = {}; }
  var haveNames = Object.keys(names).length > 50;
  var af0 = africaIsos_();
  Object.keys(imfRaw).forEach(function (iso) {
    if (haveNames ? !names[iso] : !(af0[iso] || WORLD_NAMES[iso])) return;
    var x = get(iso);
    x.imf = imfRaw[iso]; imfN++;
    if (names[iso] && names[iso].label) x.name = names[iso].label;
  });
  if (!imfN && !problems.length) problems.push('IMF growth: no countries in the IMF answer');
  // World Bank figures
  var wbN = 0, wbFail = [];
  GROWTH_WB.forEach(function (w, k) {
    try {
      var tw = textOf(2 + k, 1);
      if (!tw) throw new Error('no answer');
      var p = parseWorldBank_(tw);
      Object.keys(p.byIso).forEach(function (iso) {
        if (!isCountryCode_(iso)) return;
        var s = p.byIso[iso], best = null;
        Object.keys(s).forEach(function (y) { if (best === null || Number(y) > best) best = Number(y); });
        if (best !== null && best >= thisYear_() - w.age) get(iso).wb[w.k] = { v: s[best], y: best };
      });
      wbN++;
    } catch (e) { wbFail.push(w.name); }
  });
  if (wbFail.length) problems.push('World Bank (' + wbFail.join(', ') + '): no answer');

  // names: African names from this workbook, then the IMF list, then the built-in list
  var af = {};
  COUNTRIES.forEach(function (c) { af[c[0]] = c[1]; });
  Object.keys(byIso).forEach(function (iso) {
    var x = byIso[iso];
    if (af[iso]) x.name = af[iso];
    else if (!x.name) x.name = WORLD_NAMES[iso] || iso;
    if (!Object.keys(x.imf).length && !(x.wb.WBG && isNum_(x.wb.WBG.v))) delete byIso[iso]; // no growth figure at all
  });
  var ok = imfN > 0 || wbN > 0;
  var meta = { mode: ok ? 'REAL' : (keepOld ? 'REAL' : 'FAILED'), when: ok ? nowText_() : (oldMeta.when || ''), imf: imfN || (keepOld ? oldMeta.imf : 0),
    wb: wbN, msg: problems.join('; ').slice(0, 400) };
  if (!ok && keepOld) meta.msg = 'Refresh failed, older figures kept: ' + meta.msg;
  if (ok || !keepOld) writeGrowth_(byIso, meta); else setGrowthMeta_(meta);
  problems.forEach(function (p) { jobError_(job, p); log_(job ? job.name : 'download', p); });
  if (ok) log_(job ? job.name : 'download', 'Growth: IMF figures for ' + imfN + ' countries, ' + wbN + ' of ' + GROWTH_WB.length + ' World Bank figures.');
}

/** SAMPLE growth figures (invented) for the African countries and the countries of the target regions. */
function writeSampleGrowth_() {
  var isos = {};
  COUNTRIES.forEach(function (c) { isos[c[0]] = c[1]; });
  BENCH_REGIONS.forEach(function (r) { if (r.isos !== '*') r.isos.split(' ').forEach(function (i) { if (!isos[i]) isos[i] = WORLD_NAMES[i] || i; }); });
  var byIso = {}, ly = thisYear_() - 1;
  Object.keys(isos).forEach(function (iso) {
    var rnd = rng_('growth|' + iso), base = -1 + rnd() * 9;
    var x = { name: isos[iso], imf: {}, wb: {} };
    growthYears_().forEach(function (y) { x.imf[y] = round_(base + (rnd() - 0.5) * (y > ly + 1 ? 1 : 5), 1); });
    x.wb.WBG = { v: round_(x.imf[ly] + (rnd() - 0.5), 1), y: ly };
    x.wb.POPG = { v: round_(0.2 + rnd() * 3.3, 1), y: ly };
    x.wb.PCG = { v: round_(x.wb.WBG.v - x.wb.POPG.v, 1), y: ly };
    x.wb.POP = { v: Math.round(Math.pow(10, 5.5 + rnd() * 3)), y: ly };
    x.wb.FUEL = { v: round_(Math.pow(rnd(), 3) * 95, 1), y: ly - 1 };
    x.wb.MET = { v: round_(Math.pow(rnd(), 3) * 80, 1), y: ly - 1 };
    x.wb.INV = { v: round_(12 + rnd() * 25, 1), y: ly };
    byIso[iso] = x;
  });
  writeGrowth_(byIso, { mode: 'SAMPLE', when: nowText_(), imf: Object.keys(byIso).length, wb: GROWTH_WB.length, msg: 'Invented practice numbers' });
}

// ---------- Measures, ranks and reasons ----------
/** Growth over several years as an average per year (compounded). Needs every year. */
function avgGrowth_(s, from, to) {
  var f = 1;
  for (var y = from; y <= to; y++) { if (!isNum_(s[y])) return null; f *= 1 + s[y] / 100; }
  return (Math.pow(f, 1 / (to - from + 1)) - 1) * 100;
}
/** {v, years} of one measure for one country. */
function growthValue_(row, mid) {
  var Y = thisYear_(), g = row.imf;
  switch (mid) {
    case 'LAST': return { v: isNum_(g[Y - 1]) ? g[Y - 1] : null, years: String(Y - 1) };
    case 'NOW': return { v: isNum_(g[Y]) ? g[Y] : null, years: String(Y) };
    case 'NEXT': return { v: isNum_(g[Y + 1]) ? g[Y + 1] : null, years: String(Y + 1) };
    case 'AVG5': return { v: avgGrowth_(g, Y - 5, Y - 1), years: (Y - 5) + '-' + (Y - 1) };
    case 'FUT5': return { v: avgGrowth_(g, Y, Y + 4), years: Y + '-' + (Y + 4) };
    case 'WB': return { v: row.wb.WBG ? row.wb.WBG.v : null, years: row.wb.WBG && row.wb.WBG.y ? String(row.wb.WBG.y) : '-' };
  }
  return { v: null, years: '' };
}
/** Countries with a value for the measure, fastest first, with their world and Africa rank. */
function growthRanking_(G, mid) {
  var list = G.list.map(function (row) { var x = growthValue_(row, mid); return { row: row, v: x.v, years: x.years }; })
    .filter(function (z) { return isNum_(z.v); })
    .sort(function (a, b) { return b.v - a.v; });
  var ai = 0;
  list.forEach(function (z, i) { z.rank = i + 1; if (z.row.africa) z.arank = ++ai; });
  return { list: list, n: list.length, nAfrica: ai, byIso: list.reduce(function (m, z) { m[z.row.iso] = z; return m; }, {}) };
}
function pct_(v, d) { return isNum_(v) ? (v > 0 ? '+' : '') + v.toFixed(d === undefined ? 1 : d) + '%' : '-'; }
function popText_(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : Math.round(n / 1e3) + ' thousand'; }

/** Why a country grows fast or slowly, from the data (up to three reasons). */
function growthWhy_(row, v) {
  var w = row.wb, Y = thisYear_(), g = row.imf, out = [];
  var wv = function (k) { return w[k] && isNum_(w[k].v) ? w[k].v : null; };
  var fuel = wv('FUEL'), met = wv('MET'), pop = wv('POP'), popg = wv('POPG'), pcg = wv('PCG'), inv = wv('INV');
  // a bounce back after a fall
  var fall = null;
  [Y - 2, Y - 3].forEach(function (y) { if (isNum_(g[y]) && g[y] < -1 && (fall === null || g[y] < fall.v)) fall = { v: g[y], y: y }; });
  if (isNum_(v) && v >= 4 && fall) out.push('bouncing back after the economy shrank ' + Math.abs(fall.v).toFixed(1) + '% in ' + fall.y + ' (war, drought or a crisis): a recovery, not yet a trend');
  if (isNum_(v) && v < 0) out.push('the economy is shrinking: look for war, a political or debt crisis, drought, or falling oil or mine output');
  if (isNum_(fuel) && fuel >= 50) out.push('oil and gas are ' + Math.round(fuel) + '% of its exports, so growth rises and falls with oil output and prices');
  else if (isNum_(fuel) && fuel >= 25) out.push('oil and gas are ' + Math.round(fuel) + '% of its exports');
  if (isNum_(met) && met >= 30) out.push('ores and metals are ' + Math.round(met) + '% of its exports, so growth follows new mines and metal prices');
  if (isNum_(pop) && pop < 3e6 && isNum_(v) && Math.abs(v) >= 6) out.push('a small economy (' + popText_(pop) + ' people): one new mine, oil field or big project moves the figure a lot');
  if (isNum_(pcg) && pcg < 0 && isNum_(v) && v > 0) out.push('income per person fell ' + Math.abs(pcg).toFixed(1) + '% because the population grows faster than the economy');
  else if (isNum_(popg) && popg >= 2.5 && isNum_(pcg) && isNum_(v) && pcg < v / 2) out.push('the population grows ' + popg.toFixed(1) + '% a year, so income per person grew only ' + pcg.toFixed(1) + '%');
  else if (isNum_(popg) && popg >= 2.5) out.push('the population grows ' + popg.toFixed(1) + '% a year: part of the growth is simply more people');
  if (isNum_(inv) && inv >= 30) out.push(Math.round(inv) + '% of the economy is invested each year (roads, power, buildings, factories)');
  if (!out.length) out.push('not mainly oil or metal ores (this data does not show gold, farm crops, tourism or other services: check what the country sells)');
  var t = out.slice(0, 3).join('; ');
  return t.charAt(0).toUpperCase() + t.slice(1) + '.';
}

// ---------- The page ----------
function renderGrowth_() {
  var sh = sh_(T.GROWTH);
  var pv = pickerValues_(sh);
  var m = growthMeasureByName_(pv[0]) || GROWTH_MEASURES[0];
  var G = readGrowth_();
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!G.list.length) {
    C.text('No growth figures yet. Use menu "' + APP.menu + '" > 2. Download real data, or > Download growth, ladder, car and skills data only.', 'redtext');
    C.flush(); setNow_(sh, 'no growth figures on the Growth_Data tab yet.', false); return;
  }
  var R = growthRanking_(G, m.id);
  var Y = thisYear_();
  var c = null;
  G.list.forEach(function (x) { if (x.name === pv[1]) c = x; });
  var meta = G.meta || {};
  C.text('Ranked by: ' + m.name.toUpperCase() + ' (' + (m.id === 'WB' ? 'the newest year each country has' : (R.list[0] ? R.list[0].years : '')) + '). ' +
    R.n + ' countries have a figure. Growth = how much more the whole economy produced than the year before, after inflation (real GDP growth).', 'h2', 120);
  var src = (meta.mode === 'SAMPLE' ? 'SAMPLE: invented practice numbers. ' : '') + 'Sources: IMF World Economic Outlook (past years, estimates and forecasts) and World Bank (newest figures and the facts behind "Why")' +
    (meta.when ? ', downloaded ' + meta.when : '') + '.' + (meta.msg && meta.mode !== 'SAMPLE' ? ' Problems: ' + meta.msg : '');
  C.text(src, meta.mode === 'SAMPLE' ? 'redtext' : 'note', 140);

  // the chosen country in one sentence
  if (c) {
    var z = R.byIso[c.iso];
    var now = growthValue_(c, 'NOW'), next = growthValue_(c, 'NEXT');
    C.text(c.name.toUpperCase() + ': ' + (z ? pct_(z.v) + ' (' + m.short + ', ' + z.years + '), rank ' + z.rank + ' of ' + R.n + ' in the world' +
      (c.africa ? ' and ' + z.arank + ' of ' + R.nAfrica + ' in Africa' : '') : 'no figure for ' + m.short) +
      '. IMF: ' + pct_(now.v) + ' in ' + Y + ', ' + pct_(next.v) + ' in ' + (Y + 1) + '. Why: ' + growthWhy_(c, z ? z.v : growthValue_(c, 'LAST').v), 'big', 120);
  }

  // ---- A. World top 20 ----
  C.blank();
  C.text('A. THE 20 FASTEST-GROWING ECONOMIES IN THE WORLD (' + m.short + '; African countries in green)', 'h2');
  var h = C.line(['Country', 'World rank', 'In Africa', 'Growth', 'Year(s)', 'Growth per person (World Bank)', 'Why (from the data)']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 7, 1, L.WIDTH - 6); C.height(h, 34);
  var growthRow = function (z) {
    var pcg = z.row.wb.PCG;
    var r = C.line([z.row.name, z.rank, z.row.africa ? 'Yes' : '', round_(z.v, 1), z.years, pcg ? pct_(pcg.v) + ' (' + pcg.y + ')' : '-', growthWhy_(z.row, z.v)]);
    C.merge(r, 7, 1, L.WIDTH - 6); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34); C.fmt('dec1', r, 4); C.fmt('text', r, 5);
    if (z.row.africa) C.style('green', r, 1, 1, 3);
    if (c && z.row.iso === c.iso) C.style('amber', r, 1, 1, 6);
    if (z.v < 0) C.style('red', r, 4);
    return r;
  };
  R.list.slice(0, 20).forEach(growthRow);
  var top10 = R.list.slice(0, 10).filter(function (z) { return z.row.africa; }).length, top20 = R.list.slice(0, 20).filter(function (z) { return z.row.africa; }).length;
  C.text(top20 + ' of the 20 fastest-growing economies are African (' + top10 + ' of the top 10). Africa has 54 of the world\'s ' + R.n + ' countries with a figure, about ' +
    Math.round(5400 / Math.max(R.n, 1)) + '%. A fast-growing economy is a market that gets bigger every year, but check the "why": oil, a mine or a bounce back after war can stop as fast as it started.', 'note', 120);

  // ---- B. All African countries ----
  C.blank();
  C.text('B. ALL AFRICAN COUNTRIES (sorted by ' + m.short + ')', 'h2');
  h = C.line(['Country', 'Africa rank', 'World rank', 'Last year (' + (Y - 1) + ')', 'This year (' + Y + ', estimate)', 'Next year (' + (Y + 1) + ', forecast)',
    'Average ' + (Y - 5) + '-' + (Y - 1), 'Average ' + Y + '-' + (Y + 4) + ' (forecast)', 'World Bank, newest year', 'Growth per person (World Bank)', 'Population growth', 'Why (from the data)']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 12, 1, 3); C.height(h, 62);
  var af = G.list.filter(function (x) { return x.africa; });
  af.sort(function (a, b) {
    var za = R.byIso[a.iso], zb = R.byIso[b.iso];
    return (za ? za.rank : 9999) - (zb ? zb.rank : 9999) || (a.name < b.name ? -1 : 1);
  });
  af.forEach(function (x) {
    var z = R.byIso[x.iso], w = x.wb;
    var vals = ['LAST', 'NOW', 'NEXT', 'AVG5', 'FUT5'].map(function (k) { var g = growthValue_(x, k).v; return isNum_(g) ? round_(g, 1) : '-'; });
    var r = C.line([x.name, z ? z.arank : '-', z ? z.rank + ' of ' + R.n : '-'].concat(vals).concat([
      w.WBG ? round_(w.WBG.v, 1) + '% (' + w.WBG.y + ')' : '-', w.PCG ? pct_(w.PCG.v) : '-', w.POPG ? w.POPG.v.toFixed(1) + '%' : '-',
      growthWhy_(x, z ? z.v : growthValue_(x, 'LAST').v)]));
    C.merge(r, 12, 1, 3); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 48); C.fmt('dec1', r, 4, 1, 5);
    vals.forEach(function (g, k) { if (isNum_(g)) C.style(g < 0 ? 'red' : (g >= 6 ? 'green' : 'grey'), r, 4 + k); });
    if (c && x.iso === c.iso) C.style('amber', r, 1);
  });
  C.text('Green = 6% or more a year (the economy doubles in about 12 years), red = shrinking. The IMF figure for this year is an estimate and next year is a forecast: the IMF updates them every April and October.', 'note', 120);

  // ---- C. Medians ----
  C.blank();
  C.text('C. THE MIDDLE COUNTRY OF EACH REGION (median growth)', 'h2');
  h = C.line(['Region', 'Countries', 'Last year (' + (Y - 1) + ')', 'This year (' + Y + ')', 'Next year (' + (Y + 1) + ')', 'Average ' + (Y - 5) + '-' + (Y - 1), 'Average ' + Y + '-' + (Y + 4), 'World Bank, newest year']);
  C.style('head', h, 1, 1, L.WIDTH); C.height(h, 48);
  var groups = [{ name: 'Africa (54 countries)', test: function (x) { return x.africa; } }].concat(BENCH_REGIONS.map(function (reg) {
    var set = reg.isos === '*' ? null : reg.isos.split(' ');
    return { name: reg.name, test: function (x) { return !set || set.indexOf(x.iso) >= 0; } };
  }));
  groups.forEach(function (gr) {
    var rows = G.list.filter(gr.test);
    var meds = ['LAST', 'NOW', 'NEXT', 'AVG5', 'FUT5', 'WB'].map(function (k) { var md = median_(rows.map(function (x) { return growthValue_(x, k).v; })); return isNum_(md) ? round_(md, 1) : '-'; });
    var r = C.line([gr.name, rows.length].concat(meds));
    C.fmt('dec1', r, 3, 1, 6); C.style('bold', r, 1);
    if (gr.name === 'Africa (54 countries)') C.style('green', r, 1, 1, 8);
  });
  C.text('Fast growth from a low level is normal: a poor country can grow faster by catching up (more roads, power, phones and schooling). What matters for a business is that growth lasts and reaches ordinary families (see "growth per person").', 'note', 120);

  // ---- D. Slowest ----
  C.blank();
  C.text('D. THE 10 SLOWEST ECONOMIES IN THE WORLD (' + m.short + ')', 'h2');
  h = C.line(['Country', 'World rank', 'In Africa', 'Growth', 'Year(s)', 'Growth per person (World Bank)', 'Why (from the data)']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 7, 1, L.WIDTH - 6); C.height(h, 34);
  R.list.slice(-10).reverse().forEach(growthRow);

  // ---- E. How to read it ----
  C.blank();
  C.text('E. HOW TO READ "WHY"', 'h2');
  ['Each reason comes from World Bank figures for that country, not from news: oil and gas or metals as a share of exports, population size and growth, investment as a share of the economy, and a fall in the two years before (a bounce back).',
    'Oil, gas and mines: growth can be very fast when a new field or mine opens (Guyana, Libya) and can turn negative when output or prices fall. It often creates few jobs.',
    'Population: when the population grows 3% a year, an economy growing 4% gives each person only about 1% more. Growth per person is closer to what families feel.',
    'Investment: countries that invest 30% or more of their economy each year (roads, power, factories) usually keep growing longer.',
    'Use the scores (Country_Profile, Business_Ranking) for the business case: growth here is background and does not change any score.'
  ].forEach(function (t) { C.text(t, null, 150); });
  C.flush();

  // chart data: the top 20
  var cd = [['Country', 'Africa', 'Rest of the world']];
  R.list.slice(0, 20).forEach(function (z) { var v = round_(z.v, 1); cd.push(z.row.africa ? [z.row.name, v, ''] : [z.row.name, '', v]); });
  while (cd.length < 21) cd.push(['', '', '']);
  sh.getRange(L.CONTENT, L.CHART_COL, cd.length, 3).setValues(cd).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, 20, 2).setNumberFormat(CHART_FORMATS.pct);
  var gy = R.list.length ? R.list[0].years : '', fc = /^(NOW|NEXT|FUT5)$/.test(m.id), avg = /^(AVG5|FUT5)$/.test(m.id);
  styleChart_(sh, 0, { title: 'Fastest-growing economies, ' + gy + (fc ? ' (IMF forecast)' : '') + ': real GDP growth' + (avg ? ', average a year' : '') + ' (%)',
    subtitle: 'Source: ' + (m.id === 'WB' ? 'World Bank World Development Indicators' : 'IMF World Economic Outlook (DataMapper)') + '. Teal = African countries.',
    series: [{ color: CHART_COLORS.africa }, { color: CHART_COLORS.world }], max: chartMax_(cd.slice(1), 1, 2), horizontal: true, stacked: true });
  setNow_(sh, 'ranked by ' + m.short + '. ' + top20 + ' of the world\'s 20 fastest-growing economies are African.' +
    (c ? ' ' + c.name + ': ' + (R.byIso[c.iso] ? 'rank ' + R.byIso[c.iso].rank + ' of ' + R.n + '.' : 'no figure for this measure.') : '') + ' Chart to the right of the page.');
}

/** Two lines for the Country_Profile. */
function renderProfileGrowth_(C, c) {
  var G = readGrowth_();
  var x = G.byIso[c.iso];
  C.text('D3. HOW FAST THE ECONOMY GROWS (IMF and World Bank; see Growth_Ranking)', 'h2');
  if (!x) { C.text(G.list.length ? 'No growth figures for ' + c.name + '.' : 'Growth figures appear after menu > 2. Download real data.', 'note'); return; }
  var Y = thisYear_(), R = growthRanking_(G, 'LAST'), z = R.byIso[c.iso];
  C.text(c.name + ' grew ' + pct_(growthValue_(x, 'LAST').v) + ' in ' + (Y - 1) + (z ? ' (rank ' + z.rank + ' of ' + R.n + ' in the world, ' + z.arank + ' of ' + R.nAfrica + ' in Africa)' : '') +
    '; average ' + pct_(growthValue_(x, 'AVG5').v) + ' a year over 5 years. IMF: ' + pct_(growthValue_(x, 'NOW').v) + ' in ' + Y + ', ' + pct_(growthValue_(x, 'NEXT').v) + ' in ' + (Y + 1) +
    (x.wb.PCG ? '. Growth per person: ' + pct_(x.wb.PCG.v) + ' (' + x.wb.PCG.y + ')' : '') + '.', null, 140);
  C.text('Why: ' + growthWhy_(x, growthValue_(x, 'LAST').v) + (G.meta && G.meta.mode === 'SAMPLE' ? ' (SAMPLE: invented practice numbers)' : ''), null, 140);
}
