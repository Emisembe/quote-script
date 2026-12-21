// =====================================================================================
// MENU, PICKERS (onEdit) AND BACKGROUND JOBS
// =====================================================================================

function onOpen() {
  SpreadsheetApp.getUi().createMenu(APP.menu)
    .addItem('1. Build workbook (sample data, about 5 minutes)', 'menuBuild')
    .addItem('2. Download real data (World Bank, UNDP, FAO, UN Comtrade)', 'menuDownload')
    .addItem('3. Recalculate scores and pages (after changing weights)', 'menuRecalculate')
    .addItem('Download growth, ladder, car, skills and economy data only (about 9 minutes)', 'menuDownloadExtra')
    .addSeparator()
    .addItem('Refresh the page I am looking at', 'menuRefreshPage')
    .addItem('Run full audit (Health_Check)', 'menuAudit')
    .addItem('Show progress of a running download', 'menuProgress')
    .addSeparator()
    .addItem('Reset weights to the defaults', 'menuResetWeights')
    .addItem('Turn monthly automatic update ON / OFF', 'menuToggleAuto')
    .addItem('Update workbook to this code version (keeps your data)', 'menuUpdate')
    .addItem('Stop all background jobs', 'menuStop')
    .addItem('About', 'menuAbout')
    .addToUi();
}

// ---------- Menu actions ----------
function menuBuild() {
  if (sh_(T.DATA) && !confirm_('The workbook already exists. Building again replaces all data with SAMPLE data and resets weights. ' +
      'To keep your data use "Update workbook" instead.\n\nBuild again from scratch?')) return;
  startJob_('build', buildSteps_(true).concat([{ fn: 'stepSampleData' }], recalcSteps_(), [{ fn: 'stepAudit' }]),
    'Building the workbook with SAMPLE data. This takes about 3-6 minutes, in steps. Wait for the message "Done".');
}

function menuDownload() {
  if (!sh_(T.DATA)) { alert_('Please run "1. Build workbook" first.'); return; }
  if (!confirm_('Download real data now? It takes about 10-20 minutes and runs in the background in steps.\n\n' +
      'You can keep working. A message says "Done" at the end, and Health_Check lists anything that failed.')) return;
  startJob_('download', downloadSteps_(), 'Downloading real data in the background. Use the menu "Show progress" to follow it.');
}

/** Only the IMF / World Bank growth figures and the UN Comtrade export ladders (the scores do not change). */
function menuDownloadExtra() {
  if (!sh_(T.DATA)) { alert_('Please run "1. Build workbook" first.'); return; }
  if (!sh_(T.GROWDATA) || !sh_(T.LADDATA) || !sh_(T.CARDATA) || !sh_(T.SKILLDATA) || !sh_(T.ECONDATA)) { alert_('This workbook was built by an older version. Use menu > Update workbook to this code version first.'); return; }
  startJob_('download extra', extraSteps_().concat([T.GROWTH, T.LADDER, T.CARS, T.SKILLS, T.ECON, T.IDEAS, T.PROFILE].map(function (p) { return { fn: 'stepRender', arg: { page: p } }; }), [{ fn: 'stepAudit' }]),
    'Downloading growth figures (IMF, World Bank), export ladders and car figures (UN Comtrade), skills figures (World Bank) and economy figures (IMF, World Bank) in the background, in steps (about 9 minutes).');
}
/** Growth, skills, economy, value ladders and cars: one step each for growth, skills and the economy, then UN Comtrade a few questions at a time. */
function extraSteps_() {
  return [{ fn: 'stepGrowth' }, { fn: 'stepSkills' }, { fn: 'stepEcon' }, { fn: 'stepLadderReset' }].concat(ladderSteps_(), [{ fn: 'stepLadderFinish' }, { fn: 'stepCarReset' }], carSteps_(), [{ fn: 'stepCarFinish' }]);
}

function menuRecalculate() {
  if (!sh_(T.DATA)) { alert_('Please run "1. Build workbook" first.'); return; }
  startJob_('recalculate', recalcSteps_(), 'Recalculating scores and redrawing all pages, in steps (1-3 minutes). Wait for the message "Done".');
}

