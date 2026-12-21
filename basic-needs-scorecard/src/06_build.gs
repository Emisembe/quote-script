// =====================================================================================
// BUILDING THE TABS
// =====================================================================================

var ALL_AFRICA = 'All Africa';
var NONE = '(none)';

// Pickers: [row, column] of the dropdown (merged with the next column), its label and its list.
var PICKERS = {};
PICKERS[T.PROFILE] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' }];
PICKERS[T.RANK] = [{ col: 2, label: 'Choose a business:', list: 'businesses', def: BUSINESSES[0].name },
  { col: 5, label: 'Region:', list: 'regions', def: ALL_AFRICA }];
PICKERS[T.MAP] = [{ col: 2, label: 'Region:', list: 'regions', def: ALL_AFRICA }];
PICKERS[T.COMPARE] = [{ col: 2, label: 'Country 1:', list: 'countries', def: 'Kenya' },
  { col: 5, label: 'Country 2:', list: 'countries', def: 'Nigeria' },
  { col: 8, label: 'Country 3:', list: 'countries+none', def: 'Libya' }];
PICKERS[T.GAPS] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' },
  { col: 6, label: 'Target region:', list: 'targets', def: BENCH_REGIONS[0].name }];
PICKERS[T.GROWTH] = [{ col: 2, label: 'Rank by:', list: 'growth', def: 'Last year' },
  { col: 6, label: 'Show a country:', list: 'countries', def: 'Ghana' }];
PICKERS[T.LADDER] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Ghana' },
  { col: 6, label: 'Product:', list: 'ladders', def: 'Cocoa' }];
PICKERS[T.CARS] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' }];
PICKERS[T.SKILLS] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' },
  { col: 6, label: 'Compare with:', list: 'targets', def: 'South Asia' }];
PICKERS[T.ECON] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' },
  { col: 6, label: 'Figure:', list: 'econ', def: 'Inflation (consumer prices)' }];
PICKERS[T.IDEAS] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' },
  { col: 6, label: 'Theme:', list: 'ideas', def: IDEA_ALL }];
PICKERS[T.TRENDS] = [{ col: 2, label: 'Indicator:', list: 'indicators', def: 'Human Development Index (HDI)' },
  { col: 5, label: 'Country 1:', list: 'countries', def: 'Libya' },
  { col: 8, label: 'Country 2:', list: 'countries+none', def: 'Kenya' },
  { col: 11, label: 'Country 3:', list: 'countries+none', def: 'Tunisia' }];

function pickerList_(kind) {
  var names = COUNTRIES.map(function (c) { return c[1]; });
  try { names = countries_().map(function (c) { return c.name; }); } catch (e) { /* tab not ready */ }
  switch (kind) {
    case 'countries': return names.slice().sort();
    case 'countries+none': return [NONE].concat(names.slice().sort());
    case 'businesses': return BUSINESSES.map(function (b) { return b.name; });
    case 'regions': return [ALL_AFRICA].concat(REGIONS);
    case 'indicators': return INDICATORS.map(function (i) { return i.name; });
    case 'targets': return BENCH_REGIONS.map(function (r) { return r.name; });
    case 'growth': return GROWTH_MEASURES.map(function (m) { return m.name; });
    case 'econ': return ECON_FIGS.map(function (f) { return f.name; });
    case 'ideas': return [IDEA_ALL].concat(IDEA_THEMES.map(function (t) { return t.name; }));
    case 'ladders': return [ALL_PRODUCTS].concat(LADDERS.map(function (l) { return l.name; }));
  }
  return [];
}

/** Reads the current picker values of a page. */
function pickerValues_(sh) {
  return (PICKERS[sh.getName()] || []).map(function (p) { return String(sh.getRange(L.PICK, p.col).getValue()); });
}

