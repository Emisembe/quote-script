// =====================================================================================
// VALUE LADDER: what a country earns by selling a raw material, and what the same goods are worth once
// processed. Each product is a ladder of HS codes from raw (bottom) to finished (top). UN Comtrade exports of
// every country in the world give the world price per kg of each step and Africa's share of each step.
// Context only: the ladders do not change the scores.
// =====================================================================================

// steps: codes (HS), stage, sp = SAMPLE world price US$ per kg, sw = SAMPLE world exports US$ billion, biz = the business at that step.
// up: the first processing step, with how many kg of it 1 kg of the raw step makes (used for "value lost one step up").
// grade: true for ores (for the text). For every product, raw that sells below the world price per kg is taken as lower grade, so the yield is lowered in proportion.
// producers: SAMPLE raw exports in thousand tonnes ("ISO3 kt ...").
var LADDERS = [
  { id: 'COCOA', name: 'Cocoa', producers: 'CIV 1800 GHA 600 CMR 280 NGA 300 TGO 40',
    up: { to: 1, yield: 0.8, text: '1 kg of cocoa beans makes about 0.8 kg of cocoa paste (ICCO conversion factor 1.25)' },
    note: 'Chocolate also contains sugar, milk and a brand: compare one step at a time instead of claiming the whole chocolate price.',
    steps: [
      { codes: ['1801'], name: 'Cocoa beans', stage: 'Raw', sp: 4.0, sw: 14 },
      { codes: ['1803'], name: 'Cocoa paste (liquor)', stage: 'Half-made', sp: 6.0, sw: 4, biz: 'Cocoa grinding: beans into paste, butter and powder, near the farms or the port' },
      { codes: ['1804'], name: 'Cocoa butter', stage: 'Half-made', sp: 8.0, sw: 6, biz: 'Pressing cocoa paste into butter (sold to chocolate and cosmetics makers)' },
      { codes: ['1805'], name: 'Cocoa powder', stage: 'Half-made', sp: 4.5, sw: 3, biz: 'Cocoa powder and cocoa drinks for local shops' },
      { codes: ['1806'], name: 'Chocolate and cocoa foods', stage: 'Finished', sp: 7.0, sw: 38, biz: 'Chocolate, spreads and cocoa drinks for African shops (import duty protects a local maker)' }] },
  { id: 'COFFEE', name: 'Coffee', producers: 'ETH 300 UGA 400 CIV 70 KEN 45 TZA 70',
    up: { to: 1, yield: 0.84, text: '1 kg of green coffee makes about 0.84 kg of roasted coffee (ICO conversion factor 1.19)' },
    note: 'Roasted coffee goes stale within months, so most roasting happens near the drinker. Exporting roasted or instant coffee needs strong brands and packaging.',
    steps: [
      { codes: ['090111'], name: 'Green coffee beans', stage: 'Raw', sp: 4.5, sw: 32 },
      { codes: ['090121'], name: 'Roasted coffee', stage: 'Half-made', sp: 12, sw: 16, biz: 'Coffee roasting and packing for hotels, supermarkets and export' },
      { codes: ['210111'], name: 'Instant coffee (extracts)', stage: 'Finished', sp: 14, sw: 8, biz: 'Instant coffee in sachets for African shops' }] },
  { id: 'TEA', name: 'Tea', producers: 'KEN 500 UGA 60 MWI 40 RWA 35 TZA 25',
    up: { to: 1, yield: 1, text: 'the same tea, blended and packed in boxes or tea bags' },
    note: 'Most African tea is sold in bulk at auction (Mombasa) and packed under foreign brands abroad.',
    steps: [
      { codes: ['090240'], name: 'Black tea in bulk (over 3 kg)', stage: 'Raw', sp: 2.8, sw: 4 },
      { codes: ['090230'], name: 'Black tea in packets (up to 3 kg)', stage: 'Finished', sp: 6, sw: 2.5, biz: 'Tea blending and packing (tea bags, local brands) for Africa and the Middle East' }] },
  { id: 'CASHEW', name: 'Cashew nuts', producers: 'CIV 900 GHA 200 TZA 250 NGA 250 BEN 200 GNB 200',
    up: { to: 1, yield: 0.25, text: '1 kg of raw cashew nuts gives about 0.25 kg of kernels' },
    note: 'Most African raw cashew nuts are shelled in Viet Nam and India. Shelling is a job-rich business (much hand work).',
    steps: [
      { codes: ['080131'], name: 'Raw cashew nuts (in shell)', stage: 'Raw', sp: 1.1, sw: 3 },
      { codes: ['080132'], name: 'Cashew kernels (shelled)', stage: 'Finished', sp: 6.5, sw: 5, biz: 'Cashew shelling and roasting (and cashew-shell oil from the waste)' }] },
  { id: 'COTTON', name: 'Cotton', producers: 'BEN 300 BFA 200 MLI 250 CIV 250 CMR 150 TCD 100 EGY 100 TZA 80',
    up: { to: 1, yield: 0.85, text: '1 kg of cotton fibre makes about 0.85 kg of yarn' },
    note: 'Africa also imports large amounts of used clothes and cheap new garments: see the textile recycling business.',
    steps: [
      { codes: ['5201'], name: 'Raw cotton fibre (lint)', stage: 'Raw', sp: 1.8, sw: 18 },
      { codes: ['5205'], name: 'Cotton yarn', stage: 'Half-made', sp: 3.2, sw: 12, biz: 'Spinning mills (cotton into yarn) near the cotton belt' },
      { codes: ['5208'], name: 'Woven cotton fabric', stage: 'Half-made', sp: 6, sw: 10, biz: 'Weaving and printing cloth (wax prints, uniforms)' },
      { codes: ['6109'], name: 'T-shirts and vests', stage: 'Finished', sp: 20, sw: 45, biz: 'Garment making for schools, uniforms, local brands and export (AGOA, EU duty-free access)' }] },
  { id: 'SESAME', name: 'Sesame', producers: 'SDN 400 NGA 300 TZA 200 ETH 150 BFA 150',
    up: { to: 1, yield: 0.45, text: '1 kg of sesame seed gives about 0.45 kg of oil (the press cake left over is also sold, and is not counted here)' },
    note: 'Japan, China and Korea buy most of the seed and press or roast it themselves.',
    steps: [
      { codes: ['120740'], name: 'Sesame seed', stage: 'Raw', sp: 1.6, sw: 3.5 },
      { codes: ['151550'], name: 'Sesame oil', stage: 'Finished', sp: 5, sw: 0.6, biz: 'Sesame cleaning, hulling and pressing (oil and tahini)' }] },
  { id: 'LEATHER', name: 'Hides and leather', producers: 'ETH 20 NGA 30 KEN 25 SDN 15 TZA 10',
    note: 'No weight conversion is used (a wet raw hide loses most of its weight when tanned): compare the price per kg and Africa\'s share at each step.',
    steps: [
      { codes: ['4101'], name: 'Raw cattle hides', stage: 'Raw', sp: 0.7, sw: 2 },
      { codes: ['4104'], name: 'Tanned cattle leather (wet blue)', stage: 'Half-made', sp: 3, sw: 4, biz: 'Tanneries (with water treatment: tanning pollutes)' },
      { codes: ['4107'], name: 'Finished leather', stage: 'Half-made', sp: 12, sw: 8, biz: 'Leather finishing for shoe and bag makers' },
      { codes: ['6403'], name: 'Leather shoes', stage: 'Finished', sp: 40, sw: 30, biz: 'Shoe and bag making (school shoes, safety boots, export)' }] },
  { id: 'TIMBER', name: 'Timber and wood', producers: 'GAB 500 CMR 800 COG 1000 MOZ 300 GNQ 300 CAF 200',
    up: { to: 1, yield: 0.45, text: '1 kg of logs gives about 0.45 kg of sawn wood (the rest is offcuts and sawdust)' },
    note: 'Several countries (Gabon since 2010) ban the export of logs to keep the sawing at home. Check that wood comes from legal, certified forests.',
    steps: [
      { codes: ['4403'], name: 'Logs (rough wood)', stage: 'Raw', sp: 0.25, sw: 18 },
      { codes: ['4407'], name: 'Sawn wood (planks and beams)', stage: 'Half-made', sp: 0.55, sw: 35, biz: 'Sawmills and wood drying (kilns)' },
      { codes: ['4412'], name: 'Plywood', stage: 'Half-made', sp: 0.8, sw: 12, biz: 'Plywood and board factories for building' },
      { codes: ['940360'], name: 'Wooden furniture', stage: 'Finished', sp: 3, sw: 25, biz: 'Furniture making for homes, schools, offices and hotels' }] },
  { id: 'RUBBER', name: 'Natural rubber', producers: 'CIV 1200 LBR 80 NGA 60 GHA 60 CMR 50',
    note: 'A car tyre is only about a quarter natural rubber (with steel, carbon black and chemicals), so no weight conversion is used: compare the price per kg and Africa\'s share.',
    steps: [
      { codes: ['4001'], name: 'Natural rubber', stage: 'Raw', sp: 1.6, sw: 15 },
      { codes: ['4015'], name: 'Rubber gloves and clothing', stage: 'Finished', sp: 4, sw: 12, biz: 'Medical and household rubber gloves (from latex)' },
      { codes: ['4011'], name: 'New tyres', stage: 'Finished', sp: 4, sw: 80, biz: 'Tyre retreading first; a tyre factory needs a big regional market' }] },
  { id: 'OIL', name: 'Crude oil', producers: 'NGA 70000 AGO 55000 LBY 50000 DZA 25000 COG 13000 GAB 9000 EGY 10000 TCD 6000',
    up: { to: 1, yield: 0.9, text: '1 kg of crude oil gives about 0.9 kg of petrol, diesel and other fuels' },
    note: 'Many oil exporters (Nigeria for years) import their petrol and diesel. Refineries are very expensive; a refinery margin is a few dollars a barrel.',
    steps: [
      { codes: ['2709'], name: 'Crude oil', stage: 'Raw', sp: 0.55, sw: 1200 },
      { codes: ['2710'], name: 'Petrol, diesel and other fuels', stage: 'Finished', sp: 0.8, sw: 900, biz: 'Refining, and fuel storage and distribution' }] },
  { id: 'ALU', name: 'Bauxite and aluminium', grade: true, producers: 'GIN 110000 GHA 1200 SLE 1000',
    up: { to: 1, yield: 0.4, text: 'about 2.5 kg of bauxite make 1 kg of alumina' },
    note: 'Turning alumina into aluminium needs huge amounts of cheap, steady electricity (hydropower).',
    steps: [
      { codes: ['2606'], name: 'Bauxite (aluminium ore)', stage: 'Raw', sp: 0.05, sw: 5 },
      { codes: ['281820'], name: 'Alumina', stage: 'Half-made', sp: 0.4, sw: 15, biz: 'An alumina refinery next to the bauxite mines' },
      { codes: ['7601'], name: 'Aluminium metal', stage: 'Half-made', sp: 2.4, sw: 60, biz: 'An aluminium smelter (where power is cheap)' },
      { codes: ['7606'], name: 'Aluminium sheets', stage: 'Finished', sp: 3.8, sw: 35, biz: 'Rolling mills: roofing sheets, cans, pots' }] },
  { id: 'COPPER', name: 'Copper', grade: true, producers: 'COD 1500 ZMB 600',
    up: { to: 1, yield: 0.27, text: 'copper ore concentrate is about a quarter copper: about 3.7 kg make 1 kg of refined copper' },
    note: 'The Copperbelt (DR Congo, Zambia) already refines much of its copper; the next steps are wire and cable.',
    steps: [
      { codes: ['2603'], name: 'Copper ore and concentrate', stage: 'Raw', sp: 2.5, sw: 80 },
      { codes: ['7403'], name: 'Refined copper', stage: 'Half-made', sp: 8.5, sw: 110, biz: 'Copper smelting and refining' },
      { codes: ['7408'], name: 'Copper wire', stage: 'Half-made', sp: 9.5, sw: 25, biz: 'Wire drawing' },
      { codes: ['8544'], name: 'Electric cables', stage: 'Finished', sp: 15, sw: 110, biz: 'Cable making for power grids, solar and buildings' }] },
  { id: 'COBALT', name: 'Cobalt', grade: true, producers: 'COD 400 ZMB 5 MAR 5 MDG 10',
    up: { to: 1, yield: 0.3, text: 'cobalt hydroxide from the mines holds about 30% cobalt' },
    note: 'DR Congo mines about three quarters of the world\'s cobalt; most is refined in China. Batteries also need lithium, nickel and graphite.',
    steps: [
      { codes: ['2605', '282200'], name: 'Cobalt ore and hydroxide', stage: 'Raw', sp: 12, sw: 4 },
      { codes: ['8105'], name: 'Cobalt metal', stage: 'Half-made', sp: 35, sw: 4, biz: 'Cobalt refining' },
      { codes: ['850760'], name: 'Lithium-ion batteries', stage: 'Finished', sp: 25, sw: 100, biz: 'Battery assembly (packs for solar, motorbikes and buses)' }] },
  { id: 'IRON', name: 'Iron ore and steel', grade: true, producers: 'ZAF 65000 MRT 13000 SLE 6000 LBR 5000',
    up: { to: 1, yield: 0.6, text: 'about 1.6 kg of iron ore make 1 kg of iron and steel' },
    note: 'Africa imports much of its steel (rods, sheets, pipes) while exporting ore.',
    steps: [
      { codes: ['2601'], name: 'Iron ore', stage: 'Raw', sp: 0.11, sw: 150 },
      { codes: ['7207'], name: 'Semi-finished steel (billets)', stage: 'Half-made', sp: 0.55, sw: 40, biz: 'Steel making (often from scrap with electric furnaces)' },
      { codes: ['7208'], name: 'Flat-rolled steel', stage: 'Finished', sp: 0.7, sw: 60, biz: 'Rolling mills: roofing sheets, rods for building' }] },
  { id: 'MANG', name: 'Manganese', grade: true, producers: 'ZAF 20000 GAB 7000 GHA 4000 CIV 1000',
    up: { to: 1, yield: 0.4, text: 'about 2.5 kg of manganese ore make 1 kg of ferro-manganese (less with low-grade ore)' },
    note: 'Ferro-manganese goes into every tonne of steel. Smelting needs a lot of electricity.',
    steps: [
      { codes: ['2602'], name: 'Manganese ore', stage: 'Raw', sp: 0.2, sw: 7 },
      { codes: ['720211', '720219', '720230'], name: 'Ferro-manganese and silico-manganese', stage: 'Finished', sp: 1.1, sw: 9, biz: 'Ferro-alloy smelting' }] }
];
var ALL_PRODUCTS = 'All products';
var LADDER_YEARS_BACK = [2, 3];   // years downloaded: last year minus 1 and minus 2 (most countries have reported them)
var LADDER_CODES_PER_CALL = 3;    // the free preview returns at most 500 rows (about 150 countries per code)
var LADDER_CALLS_PER_STEP = 3;
var LADDER_TOP = 5;               // top exporters kept per code and year
var LADDER_MIRROR_CODES = 6;      // codes per call when asking buyers (few rows: only the countries that do not report)
var LADDER_COLS = ['Ladder ID', 'Product', 'Step', 'HS code', 'Year', 'Who', 'Country', 'Exports (US$)', 'Tonnes', 'US$ per kg', 'World rank', 'Share of world %', 'Countries reporting', 'Downloaded', 'Source'];
var MIRROR_SOURCE = 'buyers';      // Source column: reported by the exporter (empty) or by the countries that bought (buyers)

