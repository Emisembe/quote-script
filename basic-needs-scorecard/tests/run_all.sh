#!/bin/sh
# Rebuilds Code.gs from src/ and runs both test suites.
set -e
cd "$(dirname "$0")/.." && ./make.sh && node tests/workflows.js | grep -v "^     " && node tests/verify.js | tail -1
