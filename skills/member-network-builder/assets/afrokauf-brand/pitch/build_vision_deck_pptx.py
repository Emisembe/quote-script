#!/usr/bin/env python3
"""AfroKauf vision deck for potential members (first conversation): the big picture and the direction -
network, cooperative, shared warehouse and own brand, governance. No screenshots, no system details, no prices.
    python3 build_vision_deck_pptx.py <brand image folder> <out folder> [en de fr]
<brand image folder> needs verbund-reverse.png and verbund-color.png (afrokauf-brand/exports/logo/afrokauf-verbund-*.png).
"""
import importlib.util
import math
import pathlib
import sys

from pptx import Presentation
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Pt

_spec = importlib.util.spec_from_file_location('v1', pathlib.Path(__file__).with_name('build_pitch_pptx.py'))
v1 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(v1)
C, px, FONT, bg, textbox, foot, notes, stripe = v1.C, v1.px, v1.FONT, v1.bg, v1.textbox, v1.foot, v1.notes, v1.stripe

IMG = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from vision_deck_text import SLIDES, NAMES  # noqa: E402


# ------------------------------------------------------------------ drawing helpers
def shape(slide, kind, x, y, w, h, fill, line=None, radius=24):
    s = slide.shapes.add_shape(kind, px(x), px(y), px(w), px(h))
    if kind == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = min(0.5, radius / min(w, h))
    if fill:
        s.fill.solid()
        s.fill.fore_color.rgb = C[fill]
    else:
        s.fill.background()
    if line:
        s.line.color.rgb = C[line]
        s.line.width = Pt(1.5)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    return s


def label(s, text, size, color, bold=True):
    tf = s.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = px(8)
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    for i, line in enumerate(text.split('\n')):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.CENTER
        r = p.add_run()
        r.text = line
        r.font.name = FONT
        r.font.size = Pt(size * 0.5)
        r.font.bold = bold
        r.font.color.rgb = C[color]


