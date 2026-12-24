// High-resolution export of the launch posters, with the brand fonts from fonts/.
//   node afrokauf-brand/render_launch_poster.js <out folder> <file.svg> [more.svg ...]
// A4 files (width in mm) -> PNG at 300 dpi (2480 x 3508) + vector PDF for printing.
// Pixel files -> PNG at 2x (e.g. 2160 x 2700).
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const FONTS = path.join(__dirname, 'fonts');
const face = (w, f) => `@font-face{font-family:'Bricolage Grotesque';font-weight:${w};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')})}`;
const css = face(400, 'BricolageGrotesque-Regular.ttf') + face(600, 'BricolageGrotesque-SemiBold.ttf') + face(800, 'BricolageGrotesque-ExtraBold.ttf');
(async () => {
  const [out, ...files] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const f of files) {
    const svg = fs.readFileSync(f, 'utf8').replace(/^<\?xml[^>]*>/, '');
    const mm = /width="[\d.]+mm"/.test(svg);
    const w = +svg.match(/width="([\d.]+)/)[1], h = +svg.match(/height="([\d.]+)/)[1];
    const pw = mm ? Math.round(w / 25.4 * 300) : w * 2, ph = mm ? Math.round(h / 25.4 * 300) : h * 2;
    const base = path.join(out, path.basename(f, '.svg'));
    const html = (sw, sh) => `<!doctype html><html><head><style>${css}@page{size:${w}mm ${h}mm;margin:0}html,body{margin:0}svg{display:block;width:${sw};height:${sh}}</style></head><body>${svg}</body></html>`;
    const p = await b.newPage({ viewport: { width: pw, height: ph } });
    await p.setContent(html(pw + 'px', ph + 'px'));
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: base + (mm ? '-300dpi.png' : '@2x.png') }); console.log(base + (mm ? '-300dpi.png' : '@2x.png'));
    if (mm) {
      await p.setContent(html(w + 'mm', h + 'mm'));
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
      await p.pdf({ path: base + '.pdf', width: w + 'mm', height: h + 'mm', printBackground: true, pageRanges: '1' }); console.log(base + '.pdf');
    }
    await p.close();
  }
  await b.close();
})();
