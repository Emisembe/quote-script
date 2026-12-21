// =====================================================================================
// ECONOMY: twelve economic indicators for each African country, compared with the median of Africa, its African
// region, the other continents, the high-income countries and the G7. A plain reading of what the figures say
// together, and the businesses they point to. Context only: nothing here changes a score.
// History and forecasts: IMF World Economic Outlook (growth, income, prices, debt, current account) and
// World Bank World Development Indicators (jobs, interest, trade, currency, productivity, reserves).
// =====================================================================================

var ECON_FROM = 2000;   // first year kept
// dir: 1 = higher is better, -1 = lower is better. age = the oldest a "newest" value may be (years before this year).
// core = one of the ten indicators to follow; the other two help read them.
var ECON_FIGS = [
  { k: 'GROW', name: 'Economic growth', short: 'Economic growth', unit: '% a year', src: 'IMF', code: 'NGDP_RPCH', dir: 1, fmt: 'pct', age: 3, core: true, when: 'Coincident',
    means: 'How much more the country produced than the year before, after taking out price rises (real GDP growth).' },
  { k: 'GDPPC', name: 'GDP per person (US$)', short: 'GDP per person', unit: 'US$', src: 'IMF', code: 'NGDPDPC', dir: 1, fmt: 'usd', age: 3, core: true, when: 'Coincident',
    means: 'What the country produces in a year divided by its people, in US dollars: a rough guide to how much people can spend.' },
  { k: 'INFL', name: 'Inflation (consumer prices)', short: 'Inflation', unit: '% a year', src: 'IMF', code: 'PCPIPCH', dir: -1, fmt: 'pct', age: 3, core: true, when: 'Lagging',
    means: 'How much prices rose in a year. 5% means prices are about 5% higher than a year before; not every product rose by 5%.' },
  { k: 'UNEM', name: 'Unemployment', short: 'Unemployment', unit: '% of the labour force', src: 'WB', code: 'SL.UEM.TOTL.ZS', dir: -1, fmt: 'pct', age: 4, core: true, when: 'Lagging',
    means: 'People without a job who are looking for one (ILO estimate). Low in many African countries because few people can afford to have no work at all.' },
  { k: 'VULN', name: 'Vulnerable work', short: 'Vulnerable work', unit: '% of all jobs', src: 'WB', code: 'SL.EMP.VULN.ZS', dir: -1, fmt: 'pct', age: 4, core: false, when: 'Lagging',
    means: 'People working for themselves or unpaid in a family business: mostly informal, without a contract or steady pay. Read it next to unemployment.' },
  { k: 'LEND', name: 'Bank lending rate', short: 'Bank lending rate', unit: '% a year', src: 'WB', code: 'FR.INR.LEND', dir: -1, fmt: 'pct', age: 5, core: true, when: 'Leading',
    means: 'The interest banks charge on loans: the cost of borrowing for a business. Many countries do not report it; euro countries are missing.' },
  { k: 'DEBT', name: 'Government debt (% of GDP)', short: 'Government debt', unit: '% of GDP', src: 'IMF', code: 'GGXWDG_NGDP', dir: -1, fmt: 'pct', age: 3, core: true, when: 'Lagging',
    means: 'Everything the government owes, compared with one year of the economy\'s output. High debt means more of the budget goes on interest.' },
  { k: 'TRADE', name: 'Trade balance (% of GDP)', short: 'Trade balance', unit: '% of GDP', src: 'WB', code: 'NE.RSB.GNFS.ZS', dir: 1, fmt: 'pct', age: 4, core: true, when: 'Coincident',
    means: 'Goods and services sold abroad minus those bought abroad. Negative = the country buys more from abroad than it sells.' },
  { k: 'CA', name: 'Current account (% of GDP)', short: 'Current account', unit: '% of GDP', src: 'IMF', code: 'BCA_NGDPD', dir: 1, fmt: 'pct', age: 3, core: false, when: 'Coincident',
    means: 'Trade plus income from abroad and money sent home by people working abroad. Negative = the country needs foreign money to pay its way.' },
  { k: 'FX5', name: 'Currency loss against the US$ (5 years)', short: 'Currency loss in 5 years', unit: '% of value lost', src: 'WB', code: 'PA.NUS.FCRF', dir: -1, fmt: 'pct', age: 4, core: true, when: 'Coincident',
    means: 'How much of its value against the US dollar the currency lost in five years (exchange rate). Above 0 = imports cost more in local money.' },
  { k: 'PROD', name: 'Output per worker (productivity)', short: 'Output per worker', unit: 'US$ a year, local prices', src: 'WB', code: 'SL.GDP.PCAP.EM.KD', dir: 1, fmt: 'usd', age: 4, core: true, when: 'Lagging',
    means: 'What one worker produces in a year (2021 dollars, adjusted for local prices). Rises with machines, skills, roads and power.' },
  { k: 'RES', name: 'Foreign currency reserves (months of imports)', short: 'Reserves', unit: 'months of imports', src: 'WB', code: 'FI.RES.TOTL.MO', dir: 1, fmt: 'dec1', age: 4, core: true, when: 'Leading',
    means: 'How many months of imports the central bank could pay from its reserves. Under 3 months is a warning sign. (Used here in place of consumer confidence, which few African countries measure.)' }
];
var ECON_DEF_FIG = 'Inflation (consumer prices)';
// The groups each figure is compared with (a median: the middle country of the group).
var ECON_G7 = 'USA JPN DEU GBR FRA ITA CAN';
var ECON_GROUPS = [
  { k: 'AFRICA', name: 'Africa', long: 'Africa (54 countries)' },
  { k: 'ECS', name: 'Europe and Central Asia', long: 'Europe and Central Asia' },
  { k: 'EAS', name: 'East Asia and Pacific', long: 'East Asia and Pacific' },
  { k: 'SAS', name: 'South Asia', long: 'South Asia (with Afghanistan and Pakistan)' },
  { k: 'LCN', name: 'Latin America', long: 'Latin America and Caribbean' },
  { k: 'MEA', name: 'Middle East', long: 'Middle East (outside Africa)' },
  { k: 'NAC', name: 'North America', long: 'North America (USA, Canada, Bermuda)' },
  { k: 'HIC', name: 'High-income countries', long: 'High-income countries (World Bank list)' },
  { k: 'G7', name: 'G7', long: 'G7 (USA, Japan, Germany, UK, France, Italy, Canada)' },
  { k: 'WLD', name: 'World', long: 'World (all countries)' }
];
// The World Bank's regions and high-income list (July 2025), used when its country list cannot be downloaded.
var ECON_FALLBACK = 'EAS:ASM AUS BRN CHN FJI FSM GUM HKG IDN JPN KHM KIR KOR LAO MAC MHL MMR MNG MNP MYS NCL NRU NZL PHL PLW PNG PRK PYF SGP SLB THA TLS TON TUV VNM VUT WSM|' +
  'ECS:ALB AND ARM AUT AZE BEL BGR BIH BLR CHE CHI CYP CZE DEU DNK ESP EST FIN FRA FRO GBR GEO GIB GRC GRL HRV HUN IMN IRL ISL ITA KAZ KGZ LIE LTU LUX LVA MCO MDA MKD MNE NLD NOR POL PRT ROU RUS SMR SRB SVK SVN SWE TJK TKM TUR UKR UZB XKX|' +
  'LCN:ABW ARG ATG BHS BLZ BOL BRA BRB CHL COL CRI CUB CUW CYM DMA DOM ECU GRD GTM GUY HND HTI JAM KNA LCA MAF MEX NIC PAN PER PRI PRY SLV SUR SXM TCA TTO URY VCT VEN VGB VIR|' +
  'MEA:AFG ARE BHR DJI DZA EGY IRN IRQ ISR JOR KWT LBN LBY MAR MLT OMN PAK PSE QAT SAU SYR TUN YEM|NAC:BMU CAN USA|SAS:BGD BTN IND LKA MDV NPL|' +
  'SSF:AGO BDI BEN BFA BWA CAF CIV CMR COD COG COM CPV ERI ETH GAB GHA GIN GMB GNB GNQ KEN LBR LSO MDG MLI MOZ MRT MUS MWI NAM NER NGA RWA SDN SEN SLE SOM SSD STP SWZ SYC TCD TGO TZA UGA ZAF ZMB ZWE|' +
  'HIC:ABW AND ARE ASM ATG AUS AUT BEL BGR BHR BHS BMU BRB BRN CAN CHE CHI CHL CRI CUW CYM CYP CZE DEU DNK ESP EST FIN FRA FRO GBR GIB GRC GRL GUM GUY HKG HRV HUN IMN IRL ISL ISR ITA JPN KNA KOR KWT ' +
  'LIE LTU LUX LVA MAC MAF MCO MLT MNP NCL NLD NOR NRU NZL OMN PAN PLW POL PRI PRT PYF QAT ROU RUS SAU SGP SMR SVK SVN SWE SXM SYC TCA TTO URY USA VGB VIR';
