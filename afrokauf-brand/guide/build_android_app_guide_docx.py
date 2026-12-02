#!/usr/bin/env python3
"""Build "AfroKauf Shop app for Android – install, connect and build" as a .docx (uploaded to Drive as a Google Doc).
    python3 build_android_app_guide_docx.py <out.docx> <screenshot folder from afrokauf-brand/pitch/make_screens.js>
Part A for shops (install, connect, daily use), part B for AfroKauf (send, update, key, build, Play Store). Plain English.
"""
import pathlib
import sys

_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_here.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))

OUT = pathlib.Path(sys.argv[1])
SH = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path('.')


def find(name):
    for f in (SH / (name + '.jpg'), SH / (name + '.png')):   # .jpg = smaller copies for Drive uploads
        if f.exists():
            return f
    return SH / (name + '.png')


def shot(name, width, caption):
    f = find(name)
    if f.exists():
        image(f, width, caption)
    else:
        print('missing screenshot', f)


def phones(names, caption, width=5.2):
    t = doc.add_table(rows=1, cols=len(names))
    for i, n in enumerate(names):
        f = find(n)
        if f.exists():
            t.rows[0].cells[i].paragraphs[0].add_run().add_picture(str(f), width=Cm(width))
    p = doc.add_paragraph()
    r = p.add_run(caption)
    r.italic = True
    r.font.size = Pt(9)


def warn(text):
    p = doc.add_paragraph()
    r = p.add_run('Important: ')
    r.bold = True
    r.font.color.rgb = CLAY
    p.add_run(text)


doc.add_heading('AfroKauf Shop app for Android – install, connect and build', level=0)
para('The Android app “AfroKauf Shop” is the Shop Manager phone app with an AfroKauf icon, full screen and the phone’s own fast barcode scanner. '
     'It works exactly like the web app and uses the same Google Sheet. iPhone users keep using the web app (Shop Manager guide, step A12).')
para('Version 1.0, December 2026. Part A is for shops (10 minutes). Part B is for AfroKauf (sending, updating, the signing key, building, Play Store).')
table(['File in Drive (“13 Shop Manager (ERP pilot)” › Android app)', 'What it is', 'For whom'], [
    ['AfroKauf-Shop-1.0.apk', 'The app to install on Android phones', 'Shops'],
    ['AfroKauf Shop app for Android – install, connect and build', 'This guide', 'Shops + AfroKauf'],
    ['AfroKauf-Shop-Android-project.zip', 'The source code for Android Studio', 'AfroKauf / developer'],
    ['Folder “Android signing key (private – never share)”', 'The key that signs every version', 'AfroKauf only'],
], widths=[7.5, 6, 3])

h1('1. What is different from the web app')
table(['', 'Web app (any phone)', 'Android app'], [
    ['Open', 'Home-screen link in the browser', 'AfroKauf icon, full screen, no browser bar'],
    ['Connect to the shop', 'Open the /exec address', 'Scan a QR code once'],
    ['Scan barcodes', 'Web camera (slower, sometimes blocked)', 'The phone’s own Google scanner (fast, no camera permission needed)'],
    ['Updates', 'New version in Apps Script', 'The same – the app shows the newest web app at once'],
    ['Data', 'In the shop’s sheet', 'The same sheet – the app stores only the shop address'],
    ['Phones', 'Android and iPhone', 'Android 7 or newer'],
], widths=[3.4, 6.2, 6.9])

# ====================================================================== A
h1('Part A – For the shop')
h2('A1. Before you start')
bullets(['The Shop Manager is set up and its phone app is published (Shop Manager guide, steps A1–A11). The Settings tab has the “Phone app address”.',
         'An Android phone (Android 7 or newer) with internet.',
         'The Staff PIN.'])

h2('A2. Install the app')
steps([('Get the file: ', 'AfroKauf sends AfroKauf-Shop-1.0.apk by WhatsApp, email or as a Google Drive link. Open the message on the phone.'),
       ('Download: ', 'tap the file. In Drive tap ⋮ › Download, then open it from the notification or the Files app (Downloads).'),
       ('Allow the source once: ', 'Android says “For your security, your phone is not allowed to install unknown apps from this source”. '
        'Tap Settings, switch on “Allow from this source” (for WhatsApp, Drive, Chrome or Files – whichever you used), then tap back.'),
       ('Install: ', 'tap Install. If Google Play Protect shows “Unsafe app blocked” or “App scan recommended”, tap “More details › Install anyway” '
        'or “Scan app” and then Install. This appears because the app is not (yet) in the Play Store.'),
       ('Open: ', 'tap Open, or find the green AfroKauf bag icon “AfroKauf Shop” on the home screen.')])
