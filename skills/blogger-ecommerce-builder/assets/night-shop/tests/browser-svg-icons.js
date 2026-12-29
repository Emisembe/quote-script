// No emoji and no text symbols anywhere in the shop: every icon (stars, arrows, close, play, ticker diamond,
// FAQ plus, check mark) must be an SVG. Checks every preview page in English and Arabic on phone and desktop,
// pseudo-element content, the cart drawer and checkout, and the WhatsApp order text. The blog feed is faked.
// Run from the project root: python3 -m http.server 8765 --bind 127.0.0.1 &  then  node tests/browser-svg-icons.js <screenshots>
const { chromium, devices } = require('playwright');
const base = 'http://127.0.0.1:8765/preview/', out = process.argv[2] || '.';
const results = []; const ok = (name, cond, info) => results.push([cond ? 'PASS' : 'FAIL', name, info || '']);

// Emoji, pictographs (© ® ™ allowed: they are text signs) and the symbol glyphs the shop used to show (arrows, stars, check, play, diamond, close, chevrons).
const BAD = /(?![©®™])[\p{Extended_Pictographic}\u2190-\u21FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\u2039\u203A\uFE0F]/u;
const host = 'http://127.0.0.1:8765';
const PRODUCTS = [['Washing machine 7 kg', 'Appliances', 190, 240], ['Fridge-freezer', 'Appliances', 240], ['Microwave 800 W', 'Appliances', 45, 60],
  ['Kettle', 'Appliances', 15], ['Angle grinder', 'Tools', 38], ['Cordless drill', 'Tools', 55]];
function entry(title, label, price, old, i, guide) {
  const html = guide ? `<p>A short guide about ${title}.</p>`
    : `<div class="product" data-price="${price}"${old ? ` data-old-price="${old}"` : ''}>Price: ${price} EUR</div>`;
  return { title: { $t: title }, link: [{ rel: 'alternate', href: `${host}/p${i}.html` }], content: { $t: html },
    category: [{ term: label }], media$thumbnail: { url: `https://img.test/p${i}.png` } };
}
function feed(url) {
  if (/\/-\/Guide/.test(url)) return { feed: { entry: [0, 1, 2].map(i => entry('Guide ' + (i + 1), 'Guide', 0, 0, 100 + i, true)) } };
  return { feed: { entry: PRODUCTS.map((p, i) => entry(p[0], p[1], p[2], p[3], i)) } };
}
const scan = () => {
  const bad = [], re = new RegExp(window.__BAD, 'u');
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walk.nextNode())) {
    const e = n.parentElement;
    if (!e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName)) continue;
    if (re.test(n.nodeValue) && e.getClientRects().length) bad.push(e.tagName + '.' + e.className + ': ' + n.nodeValue.trim().slice(0, 40));
  }
  document.querySelectorAll('body *').forEach(e => ['::before', '::after'].forEach(pe => {
    const c = getComputedStyle(e, pe).content;
    if (c && c !== 'none' && c !== 'normal' && re.test(c)) bad.push(e.className + pe + ' content ' + c);
  }));
  return bad;
};

