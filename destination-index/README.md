# African Talent Destination Index (Google Apps Script)

One-file Apps Script that turns an empty Google Sheet into a scoring tool:
is a European country a realistic destination for African professionals?

## Install
1. Create a new Google Sheet.
2. Extensions > Apps Script. Replace the contents of `Code.gs` with [`Code.gs`](Code.gs). Save.
3. Reload the Sheet. Menu **Destination Index** appears.
4. **Destination Index > Build / repair the sheet** (approve permissions the first time).
5. **Destination Index > Open control panel (buttons)** and follow the **Guide** tab.

## Features
- Tabs: Guide, Dashboard, Findings & Advice, Data, Professions, Organisations, Evidence, Weights, Scores, Indicators, Sources, Rubrics, Log.
- Findings & Advice: the answer in plain language (one sentence, what it means, country-by-country advice with a profession selector, editable wording) and two charts.
- Professions: shortage status per profession and country, links to official shortage lists, most-needed ranking on the Dashboard.
- Discrimination, Discrimination Analysis: tracker of 15 real discrimination studies (FRA, meta-analyses, national CV experiments) with per-country analysis, evidence gaps and charts; results can be sent to indicator F3.
- Data Library: extra datasets and indexes (Eurostat, MIPEX, FRA, OECD) added as indicators with one tick.
- Fair scoring: R3 price level is a helper (no double counting), R2 salary scored in EU-average prices, A2 Blue Card threshold as % of average wage (helper H1), S4 African-born population as % of population (helper H2); Indicators columns Use in score / Divide by / Multiply by.
- Charts follow one standard: finished titles with exact years, one-line subtitle "Source: ... | Chart by <name>" (max 70 characters), 25% axis headroom, dark outside-end labels, no stacking, top 12 per chart, short labels without "...", sorted bars, colour-blind-friendly palette.
- Settings tab: chart credit (updates every subtitle at once), bars per chart, axis headroom, status.
- tests/: Node simulator and checks for workflows, charts and scoring (see tests/README.md).
- Policies, Policy Activity, Policy Analysis: tracker of ~20 policies (barrier, effect, stage, strength score), a log of what bodies do, and charts incl. a need-vs-attention gap analysis.
- Organisations: starter list of EU, global and national bodies that shape migration, labour and anti-discrimination policy, with engagement tracking.
- Control-panel sidebar with buttons: build, fetch, refresh, navigate, reset.
- Add your own **source links**: Eurostat (data-browser link, API link or dataset code, with filters
  and optional A - B gap) or any **CSV link** (map the country / value / year columns).
- Add your own **indicators** (pillar + direction) and **countries**; scores update automatically.
- Every fetched value is written to Data with a cell note and logged in Evidence.

## Code updates (menu > Code updates)
Everything is in the single `Code.gs`. To update:
**Destination Index > Code updates > Update code to the latest version.**
It downloads the newest `Code.gs` from this repository, checks it, and opens a window with
*Copy code*, a link to the Apps Script editor, and the paste steps (Ctrl+A, Ctrl+V, Ctrl+S, reload).
Your data is not touched. Optional fully automatic install is described in the Guide tab, section 14.