var ECON_META_URL = 'https://api.worldbank.org/v2/country?format=json&per_page=400';
var ECON_COLS_FIXED = ['Key', 'Name', 'Kind', 'Figure ID', 'Figure', 'Newest value', 'Newest year', 'Countries in the median', 'IMF forecast'];

function econFig_(k) { for (var i = 0; i < ECON_FIGS.length; i++) if (ECON_FIGS[i].k === k || ECON_FIGS[i].name === k) return ECON_FIGS[i]; return null; }
function econYears_() { var out = []; for (var y = ECON_FROM; y <= thisYear_() + 1; y++) out.push(y); return out; }
function econHistYears_() { var out = []; for (var y = ECON_FROM; y <= thisYear_() - 1; y++) out.push(y); return out; }
function econHeader_() { return ECON_COLS_FIXED.concat(econYears_().map(String)); }
function econMeta_() { try { return JSON.parse(props_().getProperty('ECON_META') || 'null'); } catch (e) { return null; } }
function setEconMeta_(m) { props_().setProperty('ECON_META', JSON.stringify(m)); }
function econRegionKey_(region) { return 'AF_' + region; }
function econRegionName_(region) { return region + ' Africa'; }
function econImfUrl_(code) { return 'https://www.imf.org/external/datamapper/api/v1/' + code; }
function econWbUrl_(code) { return 'https://api.worldbank.org/v2/country/all/indicator/' + code + '?format=json&date=' + (ECON_FROM - 5) + ':' + thisYear_() + '&per_page=20000'; }

/** Which countries are in which group: {iso: [group keys]}, from the World Bank list (or the built-in one). */
function econMembers_(wbList) {
  var reg = {}, hic = {};
  if (wbList) {
    wbList.forEach(function (c) {
      if (!c || !c.id || !c.region || !c.region.id || c.region.id === 'NA' || String(c.region.value || '').trim() === 'Aggregates') return;
      reg[c.id] = c.region.id;
      if (c.incomeLevel && c.incomeLevel.id === 'HIC') hic[c.id] = true;
    });
  } else {
    ECON_FALLBACK.split('|').forEach(function (part) {
      var k = part.slice(0, 3), isos = part.slice(4).split(' ');
      isos.forEach(function (iso) { if (k === 'HIC') hic[iso] = true; else reg[iso] = k; });
    });
  }
  var af = africaIsos_(), g7 = ECON_G7.split(' '), out = {};
  var add = function (iso, k) { (out[iso] = out[iso] || []).push(k); };
  COUNTRIES.forEach(function (c) { add(c[0], 'AFRICA'); add(c[0], econRegionKey_(c[3])); });
  Object.keys(reg).forEach(function (iso) {
    var r = reg[iso];
    if (iso === 'AFG' || iso === 'PAK') r = 'SAS'; // the World Bank moved them to its Middle East region in 2025; most people still call them South Asia
    if (!af[iso] && r !== 'SSF') add(iso, r);
    if (hic[iso]) add(iso, 'HIC');
    if (g7.indexOf(iso) >= 0) add(iso, 'G7');
    add(iso, 'WLD');
  });
  COUNTRIES.forEach(function (c) { if (!reg[c[0]]) add(c[0], 'WLD'); });
  return out;
}

/** Reads the Economy_Data tab: {meta, years, rows: {key: {figK: {v, y, n, fc, h: {year: v}}}}, names: {key: name}}. */
function readEcon_() {
  var out = { meta: econMeta_(), years: [], rows: {}, names: {} };
  var sh = sh_(T.ECONDATA);
  if (!sh || sh.getLastRow() <= L.CONTENT) return out;
  var vals = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, sh.getLastColumn()).getValues();
  var col = {};
  vals[0].forEach(function (h, i) { col[String(h)] = i; });
  if (!('Key' in col)) return out;
  Object.keys(col).forEach(function (h) { if (/^\d{4}$/.test(h)) out.years.push(Number(h)); });
  out.years.sort();
  vals.slice(1).forEach(function (r) {
    var key = String(r[col.Key] || '').trim(), fk = String(r[col['Figure ID']] || '').trim();
    if (!key || !fk) return;
    var h = {};
    out.years.forEach(function (y) { var v = toNum_(r[col[String(y)]]); if (v !== null) h[y] = v; });
    (out.rows[key] = out.rows[key] || {})[fk] = { v: toNum_(r[col['Newest value']]), y: toNum_(r[col['Newest year']]), n: toNum_(r[col['Countries in the median']]),
      fc: toNum_(r[col['IMF forecast']]), h: h };
    out.names[key] = String(r[col.Name] || key);
  });
  return out;
}
function writeEcon_(rows, meta) {
  var sh = sh_(T.ECONDATA);
  if (!sh) return;
  writeTable_(sh, econHeader_(), rows);
  sh.setColumnWidth(2, 200); sh.setColumnWidth(5, 220);
  if (meta) setEconMeta_(meta);
}
/** The value of a figure for a key (a country ISO3 or a group key). */
function econGet_(E, key, k) { return (E.rows[key] && E.rows[key][k]) || null; }

