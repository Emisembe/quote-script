#!/usr/bin/env python3
"""Build the offline version of the AfroKauf Market Map: one HTML file with the data and fonts inside.

    python3 build/offline.py      # writes AfroKauf-Market-Map-offline.html

Open the file in Chrome, Edge, Firefox or Safari. No internet needed.
Numbers and shop lists you save offline stay in that browser on that computer.
"""
import base64, json, pathlib, re
HERE = pathlib.Path(__file__).resolve().parent.parent
FONTS = HERE.parent / 'afrokauf-brand' / 'fonts'
s = (HERE / 'index.html').read_text(encoding='utf-8')
dj = (HERE / 'districts.json').read_text(encoding='utf-8')
pc = (HERE / 'places.csv').read_text(encoding='utf-8')
assert '</script' not in dj and '</script' not in pc

# 1. fonts inside the file (Bricolage Grotesque; Inter falls back to the system font)
s = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', s)
s = re.sub(r'<link href="https://fonts.googleapis.com[^>]*>', '', s)
face = lambda w, f: "@font-face{font-family:'Bricolage Grotesque';font-weight:%d;font-display:swap;src:url(data:font/ttf;base64,%s) format('truetype')}" % (
    w, base64.b64encode((FONTS / f).read_bytes()).decode())
s = s.replace('<style>', '<style>' + face(600, 'BricolageGrotesque-SemiBold.ttf') + face(800, 'BricolageGrotesque-ExtraBold.ttf'), 1)

# 2. data inside the file instead of fetch()
old = "const [dj,pc]=await Promise.all([get('districts.json').then(r=>r.json()),get('places.csv').then(r=>r.text())]);"
assert old in s
s = s.replace(old, "const dj=JSON.parse(document.getElementById('data-districts').textContent),pc=document.getElementById('data-places').textContent;")
data = ('<script type="application/json" id="data-districts">' + dj + '</script>\n'
        '<script type="text/plain" id="data-places">' + pc + '</script>\n')
s = s.replace('<script>', data + '<script>', 1)

# 3. no online-only parts: the live-edit helper script
s = re.sub(r'<script type="module">const h=self\.claude\?\.hot.*?</script>', '', s, flags=re.S)

# 4. a short note under the header
note = ('<p style="font-size:14px;opacity:.85">Offline version. Works without internet. '
        'What you save here stays in this browser on this computer, and does not change the online map.</p>')
s = s.replace('If you do business, you have to know where the market is.</p>',
              'If you do business, you have to know where the market is.</p>' + note, 1)
s = s.replace('<title>AfroKauf Market Map</title>', '<title>AfroKauf Market Map (offline)</title>')
out = HERE / 'AfroKauf-Market-Map-offline.html'
out.write_text(s, encoding='utf-8')
print(out, round(out.stat().st_size / 1e6, 2), 'MB')
