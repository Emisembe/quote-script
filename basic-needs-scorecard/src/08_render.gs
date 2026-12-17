// =====================================================================================
// DRAWING THE PAGES
// =====================================================================================

// Pages drawn after every calculation, each in its own background step (see recalcSteps_).
var RENDER_PAGES = ['banners', T.PROFILE, T.RANK, T.MAP, T.COMPARE, T.GAPS, T.GROWTH, T.LADDER, T.CARS, T.SKILLS, T.IDEAS, T.TRENDS, T.IND, T.START];
function renderOne_(page) {
  if (page === 'banners') { writeAllBanners_(); return; }
  if (page === T.TRENDS) { renderTrends_(); return; }
  if (page === T.START) { renderStart_(); return; }
  if (page === T.GROWTH) { renderGrowth_(); return; }
  if (page === T.LADDER) { renderLadder_(); return; }
  if (page === T.CARS) { renderCars_(); return; }
  if (page === T.SKILLS) { renderSkills_(); return; }
  if (page === T.IDEAS) { renderIdeas_(); return; }
  var R = readResults_();
  if (page === T.PROFILE) renderProfile_(R);
  else if (page === T.RANK) renderRanking_(R);
  else if (page === T.MAP) renderMap_(R);
  else if (page === T.COMPARE) renderCompare_(R);
  else if (page === T.GAPS) renderGaps_(R);
  else if (page === T.IND) renderIndicators_(R);
}
/** All pages at once (kept for jobs saved by older versions; new jobs draw one page per step). */
function renderAll_() { RENDER_PAGES.forEach(renderOne_); }

/** Redraws one page (used by the dropdowns and the "Refresh" menu). Returns false if the tab has no picker. */
function renderPage_(name) {
  var map = {};
  map[T.PROFILE] = function () { renderProfile_(readResults_()); };
  map[T.RANK] = function () { renderRanking_(readResults_()); };
  map[T.MAP] = function () { renderMap_(readResults_()); };
  map[T.COMPARE] = function () { renderCompare_(readResults_()); };
  map[T.GAPS] = function () { renderGaps_(readResults_()); };
  map[T.TRENDS] = function () { renderTrends_(); };
  map[T.GROWTH] = function () { renderGrowth_(); };
  map[T.LADDER] = function () { renderLadder_(); };
  map[T.CARS] = function () { renderCars_(); };
  map[T.SKILLS] = function () { renderSkills_(); };
  map[T.IDEAS] = function () { renderIdeas_(); };
  map[T.IND] = function () { renderIndicators_(readResults_()); };
  if (!map[name]) return false;
  map[name]();
  return true;
}

/** The green NOW SHOWING line, and the hidden copy of the picker values used by the CHECK line. */
function setNow_(sh, text, ok) {
  var r = sh.getRange(L.NOW, 1, 1, L.WIDTH);
  r.breakApart(); r.merge();
  r.getCell(1, 1).setValue((ok === false ? 'NOTHING TO SHOW: ' : 'NOW SHOWING: ') + text)
    .setFontColor(ok === false ? COLORS.warn : COLORS.now).setFontWeight('bold').setWrap(true);
  sh.getRange(L.PICK, L.KEY_COL).setValue(pickerValues_(sh).join('|')).setFontColor('#ffffff');
}

function noResults_(sh) {
  setNow_(sh, 'there are no scores yet. Use menu "' + APP.menu + '" > 1. Build workbook, or 3. Recalculate.', false);
}

/** One indicator for all countries straight from the Data tab: {years:[], byIso:{iso:{year:value}}}. */
function readSeriesBlock_(id) {
  var sh = sh_(T.DATA), head = L.CONTENT;
  var n = sh.getLastRow() - head;
  var out = { years: [], byIso: {} };
  if (n <= 0) return out;
  var ids = sh.getRange(head + 1, 3, n, 1).getValues();
  var first = -1, last = -1;
  for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) { if (first < 0) first = i; last = i; }
  if (first < 0) return out;
  var width = sh.getLastColumn();
  var header = sh.getRange(head, 1, 1, width).getValues()[0];
  var rows = sh.getRange(head + 1 + first, 1, last - first + 1, width).getValues();
  var cols = [];
  for (var c = DATA_FIXED_COLS; c < header.length; c++) if (header[c] !== '') cols.push([Number(header[c]), c]);
  cols.sort(function (a, b) { return a[0] - b[0]; });
  out.years = cols.map(function (x) { return x[0]; });
  rows.forEach(function (r) {
    var s = {};
    cols.forEach(function (x) { var v = toNum_(r[x[1]]); if (v !== null) s[x[0]] = v; });
    out.byIso[r[0]] = s;
  });
  return out;
}

function cellOf_(R, iso, id) { return (R.val[iso] && R.val[iso][id]) || { v: null, y: '', score: null, rank: null }; }
function rankText_(R, iso, id) { var c = cellOf_(R, iso, id); return isNum_(c.rank) ? c.rank + ' of ' + R.n[id] : '-'; }
function readingText_(ind, cell) {
  if (ind.dir === 0) return 'context only';
  if (!isNum_(cell.score)) return isNum_(cell.v) ? 'not scored' : 'no data';
  return cell.score >= 67 ? 'favourable' : (cell.score >= 34 ? 'typical' : 'unfavourable');
}

/** "why" sentence parts for one business: strongest and weakest drivers. */
function drivers_(R, iso, x) {
  var list = (x.contrib || []).map(function (it) { return { id: it.id, score: it.score, impact: it.share * (it.score - 50) }; });
  var pos = list.filter(function (a) { return a.impact > 0; }).sort(function (a, b) { return b.impact - a.impact; }).slice(0, 3);
  var neg = list.filter(function (a) { return a.impact < 0; }).sort(function (a, b) { return a.impact - b.impact; }).slice(0, 3);
  var say = function (a) {
    var ind = indById_(a.id), c = cellOf_(R, iso, a.id);
    return ind.name + ' (' + fmtWithUnit_(c.v, ind) + ', better for business than ' + Math.round(a.score) + '% of African countries)';
  };
  return { strengths: pos.map(say), weaknesses: neg.map(say) };
}

// =====================================================================================
// COUNTRY PROFILE
// =====================================================================================
var PROFILE_FACTS = ['POP', 'URB', 'URBG', 'GDPPC', 'HHC', 'POV', 'REMIT', 'HDI', 'HDICHG', 'LIFE', 'INFL3', 'FXDEP5', 'PV', 'RL', 'FDI', 'TARIFF', 'ELEC', 'LPI', 'MOB', 'NET', 'ACCT'];

