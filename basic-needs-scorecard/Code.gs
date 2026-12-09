/**
 * AFRICA BASIC NEEDS OPPORTUNITY SCORECARD
 * ----------------------------------------
 * One file. Paste it into Extensions > Apps Script of an EMPTY Google Sheet, save, reload the
 * sheet, then use the menu "Basic Needs Scorecard" > "1. Build workbook (sample data)".
 *
 * What it does: for every one of the 54 African countries it scores 18 basic-needs businesses
 * (water, baby formula, dairy, poultry, red meat, fish, flour, rice, cooking oil, animal feed,
 *  hygiene products, cooking gas, off-grid solar, building materials, medicines, fertiliser,
 *  plastic recycling, used-clothes and textile recycling)
 * on 5 questions a business person asks:
 *   NEED     - is there a real problem people suffer from?
 *   GAP      - is the need going unmet (the country imports what it could make)?
 *   PAY      - how big is the market and can people pay?
 *   STABLE   - will inflation, currency loss, conflict or weak law destroy the business?
 *   OPERATE  - can you actually run a factory or farm there (power, logistics, inputs, credit)?
 *
 * Data comes from free public sources (World Bank, UNDP Human Development Index via Our World in
 * Data, FAO food supply via Our World in Data, UN Comtrade imports). No key is needed.
 *
 * Layout of this file: constants (this part), helpers, background jobs, data download, scoring,
 * building tabs, drawing pages, audit.
 */

var APP = {
  name: 'Africa Basic Needs Opportunity Scorecard',
  menu: 'Basic Needs Scorecard',
  version: '1.3.0'
};

// ---------- Tab names ----------
var T = {
  START: 'Start_Here',
  PROFILE: 'Country_Profile',
  RANK: 'Business_Ranking',
  MAP: 'Opportunity_Map',
  COMPARE: 'Compare',
  GAPS: 'Gap_To_Target',
  TRENDS: 'Trends',
  CHECKLIST: 'Investor_Checklist',
  WEIGHTS: 'Weights',
  IND: 'Indicators',
  REF: 'Country_Reference',
  SETTINGS: 'Settings',
  HEALTH: 'Health_Check',
  DATA: 'Data',
  TARGETS: 'Targets',
  SUPPLIERS: 'Suppliers',
  SCORES: 'Scores',
  DETAIL: 'Scores_Detail',
  LOG: 'Log'
};
var TAB_ORDER = [T.START, T.PROFILE, T.RANK, T.MAP, T.COMPARE, T.GAPS, T.TRENDS, T.CHECKLIST, T.WEIGHTS,
  T.IND, T.REF, T.SETTINGS, T.HEALTH, T.DATA, T.TARGETS, T.SUPPLIERS, T.SCORES, T.DETAIL, T.LOG];
var TAB_COLORS = {};
TAB_COLORS[T.START] = '#1a73e8'; TAB_COLORS[T.PROFILE] = '#0b8043'; TAB_COLORS[T.RANK] = '#0b8043';
TAB_COLORS[T.MAP] = '#0b8043'; TAB_COLORS[T.COMPARE] = '#0b8043'; TAB_COLORS[T.GAPS] = '#0b8043'; TAB_COLORS[T.TARGETS] = '#999999'; TAB_COLORS[T.TRENDS] = '#0b8043';
TAB_COLORS[T.CHECKLIST] = '#0b8043'; TAB_COLORS[T.WEIGHTS] = '#f6b26b'; TAB_COLORS[T.IND] = '#f6b26b';
TAB_COLORS[T.REF] = '#f6b26b'; TAB_COLORS[T.SETTINGS] = '#f6b26b'; TAB_COLORS[T.HEALTH] = '#cc0000';
TAB_COLORS[T.DATA] = '#999999'; TAB_COLORS[T.SUPPLIERS] = '#999999'; TAB_COLORS[T.SCORES] = '#999999'; TAB_COLORS[T.DETAIL] = '#999999';
TAB_COLORS[T.LOG] = '#999999';

// ---------- Page layout (same on every result page) ----------
var L = {
  TITLE: 1,      // big title
  BANNER: 2,     // SAMPLE / REAL data banner
  BOX: 3,        // blue explanation box: rows 3..6
  BOX_ROWS: 4,
  PICK: 8,       // pickers (dropdowns) live on this row
  NOW: 9,        // green NOW SHOWING line
  CHECK: 10,     // red line that appears if a picker changed but the page was not redrawn
  CONTENT: 12,   // page content starts here
  WIDTH: 14,     // columns A..N are the visible page
  CHART_COL: 17, // chart data lives from column Q to the right
  KEY_COL: 30    // column AD holds the last drawn selection (used by the CHECK line)
};

var COLORS = {
  title: '#0b3d91', box: '#e8f0fe', boxText: '#174ea6', head: '#174ea6', headText: '#ffffff',
  sub: '#d2e3fc', green: '#d9ead3', amber: '#fff2cc', red: '#f4cccc', grey: '#f3f3f3',
  now: '#0b8043', warn: '#cc0000', sample: '#cc0000', real: '#0b8043', input: '#fffde7',
  chartTitle: { color: '#0b3d91', fontSize: 14, bold: true }
};

// ---------- The businesses (add more here: give each an id, texts, import codes and a weight map) ----------
// Each business has a text for the four combinations of NEED and ABILITY TO PAY
// (premium = need high & pay high, mass = need high & pay low,
//  crowded = need low & pay high, weak = need low & pay low).
var BUSINESSES = [
  { id: 'WAT', name: 'Water - bottled and refill', short: 'Water',
    ct: ['2201'], hs: '2201 (mineral and drinking water)',
    premium: 'Branded 500ml-1.5L bottles for supermarkets, offices, hotels and gyms; sell lab-certified purity.',
    mass: '20-litre refill jugs, water kiosks and purified sachets; sell to clinics, schools and households at the lowest price per litre.',
    crowded: 'Branded bottles exist already: compete on distribution, reliability and price; consider 18.9L office dispensers.',
    weak: 'Weak case: only institutional contracts (hospitals, NGOs, mines) or a low-cost community kiosk model.',
    watch: 'Water extraction permits, plastic and packaging laws (deposit or extended producer rules), cost of PET preforms, diesel for generators.' },
  { id: 'FOR', name: 'Baby formula and infant food', short: 'Baby formula', impAlso: { DAI: 1 },
    ct: ['190110'], hs: '190110 (preparations for infant use)',
    premium: 'Pharmacy and supermarket infant formula and baby cereals with strong quality assurance.',
    mass: 'Affordable fortified infant cereals and complementary foods (for babies over 6 months), sold through clinics and small shops.',
    crowded: 'International brands dominate: compete with locally made fortified cereals and a trusted local brand.',
    weak: 'Weak case: work with nutrition programmes (UNICEF, World Food Programme, Ministry of Health) on fortified foods.',
    watch: 'Most African countries restrict how breast-milk substitutes may be marketed (WHO International Code). Safe water is needed to prepare formula. Product registration is slow and strict.' },
  { id: 'DAI', name: 'Dairy - milk, yoghurt, milk powder', short: 'Dairy', impAlso: { FOR: 1 },
    ct: ['0401','0402','0403','0404','0405','0406'], hs: '0401-0406 (milk, cream, yoghurt, whey, butter, cheese)',
    premium: 'Long-life (UHT) milk, yoghurt and cheese for supermarkets and hotels.',
    mass: 'Fresh milk through milk dispensers (milk ATMs), small sachets, and re-packed milk powder.',
    crowded: 'Strong local processors exist: compete on collection from farmers, cold chain and new products.',
    weak: 'Weak case: start with milk collection and cooling centres or animal feed rather than a factory.',
    watch: 'Cold chain and reliable electricity, milk collection from small farmers, drought, cheap imported milk powder.' },
  { id: 'POU', name: 'Poultry - chicken and eggs', short: 'Poultry',
    ct: ['0207'], hs: '0207 (poultry meat)',
    premium: 'Frozen and fresh dressed chicken for supermarkets, fast food chains and hotels.',
    mass: 'Day-old chicks, feed, live birds and eggs for small farmers and markets.',
    crowded: 'Large integrated producers exist: compete in feed, hatcheries or processing for others.',
    weak: 'Weak case: start with a small hatchery or feed mill serving backyard farmers.',
    watch: 'Feed (maize and soya) is 60-70% of the cost of a chicken; bird flu; import bans or cheap frozen imports; cold chain.' },
  { id: 'MEA', name: 'Red meat - beef, goat, sheep', short: 'Red meat', impAlso: { POU: 1 },
    ct: ['0201','0202','0204'], hs: '0201, 0202, 0204 (beef, sheep and goat meat)',
    premium: 'Graded cuts for supermarkets, hotels and export (Middle East markets need halal certification).',
    mass: 'A modern abattoir with cold storage supplying butcheries and markets.',
    crowded: 'Compete through an export-licensed abattoir or value-added products (sausages, processed meat).',
    weak: 'Weak case: livestock trading and feedlots rather than processing.',
    watch: 'Animal disease controls (foot-and-mouth) block exports, veterinary certificates, halal rules, cattle theft and pastoral conflict, cold chain.' },
  { id: 'FSH', name: 'Fish and aquaculture', short: 'Fish',
    ct: ['0302','0303','0304'], hs: '0302, 0303, 0304 (fresh, frozen fish and fillets)',
    premium: 'Frozen fillets and fresh fish for supermarkets, restaurants and hotels.',
    mass: 'Tilapia or catfish farming (ponds or lake cages), fingerlings and fish feed, dried and smoked fish.',
    crowded: 'Compete against frozen imports with fresher local fish, or supply feed and fingerlings.',
    weak: 'Weak case: fish feed or cold storage services for existing fishers.',
    watch: 'Fish feed cost and quality, water quality, cheap frozen imports (often from Asia), cold chain, fishing licences.' },
  // ----- Ten more basic-needs businesses (food staples, hygiene, energy, shelter, health, farming) -----
  { id: 'FLO', name: 'Flour milling - maize and wheat flour', short: 'Flour', ct: ['1101', '1102'], hs: '1101, 1102 (wheat flour and other cereal flours)',
    premium: 'Branded, fortified wheat flour for bakeries and supermarkets; baking flour and pasta.',
    mass: 'Fortified maize meal and flour in 1-2 kg packs for households, and 50 kg bags for small bakeries and schools.',
    crowded: 'Large millers exist: compete with regional mills closer to farmers, or with fortified and specialty flours.',
    weak: 'Weak case: small hammer-mill services for farmers, or grain storage.',
    watch: 'Wheat is mostly imported (price and currency risk); maize harvests vary with rain; mandatory flour fortification rules; aflatoxin testing.',
    w: { POP: 3, URB: 3, URBG: 2, GDPPC: 2, HHC: 3, POV: 2, WHEATK: 3, MAIZEK: 3, CALORIES: 3, FINS: 2, UNDN: 2, STUNT: 1, IMP_FLO: 5, FOODIMP: 2, ELEC: 3, ELOSS: 2, LPI: 3, LEND: 3, CEREAL: 3, MOB: 1, SEA: 1 } },
  { id: 'RIC', name: 'Rice - farming and milling', short: 'Rice', ct: ['1006'], hs: '1006 (rice)',
    premium: 'Clean, stone-free, branded parboiled or aromatic rice in 5-25 kg bags for supermarkets.',
    mass: 'Mills buying paddy from small farmers and selling affordable local rice to markets.',
    crowded: 'Compete on quality (clean, sorted rice) against cheap Asian imports.',
    weak: 'Weak case: paddy aggregation or milling services only.',
    watch: 'Cheap Asian imports, import duties that can change overnight, irrigation and water, paddy quality, government rice programmes.',
    w: { POP: 3, URB: 3, URBG: 2, HHC: 3, POV: 2, RICEK: 4, CALORIES: 2, FINS: 2, UNDN: 1, IMP_RIC: 5, FOODIMP: 2, FRESH: 2, CEREAL: 3, ELEC: 2, LPI: 3, LEND: 3, MOB: 1, SEA: 1 } },
  { id: 'OIL', name: 'Cooking oil - refining and packing', short: 'Cooking oil', ct: ['1507', '1511', '1512', '1517'], hs: '1507, 1511, 1512, 1517 (soya, palm, sunflower oil, margarine)',
    premium: 'Branded refined vegetable oil in bottles for supermarkets.',
    mass: 'Refined oil in small sachets and refill packs for kiosks and markets; oil for street food sellers and bakeries.',
    crowded: 'Large refiners exist: compete with local oilseed crushing (sunflower, soya, palm) closer to farmers.',
    weak: 'Weak case: oilseed collection or small crushing for animal feed cake.',
    watch: 'Crude palm and soya oil are imported in dollars; vitamin A fortification rules; seasonal oilseed supply.',
    w: { POP: 3, URB: 2, URBG: 1, HHC: 3, GDPPC: 2, POV: 2, VOIL: 3, CALORIES: 2, FINS: 1, IMP_OIL: 5, FOODIMP: 2, CEREAL: 1, ELEC: 3, LPI: 3, LEND: 3, MOB: 1, SEA: 2 } },
  { id: 'FED', name: 'Animal and fish feed', short: 'Feed', ct: ['2309', '2304'], hs: '2309, 2304 (prepared animal feed, soybean meal)',
    premium: 'Quality complete feeds for large poultry, dairy and fish farms under contract.',
    mass: 'Bagged feed and concentrates for small farmers, sold through agro-dealers.',
    crowded: 'Compete with specialised feed (fish, layers, dairy) and farmer training.',
    weak: 'Weak case: small feed mixing for nearby farms.',
    watch: 'Maize and soya prices, aflatoxin, feed quality standards, the health of the poultry and fish sectors you sell to.',
    impAlso: { POU: 1 },
    w: { POP: 1, URB: 1, HHC: 2, GDPPC: 2, EGGS: 1, MEAT: 1, STUNT: 1, IMP_FED: 5, IMP_POU: 1, FOODIMP: 1, LVSK: 4, AQUA: 4, CEREAL: 4, ELEC: 3, LPI: 3, LEND: 3, MOB: 1, SEA: 1 } },
  { id: 'HYG', name: 'Soap, detergent and hygiene products', short: 'Hygiene', ct: ['3401', '3402', '9619'], hs: '3401, 3402, 9619 (soap, detergents, sanitary pads and diapers)',
    premium: 'Branded soaps, detergents, sanitary pads and diapers for supermarkets and pharmacies.',
    mass: 'Bar soap, detergent sachets and affordable or reusable sanitary pads sold in kiosks and through schools and NGOs.',
    crowded: 'Multinationals dominate: compete on price, local brands or institutional supply (hospitals, schools).',
    weak: 'Weak case: liquid soap for institutions or NGO hygiene programmes.',
    watch: 'Palm oil and chemical input prices, competition from multinationals, cultural taboos around menstrual products, plastic packaging rules.',
    w: { POP: 3, URB: 3, URBG: 2, HHC: 3, GDPPC: 2, POV: 2, HANDW: 5, WASH: 3, SAN: 2, U5MR: 2, IMP_HYG: 5, ELEC: 2, LPI: 3, LEND: 3, MOB: 2, NET: 1, SEA: 1 } },
  { id: 'LPG', name: 'Clean cooking gas (LPG) distribution', short: 'Cooking gas', ct: ['271112', '271113'], hs: '271112, 271113 (propane and butane)',
    premium: 'Home delivery of branded gas cylinders and cookers in cities.',
    mass: 'Small refillable cylinders, pay-as-you-cook smart meters and gas sold in small amounts through kiosks.',
    crowded: 'Compete on cylinder availability, safety and delivery in underserved towns.',
    weak: 'Weak case: improved cookstoves or briquettes instead of gas.',
    watch: 'LPG is mostly imported (dollar cost), cylinder safety rules, cylinder ownership models, import terminal and storage.',
    w: { POP: 3, URB: 4, URBG: 3, HHC: 3, GDPPC: 3, POV: 2, CLEANCOOK: 5, AIRP: 4, IMP_LPG: 3, LPI: 4, LEND: 3, MOB: 2, SEA: 3 } },
  { id: 'SOL', name: 'Off-grid solar power (home systems, mini-grids)', short: 'Solar', ct: ['854140', '854142', '854143'], hs: '854140, 854142, 854143 (solar cells and panels)',
    premium: 'Rooftop solar and batteries for businesses, clinics and better-off homes facing outages.',
    mass: 'Pay-as-you-go solar home kits paid by mobile money, and village mini-grids.',
    crowded: 'Many solar companies exist: compete on service, financing and productive use (solar pumps, cold rooms).',
    weak: 'Weak case: solar lanterns through NGOs and aid programmes.',
    watch: 'Customer credit risk (pay-as-you-go), import duty and tax exemptions on solar, battery disposal, mobile money rules.',
    w: { POP: 3, URB: 1, HHC: 3, GDPPC: 2, POV: 2, REMIT: 2, ELECRUR: 5, IMP_SOL: 4, MOB: 5, NET: 1, LPI: 3, LEND: 3, SEA: 1 } },
  { id: 'CEM', name: 'Cement and building materials (affordable housing)', short: 'Building', ct: ['2523'], hs: '2523 (cement)',
    premium: 'Cement, blocks and roofing for commercial builders and middle-class housing.',
    mass: 'Affordable blocks, interlocking bricks and small cement bags for self-builders in growing towns.',
    crowded: 'Large cement makers dominate: compete in blocks, pavers, roofing or ready-mix concrete.',
    weak: 'Weak case: local brick making or building material trading.',
    watch: 'Very high capital cost for a cement plant (clinker, limestone, energy); a block or brick plant is far cheaper. Land titles and housing finance limit demand.',
    w: { POP: 4, URB: 3, URBG: 5, POPG: 3, GDPPC: 3, HHC: 2, SLUM: 4, IMP_CEM: 5, ELEC: 3, ELOSS: 2, LPI: 4, LEND: 3, SEA: 2, FDI: 1 } },
  { id: 'MED', name: 'Essential medicines and oral rehydration salts', short: 'Medicines', ct: ['3004'], hs: '3004 (packaged medicines)',
    premium: 'Quality generic medicines for private hospitals and pharmacy chains.',
    mass: 'Oral rehydration salts with zinc, malaria tests and basic generics for public tenders, NGOs and small pharmacies.',
    crowded: 'Compete as a distributor or local packager for international generic makers.',
    weak: 'Weak case: pharmacy distribution or supply to aid programmes only.',
    watch: 'Strict registration and good manufacturing practice (GMP) inspections, fake medicines, public tender payment delays, high technical skill needs.',
    w: { POP: 3, URB: 2, HHC: 3, GDPPC: 3, HEXP: 4, U5MR: 3, MALARIA: 4, WASH: 2, ANEM: 1, IMP_MED: 5, ELEC: 2, LPI: 4, LEND: 3, NET: 1, SEA: 1 } },
  { id: 'FER', name: 'Fertiliser blending and farm inputs', short: 'Fertiliser', ct: ['3102', '3105'], hs: '3102, 3105 (nitrogen and mixed fertilisers)',
    premium: 'Custom fertiliser blends for commercial farms (soil-tested).',
    mass: 'Small 10-25 kg bags through agro-dealers, often with government subsidy programmes.',
    crowded: 'Compete through soil testing, blends for local crops and dealer networks.',
    weak: 'Weak case: agro-dealer shops or organic fertiliser (compost, manure).',
    watch: 'Imported raw materials priced in dollars, government subsidy programmes that can crowd out private sellers, fake fertiliser, seasonal cash flow.',
    w: { POP: 1, HHC: 1, GDPPC: 1, ARABLE: 4, FERT: 5, FINS: 3, UNDN: 2, IMP_FER: 5, FOODIMP: 2, ELEC: 1, LPI: 4, LEND: 3, SEA: 2 } },
  // ----- Recycling: waste is a raw material -----
  { id: 'PLA', name: 'Plastic recycling - bottles, bags and packaging', short: 'Plastic recycling', ct: ['3901', '3902', '3907'],
    hs: '3901, 3902, 3907 (new polyethylene, polypropylene and PET plastic: what recycled flakes and pellets replace)',
    premium: 'Washed, food-grade PET flakes and pellets for bottlers and packaging makers (needs a washing line and certification), or clean flakes for export.',
    mass: 'Collection and sorting centres that buy bottles and bags from waste pickers; washed flakes and pellets for buckets, pipes, chairs, crates and bags.',
    crowded: 'Recyclers exist already: compete on the collection network (pay pickers fairly and on time) and on cleaner, better sorted material.',
    weak: 'Weak case: collect and bale bottles for a recycler in a neighbouring country.',
    watch: 'Collection is the hard part: you need a steady supply of clean waste. Electricity and water for washing and melting. When oil is cheap, new plastic is cheap and recycled plastic hard to sell. Plastic bag bans and producer-pays laws (EPR) can make brand owners pay for collection.',
    w: { POP: 3, URB: 4, URBG: 2, GDPPC: 2, HHC: 3, MPW: 5, SLUM: 1, IMP_PLA: 4, ELEC: 3, ELOSS: 3, LPI: 2, LEND: 3, FRESH: 1, MOB: 1, SEA: 1 } },
  { id: 'TEX', name: 'Used clothes sorting and textile recycling', short: 'Textile recycling', ct: ['6309'],
    hs: '6309 (worn clothing and other used textiles)',
    premium: 'Sorting imported bales into graded first-choice clothes for shops and online sellers; repaired and redesigned (upcycled) fashion.',
    mass: 'Grading used clothes for markets, and turning the clothes nobody buys into rags, wipers and filling for mattresses and cushions.',
    crowded: 'Many traders already sell second-hand clothes: add value by recycling the part of each bale that cannot be sold (shredding cotton into fibre for filling, felt and new yarn).',
    weak: 'Weak case: rags and wipers for garages, workshops and factories only.',
    watch: 'Some countries tax or ban used-clothes imports (Rwanda raised the duty sharply in 2016; other East African countries have debated bans): check the current rule. Bales contain waste that must be disposed of. Turning cotton back into fibre needs shredding machines and buyers (spinning mills, mattress makers).',
    w: { POP: 3, URB: 3, URBG: 2, HHC: 2, GDPPC: 1, POV: 2, IMP_TEX: 4, ELEC: 2, LPI: 3, LEND: 3, MOB: 1, SEA: 2 } }
];

// ---------- The five pillars ----------
var PILLARS = [
  { id: 'NEED', name: 'Need', q: 'Is there a real problem people suffer from (illness, hunger, poor diet, no safe water)?' },
  { id: 'GAP', name: 'Gap', q: 'Is the need going unmet? Does the country import what a local company could make?' },
  { id: 'PAY', name: 'Market and ability to pay', q: 'How many customers are there, are they in towns, and can they pay?' },
  { id: 'STABLE', name: 'Stability and risk', q: 'Will inflation, currency loss, conflict or weak law destroy your profit?' },
  { id: 'OPERATE', name: 'Ease of operating', q: 'Can you run a factory or farm: electricity, logistics, credit, water, feed?' }
];

// Default pillar weights (percent) per business. The user can change them on the Weights tab.
var DEFAULT_PILLAR_WEIGHTS = {
  WAT: { NEED: 30, GAP: 15, PAY: 25, STABLE: 15, OPERATE: 15 },
  FOR: { NEED: 20, GAP: 25, PAY: 30, STABLE: 15, OPERATE: 10 },
  DAI: { NEED: 20, GAP: 20, PAY: 25, STABLE: 15, OPERATE: 20 },
  POU: { NEED: 20, GAP: 20, PAY: 25, STABLE: 15, OPERATE: 20 },
  MEA: { NEED: 15, GAP: 20, PAY: 25, STABLE: 15, OPERATE: 25 },
  FSH: { NEED: 20, GAP: 20, PAY: 20, STABLE: 15, OPERATE: 25 },
  FLO: { NEED: 20, GAP: 25, PAY: 25, STABLE: 15, OPERATE: 15 },
  RIC: { NEED: 15, GAP: 30, PAY: 25, STABLE: 15, OPERATE: 15 },
  OIL: { NEED: 15, GAP: 30, PAY: 25, STABLE: 15, OPERATE: 15 },
  FED: { NEED: 10, GAP: 30, PAY: 20, STABLE: 15, OPERATE: 25 },
  HYG: { NEED: 25, GAP: 20, PAY: 25, STABLE: 15, OPERATE: 15 },
  LPG: { NEED: 30, GAP: 15, PAY: 25, STABLE: 15, OPERATE: 15 },
  SOL: { NEED: 30, GAP: 15, PAY: 25, STABLE: 15, OPERATE: 15 },
  CEM: { NEED: 20, GAP: 20, PAY: 25, STABLE: 15, OPERATE: 20 },
  MED: { NEED: 25, GAP: 25, PAY: 20, STABLE: 20, OPERATE: 10 },
  FER: { NEED: 25, GAP: 25, PAY: 20, STABLE: 15, OPERATE: 15 },
  PLA: { NEED: 20, GAP: 20, PAY: 25, STABLE: 15, OPERATE: 20 },
  TEX: { NEED: 0, GAP: 35, PAY: 35, STABLE: 15, OPERATE: 15 } // no public data measures a need for clothes
};
// Stability indicators count the same way for every business added with a weight map ("w") above.
var STANDARD_STABILITY_WEIGHTS = { PV: 4, RL: 3, CC: 2, RQ: 3, GE: 2, INFL3: 4, FXDEP5: 4, GDPG5: 2, HDICHG: 1, FDI: 1 };

