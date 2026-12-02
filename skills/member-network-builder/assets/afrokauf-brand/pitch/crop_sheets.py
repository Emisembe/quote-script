#!/usr/bin/env python3
"""Make <name>-c.png: the Google-Sheets-like screenshots cut down to the cells that hold data (for slides).
    python3 crop_sheets.py <screenshot folder>"""
import pathlib
import sys
from PIL import Image

D = pathlib.Path(sys.argv[1])
S = 1.5  # deviceScaleFactor in make_screens.js
for f in sorted(D.glob('*.png')):
    if not (f.stem.startswith('sm-') or f.stem.startswith('hub-')) or f.stem.endswith('-c') or 'dialog' in f.stem or 'menu' in f.stem:
        continue
    im = Image.open(f).convert('RGB')
    w, h = im.size
    top, bottom, left = int(144 * S), h - int(40 * S), int(46 * S)
    g = im.convert('L').load()
    last_y, last_x = top, left
    for y in range(top, bottom, 2):
        for x in range(left, w, 2):
            p = g[x, y]
            if p < 110 or (90 < p < 160 and y > top + 30):   # text, or the green header band
                last_y = max(last_y, y)
                last_x = max(last_x, x)
    cut_y = min(bottom, last_y + int(30 * S))
    cut_x = min(w, last_x + int(20 * S))
    out = im.crop((0, 0, cut_x, cut_y))
    out.save(D / (f.stem + '-c.png'))
    print(f.stem, out.size)
