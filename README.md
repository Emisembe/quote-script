# Cooperative Manager

A management system for any farm cooperative: a **Google Sheet** is the database, **Google Apps Script** is the server, and members use an **offline-first Android phone app** (a PWA installed from Chrome, no Play Store needed).

It works for animals, crops, mushrooms, eggs, milk, honey or anything else you add as a row in the Sheet. Members record batches, daily farm data, input requests and harvests, even without signal. The office shares big buyer orders fairly among farms (first from produce already harvested and in store, then from stock ready on farms in time, then from expected harvests), credits farmers on delivery (minus commission), records fees, share capital, bonuses and loans, and makes invoices with traceability and member statements as PDF files.

Version 3 adds:
- **Field officers** who record for members without a smartphone.
- **Photos and GPS** on records.
- **Buyer payments**: deposits, part payments and credit with due dates, by any payment method (cash, bank, M-Pesa, MoMo ...).
- A **payout list** to pay many members at once.
- **Orders from expected harvests** (eggs, milk, mushrooms).
- Optional **office staff rights**.
- **Archiving** of old records.
- The whole system in **English, Kiswahili and French**, or any language you add.

"The office" means the cooperative's staff who work in the Google Sheet and its *Cooperative* menu. Members and field officers use the phone app.

![System diagram](guide/screens/00-system-diagram.png)

## Made to be changed without code
| Tab in the Sheet | What it decides |
|---|---|
| Product Types | Each product: kind (**Stock**: units are sold, e.g. broilers, pigs, cabbages; **Yield**: units keep producing, e.g. mushroom bags, laying hens, dairy cows, hives), unit, sale unit (any word: kg, head, tray, litre, jar), sale units per unit, cycle, shelf life, loss word, quality grades, organic |
| Record Fields | The daily questions per product (number, choice or text) |
| Input Catalog | What members can request, prices, and which products each is for |
| Settings | Name, currency (any code or symbol), currency decimals, commission %, login days, language, payment methods, payment days, forecast share %, GPS and photos on/off, archive age |
| Members / Buyers | Role (Member or Officer), Officer ID, Language, payment method and account; buyer Payment Days and Language |
| Texts | Every word of the phone app, menu, messages, PDFs and emails: one column each for English, Kiswahili, Français; add a column for any other language |
| Office Staff | Optional: who may use which part of the menu (empty = everyone with access to the Sheet) |

Seven example products come with it (broiler chicken, pigs, goats, beef cattle, cabbages, oyster mushrooms, eggs).

| Folder | What it is |
|---|---|
| `apps-script/` | Server code. Paste the 7 `.gs` files and `appsscript.json` into the Sheet's Apps Script editor. |
| `docs/` | The phone app. Put your web app URL in `docs/config.js`, then host the folder on GitHub Pages (or Netlify / Cloudflare Pages). `docs/texts.js` holds the English phone texts. |
| `texts/` | English office texts (`office.js`) and the Kiswahili (`sw.js`) and French (`fr.js`) translations. |
| `guide/` | Setup guide (`Cooperative-Manager-Setup-Guide.docx`) and its pictures. |
| `demo/` | `Cooperative-Manager-Demo.html`: a working demo in one file (guided tour, the real phone app and a live office Sheet, demo data, no Google account needed). Rebuild with `npm run demo` after changing the app or server code. |
| `android/` | The Android app (APK): the member app inside a WebView, a first-start screen for the server address, and the demo. Build with `tools/build-apk.sh` (needs the Android SDK; the signing key is not in git). |
| `tests/` | Tests that run the real server code on a simulated Sheet. |
| `tools/` | `sync-texts.js`: after editing `docs/texts.js` or `texts/*.js`, run `npm run texts` to update `apps-script/Texts.gs` and check the translations. |

## Setup in short
1. New Google Sheet > Extensions > Apps Script > add `Config`, `Util`, `Auth`, `Api`, `Admin`, `Production`, `Texts` and the manifest. Set your time zone.
2. Reload the Sheet > **Cooperative > Set up / repair sheets**. Fill in the Settings tab and adapt Product Types, Record Fields and Input Catalog.
3. Deploy > New deployment > Web app (Execute as: Me, Access: Anyone). Copy the `/exec` URL into `docs/config.js`.
4. Host `docs/` with https. Put that address in Settings > App URL.
5. Type members into the Members tab > **Cooperative > Members > Create IDs and PINs**, then **Email login PINs**.

Updating from an older version: replace all `.gs` files and run **Set up / repair sheets**. It adds the new tabs and settings. Because columns were added in the middle of some tabs (Members, Batches, Orders, Ledger ...), setup warns about tabs whose headers do not match instead of changing them. Start with a new Sheet, or move your rows into the new layout. Version 3's "Texts" tab replaces "App Texts".

The Kiswahili and French texts were not written by a professional translator. Ask a native speaker to read the Texts tab.

The full step-by-step guide with pictures is in `guide/`.

## Development
```bash
npm test        # 34 server tests (no install needed, Node 18+)
npm run e2e     # phone app in a headless browser against the real server code (needs Playwright)
npm run dev     # app on http://localhost:8787 with demo data (DEMO-1 / 111111 chicken, DEMO-5 / 555555 mushrooms in Kiswahili, DEMO-6 / 666666 field officer)
npm run demo    # rebuild demo/Cooperative-Manager-Demo.html
npm run texts   # after editing docs/texts.js or texts/*.js
python3 guide/build_guide.py   # rebuild the guide .docx from guide/screens
```

`quote.js` is an older, unrelated quote calculator script.
