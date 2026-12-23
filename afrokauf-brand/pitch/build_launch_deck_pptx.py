#!/usr/bin/env python3
"""AfroKauf online launch deck (English): the story from the Vision deck plus the member benefits and real screens
from Pitch v2, with click animations, fade transitions and the full speaker script in the notes.
    python3 build_launch_deck_pptx.py <image folder> <screens folder> <out folder> [en de fr] [live] [video]
live (default): one slide per topic, click animations, the full speaker script with [CLICK] marks and stage directions.
video: for Google Slides 'turn into video' (it reads the speaker notes aloud). Every click step becomes its own slide with
only the words for that step, stage directions removed and live-only lines (chat, Q&A) replaced via VIDEO in the text
files, so picture and voice stay together.
<image folder>: verbund-reverse.png, verbund-color.png, founder-photo.png (round PNG; keep it outside the repository).
<screens folder>: the screenshots named in launch_deck_text*.py (e.g. s06_07.jpg from Pitch v2, md-report-c.jpg from the Market Data sheet);
German and French screens in the subfolders de/ and fr/ (taken from Pitch v2 Deutsch / Français).
Uses the drawing helpers and the animation code of build_unity_deck_pptx.py.
"""
import importlib
import importlib.util
import math
import pathlib
import re
import sys
import tempfile

from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Pt

HERE = pathlib.Path(__file__).parent
_spec = importlib.util.spec_from_file_location('unity', HERE / 'build_unity_deck_pptx.py')
U = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(U)
C, px, bg, shape, label, text, one, line, head, card, band, fit, n_lines, icon, Anim = (
    U.C, U.px, U.bg, U.shape, U.label, U.text, U.one, U.line, U.head, U.card, U.band, U.fit, U.n_lines, U.icon, U.Anim)
sys.path.insert(0, str(HERE))
TEXTS = {'en': 'launch_deck_text', 'de': 'launch_deck_text_de', 'fr': 'launch_deck_text_fr'}
T = None   # the text module of the language being built

U.ICONS.update({
    'phone': '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M10.5 18.5h3"/>',
    'chart': '<path d="M3 21h18"/><path d="M6 17v-5M11 17V8M16 17v-8M21 17V5"/>',
    'mega': '<path d="M3 10v4h3l6 4V6L6 10Z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
    'search': '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5.5 5.5"/>',
    'star': '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
})


def foot(slide, n, dark=False):
    one(slide, 128, 990, 900, 30, T.FOOTER, 22, False, 'ondark' if dark else 'soft')
    one(slide, 1592, 990, 200, 30, str(n), 22, False, 'ondark' if dark else 'soft', align='right')


def screen(name):
    for d in ((SCREENS / T.LANG) if T.LANG != 'en' else SCREENS, SCREENS):
        for ext in ('.jpg', '.png'):
            f = d / (name + ext)
            if f.exists():
                return f
    raise SystemExit('missing screenshot: %s' % name)


def framed(slide, name, kind, x, y, w, h, caption=None):
    """screenshot inside a phone or a browser frame, fitted into the box (x, y, w, h)"""
    f = screen(name)
    iw, ih = Image.open(f).size
    cap = 34 if caption else 0
    bw, bh = w, h - cap
    pad, top = (14, 14) if kind == 'phone' else (10, 34)
    s = min((bw - 2 * pad) / iw, (bh - top - pad) / ih)
    pw, ph = iw * s, ih * s
    fw, fh = pw + 2 * pad, ph + top + pad
    fx, fy = x + (w - fw) / 2, y + (bh - fh) / 2
    fr = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, fx, fy, fw, fh, 'ink', None, 28 if kind == 'phone' else 14)
    del fr
    if kind != 'phone':
        for i, col in enumerate(('clay', 'gold', 'green2')):
            shape(slide, MSO_SHAPE.OVAL, fx + 16 + i * 20, fy + 11, 12, 12, col)
    slide.shapes.add_picture(str(f), px(fx + pad), px(fy + top), px(pw), px(ph))
    if caption:
        one(slide, x, y + h - 28, w, 28, caption, 20, True, 'soft', align='center')


# ------------------------------------------------------------------ layouts
def hub(slide, cx, cy, r=170):
    """The shared AfroKauf name in the middle of the ring – not one person."""
    shape(slide, MSO_SHAPE.OVAL, cx - r, cy - r, 2 * r, 2 * r, 'cream', 'gold', width=4)
    lw = 2 * r - 56
    lh = lw * 542 / 2018
    slide.shapes.add_picture(str(IMG / 'verbund-color.png'), px(cx - lw / 2), px(cy - lh / 2), px(lw), px(lh))


