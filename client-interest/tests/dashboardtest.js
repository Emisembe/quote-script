// Run: node client-interest/tests/dashboardtest.js
// Checks the improved Dashboard in apps-script/Code.gs: a fresh set-up, and the upgrade of a
// Dashboard that was built by your original Code.gs (pie charts). Then draws a preview picture.
const path = require('path');
const G = require('../../booking/tests/gas-sim');
const DIR = path.join(__dirname, '..', 'apps-script');
const NEW = [path.join(DIR, 'Code.gs'), path.join(DIR, 'WebsiteBridge.gs'), path.join(DIR, 'Outreach.gs')];
const OLD = [path.join(DIR, 'original', 'Code.gs'), path.join(DIR, 'WebsiteBridge.gs')];
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);
const NOW = '2026-12-24T17:30:00+01:00';

function addLeads(sim) {
  const add = (name, email, o) => {
    sim.advance(2000);
    const data = Object.assign({ fullName: name, email, phone: '+49 151 000', company: '', country: 'Kenya', region: 'Nairobi', city: 'Nairobi',
      services: ['Quality Management', 'Logistics'], needs: '', communication: 'email', followUpDate: '', source: 'linkedin', comments: '',
      language: 'EN', consent: true }, o || {});
    const r = sim.post({ action: 'submit', sid: 'sid' + Math.random().toString(36).slice(2, 12), data });
    return r.clientNumber;
  };
  const row = n => sim.sheet('Submissions').data.find(r => r && r[0] === n);
  const a = add('Jane Doe', 'jane@example.com', { followUpDate: '2026-12-20' });                       // overdue
  const b = add('Omar Ali', 'omar@example.com', { followUpDate: '2026-12-27', country: 'Germany', language: 'DE', communication: 'whatsapp' });
  const c = add('Eva Karaya', 'eva@example.com', { followUpDate: '2027-02-01', services: ['Logistics'], source: 'referral' });
  const d = add('Lost Lead', 'lost@example.com', { followUpDate: '2026-12-01' });
  const e = add('Past Client', 'past@example.com');
  row(c)[18] = 'In Progress'; row(d)[18] = 'Lost'; row(e)[18] = 'Done'; row(e)[17] = 'Post-Service & Retention';
  // one from last month
  sim.sheet('Submissions').appendRow(['EFIC-20261115-100000', new Date('2026-11-15T10:00:00+01:00'), 'Nov Lead', 'nov@example.com', '', '', 'Kenya', '', '', 'Logistics', '', 'phone', '', 'website', '', 'FR', 'Yes', 'Stage 2 \u2014 Qualification', 'Awaiting Client', '', '']);
  return { a, b, c, d, e };
}
const chartsBy = sim => { const m = {}; sim.sheet('Dashboard').charts.forEach(c => { m[c.options.title] = c; }); return m; };
const TITLES = ['Submissions Per Week (KW)', 'Pipeline Stage', 'Status Overview', 'Services of Interest', 'Lead Source', 'Top 10 Countries',
  'Preferred Communication', 'Leads Per Day \u2014 Last 30 Days', 'Form Language Used'];

function checkLayout(sim, label) {
  const ch = sim.sheet('Dashboard').charts;
  const by = chartsBy(sim);
  ok(ch.length === 9 && TITLES.every(t => by[t]), label + ': 9 charts, one of each');
  ok(!ch.some(c => c.type === 'PIE'), label + ': no pie charts left');
  ok(by['Submissions Per Week (KW)'].type === 'COLUMN' && by['Leads Per Day \u2014 Last 30 Days'].type === 'COLUMN' && ch.filter(c => c.type === 'BAR').length === 7, label + ': 2 column charts (time) and 7 bar charts');
  ok(ch.every(c => JSON.stringify(c.options.colors) === '["#14213D"]'), label + ': one brand colour (navy) on every chart');
  ok(ch.every(c => c.options.legend && c.options.legend.position === 'none' && c.options.series[0].dataLabel === 'value'), label + ': no legend, value at the end of each bar');
  ok(by['Submissions Per Week (KW)'].pos.row === 7 && by['Submissions Per Week (KW)'].options.width === 1230, label + ': weekly trend across the full width, at the top');
  // no two charts overlap (21px rows, 90px columns)
  const box = c => ({ x1: (c.pos.col - 1) * 90, x2: (c.pos.col - 1) * 90 + c.options.width, y1: (c.pos.row - 1) * 21, y2: (c.pos.row - 1) * 21 + c.options.height });
  let overlap = false;
  for (let i = 0; i < ch.length; i++) for (let j = i + 1; j < ch.length; j++) {
    const p = box(ch[i]), q = box(ch[j]);
    if (p.x1 < q.x2 && q.x1 < p.x2 && p.y1 < q.y2 && q.y1 < p.y2) overlap = true;
  }
  ok(!overlap, label + ': no chart covers another');
  ok(ch.every(c => (c.pos.row - 1) * 21 >= 5 * 21), label + ': charts start below the scorecards');
}