/** Turns a series {iso: {year: rate}} of local money per US$ into the share of value lost over 5 years. */
function econFxLoss_(rates) {
  var out = {};
  Object.keys(rates).forEach(function (iso) {
    var r = rates[iso], s = {};
    Object.keys(r).forEach(function (y) {
      var a = r[Number(y) - 5], b = r[y];
      if (isNum_(a) && isNum_(b) && a > 0 && b > 0) s[y] = round_((1 - a / b) * 100, 1);
    });
    out[iso] = s;
  });
  return out;
}
/** The newest value of a series no older than age years: {v, y} or null. */
function econNewest_(s, age) {
  var Y = thisYear_(), best = null;
  Object.keys(s || {}).forEach(function (y) { y = Number(y); if (y <= Y - 1 && y >= Y - age && isNum_(s[y]) && (best === null || y > best)) best = y; });
  return best === null ? null : { v: s[best], y: best };
}
/** Rows for one figure: the 54 countries, then the median of each group, by year and newest. */
function econRowsFor_(f, series, members) {
  var years = econYears_(), Y = thisYear_(), rows = [];
  var row = function (key, name, kind, newest, n, h) {
    var fc = f.src === 'IMF' && isNum_(h[Y + 1]) ? h[Y + 1] : '';
    return [key, name, kind, f.k, f.name, newest ? round_(newest.v, 2) : '', newest ? newest.y : '', n === null ? '' : n, fc === '' ? '' : round_(fc, 2)]
      .concat(years.map(function (y) { return isNum_(h[y]) ? round_(h[y], 2) : ''; }));
  };
  COUNTRIES.forEach(function (c) {
    var s = series[c[0]] || {};
    rows.push(row(c[0], c[1], 'Country', econNewest_(s, f.age), null, s));
  });
  var groups = {};
  Object.keys(members).forEach(function (iso) { if (series[iso]) members[iso].forEach(function (g) { (groups[g] = groups[g] || []).push(iso); }); });
  var keys = ECON_GROUPS.map(function (g) { return g.k; }).concat(REGIONS.map(econRegionKey_));
  keys.forEach(function (g) {
    var isos = groups[g] || [], h = {};
    var reporting = isos.length, minN = Math.max(2, Math.ceil(reporting * 0.5));
    years.forEach(function (y) {
      var v = isos.map(function (iso) { return series[iso][y]; }).filter(isNum_);
      if (v.length >= minN && (y <= Y - 1 || f.src === 'IMF')) h[y] = median_(v);
    });
    var nv = isos.map(function (iso) { return econNewest_(series[iso], f.age); }).filter(function (x) { return x; });
    var ys = {}, mode = null;
    nv.forEach(function (x) { ys[x.y] = (ys[x.y] || 0) + 1; if (mode === null || ys[x.y] > ys[mode] || (ys[x.y] === ys[mode] && x.y > mode)) mode = x.y; });
    var newest = nv.length ? { v: median_(nv.map(function (x) { return x.v; })), y: mode } : null;
    var grp = ECON_GROUPS.filter(function (q) { return q.k === g; })[0];
    rows.push(row(g, grp ? grp.long : econRegionName_(g.replace(/^AF_/, '')), 'Median', newest, nv.length, h));
  });
  return rows;
}

/** One background step: 5 IMF files, 7 World Bank figures (every country, 1995 on) and the World Bank country list. */
function downloadEcon_(job) {
  var urls = ECON_FIGS.map(function (f) { return f.src === 'IMF' ? econImfUrl_(f.code) : econWbUrl_(f.code); }).concat([ECON_META_URL]);
  var resp = [];
  try { resp = UrlFetchApp.fetchAll(urls.map(function (u) { return { url: u, muteHttpExceptions: true }; })); } catch (e) { resp = []; }
  // the answer as JSON, asked once more if it is missing or not JSON (the World Bank sometimes answers with a web page)
  var jsonOf = function (i) {
    var parse = function (r) {
      if (!r || r.getResponseCode() !== 200) return null;
      try { return JSON.parse(r.getContentText().replace(/^\uFEFF/, '')); } catch (e) { return null; }
    };
    var j = parse(resp[i]);
    if (j) return j;
    try { return parse(UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true })); } catch (e2) { return null; }
  };
  var listJ = jsonOf(urls.length - 1);
  var wbList = Array.isArray(listJ) && Array.isArray(listJ[1]) && listJ[1].length > 150 ? listJ[1] : null;
  var members = econMembers_(wbList);
  var old = readEcon_(), oldMeta = old.meta || {}, keepOld = oldMeta.mode === 'REAL';
  var oldRows = {};
  if (keepOld) {
    var osh = sh_(T.ECONDATA);
    osh.getRange(L.CONTENT + 1, 1, osh.getLastRow() - L.CONTENT, osh.getLastColumn()).getValues().forEach(function (r) {
      (oldRows[r[3]] = oldRows[r[3]] || []).push(r);
    });
  }
  var width = econHeader_().length, oldHead = keepOld ? sh_(T.ECONDATA).getRange(L.CONTENT, 1, 1, sh_(T.ECONDATA).getLastColumn()).getValues()[0].map(String) : [];
  var reshape = function (r) { // an old row in the new column layout (the years move on)
    var h = econHeader_();
    return h.map(function (name) { var i = oldHead.indexOf(name); return i >= 0 ? r[i] : ''; });
  };
  var rows = [], ok = 0, problems = [];
  ECON_FIGS.forEach(function (f, i) {
    var series = {};
    try {
      var j = jsonOf(i);
      if (!j) throw new Error('no answer');
      if (f.src === 'IMF') {
        var vals = j.values && j.values[f.code];
        if (!vals) throw new Error('answer not understood');
        Object.keys(vals).forEach(function (iso) {
          if (!members[iso]) return; // regions and groups are not in the country list
          var s = {};
          Object.keys(vals[iso]).forEach(function (y) { var v = toNum_(vals[iso][y]); if (v !== null && Number(y) >= ECON_FROM) s[y] = v; });
          series[iso] = s;
        });
      } else {
        if (!Array.isArray(j) || !Array.isArray(j[1])) throw new Error('answer not understood');
        j[1].forEach(function (r) {
          var iso = r.countryiso3code, v = toNum_(r.value);
          if (!members[iso] || v === null) return;
          (series[iso] = series[iso] || {})[Number(r.date)] = v;
        });
        if (f.k === 'FX5') series = econFxLoss_(series);
      }
      var n = Object.keys(series).filter(function (iso) { return Object.keys(series[iso]).length; }).length;
      if (n < 50) throw new Error('only ' + n + ' countries');
      rows = rows.concat(econRowsFor_(f, series, members));
      ok++;
    } catch (e) {
      problems.push(f.name + ': ' + e.message);
      if (oldRows[f.k]) rows = rows.concat(oldRows[f.k].map(reshape)); // keep the last good figures
    }
  });
  rows.forEach(function (r) { while (r.length < width) r.push(''); });
  var msg = (problems.length ? problems.length + ' of ' + ECON_FIGS.length + ' figures failed' + (keepOld ? ', older values kept' : '') + ': ' + problems.join('; ') : '') +
    (wbList ? '' : (problems.length ? '. ' : '') + 'World Bank country list not reached: built-in regions used');
  if (!ok && !keepOld) { writeEcon_([], { mode: 'FAILED', when: nowText_(), n: 0, msg: msg.slice(0, 400) }); }
  else if (!ok) { oldMeta.msg = ('Refresh failed, older figures kept: ' + msg).slice(0, 400); setEconMeta_(oldMeta); }
  else writeEcon_(rows, { mode: 'REAL', when: nowText_(), n: ok, msg: msg.slice(0, 400), list: wbList ? 'World Bank' : 'built-in' });
  if (problems.length) { jobError_(job, 'Economy figures: ' + problems.join('; ').slice(0, 300)); log_(job ? job.name : 'download', 'Economy figures: ' + problems.join('; ').slice(0, 300)); }
  if (ok) log_(job ? job.name : 'download', 'Economy: ' + ok + ' of ' + ECON_FIGS.length + ' figures, groups from the ' + (wbList ? 'World Bank list' : 'built-in list') + '.');
}

