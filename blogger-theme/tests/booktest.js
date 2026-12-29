// Run: node blogger-theme/tests/booktest.js   (after: python3 scripts/build.py && python3 scripts/preview.py)
// Booking links in the theme: the "Book an appointment" button in the contact section, and a menu link
// to /p/booking.html (added by the owner in Layout > Main Menu) shown as a gold button, on desktop and in the phone menu.
const { chromium } = (() => { try { return require('playwright'); } catch (e) { return require('/opt/node-tools/node_modules/playwright'); } })();
const path = require('path'), fs = require('fs');
const PV = path.join(__dirname, '..', 'preview') + '/', SHOTS = path.join(__dirname, '..', '..', 'booking', 'preview');
const R = []; const ok = (c, m) => R.push((c ? 'PASS ' : 'FAIL ') + m);
// The owner's menu with the booking link added as a dropdown item under Contact (the recommended way:
// the main row is full, and an 8th main item would switch desktop to the hamburger menu).
const BASE = fs.readFileSync(PV + 'home.html', 'utf8');
const HOME = BASE.replace("<li><a href='#'>contact</a></li>", "<li><a href='#'>contact</a></li><li><a href='/p/booking.html'>_Book an appointment</a></li>");
// Or as a main item, if the owner makes room for it (here it takes the place of Our Services).
const HOME_MAIN = BASE.replace("<li><a href='#'>Our Services</a></li><li><a href='#'>_Client Interest Form</a></li>", "<li><a href='/p/booking.html'>Book now</a></li>");
if (HOME === BASE || HOME_MAIN === BASE) throw new Error('sample menu changed: update booktest.js');