// ---------- Indicators ----------
// src: WB = World Bank API, WGI = World Bank governance indicators (source 3),
//      OWID = Our World in Data CSV (UNDP and FAO figures), CT = UN Comtrade imports,
//      CALC = calculated in this workbook from other indicators, REF = Country_Reference tab.
// dir: +1 = a higher value means more opportunity, -1 = a lower value means more opportunity,
//      0  = shown for context only, never scored.
// w:   default weights 0-5 for [WAT, FOR, DAI, POU, MEA, FSH]. 0 = not used for that business.
// fmt: int, dec1, dec2, dec3, pct, usd, usd2
// s:   SAMPLE data recipe [value in the poorest country, value in the richest, noise, yearly change]
var INDICATORS = [
  // ===== PAY: market size and ability to pay =====
  { id: 'POP', name: 'Population', unit: 'people', src: 'WB', code: 'SP.POP.TOTL', pillar: 'PAY', dir: 1, w: [3, 2, 3, 3, 3, 3], fmt: 'int',
    meaning: 'Number of people living in the country.',
    why: 'More people means more potential customers. A small country can still work if you can export to neighbours.' },
  { id: 'URB', name: 'Urban population', unit: '% of people', src: 'WB', code: 'SP.URB.TOTL.IN.ZS', pillar: 'PAY', dir: 1, w: [3, 2, 2, 2, 2, 2], fmt: 'dec1',
    meaning: 'Share of people living in towns and cities.', s: [25, 70, 0.25, 0.006],
    why: 'Town dwellers buy packaged food and water; rural families often produce their own. Cities are also cheaper to distribute to.' },
  { id: 'URBG', name: 'Urban population growth', unit: '% per year', src: 'WB', code: 'SP.URB.GROW', pillar: 'PAY', dir: 1, w: [2, 1, 1, 2, 1, 1], fmt: 'dec1',
    meaning: 'How fast the town population grows each year.', s: [4.5, 1.5, 0.3, 0],
    why: 'Fast-growing towns outrun public water pipes and food supply: demand for private supply grows every year.' },
  { id: 'GDPPC', name: 'Income per person (GDP per capita, PPP)', unit: 'international $', src: 'WB', code: 'NY.GDP.PCAP.PP.CD', pillar: 'PAY', dir: 1, w: [3, 4, 3, 3, 3, 3], fmt: 'usd',
    meaning: 'Average yearly income per person, adjusted for local prices (PPP = purchasing power parity).', s: [1000, 16000, 0.3, 0.03],
    why: 'Shows how much people can afford. High income supports branded products; low income needs cheap formats.' },
  { id: 'HHC', name: 'Household spending per person', unit: 'constant 2015 US$', src: 'WB', code: 'NE.CON.PRVT.PC.KD', pillar: 'PAY', dir: 1, w: [3, 4, 3, 3, 3, 3], fmt: 'usd',
    meaning: 'What households actually spend per person per year on everything they buy.', s: [350, 5000, 0.3, 0.015],
    why: 'Closer to real buying power than GDP, because it leaves out oil and mining money that never reaches families.' },
  { id: 'POV', name: 'Poverty rate ($3.00 a day)', unit: '% of people', src: 'WB', code: 'SI.POV.DDAY', pillar: 'PAY', dir: -1, w: [2, 3, 2, 2, 2, 2], fmt: 'dec1',
    meaning: 'Share of people living on less than 3 US dollars a day (2021 prices).', s: [75, 3, 0.3, -0.02],
    why: 'Many very poor people means you must sell in small, cheap units or to institutions, not branded retail.' },
  { id: 'HDI', name: 'Human Development Index (HDI)', unit: 'index 0-1', src: 'OWID', code: 'human-development-index', col: 'hdi', pillar: 'PAY', dir: 1, w: [1, 2, 1, 1, 1, 1], fmt: 'dec3',
    meaning: 'United Nations summary of health (life expectancy), education (years of school) and income. 0.8 or more = very high, under 0.55 = low.',
    why: 'High HDI = healthier, educated, better-paid customers and workers. Low HDI = bigger needs but less money. Watch the trend too.' },
  { id: 'BIRTHS', name: 'Births per year', unit: 'babies', src: 'CALC', code: 'Birth rate x population', pillar: 'PAY', dir: 1, w: [0, 4, 1, 0, 0, 0], fmt: 'int',
    meaning: 'Number of babies born each year (calculated from birth rate and population).',
    why: 'The real size of the baby food market: every baby needs food for months, so more births means more customers every year.' },
  { id: 'BFED', name: 'Exclusive breastfeeding (0-6 months)', unit: '% of babies', src: 'WB', code: 'SH.STA.BFED.ZS', pillar: 'PAY', dir: -1, w: [0, 2, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of babies under 6 months fed only breast milk.', s: [55, 25, 0.5, 0],
    why: 'Breastfeeding is best for babies and is protected by law. Where it is high, the infant formula market is smaller; focus on food for babies over 6 months.' },
  { id: 'REMIT', name: 'Money sent home by migrants', unit: '% of GDP', src: 'WB', code: 'BX.TRF.PWKR.DT.GD.ZS', pillar: 'PAY', dir: 1, w: [1, 1, 1, 1, 1, 1], fmt: 'dec1',
    meaning: 'Money received from family members abroad, as a share of the economy (GDP).', s: [3, 2, 0.9, 0],
    why: 'Remittances raise what families can spend on food and water beyond what local wages suggest.' },

  // ===== NEED: real problems =====
  { id: 'BASW', name: 'People with at least basic drinking water', unit: '% of people', src: 'WB', code: 'SH.H2O.BASW.ZS', pillar: 'NEED', dir: -1, w: [5, 1, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of people who can get improved water within a 30-minute round trip (WHO/UNICEF Joint Monitoring Programme).', s: [40, 98, 0.12, 0.008],
    why: 'The lower this is, the more people need someone to sell them safe water.' },
  { id: 'SMDW', name: 'People with safely managed drinking water', unit: '% of people', src: 'WB', code: 'SH.H2O.SMDW.ZS', pillar: 'NEED', dir: -1, w: [4, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of people with clean water at home, available when needed and free of contamination. Many countries have no estimate.', s: [15, 85, 0.25, 0.01],
    why: 'Even people with a tap may not have safe water. This is the strongest proof that bottled or purified water is needed.' },
  { id: 'WASH', name: 'Deaths from unsafe water and sanitation', unit: 'per 100,000 people', src: 'WB', code: 'SH.STA.WASH.P5', pillar: 'NEED', dir: 1, w: [5, 1, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Deaths each year caused by dirty water, poor sanitation and poor hygiene (mostly diarrhoea).', s: [100, 3, 0.3, -0.03],
    why: 'Hard proof that unsafe water makes people sick. It helps you sell to clinics, schools and health programmes.' },
  { id: 'SAN', name: 'People with safely managed sanitation', unit: '% of people', src: 'WB', code: 'SH.STA.SMSS.ZS', pillar: 'NEED', dir: -1, w: [2, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of people with toilets whose waste is treated safely.', s: [10, 70, 0.4, 0.01],
    why: 'Poor sanitation pollutes wells and rivers, which raises the need for treated drinking water.' },
  { id: 'STUNT', name: 'Child stunting', unit: '% of children under 5', src: 'WB', code: 'SH.STA.STNT.ME.ZS', pillar: 'NEED', dir: 1, w: [0, 4, 3, 2, 2, 2], fmt: 'dec1',
    meaning: 'Children too short for their age because of long-term poor nutrition.', s: [42, 9, 0.2, -0.02],
    why: 'High stunting shows children lack protein and nutrients (milk, eggs, meat, fish, fortified foods).' },
  { id: 'WAST', name: 'Child wasting', unit: '% of children under 5', src: 'WB', code: 'SH.STA.WAST.ZS', pillar: 'NEED', dir: 1, w: [0, 3, 1, 1, 1, 1], fmt: 'dec1',
    meaning: 'Children too thin for their height: acute hunger or illness.', s: [10, 3, 0.35, -0.02],
    why: 'Points to urgent nutrition needs and to buyers such as aid agencies and health programmes.' },
  { id: 'ANEM', name: 'Anaemia in young children', unit: '% of children 6-59 months', src: 'WB', code: 'SH.ANM.CHLD.ZS', pillar: 'NEED', dir: 1, w: [0, 3, 1, 2, 2, 2], fmt: 'dec1',
    meaning: 'Children with too little iron in the blood.', s: [75, 30, 0.15, -0.01],
    why: 'Meat, fish, eggs and fortified foods are the main sources of iron.' },
  { id: 'U5MR', name: 'Under-5 child deaths', unit: 'per 1,000 births', src: 'WB', code: 'SH.DYN.MORT', pillar: 'NEED', dir: 1, w: [2, 2, 1, 0, 0, 0], fmt: 'dec1',
    meaning: 'Children who die before age 5, per 1,000 born alive.', s: [120, 15, 0.2, -0.04],
    why: 'Shows the overall health need. Unsafe water and poor nutrition are major causes.' },
  { id: 'FINS', name: 'Moderate or severe food insecurity', unit: '% of people', src: 'WB', code: 'SN.ITK.MSFI.ZS', pillar: 'NEED', dir: 1, w: [0, 1, 2, 2, 2, 2], fmt: 'dec1',
    meaning: 'People who sometimes or often cannot get enough food during the year.', s: [80, 25, 0.2, 0],
    why: 'Shows a gap in food supply. Also a warning: very food-insecure people have little money to spend.' },
  { id: 'UNDN', name: 'Undernourishment', unit: '% of people', src: 'WB', code: 'SN.ITK.DEFC.ZS', pillar: 'NEED', dir: 1, w: [0, 1, 1, 1, 1, 1], fmt: 'dec1',
    meaning: 'People who do not eat enough calories to live a normal active life.', s: [40, 4, 0.4, 0],
    why: 'Confirms a basic food shortage that local production could help fix.' },
  { id: 'MILK', name: 'Milk supply per person', unit: 'kg per person per year', src: 'OWID', code: 'per-capita-milk-consumption', col: 'milk', pillar: 'NEED', dir: -1, w: [0, 1, 4, 0, 0, 0], fmt: 'dec1',
    meaning: 'Milk available for eating per person per year (FAO food balance sheets). The world average is about 90 kg.', s: [15, 90, 0.5, 0.005],
    why: 'Low supply means room to grow. But check why: low income, culture and lactose intolerance also keep it low.' },
  { id: 'MEAT', name: 'Meat supply per person', unit: 'kg per person per year', src: 'OWID', code: 'meat-supply-per-person', col: 'meat__total', pillar: 'NEED', dir: -1, w: [0, 0, 0, 1, 2, 1], fmt: 'dec1',
    meaning: 'All meat available for eating per person per year (FAO). The world average is about 43 kg.', s: [8, 40, 0.4, 0.005],
    why: 'Low supply means room to grow as incomes rise. Meat demand rises fast when people get richer.' },
  { id: 'POULTRY', name: 'Chicken supply per person', unit: 'kg per person per year', src: 'OWID', code: 'per-capita-meat-consumption-by-type-kilograms-per-year', col: 'poultry', pillar: 'NEED', dir: -1, w: [0, 0, 0, 4, 0, 0], fmt: 'dec1',
    meaning: 'Poultry meat available for eating per person per year (FAO).', s: [1.5, 20, 0.5, 0.01],
    why: 'Chicken is the cheapest animal protein and the first meat people buy more of when income rises.' },
  { id: 'BEEF', name: 'Beef supply per person', unit: 'kg per person per year', src: 'OWID', code: 'per-capita-meat-consumption-by-type-kilograms-per-year', col: 'beef', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 4, 0], fmt: 'dec1',
    meaning: 'Beef and buffalo meat available for eating per person per year (FAO).', s: [4, 15, 0.5, 0],
    why: 'Low supply with rising incomes signals room for more processed red meat.' },
  { id: 'EGGS', name: 'Egg supply per person', unit: 'kg per person per year', src: 'OWID', code: 'per-capita-egg-consumption-kilograms-per-year', col: 'eggs', pillar: 'NEED', dir: -1, w: [0, 0, 0, 2, 0, 0], fmt: 'dec1',
    meaning: 'Eggs available for eating per person per year (FAO). 1 kg is about 16-18 eggs.', s: [0.5, 7, 0.5, 0.01],
    why: 'Eggs are an affordable protein; low supply is an opening for layer farms.' },
  { id: 'FISH', name: 'Fish supply per person', unit: 'kg per person per year', src: 'OWID', code: 'fish-and-seafood-consumption-per-capita', col: 'fish', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 0, 4], fmt: 'dec1',
    meaning: 'Fish and seafood available for eating per person per year (FAO). The world average is about 20 kg.', s: [6, 12, 0.8, 0],
    why: 'Low supply where people like fish (coasts, lakes) is an opening for fish farming.' },
  { id: 'PROTEIN', name: 'Protein supply per person', unit: 'grams per person per day', src: 'OWID', code: 'daily-per-capita-protein-supply', col: 'protein', pillar: 'NEED', dir: -1, w: [0, 1, 2, 2, 2, 2], fmt: 'dec1',
    meaning: 'Protein available from all foods per person per day (FAO). Adults need roughly 50 grams.', s: [52, 85, 0.1, 0.003],
    why: 'Low protein supply means people need more milk, eggs, meat or fish.' },

  // ===== GAP: imports that local production could replace =====
  { id: 'TARIFF', name: 'Import duty (average tariff)', unit: '% of import value', src: 'WB', code: 'TM.TAX.MRCH.WM.AR.ZS', pillar: 'GAP', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Average duty charged on imports (applied rate, weighted by what is imported, all products; World Bank WITS). Your exact product can be much higher or lower: check the customs tariff.', s: [12, 8, 0.4, 0],
    why: 'High duties protect a local producer from cheap imports, but also make imported machines and inputs dearer. Not scored by default; give it a weight if protection matters to you.' },
  { id: 'FOODIMP', name: 'Food share of all imports', unit: '% of goods imported', src: 'WB', code: 'TM.VAL.FOOD.ZS.UN', pillar: 'GAP', dir: 1, w: [1, 2, 2, 2, 2, 2], fmt: 'dec1',
    meaning: 'Food as a share of everything the country imports.', s: [20, 15, 0.3, 0],
    why: 'A country that spends a big share of its foreign currency on food is a candidate for import substitution, and governments often support it.' },

  // ===== STABLE: will the country let you keep your profit? =====
  { id: 'PV', name: 'Political stability and absence of violence', unit: 'score -2.5 to +2.5', src: 'WGI', code: 'GOV_WGI_PV.EST', pillar: 'STABLE', dir: 1, w: [4, 4, 4, 4, 4, 4], fmt: 'dec2',
    meaning: 'World Bank governance estimate: likelihood of political violence, conflict or terrorism. 0 = world average.', s: [-2.0, 0.8, 0.25, 0],
    why: 'Conflict destroys factories, roads and customers. This is what HDI does NOT show (Libya after 2011).' },
  { id: 'RL', name: 'Rule of law', unit: 'score -2.5 to +2.5', src: 'WGI', code: 'GOV_WGI_RL.EST', pillar: 'STABLE', dir: 1, w: [3, 3, 3, 3, 3, 3], fmt: 'dec2',
    meaning: 'Confidence that contracts are respected, property is protected and courts work.', s: [-1.5, 0.6, 0.2, 0],
    why: 'Without rule of law you cannot enforce contracts with distributors or protect your land and equipment.' },
  { id: 'CC', name: 'Control of corruption', unit: 'score -2.5 to +2.5', src: 'WGI', code: 'GOV_WGI_CC.EST', pillar: 'STABLE', dir: 1, w: [2, 2, 2, 2, 2, 2], fmt: 'dec2',
    meaning: 'How well public power is kept from being used for private gain.', s: [-1.4, 0.6, 0.2, 0],
    why: 'Corruption adds hidden costs to permits, customs and inspections, and US investors must obey the Foreign Corrupt Practices Act.' },
  { id: 'RQ', name: 'Regulatory quality', unit: 'score -2.5 to +2.5', src: 'WGI', code: 'GOV_WGI_RQ.EST', pillar: 'STABLE', dir: 1, w: [3, 3, 3, 3, 3, 3], fmt: 'dec2',
    meaning: 'How well the government makes and applies rules that allow private business.', s: [-1.5, 0.6, 0.2, 0],
    why: 'Good regulation means faster licences, fair standards approval and fewer surprises.' },
  { id: 'GE', name: 'Government effectiveness', unit: 'score -2.5 to +2.5', src: 'WGI', code: 'GOV_WGI_GE.EST', pillar: 'STABLE', dir: 1, w: [2, 2, 2, 2, 2, 2], fmt: 'dec2',
    meaning: 'Quality of public services, civil service and policy delivery.', s: [-1.6, 0.6, 0.2, 0],
    why: 'Affects roads, power, water connections and how fast officials process your paperwork.' },
  { id: 'INFL3', name: 'Inflation (3-year average)', unit: '% per year', src: 'CALC', code: 'Average of last 3 years of FP.CPI.TOTL.ZG', pillar: 'STABLE', dir: -1, w: [4, 4, 4, 4, 4, 4], fmt: 'dec1',
    meaning: 'How fast prices rose per year, averaged over the last 3 years.',
    why: 'High inflation makes your costs jump and customers poorer; you must raise prices often.' },
  { id: 'FXDEP5', name: 'Currency loss against US$ (5 years)', unit: '% of value lost', src: 'CALC', code: 'From PA.NUS.FCRF, 5-year change', pillar: 'STABLE', dir: -1, w: [4, 4, 4, 4, 4, 4], fmt: 'dec1',
    meaning: 'How much value the local currency lost against the US dollar over 5 years. 50 means a dollar of profit became half a dollar.',
    why: 'You earn in local money but buy machines and packaging in dollars and send profit home in dollars. A falling currency eats both.' },
  { id: 'GDPG5', name: 'Income growth per person (5-year average)', unit: '% per year', src: 'CALC', code: 'Average of last 5 years of NY.GDP.PCAP.KD.ZG', pillar: 'STABLE', dir: 1, w: [2, 2, 2, 2, 2, 2], fmt: 'dec1',
    meaning: 'Average real growth of income per person over the last 5 years.',
    why: 'Growing incomes mean a growing market; shrinking incomes are a warning sign.' },
  { id: 'HDICHG', name: 'HDI change over 10 years', unit: 'index points', src: 'CALC', code: 'HDI now minus HDI 10 years earlier', pillar: 'STABLE', dir: 1, w: [1, 1, 1, 1, 1, 1], fmt: 'dec3',
    meaning: 'Did human development improve or fall in the last 10 years?',
    why: 'A falling HDI (Libya after 2011) warns that war or crisis is pulling the country backwards, even if the level still looks good.' },
  { id: 'FDI', name: 'Foreign direct investment inflows', unit: '% of GDP', src: 'WB', code: 'BX.KLT.DINV.WD.GD.ZS', pillar: 'STABLE', dir: 1, w: [1, 1, 1, 1, 1, 1], fmt: 'dec1',
    meaning: 'New foreign investment coming into the country each year, as a share of the economy.', s: [2, 2, 0.9, 0],
    why: 'Other foreign investors coming in is a sign of confidence. Very high values can mean one big mine or oil project.' },

  // ===== OPERATE: can you actually run the business? =====
  { id: 'ELEC', name: 'Access to electricity', unit: '% of people', src: 'WB', code: 'EG.ELC.ACCS.ZS', pillar: 'OPERATE', dir: 1, w: [3, 3, 4, 3, 3, 3], fmt: 'dec1',
    meaning: 'Share of people connected to electricity.', s: [25, 100, 0.2, 0.015],
    why: 'Factories, cold rooms and retailers with fridges need power. Low access means generators or solar (higher cost).' },
  { id: 'ELOSS', name: 'Power lost in the grid', unit: '% of output', src: 'WB', code: 'EG.ELC.LOSS.ZS', pillar: 'OPERATE', dir: -1, w: [2, 1, 2, 1, 1, 1], fmt: 'dec1',
    meaning: 'Electricity lost between power station and customer.', s: [25, 12, 0.3, 0],
    why: 'High losses usually mean a weak grid with outages: budget for backup power.' },
  { id: 'LPI', name: 'Logistics Performance Index (LPI)', unit: 'score 1-5', src: 'WB', code: 'LP.LPI.OVRL.XQ', pillar: 'OPERATE', dir: 1, w: [3, 4, 4, 3, 3, 3], fmt: 'dec2',
    meaning: 'World Bank survey score for customs, roads, ports, tracking and on-time delivery. Updated only every few years.', s: [2.1, 3.2, 0.1, 0],
    why: 'Water and food are heavy and perishable. Poor logistics raise costs and spoil products.' },
  { id: 'MOB', name: 'Mobile phone subscriptions', unit: 'per 100 people', src: 'WB', code: 'IT.CEL.SETS.P2', pillar: 'OPERATE', dir: 1, w: [2, 2, 2, 2, 2, 2], fmt: 'dec1',
    meaning: 'Mobile phone subscriptions per 100 people.', s: [60, 140, 0.25, 0.02],
    why: 'Mobile phones mean mobile money payments, order taking and marketing to small shops and customers.' },
  { id: 'NET', name: 'Internet users', unit: '% of people', src: 'WB', code: 'IT.NET.USER.ZS', pillar: 'OPERATE', dir: 1, w: [1, 1, 1, 1, 1, 1], fmt: 'dec1',
    meaning: 'Share of people who use the internet.', s: [15, 75, 0.3, 0.04],
    why: 'Online marketing, e-commerce and digital ordering for distributors.' },
  { id: 'ACCT', name: 'People with a bank or mobile-money account', unit: '% of adults', src: 'WB', code: 'FX.OWN.TOTL.ZS', pillar: 'OPERATE', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Adults with an account at a bank or another financial institution, or with a mobile-money service (World Bank Global Findex survey, every 3-4 years).', s: [20, 75, 0.3, 0.02],
    why: 'Customers and shops who can pay by mobile money are easier to sell to on credit, to collect from, and to reach outside cash markets. Not scored by default.' },
  { id: 'LEND', name: 'Bank lending interest rate', unit: '% per year', src: 'WB', code: 'FR.INR.LEND', pillar: 'OPERATE', dir: -1, w: [3, 3, 3, 3, 3, 3], fmt: 'dec1',
    meaning: 'Interest rate banks charge businesses for loans. Many countries do not report it.', s: [16, 9, 0.35, 0],
    why: 'Expensive loans make machines, working capital and credit to distributors costly.' },
  { id: 'FRESH', name: 'Renewable fresh water per person', unit: 'cubic metres per person', src: 'WB', code: 'ER.H2O.INTR.PC', pillar: 'OPERATE', dir: 1, w: [4, 0, 2, 1, 1, 3], fmt: 'int',
    meaning: 'Fresh water from rain, rivers and groundwater per person per year. Under 1,000 = water scarce.', s: [1500, 800, 1.0, -0.02],
    why: 'A water plant needs a reliable source; livestock and fish farms need water too.' },
  { id: 'CEREAL', name: 'Cereal yield', unit: 'kg per hectare', src: 'WB', code: 'AG.YLD.CREL.KG', pillar: 'OPERATE', dir: 1, w: [0, 0, 2, 4, 1, 2], fmt: 'int',
    meaning: 'Grain harvested per hectare of land.', s: [1000, 3500, 0.4, 0.01],
    why: 'Maize and soya are the main animal and fish feed. Productive farming means cheaper local feed.' },
  { id: 'LVSK', name: 'Livestock production index', unit: '2014-2016 = 100', src: 'WB', code: 'AG.PRD.LVSK.XD', pillar: 'OPERATE', dir: 1, w: [0, 0, 3, 2, 4, 0], fmt: 'dec1',
    meaning: 'Livestock production compared with 2014-2016 (above 100 = growing).', s: [105, 120, 0.15, 0.01],
    why: 'A growing livestock sector means milk and animals to buy, and vets and know-how nearby.' },
  { id: 'AQUA', name: 'Fish farming production', unit: 'tonnes', src: 'WB', code: 'ER.FSH.AQUA.MT', pillar: 'OPERATE', dir: 1, w: [0, 0, 0, 0, 0, 4], fmt: 'int',
    meaning: 'Fish produced by fish farms (aquaculture) each year.', s: [2000, 30000, 1.5, 0.05],
    why: 'An existing fish-farming sector means fingerlings, feed and skilled workers are available.' },
  { id: 'CAPT', name: 'Wild fish catch', unit: 'tonnes', src: 'WB', code: 'ER.FSH.CAPT.MT', pillar: 'OPERATE', dir: 1, w: [0, 0, 0, 0, 0, 2], fmt: 'int',
    meaning: 'Fish caught at sea, in lakes and rivers each year.', s: [30000, 150000, 1.2, 0],
    why: 'Shows fishing tradition, landing sites and fish processing know-how.' },
  { id: 'SEA', name: 'Has a sea coast', unit: '1 = yes, 0 = landlocked', src: 'REF', code: 'Country_Reference', pillar: 'OPERATE', dir: 1, w: [1, 1, 1, 1, 1, 2], fmt: 'int',
    meaning: 'Whether the country has a coastline (from the Country_Reference tab).',
    why: 'Landlocked countries pay more to import machines and packaging and depend on neighbours\' ports.' },


  // ===== Extra indicators used by the ten added businesses =====
  { id: 'POPG', name: 'Population growth', unit: '% per year', src: 'WB', code: 'SP.POP.GROW', pillar: 'PAY', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'How fast the whole population grows each year.', s: [3.2, 1.0, 0.25, 0],
    why: 'Fast growth means every year more homes, food and water are needed.' },
  { id: 'WHEATK', name: 'Wheat in the diet', unit: 'kcal per person per day', src: 'OWID', code: 'dietary-composition-by-country', col: 'wheat__', pillar: 'PAY', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'int',
    meaning: 'Calories per person per day from wheat (bread, pasta, chapati) - FAO food balance sheets.', s: [60, 700, 0.6, 0.01],
    why: 'Shows how big the bread and flour market already is.' },
  { id: 'MAIZEK', name: 'Maize in the diet', unit: 'kcal per person per day', src: 'OWID', code: 'dietary-composition-by-country', col: 'maize__', pillar: 'PAY', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'int',
    meaning: 'Calories per person per day from maize (ugali, nshima, sadza, pap) - FAO.', s: [500, 150, 1.0, 0],
    why: 'Shows how big the maize meal market is: in East and Southern Africa it is the main staple.' },
  { id: 'RICEK', name: 'Rice in the diet', unit: 'kcal per person per day', src: 'OWID', code: 'dietary-composition-by-country', col: 'rice__', pillar: 'PAY', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'int',
    meaning: 'Calories per person per day from rice - FAO.', s: [250, 300, 1.2, 0.01],
    why: 'Rice is the main staple in much of West Africa and Madagascar: a big, growing market.' },
  { id: 'VOIL', name: 'Vegetable oil in the diet', unit: 'kcal per person per day', src: 'OWID', code: 'dietary-composition-by-country', col: 'vegetable_oils__', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 0, 0], fmt: 'int',
    meaning: 'Calories per person per day from vegetable oils - FAO.', s: [120, 300, 0.5, 0.01],
    why: 'Low oil intake means room to grow as incomes rise; oil is one of the first foods people buy more of.' },
  { id: 'CALORIES', name: 'Food energy supply', unit: 'kcal per person per day', src: 'OWID', code: 'daily-per-capita-caloric-supply', col: 'daily_calories', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 0, 0], fmt: 'int',
    meaning: 'Total food calories available per person per day - FAO. Around 2,100-2,300 is the minimum need.', s: [2100, 3300, 0.08, 0.003],
    why: 'A low calorie supply means a shortage of staple foods (flour, rice, oil).' },
  { id: 'CLEANCOOK', name: 'Clean cooking fuel use', unit: '% of people', src: 'WB', code: 'EG.CFT.ACCS.ZS', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of people cooking mainly with gas, electricity or other clean fuels instead of wood and charcoal.', s: [3, 95, 0.4, 0.03],
    why: 'Most families still cook with wood or charcoal: a huge market for gas and clean stoves.' },
  { id: 'AIRP', name: 'Deaths from air pollution', unit: 'per 100,000 people', src: 'WB', code: 'SH.STA.AIRP.P5', pillar: 'NEED', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Deaths caused by smoke from cooking fires and outdoor air pollution.', s: [200, 70, 0.2, -0.01],
    why: 'Proof of the health need for clean cooking.' },
  { id: 'HANDW', name: 'Handwashing with soap at home', unit: '% of people', src: 'WB', code: 'SH.STA.HYGN.ZS', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of people with a place to wash hands with soap and water at home.', s: [15, 90, 0.3, 0.02],
    why: 'Low values show a large unmet need for soap and hygiene products.' },
  { id: 'SLUM', name: 'Urban people living in slums', unit: '% of town population', src: 'WB', code: 'EN.POP.SLUM.UR.ZS', pillar: 'NEED', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of town dwellers living in informal or overcrowded housing.', s: [65, 10, 0.3, -0.01],
    why: 'Shows the housing shortage that affordable building materials can help close.' },
  { id: 'ELECRUR', name: 'Rural access to electricity', unit: '% of rural people', src: 'WB', code: 'EG.ELC.ACCS.RU.ZS', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of rural people with electricity.', s: [5, 100, 0.3, 0.03],
    why: 'Where the grid does not reach, off-grid solar is the cheapest way to get power.' },
  { id: 'MALARIA', name: 'Malaria cases', unit: 'per 1,000 people at risk', src: 'WB', code: 'SH.MLR.INCD.P3', pillar: 'NEED', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'New malaria cases each year per 1,000 people at risk.', s: [300, 5, 0.5, -0.02],
    why: 'A large disease burden means steady demand for tests, medicines and nets.' },
  { id: 'HEXP', name: 'Health spending per person', unit: 'US$ per person', src: 'WB', code: 'SH.XPD.CHEX.PC.CD', pillar: 'PAY', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'usd',
    meaning: 'Total yearly spending on health per person (government, insurance and patients).', s: [25, 450, 0.4, 0.03],
    why: 'Shows how much money the health market has to buy medicines.' },
  { id: 'FERT', name: 'Fertiliser use', unit: 'kg per hectare', src: 'WB', code: 'AG.CON.FERT.ZS', pillar: 'NEED', dir: -1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Fertiliser used per hectare of farmland. Africa averages around 20 kg; Asia uses over 100.', s: [5, 150, 0.8, 0.02],
    why: 'Very low use means low harvests and a large market if farmers can afford fertiliser.' },
  { id: 'MPW', name: 'Plastic waste not managed (littered or dumped)', unit: 'kg per person per year', src: 'OWID', code: 'mismanaged-plastic-waste-per-capita', col: 'mismanaged_plastic_waste', pillar: 'NEED', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Plastic waste per person each year that is littered, dumped or burned in the open instead of collected and treated (Meijer and others, 2021, via Our World in Data; one year, 2019).', s: [3, 15, 0.5, 0],
    why: 'Plastic lying around is raw material for a recycler, and a problem cities want solved.' },
  { id: 'ARABLE', name: 'Farmland (arable land)', unit: 'hectares', src: 'WB', code: 'AG.LND.ARBL.HA', pillar: 'PAY', dir: 1, w: [0, 0, 0, 0, 0, 0], fmt: 'int',
    meaning: 'Land used for crops.', s: [500000, 3000000, 1.5, 0.005],
    why: 'More farmland means more customers for fertiliser, seed and farm inputs.' },

  // ===== CONTEXT: shown but not scored (dir 0), or used to calculate other indicators =====
  { id: 'LIFE', name: 'Life expectancy at birth', unit: 'years', src: 'WB', code: 'SP.DYN.LE00.IN', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'How long a newborn can expect to live.', s: [55, 76, 0.06, 0.004], why: 'Part of HDI; a broad sign of health.' },
  { id: 'KIDS', name: 'Children aged 0-14', unit: '% of people', src: 'WB', code: 'SP.POP.0014.TO.ZS', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Share of the population that are children.', s: [45, 25, 0.1, -0.005], why: 'Young populations need nutrition products now and become a large consumer market later.' },
  { id: 'CBRT', name: 'Birth rate', unit: 'per 1,000 people', src: 'WB', code: 'SP.DYN.CBRT.IN', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Babies born per 1,000 people per year.', s: [44, 16, 0.1, -0.01], why: 'Used to calculate births per year.' },
  { id: 'INFL', name: 'Inflation (single year)', unit: '% per year', src: 'WB', code: 'FP.CPI.TOTL.ZG', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Rise in consumer prices in one year.', s: [18, 5, 0.6, 0], why: 'Used to calculate the 3-year average.' },
  { id: 'FX', name: 'Exchange rate (local currency per US$)', unit: 'local currency per US$', src: 'WB', code: 'PA.NUS.FCRF', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec2',
    meaning: 'Official yearly average exchange rate.', why: 'Used to calculate currency loss.' },
  { id: 'GDPG', name: 'Income growth per person (single year)', unit: '% per year', src: 'WB', code: 'NY.GDP.PCAP.KD.ZG', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Real growth of GDP per person in one year.', s: [1, 3, 1, 0], why: 'Used to calculate the 5-year average.' },
  { id: 'AGRVA', name: 'Agriculture share of the economy', unit: '% of GDP', src: 'WB', code: 'NV.AGR.TOTL.ZS', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Farming, forestry and fishing as a share of GDP.', s: [30, 8, 0.3, -0.01], why: 'Shows how farm-based the economy is (raw materials, rural customers).' },
  { id: 'FOODPROD', name: 'Food production index', unit: '2014-2016 = 100', src: 'WB', code: 'AG.PRD.FOOD.XD', pillar: 'CONTEXT', dir: 0, w: [0, 0, 0, 0, 0, 0], fmt: 'dec1',
    meaning: 'Food production compared with 2014-2016.', s: [110, 120, 0.1, 0.01], why: 'Shows whether local food output is growing.' },
];

// The Comtrade product codes downloaded, and which import indicator each one adds to.
// ---------- Generated: one "imports (total)" and one "imports per person" indicator per business ----------
var CT_CODES = {};
BUSINESSES.forEach(function (b) {
  b.imp = 'CT_' + b.id;
  b.ct.forEach(function (code) { CT_CODES[code] = b.imp; });
  INDICATORS.push({ id: 'CT_' + b.id, name: b.short + ' imports per year (total)', unit: 'US$', src: 'CT', code: b.ct.join(','), pillar: 'GAP', dir: 1,
    gen: true, genW: 3, biz: b.id, fmt: 'usd',
    meaning: 'Total yearly value of imports of ' + b.hs + ', as reported by the importing country to UN Comtrade.', s: [0.2, 3, 0.8, 0.02],
    why: 'The size of the prize: an import bill big enough to fill a local factory. Small countries can have high imports per person but too little in total.' });
  INDICATORS.push({ id: 'IMP_' + b.id, name: b.short + ' imports per person', unit: 'US$ per person', src: 'CALC', code: 'CT_' + b.id + ' / population', pillar: 'GAP', dir: 1,
    gen: true, genW: 2, biz: b.id, fmt: 'usd2',
    meaning: 'Value of imports of ' + b.hs + ' per person.',
    why: 'Money already spent abroad on this product proves demand; a local producer saves transport and import costs.' });
});

// ---------- Generated: FAO food balance per food (where the food comes from, and room to grow) ----------
// fao = FAO item code in the Food Balance Sheets; biz = businesses this food matters for (default weight of "share made locally").
// s = sample recipe in tonnes PER PERSON (production, imports, exports) and kg per person (eaten), poorest -> richest.
var FOOD_ITEMS = [
  { k: 'MILK', fao: 2848, name: 'Milk and dairy', short: 'milk', biz: { DAI: 2, FOR: 1 }, s: [[0.02, 0.12], [0.001, 0.02], [0, 0.002], [15, 90]] },
  { k: 'POUL', fao: 2734, name: 'Chicken (poultry meat)', short: 'chicken', biz: { POU: 2, FED: 1 }, s: [[0.001, 0.02], [0.0005, 0.01], [0, 0.0005], [1.5, 20]] },
  { k: 'EGG', fao: 2744, name: 'Eggs', short: 'eggs', biz: { POU: 1 }, s: [[0.0005, 0.008], [0, 0.0005], [0, 0.0002], [0.5, 7]] },
  { k: 'BEEF', fao: 2731, name: 'Beef', short: 'beef', biz: { MEA: 2 }, s: [[0.003, 0.012], [0, 0.002], [0, 0.001], [3, 12]] },
  { k: 'GOAT', fao: 2732, name: 'Goat and sheep meat', short: 'goat and sheep meat', biz: { MEA: 1 }, s: [[0.001, 0.006], [0, 0.001], [0, 0.001], [1, 6]] },
  { k: 'FISH', fao: 2960, name: 'Fish and seafood', short: 'fish', biz: { FSH: 2 }, s: [[0.003, 0.015], [0.001, 0.01], [0, 0.003], [4, 12]] },
  { k: 'RICE', fao: 2807, name: 'Rice', short: 'rice', biz: { RIC: 2 }, s: [[0.005, 0.05], [0.005, 0.04], [0, 0.002], [5, 40]] },
  { k: 'WHEAT', fao: 2511, name: 'Wheat (flour, bread)', short: 'wheat', biz: { FLO: 2 }, s: [[0.002, 0.1], [0.01, 0.15], [0, 0.005], [10, 120]] },
  { k: 'VOIL', fao: 2914, name: 'Vegetable oils', short: 'cooking oil', biz: { OIL: 2 }, s: [[0.002, 0.01], [0.003, 0.015], [0, 0.002], [5, 18]] },
  { k: 'MAIZE', fao: 2514, name: 'Maize (food and animal feed)', short: 'maize', biz: { FED: 2 }, s: [[0.03, 0.1], [0.002, 0.05], [0, 0.005], [20, 90]] }
];
// FAO element code -> indicator prefix (FAO gives 1000 tonnes; they are stored in tonnes)
var FAO_ELEMENTS = { 5511: 'PRD_', 5611: 'IMQ_', 5911: 'EXQ_', 645: 'KGP_' };
FOOD_ITEMS.forEach(function (f) {
  var src = 'FAO food balance sheets, item ' + f.fao;
  INDICATORS.push({ id: 'PRD_' + f.k, name: f.name + ': produced in the country', unit: 'tonnes per year', src: 'FAO', code: f.fao + ' / Production', pillar: 'CONTEXT', dir: 0, fmt: 'int', perPop: true,
    s: [f.s[0][0], f.s[0][1], 0.5, 0.01], meaning: 'Tonnes of ' + f.short + ' produced in the country in one year (' + src + ').',
    why: 'Local production you would compete with, or buy from as raw material.' });
  INDICATORS.push({ id: 'IMQ_' + f.k, name: f.name + ': imported', unit: 'tonnes per year', src: 'FAO', code: f.fao + ' / Import quantity', pillar: 'CONTEXT', dir: 0, fmt: 'int', perPop: true,
    s: [f.s[1][0], f.s[1][1], 0.6, 0.01], meaning: 'Tonnes of ' + f.short + ' brought in from other countries in one year (' + src + ').',
    why: 'Imports a local producer could replace, or an importer could grow.' });
  INDICATORS.push({ id: 'EXQ_' + f.k, name: f.name + ': exported', unit: 'tonnes per year', src: 'FAO', code: f.fao + ' / Export quantity', pillar: 'CONTEXT', dir: 0, fmt: 'int', perPop: true,
    s: [f.s[2][0], f.s[2][1], 0.8, 0.01], meaning: 'Tonnes of ' + f.short + ' sold to other countries in one year (' + src + ').',
    why: 'A country that exports already has competitive producers.' });
  INDICATORS.push({ id: 'KGP_' + f.k, name: f.name + ': eaten per person', unit: 'kg per person per year', src: 'FAO', code: f.fao + ' / Food supply quantity (kg/capita/yr)', pillar: 'CONTEXT', dir: 0, fmt: 'dec1',
    s: [f.s[3][0], f.s[3][1], 0.4, 0.005], meaning: 'Kilograms of ' + f.short + ' available for people to eat, per person per year (' + src + '). Slightly above what is really eaten, because some food is wasted at home.',
    why: 'Used to measure the market today and the room to grow.' });
  INDICATORS.push({ id: 'SSR_' + f.k, name: f.name + ': share made in the country', unit: '% of supply', src: 'CALC', code: 'produced / (produced + imported - exported) x 100', pillar: 'GAP', dir: -1, fmt: 'dec1', bw: f.biz,
    meaning: 'How much of the ' + f.short + ' used in the country is produced there (100% = self-sufficient; above 100% = the country exports more than it imports).',
    why: 'A low share means the country depends on imports: room for a local producer to replace them, or for an importer. Then ask why local production is low (feed cost, climate, disease, policy).' });
  INDICATORS.push({ id: 'GROW_' + f.k, name: f.name + ': room to grow', unit: 'tonnes per year', src: 'CALC', code: '(Africa top-quarter kg per person - kg per person here) x population', pillar: 'CONTEXT', dir: 0, fmt: 'int',
    meaning: 'Extra tonnes per year that would be eaten if people here ate as much ' + f.short + ' as the top quarter of African countries (setting GROW_BENCH). 0 = already at that level.',
    why: 'A rough size of the market that is not served yet. It is not a forecast: people only eat more when incomes rise and prices fall.' });
});

/** Default weight (0-5) of an indicator for a business. */
function defaultWeight_(ind, b, bi) {
  if (ind.dir === 0) return 0;
  if (ind.bw) return ind.bw[b.id] || 0;
  if (ind.gen) return ind.biz === b.id ? ind.genW : ((b.impAlso || {})[ind.biz] || 0);
  if (b.w) {
    if (ind.pillar === 'STABLE' && !(ind.id in b.w)) return STANDARD_STABILITY_WEIGHTS[ind.id] || 0;
    return b.w[ind.id] || 0;
  }
  return ind.w ? (ind.w[bi] || 0) : 0;
}

// ---------- Targets: the median of other world regions, to compare with ----------
// isos = the countries whose median is the target ('*' = every country in the world).
// Countries follow the World Bank lists of 2026; South Asia keeps Pakistan and Afghanistan (the World Bank moved them
// to its Middle East region in 2025, but most people still think of them as South Asia).
var BENCH_REGIONS = [
  { id: 'SASIA', name: 'South Asia', isos: 'AFG BGD BTN IND LKA MDV NPL PAK',
    why: 'India, Pakistan, Bangladesh and their neighbours were as poor as much of Africa 30 years ago: a realistic next step.' },
  { id: 'EASIA', name: 'East and South-East Asia', isos: 'BRN CHN HKG IDN JPN KHM KOR LAO MMR MNG MYS PHL SGP THA TLS VNM',
    why: 'Countries such as Viet Nam, Indonesia and China grew fast through farming and factories: an ambitious target.' },
  { id: 'LATAM', name: 'Latin America and Caribbean', isos: 'ARG ATG BHS BLZ BOL BRA BRB CHL COL CRI CUB DMA DOM ECU GRD GTM GUY HND HTI JAM KNA LCA MEX NIC PAN PER PRY SLV SUR TTO URY VCT VEN',
    why: 'Mostly middle-income countries with big towns: what an urban African country can become.' },
  { id: 'EU27', name: 'European Union', isos: 'AUT BEL BGR CYP CZE DEU DNK ESP EST FIN FRA GRC HRV HUN IRL ITA LTU LUX LVA MLT NLD POL PRT ROU SVK SVN SWE',
    why: 'Rich countries: the long-term level, not a target for the next ten years.' },
  { id: 'NAMER', name: 'North America (USA, Canada)', isos: 'CAN USA',
    why: 'Two rich countries only (the middle of two values): the long-term level.' },
  { id: 'LMIC', name: 'Lower-middle-income countries outside Africa', isos: 'BGD BOL BTN HND HTI IND KGZ KHM KIR LAO LBN MMR NIC NPL PAK PNG PSE SLB TJK TLS UZB VEN VUT',
    why: 'Countries with incomes like the better-off African countries: the fairest comparison.' },
  { id: 'WORLD', name: 'World (all countries)', isos: '*',
    why: 'The middle country of the world, Africa included.' }
];
// World Bank and Our World in Data codes that are groups of countries, not countries (left out of the World median).
var GROUP_CODES = ('AFE AFW ARB CEB CSS EAP EAR EAS ECA ECS EMU EUU FCS HIC HPC IBD IBT IDA IDB IDX INX LAC LCN LDC LIC LMC LMY LTE MEA MIC MNA NAC ' +
  'OED OSS PRE PSS PST SAS SSA SSF SST TEA TEC TLA TMN TSA TSS UMC WLD').split(' ');

// How each gap to the target is usually closed, and which businesses close it.
// good: 1 = higher is better for people, -1 = lower is better. Indicators not listed here get no target (population, imports...).
// size: how to turn the gap into a number of customers or tonnes - pop = people, rural = rural people, urban = town people,
//       adults, under5 = young children, deaths5 = deaths per 100,000, births = deaths per 1,000 births, cases = per 1,000 people,
//       kg = kg per person per year, per100 = per 100 people, usd = US$ per person, ha = kg per hectare of farmland.
// biz: businesses that close the gap (empty = a business-climate gap: a risk to manage, not a product to sell).
// from: use the target of another indicator (the 3- and 5-year averages use the single-year figures).
var GAP_PLAYBOOK = {
  GDPPC: { good: 1, biz: ['FER', 'SOL', 'FED'], how: 'Income rises with productivity: better harvests, local processing instead of exporting raw crops, and reliable power for workshops and farms.' },
  HHC: { good: 1, biz: [], how: 'Household spending grows with jobs and income. Small, affordable packs let poorer households buy more.' },
  POV: { good: -1, size: 'pop', biz: ['FLO', 'RIC', 'OIL', 'SOL'], how: 'Poverty falls when jobs are created and basics get cheaper: low-cost flour, rice and oil, and pay-as-you-go solar instead of kerosene.' },
  HDI: { good: 1, biz: ['WAT', 'MED', 'DAI'], how: 'HDI rises with health, schooling and income. Safe water, good nutrition and medicines improve the health part.' },
  BFED: { good: 1, size: 'babies', biz: [], how: 'Closed by support for mothers (clinics, time off work), not by selling a product. Do not market formula against breastfeeding (WHO Code).' },
  HEXP: { good: 1, size: 'usd', biz: ['MED'], how: 'More money for health comes from insurance schemes, public budgets and private clinics. Local medicine making lowers prices.' },
  BASW: { good: 1, size: 'pop', biz: ['WAT'], how: 'Boreholes, piped connections, water kiosks and refill stations reach people who have no basic water.' },
  SMDW: { good: 1, size: 'pop', biz: ['WAT', 'HYG'], how: 'Treated water at home: purification plants, refill jugs, household filters and chlorine tablets.' },
  WASH: { good: -1, size: 'deaths5', biz: ['WAT', 'HYG', 'MED'], how: 'Safe water, toilets and handwashing prevent these deaths; oral rehydration salts treat diarrhoea.' },
  SAN: { good: 1, size: 'pop', biz: ['CEM', 'HYG'], how: 'Toilets, septic tanks and sewer connections; low-cost toilet products and pit-emptying services.' },
  STUNT: { good: -1, size: 'under5', biz: ['DAI', 'POU', 'FSH', 'FOR', 'FLO'], how: 'Protein and fortified food for mothers and young children: milk, eggs, fish, fortified flour and infant cereals.' },
  WAST: { good: -1, size: 'under5', biz: ['FOR', 'FLO', 'DAI'], how: 'Therapeutic and fortified foods, mostly bought by aid programmes and clinics.' },
  ANEM: { good: -1, size: 'under5', biz: ['MEA', 'POU', 'FSH', 'FLO', 'MED'], how: 'Iron-rich food (meat, eggs, fish), iron-fortified flour, iron supplements and malaria control.' },
  U5MR: { good: -1, size: 'births', biz: ['WAT', 'MED', 'FOR'], how: 'Clean water, oral rehydration salts, malaria medicines, nutrition and clinics close to home.' },
  FINS: { good: -1, size: 'pop', biz: ['FLO', 'RIC', 'OIL', 'FER'], how: 'More and cheaper staple food: local milling of flour and rice, cooking oil, and bigger harvests (fertiliser).' },
  UNDN: { good: -1, size: 'pop', biz: ['FLO', 'RIC', 'OIL', 'FER'], how: 'Enough calories for everyone: cheaper staples and bigger harvests.' },
  MILK: { good: 1, size: 'kg', biz: ['DAI', 'FED'], how: 'Milk collection and cooling centres, long-life (UHT) and powdered milk, and better feed for dairy cows.' },
  MEAT: { good: 1, size: 'kg', biz: ['POU', 'MEA', 'FED'], how: 'Chicken is the fastest way to more meat (hatcheries, feed, processing); modern abattoirs for beef and goat.' },
  POULTRY: { good: 1, size: 'kg', biz: ['POU', 'FED'], how: 'Day-old chicks, feed mills, broiler farms and processing plants.' },
  BEEF: { good: 1, size: 'kg', biz: ['MEA', 'FED'], how: 'Feedlots, abattoirs and cold storage.' },
  EGGS: { good: 1, size: 'kg', biz: ['POU', 'FED'], how: 'Layer farms, feed and egg distribution.' },
  FISH: { good: 1, size: 'kg', biz: ['FSH', 'FED'], how: 'Fish farming (tilapia, catfish), fish feed and cold chain.' },
  PROTEIN: { good: 1, biz: ['DAI', 'POU', 'FSH', 'MEA'], how: 'Protein comes from milk, eggs, chicken, fish, meat and beans.' },
  VOIL: { good: 1, biz: ['OIL'], how: 'Affordable cooking oil: oilseed crushing, refining and small refill packs.' },
  CALORIES: { good: 1, biz: ['FLO', 'RIC', 'OIL', 'FER'], how: 'More staple food: flour, rice, cooking oil and bigger harvests.' },
  CLEANCOOK: { good: 1, size: 'pop', biz: ['LPG', 'SOL'], how: 'Cooking gas (LPG) cylinders and refills, clean stoves, and electric cooking where power is reliable.' },
  AIRP: { good: -1, size: 'deaths5', biz: ['LPG'], how: 'Clean cooking with gas or electricity instead of wood and charcoal.' },
  HANDW: { good: 1, size: 'pop', biz: ['HYG', 'WAT'], how: 'Soap, handwashing stations and hygiene products.' },
  SLUM: { good: -1, size: 'urban', biz: ['CEM'], how: 'Affordable houses: cement, blocks, roofing, and rent-to-own or mortgage finance.' },
  ELECRUR: { good: 1, size: 'rural', biz: ['SOL'], how: 'Solar home systems and mini-grids, paid in small instalments by mobile money.' },
  MALARIA: { good: -1, size: 'cases', biz: ['MED'], how: 'Bed nets, rapid tests, malaria medicines and drainage.' },
  FERT: { good: 1, size: 'ha', biz: ['FER'], how: 'Fertiliser blended near farmers, sold in small bags with credit and advice through agro-dealers.' },
  MPW: { good: -1, size: 'kg', biz: ['PLA'], how: 'Collection, sorting and recycling of bottles and bags into flakes, pellets and new products; deposit schemes and producer-pays laws.' },
  PV: { good: 1, biz: [], how: 'Set by politics, not by a business. Choose safe regions, work with local partners, and consider political risk insurance.' },
  RL: { good: 1, biz: [], how: 'Set by government. Use clear contracts, local lawyers and international arbitration clauses.' },
  CC: { good: 1, biz: [], how: 'Set by government. Use transparent processes and digital payments, and refuse bribes from day one.' },
  RQ: { good: 1, biz: [], how: 'Set by government. Ask the investment agency for a one-stop shop and written approvals.' },
  GE: { good: 1, biz: [], how: 'Set by government. Plan for slow permits and public services.' },
  INFL3: { good: -1, from: 'INFL', biz: [], how: 'Set by the central bank. Price in stable terms, keep stock short, and review prices often.' },
  GDPG5: { good: 1, from: 'GDPG', biz: [], how: 'Growth comes from investment and productivity. Businesses that replace imports add to it.' },
  FDI: { good: 1, biz: [], how: 'Other investors arriving is a good sign; ask them about their experience.' },
  ELEC: { good: 1, size: 'pop', biz: ['SOL'], how: 'Grid connections where the grid is near; solar home systems and mini-grids where it is not.' },
  ELOSS: { good: -1, biz: ['SOL'], how: 'Better grids and meters. For a factory, own solar panels and batteries reduce power cuts.' },
  LPI: { good: 1, biz: [], how: 'Better ports, roads and customs. Cold-chain trucks and warehouses are a business of their own.' },
  MOB: { good: 1, size: 'per100', biz: [], how: 'More phones mean mobile money, which lets poorer customers pay in small instalments.' },
  NET: { good: 1, size: 'pop', biz: [], how: 'Cheaper smartphones and data; it opens online ordering and marketing.' },
  ACCT: { good: 1, size: 'adults', biz: [], how: 'Mobile money and agent banking. Customers with accounts can pay by instalments.' },
  LEND: { good: -1, biz: [], how: 'Lower inflation and more competition between banks. Development lenders and supplier credit are cheaper today.' },
  CEREAL: { good: 1, biz: ['FER', 'FED'], how: 'Fertiliser, better seed, irrigation and storage.' }, // no size: farmland is not all grain land
  LIFE: { good: 1, biz: ['WAT', 'MED'], how: 'Clean water, nutrition, medicines and clinics.' }
};

// ---------- The 54 countries ----------
// [ISO3, name, Comtrade code, sub-region, landlocked (1/0), regional groups, currency,
//  investment promotion agency, food / standards regulator, sample HDI, sample population (millions)]
// The two agency columns are a starting point only: agencies get renamed. Check before you rely on them.
var LOOKUP = 'Not filled in: search the web for the national investment promotion agency';
var LOOKUP_REG = 'Not filled in: search for the national standards bureau and food and drug authority';
var COUNTRIES = [
  ['DZA', 'Algeria', 12, 'North', 0, 'AMU, CEN-SAD (inactive)', 'DZD', 'AAPI (Algerian Investment Promotion Agency)', 'IANOR (standards)', 0.745, 46],
  ['AGO', 'Angola', 24, 'Central', 0, 'SADC, ECCAS', 'AOA', 'AIPEX (Agency for Private Investment and Export Promotion)', LOOKUP_REG, 0.59, 37],
  ['BEN', 'Benin', 204, 'West', 0, 'ECOWAS, WAEMU (CFA franc)', 'XOF', LOOKUP, LOOKUP_REG, 0.50, 14],
  ['BWA', 'Botswana', 72, 'Southern', 1, 'SADC, SACU', 'BWP', 'BITC (Botswana Investment and Trade Centre)', 'BOBS (Botswana Bureau of Standards)', 0.71, 2.5],
  ['BFA', 'Burkina Faso', 854, 'West', 1, 'AES (left ECOWAS in 2025), WAEMU (CFA franc)', 'XOF', LOOKUP, LOOKUP_REG, 0.44, 23],
  ['BDI', 'Burundi', 108, 'East', 1, 'EAC, COMESA, ECCAS', 'BIF', LOOKUP, LOOKUP_REG, 0.42, 14],
  ['CPV', 'Cabo Verde', 132, 'West', 0, 'ECOWAS', 'CVE', LOOKUP, LOOKUP_REG, 0.66, 0.5],
  ['CMR', 'Cameroon', 120, 'Central', 0, 'ECCAS, CEMAC (CFA franc)', 'XAF', 'API (Investment Promotion Agency of Cameroon)', 'ANOR (standards)', 0.59, 29],
  ['CAF', 'Central African Republic', 140, 'Central', 1, 'ECCAS, CEMAC (CFA franc)', 'XAF', LOOKUP, LOOKUP_REG, 0.39, 5.5],
  ['TCD', 'Chad', 148, 'Central', 1, 'ECCAS, CEMAC (CFA franc)', 'XAF', LOOKUP, LOOKUP_REG, 0.39, 19],
  ['COM', 'Comoros', 174, 'East', 0, 'SADC, COMESA', 'KMF', LOOKUP, LOOKUP_REG, 0.59, 0.9],
  ['COG', 'Congo (Republic)', 178, 'Central', 0, 'ECCAS, CEMAC (CFA franc)', 'XAF', LOOKUP, LOOKUP_REG, 0.60, 6.3],
  ['COD', 'DR Congo', 180, 'Central', 0, 'SADC, EAC, COMESA, ECCAS', 'CDF', 'ANAPI (National Investment Promotion Agency)', LOOKUP_REG, 0.48, 110],
  ['CIV', "Cote d'Ivoire", 384, 'West', 0, 'ECOWAS, WAEMU (CFA franc)', 'XOF', 'CEPICI (Investment Promotion Centre)', 'CODINORM (standards)', 0.53, 32],
  ['DJI', 'Djibouti', 262, 'East', 0, 'COMESA, IGAD', 'DJF', LOOKUP, LOOKUP_REG, 0.51, 1.2],
  ['EGY', 'Egypt', 818, 'North', 0, 'COMESA', 'EGP', 'GAFI (General Authority for Investment and Free Zones)', 'NFSA (National Food Safety Authority)', 0.73, 115],
  ['GNQ', 'Equatorial Guinea', 226, 'Central', 0, 'ECCAS, CEMAC (CFA franc)', 'XAF', LOOKUP, LOOKUP_REG, 0.65, 1.9],
  ['ERI', 'Eritrea', 232, 'East', 0, 'COMESA', 'ERN', LOOKUP, LOOKUP_REG, 0.49, 3.6],
  ['SWZ', 'Eswatini', 748, 'Southern', 1, 'SADC, SACU, COMESA', 'SZL', LOOKUP, LOOKUP_REG, 0.61, 1.2],
  ['ETH', 'Ethiopia', 231, 'East', 1, 'COMESA, IGAD', 'ETB', 'EIC (Ethiopian Investment Commission)', 'EFDA (Ethiopian Food and Drug Authority)', 0.49, 130],
  ['GAB', 'Gabon', 266, 'Central', 0, 'ECCAS, CEMAC (CFA franc)', 'XAF', LOOKUP, LOOKUP_REG, 0.69, 2.5],
  ['GMB', 'Gambia', 270, 'West', 0, 'ECOWAS', 'GMD', LOOKUP, LOOKUP_REG, 0.50, 2.8],
  ['GHA', 'Ghana', 288, 'West', 0, 'ECOWAS', 'GHS', 'GIPC (Ghana Investment Promotion Centre)', 'Ghana FDA (Food and Drugs Authority) and GSA (Ghana Standards Authority)', 0.60, 34],
  ['GIN', 'Guinea', 324, 'West', 0, 'ECOWAS', 'GNF', LOOKUP, LOOKUP_REG, 0.47, 14.5],
  ['GNB', 'Guinea-Bissau', 624, 'West', 0, 'ECOWAS, WAEMU (CFA franc)', 'XOF', LOOKUP, LOOKUP_REG, 0.48, 2.2],
  ['KEN', 'Kenya', 404, 'East', 0, 'EAC, COMESA, IGAD', 'KES', 'KenInvest (Kenya Investment Authority)', 'KEBS (Kenya Bureau of Standards)', 0.63, 56],
  ['LSO', 'Lesotho', 426, 'Southern', 1, 'SADC, SACU', 'LSL', LOOKUP, LOOKUP_REG, 0.52, 2.3],
  ['LBR', 'Liberia', 430, 'West', 0, 'ECOWAS', 'LRD', LOOKUP, LOOKUP_REG, 0.49, 5.5],
  ['LBY', 'Libya', 434, 'North', 0, 'AMU, COMESA', 'LYD', LOOKUP, LOOKUP_REG, 0.72, 7.4],
  ['MDG', 'Madagascar', 450, 'East', 0, 'SADC, COMESA', 'MGA', LOOKUP, LOOKUP_REG, 0.49, 31],
  ['MWI', 'Malawi', 454, 'East', 1, 'SADC, COMESA', 'MWK', 'MITC (Malawi Investment and Trade Centre)', 'MBS (Malawi Bureau of Standards)', 0.51, 21],
  ['MLI', 'Mali', 466, 'West', 1, 'AES (left ECOWAS in 2025), WAEMU (CFA franc)', 'XOF', LOOKUP, LOOKUP_REG, 0.41, 24],
  ['MRT', 'Mauritania', 478, 'West', 0, 'AMU', 'MRU', LOOKUP, LOOKUP_REG, 0.54, 5],
  ['MUS', 'Mauritius', 480, 'East', 0, 'SADC, COMESA', 'MUR', 'EDB (Economic Development Board Mauritius)', 'MSB (Mauritius Standards Bureau)', 0.80, 1.3],
  ['MAR', 'Morocco', 504, 'North', 0, 'AMU', 'MAD', 'AMDIE (Moroccan Investment and Export Development Agency)', 'ONSSA (National Food Safety Office)', 0.70, 38],
  ['MOZ', 'Mozambique', 508, 'East', 0, 'SADC', 'MZN', LOOKUP, LOOKUP_REG, 0.46, 34],
  ['NAM', 'Namibia', 516, 'Southern', 0, 'SADC, SACU', 'NAD', 'NIPDB (Namibia Investment Promotion and Development Board)', 'NSI (Namibian Standards Institution)', 0.61, 3],
  ['NER', 'Niger', 562, 'West', 1, 'AES (left ECOWAS in 2025), WAEMU (CFA franc)', 'XOF', LOOKUP, LOOKUP_REG, 0.39, 27],
  ['NGA', 'Nigeria', 566, 'West', 0, 'ECOWAS', 'NGN', 'NIPC (Nigerian Investment Promotion Commission)', 'NAFDAC (food and drug registration) and SON (Standards Organisation of Nigeria)', 0.55, 230],
  ['RWA', 'Rwanda', 646, 'East', 1, 'EAC, COMESA, ECCAS', 'RWF', 'RDB (Rwanda Development Board)', 'Rwanda FDA and RSB (Rwanda Standards Board)', 0.55, 14],
  ['STP', 'Sao Tome and Principe', 678, 'Central', 0, 'ECCAS', 'STN', LOOKUP, LOOKUP_REG, 0.61, 0.23],
  ['SEN', 'Senegal', 686, 'West', 0, 'ECOWAS, WAEMU (CFA franc)', 'XOF', 'APIX (Investment Promotion and Major Works Agency)', 'ASN (Senegalese Standards Association)', 0.53, 18.5],
  ['SYC', 'Seychelles', 690, 'East', 0, 'SADC, COMESA', 'SCR', LOOKUP, LOOKUP_REG, 0.80, 0.13],
  ['SLE', 'Sierra Leone', 694, 'West', 0, 'ECOWAS', 'SLE', LOOKUP, LOOKUP_REG, 0.46, 8.8],
  ['SOM', 'Somalia', 706, 'East', 0, 'EAC, COMESA, IGAD', 'SOS', LOOKUP, LOOKUP_REG, 0.38, 19],
  ['ZAF', 'South Africa', 710, 'Southern', 0, 'SADC, SACU', 'ZAR', 'InvestSA', 'SABS (standards) and NRCS (compulsory specifications)', 0.74, 64],
  ['SSD', 'South Sudan', 728, 'East', 1, 'EAC, IGAD', 'SSP', LOOKUP, LOOKUP_REG, 0.38, 11.5],
  ['SDN', 'Sudan', 729, 'North', 0, 'COMESA, IGAD', 'SDG', LOOKUP, LOOKUP_REG, 0.51, 50],
  ['TZA', 'Tanzania', 834, 'East', 0, 'EAC, SADC', 'TZS', 'TIC (Tanzania Investment Centre)', 'TBS (Tanzania Bureau of Standards)', 0.55, 68],
  ['TGO', 'Togo', 768, 'West', 0, 'ECOWAS, WAEMU (CFA franc)', 'XOF', LOOKUP, LOOKUP_REG, 0.55, 9.5],
  ['TUN', 'Tunisia', 788, 'North', 0, 'AMU, COMESA', 'TND', 'FIPA (Foreign Investment Promotion Agency)', 'INNORPI (standards)', 0.73, 12.3],
  ['UGA', 'Uganda', 800, 'East', 1, 'EAC, COMESA, IGAD', 'UGX', 'UIA (Uganda Investment Authority)', 'UNBS (Uganda National Bureau of Standards)', 0.55, 50],
  ['ZMB', 'Zambia', 894, 'East', 1, 'SADC, COMESA', 'ZMW', 'ZDA (Zambia Development Agency)', 'ZABS (Zambia Bureau of Standards)', 0.57, 21],
  ['ZWE', 'Zimbabwe', 716, 'East', 1, 'SADC, COMESA', 'ZWG', 'ZIDA (Zimbabwe Investment and Development Agency)', 'SAZ (Standards Association of Zimbabwe)', 0.55, 17]
];
var REGIONS = ['North', 'West', 'Central', 'East', 'Southern'];

// ---------- Settings (key, default, explanation) ----------
var SETTINGS_DEFAULTS = [
  ['START_YEAR', 2000, 'First year of data downloaded and shown in Trends.'],
  ['MAX_DATA_AGE', 12, 'Values older than this many years are ignored (treated as missing).'],
  ['COMTRADE_YEARS', 4, 'How many recent years of UN Comtrade imports to try. The newest available year per country is used.'],
  ['COMTRADE_KEY', '', 'Optional. A free UN Comtrade subscription key (comtradeplus.un.org). Without it the free preview service is used, which is enough.'],
  ['RISK_GATE', 25, 'If a country\'s Stability score is below this, it is marked HIGH RISK.'],
  ['RISK_PENALTY', 15, 'Points taken off the total score of HIGH RISK countries. Set 0 to switch off.'],
  ['CONFLICT_LINE', -1.5, 'If the political stability score (-2.5 to +2.5) is at or below this, the country is marked CONFLICT (war, insurgency or coups in part of the country).'],
  ['CONFLICT_PENALTY', 10, 'Points taken off the total score of CONFLICT countries. Set 0 to switch off.'],
  ['SMALL_MARKET_M', 5, 'Countries with fewer people than this (millions) are marked SMALL MARKET: a factory there must also export to neighbours.'],
  ['SMALL_PENALTY', 10, 'Points taken off the total score of SMALL MARKET countries. Set 0 to switch off.'],
  ['GROW_BENCH', 75, 'Room to grow: the level of food eaten per person that counts as reachable, as a percentile of African countries (75 = the top quarter).'],
  ['FAO_FILE', 'https://bulks-faostat.fao.org/production/FoodBalanceSheets_E_Africa.zip', 'Address of the FAO food balance file for Africa (made locally / imported). Change it only if FAO moves the file.'],
  ['TARGET_REGION', 'South Asia', 'The region whose median is the TARGET on Gap_To_Target, Country_Profile, Compare and Trends. Choose from the list: South Asia, East and South-East Asia, Latin America and Caribbean, European Union, North America (USA, Canada), Lower-middle-income countries outside Africa, World (all countries).'],
  ['NEED_PAY_LINE', 55, 'Score that counts as "high" when choosing the suggested business model (Need and Pay scores).'],
  ['AUTO_UPDATE', 'OFF', 'ON = download fresh data automatically on the 1st of every month. Change it with the menu, not here.']
];
// =====================================================================================
// HELPERS
// =====================================================================================

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sh_(name) { return ss_().getSheetByName(name); }
function props_() { return PropertiesService.getDocumentProperties(); }
function nowText_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'GMT', 'yyyy-MM-dd HH:mm'); }
function thisYear_() { return new Date().getFullYear(); }

function indById_(id) {
  if (!indById_.map) { indById_.map = {}; INDICATORS.forEach(function (i) { indById_.map[i.id] = i; }); }
  return indById_.map[id];
}
function bizById_(id) { for (var i = 0; i < BUSINESSES.length; i++) if (BUSINESSES[i].id === id) return BUSINESSES[i]; return null; }
function bizByName_(name) { for (var i = 0; i < BUSINESSES.length; i++) if (BUSINESSES[i].name === name) return BUSINESSES[i]; return null; }
function pillarById_(id) { for (var i = 0; i < PILLARS.length; i++) if (PILLARS[i].id === id) return PILLARS[i]; return null; }
function scoredIndicators_() { return INDICATORS.filter(function (i) { return i.dir !== 0; }); }

/** Countries as objects. Reads the Country_Reference tab if it exists (so user edits count). */
function countries_() {
  var base = COUNTRIES.map(function (c) {
    return { iso: c[0], name: c[1], ct: c[2], region: c[3], landlocked: c[4], blocs: c[5], currency: c[6],
      ipa: c[7], regulator: c[8], sHdi: c[9], sPop: c[10] };
  });
  var sh = sh_(T.REF);
  if (!sh || sh.getLastRow() < L.CONTENT + 1) return base;
  var vals = sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 9).getValues();
  var byIso = {};
  vals.forEach(function (r) { if (r[0]) byIso[String(r[0]).trim()] = r; });
  base.forEach(function (c) {
    var r = byIso[c.iso];
    if (!r) return;
    if (r[1]) c.name = String(r[1]);
    if (r[2]) c.region = String(r[2]);
    var ll = String(r[3]).toLowerCase();
    if (ll === 'yes' || ll === '1') c.landlocked = 1; else if (ll === 'no' || ll === '0') c.landlocked = 0;
    if (r[4]) c.blocs = String(r[4]);
    if (r[5]) c.currency = String(r[5]);
    if (r[6]) c.ipa = String(r[6]);
    if (r[7]) c.regulator = String(r[7]);
  });
  return base;
}
function countryByName_(list, name) { for (var i = 0; i < list.length; i++) if (list[i].name === name) return list[i]; return null; }
function countryByIso_(list, iso) { for (var i = 0; i < list.length; i++) if (list[i].iso === iso) return list[i]; return null; }

// ---------- Settings ----------
function readSettings_() {
  var out = {}, problems = [];
  SETTINGS_DEFAULTS.forEach(function (s) { out[s[0]] = s[1]; });
  var sh = sh_(T.SETTINGS);
  if (sh && sh.getLastRow() > L.CONTENT) {
    var vals = sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 2).getValues();
    vals.forEach(function (r) {
      var k = String(r[0]).trim();
      if (!(k in out)) return;
      var def = out[k];
      if (typeof def === 'number') {
        var n = Number(r[1]);
        if (r[1] === '' || isNaN(n) || (n < 0 && k !== 'CONFLICT_LINE')) problems.push('Setting ' + k + ' is not a valid number ("' + r[1] + '"); the default ' + def + ' is used.');
        else out[k] = n;
      } else out[k] = String(r[1]).trim();
    });
  }
  out.START_YEAR = Math.max(1990, Math.min(thisYear_() - 5, Math.round(out.START_YEAR)));
  out.COMTRADE_YEARS = Math.max(1, Math.min(8, Math.round(out.COMTRADE_YEARS)));
  if (!benchByName_(out.TARGET_REGION)) {
    problems.push('Setting TARGET_REGION "' + out.TARGET_REGION + '" is not one of the regions in the list; South Asia is used.');
    out.TARGET_REGION = BENCH_REGIONS[0].name;
  }
  out._problems = problems;
  return out;
}
function writeSetting_(key, value) {
  var sh = sh_(T.SETTINGS);
  if (!sh) return;
  var last = sh.getLastRow();
  if (last <= L.CONTENT) return;
  var keys = sh.getRange(L.CONTENT + 1, 1, last - L.CONTENT, 1).getValues();
  for (var i = 0; i < keys.length; i++) if (keys[i][0] === key) { sh.getRange(L.CONTENT + 1 + i, 2).setValue(value); return; }
}

// ---------- Log ----------
function log_(job, msg) {
  var sh = sh_(T.LOG);
  if (!sh) return;
  sh.insertRowsAfter(L.CONTENT, 1);
  sh.getRange(L.CONTENT + 1, 1, 1, 3).setValues([[nowText_(), job, String(msg).slice(0, 1000)]]);
  var max = 400;
  if (sh.getLastRow() > L.CONTENT + max) sh.deleteRows(L.CONTENT + max + 1, sh.getLastRow() - L.CONTENT - max);
}
function toast_(msg, title, secs) { try { ss_().toast(msg, title || APP.menu, secs || 6); } catch (e) { /* no UI */ } }
function alert_(msg) {
  try { SpreadsheetApp.getUi().alert(APP.name, msg, SpreadsheetApp.getUi().ButtonSet.OK); }
  catch (e) { toast_(msg); }
}
function confirm_(msg) {
  try {
    var ui = SpreadsheetApp.getUi();
    return ui.alert(APP.name, msg, ui.ButtonSet.YES_NO) === ui.Button.YES;
  } catch (e) { return true; }
}

// ---------- Numbers ----------
function isNum_(v) { return typeof v === 'number' && isFinite(v); }
function toNum_(v) {
  if (isNum_(v)) return v;
  if (v === '' || v === null || v === undefined) return null;
  var n = Number(String(v).replace(/,/g, ''));
  return isFinite(n) ? n : null;
}
function round_(v, d) { if (!isNum_(v)) return v; var f = Math.pow(10, d); return Math.round(v * f) / f; }
function median_(arr) {
  var a = arr.filter(isNum_).slice().sort(function (x, y) { return x - y; });
  if (!a.length) return null;
  var m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
/** p-th percentile (0-100) with straight-line interpolation, like PERCENTILE.INC in Sheets. */
function percentile_(arr, p) {
  var a = arr.filter(isNum_).slice().sort(function (x, y) { return x - y; });
  if (!a.length) return null;
  var pos = (a.length - 1) * p / 100, lo = Math.floor(pos), hi = Math.ceil(pos);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}
// ---------- Target regions ----------
function benchByName_(name) {
  for (var i = 0; i < BENCH_REGIONS.length; i++) if (BENCH_REGIONS[i].name === name || BENCH_REGIONS[i].id === name) return BENCH_REGIONS[i];
  return null;
}
/** True for a real country code (not a group such as WLD, SSF or OWID_AFR). */
function isCountryCode_(code) { return /^[A-Z]{3}$/.test(String(code)) && GROUP_CODES.indexOf(String(code)) < 0; }
/** Medians of the latest values per region. latest = {iso: {v: value, y: year}}. */
function regionMedians_(latest) {
  var out = { vals: {}, n: {}, years: [] };
  BENCH_REGIONS.forEach(function (reg) {
    var set = reg.isos === '*' ? null : reg.isos.split(' ');
    var list = [];
    Object.keys(latest).forEach(function (iso) {
      if (!isCountryCode_(iso)) return;
      if (set && set.indexOf(iso) < 0) return;
      list.push(latest[iso].v);
      if (out.years.indexOf(latest[iso].y) < 0) out.years.push(latest[iso].y);
    });
    out.vals[reg.id] = list.length ? median_(list) : null;
    out.n[reg.id] = list.length;
  });
  out.years.sort(function (a, b) { return a - b; });
  return out;
}
/** The playbook entry of an indicator (how its gap is closed), or null when it has no target. */
function playbook_(id) { return GAP_PLAYBOOK[id] || null; }

function mean_(arr) { var a = arr.filter(isNum_); if (!a.length) return null; return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }

var NUMBER_FORMATS = { text: '@', int: '#,##0', dec1: '#,##0.0', dec2: '#,##0.00', dec3: '0.000', pct: '0.0"%"', usd: '$#,##0', usd2: '$#,##0.00', score: '0' };

/** Human-readable value with unit, used in sentences. */
function fmtVal_(v, ind) {
  if (!isNum_(v)) return 'no data';
  var f = ind ? ind.fmt : 'dec1';
  var s;
  if (f === 'int' || f === 'usd') {
    var a = Math.abs(v);
    if (a >= 1e9) s = round_(v / 1e9, 1) + ' billion';
    else if (a >= 1e6) s = round_(v / 1e6, 1) + ' million';
    else s = Math.round(v).toLocaleString('en-US');
    if (f === 'usd') s = '$' + s;
  } else if (f === 'usd2') s = '$' + round_(v, 2).toFixed(2);
  else if (f === 'dec3') s = round_(v, 3).toFixed(3);
  else if (f === 'dec2') s = round_(v, 2).toFixed(2);
  else s = round_(v, 1).toFixed(1);
  return s;
}
function fmtWithUnit_(v, ind) {
  if (!isNum_(v)) return 'no data';
  var u = ind.unit;
  if (ind.fmt === 'usd' || ind.fmt === 'usd2') return fmtVal_(v, ind) + (u.indexOf('per person') >= 0 ? ' per person' : '');
  if (u.indexOf('%') === 0) return fmtVal_(v, ind) + '%' + u.slice(1);
  return fmtVal_(v, ind) + ' ' + u;
}
function scoreBand_(s) { if (!isNum_(s)) return 'grey'; return s >= 67 ? 'green' : (s >= 34 ? 'amber' : 'red'); }
function scoreWord_(s) { if (!isNum_(s)) return 'no data'; return s >= 67 ? 'strong' : (s >= 34 ? 'medium' : 'weak'); }

// ---------- Seeded random numbers for SAMPLE data ----------
function seed_(str) {
  var h = 2166136261;
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng_(str) {
  var a = seed_(str);
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function colLetter_(c) { var s = ''; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; }
function a1_(r, c) { return colLetter_(c) + r; }

/** Make sure a sheet has at least rows x cols. With trim = true, extra empty columns are removed
 *  (empty cells count toward Google's 10 million cell limit). Never trims columns that hold data. */
function ensureSize_(sh, rows, cols, trim) {
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
  var keep = Math.max(cols + 2, sh.getLastColumn());
  if (trim && sh.getMaxColumns() > keep) sh.deleteColumns(keep + 1, sh.getMaxColumns() - keep);
}

// =====================================================================================
// CANVAS: collects everything a page shows, then writes it in a few fast calls
// =====================================================================================
function Canvas_(sheet, startRow, width) {
  this.sh = sheet; this.start = startRow; this.row = startRow; this.width = width || L.WIDTH;
  this.rows = []; this.styles = {}; this.merges = []; this.formats = {}; this.heights = [];
}
Canvas_.prototype.line = function (values, style) {
  var arr = [];
  for (var i = 0; i < this.width; i++) {
    var v = values && i < values.length ? values[i] : '';
    if (v === null || v === undefined || (typeof v === 'number' && !isFinite(v))) v = '';
    arr.push(v);
  }
  var r = this.row++;
  this.rows.push(arr);
  if (style) this.style(style, r, 1, 1, this.width);
  return r;
};
/** One line of text across the whole page width (merged, wrapped). */
Canvas_.prototype.text = function (text, style, chars) {
  var r = this.line([text], style);
  this.merges.push([r, 1, 1, this.width]);
  this.style('wrap', r, 1, 1, 1);
  var perLine = chars || 150;
  var lines = Math.max(1, Math.ceil(String(text).length / perLine) + (String(text).split('\n').length - 1));
  if (lines > 1) this.heights.push([r, Math.min(400, 21 * lines)]);
  return r;
};
Canvas_.prototype.blank = function () { return this.line([]); };
Canvas_.prototype.style = function (kind, r, c, nr, nc) {
  (this.styles[kind] = this.styles[kind] || []).push(a1_(r, c) + ':' + a1_(r + (nr || 1) - 1, c + (nc || 1) - 1));
};
Canvas_.prototype.fmt = function (fmt, r, c, nr, nc) {
  var f = NUMBER_FORMATS[fmt] || fmt;
  (this.formats[f] = this.formats[f] || []).push(a1_(r, c) + ':' + a1_(r + (nr || 1) - 1, c + (nc || 1) - 1));
};
Canvas_.prototype.merge = function (r, c, nr, nc) { this.merges.push([r, c, nr, nc]); };
Canvas_.prototype.height = function (r, h) { this.heights.push([r, h]); };
/** Clears the old page area, then writes values, merges, styles and number formats. */
Canvas_.prototype.flush = function (clearToCol) {
  var sh = this.sh;
  var maxR = sh.getMaxRows();
  var need = this.row + 5;
  if (maxR < need) { sh.insertRowsAfter(maxR, need - maxR); maxR = need; }
  var cw = clearToCol || this.width;
  var area = sh.getRange(this.start, 1, maxR - this.start + 1, cw);
  area.breakApart();
  area.clear();
  sh.setRowHeights(this.start, maxR - this.start + 1, 21);
  var self = this;
  // number formats first, so text such as years ("2000") stays text where the format is '@'
  Object.keys(this.formats).forEach(function (f) { sh.getRangeList(self.formats[f]).setNumberFormat(f); });
  if (this.rows.length) sh.getRange(this.start, 1, this.rows.length, this.width).setValues(this.rows);
  mergeBatched_(sh, this.merges);
  applyStyles_(sh, this.styles);
  heightsBatched_(sh, this.heights);
};

/** Merges cells with as few calls as possible: one-row merges with the same columns on consecutive rows
 *  become a single mergeAcross() call. (Each Google call costs about 50-100 ms; a page can have hundreds.) */
function mergeBatched_(sh, merges) {
  var single = {}, multi = [];
  merges.forEach(function (m) {
    if (m[2] === 1) (single[m[1] + ',' + m[3]] = single[m[1] + ',' + m[3]] || []).push(m[0]);
    else multi.push(m);
  });
  Object.keys(single).forEach(function (k) {
    var c = Number(k.split(',')[0]), nc = Number(k.split(',')[1]);
    if (nc < 2) return;
    var rows = single[k].sort(function (a, b) { return a - b; }).filter(function (r, i, a) { return i === 0 || r !== a[i - 1]; });
    runs_(rows).forEach(function (run) {
      var rg = sh.getRange(run[0], c, run[1], nc);
      if (run[1] > 1) rg.mergeAcross(); else rg.merge();
    });
  });
  multi.forEach(function (m) { sh.getRange(m[0], m[1], m[2], m[3]).merge(); });
}

/** Sets row heights with one call per run of consecutive rows that share a height. */
function heightsBatched_(sh, heights) {
  var byRow = {};
  heights.forEach(function (h) { byRow[h[0]] = h[1]; });
  var rows = Object.keys(byRow).map(Number).sort(function (a, b) { return a - b; });
  var i = 0;
  while (i < rows.length) {
    var j = i;
    while (j + 1 < rows.length && rows[j + 1] === rows[j] + 1 && byRow[rows[j + 1]] === byRow[rows[i]]) j++;
    if (j > i) sh.setRowHeights(rows[i], j - i + 1, byRow[rows[i]]); else sh.setRowHeight(rows[i], byRow[rows[i]]);
    i = j + 1;
  }
}

/** [[firstRow, count], ...] for runs of consecutive numbers in a sorted list. */
function runs_(rows) {
  var out = [];
  rows.forEach(function (r) {
    var last = out[out.length - 1];
    if (last && last[0] + last[1] === r) last[1]++; else out.push([r, 1]);
  });
  return out;
}

/** Style names used on every page. */
function applyStyles_(sh, styles) {
  Object.keys(styles).forEach(function (kind) {
    var rl = sh.getRangeList(styles[kind]);
    switch (kind) {
      case 'h1': rl.setFontSize(18).setFontWeight('bold').setFontColor(COLORS.title); break;
      case 'h2': rl.setFontSize(13).setFontWeight('bold').setFontColor(COLORS.title).setBackground(COLORS.sub); break;
      case 'head': rl.setFontWeight('bold').setFontColor(COLORS.headText).setBackground(COLORS.head).setWrap(true).setVerticalAlignment('middle'); break;
      case 'box': rl.setBackground(COLORS.box).setFontColor(COLORS.boxText).setWrap(true).setVerticalAlignment('top'); break;
      case 'note': rl.setFontStyle('italic').setFontColor('#666666'); break;
      case 'bold': rl.setFontWeight('bold'); break;
      case 'wrap': rl.setWrap(true).setVerticalAlignment('top'); break;
      case 'green': rl.setBackground(COLORS.green); break;
      case 'amber': rl.setBackground(COLORS.amber); break;
      case 'red': rl.setBackground(COLORS.red); break;
      case 'grey': rl.setBackground(COLORS.grey); break;
      case 'input': rl.setBackground(COLORS.input).setFontWeight('bold'); break;
      case 'center': rl.setHorizontalAlignment('center'); break;
      case 'redtext': rl.setFontColor(COLORS.warn).setFontWeight('bold'); break;
      case 'greentext': rl.setFontColor(COLORS.now).setFontWeight('bold'); break;
      case 'hidden': rl.setFontColor('#ffffff'); break;
      case 'big': rl.setFontSize(12).setFontWeight('bold'); break;
    }
  });
}
// =====================================================================================
// MENU, PICKERS (onEdit) AND BACKGROUND JOBS
// =====================================================================================

function onOpen() {
  SpreadsheetApp.getUi().createMenu(APP.menu)
    .addItem('1. Build workbook (sample data, about 5 minutes)', 'menuBuild')
    .addItem('2. Download real data (World Bank, UNDP, FAO, UN Comtrade)', 'menuDownload')
    .addItem('3. Recalculate scores and pages (after changing weights)', 'menuRecalculate')
    .addSeparator()
    .addItem('Refresh the page I am looking at', 'menuRefreshPage')
    .addItem('Run full audit (Health_Check)', 'menuAudit')
    .addItem('Show progress of a running download', 'menuProgress')
    .addSeparator()
    .addItem('Reset weights to the defaults', 'menuResetWeights')
    .addItem('Turn monthly automatic update ON / OFF', 'menuToggleAuto')
    .addItem('Update workbook to this code version (keeps your data)', 'menuUpdate')
    .addItem('Stop all background jobs', 'menuStop')
    .addItem('About', 'menuAbout')
    .addToUi();
}

// ---------- Menu actions ----------
function menuBuild() {
  if (sh_(T.DATA) && !confirm_('The workbook already exists. Building again replaces all data with SAMPLE data and resets weights. ' +
      'To keep your data use "Update workbook" instead.\n\nBuild again from scratch?')) return;
  startJob_('build', buildSteps_(true).concat([{ fn: 'stepSampleData' }], recalcSteps_(), [{ fn: 'stepAudit' }]),
    'Building the workbook with SAMPLE data. This takes about 3-6 minutes, in steps. Wait for the message "Done".');
}

function menuDownload() {
  if (!sh_(T.DATA)) { alert_('Please run "1. Build workbook" first.'); return; }
  if (!confirm_('Download real data now? It takes about 10-20 minutes and runs in the background in steps.\n\n' +
      'You can keep working. A message says "Done" at the end, and Health_Check lists anything that failed.')) return;
  startJob_('download', downloadSteps_(), 'Downloading real data in the background. Use the menu "Show progress" to follow it.');
}

function menuRecalculate() {
  if (!sh_(T.DATA)) { alert_('Please run "1. Build workbook" first.'); return; }
  startJob_('recalculate', recalcSteps_(), 'Recalculating scores and redrawing all pages, in steps (1-3 minutes). Wait for the message "Done".');
}

/** The build in small steps: each must finish well inside one Google run (6 minutes). */
function buildSteps_(fresh) {
  var frames = [];
  for (var i = 0; i < TAB_ORDER.length; i += 6) frames.push({ fn: 'stepBuildFrames', arg: { tabs: TAB_ORDER.slice(i, i + 6) } });
  return [{ fn: 'stepBuildTabs', arg: { fresh: fresh } }].concat(frames, [{ fn: 'stepBuildSetup', arg: { fresh: fresh } },
    { fn: 'stepBuildWeights', arg: { fresh: fresh } }, { fn: 'stepBuildPickers', arg: { fresh: fresh } }, { fn: 'stepBuildTexts' }]);
}
/** Scores, then every page drawn in its own step. */
function recalcSteps_() {
  return [{ fn: 'stepCompute' }].concat(RENDER_PAGES.map(function (p) { return { fn: 'stepRender', arg: { page: p } }; }), [{ fn: 'stepWeightsApplied' }]);
}

function menuRefreshPage() {
  var name = ss_().getActiveSheet().getName();
  if (!renderPage_(name)) toast_('This tab has no picker to refresh. Open Country_Profile, Business_Ranking, Opportunity_Map, Compare or Trends.');
  else toast_('Page redrawn.');
}

function menuAudit() { runAudit_(); ss_().setActiveSheet(sh_(T.HEALTH)); toast_('Audit finished. See Health_Check.'); }

function menuProgress() {
  var job = getJob_();
  if (!job) { alert_('No background job is running.\n\nLast finished job: ' + (props_().getProperty('LAST_JOB') || 'none')); return; }
  var step = job.steps[job.pos];
  alert_('Job: ' + job.name + '\nStep ' + (job.pos + 1) + ' of ' + job.steps.length + ': ' + (step ? describeStep_(step) : 'finishing') +
    '\nStarted: ' + new Date(job.started).toLocaleString() + '\nProblems so far: ' + (job.errorCount || job.errors.length) +
    '\n\nIf nothing changes for 10 minutes, use "Stop all background jobs" and start again.');
}

function menuResetWeights() {
  if (!confirm_('Put all weights back to the defaults? Your own weights will be lost.')) return;
  writeWeightsTab_(true);
  startJob_('reset weights', recalcSteps_(), 'Weights reset. Recalculating scores and pages in steps (1-3 minutes).');
}

function menuToggleAuto() {
  var on = readSettings_().AUTO_UPDATE === 'ON';
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'autoUpdate') ScriptApp.deleteTrigger(t); });
  if (!on) {
    ScriptApp.newTrigger('autoUpdate').timeBased().onMonthDay(1).atHour(3).create();
    writeSetting_('AUTO_UPDATE', 'ON');
    alert_('Monthly automatic update is ON. On the 1st of each month at about 3 am the real data is downloaded again.');
  } else {
    writeSetting_('AUTO_UPDATE', 'OFF');
    alert_('Monthly automatic update is OFF.');
  }
}
function autoUpdate() { if (!getJob_()) startJob_('download', downloadSteps_(), null); }

function menuUpdate() {
  if (!sh_(T.DATA)) { alert_('There is nothing to update yet. Please run "1. Build workbook".'); return; }
  startJob_('update', buildSteps_(false).concat(recalcSteps_(), [{ fn: 'stepAudit' }]),
    'Updating the workbook to version ' + APP.version + ' in steps (3-6 minutes). Your data, weights and country notes are kept.');
}

function menuStop() {
  clearJobTriggers_();
  props_().deleteProperty('JOB');
  toast_('All background jobs stopped. Data loaded so far is kept.');
}

function menuAbout() {
  alert_(APP.name + '\nVersion ' + APP.version + '\n\nScores ' + BUSINESSES.length + ' basic-needs businesses in 54 African countries on Need, Gap, Market and ability to pay, ' +
    'Stability and Ease of operating, using World Bank, UNDP, FAO and UN Comtrade data.\n\nStart with the Start_Here tab.');
}

// ---------- Pickers: redraw a page when its dropdown changes ----------
/** Simple trigger: Google allows it only 30 seconds. When the installable edit trigger exists (made by Build or
 *  Update, allowed 6 minutes) this one steps aside so the page is not drawn twice. */
function onEdit(e) {
  if (installedEditTrigger_()) return;
  handleEdit_(e);
}
function onEditInstalled(e) { handleEdit_(e); }
function installedEditTrigger_() {
  try { return props_().getProperty('EDIT_TRIGGER') === ss_().getId(); } catch (err) { return false; }
}
/** Makes the installable edit trigger (needs the permission the user gave when running the menu). */
function ensureEditTrigger_() {
  try {
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'onEditInstalled'; });
    if (!has) ScriptApp.newTrigger('onEditInstalled').forSpreadsheet(ss_()).onEdit().create();
    props_().setProperty('EDIT_TRIGGER', ss_().getId());
  } catch (err) {
    props_().deleteProperty('EDIT_TRIGGER'); // the simple trigger keeps working
  }
}