function ladderById_(id) { for (var i = 0; i < LADDERS.length; i++) if (LADDERS[i].id === id || LADDERS[i].name === id) return LADDERS[i]; return null; }
function ladderCodes_() { var out = []; LADDERS.forEach(function (l) { l.steps.forEach(function (s) { s.codes.forEach(function (c) { out.push(c); }); }); }); return out; }
function ladderYears_() { return LADDER_YEARS_BACK.map(function (k) { return thisYear_() - k; }); }
function ladderMeta_() { try { return JSON.parse(props_().getProperty('LADDER_META') || 'null'); } catch (e) { return null; } }
function setLadderMeta_(m) { props_().setProperty('LADDER_META', JSON.stringify(m)); }
function codeInfo_(code) {
  var out = null;
  LADDERS.forEach(function (l) { l.steps.forEach(function (s, i) { if (s.codes.indexOf(code) >= 0) out = { l: l, s: s, i: i }; }); });
  return out;
}

/** The download in background steps: each step asks UN Comtrade for a few product codes for one year. */
function ladderSteps_() {
  var codes = ladderCodes_(), per = LADDER_CODES_PER_CALL * LADDER_CALLS_PER_STEP, steps = [];
  var mper = LADDER_MIRROR_CODES * LADDER_CALLS_PER_STEP;
  ladderYears_().forEach(function (y) {
    for (var k = 0; k * per < codes.length; k++) steps.push({ fn: 'stepLadder', arg: { year: y, part: k } });
    // then the African countries that reported nothing that year: what their buyers reported importing from them
    for (var m = 0; m * mper < codes.length; m++) steps.push({ fn: 'stepLadder', arg: { year: y, part: m, mirror: 1 } });
  });
  return steps;
}
/** The product codes of one download step (kept short in the saved job: only the part number is stored). */
function ladderPart_(arg) {
  if (arg.codes) return arg.codes;
  var per = (arg.mirror ? LADDER_MIRROR_CODES : LADDER_CODES_PER_CALL) * LADDER_CALLS_PER_STEP;
  return ladderCodes_().slice(arg.part * per, (arg.part + 1) * per);
}