def rich(slide, x, y, w, h, paras):
    tb = slide.shapes.add_textbox(px(x), px(y), px(w), px(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    for i, (runs, before) in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.line_spacing = 1.1
        if before:
            p.space_before = Pt(before * 0.5)
        for text, size, bold, color in runs:
            r = p.add_run()
            r.text = text
            r.font.name = FONT
            r.font.size = Pt(size * 0.5)
            r.font.bold = bold
            r.font.color.rgb = C[color]
    return tb


def line(slide, x1, y1, x2, y2, color, width=2.0):
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, px(x1), px(y1), px(x2), px(y2))
    c.line.color.rgb = C[color]
    c.line.width = Pt(width)
    return c


def head(slide, s, dark=False, w=1664, y=110):
    textbox(slide, 128, y, w, 30, [(s['eyebrow'].upper(), 24, True, 'gold' if dark else 'clay', 0)])
    y += 44
    size = 64 if len(s['title']) < 40 else 54
    lines = max(1, -(-int(len(s['title']) * size * 0.5) // int(w)))
    textbox(slide, 128, y, w, (size + 12) * lines, [(s['title'], size, True, 'cream' if dark else 'ink', 0)])
    y += (size + 12) * lines + 12
    if s.get('lead'):
        ll = max(1, -(-int(len(s['lead']) * 30 * 0.5) // int(w)))
        textbox(slide, 128, y, w, 42 * ll, [(s['lead'], 30, False, 'ondark' if dark else 'soft', 0)])
        y += 42 * ll
    return y + 36


def cards(slide, items, y, dark=False, cols=None, bottom=930, size=(42, 30)):
    n = len(items)
    cols = cols or (n if n <= 4 else 3)
    rows = -(-n // cols)
    w = (1664 - 32 * (cols - 1)) / cols
    h = min((bottom - y - 28 * (rows - 1)) / rows, 420 if rows == 1 else 330)
    for i, (t, txt) in enumerate(items):
        x, yy = 128 + (i % cols) * (w + 32), y + (i // cols) * (h + 28)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, w, h, 'green2' if dark else 'paper', None if dark else 'sand', 22)
        shape(slide, MSO_SHAPE.RECTANGLE, x + 34, yy + 34, 54, 8, 'gold' if dark else 'clay')
        rich(slide, x + 34, yy + 60, w - 68, h - 80, [([(t, size[0], True, 'cream' if dark else 'ink')], 0),
                                                     ([(txt, size[1], False, 'ondark' if dark else 'soft')], 12)])


def network(slide, cx, cy, r, center_text, ring_text, n=8, dark=True, small=70, ring_size=17):
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2
        line(slide, cx, cy, cx + r * math.cos(a), cy + r * math.sin(a), 'gold' if dark else 'clay', 2.5)
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        s = shape(slide, MSO_SHAPE.OVAL, x - small, y - small, 2 * small, 2 * small, 'green2' if dark else 'paper', 'gold' if dark else 'sand')
        label(s, ring_text, ring_size, 'cream' if dark else 'ink')
    c = shape(slide, MSO_SHAPE.OVAL, cx - 130, cy - 130, 260, 260, 'gold')
    label(c, center_text, 26, 'ink')


# ------------------------------------------------------------------ layouts
def l_cover(slide, s):
    bg(slide, 'green')
    slide.shapes.add_picture(str(IMG / 'verbund-reverse.png'), px(128), px(110), px(520), px(140))
    textbox(slide, 128, 330, 900, 190, [(s['title'], 80 if len(s['title']) < 22 else 66, True, 'cream', 0)])
    textbox(slide, 128, 540, 820, 160, [(s['lead'], 34, False, 'ondark', 0)])
    textbox(slide, 128, 760, 820, 40, [(s['presenter'], 28, True, 'gold', 0)])
    network(slide, 1440, 520, 310, 'AfroKauf', s['ring'], n=10, small=74, ring_size=15)
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


def l_statement(slide, s):
    bg(slide, 'green')
    y = head(slide, s, dark=True)
    cards(slide, s['cards'], y, dark=True)


def l_cards(slide, s):
    y = head(slide, s)
    cards(slide, s['cards'], y, cols=s.get('cols'))


def l_path(slide, s):
    """history: small shops → buying cooperative → strong group; boxes with arrows"""
    y = head(slide, s)
    n = len(s['stages'])
    w = (1664 - 90 * (n - 1)) / n
    for i, (t, txt) in enumerate(s['stages']):
        x = 128 + i * (w + 90)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, 360, 'green' if i == n - 1 else 'paper', None if i == n - 1 else 'sand', 22)
        rich(slide, x + 32, y + 36, w - 64, 300, [([(t, 36, True, 'cream' if i == n - 1 else 'ink')], 0),
                                                   ([(txt, 26, False, 'ondark' if i == n - 1 else 'soft')], 12)])
        if i < n - 1:
            shape(slide, MSO_SHAPE.RIGHT_ARROW, x + w + 14, y + 150, 62, 60, 'gold')
    if s.get('note'):
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 128, y + 400, 1664, 140, 'sand', None, 18)
        rich(slide, 168, y + 440, 1584, 80, [([(s['note'], 34, True, 'ink')], 0)])


def l_steps(slide, s):
    """the three steps of our direction, as a staircase"""
    y = head(slide, s)
    w = (1664 - 2 * 40) / 3
    for i, (t, sub, items) in enumerate(s['steps']):
        x = 128 + i * (w + 40)
        top = y + (2 - i) * 70
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, top, w, 930 - top, ['paper', 'green2', 'green'][i], 'sand' if i == 0 else None, 22)
        circ = shape(slide, MSO_SHAPE.OVAL, x + 32, top + 30, 74, 74, 'gold')
        label(circ, str(i + 1), 34, 'ink')
        dark = i > 0
        paras = [([(t, 38, True, 'cream' if dark else 'ink')], 0), ([(sub, 24, True, 'gold' if dark else 'clay')], 6)]
        for it in items:
            paras.append(([('■ ', 18, True, 'gold' if dark else 'clay'), (it, 25, False, 'ondark' if dark else 'soft')], 12))
        rich(slide, x + 32, top + 124, w - 64, 930 - top - 140, paras)


def l_coop(slide, s):
    """member circle left, points right"""
    y = head(slide, s, w=1664)
    network(slide, 470, (y + 930) / 2 + 10, 240, s['center'], s['ring'], n=8, dark=False, small=76)
    paras = []
    for i, (b, t) in enumerate(s['bullets']):
        paras.append(([('■  ', 20, True, 'clay'), (b + ' ', 28, True, 'ink'), (t, 28, False, 'soft')], 22 if i else 0))
    rich(slide, 860, y + 10, 930, 930 - y, paras)


def l_flow(slide, s):
    """import / own brand → shared warehouse → member shops → customers"""
    y = head(slide, s)
    mid = y + (930 - y) / 2
    b1 = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 128, mid - 120, 360, 240, 'paper', 'sand', 22)
    label(b1, s['flow'][0], 28, 'ink')
    shape(slide, MSO_SHAPE.RIGHT_ARROW, 510, mid - 30, 90, 60, 'gold')
    b2 = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 620, mid - 140, 400, 280, 'green', None, 22)
    label(b2, s['flow'][1], 32, 'cream')
    for i in range(4):
        yy = mid - 270 + i * 140
        line(slide, 1020, mid, 1200, yy + 55, 'gold', 2.5)
        b = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 1200, yy, 300, 110, 'green2', None, 18)
        label(b, s['flow'][2], 24, 'cream')
        line(slide, 1500, yy + 55, 1600, mid, 'clay', 2)
    b4 = shape(slide, MSO_SHAPE.OVAL, 1590, mid - 110, 220, 220, 'gold')
    label(b4, s['flow'][3], 22, 'ink')
    textbox(slide, 128, 900, 1664, 40, [(s['caption'], 24, False, 'soft', 0)])


def l_yours(slide, s):
    """what stays yours + a member lockup drawn in the slide's language"""
    y = head(slide, s)
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 1160, y, 630, 360, 'paper', 'sand', 22)
    textbox(slide, 1210, y + 50, 560, 70, [(s['shopname'], 56 if len(s['shopname']) <= 15 else 42, True, 'green', 0)])
    textbox(slide, 1210, y + 130, 540, 36, [(s['city'], 26, False, 'soft', 0)])
    shape(slide, MSO_SHAPE.RECTANGLE, 1210, y + 190, 530, 4, 'sand')
    textbox(slide, 1210, y + 236, 200, 40, [(s['member_of'], 26, True, 'clay', 0)])
    slide.shapes.add_picture(str(IMG / 'verbund-color.png'), px(1420), px(y + 212), px(300), px(80))
    paras = []
    for i, (b, t) in enumerate(s['bullets']):
        paras.append(([('✓  ', 26, True, 'green2'), (b + ' ', 30, True, 'ink'), (t, 28, False, 'soft')], 22 if i else 0))
    rich(slide, 128, y, 980, 930 - y, paras)