/** SAMPLE economy figures (invented): the 54 countries and the group medians. */
function writeSampleEcon_() {
  var base = { GROW: [4, 3], GDPPC: [2000, 1800], INFL: [7, 6], UNEM: [8, 6], VULN: [65, 20], LEND: [13, 6], DEBT: [55, 30], TRADE: [-5, 8], CA: [-4, 6], FX5: [25, 30], PROD: [12000, 9000], RES: [4, 3] };
  var rich = { GROW: 1.8, GDPPC: 45000, INFL: 3, UNEM: 5, VULN: 8, LEND: 5, DEBT: 65, TRADE: 1, CA: 1, FX5: 3, PROD: 95000, RES: 6 };
  var years = econYears_(), Y = thisYear_(), rows = [];
  ECON_FIGS.forEach(function (f) {
    var b = base[f.k];
    var mk = function (key, name, kind, centre, spread, n) {
      var rnd = rng_('econ|' + f.k + '|' + key), lvl = centre + (rnd() - 0.5) * spread, h = {};
      years.forEach(function (y) { if (f.k === 'FX5' && y < ECON_FROM + 5) return; h[y] = round_(lvl * (f.k === 'GDPPC' || f.k === 'PROD' ? (0.6 + 0.4 * (y - ECON_FROM) / (Y - ECON_FROM)) : 1) + (rnd() - 0.5) * spread * 0.3, 2); });
      if (f.src !== 'IMF') { delete h[Y]; delete h[Y + 1]; }
      var r = [key, name, kind, f.k, f.name, h[Y - 1], Y - 1, n === null ? '' : n, f.src === 'IMF' ? h[Y + 1] : ''];
      return r.concat(years.map(function (y) { return isNum_(h[y]) ? h[y] : ''; }));
    };
    COUNTRIES.forEach(function (c) { rows.push(mk(c[0], c[1], 'Country', b[0], b[1] * 2, null)); });
    ECON_GROUPS.forEach(function (g) {
      var richG = ['ECS', 'NAC', 'HIC', 'G7'].indexOf(g.k) >= 0;
      rows.push(mk(g.k, g.long, 'Median', g.k === 'AFRICA' ? b[0] : (richG ? rich[f.k] : (b[0] + rich[f.k]) / 2), Math.abs(b[1]) * 0.2, 20));
    });
    REGIONS.forEach(function (r) { rows.push(mk(econRegionKey_(r), econRegionName_(r), 'Median', b[0], Math.abs(b[1]) * 0.4, 10)); });
  });
  writeEcon_(rows, { mode: 'SAMPLE', when: nowText_(), n: ECON_FIGS.length, msg: 'Invented practice numbers' });
}

// ---------- Reading the figures ----------
/** A figure in words: "6.1%", "$2,547", "3.4 months". */
function econVal_(f, v) {
  if (!isNum_(v)) return '-';
  if (f.fmt === 'usd') return '$' + Math.round(v).toLocaleString('en-US');
  if (f.k === 'RES') return v.toFixed(1) + ' months';
  return (Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v)) + '%';
}
/** -1 worse than both medians, 0 between, 1 at or better than both (Africa and high-income). */
function econSignal_(f, v, af, hic) {
  if (!isNum_(v)) return null;
  var better = function (m) { return isNum_(m) && (f.dir > 0 ? v >= m : v <= m); };
  var known = [af, hic].filter(isNum_).length;
  if (!known) return null;
  var n = (better(af) ? 1 : 0) + (better(hic) ? 1 : 0);
  return n === known ? 1 : (n === 0 ? -1 : 0);
}
function econSignalText_(s) { return s === 1 ? 'Better than Africa and rich countries' : (s === 0 ? 'Between Africa and rich countries' : (s === -1 ? 'Worse than both' : 'No figure')); }

