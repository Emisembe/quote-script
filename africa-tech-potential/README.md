# The African Tech Opportunity — Google Sheets dashboard

A single Google Apps Script file (`AfricaTechPotential.gs`). It builds a workbook showing what the business models of big Western tech firms could be worth if they were built for Africa, compared using population, internet reach and income.

## Install (2 minutes)
1. Create a new Google Sheet ▸ **Extensions ▸ Apps Script**.
2. Delete the sample code, paste in all of `AfricaTechPotential.gs` and click **Save**.
3. Pick `buildAll` in the function dropdown, click **Run** and approve the permissions prompt.
4. Go back to the sheet. A **🌍 Africa Tech** menu appears the next time you reload it.

## What you get
| Sheet | Contents |
|---|---|
| Dashboard | 6 KPI tiles, 6 insight sentences that update themselves, 6 charts |
| Africa Potential | The model for each company: Conservative / Base / Bull today, Base 2050, market value, "one startup" value, plus African success stories and 8 Africa-first models with no Western twin |
| Global Firms | 33 Western firms across 11 sectors: e-commerce, ads/social, cloud & software, AI, fintech (payments, banking, lending, crypto, remittances, insurance, credit/ID), mobility & freight, media & gaming, property & travel, health/education/work, energy & clean mobility, agritech. Shows their revenue, the African players in each space and an idea to build |
| Population | Africa vs the West (2024 and 2050), population 1950–2100, 21-country comparison |
| Assumptions | Every input. The yellow cells can be edited |
| Read Me | Method, sources and caveats |

## The method
`Africa value = (Western revenue ÷ Western internet users) × Africans online × (African income ÷ Western income) × scenario multiplier`

All figures are rounded public estimates (FY2024 annual reports, UN WPP 2024, ITU, IMF). They show the scale of the opportunity and are not investment advice.

## Chart standards
All 12 charts are built by one helper (`chart_`), so every chart follows the same rules:
1. The title gives the metric, the unit and the exact year. The source and method go in the subtitle, and a copy is written in the cell under each chart (set `CHART_SOURCE_IN_CELL = false` if you see it twice).
2. Data labels are on every series, outside the end of each bar or column, using the number format of the chart-data cells.
3. The legend is hidden for one series. For several series it sits at the top, with short labels.
4. The value axis starts at zero, with no gridlines.
5. Bar charts are sorted descending by the value they show; time and scenario charts keep their natural order. The palette is muted blue, teal and slate, with amber kept as the accent for Africa or the key takeaway.

The company charts show the top 15 (`TOP_N`); the tables keep all 33.

## Tests
`node africa-tech-potential/test/run-tests.js` builds the workbook three times against a strict mock of Google Sheets, evaluates the model's formulas, and checks every chart against the rules above. It cannot render charts, so check how they look in Sheets.
