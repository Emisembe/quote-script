/*******************************************************************************
 * THE AFRICAN TECH OPPORTUNITY — one-file Google Apps Script
 *
 * What it does
 *   Builds a complete, live workbook that shows how much the business models of
 *   big Western tech firms (Amazon, Google, Meta, Uber, Netflix, PayPal, ...)
 *   could be worth if replicated for Africa — using population, internet reach
 *   and income comparisons. Everything is shown in numbers, text and charts.
 *
 * How to use
 *   1. Open a new Google Sheet ▸ Extensions ▸ Apps Script.
 *   2. Delete any code there, paste this whole file, click Save.
 *   3. Run the function  buildAll  once (approve the permissions prompt).
 *      After that you can also use the menu  🌍 Africa Tech ▸ Build / rebuild.
 *   4. Change the yellow cells on the "Assumptions" sheet (or the yellow
 *      revenue / share cells on "Global Firms") — every number, sentence and
 *      chart updates automatically.
 *
 * Sheets created
 *   Dashboard ........ headline numbers, written insights, 6 charts
 *   Africa Potential . the model: what each business is worth in Africa
 *   Global Firms ..... the Western companies, their revenue, African players
 *   Population ....... Africa vs the West, 1950–2100, country comparison
 *   Assumptions ...... every input you can change
 *   Read Me .......... method, sources and caveats
 *
 * All figures are rounded public estimates (FY2024 annual reports, UN World
 * Population Prospects 2024, ITU, IMF). Treat results as an illustration of
 * scale, not as investment advice.
 ******************************************************************************/

/* ============================== CONFIG ===================================== */

const SHEETS = {
  DASH: 'Dashboard',
  AFRICA: 'Africa Potential',
  FIRMS: 'Global Firms',
  POP: 'Population',
  ASSUME: 'Assumptions',
  SETTINGS: 'Settings',
  README: 'Read Me'
};

const COLORS = {
  green: '#0B6E4F', greenLight: '#E3F1EA',
  gold: '#E9A23B', goldLight: '#FDF1DC',
  blue: '#3A6EA5', blueLight: '#E4EDF7',
  grey: '#9AA5B1', greyLight: '#F4F5F7',
  dark: '#1F2933', input: '#FFF6C7', white: '#FFFFFF'
};

// Chart palette: muted, colour-blind-friendly. Amber is the accent, kept for
// Africa / the key takeaway; slate and blue are for comparison series.
const CHART = {
  accent: '#E9A23B',   // amber — Africa, the headline series
  teal: '#2A9D8F',     // main single-series colour
  blue: '#3A6EA5',     // the West / secondary
  slate: '#5B6B7A',
  light: '#B8C4CF',    // de-emphasised comparison (e.g. global, conservative)
  text: '#1F2933', muted: '#6B7785'
};

// Default creator credit. Change it any time on the Settings tab, then run
// 🌍 Africa Tech ▸ Refresh charts. Shown as "Source: … | Chart by <name>".
const DEFAULT_CREDIT = 'Murdock Emisembe';
const CREDIT_MAX = 30;        // keeps every subtitle under SUBTITLE_MAX
const SUBTITLE_MAX = 70;      // single line, never clips

// Ranking charts show at most the top N items (the tables keep all of them).
const TOP_N = 12;

// Chart sizes and Dashboard chart rows (each chart is H px ≈ H/21 rows tall).
const DASH = { W: 560, H: 360, R1: 17, R2: 37, R3: 57 };

// First data row on "Global Firms" and "Africa Potential" (row 4 = headers).
const FIRST_ROW = 5;

/* --- Editable inputs. Each becomes a named range used by every formula. --- */
const ASSUMPTIONS = [
  { name: 'WEST_POP',      label: 'The West: population 2024 (USA, Canada, EU-27, UK)', value: 900,  unit: 'millions', note: 'USA 341 + Canada 41 + EU-27 449 + UK 69 (UN WPP 2024, rounded)' },
  { name: 'WEST_POP_2050', label: 'The West: population 2050',                         value: 925,  unit: 'millions', note: 'UN WPP 2024 medium variant, approx.' },
  { name: 'AFR_POP',       label: 'Africa: population 2024 (54 countries)',            value: 1520, unit: 'millions', note: 'UN WPP 2024, approx.' },
  { name: 'AFR_POP_2050',  label: 'Africa: population 2050',                           value: 2480, unit: 'millions', note: 'UN WPP 2024 medium variant, approx.' },
  { name: 'WEST_NET',      label: 'The West: share of people online',                  value: 0.92, unit: 'share',    note: 'ITU / DataReportal, approx.' },
  { name: 'AFR_NET',       label: 'Africa: share of people online 2024',               value: 0.38, unit: 'share',    note: 'ITU estimate ~37–40%' },
  { name: 'AFR_NET_2050',  label: 'Africa: share of people online 2050 (your view)',   value: 0.75, unit: 'share',    note: 'Assumption — smartphones and data keep getting cheaper' },
  { name: 'WEST_GDP',      label: 'The West: income per person (GDP/capita, USD)',     value: 58000, unit: 'usd',     note: 'Population-weighted, IMF WEO 2024, approx.' },
  { name: 'AFR_GDP',       label: 'Africa: income per person 2024 (GDP/capita, USD)',  value: 2000, unit: 'usd',      note: 'IMF WEO 2024, approx.' },
  { name: 'AFR_GDP_2050',  label: 'Africa: income per person 2050 (in 2024 USD)',      value: 4000, unit: 'usd',      note: 'Assumption ≈ 2.7% real growth per year' },
  { name: 'MULT_CONS',     label: 'Scenario multiplier — Conservative',                value: 0.5,  unit: 'x',        note: 'Slower adoption, lower prices, more competition' },
  { name: 'MULT_BASE',     label: 'Scenario multiplier — Base',                        value: 1,    unit: 'x',        note: 'Spending scales exactly with income and internet reach' },
  { name: 'MULT_BULL',     label: 'Scenario multiplier — Bull',                        value: 2.5,  unit: 'x',        note: '≈ purchasing-power (PPP) view + mobile-first leapfrogging (like M-Pesa)' },
  { name: 'VAL_MULT',      label: 'Valuation multiple (company value ÷ yearly revenue)', value: 5,  unit: 'x',        note: 'Tech companies often trade at 3–10× revenue' },
  { name: 'MKT_SHARE',     label: 'Market share one African startup could win',        value: 0.10, unit: 'share',    note: 'Used for the "one startup" columns' }
];

const UNIT = {
  millions: { text: 'million people', fmt: '#,##0' },
  share:    { text: '% (0–100%)',      fmt: '0%' },
  usd:      { text: 'USD per person per year', fmt: '"$"#,##0' },
  x:        { text: 'multiplier',      fmt: '0.0"×"' }
};

/* --- Western firms. Revenue = latest full year (mostly FY2024), USD bn, rounded.
 *     "West share" = estimated share of revenue earned in USA/Canada/Europe.
 *     Sorted by revenue automatically (see .sort at the end). */
