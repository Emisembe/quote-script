// Responsive check: every preview page at 14 screen widths (320 px phones to 2560 px monitors), English and Arabic.
// Fails on: sideways scrolling, anything sticking out of the screen, header items on top of each other, a cut-off
// shop name on phones, text smaller than 11 px, the phone language badge missing or not working, a wide screen
// shown as a narrow strip. Run from the project root: node tests/browser-responsive.js <screenshot folder>
const { chromium } = require('playwright');
const out = process.argv[2] || '.';
const WIDTHS = [320, 360, 375, 390, 414, 480, 600, 768, 820, 1024, 1280, 1440, 1920, 2560];
const PAGES = ['home', 'post', 'kenya', 'fulfilment', 'team'];
let pass = 0, fail = 0;
const ok = (c, name, info) => { if (c) pass++; else { fail++; console.log('FAIL · ' + name + (info ? ' · ' + info : '')); } };
const entry = (t, i, html, labels) => ({ title: { $t: t }, link: [{ rel: 'alternate', href: 'http://127.0.0.1:8765/p' + i + '.html' }], content: { $t: html }, category: labels.map(term => ({ term })), media$thumbnail: { url: 'https://img.test/' + i + '.png' } });
const prods = [['Washing machine Bosch Serie 6, 7 kg, 1400 rpm, energy class A', 190, 240], ['Fridge-freezer', 240], ['Microwave 800 W', 45, 60], ['Kettle', 15], ['Home starter kit', 690, 760]];
(async () => {
  const b = await chromium.launch();
  for (const lang of ['en', 'ar']) for (const page of PAGES) for (const w of WIDTHS) {
    if (lang === 'ar' && ![320, 375, 768, 1440].includes(w)) continue;
    const phone = w <= 820;
    const ctx = await b.newContext({ viewport: { width: w, height: phone ? 780 : 1000 }, isMobile: phone, hasTouch: w <= 1024 });
    if (lang !== 'en') await ctx.addInitScript(l => { try { localStorage.setItem('shop-lang', l); } catch (e) {} }, lang);
    await ctx.route('https://img.test/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#8a9"/></svg>' }));
    await ctx.route('**/feeds/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ feed: { entry: /-\/Guide/.test(r.request().url())
      ? [0, 1, 2].map(i => entry('How shipping to Kenya works, step by step', 100 + i, '<p>From the request to pickup in Mombasa: dates, packing and customs.</p>', ['Guide']))
      : prods.map((x, i) => entry(x[0], i, `<div class="product" data-price="${x[1]}"${x[2] ? ` data-old-price="${x[2]}"` : ''}>x</div>`, ['Kits', 'Sale'])) } }) }));
    await ctx.route(/youtube|ytimg|script\.google/, r => r.fulfill({ status: 200, body: '' }));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/preview/home.html', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/until: \d{4}-\d{2}-\d{2}/, 'until: 2099-12-31'), headers: { 'content-type': 'text/html; charset=utf-8' } }); });
    await p.goto(`http://127.0.0.1:8765/preview/${page}.html`); await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const hidden = n => { for (let x = n; x; x = x.parentElement) { if (x.hidden) return true; const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } return false; };
      const inScroller = n => { for (let x = n.parentElement; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX) && x.scrollWidth > x.clientWidth + 1) return true; } return false; };
      const all = [...document.querySelectorAll('body *')].filter(n => !/^(script|style|br|option|svg|path|circle|line|rect|g)$/i.test(n.tagName) && !hidden(n));
      const out = all.filter(n => { const r = n.getBoundingClientRect(); return r.width && r.height && (r.right > W + 1 || r.left < -1) && !inScroller(n) && getComputedStyle(n).position !== 'fixed' && !n.closest('.shop-drawer, .shop-chat-panel, .shop-ticker'); })
        .map(n => n.tagName.toLowerCase() + '.' + String(n.className).split(' ')[0]).slice(0, 3);
      const tiny = all.filter(n => [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(n).fontSize) < 11).map(n => n.className || n.tagName).slice(0, 3);
      const hdr = [...document.querySelectorAll('.header-inner > *')].filter(n => !hidden(n) && n.getBoundingClientRect().width).map(n => [n.className.split(' ')[0], n.getBoundingClientRect()]);
      const overlap = [];
      for (let i = 0; i < hdr.length; i++) for (let j = i + 1; j < hdr.length; j++) { const a = hdr[i][1], c = hdr[j][1]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) overlap.push(hdr[i][0] + '/' + hdr[j][0]); }
      const name = document.querySelector('.brand-name'), code = document.querySelector('.lang-switch .shop-lang-code'), pick = document.querySelector('.lang-switch .shop-lang');
      const cr = code && code.getBoundingClientRect(), pr = pick && pick.getBoundingClientRect();
      return { side: document.documentElement.scrollWidth - W, out, tiny, overlap,
        nameCut: name ? name.scrollWidth > name.clientWidth + 1 : false,
        codeShown: !!(code && cr.width), codeText: code ? code.textContent : '', pickCovers: !!(pick && cr && cr.width && pr.left <= cr.left + 1 && pr.right >= cr.right - 1 && getComputedStyle(pick).opacity === '0'),
        pickShown: !!(pick && pr.width && getComputedStyle(pick).opacity !== '0'),
        main: Math.round(document.querySelector('.header-inner').getBoundingClientRect().width / innerWidth * 100) };
    });
    const tag = `${lang} ${page} ${w}px`;
    ok(!errs.length, tag + ': no script errors', errs[0]);
    ok(r.side <= 0, tag + ': no sideways scrolling', r.side + 'px');
    ok(!r.out.length, tag + ': nothing sticks out of the screen', r.out.join(', '));
    ok(!r.overlap.length, tag + ': header items do not overlap', r.overlap.join(', '));
    ok(!r.tiny.length, tag + ': no text under 11 px', r.tiny.join(', '));
    if (w <= 414) ok(!r.nameCut, tag + ': shop name not cut off');
    if (w < 600) ok(r.codeShown && r.pickCovers && r.codeText === lang.toUpperCase(), tag + ': short language badge, picker on top of it', r.codeText);
    else ok(r.pickShown && !r.codeShown, tag + ': full language picker');
    if (w >= 1920) ok(r.main >= 60, tag + ': page uses the wide screen', r.main + '% of the width');
    if (lang === 'en' && page === 'home' && [320, 768, 1440, 2560].includes(w)) await p.screenshot({ path: `${out}/responsive-home-${w}.png` });
    // the badge really opens the language picker: choosing a language from it switches the page
    if (lang === 'en' && page === 'post' && w === 375) {
      await Promise.all([p.waitForNavigation(), p.selectOption('.lang-switch .shop-lang', 'de')]); await p.waitForTimeout(600);
      ok(await p.evaluate(() => document.documentElement.lang === 'de' && document.querySelector('.shop-lang-code').textContent === 'DE'), 'phone: choosing Deutsch from the badge switches the page');
    }
    await ctx.close();
  }
  await b.close();
  console.log(`${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})();
