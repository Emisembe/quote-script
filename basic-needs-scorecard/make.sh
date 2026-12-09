#!/bin/sh
# Joins the parts in src/ into the one Code.gs file the user pastes into Apps Script.
cd "$(dirname "$0")" && cat src/*.gs > Code.gs && cp Code.gs tests/Code.js && echo "Code.gs: $(wc -l < Code.gs) lines"
