// =====================================================================================
// BUSINESS IDEAS: ideas, meanings and business assumptions read from the data on the other pages.
// Each idea shows the numbers behind it, the assumption it rests on, what to check before
// investing and the page with the detail. Ideas are hypotheses to test, not advice.
// Nothing here changes a score.
// =====================================================================================

// IDEA_ALL ('All themes') is in 01_constants.gs: the picker list needs it when the file loads.
var IDEA_THEMES = [
  { k: 'BEST', name: 'Best-scoring businesses', page: 'Country_Profile' },
  { k: 'FOOD', name: 'Food made at home instead of imported', page: 'Country_Profile (F)' },
  { k: 'GAP', name: 'Gaps to the target region', page: 'Gap_To_Target' },
  { k: 'LADDER', name: 'Processing raw exports', page: 'Value_Ladder' },
  { k: 'CARS', name: 'Cars, parts and car services', page: 'Car_Imports' },
  { k: 'RECYCLE', name: 'Recycling', page: 'Car_Imports (F)' },
  { k: 'GROWTH', name: 'Growth and more people', page: 'Growth_Ranking' },
  { k: 'SKILLS', name: 'Skills, assembly and training', page: 'Skills_Industry' },
  { k: 'ECON', name: 'The economy: prices, currency, jobs, credit', page: 'Economy' },
  { k: 'CAUTION', name: 'Caution: risks to price in', page: 'Country_Profile' }
];
// Assumptions with a number in them (shown on the page, so the reader can change their mind about them)
var IDEA_SERVICE_USD = 300;     // parts and repair a used car needs a year (US$)
var IDEA_FOOD_SSR = 70;         // a food counts as "mostly bought abroad" under this % made in the country
var IDEA_FOOD_TONNES = 10000;   // ... and when at least this many tonnes are imported a year
var IDEA_TOP = 20;              // ideas listed for all of Africa
// Foods whose import price per kg (Suppliers tab, the business's products) is the price of the same food.
// Milk (powder and cheese against liquid milk), maize (feed), eggs and wheat (flour) are sized in tonnes only.
var IDEA_FOOD_PRICE = { RICE: 'RIC', POUL: 'POU', BEEF: 'MEA', GOAT: 'MEA', FISH: 'FSH', VOIL: 'OIL' };

function ideaTheme_(k) { for (var i = 0; i < IDEA_THEMES.length; i++) if (IDEA_THEMES[i].k === k || IDEA_THEMES[i].name === k) return IDEA_THEMES[i]; return null; }

/** Everything the ideas need, read once (other pages' tabs): results, ladder, cars, skills, growth, suppliers. */
function ideaData_() {
  var R = readResults_();
  var D = { R: R, LD: readLadder_(), CD: readCars_(), SK: readSkills_(), G: readGrowth_(), E: readEcon_(), sup: {}, bench: {} };
  readSuppliers_().forEach(function (x) { if (x[5] === 0) D.sup[x[0] + '|' + x[2]] = x; });
  try { D.bench = JSON.parse(props_().getProperty('GROW_BENCH_VALUES') || '{}'); } catch (e) { D.bench = {}; }
  D.reg = (R && R.target) || BENCH_REGIONS[0];
  D.afMed = {}; D.regMed = {};
  SKILLS_WB.forEach(function (w) {
    D.afMed[w.k] = skillsMedian_(D.SK, w.k, function (q) { return q.africa; });
    D.regMed[w.k] = skillsMedian_(D.SK, w.k, skillsRegionTest_(D.reg));
  });
  // African car makers (exports of cars, parts and wiring sets), from the rows already read
  D.makers = {};
  COUNTRIES.forEach(function (c) {
    var e = D.CD.by[c[0]];
    if (!e) return;
    var ys = Object.keys(e).map(Number).filter(function (y) { return Object.keys(e[y].exp).length; }).sort(function (a, b) { return b - a; });
    if (!ys.length) return;
    var x = e[ys[0]].exp, g = function (k) { return x[k] ? x[k].v : 0; };
    D.makers[c[0]] = { year: ys[0], total: g('8703') + g('8708') + g('854430') + g('4011'), parts: g('8708') + g('854430') };
  });
  return D;
}

