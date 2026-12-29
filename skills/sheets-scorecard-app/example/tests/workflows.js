// Runs every menu workflow against the Sheets mock (no formula evaluation). Usage: node tests/workflows.js
const assert = require('assert');
const fresh = () => { delete require.cache[require.resolve('./mock.js')]; return require('./mock.js'); };
const step = (name, fn) => { const t = Date.now(); fn(); console.log('OK', name, (Date.now() - t) + 'ms'); };
{ const m = fresh(), c = m.ctx;
  step('quickStart', () => c.quickStart());
  step('upgradeWorkbook', () => c.upgradeWorkbook());
  step('refreshData (sample)', () => c.refreshData());
  step('toggleAutoRefresh on/off', () => { c.toggleAutoRefresh(); c.toggleAutoRefresh(); });
  step('runFullAudit', () => c.runFullAudit());
  step('clearRawTrade + refresh', () => { c.clearRawTrade(); c.refreshData(); });
  step('fetchComtradeData without key', () => c.fetchComtradeData()); }
{ const m = fresh(), c = m.ctx; c.quickStart();
  c.clearSheetBody_(m.sheets.find(s => s.name === 'Raw_HS4'), c.L.hs4First);
  step('update from a workbook without HS4 data', () => c.upgradeWorkbook());
  assert(c.hs4Count_() > 0, 'HS4 data restored'); }
{ const m = fresh(), c = m.ctx; c.quickStart();
  assert(c.euBenchmarkCount_() === 27, 'EU benchmark after quick start');
  const en = m.sheets.find(s => s.name === 'Enablers');
  en.getRange(c.L.enFirst, require('vm').runInContext('EU_COL', c), 27, 10).clearContent();
  step('update from a workbook without the European benchmark', () => c.upgradeWorkbook());
  assert(c.euBenchmarkCount_() === 27, 'EU benchmark restored by update'); }
{ const m = fresh(), c = m.ctx; c.quickStart();
  c.UrlFetchApp = { fetch: url => {
    if (url.includes('worldbank')) return { getResponseCode: () => 200, getContentText: () => JSON.stringify([{}, [{ countryiso3code: 'NGA', date: '2023', value: 55 }]]) };
    const d = url.includes('AG2') ? [{ flowCode: 'X', cmdCode: '18', partnerCode: 0, period: 2023, primaryValue: 1e9, motCode: 0, partner2Code: 0, customsCode: 'C00' }]
      : [{ flowCode: 'X', cmdCode: '1801', partnerCode: 0, period: 2023, primaryValue: 1e9, motCode: 0, partner2Code: 0, customsCode: 'C00' }];
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ data: d }) }; } };
  c.setParam_('P_API_KEY', 'fake');
  step('UN Comtrade + World Bank download (fake API)', () => c.fetchComtradeData());
  assert(/UN Comtrade/.test(c.getParam_('P_STATUS')) && /World Bank/.test(c.getParam_('P_WB_STATUS'))); }

// Menu, version reminder, reset, sample menu, World Bank menu, auto-refresh on sample data.
{ const m = fresh(), c = m.ctx; c.quickStart();
  step('onOpen (menu + version check)', () => c.onOpen());
  c.PropertiesService.getDocumentProperties().setProperty(c.APP.versionProp, '0.0.1');
  c.checkVersion_();
  assert(m.toasts.some(t => /This code is version .* built with 0\.0\.1/.test(t)), 'version reminder toast');
  step('loadSampleData (2a)', () => c.loadSampleData());
  step('autoRefresh on sample data', () => c.autoRefresh());
  step('buildWorkbook (reset)', () => c.buildWorkbook());
  assert(c.rawCount_() === 0, 'reset clears data'); }

