---
name: web-app-android-app
description: Turn a web app into a real Android app (APK) in minutes - above all a Google Apps Script web app (Sheets-backed POS, stock manager, CRM, booking or member app), but also any https website. A generator makes a signed-ready Kotlin project (WebView shell) from a small JSON file - name, package, brand colours, icon, language - with QR-code connect (the app scans a code shown by the sheet, then always opens that web app), the phone's own fast barcode scanner offered to the page through a safe JS bridge, camera and photo/file upload, an offline screen, external links (WhatsApp, phone, maps) opening in their own apps, Android 15 edge-to-edge, signing key script and a GitHub Actions build. Includes page and Apps Script snippets and a Chromium test. Use when the user wants an Android app, APK, Play Store app, home-screen app or a native barcode scanner for an Apps Script or web project, or says "like the AfroKauf Shop app".
---

# Web app → Android app (WebView shell with QR connect and native scanner)

The app is a thin, safe shell: it shows the web app full screen and adds only what a browser does badly.
All features stay in the web app, so **every web change reaches the app at once**; a new APK is needed only
when the shell changes. Reference: the AfroKauf Shop Manager app (Apps Script stock manager, many shops,
one APK, each phone connected to its own shop by QR code).

## Quick start

```bash
cat > app.json <<'JSON'
{ "app_name": "Farm Manager", "package": "org.example.farmmanager",
  "primary": "#2F4B1F", "accent": "#F2B134", "background": "#FAF6EC", "icon": "icon.png", "lang": "de" }
JSON
python3 scripts/make_android_app.py app.json android          # project in ./android (icons generated)
echo "sdk.dir=/opt/android-sdk" > android/local.properties      # or open the folder in Android Studio
(cd android && ./gradlew assembleDebug)                         # app/build/outputs/apk/debug/app-debug.apk
node scripts/test_app_pages.js android shots                    # connect + offline screens, 5 checks
```

