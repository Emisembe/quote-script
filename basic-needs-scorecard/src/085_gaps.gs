// =====================================================================================
// GAP TO TARGET: how far a country is from the median of another region, how such gaps are
// usually closed, and which of the businesses close them. A gap is a market that is not served yet.
// Targets never change the scores (they are context, like a second ruler).
// =====================================================================================

/** The target of an indicator for a region (the 3- and 5-year averages use the single-year figure). */
function targetValue_(R, id, regId) {
  var p = playbook_(id), src = (p && p.from) || id;
  var t = R.targets && R.targets.byId[src];
  return t && isNum_(t.vals[regId]) ? t.vals[regId] : null;
}

/** Everything about one gap: value, target, gap, behind or not, and how big it is in people or tonnes. */
function gapInfo_(R, iso, ind, regId) {
  var p = playbook_(ind.id);
  var cell = cellOf_(R, iso, ind.id);
  var t = targetValue_(R, ind.id, regId);
  var g = { ind: ind, p: p, v: cell.v, y: cell.y, target: t, gap: null, behind: false, rel: 0, size: '' };
  if (!p || !isNum_(cell.v) || !isNum_(t)) return g;
  g.gap = t - cell.v;
  var scale = ind.unit.indexOf('-2.5') >= 0 ? 5 : Math.max(Math.abs(t), Math.abs(cell.v), 1e-9);
  g.rel = Math.abs(g.gap) / scale;
  g.behind = p.good * g.gap > 0 && g.rel >= 0.02; // less than 2% away counts as "at the target"
  if (g.behind) g.size = gapSize_(R, iso, p, Math.abs(g.gap));
  return g;
}

/** "25.3 million more people", "1,200 fewer deaths a year", "45 thousand tonnes more a year". */
function gapSize_(R, iso, p, d) {
  var v = function (id) { return cellOf_(R, iso, id).v; };
  var pop = v('POP'), births = v('BIRTHS'), urb = v('URB'), kids = v('KIDS'), ha = v('ARABLE');
  var mf = p.good > 0 ? 'more' : 'fewer';
  if (!isNum_(pop)) return '';
  switch (p.size) {
    case 'pop': return count_(d / 100 * pop) + ' ' + mf + ' people';
    case 'rural': return isNum_(urb) ? count_(d / 100 * pop * (1 - urb / 100)) + ' ' + mf + ' rural people' : '';
    case 'urban': return isNum_(urb) ? count_(d / 100 * pop * urb / 100) + ' ' + mf + ' town dwellers' : '';
    case 'adults': return count_(d / 100 * pop * (1 - (isNum_(kids) ? kids : 40) / 100)) + ' ' + mf + ' adults';
    case 'under5': return isNum_(births) ? count_(d / 100 * births * 5) + ' ' + mf + ' young children' : '';
    case 'babies': return isNum_(births) ? count_(d / 100 * births / 2) + ' ' + mf + ' babies' : '';
    case 'deaths5': return count_(d * pop / 1e5) + ' fewer deaths a year';
    case 'births': return isNum_(births) ? count_(d * births / 1000) + ' fewer child deaths a year' : '';
    case 'cases': return count_(d * pop / 1000) + ' fewer cases a year';
    case 'kg': return fmtTonnes_(d * pop / 1000) + (p.good > 0 ? ' more a year' : ' a year to collect and treat');
    case 'per100': return count_(d * pop / 100) + ' more subscriptions';
    case 'usd': return money_(d * pop) + ' more a year';
    case 'ha': return isNum_(ha) ? fmtTonnes_(d * ha / 1000) + ' more a year' : '';
  }
  return '';
}
function count_(n) {
  n = Math.round(n);
  return n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : (n >= 1e4 ? Math.round(n / 1e3).toLocaleString('en-US') + ' thousand' : n.toLocaleString('en-US'));
}
/** "+46.0 points", "-12.5" (units ending in % are points). */
function gapText_(g) {
  if (!isNum_(g.gap)) return '-';
  var s = (g.gap > 0 ? '+' : '-') + fmtVal_(Math.abs(g.gap), g.ind);
  return g.ind.unit.indexOf('%') === 0 ? s + ' points' : s;
}
function bizScores_(R, iso, ids) {
  return ids.map(function (id) {
    var b = bizById_(id), x = R.biz[iso][id];
    return b.short + (x ? ' (' + Math.round(x.total) + ')' : '');
  }).join(', ');
}
/** True if the Targets tab holds any figures (sample or real). */
function hasTargets_(R) {
  return Object.keys((R.targets || {}).byId || {}).some(function (id) {
    var t = R.targets.byId[id];
    return BENCH_REGIONS.some(function (reg) { return isNum_(t.vals[reg.id]); });
  });
}
/** All gaps of a country against one region, split into business opportunities, business-climate gaps and strengths. */
function gapsFor_(R, iso, regId) {
  var all = INDICATORS.filter(function (ind) { return playbook_(ind.id); }).map(function (ind) { return gapInfo_(R, iso, ind, regId); });
  var known = all.filter(function (g) { return isNum_(g.v) && isNum_(g.target); });
  var byRel = function (a, b) { return b.rel - a.rel; };
  return {
    known: known,
    opp: known.filter(function (g) { return g.behind && g.p.biz.length; }).sort(byRel),
    climate: known.filter(function (g) { return g.behind && !g.p.biz.length; }).sort(byRel),
    ahead: known.filter(function (g) { return !g.behind; }).sort(function (a, b) { return a.ind.name < b.ind.name ? -1 : 1; })
  };
}
/** Businesses ranked by how many gaps they help close (then by their score in the country). */
function gapBusinesses_(R, iso, opp) {
  var map = {};
  opp.forEach(function (g) { g.p.biz.forEach(function (id) { (map[id] = map[id] || []).push(g.ind.name); }); });
  return Object.keys(map).map(function (id) { return { b: bizById_(id), x: R.biz[iso][id], gaps: map[id] }; })
    .sort(function (a, b) { return (b.gaps.length - a.gaps.length) || ((b.x ? b.x.total : 0) - (a.x ? a.x.total : 0)); });
}

