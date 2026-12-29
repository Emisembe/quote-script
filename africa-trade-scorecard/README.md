# Africa Trade Gap Scorecard

A self-building Google Sheets app that shows what African countries import and export, ranks where they could trade more with each other, and measures how much value each country adds (or loses) by processing its raw materials, and what it needs to add more. It is a **composite index** (a multi-criteria scorecard) with weights you can edit.

## Set it up (about 2 minutes)

1. Create an empty Google Sheet.
2. Go to **Extensions → Apps Script**, delete the placeholder code and paste in all of [`Code.gs`](Code.gs). Save.
3. Reload the Sheet. A **Africa Trade** menu appears.
4. Click **Africa Trade → Quick start**. Accept the authorisation prompt the first time.

Quick start builds every tab, loads **sample (synthetic) data** and computes the scorecard, so you can see how everything works.

Everything is in **one file**, `Code.gs`. `appsscript.json` is optional.

## Use real data

| Option | How |
|---|---|
| **UN Comtrade** (recommended) | Get a free key at [comtradedeveloper.un.org](https://comtradedeveloper.un.org) (Products → subscribe to *comtrade - v1*). Paste it on **Settings → UN Comtrade API key**, then run **2b**. It fetches 54 countries in chunks in the background (about 5–15 min) and recomputes when it finishes. |
| **Your own data** | Run **2c** to clear `Raw_Trade`, then paste rows: `Year · Reporter ISO3 · Partner ISO3 (or WLD for world) · X or M · HS2 · Value USD`. Then run **3**. |

## Tabs

Colour code of the tabs: blue = explanation · green = results · orange = your inputs · grey = data. Every results and input tab starts with a **blue box** covering *what you see*, *how to read it*, *a sentence you can use when presenting* and *what to watch out for*. You can hide it with −.

| Tab | Type | What it shows |
|---|---|---|
| Guide | Explanation | Start here: steps, tab map, a 5-minute presentation script, **all abbreviations with full names**, all tab explanations |
| Health_Check | Results | Live OK / CHECK list for every part of the workbook, with what to do, plus a full audit (menu **Run full audit**) that scans every tab for error cells, missing tabs, named ranges and charts |
| About | Explanation | What the tool is, why it exists, the questions it answers, and what it is *not* |
| Dashboard | Results | Africa-wide totals, a table per country, charts of intra-African share and gap by sector |
| Charts | Results | Flow diagram of the method, live weights diagram, the "untapped gap" illustrated, and 6 charts (sectors, top exporters, regions, top opportunities, market access, score spread) |
| Top_Gaps | Results | Ranked opportunities, filtered by exporter, importer and sector |
| Country_View | Results | One country: top exports and imports, African buyers and suppliers, best opportunities, plus 6 charts beside the tables (exports, imports, African buyers, African suppliers, exports to Africa vs rest of world, best opportunities) that redraw for the chosen country |
| Explain_Score | Results | One opportunity explained: a written summary, points per criterion, and a picture of the gap |
| Scorecard | Results | The full index: raw inputs, 7 sub-scores (0–1), composite (0–100) |
| Settings | Input | Weights and parameters (yellow cells), data status, last refresh time, auto-refresh status |
| Methodology | Explanation | Every formula, step by step, a worked example, and the limits |
| Glossary | Explanation | Plain-English definitions of the terms used |
| Data_Sources | Explanation | Sample vs Comtrade vs own data, the API key, the Raw_Trade format, other sources |
| Refresh_&_Updates | Explanation | How to refresh data, switch on auto-refresh, and update the code safely |
| FAQ | Explanation | Frequently asked questions |
| Countries / Products | Input | Reference data. Edit memberships, or untick products to exclude them |
| Value_Addition | Results | Per country: raw vs processed exports, processing share, value lost by exporting raw, enabler gaps; 3 charts |
| Value_Lost_Charts | Results | Value lost made visual: a 4-step diagram of how value is lost, a value ladder for every chain, a worked example, a live "pick a country" section with 2 charts, and 5 Africa-wide charts (raw vs processed, by sector, by region, round trip, readiness vs value lost) |
| Market_Opportunity | Results | What buyers already pay for the finished products: at home, across Africa (bought from African suppliers vs from outside Africa) and in 10 outside markets (EU, USA, China, Japan, UK, India, UAE, Saudi Arabia, Türkiye, Brazil). Pick a country to see its **value proposition** and **estimated revenue per year** at the target shares set on Settings. 3 charts |
| Germany_Market | Results and inputs | Type an area, business type (bakery-café, coffee shop, restaurant) and the shares you aim for: what the primary market (people of African origin in the area) and the secondary market (everyone else) spend a year, what you could win, customers a day, whether it covers your costs and the share needed to break even; national figures with sources (estimates marked); kept on Update; 5 charts |
| Capital_Flows | Results | Pick a country: money coming in from abroad (foreign investment, money sent home, aid, shares bought by foreigners, new loans) with rank and share of Africa; the gap still left (current account, budget, government and external debt, debt service, reserves) vs the African median; the financing gap in one sentence; Africa as a whole, the top 10 receivers and 10 years of Africa's totals; 5 charts |
| Minerals | Results | Pick a country and a mineral: exports of 32 named minerals and metals (value, share, rank in Africa, share of Africa's exports, link to its value chain), resource rents and dependence on ores and fuels vs the African median, mine production and reserves (pasted from USGS), and the largest African exporters of the chosen mineral; 4 charts |
| Economy_View | Results | Pick a country: about 40 economic indicators in 8 groups (growth, jobs, prices, money and interest, government finances, trade and investment, business and consumer activity, living standards), each with its year, the African and EU medians, the rank in Africa, a plain reading (better / weaker / above / below, or why it is missing) and what it means; 6 charts |
| Country_Needs | Results | Pick a country: **4 live charts** at the top (A where it is weak compared with the African median and the European Union median, B where to start, C value lost vs revenue it could earn, D how big the equipment job is), then (1) enablers vs the African median, (2) value-addition opportunities, (3) what processing requires, (4) a summary in words, (5) **equipment to buy**, (6) **suppliers to source it from**, (7) **sources of help** (finance, technical support, certification, trade fairs), (8) **machinery it already imports**, (9) **where to sell the processed goods**: African buyers with the access route (customs union, REC, AfCFTA), **Africa valued as one market** (what the other African countries pay and the revenue at the Africa target share), outside markets with their trade schemes and entry requirements, and the steps to get in, with a chart |
| VA_Scorecard | Results | Every country × value chain with 5 sub-scores and a value-addition score (0–100) |
| Value_Chains | Input | The 25 value chains: raw, semi-processed and processed HS4 codes, value multipliers (assumptions) and needs |
| Equipment | Input | What to buy to add value: 77 processing steps across the 25 chains, with the equipment, machinery code (HS4), scale and power need |
| Suppliers | Input | About 95 organisations: machine makers, plant builders, technology licensors, lower-cost makers, local fabricators, finance, certification, associations and trade fairs. A starting list, **not an endorsement**; verify before contacting |
| Mineral_Production | Input | Mine production and reserves per country and mineral, copied each year from the USGS Mineral Commodity Summaries |
| Market_Access | Input | How to enter each outside market (trade scheme, tariffs, requirements, where to check) and the standards buyers ask for per value chain. Editable; check before use |
| Buyers | Data | Who imports each finished product (African countries and outside markets) and the access route between every pair of African countries. Filled by step 3 |
| Enablers | Data | 7 World Bank indicators per country (electricity, manufacturing, manufactured exports, logistics, schooling, credit, internet), plus the same indicators for the 27 European Union countries as a benchmark |
| Economy | Data | The economic indicators behind Economy_View: World Bank WDI and IMF WEO, 54 African and 27 EU countries (menu 2e, free). HDI can be added from UNDP |
| Raw_Trade | Data | The 2-digit trade data the trade-gap analysis uses |
| Raw_HS4 | Data | The 4-digit trade data the value-addition analysis uses |

## Charts

All 52 charts follow the same rules:
- **Titles** name the exact country or region, the metric, the unit and the year. Charts that follow a picker are redrawn the moment you pick a country, so their title names it.
- **Subtitles** are one line: `Source: UN Comtrade | Chart by <name>`. The name is **Chart credit** on Settings: change it and every chart updates. While you use sample data, the source reads "SAMPLE data, not real". Method notes sit in the grey line above each chart.
- **Values** are written outside the end of every bar, in dark text. The axis goes at least 20% past the largest value, so no label is cut off.
- **Busy charts** show the top 12 (plus "Other"). Bars sit side by side, not stacked. Charts are taller when they have many categories.
- **Category names** are short (under 26 characters: "Cocoa", not "Cocoa → chocolate"; opportunities as "CIV → NGA, HS 18"), so Google does not cut them.
- **If a chart looks empty or out of date:** menu **Africa Trade → Charts: redraw charts**. **Charts: change the "Chart by" name…** sets the credit on every chart.
- **Legends** are hidden for one series and on top for several. Axes start at zero, with no gridlines.
- **Colours** are muted and colourblind-friendly, with amber marking the key point.

## Knowing that a picker worked

Every tab with a yellow picker (Top_Gaps, Country_View, Explain_Score, Country_Needs, Value_Lost_Charts) has:
- step-by-step notes next to it
- a green **NOW SHOWING** line that names what you picked and counts what was found. On Value_Lost_Charts the chart legends also show the country name.

If there is nothing to show, the green line says why.

## Value addition

For 25 value chains, for example cocoa → chocolate, copper ore → cable, crude oil → fuel, bauxite → aluminium, cotton → clothing and hides → leather & footwear:

- **Processing share** = (semi-processed + processed exports) ÷ all exports in the chain
- **Value lost (estimate)** = raw exports × (multiplier − 1) + semi-processed exports × (multiplier − 1) ÷ 2. The multipliers are **editable assumptions** on the Value_Chains tab.
- **Round-trip imports** = processed goods bought back while the raw material is exported
- **Value-addition score (0–100)** combines 5 weighted criteria: value at stake, raw material base, processing gap, market for processed goods, and readiness
- **European benchmark**: Country_Needs also shows the European Union median (27 countries) and each indicator as a % of it, to show the distance to an advanced economy. GAP flags and scores still use only the African median.
- **Needs**: each chain lists what it requires (energy, industry, logistics, skills, finance, digital, standards). A need is flagged where the country is below the African median on the matching World Bank indicator.

UN Comtrade (2b) downloads the 4-digit data and the World Bank indicators automatically. Menu **2d** refreshes only the World Bank indicators, which are free and need no key.

## Market for finished products

- **Estimated revenue** = home imports × home share + Africa's imports from outside Africa × Africa share + outside markets' imports × outside share.
- The three **target shares** (defaults 25%, 10% and 1%) are **assumptions on Settings**. They are judgements, not facts: change them to test cautious or ambitious scenarios, and every figure updates instantly.
- The outside-market list and its UN Comtrade codes are also on Settings.
- Trade values show what buyers pay, not profit. Each country's estimate assumes it alone wins those shares, so don't add countries together.

## Refreshing the data

- **Refresh data**: re-loads from the same source as last time (UN Comtrade, sample or your own) and recomputes.
- **Newer year**: change *Analysis year* on Settings, then run Refresh.
- **Monthly auto-refresh ON / OFF**: refreshes on the 1st of each month at about 3 am.
- **Weights**: changes apply instantly, with no refresh needed.

## Updating the code

1. Go to **Extensions → Apps Script**, replace all the code with the new `Code.gs`, and save.
2. Reload the sheet. A "New code detected" message may appear.
3. Run **Africa Trade → Update workbook after pasting new code**.

This rebuilds every tab's layout, explanations and charts, then recomputes. Your data tabs (Raw_Trade, Raw_HS4, Enablers) stay where they are. Your weights, settings and API key are kept, as are your edits on Countries, Products, Value_Chains, Equipment and Suppliers.

Update, Quick start and Reset run in steps (about 17). Google stops any script after 6 minutes, so when a run gets close to that, it saves its place and continues by itself about a minute later. Watch **Workbook update status** on Settings or Health_Check until it says Done, and don't edit while it runs. If you saw "Exceeded maximum execution time" with an older version, just run Update again.
Don't use **Reset workbook to defaults** to update: it deletes your data.

## How the score works

For every exporter **A**, importer **B** and product **p** (HS 2-digit), where A exports p to the world and B imports p from the world:

**Untapped gap = min(B's imports of p, A's exports of p) − what A already sells B**

| Criterion | Default weight | Scaled 0–1 by |
|---|---|---|
| Demand | 20 | log of B's world imports of p, min-max |
| Supply capacity | 15 | log of A's world exports of p, min-max |
| Untapped gap | 25 | log of gap, min-max |
| Market access | 15 | same customs union 1.0 · same REC/FTA 0.8 · both AfCFTA 0.6 · other 0.3 |
| Proximity | 10 | distance between capitals (×0.85 if landlocked) |
| Demand growth | 5 | B's import growth for p vs. previous year |
| Competitiveness | 10 | A's revealed comparative advantage (RCA) in p vs. Africa, as RCA/(1+RCA) |

**Composite = weighted average × 100.** It is a live sheet formula, so changing a weight re-ranks everything immediately.

## Limits

- Many African countries report to Comtrade late or not at all. Missing reporters are listed in the data status.
- Informal cross-border trade is not recorded, so real intra-African trade is higher than the figures show.
- HS 2-digit is broad. Treat results as leads to investigate, not conclusions.
- Customs union, REC and AfCFTA memberships are a starting point. Check them and edit them on the Countries tab.

## Testing (for whoever maintains the code)

The `tests/` folder checks the whole app without Google Sheets. It needs Node.js.

- `node tests/workflows.js` runs every menu action and every function in `Code.gs` against a mock of the Apps Script services. With fake answers from UN Comtrade and the World Bank, it also runs the background download in chunks, a country that fails, a download that stops, and a World Bank error. It takes about 20 seconds.
- `node tests/verify.js` builds the workbook, calculates all the formulas with `tests/sheetsim.js` (a small evaluator that follows Google Sheets rules), and checks the results, including every country in every picker and the data behind the Country_Needs charts. It takes about 10–20 minutes.

Neither replaces a real check in Google Sheets. After installing, run **Africa Trade → Run full audit** in the sheet.
