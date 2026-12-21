// =====================================================================================
// AUDIT (Health_Check)
// =====================================================================================
function runAudit_() {
  var checks = [];
  var add = function (name, result, detail) { checks.push([name, result, detail]); };
  var ss = ss_();

  // 1. Version and tabs
  var v = props_().getProperty('VERSION');
  add('Code version', v === APP.version ? 'PASS' : 'WARN', v === APP.version ? 'Workbook and code are both version ' + APP.version + '.' :
    'Workbook built with version ' + (v || 'unknown') + ', code is ' + APP.version + '. Use menu > Update workbook to this code version.');
  var missing = TAB_ORDER.filter(function (n) { return !ss.getSheetByName(n); });
  add('All tabs present', missing.length ? 'FAIL' : 'PASS', missing.length ? 'Missing: ' + missing.join(', ') + '. Use menu > Update workbook.' : TAB_ORDER.length + ' tabs found.');
  if (missing.length) { writeAudit_(checks, []); return; }

  // 2. Pickers, NOW SHOWING and CHECK lines
  Object.keys(PICKERS).forEach(function (n) {
    var sh = sh_(n), probs = [];
    PICKERS[n].forEach(function (p) {
      var cell = sh.getRange(L.PICK, p.col);
      var dv = cell.getDataValidation();
      if (!dv) probs.push(a1_(L.PICK, p.col) + ' has no dropdown');
      else if (pickerList_(p.list).indexOf(String(cell.getValue())) < 0) probs.push(a1_(L.PICK, p.col) + ' value "' + cell.getValue() + '" is not in the list');
    });
    var now = String(sh.getRange(L.NOW, 1).getValue());
    // a page whose data tab is still empty: nothing is broken, the data was not downloaded yet
    if (/^NOTHING TO SHOW: no .* tab yet/.test(now)) {
      add('Page ' + n, 'WARN', 'No data yet (' + now.replace(/^NOTHING TO SHOW: /, '') + '). Use menu > Download growth, ladder, car, skills and economy data only (about 9 minutes), then Run full audit again.');
      return;
    }
    if (now.indexOf('NOW SHOWING') !== 0) probs.push('NOW SHOWING line says: "' + now.slice(0, 80) + '"');
    if (String(sh.getRange(L.CHECK, 1).getFormula()).indexOf('=IF(') !== 0) probs.push('the warning formula in A' + L.CHECK + ' is missing');
    if (String(sh.getRange(L.PICK, L.KEY_COL).getValue()) !== pickerValues_(sh).join('|')) probs.push('the page was not redrawn after the last dropdown change');
    add('Page ' + n, probs.length ? 'FAIL' : 'PASS', probs.length ? probs.join('; ') + '. Use menu > Refresh the page I am looking at.' : 'Dropdowns work and the page matches the selection.');
  });
  var charts = {}; charts[T.PROFILE] = 2; charts[T.RANK] = 1; charts[T.TRENDS] = 1; charts[T.GROWTH] = 1; charts[T.LADDER] = 1; charts[T.CARS] = 1; charts[T.SKILLS] = 1; charts[T.ECON] = 2; charts[T.IDEAS] = 1;
  Object.keys(charts).forEach(function (n) {
    var k = sh_(n).getCharts().length;
    add('Charts on ' + n, k === charts[n] ? 'PASS' : 'WARN', k + ' of ' + charts[n] + ' charts found.' + (k === charts[n] ? '' : ' Use menu > Update workbook to redraw them.'));
  });

  // 3. Data
  var D = readData_(), lay = [];
  INDICATORS.forEach(function (ind) { var n = D.index[ind.id] ? Object.keys(D.index[ind.id]).length : 0; if (n !== COUNTRIES.length) lay.push(ind.id + ' (' + n + ' rows)'); });
  var noCol = dataYears_().filter(function (y) { return !(y in D.yearCol); });
  if (noCol.length) add('Year columns', 'WARN', 'The Data tab has no column for ' + noCol.join(', ') + '. Menu > 2. Download real data or Update workbook adds it.');
  add('Data tab layout', lay.length ? 'FAIL' : 'PASS', lay.length ? 'Indicators without 54 rows: ' + lay.join(', ') + '. Use menu > Update workbook.' :
    INDICATORS.length + ' indicators x ' + COUNTRIES.length + ' countries, years ' + D.years[0] + '-' + D.years[D.years.length - 1] + '.');
  var mode = dataMode_();
  var supIso = {};
  readSuppliers_().forEach(function (r) { supIso[r[0]] = true; });
  var nSup = Object.keys(supIso).length;
  add('Data mode', mode === 'SAMPLE' ? 'WARN' : 'PASS', mode === 'SAMPLE' ? 'SAMPLE (invented) data. Use menu > 2. Download real data before any decision.' :
    'REAL data. Last download: ' + (props_().getProperty('LAST_DOWNLOAD_TEXT') || 'unknown') + '.');
  var st = getStatus_(), failed = [], real = 0, faoFailed = 0, faoMsg = '';
  INDICATORS.forEach(function (i) {
    if (i.src === 'CALC' || i.src === 'REF') return;
    var s = st[i.id] ? st[i.id].s : 'SAMPLE';
    if (s === 'FAILED' && i.src === 'FAO') { faoFailed++; faoMsg = (st[i.id].msg || '').slice(0, 120); }
    else if (s === 'FAILED') failed.push(i.name + ' (' + (st[i.id].msg || '').slice(0, 80) + ')');
    if (s === 'REAL') real++;
  });
  if (faoFailed) failed.push('FAO food balance sheets, ' + faoFailed + ' indicators (' + faoMsg + '; if FAO moved the file, put the new address in FAO_FILE on Settings)');
  if (mode === 'REAL') add('Supplier countries', nSup >= 30 ? 'PASS' : 'WARN', nSup + ' of ' + COUNTRIES.length + ' countries have supplier-country data on the Suppliers tab' +
    (nSup >= 30 ? '.' : '. Countries that do not report to UN Comtrade have none; if most are missing, run menu > 2 again later.'));
  // region targets (Gap_To_Target page)
  var TG = readTargets_().byId, tReal = 0, tFail = [], tWithTarget = 0;
  benchIndicators_().forEach(function (ind) {
    var t = TG[ind.id];
    if (!playbook_(ind.id)) return;
    tWithTarget++;
    if (t && t.data === 'REAL') tReal++;
    else if (t && t.data === 'FAILED') tFail.push(ind.name);
  });
  if (mode === 'REAL') add('Region targets', tReal >= tWithTarget * 0.8 ? 'PASS' : 'WARN', tReal + ' of ' + tWithTarget + ' indicators with a target have region figures (Targets tab)' +
    (tFail.length ? '; missing: ' + tFail.slice(0, 8).join(', ') + (tFail.length > 8 ? ' and ' + (tFail.length - 8) + ' more' : '') + '. Run menu > 2 again later.' : '.'));
  // growth figures (Growth_Ranking) and export ladders (Value_Ladder)
  var gm = growthMeta_() || {}, lm = ladderMeta_() || {};
  var gl = readGrowth_().list.length, nl = readLadderRows_().length;
  if (gm.mode === 'REAL') add('Growth figures', gm.imf >= 150 ? 'PASS' : 'WARN', 'IMF growth for ' + (gm.imf || 0) + ' countries, ' + (gm.wb || 0) + ' of ' + GROWTH_WB.length +
    ' World Bank figures; ' + gl + ' countries on Growth_Data (' + (gm.when || '?') + ').' + (gm.msg ? ' ' + gm.msg + '.' : '') + (gm.imf >= 150 ? '' : ' Run menu > Download growth, ladder, car, skills and economy data only again later.'));
  else if (mode === 'REAL') add('Growth figures', 'WARN', gm.mode === 'FAILED' ? 'The IMF and World Bank growth figures could not be downloaded: ' + (gm.msg || '') + '. Try menu > Download growth, ladder, car, skills and economy data only.' :
    'No real growth figures yet' + (gm.mode === 'SAMPLE' ? ' (SAMPLE)' : '') + '. Use menu > Download growth, ladder, car, skills and economy data only.');
  if (lm.mode === 'REAL') add('Export ladders', !lm.failed ? 'PASS' : 'WARN', nl + ' rows of UN Comtrade exports for ' + LADDERS.length + ' products on Ladder_Data (' + (lm.when || '?') + ').' + (lm.msg ? ' ' + lm.msg + '.' : ''));
  else if (mode === 'REAL') add('Export ladders', 'WARN', lm.mode === 'FAILED' ? 'UN Comtrade exports could not be downloaded. Try menu > Download growth, ladder, car, skills and economy data only later.' :
    'No real export figures yet' + (lm.mode === 'SAMPLE' ? ' (SAMPLE)' : '') + '. Use menu > Download growth, ladder, car, skills and economy data only.');
  // car figures (Car_Imports) and skills figures (Skills_Industry)
  var cm = carMeta_() || {}, sm = skillsMeta_() || {};
  if (cm.mode === 'REAL') {
    var CDa = readCars_(), nCar = COUNTRIES.filter(function (c) { return carYear_(CDa, c[0]) !== null; }).length;
    add('Car imports', !cm.failed && nCar >= 45 ? 'PASS' : 'WARN', nCar + ' of 54 countries have car import figures on Car_Data (' + (cm.when || '?') + ').' + (cm.msg ? ' ' + cm.msg + '.' : ''));
  } else if (mode === 'REAL') add('Car imports', 'WARN', cm.mode === 'FAILED' ? 'UN Comtrade car figures could not be downloaded. Try menu > Download growth, ladder, car, skills and economy data only later.' :
    'No real car figures yet' + (cm.mode === 'SAMPLE' ? ' (SAMPLE)' : '') + '. Use menu > Download growth, ladder, car, skills and economy data only.');
  if (sm.mode === 'REAL') add('Skills figures', sm.n === SKILLS_WB.length ? 'PASS' : 'WARN', sm.n + ' of ' + SKILLS_WB.length + ' World Bank skills figures on Skills_Data (' + (sm.when || '?') + ').' + (sm.msg ? ' ' + sm.msg + '.' : ''));
  else if (mode === 'REAL') add('Skills figures', 'WARN', sm.mode === 'FAILED' ? 'World Bank skills figures could not be downloaded. Try menu > Download growth, ladder, car, skills and economy data only later.' :
    'No real skills figures yet' + (sm.mode === 'SAMPLE' ? ' (SAMPLE)' : '') + '. Use menu > Download growth, ladder, car, skills and economy data only.');
  var em = econMeta_() || {};
  if (em.mode === 'REAL') add('Economy figures', em.n === ECON_FIGS.length && em.list === 'World Bank' ? 'PASS' : 'WARN', em.n + ' of ' + ECON_FIGS.length + ' IMF and World Bank economy figures on Economy_Data (' + (em.when || '?') + ').' + (em.msg ? ' ' + em.msg + '.' : ''));
  else if (mode === 'REAL') add('Economy figures', 'WARN', em.mode === 'FAILED' ? 'IMF and World Bank economy figures could not be downloaded. Try menu > Download growth, ladder, car, skills and economy data only later.' :
    'No real economy figures yet' + (em.mode === 'SAMPLE' ? ' (SAMPLE)' : '') + '. Use menu > Download growth, ladder, car, skills and economy data only.');
  if (mode === 'REAL') add('Downloads', failed.length ? 'WARN' : 'PASS', real + ' indicators loaded' + (failed.length ? '; failed (left out of scores): ' + failed.join('; ') + '. Try menu > 2 again later.' : '.'));

  // 4. Coverage
  var R = readResults_();
  var cov = [];
  if (R) {
    var thin = [], old = [];
    INDICATORS.forEach(function (ind) {
      var n = R.n[ind.id] || 0;
      var ys = R.countries.map(function (c) { return cellOf_(R, c.iso, ind.id).y; }).filter(isNum_);
      var ty = ys.length ? median_(ys) : '';
      var stat = ind.src === 'CALC' ? 'calculated' : (ind.src === 'REF' ? 'typed in' : (st[ind.id] ? st[ind.id].s : 'SAMPLE'));
      var note = n === 0 ? 'No data: left out of all scores.' : (n < 20 ? 'Few countries: score less reliable.' : (isNum_(ty) && ty < thisYear_() - 6 ? 'Old data.' : ''));
      if (ind.dir !== 0 && n > 0 && n < 20) thin.push(ind.id + ' (' + n + ')');
      if (ind.dir !== 0 && isNum_(ty) && ty < thisYear_() - 6) old.push(ind.id + ' (' + ty + ')');
      cov.push([ind.id, ind.name, stat, n, ty, note]);
    });
    add('Indicators with few countries', thin.length ? 'WARN' : 'PASS', thin.length ? 'Fewer than 20 countries have data: ' + thin.join(', ') + '.' : 'Every scored indicator covers at least 20 countries.');
    add('Old indicators', old.length ? 'WARN' : 'PASS', old.length ? 'Typical year more than 6 years ago: ' + old.join(', ') + '.' : 'All scored indicators are recent.');
    var weak = [];
    R.countries.forEach(function (c) {
      var low = BUSINESSES.filter(function (b) { return R.biz[c.iso][b.id] && R.biz[c.iso][b.id].conf < 60; }).length;
      if (low > BUSINESSES.length / 2) weak.push(c.name);
    });
    add('Countries with thin data', weak.length ? 'WARN' : 'PASS', weak.length ? 'Confidence under 60% for most businesses: ' + weak.join(', ') + '. Treat their scores with care.' : 'Every country has enough data.');

    // 5. Scores
    var bad = [];
    BUSINESSES.forEach(function (b) {
      var ranks = {}, n = 0;
      R.countries.forEach(function (c) {
        var x = R.biz[c.iso][b.id];
        if (!x || !isNum_(x.total) || x.total < 0 || x.total > 100) { bad.push(c.iso + '/' + b.id + ' total'); return; }
        if (ranks[x.rank]) bad.push(b.id + ' rank ' + x.rank + ' used twice');
        ranks[x.rank] = true; n++;
      });
      if (n !== R.countries.length) bad.push(b.id + ': ' + n + ' countries scored');
    });
    add('Scores', bad.length ? 'FAIL' : 'PASS', bad.length ? bad.slice(0, 20).join('; ') + '. Use menu > 3. Recalculate.' :
      R.countries.length + ' countries x ' + BUSINESSES.length + ' businesses scored 0-100, ranks 1-' + R.countries.length + ' unique. Last calculated ' + (props_().getProperty('LAST_COMPUTE') || '?') + '.');
  } else add('Scores', 'FAIL', 'No scores yet. Use menu > 1. Build workbook or 3. Recalculate.');

  // 6. Weights and settings
  var W = readWeights_(), S = readSettings_();
  add('Weights', W.problems.length ? 'WARN' : 'PASS', W.problems.length ? W.problems.slice(0, 10).join(' ') : 'All weights are valid numbers.');
  var stale = String(sh_(T.WEIGHTS).getRange(L.NOW, 1).getValue()).indexOf('NOT YET APPLIED') === 0;
  if (stale) add('Weights applied', 'WARN', 'Weights were changed but scores were not recalculated. Use menu > 3. Recalculate.');
  var fxs = props_().getProperty('FX_SKIPPED');
  if (fxs) add('Currency loss', 'WARN', 'Currency loss could not be calculated for: ' + fxs + '. The currency was probably replaced by a new one (official rates jump); check the news.');
  add('Settings', S._problems.length ? 'WARN' : 'PASS', S._problems.length ? S._problems.join(' ') : 'All settings are valid.');

  // 7. Jobs, triggers and size
  var job = AUDIT_INSIDE_JOB ? null : getJob_();
  add('Background job', job ? 'WARN' : 'PASS', job ? 'Job "' + job.name + '" is at step ' + (job.pos + 1) + ' of ' + job.steps.length + '. If it does not move for 10 minutes use menu > Stop all background jobs.' :
    'No job running. Last: ' + (props_().getProperty('LAST_JOB') || 'none') + '.');
  var errs = JSON.parse(props_().getProperty('LAST_JOB_ERRORS') || '[]');
  if (errs.length) add('Problems in the last job', 'WARN', errs.slice(0, 12).join(' | '));
  var cells = 0;
  ss.getSheets().forEach(function (s) { cells += s.getMaxRows() * s.getMaxColumns(); });
  add('Workbook size', cells < 8000000 ? 'PASS' : 'WARN', cells.toLocaleString('en-US') + ' cells used of the 10,000,000 Google allows.');
  add('Monthly automatic update', 'PASS', S.AUTO_UPDATE === 'ON' ? 'ON (1st of each month).' : 'OFF. Switch it on with the menu if you want fresh data every month.');
  writeAudit_(checks, cov);
}