/** The plain reading of a country's economy: {verdict, lines: [{fig, text, tone}]}. tone: good, warn, bad. */
function econReading_(E, c, G) {
  var iso = c.iso, v = function (k) { var x = econGet_(E, iso, k); return x && isNum_(x.v) ? x.v : null; };
  var yr = function (k) { var x = econGet_(E, iso, k); return x && x.y ? ' (' + x.y + ')' : ''; };
  var af = function (k) { var x = econGet_(E, 'AFRICA', k); return x ? x.v : null; };
  var hi = function (k) { var x = econGet_(E, 'HIC', k); return x ? x.v : null; };
  var F = function (k, x) { return econVal_(econFig_(k), x); };
  var lines = [], good = [], bad = [];
  var add = function (k, text, tone) { lines.push({ fig: econFig_(k).short, text: text, tone: tone }); };
  var g = v('GROW'), pcg = null;
  var grow = G && G.byIso && G.byIso[iso];
  if (grow && grow.wb && grow.wb.PCG && isNum_(grow.wb.PCG.v)) pcg = grow.wb.PCG.v;
  if (isNum_(g)) {
    var gw = g >= 5 ? 'growing fast' : (g >= 3 ? 'growing steadily' : (g >= 0 ? 'growing slowly' : 'shrinking'));
    add('GROW', 'The economy is ' + gw + ': ' + F('GROW', g) + yr('GROW') + ' against ' + F('GROW', af('GROW')) + ' for the middle African country and ' + F('GROW', hi('GROW')) + ' in rich countries.' +
      (isNum_(pcg) ? ' Per person: ' + F('GROW', pcg) + (pcg < 1 ? ', so most of the growth goes to more people, not richer people.' : '.') : ''), g >= 3 ? 'good' : (g >= 0 ? 'warn' : 'bad'));
    if (g >= 3) good.push('growing (' + F('GROW', g) + ')');
  }
  var pc = v('GDPPC');
  if (isNum_(pc)) {
    var band = pc < 1150 ? 'low-income' : (pc < 4500 ? 'lower-middle-income' : (pc < 14000 ? 'upper-middle-income' : 'high-income'));
    add('GDPPC', 'Each person produces about ' + F('GDPPC', pc) + ' a year' + yr('GDPPC') + ', a ' + band + ' level (rich countries: ' + F('GDPPC', hi('GDPPC')) + '). ' +
      (pc < 1150 ? 'Most people buy only basics: sell small packs at low prices.' : (pc < 4500 ? 'A growing group can buy more than basics in towns.' : 'There is a real middle class for branded goods and services.')), pc >= 4500 ? 'good' : 'warn');
  }
  var inf = v('INFL');
  if (isNum_(inf)) {
    var iw = inf < 0 ? 'falling' : (inf <= 5 ? 'stable' : (inf <= 10 ? 'rising' : (inf <= 20 ? 'rising fast' : 'rising very fast')));
    add('INFL', 'Prices are ' + iw + ': ' + F('INFL', inf) + ' a year' + yr('INFL') + '. ' + (inf > 10 ? 'Wages and savings lose value; people buy in small amounts and cheaper brands.' :
      (inf < 0 ? 'Falling prices can mean weak demand.' : 'Businesses can plan prices for months ahead.')), inf > 10 ? 'bad' : (inf > 5 || inf < 0 ? 'warn' : 'good'));
    if (inf > 10) bad.push('fast-rising prices (' + F('INFL', inf) + ')'); else if (inf >= 0 && inf <= 5) good.push('stable prices');
  }
  var un = v('UNEM'), vu = v('VULN');
  if (isNum_(un) || isNum_(vu)) {
    add('VULN', (isNum_(un) ? 'Unemployment is ' + F('UNEM', un) + yr('UNEM') : 'No unemployment figure') + (isNum_(vu) ? ', and ' + F('VULN', vu) + ' of workers work for themselves or in the family' + yr('VULN') +
      (vu >= 60 ? ': most work is informal, so the low unemployment figure hides how few people have a steady wage.' : '.') : '.'),
      (isNum_(un) && un >= 15) || (isNum_(vu) && vu >= 60) ? 'bad' : ((isNum_(un) && un >= 8) || (isNum_(vu) && vu >= 40) ? 'warn' : 'good'));
    if (isNum_(un) && un >= 15) bad.push('high unemployment (' + F('UNEM', un) + ')');
    if (isNum_(vu) && vu >= 60) bad.push('mostly informal work (' + F('VULN', vu) + ')');
  }
  var ld = v('LEND');
  if (isNum_(ld)) {
    add('LEND', 'Bank loans cost ' + F('LEND', ld) + ' a year' + yr('LEND') + (isNum_(inf) ? ' (' + (ld - inf >= 0 ? (ld - inf).toFixed(0) + ' points above' : (inf - ld).toFixed(0) + ' points below') + ' inflation)' : '') + '. ' +
      (ld >= 15 ? 'Few small firms can borrow at this rate: start with little capital, rent or lease equipment.' : (ld >= 10 ? 'Borrowing is possible for businesses with good margins.' : 'Borrowing is fairly cheap.')), ld >= 15 ? 'bad' : (ld >= 10 ? 'warn' : 'good'));
    if (ld >= 15) bad.push('expensive loans (' + F('LEND', ld) + ')');
  }
  var db = v('DEBT');
  if (isNum_(db)) {
    add('DEBT', 'Government debt is ' + F('DEBT', db) + ' of a year\'s output' + yr('DEBT') + ' (' + (db >= 90 ? 'very high' : (db >= 70 ? 'high' : (db >= 40 ? 'moderate' : 'low'))) + '; middle African country ' + F('DEBT', af('DEBT')) + '). ' +
      (db >= 70 ? 'Expect new taxes, spending cuts and late payments to government suppliers.' : 'The government has some room to spend on roads, power and schools.'), db >= 70 ? 'bad' : (db >= 40 ? 'warn' : 'good'));
    if (db >= 70) bad.push('high government debt (' + F('DEBT', db) + ')');
  }
  var tb = v('TRADE'), ca = v('CA');
  if (isNum_(tb) || isNum_(ca)) {
    var t0 = isNum_(tb) ? tb : ca;
    add('TRADE', (isNum_(tb) ? 'Trade balance ' + F('TRADE', tb) + ' of output' + yr('TRADE') : '') + (isNum_(tb) && isNum_(ca) ? '; ' : '') + (isNum_(ca) ? 'current account ' + F('CA', ca) + yr('CA') : '') + '. ' +
      (t0 <= -5 ? 'The country buys much more from abroad than it sells: room to make some of those imports at home.' : (t0 >= 3 ? 'It sells more abroad than it buys (often oil, metals or crops).' : 'Exports and imports are about even.')), t0 <= -5 ? 'warn' : 'good');
  }
  var fx = v('FX5');
  if (isNum_(fx)) {
    add('FX5', (fx > 0 ? 'The currency lost ' + F('FX5', fx) + ' of its value against the US$ in 5 years' : 'The currency held its value against the US$ over 5 years') + yr('FX5') + '. ' +
      (fx >= 30 ? 'Imports get dearer in local money every year; exporters and local producers gain.' : 'Import prices are fairly predictable.'), fx >= 30 ? 'bad' : (fx >= 10 ? 'warn' : 'good'));
    if (fx >= 30) bad.push('a falling currency (' + F('FX5', fx) + ' lost in 5 years)'); else if (fx < 10) good.push('a steady currency');
  }
  var pr = v('PROD');
  if (isNum_(pr)) {
    var ratio = isNum_(hi('PROD')) && pr > 0 ? hi('PROD') / pr : null;
    add('PROD', 'One worker produces about ' + F('PROD', pr) + ' a year' + yr('PROD') + (ratio ? ', ' + (ratio >= 1.5 ? Math.round(ratio) + ' times less than in rich countries' : 'close to rich countries') : '') +
      '. ' + (ratio && ratio >= 3 ? 'Simple machines, tools, power and training can multiply output.' : ''), ratio && ratio >= 5 ? 'warn' : 'good');
  }
  var rs = v('RES');
  if (isNum_(rs)) {
    add('RES', 'Reserves cover ' + F('RES', rs) + ' of imports' + yr('RES') + '. ' + (rs < 3 ? 'Under 3 months: dollars can run short, imports can be limited and the currency can fall.' :
      (rs < 6 ? 'Enough for normal times.' : 'A good cushion against shocks.')), rs < 3 ? 'bad' : (rs < 6 ? 'warn' : 'good'));
    if (rs < 3) bad.push('low reserves (' + F('RES', rs) + ')');
  }
  // the verdict: what the figures say together
  var verdict;
  if (!lines.length) verdict = 'No economic figures for ' + c.name + ' yet.';
  else {
    var head = isNum_(g) ? (g >= 3 ? 'Growing (' + F('GROW', g) + ' a year)' : (g >= 0 ? 'Growing slowly (' + F('GROW', g) + ' a year)' : 'Shrinking (' + F('GROW', g) + ' a year)')) : 'No growth figure';
    var list = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; };
    var rest = bad.length ? ', but with ' + list(bad.slice(0, 3)) + '.' : (good.length > 1 ? ', with ' + good.slice(1, 3).join(' and ') + '.' : '.');
    var tail = '';
    if (isNum_(g) && g >= 3 && ((isNum_(inf) && inf > 10) || (isNum_(vu) && vu >= 60) || (isNum_(pcg) && pcg < 1))) tail = ' Growth may not reach ordinary people yet.';
    else if (isNum_(g) && g < 3 && isNum_(pcg) && pcg < 0) tail = ' Income per person is falling.';
    else if (!bad.length) tail = ' A stable economy by African standards.';
    verdict = head + rest + tail;
  }
  return { verdict: verdict, lines: lines, bad: bad, good: good };
}