/** The build in small steps: each must finish well inside one Google run (6 minutes). */
function buildSteps_(fresh) {
  var frames = [];
  for (var i = 0; i < TAB_ORDER.length; i += 6) frames.push({ fn: 'stepBuildFrames', arg: { tabs: TAB_ORDER.slice(i, i + 6) } });
  return [{ fn: 'stepBuildTabs', arg: { fresh: fresh } }].concat(frames, [{ fn: 'stepBuildSetup', arg: { fresh: fresh } },
    { fn: 'stepBuildWeights', arg: { fresh: fresh } }, { fn: 'stepBuildPickers', arg: { fresh: fresh } }, { fn: 'stepBuildTexts' }]);
}
/** Scores, then every page drawn in its own step. */
function recalcSteps_() {
  return [{ fn: 'stepCompute' }].concat(RENDER_PAGES.map(function (p) { return { fn: 'stepRender', arg: { page: p } }; }), [{ fn: 'stepWeightsApplied' }]);
}

function menuRefreshPage() {
  var name = ss_().getActiveSheet().getName();
  if (!renderPage_(name)) toast_('This tab has no picker to refresh. Open Country_Profile, Business_Ranking, Opportunity_Map, Compare, Gap_To_Target, Growth_Ranking, Value_Ladder, Car_Imports, Skills_Industry, Economy, Business_Ideas or Trends.');
  else toast_('Page redrawn.');
}

function menuAudit() { runAudit_(); ss_().setActiveSheet(sh_(T.HEALTH)); toast_('Audit finished. See Health_Check.'); }

function menuProgress() {
  var job = getJob_();
  if (!job) { alert_('No background job is running.\n\nLast finished job: ' + (props_().getProperty('LAST_JOB') || 'none')); return; }
  var step = job.steps[job.pos];
  alert_('Job: ' + job.name + '\nStep ' + (job.pos + 1) + ' of ' + job.steps.length + ': ' + (step ? describeStep_(step) : 'finishing') +
    '\nStarted: ' + new Date(job.started).toLocaleString() + '\nProblems so far: ' + (job.errorCount || job.errors.length) +
    '\n\nIf nothing changes for 10 minutes, use "Stop all background jobs" and start again.');
}

function menuResetWeights() {
  if (!confirm_('Put all weights back to the defaults? Your own weights will be lost.')) return;
  writeWeightsTab_(true);
  startJob_('reset weights', recalcSteps_(), 'Weights reset. Recalculating scores and pages in steps (1-3 minutes).');
}

function menuToggleAuto() {
  var on = readSettings_().AUTO_UPDATE === 'ON';
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'autoUpdate') ScriptApp.deleteTrigger(t); });
  if (!on) {
    ScriptApp.newTrigger('autoUpdate').timeBased().onMonthDay(1).atHour(3).create();
    writeSetting_('AUTO_UPDATE', 'ON');
    alert_('Monthly automatic update is ON. On the 1st of each month at about 3 am the real data is downloaded again.');
  } else {
    writeSetting_('AUTO_UPDATE', 'OFF');
    alert_('Monthly automatic update is OFF.');
  }
}
function autoUpdate() { if (!getJob_()) startJob_('download', downloadSteps_(), null); }

function menuUpdate() {
  if (!sh_(T.DATA)) { alert_('There is nothing to update yet. Please run "1. Build workbook".'); return; }
  startJob_('update', buildSteps_(false).concat(recalcSteps_(), [{ fn: 'stepAudit' }]),
    'Updating the workbook to version ' + APP.version + ' in steps (3-6 minutes). Your data, weights and country notes are kept.');
}

function menuStop() {
  clearJobTriggers_();
  props_().deleteProperty('JOB');
  props_().deleteProperty('JOB_ERRORS');
  toast_('All background jobs stopped. Data loaded so far is kept.');
}

function menuAbout() {
  alert_(APP.name + '\nVersion ' + APP.version + '\n\nScores ' + BUSINESSES.length + ' basic-needs businesses in 54 African countries on Need, Gap, Market and ability to pay, ' +
    'Stability and Ease of operating, using World Bank, UNDP, FAO and UN Comtrade data.\n\nStart with the Start_Here tab.');
}