const FIRMS = [
  // Company, Sector, HQ, What they do, Revenue, West share, African players today, Idea to build for Africa
  ['Amazon', 'E-commerce & Logistics', 'USA', 'Online marketplace, logistics, AWS cloud', 638, 0.80,
   'Jumia, Takealot, Kilimall, Konga', 'Pan-African marketplace with its own last-mile delivery, pay-on-delivery and mobile-money checkout'],
  ['Alphabet (Google)', 'Advertising & Social', 'USA', 'Search, YouTube, digital advertising', 350, 0.70,
   'No African-owned leader yet', 'Local-language search & voice, plus an Africa-wide ad network for small businesses'],
  ['Microsoft', 'Cloud & Software', 'USA', 'Azure cloud, Office, business software', 245, 0.75,
   'Africa Data Centres, Cassava, Seamfix', 'Local data centres and low-cost business software priced in local currency'],
  ['Meta', 'Advertising & Social', 'USA', 'Facebook, Instagram, WhatsApp advertising', 165, 0.70,
   'No African-owned leader yet', 'Creator and social-commerce platform built around chat-based selling'],
  ['Uber', 'Mobility & Delivery', 'USA', 'Ride-hailing and delivery app', 44, 0.80,
   'SafeBoda, Little, Yango, Bolt (EU)', 'Motorbike/boda-boda and tricycle ride-hailing with cash and mobile-money payment'],
  ['Netflix', 'Media & Entertainment', 'USA', 'Subscription video streaming', 39, 0.70,
   'Showmax, IrokoTV', 'Nollywood & African-content streaming sold in daily/weekly mobile data bundles'],
  ['PayPal', 'Fintech', 'USA', 'Online payments and digital wallets', 31.8, 0.75,
   'Flutterwave, Paystack, M-Pesa, OPay, Moniepoint, Wave', 'Cross-border payments, merchant payments and diaspora remittances'],
  ['Spotify', 'Media & Entertainment', 'Sweden', 'Music & podcast streaming', 17, 0.70,
   'Boomplay, Mdundo, Audiomack', 'Afrobeats/Amapiano-first streaming billed through the mobile operator'],
  ['Airbnb', 'Property & Travel', 'USA', 'Short-term stays marketplace', 11.1, 0.80,
   'Hotels.ng, Travelstart, Wakanow', 'Diaspora and intra-African travel stays with verified hosts and mobile-money booking'],
  ['DoorDash', 'Mobility & Delivery', 'USA', 'Food & grocery delivery', 10.7, 0.98,
   'Chowdeck, Mr D, Glovo (EU)', 'Food, pharmacy and grocery delivery for dense African cities'],
  ['Shopify', 'E-commerce & Logistics', 'Canada', 'Online-store software for merchants', 8.9, 0.85,
   'Bumpa, Selar, Paystack Storefront', '"Shop in a phone" for market traders, with WhatsApp & Instagram checkout'],
  ['Revolut', 'Fintech', 'UK', 'Mobile-first bank', 4.0, 0.85,
   'Kuda, TymeBank, Moniepoint, Chipper Cash', 'Mobile bank for the unbanked: savings, small loans, multi-currency wallets'],
  ['Robinhood', 'Fintech', 'USA', 'Retail stock & crypto investing', 2.95, 1.00,
   'Bamboo, Risevest, EasyEquities, Chaka', 'Micro-investing in local and US shares from $1'],
  ['Teladoc', 'Health, Education & Work', 'USA', 'Telemedicine', 2.57, 0.90,
   'Helium Health, mPharma, Reliance Health', 'Tele-doctor + e-pharmacy + micro health insurance on the phone'],
  ['Zillow', 'Property & Travel', 'USA', 'Property search & listings', 2.24, 1.00,
   'Property24, PropertyPro, Private Property', 'Verified rental & land listings with escrow payments (fights property fraud)'],
  ['Upwork', 'Health, Education & Work', 'USA', 'Freelance talent marketplace', 0.77, 0.75,
   'Andela, Gebeya, Moringa', 'Export African developers, designers and support staff to global clients'],
  ['Duolingo', 'Health, Education & Work', 'USA', 'Gamified language-learning app', 0.75, 0.65,
   'uLesson, Eneza, Gradely', 'Exam-prep and skills app in local languages that works offline on cheap phones'],
  ['Tesla', 'Energy & Clean Mobility', 'USA', 'Electric vehicles, batteries, solar', 97.7, 0.70,
   'Roam, Spiro, BasiGo, Ampersand', 'Electric motorbikes and buses with battery-swap stations, paid in daily instalments'],
  ['Deere & Company', 'Agritech', 'USA', 'Precision farming machinery & software', 51.7, 0.75,
   'Hello Tractor, Twiga Foods, Apollo Agriculture, ThriveAgric', 'Tractor-sharing, farm-input credit and market access for smallholder farmers'],
  ['Booking Holdings', 'Property & Travel', 'USA', 'Online hotel & flight booking', 23.7, 0.75,
   'Wakanow, Travelstart', 'Africa-wide flights & hotels booking with local payment methods'],
  ['ADP', 'Cloud & Software', 'USA', 'Payroll & HR software', 19.2, 0.90,
   'SeamlessHR, Workpay, PaySpace', 'Payroll, tax and pension compliance for African employers'],
  ['C.H. Robinson', 'Mobility & Delivery', 'USA', 'Digital freight brokerage', 17.7, 0.95,
   'Kobo360, Lori Systems, Trella', 'Truck-freight marketplace: matches cargo to trucks, tracks loads, pays drivers fast'],
  ['Intuit', 'Cloud & Software', 'USA', 'QuickBooks accounting, TurboTax, Credit Karma', 16.3, 0.95,
   'Kippa, Bumpa, Sage (UK)', 'Bookkeeping, invoicing and tax filing for small businesses on a phone'],
  ['eBay', 'E-commerce & Logistics', 'USA', 'Second-hand & peer-to-peer marketplace', 10.3, 0.80,
   'Jiji, OLX, Jumia', 'Classifieds for cars, phones and used goods with escrow and delivery'],
  ['Experian', 'Fintech', 'Ireland/UK', 'Credit scores, identity checks, fraud data', 7.5, 0.80,
   'Smile ID, Youverify, Creditinfo, Dojah', 'Digital ID checks and credit scores built from mobile-money and phone data'],
  ['Coinbase', 'Fintech', 'USA', 'Crypto & stablecoin exchange', 6.6, 0.90,
   'Yellow Card, Luno, Quidax, Busha', 'Stablecoin dollar savings and cheap cross-border payments'],
  ['OpenAI (private, est.)', 'Artificial Intelligence', 'USA', 'ChatGPT and AI models (revenue is an estimate)', 3.7, 0.70,
   'Lelapa AI, InstaDeep (sold to BioNTech)', 'AI assistants that speak Yoruba, Swahili, Hausa, Amharic, Zulu…'],
  ['Roblox', 'Media & Entertainment', 'USA', 'Online gaming platform', 3.6, 0.80,
   'Carry1st, Kucheza Gaming, Maliyo Games', 'Mobile games and in-game payments built on African stories'],
  ['Affirm', 'Fintech', 'USA', 'Buy-now-pay-later & consumer loans', 2.3, 1.00,
   'Carbon, FairMoney, Branch, Tala, M-Shwari', 'Instant small loans and pay-later for phones, school fees and shop stock'],
  ['Sunrun', 'Energy & Clean Mobility', 'USA', 'Home solar as a subscription', 2.0, 1.00,
   'M-KOPA, Sun King, d.light, Bboxx', 'Pay-as-you-go solar for homes and shops off the power grid'],
  ['Wise', 'Fintech', 'UK', 'Cheap international money transfers', 1.6, 0.80,
   'LemFi, NALA, Afriex, Mukuru', 'Low-cost diaspora remittances and multi-currency accounts'],
  ['Coursera', 'Health, Education & Work', 'USA', 'Online courses & degrees', 0.69, 0.60,
   'ALX, AltSchool Africa, Moringa', 'Online degrees and job-ready tech certificates'],
  ['Lemonade', 'Fintech', 'USA', 'App-based insurance', 0.53, 1.00,
   'Turaco, Pula, Lami', 'Micro-insurance for health, crops and phones sold inside apps']
].sort((a, b) => b[4] - a[4]);

/* --- Africa-first models with no exact Western twin (shown as text) --- */
const AFRICA_FIRST = [
  ['B2B ordering for corner shops', 'Millions of kiosks/dukas restock daily by cash; apps bring ordering, delivery and credit', 'Wasoko, TradeDepot, MaxAB, Omnibiz'],
  ['Agent banking & cash points', 'Most money is still cash; agents let people cash in/out and pay bills', 'Moniepoint, OPay, Paga, M-Pesa agents'],
  ['Digital savings groups', 'Esusu / ajo / chama groups move onto phones with interest and loans', 'PiggyVest, Cowrywise, Chamasoft'],
  ['Super-apps', 'One app for payments, rides, food and bills (the Asian WeChat/Grab model)', 'OPay, M-Pesa Super App, Yango'],
  ['Medical drone & supply chains', 'Blood, vaccines and medicine delivered to rural clinics', 'Zipline (Rwanda/Ghana), LifeBank'],
  ['Cold chain for farmers', 'Solar-powered cold rooms cut food waste after harvest', 'ColdHubs, Koolboks, Inspira Farms'],
  ['Rural internet', 'Satellite and low-cost towers for the ~60% still offline', 'Starlink (private), Africa Mobile Networks'],
  ['Cybersecurity', 'Fraud and cyber-attacks grow with digital money', 'Few African leaders yet — open space']
];

/* --- Proof it already works in Africa --- */
const AFRICAN_WINS = [
  ['M-Pesa (Safaricom)', 'Kenya', 'Mobile money', '50m+ users across Africa; > $1bn yearly revenue for Safaricom'],
  ['Flutterwave', 'Nigeria', 'Payments infrastructure', 'Valued at ~$3bn (2022)'],
  ['Paystack', 'Nigeria', 'Online payments', 'Bought by Stripe for $200m+ (2020)'],
  ['OPay', 'Nigeria', 'Payments super-app', 'Valued at ~$2bn (2021)'],
  ['Chipper Cash', 'Pan-African', 'Cross-border payments', 'Valued at ~$2bn (2021)'],
  ['Wave', 'Senegal', 'Mobile money', 'Valued at ~$1.7bn (2021)'],
  ['Andela', 'Nigeria / Kenya', 'Tech talent export', 'Valued at ~$1.5bn (2021)'],
  ['Moniepoint', 'Nigeria', 'Business banking & payments', 'Became a $1bn+ "unicorn" (2024)'],
  ['TymeBank (Tyme Group)', 'South Africa', 'Digital bank', 'Became a $1bn+ "unicorn" (2024)'],
  ['Jumia', 'Pan-African', 'E-commerce', 'Listed on the New York Stock Exchange (2019)']
];

/* --- Countries: population 2024 (m), share online, median age (approx.) --- */
const COUNTRIES = [
  ['Nigeria', 'Africa', 229, 0.45, 18], ['Ethiopia', 'Africa', 129, 0.21, 19],
  ['Egypt', 'Africa', 116, 0.72, 24],   ['DR Congo', 'Africa', 109, 0.27, 16],
  ['Tanzania', 'Africa', 68, 0.32, 18], ['South Africa', 'Africa', 64, 0.75, 28],
  ['Kenya', 'Africa', 56, 0.41, 20],    ['Uganda', 'Africa', 50, 0.27, 16],
  ['Algeria', 'Africa', 47, 0.77, 28],  ['Morocco', 'Africa', 38, 0.90, 29],
  ['Ghana', 'Africa', 34, 0.70, 21],    ["Côte d'Ivoire", 'Africa', 32, 0.40, 19],
  ['Senegal', 'Africa', 18, 0.60, 19],  ['Rwanda', 'Africa', 14, 0.34, 20],
  ['USA', 'West', 341, 0.92, 38],       ['Germany', 'West', 84, 0.93, 45],
  ['UK', 'West', 69, 0.97, 40],         ['France', 'West', 68, 0.92, 42],
  ['Italy', 'West', 59, 0.86, 48],      ['Spain', 'West', 48, 0.95, 45],
  ['Canada', 'West', 41, 0.94, 41]
].sort((a, b) => b[2] - a[2]);