function renderProfile_(R) {
  var sh = sh_(T.PROFILE);
  if (!R) { noResults_(sh); return; }
  var name = pickerValues_(sh)[0];
  var c = countryByName_(R.countries, name);
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!c) { C.flush(); setNow_(sh, 'Please choose a country from the dropdown list in cell B8.', false); return; }
  var iso = c.iso, S = R.settings;
  var bizRows = BUSINESSES.map(function (b) { return { b: b, x: R.biz[iso][b.id] }; }).filter(function (z) { return z.x; })
    .sort(function (a, b) { return b.x.total - a.x.total; });

  // ---- A. Key facts ----
  C.text('A. KEY FACTS - ' + c.name.toUpperCase() + ' (' + c.region + ' Africa, ' + (c.landlocked ? 'landlocked' : 'has a sea coast') + ', currency ' + c.currency + ')', 'h2');
  var reg = R.target || BENCH_REGIONS[0];
  var h = C.line(['Fact', 'Value', 'Year', 'Africa median', reg.name + ' median (target)', 'Rank in Africa', 'What it means for a business']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 7, 1, L.WIDTH - 6); C.height(h, 34);
  PROFILE_FACTS.forEach(function (id) {
    var ind = indById_(id), cell = cellOf_(R, iso, id), tv = targetValue_(R, id, reg.id);
    var r = C.line([ind.name + ' (' + ind.unit + ')', isNum_(cell.v) ? cell.v : 'no data', cell.y || '-', isNum_(R.med[id]) ? R.med[id] : '-',
      isNum_(tv) ? tv : '-', rankText_(R, iso, id), ind.why]);
    C.merge(r, 7, 1, L.WIDTH - 6); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34);
    C.fmt(ind.fmt, r, 2); C.fmt(ind.fmt, r, 4, 1, 2);
    if (isNum_(cell.score)) C.style(scoreBand_(cell.score), r, 2);
  });

  // ---- B. Business scores ----
  C.blank();
  C.text('B. OPPORTUNITY SCORES FOR ' + BUSINESSES.length + ' BUSINESSES (0-100, best first; rank 1 = best of 54 countries)', 'h2');
  h = C.line(['Business', 'Total score', 'Rank in Africa', 'Need', 'Gap', 'Market and pay', 'Stability', 'Operating', 'Confidence %', 'Flags', 'Suggested business model']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 11, 1, 4); C.height(h, 34);
  bizRows.forEach(function (z) {
    var x = z.x;
    var r = C.line([z.b.name, x.total, x.rank + ' of 54', x.pillars.NEED, x.pillars.GAP, x.pillars.PAY, x.pillars.STABLE, x.pillars.OPERATE,
      x.conf, x.flags.join(', '), MODEL_LABEL[x.type] + ': ' + x.text]);
    C.merge(r, 11, 1, 4); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 48);
    C.fmt('score', r, 2, 1, 7);
    C.style(scoreBand_(x.total), r, 2);
    ['NEED', 'GAP', 'PAY', 'STABLE', 'OPERATE'].forEach(function (p, k) { C.style(scoreBand_(x.pillars[p]), r, 4 + k); });
    if (x.flags.length) C.style('redtext', r, 10);
    if (x.conf < 60) C.style('amber', r, 9);
  });

  // ---- C. Verdict ----
  C.blank();
  C.text('C. VERDICT IN PLAIN WORDS', 'h2');
  var top = bizRows.slice(0, 3), bottom = bizRows[bizRows.length - 1];
  C.text('Best fits in ' + c.name + ': ' + top.map(function (z, i) { return (i + 1) + ') ' + z.b.name + ' - score ' + Math.round(z.x.total) + ', rank ' + z.x.rank + ' of 54'; }).join('; ') +
    '. Weakest fit: ' + bottom.b.name + ' (' + Math.round(bottom.x.total) + ').', 'bold');
  var st = bizRows[0].x.pillars.STABLE;
  var fl = bizRows[0].x.flags;
  C.text('Stability score: ' + Math.round(st) + ' of 100 (' + scoreWord_(st) + ' compared with other African countries).');
  if (fl.indexOf('HIGH RISK') >= 0) C.text('HIGH RISK: the Stability score is below ' + S.RISK_GATE + '. Weak institutions, high inflation or a falling currency can wipe out profits, whatever the need. ' + S.RISK_PENALTY + ' points were taken off every total score. Consider waiting, a small trial, or political risk insurance.', 'redtext');
  if (fl.indexOf('CONFLICT') >= 0) C.text('CONFLICT: the political stability score is ' + fmtVal_(cellOf_(R, iso, 'PV').v, indById_('PV')) + ' (at or below ' + S.CONFLICT_LINE + '; the world average is 0). War, insurgency or coups affect at least part of the country. ' + S.CONFLICT_PENALTY + ' points were taken off. Low inflation or a pegged currency can make such countries look calmer than they are - check which regions are safe.', 'redtext');
  if (fl.indexOf('SMALL MARKET') >= 0) C.text('SMALL MARKET: fewer than ' + S.SMALL_MARKET_M + ' million people. A factory here must also sell to neighbouring countries (' + c.blocs + ') to run at full capacity. ' + S.SMALL_PENALTY + ' points were taken off.', 'redtext');
  var hdi = cellOf_(R, iso, 'HDI'), hch = cellOf_(R, iso, 'HDICHG');
  if (isNum_(hdi.v)) {
    C.text('Human Development Index: ' + fmtVal_(hdi.v, indById_('HDI')) + ' in ' + hdi.y + ' (rank ' + rankText_(R, iso, 'HDI') + ' in Africa' +
      (isNum_(hch.v) ? '; ' + (hch.v >= 0 ? 'up ' : 'DOWN ') + Math.abs(hch.v).toFixed(3) + ' in 10 years' : '') + '). ' +
      (hdi.v >= 0.7 ? 'High: customers are healthier, more educated and better paid, so branded products can work.' :
        hdi.v >= 0.55 ? 'Medium: a mix of needs and buying power; combine affordable packs with some branded lines.' :
          'Low: large needs but little money; volume, low price and institutional buyers matter most.') +
      (isNum_(hch.v) && hch.v < 0 ? ' The fall in HDI is a warning sign of crisis (as in Libya after 2011).' : ''));
  }
  top.forEach(function (z) {
    var d = drivers_(R, iso, z.x);
    C.text('Why ' + z.b.short + ': strengths - ' + (d.strengths.join('; ') || 'none stand out') + '. Weak points - ' + (d.weaknesses.join('; ') || 'none stand out') +
      '. Suggested model: ' + z.x.text + ' Watch: ' + z.b.watch, null, 140);
  });
  if (bizRows[0].x.conf < 60) C.text('Careful: only ' + bizRows[0].x.conf + '% of the data needed for the top business exists for this country. Verify locally before relying on this score.', 'redtext');

  // ---- D. Flags ----
  C.blank();
  C.text('D. RED, AMBER AND GREEN FLAGS', 'h2');
  var flags = profileFlags_(R, c);
  if (!flags.length) C.text('No special flags.');
  flags.forEach(function (f) { var r = C.text(f[1], null, 140); C.style(f[0], r, 1, 1, L.WIDTH); });

  // ---- D2. Gaps to the target region ----
  C.blank();
  renderProfileGaps_(C, R, c);

  // ---- D3. Growth and D4. value lost on raw exports ----
  C.blank();
  renderProfileGrowth_(C, c);
  C.blank();
  renderProfileLadder_(C, c);
  C.blank();
  renderProfileCars_(C, c);
  C.blank();
  renderProfileIdeas_(C, c);

  // ---- E. Every indicator ----
  C.blank();
  C.text('E. EVERY INDICATOR (score 100 = most favourable for business in Africa; "old" = more than 6 years old; target = ' + reg.name + ' median, "-" = no target)', 'h2');
  PILLARS.concat([{ id: 'CONTEXT', name: 'Background (not scored)' }]).forEach(function (p) {
    var r0 = C.line([p.name.toUpperCase() + (p.q ? ' - ' + p.q : '')], 'bold'); C.merge(r0, 1, 1, L.WIDTH); C.style('grey', r0, 1, 1, L.WIDTH);
    var hh = C.line(['Indicator (unit)', 'Value', 'Year', 'Africa median', reg.name + ' median (target)', 'Rank', 'Score', 'Reading', 'Why it matters']);
    C.style('head', hh, 1, 1, L.WIDTH); C.merge(hh, 9, 1, L.WIDTH - 8); C.height(hh, 34);
    INDICATORS.forEach(function (ind) {
      if (ind.pillar !== p.id || ind.src === 'FAO' || /^GROW_/.test(ind.id)) return; // food tonnes are in section F
      var cell = cellOf_(R, iso, ind.id);
      var tv = playbook_(ind.id) ? targetValue_(R, ind.id, reg.id) : null;
      var r = C.line([ind.name + ' (' + ind.unit + ')', isNum_(cell.v) ? cell.v : 'no data', (cell.y || '-') + (cell.old ? ' old' : ''),
        isNum_(R.med[ind.id]) ? R.med[ind.id] : '-', isNum_(tv) ? tv : '-', rankText_(R, iso, ind.id), isNum_(cell.score) ? cell.score : '-', readingText_(ind, cell), ind.why]);
      C.merge(r, 9, 1, L.WIDTH - 8); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 42);
      C.fmt(ind.fmt, r, 2); C.fmt(ind.fmt, r, 4, 1, 2); C.fmt('score', r, 7);
      if (isNum_(cell.score)) C.style(scoreBand_(cell.score), r, 7);
      if (cell.old) C.style('amber', r, 3);
    });
  });

  // ---- F. Where the food comes from, who sells to the country, room to grow ----
  C.blank();
  renderFoodSources_(C, R, c);

  // ---- G. Country facts and contacts ----
  C.blank();
  C.text('G. COUNTRY FACTS AND WHO TO CONTACT (edit on the Country_Reference tab)', 'h2');
  [['Sub-region', c.region + ' Africa'], ['Landlocked', c.landlocked ? 'Yes - goods pass through neighbouring ports' : 'No - has a sea coast'],
    ['Regional trade groups', c.blocs], ['Currency', c.currency], ['Investment promotion agency', c.ipa], ['Food and standards regulator', c.regulator]]
    .forEach(function (x) { var r = C.line([x[0], x[1]]); C.merge(r, 2, 1, L.WIDTH - 1); C.style('bold', r, 1); });

  // ---- G. Next steps ----
  C.blank();
  C.text('H. NEXT STEPS ON THE GROUND FOR ' + c.name.toUpperCase(), 'h2');
  nextSteps_(R, c, bizRows).forEach(function (t, i) { C.text((i + 1) + '. ' + t); });
  C.flush();

  // ---- Chart data (right of the page) ----
  var cd = [['Business', 'Score in ' + c.name]];
  bizRows.forEach(function (z) { cd.push([z.b.short, z.x.total]); });
  sh.getRange(L.CONTENT, L.CHART_COL, cd.length, 2).setValues(cd);
  var blk = readSeriesBlock_('HDI');
  var hd = [['Year', c.name + ' HDI', 'Africa median HDI']];
  blk.years.forEach(function (y) {
    var v = blk.byIso[iso] ? blk.byIso[iso][y] : null;
    var all = Object.keys(blk.byIso).map(function (k) { return blk.byIso[k][y]; });
    var m = median_(all);
    hd.push([String(y), isNum_(v) ? v : '', isNum_(m) ? round_(m, 3) : '']);
  });
  sh.getRange(L.CONTENT, L.CHART_COL + 3, hd.length, 1).setNumberFormat('@');
  sh.getRange(L.CONTENT, L.CHART_COL + 3, hd.length, 3).setValues(hd);
  sh.getRange(L.CONTENT, L.CHART_COL, Math.max(cd.length, hd.length), 6).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, cd.length - 1, 1).setNumberFormat(CHART_FORMATS.score);
  var yr = chartDataYear_();
  styleChart_(sh, 0, { title: 'Opportunity score by business, ' + c.name + ', ' + yr + ' (0-100)',
    subtitle: 'Source: this workbook\'s scores from World Bank, UNDP, FAO and UN Comtrade data. 100 = the most favourable in Africa.',
    series: [{ color: CHART_COLORS.main }], max: chartMax_(cd.slice(1), 1, 1), horizontal: true });
  var hy = hd.slice(1).filter(function (r) { return r[1] !== '' || r[2] !== ''; }).map(function (r) { return r[0]; });
  styleChart_(sh, 1, { title: 'Human Development Index, ' + (hy.length ? hy[0] + '-' + hy[hy.length - 1] : '') + ': ' + c.name + ' and the Africa median',
    subtitle: 'Source: UNDP Human Development Report. From 0 to 1; higher is better. Dashed = the middle African country.',
    series: [{ color: CHART_COLORS.country }, { color: CHART_COLORS.world, dashed: true }], line: true });
  setNow_(sh, c.name + ' - ' + bizRows.length + ' businesses scored; best fit: ' + bizRows[0].b.short + ' (' + Math.round(bizRows[0].x.total) + '). ' +
    countData_(R, iso) + ' indicators have data. Charts are to the right of the page.');
}

