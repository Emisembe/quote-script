# AfroKauf Market Data

A Google Sheet that builds itself. It downloads free official data about the African community and African food
trade in Germany and turns it into charts, plain explanations and a one-page monthly report for the member
shops (English, German, French). It is the base of the AfroKauf advisory offer ("Your own advisory team").

Everything is in one file: `Code.gs`. No API keys, no accounts and no payment are needed.

## Install (about 10 minutes)

1. New Google Sheet, name it "AfroKauf Market Data".
2. Extensions › Apps Script › delete the sample code › paste `Code.gs` › Save.
3. Reload the sheet. The menu **AfroKauf Data** appears.
4. AfroKauf Data › **Quick start**. Allow access the first time. Sample data is loaded (marked in red).
5. AfroKauf Data › **Get the real data**. About one minute.

The full guide with screenshots is built by `afrokauf-brand/guide/build_market_data_guide_docx.py`.

## What it shows

| Tab | Content | Source |
|---|---|---|
| Dashboard | 9 key numbers and 4 charts | all below |
| Communities | African citizens in Germany by home country (10 years), by district and state; students, new arrivals, new German citizens | Eurostat `migr_pop1ctz`, Census 2022 `cens_21ctzha_r3`, `educ_uoe_mobs02`, `migr_asyappctza`, `migr_acq` |
| Imports, Import_Prices | EU and German imports from Africa of 18 shop products (value, kg, price per kg, supplier countries) | Eurostat Comext `DS-045409` |
| Food_Prices | Price changes in German shops (food groups, electricity) | Eurostat HICP `prc_hicp_minr` |
| Home_Countries | Euro exchange rate, inflation, remittances; part 3: what sending money costs in euros, all 54 countries | World Bank, IMF WEO |
| Market_Size | Verified market: African citizens × what one person spends on food and personal care; by district (white spots) and community; our share and potential share (from 5 shops); part 5 hair: African women and girls, Germany's hair imports from every country, and a separate estimate | Eurostat migr_pop1ctz, nama_10_co3_p3, demo_gind, prc_hicp_aind, Census 2022 |
| City_Potential | How many small shops, supermarkets and restaurants each place can carry (verified market × editable share ÷ editable sales needed), next to the shops you count there | Eurostat + AfroKauf assumptions |
| Germany_Market | Pick a city or district (people from the Census 2022) and a business type (restaurant, snack bar, coffee shop, bakery-café, food shop, hair and beauty). Eating out (€88.6 B, chains 41%), craft bakeries (€18.14 B), food and personal care (Eurostat per person), coffee shops and snack bars (estimates), purchasing power (€31,193 a person); for your town and business: local market, what each share brings, customers a day, break-even share; 5 charts | BdS/Circana, Zentralverband des Deutschen Bäckerhandwerks, NIQ Kaufkraft 2026, Destatis, AfroKauf estimate |
| Household_Reach | Estimate of the wider circle (Africans who became German, partners, children, friends) with editable low/middle/high assumptions; kept apart from the verified figure | Eurostat migr_acq + AfroKauf assumptions |
| Sales_Trends | Monthly sales of food shops and restaurants in Germany, in euros and in real volume (index 2021 = 100) | Eurostat `sts_trtu_m`, `sts_setu_m` |
| Openings_Closures | New businesses and bankruptcies in trade, restaurants and hotels, and all businesses, quarterly (index 2021 = 100) | Eurostat `sts_rb_q` |
| World_Food_Prices | FAO Food Price Index: cereals, vegetable oils, sugar, meat, dairy (2014–2016 = 100); when to buy ahead together | FAO (Food_price_indices_data.csv) |
| Festival_Calendar | The next 12 months: Ramadan and the Eids, Christmas, Easter and Fasika, Ethiopian and Eritrean feasts, independence days; what sells more and when to stock up | worked out in the sheet |
| Business_Costs | Other food shops (NACE 47.29) next to supermarkets (47.11): margin, staff, rent/energy, left over; number of shops; minimum wage 2024–2027; member shops vs benchmark | Eurostat sbs_ovw_act, Mindestlohn |
| Money_Survey | How customers send money home (own 4-question Google Form); shown only from 30 answers | AfroKauf survey |
| Survey_Poster | QR poster for the survey (EN/DE/FR), PDF to Drive | – |
| Network | Median margins, categories, sales per shelf metre of member shops | AfroKauf Hub (shown only from 5 shops) |
| Monthly_Report | One page with three things to do this month; PDF to Drive | all above |
| Health_Check | Live checks and a full audit | – |

## Privacy

The sheet sends no shop or customer data out (the poster QR picture is drawn by quickchart.io from the survey link only). Network figures come from the AfroKauf Hub and show only when at least 5 shops
share data (`MAX(5, P_MIN_SHOPS)`; the floor cannot be lowered). Shop references never appear in the report.
The money survey asks no name, email or phone number; results show only from 30 answers, and a country only from 5.

## Tests

```
node tests/workflows.js            # 9729 checks: build, real data from fixtures, pickers, charts, report, money home, survey, network, market size, hair, city potential, Germany market, sales trends, openings and closures, world food prices, festival calendar, wider circle, costs, failures
COVERAGE=1 node tests/workflows.js # also lists functions that are never called
node tests/fetch_fixtures.js       # refresh tests/fixtures with real API answers (needs network)
node tests/make_screens.js <out> <path to node_modules with chart.js and chartjs-plugin-datalabels>
```

`tests/mock.js` imitates SpreadsheetApp, UrlFetchApp and friends; `tests/sheetsim.js` evaluates the formulas.
The fixtures in `tests/fixtures` are real answers from Eurostat, the World Bank and the IMF for the year 2025.

## Update

Paste the new `Code.gs`, Save, reload, then AfroKauf Data › **Update workbook** (keeps settings and data).
