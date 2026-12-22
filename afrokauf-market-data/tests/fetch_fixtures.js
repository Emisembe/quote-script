// Usage: node tests/fetch_fixtures.js <year> [key …]
// Downloads the real answers for the exact addresses Code.gs builds, into tests/fixtures/ (run by hand, needs internet).
const m = require('./mock'), vm = require('vm'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const c = m.ctx, Y = Number(process.argv[2] || new Date().getFullYear() - 1);
const C = vm.runInContext('COUNTRIES', c).map(r => ({ iso2: r[0], iso3: r[1], name: r[2], region: r[3], cur: r[4], curName: r[5] }));
const P = vm.runInContext('PRODUCTS', c).map(r => ({ code: r[0], name: r[1], desc: r[2], group: r[3], include: r[4] }));
const only = process.argv.slice(3); // optional: only these keys
c.realRequests_(Y, C, P).filter(([key]) => !only.length || only.indexOf(key) >= 0).forEach(([key, url]) => {
  const out = path.join(__dirname, 'fixtures', key + '.json');
  const t = Date.now();
  execFileSync('curl', ['-s', '-m', '180', '-o', out, url]);
  console.log(key, fs.statSync(out).size, 'bytes', Date.now() - t, 'ms');
});
fs.writeFileSync(path.join(__dirname, 'fixtures', 'year.txt'), String(Y));