function countData_(R, iso) {
  var have = 0, all = 0;
  INDICATORS.forEach(function (i) { all++; if (isNum_(cellOf_(R, iso, i.id).v)) have++; });
  return have + ' of ' + all;
}

function profileFlags_(R, c) {
  var iso = c.iso, f = [];
  var v = function (id) { return cellOf_(R, iso, id).v; };
  var fl = (R.biz[iso][BUSINESSES[0].id] || {}).flags || [];
  if (fl.indexOf('HIGH RISK') >= 0) f.push(['red', 'RED: HIGH RISK country - the Stability score is below ' + R.settings.RISK_GATE + '.']);
  if (fl.indexOf('CONFLICT') >= 0) f.push(['red', 'RED: CONFLICT - political stability score at or below ' + R.settings.CONFLICT_LINE + '.']);
  if (fl.indexOf('SMALL MARKET') >= 0) f.push(['amber', 'AMBER: SMALL MARKET - fewer than ' + R.settings.SMALL_MARKET_M + ' million people; plan to export to neighbours.']);
  var add = function (id, test, color, text) { var x = v(id); if (isNum_(x) && test(x)) f.push([color, color.toUpperCase().replace('GREEN', 'GREEN') + ': ' + text(x)]); };
  add('PV', function (x) { return x < -1; }, 'red', function (x) { return 'Political stability score ' + x.toFixed(2) + ' (world average 0): high risk of violence or conflict.'; });
  add('PV', function (x) { return x >= -1 && x < -0.5; }, 'amber', function (x) { return 'Political stability score ' + x.toFixed(2) + ': some risk of unrest; check which regions are affected.'; });
  add('INFL3', function (x) { return x > 15; }, 'red', function (x) { return 'Inflation averages ' + x.toFixed(1) + '% a year: costs and prices change fast.'; });
  add('INFL3', function (x) { return x > 8 && x <= 15; }, 'amber', function (x) { return 'Inflation averages ' + x.toFixed(1) + '% a year: plan for regular price increases.'; });
  add('FXDEP5', function (x) { return x > 40; }, 'red', function (x) { return 'The ' + c.currency + ' lost ' + x.toFixed(0) + '% of its value against the US dollar in 5 years: imported inputs and profits sent home shrink.'; });
  add('FXDEP5', function (x) { return x > 20 && x <= 40; }, 'amber', function (x) { return 'The ' + c.currency + ' lost ' + x.toFixed(0) + '% against the US dollar in 5 years.'; });
  add('ELEC', function (x) { return x < 50; }, 'red', function (x) { return 'Only ' + x.toFixed(0) + '% of people have electricity: budget for generators or solar, and for shops without fridges.'; });
  add('ELEC', function (x) { return x >= 50 && x < 80; }, 'amber', function (x) { return x.toFixed(0) + '% of people have electricity: expect outages outside big cities.'; });
  add('LEND', function (x) { return x > 20; }, 'red', function (x) { return 'Bank loans cost about ' + x.toFixed(0) + '% a year: bring your own capital or use development lenders.'; });
  add('LPI', function (x) { return x < 2.5; }, 'amber', function (x) { return 'Logistics score ' + x.toFixed(2) + ' of 5: slow customs and poor roads raise costs.'; });
  add('HDICHG', function (x) { return x < 0; }, 'amber', function (x) { return 'Human development FELL by ' + Math.abs(x).toFixed(3) + ' in 10 years: a sign of crisis (compare Libya after 2011).'; });
  add('POV', function (x) { return x > 50; }, 'amber', function (x) { return x.toFixed(0) + '% live on under $3 a day: very small, cheap packs or institutional buyers are needed.'; });
  if (c.landlocked) f.push(['amber', 'AMBER: Landlocked - machines, packaging and exports pass through neighbouring countries\' ports (more cost and delay).']);
  add('BASW', function (x) { return x < 70; }, 'green', function (x) { return 'Only ' + x.toFixed(0) + '% of people have basic drinking water: strong need for safe water.'; });
  add('WASH', function (x) { return x > 50; }, 'green', function (x) { return x.toFixed(0) + ' deaths per 100,000 people each year from unsafe water and sanitation: proven health need.'; });
  add('STUNT', function (x) { return x > 30; }, 'green', function (x) { return x.toFixed(0) + '% of young children are stunted: strong need for protein and fortified foods.'; });
  add('CLEANCOOK', function (x) { return x < 20; }, 'green', function (x) { return 'Only ' + x.toFixed(0) + '% cook with clean fuel: a large market for cooking gas and clean stoves.'; });
  add('ELECRUR', function (x) { return x < 30; }, 'green', function (x) { return 'Only ' + x.toFixed(0) + '% of rural people have electricity: a large market for off-grid solar.'; });
  add('URBG', function (x) { return x > 3.5; }, 'green', function (x) { return 'Towns grow ' + x.toFixed(1) + '% a year: fast-growing demand for packaged food, water and housing.'; });
  add('GDPG5', function (x) { return x > 3; }, 'green', function (x) { return 'Income per person grew ' + x.toFixed(1) + '% a year on average over 5 years.'; });
  add('HDICHG', function (x) { return x > 0.05; }, 'green', function (x) { return 'Human development rose by ' + x.toFixed(3) + ' in 10 years: a rising consumer class.'; });
  BUSINESSES.forEach(function (b) {
    var cell = cellOf_(R, iso, 'IMP_' + b.id), tot = cellOf_(R, iso, b.imp);
    if (isNum_(cell.rank) && cell.rank <= 10 && cell.v > 0) f.push(['green', 'GREEN: ' + b.short + ' imports are among the 10 highest per person in Africa (' +
      fmtVal_(cell.v, indById_('IMP_' + b.id)) + ' per person, ' + fmtVal_(tot.v, indById_(b.imp)) + ' a year in ' + tot.y + '): a chance to replace imports.']);
  });
  return f;
}

