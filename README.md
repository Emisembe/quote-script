# quote-script

This repo has two unrelated tools in it:

- `quote.js`: a price-quote calculator, the original purpose of this repo.
- `teleprompter.html`: the whole teleprompter app in one file, described below.

## Teleprompter

Paste a script or upload a `.txt` file. Scripts and settings are stored in the browser on that device only.

### Camera mode (read and record)

Shows the front camera full screen with the script floating over it, close to the lens. The text has no background, and it is not part of the recorded video.

- **Red button**: 3-2-1 countdown, then recording and scrolling start together. Tap again to stop, watch the take and save it.
- **Tap the text** to pause or continue scrolling. **Drag it** to move through the script. Recording carries on either way.
- **Aa**: text size, speed, height of the text area, and an optional darkening of the picture.
- **Top**: back to the start. **Scroll**: practise without recording. **Flip**: front or back camera.

The camera needs an `https://` page (or `localhost`). It does not work from a saved file.

An iPhone web page can't draw over Apple's own Camera app, which is why recording is built in here.

### Text-only screen

For a second screen or a beamsplitter rig: large scrolling text, mirroring, black or green backdrop, reading guide arrows, paragraph jumps, optional camera background.

Keys: `Space`/`Enter` play or pause, `↑`/`↓` speed, `Page Up`/`Page Down` paragraph, `+`/`-` text size, `M` mirror, `C` camera, `F` fullscreen, `R` record (camera mode), `Esc` back.

### Remote control

Open the same page on a second device and tap "Use this device as the remote control instead". Pair by copying one code each way (Remote → Generate pairing code in the text-only screen). The devices talk directly over WebRTC; a public Google STUN server helps them find each other, and no script text is sent.

### iPhone

Open the hosted link in Safari. Share → **Add to Home Screen** gives a full-screen icon. If recording misbehaves from the icon, use the link in Safari itself.

## Hosting

GitHub Pages publishes the `main` branch by itself (Settings → Pages → Deploy from a branch). `index.html` only forwards to `teleprompter.html`.
