// Screenshots of the Market Data sheet for the setup guide and the pitch, made from the real Code.gs
// with the saved real data (tests/fixtures) and 7 example shops in the network.
//   node tests/make_screens.js <out folder> [path to chart.js node_modules]
// Charts are drawn with Chart.js from the same ranges and options that Code.gs gives Google Sheets,
// so the pictures are close to, but not exactly, what Google draws.
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || 'shots', NM = process.argv[3] || path.join(__dirname, 'node_modules');
fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require('playwright');
const m = require('./mock'), c = m.ctx, { fromMock } = require('./sheetsim');
const FIX = path.join(__dirname, 'fixtures'), Y = Number(fs.readFileSync(path.join(FIX, 'year.txt'), 'utf8'));
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ------------------------------------------------------------------ the workbook with real data
c.quickStart();
m.named.P_YEAR.setValue(Y);
m.named.P_CONTACT.setValue('[WhatsApp] · [E-Mail]');
const { keyOf } = require('./fixture_keys');
const resp = u => ({ getResponseCode: () => 200, getContentText: () => fs.readFileSync(path.join(FIX, keyOf(u) + '.json'), 'utf8'), getBlob: () => ({ setName: n => ({ name: n }) }) });
c.UrlFetchApp = { fetchAll: q => q.map(x => resp(x.url)), fetch: u => resp(u) };
c.getRealData();
// Example network: 7 shops (made up, as the Hub would send them)
const today = new Date().toISOString().slice(0, 10);
const shopsEx = [['AK-LTA', 'Frankfurt', 21500, 31.5], ['AK-DMA', 'Offenbach', 14800, 28.0], ['AK-NBO', 'Mainz', 9900, 34.2], ['AK-KMS', 'Wiesbaden', 17200, 29.4],
  ['AK-ACC', 'Köln', 25400, 26.8], ['AK-ABJ', 'Darmstadt', 11300, 33.1], ['AK-KIN', 'Hanau', 8700, 30.6]];
const cats = [['Flour and grains', 0.30, 0.27], ['Oils and sauces', 0.14, 0.31], ['Frozen fish and meat', 0.22, 0.24], ['Hair and beauty', 0.18, 0.42], ['Drinks', 0.09, 0.29], ['Spices', 0.07, 0.45]];
const hub = { Shops: [], Daily: [], 'Stock now': [], 'Zones now': [] };
shopsEx.forEach(([ref, city, sales, mpct], i) => {
  hub.Shops.push({ 'Shop reference': ref, 'Status': 'Active' });
  hub.Daily.push({ 'Date': today, 'Shop reference': ref, 'City': city, 'Products': 280 + 40 * i, 'Stock value': 16000 + 2300 * i, 'Sales 30 days': sales, 'Margin %': mpct,
    'Expiring': 3 + i % 4, 'Slow movers': 12 + 3 * i, 'To reorder': 5 + i % 3 });
  cats.forEach(([cat, share, mg], k) => { const v = Math.round(sales * share * (0.85 + 0.05 * ((i + k) % 5)));
    hub['Stock now'].push({ 'Shop reference': ref, 'Category': cat, 'Sales 30 days': v, 'Sell price': 4, 'Cost price': +(4 * (1 - mg - 0.02 * ((i + k) % 3))).toFixed(2), 'Sold 30 days': Math.round(v / 4) }); });
  [['Freezers', 3, 0.24], ['Food shelves', 9, 0.45], ['Hair and beauty', 4, 0.2], ['Drinks fridge', 2, 0.11]].forEach(([z, mtr, sh]) =>
    hub['Zones now'].push({ 'Shop reference': ref, 'Zone': z, 'Shelf metres': mtr, 'Sales 30 days': Math.round(sales * sh) }));
});
c.SpreadsheetApp.openById = () => ({ getSheetByName: n => !hub[n] ? null : {
  getLastRow: () => hub[n].length + 1,
  getDataRange: () => ({ getValues: () => { const h = Array.from(new Set([].concat(...hub[n].map(o => Object.keys(o))))); return [h].concat(hub[n].map(o => h.map(k => o[k] === undefined ? '' : o[k]))); } }),
} });
m.named.P_HUB.setValue('https://docs.google.com/spreadsheets/d/1ExampleHubSheetId0123456789abcdefghij/edit');
c.loadNetwork();
m.named.P_NET_STATUS.setValue(String(m.named.P_NET_STATUS.getValue()).replace(/^/, 'EXAMPLE shops on the screenshot · '));
m.named.PICK_SHOP.setValue('AK-DMA');
m.named.PICK_NAT.setValue('Nigeria'); m.named.PICK_PRODUCT.setValue('Gari and cassava flour'); m.named.PICK_HOME.setValue('Ghana');
const ss = c.SpreadsheetApp.getActive();
// Example money survey: the real form code, 40 made-up answers
c.ScriptApp.getOAuthToken = () => 'token';
c.DriveApp = { getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => ({ createFile: b => b }), getFileById: () => ({ moveTo: () => {} }) };
c.makeSurvey_();
{
  const S = require('vm').runInContext('SURVEY', c), L3 = a => c.label3_(a), rs = ss.getSheetByName('Survey_Responses');
  const plan = [['Nigeria', 0, 2, [0]], ['Nigeria', 0, 1, [0, 1]], ['Ghana · Ghana', 1, 2, [1]], ['Kenya · Kenia', 0, 1, [0, 3]], ['Cameroon · Kamerun · Cameroun', 2, 3, [2]],
    ['Nigeria', 1, 2, [1]], ['Eritrea · Eritrea · Érythrée', 0, 1, [4]], ['Ghana', 0, 1, [0]]];
  for (let i = 0; i < 40; i++) {
    const p = i % 13 === 12 ? [L3(S.none), null, null, []] : plan[i % plan.length];
    [new Date(2026, 11, 1 + i % 20), p[0], p[1] === null ? '' : L3(S.often[p[1]].slice(2)), p[2] === null ? '' : L3(S.amount[p[2]].slice(2)), p[3].map(h => L3(S.how[h].slice(1))).join(', ')]
      .forEach((v, j) => rs.set(i + 2, j + 1, v));
  }
}
c.computeAll();
{ const st = ss.getSheetByName('Money_Survey'), r = c.surveyLayout_().status; st.getRange(r, 1).setValue('EXAMPLE answers on the screenshot (made up) · ' + st.get(r, 1)); }
c.runFullAudit();
const sim = fromMock(m); sim.run();
if (sim.errors().length) console.log('formula errors:', sim.errors().slice(0, 3));