// 1. Fresh Dashboard
{
  const sim = G.create({ now: NOW, code: NEW, ui: true });
  sim.run('setupSpreadsheet');
  addLeads(sim);
  sim.run('setupDashboard');
  ok(/Dashboard ready/.test(sim.alerts.slice(-1)[0]), 'set-up runs and says "Dashboard ready"');
  checkLayout(sim, 'new');
  const d = sim.sheet('Dashboard');
  const v = (a) => d.getRange(a).getValue();
  ok(v('A2') === 'Total Leads (All-Time)' && v('A4') === 'Overdue Follow-Ups' && v('P4') === 'Won (Status Done)', 'two rows of scorecards');
  ok(v('A3') === 6 && v('M3') === 4 && v('P3') === '50%', 'first row unchanged: 6 leads, 4 active, 50% conversion');
  ok(v('A5') === 1, 'overdue follow-ups: 1 (Jane; the Lost lead is not counted)');
  ok(v('D5') === 1, 'follow-ups next 7 days: 1 (Omar)');
  ok(v('G5') === 2, 'waiting for first reply (Status New): Jane and Omar');
  ok(v('J5') === 5 && v('M5') === 1, 'leads this month 5, last month 1');
  ok(v('P5') === 1, 'won: 1');
  ok(/^CRM Dashboard  \|  updated 24 Dec 2026, 17:30$/.test(v('A1')), 'title says when it was updated: ' + v('A1'));
  const data = sim.sheet('_DashboardData');
  const block = (c) => data.getRange(2, c, 15, 2).getValues().filter(r => r[0] !== '');
  const stages = block(16);
  ok(stages[0][0] === 'Stage 1 \u2014 Lead In' && stages[0][1] === 3 && stages[1][0] === 'Stage 2 \u2014 Qualification' && stages[1][1] === 1, 'pipeline in your stage order: Stage 1 = 3, Stage 2 = 1, ...');
  ok(stages.some(r => r[1] === 0), 'empty stages show as 0, so the pipeline has no gaps');
  const st = block(25);
  ok(st.map(r => r[0]).join(',') === 'New,In Progress,Awaiting Client,On Hold,Lost,Done' && st[0][1] === 2, 'status in your order: New, In Progress, ... Done');
  const svc = block(1);
  ok(svc[0][0] === 'Logistics' && svc[0][1] === 6, 'services sorted, biggest first: Logistics 6');
  const by = chartsBy(sim);
  ok(JSON.stringify(by['Services of Interest'].options.hAxis.ticks) === '[0,1,2,3,4,5,6]', 'whole-number ticks on the services chart (0..6)');
  ok(JSON.stringify(by['Status Overview'].options.hAxis.ticks) === '[0,1,2]', 'and on status');
  sim.run('refreshDashboard');
  ok(d.charts.length === 9, 'refreshing never adds charts');
  sim.run('setupDashboard');
  ok(d.charts.length === 9, 'running set-up again never adds charts');
  // reports still work
  sim.mails.length = 0;
  sim.sheet('Recipients').appendRow(['boss@example.com', 'Boss', 'Yes', 'Yes', 'Yes', 'Yes']);
  sim.run('sendDailyReport'); sim.run('sendWeeklyReport');
  ok(sim.mails.filter(m => m.to === 'boss@example.com').length === 2, 'daily and weekly reports still send');
  module.exports.fresh = sim;
}

// 2. Upgrade: a Dashboard built by your current Code.gs (pies, small grid)
{
  const old = G.create({ now: NOW, code: OLD, ui: true });
  old.run('setupSpreadsheet');
  addLeads(old);
  old.run('setupDashboard');
  const oldCharts = old.sheet('Dashboard').charts;
  ok(oldCharts.filter(c => c.type === 'PIE').length === 5 && oldCharts.length === 9, 'your current Dashboard: 9 charts, 5 of them pies');
  const sim = G.create({ now: NOW, code: NEW, ui: true });
  sim.sheets.length = 0; old.sheets.forEach(s => sim.sheets.push(s));   // same Sheet, new code
  sim.run('refreshDashboard');
  ok(sim.sheet('Dashboard').getRange('A5').getValue() === '', 'before "Create / Update Dashboard", the new numbers stay off your Dashboard (no stray values)');
  sim.run('setupDashboard');
  checkLayout(sim, 'upgraded');
  const ids = new Set(sim.sheet('Dashboard').charts.map(c => c.__id));
  ok(oldCharts.every(c => ids.has(c.__id)), 'upgraded: your existing charts are changed in place, not deleted and re-made');
  ok(sim.sheet('Dashboard').getRange('A4').getValue() === 'Overdue Follow-Ups' && sim.sheet('Dashboard').getRange('A5').getValue() === 1, 'upgraded: second row of scorecards added and filled');
}