function ladderUrl_(year, codes, key) {
  var base = key ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS';
  return base + '?period=' + year + '&partnerCode=0&partner2Code=0&cmdCode=' + codes.join(',') + '&flowCode=X&customsCode=C00&motCode=0&includeDesc=true';
}

/** Imports from some African countries (partners), as every buying country reported them. */
function ladderMirrorUrl_(year, codes, partners, key) {
  var base = key ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS';
  return base + '?period=' + year + '&partnerCode=' + partners.join(',') + '&partner2Code=0&cmdCode=' + codes.join(',') + '&flowCode=M&customsCode=C00&motCode=0&includeDesc=true';
}
/** The African countries (Comtrade codes, in COUNTRIES order) with no export figure of their own for a year. */
function ladderMissing_(rows, year) {
  var have = {};
  rows.forEach(function (r) { if (r[4] === year && r[14] !== MIRROR_SOURCE && r[5] !== 'WORLD' && r[5] !== 'TOP' && toNum_(r[7]) > 0) have[r[5]] = true; });
  return COUNTRIES.filter(function (c) { return !have[c[0]]; }).map(function (c) { return c[2]; });
}

/** Exports of every reporting country for some codes and one year. Splits the list when the 500-row limit is hit. */
function fetchLadderRows_(year, codes, S, partners) {
  var limit = S.COMTRADE_KEY ? 100000 : 500;
  var headers = S.COMTRADE_KEY ? { 'Ocp-Apim-Subscription-Key': S.COMTRADE_KEY } : {};
  var queue = [], rows = [], cut = [], per = partners ? LADDER_MIRROR_CODES : LADDER_CODES_PER_CALL;
  for (var k = 0; k < codes.length; k += per) queue.push(codes.slice(k, k + per));
  while (queue.length) {
    var list = queue.shift();
    var j = JSON.parse(fetchText_(partners ? ladderMirrorUrl_(year, list, partners, S.COMTRADE_KEY) : ladderUrl_(year, list, S.COMTRADE_KEY), headers));
    Utilities.sleep(1200); // the free preview service allows about one call per second
    if (!j || !Array.isArray(j.data)) throw new Error('UN Comtrade answer not understood: ' + String(j && (j.error || j.message) || '').slice(0, 150));
    if (j.data.length >= limit && list.length > 1) {
      var h = Math.ceil(list.length / 2);
      queue.unshift(list.slice(h)); queue.unshift(list.slice(0, h));
      continue;
    }
    if (j.data.length >= limit) cut.push(list[0]);
    rows = rows.concat(j.data);
  }
  return { rows: rows, cut: cut };
}

/** Rows for the Ladder_Data tab from the answer: per code a WORLD total, the top exporters and every African exporter. */
function ladderTableRows_(year, codes, rows) {
  var isoByCt = {};
  COUNTRIES.forEach(function (c) { isoByCt[Number(c[2])] = c; });
  var by = {};
  rows.forEach(function (r) {
    if (r.flowCode && r.flowCode !== 'X') return;
    if (Number(r.partnerCode) !== 0) return;
    if (r.partner2Code !== undefined && Number(r.partner2Code) !== 0) return;
    if (r.motCode !== undefined && Number(r.motCode) !== 0) return;
    if (r.customsCode && r.customsCode !== 'C00') return;
    var code = String(r.cmdCode);
    if (codes.indexOf(code) < 0) return;
    var rep = Number(r.reporterCode);
    if (rep === 97 || rep === 0) return; // a group (European Union), not a country
    var v = Number(r.primaryValue || 0), t = Number(r.netWgt || 0) / 1000;
    if (!(v > 0)) return;
    var b = by[code] = by[code] || { list: [] };
    b.list.push({ rep: rep, iso: r.reporterISO || '', name: r.reporterDesc || ('code ' + rep), v: v, t: t > 0 ? t : 0 });
  });
  var out = [], when = nowText_();
  codes.forEach(function (code) {
    var b = by[code], info = codeInfo_(code);
    if (!b || !info) return;
    var list = b.list.sort(function (x, y) { return y.v - x.v; });
    var wv = 0, wt = 0, wtv = 0;
    list.forEach(function (x) { wv += x.v; if (x.t > 0) { wt += x.t; wtv += x.v; } });
    var base = [info.l.id, info.s.name, info.s.stage, code, year];
    out.push(base.concat(['WORLD', 'All countries', round_(wv, 0), wt > 0 ? round_(wt, 1) : '', ladderKg_(wtv, wt), '', 100, list.length, when, '']));
    list.forEach(function (x, i) {
      var c = isoByCt[x.rep];
      var row = function (who, name) { return base.concat([who, name, round_(x.v, 0), x.t > 0 ? round_(x.t, 1) : '', ladderKg_(x.v, x.t), i + 1, round_(100 * x.v / wv, 2), '', when, '']); };
      if (i < LADDER_TOP) out.push(row('TOP', c ? c[1] : x.name));
      if (c) out.push(row(c[0], c[1]));
    });
  });
  return out;
}

/** Adds what buyers reported importing from the countries that did not report (mirror figures) to the rows of
 *  each code and year: an African row per country, a bigger WORLD total, and new ranks, shares and top exporters. */