function handleEdit_(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet(), name = sh.getName(), row = e.range.getRow();
    if (name === T.WEIGHTS) { if (row > L.CONTENT) { setWeightsStale_(true); toast_('Weight saved. When you have finished, use menu > 3. Recalculate scores and pages.'); } return; }
    if (row !== L.PICK) return;
    renderPage_(name);
  } catch (err) {
    toast_('Could not redraw the page: ' + err.message + '. Use menu > Refresh the page I am looking at.');
  }
}

function setWeightsStale_(stale) {
  var sh = sh_(T.WEIGHTS);
  if (!sh) return;
  var c = sh.getRange(L.NOW, 1);
  if (stale) c.setValue('NOT YET APPLIED: you changed weights. Use menu > 3. Recalculate scores and pages.').setFontColor(COLORS.warn).setFontWeight('bold');
  else c.setValue('Weights in use since ' + nowText_() + '. Change any white number, then use menu > 3. Recalculate.').setFontColor(COLORS.now).setFontWeight('bold');
}

// ---------- Background job runner ----------
// A job is a list of small steps. Each run starts a step only if it expects to finish it within JOB_BUDGET_MS
// (about 3 minutes, half of Google's 6, because a real sheet can be slower than expected), using the slowest time that kind of step has taken so far. Then it saves
// its place and asks Google to continue a minute later. A safety-net trigger restarts it if Google kills a run.
var JOB_BUDGET_MS = 200000;
// first guess of a step's duration (ms) before it has been timed in this workbook
var STEP_GUESS_MS = { stepFao: 60000, stepSuppliers: 45000, stepWorldBank: 40000, stepBuildTabs: 60000, stepBuildFrames: 40000, stepBuildWeights: 40000,
  stepBuildPickers: 40000, stepBuildTexts: 40000, stepBuildSetup: 40000, stepRender: 40000, stepCompute: 60000, stepSampleData: 40000, stepAudit: 50000 };