/** Section F of the Country_Profile: made locally or imported, room to grow, and supplier countries. */
function renderFoodSources_(C, R, c) {
  var iso = c.iso;
  var bench = JSON.parse(props_().getProperty('GROW_BENCH_VALUES') || '{}');
  var popCell = cellOf_(R, iso, 'POP'), pg = cellOf_(R, iso, 'POPG');
  C.text('F. WHERE THE FOOD COMES FROM, AND HOW MUCH MORE PEOPLE COULD EAT (FAO food balance sheets)', 'h2');
  C.text('"Made in country" = produced / (produced + imported - exported). "Top quarter" = the amount eaten per person in the top ' + (100 - R.settings.GROW_BENCH) +
    '% of African countries. "Room to grow" = extra tonnes per year if people here ate that much. "In 5 years" = today\'s eating habits with ' +
    (isNum_(pg.v) ? 'population growth of ' + pg.v.toFixed(1) + '% a year' : 'today\'s population') + ' (no income growth assumed).', 'note', 120);
  var h = C.line(['Food', 'Eaten per person (kg/year)', 'Top quarter of Africa (kg)', 'Made in country %', 'Produced (tonnes)', 'Imported (tonnes)', 'Exported (tonnes)',
    'Eaten now (tonnes/year)', 'Room to grow (tonnes/year)', 'In 5 years (tonnes/year)', 'Year', 'What it means']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 12, 1, 3); C.height(h, 48);
  var any = false;
  FOOD_ITEMS.forEach(function (f) {
    var kg = cellOf_(R, iso, 'KGP_' + f.k), ssr = cellOf_(R, iso, 'SSR_' + f.k), pr = cellOf_(R, iso, 'PRD_' + f.k),
      im = cellOf_(R, iso, 'IMQ_' + f.k), ex = cellOf_(R, iso, 'EXQ_' + f.k), gr = cellOf_(R, iso, 'GROW_' + f.k);
    var now = isNum_(kg.v) && isNum_(popCell.v) ? Math.round(kg.v * popCell.v / 1000) : null;
    var in5 = isNum_(now) ? Math.round(now * Math.pow(1 + (isNum_(pg.v) ? pg.v : 0) / 100, 5)) : null;
    if (isNum_(kg.v) || isNum_(pr.v)) any = true;
    var r = C.line([f.name, num_(kg.v), num_(bench[f.k]), num_(ssr.v), num_(pr.v), num_(im.v), num_(ex.v), num_(now), num_(gr.v), num_(in5),
      kg.y || pr.y || '-', foodReading_(f, ssr.v, gr.v, kg.v, bench[f.k])]);
    C.merge(r, 12, 1, 3); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 62);
    C.fmt('dec1', r, 2, 1, 2); C.fmt('pct', r, 4); C.fmt('int', r, 5, 1, 6);
    if (isNum_(ssr.v)) C.style(ssr.v < 50 ? 'green' : (ssr.v < 90 ? 'amber' : 'grey'), r, 4);
    if (isNum_(gr.v) && gr.v > 0) C.style('green', r, 9);
  });
  if (!any) C.text('FAO publishes no food balance figures for ' + c.name + ' (FAO covers 47 of the 54 countries). Use neighbouring countries and local market studies instead.', 'redtext');
  C.text('Green "Made in country %" = mostly imported (under 50%): room to replace imports. Amber = partly imported. Grey = almost all made locally: you compete with local producers, not imports.', 'note');

  // who sells to this country
  C.blank();
  var sup = readSuppliers_().filter(function (x) { return x[0] === iso; });
  C.text('WHO SELLS TO ' + c.name.toUpperCase() + ' TODAY (UN Comtrade imports by supplier country; share of the import bill)', 'h2');
  if (!sup.length) {
    C.text(dataMode_() === 'SAMPLE' ? 'Supplier countries appear after menu > 2. Download real data.' :
      c.name + ' has not reported its imports by supplier country to UN Comtrade in recent years (or the download failed: see Health_Check).', 'note');
    return;
  }
  h = C.line(['Business', 'Year', 'Total imports (US$)', 'Average import price (US$ per kg)', 'Top supplier countries (share of imports, value, price per kg)']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 5, 1, L.WIDTH - 4); C.height(h, 34);
  BUSINESSES.forEach(function (b) {
    var rows = sup.filter(function (x) { return x[2] === b.id; }).sort(function (x, y) { return x[5] - y[5]; });
    if (!rows.length) return;
    var tot = rows[0][5] === 0 ? rows[0] : null;
    var list = rows.filter(function (x) { return x[5] > 0; }).map(function (x) {
      return x[6] + ' ' + (x[9] < 1 ? 'under 1' : Math.round(x[9])) + '% (' + money_(x[8]) + (isNum_(x[12]) ? ', $' + perKg_(x[12]) + '/kg' : '') + ')';
    });
    var r = C.line([b.name, String(rows[0][4]), tot ? tot[8] : '', tot && isNum_(tot[12]) ? tot[12] : '-', list.join('; ') || 'no partner detail']);
    C.merge(r, 5, 1, L.WIDTH - 4); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 42); C.fmt('usd', r, 3); C.fmt('dec2', r, 4); C.fmt('text', r, 2);
  });
  C.text('Price per kg = import value / weight, as the importing country reported it (cost at the border before duty and local transport). It is the price a local producer must beat; a supplier far cheaper than the rest may be sending lower quality. Weight is missing for some products and countries.', 'note');
  C.text('One supplier with a big share = a market you can win by matching its price and quality, or a risk if that supplier is a neighbour inside a trade bloc with no import duty. Check import duties for each supplier.', 'note');
}

