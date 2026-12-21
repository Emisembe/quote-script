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
  b[T.GROWTH] = { title: 'Growth ranking - the fastest-growing economies in the world, and why',
    what: 'Every country in the world ranked by how fast its economy grows: last year, this year and next year (IMF estimate and forecast), the average of the last and the next 5 years, and the World Bank\'s newest figure. Then all 54 African countries with their world rank, the median of each region, the slowest economies, and a reason for each country taken from the data.',
    how: 'Choose what to rank by in B8 and a country to highlight in F8. African countries are green, the chosen country amber. "Why" comes from World Bank figures (oil and metal exports, population, investment, a fall in the years before) - not from news.',
    say: '"Several of the 20 fastest-growing economies in the world are African. But look at why: some grow on oil or a new mine, some are bouncing back after a war, and some grow fast but the population grows almost as fast."',
    watch: 'Fast growth from oil, mines or a bounce back can stop quickly. Growth per person is closer to what families feel. IMF forecasts change every April and October. Growth does not change any score.' };
  b[T.LADDER] = { title: 'Value ladder - what Africa earns selling raw materials, and what the same goods are worth processed',
    what: LADDERS.length + ' products as ladders from raw to finished (cocoa beans to chocolate, logs to furniture, natural rubber to tyres, coffee, tea, cashew, cotton, sesame, leather, crude oil, bauxite, copper, cobalt, iron ore, manganese): the price per kg at each step, the share of the world market a country and Africa hold at each step, the value lost by selling raw, and the business at each step.',
    how: 'Choose a country in B8 and a product in F8. A = the country\'s raw exports and what they would earn one step up. B = the chosen ladder step by step. C = Africa, all products. D = which African countries sell the raw product and how much they process. The chart to the right shows the price per kg at each step.',
    say: '"Ghana gets about $4 a kilo for cocoa beans. Germany grows no cocoa, but sells chocolate at about $7 a kilo and earns several times more from chocolate than Ghana earns from all its beans. Grinding the beans at home is the first step up."',
    watch: '"Value lost" is a ceiling, not a profit: processing needs power, machines, skills and buyers. Chocolate, tyres and T-shirts contain other materials too, so compare one step at a time. African countries that do not report get the figures their buyers reported (marked *).' };
  b[T.CARS] = { title: 'Car imports - how many cars Africa buys from abroad, from whom, new or used, and what old cars are worth recycled',
    what: 'Cars (HS 8703) bought by each African country from each selling country: value, number of cars, price per car, likely new or used, and the brands made or sold in the seller country. Then the kind of cars (petrol, diesel, hybrid, electric), tyres and batteries, all 54 countries, who earns from Africa\'s cars, the raw materials the country sells that go into cars, and what old cars, tyres and batteries are worth recycled.',
    how: 'Choose a country in B8. A car costing less than half of what its seller usually gets per car is taken as used (Japan sells new cars for about $20,000-30,000; a Japanese car at $5,000 is almost surely used). Section F values the steel, aluminium, copper, lead, catalyst metals and rubber at world scrap prices.',
    say: '"Kenya buys about 70,000 cars a year, almost all used and most from Japan, at about $6,000 each. When those cars are scrapped, their metal is worth tens of millions of dollars a year: that is a recycling business."',
    watch: 'Trade figures name the selling country, not the brand: brands are a hint. Values are declared at the border, and used cars are often declared low. Pick-ups, lorries and motorbikes are not included. Nothing here changes a score.' };
  b[T.SKILLS] = { title: 'Skills and industry - what a country makes, and the skills that stay in it',
    what: 'For each African country: manufacturing as a share of the economy, the share of medium and high-tech industry, factory goods and high-tech goods in exports, jobs in industry, students in universities, colleges and vocational schools, and researchers - next to the middle African country and another region. Then who makes cars and car parts in Africa.',
    how: 'Choose a country in B8 and a region to compare with in F8. Green = at or above the region, amber = at or above the middle African country, red = below. Section D lists the steps that keep skills in a country.',
    say: '"Buying a car keeps no skills in Kenya. Morocco started with wiring sets for European cars and now builds more cars than it buys: the skills stayed."',
    watch: 'Each figure is a country\'s newest; research figures are often 5-10 years old. A median is the middle country. Nothing here changes a score.' };
  b[T.ECON] = { title: 'Economy - 12 economic figures, compared with Africa, the continents and the rich countries, and what they mean for business',
    what: 'For each African country: growth, GDP per person, inflation, unemployment and vulnerable work, the bank lending rate, government debt, the trade balance and current account, the currency\'s loss against the US$, output per worker and foreign currency reserves. Each next to the median of Africa, the country\'s African region, the other continents, the high-income countries and the G7, with IMF forecasts.',
    how: 'Choose a country in B8 and a figure in F8 (for the charts and the list of all African countries). Section C reads the figures together in plain words; section D lists the businesses they point to and the assumption behind each. Green = better than the African and the rich-country median, amber = better than one, red = worse than both.',
    say: '"Kenya grows about 5% a year, faster than rich countries, but most people work for themselves and loans cost about 15%: equipment hire and services for small traders fit that economy."',
    watch: 'A median is the middle country of a group. Most figures are one or two years old and IMF forecasts change. Low unemployment in Africa often means informal work, not good jobs. Nothing here changes a score.' };
  b[T.IDEAS] = { title: 'Business ideas - what the data suggests, the assumption behind each idea, and what to check first',
    what: 'Ideas read from all the other pages for one country: the best-scoring businesses, food bought abroad that could be made at home, gaps to the target region, raw exports that could be processed, car parts and services, recycling, growth and population, skills and assembly, and the risks to price in. Then the biggest ideas in all of Africa, and how many countries each idea fits.',
    how: 'Choose a country in B8 and a theme in F8 ("All themes" shows every idea). Each row: the numbers behind the idea, the size a year in US$, the ASSUMPTION it rests on, what to check before investing, and the page with the detail.',
    say: '"Kenya buys about 70,000 cars a year, 9 in 10 of them used. If each needs $300 of parts and repair a year, the cars of one year alone are a $20 million market for garages and parts traders: that is the assumption to test."',
    watch: 'These are hypotheses, not advice: if the assumption is wrong, the idea is wrong. Sizes are markets or values at stake, not profits. Talk to customers and suppliers before investing. Nothing here changes a score.' };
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
  b[T.GROWDATA] = { title: 'Growth data - IMF and World Bank growth figures for every country (do not edit)',
    what: 'One row per country in the world: IMF real GDP growth for ' + GROWTH_BACK + ' past years, this year and ' + GROWTH_AHEAD + ' years ahead (World Economic Outlook), and the World Bank\'s newest growth, growth per person, population, oil and metal exports and investment.',
    how: 'The Growth_Ranking page and the Country_Profile read this tab. The IMF figures for this year and later are estimates and forecasts.',
    say: '"These are the IMF\'s own figures, the same ones newspapers use for rankings of the fastest-growing economies."',
    watch: 'Filled by menu > 2. Download real data (or > Download growth, ladder, car, skills and economy data only). SAMPLE = invented practice numbers.' };
  b[T.LADDATA] = { title: 'Ladder data - exports of every country for each step of the value ladders (do not edit)',
    what: 'UN Comtrade exports for ' + ladderCodes_().length + ' product codes and the years ' + ladderYears_().join(' and ') + ': per code and year the world total (WORLD), the top ' + LADDER_TOP + ' exporters in the world (TOP) and every African exporter (its ISO3 code).',
    how: 'Filter on "Ladder ID" or "Who". Value_Ladder and the Country_Profile read this tab.',
    say: '"These are the export figures each country reported to the United Nations."',
    watch: 'Filled by menu > 2. Download real data. Countries that report late or not at all have no rows. Values include re-exports.' };
  b[T.CARDATA] = { title: 'Car data - cars, tyres, batteries, car exports and scrap prices from UN Comtrade (do not edit)',
    what: 'Kind IMPORT = an African country\'s car imports from each seller (WLD = from everyone); TYPE = imports by kind of car, tyres and batteries; EXPORT = African exports of cars, parts, wiring sets and tyres; SELLER = every country\'s car exports (its usual price per car); WORLDX = scrap and metal exports (WORLD = all countries, for the world price per kg).',
    how: 'Car_Imports, Skills_Industry and the Country_Profile read this tab. Source "sellers" = the country did not report, so its sellers\' figures are used.',
    say: '"These are the figures each country reported to the United Nations."',
    watch: 'Filled by menu > 2. Download real data (or > Download growth, ladder, car, skills and economy data only). SAMPLE = invented practice numbers.' };
  b[T.SKILLDATA] = { title: 'Skills data - World Bank manufacturing, export and education figures for every country (do not edit)',
    what: 'One row per country in the world: the newest value (and its year) of ' + SKILLS_WB.length + ' World Bank figures on industry, factory exports, jobs, education and research.',
    how: 'The Skills_Industry page and the Country_Profile read this tab.',
    say: '"These are World Bank figures from UNIDO, UNESCO and the ILO."',
    watch: 'Filled by menu > 2. Download real data (or > Download growth, ladder, car, skills and economy data only). SAMPLE = invented practice numbers.' };
  b[T.ECONDATA] = { title: 'Economy data - IMF and World Bank economic figures since ' + ECON_FROM + ', with the medians of each region (do not edit)',
    what: 'One row per African country and per group (Africa, its five regions, the continents, high-income countries, G7, world) for each of the ' + ECON_FIGS.length + ' figures: the newest value and year, how many countries are in the median, the IMF forecast for next year, and one column per year.',
    how: 'The Economy page, Business_Ideas and the Country_Profile read this tab. Medians are worked out when the figures are downloaded.',
    say: '"These are IMF World Economic Outlook and World Bank figures."',
    watch: 'Filled by menu > 2. Download real data (or > Download growth, ladder, car, skills and economy data only). SAMPLE = invented practice numbers.' };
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
    '4. Country_Profile: choose a country for the full story: verdict, flags, the biggest gaps to the target region, how fast the economy grows, the value lost on raw exports, every number, where its food comes from and from which countries, room to grow, trend, and who to contact. Use Compare to put 2-3 finalists side by side, Gap_To_Target to see how far the country is from South Asia, Europe or another region (and which businesses close each gap), Growth_Ranking to see where it ranks among the fastest-growing economies in the world, Value_Ladder to see what it earns selling raw materials and what the processing steps are worth, Car_Imports to see how many cars it buys and from whom (and what old cars are worth recycled), Skills_Industry to see what it makes and the skills it keeps, Economy to read 12 economic figures (growth, inflation, jobs, debt, currency...) against Africa, the continents and the rich countries, Business_Ideas for ideas and the assumptions behind them (each with what to check first), and Trends to see direction over time.',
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
    ['UN Comtrade (comtradeplus.un.org)', 'Imports of each product, as reported by each country, in total and by supplier country (Suppliers tab). For the Value_Ladder page: exports of every country in the world for ' + LADDERS.length + ' products from raw to finished (Ladder_Data tab). For Car_Imports: cars by selling country, car types, tyres, batteries, car exports and world scrap prices (Car_Data tab). Some countries report late or not at all; for those, the figures their trade partners reported are used.'],
    ['World Bank skills figures (data.worldbank.org)', 'Manufacturing, medium and high-tech industry, factory and high-tech exports, jobs in industry, university, college and vocational students, researchers and research spending (from UNIDO, UNESCO and the ILO), for Skills_Industry (Skills_Data tab).'],
    ['IMF World Economic Outlook (imf.org)', 'Real GDP growth of every country for past years, this year (estimate) and the next 5 years (forecast), for the Growth_Ranking page (Growth_Data tab). The World Bank adds its newest growth figures, population, oil and metal exports and investment.'],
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
  ['AMU', 'Arab Maghreb Union'], ['GDP', 'Gross domestic product: the value of everything an economy produces in a year (growth = real GDP growth, after inflation)'],
  ['HS code', 'Harmonized System: the world list of product codes used by customs (1801 = cocoa beans, 1806 = chocolate)'], ['ICCO / ICO', 'International Cocoa Organization / International Coffee Organization'],
  ['CIF', 'Cost, insurance and freight: the value of goods at the buyer\'s border, as customs records it'], ['SKD / CKD', 'Semi / completely knocked down: a car shipped in parts and assembled in the buying country'],
  ['PGM', 'Platinum-group metals (platinum, palladium, rhodium), used in exhaust catalysts'], ['UNIDO', 'United Nations Industrial Development Organization'],
  ['IMF', 'International Monetary Fund (World Economic Outlook: its growth figures and forecasts, updated every April and October)'], ['CEMAC', 'Economic and Monetary Community of Central Africa (CFA franc XAF)'],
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