function stepGuess_(job, fn) { return Math.max((job.est || {})[fn] || 0, STEP_GUESS_MS[fn] || 20000); }
var AUDIT_INSIDE_JOB = false;

function getJob_() { var j = props_().getProperty('JOB'); return j ? JSON.parse(j) : null; }
function saveJob_(job) { props_().setProperty('JOB', JSON.stringify(job)); }

function startJob_(name, steps, message) {
  var existing = getJob_();
  if (existing && Date.now() - existing.beat < 8 * 60000) {
    alert_('Another job ("' + existing.name + '") is still running. Wait for it to finish or use "Stop all background jobs".');
    return;
  }
  clearJobTriggers_();
  saveJob_({ name: name, steps: steps, pos: 0, started: Date.now(), beat: Date.now(), errors: [], runs: 0 });
  try { ScriptApp.newTrigger('jobSafetyNet').timeBased().everyMinutes(10).create(); } catch (e) { /* not fatal */ }
  if (message) toast_(message, APP.menu, 15);
  if (sh_(T.LOG)) log_(name, 'Started (' + steps.length + ' steps).');
  runJob_();
}

function jobContinue() { runJob_(); }
function jobSafetyNet() {
  var job = getJob_();
  if (!job) { clearJobTriggers_(); return; }
  if (Date.now() - job.beat > 7 * 60000) runJob_();
}

function runJob_() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(10000)) return;
  try {
    var t0 = Date.now();
    var job = getJob_();
    if (!job) return;
    job.runs++;
    var doneThisRun = 0;
    while (job.pos < job.steps.length) {
      var step0 = job.steps[job.pos];
      if (doneThisRun > 0 && Date.now() - t0 + stepGuess_(job, step0.fn) > JOB_BUDGET_MS) {
        job.beat = Date.now(); saveJob_(job);
        scheduleContinue_();
        toast_('Still working: step ' + (job.pos + 1) + ' of ' + job.steps.length + '. It continues by itself in a minute.');
        return;
      }
      var step = job.steps[job.pos], ts = Date.now();
      try {
        var fn = STEP_FUNCTIONS[step.fn];
        if (!fn) throw new Error('Unknown step ' + step.fn);
        fn(step.arg, job);
      } catch (err) {
        jobError_(job, describeStep_(step) + ': ' + err.message);
        if (sh_(T.LOG)) log_(job.name, 'Problem in ' + describeStep_(step) + ': ' + err.message);
        if (/^stepBuild/.test(step.fn)) { job.pos = job.steps.length; break; }
      }
      job.est = job.est || {};
      job.est[step.fn] = Math.max(job.est[step.fn] || 0, Date.now() - ts);
      job.pos++;
      doneThisRun++;
      job.beat = Date.now();
      saveJob_(job);
      if (job.abort) break;
    }
    finishJob_(job);
  } finally {
    lock.releaseLock();
  }
}

function finishJob_(job) {
  props_().deleteProperty('JOB');
  clearJobTriggers_();
  var nerr = job.errorCount || job.errors.length;
  var msg = 'Done: ' + job.name + ' finished' + (nerr ? ' with ' + nerr + ' problem(s). See Health_Check and Log.' : ' without problems.');
  props_().setProperty('LAST_JOB', job.name + ' finished ' + nowText_() + (nerr ? ' (' + nerr + ' problems)' : ''));
  props_().setProperty('LAST_JOB_ERRORS', JSON.stringify(job.errors.slice(0, 25)));
  if (sh_(T.LOG)) log_(job.name, msg);
  toast_(msg, APP.menu, 20);
  if (job.name === 'build') { try { ss_().setActiveSheet(sh_(T.START)); } catch (e) { /* ignore */ } }
}

function scheduleContinue_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'jobContinue') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('jobContinue').timeBased().after(60000).create();
}
function clearJobTriggers_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var h = t.getHandlerFunction();
    if (h === 'jobContinue' || h === 'jobSafetyNet') ScriptApp.deleteTrigger(t);
  });
}

function describeStep_(step) {
  var a = step.arg || {};
  switch (step.fn) {
    case 'stepBuildTabs': return 'building tabs';
    case 'stepBuildFrames': return 'page headers: ' + (a.tabs || []).join(', ');
    case 'stepBuildSetup': return 'settings, country list and data layout';
    case 'stepBuildWeights': return 'weights tab';
    case 'stepBuildPickers': return 'dropdowns and charts';
    case 'stepBuildTexts': return 'guide and checklist';
    case 'stepRender': return 'drawing ' + a.page;
    case 'stepWeightsApplied': return 'finishing';
    case 'stepSampleData': return 'creating SAMPLE data';
    case 'stepCompute': return 'calculating scores';
    case 'stepRenderAll': return 'drawing pages';
    case 'stepAudit': return 'running the audit';
    case 'stepPrepareDownload': return 'checking year columns';
    case 'stepWorldBank': return 'World Bank: ' + (a.ids || []).join(', ');
    case 'stepOwid': return 'Our World in Data: ' + a.slug;
    case 'stepFao': return 'FAO food balance sheets (made locally / imported)';
    case 'stepSuppliers': return 'UN Comtrade supplier countries: ' + (a.isos || []).join(', ');
    case 'stepComtradeReset': return 'UN Comtrade: preparing';
    case 'stepComtrade': return 'UN Comtrade imports ' + a.year + ' (group ' + (a.group + 1) + ')';
    case 'stepFinishDownload': return 'checking downloaded data';
    default: return step.fn;
  }
}

var STEP_FUNCTIONS = {
  stepBuildTabs: function (arg) { buildTabs_(arg && arg.fresh); },
  stepBuildFrames: function (arg) { buildFrames_(arg.tabs); },
  stepBuildSetup: function (arg) { buildSetup_(arg && arg.fresh); },
  stepBuildWeights: function (arg) { writeWeightsTab_(arg && arg.fresh); },
  stepBuildPickers: function (arg) { buildPickersAndCharts_(arg && arg.fresh); },
  stepBuildTexts: function () { buildTexts_(); },
  stepRender: function (arg) { renderOne_(arg.page); },
  stepWeightsApplied: function () { setWeightsStale_(false); },
  stepSampleData: function () { writeSampleData_(); },
  stepCompute: function () { computeAll_(); },
  stepRenderAll: function () { renderAll_(); },
  stepAudit: function () { AUDIT_INSIDE_JOB = true; try { runAudit_(); } finally { AUDIT_INSIDE_JOB = false; } },
  stepPrepareDownload: function () { prepareDownload_(); },
  stepWorldBank: function (arg, job) { downloadWorldBank_(arg.ids, job); },
  stepOwid: function (arg, job) { downloadOwid_(arg.slug, job); },
  stepFao: function (arg, job) { downloadFao_(job); },
  stepSuppliers: function (arg, job) { downloadSuppliers_(arg, job); },
  stepComtradeReset: function () { resetComtrade_(); },
  stepComtrade: function (arg, job) { downloadComtrade_(arg, job); },
  stepFinishDownload: function (arg, job) { finishDownload_(job); }
};
// =====================================================================================
// DATA TAB: one block of 54 rows per indicator, one column per year
// =====================================================================================
var DATA_FIXED_COLS = 7; // ISO3, Country, Indicator ID, Indicator, Source, Latest value, Latest year

function dataYears_() { var s = readSettings_(); var out = []; for (var y = s.START_YEAR; y <= thisYear_(); y++) out.push(y); return out; }

/** Makes sure the Data tab has the header, every year column and one block per indicator. Never deletes data.
 *  Returns the years and indicator blocks it had to add. */
function ensureDataLayout_() {
  var sh = sh_(T.DATA);
  var head = L.CONTENT;
  var years = dataYears_();
  var lastCol = Math.max(sh.getLastColumn(), DATA_FIXED_COLS);
  var header = sh.getLastRow() >= head ? sh.getRange(head, 1, 1, lastCol).getValues()[0] : [];
  if (header[0] !== 'ISO3') {
    header = ['ISO3', 'Country', 'Indicator ID', 'Indicator', 'Source', 'Latest value', 'Latest year'];
  }
  var have = {};
  header.slice(DATA_FIXED_COLS).forEach(function (y) { if (y !== '') have[Number(y)] = true; });
  header = header.slice(0, DATA_FIXED_COLS).concat(header.slice(DATA_FIXED_COLS).filter(function (y) { return y !== ''; }));
  var newYears = [];
  years.forEach(function (y) { if (!have[y]) { header.push(y); newYears.push(y); } });
  ensureSize_(sh, Math.max(sh.getMaxRows(), head + 1), header.length, true);
  sh.getRange(head, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground(COLORS.head).setFontColor(COLORS.headText);
  sh.setFrozenRows(head);

  // Blocks
  var n = sh.getLastRow() - head;
  var ids = n > 0 ? sh.getRange(head + 1, 3, n, 1).getValues().map(function (r) { return r[0]; }) : [];
  var present = {};
  ids.forEach(function (id) { present[id] = true; });
  var add = [];
  INDICATORS.forEach(function (ind) {
    if (present[ind.id]) return;
    COUNTRIES.forEach(function (c) {
      var row = [c[0], c[1], ind.id, ind.name, ind.src];
      while (row.length < header.length) row.push('');
      add.push(row);
    });
  });
  if (add.length) {
    var start = head + 1 + n;
    if (sh.getMaxRows() < start + add.length) sh.insertRowsAfter(sh.getMaxRows(), start + add.length - sh.getMaxRows());
    sh.getRange(start, 1, add.length, header.length).setValues(add);
  }
  return { years: newYears, blocks: add.length / COUNTRIES.length };
}

/** First step of every download: adds a column for a new calendar year (and blocks for new indicators)
 *  so new data is never skipped, then redraws the charts so they include the new year. */
function prepareDownload_() {
  var had = sh_(T.DATA).getLastRow() > L.CONTENT;
  var added = ensureDataLayout_();
  ensureTargetsLayout_();
  if (added.years.length && had) {
    buildCharts_();
    log_('download', 'Added year column(s) ' + added.years.join(', ') + ' to the Data tab.');
  }
  if (added.blocks) log_('download', 'Added ' + added.blocks + ' new indicator block(s) to the Data tab.');
}

/** Reads the whole Data tab into memory. */
function readData_() {
  var sh = sh_(T.DATA), head = L.CONTENT;
  var lastCol = sh.getLastColumn(), n = sh.getLastRow() - head;
  var header = sh.getRange(head, 1, 1, lastCol).getValues()[0];
  var rows = n > 0 ? sh.getRange(head + 1, 1, n, lastCol).getValues() : [];
  var yearCol = {}, years = [];
  for (var c = DATA_FIXED_COLS; c < header.length; c++) if (header[c] !== '') { yearCol[Number(header[c])] = c; years.push(Number(header[c])); }
  years.sort(function (a, b) { return a - b; });
  var index = {};
  rows.forEach(function (r, i) { var id = r[2]; if (!index[id]) index[id] = {}; index[id][r[0]] = i; });
  return { sh: sh, header: header, rows: rows, yearCol: yearCol, years: years, index: index, width: lastCol };
}

/** Series for one indicator and one country: {year: number}. */
function series_(D, id, iso) {
  var out = {};
  var i = D.index[id] && D.index[id][iso];
  if (i === undefined) return out;
  var r = D.rows[i];
  D.years.forEach(function (y) { var v = toNum_(r[D.yearCol[y]]); if (v !== null) out[y] = v; });
  return out;
}

/** Writes whole series for one indicator: byIso[iso] = {year: value}. Missing values are left empty. */
function writeIndicator_(id, byIso) {
  var D = readData_();
  writeIndicatorInto_(D, id, byIso);
  flushIndicator_(D, id);
}
function writeIndicatorInto_(D, id, byIso) {
  var idx = D.index[id];
  if (!idx) throw new Error('Indicator ' + id + ' has no block on the Data tab. Run "Update workbook".');
  Object.keys(idx).forEach(function (iso) {
    var r = D.rows[idx[iso]];
    var s = byIso[iso] || {};
    D.years.forEach(function (y) { var v = s[y]; r[D.yearCol[y]] = isNum_(v) ? v : ''; });
  });
}
function flushIndicator_(D, id) {
  var idx = D.index[id];
  var rowsIdx = Object.keys(idx).map(function (k) { return idx[k]; }).sort(function (a, b) { return a - b; });
  var first = rowsIdx[0], last = rowsIdx[rowsIdx.length - 1];
  var block = D.rows.slice(first, last + 1);
  D.sh.getRange(L.CONTENT + 1 + first, 1, block.length, D.width).setValues(block);
}

// ---------- Indicator status (SAMPLE / REAL / FAILED) ----------
// One document property per indicator (ST_<id>): a single property may hold only about 9 KB.
function getStatus_() {
  var all = props_().getProperties(), out = {};
  Object.keys(all).forEach(function (k) { if (k.indexOf('ST_') === 0) { try { out[k.slice(3)] = JSON.parse(all[k]); } catch (e) { /* ignore */ } } });
  return out;
}
function setStatus_(map) {
  var p = props_(), all = p.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('ST_') === 0 && !(k.slice(3) in map)) p.deleteProperty(k); });
  Object.keys(map).forEach(function (id) { p.setProperty('ST_' + id, JSON.stringify(map[id])); });
}
function markStatus_(id, status, msg) {
  props_().setProperty('ST_' + id, JSON.stringify({ s: status, when: nowText_(), msg: String(msg || '').slice(0, 300) }));
}
/** Records a problem in the running job, keeping the saved job small. */
function jobError_(job, msg) {
  if (!job) return;
  job.errorCount = (job.errorCount || 0) + 1;
  if (job.errors.length < 25) job.errors.push(String(msg).slice(0, 160));
}
/** 'SAMPLE' if any indicator still has sample data, otherwise 'REAL'. */
function dataMode_() {
  var m = getStatus_(), sample = 0, real = 0;
  INDICATORS.forEach(function (i) {
    if (i.src === 'CALC' || i.src === 'REF') return;
    var st = m[i.id] ? m[i.id].s : 'SAMPLE';
    if (st === 'SAMPLE') sample++; else if (st === 'REAL') real++;
  });
  return sample > 0 ? 'SAMPLE' : 'REAL';
}

// =====================================================================================
// SAMPLE DATA: invented but realistic numbers so the whole workbook can be tried at once
// =====================================================================================
function writeSampleData_() {
  ensureDataLayout_();
  var D = readData_();
  var lastYear = thisYear_() - 2;
  var status = {};
  INDICATORS.forEach(function (ind) {
    if (ind.src === 'CALC' || ind.src === 'REF') return;
    var byIso = {};
    COUNTRIES.forEach(function (c) {
      var iso = c[0], hdi = c[9], pop = c[10] * 1e6;
      var h = Math.max(0, Math.min(1, (hdi - 0.38) / 0.42));
      var rnd = rng_(iso + '|' + ind.id);
      var sparse = ['BFED', 'LPI', 'SMDW', 'POV', 'LEND', 'ELOSS', 'WAST'].indexOf(ind.id) >= 0 ? 0.25 : 0.04;
      if (ind.id !== 'POP' && ind.id !== 'HDI' && rnd() < sparse) return; // no data for this country
      var s = {};
      for (var y = D.years[0]; y <= lastYear; y++) {
        var dy = y - lastYear, v;
        if (ind.id === 'POP') v = pop * Math.pow(1.025, dy);
        else if (ind.id === 'HDI') v = Math.max(0.25, hdi + 0.004 * dy + (rnd() - 0.5) * 0.004);
        else if (ind.id === 'FX') {
          var base = Math.pow(10, 0.5 + seed_(iso) % 300 / 100);
          var dep = (1 - h) * 0.12 * ((seed_(iso + 'fx') % 100) / 100);
          v = base * Math.pow(1 + dep, dy);
        } else if (ind.s) {
          var lo = ind.s[0], hi = ind.s[1], nz = ind.s[2], tr = ind.s[3];
          if (!s._base) {
            var latest = lo + (hi - lo) * h;
            var spread = Math.abs(hi - lo) || Math.abs(lo) || 1;
            s._base = latest + (rnd() * 2 - 1) * nz * spread;
            if (ind.src === 'CT' || ind.perPop) s._base = Math.max(0.01, lo + (hi - lo) * h) * (1 + (rnd() * 2 - 1) * Math.min(0.9, nz)) * pop;
          }
          v = s._base * (1 + tr * dy) + (ind.unit.indexOf('-2.5') >= 0 ? (rnd() - 0.5) * 0.15 : s._base * (rnd() - 0.5) * 0.03);
        } else continue;
        if (ind.unit.indexOf('%') === 0 && ind.id !== 'URBG' && ind.id !== 'GDPG') v = Math.max(0.1, Math.min(100, v));
        if (ind.fmt === 'int' || ind.fmt === 'usd') v = Math.max(0, v);
        s[y] = round_(v, ind.fmt === 'dec3' ? 3 : 2);
      }
      delete s._base;
      byIso[iso] = s;
    });
    writeIndicatorInto_(D, ind.id, byIso);
    status[ind.id] = { s: 'SAMPLE', when: nowText_(), msg: 'Invented practice numbers' };
  });
  D.sh.getRange(L.CONTENT + 1, 1, D.rows.length, D.width).setValues(D.rows);
  writeSampleTargets_(D);
  setStatus_(status);
  writeSetting_('LAST_DOWNLOAD', '');
  props_().deleteProperty('LAST_DOWNLOAD_TEXT');
  log_('build', 'SAMPLE data created for ' + Object.keys(status).length + ' indicators.');
}

// =====================================================================================
// TARGETS TAB: the median of other world regions for each indicator (latest value of each country)
// =====================================================================================
var TARGET_FIXED_COLS = 4;
function targetHeader_() {
  return ['Indicator ID', 'Indicator', 'Unit', 'Better for people when'].concat(BENCH_REGIONS.map(function (r) { return r.name; }))
    .concat(['Countries counted (same order)', 'Years used', 'Data', 'Note']);
}
function benchIndicators_() { return INDICATORS.filter(function (i) { return i.src === 'WB' || i.src === 'WGI' || i.src === 'OWID'; }); }
function betterWhen_(id) { var p = playbook_(id); return !p ? 'no target' : (p.good > 0 ? 'higher' : 'lower'); }
function emptyTarget_() { return { vals: {}, n: {}, years: '', data: '', note: '' }; }

function targetRow_(ind, t) {
  t = t || emptyTarget_();
  return [ind.id, ind.name, ind.unit, betterWhen_(ind.id)]
    .concat(BENCH_REGIONS.map(function (r) { return isNum_(t.vals[r.id]) ? round_(t.vals[r.id], 4) : ''; }))
    .concat([BENCH_REGIONS.map(function (r) { return isNum_(t.n[r.id]) ? t.n[r.id] : 0; }).join(' / '), String(t.years || ''), t.data || '', t.note || '']);
}

/** Reads the Targets tab: byId[id] = {vals: {region id: median}, n: {region id: countries}, years, data, note}. */
function readTargets_() {
  var out = { byId: {} };
  var sh = sh_(T.TARGETS);
  if (!sh || sh.getLastRow() <= L.CONTENT) return out;
  var vals = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, sh.getLastColumn()).getValues();
  var col = {};
  vals[0].forEach(function (h, i) { col[h] = i; });
  if (!('Indicator ID' in col)) return out;
  var nCol = col['Countries counted (same order)'];
  vals.slice(1).forEach(function (r) {
    if (!r[0]) return;
    var t = emptyTarget_();
    var ns = nCol === undefined ? [] : String(r[nCol]).split('/');
    BENCH_REGIONS.forEach(function (reg, k) {
      if (reg.name in col) t.vals[reg.id] = toNum_(r[col[reg.name]]);
      t.n[reg.id] = toNum_(String(ns[k] || '').trim()) || 0;
    });
    t.years = r[col['Years used']] || ''; t.data = r[col.Data] || ''; t.note = r[col.Note] || '';
    out.byId[r[0]] = t;
  });
  return out;
}

/** Writes the whole Targets tab, replacing the rows given in updates (byId) and keeping the others. */
function writeTargets_(updates) {
  var sh = sh_(T.TARGETS);
  if (!sh) return;
  var old = readTargets_().byId;
  Object.keys(updates || {}).forEach(function (id) { old[id] = updates[id]; });
  writeTable_(sh, targetHeader_(), benchIndicators_().map(function (ind) { return targetRow_(ind, old[ind.id]); }));
}
/** Header and one row per indicator; keeps the numbers already there (adds rows for new indicators). */
function ensureTargetsLayout_() {
  var sh = sh_(T.TARGETS);
  if (!sh) return;
  writeTargets_({});
  sh.setColumnWidth(2, 260); sh.setColumnWidth(TARGET_FIXED_COLS + BENCH_REGIONS.length + 4, 300);
}

/** Region medians from each country's newest value (not older than MAX_DATA_AGE). byIso = {iso: {year: value}}. */
function targetFromSeries_(byIso, minYear) {
  var latest = {};
  Object.keys(byIso).forEach(function (iso) {
    var s = byIso[iso], best = null;
    Object.keys(s).forEach(function (y) { y = Number(y); if (y >= minYear && isNum_(s[y]) && (best === null || y > best)) best = y; });
    if (best !== null) latest[iso] = { v: s[best], y: best };
  });
  var m = regionMedians_(latest);
  var t = emptyTarget_();
  t.vals = m.vals; t.n = m.n;
  t.years = m.years.length ? (m.years[0] === m.years[m.years.length - 1] ? String(m.years[0]) : m.years[0] + '-' + m.years[m.years.length - 1]) : '';
  t.data = m.n.WORLD > 0 ? 'REAL' : 'FAILED';
  t.note = m.n.WORLD > 0 ? '' : 'No values for countries outside Africa';
  return t;
}
/** When the region figures could not be downloaded: keep older real ones, otherwise leave the row empty. */
function targetFailed_(old, msg) {
  if (old && old.data === 'REAL') { old.note = 'Refresh failed, older figures kept: ' + String(msg).slice(0, 120); return old; }
  var t = emptyTarget_();
  t.data = 'FAILED'; t.note = String(msg).slice(0, 150);
  return t;
}

/** SAMPLE targets: invented from the spread of the (sample) African values, so the pages can be tried. */
var SAMPLE_TARGET_PCT = { SASIA: 60, EASIA: 80, LATAM: 80, EU27: 95, NAMER: 97, LMIC: 65, WORLD: 75 };
var SAMPLE_TARGET_N = { SASIA: 8, EASIA: 16, LATAM: 33, EU27: 27, NAMER: 2, LMIC: 23, WORLD: 190 };
function writeSampleTargets_(D) {
  var up = {};
  benchIndicators_().forEach(function (ind) {
    var vals = [];
    var idx = D.index[ind.id] || {};
    Object.keys(idx).forEach(function (iso) {
      var r = D.rows[idx[iso]];
      for (var k = D.years.length - 1; k >= 0; k--) { var v = toNum_(r[D.yearCol[D.years[k]]]); if (v !== null) { vals.push(v); break; } }
    });
    var t = emptyTarget_();
    var p = playbook_(ind.id);
    if (vals.length >= 5) {
      BENCH_REGIONS.forEach(function (reg) {
        var pct = SAMPLE_TARGET_PCT[reg.id];
        t.vals[reg.id] = round_(percentile_(vals, p && p.good < 0 ? 100 - pct : pct), 3);
        t.n[reg.id] = SAMPLE_TARGET_N[reg.id];
      });
    }
    t.years = String(thisYear_() - 2); t.data = 'SAMPLE'; t.note = 'Invented practice numbers';
    up[ind.id] = t;
  });
  writeTargets_(up);
}

// =====================================================================================
// REAL DATA DOWNLOAD
// =====================================================================================
function downloadSteps_() {
  var s = readSettings_();
  var steps = [{ fn: 'stepPrepareDownload' }];
  var wb = INDICATORS.filter(function (i) { return i.src === 'WB' || i.src === 'WGI'; }).map(function (i) { return i.id; });
  // 3 indicators per step: each asks for the African countries and for every country in the world (targets)
  for (var k = 0; k < wb.length; k += 3) steps.push({ fn: 'stepWorldBank', arg: { ids: wb.slice(k, k + 3) } });
  var slugs = {};
  INDICATORS.forEach(function (i) { if (i.src === 'OWID') slugs[i.code] = true; });
  Object.keys(slugs).forEach(function (sl) { steps.push({ fn: 'stepOwid', arg: { slug: sl } }); });
  steps.push({ fn: 'stepFao' });
  steps.push({ fn: 'stepComtradeReset' });
  // the free preview returns at most 500 rows per call: 36 product codes x 9 countries fits
  var groups = s.COMTRADE_KEY ? 1 : 6;
  for (var y = thisYear_() - 1; y >= thisYear_() - s.COMTRADE_YEARS; y--) {
    for (var g = 0; g < groups; g++) steps.push({ fn: 'stepComtrade', arg: { year: y, group: g, groups: groups } });
  }
  // supplier countries: one country at a time (the free service returns at most 500 rows per call)
  for (var k2 = 0; k2 < COUNTRIES.length; k2 += SUPPLIER_BATCH) steps.push({ fn: 'stepSuppliers', arg: { isos: COUNTRIES.slice(k2, k2 + SUPPLIER_BATCH).map(function (c) { return c[0]; }) } });
  steps.push({ fn: 'stepFinishDownload' });
  steps = steps.concat(recalcSteps_());
  steps.push({ fn: 'stepAudit' });
  return steps;
}

/** Fetch a file (zip) with retries. Returns a Blob. */
function fetchBlob_(url) {
  var lastErr = '';
  for (var attempt = 0; attempt < 3; attempt++) {
    try {
      var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) return resp.getBlob();
      lastErr = 'HTTP ' + resp.getResponseCode();
    } catch (e) { lastErr = e.message; }
    Utilities.sleep(1500 * (attempt + 1));
  }
  throw new Error('Download failed after 3 tries: ' + lastErr);
}

/** Fetch with retries. Returns the text, or throws after 3 tries. Strips the invisible BOM some APIs add. */
function fetchText_(url, headers) {
  var lastErr = '';
  for (var attempt = 0; attempt < 3; attempt++) {
    try {
      var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: headers || {} });
      var code = resp.getResponseCode();
      var text = resp.getContentText().replace(/^﻿/, '');
      if (code === 200 && text.trim().length) return text;
      lastErr = 'HTTP ' + code + ' ' + text.slice(0, 150);
      if (code === 401 || code === 403) throw new Error('Access refused (' + code + '). If you entered a Comtrade key, check it on the Settings tab.');
    } catch (e) {
      if (/Access refused/.test(e.message)) throw e;
      lastErr = e.message;
    }
    Utilities.sleep(1500 * (attempt + 1));
  }
  throw new Error('Download failed after 3 tries: ' + lastErr);
}

function wbUrl_(ind) {
  var isos = COUNTRIES.map(function (c) { return c[0]; }).join(';');
  var y = dataYears_();
  return 'https://api.worldbank.org/v2/country/' + isos + '/indicator/' + ind.code + '?format=json&per_page=5000&date=' +
    y[0] + ':' + y[y.length - 1] + (ind.src === 'WGI' ? '&source=3' : '');
}

/** Newest value of every country in the world (one row each), for the region targets. */
function wbBenchUrl_(ind) {
  return 'https://api.worldbank.org/v2/country/all/indicator/' + ind.code + '?format=json&mrnev=1&per_page=1000' + (ind.src === 'WGI' ? '&source=3' : '');
}

function parseWorldBank_(text) {
  var j = JSON.parse(text);
  if (!Array.isArray(j) || j.length < 2 || !Array.isArray(j[1])) {
    var m = j && j[0] && j[0].message ? JSON.stringify(j[0].message).slice(0, 200) : 'unexpected answer';
    throw new Error('World Bank answer not understood: ' + m);
  }
  var byIso = {}, n = 0;
  j[1].forEach(function (r) {
    if (r.value === null || r.value === undefined) return;
    var iso = r.countryiso3code;
    (byIso[iso] = byIso[iso] || {})[Number(r.date)] = Number(r.value);
    n++;
  });
  return { byIso: byIso, n: n, pages: j[0].pages || 1 };
}

function downloadWorldBank_(ids, job) {
  var D = readData_();
  var inds = ids.map(indById_);
  var responses = [], okSeries = [];
  try {
    responses = UrlFetchApp.fetchAll(inds.map(function (ind) { return { url: wbUrl_(ind), muteHttpExceptions: true }; })
      .concat(inds.map(function (ind) { return { url: wbBenchUrl_(ind), muteHttpExceptions: true }; })));
  } catch (e) { responses = []; }
  inds.forEach(function (ind, k) {
    var parsed = null, err = '';
    try {
      var r = responses[k];
      var text = r && r.getResponseCode() === 200 ? r.getContentText().replace(/^﻿/, '') : '';
      if (!text.trim()) text = fetchText_(wbUrl_(ind));
      try { parsed = parseWorldBank_(text); }
      catch (e1) { parsed = parseWorldBank_(fetchText_(wbUrl_(ind))); }
    } catch (e) { err = e.message; }
    okSeries[k] = !!(parsed && parsed.n > 0);
    if (parsed && parsed.n > 0) {
      writeIndicatorInto_(D, ind.id, parsed.byIso);
      flushIndicator_(D, ind.id);
      markStatus_(ind.id, 'REAL', parsed.n + ' values from the World Bank');
    } else {
      failIndicator_(D, ind, err || 'The World Bank returned no values', job);
    }
  });
  // the same indicators for every country in the world -> region medians (targets)
  var old = readTargets_().byId, up = {};
  var minYear = thisYear_() - readSettings_().MAX_DATA_AGE;
  inds.forEach(function (ind, k) {
    var parsed = null, err = '';
    try {
      var r = responses[inds.length + k];
      var text = r && r.getResponseCode() === 200 ? r.getContentText().replace(/^﻿/, '') : '';
      // ask again only if the country download worked (when the World Bank is down, do not wait twice)
      if (!text.trim() && okSeries[k]) text = fetchText_(wbBenchUrl_(ind));
      if (!text.trim()) throw new Error('The World Bank did not answer');
      parsed = parseWorldBank_(text);
    } catch (e) { err = e.message; }
    up[ind.id] = parsed && parsed.n > 0 ? targetFromSeries_(parsed.byIso, minYear) : targetFailed_(old[ind.id], err || 'The World Bank returned no values');
    if (!(parsed && parsed.n > 0)) log_(job ? job.name : 'download', 'Region targets for ' + ind.name + ': ' + (err || 'no values'));
  });
  writeTargets_(up);
}

/** On failure: keep older REAL data if there is any, otherwise remove SAMPLE numbers so nothing invented stays. */
function failIndicator_(D, ind, msg, job) {
  var st = getStatus_()[ind.id];
  if (st && st.s === 'REAL') {
    markStatus_(ind.id, 'REAL', 'Refresh failed, older real data kept: ' + msg);
  } else {
    writeIndicatorInto_(D, ind.id, {});
    flushIndicator_(D, ind.id);
    markStatus_(ind.id, 'FAILED', msg);
  }
  jobError_(job, ind.name + ': ' + msg);
  log_(job ? job.name : 'download', ind.name + ': ' + msg);
}

function owidUrl_(slug) { return 'https://ourworldindata.org/grapher/' + slug + '.csv?v=1&csvType=full&useColumnShortNames=true'; }

function downloadOwid_(slug, job) {
  var D = readData_();
  var inds = INDICATORS.filter(function (i) { return i.src === 'OWID' && i.code === slug; });
  var rows = null, err = '';
  try { rows = Utilities.parseCsv(fetchText_(owidUrl_(slug))); } catch (e) { err = e.message; }
  var isoSet = {};
  COUNTRIES.forEach(function (c) { isoSet[c[0]] = true; });
  var oldT = readTargets_().byId, up = {};
  var minYear = thisYear_() - readSettings_().MAX_DATA_AGE;
  inds.forEach(function (ind) {
    if (!rows || rows.length < 2) { up[ind.id] = targetFailed_(oldT[ind.id], err || 'Empty file'); failIndicator_(D, ind, err || 'Empty file from Our World in Data', job); return; }
    var head = rows[0].map(function (h) { return String(h).toLowerCase(); });
    var ci = -1;
    for (var c = 3; c < head.length; c++) if (head[c].indexOf(ind.col) >= 0) { ci = c; break; }
    var codeCol = head.indexOf('code'), yearCol = head.indexOf('year');
    if (ci < 0 || codeCol < 0 || yearCol < 0) { up[ind.id] = targetFailed_(oldT[ind.id], 'Column not found'); failIndicator_(D, ind, 'Column "' + ind.col + '" not found; the file layout changed', job); return; }
    var byIso = {}, n = 0, world = {};
    for (var r = 1; r < rows.length; r++) {
      var iso = rows[r][codeCol];
      var v = toNum_(rows[r][ci]), y = Number(rows[r][yearCol]);
      if (v !== null && y >= minYear && isCountryCode_(iso)) (world[iso] = world[iso] || {})[y] = v;
      if (!isoSet[iso]) continue;
      if (v === null || !D.yearCol.hasOwnProperty(y)) continue;
      (byIso[iso] = byIso[iso] || {})[y] = v;
      n++;
    }
    up[ind.id] = targetFromSeries_(world, minYear);
    if (n === 0) { failIndicator_(D, ind, 'No African values found in the file', job); return; }
    writeIndicatorInto_(D, ind.id, byIso);
    flushIndicator_(D, ind.id);
    markStatus_(ind.id, 'REAL', n + ' values from Our World in Data (' + (ind.id === 'HDI' ? 'UNDP' : (ind.id === 'MPW' ? 'Meijer and others' : 'FAO')) + ')');
  });
  writeTargets_(up);
}

var CT_IDS = BUSINESSES.map(function (b) { return b.imp; });

/** Before downloading imports: remove SAMPLE import numbers (real ones from last time are kept and overwritten). */
function resetComtrade_() {
  var D = readData_(), st = getStatus_();
  CT_IDS.forEach(function (id) {
    if (!st[id] || st[id].s !== 'REAL') { writeIndicatorInto_(D, id, {}); flushIndicator_(D, id); markStatus_(id, 'PENDING', 'Waiting for UN Comtrade'); }
  });
  props_().setProperty('CT_COUNT', '{}');
}

function comtradeGroup_(group, groups) {
  var size = Math.ceil(COUNTRIES.length / groups);
  return COUNTRIES.slice(group * size, (group + 1) * size);
}

function comtradeUrl_(year, list, key) {
  var reporters = list.map(function (c) { return c[2]; }).join(',');
  var codes = Object.keys(CT_CODES).join(',');
  var base = key ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS';
  return base + '?reporterCode=' + reporters + '&period=' + year + '&partnerCode=0&partner2Code=0&cmdCode=' + codes +
    '&flowCode=M&customsCode=C00&motCode=0&includeDesc=false';
}

function parseComtrade_(text) {
  var j = JSON.parse(text);
  if (!j || !Array.isArray(j.data)) throw new Error('UN Comtrade answer not understood: ' + String(j && (j.error || j.message) || text).slice(0, 200));
  var byCode = {};
  j.data.forEach(function (r) {
    if (r.flowCode !== 'M' || Number(r.partnerCode) !== 0) return;
    if (r.customsCode && r.customsCode !== 'C00') return;
    if (r.motCode !== undefined && Number(r.motCode) !== 0) return;
    if (r.partner2Code !== undefined && Number(r.partner2Code) !== 0) return;
    var id = CT_CODES[String(r.cmdCode)];
    if (!id) return;
    var rep = Number(r.reporterCode);
    var t = byCode[rep] = byCode[rep] || {};
    t[id] = (t[id] || 0) + Number(r.primaryValue || 0);
  });
  return byCode;
}

function downloadComtrade_(arg, job) {
  var s = readSettings_();
  var year = arg.year, group = arg.group;
  var list = comtradeGroup_(group, arg.groups || 6);
  var headers = s.COMTRADE_KEY ? { 'Ocp-Apim-Subscription-Key': s.COMTRADE_KEY } : {};
  var byCode;
  try { byCode = parseComtrade_(fetchText_(comtradeUrl_(year, list, s.COMTRADE_KEY), headers)); }
  catch (e) {
    jobError_(job, 'UN Comtrade ' + year + ' group ' + (group + 1) + ': ' + e.message);
    log_(job.name, 'UN Comtrade ' + year + ' group ' + (group + 1) + ': ' + e.message);
    return;
  }
  Utilities.sleep(1200); // the free preview service allows about one call per second
  var D = readData_();
  if (!D.yearCol.hasOwnProperty(year)) return;
  var col = D.yearCol[year];
  var count = JSON.parse(props_().getProperty('CT_COUNT') || '{}');
  CT_IDS.forEach(function (id) {
    var idx = D.index[id];
    var changed = false;
    list.forEach(function (c) {
      var t = byCode[c[2]];
      if (!t) return; // this country did not report imports for this year
      D.rows[idx[c[0]]][col] = round_(t[id] || 0, 0);
      count[id] = (count[id] || 0) + 1;
      changed = true;
    });
    if (changed) flushIndicator_(D, id);
  });
  props_().setProperty('CT_COUNT', JSON.stringify(count));
}