function buildTabs_(fresh) {
  var ss = ss_();
  var existing = {};
  ss.getSheets().forEach(function (s) { existing[s.getName()] = s; });
  if (fresh) {
    // make the new tabs first (a spreadsheet must always keep one tab), then remove the old ones
    var temp = ss.insertSheet('_building_' + Date.now());
    TAB_ORDER.forEach(function (n) { if (existing[n]) ss.deleteSheet(existing[n]); });
    setStatus_({});
    existing = {};
    TAB_ORDER.forEach(function (n, i) { existing[n] = ss.insertSheet(n, i); });
    ss.deleteSheet(temp);
    ss.getSheets().forEach(function (s) {
      if (TAB_ORDER.indexOf(s.getName()) < 0 && /^(Sheet|Tabelle|Feuille|Hoja|Foglio)\d*$/.test(s.getName()) && s.getLastRow() === 0) ss.deleteSheet(s);
    });
  } else {
    TAB_ORDER.forEach(function (n, i) { if (!existing[n]) existing[n] = ss.insertSheet(n, i); });
  }
  TAB_ORDER.forEach(function (n) { existing[n].setTabColor(TAB_COLORS[n]); });

}

/** Build step: title, banner and explanation box for a group of tabs. */
function buildFrames_(tabs) {
  BOXES_(); // make sure the texts exist
  tabs.forEach(function (n) { if (sh_(n)) pageFrame_(sh_(n), n); });
}

/** Build step 2: Settings, Country_Reference, Log, the Data layout and the Suppliers header. */
function buildSetup_(fresh) {
  buildSettings_(sh_(T.SETTINGS), fresh);
  buildReference_(sh_(T.REF), fresh);
  buildLog_(sh_(T.LOG), fresh);
  ensureDataLayout_();
  var sup = sh_(T.SUPPLIERS);
  if (fresh || sup.getLastRow() <= L.CONTENT) writeTable_(sup, SUPPLIER_COLS, []);
  ensureTargetsLayout_();
  ensureExtraLayout_(fresh);
  ensureEditTrigger_();
}
/** Headers of the Growth_Data and Ladder_Data tabs (their rows are kept). */
function ensureExtraLayout_(fresh) {
  var g = sh_(T.GROWDATA), l = sh_(T.LADDATA), cd = sh_(T.CARDATA), sk = sh_(T.SKILLDATA), ec = sh_(T.ECONDATA);
  if (g && (fresh || g.getLastRow() <= L.CONTENT)) writeTable_(g, growthHeader_(), []);
  if (l && (fresh || l.getLastRow() <= L.CONTENT)) writeTable_(l, LADDER_COLS, []);
  if (cd && (fresh || cd.getLastRow() <= L.CONTENT)) writeTable_(cd, CAR_COLS, []);
  if (sk && (fresh || sk.getLastRow() <= L.CONTENT)) writeTable_(sk, skillsHeader_(), []);
  if (ec && (fresh || ec.getLastRow() <= L.CONTENT)) writeTable_(ec, econHeader_(), []);
  if (fresh) ['GROWTH_META', 'LADDER_META', 'CAR_META', 'SKILLS_META', 'ECON_META'].forEach(function (k) { props_().deleteProperty(k); });
}

/** Build step 4: dropdowns on the result pages and the charts. */
function buildPickersAndCharts_(fresh) {
  [T.PROFILE, T.RANK, T.MAP, T.COMPARE, T.GAPS, T.GROWTH, T.LADDER, T.CARS, T.SKILLS, T.ECON, T.IDEAS, T.TRENDS].forEach(function (n) { buildPickers_(sh_(n), fresh); });
  buildCharts_();
}

/** Build step 5: the guide, the checklist and the version stamp. */
function buildTexts_() {
  renderStart_();
  renderChecklist_();
  props_().setProperty('VERSION', APP.version);
  writeSetting_('VERSION', APP.version);
  log_('build', 'Tabs ready for version ' + APP.version + '.');
}