function mergeMirror_(old, year, codes, rows) {
  old = unmergeMirror_(old, year, codes);
  var isoByCt = {};
  COUNTRIES.forEach(function (c) { isoByCt[Number(c[2])] = c; });
  var by = {}, wp0 = {};
  old.forEach(function (r) { if (r[4] === year && r[5] === 'WORLD' && toNum_(r[9]) > 0) wp0[r[3]] = toNum_(r[9]); });
  rows.forEach(function (r) {
    if (r.flowCode && r.flowCode !== 'M') return;
    if (r.partner2Code !== undefined && Number(r.partner2Code) !== 0) return;
    if (r.motCode !== undefined && Number(r.motCode) !== 0) return;
    if (r.customsCode && r.customsCode !== 'C00') return;
    var rep = Number(r.reporterCode), c = isoByCt[Number(r.partnerCode)], code = String(r.cmdCode);
    if (!c || rep === 97 || rep === 0 || codes.indexOf(code) < 0) return;
    if (isoByCt[rep] && isoByCt[rep][0] === c[0]) return;
    var v = Number(r.primaryValue || 0), t = Number(r.netWgt || 0) / 1000;
    if (!(v > 0)) return;
    var x = (by[code] = by[code] || {})[c[0]] = by[code][c[0]] || { c: c, v: 0, t: 0, tv: 0, n: 0, parts: [] };
    x.v += v; x.n++;
    if (t > 0) x.parts.push({ v: v, t: t, p: v / (t * 1000), ok: r.trusted });
  });
  // a buyer's weight that gives a price more than 3 times above or below the usual price is taken as wrong: the value
  // is kept, the weight is not. Usual = the middle price of the buyers (3 or more), else the world exporters' price.
  Object.keys(by).forEach(function (code) {
    Object.keys(by[code]).forEach(function (k) {
      var x = by[code][k], ps = x.parts.map(function (q) { return q.p; }).sort(function (a, b) { return a - b; });
      var mid = ps.length >= 3 ? ps[Math.floor(ps.length / 2)] : wp0[code];
      x.parts.forEach(function (q) { if (q.ok || !mid || (q.p <= 3 * mid && q.p >= mid / 3)) { x.t += q.t; x.tv += q.v; } });
      delete x.parts;
    });
  });
  var out = old.filter(function (r) { return !(r[4] === year && codes.indexOf(r[3]) >= 0); });
  var when = nowText_(), added = 0;
  codes.forEach(function (code) {
    var mine = old.filter(function (r) { return r[4] === year && r[3] === code && r[14] !== MIRROR_SOURCE; });
    var mir = by[code] ? Object.keys(by[code]).map(function (k) { return by[code][k]; }) : [];
    var info = codeInfo_(code);
    var world = null;
    mine.forEach(function (r) { if (r[5] === 'WORLD') world = r; });
    if (!mir.length || !info) { out = out.concat(mine); return; }
    if (!world) world = [info.l.id, info.s.name, info.s.stage, code, year, 'WORLD', 'All countries', 0, '', '', '', 100, 0, when, ''];
    var wv = toNum_(world[7]) || 0, wt = toNum_(world[8]) || 0, wtv = wt > 0 && toNum_(world[9]) ? wt * 1000 * toNum_(world[9]) : 0;
    mir.forEach(function (x) { wv += x.v; if (x.t > 0) { wt += x.t; wtv += x.tv; } });
    world = world.slice(); world[7] = round_(wv, 0); world[8] = wt > 0 ? round_(wt, 1) : ''; world[9] = ladderKg_(wtv, wt); world[12] = (toNum_(world[12]) || 0) + mir.length;
    var base = [info.l.id, info.s.name, info.s.stage, code, year];
    var mrows = mir.map(function (x) { return base.concat([x.c[0], x.c[1], round_(x.v, 0), x.t > 0 ? round_(x.t, 1) : '', ladderKg_(x.tv, x.t), 0, 0, '', when, MIRROR_SOURCE]); });
    // new ranks: a country moves down one place for each mirrored country that sold more
    var rerank = function (r) { r = r.slice(); var v = toNum_(r[7]) || 0; r[10] = (toNum_(r[10]) || 0) + mir.filter(function (x) { return Math.round(x.v) > v; }).length; r[11] = round_(100 * v / wv, 2); return r; };
    var tops = mine.filter(function (r) { return r[5] === 'TOP'; }).map(rerank);
    var afr = mine.filter(function (r) { return r[5] !== 'TOP' && r[5] !== 'WORLD'; }).map(rerank);
    // rank of a mirrored country: 1 + the known exporters that sold more (the old top list, the African reporters
    // and the other mirrored countries; below the top list other countries are not known, so the rank is a best guess)
    // the next bigger known exporter (its rank already counts the mirrored countries above it); the mirrored country goes
    // right below it, after the other mirrored countries between the two
    var known = tops.concat(afr).map(function (q) { return { v: toNum_(q[7]) || 0, rank: toNum_(q[10]) || 0 }; });
    mrows.forEach(function (r) {
      var v = toNum_(r[7]), above = null;
      known.forEach(function (k) { if (k.v > v && k.rank > 0 && (!above || k.v < above.v)) above = k; });
      var between = mir.filter(function (x) { var xv = Math.round(x.v); return xv > v && (!above || xv < above.v); }).length;
      r[10] = (above ? above.rank : 0) + 1 + between;
      r[11] = round_(100 * v / wv, 2);
    });
    // top exporters again, the mirrored countries included
    var topList = tops.concat(mrows.map(function (r) { var q = r.slice(); q[5] = 'TOP'; return q; }))
      .sort(function (a, b) { return (toNum_(b[7]) || 0) - (toNum_(a[7]) || 0); })
      .filter(function (q, i) { return i < LADDER_TOP || q[14] !== MIRROR_SOURCE; }); // exporters pushed down stay, so this can be undone
    topList.forEach(function (q, i) { q[10] = i + 1; });
    out = out.concat([world], topList, afr, mrows);
    added += mir.length;
  });
  return { rows: out, added: added };
}

function downloadLadder_(arg, job) {
  var S = readSettings_();
  if (arg.mirror) { downloadLadderMirror_(arg, job, S); return; }
  arg = { year: arg.year, codes: ladderPart_(arg) };
  var got;
  try { got = fetchLadderRows_(arg.year, arg.codes, S); }
  catch (e) {
    jobError_(job, 'UN Comtrade exports ' + arg.year + ' (' + arg.codes.join(',') + '): ' + e.message);
    log_(job ? job.name : 'download', 'UN Comtrade exports ' + arg.year + ' (' + arg.codes.join(',') + '): ' + e.message);
    var mf = ladderMeta_() || {};
    mf.failed = (mf.failed || 0) + 1;
    setLadderMeta_(mf);
    return; // the rows downloaded last time are kept
  }
  if (got.cut.length) log_(job ? job.name : 'download', 'Exports of ' + got.cut.join(', ') + ' in ' + arg.year + ' may be incomplete (500-row limit of the free service).');
  var done = {};
  arg.codes.forEach(function (c) { done[c + '|' + arg.year] = true; });
  var meta = ladderMeta_() || {};
  var dropAll = !meta.mode || meta.mode !== 'REAL'; // first real download: the SAMPLE rows go
  var oldMirror = dropAll ? [] : readLadderRows_().filter(function (r) { return r[14] === MIRROR_SOURCE && r[5] !== 'TOP' && done[r[3] + '|' + r[4]]; });
  writeLadder_(done, ladderTableRows_(arg.year, arg.codes, got.rows), dropAll);
  // the buyers' figures from last time stay until this run's mirror step replaces them (if it fails, they are kept)
  if (oldMirror.length) writeLadder_({}, mergeMirror_(readLadderRows_(), arg.year, arg.codes, mirrorAsApiRows_(oldMirror)).rows, true);
  meta = ladderMeta_() || {};
  if (dropAll) { meta.done = 0; meta.failed = meta.failed || 0; }
  meta.mode = 'REAL'; meta.when = nowText_(); meta.done = (meta.done || 0) + 1; meta.msg = '';
  setLadderMeta_(meta);
}
/** Undoes mergeMirror_ for these codes and year: the buyer rows go, and the WORLD total, ranks and shares go back to the
 *  exporters' own figures. Safe to run on rows that hold no buyer rows. */
