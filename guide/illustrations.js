/*
 * Pictures for the setup guide that are not phone screenshots:
 * the system diagram and spreadsheet-style views of the tabs, drawn from the
 * test data left by tests/e2e.js. They are illustrations, not screenshots of
 * Google's own screens.
 */
'use strict';
const path = require('path');

const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtCell = (v) => {
  if (Object.prototype.toString.call(v) === '[object Date]') return v.toISOString().slice(0, 10);
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
  return String(v);
};
const letters = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

function sheetHtml(title, headers, rows, activeTab, tabs, opts = {}) {
  const colW = opts.widths || headers.map(() => 130);
  const head = '<tr><th class="rn"></th>' + headers.map((h, i) => `<th style="width:${colW[i]}px">${letters(i + 1)}</th>`).join('') + '</tr>';
  const hdr = '<tr><td class="rn">1</td>' + headers.map((h) => `<td class="h">${esc(h)}</td>`).join('') + '</tr>';
  const body = rows.map((r, i) => '<tr><td class="rn">' + (i + 2) + '</td>' + r.map((c, j) =>
    `<td class="${typeof c === 'number' ? 'num' : ''}${opts.hl && opts.hl(i, j) ? ' hl' : ''}">${esc(fmtCell(c))}</td>`).join('') + '</tr>').join('');
  const pad = Array.from({ length: Math.max(0, (opts.minRows || 8) - rows.length) }, (_, i) =>
    '<tr><td class="rn">' + (rows.length + i + 2) + '</td>' + headers.map(() => '<td></td>').join('') + '</tr>').join('');
  return `<html><head><style>
    body{margin:0;font:13px Arial,sans-serif;background:#fff;color:#202124}
    .bar{background:#f1f3f4;border-bottom:1px solid #dadce0;padding:8px 14px;font-size:14px;display:flex;gap:18px;align-items:center}
    .bar b{font-size:16px;color:#188038} .bar span{color:#444} .bar .coop{background:#e6f4ea;border-radius:4px;padding:2px 8px;color:#137333;font-weight:bold}
    .note{position:absolute;right:12px;top:8px;font-size:11px;color:#888}
    table{border-collapse:collapse;table-layout:fixed} td,th{border:1px solid #e2e3e3;padding:4px 6px;height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    th{background:#f8f9fa;color:#5f6368;font-weight:normal;font-size:11px} .rn{background:#f8f9fa;color:#5f6368;width:34px;text-align:center;font-size:11px}
    td.h{background:#e8f1e4;color:#1b3d1a;font-weight:bold} td.num{text-align:right} td.hl{background:#fff3c4}
    .tabs{position:fixed;bottom:0;left:0;right:0;background:#f1f3f4;border-top:1px solid #dadce0;padding:0 8px;display:flex;font-size:12px}
    .tabs div{padding:7px 12px;color:#444} .tabs .on{background:#fff;color:#188038;font-weight:bold;border-bottom:3px solid #188038}
    .wrap{padding-bottom:40px}
  </style></head><body><div class="bar"><b>${esc(title)}</b><span>File</span><span>Edit</span><span>View</span><span>Insert</span><span>Format</span><span>Data</span><span>Extensions</span><span class="coop">Cooperative</span></div>
  <div class="note">Illustration made from test data</div>
  <div class="wrap"><table>${head}${hdr}${body}${pad}</table></div>
  <div class="tabs">${tabs.map((t) => `<div class="${t === activeTab ? 'on' : ''}">${esc(t)}</div>`).join('')}</div></body></html>`;
}

function menuHtml() {
  const items = [
    ['Set up / repair sheets'], ['-'],
    ['Members', ['Create IDs and PINs for new members', 'Email login PINs (not yet sent)', 'Reset PIN of selected member', 'Log out all phones of selected member']],
    ['Input requests'], ['Orders', ['Create IDs for new orders and buyers', 'Share selected order among farmers', 'Cancel open shares of selected order',
      'Mark selected order delivered (pay farmers)', 'Mark selected order paid by buyer', 'Make invoice PDF for selected order']],
    ['Money'], ['-'], ['Recalculate batch totals'], ['Rebuild dashboard'], ['-'], ['Demo data']
  ];
  const main = items.map((it) => it[0] === '-' ? '<div class="sep"></div>' :
    `<div class="it ${it[0] === 'Orders' ? 'on' : ''}">${esc(it[0])}${it[1] || ['Input requests', 'Money', 'Demo data'].includes(it[0]) ? '<span>&#9656;</span>' : ''}</div>`).join('');
  const sub = items.find((i) => i[0] === 'Orders')[1].map((s, i) => `<div class="it ${i === 1 ? 'on2' : ''}">${esc(s)}</div>`).join('');
  return `<html><head><style>body{margin:0;font:14px Arial,sans-serif;background:#fff}
  .bar{background:#f1f3f4;border-bottom:1px solid #dadce0;padding:8px 14px;display:flex;gap:18px}.bar span{color:#444}.bar .coop{background:#e6f4ea;border-radius:4px;padding:2px 8px;color:#137333;font-weight:bold}
  .m{position:absolute;top:38px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);border-radius:4px;padding:6px 0;width:260px}
  .it{padding:7px 16px;display:flex;justify-content:space-between}.it.on{background:#e8eaed}.it.on2{background:#e6f4ea;font-weight:bold}.sep{border-top:1px solid #e0e0e0;margin:5px 0}
  .note{position:absolute;right:12px;top:10px;font-size:11px;color:#888}</style></head><body>
  <div class="bar"><span>File</span><span>Edit</span><span>View</span><span>Insert</span><span>Format</span><span>Data</span><span>Extensions</span><span class="coop">Cooperative</span></div>
  <div class="note">Illustration of the menu the script adds</div>
  <div class="m" style="left:400px">${main}</div><div class="m" style="left:662px;top:160px;width:330px">${sub}</div></body></html>`;
}