def l_ask(slide, s):
    bg(slide, 'green')
    y = head(slide, s, dark=True, y=130)
    cards(slide, s['cards'], y, dark=True, bottom=820, size=(40, 29))
    textbox(slide, 128, 870, 1664, 40, [(s['contact'], 30, True, 'gold', 0)])
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


def l_market(slide, s, shares):
    """doughnut chart drawn as a native chart (no logos), the 1995 → 2024 trend, three points, source"""
    from pptx.chart.data import CategoryChartData
    from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION
    y = head(slide, s)
    cd = CategoryChartData()
    cd.categories = [l.replace(' %', '\u00a0%') for l in s['labels']]   # keep '32,8 %' together
    cd.add_series('share', shares)
    gf = slide.shapes.add_chart(XL_CHART_TYPE.DOUGHNUT, px(100), px(y - 10), px(860), px(940 - y), cd)
    ch = gf.chart
    ch.has_title = False
    ch.has_legend = True
    ch.legend.position = XL_LEGEND_POSITION.RIGHT
    ch.legend.include_in_layout = False
    ch.legend.font.size = Pt(13)
    ch.legend.font.name = FONT
    for i, col in enumerate(['green', 'clay', 'green2', 'gold', 'sand']):
        pt = ch.plots[0].series[0].points[i]
        pt.format.fill.solid()
        pt.format.fill.fore_color.rgb = C[col]
    box = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 1010, y, 780, 230, 'green', None, 22)
    big = s['big'].replace(' %', '\u00a0%')
    rich(slide, 1050, y + 30, 700, 180, [([(big, 44 if len(big) < 30 else 38, True, 'gold')], 0), ([(s['big_sub'], 24, False, 'ondark')], 10)])
    paras = []
    for i, (b, t) in enumerate(s['bullets']):
        paras.append(([('■  ', 20, True, 'clay'), (b + ' ', 27, True, 'ink'), (t, 27, False, 'soft')], 18 if i else 0))
    rich(slide, 1010, y + 270, 780, 940 - y - 300, paras)
    textbox(slide, 128, 950, 1500, 30, [(s['source'], 18, False, 'soft', 0)])


def l_ownbrand(slide, s):
    """big figure left, the three-step flow right, our difference, source"""
    y = head(slide, s)
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 128, y, 640, 600, 'green', None, 24)
    rich(slide, 170, y + 60, 560, 500, [([(s['big'], 76, True, 'gold')], 0), ([(s['big_sub'], 30, False, 'ondark')], 20)])
    textbox(slide, 830, y, 960, 40, [(s['flow_lead'], 28, True, 'ink', 0)])
    for i, t in enumerate(s['flow']):
        yy = y + 70 + i * 140
        b = shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 830, yy, 960, 110, 'paper', 'sand', 18)
        label(b, t, 30, 'ink')
        if i < 2:
            shape(slide, MSO_SHAPE.DOWN_ARROW, 1290, yy + 112, 40, 26, 'gold')
    b, t = s['ours']
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 830, y + 500, 960, 100, 'sand', None, 18)
    rich(slide, 860, y + 520, 900, 70, [([(b + ' ', 26, True, 'clay'), (t, 26, False, 'ink')], 0)])
    textbox(slide, 128, 950, 1500, 30, [(s['source'], 18, False, 'soft', 0)])


