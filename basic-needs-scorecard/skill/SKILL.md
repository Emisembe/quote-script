---
name: sheets-scorecard-app
description: Build a self-building Google Sheets app in one Apps Script file — a composite index, scorecard, ranking or multi-criteria decision tool that downloads public data (UN Comtrade, World Bank or similar APIs), scores it with editable weights, and explains every tab to non-technical users — plus a Node test harness that checks every formula with Google Sheets semantics. Use this skill whenever someone wants a Google Sheet / Apps Script tool that ranks, scores or compares countries, products, suppliers, regions or options; a trade, market, value-addition or opportunity analysis in Sheets; a dashboard workbook with pickers, charts and explanations; or to extend, audit, fix or update such a workbook (including "Exceeded maximum execution time", tabs that stopped working, or adapting the Africa Trade Scorecard to Europe or another region) — even if they don't say "Apps Script" or "scorecard".
---

# Self-building Google Sheets scorecard apps

This skill captures how the Africa Trade Gap Scorecard was built: one `Code.gs` file that a user pastes into
Extensions → Apps Script, which then builds 28 tabs, downloads real data, scores it, draws charts, explains
itself, updates itself safely, and audits itself. The finished project is in `example/` — read it for any
pattern below before inventing your own.

The person you build for is often not technical and may not write English as a first language. That shapes
almost every decision: the workbook must explain itself, confirm every action, survive mistakes, and never
lose their data.

## What to read when

| You are about to… | Read |
|---|---|
| Plan or write the code (structure, layout constants, tabs, menu, update/refresh) | `references/architecture.md` |
| Design what the user sees (explanation boxes, pickers, NOW SHOWING, charts, Guide, Health_Check) | `references/ux-patterns.md` |
| Download data (UN Comtrade, World Bank) or write scoring formulas | `references/data-and-scoring.md` |
| Test, audit, or debug "it doesn't work in my sheet" | `references/testing-and-limits.md` |
| See a working implementation of anything | `example/Code.gs` (search for the function names the references give) |

## Workflow

1. **Agree the idea first, in plain words.** Restate what the tool will rank and why, list the tabs you
   propose, and say what each criterion measures. Ask before building; this user likes to confirm
   ("I agree") before work starts. Explain any assumption the user must set (weights, target shares,
   multipliers) and why it is theirs to set, before you build it.
2. **Build in one `Code.gs`.** No HTML sidebars, no libraries, no extra files the user must manage.
   Constants at the top (criteria, weights, parameters, reference lists), then layout, build, data, compute,
   tabs, helpers. Every result tab has a blue explanation box; every picker has a NOW SHOWING line.
3. **Ship sample data.** Quick start must work with no API key: synthetic data with a realistic shape,
   labelled SAMPLE everywhere, so the user sees the whole tool in two minutes.
4. **Test before you hand anything over.** Copy `scripts/mock.js` and `scripts/sheetsim.js` into the
   project's `tests/`, write `workflows.js` (every menu action) and `verify.js` (formula results for every
   picker value), and run both. See `references/testing-and-limits.md`. Report the check count honestly, and
   say plainly that a real Google Sheet is the one thing the tests cannot be.
5. **Deliver.** Commit and push if there is a repo, send the `Code.gs` file, and give the user numbered
   steps: paste, reload, run the menu item, wait for "Done", run the full audit.
6. **Every later change** follows the same loop: small, tested, version number bumped, update path kept
   working (old workbooks must upgrade without losing data).

## Rules that came from real problems

These each cost a round of user frustration on the original project; keep them.

- **Google stops any script after 6 minutes.** Long jobs (build, update, data download) run in steps that save
  their place in DocumentProperties and continue from a time-based trigger, with a safety-net trigger in case
  Google kills a run. Never copy big data tabs out and back in during an update; leave them in place.
  Steps alone are not enough: the Basic Needs Scorecard still hit "Exceeded maximum execution time" in a real
  sheet because single steps were too big and some menus were not jobs. See "Staying inside Google's time
  limits" below; follow all of it.
- **Google counts empty cells** toward the 10 million cell limit. Trim long data tabs to the columns they use.
- **A picker must prove it worked.** A green NOW SHOWING line under every dropdown names the selection and
  counts what was found, or says exactly why nothing was found. Chart legends carry the selected name.
- **Chart headings go inside the chart** (`setOption('title', …)` with one shared title style), with a short
  "how to read it" line in the cell above.
- **No emojis.** Every abbreviation gets its full name in brackets or in the Guide's abbreviation table.
- **Every tab says what it shows, how to read it, a sentence to say when presenting, and what to watch out for.**
- **One failing item must not stop a download**; record it and continue. Stop only on a rejected key or
  several failures in a row, and keep what was loaded.
- **Bad user input must not stop scoring** (text in a number column, a missing coordinate): use a neutral value
  and flag it on Health_Check.
