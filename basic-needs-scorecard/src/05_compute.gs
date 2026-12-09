// =====================================================================================
// SCORING
// Every indicator is turned into a 0-100 score by ranking the African countries that have data:
// 100 = most favourable for a business, 0 = least favourable, 50 = middle.
// Pillar score = weighted average of its indicator scores (weights from the Weights tab).
// Total score  = weighted average of the five pillar scores, minus a penalty for HIGH RISK countries.
// Missing data never stops the scoring: the indicator is left out and the Confidence column drops.
// =====================================================================================

function computeAll_() {
  var S = readSettings_();
  var D = readData_();
  var C = countries_();
  var yr = thisYear_();

  // ---- 1. Calculated indicators ----
  var fxSkipped = {};
  C.forEach(function (c) {
    var pop = series_(D, 'POP', c.iso);
    var popAt = function (y) { if (isNum_(pop[y])) return pop[y]; for (var k = 1; k <= 3; k++) { if (isNum_(pop[y - k])) return pop[y - k]; if (isNum_(pop[y + k])) return pop[y + k]; } return null; };
    var cb = series_(D, 'CBRT', c.iso), inf = series_(D, 'INFL', c.iso), fx = series_(D, 'FX', c.iso);
    var gg = series_(D, 'GDPG', c.iso), hdi = series_(D, 'HDI', c.iso);
    var calc = { BIRTHS: {}, INFL3: {}, FXDEP5: {}, GDPG5: {}, HDICHG: {}, SEA: {} };
    var imp = {};
    BUSINESSES.forEach(function (b) { imp[b.id] = { raw: series_(D, b.imp, c.iso), out: {} }; });
    D.years.forEach(function (y) {
      var p = popAt(y);
      if (isNum_(cb[y]) && isNum_(p)) calc.BIRTHS[y] = Math.round(cb[y] * p / 1000);
      var i3 = [inf[y], inf[y - 1], inf[y - 2]].filter(isNum_);
      if (isNum_(inf[y]) && i3.length >= 2) calc.INFL3[y] = round_(mean_(i3), 2);
      if (isNum_(fx[y]) && isNum_(fx[y - 5]) && fx[y] > 0) {
        var dep = (1 - fx[y - 5] / fx[y]) * 100;
        // a currency that "gains" more than 60% in 5 years is a new currency (redenomination: Ghana 2007, Zambia 2013,
        // Mauritania 2018, Sierra Leone 2022, Zimbabwe), not real. Euro-pegged currencies gained up to 45% in 2002-2008, which is real.
        if (dep >= -60) calc.FXDEP5[y] = round_(dep, 2); else if (y >= yr - 6) fxSkipped[c.name] = true;
      }
      var g5 = [gg[y], gg[y - 1], gg[y - 2], gg[y - 3], gg[y - 4]].filter(isNum_);
      if (isNum_(gg[y]) && g5.length >= 3) calc.GDPG5[y] = round_(mean_(g5), 2);
      var old = isNum_(hdi[y - 10]) ? hdi[y - 10] : (isNum_(hdi[y - 9]) ? hdi[y - 9] : hdi[y - 11]);
      if (isNum_(hdi[y]) && isNum_(old)) calc.HDICHG[y] = round_(hdi[y] - old, 3);
      BUSINESSES.forEach(function (b) {
        var v = imp[b.id].raw[y];
        if (isNum_(v) && isNum_(p) && p > 0) imp[b.id].out[y] = round_(v / p, 4);
      });
    });
    calc.SEA[yr] = c.landlocked ? 0 : 1;
    // share of each food made in the country: production / (production + imports - exports)
    FOOD_ITEMS.forEach(function (f) {
      var pr = series_(D, 'PRD_' + f.k, c.iso), im = series_(D, 'IMQ_' + f.k, c.iso), ex = series_(D, 'EXQ_' + f.k, c.iso), out = {};
      D.years.forEach(function (y) {
        if (!isNum_(pr[y]) || (!isNum_(im[y]) && !isNum_(ex[y]))) return;
        var use = pr[y] + (im[y] || 0) - (ex[y] || 0);
        if (use > 0) out[y] = round_(100 * pr[y] / use, 1);
      });
      calc['SSR_' + f.k] = out;
    });
    Object.keys(calc).forEach(function (id) { setRowSeries_(D, id, c.iso, calc[id]); });
    BUSINESSES.forEach(function (b) { setRowSeries_(D, 'IMP_' + b.id, c.iso, imp[b.id].out); });
  });

  props_().setProperty('FX_SKIPPED', Object.keys(fxSkipped).join(', '));

  // ---- 1b. Room to grow: (level eaten in the top part of Africa - level eaten here) x people ----
  var bench = {};
  FOOD_ITEMS.forEach(function (f) {
    var latest = {};
    C.forEach(function (c) {
      var s = series_(D, 'KGP_' + f.k, c.iso);
      for (var y = yr; y >= yr - S.MAX_DATA_AGE; y--) if (isNum_(s[y])) { latest[c.iso] = { y: y, v: s[y] }; break; }
    });
    var vals = Object.keys(latest).map(function (k) { return latest[k].v; });
    if (vals.length < 5) return;
    var b = percentile_(vals, Math.max(0, Math.min(100, S.GROW_BENCH)));
    bench[f.k] = round_(b, 1);
    C.forEach(function (c) {
      var out = {}, l = latest[c.iso];
      if (l) {
        var pop = series_(D, 'POP', c.iso), p = null;
        for (var k = 0; k <= 3 && p === null; k++) p = isNum_(pop[l.y + k]) ? pop[l.y + k] : (isNum_(pop[l.y - k]) ? pop[l.y - k] : null);
        if (isNum_(p)) out[l.y] = Math.round(Math.max(0, b - l.v) * p / 1000);
      }
      setRowSeries_(D, 'GROW_' + f.k, c.iso, out);
    });
  });
  props_().setProperty('GROW_BENCH_VALUES', JSON.stringify(bench));

  // ---- 2. Latest value per row ----
  var minYear = yr - S.MAX_DATA_AGE;
  D.rows.forEach(function (r) {
    var ly = '', lv = '';
    for (var k = D.years.length - 1; k >= 0; k--) {
      var y = D.years[k];
      if (y < minYear) break;
      var v = toNum_(r[D.yearCol[y]]);
      if (v !== null) { ly = y; lv = v; break; }
    }
    r[5] = lv; r[6] = ly;
  });
  if (D.rows.length) D.sh.getRange(L.CONTENT + 1, 1, D.rows.length, D.width).setValues(D.rows);

  // ---- 3. Indicator scores ----
  var R = { settings: S, countries: C, val: {}, med: {}, n: {}, biz: {}, weights: null, warnings: [].concat(S._problems) };
  C.forEach(function (c) { R.val[c.iso] = {}; R.biz[c.iso] = {}; });
  INDICATORS.forEach(function (ind) {
    var list = [];
    C.forEach(function (c) {
      var i = D.index[ind.id] && D.index[ind.id][c.iso];
      var r = i === undefined ? null : D.rows[i];
      var v = r ? toNum_(r[5]) : null, y = r ? r[6] : '';
      R.val[c.iso][ind.id] = { v: v, y: y, score: null, rank: null };
      if (v !== null) list.push({ iso: c.iso, v: v });
    });
    R.med[ind.id] = median_(list.map(function (x) { return x.v; }));
    R.n[ind.id] = list.length;
    if (ind.dir === 0 || list.length < 5) return;
    list.forEach(function (a) {
      var worse = 0, ties = 0, better = 0;
      list.forEach(function (b) {
        var d = (a.v - b.v) * ind.dir;
        if (d > 0) worse++; else if (d < 0) better++; else ties++;
      });
      var cell = R.val[a.iso][ind.id];
      cell.score = round_(100 * (worse + 0.5 * (ties - 1)) / (list.length - 1), 1);
      cell.rank = better + 1;
    });
  });

  // ---- 4. Business scores ----
  var W = readWeights_();
  R.weights = W;
  R.warnings = R.warnings.concat(W.problems);
  BUSINESSES.forEach(function (b, bi) {
    C.forEach(function (c) {
      var pillars = {}, pillarHas = {}, possible = 0, used = 0, contrib = [];
      var pw = W.pillar[b.id], pwSum = 0;
      PILLARS.forEach(function (p) { pwSum += pw[p.id]; });
      PILLARS.forEach(function (p) {
        var sum = 0, wsum = 0, wall = 0;
        scoredIndicators_().forEach(function (ind) {
          if (ind.pillar !== p.id) return;
          var w = W.ind[ind.id] ? W.ind[ind.id][bi] : 0;
          if (!w) return;
          wall += w;
          var cell = R.val[c.iso][ind.id];
          if (isNum_(cell.score)) { sum += w * cell.score; wsum += w; contrib.push({ id: ind.id, score: cell.score, w: w, pillar: p.id }); }
        });
        pillarHas[p.id] = wsum > 0;
        pillars[p.id] = wsum > 0 ? round_(sum / wsum, 1) : 50;
        if (pwSum > 0 && wall > 0) { possible += pw[p.id] / pwSum; used += (pw[p.id] / pwSum) * (wsum / wall); }
        // turn indicator weights into their share of the total score (used for "why" sentences)
        contrib.forEach(function (x) { if (x.pillar === p.id && wsum > 0) x.share = (pwSum ? pw[p.id] / pwSum : 0) * x.w / wsum; });
      });
      var raw = 0;
      PILLARS.forEach(function (p) { raw += (pwSum ? pw[p.id] / pwSum : 0.2) * pillars[p.id]; });
      var flags = [], penalty = 0;
      var pv = R.val[c.iso].PV.v, pop = R.val[c.iso].POP.v;
      if (pillarHas.STABLE && pillars.STABLE < S.RISK_GATE) { flags.push('HIGH RISK'); penalty += S.RISK_PENALTY; }
      if (isNum_(pv) && pv <= S.CONFLICT_LINE) { flags.push('CONFLICT'); penalty += S.CONFLICT_PENALTY; }
      if (isNum_(pop) && pop < S.SMALL_MARKET_M * 1e6) { flags.push('SMALL MARKET'); penalty += S.SMALL_PENALTY; }
      var total = round_(Math.max(0, raw - penalty), 1);
      var line = S.NEED_PAY_LINE;
      var type = pillars.NEED >= line ? (pillars.PAY >= line ? 'premium' : 'mass') : (pillars.PAY >= line ? 'crowded' : 'weak');
      R.biz[c.iso][b.id] = { total: total, raw: round_(raw, 1), pillars: pillars, pillarHas: pillarHas, flags: flags,
        conf: possible ? Math.round(100 * used / possible) : 0, risk: flags.length > 0 && flags[0] !== 'SMALL MARKET', type: type, text: b[type], contrib: contrib, rank: null };
    });
    var order = C.slice().sort(function (x, y) { return R.biz[y.iso][b.id].total - R.biz[x.iso][b.id].total; });
    order.forEach(function (c, i) { R.biz[c.iso][b.id].rank = i + 1; });
  });

  writeScores_(R);
  props_().setProperty('LAST_COMPUTE', nowText_());
  return R;
}