// Fake UN Comtrade + World Bank: chunked background fetch, a failing country, stop, and a World Bank error.
const fakeApi = (c, opts) => { c.UrlFetchApp = { fetch: url => {
  if (url.includes('imf.org')) {
    const parts = url.split('/api/v1/')[1].split('/'), code = parts[0], isos = parts.slice(1);
    const v = {}; isos.forEach((iso, i) => { v[iso] = { '2022': i, '2023': 40 + i, '2027': 3 + i / 10 }; });
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ values: { [code]: v } }) };
  }
  if (url.includes('worldbank')) {
    if (opts.wbError) return { getResponseCode: () => 200, getContentText: () => JSON.stringify([{ message: [{ id: '120', value: 'Invalid value' }] }]) };
    const isos = decodeURIComponent(url.split('/country/')[1].split('/')[0]).split(';');
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify([{}, isos.map((iso, i) => ({ countryiso3code: iso, date: '2023', value: 10 + i }))]) };
  }
  const rep = Number((url.match(/reporterCode=(\d+)/) || [])[1]);
  if (opts.fail && opts.fail(rep)) return { getResponseCode: () => 500, getContentText: () => 'server error' };
  const d = url.includes('AG2') ? [{ flowCode: 'X', cmdCode: '18', partnerCode: 0, period: 2023, primaryValue: 1e9, motCode: 0, partner2Code: 0, customsCode: 'C00' }]
    : [{ flowCode: 'X', cmdCode: '1801', partnerCode: 0, period: 2023, primaryValue: 1e9, motCode: 0, partner2Code: 0, customsCode: 'C00' }];
  return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ data: d }) }; } };
  c.setParam_('P_API_KEY', 'fake');
  // Each Date.now() call moves the clock 50 seconds, so a run stops after a few countries.
  let t = 0; const RealDate = Date; c.Date = class extends RealDate { static now() { t += 50000; return t; } };
};
const drain = (m, c) => { let runs = 1, guard = 0;
  while (m.triggers.length && guard++ < 200) {
    assert(m.triggers.length === 1, 'exactly one pending fetch trigger, got ' + m.triggers.length);
    c.continueComtradeFetch(); runs++; }
  return runs; };
{ const m = fresh(), c = m.ctx; c.quickStart(); fakeApi(c, { fail: rep => rep === 24 });
  step('Comtrade fetch in background chunks, one failing country', () => c.fetchComtradeData());
  const runs = drain(m, c);
  const st = String(c.getParam_('P_STATUS'));
  assert(runs > 3, 'fetch used several chunks: ' + runs);
  assert(/^UN Comtrade \(fetched/.test(st) && /AGO \(error/.test(st), 'finished with Angola recorded as error: ' + st);
  assert(c.PropertiesService.getDocumentProperties().getProperty(c.APP.fetchProp) === null, 'cursor cleared');
  assert(c.euBenchmarkCount_() === 27 && /World Bank/.test(c.getParam_('P_WB_STATUS')), 'World Bank incl. EU loaded');
  assert(c.econCount_() > 2000 && /World Bank WDI \+ IMF WEO/.test(c.getParam_('P_ECON_STATUS')), 'economic indicators loaded with the Comtrade refresh: ' + c.getParam_('P_ECON_STATUS'));
  console.log('   chunks:', runs); }
{ const m = fresh(), c = m.ctx; c.quickStart(); fakeApi(c, { fail: () => true });
  step('Comtrade fetch stops after 3 failures in a row', () => c.fetchComtradeData());
  assert(/stopped at/.test(c.getParam_('P_STATUS')) && m.triggers.length === 0, 'stopped cleanly: ' + c.getParam_('P_STATUS')); }
{ const m = fresh(), c = m.ctx; c.quickStart(); fakeApi(c, {});
  c.fetchComtradeData();
  step('stopComtradeFetch', () => c.stopComtradeFetch());
  assert(m.triggers.length === 0 && /stopped by user/.test(c.getParam_('P_STATUS')), 'stop removes triggers'); }
{ const m = fresh(), c = m.ctx; c.quickStart(); fakeApi(c, {});
  c.setParam_('P_SOURCE', 'COMTRADE');
  step('autoRefresh with UN Comtrade source', () => { c.autoRefresh(); drain(m, c); });
  assert(/^UN Comtrade \(fetched/.test(c.getParam_('P_STATUS')), 'auto-refresh completed'); }
{ const m = fresh(), c = m.ctx; c.quickStart(); fakeApi(c, {});
  step('fetchEconomyData (2e)', () => c.fetchEconomyData());
  assert(c.econCount_() > 2000 && !/Not available/.test(c.getParam_('P_ECON_STATUS')), '2e loads World Bank + IMF: ' + c.getParam_('P_ECON_STATUS'));
  step('fetchWorldBankData (2d)', () => c.fetchWorldBankData());
  assert(c.euBenchmarkCount_() === 27 && /World Bank WDI/.test(c.getParam_('P_WB_STATUS')), '2d loads Africa and EU');
  const before = c.getParam_('P_WB_STATUS'); fakeApi(c, { wbError: true });
  step('fetchWorldBankData with an API error', () => c.fetchWorldBankData());
  assert(m.alerts.some(a => /World Bank: /.test(a)) && c.getParam_('P_WB_STATUS') === before, 'error reported, data kept'); }
{ const m = fresh(), c = m.ctx; c.quickStart();
  const all = m.sheets.flatMap(sh => sh.getCharts().map(ch => ({ sheet: sh.name, opts: ch.opts || {} })));
  const untitled = all.filter(x => !String(x.opts.title || '').trim() || !x.opts.titleTextStyle);
  console.log('   charts:', all.length, 'without a heading inside:', untitled.length);
  assert(all.length >= 25 && !untitled.length, 'every chart has its heading inside: ' + untitled.map(x => x.sheet).join(', ')); }
// Chart standards: finished titles, one-line source + credit subtitle, headroom, labels that fit, legend and axes.
const checkCharts = (m, c, credit) => {
  const year = String(c.getParam_('P_YEAR')), red = /^#(a50e0e|e06666|990000|ff0000|cc0000|ea4335)$/i;
  const charts = m.sheets.flatMap(sh => sh.getCharts().map(ch => ({ sheet: sh.name, ...ch })));
  const problems = [];
  charts.forEach(ch => {
    const o = ch.opts, t = String(o.title || ''), sub = String(o.subtitle || ''), where = `${ch.sheet}: "${t.slice(0, 50)}"`;
    const seriesCols = ch.ranges.reduce((n, r) => n + r.nc, 0) - 1;
    if (/country chosen|chosen above|placeholder/i.test(t)) problems.push(where + ' has template text');
    if (!/^Equipment steps|^Enablers, |^Germany market: /.test(t) && t.indexOf(year) < 0) problems.push(where + ' has no year');
    if (/^Germany market: /.test(t) && !/(figures \d{4}|EUR a year)/.test(t)) problems.push(where + ' has no figures year or unit');
    if (/^Enablers, /.test(t) && !/(data \d{4}|sample values|no data yet)/.test(t)) problems.push(where + ' has no data years');
    if (!new RegExp('^Source: [^|]+ \\| Chart by ' + credit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$').test(sub))
      problems.push(where + ' subtitle not "Source: … | Chart by ' + credit + '": ' + sub);
    if (sub.length > 70) problems.push(where + ` subtitle ${sub.length} characters`);
    (o.colors || []).forEach(col => { if (red.test(col)) problems.push(where + ' uses bright red ' + col); });
    if (o.isStacked) problems.push(where + ' is stacked');
    if (ch.type === 'BAR' || ch.type === 'COLUMN') {
      const value = o[ch.type === 'BAR' ? 'hAxis' : 'vAxis'] || {};
      if (!value.viewWindow || value.viewWindow.min !== 0) problems.push(where + ' value axis not from zero');
      if (!value.gridlines || !/^#fff(fff)?$/i.test(value.gridlines.color)) problems.push(where + ' gridlines visible');
      const labelled = Object.keys(o.series || {}).filter(k => o.series[k].dataLabel === 'value' &&
        o.series[k].dataLabelPlacement === 'outsideEnd' && /^#1F2933$/i.test(o.series[k].dataLabelTextStyle.color)).length;
      if (labelled !== seriesCols) problems.push(`${where} dark outside-end labels on ${labelled} of ${seriesCols} series`);
      const legendShown = o.legend && o.legend.position === 'top';
      if (seriesCols === 1 && legendShown) problems.push(where + ' one series with a legend');
      if (seriesCols > 1 && !legendShown) problems.push(where + ' several series but legend not at top');
      // Data actually in the chart (numbers written by code; live formula cells are checked in verify.js).
      const nums = [], cats = [];
      ch.ranges.forEach((r, k) => r.getValues().slice(1).forEach(row => row.forEach((v, j) => {
        if (k === 0 && j === 0) { if (v !== '' && typeof v === 'string' && v[0] !== '=') cats.push(v); }
        else if (typeof v === 'number') nums.push(v);
      })));
      const max = Math.max.apply(null, [0].concat(nums));
      if (max > 0 && !(value.viewWindow.max >= max * 1.2)) problems.push(`${where} axis max ${value.viewWindow.max} < 1.2 × ${max}`);
      const longest = Math.max.apply(null, [0].concat(cats.map(x => x.length)));
      if (longest > 26) problems.push(`${where} category label of ${longest} characters may be cut`);
      if (o.chartArea) problems.push(`${where} sets a fixed chartArea (left charts blank in Sheets)`);
      if (value.gridlines && value.gridlines.count === 0) problems.push(`${where} gridline count 0 (not accepted by every Sheets chart)`);
      if (ch.type === 'BAR' && seriesCols > 1 && cats.length > 13) problems.push(`${where} ${cats.length} categories with ${seriesCols} series`);
      if (ch.type === 'BAR' && o.height < 60 + cats.length * seriesCols * 12) problems.push(`${where} too short for ${cats.length} categories`);
    }
  });
  return { charts, problems };
};
{ const m = fresh(), c = m.ctx; c.quickStart();
  const { charts, problems } = checkCharts(m, c, 'Murdock Emisembe');
  console.log('   charts checked against the standards:', charts.length, 'problems:', problems.length);
  assert(charts.length === 52 && !problems.length, problems.join('\n'));
  // Picking a country redraws the live charts with its name; changing the credit updates every subtitle.
  const ss = c.SpreadsheetApp.getActive(), needs = m.sheets.find(x => x.name === 'Country_Needs'), T = c.top_('needs');
  needs.set(T, 2, 'Kenya'); needs.set(T + 1, 2, 'KEN');
  step('onEdit: country picked on Country_Needs', () => c.onEdit({ range: needs.getRange(T, 2), source: ss }));
  assert(needs.getCharts().length === 5 && needs.getCharts().slice(0, 3).every(ch => /Kenya/.test(ch.opts.title)), 'Country_Needs titles name Kenya');
  const cv = m.sheets.find(x => x.name === 'Country_View'), TC = c.top_('country');
  cv.set(TC, 2, 'Senegal');
  step('onEdit: country picked on Country_View', () => c.onEdit({ range: cv.getRange(TC, 2), source: ss }));
  assert(cv.getCharts().length === 6 && cv.getCharts().every(ch => /Senegal/.test(ch.opts.title)), 'Country_View titles name Senegal');
  const ev = m.sheets.find(x => x.name === 'Economy_View'), TE = c.top_('econView');
  ev.set(TE, 2, 'Kenya');
  step('onEdit: country picked on Economy_View', () => c.onEdit({ range: ev.getRange(TE, 2), source: ss }));
  assert(ev.getCharts().length === 6 && ev.getCharts().every(ch => /Kenya/.test(ch.opts.title)), 'Economy_View titles name Kenya');
  const mn = m.sheets.find(x => x.name === 'Minerals'), TM = c.top_('minerals');
  mn.set(TM, 2, 'Zambia'); mn.set(TM, 5, 'Gold');
  step('onEdit: country and mineral picked on Minerals', () => { c.onEdit({ range: mn.getRange(TM, 2), source: ss }); c.onEdit({ range: mn.getRange(TM, 5), source: ss }); });
  assert(mn.getCharts().length === 4 && mn.getCharts().slice(0, 3).every(ch => /Zambia/.test(ch.opts.title)) && /Gold/.test(mn.getCharts()[3].opts.title), 'Minerals titles name Zambia and Gold');
  { // No rent figures yet (World Bank 2e not run since the update): chart C is replaced by a clear message, the audit accepts it.
    const ec = m.sheets.find(x => x.name === 'Economy'), saved = [];
    for (let r = c.L.ecFirst; r <= ec.getLastRow(); r++) if (/^rents_/.test(String(ec.get(r, 4)))) { saved.push([r, ec.get(r, 4)]); ec.set(r, 4, 'x_' + ec.get(r, 4)); }
    step('Minerals without rent data', () => c.insertMineralCharts_());
    const msg = String(mn.get(c.minLayout_().K + 26, 1));
    assert(mn.getCharts().length === 3 && /waiting for data/.test(msg) && /2e/.test(msg), 'chart C replaced by a waiting message without rents');
    saved.forEach(([r, k]) => ec.set(r, 4, k));
    step('Minerals with rent data again', () => c.insertMineralCharts_());
    assert(mn.getCharts().length === 4 && mn.get(c.minLayout_().K + 26, 1) === '', 'chart C back and message cleared once rents exist');
  }
  const cf = m.sheets.find(x => x.name === 'Capital_Flows'), TCF = c.top_('capital');
  cf.set(TCF, 2, 'Ghana');
  step('onEdit: country picked on Capital_Flows', () => c.onEdit({ range: cf.getRange(TCF, 2), source: ss }));
  assert(cf.getCharts().length === 5 && [0, 1, 3].every(i => /Ghana/.test(cf.getCharts()[i].opts.title)), 'Capital_Flows titles name Ghana');
  { // No capital-flow figures yet (2e not run since the update): no empty charts, a clear message instead; the audit accepts it.
    const ec = m.sheets.find(x => x.name === 'Economy'), keep = [];
    for (let r = c.L.ecFirst; r <= ec.getLastRow(); r++) if (/(_usd|debt_service)$/.test(String(ec.get(r, 4)))) { keep.push([r, ec.get(r, 4)]); ec.set(r, 4, 'x_' + ec.get(r, 4)); }
    step('Capital_Flows without capital data', () => c.insertCapitalCharts_());
    const msg = String(cf.get(c.capLayout_().K + 3, 1));
    assert(cf.getCharts().length === 0 && /waiting for data/.test(msg) && /2e/.test(msg), 'Capital_Flows charts replaced by a waiting message');
    keep.forEach(([r, k]) => ec.set(r, 4, k));
    step('Capital_Flows with capital data again', () => c.insertCapitalCharts_());
    assert(cf.getCharts().length === 5 && cf.get(c.capLayout_().K + 3, 1) === '', 'Capital_Flows charts back, message cleared');
  }
  { // Germany_Market: a new area and business type redraw the titles; Update keeps the typed figures.
    const gm = m.sheets.find(x => x.name === 'Germany_Market'), G = c.gerLayout_();
    gm.set(G.I + 1, 2, 'Mainz'); gm.set(G.I + 4, 2, 'Coffee shop'); gm.set(G.N + 8, 2, 0.1);
    step('onEdit: area typed on Germany_Market', () => c.onEdit({ range: gm.getRange(G.I + 1, 2), source: ss }));
    assert(gm.getCharts().length === 5 && gm.getCharts().slice(0, 3).every(ch => /Mainz/.test(ch.opts.title)) && /Coffee shop/.test(gm.getCharts()[1].opts.title),
      'Germany_Market titles name Mainz and Coffee shop');
    step('Update workbook keeps the Germany_Market figures', () => { c.upgradeWorkbook(); });
    const g2 = m.sheets.find(x => x.name === 'Germany_Market');
    assert(g2.get(G.I + 1, 2) === 'Mainz' && g2.get(G.I + 4, 2) === 'Coffee shop' && g2.get(G.N + 8, 2) === 0.1 && /Mainz/.test(g2.getCharts()[0].opts.title),
      'Germany_Market figures and titles kept after Update: ' + g2.get(G.I + 1, 2) + ' / ' + c.getParam_('P_BUILD'));
  }
  const vlc = m.sheets.find(x => x.name === 'Value_Lost_Charts'), VC = c.vlcLayout_().country;
  vlc.set(VC + 1, 2, 'Ghana');
  step('onEdit: country picked on Value_Lost_Charts', () => c.onEdit({ range: vlc.getRange(VC + 1, 2), source: ss }));
  assert(vlc.getCharts().length === 7 && vlc.getCharts().filter(ch => /Ghana/.test(ch.opts.title)).length === 2, 'VLC live titles name Ghana');
  const mk = m.sheets.find(x => x.name === 'Market_Opportunity'), MP = c.top_('market') + 4;
  mk.set(MP, 2, 'Egypt');
  step('onEdit: country picked on Market_Opportunity', () => c.onEdit({ range: mk.getRange(MP, 2), source: ss }));
  assert(mk.getCharts().length === 3 && mk.getCharts().filter(ch => /Egypt/.test(ch.opts.title)).length === 1, 'Market live title names Egypt');
  c.setParam_('P_CREDIT', 'Someone Else');
  step('onEdit: chart credit changed on Settings', () => c.onEdit({ range: ss.getRangeByName('P_CREDIT'), source: ss }));
  assert(m.sheets.every(x => x.getCharts().every(ch => / \| Chart by Someone Else$/.test(ch.opts.subtitle))), 'credit edit updates every subtitle');
  step('menu: redraw charts', () => c.redrawCharts());
  c.SpreadsheetApp.getUi().nextPrompt = 'EFIC Consultancy';
  step('menu: change the chart credit name', () => c.changeChartCredit());
  assert(c.getParam_('P_CREDIT') === 'EFIC Consultancy', 'credit set from the menu');
  const after = checkCharts(m, c, 'EFIC Consultancy');
  assert(after.charts.length === 52 && !after.problems.length, after.problems.join('\n')); }

// Staged Update: data stays in place and identical, edits and settings are kept, layout shifts are handled.
const vmK = (c, n) => require('vm').runInContext(n, c);
const dump = (sh) => JSON.stringify([...sh.cells.entries()].filter(([k]) => +k.split(',')[0] > 0).sort());
const dataOf = (m, name, first) => { const sh = m.sheets.find(x => x.name === name); const rows = [];
  const last = sh.getLastRow(); for (let r = first; r <= last; r++) { const row = []; for (let col = 1; col <= 22; col++) row.push(sh.get(r, col)); rows.push(row.join('|')); }
  return rows; };
{ const m = fresh(), c = m.ctx; c.quickStart();
  const L = c.L;
  const before = { raw: dataOf(m, 'Raw_Trade', L.rawFirst), hs4: dataOf(m, 'Raw_HS4', L.hs4First), en: dataOf(m, 'Enablers', L.enFirst) };
  // user edits
  const st = m.sheets.find(x => x.name === 'Settings'); st.set(L.settingsWeight, 2, 33);
  c.setParam_('P_MIN_GAP', 250000);
  const sup = m.sheets.find(x => x.name === 'Suppliers'); sup.set(L.supFirst, 1, 'My own supplier');
  const ct = m.sheets.find(x => x.name === 'Countries'); ct.set(L.ctryFirst, 6, 'MY-REC');
  // an older layout: Raw_Trade data two rows lower, Raw_HS4 one row higher
  m.sheets.find(x => x.name === 'Raw_Trade').insertRowsBefore(1, 2);
  m.sheets.find(x => x.name === 'Raw_HS4').deleteRows(1, 1);
  step('Update keeps data in place (staged)', () => c.upgradeWorkbook());
  assert.deepStrictEqual(dataOf(m, 'Raw_Trade', L.rawFirst), before.raw, 'Raw_Trade identical and at the right row');
  assert.deepStrictEqual(dataOf(m, 'Raw_HS4', L.hs4First), before.hs4, 'Raw_HS4 identical and at the right row');
  assert.deepStrictEqual(dataOf(m, 'Enablers', L.enFirst), before.en, 'Enablers (incl. EU) identical');
  assert(st.get(L.settingsWeight, 2) === 33 && c.getParam_('P_MIN_GAP') === 250000, 'weights and parameters kept');
  assert(sup.get(L.supFirst, 1) === 'My own supplier' && ct.get(L.ctryFirst, 6) === 'MY-REC', 'edits kept');
  assert(/^Done \(update/.test(c.getParam_('P_BUILD')), 'status Done: ' + c.getParam_('P_BUILD'));
  assert(!m.sheets.find(x => x.name === '_Update_Backup') && m.triggers.length === 0, 'backup removed, no triggers left');
  assert(m.sheets.find(x => x.name === 'Raw_Trade').get(L.rawHead, 1) === 'Year', 'Raw_Trade header in place');
  assert(c.PropertiesService.getDocumentProperties().getProperty(c.APP.buildProp) === null, 'build state cleared'); }
{ const m = fresh(), c = m.ctx; c.quickStart();
  const before = dataOf(m, 'Raw_Trade', c.L.rawFirst);
  let t = 0; const RealDate = Date; c.Date = class extends RealDate { static now() { t += 40000; return t; } };
  step('Update spread over several background runs', () => {
    c.upgradeWorkbook();
    let runs = 1;
    while (m.triggers.length) { assert(m.triggers.length === 1, 'one pending trigger'); c.continueBuild(); runs++; }
    console.log('   runs:', runs);
    assert(runs > 3, 'used several runs');
  });
  assert.deepStrictEqual(dataOf(m, 'Raw_Trade', c.L.rawFirst), before, 'data kept across runs');
  assert(/^Done/.test(c.getParam_('P_BUILD')), 'finished'); }
{ const m = fresh(), c = m.ctx; c.quickStart();
  const props = c.PropertiesService.getDocumentProperties();
  // Simulate a run that Google stopped half-way: state saved at step 6, only the safety-net trigger left.
  props.setProperty(c.APP.buildProp, JSON.stringify({ mode: 'update', step: 0, tries: 0, messages: [] }));
  c.backupSettings_(c.SpreadsheetApp.getActive());
  props.setProperty(c.APP.buildProp, JSON.stringify({ mode: 'update', step: 6, tries: 1, messages: [] }));
  step('Safety net resumes an interrupted update', () => c.continueBuild());
  assert(/^Done/.test(c.getParam_('P_BUILD')) && m.triggers.length === 0, 'resumed and finished'); }
{ const m = fresh(), c = m.ctx; c.quickStart();
  const orig = c.buildCharts_; c.buildCharts_ = () => { throw new Error('test failure'); };
  step('A failing step stops cleanly', () => c.upgradeWorkbook());
  c.buildCharts_ = orig;
  assert(/Stopped at step .*test failure/.test(c.getParam_('P_BUILD')) && m.triggers.length === 0, 'stopped: ' + c.getParam_('P_BUILD'));
  step('Running Update again after a failure', () => c.upgradeWorkbook());
  assert(/^Done/.test(c.getParam_('P_BUILD')), 'recovered'); }
console.log('All workflows passed.');