function writeAudit_(checks, cov) {
  var sh = sh_(T.HEALTH);
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  var n = { PASS: 0, WARN: 0, FAIL: 0 };
  checks.forEach(function (c) { n[c[1]]++; });
  C.text('AUDIT RESULT ' + nowText_() + ': ' + n.PASS + ' PASS, ' + n.WARN + ' WARN, ' + n.FAIL + ' FAIL. ' +
    'A real Google Sheet can still behave differently from tests: if a page looks wrong, take a screenshot and use menu > Refresh the page.', 'h2', 140);
  var h = C.line(['Check', 'Result', 'Details']); C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 3, 1, L.WIDTH - 2);
  checks.forEach(function (c) {
    var r = C.line(c);
    C.merge(r, 3, 1, L.WIDTH - 2); C.style('wrap', r, 1, 1, L.WIDTH);
    C.height(r, Math.min(160, 21 * Math.max(1, Math.ceil(String(c[2]).length / 150))));
    C.style(c[1] === 'PASS' ? 'green' : (c[1] === 'WARN' ? 'amber' : 'red'), r, 2);
  });
  if (cov.length) {
    C.blank();
    C.text('DATA COVERAGE PER INDICATOR', 'h2');
    var hh = C.line(['Indicator ID', 'Indicator', '', 'Status', 'Countries with data', 'Typical year', 'Note']);
    C.style('head', hh, 1, 1, L.WIDTH); C.merge(hh, 2, 1, 2); C.merge(hh, 7, 1, L.WIDTH - 6);
    cov.forEach(function (x) {
      var r = C.line([x[0], x[1], '', x[2], x[3], x[4], x[5]]);
      C.merge(r, 2, 1, 2); C.merge(r, 7, 1, L.WIDTH - 6);
      if (x[2] === 'FAILED' || x[3] === 0) C.style('red', r, 4, 1, 2); else if (x[3] < 20) C.style('amber', r, 5);
    });
  }
  C.flush();
  props_().setProperty('LAST_AUDIT', n.PASS + ' PASS, ' + n.WARN + ' WARN, ' + n.FAIL + ' FAIL');
  return n;
}
