# Africa Basic Needs Opportunity Scorecard

A self-building Google Sheet that scores **16 basic-needs businesses** in **54 African countries**,
using free public data. It is an independent workbook: one file, `Code.gs`.

**Businesses:** water (bottled and refill), baby formula and infant food, dairy, poultry and eggs,
red meat, fish and aquaculture, flour milling, rice, cooking oil, animal and fish feed,
soap / detergent / hygiene products, clean cooking gas (LPG), off-grid solar,
cement and building materials, essential medicines and oral rehydration salts, fertiliser.

**The five questions (pillars) behind every score**

| Pillar | Question | Examples of data |
|---|---|---|
| Need | Is there a real problem? | % without basic water, deaths from unsafe water, child stunting, milk / meat / fish supply per person, clean cooking, handwashing |
| Gap | Is the need unmet? | Imports of the product (total and per person, UN Comtrade), food share of imports |
| Market and pay | How many customers, and can they pay? | Population, urban share, income (GDP per person, PPP), household spending, poverty, HDI, births |
| Stability | Will you keep your profit? | Political stability, rule of law, corruption, inflation, currency loss, HDI change over 10 years |
| Ease of operating | Can you run it? | Electricity, grid losses, logistics index, lending rate, fresh water, feed (cereal yield), mobile phones |

Warning flags take points off: **HIGH RISK** (Stability under 25), **CONFLICT** (political stability -1.5 or worse),
**SMALL MARKET** (under 5 million people). All limits and weights can be changed in the sheet.

## Set it up (5 minutes)

1. Create a new, empty Google Sheet.
2. Open **Extensions > Apps Script**, delete what is there, paste all of `Code.gs`, click **Save**.
3. Go back to the sheet and **reload the page**. A menu **Basic Needs Scorecard** appears.
4. Menu **Basic Needs Scorecard > 1. Build workbook (sample data)**. Google asks for permission the first time: allow it.
   Wait for the message **"Done"** (1-2 minutes). Everything works now with invented SAMPLE numbers (red banner).
5. Menu **2. Download real data**. It runs in the background for 3-6 minutes, in steps. Wait for **"Done"**.
   The banner turns green (REAL DATA).
6. Menu **Run full audit** and look at the **Health_Check** tab.

## Tabs

Start_Here (guide) · Country_Profile · Business_Ranking · Opportunity_Map · Compare · Trends · Investor_Checklist ·
Weights · Indicators · Country_Reference · Settings · Health_Check · Data · Scores · Scores_Detail · Log

## Keeping it up to date

* Menu **2. Download real data** at any time, or **Turn monthly automatic update ON**. Each download covers the start year to today and adds a column for a new calendar year by itself.
* New code version: paste the new `Code.gs` over the old one, save, reload, then menu
  **Update workbook to this code version**. Data, weights, settings, notes and checklist ticks are kept.

## Data sources

World Bank Open Data (including the Worldwide Governance Indicators), UNDP Human Development Index and FAO food balance
sheets (both via Our World in Data), UN Comtrade (free preview service; an optional key can be entered on Settings).

## For developers

* `src/` holds the parts; `./make.sh` joins them into `Code.gs`.
* `tests/run_all.sh` runs the tests against a strict mock of Google Apps Script, using real API answers saved in
  `tests/fixtures/` (refresh them with `node tests/fetch_fixtures.js`).
  * `workflows.js`: every menu action, every dropdown value, failed and partial downloads, 6-minute continuation,
    update path. 440 checks.
  * `verify.js`: recalculates all 864 scores with a separate implementation and compares. 36 checks.
* The tests cannot be a real Google Sheet: check the first build in a real sheet.