/** After all downloads: anything still SAMPLE or PENDING gets cleared and marked FAILED. */
function finishDownload_(job) {
  var D = readData_(), st = getStatus_();
  var count = JSON.parse(props_().getProperty('CT_COUNT') || '{}');
  CT_IDS.forEach(function (id) {
    if (count[id] > 0) markStatus_(id, 'REAL', count[id] + ' country-years from UN Comtrade');
  });
  st = getStatus_();
  INDICATORS.forEach(function (ind) {
    if (ind.src === 'CALC' || ind.src === 'REF') return;
    var s = st[ind.id] ? st[ind.id].s : 'SAMPLE';
    if (s === 'SAMPLE' || s === 'PENDING') failIndicator_(D, ind, 'Not downloaded (see Log)', job);
  });
  writeSetting_('LAST_DOWNLOAD', nowText_());
  props_().setProperty('LAST_DOWNLOAD_TEXT', nowText_());
}

// =====================================================================================
// FAO FOOD BALANCE SHEETS: production, imports, exports and food per person for each food
// One zip file for all of Africa (about 5 MB). Only the few lines needed are read.
// =====================================================================================
function faoIndicators_() { return INDICATORS.filter(function (i) { return i.src === 'FAO'; }); }

function downloadFao_(job) {
  var D = readData_();
  var inds = faoIndicators_();
  var parsed = null, err = '';
  try {
    var blob = fetchBlob_(readSettings_().FAO_FILE);
    parsed = parseFao_(faoCsvFromZip_(blob));
  } catch (e) { err = e.message; }
  inds.forEach(function (ind) {
    var byIso = parsed && parsed.byId[ind.id];
    if (!byIso || !Object.keys(byIso).length) { failIndicator_(D, ind, err || 'No values found in the FAO file; its layout may have changed', job); return; }
    var n = 0;
    Object.keys(byIso).forEach(function (iso) { n += Object.keys(byIso[iso]).length; });
    writeIndicatorInto_(D, ind.id, byIso);
    flushIndicator_(D, ind.id);
    markStatus_(ind.id, 'REAL', n + ' values from FAO food balance sheets (' + parsed.firstYear + '-' + parsed.lastYear + ')');
  });
  if (parsed) log_(job ? job.name : 'download', 'FAO food balance sheets: ' + parsed.lines + ' lines used, years ' + parsed.firstYear + '-' + parsed.lastYear + ', ' + parsed.countries + ' countries.');
}

/** Takes the data CSV out of the zip (prefers the version without flag columns). */
function faoCsvFromZip_(blob) {
  blob.setContentType('application/zip');
  var files = Utilities.unzip(blob);
  var pick = null;
  files.forEach(function (f) {
    var n = f.getName();
    if (!/\.csv$/i.test(n) || /AreaCodes|Elements|Flags|ItemCodes/i.test(n)) return;
    if (!pick || /NOFLAG/i.test(n)) pick = f;
  });
  if (!pick) throw new Error('No data file found inside the FAO zip');
  return pick.getDataAsString('UTF-8');
}

/** Reads only the lines for our foods and elements. Returns {byId: {indicatorId: {iso: {year: value}}}}. */
function parseFao_(text) {
  var nl = text.indexOf('\n');
  var header = Utilities.parseCsv(text.slice(0, nl).replace(/\r$/, ''))[0];
  var col = {}, yearCols = [];
  header.forEach(function (h, i) { h = String(h).trim(); col[h] = i; var m = /^Y(\d{4})$/.exec(h); if (m) yearCols.push([i, Number(m[1])]); });
  ['Area Code (M49)', 'Item Code', 'Element Code'].forEach(function (h) { if (!(h in col)) throw new Error('FAO file layout changed: column "' + h + '" missing'); });
  if (!yearCols.length) throw new Error('FAO file layout changed: no year columns');
  var isoByM49 = {}, isoByName = {};
  COUNTRIES.forEach(function (c) { isoByM49[Number(c[2])] = c[0]; isoByName[c[1].toLowerCase()] = c[0]; });
  var itemByCode = {};
  FOOD_ITEMS.forEach(function (f) { itemByCode[f.fao] = f; });
  var out = { byId: {}, lines: 0, firstYear: yearCols[0][1], lastYear: yearCols[yearCols.length - 1][1], countries: 0 };
  var seen = {};
  // quick test on the raw line before splitting it: item and element codes are quoted numbers
  var want = new RegExp('","(' + Object.keys(itemByCode).join('|') + ')",.*","(' + Object.keys(FAO_ELEMENTS).join('|') + ')","');
  var pos = nl + 1;
  while (pos < text.length) {
    var end = text.indexOf('\n', pos);
    if (end < 0) end = text.length;
    var line = text.slice(pos, end).replace(/\r$/, ''); // the FAO file uses Windows line endings
    pos = end + 1;
    if (!want.test(line)) continue;
    var r = Utilities.parseCsv(line)[0];
    var f = itemByCode[Number(r[col['Item Code']])], pre = FAO_ELEMENTS[Number(r[col['Element Code']])];
    if (!f || !pre) continue;
    var iso = isoByM49[Number(String(r[col['Area Code (M49)']]).replace(/\D/g, ''))] || isoByName[String(r[col.Area] || '').toLowerCase()];
    if (!iso) continue;
    var unit = String(r[col.Unit] || '');
    var mult = /^1000 t/.test(unit) ? 1000 : 1;
    var id = pre + f.k;
    var s = ((out.byId[id] = out.byId[id] || {})[iso] = out.byId[id][iso] || {});
    yearCols.forEach(function (yc) { var v = toNum_(r[yc[0]]); if (v !== null) s[yc[1]] = round_(v * mult, 2); });
    out.lines++;
    seen[iso] = true;
  }
  out.countries = Object.keys(seen).length;
  if (!out.lines) throw new Error('No lines for the chosen foods found in the FAO file');
  return out;
}

// =====================================================================================
// SUPPLIER COUNTRIES (UN Comtrade imports by partner): who sells each product to each country
// Stored on the Suppliers tab: top 5 suppliers per country and business for the newest year.
// =====================================================================================
var SUPPLIER_BATCH = 2;     // countries per background step
var SUPPLIER_TOP = 5;       // suppliers kept per country and business
var SUPPLIER_COLS = ['ISO3', 'Country', 'Business ID', 'Business', 'Year', 'Rank', 'Supplier country', 'Supplier code', 'Imports (US$)', 'Share of imports %', 'Tonnes', 'Downloaded', 'US$ per kg'];

function supplierUrl_(cCode, year, codes, key) {
  var base = key ? 'https://comtradeapi.un.org/data/v1/get/C/A/HS' : 'https://comtradeapi.un.org/public/v1/preview/C/A/HS';
  return base + '?reporterCode=' + cCode + '&period=' + year + '&partner2Code=0&cmdCode=' + codes.join(',') +
    '&flowCode=M&customsCode=C00&motCode=0&includeDesc=true';
}

/** Newest year with any UN Comtrade import value for this country on the Data tab. */
function latestImportYear_(D, iso) {
  var best = null;
  CT_IDS.forEach(function (id) {
    var s = series_(D, id, iso);
    Object.keys(s).forEach(function (y) { if (s[y] > 0 && (best === null || Number(y) > best)) best = Number(y); });
  });
  return best;
}

/** All import rows by partner for one country and year. Splits the product list when the 500-row limit is hit. */
function fetchSupplierRows_(c, year, S) {
  var limit = S.COMTRADE_KEY ? 100000 : 500;
  var headers = S.COMTRADE_KEY ? { 'Ocp-Apim-Subscription-Key': S.COMTRADE_KEY } : {};
  var queue = [Object.keys(CT_CODES)], rows = [], cut = false, calls = 0;
  while (queue.length) {
    var codes = queue.shift();
    var j = JSON.parse(fetchText_(supplierUrl_(c[2], year, codes, S.COMTRADE_KEY), headers));
    calls++;
    Utilities.sleep(1200); // the free preview service allows about one call per second
    if (!j || !Array.isArray(j.data)) throw new Error('UN Comtrade answer not understood: ' + String(j && (j.error || j.message) || '').slice(0, 150));
    if (j.data.length >= limit && codes.length > 1) {
      var h = Math.ceil(codes.length / 2);
      queue.unshift(codes.slice(h)); queue.unshift(codes.slice(0, h));
      continue;
    }
    if (j.data.length >= limit) cut = true;
    rows = rows.concat(j.data);
  }
  return { rows: rows, cut: cut, calls: calls };
}

/** Turns partner rows into the top suppliers per business. */
function topSuppliers_(c, year, rows) {
  var by = {};
  rows.forEach(function (r) {
    if (r.flowCode && r.flowCode !== 'M') return;
    if (r.partner2Code !== undefined && Number(r.partner2Code) !== 0) return;
    var id = CT_CODES[String(r.cmdCode)];
    if (!id) return;
    var b = by[id] = by[id] || { world: 0, worldT: 0, worldTV: 0, partners: {} };
    var v = Number(r.primaryValue || 0), t = Number(r.netWgt || 0) / 1000;
    if (Number(r.partnerCode) === 0) { b.world += v; if (t > 0) { b.worldT += t; b.worldTV += v; } return; }
    var key = r.partnerDesc || ('code ' + r.partnerCode);
    var p = b.partners[key] = b.partners[key] || { name: key, iso: r.partnerISO || '', v: 0, t: 0, tv: 0 };
    p.v += v;
    if (t > 0) { p.t += t; p.tv += v; } // price per kg only from rows that report a weight
  });
  var out = [], when = nowText_();
  BUSINESSES.forEach(function (biz) {
    var b = by[biz.imp];
    if (!b) return;
    var list = Object.keys(b.partners).map(function (k) { return b.partners[k]; }).filter(function (p) { return p.v > 0; });
    var sum = list.reduce(function (a, p) { return a + p.v; }, 0);
    var world = b.world > 0 ? b.world : sum;
    if (world <= 0) return;
    list.sort(function (x, y) { return y.v - x.v; });
    out.push([c[0], c[1], biz.id, biz.short, year, 0, 'All countries', 'WORLD', round_(world, 0), 100, b.worldT > 0 ? round_(b.worldT, 1) : '', when, perKgValue_(b.worldTV, b.worldT)]);
    list.slice(0, SUPPLIER_TOP).forEach(function (p, i) {
      out.push([c[0], c[1], biz.id, biz.short, year, i + 1, p.name, p.iso, round_(p.v, 0), round_(100 * p.v / world, 1), p.t > 0 ? round_(p.t, 1) : '', when, perKgValue_(p.tv, p.t)]);
    });
  });
  return out;
}

/** US$ per kg from value and tonnes; '' when the weight is missing or too small to trust. */
function perKgValue_(v, t) { return t >= 0.1 && v > 0 ? round_(v / (t * 1000), 3) : ''; }

function downloadSuppliers_(arg, job) {
  var S = readSettings_(), D = readData_();
  var done = {}, add = [];
  arg.isos.forEach(function (iso) {
    var c = null;
    COUNTRIES.forEach(function (x) { if (x[0] === iso) c = x; });
    if (!c) return;
    var year = latestImportYear_(D, iso);
    if (!year) { done[iso] = true; return; } // no import data at all: nothing to ask for
    try {
      var got = fetchSupplierRows_(c, year, S);
      add = add.concat(topSuppliers_(c, year, got.rows));
      done[iso] = true;
      if (got.cut) log_(job ? job.name : 'download', c[1] + ': supplier list may be incomplete (500-row limit of the free service). A free Comtrade key on Settings removes the limit.');
    } catch (e) {
      // keep the suppliers downloaded last time
      jobError_(job, 'Supplier countries for ' + c[1] + ': ' + e.message);
      log_(job ? job.name : 'download', 'Supplier countries for ' + c[1] + ': ' + e.message);
    }
  });
  writeSuppliers_(done, add);
}

/** Replaces the rows of the countries in `done` with `add`; other countries are kept. */
function writeSuppliers_(done, add) {
  var sh = sh_(T.SUPPLIERS);
  var keep = readSuppliers_().filter(function (r) { return !done[r[0]]; });
  var all = keep.concat(add);
  var order = {};
  COUNTRIES.forEach(function (c, i) { order[c[0]] = i; });
  var border = {};
  BUSINESSES.forEach(function (b, i) { border[b.id] = i; });
  all.sort(function (x, y) { return (order[x[0]] - order[y[0]]) || (border[x[2]] - border[y[2]]) || (x[5] - y[5]); });
  writeTable_(sh, SUPPLIER_COLS, all);
}

function readSuppliers_() {
  var sh = sh_(T.SUPPLIERS);
  if (!sh || sh.getLastRow() <= L.CONTENT) return [];
  var w = Math.min(SUPPLIER_COLS.length, sh.getMaxColumns());
  return sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, w).getValues().filter(function (r) { return r[0] !== ''; })
    .map(function (r) { while (r.length < SUPPLIER_COLS.length) r.push(''); return r; }); // rows saved by version 1.1.0 have no price column
}
// =====================================================================================
// SCORING
// Every indicator is turned into a 0-100 score by ranking the African countries that have data:
// 100 = most favourable for a business, 0 = least favourable, 50 = middle.
// Pillar score = weighted average of its indicator scores (weights from the Weights tab).
// Total score  = weighted average of the five pillar scores, minus a penalty for HIGH RISK countries.
// Missing data never stops the scoring: the indicator is left out and the Confidence column drops.
// =====================================================================================

function computeAll_() {
  var S = readSettings_();
  var D = readData_();
  var C = countries_();
  var yr = thisYear_();

  // ---- 1. Calculated indicators ----
  var fxSkipped = {};
  C.forEach(function (c) {
    var pop = series_(D, 'POP', c.iso);
    var popAt = function (y) { if (isNum_(pop[y])) return pop[y]; for (var k = 1; k <= 3; k++) { if (isNum_(pop[y - k])) return pop[y - k]; if (isNum_(pop[y + k])) return pop[y + k]; } return null; };
    var cb = series_(D, 'CBRT', c.iso), inf = series_(D, 'INFL', c.iso), fx = series_(D, 'FX', c.iso);
    var gg = series_(D, 'GDPG', c.iso), hdi = series_(D, 'HDI', c.iso);
    var calc = { BIRTHS: {}, INFL3: {}, FXDEP5: {}, GDPG5: {}, HDICHG: {}, SEA: {} };
    var imp = {};
    BUSINESSES.forEach(function (b) { imp[b.id] = { raw: series_(D, b.imp, c.iso), out: {} }; });
    D.years.forEach(function (y) {
      var p = popAt(y);
      if (isNum_(cb[y]) && isNum_(p)) calc.BIRTHS[y] = Math.round(cb[y] * p / 1000);
      var i3 = [inf[y], inf[y - 1], inf[y - 2]].filter(isNum_);
      if (isNum_(inf[y]) && i3.length >= 2) calc.INFL3[y] = round_(mean_(i3), 2);
      if (isNum_(fx[y]) && isNum_(fx[y - 5]) && fx[y] > 0) {
        var dep = (1 - fx[y - 5] / fx[y]) * 100;
        // a currency that "gains" more than 60% in 5 years is a new currency (redenomination: Ghana 2007, Zambia 2013,
        // Mauritania 2018, Sierra Leone 2022, Zimbabwe), not real. Euro-pegged currencies gained up to 45% in 2002-2008, which is real.
        if (dep >= -60) calc.FXDEP5[y] = round_(dep, 2); else if (y >= yr - 6) fxSkipped[c.name] = true;
      }
      var g5 = [gg[y], gg[y - 1], gg[y - 2], gg[y - 3], gg[y - 4]].filter(isNum_);
      if (isNum_(gg[y]) && g5.length >= 3) calc.GDPG5[y] = round_(mean_(g5), 2);
      var old = isNum_(hdi[y - 10]) ? hdi[y - 10] : (isNum_(hdi[y - 9]) ? hdi[y - 9] : hdi[y - 11]);
      if (isNum_(hdi[y]) && isNum_(old)) calc.HDICHG[y] = round_(hdi[y] - old, 3);
      BUSINESSES.forEach(function (b) {
        var v = imp[b.id].raw[y];
        if (isNum_(v) && isNum_(p) && p > 0) imp[b.id].out[y] = round_(v / p, 4);
      });
    });
    calc.SEA[yr] = c.landlocked ? 0 : 1;
    // share of each food made in the country: production / (production + imports - exports)
    FOOD_ITEMS.forEach(function (f) {
      var pr = series_(D, 'PRD_' + f.k, c.iso), im = series_(D, 'IMQ_' + f.k, c.iso), ex = series_(D, 'EXQ_' + f.k, c.iso), out = {};
      D.years.forEach(function (y) {
        if (!isNum_(pr[y]) || (!isNum_(im[y]) && !isNum_(ex[y]))) return;
        var use = pr[y] + (im[y] || 0) - (ex[y] || 0);
        if (use > 0) out[y] = round_(100 * pr[y] / use, 1);
      });
      calc['SSR_' + f.k] = out;
    });
    Object.keys(calc).forEach(function (id) { setRowSeries_(D, id, c.iso, calc[id]); });
    BUSINESSES.forEach(function (b) { setRowSeries_(D, 'IMP_' + b.id, c.iso, imp[b.id].out); });
  });

  props_().setProperty('FX_SKIPPED', Object.keys(fxSkipped).join(', '));

  // ---- 1b. Room to grow: (level eaten in the top part of Africa - level eaten here) x people ----
  var bench = {};
  FOOD_ITEMS.forEach(function (f) {
    var latest = {};
    C.forEach(function (c) {
      var s = series_(D, 'KGP_' + f.k, c.iso);
      for (var y = yr; y >= yr - S.MAX_DATA_AGE; y--) if (isNum_(s[y])) { latest[c.iso] = { y: y, v: s[y] }; break; }
    });
    var vals = Object.keys(latest).map(function (k) { return latest[k].v; });
    if (vals.length < 5) return;
    var b = percentile_(vals, Math.max(0, Math.min(100, S.GROW_BENCH)));
    bench[f.k] = round_(b, 1);
    C.forEach(function (c) {
      var out = {}, l = latest[c.iso];
      if (l) {
        var pop = series_(D, 'POP', c.iso), p = null;
        for (var k = 0; k <= 3 && p === null; k++) p = isNum_(pop[l.y + k]) ? pop[l.y + k] : (isNum_(pop[l.y - k]) ? pop[l.y - k] : null);
        if (isNum_(p)) out[l.y] = Math.round(Math.max(0, b - l.v) * p / 1000);
      }
      setRowSeries_(D, 'GROW_' + f.k, c.iso, out);
    });
  });
  props_().setProperty('GROW_BENCH_VALUES', JSON.stringify(bench));

  // ---- 2. Latest value per row ----
  var minYear = yr - S.MAX_DATA_AGE;
  D.rows.forEach(function (r) {
    var ly = '', lv = '';
    for (var k = D.years.length - 1; k >= 0; k--) {
      var y = D.years[k];
      if (y < minYear) break;
      var v = toNum_(r[D.yearCol[y]]);
      if (v !== null) { ly = y; lv = v; break; }
    }
    r[5] = lv; r[6] = ly;
  });
  if (D.rows.length) D.sh.getRange(L.CONTENT + 1, 1, D.rows.length, D.width).setValues(D.rows);

  // ---- 3. Indicator scores ----
  var R = { settings: S, countries: C, val: {}, med: {}, n: {}, biz: {}, weights: null, warnings: [].concat(S._problems) };
  C.forEach(function (c) { R.val[c.iso] = {}; R.biz[c.iso] = {}; });
  INDICATORS.forEach(function (ind) {
    var list = [];
    C.forEach(function (c) {
      var i = D.index[ind.id] && D.index[ind.id][c.iso];
      var r = i === undefined ? null : D.rows[i];
      var v = r ? toNum_(r[5]) : null, y = r ? r[6] : '';
      R.val[c.iso][ind.id] = { v: v, y: y, score: null, rank: null };
      if (v !== null) list.push({ iso: c.iso, v: v });
    });
    R.med[ind.id] = median_(list.map(function (x) { return x.v; }));
    R.n[ind.id] = list.length;
    if (ind.dir === 0 || list.length < 5) return;
    list.forEach(function (a) {
      var worse = 0, ties = 0, better = 0;
      list.forEach(function (b) {
        var d = (a.v - b.v) * ind.dir;
        if (d > 0) worse++; else if (d < 0) better++; else ties++;
      });
      var cell = R.val[a.iso][ind.id];
      cell.score = round_(100 * (worse + 0.5 * (ties - 1)) / (list.length - 1), 1);
      cell.rank = better + 1;
    });
  });

  // ---- 4. Business scores ----
  var W = readWeights_();
  R.weights = W;
  R.warnings = R.warnings.concat(W.problems);
  BUSINESSES.forEach(function (b, bi) {
    C.forEach(function (c) {
      var pillars = {}, pillarHas = {}, possible = 0, used = 0, contrib = [];
      var pw = W.pillar[b.id], pwSum = 0;
      PILLARS.forEach(function (p) { pwSum += pw[p.id]; });
      PILLARS.forEach(function (p) {
        var sum = 0, wsum = 0, wall = 0;
        scoredIndicators_().forEach(function (ind) {
          if (ind.pillar !== p.id) return;
          var w = W.ind[ind.id] ? W.ind[ind.id][bi] : 0;
          if (!w) return;
          wall += w;
          var cell = R.val[c.iso][ind.id];
          if (isNum_(cell.score)) { sum += w * cell.score; wsum += w; contrib.push({ id: ind.id, score: cell.score, w: w, pillar: p.id }); }
        });
        pillarHas[p.id] = wsum > 0;
        pillars[p.id] = wsum > 0 ? round_(sum / wsum, 1) : 50;
        if (pwSum > 0 && wall > 0) { possible += pw[p.id] / pwSum; used += (pw[p.id] / pwSum) * (wsum / wall); }
        // turn indicator weights into their share of the total score (used for "why" sentences)
        contrib.forEach(function (x) { if (x.pillar === p.id && wsum > 0) x.share = (pwSum ? pw[p.id] / pwSum : 0) * x.w / wsum; });
      });
      var raw = 0;
      PILLARS.forEach(function (p) { raw += (pwSum ? pw[p.id] / pwSum : 0.2) * pillars[p.id]; });
      var flags = [], penalty = 0;
      var pv = R.val[c.iso].PV.v, pop = R.val[c.iso].POP.v;
      if (pillarHas.STABLE && pillars.STABLE < S.RISK_GATE) { flags.push('HIGH RISK'); penalty += S.RISK_PENALTY; }
      if (isNum_(pv) && pv <= S.CONFLICT_LINE) { flags.push('CONFLICT'); penalty += S.CONFLICT_PENALTY; }
      if (isNum_(pop) && pop < S.SMALL_MARKET_M * 1e6) { flags.push('SMALL MARKET'); penalty += S.SMALL_PENALTY; }
      var total = round_(Math.max(0, raw - penalty), 1);
      var line = S.NEED_PAY_LINE;
      var type = pillars.NEED >= line ? (pillars.PAY >= line ? 'premium' : 'mass') : (pillars.PAY >= line ? 'crowded' : 'weak');
      R.biz[c.iso][b.id] = { total: total, raw: round_(raw, 1), pillars: pillars, pillarHas: pillarHas, flags: flags,
        conf: possible ? Math.round(100 * used / possible) : 0, risk: flags.length > 0 && flags[0] !== 'SMALL MARKET', type: type, text: b[type], contrib: contrib, rank: null };
    });
    var order = C.slice().sort(function (x, y) { return R.biz[y.iso][b.id].total - R.biz[x.iso][b.id].total; });
    order.forEach(function (c, i) { R.biz[c.iso][b.id].rank = i + 1; });
  });

  writeScores_(R);
  props_().setProperty('LAST_COMPUTE', nowText_());
  return R;
}

function setRowSeries_(D, id, iso, s) {
  var i = D.index[id] && D.index[id][iso];
  if (i === undefined) return;
  var r = D.rows[i];
  D.years.forEach(function (y) { r[D.yearCol[y]] = isNum_(s[y]) ? s[y] : ''; });
}

var MODEL_LABEL = { premium: 'Premium / branded', mass: 'Mass market, low price', crowded: 'Competitive branded market', weak: 'Weak case' };

function writeScores_(R) {
  var out = [], det = [];
  var yr = thisYear_();
  R.countries.forEach(function (c) {
    BUSINESSES.forEach(function (b) {
      var x = R.biz[c.iso][b.id];
      out.push([c.iso, c.name, c.region, b.id, b.name, x.total, x.rank, x.pillars.NEED, x.pillars.GAP, x.pillars.PAY,
        x.pillars.STABLE, x.pillars.OPERATE, x.conf, x.flags.join(', '), MODEL_LABEL[x.type], x.text, x.raw]);
    });
    INDICATORS.forEach(function (ind) {
      var v = R.val[c.iso][ind.id];
      det.push([c.iso, c.name, ind.id, ind.name, ind.pillar, isNum_(v.v) ? v.v : '', v.y, isNum_(R.med[ind.id]) ? round_(R.med[ind.id], 4) : '',
        isNum_(v.rank) ? v.rank : '', R.n[ind.id], isNum_(v.score) ? v.score : '', (isNum_(v.y) && v.y < yr - 6) ? 'old' : '']);
    });
  });
  writeTable_(sh_(T.SCORES), ['ISO3', 'Country', 'Region', 'Business ID', 'Business', 'Total score', 'Rank in Africa', 'Need', 'Gap',
    'Market and pay', 'Stability', 'Operating', 'Confidence %', 'Flags', 'Model type', 'Suggested model', 'Total before penalties'], out);
  writeTable_(sh_(T.DETAIL), ['ISO3', 'Country', 'Indicator ID', 'Indicator', 'Pillar', 'Value', 'Year', 'Africa median',
    'Rank (1 = most favourable)', 'Countries with data', 'Score 0-100', 'Old data'], det);
}

/** Writes a header + rows from L.CONTENT down, clearing old rows. */
function writeTable_(sh, header, rows) {
  var w = header.length;
  ensureSize_(sh, L.CONTENT + rows.length + 2, Math.max(w, L.WIDTH), true);
  var maxR = sh.getMaxRows();
  sh.getRange(L.CONTENT, 1, maxR - L.CONTENT + 1, w).clearContent();
  sh.getRange(L.CONTENT, 1, 1, w).setValues([header]).setFontWeight('bold').setBackground(COLORS.head).setFontColor(COLORS.headText).setWrap(true);
  if (rows.length) sh.getRange(L.CONTENT + 1, 1, rows.length, w).setValues(rows);
  sh.setFrozenRows(L.CONTENT);
}

/** Reads the result tabs back (pages use this so a picker change does not recalculate everything). */
function readResults_() {
  var R = { countries: countries_(), val: {}, med: {}, n: {}, biz: {}, settings: readSettings_(), targets: readTargets_() };
  R.target = benchByName_(R.settings.TARGET_REGION);
  R.countries.forEach(function (c) { R.val[c.iso] = {}; R.biz[c.iso] = {}; });
  var sc = sh_(T.SCORES), de = sh_(T.DETAIL);
  if (!sc || sc.getLastRow() <= L.CONTENT) return null;
  var W = readWeights_();
  sc.getRange(L.CONTENT + 1, 1, sc.getLastRow() - L.CONTENT, 17).getValues().forEach(function (r) {
    if (!R.biz[r[0]]) return;
    var type = 'weak';
    Object.keys(MODEL_LABEL).forEach(function (k) { if (MODEL_LABEL[k] === r[14]) type = k; });
    R.biz[r[0]][r[3]] = { total: r[5], rank: r[6], pillars: { NEED: r[7], GAP: r[8], PAY: r[9], STABLE: r[10], OPERATE: r[11] },
      conf: r[12], flags: r[13] ? String(r[13]).split(', ') : [], risk: /HIGH RISK|CONFLICT/.test(String(r[13])), type: type, text: r[15], raw: r[16] };
  });
  de.getRange(L.CONTENT + 1, 1, de.getLastRow() - L.CONTENT, 12).getValues().forEach(function (r) {
    if (!R.val[r[0]]) return;
    R.val[r[0]][r[2]] = { v: toNum_(r[5]), y: r[6], score: toNum_(r[10]), rank: toNum_(r[8]), old: r[11] === 'old' };
    R.med[r[2]] = toNum_(r[7]); R.n[r[2]] = r[9];
  });
  // rebuild contributions for the "why" sentences
  R.countries.forEach(function (c) {
    BUSINESSES.forEach(function (b, bi) {
      var x = R.biz[c.iso][b.id];
      if (!x) return;
      x.contrib = [];
      var pw = W.pillar[b.id], pwSum = 0;
      PILLARS.forEach(function (p) { pwSum += pw[p.id]; });
      PILLARS.forEach(function (p) {
        var items = [], wsum = 0;
        scoredIndicators_().forEach(function (ind) {
          if (ind.pillar !== p.id) return;
          var w = W.ind[ind.id] ? W.ind[ind.id][bi] : 0, cell = R.val[c.iso][ind.id];
          if (w && cell && isNum_(cell.score)) { items.push({ id: ind.id, score: cell.score, w: w, pillar: p.id }); wsum += w; }
        });
        items.forEach(function (it) { it.share = (pwSum ? pw[p.id] / pwSum : 0) * it.w / wsum; x.contrib.push(it); });
      });
    });
  });
  return R;
}

// =====================================================================================
// WEIGHTS
// =====================================================================================
function readWeights_() {
  var W = { pillar: {}, ind: {}, problems: [] };
  BUSINESSES.forEach(function (b) { W.pillar[b.id] = JSON.parse(JSON.stringify(DEFAULT_PILLAR_WEIGHTS[b.id])); });
  scoredIndicators_().forEach(function (i) { W.ind[i.id] = BUSINESSES.map(function (b, bi) { return defaultWeight_(i, b, bi); }); });
  var sh = sh_(T.WEIGHTS);
  if (!sh || sh.getLastRow() <= L.CONTENT) return W;
  var vals = sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, Math.max(4 + BUSINESSES.length, sh.getLastColumn())).getValues();
  // Part B columns are found by business name, so a tab made by an older version (fewer businesses) still reads right;
  // a business without a column keeps its default weights.
  var colOf = {};
  BUSINESSES.forEach(function (b, bi) { colOf[bi] = 4 + bi; });
  vals.forEach(function (r) {
    if (String(r[0]).trim() !== 'Indicator ID') return;
    BUSINESSES.forEach(function (b, bi) { colOf[bi] = r.indexOf(b.short) >= 4 ? r.indexOf(b.short) : -1; });
  });
  var clean = function (v, where) {
    if (v === '' || v === null) return 0;
    var n = Number(v);
    if (isNaN(n) || n < 0) { W.problems.push('Weight "' + v + '" at ' + where + ' is not a number of 0 or more; 0 is used.'); return 0; }
    return n;
  };
  vals.forEach(function (r, k) {
    var id = String(r[0]).trim(), row = L.CONTENT + k;
    if (bizById_(id)) {
      PILLARS.forEach(function (p, pi) { W.pillar[id][p.id] = clean(r[2 + pi], 'Weights row ' + row); });
      var s = 0; PILLARS.forEach(function (p) { s += W.pillar[id][p.id]; });
      if (s <= 0) { W.problems.push('All pillar weights for ' + id + ' are 0; equal weights are used.'); PILLARS.forEach(function (p) { W.pillar[id][p.id] = 20; }); }
    } else if (W.ind[id] && indById_(id) && indById_(id).dir !== 0) {
      BUSINESSES.forEach(function (b, bi) { if (colOf[bi] >= 0) W.ind[id][bi] = clean(r[colOf[bi]], 'Weights row ' + row); });
    }
  });
  return W;
}
// =====================================================================================
// BUILDING THE TABS
// =====================================================================================

var ALL_AFRICA = 'All Africa';
var NONE = '(none)';

// Pickers: [row, column] of the dropdown (merged with the next column), its label and its list.
var PICKERS = {};
PICKERS[T.PROFILE] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' }];
PICKERS[T.RANK] = [{ col: 2, label: 'Choose a business:', list: 'businesses', def: BUSINESSES[0].name },
  { col: 5, label: 'Region:', list: 'regions', def: ALL_AFRICA }];
PICKERS[T.MAP] = [{ col: 2, label: 'Region:', list: 'regions', def: ALL_AFRICA }];
PICKERS[T.COMPARE] = [{ col: 2, label: 'Country 1:', list: 'countries', def: 'Kenya' },
  { col: 5, label: 'Country 2:', list: 'countries', def: 'Nigeria' },
  { col: 8, label: 'Country 3:', list: 'countries+none', def: 'Libya' }];
PICKERS[T.GAPS] = [{ col: 2, label: 'Choose a country:', list: 'countries', def: 'Kenya' },
  { col: 6, label: 'Target region:', list: 'targets', def: BENCH_REGIONS[0].name }];
PICKERS[T.TRENDS] = [{ col: 2, label: 'Indicator:', list: 'indicators', def: 'Human Development Index (HDI)' },
  { col: 5, label: 'Country 1:', list: 'countries', def: 'Libya' },
  { col: 8, label: 'Country 2:', list: 'countries+none', def: 'Kenya' },
  { col: 11, label: 'Country 3:', list: 'countries+none', def: 'Tunisia' }];

function pickerList_(kind) {
  var names = COUNTRIES.map(function (c) { return c[1]; });
  try { names = countries_().map(function (c) { return c.name; }); } catch (e) { /* tab not ready */ }
  switch (kind) {
    case 'countries': return names.slice().sort();
    case 'countries+none': return [NONE].concat(names.slice().sort());
    case 'businesses': return BUSINESSES.map(function (b) { return b.name; });
    case 'regions': return [ALL_AFRICA].concat(REGIONS);
    case 'indicators': return INDICATORS.map(function (i) { return i.name; });
    case 'targets': return BENCH_REGIONS.map(function (r) { return r.name; });
  }
  return [];
}

/** Reads the current picker values of a page. */
function pickerValues_(sh) {
  return (PICKERS[sh.getName()] || []).map(function (p) { return String(sh.getRange(L.PICK, p.col).getValue()); });
}

function buildTabs_(fresh) {
  var ss = ss_();
  var existing = {};
  ss.getSheets().forEach(function (s) { existing[s.getName()] = s; });
  if (fresh) {
    // make the new tabs first (a spreadsheet must always keep one tab), then remove the old ones
    var temp = ss.insertSheet('_building_' + Date.now());
    TAB_ORDER.forEach(function (n) { if (existing[n]) ss.deleteSheet(existing[n]); });
    setStatus_({});
    existing = {};
    TAB_ORDER.forEach(function (n, i) { existing[n] = ss.insertSheet(n, i); });
    ss.deleteSheet(temp);
    ss.getSheets().forEach(function (s) {
      if (TAB_ORDER.indexOf(s.getName()) < 0 && /^(Sheet|Tabelle|Feuille|Hoja|Foglio)\d*$/.test(s.getName()) && s.getLastRow() === 0) ss.deleteSheet(s);
    });
  } else {
    TAB_ORDER.forEach(function (n, i) { if (!existing[n]) existing[n] = ss.insertSheet(n, i); });
  }
  TAB_ORDER.forEach(function (n) { existing[n].setTabColor(TAB_COLORS[n]); });

}

/** Build step: title, banner and explanation box for a group of tabs. */
function buildFrames_(tabs) {
  BOXES_(); // make sure the texts exist
  tabs.forEach(function (n) { if (sh_(n)) pageFrame_(sh_(n), n); });
}

/** Build step 2: Settings, Country_Reference, Log, the Data layout and the Suppliers header. */
function buildSetup_(fresh) {
  buildSettings_(sh_(T.SETTINGS), fresh);
  buildReference_(sh_(T.REF), fresh);
  buildLog_(sh_(T.LOG), fresh);
  ensureDataLayout_();
  var sup = sh_(T.SUPPLIERS);
  if (fresh || sup.getLastRow() <= L.CONTENT) writeTable_(sup, SUPPLIER_COLS, []);
  ensureTargetsLayout_();
  ensureEditTrigger_();
}

/** Build step 4: dropdowns on the result pages and the charts. */
function buildPickersAndCharts_(fresh) {
  [T.PROFILE, T.RANK, T.MAP, T.COMPARE, T.GAPS, T.TRENDS].forEach(function (n) { buildPickers_(sh_(n), fresh); });
  buildCharts_();
}

/** Build step 5: the guide, the checklist and the version stamp. */
function buildTexts_() {
  renderStart_();
  renderChecklist_();
  props_().setProperty('VERSION', APP.version);
  writeSetting_('VERSION', APP.version);
  log_('build', 'Tabs ready for version ' + APP.version + '.');
}

/** Title, banner line and the blue explanation box at the top of every tab. */
function pageFrame_(sh, name) {
  var box = BOXES_()[name];
  ensureSize_(sh, Math.max(sh.getMaxRows(), 60), L.KEY_COL);
  var top = sh.getRange(1, 1, L.CONTENT - 1, L.WIDTH);
  top.breakApart();
  // keep picker values: only clear rows that are not the picker row
  sh.getRange(1, 1, L.PICK - 1, L.WIDTH).clear();
  sh.getRange(L.NOW, 1, L.CONTENT - L.NOW, L.WIDTH).clear();
  sh.getRange(L.TITLE, 1).setValue(box.title).setFontSize(18).setFontWeight('bold').setFontColor(COLORS.title);
  var lines = [['WHAT THIS SHOWS:  ' + box.what], ['HOW TO READ IT:  ' + box.how], ['SAY THIS WHEN PRESENTING:  ' + box.say], ['WATCH OUT FOR:  ' + box.watch]];
  for (var i = 0; i < L.BOX_ROWS; i++) {
    var r = sh.getRange(L.BOX + i, 1, 1, L.WIDTH);
    r.merge();
    r.getCell(1, 1).setValue(lines[i][0]);
    var len = lines[i][0].length;
    sh.setRowHeight(L.BOX + i, Math.min(120, 21 * Math.max(1, Math.ceil(len / 190))));
  }
  sh.getRange(L.BOX, 1, L.BOX_ROWS, L.WIDTH).setBackground(COLORS.box).setFontColor(COLORS.boxText).setWrap(true).setVerticalAlignment('top');
  sh.setColumnWidth(1, 250);
  for (var c = 2; c <= L.WIDTH; c++) sh.setColumnWidth(c, 105);
  sh.setFrozenRows(0);
  writeBanner_(sh);
}

