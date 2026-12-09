// Downloads real API answers once and stores them (trimmed) in tests/fixtures/fixtures.json.gz.
// The test mock serves them to UrlFetchApp, so the tests run the real parsers on real answers.
const fs = require('fs'), vm = require('vm'), zlib = require('zlib'), { execFileSync } = require('child_process');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../src/01_constants.gs', 'utf8') + '\nthis.I=INDICATORS;this.C=COUNTRIES;this.B=BUSINESSES;this.CT=CT_CODES;', ctx);
const get = (url) => { for (let i = 0; i < 4; i++) { try { return execFileSync('curl', ['-s', '-m', '90', url], { maxBuffer: 1 << 28 }).toString(); } catch (e) {} } return ''; };
const out = {};
const isos = ctx.C.map(c => c[0]).join(';');
for (const ind of ctx.I.filter(i => i.src === 'WB' || i.src === 'WGI')) {
  const url = `https://api.worldbank.org/v2/country/${isos}/indicator/${ind.code}?format=json&per_page=5000&date=2000:2026` + (ind.src === 'WGI' ? '&source=3' : '');
  let t = '';
  for (let k = 0; k < 4 && !t; k++) { t = get(url).replace(/^﻿/, ''); try { const j = JSON.parse(t); if (!Array.isArray(j) || !j[1]) t = ''; } catch (e) { t = ''; } }
  if (!t) { console.log('FAILED', ind.code); continue; }
  const j = JSON.parse(t);
  j[1] = j[1].filter(r => r.value !== null).map(r => ({ countryiso3code: r.countryiso3code, date: r.date, value: r.value }));
  out['WB|' + ind.code] = JSON.stringify(j);
  console.log(ind.code, j[1].length);
}
const slugs = [...new Set(ctx.I.filter(i => i.src === 'OWID').map(i => i.code))];
const af = new Set(ctx.C.map(c => c[0]));
for (const s of slugs) {
  const t = get(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`);
  const lines = t.split('\n');
  const keep = [lines[0]].concat(lines.slice(1).filter(l => { const p = l.split(','); return af.has(p[1]) && Number(p[2]) >= 1995 || p[0] === 'France'; }));
  out['OWID|' + s] = keep.join('\n');
  console.log(s, keep.length);
}
const codes = Object.keys(ctx.CT).join(',');
for (let y = 2025; y >= 2022; y--) {
  for (let g = 0; g < 6; g++) {
    const list = ctx.C.slice(g * 9, (g + 1) * 9);
    const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=${list.map(c => c[2]).join(',')}&period=${y}&partnerCode=0&partner2Code=0&cmdCode=${codes}&flowCode=M&customsCode=C00&motCode=0&includeDesc=false`;
    let t = get(url);
    let j = null; try { j = JSON.parse(t); } catch (e) {}
    if (!j || !j.data) { execFileSync('sleep', ['3']); t = get(url); try { j = JSON.parse(t); } catch (e) {} }
    console.log('CT', y, g, j && j.data ? j.data.length : 'ERR ' + t.slice(0, 120));
    if (j && j.data) { j.data = j.data.map(r => ({ reporterCode: r.reporterCode, cmdCode: r.cmdCode, flowCode: r.flowCode, partnerCode: r.partnerCode, partner2Code: r.partner2Code, customsCode: r.customsCode, motCode: r.motCode, primaryValue: r.primaryValue })); out[`CT|${y}|${list[0][2]}`] = JSON.stringify(j); }
    execFileSync('sleep', ['1.5']);
  }
}
fs.writeFileSync(__dirname + '/fixtures/fixtures.json.gz', zlib.gzipSync(JSON.stringify(out)));
console.log('saved', Object.keys(out).length, 'answers');
