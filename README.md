# Cooperative Manager

A cooperative farm management system: a **Google Sheet** is the database, **Google Apps Script** is the server, and members use an **offline-first Android phone app** (a PWA installed from Chrome, no Play Store needed).

Members record batches (chicken, pigs, goats, beef cattle, or any product you add), daily farm data, input requests and harvests, even without signal. The office shares big buyer orders fairly among the farms that will be ready in time, credits farmers on delivery (minus commission), and makes invoices with traceability and member statements as PDF files.

![System diagram](guide/screens/00-system-diagram.png)

| Folder | What it is |
|---|---|
| `apps-script/` | Server code. Paste the 5 `.gs` files and `appsscript.json` into the Sheet's Apps Script editor. |
| `docs/` | The phone app. Put your web app URL in `docs/config.js`, then host the folder on GitHub Pages (or Netlify / Cloudflare Pages). |
| `guide/` | Setup guide (`Cooperative-Manager-Setup-Guide.docx`, also in Google Docs) and its pictures. |
| `tests/` | Tests that run the real server code on a simulated Sheet. |

## Setup in short
1. New Google Sheet > Extensions > Apps Script > add `Config`, `Util`, `Auth`, `Api`, `Admin` and the manifest. Set your time zone.
2. Reload the Sheet > **Cooperative > Set up / repair sheets**. Fill in the Settings tab.
3. Deploy > New deployment > Web app (Execute as: Me, Access: Anyone). Copy the `/exec` URL into `docs/config.js`.
4. Host `docs/` with https. Put that address in Settings > App URL.
5. Type members into the Members tab > **Cooperative > Members > Create IDs and PINs**, then **Email login PINs**.

The full step-by-step guide with pictures is in `guide/`.

## Development
```bash
npm test        # 15 server tests (no install needed, Node 18+)
npm run e2e     # phone app in a headless browser against the real server code (needs Playwright)
npm run dev     # app on http://localhost:8787 with demo data (DEMO-1 / 111111)
python3 guide/build_guide.py   # rebuild the guide .docx from guide/screens
```

`quote.js` is an older, unrelated quote calculator script.
