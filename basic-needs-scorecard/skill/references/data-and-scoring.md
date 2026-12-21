# Data sources and scoring

## Contents
1. UN Comtrade (trade flows)
2. World Bank WDI (country indicators)
3. Sample data
4. Trade-gap composite index
5. Value addition
6. Market for finished products
7. What is Africa-specific in the example

## 1. UN Comtrade API v1

- Endpoint: `https://comtradeapi.un.org/data/v1/get/C/A/HS?<query>`, header `Ocp-Apim-Subscription-Key: <key>`.
  Free key: comtradedeveloper.un.org → Products → subscribe to "comtrade - v1" → copy the primary key into
  Settings. The free plan limits calls per day; keep requests large and few.
- Query used per reporter: `reporterCode` (UN M49 numeric code; EU = 97), `period=YEAR,YEAR-1`,
  `partnerCode=0,<partner M49 list>` (0 = world), `partner2Code=0`, `flowCode=M,X`, `cmdCode=AG2` (all
  2-digit chapters) or an explicit HS4 list, `customsCode=C00`, `motCode=0`, `maxRecords=100000`,
  `includeDesc=false`. Filter the answer again on those totals codes; keep `primaryValue > 0`.
- `comtradeGet_` retries 4 times with growing pauses; a 401/403 means the key was rejected (stop).
  Pause ~1.2 s between calls.
- One country per step, cursor in DocumentProperties, ~4-minute run budget, continuation trigger in 1 minute,
  safety-net trigger in 8 minutes. A failing country is recorded ("AGO (error: …)") and skipped; three
  failures in a row or a rejected key stop the fetch and keep what was loaded. When the cursor reaches the
  end: write the status listing countries that did not report, fetch the World Bank indicators, compute.
- Many African countries report late or not at all; partner (mirror) data from importers fills some gaps.
  Say this in the Methodology and Data_Sources tabs.

## 2. World Bank WDI

- `https://api.worldbank.org/v2/country/{ISO3;ISO3;…}/indicator/{ID}?format=json&mrnev=1&per_page=1000`
  (free, no key; `mrnev=1` = latest non-empty value per country). One call per indicator for all countries.
- The answer is `[meta, rows]`. If `rows` is missing or empty, or `meta.message` is set, throw a clear error
  and keep the existing data. Do not load blanks as if they were real.
- Indicators used: electricity access (EG.ELC.ACCS.ZS), manufacturing % of GDP (NV.IND.MANF.ZS), manufactured
  exports % (TX.VAL.MANF.ZS.UN), Logistics Performance Index (LP.LPI.OVRL.XQ), secondary enrolment
  (SE.SEC.ENRR), private credit % of GDP (FS.AST.PRVT.GD.ZS), internet use (IT.NET.USER.ZS). For labour:
  SL.TLF.TOTL.IN (labour force), SL.UEM.TOTL.ZS (unemployment), SL.UEM.1524.ZS (youth unemployment); higher
  unemployment means more workers available, so do not flag it as a gap.
- A benchmark group (the 27 EU countries) is fetched in the same calls and stored to the right of the main
  table, so its median never mixes into the main group's median.

## 3. Sample data

Seeded random generators (`mulberry32_`) with a realistic shape: bigger economies trade more, neighbours
trade more, producers of a raw material export it. Label every sample value SAMPLE (status params, Health_Check
= CHECK, Data_Sources). Sample benchmark values use a separate seed so adding them does not change the others.

## 4. Trade-gap composite index

For exporter A, importer B, product p (A exports p to the world, B imports p from the world):
`untapped gap = min(B's world imports of p, A's world exports of p) − current A→B trade`.

| Criterion | Default weight | Scaling 0–1 |
|---|---|---|
| Demand | 20 | log10(1+x), min-max |
| Supply capacity | 15 | log10(1+x), min-max |
| Untapped gap | 25 | log10(1+x), min-max |
| Market access | 15 | customs union 1.0 · same regional bloc 0.8 · both in AfCFTA 0.6 · other 0.3 (Settings) |
| Proximity | 10 | 1 − (distance − min)/(max − min), great-circle between capitals; × 0.85 if landlocked; 0.5 if coordinates missing |
| Demand growth | 5 | importer growth vs previous year, clamped −50%…+100%, then scaled |
| Competitiveness | 10 | RCA vs the region as reference; RCA/(1+RCA) |

