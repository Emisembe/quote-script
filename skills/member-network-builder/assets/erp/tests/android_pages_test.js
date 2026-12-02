// Checks the Android parts in Chromium with a simulated AKBridge (the object the Android app adds to the page):
//  1. the sheet's "Connect the Android app" QR code really contains the phone app address,
//  2. the app's connect screen (scan or paste, then connect),
//  3. the phone app inside the Android app: the phone's scanner, fallback to the web camera, "Change shop".
// node erp/tests/android_pages_test.js <screenshot folder> [folder with node_modules/jsqr and pngjs]
const path = require('path'), fs = require('fs'), { chromium } = require('playwright'), { make } = require('./fake_gas');
const OUT = process.argv[2] || '.', NM = process.argv[3] ? path.join(process.argv[3], 'node_modules') : 'node_modules';
const jsQR = require(path.join(NM, 'jsqr')), { PNG } = require(path.join(NM, 'pngjs'));
const ROOT = path.join(__dirname, '..'), QRLIB = fs.readFileSync(path.join(ROOT, '../afrokauf-live/vendor/qrcode-generator.js'), 'utf8');
const URL1 = 'https://script.google.com/macros/s/AKfycbx1234567890abcdefghijKLMNOP/exec';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
// fake AKBridge: records messages; answers come from a function per command
const BRIDGE = `(() => { window.__sent = []; window.__answer = window.__answer || {};
  window.AKBridge = { onmessage: null, postMessage(s) { const m = JSON.parse(s); window.__sent.push(m);
    const f = window.__answer[m.cmd]; if (f) setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(Object.assign({ id: m.id }, f(m))) }), 30); } }; })();`;