function writeBanner_(sh) {
  var mode = dataMode_();
  var c = sh.getRange(L.BANNER, 1, 1, L.WIDTH);
  c.breakApart();
  c.merge();
  if (mode === 'SAMPLE') {
    c.getCell(1, 1).setValue('SAMPLE DATA - invented practice numbers. Do not use them for decisions. Use menu "' + APP.menu + '" > 2. Download real data.');
    c.setBackground(COLORS.sample).setFontColor('#ffffff').setFontWeight('bold');
  } else {
    var last = props_().getProperty('LAST_DOWNLOAD_TEXT') || '';
    c.getCell(1, 1).setValue('REAL DATA from the World Bank, UNDP, FAO and UN Comtrade' + (last ? ', downloaded ' + last : '') +
      '. Gaps and failed downloads are listed on Health_Check.');
    c.setBackground(COLORS.real).setFontColor('#ffffff').setFontWeight('bold');
  }
}
function writeAllBanners_() { TAB_ORDER.forEach(function (n) { var s = sh_(n); if (s) writeBanner_(s); }); }

function buildPickers_(sh, fresh) {
  var name = sh.getName();
  var cfg = PICKERS[name] || [];
  var old = fresh ? [] : pickerValues_(sh);
  sh.getRange(L.PICK, 1, 1, L.WIDTH).breakApart().clear();
  var refs = [];
  cfg.forEach(function (p, i) {
    var list = pickerList_(p.list);
    sh.getRange(L.PICK, p.col - 1).setValue(p.label).setFontWeight('bold').setHorizontalAlignment('right');
    var cell = sh.getRange(L.PICK, p.col, 1, 2);
    cell.merge();
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false)
      .setHelpText('Choose from the list. The page redraws by itself.').build();
    var value = old[i] && list.indexOf(old[i]) >= 0 ? old[i] : p.def;
    cell.getCell(1, 1).setDataValidation(rule).setValue(value);
    cell.setBackground(COLORS.input).setFontWeight('bold').setBorder(true, true, true, true, false, false, '#f6b26b', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    refs.push(a1_(L.PICK, p.col));
  });
  if (name === T.PROFILE || name === T.GAPS) sh.getRange(L.PICK, 1).setValue('Choose a country:');
  // The CHECK line: shows a warning if the dropdown changed but the page was not redrawn
  var key = a1_(L.PICK, L.KEY_COL);
  sh.getRange(L.CHECK, 1).setFormula('=IF(' + refs.join('&"|"&') + '=' + key + ',"","The dropdown changed but the page below was not redrawn yet. Wait 5 seconds, or use menu ' +
    APP.menu + ' > Refresh the page I am looking at.")').setFontColor(COLORS.warn).setFontWeight('bold');
  sh.getRange(L.PICK, L.KEY_COL).setFontColor('#ffffff');
}

// ---------- Charts (created once; pages update their data and titles) ----------
function chartTitleOptions_(b, title) {
  return b.setOption('title', title).setOption('titleTextStyle', COLORS.chartTitle).setOption('legend', { position: 'bottom' });
}
function buildCharts_() {
  var years = dataYears_().length;
  var p = sh_(T.PROFILE);
  p.getCharts().forEach(function (c) { p.removeChart(c); });
  p.insertChart(chartTitleOptions_(p.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(p.getRange(L.CONTENT, L.CHART_COL, BUSINESSES.length + 1, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 560).setOption('height', 320)
    .setOption('hAxis', { minValue: 0, maxValue: 100 }), 'Opportunity score by business').build());
  p.insertChart(chartTitleOptions_(p.newChart().setChartType(Charts.ChartType.LINE)
    .addRange(p.getRange(L.CONTENT, L.CHART_COL + 3, years + 1, 3)).setNumHeaders(1)
    .setPosition(L.CONTENT + 17, L.WIDTH + 2, 0, 0).setOption('width', 560).setOption('height', 320), 'Human Development Index over time').build());

  var r = sh_(T.RANK);
  r.getCharts().forEach(function (c) { r.removeChart(c); });
  r.insertChart(chartTitleOptions_(r.newChart().setChartType(Charts.ChartType.BAR)
    .addRange(r.getRange(L.CONTENT, L.CHART_COL, 16, 2)).setNumHeaders(1)
    .setPosition(L.CONTENT, L.WIDTH + 2, 0, 0).setOption('width', 560).setOption('height', 480)
    .setOption('hAxis', { minValue: 0, maxValue: 100 }), 'Top 15 countries').build());

  var t = sh_(T.TRENDS);
  t.getCharts().forEach(function (c) { t.removeChart(c); });
  t.insertChart(chartTitleOptions_(t.newChart().setChartType(Charts.ChartType.LINE)
    .addRange(t.getRange(L.CONTENT + 2, 1, years + 1, 6)).setNumHeaders(1)
    .setPosition(L.CONTENT, 7, 0, 0).setOption('width', 760).setOption('height', 440), 'Trend').build());
}

/** Changes a chart title (and keeps the rest). */
function setChartTitle_(sh, index, title) {
  var charts = sh.getCharts();
  if (!charts[index]) return;
  sh.updateChart(charts[index].modify().setOption('title', title).build());
}

// ---------- Settings, Reference, Log ----------
function buildSettings_(sh, fresh) {
  var keep = {};
  if (!fresh && sh.getLastRow() > L.CONTENT) {
    sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 2).getValues().forEach(function (r) { keep[r[0]] = r[1]; });
  }
  var rows = SETTINGS_DEFAULTS.map(function (s) { return [s[0], s[0] in keep ? keep[s[0]] : s[1], s[2]]; });
  rows.push(['LAST_DOWNLOAD', keep.LAST_DOWNLOAD || '', 'Filled in automatically: when real data was last downloaded.']);
  rows.push(['VERSION', APP.version, 'Filled in automatically: version of the code that built this workbook.']);
  writeTable_(sh, ['Setting', 'Value (you may change the yellow cells)', 'What it means'], rows);
  sh.getRange(L.CONTENT + 1, 2, SETTINGS_DEFAULTS.length - 1, 1).setBackground(COLORS.input);
  // the target region is chosen from a list
  var tr = SETTINGS_DEFAULTS.map(function (x) { return x[0]; }).indexOf('TARGET_REGION');
  sh.getRange(L.CONTENT + 1 + tr, 2).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(BENCH_REGIONS.map(function (r) { return r.name; }), true).setAllowInvalid(false).build());
  sh.setColumnWidth(2, 220); sh.setColumnWidth(3, 700);
  sh.getRange(L.CONTENT + 1, 3, rows.length, 1).setWrap(true);
}

function buildReference_(sh, fresh) {
  var keep = {};
  if (!fresh && sh.getLastRow() > L.CONTENT) {
    sh.getRange(L.CONTENT + 1, 1, sh.getLastRow() - L.CONTENT, 9).getValues().forEach(function (r) { if (r[0]) keep[r[0]] = r; });
  }
  var rows = COUNTRIES.map(function (c) {
    if (keep[c[0]]) return keep[c[0]];
    return [c[0], c[1], c[3], c[4] ? 'Yes' : 'No', c[5], c[6], c[7], c[8], ''];
  });
  writeTable_(sh, ['ISO3', 'Country', 'Sub-region', 'Landlocked', 'Regional groups (check current status)', 'Currency',
    'Investment promotion agency (verify)', 'Food / standards regulator (verify)', 'Your notes'], rows);
  sh.getRange(L.CONTENT + 1, 2, rows.length, 8).setBackground(COLORS.input);
  sh.getRange(L.CONTENT + 1, 1, rows.length, 9).setWrap(true).setVerticalAlignment('top');
  [70, 170, 90, 90, 230, 80, 280, 280, 250].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
}

function buildLog_(sh, fresh) {
  if (fresh || sh.getLastRow() < L.CONTENT || sh.getRange(L.CONTENT, 1).getValue() !== 'Time') {
    writeTable_(sh, ['Time', 'Job', 'Message'], []);
    sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 90); sh.setColumnWidth(3, 900);
  }
}

/** Weights tab. reset = true writes the defaults; otherwise keeps the user's numbers and adds anything new. */
function writeWeightsTab_(reset) {
  var sh = sh_(T.WEIGHTS);
  var old = reset ? null : readWeights_();
  var width = 5 + BUSINESSES.length;
  ensureSize_(sh, sh.getMaxRows(), Math.max(width, L.KEY_COL));
  var C = new Canvas_(sh, L.CONTENT, width);
  C.text('PART A - PILLAR WEIGHTS: how much each of the five questions counts for each business (percent; they do not need to add up to 100, the sheet rescales them).', 'h2', 260);
  var hr = C.line(['Business ID', 'Business'].concat(PILLARS.map(function (p) { return p.name; })).concat(['Sum']), 'head');
  BUSINESSES.forEach(function (b) {
    var w = old ? old.pillar[b.id] : DEFAULT_PILLAR_WEIGHTS[b.id];
    var r = C.line([b.id, b.name].concat(PILLARS.map(function (p) { return w[p.id]; })));
    C.style('input', r, 3, 1, 5);
  });
  C.blank();
  C.text('PART B - INDICATOR WEIGHTS: 0 = not used, 1 = minor, 3 = important, 5 = very important. Direction tells whether a higher number helps or hurts the business case.', 'h2', 260);
  C.line(['Indicator ID', 'Indicator', 'Pillar', 'Direction'].concat(BUSINESSES.map(function (b) { return b.short; })).concat(['What it measures']), 'head');
  PILLARS.forEach(function (p) {
    scoredIndicators_().forEach(function (ind) {
      if (ind.pillar !== p.id) return;
      var w = old && old.ind[ind.id] ? old.ind[ind.id] : BUSINESSES.map(function (b, bi) { return defaultWeight_(ind, b, bi); });
      var r = C.line([ind.id, ind.name, p.name, ind.dir > 0 ? 'Higher = better' : 'Lower = better'].concat(w).concat([ind.meaning]));
      C.style('input', r, 5, 1, BUSINESSES.length);
    });
  });
  C.flush(width);
  sh.setColumnWidth(1, 90); sh.setColumnWidth(2, 260); sh.setColumnWidth(3, 150); sh.setColumnWidth(4, 110);
  for (var c = 5; c < width; c++) sh.setColumnWidth(c, 78);
  sh.setColumnWidth(width, 420);
  // a live Sum column for the pillar table
  for (var k = 0; k < BUSINESSES.length; k++) {
    var row = hr + 1 + k;
    sh.getRange(row, 8).setFormula('=SUM(C' + row + ':G' + row + ')');
  }
  setWeightsStale_(false);
}
// =====================================================================================
// TEXTS: explanation boxes, the Start_Here guide and the Investor_Checklist
// =====================================================================================

function BOXES_() {
  var b = {};
  b[T.START] = { title: 'Start here - ' + APP.name,
    what: 'A guide to this workbook: what it measures, the five questions behind every score, how to use each tab, and where the data comes from.',
    how: 'Read the "How to use it in 5 steps" part first. Green tabs are results, orange tabs are things you can change, grey tabs hold the data, red is the audit.',
    say: '"For each African country we score ' + BUSINESSES.length + ' basic-needs businesses on need, unmet gap, ability to pay, stability and ease of operating, using public data from the World Bank, the UN and FAO."',
    watch: 'This is a screening tool. It tells you where to look closer, not where to invest. Always finish with on-the-ground research (Investor_Checklist).' };
  b[T.PROFILE] = { title: 'Country profile - everything about one country',
    what: 'For the country you choose: key facts, a score for each of the ' + BUSINESSES.length + ' businesses, a plain-language verdict, red and green flags, every indicator with its Africa rank, where the food comes from (made locally or imported, and from which countries), how much more people could eat (room to grow), a 20-year trend, and the local contacts to research next.',
    how: 'Scores run 0-100. 50 = typical for Africa, 67+ = strong (green), under 34 = weak (red). Rank 1 = most favourable of the 54 countries. Confidence shows how much of the data exists. Charts are to the right of the page.',
    say: '"In this country, the strongest case is the business at the top of section B. The suggested model column tells us whether to go premium or mass market, and section D lists the risks we must check."',
    watch: 'National averages hide big differences between the capital and rural areas. Old data (marked "old") and low Confidence mean you must verify locally. HIGH RISK means stability is very poor (war, inflation, currency).' };
  b[T.RANK] = { title: 'Business ranking - best countries for one business',
    what: 'All 54 countries ranked for the business you choose, with the five pillar scores, confidence, risk flag, suggested business model and the size of the current import bill.',
    how: 'Read from the top. Compare pillars: a country can rank high because of need and imports but be weak in stability. The chart to the right shows the top 15. Use the Region filter to focus on one part of Africa.',
    say: '"For this business, these are the 3 countries we should research on the ground first, and this is why."',
    watch: 'A high import bill can also mean the government lets cheap imports in on purpose. Check import duties and bans before planning to replace imports.' };
  b[T.MAP] = { title: 'Opportunity map - all countries and all businesses at once',
    what: 'A colour grid: one row per country, one column per business. Green = strong opportunity, red = weak. The last columns show the best business for each country and its risk flag.',
    how: 'Look for green cells in rows without flags (HIGH RISK, CONFLICT, SMALL MARKET). Then open the Country_Profile for those countries.',
    say: '"This map shows at a glance which basic-needs business fits which country."',
    watch: 'Scores are relative to other African countries, not absolute. A 70 means "better than most African countries", not "guaranteed profit".' };
  b[T.COMPARE] = { title: 'Compare - three countries side by side',
    what: 'The business scores and every indicator for up to three countries next to each other, with the Africa median for reference.',
    how: 'Green cells are favourable for business (score 67+), red cells unfavourable (under 34). Compare the lines that matter most for your business.',
    say: '"Country 1 has more need, but Country 2 is more stable and has better logistics."',
    watch: 'Years can differ between countries; check the year columns. Missing data shows as "-".' };
  b[T.GAPS] = { title: 'Gap to target - how far a country is from other regions, and which businesses close the gap',
    what: 'For the country you choose: every indicator next to the median of the target region you choose (South Asia, East Asia, Latin America, the European Union, North America, lower-middle-income countries or the world), the size of each gap in people or tonnes, how such gaps are usually closed, and the businesses that close them.',
    how: 'Section A lists the businesses that close the most gaps, with their opportunity score here. B = gaps that are markets (people lack water, power, protein...). C = gaps with no product to sell (business climate, policy, social goals). D = where the country is already at the target. E = all regions side by side.',
    say: '"Kenya would need about 6 million more people with electricity to reach the South Asian level: that is the market for solar and mini-grids, and solar scores well in Kenya."',
    watch: 'A target is a comparison, not a promise: people only buy more when they can pay. "How many" uses today\'s population. North America is the middle of only two countries. Region figures are on the Targets tab.' };
  b[T.TRENDS] = { title: 'Trends - how a country changed over time',
    what: 'Any indicator for up to three countries from ' + SETTINGS_DEFAULTS[0][1] + ' until today, with the Africa median. Default: the Human Development Index (HDI) for Libya, Kenya and Tunisia.',
    how: 'A rising line is improving or growing; a falling line is getting worse. Libya shows what war does: HDI fell after 2011 while Kenya kept rising.',
    say: '"The level tells us where a country is; the trend tells us where it is going."',
    watch: 'Some indicators are only measured every few years (gaps in the line). Currency and inflation can change very fast; check the latest news.' };
  b[T.CHECKLIST] = { title: 'Investor checklist - what the data cannot tell you',
    what: 'The questions a business person must answer before investing, beyond this workbook: costs, currency, competition, rules, partners, risks and exit.',
    how: 'Use it after the scorecard has narrowed your list to 2-3 countries. Each line says what to check, why it matters and where to find it.',
    say: '"The scorecard tells us where to look; this checklist is our due diligence plan."',
    watch: 'Rules change often (import bans, currency controls, taxes). Always confirm with a local lawyer and accountant.' };
  b[T.WEIGHTS] = { title: 'Weights - decide what matters most to you',
    what: 'How much each pillar counts for each business (Part A), and how much each indicator counts inside its pillar (Part B).',
    how: 'Change the yellow numbers, then use menu > 3. Recalculate scores and pages. Set an indicator to 0 to ignore it. "Reset weights" brings back the defaults.',
    say: '"We gave stability extra weight because we cannot afford currency losses."',
    watch: 'Weights are your judgement, not facts. Different investors (risk-taking or careful) should use different weights.' };
  b[T.IND] = { title: 'Indicators - the dictionary of every number used',
    what: 'Every indicator: what it measures, why a business person cares, which pillar and businesses use it, its source and code, and whether its data loaded.',
    how: 'Status REAL = downloaded, SAMPLE = invented practice data, FAILED = could not be downloaded (left out of the scores).',
    say: '"Every score can be traced back to a public source listed here."',
    watch: 'Some indicators cover few countries or are old (see "Countries with data" and "Typical year").' };
  b[T.REF] = { title: 'Country reference - facts and contacts per country',
    what: 'Sub-region, landlocked or not, regional trade groups, currency, and the investment agency and product regulator to contact.',
    how: 'You may edit yellow cells (for example add agency names or your own notes). Changes are used the next time scores are recalculated.',
    say: '"Kenya is in the EAC and COMESA, so a factory there can also sell to neighbouring markets."',
    watch: 'Agency names and trade-group membership change (for example Mali, Burkina Faso and Niger left ECOWAS in 2025). Verify before relying on them.' };
  b[T.SETTINGS] = { title: 'Settings',
    what: 'Numbers that control the workbook: years of data, the risk rule, the line between high and low scores, and the optional UN Comtrade key.',
    how: 'Change yellow cells only. Then use menu > 3. Recalculate (or 2. Download for data settings).',
    say: '"A country with a stability score under 25 loses 15 points and is marked HIGH RISK."',
    watch: 'Invalid values are replaced by the default and listed on Health_Check.' };
  b[T.HEALTH] = { title: 'Health check - can you trust what you see?',
    what: 'An audit of the workbook: data coverage per indicator and per country, failed downloads, invalid weights or settings, and whether every page is working.',
    how: 'PASS = fine, WARN = usable but check it, FAIL = something must be fixed. Use menu > Run full audit at any time.',
    say: '"The audit shows 50 of 52 indicators loaded; two are missing and were left out of the scores."',
    watch: 'The audit checks the workbook, not the truth of the data. Official statistics can be estimates or old.' };
  b[T.DATA] = { title: 'Data - all downloaded numbers (do not edit)',
    what: 'One block of 54 rows per indicator, one column per year, plus the latest value used for scoring.',
    how: 'Use a filter on "Indicator ID" to see one indicator. "Latest value" is the newest number within the allowed age (Settings).',
    say: '"All numbers are stored here exactly as downloaded."',
    watch: 'Do not type here: the next download overwrites it. Use the Weights and Settings tabs instead.' };
  b[T.TARGETS] = { title: 'Targets - the median of other world regions for every indicator (do not edit)',
    what: 'For each indicator: the middle value of the countries in South Asia, East and South-East Asia, Latin America, the European Union, North America, lower-middle-income countries outside Africa, and the world, using each country\'s newest figure.',
    how: '"Better for people when" says whether a higher or a lower number is the goal ("no target" = population, imports and other context). "Countries counted" is in the same order as the region columns.',
    say: '"In the middle South Asian country 99% of people have electricity; in Kenya it is 76%."',
    watch: 'Filled by menu > 2. Download real data (SAMPLE = invented practice numbers). The regions are lists of countries in the code (BENCH_REGIONS).' };
  b[T.SUPPLIERS] = { title: 'Suppliers - which countries sell each product to each African country (do not edit)',
    what: 'For every country and business: total imports, and the top ' + SUPPLIER_TOP + ' supplier countries with their value in US$, their share of imports, tonnes and price per kg, for the newest year that country reported to UN Comtrade.',
    how: 'Rank 0 is the total from all countries. Filter on "Country" or "Business ID". Country_Profile section F shows the same list for the chosen country.',
    say: '"Kenya buys most of its imported milk powder from Uganda and the Netherlands: those are the suppliers we would compete with, or replace."',
    watch: 'Filled by menu > 2. Download real data. Countries that do not report to UN Comtrade have no rows. Values are what the importing country reported.' };
  b[T.SCORES] = { title: 'Scores - every country and business (calculated, do not edit)',
    what: 'Total, rank, five pillar scores, confidence, risk and suggested model for each of the 54 countries x ' + BUSINESSES.length + ' businesses.',
    how: 'Filter or sort freely to explore; the pages read from this tab.', say: '"These are the raw results behind every page."',
    watch: 'Recalculated each time you change weights and use menu > 3.' };
  b[T.DETAIL] = { title: 'Scores detail - every indicator for every country (calculated)',
    what: 'For each country and indicator: value, year, Africa median, rank, number of countries with data and the 0-100 score.',
    how: 'Score 100 = most favourable for business among African countries with data; 50 = middle.', say: '"This is the evidence behind every pillar score."',
    watch: 'Scores compare African countries with each other only.' };
  b[T.LOG] = { title: 'Log - what the workbook did and when',
    what: 'Builds, downloads, problems and fixes, newest first.', how: 'Look here when a download reports problems.',
    say: '"The log shows the data was refreshed on the 1st of the month."', watch: 'Only the newest 400 lines are kept.' };
  return b;
}

// ---------- Start_Here ----------
function renderStart_() {
  var sh = sh_(T.START);
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  C.text('THE IDEA IN ONE SENTENCE', 'h2');
  C.text('A basic-needs business (water, baby food, dairy, poultry, meat, fish, flour, rice, cooking oil, feed, hygiene products, cooking gas, solar power, building materials, medicines, fertiliser, plastic and textile recycling) succeeds where people NEED it, the need is NOT MET locally, enough customers CAN PAY, the country is STABLE enough to keep your profit, and you CAN OPERATE a factory or farm there. This workbook scores those five things for 54 African countries.');
  C.blank();
  C.text('HOW TO USE IT IN 5 STEPS', 'h2');
  [
    '1. If the red SAMPLE banner is showing, use menu "' + APP.menu + '" > 2. Download real data (10-20 minutes, no key needed). Wait for the message "Done".',
    '2. Opportunity_Map: see all countries and businesses at once. Note the green cells without HIGH RISK.',
    '3. Business_Ranking: choose your business and see the 54 countries in order, with the reasons (pillar scores) and the import bill you could replace.',
    '4. Country_Profile: choose a country for the full story: verdict, flags, the biggest gaps to the target region, every number, where its food comes from and from which countries, room to grow, trend, and who to contact. Use Compare to put 2-3 finalists side by side, Gap_To_Target to see how far the country is from South Asia, Europe or another region (and which businesses close each gap), and Trends to see direction over time.',
    '5. Investor_Checklist: before any decision, answer the questions the data cannot (costs, currency, competition, rules, partners). Change Weights if your priorities differ, then menu > 3. Recalculate.'
  ].forEach(function (t) { C.text(t); });
  C.blank();
  C.text('THE FIVE QUESTIONS (PILLARS) BEHIND EVERY SCORE', 'h2');
  C.line(['Pillar', 'The question it answers', '', '', '', '', 'Examples of indicators used'], 'head');
  PILLARS.forEach(function (p) {
    var ex = scoredIndicators_().filter(function (i) { return i.pillar === p.id; }).slice(0, 5).map(function (i) { return i.name; }).join('; ');
    var r = C.line([p.name, p.q, '', '', '', '', ex], 'wrap');
    C.merge(r, 2, 1, 5); C.merge(r, 7, 1, 8); C.height(r, 42);
  });
  C.blank();
  C.text('THE ' + BUSINESSES.length + ' BUSINESSES', 'h2');
  C.line(['Business', 'Imports counted (HS code)', '', '', 'What to watch', '', '', '', '', '', '', '', '', ''], 'head');
  BUSINESSES.forEach(function (b) {
    var r = C.line([b.name, b.hs, '', '', b.watch], 'wrap');
    C.merge(r, 2, 1, 3); C.merge(r, 5, 1, 10); C.height(r, 48);
  });
  C.blank();
  C.text('HOW THE SCORES WORK', 'h2');
  [
    'Each indicator is ranked across the African countries that have data and turned into a score from 0 (least favourable for the business) to 100 (most favourable). 50 is the middle. Example: low inflation scores high; many deaths from unsafe water score high for the water business because they prove the need.',
    'Each pillar score is the weighted average of its indicators. The total score is the weighted average of the five pillars (weights on the Weights tab), minus points for three warning flags (all adjustable on Settings): HIGH RISK (Stability score under 25, minus 15 points), CONFLICT (political stability score of -1.5 or worse, minus 10) and SMALL MARKET (under 5 million people, minus 10, because a factory there must export to fill its capacity).',
    'Suggested model: if Need and Market-and-pay are both high (55+), go premium/branded. High need but low ability to pay: mass-market, low-price formats (refills, sachets, small packs, institutional buyers). Low need but high pay: a competitive branded market. Both low: weak case.',
    'Confidence: the share of the scoring weight that has real data for that country. Under 60% means many numbers are missing; treat the score with care.',
    'Why HDI is not enough on its own: HDI combines health, education and income, so a low HDI shows big needs but also little money to spend. It also misses risk: Libya\'s HDI is still among the highest in Africa, yet war made it a very risky place to invest. That is why Stability is a separate pillar and the 10-year HDI change is tracked.'
  ].forEach(function (t) { C.text(t); });
  C.blank();
  C.text('WHERE THE DATA COMES FROM (all free, no account needed)', 'h2');
  [
    ['World Bank Open Data (api.worldbank.org)', 'Population, income, poverty, water and sanitation (WHO/UNICEF Joint Monitoring Programme), child nutrition, inflation, exchange rates, electricity, logistics, fisheries, farming. Governance scores come from the Worldwide Governance Indicators.'],
    ['Our World in Data (ourworldindata.org)', 'Human Development Index from the UN Development Programme (UNDP), and food supply per person (milk, meat, chicken, beef, eggs, fish, protein) from the FAO food balance sheets.'],
    ['FAO food balance sheets (bulks-faostat.fao.org)', 'For 10 foods (milk, chicken, eggs, beef, goat and sheep meat, fish, rice, wheat, vegetable oil, maize): tonnes produced, imported and exported, and kg eaten per person, from 2010. From these the workbook calculates the share made in the country and the room to grow. FAO has no figures for some small or war-torn countries.'],
    ['Targets (World Bank and Our World in Data)', 'For the Gap_To_Target page: the newest figure of every country in the world, and the median of each region (South Asia, East and South-East Asia, Latin America and Caribbean, European Union, North America, lower-middle-income countries outside Africa, world). Plastic waste per person: Meijer and others (2021) via Our World in Data.'],
    ['UN Comtrade (comtradeplus.un.org)', 'Imports of each product, as reported by each country, in total and by supplier country (Suppliers tab). Some countries report late or not at all.'],
    ['Country_Reference tab', 'Landlocked status, trade groups, currencies and agencies, typed into this workbook. Check them before relying on them.']
  ].forEach(function (x) { var r = C.line([x[0], x[1]], 'wrap'); C.merge(r, 2, 1, L.WIDTH - 1); C.style('bold', r, 1); C.height(r, 42); });
  C.blank();
  C.text('ABBREVIATIONS', 'h2');
  ABBREVIATIONS.forEach(function (x) { var r = C.line([x[0], x[1]]); C.merge(r, 2, 1, L.WIDTH - 1); C.style('bold', r, 1); });
  C.blank();
  C.text('KEEPING IT UP TO DATE', 'h2');
  [
    'Menu > 2. Download real data refreshes everything, from the start year to today. When a new calendar year begins it adds a column for that year by itself. Or switch on menu > Turn monthly automatic update ON / OFF.',
    'When you receive a new version of the code: open Extensions > Apps Script, replace all the code, save, reload the sheet, then menu > Update workbook to this code version. Your data, weights, settings and notes are kept.',
    'Menu > Run full audit checks that everything works. Version: ' + APP.version + '.'
  ].forEach(function (t) { C.text(t); });
  C.flush();
}

var ABBREVIATIONS = [
  ['AES', 'Alliance of Sahel States (Mali, Burkina Faso, Niger)'], ['AfCFTA', 'African Continental Free Trade Area'],
  ['AMU', 'Arab Maghreb Union'], ['CEMAC', 'Economic and Monetary Community of Central Africa (CFA franc XAF)'],
  ['COMESA', 'Common Market for Eastern and Southern Africa'], ['EAC', 'East African Community'],
  ['ECCAS', 'Economic Community of Central African States'], ['ECOWAS', 'Economic Community of West African States'],
  ['FAO', 'Food and Agriculture Organization of the United Nations'], ['FX', 'Foreign exchange (currency)'],
  ['GDP', 'Gross domestic product: the value of everything a country produces in a year'], ['HDI', 'Human Development Index (UNDP)'],
  ['HS', 'Harmonized System: the world-wide code list for traded products'], ['IGAD', 'Intergovernmental Authority on Development (Horn of Africa)'],
  ['JMP', 'WHO/UNICEF Joint Monitoring Programme for water and sanitation'], ['LPI', 'Logistics Performance Index (World Bank)'],
  ['PET', 'Polyethylene terephthalate: the plastic used for water bottles'], ['PPP', 'Purchasing power parity: incomes adjusted for local prices'],
  ['SACU', 'Southern African Customs Union'], ['SADC', 'Southern African Development Community'],
  ['UHT', 'Ultra-high temperature (long-life) milk'], ['UNDP', 'United Nations Development Programme'],
  ['WAEMU', 'West African Economic and Monetary Union (CFA franc XOF), also called UEMOA'], ['WASH', 'Water, sanitation and hygiene'],
  ['WGI', 'Worldwide Governance Indicators (World Bank)'], ['WHO', 'World Health Organization'],
  ['EPR', 'Extended producer responsibility: laws that make brand owners pay for collecting and recycling their packaging'],
  ['LPG', 'Liquefied petroleum gas (cooking gas in cylinders)'], ['Median', 'The middle value: half of the countries are above it, half below'],
  ['DFC', 'US International Development Finance Corporation (finance and political risk insurance for US investors)'],
  ['MIGA', 'Multilateral Investment Guarantee Agency (World Bank political risk insurance)'],
  ['IFC', 'International Finance Corporation (World Bank lending to private companies)'], ['AfDB', 'African Development Bank']
];

// ---------- Investor_Checklist ----------
var CHECKLIST = [
  ['1. Your costs (unit economics)', [
    ['Electricity price and outages', 'Power is a big cost for water plants, cold rooms and feed mills; outages mean diesel generators or solar.', 'Utility tariff sheets; ask 3 factories nearby how many hours of outage per week.'],
    ['Packaging and inputs', 'PET bottles, caps, cartons, feed (maize, soya) and fingerlings are often imported and priced in dollars.', 'Quotes from 3 suppliers; customs tariff on packaging; local feed mills.'],
    ['Wages and skills', 'You need machine operators, vets, food technologists, drivers.', 'Labour law, minimum wage, local universities and technical colleges.'],
    ['Cost of borrowing', 'Local loans can cost 15-30% a year; dollar loans carry currency risk.', 'Local banks; development lenders (IFC, AfDB, DFC) for cheaper long-term money.']]],
  ['2. Currency and getting money out', [
    ['Can you buy dollars when you need them?', 'Several countries have had dollar shortages that stopped imports of spare parts and packaging.', 'Central bank rules; ask other foreign companies how long it takes to get foreign currency.'],
    ['Can you send profit home?', 'Some countries limit or delay sending dividends abroad.', 'Investment law, double taxation treaty with your home country, a local accountant.'],
    ['How fast does the currency fall?', 'See "Currency loss (5 years)" in this workbook. Price in local money but cost in dollars squeezes margins.', 'IMF country reports; central bank data.']]],
  ['3. Competition and customers', [
    ['Who already sells this, and at what price?', 'Large local brands, cheap imports and the informal sector (unpackaged milk, street water, backyard chickens) set the price you must beat.', 'Visit 20-30 shops, markets and supermarkets; photograph shelves and prices.'],
    ['Which countries supply the imports, and at what landed price?', 'Country_Profile section F lists the top supplier countries and how much of each food is made locally. Imports from a neighbour in the same trade bloc pay little or no duty, which makes them hard to beat.', 'Customs tariff for each supplier country; ask 2-3 importers or clearing agents for landed prices; FAO and UN Comtrade numbers can be 1-3 years old.'],
    ['How do products reach customers?', 'Most food is sold through small kiosks and open markets that need credit and frequent delivery.', 'Talk to wholesalers and distributors; check mobile money use.'],
    ['Who are the big buyers?', 'Hospitals, schools, hotels, mines, aid agencies and the army buy in bulk and pay more reliably.', 'Government tenders; aid agency procurement (UNICEF, World Food Programme).']]],
  ['4. Rules, licences and protection', [
    ['Product registration and standards', 'Food and water need certification (for example KEBS in Kenya, NAFDAC in Nigeria); it can take 3-18 months.', 'Food and standards regulator (Country_Reference tab).'],
    ['Import duties, bans and local content', 'Some countries ban or heavily tax imports of frozen chicken, fish or milk powder to protect local farms. That helps a local producer but can change.', 'Customs tariff (HS code); AfCFTA tariff schedules; ministry of trade.'],
    ['Incentives', 'Tax holidays, duty-free machinery, special economic zones.', 'National investment promotion agency (Country_Reference tab).'],
    ['Special product rules', 'Baby formula marketing is restricted (WHO Code); halal certification for meat in Muslim markets; plastic and packaging laws for bottles; veterinary rules for meat and dairy.', 'Ministry of Health; veterinary department; environment agency.']]],
  ['5. Land, water and nature', [
    ['Land and title', 'Secure title is needed for a factory or farm and for bank loans; customary land can be disputed.', 'Land registry; a local lawyer; industrial parks with serviced plots.'],
    ['Water source and permits', 'A water plant needs a borehole permit and stable groundwater; livestock and fish farms need water too.', 'Water resources authority; hydrogeological survey; laboratory tests.'],
    ['Climate risk', 'Droughts kill cattle and dry up milk; floods cut roads.', 'National meteorological service; history of droughts in the region.']]],
  ['6. Safety and politics', [
    ['Conflict areas inside the country', 'A stable capital can sit next to unsafe regions (the national score hides this).', 'Your embassy travel advice; local security firms.'],
    ['Elections and policy changes', 'Elections can bring unrest, new taxes or currency moves.', 'Election calendar; recent policy news.'],
    ['Political risk insurance', 'Covers expropriation, war and inability to convert currency.', 'MIGA (World Bank), DFC (for US investors), private insurers.']]],
  ['7. Partners and exit', [
    ['Local partner', 'A trusted local partner knows suppliers, officials and customers; check them carefully.', 'References, court records, other foreign investors.'],
    ['Regional market', 'A factory in one country can serve neighbours duty-free inside a trade group (EAC, ECOWAS, SADC, COMESA).', 'Country_Reference tab; AfCFTA rules of origin.'],
    ['Exit', 'Who could buy your business later (a larger food group, an investment fund)?', 'Recent food and beverage deals in the region.']]],
  ['8. Proof on the ground (from the Market Entry guide, Part 1)', [
    ['Clinics and pharmacies', 'Ask nurses about the most common illnesses (diarrhoea, typhoid) and pharmacists about weekly sales of oral rehydration salts.', '5-10 interviews in the target city.'],
    ['Laboratory tests', 'Test tap, well and river water for E. coli, heavy metals and dissolved solids.', 'A university or private laboratory.'],
    ['Shopkeeper interviews', 'Which brands sell out? What do customers complain about? Are deliveries reliable?', '20-30 shops, kiosks and wholesalers.']]]
];

function renderChecklist_() {
  var sh = sh_(T.CHECKLIST);
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  C.text('Tick the "Done" column as you go. A business person usually checks all of these before signing anything.', 'note');
  CHECKLIST.forEach(function (sec) {
    C.blank();
    C.text(sec[0], 'h2');
    var h = C.line(['What to check', 'Why it matters', '', '', '', '', 'Where to find out', '', '', '', '', 'Done?', 'Notes'], 'head');
    C.merge(h, 2, 1, 5); C.merge(h, 7, 1, 5);
    sec[1].forEach(function (it) {
      var r = C.line([it[0], it[1], '', '', '', '', it[2], '', '', '', '', '', ''], 'wrap');
      C.merge(r, 2, 1, 5); C.merge(r, 7, 1, 5); C.style('bold', r, 1); C.style('input', r, 12, 1, 2);
      C.height(r, Math.min(110, 21 * Math.max(2, Math.ceil(Math.max(it[1].length, it[2].length) / 70))));
    });
  });
  // keep the user's ticks and notes if the checklist is redrawn
  var keep = {};
  if (sh.getLastRow() > L.CONTENT) {
    sh.getRange(L.CONTENT, 1, sh.getLastRow() - L.CONTENT + 1, 13).getValues().forEach(function (r) { if (r[0] && (r[11] || r[12])) keep[r[0]] = [r[11], r[12]]; });
  }
  C.rows.forEach(function (row) { if (keep[row[0]]) { row[11] = keep[row[0]][0]; row[12] = keep[row[0]][1]; } });
  C.flush();
}
// =====================================================================================
// GAP TO TARGET: how far a country is from the median of another region, how such gaps are
// usually closed, and which of the businesses close them. A gap is a market that is not served yet.
// Targets never change the scores (they are context, like a second ruler).
// =====================================================================================

/** The target of an indicator for a region (the 3- and 5-year averages use the single-year figure). */
function targetValue_(R, id, regId) {
  var p = playbook_(id), src = (p && p.from) || id;
  var t = R.targets && R.targets.byId[src];
  return t && isNum_(t.vals[regId]) ? t.vals[regId] : null;
}

/** Everything about one gap: value, target, gap, behind or not, and how big it is in people or tonnes. */
function gapInfo_(R, iso, ind, regId) {
  var p = playbook_(ind.id);
  var cell = cellOf_(R, iso, ind.id);
  var t = targetValue_(R, ind.id, regId);
  var g = { ind: ind, p: p, v: cell.v, y: cell.y, target: t, gap: null, behind: false, rel: 0, size: '' };
  if (!p || !isNum_(cell.v) || !isNum_(t)) return g;
  g.gap = t - cell.v;
  var scale = ind.unit.indexOf('-2.5') >= 0 ? 5 : Math.max(Math.abs(t), Math.abs(cell.v), 1e-9);
  g.rel = Math.abs(g.gap) / scale;
  g.behind = p.good * g.gap > 0 && g.rel >= 0.02; // less than 2% away counts as "at the target"
  if (g.behind) g.size = gapSize_(R, iso, p, Math.abs(g.gap));
  return g;
}

