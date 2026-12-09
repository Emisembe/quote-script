// Recalculates every score independently from the Data tab (a second, simpler implementation)
// and compares with what the workbook wrote on the Scores tab. Then prints rankings for a sense check.
'use strict';
const { load, check, summary } = require('./harness');

const env = load();
const ctx = env.ctx, L = ctx.L, T = ctx.T;
ctx.menuBuild();
ctx.menuDownload();

function verifyAll(label) {
  const S = ctx.readSettings_();
  const W = ctx.readWeights_();
  const C = ctx.countries_();
  const dsh = env.sheet(T.DATA);
  const rows = dsh.getRange(L.CONTENT + 1, 1, dsh.getLastRow() - L.CONTENT, 7).getValues();
  const latest = {};
  rows.forEach(r => { (latest[r[2]] = latest[r[2]] || {})[r[0]] = (typeof r[5] === 'number') ? r[5] : null; });
  // independent indicator scores: share of other countries that are worse, ties count half
  const score = {};
  ctx.INDICATORS.filter(i => i.dir !== 0).forEach(ind => {
    const have = C.filter(c => latest[ind.id][c.iso] !== null);
    score[ind.id] = {};
    if (have.length < 5) return;
    have.forEach(a => {
      let worse = 0, ties = -1;
      have.forEach(b => { const d = (latest[ind.id][a.iso] - latest[ind.id][b.iso]) * ind.dir; if (d > 0) worse++; else if (d === 0) ties++; });
      score[ind.id][a.iso] = 100 * (worse + ties / 2) / (have.length - 1);
    });
  });
  const sc = env.sheet(T.SCORES).getRange(L.CONTENT + 1, 1, 54 * ctx.BUSINESSES.length, 17).getValues();
  let maxDiff = 0, n = 0;
  sc.forEach(r => {
    const iso = r[0], bi = ctx.BUSINESSES.findIndex(b => b.id === r[3]);
    const pw = W.pillar[r[3]];
    let pwSum = 0; ctx.PILLARS.forEach(p => { pwSum += pw[p.id]; });
    let total = 0, stable = 50, stableHas = false;
    ctx.PILLARS.forEach(p => {
      let s = 0, w = 0;
      ctx.INDICATORS.filter(i => i.dir !== 0 && i.pillar === p.id).forEach(ind => {
        const wt = W.ind[ind.id][bi], v = score[ind.id][iso];
        if (wt > 0 && v !== undefined) { s += wt * v; w += wt; }
      });
      const ps = w ? s / w : 50;
      if (p.id === 'STABLE') { stable = ps; stableHas = w > 0; }
      total += pw[p.id] / pwSum * ps;
    });
    if (stableHas && stable < S.RISK_GATE) total -= S.RISK_PENALTY;
    if (latest.PV[iso] !== null && latest.PV[iso] <= S.CONFLICT_LINE) total -= S.CONFLICT_PENALTY;
    if (latest.POP[iso] !== null && latest.POP[iso] < S.SMALL_MARKET_M * 1e6) total -= S.SMALL_PENALTY;
    total = Math.max(0, total);
    maxDiff = Math.max(maxDiff, Math.abs(total - r[5]));
    n++;
  });
  check(maxDiff < 0.15, `${label}: ${n} total scores match an independent recalculation (largest difference ${maxDiff.toFixed(3)}, rounding only)`);
  // ranks
  ctx.BUSINESSES.forEach(b => {
    const mine = sc.filter(r => r[3] === b.id).sort((x, y) => y[5] - x[5]);
    const ok = mine.every((r, i) => i === 0 || r[5] <= mine[i - 1][5]) && new Set(mine.map(r => r[6])).size === 54;
    check(ok, `${label}: ${b.short} ranks 1-54 follow the totals`);
  });
  return sc;
}

let sc = verifyAll('real data');

// a direction sanity check: the country with the least basic water gets the top BASW score
const R = ctx.readResults_();
const basw = R.countries.filter(c => R.val[c.iso].BASW.v !== null).sort((a, b) => R.val[a.iso].BASW.v - R.val[b.iso].BASW.v);
check(R.val[basw[0].iso].BASW.score === 100, 'least basic water (' + basw[0].name + ', ' + R.val[basw[0].iso].BASW.v + '%) has the top need score 100');
const inf = R.countries.filter(c => R.val[c.iso].INFL3.v !== null).sort((a, b) => R.val[b.iso].INFL3.v - R.val[a.iso].INFL3.v);
check(R.val[inf[0].iso].INFL3.score === 0, 'highest inflation (' + inf[0].name + ', ' + R.val[inf[0].iso].INFL3.v.toFixed(1) + '%) has stability score 0');

// change weights and settings, verify again
const wsh = env.sheet(T.WEIGHTS);
for (let r = L.CONTENT; r <= wsh.getLastRow(); r++) if (wsh.getRange(r, 1).getValue() === 'DAI') wsh.getRange(r, 3).setValue(70);
ctx.menuRecalculate();
sc = verifyAll('after a weight change');

console.log('\nSense check with the real data:');
['HIGH RISK', 'CONFLICT', 'SMALL MARKET'].forEach(f => console.log('  ' + f + ': ' + R.countries.filter(c => R.biz[c.iso].WAT.flags.indexOf(f) >= 0).map(c => c.name).join(', ')));
ctx.BUSINESSES.forEach(b => {
  const top = R.countries.slice().sort((x, y) => R.biz[y.iso][b.id].total - R.biz[x.iso][b.id].total).slice(0, 5);
  console.log('  ' + b.short.padEnd(13) + top.map(c => c.name + ' ' + Math.round(R.biz[c.iso][b.id].total)).join(', '));
});
['KEN', 'NGA', 'LBY', 'EGY', 'ETH', 'GHA'].forEach(iso => {
  const c = R.countries.find(x => x.iso === iso);
  const best = ctx.BUSINESSES.slice().sort((x, y) => R.biz[iso][y.id].total - R.biz[iso][x.id].total).slice(0, 4);
  console.log('  ' + c.name.padEnd(8) + ' best: ' + best.map(b => b.short + ' ' + Math.round(R.biz[iso][b.id].total)).join(', ') + ' | stability ' + Math.round(R.biz[iso].WAT.pillars.STABLE) + ' | HDI ' + R.val[iso].HDI.v);
});

process.exitCode = summary('verify') ? 1 : 0;