function unmergeMirror_(rows, year, codes) {
  var out = rows.filter(function (r) { return !(r[4] === year && codes.indexOf(r[3]) >= 0); });
  codes.forEach(function (code) {
    var mine = rows.filter(function (r) { return r[4] === year && r[3] === code; });
    var mir = mine.filter(function (r) { return r[14] === MIRROR_SOURCE && r[5] !== 'TOP'; });
    var rest = mine.filter(function (r) { return r[14] !== MIRROR_SOURCE; });
    if (!mir.length) { out = out.concat(rest); return; }
    var sv = 0, st = 0, stv = 0;
    mir.forEach(function (r) { var v = toNum_(r[7]) || 0, t = toNum_(r[8]) || 0, p = toNum_(r[9]) || 0; sv += v; if (t > 0 && p > 0) { st += t; stv += p * t * 1000; } });
    var world = null;
    rest.forEach(function (r) { if (r[5] === 'WORLD') world = r; });
    var wv = world ? (toNum_(world[7]) || 0) - sv : 0;
    out = out.concat(rest.map(function (r) {
      r = r.slice();
      if (r[5] === 'WORLD') {
        var t = toNum_(r[8]) || 0, p = toNum_(r[9]) || 0, tv = t * 1000 * p - stv; t -= st;
        r[7] = round_(wv, 0); r[8] = t >= 0.1 ? round_(t, 1) : ''; r[9] = ladderKg_(tv, t); r[12] = Math.max(0, (toNum_(r[12]) || 0) - mir.length);
        return r;
      }
      var v = toNum_(r[7]) || 0;
      r[10] = (toNum_(r[10]) || 0) - mir.filter(function (m) { return (toNum_(m[7]) || 0) > v; }).length;
      if (wv > 0) r[11] = round_(100 * v / wv, 2);
      return r;
    }));
  });
  return out;
}
/** Saved buyer rows back into the shape of API answers, so mergeMirror_ can add them again to fresh export figures. */
function mirrorAsApiRows_(rows) {
  var ctByIso = {}, out = [];
  COUNTRIES.forEach(function (c) { ctByIso[c[0]] = Number(c[2]); });
  rows.forEach(function (r) {
    var v = toNum_(r[7]) || 0, t = toNum_(r[8]) || 0, p = toNum_(r[9]) || 0, ct = ctByIso[r[5]];
    if (!ct || !(v > 0)) return;
    var tv = t > 0 && p > 0 ? Math.min(v, p * t * 1000) : 0;
    var base = { flowCode: 'M', reporterCode: 1, partnerCode: ct, partner2Code: 0, motCode: 0, customsCode: 'C00', cmdCode: r[3], trusted: true };
    if (tv > 0) out.push(Object.assign({}, base, { primaryValue: tv, netWgt: t * 1000 }));
    if (v - tv > 0.5) out.push(Object.assign({}, base, { primaryValue: v - tv, netWgt: 0 }));
  });
  return out;
}
/** Mirror step: what buying countries reported importing from the African countries with no export figures. */
function downloadLadderMirror_(arg, job, S) {
  var meta = ladderMeta_() || {};
  if (meta.mode !== 'REAL') return; // no export figures were downloaded in this run: nothing to add to
  var codes = ladderPart_(arg), year = arg.year;
  var old = readLadderRows_();
  var partners = ladderMissing_(old, year);
  // the buyer rows kept from last time, for the countries that still do not report
  var keepOld = function () {
    var still = {};
    COUNTRIES.forEach(function (c) { if (partners.indexOf(c[2]) >= 0) still[c[0]] = true; });
    var had = old.filter(function (r) { return r[4] === year && codes.indexOf(r[3]) >= 0 && r[14] === MIRROR_SOURCE && r[5] !== 'TOP'; });
    if (!had.length) return;
    writeLadder_({}, mergeMirror_(old, year, codes, mirrorAsApiRows_(had.filter(function (r) { return still[r[5]]; }))).rows, true);
  };
  if (!partners.length) { keepOld(); return; }
  var got;
  try { got = fetchLadderRows_(year, codes, S, partners); }
  catch (e) {
    jobError_(job, 'UN Comtrade imports from non-reporting countries ' + year + ': ' + e.message);
    log_(job ? job.name : 'download', 'UN Comtrade imports from non-reporting countries ' + year + ' (' + codes.join(',') + '): ' + e.message);
    meta.failed = (meta.failed || 0) + 1; setLadderMeta_(meta);
    keepOld();
    return;
  }
  var m = mergeMirror_(old, year, codes, got.rows);
  writeLadder_({}, m.rows, true);
  meta = ladderMeta_() || {};
  meta.done = (meta.done || 0) + 1; meta.mirror = (meta.mirror || 0) + m.added;
  setLadderMeta_(meta);
}

/** At the start of a download: count this run's steps from zero (older real rows stay until replaced). */
function resetLadderCount_() {
  var m = ladderMeta_() || {};
  m.done = 0; m.failed = 0; m.mirror = 0; m.steps = ladderSteps_().length;
  setLadderMeta_(m);
}
/** At the end: no step worked and no older real rows = FAILED (the SAMPLE rows are removed). */
function finishLadder_(job) {
  var m = ladderMeta_() || {};
  if (m.mode !== 'REAL') {
    writeLadder_({}, [], true);
    m.mode = 'FAILED'; m.msg = 'UN Comtrade exports could not be downloaded (see Log)';
    jobError_(job, 'Value ladder: ' + m.msg);
  } else if (!m.done) m.msg = 'Refresh failed, older figures kept';
  else m.msg = m.failed ? m.failed + ' of ' + (m.steps || '?') + ' download steps failed; older figures are kept for those products' : '';
  setLadderMeta_(m);
}

/** Replaces the rows of the code-years in `done` with `add`; with dropAll every old row goes. */
function writeLadder_(done, add, dropAll) {
  var sh = sh_(T.LADDATA);
  if (!sh) return;
  var keep = dropAll ? [] : readLadderRows_().filter(function (r) { return !done[r[3] + '|' + r[4]]; });
  var order = {};
  ladderCodes_().forEach(function (c, i) { order[c] = i; });
  var whoRank = function (r) { return r[5] === 'WORLD' ? 0 : (r[5] === 'TOP' ? 1 : 2); };
  var all = keep.concat(add).sort(function (x, y) {
    return ((order[x[3]] || 0) - (order[y[3]] || 0)) || (y[4] - x[4]) || (whoRank(x) - whoRank(y)) || ((x[10] || 999) - (y[10] || 999));
  });
  // codes are stored as "HS 090111": a cell would turn 090111 into the number 90111
  writeTable_(sh, LADDER_COLS, all.map(function (r) { r = r.slice(); r[3] = 'HS ' + r[3]; return r; }));
}
function readLadderRows_() {
  var sh = sh_(T.LADDATA);
  if (!sh || sh.getLastRow() <= L.CONTENT) return [];
  return sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, LADDER_COLS.length).getValues()
    .filter(function (r) { return r[0] !== ''; }).map(function (r) { r[3] = String(r[3]).replace(/^HS /, ''); r[4] = Number(r[4]); return r; });
}

/** SAMPLE ladders (invented) so the page can be tried before the download. */
function writeSampleLadder_() {
  var y = ladderYears_()[0], add = [];
  LADDERS.forEach(function (l) {
    var prod = l.producers.split(' '), kt = {};
    for (var k = 0; k + 1 < prod.length; k += 2) kt[prod[k]] = Number(prod[k + 1]);
    var name = {};
    COUNTRIES.forEach(function (c) { name[c[0]] = c[1]; });
    l.steps.forEach(function (s, si) {
      var code = s.codes[0], wv = s.sw * 1e9, wt = wv / (s.sp * 1000);
      var base = [l.id, s.name, s.stage, code, y];
      add.push(base.concat(['WORLD', 'All countries', Math.round(wv), round_(wt, 1), s.sp, '', 100, 120, 'SAMPLE', '']));
      Object.keys(kt).forEach(function (iso, i) {
        var rnd = rng_('ladder|' + l.id + '|' + iso + '|' + si);
        var t = si === 0 ? kt[iso] * 1000 * (0.8 + rnd() * 0.4) : kt[iso] * 1000 * 0.08 * Math.pow(0.4, si - 1) * rnd();
        var price = s.sp * (si === 0 ? 0.9 : 0.7) * (0.85 + rnd() * 0.3);
        var v = t * 1000 * price;
        if (v <= 0) return;
        add.push(base.concat([iso, name[iso], Math.round(v), round_(t, 1), round_(price, 3), si === 0 ? i + 1 : 20 + i, round_(100 * v / wv, 2), '', 'SAMPLE', '']));
      });
    });
  });
  writeLadder_({}, add, true);
  setLadderMeta_({ mode: 'SAMPLE', when: nowText_(), done: 0, failed: 0, msg: 'Invented practice numbers' });
}

// ---------- Reading and adding up the steps ----------
/** idx[code][year] = {world: {v, t, n}, top: [{name, v, share}], af: {iso: {v, t, rank, share}}} */
/** US$ per kg for the ladder rows: 4 decimals, because ores sell for a few cents a kg. */
function ladderKg_(v, t) { return t >= 0.1 && v > 0 ? round_(v / (t * 1000), 4) : ''; }
/** The value that goes with the weight: price x weight when the row has a price (a row's weight can cover only part of its value). */
function weighedValue_(o) { return o.p > 0 && o.t > 0 ? o.p * o.t * 1000 : o.v; }