/* --- Population over time (millions). 2024/2050 come from Assumptions. --- */
const TRAJECTORY = [
  ['1950', 228, 576], ['1975', 416, 700], ['2000', 819, 801],
  ['2024', '=AFR_POP', '=WEST_POP'], ['2050', '=AFR_POP_2050', '=WEST_POP_2050'],
  ['2075', 3200, 920], ['2100', 3800, 900]
];

// Row positions on the Population sheet (used by Dashboard formulas).
const POP_C_FIRST = 17;
const POP_C_LAST = POP_C_FIRST + COUNTRIES.length - 1;

/* ============================== MENU ======================================= */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🌍 Africa Tech')
    .addItem('Build / rebuild dashboard (keeps your inputs)', 'buildAll')
    .addItem('Refresh charts (after changing inputs or the credit name)', 'refreshCharts')
    .addItem('Reset everything to default numbers', 'resetToDefaults')
    .addSeparator()
    .addItem('How the model works', 'showAbout')
    .addToUi();
}

function buildAll() { build_(false); }

function resetToDefaults() {
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('Reset to defaults?',
    'This rebuilds every sheet and puts all yellow input cells back to their default values.',
    ui.ButtonSet.OK_CANCEL);
  if (ok === ui.Button.OK) build_(true);
}

function showAbout() {
  SpreadsheetApp.getUi().alert('How the model works',
    'For each Western company:\n\n' +
    '1. Revenue earned in the West ÷ people in the West = what an average Western person spends with that company per year.\n' +
    '2. Divide by the share of Westerners online = spend per Western internet user.\n' +
    '3. Multiply by the number of Africans online.\n' +
    '4. Multiply by the affordability factor (African income ÷ Western income).\n' +
    '5. Multiply by the scenario multiplier (Conservative / Base / Bull).\n\n' +
    '2050 uses Africa\'s projected population, internet reach and income.\n' +
    'Company value = yearly revenue × valuation multiple.\n\n' +
    'Change the yellow cells on "Assumptions" and everything updates.',
    SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ============================== BUILD ====================================== */

function build_(resetInputs) {
  const ss = SpreadsheetApp.getActive();
  const saved = resetInputs ? { inputs: {}, firms: {}, credit: null } : readSaved_(ss);
  ss.toast('Building your Africa tech dashboard…', '🌍 Africa Tech', 10);

  buildAssumptions_(ss, saved);
  buildSettings_(ss, saved);
  buildPopulation_(ss);
  buildFirms_(ss, saved);
  buildAfrica_(ss);
  buildDashboard_(ss);
  buildReadMe_(ss);
  drawAllCharts_(ss);

  [SHEETS.DASH, SHEETS.AFRICA, SHEETS.FIRMS, SHEETS.POP, SHEETS.ASSUME, SHEETS.SETTINGS, SHEETS.README]
    .forEach((name, i) => { ss.setActiveSheet(ss.getSheetByName(name)); ss.moveActiveSheet(i + 1); });
  ss.setActiveSheet(ss.getSheetByName(SHEETS.DASH));
  SpreadsheetApp.flush();
  ss.toast('Done! Change the yellow cells on "Assumptions" to explore.', '🌍 Africa Tech', 8);
}

/** Redraw only the charts: picks up new values (axis headroom) and the credit name. */
function refreshCharts() {
  const ss = SpreadsheetApp.getActive();
  const missing = [SHEETS.DASH, SHEETS.AFRICA, SHEETS.FIRMS, SHEETS.POP, SHEETS.SETTINGS].filter(n => !ss.getSheetByName(n));
  if (missing.length) { build_(false); return; }   // first run, or a sheet was deleted
  ss.toast('Redrawing charts…', '🌍 Africa Tech', 5);
  drawAllCharts_(ss);
  ss.toast('Charts refreshed.', '🌍 Africa Tech', 5);
}

/** Keep the user's edited inputs when rebuilding. */
function readSaved_(ss) {
  const out = { inputs: {}, firms: {}, credit: null };
  const names = {};
  ss.getNamedRanges().forEach(nr => { names[nr.getName()] = nr; });
  if (names.CREDIT_NAME) {
    try { out.credit = String(names.CREDIT_NAME.getRange().getValue()); } catch (e) { /* use default */ }
  }
  ASSUMPTIONS.forEach(a => {
    if (!names[a.name]) return;
    try {
      const v = names[a.name].getRange().getValue();
      if (typeof v === 'number') out.inputs[a.name] = v;
    } catch (e) { /* named range points at a deleted sheet — use the default */ }
  });
  const fs = ss.getSheetByName(SHEETS.FIRMS);
  if (fs && fs.getLastRow() >= FIRST_ROW) {
    fs.getRange(FIRST_ROW, 2, fs.getLastRow() - FIRST_ROW + 1, 6).getValues().forEach(r => {
      if (r[0] && typeof r[4] === 'number' && typeof r[5] === 'number') out.firms[r[0]] = { rev: r[4], share: r[5] };
    });
  }
  return out;
}

/* --------------------------- Assumptions ---------------------------------- */

function buildAssumptions_(ss, saved) {
  const sh = resetSheet_(ss, SHEETS.ASSUME);
  title_(sh, 'A1:D1', 'A2:D2', '⚙️ Assumptions — change the yellow cells',
    'Every number, sentence and chart in this workbook is calculated from these inputs. Edit a yellow cell and watch the Dashboard update.');

  header_(sh.getRange('A4:D4').setValues([['Assumption', 'Value', 'Unit', 'Source / note']]));
  ASSUMPTIONS.forEach((a, i) => {
    const r = 5 + i;
    const v = saved.inputs[a.name] !== undefined ? saved.inputs[a.name] : a.value;
    sh.getRange(r, 1, 1, 4).setValues([[a.label, v, UNIT[a.unit].text, a.note]]);
    const cell = sh.getRange(r, 2);
    cell.setNumberFormat(UNIT[a.unit].fmt).setBackground(COLORS.input).setFontWeight('bold').setHorizontalAlignment('center');
    cell.setDataValidation(SpreadsheetApp.newDataValidation()
      .requireNumberBetween(a.unit === 'share' ? 0 : 0.0001, a.unit === 'share' ? 1 : 1e9)
      .setAllowInvalid(false)
      .setHelpText(a.unit === 'share' ? 'Enter a percentage, e.g. 38%' : 'Enter a positive number')
      .build());
    setName_(ss, a.name, cell);
  });
  const last = 4 + ASSUMPTIONS.length;
  sh.getRange(5, 1, ASSUMPTIONS.length, 4).setVerticalAlignment('middle').setWrap(true);
  sh.getRange(4, 1, ASSUMPTIONS.length + 1, 4).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(last + 2, 1, 1, 4).merge()
    .setValue('Tip: the Bull multiplier of ~2.5× roughly equals using purchasing-power (PPP) incomes instead of dollar incomes — money goes further in most African economies.')
    .setFontStyle('italic').setWrap(true).setFontColor('#52606D');
  sh.setRowHeight(last + 2, 36);

  sh.setColumnWidth(1, 380); sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 170); sh.setColumnWidth(4, 430);
  sh.setFrozenRows(4);
}

/* --------------------------- Settings ------------------------------------- */

function buildSettings_(ss, saved) {
  const sh = resetSheet_(ss, SHEETS.SETTINGS);
  title_(sh, 'A1:C1', 'A2:C2', '🎛️ Settings — presentation',
    'Model inputs live on "Assumptions". These settings change how the charts are labelled.');
  header_(sh.getRange('A4:C4').setValues([['Setting', 'Value', 'What it does']]));
  const credit = saved.credit !== null && saved.credit !== undefined ? saved.credit : DEFAULT_CREDIT;
  sh.getRange('A5:C5').setValues([['Chart credit name', credit,
    `Appears as "Source: … | Chart by ${credit || '<name>'}" in every chart subtitle and in the note under each chart. ` +
    `Max ${CREDIT_MAX} characters. Leave empty for no credit. After a change, run 🌍 Africa Tech ▸ Refresh charts.`]]);
  const cell = sh.getRange('B5');
  cell.setNumberFormat('@').setBackground(COLORS.input).setFontWeight('bold');
  cell.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireFormulaSatisfied(`=LEN(B5)<=${CREDIT_MAX}`).setAllowInvalid(false)
    .setHelpText(`Up to ${CREDIT_MAX} characters so chart subtitles stay on one line.`).build());
  setName_(ss, 'CREDIT_NAME', cell);
  sh.getRange('A5:C5').setVerticalAlignment('middle').setWrap(true);
  sh.getRange('A4:C5').setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);
  sh.setColumnWidth(1, 200); sh.setColumnWidth(2, 240); sh.setColumnWidth(3, 560);
  sh.setRowHeight(5, 48);
}

