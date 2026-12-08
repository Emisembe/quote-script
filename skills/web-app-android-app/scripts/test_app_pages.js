// Tests a generated app's own screens (connect + offline) in Chromium with a simulated bridge, and saves screenshots.
// There is no Android emulator in most cloud containers: this checks the pages; test the APK itself on a real phone.
//   node scripts/test_app_pages.js <generated project folder> <screenshot folder>
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const [PROJ, OUT] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(path.join(PROJ, 'app.json'), 'utf8')), NAME = cfg.bridge || 'AppBridge';
const AS = path.join(PROJ, 'app/src/main/assets');
const GOOD = 'https://script.google.com/macros/s/AKfycbx1234567890abcdefghijKLMNOP/exec';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const BRIDGE = `(() => { window.__sent = []; window.__answer = window.__answer || {};
  window['${NAME}'] = { onmessage: null, postMessage(s) { const m = JSON.parse(s); window.__sent.push(m);
    const f = window.__answer[m.cmd]; if (f) setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(Object.assign({ id: m.id }, f(m))) }), 30); } }; })();`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(`window.__answer = { scan: () => ({ ok: true, text: '${GOOD}' }), info: () => ({ ok: true, fixed: false }),
    connect: m => /\\/exec$/.test(m.url) ? { ok: true } : { ok: false, error: 'WRONG ADDRESS' } };` + BRIDGE);
  await page.route('**/*', r => { const f = path.join(AS, new URL(r.request().url()).pathname.replace('/assets/', ''));
    r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  await page.goto('https://appassets.androidplatform.net/assets/connect.html');
  await page.screenshot({ path: path.join(OUT, 'connect.png') });
  ok(!/\{\{/.test(await page.content()), 'connect screen: no placeholders left');
  await page.fill('#url', 'https://example.com'); await page.click('#go'); await page.waitForTimeout(150);
  ok(/WRONG ADDRESS/.test(await page.textContent('#msg')), 'connect screen: a wrong address shows the app\'s message');
  await page.click('#scan'); await page.waitForTimeout(200);
  const sent = await page.evaluate(() => window.__sent);
  ok(sent.some(m => m.cmd === 'scan' && m.qr === true) && sent.some(m => m.cmd === 'connect' && m.url === GOOD), 'scan QR, then connect with the scanned address');
  await page.goto('https://appassets.androidplatform.net/assets/offline.html');
  page.on('dialog', d => d.accept());
  await page.click('#retry'); await page.click('#change'); await page.waitForTimeout(100);
  const cmds = await page.evaluate(() => window.__sent.map(m => m.cmd));
  ok(cmds.includes('retry') && cmds.includes('disconnect'), 'offline screen: Try again and Change');
  await page.screenshot({ path: path.join(OUT, 'offline.png') });
  ok(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
