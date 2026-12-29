const m = require('./mock.js'); const c = m.ctx; const { fromMock, isErr } = require('./sheetsim.js');
const vm = require('vm'); const K = n => vm.runInContext(n, c); const L = c.L;
c.quickStart(); c.setParam_('P_MAX_ROWS', 1500); c.computeScorecard();
const sim = fromMock(m); sim.run();
const S = n => m.sheets.find(s => s.name === n);
const V = (sh, r, col) => sim.value(sh, r, col);
let fails = 0, oks = 0;
const ok = (cond, msg) => { if (cond) oks++; else { fails++; console.log('FAIL:', msg); } };
const near = (a, b, tol) => Math.abs(a - b) <= (tol || 0.101); // allows ROUND ties (e.g. 33.05)

// 1. Scorecard composite = weighted average of sub-scores
const w = K('CRITERIA').map((x, i) => S('Settings').get(L.settingsWeight + i, 2)); const ws = w.reduce((a, b) => a + b);
const nsc = S('Scorecard').getLastRow() - L.scoreHead;
for (let r = L.scoreFirst; r < L.scoreFirst + nsc; r += 37) {
  const exp = Math.round([14, 15, 16, 17, 18, 19, 20].reduce((a, col, i) => a + S('Scorecard').get(r, col) * w[i], 0) / ws * 1000) / 10;
  ok(near(V('Scorecard', r, 21), exp), `Scorecard U${r} ${V('Scorecard', r, 21)} vs ${exp}`);
}
const comps = []; for (let r = L.scoreFirst; r < L.scoreFirst + nsc; r++) comps.push([V('Scorecard', r, 21), r]);
comps.sort((a, b) => b[0] - a[0]);

// 2. Top_Gaps
const TT = c.top_('top'), F = TT + 6;
let n = 0; const sc = []; while (V('Top_Gaps', F + n, 9) !== null && typeof V('Top_Gaps', F + n, 9) === 'number') { sc.push(V('Top_Gaps', F + n, 9)); n++; }
ok(n === 50, `Top_Gaps rows ${n} (expected 50)`);
ok(sc.every((x, i) => !i || sc[i - 1] >= x), 'Top_Gaps sorted by score');
ok(near(sc[0], comps[0][0]), `Top_Gaps #1 score ${sc[0]} = best composite ${comps[0][0]}`);
ok(V('Top_Gaps', F, 1) === 1 && V('Top_Gaps', F + 49, 1) === 50, 'Top_Gaps rank column 1..50');
ok(/NOW SHOWING: 50 opportunities/.test(V('Top_Gaps', TT + 3, 4)), 'Top_Gaps NOW SHOWING: ' + V('Top_Gaps', TT + 3, 4));

// 3. Explain_Score
const TE = c.top_('explain'), idx = V('Explain_Score', TE + 3, 2);
ok(typeof idx === 'number', 'Explain_Score found row ' + idx);
const H = TE + 9, tot = H + 8;
let pts = 0; for (let i = 1; i <= 7; i++) pts += V('Explain_Score', H + i, 6);
const compE = V('Scorecard', L.scoreFirst + idx - 1, 21);
ok(near(pts, compE, 0.06), `Explain points ${pts.toFixed(2)} = composite ${compE}`);
ok(near(V('Explain_Score', tot, 5), 1, 1e-9), 'Explain share of weight sums to 100%');
ok(/rank 1 of/.test(V('Explain_Score', TE + 4, 1)), 'Explain NOW SHOWING rank: ' + V('Explain_Score', TE + 4, 1));
ok(/Strongest factor/.test(V('Explain_Score', tot + 2, 1)), 'Explain strongest/weakest line');

// 4. Country_View (Nigeria)
const TC = c.top_('country'), raw = S('Raw_Trade'); const rows = [];
for (let r = L.rawFirst; r <= raw.getLastRow(); r++) rows.push([1, 2, 3, 4, 5, 6].map(k => raw.get(r, k)));
const sumRaw = f => rows.filter(f).reduce((a, x) => a + x[5], 0);
ok(near(V('Country_View', TC + 3, 2), sumRaw(x => x[0] === 2023 && x[1] === 'NGA' && x[2] === 'WLD' && x[3] === 'X'), 1), 'Country_View Nigeria exports');
ok(near(V('Country_View', TC + 6, 2), sumRaw(x => x[0] === 2023 && x[1] === 'NGA' && x[2] !== 'WLD' && x[3] === 'X'), 1), 'Country_View Nigeria exports to Africa');
ok(V('Country_View', TC + 11, 1) === 'HS2' && typeof V('Country_View', TC + 12, 2) === 'number' && V('Country_View', TC + 12, 3) !== '', 'Country_View top exports QUERY + names: ' + V('Country_View', TC + 12, 3));
ok(typeof V('Country_View', TC + 26, 2) === 'number' && String(V('Country_View', TC + 26, 3)).length > 2, 'Country_View African buyers: ' + V('Country_View', TC + 26, 3));
ok(typeof V('Country_View', TC + 40, 3) === 'number', 'Country_View best opportunities to sell');
ok(/NOW SHOWING: Nigeria/.test(V('Country_View', TC + 2, 1)), 'Country_View NOW SHOWING');

// 5. Dashboard best score per country = max composite of that exporter
const TD = c.top_('dashboard'); for (let r = TD + 7; r < TD + 12; r++) {
  const iso = V('Dashboard', r, 1); let mx = 0; for (let q = L.scoreFirst; q < L.scoreFirst + nsc; q++) if (S('Scorecard').get(q, 1) === iso) mx = Math.max(mx, V('Scorecard', q, 21));
  ok(near(V('Dashboard', r, 13), mx), `Dashboard best score ${iso}`);
}

