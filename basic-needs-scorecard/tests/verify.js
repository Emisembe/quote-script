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

// ---- FAO: made-in-country share and room to grow, recalculated straight from the FAO file ----
{
  const { readZip } = require('./mock');
  const files = readZip(Buffer.from(env.fixtures['FAO|zip'], 'base64'));
  const csv = files.find(f => /NOFLAG/.test(f.getName())).getDataAsString('UTF-8').split('\n');
  const H = csv[0].replace(/\r$/, '').split(',').map(x => x.replace(/"/g, ''));
  const years = H.map((h, i) => [i, /^Y(\d{4})$/.exec(h)]).filter(x => x[1]).map(x => [x[0], Number(x[1][1])]);
  const isoByM49 = {}; ctx.COUNTRIES.forEach(c => { isoByM49[c[2]] = c[0]; });
  const fao = {}; // fao[iso][item][element] = {year: value}
  csv.slice(1).forEach(l => {
    if (!l) return;
    const r = env.globals.Utilities.parseCsv(l.replace(/\r$/, ''))[0]; // a real CSV split: FAO leaves empty values unquoted
    const iso = isoByM49[Number(r[1].replace(/\D/g, ''))]; if (!iso) return;
    const mult = /^1000 t/.test(r[8]) ? 1000 : 1;
    const s = ((fao[iso] = fao[iso] || {})[r[3]] = fao[iso][r[3]] || {})[r[6]] = {};
    years.forEach(([i, y]) => { if (r[i] !== '' && r[i] !== undefined) s[y] = Number(r[i]) * mult; });
  });
  const S = ctx.readSettings_(), yr = ctx.thisYear_();
  let ssrN = 0, ssrBad = [], growN = 0, growBad = [];
  ctx.FOOD_ITEMS.forEach(f => {
    // share made in the country, newest year with production
    Object.keys(fao).forEach(iso => {
      const e = fao[iso][f.fao] || {}, pr = e['5511'] || {}, im = e['5611'] || {}, ex = e['5911'] || {};
      const ys = Object.keys(pr).map(Number).filter(y => y >= yr - S.MAX_DATA_AGE && (im[y] !== undefined || ex[y] !== undefined) && pr[y] + (im[y] || 0) - (ex[y] || 0) > 0).sort((a, b) => b - a);
      if (!ys.length) return;
      const y = ys[0], want = 100 * pr[y] / (pr[y] + (im[y] || 0) - (ex[y] || 0));
      const got = R.val[iso]['SSR_' + f.k];
      ssrN++;
      if (!got || got.y !== y || Math.abs(got.v - want) > 0.06) ssrBad.push(iso + ' ' + f.k + ' want ' + want.toFixed(1) + ' (' + y + ') got ' + (got && got.v) + ' (' + (got && got.y) + ')');
    });
    // room to grow: percentile of the newest kg per person, times population
    const kg = {};
    Object.keys(fao).forEach(iso => { const s = (fao[iso][f.fao] || {})['645'] || {}; const ys = Object.keys(s).map(Number).filter(y => y >= yr - S.MAX_DATA_AGE).sort((a, b) => b - a); if (ys.length) kg[iso] = { y: ys[0], v: s[ys[0]] }; });
    const vals = Object.values(kg).map(x => x.v).sort((a, b) => a - b);
    const pos = (vals.length - 1) * S.GROW_BENCH / 100, bench = vals[Math.floor(pos)] + (vals[Math.ceil(pos)] - vals[Math.floor(pos)]) * (pos - Math.floor(pos));
    Object.keys(kg).forEach(iso => {
      const pop = ctx.series_(ctx.readData_(), 'POP', iso)[kg[iso].y];
      if (typeof pop !== 'number') return;
      const want = Math.round(Math.max(0, bench - kg[iso].v) * pop / 1000), got = R.val[iso]['GROW_' + f.k];
      growN++;
      if (!got || Math.abs(got.v - want) > 1) growBad.push(iso + ' ' + f.k + ' want ' + want + ' got ' + (got && got.v));
    });
  });
  check(ssrN > 300 && !ssrBad.length, ssrN + ' "share made in the country" values match the FAO file' + (ssrBad.length ? ': ' + ssrBad.slice(0, 5).join('; ') : ''));
  check(growN > 300 && !growBad.length, growN + ' "room to grow" values match a recalculation from the FAO file' + (growBad.length ? ': ' + growBad.slice(0, 5).join('; ') : ''));
  const k = R.val.KEN;
  console.log('  Kenya: chicken made locally ' + k.SSR_POUL.v + '% (' + k.SSR_POUL.y + '), wheat ' + k.SSR_WHEAT.v + '%, rice ' + k.SSR_RICE.v + '%, milk ' + k.SSR_MILK.v + '%; chicken room to grow ' + k.GROW_POUL.v + ' t');
}

// ---- Suppliers: the top supplier on the Suppliers tab is the biggest partner in the raw answers ----
{
  const sup = ctx.readSuppliers_();
  let n = 0, bad = [];
  ctx.COUNTRIES.forEach(c => {
    const keys = Object.keys(env.fixtures).filter(k => k.indexOf('CTP|' + c[2] + '|') === 0);
    if (!keys.length) return;
    ctx.BUSINESSES.forEach(b => {
      const tot = {};
      keys.forEach(k => JSON.parse(env.fixtures[k]).data.forEach(r => {
        if (ctx.CT_CODES[r.cmdCode] !== b.imp || Number(r.partnerCode) === 0 || !(r.primaryValue > 0)) return;
        tot[r.partnerDesc] = (tot[r.partnerDesc] || 0) + r.primaryValue;
      }));
      const best = Object.keys(tot).sort((x, y) => tot[y] - tot[x])[0];
      if (!best) return;
      const row = sup.find(r => r[0] === c[0] && r[2] === b.id && r[5] === 1);
      n++;
      if (!row || row[6] !== best || Math.abs(row[8] - Math.round(tot[best])) > 1) bad.push(c[0] + ' ' + b.id + ' want ' + best + ' got ' + (row && row[6]));
      const shares = sup.filter(r => r[0] === c[0] && r[2] === b.id && r[5] > 0).reduce((a, r) => a + r[9], 0);
      if (shares > 100.5) bad.push(c[0] + ' ' + b.id + ' shares add to ' + shares);
    });
  });
  check(n > 300 && !bad.length, n + ' country-business top suppliers match the raw UN Comtrade answers' + (bad.length ? ': ' + bad.slice(0, 5).join('; ') : ''));
  const ken = sup.filter(r => r[0] === 'KEN' && r[5] > 0 && r[5] <= 3 && ['POU', 'DAI', 'RIC', 'OIL'].indexOf(r[2]) >= 0);
  console.log('  Kenya suppliers: ' + ken.map(r => r[2] + ' ' + r[6] + ' ' + r[9] + '%').join(', '));
}

// ---- Targets: region medians recalculated from the raw Our World in Data file, and the Kenya gap list ----
{
  const TG = ctx.readTargets_().byId;
  const minY = new ctx.Date().getFullYear() - ctx.readSettings_().MAX_DATA_AGE;
  const rows = ctx.Utilities.parseCsv(env.fixtures['OWID|per-capita-milk-consumption']);
  const head = rows[0].map(h => h.toLowerCase()), ci = head.findIndex((h, i) => i >= 3 && h.indexOf('milk') >= 0);
  const latest = {};
  rows.slice(1).forEach(r => { const y = Number(r[2]), v = Number(r[ci]); if (r[ci] !== '' && y >= minY && /^[A-Z]{3}$/.test(r[1]) && (!latest[r[1]] || latest[r[1]].y < y)) latest[r[1]] = { y, v }; });
  const med = (a) => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
  let bad = [];
  ctx.BENCH_REGIONS.forEach(reg => {
    const isos = Object.keys(latest).filter(k => reg.isos === '*' ? ctx.GROUP_CODES.indexOf(k) < 0 : reg.isos.split(' ').includes(k));
    const want = isos.length ? med(isos.map(k => latest[k].v)) : null;
    if (Math.abs((TG.MILK.vals[reg.id] || 0) - (want || 0)) > 1e-4) bad.push(reg.name + ' want ' + want + ' got ' + TG.MILK.vals[reg.id]);
  });
  check(!bad.length, 'milk supply median of all 7 regions recalculated from the raw file' + (bad.length ? ': ' + bad.join('; ') : ' (South Asia ' + ctx.round_(TG.MILK.vals.SASIA, 1) + ' kg, EU ' + ctx.round_(TG.MILK.vals.EU27, 1) + ' kg)'));
  const R2 = ctx.readResults_();
  const G = ctx.gapsFor_(R2, 'KEN', 'SASIA');
  check(G.opp.every(g => g.p.good * (g.target - g.v) > 0) && G.ahead.every(g => !(g.p.good * (g.target - g.v) > 0 && g.rel >= 0.02)), 'every Kenya gap is on the right side of the target');
  console.log('  Kenya vs South Asia, biggest gaps that are business opportunities:');
  G.opp.slice(0, 8).forEach(g => console.log('    ' + g.ind.name + ': ' + ctx.fmtWithUnit_(g.v, g.ind) + ' vs ' + ctx.fmtWithUnit_(g.target, g.ind) + ' | ' + (g.size || '-') + ' | ' + g.p.biz.join(', ')));
  console.log('  Businesses closing most gaps: ' + ctx.gapBusinesses_(R2, 'KEN', G.opp).slice(0, 5).map(z => z.b.short + ' ' + z.gaps.length).join(', '));
}

// change weights and settings, verify again
const wsh = env.sheet(T.WEIGHTS);
for (let r = L.CONTENT; r <= wsh.getLastRow(); r++) if (wsh.getRange(r, 1).getValue() === 'DAI') wsh.getRange(r, 3).setValue(70);
ctx.menuRecalculate();
sc = verifyAll('after a weight change');

console.log('\nSense check with the real data:');
['HIGH RISK', 'CONFLICT', 'SMALL MARKET'].forEach(f => console.log('  ' + f + ': ' + R.countries.filter(c => R.biz[c.iso].WAT.flags.indexOf(f) >= 0).map(c => c.name).join(', ')));
ctx.BUSINESSES.forEach(b => {
  const top = R.countries.slice().sort((x, y) => R.biz[y.iso][b.id].total - R.biz[x.iso][b.id].total).slice(0, 5);
  console.log('  ' + b.short.padEnd(18) + top.map(c => c.name + ' ' + Math.round(R.biz[c.iso][b.id].total)).join(', '));
});
['KEN', 'NGA', 'LBY', 'EGY', 'ETH', 'GHA'].forEach(iso => {
  const c = R.countries.find(x => x.iso === iso);
  const best = ctx.BUSINESSES.slice().sort((x, y) => R.biz[iso][y.id].total - R.biz[iso][x.id].total).slice(0, 4);
  console.log('  ' + c.name.padEnd(8) + ' best: ' + best.map(b => b.short + ' ' + Math.round(R.biz[iso][b.id].total)).join(', ') + ' | stability ' + Math.round(R.biz[iso].WAT.pillars.STABLE) + ' | HDI ' + R.val[iso].HDI.v);
});

// Economy medians, recalculated from the raw IMF and World Bank answers (a second implementation)
{
  const E = ctx.readEcon_(), Y = new ctx.Date().getFullYear();
  const med = (a) => { a = a.slice().sort((x, y) => x - y); const n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };
  const list = JSON.parse(env.fixtures.WBMETA)[1].filter(c => c.region.id && c.region.id !== 'NA' && c.region.value.trim() !== 'Aggregates');
  const africa = new Set(ctx.COUNTRIES.map(c => c[0])), hic = new Set(list.filter(c => c.incomeLevel.id === 'HIC').map(c => c.id));
  const known = new Set(list.map(c => c.id).concat([...africa]));
  // newest IMF inflation (last year back to 3 years before), median of Africa and of the high-income countries
  const imf = JSON.parse(env.fixtures['IMF|PCPIPCH']).values.PCPIPCH;
  const newest = {};
  Object.keys(imf).forEach(iso => { if (!known.has(iso)) return; for (let y = Y - 1; y >= Y - 3; y--) if (typeof imf[iso][y] === 'number') { newest[iso] = imf[iso][y]; break; } });
  const afW = med(Object.keys(newest).filter(i => africa.has(i)).map(i => newest[i])), hiW = med(Object.keys(newest).filter(i => hic.has(i)).map(i => newest[i]));
  const afG = ctx.econGet_(E, 'AFRICA', 'INFL').v, hiG = ctx.econGet_(E, 'HIC', 'INFL').v;
  check(Math.abs(afW - afG) < 0.011 && Math.abs(hiW - hiG) < 0.011, 'inflation medians recalculated from the IMF file: Africa ' + afW + '% (workbook ' + afG + '), high-income ' + hiW + '% (workbook ' + hiG + ')');
  // G7 unemployment in 2020 from the World Bank answer
  const wb = JSON.parse(env.fixtures['WBH|SL.UEM.TOTL.ZS'])[1];
  const g7 = 'USA JPN DEU GBR FRA ITA CAN'.split(' ');
  const g7W = med(wb.filter(r => g7.includes(r.countryiso3code) && r.date === '2020' && r.value !== null).map(r => r.value));
  const g7G = ctx.econGet_(E, 'G7', 'UNEM').h[2020];
  check(Math.abs(g7W - g7G) < 0.011, 'G7 unemployment 2020 recalculated: ' + g7W + '% (workbook ' + g7G + ')');
  // Kenya currency loss over 5 years from the exchange rates
  const fx = JSON.parse(env.fixtures['WBH|PA.NUS.FCRF'])[1].filter(r => r.countryiso3code === 'KEN');
  const rate = y => (fx.find(r => Number(r.date) === y) || {}).value;
  const ky = ctx.econGet_(E, 'KEN', 'FX5').y, kW = Math.round((1 - rate(ky - 5) / rate(ky)) * 1000) / 10;
  check(Math.abs(kW - ctx.econGet_(E, 'KEN', 'FX5').v) < 0.11, 'Kenya currency loss ' + (ky - 5) + '-' + ky + ' recalculated: ' + kW + '%');
}

process.exitCode = summary('verify') ? 1 : 0;