/** Current credit name from the Settings tab (falls back to the default). */
function creditName_(ss) {
  const nr = ss.getNamedRanges().filter(n => n.getName() === 'CREDIT_NAME')[0];
  if (!nr) return DEFAULT_CREDIT;
  try { return String(nr.getRange().getValue() || '').trim(); } catch (e) { return DEFAULT_CREDIT; }
}

/* --------------------------- Population ----------------------------------- */

function buildPopulation_(ss) {
  const sh = resetSheet_(ss, SHEETS.POP);
  title_(sh, 'A1:H1', 'A2:H2', '👥 Population: Africa vs the West',
    'Africa is the youngest and fastest-growing region on Earth. By 2050 roughly one in four people in the world will be African.');

  // Region comparison
  sh.getRange('A4').setValue('Africa vs the West').setFontWeight('bold').setFontSize(12);
  header_(sh.getRange('A5:D5').setValues([['Metric', 'Africa', 'The West*', 'Africa ÷ West']]));
  sh.getRange(6, 1, 7, 4).setValues([
    ['Population 2024 (millions)', '=AFR_POP', '=WEST_POP', '=B6/C6'],
    ['Population 2050 (millions)', '=AFR_POP_2050', '=WEST_POP_2050', '=B7/C7'],
    ['Growth 2024 → 2050', '=B7/B6-1', '=C7/C6-1', ''],
    ['Internet users 2024 (millions)', '=AFR_POP*AFR_NET', '=WEST_POP*WEST_NET', '=B9/C9'],
    ['Internet users 2050 (millions)', '=AFR_POP_2050*AFR_NET_2050', '=WEST_POP_2050*WEST_NET', '=B10/C10'],
    ['Income per person (USD/yr)', '=AFR_GDP', '=WEST_GDP', '=B11/C11'],
    ['Median age (years)', 19, 42, '=B12/C12']
  ]);
  sh.getRange('B6:C7').setNumberFormat('#,##0');
  sh.getRange('B8:C8').setNumberFormat('+0%;-0%');
  sh.getRange('B9:C10').setNumberFormat('#,##0');
  sh.getRange('B11:C11').setNumberFormat('"$"#,##0');
  sh.getRange('B12:C12').setNumberFormat('0').setBackground(COLORS.input);
  sh.getRange('D6:D12').setNumberFormat('0.0"×"');
  sh.getRange('D11').setNumberFormat('0.000"×"');
  sh.getRange('D12').setNumberFormat('0.00"×"');
  sh.getRange('B6:B12').setFontColor(COLORS.green).setFontWeight('bold');
  sh.getRange('C6:C12').setFontColor(COLORS.blue).setFontWeight('bold');
  sh.getRange('A5:D12').setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange('A13').setValue('*The West = USA, Canada, EU-27 and UK. Sources: UN World Population Prospects 2024, ITU, IMF (rounded).')
    .setFontStyle('italic').setFontColor('#52606D');

  // Population over time
  sh.getRange('F4').setValue('Population over time (millions)').setFontWeight('bold').setFontSize(12);
  header_(sh.getRange('F5:H5').setValues([['Year', 'Africa', 'The West']]));
  sh.getRange(6, 6, TRAJECTORY.length, 1).setNumberFormat('@');
  sh.getRange(6, 6, TRAJECTORY.length, 3).setValues(TRAJECTORY);
  sh.getRange(6, 7, TRAJECTORY.length, 2).setNumberFormat('#,##0');
  sh.getRange(5, 6, TRAJECTORY.length + 1, 3).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);

  // Country comparison
  sh.getRange(POP_C_FIRST - 2, 1).setValue('Country comparison (2024)').setFontWeight('bold').setFontSize(12);
  header_(sh.getRange(POP_C_FIRST - 1, 1, 1, 6).setValues([[
    'Country', 'Region', 'Population (millions)', 'Share of people online', 'Internet users (millions)', 'Median age']]));
  sh.getRange(POP_C_FIRST, 1, COUNTRIES.length, 6).setValues(COUNTRIES.map((c, i) => {
    const r = POP_C_FIRST + i;
    return [c[0], c[1], c[2], c[3], `=C${r}*D${r}`, c[4]];
  }));
  sh.getRange(POP_C_FIRST, 3, COUNTRIES.length, 1).setNumberFormat('#,##0');
  sh.getRange(POP_C_FIRST, 4, COUNTRIES.length, 1).setNumberFormat('0%');
  sh.getRange(POP_C_FIRST, 5, COUNTRIES.length, 1).setNumberFormat('#,##0');
  sh.getRange(POP_C_FIRST, 1, COUNTRIES.length, 6).setBackgrounds(
    COUNTRIES.map(c => Array(6).fill(c[1] === 'Africa' ? COLORS.greenLight : COLORS.blueLight)));
  sh.getRange(POP_C_FIRST, 3, COUNTRIES.length, 2).setBackground(COLORS.input);
  sh.getRange(POP_C_FIRST - 1, 1, COUNTRIES.length + 1, 6).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);

  sh.setColumnWidth(1, 230);
  [2, 3, 4, 5, 6, 7, 8].forEach(c => sh.setColumnWidth(c, 110));
  sh.setColumnWidth(9, 30);

  // Chart data with short legend labels (columns T–V), already sorted by population
  const nc = COUNTRIES.length;
  sh.getRange(POP_C_FIRST - 2, 20).setValue(`Chart data (auto, top ${Math.min(TOP_N, nc)})`).setFontWeight('bold').setFontColor(COLORS.green);
  chartHead_(sh, POP_C_FIRST - 1, 20, ['Country', 'Population', 'Online']);
  sh.getRange(POP_C_FIRST, 20).setFormula(`=ARRAY_CONSTRAIN({A${POP_C_FIRST}:A${POP_C_LAST},C${POP_C_FIRST}:C${POP_C_LAST},E${POP_C_FIRST}:E${POP_C_LAST}},${Math.min(TOP_N, nc)},3)`);
  sh.getRange(POP_C_FIRST, 21, nc, 2).setNumberFormat('#,##0');
  sh.setColumnWidth(20, 130);

  sh.setFrozenRows(2);
}

/* --------------------------- Global Firms --------------------------------- */

function buildFirms_(ss, saved) {
  const sh = resetSheet_(ss, SHEETS.FIRMS);
  const n = FIRMS.length, last = FIRST_ROW + n - 1, tot = last + 1;
  title_(sh, 'A1:K1', 'A2:K2', '🏢 Global tech firms making big money in the West',
    'Revenue = latest full year (FY2024, USD billions, rounded). "Share earned in the West" is an estimate — edit the yellow cells if you have better data.');

  header_(sh.getRange(4, 1, 1, 11).setValues([[
    '#', 'Company', 'Sector', 'HQ', 'What they do', 'Global revenue FY2024 (USD bn)', 'Share earned in the West (est.)',
    'Revenue from the West (USD bn)', 'Spend per Western person (USD/yr)', 'African players today', 'Idea to build for Africa']]));

  sh.getRange(FIRST_ROW, 1, n, 11).setValues(FIRMS.map((f, i) => {
    const r = FIRST_ROW + i;
    const s = saved.firms[f[0]];
    return [i + 1, f[0], f[1], f[2], f[3], s ? s.rev : f[4], s ? s.share : f[5],
      `=F${r}*G${r}`, `=H${r}*1000/WEST_POP`, f[6], f[7]];
  }));
  sh.getRange(tot, 1, 1, 11).setValues([['', 'TOTAL', '', '', '', `=SUM(F${FIRST_ROW}:F${last})`, `=H${tot}/F${tot}`,
    `=SUM(H${FIRST_ROW}:H${last})`, `=SUM(I${FIRST_ROW}:I${last})`, '', '']]);

  zebra_(sh.getRange(FIRST_ROW, 1, n, 11));
  sh.getRange(FIRST_ROW, 6, n, 2).setBackground(COLORS.input);
  sh.getRange(FIRST_ROW, 6, n + 1, 1).setNumberFormat('#,##0.0');
  sh.getRange(FIRST_ROW, 7, n + 1, 1).setNumberFormat('0%');
  sh.getRange(FIRST_ROW, 8, n + 1, 1).setNumberFormat('#,##0.0');
  sh.getRange(FIRST_ROW, 9, n + 1, 1).setNumberFormat('"$"#,##0.00');
  sh.getRange(FIRST_ROW, 2, n, 1).setFontWeight('bold');
  sh.getRange(FIRST_ROW, 10, n, 2).setWrap(true);
  sh.getRange(FIRST_ROW, 5, n, 1).setWrap(true);
  sh.getRange(FIRST_ROW, 1, n + 1, 11).setVerticalAlignment('middle');
  total_(sh.getRange(tot, 1, 1, 11));
  sh.getRange(4, 1, n + 2, 11).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);

  [30, 150, 170, 70, 230, 115, 115, 115, 125, 250, 360].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.setFrozenRows(4); // no frozen columns: the merged title row would block it

  // Chart data (columns M–R): top N, sorted descending by the value plotted
  sh.getRange(3, 13).setValue(`Chart data (auto-sorted, top ${TOP_N})`).setFontWeight('bold').setFontColor(COLORS.green);
  chartHead_(sh, 4, 13, ['Company', 'Global', 'From the West']);
  sh.getRange(5, 13).setFormula(`=SORTN({B${FIRST_ROW}:B${last},F${FIRST_ROW}:F${last},H${FIRST_ROW}:H${last}},${TOP_N},0,2,FALSE)`);
  sh.getRange(5, 14, TOP_N, 2).setNumberFormat('"$"#,##0.0');
  chartHead_(sh, 4, 17, ['Company', 'Spend per person']);
  sh.getRange(5, 17).setFormula(`=SORTN({B${FIRST_ROW}:B${last},I${FIRST_ROW}:I${last}},${TOP_N},0,2,FALSE)`);
  sh.getRange(5, 18, TOP_N, 1).setNumberFormat('"$"#,##0.0');
  [150, 85, 100, 20, 150, 110].forEach((w, i) => sh.setColumnWidth(13 + i, w));

}