table(['Phone', 'Where the “unknown apps” switch is'], [
    ['Samsung (One UI)', 'Settings › Apps › ⋮ › Special access › Install unknown apps › WhatsApp / Drive / My Files'],
    ['Google Pixel / most others', 'Settings › Apps › Special app access › Install unknown apps › choose the app'],
    ['Xiaomi / Redmi', 'Settings › Privacy protection › Special permissions › Install unknown apps'],
], widths=[4.5, 12])
warn('Only install the APK that AfroKauf sends you. Never install a copy from another website. After installing you can switch “Allow from this source” off again.')

h2('A3. Connect the app to your shop (once)')
steps([('On the computer: ', 'open your Shop Manager sheet › menu AfroKauf Shop Manager › “Connect the Android app (QR code)”. A QR code appears.'),
       ('On the phone: ', 'the app shows “Connect your shop”. Tap “Scan the QR code” and point the camera at the computer screen.'),
       ('Done: ', 'the PIN screen of your shop appears. Type the Staff PIN and tap Start.')])
shot('sm-dialog-qr', 15, 'On the computer: menu › Connect the Android app. The QR code contains the shop’s phone app address.')
phones(['android-connect', 'app-1-pin'], 'On the phone: Connect your shop → after scanning, the shop’s PIN screen.')
para('No QR code at hand? Copy the “Phone app address” from Settings (it starts with https://script.google.com/macros/s/ and ends with /exec), '
     'send it to the phone, paste it into the field and tap Connect.')
note('If the sheet says “First publish the app”, the phone app was not published yet: do step A11 of the Shop Manager guide first.')

h2('A4. Daily use')
bullets([('Scan: ', 'tap the scan button next to the search field. The phone’s scanner opens; hold the barcode in the frame. The product opens.'),
         ('Then: ', 'Goods in, Count, Waste and so on – exactly as described in the Shop Manager guide, part 5.'),
         ('Hand scanner: ', 'a Bluetooth scanner works too: pair it in the phone’s Bluetooth settings, tap into the search field and scan.'),
         ('Log out: ', 'top right. The next person needs the PIN.')])
phones(['app-8-android-scanned', 'app-4-goods-in', 'app-5-saved'], 'Scan → Goods in → Saved.')

h2('A5. Change shop, no internet')
bullets([('Change shop: ', 'at the bottom of the search screen, tap “Change shop” and confirm. The phone forgets the shop; scan the QR code of the other shop.'),
         ('No internet: ', 'the app shows “The shop could not be reached”. Check Wi-Fi or mobile data and tap Try again.')])
phones(['app-9-android-bar', 'android-offline'], '“Change shop” at the bottom, and the screen when there is no connection.')

h2('A6. Problems and answers (shop)')
table(['Problem', 'Answer'], [
    ['“App not installed” / “conflicts with an existing package”', 'Another version with a different key is installed (e.g. a test version). Uninstall “AfroKauf Shop” and install again.'],
    ['Play Protect blocks the install', 'More details › Install anyway. Only for the file from AfroKauf.'],
    ['“There was a problem parsing the package”', 'The download was cut off. Download the APK again.'],
    ['Scanner does not open', 'The phone has no Google Play services, or they need an update (Play Store › update “Google Play services”). Meanwhile the app uses the web camera – allow the camera when asked.'],
    ['“This is not a Shop Manager address”', 'Scan the QR code from the sheet menu again, or copy the full /exec address.'],
    ['The app shows old screens', 'The shop must deploy a New version in Apps Script (Deploy › Manage deployments › New version).'],
    ['Wrong PIN / too many wrong PINs', 'Ask the owner for the PIN; after 5 mistakes wait 10 minutes.'],
], widths=[5.5, 11])

# ====================================================================== B
h1('Part B – For AfroKauf')
h2('B1. Sending the app to a pilot shop')
steps(['Open Drive › “13 Shop Manager (ERP pilot)” › Android app › AfroKauf-Shop-1.0.apk.',
       'Share › “Anyone with the link” (viewer) – or send the file directly by WhatsApp (as a document, not as a photo).',
       'Send the shop part A of this guide (or walk them through it).'])
h2('B2. Most changes need no new app')
para('The app only shows the shop’s web app. Every change in App.html or Code.gs reaches all Android phones as soon as the shop deploys a '
     'New version in Apps Script. A new APK is only needed when the app itself changes (icon, scanner, new phone features).')
