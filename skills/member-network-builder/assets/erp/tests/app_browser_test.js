// Opens the phone app (App.html) in Chromium at phone size, with google.script.run wired to the real Code.gs in a fake sheet.
// node erp/tests/app_browser_test.js <screenshot folder>
const path = require('path'), fs = require('fs'), { chromium } = require('playwright'), { make } = require('./fake_gas');
const OUT = process.argv[2] || '.';
(async () => {
  const S = make(path.join(__dirname, '../shop-manager/Code.gs'), { fetch: () => { throw new Error('no hub'); } });
  S.ctx.setup();
  S.setting('Shop name', 'Lagos Taste Afroshop'); S.setting('Staff PIN (phone app)', '2468');
  S.sheets['Suppliers'].appendRow(['Afro Wholesale GmbH', '', '', '', 3, '']);
  S.ctx.addProduct_({ name: 'Gari Ijebu', category: 'Food', unit: '1 kg', cost: 2.1, price: 3.49, level: 10, zone: 'Food', place: 'A2', barcode: '4006381333931', supplier: 'Afro Wholesale GmbH' });
  S.ctx.bookMovement_({ type: 'Goods in', code: '4006381333931', qty: 12 });
  const html = fs.readFileSync(path.join(__dirname, '../shop-manager/App.html'), 'utf8');
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { errors.push('alert: ' + d.message()); d.dismiss(); });
  await page.route('**/*', r => r.request().url().startsWith('http://app.test/') ? r.fulfill({ body: html, contentType: 'text/html' }) : r.fulfill({ body: '', contentType: 'text/javascript' }));
  await page.exposeFunction('gasCall', (fn, args) => { try { return { ok: S.ctx[fn].apply(null, args) }; } catch (e) { return { err: e.message }; } });
  await page.addInitScript(() => {
    const mk = (ok, fail) => new Proxy({}, { get: (t, k) => k === 'withSuccessHandler' ? f => mk(f, fail) : k === 'withFailureHandler' ? f => mk(ok, f) :
      (...a) => window.gasCall(k, JSON.parse(JSON.stringify(a))).then(r => r.err ? fail && fail(new Error(r.err)) : ok && ok(r.ok)) });
    window.google = { script: { run: mk(null, null) } };
  });
  let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  await page.goto('http://app.test/');
  await page.screenshot({ path: OUT + '/app-1-login.png' });
  await page.fill('#pin', '1111'); await page.click('#loginBtn'); await page.waitForTimeout(300);
  ok(errors.some(e => /Wrong PIN/.test(e)) && await page.isVisible('#vLogin'), 'wrong PIN stays on the login screen');
  await page.fill('#pin', '2468'); await page.press('#pin', 'Enter');
  await page.waitForSelector('#vFind:not(.hidden)');
  ok((await page.textContent('#shopName')).includes('Lagos Taste'), 'login shows the shop name');
  // a hand scanner types the barcode and presses Enter
  await page.fill('#q', '4006381333931'); await page.press('#q', 'Enter');
  await page.waitForSelector('#vItem:not(.hidden)', { timeout: 3000 }).catch(() => {});
  if (!(await page.isVisible('#vItem'))) { await page.waitForSelector('#results > *'); await page.click('#results > *'); await page.waitForSelector('#vItem:not(.hidden)'); }
  const card = await page.textContent('#itemCard');
  ok(/Gari Ijebu/.test(card) && /AK-FD-GARIIJEBU-1KG-0001/.test(card) && /12/.test(card), 'scan finds the product: name, SKU, stock 12');
  await page.screenshot({ path: OUT + '/app-2-product.png' });
  await page.click('#actions button:has-text("Goods in")');
  await page.waitForSelector('#form:not(.hidden)');
  const inputs = await page.$$eval('#form input', l => l.map(i => i.id));
  await page.fill('#form input >> nth=0', '24');
  if (inputs.includes('fCost')) await page.fill('#fCost', '2,20');
  await page.screenshot({ path: OUT + '/app-3-goods-in.png' });
  await page.click('#fSave'); await page.waitForTimeout(500);
  ok(S.ctx.stockMap_()['AK-FD-GARIIJEBU-1KG-0001'] === 36 && /36/.test(await page.textContent('#itemMsg') + await page.textContent('#itemCard')), 'Goods in 24 booked from the phone: stock 36');
  await page.screenshot({ path: OUT + '/app-4-booked.png' });
  await page.click('#backBtn'); await page.fill('#q', 'Fufu flour'); await page.press('#q', 'Enter'); await page.waitForTimeout(300);
  await page.click('#newBtn');
  ok(await page.inputValue('#nName') === 'Fufu flour', 'a search with no result can become a new product');
  await page.fill('#nUnit', '1 kg'); await page.fill('#nPrice', '2,99'); await page.selectOption('#nZone', 'Food');
  await page.screenshot({ path: OUT + '/app-5-new.png' });
  await page.click('#nSave'); await page.waitForTimeout(1500);
  ok(S.ctx.products_().some(p => p.sku === 'AK-FD-FUFUFLOUR-1KG-0002' && p.price === 2.99), 'new product saved with SKU AK-FD-FUFUFLOUR-1KG-0002');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(wide, 'no sideways scrolling at phone width');
  await page.setViewportSize({ width: 320, height: 640 });
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scrolling at 320 px');
  ok(!errors.some(e => !/^alert: Wrong PIN/.test(e)), 'no script errors' + (errors.length ? ' (' + errors.join(' | ') + ')' : ''));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