// ---------- Pickers: redraw a page when its dropdown changes ----------
/** Simple trigger: Google allows it only 30 seconds. When the installable edit trigger exists (made by Build or
 *  Update, allowed 6 minutes) this one steps aside so the page is not drawn twice. */
function onEdit(e) {
  if (installedEditTrigger_()) return;
  handleEdit_(e);
}
function onEditInstalled(e) { handleEdit_(e); }
function installedEditTrigger_() {
  try { return props_().getProperty('EDIT_TRIGGER') === ss_().getId(); } catch (err) { return false; }
}
/** Makes the installable edit trigger (needs the permission the user gave when running the menu). */
function ensureEditTrigger_() {
  try {
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'onEditInstalled'; });
    if (!has) ScriptApp.newTrigger('onEditInstalled').forSpreadsheet(ss_()).onEdit().create();
    props_().setProperty('EDIT_TRIGGER', ss_().getId());
  } catch (err) {
    props_().deleteProperty('EDIT_TRIGGER'); // the simple trigger keeps working
  }
}

function handleEdit_(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet(), name = sh.getName(), row = e.range.getRow();
    if (name === T.WEIGHTS) { if (row > L.CONTENT) { setWeightsStale_(true); toast_('Weight saved. When you have finished, use menu > 3. Recalculate scores and pages.'); } return; }
    if (row !== L.PICK) return;
    renderPage_(name);
  } catch (err) {
    toast_('Could not redraw the page: ' + err.message + '. Use menu > Refresh the page I am looking at.');
  }
}

function setWeightsStale_(stale) {
  var sh = sh_(T.WEIGHTS);
  if (!sh) return;
  var c = sh.getRange(L.NOW, 1);
  if (stale) c.setValue('NOT YET APPLIED: you changed weights. Use menu > 3. Recalculate scores and pages.').setFontColor(COLORS.warn).setFontWeight('bold');
  else c.setValue('Weights in use since ' + nowText_() + '. Change any white number, then use menu > 3. Recalculate.').setFontColor(COLORS.now).setFontWeight('bold');
}

// ---------- Background job runner ----------
// A job is a list of small steps. Each run starts a step only if it expects to finish it within JOB_BUDGET_MS
// (about 3 minutes, half of Google's 6, because a real sheet can be slower than expected), using the slowest time that kind of step has taken so far. Then it saves
// its place and asks Google to continue a minute later. A safety-net trigger restarts it if Google kills a run.
var JOB_BUDGET_MS = 200000;
// first guess of a step's duration (ms) before it has been timed in this workbook
var STEP_GUESS_MS = { stepFao: 60000, stepSuppliers: 45000, stepWorldBank: 40000, stepBuildTabs: 60000, stepBuildFrames: 40000, stepBuildWeights: 40000,
  stepBuildPickers: 40000, stepBuildTexts: 40000, stepBuildSetup: 40000, stepRender: 40000, stepCompute: 60000, stepGrowth: 60000, stepSkills: 60000, stepEcon: 60000, stepLadder: 40000, stepCars: 45000, stepSampleData: 40000, stepAudit: 50000 };
function stepGuess_(job, fn) { return Math.max((job.est || {})[fn] || 0, STEP_GUESS_MS[fn] || 20000); }
var AUDIT_INSIDE_JOB = false;

// The problems found so far are saved in their own property: one property may hold only about 9 KB.
function getJob_() {
  var j = props_().getProperty('JOB');
  if (!j) return null;
  var job = JSON.parse(j);
  if (!job.errors) { try { job.errors = JSON.parse(props_().getProperty('JOB_ERRORS') || '[]'); } catch (e) { job.errors = []; } }
  return job;
}
function saveJob_(job) {
  var copy = {};
  Object.keys(job).forEach(function (k) { if (k !== 'errors' && k !== '_savedErrors') copy[k] = job[k]; });
  props_().setProperty('JOB', JSON.stringify(copy));
  var e = JSON.stringify(job.errors || []);
  if (e !== job._savedErrors) { props_().setProperty('JOB_ERRORS', e); job._savedErrors = e; }
}

