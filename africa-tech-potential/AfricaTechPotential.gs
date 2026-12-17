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
  README: 'Read Me',
  MARKETS: 'Markets',
  HEALTH: 'Health Check',
  TEST: 'Chart Test'
};

// Chart style (Settings tab). "Simple" (default) uses only title, subtitle, colours and
// legend: proven to draw. "Styled" adds data labels and fitted axes, but some Google
// accounts draw it as an empty frame (tested in v1.6). An old saved "Standard" falls back to Simple.
const CHART_STYLES = ['Simple', 'Styled'];

// Bump with every change; shown on Settings and Read Me.
const APP_VERSION = '1.9';

// Charts each tab should have (used by the health check).
const EXPECTED_CHARTS = { 'Population': 2, 'Global Firms': 2, 'Africa Potential': 2, 'Dashboard': 6, 'Markets': 5 };

// Assumption presets (menu ▸ Assumption presets). Only these inputs change.
const PRESETS = {
  Cautious:  { AFR_NET_2050: 0.60, AFR_GDP_2050: 3000, MKT_SHARE: 0.05, VAL_MULT: 3 },
  Default:   null,   // = the default values in ASSUMPTIONS
  Ambitious: { AFR_NET_2050: 0.90, AFR_GDP_2050: 5500, MKT_SHARE: 0.15, VAL_MULT: 8 }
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

/* --- Markets tab: continents and 40 countries (rounded public estimates).
 *  [name, type, continent, people 2024 (m), people 2050 (m), share online 2024,
 *   income per person (GDP per capita, USD 2024), median age]
 *  Sources: UN World Population Prospects 2024, ITU / DataReportal, IMF WEO 2024.
 *  Africa and the West link to the Assumptions tab so every tab agrees. */
const PLACES_CONTINENTS = [
  ['Africa', 'Continent', 'Africa', '=AFR_POP', '=AFR_POP_2050', '=AFR_NET', '=AFR_GDP', 19],
  ['Asia', 'Continent', 'Asia', 4800, 5290, 0.67, 8300, 32],
  ['Europe', 'Continent', 'Europe', 742, 703, 0.91, 36000, 42],
  ['Latin America & Caribbean', 'Continent', 'Latin America & Caribbean', 666, 749, 0.78, 10500, 31],
  ['Northern America', 'Continent', 'Northern America', 384, 421, 0.93, 82000, 39],
  ['Oceania', 'Continent', 'Oceania', 46, 58, 0.74, 45000, 33],
  ['The West (USA, Canada, EU, UK)', 'Region', 'Several', '=WEST_POP', '=WEST_POP_2050', '=WEST_NET', '=WEST_GDP', 42]
];
const PLACES_COUNTRIES = [
  ['India', 'Asia', 1450, 1670, 0.56, 2700, 28], ['China', 'Asia', 1410, 1260, 0.78, 13000, 39],
  ['USA', 'Northern America', 341, 380, 0.92, 85000, 38], ['Indonesia', 'Asia', 283, 317, 0.69, 5000, 30],
  ['Pakistan', 'Asia', 251, 386, 0.45, 1500, 20], ['Nigeria', 'Africa', 229, 377, 0.45, 1100, 18],
  ['Brazil', 'Latin America & Caribbean', 212, 217, 0.84, 10500, 34], ['Bangladesh', 'Asia', 174, 204, 0.45, 2600, 26],
  ['Russia', 'Europe', 145, 133, 0.90, 14000, 40], ['Mexico', 'Latin America & Caribbean', 131, 144, 0.78, 13700, 30],
  ['Ethiopia', 'Africa', 129, 214, 0.21, 1300, 19], ['Japan', 'Asia', 124, 105, 0.87, 33000, 49],
  ['Egypt', 'Africa', 116, 160, 0.72, 3400, 24], ['Philippines', 'Asia', 116, 140, 0.73, 4000, 25],
  ['DR Congo', 'Africa', 109, 218, 0.27, 650, 16], ['Vietnam', 'Asia', 101, 107, 0.79, 4700, 33],
  ['Turkey', 'Asia', 87, 95, 0.86, 15000, 33], ['Germany', 'Europe', 84, 80, 0.93, 54000, 45],
  ['UK', 'Europe', 69, 74, 0.97, 52000, 40], ['France', 'Europe', 68, 68, 0.92, 47000, 42],
  ['Tanzania', 'Africa', 68, 130, 0.32, 1200, 18], ['South Africa', 'Africa', 64, 75, 0.75, 6000, 28],
  ['Italy', 'Europe', 59, 52, 0.86, 39000, 48], ['Kenya', 'Africa', 56, 86, 0.41, 2200, 20],
  ['Colombia', 'Latin America & Caribbean', 53, 56, 0.75, 7000, 32], ['South Korea', 'Asia', 52, 45, 0.97, 34000, 45],
  ['Uganda', 'Africa', 50, 88, 0.27, 1000, 16], ['Spain', 'Europe', 48, 46, 0.95, 34000, 45],
  ['Algeria', 'Africa', 47, 59, 0.77, 5600, 28], ['Argentina', 'Latin America & Caribbean', 46, 50, 0.89, 13000, 32],
  ['Canada', 'Northern America', 41, 49, 0.94, 54000, 41], ['Morocco', 'Africa', 38, 43, 0.90, 4000, 29],
  ['Ghana', 'Africa', 34, 52, 0.70, 2400, 21], ['Saudi Arabia', 'Asia', 34, 40, 0.99, 33000, 30],
  ["Côte d'Ivoire", 'Africa', 32, 52, 0.40, 2700, 19], ['Australia', 'Oceania', 27, 34, 0.97, 65000, 38],
  ['Senegal', 'Africa', 18, 31, 0.60, 1800, 19], ['Rwanda', 'Africa', 14, 23, 0.34, 1000, 20],
  ['United Arab Emirates', 'Asia', 11, 15, 0.99, 50000, 33], ['New Zealand', 'Oceania', 5, 6, 0.95, 48000, 38]
].sort((a, b) => b[2] - a[2]);
const MK = { CARD: 6, TABLE_HEAD: 25 };     // results card starts row 6; places table header row 25
MK.FIRST = MK.TABLE_HEAD + 1;                // first place row (Africa)
MK.CONT_LAST = MK.FIRST + 5;                 // last of the 6 continents
MK.LAST = MK.FIRST + PLACES_CONTINENTS.length + PLACES_COUNTRIES.length - 1;
const MK_CATCHUP = 0.65;                     // 2050 online share = today + 65% of the gap to 95%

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
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🌍 Africa Tech')
    .addItem('Build / rebuild dashboard (keeps your inputs)', 'buildAll')
    .addItem('Refresh charts (so axes fit the numbers)', 'refreshCharts')
    .addItem('Change chart credit name…', 'changeCreditName')
    .addSubMenu(ui.createMenu('Chart style')
      .addItem('Simple charts (recommended, always draw)', 'useSimpleCharts')
      .addItem('Styled charts (number labels; may be blank)', 'useStyledCharts')
      .addItem('Run chart test (finds what blanks styled charts)', 'runChartTest'))
    .addSeparator()
    .addSubMenu(ui.createMenu('Assumption presets')
      .addItem('Cautious (slower growth, 5% share)', 'presetCautious')
      .addItem('Default', 'presetDefault')
      .addItem('Ambitious (faster growth, 15% share)', 'presetAmbitious'))
    .addSubMenu(ui.createMenu('Go to')
      .addItem('Dashboard', 'goDashboard')
      .addItem('Africa Potential', 'goAfrica')
      .addItem('Markets (pick a country or continent)', 'goMarkets')
      .addItem('Assumptions (inputs)', 'goAssumptions')
      .addItem('Settings (credit name)', 'goSettings'))
    .addSeparator()
    .addItem('Run health check', 'runHealthCheck')
    .addItem('Reset everything to default numbers', 'resetToDefaults')
    .addItem('How the model works', 'showAbout')
    .addToUi();
}

