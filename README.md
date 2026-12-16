# Cooperative Manager

A management system for any farm cooperative: a **Google Sheet** is the database, **Google Apps Script** is the server, and members use an **offline-first Android phone app** (a PWA installed from Chrome, no Play Store needed).

It works for animals, crops, mushrooms, eggs, milk, honey or anything else you add as a row in the Sheet. Members record batches, daily farm data, input requests and harvests, even without signal. The office shares big buyer orders fairly among farms (first from produce already harvested and in store, then from stock ready on farms in time), credits farmers on delivery (minus commission), records fees, share capital, bonuses and loans, and makes invoices with traceability and member statements as PDF files.

![System diagram](guide/screens/00-system-diagram.png)

## Made to be changed without code
| Tab in the Sheet | What it decides |
|---|---|
| Product Types | Each product: kind (**Stock**: units are sold, e.g. broilers, pigs, cabbages; **Yield**: units keep producing, e.g. mushroom bags, laying hens, dairy cows, hives), unit, sale unit (any word: kg, head, tray, litre, jar), sale units per unit, cycle, shelf life, loss word, quality grades, organic |
| Record Fields | The daily questions per product (number, choice or text) |
| Input Catalog | What members can request, prices, and which products each is for |
| Settings | Name, currency (any code or symbol), currency decimals, commission %, login days |
| App Texts | Every text on the phone and every server message: type your own wording or language in "Your Text" |

Seven example products come with it (broiler chicken, pigs, goats, beef cattle, cabbages, oyster mushrooms, eggs).

| Folder | What it is |
|---|---|
| `apps-script/` | Server code. Paste the 7 `.gs` files and `appsscript.json` into the Sheet's Apps Script editor. |
| `docs/` | The phone app. Put your web app URL in `docs/config.js`, then host the folder on GitHub Pages (or Netlify / Cloudflare Pages). `docs/texts.js` holds the English texts. |
| `guide/` | Setup guide (`Cooperative-Manager-Setup-Guide.docx`) and its pictures. |
| `tests/` | Tests that run the real server code on a simulated Sheet. |
| `tools/` | `sync-texts.js`: after editing `docs/texts.js`, run `npm run texts` to update `apps-script/Texts.gs`. |

## Setup in short
1. New Google Sheet > Extensions > Apps Script > add `Config`, `Util`, `Auth`, `Api`, `Admin`, `Production`, `Texts` and the manifest. Set your time zone.
2. Reload the Sheet > **Cooperative > Set up / repair sheets**. Fill in the Settings tab and adapt Product Types, Record Fields and Input Catalog.
3. Deploy > New deployment > Web app (Execute as: Me, Access: Anyone). Copy the `/exec` URL into `docs/config.js`.
4. Host `docs/` with https. Put that address in Settings > App URL.
5. Type members into the Members tab > **Cooperative > Members > Create IDs and PINs**, then **Email login PINs**.

Updating from version 1: version 2 changed the columns of Product Types, Batches, Harvests and Allocations. Start with a new Sheet (setup warns about column mismatches instead of overwriting them).

The full step-by-step guide with pictures is in `guide/`.

## Development
```bash
npm test        # 25 server tests (no install needed, Node 18+)
npm run e2e     # phone app in a headless browser against the real server code (needs Playwright)
npm run dev     # app on http://localhost:8787 with demo data (DEMO-1 / 111111 chicken, DEMO-5 / 555555 mushrooms)
npm run texts   # after editing docs/texts.js
python3 guide/build_guide.py   # rebuild the guide .docx from guide/screens
```

`quote.js` is an older, unrelated quote calculator script.
