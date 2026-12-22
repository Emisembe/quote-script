// Usage: node chart.js <path-to-repo> <YYYY-MM-DD> [HH:MM] [question...]
const fs = require('fs'), vm = require('vm'), path = require('path');
const repo = process.argv[2], date = process.argv[3], time = /^\d{1,2}:\d{2}$/.test(process.argv[4] || '') ? process.argv[4] : '';
const question = process.argv.slice(time ? 5 : 4).join(' ');
const ctx = { console, Date, Math }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
const B = path.join(repo, 'birth-chart/src/'), K = path.join(repo, 'ki-show/src/');
for (const f of ['vendor/astronomy.browser.min.js', 'ephem-data.js', 'engine.js', 'content.js', 'content-signs.js', 'content-houses.js', 'content-transits.js', 'content-career.js', 'content-aspects.js', 'content-aspects-natal.js', 'content-sunmoon.js', 'content-connect.js', 'content-topics.js', 'content-conflict.js', 'content-mbti.js', 'content-rhythms.js', 'cities-data.js', 'cities.js', 'compat.js'])
  vm.runInContext(fs.readFileSync(B + f, 'utf8'), ctx);
for (const f of ['cards.js', 'readings.js', 'answers.js']) vm.runInContext(fs.readFileSync(K + f, 'utf8'), ctx);
const R = ctx.KIReadings, E = ctx.ChartEngine;
const c = R.chartOf({ date, time });
const out = {};
for (const k of ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'nnode', ...(time ? ['asc', 'mc'] : [])]) {
  const p = c.points.find(x => x.key === k); out[k] = E.SIGNS[E.signOf(p.lon).index].name;
}
if (c.moonOptions) out.moon = `${E.SIGNS[c.moonOptions[0]].name} or ${E.SIGNS[c.moonOptions[1]].name} (changed sign that day; needs a birth time)`;
console.log(JSON.stringify(out, null, 1));
// The show's own reading and, with a question, the question engine's answer:
const rd = R.reading({ type: 'person', person: { name: 'Guest', date, time, question } });
console.log('\n' + rd.sections.map(s => `## ${s.label}\n${s.lines.join(' ')}`).join('\n\n'));
