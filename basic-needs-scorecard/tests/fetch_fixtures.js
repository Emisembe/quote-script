// Downloads real API answers once and stores them (trimmed) in tests/fixtures/fixtures.json.gz.
// The test mock serves them to UrlFetchApp, so the tests run the real parsers on real answers.
const fs = require('fs'), vm = require('vm'), zlib = require('zlib'), { execFileSync } = require('child_process');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../src/01_constants.gs', 'utf8') + '\n' + fs.readFileSync(__dirname + '/../src/04_data.gs', 'utf8') +
  '\nthis.I=INDICATORS;this.C=COUNTRIES;this.B=BUSINESSES;this.CT=CT_CODES;this.FOOD=FOOD_ITEMS;this.FAOE=FAO_ELEMENTS;this.supplierUrl_=supplierUrl_;', ctx);
const get = (url) => { for (let i = 0; i < 4; i++) { try { return execFileSync('curl', ['-s', '-m', '90', url], { maxBuffer: 1 << 28 }).toString(); } catch (e) {} } return ''; };
// node fetch_fixtures.js            -> everything
// node fetch_fixtures.js fao ctp    -> only the FAO zip and/or the supplier answers, merged into the existing file
const only = process.argv.slice(2);
const want = (k) => !only.length || only.includes(k);
const FIX = __dirname + '/fixtures/fixtures.json.gz';
const out = only.length && fs.existsSync(FIX) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(FIX))) : {};
if (want('wb') || want('wbnew') || want('wbb') || want('owid') || want('ct')) {
const isos = ctx.C.map(c => c[0]).join(';');
for (const ind of ctx.I.filter(i => (i.src === 'WB' || i.src === 'WGI') && (!only.length || only.includes('wb') || (only.includes('wbnew') && !out['WB|' + i.code])))) {
  const url = `https://api.worldbank.org/v2/country/${isos}/indicator/${ind.code}?format=json&per_page=5000&date=2000:2026` + (ind.src === 'WGI' ? '&source=3' : '');
  let t = '';
  for (let k = 0; k < 4 && !t; k++) { t = get(url).replace(/^﻿/, ''); try { const j = JSON.parse(t); if (!Array.isArray(j) || !j[1]) t = ''; } catch (e) { t = ''; } }
  if (!t) { console.log('FAILED', ind.code); continue; }
  const j = JSON.parse(t);
  j[1] = j[1].filter(r => r.value !== null).map(r => ({ countryiso3code: r.countryiso3code, date: r.date, value: r.value }));
  out['WB|' + ind.code] = JSON.stringify(j);
  console.log(ind.code, j[1].length);
}
// latest value of every country in the world (for the region medians on the Targets tab)
for (const ind of ctx.I.filter(i => (i.src === 'WB' || i.src === 'WGI') && (want('wbb') || (only.includes('wbnew') && !out['WBB|' + i.code])))) {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${ind.code}?format=json&mrnev=1&per_page=1000` + (ind.src === 'WGI' ? '&source=3' : '');
  let t = '';
  for (let k = 0; k < 4 && !t; k++) { t = get(url).replace(/^﻿/, ''); try { const j = JSON.parse(t); if (!Array.isArray(j) || !j[1]) t = ''; } catch (e) { t = ''; } }
  if (!t) { console.log('FAILED bench', ind.code); continue; }
  const j = JSON.parse(t);
  j[1] = j[1].filter(r => r.value !== null).map(r => ({ countryiso3code: r.countryiso3code, date: r.date, value: r.value }));
  out['WBB|' + ind.code] = JSON.stringify(j);
  console.log('bench', ind.code, j[1].length);
}
const slugs = [...new Set(ctx.I.filter(i => i.src === 'OWID').map(i => i.code))];
const af = new Set(ctx.C.map(c => c[0]));
for (const s of (want('owid') ? slugs : [])) {
  const t = get(`https://ourworldindata.org/grapher/${s}.csv?v=1&csvType=full&useColumnShortNames=true`);
  const lines = t.split('\n');
  // African countries from 1995; every other country (for the region medians) from 2010
  const keep = [lines[0]].concat(lines.slice(1).filter(l => { const p = l.split(','); const n = p.length; const y = Number(p[2]);
    return af.has(p[1]) ? y >= 1995 : (/^([A-Z]{3}|OWID_\w+)$/.test(p[1]) && y >= 2010); }));
  out['OWID|' + s] = keep.join('\n');
  console.log(s, keep.length);
}
const codes = Object.keys(ctx.CT).join(',');
for (let y = 2025; y >= (want('ct') ? 2022 : 2026); y--) {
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
}

// ---- FAO food balance sheets: the real Africa zip, cut down to the lines the workbook reads (plus some others) ----
if (want('fao')) {
  const dir = fs.mkdtempSync(require('os').tmpdir() + '/fao-');
  execFileSync('curl', ['-s', '-m', '300', '-o', dir + '/fbs.zip', 'https://bulks-faostat.fao.org/production/FoodBalanceSheets_E_Africa.zip']);
  execFileSync('unzip', ['-o', '-q', dir + '/fbs.zip', '-d', dir]);
  const items = new Set(ctx.FOOD.map(f => String(f.fao)).concat(['2501', '2901', '2680', '2948', '2949']));
  const els = new Set(Object.keys(ctx.FAOE).concat(['511', '664', '5142', '5301']));
  const cut = (file, keepRow) => {
    const lines = fs.readFileSync(dir + '/' + file, 'utf8').split('\n');
    const keep = [lines[0]].concat(lines.slice(1).filter(l => { const m = /^"\d+","[^"]*","([^"]*)","(\d+)","[^"]*","[^"]*","(\d+)"/.exec(l); return m && items.has(m[2]) && els.has(m[3]) && keepRow(m[1]); }));
    fs.writeFileSync(dir + '/small_' + file, keep.join('\n'));
    return keep.length;
  };
  console.log('FAO NOFLAG lines', cut('FoodBalanceSheets_E_Africa_NOFLAG.csv', () => true));
  console.log('FAO flag lines (Kenya only)', cut('FoodBalanceSheets_E_Africa.csv', n => n === 'Kenya'));
  const z = dir + '/small.zip';
  execFileSync('python3', ['-c', `import zipfile,sys
d=sys.argv[1]
with zipfile.ZipFile(d+'/small.zip','w',zipfile.ZIP_DEFLATED) as z:
  z.write(d+'/small_FoodBalanceSheets_E_Africa.csv','FoodBalanceSheets_E_Africa.csv')
  z.write(d+'/small_FoodBalanceSheets_E_Africa_NOFLAG.csv','FoodBalanceSheets_E_Africa_NOFLAG.csv')
  z.write(d+'/FoodBalanceSheets_E_AreaCodes.csv','FoodBalanceSheets_E_AreaCodes.csv')`, dir]);
  out['FAO|zip'] = fs.readFileSync(z).toString('base64');
  console.log('FAO zip bytes', fs.statSync(z).size);
}

// ---- Supplier countries: same splitting as the workbook (500-row limit), newest year each country reported ----
if (want('ctp')) {
  const latest = {};
  Object.keys(out).filter(k => /^CT\|/.test(k)).forEach(k => {
    const y = Number(k.split('|')[1]);
    JSON.parse(out[k]).data.forEach(r => { if (Number(r.partnerCode) === 0 && r.primaryValue > 0 && ctx.CT[r.cmdCode]) latest[r.reporterCode] = Math.max(latest[r.reporterCode] || 0, y); });
  });
  let calls = 0;
  for (const c of ctx.C) {
    const year = latest[c[2]];
    if (!year) { console.log('CTP', c[0], 'no import year'); continue; }
    const queue = [Object.keys(ctx.CT)];
    while (queue.length) {
      const codes = queue.shift();
      const url = ctx.supplierUrl_(c[2], year, codes, '');
      let j = null;
      for (let k = 0; k < 5 && !(j && j.data); k++) {
        try { j = JSON.parse(get(url)); } catch (e) { j = null; }
        if (!(j && j.data)) execFileSync('sleep', [String(3 + 4 * k)]);
      }
      calls++;
      execFileSync('sleep', ['1.3']);
      if (!j || !j.data) { console.log('CTP FAILED', c[0], codes.length); continue; }
      if (j.data.length >= 500 && codes.length > 1) { const h = Math.ceil(codes.length / 2); queue.unshift(codes.slice(h)); queue.unshift(codes.slice(0, h)); continue; }
      j.data = j.data.map(r => ({ cmdCode: r.cmdCode, flowCode: r.flowCode, partnerCode: r.partnerCode, partnerISO: r.partnerISO, partnerDesc: r.partnerDesc, partner2Code: r.partner2Code, primaryValue: r.primaryValue, netWgt: r.netWgt }));
      out['CTP|' + c[2] + '|' + year + '|' + codes.join(',')] = JSON.stringify(j);
    }
    console.log('CTP', c[0], year, 'calls so far', calls);
  }
}

fs.writeFileSync(__dirname + '/fixtures/fixtures.json.gz', zlib.gzipSync(JSON.stringify(out)));
console.log('saved', Object.keys(out).length, 'answers');