/** All ideas for one country: [{theme, title, shows, size (US$ a year or null), sizeText, assume, check, page}]. */
function ideasFor_(D, c) {
  var R = D.R, iso = c.iso, out = [];
  var add = function (k, o) { var t = ideaTheme_(k); o.theme = t.name; o.k = k; o.page = o.page || t.page; o.iso = iso; o.country = c.name; out.push(o); };
  var cell = function (id) { return R ? cellOf_(R, iso, id) : { v: null, y: '' }; };
  var num = function (id) { var x = cell(id); return isNum_(x.v) ? x.v : null; };
  var pop = num('POP');

  // ---- 1. best-scoring businesses ----
  if (R && R.biz[iso]) {
    BUSINESSES.map(function (b) { return { b: b, x: R.biz[iso][b.id] }; }).filter(function (z) { return z.x && isNum_(z.x.total); })
      .sort(function (a, b) { return b.x.total - a.x.total; }).slice(0, 2).forEach(function (z) {
        var imp = cell(z.b.imp);
        add('BEST', { title: z.b.name, size: isNum_(imp.v) && imp.v > 0 ? imp.v : null, sizeNote: 'imports a year',
          shows: 'Score ' + Math.round(z.x.total) + ' of 100, number ' + z.x.rank + ' of ' + R.countries.length + ' countries for this business (' + (MODEL_LABEL[z.x.type] || '') + ').' +
            (isNum_(imp.v) && imp.v > 0 ? ' The country imports ' + money_(imp.v) + ' of it a year (' + imp.y + ').' : ''),
          assume: z.x.text || z.b[z.x.type] || '', check: z.b.watch, page: 'Country_Profile, Business_Ranking' });
      });
  }

  // ---- 2. food bought abroad that could be made at home, and food people would eat more of ----
  var foods = [];
  FOOD_ITEMS.forEach(function (f) {
    var ssr = num('SSR_' + f.k), im = num('IMQ_' + f.k), gr = num('GROW_' + f.k), kg = num('KGP_' + f.k);
    var bizId = Object.keys(f.biz).sort(function (a, b) { return f.biz[b] - f.biz[a]; })[0], b = bizById_(bizId);
    var s = IDEA_FOOD_PRICE[f.k] && D.sup[iso + '|' + IDEA_FOOD_PRICE[f.k]], price = s && isNum_(s[12]) && s[12] > 0 ? s[12] : null;
    if (isNum_(ssr) && ssr < IDEA_FOOD_SSR && isNum_(im) && im >= IDEA_FOOD_TONNES)
      foods.push({ t: im, o: { title: 'Produce ' + f.short + ' at home' + (b.short.toLowerCase() === f.short ? '' : ' (' + b.short.toLowerCase() + ')'), size: price ? im * 1000 * price : null, sizeNote: price ? 'of imports at the border price' : '',
        sizeText: fmtTonnes_(im) + ' imported a year',
        shows: (ssr < 1 ? 'Under 1%' : 'Only ' + Math.round(ssr) + '%') + ' of the ' + f.short + ' used in the country is produced there; ' + fmtTonnes_(im) + ' are imported a year (' + cell('IMQ_' + f.k).y + ')' +
          (price ? ', at about $' + perKg_(price) + ' per kg at the border' : '') + '.',
        assume: 'A local producer can win part of the imports if it matches the import price and quality; transport from abroad and import duty are its head start.',
        check: 'Why local output is low today (land, feed, water, power, finance), the import duty and any trade-bloc partners that pay none, and who sells today (Country_Profile, section F). ' + b.watch } });
    if (isNum_(gr) && gr > 0 && isNum_(kg) && isNum_(D.bench[f.k]))
      foods.push({ t: gr / 2, o: { title: 'More ' + f.short + ' for a growing market' + (b.short.toLowerCase() === f.short ? '' : ' (' + b.short.toLowerCase() + ')'), size: null, sizeText: fmtTonnes_(gr) + ' a year',
        shows: 'People eat ' + kg.toFixed(1) + ' kg of ' + f.short + ' a year each; in the top quarter of Africa ' + Number(D.bench[f.k]).toFixed(1) + ' kg. Eating that much would need ' + fmtTonnes_(gr) + ' more a year.',
        assume: 'People eat more when incomes rise and prices fall; small packs and cheaper supply bring the amount closer to the top quarter.',
        check: 'Whether incomes are rising (Growth_Ranking), local tastes and religion, and the price per kg that families can pay.' } });
  });
  foods.sort(function (a, b) { return b.t - a.t; }).slice(0, 3).forEach(function (z) { add('FOOD', z.o); });

  // ---- 3. gaps to the target region ----
  if (R && hasTargets_(R)) {
    var G = gapsFor_(R, iso, D.reg.id);
    G.opp.slice(0, 2).forEach(function (g) {
      add('GAP', { title: 'Close the gap in ' + g.ind.name.toLowerCase(), size: null, sizeText: g.size || '',
        shows: c.name + ': ' + fmtWithUnit_(g.v, g.ind) + ' (' + g.y + '); ' + D.reg.name + ' (middle country): ' + fmtWithUnit_(g.target, g.ind) + (g.size ? '. Reaching it means ' + g.size + '.' : '.'),
        assume: g.p.how + ' Businesses that help: ' + g.p.biz.map(function (id) { return bizById_(id).short; }).join(', ') + '.',
        check: 'Who pays to close the gap (households, government, donors) and whether a programme already works on it.' });
    });
  }

  // ---- 4. processing raw exports (value ladder) ----
  if (D.LD.years.length) {
    LADDERS.map(function (l) { return ladderSummary_(D.LD, l, iso); })
      .filter(function (z) { return z && isNum_(z.extra) && z.extra >= 5e6 && z.upStep; })
      .sort(function (a, b) { return b.extra - a.extra; }).slice(0, 2).forEach(function (z) {
        var first = z.l.steps[0].name.toLowerCase();
        add('LADDER', { title: 'Process ' + first + ' into ' + z.upStep.name.toLowerCase(), size: z.extra, sizeNote: 'more a year (a ceiling)',
          shows: c.name + ' sold ' + money_(z.raw.v) + ' of ' + first + ' in ' + z.year + (isNum_(z.raw.p) ? ' at $' + perKg_(z.raw.p) + ' per kg' : '') + ' (' + shareText_(z.raw.share) + ' of the world). ' +
            'Made into ' + z.upStep.name.toLowerCase() + ' first (' + z.l.up.text + '), it would sell for about ' + money_(z.worthUp) + '.',
          assume: 'The processed product sells at the world price of that step, and the same tonnes are processed at home instead of abroad.',
          check: 'Cost of power, machines, skills and buyers abroad; import duties the buyers charge on processed goods; any ban or tax on raw exports.' });
      });
  }

  // ---- 5. cars, parts and car services ----
  var z = carSummary_(D.CD, iso);
  if (z) {
    var used = z.usedNShare, n = z.n || 0;
    if (isNum_(used) && used >= 60 && n * used / 100 >= 3000) {
      var un = n * used / 100;
      add('CARS', { title: 'Spare parts, garages and mechanics for used cars', size: un * IDEA_SERVICE_USD, sizeNote: 'a year for the cars of one year only',
        shows: c.name + ' bought about ' + count_(n) + ' cars in ' + z.year + ', about ' + Math.round(used) + '% likely used, at ' + carPriceText_(z.price) + ' each' +
          (z.top ? '; most from ' + z.top.name : '') + '.',
        assume: 'A used car needs about $' + IDEA_SERVICE_USD + ' of parts and repair a year (an assumption: check local garages). Each year\'s cars add to the cars already on the road, so the real market is several times bigger.',
        check: 'The age limit on imported cars (some countries ban cars over 8 years), the brands on the road (mostly from ' + (z.top ? z.top.name : 'the main seller') + '), and genuine versus copied parts.' });
    }
    if (isNum_(z.newTotal) && z.newTotal >= 30e6) {
      add('CARS', { title: 'Car finance, insurance and dealers for new cars', size: z.newTotal, sizeNote: 'of new cars a year',
        shows: 'About ' + money_(z.newTotal) + ' of new cars a year (' + z.year + ')' + (z.newN > 0 ? ', at about ' + carPriceText_(z.newV / z.newN) + ' a new car' : '') + '.',
        assume: 'Buyers of new cars borrow and insure; a lender or insurer earns a few per cent of the car price each year.',
        check: 'The bank lending rate (' + (isNum_(num('LEND')) ? num('LEND').toFixed(1) + '%' : 'not reported') + '), compulsory insurance rules, and who the brand dealers are.' });
    }
    var ty = carTypeSums_(z.types), he = ty.Hybrid.v + ty.Electric.v, heN = ty.Hybrid.n + ty.Electric.n;
    if (he >= 10e6 || (z.v > 0 && he / z.v >= 0.05 && he >= 2e6)) {
      add('CARS', { title: 'Hybrid and electric car service, batteries and chargers', size: he, sizeNote: 'of hybrid and electric cars a year',
        shows: count_(heN) + ' hybrid and electric cars for ' + money_(he) + ' (' + Math.round(100 * he / z.v) + '% of the car money, ' + z.year + ').',
        assume: 'These cars need trained electricians, battery checks and charging points that few garages offer today.',
        check: 'Electricity access and price (power cuts), duty breaks for electric cars, and the brands sold (many come from ' + (z.top ? z.top.name : 'one seller') + ').' });
    }
    var t1 = z.types['4011'];
    if (t1 && t1.v >= 20e6) {
      add('CARS', { title: 'Tyre distribution and truck tyre retreading', size: t1.v, sizeNote: 'of new tyres a year',
        shows: c.name + ' buys ' + money_(t1.v) + ' of new tyres a year (' + (t1.n > 0 ? count_(t1.n) + ' tyres' : fmtTonnes_(t1.kg / 1000)) + ', ' + z.year + ').',
        assume: 'Retreading a truck tyre costs less than half of a new one; fleets (buses, lorries, mines) buy on cost per kilometre.',
        check: 'Road conditions, the share of truck tyres, and standards for retreaded tyres.' });
    }
    // ---- 6. recycling ----
    var rc = carRecycling_(D.CD, z);
    if (rc.total >= 2e6) {
      add('RECYCLE', { title: 'Car dismantling, scrap metal, tyre and battery recycling', size: rc.total, sizeNote: 'of materials a year at world prices',
        shows: 'Old cars: ' + money_(rc.carsYear) + ' of steel, aluminium, copper, lead and catalyst metals a year' + (rc.tyres ? '; old tyres ' + money_(rc.tyres.v) : '') +
          (rc.batteries && rc.batteries.v ? '; battery lead ' + money_(rc.batteries.v) : '') + '.',
        assume: 'One car is scrapped for each car bought (once the number of cars stops growing). A recycler earns part of the material value; used parts often sell for more than the metal.',
        check: 'Collection costs, licences for scrap and lead smelting (lead poisoning), and buyers for the metal (mills, foundries, exporters).' });
    }
    var scrap = 0, scrapY = null;
    ['7204', '7602', '7404'].forEach(function (code) { var x = carWorldxOf_(D.CD, code, iso); if (x && x.v > 0) { scrap += x.v; scrapY = x.year; } });
    if (scrap >= 10e6) {
      add('RECYCLE', { title: 'Melt scrap at home: a steel mini-mill or foundry', size: scrap, sizeNote: 'of scrap exported a year',
        shows: c.name + ' exports ' + money_(scrap) + ' of scrap steel, aluminium and copper a year (' + scrapY + '): it is melted abroad and often bought back as rods and sheets.',
        assume: 'A mini-mill melting local scrap into building rods sells to builders at the import price of steel.',
        check: 'Electricity (a mill needs a lot), scrap export rules, and steel import duties.', page: 'Car_Imports (F), Value_Ladder (Iron ore and steel)' });
    }
  }

  // ---- 7. growth and more people ----
  var row = D.G.byIso[iso];
  if (row) {
    var f5 = growthValue_(row, 'FUT5').v;
    if (isNum_(f5) && f5 >= 5) add('GROWTH', { title: 'A fast-growing market: building, food, transport', size: null, sizeText: f5.toFixed(1) + '% a year',
      shows: 'The IMF expects the economy to grow ' + f5.toFixed(1) + '% a year for the next five years. ' + growthWhy_(row, f5),
      assume: 'Fast growth raises spending on cement, steel, food, transport and phones; growth from oil or mines can stop quickly.',
      check: 'Whether growth reaches families (growth per person) and whether it rests on one mine or oil field.' });
    if (isNum_(f5) && f5 < 0) add('CAUTION', { title: 'The economy is expected to shrink', size: null, sizeText: f5.toFixed(1) + '% a year',
      shows: 'The IMF expects ' + f5.toFixed(1) + '% a year for the next five years.', assume: 'Shrinking incomes cut spending on everything but basics.',
      check: 'The reason (war, debt, drought) and whether it is ending.', page: 'Growth_Ranking' });
  }
  var pg = num('POPG');
  if (isNum_(pg) && pg >= 2.5 && isNum_(pop)) add('GROWTH', { title: 'More people every year: basics, schools and housing', size: null, sizeText: count_(pop * pg / 100) + ' more people a year',
    shows: 'The population grows ' + pg.toFixed(1) + '% a year: about ' + count_(pop * pg / 100) + ' more people every year.',
    assume: 'Every new person needs food, water, soap, clothes and, later, school and a home: demand for basics grows even if incomes do not.',
    check: 'Income per person (it can fall when the population grows faster than the economy) and where the new people live (towns or villages).' });

  // ---- 8. skills, assembly and training ----
  var sx = D.SK.byIso[iso];
  if (sx) {
    var mf = sx.v.MANF, voc = sx.v.VOC;
    if (mf && isNum_(D.regMed.MANF) && mf.v < D.regMed.MANF) add('SKILLS', { title: 'Assembly from kits: motorbikes, solar systems, cars, phones', size: null, sizeText: '',
      shows: 'Manufacturing is ' + skillsVal_(SKILLS_WB[0], mf.v) + ' of the economy (' + mf.y + '); the middle African country ' + skillsVal_(SKILLS_WB[0], D.afMed.MANF) + ', ' + D.reg.name + ' ' + skillsVal_(SKILLS_WB[0], D.regMed.MANF) + '.',
      assume: 'Assembling imported kits is the first factory step: it needs fewer machines than making parts and governments often cut duty on kits.',
      check: 'Duty on kits versus finished goods, the size of the market (or its trade bloc), and power and skills.' });
    var wv = SKILLS_WB.filter(function (q) { return q.k === 'VOC'; })[0];
    if (z && isNum_(z.usedNShare) && z.usedNShare >= 60 && (!voc || (isNum_(D.afMed.VOC) && voc.v < D.afMed.VOC))) add('SKILLS', { title: 'A training centre for mechanics, auto electricians and welders', size: null, sizeText: '',
      shows: 'Many used cars (' + Math.round(z.usedNShare) + '% likely used) and ' + (voc ? 'only ' + skillsVal_(wv, voc.v) + ' of secondary students learn a trade (' + voc.y + ')' : 'no figure for trade students') + '; the middle African country ' + skillsVal_(wv, D.afMed.VOC) + '.',
      assume: 'Garages and fleets pay for trained mechanics, and certified training lets them charge more; hybrid cars need new skills.',
      check: 'Government or donor training funds, apprenticeship rules, and whether car dealers would hire graduates.' });
  }
  var mk = D.makers[iso];
  if (mk && mk.total >= 300e6) add('SKILLS', { title: 'Supply the car factories: parts, seats, wiring, packaging', size: mk.total, sizeNote: 'of car and part exports a year',
    shows: c.name + ' exports ' + money_(mk.total) + ' of cars, parts, wiring sets and tyres (' + mk.year + ').',
    assume: 'Car factories buy many parts nearby to cut transport and duty; a supplier that meets their quality wins long contracts.',
    check: 'Quality certificates the factories require (IATF 16949), the share of parts they must buy locally, and labour cost.', page: 'Skills_Industry (B)' });

  // ---- 9. the economy (Economy page): ideas and cautions from prices, the currency, jobs, credit, debt and reserves ----
  if (D.E) econIdeas_(D.E, c).forEach(function (o) { var k = o.k; delete o.k; add(k, o); });

  // ---- 10. caution ----
  var flags = {};
  if (R && R.biz[iso]) Object.keys(R.biz[iso]).forEach(function (id) { (R.biz[iso][id].flags || []).forEach(function (f) { if (f) flags[f] = true; }); });
  if (flags['HIGH RISK'] || flags['CONFLICT']) add('CAUTION', { title: (flags.CONFLICT ? 'Conflict' : 'High risk') + ': start small or wait', size: null, sizeText: '',
    shows: 'The country is flagged ' + Object.keys(flags).join(', ') + ' (Stability scores).',
    assume: 'Need can be high, but weak institutions, conflict or a falling currency can wipe out profits.',
    check: 'A small trial, a local partner, political risk insurance, and selling in hard currency where allowed.' });
  var inf = num('INFL3'), fx = num('FXDEP5');
  if ((isNum_(inf) && inf >= 15) || (isNum_(fx) && fx >= 40)) add('CAUTION', { title: 'Prices and the currency move fast', size: null, sizeText: '',
    shows: (isNum_(inf) ? 'Inflation ' + inf.toFixed(0) + '% a year (3-year average)' : '') + (isNum_(inf) && isNum_(fx) ? '; ' : '') + (isNum_(fx) ? 'the currency lost ' + fx.toFixed(0) + '% against the dollar in 5 years' : '') + '.',
    assume: 'Imported inputs get dearer every month; prices must be reviewed often and stock kept short.',
    check: 'Access to dollars for imports, local inputs instead of imported ones, and prices set in stable terms.' });
  return out;
}

