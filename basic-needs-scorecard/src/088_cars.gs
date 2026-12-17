// ======================================================================================
// CAR IMPORTS: how much each African country spends on cars, who sells them, new or used, what the sellers
// earn from Africa, the raw materials Africa sells that go into cars, and what old cars, tyres and batteries
// are worth recycled. Context only: nothing here changes a score.
// ======================================================================================
var CAR_COLS = ['Kind', 'ISO3', 'Country', 'Year', 'Partner ISO3', 'Partner', 'HS code', 'Value (US$)', 'Number', 'Kg', 'Source', 'Downloaded'];
// Kinds of rows on Car_Data:
//   IMPORT  an African country's car imports (HS 8703) from one seller (Partner WLD = the total from everyone)
//   TYPE    an African country's imports from everyone of one car type, of tyres or of car batteries
//   EXPORT  an African country's exports to everyone: cars, car parts, wiring sets, tyres
//   SELLER  every exporter in the world: its car exports to everyone (gives its usual price per car)
//   WORLDX  scrap and metals: WORLD = all exporters together (the world price), plus each African exporter
var CAR_CODE = '8703';
var CAR_TYPES = [
  { code: '870321', name: 'Petrol, engine up to 1.0 litre', group: 'Petrol' },
  { code: '870322', name: 'Petrol, 1.0 to 1.5 litres', group: 'Petrol' },
  { code: '870323', name: 'Petrol, 1.5 to 3.0 litres', group: 'Petrol' },
  { code: '870324', name: 'Petrol, over 3.0 litres', group: 'Petrol' },
  { code: '870331', name: 'Diesel, up to 1.5 litres', group: 'Diesel' },
  { code: '870332', name: 'Diesel, 1.5 to 2.5 litres', group: 'Diesel' },
  { code: '870333', name: 'Diesel, over 2.5 litres', group: 'Diesel' },
  { code: '870340', name: 'Hybrid, petrol (not plug-in)', group: 'Hybrid' },
  { code: '870350', name: 'Hybrid, diesel (not plug-in)', group: 'Hybrid' },
  { code: '870360', name: 'Plug-in hybrid, petrol', group: 'Hybrid' },
  { code: '870370', name: 'Plug-in hybrid, diesel', group: 'Hybrid' },
  { code: '870380', name: 'Electric only', group: 'Electric' },
  { code: '870390', name: 'Other cars', group: 'Other' }
];
var CAR_EXTRA_IMPORTS = [
  { code: '4011', name: 'New tyres (all vehicles)' },
  { code: '4012', name: 'Used and retreaded tyres' },
  { code: '850710', name: 'Lead-acid batteries for starting engines' }
];
var CAR_EXPORTS = [
  { code: '8703', name: 'Cars' },
  { code: '8708', name: 'Car parts' },
  { code: '854430', name: 'Wiring sets for vehicles' },
  { code: '4011', name: 'Tyres' }
];
// What a typical car of about 1.3 tonnes holds that a recycler can sell (industry averages), and the
// UN Comtrade code whose world price per kg values it (scrap codes, or the metal where the scrap has no code).
var CAR_MATERIALS = [
  { name: 'Steel and iron (body, frame, engine block)', code: '7204', kg: 900, scrap: true },
  { name: 'Aluminium (engine parts, wheels)', code: '7602', kg: 90, scrap: true },
  { name: 'Copper (wiring, starter, alternator)', code: '7404', kg: 20, scrap: true },
  { name: 'Lead (from the battery)', code: '7801', kg: 9, scrap: false },
  { name: 'Platinum, palladium, rhodium (exhaust catalyst, about 2 grams)', code: '7110', kg: 0.002, scrap: false },
  { name: 'Rubber (4 tyres)', code: '4004', kg: 32, scrap: true }
];
var CAR_WORLDX = ['7204', '7602', '7404', '4004', '7801', '7110'];
var CAR_KG = 1350;            // kg per car, to estimate the number of cars when only the weight is reported
var CAR_USED_SHARE = 0.5;     // a car costing under half of what the seller usually gets per car is taken as used
var CAR_USED_PRICE = 10000;   // used when the seller's usual price is unknown
var TYRE_RUBBER = 0.7, TYRE_STEEL = 0.15, BATTERY_LEAD = 0.6;
var CAR_YEARS_BACK = [2, 3];
var CAR_IMP_CHUNK = 6, CAR_TYPE_CHUNK = 18, CAR_MIRROR_CHUNK = 5, CAR_QUERIES_PER_STEP = 3;
var CAR_SELLER_SOURCE = 'sellers';
// Ladders whose raw step goes into a car (see Value_Ladder), and what it becomes there.
var CAR_LADDERS = [
  { id: 'RUBBER', as: 'tyres, hoses, seals' }, { id: 'IRON', as: 'steel body and frame' }, { id: 'ALU', as: 'engine parts, wheels' },
  { id: 'COPPER', as: 'wiring and motors' }, { id: 'COBALT', as: 'batteries of electric cars' }
];
// Brands made or sold in a seller country: a hint only (trade data does not name brands). Used cars carry the
// brands that people in the selling country drove, not only the brands made there.
var CAR_BRANDS = {
  JPN: 'Toyota, Nissan, Honda, Mazda, Suzuki, Mitsubishi, Subaru (Japan\'s own roads are mostly Japanese brands, so used cars from Japan are too)',
  GBR: 'used: what British drivers bought (Ford, Vauxhall, Volkswagen, Toyota, BMW, Mercedes-Benz, Nissan); new: Land Rover, Jaguar, Mini, Nissan, Toyota',
  DEU: 'Volkswagen, Mercedes-Benz, BMW, Audi, Porsche, Opel',
  CHN: 'Chery, Geely, BYD, Great Wall (Haval), Changan, MG, JAC; also foreign brands built in China',
  IND: 'Suzuki, Hyundai, Toyota, Kia, Tata, Mahindra, Renault, Nissan; also three-wheelers (Bajaj)',
  KOR: 'Hyundai, Kia', THA: 'Toyota, Isuzu, Mitsubishi, Nissan, Ford, Mazda (Thai factories)',
  USA: 'used: Ford, Chevrolet, Toyota, Honda, Jeep, Nissan; new: Ford, Jeep, Tesla, BMW and Mercedes-Benz SUVs built in the USA',
  ZAF: 'Toyota, Volkswagen, BMW, Mercedes-Benz, Ford, Nissan, Isuzu (South African factories)',
  MAR: 'Renault, Dacia, Peugeot, Citroen, Fiat, Opel (Moroccan factories)', EGY: 'Hyundai, Nissan, Chery, MG and others assembled in Egypt',
  ESP: 'SEAT, Renault, Volkswagen, Peugeot, Citroen, Ford (Spanish factories)', FRA: 'Renault, Peugeot, Citroen, DS',
  ITA: 'Fiat, Alfa Romeo, Jeep, Ferrari, Lamborghini', SVK: 'Volkswagen, Kia, Peugeot, Land Rover (Slovak factories)', CZE: 'Skoda, Hyundai, Toyota',
  MEX: 'Nissan, Volkswagen, Kia, Chevrolet, Ford, Toyota (Mexican factories)', TUR: 'Fiat, Renault, Toyota, Hyundai, Ford (Turkish factories)',
  ARE: 'cars re-sold from Dubai, new and used: mostly Toyota, Nissan, Lexus, Hyundai, Kia, Mitsubishi',
  BEL: 'used: European brands; new: Volvo, Audi (Belgian factories)', NLD: 'used: the European and Japanese brands Dutch drivers bought',
  SWE: 'Volvo, Polestar', HUN: 'Suzuki, Mercedes-Benz, Audi, BMW', ROU: 'Dacia, Ford', POL: 'Toyota, Volkswagen, Stellantis (Polish factories)',
  CAN: 'Toyota, Honda, Ford, Chevrolet (Canadian factories)', BRA: 'Fiat, Volkswagen, Chevrolet, Toyota, Renault (Brazilian factories)',
  IDN: 'Toyota, Daihatsu, Suzuki, Mitsubishi, Honda (Indonesian factories)', SGP: 'used Japanese and Korean brands (Singapore drivers sell their cars young)',
  AUS: 'used: Toyota, Mazda, Hyundai, Ford, Mitsubishi', SAU: 'cars re-sold from Saudi Arabia: Toyota, Hyundai, Nissan, Ford',
  AUT: 'Mercedes-Benz, BMW, Jaguar (Austrian factories)', PRT: 'Volkswagen, Peugeot, Citroen (Portuguese factories)', MYS: 'Proton, Perodua, Toyota',
  NAM: 'cars re-sold through Walvis Bay, mostly used Japanese brands', TZA: 'cars re-sold through Dar es Salaam, mostly used Japanese brands'
};

