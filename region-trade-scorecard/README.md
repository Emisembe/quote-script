# Regional Trade Gap Scorecard (Europe first, any region later)

A self-building Google Sheets app for the countries of one region:

- what they import and export
- where they could trade more with each other
- how much value each country adds (or loses) by processing its raw materials, and what it would need to process more

It is the Africa Trade Gap Scorecard v3.2, made region-configurable. The same single `Code.gs` now contains two regions:

- **Europe** (42 countries): the default for a new workbook
- **Africa** (54 countries): the same data and results as v3.2

More regions can be added as one data block each.

## Set it up (about 2 minutes)

1. Create an empty Google Sheet.
2. Go to **Extensions → Apps Script**, delete the placeholder code and paste in all of [`Code.gs`](Code.gs). Save.
3. Reload the Sheet. A **Europe Trade** menu appears.
4. Click **Europe Trade → Quick start**. Accept the authorisation prompt the first time.

Quick start builds every tab, loads **SAMPLE (synthetic) data** and computes the scorecard. The SAMPLE numbers are not real statistics. For real figures, get a free UN Comtrade key and run **2b** (see the Data_Sources tab).

**Everything runs from this one file.** `Code.gs` has no libraries, no extra script or HTML files, and needs nothing else. Its region data, its logic, and the checks on the region data all live inside it.

The other files in this folder are optional:
- `appsscript.json` only sets the time zone.
- `test/` is a separate check that a developer can run on a computer. You never paste either into Apps Script.

## Choosing the region

| I want to… | Do this |
|---|---|
| Build a new workbook for Europe | Nothing: Europe is the default (`DEFAULT_REGION = 'EUROPE'` near the top of `Code.gs`). |
| Switch a workbook to another region | Menu **Europe Trade → Switch region**, type `AFRICA` (or another key), then reload the browser tab so the menu gets its new name. |
| See which region a workbook uses | The **Settings** tab, row "Region" (grey, read-only). |

Switching rebuilds every tab for the new countries, agreements and value chains. It deletes the trade and enabler data, because that data belongs to the old countries. It keeps:
- the weights
- the analysis year and the other general settings
- the product ticks
- the UN Comtrade API key

Tip: keep one Google Sheet per region.

Every "Africa / African" wording is now the region's own wording. That covers titles, the blue boxes, the Guide, Methodology, chart titles, the menu name, "European median", and so on. The test suite checks that no Africa wording appears in a Europe workbook.

## What is new compared with the Africa version

- **Region blocks.** Countries, agreements, value chains, indicators, sample-data shape, texts and default picks live in one block per region at the top of `Code.gs`.
- **New tab: Agreements** (orange, editable). One row per trade agreement: its sides and the access tier it gives.
  - Side B empty means everyone on side A trades with everyone else on side A (a bloc, such as the EU).
  - Side B filled means side A trades with side B only (hub-and-spoke, such as EU with Ukraine; Ukraine and Serbia do not get free trade through the EU).
- **Countries tab columns:** ISO3 · UN M49 · UN Comtrade code · Country · sub-region · Capital · lat · lon · Landlocked · Groups.
- **Indicators can point either way.** A region can set its own World Bank indicators, and each can be "higher is better" or "lower is better".
- **Update works on old workbooks.** "Update workbook" also works on a workbook built with the Africa Trade Scorecard v3.x. It stays Africa, keeps its data, weights, API key and membership edits, and moves the old access scores to the new tiers.

## Long jobs run in steps (version 4.2): no more "Exceeded maximum execution time"

Google stops any script run after 6 minutes. Building about 30 tabs, loading data, scoring and drawing the charts
in one run went past that limit. These menu actions now run as a list of steps:
- Quick start, Update workbook, Reset, Switch region
- 3. Compute, Refresh data and the monthly auto-refresh
- 2d and 2e (World Bank)
- the finish of a UN Comtrade download

**How it works:**
1. A run does up to about 2 minutes of steps and saves its place.
2. A trigger continues about a minute later.
3. **Settings → Workbook update status** shows "In progress: step 6 of 21 …" and then "Done".
4. If Google stops a run anyway, a safety-net trigger restarts the same step. A step that fails 3 times stops with a clear message.

**What else changed:**
- **Update workbook keeps your data in place.** Raw_Trade, Raw_HS4, Enablers and Governance_Data are never copied out and back. Only the header area above the data is rebuilt.
- **Your settings are saved in a hidden tab during the job,** and it is removed when the job finishes.
- **Slow cell-by-cell writes are batched:** the blue boxes, the explanation pages, the striped table rows, the value ladder and the Health_Check rows.
- **Picker redraws stay inside Google's 30-second limit for simple triggers** (Google's name for the automatic code that runs when you edit a cell).
- **Changing your chart credit** updates the charts that fit in that time. A message points to the new menu item **Apply chart credit to all charts** for the rest.

