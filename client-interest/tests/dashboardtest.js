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
const T = { weekly: 'New leads per week (last 16 weeks)', daily: 'New leads per day (last 30 days)', pipeline: 'Active leads by pipeline stage',
  status: 'All leads by status', services: 'Services leads asked about', sources: 'How leads found EFIC', countries: 'Leads by country (top 10)',
  comm: 'How leads want to be contacted', language: 'Language leads used on the form' };
const TITLES = Object.values(T);

function checkLayout(sim, label) {
  const ch = sim.sheet('Dashboard').charts;
  const by = chartsBy(sim);
  ok(ch.length === 9 && TITLES.every(t => by[t]), label + ': 9 charts, one of each');
  ok(!ch.some(c => c.type === 'PIE'), label + ': no pie charts left');
  ok(by[T.weekly].type === 'COLUMN' && by[T.daily].type === 'COLUMN' && ch.filter(c => c.type === 'BAR').length === 7, label + ': 2 column charts (time) and 7 bar charts');
  ok(ch.every(c => c.options.colors.length === 1) && new Set(ch.map(c => c.options.colors[0])).size === 8 && by[T.weekly].options.colors[0] === by[T.daily].options.colors[0],
    label + ': each chart has its own clear colour (weekly and daily leads share one, same measure)');
  ok(ch.every(c => c.options.legend && c.options.legend.position === 'none'), label + ': no legend (one series per chart)');
  ok(ch.filter(c => c !== by[T.daily]).every(c => c.options.series[0].dataLabel === 'value') && !by[T.daily].options.series[0].dataLabel, label + ': the number on every bar (not on the 30 daily bars: too many to read)');
  ok(ch.every(c => /^Source: EFIC Consultancy client leads, 24 Dec 2026$/.test(c.options.subtitle)), label + ': every chart says "Source: EFIC Consultancy client leads, 24 Dec 2026"');
  ok(ch.every(c => c.options.width === 600), label + ': every chart is 600px wide, so the same picture fits an email');
  ok(by[T.weekly].pos.row === 7 && by[T.daily].pos.row === 7, label + ': the two time trends (week, day) side by side at the top');
  ok(ch.every(c => { const ax = c.options[c.type === 'BAR' ? 'hAxis' : 'vAxis']; return ax && ax.viewWindow && ax.viewWindow.min === 0; }), label + ': every value axis starts at 0');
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
  ok(/^EFIC Consultancy  \|  Client Leads Dashboard  \|  updated 24 Dec 2026, 17:30$/.test(v('A1')), 'title says whose it is and when it was updated: ' + v('A1'));
  ok(/^Source: EFIC Consultancy client leads/.test(v('A6')), 'a source line under the numbers');
  const src = sim.sheet('_DashboardData').getRange(2, 4, 15, 2).getValues().filter(r => r[0] !== '');
  ok(src[0][0] === 'LinkedIn' && src.some(r => r[0] === 'Referral'), 'lead sources read nicely: LinkedIn, Referral (not "linkedin")');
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
  ok(JSON.stringify(by[T.services].options.hAxis.ticks) === '[0,1,2,3,4,5,6]', 'whole-number ticks on the services chart (0..6)');
  ok(JSON.stringify(by[T.status].options.hAxis.ticks) === '[0,1,2,3]', 'and on status (at least 0-3)');
  ok(JSON.stringify(sim.ctx.dashAxis(1).ticks) === '[0,1,2,3]' && sim.ctx.dashAxis(1).format === '0', 'with 1 lead a day, the axis is 0, 1, 2, 3 (Google ignores 0-1 and shows 0.25 steps)');
  ok(JSON.stringify(sim.ctx.dashAxis(37).ticks) === '[0,4,8,12,16,20,24,28,32,36,40]', 'with many leads, the axis counts in clear steps (0, 4, 8 ... 40)');
  sim.run('refreshDashboard');
  ok(d.charts.length === 9, 'refreshing never adds charts');
  sim.run('setupDashboard');
  ok(d.charts.length === 9, 'running set-up again never adds charts');
  // reports still work
  module.exports.conf = sim.mails.find(m => /Enquiry Received/.test(m.subject));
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
  // A chart you made yourself, and an old chart that was there twice
  const own = sim.sheet('Dashboard').newChart().setChartType('LINE').setOption('title', 'My own chart').setPosition(90, 1, 0, 0).build();
  sim.sheet('Dashboard').insertChart(own);
  sim.sheet('Dashboard').insertChart(sim.sheet('Dashboard').newChart().setChartType('PIE').setOption('title', 'Lead Source').setPosition(90, 8, 0, 0).build());
  sim.run('setupDashboard');
  ok(sim.sheet('Dashboard').charts.some(c => c.options.title === 'My own chart'), 'upgraded: a chart you made yourself stays');
  sim.sheet('Dashboard').charts = sim.sheet('Dashboard').charts.filter(c => c.options.title !== 'My own chart');
  checkLayout(sim, 'upgraded');
  ok(/^Dashboard ready/.test(sim.alerts.slice(-1)[0]), 'upgraded: no error (your old pie charts are replaced, not changed: Google refuses to turn a pie into a bar)');
  sim.run('setupDashboard');
  checkLayout(sim, 'upgraded twice');
  ok(sim.sheet('Dashboard').getRange('A4').getValue() === 'Overdue Follow-Ups' && sim.sheet('Dashboard').getRange('A5').getValue() === 1, 'upgraded: second row of scorecards added and filled');
}

