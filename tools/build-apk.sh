#!/usr/bin/env bash
# Builds the Android app (APK) from the same files as the web app:
#   docs/            -> the member app screens
#   android/web/     -> Android-only setup screen and config.js
#   demo/ (rebuilt)  -> the demo, as demo.html
# Needs Java 17+, Gradle and the Android SDK (ANDROID_HOME). Output: dist/Cooperative-Member-App-<version>.apk
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?set ANDROID_HOME to the Android SDK folder}"
node tools/build-demo.js
WWW=android/app/src/main/assets/www
rm -rf "$WWW" && mkdir -p "$WWW"
cp -r docs/icons docs/index.html docs/app.js docs/texts.js docs/styles.css docs/manifest.webmanifest "$WWW"/
cp android/web/config.js android/web/setup.html "$WWW"/
cp demo/Cooperative-Manager-Demo.html "$WWW"/demo.html
# Launcher icons from the app icon.
python3 - <<'PY'
from PIL import Image
src = Image.open('docs/icons/icon-512.png').convert('RGBA')
for name, px in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    import os
    d = f'android/app/src/main/res/mipmap-{name}'
    os.makedirs(d, exist_ok=True)
    src.resize((px, px), Image.LANCZOS).save(f'{d}/ic_launcher.png')
PY
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
(cd android && gradle --no-daemon -q --max-workers=1 assembleRelease)
VER=$(sed -n "s/.*versionName '\(.*\)'.*/\1/p" android/app/build.gradle)
mkdir -p dist
cp android/app/build/outputs/apk/release/app-release.apk "dist/Cooperative-Member-App-$VER.apk"
echo "Saved dist/Cooperative-Member-App-$VER.apk"