/* --------------------------- Africa Potential ----------------------------- */

function buildAfrica_(ss) {
  const sh = resetSheet_(ss, SHEETS.AFRICA);
  const n = FIRMS.length, last = FIRST_ROW + n - 1, tot = last + 1;
  const GF = `'${SHEETS.FIRMS}'!`;
  title_(sh, 'A1:M1', 'A2:M2', '💡 The African potential of each business model',
    'Value in Africa = spend per Western internet user × Africans online × affordability (African ÷ Western income) × scenario multiplier.  All money in USD billions per year unless stated.');

  header_(sh.getRange(4, 1, 1, 13).setValues([[
    'Business model (Western example)', 'Sector', 'Spend per Western person (USD/yr)', 'Spend per Western internet user (USD/yr)',
    'Africans online 2024 (millions)', 'Affordability factor (Africa ÷ West income)',
    'Conservative 2024', 'Base 2024', 'Bull 2024', 'Base 2050', 'Market value 2050 (base × multiple)',
    'One startup @ target share: revenue 2050', 'One startup: company value 2050']]));

  const rows = [];
  for (let r = FIRST_ROW; r <= last; r++) {
    rows.push([
      `=${GF}B${r}`, `=${GF}C${r}`, `=${GF}I${r}`, `=C${r}/WEST_NET`, '=AFR_POP*AFR_NET', '=AFR_GDP/WEST_GDP',
      `=D${r}*E${r}*F${r}*MULT_CONS/1000`, `=D${r}*E${r}*F${r}*MULT_BASE/1000`, `=D${r}*E${r}*F${r}*MULT_BULL/1000`,
      `=D${r}*(AFR_POP_2050*AFR_NET_2050)*(AFR_GDP_2050/WEST_GDP)*MULT_BASE/1000`,
      `=J${r}*VAL_MULT`, `=J${r}*MKT_SHARE`, `=L${r}*VAL_MULT`
    ]);
  }
  sh.getRange(FIRST_ROW, 1, n, 13).setValues(rows);
  const sumCols = ['G', 'H', 'I', 'J', 'K', 'L', 'M'].map(c => `=SUM(${c}${FIRST_ROW}:${c}${last})`);
  sh.getRange(tot, 1, 1, 13).setValues([['TOTAL (all ' + n + ' models)', '', '', '', '', ''].concat(sumCols)]);

  zebra_(sh.getRange(FIRST_ROW, 1, n, 13));
  sh.getRange(FIRST_ROW, 3, n, 2).setNumberFormat('"$"#,##0.00');
  sh.getRange(FIRST_ROW, 5, n, 1).setNumberFormat('#,##0');
  sh.getRange(FIRST_ROW, 6, n, 1).setNumberFormat('0.000');
  sh.getRange(FIRST_ROW, 7, n + 1, 7).setNumberFormat('"$"#,##0.0');
  sh.getRange(FIRST_ROW, 1, n, 1).setFontWeight('bold');
  sh.getRange(FIRST_ROW, 8, n + 1, 1).setFontWeight('bold').setFontColor(COLORS.green);
  sh.getRange(FIRST_ROW, 10, n + 1, 1).setFontWeight('bold').setFontColor(COLORS.green);
  total_(sh.getRange(tot, 1, 1, 13));
  sh.getRange(4, 1, n + 2, 13).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);

  // Heat-map on the 2050 column
  const heat = SpreadsheetApp.newConditionalFormatRule()
    .setGradientMinpoint(COLORS.white).setGradientMaxpoint('#7CC4A4')
    .setRanges([sh.getRange(FIRST_ROW, 10, n, 1)]).build();
  sh.setConditionalFormatRules([heat]);

  // Proof it works
  const pr = tot + 3;
  sh.getRange(pr, 1).setValue('✅ Proof it already works — African tech success stories').setFontWeight('bold').setFontSize(12);
  header_(sh.getRange(pr + 1, 1, 1, 4).setValues([['Company', 'Country', 'What they do', 'Milestone']]));
  sh.getRange(pr + 2, 1, AFRICAN_WINS.length, 4).setValues(AFRICAN_WINS);
  zebra_(sh.getRange(pr + 2, 1, AFRICAN_WINS.length, 4));
  sh.getRange(pr + 1, 1, AFRICAN_WINS.length + 1, 4).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);

  [230, 170, 110, 115, 110, 120, 105, 105, 105, 105, 130, 135, 130].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.setRowHeight(4, 60);
  sh.setFrozenRows(4); // no frozen columns: the merged title row would block it

  const af = pr + AFRICAN_WINS.length + 4;
  sh.getRange(af, 1).setValue('🌱 Africa-first models — no exact Western twin, but big local demand').setFontWeight('bold').setFontSize(12);
  header_(sh.getRange(af + 1, 1, 1, 3).setValues([['Model', 'Why it works in Africa', 'Players today']]));
  sh.getRange(af + 2, 1, AFRICA_FIRST.length, 3).setValues(AFRICA_FIRST).setWrap(true).setVerticalAlignment('middle');
  zebra_(sh.getRange(af + 2, 1, AFRICA_FIRST.length, 3));
  sh.getRange(af + 1, 1, AFRICA_FIRST.length + 1, 3).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);

  // Chart data (columns O–R and T–V): top N, sorted descending by the key value
  sh.getRange(3, 15).setValue(`Chart data (auto-sorted, top ${TOP_N})`).setFontWeight('bold').setFontColor(COLORS.green);
  chartHead_(sh, 4, 15, ['Model', 'Conservative', 'Base', 'Bull']);
  sh.getRange(5, 15).setFormula(`=SORTN({A${FIRST_ROW}:A${last},G${FIRST_ROW}:G${last},H${FIRST_ROW}:H${last},I${FIRST_ROW}:I${last}},${TOP_N},0,3,FALSE)`);
  sh.getRange(5, 16, TOP_N, 3).setNumberFormat('"$"#,##0.0');
  chartHead_(sh, 4, 20, ['Model', '2024', '2050']);
  sh.getRange(5, 20).setFormula(`=SORTN({A${FIRST_ROW}:A${last},H${FIRST_ROW}:H${last},J${FIRST_ROW}:J${last}},${TOP_N},0,3,FALSE)`);
  sh.getRange(5, 21, TOP_N, 2).setNumberFormat('"$"#,##0.0');
  [180, 95, 80, 80, 20, 180, 80, 80].forEach((w, i) => sh.setColumnWidth(15 + i, w));

}

/* --------------------------- Dashboard ------------------------------------ */

