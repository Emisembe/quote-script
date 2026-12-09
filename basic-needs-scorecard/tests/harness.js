// Loads Code.js into a sandbox with the mock Google services.
'use strict';
const fs = require('fs'), vm = require('vm');
const { makeEnv } = require('./mock');

function load(opts) {
  const env = makeEnv(opts);
  const ctx = vm.createContext(Object.assign({}, env.globals));
  vm.runInContext(fs.readFileSync(__dirname + '/Code.js', 'utf8'), ctx, { filename: 'Code.js' });
  // run continuation triggers the way Google would (one minute later)
  env.runTriggers = function (max) {
    let n = 0;
    for (;;) {
      const t = env.triggers.find(x => x.fn === 'jobContinue');
      if (!t) break;
      env.triggers.splice(env.triggers.indexOf(t), 1);
      ctx.jobContinue();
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
    ctx.onEdit({ range: range, source: env.ss, value: value });
  };
  env.val = (name, r, c) => env.sheet(name).getRange(r, c).getValue();
  env.ctx = ctx;
  return env;
}

let failures = 0, checks = 0;
function check(cond, msg) { checks++; if (!cond) { failures++; console.log('  FAIL: ' + msg); } }
function summary(label) { console.log(`${label}: ${checks - failures} of ${checks} checks passed`); return failures; }

module.exports = { load, check, summary };
