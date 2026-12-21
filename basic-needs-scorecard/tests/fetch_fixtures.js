// Downloads real API answers once and stores them (trimmed) in tests/fixtures/fixtures.json.gz.
// The test mock serves them to UrlFetchApp, so the tests run the real parsers on real answers.
const fs = require('fs'), vm = require('vm'), zlib = require('zlib'), { execFileSync } = require('child_process');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(['01_constants', '02_util', '04_data', '086_growth', '087_ladder'].map(f => fs.readFileSync(__dirname + '/../src/' + f + '.gs', 'utf8')).join('\n') +
  '\nthis.LC=ladderCodes_();this.LY=ladderYears_();this.LPER=LADDER_CODES_PER_CALL;this.ladderUrl_=ladderUrl_;this.ladderMirrorUrl_=ladderMirrorUrl_;this.LMPER=LADDER_MIRROR_CODES;this.GWB=GROWTH_WB;this.IMFU=[IMF_GROWTH_URL,IMF_NAMES_URL];' +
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

// ---- Growth: the IMF file and names, and the World Bank figures of every country (newest value) ----
if (want('imf')) {
  ctx.IMFU.forEach((u, i) => { const t = get(u); try { JSON.parse(t); out['IMF|' + (i ? 'names' : 'growth')] = t; console.log('IMF', i, t.length); } catch (e) { console.log('IMF FAILED', u, t.slice(0, 80)); } });
}
if (want('wbg')) {
  for (const w of ctx.GWB) {
    const url = `https://api.worldbank.org/v2/country/all/indicator/${w.code}?format=json&mrnev=1&per_page=1000`;
    let t = '';
    for (let k = 0; k < 6 && !t; k++) { t = get(url).replace(/^﻿/, ''); try { const j = JSON.parse(t); if (!Array.isArray(j) || !j[1]) t = ''; } catch (e) { t = ''; } if (!t) execFileSync('sleep', ['5']); }
    if (!t) { console.log('FAILED growth', w.code); continue; }
    const j = JSON.parse(t);
    j[1] = j[1].filter(r => r.value !== null).map(r => ({ countryiso3code: r.countryiso3code, date: r.date, value: r.value }));
    out['WBB|' + w.code] = JSON.stringify(j);
    console.log('growth', w.code, j[1].length);
  }
}
// ---- Value ladders: exports of every country, 3 product codes per call (split further at the 500-row limit) ----
if (want('ctx')) {
  for (const y of ctx.LY) {
    const queue = [];
    for (let k = 0; k < ctx.LC.length; k += ctx.LPER) queue.push(ctx.LC.slice(k, k + ctx.LPER));
    while (queue.length) {
      const codes = queue.shift();
      const url = ctx.ladderUrl_(y, codes, '');
      let j = null;
      for (let k = 0; k < 5 && !(j && j.data); k++) { try { j = JSON.parse(get(url)); } catch (e) { j = null; } if (!(j && j.data)) execFileSync('sleep', [String(3 + 4 * k)]); }
      execFileSync('sleep', ['1.3']);
      if (!j || !j.data) { console.log('CTX FAILED', y, codes.join(',')); continue; }
      if (j.data.length >= 500 && codes.length > 1) { const h = Math.ceil(codes.length / 2); queue.unshift(codes.slice(h)); queue.unshift(codes.slice(0, h)); continue; }
      j.data = j.data.map(r => ({ reporterCode: r.reporterCode, reporterISO: r.reporterISO, reporterDesc: r.reporterDesc, cmdCode: r.cmdCode, flowCode: r.flowCode, partnerCode: r.partnerCode,
        partner2Code: r.partner2Code, customsCode: r.customsCode, motCode: r.motCode, primaryValue: r.primaryValue, netWgt: r.netWgt }));
      out['CTX|' + y + '|' + codes.join(',')] = JSON.stringify(j);
      console.log('CTX', y, codes.join(','), j.data.length);
    }
  }
}

// ---- Value ladders, mirror figures: imports from the African countries that reported no exports that year ----
if (want('ctm')) {
  for (const y of ctx.LY) {
    const have = new Set();
    Object.keys(out).filter(k => k.indexOf('CTX|' + y + '|') === 0).forEach(k => JSON.parse(out[k]).data.forEach(r => {
      if (r.flowCode === 'X' && Number(r.partnerCode) === 0 && r.primaryValue > 0 && ctx.LC.includes(String(r.cmdCode))) have.add(Number(r.reporterCode)); }));
    const partners = ctx.C.filter(c => !have.has(Number(c[2]))).map(c => c[2]);
    console.log('CTM', y, 'missing', partners.length);
    const queue = [];
    for (let k = 0; k < ctx.LC.length; k += ctx.LMPER) queue.push(ctx.LC.slice(k, k + ctx.LMPER));
    while (queue.length) {
      const codes = queue.shift();
      const url = ctx.ladderMirrorUrl_(y, codes, partners, '');
      let j = null;
      for (let k = 0; k < 5 && !(j && j.data); k++) { try { j = JSON.parse(get(url)); } catch (e) { j = null; } if (!(j && j.data)) execFileSync('sleep', [String(3 + 4 * k)]); }
      execFileSync('sleep', ['1.3']);
      if (!j || !j.data) { console.log('CTM FAILED', y, codes.join(',')); continue; }
      if (j.data.length >= 500 && codes.length > 1) { const h = Math.ceil(codes.length / 2); queue.unshift(codes.slice(h)); queue.unshift(codes.slice(0, h)); continue; }
      j.data = j.data.map(r => ({ reporterCode: r.reporterCode, partnerCode: r.partnerCode, cmdCode: r.cmdCode, flowCode: r.flowCode, partner2Code: r.partner2Code,
        customsCode: r.customsCode, motCode: r.motCode, primaryValue: r.primaryValue, netWgt: r.netWgt }));
      out['CTM|' + y + '|' + partners.join(',') + '|' + codes.join(',')] = JSON.stringify(j);
      console.log('CTM', y, codes.join(','), j.data.length);
    }
  }
}

// ---- Car imports, types, exports, sellers, scrap prices and the sellers' figures for silent countries; skills figures ----
if (want('car') || want('skills')) {
  const cx = { Utilities: { formatDate: () => '2026-12-09 12:00', sleep() {} }, Session: { getScriptTimeZone: () => 'GMT' } }; vm.createContext(cx);
  vm.runInContext(['01_constants', '02_util', '086_growth', '087_ladder', '088_cars', '089_skills'].map(f => fs.readFileSync(__dirname + '/../src/' + f + '.gs', 'utf8')).join('\n') +
    '\nthis.API={carYears_,carQueries_,carRequests_,carUrl_,carRowsFromApi_,carSlot_,SKILLS_WB,skillsUrl_};', cx);
  const A = cx.API;
  const canon = (u) => { const q = new URL(u).searchParams; return 'CC|' + q.get('flowCode') + '|' + q.get('period') + '|' + (q.get('reporterCode') || '') + '|' + (q.get('partnerCode') || '') + '|' + q.get('cmdCode'); };
  const trim = r => ({ reporterCode: r.reporterCode, reporterISO: r.reporterISO, reporterDesc: r.reporterDesc, partnerCode: r.partnerCode, partnerISO: r.partnerISO, partnerDesc: r.partnerDesc,
    cmdCode: r.cmdCode, flowCode: r.flowCode, partner2Code: r.partner2Code, customsCode: r.customsCode, motCode: r.motCode, primaryValue: r.primaryValue, netWgt: r.netWgt,
    qty: r.qty, qtyUnitAbbr: r.qtyUnitAbbr, altQty: r.altQty, altQtyUnitAbbr: r.altQtyUnitAbbr });
  const fetchOne = (p) => {           // the same splitting as fetchCarRows_
    const queue = [p], rows = [];
    while (queue.length) {
      const x = queue.shift(), url = A.carUrl_(x, '');
      let j = null;
      for (let k = 0; k < 5 && !(j && j.data); k++) { try { j = JSON.parse(get(url)); } catch (e) { j = null; } if (!(j && j.data)) execFileSync('sleep', [String(3 + 4 * k)]); }
      execFileSync('sleep', ['1.3']);
      if (!j || !j.data) { console.log('CAR FAILED', canon(url)); continue; }
      if (j.data.length >= 500) {
        const key = ['reporters', 'partners', 'codes'].find(k => x[k] && x[k].length > 1);
        if (key) {
          out[canon(url)] = JSON.stringify({ count: 500, data: Array.from({ length: 500 }, () => ({ primaryValue: 0 })) });
          const h = Math.ceil(x[key].length / 2), a = Object.assign({}, x), b = Object.assign({}, x); a[key] = x[key].slice(0, h); b[key] = x[key].slice(h);
          queue.unshift(b); queue.unshift(a); continue;
        }
      }
      j.data = j.data.map(trim);
      out[canon(url)] = JSON.stringify(j);
      rows.push(...j.data);
      console.log(canon(url).slice(0, 90), j.data.length);
    }
    return rows;
  };
  if (want('car')) for (const y of A.carYears_()) {
    let saved = [];
    A.carQueries_(y).forEach(q => {
      const reqs = A.carRequests_(q, saved);
      let api = [];
      reqs.forEach(p => { p.year = y; api = api.concat(fetchOne(p)); });
      const slot = A.carSlot_(q);
      saved = saved.filter(r => !slot(r)).concat(A.carRowsFromApi_(q, api));
    });
  }
  if (want('skills')) for (const w of A.SKILLS_WB) {
    const url = A.skillsUrl_(w.code);
    let t = '';
    for (let k = 0; k < 4 && !t; k++) { t = get(url).replace(/^﻿/, ''); try { const j = JSON.parse(t); if (!Array.isArray(j) || !j[1]) t = ''; } catch (e) { t = ''; } }
    if (!t) { console.log('FAILED skills', w.code); continue; }
    const j = JSON.parse(t);
    j[1] = j[1].filter(r => r.value !== null).map(r => ({ countryiso3code: r.countryiso3code, date: r.date, value: r.value }));
    out['WBB|' + w.code] = JSON.stringify(j);
    console.log('skills', w.code, j[1].length);
  }
}

// ---- Economy: IMF files (history and forecasts), World Bank figures for every country since 1995, the World Bank country list ----
if (want('econ')) {
  const cx = { Utilities: { formatDate: () => '2026-12-09 12:00', sleep() {} }, Session: { getScriptTimeZone: () => 'GMT' } }; vm.createContext(cx);
  vm.runInContext(['01_constants', '02_util', '086_growth', '089a_econ'].map(f => fs.readFileSync(__dirname + '/../src/' + f + '.gs', 'utf8')).join('\n') +
    '\nthis.API={ECON_FIGS,econImfUrl_,econWbUrl_,ECON_META_URL};', cx);
  const A = cx.API;
  const tryGet = (url, ok) => { for (let k = 0; k < 6; k++) { const t = get(url).replace(/^\uFEFF/, ''); try { const j = JSON.parse(t); if (ok(j)) return j; } catch (e) {} execFileSync('sleep', ['3']); } return null; };
  for (const f of A.ECON_FIGS) {
    if (f.src === 'IMF') {
      const j = tryGet(A.econImfUrl_(f.code), j => j && j.values);
      if (!j) { console.log('FAILED econ', f.code); continue; }
      out['IMF|' + f.code] = JSON.stringify({ values: j.values });
      console.log('econ IMF', f.code, Object.keys(j.values[f.code]).length);
    } else {
      const j = tryGet(A.econWbUrl_(f.code), j => Array.isArray(j) && Array.isArray(j[1]));
      if (!j) { console.log('FAILED econ', f.code); continue; }
      j[1] = j[1].filter(r => r.value !== null).map(r => ({ countryiso3code: r.countryiso3code, date: r.date, value: r.value }));
      out['WBH|' + f.code] = JSON.stringify(j);
      console.log('econ WB', f.code, j[1].length);
    }
  }
  const meta = tryGet(A.ECON_META_URL, j => Array.isArray(j) && Array.isArray(j[1]));
  if (meta) { meta[1] = meta[1].map(c => ({ id: c.id, name: c.name, region: { id: c.region.id, value: c.region.value }, incomeLevel: { id: c.incomeLevel.id } })); out.WBMETA = JSON.stringify(meta); console.log('econ country list', meta[1].length); }
}

fs.writeFileSync(__dirname + '/fixtures/fixtures.json.gz', zlib.gzipSync(JSON.stringify(out)));
console.log('saved', Object.keys(out).length, 'answers');
