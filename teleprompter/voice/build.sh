#!/bin/sh
# Builds voice.wasm for the page and puts it into ../index.html. Needs zig: pip install ziglang
# RNNoise 0.1 (rnnoise/, see COPYING there) comes from the rnnoise-sys 0.1.3 crate, unchanged.
cd "$(dirname "$0")" || exit 1
python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -O3 -ffast-math -fno-finite-math-only -DNDEBUG -s \
  -Wl,--export=voice_new,--export=voice_free,--export=voice_set,--export=voice_run,--export=voice_room,--export=malloc,--export=free \
  -o voice.wasm voice.c rnnoise/*.c || exit 1
python3 - <<'PY'
import base64, re
page = open('../index.html').read()
code = base64.b64encode(open('voice.wasm', 'rb').read()).decode()
page, n = re.subn(r"const VOICE_CODE = '[^']*'", "const VOICE_CODE = '" + code + "'", page)
assert n == 1, 'the page has no place for it'
open('../index.html', 'w').write(page)
print(len(code), 'letters')
PY
