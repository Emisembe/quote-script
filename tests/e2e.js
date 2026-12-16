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
  const rec = (batchId, ago, loss, feed, w) => ({ opId: 'seed-' + (++k), type: 'dailyRecord',
    data: { batchId, date: daysAgo(ago), values: { loss, feed_kg: feed, avg_weight_kg: w, health: 'Good' } } });
  post({ action: 'sync', token: t1, ops: [rec('DEMO-B1', 20, 4, 30, 1.1), rec('DEMO-B1', 10, 2, 34, 1.5), rec('DEMO-B1', 2, 1, 38, 1.9),
    { opId: 'seed-req1', type: 'inputRequest', data: { inputCode: 'FEED-GROW', qty: 300, batchId: 'DEMO-B1' } }] });
  post({ action: 'sync', token: t2, ops: [rec('DEMO-B2', 15, 6, 50, 1.4), rec('DEMO-B2', 3, 2, 60, 2.0)] });
  const t4 = post({ action: 'login', id: 'DEMO-4', pin: '444444', device: 'seed' }).token;
  post({ action: 'sync', token: t4, ops: [
    { opId: 'seed-cab1', type: 'dailyRecord', data: { batchId: 'DEMO-B5', date: daysAgo(4), values: { loss: 25, activity: 'Weeding', pests: 'Few', rain_mm: 6 } } },
    { opId: 'seed-cab2', type: 'harvest', data: { batchId: 'DEMO-B5', date: daysAgo(1), units: 120, output: 110, grade: 'Grade 1', forSale: true } }] });
  const t5 = post({ action: 'login', id: 'DEMO-5', pin: '555555', device: 'seed' }).token;
  post({ action: 'sync', token: t5, ops: [
    { opId: 'seed-m1', type: 'dailyRecord', data: { batchId: 'DEMO-B6', date: daysAgo(3), values: { output: 9.5, loss: 2, humidity_pct: 88, temp_c: 22 } } }] });
  g.setupSheets_();
  // Office delivers the feed, then a small earlier order is delivered and paid out.
  const req = g.readTable_(g.TABS.REQUESTS)[0];
  g.setRequestStatus_([req._row], 'Delivered');
  const sh = g.__ss.getSheetByName('Orders');
  sh.getRange(sh.getLastRow() + 1, 1, 1, 17).setValues([['DEMO-ORD0', daysAgo(6), 'DEMO-BUY', 'Fresh Market Ltd (demo)', 'CHICKEN', 220, 'kg', 6.5, 1430, daysAgo(-9), 'Open', 0, 'DEMO', '', 0, 1430, '']]);
  g.allocateOrder_('DEMO-ORD0');
  g.recordBuyerPayment_('DEMO-ORD0', 400, 'M-Pesa', 'QK7H2', 'deposit');
  g.deliverOrder_('DEMO-ORD0');
  g.recordBuyerPayment_('DEMO-ORD0', 500, 'Bank transfer', 'TRF-0091', '');
  g.recordPayout_('DEMO-2', 300, 'Advance', 'Bank transfer', 'TRF-0102');
  // The big orders are shared out: farmers will see a proposed share.
  g.allocateOrder_('DEMO-ORD1');
  g.allocateOrder_('DEMO-ORD2');     // mushrooms: from produce already in store
  g.allocateOrder_('DEMO-ORD3');     // cabbages: store first, then the field
}

