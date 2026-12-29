# Teleprompter

No version may have less than the one before it: `.github/workflows/teleprompter-html.yml` refuses an HTML file in which something is missing.

The whole app is `index.html`. The studio for computers is `studio/index.html` at the top of the repo; it is also the `Teleprompter.html` in the downloads. Change only `teleprompter/index.html`: then run `sh studio/build.sh`, which makes the studio from it: the same page without the manifest, with its own title, and with the PDF reader (`pdf/`, PDF.js by Mozilla, Apache License 2.0) packed in. The studio has its own `sw.js`, which lets it open without internet after the first visit. Everything it needs is in this folder, and nothing here is shared with the other projects in this repo.

Paste a script or upload a `.txt` file. Scripts and settings are stored in the browser on that device only.

## Camera mode (read and record)

Shows the front camera full screen with the script floating over it, close to the lens. The text has no background, and it is not part of the recorded video.

- **Red button**: 3-2-1 countdown, then recording and scrolling start together. Tap again to stop, watch the take and save it.
- **Tap the text** to pause or continue scrolling. **Drag it** to move through the script. Recording carries on either way.
- **Aa**: text size, speed, width and height of the text, and an optional darkening of the picture.
- **Look**: picture presets (Deep skin, Chocolate, Golden, Studio, Low light) with sliders, recorded into the video. Brightening scales the colours together, so skin keeps its own tone. **Screen light** turns the edges of the screen into a warm lamp.
- **Aa → Camera / Microphone**: choose which one to use, for example a USB webcam or a wireless microphone. The camera list shows when there is more than one. The choice is remembered.
- **Aa → Microphone**: three switches for the recorded sound: clear background noise, even volume, fuller voice. `voice/voice.c` with RNNoise does it, compiled into the iPhone app and, as WebAssembly inside `index.html` (`voice/build.sh`), into the page. If it cannot start, the sound is recorded as it comes.
- **Save or send**: opens the phone's share menu (Photos, Google Drive, WhatsApp and so on).
- **Top**: back to the start. **Scroll**: practise without recording. **Flip**: front or back camera.

The camera needs an `https://` page (or `localhost`). It does not work from a saved file.

An iPhone web page can't draw over Apple's own Camera app, which is why recording is built in here.

## Text-only screen

For a second screen or a beamsplitter rig: large scrolling text, mirroring, black or green backdrop, reading guide arrows, paragraph jumps, optional camera background.

Keys: `Space`/`Enter` play or pause, `↑`/`↓` speed, `←`/`→` sentence, `Page Up`/`Page Down` paragraph, `+`/`-` text size, `M` mirror, `C` camera, `F` fullscreen, `R` record (camera mode), `Esc` back. In camera mode `→` or `Page Down` pauses and continues, and `←` or `Page Up` goes back to the start of the sentence, which is what presentation clickers send.

## Remote control

Open the same page on a second device and tap "Use this device as the remote control instead". Pair by copying one code each way (Remote → Generate pairing code in the text-only screen). The devices talk directly over WebRTC; a public Google STUN server helps them find each other, and no script text is sent.

## Installing as an app

- **iPhone**: open the link in Safari, Share → **Add to Home Screen**. If recording misbehaves from the icon, use the link in Safari itself.
- **Android**: open the link in Chrome and tap **Install** on the page.

`manifest.webmanifest`, `sw.js` and the icons exist only for this. Once installed it opens without internet.

## Android and iPhone apps

- `android/`: Android app. `ios/`: iPhone app (Xcode project). Both show the online page, so page updates arrive without reinstalling, and carry a copy of `index.html` for when there is no internet.
- `.github/workflows/teleprompter-apps.yml` builds both, tests them, and publishes the downloads from `main` as release `teleprompter-v<version>`. Raise `VERSION` there (and in both projects) for a new release.
- The APK is signed with a throwaway test key, so a newer APK needs the old app uninstalled first. The iPhone file is unsigned.
- Installing: see `INSTALL.md`.

## Hosting

GitHub Pages publishes the `main` branch. Address: https://emisembe.github.io/quote-script/teleprompter/

The small `index.html` and `teleprompter.html` at the top of the repo only forward older links here.
