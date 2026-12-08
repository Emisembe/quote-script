// Render line icons (SVG strings) to transparent 512 px PNGs for the decks.
//   node render_icons.js <icons.json> <out folder>     icons.json = [{"name": "shop-cream", "svg": "<svg ...>"}, ...]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
(async () => {
  const [json, out] = process.argv.slice(2);
  const icons = JSON.parse(fs.readFileSync(json, 'utf8'));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 2 });
  for (const ic of icons) {
    await p.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:256px;height:256px}</style></head><body>${ic.svg}</body></html>`);
    await p.screenshot({ path: path.join(out, ic.name + '.png'), omitBackground: true });
  }
  await b.close();
})();