/**
 * Simple trigger: runs on every edit.
 *  - Credit name changed on Settings → rewrite every chart subtitle at once (no redraw).
 *  - An input changed → remind to refresh charts so the axes fit the new values.
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    const ss = e.source || SpreadsheetApp.getActive();
    const name = e.range.getSheet().getName();
    if (name === SHEETS.SETTINGS && e.range.getA1Notation() === 'B5') {
      const n = updateChartCredits_(ss);
      status_(ss, `Credit updated on ${n} charts`);
    } else if (name === SHEETS.MARKETS && e.range.getA1Notation() === 'B4') {
      status_(ss, `Target market: ${e.range.getValue()} (Markets tab and its charts updated)`);
    } else if (name === SHEETS.SETTINGS && e.range.getA1Notation() === 'B8') {
      status_(ss, 'Chart style changed: run 🌍 Africa Tech ▸ Refresh charts to redraw');
    } else if ([SHEETS.ASSUME, SHEETS.FIRMS, SHEETS.POP].indexOf(name) >= 0) {
      status_(ss, 'Inputs changed: run 🌍 Africa Tech ▸ Refresh charts so every axis fits the new values');
    }
  } catch (err) { /* simple triggers must never show an error to the user */ }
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
  const saved = resetInputs ? { inputs: {}, firms: {}, credit: null, style: null, target: null, places: {} } : readSaved_(ss);
  let charts = 0;
  const steps = [
    ['Assumptions', () => buildAssumptions_(ss, saved)],
    ['Settings', () => buildSettings_(ss, saved)],
    ['Population', () => buildPopulation_(ss)],
    ['Global Firms', () => buildFirms_(ss, saved)],
    ['Africa Potential', () => buildAfrica_(ss)],
    ['Dashboard', () => buildDashboard_(ss)],
    ['Markets', () => buildMarkets_(ss, saved)],
    ['Read Me', () => buildReadMe_(ss)],
    ['Charts', () => { charts = drawAllCharts_(ss); }]
  ];
  steps.forEach(([label, fn], k) => {
    ss.toast(`Step ${k + 1} of ${steps.length}: ${label}…`, '🌍 Africa Tech', 30);
    fn();
  });

  [SHEETS.DASH, SHEETS.MARKETS, SHEETS.AFRICA, SHEETS.FIRMS, SHEETS.POP, SHEETS.ASSUME, SHEETS.SETTINGS, SHEETS.README, SHEETS.HEALTH, SHEETS.TEST]
    .forEach((name, i) => { const sh = ss.getSheetByName(name); if (sh) { ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1); } });
  ss.setActiveSheet(ss.getSheetByName(SHEETS.DASH));
  status_(ss, `Done: workbook built with ${charts} charts (version ${APP_VERSION})`);
  ss.toast(`Done: ${charts} charts drawn. Change the yellow cells on "Assumptions" to explore.`, '🌍 Africa Tech', 8);
}

/** Redraw only the charts: picks up new values (axis headroom) and the credit name. */
function refreshCharts() {
  const ss = SpreadsheetApp.getActive();
  const missing = [SHEETS.DASH, SHEETS.AFRICA, SHEETS.FIRMS, SHEETS.POP, SHEETS.SETTINGS, SHEETS.MARKETS].filter(n => !ss.getSheetByName(n));
  if (missing.length) { build_(false); return; }   // first run, or a sheet was deleted
  ss.toast('Redrawing charts…', '🌍 Africa Tech', 20);
  const n = drawAllCharts_(ss);
  status_(ss, `Done: ${n} charts refreshed`);
  ss.toast(`Done: ${n} charts refreshed.`, '🌍 Africa Tech', 5);
}

/** Menu: ask for a new credit name, save it on Settings and update every chart subtitle. */
function changeCreditName() {
  const ss = SpreadsheetApp.getActive(), ui = SpreadsheetApp.getUi();
  if (!ss.getSheetByName(SHEETS.SETTINGS)) { ui.alert('Run "Build / rebuild dashboard" first.'); return; }
  const res = ui.prompt('Chart credit name',
    `Shown as "Chart by …" on every chart. Up to ${CREDIT_MAX} characters. Leave empty for no credit.\n\nNow: ${creditName_(ss) || '(none)'}`,
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const name = res.getResponseText().trim();
  if (name.length > CREDIT_MAX) { ui.alert(`That name has ${name.length} characters. Please use ${CREDIT_MAX} or fewer.`); return; }
  ss.getRangeByName('CREDIT_NAME').setValue(name);
  const n = updateChartCredits_(ss);
  status_(ss, `Credit set to "${name || '(none)'}" on ${n} charts`);
  ss.toast(`Credit updated on ${n} charts.`, '🌍 Africa Tech', 5);
}

function useSimpleCharts() { setChartStyle_('Simple'); }
function useStyledCharts() { setChartStyle_('Styled'); }
function setChartStyle_(style) {
  const ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName(SHEETS.SETTINGS)) { SpreadsheetApp.getUi().alert('Run "Build / rebuild dashboard" first.'); return; }
  ss.getRangeByName('CHART_STYLE').setValue(style);
  ss.toast(`Redrawing charts in the ${style} style…`, '🌍 Africa Tech', 20);
  const n = drawAllCharts_(ss);
  status_(ss, `Done: ${n} charts redrawn (${style} style)`);
  ss.setActiveSheet(ss.getSheetByName(SHEETS.DASH));
  ss.toast(`Done: ${n} charts in the ${style} style.`, '🌍 Africa Tech', 6);
}