function startJob_(name, steps, message) {
  var existing = getJob_();
  if (existing && Date.now() - existing.beat < 8 * 60000) {
    alert_('Another job ("' + existing.name + '") is still running. Wait for it to finish or use "Stop all background jobs".');
    return;
  }
  clearJobTriggers_();
  saveJob_({ name: name, steps: steps, pos: 0, started: Date.now(), beat: Date.now(), errors: [], runs: 0 });
  try { ScriptApp.newTrigger('jobSafetyNet').timeBased().everyMinutes(10).create(); } catch (e) { /* not fatal */ }
  if (message) toast_(message, APP.menu, 15);
  if (sh_(T.LOG)) log_(name, 'Started (' + steps.length + ' steps).');
  runJob_();
}

function jobContinue() { runJob_(); }
function jobSafetyNet() {
  var job = getJob_();
  if (!job) { clearJobTriggers_(); return; }
  if (Date.now() - job.beat > 7 * 60000) runJob_();
}

function runJob_() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(10000)) return;
  try {
    var t0 = Date.now();
    var job = getJob_();
    if (!job) return;
    job.runs++;
    var doneThisRun = 0;
    while (job.pos < job.steps.length) {
      var step0 = job.steps[job.pos];
      if (doneThisRun > 0 && Date.now() - t0 + stepGuess_(job, step0.fn) > JOB_BUDGET_MS) {
        job.beat = Date.now(); saveJob_(job);
        scheduleContinue_();
        toast_('Still working: step ' + (job.pos + 1) + ' of ' + job.steps.length + '. It continues by itself in a minute.');
        return;
      }
      var step = job.steps[job.pos], ts = Date.now();
      try {
        var fn = STEP_FUNCTIONS[step.fn];
        if (!fn) throw new Error('Unknown step ' + step.fn);
        fn(step.arg, job);
      } catch (err) {
        jobError_(job, describeStep_(step) + ': ' + err.message);
        if (sh_(T.LOG)) log_(job.name, 'Problem in ' + describeStep_(step) + ': ' + err.message);
        if (/^stepBuild/.test(step.fn)) { job.pos = job.steps.length; break; }
      }
      job.est = job.est || {};
      job.est[step.fn] = Math.max(job.est[step.fn] || 0, Date.now() - ts);
      job.pos++;
      doneThisRun++;
      job.beat = Date.now();
      saveJob_(job);
      if (job.abort) break;
    }
    finishJob_(job);
  } finally {
    lock.releaseLock();
  }
}

function finishJob_(job) {
  props_().deleteProperty('JOB');
  props_().deleteProperty('JOB_ERRORS');
  clearJobTriggers_();
  var nerr = job.errorCount || job.errors.length;
  var msg = 'Done: ' + job.name + ' finished' + (nerr ? ' with ' + nerr + ' problem(s). See Health_Check and Log.' : ' without problems.');
  props_().setProperty('LAST_JOB', job.name + ' finished ' + nowText_() + (nerr ? ' (' + nerr + ' problems)' : ''));
  props_().setProperty('LAST_JOB_ERRORS', JSON.stringify(job.errors.slice(0, 25)));
  if (sh_(T.LOG)) log_(job.name, msg);
  toast_(msg, APP.menu, 20);
  if (job.name === 'build') { try { ss_().setActiveSheet(sh_(T.START)); } catch (e) { /* ignore */ } }
}

function scheduleContinue_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'jobContinue') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('jobContinue').timeBased().after(60000).create();
}
function clearJobTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var h = t.getHandlerFunction();
    if (h === 'jobContinue' || h === 'jobSafetyNet') ScriptApp.deleteTrigger(t);
  });
}