// 3. Only the Dashboard part and the phone layout of 3 emails changed
{
  const fs = require('fs');
  const a = fs.readFileSync(OLD[0], 'utf8'), b = fs.readFileSync(NEW[0], 'utf8');
  const cut = s => (s.slice(0, s.indexOf('function setupDashboard()')) + s.slice(s.indexOf('// ════════════════════════════════════════════════════════════\n//  MARKETING CAMPAIGN')))
    .replace(/<div style="padding:(32px 30px|28px 24px);">[\s\S]*?\$\{m\.followUp\}/, 'CONFIRMATION-NUMBER-BOX')
    .replace(/Report — [\s\S]*?<div style="padding:28px 30px;background:#FAFAFA;">/g, 'REPORT-NUMBERS')
    // Security: the "who may run what" block (see securitytest.js), then
    // Settings read once per run (speed): the settings helpers and the "read fresh" line
    .replace(/\/\/ ═+\n\/\/  WHO MAY RUN WHAT\n\/\/ ═+\n[\s\S]*?\n(?=\/\/ ═+\n\/\/  SETTINGS HELPER)/, '')
    .replace(/\/\/  SETTINGS HELPER\n\/\/ ═+\n[\s\S]*?\n(?=\/\/ ═+\n\/\/  )/, 'SETTINGS-HELPERS')
    .replace(/  SETTINGS_MEMO_\.data = null; \/\/ rows may be added below\n/, '')
    // Security: who may run what (see securitytest.js)
    .replace(/  crmGuard_\(\);\n/g, '')
    .replace(/  if \(!crmFromTrigger_\(e\)\) crmGuard_\(\);[^\n]*\n/g, '')
    .replace(/function (sendDailyReport|sendWeeklyReport)\(e\)/g, 'function $1()')
    .replace(/\b(sendEmailSafe|sendClientConfirmation|sendNewLeadAlert|sendToRecipients)_\(/g, '$1(')
    .replace(/  \/\/ Replace only the two report triggers[\s\S]*?\.forEach\(t => ScriptApp\.deleteTrigger\(t\)\);/, 'TRIGGERS')
    .replace(/  \/\/ Remove ALL existing project triggers first\n  ScriptApp\.getProjectTriggers\(\)\.forEach\(t => ScriptApp\.deleteTrigger\(t\)\);/, 'TRIGGERS');
  ok(cut(a) === cut(b), 'everything else in Code.gs is exactly your original (only the Dashboard, the reference-number box, the report number rows, reading Settings once per run, and who may run what changed)');
  ok(/const SETTINGS_MEMO_/.test(b) && /SETTINGS_MEMO_\.data = null; \/\/ read fresh after a change/.test(b), 'settings are kept in memory per run, and read fresh after a change');
}

console.log(R.join('\n'));
const f = R.filter(r => r.startsWith('FAIL'));
console.log('\n' + (R.length - f.length) + '/' + R.length + ' passed');

// 4. Preview picture: the Dashboard drawn from its real data blocks and chart settings
(async () => {
  const C = [];
  const sim = module.exports.fresh;
  const d = sim.sheet('Dashboard'), data = sim.sheet('_DashboardData');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cards = [[2, 3], [4, 5]].map(([lr, vr]) => [1, 4, 7, 10, 13, 16].map(c =>
    '<div class="card"><div class="l">' + esc(d.getRange(lr, c).getValue()) + '</div><div class="v">' + esc(d.getRange(vr, c).getValue()) + '</div></div>').join('')).join('');
  const chartHtml = d.charts.map(c => {
    const [r, col, nr] = c.ranges[0].getA1();
    const rows = data.getRange(r + 1, col, nr - 1, 2).getValues().filter(x => x[0] !== '');
    const max = Math.max(1, ...rows.map(x => +x[1] || 0)); const lbl = !(c.options.series && c.options.series[0] && c.options.series[0].dataLabel);
    const body = c.type === 'BAR'
      ? rows.map(x => '<div class="br"><span class="bl">' + esc(x[0]) + '</span><span class="bt"><i style="width:' + ((+x[1] || 0) / max * 100) + '%"></i></span><b>' + x[1] + '</b></div>').join('')
      : '<div class="cols">' + rows.map(x => '<div class="cc">' + (lbl ? '' : '<b class="cv">' + (x[1] || '') + '</b>') + '<i style="height:' + ((+x[1] || 0) / max * 88) + '%"></i><span>' + esc(x[0]).replace(/ '\d\d$/, '') + '</span></div>').join('') + '</div>';
    return '<div class="ch" style="--c:' + c.options.colors[0] + ';left:' + ((c.pos.col - 1) * 90) + 'px;top:' + ((c.pos.row - 1) * 21) + 'px;width:' + c.options.width + 'px;height:' + c.options.height + 'px"><h3>' + esc(c.options.title) + '</h3><div class="sub">' + esc(c.options.subtitle || '') + '</div>' + body + '</div>';
  }).join('');
  const html = '<html><head><style>body{margin:0;font:12px Arial;color:#14213D;background:#fff}.top{padding:6px 10px;font:bold 18px Arial}' +
    '.cards{display:grid;grid-template-columns:repeat(6,204px);row-gap:4px;padding:0 0 0 0}.card{padding:4px 6px;background:#F3F4F6;margin:0 6px 0 0}.l{font-size:10px;color:#4B5563;font-weight:bold}.v{font-size:26px;font-weight:bold;color:#111827}' +
    '.grid{position:relative;height:1900px}.ch{position:absolute;border:1px solid #DADCE0;box-sizing:border-box;padding:8px 12px;overflow:hidden}h3{margin:0;font-size:15px;color:#111827}.sub{font-size:11px;font-style:italic;color:#6B7280;margin:2px 0 12px}.cv{font-size:10px;color:#111827}' +
    '.br{display:flex;align-items:center;gap:6px;margin:0 0 6px}.bl{width:170px;font-size:11px;color:#4A5568;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bt{flex:1;height:16px}.bt i{display:block;height:100%;background:var(--c);border-radius:0 3px 3px 0}' +
    '.cols{display:flex;align-items:flex-end;gap:3px;height:200px;border-bottom:1px solid #ccc}.cc{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}.cc i{display:block;width:70%;background:var(--c);border-radius:3px 3px 0 0;min-height:1px}.cc span{font-size:8px;color:#4A5568;white-space:nowrap}' +
    '.src{font-size:9px;font-style:italic;color:#6B7280;padding:6px 4px}</style></head><body><div class="top">' + esc(d.getRange('A1').getValue()) + '</div><div class="cards">' + cards + '</div><div class="src">' + esc(d.getRange('A6').getValue()) + '</div><div class="grid" style="margin-top:' + (-5 * 21 + 5 * 21) + 'px">' + chartHtml + '</div></body></html>';
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1250, height: 1700 } });
  await p.setContent(html);
  await p.screenshot({ path: path.join(__dirname, '..', 'preview', 'dashboard-new.png') });
  // 5. The emails on a phone (375px wide)
  const mails = sim.mails;
  const conf = module.exports.conf;
  const daily = mails.find(m => /Daily/i.test(m.subject));
  const ph = await b.newPage({ viewport: { width: 375, height: 800 }, deviceScaleFactor: 2 });
  await ph.setContent('<body style="margin:0">' + conf.opts.htmlBody + '</body>');
  const refLines = await ph.evaluate(() => { const el = [...document.querySelectorAll('p')].find(e => /^EFIC-\d{8}-\d{6}$/.test(e.textContent.trim())); const lh = parseFloat(getComputedStyle(el).lineHeight); return Math.round(el.getBoundingClientRect().height / lh); });
  const wide = await ph.evaluate(() => document.documentElement.scrollWidth);
  C.push((refLines === 1 && wide <= 375 ? 'PASS ' : 'FAIL ') + 'confirmation email on a phone: reference number on one line, nothing wider than the screen (' + refLines + ' line, ' + wide + 'px)');
  await ph.screenshot({ path: path.join(__dirname, '..', 'preview', 'confirmation-email-phone.png'), fullPage: true });
  await ph.setContent('<body style="margin:0">' + daily.opts.htmlBody + '</body>');
  const nums = await ph.evaluate(() => [...document.querySelectorAll('td div:first-child')].slice(0, 3).map(e => e.getBoundingClientRect().top));
  const wide2 = await ph.evaluate(() => document.documentElement.scrollWidth);
  C.push((nums.length === 3 && Math.abs(nums[0] - nums[2]) < 2 && wide2 <= 375 ? 'PASS ' : 'FAIL ') + 'daily report on a phone: the 3 numbers side by side in one row, nothing wider than the screen (' + wide2 + 'px)');
  await ph.screenshot({ path: path.join(__dirname, '..', 'preview', 'daily-report-phone.png'), fullPage: true });
  await b.close();
  console.log(C.join('\n'));
  const all = R.concat(C), f2 = all.filter(r => r.startsWith('FAIL'));
  console.log('\n' + (all.length - f2.length) + '/' + all.length + ' passed (with the phone checks)');
  process.exit(f2.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
