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
 * Data, FAO food supply via Our World in Data, UN Comtrade imports and exports, IMF growth forecasts). No key is needed.
 * Two pages add context without changing the scores: Growth_Ranking (fastest-growing economies in the world, and why)
 * and Value_Ladder (what a country earns selling raw materials, and what the same goods are worth once processed),
 * Car_Imports (cars bought from abroad: from whom, new or used, and what old cars and tyres are worth recycled) and
 * Skills_Industry (manufacturing, factory exports and training compared with Africa and another region) and
 * Economy (12 economic figures against the median of Africa, the continents, the high-income countries and the G7, a plain reading and the businesses they point to) and
 * Business_Ideas (ideas and business assumptions read from all the other pages, each with its numbers and what to check).
 *
 * Layout of this file: constants (this part), helpers, background jobs, data download, scoring,
 * building tabs, drawing pages, audit.
 */

var APP = {
  name: 'Africa Basic Needs Opportunity Scorecard',
  menu: 'Basic Needs Scorecard',
  version: '1.6.0'
};

// ---------- Tab names ----------
var T = {
  START: 'Start_Here',
  PROFILE: 'Country_Profile',
  RANK: 'Business_Ranking',
  MAP: 'Opportunity_Map',
  COMPARE: 'Compare',
  GAPS: 'Gap_To_Target',
  GROWTH: 'Growth_Ranking',
  LADDER: 'Value_Ladder',
  CARS: 'Car_Imports',
  SKILLS: 'Skills_Industry',
  ECON: 'Economy',
  IDEAS: 'Business_Ideas',
  TRENDS: 'Trends',
  CHECKLIST: 'Investor_Checklist',
  WEIGHTS: 'Weights',
  IND: 'Indicators',
  REF: 'Country_Reference',
  SETTINGS: 'Settings',
  HEALTH: 'Health_Check',
  DATA: 'Data',
  TARGETS: 'Targets',
  GROWDATA: 'Growth_Data',
  LADDATA: 'Ladder_Data',
  CARDATA: 'Car_Data',
  SKILLDATA: 'Skills_Data',
  ECONDATA: 'Economy_Data',
  SUPPLIERS: 'Suppliers',
  SCORES: 'Scores',
  DETAIL: 'Scores_Detail',
  LOG: 'Log'
};
var IDEA_ALL = 'All themes';
var IDEA_CHART = 10; // ideas in the Business_Ideas chart // first choice of the Theme picker on Business_Ideas
var TAB_ORDER = [T.START, T.PROFILE, T.RANK, T.MAP, T.COMPARE, T.GAPS, T.GROWTH, T.LADDER, T.CARS, T.SKILLS, T.ECON, T.IDEAS, T.TRENDS, T.CHECKLIST, T.WEIGHTS,
  T.IND, T.REF, T.SETTINGS, T.HEALTH, T.DATA, T.TARGETS, T.GROWDATA, T.LADDATA, T.CARDATA, T.SKILLDATA, T.ECONDATA, T.SUPPLIERS, T.SCORES, T.DETAIL, T.LOG];
var TAB_COLORS = {};
TAB_COLORS[T.START] = '#1a73e8'; TAB_COLORS[T.PROFILE] = '#0b8043'; TAB_COLORS[T.RANK] = '#0b8043';
TAB_COLORS[T.MAP] = '#0b8043'; TAB_COLORS[T.COMPARE] = '#0b8043'; TAB_COLORS[T.GAPS] = '#0b8043'; TAB_COLORS[T.TARGETS] = '#999999';
TAB_COLORS[T.GROWTH] = '#0b8043'; TAB_COLORS[T.LADDER] = '#0b8043'; TAB_COLORS[T.GROWDATA] = '#999999'; TAB_COLORS[T.LADDATA] = '#999999'; TAB_COLORS[T.CARS] = '#0b8043'; TAB_COLORS[T.SKILLS] = '#0b8043'; TAB_COLORS[T.IDEAS] = '#e69138'; TAB_COLORS[T.CARDATA] = '#999999'; TAB_COLORS[T.SKILLDATA] = '#999999'; TAB_COLORS[T.ECON] = '#0b8043'; TAB_COLORS[T.ECONDATA] = '#999999';
TAB_COLORS[T.TRENDS] = '#0b8043';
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
  ['CHART_CREDIT', 'Murdock Emisembe', 'Name shown after "Chart by" in the subtitle of every chart. Leave it empty to show only the source.'],
  ['AUTO_UPDATE', 'OFF', 'ON = download fresh data automatically on the 1st of every month. Change it with the menu, not here.']
];