(async () => {
  const b = await chromium.launch();
  // ---------- 1. QR dialog from the sheet
  const S = make(path.join(ROOT, 'shop-manager/Code.gs'), {});
  S.ctx.setup();
  S.ctx.showAppQr();
  ok(/First publish the app/.test(S.dialogs.pop().html), 'no address in Settings yet: the menu explains how to publish first');
  S.setting('Phone app address', URL1);
  S.ctx.showAppQr();
  const dlg = S.dialogs.pop();
  ok(dlg.t === 'Connect the Android app' && dlg.html.includes(URL1), 'QR dialog shows the address');
  let page = await b.newPage({ viewport: { width: 420, height: 470 } });
  await page.route('**/*', r => /cdnjs.*qrcode/.test(r.request().url()) ? r.fulfill({ body: QRLIB, contentType: 'text/javascript' }) : r.fulfill({ body: dlg.html, contentType: 'text/html' }));
  await page.goto('http://sheet.test/');
  await page.waitForSelector('#qr svg');
  const png = PNG.sync.read(await page.screenshot({ path: OUT + '/android-qr-dialog.png' }));
  const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  ok(code && code.data === URL1, 'QR code scans to the exact phone app address');
  await page.close();

  // ---------- 2. connect screen of the app
  const AS = path.join(ROOT, 'android/app/src/main/assets');
  page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.addInitScript(`window.__answer = { scan: () => ({ ok: true, text: '${URL1}' }), connect: m => /\\/exec$/.test(m.url) ? { ok: true } : { ok: false, error: 'This is not a Shop Manager address.' } };` + BRIDGE);
  await page.route('**/*', r => { const f = path.join(AS, new URL(r.request().url()).pathname.replace('/assets/', '')); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  await page.goto('https://appassets.androidplatform.net/assets/connect.html');
  await page.screenshot({ path: OUT + '/android-connect.png' });
  await page.fill('#url', 'https://example.com'); await page.click('#go'); await page.waitForTimeout(150);
  ok(/not a Shop Manager address/.test(await page.textContent('#msg')), 'connect screen: a wrong address shows the app\'s message');
  await page.click('#scan'); await page.waitForTimeout(200);
  const sent = await page.evaluate(() => window.__sent);
  ok(sent.some(m => m.cmd === 'scan' && m.qr === true) && sent.some(m => m.cmd === 'connect' && m.url === URL1), 'connect screen: scan QR, then connect with the scanned address');
  await page.goto('https://appassets.androidplatform.net/assets/offline.html');
  page.on('dialog', d => d.accept());
  await page.click('#retry'); await page.click('#change'); await page.waitForTimeout(100);
  const s2 = await page.evaluate(() => window.__sent.map(m => m.cmd));
  ok(s2.includes('retry') && s2.includes('disconnect'), 'offline screen: Try again and Change shop');
  await page.screenshot({ path: OUT + '/android-offline.png' });
  await page.close();

  // ---------- 3. the phone app inside the Android app
  const A = make(path.join(ROOT, 'shop-manager/Code.gs'), {});
  A.ctx.setup(); A.setting('Shop name', 'Lagos Taste Afroshop'); A.setting('Staff PIN (phone app)', '2468');
  A.ctx.addProduct_({ name: 'Gari Ijebu', category: 'Food', unit: '1 kg', price: 3.49, barcode: '4006381333931' });
  const html = fs.readFileSync(path.join(ROOT, 'shop-manager/App.html'), 'utf8');
  page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.exposeFunction('gasCall', (fn, args) => { try { return { ok: A.ctx[fn].apply(null, args) }; } catch (e) { return { err: e.message }; } });
  await page.addInitScript(`window.__answer = { scan: () => window.__scanAnswer || { ok: true, text: '4006381333931' }, disconnect: () => ({ ok: true }) };` + BRIDGE);
  await page.addInitScript(() => {
    const mk = (ok, fail) => new Proxy({}, { get: (t, k) => k === 'withSuccessHandler' ? f => mk(f, fail) : k === 'withFailureHandler' ? f => mk(ok, f) :
      (...a) => window.gasCall(k, JSON.parse(JSON.stringify(a))).then(r => r.err ? fail && fail(new Error(r.err)) : ok && ok(r.ok)) });
    window.google = { script: { run: mk(null, null) } };
  });
  let camStarted = false;
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://app.test/')) return r.fulfill({ body: html, contentType: 'text/html' });
    if (/html5-qrcode/.test(u)) return r.fulfill({ body: 'window.Html5Qrcode=function(){this.start=function(){window.__cam=true;return Promise.reject(new Error("no camera"))};this.stop=function(){return Promise.resolve()};this.clear=function(){}};', contentType: 'text/javascript' });
    return r.fulfill({ body: '', contentType: 'text/plain' });
  });
  await page.goto('http://app.test/');
  ok(await page.isVisible('#appBar'), 'inside the Android app: "Change shop" is shown');
  await page.fill('#pin', '2468'); await page.press('#pin', 'Enter'); await page.waitForSelector('#vFind:not(.hidden)');
  await page.click('#camBtn');
  await page.waitForSelector('#vItem:not(.hidden)', { timeout: 3000 });
  ok(/Gari Ijebu/.test(await page.textContent('#itemCard')), 'camera button uses the phone\'s scanner: barcode found, product opens');
  await page.screenshot({ path: OUT + '/android-app-scanned.png' });
  await page.click('#backBtn');
  await page.evaluate(() => { window.__scanAnswer = { ok: false, error: 'cancel' }; });
  await page.click('#camBtn'); await page.waitForTimeout(200);
  ok(!(await page.evaluate(() => window.__cam)) && await page.isVisible('#vFind'), 'scanner cancelled: nothing happens');
  await page.evaluate(() => { window.__scanAnswer = { ok: false, error: 'unavailable: no Play services' }; });
  const files = page.waitForEvent('filechooser', { timeout: 2000 }).catch(() => null);
  await page.click('#camBtn'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.__cam) && (await files) !== null, 'no Google scanner on the phone: falls back to the web camera, then to a photo');
  page.once('dialog', d => d.accept());
  await page.click('#changeShop'); await page.waitForTimeout(150);
  ok((await page.evaluate(() => window.__sent.map(m => m.cmd))).includes('disconnect'), 'Change shop asks first, then disconnects');
  ok(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  // in a normal browser nothing changes
  const p2 = await b.newPage(); await p2.route('**/*', r => r.fulfill({ body: html, contentType: 'text/html' })); await p2.goto('http://app.test/');
  ok(!(await p2.isVisible('#appBar')), 'in a normal browser the Android parts stay hidden');
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
