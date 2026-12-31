// Export SVG templates to PNG with the brand fonts (Bricolage Grotesque from fonts/), like Inkscape's PNG export.
//   node afrokauf-brand/render_svg_png.js <out folder> <file.svg> [more.svg ...]
//   SCALE=2 node ...   -> double size (sharper on phones and retina screens); the file name gets @2x
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const FONTS = path.join(__dirname, 'fonts');
const face = (w, f) => `@font-face{font-family:'Bricolage Grotesque';font-weight:${w};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(FONTS, f)).toString('base64')})}`;
const SCALE = +(process.env.SCALE || 1);
const css = face(400, 'BricolageGrotesque-Regular.ttf') + face(600, 'BricolageGrotesque-SemiBold.ttf') + face(800, 'BricolageGrotesque-ExtraBold.ttf');
(async () => {
  const [out, ...files] = process.argv.slice(2);
  const b = await chromium.launch();
  for (const f of files) {
    const svg = fs.readFileSync(f, 'utf8').replace(/^<\?xml[^>]*>/, '');
    const w = Math.floor(+svg.match(/width="([\d.]+)/)[1]), h = Math.floor(+svg.match(/height="([\d.]+)/)[1]); // whole pixels; floor so no white edge
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: SCALE });
    await p.setContent(`<!doctype html><html><head><style>${css}html,body{margin:0}svg{display:block}</style></head><body>${svg}</body></html>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    const dest = path.join(out, path.basename(f).replace(/\.svg$/, SCALE > 1 ? '@' + SCALE + 'x.png' : '.png'));
    await p.screenshot({ path: dest }); await p.close(); console.log(dest);
  }
  await b.close();
})();