function setRowSeries_(D, id, iso, s) {
  var i = D.index[id] && D.index[id][iso];
  if (i === undefined) return;
  var r = D.rows[i];
  D.years.forEach(function (y) { r[D.yearCol[y]] = isNum_(s[y]) ? s[y] : ''; });
}

var MODEL_LABEL = { premium: 'Premium / branded', mass: 'Mass market, low price', crowded: 'Competitive branded market', weak: 'Weak case' };

function writeScores_(R) {
  var out = [], det = [];
  var yr = thisYear_();
  R.countries.forEach(function (c) {
    BUSINESSES.forEach(function (b) {
      var x = R.biz[c.iso][b.id];
      out.push([c.iso, c.name, c.region, b.id, b.name, x.total, x.rank, x.pillars.NEED, x.pillars.GAP, x.pillars.PAY,
        x.pillars.STABLE, x.pillars.OPERATE, x.conf, x.flags.join(', '), MODEL_LABEL[x.type], x.text, x.raw]);
    });
    INDICATORS.forEach(function (ind) {
      var v = R.val[c.iso][ind.id];
      det.push([c.iso, c.name, ind.id, ind.name, ind.pillar, isNum_(v.v) ? v.v : '', v.y, isNum_(R.med[ind.id]) ? round_(R.med[ind.id], 4) : '',
        isNum_(v.rank) ? v.rank : '', R.n[ind.id], isNum_(v.score) ? v.score : '', (isNum_(v.y) && v.y < yr - 6) ? 'old' : '']);
    });
  });
  writeTable_(sh_(T.SCORES), ['ISO3', 'Country', 'Region', 'Business ID', 'Business', 'Total score', 'Rank in Africa', 'Need', 'Gap',
    'Market and pay', 'Stability', 'Operating', 'Confidence %', 'Flags', 'Model type', 'Suggested model', 'Total before penalties'], out);
  writeTable_(sh_(T.DETAIL), ['ISO3', 'Country', 'Indicator ID', 'Indicator', 'Pillar', 'Value', 'Year', 'Africa median',
    'Rank (1 = most favourable)', 'Countries with data', 'Score 0-100', 'Old data'], det);
}

