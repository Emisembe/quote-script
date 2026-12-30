// Checkout: discount code field (checked by the order sheet, remembered, sent with the order, removed after it),
// withdrawal-right waiver for digital products (required, sent, translated, can be switched off),
// and the footer "Follow us" links getting SVG network icons. Phone size; the Google Sheet is faked.
// Run from the project root: python3 -m http.server 8765 --bind 127.0.0.1 &  then  node tests/browser-discount-waiver.js <screenshots>
const { chromium, devices } = require('playwright');
const base = 'http://127.0.0.1:8765/preview/', out = process.argv[2] || '.';
let pass = 0, fail = 0;
const ok = (name, c, info) => { if (c) pass++; else { fail++; console.log('FAIL · ' + name + (info !== undefined ? ' · ' + info : '')); } };
const T = s => (s || '').replace(/\s+/g, ' ').trim();
const CODES = { SPRING10: { type: 'percent', value: 10, min: 0 }, MINUS5: { type: 'amount', value: 5, min: 0 }, BIG100: { type: 'amount', value: 20, min: 100 }, SHIPFREE: { type: 'freeship', value: 0, min: 0 } };
(async () => {
  const b = await chromium.launch();
  async function session(opts = {}) {
    const ctx = await b.newContext(Object.assign({ permissions: ['clipboard-read', 'clipboard-write'] }, devices['iPhone 13']));
    ctx.posts = []; ctx.gets = [];
    await ctx.route('https://script.google.com/**', r => {
      const u = new URL(r.request().url());
      if (r.request().method() === 'GET') {
        const code = (u.searchParams.get('discount') || '').toUpperCase(); ctx.gets.push(code);
        const c = CODES[code];
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify(c ? Object.assign({ ok: true, code }, c) : { ok: false, error: code === 'OLD' ? 'this code has expired' : 'this code is not valid' }) });
      }
      const d = JSON.parse(r.request().postData()); ctx.posts.push(d);
      r.fulfill({ status: 200, body: JSON.stringify({ ok: true, orderId: d.orderId, total: d.total }) });
    });
    await ctx.route(/youtube|ytimg/, r => r.fulfill({ status: 200, body: '' }));
    await ctx.route('**/feeds/posts/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"feed":{"entry":[]}}' }));
    await ctx.route('**/preview/post.html', async r => { const res = await r.fetch(); let h = await res.text(); if (opts.edit) h = opts.edit(h);
      r.fulfill({ response: res, body: h, headers: { 'content-type': 'text/html; charset=utf-8' } }); });
    if (opts.lang) await ctx.addInitScript(l => localStorage.setItem('shop-lang', l), opts.lang);
    await ctx.addInitScript(() => { window.open = () => null; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + 'post.html'); await p.waitForTimeout(300);
    await p.selectOption('#shop-opt-0', 'M'); await p.selectOption('#shop-opt-1', 'White'); await p.click('.shop-buy .shop-btn-big');
    p.openCheckout = async () => { await p.click('.cart-button'); await p.waitForTimeout(150); await p.click('.shop-panel .shop-btn-big'); await p.waitForTimeout(150); };
    p.fill1 = async (digital) => {
      await p.fill('#shop-f-name', 'Anna Test'); await p.fill('#shop-f-phone', '+49 170 1234567'); await p.fill('#shop-f-email', 'anna@example.com');
      if (digital) return;
      await p.fill('#shop-f-street', 'Weg 1'); await p.fill('#shop-f-postcode', '10115');
      const city = await p.$eval('#shop-f-city', n => n.tagName);
      if (city === 'SELECT') await p.selectOption('#shop-f-city', { index: 1 }); else await p.fill('#shop-f-city', 'Berlin');
    };
    p.sum = () => p.textContent('.shop-sum-box').then(T);
    p.apply = async code => { await p.fill('#shop-f-promo', code); await p.click('.shop-promo-apply'); await p.waitForTimeout(250); };
    return { ctx, p, errs };
  }
  const withSetting = (line, more) => h => (more ? more(h) : h).replace('<br/>bank: Demo Bank', '<br/>' + line + '<br/>bank: Demo Bank');
  const digital = h => h.replace('class="product" data-weight="0.25"', 'class="product" data-digital="yes"');

  // ---------- 1. discount codes on, physical product
  let { ctx, p, errs } = await session({ edit: withSetting('discount_codes: yes') });
  await p.openCheckout(); await p.fill1();
  ok('discount field and Apply button shown', !!(await p.$('#shop-f-promo')) && !!(await p.$('.shop-promo-apply')));
  const before = await p.sum();
  await p.apply('nope');
  ok('unknown code: "This code is not valid." and nothing changes', /This code is not valid\./.test(await p.textContent('.shop-promo')) && await p.sum() === before && !(await p.$('.shop-promo-on')), await p.textContent('.shop-promo'));
  await p.apply('OLD');
  ok('expired code: own message', /This code has expired\./.test(await p.textContent('.shop-promo')));
  await p.apply('<x>');
  ok('junk is not even sent to the sheet', !ctx.gets.includes('<X>') && /not valid/.test(await p.textContent('.shop-promo')), ctx.gets.join(','));
  await p.fill('#shop-f-promo', 'spring10'); await p.press('#shop-f-promo', 'Enter'); await p.waitForTimeout(250);
  ok('Enter in the code field applies the code and does not send the order', ctx.posts.length === 0 && !!(await p.$('.shop-promo-on')));
  let s = await p.sum();
  ok('SPRING10: "Discount (SPRING10) −2,99 €" row, total 2,99 € lower', /Discount \(SPRING10\)\s*−2,99 €/.test(s) && /Total\s*31,81 €/.test(s), s + ' | before: ' + before);
  ok('applied box names the code with a Remove button', /SPRING10\s*Code applied/.test(T(await p.textContent('.shop-promo-on'))) && !!(await p.$('.shop-promo-remove')));
  await p.screenshot({ path: `${out}/discount-applied.png`, fullPage: true });
  await p.click('.shop-form .shop-link.shop-back'); await p.waitForTimeout(150); await p.click('.shop-panel .shop-btn-big'); await p.waitForTimeout(150);
  ok('code remembered after going back to the cart', /SPRING10/.test(await p.textContent('.shop-promo')) && /Discount \(SPRING10\)/.test(await p.sum()));
  await p.click('.shop-promo-remove'); await p.waitForTimeout(100);
  ok('Remove: back to the field, original total', !!(await p.$('#shop-f-promo')) && await p.sum() === before, await p.sum());
  await p.apply('BIG100');
  ok('minimum not reached: note with the amount, no discount yet', /applies to orders from 100,00 €/.test(T(await p.textContent('.shop-promo'))) && !/Discount/.test(await p.sum()), await p.textContent('.shop-promo'));
  await p.click('.shop-promo-remove'); await p.apply('SHIPFREE');
  s = await p.sum();
  ok('free shipping code: "Free shipping" row, shipping Free', /Discount \(SHIPFREE\)\s*Free shipping/.test(s) && /Shipping\s*Free/.test(s), s);
  await p.click('.shop-promo-remove'); await p.apply('MINUS5');
  await p.fill1(); await p.check('input[name=method][value=order]');
  await p.click('.shop-form button[type=submit]'); await p.waitForTimeout(500);
  const post = ctx.posts.slice(-1)[0] || {};
  ok('order sent with discountCode MINUS5 and the lower total', post.discountCode === 'MINUS5' && Math.abs(post.total - (29.9 - 5 + 4.9)) < 0.001, JSON.stringify({ code: post.discountCode, total: post.total }));
  ok('code cleared after the order', await p.evaluate(() => !localStorage.getItem('shop-promo')));
  ok('no script errors (1)', !errs.length, errs.join(' | '));
  await ctx.close();

  // ---------- 2. WhatsApp text names the discount
  ({ ctx, p, errs } = await session({ edit: withSetting('discount_codes: yes') }));
  await ctx.addInitScript(() => {});
  await p.evaluate(() => { window.__o = []; window.open = u => { window.__o.push(u); return null; }; });
  await p.openCheckout(); await p.fill1(); await p.apply('SPRING10'); await p.check('input[name=method][value=whatsapp]');
  await p.click('.shop-form button[type=submit]'); await p.waitForTimeout(300);
  const wa = decodeURIComponent((await p.evaluate(() => window.__o[0] || '')).split('text=')[1] || '');
  ok('WhatsApp order text: "Discount (SPRING10): −2,99 €"', /Discount \(SPRING10\): −2,99 €/.test(T(wa)), wa.split('\n').filter(l => /Discount|Total/.test(l)).join(' | '));
  ok('sheet copy of the chat order carries the code', (ctx.posts.slice(-1)[0] || {}).discountCode === 'SPRING10');
  await ctx.close();

  // ---------- 3. without "discount_codes: yes" there is no field
  ({ ctx, p, errs } = await session());
  await p.openCheckout();
  ok('no discount_codes setting: no discount field', !(await p.$('.shop-promo')));
  await ctx.close();

  // ---------- 4. digital product: withdrawal waiver
  ({ ctx, p, errs } = await session({ edit: digital }));
  await p.openCheckout(); await p.fill1(true);
  const box = await p.$('.shop-waiver input[name=waiver]');
  ok('digital: waiver checkbox shown and required', !!box && await box.evaluate(n => n.required), '');
  ok('waiver text: 14-day withdrawal period, right of withdrawal lost', /14-day withdrawal period/.test(await p.textContent('.shop-waiver')) && /lose my right of withdrawal/.test(await p.textContent('.shop-waiver')));
  await p.check('input[name=method][value=order]');
  await p.click('.shop-form button[type=submit]'); await p.waitForTimeout(200);
  ok('not ticked: blocked with "fill in the marked fields", focus on the box', /marked fields/.test(await p.textContent('.shop-form .shop-msg')) && await p.evaluate(() => document.activeElement.name === 'waiver') && ctx.posts.length === 0);
  await p.screenshot({ path: `${out}/waiver-checkout.png`, fullPage: true });
  await p.check('.shop-waiver input'); await p.click('.shop-form button[type=submit]'); await p.waitForTimeout(400);
  ok('ticked: order sent with customer.waiver = true', (ctx.posts.slice(-1)[0] || {}).customer && ctx.posts.slice(-1)[0].customer.waiver === true, JSON.stringify((ctx.posts.slice(-1)[0] || {}).customer || {}));
  ok('no script errors (4)', !errs.length, errs.join(' | '));
  await ctx.close();
  ({ ctx, p, errs } = await session({ edit: digital, lang: 'de' }));
  await p.openCheckout();
  ok('German waiver text (Sie form)', /Ich stimme ausdrücklich zu, dass Sie mit der Lieferung/.test(await p.textContent('.shop-waiver')));
  await ctx.close();
  ({ ctx, p, errs } = await session({ edit: withSetting('digital_waiver: no', digital) }));
  await p.openCheckout();
  ok('digital_waiver: no → no waiver box', !(await p.$('.shop-waiver')));
  await ctx.close();
  ({ ctx, p, errs } = await session());
  await p.openCheckout();
  ok('physical product: no waiver box', !(await p.$('.shop-waiver')));
  await ctx.close();

  // ---------- 5. footer "Follow us": SVG icons for network links
  ({ ctx, p, errs } = await session({ edit: h => h.replace('<li><a href="#">Instagram</a></li><li><a href="#">Facebook</a></li><li><a href="#">TikTok</a></li>',
    '<li><a href="https://www.instagram.com/kreislo">Instagram</a></li><li><a href="https://www.tiktok.com/@kreislo">TikTok</a></li><li><a href="https://youtube.com/@kreislo">YouTube</a></li>' +
    '<li><a href="https://wa.me/4915700000000">WhatsApp</a></li><li><a href="https://example.com/blog">Our blog</a></li>') }));
  const nets = await p.$$eval('.site-footer a.has-net-icon', a => a.map(x => [x.textContent.trim(), !!x.querySelector('svg path'), x.target]));
  ok('Instagram, TikTok, YouTube, WhatsApp links get an SVG icon (new tab)', nets.length === 4 && nets.every(n => n[1] && n[2] === '_blank'), JSON.stringify(nets));
  ok('other links stay plain (no icon)', !(await p.$eval('.site-footer a[href="https://example.com/blog"]', a => !!a.querySelector('svg'))) && !(await p.$eval('.site-footer a[href="#"]', a => !!a.querySelector('svg'))));
  ok('icon sits on one line with the name', await p.$eval('.site-footer a.net-tiktok', a => { const s = a.querySelector('svg').getBoundingClientRect(), r = a.getBoundingClientRect(); return s.height <= 20 && s.top >= r.top - 1 && s.bottom <= r.bottom + 1; }));
  await p.$eval('.site-footer', n => n.scrollIntoView()); await p.waitForTimeout(100);
  await p.screenshot({ path: `${out}/footer-social.png` });
  await ctx.close();

  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