function readLadder_() {
  var idx = {}, years = {};
  readLadderRows_().forEach(function (r) {
    var code = r[3], y = r[4];
    years[y] = true;
    var e = (idx[code] = idx[code] || {})[y] = idx[code][y] || { world: null, top: [], af: {} };
    var v = toNum_(r[7]), t = toNum_(r[8]), p = toNum_(r[9]);
    if (r[5] === 'WORLD') e.world = { v: v, t: t, p: p, n: toNum_(r[12]) };
    else if (r[5] === 'TOP') e.top.push({ name: r[6], v: v, share: toNum_(r[11]), rank: toNum_(r[10]) });
    else e.af[r[5]] = { v: v, t: t, p: p, rank: toNum_(r[10]), share: toNum_(r[11]), mirror: r[14] === MIRROR_SOURCE };
  });
  return { idx: idx, years: Object.keys(years).map(Number).sort(function (a, b) { return b - a; }), meta: ladderMeta_() };
}
/** One step of a ladder in one year: the world, Africa and one country (iso, optional). Codes of a step are added up. */
function stepStats_(LD, step, year, iso) {
  var o = { wv: 0, wt: 0, wtv: 0, n: 0, av: 0, at: 0, atv: 0, an: 0, cv: 0, ct: 0, ctv: 0, top: {} };
  step.codes.forEach(function (code) {
    var e = LD.idx[code] && LD.idx[code][year];
    if (!e) return;
    if (e.world) { o.wv += e.world.v || 0; if (e.world.t > 0) { o.wt += e.world.t; o.wtv += weighedValue_(e.world); } o.n = Math.max(o.n, e.world.n || 0); }
    e.top.forEach(function (t) { o.top[t.name] = (o.top[t.name] || 0) + (t.v || 0); });
    Object.keys(e.af).forEach(function (k) {
      var a = e.af[k];
      o.av += a.v || 0; o.an++;
      if (a.t > 0) { o.at += a.t; o.atv += weighedValue_(a); }
      if (a.mirror) o.amir = true;
      if (k === iso) { o.cv += a.v || 0; if (a.t > 0) { o.ct += a.t; o.ctv += weighedValue_(a); } if (a.mirror) o.cmir = true; }
    });
  });
  o.wp = o.wt > 0 ? o.wtv / (o.wt * 1000) : null;           // world price US$ per kg
  o.ap = o.at > 0 ? o.atv / (o.at * 1000) : null;
  o.cp = o.ct > 0 ? o.ctv / (o.ct * 1000) : null;
  o.ashare = o.wv > 0 ? 100 * o.av / o.wv : null;
  o.cshare = o.wv > 0 ? 100 * o.cv / o.wv : null;
  var tops = Object.keys(o.top).sort(function (a, b) { return o.top[b] - o.top[a]; });
  o.best = tops.length ? { name: tops[0], v: o.top[tops[0]], share: o.wv > 0 ? 100 * o.top[tops[0]] / o.wv : null } : null;
  return o;
}
/** The year to use for a ladder: the newest year the country reported (iso), or for Africa the year with most African reporters. */
function ladderYear_(LD, l, iso) {
  var best = null, bestN = -1;
  LD.years.forEach(function (y) {
    var n = 0, world = false;
    l.steps.forEach(function (s) {
      s.codes.forEach(function (code) {
        var e = LD.idx[code] && LD.idx[code][y];
        if (!e) return;
        if (e.world) world = true;
        if (iso) { if (e.af[iso] && e.af[iso].v > 0) n++; } else n += Object.keys(e.af).length;
      });
    });
    if (!world) return;
    if (iso ? (n > 0 && best === null) : n > bestN) { best = y; bestN = n; }
  });
  return best;
}
/** Everything the page shows for one ladder: per step stats, the value one step up, the prize at the top. */
function ladderSummary_(LD, l, iso) {
  var y = ladderYear_(LD, l, iso);
  if (y === null) return null;
  var st = l.steps.map(function (s) { return stepStats_(LD, s, y, iso); });
  var raw = st[0], fin = st[st.length - 1];
  var who = function (o) { return iso ? { v: o.cv, t: o.ct, tv: o.ctv, p: o.cp, share: o.cshare } : { v: o.av, t: o.at, tv: o.atv, p: o.ap, share: o.ashare }; };
  var r = who(raw), f = who(fin);
  var out = { l: l, year: y, steps: st, raw: r, fin: f, upStep: null, upPrice: null, worthUp: null, extra: null, prize: null, processed: null,
    mirror: st.some(function (o) { return iso ? o.cmir : o.amir; }) };
  var downstream = 0;
  st.slice(1).forEach(function (o) { downstream += who(o).v; });
  out.processed = r.v + downstream > 0 ? 100 * downstream / (r.v + downstream) : null;
  if (l.up && r.t > 0 && r.tv > 0) {
    var nx = st[l.up.to];
    out.upStep = l.steps[l.up.to]; out.upPrice = nx.wp;
    out.yieldUsed = l.up.yield;
    // raw that sells below the world price is taken as lower grade or quality (and guards against weights reported too high)
    if (isNum_(r.p) && isNum_(raw.wp) && raw.wp > 0) out.yieldUsed = l.up.yield * Math.min(1, r.p / raw.wp);
    if (isNum_(nx.wp)) {
      // tonnes with a weight x yield x world price of the next step, scaled to the full value if some rows had no weight
      out.worthUp = r.t * 1000 * out.yieldUsed * nx.wp * (r.v / r.tv);
      out.extra = out.worthUp - r.v;
    }
  }
  if (isNum_(r.share) && r.v > 0 && st.length > 1) out.prize = Math.max(0, r.share / 100 * fin.wv - f.v);
  return out;
}
/** The value lost as a number, or a word when there is no gain or no weight factor. */
function extraCell_(z) { return !isNum_(z.extra) ? (z.l.up ? 'no weight reported' : 'no weight factor') : (z.extra > 0 ? z.extra : 'none at these prices'); }
function moneyOr_(v) { return isNum_(v) ? money_(v) : '-'; }
function kgPrice_(p) { return isNum_(p) ? '$' + perKg_(p) : '-'; }
function shareText_(s) { return isNum_(s) ? (s < 0.1 && s > 0 ? 'under 0.1%' : (s < 10 ? s.toFixed(1) : Math.round(s)) + '%') : '-'; }

/** "Africa sells 70% of the world's cocoa beans but only 2% of its chocolate." */
function ladderHeadline_(z, who) {
  var l = z.l, first = l.steps[0], last = l.steps[l.steps.length - 1], fin = z.steps[z.steps.length - 1];
  var t = who + ' sells ' + shareText_(z.raw.share) + ' of the world\'s ' + first.name.toLowerCase() + ' (' + moneyOr_(z.raw.v) + ' in ' + z.year + ', ' + kgPrice_(z.raw.p) + ' per kg) but ' +
    shareText_(z.fin.share) + ' of its ' + last.name.toLowerCase() + ' (' + moneyOr_(z.fin.v) + '). The world sells ' + moneyOr_(fin.wv) + ' of ' + last.name.toLowerCase() +
    ' a year at ' + kgPrice_(fin.wp) + ' per kg' + (fin.best ? '; the biggest seller is ' + fin.best.name + ' (' + shareText_(fin.best.share) + ')' : '') + '.';
  if (isNum_(z.extra)) t += ' Made into ' + z.upStep.name.toLowerCase() + ' first (' + l.up.text + '), the same ' + first.name.toLowerCase() + ' would sell for about ' + money_(z.worthUp) +
    (z.extra > 0 ? ': ' + money_(z.extra) + ' more a year.' : ', no more than today at these prices.');
  return t;
}