// ------------------------------------------------------------------ drawing a tab like Google Sheets
const sheet = n => m.sheets.find(s => s.name === n);
const val = (n, r, col) => { const v = sim.value(n, r, col); return v === null || v === undefined ? '' : v; };
function show(v, f) {
  if (v === '' || v === null) return '';
  if (typeof v === 'boolean') return v ? '☑' : '☐';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v !== 'number') return String(v);
  f = f || '';
  const sec = f.split(';'), a = Math.abs(v);
  // Sheets sections like [>=1000000]€#,##0.0,,"M";[>=1000]€#,##0,"k";€#,##0
  let use = sec.length > 1 && !/^\[>=/.test(sec[0]) ? (v > 0 ? sec[0] : v < 0 ? sec[1] : sec[2] || sec[0]) : sec[sec.length - 1], scale = 1;
  for (const s of sec) { const m = /^\[>=(\d+)\]/.exec(s); if (m && a >= Number(m[1])) { use = s; break; } }
  use = use.replace(/^\[[^\]]*\]/, '');
  const commas = (/0(,+)(?:"|$)/.exec(use) || [, ''])[1].length; scale = Math.pow(1000, commas);
  const dec = (/\.(0+)/.exec(use) || [, ''])[1].length, suffix = (/"([^"]*)"/.exec(use) || [, ''])[1];
  const n = x => x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: /#,|0,0/.test(use) });
  if (/%/.test(use)) return (/^\+/.test(use) ? '+' : /^-/.test(use) ? '−' : v < 0 ? '−' : '') + n(Math.abs(v) * 100) + '%';
  const pre = (/^([€$])/.exec(use) || [, ''])[1];
  if (/[#0]/.test(use)) return (v < 0 ? '−' : '') + pre + n(a / scale) + suffix;
  return Number.isInteger(v) ? String(v) : String(+v.toFixed(4));
}
const W = (n, from, to) => n.slice(from - 1, to).reduce((a, x) => a + x, 0);
function tabHtml(name, o) {
  const sh = sheet(name), st = sh.styles || new Map(), nc = o.cols, widths = Array.from({ length: nc }, (_, i) => (o.widths && o.widths[i]) || (sh.widths && sh.widths[i + 1]) || 100), r1 = o.from || 1, r2 = o.to;
  const H = [], cells = [], bgs = [];
  for (let r = r1; r <= r2; r++) {
    let h = Math.max(21, (sh.heights && sh.heights[r]) || 0);
    for (let col = 1; col <= nc; col++) {
      const s = st.get(r + ',' + col) || {}, t = show(val(name, r, col), s.fmt);
      if (t && s.wrap) h = Math.max(h, Math.ceil(t.length * ((s.size || 10) * (s.weight === 'bold' ? 0.74 : 0.68)) / (widths[col - 1] - 10)) * ((s.size || 10) * 1.85) + 6);
      if (s.size >= 14) h = Math.max(h, 30);
      if (s.size >= 18) h = Math.max(h, 36);
    }
    H.push(Math.round(h));
  }
  const top = i => H.slice(0, i).reduce((a, x) => a + x, 0), total = W(widths, 1, nc);
  for (let r = r1; r <= r2; r++) for (let col = 1; col <= nc; col++) {
    const s = st.get(r + ',' + col) || {}, v = val(name, r, col), t = show(v, s.fmt), y = top(r - r1), x = W(widths, 1, col - 1);
    if (s.bg && s.bg !== null) bgs.push(`<div class="bg" style="left:${x}px;top:${y}px;width:${widths[col - 1]}px;height:${H[r - r1]}px;background:${s.bg}"></div>`);
    if (!t) continue;
    let w = o.merged && col === 1 ? total : widths[col - 1];
    if (/^\[image /.test(t)) { cells.push(`<div class="c" style="left:${x}px;top:${y}px;width:${w}px;height:${H[r - r1]}px;justify-content:center"><img src="${QR}" style="height:${H[r - r1] - 20}px"></div>`); continue; }
    if (!s.wrap && typeof v !== 'number') for (let k = col + 1; k <= nc && show(val(name, r, k)) === ''; k++) w += widths[k - 1];
    const num = typeof v === 'number', status = /^(OK|CHECK|INFO)$/.test(t) ? t : '';
    const html = /^[A-Z][A-Z ]+:\s/.test(t) ? t.replace(/^([A-Z][A-Z ]+:)(.*)$/, (_, a, b) => `<b style="font-size:9px;color:#0E4D3A">${esc(a)}</b>${esc(b)}`) : esc(t);
    const css = [`left:${x}px`, `top:${y}px`, `width:${w}px`, `height:${H[r - r1]}px`, `font-size:${s.size || 10}pt`, s.weight === 'bold' ? 'font-weight:bold' : '',
      s.italic === 'italic' ? 'font-style:italic' : '', s.color ? `color:${s.color}` : '', s.wrap ? 'white-space:normal;line-height:1.35' : '',
      `justify-content:${num || s.align === 'right' ? 'flex-end' : s.align === 'center' || status ? 'center' : 'flex-start'}`, s.align === 'center' ? 'text-align:center' : '',
      status ? `background:${{ OK: '#e6f4ea', CHECK: '#fce8e6', INFO: '#f1f3f4' }[status]};color:${{ OK: '#0d652d', CHECK: '#a50e0e', INFO: '#555' }[status]};font-weight:bold;width:${widths[col - 1]}px` : ''].filter(Boolean).join(';');
    cells.push(`<div class="c" style="${css}">${html}</div>`);
  }
  const charts = sh.getCharts().filter(ch => ch.pos.r >= r1 && ch.pos.r <= r2 && ch.pos.c <= nc).map((ch, i) => {
    const sp = chartSpec(ch);
    return `<div class="ch" style="left:${W(widths, 1, ch.pos.c - 1) + 6}px;top:${top(ch.pos.r - r1) + 6}px;width:${ch.opts.width}px;height:${ch.opts.height}px"><canvas id="c${i}"></canvas></div>
      <script>draw('c${i}', ${JSON.stringify(sp)});</script>`;
  }).join('');
  const height = top(r2 - r1 + 1);
  const grid = Array.from({ length: r2 - r1 + 1 }, (_, i) => `<tr style="height:${H[i]}px"><th>${r1 + i}</th>${widths.map(() => '<td></td>').join('')}</tr>`).join('');
  const L = i => String.fromCharCode(65 + i);
  const tabs = m.sheets.map(s => s.name).filter(t => !/^(Raw_|Net_)/.test(t))
    .map(t => `<span class="tab${t === name ? ' on' : ''}">${esc(t)}</span>`).join('');
  const menus = ['File', 'Edit', 'View', 'Insert', 'Format', 'Data', 'Tools', 'Extensions', 'Help'].map(x => `<span>${x}</span>`).join('') + `<span class="ak${o.menu ? ' open' : ''}">AfroKauf Data</span>`;
  const dd = o.menu ? `<div class="dd">${o.menu.map(x => x === '-' ? '<hr>' : `<div>${esc(x)}</div>`).join('')}</div>` : '';
  return `<!doctype html><html><head><meta charset="utf-8">
  <script src="file://${NM}/chart.js/dist/chart.umd.js"></script><script src="file://${NM}/chartjs-plugin-datalabels/dist/chartjs-plugin-datalabels.min.js"></script>
  <style>
  body{margin:0;font:13px Arial,Helvetica,sans-serif;background:#f9fbfd;color:#202124;overflow:hidden}
  .top{height:46px;display:flex;align-items:center;gap:10px;padding:0 14px}.logo{width:26px;height:34px;border-radius:3px;background:#0f9d58;position:relative}
  .logo:after{content:"";position:absolute;inset:10px 6px;border:2px solid #fff;border-radius:1px}.doc{font-size:18px}
  .menus{display:flex;gap:2px;padding:0 54px;height:26px;align-items:center;position:relative}.menus span{padding:3px 7px;border-radius:4px}
  .menus .ak{font-weight:bold;color:#0E4D3A}.menus .ak.open{background:#e1e7ef}
  .dd{position:absolute;left:575px;top:26px;background:#fff;box-shadow:0 2px 8px #0004;border-radius:4px;padding:6px 0;z-index:9;min-width:360px}
  .dd div{padding:7px 18px}.dd hr{border:0;border-top:1px solid #ddd;margin:5px 0}
  .tool{height:38px;margin:4px 10px;background:#edf2fa;border-radius:20px}
  .fx{height:26px;border-top:1px solid #e0e0e0;border-bottom:1px solid #e0e0e0;background:#fff;display:flex;align-items:center;font-style:italic;color:#666;padding-left:14px}
  .wrap{position:absolute;top:144px;bottom:40px;left:0;right:0;overflow:hidden;background:#fff}
  table{border-collapse:collapse;table-layout:fixed;position:absolute;left:0;top:0}
  th,td{border:1px solid #e2e3e3;padding:0}th{background:#f8f9fa;color:#5f6368;font-weight:normal;font-size:11px;width:46px}
  thead th{height:20px}
  .layer{position:absolute;left:47px;top:21px}
  .bg{position:absolute}.c{position:absolute;display:flex;align-items:center;padding:0 4px;box-sizing:border-box;white-space:nowrap;overflow:hidden}
  .ch{position:absolute;background:#fff;box-shadow:0 0 0 1px #dadce0}
  .tabs{position:absolute;bottom:0;left:0;right:0;height:40px;background:#f1f3f4;display:flex;align-items:center;gap:2px;padding-left:56px;overflow:hidden}
  .tab{padding:9px 12px;color:#444;white-space:nowrap}.tab.on{background:#e1efe8;color:#0E4D3A;font-weight:bold;border-radius:4px}
  </style><script>
  Chart.register(ChartDataLabels);
  function fmt(v, pct){ if(v===null||v===undefined||isNaN(v)) return ''; if(pct) return (Math.round(v*1000)/10)+'%';
    const a=Math.abs(v); return a>=1e9?(v/1e9).toFixed(1)+'B':a>=1e6?(v/1e6).toFixed(1)+'M':a>=1e4?Math.round(v/1e3)+'K':a>=100?Math.round(v).toLocaleString('en-US'):String(+v.toFixed(2)); }
  function draw(id, s){
    const ds=s.series.map((d,i)=>({label:d.label,data:d.data,backgroundColor:s.colors[i%s.colors.length],borderColor:s.colors[i%s.colors.length],
      borderWidth:s.type==='LINE'?2:0,pointRadius:0,tension:0, barPercentage:0.75, categoryPercentage:s.series.length>1?0.8:0.65}));
    const bar=s.type==='BAR', line=s.type==='LINE';
    new Chart(document.getElementById(id),{type:line?'line':'bar',data:{labels:s.labels,datasets:ds},options:{indexAxis:bar?'y':'x',animation:false,responsive:true,maintainAspectRatio:false,
      layout:{padding:{left:6,right:bar?40:10,top:4,bottom:4}},
      plugins:{title:{display:true,text:s.title,align:'start',color:'#0E4D3A',font:{size:14,weight:'bold',family:'Arial'}},
        subtitle:{display:true,text:s.subtitle,align:'start',color:'#5f6b7a',font:{size:10,family:'Arial'},padding:{bottom:8}},
        legend:{display:s.legend,position:'top',labels:{boxWidth:12,font:{size:11},color:'#3E4C5E'}},
        datalabels:line?{display:false}:{anchor:'end',align:'end',clamp:true,color:'#1F2933',font:{size:9},formatter:v=>fmt(v,s.pct)}},
      scales:{[bar?'x':'y']:{min:s.min,max:s.max,grid:{color:line?'#EEF1F4':'#ffffff'},ticks:{color:'#8A97A6',font:{size:9},maxTicksLimit:5,callback:v=>fmt(v,s.pct)}},
        [bar?'y':'x']:{grid:{display:false},ticks:{color:'#3E4C5E',font:{size:10},autoSkip:line,maxRotation:line?45:50}}}}});
  }
  </script></head><body>
  <div class="top"><div class="logo"></div><div class="doc">AfroKauf Market Data</div></div>
  <div class="menus">${menus}${dd}</div><div class="tool"></div><div class="fx">fx</div>
  <div class="wrap"><table style="width:${47 + total}px"><colgroup><col style="width:46px">${widths.map(w => `<col style="width:${w}px">`).join('')}</colgroup>
  <thead><tr><th></th>${widths.map((_, j) => `<th>${L(j)}</th>`).join('')}</tr></thead>${grid}</table>
  <div class="layer" style="width:${total}px;height:${height}px">${bgs.join('')}${cells.join('')}${charts}</div></div>
  <div class="tabs">${tabs}</div>${o.bare ? `<style>.top,.menus,.tool,.fx,.tabs,table{display:none}.wrap{top:0;bottom:0}body{background:#fff}.layer{left:0;top:0}</style>` : ''}</body></html>`;
}
function chartSpec(ch) {
  const o = ch.opts, name = ch.ranges[0].sh.name, read = (rg, j) => Array.from({ length: rg.nr - 1 }, (_, i) => val(name, rg.r + 1 + i, rg.c + j));
  const labels = read(ch.ranges[0], 0).map(String), series = [];
  ch.ranges.slice(1).forEach(rg => { for (let j = 0; j < rg.nc; j++) series.push({ label: String(val(name, rg.r, rg.c + j)), data: read(rg, j).map(v => v === '' ? null : v) }); });
  const keep = labels.map((l, i) => l !== '' || series.some(s => s.data[i] !== null));
  const ax = ch.type === 'BAR' ? o.hAxis : o.vAxis, vw = (ax && ax.viewWindow) || {};
  return { type: ch.type, title: o.title, subtitle: o.subtitle, colors: o.colors, legend: !!(o.legend && o.legend.position !== 'none'),
    pct: ax && ax.format === 'percent', min: vw.min, max: vw.max, labels: labels.filter((_, i) => keep[i]), series: series.map(s => Object.assign(s, { data: s.data.filter((_, i) => keep[i]) })) };
}

// ------------------------------------------------------------------ the pictures
const menu = fs.readFileSync(path.join(__dirname, '../Code.gs'), 'utf8').split('function checkVersion_')[0];
const menuItems = []; menu.replace(/addItem\('([^']+)'|addSeparator\(\)/g, (_, t) => { menuItems.push(t || '-'); });
const T = k => c.top_(k);
const SHOTS = [
  ['md-menu', 'Guide', { cols: 4, to: 30, menu: menuItems }, 1440, 780],
  ['md-settings', 'Settings', { cols: 3, to: 30 }, 1440, 780],
  ['md-dashboard', 'Dashboard', { cols: 8, to: 62 }, 1680, 1560],
  ['md-dashboard-top', 'Dashboard', { cols: 5, to: 19 }, 1440, 640],
  ['md-communities', 'Communities', { cols: 16, to: c.commLayout_().natHead + 14 }, 1900, 1150],
  ['md-imports', 'Imports', { cols: 16, to: c.importsLayout_().supHead + 12 }, 1900, 1150],
  ['md-food', 'Food_Prices', { cols: 14, to: T('food') + 36 }, 1900, 1050],
  ['md-home', 'Home_Countries', { cols: 16, to: T('home') + 30 }, 1900, 1050],
  ['md-network', 'Network', { cols: 18, to: T('network') + 44 }, 1900, 1150],
  ['md-report', 'Monthly_Report', { cols: 2, to: T('report') + 40 }, 900, 1300],
  ['md-report-de', null],
  ['md-home-money', 'Home_Countries', { cols: 16, from: c.homeLayout_().mT - 1, to: c.homeLayout_().mHead + 57 }, 1900, 1450],
  ['md-survey', 'Money_Survey', { cols: 11, to: T('survey') + 46 }, 1700, 1150],
  ['md-poster', 'Survey_Poster', { cols: 3, from: T('poster'), to: T('poster') + 10, bare: true, merged: true }, 780, 1100, true],
  ['md-market', 'Market_Size', { cols: 17, to: c.marketLayout_().city + 26 }, 2050, 1500],
  ['md-market-nat', 'Market_Size', { cols: 17, from: c.marketLayout_().natT - 1, to: c.marketLayout_().nat + 22 }, 2050, 760],
  ['md-reach', 'Household_Reach', { cols: 14, to: c.reachLayout_().cFirst + 6 }, 2000, 1250],
  ['md-hair', 'Market_Size', { cols: 17, from: c.marketLayout_().hairT - 1, to: c.marketLayout_().hNat + 12 }, 2050, 1700],
  ['md-city', 'City_Potential', { cols: 15, to: c.cityLayout_().chartT + 22 }, 2400, 1700],
  ['md-costs', 'Business_Costs', { cols: 13, to: c.costsLayout_().net + 3 }, 1900, 1500],
  ['md-newcomers', 'Communities', { cols: 14, from: c.commLayout_().newHead - 2, to: c.commLayout_().newHead + 2 * 21 }, 1900, 1100],
  ['md-health', 'Health_Check', { cols: 4, to: c.auditRow_() + 1 }, 1440, 900],
  ['md-sources', 'Data_Sources', { cols: 6, to: 24 }, 1440, 780],
];
const arguments_full = f => f === 'md-poster';
let QR = '';
(async () => {
  QR = await require(path.join(NM, 'qrcode')).toDataURL(String(m.named.P_SURVEY_LINK.getValue()), { margin: 2, width: 600, color: { dark: '#0E4D3A' } });
  const b = await chromium.launch();
  for (const [file, tab, o, w, h] of SHOTS) {
    if (file === 'md-report-de') {
      // the report alone (no sheet frame) in the three languages, for the pitch slide
      for (const [lang, sfx] of [['English', 'en'], ['Deutsch', 'de'], ['Français', 'fr']]) {
        m.named.P_LANG.setValue(lang); c.computeAll();
        const s2 = fromMock(m); s2.run(); sim.value = s2.value.bind(s2);
        const R0 = T('report'), last = R0 + c.reportLines_(c.results_(), new Date()).length - 1;
        await shot(b, 'md-report-' + sfx + '-c', tabHtml('Monthly_Report', { cols: 1, from: R0, to: last, bare: true }), 800, 1500, true);
        if (sfx === 'de') await shot(b, 'md-report-de', tabHtml('Monthly_Report', { cols: 2, to: T('report') + 40 }), 900, 1300);
      }
      m.named.P_LANG.setValue('English'); c.computeAll(); continue;
    }
    await shot(b, file, tabHtml(tab, o), w || 1440, h || 780, arguments_full(file));
  }
  await b.close();
})();
async function shot(b, name, html, w, h, full) {
  const f = path.join(OUT, name + '.html'); fs.writeFileSync(f, html);
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5 });
  await p.goto('file://' + path.resolve(f)); await p.waitForTimeout(300);
  if (full) { const hh = await p.evaluate(() => document.querySelector('.layer').offsetHeight); await p.setViewportSize({ width: w, height: hh }); }
  await p.screenshot({ path: path.join(OUT, name + '.png') }); await p.close(); fs.unlinkSync(f);
  console.log('shot', name);
}
