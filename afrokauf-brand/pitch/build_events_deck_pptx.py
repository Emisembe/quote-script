#!/usr/bin/env python3
"""Organiser deck "Sell your tickets with AfroKauf" (en / de / fr): 12 slides, click animations, fade transitions,
spoken script in the notes ([CLICK] / [KLICK] / [CLIC] for every click).
    python3 build_events_deck_pptx.py <image folder> <out folder> [en de fr]
<image folder> needs verbund-reverse.png and the screenshots named in events_deck_text.py
(web-ticketbox-phone.png, web-phone-two.png, page-dashboard.png, door-three.png).
Drawing helpers and the animation code come from build_unity_deck_pptx.py."""
import importlib.util
import math
import pathlib
import sys
import tempfile

from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
_spec = importlib.util.spec_from_file_location('unity', HERE / 'build_unity_deck_pptx.py')
U = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(U)
from events_deck_text import CLICK, FOOT, NAMES, SLIDES  # noqa: E402

px, bg, one, text, shape, label, fit, n_lines, head, card, band, Anim = (
    U.px, U.bg, U.one, U.text, U.shape, U.label, U.fit, U.n_lines, U.head, U.card, U.band, U.Anim)

U.ICONS.update({
    'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    'cash': '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
    'copy': '<rect x="8" y="8" width="12" height="13" rx="1.5"/><path d="M16 8V4.5A1.5 1.5 0 0 0 14.5 3h-9A1.5 1.5 0 0 0 4 4.5v11A1.5 1.5 0 0 0 5.5 17H8"/>',
    'bank': '<path d="M3 9.5 12 4l9 5.5"/><path d="M4 21h16"/><path d="M6 10.5V18M10 10.5V18M14 10.5V18M18 10.5V18"/>',
    'qr': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>'
          '<path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20v1M20 14h1"/>',
    'ticket': '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5V14a2 2 0 0 0 0-4Z"/><path d="M14.5 6v12" stroke-dasharray="2 2"/>',
    'chart': '<path d="M3.5 20.5h17"/><path d="M6 17v-5M10.5 17V7M15 17v-7M19.5 17V4"/>',
    'phone': '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M10.5 18.5h3"/>',
    'calendar': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2"/>',
    'megaphone': '<path d="M3 10v4a1 1 0 0 0 1 1h2l9 5V4L6 9H4a1 1 0 0 0-1 1Z"/><path d="M18.5 9a4 4 0 0 1 0 6"/><path d="M7 15l1.5 5h2.5l-1-5"/>',
    'video': '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/><circle cx="7" cy="10" r="1"/>',
})


def foot(slide, n, dark=False):
    one(slide, 128, 990, 1200, 30, FOOT, 22, False, 'ondark' if dark else 'soft')
    one(slide, 1592, 990, 200, 30, str(n), 22, False, 'ondark' if dark else 'soft', align='right')


def picture(slide, name, x, y, w, h, frame=True):
    """Fit a screenshot into the box, centred; a thin sand frame around it."""
    path = IMG / name
    iw, ih = Image.open(path).size
    s = min(w / iw, h / ih)
    pw, ph = iw * s, ih * s
    px_, py_ = x + (w - pw) / 2, y + (h - ph) / 2
    if frame:
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, px_ - 10, py_ - 10, pw + 20, ph + 20, 'paper', 'sand', 18)
    slide.shapes.add_picture(str(path), px(px_), px(py_), px(pw), px(ph))


def icon_dot(slide, ic, x, y, d=84, fill='green', color='cream'):
    shape(slide, MSO_SHAPE.OVAL, x, y, d, d, fill)
    U.icon(slide, ic, color, x + d * 0.19, y + d * 0.19, d * 0.62)