/** Title, banner line and the blue explanation box at the top of every tab. */
function pageFrame_(sh, name) {
  var box = BOXES_()[name];
  ensureSize_(sh, Math.max(sh.getMaxRows(), 60), L.KEY_COL);
  var top = sh.getRange(1, 1, L.CONTENT - 1, L.WIDTH);
  top.breakApart();
  // keep picker values: only clear rows that are not the picker row
  sh.getRange(1, 1, L.PICK - 1, L.WIDTH).clear();
  sh.getRange(L.NOW, 1, L.CONTENT - L.NOW, L.WIDTH).clear();
  sh.getRange(L.TITLE, 1).setValue(box.title).setFontSize(18).setFontWeight('bold').setFontColor(COLORS.title);
  var lines = [['WHAT THIS SHOWS:  ' + box.what], ['HOW TO READ IT:  ' + box.how], ['SAY THIS WHEN PRESENTING:  ' + box.say], ['WATCH OUT FOR:  ' + box.watch]];
  for (var i = 0; i < L.BOX_ROWS; i++) {
    var r = sh.getRange(L.BOX + i, 1, 1, L.WIDTH);
    r.merge();
    r.getCell(1, 1).setValue(lines[i][0]);
    var len = lines[i][0].length;
    sh.setRowHeight(L.BOX + i, Math.min(120, 21 * Math.max(1, Math.ceil(len / 190))));
  }
  sh.getRange(L.BOX, 1, L.BOX_ROWS, L.WIDTH).setBackground(COLORS.box).setFontColor(COLORS.boxText).setWrap(true).setVerticalAlignment('top');
  sh.setColumnWidth(1, 250);
  for (var c = 2; c <= L.WIDTH; c++) sh.setColumnWidth(c, 105);
  sh.setFrozenRows(0);
  writeBanner_(sh);
}

function writeBanner_(sh) {
  var mode = dataMode_();
  var c = sh.getRange(L.BANNER, 1, 1, L.WIDTH);
  c.breakApart();
  c.merge();
  if (mode === 'SAMPLE') {
    c.getCell(1, 1).setValue('SAMPLE DATA - invented practice numbers. Do not use them for decisions. Use menu "' + APP.menu + '" > 2. Download real data.');
    c.setBackground(COLORS.sample).setFontColor('#ffffff').setFontWeight('bold');
  } else {
    var last = props_().getProperty('LAST_DOWNLOAD_TEXT') || '';
    c.getCell(1, 1).setValue('REAL DATA from the World Bank, UNDP, FAO and UN Comtrade' + (last ? ', downloaded ' + last : '') +
      '. Gaps and failed downloads are listed on Health_Check.');
    c.setBackground(COLORS.real).setFontColor('#ffffff').setFontWeight('bold');
  }
}
function writeAllBanners_() { TAB_ORDER.forEach(function (n) { var s = sh_(n); if (s) writeBanner_(s); }); }

function buildPickers_(sh, fresh) {
  var name = sh.getName();
  var cfg = PICKERS[name] || [];
  var old = fresh ? [] : pickerValues_(sh);
  sh.getRange(L.PICK, 1, 1, L.WIDTH).breakApart().clear();
  var refs = [];
  cfg.forEach(function (p, i) {
    var list = pickerList_(p.list);
    sh.getRange(L.PICK, p.col - 1).setValue(p.label).setFontWeight('bold').setHorizontalAlignment('right');
    var cell = sh.getRange(L.PICK, p.col, 1, 2);
    cell.merge();
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false)
      .setHelpText('Choose from the list. The page redraws by itself.').build();
    var value = old[i] && list.indexOf(old[i]) >= 0 ? old[i] : p.def;
    cell.getCell(1, 1).setDataValidation(rule).setValue(value);
    cell.setBackground(COLORS.input).setFontWeight('bold').setBorder(true, true, true, true, false, false, '#f6b26b', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    refs.push(a1_(L.PICK, p.col));
  });
  if (name === T.PROFILE || name === T.GAPS || name === T.LADDER || name === T.CARS || name === T.SKILLS || name === T.ECON || name === T.IDEAS) sh.getRange(L.PICK, 1).setValue('Choose a country:');
  if (name === T.GROWTH) sh.getRange(L.PICK, 1).setValue('Rank by:');
  // The CHECK line: shows a warning if the dropdown changed but the page was not redrawn
  var key = a1_(L.PICK, L.KEY_COL);
  sh.getRange(L.CHECK, 1).setFormula('=IF(' + refs.join('&"|"&') + '=' + key + ',"","The dropdown changed but the page below was not redrawn yet. Wait 5 seconds, or use menu ' +
    APP.menu + ' > Refresh the page I am looking at.")').setFontColor(COLORS.warn).setFontWeight('bold');
  sh.getRange(L.PICK, L.KEY_COL).setFontColor('#ffffff');
}