/**
 * Menu: draws 10 small test charts on a "Chart Test" tab. Chart 1 is the plain chart;
 * each next chart adds ONE styling option. The first blank chart names the option that
 * this Google account cannot draw, so it can be left out of the standard style.
 */
const CHART_TEST_STEPS = [
  ['1 plain', {}],
  ['2 + font Arial', { fontName: 'Arial' }],
  ['3 + axis from 0 to 60', { hAxis: { viewWindow: { min: 0, max: 60 } } }],
  ['4 + short number format', { hAxis: { format: 'short' } }],
  ['5 + no gridlines', { hAxis: { gridlines: { count: 0 }, minorGridlines: { count: 0 } } }],
  ['6 + baseline colour, axis text', { hAxis: { baselineColor: '#9AA5B1', textStyle: { color: '#5B6B7A', fontSize: 9 } } }],
  ['7 + category axis style', { vAxis: { textStyle: { color: '#1F2933', fontSize: 10 }, gridlines: { count: 0 } } }],
  ['8 + data labels', { series: { 0: { dataLabel: 'value', dataLabelPlacement: 'outsideEnd', dataLabelTextStyle: { fontSize: 9, color: '#1F2933' } } } }],
  ['9 + bar width', { bar: { groupWidth: '65%' } }],
  ['10 + label margin (chart area)', { chartArea: { left: 70, top: 60, width: 250, height: 150 } }]
];

function runChartTest() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEETS.TEST) || ss.insertSheet(SHEETS.TEST);
  sh.getCharts().forEach(c => sh.removeChart(c));
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  sh.clear();
  sh.getRange('A1').setValue(`Chart test ${APP_VERSION}: which numbers show bars?`).setFontSize(14).setFontWeight('bold');
  sh.getRange('A2').setValue('Chart 1 is plain. Each next chart adds ONE option to the one before. ' +
    'Please send a screenshot of this whole tab (zoom out to see all 10).').setFontColor('#52606D');
  sh.getRange('T1:U5').setValues([['Item', 'Value'], ['North', 30], ['South', 50], ['East', 20], ['West', 40]]);
  SpreadsheetApp.flush();
  const data = sh.getRange('T1:U5');
  const opts = {};
  const merge = (a, b) => { Object.keys(b).forEach(k => {
    a[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) ? merge(Object.assign({}, a[k]), b[k]) : b[k]; }); return a; };
  CHART_TEST_STEPS.forEach(([label, add], k) => {
    merge(opts, add);
    let b = sh.newChart().setChartType(Charts.ChartType.BAR).setNumHeaders(1).addRange(data)
      .setOption('title', label).setOption('colors', [CHART.teal]).setOption('legend', { position: 'none' })
      .setOption('width', 340).setOption('height', 240);
    Object.keys(opts).forEach(o => { b = b.setOption(o, opts[o]); });
    sh.insertChart(b.setPosition(4 + Math.floor(k / 3) * 13, 1 + (k % 3) * 4, 0, 0).build());
  });
  ss.setActiveSheet(sh);
  status_(ss, 'Chart test drawn: the first blank chart shows the option to drop');
  ss.toast('Chart test drawn. Zoom out and take a screenshot of this tab.', '🌍 Africa Tech', 8);
}

function presetCautious() { applyPreset_('Cautious'); }
function presetDefault() { applyPreset_('Default'); }
function presetAmbitious() { applyPreset_('Ambitious'); }

/** Set a group of assumptions at once (after confirming), then refresh the charts. */
function applyPreset_(key) {
  const ss = SpreadsheetApp.getActive(), ui = SpreadsheetApp.getUi();
  if (!ss.getSheetByName(SHEETS.ASSUME)) { ui.alert('Run "Build / rebuild dashboard" first.'); return; }
  const values = PRESETS[key] || {};
  const names = Object.keys(PRESETS.Cautious);
  const rows = names.map(n => {
    const a = ASSUMPTIONS.filter(x => x.name === n)[0];
    const v = values[n] !== undefined ? values[n] : a.value;
    return { a, v };
  });
  const show = r => r.a.unit === 'share' ? Math.round(r.v * 100) + '%' : r.a.unit === 'usd' ? '$' + r.v : r.v + '×';
  const ok = ui.alert(`Apply the ${key} preset?`,
    rows.map(r => `• ${r.a.label}: ${show(r)}`).join('\n') + '\n\nOther inputs stay as they are. Charts are redrawn afterwards.',
    ui.ButtonSet.OK_CANCEL);
  if (ok !== ui.Button.OK) return;
  rows.forEach(r => ss.getRangeByName(r.a.name).setValue(r.v));
  const n = drawAllCharts_(ss);
  status_(ss, `${key} preset applied; ${n} charts refreshed`);
  ss.setActiveSheet(ss.getSheetByName(SHEETS.DASH));
}

function goDashboard() { goTo_(SHEETS.DASH); }
function goAfrica() { goTo_(SHEETS.AFRICA); }
function goAssumptions() { goTo_(SHEETS.ASSUME); }
function goSettings() { goTo_(SHEETS.SETTINGS); }
function goMarkets() { goTo_(SHEETS.MARKETS); }
function goTo_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (sh) SpreadsheetApp.getActive().setActiveSheet(sh);
  else SpreadsheetApp.getUi().alert('Run "Build / rebuild dashboard" first.');
}

/** Write a short status line on Settings (and never fail because of it). */
function status_(ss, text) {
  try {
    const r = ss.getRangeByName('BUILD_STATUS');
    if (r) r.setValue(`${text} — ${Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm')}`);
  } catch (e) { /* status is informational only */ }
}

/**
 * Menu: check the workbook and list every problem with the fix, on a "Health Check" tab.
 * Checks: missing tabs, error values (#DIV/0!, #REF!, #N/A …), named inputs, chart count,
 * chart subtitles (format, length, credit) and the credit name length.
 */