function carYears_() { var y = thisYear_(); return CAR_YEARS_BACK.map(function (b) { return y - b; }); }
function carMeta_() { try { return JSON.parse(props_().getProperty('CAR_META') || 'null'); } catch (e) { return null; } }
function setCarMeta_(m) { props_().setProperty('CAR_META', JSON.stringify(m)); }
function carChunk_(list, n, i) { return list.slice(i * n, (i + 1) * n); }

/** The UN Comtrade questions for one year, in order (the sellers' figures for silent countries come last). */
function carQueries_(year) {
  var q = [], i;
  for (i = 0; i * CAR_IMP_CHUNK < COUNTRIES.length; i++) q.push({ k: 'IMP', i: i });
  for (i = 0; i * CAR_TYPE_CHUNK < COUNTRIES.length; i++) q.push({ k: 'TYP', i: i });
  q.push({ k: 'EXP' }, { k: 'SEL' }, { k: 'WX', i: 0 }, { k: 'WX', i: 1 }, { k: 'MIR' });
  return q.map(function (x) { x.year = year; return x; });
}
/** Background steps: a few questions each. Each step stores only {year, part} (the job property must stay small). */
function carSteps_() {
  var out = [];
  carYears_().forEach(function (y) {
    var n = carQueries_(y).length;
    for (var p = 0; p * CAR_QUERIES_PER_STEP < n; p++) out.push({ fn: 'stepCars', arg: { year: y, part: p } });
  });
  return out;
}
function carStepQueries_(arg) { return carQueries_(arg.year).slice(arg.part * CAR_QUERIES_PER_STEP, (arg.part + 1) * CAR_QUERIES_PER_STEP); }
function carQueryText_(q) {
  switch (q.k) {
    case 'IMP': return 'car imports by seller (' + carChunk_(COUNTRIES, CAR_IMP_CHUNK, q.i).map(function (c) { return c[1]; }).join(', ') + ')';
    case 'TYP': return 'car types, tyres and batteries (group ' + (q.i + 1) + ')';
    case 'EXP': return 'African exports of cars, parts and tyres';
    case 'SEL': return 'car exports of every country';
    case 'WX': return 'scrap and metal prices';
    case 'MIR': return 'sellers\' figures for countries that did not report';
  }
  return q.k;
}

