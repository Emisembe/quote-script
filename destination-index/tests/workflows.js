const H = require('./harness.js'); const { sheets } = H; const A = global.__api;
const t0 = Date.now();
A.setupIndex();
console.log('tabs:', H.order.join(' | '));
console.log(A.fetchAllSources());
// tick two library items: F4 (Eurostat) and F5 (MIPEX manual)
const lib = sheets['Data Library'];
for (let r = 2; r <= 9; r++) if (['F4', 'F5', 'F6'].includes(lib.get(r, 5))) lib.set(r, 1, true);
console.log(A.addLibraryItems());
console.log('Library status:', [2,3,4,5,6,7,8,9].map(r => lib.get(r, 5) + '=' + (lib.get(r, 13) || '-')).join(' ; '));
// fill some discrimination values (callback ratios / survey) for Germany and Ireland
const dis = sheets['Discrimination'];
for (let r = 2; r <= 16; r++) { const c = dis.get(r, 6); if (c === 'Germany' && dis.get(r, 10).startsWith('Callback')) dis.set(r, 11, 1.25); if (c === 'Ireland') dis.set(r, 11, 2.0); }
console.log(A.sendDiscriminationToData());
// --- checks
let formulas = 0, bad = [];
for (const n in sheets) for (const k in sheets[n].g) { const v = sheets[n].g[k];
  if (typeof v === 'string' && v.startsWith('=')) { formulas++; let d = 0, b = 0, q = false;
    for (const ch of v) { if (ch === '"') q = !q; else if (!q) { if (ch === '(') d++; if (ch === ')') d--; if (ch === '{') b++; if (ch === '}') b--; } }
    if (d || b || q) bad.push(n + '!' + k + ' ' + v.slice(0, 80)); } }
console.log('formulas:', formulas, 'unbalanced:', bad.length); bad.slice(0, 5).forEach(x => console.log('  ', x));
let charts = [];
for (const n in sheets) sheets[n].charts.forEach(c => charts.push([n, c]));
console.log('charts:', charts.length);
charts.forEach(([n, c]) => {
  const o = c.opts, s0 = (o.series || {})[0] || {};
  const yr = /(19|20)\d\d/.test(o.title);
  console.log(` - [${n}] ${c.type} | "${o.title}" | year:${yr ? 'yes' : 'NO'} | subtitle:${o.subtitle ? 'yes' : 'NO'} | labels:${s0.dataLabel || 'NO'}${s0.dataLabelPlacement ? '/' + s0.dataLabelPlacement : ''} | legend:${o.legend.position} | colors:${o.colors.join(',')}`);
});
const data = sheets['Data'];
const head = []; for (let c = 1; c <= data.getLastColumn(); c++) head.push(data.get(1, c));
const f3 = head.indexOf('F3') + 1, f4 = head.indexOf('F4') + 1;
console.log('Data header:', head.join(','));
console.log('F3 Germany/Ireland:', data.get(4, f3), data.get(8, f3), '| note:', data.notes['4,' + f3]);
console.log('F4 fetched Germany:', data.get(4, f4), '| note:', data.notes['4,' + f4]);
console.log('guide lines:', A.guideLines_().length, '| version check:', JSON.stringify(A.validateCode_(require('fs').readFileSync(require('path').join(__dirname, '..', 'Code.gs'),'utf8'))));
const panel = A.controlPanelHtml_(''); new Function(panel.split('<script>')[1].split('</script>')[0]); console.log('panel JS ok');
// rebuild again (idempotent)
A.rebuildFormulas(); let c2 = 0; for (const n in sheets) c2 += sheets[n].charts.length; console.log('charts after 2nd refresh:', c2);
console.log('ms', Date.now() - t0);
