#!/bin/sh
# Makes studio/index.html, the one-file version for a computer, from teleprompter/index.html.
# The PDF reader is packed into it, so that it works without the internet.
cd "$(dirname "$0")/.." && python3 -I - <<'P'
import base64, gzip
s = open('teleprompter/index.html').read()
def swap(a, b):
    global s
    assert s.count(a) == 1, a
    s = s.replace(a, b)
swap('<link rel="manifest" href="manifest.webmanifest">\n', '')
swap('<title>Teleprompter</title>', '<title>Teleprompter Studio</title>')
for name in ('main', 'worker'):
    code = base64.b64encode(gzip.compress(open(f'teleprompter/pdf/{name}.mjs', 'rb').read(), 9, mtime=0)).decode()
    swap(f'<script type="text/plain" id="pdf-{name}"></script>', f'<script type="text/plain" id="pdf-{name}">{code}</script>')
open('studio/index.html', 'w').write(s)
P