function carUrl_(p, key) {
  var base = key ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS';
  return base + '?' + (p.reporters ? 'reporterCode=' + p.reporters.join(',') + '&' : '') + 'period=' + p.year +
    (p.partners ? '&partnerCode=' + p.partners.join(',') : '') + '&partner2Code=0&cmdCode=' + p.codes.join(',') +
    '&flowCode=' + p.flow + '&customsCode=C00&motCode=0&includeDesc=true';
}
/** The Comtrade question(s) behind one query: [{reporters, partners, codes, flow}]. MIR needs the rows already saved. */
function carRequests_(q, rows) {
  var C = function (i, n) { return carChunk_(COUNTRIES, n, i).map(function (c) { return c[2]; }); };
  var all = COUNTRIES.map(function (c) { return c[2]; });
  switch (q.k) {
    case 'IMP': return [{ reporters: C(q.i, CAR_IMP_CHUNK), codes: [CAR_CODE], flow: 'M' }];
    case 'TYP': return [{ reporters: C(q.i, CAR_TYPE_CHUNK), partners: [0], codes: CAR_TYPES.map(function (t) { return t.code; }).concat(CAR_EXTRA_IMPORTS.map(function (t) { return t.code; })), flow: 'M' }];
    case 'EXP': return [{ reporters: all, partners: [0], codes: CAR_EXPORTS.map(function (t) { return t.code; }), flow: 'X' }];
    case 'SEL': return [{ partners: [0], codes: [CAR_CODE], flow: 'X' }];
    case 'WX': return [{ partners: [0], codes: CAR_WORLDX.slice(q.i * 3, q.i * 3 + 3), flow: 'X' }];
    case 'MIR':
      var miss = carMissing_(rows, q.year), out = [];
      for (var i = 0; i < miss.length; i += CAR_MIRROR_CHUNK) out.push({ partners: miss.slice(i, i + CAR_MIRROR_CHUNK), codes: [CAR_CODE], flow: 'X' });
      return out;
  }
  return [];
}
/** African countries (Comtrade codes) with no car import figure of their own for a year. */
function carMissing_(rows, year) {
  var have = {};
  rows.forEach(function (r) { if (r[0] === 'IMPORT' && r[3] === year && r[10] !== CAR_SELLER_SOURCE && r[4] === 'WLD' && toNum_(r[7]) > 0) have[r[1]] = true; });
  return COUNTRIES.filter(function (c) { return !have[c[0]]; }).map(function (c) { return c[2]; });
}
/** One answer split at the 500-row limit of the free service (by reporters, then by partners, then by codes). */
function fetchCarRows_(p, S) {
  var limit = S.COMTRADE_KEY ? 100000 : 500;
  var headers = S.COMTRADE_KEY ? { 'Ocp-Apim-Subscription-Key': S.COMTRADE_KEY } : {};
  var queue = [p], rows = [], cut = [];
  while (queue.length) {
    var x = queue.shift();
    var j = JSON.parse(fetchText_(carUrl_(x, S.COMTRADE_KEY), headers));
    Utilities.sleep(1200); // the free preview service allows about one call per second
    if (!j || !Array.isArray(j.data)) throw new Error('UN Comtrade answer not understood: ' + String(j && (j.error || j.message) || '').slice(0, 150));
    if (j.data.length >= limit) {
      var split = function (key) { var h = Math.ceil(x[key].length / 2); var a = {}, b = {}; Object.keys(x).forEach(function (k) { a[k] = x[k]; b[k] = x[k]; }); a[key] = x[key].slice(0, h); b[key] = x[key].slice(h); queue.unshift(b); queue.unshift(a); };
      if (x.reporters && x.reporters.length > 1) { split('reporters'); continue; }
      if (x.partners && x.partners.length > 1) { split('partners'); continue; }
      if (x.codes.length > 1) { split('codes'); continue; }
      cut.push(x.codes.join(','));
    }
    rows = rows.concat(j.data);
  }
  return { rows: rows, cut: cut };
}
function carQty_(r) {
  var unit = String(r.qtyUnitAbbr || ''), au = String(r.altQtyUnitAbbr || '');
  if (unit === 'u' && Number(r.qty) > 0) return Number(r.qty);
  if (au === 'u' && Number(r.altQty) > 0) return Number(r.altQty);
  return 0;
}
/** API answers into Car_Data rows for one query. */
function carRowsFromApi_(q, api) {
  var isoByCt = {}, when = nowText_();
  COUNTRIES.forEach(function (c) { isoByCt[Number(c[2])] = c; });
  var out = [], wx = {};
  api.forEach(function (r) {
    if (r.partner2Code !== undefined && Number(r.partner2Code) !== 0) return;
    if (r.motCode !== undefined && Number(r.motCode) !== 0) return;
    if (r.customsCode && r.customsCode !== 'C00') return;
    var v = Number(r.primaryValue || 0);
    if (!(v > 0)) return;
    var rep = Number(r.reporterCode), part = Number(r.partnerCode), code = String(r.cmdCode);
    if (rep === 0 || rep === 97 || part === 97) return; // EU totals
    var n = carQty_(r), kg = Number(r.netWgt || 0) > 0 ? Number(r.netWgt) : 0;
    var repC = isoByCt[rep], partIso = part === 0 ? 'WLD' : String(r.partnerISO || part), partName = part === 0 ? 'World' : String(r.partnerDesc || partIso);
    var row = function (kind, iso, name, piso, pname, src) { return [kind, iso, name, q.year, piso, pname, code, round_(v, 0), n ? round_(n, 0) : '', kg ? round_(kg, 0) : '', src || 'reported', when]; };
    switch (q.k) {
      case 'IMP': if (repC && r.flowCode === 'M' && code === CAR_CODE) out.push(row('IMPORT', repC[0], repC[1], partIso, partName)); break;
      case 'TYP': if (repC && part === 0 && r.flowCode === 'M') out.push(row('TYPE', repC[0], repC[1], 'WLD', 'World')); break;
      case 'EXP': if (repC && part === 0 && r.flowCode === 'X') out.push(row('EXPORT', repC[0], repC[1], 'WLD', 'World')); break;
      case 'SEL': if (part === 0 && r.flowCode === 'X' && code === CAR_CODE && !repC) out.push(row('SELLER', String(r.reporterISO || rep), String(r.reporterDesc || rep), 'WLD', 'World')); break;
      case 'WX':
        if (part !== 0 || r.flowCode !== 'X') break;
        var w = wx[code] = wx[code] || { v: 0, kg: 0, kgv: 0, n: 0 };
        w.v += v; w.n++; if (kg > 0) { w.kg += kg; w.kgv += v; }
        if (repC) out.push(row('WORLDX', repC[0], repC[1], 'WLD', 'World'));
        break;
      case 'MIR':
        var c = isoByCt[part];
        if (c && r.flowCode === 'X' && code === CAR_CODE && !isoByCt[rep]) out.push(row('IMPORT', c[0], c[1], String(r.reporterISO || rep), String(r.reporterDesc || rep), CAR_SELLER_SOURCE));
        break;
    }
  });
  // the world price per kg: all exporters with a weight (Number = how many exporters)
  Object.keys(wx).forEach(function (code) {
    var w = wx[code];
    out.push(['WORLDX', 'WORLD', 'All exporters', q.year, 'WLD', 'World', code, round_(w.kgv, 0), w.n, round_(w.kg, 0), 'reported', when]);
  });
  if (q.k === 'MIR') {
    // the total per silent country: the sum of what its sellers reported
    var tot = {};
    out.forEach(function (r) { var t = tot[r[1]] = tot[r[1]] || { name: r[2], v: 0, n: 0, kg: 0 }; t.v += r[7]; t.n += toNum_(r[8]) || 0; t.kg += toNum_(r[9]) || 0; });
    Object.keys(tot).forEach(function (iso) { var t = tot[iso]; out.push(['IMPORT', iso, t.name, q.year, 'WLD', 'World', CAR_CODE, round_(t.v, 0), t.n ? round_(t.n, 0) : '', t.kg ? round_(t.kg, 0) : '', CAR_SELLER_SOURCE, nowText_()]); });
  }
  return out;
}
/** Which saved rows one query replaces. */
function carSlot_(q) {
  var isos = {};
  if (q.k === 'IMP') carChunk_(COUNTRIES, CAR_IMP_CHUNK, q.i).forEach(function (c) { isos[c[0]] = true; });
  if (q.k === 'TYP') carChunk_(COUNTRIES, CAR_TYPE_CHUNK, q.i).forEach(function (c) { isos[c[0]] = true; });
  var codes = q.k === 'WX' ? CAR_WORLDX.slice(q.i * 3, q.i * 3 + 3) : null;
  return function (r) {
    if (r[3] !== q.year) return false;
    switch (q.k) {
      case 'IMP': return r[0] === 'IMPORT' && r[10] !== CAR_SELLER_SOURCE && !!isos[r[1]];
      case 'TYP': return r[0] === 'TYPE' && !!isos[r[1]];
      case 'EXP': return r[0] === 'EXPORT';
      case 'SEL': return r[0] === 'SELLER';
      case 'WX': return r[0] === 'WORLDX' && codes.indexOf(String(r[6])) >= 0;
      case 'MIR': return r[0] === 'IMPORT' && r[10] === CAR_SELLER_SOURCE;
    }
    return false;
  };
}

function downloadCars_(arg, job) {
  var S = readSettings_();
  carStepQueries_(arg).forEach(function (q) {
    var meta = carMeta_() || {};
    var dropAll = meta.mode !== 'REAL'; // the first real answer removes the SAMPLE rows
    var old = dropAll ? [] : readCarRows_();
    var reqs = carRequests_(q, old), api = [], cut = [];
    try {
      reqs.forEach(function (p) { p.year = q.year; var g = fetchCarRows_(p, S); api = api.concat(g.rows); cut = cut.concat(g.cut); });
    } catch (e) {
      jobError_(job, 'UN Comtrade ' + carQueryText_(q) + ' ' + q.year + ': ' + e.message);
      log_(job ? job.name : 'download', 'UN Comtrade ' + carQueryText_(q) + ' ' + q.year + ': ' + e.message);
      meta.failed = (meta.failed || 0) + 1; setCarMeta_(meta);
      return; // the rows from last time are kept
    }
    if (cut.length) log_(job ? job.name : 'download', 'Car figures for ' + cut.join(', ') + ' in ' + q.year + ' may be incomplete (500-row limit of the free service).');
    var slot = carSlot_(q);
    writeCars_(old.filter(function (r) { return !slot(r); }).concat(carRowsFromApi_(q, api)));
    meta = carMeta_() || {};
    if (dropAll) { meta.done = 0; meta.failed = meta.failed || 0; }
    meta.mode = 'REAL'; meta.when = nowText_(); meta.done = (meta.done || 0) + 1; meta.msg = '';
    setCarMeta_(meta);
  });
}
function resetCarCount_() {
  var m = carMeta_() || {};
  m.done = 0; m.failed = 0; m.steps = carYears_().reduce(function (s, y) { return s + carQueries_(y).length; }, 0);
  setCarMeta_(m);
}
function finishCars_(job) {
  var m = carMeta_() || {};
  if (m.mode !== 'REAL') {
    writeCars_([]);
    m.mode = 'FAILED'; m.msg = 'UN Comtrade car figures could not be downloaded (see Log)';
    jobError_(job, 'Car imports: ' + m.msg);
  } else if (!m.done) m.msg = 'Refresh failed, older figures kept';
  else m.msg = m.failed ? m.failed + ' of ' + (m.steps || '?') + ' car downloads failed; older figures are kept for those' : '';
  setCarMeta_(m);
}
function writeCars_(rows) {
  var sh = sh_(T.CARDATA);
  if (!sh) return;
  var order = { IMPORT: 0, TYPE: 1, EXPORT: 2, SELLER: 3, WORLDX: 4 };
  rows = rows.slice().sort(function (a, b) {
    return (order[a[0]] - order[b[0]]) || (b[3] - a[3]) || (a[1] < b[1] ? -1 : (a[1] > b[1] ? 1 : 0)) || ((toNum_(b[7]) || 0) - (toNum_(a[7]) || 0));
  });
  // codes are stored as "HS 8703": a cell would turn 850710 into a number and drop leading zeros of others
  writeTable_(sh, CAR_COLS, rows.map(function (r) { r = r.slice(); r[6] = 'HS ' + r[6]; return r; }));
}
function readCarRows_() {
  var sh = sh_(T.CARDATA);
  if (!sh || sh.getLastRow() <= L.CONTENT) return [];
  return sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, CAR_COLS.length).getValues()
    .filter(function (r) { return r[0] !== ''; })
    .map(function (r) { r[3] = Number(r[3]); r[6] = String(r[6]).replace(/^HS /, ''); r[7] = toNum_(r[7]) || 0; return r; });
}