/** Writes a header + rows from L.CONTENT down, clearing old rows. */
function writeTable_(sh, header, rows) {
  var w = header.length;
  ensureSize_(sh, L.CONTENT + rows.length + 2, Math.max(w, L.WIDTH), true);
  var maxR = sh.getMaxRows();
  sh.getRange(L.CONTENT, 1, maxR - L.CONTENT + 1, w).clearContent();
  sh.getRange(L.CONTENT, 1, 1, w).setValues([header]).setFontWeight('bold').setBackground(COLORS.head).setFontColor(COLORS.headText).setWrap(true);
  if (rows.length) sh.getRange(L.CONTENT + 1, 1, rows.length, w).setValues(rows);
  sh.setFrozenRows(L.CONTENT);
}

/** Reads the result tabs back (pages use this so a picker change does not recalculate everything). */
function readResults_() {
  var R = { countries: countries_(), val: {}, med: {}, n: {}, biz: {}, settings: readSettings_(), targets: readTargets_() };
  R.target = benchByName_(R.settings.TARGET_REGION);
  R.countries.forEach(function (c) { R.val[c.iso] = {}; R.biz[c.iso] = {}; });
  var sc = sh_(T.SCORES), de = sh_(T.DETAIL);
  if (!sc || sc.getLastRow() <= L.CONTENT) return null;
  var W = readWeights_();
  sc.getRange(L.CONTENT + 1, 1, sc.getLastRow() - L.CONTENT, 17).getValues().forEach(function (r) {
    if (!R.biz[r[0]]) return;
    var type = 'weak';
    Object.keys(MODEL_LABEL).forEach(function (k) { if (MODEL_LABEL[k] === r[14]) type = k; });
    R.biz[r[0]][r[3]] = { total: r[5], rank: r[6], pillars: { NEED: r[7], GAP: r[8], PAY: r[9], STABLE: r[10], OPERATE: r[11] },
      conf: r[12], flags: r[13] ? String(r[13]).split(', ') : [], risk: /HIGH RISK|CONFLICT/.test(String(r[13])), type: type, text: r[15], raw: r[16] };
  });
  de.getRange(L.CONTENT + 1, 1, de.getLastRow() - L.CONTENT, 12).getValues().forEach(function (r) {
    if (!R.val[r[0]]) return;
    R.val[r[0]][r[2]] = { v: toNum_(r[5]), y: r[6], score: toNum_(r[10]), rank: toNum_(r[8]), old: r[11] === 'old' };
    R.med[r[2]] = toNum_(r[7]); R.n[r[2]] = r[9];
  });
  // rebuild contributions for the "why" sentences
  R.countries.forEach(function (c) {
    BUSINESSES.forEach(function (b, bi) {
      var x = R.biz[c.iso][b.id];
      if (!x) return;
      x.contrib = [];
      var pw = W.pillar[b.id], pwSum = 0;
      PILLARS.forEach(function (p) { pwSum += pw[p.id]; });
      PILLARS.forEach(function (p) {
        var items = [], wsum = 0;
        scoredIndicators_().forEach(function (ind) {
          if (ind.pillar !== p.id) return;
          var w = W.ind[ind.id] ? W.ind[ind.id][bi] : 0, cell = R.val[c.iso][ind.id];
          if (w && cell && isNum_(cell.score)) { items.push({ id: ind.id, score: cell.score, w: w, pillar: p.id }); wsum += w; }
        });
        items.forEach(function (it) { it.share = (pwSum ? pw[p.id] / pwSum : 0) * it.w / wsum; x.contrib.push(it); });
      });
    });
  });
  return R;
}