// ---------- Charts (created once; pages update their data and titles) ----------
function chartTitleOptions_(b, title) {
  return b.setOption('title', title).setOption('titleTextStyle', COLORS.chartTitle).setOption('legend', { position: 'top' })
    .setOption('colors', [CHART_COLORS.main, CHART_COLORS.country, CHART_COLORS.africa, CHART_COLORS.world, CHART_COLORS.soft]);
}
function buildCharts_() {
  var years = dataYears_().length;
  var p = sh_(T.PROFILE);
  p.getCharts().forEach(function (c) { p.removeChart(c); });
  p.insertChart(chartTitleOptions_(p.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(p.getRange(L.CONTENT, L.CHART_COL, BUSINESSES.length + 1, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 320)
    , 'Opportunity score by business').build());
  p.insertChart(chartTitleOptions_(p.newChart().setChartType(Charts.ChartType.LINE)
    .addRange(p.getRange(L.CONTENT, L.CHART_COL + 3, years + 1, 3)).setNumHeaders(1)
    .setPosition(L.CONTENT + 17, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 320), 'Human Development Index over time').build());

  var r = sh_(T.RANK);
  r.getCharts().forEach(function (c) { r.removeChart(c); });
  r.insertChart(chartTitleOptions_(r.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(r.getRange(L.CONTENT, L.CHART_COL, 16, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 480)
    , 'Top 15 countries').build());

  var g = sh_(T.GROWTH);
  g.getCharts().forEach(function (c) { g.removeChart(c); });
  g.insertChart(chartTitleOptions_(g.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(g.getRange(L.CONTENT, L.CHART_COL, 21, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 520), 'Fastest-growing economies').build());

  var v = sh_(T.LADDER);
  v.getCharts().forEach(function (c) { v.removeChart(c); });
  v.insertChart(chartTitleOptions_(v.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(v.getRange(L.CONTENT, L.CHART_COL, 6, 3)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 380), 'Price per kg at each step').build());

  var ca = sh_(T.CARS);
  ca.getCharts().forEach(function (c) { ca.removeChart(c); });
  ca.insertChart(chartTitleOptions_(ca.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(ca.getRange(L.CONTENT, L.CHART_COL, 11, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 420), 'Where the cars come from').build());

  var sk = sh_(T.SKILLS);
  sk.getCharts().forEach(function (c) { sk.removeChart(c); });
  sk.insertChart(chartTitleOptions_(sk.newChart().setChartType(Charts.ChartType.COLUMN)
    .addRange(sk.getRange(L.CONTENT, L.CHART_COL, 6, 4)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 380), 'Skills and industry').build());

  var ec = sh_(T.ECON);
  ec.getCharts().forEach(function (c) { ec.removeChart(c); });
  ec.insertChart(chartTitleOptions_(ec.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(ec.getRange(L.CONTENT, L.CHART_COL, ECON_BARS + 1, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 440), 'Compared with the world').build());
  ec.insertChart(chartTitleOptions_(ec.newChart().setChartType(Charts.ChartType.LINE)
    .addRange(ec.getRange(L.CONTENT, L.CHART_COL + 3, econHistYears_().length + 1, 4)).setNumHeaders(1)
    .setPosition(L.CONTENT + 23, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 360), 'Since 2000').build());

  var id = sh_(T.IDEAS);
  id.getCharts().forEach(function (c) { id.removeChart(c); });
  id.insertChart(chartTitleOptions_(id.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(id.getRange(L.CONTENT, L.CHART_COL, IDEA_CHART + 1, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 620).setOption('height', 440), 'Biggest ideas').build());

  var t = sh_(T.TRENDS);
  t.getCharts().forEach(function (c) { t.removeChart(c); });
  t.insertChart(chartTitleOptions_(t.newChart().setChartType(Charts.ChartType.LINE)
    .addRange(t.getRange(L.CONTENT + 2, 1, years + 1, 6)).setNumHeaders(1)
    .setPosition(L.CONTENT, 7, 0, 0).setOption('width', 760).setOption('height', 440), 'Trend').build());
}

// ---------- One look for every chart ----------
// Muted, colour-blind-friendly colours. Amber is the accent: the chosen country, or the point to notice.
var CHART_COLORS = { main: '#3B6EA5', country: '#D9962B', africa: '#2A9D8F', world: '#7A8794', soft: '#B8C2CC', grid: '#EEEEEE', text: '#333333', sub: '#666666' };
var CHART_FORMATS = { pct: '0.0"%"', usd0: '$#,##0', usd2: '$0.00', usdm: '$#,##0.0"m"', score: '0', dec1: '0.0', dec3: '0.000' };
var SOURCE_NAMES = { WB: 'World Bank', WGI: 'World Bank governance indicators (WGI)', OWID: 'Our World in Data', FAO: 'FAO food balance sheets',
  CT: 'UN Comtrade', CALC: 'calculated from World Bank data', REF: 'Country_Reference tab' };

/** The top of the value axis: the biggest value plus room for the labels, rounded. */
function niceMax_(v) {
  if (!(v > 0)) return 1;
  var t = v * 1.15, p = Math.pow(10, Math.floor(Math.log(t) / Math.LN10));
  return Math.ceil(t / p * 5) / 5 * p;
}
/** "2026" (the year of the last download), or "sample data". */
function chartDataYear_() {
  if (dataMode_() === 'SAMPLE') return 'SAMPLE data';
  var t = props_().getProperty('LAST_DOWNLOAD_TEXT') || '';
  return /^\d{4}/.test(t) ? t.slice(0, 4) : String(thisYear_());
}
/** Biggest value in some rows of chart data (columns from..to; stacked = add the columns of a row). */
function chartMax_(rows, from, to, stacked) {
  var m = 0;
  rows.forEach(function (r) {
    var sum = 0;
    for (var i = from; i <= to; i++) { var v = Number(r[i]); if (isNum_(r[i]) && isFinite(v)) { sum = stacked ? sum + v : v; if (!stacked) m = Math.max(m, v); } }
    if (stacked) m = Math.max(m, sum);
  });
  return m;
}
/** Category names on a chart axis: at most 35 characters, so Google Sheets never cuts them with "...". */
function chartLabel_(t) {
  t = String(t || '');
  if (t.length <= 35) return t;
  var cut = t.slice(0, 34), sp = cut.lastIndexOf(' ');
  return (sp > 20 ? cut.slice(0, sp) : cut).replace(/[ ,:;(-]+$/, '') + '…';
}
/** "Source: UN Comtrade | Chart by <name>", kept under 70 characters (the source is shortened first). */
function chartSubtitle_(source) {
  var who = '';
  try { who = String(readSettings_().CHART_CREDIT || '').trim(); } catch (e) { who = ''; }
  var tail = who ? ' | Chart by ' + who : '';
  if (tail.length > 40) tail = tail.slice(0, 40);
  var room = 69 - 'Source: '.length - tail.length;
  var src = String(source || '');
  if (src.length > room) src = src.slice(0, room - 1).replace(/[ ,(]+$/, '') + '…';
  return 'Source: ' + src + tail;
}
/**
 * Styles a chart (index on the sheet) after its data is written.
 * s = { title, source, series: [{ color, dashed }], max, min (only when some bars are below 0), horizontal, line }
 * Bar and column charts: a value label after each bar (outside end), no gridlines, the value axis from 0 to about
 * 15% above the biggest bar. Line charts: no labels (they would cover the lines), soft gridlines. One series: no legend.
 */
function styleChart_(sh, index, s) {
  var charts = sh.getCharts();
  if (!charts[index]) return;
  var b = charts[index].modify();
  b.setOption('title', s.title).setOption('titleTextStyle', COLORS.chartTitle)
    .setOption('subtitle', chartSubtitle_(s.source)).setOption('subtitleTextStyle', { color: CHART_COLORS.sub, fontSize: 11, italic: false });
  b.setOption('legend', s.series.length > 1 ? { position: 'top', alignment: 'start', textStyle: { color: CHART_COLORS.text, fontSize: 11 } } : { position: 'none' });
  var series = {};
  s.series.forEach(function (x, i) {
    var o = { color: x.color };
    if (s.line) { o.lineWidth = x.dashed ? 2 : 3; if (x.dashed) o.lineDashStyle = [6, 4]; o.pointSize = 0; }
    else { o.dataLabel = 'value'; o.dataLabelPlacement = 'outsideEnd'; o.textStyle = { color: CHART_COLORS.text, fontSize: 10 }; }
    series[i] = o;
  });
  b.setOption('series', series).setOption('colors', s.series.map(function (x) { return x.color; }));
  var text = { color: CHART_COLORS.text, fontSize: 11 };
  var val = s.line ? { gridlines: { color: CHART_COLORS.grid, count: 5 }, minorGridlines: { count: 0 }, textStyle: text, baselineColor: '#CCCCCC' } :
    { gridlines: { count: 0 }, minorGridlines: { count: 0 }, textPosition: 'none', baselineColor: '#BBBBBB', viewWindow: s.min < 0 ? { min: -niceMax_(-s.min), max: s.max > 0 ? niceMax_(s.max) : 0 } : { min: 0, max: niceMax_(s.max) } };
  var cat = { textStyle: text, gridlines: { count: 0 }, minorGridlines: { count: 0 } };
  if (s.line) cat.baselineColor = '#CCCCCC';
  b.setOption(s.horizontal ? 'hAxis' : 'vAxis', val).setOption(s.horizontal ? 'vAxis' : 'hAxis', cat);
  b.setOption('isStacked', false).setOption('backgroundColor', '#FFFFFF');
  sh.updateChart(b.build());
}


// ---------- Settings, Reference, Log ----------
function buildSettings_(sh, fresh) {
  var keep = {};
  if (!fresh && sh.getLastRow() > L.CONTENT) {
    sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 2).getValues().forEach(function (r) { keep[r[0]] = r[1]; });
  }
  var rows = SETTINGS_DEFAULTS.map(function (s) { return [s[0], s[0] in keep ? keep[s[0]] : s[1], s[2]]; });
  rows.push(['LAST_DOWNLOAD', keep.LAST_DOWNLOAD || '', 'Filled in automatically: when real data was last downloaded.']);
  rows.push(['VERSION', APP.version, 'Filled in automatically: version of the code that built this workbook.']);
  writeTable_(sh, ['Setting', 'Value (you may change the yellow cells)', 'What it means'], rows);
  sh.getRange(L.CONTENT + 1, 2, SETTINGS_DEFAULTS.length - 1, 1).setBackground(COLORS.input);
  // the target region is chosen from a list
  var tr = SETTINGS_DEFAULTS.map(function (x) { return x[0]; }).indexOf('TARGET_REGION');
  sh.getRange(L.CONTENT + 1 + tr, 2).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(BENCH_REGIONS.map(function (r) { return r.name; }), true).setAllowInvalid(false).build());
  sh.setColumnWidth(2, 220); sh.setColumnWidth(3, 700);
  sh.getRange(L.CONTENT + 1, 3, rows.length, 1).setWrap(true);
}

function buildReference_(sh, fresh) {
  var keep = {};
  if (!fresh && sh.getLastRow() > L.CONTENT) {
    sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 9).getValues().forEach(function (r) { if (r[0]) keep[r[0]] = r; });
  }
  var rows = COUNTRIES.map(function (c) {
    if (keep[c[0]]) return keep[c[0]];
    return [c[0], c[1], c[3], c[4] ? 'Yes' : 'No', c[5], c[6], c[7], c[8], ''];
  });
  writeTable_(sh, ['ISO3', 'Country', 'Sub-region', 'Landlocked', 'Regional groups (check current status)', 'Currency',
    'Investment promotion agency (verify)', 'Food / standards regulator (verify)', 'Your notes'], rows);
  sh.getRange(L.CONTENT + 1, 2, rows.length, 8).setBackground(COLORS.input);
  sh.getRange(L.CONTENT + 1, 1, rows.length, 9).setWrap(true).setVerticalAlignment('top');
  [70, 170, 90, 90, 230, 80, 280, 280, 250].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

function buildLog_(sh, fresh) {
  if (fresh || sh.getLastRow() < L.CONTENT || sh.getRange(L.CONTENT, 1).getValue() !== 'Time') {
    writeTable_(sh, ['Time', 'Job', 'Message'], []);
    sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 90); sh.setColumnWidth(3, 900);
  }
}

/** Weights tab. reset = true writes the defaults; otherwise keeps the user's numbers and adds anything new. */
function writeWeightsTab_(reset) {
  var sh = sh_(T.WEIGHTS);
  var old = reset ? null : readWeights_();
  var width = 5 + BUSINESSES.length;
  ensureSize_(sh, sh.getMaxRows(), Math.max(width, L.KEY_COL));
  var C = new Canvas_(sh, L.CONTENT, width);
  C.text('PART A - PILLAR WEIGHTS: how much each of the five questions counts for each business (percent; they do not need to add up to 100, the sheet rescales them).', 'h2', 260);
  var hr = C.line(['Business ID', 'Business'].concat(PILLARS.map(function (p) { return p.name; })).concat(['Sum']), 'head');
  BUSINESSES.forEach(function (b) {
    var w = old ? old.pillar[b.id] : DEFAULT_PILLAR_WEIGHTS[b.id];
    var r = C.line([b.id, b.name].concat(PILLARS.map(function (p) { return w[p.id]; })));
    C.style('input', r, 3, 1, 5);
  });
  C.blank();
  C.text('PART B - INDICATOR WEIGHTS: 0 = not used, 1 = minor, 3 = important, 5 = very important. Direction tells whether a higher number helps or hurts the business case.', 'h2', 260);
  C.line(['Indicator ID', 'Indicator', 'Pillar', 'Direction'].concat(BUSINESSES.map(function (b) { return b.short; })).concat(['What it measures']), 'head');
  PILLARS.forEach(function (p) {
    scoredIndicators_().forEach(function (ind) {
      if (ind.pillar !== p.id) return;
      var w = old && old.ind[ind.id] ? old.ind[ind.id] : BUSINESSES.map(function (b, bi) { return defaultWeight_(ind, b, bi); });
      var r = C.line([ind.id, ind.name, p.name, ind.dir > 0 ? 'Higher = better' : 'Lower = better'].concat(w).concat([ind.meaning]));
      C.style('input', r, 5, 1, BUSINESSES.length);
    });
  });
  C.flush(width);
  sh.setColumnWidth(1, 90); sh.setColumnWidth(2, 260); sh.setColumnWidth(3, 150); sh.setColumnWidth(4, 110);
  for (var c = 5; c < width; c++) sh.setColumnWidth(c, 78);
  sh.setColumnWidth(width, 420);
  // a live Sum column for the pillar table
  for (var k = 0; k < BUSINESSES.length; k++) {
    var row = hr + 1 + k;
    sh.getRange(row, 8).setFormula('=SUM(C' + row + ':G' + row + ')');
  }
  setWeightsStale_(false);
}
