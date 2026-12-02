# AfroKauf Shop Manager and Hub (ERP pilot)

A free back office for AfroKauf member shops on Google Sheets + Apps Script, and a Hub that shows the whole network.
It is **not a cash register** (KassenSichV): sales come from the shop's certified till via the "Sales import" tab.

| Folder | What |
|---|---|
| `shop-manager/Code.gs` | Shop Manager script (one per shop): products with SKU, stock ledger, goods in, count, waste, returns, sales import, costs, suppliers, floor zones, reorder, expiry (FIFO), slow movers, dashboard, nightly signed summary to the Hub (only when the shop sets Share = Yes). |
| `shop-manager/App.html` | Phone app (web app): PIN, search / hand scanner / camera with photo fallback, goods in, count, waste, returns, new product. |
| `hub/Hub.gs` | AfroKauf Hub: receives signed summaries (HMAC-SHA256 per shop key), Network, Alerts, Price comparison (joint buying), Top products, morning email. |
| `android/` | Android app "AfroKauf Shop" (Kotlin): shows the shop's phone app full screen, connects once by QR code (sheet menu › Connect the Android app), offers the phone's Google code scanner to the page through `AKBridge` (WebMessageListener, only for `*.googleusercontent.com` and the app's own pages), falls back to the web camera. Built by `.github/workflows/android-app.yml`. |
| `tests/` | `node erp/tests/run_tests.js` (51 checks, both scripts together on a fake Sheet) and `node erp/tests/app_browser_test.js <out>` (phone app in Chromium, 9 checks), `node erp/tests/android_pages_test.js <out> <folder with jsqr + pngjs>` (QR dialog, connect screen, scanner bridge, 13 checks). |

Guide: `afrokauf-brand/guide/build_shop_manager_guide_docx.py` (Google Doc "AfroKauf Shop Manager and Hub – pilot guide").

## Install (short)

1. Shop: new Google Sheet › Extensions › Apps Script › paste `Code.gs`, add HTML file `App` with `App.html` › run `setup`.
2. Deploy › New deployment › Web app (Execute as: Me, Who has access: Anyone) › paste the `/exec` address in Settings.
3. Hub: new Google Sheet › paste `Hub.gs` › run `setup` › deploy the same way › menu › Add a shop › type the Hub address and key into the shop's Settings.
4. After every code change: Deploy › Manage deployments › New version.

## Android app

```
cd erp/android
echo "sdk.dir=/path/to/android-sdk" > local.properties
./gradlew assembleRelease     # signed when keystore.properties (not in git) or the AK_* variables exist
```

The signing key (`afrokauf-android-release.jks` + `keystore.properties`) is kept outside git, in AfroKauf's private Drive folder.
Updates to `App.html` / `Code.gs` reach the app without a new APK; a new APK is only needed when `erp/android` changes.