/** SAMPLE car figures (invented) so the page can be tried before the download. */
function writeSampleCars_() {
  var rows = [], when = nowText_(), y = carYears_()[0];
  var sellers = [['JPN', 'Japan', 0.45, 5200], ['CHN', 'China', 0.15, 14000], ['IND', 'India', 0.12, 8000], ['DEU', 'Germany', 0.08, 30000],
    ['GBR', 'United Kingdom', 0.07, 16000], ['ARE', 'United Arab Emirates', 0.06, 12000], ['ZAF', 'South Africa', 0.04, 22000], ['KOR', 'Rep. of Korea', 0.03, 18000]];
  var usual = { JPN: 22000, CHN: 16000, IND: 8500, DEU: 42000, GBR: 40000, ARE: 15000, ZAF: 25000, KOR: 21000 };
  COUNTRIES.forEach(function (c) {
    var rnd = rng_('cars|' + c[0]), cars = Math.round(Math.pow(10, 3 + rnd() * 2.2)), tv = 0, tn = 0;
    sellers.forEach(function (s) {
      if (s[0] === c[0]) return;
      var n = Math.round(cars * s[2] * (0.5 + rnd())), v = n * s[3] * (0.7 + rnd() * 0.6);
      tv += v; tn += n;
      rows.push(['IMPORT', c[0], c[1], y, s[0], s[1], CAR_CODE, Math.round(v), n, n * CAR_KG, 'SAMPLE', when]);
    });
    rows.push(['IMPORT', c[0], c[1], y, 'WLD', 'World', CAR_CODE, Math.round(tv), tn, tn * CAR_KG, 'SAMPLE', when]);
    CAR_TYPES.forEach(function (t, i) { var sh = [0.05, 0.25, 0.35, 0.05, 0.03, 0.12, 0.06, 0.05, 0, 0.01, 0, 0.02, 0.01][i]; if (sh) rows.push(['TYPE', c[0], c[1], y, 'WLD', 'World', t.code, Math.round(tv * sh), Math.round(tn * sh), Math.round(tn * sh * CAR_KG), 'SAMPLE', when]); });
    rows.push(['TYPE', c[0], c[1], y, 'WLD', 'World', '4011', Math.round(tn * 60), tn * 6, tn * 6 * 22, 'SAMPLE', when]);
    rows.push(['TYPE', c[0], c[1], y, 'WLD', 'World', '4012', Math.round(tn * 5), '', tn * 3, 'SAMPLE', when]);
    rows.push(['TYPE', c[0], c[1], y, 'WLD', 'World', '850710', Math.round(tn * 30), tn, tn * 14, 'SAMPLE', when]);
    if (c[0] === 'ZAF' || c[0] === 'MAR') {
      rows.push(['EXPORT', c[0], c[1], y, 'WLD', 'World', CAR_CODE, 5e9, 250000, 250000 * CAR_KG, 'SAMPLE', when]);
      rows.push(['EXPORT', c[0], c[1], y, 'WLD', 'World', '8708', 1e9, '', 1e8, 'SAMPLE', when]);
    }
    if (rnd() < 0.3) rows.push(['EXPORT', c[0], c[1], y, 'WLD', 'World', '854430', Math.round(1e7 + rnd() * 1e9), '', '', 'SAMPLE', when]);
  });
  Object.keys(usual).forEach(function (iso) { rows.push(['SELLER', iso, iso, y, 'WLD', 'World', CAR_CODE, usual[iso] * 1e5, 1e5, 1e5 * CAR_KG, 'SAMPLE', when]); });
  [['7204', 0.45], ['7602', 1.7], ['7404', 5.5], ['4004', 0.15], ['7801', 2.3], ['7110', 40000]].forEach(function (p) {
    rows.push(['WORLDX', 'WORLD', 'All exporters', y, 'WLD', 'World', p[0], Math.round(p[1] * 1e9), 100, 1e9, 'SAMPLE', when]);
  });
  rows.push(['WORLDX', 'ZAF', 'South Africa', y, 'WLD', 'World', '7110', 1.2e10, '', 300000, 'SAMPLE', when]);
  rows.push(['WORLDX', 'NGA', 'Nigeria', y, 'WLD', 'World', '7204', 1e8, '', 2.2e8, 'SAMPLE', when]);
  writeCars_(rows);
  setCarMeta_({ mode: 'SAMPLE', when: when, done: 0, failed: 0, msg: 'Invented practice numbers' });
}

