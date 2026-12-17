// Loads Code.js into a sandbox with the mock Google services.
'use strict';
const fs = require('fs'), vm = require('vm');
const { makeEnv } = require('./mock');

function load(opts) {
  const env = makeEnv(opts);
  const ctx = vm.createContext(Object.assign({}, env.globals));
  vm.runInContext(fs.readFileSync(__dirname + '/Code.js', 'utf8'), ctx, { filename: 'Code.js' });
  // Every entry point Google can call is timed on the simulated clock (see mock.js). Google stops a menu action
  // or trigger after 6 minutes, and a simple onEdit trigger after 30 seconds.
  const LIMIT = { onEdit: 30000 };
  const ENTRY = Object.keys(ctx).filter(k => typeof ctx[k] === 'function' && /^(menu[A-Z]\w*|onEdit|onEditInstalled|onOpen|jobContinue|jobSafetyNet|autoUpdate)$/.test(k));
  let depth = 0;
  env.autoRun = true; // after a menu action, let Google run the continuation triggers until the job is done
  ENTRY.forEach(name => {
    const fn = ctx[name];
    ctx[name] = function () {
      const t0 = env.clock, c0 = env.apiCalls;
      if (depth === 0) env.runSteps = [];
      depth++;
      try { return fn.apply(this, arguments); }
      finally {
        depth--;
        const ms = env.clock - t0;
        if (depth === 0) env.executions.push({ name, ms, calls: env.apiCalls - c0, limit: LIMIT[name] || 360000, steps: env.runSteps });
        if (depth === 0 && env.autoRun && name !== 'jobContinue') env.runTriggers();
      }
    };
  });
  // slowest run of each background step, to keep every step well inside one execution
  env.stepTimes = {};
  Object.keys(ctx.STEP_FUNCTIONS).forEach(k => {
    const fn = ctx.STEP_FUNCTIONS[k];
    ctx.STEP_FUNCTIONS[k] = function () {
      const t0 = env.clock;
      try { return fn.apply(this, arguments); }
      finally { const ms = env.clock - t0; const st = env.stepTimes[k] = env.stepTimes[k] || { max: 0, n: 0, total: 0 }; st.max = Math.max(st.max, ms); st.n++; st.total += ms; if (env.runSteps) env.runSteps.push(k + ' ' + Math.round(ms / 1000)); }
    };
  });
  // the slowest execution so far, and any that Google would have stopped
  env.overLimit = () => env.executions.filter(e => e.ms > e.limit);
  env.slowest = () => env.executions.slice().sort((a, b) => b.ms / b.limit - a.ms / a.limit)[0];
  // run continuation triggers the way Google would (one minute later)
  env.runTriggers = function (max) {
    let n = 0;
    for (;;) {
      const t = env.triggers.find(x => x.fn === 'jobContinue');
      if (!t) break;
      env.triggers.splice(env.triggers.indexOf(t), 1);
      env.clock += t.ms || 60000; // Google runs the continuation about a minute later
      const was = env.autoRun; env.autoRun = false;
      try { ctx.jobContinue(); } finally { env.autoRun = was; }
      if (++n > (max || 200)) throw new Error('job never finished');
    }
    return n;
  };
  env.sheet = name => env.ss.getSheetByName(name);
  env.edit = function (name, row, col, value) {
    const sh = env.sheet(name);
    const range = sh.getRange(row, col);
    const dv = range.getDataValidation();
    if (dv && dv.list && dv.list.indexOf(value) < 0) throw new Error('value "' + value + '" not allowed by the dropdown');
    range.setValue(value);
    // Google fires the simple trigger and, if Build made one, the installable edit trigger
    ctx.onEdit({ range: range, source: env.ss, value: value });
    if (env.triggers.some(t => t.fn === 'onEditInstalled')) ctx.onEditInstalled({ range: range, source: env.ss, value: value });
  };
  env.val = (name, r, c) => env.sheet(name).getRange(r, c).getValue();
  env.ctx = ctx;
  return env;
}

let failures = 0, checks = 0;
function check(cond, msg) { checks++; if (!cond) { failures++; console.log('  FAIL: ' + msg); } }
function summary(label) { console.log(`${label}: ${checks - failures} of ${checks} checks passed`); return failures; }

module.exports = { load, check, summary };