**What you do:** click the menu item once, then wait until the status on Settings says Done (about 5 to 12 minutes for Quick start or Update). Don't edit the tabs meanwhile.

## Version 4.6: ten years of history, and the newest data found automatically

**Every download now keeps the last 10 years, not only the latest year.**
- Menus **2h** (Economy) and **2i** (AI and jobs) store, for every country and indicator, one value for each year from 10 years ago up to last year. In 2026 that is 2016 to 2025.
- Two new data tabs hold them: **Economy_History** and **AI_Jobs_History** (one row per country and indicator, one column per year; an empty cell means the source has no value for that year).
- Economy_Data and AI_Jobs_Data still hold the latest value per country, and it is always the same as the latest year in the history.
- Forecasts are never stored: the current year is not finished, so 2026 figures (for example the IMF's) would be forecasts.

**New section 3 on the Economy and AI_and_Jobs tabs: the chosen country year by year.** A column chart with one bar per year, and plain lines that say:
- the change from the first to the last year, in words ("up 1.2 percentage points, an improvement")
- the highest and lowest year
- which years have no value ("a gap, not a zero")
- when the latest year is older than last year: "2025 figures are not published yet for this country; the next download picks them up"
- when only one year exists (the AI Preparedness Index: 2023 only): "there is no change over time to show"
- that sources revise past years, and that recent IMF years can be estimates

The facts for a post also give the change over the period. With SAMPLE data the section says there is no history, rather than inventing one.

**Checked against the real services** (23 December 2026): menus 2h and 2i ran against the live IMF, World Bank, ILOSTAT and UNDP services in about 20 seconds. History kept for 217 countries (5,362 economy rows, 1,343 AI rows). Starting from the old 2025 UNDP link on Settings, the code found the 2026 report by itself and wrote its link to Settings.
- **Germany, unemployment 2016–2025:** 4.1, 3.8, 3.4, 3.2, 3.9, 3.5, 3.1, 3.0, 3.4, 3.8 (%).
- **Germany, inflation 2016–2025:** 0.4, 1.7, 1.9, 1.4, 0.4, 3.2, 8.7, 6.0, 2.5, 2.3 (%).
- **Nigeria, Human Development Index 2016–2025:** 0.532 to 0.568.
- **Brazil, workers in generative AI exposure groups 3–4:** 8.7% (2016) to 10.1% (2025). Germany has ILO exposure figures for 2020–2024 only.
- **Nigeria, exports share of GDP:** no World Bank value at all between 2016 and 2025; the tab says so.

**Please verify:** the 2026 UNDP report includes 2025 Human Development Index values. Check in the UNDP's technical notes whether 2025 is a final figure or an estimate before quoting it.

**The newest data is taken automatically.**
- IMF, World Bank and ILO: each download takes every year the source has published up to last year, so new years appear as soon as the source adds them.
- UNDP (Human Development Index): the link changes with each yearly report. Menu 2h now reads the UNDP downloads page, finds the newest report and uses it. If it is newer than the link on Settings, the link on Settings is replaced and the status line says so. If the page cannot be read, it tries the usual address for this year's and next year's report, then the link on Settings.
- The default link is now the 2026 report (data up to 2025).

## Version 4.5: AI and jobs tab (generative AI exposure, AI preparedness, unemployment)

**The question this tab answers.** There is no official statistic of jobs lost to AI (artificial intelligence) in any country. So the tab does not claim one. It answers the question the data can answer: *how many workers are in jobs that generative AI could change, and how ready is the country to handle it?* Unemployment is shown next to it for context only, never as an effect of AI.

**New tabs: AI_and_Jobs and AI_Jobs_Data.** Menu **2i** downloads the data free, with no key, for every country.

| Measure | What it shows | Source |
|---|---|---|
| Workers in jobs with the highest generative AI exposure | % of all workers in exposure group 4 | ILOSTAT (ILO) |
| Workers in jobs with significant or highest exposure (groups 3 and 4) | % of all workers | ILOSTAT (ILO) |
| Workers in jobs with some exposure (groups 1 to 4) | % of all workers | ILOSTAT (ILO) |
| Workers in jobs with minimal exposure | % of all workers | ILOSTAT (ILO) |
| Women / men in jobs with the highest exposure | % of working women, % of working men | ILOSTAT (ILO) |
| AI Preparedness Index | 0 to 1, higher is better (2023 only) | IMF |
| Unemployment rate | % of the labour force, taken from the Economy tab (2h) | ILOSTAT (ILO) |

**On the tab, for every measure:**
- what it measures, how to read it, which way is better, an example, a caveat and the source
- a "Read this first" box: exposure is a potential, not jobs lost; a job can be automated or helped by AI and the data cannot tell which; unemployment has many causes
- "What you are looking at now" lines for every situation: no data, SAMPLE data, how many countries have a value, the country has no value, data years differ, ILO figures flagged as unreliable
- five charts: the ranking, the country against the medians, (A) how the country's workers spread across the exposure groups, (B) women against men, (C) exposure against AI preparedness for every country in the comparison (a scatter chart)
- a profile of the country on every measure, and facts for a post; the reading of chart C is labelled "interpretation, not data", and a value within 5% of the median is called "about the median"

**Checked against the real services** (December 2026): the download code ran against the live ILOSTAT and IMF services.
- **Countries covered:** ILO generative AI exposure 116 countries; IMF AI Preparedness Index 165 of the 217 countries in the World Bank list.
- **Germany (2024):** 7.5% of workers in the highest-exposure group, 28.3% in groups 3 and 4; women 11.1%, men 4.3%; AI Preparedness Index 0.75 (2023).
- **Nigeria (2025):** 0.3% in the highest group, 1.5% in groups 3 and 4; AI Preparedness Index 0.34.
- The United States has no ILO exposure figures in ILOSTAT, so only its AI Preparedness Index (0.77) shows.

**Please verify:**
- **"Not elsewhere classified" (ILO code X) is large in many countries** (India 70.5%, Nigeria 68.3%, Germany 31.9%). The ILO code list calls it "not elsewhere classified", so the tab uses that name and says it does not mean "safe from AI". If you quote it, check the ILO's own definition on the ILOSTAT indicator page first.
- The ILO exposure figures are estimates built from labour force surveys and the ILO's 2025 exposure index. Some years are flagged by the ILO as unreliable; the tab shows a note when they are.

## Version 4.4: Economy tab, 30 economic indicators for every country

**New tab: Economy.** Pick an indicator, a country and where to compare it (this workbook's region, a World Bank region or the world). Menu **2h** downloads everything free, with no key, for every country (217 in the World Bank list).

| Group | Indicators | Source |
|---|---|---|
| Growth and output | GDP, real GDP growth, GDP per person, GNI per person, industry share of GDP, output per worker | IMF, World Bank, ILOSTAT |
| Jobs and wages | Unemployment rate, employment rate, labour force participation, average monthly earnings, monthly minimum wage | ILOSTAT |
| Prices | Inflation (consumer prices) | IMF |
| Money and credit | Lending interest rate, broad money (close to M2/M3), bank credit to the private sector | World Bank |
| Public finances | Government debt, budget balance, government revenue, government spending, tax revenue | IMF, World Bank |
| Trade and investment | Exports, imports, trade balance (worked out: exports minus imports, same year only), current account, FDI net inflows, foreign exchange reserves | World Bank, IMF |
| Living standards | Poverty rate at $3.00 a day, Gini index, life expectancy, Human Development Index | World Bank, UNDP |

Abbreviations: IMF = International Monetary Fund; GNI = Gross National Income; ILO = International Labour Organization; FDI = foreign direct investment; UNDP = United Nations Development Programme.

**Every number is explained, in every situation.** For the chosen indicator the tab shows, in this order:
1. **What this number means:** what it measures, how to read it, which way is better (higher, lower, or neither), a worked example, a caveat, and the source.
2. **What you are looking at now:** how many countries have a value and the median. It also covers these situations:
   - SAMPLE data
   - no data loaded yet (the explanation still shows)
   - a country with no value, which is not a zero
   - data years that differ between countries
   - recent IMF years that may be IMF estimates
   - ILO modelled estimates
   - values below zero
   - indicators with no "better" direction
3. **Ranking chart** (best first; lowest first where lower is better; highest first where neither is better). The chosen country is marked "(chosen)". Values below zero, such as budget deficits, get room left of the zero line.
4. **Comparison chart:** the country against the median of the group and of the world.
5. **Country profile:** every indicator for the country, with its year, the median, and a plain reading such as "above the median: better" or "below the median (neither better nor worse)".
6. **Facts for a post,** built only from the data, with a source line that names the IMF edition.

**Rules that keep the numbers honest:**
- Only actual figures up to last year are used. The IMF and ILO files also contain forecasts for future years; these are never used.
- A "latest value" more than 10 years old is left out. The World Bank's latest exports figure for Nigeria, for example, is from 1960. The status line on Settings says how many values were left out.
- Kosovo is UVK at the IMF and KOS at the ILO; West Bank and Gaza is WBG at the IMF. All are matched to the World Bank codes.
- Taiwan is not in the World Bank country list, so it is not covered.

**Not included, and why:**
- **Exchange rate:** different currencies cannot be ranked against each other.
- **PMI** (Purchasing Managers' Index): a paid product.
- **Monthly national figures with no free worldwide source:** consumer and business confidence, retail sales, job vacancies, core inflation, producer prices (PPI), mortgage rates and central bank policy rates.
- **HICP** (the EU's Harmonised Index of Consumer Prices) is EU only.
- **Median household income and wealth distribution:** no reliable worldwide source.

**Checked against the real services** (December 2026): the download code itself ran against the live IMF, World Bank, ILOSTAT and UNDP services.
- **Countries covered:** IMF 195, World Bank 217, ILOSTAT 197, UNDP 193. 126 values were older than 2015 and left out.
- **Germany:** GDP 5,115.6 billion USD (2025), unemployment 3.8%, government debt 62.7% of GDP, HDI 0.959 (2023).
- **Nigeria:** inflation 23.0% (2025), minimum wage 44 USD a month (2024).

**The UNDP link changes with each new report.** It is a yellow cell on Settings (UNDP Human Development Index download link). If 2h says the UNDP download failed, paste the new link of the "composite indices complete time series" CSV there.

## Version 4.3: charts that show their data, charts on every tab, quality and safety data

**Blank charts fixed.** In a real sheet some charts showed only a title and subtitle with no bars. The cause was two settings Google Sheets handles badly: a fixed plot area ("chartArea") and gridlines with a count of 0. The Africa version found and fixed the same problem. Both settings are gone, and the one stacked chart (governance ranking) is now a plain single-series chart with "(chosen)" after the chosen country. The tests now refuse any chart that uses these settings. If a chart still looks empty after you update, run **Redraw all charts**.

**Charts on every tab where they help (35 in total).** New ones: Top_Gaps (top opportunities), Country_View (4: top exports, top imports, top buyers and top suppliers of the chosen country), Explain_Score (points per criterion), Country_Needs (the country against the median, median = 100), Settings (2: weights, access-tier scores), Value_Chains, Countries and Agreements (one each), Quality_Safety (2).

**New: quality management and health and safety (Quality_Safety tab).**
- **ISO certificates per million people:** ISO 9001 (quality management), ISO 14001 (environmental management), ISO 45001 (occupational health and safety). Source: the ISO Survey of certifications. The ISO website refuses automated downloads, so you paste the Survey's Excel sheet into **Paste_Data** and run **2g. Import pasted data**.
- **Health and safety, from ILOSTAT (the International Labour Organization's statistics):** fatal and non-fatal occupational injuries per 100,000 workers (lower is better) and labour inspectors per 10,000 employed. Menu **2f** downloads them with population for every country. Values that look out of line (for example South Africa's non-fatal injury rate) are flagged in a note.
- Pick an indicator and a country: a ranking chart, a comparison against the medians, and **Facts for a post** built only from the data.

**World Bank downloads.** The World Bank's firewall now refuses requests for several countries at once and some "all countries" requests. The tool asks for all countries first, then falls back to one country at a time, and says so in the status. Governance now uses the World Bank's new **governance score, 0 to 100** (codes GOV_WGI_RL.SC and so on); the old percentile ranks no longer exist. If the World Bank refuses the governance download, the existing data stays, and Settings tells you to paste the WGI dataset into Paste_Data and run 2g.

## Charts: one standard for all charts (version 4.1)

Every chart is drawn by one helper in `Code.gs`, so they all follow the same five rules:

1. **Finished title and subtitle.**
   - The title names the metric, the unit and the exact year, for example "Top 12 countries by estimated value lost, USD per year, 2023".
   - The subtitle reads "Source: UN Comtrade | Chart by Murdock Emisembe": one line, never more than 70 characters. While sample data is loaded it says "Source: SAMPLE data".
   - The live country charts name the chosen country in the title. They redraw within a few seconds when you change the picker.
2. **Data labels** sit at the outside end of every bar, in dark text, formatted as $B, $M, % or a plain number.
3. **Legend:** hidden when there is one series; at the top, with short names, when there are several.
4. **Axes:** start at zero, with at least 25% headroom above the largest bar so no label is cut, and faint white gridlines.
5. **Order and colour:** bars are sorted largest first, except natural orders (score bands, the six indicators). The palette is muted blue, teal and slate; amber marks the key takeaway, such as value lost or the chosen country. There is no bright red.

**Room for labels:** long rankings show the top 12. Value-chain names are shortened to 32 characters without "…". The label margin and the chart height grow with the labels and the number of bars.

**Your name on the charts:** type it in **Settings → Chart credit (your name)**, up to 20 characters. The subtitles update within about 20 seconds; if a message says some still show the old name, run **Apply chart credit to all charts**. Health_Check flags a name that is too long.

| Tab | Charts |
|---|---|
| Dashboard | 2: untapped gap by sector; share of each country's exports going to the region (all countries, sorted) |
| Charts | 6: exports by sector (pie), top 12 exporters, share staying by sub-region, top 12 opportunities (live), market-access tiers (pie), score bands (live) |
| Value_Addition | 3: top 12 countries by value lost, top 12 chains by processing share, top 12 chains by value lost |
| Value_Lost_Charts | 7: two live charts for the chosen country, raw vs processed top 12, value lost by sector (pie), by sub-region, round trip top 12, readiness vs value lost (scatter) |
| Governance | 2: ranking with the chosen country marked "(chosen)"; the country's six indicators against the median |
| Governance_Compare | 1: up to five countries or regions on the six indicators |
| Quality_Safety | 2: ranking for the chosen indicator; the chosen country against the medians |
| Economy | 2: ranking for the chosen indicator (room below zero for negative values); the chosen country against the medians |
| Top_Gaps, Explain_Score, Country_Needs | 1 each |
| Country_View | 4: the chosen country's top exports, imports, buyers and suppliers |
| Settings | 2: criterion weights; access-tier scores |
| Value_Chains, Countries, Agreements | 1 each |

## Governance: every country in the world (version 4.1)

These tabs are for comparisons with a quality, compliance or due-diligence angle, for example in LinkedIn posts.

- **Data:** menu **2e** downloads the World Bank's six Worldwide Governance Indicators (WGI) for every country in the world. It's free and needs no key. It runs automatically after 2b and 2d too. The indicators are rule of law, regulatory quality, government effectiveness, control of corruption, voice and accountability, and political stability. Each is shown as the World Bank's governance score, 0 to 100 (higher is better).
- **Continents:** the comparison uses the World Bank's own regions (for example East Asia & Pacific, Latin America & Caribbean, Sub-Saharan Africa). They are the closest official grouping to continents.
- **Governance tab:** pick an indicator, a country, and where to compare it: this workbook's region, a World Bank region, or the whole world. You get a ranking chart with the country marked "(chosen)", the country's profile against the median, and **Facts for a post**. Those are plain sentences built only from the data, plus a source line to copy and a "quality angle" discussion prompt that is clearly marked as not data.
- **Governance_Compare tab:** up to five countries or regions side by side. Regions show their median country, so a large and a small region compare fairly. It also gets its own facts for a post: the highest, the lowest and the gap on each indicator.
- **Sample data:** in sample mode the governance tabs cover the 96 countries in the code (Europe and Africa), clearly marked SAMPLE. The facts box says in red not to post them.

## Europe

### Countries (42)
- **EU-27:** Austria, Belgium, Bulgaria, Croatia, Cyprus, Czechia, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden
- **EFTA (European Free Trade Association):** Iceland, Liechtenstein, Norway, Switzerland
- **United Kingdom**
- **Western Balkans:** Albania, Bosnia and Herzegovina, Kosovo, Montenegro, North Macedonia, Serbia
- **Eastern neighbours & Türkiye:** Ukraine, Moldova, Belarus, Türkiye

Sub-regions (policy groups, editable): EU North, EU West, EU South, EU Central & East, EFTA & UK, Western Balkans, Eastern neighbours & Türkiye.

### Market-access tiers (scores editable on Settings)

| Tier | Default | Example |
|---|---|---|
| EU single market | 1.0 | Germany → France |
| EEA (European Economic Area) / EFTA, including the EU–Switzerland agreements | 0.9 | Norway → Germany, Switzerland → Italy |
| EU–Türkiye customs union | 0.8 | Türkiye → Germany |
| Free trade agreement | 0.6 | EU–UK TCA, DCFTAs with Ukraine and Moldova, SAAs with the Western Balkans, CEFTA, EFTA / UK / Türkiye FTAs |
| Other | 0.3 | Belarus → Poland (EU sanctions; consider a lower score) |

Abbreviations: TCA = Trade and Cooperation Agreement; DCFTA = Deep and Comprehensive Free Trade Area; SAA = Stabilisation and Association Agreement; CEFTA = Central European Free Trade Agreement; FTA = free trade agreement.

### Value chains (25). The multipliers are ASSUMPTIONS: replace them with study values.

| Chain | Raw HS4 | Semi-processed HS4 | Processed HS4 | Multiplier |
|---|---|---|---|---|
| Iron ore & scrap → iron & steel | 2601, 7204 | 7201, 7203, 7206, 7207 | 7208, 7209, 7210, 7213, 7214, 7216, 7306, 7308 | 2.0 |
| Bauxite, alumina & scrap → aluminium | 2606, 7602 | 2818, 7601 | 7604, 7606, 7607, 7610, 7616 | 3.0 |
| Copper ore & scrap → wire & cable | 2603, 7404 | 7402, 7403 | 7408, 7409, 7411, 8544 | 1.3 |
| Nickel ore → ferro-nickel & stainless steel | 2604 | 7202, 7502 | 7219, 7220, 7222 | 2.0 |
| Zinc & lead ores → refined metal & products | 2607, 2608 | 7801, 7901 | 7804, 7905, 7907 | 1.8 |
| Lithium & rare earths → battery materials & magnets | 2530 | 2805, 2825, 2836, 2846 | 8505, 8507 | 3.0 |
| Crude oil → refined fuels | 2709 | – | 2710 | 1.3 |
| Natural gas → ammonia & fertiliser | 2711 | 2814 | 3102, 3105 | 1.6 |
| Basic petrochemicals → polymers → plastic products | 2901, 2902 | 3901–3904 | 3917, 3920, 3923, 3926 | 2.0 |
| Silica sand & quartz → glass & glass fibre | 2505, 2506 | 2804, 7001 | 7005, 7007, 7010, 7019 | 3.0 |
| Limestone & clay → cement & ceramics | 2507, 2508, 2521 | 2523 | 6810, 6907, 6910 | 2.5 |
| Marble & granite blocks → worked stone | 2515, 2516 | – | 6802 | 3.0 |
| Logs → sawn wood, panels & furniture | 4403 | 4407, 4408, 4410, 4411, 4412 | 4418, 9403 | 2.5 |
| Wood chips & recovered paper → pulp, paper & packaging | 4401, 4707 | 4703, 4704, 4705 | 4802, 4804, 4810, 4818, 4819 | 2.0 |
| Wheat → flour, pasta & bakery | 1001 | 1101, 1103 | 1902, 1905 | 1.6 |
| Barley & hops → malt & beer | 1003, 1210 | 1107 | 2203 | 3.0 |
| Oilseeds (sunflower, rapeseed) → vegetable oils | 1205, 1206 | – | 1512, 1514, 1517 | 1.6 |
| Milk → cheese & dairy products | 0401 | 0402, 0405 | 0403, 0406, 1901 | 2.5 |
| Live animals → meat & meat products | 0102, 0103, 0104 | 0201–0204 | 1601, 1602 | 1.8 |
| Whole fish → fillets, smoked & canned fish | 0302, 0303 | 0304 | 0305, 1604 | 1.7 |
| Grapes → wine | 0806 | – | 2204 | 3.0 |
| Fruit & vegetables → juices, preserves, frozen fries & tomato paste | 0701, 0702, 0805, 0808, 0809 | 1105 | 2002, 2004, 2007, 2008, 2009 | 2.0 |
| Raw hides & skins → leather & footwear | 4101–4103 | 4104–4107 | 4202, 4203, 6403, 6405 | 3.0 |
| Wool, cotton & flax → yarn, fabric & clothing | 5101, 5201, 5301 | 5105, 5112, 5205, 5208, 5209, 5306, 5309 | 6104, 6109, 6110, 6203, 6204, 6302 | 3.0 |
| Tobacco leaf → cigarettes | 2401 | – | 2402 | 2.5 |

### Readiness indicators for Europe (World Bank)

Electricity access is close to 100% everywhere in Europe, so for Europe it is replaced by energy intensity, where lower is better. Tertiary education replaces secondary school, and R&D (research and development) spending is added.

The other indicators are unchanged: manufacturing, manufactured exports, LPI (Logistics Performance Index), private credit and internet use.

## Checked against official lists

- **UN Comtrade codes:** all 96 countries in the code were checked against UN Comtrade's own reporter list (Reporters.json). The ones that differ from UN M49 are France 251, Norway 579, Switzerland 757 (includes Liechtenstein) and Italy 380. Liechtenstein and Kosovo are not in the list, so the fetch skips them and names them in the data status. Kosovo's trade still shows up through its partners' reports.
- **ILOSTAT series** SDG_F881_SEX_MIG_RT_A (fatal injuries, 110 countries), SDG_N881_SEX_MIG_RT_A (non-fatal, 109) and LAI_INDE_NOC_RT_A (labour inspectors, 86) were downloaded and read with the same parser the workbook uses.

## Please verify (I could not check these from here)

1. **ISO Survey layout.** The ISO website refused downloads from here, so the paste-in import was tested on a sheet shaped like the published Survey (country column plus a certificates column). If 2g says it found no country or count column, check the heading row is included.
2. **Kosovo uses `XKX`.** This is the World Bank and EU code, not an official ISO code. It has no UN M49 code.
3. **Agreement details marked "verify" on the Agreements tab:**
   - EFTA–Moldova FTA (recent)
   - UK agreements with Bosnia and Herzegovina and Montenegro (not listed)
   - Türkiye–Ukraine FTA (signed 2022; treated as not in force)
   - Ukraine–Moldova and Ukraine–Montenegro / North Macedonia FTAs
   - the CIS FTA (Commonwealth of Independent States Free Trade Area), which Moldova is leaving
   - the new EU–Switzerland package
4. **World Bank series:** `EG.EGY.PRIM.PP.KD` (energy intensity) and `GB.XPD.RSDV.GD.ZS` (R&D). Check the "Data years" column after menu 2d; some series lag several years.
5. **Capitals and coordinates** are to two decimal places and are only used for distances.
6. **World Bank governance codes** `GOV_WGI_RL.SC`, `GOV_WGI_RQ.SC`, `GOV_WGI_GE.SC`, `GOV_WGI_CC.SC`, `GOV_WGI_VA.SC` and `GOV_WGI_PV.SC` (governance score 0 to 100), requested from source 3 (WGI). The World Bank's firewall refused these downloads from the test machine, so the governance download has not been seen working against the real service. If one comes back empty, the governance status on Settings names it. The World Bank has renamed some of its regions in recent years; the tool uses whatever names the download returns.
7. **Sample-data shape** (country size, specialisation, who produces and processes each chain) is a rough guess, used only to make the SAMPLE data look plausible. It is never shown as a statistic.

## Adding a region (ASEAN, Latin America & Caribbean, the Gulf/GCC, South Asia, Central Asia…)

1. In `Code.gs`, copy the whole `EUROPE: { … },` block inside `REGIONS` and give it a new key, for example `ASEAN: { … },`.
2. Replace its contents:
   - name and wording
   - countries (ISO3, UN M49, UN Comtrade code, capital, coordinates, landlocked, groups)
   - access tiers and agreements
   - about 25 value chains with HS4 codes and assumed multipliers
   - optional World Bank indicators
   - sample shape, default picks, and the short texts
   The comment above `REGIONS` explains every field.
3. Paste the code into the sheet, then **Switch region** and type the new key.
4. Run **Run full audit**. `Code.gs` itself checks the new region and lists any problem on Health_Check:
   - duplicate or badly formed country codes, and missing capital coordinates
   - agreements with an unknown tier, or sides that are not a country or group
   - invalid HS4 codes, multipliers below 1, and unknown needs
   - sample lists or default picks that name an unlisted country

   The same check also covers any edits you make later on the Countries, Agreements and Value_Chains tabs.
5. Optional, for developers: `node region-trade-scorecard/test/run.js` runs the same checks and every menu flow on a computer.

No other code needs to change.

## How it was tested

`node --check` passes. A static check confirms that `Code.gs` is self-contained:
- 276 functions, none defined twice
- every helper and every menu item points to a function in the same file
- no libraries, HTML files or other services beyond Sheets, Properties, Triggers, UrlFetch and Utilities

The suite `test/run.js` runs **2,129 checks, all passing**:

```
node region-trade-scorecard/test/run.js path/to/africa-trade-scorecard/Code.gs
```

The optional path is the old Africa v3.2 `Code.gs`. It enables the comparison and upgrade tests.

**The mock** (`test/mock.js`) stands in for SpreadsheetApp, PropertiesService, ScriptApp, UrlFetchApp, Utilities, Session and Charts. Every object allows only methods that exist in the real Apps Script API, so a call to an invented method fails the test. The list of methods actually used is printed at the end of the run.

**Every menu flow was run:**
- Quick start
- Compute
- Refresh (SAMPLE, COMTRADE and own-data sources)
- Monthly auto-refresh ON / OFF, and the trigger handler run without a user interface
- Update workbook
- Clear data
- UN Comtrade fetch with fake API responses, resuming in background chunks (took 10 runs)
- Stop fetch, and a rejected API key
- World Bank fetch with fake responses
- Full audit, including a deliberately broken agreement and value chain, which the audit reports and then clears
- Reset
- Switch region: Europe → Africa → Europe, and an unknown region name is refused
- World Bank downloads through a fake firewall that refuses multi-country requests, with the one-country-at-a-time fallback
- ILOSTAT safety download, the ISO and WGI paste-in imports, and a refused governance download that keeps the old data
- Economy: every one of the 30 indicators drawn with its own explanation; no-data, SAMPLE, missing-value, mixed-years and IMF-estimate situations; the 2h download (IMF, World Bank through the firewall, ILOSTAT, UNDP), forecasts and aggregates ignored, Kosovo matched, a failed IMF download named in the status while old values are kept
- History: Economy_History and AI_Jobs_History hold one column per year for the last 10 years up to last year; IMF, World Bank, ILO and UNDP each give several years; forecasts never stored; the latest value equals its year in the history; section 3 names gaps, a latest year older than last year and a one-year series; SAMPLE data gets no invented history; a failed download keeps the stored history
- UNDP: an old link on Settings is replaced by the newest report on the UNDP page; with the page down, the usual address pattern still finds a report
- AI and jobs: every measure drawn with its own explanation and five charts; the six exposure groups add up to 100%; forecast years ignored; Kosovo matched; unreliable ILO years noted; a country with no ILO data explained; the wording never says "not exposed" or "jobs lost" as a fact
- World Bank governance download for every country, with aggregates such as "World" and "European Union" left out
- Picker changes: the live value-lost charts, the Governance charts and the comparison chart redraw and name the new choice
- Chart credit: every subtitle ends "Chart by <name>" and stays within 70 characters, even with a very long name

**Timing (against "Exceeded maximum execution time"):** the mock charges simulated time for every Apps Script call. Charts, sheet inserts and downloads cost the most, and big reads and writes cost more per cell. It is calibrated so the old one-run Africa v3.2 Quick start takes about 407 seconds, past Google's 360-second limit, as it did in a real sheet. With the same costs:

| Action | Runs | Longest run |
|---|---|---|
| Quick start | 5 | 146 s |
| Update workbook | 5 | 151 s |
| Compute | 2 | 161 s |
| Switch region | 2 | 153 s |
| Economic indicators download (2h, with 10-year history) | 2 | 220 s |
| AI and jobs download (2i, with 10-year history) | 1 | 102 s |
| Update from Africa v3.2 | 4 | under 5 minutes |

The picker redraws take 3–24 s (Economy 6–8 s; AI and jobs 9–15 s, or 20–24 s when the comparison region changes, the slowest because up to six charts move) and the credit update 12 s. A chart whose title, ranges and options have not changed is not redrawn (Sheets refreshes its numbers by itself). Since version 4.5 the mock no longer charges for its own internal sheet look-ups, so all times are a little lower than before, all under the 30-second simple-trigger limit. The test fails if any run passes 5 minutes, or any redraw passes 25 seconds. These are estimates: only a real sheet gives exact times.

**Chart rules:** every one of the 42 charts is read back and checked against all five rules, in Europe, in Africa, with real-shaped data and after picker changes:
- title with year and unit, and no template text
- subtitle format and length
- labels, legend and zero baseline
- headroom of at least 15%
- no fixed plot area, no zero-count gridlines and no stacking (the causes of blank charts), largest first (smallest first where lower is better), no bright red
- label margin and height that fit the labels

**Europe checks:**
- all five access tiers occur
- spot checks: Germany → France = EU single market, Norway → Germany = EEA / EFTA, Türkiye → Germany = EU–Türkiye customs union, UK → France = FTA, Belarus → Poland = Other
- France, Norway and Switzerland are fetched with their Comtrade codes
- no Africa wording anywhere
- no emojis
- no unfilled placeholders
- every abbreviation used appears in the abbreviations list

**Africa checks:**
- On the same sample data, the new code gives Scorecard and VA_Scorecard values identical to v3.2.
- Only some Market access labels differ, and only in wording or order (for example "REC: COMESA/AMU" instead of "REC: AMU/COMESA").

**Update from an older version:**
- An Africa v3.2 workbook, updated with the new code, stays Africa.
- It keeps Raw_Trade, Raw_HS4, Enablers, the API key, edited weights and an edited membership.
- Its old access scores move to the new tiers, and the capital names are added.

**Formulas:**
- every formula has balanced brackets and quotes
- it refers only to existing tabs and named ranges
- it uses only real Google Sheets functions

### Formulas calculated with a real spreadsheet engine
`test/evaluate.js` builds the workbook, loads every tab into HyperFormula (an open-source spreadsheet engine) and calculates the formulas:

```
npm install hyperformula
node region-trade-scorecard/test/evaluate.js EUROPE   (or AFRICA)
```

It calculates 371 of the 447 formulas in a Europe workbook (392 of 468 in Africa), all with no errors: 109 checks pass for Europe and 107 for Africa.

**What it confirms:**
- **Health_Check:** every live check says OK. The only "need attention" lines are the intended SAMPLE-data warnings (trade, enablers, governance, quality and safety).
- **NOW SHOWING lines** calculate, for example "Germany (DEU) — 326 data rows for 2023" and "Netherlands → Germany · Electrical equipment — score 90.5, rank 1 of 20000".
- **Explain_Score** points add up to the Scorecard score.
- **Scores:** the composite and value-addition scores equal the weighted averages, and changing a weight on Settings recalculates them.
- **Country_Needs:** the GAP flags follow the higher-is-better and lower-is-better rules.
- **Governance:** the NOW SHOWING line calculates, for example "Rule of law · Germany · compared within Europe — governance score 81 of 100".
- **Charts:** all 42 charts point at a data range with a header and data.

**Not calculated here:** the other 76 formulas use Google-only functions (QUERY, SORT, ARRAY_CONSTRAIN, SPARKLINE, COUNTUNIQUE, TEXTJOIN), and HyperFormula has no QUERY, SORT or SPARKLINE. Those 76 were checked for spelling, brackets, tabs and named ranges only. This is why the Top_Gaps NOW SHOWING line reads "no opportunities" in this test: its ranked list is built by SORT and FILTER. It needs a look in Sheets.

### What only a real Google Sheet can confirm
- **That the blank-chart fix works in your sheet.** The fix copies the one proven in the Africa version, but only a real sheet shows the bars.
- **How the charts look,** and **the automatic redraw** when you change a picker. Google runs that as a simple trigger, which the test calls directly.
- **The 76 formulas that use Google-only functions:** the Top_Gaps list, the Country_View top-10 tables, the live chart tables, and the sparkline bars.
- **Download times and limits in Apps Script** for the economy download (the parsing was checked against the real services, from a computer),
- **Real UN Comtrade, World Bank and ILOSTAT responses,** whether the World Bank firewall lets your sheet's governance download through, the real ISO Survey sheet layout, including the Comtrade codes above and the API rate limits.
- **Appearance:** the look of charts, column widths, and the − / + grouping of the blue boxes.
- **Authorisation prompts and time-driven triggers** actually firing.
- **Simple-trigger behaviour.** The menu name is read from document properties when the sheet opens. If that is blocked, the menu falls back to the default region's name until you run any menu item.