/** Business ideas and cautions from the economy, in the Business_Ideas format. */
function econIdeas_(E, c) {
  var iso = c.iso, out = [], v = function (k) { var x = econGet_(E, iso, k); return x && isNum_(x.v) ? x.v : null; };
  var y = function (k) { var x = econGet_(E, iso, k); return x && x.y ? ' (' + x.y + ')' : ''; };
  var F = function (k, x) { return econVal_(econFig_(k), x); };
  var med = function (g, k) { var x = econGet_(E, g, k); return x ? x.v : null; };
  var add = function (k, o) { o.k = k; o.sizeText = o.sizeText || ''; o.size = null; o.page = 'Economy'; out.push(o); };
  var inf = v('INFL'), fx = v('FX5'), tb = v('TRADE'), ca = v('CA'), un = v('UNEM'), vu = v('VULN'), ld = v('LEND'), db = v('DEBT'), pr = v('PROD'), rs = v('RES'), g = v('GROW'), pc = v('GDPPC');
  if (isNum_(inf) && inf >= 10) add('ECON', { title: 'Everyday needs in small packs, made or packed locally', sizeText: 'inflation ' + F('INFL', inf),
    shows: 'Prices rise ' + F('INFL', inf) + ' a year' + y('INFL') + '; the middle African country ' + F('INFL', med('AFRICA', 'INFL')) + '.',
    assume: 'When prices rise fast, families cut other spending first and buy food, soap and fuel in small amounts; goods made locally change price less than imports.',
    check: 'Which prices you can pass on and how often, the cost of packaging, and whether your inputs are imported.' });
  if ((isNum_(fx) && fx >= 25) || (isNum_(tb) && tb <= -5) || (isNum_(ca) && ca <= -5)) add('ECON', { title: 'Make at home what the country now imports', sizeText: isNum_(tb) ? 'trade balance ' + F('TRADE', tb) : '',
    shows: (isNum_(fx) ? 'The currency lost ' + F('FX5', fx) + ' in 5 years' + y('FX5') : '') + (isNum_(fx) && (isNum_(tb) || isNum_(ca)) ? '; ' : '') +
      (isNum_(tb) ? 'trade balance ' + F('TRADE', tb) + ' of output' + y('TRADE') : (isNum_(ca) ? 'current account ' + F('CA', ca) + y('CA') : '')) + '.',
    assume: 'A weaker currency and a big import bill make imported goods dearer in local money, so local products win on price.',
    check: 'Which imports are biggest (Country_Profile, Suppliers), whether your machines and inputs are imported too, and import duties.' });
  if (isNum_(fx) && fx >= 25) add('ECON', { title: 'Export: sell abroad and earn dollars', sizeText: F('FX5', fx) + ' currency loss',
    shows: 'The currency lost ' + F('FX5', fx) + ' of its value against the US$ in 5 years' + y('FX5') + ': local wages and costs are cheaper in dollars.',
    assume: 'Buyers abroad pay in dollars while costs are in local money; a falling currency raises the margin.',
    check: 'Export rules, whether export dollars must be changed into local money, transport costs, and quality standards abroad (see Value_Ladder).' });
  if ((isNum_(vu) && vu >= 60) || (isNum_(un) && un >= 10)) add('ECON', { title: 'Labour-heavy work and paid training', sizeText: isNum_(vu) ? F('VULN', vu) + ' informal work' : '',
    shows: (isNum_(un) ? 'Unemployment ' + F('UNEM', un) + y('UNEM') : '') + (isNum_(un) && isNum_(vu) ? '; ' : '') + (isNum_(vu) ? F('VULN', vu) + ' of workers work for themselves or in the family' + y('VULN') : '') + '.',
    assume: 'Many people want steady paid work: a business that trains and employs them (sewing, food processing, assembly, building) finds workers at local wages, and governments and donors often pay part of the training.',
    check: 'Skills available, labour law and minimum wage, and government or donor job programmes.' });
  if (isNum_(vu) && vu >= 60) add('ECON', { title: 'Services for informal traders: mobile payments, small loans, savings', sizeText: F('VULN', vu) + ' informal work',
    shows: F('VULN', vu) + ' of workers are self-employed or family workers' + y('VULN') + '.',
    assume: 'Informal traders have few bank services and pay high fees; small, reliable services (payments, stock loans, savings groups, shared stalls) win them.',
    check: 'Mobile money rules, licences for lending, and how others in the market are doing.' });
  if (isNum_(ld) && ld >= 12) add('ECON', { title: 'Equipment hire, leasing and pay-as-you-go', sizeText: 'loans at ' + F('LEND', ld),
    shows: 'Bank loans cost ' + F('LEND', ld) + ' a year' + y('LEND') + '; rich countries ' + F('LEND', med('HIC', 'LEND')) + '.',
    assume: 'Small firms and farmers cannot pay this interest; they will rent a machine, a solar system or a vehicle and pay in small amounts instead of buying it.',
    check: 'How customers repay (mobile money), the deposit, and how to take back equipment that is not paid for.' });
  if (isNum_(pr) && isNum_(med('HIC', 'PROD')) && pr > 0 && med('HIC', 'PROD') / pr >= 3) add('ECON', { title: 'Machines, tools and repair that raise output per worker', sizeText: F('PROD', pr) + ' per worker',
    shows: 'One worker produces ' + F('PROD', pr) + ' a year' + y('PROD') + ', about ' + Math.round(med('HIC', 'PROD') / pr) + ' times less than in rich countries (' + F('PROD', med('HIC', 'PROD')) + ').',
    assume: 'Simple machines (mills, pumps, tillers, sewing machines, cold rooms) and repair services multiply what one person produces; owners pay for them from the extra output.',
    check: 'Electricity, spare parts and mechanics, and whether buyers can pay or need to rent (see the idea above).' });
  if (isNum_(g) && g >= 5 && isNum_(pc) && pc >= 1500) add('ECON', { title: 'A growing middle class: shops, homes, transport, phones', sizeText: 'growth ' + F('GROW', g),
    shows: 'Growth ' + F('GROW', g) + y('GROW') + ' and ' + F('GDPPC', pc) + ' per person.',
    assume: 'Fast growth with incomes above basics raises spending on better food, homes, transport and phones, mostly in towns.',
    check: 'Whether growth reaches households (growth per person, Growth_Ranking) or stays in mines and oil.' });
  if (isNum_(db) && db >= 70) add('CAUTION', { title: 'High government debt: do not rely on government contracts', sizeText: 'debt ' + F('DEBT', db),
    shows: 'Government debt is ' + F('DEBT', db) + ' of a year\'s output' + y('DEBT') + '; the middle African country ' + F('DEBT', med('AFRICA', 'DEBT')) + '.',
    assume: 'Governments with high debt pay suppliers late, raise taxes and cut spending.',
    check: 'Ministries\' payment record, new taxes in the next budget, and whether there is an IMF programme.' });
  if (isNum_(rs) && rs < 3) add('CAUTION', { title: 'Few dollars in the central bank: imports can be limited', sizeText: F('RES', rs) + ' of imports',
    shows: 'Reserves cover only ' + F('RES', rs) + ' of imports' + y('RES') + '.',
    assume: 'With reserves under 3 months, governments ration dollars, delay import payments or let the currency fall.',
    check: 'Hold more stock, buy local inputs, agree prices in local money with suppliers, and export to earn dollars.' });
  return out;
}