// ---------- The page ----------
function renderIdeas_() {
  var sh = sh_(T.IDEAS);
  var pv = pickerValues_(sh);
  var c = null;
  countries_().forEach(function (x) { if (x.name === pv[0]) c = x; });
  var th = ideaTheme_(pv[1]);
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  var D = ideaData_();
  if (!D.R) {
    C.text('No scores yet. Use menu "' + APP.menu + '" > 1. Build workbook, then 2. Download real data.', 'redtext');
    C.flush(); setNow_(sh, 'no scores yet.', false); return;
  }
  var keep = function (o) { return !th || o.k === th.k; };
  C.text('Ideas read from the data on the other pages. Each idea shows the numbers behind it, the ASSUMPTION it rests on (if the assumption is wrong, the idea is wrong) and what to check before putting money in. ' +
    'These are hypotheses to test with customers, suppliers and local experts, not investment advice. Size = the market or the value at stake a year, not profit.' +
    (dataMode_() === 'SAMPLE' ? ' SAMPLE: invented practice numbers.' : ''), dataMode_() === 'SAMPLE' ? 'redtext' : 'note', 140);

  // ---- A. The chosen country ----
  var mine = c ? ideasFor_(D, c).filter(keep) : [];
  C.blank();
  C.text('A. BUSINESS IDEAS FOR ' + (c ? c.name.toUpperCase() : 'THE COUNTRY') + (th ? ' - ' + th.name.toUpperCase() : ' (all themes)'), 'h2');
  var head = function () {
    var h = C.line(['#', 'Theme', 'Idea', 'What the data shows', '', '', 'Size a year (US$)', 'Size in words', 'Assumption behind it', '', '', 'What to check first', '', 'Page with the detail']);
    C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 4, 1, 3); C.merge(h, 9, 1, 3); C.merge(h, 12, 1, 2); C.height(h, 34);
  };
  var row = function (o, i, withCountry) {
    var r = C.line([i + 1, o.theme, (withCountry ? o.country + ': ' : '') + o.title, o.shows, '', '', isNum_(o.size) ? Math.round(o.size) : '',
      isNum_(o.size) ? money_(o.size) + (o.sizeNote ? ' ' + o.sizeNote : '') : (o.sizeText || '-'), o.assume, '', '', o.check, '', o.page]);
    C.merge(r, 4, 1, 3); C.merge(r, 9, 1, 3); C.merge(r, 12, 1, 2); C.style('wrap', r, 1, 1, L.WIDTH); C.fmt('usd', r, 7);
    var len = Math.max(String(o.shows).length / 3, String(o.assume).length / 3, String(o.check).length / 2, String(o.title).length);
    C.height(r, Math.min(260, Math.max(48, 17 * Math.ceil(len / 15))));
    C.style(o.k === 'CAUTION' ? 'red' : (isNum_(o.size) && o.size >= 100e6 ? 'green' : 'amber'), r, 3);
  };
  if (mine.length) { head(); mine.forEach(function (o, i) { row(o, i, false); }); }
  else C.text(c ? 'No idea of this theme comes out of the data for ' + c.name + '. Choose "' + IDEA_ALL + '" at the top, or another country.' : 'Choose a country at the top.', 'note');
  C.text('Green idea = $100 million a year or more at stake; amber = smaller or not measured in money; red = a caution, not an idea.', 'note');

  // ---- B. The biggest ideas in Africa ----
  C.blank();
  C.text('B. THE BIGGEST IDEAS IN AFRICA' + (th ? ' - ' + th.name.toUpperCase() : '') + ' (by money at stake a year, all 54 countries)', 'h2');
  var all = [], each = {};
  D.R.countries.forEach(function (x) { each[x.iso] = ideasFor_(D, x); each[x.iso].forEach(function (o) { if (keep(o) && isNum_(o.size) && o.k !== 'BEST') all.push(o); }); });
  all.sort(function (a, b) { return b.size - a.size; });
  if (all.length) { head(); all.slice(0, IDEA_TOP).forEach(function (o, i) { row(o, i, true); }); }
  else C.text('No idea with a size in money for this theme yet' + (dataMode_() === 'SAMPLE' ? ' (download real data first).' : '.'), 'note');
  C.text('Best-scoring businesses are left out of this list (their size is the import bill, not comparable). Value-ladder figures are ceilings: what the same raw material would sell for one step up.', 'note');

  // ---- C. Count by theme ----
  C.blank();
  C.text('C. HOW MANY COUNTRIES EACH IDEA FITS', 'h2');
  var h2 = C.line(['Theme', '', '', 'Countries with an idea', 'Money at stake, all countries (US$ a year)', '', 'Where it fits best']);
  C.style('head', h2, 1, 1, L.WIDTH); C.merge(h2, 1, 1, 3); C.merge(h2, 5, 1, 2); C.merge(h2, 7, 1, L.WIDTH - 6); C.height(h2, 34);
  var byTheme = {};
  D.R.countries.forEach(function (x) {
    var seen = {};
    each[x.iso].forEach(function (o) {
      var t = byTheme[o.k] = byTheme[o.k] || { n: 0, v: 0, top: [] };
      if (!seen[o.k]) { t.n++; seen[o.k] = true; }
      if (isNum_(o.size) && o.k !== 'BEST') { t.v += o.size; t.top.push(o); }
    });
  });
  IDEA_THEMES.forEach(function (t) {
    var b = byTheme[t.k] || { n: 0, v: 0, top: [] };
    var best = b.top.sort(function (p, q) { return q.size - p.size; }).slice(0, 3).map(function (o) { return o.country + ' (' + money_(o.size) + ')'; }).join(', ');
    var r = C.line([t.name, '', '', b.n, b.v > 0 ? Math.round(b.v) : '-', '', best || (t.k === 'BEST' ? 'every country (see Business_Ranking)' : '-')]);
    C.merge(r, 1, 1, 3); C.merge(r, 5, 1, 2); C.merge(r, 7, 1, L.WIDTH - 6); C.fmt('int', r, 4); C.fmt('usd', r, 5); C.style('wrap', r, 1, 1, L.WIDTH);
  });

  // ---- D. How to read ----
  C.blank();
  C.text('D. HOW TO READ THIS PAGE, AND THE ASSUMPTIONS IN IT', 'h2');
  ['An idea is a question to test, not an answer: talk to 10 possible customers and 3 suppliers before spending money.',
    'Food: a food counts as "mostly bought abroad" under ' + IDEA_FOOD_SSR + '% made in the country, with at least ' + IDEA_FOOD_TONNES.toLocaleString('en-US') + ' tonnes imported a year. Its size uses the average border price of that business\'s imports (Suppliers tab).',
    'Cars: a used car is assumed to need $' + IDEA_SERVICE_USD + ' of parts and repair a year. Only the cars bought in one year are counted, so the market of all the cars on the road is several times bigger.',
    'Recycling: materials at world prices before costs; one old car is scrapped for each car bought.',
    'Value ladder: the value one step up at world prices; it is a ceiling, not a profit.',
    'Gaps compare with the target region chosen on Settings (now: ' + D.reg.name + ').',
    'Nothing on this page changes a score. The detail of each idea is on the page named in the last column.'
  ].forEach(function (t) { C.text(t, null, 150); });
  C.flush();

  // chart data (to the right of the page): the chosen country's ideas with a size in money, biggest first
  var chart = [['Idea', 'US$ million a year']];
  mine.filter(function (o) { return isNum_(o.size) && o.size > 0 && o.k !== 'BEST'; }).sort(function (a, b) { return b.size - a.size; })
    .slice(0, IDEA_CHART).forEach(function (o) { chart.push([chartLabel_(o.title), round_(o.size / 1e6, 1)]); });
  while (chart.length < IDEA_CHART + 1) chart.push(['', '']);
  sh.getRange(L.CONTENT, L.CHART_COL, IDEA_CHART + 1, 2).setValues(chart).setFontColor('#999999');
  sh.getRange(L.CONTENT + 1, L.CHART_COL + 1, IDEA_CHART, 1).setNumberFormat(CHART_FORMATS.usdm);
  styleChart_(sh, 0, { title: (c ? c.name : 'Country') + ': biggest ideas, ' + chartDataYear_() + ' (US$ million a year)',
    source: 'Comtrade, FAO, World Bank, IMF',
    series: [{ color: CHART_COLORS.main }], max: chartMax_(chart.slice(1), 1, 1), horizontal: true });
  setNow_(sh, (c ? c.name + ': ' + mine.length + ' ideas' : 'choose a country') + (th ? ' (' + th.name + ')' : '') + '. ' + all.length + ' sized ideas across Africa; the biggest: ' +
    (all[0] ? all[0].country + ', ' + all[0].title.toLowerCase() + ' (' + money_(all[0].size) + ')' : 'none') + '. Chart to the right of the page.');
}

/** Section D6 of the Country_Profile: the five biggest ideas for the country. */
function renderProfileIdeas_(C, c) {
  C.text('D6. BUSINESS IDEAS FROM THE DATA (see Business_Ideas for the assumptions and what to check)', 'h2');
  var D = ideaData_();
  if (!D.R) { C.text('Ideas appear after the scores are calculated.', 'note'); return; }
  var list = ideasFor_(D, c).filter(function (o) { return o.k !== 'BEST'; });
  var sized = list.filter(function (o) { return isNum_(o.size); }).sort(function (a, b) { return b.size - a.size; });
  var rest = list.filter(function (o) { return !isNum_(o.size); });
  sized.concat(rest).slice(0, 5).forEach(function (o) {
    C.text((o.k === 'CAUTION' ? 'CAUTION: ' : '') + o.title + (isNum_(o.size) ? ' (' + money_(o.size) + (o.sizeNote ? ' ' + o.sizeNote : '') + ')' : (o.sizeText ? ' (' + o.sizeText + ')' : '')) + ': ' + o.shows, o.k === 'CAUTION' ? 'redtext' : null, 150);
  });
  if (!list.length) C.text('No ideas come out of the data for ' + c.name + ' yet.', 'note');
}
