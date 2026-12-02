// "Founding member" badge (square, for door, WhatsApp, Instagram) in English, German and French.
//   node afrokauf-brand/pitch/make_founding_badge.js <out folder>
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..'), OUT = process.argv[2] || '.';
const font = f => 'data:font/ttf;base64,' + fs.readFileSync(path.join(ROOT, 'afrokauf-live/fonts', f)).toString('base64');
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'afrokauf-brand/exports/logo/afrokauf-verbund-reverse.png')).toString('base64');
const T = { en: ['FOUNDING MEMBER', 'of the AfroKauf Verbund', 'Together we own our future'],
            de: ['GRÜNDUNGSMITGLIED', 'im AfroKauf Verbund', 'Gemeinsam gestalten wir unsere Zukunft'],
            fr: ['MEMBRE FONDATEUR', 'de l’AfroKauf Verbund', 'Ensemble, nous possédons notre avenir'] };
const html = ([a, b, c]) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:P;font-weight:800;src:url(${font('Poppins-ExtraBold.ttf')})}
@font-face{font-family:P;font-weight:600;src:url(${font('Poppins-SemiBold.ttf')})}
*{margin:0;box-sizing:border-box}body{width:1080px;height:1080px;background:#0E4D3A;font-family:P,sans-serif;position:relative;overflow:hidden}
.ring{position:absolute;left:90px;top:90px;width:900px;height:900px;border-radius:50%;border:14px solid #E9A23B;box-shadow:inset 0 0 0 10px #0E4D3A,inset 0 0 0 16px #E9A23B55}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#FBF6EE}
.logo{width:560px;margin-bottom:46px}.a{font-weight:800;font-size:${a.length > 16 ? 56 : 62}px;color:#E9A23B;letter-spacing:2px;white-space:nowrap}
.b{font-weight:600;font-size:42px;margin-top:8px}.y{font-weight:800;font-size:60px;margin-top:30px;color:#FBF6EE}
.t{font-weight:600;font-size:30px;margin-top:22px;color:#CFE0D8;max-width:640px}
.stripe{position:absolute;left:0;right:0;bottom:0;height:26px;background:repeating-linear-gradient(90deg,#E9A23B 0 72px,#C4552D 72px 144px,#17644D 144px 216px,#F3E3C3 216px 236px)}
</style></head><body><div class="ring"></div><div class="c"><img class="logo" src="${logo}"><div class="a">${a}</div><div class="b">${b}</div><div class="y">2026</div><div class="t">${c}</div></div><div class="stripe"></div></body></html>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 2 });
  for (const [lang, t] of Object.entries(T)) {
    await p.setContent(html(t)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    const f = path.join(OUT, `AfroKauf - Founding member badge (${({ en: 'English', de: 'Deutsch', fr: 'Français' })[lang]}).png`);
    await p.screenshot({ path: f }); console.log(f);
  }
  await b.close();
})();