/** "25.3 million more people", "1,200 fewer deaths a year", "45 thousand tonnes more a year". */
function gapSize_(R, iso, p, d) {
  var v = function (id) { return cellOf_(R, iso, id).v; };
  var pop = v('POP'), births = v('BIRTHS'), urb = v('URB'), kids = v('KIDS'), ha = v('ARABLE');
  var mf = p.good > 0 ? 'more' : 'fewer';
  if (!isNum_(pop)) return '';
  switch (p.size) {
    case 'pop': return count_(d / 100 * pop) + ' ' + mf + ' people';
    case 'rural': return isNum_(urb) ? count_(d / 100 * pop * (1 - urb / 100)) + ' ' + mf + ' rural people' : '';
    case 'urban': return isNum_(urb) ? count_(d / 100 * pop * urb / 100) + ' ' + mf + ' town dwellers' : '';
    case 'adults': return count_(d / 100 * pop * (1 - (isNum_(kids) ? kids : 40) / 100)) + ' ' + mf + ' adults';
    case 'under5': return isNum_(births) ? count_(d / 100 * births * 5) + ' ' + mf + ' young children' : '';
    case 'babies': return isNum_(births) ? count_(d / 100 * births / 2) + ' ' + mf + ' babies' : '';
    case 'deaths5': return count_(d * pop / 1e5) + ' fewer deaths a year';
    case 'births': return isNum_(births) ? count_(d * births / 1000) + ' fewer child deaths a year' : '';
    case 'cases': return count_(d * pop / 1000) + ' fewer cases a year';
    case 'kg': return fmtTonnes_(d * pop / 1000) + (p.good > 0 ? ' more a year' : ' a year to collect and treat');
    case 'per100': return count_(d * pop / 100) + ' more subscriptions';
    case 'usd': return money_(d * pop) + ' more a year';
    case 'ha': return isNum_(ha) ? fmtTonnes_(d * ha / 1000) + ' more a year' : '';
  }
  return '';
}
function count_(n) {
  n = Math.round(n);
  return n >= 1e6 ? (n / 1e6).toFixed(1) + ' million' : (n >= 1e4 ? Math.round(n / 1e3).toLocaleString('en-US') + ' thousand' : n.toLocaleString('en-US'));
}
/** "+46.0 points", "-12.5" (units ending in % are points). */
function gapText_(g) {
  if (!isNum_(g.gap)) return '-';
  var s = (g.gap > 0 ? '+' : '-') + fmtVal_(Math.abs(g.gap), g.ind);
  return g.ind.unit.indexOf('%') === 0 ? s + ' points' : s;
}
function bizScores_(R, iso, ids) {
  return ids.map(function (id) {
    var b = bizById_(id), x = R.biz[iso][id];
    return b.short + (x ? ' (' + Math.round(x.total) + ')' : '');
  }).join(', ');
}
/** True if the Targets tab holds any figures (sample or real). */
function hasTargets_(R) {
  return Object.keys((R.targets || {}).byId || {}).some(function (id) {
    var t = R.targets.byId[id];
    return BENCH_REGIONS.some(function (reg) { return isNum_(t.vals[reg.id]); });
  });
}
/** All gaps of a country against one region, split into business opportunities, business-climate gaps and strengths. */
function gapsFor_(R, iso, regId) {
  var all = INDICATORS.filter(function (ind) { return playbook_(ind.id); }).map(function (ind) { return gapInfo_(R, iso, ind, regId); });
  var known = all.filter(function (g) { return isNum_(g.v) && isNum_(g.target); });
  var byRel = function (a, b) { return b.rel - a.rel; };
  return {
    known: known,
    opp: known.filter(function (g) { return g.behind && g.p.biz.length; }).sort(byRel),
    climate: known.filter(function (g) { return g.behind && !g.p.biz.length; }).sort(byRel),
    ahead: known.filter(function (g) { return !g.behind; }).sort(function (a, b) { return a.ind.name < b.ind.name ? -1 : 1; })
  };
}
/** Businesses ranked by how many gaps they help close (then by their score in the country). */
function gapBusinesses_(R, iso, opp) {
  var map = {};
  opp.forEach(function (g) { g.p.biz.forEach(function (id) { (map[id] = map[id] || []).push(g.ind.name); }); });
  return Object.keys(map).map(function (id) { return { b: bizById_(id), x: R.biz[iso][id], gaps: map[id] }; })
    .sort(function (a, b) { return (b.gaps.length - a.gaps.length) || ((b.x ? b.x.total : 0) - (a.x ? a.x.total : 0)); });
}

function renderGaps_(R) {
  var sh = sh_(T.GAPS);
  if (!R) { noResults_(sh); return; }
  var pv = pickerValues_(sh);
  var c = countryByName_(R.countries, pv[0]);
  var reg = benchByName_(pv[1]) || R.target || BENCH_REGIONS[0];
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!c) { C.flush(); setNow_(sh, 'Please choose a country from the dropdown list in cell B8.', false); return; }
  if (!hasTargets_(R)) {
    C.text('There are no region figures yet. Use menu "' + APP.menu + '" > 2. Download real data (or 1. Build workbook for practice numbers).', 'redtext');
    C.flush(); setNow_(sh, 'no region figures on the Targets tab yet.', false); return;
  }
  var iso = c.iso, tn = reg.name + ' median (target)';
  var G = gapsFor_(R, iso, reg.id);

  C.text(c.name.toUpperCase() + ' COMPARED WITH ' + reg.name.toUpperCase() + ': ' + reg.why, 'h2', 120);
  C.text('Target = the middle country of ' + reg.name + ' (half of its countries are above, half below), using each country\'s newest figure. ' +
    'A gap is the distance to that level. Where a gap means people lack something, it is a market not yet served: the businesses listed close it. ' +
    'The scores do not change; the targets are a second ruler next to the Africa median.', 'note', 120);

  // ---- A. Businesses that close the most gaps ----
  C.blank();
  C.text('A. BUSINESSES THAT CLOSE THE MOST GAPS IN ' + c.name.toUpperCase(), 'h2');
  var gb = gapBusinesses_(R, iso, G.opp);
  if (!gb.length) C.text(c.name + ' is at or above the ' + reg.name + ' level on every indicator with a business answer. Try a richer target region.', 'note');
  else {
    var h = C.line(['Business', 'Gaps it helps close', 'Opportunity score here', 'Rank in Africa', 'Which gaps']);
    C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 5, 1, L.WIDTH - 4);
    gb.forEach(function (z) {
      var r = C.line([z.b.name, z.gaps.length, z.x ? z.x.total : '-', z.x ? z.x.rank + ' of 54' : '-', z.gaps.join('; ')]);
      C.merge(r, 5, 1, L.WIDTH - 4); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34); C.fmt('score', r, 3);
      if (z.x) C.style(scoreBand_(z.x.total), r, 3);
    });
    C.text('Read it together: a business that closes many gaps AND has a high opportunity score is the strongest case. A big gap with a low score means the need is there but stability, buying power or operating conditions are weak.', 'note', 120);
  }

  // ---- B. Gaps that are business opportunities ----
  var gapTable = function (list, withBiz) {
    var head = ['Indicator (unit)', c.name, 'Year', 'Africa median', tn, 'Gap to target', 'How many (at the target level)', 'How the gap is usually closed'];
    if (withBiz) head.push('', '', '', 'Businesses that close it (score here)');
    var hh = C.line(head);
    C.style('head', hh, 1, 1, L.WIDTH); C.height(hh, 48);
    if (withBiz) { C.merge(hh, 8, 1, 4); C.merge(hh, 12, 1, 3); } else C.merge(hh, 8, 1, L.WIDTH - 7);
    list.forEach(function (g) {
      var row = [g.ind.name + ' (' + g.ind.unit + ')', g.v, g.y || '-', isNum_(R.med[g.ind.id]) ? R.med[g.ind.id] : '-', g.target, gapText_(g), g.size || '-', g.p.how];
      if (withBiz) row.push('', '', '', bizScores_(R, iso, g.p.biz));
      var r = C.line(row);
      if (withBiz) { C.merge(r, 8, 1, 4); C.merge(r, 12, 1, 3); } else C.merge(r, 8, 1, L.WIDTH - 7);
      C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 62);
      C.fmt(g.ind.fmt, r, 2); C.fmt(g.ind.fmt, r, 4, 1, 2); C.fmt('text', r, 3);
      C.style(g.rel >= 0.5 ? 'green' : (g.rel >= 0.2 ? 'amber' : 'grey'), r, 6);
    });
  };
  C.blank();
  C.text('B. GAPS THAT ARE BUSINESS OPPORTUNITIES (biggest gap first)', 'h2');
  if (!G.opp.length) C.text('None: ' + c.name + ' is at or above the ' + reg.name + ' level wherever the data allows.', 'note');
  else {
    gapTable(G.opp, true);
    C.text('Gap colour: green = more than half of the way still to go, amber = a fifth to a half, grey = small. "How many" turns the gap into customers or tonnes with today\'s population; it is a size, not a forecast.', 'note', 120);
  }

  // ---- C. Business-climate gaps ----
  C.blank();
  C.text('C. GAPS WITH NO PRODUCT TO SELL (business climate, policy and social goals: risks and context to know)', 'h2');
  if (!G.climate.length) C.text('None: at or above the ' + reg.name + ' level wherever the data allows.', 'note');
  else gapTable(G.climate, false);

  // ---- D. Where the country is already at or above the target ----
  C.blank();
  C.text('D. WHERE ' + c.name.toUpperCase() + ' ALREADY MATCHES OR BEATS ' + reg.name.toUpperCase(), 'h2');
  if (!G.ahead.length) C.text('Nowhere yet.', 'note');
  else {
    var ha = C.line(['Indicator (unit)', c.name, 'Year', 'Africa median', tn, 'Difference', 'Why it matters']);
    C.style('head', ha, 1, 1, L.WIDTH); C.merge(ha, 7, 1, L.WIDTH - 6); C.height(ha, 34);
    G.ahead.forEach(function (g) {
      var r = C.line([g.ind.name + ' (' + g.ind.unit + ')', g.v, g.y || '-', isNum_(R.med[g.ind.id]) ? R.med[g.ind.id] : '-', g.target, gapText_(g), g.ind.why]);
      C.merge(r, 7, 1, L.WIDTH - 6); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34);
      C.fmt(g.ind.fmt, r, 2); C.fmt(g.ind.fmt, r, 4, 1, 2); C.fmt('text', r, 3); C.style('green', r, 2);
    });
  }

  // ---- E. All regions side by side ----
  C.blank();
  C.text('E. ALL REGIONS SIDE BY SIDE (median of each region; ' + c.name + ' and the Africa median for comparison)', 'h2');
  var he = C.line(['Indicator (unit)', c.name, 'Africa median'].concat(BENCH_REGIONS.map(function (x) { return x.name; })).concat(['Better for people when', 'Region data']));
  C.style('head', he, 1, 1, L.WIDTH); C.height(he, 62);
  benchIndicators_().forEach(function (ind) {
    var t = R.targets.byId[ind.id] || emptyTarget_();
    var cell = cellOf_(R, iso, ind.id);
    var r = C.line([ind.name + ' (' + ind.unit + ')', isNum_(cell.v) ? cell.v : '-', isNum_(R.med[ind.id]) ? R.med[ind.id] : '-']
      .concat(BENCH_REGIONS.map(function (x) { return isNum_(t.vals[x.id]) ? t.vals[x.id] : '-'; }))
      .concat([betterWhen_(ind.id), t.data || '-']));
    C.style('wrap', r, 1); C.fmt(ind.fmt, r, 2, 1, 2 + BENCH_REGIONS.length);
    var ri = BENCH_REGIONS.indexOf(reg);
    if (ri >= 0) C.style('amber', r, 4 + ri);
  });
  C.text('Countries counted and years used for each region are on the Targets tab. North America is the middle of only two countries (USA and Canada).', 'note', 120);
  C.flush();
  var best = gb.slice(0, 3).map(function (z) { return z.b.short + ' (' + z.gaps.length + ')'; }).join(', ');
  setNow_(sh, c.name + ' vs ' + reg.name + ': behind on ' + (G.opp.length + G.climate.length) + ' of ' + G.known.length + ' indicators with a target; ' +
    G.opp.length + ' of these gaps are business opportunities. ' + (best ? 'Businesses that close the most gaps: ' + best + '.' : ''));
}

/** Short version for the Country_Profile: the biggest opportunity gaps against the target region in Settings. */
function renderProfileGaps_(C, R, c) {
  var reg = R.target || BENCH_REGIONS[0];
  C.text('D2. BIGGEST GAPS TO THE TARGET (' + reg.name + ' median, set in Settings) = BUSINESS OPPORTUNITIES', 'h2');
  if (!hasTargets_(R)) { C.text('Region targets appear after menu > 2. Download real data.', 'note'); return; }
  var G = gapsFor_(R, c.iso, reg.id);
  if (!G.opp.length) { C.text(c.name + ' is at or above the ' + reg.name + ' level wherever the data allows. See the Gap_To_Target tab to compare with other regions.', 'note'); return; }
  G.opp.slice(0, 6).forEach(function (g, i) {
    C.text((i + 1) + '. ' + g.ind.name + ': ' + fmtWithUnit_(g.v, g.ind) + ' here, ' + fmtWithUnit_(g.target, g.ind) + ' in ' + reg.name +
      (g.size ? ' (' + g.size + ' at that level)' : '') + '. How it is closed: ' + g.p.how + ' Businesses: ' + bizScores_(R, c.iso, g.p.biz) + '.', null, 140);
  });
  C.text('All gaps, the business-climate gaps and every region side by side: Gap_To_Target tab. Numbers in brackets after a business = its opportunity score here.', 'note');
}
// =====================================================================================
// DRAWING THE PAGES
// =====================================================================================

// Pages drawn after every calculation, each in its own background step (see recalcSteps_).
var RENDER_PAGES = ['banners', T.PROFILE, T.RANK, T.MAP, T.COMPARE, T.GAPS, T.TRENDS, T.IND, T.START];
function renderOne_(page) {
  if (page === 'banners') { writeAllBanners_(); return; }
  if (page === T.TRENDS) { renderTrends_(); return; }
  if (page === T.START) { renderStart_(); return; }
  var R = readResults_();
  if (page === T.PROFILE) renderProfile_(R);
  else if (page === T.RANK) renderRanking_(R);
  else if (page === T.MAP) renderMap_(R);
  else if (page === T.COMPARE) renderCompare_(R);
  else if (page === T.GAPS) renderGaps_(R);
  else if (page === T.IND) renderIndicators_(R);
}
/** All pages at once (kept for jobs saved by older versions; new jobs draw one page per step). */
function renderAll_() { RENDER_PAGES.forEach(renderOne_); }

/** Redraws one page (used by the dropdowns and the "Refresh" menu). Returns false if the tab has no picker. */
function renderPage_(name) {
  var map = {};
  map[T.PROFILE] = function () { renderProfile_(readResults_()); };
  map[T.RANK] = function () { renderRanking_(readResults_()); };
  map[T.MAP] = function () { renderMap_(readResults_()); };
  map[T.COMPARE] = function () { renderCompare_(readResults_()); };
  map[T.GAPS] = function () { renderGaps_(readResults_()); };
  map[T.TRENDS] = function () { renderTrends_(); };
  map[T.IND] = function () { renderIndicators_(readResults_()); };
  if (!map[name]) return false;
  map[name]();
  return true;
}

/** The green NOW SHOWING line, and the hidden copy of the picker values used by the CHECK line. */
function setNow_(sh, text, ok) {
  var r = sh.getRange(L.NOW, 1, 1, L.WIDTH);
  r.breakApart(); r.merge();
  r.getCell(1, 1).setValue((ok === false ? 'NOTHING TO SHOW: ' : 'NOW SHOWING: ') + text)
    .setFontColor(ok === false ? COLORS.warn : COLORS.now).setFontWeight('bold').setWrap(true);
  sh.getRange(L.PICK, L.KEY_COL).setValue(pickerValues_(sh).join('|')).setFontColor('#ffffff');
}

function noResults_(sh) {
  setNow_(sh, 'there are no scores yet. Use menu "' + APP.menu + '" > 1. Build workbook, or 3. Recalculate.', false);
}

/** One indicator for all countries straight from the Data tab: {years:[], byIso:{iso:{year:value}}}. */
function readSeriesBlock_(id) {
  var sh = sh_(T.DATA), head = L.CONTENT;
  var n = sh.getLastRow() - head;
  var out = { years: [], byIso: {} };
  if (n <= 0) return out;
  var ids = sh.getRange(head + 1, 3, n, 1).getValues();
  var first = -1, last = -1;
  for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) { if (first < 0) first = i; last = i; }
  if (first < 0) return out;
  var width = sh.getLastColumn();
  var header = sh.getRange(head, 1, 1, width).getValues()[0];
  var rows = sh.getRange(head + 1 + first, 1, last - first + 1, width).getValues();
  var cols = [];
  for (var c = DATA_FIXED_COLS; c < header.length; c++) if (header[c] !== '') cols.push([Number(header[c]), c]);
  cols.sort(function (a, b) { return a[0] - b[0]; });
  out.years = cols.map(function (x) { return x[0]; });
  rows.forEach(function (r) {
    var s = {};
    cols.forEach(function (x) { var v = toNum_(r[x[1]]); if (v !== null) s[x[0]] = v; });
    out.byIso[r[0]] = s;
  });
  return out;
}

function cellOf_(R, iso, id) { return (R.val[iso] && R.val[iso][id]) || { v: null, y: '', score: null, rank: null }; }
function rankText_(R, iso, id) { var c = cellOf_(R, iso, id); return isNum_(c.rank) ? c.rank + ' of ' + R.n[id] : '-'; }
function readingText_(ind, cell) {
  if (ind.dir === 0) return 'context only';
  if (!isNum_(cell.score)) return isNum_(cell.v) ? 'not scored' : 'no data';
  return cell.score >= 67 ? 'favourable' : (cell.score >= 34 ? 'typical' : 'unfavourable');
}

/** "why" sentence parts for one business: strongest and weakest drivers. */
function drivers_(R, iso, x) {
  var list = (x.contrib || []).map(function (it) { return { id: it.id, score: it.score, impact: it.share * (it.score - 50) }; });
  var pos = list.filter(function (a) { return a.impact > 0; }).sort(function (a, b) { return b.impact - a.impact; }).slice(0, 3);
  var neg = list.filter(function (a) { return a.impact < 0; }).sort(function (a, b) { return a.impact - b.impact; }).slice(0, 3);
  var say = function (a) {
    var ind = indById_(a.id), c = cellOf_(R, iso, a.id);
    return ind.name + ' (' + fmtWithUnit_(c.v, ind) + ', better for business than ' + Math.round(a.score) + '% of African countries)';
  };
  return { strengths: pos.map(say), weaknesses: neg.map(say) };
}

// =====================================================================================
// COUNTRY PROFILE
// =====================================================================================
var PROFILE_FACTS = ['POP', 'URB', 'URBG', 'GDPPC', 'HHC', 'POV', 'REMIT', 'HDI', 'HDICHG', 'LIFE', 'INFL3', 'FXDEP5', 'PV', 'RL', 'FDI', 'TARIFF', 'ELEC', 'LPI', 'MOB', 'NET', 'ACCT'];

function renderProfile_(R) {
  var sh = sh_(T.PROFILE);
  if (!R) { noResults_(sh); return; }
  var name = pickerValues_(sh)[0];
  var c = countryByName_(R.countries, name);
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!c) { C.flush(); setNow_(sh, 'Please choose a country from the dropdown list in cell B8.', false); return; }
  var iso = c.iso, S = R.settings;
  var bizRows = BUSINESSES.map(function (b) { return { b: b, x: R.biz[iso][b.id] }; }).filter(function (z) { return z.x; })
    .sort(function (a, b) { return b.x.total - a.x.total; });

  // ---- A. Key facts ----
  C.text('A. KEY FACTS - ' + c.name.toUpperCase() + ' (' + c.region + ' Africa, ' + (c.landlocked ? 'landlocked' : 'has a sea coast') + ', currency ' + c.currency + ')', 'h2');
  var reg = R.target || BENCH_REGIONS[0];
  var h = C.line(['Fact', 'Value', 'Year', 'Africa median', reg.name + ' median (target)', 'Rank in Africa', 'What it means for a business']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 7, 1, L.WIDTH - 6); C.height(h, 34);
  PROFILE_FACTS.forEach(function (id) {
    var ind = indById_(id), cell = cellOf_(R, iso, id), tv = targetValue_(R, id, reg.id);
    var r = C.line([ind.name + ' (' + ind.unit + ')', isNum_(cell.v) ? cell.v : 'no data', cell.y || '-', isNum_(R.med[id]) ? R.med[id] : '-',
      isNum_(tv) ? tv : '-', rankText_(R, iso, id), ind.why]);
    C.merge(r, 7, 1, L.WIDTH - 6); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 34);
    C.fmt(ind.fmt, r, 2); C.fmt(ind.fmt, r, 4, 1, 2);
    if (isNum_(cell.score)) C.style(scoreBand_(cell.score), r, 2);
  });

  // ---- B. Business scores ----
  C.blank();
  C.text('B. OPPORTUNITY SCORES FOR ' + BUSINESSES.length + ' BUSINESSES (0-100, best first; rank 1 = best of 54 countries)', 'h2');
  h = C.line(['Business', 'Total score', 'Rank in Africa', 'Need', 'Gap', 'Market and pay', 'Stability', 'Operating', 'Confidence %', 'Flags', 'Suggested business model']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 11, 1, 4); C.height(h, 34);
  bizRows.forEach(function (z) {
    var x = z.x;
    var r = C.line([z.b.name, x.total, x.rank + ' of 54', x.pillars.NEED, x.pillars.GAP, x.pillars.PAY, x.pillars.STABLE, x.pillars.OPERATE,
      x.conf, x.flags.join(', '), MODEL_LABEL[x.type] + ': ' + x.text]);
    C.merge(r, 11, 1, 4); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 48);
    C.fmt('score', r, 2, 1, 7);
    C.style(scoreBand_(x.total), r, 2);
    ['NEED', 'GAP', 'PAY', 'STABLE', 'OPERATE'].forEach(function (p, k) { C.style(scoreBand_(x.pillars[p]), r, 4 + k); });
    if (x.flags.length) C.style('redtext', r, 10);
    if (x.conf < 60) C.style('amber', r, 9);
  });

  // ---- C. Verdict ----
  C.blank();
  C.text('C. VERDICT IN PLAIN WORDS', 'h2');
  var top = bizRows.slice(0, 3), bottom = bizRows[bizRows.length - 1];
  C.text('Best fits in ' + c.name + ': ' + top.map(function (z, i) { return (i + 1) + ') ' + z.b.name + ' - score ' + Math.round(z.x.total) + ', rank ' + z.x.rank + ' of 54'; }).join('; ') +
    '. Weakest fit: ' + bottom.b.name + ' (' + Math.round(bottom.x.total) + ').', 'bold');
  var st = bizRows[0].x.pillars.STABLE;
  var fl = bizRows[0].x.flags;
  C.text('Stability score: ' + Math.round(st) + ' of 100 (' + scoreWord_(st) + ' compared with other African countries).');
  if (fl.indexOf('HIGH RISK') >= 0) C.text('HIGH RISK: the Stability score is below ' + S.RISK_GATE + '. Weak institutions, high inflation or a falling currency can wipe out profits, whatever the need. ' + S.RISK_PENALTY + ' points were taken off every total score. Consider waiting, a small trial, or political risk insurance.', 'redtext');
  if (fl.indexOf('CONFLICT') >= 0) C.text('CONFLICT: the political stability score is ' + fmtVal_(cellOf_(R, iso, 'PV').v, indById_('PV')) + ' (at or below ' + S.CONFLICT_LINE + '; the world average is 0). War, insurgency or coups affect at least part of the country. ' + S.CONFLICT_PENALTY + ' points were taken off. Low inflation or a pegged currency can make such countries look calmer than they are - check which regions are safe.', 'redtext');
  if (fl.indexOf('SMALL MARKET') >= 0) C.text('SMALL MARKET: fewer than ' + S.SMALL_MARKET_M + ' million people. A factory here must also sell to neighbouring countries (' + c.blocs + ') to run at full capacity. ' + S.SMALL_PENALTY + ' points were taken off.', 'redtext');
  var hdi = cellOf_(R, iso, 'HDI'), hch = cellOf_(R, iso, 'HDICHG');
  if (isNum_(hdi.v)) {
    C.text('Human Development Index: ' + fmtVal_(hdi.v, indById_('HDI')) + ' in ' + hdi.y + ' (rank ' + rankText_(R, iso, 'HDI') + ' in Africa' +
      (isNum_(hch.v) ? '; ' + (hch.v >= 0 ? 'up ' : 'DOWN ') + Math.abs(hch.v).toFixed(3) + ' in 10 years' : '') + '). ' +
      (hdi.v >= 0.7 ? 'High: customers are healthier, more educated and better paid, so branded products can work.' :
        hdi.v >= 0.55 ? 'Medium: a mix of needs and buying power; combine affordable packs with some branded lines.' :
          'Low: large needs but little money; volume, low price and institutional buyers matter most.') +
      (isNum_(hch.v) && hch.v < 0 ? ' The fall in HDI is a warning sign of crisis (as in Libya after 2011).' : ''));
  }
  top.forEach(function (z) {
    var d = drivers_(R, iso, z.x);
    C.text('Why ' + z.b.short + ': strengths - ' + (d.strengths.join('; ') || 'none stand out') + '. Weak points - ' + (d.weaknesses.join('; ') || 'none stand out') +
      '. Suggested model: ' + z.x.text + ' Watch: ' + z.b.watch, null, 140);
  });
  if (bizRows[0].x.conf < 60) C.text('Careful: only ' + bizRows[0].x.conf + '% of the data needed for the top business exists for this country. Verify locally before relying on this score.', 'redtext');

  // ---- D. Flags ----
  C.blank();
  C.text('D. RED, AMBER AND GREEN FLAGS', 'h2');
  var flags = profileFlags_(R, c);
  if (!flags.length) C.text('No special flags.');
  flags.forEach(function (f) { var r = C.text(f[1], null, 140); C.style(f[0], r, 1, 1, L.WIDTH); });

  // ---- D2. Gaps to the target region ----
  C.blank();
  renderProfileGaps_(C, R, c);

  // ---- E. Every indicator ----
  C.blank();
  C.text('E. EVERY INDICATOR (score 100 = most favourable for business in Africa; "old" = more than 6 years old; target = ' + reg.name + ' median, "-" = no target)', 'h2');
  PILLARS.concat([{ id: 'CONTEXT', name: 'Background (not scored)' }]).forEach(function (p) {
    var r0 = C.line([p.name.toUpperCase() + (p.q ? ' - ' + p.q : '')], 'bold'); C.merge(r0, 1, 1, L.WIDTH); C.style('grey', r0, 1, 1, L.WIDTH);
    var hh = C.line(['Indicator (unit)', 'Value', 'Year', 'Africa median', reg.name + ' median (target)', 'Rank', 'Score', 'Reading', 'Why it matters']);
    C.style('head', hh, 1, 1, L.WIDTH); C.merge(hh, 9, 1, L.WIDTH - 8); C.height(hh, 34);
    INDICATORS.forEach(function (ind) {
      if (ind.pillar !== p.id || ind.src === 'FAO' || /^GROW_/.test(ind.id)) return; // food tonnes are in section F
      var cell = cellOf_(R, iso, ind.id);
      var tv = playbook_(ind.id) ? targetValue_(R, ind.id, reg.id) : null;
      var r = C.line([ind.name + ' (' + ind.unit + ')', isNum_(cell.v) ? cell.v : 'no data', (cell.y || '-') + (cell.old ? ' old' : ''),
        isNum_(R.med[ind.id]) ? R.med[ind.id] : '-', isNum_(tv) ? tv : '-', rankText_(R, iso, ind.id), isNum_(cell.score) ? cell.score : '-', readingText_(ind, cell), ind.why]);
      C.merge(r, 9, 1, L.WIDTH - 8); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 42);
      C.fmt(ind.fmt, r, 2); C.fmt(ind.fmt, r, 4, 1, 2); C.fmt('score', r, 7);
      if (isNum_(cell.score)) C.style(scoreBand_(cell.score), r, 7);
      if (cell.old) C.style('amber', r, 3);
    });
  });

  // ---- F. Where the food comes from, who sells to the country, room to grow ----
  C.blank();
  renderFoodSources_(C, R, c);

  // ---- G. Country facts and contacts ----
  C.blank();
  C.text('G. COUNTRY FACTS AND WHO TO CONTACT (edit on the Country_Reference tab)', 'h2');
  [['Sub-region', c.region + ' Africa'], ['Landlocked', c.landlocked ? 'Yes - goods pass through neighbouring ports' : 'No - has a sea coast'],
    ['Regional trade groups', c.blocs], ['Currency', c.currency], ['Investment promotion agency', c.ipa], ['Food and standards regulator', c.regulator]]
    .forEach(function (x) { var r = C.line([x[0], x[1]]); C.merge(r, 2, 1, L.WIDTH - 1); C.style('bold', r, 1); });

  // ---- G. Next steps ----
  C.blank();
  C.text('H. NEXT STEPS ON THE GROUND FOR ' + c.name.toUpperCase(), 'h2');
  nextSteps_(R, c, bizRows).forEach(function (t, i) { C.text((i + 1) + '. ' + t); });
  C.flush();

  // ---- Chart data (right of the page) ----
  var cd = [['Business', 'Score in ' + c.name]];
  bizRows.forEach(function (z) { cd.push([z.b.short, z.x.total]); });
  sh.getRange(L.CONTENT, L.CHART_COL, cd.length, 2).setValues(cd);
  var blk = readSeriesBlock_('HDI');
  var hd = [['Year', c.name + ' HDI', 'Africa median HDI']];
  blk.years.forEach(function (y) {
    var v = blk.byIso[iso] ? blk.byIso[iso][y] : null;
    var all = Object.keys(blk.byIso).map(function (k) { return blk.byIso[k][y]; });
    var m = median_(all);
    hd.push([String(y), isNum_(v) ? v : '', isNum_(m) ? round_(m, 3) : '']);
  });
  sh.getRange(L.CONTENT, L.CHART_COL + 3, hd.length, 1).setNumberFormat('@');
  sh.getRange(L.CONTENT, L.CHART_COL + 3, hd.length, 3).setValues(hd);
  sh.getRange(L.CONTENT, L.CHART_COL, Math.max(cd.length, hd.length), 6).setFontColor('#999999');
  setChartTitle_(sh, 0, 'Opportunity score by business - ' + c.name);
  setChartTitle_(sh, 1, 'Human Development Index - ' + c.name + ' and Africa median');
  setNow_(sh, c.name + ' - ' + bizRows.length + ' businesses scored; best fit: ' + bizRows[0].b.short + ' (' + Math.round(bizRows[0].x.total) + '). ' +
    countData_(R, iso) + ' indicators have data. Charts are to the right of the page.');
}

function countData_(R, iso) {
  var have = 0, all = 0;
  INDICATORS.forEach(function (i) { all++; if (isNum_(cellOf_(R, iso, i.id).v)) have++; });
  return have + ' of ' + all;
}

function profileFlags_(R, c) {
  var iso = c.iso, f = [];
  var v = function (id) { return cellOf_(R, iso, id).v; };
  var fl = (R.biz[iso][BUSINESSES[0].id] || {}).flags || [];
  if (fl.indexOf('HIGH RISK') >= 0) f.push(['red', 'RED: HIGH RISK country - the Stability score is below ' + R.settings.RISK_GATE + '.']);
  if (fl.indexOf('CONFLICT') >= 0) f.push(['red', 'RED: CONFLICT - political stability score at or below ' + R.settings.CONFLICT_LINE + '.']);
  if (fl.indexOf('SMALL MARKET') >= 0) f.push(['amber', 'AMBER: SMALL MARKET - fewer than ' + R.settings.SMALL_MARKET_M + ' million people; plan to export to neighbours.']);
  var add = function (id, test, color, text) { var x = v(id); if (isNum_(x) && test(x)) f.push([color, color.toUpperCase().replace('GREEN', 'GREEN') + ': ' + text(x)]); };
  add('PV', function (x) { return x < -1; }, 'red', function (x) { return 'Political stability score ' + x.toFixed(2) + ' (world average 0): high risk of violence or conflict.'; });
  add('PV', function (x) { return x >= -1 && x < -0.5; }, 'amber', function (x) { return 'Political stability score ' + x.toFixed(2) + ': some risk of unrest; check which regions are affected.'; });
  add('INFL3', function (x) { return x > 15; }, 'red', function (x) { return 'Inflation averages ' + x.toFixed(1) + '% a year: costs and prices change fast.'; });
  add('INFL3', function (x) { return x > 8 && x <= 15; }, 'amber', function (x) { return 'Inflation averages ' + x.toFixed(1) + '% a year: plan for regular price increases.'; });
  add('FXDEP5', function (x) { return x > 40; }, 'red', function (x) { return 'The ' + c.currency + ' lost ' + x.toFixed(0) + '% of its value against the US dollar in 5 years: imported inputs and profits sent home shrink.'; });
  add('FXDEP5', function (x) { return x > 20 && x <= 40; }, 'amber', function (x) { return 'The ' + c.currency + ' lost ' + x.toFixed(0) + '% against the US dollar in 5 years.'; });
  add('ELEC', function (x) { return x < 50; }, 'red', function (x) { return 'Only ' + x.toFixed(0) + '% of people have electricity: budget for generators or solar, and for shops without fridges.'; });
  add('ELEC', function (x) { return x >= 50 && x < 80; }, 'amber', function (x) { return x.toFixed(0) + '% of people have electricity: expect outages outside big cities.'; });
  add('LEND', function (x) { return x > 20; }, 'red', function (x) { return 'Bank loans cost about ' + x.toFixed(0) + '% a year: bring your own capital or use development lenders.'; });
  add('LPI', function (x) { return x < 2.5; }, 'amber', function (x) { return 'Logistics score ' + x.toFixed(2) + ' of 5: slow customs and poor roads raise costs.'; });
  add('HDICHG', function (x) { return x < 0; }, 'amber', function (x) { return 'Human development FELL by ' + Math.abs(x).toFixed(3) + ' in 10 years: a sign of crisis (compare Libya after 2011).'; });
  add('POV', function (x) { return x > 50; }, 'amber', function (x) { return x.toFixed(0) + '% live on under $3 a day: very small, cheap packs or institutional buyers are needed.'; });
  if (c.landlocked) f.push(['amber', 'AMBER: Landlocked - machines, packaging and exports pass through neighbouring countries\' ports (more cost and delay).']);
  add('BASW', function (x) { return x < 70; }, 'green', function (x) { return 'Only ' + x.toFixed(0) + '% of people have basic drinking water: strong need for safe water.'; });
  add('WASH', function (x) { return x > 50; }, 'green', function (x) { return x.toFixed(0) + ' deaths per 100,000 people each year from unsafe water and sanitation: proven health need.'; });
  add('STUNT', function (x) { return x > 30; }, 'green', function (x) { return x.toFixed(0) + '% of young children are stunted: strong need for protein and fortified foods.'; });
  add('CLEANCOOK', function (x) { return x < 20; }, 'green', function (x) { return 'Only ' + x.toFixed(0) + '% cook with clean fuel: a large market for cooking gas and clean stoves.'; });
  add('ELECRUR', function (x) { return x < 30; }, 'green', function (x) { return 'Only ' + x.toFixed(0) + '% of rural people have electricity: a large market for off-grid solar.'; });
  add('URBG', function (x) { return x > 3.5; }, 'green', function (x) { return 'Towns grow ' + x.toFixed(1) + '% a year: fast-growing demand for packaged food, water and housing.'; });
  add('GDPG5', function (x) { return x > 3; }, 'green', function (x) { return 'Income per person grew ' + x.toFixed(1) + '% a year on average over 5 years.'; });
  add('HDICHG', function (x) { return x > 0.05; }, 'green', function (x) { return 'Human development rose by ' + x.toFixed(3) + ' in 10 years: a rising consumer class.'; });
  BUSINESSES.forEach(function (b) {
    var cell = cellOf_(R, iso, 'IMP_' + b.id), tot = cellOf_(R, iso, b.imp);
    if (isNum_(cell.rank) && cell.rank <= 10 && cell.v > 0) f.push(['green', 'GREEN: ' + b.short + ' imports are among the 10 highest per person in Africa (' +
      fmtVal_(cell.v, indById_('IMP_' + b.id)) + ' per person, ' + fmtVal_(tot.v, indById_(b.imp)) + ' a year in ' + tot.y + '): a chance to replace imports.']);
  });
  return f;
}

