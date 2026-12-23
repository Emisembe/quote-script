/**
 * Regional Trade Gap Scorecard (Europe, Africa, and any region you add)
 * ------------------------------------------------------------------
 * A self-building Google Sheets app. Paste this ONE file into
 * Extensions → Apps Script of a Google Sheet, save, reload the sheet,
 * then use the "<Region> Trade" menu (for example "Europe Trade").
 *
 * It does three things for the countries of one region:
 *   1. Trade picture – imports and exports of every country, by product
 *      (HS 2-digit) and by partner inside the region.
 *   2. Gap finder – a composite index (multi-criteria scorecard) that
 *      ranks every "exporter A → importer B → product" combination where
 *      A already sells the product to the world, B already buys it from
 *      the world, but little or nothing flows between them yet.
 *   3. Value addition – how much each country processes its raw materials
 *      before exporting them, the value lost, and what it needs to do more.
 *
 * Choosing the region: a NEW workbook is built for DEFAULT_REGION below.
 * An existing workbook remembers its region; switch it with the menu
 * "<Region> Trade → Switch region" (this rebuilds the tabs and clears data).
 *
 * Updating the code later: paste the new version over this one, reload
 * the sheet, then run "Update workbook after pasting new code". Your
 * data, weights, settings and edits are kept, and the region stays the same.
 * This also works on a workbook built with the Africa Trade Scorecard v3.x.
 */

// ==================================================================
// REGION SETTINGS
// ==================================================================

/** Region used when a NEW workbook is built. One of the keys of REGIONS below. */
const DEFAULT_REGION = 'EUROPE';

/*
 * HOW TO ADD A REGION (for example ASEAN, LATAM, GCC, SOUTH_ASIA, CENTRAL_ASIA)
 * ------------------------------------------------------------------
 * Copy the whole EUROPE block below, paste it inside REGIONS with a new key
 * (capital letters, e.g. ASEAN: { ... }), and replace its contents. No other
 * code needs to change. The block holds:
 *
 *   name, adj, intra, menu, subLabel  Words used in titles, charts and the menu
 *                                   ('ASEAN', 'ASEAN', 'intra-ASEAN', 'ASEAN Trade', 'sub-region').
 *   countries   One row per country:
 *               [ISO3, UN M49, UN Comtrade code, name, sub-region, capital, lat, lon, landlocked, groups]
 *               UN Comtrade code is usually the M49 code; leave it '' when Comtrade has no data.
 *               groups = names used on the Agreements tab, separated by ; (e.g. 'EU' or 'ASEAN; RCEP').
 *   tiers       Market-access tiers, best first; the LAST one = "no agreement".
 *               [label, default score 0–1, explanation]
 *   agreements  [short name, full name, tier label, side A, side B, status / verify]
 *               Sides are ISO3 codes or group names separated by ;. Side B empty = everyone
 *               on side A trades with everyone else on side A (a bloc). Side B filled = side A
 *               with side B only (hub-and-spoke, e.g. EU with Ukraine).
 *   indicators  Optional. World Bank indicators for "Country needs"; leave it out to use the
 *               default seven (DEFAULT_INDICATORS). Direction 1 = higher is better, -1 = lower.
 *   chains      About 25 value chains with raw, semi-processed and processed HS4 codes and an
 *               ASSUMED value multiplier.
 *   sample      Shape of the SAMPLE (synthetic) data: rough size, specialisation chapters,
 *               and who produces / processes each chain. Never real statistics.
 *   defaults    Country / product shown first on the tabs with a picker.
 *   tokens      Short texts dropped into the shared explanations (examples, warnings).
 *   about, script, abbreviations, glossary, sources, dataGaps, limits, exampleRows
 *               Region-specific lines for the About, Guide, Glossary, Data_Sources and
 *               Methodology tabs.
 *
 * Then run the menu "<Region> Trade → Switch region" and type the new key.
 * Run "Run full audit" afterwards: Health_Check lists anything missing.
 */

const REGIONS = {
  // ================================================================
  // EUROPE
  // ================================================================
  EUROPE: {
    name: 'Europe',
    adj: 'European',
    intra: 'intra-European',
    menu: 'Europe Trade',
    subLabel: 'sub-region',

    // [ISO3, UN M49, UN Comtrade code, name, sub-region, capital, capital lat, capital lon, landlocked, groups]
    // UN Comtrade uses its own code for France (251), Norway (579) and Switzerland (757, includes Liechtenstein).
    // Kosovo: XKX is the code used by the World Bank and the EU (not an ISO code); no UN M49 or Comtrade code.
    countries: [
      ['AUT', 40, 40, 'Austria', 'EU West', 'Vienna', 48.21, 16.37, true, 'EU'],
      ['BEL', 56, 56, 'Belgium', 'EU West', 'Brussels', 50.85, 4.35, false, 'EU'],
      ['BGR', 100, 100, 'Bulgaria', 'EU Central & East', 'Sofia', 42.70, 23.32, false, 'EU'],
      ['HRV', 191, 191, 'Croatia', 'EU Central & East', 'Zagreb', 45.81, 15.98, false, 'EU'],
      ['CYP', 196, 196, 'Cyprus', 'EU South', 'Nicosia', 35.17, 33.36, false, 'EU'],
      ['CZE', 203, 203, 'Czechia', 'EU Central & East', 'Prague', 50.08, 14.44, true, 'EU'],
      ['DNK', 208, 208, 'Denmark', 'EU North', 'Copenhagen', 55.68, 12.57, false, 'EU'],
      ['EST', 233, 233, 'Estonia', 'EU North', 'Tallinn', 59.44, 24.75, false, 'EU'],
      ['FIN', 246, 246, 'Finland', 'EU North', 'Helsinki', 60.17, 24.94, false, 'EU'],
      ['FRA', 250, 251, 'France', 'EU West', 'Paris', 48.86, 2.35, false, 'EU'],
      ['DEU', 276, 276, 'Germany', 'EU West', 'Berlin', 52.52, 13.40, false, 'EU'],
      ['GRC', 300, 300, 'Greece', 'EU South', 'Athens', 37.98, 23.73, false, 'EU'],
      ['HUN', 348, 348, 'Hungary', 'EU Central & East', 'Budapest', 47.50, 19.04, true, 'EU'],
      ['IRL', 372, 372, 'Ireland', 'EU North', 'Dublin', 53.35, -6.26, false, 'EU'],
      ['ITA', 380, 380, 'Italy', 'EU South', 'Rome', 41.90, 12.50, false, 'EU'],
      ['LVA', 428, 428, 'Latvia', 'EU North', 'Riga', 56.95, 24.11, false, 'EU'],
      ['LTU', 440, 440, 'Lithuania', 'EU North', 'Vilnius', 54.69, 25.28, false, 'EU'],
      ['LUX', 442, 442, 'Luxembourg', 'EU West', 'Luxembourg', 49.61, 6.13, true, 'EU'],
      ['MLT', 470, 470, 'Malta', 'EU South', 'Valletta', 35.90, 14.51, false, 'EU'],
      ['NLD', 528, 528, 'Netherlands', 'EU West', 'Amsterdam', 52.37, 4.90, false, 'EU'],
      ['POL', 616, 616, 'Poland', 'EU Central & East', 'Warsaw', 52.23, 21.01, false, 'EU'],
      ['PRT', 620, 620, 'Portugal', 'EU South', 'Lisbon', 38.72, -9.14, false, 'EU'],
      ['ROU', 642, 642, 'Romania', 'EU Central & East', 'Bucharest', 44.43, 26.10, false, 'EU'],
      ['SVK', 703, 703, 'Slovakia', 'EU Central & East', 'Bratislava', 48.15, 17.11, true, 'EU'],
      ['SVN', 705, 705, 'Slovenia', 'EU Central & East', 'Ljubljana', 46.06, 14.51, false, 'EU'],
      ['ESP', 724, 724, 'Spain', 'EU South', 'Madrid', 40.42, -3.70, false, 'EU'],
      ['SWE', 752, 752, 'Sweden', 'EU North', 'Stockholm', 59.33, 18.07, false, 'EU'],
      ['ISL', 352, 352, 'Iceland', 'EFTA & UK', 'Reykjavik', 64.15, -21.94, false, 'EFTA'],
      ['LIE', 438, '', 'Liechtenstein', 'EFTA & UK', 'Vaduz', 47.14, 9.52, true, 'EFTA'],
      ['NOR', 578, 579, 'Norway', 'EFTA & UK', 'Oslo', 59.91, 10.75, false, 'EFTA'],
      ['CHE', 756, 757, 'Switzerland', 'EFTA & UK', 'Bern', 46.95, 7.45, true, 'EFTA'],
      ['GBR', 826, 826, 'United Kingdom', 'EFTA & UK', 'London', 51.51, -0.13, false, ''],
      ['ALB', 8, 8, 'Albania', 'Western Balkans', 'Tirana', 41.33, 19.82, false, 'CEFTA; Western Balkans'],
      ['BIH', 70, 70, 'Bosnia and Herzegovina', 'Western Balkans', 'Sarajevo', 43.86, 18.41, false, 'CEFTA; Western Balkans'],
      ['XKX', '', '', 'Kosovo', 'Western Balkans', 'Pristina', 42.66, 21.17, true, 'CEFTA; Western Balkans'],
      ['MNE', 499, 499, 'Montenegro', 'Western Balkans', 'Podgorica', 42.44, 19.26, false, 'CEFTA; Western Balkans'],
      ['MKD', 807, 807, 'North Macedonia', 'Western Balkans', 'Skopje', 42.00, 21.43, true, 'CEFTA; Western Balkans'],
      ['SRB', 688, 688, 'Serbia', 'Western Balkans', 'Belgrade', 44.79, 20.45, true, 'CEFTA; Western Balkans'],
      ['UKR', 804, 804, 'Ukraine', 'Eastern neighbours & Türkiye', 'Kyiv', 50.45, 30.52, false, ''],
      ['MDA', 498, 498, 'Moldova', 'Eastern neighbours & Türkiye', 'Chisinau', 47.01, 28.86, true, 'CEFTA; CIS FTA'],
      ['BLR', 112, 112, 'Belarus', 'Eastern neighbours & Türkiye', 'Minsk', 53.90, 27.56, true, 'EAEU; CIS FTA'],
      ['TUR', 792, 792, 'Türkiye', 'Eastern neighbours & Türkiye', 'Ankara', 39.93, 32.86, false, ''],
    ],

    // Market-access tiers, best first. The last one applies when no agreement links two countries.
    // [label, default score 0–1, explanation]
    tiers: [
      ['EU single market', 1, 'Both in the EU (European Union): single market and customs union — no tariffs, no customs checks.'],
      ['EEA / EFTA', 0.9, 'EEA (European Economic Area), EFTA (European Free Trade Association) or the EU–Switzerland agreements.'],
      ['EU–Türkiye customs union', 0.8, 'Industrial goods and processed farm products move tariff-free; raw farm products are not covered.'],
      ['Free trade agreement', 0.6, 'E.g. EU–UK TCA, DCFTAs with Ukraine and Moldova, SAAs with the Western Balkans, CEFTA.'],
      ['Other', 0.3, 'No shared agreement (e.g. Belarus, under EU sanctions since 2022 — consider a lower score).'],
    ],

    // [short name, full name, tier label, side A, side B (empty = all of side A with each other), status / verify]
    // Sides hold ISO3 codes or group names from the Countries tab, separated by ;
    agreements: [
      ['EU single market', 'European Union single market and customs union', 'EU single market', 'EU', '', 'In force. 27 members since 2020.'],
      ['EEA', 'Agreement on the European Economic Area', 'EEA / EFTA', 'EU; ISL; LIE; NOR', '', 'In force since 1994 (Liechtenstein 1995).'],
      ['EFTA', 'EFTA Convention (Iceland, Liechtenstein, Norway, Switzerland)', 'EEA / EFTA', 'EFTA', '', 'In force.'],
      ['EU–CH', 'EU–Switzerland Free Trade Agreement (1972) and bilateral agreements', 'EEA / EFTA', 'EU', 'CHE', 'In force. New EU–Swiss package agreed 2024–2025: verify status.'],
      ['EU–TR CU', 'EU–Türkiye customs union (Decision 1/95)', 'EU–Türkiye customs union', 'EU', 'TUR', 'In force since 1995. Covers industrial goods; farm products only partly.'],
      ['EU–UK TCA', 'EU–UK Trade and Cooperation Agreement', 'Free trade agreement', 'EU', 'GBR', 'In force since 2021.'],
      ['EU–UA DCFTA', 'EU–Ukraine Deep and Comprehensive Free Trade Area', 'Free trade agreement', 'EU', 'UKR', 'In force since 2016. Extra tariff cuts under review: verify.'],
      ['EU–MD DCFTA', 'EU–Moldova Deep and Comprehensive Free Trade Area', 'Free trade agreement', 'EU', 'MDA', 'Applied since 2014, fully in force 2016.'],
      ['EU SAAs', 'EU Stabilisation and Association Agreements with the Western Balkans', 'Free trade agreement', 'EU', 'ALB; BIH; XKX; MNE; MKD; SRB', 'In force (North Macedonia 2004 … Kosovo 2016). Verify each.'],
      ['CEFTA', 'Central European Free Trade Agreement 2006', 'Free trade agreement', 'CEFTA', '', 'In force. Members: Western Balkans and Moldova (Kosovo represented by UNMIK).'],
      ['EFTA FTAs', 'EFTA free trade agreements with Türkiye, Ukraine and South-East Europe', 'Free trade agreement', 'EFTA', 'TUR; UKR; ALB; BIH; MNE; MKD; SRB; MDA',
        'In force for most; verify Moldova (recent) and check Kosovo (not listed).'],
      ['UK–EFTA', 'UK agreements with Iceland, Liechtenstein, Norway and Switzerland', 'Free trade agreement', 'GBR', 'ISL; LIE; NOR; CHE', 'In force since 2021–2022.'],
      ['UK FTAs', 'UK trade agreements with Türkiye, Ukraine, Moldova and Western Balkan countries', 'Free trade agreement', 'GBR',
        'TUR; UKR; MDA; ALB; MKD; SRB; XKX', 'In force since 2021. Verify; Bosnia and Herzegovina and Montenegro not listed — check.'],
      ['TR FTAs', 'Türkiye free trade agreements with Western Balkan countries and Moldova', 'Free trade agreement', 'TUR',
        'ALB; BIH; XKX; MNE; MKD; SRB; MDA', 'In force. Türkiye–Ukraine FTA signed 2022, not in force: verify.'],
      ['UA–MD', 'Ukraine–Moldova free trade agreement', 'Free trade agreement', 'UKR', 'MDA', 'Verify.'],
      ['UA FTAs', 'Ukraine free trade agreements with Montenegro and North Macedonia', 'Free trade agreement', 'UKR', 'MNE; MKD', 'Verify.'],
      ['CIS FTA', 'Commonwealth of Independent States Free Trade Area Treaty (2011)', 'Free trade agreement', 'CIS FTA', '',
        'Moldova is leaving CIS agreements: verify. Ukraine not included here because of the war.'],
    ],

    // [code, short label, full name, need key, why it matters, direction (1 = higher is better, -1 = lower is better), sample range]
    // Access to electricity is close to 100% everywhere in Europe, so energy intensity and R&D replace it.
    indicators: [
      ['EG.EGY.PRIM.PP.KD', 'Energy intensity (MJ/$)', 'Energy intensity level of primary energy (megajoules per US dollar of GDP at purchasing power parity); lower = more efficient', 'energy',
        'Energy-hungry processing (steel, aluminium, glass, fertiliser) is cheaper where energy is used efficiently.', -1, [2, 8]],
      ['NV.IND.MANF.ZS', 'Manufacturing (% of GDP)', 'Manufacturing, value added (% of GDP — Gross Domestic Product)', 'industry',
        'An existing industrial base makes new processing easier.', 1, [6, 25]],
      ['TX.VAL.MANF.ZS.UN', 'Manufactured exports (%)', 'Manufactures exports (% of merchandise exports)', 'industry',
        'Shows how much the country already sells processed goods abroad.', 1, [30, 95]],
      ['LP.LPI.OVRL.XQ', 'Logistics LPI (1–5)', 'Logistics Performance Index (LPI): overall score, 1 = low to 5 = high', 'logistics',
        'Processed goods must reach buyers quickly and cheaply.', 1, [2.4, 4.3]],
      ['SE.TER.ENRR', 'Tertiary education (%)', 'School enrollment, tertiary (% gross)', 'skills',
        'Processing plants need engineers, chemists and technicians.', 1, [25, 100]],
      ['FS.AST.PRVT.GD.ZS', 'Private credit (% of GDP)', 'Domestic credit to private sector (% of GDP)', 'finance',
        'Plants need investment and working capital.', 1, [20, 150]],
      ['IT.NET.USER.ZS', 'Internet use (%)', 'Individuals using the Internet (% of population)', 'digital',
        'Digital links help firms find buyers, meet standards and get paid.', 1, [60, 99]],
      ['GB.XPD.RSDV.GD.ZS', 'R&D spending (% of GDP)', 'Research and development expenditure (% of GDP)', 'innovation',
        'New processes (low-carbon steel, battery materials, recycling) need research and development.', 1, [0.2, 3.5]],
    ],

    // [chain, sector, raw HS4, semi-processed HS4, processed HS4, value multiplier (ASSUMPTION), needs, what processing requires]
    chains: [
      ['Iron ore & scrap → iron & steel', 'Metals', '2601, 7204', '7201, 7203, 7206, 7207', '7208, 7209, 7210, 7213, 7214, 7216, 7306, 7308', 2.0,
        'energy, finance, industry, innovation',
        'Blast furnaces or electric-arc furnaces need large amounts of energy and capital; low-carbon steel (hydrogen or scrap-based) needs research, cheap clean power and carbon-cost planning (EU ETS, CBAM).'],
      ['Bauxite, alumina & scrap → aluminium', 'Metals', '2606, 7602', '2818, 7601', '7604, 7606, 7607, 7610, 7616', 3.0,
        'energy, finance, industry',
        'Smelters need very cheap, reliable electricity (often hydropower) and large capital; remelting scrap needs sorting and much less energy.'],
      ['Copper ore & scrap → wire & cable', 'Metals', '2603, 7404', '7402, 7403', '7408, 7409, 7411, 8544', 1.3,
        'energy, finance, industry, skills',
        'Smelting and refining need power and capital; wire and cable making needs industrial skills and product standards (CE marking).'],
      ['Nickel ore → ferro-nickel & stainless steel', 'Metals', '2604', '7202, 7502', '7219, 7220, 7222', 2.0,
        'energy, finance, industry',
        'Ferro-alloy furnaces use much electricity; stainless-steel mills need large capital and skilled operators.'],
      ['Zinc & lead ores → refined metal & products', 'Metals', '2607, 2608', '7801, 7901', '7804, 7905, 7907', 1.8,
        'energy, finance, standards',
        'Refineries need power, capital and strict environmental permits (emissions, waste, water).'],
      ['Lithium & rare earths → battery materials & magnets', 'Minerals & fuels', '2530', '2805, 2825, 2836, 2846', '8505, 8507', 3.0,
        'energy, finance, skills, innovation, standards',
        'Chemical refining and magnet or cell making need power, chemicals, research, skilled staff and battery traceability rules (EU Batteries Regulation).'],
      ['Crude oil → refined fuels', 'Minerals & fuels', '2709', '', '2710', 1.3, 'finance, industry, skills, logistics',
        'Refineries need very large capital, technical skills, a reliable crude supply, and storage, pipeline and port logistics.'],
      ['Natural gas → ammonia & fertiliser', 'Minerals & fuels', '2711', '2814', '3102, 3105', 1.6, 'energy, finance, industry, skills',
        'Ammonia plants need a secure, affordable gas supply (or green hydrogen), large capital and skilled operators.'],
      ['Basic petrochemicals → polymers → plastic products', 'Chemicals', '2901, 2902', '3901, 3902, 3903, 3904', '3917, 3920, 3923, 3926', 2.0,
        'energy, industry, finance, standards',
        'Polymer plants need feedstock, energy and capital; plastic products need moulding skills and chemicals and packaging rules (REACH).'],
      ['Silica sand & quartz → glass & glass fibre', 'Stone, glass & precious', '2505, 2506', '2804, 7001', '7005, 7007, 7010, 7019', 3.0,
        'energy, finance, industry',
        'Glass furnaces run day and night on gas or electricity and need large capital; cullet (recycled glass) cuts energy use.'],
      ['Limestone & clay → cement & ceramics', 'Stone, glass & precious', '2507, 2508, 2521', '2523', '6810, 6907, 6910', 2.5,
        'energy, logistics, industry',
        'Kilns need much energy and face carbon costs (EU ETS, CBAM); heavy products need cheap road, rail or sea transport.'],
      ['Marble & granite blocks → worked stone', 'Stone, glass & precious', '2515, 2516', '', '6802', 3.0, 'skills, industry, logistics',
        'Cutting and polishing plants need skilled stone workers, machinery, design and export logistics.'],
      ['Logs → sawn wood, panels & furniture', 'Leather, wood & paper', '4403', '4407, 4408, 4410, 4411, 4412', '4418, 9403', 2.5,
        'energy, skills, standards, logistics',
        'Sawmills and panel plants need power and skills; furniture needs design, finishing and legal-timber rules (EU Deforestation Regulation, FSC or PEFC certification).'],
      ['Wood chips & recovered paper → pulp, paper & packaging', 'Leather, wood & paper', '4401, 4707', '4703, 4704, 4705', '4802, 4804, 4810, 4818, 4819', 2.0,
        'energy, finance, industry',
        'Pulp and paper mills need large capital, water, energy and a steady wood or recovered-paper supply.'],
      ['Wheat → flour, pasta & bakery', 'Agri-food', '1001', '1101, 1103', '1902, 1905', 1.6, 'energy, standards, logistics',
        'Mills and bakeries need power, storage, food-safety standards and distribution.'],
      ['Barley & hops → malt & beer', 'Agri-food', '1003, 1210', '1107', '2203', 3.0, 'energy, standards, logistics, finance',
        'Malting plants and breweries need energy, water, food-safety standards, brands and distribution networks.'],
      ['Oilseeds (sunflower, rapeseed) → vegetable oils', 'Agri-food', '1205, 1206', '', '1512, 1514, 1517', 1.6,
        'energy, finance, standards', 'Crushing and refining plants need steady power, capital and food-safety standards.'],
      ['Milk → cheese & dairy products', 'Agri-food', '0401', '0402, 0405', '0403, 0406, 1901', 2.5, 'energy, standards, logistics, skills',
        'Dairies need a cold chain, hygiene certification, skilled cheese makers and, for protected names (PDO — Protected Designation of Origin), recognised origin.'],
      ['Live animals → meat & meat products', 'Agri-food', '0102, 0103, 0104', '0201, 0202, 0203, 0204', '1601, 1602', 1.8,
        'energy, standards, logistics',
        'Slaughterhouses and meat plants need a cold chain, veterinary and hygiene certification, and reliable transport.'],
      ['Whole fish → fillets, smoked & canned fish', 'Agri-food', '0302, 0303', '0304', '0305, 1604', 1.7, 'energy, standards, logistics, skills',
        'Filleting, smoking and canning need a cold chain, trained workers and export health certification.'],
      ['Grapes → wine', 'Agri-food', '0806', '', '2204', 3.0, 'skills, standards, finance, logistics',
        'Wineries need skills, cellars and capital for ageing stock, protected-origin rules and access to distribution.'],
      ['Fruit & vegetables → juices, preserves, frozen fries & tomato paste', 'Agri-food', '0701, 0702, 0805, 0808, 0809', '1105',
        '2002, 2004, 2007, 2008, 2009', 2.0, 'energy, standards, logistics, finance',
        'Processing lines need a cold chain, packaging, food-safety standards and capital to buy the harvest.'],
      ['Raw hides & skins → leather & footwear', 'Leather, wood & paper', '4101, 4102, 4103', '4104, 4105, 4106, 4107', '4202, 4203, 6403, 6405', 3.0,
        'skills, standards, energy, finance',
        'Tanneries need water treatment and chemicals rules (REACH); footwear and bags need design and craft skills.'],
      ['Wool, cotton & flax → yarn, fabric & clothing', 'Textiles & apparel', '5101, 5201, 5301', '5105, 5112, 5205, 5208, 5209, 5306, 5309',
        '6104, 6109, 6110, 6203, 6204, 6302', 3.0, 'energy, skills, logistics, finance, industry',
        'Spinning and weaving need power and capital (Europe lost much of this capacity); clothing needs trained workers, design and fast delivery.'],
      ['Tobacco leaf → cigarettes', 'Agri-food', '2401', '', '2402', 2.5, 'industry, finance, standards',
        'Cigarette manufacturing is capital-intensive and heavily regulated (EU Tobacco Products Directive).'],
    ],

    // Sample-data shape only (NOT real statistics).
    sample: {
      // Rough relative economic size, used to scale the synthetic numbers.
      size: {
        DEU: 100, NLD: 50, FRA: 45, ITA: 45, BEL: 35, GBR: 35, ESP: 30, POL: 25, CHE: 25, TUR: 18, CZE: 16, IRL: 15,
        AUT: 14, SWE: 13, NOR: 12, HUN: 10, DNK: 9, SVK: 8, ROU: 7, FIN: 6, PRT: 6, GRC: 4, SVN: 4, UKR: 4, BGR: 3,
        LTU: 3, BLR: 3, SRB: 2.5, HRV: 2, EST: 1.5, LVA: 1.5, LUX: 1.5, MKD: 0.7, BIH: 0.6, CYP: 0.5, ISL: 0.5,
        MLT: 0.3, ALB: 0.3, MDA: 0.3, LIE: 0.3, MNE: 0.1, XKX: 0.1,
      },
      // HS2 chapters each country is (roughly) known to specialise in.
      spec: {
        DEU: [87, 84, 85, 30], FRA: [88, 30, 22, 84], NLD: [27, 84, 85, 6], ITA: [84, 62, 30, 71], BEL: [30, 29, 27, 39],
        ESP: [87, 8, 2, 30], GBR: [84, 71, 30, 87], POL: [84, 85, 94, 87], CHE: [30, 71, 90, 91], IRL: [30, 29, 90],
        AUT: [84, 87, 72], CZE: [87, 85, 84], SWE: [84, 48, 44, 26], TUR: [87, 61, 72, 62], DNK: [30, 2, 3], NOR: [27, 3],
        HUN: [87, 85], SVK: [87, 85], ROU: [87, 85, 10], FIN: [48, 44, 72], PRT: [87, 64, 48, 45], GRC: [27, 8, 76],
        SVN: [30, 87], BGR: [74, 27, 10, 24], LTU: [27, 94, 39], UKR: [10, 15, 12, 72, 26], HRV: [27, 30], EST: [85, 44, 27],
        LVA: [44, 10], LUX: [72, 39], BLR: [27, 31, 72, 44], SRB: [85, 87, 74], CYP: [30, 27], ISL: [3, 76], MLT: [85, 30],
        BIH: [94, 64, 72], MKD: [38, 71, 85], ALB: [62, 64, 26], MDA: [12, 22, 85], MNE: [76, 27], XKX: [72, 26], LIE: [84, 90],
      },
      // Who produces / processes each value chain (index = chains row).
      producers: [
        ['SWE', 'UKR', 'GBR', 'NLD', 'DEU', 'FRA', 'BEL'], ['GRC', 'TUR', 'GBR', 'DEU', 'FRA', 'NLD', 'BIH'],
        ['POL', 'BGR', 'ESP', 'PRT', 'SWE', 'SRB', 'FIN'], ['FIN', 'GRC', 'MKD', 'ALB', 'XKX'],
        ['IRL', 'SWE', 'POL', 'PRT', 'BGR', 'SRB', 'XKX', 'TUR', 'MKD', 'BIH'], ['PRT', 'SRB', 'FIN', 'DEU'],
        ['NOR', 'GBR', 'DNK', 'ROU', 'ITA', 'NLD', 'ALB'], ['NOR', 'NLD', 'GBR', 'ROU', 'DNK'],
        ['NLD', 'BEL', 'DEU', 'NOR', 'GBR'], ['BEL', 'NLD', 'DEU', 'FRA', 'NOR'], ['DEU', 'ESP', 'TUR', 'GBR', 'CZE', 'UKR', 'FRA'],
        ['PRT', 'ESP', 'ITA', 'GRC', 'TUR', 'NOR', 'BGR', 'MKD'],
        ['LVA', 'EST', 'CZE', 'SWE', 'FIN', 'ROU', 'UKR', 'DEU', 'AUT', 'BLR', 'BIH', 'HRV'],
        ['DEU', 'GBR', 'FRA', 'NLD', 'BEL', 'LVA', 'EST', 'ITA'],
        ['FRA', 'UKR', 'ROU', 'DEU', 'BGR', 'POL', 'HUN', 'LTU', 'LVA', 'CZE'], ['FRA', 'UKR', 'DEU', 'DNK', 'ROU', 'CZE', 'SVN', 'GBR'],
        ['UKR', 'ROU', 'BGR', 'FRA', 'HUN', 'CZE', 'LTU', 'LVA', 'DEU', 'MDA', 'SRB', 'SVK'],
        ['DEU', 'FRA', 'CZE', 'POL', 'NLD', 'AUT', 'LTU', 'BEL', 'SVN'], ['FRA', 'DEU', 'NLD', 'DNK', 'IRL', 'ESP', 'ROU', 'HUN'],
        ['NOR', 'DNK', 'NLD', 'ISL', 'GBR', 'ESP', 'SWE', 'IRL', 'FRA'], ['ITA', 'NLD', 'ESP', 'GRC', 'TUR', 'MKD', 'DEU'],
        ['ESP', 'NLD', 'ITA', 'POL', 'FRA', 'BEL', 'GRC', 'TUR', 'DEU', 'SRB', 'MDA'], ['DEU', 'FRA', 'NLD', 'ESP', 'IRL', 'GBR', 'POL'],
        ['GRC', 'TUR', 'FRA', 'BEL', 'ESP', 'GBR', 'BGR'], ['ITA', 'GRC', 'BGR', 'POL', 'MKD', 'TUR', 'ESP', 'SRB'],
      ],
      processors: [
        ['DEU', 'ITA', 'TUR', 'AUT', 'FRA', 'ESP', 'POL', 'BEL', 'NLD', 'SWE', 'FIN'],
        ['NOR', 'ISL', 'DEU', 'FRA', 'ESP', 'GRC', 'SVN', 'ROU', 'ITA', 'AUT', 'MNE'], ['DEU', 'POL', 'BGR', 'BEL', 'ESP', 'ITA', 'FIN'],
        ['FIN', 'GRC', 'MKD', 'BEL', 'SWE', 'DEU', 'ITA'], ['BEL', 'NLD', 'FIN', 'ESP', 'DEU', 'POL', 'ITA', 'NOR'],
        ['DEU', 'BEL', 'FIN', 'POL', 'HUN', 'SWE', 'EST', 'FRA'],
        ['NLD', 'BEL', 'DEU', 'ITA', 'ESP', 'FRA', 'GRC', 'POL', 'SWE', 'FIN', 'TUR', 'LTU', 'BLR'],
        ['NLD', 'DEU', 'BEL', 'POL', 'NOR', 'ESP', 'FRA', 'BLR', 'LTU'], ['DEU', 'BEL', 'NLD', 'ITA', 'FRA', 'POL', 'ESP'],
        ['DEU', 'FRA', 'ITA', 'CZE', 'POL', 'TUR', 'BEL', 'ESP', 'PRT'], ['ESP', 'ITA', 'TUR', 'POL', 'PRT', 'DEU', 'GRC'],
        ['ITA', 'ESP', 'PRT', 'TUR', 'GRC'], ['DEU', 'POL', 'ITA', 'AUT', 'SWE', 'LTU', 'ROU', 'CZE', 'BIH', 'SVN', 'DNK'],
        ['FIN', 'SWE', 'DEU', 'AUT', 'ITA', 'FRA', 'POL', 'PRT', 'ESP'], ['ITA', 'DEU', 'TUR', 'BEL', 'FRA', 'POL', 'NLD', 'ESP'],
        ['BEL', 'NLD', 'DEU', 'CZE', 'IRL', 'POL', 'GBR'], ['UKR', 'NLD', 'DEU', 'BEL', 'ESP', 'TUR', 'FRA', 'BGR', 'HUN'],
        ['DEU', 'NLD', 'FRA', 'DNK', 'ITA', 'IRL', 'POL', 'BEL', 'CHE', 'GRC'], ['DEU', 'ESP', 'NLD', 'POL', 'BEL', 'DNK', 'ITA', 'IRL'],
        ['POL', 'DEU', 'DNK', 'ESP', 'NLD', 'PRT', 'NOR', 'ISL', 'LTU'], ['FRA', 'ITA', 'ESP', 'PRT', 'DEU', 'AUT', 'HUN', 'MDA', 'MKD', 'BGR'],
        ['BEL', 'NLD', 'DEU', 'ESP', 'ITA', 'POL', 'TUR', 'PRT', 'GRC'], ['ITA', 'ESP', 'PRT', 'DEU', 'FRA', 'ROU', 'TUR', 'AUT'],
        ['ITA', 'TUR', 'DEU', 'ESP', 'PRT', 'ROU', 'BGR', 'POL', 'FRA', 'BEL', 'NLD', 'ALB', 'MKD'],
        ['DEU', 'POL', 'NLD', 'GRC', 'ROU', 'BGR', 'LTU', 'CHE', 'TUR'],
      ],
    },

    // Default picks on the tabs with a picker (must match names above; Product = HS2 name).
    defaults: { country: 'Germany', exporter: 'Germany', importer: 'Poland', product: 'Vehicles', needs: 'Ukraine' },

    // Short texts dropped into the shared explanations.
    tokens: {
      CTRY_TITLE: 'the 42 countries of the European region',
      CTRY_WATCH: 'Memberships and agreements change (e.g. EU enlargement, Moldova leaving CIS agreements). Verify, edit, then run step 3 again.',
      BLOCS: 'EU, EEA, EFTA, CEFTA, CIS FTA, EAEU and the agreements on the Agreements tab',
      CHAIN_BROAD: 'Some codes are broad (2530 covers many minerals, 2804 includes hydrogen).',
      CHAIN_SAY: 'We follow each raw material through its processing stages — for example iron ore and scrap, then pig iron and slabs, then steel sheet and bars.',
      CHAIN_EX: 'iron ore and scrap → steel, logs → furniture, milk → cheese, grapes → wine',
      VA_SAY: 'For every dollar of logs exported raw, someone else turns it into about two and a half dollars of sawn wood and furniture. The green part is the value given away — this page shows how much, for which countries and products.',
      VA_RAW_EX: 'Logs, scrap metal,\nraw milk… worth $1',
      VA_FIN_EX: 'Furniture, steel,\ncheese… worth about $2',
      WORK_RAW: 'Raw logs exported',
      WORK_FIN: 'Same logs made into furniture (example × 2.0)',
      HS4_EX: '4403 = logs, 9403 = furniture',
      HS4_SAY: 'This finer detail separates raw logs from furniture, which the 2-digit data cannot do.',
    },

    about: [
      'Europe is the most closely integrated trading region in the world: most EU (European Union) members sell the majority',
      'of their goods to other EU members (Eurostat publishes the exact shares each year).',
      'But integration is uneven. The Western Balkans, Ukraine, Moldova, Türkiye, EFTA (European Free Trade Association) and the UK',
      'are linked to the EU and to each other by very different agreements, and trade among them is often thinner than it could be.',
      'Many countries also still export raw materials — logs, scrap metal, grain, raw milk, flax, marble blocks — and buy back the',
      'processed products. With energy costs, critical raw materials and carbon border rules (CBAM) now high on the agenda, where',
      'processing happens matters more than before.',
    ],
    script: {
      problem: '"Europe is tightly integrated inside the EU, but links with the Western Balkans, the eastern neighbours, EFTA and the UK are uneven — and many countries still export raw materials and buy them back processed."',
      share: '"This shows how much of each country\'s exports stays in Europe. The sector table shows where the untapped potential is."',
    },
    abbreviations: [
      ['CBAM', 'Carbon Border Adjustment Mechanism — EU charge on the carbon content of imports such as steel, aluminium, cement and fertiliser'],
      ['CE marking', 'Conformité Européenne — the mark showing a product meets EU safety, health and environmental rules'],
      ['CEFTA', 'Central European Free Trade Agreement — Albania, Bosnia and Herzegovina, Kosovo, Moldova, Montenegro, North Macedonia, Serbia'],
      ['CIS', 'Commonwealth of Independent States (CIS FTA = its Free Trade Area Treaty of 2011)'],
      ['DCFTA', 'Deep and Comprehensive Free Trade Area — the EU\'s free trade agreements with Ukraine and Moldova'],
      ['EAEU', 'Eurasian Economic Union — customs union of Russia, Belarus, Kazakhstan, Armenia and Kyrgyzstan'],
      ['EEA', 'European Economic Area — the EU plus Iceland, Liechtenstein and Norway in one single market'],
      ['EFTA', 'European Free Trade Association — Iceland, Liechtenstein, Norway, Switzerland'],
      ['EU ETS', 'EU Emissions Trading System — the EU carbon price for industry and power'],
      ['FSC / PEFC', 'Forest Stewardship Council / Programme for the Endorsement of Forest Certification — sustainable-timber labels'],
      ['PDO', 'Protected Designation of Origin — EU label for food made in a named area (e.g. Parmigiano Reggiano)'],
      ['R&D', 'Research and development'],
      ['REACH', 'Registration, Evaluation, Authorisation and Restriction of Chemicals — the EU chemicals law'],
      ['SAA', 'Stabilisation and Association Agreement — the EU\'s agreements (including free trade) with Western Balkan countries'],
      ['TCA', 'Trade and Cooperation Agreement — the EU–UK agreement in force since 2021'],
      ['UK', 'United Kingdom of Great Britain and Northern Ireland'],
      ['RTA', 'Regional Trade Agreement (the World Trade Organization\'s term for free trade agreements and customs unions)'],
      ['UNMIK', 'United Nations Interim Administration Mission in Kosovo — signs CEFTA on behalf of Kosovo'],
      ['XKX', 'Code used for Kosovo by the World Bank and the EU (not an official ISO code)'],
    ],
    glossary: [
      ['EU (European Union) single market', 'The 27 EU members trade without tariffs or customs checks and share one set of product rules.'],
      ['EU customs union', 'EU members also apply one common external tariff to goods from outside the EU.'],
      ['EEA (European Economic Area)', 'Extends the EU single market to Iceland, Liechtenstein and Norway (but not the customs union).'],
      ['EFTA (European Free Trade Association)', 'Iceland, Liechtenstein, Norway and Switzerland. Switzerland is not in the EEA; it trades with the EU through bilateral agreements.'],
      ['EU–Türkiye customs union', 'Since 1995 industrial goods and processed farm products move between the EU and Türkiye without tariffs.'],
      ['DCFTA (Deep and Comprehensive Free Trade Area)', 'The EU\'s free trade agreements with Ukraine and Moldova, which also align their rules with EU law.'],
      ['SAA (Stabilisation and Association Agreement)', 'The EU\'s agreements with Western Balkan countries, including free trade in most goods.'],
      ['CEFTA (Central European Free Trade Agreement)', 'Free trade area of the Western Balkans and Moldova.'],
      ['Western Balkans', 'Albania, Bosnia and Herzegovina, Kosovo, Montenegro, North Macedonia and Serbia.'],
      ['Re-exports / Rotterdam effect', 'Goods that enter the EU through a big port (Rotterdam, Antwerp) and are counted as that country\'s trade although they are used elsewhere.'],
      ['CBAM (Carbon Border Adjustment Mechanism)', 'EU charge on the carbon emitted when making imported steel, aluminium, cement, fertiliser, electricity and hydrogen.'],
    ],
    sources: [
      ['Eurostat Comext', 'ec.europa.eu/eurostat/comext — detailed EU trade statistics (monthly, down to 8-digit products).'],
      ['EU Access2Markets', 'trade.ec.europa.eu/access-to-markets — EU tariffs, rules of origin and the list of EU trade agreements.'],
      ['EFTA', 'efta.int — EFTA free trade agreements and their status.'],
      ['WTO RTA database', 'rtais.wto.org — every regional trade agreement notified to the World Trade Organization.'],
    ],
    dataGaps: [
      '• Belarus has published little detailed trade data since 2021; its trade appears mainly through its partners\' reports (mirror data).',
      '• Liechtenstein is counted with Switzerland in UN Comtrade; Kosovo has no UN Comtrade code, so its trade appears only through partners.',
      '• Trade inside the EU is collected through a different system (Intrastat), so EU partner figures can differ from mirror figures.',
    ],
    limits: [
      '• Re-exports through big ports (the "Rotterdam effect") make the Netherlands and Belgium look like larger exporters than they are.',
      '• Access tiers ignore sanctions (Belarus), quotas (e.g. some Ukrainian farm goods) and the EU–Türkiye customs union\'s limited coverage of farm products.',
    ],
    exampleRows: [
      [2023, 'NOR', 'WLD', 'X', 27, 90000000000],
      [2023, 'NOR', 'WLD', 'M', 87, 8000000000],
      [2023, 'NOR', 'DEU', 'X', 27, 30000000000],
      [2022, 'NOR', 'WLD', 'M', 87, 7500000000],
    ],
  },

  // ================================================================
  // AFRICA — the 54 African Union member states (same data as the Africa Trade Scorecard v3.2)
  // ================================================================
  AFRICA: {
    name: 'Africa',
    adj: 'African',
    intra: 'intra-African',
    menu: 'Africa Trade',
    subLabel: 'AU region',

    // [ISO3, UN M49, UN Comtrade code, name, AU region, capital, capital lat, capital lon, landlocked, groups]
    // Groups: customs unions (SACU, EAC customs union, WAEMU, CEMAC, ECOWAS CET), RECs and AfCFTA membership.
    countries: [
      ['DZA', 12, 12, 'Algeria', 'North', 'Algiers', 36.75, 3.06, false, 'AMU; AfCFTA'],
      ['AGO', 24, 24, 'Angola', 'Southern', 'Luanda', -8.84, 13.23, false, 'SADC; ECCAS; AfCFTA'],
      ['BEN', 204, 204, 'Benin', 'West', 'Porto-Novo', 6.50, 2.60, false, 'WAEMU; ECOWAS CET; ECOWAS; AfCFTA'],
      ['BWA', 72, 72, 'Botswana', 'Southern', 'Gaborone', -24.65, 25.91, true, 'SACU; SADC; AfCFTA'],
      ['BFA', 854, 854, 'Burkina Faso', 'West', 'Ouagadougou', 12.37, -1.52, true, 'WAEMU; AfCFTA'],
      ['BDI', 108, 108, 'Burundi', 'Central', 'Gitega', -3.43, 29.92, true, 'EAC customs union; COMESA; EAC; ECCAS; AfCFTA'],
      ['CPV', 132, 132, 'Cabo Verde', 'West', 'Praia', 14.93, -23.51, false, 'ECOWAS CET; ECOWAS; AfCFTA'],
      ['CMR', 120, 120, 'Cameroon', 'Central', 'Yaoundé', 3.85, 11.50, false, 'CEMAC; ECCAS; AfCFTA'],
      ['CAF', 140, 140, 'Central African Republic', 'Central', 'Bangui', 4.39, 18.56, true, 'CEMAC; ECCAS; AfCFTA'],
      ['TCD', 148, 148, 'Chad', 'Central', "N'Djamena", 12.13, 15.06, true, 'CEMAC; ECCAS; AfCFTA'],
      ['COM', 174, 174, 'Comoros', 'East', 'Moroni', -11.70, 43.26, false, 'COMESA; SADC; AfCFTA'],
      ['COG', 178, 178, 'Congo', 'Central', 'Brazzaville', -4.27, 15.28, false, 'CEMAC; ECCAS; AfCFTA'],
      ['COD', 180, 180, 'DR Congo', 'Central', 'Kinshasa', -4.32, 15.31, false, 'COMESA; SADC; EAC; ECCAS; AfCFTA'],
      ['CIV', 384, 384, "Côte d'Ivoire", 'West', 'Yamoussoukro', 6.82, -5.28, false, 'WAEMU; ECOWAS CET; ECOWAS; AfCFTA'],
      ['DJI', 262, 262, 'Djibouti', 'East', 'Djibouti', 11.59, 43.15, false, 'COMESA; AfCFTA'],
      ['EGY', 818, 818, 'Egypt', 'North', 'Cairo', 30.04, 31.24, false, 'COMESA; AfCFTA'],
      ['GNQ', 226, 226, 'Equatorial Guinea', 'Central', 'Malabo', 3.75, 8.78, false, 'CEMAC; ECCAS; AfCFTA'],
      ['ERI', 232, 232, 'Eritrea', 'East', 'Asmara', 15.32, 38.93, false, 'COMESA'],
      ['SWZ', 748, 748, 'Eswatini', 'Southern', 'Mbabane', -26.31, 31.14, true, 'SACU; COMESA; SADC; AfCFTA'],
      ['ETH', 231, 231, 'Ethiopia', 'East', 'Addis Ababa', 9.03, 38.74, true, 'COMESA; AfCFTA'],
      ['GAB', 266, 266, 'Gabon', 'Central', 'Libreville', 0.39, 9.45, false, 'CEMAC; ECCAS; AfCFTA'],
      ['GMB', 270, 270, 'Gambia', 'West', 'Banjul', 13.45, -16.58, false, 'ECOWAS CET; ECOWAS; AfCFTA'],
      ['GHA', 288, 288, 'Ghana', 'West', 'Accra', 5.60, -0.19, false, 'ECOWAS CET; ECOWAS; AfCFTA'],
      ['GIN', 324, 324, 'Guinea', 'West', 'Conakry', 9.64, -13.58, false, 'ECOWAS CET; ECOWAS; AfCFTA'],
      ['GNB', 624, 624, 'Guinea-Bissau', 'West', 'Bissau', 11.86, -15.60, false, 'WAEMU; ECOWAS CET; ECOWAS; AfCFTA'],
      ['KEN', 404, 404, 'Kenya', 'East', 'Nairobi', -1.29, 36.82, false, 'EAC customs union; COMESA; EAC; AfCFTA'],
      ['LSO', 426, 426, 'Lesotho', 'Southern', 'Maseru', -29.31, 27.48, true, 'SACU; SADC; AfCFTA'],
      ['LBR', 430, 430, 'Liberia', 'West', 'Monrovia', 6.30, -10.80, false, 'ECOWAS CET; ECOWAS; AfCFTA'],
      ['LBY', 434, 434, 'Libya', 'North', 'Tripoli', 32.89, 13.19, false, 'AMU; COMESA; AfCFTA'],
      ['MDG', 450, 450, 'Madagascar', 'East', 'Antananarivo', -18.88, 47.51, false, 'COMESA; SADC; AfCFTA'],
      ['MWI', 454, 454, 'Malawi', 'Southern', 'Lilongwe', -13.96, 33.79, true, 'COMESA; SADC; AfCFTA'],
      ['MLI', 466, 466, 'Mali', 'West', 'Bamako', 12.64, -8.00, true, 'WAEMU; AfCFTA'],
      ['MRT', 478, 478, 'Mauritania', 'North', 'Nouakchott', 18.08, -15.98, false, 'AMU; AfCFTA'],
      ['MUS', 480, 480, 'Mauritius', 'East', 'Port Louis', -20.16, 57.50, false, 'COMESA; SADC; AfCFTA'],
      ['MAR', 504, 504, 'Morocco', 'North', 'Rabat', 34.02, -6.84, false, 'AMU; AfCFTA'],
      ['MOZ', 508, 508, 'Mozambique', 'Southern', 'Maputo', -25.97, 32.57, false, 'SADC; AfCFTA'],
      ['NAM', 516, 516, 'Namibia', 'Southern', 'Windhoek', -22.56, 17.08, false, 'SACU; SADC; AfCFTA'],
      ['NER', 562, 562, 'Niger', 'West', 'Niamey', 13.51, 2.11, true, 'WAEMU; AfCFTA'],
      ['NGA', 566, 566, 'Nigeria', 'West', 'Abuja', 9.08, 7.40, false, 'ECOWAS CET; ECOWAS; AfCFTA'],
      ['RWA', 646, 646, 'Rwanda', 'East', 'Kigali', -1.94, 30.06, true, 'EAC customs union; COMESA; EAC; ECCAS; AfCFTA'],
      ['STP', 678, 678, 'São Tomé and Príncipe', 'Central', 'São Tomé', 0.34, 6.73, false, 'ECCAS; AfCFTA'],
      ['SEN', 686, 686, 'Senegal', 'West', 'Dakar', 14.72, -17.47, false, 'WAEMU; ECOWAS CET; ECOWAS; AfCFTA'],
      ['SYC', 690, 690, 'Seychelles', 'East', 'Victoria', -4.62, 55.45, false, 'COMESA; SADC; AfCFTA'],
      ['SLE', 694, 694, 'Sierra Leone', 'West', 'Freetown', 8.48, -13.23, false, 'ECOWAS CET; ECOWAS; AfCFTA'],
      ['SOM', 706, 706, 'Somalia', 'East', 'Mogadishu', 2.05, 45.32, false, 'COMESA; EAC; AfCFTA'],
      ['ZAF', 710, 710, 'South Africa', 'Southern', 'Pretoria', -25.75, 28.19, false, 'SACU; SADC; AfCFTA'],
      ['SSD', 728, 728, 'South Sudan', 'East', 'Juba', 4.85, 31.58, true, 'EAC customs union; EAC; AfCFTA'],
      ['SDN', 729, 729, 'Sudan', 'East', 'Khartoum', 15.50, 32.56, false, 'COMESA; AfCFTA'],
      ['TZA', 834, 834, 'Tanzania', 'East', 'Dodoma', -6.16, 35.75, false, 'EAC customs union; EAC; SADC; AfCFTA'],
      ['TGO', 768, 768, 'Togo', 'West', 'Lomé', 6.14, 1.21, false, 'WAEMU; ECOWAS CET; ECOWAS; AfCFTA'],
      ['TUN', 788, 788, 'Tunisia', 'North', 'Tunis', 36.81, 10.18, false, 'AMU; COMESA; AfCFTA'],
      ['UGA', 800, 800, 'Uganda', 'East', 'Kampala', 0.35, 32.58, true, 'EAC customs union; COMESA; EAC; AfCFTA'],
      ['ZMB', 894, 894, 'Zambia', 'Southern', 'Lusaka', -15.39, 28.32, true, 'COMESA; SADC; AfCFTA'],
      ['ZWE', 716, 716, 'Zimbabwe', 'Southern', 'Harare', -17.83, 31.05, true, 'COMESA; SADC; AfCFTA'],
    ],

    tiers: [
      ['Customs union', 1, 'E.g. SACU, EAC, WAEMU, CEMAC, ECOWAS CET (full names: Guide tab).'],
      ['REC', 0.8, 'REC = Regional Economic Community (also a Free Trade Area). E.g. COMESA, SADC.'],
      ['AfCFTA', 0.6, 'AfCFTA = African Continental Free Trade Area (both countries members).'],
      ['Other', 0.3, 'No shared customs union, REC or AfCFTA membership.'],
    ],

    agreements: [
      ['SACU', 'Southern African Customs Union', 'Customs union', 'SACU', '', 'In force.'],
      ['EAC', 'East African Community customs union', 'Customs union', 'EAC customs union', '', 'In force. DR Congo and Somalia: joining, verify.'],
      ['WAEMU', 'West African Economic and Monetary Union', 'Customs union', 'WAEMU', '', 'In force.'],
      ['CEMAC', 'Economic and Monetary Community of Central Africa', 'Customs union', 'CEMAC', '', 'In force.'],
      ['ECOWAS', 'ECOWAS common external tariff (CET)', 'Customs union', 'ECOWAS CET', '', 'Mali, Burkina Faso and Niger left ECOWAS in January 2025.'],
      ['COMESA', 'Common Market for Eastern and Southern Africa', 'REC', 'COMESA', '', 'Free trade area; not all members apply it.'],
      ['SADC', 'Southern African Development Community', 'REC', 'SADC', '', 'Free trade area; verify each member.'],
      ['EAC', 'East African Community', 'REC', 'EAC', '', 'Includes members still joining the customs union.'],
      ['ECOWAS', 'Economic Community of West African States', 'REC', 'ECOWAS', '', 'Verify membership.'],
      ['ECCAS', 'Economic Community of Central African States', 'REC', 'ECCAS', '', 'Verify.'],
      ['AMU', 'Arab Maghreb Union', 'REC', 'AMU', '', 'Largely inactive.'],
      ['AfCFTA', 'African Continental Free Trade Area', 'AfCFTA', 'AfCFTA', '', 'Check ratification status at au-afcfta.org.'],
    ],

    // indicators: not set, so the default seven World Bank indicators are used.

    chains: [
    ['Cocoa → chocolate', 'Agri-food', '1801', '1803, 1804, 1805', '1806', 2.0, 'energy, finance, standards, skills',
      'Grinding and pressing plants (cocoa liquor, butter, powder), stable power, food-safety certification (e.g. HACCP, ISO 22000) and capital for plant and bean stocks.'],
    ['Coffee & tea → roasted, instant & packaged', 'Agri-food', '0901, 0902', '', '2101', 1.8, 'energy, standards, logistics, finance',
      'Roasting, extraction and packaging lines, food-safety certification, branding, and fast logistics to consumer markets.'],
    ['Cashew & nuts → kernels & snacks', 'Agri-food', '0801, 0802', '', '2008', 2.0, 'skills, standards, finance, energy',
      'Shelling and peeling plants (labour- and skill-intensive), drying, grading to buyer standards, and working capital to buy the harvest.'],
    ['Cotton → yarn, fabric & clothing', 'Textiles & apparel', '5201', '5205, 5208, 5209, 5210, 5211, 5212',
      '6104, 6105, 6106, 6109, 6110, 6203, 6204, 6205, 6206, 6211', 3.0, 'energy, skills, logistics, finance, industry',
      'Spinning and weaving need much power and capital; garment making needs trained workers, fast shipping and buyer compliance standards.'],
    ['Crude oil → refined fuels', 'Minerals & fuels', '2709', '', '2710', 1.3, 'finance, industry, skills, logistics',
      'Refineries need very large capital, technical skills, a reliable crude supply, and storage and pipeline logistics.'],
    ['Natural gas → ammonia & fertiliser', 'Minerals & fuels', '2711', '2814', '3102', 1.6, 'finance, industry, energy, skills',
      'Gas-to-ammonia and urea plants are capital-intensive and need a secure gas supply and skilled operators.'],
    ['Phosphate rock → phosphate fertiliser', 'Chemicals', '2510', '2809', '3103, 3105', 2.0, 'energy, finance, industry, logistics',
      'Acid and fertiliser plants need sulphur, water, energy, capital and bulk logistics.'],
    ['Copper ore → cathodes, wire & cable', 'Metals', '2603', '7402, 7403', '7408, 7409, 7411, 8544', 1.3, 'energy, finance, industry, skills',
      'Smelting and refining need large amounts of power and capital; wire and cable making needs industrial skills and standards.'],
    ['Cobalt → chemicals & battery materials', 'Metals', '2605', '8105, 2822', '8507', 1.8, 'energy, finance, skills, standards, industry',
      'Refining to cobalt chemicals needs power, capital and chemical skills; battery supply chains demand traceability and ESG standards.'],
    ['Iron ore → iron & steel', 'Metals', '2601', '7201, 7203, 7206, 7207', '7208, 7209, 7210, 7213, 7214, 7216, 7306, 7308', 2.5,
      'energy, finance, industry, logistics',
      'Steelmaking needs huge amounts of energy (or gas for direct reduction), capital, rail and port logistics, and industrial skills.'],
    ['Bauxite → alumina & aluminium', 'Metals', '2606', '2818, 7601', '7604, 7606, 7610, 7614, 7616', 4.0, 'energy, finance, industry, logistics',
      'Alumina refineries and especially smelters need very cheap, reliable electricity (often hydropower) and very large capital.'],
    ['Manganese & chrome ore → ferro-alloys', 'Metals', '2602, 2610', '', '7202', 2.0, 'energy, finance, industry',
      'Ferro-alloy furnaces use large amounts of electricity and capital.'],
    ['Gold & diamonds → refining, cutting & jewellery', 'Stone, glass & precious', '7102, 7108', '', '7113, 7114, 7116', 1.2,
      'skills, standards, finance',
      'Refining to international standards (e.g. LBMA accreditation), diamond cutting and jewellery design need skills, certification and secure logistics.'],
    ['Hides & skins → leather & footwear', 'Leather, wood & paper', '4101, 4102, 4103', '4104, 4105, 4106, 4107', '4202, 4203, 6403, 6405', 3.0,
      'skills, standards, energy, finance',
      'Tanneries need water treatment and environmental standards; footwear and bags need design and craft skills and buyer compliance.'],
    ['Logs → sawn wood, panels & furniture', 'Leather, wood & paper', '4403', '4407, 4408, 4412', '4418, 9403', 2.5,
      'energy, skills, standards, logistics',
      'Sawmills and panel plants need power and skills; furniture needs design, finishing and legal-timber certification.'],
    ['Oilseeds → vegetable oils', 'Agri-food', '1201, 1202, 1204, 1205, 1206, 1207', '', '1507, 1508, 1511, 1512, 1513, 1515, 1516, 1517', 1.6,
      'energy, finance, standards', 'Crushing and refining plants need steady power, capital and food-safety standards.'],
    ['Raw sugar → confectionery & drinks', 'Agri-food', '1701', '', '1704, 2202', 1.8, 'energy, standards, logistics, finance',
      'Food factories need power, food-safety certification, packaging and distribution networks.'],
    ['Cereals → flour, pasta & bakery', 'Agri-food', '1001, 1005, 1006, 1007', '1101, 1102, 1103', '1902, 1905', 1.4, 'energy, standards, logistics',
      'Mills and bakeries need power, storage, food-safety standards and distribution.'],
    ['Fish → fillets & canned fish', 'Agri-food', '0302, 0303', '0304', '1604', 1.7, 'energy, standards, logistics',
      'Cold chain, processing plants and export health certification (e.g. approval for the EU market) are essential.'],
    ['Fruit → juices & preserves', 'Agri-food', '0803, 0804, 0805', '', '2007, 2008, 2009', 1.8, 'energy, standards, logistics, finance',
      'Juice and canning lines need cold chain, packaging, food-safety standards and capital.'],
    ['Tobacco leaf → cigarettes', 'Agri-food', '2401', '', '2402', 2.5, 'industry, finance, standards',
      'Cigarette manufacturing is capital-intensive and heavily regulated.'],
    ['Natural rubber → tyres & gloves', 'Plastics & rubber', '4001', '', '4011, 4015', 2.0, 'energy, industry, finance, skills',
      'Tyre plants need capital, chemicals, power and skills; gloves need medical-grade standards.'],
    ['Lithium & graphite → battery materials', 'Minerals & fuels', '2504, 2530', '2825, 2836, 3801', '8507', 3.0,
      'energy, finance, skills, industry, standards',
      'Chemical refining (lithium hydroxide or carbonate, battery-grade graphite) needs power, chemicals, capital and strict traceability standards.'],
    ['Live animals → meat', 'Agri-food', '0102, 0104', '', '0201, 0202, 0204, 1602', 1.5, 'energy, standards, logistics',
      'Abattoirs need cold chain, veterinary and hygiene certification, and reliable transport.'],
    ['Cassava → starch & flour products', 'Agri-food', '0714', '', '1108, 1903', 2.0, 'energy, skills, standards',
      'Starch and flour plants need drying equipment, power and food-safety standards.'],
    ],

    sample: {
      size: {
      ZAF: 100, NGA: 60, DZA: 50, EGY: 45, MAR: 40, AGO: 35, LBY: 30, COD: 25, GHA: 18, TUN: 18,
      CIV: 16, ZMB: 10, KEN: 8, COG: 8, GIN: 8, TZA: 7, GAB: 7, MOZ: 7, GNQ: 6, CMR: 6, BWA: 6,
      NAM: 6, ZWE: 6, SEN: 5, MLI: 5, BFA: 5, ETH: 4, UGA: 4, SDN: 4, TCD: 4, MDG: 3, BEN: 3,
      MRT: 3, MUS: 2.5, SWZ: 2, SSD: 2, NER: 1.5, TGO: 1.5, RWA: 1.5, LBR: 1.5, MWI: 1, LSO: 1,
      SLE: 1, DJI: 0.8, SOM: 0.8, SYC: 0.8, ERI: 0.5, CAF: 0.3, BDI: 0.3, GNB: 0.3, CPV: 0.3,
      GMB: 0.2, COM: 0.1, STP: 0.05,
      },
      spec: {
      NGA: [27], AGO: [27], DZA: [27], LBY: [27], GNQ: [27], COG: [27], GAB: [27, 44], TCD: [27, 52],
      SSD: [27], CIV: [18, 40, 8], GHA: [18, 71, 27], CMR: [18, 27, 44], ETH: [9, 7, 12],
      KEN: [9, 6, 7], UGA: [9, 3], TZA: [71, 9, 24], ZAF: [71, 26, 87, 72, 8], ZMB: [74],
      COD: [74, 81, 26], BWA: [71], NAM: [71, 3, 26], GIN: [26, 71], MLI: [71, 52], BFA: [71, 52],
      EGY: [27, 31, 39, 8], MAR: [31, 85, 87, 8], TUN: [85, 62, 15], SEN: [3, 27, 28],
      MUS: [62, 3, 17], MDG: [9, 62], MOZ: [27, 76], ZWE: [24, 71], MWI: [24], RWA: [9, 26],
      BEN: [52], TGO: [31], MRT: [26, 3], SDN: [1, 12, 71], SOM: [1], NER: [28], SLE: [26],
      LBR: [89, 40], CAF: [44], BDI: [9], GMB: [8], GNB: [8], CPV: [3], COM: [9], DJI: [85],
      ERI: [26], STP: [18], SYC: [3], SWZ: [17, 33], LSO: [62, 71],
      },
      producers: [
      ['CIV', 'GHA', 'CMR', 'NGA'], ['ETH', 'UGA', 'KEN', 'TZA', 'RWA', 'BDI'], ['CIV', 'NGA', 'TZA', 'GNB', 'BEN', 'MOZ', 'GHA'],
      ['BFA', 'MLI', 'BEN', 'CIV', 'TCD', 'CMR', 'EGY', 'TZA'], ['NGA', 'AGO', 'DZA', 'LBY', 'COG', 'GAB', 'GNQ', 'SSD', 'TCD', 'EGY', 'GHA'],
      ['DZA', 'NGA', 'EGY', 'MOZ', 'GNQ', 'LBY'], ['MAR', 'TUN', 'TGO', 'SEN', 'EGY', 'DZA'], ['ZMB', 'COD'], ['COD', 'ZMB', 'MDG'],
      ['ZAF', 'MRT', 'LBR', 'SLE', 'GIN'], ['GIN', 'SLE', 'GHA'], ['ZAF', 'GAB', 'GHA', 'ZWE', 'CIV'],
      ['GHA', 'ZAF', 'MLI', 'BFA', 'SDN', 'TZA', 'BWA', 'NAM', 'AGO', 'COD', 'ZWE', 'SLE'], ['ETH', 'SDN', 'NGA', 'KEN', 'SOM', 'TCD', 'MLI'],
      ['GAB', 'CMR', 'COG', 'CAF', 'COD', 'GNQ', 'LBR', 'MOZ'], ['SDN', 'NGA', 'ETH', 'TZA', 'SEN', 'BFA'], ['ZAF', 'SWZ', 'MUS', 'MWI', 'ZMB', 'SDN', 'EGY'],
      ['ZAF', 'ZMB', 'UGA', 'TZA'], ['MAR', 'MRT', 'SEN', 'NAM', 'ZAF', 'GHA', 'SYC', 'MUS'], ['MAR', 'ZAF', 'EGY', 'CIV', 'KEN', 'CMR', 'GHA'],
      ['ZWE', 'MWI', 'TZA', 'MOZ', 'ZMB'], ['CIV', 'LBR', 'NGA', 'GHA', 'CMR'], ['ZWE', 'COD', 'NAM', 'MDG', 'MOZ', 'TZA'],
      ['SOM', 'SDN', 'ETH', 'MLI', 'NER', 'TCD', 'BFA', 'MRT', 'DJI'], ['NGA', 'GHA', 'CIV', 'COD'],
      ],
      processors: [
      ['CIV', 'GHA', 'ZAF'], ['KEN'], ['CIV'], ['EGY', 'MUS', 'MAR', 'TUN', 'LSO', 'KEN', 'MDG', 'ETH'], ['DZA', 'EGY', 'NGA', 'ZAF'],
      ['EGY', 'DZA', 'NGA'], ['MAR', 'TUN', 'EGY', 'SEN', 'ZAF'], ['ZMB', 'COD', 'ZAF'], ['ZMB', 'ZAF'], ['ZAF', 'EGY', 'DZA'],
      ['MOZ', 'GHA', 'EGY', 'ZAF', 'CMR'], ['ZAF', 'ZWE'], ['ZAF', 'EGY'], ['ETH', 'KEN', 'MAR', 'TUN', 'EGY'], ['GAB', 'CMR', 'ZAF'],
      ['EGY', 'NGA', 'ZAF'], ['ZAF', 'EGY', 'KEN'], ['EGY', 'ZAF', 'NGA', 'MAR'], ['MAR', 'SEN', 'MUS', 'SYC', 'NAM', 'GHA'],
      ['MAR', 'ZAF', 'EGY', 'KEN'], ['ZAF', 'KEN', 'EGY'], ['ZAF', 'NGA'], ['MAR', 'ZAF'], ['ETH', 'BWA', 'NAM', 'SDN'], ['NGA', 'GHA'],
      ],
    },

    defaults: { country: 'Nigeria', exporter: 'Morocco', importer: 'Algeria', product: 'Vehicles', needs: 'Côte d\'Ivoire' },

    tokens: {
      CTRY_TITLE: 'the 54 AU (African Union) member states',
      CTRY_WATCH: 'Memberships change (e.g. Mali, Burkina Faso and Niger left ECOWAS in 2025). Verify, edit, then run step 3 again.',
      BLOCS: 'SACU, EAC, ECOWAS, WAEMU, CEMAC, COMESA, SADC, ECCAS, AMU, AfCFTA',
      CHAIN_BROAD: 'Some codes are broad (0901 also covers roasted coffee).',
      CHAIN_SAY: 'We follow each raw material through its processing stages — for example cocoa beans, then cocoa butter and powder, then chocolate.',
      CHAIN_EX: 'cocoa → chocolate, copper ore → cable, crude oil → fuel, cotton → clothing',
      VA_SAY: 'For every dollar of cocoa beans exported raw, someone abroad turns it into about two dollars of chocolate. The green part is the value given away — this page shows how much, for which countries and products.',
      VA_RAW_EX: 'Cocoa beans, copper ore,\ncrude oil… worth $1',
      VA_FIN_EX: 'Chocolate, cable, petrol…\nworth about $2',
      WORK_RAW: 'Raw cocoa beans exported',
      WORK_FIN: 'Same beans processed into chocolate (× 2.0)',
      HS4_EX: '1801 = cocoa beans, 1806 = chocolate',
      HS4_SAY: 'This finer detail separates raw cocoa beans from chocolate, which the 2-digit data cannot do.',
    },

    about: [
      'African countries trade far more with the rest of the world than with each other. Commonly cited estimates from UNCTAD',
      '(United Nations Conference on Trade and Development) and Afreximbank (African Export-Import Bank) put intra-African trade at',
      'around 15% of the continent\'s total trade, compared with well over half within Europe or Asia.',
      'Yet the same product is often exported by one African country and imported by another — from outside Africa.',
      'The AfCFTA (African Continental Free Trade Area) is lowering tariffs between members, so these gaps are becoming easier to close.',
    ],
    script: {
      problem: '"Africa trades far more with the rest of the world than with itself — even when a neighbour makes what we import."',
      share: '"Only a small part of each country\'s exports stays in Africa. The sector table shows where the potential is."',
    },
    abbreviations: [
      ['AES', 'Alliance of Sahel States (Alliance des États du Sahel) — Mali, Burkina Faso, Niger; left ECOWAS in January 2025'],
      ['AfCFTA', 'African Continental Free Trade Area'],
      ['Afreximbank', 'African Export-Import Bank'],
      ['AMU', 'Arab Maghreb Union'],
      ['AU', 'African Union'],
      ['CEMAC', 'Economic and Monetary Community of Central Africa (Communauté Économique et Monétaire de l\'Afrique Centrale)'],
      ['CFA franc', 'Currency of WAEMU (West African CFA franc) and CEMAC (Central African CFA franc) countries'],
      ['COMESA', 'Common Market for Eastern and Southern Africa'],
      ['EAC', 'East African Community'],
      ['ECCAS', 'Economic Community of Central African States'],
      ['ECOWAS', 'Economic Community of West African States'],
      ['LBMA', 'London Bullion Market Association — sets the standard for refined gold'],
      ['REC', 'Regional Economic Community — the regional blocs recognised by the African Union'],
      ['SACU', 'Southern African Customs Union'],
      ['SADC', 'Southern African Development Community'],
      ['UEMOA', 'Union Économique et Monétaire Ouest-Africaine (French name of WAEMU)'],
      ['WAEMU', 'West African Economic and Monetary Union'],
    ],
    glossary: [
      ['AfCFTA (African Continental Free Trade Area)', 'The agreement creating a single market across African Union members, in force since 2019, trading since 2021.'],
      ['REC (Regional Economic Community)', 'The regional blocs recognised by the African Union (e.g. ECOWAS, SADC, EAC, COMESA, ECCAS, AMU).'],
      ['SACU (Southern African Customs Union)', 'Botswana, Eswatini, Lesotho, Namibia, South Africa.'],
      ['EAC (East African Community)', 'Customs union: Kenya, Uganda, Tanzania, Rwanda, Burundi, South Sudan, DR Congo, Somalia.'],
      ['ECOWAS (Economic Community of West African States)', 'West African bloc that applies a common external tariff (CET).'],
      ['WAEMU / UEMOA (West African Economic and Monetary Union)', 'Customs and currency union (CFA franc) of 8 West African states.'],
      ['CEMAC (Economic and Monetary Community of Central Africa)', 'Customs and currency union of 6 Central African states.'],
      ['COMESA (Common Market for Eastern and Southern Africa)', '21 member states with a free trade area.'],
      ['SADC (Southern African Development Community)', '16 member states with a free trade area.'],
      ['ECCAS (Economic Community of Central African States)', 'Central African regional bloc.'],
      ['AMU (Arab Maghreb Union)', 'Algeria, Libya, Mauritania, Morocco, Tunisia (largely inactive).'],
      ['Informal cross-border trade', 'Trade that bypasses official customs recording, common across African land borders.'],
    ],
    sources: [
      ['AfCFTA Secretariat', 'au-afcfta.org — African Continental Free Trade Area membership, ratification status and tariff schedules.'],
    ],
    dataGaps: [
      '• Several African countries report late (2+ years) or not at all. After 2b, the data status lists countries with no data.',
      '• Informal cross-border trade is not recorded, so actual intra-African trade is higher than the statistics show.',
    ],
    limits: [
      '• Informal cross-border trade is not recorded, so actual intra-African trade is higher than the statistics show.',
      '• Enabler indicators are national averages; a country can have a strong industrial zone despite a low average.',
    ],
    exampleRows: [
      [2023, 'NGA', 'WLD', 'X', 27, 45000000000],
      [2023, 'NGA', 'WLD', 'M', 10, 2100000000],
      [2023, 'NGA', 'GHA', 'X', 27, 900000000],
      [2022, 'NGA', 'WLD', 'M', 10, 1900000000],
    ],
  },
};

// ------------------------------------------------------------------
// Constants shared by every region
// ------------------------------------------------------------------

const APP = {
  version: '4.6.0',
  sheets: {
    guide: 'Guide',
    health: 'Health_Check',
    about: 'About',
    dashboard: 'Dashboard',
    charts: 'Charts',
    top: 'Top_Gaps',
    country: 'Country_View',
    explain: 'Explain_Score',
    score: 'Scorecard',
    settings: 'Settings',
    method: 'Methodology',
    glossary: 'Glossary',
    sources: 'Data_Sources',
    updates: 'Refresh_&_Updates',
    faq: 'FAQ',
    countries: 'Countries',
    agreements: 'Agreements',
    products: 'Products',
    raw: 'Raw_Trade',
    vaSummary: 'Value_Addition',
    vaCharts: 'Value_Lost_Charts',
    vaScore: 'VA_Scorecard',
    needs: 'Country_Needs',
    chains: 'Value_Chains',
    enablers: 'Enablers',
    rawHs4: 'Raw_HS4',
    governance: 'Governance',
    govCompare: 'Governance_Compare',
    govData: 'Governance_Data',
    quality: 'Quality_Safety',
    qualityData: 'Quality_Safety_Data',
    economy: 'Economy',
    economyData: 'Economy_Data',
    ai: 'AI_and_Jobs',
    aiData: 'AI_Jobs_Data',
    ecoHist: 'Economy_History',
    aiHist: 'AI_Jobs_History',
    paste: 'Paste_Data',
  },
  color: {
    header: '#1f4e3d',
    headerText: '#ffffff',
    band: '#eef5f1',
    input: '#fff4d6',
    title: '#1f4e3d',
    warn: '#fce8e6',
    banner: '#eaf1fb',
    bannerText: '#1c3d6e',
  },
  fetchProp: 'CT_CURSOR',
  missingProp: 'CT_MISSING',
  versionProp: 'APP_VERSION',
  regionProp: 'REGION',
  jobProp: 'JOB_STATE',
  jobHandler: 'continueJob',
  fetchHandler: 'continueComtradeFetch', // trigger handler names — keep stable across code updates
  autoHandler: 'autoRefresh',
};

// [name, default weight, explanation] — order matches Scorecard sub-score columns.
// Words in {BRACES} are replaced with the region's wording (see t_()).
const CRITERIA = [
  ['Demand', 20, "How much the importer buys of this product from the whole world (log scale)."],
  ['Supply capacity', 15, "How much the exporter sells of this product to the whole world (log scale)."],
  ['Untapped gap', 25, "min(demand, supply) minus what already flows from exporter to importer (log scale)."],
  ['Market access', 15, "Best trade agreement both countries share (Agreements tab): {TIERS}."],
  ['Proximity', 10, "Distance between capitals, reduced if either country is landlocked."],
  ['Demand growth', 5, "Growth of the importer's world imports of this product vs. the previous year."],
  ['Competitiveness (RCA)', 10, "Exporter's Revealed Comparative Advantage (RCA) in the product vs. {R} as a whole."],
];

/** [named range, label, default, note, editable] — the access-score rows come from the region's tiers. */
function params_() {
  const R = region_();
  return [
    ['P_REGION', 'Region', R.name, 'Set by the menu: {MENU} → Switch region (rebuilds the workbook and clears data).', false],
    ['P_CREDIT', 'Chart credit (your name)', '', 'Shown at the end of every chart subtitle as "Chart by <your name>". Up to 20 characters. Charts update when you change it.', true],
    ['P_YEAR', 'Analysis year', 2023, 'Latest year analysed. The year before is used for growth. Change it, then Refresh data.', true],
    ['P_MIN_GAP', 'Minimum untapped gap (USD – US dollars)', 100000, 'Smaller opportunities are ignored.', true],
    ['P_MAX_ROWS', 'Max rows in Scorecard', 20000, 'Largest gaps are kept. Keep below ~50,000 for speed.', true],
  ].concat(R.tiers.map((tier, i) => [`P_ACC_${i + 1}`, `Access score: ${tier[0]}`, tier[1], `0–1. ${tier[2]}`, true]))
    .concat([
      ['P_LANDLOCK', 'Proximity multiplier if landlocked', 0.85, 'Applied when exporter or importer has no sea coast.', true],
      ['P_API_KEY', 'UN Comtrade API key', '', 'Free key: comtradedeveloper.un.org → subscribe to "comtrade - v1". API = Application Programming Interface.', true],
      ['P_HDI_URL', 'UNDP Human Development Index download link', 'https://hdr.undp.org/sites/default/files/2026_HDR/HDR26_Composite_indices_complete_time_series.csv', 'Free CSV file from hdr.undp.org (UNDP = United Nations Development Programme), used by menu 2h. Menu 2h looks for a newer UNDP report by itself and, when it finds one, uses it and writes its link here. If the UNDP changes its website, paste the link of its newest "composite indices complete time series" CSV file here.', true],
      ['P_STATUS', 'Data status', 'No data loaded', 'Set automatically. Shown on the Dashboard.', false],
      ['P_WB_STATUS', 'Enabler data status', 'No enabler data loaded', 'Set automatically: World Bank indicators or SAMPLE.', false],
      ['P_GOV_STATUS', 'Governance data status', 'No governance data loaded', 'Set automatically: World Bank WGI (all countries) or SAMPLE.', false],
      ['P_QS_STATUS', 'Quality and safety data status', 'No quality or safety data loaded', 'Set automatically: ILOSTAT (menu 2f), ISO Survey (Paste_Data and 2g) or SAMPLE.', false],
      ['P_AI_STATUS', 'AI and jobs data status', 'No AI and jobs data loaded', 'Set automatically: ILO generative AI exposure and IMF AI Preparedness Index (menu 2i) or SAMPLE.', false],
      ['P_ECO_STATUS', 'Economic data status', 'No economic data loaded', 'Set automatically: IMF, World Bank, ILOSTAT and UNDP (menu 2h) or SAMPLE.', false],
      ['P_SOURCE', 'Data source', 'NONE', 'Set automatically: SAMPLE, COMTRADE or OWN. Refresh uses it.', false],
      ['P_LAST_REFRESH', 'Last computed', '—', 'Set automatically when step 3 (Compute) finishes.', false],
      ['P_AUTO', 'Monthly auto-refresh', 'OFF', 'Switch with the menu: Monthly auto-refresh ON / OFF.', false],
      ['P_BUILD', 'Workbook update status', '—', 'Set automatically. Long jobs (Quick start, Update, Compute) run in steps and continue by themselves; this shows where they are.', false],
    ]);
}

// ------------------------------------------------------------------
// Value addition — shared constants
// ------------------------------------------------------------------

// [name, default weight, explanation] — order matches VA_Scorecard sub-score columns M..Q
const VA_CRITERIA = [
  ['Value at stake', 30, 'Estimated extra export value if the raw exports were processed first (log scale).'],
  ['Raw material base', 20, 'How much raw and semi-processed material the country already exports (log scale).'],
  ['Processing gap', 15, 'Part of the chain still exported raw: 1 − processing share.'],
  ['Market for processed goods', 15, 'Home imports and {R}-wide imports of the processed products (log scale).'],
  ['Readiness (enablers)', 20, 'How the country scores on the enablers this chain needs (World Bank indicators).'],
];

// World Bank WDI (World Development Indicators), used when a region does not set its own list.
// [indicator code, short label, full name, need key, why it matters, direction (1 = higher is better), sample range]
const DEFAULT_INDICATORS = [
  ['EG.ELC.ACCS.ZS', 'Electricity access (%)', 'Access to electricity (% of population)', 'energy',
    'Processing plants need reliable, affordable power.', 1, [8, 100]],
  ['NV.IND.MANF.ZS', 'Manufacturing (% of GDP)', 'Manufacturing, value added (% of GDP — Gross Domestic Product)', 'industry',
    'An existing industrial base makes new processing easier.', 1, [2, 22]],
  ['TX.VAL.MANF.ZS.UN', 'Manufactured exports (%)', 'Manufactures exports (% of merchandise exports)', 'industry',
    'Shows how much the country already sells processed goods abroad.', 1, [2, 80]],
  ['LP.LPI.OVRL.XQ', 'Logistics LPI (1–5)', 'Logistics Performance Index (LPI): overall score, 1 = low to 5 = high', 'logistics',
    'Processed goods must reach buyers quickly and cheaply.', 1, [1.8, 3.7]],
  ['SE.SEC.ENRR', 'Secondary school (%)', 'School enrollment, secondary (% gross)', 'skills',
    'Factories need trained technicians and workers.', 1, [15, 100]],
  ['FS.AST.PRVT.GD.ZS', 'Private credit (% of GDP)', 'Domestic credit to private sector (% of GDP)', 'finance',
    'Plants need investment and working capital.', 1, [3, 80]],
  ['IT.NET.USER.ZS', 'Internet use (%)', 'Individuals using the Internet (% of population)', 'digital',
    'Digital links help firms find buyers, meet standards and get paid.', 1, [5, 85]],
];

const NEED_LABELS = {
  energy: 'Reliable, affordable energy',
  industry: 'Industrial base & investment in plants',
  logistics: 'Logistics & trade facilitation',
  skills: 'Technical skills & training',
  finance: 'Access to finance / capital',
  digital: 'Digital connectivity',
  innovation: 'Research, innovation & technology',
  standards: 'Quality standards & certification (check)',
};

// What each tab shows and how to explain it. Shown as a blue box at the top of the tab
// and collected on the Guide. Each string = one line on screen (keep lines short).
// Words in {BRACES} are filled in with the region's wording (see t_()).
const TAB_HELP = {
  dashboard: {
    title: 'Dashboard — the big picture',
    what: ['Six headline numbers for {R} (tiles), one row per country ({N}), and how much untapped trade there is in each sector.'],
    read: ['Tiles = totals for the region. "{R} share of exports" = the part of a country\'s exports that goes to other countries in {R}.',
      '"Best score" = that country\'s strongest opportunity as a seller (0–100). $1.2B = 1.2 billion US dollars, $3.4M = 3.4 million.'],
    say: ['"This page shows how much {R} trades with the world compared with how much it trades with itself. The share column shows',
      ' how much of each country\'s exports stays in {R}. The sector table on the right shows where the biggest unused potential is."'],
    watch: ['Read the line under the title: if it says SAMPLE DATA the numbers are made up. Gap totals overlap, so they show scale, not an exact amount.'],
  },
  charts: {
    title: 'Charts & diagrams — see it at a glance',
    what: ['A diagram of how the index works, the weights behind the score, an illustrated "untapped gap", and six charts about {INTRA} trade.'],
    read: ['Each chart has a title and a one-line caption telling you what it shows. The small tables on the far right are the data behind the charts.'],
    say: ['"Data goes in, we look for gaps, score each gap on seven criteria, and rank them. The charts then show where {R} trades today',
      ' and where the potential is."'],
    watch: ['Charts refresh when you run step 3 (Compute). The weights, "Top 15" and "score spread" charts also update live when you change weights.'],
  },
  top: {
    title: 'Top_Gaps — the ranked shortlist',
    what: ['The best trade opportunities: "this country could sell this product to that country". Filter with the yellow cells.'],
    read: ['One row = exporter → importer → product. Untapped gap = extra trade possible per year in USD (US dollars). Score 0–100: higher = better.',
      'Current trade = what already flows between the two for that product. Market access = the best trade agreement they share.'],
    say: ['"Rank 1 is where demand, supply, market access, distance and competitiveness line up best. The importer already buys this product',
      ' abroad and the exporter already sells it abroad — they just are not trading it with each other yet."'],
    watch: ['A high score is a lead to investigate, not a guaranteed deal. Products are broad groups (HS2 = 2-digit Harmonized System code).'],
  },
  country: {
    title: 'Country_View — one country in detail',
    what: ['A profile of ONE country (pick it in the yellow cell): trade totals, top products, main partners in {R}, best opportunities both ways.'],
    read: ['Top-10 tables are by value in USD. "Best opportunities to SELL" = markets in {R} it could supply more.',
      '"Best suppliers in {R}" = countries in {R} that could supply what it now imports, often from outside {R}.'],
    say: ['"Here is this country at a glance: what it sells, what it buys, who it already trades with in {R}, and where the untapped',
      ' opportunities are — for its exporters and for its importers."'],
    watch: ['"Partner-reported" = taken from the other country\'s statistics. Zeros often mean the country did not report data for that year.'],
  },
  explain: {
    title: 'Explain_Score — why an opportunity got its score',
    what: ['Pick an exporter, importer and product: the story in words, how each of the 7 criteria added points, and a picture of the gap.'],
    read: ['Raw value = the real number. Sub-score = the number rescaled to 0–1. Points added = sub-score × share of weight × 100.',
      'All points added together = the composite score (0–100).'],
    say: ['"This opportunity scores X out of 100. Most of its points come from its strongest factor; it loses most on its weakest factor.',
      ' If we cared more about distance, we could raise that weight and the ranking would change."'],
    watch: ['Sub-scores are relative: 1 = best among all opportunities in this workbook, 0 = weakest. They are not absolute grades.'],
  },
  score: {
    title: 'Scorecard — the full composite index (the engine room)',
    what: ['Every exporter → importer → product opportunity, with its raw facts, 7 sub-scores (0–1) and the composite score (0–100).'],
    read: ['A–M = facts. N–T = sub-scores. U = composite score (live formula using the Settings weights). V–W = raw growth and RCA',
      '(Revealed Comparative Advantage). Hover over any header for a note.'],
    say: ['"This is the engine room: every pairing is scored the same way, so they can be compared fairly. The other tabs filter and summarise this table."'],
    watch: ['Do not type here — step 3 overwrites it. To sort or filter, use Data → Create a filter view so the layout is not broken.'],
  },
  settings: {
    title: 'Settings — the controls',
    what: ['How much each criterion counts: 7 trade-gap weights, 5 value-addition weights, and parameters such as the analysis year and region.'],
    read: ['Weights are relative: 20 vs 10 = twice as important; 0 = ignored. Yellow cells are editable. Grey rows are filled in automatically.'],
    say: ['"The weights are our priorities. With the default weights the size of the gap counts most. We can try other priorities and check',
      ' that the top results stay on top."'],
    watch: ['Weight changes apply instantly. Year, minimum gap, row limit, access scores and landlocked multiplier need Refresh or step 3.'],
  },
  countries: {
    title: 'Countries — {CTRY_TITLE}',
    what: ['For each country: codes (ISO3 letters, UN M49 number, UN Comtrade code), {SUB}, capital and its location, and the groups it belongs to.'],
    read: ['Groups and the Agreements tab drive the "Market access" score; capital locations drive "Proximity".',
      'Full names of every group ({BLOCS}) are in the abbreviations list on the Guide tab.'],
    say: ['"Countries linked by a trade agreement face fewer barriers, so their opportunities get a higher market-access score."'],
    watch: ['{CTRY_WATCH}'],
  },
  agreements: {
    title: 'Agreements — which trade agreements link which countries (editable)',
    what: ['One row per trade agreement: the countries or groups on each side and the market-access tier it gives. Tiers: {TIERS}.'],
    read: ['Side A and Side B hold ISO3 codes or group names from the Countries tab, separated by ;. Side B empty = all of side A with each other.',
      'Two countries get the best tier of any agreement that links them; no agreement = the last tier. Access scores per tier are on Settings.'],
    say: ['"Every pair of countries is checked against this list, so the market-access score follows the real agreements between them."'],
    watch: ['Agreements change: check the "Status / verify" column, edit, then run step 3 again. Tiers ignore product exceptions, quotas and sanctions.'],
  },
  products: {
    title: 'Products — 96 HS (Harmonized System) product groups',
    what: ['The world-standard customs product list at 2-digit (chapter) level, grouped into 12 sectors. Untick "Include" to leave a product out.'],
    read: ['Sector names feed the filters and charts. Arms (93) and art (97) are excluded by default.'],
    say: ['"Products are grouped with the same HS codes every customs office in the world uses, so our figures line up with official statistics."'],
    watch: ['2-digit groups are broad: "Cereals" mixes wheat, rice and maize. Run step 3 again after changing ticks.'],
  },
  vaSummary: {
    title: 'Value_Addition — how much each country processes before it exports',
    what: ['For each country: raw materials exported, processed goods exported, the processing share, and the value lost by exporting raw.'],
    read: ['Processing share = processed ÷ all exports in the {NCH} value chains (higher = more value added at home).',
      'Value lost = extra export value if raw exports were processed first. Round-trip = processed imports bought while exporting the raw material.'],
    say: ['"This country exports its raw materials and buys the finished products back. By processing at home it could earn roughly this much',
      ' more each year — and the Country_Needs tab shows what it would take."'],
    watch: ['Value lost is an ESTIMATE built on the value multipliers on the Value_Chains tab (assumptions you can edit). Some HS4 codes are broad.'],
  },
  health: {
    title: 'Health_Check — is everything working?',
    what: ['Live checks of every part of the workbook (data loaded, scores calculated, weights, enablers) and a full audit that scans every tab for errors.'],
    read: ['OK = fine. CHECK = needs attention — the "What to do" column says how to fix it. INFO = for your information.',
      'Section 2 fills in when you run {MENU} → Run full audit: it lists any cell showing an error such as #REF! or #N/A.'],
    say: ['"Before we present, we check this page: every line is OK, so the data is loaded, the scores are calculated and no tab shows errors."'],
    watch: ['The live checks update by themselves. The full audit is a snapshot — run it again after big changes.'],
  },
  vaCharts: {
    title: 'Value_Lost_Charts — value lost, explained with diagrams and charts',
    what: ['A diagram of how exporting raw materials loses value, the value ladder of every chain, a worked example,',
      'a live section where you pick a country and its charts redraw, and five {R}-wide charts.'],
    read: ['Grey = value of the raw material; green = value added by processing, which is lost when the material is exported raw.',
      'Each chart has a caption. The tables from column N are the data behind the charts.'],
    say: ['"{VA_SAY}"'],
    watch: ['All value-lost figures use the multipliers on Value_Chains (assumptions). Section 4 redraws when you pick another country.'],
  },
  vaScore: {
    title: 'VA_Scorecard — value-addition opportunities (country × value chain)',
    what: ['One row per country and value chain where the country exports the raw or semi-processed material, with 5 sub-scores and a score.'],
    read: ['E–L = facts in USD. M–Q = sub-scores (0–1). R = value-addition score, 0–100 (live formula using the value-addition weights on Settings).',
      'S = enablers this chain needs where the country is worse than the {RA} median. T = what the processing step requires.'],
    say: ['"The higher the score, the more value is at stake, the bigger the raw base and market, and the better prepared the country is to process it."'],
    watch: ['Do not type here — step 3 overwrites it. Readiness uses World Bank indicators; SAMPLE enabler data is synthetic.'],
  },
  needs: {
    title: 'Country_Needs — what a country needs to add value',
    what: ['Pick a country: its enablers compared with the {RA} median, its value-addition opportunities, and what each processing step requires.'],
    read: ['GAP = worse than the {RA} median on that enabler. Opportunities are sorted by value lost (largest first).',
      'Section 3 explains what it takes to process each raw material; section 4 sums it up in words.'],
    say: ['"To capture this value, this country mainly needs what is flagged as a gap here. For its biggest chain, processing requires what section 3 lists."'],
    watch: ['Worse than the median is a flag, not a verdict: check national studies. Standards and certification have no indicator, so always check them.'],
  },
  chains: {
    title: 'Value_Chains — the {NCH} value chains tracked (editable)',
    what: ['Each chain lists its raw, semi-processed and processed product codes (HS4 = 4-digit Harmonized System), a value multiplier and its needs.'],
    read: ['Value multiplier = how many times more the processed product is worth than the raw one — an ASSUMPTION; replace it with study values.',
      'Needs keywords: energy, industry, logistics, skills, finance, digital, innovation, standards. {CHAIN_BROAD}'],
    say: ['"{CHAIN_SAY}"'],
    watch: ['After editing product codes, download the data again (Refresh). After editing multipliers or needs, run step 3.'],
  },
  enablers: {
    title: 'Enablers — World Bank indicators of readiness for value addition',
    what: ['{NIND} indicators per country from the World Bank WDI (World Development Indicators): {IND_LIST}.'],
    read: ['Latest available value for each country; {IND_DIR}. "Data years" shows how recent the values are.'],
    say: ['"These show whether the basics for processing are in place — energy, skills, finance, logistics and an industrial base."'],
    watch: ['If the status says SAMPLE the values are synthetic. Menu "Fetch World Bank enabler indicators" loads real data (free, no key).'],
  },
  rawHs4: {
    title: 'Raw_HS4 — detailed trade data for the value chains',
    what: ['Exports (X) and imports (M) with the world (WLD) for the codes on the Value_Chains tab, at HS4 (4-digit) level, in USD.'],
    read: ['Same six columns as Raw_Trade, but the product column holds 4-digit HS codes (e.g. {HS4_EX}).'],
    say: ['"{HS4_SAY}"'],
    watch: ['Filled by the menu (sample or UN Comtrade). If you paste your own data, keep the six columns in this order.'],
  },
  governance: {
    title: 'Governance — rule of law, regulation and corruption control, for any country',
    what: ['Pick an indicator, a country and where to compare it: a ranking chart (chosen country in amber), the country on all six',
      'indicators against the median, and "Facts for a post": plain sentences built only from the World Bank data.'],
    read: ['Governance score 0–100 (World Bank scale): higher = better governance. It is a score, not a rank among countries.',
      'Compare within: this workbook\'s region, a World Bank region (the closest official grouping to continents) or the whole world.'],
    say: ['"On rule of law this country scores X out of 100, against a median of Y in the region. For supplier due diligence that means..."'],
    watch: ['Indicators measure perceptions from surveys and experts, with a margin of error: small gaps are not meaningful. Never post SAMPLE numbers.'],
  },
  govCompare: {
    title: 'Governance_Compare — compare countries and regions side by side',
    what: ['Up to five selections (countries, World Bank regions, this workbook\'s region or the world) on all six governance indicators,',
      'in one chart and one table, with facts for a post (highest, lowest and the gap on each indicator).'],
    read: ['A region or the world shows its median country: the middle value, so a large and a small region compare fairly.',
      'Longer bar = better governance. Governance score 0–100 (World Bank scale): higher = better.'],
    say: ['"Comparing these markets, the widest gap is on control of corruption, so that is where our supplier audits need the strongest controls."'],
    watch: ['Choose (none) to leave a row out. A median hides the spread inside a region: check single countries before drawing conclusions.'],
  },
  govData: {
    title: 'Governance_Data — World Bank governance indicators for every country',
    what: ['Six Worldwide Governance Indicators (WGI) per country as governance scores 0–100, with each country\'s World Bank region.'],
    read: ['Latest available year per country ("Data years"). Higher is better for all six. Filled by menu 2e (free, no key) or SAMPLE.'],
    say: ['"These are the World Bank\'s governance indicators, the standard source for comparing rule of law and corruption control."'],
    watch: ['If the status on Settings says SAMPLE, the values are synthetic. Do not type here; menu 2e replaces the whole tab.'],
  },
  quality: {
    title: 'Quality_Safety — ISO certificates and workplace safety, for any country',
    what: ['Pick an indicator (ISO 9001, 14001 or 45001 certificates per million people; fatal or non-fatal work injuries; labour inspectors),',
      'a country and where to compare it: a ranking chart, the country against the medians, and "Facts for a post".'],
    read: ['Certificates per million people make small and large countries comparable. For injuries, LOWER is better and the ranking shows the best first.',
      'Each country has its own data year (table on the right). The Notes column flags values that look counted differently.'],
    say: ['"This country has X ISO 9001 certificates per million people. Certificates show adoption; the real test is process ownership and audits."'],
    watch: ['Countries count injuries differently (some only insured workers), and low injury rates can mean under-reporting. Never post SAMPLE numbers.'],
  },
  qualityData: {
    title: 'Quality_Safety_Data — ISO certificates and ILO safety data per country',
    what: ['Per country: population, ISO 9001 / 14001 / 45001 certificates, fatal and non-fatal injury rates and labour inspectors, with their years.'],
    read: ['ILO columns and population come from menu 2f (free, every country). ISO columns come from Paste_Data and menu 2g (ISO has no download service).'],
    say: ['"These are the official figures: ISO Survey for certificates, the ILO for workplace safety, the World Bank for population."'],
    watch: ['Do not type here; menus 2f and 2g fill it. Check the Notes column and the years before comparing countries.'],
  },
  economy: {
    title: 'Economy — economic indicators for any country, explained in plain English',
    what: ['Pick one of {NECO} economic indicators (growth, jobs and wages, prices, money, public finances, trade, living standards), a country',
      'and where to compare it. First a plain-English explanation of the number, then a ranking chart, the country against the medians,',
      'the country year by year over the last {HISTN} years, a profile of the country on every indicator, and "Facts for a post".'],
    read: ['"Which way is better" says whether higher, lower or neither is better: for inflation, trade or interest rates neither is simply better.',
      '"What you are looking at now" explains the situation: missing values, mixed years, IMF estimates and SAMPLE data. Each country shows its latest year;',
      'section 3 shows its last {HISTN} years and says which years are missing and why.'],
    say: ['"Inflation was 5%: prices were on average about 5% higher than a year earlier. That does not mean every product rose by 5%."'],
    watch: ['Never post SAMPLE numbers. Recent IMF years can be estimates; IMF and ILO forecasts are never used. A missing value is not a zero.'],
  },
  economyData: {
    title: 'Economy_Data — economic indicators per country (IMF, World Bank, ILOSTAT, UNDP)',
    what: ['Per country: {NECO} economic indicators, each with the year of its value, plus notes on values that need care.'],
    read: ['Filled by menu 2h (free, no key, every country). Only actual figures up to last year are kept: forecasts and figures more than 10 years old are left out. "sample" = synthetic.'],
    say: ['"These are the official international figures: the IMF, the World Bank, the International Labour Organization and the UNDP."'],
    watch: ['Do not type here; menu 2h replaces it. Check the year columns and the Notes column before comparing countries.'],
  },
  ai: {
    title: 'AI_and_Jobs — how many jobs generative AI could change, and how prepared each country is',
    what: ['Pick a measure (share of workers in jobs exposed to generative AI, by group or for women and men; the IMF AI Preparedness Index;',
      'unemployment), a country and where to compare it: an explanation, a ranking, the country against the medians, the country year by year,',
      'its exposure groups, women vs men, exposure against preparedness, a profile and "Facts for a post".'],
    read: ['Exposure means generative AI could do or change many of a job\'s tasks. It is a potential, not jobs lost; exposed work can be automated or helped.',
      'Unemployment is shown for context only: no official statistic yet counts jobs lost to AI, and unemployment has many causes.'],
    say: ['"About one in four workers here is in a job that generative AI could change a lot. That is a potential, not a forecast of job losses."'],
    watch: ['Never present exposure or unemployment as job losses caused by AI. "Not elsewhere classified" does not mean safe. Never post SAMPLE numbers.'],
  },
  aiData: {
    title: 'AI_Jobs_Data — generative AI exposure of jobs (ILO) and AI preparedness (IMF) per country',
    what: ['Per country: the share of workers in each ILO generative AI exposure group (all, women, men) and the IMF AI Preparedness Index, with years.'],
    read: ['Filled by menu 2i (free, no key). Latest year up to last year; figures more than 10 years old are left out. "sample" = synthetic.'],
    say: ['"These are the ILO\'s estimates of jobs exposed to generative AI and the IMF\'s AI Preparedness Index."'],
    watch: ['Do not type here; menu 2i replaces it. The Notes column flags years with unreliable ILO figures.'],
  },
  ecoHist: {
    title: 'Economy_History — the last {HISTN} years of every economic indicator, per country',
    what: ['One row per country and indicator, with a value for each of the last {HISTN} years (an empty cell = the source has no value for that year).'],
    read: ['Filled by menu 2h together with Economy_Data. Only actual figures up to last year: forecasts are never stored. The Economy tab draws its "last {HISTN} years" chart from here.'],
    say: ['"This shows how the figure moved over ten years, not only the latest year."'],
    watch: ['Do not type here; menu 2h replaces it. Sources revise past years, so older figures can change slightly between downloads. A gap is not a zero.'],
  },
  aiHist: {
    title: 'AI_Jobs_History — the last {HISTN} years of the AI and jobs measures, per country',
    what: ['One row per country and measure, with a value for each of the last {HISTN} years (an empty cell = no value for that year).'],
    read: ['Filled by menu 2i together with AI_Jobs_Data. Many countries have only one or two survey years; the AI Preparedness Index has one year (2023).'],
    say: ['"Exposure to generative AI over the years for which the ILO has survey data."'],
    watch: ['Do not type here; menu 2i replaces it. A gap is not a zero.'],
  },
  paste: {
    title: 'Paste_Data — load ISO Survey certificates or World Bank governance figures by hand',
    what: ['A place to paste a table copied from the ISO Survey Excel file (one standard at a time) or from the World Bank WGI dataset.'],
    read: ['Choose what you paste in the yellow cell, paste the table with its heading row, then run menu 2g. Columns are found by their headings.',
      'Country names in ISO files are matched to codes; names that cannot be matched are listed so you can correct them and run 2g again.'],
    say: ['"The ISO figures come straight from the ISO Survey: we paste them here and the workbook turns them into per-million comparisons."'],
    watch: ['Paste values only, with the heading row. The ISO Survey year goes in the yellow cell. Pasting a new table replaces the old one on this tab.'],
  },
  raw: {
    title: 'Raw_Trade — the data everything is calculated from',
    what: ['One row = one country\'s exports (X) or imports (M) of one product, with the whole world (WLD) or with one partner in {R}, in USD.'],
    read: ['Reporter = the country that reported the figure. Partner = the other side of the trade. Year = calendar year of the trade.'],
    say: ['"All results come from these official figures — nothing is typed in by hand. Any number on the dashboard can be traced back to here."'],
    watch: ['Replace data with the menu (Refresh, 2a, 2b or 2c). If you paste your own data, keep exactly these six columns in this order.'],
  },
};

// Abbreviations used by every region (each region adds its own blocs), with full names.
const BASE_ABBREVIATIONS = [
  ['API', 'Application Programming Interface — the way the script downloads data automatically'],
  ['ASEAN', 'Association of Southeast Asian Nations (named as an example of a region you could add)'],
  ['B / M (in numbers)', 'Billion / million (e.g. $1.2B = 1,200,000,000 US dollars)'],
  ['BACI', 'Base pour l\'Analyse du Commerce International — CEPII\'s reconciled world trade database'],
  ['CEPII', 'Centre d\'Études Prospectives et d\'Informations Internationales (French research centre)'],
  ['CET', 'Common External Tariff'],
  ['CU', 'Customs Union'],
  ['ESG', 'Environmental, Social and Governance (standards buyers ask suppliers to meet)'],
  ['EU', 'European Union'],
  ['FAQ', 'Frequently Asked Questions'],
  ['FTA', 'Free Trade Area / Free Trade Agreement'],
  ['GDP', 'Gross Domestic Product — the value of everything a country produces in a year'],
  ['HACCP', 'Hazard Analysis and Critical Control Points — a food-safety management standard'],
  ['HS', 'Harmonized Commodity Description and Coding System — the world standard product classification'],
  ['HS2', 'Harmonized System at 2-digit (chapter) level — 96 product groups'],
  ['HS4', 'Harmonized System at 4-digit (heading) level — about 1,200 products, e.g. 1001 wheat'],
  ['HS6', 'Harmonized System at 6-digit (subheading) level — about 5,600 products'],
  ['ISO 22000', 'International food-safety management standard'],
  ['ISO3', 'ISO 3166-1 alpha-3 three-letter country code (ISO = International Organization for Standardization), e.g. DEU = Germany'],
  ['ITC', 'International Trade Centre (UN / WTO agency)'],
  ['KPI', 'Key Performance Indicator — the headline tiles on the Dashboard'],
  ['LPI', 'Logistics Performance Index (World Bank), from 1 = low to 5 = high'],
  ['M', 'Imports (trade flow code)'],
  ['M49', 'UN standard numeric country code (e.g. 276 = Germany). UN Comtrade uses it too, with a few exceptions (Countries tab)'],
  ['MJ', 'Megajoule — a unit of energy'],
  ['PPP', 'Purchasing Power Parity — adjusts for price differences between countries'],
  ['RCA', 'Revealed Comparative Advantage (Balassa index)'],
  ['UN', 'United Nations'],
  ['UN Comtrade', 'United Nations Commodity Trade Statistics Database'],
  ['UNCTAD', 'United Nations Conference on Trade and Development'],
  ['USD', 'United States dollars'],
  ['VA', 'Value addition — processing raw materials into higher-value products'],
  ['ILO', 'International Labour Organization (ILOSTAT = its statistics database)'],
  ['IMF', 'International Monetary Fund — publishes the World Economic Outlook (growth, inflation, government debt and more for every country)'],
  ['GNI', 'Gross National Income — income earned by a country\'s residents and businesses, at home and abroad'],
  ['CPI', 'Consumer Price Index — the prices households pay; its yearly change is inflation'],
  ['PPI', 'Producer Price Index — prices producers charge (not included: monthly national figures)'],
  ['HICP', 'Harmonised Index of Consumer Prices — the EU\'s comparable inflation measure (not included: EU only)'],
  ['FDI', 'Foreign Direct Investment — investment by foreign companies in businesses and property in a country'],
  ['FX', 'Foreign exchange — foreign currencies (FX reserves = foreign currency held by the central bank)'],
  ['HDI', 'Human Development Index (UNDP) — health, education and income in one number from 0 to 1'],
  ['UNDP', 'United Nations Development Programme — publishes the Human Development Report and the HDI'],
  ['M2 / M3', 'Measures of the money supply: cash plus bank deposits (broad money)'],
  ['AI', 'Artificial intelligence; GenAI = generative AI (tools that write text, code or images, such as chatbots)'],
  ['AIPI', 'AI Preparedness Index (IMF) — how ready a country is to use AI, from 0 to 1'],
  ['PMI', 'Purchasing Managers\' Index — a monthly business survey (not included: a paid product)'],
  ['ISO 9001 / 14001 / 45001', 'International standards for quality, environmental, and occupational health and safety management systems'],
  ['SDG', 'Sustainable Development Goal (United Nations); indicator 8.8.1 = fatal and non-fatal work injuries'],
  ['WGI', 'Worldwide Governance Indicators (World Bank) — rule of law, regulatory quality, government effectiveness, control of corruption, voice and accountability, political stability'],
  ['WDI', 'World Development Indicators — the World Bank\'s main database of country statistics'],
  ['WITS', 'World Integrated Trade Solution (World Bank)'],
  ['WLD', 'World — partner code meaning trade with all countries combined'],
  ['WTO', 'World Trade Organization'],
  ['X', 'Exports (trade flow code)'],
];

// Tabs whose first content row is a table header (frozen under the blue box).
const DATA_TABS = ['score', 'raw', 'countries', 'agreements', 'products', 'vaScore', 'chains', 'enablers', 'rawHs4', 'govData', 'qualityData', 'economyData', 'aiData', 'ecoHist', 'aiHist'];

function bannerLines_(key) {
  const h = TAB_HELP[key];
  const out = [];
  [['WHAT YOU SEE', h.what], ['HOW TO READ IT', h.read], ['SAY IT LIKE THIS', h.say], ['WATCH OUT', h.watch]]
    .forEach(([label, lines]) => lines.forEach((text, i) => out.push([i === 0 ? label : '', t_(text)])));
  return out;
}

/** First row below the blue explanation box (header row on data tabs). */
function top_(key) {
  return 1 + TAB_HELP[key].what.length + TAB_HELP[key].read.length + TAB_HELP[key].say.length + TAB_HELP[key].watch.length +
    (DATA_TABS.indexOf(key) >= 0 ? 1 : 2);
}

// Row positions derived from the explanation boxes above (the same for every region).
const L = (() => {
  const s = top_('settings');
  return {
    settingsWeightHead: s,
    settingsWeight: s + 1,
    settingsVaHead: s + CRITERIA.length + 3,
    settingsVa: s + CRITERIA.length + 4,
    settingsParamHead: s + CRITERIA.length + VA_CRITERIA.length + 6,
    settingsParam: s + CRITERIA.length + VA_CRITERIA.length + 7,
    scoreHead: top_('score'), scoreFirst: top_('score') + 1,
    rawHead: top_('raw'), rawFirst: top_('raw') + 1,
    ctryHead: top_('countries'), ctryFirst: top_('countries') + 1,
    agrHead: top_('agreements'), agrFirst: top_('agreements') + 1,
    prodHead: top_('products'), prodFirst: top_('products') + 1,
    vaHead: top_('vaScore'), vaFirst: top_('vaScore') + 1,
    chainsHead: top_('chains'), chainsFirst: top_('chains') + 1,
    enHead: top_('enablers'), enFirst: top_('enablers') + 1,
    hs4Head: top_('rawHs4'), hs4First: top_('rawHs4') + 1,
    govHead: top_('govData'), govFirst: top_('govData') + 1,
    qsHead: top_('qualityData'), qsFirst: top_('qualityData') + 1,
    ecoHead: top_('economyData'), ecoFirst: top_('economyData') + 1,
    aiHead: top_('aiData'), aiFirst: top_('aiData') + 1,
    ecoHistHead: top_('ecoHist'), ecoHistFirst: top_('ecoHist') + 1,
    aiHistHead: top_('aiHist'), aiHistFirst: top_('aiHist') + 1,
  };
})();

// Countries tab columns: A ISO3 · B UN M49 · C UN Comtrade code · D Country · E sub-region · F Capital ·
// G lat · H lon · I Landlocked · J Groups
const COUNTRY_COLS = 10;

/** Open-ended Scorecard column reference, e.g. sc_('B') → Scorecard!$B$8:$B */
function sc_(col) { return `Scorecard!$${col}$${L.scoreFirst}:$${col}`; }

/** Country-name column on the Countries tab (for lookups). */
function ctryName_() { return `Countries!$D$${L.ctryFirst}:$D`; }
function ctryIso_() { return `Countries!$A$${L.ctryFirst}:$A`; }

function weightCell_(i) { return `Settings!$B$${L.settingsWeight + i}`; }
function weightRange_() { return `Settings!$B$${L.settingsWeight}:$B$${L.settingsWeight + CRITERIA.length - 1}`; }

// HS 2-digit chapters (77 is reserved in the HS).
const HS2 = [
  [1, 'Live animals'], [2, 'Meat'], [3, 'Fish & seafood'], [4, 'Dairy, eggs, honey'],
  [5, 'Other animal products'], [6, 'Live plants & flowers'], [7, 'Vegetables'], [8, 'Fruit & nuts'],
  [9, 'Coffee, tea, spices'], [10, 'Cereals'], [11, 'Milling products'], [12, 'Oil seeds'],
  [13, 'Lacs, gums, resins'], [14, 'Vegetable plaiting materials'], [15, 'Fats & oils'],
  [16, 'Meat & fish preparations'], [17, 'Sugar & confectionery'], [18, 'Cocoa'],
  [19, 'Cereal preparations'], [20, 'Vegetable & fruit preparations'], [21, 'Misc. food preparations'],
  [22, 'Beverages'], [23, 'Food residues & animal feed'], [24, 'Tobacco'], [25, 'Salt, stone, cement'],
  [26, 'Ores, slag & ash'], [27, 'Mineral fuels & oil'], [28, 'Inorganic chemicals'],
  [29, 'Organic chemicals'], [30, 'Pharmaceuticals'], [31, 'Fertilisers'], [32, 'Dyes, paints, inks'],
  [33, 'Essential oils & cosmetics'], [34, 'Soaps & detergents'], [35, 'Glues & enzymes'],
  [36, 'Explosives & matches'], [37, 'Photographic goods'], [38, 'Misc. chemical products'],
  [39, 'Plastics'], [40, 'Rubber'], [41, 'Raw hides & leather'], [42, 'Leather goods & bags'],
  [43, 'Furskins'], [44, 'Wood'], [45, 'Cork'], [46, 'Basketware'], [47, 'Pulp'],
  [48, 'Paper & paperboard'], [49, 'Printed matter'], [50, 'Silk'], [51, 'Wool'], [52, 'Cotton'],
  [53, 'Other vegetable fibres'], [54, 'Man-made filaments'], [55, 'Man-made staple fibres'],
  [56, 'Wadding, twine, ropes'], [57, 'Carpets'], [58, 'Special woven fabrics'],
  [59, 'Coated textiles'], [60, 'Knitted fabrics'], [61, 'Knitted apparel'], [62, 'Woven apparel'],
  [63, 'Other textile articles'], [64, 'Footwear'], [65, 'Headgear'], [66, 'Umbrellas'],
  [67, 'Feathers & artificial flowers'], [68, 'Stone & cement articles'], [69, 'Ceramics'],
  [70, 'Glass'], [71, 'Precious stones & metals'], [72, 'Iron & steel'], [73, 'Iron & steel articles'],
  [74, 'Copper'], [75, 'Nickel'], [76, 'Aluminium'], [78, 'Lead'], [79, 'Zinc'], [80, 'Tin'],
  [81, 'Other base metals'], [82, 'Tools & cutlery'], [83, 'Misc. base metal articles'],
  [84, 'Machinery & boilers'], [85, 'Electrical equipment'], [86, 'Railway equipment'],
  [87, 'Vehicles'], [88, 'Aircraft'], [89, 'Ships & boats'], [90, 'Optical & medical instruments'],
  [91, 'Clocks & watches'], [92, 'Musical instruments'], [93, 'Arms & ammunition'],
  [94, 'Furniture & bedding'], [95, 'Toys & sports goods'], [96, 'Misc. manufactured articles'],
  [97, 'Art & antiques'],
];

// Excluded from gap analysis by default (toggle on the Products tab).
const HS_EXCLUDED = [93, 97];

// [first chapter, last chapter, sector]
const SECTORS = [
  [1, 24, 'Agri-food'], [25, 27, 'Minerals & fuels'], [28, 38, 'Chemicals'],
  [39, 40, 'Plastics & rubber'], [41, 49, 'Leather, wood & paper'], [50, 63, 'Textiles & apparel'],
  [64, 67, 'Footwear & accessories'], [68, 71, 'Stone, glass & precious'], [72, 83, 'Metals'],
  [84, 85, 'Machinery & electrical'], [86, 89, 'Transport equipment'], [90, 97, 'Other manufactures'],
];

// Sample-data shape only (NOT real statistics): chapters that make up a large share of typical
// import bills. A region can replace it with sample.importWeight.
const SAMPLE_IMPORT_WEIGHT = {
  84: 4, 85: 4, 87: 3.5, 27: 3, 10: 3, 30: 2.5, 39: 2.5, 72: 2, 73: 2, 15: 2, 17: 1.5, 38: 1.5,
  48: 1.5, 63: 1.5, 90: 1.5, 88: 1.5, 4: 1.2, 2: 1.2, 11: 1.2, 19: 1.2, 21: 1.2, 25: 1.2,
  31: 1.2, 40: 1.2, 62: 1.2, 64: 1.2, 3: 1, 22: 1, 61: 1, 69: 1, 70: 1, 94: 1,
};

// ------------------------------------------------------------------
// Region helpers
// ------------------------------------------------------------------

let REGION_CACHE_ = null;

/** The region this workbook is built for (document property, else legacy detection, else DEFAULT_REGION). */
function region_() {
  if (REGION_CACHE_) return REGION_CACHE_;
  let key = null;
  try {
    key = PropertiesService.getDocumentProperties().getProperty(APP.regionProp);
  } catch (e) {
    // simple triggers may lack permissions
  }
  if (!key || !REGIONS[key]) key = legacyRegion_() || DEFAULT_REGION;
  return useRegion_(key);
}

function useRegion_(key) {
  const R = Object.assign({ key }, REGIONS[key]);
  R.indicators = R.indicators || DEFAULT_INDICATORS;
  R.sample = Object.assign({ importWeight: SAMPLE_IMPORT_WEIGHT }, R.sample);
  REGION_CACHE_ = R;
  return R;
}

/** Stores the region for this workbook. */
function setRegion_(key) {
  PropertiesService.getDocumentProperties().setProperty(APP.regionProp, key);
  return useRegion_(key);
}

/** A workbook built by the Africa Trade Scorecard v3.x has no region property but an AfCFTA column. */
function legacyRegion_() {
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.countries);
    if (!sh || sh.getLastRow() === 0) return null;
    const vals = sh.getRange(1, 1, Math.min(sh.getLastRow(), 40), Math.min(sh.getLastColumn(), 12)).getValues();
    for (let i = 0; i < vals.length; i++) {
      if (String(vals[i][0]).trim() === 'ISO3') {
        return vals[i].some(v => /^AfCFTA/.test(String(v))) ? 'AFRICA' : null;
      }
    }
  } catch (e) {
    // not critical
  }
  return null;
}

/** Fills {TOKENS} in a text with the region's wording. Unknown tokens are left as they are. */
function t_(s) {
  const R = region_();
  const ind = R.indicators;
  // Short indicator name in lower case, keeping abbreviations such as LPI and R&D.
  const short = i => i[1].replace(/ \(.*\)$/, '').split(' ').map(w => (/^[A-Z&]{2,}$/.test(w) ? w : w.toLowerCase())).join(' ');
  const lower = ind.filter(i => i[5] < 0).map(short);
  const map = Object.assign({
    R: R.name, RA: R.adj, INTRA: R.intra, N: R.countries.length, SUB: R.subLabel, MENU: R.menu,
    TIERS: R.tiers.map(x => x[0]).join(' > '), NCH: R.chains.length, NIND: ind.length, NECO: ECO_INDICATORS.length, HISTN,
    IND_LIST: ind.map(short).join(', '),
    IND_DIR: lower.length ? `higher is better except ${lower.join(', ')}, where lower is better` : 'higher is better for all of them',
  }, R.tokens || {});
  return String(s).replace(/\{([A-Z][A-Z_]*)\}/g, (m, k) => (map[k] !== undefined ? String(map[k]) : m));
}

function cap_(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/** All abbreviations for this region, sorted. */
function abbreviations_() {
  return BASE_ABBREVIATIONS.concat(region_().abbreviations || [])
    .sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()));
}

/** Tier scores as set on Settings. */
function accessScores_() {
  return region_().tiers.map((tier, i) => Number(getParam_(`P_ACC_${i + 1}`)));
}

// ------------------------------------------------------------------
// Menu
// ------------------------------------------------------------------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu(region_().menu)
    .addItem('Quick start (build + sample data + score)', 'quickStart')
    .addSeparator()
    .addItem('Refresh data (same source) & recompute', 'refreshData')
    .addItem('2a. Load SAMPLE data (synthetic, for testing)', 'loadSampleData')
    .addItem('2b. Fetch REAL data from UN Comtrade', 'fetchComtradeData')
    .addItem('2c. Clear Raw_Trade to paste your own data', 'clearRawTrade')
    .addItem('2d. Fetch World Bank enabler indicators (free)', 'fetchWorldBankData')
    .addItem('2e. Fetch World Bank governance indicators, all countries (free)', 'fetchGovernanceData')
    .addItem('2f. Fetch ILO health and safety data, all countries (free)', 'fetchSafetyData')
    .addItem('2g. Import pasted data (ISO certificates or governance) from Paste_Data', 'importPastedData')
    .addItem('2h. Fetch economic indicators, all countries (free: IMF, World Bank, ILO, UNDP)', 'fetchEconomyData')
    .addItem('2i. Fetch AI and jobs data, all countries (free: ILO, IMF)', 'fetchAiData')
    .addItem('3. Compute scorecard, dashboard & charts', 'computeScorecard')
    .addSeparator()
    .addItem('Monthly auto-refresh ON / OFF', 'toggleAutoRefresh')
    .addItem('Update workbook after pasting new code (keeps your data)', 'upgradeWorkbook')
    .addItem('Reset workbook to defaults (deletes data)', 'buildWorkbook')
    .addItem('Run full audit (Health_Check)', 'runFullAudit')
    .addItem('Apply chart credit to all charts', 'applyChartCredit')
    .addItem('Redraw all charts', 'redrawCharts')
    .addItem('Stop a running Comtrade fetch', 'stopComtradeFetch')
    .addSeparator()
    .addItem('Switch region (rebuilds, clears data)', 'switchRegion')
    .addToUi();
  checkVersion_();
}

/** Reminds the user to run Update when the pasted code is newer than the workbook. */
function checkVersion_() {
  try {
    const ss = SpreadsheetApp.getActive();
    if (!ss.getSheetByName(APP.sheets.settings)) return;
    const built = PropertiesService.getDocumentProperties().getProperty(APP.versionProp);
    if (built !== APP.version) {
      ss.toast(`This code is version ${APP.version}; the workbook was built with ${built || 'an older version'}. ` +
        `Run ${region_().menu} → Update workbook to apply it — your data is kept.`, 'New code detected', 30);
    }
  } catch (e) {
    // simple triggers may lack permissions; the reminder is optional
  }
}

function quickStart() {
  if (!confirm_('Quick start will (re)build every tab, load SAMPLE data and compute the scorecard. ' +
      'Anything already in this workbook\'s app tabs will be replaced.\n\n' +
      'It runs in steps and may continue by itself for a few minutes: watch "Workbook update status" on Settings. Continue?')) return;
  startJob_('quick');
}

function buildWorkbook() {
  const ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName(APP.sheets.settings) &&
      !confirm_('RESET rebuilds every tab with default settings and DELETES all data (only the API key is kept).\n\n' +
        'To apply new code and keep your data, cancel and use "Update workbook" instead.\n\nReset anyway?')) return;
  startJob_('reset');
}

function loadSampleData() {
  requireBuilt_();
  if (!confirm_('Replace everything in Raw_Trade with SAMPLE (synthetic) data?')) return;
  loadSampleData_();
  notify_('Sample data loaded. Next: menu step 3 (Compute).');
}

function clearRawTrade() {
  requireBuilt_();
  if (!confirm_('Clear all rows in Raw_Trade and Raw_HS4 so you can paste your own data?')) return;
  clearSheetBody_(sheet_(APP.sheets.raw), L.rawFirst);
  clearSheetBody_(sheet_(APP.sheets.rawHs4), L.hs4First);
  setParam_('P_SOURCE', 'OWN');
  setParam_('P_STATUS', 'Own data (pasted into Raw_Trade by user)');
  sheet_(APP.sheets.raw).activate();
  notify_(`Cleared. Paste 2-digit rows into Raw_Trade (from row ${L.rawFirst}) and 4-digit rows into Raw_HS4 (from row ${L.hs4First}), then run step 3.`);
}

// ------------------------------------------------------------------
// Refresh, auto-refresh and code updates
// ------------------------------------------------------------------

/** Re-loads data from the same source as last time, then recomputes. */
function refreshData() {
  requireBuilt_();
  const source = String(getParam_('P_SOURCE'));
  if (source === 'COMTRADE') {
    startComtradeFetch_(true);
    return;
  }
  if (source === 'SAMPLE') {
    if (!confirm_('The data source is SAMPLE (synthetic). Regenerate sample data for the analysis year and recompute?\n\n' +
        'For real figures use 2b (UN Comtrade) instead.')) return;
    startJob_('sample');
    return;
  }
  if (rawCount_() > 0) {
    notify_('Recomputing from the rows in Raw_Trade. For new figures, paste them into Raw_Trade first, or use 2b (UN Comtrade).');
    startJob_('compute');
    return;
  }
  alert_('There is no data yet. Load data first: 2a (sample), 2b (UN Comtrade) or 2c (your own).');
}

/** Time-driven trigger handler (monthly). */
function autoRefresh() {
  const source = String(getParam_('P_SOURCE'));
  if (source === 'COMTRADE') startComtradeFetch_(false);
  else if (rawCount_() > 0) startJob_('compute', { interactive: false });
}

function toggleAutoRefresh() {
  requireBuilt_();
  const existing = autoTriggers_();
  if (existing.length) {
    existing.forEach(t => ScriptApp.deleteTrigger(t));
    setParam_('P_AUTO', 'OFF');
    notify_('Monthly auto-refresh is now OFF.');
    return;
  }
  if (!confirm_('Turn ON monthly auto-refresh?\n\nOn the 1st of every month (around 3–4 am) the workbook re-downloads ' +
      'UN Comtrade data (if that is the data source) and recomputes everything. Turn it off the same way.')) return;
  ScriptApp.newTrigger(APP.autoHandler).timeBased().onMonthDay(1).atHour(3).create();
  setParam_('P_AUTO', 'ON — 1st of each month, ~3 am');
  notify_('Monthly auto-refresh is now ON.');
}

function autoTriggers_() {
  return ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === APP.autoHandler);
}

/**
 * Applies new code to an existing workbook: rebuilds every tab's layout,
 * explanations and charts, then puts back data, weights, settings and edits.
 */
function upgradeWorkbook() {
  const ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName(APP.sheets.settings)) {
    startJob_('reset');
    return;
  }
  if (!confirm_(`Update this workbook to code version ${APP.version}?\n\n` +
      'Rebuilt: every tab\'s layout, explanations and charts.\n' +
      'Kept: all your data, weights, settings, API key, the region, and your Countries, Agreements, Products and Value_Chains edits.\n\n' +
      'It runs in steps and may continue by itself for a few minutes: watch "Workbook update status" on Settings.\n\n' +
      'Tip: File → Version history lets you go back if needed.')) return;
  startJob_('update');
}

/**
 * Menu: rebuilds the workbook for another region. Keeps the weights, analysis year and other
 * general settings and the API key; deletes the trade data (it belongs to the old countries).
 */
function switchRegion() {
  const ui = SpreadsheetApp.getUi();
  const R = region_();
  const keys = Object.keys(REGIONS);
  const res = ui.prompt(`${R.menu} — Switch region`,
    `This workbook is set up for ${R.name}.\n\nType the region to switch to: ` +
    keys.map(k => `${k} (${REGIONS[k].name})`).join(', ') + '.\n\n' +
    'Switching REBUILDS every tab for the new region and DELETES the trade and enabler data. ' +
    'Weights, the analysis year, other general settings and the API key are kept.', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const key = String(res.getResponseText()).trim().toUpperCase().replace(/[^A-Z_]/g, '');
  if (!REGIONS[key]) {
    alert_(`"${res.getResponseText()}" is not a region in this code. Choose one of: ${keys.join(', ')}.`);
    return;
  }
  if (key === R.key) {
    notify_(`This workbook is already set up for ${R.name}.`);
    return;
  }
  const ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName(APP.sheets.settings)) backupSettings_(ss, true);
  setRegion_(key);
  startJob_('switch');
}

/**
 * Reads everything worth keeping. Works with the current layout and with workbooks built by
 * the Africa Trade Scorecard v1–v3 (Countries with an AfCFTA column, access scores P_ACC_CU…).
 */
function snapshot_(ss, skipData) {
  const findHeader = (sh, text) => {
    if (!sh || sh.getLastRow() === 0) return 0;
    const col = sh.getRange(1, 1, Math.min(sh.getLastRow(), 40), 1).getValues();
    for (let i = 0; i < col.length; i++) if (String(col[i][0]).trim() === text) return i + 1;
    return 0;
  };
  const R = region_();
  const snap = { weights: {}, params: {}, countries: null, agreements: null, products: null, raw: [], hs4: [], enablers: [], chains: null };

  const st = ss.getSheetByName(APP.sheets.settings);
  if (st && st.getLastRow()) {
    const names = CRITERIA.map(c => c[0]).concat(VA_CRITERIA.map(c => c[0]));
    st.getRange(1, 1, st.getLastRow(), 2).getValues().forEach(r => {
      if (names.indexOf(r[0]) >= 0 && r[1] !== '') snap.weights[r[0]] = r[1];
    });
  }
  params_().forEach(p => {
    const r = ss.getRangeByName(p[0]);
    if (r) snap.params[p[0]] = r.getValue();
  });
  // Older Africa versions named the access scores differently.
  const legacyAcc = ['P_ACC_CU', 'P_ACC_REC', 'P_ACC_AFCFTA', 'P_ACC_OTHER'];
  if (R.key === 'AFRICA') {
    legacyAcc.forEach((n, i) => {
      const r = ss.getRangeByName(n);
      if (r && snap.params[`P_ACC_${i + 1}`] === undefined) snap.params[`P_ACC_${i + 1}`] = r.getValue();
    });
  }
  delete snap.params.P_REGION;
  if (!snap.params.P_SOURCE || snap.params.P_SOURCE === 'NONE') {
    const status = String(snap.params.P_STATUS || '');
    snap.params.P_SOURCE = /SAMPLE/i.test(status) ? 'SAMPLE' : /Comtrade/i.test(status) ? 'COMTRADE' :
      /Own/i.test(status) ? 'OWN' : 'NONE';
  }

  const ct = ss.getSheetByName(APP.sheets.countries);
  const ch = findHeader(ct, 'ISO3');
  if (ch && ct.getLastRow() > ch) {
    const width = Math.min(ct.getLastColumn(), COUNTRY_COLS);
    const head = ct.getRange(ch, 1, 1, width).getValues()[0].map(String);
    const rows = ct.getRange(ch + 1, 1, ct.getLastRow() - ch, width).getValues()
      .filter(r => String(r[0]).trim().length === 3);
    if (head.some(h => /^AfCFTA/.test(h))) {
      if (R.key === 'AFRICA') snap.countries = rows.map(legacyCountryRow_);
    } else if (/Groups/.test(head[COUNTRY_COLS - 1] || '')) {
      snap.countries = rows;
    }
  }
  const ag = ss.getSheetByName(APP.sheets.agreements);
  const agh = findHeader(ag, 'Agreement');
  if (agh && ag.getLastRow() > agh) {
    snap.agreements = ag.getRange(agh + 1, 1, ag.getLastRow() - agh, 6).getValues().filter(r => String(r[0]).trim());
  }
  const pr = ss.getSheetByName(APP.sheets.products);
  const ph = findHeader(pr, 'HS2');
  if (ph && pr.getLastRow() > ph) {
    snap.products = {};
    pr.getRange(ph + 1, 1, pr.getLastRow() - ph, 4).getValues()
      .forEach(r => { if (Number(r[0]) > 0) snap.products[Number(r[0])] = r[3] === true; });
  }
  const rw = skipData ? null : ss.getSheetByName(APP.sheets.raw);
  const rh = findHeader(rw, 'Year');
  if (rh && rw.getLastRow() > rh) {
    snap.raw = rw.getRange(rh + 1, 1, rw.getLastRow() - rh, 6).getValues()
      .filter(r => r[0] !== '' && r[1] !== '');
  }
  const h4 = skipData ? null : ss.getSheetByName(APP.sheets.rawHs4);
  const h4h = findHeader(h4, 'Year');
  if (h4h && h4.getLastRow() > h4h) {
    snap.hs4 = h4.getRange(h4h + 1, 1, h4.getLastRow() - h4h, 6).getValues().filter(r => r[0] !== '' && r[1] !== '');
  }
  const en = skipData ? null : ss.getSheetByName(APP.sheets.enablers);
  const enh = findHeader(en, 'ISO3');
  const nInd = R.indicators.length;
  if (enh && en.getLastRow() > enh && en.getLastColumn() === 3 + nInd) {
    const head = en.getRange(enh, 3, 1, nInd).getValues()[0].map(String);
    if (head.every((h, i) => h === R.indicators[i][1])) {
      snap.enablers = en.getRange(enh + 1, 1, en.getLastRow() - enh, 3 + nInd).getValues()
        .filter(r => String(r[0]).trim().length === 3);
    }
  }
  const gd = skipData ? null : ss.getSheetByName(APP.sheets.govData);
  const gdh = findHeader(gd, 'ISO3');
  if (gdh && gd.getLastRow() > gdh && gd.getLastColumn() === govCols_()) {
    snap.gov = gd.getRange(gdh + 1, 1, gd.getLastRow() - gdh, govCols_()).getValues().filter(r => String(r[0]).trim().length === 3);
  }
  const vc = ss.getSheetByName(APP.sheets.chains);
  const vch = findHeader(vc, 'Chain');
  if (vch && vc.getLastRow() > vch) {
    snap.chains = vc.getRange(vch + 1, 1, vc.getLastRow() - vch, 8).getValues().filter(r => String(r[0]).trim());
  }
  return snap;
}

/** Converts a Countries row of the Africa Trade Scorecard v1–v3 to the current layout. */
function legacyCountryRow_(r) {
  const known = {};
  region_().countries.forEach(c => { known[c[0]] = c; });
  const list = v => String(v || '').split(/[;,]/).map(x => x.trim()).filter(String);
  const cuTag = { EAC: 'EAC customs union', ECOWAS: 'ECOWAS CET' };
  const groups = list(r[7]).map(x => cuTag[x] || x).concat(list(r[8]));
  if (r[9] === true) groups.push('AfCFTA');
  const iso = String(r[0]).trim();
  return [iso, r[1], r[1], r[2], r[3], known[iso] ? known[iso][5] : '', r[4], r[5], r[6] === true, groups.join('; ')];
}

function restore_(snap) {
  const st = sheet_(APP.sheets.settings);
  CRITERIA.forEach((c, i) => {
    if (snap.weights[c[0]] !== undefined) st.getRange(L.settingsWeight + i, 2).setValue(snap.weights[c[0]]);
  });
  VA_CRITERIA.forEach((c, i) => {
    if (snap.weights[c[0]] !== undefined) st.getRange(L.settingsVa + i, 2).setValue(snap.weights[c[0]]);
  });
  Object.keys(snap.params).forEach(k => {
    const v = snap.params[k];
    if (k !== 'P_REGION' && v !== '' && v !== undefined && v !== null) setParam_(k, v);
  });
  setParam_('P_AUTO', autoTriggers_().length ? 'ON — 1st of each month, ~3 am' : 'OFF');

  if (snap.countries && snap.countries.length) {
    const sh = sheet_(APP.sheets.countries);
    clearSheetBody_(sh, L.ctryFirst);
    const rows = snap.countries.map(r => r.map((v, i) => (i === 8 ? v === true : v)));
    ensureRows_(sh, L.ctryFirst + rows.length);
    sh.getRange(L.ctryFirst, 1, rows.length, COUNTRY_COLS).setValues(rows);
    sh.getRange(L.ctryFirst, 9, rows.length, 1).insertCheckboxes();
  }
  if (snap.agreements && snap.agreements.length) {
    const sh = sheet_(APP.sheets.agreements);
    clearSheetBody_(sh, L.agrFirst);
    ensureRows_(sh, L.agrFirst + snap.agreements.length);
    sh.getRange(L.agrFirst, 1, snap.agreements.length, 6).setValues(snap.agreements);
  }
  if (snap.products) {
    const sh = sheet_(APP.sheets.products);
    const n = HS2.length;
    const hsCol = sh.getRange(L.prodFirst, 1, n, 1).getValues();
    const inc = sh.getRange(L.prodFirst, 4, n, 1).getValues();
    hsCol.forEach((r, i) => {
      const v = snap.products[Number(r[0])];
      if (v !== undefined) inc[i][0] = v;
    });
    sh.getRange(L.prodFirst, 4, n, 1).setValues(inc);
  }
  if (snap.raw.length) writeRaw_(snap.raw, true);
  if (snap.hs4.length) writeHs4_(snap.hs4, true);
  if (snap.chains && snap.chains.length) {
    const sh = sheet_(APP.sheets.chains);
    clearSheetBody_(sh, L.chainsFirst);
    ensureRows_(sh, L.chainsFirst + snap.chains.length);
    sh.getRange(L.chainsFirst, 3, snap.chains.length, 3).setNumberFormat('@');
    sh.getRange(L.chainsFirst, 1, snap.chains.length, 8).setValues(snap.chains.map(r => r.map(v => String(v === null ? '' : v))
      .map((v, i) => (i === 5 ? Number(v) || 1 : v))));
  }
  if (snap.gov && snap.gov.length) {
    const sh = sheet_(APP.sheets.govData);
    clearSheetBody_(sh, L.govFirst);
    ensureRows_(sh, L.govFirst + snap.gov.length);
    sh.getRange(L.govFirst, 1, snap.gov.length, govCols_()).setValues(snap.gov);
  }
  if (snap.enablers.length) {
    const sh = sheet_(APP.sheets.enablers);
    clearSheetBody_(sh, L.enFirst);
    ensureRows_(sh, L.enFirst + snap.enablers.length);
    sh.getRange(L.enFirst, 1, snap.enablers.length, snap.enablers[0].length).setValues(snap.enablers);
  }
}

// ------------------------------------------------------------------
// Build
// ------------------------------------------------------------------

/** Builds every tab in one run. Only used for a brand-new, empty workbook; menu actions use staged jobs. */
function buildWorkbook_() {
  const ss = SpreadsheetApp.getActive();
  const st = { mode: 'reset', messages: [] };
  jobSteps_('reset').forEach(([label, fn]) => fn(ss, st));
  ss.getSheetByName(APP.sheets.guide).activate();
}

// ------------------------------------------------------------------
// Staged jobs: Google stops any script run after 6 minutes ("Exceeded maximum execution time").
// Quick start, Update, Reset, Switch region, Compute, Refresh and the World Bank downloads therefore run as a
// list of steps. Each run does about 3 minutes of steps and saves its place; a trigger continues about a minute
// later. A safety-net trigger restarts the same step if Google stops a run anyway. Big data tabs stay in place.
// ------------------------------------------------------------------

/** Steps of a job. mode: quick | reset | update | switch | compute | sample | worldbank | governance | afterFetch. */
function jobSteps_(mode) {
  const keep = mode === 'update';
  const build = ['quick', 'reset', 'update', 'switch'].indexOf(mode) >= 0;
  const steps = [];
  if (mode === 'update') steps.push(['Saving your settings', ss => { setRegion_(region_().key); backupSettings_(ss, false); }]);
  if (build) {
    steps.push(['Arranging tabs', ss => arrangeTabs_(ss)]);
    steps.push(['Settings', ss => buildSettings_(ss, ss.getRangeByName('P_API_KEY') ? ss.getRangeByName('P_API_KEY').getValue() : '')]);
    steps.push(['Countries, Agreements and Products', ss => { buildCountries_(ss); buildAgreements_(ss); buildProducts_(ss); }]);
    steps.push(['Raw_Trade, Raw_HS4 and Enablers', ss => { buildRawTrade_(ss, keep); buildRawHs4_(ss, keep); buildEnablers_(ss, keep); }]);
    steps.push(['Value_Chains, Governance_Data, Quality_Safety_Data, Economy_Data, AI_Jobs_Data, the two history tabs and Paste_Data', ss => {
      buildValueChains_(ss); buildGovData_(ss, keep); buildQualityData_(ss, keep); buildEconomyData_(ss, keep); buildAiData_(ss, keep); buildHist_(ss, 'eco', keep); buildHist_(ss, 'ai', keep); buildPaste_(ss, keep);
    }]);
    steps.push(['Scorecard and VA_Scorecard', ss => { buildScorecard_(ss); buildVaScorecard_(ss); }]);
    steps.push(['Value_Addition and Value_Lost_Charts', ss => { buildValueAddition_(ss); buildValueLostCharts_(ss); }]);
    steps.push(['Country_Needs, Governance, Governance_Compare, Quality_Safety, Economy and AI_and_Jobs', ss => {
      buildCountryNeeds_(ss); buildGovernance_(ss); buildGovCompare_(ss); buildQuality_(ss); buildEconomy_(ss); buildAi_(ss);
    }]);
    steps.push(['Top_Gaps, Country_View and Dashboard', ss => { buildTopGaps_(ss); buildCountryView_(ss); buildDashboard_(ss); }]);
    steps.push(['Charts and Explain_Score', ss => { buildCharts_(ss); buildExplainScore_(ss); }]);
    steps.push(['Guide and About', ss => { buildGuide_(ss); buildAbout_(ss); }]);
    steps.push(['Methodology and Glossary', ss => { buildMethodology_(ss); buildGlossary_(ss); }]);
    steps.push(['Charts on Settings, Value_Chains, Countries and Agreements', () => { drawSettingsCharts_(); drawReferenceCharts_(); }]);
    steps.push(['Data_Sources, Refresh_&_Updates, FAQ and Health_Check', ss => {
      buildDataSources_(ss); buildUpdates_(ss); buildFaq_(ss); buildHealthCheck_(ss); colourTabs_(ss);
      PropertiesService.getDocumentProperties().setProperty(APP.versionProp, APP.version);
    }]);
  }
  if (mode === 'update') {
    steps.push(['Restoring your settings', ss => restoreSettings_(ss)]);
    steps.push(['Checking for missing data', (ss, st) => { const m = fillMissingValueAddition_(); if (m) st.messages.push(m); }]);
  }
  if (mode === 'switch') steps.push(['Restoring your general settings', ss => restoreSettings_(ss)]);
  if (mode === 'quick' || mode === 'sample') steps.push(['Loading sample data', () => loadSampleData_()]);
  if (mode === 'worldbank') steps.push(['World Bank enabler indicators', () => fetchWorldBank_()]);
  if (mode === 'afterFetch') {
    steps.push(['World Bank enabler indicators', () => {
      try { fetchWorldBank_(); } catch (e) { setParam_('P_WB_STATUS', 'World Bank download failed: ' + e.message); }
    }]);
  }
  if (mode === 'worldbank' || mode === 'afterFetch') {
    steps.push(['World Bank governance indicators', () => {
      try { fetchGovernance_(); } catch (e) { setParam_('P_GOV_STATUS', 'World Bank governance download failed: ' + e.message); }
    }]);
  }
  if (mode === 'governance') steps.push(['World Bank governance indicators', () => fetchGovernance_()]);
  if (mode === 'safety' || mode === 'afterFetch' || mode === 'worldbank') {
    steps.push(['ILO health and safety data and World Bank population', () => {
      try { fetchSafety_(); } catch (e) { setParam_('P_QS_STATUS', 'ILO / population download failed: ' + e.message); }
    }]);
  }
  if (mode === 'economy' || mode === 'afterFetch' || mode === 'worldbank') {
    steps.push(['Economic indicators: IMF World Economic Outlook and UNDP Human Development Index', () => ecoStep_('imf')]);
    steps.push(['Economic indicators: World Bank', () => ecoStep_('wb')]);
    steps.push(['Economic indicators: ILOSTAT jobs and wages', () => ecoStep_('ilo')]);
  }
  if (mode === 'ai' || mode === 'afterFetch' || mode === 'worldbank') {
    steps.push(['AI and jobs: ILO generative AI exposure and IMF AI Preparedness Index', () => aiStep_()]);
  }
  if (['quick', 'update', 'compute', 'sample', 'worldbank', 'afterFetch'].indexOf(mode) >= 0) {
    steps.push(['Scoring trade gaps (Scorecard)', (ss, st) => { if (rawCount_() > 0) st.scored = computeTrade_('score'); }]);
    steps.push(['Dashboard and Charts tabs', () => { if (rawCount_() > 0) computeTrade_('charts'); }]);
    steps.push(['Charts on Top_Gaps, Country_View and Explain_Score', () => {
      if (rawCount_() > 0) { drawTopGapsChart_(); drawCountryViewCharts_(); drawExplainChart_(); }
    }]);
    steps.push(['Scoring value addition (VA_Scorecard and Value_Addition)', () => {
      if (rawCount_() > 0) computeValueAddition_('tables');
      drawNeedsChart_();
    }]);
    steps.push(['Value_Lost_Charts', () => { if (rawCount_() > 0) computeValueAddition_('charts'); }]);
  }
  if (['quick', 'update', 'compute', 'sample', 'worldbank', 'afterFetch', 'governance', 'safety', 'economy', 'ai'].indexOf(mode) >= 0) {
    steps.push(['Economy charts, profile and facts', () => drawEconomy_()]);
    steps.push(['AI_and_Jobs charts, profile and facts', () => drawAi_()]);
    steps.push(['Governance and Quality_Safety charts', () => {
      drawGovernance_();
      drawGovCompare_();
      drawQuality_();
      drawSettingsCharts_();
      drawReferenceCharts_();
      if (['governance', 'safety', 'economy', 'ai'].indexOf(mode) < 0 && rawCount_() > 0) {
        setParam_('P_LAST_REFRESH', Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm'));
      }
    }]);
  }
  return steps;
}

/** What the user is told when a job finishes. */
function jobDoneMessage_(st) {
  const R = region_();
  const scored = st.scored ? ` ${Number(st.scored).toLocaleString()} opportunities scored.` : '';
  return {
    quick: 'Quick start finished: sample data loaded and scored. Open the Dashboard.' + scored,
    reset: 'Workbook reset. Next: load data (menu 2a, 2b or 2c).',
    update: `Workbook updated to version ${APP.version} (${R.name}). Your data and settings were kept.` + scored,
    switch: `Workbook rebuilt for ${R.name}. Reload the browser tab so the menu is renamed to "${R.menu}", then load data: Quick start (sample) or 2b (UN Comtrade).`,
    compute: 'Scorecard, dashboard and charts are up to date.' + scored,
    sample: 'Sample data loaded and scored.' + scored,
    worldbank: 'World Bank indicators loaded and the workbook recomputed.' + scored,
    governance: 'Governance indicators loaded for every country. See the Governance and Governance_Compare tabs.',
    ai: 'AI and jobs data loaded. See the AI_and_Jobs tab; the status on Settings lists any source that failed.',
    economy: 'Economic indicators loaded for every country. See the Economy tab; the status on Settings lists any source that failed.',
    safety: 'ILO health and safety data loaded. See the Quality_Safety tab; paste ISO certificates via Paste_Data and 2g.',
    afterFetch: 'UN Comtrade download finished; World Bank indicators loaded and everything recomputed.' + scored,
  }[st.mode] || 'Done.';
}

/**
 * Starts a job. opts.interactive = false when called from a trigger (no dialogs);
 * opts.defer = true starts it about a minute later in a fresh run (used at the end of a long download).
 */
function startJob_(mode, opts) {
  opts = opts || {};
  const interactive = opts.interactive !== false;
  const props = PropertiesService.getDocumentProperties();
  const running = props.getProperty(APP.jobProp);
  if (running) {
    if (!interactive) return;
    if (!confirm_('An update or calculation is already running in the background (see "Workbook update status" on Settings).\n\n' +
        'Start this one instead? The running one is stopped.')) return;
  }
  deleteJobTriggers_();
  props.setProperty(APP.jobProp, JSON.stringify({ mode, step: 0, tries: 0, messages: [], interactive }));
  if (opts.defer) {
    ScriptApp.newTrigger(APP.jobHandler).timeBased().after(60 * 1000).create();
    jobProgress_(`Waiting: "${mode}" starts in about a minute.`);
    return;
  }
  runJob_();
}

/** Trigger handler: continues a staged job. Keep the name stable across code updates. */
function continueJob() {
  deleteJobTriggers_();
  runJob_();
}

function jobProgress_(text) {
  try { setParam_('P_BUILD', text); } catch (e) { /* Settings not built yet */ }
}

function runJob_() {
  const props = PropertiesService.getDocumentProperties();
  const saved = props.getProperty(APP.jobProp);
  if (!saved) return;
  const st = JSON.parse(saved);
  const steps = jobSteps_(st.mode);
  const ss = SpreadsheetApp.getActive();
  const started = Date.now();
  // Safety net: if Google stops this run at its 6-minute limit, this trigger resumes at the same step.
  ScriptApp.newTrigger(APP.jobHandler).timeBased().after(8 * 60 * 1000).create();
  let ran = 0;
  while (st.step < steps.length) {
    if (ran > 0 && Date.now() - started > JOB_BUDGET_MS) {
      deleteJobTriggers_();
      ScriptApp.newTrigger(APP.jobHandler).timeBased().after(60 * 1000).create();
      const msg = `In progress: ${st.step} of ${steps.length} steps done. It continues by itself in about a minute; please wait and do not edit.`;
      jobProgress_(msg);
      notify_(msg);
      return;
    }
    const [label, fn] = steps[st.step];
    st.tries = (st.tries || 0) + 1;
    if (st.tries > 3) {
      props.deleteProperty(APP.jobProp);
      deleteJobTriggers_();
      jobProgress_(`Stopped at step "${label}" after 3 attempts. Run the menu item again; if it repeats, send this line to whoever maintains the code.`);
      notify_(`Stopped at step "${label}". See "Workbook update status" on Settings.`, true);
      return;
    }
    props.setProperty(APP.jobProp, JSON.stringify(st));
    jobProgress_(`In progress: step ${st.step + 1} of ${steps.length} (${label})…`);
    notify_(`Step ${st.step + 1} of ${steps.length}: ${label}…`);
    try {
      fn(ss, st);
    } catch (e) {
      props.deleteProperty(APP.jobProp);
      deleteJobTriggers_();
      jobProgress_(`Stopped at step "${label}": ${e.message}`);
      notify_(`Stopped at step "${label}": ${e.message}`, true);
      return;
    }
    st.step++;
    st.tries = 0;
    ran++;
    props.setProperty(APP.jobProp, JSON.stringify(st));
  }
  props.deleteProperty(APP.jobProp);
  deleteJobTriggers_();
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  jobProgress_(`Done (${st.mode}, version ${APP.version}, ${stamp})`);
  const target = ss.getSheetByName(st.mode === 'quick' ? APP.sheets.dashboard
    : ['reset', 'update', 'switch'].indexOf(st.mode) >= 0 ? APP.sheets.guide : null);
  try { if (target) target.activate(); } catch (e) { /* no UI in a trigger */ }
  const done = jobDoneMessage_(st);
  if (st.mode === 'switch') alert_(done); else notify_(done);
  st.messages.forEach(m => alert_(m));
}

/** Time a run spends on steps before it hands over to the next run (Google's limit is 6 minutes). */
const JOB_BUDGET_MS = 2 * 60 * 1000;

function deleteJobTriggers_() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === APP.jobHandler)
    .forEach(t => ScriptApp.deleteTrigger(t));
}

const BACKUP_SHEET = '_Update_Backup';

/**
 * Saves settings and edits (not the big data tabs, which stay in place) to a hidden tab, because a job spans
 * several runs. generalOnly = true for Switch region: weights, general parameters, product ticks and the API key.
 */
function backupSettings_(ss, generalOnly) {
  const snap = snapshot_(ss, true);
  Object.keys(snap.params).forEach(k => {
    const v = snap.params[k];
    if (v instanceof Date) snap.params[k] = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  });
  delete snap.params.P_BUILD;
  let keep = snap;
  if (generalOnly) {
    const general = ['P_YEAR', 'P_MIN_GAP', 'P_MAX_ROWS', 'P_LANDLOCK', 'P_API_KEY', 'P_CREDIT'];
    keep = { weights: snap.weights, params: general.reduce((o, k) => { if (snap.params[k] !== undefined) o[k] = snap.params[k]; return o; }, {}),
      countries: null, agreements: null, products: snap.products, raw: [], hs4: [], enablers: [], chains: null };
  }
  const json = JSON.stringify(keep);
  const chunks = [];
  for (let i = 0; i < json.length; i += 40000) chunks.push([json.slice(i, i + 40000)]);
  const sh = ss.getSheetByName(BACKUP_SHEET) || ss.insertSheet(BACKUP_SHEET);
  sh.clear();
  ensureRows_(sh, chunks.length);
  sh.getRange(1, 1, chunks.length, 1).setValues(chunks);
  sh.hideSheet();
}

function restoreSettings_(ss) {
  const sh = ss.getSheetByName(BACKUP_SHEET);
  if (!sh || sh.getLastRow() === 0) return;
  const json = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]).join('');
  restore_(JSON.parse(json));
  ss.deleteSheet(sh);
}

/** Creates the tabs that are missing and puts all tabs in order. */
function arrangeTabs_(ss) {
  const s = APP.sheets;
  const order = [s.guide, s.health, s.about, s.dashboard, s.charts, s.top, s.country, s.explain, s.score, s.settings,
    s.vaSummary, s.vaCharts, s.needs, s.vaScore, s.governance, s.govCompare, s.quality, s.economy, s.ai, s.method, s.glossary, s.sources, s.updates, s.faq,
    s.countries, s.agreements, s.products, s.chains, s.paste, s.enablers, s.govData, s.qualityData, s.economyData, s.aiData, s.ecoHist, s.aiHist, s.raw, s.rawHs4];
  PropertiesService.getDocumentProperties().setProperty(APP.regionProp, region_().key);
  order.forEach((name, i) => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name, i);
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(i + 1);
  });
  const stray = ss.getSheetByName('Sheet1');
  if (stray && stray.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(stray);
}

/** Row of a header cell (text in column A) within the first 40 rows, or 0. */
function findHeaderRow_(sh, text) {
  if (!sh || sh.getLastRow() === 0) return 0;
  const col = sh.getRange(1, 1, Math.min(sh.getLastRow(), 40), 1).getValues();
  for (let i = 0; i < col.length; i++) if (String(col[i][0]).trim() === text) return i + 1;
  return 0;
}

/**
 * A data tab whose rows are kept in place on Update: rows are inserted or deleted at the top so the old header
 * lands where the new layout wants it, and only the box above the header is cleared. When the old header does not
 * match (for example other columns), the tab is reset instead. expectHead = the header cells that must match.
 */
function dataSheet_(ss, name, headText, newHead, expectHead) {
  const sh = ss.getSheetByName(name);
  const oldHead = findHeaderRow_(sh, headText);
  if (!oldHead || sh.getLastRow() <= oldHead) return resetSheet_(ss, name);
  if (expectHead) {
    const have = sh.getRange(oldHead, 1, 1, expectHead.length).getValues()[0].map(String);
    if (have.some((h, i) => h !== expectHead[i]) || sh.getLastColumn() > expectHead.length) return resetSheet_(ss, name);
  }
  for (let i = 0; i < 5; i++) {
    try {
      const g = sh.getRowGroup(2, 1);
      if (!g) break;
      g.remove();
    } catch (e) {
      break;
    }
  }
  sh.setFrozenRows(0);
  sh.getRange(1, 1, oldHead, sh.getMaxColumns()).breakApart();
  if (oldHead < newHead) sh.insertRowsBefore(1, newHead - oldHead);
  else if (oldHead > newHead) sh.deleteRows(1, oldHead - newHead);
  const top = sh.getRange(1, 1, newHead, sh.getMaxColumns());
  top.clear();
  top.clearNote();
  sh.setRowHeights(1, newHead, 21);
  return sh;
}

/** Blue "how to read this tab" box at the top of a tab. Returns its height in rows. */
function writeBanner_(sh, key) {
  const help = TAB_HELP[key];
  const lines = bannerLines_(key);
  const h = 1 + lines.length;
  const cols = Math.min(sh.getMaxColumns(), 26);
  sh.getRange(1, 1, h, cols).setBackground(APP.color.banner);

  const titleText = t_(help.title);
  const hint = '     ·  this blue box explains the tab — use − / + on the left to hide or show it';
  const bold = SpreadsheetApp.newTextStyle().setBold(true).setFontSize(14).setForegroundColor(APP.color.bannerText).build();
  const small = SpreadsheetApp.newTextStyle().setItalic(true).setFontSize(9).setForegroundColor('#5f6f86').build();
  sh.getRange(1, 1).setRichTextValue(SpreadsheetApp.newRichTextValue()
    .setText(titleText + hint)
    .setTextStyle(0, titleText.length, bold)
    .setTextStyle(titleText.length, titleText.length + hint.length, small).build())
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.setRowHeight(1, 30);

  const labelStyle = SpreadsheetApp.newTextStyle().setBold(true).setFontSize(9).setForegroundColor(APP.color.bannerText).build();
  const textStyle = SpreadsheetApp.newTextStyle().setFontSize(10).setForegroundColor('#202124').build();
  const rich = lines.map(([label, text]) => {
    const lead = label ? label + ':  ' : '        ';
    const full = lead + text;
    return [SpreadsheetApp.newRichTextValue().setText(full)
      .setTextStyle(0, lead.length, labelStyle).setTextStyle(lead.length, full.length, textStyle).build()];
  });
  sh.getRange(2, 1, lines.length, 1).setRichTextValues(rich).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);

  if (DATA_TABS.indexOf(key) < 0) {
    try {
      sh.setRowGroupControlPosition(SpreadsheetApp.GroupControlTogglePosition.BEFORE);
      sh.getRange(2, 1, lines.length, 1).shiftRowGroupDepth(1);
    } catch (e) {
      // grouping is a convenience only
    }
  }
  return h;
}

function buildSettings_(ss, keptKey) {
  const sh = resetSheet_(ss, APP.sheets.settings);
  writeBanner_(sh, 'settings');

  header_(sh.getRange(L.settingsWeightHead, 1, 1, 3), ['Criterion', 'Weight', 'What it measures']);
  sh.getRange(L.settingsWeight, 1, CRITERIA.length, 3).setValues(CRITERIA.map(c => [c[0], c[1], t_(c[2])]));
  sh.getRange(L.settingsWeight, 2, CRITERIA.length, 1).setBackground(APP.color.input);
  const totalRow = L.settingsWeight + CRITERIA.length;
  sh.getRange(totalRow, 1, 1, 2).setValues([['Total', `=SUM(B${L.settingsWeight}:B${totalRow - 1})`]])
    .setFontWeight('bold');
  ss.setNamedRange('WEIGHTS', sh.getRange(L.settingsWeight, 2, CRITERIA.length, 1));

  header_(sh.getRange(L.settingsVaHead, 1, 1, 3), ['Value-addition criterion', 'Weight', 'What it measures']);
  sh.getRange(L.settingsVa, 1, VA_CRITERIA.length, 3).setValues(VA_CRITERIA.map(c => [c[0], c[1], t_(c[2])]));
  sh.getRange(L.settingsVa, 2, VA_CRITERIA.length, 1).setBackground(APP.color.input);
  const vaTotal = L.settingsVa + VA_CRITERIA.length;
  sh.getRange(vaTotal, 1, 1, 2).setValues([['Total', `=SUM(B${L.settingsVa}:B${vaTotal - 1})`]]).setFontWeight('bold');
  ss.setNamedRange('VA_WEIGHTS', sh.getRange(L.settingsVa, 2, VA_CRITERIA.length, 1));

  header_(sh.getRange(L.settingsParamHead, 1, 1, 3), ['Parameter', 'Value', 'Notes']);
  const params = params_();
  // Remove access-score names left by another region or by the Africa Trade Scorecard v3.x.
  ['P_ACC_CU', 'P_ACC_REC', 'P_ACC_AFCFTA', 'P_ACC_OTHER'].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `P_ACC_${i}`))
    .filter(n => !params.some(p => p[0] === n) && ss.getRangeByName(n))
    .forEach(n => ss.removeNamedRange(n));
  const rows = params.map(p => [p[1], p[0] === 'P_API_KEY' ? keptKey : p[2], t_(p[3])]);
  sh.getRange(L.settingsParam, 1, rows.length, 3).setValues(rows);
  params.forEach((p, i) => {
    const cell = sh.getRange(L.settingsParam + i, 2);
    ss.setNamedRange(p[0], cell);
    cell.setBackground(p[4] ? APP.color.input : '#f1f3f4');
  });
  sh.getRange(L.settingsParam + params.findIndex(p => p[0] === 'P_MIN_GAP'), 2).setNumberFormat('#,##0');
  sh.getRange(L.settingsParam, 2).setFontWeight('bold');
  sh.setColumnWidth(1, 280); sh.setColumnWidth(2, 240); sh.setColumnWidth(3, 620);
}

function buildCountries_(ss) {
  const R = region_();
  const sh = resetSheet_(ss, APP.sheets.countries);
  writeBanner_(sh, 'countries');
  const head = ['ISO3', 'UN M49', 'UN Comtrade code', 'Country', cap_(R.subLabel), 'Capital', 'Capital lat', 'Capital lon',
    'Landlocked', 'Groups (; separated)'];
  header_(sh.getRange(L.ctryHead, 1, 1, COUNTRY_COLS), head);
  sh.getRange(L.ctryHead, 1, 1, COUNTRY_COLS).setNotes([[
    'ISO 3166-1 alpha-3 three-letter country code (a few territories use World Bank codes; see the abbreviations on the Guide)',
    'UN standard numeric country code (M49). Blank = no UN code.',
    'Code used to download this country from UN Comtrade. Usually the same as M49; blank = not available in UN Comtrade.',
    '', `Used to group countries in charts and tables (${R.subLabel})`, 'Capital city (its location is used for distances)',
    'Latitude of the capital', 'Longitude of the capital',
    'No sea coast — goods must transit through a neighbour\'s port',
    'Group names used on the Agreements tab (e.g. a bloc). Separate with ;',
  ]]);
  const rows = R.countries;
  sh.getRange(L.ctryFirst, 1, rows.length, COUNTRY_COLS).setValues(rows);
  sh.getRange(L.ctryFirst, 9, rows.length, 1).insertCheckboxes();
  sh.setFrozenRows(L.ctryHead);
  sh.setColumnWidth(3, 130); sh.setColumnWidth(4, 200); sh.setColumnWidth(5, 190); sh.setColumnWidth(6, 130);
  sh.setColumnWidth(10, 300);
}

function buildAgreements_(ss) {
  const R = region_();
  const sh = resetSheet_(ss, APP.sheets.agreements);
  writeBanner_(sh, 'agreements');
  const head = ['Agreement', 'Full name', 'Access tier', 'Side A (ISO3 or group)', 'Side B (empty = all of side A)', 'Status / verify'];
  header_(sh.getRange(L.agrHead, 1, 1, head.length), head);
  sh.getRange(L.agrHead, 1, 1, head.length).setNotes([[
    'Short name, shown in the "Market access" column of the Scorecard', '',
    'Tier this agreement gives. Tier scores are on Settings. Tiers: ' + R.tiers.map(x => x[0]).join(' > '),
    'ISO3 codes and/or group names from the Countries tab, separated by ;',
    'Empty = every country on side A with every other country on side A (a bloc). Filled = side A with side B only.',
    'Dates and doubts to check. Agreements and memberships change.',
  ]]);
  const rows = R.agreements;
  ensureRows_(sh, L.agrFirst + rows.length + 20);
  sh.getRange(L.agrFirst, 1, rows.length, head.length).setValues(rows);
  sh.getRange(L.agrFirst, 3, rows.length + 20, 1).setBackground(APP.color.input);
  dropdown_(sh.getRange(L.agrFirst, 3, rows.length + 20, 1), R.tiers.slice(0, -1).map(x => x[0]));
  sh.getRange(L.agrFirst, 1, rows.length + 20, head.length).setWrap(true).setVerticalAlignment('top');
  sh.setFrozenRows(L.agrHead);
  [120, 330, 190, 230, 260, 380].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildProducts_(ss) {
  const sh = resetSheet_(ss, APP.sheets.products);
  writeBanner_(sh, 'products');
  header_(sh.getRange(L.prodHead, 1, 1, 4), ['HS2', 'Product', 'Sector', 'Include in gap analysis']);
  sh.getRange(L.prodHead, 1).setNote('Harmonized System code at 2-digit (chapter) level');
  const rows = HS2.map(([hs, name]) => [hs, name, sectorOf_(hs), HS_EXCLUDED.indexOf(hs) < 0]);
  sh.getRange(L.prodFirst, 1, rows.length, 4).setValues(rows);
  sh.getRange(L.prodFirst, 1, rows.length, 1).setNumberFormat('00');
  sh.getRange(L.prodFirst, 4, rows.length, 1).insertCheckboxes();
  sh.setFrozenRows(L.prodHead);
  sh.setColumnWidth(2, 240); sh.setColumnWidth(3, 190); sh.setColumnWidth(4, 170);
}

function buildRawTrade_(ss, keep) {
  const sh = keep ? dataSheet_(ss, APP.sheets.raw, 'Year', L.rawHead) : resetSheet_(ss, APP.sheets.raw);
  writeBanner_(sh, 'raw');
  header_(sh.getRange(L.rawHead, 1, 1, 6), ['Year', 'Reporter ISO3', 'Partner ISO3 (WLD = world)',
    'Flow (X/M)', 'HS2', 'Value (USD)']);
  sh.getRange(L.rawHead, 1, 1, 6).setNotes([[
    'Calendar year of the trade', 'Country that reported the figure (ISO3 code)',
    `WLD = trade with the whole world. Any other code = a partner country in ${region_().name}.`,
    'X = exports by the reporter, M = imports by the reporter.',
    'Harmonized System 2-digit product code', 'Value in US dollars (USD)']]);
  sh.getRange(L.rawFirst, 5, sh.getMaxRows() - L.rawFirst + 1, 1).setNumberFormat('00');
  sh.getRange(L.rawFirst, 6, sh.getMaxRows() - L.rawFirst + 1, 1).setNumberFormat('#,##0');
  sh.setFrozenRows(L.rawHead);
  sh.setColumnWidth(3, 190);
}

function buildScorecard_(ss) {
  const sh = resetSheet_(ss, APP.sheets.score);
  writeBanner_(sh, 'score');
  const headers = ['Exporter ISO3', 'Exporter', 'Importer ISO3', 'Importer', 'HS2', 'Product', 'Sector',
    'Importer demand (USD)', 'Exporter supply (USD)', 'Current A→B trade (USD)', 'Untapped gap (USD)',
    'Distance (km)', 'Market access']
    .concat(CRITERIA.map(c => c[0] + ' (0–1)'))
    .concat(['Composite score (0–100)', 'Import growth (raw)', 'RCA (raw)']);
  header_(sh.getRange(L.scoreHead, 1, 1, headers.length), headers);
  sh.getRange(L.scoreHead, 1, 1, headers.length).setWrap(true);
  sh.setRowHeight(L.scoreHead, 48);
  sh.setFrozenRows(L.scoreHead);
  const n = sh.getMaxRows() - L.scoreFirst + 1;
  sh.getRange(L.scoreFirst, 5, n, 1).setNumberFormat('00');
  sh.getRange(L.scoreFirst, 8, n, 5).setNumberFormat('#,##0');
  sh.getRange(L.scoreFirst, 14, n, 7).setNumberFormat('0.000');
  sh.getRange(L.scoreFirst, 21, n, 1).setNumberFormat('0.0').setFontWeight('bold');
  sh.getRange(L.scoreFirst, 22, n, 1).setNumberFormat('0.0%');
  sh.getRange(L.scoreFirst, 23, n, 1).setNumberFormat('0.00');
  const notes = ['Country that could sell (ISO3 code)', '', 'Country that could buy (ISO3 code)', '',
    'Harmonized System 2-digit product code', '', '',
    "Importer's imports of this product from the whole world, US dollars",
    "Exporter's exports of this product to the whole world, US dollars",
    'What the exporter already sells the importer (larger of both countries\' reports)',
    'min(demand, supply) − current trade', 'Great-circle distance between the two capitals',
    'Best tier of any agreement linking the two countries (Agreements tab): ' + region_().tiers.map(x => x[0]).join(' > ')]
    .concat(CRITERIA.map(c => t_(c[2]) + ' Scaled 0–1 — see Methodology.'))
    .concat(['Weighted average of the 7 sub-scores × 100. Live formula: follows the weights on Settings.',
      "Importer's import growth vs. previous year (capped −50%…+100%). Blank = unknown.",
      `Revealed Comparative Advantage of the exporter in this product (${region_().name} = reference). >1 = specialised.`]);
  sh.getRange(L.scoreHead, 1, 1, notes.length).setNotes([notes]);
}

function buildTopGaps_(ss) {
  const sh = resetSheet_(ss, APP.sheets.top);
  writeBanner_(sh, 'top');
  const T = top_('top');
  const names = countryNames_();
  const sectors = SECTORS.map(s => s[2]);

  sh.getRange(T, 1, 4, 2).setValues([['Exporter (seller)', 'All'], ['Importer (buyer)', 'All'],
    ['Sector', 'All'], ['Show top', 50]]);
  sh.getRange(T, 1, 4, 1).setFontWeight('bold');
  sh.getRange(T, 2, 4, 1).setBackground(APP.color.input);
  dropdown_(sh.getRange(T, 2), ['All'].concat(names));
  dropdown_(sh.getRange(T + 1, 2), ['All'].concat(names));
  dropdown_(sh.getRange(T + 2, 2), ['All'].concat(sectors));
  dropdown_(sh.getRange(T + 3, 2), [10, 25, 50, 100, 250, 500]);
  steps_(sh, T, 4, ['Step 1: choose filters in the yellow cells (All = no filter). Ranking follows the weights on Settings.',
    'Step 2: the green NOW SHOWING line below confirms your filters and how many rows match.',
    'Step 3: to see WHY a row scores what it does, copy it into the Explain_Score tab.']);
  sh.getRange(T, 2, 3, 1).setNote('Pick from the list. The table below updates automatically — the green NOW SHOWING line confirms it.');

  const H = T + 5, F = T + 6;
  nowShowing_(sh.getRange(T + 3, 4), `="NOW SHOWING: "&IF(COUNT(I${F}:I)=0,"no opportunities",COUNT(I${F}:I)&" opportunities")&` +
    `"  ·  exporter: "&$B$${T}&"  ·  importer: "&$B$${T + 1}&"  ·  sector: "&$B$${T + 2}&"  (from "&COUNTA(${sc_('A')})&" in the Scorecard)"`);
  header_(sh.getRange(H, 1, 1, 9), ['Rank', 'Exporter', 'Importer', 'HS2', 'Product',
    'Untapped gap (USD)', 'Current trade (USD)', 'Market access', 'Score (0–100)']);
  sh.getRange(F, 1).setFormula(`=ARRAYFORMULA(IF(ISNUMBER(I${F}:I),ROW(I${F}:I)-${F - 1},))`);
  const cols = `{${sc_('B')},${sc_('D')},${sc_('E')},${sc_('F')},${sc_('K')},${sc_('J')},${sc_('M')},${sc_('U')}}`;
  const f = n => `$B$${T + n}`;
  sh.getRange(F, 2).setFormula(
    `=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER(${cols},${sc_('A')}<>"",` +
    `(${f(0)}="All")+(${sc_('B')}=${f(0)}),(${f(1)}="All")+(${sc_('D')}=${f(1)}),` +
    `(${f(2)}="All")+(${sc_('G')}=${f(2)})),8,FALSE),${f(3)},8),` +
    '"No opportunities match these filters yet (or step 3 has not been run).")');
  const n = sh.getMaxRows() - F + 1;
  sh.getRange(F, 4, n, 1).setNumberFormat('00');
  sh.getRange(F, 6, n, 2).setNumberFormat('#,##0');
  sh.getRange(F, 9, n, 1).setNumberFormat('0.0').setFontWeight('bold');
  sh.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule()
    .setGradientMaxpoint('#57bb8a').setGradientMinpoint('#ffffff')
    .setRanges([sh.getRange(F, 9, n, 1)]).build()]);
  // Chart data (live): the top 10 for the same filters, with short labels (ISO3 codes and HS2 code).
  header_(sh.getRange(H, 11, 1, 2), ['Chart label', 'Score']);
  sh.getRange(F, 11).setFormula(
    `=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({${sc_('A')}&" → "&${sc_('C')}&", HS "&TEXT(${sc_('E')},"00"),${sc_('U')}},${sc_('A')}<>"",` +
    `(${f(0)}="All")+(${sc_('B')}=${f(0)}),(${f(1)}="All")+(${sc_('D')}=${f(1)}),` +
    `(${f(2)}="All")+(${sc_('G')}=${f(2)})),2,FALSE),10,2),"")`);
  sh.getRange(F, 12, 10, 1).setNumberFormat('0.0');
  sh.getRange(H - 1, 14).setValue('How to read it: the chart follows the filters; longest bar = best score. Labels: exporter → importer (ISO3), HS = product code.')
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.setColumnWidth(1, 150); sh.setColumnWidth(2, 170); sh.setColumnWidth(3, 170);
  sh.setColumnWidth(5, 220); sh.setColumnWidth(6, 140); sh.setColumnWidth(7, 140); sh.setColumnWidth(8, 190);
}

function buildCountryView_(ss) {
  const sh = resetSheet_(ss, APP.sheets.country);
  writeBanner_(sh, 'country');
  const T = top_('country');
  const names = countryNames_();
  const iso = `$B$${T + 1}`;

  const R = region_();
  sh.getRange(T, 1, 1, 2).setValues([['Country', R.defaults.country]]);
  sh.getRange(T, 2).setBackground(APP.color.input).setFontWeight('bold');
  dropdown_(sh.getRange(T, 2), names);
  sh.getRange(T + 1, 1, 1, 2).setValues([['ISO3 code',
    `=IFERROR(INDEX(${ctryIso_()},MATCH($B$${T},${ctryName_()},0)),"")`]]);
  sh.getRange(T, 1, 2, 1).setFontWeight('bold');
  sh.getRange(T, 4).setFormula('="Year "&P_YEAR&"  ·  "&P_STATUS').setFontStyle('italic');
  steps_(sh, T + 1, 4, ['Step 1: choose a country (yellow). Step 2: the green NOW SHOWING line confirms it. Step 3: every table below updates.']);
  sh.getRange(T, 2).setNote('Pick a country. Everything on this tab updates automatically — the green NOW SHOWING line confirms it.');
  const rows = `COUNTIFS(Raw_Trade!B:B,${iso},Raw_Trade!A:A,P_YEAR)`;
  nowShowing_(sh.getRange(T + 2, 1), `=IF(${iso}="","Choose a country in the yellow cell.",IF(${rows}=0,"NOW SHOWING: "&$B$${T}&` +
    `" — no trade data reported for "&P_YEAR&". Try another year on Settings.","NOW SHOWING: "&$B$${T}&" ("&${iso}&") — "&${rows}&` +
    `" data rows for "&P_YEAR&". Every table below is for this country."))`);

  const K = T + 3;
  const sumifs = (partner, flow) =>
    `=SUMIFS(Raw_Trade!F:F,Raw_Trade!A:A,P_YEAR,Raw_Trade!B:B,${iso},Raw_Trade!C:C,"${partner}",Raw_Trade!D:D,"${flow}")`;
  const kpis = [
    ['Exports to the world (USD)', sumifs('WLD', 'X')],
    ['Imports from the world (USD)', sumifs('WLD', 'M')],
    ['Trade balance (USD) = exports − imports', `=B${K}-B${K + 1}`],
    [`Exports to countries in ${R.name} (USD)`, sumifs('<>WLD', 'X')],
    [`Share of exports going to ${R.name}`, `=IFERROR(B${K + 3}/B${K},0)`],
    [`Imports from countries in ${R.name} (USD, partner-reported)`,
      `=SUMIFS(Raw_Trade!F:F,Raw_Trade!A:A,P_YEAR,Raw_Trade!C:C,${iso},Raw_Trade!D:D,"X")`],
  ];
  sh.getRange(K, 1, kpis.length, 2).setValues(kpis);
  sh.getRange(K, 1, kpis.length, 1).setFontWeight('bold');
  sh.getRange(K, 2, kpis.length, 1).setNumberFormat('#,##0');
  sh.getRange(K + 4, 2).setNumberFormat('0.0%');

  const rawRange = `Raw_Trade!A${L.rawFirst}:F`;
  const q = (select, where, group, label) =>
    `=IFERROR(QUERY(${rawRange},"select ${select}, sum(F) where A = "&P_YEAR&" and ${where} ` +
    `group by ${group} order by sum(F) desc limit 10 label ${group} '${label}', sum(F) 'Value (USD)'",0),"No data")`;
  const productName = r => `=ARRAYFORMULA(IF(${r}="",,IFERROR(VLOOKUP(${r},Products!A:B,2,FALSE),"")))`;
  const countryName = r => `=ARRAYFORMULA(IF(${r}="",,IFERROR(VLOOKUP(${r},{Countries!A:A,Countries!D:D},2,FALSE),"")))`;
  const isoQ = `'"&${iso}&"'`;
  const blocks = [
    [T + 10, 1, 'Top 10 exports (to the world)', q('E', `B = ${isoQ} and C = 'WLD' and D = 'X'`, 'E', 'HS2'), productName, 'Product'],
    [T + 10, 5, 'Top 10 imports (from the world)', q('E', `B = ${isoQ} and C = 'WLD' and D = 'M'`, 'E', 'HS2'), productName, 'Product'],
    [T + 24, 1, `Top buyers in ${R.name} of its exports`, q('C', `B = ${isoQ} and C <> 'WLD' and D = 'X'`, 'C', 'Partner'), countryName, 'Country'],
    [T + 24, 5, `Top suppliers in ${R.name} to it (partner-reported)`, q('B', `C = ${isoQ} and D = 'X'`, 'B', 'Partner'), countryName, 'Country'],
  ];
  blocks.forEach(([row, col, title, query, nameFn, nameHeader]) => {
    sh.getRange(row, col).setValue(title).setFontWeight('bold').setFontColor(APP.color.title);
    sh.getRange(row + 1, col).setFormula(query);
    sh.getRange(row + 1, col + 2).setValue(nameHeader).setFontWeight('bold');
    const first = sh.getRange(row + 2, col).getA1Notation();
    const last = sh.getRange(row + 11, col).getA1Notation();
    sh.getRange(row + 2, col + 2).setFormula(nameFn(`${first}:${last}`));
    sh.getRange(row + 2, col + 1, 10, 1).setNumberFormat(FMT.usd);
    if (nameHeader === 'Product') sh.getRange(row + 2, col, 10, 1).setNumberFormat('00');
  });

  const O = T + 38;
  const opp = (who, filterCol) =>
    `=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({${sc_(who)},${sc_('F')},${sc_('K')},${sc_('U')}},` +
    `${sc_(filterCol)}=${iso}),4,FALSE),10,4),"—")`;
  sh.getRange(O, 1).setValue(`Best opportunities to SELL more in ${R.name}`).setFontWeight('bold')
    .setFontColor(APP.color.title);
  header_(sh.getRange(O + 1, 1, 1, 4), ['Buyer', 'Product', 'Gap (USD)', 'Score']);
  sh.getRange(O + 2, 1).setFormula(opp('D', 'A'));
  sh.getRange(O, 6).setValue(`Best suppliers in ${R.name} for what it imports`).setFontWeight('bold')
    .setFontColor(APP.color.title);
  header_(sh.getRange(O + 1, 6, 1, 4), ['Supplier', 'Product', 'Gap (USD)', 'Score']);
  sh.getRange(O + 2, 6).setFormula(opp('B', 'C'));
  sh.getRange(O + 2, 3, 10, 1).setNumberFormat('#,##0');
  sh.getRange(O + 2, 8, 10, 1).setNumberFormat('#,##0');
  sh.getRange(O + 2, 4, 10, 1).setNumberFormat('0.0');
  sh.getRange(O + 2, 9, 10, 1).setNumberFormat('0.0');

  sh.setColumnWidth(1, 330); sh.setColumnWidth(2, 150); sh.setColumnWidth(3, 200);
  sh.setColumnWidth(5, 110); sh.setColumnWidth(6, 170); sh.setColumnWidth(7, 200);
}

function buildDashboard_(ss) {
  const sh = resetSheet_(ss, APP.sheets.dashboard);
  writeBanner_(sh, 'dashboard');
  const T = top_('dashboard');
  sh.getRange(T, 1).setFormula('="Data: "&P_STATUS&"   |   Year: "&P_YEAR&"   |   Last computed: "&P_LAST_REFRESH')
    .setFontStyle('italic').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.getRange(T + 2, 1).setValue('Run menu step 3 (Compute scorecard, dashboard & charts) to fill this page.');
  sh.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied(`=ISNUMBER(SEARCH("SAMPLE",$A$${T}))`)
    .setBackground(APP.color.warn).setFontColor('#a50e0e')
    .setRanges([sh.getRange(T, 1, 1, 13)]).build()]);
}

function buildCharts_(ss) {
  const sh = resetSheet_(ss, APP.sheets.charts);
  writeBanner_(sh, 'charts');
  const T = top_('charts');
  [24, 170, 60, 170, 60, 170, 60, 170, 60, 170, 60, 100, 100, 230, 130, 130].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  const heading = (row, col, text) => sh.getRange(row, col).setValue(text).setFontSize(13).setFontWeight('bold')
    .setFontColor(APP.color.title).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const caption = (row, col, text) => sh.getRange(row, col).setValue(text).setFontStyle('italic')
    .setFontColor('#555555').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);

  // 1. Flow diagram drawn with cells.
  heading(T, 2, '1. How the index works — the method in five steps');
  const boxes = [
    ['1. DATA\nOfficial trade figures\n(Raw_Trade tab)', '#d9e7fb'],
    ['2. FIND GAPS\nA exports it, B imports it,\nlittle flows from A to B', '#fde9c8'],
    ['3. SCORE\n7 criteria, each\nrescaled from 0 to 1', '#e2f0d9'],
    ['4. WEIGHT\nWeighted average × 100\n(weights on Settings)', '#f4dcdc'],
    ['5. RANK\nTop_Gaps, Dashboard,\nCountry_View', '#e6dcf3'],
  ];
  boxes.forEach(([text, colour], i) => {
    const col = 2 + i * 2;
    sh.getRange(T + 1, col, 3, 1).merge().setValue(text).setBackground(colour).setWrap(true)
      .setHorizontalAlignment('center').setVerticalAlignment('middle').setFontWeight('bold')
      .setBorder(true, true, true, true, false, false, '#888888', SpreadsheetApp.BorderStyle.SOLID);
    if (i < boxes.length - 1) {
      sh.getRange(T + 1, col + 1, 3, 1).merge().setValue('→').setFontSize(22).setFontColor('#888888')
        .setHorizontalAlignment('center').setVerticalAlignment('middle');
    }
  });
  sh.setRowHeights(T + 1, 3, 26);
  caption(T + 4, 2, 'Read left to right. Step 2 keeps only real gaps; step 3 makes very different numbers comparable; ' +
    'step 4 applies your priorities. Details: Methodology tab.');

  // 2. Live weights diagram.
  const W = T + 6;
  heading(W, 2, '2. What drives the score — live weights');
  header_(sh.getRange(W + 1, 2, 1, 3), ['Criterion', 'Weight', 'Share of the score']);
  sh.getRange(W + 1, 5, 1, 3).merge().setValue('').setBackground(APP.color.header);
  CRITERIA.forEach((c, i) => {
    const r = W + 2 + i;
    sh.getRange(r, 2, 1, 3).setFormulas([[`=Settings!A${L.settingsWeight + i}`, `=${weightCell_(i)}`,
      `=IFERROR(${weightCell_(i)}/SUM(${weightRange_()}),0)`]]);
    sh.getRange(r, 5, 1, 3).merge().setFormula(
      `=SPARKLINE(D${r},{"charttype","bar";"max",MAX($D$${W + 2}:$D$${W + 8});"color1","#1f4e3d"})`);
  });
  sh.getRange(W + 2, 4, CRITERIA.length, 1).setNumberFormat('0%');
  caption(W + 9, 2, 'Longer bar = counts more in the composite score. Change the weights on Settings and this updates instantly.');

  // 3. The gap, illustrated.
  const G = W + 11;
  heading(G, 2, '3. The "untapped gap", illustrated (example numbers, USD millions)');
  const steps = [
    ['Importer needs (world imports)', 500, '#4a86e8'],
    ['Exporter can supply (world exports)', 200, '#e8a33d'],
    ['Ceiling = the smaller of the two', 200, '#999999'],
    ['Already traded between them', 20, '#666666'],
    ['Untapped gap = ceiling − already traded', 180, '#1f4e3d'],
  ];
  steps.forEach(([label, v, colour], i) => {
    const r = G + 1 + i;
    sh.getRange(r, 2, 1, 2).setValues([[label, v]]);
    sh.getRange(r, 4, 1, 4).merge().setFormula(
      `=SPARKLINE(C${r},{"charttype","bar";"max",500;"color1","${colour}"})`);
  });
  sh.getRange(G + 5, 2, 1, 2).setFontWeight('bold');
  caption(G + 6, 2, 'The importer cannot buy more than it needs, the exporter cannot sell more than it makes — ' +
    'so the smaller of the two is the ceiling. What already flows is subtracted.');

  heading(G + 8, 2, `4. Charts about ${region_().intra} trade`);
  sh.getRange(G + 9, 2).setValue(`Run ${region_().menu} → 3. Compute to draw the charts.`).setFontStyle('italic')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.setHiddenGridlines(true);
}

/** First row of the chart grid on the Charts tab. */
function chartsGridTop_() { return top_('charts') + 6 + 11 + 10; }

function buildExplainScore_(ss) {
  const sh = resetSheet_(ss, APP.sheets.explain);
  writeBanner_(sh, 'explain');
  const T = top_('explain');
  const names = countryNames_();
  const idx = `$B$${T + 3}`;

  const D = region_().defaults;
  sh.getRange(T, 1, 3, 2).setValues([['Exporter (seller)', D.exporter], ['Importer (buyer)', D.importer], ['Product', D.product]]);
  sh.getRange(T, 1, 4, 1).setFontWeight('bold');
  sh.getRange(T, 2, 3, 1).setBackground(APP.color.input).setFontWeight('bold');
  dropdown_(sh.getRange(T, 2), names);
  dropdown_(sh.getRange(T + 1, 2), names);
  dropdown_(sh.getRange(T + 2, 2), HS2.map(h => h[1]));
  steps_(sh, T, 4, ['Step 1: pick an exporter, importer and product (yellow). Tip: copy them from Top_Gaps. Menu step 3 pre-selects the #1.',
    'Step 2: "Found" in column C and the green NOW SHOWING line confirm your pick.',
    'Step 3: read the story, the points table and the picture of the gap below.']);
  sh.getRange(T, 2, 3, 1).setNote('Pick from the list. Everything below updates automatically — the green NOW SHOWING line confirms it.');
  sh.getRange(T + 3, 1).setValue('Row in Scorecard');
  sh.getRange(T + 3, 2).setFormula(`=IFERROR(MATCH(1,ARRAYFORMULA((${sc_('B')}=$B$${T})*(${sc_('D')}=$B$${T + 1})*(${sc_('F')}=$B$${T + 2})),0),"")`);
  sh.getRange(T + 3, 3).setFormula(`=IF(${idx}="","Not in the Scorecard: one side does not trade this product, the gap is below the minimum, or it did not fit under the row limit.","Found")`);

  const at = col => `INDEX(${sc_(col)},${idx})`;
  const money = col => `TEXT(${at(col)},"$#,##0")`;
  const ex = `$B$${T}`, im = `$B$${T + 1}`, pr = `$B$${T + 2}`;
  nowShowing_(sh.getRange(T + 4, 1), `=IF(${idx}="","NOW SHOWING: "&${ex}&" → "&${im}&" · "&${pr}&" — not in the Scorecard (see the message above). Try another combination.",` +
    `"NOW SHOWING: "&${ex}&" → "&${im}&" · "&${pr}&" — score "&TEXT(${at('U')},"0.0")&", rank "&RANK(${at('U')},${sc_('U')})&" of "&COUNT(${sc_('U')})&".")`);
  sh.getRange(T + 5, 1).setFormula(`=IF(${idx}="","",${im}&" buys "&${money('H')}&" of "&LOWER(${pr})&" a year from the world. "&` +
    `${ex}&" sells "&${money('I')}&" of it to the world, but only "&${money('J')}&" to "&${im}&".")`);
  sh.getRange(T + 6, 1).setFormula(`=IF(${idx}="","","Untapped gap: "&${money('K')}&"   ·   Distance: "&TEXT(${at('L')},"#,##0")&" km   ·   Market access: "&${at('M')})`);
  sh.getRange(T + 7, 1).setFormula(`=IF(${idx}="","","Composite score: "&TEXT(${at('U')},"0.0")&" / 100   ·   Rank "&RANK(${at('U')},${sc_('U')})&" of "&COUNT(${sc_('U')}))`);
  sh.getRange(T + 5, 1, 3, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.getRange(T + 7, 1).setFontWeight('bold').setFontSize(12).setFontColor(APP.color.title);

  const H = T + 9;
  header_(sh.getRange(H, 1, 1, 8), ['Criterion', 'Raw value', 'Sub-score (0–1)', 'Weight',
    'Share of weight', 'Points added', 'Contribution', 'How to read the sub-score']);
  const raw = [['H', '$#,##0'], ['I', '$#,##0'], ['K', '$#,##0'], ['M', '@'], ['L', '#,##0" km"'],
    ['V', '0.0%'], ['W', '0.00']];
  const reading = [
    '1 = the largest import market among all opportunities, 0 = the smallest.',
    '1 = the largest exporter of a product among all opportunities, 0 = the smallest.',
    '1 = the largest untapped gap among all opportunities, 0 = the smallest.',
    'Best agreement tier (' + region_().tiers.map(x => x[0]).join(' > ') + ') — scores set on Settings.',
    '1 = the closest pair of capitals, 0 = the furthest; reduced if landlocked.',
    'Raw value = import growth vs. previous year. 0.33 = no growth; blank raw value = unknown (0.5).',
    'Raw value = RCA (Revealed Comparative Advantage). Above 1 (sub-score > 0.5) = the exporter is specialised.',
  ];
  const subCols = ['N', 'O', 'P', 'Q', 'R', 'S', 'T'];
  CRITERIA.forEach((c, i) => {
    const r = H + 1 + i;
    sh.getRange(r, 1, 1, 8).setValues([[
      `=Settings!A${L.settingsWeight + i}`,
      `=IF(${idx}="","",${at(raw[i][0])})`,
      `=IF(${idx}="","",${at(subCols[i])})`,
      `=${weightCell_(i)}`,
      `=IFERROR(D${r}/SUM(${weightRange_()}),0)`,
      `=IF(${idx}="","",C${r}*E${r}*100)`,
      `=IF(${idx}="","",SPARKLINE(F${r},{"charttype","bar";"max",MAX($F$${H + 1}:$F$${H + 7});"color1","#1f4e3d"}))`,
      reading[i],
    ]]);
    sh.getRange(r, 2).setNumberFormat(raw[i][1]);
  });
  const tot = H + 1 + CRITERIA.length;
  sh.getRange(tot, 1, 1, 8).setValues([['Composite score', '', '', `=SUM(D${H + 1}:D${tot - 1})`,
    `=SUM(E${H + 1}:E${tot - 1})`, `=IF(${idx}="","",SUM(F${H + 1}:F${tot - 1}))`, '',
    'Sum of points = composite score (same as the Scorecard, up to rounding).']]).setFontWeight('bold');
  sh.getRange(H + 1, 3, CRITERIA.length, 1).setNumberFormat('0.000');
  sh.getRange(H + 1, 5, CRITERIA.length + 1, 1).setNumberFormat('0.0%');
  sh.getRange(H + 1, 6, CRITERIA.length + 1, 1).setNumberFormat('0.0');
  bandRows_(sh, H + 1, CRITERIA.length, 8);

  const f = tot + 2;
  const labels = `A${H + 1}:A${tot - 1}`, subs = `C${H + 1}:C${tot - 1}`;
  sh.getRange(f, 1).setFormula(`=IF(${idx}="","","Strongest factor: "&INDEX(${labels},MATCH(MAX(${subs}),${subs},0))&"   ·   Weakest factor: "&INDEX(${labels},MATCH(MIN(${subs}),${subs},0)))`);
  sh.getRange(f + 1, 1).setValue('Try it: change a weight on Settings and watch the points, composite score and rank change here.')
    .setFontStyle('italic');
  sh.getRange(f, 1, 2, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);

  // Gap anatomy for the selected opportunity.
  const G = f + 3;
  sh.getRange(G, 1).setValue('Picture of this gap (USD)').setFontWeight('bold').setFontSize(12).setFontColor(APP.color.title);
  const parts = [
    ['Importer needs (world imports)', `=IF(${idx}="","",${at('H')})`, '#4a86e8'],
    ['Exporter can supply (world exports)', `=IF(${idx}="","",${at('I')})`, '#e8a33d'],
    ['Ceiling = the smaller of the two', `=IF(${idx}="","",MIN(B${G + 1},B${G + 2}))`, '#999999'],
    ['Already traded between them', `=IF(${idx}="","",${at('J')})`, '#666666'],
    ['Untapped gap = ceiling − already traded', `=IF(${idx}="","",${at('K')})`, '#1f4e3d'],
  ];
  parts.forEach(([label, formula, colour], i) => {
    const r = G + 1 + i;
    sh.getRange(r, 1, 1, 2).setValues([[label, formula]]);
    sh.getRange(r, 3, 1, 4).merge().setFormula(
      `=IF(${idx}="","",SPARKLINE(B${r},{"charttype","bar";"max",MAX($B$${G + 1}:$B$${G + 2});"color1","${colour}"}))`);
  });
  sh.getRange(G + 1, 2, 5, 1).setNumberFormat('$#,##0');
  sh.getRange(G + 5, 1, 1, 2).setFontWeight('bold');
  sh.getRange(G + 6, 1).setValue('The importer cannot buy more than it needs and the exporter cannot sell more than it makes; ' +
    'what already flows between them is subtracted.').setFontStyle('italic')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);

  sh.setColumnWidth(1, 250); sh.setColumnWidth(2, 170); sh.setColumnWidth(3, 120); sh.setColumnWidth(4, 70);
  sh.setColumnWidth(5, 110); sh.setColumnWidth(6, 100); sh.setColumnWidth(7, 160); sh.setColumnWidth(8, 600);
}

/** Point Explain_Score at the top-ranked opportunity under the current weights. */
function selectTopForExplain_(rows) {
  if (!rows.length) return;
  const w = SpreadsheetApp.getActive().getRangeByName('WEIGHTS').getValues().map(r => Number(r[0]) || 0);
  let best = null, bestScore = -1;
  rows.forEach(r => {
    const s = w.reduce((acc, wi, i) => acc + wi * r[13 + i], 0);
    if (s > bestScore) { bestScore = s; best = r; }
  });
  sheet_(APP.sheets.explain).getRange(top_('explain'), 2, 3, 1).setValues([[best[1]], [best[3]], [best[5]]]);
}

function colourTabs_(ss) {
  const s = APP.sheets;
  const groups = [
    ['#4a86e8', [s.guide, s.about, s.method, s.glossary, s.sources, s.updates, s.faq]],
    ['#1f4e3d', [s.health, s.dashboard, s.charts, s.top, s.country, s.explain, s.score, s.vaSummary, s.vaCharts, s.needs, s.vaScore,
      s.governance, s.govCompare, s.quality, s.economy, s.ai]],
    ['#e8a33d', [s.settings, s.countries, s.agreements, s.products, s.chains, s.paste]],
    ['#999999', [s.raw, s.enablers, s.govData, s.qualityData, s.economyData, s.aiData, s.ecoHist, s.aiHist, s.rawHs4]],
  ];
  groups.forEach(([colour, names]) => names.forEach(n => {
    const sh = ss.getSheetByName(n);
    if (sh) sh.setTabColor(colour);
  }));
}


// ------------------------------------------------------------------
// Explanation tabs
// ------------------------------------------------------------------

/**
 * Writes a readable text page. Blocks:
 *   ['title', text] ['sub', text] ['h', text] ['p', text] ['gap']
 *   ['table', [headers], [[row], ...]]
 */
function writeDocPage_(ss, name, blocks, widths) {
  const sh = resetSheet_(ss, name);
  const w = widths || [24, 230, 430, 320, 260];
  w.forEach((px, i) => sh.setColumnWidth(i + 1, px));
  // Lay the page out in memory first, then write it with a few calls (one call per cell was too slow).
  const width = Math.max(w.length - 1, ...blocks.filter(b => b[0] === 'table').map(b => b[1].length));
  const cells = [], bg = [], tables = [], styled = [];
  const blank = () => new Array(width).fill('');
  blocks.forEach(b => {
    const kind = b[0];
    if (kind === 'gap') { cells.push(blank()); bg.push(new Array(width).fill(null)); return; }
    if (kind === 'table') {
      const head = b[1], rows = b[2];
      tables.push({ row: cells.length + 1, n: rows.length, cols: head.length });
      cells.push(head.concat(new Array(width - head.length).fill('')));
      bg.push(new Array(width).fill(null).map((x, j) => (j < head.length ? APP.color.header : null)));
      rows.forEach((r, i) => {
        cells.push(r.concat(new Array(width - r.length).fill('')));
        bg.push(new Array(width).fill(null).map((x, j) => (j < head.length && i % 2 === 0 ? APP.color.band : null)));
      });
      cells.push(blank()); bg.push(new Array(width).fill(null));
      return;
    }
    const row = blank();
    row[0] = b[1];
    cells.push(row);
    bg.push(new Array(width).fill(null).map(() => (kind === 'h' ? APP.color.header : null)));
    if (kind !== 'p') styled.push({ row: cells.length, kind });
  });
  ensureRows_(sh, cells.length + 2);
  const page = sh.getRange(1, 2, cells.length, width);
  page.setValues(cells).setBackgrounds(bg).setVerticalAlignment('top');
  sh.getRange(1, 2, cells.length, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  tables.forEach(t => {
    sh.getRange(t.row, 2, 1, t.cols).setFontWeight('bold').setFontColor(APP.color.headerText).setVerticalAlignment('middle');
    if (t.n) {
      sh.getRange(t.row + 1, 2, t.n, t.cols).setWrap(true);
      sh.getRange(t.row + 1, 2, t.n, 1).setFontWeight('bold');
    }
  });
  styled.forEach(x => {
    const cell = sh.getRange(x.row, 2);
    if (x.kind === 'title') cell.setFontSize(20).setFontWeight('bold').setFontColor(APP.color.title);
    if (x.kind === 'sub') cell.setFontSize(11).setFontStyle('italic').setFontColor('#555555');
    if (x.kind === 'h') cell.setFontSize(12).setFontWeight('bold').setFontColor(APP.color.headerText);
  });
  sh.setHiddenGridlines(true);
  return sh;
}

/** Light band on every other row of a table, in one call. */
function bandRows_(sh, row, n, cols) {
  if (n < 1) return;
  const bg = [];
  for (let i = 0; i < n; i++) bg.push(new Array(cols).fill(i % 2 === 0 ? APP.color.band : null));
  sh.getRange(row, 1, n, cols).setBackgrounds(bg);
}

function buildGuide_(ss) {
  const s = APP.sheets;
  const R = region_();
  const M = R.menu, n = R.countries.length, nch = R.chains.length;
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const helpRows = ['health', 'dashboard', 'charts', 'top', 'country', 'explain', 'score', 'vaSummary', 'vaCharts', 'needs', 'vaScore',
    'governance', 'govCompare', 'quality', 'economy', 'ai', 'settings', 'countries', 'agreements', 'products', 'chains', 'paste', 'enablers', 'govData',
    'qualityData', 'economyData', 'aiData', 'ecoHist', 'aiHist', 'raw', 'rawHs4']
    .map(k => {
      const h = TAB_HELP[k];
      return [t_(h.title).split(' — ')[0], t_(h.what.join(' ')), t_(h.read.join(' ')), t_(h.say.join('')).trim(), t_(h.watch.join(' '))];
    });
  writeDocPage_(ss, s.guide, [
    ['title', `START HERE — ${R.name} Trade Gap Scorecard`],
    ['sub', `What the ${n} countries of ${R.name} import and export, where they could trade more with each other, and how much value they could add by processing.`],
    ['sub', `Region: ${R.name} (switch with ${M} → Switch region) · code version ${APP.version} · workbook built ${stamp}`],
    ['gap'],
    ['h', 'Get going in 4 steps'],
    ['table', ['Step', 'What to do', 'What happens'], [
      ['1. Build', `Menu ${M} → Quick start (first time only)`, 'Creates every tab, header, formula, chart area and dropdown, loads SAMPLE data and computes.'],
      ['2. Load data', 'Pick ONE: 2a SAMPLE · 2b UN Comtrade (United Nations Commodity Trade Statistics Database) · 2c your own data', 'Fills Raw_Trade. See Data_Sources for what each option means.'],
      ['3. Compute', 'Menu → 3. Compute scorecard, dashboard & charts', 'Scores every exporter → importer → product combination and draws the charts.'],
      ['4. Explore', 'Dashboard, Charts, Top_Gaps, Country_View, Explain_Score, Value_Addition, Country_Needs', 'Change weights on Settings — rankings update instantly.'],
      ['5. Check', 'Open Health_Check', `Every line should say OK. For a deep check run ${M} → Run full audit.`],
      ['Later', 'Refresh data · Monthly auto-refresh · Update workbook (new code) · Switch region', 'All explained on the Refresh_&_Updates tab.'],
    ]],
    ['h', 'Every results and input tab starts with a blue box'],
    ['p', 'It has four parts: WHAT YOU SEE · HOW TO READ IT · SAY IT LIKE THIS (a sentence you can use when presenting) · WATCH OUT.'],
    ['p', 'Use the − / + button at the top left of the tab to hide or show it. All the boxes are also collected at the bottom of this page.'],
    ['gap'],
    ['h', 'Tabs with a picker (dropdown): how you know the new data is shown'],
    ['table', ['Tab', 'Where you pick', 'What confirms the change'], [
      [s.top, 'Yellow cells: exporter, importer, sector, show top', 'The green NOW SHOWING line repeats your filters and counts the matching rows.'],
      [s.country, 'Yellow country cell', 'The green NOW SHOWING line names the country and counts its data rows for the year.'],
      [s.explain, 'Yellow exporter, importer and product cells', '"Found" in column C and the green NOW SHOWING line with the score and rank.'],
      [s.needs, 'Yellow country cell', 'The green NOW SHOWING line names the country and counts its indicators and value chains.'],
      [s.vaCharts, 'Yellow country cell in section 4', 'The green NOW SHOWING line, the table headers and both chart legends show the country name.'],
      [s.governance, 'Yellow indicator, country and "compare within" cells', 'The green NOW SHOWING line, the chart titles and the facts name your choice.'],
      [s.quality, 'Yellow indicator, country and "compare within" cells', 'The green NOW SHOWING line, the chart titles and the facts name your choice.'],
      [s.ai, 'Yellow indicator, country and "compare within" cells', 'The green NOW SHOWING line, the explanation heading, the chart titles, the profile and the facts name your choice.'],
      [s.economy, 'Yellow indicator, country and "compare within" cells', 'The green NOW SHOWING line, the explanation heading, the chart titles, the profile and the facts name your choice.'],
      [s.govCompare, 'Up to five yellow selection cells', 'The green NOW SHOWING line lists your selections; the chart legend and table use the same names.'],
      [s.settings, 'Yellow weight cells', 'Scores on Scorecard and VA_Scorecard, Top_Gaps order and Explain_Score points and rank change at once.'],
      [s.settings, 'Yellow "Chart credit" cell', 'Every chart subtitle ends with "Chart by <your name>" within about 20 seconds (menu "Apply chart credit to all charts" finishes any that remain).'],
    ]],
    ['p', `If the green line says there is nothing to show, it also says why (no data for that year, no raw exports in the ${nch} chains, or data not loaded yet).`],
    ['gap'],
    ['h', 'Tab map  (tab colours: blue = explanation · green = results · orange = your inputs · grey = data)'],
    ['table', ['Tab', 'Type', 'What it is for'], [
      [s.guide, 'Explanation', 'This page: steps, tab map, presentation script, abbreviations.'],
      [s.health, 'Results', 'Live checks that everything works (OK / CHECK) and a full audit that scans every tab for errors.'],
      [s.about, 'Explanation', 'What the tool is, why it exists, and which questions it answers.'],
      [s.dashboard, 'Results', `${R.name}-wide totals, one row per country, charts of ${R.intra} share and gaps by sector.`],
      [s.charts, 'Results', 'Diagrams of how the index works, live weights, the gap illustrated, and six charts.'],
      [s.top, 'Results', 'Ranked list of the best trade opportunities. Filter by exporter, importer and sector.'],
      [s.country, 'Results', `Pick one country: top exports and imports, buyers and suppliers in ${R.name}, best opportunities.`],
      [s.explain, 'Results', 'Pick one opportunity and see exactly how its score was built, criterion by criterion.'],
      [s.score, 'Results', 'The full composite index: raw inputs, 7 sub-scores (0–1) and the composite score (0–100).'],
      [s.vaSummary, 'Results', 'Value addition per country: raw vs processed exports, processing share, value lost, charts.'],
      [s.vaCharts, 'Results', 'Value lost made visual: how it happens (diagram), value ladder per chain, worked example, a live country view, 5 charts.'],
      [s.needs, 'Results', `Pick a country: enablers vs the ${R.adj} median, its value-addition opportunities, what processing requires.`],
      [s.vaScore, 'Results', 'Every country × value chain with 5 sub-scores and a value-addition score (0–100).'],
      [s.governance, 'Results', 'World Bank governance indicators (rule of law, corruption control…) for any country, ranking and profile charts, facts for a post.'],
      [s.govCompare, 'Results', 'Compare up to five countries or regions on the six governance indicators, with facts for a post.'],
      [s.quality, 'Results', 'ISO 9001 / 14001 / 45001 certificates per million people and ILO workplace-safety data for any country, with charts and facts for a post.'],
      [s.economy, 'Results', 'Economic indicators (GDP, growth, jobs, wages, inflation, interest, public finances, trade, poverty, HDI) for any country, each explained in plain English, with charts, a country profile and facts for a post.'],
      [s.ai, 'Results', 'Generative AI and jobs: share of workers in jobs AI could change (ILO), AI preparedness (IMF) and unemployment, with charts, women vs men, a profile and facts for a post. Exposure is a potential, not jobs lost.'],
      [s.settings, 'Your inputs', 'Weights of the criteria, access score per agreement tier, the region, and other parameters (yellow cells).'],
      [s.method, 'Explanation', 'Every formula, step by step, with a worked example and the known limits.'],
      [s.glossary, 'Explanation', 'Plain-English meaning of every term.'],
      [s.sources, 'Explanation', 'Where the numbers come from, the data format, and known gaps.'],
      [s.updates, 'Explanation', 'How to refresh the data, switch on auto-refresh, update the code safely, and switch region.'],
      [s.faq, 'Explanation', 'Common questions and answers.'],
      [s.countries, 'Your inputs', `${n} countries with codes, ${R.subLabel}, capital and its location, and groups. Editable.`],
      [s.agreements, 'Your inputs', 'The trade agreements between the countries and the market-access tier each one gives. Editable.'],
      [s.products, 'Your inputs', '96 HS (Harmonized System) product groups with sector. Untick "Include" to leave one out.'],
      [s.chains, 'Your inputs', `The ${nch} value chains: raw, semi-processed and processed HS4 codes, value multipliers and needs.`],
      [s.enablers, 'Data', `World Bank indicators of readiness: ${t_('{IND_LIST}')}.`],
      [s.govData, 'Data', 'Six World Bank governance indicators for every country in the world (menu 2e).'],
      [s.qualityData, 'Data', 'ISO certificates (pasted, menu 2g) and ILO safety data (menu 2f) for every country.'],
      [s.economyData, 'Data', 'Economic indicators from the IMF, World Bank, ILO and UNDP for every country (menu 2h).'],
      [s.aiData, 'Data', 'ILO generative AI exposure of jobs and the IMF AI Preparedness Index for every country (menu 2i).'],
      [s.ecoHist, 'Data', 'The last 10 years of every economic indicator, per country (menu 2h).'],
      [s.aiHist, 'Data', 'The last 10 years of the AI and jobs measures, per country (menu 2i).'],
      [s.paste, 'Your inputs', 'Paste ISO Survey or World Bank WGI tables here, then run menu 2g.'],
      [s.raw, 'Data', 'The 2-digit trade figures the trade-gap analysis is calculated from.'],
      [s.rawHs4, 'Data', 'The 4-digit trade figures the value-addition analysis is calculated from.'],
    ]],
    ['h', 'Presenting this workbook in 5 minutes'],
    ['table', ['#', 'Tab', 'What to show', 'What to say'], [
      [1, s.about, '"The problem" section', R.script.problem],
      [2, s.charts, 'Diagram 1 (five boxes)', '"We take official trade data, find where a gap exists, score each gap on 7 criteria, weight them, and rank them."'],
      [3, s.dashboard, `Tiles and "${R.name} share of exports"`, R.script.share],
      [4, s.top, 'The top 10, then filter for your audience\'s country', '"These are the most promising pairings: the buyer already imports it, the seller already exports it — just not to each other."'],
      [5, s.explain, 'The #1 opportunity', '"Here is why it scores so high: most points come from the size of the gap and market access."'],
      [6, s.settings, 'Change one weight live', '"If we care more about distance, the ranking changes like this — the method is transparent."'],
      [7, s.vaSummary, 'Top of the country table and the charts', '"Many countries export raw materials and buy the processed goods back. This is the value left on the table."'],
      ['7b', s.vaCharts, 'Diagram 1, the value ladder, then section 4 for your audience\'s country', '"For every dollar exported raw, the processed product is worth more — the green part is what we give away."'],
      [8, s.needs, 'Your audience\'s country', '"To capture that value, this country needs these enablers — and this is what processing each material requires."'],
      ['8b', s.governance, 'Rule of law for your audience\'s country, then section 3', '"On rule of law this market scores X out of 100; that is why our supplier audits check contracts and escalation paths."'],
      [9, s.method, '"Know the limits"', '"These are leads to investigate, not guarantees. Official data misses some trade and agreements have exceptions."'],
    ]],
    ['h', 'Abbreviations — full names'],
    ['table', ['Abbreviation', 'Full name / meaning'], abbreviations_()],
    ['h', 'All tab explanations in one place (same text as the blue boxes)'],
    ['table', ['Tab', 'What you see', 'How to read it', 'Say it like this', 'Watch out'], helpRows],
    ['h', 'Before you share results'],
    ['p', '• Check the data line on the Dashboard. If it says SAMPLE DATA, the numbers are synthetic and must not be quoted.'],
    ['p', '• Read "Know the limits" on the Methodology tab. Results are leads to investigate, not conclusions.'],
    ['p', '• Check the Countries and Agreements tabs: memberships and agreements change, and the "Status / verify" column lists what to check.'],
    ['p', '• Before posting a chart: Settings → Chart credit holds your name, the subtitle says the real source (not SAMPLE), and the title names the year.'],
  ], [24, 170, 330, 330, 360, 300]);
}

function buildAbout_(ss) {
  const R = region_();
  const n = R.countries.length, nch = R.chains.length;
  writeDocPage_(ss, APP.sheets.about, [
    ['title', 'About this tool'],
    ['sub', `A composite index (also called a scorecard or multi-criteria decision tool) for ${R.intra} trade and value addition.`],
    ['gap'],
    ['h', 'The problem'],
  ].concat(R.about.map(line => ['p', line])).concat([
    ['gap'],
    ['h', 'What this tool does'],
    ['table', ['Part', 'What it gives you'], [
      ['1. Trade picture', `Imports and exports of each of the ${n} countries of ${R.name} — by product (HS 2-digit, Harmonized System) and by partner in ${R.name}. See Dashboard, Charts and Country_View.`],
      ['2. Gap finder', 'For every pair of countries and every product: does A export it, does B import it, and how much of that already flows from A to B? The difference is the "untapped gap".'],
      ['3. Composite index', 'Each gap is scored on 7 criteria (demand, supply, gap size, market access, proximity, growth, competitiveness), weighted and combined into one score from 0 to 100.'],
      ['4. Value addition', `For ${nch} value chains (${t_('{CHAIN_EX}')}…): how much each country processes before it exports, the value lost by exporting raw, and what it needs (energy, skills, finance, logistics…) to process more. See Value_Addition and Country_Needs.`],
      ['5. Decision support', 'Rankings you can filter, and weights you can change to reflect your priorities — e.g. give more weight to proximity if logistics is your main concern.'],
    ]],
    ['h', 'Questions it answers'],
    ['p', `• Which countries in ${R.name} could supply what my country currently imports from outside ${R.name}?`],
    ['p', `• Where are the biggest untapped markets in ${R.name} for my country's exports?`],
    ['p', `• Which sectors hold the largest unrealised ${R.intra} trade?`],
    ['p', `• How much of each country's exports already go to other countries in ${R.name}?`],
    ['p', '• Why does a particular opportunity rank high or low? (Explain_Score tab)'],
    ['p', '• How much value does each country lose by exporting raw materials, and what would it need to process them? (Value_Addition, Country_Needs)'],
    ['gap'],
    ['h', 'Who it is for'],
    ['p', 'Trade promotion agencies, chambers of commerce, exporters and importers, policy analysts, researchers, students and journalists.'],
    ['gap'],
    ['h', 'How it works — in one line (diagram on the Charts tab)'],
    ['p', 'Raw_Trade data  →  find every exporter/importer/product gap  →  score 7 criteria (0–1)  →  weighted average (0–100)  →  rankings & dashboard.'],
    ['gap'],
    ['h', 'What it is NOT'],
    ['p', '• Not a forecast: a high score says the conditions look favourable, not that trade will happen.'],
    ['p', '• Not a market study: it does not know about product quality standards, non-tariff barriers, prices or buyer relationships.'],
    ['p', '• Not complete: official statistics miss some trade and some countries report late or not at all.'],
    ['p', 'Use it to decide WHERE to look first, then investigate the shortlisted opportunities in depth.'],
  ]));
}

function buildMethodology_(ss) {
  const R = region_();
  const w = CRITERIA.map(c => c[1]);
  const ex = [0.72, 0.65, 0.70, 0.80, 0.90, 0.60, 0.55];
  const wSum = w.reduce((a, b) => a + b, 0);
  const exSum = ex.reduce((a, v, i) => a + v * w[i], 0);
  const tierText = R.tiers.map((x, i) => (i === R.tiers.length - 1 ? `no agreement (${x[0]}) → ${x[1]}` : `${x[0]} → ${x[1]}`)).join('; ');
  const nch = R.chains.length;
  writeDocPage_(ss, APP.sheets.method, [
    ['title', 'Methodology'],
    ['sub', 'Exactly how every number in the Scorecard is calculated. A picture of the method is on the Charts tab.'],
    ['gap'],
    ['h', 'Step 1 — Find the candidate opportunities'],
    ['p', 'For every exporter A, every importer B (B ≠ A) and every included product p, using the analysis year on Settings:'],
    ['p', '   Supply  S = A\'s exports of p to the world           Demand  D = B\'s imports of p from the world'],
    ['p', '   Current C = what A already sells B of p (the larger of A\'s reported exports to B and B\'s reported imports from A)'],
    ['p', '   Untapped gap  G = min(D, S) − C'],
    ['p', 'Why min(D, S)? B cannot buy more than it needs, and A cannot sell more than it makes, so the smaller of the two is the ceiling.'],
    ['p', 'A combination is kept only if S > 0, D > 0 and G is at least the minimum gap on Settings. The largest gaps are kept, up to the row limit.'],
    ['gap'],
    ['h', 'Step 2 — Score each criterion from 0 to 1'],
    ['table', ['Criterion', 'Formula / scaling', 'Why it matters'], [
      ['Demand', 'log10(1 + D), then min-max across all opportunities: (x − min) / (max − min)', 'A big import market has room for a new supplier.'],
      ['Supply capacity', 'log10(1 + S), then min-max', 'A big exporter can actually deliver the volumes.'],
      ['Untapped gap', 'log10(1 + G), then min-max', 'The size of the prize.'],
      ['Market access', `The best tier of any agreement on the Agreements tab that links A and B: ${tierText}. (Scores editable on Settings.)`, 'Shared trade agreements mean lower tariffs and simpler customs.'],
      ['Proximity', '1 − (distance − min) / (max − min), using great-circle distance between capitals. × 0.85 if either country is landlocked', 'Shorter, cheaper transport. Landlocked countries face extra transit costs.'],
      ['Demand growth', 'g = (D this year − D last year) / D last year, capped to −50%…+100%, scaled as (g + 0.5) / 1.5. Unknown → 0.5', 'A growing market is easier to enter.'],
      ['Competitiveness (RCA = Revealed Comparative Advantage)', `RCA = (S / A's total exports) ÷ (${R.name}'s exports of p / ${R.name}'s total exports). Scaled as RCA / (1 + RCA)`, 'RCA > 1 means A is relatively specialised in p — likely competitive. Scaled score > 0.5.'],
    ]],
    ['p', 'Why a log scale? Trade values range from thousands to billions of dollars. Without logs, a few giant flows (oil, vehicles) would squash every other score to near zero.'],
    ['p', 'Min-max scaling means scores are RELATIVE: 1.0 = the highest value among the opportunities in this Scorecard, 0 = the lowest.'],
    ['gap'],
    ['h', 'Step 3 — Combine into the composite score'],
    ['p', 'Composite = (w1·s1 + w2·s2 + … + w7·s7) ÷ (w1 + w2 + … + w7) × 100'],
    ['p', 'The weights w come from Settings. They are relative — they do not need to add up to 100. A weight of 0 switches a criterion off.'],
    ['p', 'The composite is a live sheet formula, so changing a weight re-ranks Scorecard, Top_Gaps, Explain_Score and Charts instantly.'],
    ['gap'],
    ['h', 'Worked example (illustrative numbers)'],
    ['table', ['Criterion', 'Sub-score', 'Default weight', 'Contribution = sub-score × weight'],
      CRITERIA.map((c, i) => [c[0], ex[i], w[i], Math.round(ex[i] * w[i] * 100) / 100]).concat([
        ['Composite score', '', 'Σ weights = ' + wSum,
          'Σ = ' + exSum.toFixed(2) + '  →  ' + exSum.toFixed(2) + ' ÷ ' + wSum + ' × 100 = ' + (exSum / wSum * 100).toFixed(1)],
      ])],
    ['p', 'Read: sum of contributions ÷ sum of weights × 100. The Explain_Score tab does this live for any real opportunity.'],
    ['gap'],
    ['h', 'Step 4 — Summaries'],
    ['p', `• ${cap_(R.intra)} exports of a country = sum of its flows to partners in ${R.name} (exporter-reported, or partner-reported when larger).`],
    ['p', `• ${R.name} share of exports = ${R.intra} exports ÷ exports to the world.`],
    ['p', '• Sector gap = sum of gaps in that sector. Gaps overlap (one supplier is counted against every buyer) so this shows scale, not an achievable total.'],
    ['gap'],
    ['h', 'Value addition (Value_Addition, VA_Scorecard, Country_Needs tabs)'],
    ['p', `Each of the ${nch} value chains on the Value_Chains tab lists raw, semi-processed and processed HS4 (4-digit) codes. For every country and chain:`],
    ['p', '   Processing share = (semi-processed exports + processed exports) ÷ (raw + semi-processed + processed exports)'],
    ['p', '   Value lost (estimate) = raw exports × (multiplier − 1) + semi-processed exports × (multiplier − 1) ÷ 2'],
    ['p', '   Round-trip imports = min(raw exports, processed imports): processed goods bought back while the raw material is exported'],
    ['p', 'The multiplier (e.g. 2.0 = the processed product is worth twice the raw material) is an ASSUMPTION on the Value_Chains tab — replace it with study values.'],
    ['table', ['Value-addition criterion', 'Formula / scaling', 'Why it matters'], [
      ['Value at stake', 'log10(1 + value lost), then min-max', 'The size of the prize from processing.'],
      ['Raw material base', 'log10(1 + raw + semi-processed exports), then min-max', 'Processing needs a steady supply of the raw material.'],
      ['Processing gap', '1 − processing share', 'How much of the chain is still exported raw.'],
      ['Market for processed goods', `½ × min-max of log home imports of the processed goods + ½ × min-max of log ${R.name}-wide imports`, `A buyer at home or in ${R.name} for the processed product.`],
      ['Readiness (enablers)', 'Average of the min-max-scaled World Bank indicators this chain needs (indicators where lower is better are reversed). No data → 0.5', 'Whether the basics for processing are in place.'],
    ]],
    ['p', 'Value-addition score = weighted average of the 5 sub-scores × 100, with the value-addition weights on Settings (live formula).'],
    ['p', `Needs flagged = the enablers a chain needs (Value_Chains → Needs) where the country is worse than the ${R.adj} median. Standards are always listed "(check)".`],
    ['gap'],
    ['h', 'Know the limits'],
    ['p', `• Value lost uses assumed multipliers and 4-digit codes that can be broader than the chain (${t_('{CHAIN_BROAD}')}).`],
    ['p', '• Enabler indicators are national averages with different latest years; a country can have a strong industrial zone despite a weak average.'],
    ['p', '• Reporting gaps: countries that report to UN Comtrade late or not at all appear as zero unless partners report the trade.'],
  ].concat(R.limits.map(line => ['p', line])).concat([
    ['p', '• HS 2-digit (Harmonized System chapter) is broad: "Cereals" can be wheat on one side and maize on the other. Drill down before acting.'],
    ['p', '• Capitals are a rough proxy for where goods travel; real routes, ports and corridors differ.'],
    ['p', '• Access tiers are simplified: they ignore product-specific tariffs, rules of origin, quotas, sanctions and non-tariff barriers.'],
    ['p', '• Scores are relative to the opportunities in this Scorecard; they are not comparable across different data loads or regions.'],
  ]));
}

function buildGlossary_(ss) {
  const R = region_();
  writeDocPage_(ss, APP.sheets.glossary, [
    ['title', 'Glossary'],
    ['sub', 'Plain-English meaning of the terms used in this workbook. Abbreviations with full names are on the Guide tab.'],
    ['gap'],
    ['table', ['Term', 'Meaning'], [
      ['Composite index', 'A single score built by combining several indicators (criteria) with weights. Also called a scorecard or multi-criteria decision tool.'],
      ['Criterion / sub-score', 'One of the 7 factors scored from 0 to 1 (e.g. Demand, Proximity).'],
      ['Weight', 'How much a criterion counts in the composite. Set on the Settings tab. Relative, not percentages.'],
      ['Normalisation (min-max)', 'Rescaling values to 0–1: (value − smallest) ÷ (largest − smallest).'],
      ['Log scale', 'Using the logarithm of a value so that very large numbers do not dominate. 1,000 → 3, 1,000,000 → 6, 1,000,000,000 → 9.'],
      ['Untapped gap', 'min(importer\'s world imports, exporter\'s world exports) minus what already flows between them, for one product.'],
      ['Exporter / Importer', 'The country that could sell (supplier) and the country that could buy (market).'],
      ['Reporter / Partner', 'In trade data, the reporter is the country that submitted the figure; the partner is the other side of the flow.'],
      ['WLD (World)', 'Partner code meaning "the whole world" (total trade).'],
      ['Flow X / M', 'X = exports by the reporter. M = imports by the reporter.'],
      ['Mirror data', 'Using the partner\'s report to fill in a missing figure, e.g. B\'s imports from A in place of A\'s exports to B.'],
      ['HS code (Harmonized System)', 'The world standard product classification used by customs. HS2 = 96 chapters (e.g. 09 Coffee, tea, spices). HS4/HS6 are finer.'],
      ['Sector', 'A group of HS chapters used in this tool (e.g. Agri-food = HS 01–24).'],
      ['RCA (Revealed Comparative Advantage)', `Balassa index: share of a product in a country's exports ÷ its share in ${R.name}'s exports. Above 1 = relatively specialised.`],
      [cap_(R.intra) + ' trade', `Trade between countries in ${R.name} (not with the rest of the world).`],
      ['Region / sub-region', `The region is the set of countries this workbook covers (${R.name}). The ${R.subLabel} groups them for charts.`],
      ['Trade balance', 'Exports minus imports. Negative = trade deficit.'],
      ['Customs union', 'Members trade freely with each other AND apply a common external tariff (CET). Deeper than a free trade area.'],
      ['FTA (Free Trade Area / Free Trade Agreement)', 'Members remove tariffs between themselves but keep their own tariffs toward others.'],
      ['Market-access tier', `The level of trade integration between two countries, from the Agreements tab: ${R.tiers.map(x => x[0]).join(' > ')}.`],
      ['Hub-and-spoke agreement', 'An agreement between one bloc and one partner (e.g. a bloc with a neighbour). The partners of the same hub do not trade freely with each other through it.'],
    ].concat(R.glossary).concat([
      ['ISO3', 'Three-letter country code from the International Organization for Standardization (e.g. DEU = Germany).'],
      ['M49', 'UN numeric country code (e.g. 276 = Germany). UN Comtrade uses it too, with a few exceptions shown on the Countries tab.'],
      ['UN Comtrade', 'United Nations Commodity Trade Statistics Database — official trade statistics reported by countries.'],
      ['Landlocked', 'A country without a sea coast; its goods must transit through a neighbour\'s port.'],
      ['Value addition (VA)', 'Processing a raw material into a product worth more — e.g. logs into furniture. Also called beneficiation for minerals.'],
      ['Value chain', 'The stages a product goes through: raw material → semi-processed → processed (final) product.'],
      ['Processing share', 'Part of a country\'s exports in a value chain that is already processed: (semi-processed + processed) ÷ all exports in that chain.'],
      ['Value multiplier', 'How many times more a processed product is worth than its raw material. An assumption on the Value_Chains tab.'],
      ['Value lost (estimate)', 'Extra export value a country could earn if it processed its raw exports first: raw exports × (multiplier − 1) (+ half for semi-processed).'],
      ['Round-trip trade', 'Exporting a raw material while importing the processed product made from it (e.g. crude oil out, petrol in).'],
      ['Enabler', 'A condition that makes processing possible: energy, industrial base, logistics, skills, finance, digital connectivity, innovation, standards.'],
      ['Readiness', `Average of the enabler indicators a value chain needs, scaled 0–1 across the countries of ${R.name}.`],
      [`${R.adj} median`, `The middle value of all countries in ${R.name} for an indicator: half are above, half below. Worse than it = a GAP flag.`],
      ['Sensitivity analysis', 'Changing the weights to see whether the top opportunities stay on top. Robust results survive reasonable weight changes.'],
      ['WGI (Worldwide Governance Indicators)', 'World Bank indicators of how countries are governed: rule of law, regulatory quality, government effectiveness, control of corruption, voice and accountability, political stability.'],
      ['Governance score (0–100)', 'The World Bank\'s scale for the governance indicators since 2024: 0 = weakest, 100 = strongest governance. A score, not a rank: two countries can both score 80.'],
      ['World Bank region', 'The World Bank\'s grouping of countries (e.g. East Asia & Pacific, Latin America & Caribbean): the closest official grouping to continents.'],
      ['Median country', 'For a region: the middle value of its countries on an indicator. Half the countries are above, half below.'],
      ['ISO certificates per million people', 'Number of valid certificates (ISO Survey) divided by population, times one million: comparable across country sizes.'],
      ['Fatal / non-fatal work injury rate', 'Work injuries per 100,000 workers (ILO, SDG 8.8.1). Lower is better; definitions and reporting differ between countries.'],
      ['Labour inspectors per 10,000 employed', 'Public labour inspectors relative to employment (ILO). More inspectors = more public oversight of workplaces.'],
    ])],
  ], [24, 330, 760, 120, 120]);
}

function buildDataSources_(ss) {
  const R = region_();
  const n = R.countries.length;
  writeDocPage_(ss, APP.sheets.sources, [
    ['title', 'Data sources'],
    ['sub', 'Where the numbers come from and how to load your own.'],
    ['gap'],
    ['h', 'Three ways to load data (menu step 2)'],
    ['table', ['Option', 'What it is', 'When to use it'], [
      ['2a SAMPLE', 'Synthetic numbers generated by the script with a realistic shape (oil exporters export oil, etc.). NOT real statistics.', 'To learn the tool and test it. Never quote these numbers.'],
      ['2b UN Comtrade', `Official statistics from the United Nations Commodity Trade Statistics Database, downloaded through its API (Application Programming Interface): each country's trade with the world and with every partner in ${R.name}, HS 2-digit, analysis year and the year before.`, 'For real analysis. Needs a free API key (see below).'],
      ['2c Own data', 'Anything you paste into Raw_Trade in the format below — e.g. exports from WITS, ITC Trade Map or CEPII BACI.', 'When you have better or more recent data.'],
    ]],
    ['h', 'Getting a free UN Comtrade API key'],
    ['p', '1. Go to comtradedeveloper.un.org and sign up.'],
    ['p', '2. Products → subscribe to "comtrade - v1" (free tier).'],
    ['p', '3. Profile → copy the Primary key → paste into Settings → "UN Comtrade API key".'],
    ['p', `4. Run menu 2b. It downloads one country at a time and continues automatically in the background until all ${n} are done.`],
    ['p', '5. It uses the "UN Comtrade code" column of the Countries tab. Countries with no code there are skipped and listed in the data status.'],
    ['gap'],
    ['h', 'Raw_Trade format (one row per flow)'],
    ['table', ['Year', 'Reporter ISO3', 'Partner ISO3', 'Flow', 'HS2', 'Value (USD)'], R.exampleRows],
    ['p', '(Example rows only — made-up illustrative values.) Needed: world rows (WLD) for both X (exports) and M (imports), for the analysis year AND the year before;'],
    ['p', `plus bilateral rows between countries in ${R.name} for the analysis year. Values in US dollars (USD).`],
    ['p', 'Raw_HS4 uses the same six columns with 4-digit codes, world partner (WLD) only, for the analysis year — codes listed on the Value_Chains tab.'],
    ['p', 'UN Comtrade (2b) fills both Raw_Trade and Raw_HS4 automatically and then downloads the World Bank enablers.'],
    ['gap'],
    ['h', 'Other good sources'],
    ['table', ['Source', 'What it offers'], [
      ['WITS (World Integrated Trade Solution, World Bank)', 'wits.worldbank.org — Comtrade data with an easier download interface, plus tariff data.'],
      ['ITC (International Trade Centre) Trade Map', 'trademap.org — detailed trade flows, mirror data, and export-potential indicators.'],
      ['CEPII BACI', 'cepii.fr — BACI (Base pour l\'Analyse du Commerce International) from CEPII, a French research centre: Comtrade data reconciled between reporters and partners; good for countries that report poorly.'],
      ['World Bank WDI (World Development Indicators)', `data.worldbank.org — source of the ${R.indicators.length} enabler indicators (menu 2d, free, no key). The latest available year per country is used; check the "Data years" column.`],
      ['UNCTADstat', 'unctadstat.unctad.org — statistics of the United Nations Conference on Trade and Development, for checking totals.'],
      ['ILOSTAT (International Labour Organization)', 'ilostat.ilo.org — fatal and non-fatal work injuries per 100,000 workers (SDG 8.8.1) and labour inspectors per 10,000 employed. Menu 2f, free, no key, every country.'],
      ['IMF (International Monetary Fund) DataMapper', 'imf.org/external/datamapper — World Economic Outlook figures for every country: GDP, real GDP growth, GDP per person, inflation, government debt, budget balance and current account; plus government revenue and spending from the IMF Public Finances in Modern History database. Menu 2h, free, no key. Only actual years up to last year are used; IMF forecasts are left out, and the latest year can be an IMF estimate.'],
      ['ILOSTAT jobs and wages', 'ilostat.ilo.org — unemployment, employment and labour force participation rates (ILO modelled estimates, age 15+), output per worker, average monthly earnings and the monthly minimum wage in US dollars. Menu 2h. ILO forecasts are left out.'],
      ['UNDP Human Development Report', 'hdr.undp.org — the Human Development Index for every country (menu 2h). The download link is on Settings; when a new report comes out, paste its new link there.'],
      ['World Bank WDI for the Economy tab', 'GNI per person, industry share, lending rate, broad money, credit, tax revenue, exports, imports, FDI, reserves, poverty, Gini index and life expectancy (menu 2h). Not included: the exchange rate (different currencies cannot be ranked against each other), PMI (Purchasing Managers\' Index, a paid product), confidence indexes, retail sales, job vacancies, core inflation, producer prices and mortgage rates (monthly national figures with no free worldwide source), median household income and wealth distribution (no reliable worldwide source).'],
      ['ILOSTAT: employment by generative AI exposure', 'ilostat.ilo.org (series EMP_TEMP_SEX_GAI_NB) — workers in each ILO exposure group (highest, significant, moderate, low, minimal; code X = not elsewhere classified), for all workers, women and men, about 115 countries. Menu 2i, free, no key.'],
      ['IMF AI Preparedness Index', 'imf.org/external/datamapper (AI_PI) — how ready each country is to use AI, 0 to 1, about 178 countries, 2023 only. Menu 2i.'],
      ['ISO Survey of certifications', 'iso.org/the-iso-survey.html — yearly Excel files with ISO 9001, 14001 and 45001 certificates per country. No download service: copy a table into Paste_Data and run menu 2g.'],
      ['World Bank WGI (Worldwide Governance Indicators)', 'worldbank.org/wgi — the 6 governance indicators on the Governance tabs (menu 2e, free, no key), every country, governance scores 0–100, codes GOV_WGI_RL.SC, GOV_WGI_RQ.SC, GOV_WGI_GE.SC, GOV_WGI_CC.SC, GOV_WGI_VA.SC, GOV_WGI_PV.SC (source 3). If the World Bank refuses the download, paste its WGI dataset into Paste_Data and run 2g.'],
    ].concat(R.sources)],
    ['h', 'Known data gaps'],
    ['p', '• After 2b, the data status on Settings lists countries with no data for the two years.'],
    ['p', '• When a country does not report, its trade with partners can still appear through the partner\'s report (mirror data).'],
    ['p', '• Re-exports and unrecorded trade are not captured separately.'],
  ].concat(R.dataGaps.map(line => ['p', line])), [24, 250, 420, 300, 120, 120, 150]);
}

function buildUpdates_(ss) {
  const R = region_();
  const M = R.menu, n = R.countries.length;
  writeDocPage_(ss, APP.sheets.updates, [
    ['title', 'Refreshing the data & updating the code'],
    ['sub', 'How to keep the numbers current, what happens when you paste a new version of the code, and how to switch region.'],
    ['gap'],
    ['h', 'Refreshing the data'],
    ['table', ['I want to…', 'Do this', 'What happens'], [
      ['Get the latest official figures', 'Menu → Refresh data (same source) & recompute', `If the source is UN Comtrade: re-downloads all ${n} countries for the analysis year and the year before (about 5–15 minutes, in the background), then recomputes everything.`],
      ['Move to a newer year', 'Settings → Analysis year (e.g. 2024) → Refresh data', 'Downloads that year and the one before. Newer years fill up gradually as countries report — the data status lists countries that have not reported yet.'],
      ['Use updated figures of my own', 'Paste the new rows into Raw_Trade (or 2c to clear it first) → Refresh data', 'Recomputes from whatever is in Raw_Trade.'],
      ['Update the enabler indicators', 'Menu → 2d. Fetch World Bank enabler indicators', 'Downloads the latest World Bank values (free, no key) and recomputes. Also done automatically after a UN Comtrade download.'],
      ['Keep it current automatically', 'Menu → Monthly auto-refresh ON / OFF', 'On the 1st of every month (~3–4 am) the workbook refreshes itself. Settings → "Monthly auto-refresh" shows whether it is on. Run the same menu item to turn it off.'],
      ['Only changed weights', 'Nothing', 'Scores, rankings, Explain_Score and the live charts update instantly.'],
      ['Changed Countries, Agreements, Products or other Settings', 'Menu → 3. Compute', 'Re-scores every opportunity with the new inputs.'],
    ]],
    ['p', 'A refresh keeps your weights, settings, API key and your Countries/Agreements/Products edits. It replaces Raw_Trade, Scorecard, Dashboard and Charts.'],
    ['p', 'Settings → "Last computed" shows when the numbers were last recalculated; "Data status" shows where they came from.'],
    ['gap'],
    ['h', 'Updating the code (when you get a new version of Code.gs)'],
    ['table', ['Step', 'What to do'], [
      ['1. Back up (optional)', 'File → Make a copy. (File → Version history also lets you go back later.)'],
      ['2. Replace the code', 'Extensions → Apps Script → click in the code → select all (Ctrl/Cmd + A) → delete → paste the new code → Save.'],
      ['3. Reload', 'Reload the Google Sheet tab in your browser. A message may say "New code detected".'],
      ['4. Apply it', `Menu ${M} → Update workbook after pasting new code (keeps your data).`],
    ]],
    ['h', 'What happens when you update the code'],
    ['p', '• The code and your data live in different places: the code is in Apps Script, the data is in the tabs.'],
    ['p', '• Pasting new code changes NOTHING in the tabs until you run a menu item. The old layout keeps working meanwhile.'],
    ['p', '• "Update workbook" rebuilds every tab\'s layout, explanations and charts with the new version, then puts back:'],
    ['p', '      Raw_Trade and Raw_HS4 data · weights · all settings · API key · Countries, Agreements, Products and Value_Chains edits — and recomputes.'],
    ['p', '• The region stays the same. A workbook built with an older version of this tool keeps its region.'],
    ['p', '• "Reset workbook to defaults" is different: it deletes the data and resets everything (only the API key is kept). Do not use it for updates.'],
    ['p', '• Auto-refresh keeps working after an update: the scheduled job calls a function name that never changes.'],
    ['p', '• Anything you typed INSIDE result tabs (Dashboard, Top_Gaps, Scorecard…) is rebuilt — keep your own notes in a separate tab.'],
    ['p', '• The Guide shows which code version built the workbook.'],
    ['gap'],
    ['h', 'Switching region'],
    ['p', `• Menu ${M} → Switch region, then type the region key (e.g. ${Object.keys(REGIONS).join(', ')}).`],
    ['p', '• Every tab is rebuilt for the new countries, agreements and value chains. Trade and enabler data are deleted, because they belong to the old countries.'],
    ['p', '• Weights, analysis year, minimum gap, row limit, landlocked multiplier, product ticks and the API key are kept.'],
    ['p', '• Reload the browser tab afterwards so the menu gets its new name. Tip: keep one Google Sheet per region.'],
    ['p', '• New regions are added in the code (one data block each; see the top of Code.gs).'],
    ['gap'],
    ['h', 'Sharing'],
    ['p', '• Share the Google Sheet as usual. Viewers see everything; editors can also use the menu (they authorise the script once).'],
    ['p', '• Your UN Comtrade API key is visible to editors on the Settings tab. Use your own key per copy if that matters.'],
  ], [24, 280, 470, 520, 120]);
}

function buildFaq_(ss) {
  const R = region_();
  const M = R.menu, nch = R.chains.length;
  writeDocPage_(ss, APP.sheets.faq, [
    ['title', 'FAQ (Frequently Asked Questions)'],
    ['gap'],
    ['table', ['Question', 'Answer'], [
      ['Is the data real?', 'Only if the Dashboard data line says UN Comtrade or Own data. SAMPLE DATA is synthetic and for testing only.'],
      ['How do I refresh the data?', 'Menu → Refresh data. It re-loads from the same source and recomputes. Or turn on Monthly auto-refresh. Details: Refresh_&_Updates tab.'],
      ['What happens when I paste new code?', 'Nothing changes until you run Update workbook. That rebuilds layouts and explanations and keeps your data, settings and region.'],
      ['I changed a weight — do I need to re-run anything?', 'No. The composite score is a live formula. Scorecard, Top_Gaps, Explain_Score and the live charts update instantly.'],
      ['When DO I need to re-run step 3?', 'After changing data, Countries, Agreements, Products, the year, minimum gap, row limit, access scores or the landlocked multiplier.'],
      ['Why is a combination missing from the Scorecard?', 'One side does not trade the product, the gap is below the minimum, it did not fit under the row limit, or the product is unticked on Products.'],
      ['Why does a country show zero trade?', 'It has not reported data for that year, or it has no UN Comtrade code (Countries tab). Try an earlier year, or paste data from another source.'],
      ['What does a score of 70 mean?', 'It is a weighted average of 7 relative sub-scores. 70 is strong compared with the other opportunities in this workbook — not an absolute probability.'],
      ['Which weights should I use?', 'Start with the defaults. Then match your goal: more Proximity/Access for quick wins, more Gap/Demand for big prizes, more Growth for future markets.'],
      ['How do I check if a result is robust?', 'Change the weights a little (sensitivity analysis). Opportunities that stay near the top are robust.'],
      ['How do I hide the blue explanation box?', 'Click the − button at the top left of the tab (next to the row numbers). Click + to show it again.'],
      ['How is market access decided?', `Each pair of countries gets the best tier of any agreement on the Agreements tab that links them (${R.tiers.map(x => x[0]).join(' > ')}). Scores per tier are on Settings.`],
      ['An agreement is missing or wrong — what do I do?', 'Edit the Agreements tab (sides are ISO3 codes or group names from the Countries tab), then run step 3.'],
      ['Can I add more countries or criteria?', 'Countries: add rows on the Countries tab (ISO3, M49, Comtrade code, coordinates, groups). New criteria need a code change.'],
      ['How do I switch to another region?', `Menu ${M} → Switch region. Available: ${Object.keys(REGIONS).map(k => REGIONS[k].name).join(', ')}. It rebuilds the tabs and clears the data.`],
      ['How do I add a new region (e.g. ASEAN)?', 'Copy one region block at the top of Code.gs, fill in its countries, agreements and value chains, then use Switch region. No other code changes.'],
      ['Can I use HS 4-digit products?', 'Yes with code changes: the Products list and the Comtrade query must be extended. Expect ~12× more data.'],
      ['The Comtrade fetch stopped — what now?', 'Check the data status on Settings for the error. Use "Stop a running Comtrade fetch" and start Refresh again if needed.'],
      ['How is "value lost" calculated?', 'Raw exports × (value multiplier − 1), plus half of that for semi-processed exports. The multipliers are assumptions on the Value_Chains tab — replace them with study values.'],
      ['Why does a country have no value-addition rows?', `It exports little of the raw materials in the ${nch} chains, or its HS4 data is missing for that year.`],
      ['Can I add a value chain?', 'Yes: add a row on the Value_Chains tab (codes, multiplier, needs), download data again with Refresh, then run step 3.'],
      ['What does "GAP" mean on Country_Needs?', `The country is worse than the ${R.adj} median on that enabler. It is a flag to investigate, not a verdict.`],
      ['How do I know the page changed after I picked a country?', 'Look at the green NOW SHOWING line under the yellow cell: it names what you picked and counts what was found. On Value_Lost_Charts the chart legends show the country name too.'],
      ['A country shows nothing — is it broken?', `No: the green line says why — no data for that year, no raw exports in the ${nch} value chains, or the data is not loaded yet. Health_Check shows which.`],
      ['How do I check everything works?', `Open Health_Check: every line should say OK. Run ${M} → Run full audit to scan every tab for errors.`],
      ['Can I undo a mistake?', 'File → Version history → See version history, then restore an earlier version.'],
      ['Can I share this workbook?', 'Yes — share the Google Sheet. Editors must authorise the script once to use the menu.'],
      ['Can I post these charts (for example on LinkedIn)?', 'Yes, with real data: put your name in Settings → Chart credit, check the subtitle names the real source (never SAMPLE), and copy the source line from "Facts for a post".'],
      ['Why does Governance cover the whole world but trade only my region?', 'The World Bank publishes governance indicators for every country in one free download. Trade data needs one UN Comtrade request per country, so it covers the workbook\'s region.'],
      ['Why are there no continents?', 'The World Bank groups countries into regions (e.g. East Asia & Pacific, Europe & Central Asia), the closest official grouping to continents; the Governance tabs use them.'],
      ['How do I load ISO certificate numbers?', 'Download the ISO Survey Excel from iso.org (the-iso-survey), open the sheet for ISO 9001 (or 14001, 45001), copy the table with its heading row, paste it into Paste_Data at the marked cell, choose the standard and year in the yellow cells, and run menu 2g. Repeat for each standard.'],
      ['Does the AI_and_Jobs tab show jobs lost to AI?', 'No. No official statistic yet counts jobs lost to AI. The tab shows exposure (how many workers are in jobs that generative AI could change, from the ILO) and preparedness (from the IMF), with unemployment next to them for context only. Exposed jobs can be automated or made more productive; the data cannot tell which.'],
      ['What does "Not elsewhere classified" mean on AI_and_Jobs?', 'It is the ILO\'s code X: workers the ILO did not place in an exposure group. It does not mean their jobs are safe from AI.'],
      ['Where does the economic data come from?', 'Menu 2h downloads it free for every country: the IMF (growth, inflation, government debt and budget, current account), the World Bank (income, money, trade, poverty, inequality, life expectancy), the ILO (jobs and wages) and the UNDP (Human Development Index). Each value keeps its own year; forecasts are never used.'],
      ['Why does a country have no value for an indicator on Economy?', 'The source does not publish it for that country. Examples: the World Bank reports no lending rate or broad money for euro-area countries, and the ILO lists no minimum wage where pay is set by collective agreements. A missing value is never a zero; the Economy tab says so under "What you are looking at now".'],
      ['Which economic indicators are not included, and why?', 'PMI is a paid product; confidence indexes, retail sales, job vacancies, core inflation, producer prices and mortgage rates are monthly national figures with no free worldwide source; exchange rates in different currencies cannot be ranked. Europe-only figures could be added later through Paste_Data.'],
      ['Where does the health and safety data come from?', 'The International Labour Organization (ILOSTAT): menu 2f downloads fatal and non-fatal injury rates and labour inspectors for every country, free. Check each country\'s year and the Notes column.'],
      ['The governance download says "refused" — what now?', 'The World Bank\'s firewall sometimes refuses automated requests. Try 2e again later, or download the WGI dataset from worldbank.org/wgi, paste it into Paste_Data (choose "World Bank governance dataset"), and run 2g.'],
      ['How do I change my name on the charts?', 'Type it in Settings → Chart credit (up to 20 characters). The charts update within about 20 seconds; if a message says some still show the old name, run the menu item "Apply chart credit to all charts".'],
      ['"Exceeded maximum execution time" — what now?', 'Google stops any script run after 6 minutes. Long jobs (Quick start, Update, Compute, downloads) now run in steps and continue by themselves about a minute later: watch "Workbook update status" on Settings until it says Done. If it says Stopped, run the same menu item again.'],
    ]],
  ], [24, 330, 800, 120, 120]);
}


// ------------------------------------------------------------------
// Data: sample
// ------------------------------------------------------------------

function loadSampleData_() {
  const year = Number(getParam_('P_YEAR'));
  const rows = generateSampleRows_(readCountries_(), year);
  writeRaw_(rows, true);
  setParam_('P_SOURCE', 'SAMPLE');
  setParam_('P_STATUS', 'SAMPLE DATA — synthetic numbers for testing, NOT real trade statistics');
  loadSampleValueAddition_();
}

/** Deterministic synthetic trade data with a realistic shape. */
function generateSampleRows_(countries, year) {
  const rng = mulberry32_(20260928);
  const SM = region_().sample;
  const hsList = HS2.map(h => h[0]);
  const X = {}, M = {};

  countries.forEach(c => {
    const size = SM.size[c.iso] || 1;
    const spec = SM.spec[c.iso] || [];
    const xw = {}, mw = {};
    let xs = 0, ms = 0;
    hsList.forEach(hs => {
      let w = rng() < 0.35 ? 0 : Math.pow(rng(), 2);
      if (spec.indexOf(hs) >= 0) w = 20 + 20 * rng();
      const m = rng() < 0.08 ? 0 : (SM.importWeight[hs] || 0.4) * (0.5 + rng());
      xw[hs] = w; xs += w;
      mw[hs] = m; ms += m;
    });
    const expTot = size * 1e9;
    const impTot = size * 1e9 * (0.7 + 0.6 * rng());
    X[c.iso] = {}; M[c.iso] = {};
    hsList.forEach(hs => {
      X[c.iso][hs] = xs ? expTot * xw[hs] / xs : 0;
      M[c.iso][hs] = ms ? impTot * mw[hs] / ms : 0;
    });
  });

  const rows = [];
  countries.forEach(c => hsList.forEach(hs => {
    [['X', X[c.iso][hs]], ['M', M[c.iso][hs]]].forEach(([flow, v]) => {
      if (v < 1000) return;
      rows.push([year, c.iso, 'WLD', flow, hs, Math.round(v)]);
      const growth = -0.15 + 0.4 * rng();
      rows.push([year - 1, c.iso, 'WLD', flow, hs, Math.round(v / (1 + growth))]);
    });
  }));

  // Flows inside the region: each exporter sends a small share to a few partners.
  countries.forEach(a => hsList.forEach(hs => {
    const x = X[a.iso][hs];
    if (x < 1e6) return;
    const share = 0.03 + 0.2 * Math.pow(rng(), 2);
    const k = 1 + Math.floor(rng() * 4);
    const cands = countries
      .filter(b => b.iso !== a.iso && M[b.iso][hs] > 0)
      .map(b => ({ b, w: (SM.size[b.iso] || 1) / (1 + distanceKm_(a, b) / 800) * rng() }))
      .sort((p, q) => q.w - p.w)
      .slice(0, k);
    const wsum = cands.reduce((s, p) => s + p.w, 0);
    if (!wsum) return;
    cands.forEach(p => {
      const v = Math.min(x * share * p.w / wsum, 0.6 * M[p.b.iso][hs]);
      if (v >= 5e4) rows.push([year, a.iso, p.b.iso, 'X', hs, Math.round(v)]);
    });
  }));
  return rows;
}

function mulberry32_(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


// ------------------------------------------------------------------
// Data: UN Comtrade
// ------------------------------------------------------------------

function fetchComtradeData() {
  requireBuilt_();
  startComtradeFetch_(true);
}

/** Starts a full download. interactive = false when called from the monthly trigger. */
function startComtradeFetch_(interactive) {
  const key = String(getParam_('P_API_KEY') || '').trim();
  if (!key) {
    if (interactive) {
      alert_('Add your free UN Comtrade API key on the Settings tab first.\n\n' +
        '1. Sign up at comtradedeveloper.un.org\n2. Products → subscribe to "comtrade - v1" (free)\n' +
        '3. Profile → copy the primary key into Settings → "UN Comtrade API key".');
    } else {
      setParam_('P_STATUS', 'Auto-refresh skipped: no UN Comtrade API key on Settings');
    }
    return;
  }
  const year = Number(getParam_('P_YEAR'));
  const R = region_();
  if (interactive && !confirm_(`Download ${year - 1}–${year} trade data for all ${readCountries_().length} countries of ${R.name} from UN Comtrade?\n\n` +
      'This replaces Raw_Trade. It runs in chunks in the background (about 5–15 minutes); ' +
      'the Dashboard and Charts update automatically when it finishes.')) return;

  deleteFetchTriggers_();
  const props = PropertiesService.getDocumentProperties();
  props.setProperty(APP.fetchProp, '0');
  props.setProperty(APP.missingProp, '');
  clearSheetBody_(sheet_(APP.sheets.raw), L.rawFirst);
  clearSheetBody_(sheet_(APP.sheets.rawHs4), L.hs4First);
  setParam_('P_SOURCE', 'COMTRADE');
  runComtradeFetch_();
}

/** Trigger handler — continues a fetch that ran out of time. */
function continueComtradeFetch() {
  deleteFetchTriggers_();
  runComtradeFetch_();
}

function stopComtradeFetch() {
  deleteFetchTriggers_();
  PropertiesService.getDocumentProperties().deleteProperty(APP.fetchProp);
  setParam_('P_STATUS', 'UN Comtrade fetch stopped by user (partial data)');
  notify_('Comtrade fetch stopped.');
}

function runComtradeFetch_() {
  const props = PropertiesService.getDocumentProperties();
  const cursorRaw = props.getProperty(APP.fetchProp);
  if (cursorRaw === null) return;
  let cursor = Number(cursorRaw);
  const countries = readCountries_();
  const chains = readChains_();
  const key = String(getParam_('P_API_KEY') || '').trim();
  const year = Number(getParam_('P_YEAR'));
  const started = Date.now();
  const missing = (props.getProperty(APP.missingProp) || '').split(',').filter(String);

  while (cursor < countries.length && Date.now() - started < 4 * 60 * 1000) {
    const c = countries[cursor];
    let rows, rows4;
    if (!c.ct) {
      missing.push(c.iso + ' (no Comtrade code)');
      cursor++;
      props.setProperty(APP.fetchProp, String(cursor));
      props.setProperty(APP.missingProp, missing.join(','));
      continue;
    }
    try {
      rows = fetchReporter_(c, countries, year, key);
      Utilities.sleep(1200); // stay under the API rate limit
      rows4 = fetchReporterHs4_(c, chains, year, key);
    } catch (e) {
      setParam_('P_STATUS', `UN Comtrade fetch failed at ${c.name}: ${e.message}`);
      props.deleteProperty(APP.fetchProp);
      notify_('Comtrade fetch failed: ' + e.message);
      return;
    }
    if (rows.length) writeRaw_(rows, false);
    else missing.push(c.iso);
    if (rows4.length) writeHs4_(rows4, false);
    cursor++;
    props.setProperty(APP.fetchProp, String(cursor));
    props.setProperty(APP.missingProp, missing.join(','));
    setParam_('P_STATUS', `Fetching from UN Comtrade… ${cursor}/${countries.length} countries`);
    Utilities.sleep(1200); // stay under the API rate limit
  }

  if (cursor < countries.length) {
    ScriptApp.newTrigger(APP.fetchHandler).timeBased().after(60 * 1000).create();
    notify_(`Fetched ${cursor}/${countries.length} countries. Continuing automatically in about a minute…`);
    return;
  }

  props.deleteProperty(APP.fetchProp);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  setParam_('P_STATUS', `UN Comtrade (fetched ${stamp}). ` +
    (missing.length ? `No ${year - 1}–${year} data for: ${missing.join(', ')}` : 'All countries reported.'));
  // The download used most of this run's time: World Bank data and scoring continue in a fresh run.
  startJob_('afterFetch', { interactive: false, defer: true });
  notify_('UN Comtrade download finished. World Bank data and scoring continue by themselves in about a minute.');
}

/** One reporter, both years, both flows, partners = world + all countries of the region, HS 2-digit. */
function fetchReporter_(reporter, countries, year, key) {
  const byCode = {};
  countries.forEach(c => { if (c.ct) byCode[c.ct] = c.iso; });
  const partners = ['0'].concat(countries.filter(c => c.iso !== reporter.iso && c.ct).map(c => c.ct)).join(',');
  const query = {
    reporterCode: reporter.ct,
    period: `${year},${year - 1}`,
    partnerCode: partners,
    partner2Code: 0,
    flowCode: 'M,X',
    cmdCode: 'AG2',
    customsCode: 'C00',
    motCode: 0,
    maxRecords: 250000,
    includeDesc: 'false',
  };
  const data = comtradeGet_(query, key);
  const seen = {};
  data.forEach(d => {
    const flow = d.flowCode;
    const hs = Number(d.cmdCode);
    const value = Number(d.primaryValue);
    if ((flow !== 'X' && flow !== 'M') || !(hs >= 1 && hs <= 97) || !(value > 0)) return;
    if (d.motCode !== undefined && Number(d.motCode) !== 0) return;
    if (d.partner2Code !== undefined && Number(d.partner2Code) !== 0) return;
    if (d.customsCode !== undefined && d.customsCode !== 'C00') return;
    const partner = Number(d.partnerCode) === 0 ? 'WLD' : byCode[Number(d.partnerCode)];
    if (!partner) return;
    const yr = Number(d.period);
    seen[[yr, partner, flow, hs].join('|')] = [yr, reporter.iso, partner, flow, hs, Math.round(value)];
  });
  return Object.keys(seen).map(k => seen[k]);
}

function deleteFetchTriggers_() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === APP.fetchHandler)
    .forEach(t => ScriptApp.deleteTrigger(t));
}


// ------------------------------------------------------------------
// Compute
// ------------------------------------------------------------------

/** Menu 3: scores everything in steps (trade gaps, value addition, governance charts). */
function computeScorecard() {
  requireBuilt_();
  if (rawCount_() === 0) {
    notify_('Raw_Trade is empty — load data first (menu 2a, 2b or 2c).', true);
    return;
  }
  startJob_('compute');
}

/**
 * Scores every trade opportunity. part: 'score' (Scorecard and Explain_Score), 'charts' (Dashboard and Charts tabs)
 * or nothing for both. The scoring itself is plain JavaScript and fast, so each part recomputes it.
 * Returns the number of opportunities.
 */
function computeTrade_(part) {
  const raw = sheet_(APP.sheets.raw);
  const rawRows = raw.getRange(L.rawFirst, 1, raw.getLastRow() - L.rawFirst + 1, 6).getValues();
  const countries = readCountries_();
  const products = readProducts_();
  const params = {
    year: Number(getParam_('P_YEAR')),
    minGap: Number(getParam_('P_MIN_GAP')) || 0,
    maxRows: Number(getParam_('P_MAX_ROWS')) || 20000,
    tiers: region_().tiers.map(x => x[0]),
    scores: accessScores_(),
    agreements: readAgreements_(),
    landlock: Number(getParam_('P_LANDLOCK')),
  };

  const result = scoreOpportunities_(countries, products, rawRows, params);
  if (part !== 'charts') {
    writeScorecard_(result.rows);
    selectTopForExplain_(result.rows);
  }
  if (part !== 'score') {
    writeDashboard_(result.summary);
    writeCharts_(result.summary, result.rows);
  }
  return result.rows.length;
}

/**
 * Pure computation (no Sheets calls) — builds the composite index.
 * rawRows: [year, reporter, partner, flow, hs, value]
 * Returns { rows: Scorecard rows A..T, summary: dashboard data }.
 */
function scoreOpportunities_(countries, products, rawRows, p) {
  const year = p.year;
  const world = {};   // `${year}|${flow}|${iso}|${hs}` → value
  const biX = {};     // `${exporter}|${importer}|${hs}` → exporter-reported exports
  const biM = {};     // `${exporter}|${importer}|${hs}` → importer-reported imports
  const add = (obj, k, v) => { obj[k] = (obj[k] || 0) + v; };

  rawRows.forEach(r => {
    const yr = Number(r[0]), rep = String(r[1]).trim(), par = String(r[2]).trim();
    const flow = String(r[3]).trim().toUpperCase(), hs = Number(r[4]), v = Number(r[5]);
    if (!rep || !(v > 0) || !hs) return;
    if (par === 'WLD') add(world, `${yr}|${flow}|${rep}|${hs}`, v);
    else if (yr === year && flow === 'X') add(biX, `${rep}|${par}|${hs}`, v);
    else if (yr === year && flow === 'M') add(biM, `${par}|${rep}|${hs}`, v);
  });
  const W = (yr, flow, iso, hs) => world[`${yr}|${flow}|${iso}|${hs}`] || 0;
  const bilateral = (a, b, hs) => Math.max(biX[`${a}|${b}|${hs}`] || 0, biM[`${a}|${b}|${hs}`] || 0);

  // Totals for RCA (the region as the reference economy).
  const expTot = {}, regX = {};
  let regTot = 0;
  countries.forEach(c => {
    expTot[c.iso] = 0;
    products.forEach(pr => {
      const v = W(year, 'X', c.iso, pr.hs);
      expTot[c.iso] += v;
      regX[pr.hs] = (regX[pr.hs] || 0) + v;
      regTot += v;
    });
  });
  const links = accessLinks_(countries, p.agreements, p.tiers);

  // 1. Candidate opportunities.
  const included = products.filter(pr => pr.include);
  let cands = [];
  countries.forEach(a => included.forEach(pr => {
    const supply = W(year, 'X', a.iso, pr.hs);
    if (supply <= 0) return;
    countries.forEach(b => {
      if (b.iso === a.iso) return;
      const demand = W(year, 'M', b.iso, pr.hs);
      if (demand <= 0) return;
      const current = bilateral(a.iso, b.iso, pr.hs);
      const gap = Math.min(demand, supply) - current;
      if (gap > 0 && gap >= p.minGap) cands.push({ a, b, pr, demand, supply, current, gap });
    });
  }));
  cands.sort((x, y) => y.gap - x.gap);
  if (cands.length > p.maxRows) cands = cands.slice(0, p.maxRows);

  // 2. Raw criterion values.
  cands.forEach(c => {
    c.dist = distanceKm_(c.a, c.b);
    const acc = accessTier_(c.a, c.b, links, p.tiers, p.scores);
    c.accLabel = acc.label; c.accScore = acc.score; c.accTier = acc.tier;
    const prev = W(year - 1, 'M', c.b.iso, c.pr.hs);
    c.growth = prev > 0 ? clamp_((c.demand - prev) / prev, -0.5, 1) : null;
    const share = expTot[c.a.iso] ? c.supply / expTot[c.a.iso] : 0;
    const regShare = regTot ? (regX[c.pr.hs] || 0) / regTot : 0;
    c.rca = regShare ? share / regShare : 0;
  });

  // 3. Normalise to 0–1.
  const logScale = key => scaler_(cands.map(c => Math.log10(1 + c[key])));
  const nDemand = logScale('demand'), nSupply = logScale('supply'), nGap = logScale('gap');
  const distMin = Math.min.apply(null, cands.map(c => c.dist).concat([Infinity]));
  const distMax = Math.max.apply(null, cands.map(c => c.dist).concat([-Infinity]));

  const r3 = v => Math.round(v * 1000) / 1000;
  const rows = cands.map(c => {
    let prox = distMax > distMin ? 1 - (c.dist - distMin) / (distMax - distMin) : 1;
    if (c.a.landlocked || c.b.landlocked) prox *= p.landlock;
    return [
      c.a.iso, c.a.name, c.b.iso, c.b.name, c.pr.hs, c.pr.name, c.pr.sector,
      Math.round(c.demand), Math.round(c.supply), Math.round(c.current), Math.round(c.gap),
      Math.round(c.dist), c.accLabel,
      r3(nDemand(Math.log10(1 + c.demand))),
      r3(nSupply(Math.log10(1 + c.supply))),
      r3(nGap(Math.log10(1 + c.gap))),
      r3(c.accScore),
      r3(prox),
      r3(c.growth === null ? 0.5 : (c.growth + 0.5) / 1.5),
      r3(c.rca / (1 + c.rca)),
      c.growth === null ? '' : r3(c.growth),
      Math.round(c.rca * 100) / 100,
    ];
  });

  return { rows, summary: summarise_(countries, products, W, biX, biM, cands, year, p.tiers) };
}

function summarise_(countries, products, W, biX, biM, cands, year, tiers) {
  const productName = {};
  products.forEach(pr => { productName[pr.hs] = pr.name; });

  // Exports inside the region: exporter-reported, else importer-reported mirror.
  const intraExp = {}, intraImp = {};
  const pairs = {};
  Object.keys(biX).forEach(k => { pairs[k] = Math.max(pairs[k] || 0, biX[k]); });
  Object.keys(biM).forEach(k => { pairs[k] = Math.max(pairs[k] || 0, biM[k]); });
  Object.keys(pairs).forEach(k => {
    const [a, b] = k.split('|');
    intraExp[a] = (intraExp[a] || 0) + pairs[k];
    intraImp[b] = (intraImp[b] || 0) + pairs[k];
  });

  const oppCount = {};
  const sectorGap = {};
  cands.forEach(c => {
    oppCount[c.a.iso] = (oppCount[c.a.iso] || 0) + 1;
    const s = sectorGap[c.pr.sector] || (sectorGap[c.pr.sector] = { gap: 0, n: 0 });
    s.gap += c.gap; s.n++;
  });

  const table = countries.map(c => {
    let exp = 0, imp = 0, topX = null, topM = null, topXv = 0, topMv = 0;
    products.forEach(pr => {
      const x = W(year, 'X', c.iso, pr.hs), m = W(year, 'M', c.iso, pr.hs);
      exp += x; imp += m;
      if (x > topXv) { topXv = x; topX = pr.hs; }
      if (m > topMv) { topMv = m; topM = pr.hs; }
    });
    const ie = intraExp[c.iso] || 0;
    return {
      iso: c.iso, name: c.name, region: c.region, exp, imp, bal: exp - imp,
      intraExp: ie, intraShare: exp ? ie / exp : 0, intraImp: intraImp[c.iso] || 0,
      topX: topX ? productName[topX] : '—', topM: topM ? productName[topM] : '—',
      opps: oppCount[c.iso] || 0,
    };
  }).sort((x, y) => y.exp - x.exp);

  const totExp = table.reduce((s, r) => s + r.exp, 0);
  const totImp = table.reduce((s, r) => s + r.imp, 0);
  const totIntra = table.reduce((s, r) => s + r.intraExp, 0);
  const sectors = Object.keys(sectorGap).map(k => [k, sectorGap[k].gap, sectorGap[k].n])
    .sort((x, y) => y[1] - x[1]);

  const sectorExp = {};
  countries.forEach(c => products.forEach(pr => {
    const v = W(year, 'X', c.iso, pr.hs);
    if (v) sectorExp[pr.sector] = (sectorExp[pr.sector] || 0) + v;
  }));
  const reg = {};
  table.forEach(r => {
    const g = reg[r.region] || (reg[r.region] = { exp: 0, intra: 0 });
    g.exp += r.exp; g.intra += r.intraExp;
  });
  const acc = tiers.map(() => 0);
  cands.forEach(c => { acc[c.accTier]++; });

  return {
    sectorExports: Object.keys(sectorExp).map(k => [k, sectorExp[k]]).sort((x, y) => y[1] - x[1]),
    regions: Object.keys(reg).map(k => [k, reg[k].exp ? reg[k].intra / reg[k].exp : 0]).sort((x, y) => y[1] - x[1]),
    access: tiers.map((t, i) => [t, acc[i]]),
    kpis: {
      totExp, totImp, totIntra, intraShare: totExp ? totIntra / totExp : 0,
      opps: cands.length, totGap: cands.reduce((s, c) => s + c.gap, 0),
    },
    table, sectors,
  };
}

/**
 * Best agreement tier for every pair of countries.
 * agreements: [{ name, tier, sideA, sideB }]; sides are ISO3 codes or group names separated by ;.
 * Returns { 'AAA|BBB': { tier: index, names: [...] } } for linked pairs only.
 */
function accessLinks_(countries, agreements, tiers) {
  const norm = x => String(x).trim().toUpperCase();
  const tierIndex = {};
  tiers.forEach((t, i) => { tierIndex[norm(t)] = i; });
  const expand = text => {
    const out = [];
    String(text || '').split(/[;,]/).map(norm).filter(String).forEach(tok => {
      countries.forEach(c => {
        if ((norm(c.iso) === tok || c.groups.map(norm).indexOf(tok) >= 0) && out.indexOf(c.iso) < 0) out.push(c.iso);
      });
    });
    return out;
  };
  const links = {};
  const link = (x, y, t, name) => {
    if (x === y) return;
    const k = x + '|' + y, cur = links[k];
    if (!cur || t < cur.tier) links[k] = { tier: t, names: [name] };
    else if (t === cur.tier && cur.names.indexOf(name) < 0) cur.names.push(name);
  };
  agreements.forEach(ag => {
    const t = tierIndex[norm(ag.tier)];
    if (t === undefined || t === tiers.length - 1) return;
    const A = expand(ag.sideA);
    const B = String(ag.sideB || '').trim() ? expand(ag.sideB) : null;
    if (!B) A.forEach(x => A.forEach(y => link(x, y, t, ag.name)));
    else A.forEach(x => B.forEach(y => { link(x, y, t, ag.name); link(y, x, t, ag.name); }));
  });
  return links;
}

function accessTier_(a, b, links, tiers, scores) {
  const l = links[a.iso + '|' + b.iso];
  if (!l) return { label: tiers[tiers.length - 1], score: scores[tiers.length - 1], tier: tiers.length - 1 };
  const named = l.names.length === 1 && l.names[0] === tiers[l.tier];
  return { label: named ? tiers[l.tier] : tiers[l.tier] + ': ' + l.names.join('/'), score: scores[l.tier], tier: l.tier };
}

function distanceKm_(a, b) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function scaler_(values) {
  let lo = Infinity, hi = -Infinity;
  values.forEach(v => { if (v < lo) lo = v; if (v > hi) hi = v; });
  return v => (hi > lo ? (v - lo) / (hi - lo) : 1);
}

function clamp_(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function sectorOf_(hs) {
  const s = SECTORS.find(r => hs >= r[0] && hs <= r[1]);
  return s ? s[2] : 'Other';
}


// ------------------------------------------------------------------
// Write results
// ------------------------------------------------------------------

function writeScorecard_(rows) {
  const sh = sheet_(APP.sheets.score);
  clearSheetBody_(sh, L.scoreFirst);
  if (!rows.length) return;
  const F = L.scoreFirst;
  ensureRows_(sh, F + rows.length);
  sh.getRange(F, 1, rows.length, 20).setValues(rows.map(r => r.slice(0, 20)));
  sh.getRange(F, 22, rows.length, 2).setValues(rows.map(r => r.slice(20, 22)));
  const weighted = ['N', 'O', 'P', 'Q', 'R', 'S', 'T'].map((col, i) => `${col}${F}:${col}*${weightCell_(i)}`).join('+');
  sh.getRange(F, 21).setFormula(
    `=ARRAYFORMULA(IF(A${F}:A="",,ROUND((${weighted})/MAX(SUM(${weightRange_()}),0.0001)*100,1)))`);
}

function writeDashboard_(s) {
  const sh = sheet_(APP.sheets.dashboard);
  const T = top_('dashboard');
  sh.getCharts().forEach(c => sh.removeChart(c));
  const body = sh.getRange(T + 2, 1, Math.max(sh.getMaxRows() - T - 1, 1), sh.getMaxColumns());
  body.breakApart();
  body.clear();

  // KPI (Key Performance Indicator) tiles.
  const R = region_();
  const kpiLabels = [`${R.adj} exports to the world`, `${R.adj} imports from the world`,
    `${cap_(R.intra)} exports`, `${cap_(R.intra)} share of exports`, 'Opportunities in Scorecard',
    'Sum of pair gaps (overlapping)'];
  const k = s.kpis;
  const kpiValues = [k.totExp, k.totImp, k.totIntra, k.intraShare, k.opps, k.totGap];
  const money = '[>=1000000000]$#,##0.0,,,"B";[>=1000000]$#,##0.0,,"M";$#,##0';
  [1, 3, 5, 7, 9, 11].forEach((col, i) => {
    sh.getRange(T + 2, col, 1, 2).merge().setValue(kpiLabels[i]).setFontSize(9)
      .setFontColor('#555555').setHorizontalAlignment('center');
    sh.getRange(T + 3, col, 1, 2).merge().setValue(kpiValues[i]).setFontSize(16)
      .setFontWeight('bold').setHorizontalAlignment('center').setBackground(APP.color.band)
      .setNumberFormat(i === 3 ? '0.0%' : i === 4 ? '#,##0' : money);
  });

  // Country table.
  const head = ['ISO3', 'Country', cap_(R.subLabel), 'Exports to world', 'Imports from world', 'Balance',
    `Exports to ${R.name}`, `${R.name} share of exports`, `Imports from ${R.name} (partner-reported)`,
    'Top export', 'Top import', 'Opportunities as supplier', 'Best score'];
  const H = T + 6, B = T + 7;
  sh.getRange(T + 5, 1).setValue('Country overview (sorted by exports, values in USD)').setFontWeight('bold')
    .setFontColor(APP.color.title);
  header_(sh.getRange(H, 1, 1, head.length), head);
  sh.getRange(H, 1, 1, head.length).setWrap(true);
  sh.setRowHeight(H, 48);
  const rows = s.table.map((r, i) => [r.iso, r.name, r.region, r.exp, r.imp, r.bal, r.intraExp,
    r.intraShare, r.intraImp, r.topX, r.topM, r.opps,
    `=IFERROR(MAXIFS(${sc_('U')},${sc_('A')},A${B + i}),"")`]);
  ensureRows_(sh, B + rows.length + 5);
  sh.getRange(B, 1, rows.length, head.length).setValues(rows);
  sh.getRange(B, 4, rows.length, 4).setNumberFormat('#,##0');
  sh.getRange(B, 8, rows.length, 1).setNumberFormat('0.0%');
  sh.getRange(B, 9, rows.length, 1).setNumberFormat('#,##0');
  sh.getRange(B, 13, rows.length, 1).setNumberFormat('0.0');
  bandRows_(sh, B, rows.length, head.length);

  // Sector table (sorted by gap, largest first) and a sorted copy of the shares for the second chart.
  const sc = 15; // column O
  const Y = chartYear_();
  sh.getRange(T + 5, sc).setValue('Untapped gap by sector').setFontWeight('bold').setFontColor(APP.color.title);
  header_(sh.getRange(H, sc, 1, 3), ['Sector', 'Untapped gap', 'Opportunities']);
  if (s.sectors.length) {
    sh.getRange(B, sc, s.sectors.length, 3).setValues(s.sectors);
    sh.getRange(B, sc + 1, s.sectors.length, 1).setNumberFormat(FMT.usd);
    sh.getRange(B, sc + 2, s.sectors.length, 1).setNumberFormat(FMT.count);
    sh.getRange(H - 1, sc + 4).setValue('How to read it: longer bar = more untapped trade in that sector (pairs overlap, so totals show scale).')
      .setFontStyle('italic').setFontColor('#555555').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
    sh.insertChart(chart_(sh, { kind: 'bar', ranges: [sh.getRange(H, sc, s.sectors.length + 1, 2)],
      title: `Untapped ${R.intra} trade gap by sector, USD, ${Y}`, colors: [PALETTE.amber],
      max: maxOf_(s.sectors, [1]), labelChars: longest_(s.sectors, 0), width: 640, height: barHeight_(s.sectors.length),
      row: H, col: sc + 4 }));
  }
  const shares = s.table.filter(r => r.exp > 0).map(r => [r.name, r.intraShare]).sort((x, y) => y[1] - x[1]);
  const SH = H + s.sectors.length + 4;
  if (shares.length) {
    sh.getRange(SH - 1, sc).setValue(`Chart data: share of exports going to ${R.name} (sorted)`).setFontWeight('bold')
      .setFontColor(APP.color.title);
    header_(sh.getRange(SH, sc, 1, 2), ['Country', `Share to ${R.name}`]);
    ensureRows_(sh, SH + shares.length + 5);
    sh.getRange(SH + 1, sc, shares.length, 2).setValues(shares);
    sh.getRange(SH + 1, sc + 1, shares.length, 1).setNumberFormat(FMT.pct);
    const CH = H + Math.ceil(barHeight_(s.sectors.length) / 21) + 3;
    sh.getRange(CH - 1, sc + 4).setValue(`How to read it: longer bar = a larger part of that country's exports stays in ${R.name}.`)
      .setFontStyle('italic').setFontColor('#555555').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
    sh.insertChart(chart_(sh, { kind: 'bar', ranges: [sh.getRange(SH, sc, shares.length + 1, 2)],
      title: `Share of exports going to other countries in ${R.name}, %, ${Y}`, colors: [PALETTE.teal],
      max: maxOf_(shares, [1]), percent: true, labelChars: longest_(shares, 0), width: 640, height: barHeight_(shares.length),
      row: CH, col: sc + 4 }));
  }
  sh.setColumnWidth(2, 170); sh.setColumnWidth(10, 170); sh.setColumnWidth(11, 170);
  sh.setColumnWidth(sc, 190); sh.setColumnWidth(sc + 1, 150);
}

/** Composite scores (0–100) of Scorecard rows with the weights now on Settings, as the sheet formula does. */
function compositeScores_(rows) {
  const w = SpreadsheetApp.getActive().getRangeByName('WEIGHTS').getValues().map(r => Number(r[0]) || 0);
  const sum = Math.max(w.reduce((a, b) => a + b, 0), 0.0001);
  return rows.map(r => Math.round(w.reduce((acc, wi, i) => acc + wi * r[13 + i], 0) / sum * 100 * 10) / 10);
}

function writeCharts_(s, scoreRows) {
  const sh = sheet_(APP.sheets.charts);
  sh.getCharts().forEach(c => sh.removeChart(c));
  const G0 = chartsGridTop_();
  const area = sh.getRange(G0 - 1, 1, Math.max(sh.getMaxRows() - G0 + 2, 1), sh.getMaxColumns());
  area.breakApart();
  area.clear();
  ensureRows_(sh, G0 + 120);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  sh.getRange(G0 - 1, 2).setValue(`Drawn by step 3 on ${stamp}. The tables from column N onwards are the data behind each chart.`)
    .setFontStyle('italic').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const R = region_();
  const Y = chartYear_();

  // Data tables (column N onwards).
  const DC = 14;
  let r = G0;
  const table = (title, head, rows, formats) => {
    sh.getRange(r, DC).setValue(title).setFontWeight('bold').setFontColor(APP.color.title);
    header_(sh.getRange(r + 1, DC, 1, head.length), head);
    if (rows.length) sh.getRange(r + 2, DC, rows.length, head.length).setValues(rows);
    (formats || []).forEach((f, i) => { if (f) sh.getRange(r + 2, DC + i, Math.max(rows.length, 1), 1).setNumberFormat(f); });
    const range = sh.getRange(r + 1, DC, rows.length + 1, head.length);
    r += rows.length + 4;
    return range;
  };
  const d1 = s.sectorExports;
  const t1 = table('Chart 1 data: exports by sector', ['Sector', 'Exports to world'], d1, [null, FMT.usd]);
  const d2 = s.table.slice(0, 12).map(x => [x.name, x.intraExp, Math.max(x.exp - x.intraExp, 0)]);
  const t2 = table('Chart 2 data: top 12 exporters', ['Country', `To ${R.name}`, 'Rest of world'], d2, [null, FMT.usd, FMT.usd]);
  const d3 = s.regions;
  const t3 = table(`Chart 3 data: share staying in ${R.name}`, [cap_(R.subLabel), `Share to ${R.name}`], d3, [null, FMT.pct]);
  // Live: top 12 opportunities (ISO3 codes keep the labels short) and score bands; both follow the weights.
  const liveTop = [];
  for (let i = 0; i < 12; i++) liveTop.push(['', '']);
  liveTop[0][0] = `=ARRAYFORMULA(IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({${sc_('A')}&" → "&${sc_('C')}&", HS "&TEXT(${sc_('E')},"00"),${sc_('U')}},` +
    `${sc_('A')}<>""),2,FALSE),12,2),""))`;
  const t4 = table('Chart 4 data (live): top 12 opportunities', ['Opportunity', 'Score'], liveTop, [null, FMT.score]);
  const d5 = s.access;
  const t5 = table('Chart 5 data: opportunities by market access', ['Market access', 'Opportunities'], d5, [null, FMT.count]);
  const bands = [];
  for (let i = 0; i < 10; i++) {
    const lo = i * 10, hi = lo + 10;
    bands.push([`${lo}–${hi}`, `=COUNTIFS(${sc_('U')},">=${lo}",${sc_('U')},"${i === 9 ? '<=' : '<'}${hi}")`]);
  }
  const t6 = table('Chart 6 data (live): score bands', ['Score band', 'Opportunities'], bands, [null, FMT.count]);
  const scores = compositeScores_(scoreRows || []);
  const bandCounts = new Array(10).fill(0);
  scores.forEach(v => { bandCounts[Math.min(Math.floor(v / 10), 9)]++; });
  const topLabelChars = (scoreRows || []).reduce((m, x) => Math.max(m, 9 + String(x[5]).length), 20);

  // Chart grid: two per row, a "how to read it" line above each chart (the heading is inside the chart).
  const specs = [
    [`How to read it: each slice is a sector's share of all ${R.adj} exports.`,
      { kind: 'pie', ranges: [t1], colors: PALETTE.categorical, title: `${R.adj} exports to the world by sector, share of USD value, ${Y}` }],
    [`How to read it: teal = sold to other countries in ${R.name}, grey = sold outside. Short teal bars = little ${R.intra} trade.`,
      { kind: 'bar', ranges: [t2], series: 2, colors: [PALETTE.teal, PALETTE.slate], max: maxOf_(d2, [1, 2]),
        labelChars: longest_(d2, 0), title: `Top 12 exporters: to ${R.name} vs rest of world, USD, ${Y}` }],
    [`How to read it: higher bar = that ${R.subLabel}'s exports go more to other countries in ${R.name}.`,
      { kind: 'column', ranges: [t3], colors: [PALETTE.teal], max: maxOf_(d3, [1]), percent: true,
        title: `Share of exports staying in ${R.name}, by ${R.subLabel}, %, ${Y}` }],
    ['How to read it: longest bar = best-rated opportunity with the current weights (exporter → importer as ISO3 codes, HS = 2-digit product code; names on Top_Gaps).',
      { kind: 'bar', ranges: [t4], colors: [PALETTE.blue], axisMax: 120, labelChars: topLabelChars,
        title: `Top 12 opportunities by composite score, 0–100, ${Y}` }],
    ['How to read it: how many opportunities fall in each market-access tier (best tier first).',
      { kind: 'pie', ranges: [t5], colors: [PALETTE.blue, PALETTE.teal, PALETTE.amber, PALETTE.slate, '#9ECAE9'],
        title: `Opportunities by market-access tier, number, ${Y}` }],
    ['How to read it: number of opportunities per score band. Few reach the top bands; look at those first.',
      { kind: 'column', ranges: [t6], colors: [PALETTE.blue], max: Math.max.apply(null, bandCounts),
        title: `Opportunities by composite score band, number, ${Y}` }],
  ];
  specs.forEach(([caption, spec], i) => {
    const row = G0 + Math.floor(i / 2) * 24;
    const col = i % 2 === 0 ? 2 : 8;
    sh.getRange(row, col).setValue(caption).setFontStyle('italic').setFontColor('#555555').setFontSize(9)
      .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
    spec.width = 620; spec.height = 440; spec.row = row + 1; spec.col = col;
    sh.insertChart(chart_(sh, spec));
  });
}

// ------------------------------------------------------------------
// Chart standards — every chart is drawn by chart_() so all of them follow the same rules:
//  1. Title = metric, unit and exact calendar year; subtitle = data source (SAMPLE while sample data is loaded)
//     and "Chart by <Settings → Chart credit>".
//  2. Data labels on every bar and column (outside end, dark text), formatted by the source cells.
//  3. Legend hidden for one series; at the top with short labels for several.
//  4. Value axis from zero with headroom, minimal gridlines.
//  5. Bars sorted largest first (except natural orders); muted colourblind-friendly palette, amber for the key takeaway.
// ------------------------------------------------------------------

const CHART_TITLE_STYLE = { fontSize: 14, bold: true, color: '#1c3d6e' };
const CHART_SUBTITLE_STYLE = { fontSize: 10, color: '#5f6b7a' };
const PALETTE = {
  blue: '#4C78A8', teal: '#2A9D8F', slate: '#8A97A6', amber: '#E09F3E',
  categorical: ['#4C78A8', '#2A9D8F', '#E09F3E', '#8A97A6', '#9ECAE9', '#7A5C9E', '#C9D1DA', '#5B8E7D', '#D8B26E', '#3E4C5E'],
};
// Number formats for chart data cells: data labels take the format of their source cells.
const FMT = {
  usd: '[>=1000000000]$#,##0.0,,,"B";[>=1000000]$#,##0.0,,"M";$#,##0',
  pct: '0%', count: '#,##0', score: '0.0', rank: '0',
};

/**
 * Builds a chart that follows the chart standards. spec:
 *   kind 'bar' | 'column' | 'pie' | 'scatter'; ranges; series (number of data series);
 *   title (metric, unit, year); src (short source for the subtitle); colors;
 *   max (largest value shown: the axis gets 25% headroom); min (smallest value, when below zero); axisMax (fixed axis end);
 *   hAxis/vAxis (scatter); width; height; row; col. (labelChars is accepted but not used: no fixed plot area.)
 */
function chart_(sh, spec, existing) {
  const type = { bar: Charts.ChartType.BAR, column: Charts.ChartType.COLUMN, pie: Charts.ChartType.PIE,
    scatter: Charts.ChartType.SCATTER }[spec.kind];
  // existing: a chart to update in place (modify) instead of building a new one.
  let b = (existing ? existing.modify().clearRanges() : sh.newChart()).setChartType(type).setNumHeaders(1);
  spec.ranges.forEach(r => { b = b.addRange(r); });
  const n = spec.series || 1, W = spec.width || 620, H = spec.height || 420;
  const dark = '#1F2933', text = { color: '#3E4C5E', fontSize: 10 };
  const legend = n > 1;
  const opts = {
    title: spec.title, titleTextStyle: CHART_TITLE_STYLE,
    subtitle: chartSubtitle_(spec.src), subtitleTextStyle: CHART_SUBTITLE_STYLE,
    fontName: 'Arial', backgroundColor: '#ffffff', colors: spec.colors, width: W, height: H,
    legend: legend ? { position: 'top', alignment: 'center', textStyle: { color: '#3E4C5E', fontSize: 11 } } : { position: 'none' },
  };
  if (spec.kind === 'bar' || spec.kind === 'column') {
    const max = Math.max(Number(spec.max) || 0, 0);
    // Gridlines drawn in white (invisible): a gridline count of 0 left charts blank in real sheets.
    const value = { viewWindow: { min: 0 }, format: 'short', gridlines: { color: '#FFFFFF', count: 3 }, minorGridlines: { count: 0 },
      baselineColor: '#9AA5B1', textStyle: { color: '#5F6B7A', fontSize: 9 } };
    // Values below zero (for example a budget deficit) get room on the left; the zero line stays visible.
    if (Number(spec.min) < 0) value.viewWindow.min = -niceMax_(-Number(spec.min) * 1.25);
    if (spec.axisMax) value.viewWindow.max = spec.axisMax;
    else if (max > 0 && isFinite(max)) value.viewWindow.max = niceMax_(max * 1.25);
    if (spec.percent) value.format = 'percent';
    opts[spec.kind === 'bar' ? 'hAxis' : 'vAxis'] = value;
    opts[spec.kind === 'bar' ? 'vAxis' : 'hAxis'] = { textStyle: text };
    const series = {};
    for (let i = 0; i < n; i++) {
      series[i] = { dataLabel: 'value', dataLabelPlacement: 'outsideEnd', dataLabelTextStyle: { fontSize: 9, color: dark } };
    }
    opts.series = series;
    opts.bar = { groupWidth: n > 1 ? '80%' : '65%' };
    // No fixed chartArea: Sheets sizes the plot itself (a fixed one left charts blank in real sheets). Category
    // names are kept under 32 characters so they fit without being cut.
  } else if (spec.kind === 'pie') {
    opts.pieHole = 0.4;
    opts.legend = { position: 'labeled', labeledValueText: 'percentage', textStyle: text };
    opts.pieSliceText = 'none';
    opts.sliceVisibilityThreshold = 0.03;
  } else {
    const axis = extra => Object.assign({ gridlines: { color: '#EEF1F4', count: 4 }, minorGridlines: { count: 0 },
      baselineColor: '#9AA5B1', textStyle: { color: '#5f6b7a', fontSize: 9 } }, extra || {});
    opts.hAxis = axis(spec.hAxis);
    opts.vAxis = axis(spec.vAxis);
    opts.pointSize = 6;
  }
  Object.keys(opts).forEach(k => { if (opts[k] !== undefined) b = b.setOption(k, opts[k]); });
  return b.setPosition(spec.row, spec.col, 0, 0).build();
}

/** A round axis maximum at or above v. */
function niceMax_(v) {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * p >= v);
  return m * p;
}

/** Chart height that grows with the number of bars. */
function barHeight_(n, series) { return Math.max(260, 110 + n * Math.max(24, (series || 1) * 17)); }

/** Largest number in some columns of a list of rows. */
function maxOf_(rows, cols) {
  let m = 0;
  rows.forEach(r => cols.forEach(c => { const v = Number(r[c]); if (v > m) m = v; }));
  return m;
}

/** Longest text in one column of a list of rows (for the bar-chart label margin). */
function longest_(rows, col) { return rows.reduce((m, r) => Math.max(m, String(r[col]).length), 0); }

/** Shortens a long label (e.g. a value-chain name) to about max characters without cutting a word. */
function shortLabel_(text, max) {
  const s = String(text).trim();
  max = max || 32;
  if (s.length <= max) return s;
  const parts = s.split(' → ');
  if (parts.length > 1) {
    const first = s => s.split(/,| & | and /)[0].trim();
    const end = first(parts[parts.length - 1]);
    if ((parts[0] + ' → ' + end).length <= max) return parts[0] + ' → ' + end;
    if ((first(parts[0]) + ' → ' + end).length <= max) return first(parts[0]) + ' → ' + end;
  }
  const words = s.split(' ');
  let out = '';
  words.forEach(w => { if ((out + ' ' + w).trim().length <= max) out = (out + ' ' + w).trim(); });
  return out || s.slice(0, max);
}

/**
 * One-line subtitle: "Source: <short source> | Chart by <Settings → Chart credit>", at most 70 characters so it
 * never clips. A credit that would not fit is shortened at a word boundary (Health_Check flags it).
 */
function chartSubtitle_(src) {
  return withCredit_(`Source: ${src || chartSource_()}`);
}

/** Adds " | Chart by <credit>" to a subtitle base, shortening the credit so the whole line stays within 70 characters. */
function withCredit_(base) {
  let credit = String(getParam_('P_CREDIT') || '').trim();
  const room = SUBTITLE_MAX - base.length - ' | Chart by '.length;
  if (credit && credit.length > room) credit = room > 3 ? shortLabel_(credit, room) : '';
  return base + (credit ? ` | Chart by ${credit}` : '');
}
const SUBTITLE_MAX = 70;

/** Short trade-data source for subtitles. */
function chartSource_() {
  const src = String(getParam_('P_SOURCE') || '');
  return { SAMPLE: 'SAMPLE data', COMTRADE: 'UN Comtrade', OWN: 'own data' }[src] || 'no data yet';
}

/** Short source for the value-addition charts. */
function chartVaSource_() {
  return chartSource_() + ' (estimate)';
}

/** The analysis year, for chart titles. */
function chartYear_() { return Number(getParam_('P_YEAR')); }

/**
 * Simple trigger: when a picker changes, redraw that tab's live charts so their titles name the choice and
 * their axes fit the new values; when the chart credit on Settings changes, update every chart subtitle.
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    const sh = e.range.getSheet(), name = sh.getName(), r = e.range.getRow(), c = e.range.getColumn();
    if (name === APP.sheets.vaCharts && r === vlcLayout_().country + 1 && c === 2) insertVlcLiveCharts_(sh);
    else if (name === APP.sheets.top && c === 2 && r >= top_('top') && r <= top_('top') + 3) drawTopGapsChart_();
    else if (name === APP.sheets.country && c === 2 && r === top_('country')) drawCountryViewCharts_();
    else if (name === APP.sheets.explain && c === 2 && r >= top_('explain') && r <= top_('explain') + 2) drawExplainChart_();
    else if (name === APP.sheets.needs && c === 2 && r === top_('needs')) drawNeedsChart_();
    else if (name === APP.sheets.settings && c === 2 &&
      ((r >= L.settingsWeight && r < L.settingsWeight + CRITERIA.length) || (r >= L.settingsVa && r < L.settingsVa + VA_CRITERIA.length))) {
      drawSettingsCharts_();
    }
    else if (name === APP.sheets.governance && c === 2 && r >= top_('governance') && r <= top_('governance') + 2) drawGovernance_();
    else if (name === APP.sheets.govCompare && c === 2 && r >= top_('govCompare') && r < top_('govCompare') + GOV_PICKS) drawGovCompare_();
    else if (name === APP.sheets.quality && c === 2 && r >= top_('quality') && r <= top_('quality') + 2) drawQuality_();
    else if (name === APP.sheets.economy && c === 2 && r >= top_('economy') && r <= top_('economy') + 2) drawEconomy_();
    else if (name === APP.sheets.ai && c === 2 && r >= top_('ai') && r <= top_('ai') + 2) drawAi_();
    else if (name === APP.sheets.settings) {
      const credit = e.source.getRangeByName('P_CREDIT');
      if (credit && credit.getRow() === r && credit.getColumn() === c) {
        // A simple trigger may run only 30 seconds: update what fits in about 12, then point to the menu for the rest.
        const left = refreshChartCredits_(10 * 1000);
        if (left) e.source.toast(`Some charts still show the old credit. Run ${region_().menu} → Apply chart credit to all charts.`, region_().menu, 15);
      }
    }
  } catch (err) {
    // Not fatal: the charts are redrawn by the next Compute.
  }
}

/**
 * Puts the current Settings → Chart credit at the end of every chart subtitle. budgetMs (optional) stops early,
 * for the 30-second simple trigger; returns how many charts still need the new credit.
 */
function refreshChartCredits_(budgetMs) {
  const started = Date.now();
  let left = 0;
  SpreadsheetApp.getActive().getSheets().forEach(sh => {
    if (budgetMs && Date.now() - started > budgetMs) { left += sh.getCharts().length ? 1 : 0; return; } // time is up: just note it
    sh.getCharts().forEach(ch => {
      if (budgetMs && Date.now() - started > budgetMs) { left++; return; }
      const sub = String(ch.getOptions().get('subtitle') || '');
      if (!/^Source: /.test(sub)) return;
      const next = withCredit_(sub.replace(/ \| Chart by .*$/, ''));
      if (next !== sub) sh.updateChart(ch.modify().setOption('subtitle', next).build());
    });
  });
  return left;
}

/** Menu: applies Settings → Chart credit to every chart (no time limit problem: menu runs may take 6 minutes). */
function applyChartCredit() {
  requireBuilt_();
  refreshChartCredits_();
  notify_('Chart credit applied to every chart.');
}

// ------------------------------------------------------------------
// Readers & helpers
// ------------------------------------------------------------------

function readCountries_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.countries);
  const values = sh && sh.getLastRow() >= L.ctryFirst
    ? sh.getRange(L.ctryFirst, 1, sh.getLastRow() - L.ctryFirst + 1, COUNTRY_COLS).getValues()
    : region_().countries;
  return values.filter(r => String(r[0]).trim().length === 3).map(countryFromRow_);
}

/** Country names for the pickers, A–Z. */
function countryNames_() {
  return region_().countries.map(c => c[3]).sort((a, b) => a.localeCompare(b));
}

function countryFromRow_(r) {
  const list = v => String(v || '').split(/[;,]/).map(s => s.trim()).filter(String);
  return {
    iso: String(r[0]).trim(), m49: Number(r[1]) || 0, ct: Number(r[2]) || 0, name: String(r[3]), region: String(r[4]),
    capital: String(r[5]), lat: Number(r[6]), lon: Number(r[7]), landlocked: r[8] === true, groups: list(r[9]),
  };
}

/** Agreements from the Agreements tab (or the region's defaults before it exists). */
function readAgreements_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.agreements);
  const values = sh && sh.getLastRow() >= L.agrFirst
    ? sh.getRange(L.agrFirst, 1, sh.getLastRow() - L.agrFirst + 1, 6).getValues()
    : region_().agreements;
  return values.filter(r => String(r[0]).trim())
    .map(r => ({ name: String(r[0]).trim(), tier: String(r[2]), sideA: String(r[3]), sideB: String(r[4]) }));
}

function readProducts_() {
  const sh = sheet_(APP.sheets.products);
  return sh.getRange(L.prodFirst, 1, Math.max(sh.getLastRow() - L.prodFirst + 1, 1), 4).getValues()
    .filter(r => Number(r[0]) > 0)
    .map(r => ({ hs: Number(r[0]), name: String(r[1]), sector: String(r[2]), include: r[3] === true }));
}

function rawCount_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.raw);
  return sh ? Math.max(sh.getLastRow() - L.rawFirst + 1, 0) : 0;
}

function writeRaw_(rows, replace) {
  const sh = sheet_(APP.sheets.raw);
  if (replace) clearSheetBody_(sh, L.rawFirst);
  if (!rows.length) return;
  const start = Math.max(sh.getLastRow() + 1, L.rawFirst);
  ensureRows_(sh, start + rows.length - 1);
  sh.getRange(start, 1, rows.length, 6).setValues(rows);
}

function getParam_(name) {
  const r = SpreadsheetApp.getActive().getRangeByName(name);
  const def = params_().find(p => p[0] === name);
  if (!r) return def ? def[2] : '';
  const v = r.getValue();
  return v === '' && def && name !== 'P_API_KEY' ? def[2] : v;
}

function setParam_(name, value) {
  const r = SpreadsheetApp.getActive().getRangeByName(name);
  if (r) r.setValue(value);
}

function sheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error(`Tab "${name}" is missing — run "Update workbook" or "Quick start".`);
  return sh;
}

function requireBuilt_() {
  if (!SpreadsheetApp.getActive().getSheetByName(APP.sheets.settings)) buildWorkbook_();
}

function resetSheet_(ss, name) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  for (let i = 0; i < 5; i++) {
    try {
      const g = sh.getRowGroup(2, 1);
      if (!g) break;
      g.remove();
    } catch (e) {
      break;
    }
  }
  sh.getCharts().forEach(c => sh.removeChart(c));
  const all = sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns());
  all.breakApart();
  sh.clear();
  all.clearDataValidations();
  all.clearNote();
  sh.clearConditionalFormatRules();
  sh.setFrozenRows(0);
  sh.setFrozenColumns(0);
  sh.setHiddenGridlines(false);
  sh.setRowHeights(1, Math.min(sh.getMaxRows(), 300), 21);
  return sh;
}

function clearSheetBody_(sh, firstRow) {
  if (sh.getMaxRows() >= firstRow) {
    sh.getRange(firstRow, 1, sh.getMaxRows() - firstRow + 1, sh.getMaxColumns()).clearContent();
  }
}

function ensureRows_(sh, n) {
  const max = sh.getMaxRows();
  if (n > max) sh.insertRowsAfter(max, n - max);
}

/** Adds columns when a tab needs more than it has (a new tab has 26). */
function ensureCols_(sh, n) {
  const max = sh.getMaxColumns();
  if (n > max) sh.insertColumnsAfter(max, n - max);
}

function header_(range, values) {
  range.setValues([values]).setFontWeight('bold')
    .setBackground(APP.color.header).setFontColor(APP.color.headerText).setVerticalAlignment('middle');
}

function dropdown_(range, values) {
  range.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(values.map(String), true).setAllowInvalid(false).build());
}

function notify_(msg, asAlert) {
  try {
    if (asAlert) SpreadsheetApp.getUi().alert(msg);
    else SpreadsheetApp.getActive().toast(msg, region_().menu, 8);
  } catch (e) {
    console.log(msg); // running from a trigger: no UI available
  }
}

function alert_(msg) { notify_(msg, true); }

function confirm_(msg) {
  const ui = SpreadsheetApp.getUi();
  return ui.alert(region_().menu, msg, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

// ------------------------------------------------------------------
// Value addition — tabs
// ------------------------------------------------------------------

/** Open-ended VA_Scorecard column reference, e.g. va_('A') → VA_Scorecard!$A$8:$A */
function va_(col) { return `VA_Scorecard!$${col}$${L.vaFirst}:$${col}`; }
function en_(col) { return `Enablers!$${col}$${L.enFirst}:$${col}`; }
function vaWeightCell_(i) { return `Settings!$B$${L.settingsVa + i}`; }
function vaWeightRange_() { return `Settings!$B$${L.settingsVa}:$B$${L.settingsVa + VA_CRITERIA.length - 1}`; }

function colLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function buildValueChains_(ss) {
  const sh = resetSheet_(ss, APP.sheets.chains);
  writeBanner_(sh, 'chains');
  const head = ['Chain', 'Sector', 'Raw HS4 codes', 'Semi-processed HS4 codes', 'Processed HS4 codes',
    'Value multiplier (assumption)', 'Needs', 'What processing requires'];
  header_(sh.getRange(L.chainsHead, 1, 1, head.length), head);
  sh.getRange(L.chainsHead, 1, 1, head.length).setNotes([[
    'Raw material → processed product', 'Sector used in charts',
    'HS4 = 4-digit Harmonized System codes of the raw material, comma-separated',
    'Partly processed stage (e.g. copper cathodes, wood pulp)', 'Final processed products (e.g. copper wire, paper)',
    'How many times more the processed product is worth than the raw material. ASSUMPTION — replace with study values.',
    'Keywords: ' + Object.keys(NEED_LABELS).join(', '), '']]);
  const chains = region_().chains;
  sh.getRange(L.chainsFirst, 3, chains.length, 3).setNumberFormat('@');
  sh.getRange(L.chainsFirst, 1, chains.length, head.length).setValues(chains);
  sh.getRange(L.chainsFirst, 6, chains.length, 1).setBackground(APP.color.input).setNumberFormat('0.0');
  sh.setFrozenRows(L.chainsHead);
  [260, 150, 140, 200, 260, 120, 230, 700].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildEnablers_(ss, keep) {
  const INDICATORS = region_().indicators;
  const head = ['ISO3', 'Country'].concat(INDICATORS.map(i => i[1])).concat(['Data years']);
  const sh = keep ? dataSheet_(ss, APP.sheets.enablers, 'ISO3', L.enHead, head) : resetSheet_(ss, APP.sheets.enablers);
  writeBanner_(sh, 'enablers');
  header_(sh.getRange(L.enHead, 1, 1, head.length), head);
  sh.getRange(L.enHead, 1, 1, head.length).setWrap(true);
  sh.setRowHeight(L.enHead, 48);
  sh.getRange(L.enHead, 1, 1, head.length).setNotes([['ISO3 country code', '']
    .concat(INDICATORS.map(i => `${i[2]}. World Bank code ${i[0]}. ${i[5] < 0 ? 'LOWER is better. ' : ''}${i[4]}`))
    .concat(['Years of the latest available values'])]);
  sh.getRange(L.enFirst, 3, sh.getMaxRows() - L.enFirst + 1, INDICATORS.length).setNumberFormat('0.0');
  sh.setFrozenRows(L.enHead);
  sh.setColumnWidth(2, 190);
}

function buildRawHs4_(ss, keep) {
  const sh = keep ? dataSheet_(ss, APP.sheets.rawHs4, 'Year', L.hs4Head) : resetSheet_(ss, APP.sheets.rawHs4);
  writeBanner_(sh, 'rawHs4');
  header_(sh.getRange(L.hs4Head, 1, 1, 6), ['Year', 'Reporter ISO3', 'Partner ISO3 (WLD = world)',
    'Flow (X/M)', 'HS4', 'Value (USD)']);
  sh.getRange(L.hs4First, 5, sh.getMaxRows() - L.hs4First + 1, 1).setNumberFormat('0000');
  sh.getRange(L.hs4First, 6, sh.getMaxRows() - L.hs4First + 1, 1).setNumberFormat('#,##0');
  sh.setFrozenRows(L.hs4Head);
  sh.setColumnWidth(3, 190);
}

function buildVaScorecard_(ss) {
  const sh = resetSheet_(ss, APP.sheets.vaScore);
  writeBanner_(sh, 'vaScore');
  const head = ['ISO3', 'Country', 'Value chain', 'Sector', 'Raw exports (USD)', 'Semi-processed exports (USD)',
    'Processed exports (USD)', 'Processed imports (USD)', 'Processing share', 'Value multiplier (assumption)',
    'Value lost (estimate, USD)', 'Round-trip imports (USD)']
    .concat(VA_CRITERIA.map(c => c[0] + ' (0–1)'))
    .concat(['Value-addition score (0–100)', 'Needs flagged for this chain', 'What processing requires', 'Chain (short name)']);
  header_(sh.getRange(L.vaHead, 1, 1, head.length), head);
  sh.getRange(L.vaHead, 1, 1, head.length).setWrap(true);
  sh.setRowHeight(L.vaHead, 60);
  const notes = ['', '', 'Raw material → processed product (Value_Chains tab)', '',
    "Country's exports of the raw material to the world", 'Exports of partly processed products',
    'Exports of final processed products', 'Imports of the final processed products',
    '(semi-processed + processed exports) ÷ all exports in this chain. Higher = more value added at home.',
    'Assumption from the Value_Chains tab', 'raw exports × (multiplier − 1) + semi-processed exports × (multiplier − 1) ÷ 2',
    'Processed imports bought while exporting the raw material: min(raw exports, processed imports)']
    .concat(VA_CRITERIA.map(c => t_(c[2]) + ' Scaled 0–1.'))
    .concat(['Weighted average of the 5 sub-scores × 100. Live formula: follows the value-addition weights on Settings.',
      `Enablers this chain needs where the country is worse than the ${region_().adj} median`, '',
      'Short name of the value chain, used as the label in charts']);
  sh.getRange(L.vaHead, 1, 1, notes.length).setNotes([notes]);
  sh.setFrozenRows(L.vaHead);
  const n = sh.getMaxRows() - L.vaFirst + 1;
  sh.getRange(L.vaFirst, 5, n, 4).setNumberFormat('#,##0');
  sh.getRange(L.vaFirst, 9, n, 1).setNumberFormat('0.0%');
  sh.getRange(L.vaFirst, 10, n, 1).setNumberFormat('0.0');
  sh.getRange(L.vaFirst, 11, n, 2).setNumberFormat('#,##0');
  sh.getRange(L.vaFirst, 13, n, 5).setNumberFormat('0.000');
  sh.getRange(L.vaFirst, 18, n, 1).setNumberFormat('0.0').setFontWeight('bold');
  sh.setColumnWidth(2, 170); sh.setColumnWidth(3, 260); sh.setColumnWidth(19, 320); sh.setColumnWidth(20, 500);
}

function buildValueAddition_(ss) {
  const sh = resetSheet_(ss, APP.sheets.vaSummary);
  writeBanner_(sh, 'vaSummary');
  const T = top_('vaSummary');
  sh.getRange(T, 1).setFormula('="Trade data: "&P_STATUS&"   |   Enabler data: "&P_WB_STATUS&"   |   Year: "&P_YEAR')
    .setFontStyle('italic').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.getRange(T + 2, 1).setValue('Run menu step 3 (Compute) to fill this page.');
  sh.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied(`=ISNUMBER(SEARCH("SAMPLE",$A$${T}))`)
    .setBackground(APP.color.warn).setFontColor('#a50e0e')
    .setRanges([sh.getRange(T, 1, 1, 12)]).build()]);
}

function buildCountryNeeds_(ss) {
  const sh = resetSheet_(ss, APP.sheets.needs);
  writeBanner_(sh, 'needs');
  const T = top_('needs');
  const names = countryNames_();
  const iso = `$B$${T + 1}`;
  const heading = (row, text) => sh.getRange(row, 1).setValue(text).setFontWeight('bold').setFontSize(12)
    .setFontColor(APP.color.title).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);

  const RG = region_();
  const INDICATORS = RG.indicators;
  const M = RG.menu, nch = RG.chains.length;
  sh.getRange(T, 1, 1, 2).setValues([['Country', RG.defaults.needs]]);
  sh.getRange(T, 2).setBackground(APP.color.input).setFontWeight('bold');
  dropdown_(sh.getRange(T, 2), names);
  sh.getRange(T + 1, 1, 1, 2).setValues([['ISO3 code',
    `=IFERROR(INDEX(${ctryIso_()},MATCH($B$${T},${ctryName_()},0)),"")`]]);
  sh.getRange(T, 1, 2, 1).setFontWeight('bold');
  sh.getRange(T, 4).setFormula('="Enabler data: "&P_WB_STATUS').setFontStyle('italic');
  steps_(sh, T + 1, 4, ['Step 1: choose a country (yellow). Step 2: the green NOW SHOWING line confirms it. Step 3: read sections 1–4 below.']);
  sh.getRange(T, 2).setNote('Pick a country. Everything on this tab updates automatically — the green NOW SHOWING line confirms it.');

  // 1. Enablers vs the regional median.
  const E = T + 3;
  heading(E, `1. Enablers — how ready is this country to add value? (compared with the ${RG.adj} median)`);
  header_(sh.getRange(E + 1, 1, 1, 6), ['Enabler', 'This country', `${RG.adj} median`, 'Status', 'Why it matters', 'Indicator (full name)']);
  INDICATORS.forEach((ind, i) => {
    const r = E + 2 + i;
    const col = colLetter_(3 + i);
    sh.getRange(r, 1, 1, 6).setValues([[
      ind[1],
      `=IFERROR(INDEX(${en_(col)},MATCH(${iso},${en_('A')},0)),"")`,
      `=IFERROR(MEDIAN(${en_(col)}),"")`,
      ind[5] < 0
        ? `=IF(ISNUMBER(B${r}),IF(B${r}>C${r},"GAP: worse than ${RG.adj} median (lower is better)","OK"),"No data")`
        : `=IF(ISNUMBER(B${r}),IF(B${r}<C${r},"GAP: below ${RG.adj} median","OK"),"No data")`,
      ind[4],
      ind[2],
    ]]);
  });
  sh.getRange(E + 2, 2, INDICATORS.length, 2).setNumberFormat('0.0');
  const statusRange = sh.getRange(E + 2, 4, INDICATORS.length, 1);
  nowShowing_(sh.getRange(T + 2, 1), `=IF(${iso}="","Choose a country in the yellow cell.","NOW SHOWING: "&$B$${T}&" ("&${iso}&")` +
    ` — enabler indicators available: "&COUNT(B${E + 2}:B${E + 1 + INDICATORS.length})&" of ${INDICATORS.length}  ·  value chains: "&COUNTIF(${va_('A')},${iso})&` +
    `IF(COUNTA(${va_('A')})=0,"  (no value-addition data yet: run ${M} → Refresh data)","")&". Everything below is for this country.")`);

  // 2. Value-addition opportunities.
  const O = E + 2 + INDICATORS.length + 1;
  heading(O, '2. Value-addition opportunities (largest value lost first)');
  header_(sh.getRange(O + 1, 1, 1, 6), ['Value chain', 'Raw exports (USD)', 'Processing share', 'Value lost (estimate, USD)',
    'Score (0–100)', 'Needs flagged for this chain']);
  sh.getRange(O + 2, 1).setFormula(
    `=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER({${va_('C')},${va_('E')},${va_('I')},${va_('K')},${va_('R')},${va_('S')}},` +
    `${va_('A')}=${iso}),4,FALSE),10,6),IF(COUNTA(${va_('A')})=0,"No value-addition data yet: the 4-digit data (Raw_HS4) is empty. Run ${M} → Refresh data.",` +
    `"This country exports little raw material in the ${nch} value chains, so there are no opportunities to list."))`);
  sh.getRange(O + 2, 2, 10, 1).setNumberFormat('#,##0');
  sh.getRange(O + 2, 3, 10, 1).setNumberFormat('0.0%');
  sh.getRange(O + 2, 4, 10, 1).setNumberFormat('#,##0');
  sh.getRange(O + 2, 5, 10, 1).setNumberFormat('0.0');

  // 3. What each processing step requires.
  const R = O + 13;
  heading(R, '3. What processing requires for these chains');
  header_(sh.getRange(R + 1, 1, 1, 3), ['Value chain', 'What processing requires', 'Needs (keywords)']);
  const chainRange = `Value_Chains!$A$${L.chainsFirst}:$H`;
  for (let i = 0; i < 10; i++) {
    const r = R + 2 + i, src = `A${O + 2 + i}`;
    sh.getRange(r, 1, 1, 3).setValues([[
      `=IF(ISNUMBER(D${O + 2 + i}),${src},"")`,
      `=IF(A${r}="","",IFERROR(VLOOKUP(A${r},${chainRange},8,FALSE),""))`,
      `=IF(A${r}="","",IFERROR(VLOOKUP(A${r},${chainRange},7,FALSE),""))`,
    ]]);
  }
  sh.getRange(R + 2, 2, 10, 1).setWrap(true);

  // 4. Summary in words.
  const S = R + 13;
  heading(S, '4. In one paragraph');
  const firstStatus = `D${E + 2}:D${E + 1 + INDICATORS.length}`, firstLabel = `A${E + 2}:A${E + 1 + INDICATORS.length}`;
  sh.getRange(S + 1, 1).setFormula(`=IF(${iso}="","",$B$${T}&" — biggest enabler gaps: "&IFERROR(TEXTJOIN(", ",TRUE,FILTER(${firstLabel},LEFT(${firstStatus},3)="GAP")),"none flagged")&".")`);
  sh.getRange(S + 2, 1).setFormula(`=IF(ISNUMBER(D${O + 2}),"Largest value lost: "&A${O + 2}&" — about "&TEXT(D${O + 2},"$#,##0")&" a year (estimate). Processing share today: "&TEXT(C${O + 2},"0%")&".","")`);
  sh.getRange(S + 3, 1).setValue('Always check as well: quality standards and certification, which no indicator measures.');
  sh.getRange(S + 1, 1, 3, 1).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);

  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('GAP').setBackground(APP.color.warn).setFontColor('#a50e0e')
      .setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('OK').setBackground(APP.color.band).setFontColor('#1f4e3d')
      .setRanges([statusRange]).build(),
  ]);
  [290, 150, 130, 200, 420, 380].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

// ------------------------------------------------------------------
// Value addition — data
// ------------------------------------------------------------------

function parseCodes_(v) {
  return String(v === null || v === undefined ? '' : v).split(/[^0-9]+/).filter(String).map(Number);
}

function chainFromRow_(r) {
  return {
    name: String(r[0]), sector: String(r[1]), raw: parseCodes_(r[2]), semi: parseCodes_(r[3]), fin: parseCodes_(r[4]),
    mult: Number(r[5]) || 1, needs: String(r[6] || '').split(/[,;]/).map(s => s.trim().toLowerCase()).filter(String),
    requires: String(r[7] || ''),
  };
}

function readChains_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.chains);
  const values = sh && sh.getLastRow() >= L.chainsFirst
    ? sh.getRange(L.chainsFirst, 1, sh.getLastRow() - L.chainsFirst + 1, 8).getValues()
    : region_().chains;
  return values.filter(r => String(r[0]).trim()).map(chainFromRow_);
}

/** { ISO3: [indicator values or null] } */
function readEnablers_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.enablers);
  const out = {};
  if (!sh || sh.getLastRow() < L.enFirst) return out;
  const nInd = region_().indicators.length;
  sh.getRange(L.enFirst, 1, sh.getLastRow() - L.enFirst + 1, 2 + nInd).getValues().forEach(r => {
    const iso = String(r[0]).trim();
    if (iso.length === 3) out[iso] = r.slice(2).map(v => (v === '' || v === null ? null : Number(v)));
  });
  return out;
}

function hs4Count_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.rawHs4);
  return sh ? Math.max(sh.getLastRow() - L.hs4First + 1, 0) : 0;
}

function writeHs4_(rows, replace) {
  const sh = sheet_(APP.sheets.rawHs4);
  if (replace) clearSheetBody_(sh, L.hs4First);
  if (!rows.length) return;
  const start = Math.max(sh.getLastRow() + 1, L.hs4First);
  ensureRows_(sh, start + rows.length - 1);
  sh.getRange(start, 1, rows.length, 6).setValues(rows);
}

function writeEnablers_(byIso, years, status) {
  const sh = sheet_(APP.sheets.enablers);
  const nInd = region_().indicators.length;
  clearSheetBody_(sh, L.enFirst);
  const rows = readCountries_().map(c => [c.iso, c.name]
    .concat((byIso[c.iso] || []).concat(new Array(nInd).fill(null)).slice(0, nInd).map(v => (v === null || v === undefined ? '' : v)))
    .concat([years[c.iso] || '']));
  ensureRows_(sh, L.enFirst + rows.length);
  sh.getRange(L.enFirst, 1, rows.length, rows[0].length).setValues(rows);
  setParam_('P_WB_STATUS', status);
}

/** Synthetic HS4 flows with a realistic shape (NOT real statistics). */
function generateSampleHs4_(countries, chains, year) {
  const rng = mulberry32_(20261001);
  const SM = region_().sample;
  const rows = [];
  const push = (iso, flow, codes, value) => {
    if (!codes.length || value < 1000) return;
    const w = codes.map(() => 0.2 + rng());
    const sum = w.reduce((a, b) => a + b, 0);
    codes.forEach((code, i) => {
      const v = Math.round(value * w[i] / sum);
      if (v >= 1000) rows.push([year, iso, 'WLD', flow, code, v]);
    });
  };
  countries.forEach(c => {
    const size = SM.size[c.iso] || 1;
    chains.forEach((k, i) => {
      const producer = (SM.producers[i] || []).indexOf(c.iso) >= 0;
      const processor = (SM.processors[i] || []).indexOf(c.iso) >= 0;
      let raw = 0, semi = 0, fin = 0;
      if (producer) {
        raw = size * 2e8 * (0.4 + rng());
        semi = raw * (processor ? 0.2 + 0.5 * rng() : 0.05 * rng());
        fin = raw * (processor ? 0.05 + 0.25 * rng() : 0.02 * rng());
      } else if (rng() < 0.15) {
        raw = size * 5e6 * rng();
      }
      if (processor && !producer) fin = size * 3e7 * (0.3 + rng());
      push(c.iso, 'X', k.raw, raw);
      push(c.iso, 'X', k.semi, semi);
      push(c.iso, 'X', k.fin, fin);
      push(c.iso, 'M', k.fin, size * 4e7 * (0.2 + rng()));
      if (rng() < 0.3) push(c.iso, 'M', k.semi, size * 1e7 * rng());
    });
  });
  return rows;
}

/** Synthetic enabler indicators (NOT real statistics). Larger sample economies lean towards "better". */
function generateSampleEnablers_(countries) {
  const rng = mulberry32_(20261002);
  const R = region_();
  const byIso = {}, years = {};
  countries.forEach(c => {
    const tilt = Math.min(Math.log10(1 + (R.sample.size[c.iso] || 1)) / 2, 1);
    byIso[c.iso] = R.indicators.map(ind => {
      const lo = ind[6][0], hi = ind[6][1];
      const lean = ind[5] < 0 ? 1 - tilt : tilt;
      return Math.round((lo + (hi - lo) * (0.6 * rng() + 0.4 * lean)) * 10) / 10;
    });
    years[c.iso] = 'sample';
  });
  return { byIso, years };
}

function loadSampleValueAddition_() {
  const countries = readCountries_();
  writeHs4_(generateSampleHs4_(countries, readChains_(), Number(getParam_('P_YEAR'))), true);
  const e = generateSampleEnablers_(countries);
  writeEnablers_(e.byIso, e.years, 'SAMPLE — synthetic enabler values, NOT real World Bank data');
  loadSampleGov_();
  loadSampleQs_();
  loadSampleEco_();
  loadSampleAi_();
}

/** Menu: real enabler indicators from the World Bank (free, no key). */
function fetchWorldBankData() {
  requireBuilt_();
  startJob_('worldbank');
}

/**
 * World Bank download that copes with the World Bank's firewall. For each code it first asks for all countries in
 * one request; when that is refused (an error page instead of data), it asks one country at a time with all the
 * refused codes in one request. When the first three countries are refused too, it stops (refused = true).
 * Returns { out: { ISO3: { code: [value, year] } }, refused, partial (countries not reached in time) }.
 */
function wbFetch_(codes, isos, source, budgetMs, years) {
  const started = Date.now();
  const want = {}, out = {}, hist = {};
  isos.forEach(i => { want[i] = true; out[i] = {}; });
  // years = [from, to]: every year in the range (for the history), else only the most recent value.
  const which = years ? `date=${years[0]}:${years[1]}&per_page=20000` : 'mrnev=1&per_page=1000';
  const getJson = url => {
    let res;
    try { res = UrlFetchApp.fetch(url, { muteHttpExceptions: true }); } catch (e) { return null; }
    if (res.getResponseCode() !== 200) return null;
    try {
      const j = JSON.parse(res.getContentText());
      return Array.isArray(j) ? (j[1] || []) : null;
    } catch (e) {
      return null; // an HTML error page from the firewall
    }
  };
  const take = rows => rows.forEach(d => {
    const iso = d.countryiso3code, code = d.indicator && d.indicator.id;
    if (!want[iso] || !code || d.value === null || d.value === undefined) return;
    const y = Number(d.date);
    if (years) ((hist[iso] = hist[iso] || {})[code] = hist[iso][code] || {})[y] = Number(d.value);
    if (out[iso][code] === undefined || y > out[iso][code][1]) out[iso][code] = [Number(d.value), y];
  });
  const base = 'https://api.worldbank.org/v2/country/';
  const failed = [];
  codes.forEach(code => {
    const rows = getJson(`${base}all/indicator/${code}?source=${source}&format=json&${which}`);
    if (rows === null) failed.push(code); else take(rows);
  });
  let refused = false, partial = 0;
  if (failed.length) {
    let errors = 0, done = 0;
    for (let i = 0; i < isos.length; i++) {
      if (Date.now() - started > (budgetMs || 150 * 1000)) { partial = isos.length - done; break; }
      const rows = getJson(`${base}${isos[i]}/indicator/${failed.join(';')}?source=${source}&format=json&${which}`);
      done++;
      if (rows === null) {
        errors++;
        if (errors >= 3 && errors === done) { refused = true; break; }
      } else {
        take(rows);
      }
      Utilities.sleep(100);
    }
  }
  return { out, hist, refused, partial };
}

/** Every economy in the World Bank list with its region (aggregates such as "World" are left out). Cached per run. */
let WB_COUNTRIES_ = null;
function wbCountries_() {
  if (WB_COUNTRIES_) return WB_COUNTRIES_;
  const res = UrlFetchApp.fetch('https://api.worldbank.org/v2/country?format=json&per_page=400', { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error(`HTTP ${res.getResponseCode()} for the World Bank country list`);
  let json;
  try { json = JSON.parse(res.getContentText()); } catch (e) { throw new Error('the World Bank refused the country list (firewall)'); }
  const list = (Array.isArray(json) && json[1] ? json[1] : []).filter(c => {
    const region = c.region && String(c.region.value || '').trim();
    return c.id && region && region !== 'Aggregates';
  }).map(c => ({ iso: c.id, name: String(c.name || c.id).trim(), region: String(c.region.value).trim() }));
  if (!list.length) throw new Error('the World Bank country list came back empty');
  WB_COUNTRIES_ = list;
  return list;
}

/** "2019" or "2019–2023" from a list of years. */
function yearSpan_(ys) {
  const y = ys.filter(Boolean);
  if (!y.length) return '';
  const lo = Math.min.apply(null, y), hi = Math.max.apply(null, y);
  return lo === hi ? String(lo) : `${lo}–${hi}`;
}

function fetchWorldBank_() {
  const countries = readCountries_();
  const INDICATORS = region_().indicators;
  const res = wbFetch_(INDICATORS.map(i => i[0]), countries.map(c => c.iso), 2);
  if (res.refused) throw new Error('the World Bank refused the download (its firewall). Try again later, or paste values into Enablers');
  const byIso = {}, years = {};
  countries.forEach(c => {
    const got = res.out[c.iso] || {};
    byIso[c.iso] = INDICATORS.map(ind => (got[ind[0]] ? Math.round(got[ind[0]][0] * 10) / 10 : null));
    years[c.iso] = yearSpan_(INDICATORS.map(ind => (got[ind[0]] ? got[ind[0]][1] : 0))) || 'no data';
  });
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  writeEnablers_(byIso, years, `World Bank WDI (fetched ${stamp}; latest available year per country)` +
    (res.partial ? `. ${res.partial} countries not reached in time: run 2d again` : ''));
}

function fetchGovernance_() {
  const world = wbCountries_();
  const res = wbFetch_(GOV_INDICATORS.map(g => g[0]), world.map(c => c.iso), 3);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (res.refused) {
    // Keep whatever is on Governance_Data; explain how to load the figures by hand.
    setParam_('P_GOV_STATUS', `World Bank refused the governance download on ${stamp} (its firewall). ` +
      'Paste the WGI dataset into Paste_Data and run 2g instead (see Data_Sources).');
    return;
  }
  const list = world.map(c => {
    const got = res.out[c.iso] || {};
    return { iso: c.iso, name: c.name, region: c.region,
      v: GOV_INDICATORS.map(g => (got[g[0]] ? Math.round(got[g[0]][0] * 10) / 10 : null)),
      years: yearSpan_(GOV_INDICATORS.map(g => (got[g[0]] ? got[g[0]][1] : 0))) };
  }).filter(c => c.v.some(x => x !== null));
  if (!list.length) {
    setParam_('P_GOV_STATUS', `No governance values came back on ${stamp}. Paste the WGI dataset into Paste_Data and run 2g instead.`);
    return;
  }
  writeGov_(list, `World Bank WGI (fetched ${stamp}; ${list.length} countries)` +
    (res.partial ? `. ${res.partial} countries not reached in time: run 2e again` : ''));
}

/** Shared UN Comtrade request with retries. Returns the data array. */
function comtradeGet_(query, key) {
  const url = 'https://comtradeapi.un.org/data/v1/get/C/A/HS?' +
    Object.keys(query).map(k => `${k}=${encodeURIComponent(query[k])}`).join('&');
  let res;
  for (let attempt = 1; attempt <= 4; attempt++) {
    res = UrlFetchApp.fetch(url, { headers: { 'Ocp-Apim-Subscription-Key': key }, muteHttpExceptions: true });
    const code = res.getResponseCode();
    if (code === 401 || code === 403) throw new Error('the API key was rejected (check it on Settings)');
    if (code === 200) break;
    if (attempt === 4) throw new Error(`HTTP ${code}: ${res.getContentText().slice(0, 200)}`);
    Utilities.sleep(5000 * attempt);
  }
  return (JSON.parse(res.getContentText()).data) || [];
}

/** One reporter, analysis year, trade with the world, HS4 codes of all value chains. */
function fetchReporterHs4_(reporter, chains, year, key) {
  const codes = {};
  chains.forEach(k => k.raw.concat(k.semi, k.fin).forEach(c => { codes[c] = true; }));
  const list = Object.keys(codes).map(c => ('000' + c).slice(-4));
  if (!list.length) return [];
  const data = comtradeGet_({
    reporterCode: reporter.ct, period: year, partnerCode: 0, partner2Code: 0, flowCode: 'M,X',
    cmdCode: list.join(','), customsCode: 'C00', motCode: 0, maxRecords: 250000, includeDesc: 'false',
  }, key);
  const seen = {};
  data.forEach(d => {
    const code = Number(d.cmdCode), value = Number(d.primaryValue);
    if ((d.flowCode !== 'X' && d.flowCode !== 'M') || !codes[code] || !(value > 0)) return;
    if (d.motCode !== undefined && Number(d.motCode) !== 0) return;
    if (d.partner2Code !== undefined && Number(d.partner2Code) !== 0) return;
    if (d.customsCode !== undefined && d.customsCode !== 'C00') return;
    if (Number(d.partnerCode) !== 0) return;
    seen[[d.flowCode, code].join('|')] = [Number(d.period), reporter.iso, 'WLD', d.flowCode, code, Math.round(value)];
  });
  return Object.keys(seen).map(k => seen[k]);
}

// ------------------------------------------------------------------
// Value addition — compute (pure, no Sheets calls)
// ------------------------------------------------------------------

/**
 * countries, chains: parsed objects. hs4Rows: [year, reporter, partner, flow, hs4, value].
 * enablers: { ISO3: [values] }. Returns { rows: VA_Scorecard rows, summary }.
 */
function valueAddition_(countries, chains, hs4Rows, enablers, year, indicators) {
  const INDICATORS = indicators || region_().indicators;
  const X = {}, M = {};
  hs4Rows.forEach(r => {
    if (Number(r[0]) !== year || String(r[2]).trim() !== 'WLD') return;
    const iso = String(r[1]).trim(), code = Number(r[4]), v = Number(r[5]);
    if (!(v > 0)) return;
    const t = String(r[3]).trim().toUpperCase() === 'X' ? X : M;
    const k = iso + '|' + code;
    t[k] = (t[k] || 0) + v;
  });
  const sum = (t, iso, codes) => codes.reduce((s, c) => s + (t[iso + '|' + c] || 0), 0);

  // Enablers: min-max per indicator (reversed when lower is better), regional median, gaps.
  const nInd = INDICATORS.length;
  const norm = [], median = [];
  for (let j = 0; j < nInd; j++) {
    const vals = countries.map(c => (enablers[c.iso] || [])[j]).filter(v => typeof v === 'number' && !isNaN(v));
    const sorted = vals.slice().sort((a, b) => a - b);
    median[j] = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] :
      (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : null;
    const scale = scaler_(vals);
    norm[j] = INDICATORS[j][5] < 0 ? (v => 1 - scale(v)) : scale;
  }
  const indValue = (iso, j) => { const v = (enablers[iso] || [])[j]; return typeof v === 'number' && !isNaN(v) ? v : null; };
  const isGap = (iso, j) => {
    const v = indValue(iso, j);
    if (v === null || median[j] === null) return false;
    return INDICATORS[j][5] < 0 ? v > median[j] : v < median[j];
  };
  const readiness = (iso, keys) => {
    const s = [];
    INDICATORS.forEach((ind, j) => {
      if (keys && keys.indexOf(ind[3]) < 0) return;
      const v = indValue(iso, j);
      if (v !== null) s.push(norm[j](v));
    });
    return s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0.5;
  };
  const hasEnablers = Object.keys(enablers).some(iso => (enablers[iso] || []).some(v => typeof v === 'number'));
  const needsText = (iso, keys) => {
    if (!hasEnablers) return 'Enabler data missing — load World Bank indicators';
    const out = [];
    keys.forEach(key => {
      if (key === 'standards') return;
      if (INDICATORS.some((ind, j) => ind[3] === key && isGap(iso, j)) && NEED_LABELS[key]) out.push(NEED_LABELS[key]);
    });
    if (keys.indexOf('standards') >= 0) out.push(NEED_LABELS.standards);
    return out.length ? out.join('; ') : 'No enabler gaps flagged';
  };

  // Region-wide demand for processed products of each chain.
  const afFinM = chains.map(k => countries.reduce((s, c) => s + sum(M, c.iso, k.fin), 0));

  const cands = [];
  countries.forEach(c => chains.forEach((k, i) => {
    const raw = sum(X, c.iso, k.raw), semi = sum(X, c.iso, k.semi), fin = sum(X, c.iso, k.fin);
    const finM = sum(M, c.iso, k.fin);
    if (raw + semi <= 0) return;
    const share = (semi + fin) / (raw + semi + fin);
    const lost = raw * (k.mult - 1) + semi * (k.mult - 1) / 2;
    cands.push({ c, k, i, raw, semi, fin, finM, share, lost: Math.max(lost, 0), round: raw > 0 ? Math.min(raw, finM) : 0 });
  }));
  cands.sort((a, b) => b.lost - a.lost);

  const lg = v => Math.log10(1 + v);
  const nStake = scaler_(cands.map(x => lg(x.lost)));
  const nBase = scaler_(cands.map(x => lg(x.raw + x.semi)));
  const nHome = scaler_(cands.map(x => lg(x.finM)));
  const nAf = scaler_(afFinM.map(lg));
  const r3 = v => Math.round(v * 1000) / 1000;

  const rows = cands.map(x => [
    x.c.iso, x.c.name, x.k.name, x.k.sector, Math.round(x.raw), Math.round(x.semi), Math.round(x.fin), Math.round(x.finM),
    r3(x.share), x.k.mult, Math.round(x.lost), Math.round(x.round),
    r3(nStake(lg(x.lost))), r3(nBase(lg(x.raw + x.semi))), r3(1 - x.share),
    r3(0.5 * nHome(lg(x.finM)) + 0.5 * nAf(lg(afFinM[x.i]))), r3(readiness(x.c.iso, x.k.needs)),
    needsText(x.c.iso, x.k.needs), x.k.requires, shortLabel_(x.k.name, 32),
  ]);

  // Country summary.
  const table = countries.map(c => {
    const mine = cands.filter(x => x.c.iso === c.iso);
    let raw = 0, processed = 0, lost = 0, round = 0, finM = 0;
    chains.forEach(k => {
      raw += sum(X, c.iso, k.raw); processed += sum(X, c.iso, k.semi) + sum(X, c.iso, k.fin); finM += sum(M, c.iso, k.fin);
    });
    mine.forEach(x => { lost += x.lost; round += x.round; });
    const gaps = INDICATORS.map((ind, j) => (isGap(c.iso, j) ? ind[1].replace(/ \(.*\)$/, '') : null)).filter(Boolean);
    return {
      iso: c.iso, name: c.name, region: c.region, finM, raw, processed, share: raw + processed ? processed / (raw + processed) : 0,
      lost, round, top: mine.length ? mine[0].k.name : '—', readiness: hasEnablers ? readiness(c.iso, null) : '',
      gaps: hasEnablers ? (gaps.length ? gaps.join(', ') : 'none flagged') : 'no enabler data', chains: mine.length,
    };
  }).sort((a, b) => b.lost - a.lost);

  const chainTable = chains.map((k, i) => {
    let raw = 0, processed = 0, lost = 0;
    countries.forEach(c => { raw += sum(X, c.iso, k.raw); processed += sum(X, c.iso, k.semi) + sum(X, c.iso, k.fin); });
    cands.filter(x => x.i === i).forEach(x => { lost += x.lost; });
    return [k.name, raw, processed, raw + processed ? processed / (raw + processed) : 0, lost];
  }).sort((a, b) => b[4] - a[4]);

  const tot = table.reduce((s, r) => ({ raw: s.raw + r.raw, processed: s.processed + r.processed, lost: s.lost + r.lost,
    round: s.round + r.round }), { raw: 0, processed: 0, lost: 0, round: 0 });
  return {
    rows,
    summary: {
      kpis: [tot.raw, tot.processed, tot.raw + tot.processed ? tot.processed / (tot.raw + tot.processed) : 0, tot.lost, tot.round, chains.length],
      table, chainTable,
      sectorLost: groupSum_(cands, x => x.k.sector, x => x.lost),
      regionLost: groupSum_(cands, x => x.c.region, x => x.lost),
    },
  };
}

// ------------------------------------------------------------------
// Value addition — write results
// ------------------------------------------------------------------

/** part: 'tables' (VA_Scorecard and Value_Addition), 'charts' (Value_Lost_Charts) or nothing for both. */
function computeValueAddition_(part) {
  const vaSheet = SpreadsheetApp.getActive().getSheetByName(APP.sheets.vaScore);
  if (!vaSheet) return;
  if (hs4Count_() === 0) {
    if (part === 'charts') return;
    clearSheetBody_(vaSheet, L.vaFirst);
    const sh = sheet_(APP.sheets.vaSummary);
    sh.getCharts().forEach(c => sh.removeChart(c));
    const T = top_('vaSummary');
    const body = sh.getRange(T + 2, 1, Math.max(sh.getMaxRows() - T - 1, 1), sh.getMaxColumns());
    body.breakApart();
    body.clear();
    const vc = SpreadsheetApp.getActive().getSheetByName(APP.sheets.vaCharts);
    if (vc) vc.getCharts().forEach(ch => vc.removeChart(ch));
    sh.getRange(T + 2, 1).setValue('No HS4 data in Raw_HS4 yet. Load data (menu 2a sample or 2b UN Comtrade) to see value addition.');
    return;
  }
  const sh4 = sheet_(APP.sheets.rawHs4);
  const rows4 = sh4.getRange(L.hs4First, 1, sh4.getLastRow() - L.hs4First + 1, 6).getValues();
  const res = valueAddition_(readCountries_(), readChains_(), rows4, readEnablers_(), Number(getParam_('P_YEAR')));
  if (part !== 'charts') {
    writeVaScorecard_(res.rows);
    writeValueAddition_(res.summary);
  }
  if (part !== 'tables') writeValueLostCharts_(res.summary);
}

function writeVaScorecard_(rows) {
  const sh = sheet_(APP.sheets.vaScore);
  clearSheetBody_(sh, L.vaFirst);
  if (!rows.length) return;
  const F = L.vaFirst;
  ensureRows_(sh, F + rows.length);
  sh.getRange(F, 1, rows.length, 17).setValues(rows.map(r => r.slice(0, 17)));
  sh.getRange(F, 19, rows.length, 3).setValues(rows.map(r => r.slice(17, 20)));
  const weighted = ['M', 'N', 'O', 'P', 'Q'].map((col, i) => `${col}${F}:${col}*${vaWeightCell_(i)}`).join('+');
  sh.getRange(F, 18).setFormula(
    `=ARRAYFORMULA(IF(A${F}:A="",,ROUND((${weighted})/MAX(SUM(${vaWeightRange_()}),0.0001)*100,1)))`);
}

function writeValueAddition_(s) {
  const sh = sheet_(APP.sheets.vaSummary);
  const T = top_('vaSummary');
  sh.getCharts().forEach(c => sh.removeChart(c));
  const body = sh.getRange(T + 2, 1, Math.max(sh.getMaxRows() - T - 1, 1), sh.getMaxColumns());
  body.breakApart();
  body.clear();

  const R = region_();
  const nch = s.kpis[5];
  const labels = [`Raw exports in the ${nch} chains`, `Processed exports in the ${nch} chains`, `${R.name} processing share`,
    'Value lost (estimate, per year)', 'Round-trip imports', 'Value chains tracked'];
  const money = '[>=1000000000]$#,##0.0,,,"B";[>=1000000]$#,##0.0,,"M";$#,##0';
  [1, 3, 5, 7, 9, 11].forEach((col, i) => {
    sh.getRange(T + 2, col, 1, 2).merge().setValue(labels[i]).setFontSize(9).setFontColor('#555555')
      .setHorizontalAlignment('center');
    sh.getRange(T + 3, col, 1, 2).merge().setValue(s.kpis[i]).setFontSize(16).setFontWeight('bold')
      .setHorizontalAlignment('center').setBackground(APP.color.band)
      .setNumberFormat(i === 2 ? '0.0%' : i === 5 ? '0' : money);
  });

  const head = ['ISO3', 'Country', 'Raw exports (USD)', 'Processed exports (USD)', 'Processing share',
    'Value lost (estimate, USD)', 'Round-trip imports (USD)', 'Chain with most value lost', 'Readiness (0–1)',
    `Enabler gaps (worse than ${R.adj} median)`, 'Chains with raw exports', 'Best value-addition score'];
  const H = T + 6, B = T + 7;
  sh.getRange(T + 5, 1).setValue('Countries (sorted by value lost)').setFontWeight('bold').setFontColor(APP.color.title);
  header_(sh.getRange(H, 1, 1, head.length), head);
  sh.getRange(H, 1, 1, head.length).setWrap(true);
  sh.setRowHeight(H, 48);
  const rows = s.table.map((r, i) => [r.iso, r.name, r.raw, r.processed, r.share, r.lost, r.round, r.top,
    r.readiness === '' ? '' : Math.round(r.readiness * 100) / 100, r.gaps, r.chains,
    `=IFERROR(MAXIFS(${va_('R')},${va_('A')},A${B + i}),"")`]);
  ensureRows_(sh, B + rows.length + 5);
  sh.getRange(B, 1, rows.length, head.length).setValues(rows);
  sh.getRange(B, 3, rows.length, 2).setNumberFormat('#,##0');
  sh.getRange(B, 5, rows.length, 1).setNumberFormat('0.0%');
  sh.getRange(B, 6, rows.length, 2).setNumberFormat('#,##0');
  sh.getRange(B, 9, rows.length, 1).setNumberFormat('0.00');
  sh.getRange(B, 12, rows.length, 1).setNumberFormat('0.0');
  bandRows_(sh, B, rows.length, head.length);

  const cc = 14; // column N
  sh.getRange(T + 5, cc).setValue(`Value chains, all of ${R.name} (sorted by value lost)`).setFontWeight('bold')
    .setFontColor(APP.color.title);
  header_(sh.getRange(H, cc, 1, 5), ['Value chain', 'Raw exports (USD)', 'Processed exports (USD)', 'Processing share',
    'Value lost (estimate, USD)']);
  sh.getRange(H, cc, 1, 5).setWrap(true);
  sh.getRange(B, cc, s.chainTable.length, 5).setValues(s.chainTable);
  sh.getRange(B, cc + 1, s.chainTable.length, 2).setNumberFormat('#,##0');
  sh.getRange(B, cc + 3, s.chainTable.length, 1).setNumberFormat('0.0%');
  sh.getRange(B, cc + 4, s.chainTable.length, 1).setNumberFormat('#,##0');

  // Chart data: sorted copies with short chain names (largest first), below the chain table.
  const Y = chartYear_();
  const byLost = s.table.filter(x => x.lost > 0).slice(0, 12).map(x => [x.name, x.lost]);
  const byShare = s.chainTable.filter(x => x[1] + x[2] > 0).map(x => [shortLabel_(x[0], 32), x[3]])
    .sort((p, q) => q[1] - p[1]).slice(0, 12);
  const chainLost = s.chainTable.filter(x => x[4] > 0).map(x => [shortLabel_(x[0], 32), x[4]]).slice(0, 12);
  let r = B + s.chainTable.length + 3;
  const helper = (title, head, rows, fmt) => {
    sh.getRange(r, cc).setValue(title).setFontWeight('bold').setFontColor(APP.color.title);
    header_(sh.getRange(r + 1, cc, 1, 2), head);
    ensureRows_(sh, r + rows.length + 5);
    if (rows.length) {
      sh.getRange(r + 2, cc, rows.length, 2).setValues(rows);
      sh.getRange(r + 2, cc + 1, rows.length, 1).setNumberFormat(fmt);
    }
    const range = sh.getRange(r + 1, cc, rows.length + 1, 2);
    r += rows.length + 4;
    return range;
  };
  const hLost = helper('Chart data: top 12 countries by value lost', ['Country', 'Value lost'], byLost, FMT.usd);
  const hShare = helper('Chart data: top 12 value chains by processing share', ['Value chain', 'Processing share'], byShare, FMT.pct);
  const hChain = helper('Chart data: top 12 value chains by value lost', ['Value chain', 'Value lost'], chainLost, FMT.usd);
  const specs = [
    ['How to read it: longer bar = more value lost by exporting raw materials (estimate).',
      { kind: 'bar', ranges: [hLost], colors: [PALETTE.amber], max: maxOf_(byLost, [1]), labelChars: longest_(byLost, 0),
        title: `Top 12 countries by estimated value lost, USD per year, ${Y}`, height: barHeight_(byLost.length) }],
    ['How to read it: longer bar = more of the chain is processed before export (more value added at home).',
      { kind: 'bar', ranges: [hShare], colors: [PALETTE.teal], max: maxOf_(byShare, [1]), percent: true,
        labelChars: longest_(byShare, 0), title: `Top 12 value chains by processing share, all of ${R.name}, %, ${Y}`,
        height: barHeight_(byShare.length) }],
    ['How to read it: longer bar = the chain where most value is lost across the region (estimate).',
      { kind: 'bar', ranges: [hChain], colors: [PALETTE.amber], max: maxOf_(chainLost, [1]), labelChars: longest_(chainLost, 0),
        title: `Estimated value lost by value chain, top 12, USD per year, ${Y}`, height: barHeight_(chainLost.length) }],
  ];
  let row = H;
  specs.forEach(([caption, spec]) => {
    sh.getRange(row, 20).setValue(caption).setFontStyle('italic').setFontColor('#555555').setFontSize(9)
      .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
    spec.src = chartVaSource_(); spec.width = 660; spec.row = row + 1; spec.col = 20;
    sh.insertChart(chart_(sh, spec));
    row += Math.ceil(spec.height / 21) + 3;
  });
  ensureRows_(sh, row + 5);
  sh.getRange(B, 3, rows.length, 2).setNumberFormat(FMT.usd);
  sh.getRange(B, 6, rows.length, 2).setNumberFormat(FMT.usd);
  sh.setColumnWidth(2, 170); sh.setColumnWidth(8, 260); sh.setColumnWidth(10, 280);
  sh.setColumnWidth(cc, 260);
}

/** [[key, sum]] sorted by sum, largest first. */
function groupSum_(items, keyFn, valFn) {
  const acc = {};
  items.forEach(x => { const k = keyFn(x); acc[k] = (acc[k] || 0) + valFn(x); });
  return Object.keys(acc).map(k => [k, acc[k]]).sort((a, b) => b[1] - a[1]);
}

// ------------------------------------------------------------------
// Value lost — diagrams and charts tab
// ------------------------------------------------------------------

/** Row positions on the Value_Lost_Charts tab. */
function vlcLayout_() {
  const T = top_('vaCharts');
  return { T, ladder: T + 6, ladderRows: 30, example: T + 40, country: T + 48, grid: T + 96 };
}

function buildValueLostCharts_(ss) {
  const sh = resetSheet_(ss, APP.sheets.vaCharts);
  writeBanner_(sh, 'vaCharts');
  const V = vlcLayout_(), T = V.T;
  [24, 250, 40, 250, 40, 250, 40, 250, 80, 80, 80, 80, 80, 240, 140, 140].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  const heading = (row, text) => sh.getRange(row, 2).setValue(text).setFontSize(13).setFontWeight('bold')
    .setFontColor(APP.color.title).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const caption = (row, text) => sh.getRange(row, 2).setValue(text).setFontStyle('italic').setFontColor('#555555')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const cellHeader = (row, col, text) => header_(sh.getRange(row, col, 1, 1), [text]);

  // 1. Diagram: how value is lost.
  heading(T, '1. How value is lost — the story in four steps');
  const boxes = [
    [t_('1. RAW MATERIAL LEAVES\n{VA_RAW_EX}'), '#e0e0e0'],
    ['2. PROCESSED ABROAD\nFactories, jobs, skills\nand profits are created\nin another country', '#fde9c8'],
    [t_('3. PRODUCT COMES BACK\n{VA_FIN_EX}\nis imported\n(round-trip trade)'), '#d9e7fb'],
    ['4. VALUE LOST\n$2 − $1 = $1 of value\nadded elsewhere for each\n$1 exported raw', '#f4dcdc'],
  ];
  boxes.forEach(([text, colour], i) => {
    const col = 2 + i * 2;
    sh.getRange(T + 1, col, 4, 1).merge().setValue(text).setBackground(colour).setWrap(true)
      .setHorizontalAlignment('center').setVerticalAlignment('middle').setFontWeight('bold')
      .setBorder(true, true, true, true, false, false, '#888888', SpreadsheetApp.BorderStyle.SOLID);
    if (i < boxes.length - 1) {
      sh.getRange(T + 1, col + 1, 4, 1).merge().setValue('→').setFontSize(22).setFontColor('#888888')
        .setHorizontalAlignment('center').setVerticalAlignment('middle');
    }
  });
  sh.setRowHeights(T + 1, 4, 22);
  caption(T + 5, 'Read left to right. "$2" is an example: the real ratio for each chain is its value multiplier (next diagram).');

  // 2. Value ladder per chain (live from Value_Chains).
  heading(V.ladder, '2. The value ladder — what $1 of raw material becomes when processed');
  cellHeader(V.ladder + 1, 2, 'Value chain');
  cellHeader(V.ladder + 1, 4, 'Raw → semi-processed → processed ($)');
  sh.getRange(V.ladder + 1, 6, 1, 3).merge();
  header_(sh.getRange(V.ladder + 1, 6, 1, 1), ['Grey = raw value ($1) · green = value added by processing (lost if exported raw)']);
  const mult = r => `Value_Chains!$F$${r}`;
  const multAll = `Value_Chains!$F$${L.chainsFirst}:$F`;
  const fB = [], fD = [], fF = [];
  for (let i = 0; i < V.ladderRows; i++) {
    const r = V.ladder + 2 + i, src = L.chainsFirst + i;
    fB.push([`=IF(Value_Chains!$A$${src}="","",Value_Chains!$A$${src})`]);
    fD.push([`=IF(B${r}="","","1.00 → "&TEXT((1+${mult(src)})/2,"0.00")&" → "&TEXT(${mult(src)},"0.00"))`]);
    fF.push([`=IF(B${r}="","",SPARKLINE({1,MAX(${mult(src)}-1,0)},{"charttype","bar";"max",MAX(${multAll});"color1","#999999";"color2","#1f4e3d"}))`]);
  }
  const L0 = V.ladder + 2, ln = V.ladderRows;
  sh.getRange(L0, 2, ln, 1).setFormulas(fB);
  sh.getRange(L0, 4, ln, 1).setFormulas(fD);
  sh.getRange(L0, 6, ln, 3).mergeAcross();
  sh.getRange(L0, 6, ln, 1).setFormulas(fF);
  caption(V.ladder + 2 + V.ladderRows, 'Longer green bar = more value added by processing. Multipliers are assumptions — edit them on Value_Chains.');

  // 3. Worked example.
  heading(V.example, '3. Worked example (illustrative numbers, USD millions)');
  const steps = [
    [t_('{WORK_RAW}'), 100, '#999999'],
    [t_('{WORK_FIN}'), 200, '#1f4e3d'],
    ['Value lost if exported raw = 200 − 100', 100, '#a50e0e'],
    ['If 30% were processed at home: value captured', 30, '#4a86e8'],
    ['Still lost', 70, '#e8a33d'],
  ];
  steps.forEach(([label, v, colour], i) => {
    const r = V.example + 1 + i;
    sh.getRange(r, 2).setValue(label);
    sh.getRange(r, 4).setValue(v).setNumberFormat('$#,##0"M"');
    sh.getRange(r, 6, 1, 3).merge().setFormula(`=SPARKLINE(D${r},{"charttype","bar";"max",200;"color1","${colour}"})`);
  });
  caption(V.example + 6, 'Formula used everywhere in the workbook: value lost = raw exports × (multiplier − 1). Semi-processed exports count half.');

  // 4. Live: one country.
  const C = V.country, iso = `$B$${C + 2}`;
  heading(C, '4. Pick a country — its value lost by chain (charts below redraw automatically)');
  const R = region_();
  sh.getRange(C + 1, 2).setValue(R.defaults.needs).setBackground(APP.color.input).setFontWeight('bold');
  dropdown_(sh.getRange(C + 1, 2), countryNames_());
  steps_(sh, C + 1, 4, ['Step 1: choose a country (yellow). Step 2: the green NOW SHOWING line and the chart legends change to it.',
    'Step 3: the table and both charts below redraw within a few seconds. Nothing to show? The green line says why.']);
  sh.getRange(C + 1, 2).setNote('Pick a country. The table and both charts below redraw automatically — the green NOW SHOWING line and the chart legends confirm it.');
  sh.getRange(C + 2, 2).setFormula(
    `=IFERROR(INDEX(${ctryIso_()},MATCH($B$${C + 1},${ctryName_()},0)),"")`).setFontColor('#888888');
  const name = `$B$${C + 1}`, n = `COUNTIF(${va_('A')},${iso})`;
  nowShowing_(sh.getRange(C + 3, 2), `=IF(COUNTA(${va_('A')})=0,"No value-addition data yet: the 4-digit data (Raw_HS4) is empty. Run ${R.menu} → Refresh data (or 2a for sample data).",` +
    `IF(${n}=0,"NOW SHOWING: "&${name}&" — no value chains: it exports little of the ${R.chains.length} raw materials in this data, so there is nothing to chart. Try another country.",` +
    `"NOW SHOWING: "&${name}&" ("&${iso}&") — "&${n}&" value chains · total value lost "&TEXT(SUMIF(${va_('A')},${iso},${va_('K')}),"$#,##0")&"  ·  table and charts below are for this country."))`);
  cellHeader(C + 4, 2, 'Value chain');
  [[4, 'Raw exports'], [6, 'Processed exports'], [8, 'Value lost']].forEach(([col, text]) => cellHeader(C + 4, col, text));
  const base = `ARRAY_CONSTRAIN(SORT(FILTER({${va_('U')},${va_('E')},${va_('F')}+${va_('G')},${va_('K')}},${va_('A')}=${iso}),4,FALSE),10,4)`;
  [[2, 1], [4, 2], [6, 3], [8, 4]].forEach(([col, n]) =>
    sh.getRange(C + 5, col).setFormula(`=ARRAYFORMULA(IFERROR(INDEX(${base},0,${n}),""))`));
  [4, 6, 8].forEach(col => sh.getRange(C + 5, col, 10, 1).setNumberFormat(FMT.usd));

  heading(V.grid - 2, `5. ${R.name}-wide charts about value lost`);
  sh.getRange(V.grid - 1, 2).setValue(`Run ${R.menu} → 3. Compute to draw the charts.`).setFontStyle('italic')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.setHiddenGridlines(true);
}

/**
 * Section 4 of Value_Lost_Charts: the two charts for the country chosen in the picker. Called by Compute and by
 * onEdit when the picker changes, so the titles name the country and the axes fit its values.
 */
function insertVlcLiveCharts_(sh) {
  sh = sh || SpreadsheetApp.getActive().getSheetByName(APP.sheets.vaCharts);
  if (!sh) return;
  const V = vlcLayout_(), C = V.country;
  sh.getCharts().filter(ch => ch.getContainerInfo().getAnchorRow() === C + 16).forEach(ch => sh.removeChart(ch));
  const country = String(sh.getRange(C + 1, 2).getValue());
  const iso = (readCountries_().find(c => c.name === country) || {}).iso;
  const va = SpreadsheetApp.getActive().getSheetByName(APP.sheets.vaScore);
  let rows = [];
  if (va && va.getLastRow() >= L.vaFirst && iso) {
    rows = va.getRange(L.vaFirst, 1, va.getLastRow() - L.vaFirst + 1, 21).getValues()
      .filter(r => r[0] === iso).map(r => [r[20], Number(r[4]) || 0, (Number(r[5]) || 0) + (Number(r[6]) || 0), Number(r[10]) || 0])
      .sort((p, q) => q[3] - p[3]).slice(0, 10);
  }
  const Y = chartYear_();
  const n = Math.max(rows.length, 1);
  const rng = cols => cols.map(c => sh.getRange(C + 4, c, n + 1, 1));
  sh.insertChart(chart_(sh, { kind: 'bar', ranges: rng([2, 8]), colors: [PALETTE.amber], max: maxOf_(rows, [3]),
    labelChars: Math.max(longest_(rows, 0), 12), title: `Estimated value lost by value chain: ${country || 'no country'}, USD per year, ${Y}`,
    src: chartVaSource_(), width: 600, height: Math.max(barHeight_(n), 380), row: C + 16, col: 2 }));
  sh.insertChart(chart_(sh, { kind: 'bar', ranges: rng([2, 4, 6]), series: 2, colors: [PALETTE.slate, PALETTE.teal],
    max: maxOf_(rows, [1, 2]), labelChars: Math.max(longest_(rows, 0), 12),
    title: `Raw vs processed exports: ${country || 'no country'}, USD, ${Y}`, src: chartSource_(),
    width: 600, height: Math.max(barHeight_(n, 2), 380), row: C + 16, col: 8 }));
}

function writeValueLostCharts_(s) {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.vaCharts);
  if (!sh) return;
  const V = vlcLayout_();
  sh.getCharts().forEach(c => sh.removeChart(c));
  const area = sh.getRange(V.grid - 1, 1, Math.max(sh.getMaxRows() - V.grid + 2, 1), sh.getMaxColumns());
  area.breakApart();
  area.clear();
  ensureRows_(sh, V.grid + 90);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  sh.getRange(V.grid - 1, 2).setValue(`Drawn by step 3 on ${stamp}. The tables from column N are the data behind each chart. Values are estimates.`)
    .setFontStyle('italic').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const C = V.country;
  sh.getRange(C + 15, 2).setValue('How to read it: the charts below follow the country picker. Amber = value lost; grey = sold raw, teal = sold processed.')
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  insertVlcLiveCharts_(sh);

  // Section 5 data tables (column N onwards).
  const DC = 14;
  let r = V.grid;
  const table = (title, head, data, formats) => {
    sh.getRange(r, DC).setValue(title).setFontWeight('bold').setFontColor(APP.color.title);
    header_(sh.getRange(r + 1, DC, 1, head.length), head);
    if (data.length) sh.getRange(r + 2, DC, data.length, head.length).setValues(data);
    (formats || []).forEach((f, i) => { if (f) sh.getRange(r + 2, DC + i, Math.max(data.length, 1), 1).setNumberFormat(f); });
    const range = sh.getRange(r + 1, DC, data.length + 1, head.length);
    r += data.length + 4;
    return range;
  };
  const R = region_();
  const Y = chartYear_();
  const d1 = s.table.filter(x => x.lost > 0).slice(0, 12).map(x => [x.name, x.raw, x.processed]);
  const t1 = table('Data: raw vs processed, top 12 by value lost', ['Country', 'Raw', 'Processed'], d1, [null, FMT.usd, FMT.usd]);
  const t2 = table('Data: value lost by sector', ['Sector', 'Value lost'], s.sectorLost, [null, FMT.usd]);
  const d3 = s.regionLost;
  const t3 = table(`Data: value lost by ${R.subLabel}`, [cap_(R.subLabel), 'Value lost'], d3, [null, FMT.usd]);
  const d4 = s.table.filter(x => x.round > 0).sort((a, b) => b.round - a.round).slice(0, 12).map(x => [x.name, x.raw, x.finM]);
  const t4 = table('Data: round trip, top 12', ['Country', 'Raw exports', 'Processed imports'], d4, [null, FMT.usd, FMT.usd]);
  const scatter = s.table.filter(x => x.readiness !== '' && x.lost > 0).map(x => [x.readiness, x.lost]);
  const t5 = table('Data: readiness vs value lost (one row per country)', ['Readiness (0–1)', 'Value lost'],
    scatter, ['0.00', FMT.usd]);

  const specs = [
    ['How to read it: grey = exported raw, teal = exported processed. Long grey bars = big value lost.',
      { kind: 'bar', ranges: [t1], series: 2, colors: [PALETTE.slate, PALETTE.teal], max: maxOf_(d1, [1, 2]), labelChars: longest_(d1, 0),
        title: `Raw vs processed exports, top 12 countries by value lost, USD, ${Y}`, src: chartSource_() }],
    [`How to read it: each slice is a sector's share of all value lost in ${R.name} (estimate).`,
      { kind: 'pie', ranges: [t2], colors: PALETTE.categorical, title: `Estimated value lost by sector, share of total, ${Y}`, src: chartVaSource_() }],
    [`How to read it: which ${R.subLabel}s lose most by exporting raw materials (estimate).`,
      { kind: 'column', ranges: [t3], colors: [PALETTE.amber], max: maxOf_(d3, [1]),
        title: `Estimated value lost by ${R.subLabel}, USD per year, ${Y}`, src: chartVaSource_() }],
    ['How to read it: grey = raw exports, blue = processed goods imported in the same chains. Both long = round-trip trade.',
      { kind: 'bar', ranges: [t4], series: 2, colors: [PALETTE.slate, PALETTE.blue], max: maxOf_(d4, [1, 2]), labelChars: longest_(d4, 0),
        title: `Round trip: raw exports vs processed imports, top 12, USD, ${Y}`, src: chartSource_() }],
    ['How to read it: right and high = much to gain and fairly ready (quick wins); left and high = needs enablers first.',
      { kind: 'scatter', ranges: [t5], colors: [PALETTE.blue],
        hAxis: { title: 'Readiness (0–1)', viewWindow: { min: 0, max: 1 } }, vAxis: { title: 'Value lost (USD)', viewWindow: { min: 0 }, format: 'short' },
        title: `Readiness (0–1) vs estimated value lost, USD, one dot per country, ${Y}`, src: chartVaSource_() }],
  ];
  specs.forEach(([caption, spec], i) => {
    const row = V.grid + 1 + Math.floor(i / 2) * 26, col = i % 2 === 0 ? 2 : 8;
    sh.getRange(row, col).setValue(caption).setFontStyle('italic').setFontColor('#555555').setFontSize(9)
      .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
    spec.width = 600; spec.height = spec.series === 2 ? 500 : 440; spec.row = row + 1; spec.col = col;
    sh.insertChart(chart_(sh, spec));
  });
}

/**
 * After an update from an older version: fill value-addition data that did not exist yet.
 * Returns a message for the user, or '' when nothing was needed.
 */
function fillMissingValueAddition_() {
  if (rawCount_() === 0) return '';
  const source = String(getParam_('P_SOURCE'));
  if (!Object.keys(readQs_()).length) {
    if (source === 'SAMPLE') loadSampleQs_();
    else { try { fetchSafety_(); } catch (e) { setParam_('P_QS_STATUS', 'ILO / population download failed: ' + e.message); } }
  }
  if (!Object.keys(readEco_()).length && source === 'SAMPLE') loadSampleEco_();
  if (!Object.keys(readAi_()).length && source === 'SAMPLE') loadSampleAi_();
  if (!Object.keys(readGov_()).length) {
    if (source === 'SAMPLE') loadSampleGov_();
    else { try { fetchGovernance_(); } catch (e) { setParam_('P_GOV_STATUS', 'World Bank governance download failed: ' + e.message); } }
  }
  const noEnablers = Object.keys(readEnablers_()).length === 0;
  if (hs4Count_() === 0) {
    if (source === 'SAMPLE') {
      loadSampleValueAddition_();
      return 'Value-addition sample data was added (the older version did not have it). All value-addition tabs are now filled.';
    }
    if (noEnablers) { try { fetchWorldBank_(); } catch (e) { /* optional */ } }
    return 'Your data comes from an older version without the 4-digit (HS4) detail needed for value addition.\n\n' +
      `Run ${region_().menu} → Refresh data to download it. Until then the value-addition tabs say "no value-addition data yet".`;
  }
  if (noEnablers && source !== 'SAMPLE') { try { fetchWorldBank_(); } catch (e) { /* optional */ } }
  return '';
}

// ------------------------------------------------------------------
// Governance — World Bank Worldwide Governance Indicators (WGI) for every country in the world
// ------------------------------------------------------------------

// [World Bank code, short label, full name, what it measures, quality-management angle (a discussion prompt, not data)]
// Governance scores 0–100 (the World Bank's own scale since its 2024 revision): higher = better governance.
// They are scores, not ranks; the World Bank no longer publishes percentile ranks in its data service.
const GOV_INDICATORS = [
  ['GOV_WGI_RL.SC', 'Rule of law', 'Rule of Law: Governance score (0–100)',
    'How far people trust and follow the rules: contracts, property rights, police and courts.',
    'Supplier due diligence: where courts and contracts are weaker, agreements need stronger audit rights, escalation paths and evidence of control.'],
  ['GOV_WGI_RQ.SC', 'Regulatory quality', 'Regulatory Quality: Governance score (0–100)',
    'How well the government makes and applies sound rules that let private business develop.',
    'Compliance planning: where rules are less predictable, map legal requirements early and review them at every management review.'],
  ['GOV_WGI_GE.SC', 'Government effectiveness', 'Government Effectiveness: Governance score (0–100)',
    'Quality of public services, the civil service and policy, and how independent they are from political pressure.',
    'Process ownership: where public services are weaker, documented procedures, clear owners and internal audits carry more weight.'],
  ['GOV_WGI_CC.SC', 'Control of corruption', 'Control of Corruption: Governance score (0–100)',
    'How far public power is used for private gain, from petty to grand corruption.',
    'Vendor accountability: weaker control of corruption calls for anti-bribery controls, segregation of duties and risk-based supplier audits.'],
  ['GOV_WGI_VA.SC', 'Voice and accountability', 'Voice and Accountability: Governance score (0–100)',
    'How far citizens can choose their government, and freedom of expression, association and the press.',
    'Worker voice: where civic voice is weaker, give frontline staff safe channels to report risks; prevention depends on people speaking up.'],
  ['GOV_WGI_PV.SC', 'Political stability', 'Political Stability and Absence of Violence/Terrorism: Governance score (0–100)',
    'How likely political instability or politically motivated violence is.',
    'Business continuity: lower stability calls for risk assessments, backup suppliers and tested continuity plans.'],
];
const GOV_WORLD = 'World (all countries)';
const GOV_NONE = '(none)';
const GOV_PICKS = 5; // selections on Governance_Compare

/** Governance_Data columns: ISO3 · Country · World Bank region · 6 governance scores (0–100) · Data years. */
function govCols_() { return 3 + GOV_INDICATORS.length + 1; }

function buildGovData_(ss, keep) {
  const head = ['ISO3', 'Country', 'World Bank region'].concat(GOV_INDICATORS.map(g => g[1] + ' (0–100)')).concat(['Data years']);
  const sh = keep ? dataSheet_(ss, APP.sheets.govData, 'ISO3', L.govHead, head) : resetSheet_(ss, APP.sheets.govData);
  writeBanner_(sh, 'govData');
  header_(sh.getRange(L.govHead, 1, 1, head.length), head);
  sh.getRange(L.govHead, 1, 1, head.length).setWrap(true);
  sh.setRowHeight(L.govHead, 48);
  sh.getRange(L.govHead, 1, 1, head.length).setNotes([['ISO3 country code', '', 'World Bank region (the closest official grouping to continents)']
    .concat(GOV_INDICATORS.map(g => `${g[2]}. World Bank code ${g[0]} (Worldwide Governance Indicators). ${g[3]} ` +
      'Governance score 0–100: higher = better governance.'))
    .concat(['Years of the latest available values'])]);
  sh.getRange(L.govFirst, 4, sh.getMaxRows() - L.govFirst + 1, GOV_INDICATORS.length).setNumberFormat('0');
  sh.setFrozenRows(L.govHead);
  sh.setColumnWidth(2, 220); sh.setColumnWidth(3, 220);
}

/** { iso: { iso, name, region, v: [6 values or null], years } } from Governance_Data. */
function readGov_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.govData);
  const out = {};
  if (!sh || sh.getLastRow() < L.govFirst) return out;
  sh.getRange(L.govFirst, 1, sh.getLastRow() - L.govFirst + 1, govCols_()).getValues().forEach(r => {
    const iso = String(r[0]).trim();
    if (iso.length !== 3) return;
    out[iso] = { iso, name: String(r[1]), region: String(r[2]),
      v: r.slice(3, 3 + GOV_INDICATORS.length).map(x => (x === '' || x === null || isNaN(Number(x)) ? null : Number(x))),
      years: String(r[3 + GOV_INDICATORS.length] || '') };
  });
  return out;
}

function writeGov_(list, status) {
  const sh = sheet_(APP.sheets.govData);
  clearSheetBody_(sh, L.govFirst);
  const rows = list.slice().sort((a, b) => a.name.localeCompare(b.name))
    .map(c => [c.iso, c.name, c.region].concat(c.v.map(x => (x === null || x === undefined ? '' : x))).concat([c.years || '']));
  if (rows.length) {
    ensureRows_(sh, L.govFirst + rows.length);
    sh.getRange(L.govFirst, 1, rows.length, govCols_()).setValues(rows);
  }
  setParam_('P_GOV_STATUS', status);
}

/** World Bank region of the countries in this code's region blocks (used for SAMPLE data only). */
function sampleWbRegion_(key, iso) {
  if (key === 'EUROPE') return 'Europe & Central Asia';
  if (key === 'AFRICA') return ['DZA', 'EGY', 'LBY', 'MAR', 'TUN', 'DJI'].indexOf(iso) >= 0 ? 'Middle East & North Africa' : 'Sub-Saharan Africa';
  return 'Other';
}

/** Synthetic governance values (NOT real statistics) for every country in every region block of the code. */
function generateSampleGov_() {
  const rng = mulberry32_(20261217);
  const seen = {}, list = [];
  Object.keys(REGIONS).forEach(key => {
    const blk = REGIONS[key];
    blk.countries.forEach(c => {
      if (seen[c[0]]) return;
      seen[c[0]] = true;
      const tilt = Math.min(Math.log10(1 + ((blk.sample && blk.sample.size[c[0]]) || 1)) / 2, 1);
      const base = (key === 'EUROPE' ? 55 : 25) + 25 * tilt;
      list.push({ iso: c[0], name: c[3], region: sampleWbRegion_(key, c[0]),
        v: GOV_INDICATORS.map(() => Math.max(1, Math.min(99, Math.round(base + 35 * (rng() - 0.5))))), years: 'sample' });
    });
  });
  return list;
}

function loadSampleGov_() {
  writeGov_(generateSampleGov_(), 'SAMPLE — synthetic governance values, NOT real World Bank data');
}

/** Menu: real governance indicators for every country from the World Bank (free, no key). */
function fetchGovernanceData() {
  requireBuilt_();
  startJob_('governance');
}

/** Countries in a scope: this workbook's region, a World Bank region, or the world. */
function govScope_(gov, scope) {
  const R = region_();
  const all = Object.keys(gov).map(k => gov[k]);
  if (scope === GOV_WORLD) return all;
  if (scope === R.name) {
    const isos = readCountries_().map(c => c.iso);
    return all.filter(c => isos.indexOf(c.iso) >= 0);
  }
  return all.filter(c => c.region === scope);
}

/** Scope names for the pickers: this workbook's region, then the World Bank regions in the data, then the world. */
function govScopes_(gov) {
  const regions = {};
  Object.keys(gov).forEach(k => { if (gov[k].region) regions[gov[k].region] = true; });
  return [region_().name].concat(Object.keys(regions).sort()).concat([GOV_WORLD]);
}

function median_(vals) {
  const s = vals.filter(v => typeof v === 'number' && !isNaN(v)).sort((a, b) => a - b);
  if (!s.length) return null;
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/** Most common data year in a list of countries (for chart titles), e.g. "2023". */
function govYear_(list) {
  const count = {};
  list.forEach(c => String(c.years).split(/[–-]/).forEach(y => { if (/^\d{4}$/.test(y)) count[y] = (count[y] || 0) + 1; }));
  const best = Object.keys(count).sort((a, b) => count[b] - count[a] || b - a)[0];
  return best || (list.some(c => c.years === 'sample') ? 'sample year' : 'latest year');
}

function govSource_() {
  const st = String(getParam_('P_GOV_STATUS') || '');
  return /SAMPLE/.test(st) ? 'SAMPLE data' : /World Bank/.test(st) ? 'World Bank WGI' : 'no data yet';
}

function buildGovernance_(ss) {
  const sh = resetSheet_(ss, APP.sheets.governance);
  writeBanner_(sh, 'governance');
  const T = top_('governance');
  const R = region_();
  sh.getRange(T, 1, 3, 2).setValues([['Indicator', GOV_INDICATORS[0][1]], ['Country', R.defaults.country], ['Compare within', R.name]]);
  sh.getRange(T, 1, 3, 1).setFontWeight('bold');
  sh.getRange(T, 2, 3, 1).setBackground(APP.color.input).setFontWeight('bold');
  dropdown_(sh.getRange(T, 2), GOV_INDICATORS.map(g => g[1]));
  sh.getRange(T, 2, 3, 1).setNote('Pick from the list. The charts, tables and facts below redraw within a few seconds; the green NOW SHOWING line confirms it.');
  steps_(sh, T, 4, ['Step 1: choose an indicator, a country and where to compare it (yellow cells).',
    'Step 2: the green NOW SHOWING line confirms your choice; the charts and the facts below redraw.',
    'Step 3: copy the facts in section 3 into a post. Never post SAMPLE numbers.']);
  const ind = `MATCH($B$${T},{${GOV_INDICATORS.map(g => `"${g[1]}"`).join(',')}},0)`;
  const g = c => `Governance_Data!$${c}$${L.govFirst}:$${c}`;
  nowShowing_(sh.getRange(T + 3, 1), `=IF(COUNTA(${g('A')})=0,"No governance data yet: run ${R.menu} → 2e. Fetch World Bank governance indicators (or 2a for sample data).",` +
    `IFERROR("NOW SHOWING: "&$B$${T}&" · "&$B$${T + 1}&" · compared within "&$B$${T + 2}&" — governance score "&` +
    `TEXT(INDEX(Governance_Data!$D$${L.govFirst}:$I,MATCH($B$${T + 1},${g('B')},0),${ind}),"0")&" of 100.",` +
    `"NOW SHOWING: "&$B$${T + 1}&" — no value for "&$B$${T}&" in the World Bank data. Try another country or indicator."))`);
  sh.getRange(T + 5, 1).setValue(`Run ${R.menu} → 3. Compute (or 2e) to draw the charts.`).setFontStyle('italic');
  [24, 200, 120, 120, 120, 120, 120, 120, 120, 120, 120, 120, 120, 260, 120, 120].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

/**
 * Draws everything below the pickers on Governance: the ranking chart (chosen country in amber), the country
 * profile against the median, and "Facts for a post". Called by Compute, 2e and onEdit when a picker changes.
 */
function drawGovernance_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.governance);
  if (!sh) return;
  const T = top_('governance');
  const R = region_();
  sh.getCharts().forEach(c => sh.removeChart(c));
  const area = sh.getRange(T + 5, 1, Math.max(sh.getMaxRows() - T - 4, 1), sh.getMaxColumns());
  area.breakApart();
  area.clear();
  const gov = readGov_();
  const isos = Object.keys(gov);
  if (!isos.length) {
    sh.getRange(T + 5, 1).setValue(`No governance data yet: run ${R.menu} → 2e. Fetch World Bank governance indicators (or 2a for sample data).`)
      .setFontStyle('italic');
    return;
  }
  const scopes = govScopes_(gov);
  const names = isos.map(k => gov[k].name).sort((a, b) => a.localeCompare(b));
  dropdown_(sh.getRange(T + 1, 2), names.slice(0, 500));
  dropdown_(sh.getRange(T + 2, 2), scopes);
  const pick = sh.getRange(T, 2, 3, 1).getValues().map(r => String(r[0]));
  let j = GOV_INDICATORS.findIndex(g => g[1] === pick[0]);
  if (j < 0) j = 0;
  const country = isos.map(k => gov[k]).find(c => c.name === pick[1]) || null;
  const scope = scopes.indexOf(pick[2]) >= 0 ? pick[2] : R.name;
  const inScope = govScope_(gov, scope);
  const year = govYear_(inScope.length ? inScope : isos.map(k => gov[k]));
  const label = GOV_INDICATORS[j][1];
  const ranked = inScope.filter(c => c.v[j] !== null).sort((a, b) => b.v[j] - a.v[j] || a.name.localeCompare(b.name));
  const chosenName = country ? country.name : '(no country)';

  // Ranking: every country when there are up to 45, else the top 12 plus the chosen country.
  let show = ranked;
  if (ranked.length > 45) {
    show = ranked.slice(0, 12);
    if (country && show.indexOf(country) < 0 && country.v[j] !== null) show = show.concat([country]);
  } else if (country && ranked.indexOf(country) < 0 && country.v[j] !== null) {
    show = ranked.concat([country]).sort((a, b) => b.v[j] - a.v[j]);
  }
  const rankOf = c => ranked.indexOf(c) + 1;
  const mark = c => (c === country ? (ranked.length > 45 && rankOf(c) > 12 ? ` (chosen, #${rankOf(c)})` : ' (chosen)') : '');
  const rows = show.map(c => [shortLabel_(c.name, 32 - mark(c).length) + mark(c), c.v[j]]);
  const DC = 14;
  const r0 = T + 5;
  const heading = (row, text) => sh.getRange(row, 1).setValue(text).setFontWeight('bold').setFontSize(12)
    .setFontColor(APP.color.title).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  heading(r0, `1. ${label} across ${scope} (governance score 0–100, higher = better)`);
  sh.getRange(r0 + 1, 2).setValue(`How to read it: longer bar = better governance on this indicator. ${chosenName} is marked "(chosen)".` +
    (ranked.length > 45 ? ' Only the top 12 are shown, plus the chosen country.' : ''))
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  header_(sh.getRange(r0, DC, 1, 2), ['Country', label]);
  ensureRows_(sh, r0 + rows.length + 120);
  if (rows.length) {
    sh.getRange(r0 + 1, DC, rows.length, 2).setValues(rows);
    sh.getRange(r0 + 1, DC + 1, rows.length, 1).setNumberFormat(FMT.rank);
  }
  const h1 = barHeight_(Math.max(rows.length, 1));
  if (rows.length) {
    sh.insertChart(chart_(sh, { kind: 'bar', ranges: [sh.getRange(r0, DC, rows.length + 1, 2)],
      colors: [PALETTE.blue], axisMax: 120,
      title: `${label} in ${shortLabel_(scope, 26)}, governance score 0–100, ${year}`, src: govSource_(),
      width: 660, height: h1, row: r0 + 2, col: 2 }));
  }

  // Profile: the chosen country on all six indicators against the median of the scope.
  const r1 = r0 + 3 + Math.ceil(h1 / 21) + 2;
  heading(r1, `2. ${chosenName} on all six indicators, compared with the median of ${scope}`);
  sh.getRange(r1 + 1, 2).setValue('How to read it: amber = the chosen country, grey = the middle country of the comparison group.')
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const medians = GOV_INDICATORS.map((g, k) => median_(inScope.map(c => c.v[k])));
  const prof = GOV_INDICATORS.map((g, k) => [g[1], country && country.v[k] !== null ? country.v[k] : '',
    medians[k] === null ? '' : Math.round(medians[k] * 10) / 10]);
  const medLabel = `Median: ${shortLabel_(scope, 24)}`;
  header_(sh.getRange(r1, DC, 1, 3), ['Indicator', chosenName, medLabel]);
  sh.getRange(r1 + 1, DC, prof.length, 3).setValues(prof);
  sh.getRange(r1 + 1, DC + 1, prof.length, 2).setNumberFormat(FMT.rank);
  const h2 = barHeight_(prof.length, 2);
  sh.insertChart(chart_(sh, { kind: 'bar', ranges: [sh.getRange(r1, DC, prof.length + 1, 3)], series: 2,
    colors: [PALETTE.amber, PALETTE.slate], axisMax: 120, labelChars: longest_(prof, 0),
    title: `${shortLabel_(chosenName, 24)} vs median of ${shortLabel_(scope, 22)}, score 0–100, ${year}`, src: govSource_(),
    width: 660, height: h2, row: r1 + 2, col: 2 }));

  // Facts for a post: plain sentences built only from the data above.
  const r2 = r1 + 3 + Math.ceil(h2 / 21) + 2;
  heading(r2, '3. Facts for a post (built only from the data above; check them before posting)');
  const facts = [];
  if (/SAMPLE/.test(String(getParam_('P_GOV_STATUS')))) facts.push('SAMPLE data: synthetic numbers for testing. Do not post them; run 2e for real World Bank data.');
  const fmt1 = v => (Math.round(v * 10) / 10).toString();
  if (ranked.length) {
    const top = ranked[0], bottom = ranked[ranked.length - 1];
    facts.push(`${label}, ${year}: in ${scope}, ${top.name} ranks highest (score ${fmt1(top.v[j])} of 100) and ${bottom.name} lowest ` +
      `(${fmt1(bottom.v[j])}); the median is ${fmt1(medians[j])} (${ranked.length} countries).`);
  }
  if (country && country.v[j] !== null) {
    const k = rankOf(country), d = country.v[j] - medians[j];
    facts.push(`${country.name}: score ${fmt1(country.v[j])} of 100 on ${label.toLowerCase()}` +
      (k ? `, rank ${k} of ${ranked.length} in ${scope}` : ` (not in ${scope})`) +
      `, ${fmt1(Math.abs(d))} points ${d >= 0 ? 'above' : 'below'} the median.`);
    const hi = [], lo = [];
    GOV_INDICATORS.forEach((g, i) => {
      if (country.v[i] === null || medians[i] === null) return;
      (country.v[i] >= medians[i] ? hi : lo).push(g[1].toLowerCase());
    });
    facts.push(`${country.name} compared with the median of ${scope}: at or above on ${hi.join(', ') || 'none'}; below on ${lo.join(', ') || 'none'}.`);
  } else if (country) {
    facts.push(`${country.name}: no value for ${label.toLowerCase()} in the World Bank data.`);
  }
  facts.push(`Quality angle (a discussion prompt, not data): ${GOV_INDICATORS[j][4]}`);
  facts.push(`Source line for the post: World Bank, Worldwide Governance Indicators (WGI), ${GOV_INDICATORS[j][2]}, ${year}.`);
  facts.push('What the score means: the World Bank\'s governance score from 0 (weakest) to 100 (strongest). It is a score, not a rank.');
  sh.getRange(r2 + 1, 1, facts.length, 1).setValues(facts.map(f => [f]))
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  if (/^SAMPLE/.test(facts[0])) sh.getRange(r2 + 1, 1).setBackground(APP.color.warn).setFontColor('#a50e0e').setFontWeight('bold');
}

function buildGovCompare_(ss) {
  const sh = resetSheet_(ss, APP.sheets.govCompare);
  writeBanner_(sh, 'govCompare');
  const T = top_('govCompare');
  const R = region_();
  const picks = [R.name, GOV_WORLD, R.defaults.country, R.defaults.needs, GOV_NONE];
  sh.getRange(T, 1, GOV_PICKS, 2).setValues(picks.map((p, i) => [`Selection ${i + 1}`, p]));
  sh.getRange(T, 1, GOV_PICKS, 1).setFontWeight('bold');
  sh.getRange(T, 2, GOV_PICKS, 1).setBackground(APP.color.input).setFontWeight('bold')
    .setNote('Pick a country, a World Bank region, this workbook\'s region or the world; (none) leaves the row out. Regions show their median country.');
  steps_(sh, T, 4, ['Step 1: choose up to five countries or regions (yellow cells).',
    'Step 2: the green NOW SHOWING line repeats your choice; the chart, table and facts below redraw.',
    'Regions and the world show their median country, so a small and a large region compare fairly.']);
  nowShowing_(sh.getRange(T + GOV_PICKS, 1), `=IF(COUNTA(Governance_Data!$A$${L.govFirst}:$A)=0,"No governance data yet: run ${R.menu} → 2e (or 2a for sample data).",` +
    `"NOW SHOWING: "&TEXTJOIN("  ·  ",TRUE,FILTER($B$${T}:$B$${T + GOV_PICKS - 1},$B$${T}:$B$${T + GOV_PICKS - 1}<>"${GOV_NONE}"))&"  — six governance indicators, governance score 0–100.")`);
  sh.getRange(T + GOV_PICKS + 2, 1).setValue(`Run ${R.menu} → 3. Compute (or 2e) to draw the comparison.`).setFontStyle('italic');
  [24, 240, 120, 120, 120, 120, 120, 120, 120, 120, 120, 120, 120, 200, 110, 110, 110, 110, 110].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

/** Draws the comparison chart, table and facts on Governance_Compare. */
function drawGovCompare_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.govCompare);
  if (!sh) return;
  const T = top_('govCompare');
  const R = region_();
  sh.getCharts().forEach(c => sh.removeChart(c));
  const top = T + GOV_PICKS + 2;
  const area = sh.getRange(top, 1, Math.max(sh.getMaxRows() - top + 1, 1), sh.getMaxColumns());
  area.breakApart();
  area.clear();
  const gov = readGov_();
  const isos = Object.keys(gov);
  if (!isos.length) {
    sh.getRange(top, 1).setValue(`No governance data yet: run ${R.menu} → 2e. Fetch World Bank governance indicators (or 2a for sample data).`)
      .setFontStyle('italic');
    return;
  }
  const scopes = govScopes_(gov);
  const names = isos.map(k => gov[k].name).sort((a, b) => a.localeCompare(b));
  dropdown_(sh.getRange(T, 2, GOV_PICKS, 1), [GOV_NONE].concat(scopes).concat(names).slice(0, 500));
  const picks = sh.getRange(T, 2, GOV_PICKS, 1).getValues().map(r => String(r[0]).trim()).filter(p => p && p !== GOV_NONE);
  const series = [];
  picks.forEach(p => {
    const c = isos.map(k => gov[k]).find(x => x.name === p);
    if (c) series.push({ name: shortLabel_(c.name, 24), vals: c.v, n: 1, country: c });
    else if (scopes.indexOf(p) >= 0) {
      const list = govScope_(gov, p);
      series.push({ name: shortLabel_(`${p} (median)`, 30), vals: GOV_INDICATORS.map((g, k) => median_(list.map(x => x.v[k]))), n: list.length, list });
    }
  });
  const all = isos.map(k => gov[k]);
  const year = govYear_(all);
  const heading = (row, text) => sh.getRange(row, 1).setValue(text).setFontWeight('bold').setFontSize(12)
    .setFontColor(APP.color.title).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  if (!series.length) {
    sh.getRange(top, 1).setValue('Choose at least one country or region in the yellow cells.').setFontStyle('italic');
    return;
  }
  heading(top, `Six governance indicators compared: ${series.map(x => x.name).join(', ')}`);
  sh.getRange(top + 1, 2).setValue('How to read it: longer bar = better governance (World Bank governance score, 0 to 100).')
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const DC = 14;
  const rows = GOV_INDICATORS.map((g, k) => [g[1]].concat(series.map(x => (x.vals[k] === null ? '' : Math.round(x.vals[k] * 10) / 10))));
  header_(sh.getRange(top, DC, 1, 1 + series.length), ['Indicator'].concat(series.map(x => x.name)));
  sh.getRange(top + 1, DC, rows.length, 1 + series.length).setValues(rows);
  sh.getRange(top + 1, DC + 1, rows.length, series.length).setNumberFormat(FMT.rank);
  const h = barHeight_(rows.length, series.length);
  const colors = [PALETTE.amber, PALETTE.blue, PALETTE.teal, PALETTE.slate, '#7A5C9E'];
  sh.insertChart(chart_(sh, { kind: 'bar', ranges: [sh.getRange(top, DC, rows.length + 1, 1 + series.length)], series: series.length,
    colors: colors.slice(0, series.length), axisMax: 120, labelChars: longest_(rows, 0),
    title: series.length === 1 ? `${series[0].name}: governance indicators, score 0–100, ${year}`
      : `Governance indicators compared, governance score 0–100, ${year}`, src: govSource_(),
    width: 760, height: h, row: top + 2, col: 2 }));

  const r2 = top + 3 + Math.ceil(h / 21) + 2;
  heading(r2, 'Facts for a post (built only from the table; check them before posting)');
  const facts = [];
  if (/SAMPLE/.test(String(getParam_('P_GOV_STATUS')))) facts.push('SAMPLE data: synthetic numbers for testing. Do not post them; run 2e for real World Bank data.');
  if (series.length > 1) {
    GOV_INDICATORS.forEach((g, k) => {
      const have = series.filter(x => x.vals[k] !== null);
      if (have.length < 2) return;
      const best = have.reduce((a, b) => (b.vals[k] > a.vals[k] ? b : a)), worst = have.reduce((a, b) => (b.vals[k] < a.vals[k] ? b : a));
      const gap = Math.round((best.vals[k] - worst.vals[k]) * 10) / 10;
      facts.push(`${g[1]}: highest ${best.name} (${Math.round(best.vals[k] * 10) / 10}), lowest ${worst.name} (${Math.round(worst.vals[k] * 10) / 10}), a gap of ${gap} points.`);
    });
  } else {
    facts.push('Add a second selection to compare.');
  }
  series.filter(x => x.list).forEach(x => facts.push(`${x.name} is the middle value of ${x.n} countries.`));
  facts.push(`Source line for the post: World Bank, Worldwide Governance Indicators (WGI), governance scores 0–100, ${year}.`);
  facts.push('Quality angle (a discussion prompt, not data): pick the indicator with the widest gap and ask what controls a supplier audit would need there.');
  sh.getRange(r2 + 1, 1, facts.length, 1).setValues(facts.map(f => [f])).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  if (/^SAMPLE/.test(facts[0])) sh.getRange(r2 + 1, 1).setBackground(APP.color.warn).setFontColor('#a50e0e').setFontWeight('bold');
}

// ------------------------------------------------------------------
// Quality management and occupational safety: ISO certificates (pasted from the ISO Survey) and ILO safety data
// ------------------------------------------------------------------

// [key, label (with unit), short label, direction (1 = higher is better, -1 = lower is better), what it measures,
//  quality-management angle (a discussion prompt, not data)]
const QS_INDICATORS = [
  ['iso9001', 'ISO 9001 certificates per million people', 'ISO 9001 per million', 1,
    'Quality management systems certified to ISO 9001, per million inhabitants (from the ISO Survey).',
    'Certificates show adoption, not effectiveness: the value of ISO 9001 comes from real process ownership and audits that find problems, not from the paperwork.'],
  ['iso14001', 'ISO 14001 certificates per million people', 'ISO 14001 per million', 1,
    'Environmental management systems certified to ISO 14001, per million inhabitants (from the ISO Survey).',
    'Supply chain due diligence: environmental certification is a useful supplier filter, but it still needs on-site evidence of controls.'],
  ['iso45001', 'ISO 45001 certificates per million people', 'ISO 45001 per million', 1,
    'Occupational health and safety management systems certified to ISO 45001, per million inhabitants (from the ISO Survey).',
    'Prevention: an ISO 45001 system only works with clear procedures, risk assessments and frontline engagement.'],
  ['fatal', 'Fatal work injuries per 100,000 workers', 'Fatal injuries per 100,000', -1,
    'Fatal occupational injuries per 100,000 workers (UN Sustainable Development Goal indicator 8.8.1, ILOSTAT). Lower is better.',
    'Preventive controls: every fatality points to a control that failed; incident investigation and corrective action are the core of a safety system.'],
  ['nonfatal', 'Non-fatal work injuries per 100,000 workers', 'Non-fatal injuries per 100,000', -1,
    'Non-fatal occupational injuries per 100,000 workers (SDG 8.8.1, ILOSTAT). Lower is better, but low values can also mean under-reporting.',
    'Reporting culture: a low injury rate can mean safe work or weak reporting; near-miss reporting and audits tell the two apart.'],
  ['inspectors', 'Labour inspectors per 10,000 employed people', 'Inspectors per 10,000', 1,
    'Labour inspectors per 10,000 employed persons (ILOSTAT). The ILO often cites about 1 per 10,000 as a benchmark.',
    'Oversight: where public inspection is thin, buyers carry more of the checking through supplier audits.'],
];
// ILOSTAT indicator ids (free CSV download, no key) for the three ILO columns.
const ILO_SERIES = { fatal: 'SDG_F881_SEX_MIG_RT_A', nonfatal: 'SDG_N881_SEX_MIG_RT_A', inspectors: 'LAI_INDE_NOC_RT_A' };

/** Quality_Safety_Data columns. */
const QS_HEAD = ['ISO3', 'Country', 'World Bank region', 'Population', 'ISO 9001 certificates', 'ISO 14001 certificates',
  'ISO 45001 certificates', 'ISO Survey year', 'Fatal injuries per 100,000 workers', 'Non-fatal injuries per 100,000 workers',
  'Labour inspectors per 10,000 employed', 'ILO data years', 'Notes'];

function buildQualityData_(ss, keep) {
  const sh = keep ? dataSheet_(ss, APP.sheets.qualityData, 'ISO3', L.qsHead, QS_HEAD) : resetSheet_(ss, APP.sheets.qualityData);
  writeBanner_(sh, 'qualityData');
  header_(sh.getRange(L.qsHead, 1, 1, QS_HEAD.length), QS_HEAD);
  sh.getRange(L.qsHead, 1, 1, QS_HEAD.length).setWrap(true);
  sh.setRowHeight(L.qsHead, 48);
  sh.getRange(L.qsHead, 1, 1, QS_HEAD.length).setNotes([['ISO3 country code', '', 'World Bank region',
    'Total population (World Bank SP.POP.TOTL), used for certificates per million people',
    'Number of valid ISO 9001 certificates (ISO Survey). Pasted via Paste_Data and menu 2g.',
    'Number of valid ISO 14001 certificates (ISO Survey).', 'Number of valid ISO 45001 certificates (ISO Survey).',
    'Year of the ISO Survey the certificates come from',
    'ILOSTAT SDG_F881_SEX_MIG_RT_A, total, latest year. Lower is better.',
    'ILOSTAT SDG_N881_SEX_MIG_RT_A, total, latest year. Lower is better; very low values can mean under-reporting.',
    'ILOSTAT LAI_INDE_NOC_RT_A, latest year.', 'Latest years of the three ILO values',
    'Values that look out of line with other countries (for example a different way of counting): check before using']]);
  sh.getRange(L.qsFirst, 4, sh.getMaxRows() - L.qsFirst + 1, 4).setNumberFormat('#,##0');
  sh.getRange(L.qsFirst, 9, sh.getMaxRows() - L.qsFirst + 1, 3).setNumberFormat('0.00');
  sh.setFrozenRows(L.qsHead);
  sh.setColumnWidth(2, 200); sh.setColumnWidth(3, 200); sh.setColumnWidth(13, 320);
}

/** { iso: { iso, name, region, pop, iso9001, iso14001, iso45001, isoYear, fatal, nonfatal, inspectors, iloYears, notes } } */
function readQs_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.qualityData);
  const out = {};
  if (!sh || sh.getLastRow() < L.qsFirst) return out;
  const num = x => (x === '' || x === null || isNaN(Number(x)) ? null : Number(x));
  sh.getRange(L.qsFirst, 1, sh.getLastRow() - L.qsFirst + 1, QS_HEAD.length).getValues().forEach(r => {
    const iso = String(r[0]).trim();
    if (iso.length !== 3) return;
    out[iso] = { iso, name: String(r[1]), region: String(r[2]), pop: num(r[3]), iso9001: num(r[4]), iso14001: num(r[5]),
      iso45001: num(r[6]), isoYear: String(r[7] || ''), fatal: num(r[8]), nonfatal: num(r[9]), inspectors: num(r[10]),
      iloYears: String(r[11] || ''), notes: String(r[12] || '') };
  });
  return out;
}

function writeQs_(byIso, status) {
  const sh = sheet_(APP.sheets.qualityData);
  clearSheetBody_(sh, L.qsFirst);
  const v = x => (x === null || x === undefined ? '' : x);
  const rows = Object.keys(byIso).map(k => byIso[k]).sort((a, b) => a.name.localeCompare(b.name)).map(c => {
    const notes = [];
    if (c.fatal !== null && c.fatal > 50) notes.push('fatal rate far above other countries: check how it is counted');
    if (c.nonfatal !== null && c.nonfatal > 20000) notes.push('non-fatal rate far above other countries: check how it is counted');
    return [c.iso, c.name, v(c.region), v(c.pop), v(c.iso9001), v(c.iso14001), v(c.iso45001), v(c.isoYear), v(c.fatal),
      v(c.nonfatal), v(c.inspectors), v(c.iloYears), notes.join('; ')];
  });
  if (rows.length) {
    ensureRows_(sh, L.qsFirst + rows.length);
    sh.getRange(L.qsFirst, 1, rows.length, QS_HEAD.length).setValues(rows);
  }
  if (status) setParam_('P_QS_STATUS', status);
}

/** Value of one indicator for a country (certificates are turned into "per million people"). */
function qsValue_(c, key) {
  if (!c) return null;
  if (/^iso/.test(key)) return c[key] !== null && c.pop ? Math.round(c[key] / c.pop * 1e6 * 10) / 10 : null;
  return c[key];
}

function qsEmpty_(iso, name, region) {
  return { iso, name, region: region || '', pop: null, iso9001: null, iso14001: null, iso45001: null, isoYear: '',
    fatal: null, nonfatal: null, inspectors: null, iloYears: '', notes: '' };
}

/** Synthetic quality and safety values (NOT real statistics) for every country in the code's region blocks. */
function generateSampleQs_() {
  const rng = mulberry32_(20261218);
  const out = {};
  Object.keys(REGIONS).forEach(key => {
    const blk = REGIONS[key];
    blk.countries.forEach(c => {
      if (out[c[0]]) return;
      const size = (blk.sample && blk.sample.size[c[0]]) || 1;
      const eu = key === 'EUROPE';
      const pop = Math.round((eu ? 2e6 : 5e6) * (0.5 + size / 10) * (0.6 + rng()));
      const x = qsEmpty_(c[0], c[3], sampleWbRegion_(key, c[0]));
      x.pop = pop;
      x.iso9001 = Math.round(pop / 1e6 * (eu ? 300 : 15) * (0.3 + rng()));
      x.iso14001 = Math.round(x.iso9001 * (0.2 + 0.4 * rng()));
      x.iso45001 = Math.round(x.iso9001 * (0.1 + 0.3 * rng()));
      x.isoYear = 'sample';
      x.fatal = Math.round((eu ? 0.5 + 3 * rng() : 3 + 15 * rng()) * 100) / 100;
      x.nonfatal = Math.round((eu ? 300 + 1500 * rng() : 50 + 800 * rng()));
      x.inspectors = Math.round((eu ? 0.4 + 1.2 * rng() : 0.05 + 0.6 * rng()) * 100) / 100;
      x.iloYears = 'sample';
      out[c[0]] = x;
    });
  });
  return out;
}

function loadSampleQs_() {
  writeQs_(generateSampleQs_(), 'SAMPLE — synthetic quality and safety values, NOT real ISO or ILO data');
}

/** Menu 2f: ILO health and safety data and World Bank population for every country (free, no key). */
function fetchSafetyData() {
  requireBuilt_();
  startJob_('safety');
}

/** Latest total value per country from an ILOSTAT CSV (rows for both sexes and all workers, where split). */
function parseIlo_(csv, opts) {
  opts = opts || {};
  const rows = Utilities.parseCsv(csv);
  if (!rows.length) return {};
  const h = rows[0].map(x => String(x).trim());
  const ci = n => h.indexOf(n);
  const iArea = ci('ref_area'), iTime = ci('time'), iVal = ci('obs_value'), iSex = ci('sex'), iCls = ci('classif1');
  if (iArea < 0 || iTime < 0 || iVal < 0) throw new Error('unexpected ILOSTAT format (columns ' + h.slice(0, 6).join(', ') + ')');
  const out = {};
  rows.slice(1).forEach(r => {
    if (iSex >= 0 && r[iSex] && r[iSex] !== 'SEX_T') return;
    if (iCls >= 0 && r[iCls] && (opts.classif ? r[iCls] !== opts.classif : !/TOTAL$/.test(r[iCls]))) return;
    const iso = ECO_ALIASES[r[iArea]] || r[iArea], y = Number(r[iTime]), v = Number(r[iVal]);
    if (!iso || !(y > 0) || r[iVal] === '' || isNaN(v)) return;
    if (opts.maxYear && y > opts.maxYear) return; // ILO modelled files run into future years: forecasts are not used
    if (opts.series) (opts.series[iso] = opts.series[iso] || {})[y] = v;
    if (!out[iso] || y > out[iso][1]) out[iso] = [v, y];
  });
  return out;
}

function fetchSafety_() {
  const existing = readQs_();
  let world = [];
  try { world = wbCountries_(); } catch (e) { /* fall back to the countries already known */ }
  const byIso = {};
  world.forEach(c => { byIso[c.iso] = existing[c.iso] ? Object.assign({}, existing[c.iso], { name: c.name, region: c.region }) : qsEmpty_(c.iso, c.name, c.region); });
  Object.keys(existing).forEach(k => { if (!byIso[k]) byIso[k] = existing[k]; });
  readCountries_().forEach(c => { if (!byIso[c.iso]) byIso[c.iso] = qsEmpty_(c.iso, c.name, ''); });
  const isos = Object.keys(byIso);
  // Population (for certificates per million people).
  const pop = wbFetch_(['SP.POP.TOTL'], isos, 2);
  isos.forEach(k => { const p = pop.out[k] && pop.out[k]['SP.POP.TOTL']; if (p) byIso[k].pop = Math.round(p[0]); });
  // ILO: three CSV downloads.
  const years = {}, failed = [];
  Object.keys(ILO_SERIES).forEach(key => {
    const res = UrlFetchApp.fetch(`https://rplumber.ilo.org/data/indicator/?id=${ILO_SERIES[key]}&format=.csv`, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) { failed.push(`${ILO_SERIES[key]} (HTTP ${res.getResponseCode()})`); return; }
    const vals = parseIlo_(res.getContentText());
    Object.keys(vals).forEach(iso => {
      if (!byIso[iso]) return;
      byIso[iso][key] = Math.round(vals[iso][0] * 100) / 100;
      (years[iso] = years[iso] || []).push(vals[iso][1]);
    });
  });
  isos.forEach(k => { if (years[k]) byIso[k].iloYears = yearSpan_(years[k]); });
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const nIlo = isos.filter(k => byIso[k].fatal !== null || byIso[k].inspectors !== null).length;
  const hadIso = Object.keys(existing).some(k => existing[k].iso9001 !== null && existing[k].isoYear !== 'sample');
  writeQs_(byIso, `ILOSTAT safety data (fetched ${stamp}; ${nIlo} countries)` +
    (failed.length ? `. Failed: ${failed.join(', ')}` : '') +
    (hadIso ? '; ISO certificates kept' : '; ISO certificates: paste them via Paste_Data and menu 2g'));
}

/** Indicator keys that have at least one value in the data. */
function qsAvailable_(qs) {
  return QS_INDICATORS.filter(ind => Object.keys(qs).some(k => qsValue_(qs[k], ind[0]) !== null));
}

function qsScope_(qs, scope) {
  const R = region_();
  const all = Object.keys(qs).map(k => qs[k]);
  if (scope === GOV_WORLD) return all;
  if (scope === R.name) {
    const isos = readCountries_().map(c => c.iso);
    return all.filter(c => isos.indexOf(c.iso) >= 0);
  }
  return all.filter(c => c.region === scope);
}

function qsSource_(key) {
  const st = String(getParam_('P_QS_STATUS') || '');
  if (/SAMPLE/.test(st)) return 'SAMPLE data';
  return /^iso/.test(key) ? 'ISO Survey; World Bank population' : 'ILOSTAT (ILO)';
}

function buildQuality_(ss) {
  const sh = resetSheet_(ss, APP.sheets.quality);
  writeBanner_(sh, 'quality');
  const T = top_('quality');
  const R = region_();
  sh.getRange(T, 1, 3, 2).setValues([['Indicator', QS_INDICATORS[0][1]], ['Country', R.defaults.country], ['Compare within', R.name]]);
  sh.getRange(T, 1, 3, 1).setFontWeight('bold');
  sh.getRange(T, 2, 3, 1).setBackground(APP.color.input).setFontWeight('bold')
    .setNote('Pick from the list. The charts, table and facts below redraw within a few seconds; the green NOW SHOWING line confirms it.');
  dropdown_(sh.getRange(T, 2), QS_INDICATORS.map(q => q[1]));
  steps_(sh, T, 4, ['Step 1: choose an indicator, a country and where to compare it (yellow cells).',
    'Step 2: the green NOW SHOWING line confirms your choice; the charts and the facts below redraw.',
    'Step 3: copy the facts in section 3 into a post. Never post SAMPLE numbers; check the data year.']);
  nowShowing_(sh.getRange(T + 3, 1), `=IF(COUNTA(Quality_Safety_Data!$A$${L.qsFirst}:$A)=0,` +
    `"No quality or safety data yet: run ${R.menu} → 2f (ILO safety data) and paste ISO certificates via Paste_Data and 2g (or 2a for sample data).",` +
    `"NOW SHOWING: "&$B$${T}&" · "&$B$${T + 1}&" · compared within "&$B$${T + 2}&".")`);
  sh.getRange(T + 5, 1).setValue(`Run ${R.menu} → 3. Compute (or 2f) to draw the charts.`).setFontStyle('italic');
  [24, 260, 120, 120, 120, 120, 120, 120, 120, 120, 120, 120, 120, 260, 120, 120, 90].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

/** Draws the charts, table and facts on Quality_Safety. Called by Compute, 2f, 2g and onEdit. */
function drawQuality_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.quality);
  if (!sh) return;
  const T = top_('quality');
  const R = region_();
  sh.getCharts().forEach(c => sh.removeChart(c));
  const area = sh.getRange(T + 5, 1, Math.max(sh.getMaxRows() - T - 4, 1), sh.getMaxColumns());
  area.breakApart();
  area.clear();
  const qs = readQs_();
  const isos = Object.keys(qs);
  const heading = (row, text) => sh.getRange(row, 1).setValue(text).setFontWeight('bold').setFontSize(12)
    .setFontColor(APP.color.title).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  if (!isos.length) {
    sh.getRange(T + 5, 1).setValue(`No quality or safety data yet: run ${R.menu} → 2f, and paste ISO certificates via Paste_Data and 2g (or 2a for sample data).`)
      .setFontStyle('italic');
    return;
  }
  const regions = {};
  isos.forEach(k => { if (qs[k].region) regions[qs[k].region] = true; });
  const scopes = [R.name].concat(Object.keys(regions).sort()).concat([GOV_WORLD]);
  dropdown_(sh.getRange(T + 1, 2), isos.map(k => qs[k].name).sort((a, b) => a.localeCompare(b)).slice(0, 500));
  dropdown_(sh.getRange(T + 2, 2), scopes);
  const pick = sh.getRange(T, 2, 3, 1).getValues().map(r => String(r[0]));
  const ind = QS_INDICATORS.find(q => q[1] === pick[0]) || QS_INDICATORS[0];
  const key = ind[0], lower = ind[3] < 0;
  const country = isos.map(k => qs[k]).find(c => c.name === pick[1]) || null;
  const scope = scopes.indexOf(pick[2]) >= 0 ? pick[2] : R.name;
  const inScope = qsScope_(qs, scope);
  const ranked = inScope.filter(c => qsValue_(c, key) !== null)
    .sort((a, b) => (lower ? qsValue_(a, key) - qsValue_(b, key) : qsValue_(b, key) - qsValue_(a, key)) || a.name.localeCompare(b.name));
  const chosen = country ? country.name : '(no country)';
  const yearOf = c => (/^iso/.test(key) ? c.isoYear : c.iloYears) || '';
  const yearsAll = ranked.map(yearOf).join(' ');
  const yMatch = yearsAll.match(/\b(19|20)\d{2}\b/g) || [];
  const count = {};
  yMatch.forEach(y => { count[y] = (count[y] || 0) + 1; });
  const year = Object.keys(count).sort((a, b) => count[b] - count[a] || b - a)[0] || (/sample/.test(yearsAll) ? 'sample year' : 'latest year');
  const DC = 14;
  const r0 = T + 5;
  heading(r0, `1. ${ind[1]} across ${scope}` + (lower ? ' (lower is better; best first)' : ' (higher is better; best first)'));
  sh.getRange(r0 + 1, 2).setValue(`How to read it: ${lower ? 'shorter' : 'longer'} bar = better. ${chosen} is marked "(chosen)". Years differ by country: see the table on the right.` +
    (ranked.length > 45 ? ' Only the best 12 are shown, plus the chosen country.' : ''))
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  let show = ranked;
  if (ranked.length > 45) {
    show = ranked.slice(0, 12);
    if (country && show.indexOf(country) < 0 && qsValue_(country, key) !== null) show = show.concat([country]);
  } else if (country && ranked.indexOf(country) < 0 && qsValue_(country, key) !== null) {
    show = ranked.concat([country]).sort((a, b) => (lower ? qsValue_(a, key) - qsValue_(b, key) : qsValue_(b, key) - qsValue_(a, key)));
  }
  const rankOf = c => ranked.indexOf(c) + 1;
  const mark = c => (c === country ? (ranked.length > 45 && rankOf(c) > 12 ? ` (chosen, #${rankOf(c)})` : ' (chosen)') : '');
  const rows = show.map(c => [shortLabel_(c.name, 32 - mark(c).length) + mark(c), qsValue_(c, key), yearOf(c), c.notes]);
  header_(sh.getRange(r0, DC, 1, 4), ['Country', ind[2], 'Data year', 'Notes']);
  ensureRows_(sh, r0 + rows.length + 120);
  const fmt = /^iso/.test(key) ? '#,##0.0' : '0.00';
  if (rows.length) {
    sh.getRange(r0 + 1, DC, rows.length, 4).setValues(rows);
    sh.getRange(r0 + 1, DC + 1, rows.length, 1).setNumberFormat(fmt);
  }
  const h1 = barHeight_(Math.max(rows.length, 1));
  const maxV = maxOf_(rows, [1]);
  if (rows.length) {
    sh.insertChart(chart_(sh, { kind: 'bar', ranges: [sh.getRange(r0, DC, rows.length + 1, 2)],
      colors: [PALETTE.blue], max: maxV,
      title: `${shortLabel_(ind[2], 32)} in ${shortLabel_(scope, 24)}, ${year}`, src: qsSource_(key),
      width: 660, height: h1, row: r0 + 2, col: 2 }));
  }
  // Comparison: chosen country, median of the scope, median of the world.
  const r1 = r0 + 3 + Math.ceil(h1 / 21) + 2;
  const med = list => median_(list.map(c => qsValue_(c, key)));
  const comp = [[shortLabel_(chosen, 32), country ? qsValue_(country, key) : null],
    [shortLabel_(`Median: ${scope}`, 32), med(inScope)], ['Median: world', med(isos.map(k => qs[k]))]]
    .map(r => [r[0], r[1] === null ? '' : Math.round(r[1] * 100) / 100]);
  heading(r1, `2. ${chosen} compared with the median of ${scope} and of the world`);
  sh.getRange(r1 + 1, 2).setValue(`How to read it: amber = the chosen country; the median is the middle country. ${lower ? 'Lower' : 'Higher'} is better.`)
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  header_(sh.getRange(r1, DC, 1, 2), ['Comparison', ind[2]]);
  sh.getRange(r1 + 1, DC, comp.length, 2).setValues(comp);
  sh.getRange(r1 + 1, DC + 1, comp.length, 1).setNumberFormat(fmt);
  sh.insertChart(chart_(sh, { kind: 'bar', ranges: [sh.getRange(r1, DC, comp.length + 1, 2)], colors: [PALETTE.amber],
    max: maxOf_(comp, [1]), labelChars: longest_(comp, 0),
    title: `${shortLabel_(ind[2], 30)}: ${shortLabel_(chosen, 22)} vs medians, ${year}`, src: qsSource_(key),
    width: 660, height: 300, row: r1 + 2, col: 2 }));
  // Facts for a post.
  const r2 = r1 + 3 + Math.ceil(300 / 21) + 2;
  heading(r2, '3. Facts for a post (built only from the data above; check the years and notes before posting)');
  const facts = [];
  if (/SAMPLE/.test(String(getParam_('P_QS_STATUS')))) facts.push('SAMPLE data: synthetic numbers for testing. Do not post them; load real data with 2f and 2g.');
  const f2 = v => (Math.round(v * 100) / 100).toLocaleString();
  if (ranked.length) {
    const best = ranked[0], worst = ranked[ranked.length - 1];
    facts.push(`${ind[1]}: in ${scope}, the best value is ${best.name} (${f2(qsValue_(best, key))}, ${yearOf(best) || 'year n/a'}) and the weakest ` +
      `${worst.name} (${f2(qsValue_(worst, key))}); the median is ${f2(med(inScope))} (${ranked.length} countries with data).`);
  }
  if (country && qsValue_(country, key) !== null) {
    const v = qsValue_(country, key), m = med(inScope);
    const better = lower ? v <= m : v >= m;
    facts.push(`${country.name}: ${f2(v)} (${yearOf(country) || 'year n/a'})` + (rankOf(country) ? `, rank ${rankOf(country)} of ${ranked.length} in ${scope}` : '') +
      `, ${better ? 'better than or equal to' : 'weaker than'} the median.` + (country.notes ? ` Note: ${country.notes}.` : ''));
  } else if (country) {
    facts.push(`${country.name}: no value for this indicator in the data.`);
  }
  facts.push(`Quality angle (a discussion prompt, not data): ${ind[5]}`);
  facts.push(/^iso/.test(key)
    ? `Source line for the post: ISO Survey of Management System Standard Certifications (${year}); population: World Bank.`
    : `Source line for the post: ILOSTAT, International Labour Organization (${ind[1].toLowerCase()}), latest year per country.`);
  facts.push('Watch out: countries count and report differently (for example records of insured workers only), so compare with care.');
  sh.getRange(r2 + 1, 1, facts.length, 1).setValues(facts.map(f => [f])).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  if (/^SAMPLE/.test(facts[0])) sh.getRange(r2 + 1, 1).setBackground(APP.color.warn).setFontColor('#a50e0e').setFontWeight('bold');
}

// ------------------------------------------------------------------
// Economy: economic indicators for every country (IMF, World Bank, ILOSTAT, UNDP), with a plain-English
// explanation of every indicator, ranking and comparison charts, a country profile and facts for a post
// ------------------------------------------------------------------

/** One economic indicator. dir: 1 = higher is better, -1 = lower is better, 0 = neither (read it in context). */
function eco_(key, group, src, code, dir, name, short, unit, fmt, what, read, example, watch, sample, ilo) {
  return { key, group, src, code, dir, name, short, unit, fmt, what, read, example, watch, sample, ilo: ilo || null,
    label: `${name}, ${unit}` };
}

const ILO_AGE15 = { query: '&sex=SEX_T&classif1=AGE_YTHADULT_YGE15', classif: 'AGE_YTHADULT_YGE15' };

// Sources: IMF = International Monetary Fund DataMapper (World Economic Outlook and Public Finances in Modern History);
// WB = World Bank World Development Indicators; ILO = ILOSTAT; UNDP = Human Development Report; calc = worked out here.
const ECO_INDICATORS = [
  eco_('gdp', 'Growth and output', 'IMF', 'NGDPD', 0, 'GDP (Gross Domestic Product)', 'GDP', 'USD billion', '#,##0.0',
    'the total value of all goods and services the country produced in one year, in US dollars at current prices and exchange rates.',
    'it shows the size of the economy, not how well off people are. Big countries have big GDPs; use GDP per person to compare living standards.',
    '500 means the economy produced goods and services worth about 500 billion US dollars that year.',
    'exchange-rate swings change the dollar value even when the economy itself did not change.', [5, 4000]),
  eco_('growth', 'Growth and output', 'IMF', 'NGDP_RPCH', 1, 'Real GDP growth (inflation-adjusted)', 'Real GDP growth', '% per year', '0.0',
    'how much more (or less) the economy produced than the year before, after removing the effect of rising prices.',
    'positive = the economy grew; negative = it shrank. Poorer countries often grow faster because they start from a lower level.',
    '3.0 means the economy produced about 3% more goods and services than the year before, at constant prices.',
    'one year says little: a quick rebound after a crisis can look like strong growth.', [-2, 7]),
  eco_('gdppc', 'Growth and output', 'IMF', 'NGDPDPC', 1, 'GDP per person (per capita)', 'GDP per person', 'USD', '#,##0',
    'GDP divided by the number of people living in the country: the average economic output per person.',
    'higher usually means higher average incomes. It is an average, so it says nothing about how income is shared (see the Gini index).',
    '12,000 means the economy produced about 12,000 US dollars of goods and services for every resident.',
    'prices differ between countries: a dollar buys more in a low-cost country, so real living standards differ less than these numbers suggest.',
    [500, 90000]),
  eco_('gnipc', 'Growth and output', 'WB', 'NY.GNP.PCAP.CD', 1, 'GNI per person (Gross National Income, Atlas method)', 'GNI per person', 'USD', '#,##0',
    'the income earned by the country\'s residents and businesses, at home and abroad, divided by the population. The World Bank uses it to group countries into low, middle and high income.',
    'close to GDP per person. It is lower where much of the profit goes to foreign owners and higher where residents earn a lot abroad.',
    '4,500 means residents earned on average about 4,500 US dollars each that year (the Atlas method smooths exchange-rate swings).',
    'like GDP per person it is an average and hides inequality.', [500, 90000]),
  eco_('industry', 'Growth and output', 'WB', 'NV.IND.TOTL.ZS', 0, 'Industry share of GDP (manufacturing, mining, construction, utilities)', 'Industry share of GDP', '% of GDP', '0.0',
    'the value added by industry (manufacturing, mining, construction, electricity, gas and water) as a share of GDP. It is the closest free, worldwide measure to industrial production.',
    'neither higher nor lower is simply better: oil and mining economies score high, rich service economies lower. It shows how an economy earns its money.',
    '25 means a quarter of everything the economy produced came from industry.',
    'it is a share of the economy, not growth. The monthly industrial production index is not available free for every country.', [10, 45]),
  eco_('productivity', 'Growth and output', 'ILO', 'GDP_205U_NOC_NB_A', 1, 'Labour productivity (output per worker)', 'Output per worker', 'USD (2015 prices)', '#,##0',
    'GDP divided by the number of people in work, at constant 2015 US dollar prices: how much the average worker produces in a year.',
    'higher means each worker produces more, usually thanks to machines, skills and organisation. Over time it is the main driver of higher wages.',
    '40,000 means the average worker produced goods and services worth about 40,000 US dollars (at 2015 prices) that year.',
    'these are ILO modelled estimates: recent years are estimated, not measured.', [2000, 150000], { query: '', classif: '' }),

  eco_('unemp', 'Jobs and wages', 'ILO', 'UNE_2EAP_SEX_AGE_RT_A', -1, 'Unemployment rate', 'Unemployment rate', '% of labour force', '0.0',
    'people aged 15 and over without a job who are looking for one and could start, as a share of the labour force (everyone working or looking for work).',
    'lower is better. A very low rate can hide people working only a few hours or in informal jobs, which is common in low-income countries.',
    '6.0 means 6 out of every 100 people in the labour force had no job but were looking for one.',
    'these are ILO modelled estimates, so they are comparable across countries but can differ from the national statistics office figure.', [2, 25], ILO_AGE15),
  eco_('emp', 'Jobs and wages', 'ILO', 'EMP_2WAP_SEX_AGE_RT_A', 1, 'Employment rate (employment-to-population ratio)', 'Employment rate', '% of people 15+', '0.0',
    'people in work as a share of everyone aged 15 and over.',
    'higher means more people of working age have a job. It is lower where many people study, have retired or care for family at home.',
    '55 means 55 out of every 100 people aged 15 and over were in work.',
    'any paid work counts, including a few hours a week and informal jobs. ILO modelled estimates.', [35, 75], ILO_AGE15),
  eco_('lfpr', 'Jobs and wages', 'ILO', 'EAP_2WAP_SEX_AGE_RT_A', 1, 'Labour force participation rate', 'Labour force participation', '% of people 15+', '0.0',
    'people working or looking for work as a share of everyone aged 15 and over.',
    'higher means more people take part in the labour market. Ageing populations and long studies lower it.',
    '60 means 60 out of every 100 people aged 15 and over were working or looking for work.',
    'read it with the unemployment rate: high participation with high unemployment means many people look for work but do not find it. ILO modelled estimates.',
    [40, 80], ILO_AGE15),
  eco_('wage', 'Jobs and wages', 'ILO', 'EAR_EMTA_SEX_CUR_NB_A', 1, 'Average monthly earnings of employees', 'Average monthly earnings', 'USD per month', '#,##0',
    'the average gross monthly pay of employees (before tax), converted to US dollars at market exchange rates.',
    'higher means higher pay on average. Compare with care: living costs differ a lot between countries.',
    '1,200 means the average employee earned about 1,200 US dollars a month before tax.',
    'many countries report only every few years, and the dollar value moves with the exchange rate. Check the year.', [100, 6000],
    { query: '&sex=SEX_T&classif1=CUR_TYPE_USD', classif: 'CUR_TYPE_USD' }),
  eco_('minwage', 'Jobs and wages', 'ILO', 'EAR_INEE_CUR_NB_A', 0, 'Monthly minimum wage', 'Monthly minimum wage', 'USD per month', '#,##0',
    'the lowest monthly pay allowed by law, converted to US dollars, as at the end of each year.',
    'neither simply better nor worse: a higher minimum protects low-paid workers but raises costs for employers.',
    '400 means no employee may legally be paid less than about 400 US dollars a month.',
    'a missing value does not mean low pay: countries where pay is set by collective agreements (for example the Nordic countries) have no national minimum wage.',
    [50, 2500], { query: '&classif1=CUR_TYPE_USD', classif: 'CUR_TYPE_USD' }),

  eco_('inflation', 'Prices', 'IMF', 'PCPIPCH', 0, 'Inflation (consumer prices, CPI)', 'Inflation', '% per year', '0.0',
    'the average yearly change in the prices people pay for goods and services (the Consumer Price Index, CPI).',
    'neither higher nor lower is simply better: most central banks aim for about 2% a year. Much higher erodes wages and savings; negative (deflation) can signal weak demand.',
    'if inflation is 5%, the general price level is about 5% higher than a year earlier. This does not mean every product rose by 5%.',
    'core inflation, producer prices (PPI) and the EU\'s harmonised index (HICP) are monthly national figures and are not included.', [0, 30]),

  eco_('lending', 'Money and credit', 'WB', 'FR.INR.LEND', 0, 'Bank lending interest rate', 'Lending interest rate', '%', '0.0',
    'the interest rate banks charge businesses on loans, as reported by the central bank.',
    'lower makes borrowing cheaper for firms. High rates often go with high inflation or risky lending, so read it with inflation.',
    '12 means a typical bank loan cost about 12% interest a year.',
    'not reported for euro-area countries and many others. Central bank policy rates and mortgage rates are not available free for every country.',
    [3, 30]),
  eco_('broadmoney', 'Money and credit', 'WB', 'FM.LBL.BMNY.GD.ZS', 0, 'Broad money (money supply, close to M2/M3)', 'Broad money', '% of GDP', '0.0',
    'cash, bank deposits and similar money held by the public (broad money, close to M2 or M3) as a share of GDP.',
    'it shows how deep the banking system is: higher usually means more people and firms keep their money in banks.',
    '60 means money held in cash and bank accounts equals 60% of one year\'s GDP.',
    'not reported for euro-area countries. It is a level, not the growth of the money supply.', [15, 150]),
  eco_('credit', 'Money and credit', 'WB', 'FS.AST.PRVT.GD.ZS', 0, 'Bank credit to the private sector', 'Credit to private sector', '% of GDP', '0.0',
    'loans and other credit from banks and lenders to households and businesses, as a share of GDP.',
    'higher means firms and households can borrow more easily; very high levels can mean too much debt.',
    '40 means households and firms owed banks and lenders an amount equal to 40% of one year\'s GDP.',
    'a level, not credit growth. Some countries lag several years: check the year.', [5, 150]),

  eco_('debt', 'Public finances', 'IMF', 'GGXWDG_NGDP', -1, 'Government debt (debt-to-GDP ratio)', 'Government debt', '% of GDP', '0.0',
    'everything the government (central, regional and local government and social security) owes, as a share of GDP.',
    'lower usually leaves more room to borrow in a crisis. How much debt a country can carry depends on its interest rates, growth and who lends to it.',
    '60 means the government owes an amount equal to 60% of one year\'s GDP.',
    'rich countries often carry high debt at low interest; poorer countries can struggle at much lower levels.', [10, 150]),
  eco_('balance', 'Public finances', 'IMF', 'GGXCNL_NGDP', 1, 'Government budget balance (fiscal balance)', 'Budget balance', '% of GDP', '0.0',
    'government revenue minus government spending, as a share of GDP. Below zero = a budget deficit (borrowing); above zero = a budget surplus.',
    'higher (a smaller deficit, or a surplus) means less new borrowing. Deficits are normal in recessions.',
    '-3.0 means the government spent more than it collected: a deficit equal to 3% of GDP.',
    'one year can be distorted by a crisis or a one-off sale of state assets.', [-8, 3]),
  eco_('revenue', 'Public finances', 'IMF', 'rev', 0, 'Government revenue', 'Government revenue', '% of GDP', '0.0',
    'all money the government collects (taxes, social contributions, fees and grants) as a share of GDP.',
    'neither simply better nor worse: high-revenue countries usually fund more public services; low revenue can limit schools, health care and roads.',
    '35 means the government collected an amount equal to 35% of GDP.',
    'from the IMF Public Finances in Modern History database, which ends a year or two earlier than the other IMF figures.', [10, 55]),
  eco_('spending', 'Public finances', 'IMF', 'exp', 0, 'Government expenditure', 'Government spending', '% of GDP', '0.0',
    'all government spending (wages, services, investment, social payments and interest) as a share of GDP.',
    'neither simply better nor worse: compare it with revenue. Spending above revenue is the deficit.',
    '40 means the government spent an amount equal to 40% of GDP.',
    'same database as government revenue, so it ends a year or two earlier.', [12, 60]),
  eco_('tax', 'Public finances', 'WB', 'GC.TAX.TOTL.GD.ZS', 0, 'Tax revenue (central government)', 'Tax revenue', '% of GDP', '0.0',
    'taxes collected by the central government as a share of GDP.',
    'shows how much the state raises through taxes. Below about 15% of GDP is often considered too low to fund basic services.',
    '18 means the central government collected taxes equal to 18% of GDP.',
    'central government only: it leaves out regional taxes and social contributions, so federal countries look lower than they are.', [8, 35]),

  eco_('exports', 'Trade and investment', 'WB', 'NE.EXP.GNFS.ZS', 0, 'Exports of goods and services', 'Exports', '% of GDP', '0.0',
    'the value of goods and services sold abroad, as a share of GDP.',
    'shows how open the economy is to selling abroad. Small countries and trading hubs score very high; large economies lower.',
    '40 means sales abroad were worth 40% of GDP.',
    'trading hubs can export more than 100% of GDP because they re-export goods they import.', [10, 90]),
  eco_('imports', 'Trade and investment', 'WB', 'NE.IMP.GNFS.ZS', 0, 'Imports of goods and services', 'Imports', '% of GDP', '0.0',
    'the value of goods and services bought from abroad, as a share of GDP.',
    'shows how much the economy relies on foreign goods and services. Read it together with exports.',
    '35 means purchases from abroad were worth 35% of GDP.',
    'like exports, very high in small countries and trading hubs.', [15, 90]),
  eco_('tradebal', 'Trade and investment', 'calc', '', 0, 'Trade balance (exports minus imports)', 'Trade balance', '% of GDP', '0.0',
    'exports minus imports of goods and services, as a share of GDP. Worked out in this workbook from the two World Bank figures above, only when both are for the same year.',
    'above zero = a trade surplus (sells more abroad than it buys); below zero = a trade deficit. Neither is simply good or bad.',
    '-5.0 means the country bought goods and services from abroad worth 5% of GDP more than it sold.',
    'a deficit can be healthy (importing machines to grow) and a surplus can reflect weak demand at home.', null),
  eco_('currentacc', 'Trade and investment', 'IMF', 'BCA_NGDPD', 0, 'Current account balance', 'Current account balance', '% of GDP', '0.0',
    'the trade balance plus income from abroad (profits, interest) and transfers (such as money sent home by workers abroad), as a share of GDP.',
    'above zero = the country earns more from abroad than it pays; below zero = it relies on money from abroad to cover the gap.',
    '-4.0 means the country paid out 4% of GDP more to the rest of the world than it received.',
    'large, lasting deficits can make a country vulnerable if foreign money stops flowing.', [-12, 10]),
  eco_('fdi', 'Trade and investment', 'WB', 'BX.KLT.DINV.WD.GD.ZS', 0, 'Foreign direct investment (FDI), net inflows', 'FDI net inflows', '% of GDP', '0.0',
    'new investment by foreign companies in businesses, factories and property in the country (minus what they withdrew), as a share of GDP.',
    'higher usually brings jobs, technology and links to global supply chains, but read it with care (see watch out).',
    '3.0 means foreign companies invested an amount equal to 3% of GDP that year.',
    'it swings a lot from year to year, can be negative, and is distorted in financial hubs (for example Luxembourg, Ireland, the Netherlands) where money passes through holding companies.',
    [-2, 10]),
  eco_('reserves', 'Trade and investment', 'WB', 'FI.RES.TOTL.MO', 1, 'Foreign exchange reserves', 'FX reserves', 'months of imports', '0.0',
    'the foreign currency, gold and other reserves held by the central bank, measured as how many months of imports they could pay for.',
    'higher gives more protection against a currency crisis; about 3 months is a common minimum benchmark.',
    '6.0 means the reserves could pay for about six months of imports.',
    'euro-area members hold most reserves at the European Central Bank, so their national figures look low.', [1, 15]),

  eco_('poverty', 'Living standards', 'WB', 'SI.POV.DDAY', -1, 'Poverty rate at $3.00 a day', 'Poverty rate ($3.00 a day)', '% of people', '0.0',
    'the share of people living on less than 3.00 US dollars a day, at 2021 prices adjusted for living costs (purchasing power parity, PPP): the World Bank\'s international extreme-poverty line.',
    'lower is better. Near zero in rich countries, where national poverty lines are much higher.',
    '20 means one in five people lived on less than 3.00 US dollars a day.',
    'household surveys are infrequent, so the year can be several years old.', [0, 60]),
  eco_('gini', 'Living standards', 'WB', 'SI.POV.GINI', -1, 'Gini index (income inequality)', 'Gini index', '0–100', '0.0',
    'how equally income (or consumption) is shared: 0 = everyone has the same, 100 = one person has everything.',
    'lower means more equal. Most countries are between 25 and 60.',
    '35 is moderate inequality, close to many European countries; above 50 is very unequal.',
    'some countries measure income and others consumption, so compare with care. Wealth inequality is not included (no free worldwide source).', [24, 60]),
  eco_('lifeexp', 'Living standards', 'WB', 'SP.DYN.LE00.IN', 1, 'Life expectancy at birth', 'Life expectancy', 'years', '0.0',
    'how many years a newborn baby would live on average if today\'s death rates stayed the same.',
    'higher is better. It sums up health care, nutrition, safety and living conditions in one number.',
    '75 means a child born that year could expect to live about 75 years.',
    'a crisis year (for example a pandemic) can lower it temporarily.', [52, 84]),
  eco_('hdi', 'Living standards', 'UNDP', 'hdi', 1, 'Human Development Index (HDI)', 'Human Development Index', '0–1', '0.000',
    'the United Nations Development Programme\'s (UNDP) summary of health (life expectancy), education (years of schooling) and income (GNI per person).',
    'higher is better, from 0 to 1. The UNDP calls 0.800 and above very high, 0.700 to 0.799 high, 0.550 to 0.699 medium and below 0.550 low.',
    '0.850 is "very high" human development; 0.500 is "low".',
    'published once a year about two years after the data year.', [0.4, 0.97]),
];

const ECO_ALIASES = { UVK: 'XKX', KOS: 'XKX', WBG: 'PSE' }; // IMF and ILO codes that differ from the World Bank's
const ECO_HEAD = ['ISO3', 'Country', 'World Bank region']
  .concat([].concat.apply([], ECO_INDICATORS.map(i => [`${i.short} (${i.unit})`, `${i.short}: year`]))).concat(['Notes']);
const ECO_SOURCE_NAMES = {
  IMF: 'IMF World Economic Outlook', WB: 'World Bank WDI', ILO: 'ILOSTAT (ILO)', UNDP: 'UNDP Human Development Report', calc: 'World Bank WDI (worked out here)',
};

function ecoInd_(key) { return ECO_INDICATORS.find(i => i.key === key); }

/** Latest year the downloads may use: last year. Later years in IMF and ILO files are forecasts and are never used. */
function ecoMaxYear_() { return new Date().getFullYear() - 1; }

// A "latest value" more than this many years old is left out: the World Bank's latest value for a few series is
// decades old (for example Nigeria's exports share: 1960), which would mislead next to current figures.
const ECO_MAX_AGE = 10;
let ECO_OLD_ = 0; // values left out as too old in the current download step

// ------------------------------------------------------------------
// History: the last HISTN years of each indicator per country, kept next to the latest values.
// Economy_History (menu 2h) and AI_Jobs_History (menu 2i): one row per country and indicator, one column per year.
// ------------------------------------------------------------------
const HISTN = 10;
/** The years kept: the last HISTN years up to last year (forecast years are never stored). */
function histYears_() { const y = ecoMaxYear_(); return Array.from({ length: HISTN }, (_, i) => y - HISTN + 1 + i); }
const HIST_FIXED = ['ISO3', 'Country', 'Indicator code', 'Indicator', 'Unit'];
function histHead_() { return HIST_FIXED.concat(histYears_().map(String)); }
function histCfg_(which) {
  return which === 'ai'
    ? { name: APP.sheets.aiHist, help: 'aiHist', head: L.aiHistHead, first: L.aiHistFirst, inds: () => AI_STORED }
    : { name: APP.sheets.ecoHist, help: 'ecoHist', head: L.ecoHistHead, first: L.ecoHistFirst, inds: () => ECO_INDICATORS };
}

function buildHist_(ss, which, keep) {
  const cfg = histCfg_(which), head = histHead_();
  const sh = keep ? dataSheet_(ss, cfg.name, 'ISO3', cfg.head, head) : resetSheet_(ss, cfg.name);
  ensureCols_(sh, head.length);
  writeBanner_(sh, cfg.help);
  sh.getRange(cfg.head, 1, 1, head.length).setNumberFormat('@');
  header_(sh.getRange(cfg.head, 1, 1, head.length), head);
  sh.setFrozenRows(cfg.head);
  sh.setFrozenColumns(2);
  sh.setColumnWidth(2, 200); sh.setColumnWidth(4, 320);
}

/** Every stored series: { iso: { key: { year: value } } }. */
function readHistAll_(which) {
  const cfg = histCfg_(which);
  const sh = SpreadsheetApp.getActive().getSheetByName(cfg.name);
  const out = {};
  if (!sh || sh.getLastRow() < cfg.first) return out;
  const width = Math.min(sh.getLastColumn(), HIST_FIXED.length + 40);
  const head = sh.getRange(cfg.head, 1, 1, width).getValues()[0].map(x => Number(x));
  sh.getRange(cfg.first, 1, sh.getLastRow() - cfg.first + 1, width).getValues().forEach(r => {
    const iso = String(r[0]).trim(), key = String(r[2]).trim();
    if (iso.length !== 3 || !key) return;
    const ser = {};
    for (let i = HIST_FIXED.length; i < width; i++) {
      if (head[i] > 1900 && r[i] !== '' && r[i] !== null && !isNaN(Number(r[i]))) ser[head[i]] = Number(r[i]);
    }
    (out[iso] = out[iso] || {})[key] = ser;
  });
  return out;
}

/** One country's series, read without loading the whole tab (fast enough for a picker change): { key: { year: value } }. */
function readHistCountry_(which, iso) {
  const cfg = histCfg_(which);
  const sh = SpreadsheetApp.getActive().getSheetByName(cfg.name);
  const out = {};
  if (!sh || !iso || sh.getLastRow() < cfg.first) return out;
  const n = sh.getLastRow() - cfg.first + 1;
  const col = sh.getRange(cfg.first, 1, n, 1).getValues().map(r => String(r[0]).trim());
  const a = col.indexOf(iso);
  if (a < 0) return out;
  let b = a;
  while (b + 1 < n && col[b + 1] === iso) b++;
  const width = Math.min(sh.getLastColumn(), HIST_FIXED.length + 40);
  const head = sh.getRange(cfg.head, 1, 1, width).getValues()[0].map(x => Number(x));
  sh.getRange(cfg.first + a, 1, b - a + 1, width).getValues().forEach(r => {
    const ser = {};
    for (let i = HIST_FIXED.length; i < width; i++) {
      if (head[i] > 1900 && r[i] !== '' && r[i] !== null && !isNaN(Number(r[i]))) ser[head[i]] = Number(r[i]);
    }
    out[String(r[2]).trim()] = ser;
  });
  return out;
}

/** Rewrites a history tab from byIso[iso].h = { key: { year: value } }; only years in the window are kept. */
function writeHist_(which, byIso) {
  const cfg = histCfg_(which);
  const sh = SpreadsheetApp.getActive().getSheetByName(cfg.name);
  if (!sh) return;
  const years = histYears_(), head = histHead_();
  const have = sh.getRange(cfg.head, 1, 1, head.length).getValues()[0].map(String);
  if (have.some((h, i) => h !== head[i])) { // a new year has started: move the year columns along
    ensureCols_(sh, head.length);
    sh.getRange(cfg.head, 1, 1, head.length).setNumberFormat('@');
    header_(sh.getRange(cfg.head, 1, 1, head.length), head);
  }
  clearSheetBody_(sh, cfg.first);
  const inds = cfg.inds();
  const rows = [];
  Object.keys(byIso).map(k => byIso[k]).sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
    inds.forEach(ind => {
      const ser = c.h && c.h[ind.key];
      if (!ser || !years.some(y => ser[y] !== undefined)) return;
      rows.push([c.iso, c.name, ind.key, ind.name, ind.unit].concat(years.map(y => (ser[y] === undefined ? '' : ser[y]))));
    });
  });
  if (rows.length) {
    ensureRows_(sh, cfg.first + rows.length);
    sh.getRange(cfg.first, 1, rows.length, head.length).setValues(rows);
  }
}

/** Replaces one indicator's series for a country, rounded like the latest value; years outside the window are dropped. */
function histSet_(byIso, iso, key, ser) {
  const c = byIso[ECO_ALIASES[iso] || iso];
  if (!c) return;
  const ind = ecoInd_(key) || AI_ALL.find(i => i.key === key);
  const d = ind.fmt === '0.000' ? 1000 : ind.fmt === '0.00' ? 100 : ind.fmt === '#,##0' ? 1 : 10;
  const ys = histYears_(), out = {};
  Object.keys(ser || {}).forEach(y => {
    const v = ser[y];
    if (ys.indexOf(Number(y)) >= 0 && v !== null && v !== '' && v !== undefined && !isNaN(Number(v))) out[Number(y)] = Math.round(Number(v) * d) / d;
  });
  c.h = c.h || {};
  if (Object.keys(out).length) c.h[key] = out; else delete c.h[key];
}

/** Drops an indicator's stored series for every country (before a successful new download of it). */
function histClear_(byIso, key) { Object.keys(byIso).forEach(k => { if (byIso[k].h) delete byIso[k].h[key]; }); }

function buildEconomyData_(ss, keep) {
  const sh = keep ? dataSheet_(ss, APP.sheets.economyData, 'ISO3', L.ecoHead, ECO_HEAD) : resetSheet_(ss, APP.sheets.economyData);
  ensureCols_(sh, ECO_HEAD.length);
  writeBanner_(sh, 'economyData');
  header_(sh.getRange(L.ecoHead, 1, 1, ECO_HEAD.length), ECO_HEAD);
  sh.getRange(L.ecoHead, 1, 1, ECO_HEAD.length).setWrap(true);
  sh.setRowHeight(L.ecoHead, 60);
  const notes = ['ISO3 country code (World Bank list)', '', 'World Bank region']
    .concat([].concat.apply([], ECO_INDICATORS.map(i => [`${i.name}. Source: ${ECO_SOURCE_NAMES[i.src]}${i.code && i.src !== 'UNDP' ? ' (' + i.code + ')' : ''}.`,
      'Year of the value on the left ("sample" = synthetic)'])))
    .concat(['Values that look out of line or need care: check before using']);
  sh.getRange(L.ecoHead, 1, 1, ECO_HEAD.length).setNotes([notes]);
  sh.setFrozenRows(L.ecoHead);
  sh.setFrozenColumns(2);
  sh.setColumnWidth(2, 200); sh.setColumnWidth(3, 190); sh.setColumnWidth(ECO_HEAD.length, 320);
}

/** { iso: { iso, name, region, v: { key: [value, year] }, notes } } */
function readEco_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.economyData);
  const out = {};
  if (!sh || sh.getLastRow() < L.ecoFirst) return out;
  sh.getRange(L.ecoFirst, 1, sh.getLastRow() - L.ecoFirst + 1, ECO_HEAD.length).getValues().forEach(r => {
    const iso = String(r[0]).trim();
    if (iso.length !== 3) return;
    const v = {};
    ECO_INDICATORS.forEach((ind, i) => {
      const x = r[3 + 2 * i];
      if (x !== '' && x !== null && !isNaN(Number(x))) v[ind.key] = [Number(x), String(r[4 + 2 * i] || '')];
    });
    out[iso] = { iso, name: String(r[1]), region: String(r[2]), v, notes: String(r[ECO_HEAD.length - 1] || '') };
  });
  return out;
}

function ecoValue_(c, key) { return c && c.v[key] ? c.v[key][0] : null; }
function ecoYear_(c, key) { return c && c.v[key] ? c.v[key][1] : ''; }

function writeEco_(byIso, status) {
  const sh = sheet_(APP.sheets.economyData);
  clearSheetBody_(sh, L.ecoFirst);
  const rows = Object.keys(byIso).map(k => byIso[k]).sort((a, b) => a.name.localeCompare(b.name)).map(c => {
    // Trade balance: worked out only when exports and imports are for the same year.
    delete c.v.tradebal;
    if (c.v.exports && c.v.imports && c.v.exports[1] === c.v.imports[1]) {
      c.v.tradebal = [Math.round((c.v.exports[0] - c.v.imports[0]) * 10) / 10, c.v.exports[1]];
    }
    if (c.h) {
      delete c.h.tradebal;
      const ex = c.h.exports || {}, im = c.h.imports || {}, tb = {};
      Object.keys(ex).forEach(y => { if (im[y] !== undefined) tb[y] = Math.round((ex[y] - im[y]) * 10) / 10; });
      if (Object.keys(tb).length) c.h.tradebal = tb;
    }
    const notes = [];
    const val = k => ecoValue_(c, k);
    if (val('inflation') !== null && val('inflation') > 50) notes.push('very high inflation');
    if (val('fdi') !== null && Math.abs(val('fdi')) > 20) notes.push('FDI far from other countries: possibly a financial hub');
    if (val('exports') !== null && val('exports') > 100) notes.push('exports above 100% of GDP: re-exports through a trading hub');
    return [c.iso, c.name, c.region || ''].concat([].concat.apply([], ECO_INDICATORS.map(i => (c.v[i.key] ? c.v[i.key] : ['', '']))))
      .concat([notes.join('; ')]);
  });
  if (rows.length) {
    ensureRows_(sh, L.ecoFirst + rows.length);
    sh.getRange(L.ecoFirst, 1, rows.length, ECO_HEAD.length).setValues(rows);
  }
  writeHist_('eco', byIso);
  if (status) setParam_('P_ECO_STATUS', status);
}

/** Synthetic economic values (NOT real statistics) for every country in the code's region blocks. */
function generateSampleEco_() {
  const rng = mulberry32_(20261221);
  const out = {};
  Object.keys(REGIONS).forEach(key => {
    REGIONS[key].countries.forEach(c => {
      if (out[c[0]]) return;
      const x = { iso: c[0], name: c[3], region: sampleWbRegion_(key, c[0]), v: {}, notes: '' };
      ECO_INDICATORS.forEach(ind => {
        if (!ind.sample) return;
        const d = ind.fmt === '0.000' ? 1000 : ind.fmt === '#,##0' ? 1 : 10;
        x.v[ind.key] = [Math.round((ind.sample[0] + (ind.sample[1] - ind.sample[0]) * rng()) * d) / d, 'sample'];
      });
      out[c[0]] = x;
    });
  });
  return out;
}

function loadSampleEco_() {
  writeEco_(generateSampleEco_(), 'SAMPLE — synthetic economic values, NOT real IMF, World Bank, ILO or UNDP data');
}

/** Menu 2h: economic indicators for every country (IMF, World Bank, ILOSTAT, UNDP; free, no key). */
function fetchEconomyData() {
  requireBuilt_();
  startJob_('economy');
}

/** Every country (World Bank list), keeping real values already downloaded and dropping SAMPLE values. */
function ecoBase_() {
  const existing = readEco_();
  const byIso = {};
  let world = [];
  try { world = wbCountries_(); } catch (e) { /* keep the countries already known */ }
  const clean = c => {
    const v = {};
    Object.keys(c.v).forEach(k => { if (c.v[k][1] !== 'sample') v[k] = c.v[k]; });
    return v;
  };
  world.forEach(w => { byIso[w.iso] = { iso: w.iso, name: w.name, region: w.region, v: existing[w.iso] ? clean(existing[w.iso]) : {}, notes: '' }; });
  Object.keys(existing).forEach(k => { if (!byIso[k]) byIso[k] = Object.assign({}, existing[k], { v: clean(existing[k]) }); });
  readCountries_().forEach(c => { if (!byIso[c.iso]) byIso[c.iso] = { iso: c.iso, name: c.name, region: '', v: {}, notes: '' }; });
  const hist = readHistAll_('eco');
  Object.keys(byIso).forEach(k => { byIso[k].h = hist[k] || {}; });
  return byIso;
}

function ecoSet_(byIso, iso, key, value, year) {
  const c = byIso[ECO_ALIASES[iso] || iso];
  if (!c || value === null || value === undefined || isNaN(Number(value))) return false;
  if (Number(year) < ecoMaxYear_() - ECO_MAX_AGE) { ECO_OLD_++; delete c.v[key]; return false; }
  const ind = ecoInd_(key);
  const d = ind.fmt === '0.000' ? 1000 : ind.fmt === '#,##0' ? 1 : 10;
  c.v[key] = [Math.round(Number(value) * d) / d, String(year)];
  return true;
}

/** Failures per source, kept between the steps of a download. */
function ecoFails_(part, msg) {
  const p = PropertiesService.getDocumentProperties();
  let f = {};
  try { f = JSON.parse(p.getProperty('ECO_FAILS') || '{}'); } catch (e) { f = {}; }
  if (part) {
    if (msg) f[part] = msg; else delete f[part];
    p.setProperty('ECO_FAILS', JSON.stringify(f));
  }
  return f;
}

function ecoFetchImf_(byIso) {
  const fails = [];
  let sources = {};
  const meta = UrlFetchApp.fetch('https://www.imf.org/external/datamapper/api/v1/indicators', { muteHttpExceptions: true });
  if (meta.getResponseCode() === 200) {
    try { sources = JSON.parse(meta.getContentText()).indicators || {}; } catch (e) { sources = {}; }
  }
  const maxY = ecoMaxYear_();
  const editions = {};
  ECO_INDICATORS.filter(i => i.src === 'IMF').forEach(ind => {
    const res = UrlFetchApp.fetch(`https://www.imf.org/external/datamapper/api/v1/${ind.code}`, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) { fails.push(`${ind.code} (HTTP ${res.getResponseCode()})`); return; }
    let vals;
    try { vals = JSON.parse(res.getContentText()).values[ind.code]; } catch (e) { fails.push(`${ind.code} (unreadable)`); return; }
    histClear_(byIso, ind.key);
    Object.keys(vals || {}).forEach(iso => {
      const years = Object.keys(vals[iso]).map(Number).filter(y => y <= maxY && vals[iso][y] !== null).sort((a, b) => b - a);
      if (years.length) ecoSet_(byIso, iso, ind.key, vals[iso][years[0]], years[0]);
      const ser = {};
      years.forEach(y => { ser[y] = vals[iso][y]; });
      histSet_(byIso, iso, ind.key, ser);
    });
    const s = sources[ind.code] && sources[ind.code].source;
    if (s) editions[ind.key] = String(s).trim();
  });
  PropertiesService.getDocumentProperties().setProperty('ECO_IMF_SOURCES', JSON.stringify(editions));
  ecoFails_('IMF', fails.length ? `IMF ${fails.join(', ')}` : '');
}

/** Report year of a UNDP link (2026 for ".../2026_HDR/HDR26_..."), or 0 when the link has another form. */
function hdiReportYear_(url) {
  const m = String(url).match(/(\d{4})_HDR\//) || String(url).match(/HDR(\d{2})_Composite/);
  return m ? (m[1].length === 4 ? Number(m[1]) : 2000 + Number(m[1])) : 0;
}

/** Links to the UNDP "composite indices complete time series" files, newest report first. */
function hdiLinks_() {
  const found = {};
  try {
    const res = UrlFetchApp.fetch('https://hdr.undp.org/data-center/documentation-and-downloads', { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      (res.getContentText().match(/(?:https:\/\/hdr\.undp\.org)?\/sites\/default\/files\/\d{4}_HDR\/HDR\d{2}_Composite_indices_complete_time_series\.csv/g) || [])
        .forEach(u => { found[u.indexOf('http') === 0 ? u : 'https://hdr.undp.org' + u] = true; });
    }
  } catch (e) { /* the page could not be read: the guesses below and the Settings link remain */ }
  if (!Object.keys(found).length) {
    // The usual address pattern, for this year's and next year's report.
    const y = new Date().getFullYear();
    [y + 1, y].forEach(r => { found[`https://hdr.undp.org/sites/default/files/${r}_HDR/HDR${String(r).slice(2)}_Composite_indices_complete_time_series.csv`] = true; });
  }
  return Object.keys(found).sort((a, b) => hdiReportYear_(b) - hdiReportYear_(a));
}

function ecoFetchHdi_(byIso) {
  const p = PropertiesService.getDocumentProperties();
  p.deleteProperty('ECO_HDI_NOTE');
  const cell = String(getParam_('P_HDI_URL') || '').trim();
  const cellYear = hdiReportYear_(cell);
  const links = hdiLinks_();
  // Newer UNDP reports first, then the link on Settings, then any other report found.
  const tries = links.filter(u => cellYear && hdiReportYear_(u) > cellYear);
  if (cell) tries.push(cell);
  links.forEach(u => { if (tries.indexOf(u) < 0) tries.push(u); });
  if (!tries.length) { ecoFails_('UNDP', 'UNDP: no download link on Settings'); return; }
  let rows = null, used = '', lastCode = 0;
  for (let t = 0; t < tries.length && !rows; t++) {
    const res = UrlFetchApp.fetch(tries[t], { muteHttpExceptions: true });
    lastCode = res.getResponseCode();
    if (lastCode !== 200) continue;
    const r = Utilities.parseCsv(res.getContentText());
    const h = (r[0] || []).map(x => String(x).trim());
    if (h.indexOf('iso3') >= 0 && h.some(x => /^hdi_\d{4}$/.test(x))) { rows = r; used = tries[t]; }
  }
  if (!rows) { ecoFails_('UNDP', `UNDP HDI (HTTP ${lastCode} or unexpected file: check the link on Settings)`); return; }
  if (used !== cell) {
    setParam_('P_HDI_URL', used);
    p.setProperty('ECO_HDI_NOTE', `UNDP: used the newest report found (${hdiReportYear_(used) || 'link'}); its link is now on Settings`);
  }
  const h = rows[0].map(x => String(x).trim());
  const iIso = h.indexOf('iso3');
  const maxY = ecoMaxYear_();
  const cols = h.map((x, i) => { const m = x.match(/^hdi_(\d{4})$/); return m ? [i, Number(m[1])] : null; }).filter(c => c && c[1] <= maxY)
    .sort((a, b) => b[1] - a[1]);
  histClear_(byIso, 'hdi');
  rows.slice(1).forEach(r => {
    const iso = String(r[iIso]).trim();
    const ok = i => r[i] !== '' && r[i] !== undefined && !isNaN(Number(r[i]));
    const hit = cols.find(([i]) => ok(i));
    if (hit) ecoSet_(byIso, iso, 'hdi', Number(r[hit[0]]), hit[1]);
    const ser = {};
    cols.forEach(([i, y]) => { if (ok(i)) ser[y] = Number(r[i]); });
    histSet_(byIso, iso, 'hdi', ser);
  });
  ecoFails_('UNDP', '');
}

function ecoFetchWb_(byIso) {
  const inds = ECO_INDICATORS.filter(i => i.src === 'WB');
  const ys = histYears_();
  const res = wbFetch_(inds.map(i => i.code), Object.keys(byIso), 2, 150 * 1000, [Math.min(ys[0], ecoMaxYear_() - ECO_MAX_AGE), ys[ys.length - 1]]);
  if (res.refused) { ecoFails_('WB', 'World Bank refused the download (its firewall): run 2h again later'); return; }
  if (!res.partial) inds.forEach(ind => histClear_(byIso, ind.key));
  Object.keys(res.out).forEach(iso => inds.forEach(ind => {
    const got = res.out[iso][ind.code];
    if (got) ecoSet_(byIso, iso, ind.key, got[0], got[1]);
    if (res.hist[iso] && res.hist[iso][ind.code]) histSet_(byIso, iso, ind.key, res.hist[iso][ind.code]);
  }));
  ecoFails_('WB', res.partial ? `World Bank: ${res.partial} countries not reached in time (run 2h again)` : '');
}

function ecoFetchIlo_(byIso) {
  const fails = [];
  const maxY = ecoMaxYear_();
  ECO_INDICATORS.filter(i => i.src === 'ILO').forEach(ind => {
    const url = `https://rplumber.ilo.org/data/indicator/?id=${ind.code}${ind.ilo.query}&timefrom=${maxY - 12}&format=.csv`;
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) { fails.push(`${ind.code} (HTTP ${res.getResponseCode()})`); return; }
    let vals;
    const series = {};
    try { vals = parseIlo_(res.getContentText(), { classif: ind.ilo.classif, maxYear: maxY, series }); } catch (e) { fails.push(`${ind.code} (${e.message})`); return; }
    histClear_(byIso, ind.key);
    Object.keys(vals).forEach(iso => ecoSet_(byIso, iso, ind.key, vals[iso][0], vals[iso][1]));
    Object.keys(series).forEach(iso => histSet_(byIso, iso, ind.key, series[iso]));
  });
  ecoFails_('ILO', fails.length ? `ILOSTAT ${fails.join(', ')}` : '');
}

/** One step of the economy download: 'imf' (IMF and UNDP), 'wb' (World Bank) or 'ilo' (ILOSTAT). */
function ecoStep_(part) {
  const byIso = ecoBase_();
  ECO_OLD_ = 0;
  try {
    if (part === 'imf') { ecoFetchImf_(byIso); ecoFetchHdi_(byIso); }
    if (part === 'wb') ecoFetchWb_(byIso);
    if (part === 'ilo') ecoFetchIlo_(byIso);
  } catch (e) {
    ecoFails_(part.toUpperCase(), `${part.toUpperCase()} download failed: ${e.message}`);
  }
  const p = PropertiesService.getDocumentProperties();
  let old = {};
  try { old = JSON.parse(p.getProperty('ECO_OLD') || '{}'); } catch (e) { old = {}; }
  old[part] = ECO_OLD_;
  p.setProperty('ECO_OLD', JSON.stringify(old));
  writeEco_(byIso, ecoStatusText_(byIso));
}

function ecoStatusText_(byIso) {
  const isos = Object.keys(byIso);
  const n = src => isos.filter(k => ECO_INDICATORS.some(i => i.src === src && byIso[k].v[i.key])).length;
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const f = ecoFails_();
  const failed = Object.keys(f).map(k => f[k]).filter(Boolean);
  let old = {};
  try { old = JSON.parse(PropertiesService.getDocumentProperties().getProperty('ECO_OLD') || '{}'); } catch (e) { old = {}; }
  const nOld = Object.keys(old).reduce((a, k) => a + (Number(old[k]) || 0), 0);
  return `Economic data (fetched ${stamp}): IMF ${n('IMF')} countries · World Bank ${n('WB')} · ILOSTAT ${n('ILO')} · UNDP ${n('UNDP')}` +
    (nOld ? `; ${nOld} values older than ${ecoMaxYear_() - ECO_MAX_AGE} left out` : '') +
    `; history ${histYears_()[0]}–${ecoMaxYear_()} kept for ${isos.filter(k => byIso[k].h && Object.keys(byIso[k].h).length).length} countries` +
    (PropertiesService.getDocumentProperties().getProperty('ECO_HDI_NOTE') ? `. ${PropertiesService.getDocumentProperties().getProperty('ECO_HDI_NOTE')}` : '') +
    (failed.length ? `. Failed: ${failed.join('; ')}` : '');
}

function ecoSource_(ind) {
  const st = String(getParam_('P_ECO_STATUS') || '');
  if (/SAMPLE/.test(st)) return 'SAMPLE data';
  return { IMF: 'IMF World Economic Outlook', WB: 'World Bank WDI', ILO: 'ILOSTAT (ILO)', UNDP: 'UNDP', calc: 'World Bank WDI' }[ind.src];
}

/** Full source line for a post, naming the IMF edition when known. */
function ecoSourceLine_(ind) {
  if (ind.src === 'IMF') {
    let ed = {};
    try { ed = JSON.parse(PropertiesService.getDocumentProperties().getProperty('ECO_IMF_SOURCES') || '{}'); } catch (e) { ed = {}; }
    return `International Monetary Fund (IMF), ${ed[ind.key] || 'World Economic Outlook'}`;
  }
  return {
    WB: `World Bank, World Development Indicators (${ind.code})`,
    ILO: `ILOSTAT, International Labour Organization (${ind.code.replace(/_A$/, '')})`,
    UNDP: 'United Nations Development Programme (UNDP), Human Development Report',
    calc: 'World Bank, World Development Indicators (exports minus imports, worked out by the author)',
  }[ind.src];
}

/** A number with the indicator's decimals and thousands separators, plus its unit. */
function ecoFmt_(ind, v, withUnit) {
  if (v === null || v === undefined || v === '') return 'no value';
  const d = ind.fmt === '0.000' ? 3 : ind.fmt === '0.00' ? 2 : ind.fmt === '#,##0' ? 0 : 1;
  const s = Number(v).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',').replace(/^-/, '−');
  if (!withUnit) return s;
  if (/^%/.test(ind.unit)) return `${s}${ind.unit}`;
  if (/^0–1/.test(ind.unit)) return `${s} (scale ${ind.unit})`;
  return `${s} ${ind.unit}`;
}

function ecoDirText_(ind) {
  return ind.dir > 0 ? 'Higher is better.' : ind.dir < 0 ? 'Lower is better.'
    : 'Neither higher nor lower is simply better: see "How to read it".';
}

function ecoScope_(eco, scope) {
  const R = region_();
  const all = Object.keys(eco).map(k => eco[k]);
  if (scope === GOV_WORLD) return all;
  if (scope === R.name) {
    const isos = readCountries_().map(c => c.iso);
    return all.filter(c => isos.indexOf(c.iso) >= 0);
  }
  return all.filter(c => c.region === scope);
}

function buildEconomy_(ss) {
  const sh = resetSheet_(ss, APP.sheets.economy);
  writeBanner_(sh, 'economy');
  const T = top_('economy');
  const R = region_();
  sh.getRange(T, 1, 3, 2).setValues([['Indicator', ecoInd_('growth').label], ['Country', R.defaults.country], ['Compare within', R.name]]);
  sh.getRange(T, 1, 3, 1).setFontWeight('bold');
  sh.getRange(T, 2, 3, 1).setBackground(APP.color.input).setFontWeight('bold')
    .setNote('Pick from the list. The explanation, charts, country profile and facts below redraw within a few seconds; the green NOW SHOWING line confirms it.');
  dropdown_(sh.getRange(T, 2), ECO_INDICATORS.map(i => i.label));
  steps_(sh, T, 4, ['Step 1: choose an indicator, a country and where to compare it (yellow cells).',
    'Step 2: read "What this number means" first: it says what the indicator measures and which way is better.',
    'Step 3: the charts, the country profile (all indicators) and the facts for a post follow. Never post SAMPLE numbers.']);
  nowShowing_(sh.getRange(T + 3, 1), `=IF(COUNTA(Economy_Data!$A$${L.ecoFirst}:$A)=0,` +
    `"No economic data yet: run ${R.menu} → 2h (IMF, World Bank, ILO and UNDP data, free) or 2a for sample data.",` +
    `"NOW SHOWING: "&$B$${T}&" · "&$B$${T + 1}&" · compared within "&$B$${T + 2}&".")`);
  sh.getRange(T + 5, 1).setValue(`Run ${R.menu} → 3. Compute (or 2h) to draw the charts.`).setFontStyle('italic');
  [24, 300, 120, 120, 120, 150, 120, 120, 120, 120, 120, 120, 120, 240, 120, 120, 260].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

/** Draws the explanation, charts, country profile and facts on Economy. Called by Compute, 2h and onEdit. */
function drawEconomy_() {
  drawIndicatorTab_({
    sheet: APP.sheets.economy, top: 'economy', inds: ECO_INDICATORS, def: 'growth', read: readEco_, status: 'P_ECO_STATUS',
    source: ecoSource_, sourceLine: ecoSourceLine_, menu: '2h', what: 'economic',
    noData: '(IMF, World Bank, ILO and UNDP; free, no key)', hist: (iso, key) => readHistCountry_('eco', iso)[key] || {},
  });
}

/**
 * Shared engine for the indicator tabs (Economy, AI_and_Jobs): explanation, situation lines, ranking and comparison
 * charts, optional extra sections (cfg.extra), a profile of the chosen country and facts for a post.
 */
/** Section 3 of an indicator tab: the chosen country's value for each of the last HISTN years, a chart and plain readings. */
function drawTrend_(cfg, x) {
  const { sh, DC, ind, country, chosen, sample, heading, note, putChart, facts } = x;
  let r = x.r;
  const years = histYears_(), y0 = years[0], y1 = years[years.length - 1];
  heading(r, `3. ${chosen}: ${ind.short} over the last ${HISTN} years (${y0}–${y1})`);
  const lines = [];
  const done = () => {
    lines.forEach((t, i) => note(r + 1 + i, t));
    return r + lines.length + 3;
  };
  if (sample) {
    lines.push(`SAMPLE data has one made-up value per country and no history. The real downloads (menu ${cfg.menu}) keep every year from ${y0} to ${y1} for every country.`);
    return done();
  }
  if (!country) { lines.push('Pick a country in the yellow country cell to see its last ten years.'); return done(); }
  const ser = cfg.hist ? cfg.hist(country.iso, ind.key) : {};
  const have = years.filter(y => ser[y] !== undefined);
  if (!have.length) {
    lines.push(ecoValue_(country, ind.key) === null
      ? `No yearly values for ${chosen} between ${y0} and ${y1}: the source does not publish this indicator for this country.`
      : `No yearly history is stored yet. Run ${cfg.menu} again: since version 4.6 it keeps every year from ${y0} to ${y1}, not only the latest.`);
    return done();
  }
  if (have.length === 1) {
    lines.push(`Only one year is available (${have[0]}: ${ecoFmt_(ind, ser[have[0]], true)}), so there is no change over time to show.` +
      (ind.key === 'aipi' ? ' The IMF has published this index for 2023 only.' : ''));
    return done();
  }
  const a = have[0], b = have[have.length - 1], va = ser[a], vb = ser[b];
  const diff = vb - va;
  const pts = /^%/.test(ind.unit) ? 'percentage points' : '';
  const size = pts ? `${ecoFmt_(ind, Math.abs(diff), false)} ${pts}`
    : `${ecoFmt_(ind, Math.abs(diff), false)}${va !== 0 ? ` (${Math.round(Math.abs(diff / va) * 100)}%)` : ''}`;
  const better = ind.dir === 0 || diff === 0 ? '' : (diff > 0) === (ind.dir > 0) ? ', an improvement' : ', a worsening';
  const change = diff === 0 ? 'no change' : `${diff > 0 ? 'up' : 'down'} ${size}${better}`;
  const hi = have.reduce((m, y) => (ser[y] > ser[m] ? y : m), a), lo = have.reduce((m, y) => (ser[y] < ser[m] ? y : m), a);
  lines.push(`How to read it: one bar per year, oldest on the left. From ${ecoFmt_(ind, va, true)} in ${a} to ${ecoFmt_(ind, vb, true)} in ${b}: ${change}.`);
  lines.push(`Highest: ${ecoFmt_(ind, ser[hi], true)} (${hi}); lowest: ${ecoFmt_(ind, ser[lo], true)} (${lo}).`);
  const missing = years.filter(y => y >= a && y <= b && ser[y] === undefined);
  if (missing.length) lines.push(`No value for ${missing.join(', ')}: the source has not published those years for this country. An empty bar is a gap, not a zero.`);
  if (b < y1) lines.push(`The latest year with a value is ${b}: ${y1} figures are not published yet for this country. The next download picks them up when they appear.`);
  if (a > y0 && !missing.length) lines.push(`Values start in ${a}: the source has nothing earlier in this ten-year window for this country.`);
  if (ind.src === 'IMF') lines.push('IMF figures for the latest year or two can still be estimates, and the IMF revises them in later editions.');
  lines.push('Sources revise past figures, so older years can differ a little from an earlier download.');
  if (ind.dir === 0) lines.push('This indicator has no "better" direction, so a rise or fall is neither good nor bad on its own.');
  const rows = years.map(y => [String(y), ser[y] === undefined ? '' : ser[y]]);
  x.tableHead(r, DC, ['Year', ind.short]);
  sh.getRange(r + 1, DC, rows.length, 1).setNumberFormat('@'); // years as labels, not as a number series
  sh.getRange(r + 1, DC, rows.length, 2).setValues(rows);
  sh.getRange(r + 1, DC + 1, rows.length, 1).setNumberFormat(ind.fmt);
  const vals = have.map(y => ser[y]);
  const lineRows = r + 1 + lines.length + 1;
  putChart({ kind: 'column', ranges: [sh.getRange(r, DC, rows.length + 1, 2)], colors: [PALETTE.teal],
    max: Math.max.apply(null, vals.concat([0])), min: Math.min.apply(null, vals.concat([0])),
    title: `${x.unitTitle}: ${shortLabel_(chosen, 22)}, by year ${y0}–${y1}`, src: cfg.source(ind),
    width: 660, height: 300, row: lineRows, col: 2 });
  facts.push(`${chosen}, ${ind.short}: ${ecoFmt_(ind, va, true)} in ${a}, ${ecoFmt_(ind, vb, true)} in ${b} (${change}).`);
  lines.forEach((t, i) => note(r + 1 + i, t));
  return lineRows + Math.ceil(300 / 21) + 2;
}

function drawIndicatorTab_(cfg) {
  const sh = SpreadsheetApp.getActive().getSheetByName(cfg.sheet);
  if (!sh) return;
  const T = top_(cfg.top);
  const R = region_();
  // Charts already on the tab are updated in place (faster than removing and inserting them); extras are removed.
  const oldCharts = sh.getCharts();
  let used = 0;
  // Sheets refreshes a chart's numbers by itself when its cells change, so a chart whose title, ranges and
  // options are unchanged since the last redraw is left alone (each chart update costs about a second).
  const props = PropertiesService.getDocumentProperties(), sigKey = 'CHART_SIG_' + cfg.sheet;
  let oldSigs = [];
  try { oldSigs = JSON.parse(props.getProperty(sigKey) || '[]'); } catch (e) { oldSigs = []; }
  if (oldSigs.length !== oldCharts.length) oldSigs = [];
  const newSigs = [];
  const putChart = spec => {
    const i = used++, o = oldCharts[i];
    const sig = JSON.stringify(spec, (k, v) => (v && typeof v.getA1Notation === 'function' ? v.getA1Notation() : v));
    newSigs.push(sig);
    if (o && oldSigs[i] === sig) return;
    if (o) sh.updateChart(chart_(sh, spec, o)); else sh.insertChart(chart_(sh, spec));
  };
  const area = sh.getRange(T + 5, 1, Math.max(sh.getMaxRows() - T - 4, 1), sh.getMaxColumns());
  area.breakApart();
  area.clear();
  const eco = cfg.read();
  const isos = Object.keys(eco);
  const status = String(getParam_(cfg.status) || '');
  const sample = /SAMPLE/.test(status);
  const pick = sh.getRange(T, 2, 3, 1).getValues().map(r => String(r[0]));
  const ind = cfg.inds.find(i => i.label === pick[0]) || cfg.inds.find(i => i.key === cfg.def);
  const key = ind.key, lower = ind.dir < 0;
  // Headings and reading notes are styled together at the end (a few grouped calls keep the picker redraw fast).
  // Text overflows into empty cells by default after clear(), so no wrap setting is needed.
  const heads = [], notes = [], tableHeads = [];
  // Table headers: values written now, styled together at the end like the headings.
  const tableHead = (row, col, values) => {
    sh.getRange(row, col, 1, values.length).setValues([values]);
    tableHeads.push(`${colLetter_(col)}${row}:${colLetter_(col + values.length - 1)}${row}`);
  };
  const heading = (row, text) => { sh.getRange(row, 1).setValue(text); heads.push(`A${row}`); };
  const note = (row, text) => { sh.getRange(row, 2).setValue(text); notes.push(`B${row}`); };
  const styleText = () => {
    oldCharts.slice(used).forEach(c => sh.removeChart(c));
    props.setProperty(sigKey, JSON.stringify(newSigs));
    if (heads.length) sh.getRangeList(heads).setFontWeight('bold').setFontSize(12).setFontColor(APP.color.title);
    if (notes.length) sh.getRangeList(notes).setFontStyle('italic').setFontSize(9).setFontColor('#555555');
    if (tableHeads.length) {
      sh.getRangeList(tableHeads).setFontWeight('bold').setBackground(APP.color.header).setFontColor(APP.color.headerText).setVerticalAlignment('middle');
    }
  };

  // What this number means: always shown, also before any data is loaded.
  const r0 = T + 5;
  heading(r0, `What this number means: ${ind.name} (${ind.unit})`);
  const explain = [
    `What it measures: ${ind.what}`,
    `How to read it: ${ind.read}`,
    `Which way is better: ${ecoDirText_(ind)}`,
    `Example: ${ind.example}`,
    `Watch out: ${ind.watch}`,
    `Source: ${cfg.sourceLine(ind)}. Group: ${ind.group}.`,
  ];
  sh.getRange(r0 + 1, 2, explain.length, 1).setValues(explain.map(x => [x]));
  sh.getRange(r0 + 1, 1, explain.length, 17).setBackground('#e8f0fe');

  // The situation: what the reader is looking at right now, and what to keep in mind.
  let r1 = r0 + explain.length + 2;
  if (cfg.preface) {
    heading(r1, 'Read this first');
    sh.getRange(r1 + 1, 2, cfg.preface.length, 1).setValues(cfg.preface.map(x => [x]));
    sh.getRange(r1 + 1, 1, cfg.preface.length, 17).setBackground('#fef7e0');
    r1 += cfg.preface.length + 2;
  }
  heading(r1, 'What you are looking at now');
  const situation = [];
  if (!isos.length) {
    situation.push(`No ${cfg.what} data is loaded yet, so there are no charts. Run ${R.menu} → ${cfg.menu} to download real data for every country ` +
      `${cfg.noData}, or 2a for SAMPLE data to try the tab.`);
    sh.getRange(r1 + 1, 2, situation.length, 1).setValues(situation.map(x => [x]));
    styleText();
    return;
  }
  const regions = {};
  isos.forEach(k => { if (eco[k].region) regions[eco[k].region] = true; });
  const scopes = [R.name].concat(Object.keys(regions).sort()).concat([GOV_WORLD]);
  dropdown_(sh.getRange(T + 1, 2), isos.map(k => eco[k].name).sort((a, b) => a.localeCompare(b)).slice(0, 500));
  dropdown_(sh.getRange(T + 2, 2), scopes);
  const country = isos.map(k => eco[k]).find(c => c.name === pick[1]) || null;
  const scope = scopes.indexOf(pick[2]) >= 0 ? pick[2] : R.name;
  const inScope = ecoScope_(eco, scope);
  const val = c => ecoValue_(c, key);
  const order = (a, b) => (lower ? val(a) - val(b) : val(b) - val(a)) || a.name.localeCompare(b.name);
  const ranked = inScope.filter(c => val(c) !== null).sort(order);
  const chosen = country ? country.name : '(no country)';
  const years = ranked.map(c => ecoYear_(c, key)).filter(y => /^\d{4}$/.test(y)).map(Number);
  const count = {};
  years.forEach(y => { count[y] = (count[y] || 0) + 1; });
  const year = Object.keys(count).sort((a, b) => count[b] - count[a] || b - a)[0] || (sample ? 'sample year' : 'latest year');
  const med = list => median_(list.map(val));
  const mScope = med(inScope), mWorld = med(isos.map(k => eco[k]));
  if (sample) situation.push(`SAMPLE data: these are synthetic numbers made up for testing, NOT real statistics. Do not post or quote them; run ${cfg.menu} for real data.`);
  if (!ranked.length) {
    situation.push(`No country in ${scope} has a value for ${ind.short}. Choose another indicator or "compare within" a wider group, such as ${GOV_WORLD}.`);
  } else {
    situation.push((ranked.length === inScope.length ? `All ${ranked.length} countries in ${scope} have a value. `
      : `${ranked.length} of ${inScope.length} countries in ${scope} have a value; the others are left out of the ranking and the median. `) +
      `Median (the middle country): ${ecoFmt_(ind, mScope, true)}.`);
    if (ranked.length < 5) situation.push(`Only ${ranked.length} countries have a value here, so the ranking and the median say little. Compare within a wider group for context.`);
  }
  if (country && val(country) === null) {
    situation.push(`${country.name} has no value for this indicator. That usually means the source does not publish it for this country, ` +
      `or its latest figure is more than ${ECO_MAX_AGE} years old and was left out (watch out: ${ind.watch}) It is not a zero.`);
  } else if (country) {
    situation.push(`${country.name}: ${ecoFmt_(ind, val(country), true)} in ${ecoYear_(country, key) || 'an unknown year'}.` +
      (country.notes ? ` Note: ${country.notes}.` : ''));
    if (inScope.indexOf(country) < 0) situation.push(`${country.name} is not in ${scope}: it is shown for comparison but has no rank there.`);
  } else {
    situation.push('No country chosen: pick one in the yellow country cell.');
  }
  if (years.length) {
    const lo = Math.min.apply(null, years), hi = Math.max.apply(null, years);
    if (hi - lo >= 2) situation.push(`Data years differ by country (${lo} to ${hi}): each country shows its latest figure, so newer and older figures sit side by side. The year of each is in the table on the right.`);
  }
  if (ind.src === 'IMF' && Number(year) >= ecoMaxYear_()) {
    situation.push(`IMF figures for ${year} are partly IMF estimates: the World Economic Outlook is published before every country has final data. IMF forecasts for later years are not used.`);
  }
  if (ind.src === 'ILO' && /modelled/.test(ind.watch)) situation.push('These are ILO modelled estimates: the ILO fills gaps with a model so every country can be compared.');
  if (ranked.some(c => val(c) < 0)) situation.push('Some values are below zero: those bars point left of the zero line.');
  if (ind.dir === 0) situation.push('This indicator has no "better" direction, so the ranking simply goes from the highest to the lowest value.');
  sh.getRange(r1 + 1, 2, situation.length, 1).setValues(situation.map(x => [x]));
  if (sample) sh.getRange(r1 + 1, 2).setBackground(APP.color.warn).setFontColor('#a50e0e').setFontWeight('bold');
  const r2 = r1 + situation.length + 2;
  if (!ranked.length) { styleText(); return; }

  // 1. Ranking.
  const DC = 14;
  heading(r2, `1. ${ind.name} across ${scope}` + (lower ? ' (lower is better; best first)' : ind.dir > 0 ? ' (higher is better; best first)' : ' (highest first)'));
  note(r2 + 1, `How to read it: ${lower ? 'shorter bar = better' : ind.dir > 0 ? 'longer bar = better' : 'longer bar = higher value, not necessarily better'}. ` +
    `${chosen} is marked "(chosen)".` + (ranked.length > 45 ? ' Only the top 12 are shown, plus the chosen country.' : ''));
  let show = ranked;
  if (ranked.length > 45) {
    show = ranked.slice(0, 12);
    if (country && show.indexOf(country) < 0 && val(country) !== null) show = show.concat([country]);
  } else if (country && ranked.indexOf(country) < 0 && val(country) !== null) {
    show = ranked.concat([country]).sort(order);
  }
  const rankOf = c => ranked.indexOf(c) + 1;
  const mark = c => (c === country ? (ranked.length > 45 && rankOf(c) > 12 ? ` (chosen, #${rankOf(c)})` : ' (chosen)') : '');
  const rows = show.map(c => [shortLabel_(c.name, 32 - mark(c).length) + mark(c), val(c), ecoYear_(c, key), c.notes]);
  tableHead(r2, DC, ['Country', ind.short, 'Data year', 'Notes']);
  ensureRows_(sh, r2 + rows.length + 160);
  sh.getRange(r2 + 1, DC, rows.length, 4).setValues(rows);
  sh.getRange(r2 + 1, DC + 1, rows.length, 1).setNumberFormat(ind.fmt);
  const h1 = barHeight_(rows.length);
  const minOf = list => list.reduce((m, r) => Math.min(m, Number(r[1]) || 0), 0);
  const unitTitle = `${shortLabel_(ind.short, 28)}, ${ind.unit}`;
  putChart({ kind: 'bar', ranges: [sh.getRange(r2, DC, rows.length + 1, 2)], colors: [PALETTE.blue],
    max: maxOf_(rows, [1]), min: minOf(rows),
    title: `${unitTitle}, ${shortLabel_(scope, 24)}, ${year}` + (lower ? ' (lowest first)' : ''), src: cfg.source(ind),
    width: 660, height: h1, row: r2 + 2, col: 2 });

  // 2. The chosen country against the medians.
  const r3 = r2 + 3 + Math.ceil(h1 / 21) + 2;
  const comp = [[shortLabel_(chosen, 32), country ? val(country) : null], [shortLabel_(`Median: ${scope}`, 32), mScope], ['Median: world', mWorld]]
    .map(r => [r[0], r[1] === null ? '' : r[1]]);
  heading(r3, `2. ${chosen} compared with the median of ${scope} and of the world`);
  note(r3 + 1, `How to read it: amber bars; the median is the middle country, so half the countries are above it and half below. ${ecoDirText_(ind)}`);
  tableHead(r3, DC, ['Comparison', ind.short]);
  sh.getRange(r3 + 1, DC, comp.length, 2).setValues(comp);
  sh.getRange(r3 + 1, DC + 1, comp.length, 1).setNumberFormat(ind.fmt);
  putChart({ kind: 'bar', ranges: [sh.getRange(r3, DC, comp.length + 1, 2)], colors: [PALETTE.amber],
    max: maxOf_(comp, [1]), min: minOf(comp),
    title: `${unitTitle}: ${shortLabel_(chosen, 22)} vs medians, ${year}`, src: cfg.source(ind),
    width: 660, height: 300, row: r3 + 2, col: 2 });

  // 3. The chosen country over the last HISTN years.
  const extraFacts = [];
  let r4 = drawTrend_(cfg, { sh, DC, r: r3 + 3 + Math.ceil(300 / 21) + 2, ind, country, chosen, sample, heading, note, putChart, tableHead, facts: extraFacts, unitTitle });
  // 4. Country profile: every indicator for the chosen country, with the median and a plain reading.
  if (cfg.extra) {
    r4 = cfg.extra({ sh, T, DC, r: r4, ind, eco, isos, country, chosen, scope, inScope, year, sample, heading, note, putChart, tableHead, facts: extraFacts });
  }
  heading(r4, `4. Profile of ${chosen}: every indicator against the median of ${scope}`);
  note(r4 + 1, '"Reading" says whether the value is above or below the median, and whether that is better, worse or neither for this indicator.');
  const prof = cfg.inds.map(i => {
    const v = country ? ecoValue_(country, i.key) : null;
    const m = median_(inScope.map(c => ecoValue_(c, i.key)));
    let reading = 'no value for this country';
    if (v !== null && m !== null) {
      const side = v > m ? 'above' : v < m ? 'below' : 'equal to';
      reading = side === 'equal to' ? 'equal to the median'
        : i.dir === 0 ? `${side} the median (neither better nor worse)`
          : `${side} the median: ${(side === 'above') === (i.dir > 0) ? 'better' : 'weaker'}`;
    } else if (v !== null) reading = 'no median: too few countries with a value';
    return [i.name, v === null ? '' : v, country ? ecoYear_(country, i.key) : '', m === null ? '' : Math.round(m * 1000) / 1000, i.unit, reading];
  });
  tableHead(r4 + 2, 2, ['Indicator', chosen, 'Year', `Median: ${scope}`, 'Unit', 'Reading']);
  ensureRows_(sh, r4 + prof.length + 40);
  sh.getRange(r4 + 3, 2, prof.length, 6).setValues(prof);
  sh.getRange(r4 + 3, 3, prof.length, 3).setNumberFormats(cfg.inds.map(i => [i.fmt, '@', i.fmt]));
  bandRows_(sh, r4 + 3, prof.length, 7);

  // 5. Facts for a post.
  const r5 = r4 + 3 + prof.length + 2;
  heading(r5, '5. Facts for a post (built only from the data above; check the years and notes before posting)');
  const facts = [];
  if (sample) facts.push(`SAMPLE data: synthetic numbers for testing. Do not post them; load real data with ${cfg.menu}.`);
  const best = ranked[0], worst = ranked[ranked.length - 1];
  const yr = c => ecoYear_(c, key) || 'year n/a';
  facts.push(ind.dir === 0
    ? `${ind.name}: in ${scope}, the highest value is ${best.name} (${ecoFmt_(ind, val(best), true)}, ${yr(best)}) and the lowest ${worst.name} ` +
      `(${ecoFmt_(ind, val(worst), true)}, ${yr(worst)}); the median is ${ecoFmt_(ind, mScope, true)} (${ranked.length} countries with data).`
    : `${ind.name}: in ${scope}, the best value is ${best.name} (${ecoFmt_(ind, val(best), true)}, ${yr(best)}) and the weakest ${worst.name} ` +
      `(${ecoFmt_(ind, val(worst), true)}, ${yr(worst)}); the median is ${ecoFmt_(ind, mScope, true)} (${ranked.length} countries with data).`);
  if (country && val(country) !== null) {
    const v = val(country);
    const side = mScope === null ? '' : v > mScope ? 'above' : v < mScope ? 'below' : 'equal to';
    facts.push(`${country.name}: ${ecoFmt_(ind, v, true)} (${yr(country)})` +
      (rankOf(country) ? `, ${ind.dir === 0 ? 'number' : 'rank'} ${rankOf(country)} of ${ranked.length} in ${scope}${ind.dir === 0 ? ' counting from the highest' : ''}` : '') +
      (side ? `, ${side} the median of ${ecoFmt_(ind, mScope, true)}.` : '.') + (country.notes ? ` Note: ${country.notes}.` : ''));
  } else if (country) {
    facts.push(`${country.name}: no value for this indicator in the data.`);
  }
  facts.push(`In plain words (explanation, not data): ${ind.name} is ${ind.what}`);
  extraFacts.forEach(f => facts.push(f));
  facts.push(`Source line for the post: ${cfg.sourceLine(ind)}; latest year per country.`);
  facts.push(`Watch out: ${ind.watch}`);
  sh.getRange(r5 + 1, 1, facts.length, 1).setValues(facts.map(f => [f]));
  if (sample) sh.getRange(r5 + 1, 1).setBackground(APP.color.warn).setFontColor('#a50e0e').setFontWeight('bold');
  styleText();
}

// ------------------------------------------------------------------
// AI_and_Jobs: how many workers are in jobs exposed to generative AI (ILO), how prepared each country is for AI
// (IMF), next to unemployment. Exposure is a potential, not a count of jobs lost: the tab says so everywhere.
// ------------------------------------------------------------------

/** One AI-and-jobs measure. pick = false: stored and charted but not offered in the indicator picker. */
function aiInd_(key, src, dir, name, short, unit, fmt, what, read, example, watch, pick) {
  return { key, src, dir, name, short, unit, fmt, what, read, example, watch, group: 'AI and jobs', pick: pick !== false,
    label: `${name}, ${unit}` };
}

const AI_GROUPS = [ // ILO generative AI exposure gradient codes (classif1) and plain names
  ['g4', 'GAI_GRADIENT_4', 'Highest exposure (group 4)'],
  ['g3', 'GAI_GRADIENT_3', 'Significant exposure (group 3)'],
  ['g2', 'GAI_GRADIENT_2', 'Moderate exposure (group 2)'],
  ['g1', 'GAI_GRADIENT_1', 'Low exposure (group 1)'],
  ['minimal', 'GAI_GRADIENT_5', 'Minimal exposure'],
  ['gx', 'GAI_GRADIENT_X', 'Not elsewhere classified'],
];
const AI_ILO_SERIES = 'EMP_TEMP_SEX_GAI_NB_A';

const AI_ALL = [
  aiInd_('g4', 'ILO', 0, 'Workers in jobs with the highest generative AI exposure', 'Highest GenAI exposure', '% of employed', '0.0',
    'the share of all workers whose occupation is in the ILO\'s highest exposure group: most of the job\'s tasks could be done or changed by generative AI (GenAI) tools.',
    'higher means more workers whose daily work could change a lot. It is neither good nor bad on its own: exposed jobs can be automated or made more productive.',
    '7.5 means about 7 or 8 workers out of every 100 are in jobs where most tasks are highly exposed to generative AI.',
    'exposure is a potential, not jobs lost. Typical examples are clerical and office support jobs.'),
  aiInd_('g34', 'ILO', 0, 'Workers in jobs with significant or highest exposure (groups 3 and 4)', 'Exposure groups 3–4', '% of employed', '0.0',
    'the share of all workers in the ILO\'s two most exposed groups: jobs where many or most tasks could be done or changed by generative AI.',
    'a wider measure than the highest group alone. Rich, office-based economies score higher than farming-based ones.',
    '28 means about 28 out of every 100 workers are in jobs with significant or highest exposure.',
    'exposure is a potential, not jobs lost; whether the work is replaced or helped depends on how firms use the tools.'),
  aiInd_('g14', 'ILO', 0, 'Workers in jobs with some generative AI exposure (groups 1 to 4)', 'Exposure groups 1–4', '% of employed', '0.0',
    'the share of all workers in any of the ILO\'s four exposure groups, from low to highest exposure.',
    'the broadest measure: any job where at least some tasks could be done or changed by generative AI.',
    '45 means 45 out of every 100 workers are in a job with at least some exposure.',
    'groups 1 and 2 mostly mean a few tasks change, not the whole job.'),
  aiInd_('minimal', 'ILO', 0, 'Workers in jobs with minimal generative AI exposure', 'Minimal exposure', '% of employed', '0.0',
    'the share of all workers whose occupation the ILO rates as only minimally exposed to generative AI.',
    'higher means more work that generative AI is unlikely to change soon, often manual or hands-on work.',
    '24 means about 24 out of every 100 workers are in minimally exposed jobs.',
    'minimal is not zero, and other kinds of automation (machines, robots) are not measured here.'),
  aiInd_('g4w', 'ILO', 0, 'Women in jobs with the highest generative AI exposure', 'Women, highest exposure', '% of employed women', '0.0',
    'the share of working women whose occupation is in the highest exposure group.',
    'compare it with the figure for men: where women work more often in clerical and office jobs, their exposure is higher.',
    '10 means 10 out of every 100 working women are in the highest exposure group.',
    'a higher share for women reflects which jobs they do, not anything about women themselves.'),
  aiInd_('g4m', 'ILO', 0, 'Men in jobs with the highest generative AI exposure', 'Men, highest exposure', '% of employed men', '0.0',
    'the share of working men whose occupation is in the highest exposure group.',
    'compare it with the figure for women.',
    '5 means 5 out of every 100 working men are in the highest exposure group.',
    'same caveat as for women: it reflects the mix of jobs.'),
  aiInd_('aipi', 'IMF', 1, 'AI Preparedness Index (IMF)', 'AI Preparedness Index', '0–1', '0.00',
    'the International Monetary Fund\'s score of how ready a country is to use AI: digital infrastructure, people\'s skills and the labour market, innovation, and laws and regulation.',
    'higher is better, from 0 to 1. A well-prepared country is better placed to gain from AI and to help workers whose jobs change.',
    '0.75 is close to the best-prepared countries; 0.35 means much of the groundwork is still missing.',
    'available for one year only (2023), so it cannot show change over time.'),
  aiInd_('unemp', 'ECO', -1, 'Unemployment rate (from the Economy tab)', 'Unemployment rate', '% of labour force', '0.0',
    'people aged 15 and over without a job who are looking for one, as a share of the labour force (ILO modelled estimates, the same figure as on the Economy tab).',
    'lower is better. It is shown next to AI exposure for context only: unemployment has many causes, and no official statistic yet counts jobs lost to AI.',
    '6.0 means 6 out of every 100 people in the labour force had no job but were looking for one.',
    'it comes from the Economy tab: if it is empty here, run menu 2h.'),
  aiInd_('g3', 'ILO', 0, 'Workers in significant-exposure jobs (group 3)', 'Exposure group 3', '% of employed', '0.0', '', '', '', '', false),
  aiInd_('g2', 'ILO', 0, 'Workers in moderate-exposure jobs (group 2)', 'Exposure group 2', '% of employed', '0.0', '', '', '', '', false),
  aiInd_('g1', 'ILO', 0, 'Workers in low-exposure jobs (group 1)', 'Exposure group 1', '% of employed', '0.0', '', '', '', '', false),
  aiInd_('gx', 'ILO', 0, 'Workers in jobs not elsewhere classified', 'Not elsewhere classified', '% of employed', '0.0', '', '', '', '', false),
  aiInd_('g34w', 'ILO', 0, 'Women in exposure groups 3 and 4', 'Women, groups 3–4', '% of employed women', '0.0', '', '', '', '', false),
  aiInd_('g34m', 'ILO', 0, 'Men in exposure groups 3 and 4', 'Men, groups 3–4', '% of employed men', '0.0', '', '', '', '', false),
];
const AI_INDICATORS = AI_ALL.filter(i => i.pick);
const AI_STORED = AI_ALL.filter(i => ['g34', 'g14', 'unemp'].indexOf(i.key) < 0); // g34, g14 are worked out; unemp comes from Economy_Data
const AI_HEAD = ['ISO3', 'Country', 'World Bank region']
  .concat([].concat.apply([], AI_STORED.map(i => [`${i.short} (${i.unit})`, `${i.short}: year`]))).concat(['Notes']);

/** Read first: shown on AI_and_Jobs above every chart, whatever indicator is chosen. */
const AI_PREFACE = [
  'Exposure means how much of a job\'s tasks generative AI could do or change. It is a potential, not a count of jobs lost.',
  'An exposed job can be automated (tasks replaced) or augmented (the worker helped and made more productive); the data cannot tell which.',
  'Unemployment has many causes (the economy, interest rates, seasons). It is shown next to AI exposure for context, not as an effect of AI: no official statistic yet counts jobs lost to AI.',
  '"Not elsewhere classified" is the ILO\'s code X: workers the ILO did not place in an exposure group. It does not mean those jobs are safe from AI.',
  'Data: ILO estimates of employment by generative AI exposure group (from labour force surveys); the IMF AI Preparedness Index (2023 only).',
];

function buildAiData_(ss, keep) {
  const sh = keep ? dataSheet_(ss, APP.sheets.aiData, 'ISO3', L.aiHead, AI_HEAD) : resetSheet_(ss, APP.sheets.aiData);
  ensureCols_(sh, AI_HEAD.length);
  writeBanner_(sh, 'aiData');
  header_(sh.getRange(L.aiHead, 1, 1, AI_HEAD.length), AI_HEAD);
  sh.getRange(L.aiHead, 1, 1, AI_HEAD.length).setWrap(true);
  sh.setRowHeight(L.aiHead, 60);
  sh.getRange(L.aiHead, 1, 1, AI_HEAD.length).setNotes([['ISO3 country code (World Bank list)', '', 'World Bank region']
    .concat([].concat.apply([], AI_STORED.map(i => [`${i.name}. Source: ${i.src === 'IMF' ? 'IMF AI Preparedness Index' : 'ILOSTAT, employment by generative AI exposure'}.`,
      'Year of the value on the left ("sample" = synthetic)'])))
    .concat(['Values that need care: check before using'])]);
  sh.setFrozenRows(L.aiHead);
  sh.setFrozenColumns(2);
  sh.setColumnWidth(2, 200); sh.setColumnWidth(3, 190); sh.setColumnWidth(AI_HEAD.length, 320);
}

/** { iso: { iso, name, region, v: { key: [value, year] }, notes } }, with worked-out groups and unemployment from Economy_Data. */
function readAi_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.aiData);
  const out = {};
  if (!sh || sh.getLastRow() < L.aiFirst) return out;
  sh.getRange(L.aiFirst, 1, sh.getLastRow() - L.aiFirst + 1, AI_HEAD.length).getValues().forEach(r => {
    const iso = String(r[0]).trim();
    if (iso.length !== 3) return;
    const v = {};
    AI_STORED.forEach((ind, i) => {
      const x = r[3 + 2 * i];
      if (x !== '' && x !== null && !isNaN(Number(x))) v[ind.key] = [Number(x), String(r[4 + 2 * i] || '')];
    });
    const sum = keys => (keys.every(k => v[k]) ? [Math.round(keys.reduce((a, k) => a + v[k][0], 0) * 10) / 10, v[keys[0]][1]] : null);
    const g34 = sum(['g3', 'g4']), g14 = sum(['g1', 'g2', 'g3', 'g4']);
    if (g34) v.g34 = g34;
    if (g14) v.g14 = g14;
    out[iso] = { iso, name: String(r[1]), region: String(r[2]), v, notes: String(r[AI_HEAD.length - 1] || '') };
  });
  // Unemployment from Economy_Data: only its ISO3 column and the unemployment value and year are read (keeps the picker fast).
  const esh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.economyData);
  if (esh && esh.getLastRow() >= L.ecoFirst) {
    const n = esh.getLastRow() - L.ecoFirst + 1, c = 4 + 2 * ECO_INDICATORS.findIndex(i => i.key === 'unemp');
    const isoCol = esh.getRange(L.ecoFirst, 1, n, 1).getValues(), uCol = esh.getRange(L.ecoFirst, c, n, 2).getValues();
    isoCol.forEach((r, i) => {
      const k = String(r[0]).trim(), x = uCol[i][0];
      if (out[k] && x !== '' && x !== null && !isNaN(Number(x))) out[k].v.unemp = [Number(x), String(uCol[i][1] || '')];
    });
  }
  return out;
}

function writeAi_(byIso, status) {
  const sh = sheet_(APP.sheets.aiData);
  clearSheetBody_(sh, L.aiFirst);
  const rows = Object.keys(byIso).map(k => byIso[k]).sort((a, b) => a.name.localeCompare(b.name)).map(c =>
    [c.iso, c.name, c.region || ''].concat([].concat.apply([], AI_STORED.map(i => (c.v[i.key] ? c.v[i.key] : ['', '']))))
      .concat([c.notes || '']));
  if (rows.length) {
    ensureRows_(sh, L.aiFirst + rows.length);
    sh.getRange(L.aiFirst, 1, rows.length, AI_HEAD.length).setValues(rows);
  }
  writeHist_('ai', byIso);
  if (status) setParam_('P_AI_STATUS', status);
}

/** Synthetic AI-and-jobs values (NOT real statistics) for every country in the code's region blocks. */
function generateSampleAi_() {
  const rng = mulberry32_(20261222);
  const out = {};
  const r1 = x => Math.round(x * 10) / 10;
  Object.keys(REGIONS).forEach(key => {
    REGIONS[key].countries.forEach(c => {
      if (out[c[0]]) return;
      const rich = key === 'EUROPE' ? 1 : 0.4;
      const g = { g4: (1 + 9 * rng()) * rich, g3: (4 + 12 * rng()) * rich, g2: 4 + 8 * rng(), g1: 3 + 5 * rng(), minimal: 10 + 20 * rng() };
      g.gx = Math.max(0, 100 - g.g4 - g.g3 - g.g2 - g.g1 - g.minimal);
      const v = {};
      Object.keys(g).forEach(k => { v[k] = [r1(g[k]), 'sample']; });
      v.g4w = [r1(g.g4 * (1.2 + 0.6 * rng())), 'sample'];
      v.g4m = [r1(g.g4 * (0.6 + 0.3 * rng())), 'sample'];
      v.g34w = [r1((g.g3 + g.g4) * (1.1 + 0.4 * rng())), 'sample'];
      v.g34m = [r1((g.g3 + g.g4) * (0.7 + 0.3 * rng())), 'sample'];
      v.aipi = [Math.round((0.25 + 0.3 * rich + 0.25 * rng()) * 100) / 100, 'sample'];
      out[c[0]] = { iso: c[0], name: c[3], region: sampleWbRegion_(key, c[0]), v, notes: '' };
    });
  });
  return out;
}

function loadSampleAi_() {
  writeAi_(generateSampleAi_(), 'SAMPLE — synthetic AI and jobs values, NOT real ILO or IMF data');
}

/** Menu 2i: generative AI exposure of jobs (ILO) and AI preparedness (IMF) for every country (free, no key). */
function fetchAiData() {
  requireBuilt_();
  startJob_('ai');
}

/** Latest year of ILO exposure data per country, as shares of employment by group, for all workers, women and men. */
function parseAiIlo_(csv, maxYear) {
  const rows = Utilities.parseCsv(csv);
  if (!rows.length) return {};
  const h = rows[0].map(x => String(x).trim());
  const ci = n => h.indexOf(n);
  const iA = ci('ref_area'), iS = ci('sex'), iC = ci('classif1'), iT = ci('time'), iV = ci('obs_value'), iO = ci('obs_status');
  if (iA < 0 || iS < 0 || iC < 0 || iT < 0 || iV < 0) throw new Error('unexpected ILOSTAT format (columns ' + h.slice(0, 7).join(', ') + ')');
  const cell = {}; // iso|year|sex -> { classif: value }
  const unreliable = {};
  rows.slice(1).forEach(r => {
    const iso = ECO_ALIASES[r[iA]] || r[iA], y = Number(r[iT]), v = Number(r[iV]);
    if (!iso || !(y > 0) || y > maxYear || r[iV] === '' || isNaN(v)) return;
    const k = `${iso}|${y}|${r[iS]}`;
    (cell[k] = cell[k] || {})[r[iC]] = v;
    if (iO >= 0 && r[iO] === 'U') unreliable[`${iso}|${y}`] = true;
  });
  const out = {};
  Object.keys(cell).forEach(k => {
    const [iso, y, sex] = k.split('|');
    if (sex !== 'SEX_T' || !(cell[k].GAI_GRADIENT_TOTAL > 0)) return;
    if (!out[iso]) out[iso] = { year: Number(y), years: [] };
    out[iso].years.push(Number(y));
    if (Number(y) > out[iso].year) out[iso].year = Number(y);
  });
  const sharesFor = (iso, y) => {
    const share = (sex, codes) => {
      const c = cell[`${iso}|${y}|${sex}`];
      if (!c || !(c.GAI_GRADIENT_TOTAL > 0) || codes.some(x => c[x] === undefined)) return null;
      return codes.reduce((a, x) => a + c[x], 0) / c.GAI_GRADIENT_TOTAL * 100;
    };
    const v = {};
    AI_GROUPS.forEach(([key, code]) => { v[key] = share('SEX_T', [code]); });
    v.g4w = share('SEX_F', ['GAI_GRADIENT_4']);
    v.g4m = share('SEX_M', ['GAI_GRADIENT_4']);
    v.g34w = share('SEX_F', ['GAI_GRADIENT_3', 'GAI_GRADIENT_4']);
    v.g34m = share('SEX_M', ['GAI_GRADIENT_3', 'GAI_GRADIENT_4']);
    return v;
  };
  Object.keys(out).forEach(iso => {
    const y = out[iso].year;
    out[iso].v = sharesFor(iso, y);
    out[iso].unreliable = !!unreliable[`${iso}|${y}`];
    out[iso].byYear = {}; // every survey year: { key: { year: share } }
    out[iso].years.forEach(yy => {
      const v = sharesFor(iso, yy);
      Object.keys(v).forEach(k => { if (v[k] !== null) (out[iso].byYear[k] = out[iso].byYear[k] || {})[yy] = v[k]; });
    });
  });
  return out;
}

function aiStep_() {
  const existing = readAi_();
  const byIso = {};
  let world = [];
  try { world = wbCountries_(); } catch (e) { /* keep the countries already known */ }
  const clean = c => {
    const v = {};
    AI_STORED.forEach(i => { if (c.v[i.key] && c.v[i.key][1] !== 'sample') v[i.key] = c.v[i.key]; });
    return v;
  };
  world.forEach(w => { byIso[w.iso] = { iso: w.iso, name: w.name, region: w.region, v: existing[w.iso] ? clean(existing[w.iso]) : {}, notes: '' }; });
  Object.keys(existing).forEach(k => { if (!byIso[k]) byIso[k] = Object.assign({}, existing[k], { v: clean(existing[k]), notes: '' }); });
  readCountries_().forEach(c => { if (!byIso[c.iso]) byIso[c.iso] = { iso: c.iso, name: c.name, region: '', v: {}, notes: '' }; });
  const hist = readHistAll_('ai');
  Object.keys(byIso).forEach(k => { byIso[k].h = hist[k] || {}; });
  const maxY = ecoMaxYear_(), oldest = maxY - ECO_MAX_AGE;
  const fails = [];
  // ILO: employment by generative AI exposure group.
  try {
    const res = UrlFetchApp.fetch(`https://rplumber.ilo.org/data/indicator/?id=${AI_ILO_SERIES}&timefrom=${oldest}&format=.csv`, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) fails.push(`ILOSTAT ${AI_ILO_SERIES} (HTTP ${res.getResponseCode()})`);
    else {
      const got = parseAiIlo_(res.getContentText(), maxY);
      AI_STORED.filter(i => i.src === 'ILO').forEach(i => histClear_(byIso, i.key));
      Object.keys(got).forEach(iso => {
        const c = byIso[iso];
        if (!c) return;
        Object.keys(got[iso].byYear).forEach(k => histSet_(byIso, iso, k, got[iso].byYear[k]));
        if (got[iso].year < oldest) return;
        Object.keys(got[iso].v).forEach(k => {
          if (got[iso].v[k] !== null) c.v[k] = [Math.round(got[iso].v[k] * 10) / 10, String(got[iso].year)];
          else delete c.v[k];
        });
        if (got[iso].unreliable) c.notes = 'some ILO figures for this year are flagged as unreliable (small survey samples)';
      });
    }
  } catch (e) { fails.push(`ILOSTAT (${e.message})`); }
  // IMF: AI Preparedness Index.
  try {
    const res = UrlFetchApp.fetch('https://www.imf.org/external/datamapper/api/v1/AI_PI', { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) fails.push(`IMF AI_PI (HTTP ${res.getResponseCode()})`);
    else {
      const vals = JSON.parse(res.getContentText()).values.AI_PI || {};
      histClear_(byIso, 'aipi');
      Object.keys(vals).forEach(code => {
        const c = byIso[ECO_ALIASES[code] || code];
        const years = Object.keys(vals[code]).map(Number).filter(y => y <= maxY && y >= oldest && vals[code][y] !== null).sort((a, b) => b - a);
        if (c && years.length) c.v.aipi = [Math.round(Number(vals[code][years[0]]) * 100) / 100, String(years[0])];
        const ser = {};
        years.forEach(y => { ser[y] = vals[code][y]; });
        histSet_(byIso, code, 'aipi', ser);
      });
    }
  } catch (e) { fails.push(`IMF AI_PI (${e.message})`); }
  const isos = Object.keys(byIso);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  writeAi_(byIso, `AI and jobs data (fetched ${stamp}): ILO generative AI exposure ${isos.filter(k => byIso[k].v.g4).length} countries · ` +
    `IMF AI Preparedness Index ${isos.filter(k => byIso[k].v.aipi).length}` + (fails.length ? `. Failed: ${fails.join('; ')}` : ''));
}

/** One country's yearly series for an AI-and-jobs measure, with worked-out groups and unemployment from Economy_History. */
function aiHist_(iso, key) {
  if (key === 'unemp') return readHistCountry_('eco', iso).unemp || {};
  const h = readHistCountry_('ai', iso);
  const sum = keys => {
    const out = {};
    Object.keys(h[keys[0]] || {}).forEach(y => {
      if (keys.every(k => h[k] && h[k][y] !== undefined)) out[y] = Math.round(keys.reduce((a, k) => a + h[k][y], 0) * 10) / 10;
    });
    return out;
  };
  if (key === 'g34') return sum(['g3', 'g4']);
  if (key === 'g14') return sum(['g1', 'g2', 'g3', 'g4']);
  return h[key] || {};
}

function aiSource_(ind) {
  if (/SAMPLE/.test(String(getParam_('P_AI_STATUS') || ''))) return 'SAMPLE data';
  return { ILO: 'ILOSTAT (ILO)', IMF: 'IMF AI Preparedness Index', ECO: 'ILOSTAT (ILO)' }[ind.src];
}

function aiSourceLine_(ind) {
  return {
    ILO: 'ILOSTAT, International Labour Organization: employment by generative AI exposure (EMP_TEMP_SEX_GAI_NB)',
    IMF: 'International Monetary Fund (IMF), AI Preparedness Index',
    ECO: 'ILOSTAT, International Labour Organization, modelled estimates (UNE_2EAP_SEX_AGE_RT)',
  }[ind.src];
}

function buildAi_(ss) {
  const sh = resetSheet_(ss, APP.sheets.ai);
  writeBanner_(sh, 'ai');
  const T = top_('ai');
  const R = region_();
  sh.getRange(T, 1, 3, 2).setValues([['Indicator', AI_INDICATORS[1].label], ['Country', R.defaults.country], ['Compare within', R.name]]);
  sh.getRange(T, 1, 3, 1).setFontWeight('bold');
  sh.getRange(T, 2, 3, 1).setBackground(APP.color.input).setFontWeight('bold')
    .setNote('Pick from the list. The explanation, charts, country profile and facts below redraw within a few seconds; the green NOW SHOWING line confirms it.');
  dropdown_(sh.getRange(T, 2), AI_INDICATORS.map(i => i.label));
  steps_(sh, T, 4, ['Step 1: choose an indicator, a country and where to compare it (yellow cells).',
    'Step 2: read "Read this first" and "What this number means": exposure is a potential, not jobs lost.',
    'Step 3: charts, the country profile and facts for a post follow. Never post SAMPLE numbers.']);
  nowShowing_(sh.getRange(T + 3, 1), `=IF(COUNTA(AI_Jobs_Data!$A$${L.aiFirst}:$A)=0,` +
    `"No AI and jobs data yet: run ${R.menu} → 2i (ILO and IMF data, free) or 2a for sample data.",` +
    `"NOW SHOWING: "&$B$${T}&" · "&$B$${T + 1}&" · compared within "&$B$${T + 2}&".")`);
  sh.getRange(T + 5, 1).setValue(`Run ${R.menu} → 3. Compute (or 2i) to draw the charts.`).setFontStyle('italic');
  [24, 300, 120, 120, 120, 150, 120, 120, 120, 120, 120, 120, 120, 240, 150, 150, 120].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

/** Draws AI_and_Jobs. Called by Compute, 2i and onEdit. */
function drawAi_() {
  drawIndicatorTab_({
    sheet: APP.sheets.ai, top: 'ai', inds: AI_INDICATORS, def: 'g34', read: readAi_, status: 'P_AI_STATUS',
    source: aiSource_, sourceLine: aiSourceLine_, menu: '2i', what: 'AI and jobs', noData: '(ILO and IMF; free, no key)',
    preface: AI_PREFACE, extra: aiExtra_, hist: aiHist_,
  });
}

/** AI_and_Jobs extra sections: exposure groups of the chosen country, women and men, exposure vs preparedness. */
function aiExtra_(x) {
  const { sh, DC, country, chosen, scope, inScope, heading, note, putChart, facts } = x;
  let r = x.r;
  const v = k => (country && country.v[k] ? country.v[k][0] : null);
  const yr = country && country.v.g4 ? country.v.g4[1] : '';
  const yearT = /^\d{4}$/.test(yr) ? yr : (yr === 'sample' ? 'sample year' : 'latest year');
  // A. Exposure groups of the chosen country.
  heading(r, `A. How the workers of ${chosen} are spread across the generative AI exposure groups`);
  if (v('g4') === null) {
    note(r + 1, `No ILO exposure data for ${chosen}: the ILO publishes it for about 115 countries. Choose another country to see this chart.`);
    r += 3;
  } else {
    note(r + 1, 'How to read it: from the most exposed group (top) to minimal exposure, plus workers the ILO did not place in a group. Bars add up to about 100%.');
    const rows = AI_GROUPS.map(([k, , label]) => [label, v(k) === null ? '' : v(k)]);
    x.tableHead(r, DC, ['Exposure group', 'Share of workers']);
    sh.getRange(r + 1, DC, rows.length, 2).setValues(rows);
    sh.getRange(r + 1, DC + 1, rows.length, 1).setNumberFormat('0.0');
    putChart({ kind: 'bar', ranges: [sh.getRange(r, DC, rows.length + 1, 2)], colors: [PALETTE.teal], max: maxOf_(rows, [1]),
      title: `GenAI exposure groups: ${shortLabel_(chosen, 22)}, % of employed, ${yearT}`, src: aiSource_({ src: 'ILO' }),
      width: 660, height: barHeight_(rows.length), row: r + 2, col: 2 });
    r += 3 + Math.ceil(barHeight_(rows.length) / 21) + 2;
  }
  // B. Women and men.
  heading(r, `B. Women and men in ${chosen}: share of workers in exposed jobs`);
  if (v('g4w') === null || v('g4m') === null) {
    note(r + 1, `No split by women and men for ${chosen} in the ILO data.`);
    r += 3;
  } else {
    note(r + 1, 'How to read it: each pair compares the share of working women and of working men in the same exposure groups.');
    const rows = [['Highest exposure (group 4)', v('g4w'), v('g4m')], ['Groups 3 and 4', v('g34w'), v('g34m')]];
    x.tableHead(r, DC, ['Exposure', 'Women', 'Men']);
    sh.getRange(r + 1, DC, rows.length, 3).setValues(rows.map(q => q.map(z => (z === null ? '' : z))));
    sh.getRange(r + 1, DC + 1, rows.length, 2).setNumberFormat('0.0');
    putChart({ kind: 'bar', ranges: [sh.getRange(r, DC, rows.length + 1, 3)], series: 2, colors: [PALETTE.amber, PALETTE.blue],
      max: maxOf_(rows, [1, 2]), title: `GenAI exposure, women vs men: ${shortLabel_(chosen, 22)}, % of employed, ${yearT}`,
      src: aiSource_({ src: 'ILO' }), width: 660, height: 300, row: r + 2, col: 2 });
    r += 3 + Math.ceil(300 / 21) + 2;
    const gap = Math.round((v('g4w') - v('g4m')) * 10) / 10;
    facts.push(`${chosen}: ${ecoFmt_(AI_ALL[4], v('g4w'), false)}% of working women and ${ecoFmt_(AI_ALL[5], v('g4m'), false)}% of working men are in the ` +
      `highest-exposure jobs (${yr}); ${gap === 0 ? 'the same share' : `${Math.abs(gap)} points ${gap > 0 ? 'more for women' : 'more for men'}`}.`);
  }
  // C. Exposure against preparedness.
  heading(r, `C. Exposure against AI preparedness in ${scope}: who is exposed, and who is ready?`);
  const pts = inScope.filter(c => c.v.g34 && c.v.aipi).sort((a, b) => b.v.g34[0] - a.v.g34[0]);
  if (pts.length < 3) {
    note(r + 1, `Fewer than 3 countries in ${scope} have both figures, so there is no scatter chart. Compare within a wider group.`);
    r += 3;
  } else {
    note(r + 1, 'How to read it: each dot is a country. Right = more workers in exposed jobs; up = better prepared. Low and to the right = exposed but less prepared.');
    const rows = pts.map(c => [c.name, c.v.g34[0], c.v.aipi[0]]);
    x.tableHead(r, DC, ['Country', 'Workers in groups 3–4 (% of employed)', 'AI Preparedness Index (0–1)']);
    ensureRows_(sh, r + rows.length + 80);
    sh.getRange(r + 1, DC, rows.length, 3).setValues(rows);
    const years = pts.map(c => c.v.g34[1]).filter(y => /^\d{4}$/.test(y));
    const ys = years.length ? yearSpan_(years.map(Number)) : (pts[0].v.g34[1] === 'sample' ? 'sample year' : 'latest year');
    putChart({ kind: 'scatter', ranges: [sh.getRange(r, DC + 1, rows.length + 1, 2)], colors: [PALETTE.blue],
      title: `GenAI exposure vs AI preparedness, ${shortLabel_(scope, 24)}, % and 0–1, ${ys}`, src: aiSource_({ src: 'ILO' }),
      hAxis: { title: 'Workers in exposure groups 3–4, % of employed', viewWindow: { min: 0 } },
      vAxis: { title: 'AI Preparedness Index, 0–1', viewWindow: { min: 0, max: 1 } },
      width: 660, height: 380, row: r + 2, col: 2 });
    r += 3 + Math.ceil(380 / 21) + 2;
    if (country && country.v.g34 && country.v.aipi) {
      const mE = median_(pts.map(c => c.v.g34[0])), mP = median_(pts.map(c => c.v.aipi[0]));
      const hiE = country.v.g34[0] > mE, hiP = country.v.aipi[0] >= mP;
      // Within 5% of the median (or half a percentage point, or 0.02 on the index) counts as "about the median", so a near-tie is not read as a difference.
      const nearE = Math.abs(country.v.g34[0] - mE) <= Math.max(0.05 * Math.abs(mE), 0.5), nearP = Math.abs(country.v.aipi[0] - mP) <= Math.max(0.05 * Math.abs(mP), 0.02);
      facts.push(`${chosen}: ${ecoFmt_(AI_ALL[1], country.v.g34[0], true)} in exposure groups 3–4 and an AI Preparedness Index of ` +
        `${ecoFmt_(AI_ALL[6], country.v.aipi[0], false)}. Medians of the ${pts.length} countries in ${scope} that have both figures (the dots in chart C): ` +
        `${ecoFmt_(AI_ALL[1], mE, true)} and ${ecoFmt_(AI_ALL[6], mP, false)}.`);
      facts.push('Reading (interpretation, not data): ' + (nearE && nearP ? 'about the median on both exposure and preparedness, so no clear difference to point out.'
        : nearE ? `about the median on exposure and ${hiP ? 'better' : 'less'} prepared than the median.`
          : nearP ? `${hiE ? 'more' : 'less'} exposed than the median, with about median preparedness.`
            : hiE && !hiP ? 'more exposed and less prepared than the median, so changes from AI could be harder to absorb.'
        : hiE && hiP ? 'more exposed but also better prepared than the median: well placed to gain if workers are supported through the change.'
          : !hiE && hiP ? 'less exposed and better prepared than the median.' : 'less exposed but also less prepared than the median: AI may change fewer jobs for now, but readiness lags.'));
    }
  }
  facts.push('Keep in mind: exposure is a potential, not jobs lost; and unemployment has many causes, so do not present one as the effect of the other.');
  return r;
}

// ------------------------------------------------------------------
// Paste_Data: import a table copied from the ISO Survey or the World Bank WGI dataset
// ------------------------------------------------------------------

const PASTE_KINDS = ['ISO Survey: ISO 9001', 'ISO Survey: ISO 14001', 'ISO Survey: ISO 45001', 'World Bank governance dataset (WGI)'];

/** First row of the pasted table on Paste_Data. */
function pasteTop_() { return top_('paste') + 5; }

function buildPaste_(ss, keep) {
  const existing = ss.getSheetByName(APP.sheets.paste);
  if (keep && existing && existing.getLastRow() >= pasteTop_()) return; // keep what was pasted
  const sh = resetSheet_(ss, APP.sheets.paste);
  writeBanner_(sh, 'paste');
  const T = top_('paste');
  sh.getRange(T, 1, 2, 2).setValues([['What did you paste?', PASTE_KINDS[0]], ['Year of the figures', 2023]]);
  sh.getRange(T, 1, 2, 1).setFontWeight('bold');
  sh.getRange(T, 2, 2, 1).setBackground(APP.color.input).setFontWeight('bold');
  dropdown_(sh.getRange(T, 2), PASTE_KINDS);
  steps_(sh, T, 4, ['Step 1: choose what you paste (yellow), and the year for ISO Survey figures.',
    `Step 2: paste the table, with its heading row, into cell A${pasteTop_()} (Ctrl+V). Copy it straight from the Excel file.`,
    `Step 3: run ${region_().menu} → 2g. Import pasted data. The status on Settings says how many countries were matched.`]);
  sh.getRange(T + 3, 1).setValue(`Paste here, starting in cell A${pasteTop_()} (the heading row first):`).setFontWeight('bold')
    .setFontColor(APP.color.title);
  sh.getRange(pasteTop_(), 1, 1, 6).setBackground(APP.color.input);
  sh.setColumnWidth(1, 260); sh.setColumnWidth(2, 260);
}

/** Lower-case, accents and punctuation removed, for matching country names. */
function normName_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ')
    .replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(the|of|republic|rep|state|states|plurinational|islamic|federal|democratic|people s|peoples)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// Common other names of countries in ISO and UN tables (normalised) → ISO3.
const NAME_ALIASES = {
  'turkey': 'TUR', 'turkiye': 'TUR', 'czech': 'CZE', 'czechia': 'CZE', 'united kingdom great britain and northern ireland': 'GBR',
  'united kingdom': 'GBR', 'uk': 'GBR', 'moldova': 'MDA', 'korea': 'KOR', 'korea south': 'KOR', 'south korea': 'KOR',
  'russia': 'RUS', 'russian': 'RUS', 'russian federation': 'RUS', 'united america': 'USA', 'usa': 'USA', 'united': 'USA',
  'viet nam': 'VNM', 'vietnam': 'VNM', 'iran': 'IRN', 'tanzania united': 'TZA', 'tanzania': 'TZA', 'bolivia': 'BOL',
  'venezuela': 'VEN', 'syrian arab': 'SYR', 'syria': 'SYR', 'lao': 'LAO', 'laos': 'LAO', 'congo': 'COG', 'congo kinshasa': 'COD',
  'congo the': 'COD', 'dr congo': 'COD', 'cote d ivoire': 'CIV', 'ivory coast': 'CIV', 'macedonia': 'MKD', 'north macedonia': 'MKD',
  'macedonia former yugoslav': 'MKD', 'bosnia and herzegovina': 'BIH', 'bosnia herzegovina': 'BIH', 'slovak': 'SVK', 'slovakia': 'SVK',
  'kosovo': 'XKX', 'egypt': 'EGY', 'egypt arab': 'EGY', 'hong kong china': 'HKG', 'hong kong': 'HKG', 'taiwan': 'TWN',
  'taiwan province china': 'TWN', 'china': 'CHN', 'eswatini': 'SWZ', 'swaziland': 'SWZ', 'cabo verde': 'CPV', 'cape verde': 'CPV',
  'gambia': 'GMB', 'kyrgyz': 'KGZ', 'kyrgyzstan': 'KGZ', 'netherlands': 'NLD', 'holland': 'NLD', 'brunei darussalam': 'BRN',
  'micronesia': 'FSM', 'sao tome and principe': 'STP', 'palestine': 'PSE', 'west bank and gaza': 'PSE', 'yemen': 'YEM',
};

/** Name → ISO3 index from every list the workbook knows. */
function nameIndex_() {
  const idx = {};
  const add = (name, iso) => { const n = normName_(name); if (n && !idx[n]) idx[n] = iso; };
  Object.keys(REGIONS).forEach(k => REGIONS[k].countries.forEach(c => add(c[3], c[0])));
  const gov = readGov_(), qs = readQs_();
  Object.keys(gov).forEach(k => add(gov[k].name, k));
  Object.keys(qs).forEach(k => add(qs[k].name, k));
  Object.keys(NAME_ALIASES).forEach(n => { if (!idx[n]) idx[n] = NAME_ALIASES[n]; });
  return idx;
}

/** Menu 2g: imports the table pasted on Paste_Data. */
function importPastedData() {
  requireBuilt_();
  const sh = sheet_(APP.sheets.paste);
  const T = top_('paste'), P = pasteTop_();
  const kind = String(sh.getRange(T, 2).getValue());
  const year = String(sh.getRange(T + 1, 2).getValue()).trim();
  if (sh.getLastRow() <= P) {
    alert_(`Nothing pasted yet. Paste the table, heading row first, into cell A${P} of Paste_Data, then run 2g again.`);
    return;
  }
  const data = sh.getRange(P, 1, sh.getLastRow() - P + 1, Math.max(sh.getLastColumn(), 1)).getValues();
  const msg = /WGI/.test(kind) ? importWgi_(data) : importIso_(data, kind, year);
  drawGovernance_();
  drawGovCompare_();
  drawQuality_();
  alert_(msg);
}

/** Finds a column whose heading matches re (and not avoid). */
function findCol_(head, re, avoid) {
  return head.findIndex(h => re.test(h) && !(avoid && avoid.test(h)));
}

function importIso_(data, kind, year) {
  const key = { 'ISO Survey: ISO 9001': 'iso9001', 'ISO Survey: ISO 14001': 'iso14001', 'ISO Survey: ISO 45001': 'iso45001' }[kind];
  if (!key) return `Choose what you pasted in the yellow cell first (one of: ${PASTE_KINDS.join(', ')}).`;
  // The heading row may not be the first row (ISO files often start with a title): find a row with "country".
  let hr = data.findIndex(r => r.some(x => /country|economy/i.test(String(x))));
  if (hr < 0) return 'No heading row with "Country" found in the pasted table. Paste the table with its heading row.';
  const head = data[hr].map(x => String(x).toLowerCase());
  const cName = findCol_(head, /country|economy/);
  // Whole words only ("country" contains "count"), and never the name column itself.
  const cCert = head.findIndex((h, i) => i !== cName && /certificate|\bnumber\b|\btotal\b|\bcount\b/.test(h) && !/site|growth|change|%/.test(h));
  if (cCert < 0) return 'No "certificates" column found next to the country names. Paste the ISO Survey table with its heading row.';
  const idx = nameIndex_(), qs = readQs_(), unmatched = [];
  let n = 0;
  data.slice(hr + 1).forEach(r => {
    const name = String(r[cName] || '').trim(), v = Number(String(r[cCert]).replace(/[^0-9.]/g, ''));
    if (!name || !(v >= 0) || String(r[cCert]).trim() === '') return;
    if (/^(total|world|grand total)/i.test(name)) return;
    const iso = idx[normName_(name)];
    if (!iso) { unmatched.push(name); return; }
    if (!qs[iso]) qs[iso] = qsEmpty_(iso, name, '');
    qs[iso][key] = v;
    qs[iso].isoYear = year || qs[iso].isoYear;
    n++;
  });
  writeQs_(qs, `ISO Survey ${kind.replace('ISO Survey: ', '')} imported (${n} countries, year ${year || 'not given'})` +
    (unmatched.length ? `; ${unmatched.length} names not matched` : ''));
  return `${kind}: ${n} countries imported for ${year || 'the year given'}.` +
    (unmatched.length ? `\n\nNot matched (${unmatched.length}): ${unmatched.slice(0, 15).join(', ')}${unmatched.length > 15 ? '…' : ''}.\n` +
      'Rename them on Paste_Data to the name used on Quality_Safety_Data, then run 2g again.' : '') +
    (Object.keys(qs).some(k => qs[k].pop) ? '' : '\n\nPopulation is missing: run 2f so certificates can be shown per million people.');
}

function importWgi_(data) {
  const hr = data.findIndex(r => r.some(x => /code|iso/i.test(String(x))));
  if (hr < 0) return 'No heading row with a country code column found. Paste the WGI data with its heading row.';
  const head = data[hr].map(x => String(x).toLowerCase());
  const cCode = findCol_(head, /code|iso/, /indicator|series/), cYear = findCol_(head, /year|time/);
  const cName = findCol_(head, /economy|country|name/, /code/), cInd = findCol_(head, /indicator|series/);
  const cScore = findCol_(head, /score|0.?100/, /lower|upper|bound|error|standard/);
  const map = h => (/rule|rl\b/.test(h) ? 0 : /regulat|rq\b/.test(h) ? 1 : /effective|ge\b/.test(h) ? 2 : /corrupt|cc\b/.test(h) ? 3 :
    /voice|va\b/.test(h) ? 4 : /stabil|political|pv\b/.test(h) ? 5 : -1);
  const gov = readGov_();
  const best = {}; // iso|indicator → [value, year]
  const put = (iso, j, v, y) => { const k = iso + '|' + j; if (!best[k] || y > best[k][1]) best[k] = [v, y]; };
  if (cInd >= 0 && cScore >= 0) {
    // Long format: one row per country, indicator and year.
    data.slice(hr + 1).forEach(r => {
      const iso = String(r[cCode] || '').trim().toUpperCase(), j = map(String(r[cInd]).toLowerCase());
      const v = Number(r[cScore]), y = cYear >= 0 ? Number(r[cYear]) : 0;
      if (iso.length === 3 && j >= 0 && String(r[cScore]).trim() !== '' && !isNaN(v)) put(iso, j, v, y);
    });
  } else {
    // Wide format: one column per indicator.
    const cols = head.map((h, i) => [i, map(h)]).filter(x => x[1] >= 0 && x[0] !== cCode && x[0] !== cName);
    if (!cols.length) return 'No governance columns found. Paste the WGI table with columns for code, indicator and "Governance score (0-100)".';
    data.slice(hr + 1).forEach(r => {
      const iso = String(r[cCode] || '').trim().toUpperCase(), y = cYear >= 0 ? Number(r[cYear]) : 0;
      if (iso.length !== 3) return;
      cols.forEach(([i, j]) => { const v = Number(r[i]); if (String(r[i]).trim() !== '' && !isNaN(v)) put(iso, j, v, y); });
    });
  }
  let world = [];
  try { world = wbCountries_(); } catch (e) { /* regions stay as they are */ }
  const wIdx = {};
  world.forEach(c => { wIdx[c.iso] = c; });
  let n = 0;
  const yrs = {};
  Object.keys(best).forEach(k => {
    const [iso, j] = k.split('|');
    if (!gov[iso]) {
      const w = wIdx[iso];
      const name = w ? w.name : (cName >= 0 ? String((data.slice(hr + 1).find(r => String(r[cCode]).trim().toUpperCase() === iso) || [])[cName] || iso) : iso);
      gov[iso] = { iso, name, region: w ? w.region : '', v: GOV_INDICATORS.map(() => null), years: '' };
    }
    gov[iso].v[Number(j)] = Math.round(best[k][0] * 10) / 10;
    (yrs[iso] = yrs[iso] || []).push(best[k][1]);
  });
  Object.keys(yrs).forEach(iso => { gov[iso].years = yearSpan_(yrs[iso]); n++; });
  if (!n) return 'No governance values were read. Check that you pasted the governance score (0-100) column.';
  writeGov_(Object.keys(gov).map(k => gov[k]), `World Bank WGI imported from Paste_Data (${n} countries)`);
  return `Governance indicators imported for ${n} countries. See the Governance and Governance_Compare tabs.`;
}

// ------------------------------------------------------------------
// Charts beside the tables on Top_Gaps, Country_View, Explain_Score, Country_Needs, Settings, Value_Chains,
// Countries and Agreements. Charts that follow a picker are UPDATED in place (cheaper than delete and insert),
// so a redraw after a picker change stays inside Google's 30-second limit for simple triggers.
// ------------------------------------------------------------------

/** Inserts a chart, or updates the chart already anchored at the same cell. */
function placeChart_(sh, spec) {
  const old = sh.getCharts().find(ch => {
    const ci = ch.getContainerInfo();
    return ci.getAnchorRow() === spec.row && ci.getAnchorColumn() === spec.col;
  });
  if (old) sh.updateChart(chart_(sh, spec, old));
  else sh.insertChart(chart_(sh, spec));
}

/** Largest number in a block of cells (formula results included), read after a flush so they are up to date. */
function cellsMax_(sh, row, col, n) {
  try {
    SpreadsheetApp.flush();
    return sh.getRange(row, col, n, 1).getValues().reduce((m, r) => (typeof r[0] === 'number' && r[0] > m ? r[0] : m), 0);
  } catch (e) {
    return 0;
  }
}

/** Top_Gaps: top 10 opportunities for the filters, named in the title. */
function drawTopGapsChart_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.top);
  if (!sh) return;
  const T = top_('top');
  const f = sh.getRange(T, 2, 3, 1).getValues().map(r => String(r[0]));
  const H = T + 5;
  const what = `${f[0] === 'All' ? 'all exporters' : shortLabel_(f[0], 18)} → ${f[1] === 'All' ? 'all importers' : shortLabel_(f[1], 18)}` +
    (f[2] === 'All' ? '' : `, ${shortLabel_(f[2], 18)}`);
  placeChart_(sh, { kind: 'bar', ranges: [sh.getRange(H, 11, 11, 2)], colors: [PALETTE.blue], axisMax: 120,
    title: `Top 10 opportunities: ${what}, score 0–100, ${chartYear_()}`, src: chartSource_(),
    width: 620, height: 380, row: H, col: 14 });
}

/** Country_View: top exports, imports, buyers and suppliers of the chosen country. */
function drawCountryViewCharts_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.country);
  if (!sh) return;
  const T = top_('country');
  const R = region_();
  const country = String(sh.getRange(T, 2).getValue());
  const Y = chartYear_();
  const blocks = [
    [T + 10, 1, `Top 10 exports of ${country}, USD, ${Y}`, PALETTE.teal, 11],
    [T + 10, 5, `Top 10 imports of ${country}, USD, ${Y}`, PALETTE.blue, 18],
    [T + 24, 1, `Top buyers in ${R.name} of ${country}, USD, ${Y}`, PALETTE.teal, 11],
    [T + 24, 5, `Top suppliers in ${R.name} to ${country}, USD, ${Y}`, PALETTE.blue, 18],
  ];
  blocks.forEach(([row, col, title, colour, at], i) => {
    const max = cellsMax_(sh, row + 2, col + 1, 10);
    placeChart_(sh, { kind: 'bar', ranges: [sh.getRange(row + 1, col + 2, 11, 1), sh.getRange(row + 1, col + 1, 11, 1)],
      colors: [colour], max, title, src: chartSource_(), width: 560, height: 340,
      row: T + (i < 2 ? 0 : 18), col: at });
  });
}

/** Explain_Score: points each criterion adds for the chosen opportunity. */
function drawExplainChart_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.explain);
  if (!sh) return;
  const T = top_('explain');
  const p = sh.getRange(T, 2, 3, 1).getValues().map(r => String(r[0]));
  const H = T + 9;
  placeChart_(sh, { kind: 'bar', ranges: [sh.getRange(H, 1, CRITERIA.length + 1, 1), sh.getRange(H, 6, CRITERIA.length + 1, 1)],
    colors: [PALETTE.blue], max: cellsMax_(sh, H + 1, 6, CRITERIA.length),
    title: `Points per criterion: ${shortLabel_(p[0], 16)} → ${shortLabel_(p[1], 16)}, ${shortLabel_(p[2], 20)}, score 0–100, ${chartYear_()}`,
    src: chartSource_(), width: 600, height: 340, row: T, col: 10 });
}

/** Country_Needs: the chosen country on each enabler as an index, the regional median = 100 (higher = better). */
function drawNeedsChart_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.needs);
  if (!sh) return;
  const R = region_();
  const T = top_('needs');
  const country = String(sh.getRange(T, 2).getValue());
  const iso = (readCountries_().find(c => c.name === country) || {}).iso;
  const en = readEnablers_();
  const isos = readCountries_().map(c => c.iso);
  const rows = R.indicators.map((ind, j) => {
    const vals = isos.map(k => (en[k] || [])[j]).filter(v => typeof v === 'number' && !isNaN(v));
    const med = median_(vals), v = iso && en[iso] ? en[iso][j] : null;
    let idx = '';
    if (typeof v === 'number' && med) idx = Math.round((ind[5] < 0 ? med / v : v / med) * 100);
    return [shortLabel_(ind[1].replace(/ \(.*\)$/, ''), 32), idx];
  });
  const E = T + 3, DC = 8;
  header_(sh.getRange(E, DC, 1, 2), ['Enabler', 'Index (median = 100)']);
  sh.getRange(E + 1, DC, rows.length, 2).setValues(rows);
  sh.getRange(E + 1, DC + 1, rows.length, 1).setNumberFormat('0');
  sh.getRange(E - 1, DC).setValue('Chart data: higher = better than the median (for energy intensity, lower use counts as better).')
    .setFontStyle('italic').setFontColor('#555555').setFontSize(9).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  placeChart_(sh, { kind: 'bar', ranges: [sh.getRange(E, DC, rows.length + 1, 2)], colors: [PALETTE.teal],
    max: Math.max(120, maxOf_(rows, [1])),
    title: `${shortLabel_(country, 24)}: enablers vs ${R.adj} median (median = 100), ${chartYear_()}`,
    src: /SAMPLE/.test(String(getParam_('P_WB_STATUS'))) ? 'SAMPLE data' : 'World Bank WDI', width: 600, height: barHeight_(rows.length),
    row: E, col: DC + 3 });
}

/** Settings: the weights of the criteria (they follow the yellow cells). */
function drawSettingsCharts_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.settings);
  if (!sh) return;
  const w = sh.getRange(L.settingsWeight, 2, CRITERIA.length, 1).getValues().map(r => Number(r[0]) || 0);
  const v = sh.getRange(L.settingsVa, 2, VA_CRITERIA.length, 1).getValues().map(r => Number(r[0]) || 0);
  const Y = chartYear_();
  placeChart_(sh, { kind: 'bar', ranges: [sh.getRange(L.settingsWeightHead, 1, CRITERIA.length + 1, 2)], colors: [PALETTE.blue],
    max: Math.max.apply(null, w.concat([1])), title: `Weight of each trade-gap criterion, number, ${Y}`, src: 'your settings',
    width: 520, height: 300, row: L.settingsWeightHead, col: 4 });
  placeChart_(sh, { kind: 'bar', ranges: [sh.getRange(L.settingsVaHead, 1, VA_CRITERIA.length + 1, 2)], colors: [PALETTE.teal],
    max: Math.max.apply(null, v.concat([1])), title: `Weight of each value-addition criterion, number, ${Y}`, src: 'your settings',
    width: 520, height: 260, row: L.settingsWeightHead + 15, col: 4 });
}

/** Value_Chains, Countries and Agreements: summary charts of the reference lists (redrawn at Compute). */
function drawReferenceCharts_() {
  const ss = SpreadsheetApp.getActive();
  const R = region_();
  const asOf = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy');
  const helper = (sh, row, col, head, rows, fmt) => {
    header_(sh.getRange(row, col, 1, 2), head);
    ensureRows_(sh, row + rows.length + 2);
    if (rows.length) {
      sh.getRange(row + 1, col, rows.length, 2).setValues(rows);
      sh.getRange(row + 1, col + 1, rows.length, 1).setNumberFormat(fmt);
    }
    return sh.getRange(row, col, rows.length + 1, 2);
  };
  const vc = ss.getSheetByName(APP.sheets.chains);
  if (vc) {
    const rows = readChains_().map(k => [shortLabel_(k.name, 32), k.mult]).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const rng = helper(vc, L.chainsHead, 10, ['Value chain', 'Multiplier'], rows, '0.0');
    placeChart_(vc, { kind: 'bar', ranges: [rng], colors: [PALETTE.amber], max: maxOf_(rows, [1]),
      title: `Top 12 value multipliers (assumptions), number, ${chartYear_()}`, src: 'Value_Chains tab (assumptions)',
      width: 600, height: barHeight_(rows.length), row: L.chainsHead, col: 13 });
  }
  const ct = ss.getSheetByName(APP.sheets.countries);
  if (ct) {
    const count = {};
    readCountries_().forEach(c => { count[c.region] = (count[c.region] || 0) + 1; });
    const rows = Object.keys(count).map(k => [shortLabel_(k, 32), count[k]]).sort((a, b) => b[1] - a[1]);
    const rng = helper(ct, L.ctryHead, 12, [cap_(R.subLabel), 'Countries'], rows, '0');
    placeChart_(ct, { kind: 'bar', ranges: [rng], colors: [PALETTE.blue], max: maxOf_(rows, [1]),
      title: `Countries per ${R.subLabel}, number, ${asOf}`, src: 'Countries tab', width: 520, height: barHeight_(rows.length),
      row: L.ctryHead, col: 15 });
  }
  const ag = ss.getSheetByName(APP.sheets.agreements);
  if (ag) {
    const tiers = R.tiers.slice(0, -1).map(x => x[0]);
    const count = tiers.map(() => 0);
    readAgreements_().forEach(a => { const i = tiers.indexOf(a.tier); if (i >= 0) count[i]++; });
    const rows = tiers.map((t, i) => [shortLabel_(t, 32), count[i]]).sort((a, b) => b[1] - a[1]);
    const rng = helper(ag, L.agrHead, 8, ['Access tier', 'Agreements'], rows, '0');
    placeChart_(ag, { kind: 'bar', ranges: [rng], colors: [PALETTE.teal], max: maxOf_(rows, [1]),
      title: `Trade agreements per access tier, number, ${asOf}`, src: 'Agreements tab', width: 520, height: barHeight_(rows.length),
      row: L.agrHead, col: 11 });
  }
}

/** Menu: redraws every chart (after editing the tabs, or if one looks empty). */
function redrawCharts() {
  requireBuilt_();
  startJob_('compute');
}

// ------------------------------------------------------------------
// Guidance helpers and Health_Check
// ------------------------------------------------------------------

/** Green "NOW SHOWING" confirmation line (formula). */
function nowShowing_(range, formula) {
  range.setFormula(formula).setFontWeight('bold').setFontColor('#0d652d').setBackground('#e6f4ea')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
}

/** Small numbered guidance notes, one per row, starting at (row, col). */
function steps_(sh, row, col, lines) {
  lines.forEach((t, i) => sh.getRange(row + i, col).setValue(t).setFontStyle('italic').setFontColor('#1c3d6e')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW));
}

/** Rows of the live checks: [check, result formula, status formula using {B}, what to do, where]. */
function healthChecks_() {
  const rt = c => `Raw_Trade!$${c}$${L.rawFirst}:$${c}`;
  const R = region_();
  const n = R.countries.length;
  return [
    ['Trade data rows (Raw_Trade)', `=COUNTA(${rt('B')})`, '=IF({B}>0,"OK","CHECK")',
      'Load data: menu 2a (sample), 2b (UN Comtrade) or 2c (your own).', 'Raw_Trade'],
    ['Rows for the analysis year', `=COUNTIF(${rt('A')},P_YEAR)`, '=IF({B}>0,"OK","CHECK")',
      'Set Settings → Analysis year to a year that exists in Raw_Trade, or run Refresh data.', 'Settings'],
    [`Countries with world trade in that year (of ${n})`,
      `=IFERROR(COUNTUNIQUE(FILTER(${rt('B')},${rt('A')}=P_YEAR,${rt('C')}="WLD")),0)`, `=IF({B}>=${Math.round(n * 0.75)},"OK","CHECK")`,
      'Some countries have not reported for this year. Try an earlier year; the data status on Settings lists them.', 'Settings'],
    ['Opportunities in the Scorecard', `=COUNTA(${sc_('A')})`, '=IF({B}>0,"OK","CHECK")',
      'Run menu 3 (Compute).', 'Scorecard'],
    ['Composite scores calculated', `=COUNT(${sc_('U')})`, `=IF(AND({B}>0,{B}=COUNTA(${sc_('A')})),"OK","CHECK")`,
      'Run menu 3. Check that the weights on Settings are numbers.', 'Scorecard'],
    ['Trade-gap weights total', '=SUM(WEIGHTS)', '=IF({B}>0,"OK","CHECK")',
      'At least one trade-gap weight on Settings must be above 0.', 'Settings'],
    ['Detailed 4-digit rows (Raw_HS4)', `=COUNTA(Raw_HS4!$B$${L.hs4First}:$B)`, '=IF({B}>0,"OK","CHECK")',
      'Run Refresh data (UN Comtrade) or 2a (sample). Needed for all value-addition tabs.', 'Raw_HS4'],
    ['Value-addition rows (VA_Scorecard)', `=COUNTA(${va_('A')})`, '=IF({B}>0,"OK","CHECK")',
      'Needs Raw_HS4 data, then menu 3 (Compute).', 'VA_Scorecard'],
    ['Value-addition weights total', '=SUM(VA_WEIGHTS)', '=IF({B}>0,"OK","CHECK")',
      'At least one value-addition weight on Settings must be above 0.', 'Settings'],
    [`Countries with enabler data (of ${n})`, `=COUNT(${en_('C')})`, `=IF({B}>=${Math.round(n * 0.55)},"OK","CHECK")`,
      'Run menu 2d (World Bank indicators, free).', 'Enablers'],
    ['Countries listed', `=COUNTA(${ctryIso_()})`, `=IF({B}>=${Math.round(n * 0.9)},"OK","CHECK")`,
      `The Countries tab should list the ${n} countries of ${R.name}.`, 'Countries'],
    ['Trade agreements listed', `=COUNTA(Agreements!$A$${L.agrFirst}:$A)`, '=IF({B}>0,"OK","CHECK")',
      'The Agreements tab should list the trade agreements (menu Update workbook restores the defaults if it is empty).', 'Agreements'],
    ['Products included', `=COUNTIF(Products!$D$${L.prodFirst}:$D,TRUE)`, '=IF({B}>0,"OK","CHECK")',
      'Tick at least one product on the Products tab.', 'Products'],
    ['Value chains listed', `=COUNTA(Value_Chains!$A$${L.chainsFirst}:$A)`, '=IF({B}>0,"OK","CHECK")',
      'The Value_Chains tab should list the value chains.', 'Value_Chains'],
    ['Trade data source', '=P_STATUS', '=IF(OR(ISNUMBER(SEARCH("SAMPLE",{B})),ISNUMBER(SEARCH("fail",{B}))),"CHECK","OK")',
      'SAMPLE = synthetic numbers. Use 2b (UN Comtrade) for real data before sharing results.', 'Settings'],
    ['Enabler data source', '=P_WB_STATUS', '=IF(OR(ISNUMBER(SEARCH("SAMPLE",{B})),ISNUMBER(SEARCH("fail",{B})),ISNUMBER(SEARCH("No enabler",{B}))),"CHECK","OK")',
      'Run menu 2d to load real World Bank indicators.', 'Enablers'],
    ['Countries with governance data', `=COUNTA(Governance_Data!$A$${L.govFirst}:$A)`, '=IF({B}>0,"OK","CHECK")',
      'Run menu 2e (World Bank governance indicators, free, all countries) or 2a (sample).', 'Governance_Data'],
    ['Governance data source', '=P_GOV_STATUS', '=IF(OR(ISNUMBER(SEARCH("SAMPLE",{B})),ISNUMBER(SEARCH("fail",{B})),ISNUMBER(SEARCH("No governance",{B}))),"CHECK","OK")',
      'Run menu 2e to load real World Bank governance indicators before posting any chart.', 'Governance_Data'],
    ['Countries with quality or safety data', `=COUNTA(Quality_Safety_Data!$A$${L.qsFirst}:$A)`, '=IF({B}>0,"OK","CHECK")',
      'Run menu 2f (ILO safety data, free) and paste ISO certificates via Paste_Data and 2g, or 2a (sample).', 'Quality_Safety_Data'],
    ['Quality and safety data source', '=P_QS_STATUS', '=IF(OR(ISNUMBER(SEARCH("SAMPLE",{B})),ISNUMBER(SEARCH("fail",{B})),ISNUMBER(SEARCH("No quality",{B}))),"CHECK","OK")',
      'Run menu 2f for real ILO data and import ISO Survey figures with 2g before posting any chart.', 'Quality_Safety_Data'],
    ['Countries with economic data', `=COUNTA(Economy_Data!$A$${L.ecoFirst}:$A)`, '=IF({B}>0,"OK","CHECK")',
      'Run menu 2h (economic indicators, free, all countries) or 2a (sample).', 'Economy_Data'],
    ['Economic data source', '=P_ECO_STATUS', '=IF(OR(ISNUMBER(SEARCH("SAMPLE",{B})),ISNUMBER(SEARCH("fail",{B})),ISNUMBER(SEARCH("No economic",{B}))),"CHECK","OK")',
      'Run menu 2h for real IMF, World Bank, ILO and UNDP data before posting any chart. If a source failed, run 2h again later.', 'Economy_Data'],
    ['Countries with AI and jobs data', `=COUNTA(AI_Jobs_Data!$A$${L.aiFirst}:$A)`, '=IF({B}>0,"OK","CHECK")',
      'Run menu 2i (ILO and IMF data, free, all countries) or 2a (sample).', 'AI_Jobs_Data'],
    ['AI and jobs data source', '=P_AI_STATUS', '=IF(OR(ISNUMBER(SEARCH("SAMPLE",{B})),ISNUMBER(SEARCH("fail",{B})),ISNUMBER(SEARCH("No AI",{B}))),"CHECK","OK")',
      'Run menu 2i for real ILO and IMF data before posting any chart. If a source failed, run 2i again later.', 'AI_Jobs_Data'],
    ['Chart credit fits the subtitle (up to 20 characters)', '=LEN(P_CREDIT)', '=IF({B}<=20,"OK","CHECK")',
      'Shorten Settings → Chart credit to 20 characters or less, so the chart subtitles never get cut.', 'Settings'],
    ['Last computed', '=P_LAST_REFRESH', '=IF(OR({B}="",{B}="—"),"CHECK","OK")', 'Run menu 3 (Compute).', 'Settings'],
    ['Monthly auto-refresh', '=P_AUTO', '="INFO"', 'Switch with the menu: Monthly auto-refresh ON / OFF.', 'Settings'],
  ];
}

function buildHealthCheck_(ss) {
  const sh = resetSheet_(ss, APP.sheets.health);
  writeBanner_(sh, 'health');
  const T = top_('health');
  const heading = (row, text) => sh.getRange(row, 1).setValue(text).setFontSize(13).setFontWeight('bold')
    .setFontColor(APP.color.title).setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);

  heading(T, '1. Live checks (update by themselves)');
  header_(sh.getRange(T + 1, 1, 1, 5), ['Check', 'Result', 'Status', 'What to do if it says CHECK', 'Tab']);
  const checks = healthChecks_();
  sh.getRange(T + 2, 1, checks.length, 5).setValues(checks.map(([label, result, status, fix, where], i) =>
    [label, result, status.split('{B}').join(`B${T + 2 + i}`), fix, where]));
  const statusRange = sh.getRange(T + 2, 3, checks.length, 1);
  statusRange.setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange(T + 2, 2, checks.length, 1).setHorizontalAlignment('left');
  const sumRow = T + 2 + checks.length;
  nowShowing_(sh.getRange(sumRow, 1), `=IF(COUNTIF(C${T + 2}:C${sumRow - 1},"CHECK")=0,"ALL CHECKS OK — the workbook is ready.",` +
    `COUNTIF(C${T + 2}:C${sumRow - 1},"CHECK")&" check(s) need attention — see the red rows and the ""What to do"" column.")`);

  const A = sumRow + 2;
  heading(A, `2. Full audit — scans every tab for errors (run: ${region_().menu} → Run full audit)`);
  sh.getRange(A + 1, 1).setValue('Not run yet.').setFontStyle('italic');
  header_(sh.getRange(A + 2, 1, 1, 4), ['Tab', 'Cell', 'Problem', 'What to do']);

  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('OK').setBackground('#e6f4ea').setFontColor('#0d652d')
      .setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('CHECK').setBackground(APP.color.warn).setFontColor('#a50e0e')
      .setRanges([statusRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('INFO').setBackground('#f1f3f4').setFontColor('#555555')
      .setRanges([statusRange]).build(),
  ];
  sh.setConditionalFormatRules(rules);
  [330, 330, 90, 560, 140].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

/** Row where the audit results start on Health_Check. */
function auditRow_() { return top_('health') + 2 + healthChecks_().length + 2; }

/**
 * Checks the region data as it is now on the Countries, Agreements and Value_Chains tabs, plus the
 * region block in the code (sample shape, default picks, indicators). Runs inside the full audit, so a
 * new or edited region is checked without any other file. Returns [tab, where, problem, what to do] rows.
 */
function regionProblems_() {
  const R = region_();
  const s = APP.sheets;
  const out = [];
  const add = (tab, where, problem, fix) => { if (out.length < 60) out.push([tab, where, problem, fix]); };

  const countries = readCountries_();
  const isos = countries.map(c => c.iso);
  const groups = {};
  countries.forEach(c => c.groups.forEach(g => { groups[g.toUpperCase()] = true; }));
  const seen = {}, seenCt = {};
  countries.forEach(c => {
    if (!/^[A-Z]{3}$/.test(c.iso)) add(s.countries, c.iso, 'ISO3 code is not three capital letters', 'Correct the code in column A.');
    if (seen[c.iso]) add(s.countries, c.iso, 'ISO3 code listed twice', 'Delete the duplicate row.');
    seen[c.iso] = true;
    if (c.ct) {
      if (seenCt[c.ct]) add(s.countries, c.iso, `UN Comtrade code ${c.ct} also used by ${seenCt[c.ct]}`, 'Correct column C.');
      seenCt[c.ct] = c.iso;
    }
    if (!(Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180) || (c.lat === 0 && c.lon === 0)) {
      add(s.countries, c.iso, 'Capital latitude / longitude missing or out of range', 'Enter the capital\'s coordinates in columns G and H.');
    }
  });
  if (!countries.length) add(s.countries, '—', 'No countries listed', `Run ${R.menu} → Update workbook.`);

  const tiers = R.tiers.map(x => x[0].toUpperCase());
  readAgreements_().forEach(a => {
    const t = tiers.indexOf(a.tier.trim().toUpperCase());
    if (t < 0 || t === tiers.length - 1) {
      add(s.agreements, a.name, `Access tier "${a.tier}" is not one of: ${R.tiers.slice(0, -1).map(x => x[0]).join(', ')}`, 'Pick a tier from the dropdown in column C.');
    }
    [a.sideA, a.sideB].forEach(side => String(side || '').split(/[;,]/).map(x => x.trim()).filter(String).forEach(tok => {
      if (isos.indexOf(tok.toUpperCase()) < 0 && !groups[tok.toUpperCase()]) {
        add(s.agreements, a.name, `"${tok}" is neither an ISO3 code nor a group on the Countries tab`, 'Correct the side, or add the group to the countries (column J).');
      }
    }));
    if (!String(a.sideA || '').trim()) add(s.agreements, a.name, 'Side A is empty', 'Enter the countries or group on side A.');
  });

  const needKeys = Object.keys(NEED_LABELS);
  readChains_().forEach(k => {
    k.raw.concat(k.semi, k.fin).forEach(code => {
      const ch = Math.floor(code / 100);
      if (!(code >= 100 && code <= 9799) || ch === 77) add(s.chains, k.name, `HS4 code ${code} is not a valid 4-digit code`, 'Correct the code (e.g. 0401, 2601).');
    });
    if (!k.raw.length && !k.semi.length) add(s.chains, k.name, 'No raw or semi-processed codes', 'Enter at least one code in column C or D.');
    if (!(k.mult >= 1)) add(s.chains, k.name, 'Value multiplier below 1', 'Enter a multiplier of 1 or more in column F.');
    k.needs.forEach(n => { if (needKeys.indexOf(n) < 0) add(s.chains, k.name, `Unknown need "${n}"`, `Use: ${needKeys.join(', ')}.`); });
  });

  const blockIsos = R.countries.map(c => c[0]);
  const code = `Code.gs region block ${R.key}`;
  R.sample.producers.concat(R.sample.processors).forEach(list => list.forEach(iso => {
    if (blockIsos.indexOf(iso) < 0) add(code, 'sample', `Sample list uses ${iso}, which is not in the countries list`, 'Correct the region block in the code.');
  }));
  if (R.sample.producers.length !== R.chains.length || R.sample.processors.length !== R.chains.length) {
    add(code, 'sample', 'Sample producers / processors must have one list per value chain', 'Correct the region block in the code.');
  }
  const names = R.countries.map(c => c[3]);
  ['country', 'exporter', 'importer', 'needs'].forEach(k => {
    if (names.indexOf(R.defaults[k]) < 0) add(code, 'defaults', `Default ${k} "${R.defaults[k]}" is not a listed country`, 'Correct the region block in the code.');
  });
  if (!HS2.some(h => h[1] === R.defaults.product)) add(code, 'defaults', `Default product "${R.defaults.product}" is not an HS2 name`, 'Use a name from the Products tab.');
  R.indicators.forEach(i => {
    if (i.length !== 7 || (i[5] !== 1 && i[5] !== -1) || needKeys.indexOf(i[3]) < 0) {
      add(code, i[0], 'Indicator row is incomplete (needs 7 fields, direction 1 or -1, a known need key)', 'Correct the region block in the code.');
    }
  });
  return out;
}

/** Menu: scans every tab for error values, missing tabs, named ranges and charts. */
function runFullAudit() {
  requireBuilt_();
  const ss = SpreadsheetApp.getActive();
  const problems = [];
  const s = APP.sheets;
  Object.keys(s).forEach(k => {
    if (!ss.getSheetByName(s[k])) problems.push([s[k], '—', 'Tab is missing', `Run ${region_().menu} → Update workbook.`]);
  });
  ['WEIGHTS', 'VA_WEIGHTS'].concat(params_().map(p => p[0])).forEach(n => {
    if (!ss.getRangeByName(n)) problems.push([s.settings, '—', `Named range ${n} is missing`, `Run ${region_().menu} → Update workbook.`]);
  });
  regionProblems_().forEach(p => problems.push(p));
  const ERR = /^#(REF!|N\/A|ERROR!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!)/;
  let scanned = 0;
  Object.keys(s).forEach(k => {
    const sh = ss.getSheetByName(s[k]);
    if (!sh || sh.getLastRow() === 0 || sh.getLastColumn() === 0) return;
    const vals = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
    let found = 0;
    vals.forEach((row, i) => row.forEach((v, j) => {
      scanned++;
      if (!ERR.test(String(v))) return;
      found++;
      if (found <= 20) {
        problems.push([s[k], sh.getRange(i + 1, j + 1).getA1Notation(), `Shows ${v}`,
          'Run Update workbook; if it stays, send this line to whoever maintains the code.']);
      }
    }));
    if (found > 20) problems.push([s[k], '…', `${found - 20} more error cells`, 'See above.']);
  });
  if (rawCount_() > 0) {
    [[s.dashboard, 2], [s.charts, 6], [s.vaSummary, 3], [s.vaCharts, 7], [s.governance, 2], [s.govCompare, 1], [s.quality, 2], [s.economy, 2], [s.ai, 5],
      [s.top, 1], [s.country, 4], [s.explain, 1], [s.needs, 1], [s.settings, 2], [s.chains, 1], [s.countries, 1], [s.agreements, 1]].forEach(([name, n]) => {
      const sh = ss.getSheetByName(name);
      if (sh && hs4Count_() === 0 && (name === s.vaSummary || name === s.vaCharts)) return;
      if (sh && !Object.keys(readGov_()).length && (name === s.governance || name === s.govCompare)) return;
      if (sh && !Object.keys(readQs_()).length && name === s.quality) return;
      if (sh && !Object.keys(readEco_()).length && name === s.economy) return;
      if (sh && !Object.keys(readAi_()).length && name === s.ai) return;
      if (sh && sh.getCharts().length < n) {
        problems.push([name, '—', `${sh.getCharts().length} of ${n} charts drawn`, 'Run menu 3 (Compute).']);
      }
    });
  }

  const sh = sheet_(APP.sheets.health);
  const A = auditRow_();
  clearSheetBody_(sh, A + 3);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
  const summary = problems.length
    ? `Audit run ${stamp}: ${problems.length} problem(s) found in ${scanned.toLocaleString()} cells — see the list below.`
    : `Audit run ${stamp}: no problems found. ${scanned.toLocaleString()} cells on ${Object.keys(s).length} tabs checked, all named ranges and charts present, ` +
      `countries, agreements and value chains valid.`;
  sh.getRange(A + 1, 1).setValue(summary).setFontWeight('bold')
    .setFontColor(problems.length ? '#a50e0e' : '#0d652d').setBackground(problems.length ? APP.color.warn : '#e6f4ea')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  if (problems.length) {
    ensureRows_(sh, A + 3 + problems.length);
    sh.getRange(A + 3, 1, problems.length, 4).setValues(problems);
  }
  sh.activate();
  notify_(problems.length ? `Audit: ${problems.length} problem(s) found — see Health_Check.` : 'Audit: no problems found.');
}
