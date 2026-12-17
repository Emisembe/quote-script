// ======================================================================================
// SKILLS AND INDUSTRY: what each country makes, what share of its exports come from factories, and how many
// people are trained, next to the African median and another region. Context only: no score changes.
// ======================================================================================
var SKILLS_WB = [
  // age = the oldest a value may be (years before this year) to be used
  { k: 'MANF', code: 'NV.IND.MANF.ZS', name: 'Manufacturing (% of the economy)', age: 6, pct: true,
    means: 'How much of what the country produces is made in factories. Factories are where skills, machines and jobs build up.' },
  { k: 'TECH', code: 'NV.MNF.TECH.ZS.UN', name: 'Medium and high-tech industry (% of manufacturing)', age: 8, pct: true,
    means: 'Vehicles, machines, chemicals and electronics, not only food, drinks and cement. These need more skills and pay more.' },
  { k: 'MANX', code: 'TX.VAL.MANF.ZS.UN', name: 'Factory goods (% of goods exports)', age: 8, pct: true,
    means: 'What share of what the country sells abroad was made in a factory, not dug up or grown.' },
  { k: 'HTX', code: 'TX.VAL.TECH.MF.ZS', name: 'High-tech goods (% of factory exports)', age: 8, pct: true,
    means: 'Computers, phones, medicines, aircraft parts and instruments among the factory exports.' },
  { k: 'INDJ', code: 'SL.IND.EMPL.ZS', name: 'Jobs in industry (% of all jobs)', age: 6, pct: true,
    means: 'People working in factories, building, mining and power: where hands-on skills are learnt.' },
  { k: 'TER', code: 'SE.TER.ENRR', name: 'In university or college (% of young adults)', age: 10, pct: true,
    means: 'Students in universities and colleges compared with the number of young adults of that age (can pass 100%).' },
  { k: 'VOC', code: 'SE.SEC.ENRL.VO.ZS', name: 'Vocational students (% of secondary students)', age: 10, pct: true,
    means: 'Secondary students learning a trade (mechanic, electrician, welder): the people a factory or workshop hires.' },
  { k: 'RES', code: 'SP.POP.SCIE.RD.P6', name: 'Researchers per million people', age: 12, pct: false,
    means: 'Scientists and engineers doing research. Few countries in Africa report it often: check the year.' },
  { k: 'RND', code: 'GB.XPD.RSDV.GD.ZS', name: 'Research spending (% of the economy)', age: 12, pct: true,
    means: 'Money spent on research and development by government, universities and companies.' }
];
var SKILLS_CHART = ['MANF', 'TECH', 'MANX', 'INDJ', 'TER'];

function skillsMeta_() { try { return JSON.parse(props_().getProperty('SKILLS_META') || 'null'); } catch (e) { return null; } }
function setSkillsMeta_(m) { props_().setProperty('SKILLS_META', JSON.stringify(m)); }
function skillsHeader_() {
  var h = ['ISO3', 'Country', 'In Africa'];
  SKILLS_WB.forEach(function (w) { h.push(w.name, w.name + ' year'); });
  return h;
}
function skillsUrl_(code) { return 'https://api.worldbank.org/v2/country/all/indicator/' + code + '?format=json&mrnev=1&per_page=1000'; }
function readSkills_() {
  var out = { list: [], byIso: {}, meta: skillsMeta_() };
  var sh = sh_(T.SKILLDATA);
  if (!sh || sh.getLastRow() <= L.CONTENT) return out;
  var vals = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, sh.getLastColumn()).getValues();
  var col = {};
  vals[0].forEach(function (h, i) { col[String(h)] = i; });
  if (!('ISO3' in col)) return out;
  var af = africaIsos_();
  vals.slice(1).forEach(function (r) {
    var iso = String(r[col.ISO3] || '').trim();
    if (!iso) return;
    var row = { iso: iso, name: String(r[col.Country] || iso), africa: !!af[iso], v: {} };
    SKILLS_WB.forEach(function (w) {
      var v = w.name in col ? toNum_(r[col[w.name]]) : null;
      if (v !== null) row.v[w.k] = { v: v, y: toNum_(r[col[w.name + ' year']]) };
    });
    out.list.push(row); out.byIso[iso] = row;
  });
  try { countries_().forEach(function (c) { if (out.byIso[c.iso]) out.byIso[c.iso].name = c.name; }); } catch (e) { /* tab not ready */ }
  return out;
}
function writeSkills_(byIso, meta) {
  var sh = sh_(T.SKILLDATA);
  if (!sh) return;
  var af = africaIsos_();
  var isos = Object.keys(byIso).sort(function (a, b) { return (af[b] ? 1 : 0) - (af[a] ? 1 : 0) || (byIso[a].name < byIso[b].name ? -1 : 1); });
  var rows = isos.map(function (iso) {
    var x = byIso[iso], r = [iso, x.name, af[iso] ? 'yes' : ''];
    SKILLS_WB.forEach(function (w) { var e = x.v[w.k]; r.push(e ? e.v : '', e && e.y ? e.y : ''); });
    return r;
  });
  writeTable_(sh, skillsHeader_(), rows);
  setSkillsMeta_(meta);
}
function skillsName_(iso) {
  var c = COUNTRIES.filter(function (x) { return x[0] === iso; })[0];
  return c ? c[1] : (WORLD_NAMES[iso] || iso);
}