def l_cover(slide, s, a, n):
    bg(slide, 'green')
    slide.shapes.add_picture(str(IMG / 'verbund-reverse.png'), px(128), px(110), px(520), px(140))
    ts = fit(s['title'], 860, 280, 96, True, 1.12)
    one(slide, 128, 300, 860, 290, s['title'], ts, True, 'cream', name='Title', anchor='bottom')
    one(slide, 128, 620, 820, 170, s['lead'], 32, False, 'ondark')
    one(slide, 128, 840, 900, 40, s['presenter'], 26, True, 'gold')
    cx, cy, r = 1440, 540, 320
    a.click()
    for i in range(10):
        ang = 2 * math.pi * i / 10 - math.pi / 2
        if i:
            a.also(i * 140)
        line(slide, cx + 160 * math.cos(ang), cy + 160 * math.sin(ang), cx + (r - 60) * math.cos(ang), cy + (r - 60) * math.sin(ang), 'gold', 1.5)
        x, y = cx + r * math.cos(ang), cy + r * math.sin(ang)
        shape(slide, MSO_SHAPE.OVAL, x - 60, y - 60, 120, 120, 'green2', 'gold', width=2)
        icon(slide, 'shop', 'cream', x - 32, y - 34, 64)
    a.also(1600)
    hub(slide, cx, cy)
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


def l_cards(slide, s, a, n):
    dark = s.get('dark')
    bg(slide, 'green' if dark else 'cream')
    y = head(slide, s, dark=dark)
    k = len(s['cards'])
    cols = s.get('cols') or (k if k <= 4 else 3)
    rows = -(-k // cols)
    gap = 32
    w = (1664 - gap * (cols - 1)) / cols
    bottom = 950
    h = (bottom - y - gap * (rows - 1)) / rows
    for i, (t, body, ic) in enumerate(s['cards']):
        a.click('fly')
        card(slide, 128 + (i % cols) * (w + gap), y + (i // cols) * (h + gap), w, h, t, body, ic, dark=dark,
             tsize=40 if rows == 1 else 30, bsize=32 if rows == 1 else 24)
    if dark:
        slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))
    foot(slide, n, dark)


def l_bignum(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    a.click()
    box = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 128, y, 900, 430, 'green', None, 24)
    del box
    b0, b1 = (b.replace(' ', '\u00a0') for b in s['big'])
    def wfit(t, size, w):
        while size > 30 and U._font(size, True).getlength(t) * 1.12 > w:
            size -= 1
        return size
    one(slide, 180, y + 50, 800, 90, b0, wfit(b0, 64, 740), True, 'ondark')
    shape(slide, MSO_SHAPE.DOWN_ARROW, 190, y + 150, 50, 60, 'gold')
    one(slide, 180, y + 220, 800, 110, b1, wfit(b1, 88, 740), True, 'gold')
    one(slide, 180, y + 340, 800, 70, s['big_sub'], 28, False, 'cream')
    a.click('fly')
    paras = []
    for i, (b, t) in enumerate(s['bullets']):
        paras.append(([('■  ', 22, True, 'clay'), (b + ' ', 32, True, 'ink'), (t, 32, False, 'soft')], 26 if i else 0))
    text(slide, 1090, y + 10, 700, 430, paras)
    a.click()
    band(slide, y + 470, 150, s['reveal'], fill='gold')
    one(slide, 128, 945, 1664, 30, s['source'], 20, False, 'soft')
    foot(slide, n)


def l_path(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['stages'])
    gap = 96
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    for i, ((t, body), ic) in enumerate(zip(s['stages'], ('alone', 'people', 'crown'))):
        a.click('fly')
        x = 128 + i * (w + gap)
        if i:
            shape(slide, MSO_SHAPE.RIGHT_ARROW, x - gap + 18, y + h / 2 - 30, gap - 36, 60, 'gold')
        last = i == k - 1
        card(slide, x, y, w, h, t, body, ic, dark=last, tsize=40, bsize=30, fill='green' if last else None)
    a.click()
    band(slide, 820, 130, s['band'], fill='gold')
    foot(slide, n)


