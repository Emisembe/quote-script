/*
 * End-to-end check of the phone app against the real server code (fake Sheet),
 * including offline recording and later sync. Saves screenshots for the guide.
 * Run: node tests/e2e.js
 */
'use strict';
process.env.TZ = 'UTC';
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');
const { startServer } = require('./dev-server');

const OUT = path.join(__dirname, '..', 'guide', 'screens');
fs.mkdirSync(OUT, { recursive: true });
const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

function prepare(g) {
  // Some history for the demo farmers so the screens are realistic.
  const post = (b) => g.__post(b);
  const t1 = post({ action: 'login', id: 'DEMO-1', pin: '111111', device: 'seed' }).token;
  const t2 = post({ action: 'login', id: 'DEMO-2', pin: '222222', device: 'seed' }).token;
  let k = 0;
  const rec = (batchId, ago, deaths, feed, w) => ({ opId: 'seed-' + (++k), type: 'dailyRecord',
    data: { batchId, date: daysAgo(ago), values: { deaths, feed_kg: feed, avg_weight_kg: w, health: 'Good' } } });
  post({ action: 'sync', token: t1, ops: [rec('DEMO-B1', 20, 4, 30, 1.1), rec('DEMO-B1', 10, 2, 34, 1.5), rec('DEMO-B1', 2, 1, 38, 1.9),
    { opId: 'seed-req1', type: 'inputRequest', data: { inputCode: 'FEED-GROW', qty: 300, batchId: 'DEMO-B1' } }] });
  post({ action: 'sync', token: t2, ops: [rec('DEMO-B2', 15, 6, 50, 1.4), rec('DEMO-B2', 3, 2, 60, 2.0)] });
  g.setupSheets_();
  // Office delivers the feed, then a small earlier order is delivered and paid out.
  const req = g.readTable_(g.TABS.REQUESTS)[0];
  g.setRequestStatus_([req._row], 'Delivered');
  const sh = g.__ss.getSheetByName('Orders');
  sh.getRange(sh.getLastRow() + 1, 1, 1, 14).setValues([['DEMO-ORD0', daysAgo(6), 'DEMO-BUY', 'Fresh Market Ltd (demo)', 'CHICKEN', 220, 'kg', 6.5, 1430, daysAgo(-9), 'Open', 0, 'DEMO', '']]);
  g.allocateOrder_('DEMO-ORD0');
  g.deliverOrder_('DEMO-ORD0');
  // The big order is shared out: farmers will see a proposed share.
  g.allocateOrder_('DEMO-ORD1');
}

(async () => {
  const { server, g } = await startServer(8799, prepare);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const until = async (cond, what) => {
    for (let i = 0; i < 100; i++) { if (cond()) return; await page.waitForTimeout(100); }
    throw new Error('Timed out waiting for: ' + what);
  };
  const shot = async (name) => {
    await page.waitForTimeout(250);
    await page.evaluate(() => document.getElementById('toast').classList.remove('show'));   // keep pop-ups out of the pictures
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, name + '.png') }); };
  const base = 'http://localhost:8799/';

  // 1. Login
  await page.goto(base);
  await page.waitForSelector('#login');
  await shot('01-login');
  await page.fill('#mid', 'DEMO-1');
  await page.fill('#pin', '000000');
  await page.click('#go');
  await page.waitForSelector('.err');
  assert.match(await page.textContent('.err'), /incorrect/);
  await page.fill('#pin', '111111');
  await page.click('#go');
  await page.waitForSelector('.tiles');
  await page.waitForSelector('.pill.ok');
  await shot('02-home');

  // 2. Daily record while OFFLINE, then sync when back online
  await page.click('[data-go="#/record"]');
  await page.waitForSelector('#f_deaths');
  await page.fill('#f_deaths', '1');
  await page.fill('#f_feed_kg', '40');
  await page.fill('#f_avg_weight_kg', '2.05');
  await page.selectOption('#f_health', 'Good');
  await page.fill('#f_water_l', '75');
  await shot('03-record-form');
  await ctx.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.click('form#record .btn');
  await page.waitForSelector('.pill.off:has-text("1 saved")');
  assert.match(await page.textContent('.pill'), /Offline \(1 saved\)/);
  const card = await page.textContent('.card');
  assert.match(card, /Waiting to send/);
  await shot('04-offline-saved');
  const before = g.readTable_(g.TABS.RECORDS).length;
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await until(() => g.readTable_(g.TABS.RECORDS).length === before + 5, 'offline record synced');
  await page.waitForSelector('.pill.ok', { timeout: 10000 });
  const after = g.readTable_(g.TABS.RECORDS);
  assert.equal(after.length, before + 5, 'record reached the Sheet after reconnecting');
  const b1 = g.readTable_(g.TABS.BATCHES).find((b) => b['Batch ID'] === 'DEMO-B1');
  assert.equal(b1['Latest Avg Weight (kg)'], 2.05);
  await shot('05-synced');

  // 3. New batch
  await page.click('[data-go="#/new-batch"]');
  await page.fill('#qty', '350');
  await page.fill('#notes', 'House 2, slow-growing breed');
  await page.dispatchEvent('#start', 'change');
  await shot('06-new-batch');
  await page.click('form#newbatch .btn');
  await until(() => g.readTable_(g.TABS.BATCHES).some((b) => b['Member ID'] === 'DEMO-1' && b['Start Qty'] === 350), 'new batch on the server');
  await page.waitForSelector('.pill.ok');

  // 4. Input request
  await page.click('[data-go="#/request"]');
  await page.selectOption('#input', 'FEED-START');
  await page.fill('#qty', '150');
  await page.dispatchEvent('#qty', 'input');
  await shot('07-request-inputs');
  await page.click('form#request .btn');
  await until(() => g.readTable_(g.TABS.REQUESTS).some((r) => r['Input Code'] === 'FEED-START' && r['Qty'] === 150), 'input request on the server');
  await page.waitForSelector('.pill.ok');

  // 5. Order share: confirm
  await page.click('nav.bottom [data-go="#/orders"]');
  await page.waitForSelector('[data-alloc]');
  await shot('08-order-share');
  await page.click('[data-accept="1"]');
  await until(() => g.readTable_(g.TABS.ALLOCATIONS).some((a) => a['Member ID'] === 'DEMO-1' && a['Order ID'] === 'DEMO-ORD1' && a['Status'] === 'Confirmed'), 'share confirmed on the server');
  await page.waitForSelector('.pill.ok');

  // 6. Account and batches
  await page.click('nav.bottom [data-go="#/account"]');
  await page.waitForSelector('.balance');
  await shot('09-account');
  await page.click('nav.bottom [data-go="#/batches"]');
  await shot('10-batches');

  // 7. Harvest form (screen only)
  await page.click('[data-go="#/home"], nav.bottom [data-go="#/home"]');
  await page.click('.tile[data-go="#/harvest"]');
  await page.waitForSelector('#harvest');
  await shot('11-harvest');

  assert.deepEqual(errors, [], 'no errors in the browser console');
  await require('../guide/illustrations').render(browser, g, path.join(__dirname, '..', 'guide', 'screens'));
  console.log('E2E OK: login, offline record + sync, new batch, input request, order confirm, account. Screens in guide/screens/');
  await browser.close();
  server.close();
})().catch((e) => { console.error('E2E FAILED:', e); process.exit(1); });