# ------------------------------------------------------------------ layouts
def l_cover(slide, spec, s, a, n):
    bg(slide, 'green')
    slide.shapes.add_picture(str(IMG / 'verbund-reverse.png'), px(128), px(110), px(520), px(140))
    ts = fit(s['title'], 980, 300, 96, True, 1.12)
    one(slide, 128, 300, 980, 300, s['title'], ts, True, 'cream', name='Title', anchor='bottom')
    one(slide, 128, 630, 960, 170, s['lead'], 34, False, 'ondark')
    one(slide, 128, 850, 960, 40, s['presenter'], 26, True, 'gold')
    # a phone with the ticket box, two ticket "stubs" around it
    shape(slide, MSO_SHAPE.OVAL, 1290, 170, 520, 520, 'green2')
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 1360, 110, 400, 860, 'ink', None, 48)
    picture(slide, spec['img'], 1378, 150, 364, 790, frame=False)
    t = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 1110, 700, 360, 110, 'gold', None, 16)
    t.rotation = -6
    label(t, 'AK-EV0042-7KQ9MX', 28, 'ink')
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


def l_cards(slide, spec, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['cards'])
    gap = 32
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    for i, ((t, body), ic) in enumerate(zip(s['cards'], spec['icons'])):
        a.click('fly')
        card(slide, 128 + i * (w + gap), y, w, h, t, body, ic, tsize=34 if k == 4 else 38, bsize=30 if k == 4 else 33)
    a.click()
    band(slide, 820, 130, s['band'], fill='green')
    foot(slide, n)


def l_steps(slide, spec, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    cols, gap = 3, 32
    w = (1664 - (cols - 1) * gap) / cols
    h = (950 - y - gap) / 2
    for i, ((t, body), ic) in enumerate(zip(s['steps'], spec['icons'])):
        a.click('fly')
        x, yy = 128 + (i % cols) * (w + gap), y + (i // cols) * (h + gap)
        dark = i == 5
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, w, h, 'green' if dark else 'paper', None if dark else 'sand', 22)
        c = shape(slide, MSO_SHAPE.OVAL, x + 28, yy + 28, 64, 64, 'gold')
        label(c, str(i + 1), 28, 'ink')
        U.icon(slide, ic, 'gold' if dark else 'clay', x + w - 28 - 64, yy + 28, 64)
        ts = fit(t, w - 56, 50, 32, True, 1.2, 22)
        bs = fit(body, w - 56, h - 160, 27, False, 1.32, 17)
        text(slide, x + 28, yy + 110, w - 56, h - 120, [([(t, ts, True, 'cream' if dark else 'ink')], 0),
                                                        ([(body, bs, False, 'ondark' if dark else 'soft')], 8)])
    foot(slide, n)


def l_shot(slide, spec, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s, w=1664)
    picture(slide, spec['img'], 128, y, 1020, 950 - y)
    X, W = 1210, 582
    k = len(s['points'])
    hh = (950 - y - 24 * (k - 1)) / k
    for i, ((t, body), ic) in enumerate(zip(s['points'], spec['icons'])):
        a.click('fly')
        yy = y + i * (hh + 24)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, X, yy, W, hh, 'paper', 'sand', 22)
        icon_dot(slide, ic, X + 24, yy + 24, 72)
        ts = fit(t, W - 136, 80, 30, True, 1.2, 20)
        bs = fit(body, W - 48, hh - 130, 25, False, 1.3, 16)
        one(slide, X + 112, yy + 24, W - 136, 72, t, ts, True, 'ink', anchor='middle')
        one(slide, X + 24, yy + 112, W - 48, hh - 124, body, bs, False, 'soft')
    foot(slide, n)


def l_timeline(slide, spec, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['stages'])
    gap = 60
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    U.line(slide, 128 + 42, y + 42, 128 + 1664 - w / 2, y + 42, 'gold', 4)
    for i, ((t, body), ic) in enumerate(zip(s['stages'], spec['icons'])):
        a.click('fly')
        x = 128 + i * (w + gap)
        dark = i == k - 1
        icon_dot(slide, ic, x, y, 84, 'clay' if dark else 'green', 'cream')
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y + 110, w, h - 110, 'green' if dark else 'paper', None if dark else 'sand', 22)
        ts = fit(t, w - 56, 90, 34, True, 1.2, 22)
        bs = fit(body, w - 56, h - 250, 28, False, 1.32, 17)
        text(slide, x + 28, y + 140, w - 56, h - 160, [([(t, ts, True, 'cream' if dark else 'ink')], 0),
                                                       ([(body, bs, False, 'ondark' if dark else 'soft')], 12)])
    a.click()
    band(slide, 820, 130, s['band'], fill='green')
    foot(slide, n)