/** One background step: the newest value of each skills figure for every country (World Bank). */
function downloadSkills_(job) {
  var urls = SKILLS_WB.map(function (w) { return skillsUrl_(w.code); });
  var resp = [];
  try { resp = UrlFetchApp.fetchAll(urls.map(function (u) { return { url: u, muteHttpExceptions: true }; })); } catch (e) { resp = []; }
  var textOf = function (i) {
    var r = resp[i];
    var t = r && r.getResponseCode() === 200 ? r.getContentText().replace(/^﻿/, '') : '';
    if (t.trim()) return t;
    try { var r2 = UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true }); return r2.getResponseCode() === 200 ? r2.getContentText().replace(/^﻿/, '') : ''; }
    catch (e2) { return ''; }
  };
  var old = readSkills_(), keepOld = old.meta && old.meta.mode === 'REAL';
  var byIso = {};
  if (keepOld) old.list.forEach(function (x) { byIso[x.iso] = { name: x.name, v: x.v }; });
  var get = function (iso) { return byIso[iso] = byIso[iso] || { name: skillsName_(iso), v: {} }; };
  COUNTRIES.forEach(function (c) { get(c[0]); });
  var ok = 0, problems = [], Y = thisYear_();
  SKILLS_WB.forEach(function (w, i) {
    try {
      var t = textOf(i);
      if (!t) throw new Error('no answer');
      var j = JSON.parse(t);
      if (!Array.isArray(j) || !Array.isArray(j[1])) throw new Error('answer not understood');
      var n = 0;
      // a figure with no new value keeps no stale one: the newest value per country replaces the old
      Object.keys(byIso).forEach(function (iso) { delete byIso[iso].v[w.k]; });
      j[1].forEach(function (r) {
        var iso = r.countryiso3code, v = toNum_(r.value), y = Number(r.date);
        if (!isCountryCode_(iso) || v === null || !(y >= Y - w.age)) return;
        get(iso).v[w.k] = { v: round_(v, 2), y: y }; n++;
      });
      if (n) ok++;
    } catch (e) { problems.push(w.name + ': ' + e.message); }
  });
  if (!ok) {
    var m0 = old.meta || {};
    m0.msg = 'World Bank skills figures could not be downloaded' + (keepOld ? ', older figures kept' : '');
    if (!keepOld) { writeSkills_({}, { mode: 'FAILED', when: nowText_(), n: 0, msg: m0.msg }); }
    else setSkillsMeta_(m0);
    jobError_(job, 'Skills figures: ' + problems.join('; ').slice(0, 300));
    log_(job ? job.name : 'download', 'Skills figures: ' + problems.join('; ').slice(0, 300));
    return;
  }
  if (problems.length) log_(job ? job.name : 'download', 'Skills figures, some failed (older values kept): ' + problems.join('; ').slice(0, 300));
  writeSkills_(byIso, { mode: 'REAL', when: nowText_(), n: ok, msg: problems.length ? problems.length + ' of ' + SKILLS_WB.length + ' figures failed, older values kept' : '' });
}
function writeSampleSkills_() {
  var isos = {};
  COUNTRIES.forEach(function (c) { isos[c[0]] = c[1]; });
  BENCH_REGIONS.forEach(function (r) { if (r.isos !== '*') r.isos.split(' ').forEach(function (i) { if (!isos[i]) isos[i] = WORLD_NAMES[i] || i; }); });
  var byIso = {}, y = thisYear_() - 2, af = africaIsos_();
  Object.keys(isos).forEach(function (iso) {
    var rnd = rng_('skills|' + iso), lift = af[iso] ? 1 : 1.6;
    byIso[iso] = { name: isos[iso], v: {
      MANF: { v: round_((3 + rnd() * 12) * lift, 1), y: y }, TECH: { v: round_((5 + rnd() * 25) * lift, 1), y: y - 1 }, MANX: { v: round_(Math.min(95, (5 + rnd() * 40) * lift), 1), y: y },
      HTX: { v: round_((0.5 + rnd() * 6) * lift, 1), y: y }, INDJ: { v: round_((6 + rnd() * 15) * lift, 1), y: y }, TER: { v: round_((3 + rnd() * 25) * lift, 1), y: y - 1 },
      VOC: { v: round_(rnd() * 15 * lift, 1), y: y - 2 }, RES: { v: Math.round((20 + rnd() * 300) * lift), y: y - 4 }, RND: { v: round_((0.1 + rnd() * 0.6) * lift, 2), y: y - 4 } } };
  });
  writeSkills_(byIso, { mode: 'SAMPLE', when: nowText_(), n: SKILLS_WB.length, msg: 'Invented practice numbers' });
}