def l_numbers(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['items'])
    gap = 28
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    for i, (big, what, src) in enumerate(s['items']):
        a.click('fly')
        x = 128 + i * (w + gap)
        dark = i == 1
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, 'green' if dark else 'paper', None if dark else 'sand', 22)
        big = big.replace(' ', '\u00a0')
        bs = 64
        while bs > 30 and U._font(bs, True).getlength(big) * 1.12 > w - 70:
            bs -= 1
        one(slide, x + 28, y + 40, w - 56, 100, big, bs, True, 'gold' if dark else 'green')
        shape(slide, MSO_SHAPE.RECTANGLE, x + 28, y + 160, 54, 8, 'gold' if dark else 'clay')
        one(slide, x + 28, y + 190, w - 56, h - 300, what, fit(what, w - 56, h - 300, 32, True, 1.25), True, 'cream' if dark else 'ink')
        one(slide, x + 28, y + h - 90, w - 56, 70, src, 19, False, 'ondark' if dark else 'soft')
    a.click()
    band(slide, 820, 130, s['band'], fill='sand')
    foot(slide, n)


def l_city(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    a.click('fly')
    cols = [420, 270, 300, 300]
    x0, rh = 128, 64
    xs = [x0]
    for c in cols[:-1]:
        xs.append(xs[-1] + c)
    shape(slide, MSO_SHAPE.RECTANGLE, x0, y, sum(cols), rh + 10, 'green')
    for j, hd in enumerate(s['heads']):
        one(slide, xs[j] + 20, y + 6, cols[j] - 40, rh, hd, 24, True, 'cream', anchor='middle', align='left' if j == 0 else 'right')
    for i, row in enumerate(s['rows']):
        yy = y + rh + 10 + i * rh
        shape(slide, MSO_SHAPE.RECTANGLE, x0, yy, sum(cols), rh, 'paper' if i % 2 == 0 else 'cream')
        for j, v in enumerate(row):
            one(slide, xs[j] + 20, yy, cols[j] - 40, rh, v, 28 if j else 28, j == 0 or j == 3, 'ink' if j != 3 else 'green',
                anchor='middle', align='left' if j == 0 else 'right')
    a.click('fly')
    sx = x0 + sum(cols) + 40
    sw = 1792 - sx
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, sx, y, sw, rh * 7 + 10, 'green', None, 24)
    icon(slide, 'globe', 'gold', sx + 40, y + 40, 80)
    text(slide, sx + 40, y + 150, sw - 80, rh * 7 - 160, [([(s['side'][0].upper(), 22, True, 'gold')], 0),
                                                           ([(s['side'][1], 38, True, 'cream')], 12),
                                                           ([(s['side'][2], 28, False, 'ondark')], 10)])
    one(slide, 128, y + rh * 7 + 40, 1664, 80, s['note'], 20, False, 'soft')
    foot(slide, n)


def l_steps(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    w = (1664 - 2 * 40) / 3
    for i, (t, sub, items) in enumerate(s['steps']):
        a.click('fly')
        x = 128 + i * (w + 40)
        top = y + (2 - i) * 70
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, top, w, 950 - top, ['paper', 'green2', 'green'][i], 'sand' if i == 0 else None, 22)
        c = shape(slide, MSO_SHAPE.OVAL, x + 32, top + 30, 74, 74, 'gold')
        label(c, str(i + 1), 34, 'ink')
        dark = i > 0
        paras = [([(t, 38, True, 'cream' if dark else 'ink')], 0), ([(sub.upper(), 22, True, 'gold' if dark else 'clay')], 8)]
        for it in items:
            paras.append(([('■  ', 18, True, 'gold' if dark else 'clay'), (it, 27, False, 'ondark' if dark else 'soft')], 14))
        text(slide, x + 32, top + 128, w - 64, 950 - top - 150, paras)
    foot(slide, n)


