#!/usr/bin/env bash
# Make the app's signing key ONCE and keep it forever, outside git. Lost key = every user must uninstall and reinstall.
#   scripts/make_keystore.sh <folder outside the repo> <alias> "<Your name or organisation>"
# Writes: release.jks, keystore.properties (copy next to the Android project, never commit), release.jks.base64.txt
# (store in your private Drive and as GitHub secret <KEY_ENV>_KEYSTORE_BASE64; Drive refuses .jks uploads).
set -euo pipefail
OUT=${1:?folder}; ALIAS=${2:-app}; NAME=${3:-App}
mkdir -p "$OUT"; cd "$OUT"
[ -e release.jks ] && { echo "release.jks already exists - never make a second key for the same app"; exit 1; }
PASS=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 20)
keytool -genkeypair -v -keystore release.jks -alias "$ALIAS" -keyalg RSA -keysize 4096 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" -dname "CN=$NAME"
printf 'storeFile=release.jks\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' "$PASS" "$ALIAS" "$PASS" > keystore.properties
base64 -w0 release.jks > release.jks.base64.txt
echo "Done. Password is in keystore.properties. Copy release.jks + keystore.properties next to the Android project (git ignores them)."