// ---------- Reading and summing ----------
function readCars_() {
  var rows = readCarRows_(), by = {}, seller = {}, wx = {}, years = {};
  var reported = {};
  rows.forEach(function (r) { if (r[0] === 'IMPORT' && r[10] !== CAR_SELLER_SOURCE && r[4] === 'WLD' && r[7] > 0) reported[r[1] + '|' + r[3]] = true; });
  rows.forEach(function (r) {
    var kind = r[0], iso = r[1], y = r[3], code = r[6];
    var x = { iso: r[4], name: r[5], v: r[7], n: toNum_(r[8]) || 0, kg: toNum_(r[9]) || 0, src: r[10] };
    years[y] = true;
    if (kind === 'SELLER') { (seller[y] = seller[y] || {})[iso] = { name: r[2], v: x.v, n: x.n, kg: x.kg }; return; }
    if (kind === 'WORLDX') { var w = (wx[y] = wx[y] || {})[code] = wx[y][code] || { world: null, af: {} }; if (iso === 'WORLD') w.world = x; else w.af[iso] = x; return; }
    if (kind === 'IMPORT' && r[10] === CAR_SELLER_SOURCE && reported[iso + '|' + y]) return; // the country reports now
    var e = (by[iso] = by[iso] || {})[y] = by[iso][y] || { world: null, partners: [], types: {}, exp: {}, mirror: false };
    if (kind === 'IMPORT') { if (r[4] === 'WLD') e.world = x; else e.partners.push(x); if (r[10] === CAR_SELLER_SOURCE) e.mirror = true; }
    else if (kind === 'TYPE') e.types[code] = x;
    else if (kind === 'EXPORT') e.exp[code] = x;
  });
  return { by: by, seller: seller, wx: wx, years: Object.keys(years).map(Number).sort(function (a, b) { return b - a; }), meta: carMeta_() };
}
/** Number of cars: as reported, or estimated from the weight (about 1,350 kg a car). */
function carCount_(x) { return x.n > 0 ? { n: x.n, est: false } : (x.kg > 0 ? { n: x.kg / CAR_KG, est: true } : { n: null, est: false }); }
/** The seller's usual price per car: its car exports to the whole world (that year, else the other year). */
function sellerPrice_(CD, iso, year) {
  var ys = [year].concat(CD.years.filter(function (y) { return y !== year; }));
  for (var i = 0; i < ys.length; i++) {
    var s = CD.seller[ys[i]] && CD.seller[ys[i]][iso];
    if (s && s.v > 0) { var c = carCount_(s); if (c.n > 0) return s.v / c.n; }
  }
  return null;
}
function carYear_(CD, iso) {
  var e = CD.by[iso];
  if (!e) return null;
  var ys = Object.keys(e).map(Number).filter(function (y) { return e[y].world && e[y].world.v > 0; }).sort(function (a, b) { return b - a; });
  return ys.length ? ys[0] : null;
}
/** Everything about one African country's cars in its newest year. */
function carSummary_(CD, iso) {
  var y = carYear_(CD, iso);
  if (y === null) return null;
  var e = CD.by[iso][y], af = africaIsos_();
  var tot = carCount_(e.world);
  var out = { iso: iso, year: y, v: e.world.v, n: tot.n, est: tot.est, mirror: e.mirror, partners: [], usedV: 0, newV: 0, usedN: 0, newN: 0, unknownV: 0,
    outsideV: 0, partnerV: 0, types: e.types, exp: e.exp };
  e.partners.forEach(function (p) {
    var c = carCount_(p), price = c.n > 0 ? p.v / c.n : null, usual = sellerPrice_(CD, p.iso, y);
    var used = !isNum_(price) ? null : (isNum_(usual) ? price < CAR_USED_SHARE * usual : price < CAR_USED_PRICE);
    var z = { iso: p.iso, name: p.name, v: p.v, n: c.n, est: c.est, price: price, usual: usual, used: used, africa: !!af[p.iso] };
    out.partners.push(z);
    out.partnerV += p.v;
    if (!z.africa) out.outsideV += p.v;
    if (used === true) { out.usedV += p.v; out.usedN += c.n || 0; } else if (used === false) { out.newV += p.v; out.newN += c.n || 0; } else out.unknownV += p.v;
  });
  out.partners.sort(function (a, b) { return b.v - a.v; });
  out.price = out.n > 0 ? out.v / out.n : null;
  var known = out.usedV + out.newV;
  out.usedShare = known > 0 ? 100 * out.usedV / known : null;
  out.usedNShare = out.usedN + out.newN > 0 ? 100 * out.usedN / (out.usedN + out.newN) : null;
  // new cars in money: the share of new cars applied to the whole total (the sellers do not always add up to the total)
  out.newTotal = isNum_(out.usedShare) ? out.v * (100 - out.usedShare) / 100 : null;
  out.outsideShare = out.partnerV > 0 ? 100 * out.outsideV / out.partnerV : null;
  out.top = out.partners[0] || null;
  return out;
}
function carTypeSums_(types) {
  var g = { Petrol: { v: 0, n: 0 }, Diesel: { v: 0, n: 0 }, Hybrid: { v: 0, n: 0 }, Electric: { v: 0, n: 0 }, Other: { v: 0, n: 0 } };
  CAR_TYPES.forEach(function (t) { var x = types[t.code]; if (x) { g[t.group].v += x.v; g[t.group].n += carCount_(x).n || 0; } });
  return g;
}
/** World price per kg of a scrap or metal code (newest year with one). */
function carWorldPrice_(CD, code) {
  for (var i = 0; i < CD.years.length; i++) {
    var w = CD.wx[CD.years[i]] && CD.wx[CD.years[i]][code];
    if (w && w.world && w.world.kg > 0 && w.world.v > 0) return { p: w.world.v / w.world.kg, year: CD.years[i] };
  }
  return null;
}
/** A country's own exports of a scrap or metal code (its newest year). */
function carWorldxOf_(CD, code, iso) {
  for (var i = 0; i < CD.years.length; i++) {
    var w = CD.wx[CD.years[i]] && CD.wx[CD.years[i]][code];
    if (w && w.af[iso]) return { v: w.af[iso].v, kg: w.af[iso].kg, year: CD.years[i] };
  }
  return null;
}
/** Recycling value: old cars (one car scrapped for each car bought, once the fleet stops growing), tyres and batteries. */
function carRecycling_(CD, z) {
  var out = { materials: [], perCar: 0, cars: z && z.n > 0 ? z.n : 0, carsYear: 0, tyres: null, batteries: null };
  CAR_MATERIALS.forEach(function (m) {
    var wp = carWorldPrice_(CD, m.code);
    var per = wp ? m.kg * wp.p : null;
    out.materials.push({ m: m, price: wp ? wp.p : null, perCar: per, year: per !== null ? per * out.cars : null });
    if (per !== null) out.perCar += per;
  });
  out.carsYear = out.perCar * out.cars;
  if (z) {
    var t1 = z.types['4011'], t2 = z.types['4012'], kg = (t1 ? t1.kg : 0) + (t2 ? t2.kg : 0);
    var rub = carWorldPrice_(CD, '4004'), st = carWorldPrice_(CD, '7204');
    if (kg > 0) out.tyres = { kg: kg, n: t1 && t1.n > 0 ? t1.n : null, v: (rub ? kg * TYRE_RUBBER * rub.p : 0) + (st ? kg * TYRE_STEEL * st.p : 0) };
    var b = z.types['850710'], lead = carWorldPrice_(CD, '7801');
    if (b && b.kg > 0) out.batteries = { kg: b.kg, n: b.n || null, v: lead ? b.kg * BATTERY_LEAD * lead.p : null };
  }
  out.total = out.carsYear + (out.tyres ? out.tyres.v : 0) + (out.batteries && out.batteries.v ? out.batteries.v : 0);
  return out;
}
/** Sum of several country summaries (Africa). */
function carAfrica_(CD) {
  var zs = COUNTRIES.map(function (c) { return carSummary_(CD, c[0]); }).filter(function (z) { return z; });
  var a = { iso: 'AFRICA', v: 0, n: 0, usedV: 0, newV: 0, usedN: 0, newN: 0, outsideV: 0, partnerV: 0, types: {}, exp: {}, countries: zs.length, newTotal: 0, years: {} };
  zs.forEach(function (z) {
    a.v += z.v; a.n += z.n || 0; a.usedV += z.usedV; a.newV += z.newV; a.usedN += z.usedN; a.newN += z.newN; a.outsideV += z.outsideV; a.partnerV += z.partnerV;
    a.newTotal += z.newTotal || 0; a.years[z.year] = true;
    Object.keys(z.types).forEach(function (k) { var t = a.types[k] = a.types[k] || { v: 0, n: 0, kg: 0 }; t.v += z.types[k].v; t.n += z.types[k].n; t.kg += z.types[k].kg; });
  });
  a.price = a.n > 0 ? a.v / a.n : null;
  a.usedShare = a.usedV + a.newV > 0 ? 100 * a.usedV / (a.usedV + a.newV) : null;
  a.usedNShare = a.usedN + a.newN > 0 ? 100 * a.usedN / (a.usedN + a.newN) : null;
  a.outsideShare = a.partnerV > 0 ? 100 * a.outsideV / a.partnerV : null;
  a.list = zs;
  return a;
}
/** Who sells cars to Africa: every seller's sales summed over the African countries. */
function carSellers_(A) {
  var s = {};
  A.list.forEach(function (z) {
    z.partners.forEach(function (p) {
      var x = s[p.iso] = s[p.iso] || { iso: p.iso, name: p.name, v: 0, n: 0, usedV: 0, knownV: 0, buyers: [], africa: p.africa };
      x.v += p.v; x.n += p.n || 0;
      if (p.used !== null) { x.knownV += p.v; if (p.used) x.usedV += p.v; }
      x.buyers.push({ iso: z.iso, v: p.v });
    });
  });
  return Object.keys(s).map(function (k) { var x = s[k]; x.price = x.n > 0 ? x.v / x.n : null; x.usedShare = x.knownV > 0 ? 100 * x.usedV / x.knownV : null;
    x.buyers.sort(function (a, b) { return b.v - a.v; }); return x; }).sort(function (a, b) { return b.v - a.v; });
}
/** What a country (or Africa, iso null) sells raw that goes into cars. */
function carMaterialsSold_(iso) {
  var LD = readLadder_(), out = [];
  CAR_LADDERS.forEach(function (cl) {
    var l = LADDERS.filter(function (x) { return x.id === cl.id; })[0];
    if (!l) return;
    var z = LD.years.length ? ladderSummary_(LD, l, iso) : null;
    if (z && z.raw.v > 0) out.push({ name: l.steps[0].name, v: z.raw.v, year: z.year, as: cl.as });
  });
  return out;
}
/** The newest value of an indicator on the Data tab. */
function newestValue_(D, id, iso) {
  var s = series_(D, id, iso), ys = Object.keys(s).map(Number).filter(function (y) { return isNum_(s[y]); }).sort(function (a, b) { return b - a; });
  return ys.length ? s[ys[0]] : null;
}
function carBrands_(iso) { return CAR_BRANDS[iso] || ''; }
function carPriceText_(p) { return isNum_(p) ? '$' + Math.round(p).toLocaleString('en-US') : '-'; }
function carNumText_(n, est) { return isNum_(n) && n > 0 ? (est ? 'about ' : '') + Math.round(n).toLocaleString('en-US') : '-'; }
function carUsedText_(z) { return z.used === null ? 'unknown' : (z.used ? 'likely used' : 'likely new'); }