- **Benchmarks are context, not flags.** When adding a comparison (for example a European median next to the
  African one), keep scores and GAP flags on the original basis, and make charts fall back gracefully when
  the benchmark data is missing.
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
- **One chart style, set from code after the data is written.** A `styleChart_(sheet, index, spec)` helper sets:
  a title with the metric, unit and exact year (never "last year"), short enough not to be cut (about 65
  characters on a 620 px chart); a subtitle "Source: <short source> | Chart by <name>" under 70 characters, the name
  from a Settings row (CHART_CREDIT); a value label after every bar (`series.N.dataLabel = 'value'`,
  `dataLabelPlacement = 'outsideEnd'`) with the number format set on the chart's data cells (the labels follow it)
  and the value axis from 0 to about 15% above the biggest bar; no legend for one series, a top legend for several;
  no gridlines; category names of at most 35 characters; a muted colour-blind-friendly palette with one accent.
  Do NOT stack bars to colour some of them: Sheets has no outside label on stacked bars, and inside labels on short
  bars run over the category names. Put the difference in the name instead ("Japan (used)", "Rwanda (Africa)").
  Methodology notes go on the page, not in the subtitle. Line charts keep soft gridlines and no labels. Test each
  rule on every chart's options.
- **Load order.** `make.sh` joins files by name; a top-level `var` in an early file cannot use a `var` from a later
  file at load time (it is still undefined). Use a literal, or read it inside a function.

## Staying inside Google's time limits

The limits: menu items, installable triggers and time triggers get 6 minutes; a simple `onEdit` gets 30
seconds. A real sheet is often slower than you expect (shared Google servers, big sheets, many formulas), so
plan for half of the limit.

- **Every menu item that does more than a few cells is a job.** Build, Update, Recalculate, Reset weights and
  Download all run as staged jobs. Never call compute and draw-all-pages one after the other from a menu.
- **Small steps.** One step = one piece of work that takes well under a minute: creating tabs, page headers for
  6 tabs, settings, weights, pickers and charts, texts, the score calculation, then one step per drawn page,
  then the audit. Downloads: a few countries per step. Keep a `describeStep_` text for each step so the
  progress toast and the log say what is happening.
- **Plan with time estimates.** The runner starts a step only if `elapsed + estimate <= budget` (budget about
  200 seconds). Keep a table of default estimates per step type and remember the slowest time seen for each type
  in the saved job (`job.est`), so later runs plan better. Always do at least one step per run.
- **A failed build step stops the job** (the later steps need it); a failed data step is recorded and the job
  goes on.
- **Batch sheet calls.** Each Range/Sheet call costs a round trip (roughly 50-100 ms, more for merges, charts
  and inserting sheets). Write with one `setValues`, style with `RangeList`, merge consecutive one-row merges
  that span the same columns with one `range.mergeAcross()`, set runs of equal row heights with one
  `setRowHeights`. Count calls, not cells.
- **Edits need an installable trigger.** A picker change that redraws a page can take 10-30 seconds; the simple
  `onEdit` would be killed at 30. During build, create an installable edit trigger (`onEditInstalled`) and save
  the spreadsheet id in a property; the simple `onEdit` returns at once when that property matches, so the
  work runs only once, with 6 minutes.
- **Tests that set times must use the simulated clock** (`ctx.Date.now()`), never Node's real clock: the two drift
  apart as the simulated jobs get longer, and a check like "the job looks stuck" then fails for the wrong reason.
- **Tests must measure time.** The mock has a simulated Google clock: every Range/Sheet/Spreadsheet call adds a
  base cost plus a per-cell cost, UrlFetch, sleep, unzip and CSV parsing add theirs, and `Date.now` reads that
  clock, so the job runner reacts as in Google. The harness wraps every entry point (menus, onOpen, onEdit,
  onEditInstalled, jobContinue, the safety net, auto update), records its time, and the tests FAIL when any
  run passes its limit (30 s for simple onEdit, 6 min for the rest) or any single step passes about 90 s. Print a
  timing report (slowest steps and runs) after each test run and keep a margin: the model is a guess.
- **A test that changes the time budget must restore the real value** (`const real = ctx.JOB_BUDGET_MS` ... restore),
  or every later timing check runs against the wrong budget. Print the steps of the slowest run so an overrun points
  at its cause.
- **Tell the user what to do when it already failed:** paste the new code, save, reload, run "Stop all
  background jobs", then Build (or Update). A half-finished build is safe to run again.

## Talking to the user

Short sentences, no jargon, or explain it once in brackets. Lead with the result ("Fixed. Update now runs in
steps…"), then what changed, then their numbered steps. When they ask for one or two sentences, give exactly
that. When something can only be checked in their real sheet, say so and ask for a screenshot rather than
guessing. Present choices as a recommendation plus a short reason, and wait for "I agree" on larger changes.

## Adapting the example to a new project

The Africa example generalises directly: swap the entity list (54 African countries → EU members, ASEAN,
your company's suppliers), the reference lists (products, value chains, equipment, markets), the API
reporter codes, and the criteria/weights. Keep the skeleton: menu, staged build, banners, pickers, Health_Check,
sample data, tests. `references/data-and-scoring.md` lists which parts are Africa-specific.