function buildDashboard_(ss) {
  const sh = resetSheet_(ss, SHEETS.DASH);
  const n = FIRMS.length, last = FIRST_ROW + n - 1, tot = last + 1;
  const AP = `'${SHEETS.AFRICA}'!`, GF = `'${SHEETS.FIRMS}'!`, PP = `'${SHEETS.POP}'!`;
  const cty = `${PP}$A$${POP_C_FIRST}:$E$${POP_C_LAST}`;

  sh.setColumnWidth(1, 20);
  for (let c = 2; c <= 13; c++) sh.setColumnWidth(c, 95);
  sh.setColumnWidth(14, 30); sh.setColumnWidth(15, 220);
  sh.setColumnWidth(16, 100); sh.setColumnWidth(17, 100); sh.setColumnWidth(18, 70);

  title_(sh, 'B1:M1', 'B2:M2', '🌍 The African Tech Opportunity',
    'What if the business models that made Western tech giants rich were built for Africa\'s young, fast-growing, mobile-first population?');

  /* KPI tiles */
  const kpis = [
    ['AFRICA POPULATION 2024', '=AFR_POP/1000', '0.00" bn"', '="vs "&FIXED(WEST_POP/1000,2)&" bn in the West"'],
    ['AFRICANS ONLINE TODAY', '=AFR_POP*AFR_NET', '#,##0" m"', `="USA population: "&FIXED(VLOOKUP("USA",${cty},3,FALSE),0)&" m"`],
    ['AFRICA POPULATION 2050', '=AFR_POP_2050/1000', '0.00" bn"', '=FIXED(AFR_POP_2050/WEST_POP_2050,1)&"× the West"'],
    [`WESTERN REVENUE, ${n} FIRMS`, `=${GF}H${tot}`, '"$"#,##0" bn"', '="per year, earned in the West"'],
    ['AFRICA POTENTIAL TODAY', `=${AP}H${tot}`, '"$"#,##0" bn"', '="per year (base case)"'],
    ['AFRICA POTENTIAL 2050', `=${AP}J${tot}`, '"$"#,##0" bn"', `="worth ~$"&FIXED(${AP}K${tot},0)&" bn as companies"`]
  ];
  kpis.forEach((k, i) => {
    const col = 2 + i * 2;
    const bg = i % 2 ? COLORS.goldLight : COLORS.greenLight;
    sh.getRange(4, col, 1, 2).merge().setValue(k[0]).setFontSize(8).setFontWeight('bold').setFontColor('#52606D');
    sh.getRange(5, col, 1, 2).merge().setFormula(k[1]).setNumberFormat(k[2]).setFontSize(20).setFontWeight('bold')
      .setFontColor(i % 2 ? '#9A5B00' : COLORS.green);
    sh.getRange(6, col, 1, 2).merge().setFormula(k[3]).setFontSize(8).setFontColor('#52606D');
    sh.getRange(4, col, 3, 2).setBackground(bg).setHorizontalAlignment('center').setVerticalAlignment('middle')
      .setBorder(true, true, true, true, null, null, COLORS.white, SpreadsheetApp.BorderStyle.SOLID_THICK);
  });
  sh.setRowHeight(4, 24); sh.setRowHeight(5, 42); sh.setRowHeight(6, 22);

  /* Chart data (right-hand side) — built first so insights can reference it */
  sh.getRange('O4').setValue('CHART DATA (auto-calculated — do not edit)').setFontWeight('bold').setFontColor('#52606D');

  block_(sh, 6, 'Africa vs the West (millions)', ['', 'Africa', 'The West'], [
    ['People 2024', '=AFR_POP', '=WEST_POP'],
    ['People 2050', '=AFR_POP_2050', '=WEST_POP_2050'],
    ['Online 2024', '=AFR_POP*AFR_NET', '=WEST_POP*WEST_NET'],
    ['Online 2050', '=AFR_POP_2050*AFR_NET_2050', '=WEST_POP_2050*WEST_NET']
  ], '#,##0');

  block_(sh, 14, 'Top 10 models for Africa, base 2050 (USD bn/yr)', ['Business model', 'USD bn/yr'], null, '"$"#,##0.0');
  sh.getRange('O16').setFormula(`=SORTN({${AP}A${FIRST_ROW}:A${last},${AP}J${FIRST_ROW}:J${last}},10,0,2,FALSE)`);
  sh.getRange('P16:P25').setNumberFormat('"$"#,##0.0');

  // Sector totals: unsorted helper in T:U, sorted copy in O:P for the chart
  const { sectors, scenRow, trajRow, onRow } = dashLayout_();
  const secLast = 30 + sectors.length - 1;
  block_(sh, 28, 'Value by sector, base 2050 (USD bn/yr)', ['Sector', 'USD bn/yr'], null, '"$"#,##0.0');
  sh.getRange(28, 20).setValue('Sector totals (helper)').setFontColor('#8A97A4');
  sh.getRange(30, 20, sectors.length, 2).setValues(
    sectors.map((s, i) => [s, `=SUMIF(${AP}$B$${FIRST_ROW}:$B$${last},T${30 + i},${AP}$J$${FIRST_ROW}:$J$${last})`]));
  sh.getRange(30, 20, sectors.length, 2).setFontColor('#8A97A4');
  sh.getRange('O30').setFormula(`=SORT(T30:U${secLast},2,FALSE)`);
  sh.getRange(30, 16, sectors.length, 1).setNumberFormat('"$"#,##0.0');
  sh.setColumnWidth(19, 20); sh.setColumnWidth(20, 190); sh.setColumnWidth(21, 90);

  block_(sh, scenRow, 'Total African potential by scenario (USD bn/yr)', ['Scenario', 'USD bn/yr'], [
    ['Conservative 2024', `=${AP}G${tot}`], ['Base 2024', `=${AP}H${tot}`],
    ['Bull 2024', `=${AP}I${tot}`], ['Base 2050', `=${AP}J${tot}`]
  ], '"$"#,##0.0');

  block_(sh, trajRow, 'Population over time (millions)', ['Year', 'Africa', 'The West'],
    TRAJECTORY.map((_, i) => [`=${PP}F${6 + i}`, `=${PP}G${6 + i}`, `=${PP}H${6 + i}`]), '#,##0');

  block_(sh, onRow, 'Internet users by country (millions)', ['Country', 'Africa', 'The West', 'sort'], null, '#,##0');
  const pa = `${PP}A${POP_C_FIRST}:A${POP_C_LAST}`, pb = `${PP}B${POP_C_FIRST}:B${POP_C_LAST}`, pe = `${PP}E${POP_C_FIRST}:E${POP_C_LAST}`;
  sh.getRange(onRow + 2, 15).setFormula(
    `=ARRAYFORMULA(SORTN({${pa},IF(${pb}="Africa",${pe},""),IF(${pb}="West",${pe},""),${pe}},12,0,4,FALSE))`);
  sh.getRange(onRow + 2, 16, 12, 3).setNumberFormat('#,##0');
  sh.getRange(onRow + 1, 18, 13, 1).setFontColor('#C0C6CC');

  /* Key insights (live sentences) */
  sh.getRange('B8:M8').merge().setValue('KEY INSIGHTS').setFontWeight('bold').setFontColor(COLORS.white).setBackground(COLORS.dark);
  const usPop = `VLOOKUP("USA",${cty},3,FALSE)`, ukPop = `VLOOKUP("UK",${cty},3,FALSE)`, ngNet = `VLOOKUP("Nigeria",${cty},5,FALSE)`;
  const insights = [
    `="👥  Africa has "&FIXED(AFR_POP/1000,2)&" billion people — "&FIXED(AFR_POP/WEST_POP,1)&"× the population of the whole West (USA, Canada, EU-27 and UK combined)."`,
    `="🌐  "&FIXED(AFR_POP*AFR_NET,0)&" million Africans are already online — "&IF(AFR_POP*AFR_NET>${usPop},"more than","close to")&" the entire population of the USA ("&FIXED(${usPop},0)&" m). Yet only "&FIXED(AFR_NET*100,0)&"%"&" of Africans are online, vs "&FIXED(WEST_NET*100,0)&"%"&" in the West — the growth is still ahead."`,
    `="🇳🇬  Nigeria alone has ~"&FIXED(${ngNet},0)&" million internet users — "&IF(${ngNet}>${ukPop},"more than","close to")&" the whole population of the UK ("&FIXED(${ukPop},0)&" m)."`,
    `="📈  By 2050 Africa adds "&FIXED(AFR_POP_2050-AFR_POP,0)&" million people while the West adds only "&FIXED(WEST_POP_2050-WEST_POP,0)&" million. Median age: Africa "&${PP}B12&" vs West "&${PP}C12&" — a young, mobile-first customer base for decades."`,
    `="💰  These ${n} Western firms earn ~$"&FIXED(${GF}H${tot},0)&" bn a year in the West. Adjusted for Africa's population, income and internet reach, the same models are worth ~$"&FIXED(${AP}H${tot},0)&" bn a year in Africa today and ~$"&FIXED(${AP}J${tot},0)&" bn a year by 2050 (base case)."`,
    `="🚀  Biggest opportunity: the "&O16&" model — ~$"&FIXED(P16,1)&" bn/yr in Africa by 2050. One African startup winning "&FIXED(MKT_SHARE*100,0)&"%"&" of it would earn ~$"&FIXED(P16*MKT_SHARE,1)&" bn/yr and could be worth ~$"&FIXED(P16*MKT_SHARE*VAL_MULT,1)&" bn."`
  ];
  insights.forEach((f, i) => {
    const r = 9 + i;
    sh.getRange(r, 2, 1, 12).merge().setFormula(f).setWrap(true).setVerticalAlignment('middle')
      .setBackground(i % 2 ? COLORS.white : COLORS.greyLight).setFontSize(10);
    sh.setRowHeight(r, 36);
  });

  /* Charts */
  sh.getRange('B16:M16').merge().setValue('CHARTS').setFontWeight('bold').setFontColor(COLORS.white).setBackground(COLORS.dark);
  sh.getRange(DASH.R3 + Math.ceil(DASH.H / 21) + 2, 2, 1, 12).merge()
    .setValue('Estimates for illustration only, not investment advice. Sources: company annual reports (FY2024), UN World Population Prospects 2024, ITU, IMF WEO. See "Read Me" for the method.')
    .setFontStyle('italic').setFontSize(8).setFontColor('#52606D').setWrap(true);
  sh.setFrozenRows(2);
}

/* --------------------------- Read Me -------------------------------------- */

