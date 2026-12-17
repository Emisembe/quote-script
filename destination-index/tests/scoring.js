const H = require('./harness.js'); const { sheets } = H; const A = global.__api;
A.setupIndex();
const ind = sheets['Indicators'];
const rows = []; for (let r = 1; r <= ind.getLastRow(); r++) rows.push([1,5,9,10,11].map(c => ind.get(r, c)).join(' | '));
console.log(rows.filter(x => /^(Code|R2|R3|A2|S4|H1|H2|F1) /.test(x)).join('\n'));
const src = sheets['Sources']; const sc = []; for (let r = 2; r <= src.getLastRow(); r++) if (src.get(r,1)) sc.push(src.get(r,1)); console.log('sources:', sc.join(','));
// second upgrade must be a no-op
A.rebuildFormulas(); console.log('indicators after 2nd refresh:', ind.getLastRow() - 1);
// fill Data with test numbers for 7 countries
const data = sheets['Data']; const head = {}; for (let c = 1; c <= data.getLastColumn(); c++) head[data.get(1, c)] = c;
const T = { // Germany, NL, FR, BE, IE, SE, ES
  A2: [48300, 56000, 53000, 61000, 34000, 41000, 33900], H1: [50000, 60000, 42000, 52000, 48000, 45000, 28000],
  S4: [800, 500, 1600, 300, 70, 200, 1100], H2: [84e6, 18e6, 68e6, 12e6, 5.3e6, 10.5e6, 48e6],
  R1: [26000, 27000, 24000, 26500, 25000, 24500, 20000], R2: [55000, 60000, 45000, 52000, 58000, 47000, 35000],
  R3: [108, 116, 106, 110, 128, 119, 90], F1: [10, 12, 18, 11, 9, 15, 20], S1: [5, 5, 5, 5, 5, 4, 5] };
for (const code in T) T[code].forEach((v, i) => data.set(4 + i, head[code], v));
A.rebuildFormulas();
// export Data, Scores, Weights to xlsx-friendly JSON
const dump = {}; ['Data', 'Scores', 'Weights'].forEach(n => { dump[n] = sheets[n].g; });
require('fs').writeFileSync(require('path').join(__dirname, 'dump.json'), JSON.stringify(dump));
const scH = []; for (let c = 1; c <= sheets['Scores'].getLastColumn(); c++) scH.push(sheets['Scores'].get(1, c));
console.log('Scores header:', scH.join(','));