function runHealthCheck() {
  const ss = SpreadsheetApp.getActive();
  SpreadsheetApp.flush();
  const rows = [];
  const add = (check, result, ok, fix) => rows.push([check, String(result), ok ? 'OK' : 'CHECK', ok ? '' : fix]);
  const tabs = [SHEETS.DASH, SHEETS.MARKETS, SHEETS.AFRICA, SHEETS.FIRMS, SHEETS.POP, SHEETS.ASSUME, SHEETS.SETTINGS, SHEETS.README];
  const missingTabs = tabs.filter(n => !ss.getSheetByName(n));
  add('All tabs present', missingTabs.length ? 'Missing: ' + missingTabs.join(', ') : `${tabs.length} tabs`, !missingTabs.length,
    'Run 🌍 Africa Tech ▸ Build / rebuild dashboard.');
  tabs.filter(n => ss.getSheetByName(n)).forEach(n => {
    const sh = ss.getSheetByName(n);
    const vals = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), Math.max(sh.getLastColumn(), 1)).getDisplayValues();
    const bad = [];
    vals.forEach((row, r) => row.forEach((v, c) => { if (/^#(DIV\/0!|REF!|N\/A|VALUE!|NAME\?|NUM!|ERROR!)/.test(v)) bad.push(colLetter_(c + 1) + (r + 1)); }));
    add(`No error values on ${n}`, bad.length ? `${bad.length} cell(s): ${bad.slice(0, 8).join(', ')}${bad.length > 8 ? '…' : ''}` : 'none', !bad.length,
      'Check the yellow input cells (a zero or text where a number belongs), then rebuild.');
  });
  const have = {};
  ss.getNamedRanges().forEach(nr => { have[nr.getName()] = true; });
  const needNames = ASSUMPTIONS.map(a => a.name).concat(['CREDIT_NAME', 'BUILD_STATUS', 'CHART_STYLE', 'TARGET', 'MK_SPEND']);
  const lost = needNames.filter(n => !have[n]);
  add('Named inputs', lost.length ? 'Missing: ' + lost.join(', ') : `${needNames.length} found`, !lost.length,
    'Run 🌍 Africa Tech ▸ Build / rebuild dashboard (your inputs are kept).');
  Object.keys(EXPECTED_CHARTS).forEach(n => {
    const sh = ss.getSheetByName(n);
    const got = sh ? sh.getCharts().length : 0;
    add(`Charts on ${n}`, `${got} of ${EXPECTED_CHARTS[n]}`, got === EXPECTED_CHARTS[n], 'Run 🌍 Africa Tech ▸ Refresh charts.');
  });
  const credit = creditName_(ss);
  const subs = [];
  Object.keys(EXPECTED_CHARTS).forEach(n => {
    const sh = ss.getSheetByName(n);
    if (sh) sh.getCharts().forEach(c => subs.push(String(c.getOptions().get('subtitle') || '')));
  });
  const badSubs = subs.filter(t => !/^Source: /.test(t) || t.length > SUBTITLE_MAX || (credit && !t.endsWith('Chart by ' + credit)));
  add('Chart subtitles (Source … | Chart by …, ≤ 70 characters)', badSubs.length ? `${badSubs.length} of ${subs.length} need updating` : `${subs.length} ok`,
    !badSubs.length, 'Run 🌍 Africa Tech ▸ Refresh charts.');
  add('Chart style', chartStyle_(ss), true, '');
  add('Credit name length', `${credit.length} of ${CREDIT_MAX} characters`, credit.length <= CREDIT_MAX, `Shorten the name on Settings to ${CREDIT_MAX} characters or fewer.`);

  const sh = ss.getSheetByName(SHEETS.HEALTH) || ss.insertSheet(SHEETS.HEALTH);
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  sh.clear();
  sh.setHiddenGridlines(true);
  const problems = rows.filter(r => r[2] !== 'OK').length;
  title_(sh, 'A1:D1', 'A2:D2', '🩺 Health Check',
    `${problems ? problems + ' item(s) to check' : 'Everything looks fine'} — run from 🌍 Africa Tech ▸ Run health check. Version ${APP_VERSION}.`);
  header_(sh.getRange('A4:D4').setValues([['Check', 'Result', 'Status', 'What to do']]));
  sh.getRange(5, 1, rows.length, 4).setValues(rows).setWrap(true).setVerticalAlignment('middle');
  sh.getRange(5, 3, rows.length, 1).setBackgrounds(rows.map(r => [r[2] === 'OK' ? COLORS.greenLight : COLORS.goldLight]))
    .setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange(4, 1, rows.length + 1, 4).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);
  [300, 330, 80, 420].forEach((w, k) => sh.setColumnWidth(k + 1, w));
  ss.setActiveSheet(sh);
  status_(ss, problems ? `Health check: ${problems} item(s) to check` : 'Health check: all OK');
  SpreadsheetApp.getUi().alert('Health check', problems
    ? `${problems} item(s) need attention. See the "Health Check" tab for what to do.`
    : `All ${rows.length} checks passed.`, SpreadsheetApp.getUi().ButtonSet.OK);
}

/** Column number → letters (1 → A, 27 → AA). */
function colLetter_(n) {
  let t = '';
  while (n > 0) { const m = (n - 1) % 26; t = String.fromCharCode(65 + m) + t; n = Math.floor((n - 1) / 26); }
  return t;
}

/** Keep the user's edited inputs when rebuilding. */
function readSaved_(ss) {
  const out = { inputs: {}, firms: {}, credit: null, style: null, target: null, places: {} };
  const names = {};
  ss.getNamedRanges().forEach(nr => { names[nr.getName()] = nr; });
  if (names.CREDIT_NAME) {
    try { out.credit = String(names.CREDIT_NAME.getRange().getValue()); } catch (e) { /* use default */ }
  }
  if (names.TARGET) {
    try { out.target = String(names.TARGET.getRange().getValue()); } catch (e) { /* use default */ }
  }
  const mk = ss.getSheetByName(SHEETS.MARKETS);
  if (mk && mk.getLastRow() >= MK.FIRST) {
    try {
      mk.getRange(MK.FIRST, 1, MK.LAST - MK.FIRST + 1, 10).getFormulas().forEach((f, i) => {
        const r = mk.getRange(MK.FIRST + i, 1, 1, 10).getValues()[0];
        if (!r[0] || f[3]) return;            // formula rows (Africa, the West) stay linked
        if ([3, 4, 6, 8, 9].every(c => typeof r[c] === 'number')) out.places[r[0]] = { p24: r[3], p50: r[4], net: r[6], inc: r[8], age: r[9] };
      });
    } catch (e) { /* layout changed — use defaults */ }
  }
  if (names.CHART_STYLE) {
    try { out.style = String(names.CHART_STYLE.getRange().getValue()); } catch (e) { /* use default */ }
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
    `Max ${CREDIT_MAX} characters. Leave empty for no credit. Every chart updates as soon as you press Enter.`]]);
  const cell = sh.getRange('B5');
  cell.setNumberFormat('@').setBackground(COLORS.input).setFontWeight('bold');
  cell.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireFormulaSatisfied(`=LEN(B5)<=${CREDIT_MAX}`).setAllowInvalid(false)
    .setHelpText(`Up to ${CREDIT_MAX} characters so chart subtitles stay on one line.`).build());
  setName_(ss, 'CREDIT_NAME', cell);
  sh.getRange('A6:C7').setValues([
    ['Last action', 'Building…', 'What the last menu action did, and when. "Done" means it finished.'],
    ['Code version', APP_VERSION, 'The version of the pasted code that built this workbook.']]);
  setName_(ss, 'BUILD_STATUS', sh.getRange('B6'));
  sh.getRange('B6:B7').setFontColor(COLORS.green).setFontWeight('bold');
  const style = CHART_STYLES.indexOf(saved.style) >= 0 ? saved.style : CHART_STYLES[0];
  sh.getRange('A8:C8').setValues([['Chart style', style,
    'Simple = plain Google charts (always draw). Styled = number labels and fitted axes, ' +
    'but on some accounts the charts show only a title. Change it via 🌍 Africa Tech ▸ Chart style.']]);
  const st = sh.getRange('B8');
  st.setBackground(COLORS.input).setFontWeight('bold')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(CHART_STYLES, true).setAllowInvalid(false).build());
  setName_(ss, 'CHART_STYLE', st);
  sh.getRange('A5:C8').setVerticalAlignment('middle').setWrap(true);
  sh.getRange('A4:C8').setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);
  sh.setColumnWidth(1, 200); sh.setColumnWidth(2, 240); sh.setColumnWidth(3, 560);
  sh.setRowHeight(5, 48);
}