function renderGaps_(R) {
  var sh = sh_(T.GAPS);
  if (!R) { noResults_(sh); return; }
  var pv = pickerValues_(sh);
  var c = countryByName_(R.countries, pv[0]);
  var reg = benchByName_(pv[1]) || R.target || BENCH_REGIONS[0];
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!c) { C.flush(); setNow_(sh, 'Please choose a country from the dropdown list in cell B8.', false); return; }
  if (!hasTargets_(R)) {
    C.text('There are no region figures yet. Use menu "' + APP.menu + '" > 2. Download real data (or 1. Build workbook for practice numbers).', 'redtext');
    C.flush(); setNow_(sh, 'no region figures on the Targets tab yet.', false); return;
  }
  var iso = c.iso, tn = reg.name + ' median (target)';
  var G = gapsFor_(R, iso, reg.id);

  C.text(c.name.toUpperCase() + ' COMPARED WITH ' + reg.name.toUpperCase() + ': ' + reg.why, 'h2', 120);
  C.text('Target = the middle country of ' + reg.name + ' (half of its countries are above, half below), using each country\'s newest figure. ' +
    'A gap is the distance to that level. Where a gap means people lack something, it is a market not yet served: the businesses listed close it. ' +
    'The scores do not change; the targets are a second ruler next to the Africa median.', 'note', 120);

  // ---- A. Businesses that close the most gaps ----
  C.blank();
  C.text('A. BUSINESSES THAT CLOSE THE MOST GAPS IN ' + c.name.toUpperCase(), 'h2');
  var gb = gapBusinesses_(R, iso, G.opp);
  if (!gb.length) C.text(c.name + ' is at or above the ' + reg.name + ' level on every indicator with a business answer. Try a richer target region.', 'note');
  else {
    var h = C.line(['Business', 'Gaps it helps close', 'Opportunity score here', 'Rank in Africa', 'Which gaps']);
    C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 5, 1, L.WIDTH - 4);
    gb.forEach(function (z) {
      var r = C.line([z.b.name, z.gaps.length, z.x ? z.x.total : '-', z.x ? z.x.rank + ' of 54' : '-', z.gaps.join('; ')]);
      C.merge(r, 5, 1, L.WIDTH - 4); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34); C.fmt('score', r, 3);
      if (z.x) C.style(scoreBand_(z.x.total), r, 3);
    });
    C.text('Read it together: a business that closes many gaps AND has a high opportunity score is the strongest case. A big gap with a low score means the need is there but stability, buying power or operating conditions are weak.', 'note', 120);
  }

  // ---- B. Gaps that are business opportunities ----
  var gapTable = function (list, withBiz) {
    var head = ['Indicator (unit)', c.name, 'Year', 'Africa median', tn, 'Gap to target', 'How many (at the target level)', 'How the gap is usually closed'];
    if (withBiz) head.push('', '', '', 'Businesses that close it (score here)');
    var hh = C.line(head);
    C.style('head', hh, 1, 1, L.WIDTH); C.height(hh, 48);
    if (withBiz) { C.merge(hh, 8, 1, 4); C.merge(hh, 12, 1, 3); } else C.merge(hh, 8, 1, L.WIDTH - 7);
    list.forEach(function (g) {
      var row = [g.ind.name + ' (' + g.ind.unit + ')', g.v, g.y || '-', isNum_(R.med[g.ind.id]) ? R.med[g.ind.id] : '-', g.target, gapText_(g), g.size || '-', g.p.how];
      if (withBiz) row.push('', '', '', bizScores_(R, iso, g.p.biz));
      var r = C.line(row);
      if (withBiz) { C.merge(r, 8, 1, 4); C.merge(r, 12, 1, 3); } else C.merge(r, 8, 1, L.WIDTH - 7);
      C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 62);
      C.fmt(g.ind.fmt, r, 2); C.fmt(g.ind.fmt, r, 4, 1, 2); C.fmt('text', r, 3);
      C.style(g.rel >= 0.5 ? 'green' : (g.rel >= 0.2 ? 'amber' : 'grey'), r, 6);
    });
  };
  C.blank();
  C.text('B. GAPS THAT ARE BUSINESS OPPORTUNITIES (biggest gap first)', 'h2');
  if (!G.opp.length) C.text('None: ' + c.name + ' is at or above the ' + reg.name + ' level wherever the data allows.', 'note');
  else {
    gapTable(G.opp, true);
    C.text('Gap colour: green = more than half of the way still to go, amber = a fifth to a half, grey = small. "How many" turns the gap into customers or tonnes with today\'s population; it is a size, not a forecast.', 'note', 120);
  }

  // ---- C. Business-climate gaps ----
  C.blank();
  C.text('C. GAPS WITH NO PRODUCT TO SELL (business climate, policy and social goals: risks and context to know)', 'h2');
  if (!G.climate.length) C.text('None: at or above the ' + reg.name + ' level wherever the data allows.', 'note');
  else gapTable(G.climate, false);

  // ---- D. Where the country is already at or above the target ----
  C.blank();
  C.text('D. WHERE ' + c.name.toUpperCase() + ' ALREADY MATCHES OR BEATS ' + reg.name.toUpperCase(), 'h2');
  if (!G.ahead.length) C.text('Nowhere yet.', 'note');
  else {
    var ha = C.line(['Indicator (unit)', c.name, 'Year', 'Africa median', tn, 'Difference', 'Why it matters']);
    C.style('head', ha, 1, 1, L.WIDTH); C.merge(ha, 7, 1, L.WIDTH - 6); C.height(ha, 34);
    G.ahead.forEach(function (g) {
      var r = C.line([g.ind.name + ' (' + g.ind.unit + ')', g.v, g.y || '-', isNum_(R.med[g.ind.id]) ? R.med[g.ind.id] : '-', g.target, gapText_(g), g.ind.why]);
      C.merge(r, 7, 1, L.WIDTH - 6); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34);
      C.fmt(g.ind.fmt, r, 2); C.fmt(g.ind.fmt, r, 4, 1, 2); C.fmt('text', r, 3); C.style('green', r, 2);
    });
  }

  // ---- E. All regions side by side ----
  C.blank();
  C.text('E. ALL REGIONS SIDE BY SIDE (median of each region; ' + c.name + ' and the Africa median for comparison)', 'h2');
  var he = C.line(['Indicator (unit)', c.name, 'Africa median'].concat(BENCH_REGIONS.map(function (x) { return x.name; })).concat(['Better for people when', 'Region data']));
  C.style('head', he, 1, 1, L.WIDTH); C.height(he, 62);
  benchIndicators_().forEach(function (ind) {
    var t = R.targets.byId[ind.id] || emptyTarget_();
    var cell = cellOf_(R, iso, ind.id);
    var r = C.line([ind.name + ' (' + ind.unit + ')', isNum_(cell.v) ? cell.v : '-', isNum_(R.med[ind.id]) ? R.med[ind.id] : '-']
      .concat(BENCH_REGIONS.map(function (x) { return isNum_(t.vals[x.id]) ? t.vals[x.id] : '-'; }))
      .concat([betterWhen_(ind.id), t.data || '-']));
    C.style('wrap', r, 1); C.fmt(ind.fmt, r, 2, 1, 2 + BENCH_REGIONS.length);
    var ri = BENCH_REGIONS.indexOf(reg);
    if (ri >= 0) C.style('amber', r, 4 + ri);
  });
  C.text('Countries counted and years used for each region are on the Targets tab. North America is the middle of only two countries (USA and Canada).', 'note', 120);
  C.flush();
  var best = gb.slice(0, 3).map(function (z) { return z.b.short + ' (' + z.gaps.length + ')'; }).join(', ');
  setNow_(sh, c.name + ' vs ' + reg.name + ': behind on ' + (G.opp.length + G.climate.length) + ' of ' + G.known.length + ' indicators with a target; ' +
    G.opp.length + ' of these gaps are business opportunities. ' + (best ? 'Businesses that close the most gaps: ' + best + '.' : ''));
}