function perKg_(v) { return v >= 100 ? Math.round(v).toLocaleString('en-US') : (v >= 10 ? v.toFixed(1) : v.toFixed(2)); }
function num_(v) { return isNum_(v) ? v : '-'; }
function money_(v) {
  v = Number(v) || 0;
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'bn';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'm';
  if (v >= 1e3) return '$' + Math.round(v / 1e3) + 'k';
  return '$' + Math.round(v);
}

function foodReading_(f, ssr, grow, kg, bench) {
  var t;
  if (!isNum_(ssr)) t = 'No production and trade figures. ';
  else if (ssr < 50) t = 'Mostly imported (' + Math.round(ssr) + '% made here): a local producer could replace imports; first find out why local output is low. ';
  else if (ssr < 90) t = 'Partly imported (' + Math.round(100 - ssr) + '% bought abroad): room to replace part of the imports. ';
  else if (ssr <= 110) t = 'Almost all made in the country: you would compete with local producers, not imports. ';
  else t = 'The country exports ' + f.short + ': its producers are competitive; think of supplying them or exporting. ';
  if (isNum_(grow) && grow > 0) t += 'People eat less than in the top quarter of Africa: room for about ' + fmtTonnes_(grow) + ' more a year if incomes allow.';
  else if (isNum_(kg) && isNum_(bench)) t += 'Already eaten at a high level for Africa: growth comes from population and taking share.';
  return t;
}
function fmtTonnes_(t) { return t >= 1e6 ? (t / 1e6).toFixed(1) + ' million tonnes' : (t >= 1e3 ? Math.round(t / 1e3).toLocaleString('en-US') + ' thousand tonnes' : Math.round(t) + ' tonnes'); }

function nextSteps_(R, c, bizRows) {
  var top = bizRows[0].b, top3 = bizRows.slice(0, 3).map(function (z) { return z.b.short; }).join(', ');
  var fx = cellOf_(R, c.iso, 'FXDEP5').v;
  var s = [
    'Contact ' + c.ipa + ' about incentives, industrial land and the registration steps for a ' + top.short.toLowerCase() + ' business.',
    'Ask ' + c.regulator + ' how long product registration takes for ' + top.short.toLowerCase() + ' products and which tests are needed.',
    'Check that the ' + c.currency + ' can be changed into dollars and profits sent abroad' + (isNum_(fx) ? ' (it lost ' + Math.max(0, fx).toFixed(0) + '% against the dollar in 5 years)' : '') + '. Ask a local bank and other foreign companies.',
    'Visit 20-30 shops, supermarkets and markets in the main cities: photograph prices of ' + top3.toLowerCase() + ' products and ask which brands sell out and why.',
    'Check import duties and any import bans on ' + top.hs + ' (customs tariff and AfCFTA schedules).',
    'Regional market: ' + c.blocs + '. A plant here may sell to member countries with low or no duty (check the rules of origin).'
  ];
  if (bizRows.slice(0, 3).some(function (z) { return z.b.id === 'WAT'; })) s.push('Water: test tap, well and river water at a university laboratory, and ask nurses and pharmacists about diarrhoea cases and sales of oral rehydration salts.');
  if (c.landlocked) s.push('Landlocked: get the transit time and cost from the nearest seaport for machines and packaging.');
  if (bizRows[0].x.pillars.STABLE < 50) s.push('Stability is below average: get quotes for political risk insurance (MIGA, or DFC for US investors) and check the security of the exact region you would use.');
  s.push('Work through the Investor_Checklist tab before deciding.');
  return s;
}