/** Current credit name from the Settings tab (falls back to the default). */
function creditName_(ss) {
  const nr = ss.getNamedRanges().filter(n => n.getName() === 'CREDIT_NAME')[0];
  if (!nr) return DEFAULT_CREDIT;
  try { return String(nr.getRange().getValue() || '').trim(); } catch (e) { return DEFAULT_CREDIT; }
}

/** Current chart style from the Settings tab: 'Simple' or 'Styled'. */
function chartStyle_(ss) {
  const nr = ss.getNamedRanges().filter(n => n.getName() === 'CHART_STYLE')[0];
  if (!nr) return CHART_STYLES[0];
  try { const v = String(nr.getRange().getValue()); return CHART_STYLES.indexOf(v) >= 0 ? v : CHART_STYLES[0]; }
  catch (e) { return CHART_STYLES[0]; }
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
  title_(sh, 'A1:A1', 'A2:A2', '📖 Guide — how to use, fix problems, method', 'How to use the workbook, what to do when something goes wrong, and how the numbers are built.');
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
    ['• Menu 🌍 Africa Tech ▸ Build / rebuild re-draws everything and keeps your Assumptions, firm numbers, market choice and credit name.'],
    ['• Chart credit: type your name on the "Settings" tab (charts update at once), or use 🌍 Africa Tech ▸ Change chart credit name….'],
    ['• Assumption presets: Cautious / Default / Ambitious set internet reach, income 2050, valuation and market share in one click.'],
    ['• The "Last action" line on Settings says "Done" when a menu action has finished.'],
    [''],
    ['MARKETS TAB (COUNTRY OR CONTINENT)'],
    ['• Open "Markets" and pick a target in the yellow cell B4: one of 6 continents, the West, or 40 countries (Nigeria, India, Brazil …).'],
    ['• The card shows people, internet users, income, median age and what the 33 business models could earn there, compared with Africa.'],
    ['• The table below compares all continents (median age, growth to 2050, internet share, income, potential). Yellow cells can be edited.'],
    ['• The charts on Markets update by themselves when you pick a new target. No menu click is needed.'],
    [''],
    ['UPDATING THE CODE (DO THESE STEPS IN ORDER)'],
    ['1. Copy the whole new code file.'],
    ['2. Extensions ▸ Apps Script ▸ click in the code ▸ select all (Ctrl+A) ▸ delete ▸ paste.'],
    ['3. Click the save icon (or Ctrl+S). Wait until the "unsaved changes" mark next to the file name disappears.'],
    ['4. Close the Apps Script tab and reload the sheet (the 🌍 Africa Tech menu reloads with the new items).'],
    ['5. Run 🌍 Africa Tech ▸ Build / rebuild dashboard and wait for "Done".'],
    ['6. Check Settings ▸ Code version. It must show the new number (now ' + APP_VERSION + '). An older number means step 3 did not save.'],
    [''],
    ['TROUBLESHOOTING'],
    ['• Charts show only a title and an empty box: use 🌍 Africa Tech ▸ Chart style ▸ Simple charts. Simple is the default from version 1.8.'],
    ['• Charts are blank or cells show errors WHILE "Running script" is on screen: this is normal. Wait for "Done", then look again.'],
    ['• "Function DIVIDE parameter 2 cannot be zero" during a build: normal while the Assumptions tab is rewritten. If it stays after "Done", run the health check.'],
    ['• "The named range … does not exist": run Build / rebuild dashboard once. It re-creates every name and keeps your inputs.'],
    ['• The 🌍 Africa Tech menu is missing: reload the sheet. Still missing: open Apps Script, pick onOpen in the function list and press Run.'],
    ['• Google asks for permission the first time: choose your account ▸ Advanced ▸ Go to project ▸ Allow. The script only edits this spreadsheet.'],
    ['• A menu item does nothing new: the old code is still running. Do the six "Updating the code" steps again and check the version.'],
    ['• Numbers changed but bars look cut off (Styled charts only): run Refresh charts so the axes fit the new numbers.'],
    ['• Anything else: run 🌍 Africa Tech ▸ Run health check. The "Health Check" tab lists each problem and what to do.'],
    ['• Numbers or text look odd: set File ▸ Settings ▸ Locale to "United States" or "United Kingdom".'],
    ['• "Exceeded maximum execution time": run Build again. Each build takes under a minute on a normal connection.'],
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

/* --------------------------- Markets -------------------------------------- */

/**
 * Markets tab: pick any continent or country (drop-down in B4) and see what the 33 business
 * models could earn there, next to the West; plus every continent compared (people,
 * internet, income, median age, potential). Same formula as the Africa tab:
 *   potential = Western spend per internet user × people online × (local ÷ Western income) × Base multiplier
 */
function buildMarkets_(ss, saved) {
  const sh = resetSheet_(ss, SHEETS.MARKETS);
  const tot = FIRST_ROW + FIRMS.length;
  const AP = `'${SHEETS.AFRICA}'!`, GF = `'${SHEETS.FIRMS}'!`;
  const T = `$A$${MK.FIRST}:$K$${MK.LAST}`;
  const look = c => `=IFERROR(VLOOKUP($B$4,${T},${c},FALSE),"")`;
  title_(sh, 'A1:K1', 'A2:K2', '🗺️ Markets — pick a country or continent',
    'Choose a target market in the yellow cell. Every number and chart on this tab updates for that market. Same method as the Africa tab, base case.');

  sh.getRange('A4:C4').setValues([['Target market (choose)', '', '← click the cell, then the small arrow, to pick a continent or one of 40 countries']]);
  const pick = sh.getRange('B4');
  const names = PLACES_CONTINENTS.concat(PLACES_COUNTRIES).map(p => p[0]);
  const target = names.indexOf(saved.target) >= 0 ? saved.target : 'Africa';
  pick.setValue(target).setBackground(COLORS.input).setFontWeight('bold').setFontSize(12)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(sh.getRange(`A${MK.FIRST}:A${MK.LAST}`), true)
      .setAllowInvalid(false).setHelpText('Pick a continent or a country from the list.').build());
  setName_(ss, 'TARGET', pick);
  sh.getRange('A4').setFontWeight('bold');
  sh.getRange('C4').setFontColor('#52606D').setFontStyle('italic');

  const c = MK.CARD;
  const card = [
    ['Type', look(2), 'Continent, region or country'],
    ['Continent', look(3), ''],
    ['People 2024 (millions)', look(4), 'UN World Population Prospects 2024'],
    ['People 2050 (millions)', look(5), 'UN medium variant'],
    ['Share of people online, 2024', look(7), 'ITU / DataReportal'],
    ['People online 2024 (millions)', look(8), 'People × share online'],
    ['Income per person (USD/yr)', look(9), 'GDP per person, IMF 2024 (rounded)'],
    ['Median age (years)', look(10), 'Half the people are younger than this'],
    ['Affordability factor (local ÷ West income)', `=IFERROR(B${c + 6}/WEST_GDP,"")`, 'How much less people can spend in dollars'],
    ['Western spend per internet user, all models (USD/yr)', `=${GF}H${tot}/(WEST_POP*WEST_NET)*1000`, `All ${FIRMS.length} models together (Global Firms tab)`],
    ['Revenue potential 2024, base (USD bn/yr)', `=IFERROR(MK_SPEND*B${c + 5}*B${c + 8}*MULT_BASE/1000,"")`, 'Spend per user × people online × affordability'],
    ['Compared with Africa', `=IFERROR(B${c + 10}/${AP}H${tot},"")`, '1.0× = the same as Africa'],
    ['People online 2050 (millions, estimate)', `=IFERROR(B${c + 3}*(B${c + 4}+(0.95-B${c + 4})*${MK_CATCHUP}),"")`,
      `Online share closes ${MK_CATCHUP * 100}% of the gap to 95%`],
    ['Revenue potential 2050 at today\'s income (USD bn/yr)', `=IFERROR(MK_SPEND*B${c + 12}*B${c + 8}*MULT_BASE/1000,"")`, 'More people online, income kept at 2024 level'],
    ['One startup at your target share: revenue 2024 (USD bn/yr)', `=IFERROR(B${c + 10}*MKT_SHARE,"")`, 'Market share from the Assumptions tab'],
    ['One startup: company value (USD bn)', `=IFERROR(B${c + 14}*VAL_MULT,"")`, 'Revenue × valuation multiple (Assumptions)']
  ];
  sh.getRange(c, 1, card.length, 3).setValues(card);
  setName_(ss, 'MK_SPEND', sh.getRange(c + 9, 2));
  const fm = ['@', '@', '#,##0', '#,##0', '0%', '#,##0', '"$"#,##0', '0', '0.000"×"', '"$"#,##0', '"$"#,##0.0" bn"', '0.00"×"',
    '#,##0', '"$"#,##0.0" bn"', '"$"#,##0.00" bn"', '"$"#,##0.0" bn"'];
  fm.forEach((f, i) => { if (f !== '@') sh.getRange(c + i, 2).setNumberFormat(f); });
  sh.getRange(c, 1, card.length, 3).setVerticalAlignment('middle').setWrap(true)
    .setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(c, 2, card.length, 1).setFontWeight('bold').setHorizontalAlignment('right');
  sh.getRange(c + 10, 1, 1, 3).setBackground(COLORS.goldLight);
  sh.getRange(c, 3, card.length, 1).setFontColor('#52606D').setFontSize(9);

  // Places table: continents (and the West) first, then 40 countries
  sh.getRange(MK.TABLE_HEAD - 1, 1).setValue('Continents compared (rows 1–6), the West, then 40 countries. Yellow cells can be edited.')
    .setFontWeight('bold').setFontColor(COLORS.green);
  header_(sh.getRange(MK.TABLE_HEAD, 1, 1, 11).setValues([['Place', 'Type', 'Continent', 'People 2024 (m)', 'People 2050 (m)',
    'Growth 2024→2050', 'Share online 2024', 'Online 2024 (m)', 'Income per person (USD)', 'Median age', 'Revenue potential 2024 (USD bn, base)']]));
  const rows = PLACES_CONTINENTS.map(p => p.slice())
    .concat(PLACES_COUNTRIES.map(p => [p[0], 'Country', p[1], p[2], p[3], p[4], p[5], p[6]]));
  const out = rows.map((p, i) => {
    const r = MK.FIRST + i, sv = saved.places[p[0]];
    const v = sv && typeof p[3] === 'number' ? [sv.p24, sv.p50, sv.net, sv.inc, sv.age] : [p[3], p[4], p[5], p[6], p[7]];
    return [p[0], p[1], p[2], v[0], v[1], `=E${r}/D${r}-1`, v[2], `=D${r}*G${r}`, v[3], v[4],
      `=MK_SPEND*H${r}*(I${r}/WEST_GDP)*MULT_BASE/1000`];
  });
  sh.getRange(MK.FIRST, 1, out.length, 11).setValues(out);
  zebra_(sh.getRange(MK.FIRST, 1, out.length, 11));
  sh.getRange(MK.FIRST, 1, PLACES_CONTINENTS.length, 11).setBackground(COLORS.greenLight).setFontWeight('bold');
  const n = out.length;
  sh.getRange(MK.FIRST, 4, n, 2).setNumberFormat('#,##0');
  sh.getRange(MK.FIRST, 6, n, 1).setNumberFormat('+0%;-0%');
  sh.getRange(MK.FIRST, 7, n, 1).setNumberFormat('0%');
  sh.getRange(MK.FIRST, 8, n, 1).setNumberFormat('#,##0');
  sh.getRange(MK.FIRST, 9, n, 1).setNumberFormat('"$"#,##0');
  sh.getRange(MK.FIRST, 10, n, 1).setNumberFormat('0');
  sh.getRange(MK.FIRST, 11, n, 1).setNumberFormat('"$"#,##0.0');
  // editable inputs: countries and the 5 continents without a formula
  [[MK.FIRST + 1, PLACES_CONTINENTS.length - 2], [MK.FIRST + PLACES_CONTINENTS.length, PLACES_COUNTRIES.length]].forEach(([r0, k]) => {
    [4, 5, 7, 9, 10].forEach(col => sh.getRange(r0, col, k, 1).setBackground(COLORS.input));
  });
  sh.getRange(MK.TABLE_HEAD, 1, n + 1, 11).setBorder(true, true, true, true, true, true, '#D0D5DB', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(MK.LAST + 1, 1, 1, 11).merge()
    .setValue('Sources: UN World Population Prospects 2024, ITU / DataReportal, IMF World Economic Outlook 2024 (rounded estimates). ' +
      'Africa and the West link to the Assumptions tab. Continents use UN regions (Turkey, Saudi Arabia and UAE count as Asia).')
    .setFontStyle('italic').setFontColor('#52606D').setWrap(true);
  sh.setRowHeight(MK.LAST + 1, 34);

  // Chart data (right-hand side)
  const H = 20;   // column T
  sh.getRange(3, H).setValue('Chart data (auto-calculated — do not edit)').setFontWeight('bold').setFontColor('#52606D');
  sh.getRange(4, H, 1, 3).setValues([['', '=B4', 'The West']]).setFontWeight('bold').setBackground(COLORS.greyLight);
  sh.getRange(5, H, 4, 3).setValues([
    ['People 2024', `=N(B${c + 2})`, '=WEST_POP'], ['Online 2024', `=N(B${c + 5})`, '=WEST_POP*WEST_NET'],
    ['People 2050', `=N(B${c + 3})`, '=WEST_POP_2050'], ['Online 2050', `=N(B${c + 12})`, '=WEST_POP_2050*WEST_NET']]);
  chartHead_(sh, 11, H, ['Business model', 'USD bn/yr']);
  sh.getRange(12, H).setFormula(`=ARRAYFORMULA(SORTN({${AP}A${FIRST_ROW}:A${tot - 1},${AP}D${FIRST_ROW}:D${tot - 1}*N($B$${c + 5})*N($B$${c + 8})*MULT_BASE/1000},10,0,2,FALSE))`);
  const cont = `A${MK.FIRST}:A${MK.CONT_LAST}`;
  chartHead_(sh, 24, H, ['Continent', '2024', '2050']);
  sh.getRange(25, H).setFormula(`=SORT({${cont},D${MK.FIRST}:D${MK.CONT_LAST},E${MK.FIRST}:E${MK.CONT_LAST}},3,FALSE)`);
  chartHead_(sh, 33, H, ['Continent', 'Median age']);
  sh.getRange(34, H).setFormula(`=SORT({${cont},J${MK.FIRST}:J${MK.CONT_LAST}},2,FALSE)`);
  chartHead_(sh, 42, H, ['Continent', 'USD bn/yr']);
  sh.getRange(43, H).setFormula(`=SORT({${cont},K${MK.FIRST}:K${MK.CONT_LAST}},2,FALSE)`);
  sh.getRange(5, H + 1, 50, 2).setNumberFormat('#,##0.0');

  sh.setColumnWidth(1, 300); sh.setColumnWidth(2, 150); sh.setColumnWidth(3, 330);
  for (let k = 4; k <= 11; k++) sh.setColumnWidth(k, 105);
  sh.setColumnWidth(20, 200);
  sh.setFrozenRows(2);
}

function chartsMarkets_(sh, credit) {
  const src = ['UN WPP 2024', 'ITU', 'IMF'];
  const chartRow = MK.LAST + 4;
  chart_(sh, credit, {
    type: Charts.ChartType.COLUMN, ranges: [sh.getRange(4, 20, 5, 3)], row: 4, col: 4, width: 560, height: 360,
    title: 'Your target market vs the West: people & online, 2024 & 2050 (millions)', sources: [SRC_WPP, SRC_ITU],
    note: 'Note: the target is the market picked in B4. 2050 online share is an estimate. ' + NOTE_WEST,
    colors: [CHART.accent, CHART.blue]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(11, 20, 11, 2)], row: 4, col: 10, width: 560, height: 360,
    title: 'Top 10 models in your target market: revenue potential, 2024 (USD bn)', sources: ['Company reports', 'UN', 'IMF'],
    note: 'Note: base case, market picked in B4. ' + NOTE_MODEL, colors: [CHART.teal]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(24, 20, 7, 3)], row: chartRow, col: 1, width: 620, height: 360,
    title: 'People by continent, 2024 vs 2050 (millions)', sources: [SRC_WPP],
    note: 'Note: UN medium-variant projection for 2050. Sorted by 2050.', colors: [CHART.light, CHART.accent]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(33, 20, 7, 2)], row: chartRow, col: 5, width: 560, height: 360,
    title: 'Median age by continent, 2024 (years)', sources: [SRC_WPP],
    note: 'Note: half of the people are younger than the median age. A low median age = a young, growing customer base.',
    colors: [CHART.teal]
  });
  chart_(sh, credit, {
    type: Charts.ChartType.BAR, ranges: [sh.getRange(42, 20, 7, 2)], row: chartRow + 20, col: 1, width: 620, height: 360,
    title: 'Tech revenue potential by continent, 2024 (USD bn, base case)', sources: src,
    note: 'Note: what the 33 Western business models could earn on each continent, adjusted for internet use and income. ' + NOTE_MODEL,
    colors: [CHART.accent]
  });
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