// ---------- The page ----------
function renderCars_() {
  var sh = sh_(T.CARS);
  var pv = pickerValues_(sh);
  var c = null;
  countries_().forEach(function (x) { if (x.name === pv[0]) c = x; });
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  var CD = readCars_(), meta = CD.meta || {};
  if (!CD.years.length) {
    C.text('No car figures yet. Use menu "' + APP.menu + '" > 2. Download real data, or > Download growth, ladder, car and skills data only.', 'redtext');
    C.flush(); setNow_(sh, 'no car figures on the Car_Data tab yet.', false); return;
  }
  var A = carAfrica_(CD), z = c ? carSummary_(CD, c.iso) : null;
  var src = (meta.mode === 'SAMPLE' ? 'SAMPLE: invented practice numbers. ' : '') + 'Source: UN Comtrade, cars (HS 8703) imported by each African country, by selling country, ' +
    carYears_().join(' and ') + ' (each country uses its newest year)' + (meta.when ? ', downloaded ' + meta.when : '') + '. Countries that did not report get the figures their sellers reported (marked *).' +
    (meta.msg && meta.mode !== 'SAMPLE' ? ' Problems: ' + meta.msg : '');
  C.text(src, meta.mode === 'SAMPLE' ? 'redtext' : 'note', 140);
  C.text('Africa bought about ' + carNumText_(A.n) + ' cars for ' + money_(A.v) + ' (' + A.countries + ' countries), ' + carPriceText_(A.price) + ' a car on average. About ' +
    (isNum_(A.usedNShare) ? Math.round(A.usedNShare) + '% of the cars' : '?') + ' were likely used, and ' + (isNum_(A.outsideShare) ? Math.round(A.outsideShare) + '%' : '?') +
    ' of the money went to sellers outside Africa.', 'big', 120);
  if (c && z) {
    C.text(c.name.toUpperCase() + (z.mirror ? ' *' : '') + ': ' + carNumText_(z.n, z.est) + ' cars for ' + money_(z.v) + ' in ' + z.year + ' (' + carPriceText_(z.price) + ' a car). ' +
      (isNum_(z.usedNShare) ? 'About ' + Math.round(z.usedNShare) + '% of the cars were likely used; ' : '') + 'new cars about ' + (isNum_(z.newTotal) ? money_(z.newTotal) : '?') + '. ' +
      (z.top ? 'Biggest seller: ' + z.top.name + ' (' + Math.round(100 * z.top.v / Math.max(z.partnerV, 1)) + '%, ' + carUsedText_(z.top) + ').' : ''), 'big', 120);
  } else if (c) C.text(c.name.toUpperCase() + ': no car import figures in ' + carYears_().join(' or ') + '.', 'big');

  // ---- A. Sellers to the chosen country ----
  C.blank();
  C.text('A. WHERE ' + (c ? c.name.toUpperCase() : 'THE COUNTRY') + '\'S CARS COME FROM' + (z ? ' (' + z.year + ')' : ''), 'h2');
  var h = C.line(['Seller', 'Value (US$)', 'Share %', 'Cars', 'Price per car', 'Seller\'s usual price per car (all its car exports)', 'New or used?', 'Brands made or sold there (a hint, not trade data)']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 8, 1, L.WIDTH - 7); C.height(h, 48);
  if (z) {
    z.partners.slice(0, 15).forEach(function (p) {
      var r = C.line([p.name, p.v, round_(100 * p.v / Math.max(z.partnerV, 1), 1), p.n > 0 ? Math.round(p.n) : '-', isNum_(p.price) ? Math.round(p.price) : '-',
        isNum_(p.usual) ? Math.round(p.usual) : '-', carUsedText_(p), carBrands_(p.iso)]);
      C.merge(r, 8, 1, L.WIDTH - 7); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34); C.fmt('usd', r, 2); C.fmt('dec1', r, 3); C.fmt('int', r, 4); C.fmt('usd', r, 5, 1, 2);
      C.style(p.used === true ? 'amber' : (p.used === false ? 'green' : 'grey'), r, 7);
      if (p.africa) C.style('green', r, 1);
    });
    C.text('New or used: trade figures do not say. A car costing less than half of what that seller usually gets for a car (all its car exports to the world) is taken as used; ' +
      'without that price, under ' + carPriceText_(CAR_USED_PRICE) + '. Japan sells most of its cars abroad new for about $20,000-30,000, so a Japanese car at about $5,000 is almost surely used. ' +
      'Cars with "about" were counted from their weight (1,350 kg a car). Green seller = an African country.' + (z.mirror ? ' * ' + c.name + ' did not report: these are what the sellers reported.' : ''), 'note', 140);
  } else C.text('No figures for this country.', 'note');

  // ---- B. Kind of car ----
  C.blank();
  C.text('B. WHAT KIND OF CARS, AND THE TYRES AND BATTERIES THAT GO WITH THEM' + (z ? ' (' + c.name + ', ' + z.year + ')' : ''), 'h2');
  h = C.line(['Kind', 'Value (US$)', 'Number', 'Price each', 'Share of car money %']);
  C.style('head', h, 1, 1, L.WIDTH); C.height(h, 34);
  if (z) {
    var tv = 0; CAR_TYPES.forEach(function (t) { if (z.types[t.code]) tv += z.types[t.code].v; });
    CAR_TYPES.concat(CAR_EXTRA_IMPORTS).forEach(function (t) {
      var x = z.types[t.code];
      if (!x) return;
      var isCar = t.group !== undefined, cnt = isCar ? carCount_(x) : { n: x.n, est: false };
      var r = C.line([t.name + ' (HS ' + t.code + ')', x.v, cnt.n > 0 ? Math.round(cnt.n) : '-', cnt.n > 0 ? Math.round(x.v / cnt.n) : '-', isCar && tv > 0 ? round_(100 * x.v / tv, 1) : '']);
      C.fmt('usd', r, 2); C.fmt('int', r, 3); C.fmt('usd', r, 4); C.fmt('dec1', r, 5);
      if (t.group === 'Hybrid' || t.group === 'Electric') C.style('green', r, 1);
      if (!isCar) C.style('grey', r, 1);
    });
    var g = carTypeSums_(z.types);
    C.text('Hybrid and electric: ' + money_(g.Hybrid.v + g.Electric.v) + ' (' + (tv > 0 ? Math.round(100 * (g.Hybrid.v + g.Electric.v) / tv) : 0) + '% of the car money). ' +
      'Small petrol cars (up to 1.5 litres) are what most families buy; large diesel cars are mostly 4x4s for companies, aid agencies and governments.', 'note', 140);
  }

  // ---- C. All African countries ----
  C.blank();
  C.text('C. ALL AFRICAN COUNTRIES (biggest car buyers first)', 'h2');
  h = C.line(['Country', 'Year', 'Cars bought (US$)', 'Cars', 'Price per car', 'Likely used (% of cars)', 'New cars (US$, estimate)', 'From outside Africa %', 'Biggest seller', 'Hybrid and electric (US$)', 'Cars per 1,000 people a year']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 11, 1, 3); C.height(h, 62);
  var D = readData_();
  A.list.slice().sort(function (a, b) { return b.v - a.v; }).forEach(function (q) {
    var cc = null; countries_().forEach(function (x) { if (x.iso === q.iso) cc = x; });
    var pop = newestValue_(D, 'POP', q.iso), g = carTypeSums_(q.types);
    var r = C.line([(cc ? cc.name : q.iso) + (q.mirror ? ' *' : ''), String(q.year), q.v, q.n > 0 ? Math.round(q.n) : '-', isNum_(q.price) ? Math.round(q.price) : '-',
      isNum_(q.usedNShare) ? round_(q.usedNShare, 0) : '-', isNum_(q.newTotal) ? Math.round(q.newTotal) : '-', isNum_(q.outsideShare) ? round_(q.outsideShare, 0) : '-',
      q.top ? q.top.name : '-', g.Hybrid.v + g.Electric.v, pop && q.n > 0 ? round_(1000 * q.n / pop, 1) : '-']);
    C.merge(r, 11, 1, 3); C.fmt('text', r, 2); C.fmt('usd', r, 3); C.fmt('int', r, 4); C.fmt('usd', r, 5); C.fmt('dec1', r, 6); C.fmt('usd', r, 7); C.fmt('dec1', r, 8); C.fmt('usd', r, 10); C.fmt('dec1', r, 11);
    if (c && q.iso === c.iso) C.style('amber', r, 1, 1, 2);
    if (isNum_(q.usedNShare) && q.usedNShare >= 70) C.style('amber', r, 6);
  });
  var tr = C.line(['AFRICA', '', A.v, Math.round(A.n), isNum_(A.price) ? Math.round(A.price) : '-', isNum_(A.usedNShare) ? round_(A.usedNShare, 0) : '-', Math.round(A.newTotal),
    isNum_(A.outsideShare) ? round_(A.outsideShare, 0) : '-', '', '', '']);
  C.style('bold', tr, 1, 1, L.WIDTH); C.fmt('usd', tr, 3); C.fmt('int', tr, 4); C.fmt('usd', tr, 5); C.fmt('usd', tr, 7);
  C.text('* = the country did not report: figures from the countries that sold to it. Amber = 70% or more of the cars likely used. Some countries buy cars to sell them on (Tanzania, Namibia and Togo re-sell to their neighbours).', 'note', 140);

  // ---- D. Who earns from Africa ----
  C.blank();
  C.text('D. WHO EARNS FROM AFRICA\'S CARS (all African countries together)', 'h2');
  h = C.line(['Seller', 'Sold to Africa (US$)', 'Share of Africa\'s car money %', 'Cars', 'Price per car', 'Likely used (% of value)', 'Biggest African buyers', 'Brands made or sold there (a hint)']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 8, 1, L.WIDTH - 7); C.height(h, 48);
  var SL = carSellers_(A), sv = SL.reduce(function (s, x) { return s + x.v; }, 0);
  var nameOf = {}; countries_().forEach(function (x) { nameOf[x.iso] = x.name; });
  SL.slice(0, 15).forEach(function (x) {
    var r = C.line([x.name, x.v, round_(100 * x.v / Math.max(sv, 1), 1), x.n > 0 ? Math.round(x.n) : '-', isNum_(x.price) ? Math.round(x.price) : '-', isNum_(x.usedShare) ? round_(x.usedShare, 0) : '-',
      x.buyers.slice(0, 3).map(function (b) { return nameOf[b.iso] || b.iso; }).join(', '), carBrands_(x.iso)]);
    C.merge(r, 8, 1, L.WIDTH - 7); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34); C.fmt('usd', r, 2); C.fmt('dec1', r, 3); C.fmt('int', r, 4); C.fmt('usd', r, 5); C.fmt('dec1', r, 6);
    if (x.africa) C.style('green', r, 1);
  });
  var top3 = SL.slice(0, 3).reduce(function (s, x) { return s + x.v; }, 0);
  C.text('The 3 biggest sellers earn ' + Math.round(100 * top3 / Math.max(sv, 1)) + '% of all the money Africa spends on imported cars. Green = an African seller (some of it is re-selling cars bought elsewhere).', 'note', 140);

  // ---- E. The car ladder ----
  C.blank();
  C.text('E. THE CAR LADDER: WHAT ' + (c ? c.name.toUpperCase() : 'THE COUNTRY') + ' SELLS RAW THAT GOES INTO CARS, AND WHAT IT PAYS FOR CARS', 'h2');
  h = C.line(['Who', 'Raw material sold', 'Year', 'Value (US$)', 'Goes into the car as']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 5, 1, L.WIDTH - 4); C.height(h, 34);
  var ladderRows = function (who, iso) {
    var ms = carMaterialsSold_(iso), pgm = iso ? carWorldxOf_(CD, '7110', iso) : null, s = 0;
    if (!iso) { pgm = { v: 0, year: null }; COUNTRIES.forEach(function (cc) { var p = carWorldxOf_(CD, '7110', cc[0]); if (p) { pgm.v += p.v; pgm.year = p.year; } }); if (!pgm.v) pgm = null; }
    if (pgm && pgm.v > 0) ms.push({ name: 'Platinum, palladium, rhodium', v: pgm.v, year: pgm.year, as: 'exhaust catalysts' });
    ms.forEach(function (m) { s += m.v; var r = C.line([who, m.name, String(m.year), m.v, m.as]); C.merge(r, 5, 1, L.WIDTH - 4); C.fmt('text', r, 3); C.fmt('usd', r, 4); });
    return s;
  };
  var cs = c ? ladderRows(c.name, c.iso) : 0, as = ladderRows('Africa', null);
  if (c && z) C.text(c.name + ' sells ' + money_(cs) + ' a year of raw materials that go into cars and buys cars for ' + money_(z.v) + (z.types['4011'] ? ' and tyres for ' + money_(z.types['4011'].v) : '') +
    '. Africa: ' + money_(as) + ' of raw car materials sold, ' + money_(A.v) + ' of cars bought. The materials leave raw and come back inside finished cars.', 'big', 140);

  // ---- F. Recycling ----
  C.blank();
  C.text('F. RECYCLING OLD CARS, TYRES AND BATTERIES: WHAT IT IS WORTH A YEAR', 'h2');
  var RC = carRecycling_(CD, z), RA = carRecycling_(CD, { n: A.n, types: A.types });
  h = C.line(['Material in a car', 'Kg per car', 'World price per kg', 'Worth per car', (c ? c.name : 'Country') + ': per year', 'Africa: per year', 'Price from']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 7, 1, L.WIDTH - 6); C.height(h, 34);
  RC.materials.forEach(function (x, i) {
    var r = C.line([x.m.name, x.m.kg, isNum_(x.price) ? round_(x.price, x.price < 1 ? 3 : 2) : '-', isNum_(x.perCar) ? round_(x.perCar, 0) : '-',
      isNum_(x.year) ? Math.round(x.year) : '-', isNum_(RA.materials[i].year) ? Math.round(RA.materials[i].year) : '-',
      (x.m.scrap ? 'scrap price' : 'metal price (a recycler gets part of it)') + ', UN Comtrade HS ' + x.m.code]);
    C.merge(r, 7, 1, L.WIDTH - 6); C.fmt(x.m.kg < 1 ? 'dec3' : 'int', r, 2); C.fmt('usd2', r, 3); C.fmt('usd', r, 4, 1, 3);
  });
  var cr = C.line(['Old cars, all materials', '', '', Math.round(RC.perCar), Math.round(RC.carsYear), Math.round(RA.carsYear), 'one car scrapped for each car bought (once the number of cars stops growing)']);
  C.merge(cr, 7, 1, L.WIDTH - 6); C.style('bold', cr, 1, 1, 6); C.fmt('usd', cr, 4, 1, 3);
  var ty = C.line(['Old tyres (rubber crumb and steel wire)', '', '', '', RC.tyres ? Math.round(RC.tyres.v) : '-', RA.tyres ? Math.round(RA.tyres.v) : '-',
    'tyres bought each year: ' + (RC.tyres ? fmtTonnes_(RC.tyres.kg / 1000) : '-') + (RC.tyres && RC.tyres.n ? ' (' + carNumText_(RC.tyres.n) + ' tyres)' : '') + '; Africa ' + (RA.tyres ? fmtTonnes_(RA.tyres.kg / 1000) : '-')]);
  C.merge(ty, 7, 1, L.WIDTH - 6); C.fmt('usd', ty, 5, 1, 2);
  var bt = C.line(['Old car batteries (lead)', '', '', '', RC.batteries && RC.batteries.v ? Math.round(RC.batteries.v) : '-', RA.batteries && RA.batteries.v ? Math.round(RA.batteries.v) : '-',
    'batteries bought each year: ' + (RC.batteries ? fmtTonnes_(RC.batteries.kg / 1000) : '-') + '; Africa ' + (RA.batteries ? fmtTonnes_(RA.batteries.kg / 1000) : '-')]);
  C.merge(bt, 7, 1, L.WIDTH - 6); C.fmt('usd', bt, 5, 1, 2);
  var all = C.line(['TOTAL a year', '', '', '', Math.round(RC.total), Math.round(RA.total), '']);
  C.style('bold', all, 1, 1, 6); C.fmt('usd', all, 5, 1, 2);
  if (c) {
    var scrapOut = ['7204', '7602', '7404'].map(function (k) { return carWorldxOf_(CD, k, c.iso); });
    var so = scrapOut.reduce(function (s, x) { return s + (x ? x.v : 0); }, 0);
    C.text(so > 0 ? c.name + ' already exports ' + money_(so) + ' a year of scrap steel, aluminium and copper: it is melted and made into new metal abroad, then often bought back.' :
      c.name + ' reports no exports of scrap steel, aluminium or copper.', 'note', 140);
  }
  ['Businesses: car dismantling and used spare parts (often worth more than the metal: engines, gearboxes, doors, lights sold to mechanics); scrap yards and a steel mini-mill that melts scrap into rods for building (see the Iron ore and steel ladder).',
    'Tyre recycling: rubber crumb for sports fields, mats, floor tiles and road surfaces; tyres as fuel for cement kilns; retreading truck tyres. Burnt or dumped tyres breed mosquitoes and poison the air.',
    'Battery recycling: lead is worth recovering, but only in a proper smelter with fume control. Informal battery breaking poisons children with lead (WHO): a licensed recycler is both a business and a health gain.',
    'Values are for the materials at world prices before any cost (collecting, cutting, transport, power). A recycler earns a part of it. The scrap price data are UN Comtrade exports of all countries.'
  ].forEach(function (t) { C.text(t, null, 150); });

  // ---- G. How to read it ----
  C.blank();
  C.text('G. HOW TO READ THIS PAGE', 'h2');
  ['Values are what the buying country declared at its border (cost, insurance and freight). Used cars are often declared low, so the true price paid can be higher.',
    'Brands: trade figures name the selling country, not the brand. A used car from the UK or Japan can be any brand that drivers there bought.',
    'Cars here are passenger cars and 4x4s (HS 8703). Pick-ups, lorries, buses and motorbikes are not included.',
    'The car figures do not change any score. Use them to see who earns from African car buyers, how old the cars are, and what businesses follow: finance, insurance, spare parts, repair, tyres, recycling.'
  ].forEach(function (t) { C.text(t, null, 150); });
  C.flush();

  // chart: the 10 biggest sellers to the chosen country, likely used and likely new
  var cd = [['Seller', 'Likely used', 'Likely new or unknown']];
  if (z) z.partners.slice(0, 10).forEach(function (p) { var v = round_(p.v / 1e6, 1); cd.push([p.name, p.used === true ? v : '', p.used === true ? '' : v]); });
  while (cd.length < 11) cd.push(['', '', '']);
  sh.getRange(L.CONTENT, L.CHART_COL, cd.length, 3).setValues(cd).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, 10, 2).setNumberFormat(CHART_FORMATS.usdm);
  var cn = c ? c.name : 'the country';
  styleChart_(sh, 0, { title: 'Where ' + cn + '\'s cars came from, ' + (z ? z.year : '') + ' (US$ million)',
    subtitle: 'Source: UN Comtrade, passenger cars (HS 8703), as reported by ' + (z && z.mirror ? 'the selling countries' : cn) + '. Amber = likely used (under half the seller\'s usual price per car).',
    series: [{ color: CHART_COLORS.country }, { color: CHART_COLORS.main }], max: chartMax_(cd.slice(1), 1, 2, true), horizontal: true, stacked: true });
  setNow_(sh, c ? c.name + ': ' + (z ? carNumText_(z.n, z.est) + ' cars for ' + money_(z.v) + ' in ' + z.year + ', ' + (isNum_(z.usedNShare) ? Math.round(z.usedNShare) + '% likely used' : 'new or used unknown') + '.' : 'no car figures.') +
    ' Africa: ' + money_(A.v) + ' of cars. Chart to the right of the page.' : 'choose a country.');
}

