const H = require('./harness.js'); const { sheets, ss } = H; const A = global.__api;
A.setupIndex(); A.fetchAllSources();
let fails = 0; const ok = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } };
const charts = []; for (const n in sheets) sheets[n].charts.forEach(c => charts.push([n, c]));
console.log('charts:', charts.length);
charts.forEach(([n, c]) => {
  const o = c.opts, tag = `[${n}] ${o.title}`;
  ok(/^Source: .+ \| Chart by Murdock Emisembe$/.test(o.subtitle), tag + ' subtitle format: ' + o.subtitle);
  ok(o.subtitle.length <= 70, tag + ' subtitle length ' + o.subtitle.length);
  ok(!/chosen above|country chosen|placeholder/i.test(o.title), tag + ' template text');
  ok(/(19|20)\d\d/.test(o.title), tag + ' exact year');
  ok(o.isStacked === false, tag + ' stacked');
  const n0 = Object.keys(o.series).length;
  ok(n0 === 1 ? o.legend.position === 'none' : o.legend.position === 'top', tag + ' legend');
  Object.values(o.series).forEach(sr => { ok(sr.dataLabel === 'value', tag + ' labels');
    if (c.type !== 'LINE') ok(sr.dataLabelPlacement === 'outsideEnd', tag + ' outsideEnd');
    ok(sr.dataLabelTextStyle.color === '#1F2933', tag + ' dark labels'); });
  const val = c.type === 'BAR' ? o.hAxis : o.vAxis;
  ok(val.viewWindow.min === 0, tag + ' zero baseline'); ok(val.gridlines.count === 0, tag + ' gridlines');
  ok(o.chartArea && o.chartArea.left >= 56, tag + ' chart area');
  ok(o.title.length <= 80, tag + ' title length ' + o.title.length);
  // the read line sits right above the chart
  const sh = sheets[n]; ok(String(sh.get(c.pos[0] - 1, c.pos[1])).length > 10, tag + ' read line above chart');
});
// overlap check per tab: charts in the same column must not overlap
for (const n in sheets) { const cs = sheets[n].charts.map(c => [c.pos[0], c.pos[0] + Math.ceil(c.opts.height / 21), c.pos[1]]).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < cs.length; i++) if (cs[i][2] === cs[i - 1][2]) ok(cs[i][0] >= cs[i - 1][1], `[${n}] charts overlap rows ${cs[i-1]} / ${cs[i]}`); }
// headroom + label margin with real numbers on a scratch sheet
const t = ss.insertSheet('T'); t.set(1, 1, 'Country'); t.set(1, 2, 'Score');
const names = ['Germany', 'Netherlands', 'European Commission', 'France']; [100, 64.2, 88, 40].forEach((v, i) => { t.set(2 + i, 1, names[i]); t.set(2 + i, 2, v); });
A.styledChart_(t, { type: 'BAR', ranges: [t.getRange(1, 1, 5, 2)], row: 2, col: 4, title: 'Test (index 0-100), 2024', src: 'Test' });
const tc = t.charts[0].opts;
console.log('headroom: max value 100 -> axis max', tc.hAxis.viewWindow.max, '| label margin', tc.chartArea.left, 'px for', 'European Commission'.length, 'chars | height', tc.height);
ok(tc.hAxis.viewWindow.max >= 115, 'headroom >= 15%');
[[411.7, 1.25], [9.6e9, 1.25], [1.4, 1.25]].forEach(([v, h]) => { const m = A.niceMax_(v * h); ok(m >= v * 1.15, 'niceMax ' + v); console.log('  niceMax(' + v + ' x ' + h + ') =', m); });
// credit change via onEdit updates every subtitle
const cell = ss.getRangeByName('P_CREDIT'); cell.setValue('River Musa Show');
A.onEdit({ range: cell, source: ss });
const after = []; for (const n in sheets) sheets[n].charts.forEach(c => after.push(c.opts.subtitle));
ok(after.every(x => / \| Chart by River Musa Show$/.test(x)), 'credit refresh: ' + after.find(x => !/River Musa/.test(x)));
console.log('credit change -> e.g.', after[0]);
// long credit stays within 70
cell.setValue('A Very Long Organisation Name For Testing Purposes Ltd');
console.log('long credit subtitle:', A.chartSubtitle_('Policies and Policy Activity tabs'), '(' + A.chartSubtitle_('Policies and Policy Activity tabs').length + ' chars)');
ok(A.chartSubtitle_('Policies and Policy Activity tabs').length <= 70, 'long credit length');
const set = sheets['Settings']; const rows = []; for (let r = 4; r <= set.getLastRow(); r++) rows.push(set.get(r, 1) + ' = ' + set.get(r, 2));
console.log('Settings tab:\n  ' + rows.join('\n  '));
console.log(fails ? fails + ' FAILED checks' : 'all chart checks passed');