// =====================================================================================
// WEIGHTS
// =====================================================================================
function readWeights_() {
  var W = { pillar: {}, ind: {}, problems: [] };
  BUSINESSES.forEach(function (b) { W.pillar[b.id] = JSON.parse(JSON.stringify(DEFAULT_PILLAR_WEIGHTS[b.id])); });
  scoredIndicators_().forEach(function (i) { W.ind[i.id] = BUSINESSES.map(function (b, bi) { return defaultWeight_(i, b, bi); }); });
  var sh = sh_(T.WEIGHTS);
  if (!sh || sh.getLastRow() <= L.CONTENT) return W;
  var vals = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, Math.max(4 + BUSINESSES.length, sh.getLastColumn())).getValues();
  // Part B columns are found by business name, so a tab made by an older version (fewer businesses) still reads right;
  // a business without a column keeps its default weights.
  var colOf = {};
  BUSINESSES.forEach(function (b, bi) { colOf[bi] = 4 + bi; });
  vals.forEach(function (r) {
    if (String(r[0]).trim() !== 'Indicator ID') return;
    BUSINESSES.forEach(function (b, bi) { colOf[bi] = r.indexOf(b.short) >= 4 ? r.indexOf(b.short) : -1; });
  });
  var clean = function (v, where) {
    if (v === '' || v === null) return 0;
    var n = Number(v);
    if (isNaN(n) || n < 0) { W.problems.push('Weight "' + v + '" at ' + where + ' is not a number of 0 or more; 0 is used.'); return 0; }
    return n;
  };
  vals.forEach(function (r, k) {
    var id = String(r[0]).trim(), row = L.CONTENT + k;
    if (bizById_(id)) {
      PILLARS.forEach(function (p, pi) { W.pillar[id][p.id] = clean(r[2 + pi], 'Weights row ' + row); });
      var s = 0; PILLARS.forEach(function (p) { s += W.pillar[id][p.id]; });
      if (s <= 0) { W.problems.push('All pillar weights for ' + id + ' are 0; equal weights are used.'); PILLARS.forEach(function (p) { W.pillar[id][p.id] = 20; }); }
    } else if (W.ind[id] && indById_(id) && indById_(id).dir !== 0) {
      BUSINESSES.forEach(function (b, bi) { if (colOf[bi] >= 0) W.ind[id][bi] = clean(r[colOf[bi]], 'Weights row ' + row); });
    }
  });
  return W;
}