h2('B3. The signing key – keep it safe')
para('Android only installs an update when it is signed with the same key as the first version. The key is in the private Drive folder '
     '“Android signing key (private – never share)”:')
table(['File', 'What it is'], [
    ['afrokauf-android-release.jks.base64.txt', 'The key file (.jks), stored as text (Drive does not accept the .jks file itself). Turn it back into the .jks file before building (B4 step 3).'],
    ['keystore.properties', 'The key’s password and alias for the build.'],
], widths=[6, 10.5])
bullets(['Keep both private. Never send them to shops and never put them in the code repository (the repository ignores them on purpose).',
         'Make a second copy (for example on a USB stick in a safe place). If the key is lost, phones must uninstall the app and install the new one.'])
h2('B4. Build the app yourself in Android Studio')
steps(['Install Android Studio (developer.android.com/studio). On first start, let it download the Android SDK.',
       'Download AfroKauf-Shop-Android-project.zip from Drive and unzip it. In Android Studio: File › Open › choose the folder “android”. Wait until “Gradle sync” has finished.',
       'Make the key file: download both files from the key folder into the “android” folder. Then turn the text back into the key: '
       'on Windows (PowerShell): certutil -decode afrokauf-android-release.jks.base64.txt afrokauf-android-release.jks; '
       'on Mac/Linux (Terminal): base64 -d afrokauf-android-release.jks.base64.txt > afrokauf-android-release.jks.',
       'Check that keystore.properties and afrokauf-android-release.jks are next to the file settings.gradle.kts.',
       'Build › Build App Bundle(s) / APK(s) › Build APK(s) – or in the Terminal: gradlew assembleRelease (Windows) / ./gradlew assembleRelease (Mac/Linux).',
       'The signed app is in android/app/build/outputs/apk/release/app-release.apk. Rename it to AfroKauf-Shop-<version>.apk.'])
h2('B5. A new app version')
steps(['In android/app/build.gradle.kts raise versionCode (1 → 2 → 3 …) and versionName (“1.0” → “1.1”). Also change VERSION in MainActivity.kt (BuildInfo).',
       'Build as in B4 (or let GitHub build it, B6).',
       'Send the new APK. Installing it over the old app keeps the shop connection.'])
h2('B6. Let GitHub build the app automatically')
para('The repository has a workflow “Android app” that builds the APK whenever something in erp/android changes. Without the key it builds a test version; with these four secrets it builds the signed version:')
steps(['GitHub › the repository › Settings › Secrets and variables › Actions › New repository secret.',
       'AK_KEYSTORE_BASE64: paste the whole content of afrokauf-android-release.jks.base64.txt.',
       'AK_KEYSTORE_PASSWORD and AK_KEY_PASSWORD: the password from keystore.properties.',
       'AK_KEY_ALIAS: afrokauf.',
       'Actions › Android app › Run workflow. When it is green, download “afrokauf-shop-app” under Artifacts.'])
h2('B7. Later: the Play Store')
table(['Step', 'What', 'Note'], [
    ['1', 'Google Play developer account', '25 US dollars once; identity check'],
    ['2', 'Privacy policy page on the AfroKauf website', 'The app stores only the shop address; the Shop Manager data stays in the shop’s Google Sheet'],
    ['3', 'Store listing: icon, 2–8 screenshots, short and long text', 'Use the screenshots in this guide'],
    ['4', 'Closed test: at least 12 testers for 14 days', 'Rule for new personal accounts – the pilot shops and the team can be the testers'],
    ['5', 'Production release', 'Upload an Android App Bundle (gradlew bundleRelease) signed with the same key'],
], widths=[1.2, 7, 8.3])
para('Google has announced that from 2027 Android developers must register even for apps shared outside the Play Store. '
     'Registering the AfroKauf developer account early keeps the APK route open.')
h2('B8. How the app works (for a developer)')
bullets(['Kotlin, one activity (MainActivity) with a WebView. Minimum Android 7 (API 24), target Android 15 (API 35).',
         'The connect and offline pages are inside the app (assets/connect.html, offline.html), served through WebViewAssetLoader.',
         'The bridge “AKBridge” (WebMessageListener) is offered only to the shop page (*.googleusercontent.com) and the app’s own pages. Commands: scan, connect, disconnect, info, retry.',
         'Scanning uses the Google code scanner (ML Kit, Google Play services) – no camera permission. The camera permission is only for the web-camera fallback.',
         'Links outside Google (WhatsApp, phone, email) open in their own apps.',
         'Tests: node erp/tests/android_pages_test.js (QR, connect page, bridge) – see erp/README.md.'])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