No `icon` → initials in the accent colour. `lang`: `en`, `de`, `fr` (the app's own screens); any text can be
overridden in `"texts"` (keys in `make_android_app.py`, e.g. `CONNECT_HOW`, `URL_ERROR`).

## Choose the mode

| Situation | app.json | What the user does |
|---|---|---|
| One APK, many separate web apps (one Apps Script per shop/farm/member) | `"mode": "apps-script"` (default) | Scans the QR code from the sheet menu once; "Change" disconnects |
| One business, one address | `"fixed_url": "https://script.google.com/macros/s/…/exec"` | Nothing: the app opens it directly |
| Normal website | `"mode": "website", "fixed_url": "https://…"` | Nothing; inside/bridge hosts come from the address |
| Advanced | `url_regex`, `inside_hosts` (`".example.com"` = subdomains), `bridge_origins` | — |

Apps Script defaults: accepts `https://script.google.com/(a/<domain>/)macros/s/<id>/exec`, keeps
`script.google.com`, `*.googleusercontent.com`, `accounts.google.com` inside the app, bridge for
`https://*.googleusercontent.com` (Apps Script serves the page from a sandbox iframe there).

## Connect the web app to the shell

1. **Page** (`assets/snippets/page-bridge.js`): paste into the page script. `window.AppBridge` exists only in
   the app. `app('scan', {}, cb)` → `{ok, text}` or `{ok:false, error:'cancel'|'unavailable: …'}`;
   `scanCode(done)` falls back to the web camera, then a photo. Also `info`, `disconnect`.
   Show app-only links with `.in-app`. In a normal browser nothing changes - keep it that way.
2. **Apps Script menu** (`assets/snippets/qr-dialog.gs`): "Connect the Android app (QR code)" shows the /exec
   address as a QR code. The owner pastes the /exec address into a Settings cell once after deploying
   (the script cannot reliably read its own /exec URL). Deploy the web app as *Execute as: Me*,
   *Who has access: Anyone* (the PIN/login stays inside the web app).
3. **Hand scanners** (USB/Bluetooth) still just type + Enter into a focused input - no bridge needed.

## Sign, build, distribute

- **Key once, forever:** `scripts/make_keystore.sh <private folder> <alias> "<Org>"` → `release.jks`,
  `keystore.properties`, base64 copy. Never in git (`.gitignore` covers it). Keep the base64 text in the
  owner's private Drive (Drive refuses `.jks`). **Lost key = every user must uninstall and reinstall.**
- **Release:** copy `release.jks` + `keystore.properties` next to the project → `./gradlew assembleRelease`.
- **GitHub Actions:** move `ci/android-app.yml` to `.github/workflows/`; secrets `<KEY_ENV>_KEYSTORE_BASE64`,
  `_KEYSTORE_PASSWORD`, `_KEY_ALIAS`, `_KEY_PASSWORD`. Without secrets it builds a debug APK (cannot update a
  signed install). Run it from the Actions tab; the APK is the run's artifact.
- **Give it out:** share the APK (Drive/WhatsApp) → phone asks to allow "install unknown apps" once. Play Store
  later: developer account (one-off fee), privacy policy URL, data-safety form, AAB (`bundleRelease`).
- **Updates:** raise `version_code` (and `version_name`) in `app/build.gradle.kts`, same key, install over it.
- **Package name** (`package`) is the app's identity: never change it after the first release.

## Landmines (each cost real time)

- Use `WebViewCompat.addWebMessageListener` with origin rules - it reaches Apps Script's nested sandbox
  iframes. `evaluateJavascript` / `addJavascriptInterface` do not (and the latter exposes every frame).
- Google code scanner (`play-services-code-scanner`, `barcode_ui` meta-data) needs **no camera permission**,
  but some phones lack it: always keep the web camera + photo fallback.
- `androidx.fragment:fragment-ktx` ≥ 1.3 is required (play-services pulls an old one; lint error otherwise).
- Target SDK 35 = edge-to-edge: pad the root view with system-bar **and IME** insets or the keyboard covers inputs.
- Only https; `usesCleartextTraffic=false`; `allowFileAccess=false`; own pages come from
  `https://appassets.androidplatform.net/assets/` via `WebViewAssetLoader` (not `file://`).
- Main-frame links outside the allowed hosts open in their own apps (wa.me, tel:, maps) - otherwise
  WhatsApp links show an error page inside the WebView.
- Google blocks its own sign-in inside WebViews ("disallowed_useragent"): deploy the web app for *Anyone* and
  protect it with the app's own PIN/login, not "Anyone with a Google account".
- Cloud containers have no KVM: the emulator does not run. Build + lint here, test the pages in Chromium with a
  fake bridge (`scripts/test_app_pages.js`, and the same trick for the web app page), then **ask the user to
  test the APK on a real phone** - say so honestly.
- `gradlew` downloads Gradle and Google Maven packages on the first build (needs network).

## Files

| Path | What |
|---|---|
| `scripts/make_android_app.py` | Generator: app.json → project (tokens filled, package folder, icons, CI file, store icon 512 px) |
| `assets/template/` | The Kotlin project with `{{TOKENS}}` (MainActivity, connect/offline screens, bridge.js, Gradle) |
| `assets/android-app.yml` | GitHub Actions template |
| `assets/snippets/page-bridge.js`, `qr-dialog.gs` | Web page and Apps Script parts |
| `scripts/make_keystore.sh`, `scripts/test_app_pages.js` | Signing key once; Chromium test of the app's screens |

## Order of work

1. Make the web app work in the phone browser first (login, scan fallback, big buttons).
2. app.json → generate → build debug → test pages → user installs the debug APK on a real phone.
3. Signing key (once) → release build or GitHub Actions → share the APK with a one-page install guide
   (allow unknown apps, scan the QR code, where "Change" is) with screenshots.