// ---------- The page ----------
function renderLadder_() {
  var sh = sh_(T.LADDER);
  var pv = pickerValues_(sh);
  var LD = readLadder_();
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!LD.years.length) {
    C.text('No export figures yet. Use menu "' + APP.menu + '" > 2. Download real data, or > Download growth, ladder, car and skills data only.', 'redtext');
    C.flush(); setNow_(sh, 'no export figures on the Ladder_Data tab yet.', false); return;
  }
  var cs = countries_(), c = countryByName_(cs, pv[0]);
  var lad = ladderById_(pv[1]);
  var meta = LD.meta || {};
  C.text('Every product is a ladder: raw at the bottom, finished at the top. Each step up is worth more per kg. The gap between what a country earns for its raw material and what the world pays for the processed goods is the value that leaves the country, and each step up is a business.', 'h2', 120);
  C.text((meta.mode === 'SAMPLE' ? 'SAMPLE: invented practice numbers. ' : '') + 'Source: UN Comtrade, exports reported by each country (' + LD.years.join(' and ') + '; each country uses its newest year)' +
    (meta.when && meta.mode !== 'SAMPLE' ? ', downloaded ' + meta.when : '') + '. World price per kg = all countries\' export value divided by their weight.' + (meta.msg && meta.mode !== 'SAMPLE' ? ' ' + meta.msg + '.' : ''),
    meta.mode === 'SAMPLE' ? 'redtext' : 'note', 140);

  // ---- A. The chosen country, all products ----
  var cz = c ? LADDERS.map(function (l) { return ladderSummary_(LD, l, c.iso); }).filter(function (z) { return z && z.raw.v > 0; }) : [];
  cz.sort(function (a, b) { return (isNum_(b.extra) ? b.extra : -1) - (isNum_(a.extra) ? a.extra : -1) || b.raw.v - a.raw.v; });
  C.blank();
  C.text('A. ' + (c ? c.name.toUpperCase() : 'THE CHOSEN COUNTRY') + ': WHAT IT SELLS RAW, AND WHAT IT WOULD EARN ONE STEP UP', 'h2');
  var headA = ['Product', 'Year', 'Raw exports (US$)', 'Raw tonnes', 'Price it gets per kg', 'Next step', 'World price per kg of the next step', 'Same raw made into the next step (US$)',
    'Extra per year (value lost)', 'Share of world raw %', 'Share of world finished %', 'The prize at the top (US$)', 'Business at the next step'];
  var tableA = function (list, who) {
    var hh = C.line(headA);
    C.style('head', hh, 1, 1, L.WIDTH); C.merge(hh, 13, 1, 2); C.height(hh, 62);
    list.forEach(function (z) {
      var nxt = z.l.up ? z.l.steps[z.l.up.to] : z.l.steps[1];
      var r = C.line([z.l.name + (z.mirror && who !== 'Africa' ? ' *' : ''), String(z.year), z.raw.v || 0, z.raw.t || '-', isNum_(z.raw.p) ? z.raw.p : '-', nxt ? nxt.name : '-', isNum_(z.l.up ? z.upPrice : z.steps[1].wp) ? (z.l.up ? z.upPrice : z.steps[1].wp) : '-',
        isNum_(z.worthUp) ? z.worthUp : 'no weight factor', extraCell_(z), isNum_(z.raw.share) ? z.raw.share : '-', isNum_(z.fin.share) ? z.fin.share : '-',
        isNum_(z.prize) ? z.prize : '-', nxt && nxt.biz ? nxt.biz : '']);
      C.merge(r, 13, 1, 2); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 48);
      C.fmt('text', r, 2); C.fmt('usd', r, 3); C.fmt('int', r, 4); C.fmt('usd2', r, 5); C.fmt('usd2', r, 7); C.fmt('usd', r, 8, 1, 2); C.fmt('dec1', r, 10, 1, 2); C.fmt('usd', r, 12);
      if (isNum_(z.extra)) C.style(z.extra > 0 ? 'green' : 'grey', r, 9);
      if (isNum_(z.prize) && z.prize > 0) C.style('green', r, 12);
    });
  };
  if (!c) C.text('Choose a country in cell B8.', 'redtext');
  else if (!cz.length) C.text(c.name + ' reported no raw exports of these ' + LADDERS.length + ' products to UN Comtrade in ' + LD.years.join(' or ') + ' (or it does not report its trade).', 'note');
  else {
    tableA(cz, c.name);
    if (cz.some(function (z) { return z.mirror; })) C.text('* ' + c.name + ' did not report these exports itself: the figures are what the countries that bought from it reported importing (they include freight and insurance, so they are a little higher).', 'note', 140);
    var tot = cz.reduce(function (s, z) { return s + (isNum_(z.extra) && z.extra > 0 ? z.extra : 0); }, 0);
    C.text('In total, ' + c.name + ' would earn about ' + money_(tot) + ' more a year if it processed its raw exports one step further (products with a weight factor only). ' +
      '"The prize at the top" = what it would sell if its share of the world\'s finished product were as big as its share of the raw material.', 'bold', 120);
  }

  // ---- B. The chosen ladder, step by step ----
  C.blank();
  var ladders = lad ? [lad] : LADDERS;
  C.text('B. ' + (lad ? 'THE ' + lad.name.toUpperCase() + ' LADDER, STEP BY STEP' : 'ALL ' + LADDERS.length + ' LADDERS IN ONE LINE EACH') + ' (' + (c ? c.name + ', ' : '') + 'Africa and the world)', 'h2');
  var chart = [['Step', 'World', c ? c.name : 'Country']], chartYear = null, chartYearC = null;
  ladders.forEach(function (l) {
    var za = ladderSummary_(LD, l, null), zc = c ? ladderSummary_(LD, l, c.iso) : null;
    if (!za) { C.text(l.name + ': no export figures.', 'note'); return; }
    C.text(ladderHeadline_(za, 'Africa'), 'bold', 130);
    if (zc && (zc.raw.v > 0 || zc.fin.v > 0)) C.text(ladderHeadline_(zc, c.name), null, 130);
    if (!lad) return;
    var hh = C.line(['Stage', 'Product (HS code)', 'World price per kg', 'World exports (US$)', 'Biggest seller in the world', (c ? c.name : 'Country') + ' exports (US$)', (c ? c.name : 'Country') + ' price per kg',
      (c ? c.name : 'Country') + ' share of world %', 'Africa exports (US$)', 'Africa share of world %', 'Business at this step']);
    C.style('head', hh, 1, 1, L.WIDTH); C.merge(hh, 11, 1, 4); C.height(hh, 48);
    za.steps.forEach(function (o, i) {
      var s = l.steps[i], oc = zc ? zc.steps[i] : null;
      var r = C.line([s.stage, s.name + ' (' + s.codes.join(', ') + ')', isNum_(o.wp) ? o.wp : '-', o.wv, o.best ? o.best.name + ' (' + shareText_(o.best.share) + ')' : '-',
        oc ? oc.cv : '-', oc && isNum_(oc.cp) ? oc.cp : '-', oc && isNum_(oc.cshare) ? oc.cshare : '-', o.av, isNum_(o.ashare) ? o.ashare : '-', s.biz || '(raw material)']);
      C.merge(r, 11, 1, 4); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 42);
      C.fmt('usd2', r, 3); C.fmt('usd', r, 4); C.fmt('usd', r, 6); C.fmt('usd2', r, 7); C.fmt('dec1', r, 8); C.fmt('usd', r, 9); C.fmt('dec1', r, 10);
      C.style(i === 0 ? 'amber' : (i === za.steps.length - 1 ? 'green' : 'grey'), r, 1);
      chart.push([s.name, isNum_(o.wp) ? round_(o.wp, 2) : '', oc && isNum_(oc.cp) ? round_(oc.cp, 2) : '']);
    });
    if (lad) { chartYear = za.year; chartYearC = zc ? zc.year : null; }
    if (zc && zc.year !== za.year) C.text(c.name + ' figures are for ' + zc.year + ' (its newest year); Africa and the world are for ' + za.year + '.', 'note');
    C.text('Note: ' + l.note, 'note', 130);
  });

  // ---- C. Africa, all products ----
  C.blank();
  C.text('C. AFRICA, ALL ' + LADDERS.length + ' PRODUCTS (biggest value lost first)', 'h2');
  var all = LADDERS.map(function (l) { return ladderSummary_(LD, l, null); }).filter(function (z) { return z; });
  all.sort(function (a, b) { return (isNum_(b.extra) ? b.extra : -1) - (isNum_(a.extra) ? a.extra : -1) || b.raw.v - a.raw.v; });
  tableA(all, 'Africa');
  var totA = all.reduce(function (s, z) { return s + (isNum_(z.extra) && z.extra > 0 ? z.extra : 0); }, 0);
  C.text('In total, Africa would earn about ' + money_(totA) + ' more a year by processing these raw exports one step further. That is an upper limit: it needs factories, power, finance and buyers, and the costs of processing are not taken off.', 'bold', 120);

  // ---- D. Which African countries sell the raw product ----
  if (lad) {
    C.blank();
    C.text('D. WHICH AFRICAN COUNTRIES SELL ' + lad.steps[0].name.toUpperCase() + ', AND HOW MUCH THEY PROCESS', 'h2');
    var hd = C.line(['Country', 'Year', 'Raw exports (US$)', 'Raw tonnes', 'Price per kg', 'Share of world raw %', 'Processed exports (US$)', 'Share sold processed %', 'Extra per year one step up (US$)', 'Finished exports (US$)']);
    C.style('head', hd, 1, 1, L.WIDTH); C.height(hd, 48);
    var rows = cs.map(function (x) { var z = ladderSummary_(LD, lad, x.iso); return z ? { c: x, z: z } : null; })
      .filter(function (q) { return q && q.z.raw.v > 0; })
      .sort(function (a, b) { return b.z.raw.v - a.z.raw.v; }).slice(0, 20);
    if (!rows.length) C.text('No African country reported exports of this product.', 'note');
    rows.forEach(function (q) {
      var z = q.z, proc = z.steps.slice(1).reduce(function (s, o) { return s + o.cv; }, 0);
      var r = C.line([q.c.name + (z.mirror ? ' *' : ''), String(z.year), z.raw.v, z.raw.t || '-', isNum_(z.raw.p) ? z.raw.p : '-', isNum_(z.raw.share) ? z.raw.share : '-', proc,
        isNum_(z.processed) ? z.processed : '-', extraCell_(z), z.fin.v]);
      C.fmt('text', r, 2); C.fmt('usd', r, 3); C.fmt('int', r, 4); C.fmt('usd2', r, 5); C.fmt('dec1', r, 6); C.fmt('usd', r, 7); C.fmt('dec1', r, 8); C.fmt('usd', r, 9, 1, 2);
      if (isNum_(z.processed)) C.style(z.processed >= 50 ? 'green' : (z.processed >= 15 ? 'amber' : 'red'), r, 8);
      if (c && q.c.iso === c.iso) C.style('amber', r, 1);
    });
    C.text('"Share sold processed" = exports of the higher steps as a share of all exports on this ladder. Red = under 15%: almost everything leaves raw. The 20 biggest raw exporters are shown. * = the country did not report: figures from the countries that bought from it.', 'note', 140);
  }

  // ---- E. How to read it ----
  C.blank();
  C.text('E. HOW TO READ IT', 'h2');
  ['Price per kg = export value / weight, as the exporting country reported it. "World price" = the average of every exporting country. A country that gets far less per kg than the world may sell lower grades, sell through middlemen, or report its trade poorly.',
    '"Extra per year (value lost)" = raw tonnes x the kg of the next step they make x the world price of the next step, minus what the raw exports earn today. It is a ceiling, not a profit: processing costs money (power, labour, machines, finance), and buyers must want the product. A country whose raw material sells below the world price per kg is assumed to sell a lower grade (poorer ore, lower-quality beans or logs), so the kg it would make are lowered in proportion. This keeps the estimate careful.',
    '"The prize at the top" = what the country (or Africa) would sell of the finished product if its share of that world market were as big as its share of the raw material.',
    'Some African countries report their trade late or not at all (Guinea, Libya, Algeria, Sudan and others). For them the figures are what the countries that bought from them reported importing (marked *; these include freight, so they are a little higher). Countries outside Africa that do not report are missing from the world totals. Re-exports count too: the Netherlands and Belgium sell cocoa beans they bought from Africa.',
    'This page is background: it does not change any score. Use it to find a processing business, then check it with Country_Profile, Business_Ranking and the Investor_Checklist.'
  ].forEach(function (t) { C.text(t, null, 150); });
  C.flush();

  while (chart.length < 6) chart.push(['', '', '']);
  sh.getRange(L.CONTENT, L.CHART_COL, 6, 3).setValues(chart.slice(0, 6)).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, 5, 2).setNumberFormat(CHART_FORMATS.usd2);
  styleChart_(sh, 0, { title: lad ? lad.name + ': price per kg at each step, ' + (chartYear || '') + ' (US$ per kg)' : 'Choose one product at the top to see its price ladder',
    subtitle: lad ? 'Source: UN Comtrade exports (value / weight). World = all exporting countries; ' + (c ? c.name : 'the country') + ' = its own exports' +
      (chartYearC && chartYearC !== chartYear ? ' (' + chartYearC + ')' : '') + '. Steps run from raw to finished.' : '',
    series: [{ color: CHART_COLORS.world }, { color: CHART_COLORS.country }], max: chartMax_(chart.slice(1), 1, 2) });
  var first = cz[0];
  setNow_(sh, (c ? c.name : 'no country') + (lad ? ', ' + lad.name : ', all products') + '. ' +
    (first && isNum_(first.extra) && first.extra > 0 ? 'Biggest value lost: ' + first.l.name + ' (' + money_(first.extra) + ' a year one step up).' : '') + ' Chart to the right of the page.');
}