/** Charts planned by chart_() and waiting to be inserted (see drawAllCharts_). */
let PLANNED_CHARTS = [];
let CHART_MODE = 'Simple';   // set from Settings by drawAllCharts_ / runChartTest

/**
 * Remove and redraw every chart, in three phases so Google recalculates only once:
 *  1. plan: read every chart's values (reads only — no writes in between)
 *  2. insert: remove old charts and insert the new ones
 *  3. notes: write the method/credit line under each chart
 * A read straight after a write forces a full recalculation, which made charts slow and blank.
 */
function drawAllCharts_(ss) {
  SpreadsheetApp.flush();
  const credit = creditName_(ss);
  CHART_MODE = chartStyle_(ss);
  PLANNED_CHARTS = [];
  chartsPopulation_(ss.getSheetByName(SHEETS.POP), credit);
  chartsFirms_(ss.getSheetByName(SHEETS.FIRMS), credit);
  chartsAfrica_(ss.getSheetByName(SHEETS.AFRICA), credit);
  chartsDashboard_(ss.getSheetByName(SHEETS.DASH), credit);
  chartsMarkets_(ss.getSheetByName(SHEETS.MARKETS), credit);

  [SHEETS.POP, SHEETS.FIRMS, SHEETS.AFRICA, SHEETS.DASH, SHEETS.MARKETS].forEach(n => {
    const sh = ss.getSheetByName(n);
    sh.getCharts().forEach(c => sh.removeChart(c));
  });
  PLANNED_CHARTS.forEach(p => p.sh.insertChart(p.chart));
  PLANNED_CHARTS.forEach(p => {
    if (!p.note) return;
    p.sh.getRange(p.noteRow, p.noteCol).setFormula(p.note)
      .setFontSize(8).setFontStyle('italic').setFontColor(CHART.slate);
  });
  const count = PLANNED_CHARTS.length;
  PLANNED_CHARTS = [];
  return count;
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
 * Plans one chart that follows the chart standards (it reads values but writes nothing):
 *  1. title: metric, unit, exact period; subtitle "Source: … | Chart by <credit>", ≤ 70 chars
 *  2. value axis viewWindow.max = 20–25% above the largest value (or stacked total): no clipped labels
 *  3. outside-end data labels in dark text; at most TOP_N categories; height grows with rows
 *  4. fixed left margin sized to the longest category label (no "…" truncation)
 *  5. legend hidden for one series, at the top otherwise; zero baseline; no gridlines
 * Options follow the chart helper proven in a live Google Sheet (sheets-scorecard-app).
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
  const skip = spec.ranges.length === 1 ? 1 : 0;
  dataRanges.forEach(r => {
    r.getValues().slice(1).forEach((row, i) => row.slice(skip).forEach(x => {
      if (typeof x === 'number' && isFinite(x)) perRow[i].push(x);
    }));
  });
  const peak = Math.max(0, ...perRow.map(a => a.length ? (spec.stacked ? a.reduce((t, x) => t + x, 0) : Math.max(...a)) : 0));
  const labels = domain.getValues().slice(1).map(r => String(r[0] === undefined || r[0] === null ? '' : r[0]));
  const longest = Math.max(8, ...labels.map(l => l.length));

  const W = spec.width, H = spec.height;
  const dark = CHART.text;
  const legend = series > 1;
  const top = legend ? 78 : 60;
  const opts = {
    title: spec.title, titleTextStyle: { fontSize: 12, bold: true, color: dark },
    subtitle: subtitle_(spec.sources, credit), subtitleTextStyle: { fontSize: 10, color: CHART.slate },
    fontName: 'Arial', backgroundColor: '#ffffff', colors: spec.colors, width: W, height: H,
    legend: legend ? { position: 'top', alignment: 'center', textStyle: { color: dark, fontSize: 10 } } : { position: 'none' }
  };
  if (CHART_MODE === 'Simple') {
    // Plain chart: nothing beyond what Sheets' own chart editor sets by default.
    delete opts.width; delete opts.height; delete opts.fontName;
    if (spec.stacked) opts.isStacked = true;
    return finishChart_(sh, spec, opts, peak, W, H);
  }
  const value = { viewWindow: { min: 0 }, format: 'short', gridlines: { count: 0 }, minorGridlines: { count: 0 },
    baselineColor: '#9AA5B1', textStyle: { color: CHART.slate, fontSize: 9 } };
  if (peak > 0) value.viewWindow.max = niceMax_(peak * (isBar ? 1.25 : 1.2));
  const cat = { textStyle: { color: dark, fontSize: 10 }, gridlines: { count: 0 } };
  opts[isBar ? 'hAxis' : 'vAxis'] = value;
  opts[isBar ? 'vAxis' : 'hAxis'] = cat;
  const seriesOpt = {};
  for (let i = 0; i < series; i++) {
    seriesOpt[i] = { dataLabel: 'value', dataLabelPlacement: spec.stacked ? 'center' : (isLine ? 'above' : 'outsideEnd'),
      dataLabelTextStyle: { fontSize: 9, color: dark } };
  }
  opts.series = seriesOpt;
  if (spec.stacked) opts.isStacked = true;
  if (isLine) { opts.pointSize = 5; opts.lineWidth = 3; opts.chartArea = { left: 60, top, width: W - 90, height: H - top - 60 }; }
  else if (isBar) {
    opts.bar = { groupWidth: series > 1 ? '80%' : '65%' };
    const left = Math.min(Math.max(Math.round(longest * 6.5) + 16, 90), Math.round(W * 0.45));
    opts.chartArea = { left, top, width: W - left - 30, height: H - top - 30 };
  } else {
    opts.bar = { groupWidth: series > 1 ? '80%' : '65%' };
    opts.chartArea = { left: 50, top, width: W - 70, height: H - top - 70 };
  }

  return finishChart_(sh, spec, opts, peak, W, H);
}