// 6. Charts tab: live tables
const G0 = c.chartsGridTop_(); let bandsRow = null, topRow = null;
for (let r = G0; r < G0 + 120; r++) { const v = S('Charts').get(r, 14); if (/score bands/.test(v)) bandsRow = r; if (/top 15 opportunities/.test(v)) topRow = r; }
let bandSum = 0; for (let i = 0; i < 10; i++) bandSum += V('Charts', bandsRow + 2 + i, 15);
ok(bandSum === nsc, `Charts score bands sum ${bandSum} = ${nsc}`);
ok(near(V('Charts', topRow + 2, 15), comps[0][0]) && /→/.test(V('Charts', topRow + 2, 14)), 'Charts live top 15: ' + V('Charts', topRow + 2, 14));
const W0 = c.top_('charts') + 6; let share = 0; for (let i = 0; i < 7; i++) share += V('Charts', W0 + 2 + i, 4); ok(near(share, 1, 1e-9), 'Charts weight shares = 100%');

// 7. Value_Addition best VA score & VA composite
const va = S('VA_Scorecard'), nva = va.getLastRow() - L.vaHead;
const vw = K('VA_CRITERIA').map((x, i) => S('Settings').get(L.settingsVa + i, 2)); const vws = vw.reduce((a, b) => a + b);
for (let r = L.vaFirst; r < L.vaFirst + nva; r += 41) { const e = Math.round([13, 14, 15, 16, 17].reduce((a, col, i) => a + va.get(r, col) * vw[i], 0) / vws * 1000) / 10; ok(near(V('VA_Scorecard', r, 18), e), `VA score R${r}`); }
ok(typeof V('Value_Addition', c.top_('vaSummary') + 7, 12) === 'number', 'Value_Addition best VA score');

// 7b. Estimated revenue (VA column W) = H*home + U*Africa + V*outside, and it is live
const sh = k => c.getParam_(k);
const revOk = () => { for (let r = L.vaFirst; r < L.vaFirst + nva; r += 29) { const e = Math.round(va.get(r, 8) * sh('P_SH_HOME') + va.get(r, 21) * sh('P_SH_AF') + va.get(r, 22) * sh('P_SH_EXT')); if (!near(V('VA_Scorecard', r, 23), e, 1)) return `row ${r}: ${V('VA_Scorecard', r, 23)} vs ${e}`; } return true; };
ok(revOk() === true, 'Estimated revenue formula ' + revOk());
c.setParam_('P_SH_AF', 0.2); sim.run(8, ['VA_Scorecard']);
ok(revOk() === true, 'Estimated revenue follows a new Africa share (20%) ' + revOk());
c.setParam_('P_SH_AF', 0.1); sim.run(8, ['VA_Scorecard']);
const G2 = c.mkGridTop_(); ok(typeof V('Market_Opportunity', G2 + 1, 3) === 'number' && V('Market_Opportunity', G2 + 1, 5) >= V('Market_Opportunity', G2 + 2, 5), 'Market table filled and sorted by outside-Africa imports');
ok(/Target share|capture 25%/.test(V('Market_Opportunity', c.top_('market') + 1, 1)), 'Market assumptions line: ' + V('Market_Opportunity', c.top_('market') + 1, 1));

// 8/9. Country pickers across ALL countries
const names = K('COUNTRIES').map(x => x[2]);
const setCell = (sheet, r, col, v) => S(sheet).set(r, col, v);
const Vc = c.vlcLayout_();
const TN = c.top_('needs');
let needsStats = { eq: 0, sup: 0, help: 0, mach: 0, none: 0 };
// Economy data straight from the Economy tab, for independent checks.
const EV = c.econLayout_(), ECONK = K('ECON'), econ = {};
{ const sh = S('Economy'); const last = sh.getLastRow();
  for (let r = L.ecFirst; r <= last; r++) { const iso = sh.get(r, 1), grp = sh.get(r, 3), key = sh.get(r, 4), v = sh.get(r, 5);
    if (typeof v !== 'number') continue; (econ[key] = econ[key] || []).push({ iso, grp, v, y: sh.get(r, 6) }); } }
const median = a => { const x = a.slice().sort((p, q) => p - q), n = x.length; return !n ? '' : n % 2 ? x[(n - 1) / 2] : (x[n / 2 - 1] + x[n / 2]) / 2; };
const econStats = { withData: 0 };
// Buyers data straight from the Buyers tab, and access routes computed independently.
const NL = c.needsLayout_(), buyersRows = [], marketRowsT = [];
{ const sh = S('Buyers'), last = sh.getLastRow();
  for (let r = L.byFirst; r <= last; r++) {
    if (sh.get(r, 1)) buyersRows.push({ chain: sh.get(r, 1), short: sh.get(r, 2), iso: sh.get(r, 3), name: sh.get(r, 4), imp: sh.get(r, 5), out: sh.get(r, 7) });
    if (sh.get(r, 9)) marketRowsT.push({ chain: sh.get(r, 9), market: sh.get(r, 11), imp: sh.get(r, 12), fromAf: sh.get(r, 13) });
  } }
const ctryObj = {}; c.readCountries_().forEach(x => { ctryObj[x.iso] = x; });
const shareAf = c.getParam_('P_SH_AF');
const s9 = { withBuyers: 0 };
// Mineral exports straight from Raw_HS4 (analysis year, world partner, exports).
const MINS = K('MINERALS'), ML = c.minLayout_(), YR = c.getParam_('P_YEAR'), minX = {};
{ const sh = S('Raw_HS4'), last = sh.getLastRow();
  for (let r = L.hs4First; r <= last; r++) {
    if (sh.get(r, 1) !== YR || sh.get(r, 3) !== 'WLD' || sh.get(r, 4) !== 'X') continue;
    const code = sh.get(r, 5); (minX[code] = minX[code] || {})[sh.get(r, 2)] = (minX[code][sh.get(r, 2)] || 0) + sh.get(r, 6);
  } }