(async () => {
  const { server, g } = await startServer(8799, prepare);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'], geolocation: { latitude: -0.30310, longitude: 36.08002, accuracy: 9 }, permissions: ['geolocation'] });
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
  await page.waitForSelector('#f_loss');
  assert.match(await page.textContent('label[for="f_loss"]'), /Deaths today/);
  await page.fill('#f_loss', '1');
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
  await until(() => g.readTable_(g.TABS.RECORDS).length === before + 6, 'offline record synced (5 answers + location)');
  await page.waitForSelector('.pill.ok', { timeout: 10000 });
  const after = g.readTable_(g.TABS.RECORDS);
  assert.equal(after.length, before + 6, 'record reached the Sheet after reconnecting');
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

  // 7. Harvest form (screen only): taking birds out suggests the kg
  await page.click('nav.bottom [data-go="#/home"]');
  await page.click('.tile[data-go="#/harvest"]');
  await page.waitForSelector('#harvest');
  await page.selectOption('#batch', 'DEMO-B1');
  await page.waitForSelector('#units');
  await page.fill('#units', '20');
  await page.dispatchEvent('#units', 'input');
  assert.equal(await page.inputValue('#output'), '44', '20 birds x 2.2 kg (or the latest weight if heavier)');
  await shot('11-harvest');

  // 8. The same app for a mushroom grower (a Yield product: bags stay, pickings are sold)
  page.once('dialog', (dl) => dl.accept());
  await page.click('.back');
  await page.click('nav.bottom [data-go="#/account"]');
  await page.click('[data-act="logout"]');
  await page.waitForSelector('#login');
  await page.fill('#mid', 'DEMO-5');
  await page.fill('#pin', '555555');
  await page.click('#go');
  await page.waitForSelector('.tiles');
  await page.waitForSelector('.pill.ok');
  // Mercy's Language is Kiswahili (Members tab): the whole app is in Kiswahili for her.
  const home5 = await page.textContent('main');
  assert.match(home5, /bags sasa/);
  assert.match(home5, /Bags spoiled/);
  assert.match(home5, /Ghalani kwa kuuza: 55\.5 kg/);
  assert.match(await page.textContent('nav.bottom'), /Mwanzo/);
  await shot('12-mushroom-home');
  await page.click('.tile[data-go="#/record"]');
  await page.waitForSelector('#f_output');
  await page.fill('#f_output', '11.5');
  await page.fill('#f_loss', '1');
  await page.fill('#f_humidity_pct', '86');
  await page.fill('#f_temp_c', '21');
  await shot('13-mushroom-record');
  const h0 = g.readTable_(g.TABS.HARVESTS).length;
  await page.click('form#record .btn');
  await until(() => g.readTable_(g.TABS.HARVESTS).length === h0 + 1, 'picking became a harvest for sale');
  await page.waitForSelector('.pill.ok');
  const b6 = g.readTable_(g.TABS.BATCHES).find((b) => b['Batch ID'] === 'DEMO-B6');
  assert.equal(b6['Output For Sale'], 46 + 9.5 + 11.5);
  assert.equal(b6['Current Qty'], 197);
  await page.click('.tile[data-go="#/harvest"]');
  await page.waitForSelector('#output');
  assert.match(await page.textContent('.note'), /bags zinabaki kwenye kundi/);
  await shot('14-mushroom-harvest');
  await page.click(".back");
  await page.click('nav.bottom [data-go="#/orders"]');
  await page.waitForSelector('[data-alloc]');
  assert.match(await page.textContent('.card'), /Kutoka kwenye mavuno yako ghalani/);
  await shot('15-mushroom-order');

  // 9. The office's own wording (Texts tab, column of the language) reaches the phone at the next sync
  const own = { tile_orders: 'Oda zangu', nav_home: 'Nyumbani', hello: 'Karibu, {name}' };
  const setOwn = (map) => {
    g.readTable_(g.TABS.TEXTS).forEach((r) => { if (r.Key in map) g.setCell_(g.TABS.TEXTS, r._row, 'Kiswahili', map[r.Key]); });
    g.__clearSettingsCache();
  };
  setOwn(own);
  await page.click('nav.bottom [data-go="#/home"]');
  await page.click('.pill');
  await page.waitForSelector('.tile:has-text("Oda zangu")');
  await shot('16-own-wording');
  await require('../guide/illustrations').renderTexts(browser, g, OUT, Object.keys(own));
  setOwn(Object.fromEntries(Object.keys(own).map((k) => [k, g.TEXT_TRANSLATIONS.Kiswahili[k]])));

  // 10. A field officer records for a member without a smartphone, with a photo and the location
  page.once('dialog', (dl) => dl.accept());
  await page.click('nav.bottom [data-go="#/account"]');
  await page.click('[data-act="logout"]');
  await page.waitForSelector('#login');
  await page.fill('#mid', 'DEMO-6');
  await page.fill('#pin', '666666');
  await page.click('#go');
  await page.waitForSelector('#acting');
  await page.waitForSelector('.pill.ok');
  const people = await page.$$eval('#acting option', (o) => o.map((x) => x.value));
  assert.deepEqual(people, ['DEMO-3', 'DEMO-4']);
  await page.selectOption('#acting', 'DEMO-4');
  await page.waitForSelector('.card:has-text("Cabbages")');
  await shot('17-officer-home');
  await page.click('.tile[data-go="#/record"]');
  await page.waitForSelector('#f_activity');
  assert.match(await page.textContent('.note.for'), /Recording for Peter Kamau/);
  await page.selectOption('#f_activity', 'Spraying');
  await page.selectOption('#f_pests', 'Few');
  await page.setInputFiles('#photo', path.join(__dirname, '..', 'docs', 'icons', 'icon-512.png'));
  await page.waitForSelector('#photoPrev img');
  await page.waitForSelector('#gps:has-text("Location found")');
  await shot('18-officer-record');
  const r0 = g.readTable_(g.TABS.RECORDS).length;
  await page.click('form#record > button.btn');
  await until(() => g.readTable_(g.TABS.RECORDS).length >= r0 + 4, 'officer record with photo and location');
  await page.waitForSelector('.pill.ok');
  const mine = g.readTable_(g.TABS.RECORDS).slice(r0);
  assert.ok(mine.every((r) => r['Member ID'] === 'DEMO-4' && r['Recorded By'] === 'DEMO-6'));
  assert.match(mine.find((r) => r.Field === 'gps').Value, /^-0\.30310, 36\.08002/);
  assert.match(mine.find((r) => r.Field === 'photo').Value, /^https:\/\/drive\.example\//);

  assert.deepEqual(errors, [], 'no errors in the browser console');
  await require('../guide/illustrations').render(browser, g, path.join(__dirname, '..', 'guide', 'screens'));
  console.log('E2E OK: login, offline record + sync, new batch, input request, order confirm, account, harvest, Kiswahili mushroom grower, own wording, field officer with photo + GPS. Screens in guide/screens/');
  await browser.close();
  server.close();
})().catch((e) => { console.error('E2E FAILED:', e); process.exit(1); });