function buildReadMe_(ss) {
  const sh = resetSheet_(ss, SHEETS.README);
  title_(sh, 'A1:A1', 'A2:A2', '📖 Read Me — method, sources, caveats', 'How the numbers are built, so you can explain and defend them.');
  const lines = [
    ['THE IDEA'],
    ['Western tech giants built huge businesses on simple models: marketplaces, payments, ads, streaming, ride-hailing, cloud. Africa has more people than the whole West, is younger, and is coming online fast. This workbook estimates what the same models could be worth in Africa.'],
    [''],
    ['THE METHOD (per company)'],
    ['1. Revenue from the West = global revenue × estimated share earned in USA, Canada, EU and UK.'],
    ['2. Spend per Western person = revenue from the West ÷ Western population.'],
    ['3. Spend per Western internet user = step 2 ÷ share of Westerners online.'],
    ['4. Africa potential = spend per internet user × Africans online × affordability factor × scenario multiplier.'],
    ['   • Affordability factor = African income per person ÷ Western income per person (Africans spend less in dollars).'],
    ['   • Scenarios: Conservative 0.5×, Base 1×, Bull 2.5× (≈ purchasing-power view + mobile-first leapfrogging).'],
    ['5. 2050 = same logic with Africa\'s 2050 population, internet reach and income (in 2024 dollars).'],
    ['6. Market value = yearly revenue × valuation multiple. "One startup" = market × your target market share.'],
    [''],
    ['HOW TO USE'],
    ['• Change yellow cells on "Assumptions" (population, internet, income, scenarios, valuation, market share).'],
    ['• Change yellow revenue / West-share cells on "Global Firms", or population / internet cells on "Population".'],
    ['• Menu 🌍 Africa Tech ▸ Build / rebuild re-draws everything and keeps your Assumptions, firm numbers and credit name.'],
    ['• Chart credit: change your name on the "Settings" tab, then run 🌍 Africa Tech ▸ Refresh charts.'],
    ['• After changing inputs, run Refresh charts so each axis keeps ~20% headroom above the tallest bar.'],
    ['• If numbers or text look odd, set File ▸ Settings ▸ Locale to "United States" or "United Kingdom".'],
    [''],
    ['CAVEATS'],
    ['• All figures are rounded public estimates. Verify before using them in a pitch or investment decision.'],
    ['• Totals add up different markets that overlap (e.g. Meta and Google both sell ads) — read the total as "size of the prize", not one market.'],
    ['• Some Western firms already earn money in Africa; the model shows the potential for African-built alternatives, not untouched space.'],
    ['• Tesla and Deere sell hardware (vehicles, machinery); their numbers show the size of the clean-mobility and farming markets, not software-only revenue.'],
    ['• OpenAI is private: its revenue is a public estimate. Starlink, Stripe and other private firms are left out because they publish no revenue.'],
    ['• Remittances flow INTO Africa, so the Wise row understates that market (Africa receives ~$95bn a year from its diaspora).'],
    [''],
    ['SOURCES'],
    ['Company annual reports / 10-K filings FY2024 · UN World Population Prospects 2024 · ITU Facts & Figures · IMF World Economic Outlook · DataReportal · Public funding announcements for African startups.']
  ];
  sh.getRange(4, 1, lines.length, 1).setValues(lines).setWrap(true).setVerticalAlignment('top');
  lines.forEach((l, i) => {
    if (/^[A-Z][A-Z ]+[A-Z]( \(|$)/.test(l[0])) sh.getRange(4 + i, 1).setFontWeight('bold').setFontColor(COLORS.green).setFontSize(12);
  });
  sh.setColumnWidth(1, 900);
}

/* ============================== HELPERS ==================================== */

function resetSheet_(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.getCharts().forEach(c => sh.removeChart(c));
  sh.getBandings().forEach(b => b.remove());
  sh.setFrozenRows(0); sh.setFrozenColumns(0);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  sh.clear();
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();
  sh.setConditionalFormatRules([]);
  sh.setHiddenGridlines(true);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setFontFamily('Arial');
  return sh;
}

function title_(sh, titleA1, subA1, text, sub) {
  const t = sh.getRange(titleA1), s = sh.getRange(subA1);
  if (t.getNumColumns() > 1) t.merge();
  if (s.getNumColumns() > 1) s.merge();
  t.setValue(text).setFontSize(18).setFontWeight('bold')
    .setFontColor(COLORS.white).setBackground(COLORS.green).setVerticalAlignment('middle');
  s.setValue(sub).setFontStyle('italic').setFontColor(COLORS.dark)
    .setBackground(COLORS.greenLight).setWrap(true).setVerticalAlignment('middle');
  sh.setRowHeight(1, 46);
  sh.setRowHeight(2, 38);
}

function header_(range) {
  return range.setBackground(COLORS.dark).setFontColor(COLORS.white).setFontWeight('bold')
    .setWrap(true).setVerticalAlignment('middle').setHorizontalAlignment('center');
}

function total_(range) {
  range.setBackground(COLORS.goldLight).setFontWeight('bold')
    .setBorder(true, null, null, null, null, null, COLORS.dark, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
}

function zebra_(range) {
  const rows = range.getNumRows(), cols = range.getNumColumns();
  const bg = [];
  for (let r = 0; r < rows; r++) bg.push(Array(cols).fill(r % 2 ? COLORS.greyLight : COLORS.white));
  range.setBackgrounds(bg);
}

/** Small titled data table on the Dashboard (column O onwards). */
function block_(sh, row, label, headers, rows, fmt) {
  sh.getRange(row, 15).setValue(label).setFontWeight('bold').setFontColor(COLORS.green);
  sh.getRange(row + 1, 15, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground(COLORS.greyLight);
  if (rows) {
    sh.getRange(row + 2, 15, rows.length, rows[0].length).setValues(rows);
    if (rows[0].length > 1) sh.getRange(row + 2, 16, rows.length, rows[0].length - 1).setNumberFormat(fmt);
  }
}

/* ============================== CHARTS ===================================== */

/** Row positions of the Dashboard chart-data blocks (shared by build and charts). */
function dashLayout_() {
  const sectors = [...new Set(FIRMS.map(f => f[1]))];
  const scenRow = 30 + sectors.length + 2;
  const trajRow = scenRow + 8;
  const onRow = trajRow + TRAJECTORY.length + 4;
  return { sectors, scenRow, trajRow, onRow };
}

/** Remove and redraw every chart. Values are read first, so axis headroom fits the data. */
function drawAllCharts_(ss) {
  SpreadsheetApp.flush();
  const credit = creditName_(ss);
  [SHEETS.POP, SHEETS.FIRMS, SHEETS.AFRICA, SHEETS.DASH].forEach(n => {
    const sh = ss.getSheetByName(n);
    sh.getCharts().forEach(c => sh.removeChart(c));
  });
  chartsPopulation_(ss.getSheetByName(SHEETS.POP), credit);
  chartsFirms_(ss.getSheetByName(SHEETS.FIRMS), credit);
  chartsAfrica_(ss.getSheetByName(SHEETS.AFRICA), credit);
  chartsDashboard_(ss.getSheetByName(SHEETS.DASH), credit);
}

const SRC_WPP = 'UN WPP 2024', SRC_ITU = 'ITU', SRC_CO = 'Company reports 2024';
const NOTE_WEST = 'The West = USA, Canada, EU-27, UK.';
const NOTE_MODEL = 'Method: Western spend per internet user × Africans online × (African ÷ Western income). ' +
  'Sources: company annual reports 2024, UN World Population Prospects 2024, ITU, IMF WEO.';

function chartsPopulation_(sh, credit) {
  const k = Math.min(TOP_N, COUNTRIES.length);
  chart_(sh, credit, {
    type: Charts.ChartType.LINE, ranges: [sh.getRange('F5:H12')], row: 4, col: 10, width: 620, height: 320,
    title: 'Population, Africa vs the West, 1950–2100 (millions)', sources: [SRC_WPP],
    note: 'Note: 2050–2100 are UN medium-variant projections. ' + NOTE_WEST,
    colors: [CHART.accent, CHART.blue]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(POP_C_FIRST - 1, 20, k + 1, 3)], row: 21, col: 10,
    width: 760, height: 100 + k * 36,
    title: `Top ${k} countries by population: people & internet users, 2024 (millions)`, sources: [SRC_WPP, SRC_ITU],
    note: 'Note: sorted by population. Internet users = population × share online (ITU / DataReportal).',
    colors: [CHART.light, CHART.teal]
  });
}

function chartsFirms_(sh, credit) {
  const row = FIRST_ROW + FIRMS.length + 3;
  const note = 'Note: fiscal years 2024 (most end Dec 2024; Microsoft, ADP Jun 2024; Experian Mar 2025). ' +
    'OpenAI revenue is a public estimate. Share earned in the West is an estimate. ' + NOTE_WEST;
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(4, 13, TOP_N + 1, 3)], row, col: 2, width: 700, height: 100 + TOP_N * 40,
    title: `Top ${TOP_N} Western tech firms by revenue, fiscal year 2024 (USD bn)`, sources: [SRC_CO], note,
    colors: [CHART.light, CHART.blue]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(4, 17, TOP_N + 1, 2)], row, col: 8, width: 640, height: 100 + TOP_N * 40,
    title: `Spend per person in the West, top ${TOP_N} firms, fiscal year 2024 (USD)`, sources: [SRC_CO],
    note: 'Note: revenue earned in the West ÷ Western population. ' + note.replace('Note: ', ''),
    colors: [CHART.teal]
  });
}

function chartsAfrica_(sh, credit) {
  const tot = FIRST_ROW + FIRMS.length;
  const af = tot + 3 + AFRICAN_WINS.length + 4;
  const row = af + AFRICA_FIRST.length + 4;
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(4, 15, TOP_N + 1, 4)], row, col: 1, width: 720, height: 110 + TOP_N * 50,
    title: `Top ${TOP_N} models: Africa's revenue potential, 2024, 3 scenarios (USD bn)`,
    sources: ['Company reports', 'UN', 'IMF'],
    note: 'Note: yearly revenue, sorted by base case. Conservative 0.5×, Bull 2.5×. ' + NOTE_MODEL,
    colors: [CHART.light, CHART.teal, CHART.accent]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(4, 20, TOP_N + 1, 3)], row, col: 6, width: 720, height: 110 + TOP_N * 50,
    title: `Top ${TOP_N} models: Africa's revenue potential, 2024 vs 2050 (USD bn)`,
    sources: ['Company reports', 'UN', 'IMF'],
    note: 'Note: yearly revenue, base case, sorted by 2050; 2050 in 2024 prices. ' + NOTE_MODEL,
    colors: [CHART.light, CHART.accent]
  });
}