(async () => {
  const b = await chromium.launch();
  async function open(page, opts = {}) {
    const ctx = await b.newContext(Object.assign({ permissions: ['clipboard-read', 'clipboard-write'] }, opts.device || { viewport: { width: 1280, height: 900 } }));
    await ctx.route('https://script.google.com/**', r => r.fulfill({ status: 200, body: '{"ok":true}' }));
    await ctx.route(/youtube|ytimg|img\.test/, r => r.fulfill({ status: 404, body: '' }));
    await ctx.route('**/feeds/posts/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(feed(r.request().url())) }));
    if (opts.lang) await ctx.addInitScript(l => localStorage.setItem('shop-lang', l), opts.lang);
    await ctx.addInitScript(bad => { window.__BAD = bad; window.__o = []; window.open = u => { window.__o.push(u); return null; }; }, BAD.source);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + page); await p.waitForTimeout(600);
    return { ctx, p, errs };
  }

  // 1. Every page, English and Arabic, phone and desktop: no emoji or symbol glyph on screen or in ::before/::after
  for (const page of ['home.html', 'post.html', 'kenya.html', 'fulfilment.html', 'team.html']) {
    for (const lang of ['en', 'ar']) {
      for (const [dn, device] of [['phone', devices['iPhone 13']], ['desktop', null]]) {
        const { ctx, p, errs } = await open(page, { lang, device: device || undefined });
        const bad = await p.evaluate(scan);
        ok(`${page} ${lang} ${dn}: no emoji or symbol glyphs`, !bad.length, bad.slice(0, 5).join(' | '));
        ok(`${page} ${lang} ${dn}: no script errors`, !errs.length, errs.join(' | '));
        await ctx.close();
      }
    }
  }

  // 2. Product page: review stars, video thumbnail, review note
  let { ctx, p } = await open('post.html');
  const st = await p.evaluate(() => [...document.querySelectorAll('.shop-stars')].map(s => ({
    svg: s.querySelectorAll(':scope > svg').length, fill: s.querySelectorAll('.shop-stars-fill svg').length, text: s.textContent.trim(),
    w: s.getBoundingClientRect().width, fw: s.querySelector('.shop-stars-fill').getBoundingClientRect().width })));
  ok('reviews: rated comments get star rows', st.length >= 2, st.length);
  ok('reviews: every star row is 5 SVG stars plus 5 SVG fill stars, no text', st.every(s => s.svg === 5 && s.fill === 5 && !s.text), JSON.stringify(st[0]));
  ok('reviews: stars have a visible size and the fill never overflows', st.every(s => s.w > 50 && s.fw <= s.w + 0.5), st.map(s => s.w.toFixed(0) + '/' + s.fw.toFixed(0)).join(' '));
  const note = await p.evaluate(() => (document.querySelector('.shop-reviews .shop-note') || {}).textContent || '');
  ok('reviews: the "start with a rating" note shows no star symbols', note && !/★/.test(note), note);
  const vid = await p.evaluate(() => { const b = document.querySelector('.shop-gallery-thumbs button.is-video'); if (!b) return null;
    const i = b.querySelector('svg.shop-ico-play'); return { svg: !!i, w: i && i.getBoundingClientRect().width, after: getComputedStyle(b, '::after').content }; });
  ok('video thumbnail: play mark is an SVG, not ▶', !vid || (vid.svg && vid.w >= 20 && /^(""|none)$/.test(vid.after)), JSON.stringify(vid));
  const pager = await p.$$eval('a.newer, a.older', n => n.map(a => !!a.querySelector('svg') && !/[←→]/.test(a.textContent)));
  ok('newer/older post buttons: SVG arrows', pager.every(Boolean), JSON.stringify(pager));
  await p.evaluate(() => (document.querySelector('.shop-reviews') || document.body).scrollIntoView());
  await p.screenshot({ path: `${out}/svg-reviews.png` });

  // 3. Cart drawer and checkout: close / remove buttons, back to cart, WhatsApp order text
  await p.selectOption('#shop-opt-0', 'M'); await p.selectOption('#shop-opt-1', 'White'); await p.click('.shop-buy .shop-btn-big');
  await p.click('.cart-button'); await p.waitForTimeout(200);
  const xs = await p.$$eval('.shop-x', n => n.map(b => ({ svg: !!b.querySelector('svg'), text: b.textContent.trim(), w: b.querySelector('svg') && b.querySelector('svg').getBoundingClientRect().width })));
  ok('drawer: close and remove buttons are SVG crosses with no text', xs.length >= 2 && xs.every(x => x.svg && !x.text && x.w >= 16), JSON.stringify(xs));
  await p.screenshot({ path: `${out}/svg-drawer.png` });
  await p.click('.shop-panel .shop-btn-big'); await p.waitForTimeout(200);
  const back = await p.$eval('.shop-form .shop-link', n => ({ svg: !!n.querySelector('svg'), text: n.textContent.trim() }));
  ok('checkout: "Back to cart" has an SVG arrow', back.svg && back.text === 'Back to cart', JSON.stringify(back));
  await p.fill('#shop-f-name', 'Anna Test'); await p.fill('#shop-f-phone', '+49 170 1234567'); await p.fill('#shop-f-email', 'anna@example.com');
  await p.fill('#shop-f-street', 'Weg 1'); await p.fill('#shop-f-postcode', '35390');
  if (await p.$eval('#shop-f-city', n => n.tagName) === 'SELECT') await p.selectOption('#shop-f-city', { index: 1 }); else await p.fill('#shop-f-city', 'Gießen');
  await p.check('input[name=method][value=whatsapp]');
  await p.click('.shop-form button[type=submit]'); await p.waitForTimeout(400);
  const wa = await p.evaluate(() => window.__o.find(u => /wa\.me/.test(u)) || '');
  const text = wa ? decodeURIComponent(wa.split('text=')[1] || '') : '';
  ok('WhatsApp order: opens with the order typed in', /NEW ORDER/.test(text), text.slice(0, 60));
  ok('WhatsApp order: no emoji in the message', text && !BAD.test(text), (text.match(BAD) || [])[0]);
  ok('WhatsApp order: plain labels instead of emoji', ['Customer: Anna Test', 'Phone: +49 170 1234567', 'Email: anna@example.com', 'Delivery address:', 'Payment:', 'Delivery:'].every(x => text.includes(x)), text);
  await ctx.close();

  // 4. Homepage: ticker diamond, FAQ plus, quote stars, row arrows, announcement buttons, chat close
  for (const lang of ['en', 'ar']) {
    ({ ctx, p } = await open('home.html', { lang }));
    await p.waitForTimeout(600);
    const h = await p.evaluate(() => {
      const inl = (item, sel) => { const n = document.querySelectorAll(item); if (!n.length) return null;
        return { items: n.length, svgs: [...n].filter(x => x.querySelector(sel)).length, w: (n[0].querySelector(sel) || { getBoundingClientRect: () => ({ width: 0 }) }).getBoundingClientRect().width }; };
      const svgOnly = sel => [...document.querySelectorAll(sel)].map(n => !!n.querySelector('svg') && !/[‹›×]/.test(n.textContent));
      const arrow = document.querySelector('.shop-lane-more .shop-ico, .shop-pcard-more .shop-ico');
      return { ticker: inl('.shop-ticker-item', 'svg.shop-ticker-sep'), faq: inl('.shop-faq-item summary', 'svg.shop-faq-plus'),
        quotes: [...document.querySelectorAll('.shop-quote-stars')].map(q => ({ svg: q.querySelectorAll('svg').length, text: q.textContent.trim() })),
        lanes: svgOnly('.shop-lane-more'), cards: svgOnly('.shop-pcard-more'), nav: svgOnly('.shop-announce-nav'), close: svgOnly('.shop-announce-close'),
        arrowT: arrow ? getComputedStyle(arrow).transform : null };
    });
    ok(`home ${lang}: every ticker item ends with an SVG diamond`, h.ticker && h.ticker.svgs === h.ticker.items && h.ticker.w > 4, JSON.stringify(h.ticker));
    ok(`home ${lang}: every FAQ question has an SVG plus`, h.faq && h.faq.svgs === h.faq.items && h.faq.w >= 14, JSON.stringify(h.faq));
    ok(`home ${lang}: customer quotes show 5 SVG stars, no text stars`, h.quotes.length && h.quotes.every(q => q.svg === 5 && !q.text), JSON.stringify(h.quotes));
    ok(`home ${lang}: "See all" and "Learn more" arrows are SVG`, h.lanes.length && h.lanes.every(Boolean) && h.cards.every(Boolean), JSON.stringify([h.lanes, h.cards]));
    ok(`home ${lang}: announcement arrows and close are SVG`, h.nav.every(Boolean) && h.close.every(Boolean), JSON.stringify([h.nav, h.close]));
    ok(`home ${lang}: arrows point the reading way (flipped in Arabic)`, lang === 'ar' ? /matrix\(-1/.test(h.arrowT) : !/matrix\(-1/.test(h.arrowT || ''), h.arrowT);
    const bubble = await p.$('.shop-chat-open, .shop-chat-button, .shop-chat-fab');
    if (bubble) {
      await bubble.click(); await p.waitForTimeout(250);
      const cc = await p.$eval('.shop-chat-close', n => !!n.querySelector('svg') && !n.textContent.trim()).catch(() => null);
      ok(`home ${lang}: chat close is an SVG cross`, cc === true, cc);
      await p.click('.shop-chat-close').catch(() => {});
    }
    if (lang === 'en') {
      for (const sel of ['.shop-faq', '.shop-quotes, .shop-quote', '.shop-lane']) {
        const n = await p.$(sel); if (n) { await n.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/svg-home-${sel.split(',')[0].slice(6)}.png` }); }
      }
    }
    await ctx.close();
  }

  await b.close();
  results.forEach(r => console.log(r[0], r[1], r[0] === 'FAIL' ? '→ ' + r[2] : ''));
  const f = results.filter(r => r[0] === 'FAIL').length;
  console.log(`\n${results.length - f} passed, ${f} failed`);
  process.exit(f ? 1 : 0);
})();
