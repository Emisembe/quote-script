# Africa Basic Needs Opportunity Scorecard

A self-building Google Sheet that scores **18 basic-needs businesses** in **54 African countries**,
using free public data. It is an independent workbook: one file, `Code.gs`.

**Businesses:** water (bottled and refill), baby formula and infant food, dairy, poultry and eggs,
red meat, fish and aquaculture, flour milling, rice, cooking oil, animal and fish feed,
soap / detergent / hygiene products, clean cooking gas (LPG), off-grid solar,
cement and building materials, essential medicines and oral rehydration salts, fertiliser,
plastic recycling, used-clothes sorting and textile recycling.

**The five questions (pillars) behind every score**

| Pillar | Question | Examples of data |
|---|---|---|
| Need | Is there a real problem? | % without basic water, deaths from unsafe water, child stunting, milk / meat / fish supply per person, clean cooking, handwashing, plastic waste not managed |
| Gap | Is the need unmet? | Imports of the product (total and per person, UN Comtrade), share of each food made in the country (FAO), food share of imports |
| Market and pay | How many customers, and can they pay? | Population, urban share, income (GDP per person, PPP), household spending, poverty, HDI, births |
| Stability | Will you keep your profit? | Political stability, rule of law, corruption, inflation, currency loss, HDI change over 10 years |
| Ease of operating | Can you run it? | Electricity, grid losses, logistics index, lending rate, fresh water, feed (cereal yield), mobile phones |

Warning flags take points off: **HIGH RISK** (Stability under 25), **CONFLICT** (political stability -1.5 or worse),
**SMALL MARKET** (under 5 million people). All limits and weights can be changed in the sheet.

**Where the food comes from, and room to grow** (Country_Profile section F): for milk, chicken, eggs, beef,
goat and sheep meat, fish, rice, wheat, vegetable oil and maize, the tonnes produced, imported and exported
(FAO food balance sheets, 2010 onwards), the share made in the country, kg eaten per person, the extra tonnes people
would eat at the level of the top quarter of African countries, and the market in 5 years at today's habits.
Below it, the top 5 supplier countries for each of the 18 businesses (UN Comtrade imports by partner, Suppliers tab).

**Gap to target = business opportunities** (Gap_To_Target tab, Country_Profile section D2): every indicator next to the
median of another region - South Asia (default), East and South-East Asia, Latin America and Caribbean, European Union,
North America, lower-middle-income countries outside Africa, or the world - using each country's newest World Bank or
Our World in Data figure. For each gap: its size in people or tonnes (for example "6 million more people" with electricity),
how such gaps are usually closed, and which of the 18 businesses close it, with their score in that country. Gaps in the
business climate (governance, inflation, interest rates) are listed apart: risks to manage, not products to sell.
The target region is chosen on the page, and for the Profile, Compare and Trends on Settings (TARGET_REGION).
The targets do not change the scores.