function chartsDashboard_(sh, credit) {
  const { sectors, scenRow, trajRow, onRow } = dashLayout_();
  const W = DASH.W, H = DASH.H;
  const model = ['Company reports', 'UN', 'IMF'];
  chart_(sh, credit, {
    type: Charts.ChartType.COLUMN, ranges: [sh.getRange('O7:Q11')], row: DASH.R1, col: 2, width: W, height: H,
    title: 'People & internet users: Africa vs West, 2024 & 2050 (millions)', sources: [SRC_WPP, SRC_ITU],
    note: 'Note: Africa\'s 2050 online share is an assumption (Assumptions tab). ' + NOTE_WEST,
    colors: [CHART.accent, CHART.blue]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange('O15:P25')], row: DASH.R1, col: 8, width: W, height: H,
    title: 'Top 10 models for Africa: revenue potential, 2050 (USD bn)', sources: model,
    note: 'Note: yearly revenue, base case, 2024 prices. ' + NOTE_MODEL, colors: [CHART.teal]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(29, 15, sectors.length + 1, 2)], row: DASH.R2, col: 2, width: W, height: H,
    title: "Africa's revenue potential by sector, 2050 (USD bn)", sources: model,
    note: 'Note: yearly revenue, base case, 2024 prices; sum of the models in each sector. ' + NOTE_MODEL, colors: [CHART.teal]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.COLUMN, ranges: [sh.getRange(scenRow + 1, 15, 5, 2)], row: DASH.R2, col: 8, width: W, height: H,
    title: "Africa's revenue potential by scenario, 2024 & 2050 (USD bn)", sources: model,
    note: `Note: yearly revenue, sum of ${FIRMS.length} models (overlapping markets are added). Conservative 0.5×, Bull 2.5×. ` + NOTE_MODEL,
    colors: [CHART.teal]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.LINE, ranges: [sh.getRange(trajRow + 1, 15, TRAJECTORY.length + 1, 3)], row: DASH.R3, col: 2, width: W, height: H,
    title: 'Population, Africa vs the West, 1950–2100 (millions)', sources: [SRC_WPP],
    note: 'Note: 2050–2100 are UN medium-variant projections. ' + NOTE_WEST, colors: [CHART.accent, CHART.blue]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(onRow + 1, 15, 13, 3)], row: DASH.R3, col: 8, width: W, height: H,
    title: 'Top 12 countries by internet users, 2024 (millions)', sources: [SRC_WPP, SRC_ITU],
    note: 'Note: internet users = population × share online (ITU / DataReportal). ' + NOTE_WEST,
    colors: [CHART.accent, CHART.blue], stacked: true
  });
}

/** "Source: A, B | Chart by Name", dropping trailing sources until it fits SUBTITLE_MAX. */
function subtitle_(sources, credit) {
  const tail = credit ? ` | Chart by ${credit}` : '';
  let src = sources.slice();
  let text = `Source: ${src.join(', ')}${tail}`;
  while (text.length > SUBTITLE_MAX && src.length > 1) { src.pop(); text = `Source: ${src.join(', ')}${tail}`; }
  return text;
}

/** Smallest "nice" number ≥ x, in fine steps so headroom stays close to 20–25%. */
function niceMax_(x) {
  if (!(x > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const steps = [1, 1.1, 1.2, 1.25, 1.4, 1.5, 1.6, 1.8, 2, 2.25, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10];
  for (const m of steps) if (m * p >= x - 1e-9) return m * p;
  return 10 * p;
}

/**
 * One place that applies the chart standards to every chart:
 *  1. title: metric, unit, exact period; subtitle "Source: … | Chart by <credit>", ≤ 70 chars
 *  2. value axis max = 20–25% above the largest value (or stacked total): no clipped labels
 *  3. outside-end data labels in dark text; at most TOP_N categories; height grows with rows
 *  4. fixed left margin sized to the longest category label (no "…" truncation)
 *  5. legend hidden for one series, at the top otherwise; zero baseline; no gridlines
 * The method/source note goes in the cell under the chart and updates live with the credit.
 * spec: {type, ranges, row, col, width, height, title, sources, note, colors, stacked}
 */
function chart_(sh, credit, spec) {
  const type = spec.type;
  const isBar = type === Charts.ChartType.BAR;
  const isLine = type === Charts.ChartType.LINE;
  const domain = spec.ranges[0];
  const dataRanges = spec.ranges.length === 1 ? [domain] : spec.ranges.slice(1);
  const series = spec.ranges.length === 1 ? domain.getNumColumns() - 1
    : dataRanges.reduce((t, r) => t + r.getNumColumns(), 0);

  // Read the plotted values (header row and label column skipped)
  const rows = domain.getNumRows() - 1;
  const perRow = [];
  for (let i = 0; i < rows; i++) perRow.push([]);
  dataRanges.forEach(r => {
    const v = r.getValues().slice(1);
    const skip = spec.ranges.length === 1 ? 1 : 0;
    v.forEach((row, i) => row.slice(skip).forEach(x => { if (typeof x === 'number' && isFinite(x)) perRow[i].push(x); }));
  });
  const peak = Math.max(0, ...perRow.map(a => a.length ? (spec.stacked ? a.reduce((s, x) => s + x, 0) : Math.max(...a)) : 0));
  const labels = domain.getValues().slice(1).map(r => String(r[0] === undefined || r[0] === null ? '' : r[0]));
  const longest = Math.max(8, ...labels.map(l => l.length));

  const seriesOpt = {};
  for (let i = 0; i < series; i++) {
    seriesOpt[i] = {
      color: spec.colors[i % spec.colors.length], dataLabel: 'value',
      dataLabelPlacement: spec.stacked ? 'center' : (isLine ? 'above' : 'outsideEnd'),
      dataLabelTextStyle: { fontSize: 9, bold: true, color: CHART.text }
    };
  }
  const valueAxis = {
    minValue: 0, viewWindow: { min: 0 },
    gridlines: { count: 0, color: '#FFFFFF' }, minorGridlines: { count: 0 },
    baselineColor: CHART.slate, textStyle: { fontSize: 9, color: CHART.slate }
  };
  if (peak > 0) {
    const top = niceMax_(peak * (isBar ? 1.25 : 1.2));   // bars need room for horizontal labels
    valueAxis.maxValue = top;
    valueAxis.viewWindow.max = top;
  }
  const categoryAxis = { textStyle: { fontSize: 10, color: CHART.text }, gridlines: { color: '#FFFFFF' } };

  const top = series > 1 ? 80 : 60;   // title + subtitle (+ legend)
  const chartArea = isBar
    ? { left: Math.min(280, 16 + Math.round(longest * 6.6)), top, width: 0, height: spec.height - top - 30 }
    : { left: 56, top, width: spec.width - 80, height: spec.height - top - 56 };
  if (isBar) chartArea.width = spec.width - chartArea.left - 24;

  const opts = {
    title: spec.title,
    subtitle: subtitle_(spec.sources, credit),
    titleTextStyle: { fontSize: 12, bold: true, color: CHART.text },
    subtitleTextStyle: { fontSize: 10, color: CHART.slate },
    colors: spec.colors,
    series: seriesOpt,
    legend: series > 1 ? { position: 'top', alignment: 'start', textStyle: { fontSize: 10, color: CHART.text } } : { position: 'none' },
    hAxis: isBar ? valueAxis : categoryAxis,
    vAxis: isBar ? categoryAxis : valueAxis,
    chartArea,
    backgroundColor: COLORS.white,
    width: spec.width, height: spec.height
  };
  if (spec.stacked) opts.isStacked = true;
  if (isLine) { opts.pointSize = 5; opts.lineWidth = 3; }
  if (isBar) opts.bar = { groupWidth: '70%' };

  let b = sh.newChart().setChartType(type).setPosition(spec.row, spec.col, 0, 0).setNumHeaders(1);
  spec.ranges.forEach(r => { b = b.addRange(r); });
  Object.keys(opts).forEach(k => { b = b.setOption(k, opts[k]); });
  sh.insertChart(b.build());

  // Method & full sources under the chart; the credit updates live from Settings
  if (spec.note) {
    const note = spec.note.replace(/"/g, '""');
    sh.getRange(spec.row + Math.ceil(spec.height / 21), spec.col)
      .setFormula(`="${note}"&IF(CREDIT_NAME="",""," | Chart by "&CREDIT_NAME)`)
      .setFontSize(8).setFontStyle('italic').setFontColor(CHART.slate);
  }
}

/** Header row for a chart-data helper table (kept as text so "2024" stays a label). */
function chartHead_(sh, row, col, headers) {
  const r = sh.getRange(row, col, 1, headers.length);
  r.setNumberFormat('@').setValues([headers]).setFontWeight('bold').setBackground(COLORS.greyLight);
  return r;
}

/** Create or re-point a named range. Never deletes blindly: Apps Script batches
 *  writes, so a failed removeNamedRange() surfaces later, outside any try/catch. */
function setName_(ss, name, range) {
  const existing = ss.getNamedRanges().filter(nr => nr.getName() === name)[0];
  if (existing) existing.setRange(range);
  else ss.setNamedRange(name, range);
}