(async () => {
  const opts = process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {};
  if (process.env.HTTPS_PROXY) opts.proxy = {server: process.env.HTTPS_PROXY};
  const b = await chromium.launch(opts);
  async function open(w, html) {
    const c = await b.newContext({viewport: {width: w, height: 900}, ignoreHTTPSErrors: true});
    await c.route(/youtube|google\.com\/maps|translate\.google|ytimg|googleusercontent|font-awesome|fontawesome/, r => r.fulfill({body: ''}));
    await c.route(/^https:\/\/eficc\.blogspot\.com\//, r => r.request().resourceType() === 'document' ? r.fulfill({contentType: 'text/html', body: html || HOME}) : r.fulfill({body: ''}));
    const p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://eficc.blogspot.com/', {waitUntil: 'networkidle', timeout: 60000});
    await p.waitForTimeout(600);
    return {c, p, errs};
  }

  {
    const {c, p, errs} = await open(1440);
    const cta = await p.evaluate(() => {
      const d = document.querySelector('#section-6 .efic-book-cta'), a = d && d.querySelector('a');
      if (!d) return null;
      const t = document.querySelector('#section-6 .contact-title').getBoundingClientRect(), r = a.getBoundingClientRect(), cs = getComputedStyle(a);
      return {href: a.getAttribute('href'), text: a.textContent, below: r.top >= t.bottom - 1, bg: cs.backgroundColor, color: cs.color, w: r.width, lead: d.querySelector('span').textContent};
    });
    ok(cta && cta.href === '/p/booking.html' && /Book an appointment/.test(cta.text), 'contact section has a "Book an appointment" button to /p/booking.html');
    ok(cta && cta.below && cta.bg === 'rgb(231, 177, 101)' && cta.color === 'rgb(20, 33, 61)', 'button sits under "Get in Touch", gold with navy text');
    ok(cta && /Prefer to talk it through/.test(cta.lead), 'with the line "Prefer to talk it through?"');
    const tr = await p.evaluate(() => {
      const a = document.querySelector('#section-6 .efic-book-cta .efic-track-link'), b = document.querySelector('#section-6 .efic-book-cta .efic-btn');
      if (!a) return null;
      const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(), cs = getComputedStyle(a);
      return {href: a.getAttribute('href'), text: a.textContent, below: r.top >= q.bottom - 1, color: cs.color, line: cs.textDecorationLine, lineColor: cs.textDecorationColor};
    });
    ok(tr && tr.href === '/p/track.html' && tr.text === 'Already a client? Track your order', 'contact section has "Already a client? Track your order" to /p/track.html');
    ok(tr && tr.below && tr.color === 'rgb(20, 33, 61)' && /underline/.test(tr.line) && tr.lineColor === 'rgb(231, 177, 101)', 'on its own line under the button, navy text with a gold underline');
    await p.evaluate(() => document.getElementById('section-6').scrollIntoView());
    await p.waitForTimeout(300);
    const y = await p.$eval('#section-6', e => e.getBoundingClientRect().top + window.scrollY);
    await p.screenshot({path: path.join(SHOTS, 'theme-contact-button.png'), clip: {x: 0, y, width: 1440, height: 330}, fullPage: true});
    ok(!(await p.evaluate(() => document.documentElement.classList.contains('menu-overflow'))), 'with the dropdown item the desktop menu stays on one row at 1440px');
    const contact = await p.$$eval('#menu ul#nav1 > li', l => l.findIndex(x => /^contact/i.test(x.textContent.trim())));
    await p.hover(`#menu ul#nav1 > li:nth-child(${contact + 1}) > a`);
    await p.waitForTimeout(400);
    const dd = await p.evaluate(() => {
      const a = document.querySelector("#menu ul#nav1 > li > ul > li a[href*='/p/booking']");
      if (!a) return null;
      const r = a.getBoundingClientRect(), cs = getComputedStyle(a);
      return {text: a.textContent.trim(), color: cs.color, weight: cs.fontWeight, shown: r.height > 0, parent: a.closest('#nav1 > li').firstElementChild.textContent.trim()};
    });
    ok(dd && dd.text === 'Book an appointment' && /contact/i.test(dd.parent) && dd.shown, '"_Book an appointment" shows in the dropdown under Contact');
    ok(dd && dd.color === 'rgb(231, 177, 101)' && +dd.weight >= 700, 'the dropdown item is gold and bold (on navy)');
    await p.screenshot({path: path.join(SHOTS, 'theme-menu-dropdown.png'), clip: {x: 700, y: 0, width: 740, height: 220}});
    const others = await p.$$eval('#menu ul#nav1 > li > ul > li a', l => l.filter(x => !/booking/.test(x.getAttribute('href'))).map(x => getComputedStyle(x).color));
    ok(others.length > 3 && others.every(c => c !== 'rgb(231, 177, 101)'), 'other dropdown items are unchanged');
    ok(!errs.length, 'no JavaScript errors ' + errs.join(' | '));
    await c.close();
  }
  {
    const {c, p, errs} = await open(1440, HOME_MAIN);
    const m = await p.evaluate(() => {
      const a = [...document.querySelectorAll('#menu ul#nav1 > li > a')].find(x => /\/p\/booking/.test(x.getAttribute('href')));
      if (!a) return null;
      const pill = getComputedStyle(a, ':before'), r = a.getBoundingClientRect(), bar = document.querySelector('.tm-menu').getBoundingClientRect();
      return {bg: pill.backgroundColor, color: getComputedStyle(a).color, h: parseFloat(pill.height), inBar: r.height > 0 && r.top >= bar.top - 1 && r.bottom <= bar.bottom + 1,
        oneRow: !document.documentElement.classList.contains('menu-overflow'), others: [...document.querySelectorAll('#menu ul#nav1 > li > a')].filter(x => x !== a).every(x => getComputedStyle(x, ':before').backgroundColor !== 'rgb(231, 177, 101)')};
    });
    ok(m && m.bg === 'rgb(231, 177, 101)' && m.color === 'rgb(20, 33, 61)' && m.h === 40, 'as a main item: a gold button with navy text');
    ok(m && m.inBar && m.oneRow && m.others, 'it fits the bar, the menu stays on one row, other items unchanged');
    await p.screenshot({path: path.join(SHOTS, 'theme-menu-button.png'), clip: {x: 0, y: 0, width: 1440, height: 76}});
    ok(!errs.length, 'main item: no JavaScript errors ' + errs.join(' | '));
    await c.close();
  }
  {
    const {c, p, errs} = await open(390);
    await p.click('.slicknav_btn').catch(() => {});
    await p.waitForTimeout(500);
    const m = await p.evaluate(() => {
      const a = [...document.querySelectorAll('.slicknav_nav a')].find(x => /\/p\/booking/.test(x.getAttribute('href')));
      return a ? {color: getComputedStyle(a).color, weight: getComputedStyle(a).fontWeight} : null;
    });
    ok(m && m.color === 'rgb(231, 177, 101)' && +m.weight >= 700, 'phone menu: the booking link is gold and bold');
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(w[0] <= w[1], 'phone: no sideways scrolling');
    const cta = await p.$eval('#section-6 .efic-book-cta a', a => a.getBoundingClientRect().width);
    ok(cta > 200 && cta <= 300, 'phone: button is wide and easy to tap (' + Math.round(cta) + 'px)');
    ok(!errs.length, 'phone: no JavaScript errors ' + errs.join(' | '));
    await c.close();
  }
  await b.close();
  const fails = R.filter(x => x.startsWith('FAIL'));
  console.log(R.join('\n'));
  console.log(`\n${R.length - fails.length}/${R.length} passed`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