**Fastest-growing economies** (Growth_Ranking tab, Country_Profile section D3): every country in the world ranked by
economic growth (IMF World Economic Outlook: last year, this year, next year, or the average of the last or next 5
years; or the World Bank's newest year), where each African country ranks in the world and in Africa, the medians of
other regions, and a short "why" for each (a bounce back after a fall, oil or metal exports, a fast-growing population,
high investment, a small economy). The ranking does not change the scores.

**Value ladders: what raw exports would earn processed** (Value_Ladder tab, Country_Profile section D4): 15 African
raw materials as ladders from raw to finished - cocoa beans to chocolate, logs to furniture, natural rubber to tyres
and gloves, coffee, tea, cashew, cotton, sesame, hides and leather, crude oil, bauxite, copper, cobalt, iron ore and
manganese. For each step: the world price per kg, the biggest seller, and the share of the world market that a country
and Africa hold (UN Comtrade exports). Then the value lost by selling raw ("Ghana gets about $4 a kilo for cocoa
beans..."), the prize at the top of the ladder, and the business at each step. Countries that do not report their
exports (Guinea, Libya, Algeria, Sudan and others) get the figures their buyers reported importing from them (marked *).
The ladders do not change the scores.

**Car imports, new or used, and recycling** (Car_Imports tab, Country_Profile section D5): the cars (HS 8703) each
African country buys and from which countries, the number of cars and the price per car, likely new or used (a car
under half its seller's usual export price is taken as used: Kenya buys about 72,000 cars a year, 94% likely used,
mostly from Japan at about $5,600), the brands made or sold in each seller country (a hint, not trade data), petrol,
diesel, hybrid and electric, tyres and batteries, all 54 countries, who earns from Africa's cars (about $19bn a year,
96% to sellers outside Africa), the raw car materials Africa sells (rubber, iron ore, bauxite, copper, cobalt,
platinum metals) against the cars it buys, and what old cars, tyres and batteries are worth recycled at world scrap
prices. Countries that do not report (Libya, Ethiopia and others) get their sellers' figures (marked *).

**Skills and industry** (Skills_Industry tab): manufacturing, medium and high-tech industry, factory and high-tech
exports, jobs in industry, university and vocational students, researchers and research spending (World Bank), each
next to the middle African country and a chosen region, and who makes cars and car parts in Africa.

**Economy** (Economy tab, Country_Profile section D7): 12 economic figures for each African country (growth, GDP per
person, inflation, unemployment and vulnerable work, bank lending rate, government debt, trade balance, current
account, currency loss against the US$, output per worker, foreign currency reserves), each next to the median of
Africa, the country's African region, the other continents (World Bank regions), the high-income countries and the G7,
with IMF forecasts. A plain reading of what the figures say together, the businesses they point to (each with its
assumption), all African countries for one figure, and two charts: the country against the world, and since 2000.
Consumer confidence is not measured in most of Africa, so reserves are used in its place.

**Business ideas** (Business_Ideas tab, Country_Profile section D6): ideas read from all the other pages for one
country, each with the numbers behind it, its size a year, the ASSUMPTION it rests on and what to check first: the
best-scoring businesses, food bought abroad, gaps to the target region, raw exports to process, car parts and
services, recycling, growth and population, skills and assembly, the economy (prices, currency, jobs, credit), and cautions (conflict, inflation, currency). Then the
biggest ideas in all of Africa and how many countries each idea fits. Ideas are hypotheses to test, not advice.

## Set it up (5 minutes)

1. Create a new, empty Google Sheet.
2. Open **Extensions > Apps Script**, delete what is there, paste all of `Code.gs`, click **Save**.
3. Go back to the sheet and **reload the page**. A menu **Basic Needs Scorecard** appears.
4. Menu **Basic Needs Scorecard > 1. Build workbook (sample data)**. Google asks for permission the first time: allow it.
   Wait for the message **"Done"** (about 3-6 minutes; it works in small steps so Google never stops it). Everything works now with invented SAMPLE numbers (red banner).
5. Menu **2. Download real data**. It runs in the background for 15-25 minutes, in steps (the supplier countries take the longest). Wait for **"Done"**.
   Only the growth ranking, value ladders, cars, skills and economy: menu **Download growth, ladder, car, skills and economy data only (about 9 minutes)**.
   The banner turns green (REAL DATA).
6. Menu **Run full audit** and look at the **Health_Check** tab.

## Tabs

Start_Here (guide) · Country_Profile · Business_Ranking · Opportunity_Map · Compare · Gap_To_Target · Growth_Ranking · Value_Ladder ·
Car_Imports · Skills_Industry · Economy · Business_Ideas · Trends · Investor_Checklist · Weights · Indicators · Country_Reference · Settings · Health_Check · Data · Targets · Growth_Data ·
Ladder_Data · Car_Data · Skills_Data · Economy_Data · Suppliers · Scores · Scores_Detail · Log

## Keeping it up to date

* Menu **2. Download real data** at any time, or **Turn monthly automatic update ON**. Each download covers the start year to today and adds a column for a new calendar year by itself.
* New code version: paste the new `Code.gs` over the old one, save, reload, then menu
  **Update workbook to this code version**. Data, weights, settings, notes and checklist ticks are kept.

## Data sources

World Bank Open Data (including the Worldwide Governance Indicators; for the targets, the newest value of every country
in the world), UNDP Human Development Index, FAO food supply per person and mismanaged plastic waste per person
(Meijer and others 2021) via Our World in Data, the FAO food balance sheets for Africa (bulk file from bulks-faostat.fao.org,
address on Settings: FAO_FILE), UN Comtrade totals and imports by supplier country (free preview service, 500 rows per
call, so large countries are fetched in several parts; an optional key can be entered on Settings), UN Comtrade exports
of the 15 ladder products (all countries, the two newest complete years, plus the buyers' figures for African countries
that did not report), IMF real GDP growth with forecasts (World Economic Outlook, IMF DataMapper), UN Comtrade car, tyre and battery imports
by seller and scrap and metal exports of all countries, World Bank manufacturing and skills figures, and for the Economy
page IMF World Economic Outlook figures (growth, GDP per person, inflation, government debt, current account, with
forecasts) and World Bank figures since 1995 (unemployment, vulnerable work, lending rate, trade balance, exchange rate,
output per worker, reserves) for every country, with the World Bank's regions and income groups.

## For developers

* `src/` holds the parts; `./make.sh` joins them into `Code.gs`.
* `tests/run_all.sh` runs the tests against a strict mock of Google Apps Script, using real API answers saved in
  `tests/fixtures/` (refresh them with `node tests/fetch_fixtures.js`, or only some: `node tests/fetch_fixtures.js fao ctp wbb owid car skills econ`).
  * `workflows.js`: every menu action, every dropdown value, failed and partial downloads, 6-minute continuation,
    update path, FAO and supplier downloads, region targets and the gap page, the recycling businesses, the growth ranking and value ladders (buyers' figures,
    failed IMF or buyer downloads, no double counting on refresh), car imports, recycling, skills, the economy page (medians, groups, charts) and business ideas (failed downloads keep the old figures),
    and a simulated Google clock that fails the test if any run passes Google's time limit. 952 checks.
  * `verify.js`: recalculates all 972 scores with a separate implementation and compares; recalculates the made-in-country shares, room to grow, top suppliers and region medians and the economy medians from the raw files. 48 checks.
* The tests cannot be a real Google Sheet: check the first build in a real sheet.