/** Country_Profile section D5: cars, recycling and skills in a few lines. */
function renderProfileCars_(C, c) {
  C.text('D5. CARS, RECYCLING AND SKILLS (see Car_Imports and Skills_Industry)', 'h2');
  var CD = readCars_();
  if (!CD.years.length) { C.text('Car figures appear after menu > 2. Download real data.', 'note'); }
  else {
    var z = carSummary_(CD, c.iso);
    if (!z) C.text(c.name + ': no car import figures.', 'note');
    else {
      C.text('Cars: ' + c.name + (z.mirror ? ' (figures from its sellers)' : '') + ' bought ' + carNumText_(z.n, z.est) + ' cars for ' + money_(z.v) + ' in ' + z.year + ' (' + carPriceText_(z.price) + ' each)' +
        (isNum_(z.usedNShare) ? ', about ' + Math.round(z.usedNShare) + '% likely used' : '') + (z.top ? '; biggest seller ' + z.top.name : '') + '. New cars: about ' + (isNum_(z.newTotal) ? money_(z.newTotal) : '?') + '.', null, 140);
      var RC = carRecycling_(CD, z);
      C.text('Recycling: when these cars are scrapped, their steel, aluminium, copper, lead and catalyst metals are worth about ' + money_(RC.carsYear) + ' a year' +
        (RC.tyres ? '; old tyres ' + money_(RC.tyres.v) + ' (' + fmtTonnes_(RC.tyres.kg / 1000) + ')' : '') + (RC.batteries && RC.batteries.v ? '; battery lead ' + money_(RC.batteries.v) : '') + ', at world prices before costs.', null, 140);
    }
  }
  C.text(skillsProfileLine_(c), null, 140);
  if (CD.meta && CD.meta.mode === 'SAMPLE') C.text('SAMPLE: invented practice numbers.', 'redtext');
}