function describeStep_(step) {
  var a = step.arg || {};
  switch (step.fn) {
    case 'stepBuildTabs': return 'building tabs';
    case 'stepBuildFrames': return 'page headers: ' + (a.tabs || []).join(', ');
    case 'stepBuildSetup': return 'settings, country list and data layout';
    case 'stepBuildWeights': return 'weights tab';
    case 'stepBuildPickers': return 'dropdowns and charts';
    case 'stepBuildTexts': return 'guide and checklist';
    case 'stepRender': return 'drawing ' + a.page;
    case 'stepWeightsApplied': return 'finishing';
    case 'stepSampleData': return 'creating SAMPLE data';
    case 'stepCompute': return 'calculating scores';
    case 'stepRenderAll': return 'drawing pages';
    case 'stepAudit': return 'running the audit';
    case 'stepPrepareDownload': return 'checking year columns';
    case 'stepWorldBank': return 'World Bank: ' + (a.ids || []).join(', ');
    case 'stepOwid': return 'Our World in Data: ' + a.slug;
    case 'stepFao': return 'FAO food balance sheets (made locally / imported)';
    case 'stepSuppliers': return 'UN Comtrade supplier countries: ' + (a.isos || []).join(', ');
    case 'stepComtradeReset': return 'UN Comtrade: preparing';
    case 'stepComtrade': return 'UN Comtrade imports ' + a.year + ' (group ' + (a.group + 1) + ')';
    case 'stepFinishDownload': return 'checking downloaded data';
    case 'stepGrowth': return 'IMF and World Bank growth figures (every country)';
    case 'stepLadderReset': return 'UN Comtrade exports: preparing';
    case 'stepLadder': return 'UN Comtrade exports ' + a.year + ': ' + ladderPart_(a).join(', ');
    case 'stepLadderFinish': return 'UN Comtrade exports: checking';
    case 'stepSkills': return 'World Bank skills and industry figures (every country)';
    case 'stepEcon': return 'IMF and World Bank economy figures (every country, since ' + ECON_FROM + ')';
    case 'stepCarReset': return 'UN Comtrade car figures: preparing';
    case 'stepCars': return 'UN Comtrade car figures ' + a.year + ': ' + carStepQueries_(a).map(carQueryText_).join('; ');
    case 'stepCarFinish': return 'UN Comtrade car figures: checking';
    default: return step.fn;
  }
}

var STEP_FUNCTIONS = {
  stepBuildTabs: function (arg) { buildTabs_(arg && arg.fresh); },
  stepBuildFrames: function (arg) { buildFrames_(arg.tabs); },
  stepBuildSetup: function (arg) { buildSetup_(arg && arg.fresh); },
  stepBuildWeights: function (arg) { writeWeightsTab_(arg && arg.fresh); },
  stepBuildPickers: function (arg) { buildPickersAndCharts_(arg && arg.fresh); },
  stepBuildTexts: function () { buildTexts_(); },
  stepRender: function (arg) { renderOne_(arg.page); },
  stepWeightsApplied: function () { setWeightsStale_(false); },
  stepSampleData: function () { writeSampleData_(); },
  stepCompute: function () { computeAll_(); },
  stepRenderAll: function () { renderAll_(); },
  stepAudit: function () { AUDIT_INSIDE_JOB = true; try { runAudit_(); } finally { AUDIT_INSIDE_JOB = false; } },
  stepPrepareDownload: function () { prepareDownload_(); },
  stepWorldBank: function (arg, job) { downloadWorldBank_(arg.ids, job); },
  stepOwid: function (arg, job) { downloadOwid_(arg.slug, job); },
  stepFao: function (arg, job) { downloadFao_(job); },
  stepSuppliers: function (arg, job) { downloadSuppliers_(arg, job); },
  stepComtradeReset: function () { resetComtrade_(); },
  stepComtrade: function (arg, job) { downloadComtrade_(arg, job); },
  stepFinishDownload: function (arg, job) { finishDownload_(job); },
  stepGrowth: function (arg, job) { downloadGrowth_(job); },
  stepLadderReset: function () { resetLadderCount_(); },
  stepLadder: function (arg, job) { downloadLadder_(arg, job); },
  stepLadderFinish: function (arg, job) { finishLadder_(job); },
  stepSkills: function (arg, job) { downloadSkills_(job); },
  stepEcon: function (arg, job) { downloadEcon_(job); },
  stepCarReset: function () { resetCarCount_(); },
  stepCars: function (arg, job) { downloadCars_(arg, job); },
  stepCarFinish: function (arg, job) { finishCars_(job); }
};