// =====================================================================================
// BUSINESS RANKING
// =====================================================================================
function renderRanking_(R) {
  var sh = sh_(T.RANK);
  if (!R) { noResults_(sh); return; }
  var pv = pickerValues_(sh);
  var b = bizByName_(pv[0]);
  var region = pv[1] || ALL_AFRICA;
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!b) { C.flush(); setNow_(sh, 'Please choose a business from the dropdown in cell B8.', false); return; }
  var list = R.countries.filter(function (c) { return (region === ALL_AFRICA || c.region === region) && R.biz[c.iso][b.id]; })
    .sort(function (x, y) { return R.biz[y.iso][b.id].total - R.biz[x.iso][b.id].total; });
  C.text(b.name.toUpperCase() + ' - ' + (region === ALL_AFRICA ? 'all 54 countries' : region + ' Africa (' + list.length + ' countries)'), 'h2');
  C.text('Imports counted: ' + b.hs + '. Watch: ' + b.watch, 'note');
  C.text('TOP 3 IN SHORT', 'bold');
  list.slice(0, 3).forEach(function (c, i) {
    var x = R.biz[c.iso][b.id];
    var ps = PILLARS.map(function (p) { return { n: p.name, s: x.pillars[p.id] }; }).sort(function (a, z) { return z.s - a.s; });
    C.text((i + 1) + '. ' + c.name + ' - total ' + Math.round(x.total) + (x.flags.length ? ' (' + x.flags.join(', ') + ')' : '') + '. Strongest: ' + ps[0].n + ' (' + Math.round(ps[0].s) + '), ' +
      ps[1].n + ' (' + Math.round(ps[1].s) + '). Weakest: ' + ps[4].n + ' (' + Math.round(ps[4].s) + '). Model: ' + MODEL_LABEL[x.type] + '.');
  });
  C.blank();
  var h = C.line(['Country', 'Rank in Africa', 'Total score', 'Need', 'Gap', 'Market and pay', 'Stability', 'Operating', 'Confidence %', 'Flags',
    'Imports per year (US$)', 'Imports per person (US$)', 'Suggested model']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 13, 1, 2); C.height(h, 34);
  list.forEach(function (c) {
    var x = R.biz[c.iso][b.id], imp = cellOf_(R, c.iso, b.imp), ipc = cellOf_(R, c.iso, 'IMP_' + b.id);
    var r = C.line([c.name, x.rank, x.total, x.pillars.NEED, x.pillars.GAP, x.pillars.PAY, x.pillars.STABLE, x.pillars.OPERATE, x.conf,
      x.flags.join(', '), isNum_(imp.v) ? imp.v : '-', isNum_(ipc.v) ? ipc.v : '-', MODEL_LABEL[x.type]]);
    C.merge(r, 13, 1, 2);
    C.fmt('score', r, 3, 1, 6); C.fmt('usd', r, 11); C.fmt('usd2', r, 12);
    C.style(scoreBand_(x.total), r, 3);
    ['NEED', 'GAP', 'PAY', 'STABLE', 'OPERATE'].forEach(function (p, k) { C.style(scoreBand_(x.pillars[p]), r, 4 + k); });
    if (x.flags.length) C.style('redtext', r, 10);
    if (x.conf < 60) C.style('amber', r, 9);
  });
  C.blank();
  C.text('Imports come from UN Comtrade as reported by each country (newest year available). "-" = the country did not report. Suggested model: see Start_Here.', 'note');
  C.flush();
  var cd = [['Country', 'No risk flag', 'High risk or conflict']];
  list.slice(0, 15).forEach(function (c) { var x = R.biz[c.iso][b.id]; cd.push(x.risk ? [c.name, '', x.total] : [c.name, x.total, '']); });
  while (cd.length < 16) cd.push(['', '', '']);
  sh.getRange(L.CONTENT, L.CHART_COL, 16, 3).setValues(cd).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, 15, 2).setNumberFormat(CHART_FORMATS.score);
  styleChart_(sh, 0, { title: 'Top 15 countries for ' + b.short.toLowerCase() + ', ' + region + ', ' + chartDataYear_() + ' (opportunity score, 0-100)',
    subtitle: 'Source: this workbook\'s scores (need, unmet need, ability to pay, stability, ease of operating). Amber = flagged high risk or conflict.',
    series: [{ color: CHART_COLORS.main }, { color: CHART_COLORS.country }], max: chartMax_(cd.slice(1), 1, 2), horizontal: true, stacked: true });
  setNow_(sh, b.name + ' in ' + region + ': ' + list.length + ' countries ranked. Number 1: ' + (list[0] ? list[0].name + ' (' + Math.round(R.biz[list[0].iso][b.id].total) + ')' : 'none') + '. Chart to the right.');
}