function diagramHtml() {
  const box = (x, y, w, h, title, lines, color) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#fff" stroke="${color}" stroke-width="3"/>
    <text x="${x + w / 2}" y="${y + 34}" text-anchor="middle" font-size="20" font-weight="bold" fill="${color}">${esc(title)}</text>
    ${lines.map((l, i) => `<text x="${x + w / 2}" y="${y + 64 + i * 24}" text-anchor="middle" font-size="15" fill="#333">${esc(l)}</text>`).join('')}</g>`;
  const arrow = (x1, y1, x2, y2, label, dy = -10) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#555" stroke-width="2.5" marker-end="url(#a)" marker-start="url(#a)"/>
    <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + dy}" text-anchor="middle" font-size="14" fill="#555">${esc(label)}</text>`;
  return `<html><body style="margin:0;background:#fff;font-family:Arial,sans-serif"><svg width="1200" height="560" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#555"/></marker></defs>
  <text x="600" y="40" text-anchor="middle" font-size="26" font-weight="bold" fill="#1b5e20">How the cooperative system fits together</text>
  ${box(40, 110, 300, 190, 'Farmers’ Android phones', ['Member app (installed from', 'the browser, no Play Store)', 'Works offline, saves on phone', 'Sends when there is signal'], '#2e7d32')}
  ${box(450, 110, 300, 190, 'Google Apps Script', ['Web app (the API)', 'Checks ID + PIN / login token', 'Validates every record', 'Shares orders, pays farmers'], '#1565c0')}
  ${box(860, 110, 300, 190, 'Google Sheet', ['The database: Members,', 'Batches, Daily Records, Orders,', 'Allocations, Ledger ...', 'Live Dashboard tab'], '#188038')}
  ${box(40, 370, 300, 150, 'GitHub Pages (free)', ['Hosts the app files', 'index.html, app.js, config.js'], '#6a1b9a')}
  ${box(860, 370, 300, 150, 'Cooperative office', ['Uses the Sheet + "Cooperative"', 'menu: PINs, orders, deliveries,', 'payouts, invoices (PDF)'], '#b26a00')}
  ${box(450, 370, 300, 150, 'Buyers', ['Big orders the cooperative', 'fills from many farms; invoice', 'shows which farms supplied'], '#455a64')}
  ${arrow(345, 205, 445, 205, 'sync')}
  ${arrow(755, 205, 855, 205, 'read/write')}
  ${arrow(190, 365, 190, 305, 'app download', 0).replace('text-anchor="middle"', 'text-anchor="start" dx="10"')}
  ${arrow(1010, 365, 1010, 305, 'menu', 0).replace('text-anchor="middle"', 'text-anchor="start" dx="10"')}
  ${arrow(855, 445, 755, 445, 'invoices')}
  </svg></body></html>`;
}

function dashboardRows(g) {
  const T = g.TABS, read = (t) => g.readTable_(T[t]);
  const batches = read('BATCHES'), orders = read('ORDERS');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const in30 = new Date(today.getTime() + 30 * 864e5);
  return read('PRODUCTS').map((p) => {
    const c = p['Code'], mine = batches.filter((b) => b['Product'] === c), act = mine.filter((b) => b['Status'] === 'Active');
    const deaths = mine.reduce((s, b) => s + b['Deaths'], 0), start = mine.reduce((s, b) => s + b['Start Qty'], 0);
    const open = orders.filter((o) => o['Product'] === c && ['Open', 'Partly allocated', 'Allocated'].includes(o['Status']));
    const shared = open.filter((o) => o['Status'] !== 'Open').reduce((s, o) => s + o['Allocated Qty'], 0);
    const openQty = open.reduce((s, o) => s + o['Quantity'], 0);
    return [c, act.length, act.reduce((s, b) => s + b['Current Qty'], 0),
      act.filter((b) => new Date(b['Expected Ready']) <= in30).reduce((s, b) => s + b['Current Qty'], 0),
      deaths, start ? (100 * deaths / start).toFixed(1) + '%' : '0.0%', mine.reduce((s, b) => s + b['Total Feed (kg)'], 0), openQty, shared, openQty - shared];
  });
}

