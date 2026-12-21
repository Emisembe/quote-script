# What the user sees

The workbook is used by people who did not build it and may present it to others. Each pattern below exists
because a real user asked "how do I know it changed?", "what am I looking at?" or "how do I explain this?".

## Tab types and colours

Blue tabs explain, green tabs show results, orange tabs are inputs, grey tabs hold data. The Guide lists every
tab with its type and purpose. Typical set: Guide, Health_Check, About, Dashboard, Charts, results tabs with
pickers, Scorecard, Settings, Methodology, Glossary, Data_Sources, Refresh_&_Updates, FAQ, input tabs,
data tabs.

## The blue explanation box on every tab

Driven by `TAB_HELP[key] = { title, what: [...], read: [...], say: [...], watch: [...] }` and written by
`writeBanner_`. Labels: WHAT YOU SEE · HOW TO READ IT · SAY IT LIKE THIS (a sentence the user can say when
presenting) · WATCH OUT. Rows 2.. are grouped so the user can hide the box with −. Because the box height
comes from the text, every layout row is derived from it (see architecture.md).

## Pickers and the NOW SHOWING line

Each yellow dropdown cell has:
- step-by-step notes next to it (`steps_`): "Step 1: choose… Step 2: the green NOW SHOWING line confirms it…";
- a note on the cell itself;
- a green NOW SHOWING line (`nowShowing_`) right below: names what was picked, counts what was found
  ("— 9 value chains · total value lost $26,000,000"), and when nothing is found says exactly why
  ("no data for that year", "exports little of the 25 raw materials", "data not loaded yet: run Refresh",
  "European figures not loaded yet: run menu 2d");
- chart legends whose header cell is a formula containing the selected name (`="Value lost: "&$B$12`), so the
  chart visibly changes too. Chart titles are fixed text, so they say "country chosen above (live)".

## Charts