/** Short version for the Country_Profile: the three biggest values lost. */
function renderProfileLadder_(C, c) {
  var LD = readLadder_();
  C.text('D4. VALUE LOST ON RAW EXPORTS (UN Comtrade; see Value_Ladder)', 'h2');
  if (!LD.years.length) { C.text('Export figures appear after menu > 2. Download real data.', 'note'); return; }
  var zs = LADDERS.map(function (l) { return ladderSummary_(LD, l, c.iso); }).filter(function (z) { return z && z.raw.v > 0; })
    .sort(function (a, b) { return (isNum_(b.extra) ? b.extra : -1) - (isNum_(a.extra) ? a.extra : -1) || b.raw.v - a.raw.v; });
  if (!zs.length) { C.text(c.name + ' reported no raw exports of the ' + LADDERS.length + ' products on the Value_Ladder page.', 'note'); return; }
  zs.slice(0, 3).forEach(function (z, i) {
    var s0 = z.l.steps[0];
    var t = (i + 1) + '. ' + z.l.name + ': ' + c.name + (z.mirror ? ' (figures from the countries that bought from it)' : '') + ' sold ' + (z.raw.t > 0 ? fmtTonnes_(z.raw.t) + ' of ' : '') + s0.name.toLowerCase() + ' for ' + money_(z.raw.v) + ' in ' + z.year +
      (isNum_(z.raw.p) ? ' (' + kgPrice_(z.raw.p) + ' per kg)' : '') + ', ' + shareText_(z.raw.share) + ' of the world\'s.';
    if (isNum_(z.extra) && z.extra > 0) t += ' Made into ' + z.upStep.name.toLowerCase() + ' first (world price ' + kgPrice_(z.upPrice) + ' per kg), it would sell for about ' + money_(z.worthUp) + ': ' + money_(z.extra) + ' more a year. Business: ' + (z.upStep.biz || '') + '.';
    else if (z.l.up) t += ' At these prices the next step (' + z.l.steps[z.l.up.to].name.toLowerCase() + ') would not earn more.';
    else t += ' Higher steps: ' + z.l.steps.slice(1).map(function (s, k) { return s.name.toLowerCase() + ' ' + kgPrice_(z.steps[k + 1].wp) + '/kg'; }).join(', ') + '.';
    C.text(t, null, 140);
  });
  if (LD.meta && LD.meta.mode === 'SAMPLE') C.text('SAMPLE: invented practice numbers.', 'redtext');
}
