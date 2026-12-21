// Checkout: "Other delivery" (buyer types their own carrier), choices remembered, delivery vs. order channel told apart,
// Telegram as an order channel. Phone size, preview product page; the Google Sheet and window.open are faked.
// Run from the project root: python3 -m http.server 8765 --bind 127.0.0.1 &  then  node tests/browser-delivery-other.js <screenshots>
const { chromium, devices } = require('playwright');
const base = 'http://127.0.0.1:8765/preview/', out = process.argv[2] || '.';
let pass = 0, fail = 0;
const ok = (name, c, info) => { if (c) pass++; else { fail++; console.log('FAIL · ' + name + (info !== undefined ? ' · ' + info : '')); } };
const T = s => (s || '').replace(/\s+/g, ' ').trim();
(async () => {
  const b = await chromium.launch();
  async function session(opts = {}) {
    const ctx = await b.newContext(Object.assign({ permissions: ['clipboard-read', 'clipboard-write'] }, devices['iPhone 13']));
    ctx.posts = [];
    await ctx.route('https://script.google.com/**', r => { const d = JSON.parse(r.request().postData()); ctx.posts.push(d);
      r.fulfill({ status: 200, body: JSON.stringify({ ok: true, orderId: d.orderId, total: d.total }) }); });
    await ctx.route(/youtube|ytimg/, r => r.fulfill({ status: 200, body: '' }));
    await ctx.route('**/feeds/posts/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"feed":{"entry":[]}}' }));
    if (opts.edit) await ctx.route('**/preview/post.html', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: opts.edit(await res.text()), headers: { 'content-type': 'text/html; charset=utf-8' } }); });
    if (opts.lang) await ctx.addInitScript(l => localStorage.setItem('shop-lang', l), opts.lang);
    await ctx.addInitScript(() => { window.__o = []; window.open = u => { window.__o.push(u); return null; }; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + 'post.html'); await p.waitForTimeout(300);
    await p.selectOption('#shop-opt-0', 'M'); await p.selectOption('#shop-opt-1', 'White'); await p.click('.shop-buy .shop-btn-big');
    p.openCheckout = async () => { await p.click('.cart-button'); await p.waitForTimeout(150); await p.click('.shop-panel .shop-btn-big'); await p.waitForTimeout(150); };
    p.fill1 = async country => {
      await p.fill('#shop-f-name', 'Anna Test'); await p.fill('#shop-f-phone', '+49 170 1234567'); await p.fill('#shop-f-email', 'anna@example.com');
      await p.fill('#shop-f-street', 'Weg 1'); await p.fill('#shop-f-postcode', '8001');
      if (country) { await p.selectOption('#shop-f-country', country); await p.waitForTimeout(100); }
      const city = await p.$eval('#shop-f-city', n => n.tagName);
      if (city === 'SELECT') await p.selectOption('#shop-f-city', { index: 1 }); else await p.fill('#shop-f-city', 'Zürich');
    };
    return { ctx, p, errs };
  }
  const values = p => p.$$eval('input[name=delivery]', x => x.map(i => i.value));
  const sum = p => p.textContent('.shop-sum-box').then(T);

  // ---------- 1. English, Germany: real options + Other
  let { ctx, p, errs } = await session();
  await p.openCheckout(); await p.fill1();
  let v = await values(p);
  ok('Germany: DHL Parcel, Hermes, Pickup and Other offered', ['DHL Parcel', 'Hermes', 'Pickup in Berlin', '*other*'].every(x => v.includes(x)), v.join(', '));
  ok('Other text box hidden until Other is chosen', await p.$eval('.shop-delivery-other', n => n.hidden));
  ok('Delivery and order channel told apart (hints under both titles)',
    /How the parcel reaches you/.test(await p.textContent('.shop-deliveries')) && /not the delivery/.test(await p.textContent('.shop-order-ways')));
  const dhlSum = await sum(p);
  ok('DHL still has a price', /Shipping\s*4,90/.test(dhlSum), dhlSum);
  await p.check('input[name=delivery][value="*other*"]');
  ok('Other: text box appears and is required', await p.$eval('#shop-f-delivery-other', n => !n.closest('label').hidden && n.required));
  ok('Other: focus goes to the text box', await p.evaluate(() => document.activeElement.id === 'shop-f-delivery-other'));
  let s1 = await sum(p);
  ok('Other: shipping "To be confirmed", total "+ shipping"', /Shipping\s*To be confirmed/.test(s1) && /\+ shipping/.test(s1), s1);
  await p.click('.shop-form button[type=submit]');
  ok('Other without text: blocked with "fill in the marked fields"', /marked fields/.test(await p.textContent('.shop-form .shop-msg')) && await p.evaluate(() => document.activeElement.id === 'shop-f-delivery-other'));
  await p.fill('#shop-f-delivery-other', 'UPS to my office');
  await p.check('input[name=method][value=telegram]');
  await p.screenshot({ path: `${out}/delivery-other-checkout.png`, fullPage: true });
  // back to the cart and return: choice and text are still there, and can be edited
  await p.click('.shop-form .shop-link'); await p.waitForTimeout(150); await p.click('.shop-panel .shop-btn-big'); await p.waitForTimeout(150);
  ok('Remembered: Other still selected after going back to the cart', await p.isChecked('input[name=delivery][value="*other*"]'));
  ok('Remembered: the typed carrier is still there', await p.inputValue('#shop-f-delivery-other') === 'UPS to my office');
  ok('Remembered: Telegram still selected as the order channel', await p.isChecked('input[name=method][value=telegram]'));
  await p.fill('#shop-f-delivery-other', 'UPS Express to my office');
  await p.fill1(); await p.check('input[name=payment][value="PayPal"]');
  await p.click('.shop-form button[type=submit]'); await p.waitForTimeout(400);
  const opened = await p.evaluate(() => window.__o.slice(-1)[0] || '');
  ok('Telegram: opens the shop\'s Telegram chat', /^https:\/\/t\.me\/nightshop_demo$/.test(opened), opened);
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  ok('Telegram: copied order names the buyer\'s delivery and "To be confirmed"', /Other delivery: UPS Express to my office/.test(clip) && /To be confirmed/.test(clip) && /\+ shipping/.test(clip), clip.split('\n').filter(l => /Shipping|Delivery|Total/.test(l)).join(' | '));
  const post = ctx.posts.slice(-1)[0] || {};
  ok('Sheet copy: delivery "*other*" + the text, no shipping charged', post.customer && post.customer.delivery === '*other*' && post.customer.deliveryOther === 'UPS Express to my office' && post.shipping === 0, JSON.stringify(post.customer || {}));
  const doneText = T(await p.textContent('.shop-panel'));
  ok('Done screen: no PayPal pay-now button while shipping is unconfirmed', !(await p.$('.shop-btn-paypal')) && /confirm the delivery and its price/.test(doneText), doneText.slice(0, 160));
  await p.screenshot({ path: `${out}/delivery-other-done.png` });
  // ---------- 2. Switzerland: DHL International + Other
  await p.click('.shop-panel button.shop-btn:not(.shop-btn-big)').catch(() => {});
  await ctx.close();
  // France is added to ship_to but has no line in the delivery gadget, like a new country the owner forgot
  ({ ctx, p, errs } = await session({ edit: h => h.replace('<br/>bank: Demo Bank', '<br/>ship_to: France<br/>bank: Demo Bank') }));
  await p.openCheckout(); await p.fill1('Switzerland');
  v = await values(p);
  ok('Switzerland: DHL International and Other offered', v.includes('DHL International') && v.includes('*other*') && !v.includes('DHL Parcel'), v.join(', '));
  await p.check('input[name=delivery][value="DHL International"]');
  ok('Switzerland: DHL International 14,90 and the text box hides again', /Shipping\s*14,90/.test(await sum(p)) && await p.$eval('.shop-delivery-other', n => n.hidden && !n.querySelector('input').required));
  // ---------- 3. a country with no fixed option: Other is chosen, order possible
  await p.fill1('France');
  v = await values(p);
  ok('France: only Other, chosen, with an explanation', v.length === 1 && v[0] === '*other*' && await p.isChecked('input[name=delivery][value="*other*"]') &&
    /No fixed delivery option for this country/.test(await p.textContent('.shop-deliveries')), v.join(', '));
  await p.fill('#shop-f-delivery-other', 'Pickup by my cousin in Gießen');
  await p.check('input[name=method][value=order]'); await p.check('input[name=payment][value="Bank transfer"]');
  await p.click('.shop-form button[type=submit]'); await p.waitForTimeout(500);
  const post2 = ctx.posts.slice(-1)[0] || {};
  ok('France: order placed with Other delivery', post2.method === 'order' && post2.customer.deliveryOther === 'Pickup by my cousin in Gießen', JSON.stringify(post2.customer || {}));
  ok('France: thank-you total says "+ shipping"', /Thank you.*\+ shipping/.test(T(await p.textContent('.shop-panel'))));
  ok('no script errors (English)', !errs.length, errs.join(' | '));
  await ctx.close();
  // ---------- 4. Arabic and German texts
  for (const [lang, word, hint] of [['ar', 'توصيل آخر', 'كيف يصلك الطرد'], ['de', 'Andere Lieferung', 'So kommt das Paket zu Ihnen']]) {
    ({ ctx, p, errs } = await session({ lang }));
    await p.openCheckout(); await p.fill1();
    await p.check('input[name=delivery][value="*other*"]');
    const txt = await p.textContent('.shop-deliveries');
    ok(`${lang}: Other delivery and the hint translated`, txt.includes(word) && txt.includes(hint), T(txt).slice(0, 120));
    if (lang === 'ar') await p.screenshot({ path: `${out}/delivery-other-ar.png`, fullPage: true });
    ok(`${lang}: no sideways scrolling in checkout`, await p.evaluate(() => document.querySelector('.shop-panel').scrollWidth <= document.querySelector('.shop-panel').clientWidth + 1));
    await ctx.close();
  }
  // ---------- 5. switched off
  ({ ctx, p, errs } = await session({ edit: h => h.replace('<br/>bank: Demo Bank', '<br/>ship_to: France<br/>delivery_other: no<br/>bank: Demo Bank') }));
  await p.openCheckout(); await p.fill1();
  v = await values(p);
  ok('delivery_other: no → no Other choice', !v.includes('*other*') && v.length >= 3, v.join(', '));
  await p.fill1('France');
  ok('delivery_other: no → France shows the old "no delivery option" message', /No delivery option for this country/.test(await p.textContent('.shop-delivery-box')));
  await ctx.close();
  // ---------- 6. Telegram missing in settings → no Telegram channel (as configured)
  ({ ctx, p, errs } = await session({ edit: h => h.replace('Telegram: @nightshop_demo<br/>', '') }));
  await p.openCheckout();
  const ways = await p.$$eval('input[name=method]', x => x.map(i => i.value));
  ok('Without a Telegram username there is no Telegram channel (explains the live shop)', !ways.includes('telegram') && ways.includes('whatsapp'), ways.join(', '));
  await ctx.close();
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