def l_prices(slide, spec, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['tiles'])
    gap = 32
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    for i, (big, name, small) in enumerate(s['tiles']):
        a.click('fly')
        x = 128 + i * (w + gap)
        dark = i == 0
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, 'green' if dark else 'paper', None if dark else 'sand', 22)
        one(slide, x + 32, y + 30, w - 64, 150, big, 120, True, 'gold' if dark else 'clay')
        ns = fit(name, w - 64, 90, 34, True, 1.2, 22)
        text(slide, x + 32, y + 200, w - 64, h - 220, [([(name, ns, True, 'cream' if dark else 'ink')], 0),
                                                       ([(small, 26, False, 'ondark' if dark else 'soft')], 10)])
    a.click()
    band(slide, 820, 130, s['example'], fill='sand')
    foot(slide, n)


def l_next(slide, spec, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['steps'])
    gap = 32
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    for i, ((t, body), ic) in enumerate(zip(s['steps'], spec['icons'])):
        a.click('fly')
        x = 128 + i * (w + gap)
        dark = i == k - 1
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, 'green' if dark else 'paper', None if dark else 'sand', 22)
        c = shape(slide, MSO_SHAPE.OVAL, x + 28, y + 28, 64, 64, 'gold')
        label(c, str(i + 1), 28, 'ink')
        U.icon(slide, ic, 'gold' if dark else 'clay', x + w - 28 - 64, y + 28, 64)
        ts = fit(t, w - 56, 90, 36, True, 1.2, 22)
        bs = fit(body, w - 56, h - 220, 28, False, 1.32, 17)
        text(slide, x + 28, y + 116, w - 56, h - 130, [([(t, ts, True, 'cream' if dark else 'ink')], 0),
                                                       ([(body, bs, False, 'ondark' if dark else 'soft')], 10)])
    a.click()
    band(slide, 820, 130, s['closing'], fill='green')
    foot(slide, n)


LAYOUTS = dict(cover=l_cover, cards=l_cards, steps=l_steps, shot=l_shot, timeline=l_timeline, prices=l_prices, next=l_next)


def build(lang):
    prs = Presentation()
    prs.slide_width, prs.slide_height = px(1920), px(1080)
    bad = []
    for n, spec in enumerate(SLIDES, 1):
        sl = prs.slides.add_slide(prs.slide_layouts[6])
        a = Anim(sl)
        s = spec[lang]
        LAYOUTS[spec['layout']](sl, spec, s, a, n)
        U.v1.notes(sl, s['notes'])
        clicks, marks = a.finish(), s['notes'].count(CLICK[lang])
        if clicks != marks:
            bad.append((n, clicks, marks))
    if bad:
        raise SystemExit('%s: clicks and %s marks differ (slide, clicks, marks): %s' % (lang, CLICK[lang], bad))
    prs.core_properties.title = 'AfroKauf – %s' % NAMES[lang][1]
    prs.core_properties.author = 'AfroKauf Verbund'
    out = OUT / ('AfroKauf - %s (organiser deck, %s).pptx' % (NAMES[lang][1], NAMES[lang][0]))
    prs.save(out)
    return out


if __name__ == '__main__':
    IMG = pathlib.Path(sys.argv[1])
    OUT = pathlib.Path(sys.argv[2])
    OUT.mkdir(parents=True, exist_ok=True)
    U.IMG = IMG
    U.LANG = 'en'
    with tempfile.TemporaryDirectory() as tmp:
        U.ICON_DIR = pathlib.Path(tmp)
        U.make_icons(U.ICON_DIR)
        STRIPE = U.stripe(U.ICON_DIR / '_stripe.png')
        for lang in sys.argv[3:] or ('en', 'de', 'fr'):
            print(build(lang))
