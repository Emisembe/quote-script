/**
 * AfroKauf Market Data – a Google Sheet that builds itself, downloads free public data about the African
 * community and African food trade in Germany, and turns it into charts, plain-English explanations and a
 * monthly one-page report for the shops in the AfroKauf network. Network figures (from the AfroKauf Hub)
 * show only when at least 5 shops share data, so no single shop can be recognised.
 *
 * Install (about 2 minutes):
 *   1. Create an empty Google Sheet, name it "AfroKauf Market Data".
 *   2. Extensions › Apps Script › delete the sample code › paste this whole file as Code.gs › Save.
 *   3. Reload the Sheet. The menu "AfroKauf Data" appears.
 *   4. AfroKauf Data › Quick start. Allow access the first time. Sample data is loaded so you can see everything.
 *   5. AfroKauf Data › Get the real data (free). About one minute.
 * Update: paste the new code over the old one, Save, reload, then AfroKauf Data › Update workbook (keeps your data).
 */

const APP = {
  name: 'AfroKauf Market Data',
  menu: 'AfroKauf Data',
  version: '1.9.3',
  versionProp: 'AKMD_VERSION',
  buildProp: 'AKMD_BUILD',
  backupProp: 'AKMD_BACKUP',
  // Trigger handler names: never rename them, so triggers keep working after a code update.
  buildHandler: 'continueBuild',
  autoHandler: 'autoRefresh',
  sheets: {
    guide: 'Guide', health: 'Health_Check', dashboard: 'Dashboard', report: 'Monthly_Report',
    market: 'Market_Size', reach: 'Household_Reach', city: 'City_Potential', costs: 'Business_Costs', germany: 'Germany_Market',
    communities: 'Communities', imports: 'Imports', prices: 'Import_Prices', food: 'Food_Prices', home: 'Home_Countries',
    sales: 'Sales_Trends', openings: 'Openings_Closures', world: 'World_Food_Prices', calendar: 'Festival_Calendar', rawTrend: 'Raw_Trends',
    survey: 'Money_Survey', poster: 'Survey_Poster', rawSurvey: 'Survey_Responses',
    network: 'Network', settings: 'Settings', products: 'Products', countries: 'Countries',
    sources: 'Data_Sources', faq: 'FAQ_Glossary',
    rawPop: 'Raw_Population', rawCensus: 'Raw_Census', rawImports: 'Raw_Imports', rawFood: 'Raw_Food', rawHome: 'Raw_Home', rawEcon: 'Raw_Economy',
    netShops: 'Net_Shops', netCats: 'Net_Categories', netZones: 'Net_Zones',
  },
  color: {
    banner: '#FBF6EE', bannerText: '#0E4D3A', header: '#0E4D3A', headerText: '#FFFFFF', input: '#FFF1CC',
    title: '#0E4D3A', warn: '#FCE8E6', blue: '#4C78A8', green: '#17644D', orange: '#E9A23B', grey: '#9AA5B1',
  },
};
// The order of the tabs, and their colour: blue = explanation, green = results, orange = your inputs, grey = data.
const TAB_ORDER = [
  ['guide', 'blue'], ['dashboard', 'green'], ['report', 'green'], ['market', 'green'], ['reach', 'green'], ['city', 'green'], ['germany', 'green'], ['communities', 'green'], ['imports', 'green'],
  ['prices', 'green'], ['food', 'green'], ['sales', 'green'], ['openings', 'green'], ['world', 'green'], ['calendar', 'green'], ['costs', 'green'], ['home', 'green'], ['survey', 'green'], ['poster', 'green'], ['network', 'green'], ['health', 'green'],
  ['settings', 'orange'], ['products', 'orange'], ['countries', 'orange'], ['sources', 'blue'], ['faq', 'blue'],
  ['rawPop', 'grey'], ['rawCensus', 'grey'], ['rawImports', 'grey'], ['rawFood', 'grey'], ['rawHome', 'grey'], ['rawEcon', 'grey'], ['rawTrend', 'grey'],
  ['netShops', 'grey'], ['netCats', 'grey'], ['netZones', 'grey'],
];
// The network figures never show for fewer shops than this, whatever Settings says.
const MIN_SHOPS_FLOOR = 5;

// Settings rows: [named range, label, default, note, editable, kept on Update (status lines the menu fills)]
const PARAMS = [
  ['P_YEAR', 'Analysis year', new Date().getFullYear() - 1,
    'The last full calendar year. Trade, currency and remittance figures use this year. Population uses the newest count.', true],
  ['P_CREDIT', 'Chart credit', 'AfroKauf Verbund', 'Shown after "Chart by" under every chart title. Keep it short.', true],
  ['P_LANG', 'Report language', 'English', 'Language of the Monthly_Report tab and its PDF: English, Deutsch or Français.', true],
  ['P_CONTACT', 'How members ask a question', 'WhatsApp or email AfroKauf',
    'Printed at the end of the monthly report, under "Ask AfroKauf". For example a WhatsApp number or an email address.', true],
  ['P_HUB', 'AfroKauf Hub sheet (link)', '',
    'Paste the address of your AfroKauf Hub Google Sheet. Then menu: Load network figures from the Hub.', true],
  ['P_MIN_SHOPS', 'Minimum shops before network figures show', MIN_SHOPS_FLOOR,
    'Network averages show only when at least this many shops share data (never fewer than 5), so no shop can be recognised.', true],
  ['P_SOURCE', 'Data source now', 'none', 'SAMPLE = made-up numbers to learn the tool. REAL = downloaded public data.', false, true],
  ['P_POP_STATUS', 'Communities data', '—', 'Eurostat: citizens of each African country living in Germany.', false, true],
  ['P_CENSUS_STATUS', 'Census data (cities and districts)', '—', 'Eurostat: Census 2022, African citizens per district.', false, true],
  ['P_IMP_STATUS', 'Import data', '—', 'Eurostat Comext: imports from Africa of the products on the Products tab.', false, true],
  ['P_FOOD_STATUS', 'Food price data', '—', 'Eurostat: change in consumer prices in Germany by food group.', false, true],
  ['P_HOME_STATUS', 'Home country data', '—', 'World Bank and IMF: currencies, inflation, money sent home.', false, true],
  ['P_ECON_STATUS', 'Economy and business data', '—', 'Eurostat: household spending, shop costs, students, new arrivals, new German citizens.', false, true],
  ['P_TREND_STATUS', 'Trends and world food prices data', '—', 'Eurostat: sales of food shops and restaurants, new businesses and bankruptcies. FAO: world food prices.', false, true],
  ['P_NET_STATUS', 'Network data', '—', 'AfroKauf Hub: figures that member shops share.', false, true],
  ['P_BUILD', 'Workbook update status', '—', 'Long jobs (Quick start, Update, Get the real data, Compute, charts, Hub, auto-refresh) run in steps and go on by themselves near Google\'s 6-minute limit. "Done" means finished.', false],
  ['P_LAST', 'Last computed', '—', 'When the tables, charts and report were last made.', false, true],
  ['P_AUTO', 'Monthly auto-refresh', 'OFF', 'Switch with the menu: Monthly auto-refresh ON / OFF.', false, true],
  ['P_REPORT_LINK', 'Last report PDF', '—', 'Link to the last PDF made with the menu "Make the monthly report PDF".', false, true],
  ['P_SURVEY_LINK', 'Money survey link (for shoppers)', '—', 'Made by the menu "Money survey: make the form and QR poster". The QR poster on Survey_Poster opens it.', false, true],
  ['P_SURVEY_EDIT', 'Money survey – edit link (only for you)', '—', 'Opens the Google Form to change or close it. Do not share it.', false, true],
  ['P_SURVEY_STATUS', 'Money survey answers', 'No survey yet', `Results show on Money_Survey from 30 answers, so no one can be recognised.`, false],
];

// The 54 African countries: [ISO2 (Eurostat code), ISO3 (World Bank, IMF), name, UN region, currency code, currency]
const COUNTRIES = [
  ['DZ', 'DZA', 'Algeria', 'Northern Africa', 'DZD', 'Algerian dinar'],
  ['AO', 'AGO', 'Angola', 'Middle Africa', 'AOA', 'Kwanza'],
  ['BJ', 'BEN', 'Benin', 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['BW', 'BWA', 'Botswana', 'Southern Africa', 'BWP', 'Pula'],
  ['BF', 'BFA', 'Burkina Faso', 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['BI', 'BDI', 'Burundi', 'Eastern Africa', 'BIF', 'Burundi franc'],
  ['CV', 'CPV', 'Cabo Verde', 'Western Africa', 'CVE', 'Escudo'],
  ['CM', 'CMR', 'Cameroon', 'Middle Africa', 'XAF', 'CFA franc (Central)'],
  ['CF', 'CAF', 'Central African Republic', 'Middle Africa', 'XAF', 'CFA franc (Central)'],
  ['TD', 'TCD', 'Chad', 'Middle Africa', 'XAF', 'CFA franc (Central)'],
  ['KM', 'COM', 'Comoros', 'Eastern Africa', 'KMF', 'Comorian franc'],
  ['CG', 'COG', 'Congo', 'Middle Africa', 'XAF', 'CFA franc (Central)'],
  ['CD', 'COD', 'DR Congo', 'Middle Africa', 'CDF', 'Congolese franc'],
  ['CI', 'CIV', "Côte d'Ivoire", 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['DJ', 'DJI', 'Djibouti', 'Eastern Africa', 'DJF', 'Djibouti franc'],
  ['EG', 'EGY', 'Egypt', 'Northern Africa', 'EGP', 'Egyptian pound'],
  ['GQ', 'GNQ', 'Equatorial Guinea', 'Middle Africa', 'XAF', 'CFA franc (Central)'],
  ['ER', 'ERI', 'Eritrea', 'Eastern Africa', 'ERN', 'Nakfa'],
  ['SZ', 'SWZ', 'Eswatini', 'Southern Africa', 'SZL', 'Lilangeni'],
  ['ET', 'ETH', 'Ethiopia', 'Eastern Africa', 'ETB', 'Birr'],
  ['GA', 'GAB', 'Gabon', 'Middle Africa', 'XAF', 'CFA franc (Central)'],
  ['GM', 'GMB', 'Gambia', 'Western Africa', 'GMD', 'Dalasi'],
  ['GH', 'GHA', 'Ghana', 'Western Africa', 'GHS', 'Cedi'],
  ['GN', 'GIN', 'Guinea', 'Western Africa', 'GNF', 'Guinean franc'],
  ['GW', 'GNB', 'Guinea-Bissau', 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['KE', 'KEN', 'Kenya', 'Eastern Africa', 'KES', 'Kenyan shilling'],
  ['LS', 'LSO', 'Lesotho', 'Southern Africa', 'LSL', 'Loti'],
  ['LR', 'LBR', 'Liberia', 'Western Africa', 'LRD', 'Liberian dollar'],
  ['LY', 'LBY', 'Libya', 'Northern Africa', 'LYD', 'Libyan dinar'],
  ['MG', 'MDG', 'Madagascar', 'Eastern Africa', 'MGA', 'Ariary'],
  ['MW', 'MWI', 'Malawi', 'Eastern Africa', 'MWK', 'Kwacha (Malawi)'],
  ['ML', 'MLI', 'Mali', 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['MR', 'MRT', 'Mauritania', 'Western Africa', 'MRU', 'Ouguiya'],
  ['MU', 'MUS', 'Mauritius', 'Eastern Africa', 'MUR', 'Mauritian rupee'],
  ['MA', 'MAR', 'Morocco', 'Northern Africa', 'MAD', 'Moroccan dirham'],
  ['MZ', 'MOZ', 'Mozambique', 'Eastern Africa', 'MZN', 'Metical'],
  ['NA', 'NAM', 'Namibia', 'Southern Africa', 'NAD', 'Namibian dollar'],
  ['NE', 'NER', 'Niger', 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['NG', 'NGA', 'Nigeria', 'Western Africa', 'NGN', 'Naira'],
  ['RW', 'RWA', 'Rwanda', 'Eastern Africa', 'RWF', 'Rwanda franc'],
  ['ST', 'STP', 'Sao Tome and Principe', 'Middle Africa', 'STN', 'Dobra'],
  ['SN', 'SEN', 'Senegal', 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['SC', 'SYC', 'Seychelles', 'Eastern Africa', 'SCR', 'Seychelles rupee'],
  ['SL', 'SLE', 'Sierra Leone', 'Western Africa', 'SLE', 'Leone'],
  ['SO', 'SOM', 'Somalia', 'Eastern Africa', 'SOS', 'Somali shilling'],
  ['ZA', 'ZAF', 'South Africa', 'Southern Africa', 'ZAR', 'Rand'],
  ['SS', 'SSD', 'South Sudan', 'Eastern Africa', 'SSP', 'South Sudanese pound'],
  ['SD', 'SDN', 'Sudan', 'Northern Africa', 'SDG', 'Sudanese pound'],
  ['TZ', 'TZA', 'Tanzania', 'Eastern Africa', 'TZS', 'Tanzanian shilling'],
  ['TG', 'TGO', 'Togo', 'Western Africa', 'XOF', 'CFA franc (West)'],
  ['TN', 'TUN', 'Tunisia', 'Northern Africa', 'TND', 'Tunisian dinar'],
  ['UG', 'UGA', 'Uganda', 'Eastern Africa', 'UGX', 'Uganda shilling'],
  ['ZM', 'ZMB', 'Zambia', 'Eastern Africa', 'ZMW', 'Kwacha (Zambia)'],
  ['ZW', 'ZWE', 'Zimbabwe', 'Eastern Africa', 'ZWG', 'Zimbabwe gold'],
];

// Products an African shop sells that are traded under their own customs code (HS 6-digit).
// [code, short name for charts (under 26 characters), what the code covers, group, include]
const PRODUCTS = [
  ['071430', 'Yams', 'Yams, fresh, frozen or dried', 'Roots and tubers', true],
  ['071410', 'Cassava', 'Cassava (manioc), fresh, frozen or dried', 'Roots and tubers', true],
  ['071440', 'Cocoyam (taro)', 'Taro and cocoyam, fresh, frozen or dried', 'Roots and tubers', true],
  ['080310', 'Plantains', 'Plantains, fresh or dried', 'Fruit and vegetables', true],
  ['110620', 'Gari and cassava flour', 'Flour and meal of roots and tubers (gari, fufu flour)', 'Flours', true],
  ['110630', 'Plantain and fruit flour', 'Flour and meal of fruit, including plantain flour', 'Flours', true],
  ['151110', 'Red palm oil', 'Crude palm oil', 'Oils', true],
  ['120242', 'Groundnuts', 'Groundnuts (peanuts), shelled', 'Seeds and nuts', true],
  ['120770', 'Egusi (melon seeds)', 'Melon seeds', 'Seeds and nuts', true],
  // Cashew nuts and sesame start unticked: most of it goes to factories, and its size would hide the shop products.
  ['120740', 'Sesame', 'Sesame seeds', 'Seeds and nuts', false],
  ['080132', 'Cashew nuts', 'Cashew nuts, shelled', 'Seeds and nuts', false],
  ['071335', 'Black-eyed beans', 'Cowpeas (black-eyed beans), dried', 'Beans', true],
  ['090421', 'Dried chili pepper', 'Dried pepper (capsicum), not crushed', 'Spices', true],
  ['091011', 'Ginger', 'Ginger, not crushed', 'Spices', true],
  ['030549', 'Smoked fish', 'Smoked fish (other than salmon, herring, eel)', 'Fish', true],
  ['030559', 'Dried fish', 'Dried fish, not salted (other than cod)', 'Fish', true],
  ['670419', 'Synthetic hair and wigs', 'Wigs, hair pieces and braids of synthetic material', 'Hair and beauty', true],
  ['670420', 'Human hair wigs', 'Wigs and hair pieces of human hair', 'Hair and beauty', true],
  ['670411', 'Synthetic wigs', 'Complete wigs of synthetic material', 'Hair and beauty', true],
  ['670490', 'Wigs and lashes, other', 'Wigs, false eyelashes and hair pieces of other materials', 'Hair and beauty', true],
  ['670300', 'Human hair (loose)', 'Human hair prepared for wigs and extensions', 'Hair and beauty', true],
];
// Products added by a version: an update adds them to an older workbook (once), next to your own list.
const PRODUCTS_ADDED = { '1.4': ['670411', '670490', '670300'] };
// Hair and wigs: all customs codes, for Germany's imports from every country (Market_Size, part 5).
const HAIR_CODES = ['670300', '670411', '670419', '670420', '670490'];

// Consumer price groups (Eurostat HICP, ECOICOP version 2) that matter for an African shop: [code, short name]
const FOOD_GROUPS = [
  ['TOTAL', 'All items'],
  ['CP011', 'Food'],
  ['CP01111', 'Cereals (incl. rice)'],
  ['CP011224', 'Poultry'],
  ['CP01131', 'Fish, fresh or frozen'],
  ['CP01132', 'Fish, dried or smoked'],
  ['CP01151', 'Vegetable oils'],
  ['CP01161', 'Tropical fruits'],
  ['CP01175', 'Tubers and plantains'],
  ['CP01176', 'Beans and pulses'],
  ['CP01193', 'Sauces and seasoning'],
  ['CP01194', 'Spices and herbs'],
  ['CP0126', 'Soft drinks'],
  ['CP0451', 'Electricity'],
];
// The groups drawn as lines on Food_Prices (besides Food and All items).
const FOOD_LINES = ['CP01175', 'CP01132', 'CP01151'];

// German states from the first three characters of a district code (NUTS level 1).
const STATES = {
  DE1: 'Baden-Württemberg', DE2: 'Bavaria', DE3: 'Berlin', DE4: 'Brandenburg', DE5: 'Bremen', DE6: 'Hamburg',
  DE7: 'Hesse', DE8: 'Mecklenburg-Vorpommern', DE9: 'Lower Saxony', DEA: 'North Rhine-Westphalia',
  DEB: 'Rhineland-Palatinate', DEC: 'Saarland', DED: 'Saxony', DEE: 'Saxony-Anhalt', DEF: 'Schleswig-Holstein',
  DEG: 'Thuringia',
};

const URLS = {
  eurostat: 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/',
  comext: 'https://ec.europa.eu/eurostat/api/comext/dissemination/statistics/1.0/data/DS-045409',
  worldBank: 'https://api.worldbank.org/v2/country/',
  imf: 'https://www.imf.org/external/datamapper/api/v1/PCPIPCH',
  fao: 'https://www.fao.org/media/docs/worldfoodsituationlibraries/wfs-library/food_price_indices_data.csv',
};
// World Bank indicators: [key in Raw_Home, indicator id, label]
const WB_INDICATORS = [
  ['FX', 'PA.NUS.FCRF', 'Local currency per US dollar (yearly average)'],
  ['REMIT', 'BX.TRF.PWKR.CD.DT', 'Money sent home by people abroad (remittances received, US dollars)'],
  ['COST_IN', 'SI.RMT.COST.IB.ZS', 'Average cost of receiving 200 US dollars (% of the amount)'],
  ['COST_DE', 'SI.RMT.COST.OB.ZS', 'Average cost of sending money from Germany (% of the amount)'],
];

// ------------------------------------------------------------------ explanation boxes
// Every tab starts with a box: what you see, how to read it, a sentence to say when presenting, what to watch out for.
const TAB_HELP = {
  guide: { title: 'Guide – start here',
    what: ['How to start, what each tab shows, a 5-minute talk you can give, and every short form with its full name.'],
    read: ['Tabs: blue explain, green show results, orange are yours to edit, grey hold the downloaded data.'],
    say: ['"This sheet collects free public data about our customers, our products and our prices, and turns it into simple charts."'],
    watch: ['While the data source says SAMPLE, the numbers are made up. Run "Get the real data (free)" before you share anything.'] },
  dashboard: { title: 'Dashboard – the key numbers on one page',
    what: ['The most important number from each tab, with one sentence on what it means for a shop, and four charts.'],
    read: ['Each row names its source and year. The charts are explained on their own tabs.'],
    say: ['"In one page: where our customers live, what our products cost at the border, and how prices in Germany move."'],
    watch: ['Population counts people with an African passport. Germans of African origin are not in these numbers, so the real community is bigger.'] },
  report: { title: 'Monthly_Report – the one-page report for member shops',
    what: ['A short report in plain words: customers, prices, supply, home countries, the network, and three things to do this month.'],
    read: ['It is written again every time you run Compute or Get the real data. Change the language on Settings.'],
    say: ['"Every month you get one page that tells you what changed in your market and what to do about it."'],
    watch: ['Read it before you send it. Menu: Make the monthly report PDF saves a PDF in your Google Drive.'] },
  market: { title: 'Market_Size – how big our market is, and how much of it we have',
    what: ['What African citizens in Germany spend on food and personal care in a year, by city and by home community, and the share of our member shops.'],
    read: ['Market = people (official count) × what one person in Germany spends on average (official national accounts, at today\'s prices).',
      'White spot = a city or district with many African citizens and no member shop yet: the place to find the next member.',
      'Part 5 (hair): official counts of African women and imports of hair into Germany, and an estimate of their hair market (yellow cells).'],
    say: ['"African citizens in Germany spend about this much a year on food and personal care. Our member shops have this share of it today."'],
    watch: ['This is the verified figure: only people with an African passport, at the German average spending. Germans of African origin, partners and children are on Household_Reach.',
      'Member shops\' sales include all their customers. Shares show only from 5 shops, and per city only from 5 shops in that city.'] },
  reach: { title: 'Household_Reach – the wider circle around our customers (an estimate)',
    what: ['People who are not counted as African citizens but buy African food and care products too: Africans who became German, partners, children, friends.'],
    read: ['Part 1 is official. Parts 2–4 are estimates: change the yellow cells (low, middle, high) and everything below updates at once.'],
    say: ['"Our verified market is this big. With the families and friends around our customers it is probably this much bigger – here are our assumptions."'],
    watch: ['Never add the estimate to the verified figure without saying so. Always show the verified number first, and the assumptions next to the estimate.'] },
  city: { title: 'City_Potential – how many shops, supermarkets and restaurants a place can carry',
    what: ['For Germany and each big city or district: the verified market, the part spent in African shops and restaurants, and how many small shops, supermarkets and restaurants that money can carry.'],
    read: ['Carry = money spent in African shops ÷ the sales one shop needs a year. Change the yellow cells at the top, and type in the African shops and restaurants you know in each place.',
      'More shops than the market carries = small shops share too little money: buy together first, then think about one bigger shop or supermarket.'],
    say: ['"Berlin\'s African community spends enough in African shops for about this many shops – or for this many supermarkets. Today there are this many shops."'],
    watch: ['The market comes from official figures. The share spent in African shops and the sales a shop needs are our assumptions (yellow).',
      'Nobody counts African shops officially: count them yourself (Google Maps, member lists). A supermarket also needs its customers within about 15–20 minutes.'] },
  germany: { title: 'Germany_Market – how much of the German market one business can win',
    what: ['What people in Germany spend on eating out, snack bars, coffee shops, craft bakeries, food and drinks, and personal care (hair and beauty); what Germans have to spend (purchasing power).',
      'For your town and your type of business: the local market, what you win at each market share, how many customers a day that means, and the share you need to cover your costs.'],
    read: ['Pick your town from the list in part 1 (the people come from the Census 2022), then change the other yellow cells (purchasing power, business type, your target, spend per customer, costs). Everything below changes at once.',
      'The key number is "Share you need to cover your costs". If your target share is above it, the plan pays for itself. If not, lower the costs, raise the spend per customer or find more customers.'],
    say: ['"Germans spend about €88.6 billion a year on eating out. In our town that is this much. If we win just this small share, that is this many customers a day – enough to cover our costs."'],
    watch: ['The national figures are verified (part 2, with sources). The coffee-shop and snack-bar shares are our estimates (yellow): no one publishes reliable figures for them alone.',
      'A market share is won customer by customer: by being better, closer or different. Most of a town\'s market goes to chains (about 41% of eating out).'] },
  sales: { title: 'Sales_Trends – are food shops and restaurants in Germany selling more?',
    what: ['Every month: what food shops and restaurants in Germany take in (euros) and what people really buy (volume, prices taken out). Index 2021 = 100.'],
    read: ['Euros up but volume flat = people pay more but do not buy more. Volume up = the market really grows.'],
    say: ['"Food shops take in more euros than a year ago, but people buy about the same amount – prices do the growing. Buying together keeps our prices low."'],
    watch: ['All food shops in Germany, supermarkets included, not only African shops. Eurostat publishes about 6 weeks after the month.'] },
  openings: { title: 'Openings_Closures – new businesses and bankruptcies in Germany',
    what: ['Every quarter: how many new businesses register and how many go bankrupt, in trade (shops, wholesale) and in restaurants and hotels, next to all businesses. Index 2021 = 100.'],
    read: ['Above 100 = more than in 2021. Bankruptcies rising faster than new businesses = a hard time for small businesses.'],
    say: ['"Many more shops and restaurants go bankrupt than a few years ago. Alone it is risky; together we share costs and buy better."'],
    watch: ['An index, not a count of businesses. Trade includes car dealers and wholesale; NACE I includes hotels. Eurostat sts_rb_q.'] },
  world: { title: 'World_Food_Prices – early warning for the prices of rice, oil, sugar, meat and milk',
    what: ['The FAO Food Price Index every month: the world price of cereals (rice, maize, wheat), vegetable oils (palm oil), sugar, meat and dairy. 2014–2016 = 100.'],
    read: ['When a group rises more than 10% on a year before, wholesalers usually follow after 2 to 6 months: buy those products ahead and together.'],
    say: ['"World prices of vegetable oil rose this much in a year. Our wholesalers will follow – let us order together now."'],
    watch: ['World prices in US dollars, not German shop prices. Fish, cassava, yams and plantain are not in the index: for those see Import_Prices.'] },
  calendar: { title: 'Festival_Calendar – the big days of our communities in the next 12 months',
    what: ['Ramadan and the Eids, Christmas, Easter and Fasika, Ethiopian and Eritrean feasts, independence days, Africa Day, Mother\'s Day: what sells more and when to stock up.'],
    read: ['Order by the "Stock up by" date. Big days (Ramadan, Christmas, Eid al-Adha) need about three weeks: plan the group order early.'],
    say: ['"Ramadan starts in this many days: let us put one group order together for rice, oil, dates and sugar now."'],
    watch: ['Ramadan and the Eids follow the moon and can move by one day. Press Compute to update the days to go.'] },
  costs: { title: 'Business_Costs – what it costs to run a shop like ours',
    what: ['Official figures for all "other food shops" in Germany (the group African shops belong to) next to supermarkets: sales, margin, staff, rent and energy, what is left over.',
      'The minimum wage from 2024 to 2027, and the member shops compared with the benchmark.'],
    read: ['All costs are in % of sales, so you can put your own shop next to them. A shop with a lower margin or higher costs than the benchmark should look at why.'],
    say: ['"A shop like ours keeps about 40 cents of every euro after paying for the goods – a supermarket about 25. But staff, rent and energy eat most of it."'],
    watch: ['The group "other food shops" (NACE 47.29) also includes organic shops and delicatessens, not only African shops. "Left over" is before the owner\'s own pay, interest and tax.',
      'Business statistics arrive about two years late. The minimum wage rises are decided by law.'] },
  communities: { title: 'Communities – where our customers come from and where they live',
    what: ['African citizens living in Germany: by home country over the years, by city or district, and by state.',
      'Part 5: African students at German universities, new arrivals (first asylum applications) and Africans who became German citizens.'],
    read: ['Pick a home country in the yellow cell. The green line confirms your choice. Bigger and growing groups are bigger markets.'],
    say: ['"Our customers are not one group: Nigerians, Ghanaians, Eritreans and Cameroonians buy different products."'],
    watch: ['Counts are people with an African passport only. Cities and districts come from the Census 2022, the yearly counts from the foreigners register.'] },
  imports: { title: 'Imports – what Europe buys from Africa of our products',
    what: ['Imports from African countries into the European Union and into Germany, for the products on the Products tab.'],
    read: ['Pick a product in the yellow cell. You see the value, the quantity and the price per kg by year, and the main supplier countries.'],
    say: ['"Most African food reaches German shops through ports in the Netherlands, Belgium and France, so the EU figure shows the real supply."'],
    watch: ['Germany\'s own figure is small because goods often enter the EU in another country first. A product code can include goods from other uses (for example cashews for factories).'] },
  prices: { title: 'Import_Prices – what our products cost at the EU border',
    what: ['The average price per kg of imports from Africa (value divided by weight), this year, last year and five years ago.'],
    read: ['A rising border price means your wholesaler\'s price will likely rise too. Change is shown in %.'],
    say: ['"When yam costs 30 % more at the border, we know why our wholesaler raises the price, and we can plan."'],
    watch: ['This is the border price before transport, duties, the wholesaler and VAT. Big jumps often come from how goods were declared: check two years before you act.'] },
  food: { title: 'Food_Prices – how consumer prices in Germany change',
    what: ['The change in prices compared with the same month a year before, for food groups our shops sell, and electricity.'],
    read: ['Above 0 % = dearer than a year ago, below 0 % = cheaper. Compare your own price changes with these.'],
    say: ['"Food in Germany costs more than a year ago. Tubers and plantains, dried fish and oils matter most for us."'],
    watch: ['These are average consumer prices in all German shops, not wholesale prices. The newest month is the latest Eurostat publishes.'] },
  home: { title: 'Home_Countries – currencies, prices and money sent home',
    what: ['For each African country: how much local currency one euro buys, inflation, money sent home, and the cost of sending it.',
      'Part 3 "Sending money home": what the fees mean in euros, for every country.'],
    read: ['Pick a country in the yellow cell. "Euro buys more" = goods from there got cheaper for us in euros, and money sent home goes further.',
      'Cost = the World Bank average for sending 200 US dollars, fees and exchange-rate margin together. 11 % means about €22 on €200.'],
    say: ['"Since five years one euro buys much more naira, so buying directly in Nigeria can pay off."',
      '"Sending €200 to Kenya costs about €23. A licensed money-transfer partner in your shop brings these customers to you."'],
    watch: ['Currency figures are yearly averages (World Bank). Inflation for this year and next is an IMF estimate. Some countries do not report every year.',
      'The cost of sending to a country is an average over all sending countries, not only Germany. Apps are usually cheaper, banks dearer. Money carried by hand is not counted.'] },
  survey: { title: 'Money_Survey – how our customers send money home',
    what: ['The answers to our 4-question survey (Google Form, QR poster in the shops): where people send money, how often, how much, and how.'],
    read: ['Shares are % of the people who send money. Results show only from 30 answers, and a country only from 5 answers.'],
    say: ['"No official statistic shows how Africans in Germany send money. Our own survey does."'],
    watch: ['A small survey in a few shops is not the whole community. Say how many answers and which shops. Never show single answers.'] },
  poster: { title: 'Survey_Poster – print it and put it up in the shop',
    what: ['A one-page poster in English, German and French with the QR code of the survey.'],
    read: [`Menu: Money survey: poster PDF again – the PDF is saved in Google Drive › AfroKauf Market Reports.`],
    say: ['"One minute, four questions, no name. It helps us find cheaper ways to send money home."'],
    watch: ['The QR picture is drawn by quickchart.io from the survey link (only the link is sent). Test it with your phone before you print.'] },
  network: { title: 'Network – what member shops share (only with enough shops)',
    what: ['Averages from the shops that share their daily summary with the AfroKauf Hub: margins, best categories, sales per shelf metre.'],
    read: ['A figure shows only when at least 5 shops are in the group. Pick a shop reference to compare one shop with the network.'],
    say: ['"No single shop can see this. Together we know what sells, what margin is normal and where shelves earn most."'],
    watch: ['Never show a shop reference to other shops. The comparison table is for advising that shop only.'] },
  health: { title: 'Health_Check – is everything working?',
    what: ['A live list of checks with OK or CHECK, and a full audit you can run from the menu.'],
    read: ['CHECK rows say exactly what to do. INFO rows are for your information.'],
    say: ['"Before I share a chart, I check that every row here says OK."'],
    watch: ['A SAMPLE data source always shows CHECK: the numbers are made up until you get the real data.'] },
  settings: { title: 'Settings – your choices and the data status',
    what: ['Yellow cells you can change, and status lines that the sheet writes itself.'],
    read: ['Change a yellow cell, then run Compute (menu) so tables, charts and the report follow.'],
    say: ['"The analysis year and the report language are set here."'],
    watch: ['The minimum number of shops for network figures never goes below 5, even if you type a smaller number.'] },
  products: { title: 'Products – the products we follow',
    what: ['Each product with its customs code (HS, 6 digits). Untick a product to leave it out. Add rows for new products.'],
    read: ['Short names appear in the charts, so keep them under 26 characters.'],
    say: ['"We follow the products our shops sell most that have their own customs code."'],
    watch: ['After a change, run Get the real data again. Cashew nuts and sesame start unticked: most of it goes to factories and would hide the shop products.'] },
  countries: { title: 'Countries – the 54 African countries',
    what: ['Code, name, region and currency of every African country. Used by all tabs.'],
    read: ['Edit names if you like (for example the name in your language). Keep the codes as they are.'],
    say: ['"All 54 African countries are included, from Algeria to Zimbabwe."'],
    watch: ['The two-letter code is used by Eurostat, the three-letter code by the World Bank and IMF.'] },
  sources: { title: 'Data_Sources – where every number comes from',
    what: ['Each source: who publishes it, what it measures, how often it is updated, and its limits.'],
    read: ['All sources are free and official. No key or account is needed.'],
    say: ['"Every number here comes from Eurostat, the World Bank or the IMF."'],
    watch: ['Official figures arrive with a delay: trade by a few months, population once a year.'] },
  faq: { title: 'FAQ_Glossary – questions and words explained',
    what: ['Answers to common questions, and plain-English meanings of the words used in this sheet.'],
    read: ['Look up a word you do not know before you present.'],
    say: ['"If someone asks what a median is, it is the middle value: half the shops are above, half below."'],
    watch: ['If a menu item stops with a message, read it here under Problems.'] },
};
const ABBREVIATIONS = [
  ['EU', 'European Union (27 countries)'],
  ['HS', 'Harmonised System: the world customs code list. 6 digits name a product, for example 071430 = yams'],
  ['HICP', 'Harmonised Index of Consumer Prices: the EU measure of how consumer prices change'],
  ['NUTS', 'The EU list of regions: level 1 = German states, level 3 = districts and cities'],
  ['IMF', 'International Monetary Fund'],
  ['NACE', 'The EU list of business activities. 47.29 = other food shops (African shops are here), 47.11 = supermarkets'],
  ['ISO2 / ISO3', 'Two- and three-letter country codes (NG / NGA = Nigeria)'],
  ['kg', 'Kilogram'],
  ['€', 'Euro'],
  ['USD', 'US dollar'],
  ['PDF', 'A document file that looks the same on every phone and computer'],
];

// ------------------------------------------------------------------ layout
// Rows are derived from the explanation boxes, so editing a help text can never break a formula.
function bannerLines_(key) {
  const h = TAB_HELP[key], out = [];
  [['WHAT YOU SEE', h.what], ['HOW TO READ IT', h.read], ['SAY IT LIKE THIS', h.say], ['WATCH OUT', h.watch]]
    .forEach(([label, lines]) => lines.forEach((t, i) => out.push([i === 0 ? label : '', t])));
  return out;
}
/** First row below the explanation box. */
function top_(key) { return 1 + bannerLines_(key).length + 2; }

// Data tabs have a fixed layout that never changes: row 1 says what it is, row 2 is the header, data from row 3.
const DATA_FIRST = 3;
const RAW = {
  rawPop: { head: ['Year', 'Citizenship (ISO2)', 'Country', 'Citizens in Germany (1 January)', 'Source'],
    note: 'Citizens of each African country living in Germany on 1 January (Eurostat migr_pop1ctz). Filled by the menu.' },
  rawCensus: { head: ['District code (NUTS 3)', 'District or city', 'State', 'African citizens', 'All residents', 'Source'],
    note: 'Census 2022: residents with an African citizenship per district or city (Eurostat cens_21ctzha_r3).' },
  rawImports: { head: ['Year', 'Reporter', 'Partner', 'Value (€)', 'Quantity (kg)', 'Partner code', 'Product code', 'Source'],
    note: 'Imports from African countries (Eurostat Comext). Reporter EU = the 27 EU countries, DE = Germany. Partner code EXT = all countries outside the EU.' },
  rawFood: { head: ['Month', 'Group code', 'Group', 'Change on a year before', 'Source'],
    note: 'Consumer prices in Germany, change on the same month a year before (Eurostat prc_hicp_minr).' },
  rawHome: { head: ['Country code (ISO3)', 'Country', 'Indicator', 'Year', 'Value', 'Source'],
    note: 'World Bank (FX, REMIT, COST_IN, COST_DE) and IMF (INFL) figures. FX_EUR = local currency per euro, worked out from FX.' },
  rawEcon: { head: ['Topic', 'Code', 'Name', 'Year', 'Value', 'Source'],
    note: 'Eurostat: household spending (SPEND, million €), population (POPDE), yearly prices (PRICE), business statistics (SBS), students (STUD), first asylum applications (ASYL), new German citizens (NATUR).' },
  rawTrend: { head: ['Topic', 'Code', 'Name', 'Month or quarter', 'Value', 'Source'],
    note: 'Eurostat: sales of food shops (RETAIL) and restaurants (REST), index 2021 = 100; new businesses and bankruptcies (BIZ). FAO Food Price Index (FAO), 2014–2016 = 100.' },
  netShops: { head: ['Shop reference', 'City', 'Date', 'Products', 'Stock value (€)', 'Sales 30 days (€)', 'Margin %', 'Expiring', 'Slow movers', 'To reorder', 'Source'],
    note: 'One row per shop: its latest daily summary from the AfroKauf Hub. Private: never share this tab.' },
  netCats: { head: ['Shop reference', 'Category', 'Products', 'Sales 30 days (€)', 'Margin 30 days (€)', 'Source'],
    note: 'Sales and margin per shop and product category over the last 30 days (from the Hub). Private.' },
  netZones: { head: ['Shop reference', 'Zone', 'Shelf metres', 'Sales 30 days (€)', 'Source'],
    note: 'Sales per shop floor zone over the last 30 days (from the Hub). Private.' },
};
const RAW_COLS = { rawPop: 5, rawCensus: 6, rawImports: 8, rawFood: 5, rawHome: 6, rawEcon: 6, rawTrend: 6, netShops: 11, netCats: 6, netZones: 5 };

// Fixed positions on the result tabs.
const YEARS_BACK = 10;
const GROW_MIN = 20000; // a community counts as large from this many people
const RISE_MIN_KG = 50000; // a price move is reported only with at least 50 tonnes in both years
const MONEY_BIG = 10000; // the report names the dearest countries to send money to among communities of at least this size
const RISE_MAX = 1; // and below +100 % (bigger jumps usually come from how goods were declared) // population and trade: the analysis year and the 10 years before
const CHART_ROWS = 21; // rows a chart needs below its anchor
function commLayout_() {
  const T = top_('communities');
  const pick = T + 1, head = T + 4, first = head + 1, n = YEARS_BACK + 2;
  const natHead = first + n + 9, natFirst = natHead + 1;
  const cityHead = natFirst + COUNTRIES.length + 3, cityFirst = cityHead + 1, cityN = 25;
  const stateHead = cityFirst + cityN + 3, stateFirst = stateHead + 1;
  const newHead = Math.max(stateFirst + 16 + 3, stateHead + CHART_ROWS + 2), newFirst = newHead + 1, newN = 20;
  return { T, pick, show: pick + 1, head, first, n, natHead, natFirst, cityHead, cityFirst, cityN, stateHead, stateFirst, newHead, newFirst, newN };
}
function importsLayout_() {
  const T = top_('imports');
  const pick = T + 1, head = T + 4, first = head + 1, n = YEARS_BACK + 1;
  const supHead = first + n + 3, supFirst = supHead + 1, supN = 10;
  const prodHead = Math.max(supFirst + supN + 3, first + 2 * CHART_ROWS + 1), prodFirst = prodHead + 1;
  return { T, pick, show: pick + 1, head, first, n, supHead, supFirst, supN, prodHead, prodFirst };
}
function pricesLayout_() { const T = top_('prices'); return { T, head: T + 1, first: T + 2 }; }
function foodLayout_() {
  const T = top_('food');
  const head = T + 1, first = head + 1, monHead = first + FOOD_GROUPS.length + 3 + CHART_ROWS, monFirst = monHead + 1, monN = 36;
  return { T, head, first, monHead, monFirst, monN };
}
function homeLayout_() {
  const T = top_('home');
  const pick = T + 1, head = T + 4, first = head + 1, n = 8;
  const allHead = first + n + CHART_ROWS - 4, allFirst = allHead + 1;
  const mT = Math.max(allFirst + COUNTRIES.length + 2, allHead + 15 + 2 * CHART_ROWS + 2), mFacts = mT + 1, mHead = mT + 10, mFirst = mHead + 1;
  return { T, pick, show: pick + 1, head, first, n, allHead, allFirst, mT, mFacts, mHead, mFirst };
}
function networkLayout_() {
  const T = top_('network');
  const kpiHead = T + 3, kpiFirst = kpiHead + 1, kpiN = 6;
  const catHead = kpiFirst + kpiN + 3, catFirst = catHead + 1, catN = 15;
  const zoneHead = Math.max(catFirst + catN + 3, catHead + CHART_ROWS + 1), zoneFirst = zoneHead + 1, zoneN = 12;
  const pick = Math.max(zoneFirst + zoneN + 3, zoneHead + CHART_ROWS + 1), cmpHead = pick + 3, cmpFirst = cmpHead + 1, cmpN = 6;
  return { T, kpiHead, kpiFirst, kpiN, catHead, catFirst, catN, zoneHead, zoneFirst, zoneN, pick, show: pick + 1, cmpHead, cmpFirst, cmpN };
}
function dashLayout_() { const T = top_('dashboard'); return { T, head: T + 1, first: T + 2, n: 10, charts: T + 14 }; }
function marketLayout_() {
  const T = top_('market'), facts = T + 1, shareT = T + 12, share = shareT + 1, cityT = share + 9, city = cityT + 1, cityN = 25;
  const natT = Math.max(city + cityN + 8, cityT + 2 * CHART_ROWS + 2), nat = natT + 1, natN = 15;
  const hairT = Math.max(nat + natN + 4, nat + CHART_ROWS + 2), hFacts = hairT + 1, hIn = hFacts + 9, hYears = hIn + 9, hSup = hYears + 9, hNat = hSup + 13;
  return { T, facts, shareT, share, cityT, city, cityN, natT, nat, natN, hairT, hFacts, hIn, hYears, hSup, hNat, end: Math.max(hNat + 14, hairT + 3 * CHART_ROWS + 2) };
}
function reachLayout_() {
  const T = top_('reach');
  return { T, facts: T + 1, inT: T + 7, inHead: T + 8, inFirst: T + 9, outT: T + 15, outHead: T + 16, outFirst: T + 17, total: T + 21,
    mT: T + 23, mHead: T + 24, mFirst: T + 25, cT: T + 29, cHead: T + 30, cFirst: T + 31 };
}
function cityLayout_() {
  const T = top_('city'), inHead = T + 1, inFirst = T + 2, tabT = inFirst + CITY_INPUTS.length + 3, head = tabT + 1, first = head + 1, n = 40;
  return { T, inHead, inFirst, tabT, head, first, n, chartT: first + n + 2 };
}
function germanyLayout_() {
  const T = top_('germany'), inHead = T + 1, inFirst = T + 2, figT = inFirst + GERMANY_INPUTS.length + 3, figHead = figT + 1, figFirst = figT + 2;
  const resT = figFirst + GERMANY_FIGURES.length + 4, resHead = resT + 1, resFirst = resT + 2, resN = 11, show = resFirst + resN + 1;
  const ladT = show + 3, ladHead = ladT + 1, ladFirst = ladT + 2, ladN = GERMANY_LADDER.length + 1;
  const datT = ladFirst + ladN + 2, chartT = datT + 18;
  return { T, inHead, inFirst, figT, figHead, figFirst, resT, resHead, resFirst, resN, show, ladT, ladHead, ladFirst, ladN, datT, chartT };
}
function costsLayout_() {
  const T = top_('costs'), bench = T + 1, benchN = 13, yearsT = bench + benchN + 3, years = yearsT + 1, yearsN = 8;
  const wageT = Math.max(years + yearsN + 3, bench + 2 * CHART_ROWS + 1), wage = wageT + 1, netT = wage + 10, net = netT + 1;
  return { T, bench, benchN, yearsT, years, yearsN, wageT, wage, netT, net };
}
function settingsFirst_() { return top_('settings') + 1; }

// ------------------------------------------------------------------ menu
function onOpen() {
  SpreadsheetApp.getUi().createMenu(APP.menu)
    .addItem('Quick start (build + sample data)', 'quickStart')
    .addItem('Get the real data (free, about 1 minute)', 'getRealData')
    .addItem('Load network figures from the Hub', 'loadNetwork')
    .addItem('Compute tables, charts and the report', 'computeAll')
    .addItem('Make the monthly report PDF', 'makeReportPdf')
    .addSeparator()
    .addItem('Money survey: make the form and QR poster', 'makeSurvey')
    .addItem('Money survey: poster PDF again', 'makeSurveyPosterPdf')
    .addSeparator()
    .addItem('Load SAMPLE data (made up, for learning)', 'loadSampleData')
    .addItem('Monthly auto-refresh ON / OFF', 'toggleAutoRefresh')
    .addItem('Update workbook after pasting new code (keeps your data)', 'upgradeWorkbook')
    .addItem('Reset workbook (deletes all data)', 'resetWorkbook')
    .addItem('Run full audit (Health_Check)', 'runFullAudit')
    .addSeparator()
    .addItem('Charts: redraw charts', 'redrawCharts')
    .addItem('Charts: change the "Chart by" name…', 'changeChartCredit')
    .addToUi();
  checkVersion_();
}

/** Reminds the user to run Update when the pasted code is newer than the workbook. */
function checkVersion_() {
  try {
    const ss = SpreadsheetApp.getActive();
    if (!ss.getSheetByName(APP.sheets.settings)) return;
    const built = PropertiesService.getDocumentProperties().getProperty(APP.versionProp);
    if (built && built !== APP.version) {
      ss.toast(`This code is version ${APP.version}; the workbook was built with ${built}. ` +
        `Run ${APP.menu} › Update workbook – your data is kept.`, 'New code', 30);
    }
  } catch (e) { /* simple triggers may lack permission; the reminder is optional */ }
}

/** Simple trigger: a picker redraws its tab's charts so their titles name the choice (also the town and business type on Germany_Market); the chart credit updates every chart. */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    const sh = e.range.getSheet(), name = sh.getName(), r = e.range.getRow(), c = e.range.getColumn();
    const at = (n) => { const g = e.source.getRangeByName(n); return g && g.getSheet().getName() === name && g.getRow() === r && g.getColumn() === c; };
    if (at('PICK_NAT')) commLiveCharts_(sh);
    else if (at('PICK_PRODUCT')) importsLiveCharts_(sh);
    else if (at('PICK_HOME')) homeLiveCharts_(sh);
    else if (name === APP.sheets.germany && c === 2 && e.source.getRangeByName('GERMANY_INPUTS')) {
      const g = e.source.getRangeByName('GERMANY_INPUTS').getRow();
      if (r === g || r === g + 3) germanyTownCharts_(sh); // town or type of business
    }
    else if (at('P_CREDIT')) refreshChartCredits_();
  } catch (err) { /* not fatal: Compute redraws every chart */ }
}

// ------------------------------------------------------------------ entry points
function quickStart() { startBuild_('quick'); }
function upgradeWorkbook() { startBuild_('update'); }
function resetWorkbook() {
  if (!confirm_('Reset deletes all downloaded data and your edits on Products and Countries. Continue?')) return;
  startBuild_('reset');
}
function continueBuild() { deleteTriggers_(APP.buildHandler); runBuild_(); }
function requireBuilt_() { if (!SpreadsheetApp.getActive().getSheetByName(APP.sheets.settings)) throw new Error(`Run ${APP.menu} › Quick start first.`); }

// Long jobs run in steps: when Google's 6-minute limit comes near, the job saves its place and goes on by itself a minute later.
const JOB_NAMES = { sample: 'sample data', quick: 'quick start', update: 'update', reset: 'reset', real: 'real data', compute: 'compute', charts: 'charts', network: 'network', auto: 'auto-refresh' };
const BUILD_MODES = ['quick', 'update', 'reset'];
function buildSteps_(mode) {
  const s = [], job = (label, fn) => s.push([label, fn]);
  if (BUILD_MODES.indexOf(mode) < 0) {
    if (mode === 'sample') job('Loading sample data', () => loadSample_());
    if (mode === 'real' || mode === 'auto') job('Downloading the real data', () => jobMsg_(fetchReal_()));
    if (mode === 'network' || (mode === 'auto' && hubId_(getParam_('P_HUB')))) job('Loading network figures from the Hub', () => jobMsg_(loadNetwork_()));
    computeSteps_().forEach(x => s.push(x));
    if (mode === 'auto') job('Monthly report PDF', () => makeReportPdf_());
    return s;
  }
  if (mode === 'update') s.push(['Saving your settings', ss => backupInputs_(ss)]);
  s.push(['Arranging tabs', ss => arrangeTabs_(ss, mode === 'reset' || mode === 'quick')]);
  s.push(['Settings, products and countries', ss => { buildSettings_(ss); buildProducts_(ss); buildCountries_(ss); }]);
  s.push(['Guide and help tabs', ss => { buildGuide_(ss); buildSources_(ss); buildFaq_(ss); }]);
  s.push(['Result tabs', ss => buildResultTabs_(ss)]);
  s.push(['Health check', ss => buildHealth_(ss)]);
  if (mode === 'update') s.push(['Restoring your settings', ss => restoreInputs_(ss)]);
  if (mode === 'quick') s.push(['Loading sample data', () => loadSample_()]);
  computeSteps_().forEach(x => s.push(x));
  return s;
}
/** The result figures, worked out once per run (the first table step always starts fresh, after new data). */
let RUN_R = null;
function runResults_(fresh) { if (fresh || !RUN_R) RUN_R = results_(); return RUN_R; }
function computeSteps_() {
  const has = (ss, k) => !!ss.getSheetByName(APP.sheets[k]);
  return [
    ['Tables: communities, imports, prices', ss => { const R = runResults_(true); writeCommunities_(ss, R); writeImports_(ss, R, R.P); writePrices_(ss, R); }],
    ['Tables: food prices, home countries', ss => { const R = runResults_(); writeFood_(ss, R); writeHome_(ss, R); }],
    ['Tables: network, money survey', ss => { const R = runResults_(); writeNetwork_(ss, R);
      // Tabs added in version 1.1: skipped until the workbook is updated (Update workbook builds them).
      if (has(ss, 'survey')) writeSurvey_(ss, R); if (has(ss, 'poster')) writePoster_(ss); }],
    // Tabs added in version 1.2 and later
    ['Tables: market size and hair', ss => { if (has(ss, 'market')) writeMarket_(ss, runResults_()); }],
    ['Tables: wider circle, city potential', ss => { const R = runResults_();
      if (has(ss, 'reach') && getRange_('REACH_INPUTS')) writeReach_(ss, R);
      if (has(ss, 'city') && getRange_('CITY_INPUTS')) {
        try { const RL = reachLayout_(), rs = ss.getSheetByName(APP.sheets.reach); R.market.reach = rs ? num_(rs.getRange(RL.mFirst + 1, 3).getValue()) / num_(rs.getRange(RL.mFirst, 3).getValue()) : 0; } catch (e) { R.market.reach = 0; }
        writeCity_(ss, R);
      } }],
    ['Tables: business costs, Germany market', ss => { if (has(ss, 'costs')) writeCosts_(ss, runResults_());
      if (has(ss, 'germany') && getRange_('GERMANY_INPUTS')) writeGermany_(ss); }],
    ['Tables: sales, openings and closures, world food prices, festival calendar', ss => {
      if (has(ss, 'sales')) writeSales_(ss); if (has(ss, 'openings')) writeOpenings_(ss); if (has(ss, 'world')) writeWorld_(ss); if (has(ss, 'calendar')) writeCalendar_(ss); }],
    ['Dashboard and monthly report', ss => { const R = runResults_(); writeDashboard_(ss, R); writeReport_(ss, R); setParam_('P_LAST', stamp_()); }],
  ];
}
// Messages a job collects (for example what the download found), shown when it is done.
function jobMsg_(m) {
  const props = PropertiesService.getDocumentProperties(), old = props.getProperty('afrokaufJobMsg');
  props.setProperty('afrokaufJobMsg', (old ? old + '\n' : '') + String(m || '').slice(0, 2000));
}

function startBuild_(mode) {
  const props = PropertiesService.getDocumentProperties();
  if (props.getProperty(APP.buildProp)) {
    if (mode === 'auto') return; // the monthly refresh never interrupts a job that is running
    if (!confirm_('A job is already running in the background (see Settings › Workbook update status). Start again from the beginning?')) return;
  }
  deleteTriggers_(APP.buildHandler);
  props.deleteProperty('afrokaufJobMsg');
  props.setProperty(APP.buildProp, JSON.stringify({ mode, step: 0, tries: 0 }));
  runBuild_();
}

/** Runs the build steps; if Google's 6-minute limit comes near, it saves its place and continues from a trigger. */
function runBuild_() {
  const props = PropertiesService.getDocumentProperties();
  const saved = props.getProperty(APP.buildProp);
  if (!saved) return;
  const st = JSON.parse(saved), steps = buildSteps_(st.mode), ss = SpreadsheetApp.getActive(), started = Date.now();
  const progress = t => { try { setParam_('P_BUILD', t); } catch (e) { /* Settings not built yet */ } };
  ScriptApp.newTrigger(APP.buildHandler).timeBased().after(8 * 60 * 1000).create(); // safety net
  // How long each step took last time: a step starts only if it can finish well before Google's 6 minutes.
  let took = {}; try { took = JSON.parse(props.getProperty('afrokaufStepMs') || '{}'); } catch (e) { took = {}; }
  let ran = 0;
  while (st.step < steps.length) {
    const need = took[steps[st.step][0]] || 60 * 1000, used = Date.now() - started;
    if (ran > 0 && (used > 3 * 60 * 1000 || used + need > 4 * 60 * 1000)) {
      deleteTriggers_(APP.buildHandler);
      ScriptApp.newTrigger(APP.buildHandler).timeBased().after(60 * 1000).create();
      const m = `In progress: ${st.step} of ${steps.length} steps done. It continues by itself in about a minute; please wait.`;
      progress(m); notify_(m);
      return;
    }
    const [label, fn] = steps[st.step];
    st.tries = (st.tries || 0) + 1;
    if (st.tries > 3) return stopBuild_(props, progress, `Stopped at step "${label}" after 3 attempts. Run the menu item again.`);
    props.setProperty(APP.buildProp, JSON.stringify(st));
    progress(`In progress: step ${st.step + 1} of ${steps.length} (${label})…`);
    notify_(`Step ${st.step + 1} of ${steps.length}: ${label}…`);
    const t0 = Date.now();
    try { fn(ss); } catch (e) { return stopBuild_(props, progress, `Stopped at step "${label}": ${e.message}`); }
    took[label] = Date.now() - t0; props.setProperty('afrokaufStepMs', JSON.stringify(took));
    st.step++; st.tries = 0; ran++;
    props.setProperty(APP.buildProp, JSON.stringify(st));
  }
  props.deleteProperty(APP.buildProp);
  deleteTriggers_(APP.buildHandler);
  progress(`Done (${JOB_NAMES[st.mode] || st.mode}, version ${APP.version}, ${stamp_()})`);
  const msg = props.getProperty('afrokaufJobMsg');
  props.deleteProperty('afrokaufJobMsg');
  if (BUILD_MODES.indexOf(st.mode) < 0) {
    if (st.mode === 'auto') return;
    return notify_(msg || { compute: 'Tables, charts and the report are up to date.', charts: 'Charts redrawn.',
      sample: 'SAMPLE (made-up) data loaded. Use "Get the real data (free)" for real figures.' }[st.mode] || 'Done.', !!msg);
  }
  props.setProperty(APP.versionProp, APP.version);
  const target = ss.getSheetByName(st.mode === 'quick' ? APP.sheets.dashboard : APP.sheets.guide);
  if (target) ss.setActiveSheet(target);
  notify_({ quick: 'Quick start finished. You see SAMPLE data. Next: menu "Get the real data (free)".',
    update: `Workbook updated to version ${APP.version}. Your data and settings were kept.`,
    reset: 'Workbook reset. Next: menu "Get the real data (free)".' }[st.mode]);
}
function stopBuild_(props, progress, msg) {
  const st = JSON.parse(props.getProperty(APP.buildProp) || '{}');
  props.deleteProperty(APP.buildProp);
  props.deleteProperty('afrokaufJobMsg');
  deleteTriggers_(APP.buildHandler);
  progress(msg);
  if (st.mode === 'auto') try { setParam_('P_LAST', `Auto-refresh stopped: ${msg} (${stamp_()})`); } catch (e) { /* Settings missing */ }
  notify_(msg, true);
}
function deleteTriggers_(handler) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === handler).forEach(t => ScriptApp.deleteTrigger(t));
}

/** Creates missing tabs, puts them in order with their colours; clears the data tabs only when asked. */
function arrangeTabs_(ss, clearData) {
  TAB_ORDER.forEach(([key, colour], i) => {
    const name = APP.sheets[key];
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    sh.setTabColor(APP.color[colour]);
    if (RAW[key]) dataSheet_(ss, key, clearData);
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(i + 1);
  });
  // A new spreadsheet starts with an empty "Sheet1" (or "Tabelle1", "Feuille 1"): remove it when it is empty.
  ss.getSheets().slice().forEach(sh => {
    if (/^(Sheet|Tabelle|Feuille ?|Hoja)\d+$/.test(sh.getName()) && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
}

/** Writes the fixed top of a data tab. The data below row 2 stays unless clear is true. */
function dataSheet_(ss, key, clear) {
  const name = APP.sheets[key], cols = RAW_COLS[key];
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (clear && sh.getLastRow() >= DATA_FIRST) sh.getRange(DATA_FIRST, 1, sh.getLastRow() - DATA_FIRST + 1, Math.min(sh.getMaxColumns(), cols)).clearContent();
  sh.getRange(1, 1).setValue(RAW[key].note).setFontStyle('italic').setFontColor('#5f6b7a').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  header_(sh.getRange(2, 1, 1, cols), RAW[key].head);
  sh.setFrozenRows(2);
  // Plain text, so Sheets does not turn codes like 071430 into numbers or months like 2026-11 into dates.
  const textCol = { rawImports: 7, rawFood: 1, netShops: 3, rawTrend: 4 }[key];
  if (textCol) sh.getRange(DATA_FIRST, textCol, sh.getMaxRows() - DATA_FIRST + 1, 1).setNumberFormat('@');
  trimColumns_(sh, cols + 1);
  return sh;
}

// ------------------------------------------------------------------ keep your inputs on update
function backupInputs_(ss) {
  const snap = { params: {}, products: null, countries: null };
  PARAMS.filter(p => p[4] || p[5]).forEach(p => { try { snap.params[p[0]] = String(getParam_(p[0])); } catch (e) { /* new parameter */ } });
  try { snap.products = readProducts_(true).map(p => [p.code, p.name, p.desc, p.group, p.include]); } catch (e) { /* tab missing */ }
  try { snap.countries = readCountries_().map(c => [c.iso2, c.iso3, c.name, c.region, c.cur, c.curName]); } catch (e) { /* tab missing */ }
  try { snap.reach = getRange_('REACH_INPUTS').getValues(); } catch (e) { /* tab missing (before version 1.2) */ }
  try { snap.hair = getRange_('HAIR_INPUTS').getValues().map(r => r[0]); } catch (e) { /* before version 1.4 */ }
  snap.built = PropertiesService.getDocumentProperties().getProperty(APP.versionProp) || '';
  try {
    snap.city = getRange_('CITY_INPUTS').getValues().map(r => r[0]);
    const sh = ss.getSheetByName(APP.sheets.city), L = cityLayout_(), counts = {};
    sh.getRange(L.first, 1, L.n, 11).getValues().forEach(r => { if (r[0] !== '' && (r[9] !== '' || r[10] !== '')) counts[r[0]] = [r[9], r[10]]; });
    snap.cityCounts = counts;
  } catch (e) { /* tab missing (before version 1.3) */ }
  try { snap.germany = getRange_('GERMANY_INPUTS').getValues().map(r => r[0]); snap.germanyFig = getRange_('GERMANY_FIGURES').getValues().map(r => r[0]); } catch (e) { /* before version 1.6 */ }
  setBig_(APP.backupProp, JSON.stringify(snap));
}
function restoreInputs_(ss) {
  const raw = getBig_(APP.backupProp);
  if (!raw) return;
  const snap = JSON.parse(raw);
  Object.keys(snap.params).forEach(k => { if (getRange_(k) && snap.params[k] !== '') setParam_(k, coerce_(snap.params[k])); });
  if (snap.products && snap.products.length) writeProducts_(ss, snap.products.concat(newProducts_(snap.built, snap.products)));
  if (snap.hair && snap.hair.length === HAIR_INPUTS.length) setBig_('hairInputs', JSON.stringify(snap.hair));
  if (snap.countries && snap.countries.length === COUNTRIES.length) writeCountries_(ss, snap.countries);
  const rg = getRange_('REACH_INPUTS');
  if (rg && snap.reach && snap.reach.length === REACH_ROWS.length) snap.reach.forEach((row, i) => row.forEach((v, j) => {
    if ((i > 0 || j === 3) && v !== '' && v !== null) rg.getCell(i + 1, j + 1).setValue(v); // row 1 low/middle/high are the official count
  }));
  const cg = getRange_('CITY_INPUTS');
  if (cg && snap.city && snap.city.length === CITY_INPUTS.length) snap.city.forEach((v, i) => { if (v !== '' && v !== null) cg.getCell(i + 1, 1).setValue(v); });
  if (snap.cityCounts && Object.keys(snap.cityCounts).length) setBig_('cityCounts', JSON.stringify(snap.cityCounts));
  if (snap.germany && snap.built === '1.6' && snap.germany[1] === 200000) snap.germany[1] = ''; // the old starting figure, not typed by you
  [['GERMANY_INPUTS', snap.germany, GERMANY_INPUTS], ['GERMANY_FIGURES', snap.germanyFig, GERMANY_FIGURES]].forEach(([n, vals, rows]) => {
    const g = getRange_(n);
    if (g && vals && vals.length && vals.length <= rows.length) vals.forEach((v, i) => { if (v !== '' && v !== null) g.getCell(i + 1, 1).setValue(v); });
  });
  delBig_(APP.backupProp);
}
/** Products a newer version added, for a workbook built with an older one (and not on your list yet). */
function newProducts_(built, have) {
  const codes = have.map(r => String(r[0])), older = v => { const a = String(v).split('.').map(Number), b = String(built || '0').split('.').map(Number); return (b[0] - a[0] || b[1] - a[1]) < 0; };
  const add = [];
  Object.keys(PRODUCTS_ADDED).filter(older).forEach(v => PRODUCTS_ADDED[v].forEach(c => {
    if (codes.indexOf(c) < 0 && add.indexOf(c) < 0) add.push(c);
  }));
  return PRODUCTS.filter(p => add.indexOf(p[0]) >= 0);
}
function coerce_(v) { return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v; }
// Document properties hold at most about 9 KB per value: longer texts are split in parts.
function setBig_(key, text) {
  delBig_(key);
  const p = PropertiesService.getDocumentProperties(), n = Math.ceil(text.length / 8000) || 1;
  for (let i = 0; i < n; i++) p.setProperty(`${key}_${i}`, text.slice(i * 8000, (i + 1) * 8000));
  p.setProperty(`${key}_n`, String(n));
}
function getBig_(key) {
  const p = PropertiesService.getDocumentProperties(), n = Number(p.getProperty(`${key}_n`) || 0);
  let s = '';
  for (let i = 0; i < n; i++) s += p.getProperty(`${key}_${i}`) || '';
  return s;
}
function delBig_(key) {
  const p = PropertiesService.getDocumentProperties(), n = Number(p.getProperty(`${key}_n`) || 0);
  for (let i = 0; i < n; i++) p.deleteProperty(`${key}_${i}`);
  p.deleteProperty(`${key}_n`);
}

// ------------------------------------------------------------------ helpers
function resetSheet_(ss, name) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  for (let i = 0; i < 5; i++) { try { const g = sh.getRowGroup(2, 1); if (!g) break; g.remove(); } catch (e) { break; } }
  sh.getCharts().forEach(c => sh.removeChart(c));
  const all = sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns());
  all.breakApart();
  sh.clear();
  all.clearDataValidations();
  all.clearNote();
  sh.clearConditionalFormatRules();
  sh.setFrozenRows(0);
  sh.setHiddenGridlines(true);
  return sh;
}

/** The explanation box at the top of a tab. Rows 2.. can be hidden with the − on the left. */
function writeBanner_(sh, key) {
  const help = TAB_HELP[key], lines = bannerLines_(key), h = 1 + lines.length;
  sh.getRange(1, 1, h, Math.min(sh.getMaxColumns(), 14)).setBackground(APP.color.banner);
  const hint = '     ·  this box explains the tab – use − / + on the left to hide or show it';
  const big = SpreadsheetApp.newTextStyle().setBold(true).setFontSize(14).setForegroundColor(APP.color.bannerText).build();
  const small = SpreadsheetApp.newTextStyle().setItalic(true).setFontSize(9).setForegroundColor('#6b7280').build();
  sh.getRange(1, 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(help.title + hint)
    .setTextStyle(0, help.title.length, big).setTextStyle(help.title.length, help.title.length + hint.length, small).build())
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  sh.setRowHeight(1, 30);
  const lab = SpreadsheetApp.newTextStyle().setBold(true).setFontSize(9).setForegroundColor(APP.color.bannerText).build();
  const txt = SpreadsheetApp.newTextStyle().setFontSize(10).setForegroundColor('#202124').build();
  lines.forEach(([label, text], i) => {
    const lead = label ? label + ':  ' : '        ', full = lead + text;
    sh.getRange(2 + i, 1).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(full)
      .setTextStyle(0, lead.length, lab).setTextStyle(lead.length, full.length, txt).build())
      .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  });
  try {
    sh.setRowGroupControlPosition(SpreadsheetApp.GroupControlTogglePosition.BEFORE);
    sh.getRange(2, 1, lines.length, 1).shiftRowGroupDepth(1);
  } catch (e) { /* grouping is a convenience only */ }
  return h;
}
function header_(range, values) {
  range.setValues([values]).setFontWeight('bold').setBackground(APP.color.header).setFontColor(APP.color.headerText)
    .setVerticalAlignment('middle').setWrap(true);
}
function heading_(sh, row, text) {
  sh.getRange(row, 1).setValue(text).setFontSize(13).setFontWeight('bold').setFontColor(APP.color.title)
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
}
function note_(sh, row, col, text) {
  sh.getRange(row, col).setValue(text).setFontStyle('italic').setFontColor('#5f6b7a').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
}
function dropdown_(range, values) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(values.map(String), true).setAllowInvalid(false).build());
}
/** Green NOW SHOWING line: a formula that names the choice and counts what was found, or says why nothing was. */
function nowShowing_(range, formula) {
  range.setFormula(formula).setFontWeight('bold').setFontColor('#0d652d').setBackground('#e6f4ea')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
}
function steps_(sh, row, col, lines) {
  lines.forEach((t, i) => sh.getRange(row + i, col).setValue(t).setFontStyle('italic').setFontColor(APP.color.title)
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW));
}
function picker_(sh, row, label, values, name, help) {
  sh.getRange(row, 1).setValue(label).setFontWeight('bold').setHorizontalAlignment('right');
  const cell = sh.getRange(row, 2);
  dropdown_(cell, values);
  cell.setBackground(APP.color.input).setFontWeight('bold').setNote(help);
  SpreadsheetApp.getActive().setNamedRange(name, cell);
  return cell;
}
function table_(sh, row, col, head, rows, formats) {
  header_(sh.getRange(row, col, 1, head.length), head);
  if (rows.length) {
    sh.getRange(row + 1, col, rows.length, head.length).setValues(rows);
    (formats || []).forEach((f, j) => { if (f) sh.getRange(row + 1, col + j, rows.length, 1).setNumberFormat(f); });
  }
}
function ensureRows_(sh, n) { const max = sh.getMaxRows(); if (n > max) sh.insertRowsAfter(max, n - max); }
/** Google counts every grid cell, empty ones too, towards its 10 million cell limit: long tabs keep only what they use. */
function trimColumns_(sh, n) { const max = sh.getMaxColumns(); if (max > n) sh.deleteColumns(n + 1, max - n); }
function notify_(msg, asAlert) {
  try {
    if (asAlert) SpreadsheetApp.getUi().alert(msg);
    else SpreadsheetApp.getActive().toast(msg, APP.name, 8);
  } catch (e) { console.log(msg); /* running from a trigger: no screen */ }
}
function confirm_(msg) {
  try { const ui = SpreadsheetApp.getUi(); return ui.alert(APP.name, msg, ui.ButtonSet.YES_NO) === ui.Button.YES; } catch (e) { return true; }
}
function getRange_(name) { return SpreadsheetApp.getActive().getRangeByName(name); }
function getParam_(name) { const r = getRange_(name); if (!r) throw new Error(`Setting ${name} is missing. Run Update workbook.`); return r.getValue(); }
function setParam_(name, v) { const r = getRange_(name); if (r) r.setValue(v); }
function stamp_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm'); }
function year_() { const y = Number(getParam_('P_YEAR')); return y > 1990 && y < 2100 ? Math.round(y) : new Date().getFullYear() - 1; }
function minShops_() { return Math.max(MIN_SHOPS_FLOOR, Math.round(Number(getParam_('P_MIN_SHOPS')) || MIN_SHOPS_FLOOR)); }
function lang_() { const l = String(getParam_('P_LANG') || '').toLowerCase(); return /^de/.test(l) ? 'de' : /^fr/.test(l) ? 'fr' : 'en'; }
function num_(v) { const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.')); return isFinite(n) ? n : 0; }
function colLetter_(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
const FMT = {
  eur: '[>=1000000]€#,##0.0,,"M";[>=1000]€#,##0,"k";€#,##0',
  eurKg: '€#,##0.00', count: '#,##0', pct: '0.0%', pct0: '0%', usd: '[>=1000000000]$#,##0.0,,,"B";[>=1000000]$#,##0.0,,"M";$#,##0',
  eurB: '[>=1000000000]€#,##0.00,,,"B";[>=1000000]€#,##0.0,,"M";€#,##0', eur0: '€#,##0',
  rate: '#,##0.00', kg: '[>=1000000]#,##0.0,,"M kg";[>=1000]#,##0,"k kg";#,##0" kg"',
};

// ------------------------------------------------------------------ Settings, Products, Countries
function buildSettings_(ss) {
  const sh = resetSheet_(ss, APP.sheets.settings);
  writeBanner_(sh, 'settings');
  const T = top_('settings'), F = settingsFirst_();
  header_(sh.getRange(T, 1, 1, 3), ['Setting', 'Value', 'What it means']);
  sh.getRange(F, 1, PARAMS.length, 3).setValues(PARAMS.map(p => [p[1], p[2], p[3]]));
  PARAMS.forEach((p, i) => {
    const cell = sh.getRange(F + i, 2);
    ss.setNamedRange(p[0], cell);
    if (p[4]) cell.setBackground(APP.color.input).setFontWeight('bold');
    else cell.setFontColor('#5f6b7a').setFontStyle('italic');
  });
  dropdown_(getRange_('P_LANG'), ['English', 'Deutsch', 'Français']);
  getRange_('P_YEAR').setNumberFormat('0');
  [300, 330, 620].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(F, 2, PARAMS.length, 1).setWrap(true);
}

function buildProducts_(ss) { writeProducts_(ss, PRODUCTS); }
function writeProducts_(ss, rows) {
  const sh = resetSheet_(ss, APP.sheets.products);
  writeBanner_(sh, 'products');
  const T = top_('products');
  ensureRows_(sh, T + rows.length + 60);
  sh.getRange(T + 1, 1, rows.length + 50, 1).setNumberFormat('@');
  table_(sh, T, 1, ['Code (HS, 6 digits)', 'Short name (for charts)', 'What the code covers', 'Group', 'Include'],
    rows.map(r => [String(r[0]), r[1], r[2], r[3], r[4] === true || String(r[4]).toUpperCase() === 'TRUE']));
  sh.getRange(T + 1, 5, rows.length + 50, 1).insertCheckboxes();
  sh.getRange(T + 1, 1, rows.length + 50, 1).setBackground(APP.color.input);
  sh.setFrozenRows(T);
  [150, 200, 420, 160, 80].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
/** Included products (all when asked), with codes normalised to 6 digits. */
function readProducts_(all) {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.products);
  if (!sh) return PRODUCTS.map(p => ({ code: p[0], name: p[1], desc: p[2], group: p[3], include: p[4] }));
  const T = top_('products'), last = sh.getLastRow();
  if (last <= T) return [];
  return sh.getRange(T + 1, 1, last - T, 5).getValues()
    .filter(r => String(r[0]).replace(/\D/g, '') !== '')
    .map(r => ({ code: String(r[0]).replace(/\D/g, '').padStart(6, '0').slice(0, 6), name: String(r[1] || r[0]).trim(),
      desc: String(r[2] || ''), group: String(r[3] || 'Other'), include: r[4] === true || String(r[4]).toUpperCase() === 'TRUE' }))
    .filter(p => all || p.include);
}

function buildCountries_(ss) { writeCountries_(ss, COUNTRIES); }
function writeCountries_(ss, rows) {
  const sh = resetSheet_(ss, APP.sheets.countries);
  writeBanner_(sh, 'countries');
  const T = top_('countries');
  table_(sh, T, 1, ['Code (ISO2)', 'Code (ISO3)', 'Country', 'Region', 'Currency code', 'Currency'], rows);
  sh.getRange(T + 1, 3, rows.length, 1).setBackground(APP.color.input);
  sh.setFrozenRows(T);
  [90, 90, 220, 160, 110, 200].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
function readCountries_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.countries);
  let rows = COUNTRIES;
  if (sh && sh.getLastRow() > top_('countries')) rows = sh.getRange(top_('countries') + 1, 1, COUNTRIES.length, 6).getValues();
  return rows.filter(r => r[0]).map(r => ({ iso2: String(r[0]), iso3: String(r[1]), name: String(r[2]), region: String(r[3]), cur: String(r[4]), curName: String(r[5]) }));
}
function countriesRange_(col) { const F = top_('countries') + 1; return `Countries!$${col}$${F}:$${col}$${F + COUNTRIES.length - 1}`; }

// ------------------------------------------------------------------ Guide, Data_Sources, FAQ_Glossary
const TAB_MAP = [
  ['Guide', 'Explanation', 'Start here: steps, tab map, a 5-minute talk, short forms.'],
  ['Dashboard', 'Results', 'The key numbers and four charts on one page.'],
  ['Monthly_Report', 'Results', 'The one-page report for member shops (English, Deutsch or Français), and its PDF.'],
  ['Market_Size', 'Results', 'What African citizens spend on food and personal care a year (verified), by city and community; our share and the white spots.'],
  ['City_Potential', 'Results', 'How many small shops, supermarkets and restaurants each place can carry, next to the shops there today.'],
  ['Household_Reach', 'Results', 'An estimate of the wider circle: Africans who became German, partners, children, friends – and the market with them.'],
  ['Communities', 'Results', 'African citizens in Germany: by home country and year, by city or district, by state; students, new arrivals, new Germans.'],
  ['Imports', 'Results', 'Imports from Africa into the EU and Germany per product: value, quantity, price per kg, suppliers.'],
  ['Import_Prices', 'Results', 'Price per kg at the EU border: this year, last year, five years ago.'],
  ['Food_Prices', 'Results', 'How consumer prices in Germany change, by food group, and electricity.'],
  ['Germany_Market', 'Results', 'Eating out, bakeries, coffee shops and purchasing power in Germany; what one business can win in your town and the share it needs to cover its costs.'],
  ['Sales_Trends', 'Results', 'Are food shops and restaurants selling more? Euros and real volume, month by month.'],
  ['Openings_Closures', 'Results', 'New businesses and bankruptcies in trade and in restaurants, quarter by quarter.'],
  ['World_Food_Prices', 'Results', 'World prices of cereals, oils, sugar, meat and dairy (FAO): when to buy ahead together.'],
  ['Festival_Calendar', 'Results', 'The big days of our communities in the next 12 months: what sells more and when to stock up.'],
  ['Business_Costs', 'Results', 'Shops like ours next to supermarkets: margin, staff, rent and energy, what is left; the minimum wage to 2027.'],
  ['Home_Countries', 'Results', 'Currencies against the euro, inflation, money sent home and what the fees mean in euros.'],
  ['Money_Survey', 'Results', 'Our own survey: how customers send money home (shown from 30 answers).'],
  ['Survey_Poster', 'Results', 'The QR poster for the survey, to print.'],
  ['Network', 'Results', 'Averages from member shops, shown only with at least 5 shops. Private.'],
  ['Health_Check', 'Results', 'OK or CHECK for every part, and a full audit.'],
  ['Settings', 'Your inputs', 'Analysis year, chart credit, report language, Hub link, and the data status.'],
  ['Products', 'Your inputs', 'The products we follow, with their customs codes.'],
  ['Countries', 'Your inputs', 'The 54 African countries with codes, regions and currencies.'],
  ['Data_Sources', 'Explanation', 'Where every number comes from, and its limits.'],
  ['FAQ_Glossary', 'Explanation', 'Questions, problems and words explained.'],
  ['Raw_… and Net_…', 'Data', 'The downloaded data. Do not edit; the menu fills them.'],
];
const PICKERS = [
  ['Communities', 'A home country (yellow cell)', 'The green line names the country and its newest count; the chart title names it.'],
  ['Imports', 'A product (yellow cell)', 'The green line names the product and its EU imports; both charts name it.'],
  ['Home_Countries', 'A country (yellow cell)', 'The green line names the country and its currency; the chart names it.'],
  ['Network', 'A shop reference (yellow cell)', 'The green line names the shop and how many shops it is compared with.'],
];
const TALK = [
  '1. (Dashboard) "This sheet collects free official data about our market and turns it into simple charts."',
  '2. (Market_Size and Household_Reach) "African citizens spend this much a year on food and care – that is the figure we can prove. With families and friends it is more, and here are our assumptions."',
  '2a. (City_Potential) "This city spends enough in African shops for about this many shops, or this many supermarkets. Today there are more small shops than that – together we can buy better, and later run one bigger shop."',
  '2a+. (Germany_Market) "Germans spend €88.6 billion a year on eating out. In our town that is this much. We only need this small share to cover our costs – that is this many customers a day."',
  '2b. (Communities) "Here is where our customers live and which communities grow. That tells us where to open and what to stock."',
  '3. (Imports) "This is what Europe buys from Africa of our products. Most of it comes through Dutch, Belgian and French ports."',
  '4. (Import_Prices and Food_Prices) "Here we see when prices rise at the border and in German shops, before our wholesaler tells us."',
  '4a. (Sales_Trends, Openings_Closures) "Shops take in more euros, but people do not buy more – and more shops go bankrupt than in 2021. Alone it is hard."',
  '4b. (World_Food_Prices, Festival_Calendar) "World prices of oil and rice are rising, and Ramadan and Christmas are coming: let us order together now."',
  '5. (Home_Countries) "The euro now buys much more in many of our home countries: buying direct can pay off. And sending money home is expensive – a chance for our shops."',
  '6. (Network) "And this part nobody else has: what sells and what margin is normal in shops like ours. It grows with every shop that joins."',
  '7. (Monthly_Report) "Every member gets this page each month, and can ask us one question a month. That is your own advisory team."',
];
function buildGuide_(ss) {
  const sh = resetSheet_(ss, APP.sheets.guide);
  writeBanner_(sh, 'guide');
  let r = top_('guide');
  heading_(sh, r, 'Start in 5 steps'); r++;
  steps_(sh, r, 1, [
    `1. Menu ${APP.menu} › Quick start. The tabs are built and SAMPLE (made-up) data is loaded so you can look around.`,
    `2. Menu ${APP.menu} › Get the real data (free, about 1 minute). Every source is free; no key or account is needed.`,
    '3. Look at Health_Check: every row should say OK (or INFO).',
    `4. If you run the AfroKauf Hub: paste its link on Settings, then menu ${APP.menu} › Load network figures from the Hub.`,
    `5. Each month: menu ${APP.menu} › Make the monthly report PDF, read it, and send it to the member shops. Or switch on Monthly auto-refresh.`,
  ]);
  r += 6;
  heading_(sh, r, 'What each tab shows'); r++;
  table_(sh, r, 1, ['Tab', 'Type', 'What it shows'], TAB_MAP); r += TAB_MAP.length + 2;
  heading_(sh, r, 'Where you pick something, and how you know it worked'); r++;
  table_(sh, r, 1, ['Tab', 'You pick', 'What confirms it'], PICKERS); r += PICKERS.length + 2;
  heading_(sh, r, 'A 5-minute talk you can give'); r++;
  steps_(sh, r, 1, TALK); r += TALK.length + 1;
  heading_(sh, r, 'Short forms'); r++;
  table_(sh, r, 1, ['Short form', 'Full name', ''], ABBREVIATIONS.map(a => [a[0], a[1], ''])); r += ABBREVIATIONS.length + 2;
  note_(sh, r, 1, `Code version ${APP.version}. Built ${stamp_()}.`);
  [220, 260, 640].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

const SOURCES = [
  ['Citizens in Germany by home country', 'Eurostat, from the German statistics office (foreigners register)', 'People with the citizenship of each African country living in Germany, on 1 January', 'Yearly', 'Only foreign citizens: Germans of African origin and people with two passports including German are not counted.', 'ec.europa.eu/eurostat (dataset migr_pop1ctz)'],
  ['African citizens per city and district', 'Eurostat, from the German Census 2022 (Zensus)', 'Residents with an African citizenship in each of the about 400 districts and cities', 'Once (census day 15 May 2022)', 'A snapshot: newer arrivals are missing. Only all of Africa together per district, not per country.', 'ec.europa.eu/eurostat (dataset cens_21ctzha_r3)'],
  ['Imports from Africa', 'Eurostat Comext (EU customs data)', 'Value in euros and weight in kg of goods from each African country, per customs code', 'Monthly, about 2 months late', 'Value at the EU border, before duties, transport inland and trade margins. Goods are counted in the EU country where they enter.', 'ec.europa.eu/eurostat/comext (dataset DS-045409)'],
  ['Consumer prices in Germany', 'Eurostat (Harmonised Index of Consumer Prices, ECOICOP 2)', 'Change in average shop prices compared with the same month a year before', 'Monthly, about 2 weeks late', 'Average of all German shops, not African shops. Some small groups move a lot.', 'ec.europa.eu/eurostat (dataset prc_hicp_minr)'],
  ['Exchange rates', 'World Bank (World Development Indicators)', 'Local currency per US dollar, yearly average; per euro worked out with the euro area rate', 'Yearly', 'A yearly average hides big moves within the year.', 'data.worldbank.org (PA.NUS.FCRF)'],
  ['Money sent home and its cost', 'World Bank (remittances data, Remittance Prices Worldwide)', 'Money received from people abroad; average cost of sending 200 US dollars', 'Yearly', 'All senders worldwide, not only from Germany (except the Germany sending cost).', 'data.worldbank.org (BX.TRF.PWKR.CD.DT, SI.RMT.COST.IB.ZS, SI.RMT.COST.OB.ZS)'],
  ['Inflation in home countries', 'IMF World Economic Outlook', 'Change in consumer prices; this year and next year are IMF estimates', 'Twice a year (April, October)', 'Estimates change when the IMF updates them.', 'imf.org/external/datamapper (PCPIPCH)'],
  ['What households spend', 'Eurostat (national accounts, household final consumption by purpose)', 'Spending on food and drinks (CP011), personal care (CP121) and eating out (CP111, restaurants and cafés) in Germany; divided by the population (demo_gind) = per person', 'Yearly, about 2 years late', 'An average for all residents. Raised to today with the yearly food and care price index (prc_hicp_aind).', 'ec.europa.eu/eurostat (nama_10_co3_p3, demo_gind, prc_hicp_aind)'],
  ['Shop costs and margins', 'Eurostat structural business statistics', 'Number of businesses, sales, purchases, staff costs, what is left over – for other food shops (NACE 47.29) and supermarkets (47.11)', 'Yearly, about 2 years late', 'NACE 47.29 also includes organic shops and delicatessens. Owner-run shops: the owner\'s own pay is in "left over".', 'ec.europa.eu/eurostat (sbs_ovw_act)'],
  ['Minimum wage', 'German law (Mindestlohngesetz, Mindestlohnkommission)', 'The legal minimum wage per hour: €12.41 (2024), €12.82 (2025), €13.90 (2026), €14.60 (2027)', 'Every two years', 'Written into the code: update it when a new rise is decided.', 'bundesregierung.de, mindestlohn-kommission.de'],
  ['Hair and wigs imported into Germany', 'Eurostat Comext (EU customs data)', 'Value and weight of wigs, extensions, braiding hair and human hair (HS 6703, 6704) that Germany imports, from every country', 'Monthly, about 2 months late', 'Border price, for all buyers (also medical wigs, hairdressers, carnival). Most comes from China and Indonesia.', 'ec.europa.eu/eurostat/comext (DS-045409)'],
  ['African women and girls in Germany', 'Eurostat migr_pop1ctz', 'Women and girls with the citizenship of an African country, 1 January', 'Yearly', 'Women and girls who became German are not in it.', 'ec.europa.eu/eurostat (migr_pop1ctz)'],
  ['African students in Germany', 'Eurostat (UNESCO-OECD-Eurostat education data)', 'Students from each African country at German universities (bachelor to doctorate)', 'Yearly, about 2 years late', 'Only students who came to Germany to study.', 'ec.europa.eu/eurostat (educ_uoe_mobs02)'],
  ['New arrivals', 'Eurostat asylum statistics', 'First-time asylum applications in Germany by citizenship', 'Yearly (monthly also exists)', 'Not everyone stays; people who come for work or family are not in it.', 'ec.europa.eu/eurostat (migr_asyappctza)'],
  ['Africans who became German', 'Eurostat citizenship statistics', 'People who changed an African citizenship for German, per year', 'Yearly, about 1 year late', 'The sheet adds up the last 20 years. Their children are not counted.', 'ec.europa.eu/eurostat (migr_acq)'],
  ['How customers send money home', 'AfroKauf money survey (Google Form, QR poster in member shops)', 'Where people send money, how often, how much, and how (app, agent, bank, mobile money, by hand)', 'Whenever someone answers', 'Not a sample of the whole community: only people who answer in our shops. Shown from 30 answers.', 'The Survey_Responses tab'],
  ['Eating out in Germany', 'BdS (Bundesverband der Systemgastronomie), from Circana CREST', 'What people spend in restaurants, cafés, snack bars, bakery snacks and canteens: €88.6 billion in 2025; chains €36 billion (41%)', 'Yearly', 'The independent part (59%) is worked out, not published. Visits stayed flat in 2025.', 'bundesverband-systemgastronomie.de (Branchendaten)'],
  ['Craft bakeries', 'Zentralverband des Deutschen Bäckerhandwerks', 'Sales of craft bakeries (€18.14 billion in 2025, +1.3%) and the number of businesses (8,659, −2.8%)', 'Yearly', 'Bread from supermarkets and big industrial bakeries is not in it.', 'baeckerhandwerk.de; reported by handwerksblatt.de, deutsche-handwerks-zeitung.de'],
  ['Purchasing power', 'NIQ (NielsenIQ, formerly GfK) Kaufkraft 2026', 'What people have to spend a year after tax and social charges: €31,193 per person (+5%), €2,607 billion in all; per state and town (index, Germany = 100)', 'Yearly (December)', 'It is income to spend, not spending: rent, insurance and savings come out of it. Town figures: NIQ, GfK or the local IHK.', 'nielseniq.com (press release Kaufkraft 2026)'],
  ['Coffee shops and cafés', 'AfroKauf estimate', 'Part of eating out spent in coffee shops and cafés (8%)', 'When we find a better figure', 'No reliable public figure exists for cafés alone. Shown in yellow so you can change it.', 'The Germany_Market tab, part 2'],
  ['Sales of food shops and restaurants', 'Eurostat short-term business statistics', 'Monthly sales of food shops (NACE 47 food) in euros and in volume (prices taken out), and of food and drink service (NACE 56); index 2021 = 100', 'Monthly, about 6 weeks late', 'All food shops in Germany, supermarkets included, not only African shops.', 'ec.europa.eu/eurostat (sts_trtu_m, sts_setu_m)'],
  ['New businesses and bankruptcies', 'Eurostat short-term business statistics', 'Registrations of new businesses and bankruptcy declarations in trade (G), accommodation and food service (I) and all businesses; index 2021 = 100', 'Quarterly', 'An index, not a number of businesses. Trade includes car dealers and wholesale.', 'ec.europa.eu/eurostat (sts_rb_q)'],
  ['World food prices', 'FAO (Food and Agriculture Organization of the United Nations)', 'FAO Food Price Index: world prices of cereals, vegetable oils, sugar, meat and dairy; 2014–2016 = 100', 'Monthly, early in the month', 'World prices in US dollars. Fish, cassava, yams and plantain are not in it.', 'fao.org/worldfoodsituation/foodpricesindex (CSV: food_price_indices_data.csv)'],
  ['Festival calendar', 'Worked out in the sheet', 'Christian and Orthodox Easter by the church rules, Ramadan and the Eids by the Umm al-Qura calendar, fixed feasts and national days', 'Every Compute', 'Ramadan and the Eids can move by one day with the moon sighting.', 'The Festival_Calendar tab'],
  ['Network figures', 'AfroKauf Hub (member shops that agree to share)', 'Each shop\'s daily summary: sales, margin, stock, categories, zones', 'Daily', 'Shown only when at least 5 shops are in a group. Private: never share shop references.', 'Your AfroKauf Hub sheet'],
];
function buildSources_(ss) {
  const sh = resetSheet_(ss, APP.sheets.sources);
  writeBanner_(sh, 'sources');
  const T = top_('sources');
  table_(sh, T, 1, ['What', 'Who publishes it', 'What it measures', 'How often', 'Limits', 'Where to find it'], SOURCES);
  sh.getRange(T + 1, 1, SOURCES.length, 6).setWrap(true).setVerticalAlignment('top');
  [200, 220, 300, 130, 340, 260].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

const FAQ = [
  ['Why do some numbers say SAMPLE?', 'Quick start loads made-up numbers so you can learn the tool. Run "Get the real data (free)" before you show anything.'],
  ['Why is the Germany import figure so small?', 'Most African food enters the EU through ports in the Netherlands, Belgium or France and is counted there. It then reaches German wholesalers from inside the EU. The EU figure shows the real supply.'],
  ['Why are Germans of African origin not counted?', 'The statistics count citizenship. A Nigerian who became German counts as German. So the real community, and your customer base, is bigger than these numbers.'],
  ['Why does the Network tab say "not enough shops"?', 'Network figures show only when at least 5 shops share data, so nobody can work out one shop\'s figures. Invite more shops to share through the Shop Manager.'],
  ['Can I send the Network tab to shops?', 'No. Send the monthly report: it only has network averages. The shop comparison is for advising that one shop.'],
  ['A download failed. What now?', 'The old data stays. Settings shows which source failed. Try again later: the statistics websites are sometimes busy.'],
  ['"Exceeded maximum execution time" – what now?', 'Google stops any script after 6 minutes. Nothing is lost: the job goes on by itself within about 8 minutes, from the step where it stopped. Do not start it again; watch Settings › "Workbook update status" until it says Done. From version 1.9 the jobs pause by themselves before the limit, so this message should not come back.'],
  ['A chart looks empty or old.', `Menu ${APP.menu} › Charts: redraw charts. If it stays empty, run Compute.`],
  ['How often should I refresh?', 'Once a month is enough. Switch on Monthly auto-refresh, or run "Get the real data" before you make the report.'],
  ['Is the money survey private?', 'Yes. It asks no name, no email and no phone number. Results show only from 30 answers and only as totals. Keep the Survey_Responses tab to yourself.'],
  ['Can a shop send money for customers?', 'Only as the agent of a licensed money-transfer company (licensed by BaFin or in the EU). Sending money for others without a licence is a crime in Germany.'],
  ['How big is our market?', 'Market_Size: African citizens × what one person in Germany spends on food and personal care. Both are official figures, so this is our verified number. Household_Reach adds an estimate for families and friends – always say which one you show.'],
  ['How many shops can a city carry?', 'City_Potential: the money a place spends in African shops (market × the yellow share) ÷ the sales one shop needs. Compare with the shops you count there: many more shops than it carries = they share too little money, so buy together and later merge.'],
  ['Why is Household_Reach only an estimate?', 'No official figure counts partners, children or friends of Africans by country. Only the new German citizens are counted (the sheet adds up the last 20 years). The yellow cells are our assumptions: change them when you know better.'],
  ['How much of the market can one business win?', 'Germany_Market: put in your town, the people living there, its purchasing-power index and your business. The tab shows the local market, what each share brings, and the share you need to cover your costs. Most single businesses win well under 1–2%.'],
  ['Why is there no exact figure for coffee shops or snack bars?', 'Statistics count "eating out" as a whole. No one publishes reliable sales figures for cafés or snack bars alone, so the sheet uses our estimates (8% and 15% of eating out). They are yellow: change them when you find better.'],
  ['Which business types can I pick on Germany_Market?', 'Restaurant, Snack bar or takeaway (Imbiss), Coffee shop, Bakery-café, Food shop (groceries) and Hair and beauty (shop or salon). Food shop and Hair and beauty use the Eurostat spending per person that the sheet downloads, so run Get the real data first.'],
  ['What is purchasing power?', 'The money people have left to spend in a year after tax and social charges (NIQ: €31,193 per person in 2026). Rent, insurance and savings also come out of it, so it is not what people spend in shops.'],
  ['Why do world food prices matter for a small shop?', 'World_Food_Prices: rice, palm oil, sugar and milk powder are bought on the world market. When the FAO index of a group rises fast, wholesalers raise their prices a few months later. Buy those products ahead, together.'],
  ['Why does Sales_Trends show euros and volume?', 'Euros include price rises; volume takes them out. Euros up and volume flat means people pay more but do not buy more.'],
  ['Are the festival dates exact?', 'Christmas, Easter and the national days are exact. Ramadan and the Eids follow the moon and can move by one day. Press Compute to update the days to go.'],
  ['Is this tax or legal advice?', 'No. These are market figures. For tax and legal questions, AfroKauf connects members with licensed tax advisers (Steuerberater) and lawyers.'],
];
const GLOSSARY = [
  ['Median', 'The middle value: half the shops are above it, half below. Unlike an average, one very big shop does not pull it up.'],
  ['Lower quarter / best quarter', 'A quarter of the shops are below the lower quarter; a quarter are above the best quarter.'],
  ['Margin %', 'What is left of a sale after paying for the goods, in % of the sale. Rent, wages and electricity are not yet paid from it.'],
  ['Price at the border (€ per kg)', 'Import value divided by weight: what the goods cost when they arrive in the EU, before transport inland, the wholesaler and VAT.'],
  ['Inflation', 'How much prices rose compared with a year before. 3 % means what cost €100 now costs €103.'],
  ['Remittances', 'Money that people abroad send to family and friends at home.'],
  ['Census', 'A count of everyone living in the country on one day. Germany\'s last census day was 15 May 2022.'],
  ['District', 'A city with its own district status (kreisfreie Stadt) or a rural district (Landkreis). Germany has about 400.'],
  ['Analysis year', 'The calendar year the trade and currency figures refer to. Set on Settings.'],
  ['Market size', 'What a group of people spends in a year on the things we sell. Here: food, drinks and personal care.'],
  ['Market share', 'The part of the market that our member shops sell. 1% of €2 billion = €20 million.'],
  ['White spot', 'A city or district with many African citizens and no member shop: where to find the next member.'],
  ['Gross margin', 'Sales minus what the goods cost, in % of sales. Rent, staff and energy are paid from it.'],
  ['Purchasing power (Kaufkraft)', 'What people have to spend in a year after tax and social charges. Index 100 = the German average; 110 = 10% more.'],
  ['Break-even share', 'The market share at which your sales just cover your costs. Below it you lose money, above it you make money.'],
  ['Chains (Systemgastronomie)', 'Restaurant and café brands with many branches, such as burger, coffee or bakery chains. They take about 41% of eating out in Germany.'],
  ['Index (2021 = 100)', 'A number that shows change: 110 means 10% more than the average of 2021, 90 means 10% less.'],
  ['Volume of sales', 'Sales with price rises taken out: what people really buy.'],
  ['Customs code (HS)', 'The world list of product codes used at every border. 6 digits name a product.'],
];
function buildFaq_(ss) {
  const sh = resetSheet_(ss, APP.sheets.faq);
  writeBanner_(sh, 'faq');
  let r = top_('faq');
  heading_(sh, r, 'Questions and problems'); r++;
  table_(sh, r, 1, ['Question', 'Answer'], FAQ); r += FAQ.length + 2;
  heading_(sh, r, 'Words explained'); r++;
  table_(sh, r, 1, ['Word', 'Meaning'], GLOSSARY);
  sh.getRange(top_('faq'), 1, r + GLOSSARY.length - top_('faq') + 1, 2).setWrap(true).setVerticalAlignment('top');
  [320, 760].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

// ------------------------------------------------------------------ writing and reading the data tabs
function writeRaw_(key, rows) {
  const ss = SpreadsheetApp.getActive(), sh = dataSheet_(ss, key, true), cols = RAW_COLS[key];
  ensureRows_(sh, DATA_FIRST + rows.length + 5);
  const textCol = { rawImports: 7, rawFood: 1, netShops: 3, rawTrend: 4 }[key];
  if (textCol && rows.length) sh.getRange(DATA_FIRST, textCol, rows.length, 1).setNumberFormat('@');
  if (rows.length) sh.getRange(DATA_FIRST, 1, rows.length, cols).setValues(rows);
  const f = { rawPop: [null, null, null, FMT.count], rawCensus: [null, null, null, FMT.count, FMT.count],
    rawImports: [null, null, null, FMT.count, FMT.count], rawFood: [null, null, null, FMT.pct],
    netShops: [null, null, null, FMT.count, FMT.count, FMT.count, FMT.pct] }[key];
  if (f && rows.length) f.forEach((x, j) => { if (x) sh.getRange(DATA_FIRST, j + 1, rows.length, 1).setNumberFormat(x); });
}
function readRaw_(key) {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets[key]);
  if (!sh) return [];
  const last = sh.getLastRow();
  if (last < DATA_FIRST) return [];
  return sh.getRange(DATA_FIRST, 1, last - DATA_FIRST + 1, RAW_COLS[key]).getValues().filter(r => r[0] !== '' && r[0] !== null);
}

// ------------------------------------------------------------------ SAMPLE data (made up, with a realistic shape)
function mulberry32_(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SAMPLE_POP = { MA: 85000, ER: 75000, NG: 70000, GH: 50000, EG: 45000, SO: 40000, TN: 40000, CM: 25000, DZ: 25000, ET: 25000,
  GN: 25000, KE: 15000, TG: 15000, GM: 15000, SN: 10000, CD: 10000, CI: 8000, SL: 7000, SD: 9000, LY: 6000 };
const SAMPLE_TRADE = { // product: [EU imports from Africa (€) in the analysis year, € per kg, Africa's share of EU imports from outside the EU, suppliers]
  '071430': [18e6, 1.1, 0.9, ['GH', 'NG', 'CI', 'TG', 'BJ']], '071410': [1.1e6, 0.8, 0.3, ['CM', 'GH', 'NG', 'CI', 'UG']],
  '071440': [2.6e6, 0.6, 0.6, ['GH', 'CM', 'NG', 'CI']], '080310': [9e6, 0.52, 0.2, ['CM', 'GH', 'CI', 'NG', 'UG']],
  '110620': [10e6, 1.6, 0.5, ['GH', 'NG', 'TG', 'BJ', 'CM']], '110630': [5.6e6, 3.5, 0.4, ['GH', 'NG', 'CI', 'CM']],
  '151110': [76e6, 1.16, 0.1, ['CI', 'GH', 'NG', 'CM', 'CD']], '120242': [17e6, 2.3, 0.1, ['SN', 'GM', 'MW', 'ZA', 'EG']],
  '120770': [5.7e6, 3.8, 0.7, ['NG', 'GH', 'CM', 'SD']], '120740': [109e6, 1.7, 0.6, ['NG', 'ET', 'SD', 'BF', 'TZ', 'UG']],
  '080132': [275e6, 6, 0.4, ['CI', 'TZ', 'MZ', 'NG', 'GH', 'BJ']], '071335': [0.8e6, 1.3, 0.5, ['NG', 'BF', 'NE', 'GH']],
  '090421': [16e6, 2.5, 0.3, ['ET', 'EG', 'MA', 'TN', 'ZA']], '091011': [2.6e6, 4, 0.05, ['NG', 'ET', 'CI', 'CM']],
  '030549': [0.26e6, 11, 0.2, ['GH', 'NG', 'SN', 'MA']], '030559': [0.65e6, 7, 0.3, ['NG', 'GH', 'SN', 'UG', 'TZ']],
  '670419': [15.6e6, 8.4, 0.1, ['NG', 'GH', 'KE', 'ZA']], '670420': [0.8e6, 21, 0.05, ['NG', 'GH', 'KE']],
  '670411': [0.3e6, 12, 0.02, ['NG', 'GH']], '670490': [0.1e6, 15, 0.02, ['NG', 'KE']], '670300': [0.05e6, 30, 0.01, ['NG', 'GH']],
};
const SAMPLE_FOOD = { TOTAL: [2.2, 0.4], CP011: [2.5, 0.8], CP01111: [1.5, 1.5], CP011224: [3, 2], CP01131: [2.8, 2], CP01132: [1.5, 5],
  CP01151: [-1, 8], CP01161: [3, 4], CP01175: [0, 10], CP01176: [2, 2], CP01193: [3, 1.5], CP01194: [2.5, 2], CP0126: [4, 2], CP0451: [-3, 4] };
const SAMPLE_FX = { NG: [300, 0.22], GH: [5.2, 0.18], KE: [102, 0.05], ET: [29, 0.25], EG: [16, 0.15], MA: [9.6, 0.01], TN: [2.9, 0.02],
  DZ: [119, 0.02], ZA: [14.5, 0.04], UG: [3700, 0.01], TZ: [2300, 0.02], SD: [45, 0.5], SL: [9, 0.15], GM: [50, 0.06], GN: [9200, 0.01] };
const SAMPLE_CITIES = [['DE300', 'Berlin', 30000], ['DE600', 'Hamburg', 18600], ['DE212', 'München', 15100], ['DE712', 'Frankfurt am Main', 14400],
  ['DE501', 'Bremen', 11700], ['DEA23', 'Köln', 10200], ['DEA52', 'Dortmund', 9300], ['DEA11', 'Düsseldorf', 8900], ['DE929', 'Region Hannover', 8800],
  ['DEA2D', 'Städteregion Aachen', 6900], ['DEA13', 'Essen', 6500], ['DE111', 'Stuttgart', 6200], ['DEA1A', 'Wuppertal', 5000],
  ['DEA22', 'Bonn', 4600], ['DEA12', 'Duisburg', 4400]];
const SAMPLE_CATS = ['Flour and grains', 'Oils and spices', 'Fish and meat', 'Fresh produce', 'Frozen food', 'Drinks', 'Hair and beauty', 'Household'];
const SAMPLE_ZONES = [['Entrance', 2], ['Fresh produce', 4], ['Freezers', 3], ['Dry goods', 8], ['Hair and beauty', 3], ['By the till', 1]];

function loadSampleData() { requireBuilt_(); startBuild_('sample'); }
function loadSample_() {
  const Y = year_(), rnd = mulberry32_(20261222), S = 'SAMPLE (made up)', C = readCountries_();
  const name = {}; C.forEach(c => { name[c.iso2] = c.name; });
  // Population: 54 countries, the analysis year and 10 years before
  const pop = [];
  C.forEach(c => {
    const base = SAMPLE_POP[c.iso2] || Math.round(300 + rnd() * 4000), g = 0.01 + rnd() * 0.06;
    for (let y = Y - YEARS_BACK; y <= Y; y++) pop.push([y, c.iso2, c.name, Math.round(base * Math.pow(1 + g, y - Y)), S]);
  });
  writeRaw_('rawPop', pop);
  // Census: 15 big cities and 25 made-up districts
  const cen = SAMPLE_CITIES.map(c => [c[0], c[1], STATES[c[0].slice(0, 3)], c[2], Math.round(c[2] * (40 + rnd() * 60)), S]);
  for (let i = 1; i <= 25; i++) {
    const st = Object.keys(STATES)[i % 16], a = Math.round(200 + rnd() * 3000);
    cen.push([`${st}S${i}`, `Sample district ${i}`, STATES[st], a, Math.round(a * (60 + rnd() * 140)), S]);
  }
  writeRaw_('rawCensus', cen);
  // Imports: EU and Germany from the main suppliers, plus all countries outside the EU
  const imp = [];
  readProducts_(true).forEach(p => {
    const t = SAMPLE_TRADE[p.code] || [1e6 + rnd() * 5e6, 1 + rnd() * 5, 0.3, ['NG', 'GH', 'CM']];
    const trend = 0.03 + rnd() * 0.08, priceTrend = 0.01 + rnd() * 0.05;
    for (let y = Y - YEARS_BACK; y <= Y; y++) {
      const f = Math.pow(1 + trend, y - Y) * (0.9 + rnd() * 0.2), price = t[1] * Math.pow(1 + priceTrend, y - Y) * (0.92 + rnd() * 0.16);
      let left = 1, euTotal = 0;
      t[3].forEach((iso, k) => {
        const share = k === t[3].length - 1 ? left : left * (0.45 + rnd() * 0.2);
        left -= share;
        const v = Math.round(t[0] * f * share), pr = price * (0.9 + rnd() * 0.2);
        euTotal += v;
        imp.push([y, 'EU', name[iso] || iso, v, Math.round(v / pr), iso, 'HS' + p.code, S]);
        const de = Math.round(v * (0.03 + rnd() * 0.1));
        if (de > 0) imp.push([y, 'DE', name[iso] || iso, de, Math.round(de / pr), iso, 'HS' + p.code, S]);
      });
      const ext = Math.round(euTotal / t[2]);
      imp.push([y, 'EU', 'Outside the EU (all)', ext, Math.round(ext / (price * 1.1)), 'EXT', 'HS' + p.code, S]);
    }
  });
  writeRaw_('rawImports', imp);
  // Consumer prices: 36 months up to last month
  const food = [], now = new Date();
  for (let k = 35; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth() - 1 - k, 1), m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    FOOD_GROUPS.forEach(([code, label]) => {
      const s = SAMPLE_FOOD[code] || [2, 2];
      food.push([m, code, label, Math.round((s[0] + s[1] * Math.sin((35 - k) / 5 + code.length) + (rnd() - 0.5)) * 10) / 1000, S]);
    });
  }
  writeRaw_('rawFood', food);
  // Home countries: currency per euro, money sent home, its cost, inflation
  const home = [];
  C.forEach(c => {
    const fx = SAMPLE_FX[c.iso2] || [10 + rnd() * 2000, rnd() * 0.12], peg = c.cur === 'XOF' || c.cur === 'XAF';
    const remit = (SAMPLE_POP[c.iso2] || 2000) * (8000 + rnd() * 30000), cost = 3 + rnd() * 8;
    for (let y = Y - 6; y <= Y; y++) {
      const eurRate = peg ? 655.957 : fx[0] * Math.pow(1 + fx[1], y - (Y - 6)) / 0.9;
      home.push([c.iso3, c.name, 'FX_EUR', y, Math.round(eurRate * 100) / 100, S]);
      home.push([c.iso3, c.name, 'REMIT', y, Math.round(remit * Math.pow(1.05, y - Y)), S]);
      home.push([c.iso3, c.name, 'COST_IN', y, Math.round((cost + (Y - y) * 0.3) * 100) / 100, S]);
    }
    for (let y = Y - 6; y <= Y + 1; y++) home.push([c.iso3, c.name, 'INFL', y, Math.round((2 + fx[1] * 60 + rnd() * 4) * 10) / 1000, S]);
  });
  for (let y = Y - 6; y <= Y; y++) home.push(['DEU', 'Germany', 'COST_DE', y, Math.round((6.5 - (y - Y + 6) * 0.3) * 100) / 100, S]);
  writeRaw_('rawHome', home);
  // Network: 8 made-up shops
  const shops = [], cats = [], zones = [], cities = ['Berlin', 'Hamburg', 'Köln', 'Frankfurt am Main', 'München', 'Dortmund', 'Bremen', 'Essen'];
  for (let i = 1; i <= 8; i++) {
    const ref = `SAMPLE-${String(i).padStart(2, '0')}`, sales = Math.round(9000 + rnd() * 30000);
    shops.push([ref, cities[i - 1], Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd'), Math.round(250 + rnd() * 500),
      Math.round(sales * (1 + rnd())), sales, Math.round((0.22 + rnd() * 0.16) * 1000) / 1000, Math.round(rnd() * 12), Math.round(rnd() * 30), Math.round(rnd() * 25), S]);
    SAMPLE_CATS.forEach((cat, k) => {
      if (k === 7 && i % 3 === 0) return;
      const s = Math.round(sales * (0.25 - k * 0.025) * (0.7 + rnd() * 0.6));
      cats.push([ref, cat, Math.round(20 + rnd() * 80), s, Math.round(s * (0.18 + k * 0.025 + rnd() * 0.08)), S]);
    });
    SAMPLE_ZONES.forEach(([z, m]) => zones.push([ref, z, m, Math.round(sales * m / 21 * (0.6 + rnd() * 0.8)), S]));
  }
  writeRaw_('netShops', shops); writeRaw_('netCats', cats); writeRaw_('netZones', zones);
  // Economy: household spending, yearly prices, business statistics, students, new arrivals, new German citizens
  const econ = [], sbs = { [SBS_SHOPS]: [9500, 5800, 4150, 3100, 2550, 930, 760, 175, 12.5, 6, 31500, 29.5, 110],
    [SBS_SUPER]: [25000, 270000, 227000, 192000, 68000, 31700, 26000, 5600, 4.9, 41, 718000, 44, 258] };
  for (let y = Y - 6; y <= Y; y++) {
    const k = Math.pow(1.04, y - Y);
    if (y <= Y - 2) econ.push(['SPEND', 'CP011', 'Food and non-alcoholic beverages', y, Math.round(200000 * k), S], ['SPEND', 'CP121', 'Personal care', y, Math.round(42000 * k), S], ['SPEND', 'CP111', 'Catering services', y, Math.round(120000 * k), S],
      ['POPDE', 'DE', 'Germany, average population', y, 83200000, S]);
    econ.push(['PRICE', 'CP011', 'Food and non-alcoholic beverages', y, Math.round(1500 * k) / 10, S], ['PRICE', 'CP121', 'Personal care', y, Math.round(1300 * k) / 10, S], ['PRICE', 'CP111', 'Catering services', y, Math.round(1450 * k) / 10, S]);
    if (y <= Y - 1) Object.keys(sbs).forEach(nace => SBS_INDIC.forEach((ind, j) => {
      const v = sbs[nace][j] * (j === 0 ? Math.pow(1.03, Y - 1 - y) : [8, 9, 11, 12].indexOf(j) >= 0 ? 1 : Math.pow(1.03, y - Y + 1)) * (0.97 + rnd() * 0.06);
      econ.push(['SBS', `${nace}|${ind}`, ind, y, Math.round(v * 100) / 100, S]);
    }));
  }
  C.forEach(c => {
    const base = SAMPLE_POP[c.iso2] || 1000;
    econ.push(['STUD', c.iso2, c.name, Y - 2, Math.round(base * (0.02 + rnd() * 0.08)), S], ['ASYL', c.iso2, c.name, Y, Math.round(base * rnd() * 0.04), S]);
    for (let y = Y - 10; y <= Y - 1; y++) econ.push(['NATUR', c.iso2, c.name, y, Math.round(base * (0.01 + rnd() * 0.02)), S]);
  });
  const SH = 'SAMPLE data, not real';
  C.forEach(c => econ.push(['WOMEN', c.iso2, c.name, Y, Math.round((SAMPLE_POP[c.iso2] || 1000) * (0.38 + rnd() * 0.1)), SH]));
  for (let y = Y - 4; y <= Y; y++) {
    const k = Math.pow(1.03, y - Y), cn = 50e6 * k, id = 25e6 * k, ext = 100e6 * k, intra = 20e6 * k;
    [['WORLD', 'All countries', ext + intra], ['EXT_EU27_2020', 'Outside the EU', ext], ['INT_EU27_2020', 'EU countries', intra], ['CN', 'China', cn], ['ID', 'Indonesia', id],
      ['BD', 'Bangladesh', 6e6 * k], ['AT', 'Austria', 5e6 * k], ['NG', 'Nigeria', 0.05e6], ['GH', 'Ghana', 0.02e6]].forEach(([code, nm, v]) => econ.push(['HAIR', 'ALL|' + code, nm, y, Math.round(v), SH]));
    econ.push(['HAIRKG', 'ALL|EXT_EU27_2020', 'Outside the EU', y, Math.round(ext / 60), SH]);
  }
  writeRaw_('rawEcon', econ);
  writeRaw_('rawTrend', sampleTrend_(rnd, S));
  const st = `SAMPLE data (made up, not real), loaded ${stamp_()}`;
  ['P_POP_STATUS', 'P_CENSUS_STATUS', 'P_IMP_STATUS', 'P_FOOD_STATUS', 'P_HOME_STATUS', 'P_ECON_STATUS', 'P_NET_STATUS', 'P_TREND_STATUS'].forEach(p => { if (getRange_(p)) setParam_(p, st); });
  setParam_('P_SOURCE', 'SAMPLE');
}

// ------------------------------------------------------------------ REAL data (free, no key)
function popUrl_(Y, C) { return `${URLS.eurostat}migr_pop1ctz?geo=DE&sex=T&age=TOTAL&unit=NR&sinceTimePeriod=${Y - YEARS_BACK}` + C.map(c => `&citizen=${c.iso2}`).join(''); }
function censusUrl_() { return `${URLS.eurostat}cens_21ctzha_r3?citizen=AFR&citizen=TOTAL&housing=TOTAL&age=TOTAL&unit=NR`; }
function foodUrl_(Y) { return `${URLS.eurostat}prc_hicp_minr?geo=DE&unit=RCH_A&sinceTimePeriod=${Y - 1}-01` + FOOD_GROUPS.map(g => `&coicop18=${g[0]}`).join(''); }
function comextUrl_(reporter, partners, codes, Y) {
  return `${URLS.comext}?freq=A&flow=1&indicators=VALUE_IN_EUROS&indicators=QUANTITY_IN_100KG&reporter=${reporter}&sinceTimePeriod=${Y - YEARS_BACK}` +
    partners.map(p => `&partner=${p}`).join('') + codes.map(c => `&product=${c}`).join('');
}
// Business statistics: [indicator, label]. NACE 47.29 = other food shops (African shops belong here), 47.11 = supermarkets.
const SBS_INDIC = ['ENT_NR', 'NETTUR_MEUR', 'PUR_MEUR', 'PUR_RS_MEUR', 'GM_GD_RS_MEUR', 'EXPN_SAL_BEN_MEUR', 'WAGE_MEUR', 'SS_COST_MEUR',
  'GOR_PC', 'EMP_ENT_NR', 'SAL_FTE_NR', 'LC_SAL_FTE_TEUR', 'NETTUR_EMP_TEUR'];
const SBS_SHOPS = 'G4729', SBS_SUPER = 'G4711';
// The legal minimum wage in Germany, € per hour (Mindestlohngesetz; 2026 and 2027 as decided in 2025).
const MIN_WAGE = [[2024, 12.41], [2025, 12.82], [2026, 13.90], [2027, 14.60]];
const FULL_TIME_HOURS = 40 * 52 / 12; // hours a month
// Raw_Economy topics: download key → topic.
const ECON_TOPICS = { eSPEND: 'SPEND', ePOP: 'POPDE', ePRICE: 'PRICE', eSBS: 'SBS', eSTUD: 'STUD', eASYL: 'ASYL', eNATUR: 'NATUR', eWOMEN: 'WOMEN', eHAIR: 'HAIR' };
function econUrls_(Y, C) {
  const E = URLS.eurostat, cit = C.map(c => `&citizen=${c.iso2}`).join('');
  return [
    ['eSPEND', `${E}nama_10_co3_p3?geo=DE&unit=CP_MEUR&coicop=CP011&coicop=CP121&coicop=CP111&sinceTimePeriod=${Y - 8}`],
    ['ePOP', `${E}demo_gind?geo=DE&indic_de=AVG&sinceTimePeriod=${Y - 8}`],
    ['ePRICE', `${E}prc_hicp_aind?geo=DE&unit=INX_A_AVG&coicop=CP011&coicop=CP121&coicop=CP111&sinceTimePeriod=${Y - 8}`],
    ['eSBS', `${E}sbs_ovw_act?geo=DE&nace_r2=${SBS_SHOPS}&nace_r2=${SBS_SUPER}` + SBS_INDIC.map(i => `&indic_sbs=${i}`).join('') + `&sinceTimePeriod=${Y - 7}`],
    ['eSTUD', `${E}educ_uoe_mobs02?geo=DE&isced11=ED5-8&sex=T&unit=NR&sinceTimePeriod=${Y - 4}` + C.map(c => `&partner=${c.iso2}`).join('')],
    ['eASYL', `${E}migr_asyappctza?geo=DE&applicant=FRST&age=TOTAL&sex=T&unit=PER&sinceTimePeriod=${Y - 4}` + cit],
    ['eNATUR', `${E}migr_acq?geo=DE&agedef=COMPLET&age=TOTAL&sex=T&unit=NR&sinceTimePeriod=${Y - 20}` + cit],
    ['eWOMEN', popUrl_(Y, C).replace('sex=T', 'sex=F').replace(/sinceTimePeriod=\d+/, `sinceTimePeriod=${Y - 2}`)],
    // Every partner country: hair comes mainly from Asia, so a list of African countries is not enough here.
    ['eHAIR', `${URLS.comext}?freq=A&flow=1&indicators=VALUE_IN_EUROS&indicators=QUANTITY_IN_100KG&reporter=DE&sinceTimePeriod=${Y - 4}` + HAIR_CODES.map(c => `&product=${c}`).join('')],
  ];
}
function wbUrl_(isos, id, Y) { return `${URLS.worldBank}${isos.join(';')}/indicator/${id}?format=json&per_page=5000&date=${Y - 6}:${Y}`; }

/** The list of downloads: [status parameter, url, parser key]. */
function realRequests_(Y, C, P) {
  const iso2 = C.map(c => c.iso2), iso3 = C.map(c => c.iso3), codes = P.map(p => p.code);
  return [
    ['pop', popUrl_(Y, C)],
    ['census', censusUrl_()],
    ['food', foodUrl_(Y)],
    ['impEU', comextUrl_('EU27_2020', iso2, codes, Y)],
    ['impDE', comextUrl_('DE', iso2, codes, Y)],
    ['impEXT', comextUrl_('EU27_2020', ['EXT_EU27_2020'], codes, Y)],
    ['FX', wbUrl_(iso3.concat(['EMU']), 'PA.NUS.FCRF', Y)],
    ['REMIT', wbUrl_(iso3, 'BX.TRF.PWKR.CD.DT', Y)],
    ['COST_IN', wbUrl_(iso3, 'SI.RMT.COST.IB.ZS', Y)],
    ['COST_DE', wbUrl_(['DEU'], 'SI.RMT.COST.OB.ZS', Y)],
    ['INFL', URLS.imf],
  ].concat(econUrls_(Y, C), trendUrls_(Y));
}

function getRealData() {
  requireBuilt_();
  notify_('Downloading from Eurostat, the World Bank and the IMF, then making the tables in steps. If it takes longer than 3 minutes it goes on by itself – watch Settings › Workbook update status.');
  startBuild_('real');
}

/** Downloads every source at the same time. A source that fails keeps its old data; the others still load. */
function fetchReal_() {
  const Y = year_(), C = readCountries_(), P = readProducts_(false), reqs = realRequests_(Y, C, P), when = stamp_(), t0 = Date.now();
  const late = () => Date.now() - t0 > 150 * 1000; // after 2.5 minutes no more second tries: Google stops scripts at 6
  const res = UrlFetchApp.fetchAll(reqs.map(r => ({ url: r[1], muteHttpExceptions: true, headers: { Accept: 'application/json' } })));
  const body = {}, errors = {};
  const get = url => readJson_(UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { Accept: 'application/json' } }));
  reqs.forEach((r, i) => { try { body[r[0]] = r[2] === 'csv' ? readText_(res[i]) : readJson_(res[i]); } catch (e) { errors[r[0]] = e.message; } });
  // Second try, one at a time: the statistics servers sometimes refuse several big requests at once.
  Object.keys(errors).forEach(k => {
    if (late()) { errors[k] += ' (no second try: time limit; run Get the real data again later)'; return; }
    Utilities.sleep(3000);
    const rq = reqs.filter(r => r[0] === k)[0];
    try { body[k] = rq[2] === 'csv' ? readText_(UrlFetchApp.fetch(rq[1], { muteHttpExceptions: true })) : get(rq[1]); delete errors[k]; return; } catch (e) { errors[k] = e.message; }
    if (k === 'impEU' || k === 'impDE') { // third try: smaller requests of 6 products each
      try {
        const parts = []; for (let i = 0; i < P.length; i += 6) parts.push(P.slice(i, i + 6).map(p => p.code));
        body[k] = parts.map(codes => { if (late()) throw new Error('time limit, run Get the real data again later'); return get(comextUrl_(k === 'impDE' ? 'DE' : 'EU27_2020', C.map(c => c.iso2), codes, Y)); });
        delete errors[k];
      } catch (e) { errors[k] = e.message; }
    }
  });
  const out = [], fail = (k, e) => `Failed: ${e} (old data kept, ${when})`;
  const run = (param, keys, label, fn) => {
    const bad = keys.filter(k => errors[k]);
    if (bad.length === keys.length || (keys.length && bad.length && ['P_HOME_STATUS', 'P_ECON_STATUS', 'P_TREND_STATUS'].indexOf(param) < 0)) {
      setParam_(param, fail(label, errors[bad[0]])); out.push(`${label}: failed (${errors[bad[0]]}). Old data kept.`); return;
    }
    try { const n = fn(); setParam_(param, `${label}: ${n}, loaded ${when}` + (bad.length ? ` (missing: ${bad.join(', ')})` : '')); out.push(`${label}: ${n}.`); }
    catch (e) { setParam_(param, fail(label, e.message)); out.push(`${label}: failed (${e.message}). Old data kept.`); }
  };
  run('P_POP_STATUS', ['pop'], 'Eurostat population', () => { const r = parsePop_(body.pop, C); need_(r, 'population'); writeRaw_('rawPop', r); return `${r.length} rows`; });
  run('P_CENSUS_STATUS', ['census'], 'Eurostat Census 2022', () => { const r = parseCensus_(body.census); need_(r, 'census'); writeRaw_('rawCensus', r); return `${r.length} districts`; });
  run('P_FOOD_STATUS', ['food'], 'Eurostat consumer prices', () => { const r = parseFood_(body.food); need_(r, 'consumer price'); writeRaw_('rawFood', r); return `${r.length} rows, newest ${r[r.length - 1][0]}`; });
  run('P_IMP_STATUS', ['impEU', 'impDE', 'impEXT'], 'Eurostat Comext', () => {
    const r = [].concat(body.impEU, body.impDE, body.impEXT).reduce((a, d) => a.concat(parseComext_(d, C)), []); need_(r, 'import');
    writeRaw_('rawImports', r); return `${r.length} rows, ${P.length} products`;
  });
  run('P_HOME_STATUS', ['FX', 'REMIT', 'COST_IN', 'COST_DE', 'INFL'], 'World Bank and IMF', () => {
    const r = parseHome_(body, C, Y); need_(r, 'home country'); writeRaw_('rawHome', r); return `${r.length} rows`;
  });
  const EK = Object.keys(ECON_TOPICS);
  run('P_ECON_STATUS', EK, 'Eurostat economy', () => {
    const failed = EK.filter(k => errors[k]).map(k => ECON_TOPICS[k]);
    // A topic that failed keeps its old rows (never SAMPLE ones); the others are replaced.
    const keep = readRaw_('rawEcon').filter(r => failed.indexOf(String(r[0])) >= 0 && !/SAMPLE/.test(String(r[5])));
    const r = keep.concat(...EK.filter(k => !errors[k]).map(k => parseEcon_(k, body[k], C))); need_(r, 'economy');
    writeRaw_('rawEcon', r); return `${r.length} rows`;
  });
  if (getRange_('P_TREND_STATUS')) { // from version 1.9
    const TK = Object.keys(TREND_TOPICS);
    run('P_TREND_STATUS', TK, 'Eurostat trends and FAO world prices', () => {
      const failed = TK.filter(k => errors[k]).map(k => TREND_TOPICS[k]);
      const keep = readRaw_('rawTrend').filter(r => failed.indexOf(String(r[0])) >= 0 && !/SAMPLE/.test(String(r[5])));
      const r = keep.concat(...TK.filter(k => !errors[k]).map(k => parseTrend_(k, body[k]))); need_(r, 'trend');
      writeRaw_('rawTrend', r); return `${r.length} rows`;
    });
  }
  // Made-up shops must never appear next to real figures: they go when real data arrives.
  if (/SAMPLE/.test(String(getParam_('P_NET_STATUS')))) {
    ['netShops', 'netCats', 'netZones'].forEach(k => writeRaw_(k, []));
    setParam_('P_NET_STATUS', 'No network data yet: paste the Hub link on Settings, then Load network figures from the Hub.');
    out.push('Network: the SAMPLE shops were removed.');
  }
  const sts = ['P_POP_STATUS', 'P_CENSUS_STATUS', 'P_IMP_STATUS', 'P_FOOD_STATUS', 'P_HOME_STATUS', 'P_ECON_STATUS'].map(p => String(getParam_(p)));
  setParam_('P_SOURCE', sts.every(s => !/SAMPLE|Failed|—/.test(s)) ? 'REAL' : sts.some(s => /SAMPLE/.test(s)) ? 'MIXED (some SAMPLE)' : 'REAL (some failed)');
  return 'Download finished.\n\n' + out.join('\n');
}
function readJson_(res) {
  const code = res.getResponseCode(), text = res.getContentText();
  if (code !== 200) throw new Error(`the website answered ${code}${apiError_(text)}`);
  try { return JSON.parse(text); } catch (e) { throw new Error('the answer was not readable (the website may be busy)'); }
}
function need_(rows, what) { if (!rows.length) throw new Error(`no ${what} figures in the answer`); }
function apiError_(text) {
  try {
    const j = JSON.parse(text), e = Array.isArray(j.error) ? j.error[0] : j.error;
    if (e && e.label) return `: ${String(e.label).slice(0, 160)}`;
    if (Array.isArray(j) && j[0] && j[0].message) return `: ${j[0].message[0].value}`;
  } catch (x) { const m = /"label"\s*:\s*"([^"]{1,160})"/.exec(text); if (m) return `: ${m[1]}`; }
  return '';
}

/** Eurostat answers in JSON-stat: one flat list of values plus the codes of every dimension. This turns it into rows. */
function jsonStatRows_(d) {
  if (!d || !d.id || !d.size || !d.dimension) {
    const e = d && (Array.isArray(d.error) ? d.error[0] : d.error);
    throw new Error(e && e.label ? String(e.label).slice(0, 160) : 'unexpected answer from Eurostat');
  }
  const ids = d.id, size = d.size;
  const codes = ids.map(k => { const idx = d.dimension[k].category.index, arr = []; Object.keys(idx).forEach(c => { arr[idx[c]] = c; }); return arr; });
  const out = [], vals = d.value || {};
  const keys = Array.isArray(vals) ? vals.map((v, i) => i).filter(i => vals[i] !== null) : Object.keys(vals);
  keys.forEach(key => {
    let n = Number(key); const rec = {};
    for (let i = ids.length - 1; i >= 0; i--) { rec[ids[i]] = codes[i][n % size[i]]; n = Math.floor(n / size[i]); }
    rec.value = vals[key];
    if (typeof rec.value === 'number') out.push(rec);
  });
  out.labels = {};
  ids.forEach(k => { out.labels[k] = d.dimension[k].category.label || {}; });
  return out;
}
function parsePop_(d, C) {
  const name = {}; C.forEach(c => { name[c.iso2] = c.name; });
  return jsonStatRows_(d).filter(r => name[r.citizen])
    .map(r => [Number(r.time), r.citizen, name[r.citizen], r.value, 'Eurostat migr_pop1ctz'])
    .sort((a, b) => a[0] - b[0] || String(a[2]).localeCompare(String(b[2])));
}
function cleanDistrict_(s) {
  return String(s).replace(/, Kreisfreie Stadt$|, Stadtkreis$|, Stadt$/, '').replace(/, Landkreis$/, ' (district)');
}
function parseCensus_(d) {
  const rows = jsonStatRows_(d), lab = rows.labels.geo, by = {};
  rows.forEach(r => {
    if (!/^DE[0-9A-G]..$/.test(r.geo) || !STATES[r.geo.slice(0, 3)]) return;
    by[r.geo] = by[r.geo] || { afr: 0, tot: 0 };
    if (r.citizen === 'AFR') by[r.geo].afr = r.value;
    if (r.citizen === 'TOTAL') by[r.geo].tot = r.value;
  });
  const seen = {};
  return Object.keys(by).sort().map(g => {
    let name = cleanDistrict_(lab[g] || g);
    if (seen[name]) name += ' (district)'; // Leipzig: the city and the district have the same name
    seen[name] = true;
    return [g, name, STATES[g.slice(0, 3)], by[g].afr, by[g].tot, 'Eurostat cens_21ctzha_r3 (Census 2022)'];
  });
}
/** Raw_Economy rows from one Eurostat answer: [topic, code, name, year, value, source]. */
function parseEcon_(key, d, C) {
  const rows = jsonStatRows_(d), topic = ECON_TOPICS[key], name = {}; C.forEach(c => { name[c.iso2] = c.name; });
  const src = { eSPEND: 'Eurostat nama_10_co3_p3', ePOP: 'Eurostat demo_gind', ePRICE: 'Eurostat prc_hicp_aind', eSBS: 'Eurostat sbs_ovw_act',
    eSTUD: 'Eurostat educ_uoe_mobs02', eASYL: 'Eurostat migr_asyappctza', eNATUR: 'Eurostat migr_acq', eWOMEN: 'Eurostat migr_pop1ctz (women)',
    eHAIR: 'Eurostat Comext DS-045409' }[key];
  const lab = (dim, code) => (rows.labels[dim] || {})[code] || code;
  if (key === 'eHAIR') return hairRows_(rows, src);
  return rows.map(r => {
    if (key === 'eSPEND' || key === 'ePRICE') return [topic, r.coicop, lab('coicop', r.coicop), Number(r.time), r.value, src];
    if (key === 'ePOP') return [topic, 'DE', 'Germany, average population', Number(r.time), r.value, src];
    if (key === 'eSBS') return [topic, `${r.nace_r2}|${r.indic_sbs}`, lab('indic_sbs', r.indic_sbs), Number(r.time), r.value, src];
    const iso = key === 'eSTUD' ? r.partner : r.citizen; // eWOMEN, eASYL, eNATUR: by citizenship
    return name[iso] ? [topic, iso, name[iso], Number(r.time), r.value, src] : null;
  }).filter(Boolean).sort((a, b) => String(a[1]).localeCompare(String(b[1])) || a[3] - b[3]);
}
/** Hair imports into Germany: per product for the totals and China, per partner for all products together. HAIRKG = weight in kg. */
const HAIR_TOTALS = ['WORLD', 'EXT_EU27_2020', 'INT_EU27_2020'];
function hairRows_(rows, src) {
  const by = {}, name = {}, add = (topic, code, nm, y, v) => { const k = topic + '|' + code + '|' + y; by[k] = by[k] || [topic, code, nm, y, 0, src]; by[k][4] += v; };
  rows.forEach(r => {
    const tot = HAIR_TOTALS.indexOf(r.partner) >= 0, country = /^[A-Z]{2}$/.test(r.partner) && ['EU', 'EA'].indexOf(r.partner) < 0;
    if (!tot && !country) return;
    const nm = String((rows.labels.partner || {})[r.partner] || r.partner).replace(/\s*\(.*\)\s*$/, ''), y = Number(r.time); // 'Indonesia (incl. East Timor …)' → 'Indonesia'
    name[r.partner] = nm;
    if (r.indicators === 'VALUE_IN_EUROS') {
      add('HAIR', 'ALL|' + r.partner, nm, y, r.value);
      if (tot || r.partner === 'CN') add('HAIR', r.product + '|' + r.partner, nm, y, r.value);
    } else if (r.indicators === 'QUANTITY_IN_100KG' && tot) add('HAIRKG', 'ALL|' + r.partner, nm, y, r.value * 100);
  });
  return Object.keys(by).map(k => by[k]).filter(r => r[4] > 0).sort((a, b) => String(a[1]).localeCompare(String(b[1])) || a[3] - b[3]);
}
/** Market_Size part 5: African women and girls (official), hair imports into Germany (official). The estimate is live on the sheet. */
function hairResults_(econ, C, Y) {
  const at = econIndex_(econ), wy = C.reduce((y, c) => Math.max(y, newestYear_(at['WOMEN|' + c.iso2])), 0);
  const women = C.map(c => [c.name, (at['WOMEN|' + c.iso2] || {})[wy] || 0]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]);
  const W = at['HAIR|ALL|WORLD'] || {}, iy = newestYear_(W, Y), g = (code, y) => (at['HAIR|' + code] || {})[y] || 0;
  const out = { ok: wy > 0 && iy > 0, wy, iy, women: women.reduce((a, r) => a + r[1], 0), byNat: women.slice(0, 10) };
  if (!out.ok) return out;
  out.world = g('ALL|WORLD', iy); out.ext = g('ALL|EXT_EU27_2020', iy); out.intra = g('ALL|INT_EU27_2020', iy); out.cn = g('ALL|CN', iy);
  out.africa = C.reduce((a, c) => a + g('ALL|' + c.iso2, iy), 0);
  const kg = (at['HAIRKG|ALL|EXT_EU27_2020'] || {})[iy] || 0; out.perKg = kg > 0 ? out.ext / kg : '';
  out.years = Object.keys(W).map(Number).filter(y => y <= Y).sort((a, b) => a - b).map(y => [y, g('ALL|EXT_EU27_2020', y), g('ALL|INT_EU27_2020', y), g('ALL|WORLD', y)]);
  const totals = HAIR_TOTALS.concat(['EU', 'EA']);
  out.suppliers = Object.keys(at).filter(k => /^HAIR\|ALL\|[A-Z]{2}$/.test(k) && totals.indexOf(k.split('|')[2]) < 0)
    .map(k => [econ.filter(r => r[0] === 'HAIR' && r[1] === k.slice(5))[0][2], at[k][iy] || 0]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 10);
  out.byProduct = HAIR_CODES.map(c => [c, g(c + '|WORLD', iy)]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]);
  return out;
}
function parseFood_(d) {
  const name = {}; FOOD_GROUPS.forEach(g => { name[g[0]] = g[1]; });
  return jsonStatRows_(d).filter(r => name[r.coicop18])
    .map(r => [r.time, r.coicop18, name[r.coicop18], Math.round(r.value * 10) / 1000, 'Eurostat prc_hicp_minr'])
    .sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
}
function parseComext_(d, C) {
  const name = {}; C.forEach(c => { name[c.iso2] = c.name; });
  const by = {};
  jsonStatRows_(d).forEach(r => {
    const rep = r.reporter === 'DE' ? 'DE' : 'EU', ext = /^EXT/.test(r.partner);
    if (!ext && !name[r.partner]) return;
    const k = [r.time, rep, ext ? 'EXT' : r.partner, r.product].join('|');
    by[k] = by[k] || { v: 0, kg: 0 };
    if (r.indicators === 'VALUE_IN_EUROS') by[k].v = r.value;
    if (r.indicators === 'QUANTITY_IN_100KG') by[k].kg = Math.round(r.value * 100);
  });
  return Object.keys(by).filter(k => by[k].v > 0).map(k => {
    const [y, rep, p, prod] = k.split('|');
    return [Number(y), rep, p === 'EXT' ? 'Outside the EU (all)' : name[p], by[k].v, by[k].kg, p, 'HS' + prod, 'Eurostat Comext DS-045409'];
  }).sort((a, b) => a[0] - b[0]);
}
function wbRows_(j) {
  if (!Array.isArray(j) || !Array.isArray(j[1])) throw new Error('World Bank: ' + (Array.isArray(j) && j[0] && j[0].message ? j[0].message[0].value : 'no data'));
  return j[1].filter(r => r.value !== null && r.value !== undefined).map(r => ({ iso3: r.countryiso3code, year: Number(r.date), value: Number(r.value) }));
}
function parseHome_(body, C, Y) {
  const name = { DEU: 'Germany' }; C.forEach(c => { name[c.iso3] = c.name; });
  const out = [];
  if (body.FX) {
    const fx = wbRows_(body.FX), emu = {};
    fx.filter(r => r.iso3 === 'EMU').forEach(r => { emu[r.year] = r.value; });
    fx.filter(r => name[r.iso3] && r.iso3 !== 'DEU').forEach(r => {
      out.push([r.iso3, name[r.iso3], 'FX', r.year, r.value, 'World Bank PA.NUS.FCRF']);
      if (emu[r.year] > 0) out.push([r.iso3, name[r.iso3], 'FX_EUR', r.year, Math.round(r.value / emu[r.year] * 1000) / 1000, 'World Bank (per euro, worked out)']);
    });
  }
  [['REMIT', 'BX.TRF.PWKR.CD.DT'], ['COST_IN', 'SI.RMT.COST.IB.ZS'], ['COST_DE', 'SI.RMT.COST.OB.ZS']].forEach(([k, id]) => {
    if (body[k]) wbRows_(body[k]).filter(r => name[r.iso3]).forEach(r => out.push([r.iso3, name[r.iso3], k, r.year, r.value, 'World Bank ' + id]));
  });
  if (body.INFL) {
    const v = (body.INFL.values || {}).PCPIPCH || {};
    C.forEach(c => {
      const s = v[c.iso3] || {};
      Object.keys(s).filter(y => Number(y) >= Y - 6 && Number(y) <= Y + 1).forEach(y => {
        out.push([c.iso3, c.name, 'INFL', Number(y), Math.round(s[y] * 10) / 1000, 'IMF World Economic Outlook PCPIPCH']);
      });
    });
  }
  return out;
}

// ------------------------------------------------------------------ the AfroKauf Hub (network)
function loadNetwork() { requireBuilt_(); startBuild_('network'); }
function hubId_(link) { const s = String(link || '').trim(), m = s.match(/\/d\/([A-Za-z0-9_-]{20,})/); return m ? m[1] : /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : ''; }
function loadNetwork_() {
  const id = hubId_(getParam_('P_HUB'));
  if (!id) return 'Paste the link of your AfroKauf Hub sheet on Settings first (AfroKauf Hub sheet).';
  let hub;
  try { hub = SpreadsheetApp.openById(id); } catch (e) { setParam_('P_NET_STATUS', `Failed: cannot open the Hub sheet (${e.message})`); return 'Cannot open the Hub sheet. Check the link and that you have access.'; }
  const tab = n => { const sh = hub.getSheetByName(n); if (!sh || sh.getLastRow() < 2) return []; const v = sh.getDataRange().getValues(), h = v.shift().map(String); return v.map(r => { const o = {}; h.forEach((k, i) => { o[k] = r[i]; }); return o; }); };
  const res = hubTables_(tab('Shops'), tab('Daily'), tab('Stock now'), tab('Zones now'), new Date());
  writeRaw_('netShops', res.shops); writeRaw_('netCats', res.cats); writeRaw_('netZones', res.zones);
  setParam_('P_NET_STATUS', `AfroKauf Hub: ${res.shops.length} shops, loaded ${stamp_()}`);
  return `Network figures loaded: ${res.shops.length} shops share data. Figures show when at least ${minShops_()} shops are in a group.`;
}
/** Pure: turns the Hub tabs into the three Net_ tables. Only active shops with a summary in the last 35 days count. */
function hubTables_(shops, daily, stock, zones, now) {
  const active = {}, S = 'AfroKauf Hub';
  shops.forEach(s => { if (String(s['Status']) === 'Active') active[String(s['Shop reference']).toUpperCase()] = true; });
  const anyShopTab = shops.length > 0, latest = {};
  const dkey = v => v instanceof Date ? Utilities.formatDate(v, 'Europe/Berlin', 'yyyy-MM-dd') : String(v).slice(0, 10);
  daily.forEach(r => {
    const ref = String(r['Shop reference'] || '').toUpperCase(), d = dkey(r['Date']);
    if (!ref || (anyShopTab && !active[ref])) return;
    if (!latest[ref] || d > latest[ref].d) latest[ref] = { d, r };
  });
  const cutoff = new Date(now.getTime() - 35 * 864e5);
  const okRefs = Object.keys(latest).filter(ref => new Date(latest[ref].d + 'T12:00:00') >= cutoff).sort();
  const ok = {}; okRefs.forEach(r => { ok[r] = true; });
  const pct = v => { const n = num_(v); return n > 1.5 ? Math.round(n * 10) / 1000 : n; };
  const outShops = okRefs.map(ref => {
    const r = latest[ref].r;
    return [ref, String(r['City'] || ''), latest[ref].d, num_(r['Products']), num_(r['Stock value']), num_(r['Sales 30 days']),
      r['Margin %'] === '' || r['Margin %'] === null || r['Margin %'] === undefined ? '' : pct(r['Margin %']),
      num_(r['Expiring']), num_(r['Slow movers']), num_(r['To reorder']), S];
  });
  const cat = {};
  stock.forEach(r => {
    const ref = String(r['Shop reference'] || '').toUpperCase(); if (!ok[ref]) return;
    const c = String(r['Category'] || 'Other').trim() || 'Other', k = ref + '|' + c;
    cat[k] = cat[k] || [ref, c, 0, 0, 0, S];
    cat[k][2]++;
    cat[k][3] += num_(r['Sales 30 days']);
    cat[k][4] += (num_(r['Sell price']) - num_(r['Cost price'])) * num_(r['Sold 30 days']);
  });
  const outCats = Object.keys(cat).sort().map(k => { const x = cat[k]; x[3] = Math.round(x[3] * 100) / 100; x[4] = Math.round(x[4] * 100) / 100; return x; });
  const outZones = zones.filter(z => ok[String(z['Shop reference'] || '').toUpperCase()])
    .map(z => [String(z['Shop reference']).toUpperCase(), String(z['Zone'] || 'Other'), num_(z['Shelf metres']), num_(z['Sales 30 days']), S]);
  return { shops: outShops, cats: outCats, zones: outZones };
}

// ------------------------------------------------------------------ calculations (pure: plain rows in, tables out)
function change_(now, before) { return now > 0 && before > 0 ? now / before - 1 : ''; }
function quantile_(xs, q) {
  const a = xs.filter(x => typeof x === 'number' && isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return '';
  const p = (a.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
  return a[lo] + (a[hi] - a[lo]) * (p - lo);
}

/** Communities: citizens per home country and year, cities and states from the census. */
function commResults_(pop, census, C) {
  const years = Array.from(new Set(pop.map(r => Number(r[0])))).filter(y => y > 0).sort((a, b) => a - b);
  const Y = years.length ? years[years.length - 1] : 0, Y5 = Y - 5;
  const at = {}; pop.forEach(r => { at[r[1] + '|' + r[0]] = num_(r[3]); });
  const total = C.reduce((s, c) => s + (at[c.iso2 + '|' + Y] || 0), 0);
  const total5 = C.reduce((s, c) => s + (at[c.iso2 + '|' + Y5] || 0), 0);
  const sub = C.filter(c => c.region !== 'Northern Africa').reduce((s, c) => s + (at[c.iso2 + '|' + Y] || 0), 0);
  const nat = C.map(c => {
    const now = at[c.iso2 + '|' + Y] || 0, before = at[c.iso2 + '|' + Y5] || 0;
    return [c.name, c.region, now || '', before || '', change_(now, before), total > 0 && now > 0 ? now / total : ''];
  }).sort((a, b) => num_(b[2]) - num_(a[2]) || String(a[0]).localeCompare(String(b[0])));
  const grow = nat.filter(r => num_(r[2]) >= GROW_MIN && r[4] !== '').sort((a, b) => b[4] - a[4]);
  const cities = census.map(r => [String(r[1]), String(r[2]), num_(r[3]), num_(r[4]) > 0 ? num_(r[3]) / num_(r[4]) : ''])
    .sort((a, b) => b[2] - a[2]);
  const st = {};
  census.forEach(r => { const s = String(r[2]); st[s] = st[s] || [s, 0, 0]; st[s][1] += num_(r[3]); st[s][2] += num_(r[4]); });
  const states = Object.keys(st).map(k => [k, st[k][1], st[k][2], st[k][2] > 0 ? st[k][1] / st[k][2] : '']).sort((a, b) => b[1] - a[1]);
  const censusTotal = cities.reduce((s, r) => s + r[2], 0);
  return { Y, Y5, years, total, total5, sub, nat, grow, cities, states, censusTotal };
}

/** Imports: per product, EU and Germany, value, quantity, price per kg, change, suppliers. */
function importResults_(imp, P, Y) {
  const val = {}, kg = {}, sup = {};
  imp.forEach(r => {
    const y = Number(r[0]), rep = String(r[1]), part = String(r[5]), code = String(r[6]).replace(/^HS/, '');
    const k = [y, rep, part === 'EXT' ? 'EXT' : 'AFR', code].join('|');
    val[k] = (val[k] || 0) + num_(r[3]);
    kg[k] = (kg[k] || 0) + num_(r[4]);
    if (rep === 'EU' && part !== 'EXT' && y === Y) { sup[code] = sup[code] || []; sup[code].push([String(r[2]), num_(r[3])]); }
  });
  const g = (o, y, rep, part, code) => o[[y, rep, part, code].join('|')] || 0;
  const price = (y, code) => { const v = g(val, y, 'EU', 'AFR', code), q = g(kg, y, 'EU', 'AFR', code); return v > 0 && q > 0 ? v / q : ''; };
  const rows = P.map(p => {
    const v = g(val, Y, 'EU', 'AFR', p.code), v5 = g(val, Y - 5, 'EU', 'AFR', p.code), ext = g(val, Y, 'EU', 'EXT', p.code);
    const top = (sup[p.code] || []).sort((a, b) => b[1] - a[1])[0];
    return { code: p.code, name: p.name, group: p.group, v, v5, ch: change_(v, v5), kg: g(kg, Y, 'EU', 'AFR', p.code),
      de: g(val, Y, 'DE', 'AFR', p.code), share: ext > 0 && v > 0 ? Math.min(1, v / ext) : '', top: top ? top[0] : '',
      p0: price(Y, p.code), p1: price(Y - 1, p.code), p5: price(Y - 5, p.code), q0: g(kg, Y, 'EU', 'AFR', p.code), q1: g(kg, Y - 1, 'EU', 'AFR', p.code) };
  });
  const prod = rows.slice().sort((a, b) => b.v - a.v)
    .map(r => [r.name, r.group, r.v || '', r.ch, r.kg || '', r.de || '', r.share, r.top]);
  const prices = rows.filter(r => r.p0 !== '').map(r => [r.name, r.p0, r.p1, r.p5, change_(r.p0, r.p1), change_(r.p0, r.p5)])
    .sort((a, b) => (b[5] === '' ? -9 : b[5]) - (a[5] === '' ? -9 : a[5]));
  const total = rows.reduce((s, r) => s + r.v, 0), total5 = rows.reduce((s, r) => s + r.v5, 0);
  const grow = rows.filter(r => r.v >= 1e5 && r.ch !== '').sort((a, b) => b.ch - a.ch);
  const rise = rows.filter(r => r.p0 !== '' && r.p1 !== '' && r.q0 >= RISE_MIN_KG && r.q1 >= RISE_MIN_KG).map(r => ({ name: r.name, ch: r.p0 / r.p1 - 1 }))
    .filter(r => Math.abs(r.ch) < RISE_MAX).sort((a, b) => b.ch - a.ch);
  const years = []; for (let y = Y - YEARS_BACK; y <= Y; y++) years.push(y);
  return { Y, years, rows, prod, prices, total, total5, grow, rise, withData: rows.filter(r => r.v > 0).length };
}

/** Consumer prices: newest month per group, a year earlier, the 12-month average, and the monthly series. */
function foodResults_(food) {
  const at = {}, months = Array.from(new Set(food.map(r => String(r[0])))).sort();
  food.forEach(r => { if (r[3] !== '' && r[3] !== null) at[String(r[0]) + '|' + r[1]] = num_(r[3]); });
  const M = months.length ? months[months.length - 1] : '';
  const back = (m, k) => { const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7)) - k; const d = new Date(y, mo - 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const has = (m, c) => (m + '|' + c) in at;
  const rows = FOOD_GROUPS.filter(g => has(M, g[0])).map(([c, name]) => {
    const last12 = []; for (let k = 0; k < 12; k++) if (has(back(M, k), c)) last12.push(at[back(M, k) + '|' + c]);
    return [name, at[M + '|' + c], has(back(M, 12), c) ? at[back(M, 12) + '|' + c] : '', last12.length ? last12.reduce((s, x) => s + x, 0) / last12.length : '', c];
  }).sort((a, b) => b[1] - a[1]);
  const cols = ['CP011', 'TOTAL'].concat(FOOD_LINES);
  const monthly = months.slice(-36).map(m => [m].concat(cols.map(c => has(m, c) ? at[m + '|' + c] : '')));
  const get = c => { const r = rows.filter(x => x[4] === c)[0]; return r ? r[1] : ''; };
  return { M, rows, monthly, cols, food: get('CP011'), all: get('TOTAL'), elec: get('CP0451') };
}

/** Home countries: currency per euro now and five years ago, inflation, money sent home, its cost. */
function homeResults_(home, C, comm, Y) {
  const at = {}, latest = {};
  home.forEach(r => {
    const k = r[0] + '|' + r[2], y = Number(r[3]);
    at[k + '|' + y] = num_(r[4]);
    if (y <= Y && (!latest[k] || y > latest[k].y)) latest[k] = { y, v: num_(r[4]) };
  });
  const cit = {}; comm.nat.forEach(r => { cit[r[0]] = num_(r[2]); });
  const rows = C.map(c => {
    const fx = at[c.iso3 + '|FX_EUR|' + Y], fx5 = at[c.iso3 + '|FX_EUR|' + (Y - 5)], remit = latest[c.iso3 + '|REMIT'], cost = latest[c.iso3 + '|COST_IN'];
    const i0 = at[c.iso3 + '|INFL|' + Y], i1 = at[c.iso3 + '|INFL|' + (Y + 1)];
    return [c.name, c.cur, fx === undefined ? '' : fx, fx5 === undefined ? '' : fx5, fx > 0 && fx5 > 0 ? fx / fx5 - 1 : '',
      i0 === undefined ? '' : i0, i1 === undefined ? '' : i1, remit ? remit.v : '', cost ? cost.v / 100 : '', cit[c.name] || ''];
  }).sort((a, b) => num_(b[9]) - num_(a[9]) || String(a[0]).localeCompare(String(b[0])));
  const de = latest['DEU|COST_DE'], costDE = de ? de.v / 100 : '';
  // Sending money home: [country, citizens, money received (USD), its year, cost %, fee on €200, fees a year at €200 a month, minus the Germany average]
  const money = C.map(c => {
    const remit = latest[c.iso3 + '|REMIT'], cost = latest[c.iso3 + '|COST_IN'], k = cost ? cost.v / 100 : '';
    return [c.name, cit[c.name] || '', remit ? remit.v : '', remit ? remit.y : '', k, k === '' ? '' : k * 200, k === '' ? '' : k * 2400,
      k === '' || costDE === '' ? '' : k - costDE];
  }).sort((a, b) => num_(b[1]) - num_(a[1]) || String(a[0]).localeCompare(String(b[0])));
  const byCostBig = money.filter(r => r[4] !== '' && num_(r[1]) >= MONEY_BIG).sort((a, b) => b[4] - a[4]);
  const byCost = money.filter(r => r[4] !== '' && num_(r[1]) >= 1000).sort((a, b) => b[4] - a[4]);
  const byFx = rows.filter(r => r[4] !== '').sort((a, b) => b[4] - a[4]);
  const byInfl = rows.filter(r => r[6] !== '').sort((a, b) => b[6] - a[6]);
  const years = []; for (let y = Y - 6; y <= Y + 1; y++) years.push(y);
  return { Y, rows, byFx, byInfl, costDE, costDEYear: de ? de.y : '', years, money, byCost, byCostBig };
}

/** Network: medians and quarters, categories and zones, each only with at least `min` shops. */
function networkResults_(shops, cats, zones, min) {
  const n = shops.length, ok = n >= min;
  const col = j => shops.map(r => r[j]).filter(v => typeof v === 'number');
  const kpi = (label, j) => { const xs = col(j); return [label, quantile_(xs, 0.25), quantile_(xs, 0.5), quantile_(xs, 0.75), xs.length]; };
  const kpis = ok ? [kpi('Sales last 30 days (€)', 5), kpi('Margin % (last 30 days)', 6), kpi('Stock value (€)', 4), kpi('Products in stock', 3),
    kpi('Products close to expiry', 7), kpi('Slow movers', 8)] : [];
  const totalSales = cats.reduce((s, r) => s + num_(r[3]), 0), byCat = {};
  cats.forEach(r => { const c = String(r[1]); byCat[c] = byCat[c] || { shops: {}, sales: 0, margin: 0 }; byCat[c].shops[r[0]] = 1; byCat[c].sales += num_(r[3]); byCat[c].margin += num_(r[4]); });
  const catRows = ok ? Object.keys(byCat).filter(c => Object.keys(byCat[c].shops).length >= min)
    .map(c => [c, Object.keys(byCat[c].shops).length, totalSales > 0 ? byCat[c].sales / totalSales : '', byCat[c].sales > 0 ? byCat[c].margin / byCat[c].sales : ''])
    .sort((a, b) => num_(b[2]) - num_(a[2])) : [];
  const byZone = {};
  zones.forEach(r => { if (num_(r[2]) > 0) { const z = String(r[1]); byZone[z] = byZone[z] || {}; byZone[z][r[0]] = num_(r[3]) / num_(r[2]); } });
  const zoneRows = ok ? Object.keys(byZone).filter(z => Object.keys(byZone[z]).length >= min)
    .map(z => { const xs = Object.keys(byZone[z]).map(k => byZone[z][k]); return [z, xs.length, quantile_(xs, 0.5)]; })
    .sort((a, b) => b[2] - a[2]) : [];
  const hidden = ok ? Object.keys(byCat).length - catRows.length : 0;
  return { n, ok, min, kpis, cats: catRows, zones: zoneRows, refs: shops.map(r => String(r[0])), hidden,
    margin: ok ? quantile_(col(6), 0.5) : '', bestCat: catRows.length ? catRows[0][0] : '' };
}

// ------------------------------------------------------------------ market size, wider circle, business costs (pure)
function econIndex_(rows) {
  const at = {};
  rows.forEach(r => { const k = r[0] + '|' + r[1]; (at[k] = at[k] || {})[Number(r[3])] = num_(r[4]); });
  return at;
}
function newestYear_(o, maxY) { const ys = Object.keys(o || {}).map(Number).filter(y => !maxY || y <= maxY); return ys.length ? Math.max.apply(null, ys) : 0; }
/** What one person in Germany spends a year: national accounts ÷ population, raised by the yearly price index to the newest price year. */
function spendResults_(at, Y) {
  const sp = at['SPEND|CP011'] || {}, cp = at['SPEND|CP121'] || {}, pop = at['POPDE|DE'] || {};
  const sy = Object.keys(sp).map(Number).filter(y => y <= Y && pop[y] > 0 && sp[y] > 0).sort((a, b) => b - a)[0];
  if (!sy) return { ok: false };
  const pf = at['PRICE|CP011'] || {}, pc = at['PRICE|CP121'] || {}, py = newestYear_(pf, Y) || sy;
  const up = o => o[py] > 0 && o[sy] > 0 ? o[py] / o[sy] : 1;
  const food0 = sp[sy] * 1e6 / pop[sy], care0 = cp[sy] > 0 ? cp[sy] * 1e6 / pop[sy] : 0, fu = up(pf), cu = pc[py] > 0 && pc[sy] > 0 ? up(pc) : fu;
  const rp = at['SPEND|CP111'] || {}, pr = at['PRICE|CP111'] || {}, rest0 = rp[sy] > 0 ? rp[sy] * 1e6 / pop[sy] : 0, ru = pr[py] > 0 && pr[sy] > 0 ? up(pr) : fu;
  return { ok: true, sy, py: fu === 1 ? sy : py, food0, care0, fu, cu, food: food0 * fu, care: care0 * cu, pp: food0 * fu + care0 * cu, rest0, ru, rest: rest0 * ru };
}
function normPlace_(s) {
  return String(s || '').toLowerCase().replace(/ \(district\)$/, '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
/** The census district a shop's city belongs to: a city first, then a rural district; the list is sorted, so the biggest match wins. */
function districtOf_(city, cities) {
  const c = normPlace_(city);
  if (!c) return -1;
  const hit = cityOnly => cities.findIndex(r => (!cityOnly || !/\(district\)$/.test(r[0])) && (' ' + normPlace_(r[0]) + ' ').indexOf(' ' + c + ' ') >= 0);
  const i = hit(true);
  return i >= 0 ? i : hit(false);
}
/** Market_Size: verified market, by district (with member shops and white spots) and by community; our share from 5 shops. */
function marketResults_(econ, comm, shops, Y, min) {
  const s = spendResults_(econIndex_(econ), Y);
  const out = { ok: !!(s.ok && comm.total > 0), s, citizens: comm.total, popY: comm.Y, min, n: shops.length, netOk: shops.length >= min, cities: [], nat: [], white: [] };
  if (!out.ok) return out;
  out.pp = s.pp; out.food = comm.total * s.food; out.care = comm.total * s.care; out.total = out.food + out.care; out.rest = comm.total * s.rest;
  out.g = comm.total5 > 0 ? Math.pow(comm.total / comm.total5, 1 / 5) - 1 : '';
  out.ahead = out.g === '' ? '' : out.total * Math.pow(1 + out.g, 5);
  const yearSales = r => num_(r[5]) * 365 / 30, byD = {}, ct = comm.censusTotal;
  shops.forEach(r => { const i = districtOf_(r[1], comm.cities); if (i >= 0) (byD[i] = byD[i] || []).push(yearSales(r)); });
  const row = (r, i) => {
    const m = ct > 0 ? r[2] / ct * out.total : '', n = (byD[i] || []).length, ok = n >= min, sales = ok ? byD[i].reduce((a, b) => a + b, 0) : '';
    return [r[0], r[1], r[2], ct > 0 ? r[2] / ct : '', m, n, sales, ok && m > 0 ? sales / m : '', n ? 'member shop' : 'WHITE SPOT'];
  };
  const extra = Object.keys(byD).map(Number).filter(i => i >= 25).sort((a, b) => a - b);
  out.cities = comm.cities.slice(0, 25).map(row).concat(extra.map(i => row(comm.cities[i], i)));
  out.white = out.cities.filter(r => r[5] === 0);
  out.nat = comm.nat.filter(r => num_(r[2]) > 0).slice(0, 15).map(r => [r[0], num_(r[2]), num_(r[2]) * s.pp, num_(r[5])]);
  if (out.netOk) {
    const ys = shops.map(yearSales);
    out.sales = ys.reduce((a, b) => a + b, 0); out.share = out.sales / out.total; out.median = quantile_(ys, 0.5);
    out.perShop = out.median / out.total; out.whiteN = out.white.length; out.potential = (out.sales + out.median * out.whiteN) / out.total;
  }
  return out;
}
/** Communities part 5: students, first asylum applications and new German citizens per home country. */
function newcomerResults_(econ, comm, C) {
  const at = econIndex_(econ), latest = t => C.reduce((y, c) => Math.max(y, newestYear_(at[t + '|' + c.iso2])), 0);
  const sy = latest('STUD'), ay = latest('ASYL'), ny = latest('NATUR'), cit = {};
  comm.nat.forEach(r => { cit[r[0]] = num_(r[2]); });
  const v = (t, iso, y) => (at[t + '|' + iso] || {})[y] || 0;
  let n0 = 0;
  C.forEach(c => Object.keys(at['NATUR|' + c.iso2] || {}).forEach(y => { n0 = n0 ? Math.min(n0, Number(y)) : Number(y); }));
  const natAllOf = iso => Object.keys(at['NATUR|' + iso] || {}).reduce((a, y) => a + at['NATUR|' + iso][y], 0);
  const rows = C.map(c => [c.name, cit[c.name] || 0, v('STUD', c.iso2, sy), v('ASYL', c.iso2, ay), v('NATUR', c.iso2, ny), natAllOf(c.iso2)])
    .filter(r => r[2] + r[3] + r[4] > 0).sort((a, b) => (b[2] + b[3]) - (a[2] + a[3]) || b[4] - a[4] || String(a[0]).localeCompare(String(b[0])));
  const sum = j => rows.reduce((a, r) => a + r[j], 0), top = j => rows.filter(r => r[j] > 0).sort((a, b) => b[j] - a[j]).slice(0, 10).map(r => [r[0], r[j]]);
  return { sy, ay, ny, n0, rows, students: sum(2), asylum: sum(3), natLast: sum(4), natAll: sum(5), byStud: top(2), byAsyl: top(3) };
}
/** Business_Costs: the benchmark from the business statistics, the minimum wage, the member shops (from 5 shops). */
function costResults_(econ, shops, min) {
  const at = econIndex_(econ), g = (nace, ind, y) => { const v = (at[`SBS|${nace}|${ind}`] || {})[y]; return v === undefined ? '' : v; };
  const by = newestYear_(at[`SBS|${SBS_SHOPS}|NETTUR_MEUR`]), out = { ok: by > 0, by, rows: [], years: [], wage: [], net: [], min, n: shops.length };
  if (!out.ok) return out;
  const col = nace => {
    const t = g(nace, 'NETTUR_MEUR', by), e = g(nace, 'ENT_NR', by), pr = x => t > 0 && x !== '' ? x / t : '';
    const pur = g(nace, 'PUR_MEUR', by), rs = g(nace, 'PUR_RS_MEUR', by), wage = g(nace, 'WAGE_MEUR', by), ss = g(nace, 'SS_COST_MEUR', by);
    const lc = g(nace, 'LC_SAL_FTE_TEUR', by), tp = g(nace, 'NETTUR_EMP_TEUR', by), gor = g(nace, 'GOR_PC', by), fte = g(nace, 'SAL_FTE_NR', by);
    return { ent: e, entCh: change_(e, g(nace, 'ENT_NR', by - 1)), sales: t > 0 && e > 0 ? t * 1e6 / e : '', people: g(nace, 'EMP_ENT_NR', by),
      fte: fte !== '' && e > 0 ? fte / e : '', perPerson: tp === '' ? '' : tp * 1000, goods: pr(rs), margin: pr(g(nace, 'GM_GD_RS_MEUR', by)),
      staff: pr(g(nace, 'EXPN_SAL_BEN_MEUR', by)), other: pur !== '' && rs !== '' ? pr(pur - rs) : '', left: gor === '' ? '' : gor / 100,
      fteCost: lc === '' ? '' : lc * 1000, charges: wage > 0 && ss !== '' ? ss / wage : '' };
  };
  const a = col(SBS_SHOPS), b = col(SBS_SUPER);
  out.shops = a; out.super = b;
  const R = (label, k, text) => [label, a[k], b[k], text];
  out.rows = [
    R('Businesses in Germany', 'ent', 'Owner-run shops included.'),
    R('Change in one year', 'entCh', 'Fewer shops: less competition, but a sign that costs are hard to carry.'),
    R('Sales per business a year', 'sales', 'Compare with your own sales of the last 12 months.'),
    R('People working per business (owners included)', 'people', ''),
    R('Full-time staff per business (employees only)', 'fte', 'Part-time staff counted as parts of a full-time job.'),
    R('Sales per person working, a year', 'perPerson', ''),
    R('Cost of the goods sold, % of sales', 'goods', 'What you pay your wholesalers.'),
    R('Gross margin on goods, % of sales', 'margin', 'Compare with your margin % in the Shop Manager.'),
    R('Staff costs (wages and employer charges), % of sales', 'staff', ''),
    R('Rent, energy and other services, % of sales', 'other', 'Rent, electricity, cleaning, card fees, insurance and more.'),
    R('Left over before the owner\'s pay, interest and tax, % of sales', 'left', 'In owner-run shops this has to pay the owner too.'),
    R('Cost of one full-time employee a year', 'fteCost', 'Wages and employer charges.'),
    R('Employer charges on top of wages', 'charges', 'Social insurance paid by the employer.'),
  ];
  const ys = Object.keys(at[`SBS|${SBS_SHOPS}|ENT_NR`] || {}).map(Number).sort((x, y) => x - y).slice(-8);
  out.years = ys.map((y, i) => [y, g(SBS_SHOPS, 'ENT_NR', y), i ? change_(g(SBS_SHOPS, 'ENT_NR', y), g(SBS_SHOPS, 'ENT_NR', ys[i - 1])) : '']);
  const ch = a.charges !== '' ? a.charges : 0.21, fte = a.fte !== '' ? a.fte : 3, base = MIN_WAGE.filter(w => w[0] === 2025)[0][1];
  out.fteTypical = fte; out.chargeRate = ch;
  out.wage = MIN_WAGE.map((w, i) => [w[0], w[1], i ? w[1] / MIN_WAGE[i - 1][1] - 1 : '', w[1] * FULL_TIME_HOURS * (1 + ch),
    w[0] > 2025 ? (w[1] - base) * FULL_TIME_HOURS * 12 * (1 + ch) * fte : '']);
  if (shops.length >= min) {
    const med = j => quantile_(shops.map(r => r[j]).filter(v => typeof v === 'number'), 0.5), m = med(6), sales = quantile_(shops.map(r => num_(r[5]) * 365 / 30), 0.5);
    const read = (x, y) => x === '' || y === '' ? '' : x > y ? 'Above the benchmark' : x < y ? 'Below the benchmark' : 'At the benchmark';
    out.net = [['Margin % (gross)', m, a.margin, read(m, a.margin)], ['Sales a year per shop', sales, a.sales, read(sales, a.sales)]];
  }
  return out;
}

// ------------------------------------------------------------------ charts
// Every chart: title = what, unit and year; subtitle = "Source: … | Chart by …"; values written on the bars;
// axis from zero with room above the biggest bar; brand green, gold for the point that matters.
const PALETTE = { main: '#0E4D3A', accent: '#E9A23B', blue: '#4C78A8', clay: '#C4552D', slate: '#8A97A6',
  lines: ['#0E4D3A', '#8A97A6', '#E9A23B', '#C4552D', '#4C78A8'] };
const CHART_TITLE_STYLE = { fontSize: 14, bold: true, color: '#0E4D3A' };
const CHART_SUBTITLE_STYLE = { fontSize: 10, color: '#5f6b7a' };
function chart_(sh, spec) {
  const type = { bar: Charts.ChartType.BAR, column: Charts.ChartType.COLUMN, line: Charts.ChartType.LINE }[spec.kind];
  let b = sh.newChart().setChartType(type).setNumHeaders(1);
  spec.ranges.forEach(r => { b = b.addRange(r); });
  const n = spec.series || 1, dark = '#1F2933';
  const opts = {
    title: spec.title, titleTextStyle: CHART_TITLE_STYLE, subtitle: chartSubtitle_(spec.src), subtitleTextStyle: CHART_SUBTITLE_STYLE,
    fontName: 'Arial', backgroundColor: '#ffffff', colors: spec.colors || [PALETTE.main], width: spec.width || 620, height: spec.height || 400,
    legend: n > 1 || spec.liveLegend ? { position: 'top', alignment: 'center', textStyle: { color: '#3E4C5E', fontSize: 11 } } : { position: 'none' },
  };
  const value = { format: spec.format || 'short', minorGridlines: { count: 0 }, baselineColor: '#9AA5B1', textStyle: { color: '#8A97A6', fontSize: 9 } };
  const cat = { textStyle: { color: '#3E4C5E', fontSize: 10 } };
  if (spec.kind === 'line') {
    value.gridlines = { color: '#EEF1F4', count: 4 };
    opts.vAxis = value; opts.hAxis = Object.assign(cat, { slantedText: true, slantedTextAngle: 45 });
    opts.lineWidth = 2; opts.pointSize = 0;
  } else {
    // Gridlines drawn in white: a gridline count of 0 left some charts blank in a real sheet.
    value.gridlines = { color: '#FFFFFF', count: 3 };
    // Room for the value labels at both ends: a label outside a negative bar sits left of (or under) it, so
    // without room it runs into the category names. Every bar has its value, so the value axis shows no numbers.
    const max = Math.max(Number(spec.max) || 0, 0), min = Math.min(Number(spec.min) || 0, 0), span = max - min;
    value.viewWindow = { min: min < 0 ? min - 0.22 * span : 0 };
    if (max > 0) value.viewWindow.max = min < 0 ? max + 0.22 * span : niceMax_(max * 1.25);
    value.textPosition = 'none';
    cat.gridlines = { count: 0 };
    opts[spec.kind === 'bar' ? 'hAxis' : 'vAxis'] = value;
    opts[spec.kind === 'bar' ? 'vAxis' : 'hAxis'] = cat;
    const series = {};
    for (let i = 0; i < n; i++) series[i] = { dataLabel: 'value', dataLabelPlacement: 'outsideEnd', dataLabelTextStyle: { fontSize: 9, color: dark } };
    opts.series = series;
    opts.bar = { groupWidth: n > 1 ? '80%' : '65%' };
  }
  Object.keys(opts).forEach(k => { b = b.setOption(k, opts[k]); });
  const ch = b.setPosition(spec.row, spec.col, 0, 0).build();
  sh.insertChart(ch);
  return ch;
}
function niceMax_(v) {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * p >= v - 1e-12) * p;
}
function chartSubtitle_(src) {
  const credit = String(getParam_('P_CREDIT') || '').trim();
  return `Source: ${src}` + (credit ? ` | Chart by ${credit}`.slice(0, 40) : '');
}
/** Short source for a subtitle: SAMPLE while the status says so. */
function src_(param, label) { return /SAMPLE/.test(String(getParam_(param))) ? 'SAMPLE data, not real' : label; }
function refreshChartCredits_() {
  SpreadsheetApp.getActive().getSheets().forEach(sh => sh.getCharts().forEach(ch => {
    const sub = String(ch.getOptions().get('subtitle') || '');
    if (!/^Source: /.test(sub)) return;
    const next = chartSubtitle_(sub.replace(/^Source: /, '').replace(/ \| Chart by .*$/, ''));
    if (next !== sub) sh.updateChart(ch.modify().setOption('subtitle', next).build());
  }));
}
function changeChartCredit() {
  requireBuilt_();
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Chart credit', `Name shown after "Chart by" under every chart title (now: "${getParam_('P_CREDIT')}"). Leave empty for none.`, ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  setParam_('P_CREDIT', res.getResponseText().trim());
  refreshChartCredits_();
  notify_('Chart credit updated on every chart.');
}
function redrawCharts() { requireBuilt_(); startBuild_('charts'); }
/** Removes the charts of a tab whose top-left corner is between two rows (to redraw them). */
function removeCharts_(sh, fromRow, toRow) {
  sh.getCharts().forEach(c => { const r = c.getContainerInfo().getAnchorRow(); if (r >= fromRow && r <= toRow) sh.removeChart(c); });
}
function maxOf_(vals) { return vals.reduce((m, r) => Math.max(m, ...r.map(num_)), 0); }
function minOf_(vals) { return vals.reduce((m, r) => Math.min(m, ...r.map(num_)), 0); }
function clearBelow_(sh, row, cols) {
  if (sh.getMaxRows() >= row) sh.getRange(row, 1, sh.getMaxRows() - row + 1, cols).clearContent().setBackground(null).setFontWeight('normal').setFontStyle('normal').setFontSize(10).setFontColor('#202124').setNumberFormat('General');
}
function noData_(sh, row, text) { note_(sh, row, 1, text || `No figures yet. Run ${APP.menu} › Get the real data (free).`); }
function rr_(key, col) { return `${APP.sheets[key]}!$${col}$${DATA_FIRST}:$${col}`; }

// ------------------------------------------------------------------ result tabs: built once (boxes, pickers, live formulas)
function buildResultTabs_(ss) {
  ['dashboard', 'report', 'prices', 'food', 'sales', 'openings', 'world', 'calendar'].forEach(k => { const sh = resetSheet_(ss, APP.sheets[k]); writeBanner_(sh, k); });
  buildCommunities_(ss); buildImports_(ss); buildHome_(ss); buildSurvey_(ss); buildPoster_(ss); buildNetwork_(ss);
  buildMarket_(ss); buildReach_(ss); buildCity_(ss); buildCosts_(ss); buildGermany_(ss);
  const widths = { dashboard: [300, 150, 520, 260], report: [780, 40], prices: [220, 130, 130, 130, 130, 130], food: [220, 150, 150, 150, 40, 120],
    sales: [360, 130, 130, 130, 130, 30], openings: [360, 130, 130, 160, 160, 160, 30], world: [200, 110, 130, 230, 300, 100, 100, 30],
    calendar: [150, 80, 320, 300, 320, 110, 320] };
  Object.keys(widths).forEach(k => widths[k].forEach((w, i) => ss.getSheetByName(APP.sheets[k]).setColumnWidth(i + 1, w)));
}

function buildCommunities_(ss) {
  const sh = resetSheet_(ss, APP.sheets.communities), L = commLayout_();
  writeBanner_(sh, 'communities');
  ensureRows_(sh, L.newFirst + 50);
  heading_(sh, L.T, '1. One home country over the years');
  picker_(sh, L.pick, 'Home country:', COUNTRIES.map(c => c[2]), 'PICK_NAT', 'Pick a country. The table and the chart change.').setValue('Nigeria');
  const P = `$B$${L.pick}`, code = `$C$${L.pick}`;
  sh.getRange(L.pick, 3).setFormula(`=IFERROR(INDEX(${countriesRange_('A')},MATCH(${P},${countriesRange_('C')},0)),"")`).setFontColor('#9AA5B1');
  steps_(sh, L.pick + 2, 1, ['Step 1: pick a home country in the yellow cell.' + '   ' + 'Step 2: the green line confirms it; table and chart change.']);  // one line under the picker: a chart sits to the right
  const last = L.first + L.n - 1, yrs = `$A$${L.first}:$A$${last}`;
  nowShowing_(sh.getRange(L.show, 1), `=IF(${code}="","Pick a country from the list.",IF(OR(COUNT(${yrs})=0,COUNTIFS(${rr_('rawPop', 'B')},${code})=0),` +
    `"NOW SHOWING: "&${P}&" – no figures yet: run Get the real data.","NOW SHOWING: "&${P}&" – "&TEXT(INDEX($B$${L.first}:$B$${last},COUNT(${yrs})),"#,##0")&` +
    `" citizens living in Germany on 1 January "&MAX(${yrs})))`);
  header_(sh.getRange(L.head, 1, 1, 3), ['Year (1 January)', 'Citizens in Germany', 'Change on the year before']);
  sh.getRange(L.head, 2).setFormula(`="Citizens of "&${P}`);
  for (let r = L.first; r <= last; r++) {
    const f = `SUMIFS(${rr_('rawPop', 'D')},${rr_('rawPop', 'A')},$A${r},${rr_('rawPop', 'B')},${code})`;
    sh.getRange(r, 2).setFormula(`=IF($A${r}="","",IF(COUNTIFS(${rr_('rawPop', 'A')},$A${r},${rr_('rawPop', 'B')},${code})=0,"",${f}))`);
    sh.getRange(r, 3).setFormula(r === L.first ? '=""' : `=IF(OR(B${r}="",B${r - 1}=""),"",IFERROR(B${r}/B${r - 1}-1,""))`);
  }
  sh.getRange(L.first, 2, L.n, 1).setNumberFormat(FMT.count);
  sh.getRange(L.first, 3, L.n, 1).setNumberFormat(FMT.pct);
  [200, 150, 150, 130, 130, 160].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildImports_(ss) {
  const sh = resetSheet_(ss, APP.sheets.imports), L = importsLayout_();
  writeBanner_(sh, 'imports');
  ensureRows_(sh, L.prodFirst + 60);
  heading_(sh, L.T, '1. One product over the years');
  picker_(sh, L.pick, 'Product:', PRODUCTS.map(p => p[1]), 'PICK_PRODUCT', 'Pick a product. The tables and charts change.').setValue('Yams');
  const P = `$B$${L.pick}`, code = `$C$${L.pick}`, last = L.first + L.n - 1;
  sh.getRange(L.pick, 3).setFormula(`=IFERROR("HS"&TEXT(INDEX(Products!$A$${top_('products') + 1}:$A,MATCH(${P},Products!$B$${top_('products') + 1}:$B,0)),"000000"),"")`).setFontColor('#9AA5B1');
  steps_(sh, L.pick + 2, 1, ['Step 1: pick a product in the yellow cell.' + '   ' + 'Step 2: the green line confirms it; tables and charts change.']);  // one line under the picker: a chart sits to the right
  nowShowing_(sh.getRange(L.show, 1), `=IF(${code}="","Pick a product from the list.",IF(OR(B${last}="",B${last}=0),` +
    `"NOW SHOWING: "&${P}&" – no EU imports from Africa in "&P_YEAR&" (check its code on Products, or run Get the real data).",` +
    `"NOW SHOWING: "&${P}&" – EU imports from Africa "&TEXT(B${last},"#,##0")&" € in "&P_YEAR&", at "&TEXT(D${last},"0.00")&" € per kg at the border."))`);
  header_(sh.getRange(L.head, 1, 1, 6), ['Year', 'EU imports from Africa (€)', 'Quantity (kg)', 'Price at the border (€ per kg)', 'Germany direct (€)', 'Africa\'s share of EU imports from outside the EU']);
  sh.getRange(L.head, 2).setFormula(`="EU imports from Africa: "&${P}`);
  sh.getRange(L.head, 4).setFormula(`="€ per kg: "&${P}`);
  const sum = (col, r, rep, part) => `SUMIFS(${rr_('rawImports', col)},${rr_('rawImports', 'A')},$A${r},${rr_('rawImports', 'G')},${code}` +
    (rep ? `,${rr_('rawImports', 'B')},"${rep}"` : '') + `,${rr_('rawImports', 'F')},"${part}")`;
  for (let r = L.first; r <= last; r++) {
    sh.getRange(r, 2).setFormula(`=IF($A${r}="","",${sum('D', r, 'EU', '<>EXT')})`);
    sh.getRange(r, 3).setFormula(`=IF($A${r}="","",${sum('E', r, 'EU', '<>EXT')})`);
    sh.getRange(r, 4).setFormula(`=IF($A${r}="","",IFERROR(B${r}/C${r},""))`);
    sh.getRange(r, 5).setFormula(`=IF($A${r}="","",${sum('D', r, 'DE', '<>EXT')})`);
    sh.getRange(r, 6).setFormula(`=IF($A${r}="","",IFERROR(MIN(1,B${r}/${sum('D', r, '', 'EXT')}),""))`);
  }
  [FMT.eur, FMT.kg, FMT.eurKg, FMT.eur, FMT.pct0].forEach((f, j) => sh.getRange(L.first, j + 2, L.n, 1).setNumberFormat(f));
  heading_(sh, L.supHead - 1, '2. Main African suppliers of this product to the EU (analysis year)');
  header_(sh.getRange(L.supHead, 1, 1, 2), ['Supplier country', 'EU imports (€)']);
  sh.getRange(L.supHead, 2).setFormula(`="EU imports from Africa (€): "&${P}`);
  sh.getRange(L.supFirst, 1).setFormula(`=IFERROR(ARRAY_CONSTRAIN(SORT(FILTER(${APP.sheets.rawImports}!$C$${DATA_FIRST}:$D,${rr_('rawImports', 'A')}=P_YEAR,` +
    `${rr_('rawImports', 'B')}="EU",${rr_('rawImports', 'G')}=${code},${rr_('rawImports', 'F')}<>"EXT"),2,FALSE),${L.supN},2),"No African supplier for this product in the analysis year.")`);
  sh.getRange(L.supFirst, 2, L.supN, 1).setNumberFormat(FMT.eur);
  [200, 160, 140, 150, 140, 170, 30].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildHome_(ss) {
  const sh = resetSheet_(ss, APP.sheets.home), L = homeLayout_();
  writeBanner_(sh, 'home');
  ensureRows_(sh, L.mFirst + 80);
  heading_(sh, L.T, '1. One country over the years');
  picker_(sh, L.pick, 'Country:', COUNTRIES.map(c => c[2]), 'PICK_HOME', 'Pick a country. The table and the charts change.').setValue('Nigeria');
  const P = `$B$${L.pick}`, code = `$C$${L.pick}`, yRow = L.first + 6;
  sh.getRange(L.pick, 3).setFormula(`=IFERROR(INDEX(${countriesRange_('B')},MATCH(${P},${countriesRange_('C')},0)),"")`).setFontColor('#9AA5B1');
  sh.getRange(L.pick, 4).setFormula(`=IFERROR(INDEX(${countriesRange_('E')},MATCH(${P},${countriesRange_('C')},0)),"")`).setFontColor('#9AA5B1');
  steps_(sh, L.pick + 2, 1, ['Step 1: pick a country in the yellow cell.' + '   ' + 'Step 2: the green line confirms it; table and charts change.']);  // one line under the picker: a chart sits to the right
  nowShowing_(sh.getRange(L.show, 1), `=IF(${code}="","Pick a country from the list.",IF(B${yRow}="","NOW SHOWING: "&${P}&" – no currency figure for "&P_YEAR&" yet (World Bank).",` +
    `"NOW SHOWING: "&${P}&" – 1 euro = "&TEXT(B${yRow},"#,##0.00")&" "&$D$${L.pick}&" on average in "&P_YEAR&"."))`);
  header_(sh.getRange(L.head, 1, 1, 5), ['Year', 'Local currency per euro', 'Inflation (last year = IMF estimate)', 'Money sent home (USD)', 'Cost of receiving 200 USD']);
  sh.getRange(L.head, 2).setFormula(`=${P}&": local currency per euro"`);
  sh.getRange(L.head, 3).setFormula(`=${P}&": inflation"`);
  const f = (key, r, scale) => `=IF($A${r}="","",IF(COUNTIFS(${rr_('rawHome', 'A')},${code},${rr_('rawHome', 'C')},"${key}",${rr_('rawHome', 'D')},$A${r})=0,"",` +
    `SUMIFS(${rr_('rawHome', 'E')},${rr_('rawHome', 'A')},${code},${rr_('rawHome', 'C')},"${key}",${rr_('rawHome', 'D')},$A${r})${scale || ''}))`;
  for (let r = L.first; r < L.first + L.n; r++) {
    sh.getRange(r, 2).setFormula(f('FX_EUR', r)); sh.getRange(r, 3).setFormula(f('INFL', r));
    sh.getRange(r, 4).setFormula(f('REMIT', r)); sh.getRange(r, 5).setFormula(f('COST_IN', r, '/100'));
  }
  [FMT.rate, FMT.pct, FMT.usd, FMT.pct].forEach((x, j) => sh.getRange(L.first, j + 2, L.n, 1).setNumberFormat(x));
  [200, 150, 150, 150, 150, 120, 130, 140, 150, 140].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildNetwork_(ss) {
  const sh = resetSheet_(ss, APP.sheets.network), L = networkLayout_();
  writeBanner_(sh, 'network');
  ensureRows_(sh, L.cmpFirst + 20);
  heading_(sh, L.pick - 1, '4. One shop compared with the network (for advising that shop only – never share)');
  picker_(sh, L.pick, 'Shop reference:', ['—'], 'PICK_SHOP', 'Pick a shop reference. The comparison changes.').setValue('—');
  steps_(sh, L.pick + 2, 1, ['Step 1: pick a shop reference in the yellow cell.' + '   ' + 'Step 2: the green line confirms it; the table changes.']);  // one line under the picker: a chart sits to the right
  const shops = rr_('netShops', 'A'), min = 'MAX(5,P_MIN_SHOPS)';
  nowShowing_(sh.getRange(L.show, 1), `=IF(COUNTA(${shops})<${min},"The comparison shows when at least "&${min}&" shops share data. Now: "&COUNTA(${shops})&".",` +
    `IF(ISNUMBER(MATCH(PICK_SHOP,${shops},0)),"NOW SHOWING: "&PICK_SHOP&" compared with the median of "&COUNTA(${shops})&" shops.","Pick a shop reference from the list."))`);
  header_(sh.getRange(L.cmpHead, 1, 1, 4), ['Measure', 'This shop', 'Network median', 'Reading']);
  const M = [['Sales last 30 days (€)', 'F', FMT.eur], ['Margin % (last 30 days)', 'G', FMT.pct], ['Stock value (€)', 'E', FMT.eur],
    ['Products in stock', 'D', FMT.count], ['Products close to expiry (fewer is better)', 'H', FMT.count], ['Slow movers (fewer is better)', 'I', FMT.count]];
  M.forEach(([label, col, fmt], i) => {
    const r = L.cmpFirst + i;
    sh.getRange(r, 1).setValue(label);
    sh.getRange(r, 2).setFormula(`=IFERROR(INDEX(${rr_('netShops', col)},MATCH(PICK_SHOP,${shops},0)),"")`).setNumberFormat(fmt);
    sh.getRange(r, 3).setFormula(`=IF(COUNTA(${shops})<${min},"",IFERROR(MEDIAN(${rr_('netShops', col)}),""))`).setNumberFormat(fmt);
    sh.getRange(r, 4).setFormula(`=IF(OR(B${r}="",C${r}=""),"",IF(B${r}>C${r},"Above the network median",IF(B${r}<C${r},"Below the network median","At the median")))`);
  });
  [300, 150, 150, 220, 120].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildMarket_(ss) {
  const sh = resetSheet_(ss, APP.sheets.market), L = marketLayout_();
  writeBanner_(sh, 'market');
  ensureRows_(sh, L.end + 5);
  [330, 150, 120, 110, 130, 90, 130, 90, 120, 30].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

// The wider circle: [group, low, middle, high (per 100 African citizens), share of their spending that counts, why]. Row 1 is the official count.
const REACH_ROWS = [
  ['Africans who became German citizens (official count, part 1)', '', '', '', 1, 'Official count of the last 20 years: a lower bound, because earlier years and their children are missing. They shop like the core community.'],
  ['Partners without an African passport (per 100 African citizens)', 5, 10, 20, 0.5, 'Guess. Many Africans in Germany live with a German or other non-African partner. No official figure by country exists.'],
  ['Children with a German passport in African families (per 100 African citizens)', 10, 20, 35, 0.75, 'Guess. Children of mixed couples, and children born in Germany who got a German passport at birth, are not counted as African citizens.'],
  ['Wider circle: friends, colleagues, neighbours (per 100 African citizens)', 10, 30, 60, 0.05, 'Guess. People who buy now and then, for example for a party or hair products. Only a small share of their spending counts.'],
];
function buildReach_(ss) {
  const sh = resetSheet_(ss, APP.sheets.reach), L = reachLayout_(), F = L.facts, I = L.inFirst, O = L.outFirst;
  writeBanner_(sh, 'reach');
  ensureRows_(sh, L.cFirst + 30);
  heading_(sh, L.T, '1. What we can prove (official figures)');
  header_(sh.getRange(F, 1, 1, 3), ['What', 'Value', 'Source']);
  heading_(sh, L.inT, '2. Who else buys – our estimates (change the yellow cells)');
  header_(sh.getRange(L.inHead, 1, 1, 6), ['Group', 'Low', 'Middle', 'High', 'Share of their food and care spending that counts', 'Why this number']);
  REACH_ROWS.forEach((x, i) => {
    const r = I + i;
    sh.getRange(r, 1).setValue(x[0]).setWrap(true);
    if (i === 0) ['B', 'C', 'D'].forEach((c, j) => sh.getRange(r, 2 + j).setFormula(`=IF($B$${F + 2}="","",$B$${F + 2})`).setFontColor('#5f6b7a').setNumberFormat(FMT.count));
    else sh.getRange(r, 2, 1, 3).setValues([[x[1], x[2], x[3]]]).setBackground(APP.color.input).setNumberFormat('#,##0.#');
    sh.getRange(r, 5).setValue(x[4]).setBackground(APP.color.input).setNumberFormat(FMT.pct0);
    sh.getRange(r, 6).setValue(x[5]).setWrap(true).setFontStyle('italic').setFontColor('#5f6b7a').setVerticalAlignment('top');
  });
  ss.setNamedRange('REACH_INPUTS', sh.getRange(I, 2, REACH_ROWS.length, 4));
  note_(sh, I + REACH_ROWS.length, 1, 'Yellow cells are yours: change them when you know better (for example from talks with shop owners). Everything below updates at once.');
  heading_(sh, L.outT, '3. People and extra market a year');
  header_(sh.getRange(L.outHead, 1, 1, 7), ['Group', 'People – low', 'People – middle', 'People – high', 'Extra market a year – low', 'Extra market – middle', 'Extra market – high']);
  const short = ['Africans who became German', 'Partners', 'Children with a German passport', 'Friends, colleagues, neighbours'];
  short.forEach((t, i) => {
    const r = O + i;
    sh.getRange(r, 1).setValue(t);
    ['B', 'C', 'D'].forEach((c, j) => {
      sh.getRange(r, 2 + j).setFormula(i === 0 ? `=IFERROR(${c}${I}+0,"")` : `=IFERROR(${c}${I + i}/100*$B$${F + 1},"")`).setNumberFormat(FMT.count);
      sh.getRange(r, 5 + j).setFormula(`=IFERROR(${colLetter_(2 + j)}${r}*$B$${F + 3}*$E$${I + i},"")`).setNumberFormat(FMT.eurB);
    });
  });
  sh.getRange(L.total, 1).setValue('The whole wider circle').setFontWeight('bold');
  for (let j = 2; j <= 7; j++) sh.getRange(L.total, j).setFormula(`=SUM(${colLetter_(j)}${O}:${colLetter_(j)}${O + 3})`).setNumberFormat(j < 5 ? FMT.count : FMT.eurB).setFontWeight('bold');
  heading_(sh, L.mT, '4. The market with the wider circle (an estimate)');
  header_(sh.getRange(L.mHead, 1, 1, 4), ['Market a year', 'Low', 'Middle', 'High']);
  sh.getRange(L.mFirst, 1, 3, 1).setValues([['Verified market (official figures only)'], ['With the wider circle (estimate)'], ['The wider circle adds']]);
  ['B', 'C', 'D'].forEach((c, j) => {
    sh.getRange(L.mFirst, 2 + j).setFormula(`=$B$${F + 4}`).setNumberFormat(FMT.eurB);
    sh.getRange(L.mFirst + 1, 2 + j).setFormula(`=IFERROR(${c}${L.mFirst}+${colLetter_(5 + j)}${L.total},"")`).setNumberFormat(FMT.eurB).setFontWeight('bold');
    sh.getRange(L.mFirst + 2, 2 + j).setFormula(`=IFERROR(${c}${L.mFirst + 1}/${c}${L.mFirst}-1,"")`).setNumberFormat(FMT.pct0);
  });
  heading_(sh, L.cT, 'Chart data: the market step by step (middle estimate)');
  header_(sh.getRange(L.cHead, 1, 1, 2), ['Step', 'Market a year (middle)']);
  const steps = [['Verified market', `=$B$${F + 4}`], ['+ Africans who became German', `=F${O}`], ['+ Partners', `=F${O + 1}`],
    ['+ Children with a German passport', `=F${O + 2}`], ['+ Friends, colleagues, neighbours', `=F${O + 3}`], ['Total with the wider circle', `=C${L.mFirst + 1}`]];
  steps.forEach(([t, f], i) => { sh.getRange(L.cFirst + i, 1).setValue(t); sh.getRange(L.cFirst + i, 2).setFormula(f).setNumberFormat(FMT.eurB); });
  [420, 110, 110, 110, 150, 330, 150, 30].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
// City_Potential assumptions: [label, default, format, why]. The last row is worked out (grey).
const CITY_INPUTS = [
  ['Share of food and personal-care spending that goes to African shops', 0.2, '0%', 'Guess. Most customers also buy at Aldi, Lidl or Rewe. Ask shop owners and customers, then change it.'],
  ['Sales a small African shop needs a year to live well', 250000, '€#,##0', 'Guess for a shop of about 60–100 m² with the owner and one helper. The business statistics average (Business_Costs) is higher because it includes bigger shops.'],
  ['Sales an African supermarket needs a year', 3000000, '€#,##0', 'Guess for about 600–1,000 m² with 10–15 staff. Supermarkets keep a smaller margin, so they need much more sales.'],
  ['Share of eating-out spending that goes to African restaurants', 0.1, '0%', 'Guess. Restaurants also have many customers who are not African – this counts only what African customers spend.'],
  ['Sales an African restaurant needs a year', 300000, '€#,##0', 'Guess for a restaurant with about 40 seats.'],
  ['Add the wider circle (Household_Reach, middle estimate)?', 'No', null, 'No = only the verified market (our main figure). Yes = with the estimate for families and friends.'],
];
function buildCity_(ss) {
  const sh = resetSheet_(ss, APP.sheets.city), L = cityLayout_(), I = L.inFirst, RL = reachLayout_();
  writeBanner_(sh, 'city');
  ensureRows_(sh, L.chartT + 2 * CHART_ROWS + 5);
  heading_(sh, L.T, '1. Your assumptions (change the yellow cells)');
  header_(sh.getRange(L.inHead, 1, 1, 3), ['Assumption', 'Value', 'Why this number']);
  CITY_INPUTS.forEach((x, i) => {
    sh.getRange(I + i, 1).setValue(x[0]).setWrap(true);
    const c = sh.getRange(I + i, 2).setValue(x[1]).setBackground(APP.color.input).setFontWeight('bold');
    if (x[2]) c.setNumberFormat(x[2]); else dropdown_(c, ['No', 'Yes']);
    sh.getRange(I + i, 3).setValue(x[3]).setFontStyle('italic').setFontColor('#5f6b7a').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  });
  const f = I + CITY_INPUTS.length;
  sh.getRange(f, 1).setValue('Market used below: verified × this factor');
  sh.getRange(f, 2).setFormula(`=IF($B$${I + 5}="Yes",IFERROR(${APP.sheets.reach}!C${RL.mFirst + 1}/${APP.sheets.reach}!C${RL.mFirst},1),1)`).setNumberFormat('0.00"×"').setFontColor('#5f6b7a');
  sh.getRange(f, 3).setValue('1.00× = verified market only. Worked out, do not type here.').setFontStyle('italic').setFontColor('#5f6b7a');
  ss.setNamedRange('CITY_INPUTS', sh.getRange(I, 2, CITY_INPUTS.length, 1));
  [330, 130, 130, 130, 130, 130, 110, 110, 110, 120, 120, 100, 300, 230, 30].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
// ------------------------------------------------------------------ Sales_Trends, Openings_Closures, World_Food_Prices: downloads (Raw_Trends)
const TREND_TOPICS = { tRETAIL: 'RETAIL', tREST: 'REST', tBIZ: 'BIZ', tFAO: 'FAO' };
const FAO_GROUPS = [['FOOD', 'Food (all)', 'Everything below together'], ['CEREALS', 'Cereals', 'Rice, maize, wheat flour, semolina'],
  ['OILS', 'Vegetable oils', 'Palm oil, sunflower and soy oil, groundnut oil'], ['SUGAR', 'Sugar', 'Sugar, drinks, sweets'],
  ['MEAT', 'Meat', 'Chicken, goat, beef, fish is not in it'], ['DAIRY', 'Dairy', 'Milk powder, evaporated milk, butter']];
function trendUrls_(Y) {
  const E = URLS.eurostat;
  return [
    ['tRETAIL', `${E}sts_trtu_m?geo=DE&nace_r2=G47_FOOD&indic_bt=VOL_SLS&indic_bt=NETTUR&s_adj=CA&unit=I21&sinceTimePeriod=${Y - 3}-01`],
    ['tREST', `${E}sts_setu_m?geo=DE&nace_r2=I56&indic_bt=VOL_SLS&indic_bt=NETTUR&s_adj=CA&unit=I21&sinceTimePeriod=${Y - 3}-01`],
    ['tBIZ', `${E}sts_rb_q?geo=DE&nace_r2=G&nace_r2=I&nace_r2=B-S_X_O_S94&indic_bt=REG&indic_bt=BKRT&s_adj=SCA&unit=I21&sinceTimePeriod=${Y - 4}-Q1`],
    ['tFAO', URLS.fao, 'csv'],
  ];
}
/** Raw_Trends rows from one answer: [topic, code, name, period, value, source]. */
function parseTrend_(key, d) {
  if (key === 'tFAO') return parseFao_(d);
  const rows = jsonStatRows_(d), topic = TREND_TOPICS[key];
  const src = { tRETAIL: 'Eurostat sts_trtu_m', tREST: 'Eurostat sts_setu_m', tBIZ: 'Eurostat sts_rb_q' }[key];
  const lab = (dim, code) => (rows.labels[dim] || {})[code] || code;
  return rows.map(r => key === 'tBIZ'
    ? [topic, `${r.nace_r2}|${r.indic_bt}`, `${lab('nace_r2', r.nace_r2)}: ${lab('indic_bt', r.indic_bt)}`, String(r.time), r.value, src]
    : [topic, r.indic_bt, lab('indic_bt', r.indic_bt), String(r.time), r.value, src]);
}
/** The FAO Food Price Index file (CSV): a few title lines, a header with the groups, then one line per month. */
function parseFao_(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => splitCsv_(l));
  const h = lines.findIndex(c => c.some(x => /cereal/i.test(x)) && c.some(x => /sugar/i.test(x)));
  if (h < 0) throw new Error('the FAO file has no header with Cereals and Sugar');
  const col = {};
  lines[h].forEach((x, j) => {
    const t = x.toLowerCase();
    const g = /food price index|^food$/.test(t) ? 'FOOD' : /cereal/.test(t) ? 'CEREALS' : /oil/.test(t) ? 'OILS' : /sugar/.test(t) ? 'SUGAR' : /meat/.test(t) ? 'MEAT' : /dairy/.test(t) ? 'DAIRY' : '';
    if (g && col[g] === undefined) col[g] = j;
  });
  if (col.FOOD === undefined) col.FOOD = 1;
  const name = {}; FAO_GROUPS.forEach(g => { name[g[0]] = g[1]; });
  const out = [], minY = new Date().getFullYear() - 10;
  lines.slice(h + 1).forEach(c => {
    const m = faoMonth_(c[0]);
    if (!m || Number(m.slice(0, 4)) < minY) return;
    Object.keys(col).forEach(g => { const v = Number(String(c[col[g]] || '').replace(',', '.')); if (c[col[g]] !== '' && isFinite(v) && v > 0) out.push(['FAO', g, name[g], m, v, 'FAO Food Price Index']); });
  });
  // FAO has moved the file before, and the old address kept an old file: never show stale prices as new.
  const newest = out.reduce((a, r) => (r[3] > a ? r[3] : a), ''), d = new Date(), limit = new Date(d.getFullYear(), d.getMonth() - 9, 1);
  const lim = `${limit.getFullYear()}-${String(limit.getMonth() + 1).padStart(2, '0')}`;
  if (!newest || newest < lim) throw new Error(`the FAO file is out of date (newest month ${newest || 'none'}); FAO may have moved it – see Data_Sources`);
  return out;
}
function splitCsv_(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if ((ch === ',' || ch === ';') && !q) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}
/** "1990-01", "1990-01-01", "01/1990", "1/1/1990" or "Jan-90" → "1990-01". */
function faoMonth_(s) {
  s = String(s || '').trim();
  let m = /^(\d{4})-(\d{1,2})(-\d{1,2})?$/.exec(s); if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
  m = /^(\d{1,2})\/(\d{4})$/.exec(s); if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  m = /^(\d{1,2})\/\d{1,2}\/(\d{4})$/.exec(s); if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  m = /^([A-Za-z]{3})[- ](\d{2,4})$/.exec(s);
  if (m) { const k = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1].toLowerCase()); if (k >= 0) { const y = m[2].length === 2 ? (Number(m[2]) > 50 ? 1900 : 2000) + Number(m[2]) : Number(m[2]); return `${y}-${String(k + 1).padStart(2, '0')}`; } }
  return '';
}
function readText_(res) {
  const code = res.getResponseCode(), text = res.getContentText();
  if (code !== 200) throw new Error(`the website answered ${code}`);
  if (/^\s*</.test(text)) throw new Error('the answer was a web page, not the data file');
  return text;
}
function sampleTrend_(rnd, S) {
  const out = [], now = new Date();
  for (let k = 35; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth() - 2 - k, 1), m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, t = 35 - k;
    const season = Math.sin((d.getMonth() + 1) / 12 * 2 * Math.PI) * 3, r = () => (rnd() - 0.5) * 2;
    out.push(['RETAIL', 'VOL_SLS', 'Volume of sales', m, Math.round((96 + season + r()) * 10) / 10, S], ['RETAIL', 'NETTUR', 'Net turnover', m, Math.round((112 + t * 0.35 + season + r()) * 10) / 10, S]);
    out.push(['REST', 'VOL_SLS', 'Volume of sales', m, Math.round((92 + season * 2 + r()) * 10) / 10, S], ['REST', 'NETTUR', 'Net turnover', m, Math.round((118 + t * 0.4 + season * 2 + r()) * 10) / 10, S]);
    [['FOOD', 125], ['CEREALS', 112], ['OILS', 150], ['SUGAR', 115], ['MEAT', 118], ['DAIRY', 140]].forEach(([g, b]) =>
      out.push(['FAO', g, FAO_GROUPS.filter(x => x[0] === g)[0][1], m, Math.round((b + Math.sin(t / 6 + b) * 8 + r() * 2) * 10) / 10, S]));
  }
  for (let k = 15; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth() - 4 - 3 * k, 1), q = `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`, t = 15 - k;
    [['G|REG', 92], ['G|BKRT', 110 + t * 3], ['I|REG', 98], ['I|BKRT', 120 + t * 4], ['B-S_X_O_S94|BKRT', 115 + t * 3]].forEach(([code, v]) =>
      out.push(['BIZ', code, code, q, Math.round((v + (rnd() - 0.5) * 8) * 10) / 10, S]));
  }
  return out;
}
/** Every trend topic as { code: { period: value } }, with the periods sorted. */
function trendData_() {
  const by = {};
  readRaw_('rawTrend').forEach(r => {
    const t = String(r[0]), c = String(r[1]), p = String(r[3]);
    by[t] = by[t] || { periods: [], v: {} }; by[t].v[c] = by[t].v[c] || {};
    if (by[t].periods.indexOf(p) < 0) by[t].periods.push(p);
    by[t].v[c][p] = num_(r[4]);
  });
  Object.keys(by).forEach(t => by[t].periods.sort());
  return by;
}
/** Change of the newest period on the same period a year before (12 months or 4 quarters back). */
function yoy_(series, periods, back) {
  const have = periods.filter(p => series && series[p] > 0);
  if (!have.length) return { p: '', v: '', ch: '' };
  const p = have[have.length - 1], i = periods.indexOf(p), b = periods[i - back];
  return { p, v: series[p], ch: b && series[b] > 0 ? series[p] / series[b] - 1 : '' };
}
function fmtPct_(x) { return x === '' ? 'no figure' : `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(1)}%`; }
function trendLayout_(key) {
  const T = top_(key), facts = T + 1, factsN = 6, read = facts + factsN + 2, monT = Math.max(read + 3, facts + CHART_ROWS + 1), monHead = monT + 1, monFirst = monHead + 1;
  return { T, facts, factsN, read, monT, monHead, monFirst, monN: 36 };
}
function writeSales_(ss) {
  const sh = ss.getSheetByName(APP.sheets.sales), L = trendLayout_('sales'), D = trendData_(), S = src_('P_TREND_STATUS', 'Eurostat sts_trtu_m, sts_setu_m');
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 8);
  heading_(sh, L.T, '1. Are food shops and restaurants in Germany selling more? (newest month against the same month a year before)');
  const R = D.RETAIL, Q = D.REST;
  if (!R && !Q) return noData_(sh, L.facts);
  const f = (t, c) => t ? yoy_(t.v[c], t.periods, 12) : { p: '', v: '', ch: '' };
  const rv = f(R, 'VOL_SLS'), re = f(R, 'NETTUR'), qv = f(Q, 'VOL_SLS'), qe = f(Q, 'NETTUR'), gap = (e, v) => e.ch === '' || v.ch === '' ? '' : e.ch - v.ch;
  const facts = [
    [`Food shops: sales in euros (${re.p})`, re.ch, 'What the tills take in, prices included.'],
    [`Food shops: what people really buy, prices taken out (${rv.p})`, rv.ch, 'Volume of sales: the same basket at the same prices.'],
    ['Food shops: part that is only higher prices', gap(re, rv), 'Euros minus volume. Big = people pay more but do not buy more.'],
    [`Restaurants, cafés, snack bars: sales in euros (${qe.p})`, qe.ch, 'Food and drink service (NACE 56), prices included.'],
    [`Restaurants, cafés, snack bars: real volume (${qv.p})`, qv.ch, 'Prices taken out.'],
    ['Restaurants: part that is only higher prices', gap(qe, qv), 'Euros minus volume.'],
  ];
  table_(sh, L.facts, 1, ['What', 'Change on a year before', 'What it means'], facts, [null, FMT.pct, null]);
  const word = x => x === '' ? 'no figure' : x > 0.01 ? 'more' : x < -0.01 ? 'less' : 'about the same';
  sh.getRange(L.read, 1).setValue(`Food shops in ${rv.p || 'the newest month'}: sales in euros ${fmtPct_(re.ch)}, real volume ${fmtPct_(rv.ch)} on a year before – people buy ${word(rv.ch)}. ` +
    `Restaurants: euros ${fmtPct_(qe.ch)}, volume ${fmtPct_(qv.ch)}.`).setFontWeight('bold').setFontColor('#0d652d').setBackground('#e6f4ea').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const months = [...new Set([].concat(R ? R.periods : [], Q ? Q.periods : []))].sort().slice(-L.monN), g = (t, c, p) => (t && t.v[c] && t.v[c][p]) || '';
  heading_(sh, L.monT, '2. Month by month (index, 2021 = 100; calendar adjusted)');
  sh.getRange(L.monFirst, 1, L.monN, 1).setNumberFormat('@');
  table_(sh, L.monHead, 1, ['Month', 'Food shops: euros', 'Food shops: volume', 'Restaurants: euros', 'Restaurants: volume'],
    months.map(p => [p, g(R, 'NETTUR', p), g(R, 'VOL_SLS', p), g(Q, 'NETTUR', p), g(Q, 'VOL_SLS', p)]), [null, '0.0', '0.0', '0.0', '0.0']);
  const n = months.length + 1, a = months[0] || '', b = months[months.length - 1] || '';
  if (months.length) {
    chart_(sh, { kind: 'line', ranges: [sh.getRange(L.monHead, 1, n, 1), sh.getRange(L.monHead, 2, n, 2)], series: 2, format: '0',
      colors: [PALETTE.accent, PALETTE.main], title: `Food shops in Germany: sales in euros and real volume, ${a} to ${b}`, src: S, row: L.facts, col: 7, height: 400 });
    chart_(sh, { kind: 'line', ranges: [sh.getRange(L.monHead, 1, n, 1), sh.getRange(L.monHead, 4, n, 2)], series: 2, format: '0',
      colors: [PALETTE.accent, PALETTE.clay], title: `Restaurants, cafés, snack bars: euros and real volume, ${a} to ${b}`, src: S, row: L.facts + CHART_ROWS, col: 7, height: 400 });
  }
  note_(sh, L.monFirst + months.length + 1, 1, 'Index 2021 = 100: 110 means 10% more than the average of 2021. Food shops = NACE 47.11 food part and 47.2 (all food shops, supermarkets included).');
}
function writeOpenings_(ss) {
  const sh = ss.getSheetByName(APP.sheets.openings), L = trendLayout_('openings'), D = trendData_(), S = src_('P_TREND_STATUS', 'Eurostat sts_rb_q');
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 8);
  heading_(sh, L.T, '1. New businesses and bankruptcies in Germany (newest quarter against the same quarter a year before)');
  const B = D.BIZ;
  if (!B) return noData_(sh, L.facts);
  const f = c => yoy_(B.v[c], B.periods, 4), tr = f('G|REG'), tb = f('G|BKRT'), ir = f('I|REG'), ib = f('I|BKRT'), ab = f('B-S_X_O_S94|BKRT');
  const facts = [
    [`Trade (shops and wholesale): new businesses (${tr.p})`, tr.ch, tr.v, 'Registrations of new businesses.'],
    [`Trade: bankruptcies (${tb.p})`, tb.ch, tb.v, 'Bankruptcy declarations.'],
    [`Restaurants and hotels: new businesses (${ir.p})`, ir.ch, ir.v, 'NACE I: food service and accommodation.'],
    [`Restaurants and hotels: bankruptcies (${ib.p})`, ib.ch, ib.v, ''],
    [`All businesses: bankruptcies (${ab.p})`, ab.ch, ab.v, 'Industry, building and services together, for comparison.'],
  ];
  table_(sh, L.facts, 1, ['What', 'Change on a year before', 'Index (2021 = 100)', 'Note'], facts, [null, FMT.pct, '0', null]);
  sh.getRange(L.read, 1).setValue(`Bankruptcies in trade are at ${tb.v === '' ? '–' : Math.round(tb.v)} (2021 = 100), ${fmtPct_(tb.ch)} on a year before; restaurants and hotels at ${ib.v === '' ? '–' : Math.round(ib.v)}, ${fmtPct_(ib.ch)}. ` +
    (tb.v > 120 || ib.v > 120 ? 'Many more businesses fail than in 2021: working alone is risky – buying together lowers costs.' : 'Watch the trend every quarter.'))
    .setFontWeight('bold').setFontColor('#0d652d').setBackground('#e6f4ea').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const qs = B.periods.slice(-16), g = (c, p) => (B.v[c] && B.v[c][p]) || '';
  heading_(sh, L.monT, '2. Quarter by quarter (index, 2021 = 100; seasonally adjusted)');
  table_(sh, L.monHead, 1, ['Quarter', 'Trade: new', 'Trade: bankruptcies', 'Restaurants and hotels: new', 'Restaurants and hotels: bankruptcies', 'All businesses: bankruptcies'],
    qs.map(p => [p, g('G|REG', p), g('G|BKRT', p), g('I|REG', p), g('I|BKRT', p), g('B-S_X_O_S94|BKRT', p)]), [null, '0', '0', '0', '0', '0']);
  const n = qs.length + 1, a = qs[0] || '', b = qs[qs.length - 1] || '';
  if (qs.length) {
    chart_(sh, { kind: 'line', ranges: [sh.getRange(L.monHead, 1, n, 1), sh.getRange(L.monHead, 3, n, 1), sh.getRange(L.monHead, 5, n, 2)], series: 3, format: '0',
      colors: [PALETTE.clay, PALETTE.accent, PALETTE.slate], title: `Bankruptcies in Germany: trade, restaurants and hotels, all (2021 = 100), ${a} to ${b}`, src: S, row: L.facts, col: 8, height: 400 });
    chart_(sh, { kind: 'line', ranges: [sh.getRange(L.monHead, 1, n, 1), sh.getRange(L.monHead, 2, n, 1), sh.getRange(L.monHead, 4, n, 1)], series: 2, format: '0',
      colors: [PALETTE.main, PALETTE.blue], title: `New businesses in Germany: trade, restaurants and hotels (2021 = 100), ${a} to ${b}`, src: S, row: L.facts + CHART_ROWS, col: 8, height: 400 });
  }
  note_(sh, L.monFirst + qs.length + 1, 1, 'An index, not a number of businesses: 150 = half as many again as in 2021. Trade also includes car dealers and wholesale; NACE I also includes hotels.');
}
function writeWorld_(ss) {
  const sh = ss.getSheetByName(APP.sheets.world), L = trendLayout_('world'), D = trendData_(), S = src_('P_TREND_STATUS', 'FAO Food Price Index');
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 9);
  heading_(sh, L.T, '1. World food prices: newest month against a year before (FAO, 2014–2016 = 100)');
  const F = D.FAO;
  if (!F) return noData_(sh, L.facts, `No figures yet. Run ${APP.menu} › Get the real data (free). If it stays empty, Settings › Trends and world food prices data says why.`);
  const rows = FAO_GROUPS.map(([c, name, what]) => { const y = yoy_(F.v[c], F.periods, 12);
    const read = y.ch === '' ? '' : y.ch > 0.1 ? 'Rising fast: buy ahead together' : y.ch > 0.03 ? 'Rising: watch wholesaler prices' : y.ch < -0.03 ? 'Falling: do not buy far ahead' : 'Stable';
    return [name, y.v, y.ch, read, what]; });
  table_(sh, L.facts, 1, ['Group', `Index, ${yoy_(F.v.FOOD, F.periods, 12).p}`, 'Change on a year before', 'What it means', 'Products in our shops'], rows, [null, '0.0', FMT.pct, null, null]);
  const up = rows.filter(r => r[2] !== '' && r[2] > 0.03).map(r => r[0].toLowerCase());
  sh.getRange(L.read, 1).setValue(up.length ? `Rising on a year before: ${up.join(', ')}. Wholesalers usually follow world prices after 2 to 6 months – a good moment to buy these together and ahead.`
    : 'No group rose more than 3% on a year before: no need to buy far ahead.').setFontWeight('bold').setFontColor('#0d652d').setBackground('#e6f4ea').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  const months = F.periods.slice(-L.monN), g = (c, p) => (F.v[c] && F.v[c][p]) || '';
  heading_(sh, L.monT, '2. Month by month (index, 2014–2016 = 100)');
  sh.getRange(L.monFirst, 1, L.monN, 1).setNumberFormat('@');
  table_(sh, L.monHead, 1, ['Month'].concat(FAO_GROUPS.map(x => x[1])), months.map(p => [p].concat(FAO_GROUPS.map(x => g(x[0], p)))), [null].concat(FAO_GROUPS.map(() => '0.0')));
  const n = months.length + 1, a = months[0] || '', b = months[months.length - 1] || '', ch = rows.filter(r => r[2] !== '');
  if (ch.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.facts, 1, FAO_GROUPS.length + 1, 1), sh.getRange(L.facts, 3, FAO_GROUPS.length + 1, 1)], format: 'percent',
    max: maxOf_(ch.map(r => [r[2]])), min: minOf_(ch.map(r => [r[2]])), colors: [PALETTE.clay], title: `World food prices: change on a year before by group, ${yoy_(F.v.FOOD, F.periods, 12).p}`, src: S, row: L.facts, col: 7, height: 380 });
  if (months.length) chart_(sh, { kind: 'line', ranges: [sh.getRange(L.monHead, 1, n, 1), sh.getRange(L.monHead, 2, n, FAO_GROUPS.length)], series: FAO_GROUPS.length, format: '0',
    colors: ['#1F2933', PALETTE.accent, PALETTE.clay, PALETTE.blue, PALETTE.main, PALETTE.slate], title: `World food prices by group (2014–2016 = 100), ${a} to ${b}`, src: S, row: L.monHead, col: 9, height: 420, width: 700 });
  note_(sh, L.monFirst + months.length + 1, 1, 'World market prices in US dollars, not shop prices in Germany. Transport, the euro rate and the wholesaler come on top. Fish, cassava and yams are not in the index.');
}

// ------------------------------------------------------------------ Festival_Calendar: no download, worked out from the date
// Ramadan begins, Eid al-Fitr, Eid al-Adha (Umm al-Qura calendar; the real day can move by one day with the moon sighting)
const ISLAMIC_DATES = { 2025: ['2025-03-01', '2025-03-30', '2025-06-06'], 2026: ['2026-02-18', '2026-03-20', '2026-05-27'], 2027: ['2027-02-08', '2027-03-09', '2027-05-16'],
  2028: ['2028-01-28', '2028-02-26', '2028-05-05'], 2029: ['2029-01-16', '2029-02-14', '2029-04-24'], 2030: ['2030-01-05', '2030-02-04', '2030-04-13'], 2031: ['2031-12-16', '2031-01-24', '2031-04-02'] };
const NATIONAL_DAYS = [ // [month, day, country]
  [1, 1, 'Sudan'], [2, 18, 'Gambia'], [3, 6, 'Ghana'], [3, 20, 'Tunisia'], [4, 4, 'Senegal'], [4, 18, 'Zimbabwe'], [4, 27, 'Togo'], [4, 27, 'Sierra Leone'], [4, 27, 'South Africa (Freedom Day)'],
  [5, 20, 'Cameroon (National Day)'], [5, 24, 'Eritrea'], [6, 30, 'DR Congo'], [7, 1, 'Somalia'], [7, 5, 'Algeria'], [7, 23, 'Egypt (Revolution Day)'], [7, 26, 'Liberia'],
  [8, 1, 'Benin'], [8, 5, 'Burkina Faso'], [8, 7, "Côte d'Ivoire"], [9, 22, 'Mali'], [10, 1, 'Nigeria'], [10, 2, 'Guinea'], [10, 9, 'Uganda'], [11, 11, 'Angola'],
  [11, 18, 'Morocco'], [12, 9, 'Tanzania'], [12, 12, 'Kenya (Jamhuri Day)'],
];
function easter_(y) { // Gregorian (Western) Easter Sunday
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
function orthodoxEaster_(y) { // Julian computus, + 13 days (1900–2099): Orthodox, Ethiopian and Eritrean Easter (Fasika)
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, month = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
  return new Date(y, month - 1, day + 13);
}
function firstAdvent_(y) { const d = new Date(y, 11, 3); d.setDate(3 - d.getDay()); return d; } // the Sunday from 27 November to 3 December
function nthSunday_(y, month, n) { const d = new Date(y, month - 1, 1); d.setDate(1 + ((7 - d.getDay()) % 7) + 7 * (n - 1)); return d; }
const CAL = {
  ramadan: ['Muslim communities (Somalia, Sudan, Senegal, Gambia, Guinea, Mali, North Africa, Nigeria and others)', 'Dates, rice, flour, cooking oil, sugar, tea, meat, juice, milk', 'Open late for evening shoppers; WhatsApp a Ramadan basket offer a week before.', 21],
  fitr: ['Muslim communities', 'Meat, rice, drinks, sweets; hair styling, new clothes', 'Post an Eid offer 5 days before; hair and beauty bookings.', 10],
  adha: ['Muslim communities (Tabaski in West Africa)', 'Goat and lamb meat, rice, onions, spices, drinks', 'Take meat orders early – suppliers sell out.', 21],
  christmas: ['Christian communities (Nigeria, Ghana, Cameroon, Kenya, DR Congo, Togo and many more)', 'Rice, chicken, goat meat, palm oil, tomatoes, drinks, party packs; wigs and hair styling', 'The busiest weeks: order together early, plan staff and opening hours.', 21],
  newyear: ['Everyone', 'Drinks, rice, chicken, party food', 'Party packs and drinks offers.', 10],
  easter: ['Christian communities', 'Meat, rice, eggs, drinks', 'Post an Easter offer a week before.', 10],
  fasika: ['Ethiopian, Eritrean (Orthodox) communities', 'Meat, butter, eggs after the long fast; teff and injera, berbere, coffee', 'Before Fasika people fast (no meat): stock vegan items first, then meat.', 14],
  genna: ['Ethiopian and Eritrean communities', 'Teff and injera, berbere, meat, coffee and incense for the coffee ceremony', 'Remind customers in Tigrinya and Amharic groups.', 14],
  timkat: ['Ethiopian and Eritrean communities', 'Food for family gatherings, coffee', '', 7],
  enkutatash: ['Ethiopian and Eritrean communities', 'Food for family gatherings, coffee, drinks', '', 7],
  meskel: ['Ethiopian and Eritrean communities', 'Food for gatherings, coffee', '', 7],
  national: ['The community of that country', 'Party food and drinks of that country; flags, fabrics', 'Communities hold parties: offer catering and drinks.', 10],
  africa: ['Everyone', 'Events and parties', 'A good day for posts, tastings and events.', 7],
  bhm: ['Everyone', 'Events, culture', 'A month for posts and events about African food and shops.', 7],
  mother: ['Everyone', 'Hair and beauty, gifts, flowers', 'Offer gift sets.', 7],
  advent: ['Everyone', 'Christmas shopping starts', 'Start the Christmas offers and the group order for December.', 14],
};
/** All occasions of one year: [date, occasion, kind]. */
function calendarYear_(y) {
  const D = (m, d) => new Date(y, m - 1, d), leapNext = (y + 1) % 4 === 0, leap = y % 4 === 0, out = [];
  const isl = ISLAMIC_DATES[y]; if (isl) { const p = s => { const a = s.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
    out.push([p(isl[0]), 'Ramadan begins (about 30 days)', 'ramadan'], [p(isl[1]), 'Eid al-Fitr (end of Ramadan)', 'fitr'], [p(isl[2]), 'Eid al-Adha / Tabaski', 'adha']); }
  if (y === 2030) out.push([new Date(2030, 11, 26), 'Ramadan begins (about 30 days)', 'ramadan']);
  out.push([D(1, 1), 'New Year', 'newyear'], [D(1, 7), 'Ethiopian and Eritrean Christmas (Genna / Lidet)', 'genna'], [D(1, leap ? 20 : 19), 'Timkat (Epiphany, Ethiopia and Eritrea)', 'timkat'],
    [D(2, 1), 'Black History Month begins', 'bhm'], [easter_(y), 'Easter Sunday', 'easter'], [orthodoxEaster_(y), 'Orthodox, Ethiopian and Eritrean Easter (Fasika)', 'fasika'],
    [nthSunday_(y, 5, 2), "Mother's Day (Germany)", 'mother'], [D(5, 25), 'Africa Day', 'africa'], [D(9, leapNext ? 12 : 11), 'Ethiopian New Year (Enkutatash)', 'enkutatash'],
    [D(9, leapNext ? 28 : 27), 'Meskel (Ethiopia and Eritrea)', 'meskel'], [firstAdvent_(y), 'First Sunday of Advent', 'advent'],
    [D(12, 25), 'Christmas (24–26 December)', 'christmas'], [D(12, 31), "New Year's Eve", 'newyear']);
  NATIONAL_DAYS.forEach(([m, d, c]) => out.push([D(m, d), `Independence / national day: ${c}`, 'national']));
  return out;
}
function calendarRows_(today) {
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()), end = new Date(t0.getTime() + 366 * 864e5), DAY = 864e5;
  const all = calendarYear_(t0.getFullYear()).concat(calendarYear_(t0.getFullYear() + 1)).filter(e => e[0] >= t0 && e[0] < end).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  return all.map(([d, name, k]) => { const c = CAL[k], days = Math.round((d - t0) / DAY), stock = new Date(d.getTime() - c[3] * DAY);
    return [d, days, name, c[0], c[1], stock < t0 ? 'Now' : stock, c[2]]; });
}
function writeCalendar_(ss) {
  const sh = ss.getSheetByName(APP.sheets.calendar), T = top_('calendar'), rows = calendarRows_(new Date());
  clearBelow_(sh, T, 8);
  heading_(sh, T, `1. The next 12 months (worked out on ${stamp_().slice(0, 10)}; press Compute to bring it up to date)`);
  const next = rows.filter(r => r[1] <= 60).slice(0, 4).map(r => `${r[2]} in ${r[1]} days`).join(' · ');
  sh.getRange(T + 1, 1).setValue(next ? `COMING UP: ${next}` : 'COMING UP: nothing in the next 60 days.').setFontWeight('bold').setFontColor('#0d652d').setBackground('#e6f4ea').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  table_(sh, T + 3, 1, ['Date', 'Days to go', 'Occasion', 'Who celebrates', 'What sells more', 'Stock up by', 'Idea'], rows);
  if (rows.length) {
    sh.getRange(T + 4, 1, rows.length, 1).setNumberFormat('ddd d mmm yyyy'); sh.getRange(T + 4, 6, rows.length, 1).setNumberFormat('ddd d mmm');
    sh.getRange(T + 4, 3, rows.length, 5).setWrap(true).setVerticalAlignment('top');
  }
  note_(sh, T + 5 + rows.length, 1, 'Ramadan and the Eids follow the moon: the real day can be one day earlier or later. Add your own dates (shop anniversary, local festivals) below the list.');
}

// ------------------------------------------------------------------ Germany_Market: market shares, purchasing power, what one business can win
const GERMANY_TYPES = ['Restaurant', 'Snack bar or takeaway (Imbiss)', 'Coffee shop', 'Bakery-café', 'Food shop (groceries)', 'Hair and beauty (shop or salon)'];
// [label, default, number format (null = text, 'list' = business type), why]
const GERMANY_LIST_COL = 20; // column T, hidden
const GERMANY_INPUTS = [
  ['Your town or city (pick from the list)', 'Kassel', 'place', 'All about 400 cities and districts of the Census 2022. Type the first letters to find yours. "(district)" = the Landkreis around the city.'],
  ['People living there – only if you want your own figure', '', '#,##0', 'Leave empty: the sheet takes the Census 2022 figure for the place you picked. Type a number for a town that is not on the list or for a newer figure.'],
  ['Purchasing-power index of the town (Germany = 100)', 100, '0', 'Above 100 = people there have more to spend than the German average. Search "Kaufkraftindex" with the town name (NIQ, GfK or the IHK). 100 if you do not know.'],
  ['Your type of business', 'Restaurant', 'list', 'Restaurant = eating out without coffee shops and snack bars. Snack bar and Coffee shop = our estimates. Bakery-café = what craft bakeries sell. Food shop = what households spend on food and drinks. Hair and beauty = personal care, salons included.'],
  ['The share of the local market you want to win', 0.005, '0.00%', '0.5% = half a euro of every €100 that the town spends on this. Start small: one business rarely wins more than 1–2%.'],
  ['Average spend per customer visit', 12, '€#,##0.00', 'What one customer pays on average (one receipt). Check your till: sales ÷ number of receipts.'],
  ['Opening days a year', 300, '#,##0', 'For example 6 days a week = about 300 days.'],
  ['Your costs a year (rent, staff, goods, energy, everything)', 250000, '€#,##0', 'All costs including the goods you sell, before your own pay. Business_Costs shows what shops like ours spend.'],
];
// [label, default, number format, source and note]. Verified figures, kept on Update; change them when new figures come out.
const GERMANY_FIGURES = [
  ['People living in Germany', 83600000, '#,##0', 'Destatis (Federal Statistical Office), population about 83.6 million.'],
  ['Purchasing power per person a year (2026)', 31193, '€#,##0', 'NIQ Kaufkraft 2026: €31,193 per person, +5% on 2025; €2,607 billion in all.'],
  ['Eating out in Germany a year (2025)', 88600000000, FMT.eurB, 'BdS (Federal Association of System Catering), from Circana CREST: €88.6 billion. All restaurants, cafés, snack bars, bakery snacks, canteens.'],
  ['Part of eating out that goes to chains', 0.41, '0%', 'BdS 2025: chains (Systemgastronomie) €36 billion = 41%. Independent places share the other 59% (worked out).'],
  ['Craft bakeries: sales a year (2025)', 18140000000, FMT.eurB, 'Zentralverband des Deutschen Bäckerhandwerks: €18.14 billion, +1.3%. Bread, rolls, cakes, snacks and coffee.'],
  ['Craft bakeries: number of businesses (2025)', 8659, '#,##0', 'Zentralverband des Deutschen Bäckerhandwerks: 8,659 businesses (−2.8%). Big bakery chains and supermarket bread are not in it.'],
  ['Part of eating out spent in coffee shops and cafés (ESTIMATE)', 0.08, '0%', 'OUR ESTIMATE – no one publishes a reliable figure for cafés alone. 8% of eating out = about €7 billion. Change it if you find a better figure.'],
  ['Purchasing power per person: Bayern (highest state)', 33666, '€#,##0', 'NIQ Kaufkraft 2026.'],
  ['Purchasing power per person: Bremen (lowest state)', 27172, '€#,##0', 'NIQ Kaufkraft 2026.'],
  ['Part of eating out spent in snack bars and takeaways (ESTIMATE)', 0.15, '0%', 'OUR ESTIMATE – kebab, pizza, Imbiss and takeaways that are not chains; no reliable public figure. 15% of eating out = about €13 billion. Change it if you find better.'],
];
const GERMANY_LADDER = [0.001, 0.0025, 0.005, 0.01, 0.02, 0.05];
function buildGermany_(ss) {
  const sh = resetSheet_(ss, APP.sheets.germany), L = germanyLayout_(), I = L.inFirst, F = L.figFirst, R = L.resFirst;
  const P = `$B$${I + GERMANY_INPUTS.length}`, n = i => (i === 1 ? P : `$B$${I + i}`), g = i => `$B$${F + i}`, r = i => `$B$${R + i}`;
  writeBanner_(sh, 'germany');
  ensureRows_(sh, L.chartT + 3 * CHART_ROWS + 5);
  const row3 = (row, label, cell, why) => { sh.getRange(row, 1).setValue(label).setWrap(true);
    sh.getRange(row, 3).setValue(why).setFontStyle('italic').setFontColor('#5f6b7a').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW); return sh.getRange(row, 2); };
  // 1. Inputs
  heading_(sh, L.T, '1. Your town and your business (change the yellow cells)');
  header_(sh.getRange(L.inHead, 1, 1, 3), ['Input', 'Value', 'Why and where to find it']);
  GERMANY_INPUTS.forEach((x, i) => {
    const c = row3(I + i, x[0], null, x[3]).setValue(x[1]).setBackground(APP.color.input).setFontWeight('bold');
    if (x[2] === 'list') dropdown_(c, GERMANY_TYPES);
    else if (x[2] === 'place') c.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(sh.getRange(I, GERMANY_LIST_COL, 451, 1), true).setAllowInvalid(true)
      .setHelpText('Pick a city or district from the list, or type any town and put its people in the next cell.').build());
    else if (x[2]) c.setNumberFormat(x[2]);
  });
  // The people used below: your own figure, else the Census 2022 figure of the place you picked
  const own = `$B$${I + 1}`, town = `$B$${I}`, cen = `${APP.sheets.rawCensus}!$B$${DATA_FIRST}:$E`;
  sh.getRange(I + GERMANY_INPUTS.length, 1).setValue('People used below');
  sh.getRange(I + GERMANY_INPUTS.length, 2).setFormula(`=IF(ISNUMBER(${own}),${own},IFERROR(VLOOKUP(${town},${cen},4,FALSE),""))`).setNumberFormat('#,##0').setFontWeight('bold');
  sh.getRange(I + GERMANY_INPUTS.length, 3).setFormula(`=IF(ISNUMBER(${own}),"Your own figure (yellow cell above).",IF(${P}="","Not on the list: pick a place from the list, or type the people living there in the yellow cell above.",` +
    `"Census 2022: all residents of "&${town}&" ("&IFERROR(VLOOKUP(${town},${cen},2,FALSE),"")&"). Worked out, do not type here."))`).setFontStyle('italic').setFontColor('#5f6b7a').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  // The list behind the picker, sorted A–Z, in a hidden column so it never shows next to the charts
  header_(sh.getRange(I - 1, GERMANY_LIST_COL, 1, 1), ['Places (for the list)']);
  sh.hideColumns(GERMANY_LIST_COL);
  sh.getRange(I, GERMANY_LIST_COL).setFormula(`=IFERROR(SORT(FILTER(${APP.sheets.rawCensus}!$B$${DATA_FIRST}:$B,${APP.sheets.rawCensus}!$B$${DATA_FIRST}:$B<>"")),"Run Get the real data")`).setFontColor('#9AA5B1');
  ss.setNamedRange('GERMANY_INPUTS', sh.getRange(I, 2, GERMANY_INPUTS.length, 1));
  // 2. National figures
  heading_(sh, L.figT, '2. Germany: the verified figures (with sources)');
  header_(sh.getRange(L.figHead, 1, 1, 3), ['Figure', 'Value', 'Source and what it covers']);
  GERMANY_FIGURES.forEach((x, i) => { const c = row3(F + i, x[0], null, x[3]).setValue(x[1]).setNumberFormat(x[2]); if (/ESTIMATE/.test(x[0])) c.setBackground(APP.color.input).setFontWeight('bold'); });
  const E = F + GERMANY_FIGURES.length, ML = marketLayout_(), mk = row => `${APP.sheets.market}!$B$${ML.facts + row}`;
  [['Food and drinks: spent per person a year (Eurostat)', 2, 'household spending on food and non-alcoholic drinks (CP011)'],
    ['Personal care: spent per person a year (Eurostat)', 3, 'household spending on personal care, hairdressers and salons included (CP121)']].forEach(([label, row, what], i) => {
    sh.getRange(E + i, 1).setValue(label).setWrap(true);
    sh.getRange(E + i, 2).setFormula(`=IF(ISNUMBER(${mk(row)}),${mk(row)},"")`).setNumberFormat('€#,##0');
    sh.getRange(E + i, 3).setFormula(`=IF(B${E + i}="","No figure yet: run AfroKauf Data › Get the real data.","Eurostat national accounts: ${what}, raised to today's prices. Comes from Market_Size and updates with the data.")`)
      .setFontStyle('italic').setFontColor('#5f6b7a').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  });
  note_(sh, E + 2, 1, 'These figures stay when you update the sheet. Change them when new figures come out (yellow = our estimate).');
  ss.setNamedRange('GERMANY_FIGURES', sh.getRange(F, 2, GERMANY_FIGURES.length, 1));
  // 3. Results
  const type = n(3), eu = i => `$B$${F + GERMANY_FIGURES.length + i}`;
  const nat = `IF(${type}="Restaurant",${g(2)}*(1-${g(6)}-${g(9)}),IF(${type}="Coffee shop",${g(2)}*${g(6)},IF(LEFT(${type},9)="Snack bar",${g(2)}*${g(9)},` +
    `IF(${type}="Bakery-café",${g(4)},IF(LEFT(${type},9)="Food shop",${eu(0)}*${g(0)},IF(LEFT(${type},4)="Hair",${eu(1)}*${g(0)},""))))))`;
  heading_(sh, L.resT, '3. What it means for your town and your business');
  header_(sh.getRange(L.resHead, 1, 1, 3), ['Result', 'Value', 'How it is worked out']);
  const res = [
    ['Purchasing power of the town a year', `=IF(${n(1)}="","",IFERROR(${n(1)}*${g(1)}*${n(2)}/100,""))`, FMT.eurB, 'People × purchasing power per person × index ÷ 100. What everyone in the town has to spend in a year, after tax.'],
    ['Germany: market for your type of business a year', `=IFERROR(${nat},"")`, FMT.eurB, 'Part 2: Restaurant = eating out minus coffee shops and snack bars; Snack bar, Coffee shop = the estimates; Bakery-café = craft bakery sales; Food shop, Hair and beauty = Eurostat per person × people in Germany.'],
    ['Spent on it per person a year (Germany)', `=IFERROR(${r(1)}/${g(0)},"")`, '€#,##0', 'The German market ÷ people in Germany.'],
    ['Local market for your type of business a year', `=IF(${n(1)}="","",IFERROR(${r(2)}*${n(1)}*${n(2)}/100,""))`, FMT.eurB, 'Per person × people in the town × index ÷ 100.'],
    ['Part of the town\'s purchasing power that goes to it', `=IFERROR(${r(3)}/${r(0)},"")`, '0.0%', 'Local market ÷ purchasing power.'],
    ['What you win a year at your target share', `=IFERROR(${r(3)}*${n(4)},"")`, '€#,##0', 'Local market × your target share.'],
    ['Customers a day at your target share', `=IFERROR(${r(5)}/${n(5)}/${n(6)},"")`, '#,##0', 'What you win ÷ spend per customer ÷ opening days.'],
    ['Your costs a year', `=${n(7)}`, '€#,##0', 'From part 1.'],
    ['Share you need to cover your costs (break-even)', `=IFERROR(${n(7)}/${r(3)},"")`, '0.00%', 'Costs ÷ local market. Below this share you lose money.'],
    ['Customers a day you need to cover your costs', `=IFERROR(${n(7)}/${n(5)}/${n(6)},"")`, '#,##0', 'Costs ÷ spend per customer ÷ opening days.'],
    ['What it means', `=IF(OR(${r(8)}="",${r(3)}=0),"Fill in the yellow cells in part 1.",IF(${n(4)}>=${r(8)},"Your target covers your costs","Your target is below break-even: lower the costs, raise the spend per customer or aim for a bigger share"))`, null, 'Green = the plan pays for itself at your target. Amber = it does not yet.'],
  ];
  res.forEach((x, i) => { const c = row3(R + i, x[0], null, x[3]).setFormula(x[1]).setFontWeight('bold'); if (x[2]) c.setNumberFormat(x[2]); });
  const reading = sh.getRange(R + 10, 2).setWrap(true);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Your target covers your costs').setBackground('#e6f4ea').setFontColor('#0d652d').setRanges([reading]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('Your target is below').setBackground('#FDF0D5').setFontColor('#8a5300').setRanges([reading]).build(),
  ]);
  nowShowing_(sh.getRange(L.show, 1), `=IF(OR(${r(3)}="",${r(3)}=0),"Fill in the yellow cells in part 1.","NOW SHOWING: "&${n(0)}&" – "&${type}&": local market €"&TEXT(${r(3)},"#,##0")&` +
    `" a year. At "&TEXT(${n(4)},"0.00%")&" you win €"&TEXT(${r(5)},"#,##0")&" (about "&TEXT(${r(6)},"#,##0")&" customers a day). To cover your costs you need "&TEXT(${r(8)},"0.00%")&" ("&TEXT(${r(9)},"#,##0")&" customers a day).")`);
  // 4. The ladder: what each share brings
  heading_(sh, L.ladT, '4. What each market share brings');
  header_(sh.getRange(L.ladHead, 1, 1, 5), ['Market share', 'Share', 'Sales a year', 'Customers a day', 'Covers your costs?']);
  const lad = GERMANY_LADDER.map(p => [`${String(+(p * 100).toFixed(2))}% of the market`, p]).concat([['=IFERROR("To cover your costs: "&TEXT(B' + (L.ladFirst + GERMANY_LADDER.length) + ',"0.00%"),"To cover your costs")', `=${r(8)}`]]);
  lad.forEach((x, i) => {
    const row = L.ladFirst + i;
    if (String(x[0]).charAt(0) === '=') sh.getRange(row, 1).setFormula(x[0]); else sh.getRange(row, 1).setValue(x[0]);
    if (typeof x[1] === 'number') sh.getRange(row, 2).setValue(x[1]); else sh.getRange(row, 2).setFormula(x[1]);
    sh.getRange(row, 3, 1, 3).setFormulas([[`=IFERROR(${r(3)}*B${row},"")`, `=IFERROR(C${row}/${n(5)}/${n(6)},"")`,
      i < GERMANY_LADDER.length ? `=IF(C${row}="","",IF(C${row}>=${n(7)},"Yes","No"))` : '="–"']]);
  });
  const lr = sh.getRange(L.ladFirst, 1, L.ladN, 5);
  sh.getRange(L.ladFirst, 2, L.ladN, 1).setNumberFormat('0.00%'); sh.getRange(L.ladFirst, 3, L.ladN, 1).setNumberFormat('€#,##0'); sh.getRange(L.ladFirst, 4, L.ladN, 1).setNumberFormat('#,##0');
  sh.getRange(L.ladFirst + L.ladN - 1, 1, 1, 5).setFontWeight('bold').setBackground(APP.color.banner);
  lr.setVerticalAlignment('middle');
  note_(sh, L.ladFirst + L.ladN, 1, 'A market share is won customer by customer. 1% of a town\'s restaurant market is already a lot for one place.');
  // 5. Figures for the charts
  heading_(sh, L.datT, '5. Germany in numbers (the charts use these)');
  const D = L.datT + 1, tbl = (row, head, rows, fmt) => { header_(sh.getRange(row, 1, 1, 2), head);
    rows.forEach((x, i) => { const a = sh.getRange(row + 1 + i, 1); if (String(x[0]).charAt(0) === '=') a.setFormula(x[0]); else a.setValue(x[0]); sh.getRange(row + 1 + i, 2).setFormula(x[1]).setNumberFormat(fmt); }); };
  tbl(D, ['Eating out in Germany 2025', 'Sales a year'], [['Chains', `=${g(2)}*${g(3)}`], ['Independent restaurants, cafés, snack bars', `=${g(2)}*(1-${g(3)})`]], FMT.eurB);
  tbl(D + 4, ['Market', 'Sales a year'], [['Food and drinks (all shops)', `=IFERROR(${eu(0)}*${g(0)},0)`], ['Eating out (all places)', `=${g(2)}`],
    ['Personal care (shops and salons)', `=IFERROR(${eu(1)}*${g(0)},0)`], ['Craft bakeries', `=${g(4)}`], ['Snack bars and takeaways (estimate)', `=${g(2)}*${g(9)}`], ['Coffee shops and cafés (estimate)', `=${g(2)}*${g(6)}`]], FMT.eurB);
  tbl(D + 12, ['Purchasing power per person', 'Euros a year'], [['Bayern (highest)', `=${g(7)}`], ['Germany average', `=${g(1)}`], [`=${n(0)}&IF(${n(2)}=100," (index not typed: = average)"," (index "&${n(2)}&")")`, `=${g(1)}*${n(2)}/100`], ['Bremen (lowest)', `=${g(8)}`]], '€#,##0');
  [330, 150, 150, 150, 150, 30, 30, 30, 30, 100].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
function writeGermany_(ss) {
  const sh = ss.getSheetByName(APP.sheets.germany), L = germanyLayout_(), D = L.datT + 1, C = L.chartT;
  sh.getCharts().forEach(x => sh.removeChart(x));
  heading_(sh, C, '6. Charts');
  const A = (row, k, col) => sh.getRange(row, col || 1, k + 1, 1), S1 = 'BdS from Circana CREST, 2025', S2 = 'Eurostat, BdS, ZV Bäckerhandwerk; estimates';
  SpreadsheetApp.flush();
  const fig = getRange_('GERMANY_FIGURES') ? getRange_('GERMANY_FIGURES').getValues().map(x => num_(x[0])) : [], eat = fig[2], chain = fig[3];
  const big = maxOf_(sh.getRange(D + 5, 2, 6, 1).getValues());
  chart_(sh, { kind: 'column', ranges: [A(D, 2), A(D, 2, 2)], src: S1, row: C + 1, col: 1, format: 'short',
    title: eat > 0 && chain > 0 ? `Eating out in Germany: €${Math.round(eat / 1e8) / 10}B a year, ${Math.round(chain * 100)}% chains, ${Math.round((1 - chain) * 100)}% independent places` : 'Eating out in Germany: chains and independent places (€ a year)' });
  chart_(sh, { kind: 'bar', ranges: [A(D + 4, 6), A(D + 4, 6, 2)], colors: [PALETTE.accent], max: big, title: 'Markets in Germany, € a year (cafés and snack bars are inside eating out)', src: S2, row: C + 1, col: 4, format: 'short' });
  germanyTownCharts_(sh);
}
/** The three charts about your town: their titles name the town and the type of business (redrawn when you pick another). */
function germanyTownCharts_(sh) {
  sh = sh || SpreadsheetApp.getActive().getSheetByName(APP.sheets.germany);
  const L = germanyLayout_(), D = L.datT + 1, C = L.chartT, A = (row, k, col) => sh.getRange(row, col || 1, k + 1, 1);
  removeCharts_(sh, C + 1 + CHART_ROWS, C + 1 + 3 * CHART_ROWS);
  SpreadsheetApp.flush();
  const town = String(sh.getRange(L.inFirst, 2).getValue() || '').trim() || 'Your town', type = String(sh.getRange(L.inFirst + 3, 2).getValue() || '').replace(/ \(.*\)$/, '').replace(/ or takeaway$/, '');
  const who = type ? `${town}, ${type.toLowerCase()}` : town, loc = num_(sh.getRange(L.resFirst + 3, 2).getValue()), spend = num_(sh.getRange(L.inFirst + 5, 2).getValue());
  const size = loc > 0 ? `€${loc >= 1e9 ? Math.round(loc / 1e8) / 10 + 'B' : loc >= 1e6 ? Math.round(loc / 1e5) / 10 + 'M' : Math.round(loc / 1e3) + 'K'}` : '';
  chart_(sh, { kind: 'column', ranges: [A(L.ladHead, L.ladN), sh.getRange(L.ladHead, 3, L.ladN + 1, 1)], title: size ? `${town}, ${size} ${type.toLowerCase()} market: your sales at each share` : `${who}: your sales a year at each share`,
    src: 'AfroKauf, from part 1 and 2', row: C + 1 + CHART_ROWS, col: 1, format: 'short' });
  chart_(sh, { kind: 'column', ranges: [A(L.ladHead, L.ladN), sh.getRange(L.ladHead, 4, L.ladN + 1, 1)], colors: [PALETTE.clay], title: `${who}: customers a day at each share` + (spend > 0 ? `, €${spend} a visit` : ''),
    src: 'AfroKauf, from part 1 and 2', row: C + 1 + CHART_ROWS, col: 4, format: '#,##0' });
  chart_(sh, { kind: 'bar', ranges: [A(D + 12, 4), A(D + 12, 4, 2)], colors: [PALETTE.blue], title: `Purchasing power per person a year: ${town} and Germany (€)`,
    src: 'NIQ Kaufkraft 2026', row: C + 1 + 2 * CHART_ROWS, col: 1, format: '#,##0' });
}
function buildCosts_(ss) {
  const sh = resetSheet_(ss, APP.sheets.costs), L = costsLayout_();
  writeBanner_(sh, 'costs');
  ensureRows_(sh, L.net + 20);
  [380, 160, 160, 200, 200, 30].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

// ------------------------------------------------------------------ result tabs: filled by Compute
function writeCommunities_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.communities), L = commLayout_(), c = R.comm, S = src_('P_POP_STATUS', 'Eurostat (migr_pop1ctz)');
  const SC = src_('P_CENSUS_STATUS', 'Eurostat, Census 2022');
  sh.getCharts().forEach(x => sh.removeChart(x));
  const col = []; for (let i = 0; i < L.n; i++) col.push(['']);
  c.years.slice(-L.n).forEach((y, i) => { col[i] = [y]; });
  sh.getRange(L.first, 1, L.n, 1).setValues(col);
  commLiveCharts_(sh);
  clearBelow_(sh, L.natHead - 1, 6);
  heading_(sh, L.natHead - 1, `2. All home countries: citizens living in Germany on 1 January ${c.Y || ''}`);
  table_(sh, L.natHead, 1, ['Home country', 'Region', `Citizens ${c.Y || ''}`, `Citizens ${c.Y5 || ''}`, 'Change in 5 years', 'Share of all African citizens'],
    c.nat, [null, null, FMT.count, FMT.count, FMT.pct, FMT.pct]);
  if (c.total > 0) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.natHead, 1, 13, 1), sh.getRange(L.natHead, 3, 13, 1)], max: num_(c.nat[0][2]),
    title: `Top 12 home countries: citizens living in Germany, 1 January ${c.Y}`, src: S, row: L.natHead, col: 8, height: 420 });
  heading_(sh, L.cityHead - 1, '3. Where they live: the 25 cities and districts with the most African citizens (Census 2022)');
  table_(sh, L.cityHead, 1, ['City or district', 'State', 'African citizens', 'Share of all residents'], c.cities.slice(0, L.cityN), [null, null, FMT.count, FMT.pct]);
  if (c.cities.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.cityHead, 1, 16, 1), sh.getRange(L.cityHead, 3, 16, 1)], max: c.cities[0][2],
    title: 'The 15 cities and districts with the most African citizens, Census 2022', src: SC, row: L.cityHead, col: 6, height: 440 });
  else noData_(sh, L.cityHead + 1);
  heading_(sh, L.stateHead - 1, '4. By state (Census 2022)');
  table_(sh, L.stateHead, 1, ['State', 'African citizens', 'All residents', 'Share African'], c.states, [null, FMT.count, FMT.count, FMT.pct]);
  if (c.states.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.stateHead, 1, c.states.length + 1, 1), sh.getRange(L.stateHead, 2, c.states.length + 1, 1)],
    max: c.states[0][1], title: 'African citizens by German state, Census 2022', src: SC, row: L.stateHead, col: 6, height: 440 });
  else noData_(sh, L.stateHead + 1);
  if (R.newc) writeNewcomers_(sh, R);
}
/** Communities part 5: students, new arrivals, new German citizens. */
function writeNewcomers_(sh, R) {
  const L = commLayout_(), nw = R.newc, c = R.comm, S = src_('P_ECON_STATUS', 'Eurostat');
  ensureRows_(sh, L.newFirst + 50);
  sh.getRange(L.newHead - 1, 1, L.newN + 6 + 2 * CHART_ROWS, 20).clearContent().setBackground(null).setFontWeight('normal').setFontStyle('normal').setFontSize(10).setFontColor('#202124');
  heading_(sh, L.newHead - 1, '5. Students, new arrivals and new German citizens – future and hidden customers');
  if (!nw.rows.length) { noData_(sh, L.newHead + 1); return; }
  const rows = nw.rows.slice(0, L.newN);
  table_(sh, L.newHead, 1, ['Home country', `Citizens ${c.Y || ''}`, `Students at German universities ${nw.sy || ''}`, `First asylum applications ${nw.ay || ''}`,
    `Became German citizens ${nw.ny || ''}`, `Became German ${nw.n0 || ''}–${nw.ny || ''}`], rows, [null, FMT.count, FMT.count, FMT.count, FMT.count, FMT.count]);
  const t = L.newHead + rows.length + 1;
  sh.getRange(t, 1, 1, 6).setValues([['All 54 countries', c.total || '', nw.students, nw.asylum, nw.natLast, nw.natAll]]).setFontWeight('bold');
  sh.getRange(t, 2, 1, 5).setNumberFormat(FMT.count);
  note_(sh, t + 1, 1, 'Students and new arrivals are tomorrow\'s customers. People who became German are not in the citizen counts above – but they still buy African food.');
  note_(sh, L.newHead - 1, 15, 'Chart data (sorted):');
  table_(sh, L.newHead, 15, ['Home country', `Students ${nw.sy}`], nw.byStud, [null, FMT.count]);
  table_(sh, L.newHead, 18, ['Home country', `First asylum applications ${nw.ay}`], nw.byAsyl, [null, FMT.count]);
  if (nw.byStud.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.newHead, 15, nw.byStud.length + 1, 1), sh.getRange(L.newHead, 16, nw.byStud.length + 1, 1)],
    max: nw.byStud[0][1], title: `African students at German universities by home country, ${nw.sy}`, src: S, row: L.newHead, col: 8, height: 400 });
  if (nw.byAsyl.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.newHead, 18, nw.byAsyl.length + 1, 1), sh.getRange(L.newHead, 19, nw.byAsyl.length + 1, 1)],
    max: nw.byAsyl[0][1], colors: [PALETTE.accent], title: `New arrivals: first asylum applications in Germany, ${nw.ay}`, src: S, row: L.newHead + CHART_ROWS, col: 8, height: 400 });
}
function commLiveCharts_(sh) {
  const L = commLayout_();
  sh = sh || SpreadsheetApp.getActive().getSheetByName(APP.sheets.communities);
  removeCharts_(sh, L.T, L.natHead - 2);
  SpreadsheetApp.flush();
  const v = sh.getRange(L.first, 1, L.n, 2).getValues(), cnt = v.filter(r => r[0] !== '').length;
  if (!cnt) return;
  const pick = sh.getRange(L.pick, 2).getValue();
  chart_(sh, { kind: 'column', ranges: [sh.getRange(L.head, 1, cnt + 1, 1), sh.getRange(L.head, 2, cnt + 1, 1)],
    max: maxOf_(v.slice(0, cnt).map(r => [r[1]])), liveLegend: true, title: `Citizens of ${pick} living in Germany, 1 January ${v[0][0]}–${v[cnt - 1][0]}`,
    src: src_('P_POP_STATUS', 'Eurostat (migr_pop1ctz)'), row: L.T, col: 5, height: 380 });
}

function writeImports_(ss, R, P) {
  const sh = ss.getSheetByName(APP.sheets.imports), L = importsLayout_(), m = R.imp, S = src_('P_IMP_STATUS', 'Eurostat Comext');
  sh.getCharts().forEach(x => sh.removeChart(x));
  const names = P.map(p => p.name);
  const cell = getRange_('PICK_PRODUCT');
  if (names.length) { dropdown_(cell, names); if (names.indexOf(String(cell.getValue())) < 0) cell.setValue(names[0]); }
  sh.getRange(L.first, 1, L.n, 1).setValues(m.years.map(y => [y]));
  importsLiveCharts_(sh);
  clearBelow_(sh, L.prodHead - 1, 8);
  heading_(sh, L.prodHead - 1, `3. All products: imports from Africa in ${m.Y}`);
  table_(sh, L.prodHead, 1, ['Product', 'Group', `EU imports from Africa ${m.Y} (€)`, `Change since ${m.Y - 5}`, `Quantity ${m.Y} (kg)`,
    `Germany direct ${m.Y} (€)`, 'Africa\'s share of EU imports from outside the EU', 'Main African supplier'], m.prod,
  [null, null, FMT.eur, FMT.pct0, FMT.kg, FMT.eur, FMT.pct0, null]);
  const top = Math.min(12, m.prod.length);
  if (m.total > 0) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.prodHead, 1, top + 1, 1), sh.getRange(L.prodHead, 3, top + 1, 1)], max: num_(m.prod[0][2]),
    title: `EU imports from Africa by product, € in ${m.Y}`, src: S, row: L.prodHead + m.prod.length + 3, col: 1, height: 440, width: 700 });
  else noData_(sh, L.prodHead + m.prod.length + 2);
}
function importsLiveCharts_(sh) {
  const L = importsLayout_(), Y = year_();
  sh = sh || SpreadsheetApp.getActive().getSheetByName(APP.sheets.imports);
  removeCharts_(sh, L.T, L.prodHead - 2);
  SpreadsheetApp.flush();
  const pick = sh.getRange(L.pick, 2).getValue(), v = sh.getRange(L.first, 1, L.n, 4).getValues(), S = src_('P_IMP_STATUS', 'Eurostat Comext');
  const rng = c => sh.getRange(L.head, c, L.n + 1, 1);
  chart_(sh, { kind: 'column', ranges: [rng(1), rng(2)], max: maxOf_(v.map(r => [r[1]])), liveLegend: true,
    title: `${pick}: EU imports from Africa, € per year, ${Y - YEARS_BACK}–${Y}`, src: S, row: L.T, col: 8, height: 380 });
  chart_(sh, { kind: 'column', ranges: [rng(1), rng(4)], max: maxOf_(v.map(r => [r[3]])), liveLegend: true, colors: [PALETTE.accent],
    title: `${pick}: price at the EU border, € per kg, ${Y - YEARS_BACK}–${Y}`, src: S, row: L.T + CHART_ROWS - 2, col: 8, height: 380 });
  const s = sh.getRange(L.supFirst, 1, L.supN, 2).getValues().filter(r => r[0] !== '' && typeof r[1] === 'number');
  if (s.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.supHead, 1, s.length + 1, 1), sh.getRange(L.supHead, 2, s.length + 1, 1)], max: maxOf_(s.map(r => [r[1]])),
    liveLegend: true, title: `${pick}: main African suppliers to the EU, € in ${Y}`, src: S, row: L.supHead, col: 3, height: 380, width: 600 }); // C to the gap before H: never under the price chart
}

function writePrices_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.prices), L = pricesLayout_(), m = R.imp, S = src_('P_IMP_STATUS', 'Eurostat Comext (value ÷ weight)');
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 6);
  heading_(sh, L.T, `Price at the EU border of imports from Africa, € per kg`);
  table_(sh, L.head, 1, ['Product', `€ per kg ${m.Y}`, `€ per kg ${m.Y - 1}`, `€ per kg ${m.Y - 5}`, 'Change in 1 year', 'Change in 5 years'], m.prices,
    [null, FMT.eurKg, FMT.eurKg, FMT.eurKg, FMT.pct0, FMT.pct0]);
  const rows = m.prices.filter(r => r[5] !== '');
  if (rows.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.head, 1, m.prices.length + 1, 1), sh.getRange(L.head, 6, m.prices.length + 1, 1)],
    max: maxOf_(rows.map(r => [r[5]])), min: minOf_(rows.map(r => [r[5]])), format: 'percent', colors: [PALETTE.accent],
    title: `Change in the border price per kg, ${m.Y - 5} to ${m.Y}`, src: S, row: L.head, col: 8, height: 460 });
  else noData_(sh, L.first);
}

function writeFood_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.food), L = foodLayout_(), f = R.food, S = src_('P_FOOD_STATUS', 'Eurostat HICP (prc_hicp_minr)');
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 6);
  heading_(sh, L.T, f.M ? `Consumer prices in Germany: change on the same month a year before (newest month ${f.M})` : 'Consumer prices in Germany');
  table_(sh, L.head, 1, ['Group', `Change, ${f.M || 'newest month'}`, 'Same month a year earlier', 'Average of the last 12 months'],
    f.rows.map(r => r.slice(0, 4)), [null, FMT.pct, FMT.pct, FMT.pct]);
  if (!f.rows.length) return noData_(sh, L.first);
  chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.head, 1, f.rows.length + 1, 1), sh.getRange(L.head, 2, f.rows.length + 1, 1)],
    max: maxOf_(f.rows.map(r => [r[1]])), min: minOf_(f.rows.map(r => [r[1]])), format: 'percent',
    title: `Price change in Germany by group, ${f.M}, compared with a year before`, src: S, row: L.head, col: 7, height: 460 });
  const name = {}; FOOD_GROUPS.forEach(g => { name[g[0]] = g[1]; });
  heading_(sh, L.monHead - 1, 'Month by month (change on the same month a year before)');
  table_(sh, L.monHead, 1, ['Month'].concat(f.cols.map(c => name[c])), f.monthly, [null].concat(f.cols.map(() => FMT.pct)));
  const n = f.monthly.length + 1, a = f.monthly[0] ? f.monthly[0][0] : '', b = f.monthly.length ? f.monthly[f.monthly.length - 1][0] : '';
  chart_(sh, { kind: 'line', ranges: [sh.getRange(L.monHead, 1, n, 1), sh.getRange(L.monHead, 2, n, 2)], series: 2, format: 'percent',
    colors: [PALETTE.main, PALETTE.slate], title: `Food and all prices in Germany, change on a year before, ${a} to ${b}`, src: S, row: L.monHead, col: 8, height: 380 });
  chart_(sh, { kind: 'line', ranges: [sh.getRange(L.monHead, 1, n, 1), sh.getRange(L.monHead, 4, n, FOOD_LINES.length)], series: FOOD_LINES.length, format: 'percent',
    colors: [PALETTE.accent, PALETTE.clay, PALETTE.blue], title: `Groups our shops sell most, change on a year before, ${a} to ${b}`, src: S,
    row: L.monHead + CHART_ROWS, col: 8, height: 380 });
}

function writeHome_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.home), L = homeLayout_(), h = R.home, S = src_('P_HOME_STATUS', 'World Bank, IMF');
  sh.getCharts().forEach(x => sh.removeChart(x));
  sh.getRange(L.first, 1, L.n, 1).setValues(h.years.map(y => [y]));
  homeLiveCharts_(sh);
  clearBelow_(sh, L.allHead - 1, 17);
  heading_(sh, L.allHead - 1, `2. All countries (sorted by how many of their citizens live in Germany)`);
  table_(sh, L.allHead, 1, ['Country', 'Currency', `Per euro ${h.Y}`, `Per euro ${h.Y - 5}`, `Euro buys more than in ${h.Y - 5}`, `Inflation ${h.Y}`,
    `Inflation ${h.Y + 1} (IMF estimate)`, 'Money sent home, USD (latest)', 'Cost of receiving 200 USD (latest)', 'Citizens in Germany'], h.rows,
  [null, null, FMT.rate, FMT.rate, FMT.pct0, FMT.pct, FMT.pct, FMT.usd, FMT.pct, FMT.count]);
  const fx = h.byFx.slice(0, 12).map(r => [r[0], r[4]]), inf = h.byInfl.slice(0, 12).map(r => [r[0], r[6]]);
  note_(sh, L.allHead - 1, 12, 'Chart data (sorted):');
  table_(sh, L.allHead, 12, ['Country', `Euro buys more than in ${h.Y - 5}`], fx, [null, FMT.pct0]);
  table_(sh, L.allHead, 15, ['Country', `Inflation ${h.Y + 1}`], inf, [null, FMT.pct]);
  if (fx.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.allHead, 12, fx.length + 1, 1), sh.getRange(L.allHead, 13, fx.length + 1, 1)],
    max: maxOf_(fx.map(r => [r[1]])), min: minOf_(fx.map(r => [r[1]])), format: 'percent', colors: [PALETTE.accent],
    title: `How much more local currency one euro buys than in ${h.Y - 5}, top 12`, src: S, row: L.allHead + 15, col: 12, height: 420 });
  if (inf.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.allHead, 15, inf.length + 1, 1), sh.getRange(L.allHead, 16, inf.length + 1, 1)],
    max: maxOf_(inf.map(r => [r[1]])), min: minOf_(inf.map(r => [r[1]])), format: 'percent', colors: [PALETTE.clay],
    title: `Highest inflation in ${h.Y + 1} (IMF estimate), top 12 countries`, src: 'IMF World Economic Outlook', row: L.allHead + 15 + CHART_ROWS, col: 12, height: 420 });
  if (!h.rows.some(r => r[2] !== '')) noData_(sh, L.allFirst + h.rows.length + 1);
  writeMoneyHome_(sh, h, L);
}
/** Part 3: what sending money home costs, in euros, for every country. */
function writeMoneyHome_(sh, h, L) {
  const S = src_('P_HOME_STATUS', 'World Bank Remittance Prices Worldwide'), d = h.costDE;
  heading_(sh, L.mT, '3. Sending money home – what the fees mean in euros');
  table_(sh, L.mFacts, 1, ['Sending from Germany', 'Amount'], [
    [`Average cost of sending money from Germany (${h.costDEYear || '–'})`, d],
    ['Fee on €100', d === '' ? '' : d * 100], ['Fee on €200', d === '' ? '' : d * 200], ['Fee on €500', d === '' ? '' : d * 500],
    ['Fees in one year, sending €200 every month', d === '' ? '' : d * 2400],
    ['United Nations goal for 2030', 0.03],
  ], [null, null]);
  sh.getRange(L.mFacts + 1, 2).setNumberFormat(FMT.pct); sh.getRange(L.mFacts + 6, 2).setNumberFormat(FMT.pct0);
  sh.getRange(L.mFacts + 2, 2, 4, 1).setNumberFormat(FMT.eurKg);
  sh.getRange(L.mFacts + 1, 1, 6, 1).setWrap(true);
  note_(sh, L.mFacts + 7, 1, 'Cost = fees and the exchange-rate margin together, in % of the amount (World Bank, for 200 US dollars). Small amounts often cost more.');
  table_(sh, L.mHead, 1, ['Country', 'Citizens in Germany', 'Money received from abroad, USD (all countries)', 'Year',
    'Cost of sending 200 USD to this country', 'Fee on €200, about', 'Fees a year, sending €200 a month', 'Compared with the Germany average'], h.money,
  [null, FMT.count, FMT.usd, '0', FMT.pct, FMT.eurKg, FMT.eurKg, '+0.0%;-0.0%;0.0%']);
  const big = h.money.filter(r => r[4] !== '').slice(0, 12).map(r => [r[0], r[4]]), dear = h.byCost.slice(0, 12).map(r => [r[0], r[4]]);
  note_(sh, L.mHead - 1, 12, 'Chart data (sorted):');
  table_(sh, L.mHead, 12, ['Country', 'Cost of sending 200 USD'], big, [null, FMT.pct]);
  table_(sh, L.mHead, 15, ['Country', 'Cost of sending 200 USD'], dear, [null, FMT.pct]);
  if (big.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.mHead, 12, big.length + 1, 1), sh.getRange(L.mHead, 13, big.length + 1, 1)],
    max: maxOf_(big.map(r => [r[1]])), format: 'percent', colors: [PALETTE.main],
    title: 'Cost of sending money home, % of 200 USD: the 12 largest communities in Germany', src: S, row: L.mHead + 15, col: 12, height: 420 });
  if (dear.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.mHead, 15, dear.length + 1, 1), sh.getRange(L.mHead, 16, dear.length + 1, 1)],
    max: maxOf_(dear.map(r => [r[1]])), format: 'percent', colors: [PALETTE.clay],
    title: 'Most expensive countries to send money to, % of 200 USD (1,000+ citizens in Germany)', src: S, row: L.mHead + 15 + CHART_ROWS, col: 12, height: 420 });
  if (!h.money.some(r => r[4] !== '')) noData_(sh, L.mFirst + h.money.length + 1);
}
function homeLiveCharts_(sh) {
  const L = homeLayout_(), Y = year_();
  sh = sh || SpreadsheetApp.getActive().getSheetByName(APP.sheets.home);
  removeCharts_(sh, L.T, L.allHead - 2);
  SpreadsheetApp.flush();
  const pick = String(sh.getRange(L.pick, 2).getValue()), co = readCountries_().filter(x => x.name === pick)[0], cur = co ? co.cur : '', v = sh.getRange(L.first, 1, L.n, 3).getValues();
  chart_(sh, { kind: 'column', ranges: [sh.getRange(L.head, 1, 8, 1), sh.getRange(L.head, 2, 8, 1)], max: maxOf_(v.map(r => [r[1]])), liveLegend: true,
    title: `${pick}: ${cur || 'local currency'} per euro, yearly average, ${Y - 6}–${Y}`, src: src_('P_HOME_STATUS', 'World Bank'), row: L.T, col: 7, height: 360, width: 560 });
  chart_(sh, { kind: 'column', ranges: [sh.getRange(L.head, 1, L.n + 1, 1), sh.getRange(L.head, 3, L.n + 1, 1)], max: maxOf_(v.map(r => [r[2]])),
    min: minOf_(v.map(r => [r[2]])), liveLegend: true, format: 'percent', colors: [PALETTE.clay],
    title: `${pick}: inflation, % a year, ${Y - 6}–${Y + 1} (${Y + 1} = IMF estimate)`, src: src_('P_HOME_STATUS', 'IMF'), row: L.T, col: 13, height: 360, width: 560 });
}

function writeNetwork_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.network), L = networkLayout_(), n = R.net, S = src_('P_NET_STATUS', `AfroKauf Hub, ${n.n} shops`);
  sh.getCharts().forEach(x => sh.removeChart(x));
  // Clear only what Compute writes: the comparison table under the picker was built once and stays.
  [[1, 5], [12, 2]].forEach(([c0, w]) => sh.getRange(L.T, c0, L.pick - 1 - L.T, w).clearContent().setBackground(null).setFontWeight('normal')
    .setFontStyle('normal').setFontSize(10).setFontColor('#202124').setNumberFormat('General'));
  const line = n.ok ? `Based on ${n.n} shops that share their daily summary. Groups with fewer than ${n.min} shops are left out` + (n.hidden ? ` (${n.hidden} categories hidden).` : '.')
    : `Network figures show when at least ${n.min} shops share data. Now: ${n.n} shop${n.n === 1 ? '' : 's'}. Invite more shops to share through the Shop Manager.`;
  sh.getRange(L.T, 1).setValue(line).setFontWeight('bold').setFontColor(n.ok ? '#0d652d' : '#a50e0e').setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  heading_(sh, L.kpiHead - 1, '1. The network in numbers');
  table_(sh, L.kpiHead, 1, ['Measure', 'Bottom quarter', 'Median', 'Top quarter', 'Shops counted'], n.kpis, [null, '#,##0.##', '#,##0.##', '#,##0.##', FMT.count]);
  n.kpis.forEach((k, i) => { if (/Margin/.test(k[0])) sh.getRange(L.kpiFirst + i, 2, 1, 3).setNumberFormat(FMT.pct); else if (/€/.test(k[0])) sh.getRange(L.kpiFirst + i, 2, 1, 3).setNumberFormat(FMT.eur); });
  heading_(sh, L.catHead - 1, '2. Product categories (only categories sold by enough shops)');
  table_(sh, L.catHead, 1, ['Category', 'Shops selling it', 'Share of network sales', 'Margin %'], n.cats.slice(0, L.catN), [null, FMT.count, FMT.pct, FMT.pct]);
  heading_(sh, L.zoneHead - 1, '3. Shop floor zones: sales per shelf metre (median, last 30 days)');
  table_(sh, L.zoneHead, 1, ['Zone', 'Shops', 'Sales per shelf metre (€)'], n.zones.slice(0, L.zoneN), [null, FMT.count, FMT.eur]);
  const cell = getRange_('PICK_SHOP'), refs = n.ok && n.refs.length ? n.refs : ['—'];
  dropdown_(cell, refs);
  if (refs.indexOf(String(cell.getValue())) < 0) cell.setValue(refs[0]);
  if (!n.ok) return;
  const c = n.cats.slice(0, 12);
  if (c.length) {
    chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.catHead, 1, c.length + 1, 1), sh.getRange(L.catHead, 3, c.length + 1, 1)], max: maxOf_(c.map(r => [r[2]])), format: 'percent',
      title: `Share of network sales by category, last 30 days (${n.n} shops)`, src: S, row: L.catHead, col: 6, height: 400, width: 560 });
    const byM = c.slice().sort((a, b) => num_(b[3]) - num_(a[3]));
    table_(sh, L.catHead, 12, ['Category', 'Margin %'], byM.map(r => [r[0], r[3]]), [null, FMT.pct]);
    chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.catHead, 12, c.length + 1, 1), sh.getRange(L.catHead, 13, c.length + 1, 1)], max: maxOf_(byM.map(r => [r[3]])), format: 'percent',
      colors: [PALETTE.accent], title: `Margin % by category, last 30 days (${n.n} shops)`, src: S, row: L.catHead + c.length + 2, col: 12, height: 400, width: 560 });
  }
  if (n.zones.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.zoneHead, 1, n.zones.length + 1, 1), sh.getRange(L.zoneHead, 3, n.zones.length + 1, 1)],
    max: maxOf_(n.zones.map(r => [r[2]])), title: `Sales per shelf metre by zone, € in 30 days (median)`, src: S, row: L.zoneHead, col: 6, height: 380, width: 560 });
}

function writeMarket_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.market), L = marketLayout_(), M = R.market, s = M.s || {};
  const S = src_('P_ECON_STATUS', 'Eurostat, Census 2022');
  sh.getCharts().forEach(x => sh.removeChart(x));
  const hairKeep = (() => { try { const g = getRange_('HAIR_INPUTS'); return g ? g.getValues().map(r => r[0]) : null; } catch (e) { return null; } })();
  clearBelow_(sh, L.T, 20);
  heading_(sh, L.T, '1. The market we can prove (official figures only)');
  if (!M.ok) { noData_(sh, L.facts + 1); writeHair_(sh, R, L, hairKeep); return; }
  const facts = [
    [`African citizens living in Germany, 1 January ${M.popY}`, M.citizens, 'Eurostat migr_pop1ctz (foreigners register)'],
    [`Food and drinks: what one person in Germany spends a year (prices of ${s.py})`, s.food,
      `Eurostat national accounts ${s.sy}: €${fmtN_(s.food0, 'en')} per person` + (s.fu !== 1 ? `, plus ${Math.round((s.fu - 1) * 100)}% food prices up to ${s.py}` : '')],
    [`Personal care (hair, skin, hygiene): what one person spends a year`, s.care,
      `Eurostat national accounts ${s.sy}: €${fmtN_(s.care0, 'en')} per person` + (s.cu !== 1 ? `, plus ${Math.round((s.cu - 1) * 100)}% prices up to ${s.py}` : '')],
    ['Food and drinks market of African citizens, a year', M.food, 'Citizens × food spending per person'],
    ['Personal-care market of African citizens, a year', M.care, 'Citizens × personal-care spending per person'],
    ['TOTAL MARKET A YEAR – our verified figure', M.total, 'Both together'],
    ['Growth of the African community a year (last 5 years)', M.g, 'Eurostat migr_pop1ctz'],
    ['Market in 5 years if the community keeps growing like this (today\'s prices)', M.ahead, 'A projection, not a promise'],
  ];
  table_(sh, L.facts, 1, ['What', 'Value', 'How it is worked out'], facts);
  [FMT.count, FMT.eur0, FMT.eur0, FMT.eurB, FMT.eurB, FMT.eurB, FMT.pct, FMT.eurB].forEach((f, i) => sh.getRange(L.facts + 1 + i, 2).setNumberFormat(f));
  sh.getRange(L.facts + 6, 1, 1, 2).setFontWeight('bold');
  sh.getRange(L.facts + 1, 1, facts.length, 1).setWrap(true);
  note_(sh, L.facts + facts.length + 1, 1, 'Not in this figure: Germans of African origin, partners, children and friends. Household_Reach shows an estimate with them.');
  heading_(sh, L.shareT, '2. Our share: the member shops of the AfroKauf network');
  const sr = M.netOk ? [
    ['Member shops sharing data', M.n, 'AfroKauf Hub'],
    ['Their sales a year (last 30 days × 12.2)', M.sales, 'All their customers, not only African citizens'],
    ['OUR SHARE OF THE MARKET TODAY', M.share, 'Sales ÷ total market'],
    ['What one typical member shop (median) adds', M.perShop, 'Every new member shop adds about this much'],
    [`POTENTIAL SHARE with one typical shop in each of the ${M.whiteN} white spots below`, M.potential, 'Today\'s shops plus the white spots'],
  ] : [['Member shops sharing data', M.n, `Our share shows when at least ${M.min} shops share data.`]];
  table_(sh, L.share, 1, ['What', 'Value', 'Note'], sr);
  if (M.netOk) {
    [FMT.count, FMT.eurB, '0.00%', '0.000%', '0.00%'].forEach((f, i) => sh.getRange(L.share + 1 + i, 2).setNumberFormat(f));
    sh.getRange(L.share + 3, 1, 1, 2).setFontWeight('bold'); sh.getRange(L.share + 5, 1, 1, 2).setFontWeight('bold');
  }
  sh.getRange(L.share + 1, 1, sr.length, 1).setWrap(true);
  heading_(sh, L.cityT, '3. By city and district: market, member shops and white spots');
  table_(sh, L.city, 1, ['City or district', 'State', 'African citizens (Census 2022)', 'Share of all African citizens', 'Market a year', 'Member shops',
    'Member sales a year', 'Our share there', 'Status'], M.cities, [null, null, FMT.count, FMT.pct, FMT.eurB, FMT.count, FMT.eurB, FMT.pct, null]);
  if (M.cities.length) sh.getRange(L.city + 1, 9, M.cities.length, 1).setFontWeight('bold');
  note_(sh, L.city + M.cities.length + 1, 1, `Market = each place's share of African citizens in the Census 2022 × today's total market. Member sales and our share show only where at least ${M.min} member shops are.`);
  const top = M.cities.slice(0, 15), wh = M.white.slice(0, 12).map(r => [r[0], r[4]]);
  if (top.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.city, 1, top.length + 1, 1), sh.getRange(L.city, 5, top.length + 1, 1)], max: top[0][4],
    title: `Food and personal-care market of African citizens, € a year: top 15 places`, src: S, row: L.city, col: 11, height: 420 });
  note_(sh, L.cityT, 19, 'Chart data (sorted):');
  table_(sh, L.city, 19, ['White spot', 'Market a year'], wh, [null, FMT.eurB]);
  if (wh.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.city, 19, wh.length + 1, 1), sh.getRange(L.city, 20, wh.length + 1, 1)], max: wh[0][1], colors: [PALETTE.accent],
    title: 'White spots: the biggest markets without a member shop, € a year', src: S + ', AfroKauf Hub', row: L.city + CHART_ROWS, col: 11, height: 420 });
  heading_(sh, L.natT, '4. By home community: what each community spends a year');
  table_(sh, L.nat, 1, ['Home community', `Citizens ${M.popY}`, 'Market a year', 'Share of all African citizens'], M.nat, [null, FMT.count, FMT.eurB, FMT.pct]);
  if (M.nat.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.nat, 1, Math.min(13, M.nat.length + 1), 1), sh.getRange(L.nat, 3, Math.min(13, M.nat.length + 1), 1)],
    max: M.nat[0][2], title: `Food and personal-care market by home community, € a year (top 12)`, src: S, row: L.nat, col: 11, height: 420 });
  writeHair_(sh, R, L, hairKeep);
}
// Hair estimate (yellow on Market_Size, part 5): [label, starting value, format, why]
const HAIR_INPUTS = [
  ['Hair spending per African woman or girl a year (wigs, extensions, braiding hair, hair care – not the hairdresser)', 300, '€#,##0',
    'Guess. No official figure exists. Ask customers and shop owners, then change it.'],
  ['Shop price ÷ price at the border (duty, transport, wholesaler, shop, VAT)', 2.5, '0.0"×"',
    'Guess. Hair products often sell for 2 to 4 times the border price.'],
];
function writeHair_(sh, R, L, keep) {
  const H = R.hair, I = L.hIn + 1, S = src_('P_ECON_STATUS', 'Eurostat Comext, migr_pop1ctz');
  const saved = getBig_('hairInputs'), vals = saved ? JSON.parse(saved) : keep;
  if (saved) delBig_('hairInputs');
  heading_(sh, L.hairT, '5. Hair: wigs, extensions and braiding hair');
  if (!H || !H.ok) { noData_(sh, L.hFacts + 1); return; }
  const facts = [
    [`African women and girls living in Germany, 1 January ${H.wy}`, H.women, 'Eurostat migr_pop1ctz – official'],
    [`Hair imports into Germany ${H.iy}, all countries (price at the border)`, H.world, 'Eurostat Comext – for ALL buyers in Germany, not only our customers'],
    ['  of which from outside the EU', H.ext, H.perKg ? `about €${fmtN_(H.perKg, 'en', 1)} per kg at the border` : ''],
    ['  of which through other EU countries', H.intra, 'Often goods from Asia that arrived through another EU port'],
    ['  of which from China', H.cn, H.world > 0 ? `${Math.round(H.cn / H.world * 100)}% of all hair imports` : ''],
    ['  of which directly from African countries', H.africa, 'Almost no hair comes from Africa itself'],
  ];
  table_(sh, L.hFacts, 1, ['What (official)', 'Value', 'Note'], facts);
  sh.getRange(L.hFacts + 1, 2).setNumberFormat(FMT.count); sh.getRange(L.hFacts + 2, 2, 5, 1).setNumberFormat(FMT.eurB);
  sh.getRange(L.hFacts + 1, 1, facts.length, 1).setWrap(true);
  header_(sh.getRange(L.hIn, 1, 1, 3), ['Estimate (change the yellow cells)', 'Value', 'How it is worked out']);
  HAIR_INPUTS.forEach((x, i) => {
    const v = vals && vals[i] !== '' && vals[i] !== null && vals[i] !== undefined ? vals[i] : x[1];
    sh.getRange(I + i, 1).setValue(x[0]).setWrap(true);
    sh.getRange(I + i, 2).setValue(v).setNumberFormat(x[2]).setBackground(APP.color.input).setFontWeight('bold');
    sh.getRange(I + i, 3).setValue(x[3]).setFontStyle('italic').setFontColor('#5f6b7a');
  });
  SpreadsheetApp.getActive().setNamedRange('HAIR_INPUTS', sh.getRange(I, 2, HAIR_INPUTS.length, 1));
  const W = L.hFacts + 1, IMP = L.hFacts + 2, e = I + HAIR_INPUTS.length;
  sh.getRange(e, 1, 3, 1).setValues([['ESTIMATED HAIR MARKET OF AFRICAN WOMEN AND GIRLS A YEAR'], ['Hair imports at shop prices, all buyers in Germany (estimate)'],
    ['African women and girls\' part of all hair sold in Germany (estimate)']]);
  sh.getRange(e, 2, 3, 1).setFormulas([[`=IFERROR(B${W}*B${I},"")`], [`=IFERROR(B${IMP}*B${I + 1},"")`], [`=IFERROR(B${e}/B${e + 1},"")`]]);
  sh.getRange(e, 2, 2, 1).setNumberFormat(FMT.eurB); sh.getRange(e + 2, 2).setNumberFormat(FMT.pct0);
  sh.getRange(e, 3, 3, 1).setValues([['Women and girls × spending per person'], ['Border value × the factor above'], ['A check: it cannot be much more than 100%']]);
  sh.getRange(e, 1, 1, 2).setFontWeight('bold');
  sh.getRange(e, 1, 3, 1).setWrap(true);
  note_(sh, e + 3, 1, 'An estimate, kept apart from the verified market in part 1 (which already holds the German average for personal care). Medical wigs, hairdressers and carnival wigs are in the imports too.');
  table_(sh, L.hYears, 1, ['Year', 'Hair imports from outside the EU', 'Through other EU countries', 'All countries'], H.years, [null, FMT.eurB, FMT.eurB, FMT.eurB]);
  table_(sh, L.hSup, 1, [`Where Germany's hair comes from, ${H.iy}`, 'Hair imports (border price)'], H.suppliers, [null, FMT.eurB]);
  table_(sh, L.hNat, 1, [`Home community: women and girls, ${H.wy}`, 'Women and girls', 'Estimated hair market a year'], H.byNat.map(r => [r[0], r[1], '']), [null, FMT.count, FMT.eurB]);
  H.byNat.forEach((r, i) => sh.getRange(L.hNat + 1 + i, 3).setFormula(`=IFERROR(B${L.hNat + 1 + i}*$B$${I},"")`));
  if (H.years.length) chart_(sh, { kind: 'column', ranges: [sh.getRange(L.hYears, 1, H.years.length + 1, 1), sh.getRange(L.hYears, 4, H.years.length + 1, 1)],
    max: maxOf_(H.years.map(r => [r[3]])), title: 'Hair and wigs: imports into Germany from all countries, € a year', src: S, row: L.hairT, col: 11, height: 400 });
  if (H.suppliers.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.hSup, 1, H.suppliers.length + 1, 1), sh.getRange(L.hSup, 2, H.suppliers.length + 1, 1)],
    max: H.suppliers[0][1], colors: [PALETTE.accent], title: `Where Germany's hair and wigs come from, € ${H.iy} (top 10)`, src: S, row: L.hairT + CHART_ROWS, col: 11, height: 400 });
  if (H.byNat.length) chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.hNat, 1, H.byNat.length + 1, 1), sh.getRange(L.hNat, 2, H.byNat.length + 1, 1)],
    max: H.byNat[0][1], title: `African women and girls in Germany by home community, ${H.wy}`, src: S, row: L.hairT + 2 * CHART_ROWS, col: 11, height: 400 });
}
function writeReach_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.reach), L = reachLayout_(), M = R.market, nw = R.newc, F = L.facts;
  sh.getCharts().forEach(x => sh.removeChart(x));
  const rows = [
    [`African citizens living in Germany, 1 January ${M.popY || ''}`, M.ok ? M.citizens : '', 'Eurostat migr_pop1ctz – official count'],
    [`Africans who became German citizens, ${nw.n0 || ''}–${nw.ny || ''}`, nw.natAll || '', 'Eurostat migr_acq – official, but they count as Germans, so they are not in the verified market'],
    ['Food and personal care: what one person spends a year', M.ok ? M.pp : '', 'Eurostat national accounts (see Market_Size)'],
    ['VERIFIED MARKET A YEAR (Market_Size)', M.ok ? M.total : '', 'Our main figure'],
  ];
  sh.getRange(F + 1, 1, rows.length, 3).setValues(rows);
  [FMT.count, FMT.count, FMT.eur0, FMT.eurB].forEach((f, i) => sh.getRange(F + 1 + i, 2).setNumberFormat(f));
  sh.getRange(F + 4, 1, 1, 2).setFontWeight('bold');
  if (!M.ok) return;
  chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.cHead, 1, 7, 1), sh.getRange(L.cHead, 2, 7, 1)], colors: [PALETTE.main],
    title: 'The market step by step, € a year (middle estimate)', src: src_('P_ECON_STATUS', 'Eurostat; AfroKauf estimate'), row: L.T, col: 9, height: 400, width: 600 });
}
/** City_Potential: values from the market, live formulas for what each place can carry, and the counts you typed (kept by place name). */
function writeCity_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.city), L = cityLayout_(), M = R.market, I = L.inFirst, F = I + CITY_INPUTS.length;
  sh.getCharts().forEach(x => sh.removeChart(x));
  const kept = {}, old = sh.getRange(L.first, 1, L.n, 11).getValues();
  old.forEach(r => { if (r[0] !== '' && (r[9] !== '' || r[10] !== '')) kept[r[0]] = [r[9], r[10]]; });
  const saved = getBig_('cityCounts');
  if (saved) { const o = JSON.parse(saved); Object.keys(o).forEach(k => { if (!kept[k]) kept[k] = o[k]; }); delBig_('cityCounts'); }
  clearBelow_(sh, L.tabT, 15);
  sh.getRange(L.first, 10, L.n, 2).setBackground(null);
  heading_(sh, L.tabT, '2. What each place can carry');
  if (!M.ok) { noData_(sh, L.first); return; }
  const rows = [['Germany (all African citizens)', '', M.citizens, M.total, M.rest, M.n]].concat(
    M.cities.slice(0, L.n - 1).map(r => [r[0], r[1], r[2], r[4], r[3] === '' ? '' : r[3] * M.rest, r[5]]));
  header_(sh.getRange(L.head, 1, 1, 14), ['Place', 'State', 'African citizens (Germany: newest; places: Census 2022)', 'Food and care market a year (verified)',
    'Eating out a year (verified)', 'Spent in African shops a year', 'Small shops it can carry', 'Supermarkets it can carry', 'Restaurants it can carry',
    'African shops today (you count)', 'African restaurants today (you count)', 'Member shops (Hub)', 'Shops: what it means', 'Supermarket: what it means']);
  const n = rows.length, at = i => L.first + i;
  sh.getRange(L.first, 1, n, 5).setValues(rows.map(x => x.slice(0, 5)));
  sh.getRange(L.first, 12, n, 1).setValues(rows.map(x => [x[5]]));
  sh.getRange(L.first, 6, n, 4).setFormulas(rows.map((x, i) => { const r = at(i); return [`=IFERROR(D${r}*$B$${F}*$B$${I},"")`, `=IFERROR(F${r}/$B$${I + 1},"")`,
    `=IFERROR(F${r}/$B$${I + 2},"")`, `=IFERROR(E${r}*$B$${F}*$B$${I + 3}/$B$${I + 4},"")`]; }));
  sh.getRange(L.first, 10, n, 2).setValues(rows.map(x => kept[x[0]] || ['', ''])).setBackground(APP.color.input);
  sh.getRange(L.first, 13, n, 2).setFormulas(rows.map((x, i) => { const r = at(i); return [
    `=IF(G${r}="","",IF(J${r}="","Count the African shops here",IF(J${r}>G${r}*1.2,"More shops than the market carries: buy together, then merge",IF(J${r}<G${r}*0.8,"Room for more shops","About right"))))`,
    `=IF(H${r}="","",IF(H${r}>=0.95,"Money for about "&ROUND(H${r},0)&" supermarket(s)","Too small for a supermarket on its own"))`]; }));
  [null, null, FMT.count, FMT.eurB, FMT.eurB, FMT.eurB, '#,##0', '#,##0.0', '#,##0', FMT.count, FMT.count, FMT.count].forEach((f, j) => { if (f) sh.getRange(L.first, 1 + j, n, 1).setNumberFormat(f); });
  sh.getRange(L.first, 1, 1, 14).setFontWeight('bold');
  sh.getRange(L.first, 13, n, 2).setWrap(true);
  note_(sh, L.first + n, 1, `Market per place = its share of African citizens in the Census 2022 × today's total. Eating out: Eurostat national accounts (restaurants and cafés), €${fmtN_(Math.round(M.s.rest), 'en')} a person a year.`);
  note_(sh, L.first + n + 1, 1, 'Your counts in the yellow columns stay when you press Compute or update the sheet. A place that drops out of the list keeps its count until it comes back.');
  // Charts: top 15 places (row 1 is Germany, left out)
  const v = getRange_('CITY_INPUTS').getValues().map(r => r[0]), fac = v[5] === 'Yes' && M.reach ? M.reach : 1, k = Math.min(15, n - 1);
  const shopMax = rows[1] ? rows[1][3] * fac * num_(v[0]) / (num_(v[1]) || 1) : 0, superMax = shopMax * (num_(v[1]) || 1) / (num_(v[2]) || 1);
  const S = src_('P_ECON_STATUS', 'Eurostat, Census 2022') + '; AfroKauf assumptions';
  heading_(sh, L.chartT, '3. Charts: the 15 biggest places (with the assumptions above)');
  if (k > 0) {
    chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.first + 1, 1, k, 1), sh.getRange(L.first + 1, 7, k, 1)], max: shopMax,
      title: 'Small African shops each place can carry (number)', src: S, row: L.chartT + 1, col: 1, height: 420, width: 620 });
    chart_(sh, { kind: 'bar', ranges: [sh.getRange(L.first + 1, 1, k, 1), sh.getRange(L.first + 1, 8, k, 1)], max: superMax, colors: [PALETTE.accent], format: '#,##0.0',
      title: 'African supermarkets each place can carry (number)', src: S, row: L.chartT + 1, col: 6, height: 420, width: 620 });
  }
}
function writeCosts_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.costs), L = costsLayout_(), K = R.costs, S = src_('P_ECON_STATUS', 'Eurostat structural business statistics');
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 16);
  heading_(sh, L.T, `1. Shops like ours compared with supermarkets, Germany ${K.by || ''}`);
  if (!K.ok) { noData_(sh, L.bench + 1); return; }
  table_(sh, L.bench, 1, ['Measure', 'Other food shops (NACE 47.29)', 'Supermarkets (NACE 47.11)', 'What it means'], K.rows);
  const fm = [FMT.count, '+0.0%;-0.0%', FMT.eur, '#,##0', '#,##0.0', FMT.eur0, FMT.pct, FMT.pct, FMT.pct, FMT.pct, FMT.pct, FMT.eur0, FMT.pct];
  fm.forEach((f, i) => sh.getRange(L.bench + 1 + i, 2, 1, 2).setNumberFormat(f));
  sh.getRange(L.bench + 1, 1, K.rows.length, 4).setWrap(true).setVerticalAlignment('top');
  const a = K.shops, b = K.super, cs = [['Cost of the goods', a.goods, b.goods], ['Staff', a.staff, b.staff], ['Rent, energy, services', a.other, b.other], ['Left over', a.left, b.left]];
  note_(sh, L.T, 14, 'Chart data:');
  table_(sh, L.bench, 14, ['Share of sales', 'Other food shops', 'Supermarkets'], cs, [null, FMT.pct, FMT.pct]);
  chart_(sh, { kind: 'bar', series: 2, ranges: [sh.getRange(L.bench, 14, 5, 1), sh.getRange(L.bench, 15, 5, 2)], max: maxOf_(cs.map(r => [r[1], r[2]])), format: 'percent',
    colors: [PALETTE.main, PALETTE.slate], title: `Where each euro of sales goes, % of sales, ${K.by}`, src: S, row: L.bench, col: 7, height: 400 });
  heading_(sh, L.yearsT, '2. How many shops like ours there are in Germany');
  table_(sh, L.years, 1, ['Year', 'Other food shops (businesses)', 'Change on the year before'], K.years, [null, FMT.count, '+0.0%;-0.0%']);
  if (K.years.length) chart_(sh, { kind: 'column', ranges: [sh.getRange(L.years, 1, K.years.length + 1, 1), sh.getRange(L.years, 2, K.years.length + 1, 1)],
    max: maxOf_(K.years.map(r => [r[1]])), title: 'Other food shops in Germany (NACE 47.29), number of businesses', src: S, row: L.bench + CHART_ROWS, col: 7, height: 400 });
  heading_(sh, L.wageT, '3. The minimum wage: what staff cost from 2024 to 2027');
  table_(sh, L.wage, 1, ['Year', 'Minimum wage, € per hour', 'Change on the year before', 'One full-time worker a month, with employer charges',
    `Extra a year for a typical shop (${fmtN_(K.fteTypical, 'en', 1)} full-time staff) compared with 2025`], K.wage, [null, FMT.eurKg, '+0.0%;-0.0%', FMT.eur0, FMT.eur0]);
  sh.getRange(L.wage, 1, 1, 5).setWrap(true);
  note_(sh, L.wage + K.wage.length + 1, 1, `Only for staff paid the minimum wage. Full time = 40 hours a week. Employer charges: ${Math.round(K.chargeRate * 100)}% on top of wages (business statistics).`);
  const f = R.food;
  note_(sh, L.wage + K.wage.length + 2, 1, f && f.elec !== '' ? `Electricity for consumers in Germany: ${fmtP_(f.elec, 'en', true)} on a year before (${f.M}, Eurostat). Compare your contract once a year.` :
    'Electricity: see Food_Prices.');
  heading_(sh, L.netT, `4. Our member shops compared with the benchmark (only from ${K.min} shops)`);
  if (K.net.length) {
    table_(sh, L.net, 1, ['Measure', 'Member shops (median)', 'Other food shops in Germany', 'Reading'], K.net);
    sh.getRange(L.net + 1, 2, 1, 2).setNumberFormat(FMT.pct); sh.getRange(L.net + 2, 2, 1, 2).setNumberFormat(FMT.eur);
  } else note_(sh, L.net, 1, `Shows when at least ${K.min} shops share data (now: ${K.n}).`);
}

// ------------------------------------------------------------------ Compute: every table, chart and the report
function computeAll() { requireBuilt_(); startBuild_('compute'); }
function results_() {
  const Y = year_(), C = readCountries_(), P = readProducts_(false), min = minShops_();
  const R = { Y, P, lang: lang_(), min };
  R.comm = commResults_(readRaw_('rawPop'), readRaw_('rawCensus'), C);
  R.imp = importResults_(readRaw_('rawImports'), P, Y);
  R.food = foodResults_(readRaw_('rawFood'));
  R.home = homeResults_(readRaw_('rawHome'), C, R.comm, Y);
  const shops = readRaw_('netShops');
  R.net = networkResults_(shops, readRaw_('netCats'), readRaw_('netZones'), min);
  R.econ = readRaw_('rawEcon');
  R.market = marketResults_(R.econ, R.comm, shops, Y, min);
  R.hair = hairResults_(R.econ, C, Y);
  R.newc = newcomerResults_(R.econ, R.comm, C);
  R.costs = costResults_(R.econ, shops, min);
  R.survey = surveyResults_(readSurvey_(), R.home.costDE);
  R.sample = /SAMPLE|MIXED|none/.test(String(getParam_('P_SOURCE')));
  return R;
}

// ------------------------------------------------------------------ Dashboard
function dashRows_(R) {
  const c = R.comm, m = R.imp, f = R.food, n = R.net, pct = v => v === '' ? '' : (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
  const top3 = c.nat.filter(r => num_(r[2]) > 0).slice(0, 3).map(r => r[0]).join(', ');
  const g = c.grow[0], city = c.cities[0], grow = m.grow[0], rise = m.rise[0];
  return [
    ['African citizens living in Germany', c.total || '', c.total ? `${pct(change_(c.total, c.total5))} since ${c.Y5}. ${Math.round(c.sub).toLocaleString('en-US')} from south of the Sahara.` : 'No figures yet.', `1 January ${c.Y || '–'}, Eurostat`],
    ['Market: what African citizens spend on food and personal care a year', R.market && R.market.ok ? R.market.total : '',
      R.market && R.market.ok ? 'The verified figure (official counts × average spending). Families and friends come on top: see Household_Reach.' : 'No figures yet.', `Eurostat, prices of ${R.market && R.market.s ? R.market.s.py || '–' : '–'}`],
    ['Biggest communities', top3 || '–', 'Different communities buy different products: stock for the ones near your shop.', `1 January ${c.Y || '–'}`],
    ['Fastest-growing large community', g ? g[0] : '–', g ? `${pct(g[4])} in 5 years (${Number(g[2]).toLocaleString('en-US')} people).` : 'Needs at least 20,000 people.', 'Eurostat'],
    ['City or district with most African citizens', city ? `${city[0]}` : '–', city ? `${Number(city[2]).toLocaleString('en-US')} people. Top 3: ${c.cities.slice(0, 3).map(r => r[0]).join(', ')}.` : 'No census figures yet.', 'Census 2022'],
    [`EU imports from Africa of our ${R.P.length} products`, m.total || '', m.total ? `${pct(change_(m.total, m.total5))} since ${m.Y - 5}. Supply is growing or shrinking with this.` : 'No figures yet.', `${m.Y}, Eurostat Comext`],
    ['Fastest-growing import', grow ? grow.name : '–', grow ? `${pct(grow.ch)} in 5 years.` : '–', `${m.Y - 5}–${m.Y}`],
    ['Biggest price rise at the border', rise ? rise.name : '–', rise ? `${pct(rise.ch)} per kg in one year: expect higher wholesale prices.` : '–', `${m.Y - 1}–${m.Y}`],
    ['Food prices in Germany', f.food === '' ? '' : f.food, f.food === '' ? 'No figures yet.' : `Change on a year before. All prices: ${pct(f.all)}. Electricity: ${pct(f.elec)}.`, `${f.M || '–'}, Eurostat`],
    ['Shops sharing network data', n.n, n.ok ? `Median margin ${Math.round(n.margin * 1000) / 10}%. Best-selling category: ${n.bestCat || '–'}.` : `Network figures show from ${n.min} shops.`, 'AfroKauf Hub'],
  ];
}
function writeDashboard_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.dashboard), L = dashLayout_(), rows = dashRows_(R);
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 4);
  if (R.sample) sh.getRange(L.T, 1).setValue('SAMPLE DATA – made-up numbers. Run "Get the real data (free)" before you share anything.').setFontWeight('bold').setFontColor('#a50e0e');
  else heading_(sh, L.T, `Key numbers – ${stamp_().slice(0, 10)}`);
  table_(sh, L.head, 1, ['Measure', 'Value', 'What it means for a shop', 'When and source'], rows);
  const fm = [FMT.count, FMT.eurB, null, null, null, FMT.eur, null, null, FMT.pct, FMT.count];
  fm.forEach((f, i) => { if (f) sh.getRange(L.first + i, 2).setNumberFormat(f); });
  sh.getRange(L.first, 2, rows.length, 1).setFontWeight('bold').setHorizontalAlignment('left');
  sh.getRange(L.first, 3, rows.length, 1).setWrap(true);
  const cm = ss.getSheetByName(APP.sheets.communities), CL = commLayout_(), im = ss.getSheetByName(APP.sheets.imports), IL = importsLayout_();
  const fd = ss.getSheetByName(APP.sheets.food), FL = foodLayout_();
  const c = R.comm, m = R.imp, f = R.food;
  if (c.cities.length) chart_(sh, { kind: 'bar', ranges: [cm.getRange(CL.cityHead, 1, 13, 1), cm.getRange(CL.cityHead, 3, 13, 1)], max: c.cities[0][2],
    title: 'Where African citizens live: top 12 cities and districts, Census 2022', src: src_('P_CENSUS_STATUS', 'Eurostat, Census 2022'), row: L.charts, col: 1, height: 400, width: 600 });
  if (c.total > 0) chart_(sh, { kind: 'bar', ranges: [cm.getRange(CL.natHead, 1, 11, 1), cm.getRange(CL.natHead, 3, 11, 1)], max: num_(c.nat[0][2]),
    title: `Top 10 home countries: citizens in Germany, 1 January ${c.Y}`, src: src_('P_POP_STATUS', 'Eurostat'), row: L.charts, col: 4, height: 400, width: 600 });
  if (m.total > 0) chart_(sh, { kind: 'bar', ranges: [im.getRange(IL.prodHead, 1, Math.min(12, m.prod.length) + 1, 1), im.getRange(IL.prodHead, 3, Math.min(12, m.prod.length) + 1, 1)],
    max: num_(m.prod[0][2]), title: `EU imports from Africa by product, € in ${m.Y}`, src: src_('P_IMP_STATUS', 'Eurostat Comext'), row: L.charts + CHART_ROWS, col: 1, height: 400, width: 600 });
  if (f.rows.length) chart_(sh, { kind: 'bar', ranges: [fd.getRange(FL.head, 1, f.rows.length + 1, 1), fd.getRange(FL.head, 2, f.rows.length + 1, 1)],
    max: maxOf_(f.rows.map(r => [r[1]])), min: minOf_(f.rows.map(r => [r[1]])), format: 'percent', colors: [PALETTE.accent],
    title: `Price change in Germany by group, ${f.M}, on a year before`, src: src_('P_FOOD_STATUS', 'Eurostat HICP'), row: L.charts + CHART_ROWS, col: 4, height: 400, width: 600 });
}

// ------------------------------------------------------------------ Monthly report (English, Deutsch, Français)
const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
};
// Translations of the default food groups and products (other names stay as typed on Products).
const NAMES_DE = { 'All items': 'Alle Waren', 'Food': 'Lebensmittel', 'Cereals (incl. rice)': 'Getreide (mit Reis)', 'Poultry': 'Geflügel',
  'Fish, fresh or frozen': 'Fisch, frisch oder tiefgekühlt', 'Fish, dried or smoked': 'Fisch, getrocknet oder geräuchert', 'Vegetable oils': 'Pflanzenöle',
  'Tropical fruits': 'Tropische Früchte', 'Tubers and plantains': 'Knollen und Kochbananen', 'Beans and pulses': 'Bohnen und Hülsenfrüchte',
  'Sauces and seasoning': 'Soßen und Würzmittel', 'Spices and herbs': 'Gewürze und Kräuter', 'Soft drinks': 'Erfrischungsgetränke', 'Electricity': 'Strom',
  'Yams': 'Yams', 'Cassava': 'Maniok', 'Cocoyam (taro)': 'Cocoyam (Taro)', 'Plantains': 'Kochbananen', 'Gari and cassava flour': 'Gari und Maniokmehl',
  'Plantain and fruit flour': 'Kochbananen- und Fruchtmehl', 'Red palm oil': 'Rotes Palmöl', 'Groundnuts': 'Erdnüsse', 'Egusi (melon seeds)': 'Egusi (Melonenkerne)',
  'Sesame': 'Sesam', 'Cashew nuts': 'Cashewnüsse', 'Black-eyed beans': 'Augenbohnen', 'Dried chili pepper': 'Getrocknete Chilis', 'Ginger': 'Ingwer',
  'Smoked fish': 'Räucherfisch', 'Dried fish': 'Trockenfisch', 'Synthetic hair and wigs': 'Kunsthaar und Perücken', 'Human hair wigs': 'Echthaarperücken', 'Synthetic wigs': 'Kunsthaarperücken', 'Wigs and lashes, other': 'Perücken und Wimpern, andere', 'Human hair (loose)': 'Echthaar (lose)' };
const NAMES_FR = { 'All items': 'Ensemble des prix', 'Food': 'Alimentation', 'Cereals (incl. rice)': 'Céréales (riz compris)', 'Poultry': 'Volaille',
  'Fish, fresh or frozen': 'Poisson frais ou surgelé', 'Fish, dried or smoked': 'Poisson séché ou fumé', 'Vegetable oils': 'Huiles végétales',
  'Tropical fruits': 'Fruits tropicaux', 'Tubers and plantains': 'Tubercules et bananes plantains', 'Beans and pulses': 'Haricots et légumineuses',
  'Sauces and seasoning': 'Sauces et assaisonnements', 'Spices and herbs': 'Épices et herbes', 'Soft drinks': 'Boissons rafraîchissantes', 'Electricity': 'Électricité',
  'Yams': 'Igname', 'Cassava': 'Manioc', 'Cocoyam (taro)': 'Macabo (taro)', 'Plantains': 'Bananes plantains', 'Gari and cassava flour': 'Gari et farine de manioc',
  'Plantain and fruit flour': 'Farine de plantain et de fruits', 'Red palm oil': 'Huile de palme rouge', 'Groundnuts': 'Arachides', 'Egusi (melon seeds)': 'Egusi (graines de melon)',
  'Sesame': 'Sésame', 'Cashew nuts': 'Noix de cajou', 'Black-eyed beans': 'Haricots niébé', 'Dried chili pepper': 'Piment séché', 'Ginger': 'Gingembre',
  'Smoked fish': 'Poisson fumé', 'Dried fish': 'Poisson séché', 'Synthetic hair and wigs': 'Cheveux synthétiques et perruques', 'Human hair wigs': 'Perruques en cheveux naturels', 'Synthetic wigs': 'Perruques synthétiques', 'Wigs and lashes, other': 'Perruques et cils, autres', 'Human hair (loose)': 'Cheveux naturels (en vrac)' };
// Country names in German and French (other names stay as typed on Countries).
const COUNTRY_DE = { 'Algeria': 'Algerien', 'Angola': 'Angola', 'Benin': 'Benin', 'Botswana': 'Botswana', 'Burkina Faso': 'Burkina Faso', 'Burundi': 'Burundi', 'Cabo Verde': 'Cabo Verde', 'Cameroon': 'Kamerun', 'Central African Republic': 'Zentralafrikanische Republik', 'Chad': 'Tschad', 'Comoros': 'Komoren', 'Congo': 'Kongo', 'DR Congo': 'DR Kongo', "Côte d'Ivoire": 'Elfenbeinküste', 'Djibouti': 'Dschibuti', 'Egypt': 'Ägypten', 'Equatorial Guinea': 'Äquatorialguinea', 'Eritrea': 'Eritrea', 'Eswatini': 'Eswatini', 'Ethiopia': 'Äthiopien', 'Gabon': 'Gabun', 'Gambia': 'Gambia', 'Ghana': 'Ghana', 'Guinea': 'Guinea', 'Guinea-Bissau': 'Guinea-Bissau', 'Kenya': 'Kenia', 'Lesotho': 'Lesotho', 'Liberia': 'Liberia', 'Libya': 'Libyen', 'Madagascar': 'Madagaskar', 'Malawi': 'Malawi', 'Mali': 'Mali', 'Mauritania': 'Mauretanien', 'Mauritius': 'Mauritius', 'Morocco': 'Marokko', 'Mozambique': 'Mosambik', 'Namibia': 'Namibia', 'Niger': 'Niger', 'Nigeria': 'Nigeria', 'Rwanda': 'Ruanda', 'Sao Tome and Principe': 'São Tomé und Príncipe', 'Senegal': 'Senegal', 'Seychelles': 'Seychellen', 'Sierra Leone': 'Sierra Leone', 'Somalia': 'Somalia', 'South Africa': 'Südafrika', 'South Sudan': 'Südsudan', 'Sudan': 'Sudan', 'Tanzania': 'Tansania', 'Togo': 'Togo', 'Tunisia': 'Tunesien', 'Uganda': 'Uganda', 'Zambia': 'Sambia', 'Zimbabwe': 'Simbabwe' };
const COUNTRY_FR = { 'Algeria': 'Algérie', 'Angola': 'Angola', 'Benin': 'Bénin', 'Botswana': 'Botswana', 'Burkina Faso': 'Burkina Faso', 'Burundi': 'Burundi', 'Cabo Verde': 'Cap-Vert', 'Cameroon': 'Cameroun', 'Central African Republic': 'République centrafricaine', 'Chad': 'Tchad', 'Comoros': 'Comores', 'Congo': 'Congo', 'DR Congo': 'RD Congo', "Côte d'Ivoire": 'Côte d’Ivoire', 'Djibouti': 'Djibouti', 'Egypt': 'Égypte', 'Equatorial Guinea': 'Guinée équatoriale', 'Eritrea': 'Érythrée', 'Eswatini': 'Eswatini', 'Ethiopia': 'Éthiopie', 'Gabon': 'Gabon', 'Gambia': 'Gambie', 'Ghana': 'Ghana', 'Guinea': 'Guinée', 'Guinea-Bissau': 'Guinée-Bissau', 'Kenya': 'Kenya', 'Lesotho': 'Lesotho', 'Liberia': 'Liberia', 'Libya': 'Libye', 'Madagascar': 'Madagascar', 'Malawi': 'Malawi', 'Mali': 'Mali', 'Mauritania': 'Mauritanie', 'Mauritius': 'Maurice', 'Morocco': 'Maroc', 'Mozambique': 'Mozambique', 'Namibia': 'Namibie', 'Niger': 'Niger', 'Nigeria': 'Nigeria', 'Rwanda': 'Rwanda', 'Sao Tome and Principe': 'Sao Tomé-et-Principe', 'Senegal': 'Sénégal', 'Seychelles': 'Seychelles', 'Sierra Leone': 'Sierra Leone', 'Somalia': 'Somalie', 'South Africa': 'Afrique du Sud', 'South Sudan': 'Soudan du Sud', 'Sudan': 'Soudan', 'Tanzania': 'Tanzanie', 'Togo': 'Togo', 'Tunisia': 'Tunisie', 'Uganda': 'Ouganda', 'Zambia': 'Zambie', 'Zimbabwe': 'Zimbabwe' };
Object.assign(NAMES_DE, COUNTRY_DE); Object.assign(NAMES_FR, COUNTRY_FR);
function tr_(name, lang) { return lang === 'de' ? NAMES_DE[name] || name : lang === 'fr' ? NAMES_FR[name] || name : name; }
function fmtN_(v, lang, dec) {
  const s = Number(v).toFixed(dec || 0), parts = s.split('.'), sep = lang === 'en' ? ',' : lang === 'de' ? '.' : '\u202F';
  const int = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return parts[1] ? int + (lang === 'en' ? '.' : ',') + parts[1] : int;
}
function fmtP_(v, lang, sign) { const x = Math.round(v * 1000) / 10, s = fmtN_(Math.abs(x), lang, Math.abs(x) < 10 ? 1 : 0); return (sign ? (x > 0 ? '+' : x < 0 ? '−' : '') : x < 0 ? '−' : '') + s + (lang === 'en' ? '%' : '\u00A0%'); }
function fmtE_(v, lang) {
  if (v >= 1e9) return fmtN_(v / 1e9, lang, 1) + (lang === 'en' ? ' billion euros' : lang === 'de' ? ' Mrd. Euro' : ' milliards d’euros');
  if (v >= 1e6) return fmtN_(v / 1e6, lang, 1) + (lang === 'en' ? ' million euros' : lang === 'de' ? ' Mio. Euro' : ' millions d’euros');
  return fmtN_(v, lang, 0) + (lang === 'en' ? ' euros' : lang === 'de' ? ' Euro' : ' euros');
}
const REPORT_TEXT = {
  en: {
    title: m => `AfroKauf Market Report – ${m}`, sub: d => `For the member shops of the AfroKauf Verbund · prepared ${d}`,
    s1: 'Your customers', s2: 'Prices in Germany', s3: 'Supply from Africa', s4: 'Home countries', s5: 'The network', s6: 'Three things to do this month', s7: 'Ask AfroKauf',
    pop: (n, ch, y) => `${n} people with an African citizenship lived in Germany on 1 January ${y}${ch ? ` (${ch} in five years)` : ''}. Germans of African origin come on top.`,
    top: list => `Biggest communities: ${list}.`,
    grow: (c, ch) => `Fastest-growing large community: ${c} (${ch} in five years). Do you stock what they buy?`,
    market: (v, pp) => `Together they spend about ${v} a year on food and personal care (at the German average of ${pp} per person).`,
    share: p => `Our member shops sell about ${p} of this market today.`,
    hair: (v, y, cn) => `Hair: Germany imported ${v} of wigs, extensions and braiding hair in ${y}, ${cn} of it from China – almost nothing from Africa. Buying together, directly from the makers, can lower our prices.`,
    city: (list) => `Most African citizens live in ${list} (Census 2022).`,
    food: (m, f, a) => `Food prices in German shops in ${m}: ${f} on a year before (all prices: ${a}).`,
    risers: list => `Rising most: ${list}.`, fallers: list => `Cheaper than a year ago: ${list}.`,
    elec: e => `Electricity: ${e} on a year before.`,
    imp: (n, v, ch, y) => `The EU bought ${v} of our ${n} products from Africa in ${y}${ch ? ` (${ch} in five years)` : ''}.`,
    impGrow: (p, ch) => `Fastest-growing: ${p} (${ch} in five years).`,
    rise: (p, ch) => `Border price rising most: ${p}, ${ch} per kg in one year. Expect your wholesaler to follow.`,
    fx: list => `One euro buys more than five years ago in: ${list}. Buying directly there can pay off, and money sent home goes further.`,
    cost: (c, fee) => `Sending money home from Germany costs on average ${c} of the amount – about ${fee} on €200.`,
    dear: list => `Most expensive among the large communities: ${list}. A licensed money-transfer partner in your shop can win these customers.`,
    survey: (n, list) => `Our money survey (${n} answers) – how people send: ${list}.`,
    tipRemit: (c, p, fee) => `Sending money to ${c} costs ${p} (about ${fee} on €200): ask AfroKauf about becoming the agent of a licensed money-transfer company.`,
    netOk: (n, m, c) => `${n} shops share their figures. Median margin: ${m}. Biggest category: ${c}.`,
    netNo: (n, min) => `Network figures start when at least ${min} shops share data (now: ${n}). Ask us how to share through the Shop Manager.`,
    tipFood: 'Food prices are rising faster than other prices: check your shelf prices this month, not once a year.',
    tipGroup: g => `Much dearer than a year ago: ${g}. Compare two wholesalers before you reorder.`,
    tipCheap: g => `Cheaper than a year ago: ${g}. Ask your wholesaler for the lower price.`,
    tipElecUp: 'Electricity is dearer: check your freezer temperatures and compare your electricity contract.',
    tipElecDown: 'Electricity is cheaper than a year ago: ask your supplier for a better rate.',
    tipFx: c => `One euro buys much more in ${c} than five years ago: ask AfroKauf about buying directly from there.`,
    tipCommunity: c => `The community from ${c} is growing fast: add two or three of their favourite products.`,
    tipShare: 'Share your Shop Manager summary with AfroKauf: the more shops share, the sooner you get network figures.',
    tipStock: 'Check your products close to expiry each week and sell them first with a small discount.',
    ask: c => `Members: one question a month is included – about prices, products, stock, your shop floor, marketing or funding. ${c}. For tax and legal questions we connect you with licensed tax advisers and lawyers.`,
    src: 'Sources: Eurostat, World Bank, IMF, AfroKauf Hub. Official figures arrive with a delay of a few weeks to a year.',
    sample: 'SAMPLE DATA – these numbers are made up. Do not send this report.',
  },
  de: {
    title: m => `AfroKauf Marktbericht – ${m}`, sub: d => `Für die Mitgliedsläden des AfroKauf Verbunds · erstellt am ${d}`,
    s1: 'Ihre Kundschaft', s2: 'Preise in Deutschland', s3: 'Nachschub aus Afrika', s4: 'Herkunftsländer', s5: 'Das Netzwerk', s6: 'Drei Dinge für diesen Monat', s7: 'Fragen Sie AfroKauf',
    pop: (n, ch, y) => `${n} Menschen mit afrikanischer Staatsangehörigkeit lebten am 1. Januar ${y} in Deutschland${ch ? ` (${ch} in fünf Jahren)` : ''}. Dazu kommen Deutsche afrikanischer Herkunft.`,
    market: (v, pp) => `Zusammen geben sie rund ${v} im Jahr für Lebensmittel und Körperpflege aus (beim deutschen Durchschnitt von ${pp} pro Person).`,
    share: p => `Unsere Mitgliedsläden verkaufen heute etwa ${p} dieses Marktes.`,
    hair: (v, y, cn) => `Haare: Deutschland führte ${y} Perücken, Extensions und Flechthaar für ${v} ein, davon ${cn} aus China – fast nichts aus Afrika. Gemeinsam direkt beim Hersteller einkaufen kann unsere Preise senken.`,
    top: list => `Größte Gemeinschaften: ${list}.`,
    grow: (c, ch) => `Am schnellsten wachsende große Gemeinschaft: ${c} (${ch} in fünf Jahren). Führen Sie, was sie kauft?`,
    city: list => `Die meisten leben in ${list} (Zensus 2022).`,
    food: (m, f, a) => `Lebensmittelpreise in deutschen Läden im ${m}: ${f} gegenüber dem Vorjahresmonat (alle Preise: ${a}).`,
    risers: list => `Am stärksten gestiegen: ${list}.`, fallers: list => `Billiger als vor einem Jahr: ${list}.`,
    elec: e => `Strom: ${e} gegenüber dem Vorjahr.`,
    imp: (n, v, ch, y) => `Die EU kaufte ${y} von unseren ${n} Produkten für ${v} in Afrika ein${ch ? ` (${ch} in fünf Jahren)` : ''}.`,
    impGrow: (p, ch) => `Am stärksten gewachsen: ${p} (${ch} in fünf Jahren).`,
    rise: (p, ch) => `Grenzpreis am stärksten gestiegen: ${p}, ${ch} je kg in einem Jahr. Ihr Großhändler wird wohl nachziehen.`,
    fx: list => `Ein Euro ist mehr wert als vor fünf Jahren in diesen Ländern: ${list}. Direkt dort einzukaufen kann sich lohnen, und Geld nach Hause reicht weiter.`,
    cost: (c, fee) => `Geld aus Deutschland nach Hause zu schicken kostet im Schnitt ${c} des Betrags – etwa ${fee} bei 200 €.`,
    dear: list => `Am teuersten unter den großen Gemeinschaften: ${list}. Ein zugelassener Geldtransfer-Partner im Laden gewinnt diese Kundschaft.`,
    survey: (n, list) => `Unsere Geldtransfer-Umfrage (${n} Antworten) – so wird geschickt: ${list}.`,
    tipRemit: (c, p, fee) => `Geld schicken ins Herkunftsland ${c} kostet ${p} (etwa ${fee} bei 200 €): Fragen Sie AfroKauf, wie Sie Agentur eines zugelassenen Geldtransfer-Anbieters werden.`,
    netOk: (n, m, c) => `${n} Läden teilen ihre Zahlen. Mittlere Marge (Median): ${m}. Größte Warengruppe: ${c}.`,
    netNo: (n, min) => `Netzwerkzahlen gibt es ab ${min} Läden, die Daten teilen (jetzt: ${n}). Fragen Sie uns, wie das mit dem Shop Manager geht.`,
    tipFood: 'Lebensmittel werden schneller teurer als andere Waren: Prüfen Sie Ihre Regalpreise diesen Monat, nicht nur einmal im Jahr.',
    tipGroup: g => `Deutlich teurer als vor einem Jahr: ${g}. Vergleichen Sie zwei Großhändler, bevor Sie nachbestellen.`,
    tipCheap: g => `Billiger als vor einem Jahr: ${g}. Fragen Sie Ihren Großhändler nach dem niedrigeren Preis.`,
    tipElecUp: 'Strom ist teurer: Prüfen Sie die Temperatur Ihrer Tiefkühler und vergleichen Sie Ihren Stromvertrag.',
    tipElecDown: 'Strom ist billiger als vor einem Jahr: Fragen Sie Ihren Anbieter nach einem besseren Tarif.',
    tipFx: c => `Der Euro ist viel mehr wert als vor fünf Jahren (${c}): Fragen Sie AfroKauf nach dem Direkteinkauf dort.`,
    tipCommunity: c => `Schnell wachsende Gemeinschaft (Herkunftsland ${c}): Nehmen Sie zwei oder drei ihrer Lieblingsprodukte auf.`,
    tipShare: 'Teilen Sie Ihre Shop-Manager-Zusammenfassung mit AfroKauf: Je mehr Läden teilen, desto früher gibt es Netzwerkzahlen.',
    tipStock: 'Prüfen Sie jede Woche die Waren kurz vor dem Ablaufdatum und verkaufen Sie sie zuerst, mit kleinem Rabatt.',
    ask: c => `Mitglieder: Eine Frage pro Monat ist inklusive – zu Preisen, Sortiment, Lager, Ladenfläche, Werbung oder Förderung. ${c}. Bei Steuer- und Rechtsfragen vermitteln wir zugelassene Steuerberater und Anwälte.`,
    src: 'Quellen: Eurostat, Weltbank, IWF, AfroKauf Hub. Amtliche Zahlen erscheinen mit einigen Wochen bis einem Jahr Verzögerung.',
    sample: 'BEISPIELDATEN – diese Zahlen sind erfunden. Bericht nicht verschicken.',
  },
  fr: {
    title: m => `Rapport de marché AfroKauf – ${m}`, sub: d => `Pour les boutiques membres de l’AfroKauf Verbund · préparé le ${d}`,
    s1: 'Vos clients', s2: 'Les prix en Allemagne', s3: 'L’approvisionnement depuis l’Afrique', s4: 'Les pays d’origine', s5: 'Le réseau', s6: 'Trois actions pour ce mois', s7: 'Demandez à AfroKauf',
    pop: (n, ch, y) => `${n} personnes de nationalité africaine vivaient en Allemagne au 1er janvier ${y}${ch ? ` (${ch} en cinq ans)` : ''}. S’y ajoutent les Allemands d’origine africaine.`,
    market: (v, pp) => `Ensemble, ils dépensent environ ${v} par an en alimentation et soins personnels (à la moyenne allemande de ${pp} par personne).`,
    share: p => `Nos magasins membres vendent aujourd’hui environ ${p} de ce marché.`,
    hair: (v, y, cn) => `Cheveux : l’Allemagne a importé pour ${v} de perruques, extensions et mèches en ${y}, dont ${cn} de Chine – presque rien d’Afrique. Acheter ensemble, directement chez les fabricants, peut baisser nos prix.`,
    top: list => `Plus grandes communautés : ${list}.`,
    grow: (c, ch) => `Grande communauté qui grandit le plus vite : ${c} (${ch} en cinq ans). Avez-vous ce qu’elle achète ?`,
    city: list => `La plupart vivent à ${list} (recensement 2022).`,
    food: (m, f, a) => `Prix de l’alimentation dans les magasins allemands en ${m} : ${f} sur un an (ensemble des prix : ${a}).`,
    risers: list => `Plus fortes hausses : ${list}.`, fallers: list => `Moins cher qu’il y a un an : ${list}.`,
    elec: e => `Électricité : ${e} sur un an.`,
    imp: (n, v, ch, y) => `En ${y}, l’UE a acheté pour ${v} de nos ${n} produits en Afrique${ch ? ` (${ch} en cinq ans)` : ''}.`,
    impGrow: (p, ch) => `Plus forte croissance : ${p} (${ch} en cinq ans).`,
    rise: (p, ch) => `Prix à la frontière en plus forte hausse : ${p}, ${ch} par kg en un an. Votre grossiste suivra sans doute.`,
    fx: list => `Un euro vaut plus qu’il y a cinq ans dans ces pays : ${list}. Acheter directement là-bas peut être rentable, et l’argent envoyé va plus loin.`,
    cost: (c, fee) => `Envoyer de l’argent depuis l’Allemagne coûte en moyenne ${c} du montant – environ ${fee} pour 200 €.`,
    dear: list => `Le plus cher parmi les grandes communautés : ${list}. Un partenaire agréé de transfert d’argent dans votre boutique attire ces clients.`,
    survey: (n, list) => `Notre enquête sur les transferts (${n} réponses) – comment on envoie : ${list}.`,
    tipRemit: (c, p, fee) => `Envoyer de l’argent vers ce pays (${c}) coûte ${p} (environ ${fee} pour 200 €) : demandez à AfroKauf comment devenir agent d’une société de transfert agréée.`,
    netOk: (n, m, c) => `${n} boutiques partagent leurs chiffres. Marge médiane : ${m}. Plus grande catégorie : ${c}.`,
    netNo: (n, min) => `Les chiffres du réseau commencent à partir de ${min} boutiques qui partagent (aujourd’hui : ${n}). Demandez-nous comment partager avec le Shop Manager.`,
    tipFood: 'L’alimentation augmente plus vite que les autres prix : vérifiez vos prix en rayon ce mois-ci, pas une fois par an.',
    tipGroup: g => `Nettement plus cher qu’il y a un an : ${g}. Comparez deux grossistes avant de recommander.`,
    tipCheap: g => `Moins cher qu’il y a un an : ${g}. Demandez le prix plus bas à votre grossiste.`,
    tipElecUp: 'L’électricité est plus chère : vérifiez la température de vos congélateurs et comparez votre contrat.',
    tipElecDown: 'L’électricité est moins chère qu’il y a un an : demandez un meilleur tarif à votre fournisseur.',
    tipFx: c => `L’euro vaut beaucoup plus qu’il y a cinq ans (${c}) : demandez à AfroKauf comment acheter directement là-bas.`,
    tipCommunity: c => `Communauté en forte croissance (pays d’origine : ${c}) : ajoutez deux ou trois de ses produits préférés.`,
    tipShare: 'Partagez le résumé de votre Shop Manager avec AfroKauf : plus il y a de boutiques, plus vite viennent les chiffres du réseau.',
    tipStock: 'Vérifiez chaque semaine les produits proches de leur date limite et vendez-les d’abord, avec une petite remise.',
    ask: c => `Membres : une question par mois est incluse – prix, produits, stock, aménagement, publicité ou financement. ${c}. Pour les questions fiscales et juridiques, nous vous mettons en relation avec des conseillers fiscaux et des avocats agréés.`,
    src: 'Sources : Eurostat, Banque mondiale, FMI, AfroKauf Hub. Les chiffres officiels arrivent avec quelques semaines à un an de retard.',
    sample: 'DONNÉES D’EXEMPLE – ces chiffres sont inventés. N’envoyez pas ce rapport.',
  },
};
/** Pure: the report as [kind, text] lines. kind: title, sub, head, line, tip, warn, foot. */
function reportLines_(R, now) {
  const L = R.lang, T = REPORT_TEXT[L], c = R.comm, m = R.imp, f = R.food, h = R.home, n = R.net;
  const month = `${MONTHS[L][now.getMonth()]} ${now.getFullYear()}`, d = `${now.getDate()}.${now.getMonth() + 1}.${now.getFullYear()}`;
  const P = (v, s) => fmtP_(v, L, s), out = [];
  if (R.sample) out.push(['warn', T.sample]);
  out.push(['title', T.title(month)], ['sub', T.sub(d)]);
  out.push(['head', T.s1]);
  if (c.total) {
    out.push(['line', T.pop(fmtN_(c.total, L), c.total5 ? P(change_(c.total, c.total5), true) : '', c.Y)]);
    const M = R.market;
    const Hh = R.hair;
    if (M && M.ok && Hh && Hh.ok && Hh.world > 0) out.push(['line', T.hair(fmtE_(Hh.world, L), Hh.iy, fmtN_(Math.round(Hh.cn / Hh.world * 100), L) + (L === 'en' ? '%' : '\u00A0%'))]);
    if (M && M.ok) out.push(['line', T.market(fmtE_(M.total, L), (L === 'en' ? '€' : '') + fmtN_(Math.round(M.pp), L) + (L === 'en' ? '' : '\u00A0€'))]);
    out.push(['line', T.top(c.nat.filter(r => num_(r[2]) > 0).slice(0, 4).map(r => `${tr_(r[0], L)} (${fmtN_(r[2], L)})`).join(', '))]);
    if (c.grow[0]) out.push(['line', T.grow(tr_(c.grow[0][0], L), P(c.grow[0][4], true))]);
  }
  if (c.cities.length) out.push(['line', T.city(c.cities.slice(0, 3).map(r => `${r[0]} (${fmtN_(r[2], L)})`).join(', '))]);
  out.push(['head', T.s2]);
  const groups = f.rows.filter(r => ['TOTAL', 'CP011', 'CP0451'].indexOf(r[4]) < 0);
  if (f.M) {
    const mm = `${MONTHS[L][Number(f.M.slice(5, 7)) - 1]} ${f.M.slice(0, 4)}`;
    if (f.food !== '') out.push(['line', T.food(mm, P(f.food, true), P(f.all, true))]);
    const up = groups.filter(r => r[1] > 0).slice(0, 3), down = groups.filter(r => r[1] < 0).slice(-2).reverse();
    if (up.length) out.push(['line', T.risers(up.map(r => `${tr_(r[0], L)} ${P(r[1], true)}`).join(', '))]);
    if (down.length) out.push(['line', T.fallers(down.map(r => `${tr_(r[0], L)} ${P(r[1], true)}`).join(', '))]);
    if (f.elec !== '') out.push(['line', T.elec(P(f.elec, true))]);
  }
  out.push(['head', T.s3]);
  if (m.total) {
    out.push(['line', T.imp(R.P.length, fmtE_(m.total, L), m.total5 ? P(change_(m.total, m.total5), true) : '', m.Y)]);
    if (m.grow[0]) out.push(['line', T.impGrow(tr_(m.grow[0].name, L), P(m.grow[0].ch, true))]);
    if (m.rise[0] && m.rise[0].ch > 0) out.push(['line', T.rise(tr_(m.rise[0].name, L), P(m.rise[0].ch, true))]);
  }
  out.push(['head', T.s4]);
  const fx = h.rows.filter(r => num_(r[9]) >= 5000 && r[4] !== '' && r[4] > 0.2).sort((a, b) => b[4] - a[4]).slice(0, 3);
  if (fx.length) out.push(['line', T.fx(fx.map(r => `${tr_(r[0], L)} (${P(r[4], true)})`).join(', '))]);
  const eur = v => (L === 'en' ? '€' : '') + fmtN_(Math.round(v), L) + (L === 'en' ? '' : '\u00A0€');
  if (h.costDE !== '') out.push(['line', T.cost(P(h.costDE), eur(h.costDE * 200))]);
  const dear = (h.byCostBig || []).slice(0, 3);
  if (dear.length) out.push(['line', T.dear(dear.map(r => `${tr_(r[0], L)} ${P(r[4])}`).join(', '))]);
  const sv = R.survey, li = { en: 1, de: 2, fr: 3 }[L];
  if (sv && sv.ok && sv.ways[0]) out.push(['line', T.survey(sv.n, sv.ways.filter(w => w[1] > 0).slice(0, 3).map(w => `${SURVEY.how.filter(x => x[1] === w[0])[0][li].toLowerCase()} ${P(w[2])}`).join(', '))]);
  out.push(['head', T.s5]);
  out.push(['line', n.ok ? T.netOk(n.n, P(n.margin), n.bestCat || '–') : T.netNo(n.n, n.min)]);
  if (R.market && R.market.ok && R.market.netOk && R.market.share > 0) out.push(['line', T.share(fmtN_(R.market.share * 100, L, R.market.share < 0.01 ? 2 : 1) + (L === 'en' ? '%' : '\u00A0%'))]);
  // Three things to do: the strongest signals first, then steady advice.
  const tips = [];
  if (f.food !== '' && f.all !== '' && f.food > f.all + 0.005) tips.push(T.tipFood);
  const up = groups.filter(r => r[1] >= 0.05)[0];
  if (up) tips.push(T.tipGroup(tr_(up[0], L)));
  if (dear[0] && dear[0][4] >= 0.07) tips.push(T.tipRemit(tr_(dear[0][0], L), P(dear[0][4]), eur(dear[0][5])));
  const cheap = groups.filter(r => r[1] <= -0.05).slice(-1)[0];
  if (cheap && tips.length < 3) tips.push(T.tipCheap(tr_(cheap[0], L)));
  if (f.elec !== '' && f.elec >= 0.03) tips.push(T.tipElecUp); else if (f.elec !== '' && f.elec <= -0.03) tips.push(T.tipElecDown);
  if (fx[0] && fx[0][4] >= 0.5) tips.push(T.tipFx(tr_(fx[0][0], L)));
  if (c.grow[0]) tips.push(T.tipCommunity(tr_(c.grow[0][0], L)));
  if (!n.ok) tips.push(T.tipShare);
  tips.push(T.tipStock);
  out.push(['head', T.s6]);
  tips.slice(0, 3).forEach((t, i) => out.push(['tip', `${i + 1}. ${t}`]));
  out.push(['head', T.s7], ['line', T.ask(String(getParam_('P_CONTACT') || '').trim() || { en: 'WhatsApp or email AfroKauf', de: 'Schreiben Sie AfroKauf per WhatsApp oder E-Mail', fr: 'Écrivez à AfroKauf par WhatsApp ou e-mail' }[L])]);
  out.push(['foot', T.src]);
  return out;
}
function writeReport_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.report), T = top_('report'), lines = reportLines_(R, new Date());
  clearBelow_(sh, T, 2);
  sh.getRange(T, 1, lines.length, 1).setValues(lines.map(l => [l[0] === 'line' ? '•  ' + l[1] : l[1]])).setWrap(true).setVerticalAlignment('top');
  lines.forEach(([kind], i) => {
    const r = sh.getRange(T + i, 1);
    if (kind === 'title') r.setFontSize(18).setFontWeight('bold').setFontColor(APP.color.title);
    else if (kind === 'sub') r.setFontStyle('italic').setFontColor('#5f6b7a');
    else if (kind === 'head') r.setFontSize(12).setFontWeight('bold').setFontColor('#ffffff').setBackground(APP.color.title);
    else if (kind === 'tip') r.setFontWeight('bold').setBackground('#FFF1CC');
    else if (kind === 'warn') r.setFontWeight('bold').setFontColor('#a50e0e').setBackground(APP.color.warn);
    else if (kind === 'foot') r.setFontSize(8).setFontColor('#5f6b7a');
  });
}

// ------------------------------------------------------------------ the money survey (Google Form, QR poster, results)
// Four questions, no name, no email, no phone number. Results show only from SURVEY.min answers, a country only from SURVEY.minGroup.
const SURVEY = {
  min: 30, minGroup: 5,
  title: 'AfroKauf – sending money home (1 minute)',
  intro: '4 short questions. No name, no email, no phone number. Results are shown only as totals.\n' +
    '4 kurze Fragen. Ohne Namen, ohne E-Mail, ohne Telefonnummer. Ergebnisse nur als Summen.\n' +
    '4 questions courtes. Sans nom, sans e-mail, sans numéro de téléphone. Résultats seulement en totaux.',
  thanks: 'Thank you! · Danke! · Merci !',
  q: {
    country: ['Where do you send money to?', 'Wohin schicken Sie Geld?', 'Où envoyez-vous de l’argent ?'],
    often: ['How often?', 'Wie oft?', 'À quelle fréquence ?'],
    amount: ['How much each time, in euros?', 'Wie viel jedes Mal, in Euro?', 'Combien à chaque fois, en euros ?'],
    how: ['How do you send it? (tick all you use)', 'Wie schicken Sie es? (alles ankreuzen, was Sie nutzen)', 'Comment l’envoyez-vous ? (cochez tout ce que vous utilisez)'],
  },
  none: ['I do not send money home', 'Ich schicke kein Geld nach Hause', 'Je n’envoie pas d’argent au pays'],
  // [key, times a year, en, de, fr]
  often: [['month', 12, 'Every month', 'Jeden Monat', 'Chaque mois'], ['quarter', 5, 'Every 2–3 months', 'Alle 2–3 Monate', 'Tous les 2–3 mois'],
    ['few', 3, 'A few times a year', 'Ein paar Mal im Jahr', 'Quelques fois par an'], ['year', 1, 'Once a year or less', 'Einmal im Jahr oder seltener', 'Une fois par an ou moins']],
  // [key, euros (middle of the range), en, de, fr]
  amount: [['a', 60, 'Under 100 €', 'Unter 100 €', 'Moins de 100 €'], ['b', 150, '100–199 €', '100–199 €', '100–199 €'],
    ['c', 330, '200–499 €', '200–499 €', '200–499 €'], ['d', 700, '500–999 €', '500–999 €', '500–999 €'], ['e', 1200, '1000 € or more', '1000 € oder mehr', '1000 € ou plus']],
  // [key, en, de, fr] – no commas: Google joins ticked boxes with ", "
  how: [['app', 'Phone app or website', 'Handy-App oder Website', 'Application ou site web'],
    ['agent', 'Money-transfer agent (cash)', 'Geldtransfer-Agentur (bar)', 'Agence de transfert (espèces)'],
    ['bank', 'Bank transfer', 'Banküberweisung', 'Virement bancaire'],
    ['mobile', 'To a mobile money account (for example M-Pesa)', 'Auf ein Mobile-Money-Konto (zum Beispiel M-Pesa)', 'Vers un compte mobile money (par exemple M-Pesa)'],
    ['hand', 'Someone travelling takes it', 'Jemand nimmt es auf einer Reise mit', 'Quelqu’un qui voyage l’emporte'],
    ['other', 'Another way', 'Anders', 'Autre moyen']],
  qr: 'https://quickchart.io/qr?size=600&margin=2&text=',
};
/** "English · Deutsch · Français", without repeating a word that is the same. */
function label3_(a) { return a.filter((x, i) => a.indexOf(x) === i).join(' · '); }
function countryLabel_(name) { return label3_([name, COUNTRY_DE[name] || name, COUNTRY_FR[name] || name]); }
function first_(s) { return String(s).split(' · ')[0].trim(); }

function makeSurvey() {
  requireBuilt_();
  if (/^http/.test(String(getParam_('P_SURVEY_LINK'))) && !confirm_('A money survey already exists (link on Settings). Make a new, empty one? The old answers stay in their own tab.')) return;
  notify_(makeSurvey_(), true);
}
function makeSurvey_() {
  const ss = SpreadsheetApp.getActive(), C = readCountries_();
  const form = FormApp.create(SURVEY.title);
  form.setDescription(SURVEY.intro).setConfirmationMessage(SURVEY.thanks).setCollectEmail(false).setAllowResponseEdits(false)
    .setShowLinkToRespondAgain(true).setProgressBar(false);
  try { form.setRequireLogin(false); } catch (e) { /* only Google Workspace accounts have this setting */ }
  form.addListItem().setTitle(label3_(SURVEY.q.country)).setRequired(true)
    .setChoiceValues(C.map(c => countryLabel_(c.name)).concat([label3_(SURVEY.none)]));
  form.addMultipleChoiceItem().setTitle(label3_(SURVEY.q.often)).setChoiceValues(SURVEY.often.map(o => label3_(o.slice(2))));
  form.addMultipleChoiceItem().setTitle(label3_(SURVEY.q.amount)).setChoiceValues(SURVEY.amount.map(o => label3_(o.slice(2))));
  form.addCheckboxItem().setTitle(label3_(SURVEY.q.how)).setChoiceValues(SURVEY.how.map(o => label3_(o.slice(1))));
  const before = ss.getSheets().map(x => x.getSheetId());
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  SpreadsheetApp.flush();
  const answers = ss.getSheets().filter(x => before.indexOf(x.getSheetId()) < 0)[0], old = ss.getSheetByName(APP.sheets.rawSurvey);
  if (answers) {
    if (old) old.setName(`${APP.sheets.rawSurvey} (old ${stamp_().replace(/[: ]/g, '-')})`);
    answers.setName(APP.sheets.rawSurvey).setTabColor(APP.color.grey);
    ss.setActiveSheet(answers); ss.moveActiveSheet(ss.getSheets().length);
  }
  try { DriveApp.getFileById(form.getId()).moveTo(reportFolder_()); } catch (e) { /* the form stays in My Drive */ }
  let link = form.getPublishedUrl();
  try { link = form.shortenFormUrl(link); } catch (e) { /* the long link works too */ }
  setParam_('P_SURVEY_LINK', link);
  setParam_('P_SURVEY_EDIT', form.getEditUrl());
  writeSurvey_(ss, runResults_(true)); writePoster_(ss); // the rest updates at the next Compute
  const pdf = makeSurveyPosterPdf_();
  ss.setActiveSheet(ss.getSheetByName(APP.sheets.poster));
  return `The survey is ready: ${link}\n\n${pdf}\n\nTest the QR code with your phone, then print the poster for each member shop. Answers arrive in the tab ${APP.sheets.rawSurvey}; results show on ${APP.sheets.survey} from ${SURVEY.min} answers.`;
}
function makeSurveyPosterPdf() { requireBuilt_(); notify_(makeSurveyPosterPdf_(), true); }
function makeSurveyPosterPdf_() {
  if (!/^http/.test(String(getParam_('P_SURVEY_LINK')))) return `There is no survey yet. Use the menu: Money survey: make the form and QR poster.`;
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.poster), T = top_('poster');
  SpreadsheetApp.flush();
  const res = exportPdf_(sh, T - 1, T + POSTER_ROWS.length, 2);
  if (res.getResponseCode() !== 200) return `Google did not make the poster PDF (answer ${res.getResponseCode()}). Try again in a minute.`;
  const name = 'AfroKauf money survey – QR poster.pdf';
  reportFolder_().createFile(res.getBlob().setName(name));
  return `Poster PDF saved in Google Drive › AfroKauf Market Reports: ${name}`;
}

/** The answers, one object per person. Columns are found by the English start of each question. */
function readSurvey_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.rawSurvey);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), head = v[0].map(String);
  const col = k => head.findIndex(h => h.indexOf(SURVEY.q[k][0]) === 0), ix = {};
  Object.keys(SURVEY.q).forEach(k => { ix[k] = col(k); });
  if (ix.country < 0) return [];
  return v.slice(1).filter(r => String(r[ix.country]).trim() !== '').map(r => {
    const o = {}; Object.keys(ix).forEach(k => { o[k] = ix[k] < 0 ? '' : String(r[ix[k]]); }); return o;
  });
}
/** Pure: shares among the people who send money; nothing is shown below SURVEY.min answers. */
function surveyResults_(rows, costDE) {
  const n = rows.length, senders = rows.filter(r => first_(r.country) !== SURVEY.none[0]), k = senders.length, sh = c => (k ? c / k : '');
  const ways = SURVEY.how.map(h => {
    const c = senders.filter(r => String(r.how).split(', ').map(first_).indexOf(h[1]) >= 0).length;
    return [h[1], c, sh(c)];
  }).sort((a, b) => b[1] - a[1]);
  const cnt = {}; senders.forEach(r => { const c = first_(r.country); cnt[c] = (cnt[c] || 0) + 1; });
  const countries = []; let other = 0;
  Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b)).forEach(c => {
    if (cnt[c] >= SURVEY.minGroup) countries.push([c, cnt[c], sh(cnt[c])]); else other += cnt[c];
  });
  if (other) countries.push([`Other countries (fewer than ${SURVEY.minGroup} answers each)`, other, sh(other)]);
  const dist = (key, list) => list.map(o => { const c = senders.filter(r => first_(r[key]) === o[2]).length; return [o[2], c, sh(c)]; });
  const year = senders.map(r => {
    const o = SURVEY.often.filter(x => x[2] === first_(r.often))[0], a = SURVEY.amount.filter(x => x[2] === first_(r.amount))[0];
    return o && a ? o[1] * a[1] : null;
  }).filter(x => x !== null);
  const typical = year.length ? quantile_(year, 0.5) : '';
  return { n, senders: k, ok: n >= SURVEY.min, ways, countries, often: dist('often', SURVEY.often), amount: dist('amount', SURVEY.amount),
    typical, typicalN: year.length, fees: typical !== '' && costDE !== '' ? typical * costDE : '', costDE };
}
function surveyLayout_() { const T = top_('survey'); return { T, link: T + 1, status: T + 2, first: T + 4 }; }
function buildSurvey_(ss) {
  const sh = resetSheet_(ss, APP.sheets.survey);
  writeBanner_(sh, 'survey');
  ensureRows_(sh, surveyLayout_().first + 120);
  [360, 110, 110, 40].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
function writeSurvey_(ss, R) {
  const sh = ss.getSheetByName(APP.sheets.survey), L = surveyLayout_(), sv = R.survey, link = String(getParam_('P_SURVEY_LINK'));
  sh.getCharts().forEach(x => sh.removeChart(x));
  clearBelow_(sh, L.T, 4);
  heading_(sh, L.T, '1. The survey');
  note_(sh, L.link, 1, /^http/.test(link) ? `Survey link: ${link}  ·  the QR poster is on ${APP.sheets.poster}` :
    `No survey yet. Menu ${APP.menu} › Money survey: make the form and QR poster.`);
  const status = sv.ok ? `${sv.n} answers, ${sv.senders} of them send money home.` :
    `${sv.n} answer${sv.n === 1 ? '' : 's'} so far. Results show from ${SURVEY.min} answers, so no one can be recognised.`;
  setParam_('P_SURVEY_STATUS', status);
  sh.getRange(L.status, 1).setValue(status).setFontWeight('bold').setFontColor(sv.ok ? '#0d652d' : APP.color.title)
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.OVERFLOW);
  if (!sv.ok || !sv.senders) return;
  let r = L.first;
  const block = (title, head, rows) => {
    heading_(sh, r, title);
    table_(sh, r + 1, 1, head, rows, [null, FMT.count, FMT.pct0]);
    const at = r + 1; r += rows.length + 3; return at;
  };
  const w = block('2. How they send money', ['Way (more than one answer possible)', 'People', 'Share of senders'], sv.ways);
  const c = block('3. Where they send it', ['Country', 'People', 'Share of senders'], sv.countries);
  block('4. How often', ['How often', 'People', 'Share of senders'], sv.often);
  block('5. How much each time', ['Amount', 'People', 'Share of senders'], sv.amount);
  heading_(sh, r, '6. What this means');
  sh.getRange(r + 1, 1, 2, 2).setValues([
    [`Typical amount sent in a year (median of ${sv.typicalN} people, from the middle of each range)`, sv.typical],
    ['Fees on that at the Germany average cost', sv.fees]]).setWrap(true);
  sh.getRange(r + 1, 2, 2, 1).setNumberFormat('€#,##0').setFontWeight('bold');
  const S = `AfroKauf money survey, ${sv.n} answers`;
  chart_(sh, { kind: 'bar', ranges: [sh.getRange(w, 1, sv.ways.length + 1, 1), sh.getRange(w, 3, sv.ways.length + 1, 1)], max: maxOf_(sv.ways.map(x => [x[2]])),
    format: 'percent', colors: [PALETTE.main], title: 'How people send money home, % of those who send', src: S, row: L.first, col: 5, height: 380, width: 600 });
  chart_(sh, { kind: 'bar', ranges: [sh.getRange(c, 1, sv.countries.length + 1, 1), sh.getRange(c, 3, sv.countries.length + 1, 1)], max: maxOf_(sv.countries.map(x => [x[2]])),
    format: 'percent', colors: [PALETTE.accent], title: 'Where they send money, % of those who send', src: S, row: L.first + CHART_ROWS, col: 5, height: 380, width: 600 });
}

// The poster: [text, size, bold, colour]; the QR picture sits in the row marked 'QR'.
const POSTER_ROWS = [
  ['Sending money home?', 30, true, '#0E4D3A'],
  ['Geld nach Hause schicken?  ·  Envoyer de l’argent au pays ?', 18, true, '#0E4D3A'],
  ['Tell us in one minute – help us find cheaper and safer ways.', 13, false, '#202124'],
  ['Sagen Sie es uns in einer Minute – für günstigere und sichere Wege.', 13, false, '#202124'],
  ['Dites-le-nous en une minute – pour des moyens moins chers et plus sûrs.', 13, false, '#202124'],
  ['QR', 0, false, ''],
  ['LINK', 11, false, '#5f6b7a'],
  ['4 questions · no name · no phone number', 13, true, '#C4552D'],
  ['4 Fragen · ohne Namen · ohne Telefonnummer  ·  4 questions · sans nom · sans téléphone', 11, false, '#C4552D'],
  ['Results are shown only as totals. · Ergebnisse nur als Summen. · Résultats seulement en totaux.', 10, false, '#5f6b7a'],
  ['AfroKauf Verbund – the network of African shops in Germany', 11, true, '#0E4D3A'],
];
function buildPoster_(ss) {
  const sh = resetSheet_(ss, APP.sheets.poster);
  writeBanner_(sh, 'poster');
  [240, 300, 240].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
function writePoster_(ss) {
  const sh = ss.getSheetByName(APP.sheets.poster), T = top_('poster'), link = String(getParam_('P_SURVEY_LINK')), has = /^http/.test(link);
  clearBelow_(sh, T, 3);
  POSTER_ROWS.forEach(([text, size, bold, colour], i) => {
    const r = T + i, cell = sh.getRange(r, 1, 1, 3);
    cell.breakApart(); cell.merge();
    const a = sh.getRange(r, 1).setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
    if (text === 'QR') {
      sh.setRowHeight(r, 330);
      if (has) a.setFormula(`=IMAGE("${SURVEY.qr}${encodeURIComponent(link)}")`);
      else a.setValue(`No survey yet: menu ${APP.menu} › Money survey: make the form and QR poster.`).setFontColor(APP.color.title);
      return;
    }
    a.setValue(text === 'LINK' ? (has ? link : '') : text).setFontSize(size).setFontWeight(bold ? 'bold' : 'normal').setFontColor(colour);
    sh.setRowHeight(r, Math.max(24, Math.round(size * 1.9)));
  });
}

// ------------------------------------------------------------------ PDF and monthly auto-refresh
function makeReportPdf() { requireBuilt_(); const r = makeReportPdf_(); notify_(r, true); }
function makeReportPdf_() {
  const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(APP.sheets.report), T = top_('report'), last = sh.getLastRow();
  if (last < T) return 'The report is empty. Run Compute first.';
  const sample = /SAMPLE|BEISPIEL|EXEMPLE/.test(String(sh.getRange(T, 1).getValue()));
  const res = exportPdf_(sh, T - 1, last, 1);
  if (res.getResponseCode() !== 200) return `Google did not make the PDF (answer ${res.getResponseCode()}). Try again in a minute.`;
  const now = new Date(), month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const name = `AfroKauf Market Report ${month} (${{ en: 'English', de: 'Deutsch', fr: 'Français' }[lang_()]})${sample ? ' – SAMPLE' : ''}.pdf`;
  const file = reportFolder_().createFile(res.getBlob().setName(name));
  setParam_('P_REPORT_LINK', file.getUrl());
  return `PDF saved in Google Drive › AfroKauf Market Reports: ${name}` + (sample ? '\n\nIt says SAMPLE: do not send it. Get the real data first.' : '');
}
/** One sheet area as an A4 PDF (rows r1+1 … r2, columns 1 … c2+1, zero-based start as the export link wants it). */
function exportPdf_(sh, r1, r2, c2) {
  const url = `https://docs.google.com/spreadsheets/d/${SpreadsheetApp.getActive().getId()}/export?format=pdf&gid=${sh.getSheetId()}&size=A4&portrait=true&fitw=true` +
    `&gridlines=false&printtitle=false&sheetnames=false&pagenum=UNDEFINED&top_margin=0.6&bottom_margin=0.6&left_margin=0.7&right_margin=0.7` +
    `&r1=${r1}&c1=0&r2=${r2}&c2=${c2}`;
  return UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
}
function reportFolder_() {
  const it = DriveApp.getFoldersByName('AfroKauf Market Reports');
  return it.hasNext() ? it.next() : DriveApp.createFolder('AfroKauf Market Reports');
}
function toggleAutoRefresh() {
  requireBuilt_();
  const on = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === APP.autoHandler);
  deleteTriggers_(APP.autoHandler);
  if (on) { setParam_('P_AUTO', 'OFF'); notify_('Monthly auto-refresh is OFF.'); return; }
  ScriptApp.newTrigger(APP.autoHandler).timeBased().onMonthDay(5).atHour(6).create();
  setParam_('P_AUTO', 'ON – the 5th of each month at about 6:00: real data, network, report PDF');
  notify_('Monthly auto-refresh is ON: on the 5th of each month it gets the real data, the network figures, and makes the report PDF.');
}
/** Trigger handler (keep the name): runs without a screen, so it writes its result on Settings. */
function autoRefresh() {
  try { startBuild_('auto'); } catch (e) { setParam_('P_LAST', `Auto-refresh stopped: ${e.message} (${stamp_()})`); }
}

// ------------------------------------------------------------------ Health_Check and the full audit
function healthChecks_() {
  const min = 'MAX(5,P_MIN_SHOPS)';
  return [
    ['Data source', '=P_SOURCE', '=IF(LEFT({B},4)="REAL",IF(ISNUMBER(SEARCH("failed",{B})),"CHECK","OK"),"CHECK")', 'SAMPLE or MIXED = some numbers are made up. Run Get the real data (free).'],
    ['Communities rows', `=COUNTA(${rr_('rawPop', 'A')})`, '=IF({B}>0,"OK","CHECK")', 'Run Get the real data. If it fails, Settings shows why.'],
    ['Newest population year', `=IF(COUNT(${rr_('rawPop', 'A')})=0,"–",MAX(${rr_('rawPop', 'A')}))`, '="INFO"', 'Eurostat publishes the 1 January count once a year.'],
    ['Census districts and cities', `=COUNTA(${rr_('rawCensus', 'A')})`, '=IF({B}>0,"OK","CHECK")', 'Run Get the real data. About 400 districts is normal.'],
    ['Import rows for the analysis year', `=COUNTIF(${rr_('rawImports', 'A')},P_YEAR)`, '=IF({B}>0,"OK","CHECK")', 'Set Settings › Analysis year to the last full year, then run Get the real data.'],
    ['Products included', `=COUNTIF(Products!$E$${top_('products') + 1}:$E,TRUE)`, '=IF({B}>0,"OK","CHECK")', 'Tick at least one product on the Products tab.'],
    ['Consumer price rows', `=COUNTA(${rr_('rawFood', 'A')})`, '=IF({B}>0,"OK","CHECK")', 'Run Get the real data.'],
    ['Newest consumer price month', `=IF(COUNTA(${rr_('rawFood', 'A')})=0,"–",IFERROR(INDEX(${rr_('rawFood', 'A')},COUNTA(${rr_('rawFood', 'A')})),"–"))`, '="INFO"', 'Eurostat publishes about two weeks after the month ends.'],
    ['Economy and business rows', `=COUNTA(${rr_('rawEcon', 'A')})`, '=IF({B}>0,"OK","CHECK")', 'Run Get the real data. Market_Size, Household_Reach and Business_Costs need it.'],
    ['Countries with a currency figure for the analysis year', `=COUNTIFS(${rr_('rawHome', 'C')},"FX_EUR",${rr_('rawHome', 'D')},P_YEAR)`, '=IF({B}>=30,"OK","CHECK")', 'The World Bank adds a year in spring. If few countries have one, set an earlier Analysis year.'],
    ['Trends and world food prices', '=IFERROR(P_TREND_STATUS,"—")', '=IF(OR({B}="—",ISNUMBER(SEARCH("Failed",{B})),ISNUMBER(SEARCH("missing",{B}))),"CHECK","OK")', 'Run Get the real data. "missing: tFAO" = the FAO world prices did not load (try again later); the other tabs still work.'],
    ['Shops sharing network data', `=COUNTA(${rr_('netShops', 'A')})`, `=IF({B}>=${min},"OK","INFO")`, 'Network figures show from 5 shops. Paste the Hub link on Settings and run Load network figures.'],
    ['Network data source', '=P_NET_STATUS', '=IF(ISNUMBER(SEARCH("SAMPLE",{B})),"CHECK",IF(ISNUMBER(SEARCH("Failed",{B})),"CHECK","OK"))', 'SAMPLE = made-up shops. Run Load network figures from the Hub (or leave it if you have no Hub yet).'],
    ['Minimum shops for network figures', `=${min}`, '=IF({B}>=5,"OK","CHECK")', 'Never below 5, so no single shop can be recognised.'],
    ['Report language', '=P_LANG', '=IF(OR({B}="English",{B}="Deutsch",{B}="Français"),"OK","CHECK")', 'Pick English, Deutsch or Français on Settings.'],
    ['Workbook update status', '=P_BUILD', '=IF(LEFT({B},4)="Done","OK","CHECK")', '"In progress" = wait a few minutes. "Stopped" = run the menu item again.'],
    ['Last computed', '=P_LAST', '=IF(OR({B}="",{B}="—",ISNUMBER(SEARCH("stopped",{B}))),"CHECK","OK")', 'Run Compute tables, charts and the report.'],
    ['Monthly auto-refresh', '=P_AUTO', '="INFO"', 'Switch with the menu: Monthly auto-refresh ON / OFF.'],
    ['Money survey answers', '=P_SURVEY_STATUS', '="INFO"', 'Make the survey with the menu and put the QR poster up in member shops. Results show from 30 answers.'],
  ];
}
function buildHealth_(ss) {
  const sh = resetSheet_(ss, APP.sheets.health), T = top_('health'), checks = healthChecks_();
  writeBanner_(sh, 'health');
  heading_(sh, T, '1. Live checks (they update by themselves)');
  header_(sh.getRange(T + 1, 1, 1, 4), ['Check', 'Result', 'Status', 'What to do if it says CHECK']);
  checks.forEach(([label, result, status, fix], i) => {
    const r = T + 2 + i;
    sh.getRange(r, 1).setValue(label); sh.getRange(r, 2).setFormula(result);
    sh.getRange(r, 3).setFormula(status.split('{B}').join(`B${r}`)); sh.getRange(r, 4).setValue(fix);
  });
  const st = sh.getRange(T + 2, 3, checks.length, 1), sum = T + 2 + checks.length;
  st.setFontWeight('bold').setHorizontalAlignment('center');
  nowShowing_(sh.getRange(sum, 1), `=IF(COUNTIF(C${T + 2}:C${sum - 1},"CHECK")=0,"ALL CHECKS OK – the sheet is ready.",COUNTIF(C${T + 2}:C${sum - 1},"CHECK")&" check(s) need attention: see the What to do column.")`);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('OK').setBackground('#e6f4ea').setFontColor('#0d652d').setRanges([st]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('CHECK').setBackground(APP.color.warn).setFontColor('#a50e0e').setRanges([st]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('INFO').setBackground('#f1f3f4').setFontColor('#555555').setRanges([st]).build(),
  ]);
  heading_(sh, auditRow_() - 1, `2. Full audit (menu: ${APP.menu} › Run full audit)`);
  sh.getRange(auditRow_(), 1).setValue('Not run yet.').setFontStyle('italic');
  [330, 330, 90, 600].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}
function auditRow_() { return top_('health') + 2 + healthChecks_().length + 3; }
/** Pure-ish: lists every problem found as [tab, cell, problem, what to do]. */
function auditProblems_() {
  const ss = SpreadsheetApp.getActive(), out = [];
  Object.keys(APP.sheets).filter(k => k !== 'rawSurvey').forEach(k => { if (!ss.getSheetByName(APP.sheets[k])) out.push([APP.sheets[k], '–', 'Tab is missing', 'Run Update workbook.']); });
  PARAMS.map(p => p[0]).concat(['PICK_NAT', 'PICK_PRODUCT', 'PICK_HOME', 'PICK_SHOP', 'REACH_INPUTS', 'CITY_INPUTS', 'HAIR_INPUTS', 'GERMANY_INPUTS', 'GERMANY_FIGURES', 'P_TREND_STATUS']).forEach(n => {
    if (!ss.getRangeByName(n)) out.push(['Settings', n, 'Named range is missing', 'Run Update workbook.']);
  });
  ['dashboard', 'report', 'market', 'reach', 'city', 'germany', 'sales', 'openings', 'world', 'calendar', 'communities', 'imports', 'prices', 'food', 'costs', 'home', 'survey', 'poster', 'network', 'health'].forEach(k => {
    const sh = ss.getSheetByName(APP.sheets[k]);
    if (!sh || sh.getLastRow() === 0) return;
    const v = sh.getRange(1, 1, sh.getLastRow(), Math.min(sh.getMaxColumns(), 20)).getDisplayValues();
    v.forEach((row, i) => row.forEach((x, j) => {
      if (/^#(N\/A|REF!|VALUE!|DIV\/0!|ERROR!|NAME\?|NUM!)/.test(x)) out.push([sh.getName(), colLetter_(j + 1) + (i + 1), `Error value ${x}`, 'Run Compute. If it stays, run Update workbook.']);
    }));
  });
  [['communities', 'rawPop'], ['imports', 'rawImports'], ['prices', 'rawImports'], ['food', 'rawFood'], ['home', 'rawHome'], ['dashboard', 'rawPop'],
    ['market', 'rawEcon'], ['reach', 'rawEcon'], ['city', 'rawEcon'], ['costs', 'rawEcon'], ['sales', 'rawTrend'], ['openings', 'rawTrend']].forEach(([k, raw]) => {
    const sh = ss.getSheetByName(APP.sheets[k]);
    if (sh && readRaw_(raw).length && sh.getCharts().length === 0) out.push([APP.sheets[k], '–', 'No charts although there is data', 'Menu: Charts: redraw charts.']);
  });
  return out;
}
function runFullAudit() {
  requireBuilt_();
  const sh = SpreadsheetApp.getActive().getSheetByName(APP.sheets.health), A = auditRow_(), p = auditProblems_();
  clearBelow_(sh, A, 4);
  sh.getRange(A, 1).setValue(p.length ? `${p.length} problem(s) found on ${stamp_()}:` : `No problems found on ${stamp_()}.`).setFontWeight('bold');
  if (p.length) table_(sh, A + 1, 1, ['Tab', 'Cell', 'Problem', 'What to do'], p);
  notify_(p.length ? `${p.length} problem(s): see Health_Check.` : 'Full audit: no problems found.');
}
