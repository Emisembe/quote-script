#!/usr/bin/env python3
"""Build "AfroKauf Shop app for Android – install and connect" as a .docx (uploaded to Drive as a Google Doc).
    python3 build_android_app_guide_docx.py <out.docx> [screenshot folder]
For shops (install, connect, daily use) and for AfroKauf (updates, signing key, Play Store later). Plain English.
"""
import pathlib
import sys

_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_here.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))

OUT = pathlib.Path(sys.argv[1])
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None


def shot(name, width, caption):
    if SHOTS and (SHOTS / name).exists():
        image(SHOTS / name, width, caption)


doc.add_heading('AfroKauf Shop app for Android – install and connect', level=0)
para('The Android app is the Shop Manager phone app with an AfroKauf icon, full screen and the phone’s own fast barcode scanner. '
     'It works exactly like the web app and uses the same sheet. iPhone users keep using the web app.')
para('Version 1.0, December 2026. File: AfroKauf-Shop-1.0.apk (folder “13 Shop Manager (ERP pilot)” › Android app).')

h1('1. What is different from the web app')
table(['', 'Web app (any phone)', 'Android app'], [
    ['Open', 'Bookmark / home-screen link', 'AfroKauf icon, full screen, no browser bar'],
    ['Connect to the shop', 'Open the /exec address', 'Scan a QR code once'],
    ['Scan barcodes', 'Web camera (slower, sometimes blocked)', 'The phone’s own Google scanner (fast, no camera permission)'],
    ['Updates', 'New version in Apps Script', 'The same: the app shows the newest web app at once'],
    ['Data', 'In the shop’s sheet', 'The same sheet – nothing is stored in the app except the shop address'],
], widths=[3.6, 6.2, 6.7])

h1('2. Install (pilot: without the Play Store)')
steps([('Get the file: ', 'AfroKauf sends the file AfroKauf-Shop-1.0.apk by WhatsApp or as a Google Drive link.'),
       ('Open it on the phone: ', 'tap the file. Android asks to allow installing apps from this source (WhatsApp, Drive or Files). '
        'Tap Settings › allow › back.'),
       ('Install: ', 'tap Install. If Google Play Protect asks, choose “Install anyway” – the app is new and not yet in the Play Store.'),
       ('Open “AfroKauf Shop”: ', 'the green AfroKauf bag icon is on the home screen.')])
note('Only install the APK that AfroKauf sends you. Never install a copy from another website.')

h1('3. Connect the app to your shop (once)')
steps([('On the computer: ', 'open your Shop Manager sheet › menu AfroKauf Shop Manager › Connect the Android app (QR code). '
        '(If the menu says “First publish the app”, do part 4 of the pilot guide first.)'),
       ('On the phone: ', 'open the app › Scan the QR code › point the phone at the screen.'),
       ('Done: ', 'the PIN screen of your shop appears. Staff log in with the Staff PIN as before.')])
para('No QR code at hand? Paste the phone app address (it starts with https://script.google.com/macros/s/ and ends with /exec) and tap Connect.')
shot('android-qr-dialog.png', 7, 'The QR code in the sheet (menu › Connect the Android app).')
shot('android-connect.png', 7, 'The app’s connect screen.')
note('The QR code is the address of your shop’s phone app. Anyone with it still needs the Staff PIN, but do not post it publicly.')

h1('4. Daily use')
bullets([('Scan: ', 'tap the scan button next to the search field. The phone’s scanner opens; point it at the barcode. '
          'The product opens, then choose Goods in, Count, Waste and so on – exactly as in the web app.'),
         ('Hand scanner: ', 'a Bluetooth scanner works too: it types the code into the search field.'),
         ('Change shop: ', 'at the bottom of the screen, “Change shop” disconnects the phone (for example when a phone moves to another shop).'),
         ('No internet: ', 'the app shows “The shop could not be reached” with Try again. The app needs internet, like the web app.')])
shot('android-app-scanned.png', 7, 'After scanning: the product opens. “Change shop” is at the bottom.')

h1('5. For AfroKauf: updates and the signing key')
h2('5.1 Most changes need no new app')
para('The app only shows the shop’s web app. Every change in App.html or Code.gs reaches all Android phones as soon as the shop deploys a '
     'New version in Apps Script. A new APK is only needed when the app itself changes (icon, scanner, new phone features).')
h2('5.2 The signing key – keep it safe')
para('Android only installs an update when it is signed with the same key as the first version. The key is in the private folder '
     '“Android signing key (private)”: the file afrokauf-android-release.jks and keystore.properties with its password.')
bullets(['Keep both files private. Never send them to shops and never put them in the code repository.',
         'Make a second copy (for example on a USB stick in a safe place). If the key is lost, phones must uninstall the app and install it again.',
         'For automatic builds on GitHub: add four repository secrets (Settings › Secrets and variables › Actions): '
         'AK_KEYSTORE_BASE64 (the .jks file in base64), AK_KEYSTORE_PASSWORD, AK_KEY_ALIAS (afrokauf), AK_KEY_PASSWORD. '
         'Then every change in erp/android builds a signed APK under Actions › Android app.'])
h2('5.3 New app version')
steps(['Raise versionCode (2, 3, …) and versionName in erp/android/app/build.gradle.kts.',
       'Build: ./gradlew assembleRelease (or run the GitHub workflow).',
       'Send the new APK to the shops. Installing it over the old app keeps the shop connection.'])

h1('6. Later: the Play Store')
table(['Step', 'What', 'Note'], [
    ['1', 'Google Play developer account', '25 US dollars once; identity check'],
    ['2', 'Privacy policy page on the AfroKauf website', 'The app stores only the shop address; the Shop Manager data stays in the shop’s Google Sheet'],
    ['3', 'Store listing: icon, 2–8 screenshots, short and long text', 'We have the icon and screenshots'],
    ['4', 'Closed test: at least 12 testers for 14 days', 'Rule for new personal accounts – the pilot shops and the team can be the testers'],
    ['5', 'Production release', 'Upload an Android App Bundle (./gradlew bundleRelease) signed with the same key'],
], widths=[1.2, 7, 8.3])
para('Google has announced that from 2027 Android developers must register even for apps shared outside the Play Store. '
     'Registering the AfroKauf developer account early keeps the APK route open.')

h1('7. Problems and answers')
table(['Problem', 'Answer'], [
    ['“App not installed”', 'An app with the same name but another key is installed (e.g. a test version). Uninstall it, then install again.'],
    ['Play Protect warns', 'Normal for apps outside the Play Store. Choose “Install anyway” only for the file from AfroKauf.'],
    ['Scanner does not open', 'The phone has no Google Play services: the app uses the web camera instead (allow the camera when asked).'],
    ['“This is not a Shop Manager address”', 'Scan the QR code from the sheet menu again, or copy the full /exec address.'],
    ['The app shows old screens', 'The shop must deploy a New version in Apps Script (Deploy › Manage deployments).'],
    ['Phone given to another shop', 'Change shop at the bottom of the app, then scan the new shop’s QR code.'],
], widths=[5.5, 11])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