// 3. Only the Dashboard part of Code.gs changed
{
  const fs = require('fs');
  const a = fs.readFileSync(OLD[0], 'utf8'), b = fs.readFileSync(NEW[0], 'utf8');
  const cut = s => s.slice(0, s.indexOf('function setupDashboard()')) + s.slice(s.indexOf('// ════════════════════════════════════════════════════════════\n//  MARKETING CAMPAIGN'));
  ok(cut(a) === cut(b), 'everything outside the Dashboard section of Code.gs is exactly your original');
}

console.log(R.join('\n'));
const f = R.filter(r => r.startsWith('FAIL'));
console.log('\n' + (R.length - f.length) + '/' + R.length + ' passed');

// 4. Preview picture: the Dashboard drawn from its real data blocks and chart settings
(async () => {
  const sim = module.exports.fresh;
  const d = sim.sheet('Dashboard'), data = sim.sheet('_DashboardData');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cards = [[2, 3], [4, 5]].map(([lr, vr]) => [1, 4, 7, 10, 13, 16].map(c =>
    '<div class="card"><div class="l">' + esc(d.getRange(lr, c).getValue()) + '</div><div class="v">' + esc(d.getRange(vr, c).getValue()) + '</div></div>').join('')).join('');
  const chartHtml = d.charts.map(c => {
    const [r, col, nr] = c.ranges[0].getA1();
    const rows = data.getRange(r + 1, col, nr - 1, 2).getValues().filter(x => x[0] !== '');
    const max = Math.max(1, ...rows.map(x => +x[1] || 0));
    const body = c.type === 'BAR'
      ? rows.map(x => '<div class="br"><span class="bl">' + esc(x[0]) + '</span><span class="bt"><i style="width:' + ((+x[1] || 0) / max * 100) + '%"></i></span><b>' + x[1] + '</b></div>').join('')
      : '<div class="cols">' + rows.map(x => '<div class="cc"><i style="height:' + ((+x[1] || 0) / max * 100) + '%"></i><span>' + esc(x[0]).replace(/ '\d\d$/, '') + '</span></div>').join('') + '</div>';
    return '<div class="ch" style="left:' + ((c.pos.col - 1) * 90) + 'px;top:' + ((c.pos.row - 1) * 21) + 'px;width:' + c.options.width + 'px;height:' + c.options.height + 'px"><h3>' + esc(c.options.title) + '</h3>' + body + '</div>';
  }).join('');
  const html = '<html><head><style>body{margin:0;font:12px Arial;color:#14213D;background:#fff}.top{padding:6px 10px;font:bold 18px Arial}' +
    '.cards{display:grid;grid-template-columns:repeat(6,270px);row-gap:4px;padding:0 0 0 0}.card{padding:2px 4px}.l{font-size:10px;color:#777;font-weight:bold}.v{font-size:26px;font-weight:bold}' +
    '.grid{position:relative;height:1900px}.ch{position:absolute;border:1px solid #DADCE0;box-sizing:border-box;padding:8px 12px;overflow:hidden}h3{margin:0 0 10px;font-size:13px}' +
    '.br{display:flex;align-items:center;gap:6px;margin:0 0 6px}.bl{width:170px;font-size:11px;color:#4A5568;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bt{flex:1;height:16px}.bt i{display:block;height:100%;background:#14213D;border-radius:0 3px 3px 0}' +
    '.cols{display:flex;align-items:flex-end;gap:3px;height:200px;border-bottom:1px solid #ccc}.cc{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}.cc i{display:block;width:70%;background:#14213D;border-radius:3px 3px 0 0;min-height:1px}.cc span{font-size:8px;color:#4A5568;white-space:nowrap}' +
    '</style></head><body><div class="top">' + esc(d.getRange('A1').getValue()) + '</div><div class="cards">' + cards + '</div><div class="grid" style="margin-top:' + (-5 * 21 + 5 * 21) + 'px">' + chartHtml + '</div></body></html>';
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1250, height: 1700 } });
  await p.setContent(html);
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'dashboard-new.png') });
  await b.close();
  process.exit(f.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