// ---------- Measures ----------
function skillsMedian_(SK, k, test) { return median_(SK.list.filter(test).map(function (x) { return x.v[k] ? x.v[k].v : null; })); }
function skillsRegionTest_(reg) {
  var set = reg.isos === '*' ? null : reg.isos.split(' ');
  return function (x) { return !set || set.indexOf(x.iso) >= 0; };
}
function skillsVal_(w, v) { return !isNum_(v) ? '-' : (w.pct ? (v < 10 ? v.toFixed(1) : Math.round(v)) + '%' : Math.round(v).toLocaleString('en-US')); }
/** Share of the value-ladder products a country (iso) or Africa (null) sells processed (the steps above raw). */
function ladderProcessedShare_(iso) {
  var LD = readLadder_();
  if (!LD.years.length) return null;
  var raw = 0, up = 0;
  LADDERS.forEach(function (l) {
    var z = ladderSummary_(LD, l, iso);
    if (!z) return;
    z.steps.forEach(function (o, i) { var v = iso ? o.cv : o.av; if (i === 0) raw += v || 0; else up += v || 0; });
  });
  return raw + up > 0 ? { share: 100 * up / (raw + up), raw: raw, up: up } : null;
}
/** African car and car-part makers: their exports of cars, parts, wiring sets and tyres (newest year each). */
function carMakers_() {
  var CD = readCars_(), out = [];
  COUNTRIES.forEach(function (c) {
    var e = CD.by[c[0]];
    if (!e) return;
    var ys = Object.keys(e).map(Number).filter(function (y) { return Object.keys(e[y].exp).length; }).sort(function (a, b) { return b - a; });
    if (!ys.length) return;
    var x = e[ys[0]].exp, g = function (k) { return x[k] ? x[k].v : 0; };
    var o = { iso: c[0], name: c[1], year: ys[0], cars: g('8703'), carsN: x['8703'] ? carCount_(x['8703']).n : null, parts: g('8708'), wires: g('854430'), tyres: g('4011') };
    o.total = o.cars + o.parts + o.wires + o.tyres;
    if (o.total > 1e6) out.push(o);
  });
  return out.sort(function (a, b) { return b.total - a.total; });
}
function skillsProfileLine_(c) {
  var SK = readSkills_();
  if (!SK.list.length) return 'Skills figures appear after menu > 2. Download real data.';
  var x = SK.byIso[c.iso], reg = targetRegion_(), af = function (k) { return skillsMedian_(SK, k, function (q) { return q.africa; }); };
  var rm = function (k) { return skillsMedian_(SK, k, skillsRegionTest_(reg)); };
  var part = function (k) {
    var w = SKILLS_WB.filter(function (q) { return q.k === k; })[0], e = x && x.v[k];
    return w.name.replace(/ \(.*$/, '').toLowerCase() + ' ' + (e ? skillsVal_(w, e.v) + ' (' + e.y + ')' : 'no figure') + ' [Africa ' + skillsVal_(w, af(k)) + ', ' + reg.name + ' ' + skillsVal_(w, rm(k)) + ']';
  };
  var lp = ladderProcessedShare_(c.iso);
  return 'Skills: ' + ['MANF', 'MANX', 'TER'].map(part).join('; ') + (lp ? '; ' + Math.round(lp.share) + '% of its value-ladder exports leave processed' : '') + '.';
}
/** The target region chosen on Settings (TARGET_REGION), South Asia if none. */
function targetRegion_() {
  try { return benchByName_(readSettings_().TARGET_REGION) || BENCH_REGIONS[0]; } catch (e) { return BENCH_REGIONS[0]; }
}

// ---------- The page ----------
function renderSkills_() {
  var sh = sh_(T.SKILLS);
  var pv = pickerValues_(sh);
  var c = null;
  countries_().forEach(function (x) { if (x.name === pv[0]) c = x; });
  var reg = BENCH_REGIONS.filter(function (r) { return r.name === pv[1]; })[0] || BENCH_REGIONS[0];
  var SK = readSkills_(), meta = SK.meta || {};
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!SK.list.length) {
    C.text('No skills figures yet. Use menu "' + APP.menu + '" > 2. Download real data, or > Download growth, ladder, car and skills data only.', 'redtext');
    C.flush(); setNow_(sh, 'no skills figures on the Skills_Data tab yet.', false); return;
  }
  var isAf = function (x) { return x.africa; }, inReg = skillsRegionTest_(reg);
  var src = (meta.mode === 'SAMPLE' ? 'SAMPLE: invented practice numbers. ' : '') + 'Source: World Bank World Development Indicators (from UNIDO, UNESCO and the ILO), the newest value of each country' +
    (meta.when ? ', downloaded ' + meta.when : '') + '. Car exports: UN Comtrade (Car_Data).' + (meta.msg && meta.mode !== 'SAMPLE' ? ' Problems: ' + meta.msg : '');
  C.text(src, meta.mode === 'SAMPLE' ? 'redtext' : 'note', 140);
  var x = c ? SK.byIso[c.iso] : null;
  var mf = SKILLS_WB[0], me = x && x.v.MANF;
  if (c) C.text(c.name.toUpperCase() + ': manufacturing is ' + (me ? skillsVal_(mf, me.v) + ' of the economy (' + me.y + ')' : 'not reported') + '; the middle African country: ' +
    skillsVal_(mf, skillsMedian_(SK, 'MANF', isAf)) + ', ' + reg.name + ': ' + skillsVal_(mf, skillsMedian_(SK, 'MANF', inReg)) + '. Buying finished goods (cars, phones, machines) keeps few skills in the country; making, assembling, repairing and processing keeps them.', 'big', 120);

  // ---- A. The country compared ----
  C.blank();
  C.text('A. ' + (c ? c.name.toUpperCase() : 'THE COUNTRY') + ' COMPARED WITH AFRICA AND ' + reg.name.toUpperCase(), 'h2');
  var h = C.line(['Figure', (c ? c.name : 'Country'), 'Year', 'Middle African country (median)', reg.name + ' (median)', 'Best in Africa', 'What it tells you']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 7, 1, L.WIDTH - 6); C.height(h, 48);
  var chart = [['Figure', c ? c.name : 'Country', 'Africa', reg.name]], chartYears = [];
  SKILLS_WB.forEach(function (w) {
    var e = x && x.v[w.k], am = skillsMedian_(SK, w.k, isAf), rm = skillsMedian_(SK, w.k, inReg);
    var best = SK.list.filter(function (q) { return q.africa && q.v[w.k]; }).sort(function (a, b) { return b.v[w.k].v - a.v[w.k].v; })[0];
    var r = C.line([w.name, e ? skillsVal_(w, e.v) : '-', e ? String(e.y) : '-', skillsVal_(w, am), skillsVal_(w, rm), best ? best.name + ' ' + skillsVal_(w, best.v[w.k].v) : '-', w.means]);
    C.merge(r, 7, 1, L.WIDTH - 6); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 48); C.fmt('text', r, 2, 1, 5);
    if (e) C.style(isNum_(rm) && e.v >= rm ? 'green' : (isNum_(am) && e.v >= am ? 'amber' : 'red'), r, 2);
    if (SKILLS_CHART.indexOf(w.k) >= 0) {
      chart.push([w.name.replace(/ \(.*$/, ''), e ? round_(e.v, 1) : '', isNum_(am) ? round_(am, 1) : '', isNum_(rm) ? round_(rm, 1) : '']);
      if (e) chartYears.push(Number(e.y));
    }
  });
  var lp = c ? ladderProcessedShare_(c.iso) : null, la = ladderProcessedShare_(null);
  if (lp || la) {
    var r2 = C.line(['Value-ladder products sold processed (% of their exports)', lp ? Math.round(lp.share) + '%' : '-', '', la ? Math.round(la.share) + '% (all of Africa)' : '-', '', '',
      'Of the ' + LADDERS.length + ' raw materials on the Value_Ladder page (cocoa, timber, rubber, ores...), how much leaves after a first factory step.']);
    C.merge(r2, 7, 1, L.WIDTH - 6); C.style('wrap', r2, 1, 1, L.WIDTH); C.height(r2, 48); C.fmt('text', r2, 2, 1, 5);
  }
  C.text('Green = at or above ' + reg.name + ', amber = at or above the middle African country, red = below. The region is chosen at the top of the page.', 'note', 140);

  // ---- B. Who makes cars and car parts ----
  C.blank();
  C.text('B. WHO MAKES CARS AND CAR PARTS IN AFRICA (exports, UN Comtrade)', 'h2');
  h = C.line(['Country', 'Year', 'Cars exported (US$)', 'Cars', 'Car parts (US$)', 'Wiring sets for vehicles (US$)', 'Tyres (US$)', 'Total (US$)', 'Brands made there']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 9, 1, L.WIDTH - 8); C.height(h, 48);
  var MK = carMakers_();
  MK.slice(0, 15).forEach(function (o) {
    var r = C.line([o.name, String(o.year), o.cars, o.carsN > 0 ? Math.round(o.carsN) : '-', o.parts, o.wires, o.tyres, o.total, carBrands_(o.iso)]);
    C.merge(r, 9, 1, L.WIDTH - 8); C.style('wrap', r, 1, 1, L.WIDTH); C.fmt('text', r, 2); C.fmt('usd', r, 3); C.fmt('int', r, 4); C.fmt('usd', r, 5, 1, 4);
    if (c && o.iso === c.iso) C.style('amber', r, 1);
  });
  if (!MK.length) C.text('No car exports downloaded yet (Car_Data).', 'note');
  C.text('South Africa and Morocco build cars for export; Morocco, Tunisia and Egypt make wiring sets for European car factories (hand work that trains many people). Some figures are re-exports of cars bought abroad.', 'note', 140);

  // ---- C. All African countries ----
  C.blank();
  C.text('C. ALL AFRICAN COUNTRIES (most manufacturing first; green = at or above ' + reg.name + ')', 'h2');
  h = C.line(['Country'].concat(SKILLS_WB.map(function (w) { return w.name; })));
  C.style('head', h, 1, 1, L.WIDTH); C.height(h, 76);
  var rmeds = {}; SKILLS_WB.forEach(function (w) { rmeds[w.k] = skillsMedian_(SK, w.k, inReg); });
  SK.list.filter(isAf).sort(function (a, b) { return (b.v.MANF ? b.v.MANF.v : -1) - (a.v.MANF ? a.v.MANF.v : -1); }).forEach(function (q) {
    var r = C.line([q.name].concat(SKILLS_WB.map(function (w) { return q.v[w.k] ? skillsVal_(w, q.v[w.k].v) : '-'; })));
    C.fmt('text', r, 2, 1, SKILLS_WB.length);
    SKILLS_WB.forEach(function (w, i) { if (q.v[w.k] && isNum_(rmeds[w.k]) && q.v[w.k].v >= rmeds[w.k]) C.style('green', r, 2 + i); });
    if (c && q.iso === c.iso) C.style('amber', r, 1);
  });
  var mr = C.line(['Median: ' + reg.name].concat(SKILLS_WB.map(function (w) { return skillsVal_(w, rmeds[w.k]); })));
  C.style('bold', mr, 1, 1, L.WIDTH); C.fmt('text', mr, 2, 1, SKILLS_WB.length);
  var am2 = C.line(['Median: Africa'].concat(SKILLS_WB.map(function (w) { return skillsVal_(w, skillsMedian_(SK, w.k, isAf)); })));
  C.style('bold', am2, 1, 1, L.WIDTH); C.fmt('text', am2, 2, 1, SKILLS_WB.length);

  // ---- D. What keeps skills ----
  C.blank();
  C.text('D. WHAT KEEPS SKILLS IN A COUNTRY, AND THE BUSINESSES THAT DO IT', 'h2');
  ['Buying finished goods keeps almost no skills: the design, the factory work and the profit stay with the seller (see Car_Imports: who earns from Africa\'s cars).',
    'Repairing keeps some: mechanics, panel beaters, auto electricians and spare-parts traders learn on used cars. Training centres and certified garages turn this into skilled jobs.',
    'Assembling from kits (cars, motorbikes, solar systems, phones) is the first factory step: Kenya, Nigeria, Ghana, Ethiopia, Rwanda and Egypt assemble cars from imported kits. Governments often cut duty for local assembly.',
    'Making parts for foreign factories: wiring sets, seat covers, glass, batteries, tyres. Morocco, Tunisia and Egypt grew this way, starting with hand work.',
    'Processing raw materials before they leave (see Value_Ladder): grinding cocoa, sawing timber, refining metal. Each step trains people and keeps more of the value.',
    'Recycling is a skill too: dismantling cars, sorting metal, retreading tyres and recycling batteries safely (see Car_Imports, section F).'
  ].forEach(function (t) { C.text(t, null, 150); });

  // ---- E. How to read ----
  C.blank();
  C.text('E. HOW TO READ THIS PAGE', 'h2');
  ['Each figure is the newest a country reported (the year is shown). Research figures are old for many African countries.',
    'A median is the middle country: half the countries are above it, half below. It is not pulled up by one big country.',
    'These figures do not change any score. They show where skills are built today, and which businesses could build more.'
  ].forEach(function (t) { C.text(t, null, 150); });
  C.flush();

  while (chart.length < 6) chart.push(['', '', '', '']);
  sh.getRange(L.CONTENT, L.CHART_COL, 6, 4).setValues(chart.slice(0, 6)).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, 5, 3).setNumberFormat(CHART_FORMATS.pct);
  chartYears.sort();
  var yrs = chartYears.length ? (chartYears[0] === chartYears[chartYears.length - 1] ? String(chartYears[0]) : chartYears[0] + '-' + chartYears[chartYears.length - 1]) : 'newest year';
  styleChart_(sh, 0, { title: (c ? c.name : 'Country') + ' compared with Africa and ' + reg.name + ', ' + yrs + ' (%)',
    subtitle: 'Source: World Bank World Development Indicators (from UNIDO, UNESCO and the ILO), newest figure of each country. Africa and ' + reg.name + ' = the middle country (median).',
    series: [{ color: CHART_COLORS.country }, { color: CHART_COLORS.africa }, { color: CHART_COLORS.world }], max: chartMax_(chart.slice(1), 1, 3) });
  setNow_(sh, (c ? c.name + ': manufacturing ' + (me ? skillsVal_(mf, me.v) + ' of the economy' : 'not reported') : 'choose a country') + ', compared with ' + reg.name + '. ' +
    MK.length + ' African countries export cars or car parts. Chart to the right of the page.');
}
