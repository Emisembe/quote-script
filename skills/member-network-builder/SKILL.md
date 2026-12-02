---
name: member-network-builder
description: Build a member network or future cooperative for small independent businesses (African shops, pig or poultry farmers, market traders, artisans, salons, workshops) on Google Sheets + Apps Script, for almost no money - a free back office per member (stock ledger, goods in, sales or output, costs, zones, reorder, expiry, dashboard) with a PIN phone app and an optional Android app (QR connect, native scanner), plus a central Hub that receives opt-in, signed nightly summaries and shows the whole network, alerts and a joint-buying price comparison. Also produces the setup and pilot guides, a vision pitch deck and a system pitch deck with real screenshots and speaker scripts (EN/DE/FR), consent and governance rules. Use when the user wants to organise members into a network, cooperative or buying group, give members an ERP or stock tool as a membership bonus, compare members' purchase prices, or replicate the AfroKauf Shop Manager and Hub for another sector.
---

# Member network builder (back office per member + central Hub + decks)

Reference build: AfroKauf Verbund (African shops in Germany), December 2026. Everything in `assets/` is the
working, tested AfroKauf version. Adapt it; do not start from zero.

## What you deliver

| Piece | For | File(s) in assets |
|---|---|---|
| Member back office (Google Sheet, 11 tabs) + phone web app | each member | `erp/shop-manager/Code.gs`, `App.html` |
| Central Hub (Google Sheet, 10 tabs) receiving signed summaries | the network organiser | `erp/hub/Hub.gs` |
| Android app (WebView shell, QR connect, Google code scanner) | members with Android | `erp/android/` |
| Tests: fake Google Sheet + services, both scripts end to end; browser tests | you | `erp/tests/` |
| Screenshots from the real code on example data | guides and decks | `afrokauf-brand/pitch/make_screens.js`, `crop_sheets.py` |
| System deck (22 slides, screenshots, speaker notes, EN/DE/FR) + script document | phase 2 meetings | `afrokauf-brand/pitch/build_pitch_v2_pptx.py`, `pitch_v2_fr.py`, `build_pitch_pptx.py` (helpers), `build_pitch_script_docx.py` |
| Setup + pilot guide, Android guide (docx → Google Doc) | members and organiser | `afrokauf-brand/guide/build_shop_manager_guide_docx.py`, `build_android_app_guide_docx.py`, `build_guide_docx.py` (helpers) |

Keep the folder layout of `assets/` (the scripts find each other by relative path: `erp/`, `afrokauf-brand/`,
`afrokauf-live/vendor/qrcode-generator.js`). `make_screens.js` also shoots the AfroKauf website and live
overlays; for another project delete those two blocks or point them at the new project's pages.
Commands: `node erp/tests/run_tests.js`, `node afrokauf-brand/pitch/make_screens.js <out>`,
`python3 afrokauf-brand/pitch/crop_sheets.py <out>`, `python3 afrokauf-brand/pitch/build_pitch_v2_pptx.py <out> <decks> [en de fr]`,
`python3 afrokauf-brand/guide/build_shop_manager_guide_docx.py <guide.docx> <out>`; Android: `cd erp/android && ./gradlew assembleRelease`.

Two decks, two moments: a **vision deck** for the first talk (why, direction, cooperative, governance, no
screenshots, no internals - so nobody can copy the system from it) and the **system deck** for members who
are already interested (how it works, with screenshots). Build the vision deck with the same builder:
fewer slides, brand pictures and simple diagrams instead of screenshots. Reference: `afrokauf-brand/pitch/build_vision_deck_pptx.py` + `vision_deck_text.py` (14 slides, EN/DE/FR, network diagram, three-step staircase, cooperative circle, warehouse flow, governance cards, no prices).

## Step 1 - map the sector (write this table with the user before coding)

| | Shops (reference) | Pig farm | Poultry / eggs | Market traders / artisans |
|---|---|---|---|---|
| Item (one row on Products) | product with SKU, barcode | animal group/batch, feed, medicine | flock, feed, packaging | goods, materials |
| Movements (TYPES + SIGN) | goods in, sale, waste, count, returns | birth, purchase, sale, death/loss, feed in, feed used, treatment, count | chicks in, eggs collected, eggs sold, loss, feed in/used | material in, made, sold, waste |
| Zones (space) | shelf metres per floor zone | pens/barns, m² and capacity | houses, m² / birds | stall metres |
| Daily lists | reorder, expiry (FIFO), slow movers | feed running out, animals due for sale/vaccination | feed, egg stock, best-before | reorder |
| KPIs | sales, margin, costs, sales per shelf metre | feed conversion, mortality %, feed cost per kg, days to market weight | eggs per hen, loss %, feed per egg | margin per item |
| Joint buying compares | purchase price of the same product (group code) | feed, piglets, vaccines, vet, transport | feed, chicks, cartons, transport | materials |
| Not a replacement for | the certified till (KassenSichV: sales are imported) | official animal records (DE: HI-Tier, TAM antibiotics database) | official flock/egg registration | the till / bookkeeping |

Group code = item code without its running number (`AK-FD-GARIIJEBU-1KG` from `...-0001`). It is how the
Hub knows two members hold the same item. For farms use e.g. `PF-FEED-SOWLAC-25KG`. Later: one shared item list.

## Step 2 - adapt the member script (`Code.gs`)