/** Section F of the Country_Profile: made locally or imported, room to grow, and supplier countries. */
function renderFoodSources_(C, R, c) {
  var iso = c.iso;
  var bench = JSON.parse(props_().getProperty('GROW_BENCH_VALUES') || '{}');
  var popCell = cellOf_(R, iso, 'POP'), pg = cellOf_(R, iso, 'POPG');
  C.text('F. WHERE THE FOOD COMES FROM, AND HOW MUCH MORE PEOPLE COULD EAT (FAO food balance sheets)', 'h2');
  C.text('"Made in country" = produced / (produced + imported - exported). "Top quarter" = the amount eaten per person in the top ' + (100 - R.settings.GROW_BENCH) +
    '% of African countries. "Room to grow" = extra tonnes per year if people here ate that much. "In 5 years" = today\'s eating habits with ' +
    (isNum_(pg.v) ? 'population growth of ' + pg.v.toFixed(1) + '% a year' : 'today\'s population') + ' (no income growth assumed).', 'note', 120);
  var h = C.line(['Food', 'Eaten per person (kg/year)', 'Top quarter of Africa (kg)', 'Made in country %', 'Produced (tonnes)', 'Imported (tonnes)', 'Exported (tonnes)',
    'Eaten now (tonnes/year)', 'Room to grow (tonnes/year)', 'In 5 years (tonnes/year)', 'Year', 'What it means']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 12, 1, 3); C.height(h, 48);
  var any = false;
  FOOD_ITEMS.forEach(function (f) {
    var kg = cellOf_(R, iso, 'KGP_' + f.k), ssr = cellOf_(R, iso, 'SSR_' + f.k), pr = cellOf_(R, iso, 'PRD_' + f.k),
      im = cellOf_(R, iso, 'IMQ_' + f.k), ex = cellOf_(R, iso, 'EXQ_' + f.k), gr = cellOf_(R, iso, 'GROW_' + f.k);
    var now = isNum_(kg.v) && isNum_(popCell.v) ? Math.round(kg.v * popCell.v / 1000) : null;
    var in5 = isNum_(now) ? Math.round(now * Math.pow(1 + (isNum_(pg.v) ? pg.v : 0) / 100, 5)) : null;
    if (isNum_(kg.v) || isNum_(pr.v)) any = true;
    var r = C.line([f.name, num_(kg.v), num_(bench[f.k]), num_(ssr.v), num_(pr.v), num_(im.v), num_(ex.v), num_(now), num_(gr.v), num_(in5),
      kg.y || pr.y || '-', foodReading_(f, ssr.v, gr.v, kg.v, bench[f.k])]);
    C.merge(r, 12, 1, 3); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 62);
    C.fmt('dec1', r, 2, 1, 2); C.fmt('pct', r, 4); C.fmt('int', r, 5, 1, 6);
    if (isNum_(ssr.v)) C.style(ssr.v < 50 ? 'green' : (ssr.v < 90 ? 'amber' : 'grey'), r, 4);
    if (isNum_(gr.v) && gr.v > 0) C.style('green', r, 9);
  });
  if (!any) C.text('FAO publishes no food balance figures for ' + c.name + ' (FAO covers 47 of the 54 countries). Use neighbouring countries and local market studies instead.', 'redtext');
  C.text('Green "Made in country %" = mostly imported (under 50%): room to replace imports. Amber = partly imported. Grey = almost all made locally: you compete with local producers, not imports.', 'note');

  // who sells to this country
  C.blank();
  var sup = readSuppliers_().filter(function (x) { return x[0] === iso; });
  C.text('WHO SELLS TO ' + c.name.toUpperCase() + ' TODAY (UN Comtrade imports by supplier country; share of the import bill)', 'h2');
  if (!sup.length) {
    C.text(dataMode_() === 'SAMPLE' ? 'Supplier countries appear after menu > 2. Download real data.' :
      c.name + ' has not reported its imports by supplier country to UN Comtrade in recent years (or the download failed: see Health_Check).', 'note');
    return;
  }
  h = C.line(['Business', 'Year', 'Total imports (US$)', 'Average import price (US$ per kg)', 'Top supplier countries (share of imports, value, price per kg)']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 5, 1, L.WIDTH - 4); C.height(h, 34);
  BUSINESSES.forEach(function (b) {
    var rows = sup.filter(function (x) { return x[2] === b.id; }).sort(function (x, y) { return x[5] - y[5]; });
    if (!rows.length) return;
    var tot = rows[0][5] === 0 ? rows[0] : null;
    var list = rows.filter(function (x) { return x[5] > 0; }).map(function (x) {
      return x[6] + ' ' + (x[9] < 1 ? 'under 1' : Math.round(x[9])) + '% (' + money_(x[8]) + (isNum_(x[12]) ? ', $' + perKg_(x[12]) + '/kg' : '') + ')';
    });
    var r = C.line([b.name, String(rows[0][4]), tot ? tot[8] : '', tot && isNum_(tot[12]) ? tot[12] : '-', list.join('; ') || 'no partner detail']);
    C.merge(r, 5, 1, L.WIDTH - 4); C.style('wrap', r, 1, 1, L.WIDTH); C.height(r, 42); C.fmt('usd', r, 3); C.fmt('dec2', r, 4); C.fmt('text', r, 2);
  });
  C.text('Price per kg = import value / weight, as the importing country reported it (cost at the border before duty and local transport). It is the price a local producer must beat; a supplier far cheaper than the rest may be sending lower quality. Weight is missing for some products and countries.', 'note');
  C.text('One supplier with a big share = a market you can win by matching its price and quality, or a risk if that supplier is a neighbour inside a trade bloc with no import duty. Check import duties for each supplier.', 'note');
}

function perKg_(v) { return v >= 100 ? Math.round(v).toLocaleString('en-US') : (v >= 10 ? v.toFixed(1) : v.toFixed(2)); }
function num_(v) { return isNum_(v) ? v : '-'; }
function money_(v) {
  v = Number(v) || 0;
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'bn';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'm';
  if (v >= 1e3) return '$' + Math.round(v / 1e3) + 'k';
  return '$' + Math.round(v);
}

function foodReading_(f, ssr, grow, kg, bench) {
  var t;
  if (!isNum_(ssr)) t = 'No production and trade figures. ';
  else if (ssr < 50) t = 'Mostly imported (' + Math.round(ssr) + '% made here): a local producer could replace imports; first find out why local output is low. ';
  else if (ssr < 90) t = 'Partly imported (' + Math.round(100 - ssr) + '% bought abroad): room to replace part of the imports. ';
  else if (ssr <= 110) t = 'Almost all made in the country: you would compete with local producers, not imports. ';
  else t = 'The country exports ' + f.short + ': its producers are competitive; think of supplying them or exporting. ';
  if (isNum_(grow) && grow > 0) t += 'People eat less than in the top quarter of Africa: room for about ' + fmtTonnes_(grow) + ' more a year if incomes allow.';
  else if (isNum_(kg) && isNum_(bench)) t += 'Already eaten at a high level for Africa: growth comes from population and taking share.';
  return t;
}
function fmtTonnes_(t) { return t >= 1e6 ? (t / 1e6).toFixed(1) + ' million tonnes' : (t >= 1e3 ? Math.round(t / 1e3).toLocaleString('en-US') + ' thousand tonnes' : Math.round(t) + ' tonnes'); }

function nextSteps_(R, c, bizRows) {
  var top = bizRows[0].b, top3 = bizRows.slice(0, 3).map(function (z) { return z.b.short; }).join(', ');
  var fx = cellOf_(R, c.iso, 'FXDEP5').v;
  var s = [
    'Contact ' + c.ipa + ' about incentives, industrial land and the registration steps for a ' + top.short.toLowerCase() + ' business.',
    'Ask ' + c.regulator + ' how long product registration takes for ' + top.short.toLowerCase() + ' products and which tests are needed.',
    'Check that the ' + c.currency + ' can be changed into dollars and profits sent abroad' + (isNum_(fx) ? ' (it lost ' + Math.max(0, fx).toFixed(0) + '% against the dollar in 5 years)' : '') + '. Ask a local bank and other foreign companies.',
    'Visit 20-30 shops, supermarkets and markets in the main cities: photograph prices of ' + top3.toLowerCase() + ' products and ask which brands sell out and why.',
    'Check import duties and any import bans on ' + top.hs + ' (customs tariff and AfCFTA schedules).',
    'Regional market: ' + c.blocs + '. A plant here may sell to member countries with low or no duty (check the rules of origin).'
  ];
  if (bizRows.slice(0, 3).some(function (z) { return z.b.id === 'WAT'; })) s.push('Water: test tap, well and river water at a university laboratory, and ask nurses and pharmacists about diarrhoea cases and sales of oral rehydration salts.');
  if (c.landlocked) s.push('Landlocked: get the transit time and cost from the nearest seaport for machines and packaging.');
  if (bizRows[0].x.pillars.STABLE < 50) s.push('Stability is below average: get quotes for political risk insurance (MIGA, or DFC for US investors) and check the security of the exact region you would use.');
  s.push('Work through the Investor_Checklist tab before deciding.');
  return s;
}

// =====================================================================================
// BUSINESS RANKING
// =====================================================================================
function renderRanking_(R) {
  var sh = sh_(T.RANK);
  if (!R) { noResults_(sh); return; }
  var pv = pickerValues_(sh);
  var b = bizByName_(pv[0]);
  var region = pv[1] || ALL_AFRICA;
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!b) { C.flush(); setNow_(sh, 'Please choose a business from the dropdown in cell B8.', false); return; }
  var list = R.countries.filter(function (c) { return (region === ALL_AFRICA || c.region === region) && R.biz[c.iso][b.id]; })
    .sort(function (x, y) { return R.biz[y.iso][b.id].total - R.biz[x.iso][b.id].total; });
  C.text(b.name.toUpperCase() + ' - ' + (region === ALL_AFRICA ? 'all 54 countries' : region + ' Africa (' + list.length + ' countries)'), 'h2');
  C.text('Imports counted: ' + b.hs + '. Watch: ' + b.watch, 'note');
  C.text('TOP 3 IN SHORT', 'bold');
  list.slice(0, 3).forEach(function (c, i) {
    var x = R.biz[c.iso][b.id];
    var ps = PILLARS.map(function (p) { return { n: p.name, s: x.pillars[p.id] }; }).sort(function (a, z) { return z.s - a.s; });
    C.text((i + 1) + '. ' + c.name + ' - total ' + Math.round(x.total) + (x.flags.length ? ' (' + x.flags.join(', ') + ')' : '') + '. Strongest: ' + ps[0].n + ' (' + Math.round(ps[0].s) + '), ' +
      ps[1].n + ' (' + Math.round(ps[1].s) + '). Weakest: ' + ps[4].n + ' (' + Math.round(ps[4].s) + '). Model: ' + MODEL_LABEL[x.type] + '.');
  });
  C.blank();
  var h = C.line(['Country', 'Rank in Africa', 'Total score', 'Need', 'Gap', 'Market and pay', 'Stability', 'Operating', 'Confidence %', 'Flags',
    'Imports per year (US$)', 'Imports per person (US$)', 'Suggested model']);
  C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 13, 1, 2); C.height(h, 34);
  list.forEach(function (c) {
    var x = R.biz[c.iso][b.id], imp = cellOf_(R, c.iso, b.imp), ipc = cellOf_(R, c.iso, 'IMP_' + b.id);
    var r = C.line([c.name, x.rank, x.total, x.pillars.NEED, x.pillars.GAP, x.pillars.PAY, x.pillars.STABLE, x.pillars.OPERATE, x.conf,
      x.flags.join(', '), isNum_(imp.v) ? imp.v : '-', isNum_(ipc.v) ? ipc.v : '-', MODEL_LABEL[x.type]]);
    C.merge(r, 13, 1, 2);
    C.fmt('score', r, 3, 1, 6); C.fmt('usd', r, 11); C.fmt('usd2', r, 12);
    C.style(scoreBand_(x.total), r, 3);
    ['NEED', 'GAP', 'PAY', 'STABLE', 'OPERATE'].forEach(function (p, k) { C.style(scoreBand_(x.pillars[p]), r, 4 + k); });
    if (x.flags.length) C.style('redtext', r, 10);
    if (x.conf < 60) C.style('amber', r, 9);
  });
  C.blank();
  C.text('Imports come from UN Comtrade as reported by each country (newest year available). "-" = the country did not report. Suggested model: see Start_Here.', 'note');
  C.flush();
  var cd = [['Country', b.short + ' score']];
  list.slice(0, 15).forEach(function (c) { cd.push([c.name, R.biz[c.iso][b.id].total]); });
  while (cd.length < 16) cd.push(['', '']);
  sh.getRange(L.CONTENT, L.CHART_COL, 16, 2).setValues(cd).setFontColor('#999999');
  setChartTitle_(sh, 0, 'Top 15 countries for ' + b.short.toLowerCase() + ' - ' + region);
  setNow_(sh, b.name + ' in ' + region + ': ' + list.length + ' countries ranked. Number 1: ' + (list[0] ? list[0].name + ' (' + Math.round(R.biz[list[0].iso][b.id].total) + ')' : 'none') + '. Chart to the right.');
}

// =====================================================================================
// OPPORTUNITY MAP
// =====================================================================================
function renderMap_(R) {
  var sh = sh_(T.MAP);
  if (!R) { noResults_(sh); return; }
  var region = pickerValues_(sh)[0] || ALL_AFRICA;
  var width = 2 + BUSINESSES.length + 3;
  ensureSize_(sh, sh.getMaxRows(), Math.max(width, L.KEY_COL));
  var C = new Canvas_(sh, L.CONTENT, width);
  var list = R.countries.filter(function (c) { return region === ALL_AFRICA || c.region === region; })
    .sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  var h = C.line(['Country', 'Region'].concat(BUSINESSES.map(function (b) { return b.short; })).concat(['Best business', 'Best score', 'Flags']), 'head');
  C.height(h, 48);
  var best = {};
  list.forEach(function (c) {
    var scores = BUSINESSES.map(function (b) { return R.biz[c.iso][b.id] ? R.biz[c.iso][b.id].total : ''; });
    var bi = 0;
    scores.forEach(function (s, k) { if (isNum_(s) && s > scores[bi]) bi = k; });
    best[BUSINESSES[bi].id] = (best[BUSINESSES[bi].id] || 0) + 1;
    var flags = ((R.biz[c.iso][BUSINESSES[0].id] || {}).flags || []).join(', ');
    var r = C.line([c.name, c.region].concat(scores).concat([BUSINESSES[bi].short, scores[bi], flags]));
    if (flags) C.style('redtext', r, width);
    C.style('bold', r, width - 2);
  });
  var first = L.CONTENT + 1, last = L.CONTENT + list.length;
  var sr = C.line(['Countries where this is the best fit', ''].concat(BUSINESSES.map(function (b) { return best[b.id] || 0; })));
  C.style('grey', sr, 1, 1, width); C.style('bold', sr, 1, 1, width);
  C.blank();
  C.text('Colours: green = strong (near 100), yellow = middle (50), red = weak (near 0), compared with other African countries. Flags: HIGH RISK = Stability below ' + R.settings.RISK_GATE +
    '; CONFLICT = political stability at or below ' + R.settings.CONFLICT_LINE + '; SMALL MARKET = under ' + R.settings.SMALL_MARKET_M + ' million people. Each flag takes points off (Settings).', 'note', 220);
  C.fmt('score', first, 3, list.length, BUSINESSES.length);
  C.fmt('score', first, width - 1, list.length, 1);
  C.flush(width);
  sh.setColumnWidth(1, 200); sh.setColumnWidth(2, 80);
  for (var k = 3; k < 3 + BUSINESSES.length; k++) sh.setColumnWidth(k, 72);
  sh.setColumnWidth(width - 2, 110); sh.setColumnWidth(width - 1, 70); sh.setColumnWidth(width, 90);
  var range = sh.getRange(first, 3, Math.max(1, list.length), BUSINESSES.length);
  var rule = SpreadsheetApp.newConditionalFormatRule()
    .setGradientMinpointWithValue('#e67c73', SpreadsheetApp.InterpolationType.NUMBER, '0')
    .setGradientMidpointWithValue('#ffd666', SpreadsheetApp.InterpolationType.NUMBER, '50')
    .setGradientMaxpointWithValue('#57bb8a', SpreadsheetApp.InterpolationType.NUMBER, '100')
    .setRanges([range]).build();
  sh.setConditionalFormatRules([rule]);
  var counts = Object.keys(best).map(function (k) { return [bizById_(k).short, best[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  setNow_(sh, region + ': ' + list.length + ' countries x ' + BUSINESSES.length + ' businesses. Most often the best fit: ' +
    counts.slice(0, 3).map(function (x) { return x[0] + ' (' + x[1] + ')'; }).join(', ') + '.');
}

// =====================================================================================
// COMPARE
// =====================================================================================
function renderCompare_(R) {
  var sh = sh_(T.COMPARE);
  if (!R) { noResults_(sh); return; }
  var cs = pickerValues_(sh).map(function (n) { return countryByName_(R.countries, n); }).filter(function (c) { return c; });
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  if (!cs.length) { C.flush(); setNow_(sh, 'Please choose at least one country in the dropdowns on row 8.', false); return; }
  C.text('A. BUSINESS SCORES (total and rank of 54)', 'h2');
  var hd = ['Business'];
  cs.forEach(function (c) { hd.push(c.name + ' score', c.name + ' rank'); });
  var h = C.line(hd, 'head'); C.height(h, 34);
  BUSINESSES.forEach(function (b) {
    var row = [b.name];
    cs.forEach(function (c) { var x = R.biz[c.iso][b.id]; row.push(x ? x.total : '', x ? x.rank : ''); });
    var r = C.line(row);
    cs.forEach(function (c, k) { var x = R.biz[c.iso][b.id]; if (x) { C.style(scoreBand_(x.total), r, 2 + 2 * k); C.fmt('score', r, 2 + 2 * k); } });
  });
  var rr = C.line(['Flags'].concat([].concat.apply([], cs.map(function (c) {
    var fl = ((R.biz[c.iso][BUSINESSES[0].id] || {}).flags || []).join(', ');
    return [fl || 'none', ''];
  }))));
  C.style('bold', rr, 1, 1, L.WIDTH);
  C.blank();
  C.text('B. EVERY INDICATOR (value and score 0-100; green = favourable, red = unfavourable)', 'h2');
  PILLARS.concat([{ id: 'CONTEXT', name: 'Background (not scored)' }]).forEach(function (p) {
    var r0 = C.line([p.name.toUpperCase()], 'bold'); C.style('grey', r0, 1, 1, L.WIDTH);
    var hh = ['Indicator (unit)'];
    cs.forEach(function (c) { hh.push(c.name, 'Score'); });
    hh.push('Africa median', (R.target || BENCH_REGIONS[0]).name + ' median (target)', 'Year(s)');
    var hr = C.line(hh, 'head'); C.style('wrap', hr, 1, 1, L.WIDTH); C.height(hr, 34);
    INDICATORS.forEach(function (ind) {
      if (ind.pillar !== p.id) return;
      var row = [ind.name + ' (' + ind.unit + ')'], years = [];
      cs.forEach(function (c) {
        var cell = cellOf_(R, c.iso, ind.id);
        row.push(isNum_(cell.v) ? fmtVal_(cell.v, ind) : '-', isNum_(cell.score) ? Math.round(cell.score) : '-');
        years.push(cell.y || '-');
      });
      var tv = playbook_(ind.id) ? targetValue_(R, ind.id, (R.target || BENCH_REGIONS[0]).id) : null;
      row.push(isNum_(R.med[ind.id]) ? fmtVal_(R.med[ind.id], ind) : '-', isNum_(tv) ? fmtVal_(tv, ind) : '-', years.join(' / '));
      var r = C.line(row);
      C.style('wrap', r, 1);
      cs.forEach(function (c, k) { var cell = cellOf_(R, c.iso, ind.id); if (isNum_(cell.score)) C.style(scoreBand_(cell.score), r, 3 + 2 * k); });
    });
  });
  C.flush();
  setNow_(sh, cs.map(function (c) { return c.name; }).join(' vs ') + ' - ' + BUSINESSES.length + ' businesses and ' + INDICATORS.length + ' indicators side by side.');
}

// =====================================================================================
// TRENDS
// =====================================================================================
function renderTrends_() {
  var sh = sh_(T.TRENDS);
  var pv = pickerValues_(sh);
  var ind = null;
  INDICATORS.forEach(function (i) { if (i.name === pv[0]) ind = i; });
  var C = new Canvas_(sh, L.CONTENT, 6);
  if (!ind) { C.flush(6); setNow_(sh, 'Please choose an indicator in cell B8.', false); return; }
  var list = countries_();
  var cs = pv.slice(1).map(function (n) { return n === NONE ? null : countryByName_(list, n); });
  var blk = readSeriesBlock_(ind.id);
  var S = readSettings_(), reg = benchByName_(S.TARGET_REGION) || BENCH_REGIONS[0];
  var tv = playbook_(ind.id) ? targetValue_({ targets: readTargets_() }, ind.id, reg.id) : null;
  C.text(ind.name + ' (' + ind.unit + '). ' + ind.meaning, 'bold', 110);
  C.text('Source: ' + ind.src + ' ' + ind.code + '. Why it matters: ' + ind.why, 'note', 110);
  C.line(['Year'].concat(cs.map(function (c, k) { return c ? c.name : (k === 0 ? '-' : ' '); })).concat(['Africa median', reg.name + ' (target)']), 'head');
  var found = 0;
  blk.years.forEach(function (y) {
    var row = [String(y)];
    cs.forEach(function (c) { var v = c && blk.byIso[c.iso] ? blk.byIso[c.iso][y] : null; if (isNum_(v)) found++; row.push(isNum_(v) ? v : ''); });
    var m = median_(Object.keys(blk.byIso).map(function (k) { return blk.byIso[k][y]; }));
    row.push(isNum_(m) ? round_(m, 4) : '', isNum_(tv) ? tv : '');
    var r = C.line(row);
    C.fmt('text', r, 1);
    C.fmt(ind.fmt, r, 2, 1, 5);
  });
  C.blank();
  C.text('SUMMARY', 'bold');
  cs.forEach(function (c) {
    if (!c) return;
    var s = blk.byIso[c.iso] || {};
    var ys = Object.keys(s).map(Number).sort(function (a, b) { return a - b; });
    if (!ys.length) { C.text(c.name + ': no data for this indicator.'); return; }
    var a = ys[0], z = ys[ys.length - 1];
    var peak = ys.reduce(function (p, y) { return s[y] > s[p] ? y : p; }, a);
    C.text(c.name + ': ' + fmtVal_(s[a], ind) + ' in ' + a + ', ' + fmtVal_(s[z], ind) + ' in ' + z +
      ' (' + (s[z] >= s[a] ? 'up' : 'down') + ' ' + fmtVal_(Math.abs(s[z] - s[a]), ind) + '). Highest: ' + fmtVal_(s[peak], ind) + ' in ' + peak + '.', null, 110);
  });
  C.text(isNum_(tv) ? 'The flat line is the target: today\'s median of ' + reg.name + ' (' + fmtWithUnit_(tv, ind) + '), drawn across all years for comparison. Change the region in Settings (TARGET_REGION).' :
    'No target line: this indicator has no region target (or the region figures are not downloaded yet).', 'note', 110);
  if (ind.id === 'HDI') C.text('Reading HDI: 0.80+ very high, 0.70-0.79 high, 0.55-0.69 medium, under 0.55 low. Libya fell after the 2011 war but stayed among the higher African scores; its business risk shows in the Stability pillar, not in HDI.', 'note', 110);
  C.flush(6);
  setChartTitle_(sh, 0, ind.name + ' (' + ind.unit + ')');
  setNow_(sh, ind.name + ' for ' + cs.filter(function (c) { return c; }).map(function (c) { return c.name; }).join(', ') + ' - ' + found + ' values found. Chart to the right of the table.',
    found > 0 ? true : false);
}

// =====================================================================================
// INDICATORS (dictionary)
// =====================================================================================
function renderIndicators_(R) {
  var sh = sh_(T.IND);
  var st = getStatus_();
  var W = readWeights_();
  var width = L.WIDTH + 4;
  ensureSize_(sh, sh.getMaxRows(), Math.max(width, L.KEY_COL));
  var reg = R && R.target ? R.target : BENCH_REGIONS[0];
  var C = new Canvas_(sh, L.CONTENT, width);
  var h = C.line(['Indicator ID', 'Indicator', 'Pillar', 'Direction', 'Unit', 'Source', 'Code', 'Used by (business)', 'Status', 'Countries with data',
    'Typical year', 'Africa median', 'What it measures', 'Why a business person cares', reg.name + ' median (target)', 'Better for people when',
    'How the gap is usually closed', 'Businesses that close it'], 'head');
  C.height(h, 34);
  INDICATORS.forEach(function (ind, k) {
    var used = BUSINESSES.filter(function (b, bi) { return W.ind[ind.id] && W.ind[ind.id][bi] > 0; }).map(function (b) { return b.short; }).join(', ');
    var status = ind.src === 'CALC' ? 'calculated' : (ind.src === 'REF' ? 'typed in' : (st[ind.id] ? st[ind.id].s : 'SAMPLE'));
    var years = R ? R.countries.map(function (c) { return cellOf_(R, c.iso, ind.id).y; }).filter(isNum_) : [];
    var pb = playbook_(ind.id);
    var src = { WB: 'World Bank', WGI: 'World Bank WGI', OWID: 'Our World in Data', CT: 'UN Comtrade', CALC: 'Calculated', REF: 'Country_Reference' }[ind.src];
    var r = C.line([ind.id, ind.name, ind.pillar === 'CONTEXT' ? 'Background' : pillarById_(ind.pillar).name, ind.dir > 0 ? 'Higher = better' : (ind.dir < 0 ? 'Lower = better' : '-'),
      ind.unit, src, ind.src === 'CT' ? 'HS ' + ind.code : ind.code, used || '-', status, R ? R.n[ind.id] : '', years.length ? median_(years) : '-', R && isNum_(R.med[ind.id]) ? R.med[ind.id] : '-', ind.meaning, ind.why,
      pb && R && isNum_(targetValue_(R, ind.id, reg.id)) ? targetValue_(R, ind.id, reg.id) : '-', betterWhen_(ind.id), pb ? pb.how : '-',
      pb && pb.biz.length ? pb.biz.map(function (id) { return bizById_(id).short; }).join(', ') : (pb ? 'none (business climate)' : '-')], 'wrap');
    C.fmt(ind.fmt, r, 12); C.fmt(ind.fmt, r, 15); C.height(r, 64);
    if (status === 'FAILED') C.style('red', r, 9); else if (status === 'SAMPLE') C.style('amber', r, 9); else if (status === 'REAL') C.style('green', r, 9);
  });
  C.flush(width);
  sh.setColumnWidth(13, 260); sh.setColumnWidth(14, 300); sh.setColumnWidth(2, 220); sh.setColumnWidth(7, 160);
  sh.setColumnWidth(15, 110); sh.setColumnWidth(16, 90); sh.setColumnWidth(17, 300); sh.setColumnWidth(18, 160);
  var failed = INDICATORS.filter(function (i) { return st[i.id] && st[i.id].s === 'FAILED'; }).length;
  setNow_(sh, INDICATORS.length + ' indicators; ' + failed + ' failed to download; data mode ' + dataMode_() + '.');
}
// =====================================================================================
// AUDIT (Health_Check)
// =====================================================================================
function runAudit_() {
  var checks = [];
  var add = function (name, result, detail) { checks.push([name, result, detail]); };
  var ss = ss_();

  // 1. Version and tabs
  var v = props_().getProperty('VERSION');
  add('Code version', v === APP.version ? 'PASS' : 'WARN', v === APP.version ? 'Workbook and code are both version ' + APP.version + '.' :
    'Workbook built with version ' + (v || 'unknown') + ', code is ' + APP.version + '. Use menu > Update workbook to this code version.');
  var missing = TAB_ORDER.filter(function (n) { return !ss.getSheetByName(n); });
  add('All tabs present', missing.length ? 'FAIL' : 'PASS', missing.length ? 'Missing: ' + missing.join(', ') + '. Use menu > Update workbook.' : TAB_ORDER.length + ' tabs found.');
  if (missing.length) { writeAudit_(checks, []); return; }

  // 2. Pickers, NOW SHOWING and CHECK lines
  Object.keys(PICKERS).forEach(function (n) {
    var sh = sh_(n), probs = [];
    PICKERS[n].forEach(function (p) {
      var cell = sh.getRange(L.PICK, p.col);
      var dv = cell.getDataValidation();
      if (!dv) probs.push(a1_(L.PICK, p.col) + ' has no dropdown');
      else if (pickerList_(p.list).indexOf(String(cell.getValue())) < 0) probs.push(a1_(L.PICK, p.col) + ' value "' + cell.getValue() + '" is not in the list');
    });
    var now = String(sh.getRange(L.NOW, 1).getValue());
    if (now.indexOf('NOW SHOWING') !== 0) probs.push('NOW SHOWING line says: "' + now.slice(0, 80) + '"');
    if (String(sh.getRange(L.CHECK, 1).getFormula()).indexOf('=IF(') !== 0) probs.push('the warning formula in A' + L.CHECK + ' is missing');
    if (String(sh.getRange(L.PICK, L.KEY_COL).getValue()) !== pickerValues_(sh).join('|')) probs.push('the page was not redrawn after the last dropdown change');
    add('Page ' + n, probs.length ? 'FAIL' : 'PASS', probs.length ? probs.join('; ') + '. Use menu > Refresh the page I am looking at.' : 'Dropdowns work and the page matches the selection.');
  });
  var charts = {}; charts[T.PROFILE] = 2; charts[T.RANK] = 1; charts[T.TRENDS] = 1;
  Object.keys(charts).forEach(function (n) {
    var k = sh_(n).getCharts().length;
    add('Charts on ' + n, k === charts[n] ? 'PASS' : 'WARN', k + ' of ' + charts[n] + ' charts found.' + (k === charts[n] ? '' : ' Use menu > Update workbook to redraw them.'));
  });

  // 3. Data
  var D = readData_(), lay = [];
  INDICATORS.forEach(function (ind) { var n = D.index[ind.id] ? Object.keys(D.index[ind.id]).length : 0; if (n !== COUNTRIES.length) lay.push(ind.id + ' (' + n + ' rows)'); });
  var noCol = dataYears_().filter(function (y) { return !(y in D.yearCol); });
  if (noCol.length) add('Year columns', 'WARN', 'The Data tab has no column for ' + noCol.join(', ') + '. Menu > 2. Download real data or Update workbook adds it.');
  add('Data tab layout', lay.length ? 'FAIL' : 'PASS', lay.length ? 'Indicators without 54 rows: ' + lay.join(', ') + '. Use menu > Update workbook.' :
    INDICATORS.length + ' indicators x ' + COUNTRIES.length + ' countries, years ' + D.years[0] + '-' + D.years[D.years.length - 1] + '.');
  var mode = dataMode_();
  var supIso = {};
  readSuppliers_().forEach(function (r) { supIso[r[0]] = true; });
  var nSup = Object.keys(supIso).length;
  add('Data mode', mode === 'SAMPLE' ? 'WARN' : 'PASS', mode === 'SAMPLE' ? 'SAMPLE (invented) data. Use menu > 2. Download real data before any decision.' :
    'REAL data. Last download: ' + (props_().getProperty('LAST_DOWNLOAD_TEXT') || 'unknown') + '.');
  var st = getStatus_(), failed = [], real = 0, faoFailed = 0, faoMsg = '';
  INDICATORS.forEach(function (i) {
    if (i.src === 'CALC' || i.src === 'REF') return;
    var s = st[i.id] ? st[i.id].s : 'SAMPLE';
    if (s === 'FAILED' && i.src === 'FAO') { faoFailed++; faoMsg = (st[i.id].msg || '').slice(0, 120); }
    else if (s === 'FAILED') failed.push(i.name + ' (' + (st[i.id].msg || '').slice(0, 80) + ')');
    if (s === 'REAL') real++;
  });
  if (faoFailed) failed.push('FAO food balance sheets, ' + faoFailed + ' indicators (' + faoMsg + '; if FAO moved the file, put the new address in FAO_FILE on Settings)');
  if (mode === 'REAL') add('Supplier countries', nSup >= 30 ? 'PASS' : 'WARN', nSup + ' of ' + COUNTRIES.length + ' countries have supplier-country data on the Suppliers tab' +
    (nSup >= 30 ? '.' : '. Countries that do not report to UN Comtrade have none; if most are missing, run menu > 2 again later.'));
  // region targets (Gap_To_Target page)
  var TG = readTargets_().byId, tReal = 0, tFail = [], tWithTarget = 0;
  benchIndicators_().forEach(function (ind) {
    var t = TG[ind.id];
    if (!playbook_(ind.id)) return;
    tWithTarget++;
    if (t && t.data === 'REAL') tReal++;
    else if (t && t.data === 'FAILED') tFail.push(ind.name);
  });
  if (mode === 'REAL') add('Region targets', tReal >= tWithTarget * 0.8 ? 'PASS' : 'WARN', tReal + ' of ' + tWithTarget + ' indicators with a target have region figures (Targets tab)' +
    (tFail.length ? '; missing: ' + tFail.slice(0, 8).join(', ') + (tFail.length > 8 ? ' and ' + (tFail.length - 8) + ' more' : '') + '. Run menu > 2 again later.' : '.'));
  if (mode === 'REAL') add('Downloads', failed.length ? 'WARN' : 'PASS', real + ' indicators loaded' + (failed.length ? '; failed (left out of scores): ' + failed.join('; ') + '. Try menu > 2 again later.' : '.'));

  // 4. Coverage
  var R = readResults_();
  var cov = [];
  if (R) {
    var thin = [], old = [];
    INDICATORS.forEach(function (ind) {
      var n = R.n[ind.id] || 0;
      var ys = R.countries.map(function (c) { return cellOf_(R, c.iso, ind.id).y; }).filter(isNum_);
      var ty = ys.length ? median_(ys) : '';
      var stat = ind.src === 'CALC' ? 'calculated' : (ind.src === 'REF' ? 'typed in' : (st[ind.id] ? st[ind.id].s : 'SAMPLE'));
      var note = n === 0 ? 'No data: left out of all scores.' : (n < 20 ? 'Few countries: score less reliable.' : (isNum_(ty) && ty < thisYear_() - 6 ? 'Old data.' : ''));
      if (ind.dir !== 0 && n > 0 && n < 20) thin.push(ind.id + ' (' + n + ')');
      if (ind.dir !== 0 && isNum_(ty) && ty < thisYear_() - 6) old.push(ind.id + ' (' + ty + ')');
      cov.push([ind.id, ind.name, stat, n, ty, note]);
    });
    add('Indicators with few countries', thin.length ? 'WARN' : 'PASS', thin.length ? 'Fewer than 20 countries have data: ' + thin.join(', ') + '.' : 'Every scored indicator covers at least 20 countries.');
    add('Old indicators', old.length ? 'WARN' : 'PASS', old.length ? 'Typical year more than 6 years ago: ' + old.join(', ') + '.' : 'All scored indicators are recent.');
    var weak = [];
    R.countries.forEach(function (c) {
      var low = BUSINESSES.filter(function (b) { return R.biz[c.iso][b.id] && R.biz[c.iso][b.id].conf < 60; }).length;
      if (low > BUSINESSES.length / 2) weak.push(c.name);
    });
    add('Countries with thin data', weak.length ? 'WARN' : 'PASS', weak.length ? 'Confidence under 60% for most businesses: ' + weak.join(', ') + '. Treat their scores with care.' : 'Every country has enough data.');

    // 5. Scores
    var bad = [];
    BUSINESSES.forEach(function (b) {
      var ranks = {}, n = 0;
      R.countries.forEach(function (c) {
        var x = R.biz[c.iso][b.id];
        if (!x || !isNum_(x.total) || x.total < 0 || x.total > 100) { bad.push(c.iso + '/' + b.id + ' total'); return; }
        if (ranks[x.rank]) bad.push(b.id + ' rank ' + x.rank + ' used twice');
        ranks[x.rank] = true; n++;
      });
      if (n !== R.countries.length) bad.push(b.id + ': ' + n + ' countries scored');
    });
    add('Scores', bad.length ? 'FAIL' : 'PASS', bad.length ? bad.slice(0, 20).join('; ') + '. Use menu > 3. Recalculate.' :
      R.countries.length + ' countries x ' + BUSINESSES.length + ' businesses scored 0-100, ranks 1-' + R.countries.length + ' unique. Last calculated ' + (props_().getProperty('LAST_COMPUTE') || '?') + '.');
  } else add('Scores', 'FAIL', 'No scores yet. Use menu > 1. Build workbook or 3. Recalculate.');

  // 6. Weights and settings
  var W = readWeights_(), S = readSettings_();
  add('Weights', W.problems.length ? 'WARN' : 'PASS', W.problems.length ? W.problems.slice(0, 10).join(' ') : 'All weights are valid numbers.');
  var stale = String(sh_(T.WEIGHTS).getRange(L.NOW, 1).getValue()).indexOf('NOT YET APPLIED') === 0;
  if (stale) add('Weights applied', 'WARN', 'Weights were changed but scores were not recalculated. Use menu > 3. Recalculate.');
  var fxs = props_().getProperty('FX_SKIPPED');
  if (fxs) add('Currency loss', 'WARN', 'Currency loss could not be calculated for: ' + fxs + '. The currency was probably replaced by a new one (official rates jump); check the news.');
  add('Settings', S._problems.length ? 'WARN' : 'PASS', S._problems.length ? S._problems.join(' ') : 'All settings are valid.');

  // 7. Jobs, triggers and size
  var job = AUDIT_INSIDE_JOB ? null : getJob_();
  add('Background job', job ? 'WARN' : 'PASS', job ? 'Job "' + job.name + '" is at step ' + (job.pos + 1) + ' of ' + job.steps.length + '. If it does not move for 10 minutes use menu > Stop all background jobs.' :
    'No job running. Last: ' + (props_().getProperty('LAST_JOB') || 'none') + '.');
  var errs = JSON.parse(props_().getProperty('LAST_JOB_ERRORS') || '[]');
  if (errs.length) add('Problems in the last job', 'WARN', errs.slice(0, 12).join(' | '));
  var cells = 0;
  ss.getSheets().forEach(function (s) { cells += s.getMaxRows() * s.getMaxColumns(); });
  add('Workbook size', cells < 8000000 ? 'PASS' : 'WARN', cells.toLocaleString('en-US') + ' cells used of the 10,000,000 Google allows.');
  add('Monthly automatic update', 'PASS', S.AUTO_UPDATE === 'ON' ? 'ON (1st of each month).' : 'OFF. Switch it on with the menu if you want fresh data every month.');
  writeAudit_(checks, cov);
}

function writeAudit_(checks, cov) {
  var sh = sh_(T.HEALTH);
  var C = new Canvas_(sh, L.CONTENT, L.WIDTH);
  var n = { PASS: 0, WARN: 0, FAIL: 0 };
  checks.forEach(function (c) { n[c[1]]++; });
  C.text('AUDIT RESULT ' + nowText_() + ': ' + n.PASS + ' PASS, ' + n.WARN + ' WARN, ' + n.FAIL + ' FAIL. ' +
    'A real Google Sheet can still behave differently from tests: if a page looks wrong, take a screenshot and use menu > Refresh the page.', 'h2', 140);
  var h = C.line(['Check', 'Result', 'Details']); C.style('head', h, 1, 1, L.WIDTH); C.merge(h, 3, 1, L.WIDTH - 2);
  checks.forEach(function (c) {
    var r = C.line(c);
    C.merge(r, 3, 1, L.WIDTH - 2); C.style('wrap', r, 1, 1, L.WIDTH);
    C.height(r, Math.min(160, 21 * Math.max(1, Math.ceil(String(c[2]).length / 150))));
    C.style(c[1] === 'PASS' ? 'green' : (c[1] === 'WARN' ? 'amber' : 'red'), r, 2);
  });
  if (cov.length) {
    C.blank();
    C.text('DATA COVERAGE PER INDICATOR', 'h2');
    var hh = C.line(['Indicator ID', 'Indicator', '', 'Status', 'Countries with data', 'Typical year', 'Note']);
    C.style('head', hh, 1, 1, L.WIDTH); C.merge(hh, 2, 1, 2); C.merge(hh, 7, 1, L.WIDTH - 6);
    cov.forEach(function (x) {
      var r = C.line([x[0], x[1], '', x[2], x[3], x[4], x[5]]);
      C.merge(r, 2, 1, 2); C.merge(r, 7, 1, L.WIDTH - 6);
      if (x[2] === 'FAILED' || x[3] === 0) C.style('red', r, 4, 1, 2); else if (x[3] < 20) C.style('amber', r, 5);
    });
  }
  C.flush();
  props_().setProperty('LAST_AUDIT', n.PASS + ' PASS, ' + n.WARN + ' WARN, ' + n.FAIL + ' FAIL');
  return n;
}
