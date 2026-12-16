// Browser test: the real pages in Chromium, with google.script.run routed to
// the real server code running on the fakes. Usage: node tests/e2e.js [outDir]
'use strict';
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const { makeContext } = require('./gas-fakes');

const SRC = path.join(__dirname, '..', 'apps-script');
const OUT = process.argv[2] || __dirname;
// Stands in for google.script.run inside the page; calls the server code through window.__gas.
const SHIM = `
      function runner(ok, fail) {
        return new Proxy({}, { get(_, name) {
          if (name === 'withSuccessHandler') return h => runner(h, fail);
          if (name === 'withFailureHandler') return h => runner(ok, h);
          return function () {
            window.__gas(name, JSON.stringify(Array.from(arguments))).then(r => {
              r = JSON.parse(r);
              if (r.ok) ok && ok(r.v); else fail && fail(new Error(r.e));
            });
          };
        } });
      }
      window.google = { script: { run: runner(null, null) } };
    `;

(async () => {
  const T = makeContext(SRC, { prompts: ['Harvest Savings Cooperative', 'UGX', 'Grace Manager', 'grace@example.org'] });
  const G = T.ctx;
  G.setupSystem();
  G.setSetting_('SUPPORT_PHONE', '+256700000000');
  G.setSetting_('SUPPORT_WHATSAPP', '256700000000');
  const alert = T.uiAlerts.find(a => a.indexOf('Staff ID:') !== -1);
  const mgr = { id: /Staff ID:\s+(\S+)/.exec(alert)[1], pin: /PIN:\s+(\d{6})/.exec(alert)[1] };

  const browser = await chromium.launch();
  const errors = [];
  async function open(params, scale) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: scale || 1, hasTouch: false });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.exposeFunction('__gas', (fn, argsJson) => {
      try { return JSON.stringify({ ok: true, v: G[fn].apply(null, JSON.parse(argsJson)) }); }
      catch (e) { return JSON.stringify({ ok: false, e: e.message }); }
    });
    const html = G.doGet({ parameter: params }).getContent().replace('<head>', '<head><script>(function(){' + SHIM + '})();</script>');
    await page.setContent(html, { waitUntil: 'load' });
    return page;
  }
  const shot = (page, name, full) => page.screenshot({ path: path.join(OUT, name), fullPage: !!full });

  // ---- member: apply ----
  const p = await open({}, 2);
  await shot(p, '01-home.png', true);
  await p.click('text=Apply to join');
  const f = { fullName: 'Amina Nakato', dob: '1990-04-12', nationalId: 'CM900412', phone: '+256700000001',
    email: 'amina@example.org', address: 'Plot 4, Kampala Road' };
  await p.click('#btnNext');
  assert.ok(await p.isVisible('#applyMsg.show'), 'empty step 1 is refused');
  for (const k in f) await p.fill('#f_' + k, f[k]);
  await shot(p, '02-apply-step1.png', true);
  await p.click('#btnNext');
  await p.fill('#f_occupation', 'Trader'); await p.fill('#f_income', '1200000');
  await p.fill('#f_kin', 'John Nakato'); await p.fill('#f_kinPhone', '+256700000002');
  await p.click('#btnNext');
  await p.waitForSelector('#c_rules', { timeout: 5000 });
  assert.ok((await p.textContent('#agreementBox')).indexOf('Amina Nakato') !== -1);
  await p.click('#btnNext');
  assert.ok(/tick every box/.test(await p.textContent('#applyMsg')), 'consents are required');
  for (const c of ['rules', 'followup', 'setoff', 'data', 'esign']) await p.check('#c_' + c);
  await shot(p, '03-apply-agreement.png', false);
  await p.click('#btnNext');

  // step 4: sign
  await p.fill('#f_signedName', 'Amina Nakato');
  const box = await p.locator('#sig').boundingBox();
  await p.mouse.move(box.x + 30, box.y + 120); await p.mouse.down();
  for (let i = 0; i <= 40; i++) await p.mouse.move(box.x + 30 + i * 7, box.y + 110 - Math.sin(i / 3) * 40 - i);
  await p.mouse.up();
  await p.mouse.move(box.x + 120, box.y + 60); await p.mouse.down(); await p.mouse.move(box.x + 160, box.y + 140, { steps: 8 }); await p.mouse.up();
  T.expireCache();
  await p.click('#btnCode');
  await p.waitForSelector('#codeMsg.show');
  const code = /code is (\d{6})/.exec(T.sent[T.sent.length - 1].body)[1];
  await p.fill('#f_code', code);
  await shot(p, '04-apply-sign.png', true);
  await p.click('#btnNext');
  await p.waitForSelector('#v-done:not(.hidden)', { timeout: 10000 });
  const ref = (await p.textContent('#doneRef')).trim();
  assert.ok(/^MEM-/.test(ref), 'reference shown: ' + ref);
  await shot(p, '05-apply-done.png', false);
  const sigFile = T.files[G.rows_('Agreements')[0]['Signature File']];
  console.log('signature PNG bytes:', sigFile.blob.bytes.length);
  const signed = T.files[G.rows_('Agreements')[0]['PDF File']].blob.getDataAsString();
  const view = await (await browser.newContext({ viewport: { width: 794, height: 600 } })).newPage();
  await view.setContent(signed, { waitUntil: 'load' });
  assert.ok(await view.$eval('.sig img', img => img.naturalWidth === 600), 'drawn signature shows in the signed agreement');
  await view.locator('.sig').screenshot({ path: path.join(OUT, '09-signed-signature.png') });

  // ---- staff: approve ----
  const s = await open({ page: 'staff' }, 2);
  await s.fill('#sId', mgr.id); await s.fill('#sPin', mgr.pin); await s.click('#btnLogin');
  await s.waitForSelector('.app-card');
  await shot(s, '06-staff-applications.png', true);
  s.on('dialog', d => d.accept());
  await s.click('.app-card button:has-text("Approve")');
  await s.waitForSelector('#mainMsg.show.ok');
  const pin = /PIN: (\d{6})/.exec(T.sent[T.sent.length - 1].body)[1];

  // ---- staff: exchange rates ----
  await s.click('#tab-rates');
  await s.waitForSelector('#ratesNow .empty');
  await s.fill('#rCur', 'usd'); await s.fill('#rRate', '3700'); await s.fill('#rFrom', '2026-01-01'); await s.fill('#rNote', 'Bank rate');
  await s.click('#btnRate'); await s.waitForSelector('#mainMsg.show.ok');
  assert.strictEqual(await s.inputValue('#rFrom'), new Date().toISOString().slice(0, 10), 'date resets to today after saving');
  await s.fill('#rCur', 'EUR'); await s.fill('#rRate', '4050.5'); await s.click('#btnRate');
  await s.waitForFunction(() => document.querySelectorAll('#ratesHist tr').length === 3);
  assert.ok((await s.textContent('#ratesNow')).indexOf('3,700 UGX') !== -1, 'current USD rate listed');
  assert.ok((await s.textContent('#ratesHist')).indexOf('Grace Manager') !== -1, 'history shows who set the rate');
  await shot(s, '10-staff-rates.png', true);

  // ---- member: account and calculator ----
  const m = G.findMember_(ref);
  const joined = new Date(); joined.setMonth(joined.getMonth() - 7);
  G.update_('Members', m._row, { 'Joined Date': joined });
  G.append_('Contributions', { 'Txn ID': 'TXN-1', 'Member ID': ref, 'Payment Date': new Date(), 'Amount': 100000, 'Type': 'Saving',
    'Status': 'Verified', 'Receipt No': '7F3A-91C2' });
  G.append_('Contributions', Object.assign({ 'Txn ID': 'TXN-2', 'Member ID': ref, 'Payment Date': new Date(), 'Type': 'Saving', 'Status': 'Pending' },
    G.convertPayment_(20, 'USD', new Date())));
  const a = await open({}, 2);
  await a.fill('#loginId', ref); await a.fill('#loginPin', pin); await a.click('#btnLogin');
  await a.waitForSelector('#v-account:not(.hidden)');
  await a.fill('#cAmount', '250000'); await a.fill('#cMonths', '12'); await a.click('#btnCalc');
  await a.waitForSelector('#calcOut table');
  assert.ok((await a.textContent('#calcOut')).indexOf('150,000.00') !== -1, 'guarantors needed shown');
  await shot(a, '07-account.png', true);
  assert.ok(await a.isVisible('#showInBox'), 'currency picker shown when rates exist');
  assert.ok((await a.textContent('#payments')).indexOf('paid USD 20.00 at 3,700') !== -1, 'foreign payment shows its locked rate');
  await a.selectOption('#showIn', 'USD');
  assert.strictEqual((await a.textContent('#tSavings')).trim(), '27.03', '100,000 UGX shown as USD');
  await a.locator('#v-account').screenshot({ path: path.join(OUT, '11-account-in-usd.png') });

  // icons render as SVG (no emoji, no missing glyphs)
  const iconCount = await a.locator('svg.icon use').count();
  assert.ok(iconCount > 10, 'icons present: ' + iconCount);

  assert.deepStrictEqual(errors, [], 'browser errors: ' + errors.join(' | '));
  await browser.close();
  console.log('e2e ok: applied, signed, approved, logged in, calculated. Screenshots in ' + OUT);
})().catch(e => { console.error('E2E FAILED:', e.message); process.exit(1); });