def l_overview(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    cols, gap = 4, 28
    w = (1664 - (cols - 1) * gap) / cols
    h = (950 - y - gap) / 2
    for i, (t, body, ic) in enumerate(s['items']):
        if i == 0:
            a.click('fly')
        else:
            a.also(i * 180, 'fly')
        x, yy = 128 + (i % cols) * (w + gap), y + (i // cols) * (h + gap)
        dark = i in (3, 4, 5)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, w, h, 'green' if dark else 'paper', None if dark else 'sand', 20)
        c = shape(slide, MSO_SHAPE.OVAL, x + 26, yy + 26, 84, 84, 'gold' if dark else 'green')
        del c
        icon(slide, ic, 'ink' if dark else 'cream', x + 42, yy + 42, 52)
        one(slide, x + w - 80, yy + 30, 54, 40, str(i + 1), 30, True, 'gold' if dark else 'clay', align='right')
        text(slide, x + 26, yy + 132, w - 52, h - 150, [([(t, fit(t, w - 52, 50, 34, True, 1.2, 22), True, 'cream' if dark else 'ink')], 0),
                                                        ([(body, fit(body, w - 52, h - 220, 25, False, 1.3, 17), False, 'ondark' if dark else 'soft')], 8)])
    foot(slide, n)


def l_shots(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s, w=1664)
    shots = s['shots']
    wide = len(shots) == 1 or all(k == 'desktop' for _, k, _ in shots)
    bw = 640 if wide else 560
    # bullets: one click each, except the last ones share the last click when there are more bullets than clicks
    clicks = s['notes'].count(T.CLICK)
    groups = [[] for _ in range(clicks)]
    for i, b in enumerate(s['bullets']):
        groups[min(i, clicks - 1)].append(b)
    # screenshots shown with the first click, the rest of the screens with the following clicks
    sx = 128 + bw + 48
    sw = 1792 - sx
    sh = 950 - y - 10
    if len(shots) == 1:
        boxes = [(sx, y, sw, sh)]
    elif all(k == 'phone' for _, k, _ in shots):
        g = 20
        ww = (sw - g * (len(shots) - 1)) / len(shots)
        boxes = [(sx + i * (ww + g), y, ww, sh) for i in range(len(shots))]
    elif wide:
        g = 24
        hh = (sh - g) / 2
        boxes = [(sx, y + i * (hh + g), sw, hh) for i in range(len(shots))]
    else:   # one desktop + phones
        dw = sw * (0.58 if len(shots) > 2 else 0.68)
        g = 20
        rest = len(shots) - 1
        pw = (sw - dw - g * rest) / rest
        boxes = [(sx, y, dw, sh)] + [(sx + dw + g + i * (pw + g), y, pw, sh) for i in range(rest)]
    size = 28
    while size > 18 and sum(n_lines(b + ' ' + t, size, bw - 40) * size * 1.3 + 36 for b, t in s['bullets']) > 925 - y:
        size -= 1
    yy = y
    for gi, grp in enumerate(groups):
        a.click('fly')
        for b, t in grp:
            nl = n_lines(b + ' ' + t, size, bw - 40)
            hh = nl * size * 1.3 + 10
            shape(slide, MSO_SHAPE.RECTANGLE, 128, yy + 8, 8, 26, 'gold')
            text(slide, 150, yy, bw - 30, hh, [([(b + ' ', size, True, 'ink'), (t, size, False, 'soft')], 0)])
            yy += hh + 26
        # screens: spread over the clicks
        for k, ((name, kind, cap), box) in enumerate(zip(shots, boxes)):
            if min(k, clicks - 1) == gi:
                a.also(150)
                framed(slide, name, kind, *box, caption=cap)
    if s.get('caption'):
        one(slide, 128, 945, bw, 30, s['caption'], 20, False, 'soft')
    foot(slide, n)


def l_advice(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    gap = 28
    cw = (1180 - gap) / 2
    ch = (950 - y - gap) / 2
    for i, (t, body, ic) in enumerate(s['cards']):
        a.click('fly')
        card(slide, 128 + (i % 2) * (cw + gap), y + (i // 2) * (ch + gap), cw, ch, t, body, ic, tsize=30, bsize=23,
             fill='green' if i == 1 else None, dark=i == 1)
        if i == 1:
            a.also(200)
            framed(slide, s['shot'], 'desktop', 128 + 1180 + 40, y, 1792 - (128 + 1180 + 40), 950 - y, caption=s['shot_caption'])
    foot(slide, n)


def l_yours(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    a.click('fly')
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 1160, y, 630, 360, 'paper', 'sand', 22)
    one(slide, 1210, y + 50, 560, 70, s['shopname'], 52, True, 'green')
    one(slide, 1210, y + 130, 540, 36, s['city'], 26, False, 'soft')
    shape(slide, MSO_SHAPE.RECTANGLE, 1210, y + 190, 530, 4, 'sand')
    one(slide, 1210, y + 236, 200, 40, s['member_of'], 26, True, 'clay')
    slide.shapes.add_picture(str(IMG / 'verbund-color.png'), px(1420), px(y + 212), px(300), px(80))
    paras = []
    for i, (b, t) in enumerate(s['bullets'][:1]):
        paras.append(([('✓  ', 28, True, 'green2'), (b + ' ', 32, True, 'ink'), (t, 30, False, 'soft')], 0))
    text(slide, 128, y, 980, 110, paras)
    a.click('fly')
    paras = []
    for i, (b, t) in enumerate(s['bullets'][1:]):
        paras.append(([('✓  ', 28, True, 'green2'), (b + ' ', 32, True, 'ink'), (t, 30, False, 'soft')], 24 if i else 0))
    text(slide, 128, y + 130, 980, 950 - y - 130, paras)
    foot(slide, n)


def l_founder(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    photo = IMG / 'founder-photo.png'
    if photo.exists():
        slide.shapes.add_picture(str(photo), px(128), px(y), px(320), px(320))
        shape(slide, MSO_SHAPE.OVAL, 124, y - 4, 328, 328, None, 'gold', width=3)
    else:
        c = shape(slide, MSO_SHAPE.OVAL, 128, y, 320, 320, 'green', 'gold')
        label(c, 'ME', 96, 'gold')
    one(slide, 108, y + 340, 360, 70, s['subtitle'], 24, True, 'soft', align='center')
    X = 520
    w = (1792 - X - 28) / 2
    hh = 230
    a.click('fly')
    for i, ((t, body), ic) in enumerate(zip(s['points'], ('box', 'check', 'coins', 'phone'))):
        if i:
            a.also(i * 200, 'fly')
        card(slide, X + (i % 2) * (w + 28), y + (i // 2) * (hh + 24), w, hh, t, body, None, tsize=28, bsize=23)
        icon(slide, ic, 'clay', X + (i % 2) * (w + 28) + w - 76, y + (i // 2) * (hh + 24) + 22, 52)
    a.click()
    qy = y + 2 * hh + 48
    band(slide, qy, 950 - qy, s['quote'], fill='green', x=X, w=1792 - X)
    foot(slide, n)


def l_price(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    gap = 32
    w = (1664 - 2 * gap) / 3
    h = 750 - y
    for i, (nm, price, items) in enumerate(s['plans']):
        a.click('fly')
        x = 128 + i * (w + gap)
        dark = i == 1
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, 'green' if dark else 'paper', None if dark else 'sand', 22)
        one(slide, x + 36, y + 32, w - 72, 34, nm.upper(), 24, True, 'gold' if dark else 'clay')
        one(slide, x + 36, y + 76, w - 72, 80, price, 58, True, 'cream' if dark else 'ink')
        paras = []
        for j, it in enumerate(items):
            paras.append(([('✓  ', 22, True, 'gold' if dark else 'green2'), (it, 27, False, 'ondark' if dark else 'soft')], 14 if j else 0))
        text(slide, x + 36, y + 180, w - 72, h - 200, paras)
    a.click()
    band(slide, 775, 105, s['band'], fill='gold')
    one(slide, 128, 900, 1664, 60, s['note'], 21, False, 'soft')
    foot(slide, n)


def l_motto(slide, s, a, n):
    bg(slide, 'green')
    one(slide, 128, 110, 1664, 30, s['eyebrow'].upper(), 24, True, 'gold')
    a.click()
    ms = fit(s['motto'], 1500, 330, 80, True, 1.15)
    one(slide, 128, 170, 1500, 340, s['motto'], ms, True, 'cream', name='Title', anchor='middle')
    one(slide, 128, 530, 1500, 40, '— ' + s['origin'], 28, False, 'gold')
    w = (1664 - 32) / 2
    for i, (t, body) in enumerate(s['cards']):
        a.click('fly')
        x = 128 + i * (w + 32)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 630, w, 300, 'green2', None, 22)
        icon(slide, 'tick' if i == 0 else 'pen', 'gold', x + 36, 664, 64)
        text(slide, x + 36, 748, w - 72, 170, [([(t, 34, True, 'cream')], 0), ([(body, 26, False, 'ondark')], 10)])
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))
    foot(slide, n, dark=True)


def l_ladder(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['levels'])
    w = (1664 - 24 * (k - 1)) / k
    for i, (t, body) in enumerate(s['levels']):
        a.click('fly')
        x, top = 128 + i * (w + 24), y + (k - 1 - i) * 55
        fillc = 'green' if i >= k - 2 else ('green2' if i == k - 3 else 'paper')
        light = i >= k - 3
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, top, w, 880 - top, fillc, None if light else 'sand', 20)
        c = shape(slide, MSO_SHAPE.OVAL, x + 24, top + 24, 60, 60, 'gold')
        label(c, str(i + 1), 28, 'ink')
        text(slide, x + 24, top + 104, w - 48, 880 - top - 120, [([(t, 30, True, 'cream' if light else 'ink')], 0),
                                                              ([(body, fit(body, w - 48, 880 - top - 200, 23, False, 1.3, 16), False, 'ondark' if light else 'soft')], 10)])
    one(slide, 128, 905, 1664, 40, s['footer'], 26, True, 'clay')
    foot(slide, n)


def l_ask(slide, s, a, n):
    bg(slide, 'green')
    y = head(slide, s, dark=True)
    gap = 28
    cw = (1664 - 380 - 2 * gap - 40) / 3
    h = 820 - y
    for i, (t, body, ic) in enumerate(s['cards']):
        a.click('fly')
        card(slide, 128 + i * (cw + gap), y, cw, h, t, body, ic, dark=True, tsize=32, bsize=25)
        if i == 1:
            a.also(200)
            qx = 1792 - 380
            q = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, qx, y, 380, 380, 'cream', 'gold', 18)
            q.line.dash_style = 4
            label(q, s['qr'], 26, 'soft')
    one(slide, 128, 870, 1664, 40, s['contact'], 30, True, 'gold')
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


def l_circle(slide, s, a, n):
    """Closing slide: the ring from the cover, with empty places for the shops still to come."""
    bg(slide, 'green')
    slide.shapes.add_picture(str(IMG / 'verbund-reverse.png'), px(128), px(110), px(520), px(140))
    ts = fit(s['title'], 860, 330, 88, True, 1.12)
    one(slide, 128, 290, 860, 340, s['title'], ts, True, 'cream', name='Title', anchor='bottom')
    one(slide, 128, 660, 820, 200, s['lead'], 32, False, 'ondark')
    cx, cy, r = 1440, 540, 320
    empty = {2, 5, 8}
    a.click()
    k = 0
    for i in range(10):
        if i in empty:
            continue
        ang = 2 * math.pi * i / 10 - math.pi / 2
        if k:
            a.also(k * 100)
        k += 1
        line(slide, cx + 170 * math.cos(ang), cy + 170 * math.sin(ang), cx + (r - 60) * math.cos(ang), cy + (r - 60) * math.sin(ang), 'gold', 1.5)
        x, y = cx + r * math.cos(ang), cy + r * math.sin(ang)
        shape(slide, MSO_SHAPE.OVAL, x - 60, y - 60, 120, 120, 'green2', 'gold', width=2)
        icon(slide, 'shop', 'cream', x - 32, y - 34, 64)
    a.also(k * 100 + 300)
    hub(slide, cx, cy)
    a.click('fade')
    for j, i in enumerate(sorted(empty)):
        if j:
            a.also(j * 300)
        ang = 2 * math.pi * i / 10 - math.pi / 2
        x, y = cx + r * math.cos(ang), cy + r * math.sin(ang)
        c = shape(slide, MSO_SHAPE.OVAL, x - 66, y - 66, 132, 132, 'gold', 'cream', width=3)
        c.line.dash_style = 4
        label(c, s['empty'], 20 if max(len(w) for w in s['empty'].split()) <= 6 else 16, 'ink')
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


LAYOUTS = dict(cover=l_cover, cards=l_cards, bignum=l_bignum, path=l_path, numbers=l_numbers, city=l_city, steps=l_steps,
               overview=l_overview, shots=l_shots, advice=l_advice, yours=l_yours, founder=l_founder, price=l_price,
               motto=l_motto, ladder=l_ladder, ask=l_ask, circle=l_circle)


def pin_chrome(a):
    """Footer and bottom stripe are always visible: take them out of the click groups (they are drawn last)."""
    a._close()
    for g in a.groups:
        for shapes, _, _ in g:
            shapes[:] = [x for x in shapes if x.top < px(985)]
        g[:] = [part for part in g if part[0]]


def build():
    prs = Presentation()
    prs.slide_width, prs.slide_height = px(1920), px(1080)
    checks = []
    for n, s in enumerate(T.SLIDES, 1):
        sl = prs.slides.add_slide(prs.slide_layouts[6])
        a = Anim(sl)
        LAYOUTS[s['layout']](sl, s, a, n)
        pin_chrome(a)
        U.v1.notes(sl, s['notes'])
        checks.append((n, a.finish(), s['notes'].count(T.CLICK)))
    bad = [c for c in checks if c[1] != c[2]]
    if bad:
        raise SystemExit('clicks in the slide and [CLICK] marks in the notes differ (slide, clicks, marks): %s' % bad)
    prs.core_properties.title = T.NAME
    prs.core_properties.author = 'AfroKauf Verbund'
    out = OUT / ('%s.pptx' % T.NAME)
    prs.save(out)
    return out, sum(c[1] for c in checks)


STAGE = re.compile(r'\s*\(([^()]*)\)')


def speak(t):
    """What the video voice should read: no stage directions like (Pause.), keep short names like (SACCO)."""
    t = STAGE.sub(lambda m: '' if (' ' in m.group(1) or m.group(1).endswith('.')) else m.group(0), t)
    t = re.sub(r'[ \t]+', ' ', t)
    t = re.sub(r' *\n *', '\n', t)
    return re.sub(r'\n{3,}', '\n\n', t).strip()


def video_spec(s, n):
    s = dict(s, **getattr(T, 'VIDEO', {}).get(n, {}))
    words = getattr(T, 'VIDEO_WORDS', [])

    def swap(v):
        if isinstance(v, str):
            for a, b in words:
                v = v.replace(a, b)
            return v
        if isinstance(v, (list, tuple)):
            return type(v)(swap(x) for x in v)
        return v
    return {k: swap(v) for k, v in s.items()}


def fade(slide):
    sld = slide._element
    clr = sld.find(U.qn('p:clrMapOvr'))
    anchor = clr if clr is not None else sld.find(U.qn('p:cSld'))
    trans = U.etree.SubElement(sld, U.qn('p:transition'), spd='med')
    U.etree.SubElement(trans, U.qn('p:fade'))
    anchor.addnext(trans)


def build_video():
    """One slide per click step: step i shows the first i click groups and carries only the words spoken for it."""
    prs = Presentation()
    prs.slide_width, prs.slide_height = px(1920), px(1080)
    count = 0
    for n, s0 in enumerate(T.SLIDES, 1):
        s = video_spec(s0, n)
        segs = s['notes'].split(T.CLICK)
        for i, seg in enumerate(segs):
            words = speak(seg)
            if i == 0 and not words and len(segs) > 1:
                continue
            sl = prs.slides.add_slide(prs.slide_layouts[6])
            a = Anim(sl)
            LAYOUTS[s['layout']](sl, s, a, n)
            pin_chrome(a)
            groups = [g for g in a.groups if g]
            if len(groups) != len(segs) - 1:
                raise SystemExit('slide %d: %d click groups but %d [CLICK] marks' % (n, len(groups), len(segs) - 1))
            for g in groups[i:]:
                for shapes, _, _ in g:
                    for shp in shapes:
                        shp._element.getparent().remove(shp._element)
            fade(sl)
            U.v1.notes(sl, words)
            count += 1
    prs.core_properties.title = T.VIDEO_NAME
    prs.core_properties.author = 'AfroKauf Verbund'
    out = OUT / ('%s.pptx' % T.VIDEO_NAME)
    prs.save(out)
    return out, count


if __name__ == '__main__':
    IMG, SCREENS, OUT = (pathlib.Path(p) for p in sys.argv[1:4])
    OUT.mkdir(parents=True, exist_ok=True)
    U.IMG, U.LANG = IMG, 'en'
    with tempfile.TemporaryDirectory() as tmp:
        U.ICON_DIR = pathlib.Path(tmp)
        U.make_icons(U.ICON_DIR)
        STRIPE = U.v1.stripe(U.ICON_DIR / '_stripe.png')
        U.STRIPE = STRIPE
        args = sys.argv[4:]
        modes = [m for m in ('live', 'video') if m in args] or ['live']
        for lang in [x for x in args if x in TEXTS] or ('en', 'de', 'fr'):
            T = importlib.import_module(TEXTS[lang])
            if 'live' in modes:
                out, clicks = build()
                print(out, '·', len(T.SLIDES), 'slides ·', clicks, 'clicks')
            if 'video' in modes:
                out, count = build_video()
                print(out, '·', count, 'video slides')