async function render(browser, g, outDir) {
  const tabs = ['Dashboard', 'Members', 'Batches', 'Daily Records', 'Input Requests', 'Harvests', 'Buyers', 'Orders', 'Allocations', 'Ledger', 'Product Types', 'Record Fields', 'Input Catalog', 'Settings'];
  const T = g.TABS;
  const pick = (tab, cols) => g.readTable_(T[tab]).map((r) => cols.map((c) => r[c]));
  const page = await browser.newPage({ viewport: { width: 1280, height: 520 }, deviceScaleFactor: 2 });
  const snap = async (html, name, h) => {
    await page.setViewportSize({ width: 1280, height: h || 520 });
    await page.setContent(html);
    await page.screenshot({ path: path.join(outDir, name + '.png') });
  };
  await snap(diagramHtml(), '00-system-diagram', 560);
  await snap(menuHtml(), '20-cooperative-menu', 470);

  const mcols = ['ID', 'Full Name', 'Email', 'PIN', 'Status', 'Phone', 'Location', 'Products', 'Capacity per Cycle'];
  await snap(sheetHtml('Cooperative Manager', mcols, pick('MEMBERS', mcols), 'Members', tabs,
    { widths: [150, 190, 150, 80, 80, 100, 120, 130, 130], hl: (i, j) => j === 0 || j === 3 }), '21-sheet-members', 400);

  const bcols = ['Batch ID', 'Member Name', 'Product', 'Start Date', 'Start Qty', 'Expected Ready', 'Status', 'Current Qty', 'Latest Avg Weight (kg)', 'Total Feed (kg)', 'Deaths', 'Harvested Qty'];
  await snap(sheetHtml('Cooperative Manager', bcols, pick('BATCHES', bcols), 'Batches', tabs,
    { widths: [130, 170, 80, 95, 75, 110, 75, 90, 150, 110, 60, 105] }), '22-sheet-batches', 400);

  const rcols = ['Record Date', 'Batch ID', 'Member ID', 'Product', 'Field', 'Label', 'Value', 'Unit'];
  const recs = pick('RECORDS', rcols).slice(-12);
  await snap(sheetHtml('Cooperative Manager', rcols, recs, 'Daily Records', tabs, { widths: [100, 130, 90, 90, 120, 220, 90, 80] }), '23-sheet-records', 480);

  const ocols = ['Order ID', 'Buyer Name', 'Product', 'Quantity', 'Sale Unit', 'Price per Unit', 'Order Value', 'Delivery Date', 'Status', 'Allocated Qty'];
  await snap(sheetHtml('Cooperative Manager', ocols, pick('ORDERS', ocols), 'Orders', tabs,
    { widths: [110, 190, 85, 80, 75, 105, 100, 110, 120, 105], minRows: 4 }), '24-sheet-orders', 270);

  const acols = ['Allocation ID', 'Order ID', 'Member Name', 'Batch ID', 'Qty', 'Sale Unit', 'Est. Heads', 'Price per Unit', 'Value', 'Status'];
  await snap(sheetHtml('Cooperative Manager', acols, pick('ALLOCATIONS', acols), 'Allocations', tabs,
    { widths: [150, 110, 180, 130, 60, 75, 85, 105, 90, 100], minRows: 5, hl: (i, j) => j === 9 }), '25-sheet-allocations', 300);

  const lcols = ['Date', 'Member Name', 'Type', 'Reference', 'Amount', 'Notes'];
  await snap(sheetHtml('Cooperative Manager', lcols, pick('LEDGER', lcols), 'Ledger', tabs,
    { widths: [100, 190, 110, 170, 90, 330], minRows: 5 }), '26-sheet-ledger', 300);

  const dh = ['Product', 'Active batches', 'Animals on farms', 'Ready in next 30 days', 'Deaths so far', 'Death rate', 'Feed used (kg)', 'Open order qty', 'Already shared', 'Still to share'];
  await snap(sheetHtml('Cooperative Manager', dh, dashboardRows(g), 'Dashboard', tabs, { widths: [110, 105, 120, 150, 100, 85, 110, 115, 110, 105], minRows: 5 }), '27-sheet-dashboard', 290);

  const fcols = ['Product Code', 'Field Key', 'Label', 'Type', 'Unit', 'Required', 'Options', 'Order'];
  await snap(sheetHtml('Cooperative Manager', fcols, pick('FIELDS', fcols).slice(0, 12).concat(pick('FIELDS', fcols).filter((r) => r[0] === 'CHICKEN' && r[7] > 4)), 'Record Fields', tabs,
    { widths: [110, 120, 220, 70, 70, 75, 230, 60] }), '28-sheet-fields', 470);
  await page.close();
}

module.exports = { render };