/** Short version for the Country_Profile: the biggest opportunity gaps against the target region in Settings. */
function renderProfileGaps_(C, R, c) {
  var reg = R.target || BENCH_REGIONS[0];
  C.text('D2. BIGGEST GAPS TO THE TARGET (' + reg.name + ' median, set in Settings) = BUSINESS OPPORTUNITIES', 'h2');
  if (!hasTargets_(R)) { C.text('Region targets appear after menu > 2. Download real data.', 'note'); return; }
  var G = gapsFor_(R, c.iso, reg.id);
  if (!G.opp.length) { C.text(c.name + ' is at or above the ' + reg.name + ' level wherever the data allows. See the Gap_To_Target tab to compare with other regions.', 'note'); return; }
  G.opp.slice(0, 6).forEach(function (g, i) {
    C.text((i + 1) + '. ' + g.ind.name + ': ' + fmtWithUnit_(g.v, g.ind) + ' here, ' + fmtWithUnit_(g.target, g.ind) + ' in ' + reg.name +
      (g.size ? ' (' + g.size + ' at that level)' : '') + '. How it is closed: ' + g.p.how + ' Businesses: ' + bizScores_(R, c.iso, g.p.biz) + '.', null, 140);
  });
  C.text('All gaps, the business-climate gaps and every region side by side: Gap_To_Target tab. Numbers in brackets after a business = its opportunity score here.', 'note');
}
