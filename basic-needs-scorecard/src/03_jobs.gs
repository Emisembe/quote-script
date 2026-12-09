// =====================================================================================
// MENU, PICKERS (onEdit) AND BACKGROUND JOBS
// =====================================================================================

function onOpen() {
  SpreadsheetApp.getUi().createMenu(APP.menu)
    .addItem('1. Build workbook (sample data, 2 minutes)', 'menuBuild')
    .addItem('2. Download real data (World Bank, UNDP, FAO, UN Comtrade)', 'menuDownload')
    .addItem('3. Recalculate scores and pages (after changing weights)', 'menuRecalculate')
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
  startJob_('build', [
    { fn: 'stepBuildTabs', arg: { fresh: true } },
    { fn: 'stepSampleData' },
    { fn: 'stepCompute' },
    { fn: 'stepRenderAll' },
    { fn: 'stepAudit' }
  ], 'Building the workbook with SAMPLE data. This takes about 1-2 minutes. Wait for the message "Done".');
}

function menuDownload() {
  if (!sh_(T.DATA)) { alert_('Please run "1. Build workbook" first.'); return; }
  if (!confirm_('Download real data now? It takes about 10-20 minutes and runs in the background in steps.\n\n' +
      'You can keep working. A message says "Done" at the end, and Health_Check lists anything that failed.')) return;
  startJob_('download', downloadSteps_(), 'Downloading real data in the background. Use the menu "Show progress" to follow it.');
}

function menuRecalculate() {
  if (!sh_(T.DATA)) { alert_('Please run "1. Build workbook" first.'); return; }
  toast_('Recalculating scores and redrawing all pages...');
  computeAll_();
  renderAll_();
  setWeightsStale_(false);
  toast_('Done. Scores and pages are up to date.');
}

function menuRefreshPage() {
  var name = ss_().getActiveSheet().getName();
  if (!renderPage_(name)) toast_('This tab has no picker to refresh. Open Country_Profile, Business_Ranking, Opportunity_Map, Compare or Trends.');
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
  computeAll_(); renderAll_(); setWeightsStale_(false);
  toast_('Weights reset and scores recalculated.');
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
  startJob_('update', [
    { fn: 'stepBuildTabs', arg: { fresh: false } },
    { fn: 'stepCompute' },
    { fn: 'stepRenderAll' },
    { fn: 'stepAudit' }
  ], 'Updating the workbook to version ' + APP.version + '. Your data, weights and country notes are kept.');
}

function menuStop() {
  clearJobTriggers_();
  props_().deleteProperty('JOB');
  toast_('All background jobs stopped. Data loaded so far is kept.');
}

function menuAbout() {
  alert_(APP.name + '\nVersion ' + APP.version + '\n\nScores ' + BUSINESSES.length + ' basic-needs businesses in 54 African countries on Need, Gap, Market and ability to pay, ' +
    'Stability and Ease of operating, using World Bank, UNDP, FAO and UN Comtrade data.\n\nStart with the Start_Here tab.');
}

// ---------- Pickers: redraw a page when its dropdown changes ----------
function onEdit(e) {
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
// A job is a list of steps. Each run does as many steps as fit in about 4.5 minutes, saves its place,
// and asks Google to continue a minute later. A safety-net trigger restarts it if Google kills a run.
var JOB_BUDGET_MS = 270000;
var AUDIT_INSIDE_JOB = false;

function getJob_() { var j = props_().getProperty('JOB'); return j ? JSON.parse(j) : null; }
function saveJob_(job) { props_().setProperty('JOB', JSON.stringify(job)); }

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
      if (doneThisRun > 0 && Date.now() - t0 > JOB_BUDGET_MS) {
        job.beat = Date.now(); saveJob_(job);
        scheduleContinue_();
        toast_('Still working: step ' + (job.pos + 1) + ' of ' + job.steps.length + '. It continues by itself in a minute.');
        return;
      }
      var step = job.steps[job.pos];
      try {
        var fn = STEP_FUNCTIONS[step.fn];
        if (!fn) throw new Error('Unknown step ' + step.fn);
        fn(step.arg, job);
      } catch (err) {
        jobError_(job, describeStep_(step) + ': ' + err.message);
        if (sh_(T.LOG)) log_(job.name, 'Problem in ' + describeStep_(step) + ': ' + err.message);
        if (step.fn === 'stepBuildTabs') { job.pos = job.steps.length; break; }
      }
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
    default: return step.fn;
  }
}

var STEP_FUNCTIONS = {
  stepBuildTabs: function (arg) { buildTabs_(arg && arg.fresh); },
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
  stepFinishDownload: function (arg, job) { finishDownload_(job); }
};