/** Build the chart object from its options and queue it (with its note) for drawAllCharts_. */
function finishChart_(sh, spec, opts, peak, W, H) {
  let b = sh.newChart().setChartType(spec.type).setNumHeaders(1);
  spec.ranges.forEach(r => { b = b.addRange(r); });
  Object.keys(opts).forEach(k => { if (opts[k] !== undefined) b = b.setOption(k, opts[k]); });
  if (opts.width === undefined) b = b.setOption('width', W).setOption('height', H);
  const plan = { sh, chart: b.setPosition(spec.row, spec.col, 0, 0).build(), peak };

  // Method & full sources under the chart; the credit updates live from Settings
  if (spec.note) {
    plan.note = `="${spec.note.replace(/"/g, '""')}"&IF(CREDIT_NAME="",""," | Chart by "&CREDIT_NAME)`;
    plan.noteRow = spec.row + Math.ceil(H / 21);
    plan.noteCol = spec.col;
  }
  PLANNED_CHARTS.push(plan);
  return plan;
}

/** Rewrite "| Chart by …" in every chart subtitle without redrawing (used when the credit changes). */
function updateChartCredits_(ss) {
  const credit = creditName_(ss);
  let n = 0;
  [SHEETS.POP, SHEETS.FIRMS, SHEETS.AFRICA, SHEETS.DASH, SHEETS.MARKETS].forEach(name => {
    const sh = ss.getSheetByName(name);
    if (!sh) return;
    sh.getCharts().forEach(c => {
      const old = String(c.getOptions().get('subtitle') || '');
      if (!/^Source: /.test(old)) return;
      const sources = old.replace(/^Source: /, '').split(' | Chart by ')[0].split(', ');
      sh.updateChart(c.modify().setOption('subtitle', subtitle_(sources, credit)).build());
      n++;
    });
  });
  return n;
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