Change only the constants and the parts named here; keep the helpers.
- `T` (tab names), `COLS` (columns; formula columns last), `FORMULA_COLS`, `TYPES`, `SIGN`, `CATEGORIES`,
  `COST_CATS`, `ZONES`, `SETTINGS` (keep: name, network reference, PIN, phone app address, share switch,
  Hub address, Hub key, version), `SKU_CATS`, `SKU_SKIP`, `SKU_UNITS` (code word rules).
- `analyze_()`: the KPIs and lists for the sector. `summaryPayload_()`: the only data that leaves the member.
- `App.html`: the `ACTIONS` list (buttons) and form fields per type. The PIN, search, scanner and bridge stay.
- Hub: `HC` columns, `receive_()` mapping, `refreshNetwork_()` tables (totals, per member, alerts, price comparison).

## Non-negotiables (trust and law)

1. Sharing is **off by default**; on only after the member signs terms and sets Yes. Menu "Show what is
   shared" shows the exact payload; every sending is logged in the member's sheet. Stop = switch to No.
2. **No personal data of customers or staff** in the payload. Network figures shown to others are anonymous.
3. **Competition law:** share buying and marketing, never selling prices or territories. Joint buying: the
   organiser negotiates, each member orders and pays the supplier directly.
4. Each member has its own key; summaries are **HMAC-SHA256 signed**; the Hub checks the key, that the
   reference in the body matches, refuses summaries older than 3 days, and logs every refusal.
5. Phone app: **PIN checked on the server** for every call; 5 wrong tries lock for 10 minutes (CacheService).
6. The tool is a back office, **not** the official till, accounts or animal register. Say so in guides and decks.
7. No hidden copies, ever. One discovered secret copy can end the whole network.

## Governance for the cooperative path (vision deck, terms)

Network → cooperative (German eG: needs an audit association; members buy shares) → shared warehouse and
own brand. Conflict rules to propose: one member one vote; written rules (statutes) agreed before money
moves; open books; a neutral mediator named in advance; clear, fair exit rules (shares paid back by rule);
board elected for a fixed term; decisions that change the rules need a large majority. A members' fund is
not a bank: lending money needs a licence - work with a cooperative bank.

## Build rules that cost hours (landmines from the reference build)

- Apps Script: Deploy › **New version** after every change or the phone keeps the old app. `/exec` is the
  public address. Insert new columns only at the end. Batch reads/writes; `LockService` around writes
  (`tryLock` with a friendly "busy" message). Never write into ARRAYFORMULA columns; the formula sits in row 2,
  so find the first free row by typed content, not `getLastRow()`.
- Sheets turns "2026-12-01" into a Date: compare dates through a `dkey_()` helper (Date → yyyy-MM-dd).
- Hub "possible saving": per member `(their cost − lowest cost) × their units`, not `(average − lowest) × total`.
- Fake-sheet tests: grids are sparse - use `Array.from(grid, r => r || [])`, never `grid.map`.
- Inlining a JS library with `String.replace(x, libText)`: use a function `() => libText` (`$'` in the
  library is a replacement pattern).
- HTML tables with `table-layout: fixed` need an explicit width or the column widths are ignored.
- Android: WebView + `WebViewCompat.addWebMessageListener` with origin rules (`https://*.googleusercontent.com`
  for the Apps Script page, the asset loader origin for own pages) - works inside Apps Script's nested
  iframes, `evaluateJavascript` does not. Google code scanner (`play-services-code-scanner`) needs no camera
  permission; keep the web camera + photo fallback. Add `androidx.fragment:fragment-ktx` ≥ 1.3 (lint error
  otherwise). Target SDK 35 = edge-to-edge: pad the root view with system-bar and IME insets.
- Signing key: generate once, keep **outside git**, store privately (Drive refuses `.jks` uploads - store
  a base64 text copy, which is also the GitHub secret format). Lost key = members must reinstall.
- No KVM in cloud containers: the emulator crashes; test pages in Chromium with a fake `AKBridge`, and ask
  the user to test the APK on a real phone. Say so honestly.
- Drive connector upload limit ≈ 3 MB per file: build decks/guides from JPEG copies of the screenshots
  (q≈82, ≤1600 px) - still sharp on slides.
- Decks: speaker scripts go into the notes; also make a script document (slide picture + script per page),
  because people do not find Google Slides speaker notes. Check every language for overflow (French runs long).

## Order of work

1. Sector table (step 1) and the consent/competition rules with the user.
2. Adapt `Code.gs`, `App.html`, `Hub.gs`; run `node erp/tests/run_tests.js` (adapt the scenario) until all pass;
   browser tests for the phone app.
3. Screenshots (`make_screens.js` with sector example data), crop sheets, then guides and decks.
4. Android app only after the web app works (optional; same web app inside).
5. Upload to Drive, commit, and give the user the pilot plan: 3-5 members, 8 weeks, measure time saved,
   waste/loss reduced, money saved on the first joint purchase.

## Protecting the idea with little money

Copyright protects logo, texts, code and designs automatically from creation (keep dated proof: git history,
Drive timestamps, emails to yourself). Using a name in business gives some protection as a business name.
Secure the free things first: domain, every social media handle, a public launch with the founder's name.
A registered trademark is the only real protection of a name (Germany: DPMA online about 290 € for up to
3 classes; check current fees) - plan it as the first thing the first income or founding members pay for.