const minStats = { exporters: 0 };
// Capital_Flows: independent sums from the Economy data.
const CL = c.capLayout_(), CAPF = K('CAP_FLOWS'), CAPG = K('CAP_GAP'), CAPT = K('CAP_TREND'), capStats = { withFlows: 0 };
const afrOf = k => (econ[k] || []).filter(e => e.grp === 'AFR'), trendOf = (k, y) => (econ[k] || []).filter(e => e.grp === 'TREND' && e.y === y);
const capTot = {};
c.readCountries_().forEach(x => {
  const got = CAPF.slice(0, 4).map(f => afrOf(f[0]).find(e => e.iso === x.iso)).filter(Boolean);
  if (got.length) capTot[x.iso] = got.reduce((t, e) => t + e.v, 0);
});
const capTop = Object.keys(capTot).filter(k => capTot[k] > 0 || true).sort((a, b) => capTot[b] - capTot[a]).slice(0, 10);
for (const name of names) {
  const PM = c.top_('market') + 3;
  setCell('Value_Lost_Charts', Vc.country + 1, 2, name); setCell('Country_Needs', TN, 2, name); setCell('Country_View', TC, 2, name);
  setCell('Market_Opportunity', PM + 1, 2, name); setCell('Economy_View', EV.T, 2, name);
  const pickedMin = MINS[names.indexOf(name) % MINS.length];
  setCell('Minerals', ML.T, 2, name); setCell('Minerals', ML.T, 5, pickedMin[0]); setCell('Capital_Flows', CL.T, 2, name);
  sim.run(8, ['Value_Lost_Charts', 'Country_Needs', 'Country_View', 'Market_Opportunity', 'Economy_View', 'Minerals', 'Capital_Flows']);
  const errs = sim.errors().filter(e => ['Value_Lost_Charts', 'Country_Needs', 'Country_View', 'Market_Opportunity', 'Economy_View', 'Minerals', 'Capital_Flows'].includes(e.sheet));
  ok(!errs.length, `${name}: ${errs.length} errors ${errs[0] ? errs[0].sheet + ' r' + errs[0].r + ' ' + errs[0].msg : ''}`);
  const iso = K('COUNTRIES').find(x => x[2] === name)[0];
  const nChains = [...va.cells.entries()].filter(([k, v]) => k.endsWith(',1') && v === iso).length;
  // VLC now showing + table rows
  const ns = V('Value_Lost_Charts', Vc.country + 3, 2);
  ok(nChains ? new RegExp('NOW SHOWING: ' + name.replace(/[()']/g, '.') + ' \\(' + iso + '\\) — ' + nChains + ' value chains').test(ns) : /no value chains/.test(ns), `${name} VLC now showing: ${ns.slice(0, 80)}`);
  let tr = 0; while (V('Value_Lost_Charts', Vc.country + 5 + tr, 2) && tr < 12) tr++;
  ok(tr === Math.min(nChains, 10), `${name} VLC table rows ${tr} vs ${Math.min(nChains, 10)}`);
  ok(String(V('Value_Lost_Charts', Vc.country + 4, 8)).endsWith(name), `${name} chart legend header`);
  // Country_Needs
  const E = TN + 3 + K('NEEDS_CHART_ROWS'), O = E + 2 + 7 + 1; const Rq = O + 13, Sx = Rq + 13, Q = Sx + 5, P = Q + 22, Hh = P + 44, Mm = Hh + 38;
  ok(new RegExp('NOW SHOWING: ' + name.replace(/[()']/g, '.')).test(V('Country_Needs', TN + 2, 1)), `${name} needs NOW SHOWING`);
  const topChains = []; for (let i = 0; i < 3; i++) { const v = V('Country_Needs', O + 2 + i, 1); if (typeof V('Country_Needs', O + 2 + i, 4) === 'number') topChains.push(v); }
  ok(topChains.length === Math.min(3, nChains), `${name} top chains ${topChains.length}`);
  const expEq = K('EQUIPMENT').filter(e => topChains.includes(e[0])).length;
  let eqRows = 0; while (typeof V('Country_Needs', Q + 2 + eqRows, 2) === 'number') eqRows++;
  ok(eqRows === expEq, `${name} equipment rows ${eqRows} vs ${expEq}`);
  const keys = topChains.map(x => x.split(' → ')[0]);
  const expSup = K('SUPPLIERS').filter(s => keys.some(k => s[4].toLowerCase().includes(k.toLowerCase()))).length;
  let supRows = 0; while (V('Country_Needs', P + 2 + supRows, 3) && !/No suppliers/.test(V('Country_Needs', P + 2, 1))) supRows++;
  ok(supRows === expSup, `${name} supplier rows ${supRows} vs ${expSup}`);
  const expHelp = K('SUPPLIERS').filter(s => s[4] === 'All' || s[2] === 'Trade fair' || s[2] === 'Industry association').length;
  let hRows = 0; while (V('Country_Needs', Hh + 2 + hRows, 3)) hRows++;
  ok(hRows === expHelp, `${name} help rows ${hRows} vs ${expHelp}`);
  let mach = 0; for (let i = 0; i < K('MACHINERY').length; i++) mach += V('Country_Needs', Mm + 2 + i, 3);
  const expM = [...S('Raw_HS4').cells.entries()].length ? null : 0;
  if (mach > 0) needsStats.mach++;
  if (eqRows) needsStats.eq++; if (supRows) needsStats.sup++; if (!nChains) needsStats.none++;
  // Country_Needs charts (data tables from column I)
  const CA = TN + 5, CB = CA + 10, CD = CB + 13;
  ok(V('Country_Needs', CA + 1, 10) === name && /European Union median = 100/.test(V('Country_Needs', CA, 13)), `${name} needs chart A legend and base`);
  ok(V('Country_Needs', CB + 1, 10) === name && V('Country_Needs', CB + 1, 12) === 'Revenue' && V('Country_Needs', CB + 1, 15) === name,
    `${name} needs charts B-C legends`);
  { const sorted = []; for (let i = 0; i < 10; i++) { const v = V('Country_Needs', CB + 2 + i, 15); if (typeof v === 'number') sorted.push(v); }
    const scores = []; for (let i = 0; i < 10; i++) { const v = V('Country_Needs', CB + 2 + i, 10); if (typeof v === 'number') scores.push(v); }
    ok(sorted.length === scores.length && sorted.every((x, i) => !i || sorted[i - 1] >= x) &&
      JSON.stringify(sorted.slice().sort()) === JSON.stringify(scores.slice().sort()), `${name} chart B sorted by score`); }
  const EUc = K('EU_COL'), nEU = K('EU27').length;
  for (let i = 0; i < 7; i++) {
    const r = E + 2 + i, b = V('Country_Needs', r, 2), m = V('Country_Needs', r, 3), eu = V('Country_Needs', r, 5);
    const vals = []; for (let k = 0; k < nEU; k++) { const v = V('Enablers', L.enFirst + k, EUc + 2 + i); if (typeof v === 'number') vals.push(v); }
    vals.sort((p, q) => p - q);
    const med = vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2;
    ok(vals.length === nEU && Math.abs(eu - med) < 1e-9, `${name} European median ${i}: ${eu} vs ${med}`);
    const pct = V('Country_Needs', r, 6);
    ok(typeof b === 'number' ? Math.abs(pct - b / eu) < 1e-9 : (pct === '' || pct == null), `${name} % of European median ${i}`);
    const idx = (v) => (typeof v === 'number' ? Math.round(v / eu * 100) : '');
    const x = V('Country_Needs', CA + 2 + i, 10), y = V('Country_Needs', CA + 2 + i, 11);
    ok(idx(b) === '' ? (x === '' || x == null) : Math.abs(x - idx(b)) <= 1, `${name} chart A country ${i}: ${x} vs ${idx(b)}`);
    ok(Math.abs(y - idx(m)) <= 1 && V('Country_Needs', CA + 2 + i, 12) === 100, `${name} chart A medians ${i}`);
  }
  ok(/Furthest from Europe: /.test(V('Country_Needs', Sx + 1, 1)), `${name} summary mentions Europe`);
  let chartRows = 0, revSum = 0;
  for (let i = 0; i < 10; i++) {
    const lost = V('Country_Needs', CB + 2 + i, 11);
    if (typeof lost !== 'number') continue;
    chartRows++;
    ok(lost === V('Country_Needs', O + 2 + i, 4) && V('Country_Needs', CB + 2 + i, 10) === V('Country_Needs', O + 2 + i, 5), `${name} chart B/C row ${i}`);
    const chain = V('Country_Needs', O + 2 + i, 1);
    let want = 0; for (let r = L.vaFirst; ; r++) { const a = V('VA_Scorecard', r, 1); if (!a) break; if (a === iso && V('VA_Scorecard', r, 3) === chain) want += V('VA_Scorecard', r, 23); }
    ok(Math.abs(V('Country_Needs', CB + 2 + i, 12) - want) < 1, `${name} chart C revenue ${i}`);
    revSum += V('Country_Needs', CB + 2 + i, 12);
  }
  ok(chartRows === Math.min(nChains, 10), `${name} chart B rows ${chartRows}`);
  let steps = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const v = V('Country_Needs', CD + 2 + i, 10 + j); if (typeof v === 'number') steps += v; }
  ok(steps === eqRows, `${name} chart D steps ${steps} vs equipment rows ${eqRows}`);
  if (chartRows) needsStats.charts = (needsStats.charts || 0) + 1;
  // Names shown on the live charts stay short enough for Google not to cut them.
  { const names = [];
    for (let i = 0; i < 10; i++) { names.push(V('Country_Needs', CB + 2 + i, 9), V('Country_Needs', CB + 2 + i, 14), V('Value_Lost_Charts', Vc.country + 5 + i, 10),
      V('Market_Opportunity', PM + 7 + i, 15)); }
    const long = names.filter(x => typeof x === 'string' && x.length > 26);
    ok(!long.length, `${name} chart labels short: ${long[0] || ''}`); }
  // Economy_View: every indicator row against the Economy data.
  { let have = 0;
    ECONK.forEach(x => {
      const key = x[0], row = EV.rows[key], rowsK = econ[key] || [];
      const mine = rowsK.find(e => e.iso === iso), v = V('Economy_View', row, 2), read = String(V('Economy_View', row, 8));
      if (mine) { have++; ok(Math.abs(v - mine.v) < 1e-9 && V('Economy_View', row, 3) === mine.y, `${name} ${key} value`); }
      else ok((v === '' || v == null) && /^No data: /.test(read), `${name} ${key} missing explained: ${read.slice(0, 40)}`);
      const af = median(rowsK.filter(e => e.grp === 'AFR').map(e => e.v)), eu = median(rowsK.filter(e => e.grp === 'EU').map(e => e.v));
      ok(af === '' ? !V('Economy_View', row, 4) && V('Economy_View', row, 4) !== 0 : Math.abs(V('Economy_View', row, 4) - af) < 1e-6, `${name} ${key} African median`);
      ok(eu === '' ? !V('Economy_View', row, 5) && V('Economy_View', row, 5) !== 0 : Math.abs(V('Economy_View', row, 5) - eu) < 1e-6, `${name} ${key} EU median`);
      if (mine) {
        const rank = rowsK.filter(e => e.grp === 'AFR' && e.v > mine.v).length + 1;
        ok(V('Economy_View', row, 6) === rank, `${name} ${key} rank ${V('Economy_View', row, 6)} vs ${rank}`);
        const above = mine.v > af, eq = mine.v === af;
        const want = eq ? 'At the African median' : x[7] === 'higher' ? (above ? 'Better' : 'Weaker') : x[7] === 'lower' ? (above ? 'Weaker' : 'Better') : (above ? 'Above' : 'Below');
        ok(read.startsWith(want), `${name} ${key} reading "${read}" expected ${want}`);
      }
    });
    ok(new RegExp('NOW SHOWING: ' + name.replace(/[()']/g, '.') + ' \\(' + iso + '\\) — ' + have + ' of ' + ECONK.length).test(V('Economy_View', EV.T + 2, 1)),
      `${name} Economy_View NOW SHOWING: ${V('Economy_View', EV.T + 2, 1)}`);
    c.econChartSpecs_().forEach(sp => sp.keys.forEach(([key], i) => {
      const t = V('Economy_View', EV.rows[key], 2), d = V('Economy_View', sp.dataRow + 1 + i, 12);
      ok(typeof t === 'number' ? d === t : (d === '' || d == null), `${name} chart data ${key}`);
    }));
    ok(V('Economy_View', c.econChartSpecs_()[0].dataRow, 12) === name, `${name} Economy chart legend`);
    if (have) econStats.withData++; }
  // Country_Needs section 9: buyers, Africa as one market, outside markets.
  { const Z = NL.Z, A9 = Z + 3, F9 = A9 + 16, B9 = F9 + 16;
    const top3 = []; for (let i = 0; i < 10; i++) if (typeof V('Country_Needs', O + 2 + i, 4) === 'number') top3.push(V('Country_Needs', O + 2 + i, 1));
    const exp = buyersRows.filter(b => top3.includes(b.chain) && b.iso !== iso).sort((a, b) => b.out - a.out).slice(0, 10);
    let n9 = 0; const outs = [];
    while (typeof V('Country_Needs', A9 + 1 + n9, 4) === 'number' && n9 < 12) { outs.push(V('Country_Needs', A9 + 1 + n9, 4)); n9++; }
    ok(n9 === exp.length, `${name} 9a rows ${n9} vs ${exp.length}`);
    ok(outs.every((x, i) => !i || outs[i - 1] >= x) && (!exp.length || Math.abs(outs[0] - exp[0].out) < 1), `${name} 9a sorted by outside`);
    for (let i = 0; i < n9; i++) {
      const bIso = V('Country_Needs', A9 + 1 + i, 5);
      ok(bIso !== iso && top3.map(x => x.split(' → ')[0]).includes(V('Country_Needs', A9 + 1 + i, 2)), `${name} 9a row ${i} buyer/chain`);
      const want = c.accessTier_(ctryObj[iso], ctryObj[bIso], { cu: 1, rec: 0.8, afcfta: 0.6, other: 0.3 }).label;
      ok(V('Country_Needs', A9 + 1 + i, 6) === want, `${name} 9a route ${bIso}: ${V('Country_Needs', A9 + 1 + i, 6)} vs ${want}`);
      ok(V('Country_Needs', A9 + 1 + i, 14) === V('Country_Needs', A9 + 1 + i, 1) + ': ' + V('Country_Needs', A9 + 1 + i, 2), `${name} 9a chart label ${i}`);
    }
    let totOut = 0;
    top3.forEach((ch, i) => {
      const rows = buyersRows.filter(b => b.chain === ch && b.iso !== iso);
      const imp = rows.reduce((t, b) => t + b.imp, 0), out = rows.reduce((t, b) => t + b.out, 0);
      totOut += out;
      ok(Math.abs(V('Country_Needs', F9 + 1 + i, 2) - imp) < 1 && Math.abs(V('Country_Needs', F9 + 1 + i, 3) - out) < 1, `${name} Africa market ${ch}`);
      ok(Math.abs(V('Country_Needs', F9 + 1 + i, 5) - Math.round(out * shareAf)) <= 1, `${name} Africa revenue ${ch}`);
    });
    if (top3.length) ok(Math.abs(V('Country_Needs', F9 + 11, 3) - totOut) < 1 && /^Africa already pays about/.test(V('Country_Needs', F9 + 12, 1)), `${name} Africa total`);
    { const C9 = B9 + 15; let stdRows = 0; for (let i = 0; i < 10; i++) if (/^Meet the standards: /.test(String(V('Country_Needs', C9 + 1 + i, 1)))) stdRows++;
      ok(stdRows === top3.length, `${name} 9c standards rows ${stdRows} vs ${top3.length}`); }
    let nm = 0; const imps = [];
    while (typeof V('Country_Needs', B9 + 1 + nm, 2) === 'number' && nm < 12) { imps.push(V('Country_Needs', B9 + 1 + nm, 2)); nm++; }
    ok(imps.every((x, i) => !i || imps[i - 1] >= x), `${name} 9b sorted`);
    for (let i = 0; i < nm; i++) {
      const mkt = V('Country_Needs', B9 + 1 + i, 1);
      const want = marketRowsT.filter(x => x.market === mkt && top3.includes(x.chain)).reduce((t, x) => t + x.imp, 0);
      ok(Math.abs(imps[i] - want) < 1 && String(V('Country_Needs', B9 + 1 + i, 5)).length > 20, `${name} 9b ${mkt}`);
    }
    if (n9) s9.withBuyers++; }
  // Minerals: every mineral row, the sorted chart data, and the top exporters of the picked mineral.
  { let count = 0, total = 0; const exps = [];
    MINS.forEach(([mName, code], i) => {
      const r = ML.M + 1 + i, all = minX[code] || {}, mine = all[iso] || 0;
      const afr = Object.keys(all).reduce((t, k) => t + all[k], 0);
      ok(Math.abs(V('Minerals', r, 3) - mine) < 1 && Math.abs(V('Minerals', r, 7) - afr) < 1, `${name} ${mName} exports`);
      if (mine > 0) {
        count++; total += mine; exps.push([mName, mine]);
        const rank = Object.keys(all).filter(k => all[k] > mine).length + 1;
        ok(V('Minerals', r, 5) === rank && Math.abs(V('Minerals', r, 8) - mine / afr) < 1e-9, `${name} ${mName} rank and share`);
      } else ok(V('Minerals', r, 5) === '' || V('Minerals', r, 5) == null, `${name} ${mName} no rank without exports`);
    });
    ok(Math.abs(V('Minerals', ML.M + MINS.length + 1, 3) - total) < 1, `${name} minerals total`);
    ok(new RegExp('NOW SHOWING: ' + name.replace(/[()']/g, '.') + ' \\(' + iso + '\\) — exports ' + count + ' of ' + MINS.length).test(V('Minerals', ML.T + 2, 1)),
      `${name} Minerals NOW SHOWING: ${V('Minerals', ML.T + 2, 1)}`);
    exps.sort((a, b) => b[1] - a[1]);
    for (let i = 0; i < Math.min(10, exps.length); i++) ok(Math.abs(V('Minerals', ML.K + 3 + i, 17) - exps[i][1]) < 1, `${name} chart A row ${i}`);
    const all = minX[pickedMin[1]] || {}, top = Object.keys(all).filter(k => all[k] > 0).sort((a, b) => all[b] - all[a]).slice(0, 10);
    let shown = 0; while (V('Minerals', ML.S + 1 + shown, 1) && shown < 12) shown++;
    ok(shown === top.length, `${name} section 4 ${pickedMin[0]}: ${shown} vs ${top.length}`);
    top.forEach((k, i) => ok(Math.abs(V('Minerals', ML.S + 1 + i, 2) - all[k]) < 1 &&
      (V('Minerals', ML.S + 1 + i, 4) === (k === iso ? '◀ the country picked above' : '')), `${name} section 4 row ${i}`));
    if (count) minStats.exporters++; }
  // Capital_Flows: every flow, the totals, the gap, the sentence; Africa totals, top 10 and the trend (same for all countries).
  { const r0 = CL.S1 + 3, cv = (r, col) => V('Capital_Flows', r, col), num = v => typeof v === 'number';
    let nonRepaid = 0, nr = 0;
    CAPF.forEach(([k], i) => {
      const mine = afrOf(k).find(e => e.iso === iso), r = r0 + i, afrSum = afrOf(k).reduce((t, e) => t + e.v, 0);
      ok(mine ? Math.abs(cv(r, 2) - mine.v) < 1e-6 && cv(r, 3) === mine.y : !num(cv(r, 2)), `${name} capital ${k} value`);
      ok(Math.abs(cv(r, 5) - afrSum) < 1 && cv(r, 8) === afrOf(k).length, `${name} capital ${k} Africa total`);
      if (mine) ok(cv(r, 7) === afrOf(k).filter(e => e.v > mine.v).length + 1, `${name} capital ${k} rank`);
      if (mine && i < 4) { nonRepaid += mine.v; nr++; }
    });
    const tot = r0 + 5;
    ok(nr ? Math.abs(cv(tot, 2) - nonRepaid) < 1e-3 : !num(cv(tot, 2)), `${name} money in not repaid`);
    if (nr) ok(cv(tot, 7) === Object.keys(capTot).filter(k => capTot[k] > nonRepaid).length + 1, `${name} money in rank`);
    const cu = afrOf('current_usd').find(e => e.iso === iso), g = CL.S3 + 3, sent = String(cv(g + 5, 1));
    if (cu) {
      const def = cu.v < 0 ? -cu.v : 0, f = afrOf('fdi_usd').find(e => e.iso === iso), p = afrOf('portfolio_usd').find(e => e.iso === iso);
      const inv = f || p ? Math.max((f ? f.v : 0) + (p ? p.v : 0), 0) : '';
      ok(Math.abs(cv(g, 2) - def) < 1e-3 && (inv === '' ? !num(cv(g + 1, 2)) : Math.abs(cv(g + 1, 2) - inv) < 1e-3) &&
        Math.abs(cv(g + 2, 2) - Math.max(def - (inv || 0), 0)) < 1e-3, `${name} financing gap steps`);
      ok(cu.v >= 0 ? /current-account surplus/.test(sent) : /still had a deficit of \$[\d,.]+ billion/.test(sent), `${name} financing sentence: ${sent.slice(0, 90)}`);
      ok(sent.indexOf(name) >= 0, `${name} sentence names the country`);
    } else ok(/No current-account figure/.test(sent), `${name} sentence explains the missing figure`);
    ok(new RegExp('NOW SHOWING: ' + name.replace(/[()']/g, '.') + ' \\(' + iso + '\\)').test(V('Capital_Flows', CL.T + 2, 1)), `${name} Capital_Flows NOW SHOWING`);
    CAPG.forEach((k, i) => { const mine = afrOf(k).find(e => e.iso === iso), r = CL.S2 + 3 + i;
      ok(mine ? Math.abs(cv(r, 2) - mine.v) < 1e-6 : /^No data: /.test(String(cv(r, 8))), `${name} gap ${k}`); });
    if (nr) capStats.withFlows++;
    if (name === names[0]) {
      capTop.forEach((k, i) => ok(Math.abs(cv(CL.S5 + 3 + i, 2) - capTot[k]) < 1e-3 && cv(CL.S5 + 3 + i, 1) === ctryObj[k].name, `top receiver ${i}`));
      for (let i = 0; i < 10; i++) {
        const y = YR - 9 + i, r = CL.S6 + 3 + i;
        CAPT.forEach((k, j) => { const t = trendOf(k, y), col = j < 5 ? 2 + j : 8;
          ok(t.length ? Math.abs(cv(r, col) - t[0].v) < 1 : !num(cv(r, col)), `trend ${y} ${k}`); });
        ok(cv(r, 1) === y, `trend year ${y}`);
      }
    } }
  // Country_View
  ok(new RegExp('NOW SHOWING: ' + name.replace(/[()']/g, '.')).test(V('Country_View', TC + 2, 1)), `${name} Country_View NOW SHOWING`);
  { // Country_View chart data: export split equals the totals; one short opportunity label per opportunity row.
    const KC = TC + 3, CD = K('CV_DATA_COL'), O = TC + 38;
    const toAf = V('Country_View', KC + 1, CD + 1), rest = V('Country_View', KC + 2, CD + 1);
    ok(Math.abs(toAf - V('Country_View', KC + 3, 2)) < 1 && Math.abs(toAf + rest - Math.max(V('Country_View', KC, 2), toAf)) < 1, `${name} Country_View export split`);
    let opps = 0, labels = 0, long = 0;
    for (let i = 0; i < 10; i++) {
      if (typeof V('Country_View', O + 2 + i, 3) === 'number') opps++;
      const lab = V('Country_View', KC + 5 + i, CD);
      if (typeof lab === 'string' && lab) { labels++; if (lab.length > 60 || lab !== V('Country_View', O + 2 + i, 1) + ': ' + V('Country_View', O + 2 + i, 2)) long++; }
      if (typeof lab === 'string' && lab) ok(V('Country_View', KC + 5 + i, CD + 1) === V('Country_View', O + 2 + i, 3), `${name} opportunity gap ${i}`);
    }
    ok(labels === opps && !long, `${name} Country_View opportunity labels ${labels} vs ${opps}, ${long} too long`);
  }
  // Market_Opportunity section 1
  ok(new RegExp('NOW SHOWING: ' + name.replace(/[()']/g, '.')).test(V('Market_Opportunity', PM + 3, 1)), `${name} Market NOW SHOWING`);
  let mr = 0; const revs = []; while (typeof V('Market_Opportunity', PM + 7 + mr, 6) === 'number') { revs.push(V('Market_Opportunity', PM + 7 + mr, 6)); mr++; }
  ok(mr === Math.min(nChains, 10), `${name} market rows ${mr} vs ${Math.min(nChains, 10)}`);
  ok(revs.every((x, i) => !i || revs[i - 1] >= x), `${name} market rows sorted by revenue`);
  ok(!nChains || /^Value proposition: if /.test(V('Market_Opportunity', PM + 4, 1)), `${name} value proposition sentence`);
  ok(String(V('Market_Opportunity', PM + 6, 6)).endsWith(name), `${name} market chart legend header`);
  ok(!nChains || /^Market waiting for its processed goods/.test(V('Country_Needs', Sx + 4, 1)), `${name} Country_Needs market line`);
}
ok(S('Country_Needs').charts ? S('Country_Needs').charts.length === 5 : true, 'Country_Needs has 5 charts');
console.log('countries with economic data', econStats.withData, 'of', names.length, '| with African buyers in section 9', s9.withBuyers, '| exporting minerals', minStats.exporters, '| with capital flows', capStats.withFlows);
console.log('countries with needs charts filled', needsStats.charts, '| with equipment rows', needsStats.eq, '| with suppliers', needsStats.sup, '| with machinery imports', needsStats.mach, '| with no value chains', needsStats.none, 'of', names.length);

// 10. Explain_Score for 25 random opportunities + one that does not exist
for (let t = 0; t < 26; t++) {
  const r = t < 25 ? L.scoreFirst + Math.floor((t * 7919) % nsc) : null;
  const ex = r ? S('Scorecard').get(r, 2) : 'Chad', im = r ? S('Scorecard').get(r, 4) : 'Chad', pr = r ? S('Scorecard').get(r, 6) : 'Cocoa';
  setCell('Explain_Score', TE, 2, ex); setCell('Explain_Score', TE + 1, 2, im); setCell('Explain_Score', TE + 2, 2, pr);
  sim.run(8, ['Explain_Score']);
  const errs = sim.errors().filter(e => e.sheet === 'Explain_Score'); ok(!errs.length, `Explain ${ex}→${im} ${pr}: errors ${errs.length} ${errs[0] ? errs[0].msg : ''}`);
  if (r) { let p = 0; for (let i = 1; i <= 7; i++) p += V('Explain_Score', H + i, 6); ok(near(p, V('Scorecard', r, 21), 0.06), `Explain points ${ex}→${im} ${pr}`); }
  else ok(/not in the Scorecard/.test(V('Explain_Score', TE + 4, 1)), 'Explain not-found message');
}

// 11. Top_Gaps filter combinations
const sectors = K('SECTORS').map(x => x[2]);
for (let t = 0; t < 20; t++) {
  const ex = t % 3 ? names[(t * 7) % 54] : 'All', im = t % 4 ? 'All' : names[(t * 11) % 54], sec = t % 2 ? sectors[t % sectors.length] : 'All';
  setCell('Top_Gaps', TT, 2, ex); setCell('Top_Gaps', TT + 1, 2, im); setCell('Top_Gaps', TT + 2, 2, sec);
  sim.run(8, ['Top_Gaps']);
  let exp = 0; for (let q = L.scoreFirst; q < L.scoreFirst + nsc; q++) { const s = S('Scorecard'); if ((ex === 'All' || s.get(q, 2) === ex) && (im === 'All' || s.get(q, 4) === im) && (sec === 'All' || s.get(q, 7) === sec)) exp++; }
  let got = 0; while (typeof V('Top_Gaps', F + got, 9) === 'number') got++;
  ok(got === Math.min(exp, 50), `Top_Gaps ${ex}/${im}/${sec}: ${got} vs ${Math.min(exp, 50)}`);
  ok(new RegExp(exp ? 'NOW SHOWING: ' + Math.min(exp, 50) + ' opportunities' : 'no opportunities').test(V('Top_Gaps', TT + 3, 4)), 'Top_Gaps now showing ' + ex);
}

// 11b. Top-opportunity labels on the Charts tab are short ("CIV → NGA, HS 18").
{ let n = 0, bad = 0; for (let r = G0; r < G0 + 140; r++) { const v = V('Charts', r, 14); if (typeof v === 'string' && / → .*, HS \d+$/.test(v)) { n++; if (v.length > 26) bad++; } }
  ok(n === 15 && !bad, `Charts top-opportunity labels: ${n} found, ${bad} too long`); }

// 12. Health_Check statuses
const TH = c.top_('health'); c.healthChecks_().forEach((h, i) => {
  const st = V('Health_Check', TH + 2 + i, 3);
  const expected = /data source/i.test(h[0]) ? 'CHECK' : h[0] === 'Monthly auto-refresh' ? 'INFO' : 'OK';
  ok(st === expected, `Health "${h[0]}" = ${st} (result ${V('Health_Check', TH + 2 + i, 2)}), expected ${expected}`);
});
// 13. Country_Needs without the European figures (e.g. menu 2d not run yet): chart A falls back to the African median.
{ const EUc = K('EU_COL'), en = S('Enablers');
  for (let k = 0; k < K('EU27').length; k++) for (let col = EUc; col <= EUc + 9; col++) en.set(L.enFirst + k, col, '');
  setCell('Country_Needs', TN, 2, 'Kenya'); sim.run(8, ['Country_Needs']);
  const E2 = TN + 3 + K('NEEDS_CHART_ROWS'), CA = TN + 5;
  ok(V('Country_Needs', CA + 1, 10) === 'Kenya' && /African median = 100/.test(V('Country_Needs', CA, 13)), 'chart A base falls back: ' + V('Country_Needs', CA, 13));
  for (let i = 0; i < 7; i++) {
    const b = V('Country_Needs', E2 + 2 + i, 2), m2 = V('Country_Needs', E2 + 2 + i, 3);
    const x = V('Country_Needs', CA + 2 + i, 10), y = V('Country_Needs', CA + 2 + i, 11);
    ok(Math.abs(x - Math.round(b / m2 * 100)) <= 1 && y === 100, `fallback chart A row ${i}: ${x}, ${y}`);
  }
  ok(/European figures not loaded yet: run menu 2d/.test(V('Country_Needs', TN + 2, 1)), 'NOW SHOWING says the European figures are missing');
  ok(!sim.errors().some(e => e.sheet === 'Country_Needs'), 'no errors without European figures');
}
// Germany_Market: every result worked out again from the yellow figures.
{ const G = c.gerLayout_(), v = (r, col) => V('Germany_Market', r, col), I = i => v(G.I + 1 + i, 2), Nn = i => v(G.N + 1 + i, 2);
  const af = typeof I(4) === 'number' ? I(4) : Math.round(I(1) * Nn(1) / Nn(0)), rest = I(1) - af;
  const pp = [Nn(6) / Nn(0), Nn(4) * Nn(7) / Nn(0), Nn(4) * (1 - Nn(7)) / Nn(0)];
  const typ = I(3) === 'Coffee shop' ? pp[1] : I(3) === 'Restaurant' ? pp[2] : pp[0] + pp[1];
  const fS = I(2) / 100, fP = I(2) / 100 * Nn(3) / 100, near = (x, y) => Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(y));
  pp.forEach((x, i) => ok(near(v(G.M + 3 + i, 2), af * x * fP) && near(v(G.M + 3 + i, 3), rest * x * fS), `Germany market row ${i}`));
  const w = G.W + 2, mP = af * typ * fP, mS = rest * typ * fS, winP = mP * I(5), winS = mS * I(6), win = winP + winS;
  ok(near(v(w, 2), mP) && near(v(w, 3), mS) && near(v(w + 2, 4), win), 'Germany money won');
  ok(near(v(w + 3, 4), win / I(7) / I(8)), 'Germany customers a day');
  ok(near(v(w + 5, 4), win - I(9)), 'Germany left after costs');
  ok(near(v(G.W + 9, 3), Math.max(I(9) - winP, 0) / mS), 'Germany break-even share');
  const sent = String(v(G.S + 1, 1));
  ok(sent.indexOf(I(0)) === 0 + 3 && /a year/.test(sent) && (win >= I(9) ? /covers your yearly costs/ : /short of your yearly costs/).test(sent), 'Germany sentence: ' + sent.slice(0, 80));
  ok(/^NOW SHOWING: /.test(String(v(G.T + 2, 1))), 'Germany NOW SHOWING');
  ok(sim.errors().filter(e => e.sheet === 'Germany_Market').length === 0, 'Germany_Market has no formula errors');
}
console.log(`\nRESULT: ${oks} checks passed, ${fails} failed`);
