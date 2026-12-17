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
| Settings | Chart credit name shown on every chart |
| Read Me | Method, sources and caveats |

## The method
`Africa value = (Western revenue ÷ Western internet users) × Africans online × (African income ÷ Western income) × scenario multiplier`

All figures are rounded public estimates (FY2024 annual reports, UN WPP 2024, ITU, IMF). They show the scale of the opportunity and are not investment advice.

## Chart standards
All 12 charts are drawn by one helper (`chart_`), so every chart follows the same rules:
1. **Titles & subtitles:** the title gives the exact metric, unit and period. The subtitle is one short line, `Source: [short source] | Chart by [name]`, never longer than 70 characters (the script drops trailing sources if a long name would push it past). The full method and sources go in the cell under each chart.
2. **Axis headroom:** the value axis maximum is set about 20–25% above the largest value (or stacked total) and rounded to a clean number, so outside-end labels are never cut off.
3. **No collisions:** outside-end data labels in dark text, at most 12 items per ranking chart (`TOP_N`), and chart height grows with the number of rows.
4. **No `…` truncation:** category labels are 24 characters at most, and bar charts reserve a left margin sized to the longest label.
5. **Legend & axes:** no legend for one series; for several, short names at the top. Zero baseline, no gridlines, rankings sorted descending, muted palette with amber as the accent.

### Credit name (Settings tab)
The **Settings** tab holds the chart credit (default: Murdock Emisembe, max 30 characters). Type a new name there and every chart subtitle updates as soon as you press Enter, or use **🌍 Africa Tech ▸ Change chart credit name…**. Settings also shows **Last action** ("Done: … charts") and the code version.

## Menu (🌍 Africa Tech)

| Item | What it does |
|---|---|
| Build / rebuild dashboard | Builds every tab and chart. Keeps your inputs and credit name. |
| Refresh charts | Redraws only the charts, so each axis fits the current numbers. Run it after changing inputs. |
| Change chart credit name… | Asks for a name (max 30 characters) and updates every subtitle. |
| Assumption presets ▸ Cautious / Default / Ambitious | Sets internet reach 2050, income 2050, valuation multiple and market share in one go (asks first), then redraws the charts. |
| Chart style ▸ Simple / Styled / Run chart test | **Simple** (default) draws plain Google charts and always works. **Styled** adds number labels and fitted axes, but some accounts draw it as an empty frame. The chart test adds one option per chart to find the cause. The choice is saved on Settings. |
| Go to ▸ … | Jumps to Dashboard, Africa Potential, Assumptions or Settings. |
| Run health check | Writes a **Health Check** tab: missing tabs, error cells (#DIV/0!, #REF!, #N/A …), named inputs, chart counts and subtitles, with what to do. |
| Reset everything to default numbers | Rebuilds with the default inputs. |
| How the model works | Short explanation of the formula. |

Charts stay blank while a script is running, and cells can briefly show an error such as "DIVIDE parameter 2 cannot be zero" while the Assumptions tab is being rewritten. Wait for the "Done" message.

## Markets tab (country or continent)

Pick a target in the yellow cell **B4**: one of 6 continents, the West, or 40 countries. The card shows people, internet users, income, median age, and what the 33 business models could earn there, compared with Africa. The table compares every continent, and the charts (target vs the West, top 10 models, people 2024 vs 2050, median age, potential by continent) update by themselves when you change the target.

Potential = Western spend per internet user × people online × (local ÷ Western income) × Base multiplier. Africa and the West link to the Assumptions tab, so the Markets numbers match the Africa tab. 2050 online share is estimated as today's share plus 65% of the gap to 95%; the 2050 potential keeps income at the 2024 level.

## Troubleshooting

The **Read Me** tab (titled "Guide") has the full list. In short:
- After pasting new code, **save** (Ctrl+S), reload the sheet, rebuild, and check **Settings ▸ Code version**.
- Charts with only a title: **Chart style ▸ Simple charts** (the default from 1.8).
- Blank charts or a DIVIDE error while "Running script" is on screen are normal; wait for "Done".
- Anything else: **Run health check**.

## Tests
`node africa-tech-potential/test/run-tests.js` builds the workbook three times and refreshes the charts against a strict mock of Google Sheets, evaluates the model's formulas, and checks every chart against the rules above (subtitle length and credit, axis headroom, item count, label length, legend, baseline, palette). It cannot render charts, so check how they look in Sheets.