Composite = weighted average × 100, a live sheet formula. Keep the top `P_MAX_ROWS` by gap (20,000 default).

## 5. Value addition

Per country and value chain (raw → semi-processed → processed HS4 codes, editable on Value_Chains):
- processing share = (semi + processed exports) ÷ all exports in the chain;
- value lost (estimate) = raw × (multiplier − 1) + semi × (multiplier − 1) ÷ 2 (multipliers are assumptions);
- round-trip imports = processed goods bought back while the raw material is exported;
- score (0–100), 5 weighted criteria: value at stake 30, raw base 20, processing gap 15, market for processed
  goods 15, readiness 20 (enablers the chain needs vs the group median);
- needs flagged where the country is below the median on an indicator the chain needs.

## 6. Market for finished products

`estimated revenue = home imports × P_SH_HOME + region's imports from outside the region × P_SH_AF + outside
markets' imports × P_SH_EXT` (defaults 25%, 10%, 1%, live formula). Trade values show what buyers pay, not
profit; each country's estimate assumes it alone wins those shares, so totals across countries are not added.

## 7. What is Africa-specific in the example

Swap these for a new region: `COUNTRIES` (ISO3, M49, name, region, capital lat/lon, landlocked, customs unions,
regional blocs, AfCFTA flag), access tiers and their labels, `MARKETS` (outside markets and their M49 codes),
benchmark group (EU27), value chains relevant to the region, equipment and suppliers lists, sample-data size
tables, all help texts that say "Africa"/"African median". Everything else (menu, build, update, banners,
pickers, Health_Check, tests) carries over unchanged.

## 8. Lessons from the Basic Needs Scorecard

- **Targets from other regions: compute real medians, then turn gaps into businesses.** One extra World Bank call per
  indicator (`country/all/indicator/CODE?mrnev=1`) gives every country's newest value; Our World in Data files already
  hold all countries. Compute the median of fixed country lists per region yourself (World Bank region aggregates are
  weighted averages, and the World Bank moved Pakistan and Afghanistan out of South Asia in 2025), drop group codes (WLD,
  SSF, OWID_...). Keep a playbook per indicator: whether higher or lower is better for people (this is NOT the scoring
  direction: low water access scores high for a water business), how the gap is usually closed, which businesses close
  it, and how to size it (gap x population = people; kg per person x population = tonnes). Separate gaps that are
  markets from gaps with no product to sell (governance, inflation). Let the user pick the target region on the page and
  in Settings; default to a realistic peer (South Asia), not Europe.
- **Adding a business must not break old Weights tabs.** Read weight columns by business name from the header row,
  and give a business without a column its default weights; otherwise old tabs read the notes column as weights.
