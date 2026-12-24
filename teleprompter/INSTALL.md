# Install the teleprompter

**Android: `Teleprompter-Android.apk`**
1. Open this page on the Android phone and tap the file.
2. Open the download. If Android asks, allow your browser to install apps.
3. Tap Install. Play Protect may warn because the app isn't from the Play Store.

**Android from your own computer, with Android Studio**
1. File, New, Project from Version Control. Address: `https://github.com/Emisembe/quote-script`
2. Then File, Open, and choose the folder `teleprompter/android` inside it. Wait until it finishes loading.
3. To put it straight on your phone: turn on USB debugging on the phone, connect the cable, press Run.
4. To get an APK file: Build, Build APK(s).

An app installed this way and one from the download above are signed differently, so uninstall one before installing the other.

**iPhone: `Teleprompter-iPhone-unsigned.ipa`**

Apple doesn't let an iPhone install this file directly. It has to be signed with an Apple ID first:
- With a Mac: open `teleprompter/ios/Teleprompter.xcodeproj` in Xcode, choose your Apple ID under Signing, connect the iPhone and press Run.
- With a free Apple ID the app stops after 7 days and must be installed again. A paid Apple Developer account removes that limit and allows TestFlight and the App Store.

**Computer: `Teleprompter.html`**

Open it in a browser. For the camera, use https://emisembe.github.io/quote-script/teleprompter/ instead.

**Interview mode (from version 2.0)**

Tap Interview in camera mode. The back camera films your guest, the front camera films you, and both go into one video.
- iPhone: needs the app, version 2.0 or newer, and an iPhone XS, XR or newer. It does not work in the iPhone's browser.
- Android and computers: works where the device can open two cameras at once. Many Android phones cannot; the page then says so and goes on with one camera.
- Record in parts and save each one: a video that is still being recorded is lost if the app crashes.