def l_founder(slide, s, initials):
    """photo circle (initials until a photo is added), name, four credentials, his why"""
    y = head(slide, s)
    photo = IMG / 'founder-photo.png'   # round PNG, kept outside the repository
    if photo.exists():
        slide.shapes.add_picture(str(photo), px(128), px(y), px(300), px(300))
        ring = shape(slide, MSO_SHAPE.OVAL, 124, y - 4, 308, 308, None, 'gold')
        ring.line.width = Pt(3)
    else:
        c = shape(slide, MSO_SHAPE.OVAL, 128, y, 300, 300, 'green', 'gold')
        label(c, initials, 96, 'gold')
    textbox(slide, 128, y + 320, 300, 60, [(s['subtitle'], 22, False, 'soft', 0)]).text_frame.paragraphs[0].alignment = PP_ALIGN.CENTER
    w = (1790 - 500 - 30) / 2
    for i, (t, txt) in enumerate(s['points']):
        x, yy = 500 + (i % 2) * (w + 30), y + (i // 2) * 210
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, w, 190, 'paper', 'sand', 18)
        rich(slide, x + 26, yy + 20, w - 52, 160, [([(t, 28, True, 'ink')], 0), ([(txt, 22, False, 'soft')], 8)])
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, 500, y + 440, 1290, 930 - y - 440, 'green', None, 18)
    rich(slide, 540, y + 465, 1210, 930 - y - 490, [([(s['quote'], 28, True, 'cream')], 0)])


def l_ladder(slide, s):
    """five levels of taking part, rising from left to right"""
    y = head(slide, s)
    n = len(s['levels'])
    w = (1664 - 24 * (n - 1)) / n
    for i, (t, txt) in enumerate(s['levels']):
        x, top = 128 + i * (w + 24), y + (n - 1 - i) * 55
        dark = i >= n - 2
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, top, w, 880 - top, 'green' if dark else ('green2' if i == n - 3 else 'paper'), None if i >= n - 3 else 'sand', 20)
        circ = shape(slide, MSO_SHAPE.OVAL, x + 24, top + 24, 60, 60, 'gold')
        label(circ, str(i + 1), 28, 'ink')
        light = i >= n - 3
        rich(slide, x + 24, top + 104, w - 48, 880 - top - 120, [([(t, 30, True, 'cream' if light else 'ink')], 0),
                                                              ([(txt, 22, False, 'ondark' if light else 'soft')], 10)])
    textbox(slide, 128, 900, 1664, 40, [(s['footer'], 26, True, 'clay', 0)])


LAYOUTS = {'cover': l_cover, 'statement': l_statement, 'cards': l_cards, 'path': l_path, 'steps': l_steps,
           'coop': l_coop, 'flow': l_flow, 'yours': l_yours, 'ask': l_ask, 'ownbrand': l_ownbrand, 'ladder': l_ladder}


def build(lang):
    prs = Presentation()
    prs.slide_width, prs.slide_height = px(1920), px(1080)
    for n, spec in enumerate(SLIDES, 1):
        s = dict(spec[lang])
        if 'cols' in spec:
            s['cols'] = spec['cols']
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        if spec['layout'] not in ('cover', 'statement', 'ask'):
            bg(slide, 'cream')
        if spec['layout'] == 'market':
            l_market(slide, s, spec['shares'])
        elif spec['layout'] == 'founder':
            l_founder(slide, s, spec['initials'])
        else:
            LAYOUTS[spec['layout']](slide, s)
        if spec['layout'] not in ('cover', 'ask'):
            foot(slide, n, spec['layout'] == 'statement')
        notes(slide, s['notes'])
    prs.core_properties.title = 'AfroKauf – %s' % NAMES[lang][1]
    out = OUT / ('AfroKauf Vision (%s).pptx' % NAMES[lang][0])
    prs.save(out)
    return out


STRIPE = stripe(OUT / '_stripe.png')
for lang in sys.argv[3:] or ('en', 'de', 'fr'):
    print(build(lang))
STRIPE.unlink()