- **Trade ladders (raw to finished): fill the gaps with mirror data, and keep the estimate careful.** Many African
  countries never report exports (Guinea, Libya, Algeria, Sudan...). Find the countries with no export row for a year,
  then ask UN Comtrade what everyone imported from them (`flowCode=M&partnerCode=<list>`, no reporterCode), mark those
  rows (Source = buyers, `*` on the page, one sentence that they include freight). Buyers often report wrong weights
  (one buyer gave Guinea's bauxite $0.46/kg instead of $0.06): drop a buyer's weight, not its value, when its price is
  over 3 times above or below the middle price of the other buyers. When a row's weight covers only part of its value,
  store the price per kg and sum price x weight; value / weight gives nonsense. Make the merge undoable (undo, then
  merge again) so a refresh, or a failed buyer download that keeps last month's figures, never counts them twice.
  For "value lost", cap the gain: if a country's raw price is below the world price, lower the yield in proportion
  (cheaper raw usually means lower grade). Say it is a ceiling: processing costs are not taken off.
- **Store codes as text.** A sheet cell turns "090111" (coffee) into the number 90111. Write "HS 090111" and strip
  the prefix when reading.
- **A document property holds at most 9 KB.** Keep job steps tiny (`{year, part}`, not code lists) and save errors in
  their own property. Test that every property stays under 9 KB after a total network failure.
- **World Bank `country/all` with a date range can fail for weeks** (HTML 5xx). `mrnev=1&per_page=1000` (newest value
  of each country) kept working. Give each figure an age limit, or a 2015 value is shown as current.
- **IMF DataMapper** (`/external/datamapper/api/v1/NGDP_RPCH`) holds every country plus regions (AFQ, SSQ, SAQ...):
  keep only codes in its `/countries` list. One retry only: a slow server must not stall the whole job.
- **New or used from trade data: compare with the seller's own export price.** Trade figures never say "used". Fetch
  each seller's exports of the same code to the whole world (one call, all reporters) and take its value per unit as
  its usual price; a car bought at under half of that is likely used (Japan exports cars at about $21,000, Kenya pays
  about $5,600 for them). Without that price, fall back to a fixed line ($10,000 a car). Count units where reported,
  else estimate from the weight (1,350 kg a car) and say "about". Brands are a hint per seller country, never data.
- **Recycling value from world scrap prices.** Ask Comtrade for the exports of all reporters (no reporterCode) of the
  scrap codes (7204 steel, 7602 aluminium, 7404 copper, 4004 rubber, 7801 lead, 7110 platinum metals), keep a world
  row (value and kg summed), and value a product as kg of each material x world price per kg. State the assumption
  (one car scrapped for each car bought) and that it is the value before costs.
- **A page of ideas and assumptions.** Read every other data tab ONCE, then apply rules per country (mostly
  imported food, the biggest gaps, raw exports with value lost, used-car share, recycling value, growth, skills below
  the region, risk flags). Each idea carries: the numbers behind it, its size a year, the assumption it rests on, what
  to check first, and the page with the detail. Put the numeric assumptions in named constants and print them on the
  page. Only size an idea in money when the price is the price of the same thing (a dairy basket price per kg times
  tonnes of liquid milk gave $18bn for DR Congo: wrong); otherwise give tonnes or people. Rank all countries' sized
  ideas for a continent list, compute each country once per draw, and say it is a hypothesis, not advice.
- **Countries that report nothing (cars).** For imports, ask the sellers what they exported to the missing
  countries (`flowCode=X&partnerCode=<list>`, no reporterCode), mark the rows (Source = sellers, `*` on the page),
  and ignore those rows as soon as the country reports itself.
- **The 500-row limit of the free Comtrade preview.** A query for many reporters, partners or codes can come back
  with exactly 500 rows: split it (reporters first, then partners, then codes) and ask again; never treat 500 rows
  as complete. Wait about 1.2 s between calls.
- **World Bank skills figures** (`NV.IND.MANF.ZS`, `NV.MNF.TECH.ZS.UN`, `TX.VAL.MANF.ZS.UN`, `TX.VAL.TECH.MF.ZS`,
  `SL.IND.EMPL.ZS`, `SE.TER.ENRR`, `SE.SEC.ENRL.VO.ZS`, `SP.POP.SCIE.RD.P6`, `GB.XPD.RSDV.GD.ZS`): one `mrnev=1`
  call each gives the newest value of every country. Research figures are old or missing for half of Africa:
  show the year next to every value and compare with medians, not averages.
- **Economic indicators against continents and rich countries.** IMF DataMapper files
  (`/api/v1/NGDP_RPCH`, `NGDPDPC`, `PCPIPCH`, `GGXWDG_NGDP`, `BCA_NGDPD`; about 100 KB each) hold 1980 to five years
  ahead for every country: history and forecasts in one call. World Bank history for every country is one call per
  figure: `country/all/indicator/<code>?format=json&date=1995:<this year>&per_page=20000` (about 1.6 MB; it once
  answered with an HTML page, so parse, and ask once more if the parse fails). Groups come from
  `api.worldbank.org/v2/country?format=json&per_page=400` (`region.id`, `incomeLevel.id`; skip
  `region.value == "Aggregates"`), with a built-in copy as fallback. Keep African countries out of the Middle East,
  and put Afghanistan and Pakistan back in South Asia (the World Bank moved them in 2025). Compute medians once at
  download time (per year: only when at least half of the group's reporting countries have the year; newest: the
  median of each member's newest value) and store one row per country or group and figure. Consumer confidence and
  PMI are not measured in most of Africa: say so and use foreign currency reserves (months of imports) instead.
  Read unemployment next to vulnerable work (`SL.EMP.VULN.ZS`). Exchange rates are not comparable between
  countries: compare the share of value lost against the US$ over 5 years.