Make every chart with one helper (`chart_(sh, spec)` in `example/Code.gs`) so all charts follow the same rules:
1. Title = metric, exact unit/currency and exact calendar year ("Estimated value lost by value chain, USD per year,
   2023"); never "last year". Subtitle = data source and method notes (`setOption('subtitle', …)` with its own style).
   While sample data is loaded the subtitle says SAMPLE. Redraw charts at Compute so year and source stay current.
2. Data labels on every bar/column series: `series: {i: {dataLabel: 'value', dataLabelPlacement: 'outsideEnd'}}`.
   Never stack bars: Sheets offers no outside label on stacked bars, and inside or centre labels on short bars run
   over the category names (seen in a real screenshot). To show a difference between bars (used or new, Africa or
   not, high risk), write it into the category name: "Japan (used)", "Rwanda (Africa)", "Nigeria (high risk)". Labels take the number format of the source cells, so format chart data cells
   (`[>=1000000000]$#,##0.0,,,"B";[>=1000000]$#,##0.0,,"M";$#,##0`, `0%`, `0`).
3. Legend hidden for one series, at the top with short labels (no units) for several. Live country charts keep a
   one-entry legend because it names the chosen country.
4. Value axis from zero (`viewWindow: {min: 0}`); when some bars are below zero (growth, trade balance), from a
   rounded value below the smallest bar instead,, format 'short', soft gridlines (`count: 3`, light colour), no minor
   gridlines. Scatter charts keep light gridlines and axis titles.
5. Sort bars largest first (write a sorted copy of the data if the visible table is sorted differently), except
   natural orders (score bands, processing stages). Muted colourblind-friendly palette (blue, teal, slate, amber);
   amber marks the key takeaway; no bright red; sequential blues for ordered categories.
6. Line charts with many points (trends over years) get no data labels (they cover the lines), soft gridlines,
   a top legend, the chosen country in amber and medians or targets as dashed lines.
7. Titles short enough not to be cut (about 65 characters on a 620 px chart); notes on method go on the page,
   not in the subtitle. Keep the credit name in a Settings cell (`CHART_CREDIT`) so the user can change it.

Layout fit (from real screenshots):
- **No template text in titles.** A chart title cannot be a formula, so redraw the live charts from an `onEdit` simple trigger when a picker changes (`insertNeedsCharts_`, `insertVlcLiveCharts_`, `insertMarketLiveChart_`). The title then names the chosen country, and the axis fits its values.
- **Subtitle** = `Source: <short source> | Chart by <Settings → P_CREDIT>`, at most 70 characters. When the credit cell changes, `onEdit` rewrites every subtitle with `chart.modify()` and `updateChart`.
- **Headroom:** the value axis `viewWindow.max` is about 10-15% above the largest value (rounded up to a nice number), so the longest outside label still fits.
- **No collisions:** outside-end labels in dark text (`#1F2933`), no stacking, top 12 plus "Other", and height grows with the number of categories.
- **No "…" truncation:** short category names (at most 35 characters), and the bar-chart `chartArea.left` is about 6.5 px per character of the longest label.
- **Test it:** a workflow test reads every chart's options and data, and checks the subtitle format and length, headroom, label margin, category count, label colour and no stacking.

Pies use a labeled legend with percentages. Add a workflow test that reads every chart's options and checks all
five rules (the test mock records chart type, ranges and options).

## Guide, Glossary, FAQ, Methodology, Data_Sources, Refresh_&_Updates

- Guide: steps to start, tab map, a 5-minute presentation script, the abbreviation table (full names),
  the picker table (where you pick → what confirms the change), the code version.
- Glossary: every term in plain words (median, composite index, RCA, value multiplier, target share…).
- Methodology: every formula step by step with a worked example and the limits.
- FAQ: real questions users asked, including errors they saw ("Exceeded maximum execution time — what now?").
- Refresh_&_Updates: how to refresh, auto-refresh, and update the code safely; what is kept.

## Health_Check and the full audit

A live list (`healthChecks_()`): each row = check name, a formula result, a status formula (OK / CHECK / INFO)
and what to do. Include data source (SAMPLE = CHECK), every reference list filled, weights > 0, shares between
0 and 100%, benchmarks loaded, coordinates are numbers, workbook update status, last computed.
"Run full audit" scans every tab for error values, missing tabs, missing named ranges and missing charts,
and lists each problem with the fix.

## Assumptions the user owns

Put judgements (weights, target market shares, value multipliers) in yellow cells on Settings or input tabs,
labelled ASSUMPTION, and explain in the FAQ why they are there: data shows market size, not what a newcomer
would win; the user can test cautious and ambitious scenarios and show exactly what a figure rests on.

## Writing style inside the workbook

Plain sentences, no emojis, full names for abbreviations, numbers formatted (`#,##0`, `0.0%`), money in USD
with the source and year stated. Lists of organisations carry "not an endorsement; verify before contacting".

## A business-ideas page (Basic Needs Scorecard)

When the user asks "what can we conclude from all this data", build a page that turns the other pages into ideas.
Read every data tab once, then apply simple rules per country: the best-scoring businesses, food mostly bought
abroad, the biggest gaps to a target region, raw exports with value lost one step up, a high used-car share
(parts, garages, training), car finance for new cars, recycling value, fast growth or fast population growth,
skills below the region (assembly, training), and cautions (conflict, inflation, currency). Each idea row shows:
the numbers behind it, its size a year (US$ only when the price is the price of the same thing; otherwise tonnes
or people), the ASSUMPTION it rests on, what to check first, and the page with the detail. Add a theme picker, a
list of the biggest ideas across all countries, a count of how many countries each idea fits, the top five ideas
on the country profile, and a sentence that these are hypotheses to test with customers, not advice.

## An economy page (Basic Needs Scorecard)

Ten to twelve figures (growth, income per person, inflation, unemployment and vulnerable work, lending rate,
government debt, trade balance, current account, currency loss, output per worker, reserves). For each: the
country, its year, the IMF forecast, and the median of its own continent, its sub-region, the other continents,
the high-income countries and the G7. A signal per figure (green = better than both the home and the rich-country
median, amber = better than one, red = worse than both; "better" is lower for inflation, debt and the like).
Then a plain reading that puts the figures together ("Growing (4.6% a year), but with mostly informal work,
expensive loans and high government debt. Growth may not reach ordinary people yet."), the businesses each
pattern points to with their assumption (high inflation: small packs; falling currency: import substitution and
export; dear loans: leasing and pay-as-you-go; informal work: services for traders; low reserves or high debt:
cautions), a ranked list of all countries for the chosen figure, and how to read leading, coincident and lagging
figures. Two charts: one bar per group for the chosen figure (category names such as "Kenya (this country)"),
and a line chart since 2000 with the country solid and the medians dashed.