// =====================================================================================
// OPPORTUNITY MAP
// =====================================================================================
function renderMap_(R) {
  var sh = sh_(T.MAP);
  if (!R) { noResults_(sh); return; }
  var region = pickerValues_(sh)[0] || ALL_AFRICA;
  var width = 2 + BUSINESSES.length + 3;
  ensureSize_(sh, sh.getMaxRows(), Math.max(width, L.KEY_COL));
  var C = new Canvas_(sh, L.CONTENT, width);
  var list = R.countries.filter(function (c) { return region === ALL_AFRICA || c.region === region; })
    .sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  var h = C.line(['Country', 'Region'].concat(BUSINESSES.map(function (b) { return b.short; })).concat(['Best business', 'Best score', 'Flags']), 'head');
  C.height(h, 48);
  var best = {};
  list.forEach(function (c) {
    var scores = BUSINESSES.map(function (b) { return R.biz[c.iso][b.id] ? R.biz[c.iso][b.id].total : ''; });
    var bi = 0;
    scores.forEach(function (s, k) { if (isNum_(s) && s > scores[bi]) bi = k; });
    best[BUSINESSES[bi].id] = (best[BUSINESSES[bi].id] || 0) + 1;
    var flags = ((R.biz[c.iso][BUSINESSES[0].id] || {}).flags || []).join(', ');
    var r = C.line([c.name, c.region].concat(scores).concat([BUSINESSES[bi].short, scores[bi], flags]));
    if (flags) C.style('redtext', r, width);
    C.style('bold', r, width - 2);
  });
  var first = L.CONTENT + 1, last = L.CONTENT + list.length;
  var sr = C.line(['Countries where this is the best fit', ''].concat(BUSINESSES.map(function (b) { return best[b.id] || 0; })));
  C.style('grey', sr, 1, 1, width); C.style('bold', sr, 1, 1, width);
  C.blank();
  C.text('Colours: green = strong (near 100), yellow = middle (50), red = weak (near 0), compared with other African countries. Flags: HIGH RISK = Stability below ' + R.settings.RISK_GATE +
    '; CONFLICT = political stability at or below ' + R.settings.CONFLICT_LINE + '; SMALL MARKET = under ' + R.settings.SMALL_MARKET_M + ' million people. Each flag takes points off (Settings).', 'note', 220);
  C.fmt('score', first, 3, list.length, BUSINESSES.length);
  C.fmt('score', first, width - 1, list.length, 1);
  C.flush(width);
  sh.setColumnWidth(1, 200); sh.setColumnWidth(2, 80);
  for (var k = 3; k < 3 + BUSINESSES.length; k++) sh.setColumnWidth(k, 72);
  sh.setColumnWidth(width - 2, 110); sh.setColumnWidth(width - 1, 70); sh.setColumnWidth(width, 90);
  var range = sh.getRange(first, 3, Math.max(1, list.length), BUSINESSES.length);
  var rule = SpreadsheetApp.newConditionalFormatRule()
    .setGradientMinpointWithValue('#e67c73', SpreadsheetApp.InterpolationType.NUMBER, '0')
    .setGradientMidpointWithValue('#ffd666', SpreadsheetApp.InterpolationType.NUMBER, '50')
    .setGradientMaxpointWithValue('#57bb8a', SpreadsheetApp.InterpolationType.NUMBER, '100')
    .setRanges([range]).build();
  sh.setConditionalFormatRules([rule]);
  var counts = Object.keys(best).map(function (k) { return [bizById_(k).short, best[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  setNow_(sh, region + ': ' + list.length + ' countries x ' + BUSINESSES.length + ' businesses. Most often the best fit: ' +
    counts.slice(0, 3).map(function (x) { return x[0] + ' (' + x[1] + ')'; }).join(', ') + '.');
}

// =====================================================================================
// COMPARE
// =====================================================================================
function renderCompare_(R) {
  var sh = sh_(T.COMPARE);
  if (!R) { noResults_(sh); return; }
  var cs = pickerValues_(sh).map(function (n) { return countryByName_(R.countries, n); }).filter(function (c) { return c; });
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!cs.length) { C.flush(); setNow_(sh, 'Please choose at least one country in the dropdowns on row 8.', false); return; }
  C.text('A. BUSINESS SCORES (total and rank of 54)', 'h2');
  var hd = ['Business'];
  cs.forEach(function (c) { hd.push(c.name + ' score', c.name + ' rank'); });
  var h = C.line(hd, 'head'); C.height(h, 34);
  BUSINESSES.forEach(function (b) {
    var row = [b.name];
    cs.forEach(function (c) { var x = R.biz[c.iso][b.id]; row.push(x ? x.total : '', x ? x.rank : ''); });
    var r = C.line(row);
    cs.forEach(function (c, k) { var x = R.biz[c.iso][b.id]; if (x) { C.style(scoreBand_(x.total), r, 2 + 2 * k); C.fmt('score', r, 2 + 2 * k); } });
  });
  var rr = C.line(['Flags'].concat([].concat.apply([], cs.map(function (c) {
    var fl = ((R.biz[c.iso][BUSINESSES[0].id] || {}).flags || []).join(', ');
    return [fl || 'none', ''];
  }))));
  C.style('bold', rr, 1, 1, L.WIDTH);
  C.blank();
  C.text('B. EVERY INDICATOR (value and score 0-100; green = favourable, red = unfavourable)', 'h2');
  PILLARS.concat([{ id: 'CONTEXT', name: 'Background (not scored)' }]).forEach(function (p) {
    var r0 = C.line([p.name.toUpperCase()], 'bold'); C.style('grey', r0, 1, 1, L.WIDTH);
    var hh = ['Indicator (unit)'];
    cs.forEach(function (c) { hh.push(c.name, 'Score'); });
    hh.push('Africa median', (R.target || BENCH_REGIONS[0]).name + ' median (target)', 'Year(s)');
    var hr = C.line(hh, 'head'); C.style('wrap', hr, 1, 1, L.WIDTH); C.height(hr, 34);
    INDICATORS.forEach(function (ind) {
      if (ind.pillar !== p.id) return;
      var row = [ind.name + ' (' + ind.unit + ')'], years = [];
      cs.forEach(function (c) {
        var cell = cellOf_(R, c.iso, ind.id);
        row.push(isNum_(cell.v) ? fmtVal_(cell.v, ind) : '-', isNum_(cell.score) ? Math.round(cell.score) : '-');
        years.push(cell.y || '-');
      });
      var tv = playbook_(ind.id) ? targetValue_(R, ind.id, (R.target || BENCH_REGIONS[0]).id) : null;
      row.push(isNum_(R.med[ind.id]) ? fmtVal_(R.med[ind.id], ind) : '-', isNum_(tv) ? fmtVal_(tv, ind) : '-', years.join(' / '));
      var r = C.line(row);
      C.style('wrap', r, 1);
      cs.forEach(function (c, k) { var cell = cellOf_(R, c.iso, ind.id); if (isNum_(cell.score)) C.style(scoreBand_(cell.score), r, 3 + 2 * k); });
    });
  });
  C.flush();
  setNow_(sh, cs.map(function (c) { return c.name; }).join(' vs ') + ' - ' + BUSINESSES.length + ' businesses and ' + INDICATORS.length + ' indicators side by side.');
}

// =====================================================================================
// TRENDS
// =====================================================================================
function renderTrends_() {
  var sh = sh_(T.TRENDS);
  var pv = pickerValues_(sh);
  var ind = null;
  INDICATORS.forEach(function (i) { if (i.name === pv[0]) ind = i; });
  var C = new Canvas_(sh, L.CONTENT, 6);
  if (!ind) { C.flush(6); setNow_(sh, 'Please choose an indicator in cell B8.', false); return; }
  var list = countries_();
  var cs = pv.slice(1).map(function (n) { return n === NONE ? null : countryByName_(list, n); });
  var blk = readSeriesBlock_(ind.id);
  var S = readSettings_(), reg = benchByName_(S.TARGET_REGION) || BENCH_REGIONS[0];
  var tv = playbook_(ind.id) ? targetValue_({ targets: readTargets_() }, ind.id, reg.id) : null;
  C.text(ind.name + ' (' + ind.unit + '). ' + ind.meaning, 'bold', 110);
  C.text('Source: ' + ind.src + ' ' + ind.code + '. Why it matters: ' + ind.why, 'note', 110);
  C.line(['Year'].concat(cs.map(function (c, k) { return c ? c.name : (k === 0 ? '-' : ' '); })).concat(['Africa median', reg.name + ' (target)']), 'head');
  var found = 0;
  blk.years.forEach(function (y) {
    var row = [String(y)];
    cs.forEach(function (c) { var v = c && blk.byIso[c.iso] ? blk.byIso[c.iso][y] : null; if (isNum_(v)) found++; row.push(isNum_(v) ? v : ''); });
    var m = median_(Object.keys(blk.byIso).map(function (k) { return blk.byIso[k][y]; }));
    row.push(isNum_(m) ? round_(m, 4) : '', isNum_(tv) ? tv : '');
    var r = C.line(row);
    C.fmt('text', r, 1);
    C.fmt(ind.fmt, r, 2, 1, 5);
  });
  C.blank();
  C.text('SUMMARY', 'bold');
  cs.forEach(function (c) {
    if (!c) return;
    var s = blk.byIso[c.iso] || {};
    var ys = Object.keys(s).map(Number).sort(function (a, b) { return a - b; });
    if (!ys.length) { C.text(c.name + ': no data for this indicator.'); return; }
    var a = ys[0], z = ys[ys.length - 1];
    var peak = ys.reduce(function (p, y) { return s[y] > s[p] ? y : p; }, a);
    C.text(c.name + ': ' + fmtVal_(s[a], ind) + ' in ' + a + ', ' + fmtVal_(s[z], ind) + ' in ' + z +
      ' (' + (s[z] >= s[a] ? 'up' : 'down') + ' ' + fmtVal_(Math.abs(s[z] - s[a]), ind) + '). Highest: ' + fmtVal_(s[peak], ind) + ' in ' + peak + '.', null, 110);
  });
  C.text(isNum_(tv) ? 'The flat line is the target: today\'s median of ' + reg.name + ' (' + fmtWithUnit_(tv, ind) + '), drawn across all years for comparison. Change the region in Settings (TARGET_REGION).' :
    'No target line: this indicator has no region target (or the region figures are not downloaded yet).', 'note', 110);
  if (ind.id === 'HDI') C.text('Reading HDI: 0.80+ very high, 0.70-0.79 high, 0.55-0.69 medium, under 0.55 low. Libya fell after the 2011 war but stayed among the higher African scores; its business risk shows in the Stability pillar, not in HDI.', 'note', 110);
  C.flush(6);
  var ty = blk.years.filter(function (y) { return cs.some(function (c) { return c && blk.byIso[c.iso] && isNum_(blk.byIso[c.iso][y]); }); });
  styleChart_(sh, 0, { title: ind.name + ', ' + (ty.length ? ty[0] + '-' + ty[ty.length - 1] : blk.years[0] + '-' + blk.years[blk.years.length - 1]) + ' (' + ind.unit + ')',
    subtitle: 'Source: ' + (SOURCE_NAMES[ind.src] || ind.src) + ' (' + ind.code + '). Dashed: the Africa median and the ' + reg.name + ' target.',
    series: [{ color: CHART_COLORS.country }, { color: CHART_COLORS.main }, { color: CHART_COLORS.africa }, { color: CHART_COLORS.world, dashed: true }, { color: CHART_COLORS.soft, dashed: true }], line: true });
  setNow_(sh, ind.name + ' for ' + cs.filter(function (c) { return c; }).map(function (c) { return c.name; }).join(', ') + ' - ' + found + ' values found. Chart to the right of the table.',
    found > 0 ? true : false);
}

// =====================================================================================
// INDICATORS (dictionary)
// =====================================================================================
function renderIndicators_(R) {
  var sh = sh_(T.IND);
  var st = getStatus_();
  var W = readWeights_();
  var width = L.WIDTH + 4;
  ensureSize_(sh, sh.getMaxRows(), Math.max(width, L.KEY_COL));
  var reg = R && R.target ? R.target : BENCH_REGIONS[0];
  var C = new Canvas_(sh, L.CONTENT, width);
  var h = C.line(['Indicator ID', 'Indicator', 'Pillar', 'Direction', 'Unit', 'Source', 'Code', 'Used by (business)', 'Status', 'Countries with data',
    'Typical year', 'Africa median', 'What it measures', 'Why a business person cares', reg.name + ' median (target)', 'Better for people when',
    'How the gap is usually closed', 'Businesses that close it'], 'head');
  C.height(h, 34);
  INDICATORS.forEach(function (ind, k) {
    var used = BUSINESSES.filter(function (b, bi) { return W.ind[ind.id] && W.ind[ind.id][bi] > 0; }).map(function (b) { return b.short; }).join(', ');
    var status = ind.src === 'CALC' ? 'calculated' : (ind.src === 'REF' ? 'typed in' : (st[ind.id] ? st[ind.id].s : 'SAMPLE'));
    var years = R ? R.countries.map(function (c) { return cellOf_(R, c.iso, ind.id).y; }).filter(isNum_) : [];
    var pb = playbook_(ind.id);
    var src = { WB: 'World Bank', WGI: 'World Bank WGI', OWID: 'Our World in Data', CT: 'UN Comtrade', CALC: 'Calculated', REF: 'Country_Reference' }[ind.src];
    var r = C.line([ind.id, ind.name, ind.pillar === 'CONTEXT' ? 'Background' : pillarById_(ind.pillar).name, ind.dir > 0 ? 'Higher = better' : (ind.dir < 0 ? 'Lower = better' : '-'),
      ind.unit, src, ind.src === 'CT' ? 'HS ' + ind.code : ind.code, used || '-', status, R ? R.n[ind.id] : '', years.length ? median_(years) : '-', R && isNum_(R.med[ind.id]) ? R.med[ind.id] : '-', ind.meaning, ind.why,
      pb && R && isNum_(targetValue_(R, ind.id, reg.id)) ? targetValue_(R, ind.id, reg.id) : '-', betterWhen_(ind.id), pb ? pb.how : '-',
      pb && pb.biz.length ? pb.biz.map(function (id) { return bizById_(id).short; }).join(', ') : (pb ? 'none (business climate)' : '-')], 'wrap');
    C.fmt(ind.fmt, r, 12); C.fmt(ind.fmt, r, 15); C.height(r, 64);
    if (status === 'FAILED') C.style('red', r, 9); else if (status === 'SAMPLE') C.style('amber', r, 9); else if (status === 'REAL') C.style('green', r, 9);
  });
  C.flush(width);
  sh.setColumnWidth(13, 260); sh.setColumnWidth(14, 300); sh.setColumnWidth(2, 220); sh.setColumnWidth(7, 160);
  sh.setColumnWidth(15, 110); sh.setColumnWidth(16, 90); sh.setColumnWidth(17, 300); sh.setColumnWidth(18, 160);
  var failed = INDICATORS.filter(function (i) { return st[i.id] && st[i.id].s === 'FAILED'; }).length;
  setNow_(sh, INDICATORS.length + ' indicators; ' + failed + ' failed to download; data mode ' + dataMode_() + '.');
}