// ---------- The page ----------
function renderEcon_() {
  var sh = sh_(T.ECON);
  var pv = pickerValues_(sh);
  var c = null;
  countries_().forEach(function (x) { if (x.name === pv[0]) c = x; });
  var f = econFig_(pv[1]) || econFig_(ECON_DEF_FIG);
  var E = readEcon_(), meta = E.meta || {};
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!Object.keys(E.rows).length) {
    C.text('No economy figures yet. Use menu "' + APP.menu + '" > 2. Download real data, or > Download growth, ladder, car, skills and economy data only.', 'redtext');
    C.flush(); setNow_(sh, 'no economy figures on the Economy_Data tab yet.', false); return;
  }
  if (!c) c = countries_()[0];
  var G = readGrowth_();
  var regKey = econRegionKey_(c.region), regName = econRegionName_(c.region);
  var src = (meta.mode === 'SAMPLE' ? 'SAMPLE: invented practice numbers. ' : '') + 'Sources: IMF World Economic Outlook (growth, GDP per person, inflation, government debt, current account; ' +
    'with forecasts) and World Bank World Development Indicators (jobs, lending rate, trade, exchange rate, productivity, reserves)' + (meta.when ? ', downloaded ' + meta.when : '') + '. ' +
    'Regions and the high-income list: ' + (meta.list === 'built-in' ? 'built-in World Bank list (2025)' : 'World Bank') + '.' + (meta.msg && meta.mode !== 'SAMPLE' ? ' Problems: ' + meta.msg : '');
  C.text(src, meta.mode === 'SAMPLE' ? 'redtext' : 'note', 140);
  var RD = econReading_(E, c, G);
  C.text(c.name.toUpperCase() + ': ' + RD.verdict, 'big', 120);

  // ---- A. The figures ----
  var Y = thisYear_();
  C.blank();
  C.text('A. ' + c.name.toUpperCase() + ' IN 12 ECONOMIC FIGURES, AGAINST THE MEDIAN OF AFRICA, ' + regName.toUpperCase() + ' AND THE RICH COUNTRIES', 'h2');
  var h = C.line(['Figure', '', c.name, 'Year', 'IMF forecast ' + (Y + 1), 'Africa', regName, 'High-income countries', 'G7', 'World', 'Signal', 'What it measures']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 1, 1, 2); C.merge(h, 12, 1, L.WIDTH - 11); C.height(h, 48);
  ECON_FIGS.forEach(function (q) {
    var x = econGet_(E, c.iso, q.k), m = function (k) { var z = econGet_(E, k, q.k); return z ? econVal_(q, z.v) : '-'; };
    var afv = econGet_(E, 'AFRICA', q.k), hv = econGet_(E, 'HIC', q.k);
    var s = econSignal_(q, x ? x.v : null, afv ? afv.v : null, hv ? hv.v : null);
    var r = C.line([q.name + (q.core ? '' : ' (helps read the others)'), '', x ? econVal_(q, x.v) : '-', x && x.y ? String(x.y) : '-', q.src === 'IMF' && x && isNum_(x.fc) ? econVal_(q, x.fc) : '-',
      m('AFRICA'), m(regKey), m('HIC'), m('G7'), m('WLD'), econSignalText_(s), q.means]);
    C.merge(r, 1, 1, 2); C.merge(r, 12, 1, L.WIDTH - 11); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 48); C.fmt('text', r, 3, 1, 8);
    if (s !== null) C.style(s === 1 ? 'green' : (s === 0 ? 'amber' : 'red'), r, 3);
    if (q.k === f.k) C.style('bold', r, 1);
  });
  C.text('Each comparison is a median: the middle country of the group, so one big country does not pull it. Green = at or better than both the African and the high-income median; ' +
    'amber = better than one of them; red = worse than both. "Better" means lower for inflation, unemployment, interest, debt and currency loss.', 'note', 150);

  // ---- B. The continents ----
  C.blank();
  C.text('B. HOW ' + c.name.toUpperCase() + ' COMPARES WITH THE CONTINENTS (median of each region, newest year)', 'h2');
  var cols = [{ k: c.iso, n: c.name }, { k: regKey, n: regName }].concat(ECON_GROUPS.map(function (g) { return { k: g.k, n: g.name }; }));
  h = C.line(['Figure'].concat(cols.map(function (x) { return x.n; })));
  C.style('head', h, 1, 1, L.WIDTH); C.style('wrap', h, 1, 1, L.WIDTH); C.height(h, 48);
  ECON_FIGS.forEach(function (q) {
    var r = C.line([q.short].concat(cols.map(function (x) { var z = econGet_(E, x.k, q.k); return z ? econVal_(q, z.v) : '-'; })));
    C.fmt('text', r, 2, 1, cols.length);
    if (q.k === f.k) C.style('bold', r, 1, 1, cols.length + 1);
  });
  C.text('Europe and Central Asia includes Russia, Turkiye and Central Asia; the Middle East leaves out the North African countries (they are in Africa); South Asia includes Afghanistan and Pakistan. ' +
    'High-income countries: the World Bank\'s list (about 85 countries, including Seychelles). The G7 are the seven largest rich economies.', 'note', 150);

  // ---- C. The reading ----
  C.blank();
  C.text('C. WHAT THE FIGURES SAY ABOUT ' + c.name.toUpperCase() + ' (one figure alone rarely tells the whole story)', 'h2');
  RD.lines.forEach(function (l) {
    var r = C.line([l.fig, '', l.text]);
    C.merge(r, 1, 1, 2); C.merge(r, 3, 1, L.WIDTH - 2); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34);
    C.style(l.tone === 'good' ? 'green' : (l.tone === 'warn' ? 'amber' : 'red'), r, 1);
  });
  var vr = C.text('Together: ' + RD.verdict, 'bold', 150);

  // ---- D. Business ideas ----
  C.blank();
  C.text('D. BUSINESS IDEAS FROM ' + c.name.toUpperCase() + '\'S ECONOMY (each rests on an assumption: check it first)', 'h2');
  var ideas = econIdeas_(E, c);
  if (ideas.length) {
    h = C.line(['Idea', '', '', 'What the data shows', '', '', 'Assumption behind it', '', '', '', 'What to check first', '', '', '']);
    C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 1, 1, 3); C.merge(h, 4, 1, 3); C.merge(h, 7, 1, 4); C.merge(h, 11, 1, 4);
    ideas.forEach(function (o) {
      var r = C.line([(o.k === 'CAUTION' ? 'CAUTION: ' : '') + o.title, '', '', o.shows, '', '', o.assume, '', '', '', o.check, '', '', '']);
      C.merge(r, 1, 1, 3); C.merge(r, 4, 1, 3); C.merge(r, 7, 1, 4); C.merge(r, 11, 1, 4); C.style('wrap', r, 1, 1, L.WIDTH);
      C.height(r, Math.min(200, Math.max(48, 17 * Math.ceil(Math.max(o.assume.length, o.check.length, o.shows.length * 1.3) / 55))));
      C.style(o.k === 'CAUTION' ? 'red' : 'green', r, 1);
    });
  } else C.text('No economy idea stands out for ' + c.name + ': its figures are close to the African middle. See Business_Ideas for ideas from trade, food, cars and skills.', 'note', 150);
  C.text('These ideas also appear on Business_Ideas (theme "' + ideaTheme_('ECON').name + '"). They are hypotheses to test with customers and suppliers, not investment advice.', 'note', 150);

  // ---- E. All African countries for the chosen figure ----
  C.blank();
  C.text('E. ALL AFRICAN COUNTRIES: ' + f.name.toUpperCase() + ' (' + (f.dir > 0 ? 'highest' : 'lowest') + ' first; change the figure at the top)', 'h2');
  h = C.line(['#', 'Country', '', 'Value', 'Year', 'IMF forecast ' + (Y + 1), 'Signal']);
  C.style('head', h, 1, 1, 7); C.merge(h, 2, 1, 2);
  var afv0 = econGet_(E, 'AFRICA', f.k), hv0 = econGet_(E, 'HIC', f.k);
  var list = COUNTRIES.map(function (q) { return { iso: q[0], name: q[1], x: econGet_(E, q[0], f.k) }; }).filter(function (q) { return q.x && isNum_(q.x.v); })
    .sort(function (a, b) { return f.dir > 0 ? b.x.v - a.x.v : a.x.v - b.x.v; });
  list.forEach(function (q, i) {
    var s = econSignal_(f, q.x.v, afv0 ? afv0.v : null, hv0 ? hv0.v : null);
    var r = C.line([i + 1, q.name, '', econVal_(f, q.x.v), String(q.x.y || '-'), f.src === 'IMF' && isNum_(q.x.fc) ? econVal_(f, q.x.fc) : '-', econSignalText_(s)]);
    C.merge(r, 2, 1, 2); C.fmt('text', r, 4, 1, 3);
    if (s !== null) C.style(s === 1 ? 'green' : (s === 0 ? 'amber' : 'red'), r, 4);
    if (q.iso === c.iso) C.style('bold', r, 1, 1, 7);
  });
  var miss = COUNTRIES.length - list.length;
  if (miss) C.text(miss + ' African countries have no recent figure for this.', 'note');

  // ---- F. How to read ----
  C.blank();
  C.text('F. HOW TO READ THIS PAGE', 'h2');
  ['Leading figures hint at where the economy is going (lending rate, reserves); coincident figures show today (growth, trade, currency); lagging figures confirm what already happened (inflation, unemployment, debt, output per worker). ' +
    'Each figure\'s kind: ' + ECON_FIGS.map(function (q) { return q.short + ' ' + q.when.toLowerCase(); }).join(', ') + '.',
    'Example: growth 3.5%, inflation 8%, unemployment 12% and debt 95% of output mean the economy grows, but prices rise fast, many people have no job and the government owes a lot: growth does not yet mean better lives.',
    'Most figures are one or two years old. The IMF forecast is a forecast: it is often revised.',
    'Unemployment is low in many African countries because most people cannot afford to be without work: they work informally. Read it next to vulnerable work.',
    'Consumer and business confidence and the purchasing managers\' index are measured in only a few African countries, so foreign currency reserves are used instead.',
    'Nothing on this page changes a score.'
  ].forEach(function (t) { C.text(t, null, 150); });
  C.flush();

  // ---- chart data (to the right of the page) ----
  var lab = function (k, n) { return chartLabel_(n); };
  var bars = [{ n: c.name + ' (this country)', k: c.iso }, { n: regName, k: regKey }].concat(ECON_GROUPS.map(function (g) { return { n: g.name, k: g.k }; }));
  var bd = bars.map(function (b) { var z = econGet_(E, b.k, f.k); return [lab(b.k, b.n), z && isNum_(z.v) ? round_(z.v, f.fmt === 'usd' ? 0 : 1) : '', z && z.y ? z.y : null]; })
    .filter(function (r) { return r[1] !== ''; }).sort(function (a, b) { return b[1] - a[1]; });
  var cy = econGet_(E, c.iso, f.k), byear = cy && cy.y ? cy.y : (bd[0] ? bd[0][2] : Y - 1);
  var chart = [[f.short, f.unit]].concat(bd.map(function (r) { return [r[0], r[1]]; }));
  while (chart.length < ECON_BARS + 1) chart.push(['', '']);
  var fmtC = f.fmt === 'usd' ? CHART_FORMATS.usd0 : (f.k === 'RES' ? CHART_FORMATS.dec1 : CHART_FORMATS.pct);
  sh.getRange(L.CONTENT, L.CHART_COL, ECON_BARS + 1, 2).setValues(chart.slice(0, ECON_BARS + 1)).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, ECON_BARS, 1).setNumberFormat(fmtC);
  var vals0 = bd.map(function (r) { return r[1]; });
  styleChart_(sh, 0, { title: econChartTitle_(f.short + ', ' + byear + ': ' + c.name + ' vs the world', f.unit),
    source: f.src === 'IMF' ? 'IMF WEO; regions are medians' : 'World Bank; regions are medians',
    series: [{ color: CHART_COLORS.main }], max: Math.max(0, Math.max.apply(null, vals0.concat([0]))), min: Math.min(0, Math.min.apply(null, vals0.concat([0]))), horizontal: true });
  // line chart: the country, Africa and the high-income countries since 2000
  var hy = econHistYears_();
  var sc = econGet_(E, c.iso, f.k), sa = econGet_(E, 'AFRICA', f.k), shi = econGet_(E, 'HIC', f.k);
  var line = [['Year', c.name, 'Africa (median)', 'High-income (median)']];
  var first = null, last = null, lo = 0;
  hy.forEach(function (yy) {
    var p = function (s) { return s && isNum_(s.h[yy]) ? round_(s.h[yy], 2) : ''; };
    var r = [String(yy), p(sc), p(sa), p(shi)];
    if (r[1] !== '' || r[2] !== '' || r[3] !== '') { if (first === null) first = yy; last = yy; }
    [r[1], r[2], r[3]].forEach(function (x) { if (x !== '' && x < lo) lo = x; });
    line.push(r);
  });
  sh.getRange(L.CONTENT, L.CHART_COL + 3, line.length, 4).setValues(line).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 3, line.length - 1, 1).setNumberFormat('@');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 4, line.length - 1, 3).setNumberFormat(fmtC);
  styleChart_(sh, 1, { title: econChartTitle_(f.short + ', ' + (first || ECON_FROM) + '-' + (last || Y - 1) + ': ' + c.name + ' and the medians', f.unit),
    source: f.src === 'IMF' ? 'IMF World Economic Outlook' : 'World Bank WDI',
    series: [{ color: CHART_COLORS.country }, { color: CHART_COLORS.africa, dashed: true }, { color: CHART_COLORS.world, dashed: true }], line: true });
  setNow_(sh, c.name + ': ' + RD.verdict.replace(/\.$/, '') + '. Charts: ' + f.short.toLowerCase() + ' compared with the continents, and since ' + (first || ECON_FROM) + ' (to the right of the page).');
}
var ECON_BARS = 12; // bars on the comparison chart: the country, its African region and the 10 groups
/** A chart title under 70 characters: "<text> (<unit>)", shortened from the middle if needed. */
function econChartTitle_(text, unit) {
  var t = text + ' (' + unit + ')';
  if (t.length <= 70) return t;
  t = text.replace(' vs the world', ' vs regions').replace(' and the medians', '') + ' (' + unit + ')';
  if (t.length <= 70) return t;
  return text.replace(' vs the world', '').replace(' and the medians', '').slice(0, 68 - unit.length - 3).replace(/[ ,:]+$/, '') + ' (' + unit + ')';
}

/** Section D7 of the Country_Profile: the reading of the economy in a few lines. */
function renderProfileEcon_(C, c) {
  C.text('D7. THE ECONOMY (see Economy for the 12 figures, the continents and the charts)', 'h2');
  var E = readEcon_();
  if (!Object.keys(E.rows).length) { C.text('Economy figures appear after menu > 2. Download real data.', 'note'); return; }
  var RD = econReading_(E, c, readGrowth_());
  C.text(RD.verdict, 'bold', 150);
  RD.lines.filter(function (l) { return l.tone !== 'good'; }).slice(0, 4).forEach(function (l) { C.text(l.fig + ': ' + l.text, null, 150); });
}
