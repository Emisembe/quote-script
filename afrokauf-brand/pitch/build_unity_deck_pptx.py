#!/usr/bin/env python3
"""AfroKauf Unity Principles deck (en / de / fr): 20 slides, click animations, fade transitions, speaker script in the notes.
    python3 build_unity_deck_pptx.py <image folder> <out folder> [en de fr]
<image folder> needs verbund-reverse.png (afrokauf-brand/exports/logo/afrokauf-verbund-reverse.png);
founder-photo.png (round PNG) is used when it is there - keep it outside the repository.

Animations: only Fade and Fly in (from bottom), started on click. PowerPoint plays them as they are,
and Google Slides keeps them when the .pptx is imported. The notes mark every click with [CLICK] / [KLICK] / [CLIC].
"""
import importlib.util
import json
import math
import pathlib
import subprocess
import sys
import tempfile
from functools import lru_cache

from lxml import etree
from PIL import Image, ImageFont
from pptx import Presentation
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Pt

HERE = pathlib.Path(__file__).parent
_spec = importlib.util.spec_from_file_location('v1', HERE / 'build_pitch_pptx.py')
v1 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(v1)
C, px, FONT, bg, stripe = v1.C, v1.px, v1.FONT, v1.bg, v1.stripe
sys.path.insert(0, str(HERE))
from unity_principles_text import NAMES, PRINCIPLES, SLIDES, UI, principle_notes  # noqa: E402

FONTS = pathlib.Path.home() / '.local/share/fonts'
if not (FONTS / 'BricolageGrotesque-Regular.ttf').exists():
    FONTS = HERE.parent / 'fonts'
HEX = dict(green='#0E4D3A', cream='#FBF6EE', clay='#B4491F', gold='#E9A23B', ink='#1F2420')

# ------------------------------------------------------------------ icons (24 x 24 line drawings)
ICONS = {
    'shop': '<path d="M3 10 4.5 4h15L21 10"/><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 13v7h14v-7"/><path d="M10 20v-5h4v5"/>',
    'book': '<path d="M12 6.5C9.5 4.5 6 4.2 2.5 5v14c3.5-.8 7-.5 9.5 1.5 2.5-2 6-2.3 9.5-1.5V5c-3.5-.8-7-.5-9.5 1.5Z"/><path d="M12 6.5v14"/>',
    'check': '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 2.5h6v3H9z"/><path d="m8.5 11 1.5 1.5 2.5-2.5"/><path d="M14.5 11.5H16"/><path d="m8.5 16 1.5 1.5 2.5-2.5"/><path d="M14.5 16.5H16"/>',
    'stairs': '<path d="M3 20h5v-5h5v-5h5V5h3"/><path d="m4 12 6-6"/><path d="M6.5 6H10v3.5"/>',
    'shield': '<path d="M12 2.8 19.5 5.5v6c0 4.5-3.2 7.9-7.5 9.7-4.3-1.8-7.5-5.2-7.5-9.7v-6Z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/>',
    'talk': '<path d="M3 4.5h11a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H8L5 15v-2.5H3a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z"/><path d="M18 8.5h3a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-1v2.5L17 17h-6a1 1 0 0 1-1-1v-1"/>',
    'people': '<circle cx="12" cy="7" r="3"/><path d="M6.5 20v-2a5.5 5.5 0 0 1 11 0v2"/><circle cx="5" cy="9.5" r="2.2"/><path d="M1.5 19v-1.5A3.5 3.5 0 0 1 6 14.2"/><circle cx="19" cy="9.5" r="2.2"/><path d="M22.5 19v-1.5a3.5 3.5 0 0 0-4.5-3.3"/>',
    'houses': '<path d="M2 20v-8.5l4.5-4 4.5 4V20"/><path d="M13 20v-8.5l4.5-4 4.5 4V20"/><path d="M1 20h22"/><path d="M5 20v-4h3v4"/><path d="M16 20v-4h3v4"/><path d="M12 6.2c-.8-1.2-2.6-.9-2.6.6 0 1.2 2.6 2.7 2.6 2.7s2.6-1.5 2.6-2.7c0-1.5-1.8-1.8-2.6-.6Z"/>',
    'seal': '<circle cx="12" cy="9.5" r="6.5"/><path d="M8.5 15 7 22l5-2.5 5 2.5-1.5-7"/><path d="m9.3 9.6 1.9 1.9 3.6-3.6"/>',
    'vote': '<path d="M3.5 13h17v8h-17z"/><path d="M8 13V3.5h8V13"/><path d="m10 8.2 1.5 1.5L14.2 7"/><path d="M7 16.5h10"/>',
    'coins': '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 12v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6"/>',
    'crown': '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-2 10H5Z"/><path d="M5 21h14"/>',
    'down': '<path d="m3 6 6 6 4-4 8 8"/><path d="M15 16h6v-6"/>',
    'alone': '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    'box': '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5Z"/><path d="m3 7.5 9 4.5 9-4.5"/><path d="M12 12v9"/>',
    'globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3Z"/>',
    'cart': '<path d="M2.5 3.5H5L7.5 15h11l2-8H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    'heart': '<path d="M12 20C5 15.5 3 12.5 3 9a4.5 4.5 0 0 1 9-1.5A4.5 4.5 0 0 1 21 9c0 3.5-2 6.5-9 11Z"/>',
    'pen': '<path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5Z"/><path d="m14 6.5 3 3"/><path d="M13 20h7"/>',
    'repeat': '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
    'note': '<path d="M6 3h8l5 5v13H6Z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h4"/>',
    'pause': '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    'tick': '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    'compass': '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
}


def make_icons(folder):
    items = []
    for name, body in ICONS.items():
        for col in ('cream', 'green', 'clay', 'gold', 'ink'):
            svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%s" stroke-width="1.6" '
                   'stroke-linecap="round" stroke-linejoin="round">%s</svg>') % (HEX[col], body)
            items.append(dict(name='%s-%s' % (name, col), svg=svg))
    j = pathlib.Path(folder) / 'icons.json'
    j.write_text(json.dumps(items))
    subprocess.run(['node', str(HERE / 'render_icons.js'), str(j), str(folder)], check=True)


def icon(slide, name, color, x, y, size):
    return slide.shapes.add_picture(str(ICON_DIR / ('%s-%s.png' % (name, color))), px(x), px(y), px(size), px(size))


# ------------------------------------------------------------------ text measuring (real font metrics)
@lru_cache(None)
def _font(size, bold):
    return ImageFont.truetype(str(FONTS / ('BricolageGrotesque-%s.ttf' % ('ExtraBold' if bold else 'Regular'))), size)


def n_lines(text, size, w, bold=False):
    f = _font(int(size), bold)
    n = 0
    for para in text.split('\n'):
        line = ''
        n += 1
        for word in para.split(' '):
            t = (line + ' ' + word).strip()
            if f.getlength(t) * 1.04 > w and line:
                n += 1
                line = word
            else:
                line = t
    return n


def fit(text, w, h, size, bold=False, lh=1.32, minimum=16):
    while size > minimum and n_lines(text, size, w, bold) * size * lh > h:
        size -= 1
    return size


# ------------------------------------------------------------------ drawing helpers
def shape(slide, kind, x, y, w, h, fill, line=None, radius=24, width=1.5):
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
        s.line.width = Pt(width)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    return s


def label(s, text, size, color, bold=True):
    tf = s.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = px(4)
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = text
    r.font.name = FONT
    r.font.size = Pt(size * 0.5)
    r.font.bold = bold
    r.font.color.rgb = C[color]


def text(slide, x, y, w, h, paras, align='left', anchor='top', name=None):
    """paras = [(runs, space_before_px)], runs = [(text, size_px, bold, color)]"""
    tb = slide.shapes.add_textbox(px(x), px(y), px(w), px(h))
    if name:
        tb.name = name
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = {'top': MSO_ANCHOR.TOP, 'middle': MSO_ANCHOR.MIDDLE, 'bottom': MSO_ANCHOR.BOTTOM}[anchor]
    for i, (runs, before) in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.line_spacing = 1.08
        p.alignment = {'left': PP_ALIGN.LEFT, 'center': PP_ALIGN.CENTER, 'right': PP_ALIGN.RIGHT}[align]
        if before:
            p.space_before = Pt(before * 0.5)
        for t, size, bold, color in runs:
            r = p.add_run()
            r.text = t
            r.font.name = FONT
            r.font.size = Pt(size * 0.5)
            r.font.bold = bold
            r.font.color.rgb = C[color]
    return tb


def one(slide, x, y, w, h, t, size, bold, color, **kw):
    return text(slide, x, y, w, h, [([(t, size, bold, color)], 0)], **kw)


def line(slide, x1, y1, x2, y2, color, width=2.0):
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, px(x1), px(y1), px(x2), px(y2))
    c.line.color.rgb = C[color]
    c.line.width = Pt(width)
    return c


def foot(slide, n, dark=False, left_dark=False):
    one(slide, 128 if not left_dark else 96, 990, 600, 30, UI[LANG]['footer'], 22, False, 'ondark' if (dark or left_dark) else 'soft')
    one(slide, 1592, 990, 200, 30, str(n), 22, False, 'ondark' if dark else 'soft', align='right')


def head(slide, s, dark=False, y=96, w=1664, title_size=64):
    one(slide, 128, y, w, 30, s['eyebrow'].upper(), 24, True, 'gold' if dark else 'clay')
    y += 46
    size = fit(s['title'], w, 2 * title_size * 1.25, title_size, True, 1.2)
    nl = n_lines(s['title'], size, w, True)
    one(slide, 128, y, w, size * 1.2 * nl, s['title'], size, True, 'cream' if dark else 'ink', name='Title')
    y += size * 1.2 * nl + 10
    if s.get('lead'):
        nl = n_lines(s['lead'], 30, w)
        one(slide, 128, y, w, 40 * nl, s['lead'], 30, False, 'ondark' if dark else 'soft')
        y += 40 * nl
    return y + 36


def card(slide, x, y, w, h, title, body, ic=None, dark=False, tsize=34, bsize=24, fill=None):
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill or ('green2' if dark else 'paper'), None if dark or fill else 'sand', 22)
    top = y + 30
    if ic:
        c = shape(slide, MSO_SHAPE.OVAL, x + 28, top, 84, 84, 'green' if not dark else 'green')
        c.line.fill.background()
        icon(slide, ic, 'gold' if dark else 'cream', x + 44, top + 16, 52)
        top += 106
    else:
        shape(slide, MSO_SHAPE.RECTANGLE, x + 30, top, 54, 8, 'gold' if dark else 'clay')
        top += 26
    iw = w - 56
    ts = fit(title, iw, tsize * 2.5, tsize, True, 1.2, 22)
    tl = n_lines(title, ts, iw, True)
    bs = fit(body, iw, y + h - 24 - top - ts * 1.25 * tl - 10, bsize, False, 1.3, 16)
    text(slide, x + 28, top, iw, y + h - 20 - top, [([(title, ts, True, 'cream' if dark else 'ink')], 0),
                                                   ([(body, bs, False, 'ondark' if dark else 'soft')], 10)])


def band(slide, y, h, main, sub=None, fill='green', origin=None, x=128, w=1664):
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill, None, 20)
    dark = fill in ('green', 'green2')
    ms = fit(main, w - 96, (h - 40) * (0.62 if sub or origin else 1), 34, True, 1.2, 20)
    paras = [([(main, ms, True, 'gold' if dark and (sub or origin) else ('cream' if dark else 'ink'))], 0)]
    extra = []
    if sub:
        extra.append((sub, 26, False, 'cream' if dark else 'ink'))
    if origin:
        extra.append((('   ·   ' if sub else '') + origin, 22, False, 'ondark' if dark else 'soft'))
    if extra:
        paras.append((extra, 6))
    text(slide, x + 48, y, w - 96, h, paras, anchor='middle')


# ------------------------------------------------------------------ click animations (p:timing)
P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'


class Anim:
    """Everything drawn after click() belongs to that click; also(delay) starts a delayed part of the same click."""

    def __init__(self, slide):
        self.slide = slide
        self.groups = []
        self.open = None

    def _n(self):
        return len(self.slide.shapes)

    def _close(self):
        if self.open:
            g, start, delay, eff = self.open
            shapes = list(self.slide.shapes)[start:self._n()]
            if shapes:
                g.append((shapes, delay, eff))
            self.open = None

    def click(self, eff='fade'):
        self._close()
        self.groups.append([])
        self.open = (self.groups[-1], self._n(), 0, eff)

    def also(self, delay, eff='fade'):
        self._close()
        self.open = (self.groups[-1], self._n(), delay, eff)

    def finish(self):
        self._close()
        sld = self.slide._element
        ids = iter(range(1, 10000))
        clr = sld.find(qn('p:clrMapOvr'))
        anchor = clr if clr is not None else sld.find(qn('p:cSld'))
        trans = etree.SubElement(sld, qn('p:transition'), spd='med')
        etree.SubElement(trans, qn('p:fade'))
        anchor.addnext(trans)
        groups = [g for g in self.groups if g]
        if not groups:
            return 0
        x = ['<p:timing xmlns:p="%s"><p:tnLst><p:par><p:cTn id="%d" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
             '<p:seq concurrent="1" nextAc="seek"><p:cTn id="%d" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' % (P_NS, next(ids), next(ids))]
        bld = []
        for g in groups:
            x.append('<p:par><p:cTn id="%d" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst>' % next(ids))
            for shapes, delay, eff in g:
                x.append('<p:par><p:cTn id="%d" fill="hold"><p:stCondLst><p:cond delay="%d"/></p:stCondLst><p:childTnLst>' % (next(ids), delay))
                for k, shp in enumerate(shapes):
                    sid = shp.shape_id
                    node = 'clickEffect' if (k == 0 and delay == 0 and shapes is g[0][0]) else 'withEffect'
                    vis = ('<p:set><p:cBhvr><p:cTn id="%d" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>'
                           '<p:tgtEl><p:spTgt spid="%d"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
                           '<p:to><p:strVal val="visible"/></p:to></p:set>' % (next(ids), sid))
                    if eff == 'fly':
                        head_ = '<p:cTn id="%d" presetID="2" presetClass="entr" presetSubtype="4" fill="hold" grpId="0" nodeType="%s">' % (next(ids), node)
                        body = vis + ''.join(
                            '<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="%d" dur="600" fill="hold"/>'
                            '<p:tgtEl><p:spTgt spid="%d"/></p:tgtEl><p:attrNameLst><p:attrName>%s</p:attrName></p:attrNameLst></p:cBhvr>'
                            '<p:tavLst><p:tav tm="0"><p:val><p:strVal val="%s"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="%s"/></p:val></p:tav></p:tavLst></p:anim>'
                            % (next(ids), sid, attr, a, b) for attr, a, b in (('ppt_x', '#ppt_x', '#ppt_x'), ('ppt_y', '1+#ppt_h/2', '#ppt_y')))
                    else:
                        head_ = '<p:cTn id="%d" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="%s">' % (next(ids), node)
                        body = vis + ('<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="%d" dur="600"/>'
                                      '<p:tgtEl><p:spTgt spid="%d"/></p:tgtEl></p:cBhvr></p:animEffect>' % (next(ids), sid))
                    x.append('<p:par>%s<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>%s</p:childTnLst></p:cTn></p:par>' % (head_, body))
                    if shp._element.tag == qn('p:sp'):
                        bld.append('<p:bldP spid="%d" grpId="0" animBg="1"/>' % sid)
                x.append('</p:childTnLst></p:cTn></p:par>')
            x.append('</p:childTnLst></p:cTn></p:par>')
        x.append('</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
                 '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
                 '</p:childTnLst></p:cTn></p:par></p:tnLst>')
        if bld:
            x.append('<p:bldLst>%s</p:bldLst>' % ''.join(bld))
        x.append('</p:timing>')
        trans.addnext(etree.fromstring(''.join(x)))
        return len(groups)


# ------------------------------------------------------------------ layouts
def l_cover(slide, s, a, n):
    bg(slide, 'green')
    slide.shapes.add_picture(str(IMG / 'verbund-reverse.png'), px(128), px(110), px(520), px(140))
    ts = fit(s['title'], 860, 260, 92, True, 1.15)
    one(slide, 128, 330, 860, 260, s['title'], ts, True, 'cream', name='Title', anchor='bottom')
    one(slide, 128, 620, 820, 170, s['lead'], 32, False, 'ondark')
    one(slide, 128, 830, 860, 40, s['presenter'], 26, True, 'gold')
    cx, cy, r = 1440, 540, 300
    ring = shape(slide, MSO_SHAPE.OVAL, cx - r, cy - r, 2 * r, 2 * r, None, 'gold', width=1.5)
    for i in range(10):
        ang = 2 * math.pi * i / 10 - math.pi / 2
        line(slide, cx + 150 * math.cos(ang), cy + 150 * math.sin(ang), cx + (r - 58) * math.cos(ang), cy + (r - 58) * math.sin(ang), 'gold', 1.5)
    c = shape(slide, MSO_SHAPE.OVAL, cx - 150, cy - 150, 300, 300, 'gold')
    label(c, 'AfroKauf', 34, 'ink')
    for i, p in enumerate(PRINCIPLES):
        ang = 2 * math.pi * i / 10 - math.pi / 2
        x, y = cx + r * math.cos(ang), cy + r * math.sin(ang)
        node = shape(slide, MSO_SHAPE.OVAL, x - 58, y - 58, 116, 116, 'green2', 'gold', width=2)
        icon(slide, p['icon'], 'cream', x - 30, y - 30, 60)
    del ring, node
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


def l_trust(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    w = (1664 - 3 * 32) / 4
    h = 790 - y
    for i, ((t, body), ic) in enumerate(zip(s['cards'], ('coins', 'crown', 'down', 'alone'))):
        a.click('fly')
        card(slide, 128 + i * (w + 32), y, w, h, t, body, ic, tsize=32, bsize=28)
    a.click()
    band(slide, 820, 130, s['quote'], s['trans'], 'green', s['origin'])
    foot(slide, n)


def l_lived(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    w = (1664 - 2 * 32) / 3
    for i, ((t, body), ic) in enumerate(zip(s['cards'], ('box', 'globe', 'cart'))):
        a.click('fly')
        card(slide, 128 + i * (w + 32), y, w, 800 - y, t, body, ic, tsize=36, bsize=27)
    a.click()
    band(slide, 830, 120, s['band'], fill='sand')
    foot(slide, n)


def l_equation(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    w, gap = 470, (1664 - 3 * 470) / 2
    h = 780 - y
    for i, ((big, small, body), ic) in enumerate(zip(s['items'], ('talk', 'check', 'heart'))):
        x = 128 + i * (w + gap)
        a.click('fly' if i < 2 else 'fade')
        if i:
            sign = shape(slide, MSO_SHAPE.OVAL, x - gap / 2 - 44, y + h / 2 - 44, 88, 88, 'gold')
            label(sign, '+' if i == 1 else '=', 48, 'ink')
        last = i == 2
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, 'green' if last else 'paper', None if last else 'sand', 24)
        icon(slide, ic, 'gold' if last else 'clay', x + 36, y + 36, 86)
        text(slide, x + 36, y + 140, w - 72, h - 160, [([(big, 50, True, 'cream' if last else 'ink')], 0),
                                                       ([(small.upper(), 22, True, 'gold' if last else 'clay')], 6),
                                                       ([(body, fit(body, w - 72, h - 300, 32), False, 'ondark' if last else 'soft')], 18)])
    a.click()
    band(slide, 820, 130, s['band'], fill='sand')
    foot(slide, n)


def l_overview(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    cols, gap = 5, 28
    w = (1664 - (cols - 1) * gap) / cols
    h = (810 - y - gap) / 2
    for i, p in enumerate(PRINCIPLES):
        if i == 0:
            a.click('fly')
        else:
            a.also(i * 150, 'fly')
        x, yy = 128 + (i % cols) * (w + gap), y + (i // cols) * (h + gap)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, w, h, 'paper', 'sand', 20)
        c = shape(slide, MSO_SHAPE.OVAL, x + 22, yy + 22, 58, 58, 'gold')
        label(c, str(i + 1), 26, 'ink')
        icon(slide, p['icon'], 'green', x + w - 22 - 64, yy + 18, 64)
        nm = p[LANG]['name']
        ns = fit(nm, w - 44, h - 110, 28, True, 1.2, 18)
        one(slide, x + 22, yy + 100, w - 44, h - 110, nm, ns, True, 'ink')
    a.click()
    band(slide, 838, 112, s['quote'], s['trans'], 'green', s['origin'])
    foot(slide, n)


def l_principle(slide, k, p, a, n):
    u = UI[LANG]
    bg(slide, 'cream')
    shape(slide, MSO_SHAPE.RECTANGLE, 0, 0, 600, 1080, 'green')
    c = shape(slide, MSO_SHAPE.OVAL, 96, 96, 112, 112, 'gold')
    label(c, str(k), 52, 'ink')
    ring = shape(slide, MSO_SHAPE.OVAL, 96, 250, 210, 210, 'green2', 'gold', width=2)
    del ring
    icon(slide, PRINCIPLES[k - 1]['icon'], 'cream', 96 + 35, 250 + 35, 140)
    ns = fit(p['name'], 420, 250, 62, True, 1.15, 34)
    nl = n_lines(p['name'], ns, 420, True)
    one(slide, 96, 500, 420, ns * 1.2 * nl, p['name'], ns, True, 'cream', name='Title')
    sy = 500 + ns * 1.2 * nl + 40
    one(slide, 96, sy, 420, 960 - sy, p['short'], fit(p['short'], 420, 960 - sy, 30, False, 1.3), False, 'gold')
    one(slide, 96, 990, 480, 30, u['footer'], 22, False, 'ondark')
    one(slide, 1592, 990, 200, 30, str(n), 22, False, 'soft', align='right')

    X, W = 680, 1112
    one(slide, X, 92, W, 30, ('%s %d %s 10' % (u['principle'], k, u['of'])).upper(), 24, True, 'clay')

    def section(y, title, body, size, h, color):
        shape(slide, MSO_SHAPE.RECTANGLE, X, y + 8, 8, 24, 'gold')
        one(slide, X + 22, y, W - 22, 34, title.upper(), 22, True, 'clay')
        one(slide, X, y + 42, W, h, body, size, False, color)

    ms, ws = 32, 29          # meaning and why share the space between y 148 and 548
    while True:
        hm = n_lines(p["meaning"], ms, W) * ms * 1.42
        hw = n_lines(p["why"], ws, W) * ws * 1.42
        if hm + hw <= 400 - 2 * 42 - 54 or ws <= 18:
            break
        ms, ws = ms - 1, ws - 1
    a.click()
    section(148, u['meaning'], p['meaning'], ms, hm, 'ink')
    a.click()
    section(148 + 42 + hm + 30, u['why'], p['why'], ws, hw, 'soft')
    a.click()
    shape(slide, MSO_SHAPE.RECTANGLE, X, 548 + 8, 8, 24, 'gold')
    one(slide, X + 22, 548, W - 22, 34, u['real'].upper(), 22, True, 'clay')
    w = (W - 2 * 24) / 3
    for i, r in enumerate(p['real']):
        if i:
            a.also(i * 200, 'fly')
        else:
            a.also(0, 'fly')
        x = X + i * (w + 24)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 596, w, 186, 'paper', 'sand', 18)
        shape(slide, MSO_SHAPE.OVAL, x + 22, 618, 44, 44, 'green')
        icon(slide, 'tick', 'gold', x + 30, 626, 28)
        rs = fit(r, w - 44, 186 - 92, 27, False, 1.32, 17)
        one(slide, x + 22, 674, w - 44, 100, r, rs, False, 'ink')
    a.click()
    shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, X, 806, W, 150, 'sand', None, 20)
    icon(slide, 'talk', 'clay', X + 32, 806 + 47, 56)
    q = ('„%s“' if LANG == 'de' else '« %s »' if LANG == 'fr' else '“%s”') % p['quote']
    qs = fit(q, W - 150, 70 if p['trans'] else 100, 32, True, 1.2, 20)
    paras = [([(q, qs, True, 'ink')], 0)]
    sub = [(p['trans'], 24, False, 'ink')] if p['trans'] else []
    sub.append((('   ·   ' if p['trans'] else '') + p['origin'], 21, False, 'soft'))
    paras.append((sub, 6))
    text(slide, X + 112, 806, W - 150, 150, paras, anchor='middle')


def l_steps(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    cols, gap = 3, 32
    w = (1664 - (cols - 1) * gap) / cols
    h = (950 - y - gap) / 2
    for i, ((t, body), ic) in enumerate(zip(s['steps'], ('talk', 'vote', 'pen', 'people', 'compass', 'repeat'))):
        a.click('fly')
        x, yy = 128 + (i % cols) * (w + gap), y + (i // cols) * (h + gap)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, yy, w, h, 'green' if i == 5 else 'paper', None if i == 5 else 'sand', 22)
        dark = i == 5
        c = shape(slide, MSO_SHAPE.OVAL, x + 28, yy + 28, 64, 64, 'gold')
        label(c, str(i + 1), 28, 'ink')
        icon(slide, ic, 'gold' if dark else 'clay', x + w - 28 - 64, yy + 28, 64)
        ts = fit(t, w - 56, 50, 32, True, 1.2, 22)
        bs = fit(body, w - 56, h - 160, 27, False, 1.32, 17)
        text(slide, x + 28, yy + 110, w - 56, h - 120, [([(t, ts, True, 'cream' if dark else 'ink')], 0),
                                                        ([(body, bs, False, 'ondark' if dark else 'soft')], 8)])
    foot(slide, n)


def l_broken(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['stages'])
    gap = 96
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    for i, ((t, body), ic) in enumerate(zip(s['stages'], ('talk', 'note', 'pause'))):
        a.click('fly')
        x = 128 + i * (w + gap)
        if i:
            shape(slide, MSO_SHAPE.RIGHT_ARROW, x - gap + 18, y + h / 2 - 30, gap - 36, 60, 'gold')
        dark = i == k - 1
        card(slide, x, y, w, h, t, body, ic, dark=dark, tsize=36, bsize=30, fill='green' if dark else None)
    a.click()
    band(slide, 820, 130, s['band'], fill='sand')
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
    hh = 190
    for i, ((t, body), ic) in enumerate(zip(s['points'], ('coins', 'vote', 'note', 'pen'))):
        a.click('fly')
        card(slide, X + (i % 2) * (w + 28), y + (i // 2) * (hh + 24), w, hh, t, body, None, tsize=30, bsize=25)
        icon(slide, ic, 'clay', X + (i % 2) * (w + 28) + w - 76, y + (i // 2) * (hh + 24) + 22, 52)
    a.click()
    qy = y + 2 * hh + 48
    band(slide, qy, 950 - qy, s['quote'], fill='green', x=X, w=1792 - X)
    foot(slide, n)


def l_motto(slide, s, a, n):
    bg(slide, 'green')
    one(slide, 128, 110, 1664, 30, s['eyebrow'].upper(), 24, True, 'gold')
    a.click()
    ms = fit(s['motto'], 1500, 330, 76, True, 1.15)
    one(slide, 128, 170, 1500, 340, s['motto'], ms, True, 'cream', name='Title', anchor='middle')
    one(slide, 128, 530, 1500, 40, '— ' + s['origin'], 26, False, 'gold')
    w = (1664 - 32) / 2
    for i, (q, o) in enumerate(s['sayings']):
        a.click('fly')
        x = 128 + i * (w + 32)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 630, w, 300, 'green2', None, 22)
        icon(slide, 'globe' if i == 0 else 'people', 'gold', x + 36, 664, 64)
        qs = fit(q, w - 72, 150, 32, True, 1.25, 20)
        text(slide, x + 36, 748, w - 72, 170, [([(q, qs, True, 'cream')], 0), ([(o, 22, False, 'ondark')], 10)])
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))
    foot(slide, n, dark=True)


def l_next(slide, s, a, n):
    bg(slide, 'cream')
    y = head(slide, s)
    k = len(s['steps'])
    gap = 32
    w = (1664 - gap * (k - 1)) / k
    h = 790 - y
    for i, ((t, body), ic) in enumerate(zip(s['steps'], ('book', 'talk', 'vote', 'pen'))):
        a.click('fly')
        x = 128 + i * (w + gap)
        dark = i == k - 1
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, 'green' if dark else 'paper', None if dark else 'sand', 22)
        c = shape(slide, MSO_SHAPE.OVAL, x + 28, y + 28, 64, 64, 'gold')
        label(c, str(i + 1), 28, 'ink')
        icon(slide, ic, 'gold' if dark else 'clay', x + w - 28 - 64, y + 28, 64)
        ts = fit(t, w - 56, 50, 36, True, 1.2, 22)
        bs = fit(body, w - 56, h - 180, 28, False, 1.32, 17)
        text(slide, x + 28, y + 116, w - 56, h - 130, [([(t, ts, True, 'cream' if dark else 'ink')], 0),
                                                       ([(body, bs, False, 'ondark' if dark else 'soft')], 10)])
    a.click()
    band(slide, 820, 130, s['closing'], fill='green')
    foot(slide, n)


LAYOUTS = dict(cover=l_cover, trust=l_trust, lived=l_lived, equation=l_equation, overview=l_overview,
               steps=l_steps, broken=l_broken, founder=l_founder, motto=l_motto, next=l_next)


def build(lang):
    global LANG
    LANG = lang
    prs = Presentation()
    prs.slide_width, prs.slide_height = px(1920), px(1080)
    n = 0
    clicks = []

    def new():
        nonlocal n
        n += 1
        sl = prs.slides.add_slide(prs.slide_layouts[6])
        return sl, Anim(sl)

    for spec in SLIDES:
        if spec['layout'] == 'principles':
            for k, p in enumerate(PRINCIPLES, 1):
                sl, a = new()
                l_principle(sl, k, p[lang], a, n)
                v1.notes(sl, principle_notes(lang, k, p[lang]))
                clicks.append((n, a.finish(), sl.notes_slide.notes_text_frame.text.count('[' + UI[lang]['click'] + ']')))
            continue
        sl, a = new()
        s = spec[lang]
        LAYOUTS[spec['layout']](sl, s, a, n)
        v1.notes(sl, s['notes'])
        clicks.append((n, a.finish(), sl.notes_slide.notes_text_frame.text.count('[' + UI[lang]['click'] + ']')))
    bad = [c for c in clicks if c[1] != c[2]]
    if bad:
        raise SystemExit('%s: clicks in the slide and [CLICK] marks in the notes differ (slide, clicks, marks): %s' % (lang, bad))
    prs.core_properties.title = 'AfroKauf – %s' % NAMES[lang][1]
    prs.core_properties.author = 'AfroKauf Verbund'
    out = OUT / ('AfroKauf Unity Principles (%s).pptx' % NAMES[lang][0])
    prs.save(out)
    return out


if __name__ == '__main__':
    IMG = pathlib.Path(sys.argv[1])
    OUT = pathlib.Path(sys.argv[2])
    OUT.mkdir(parents=True, exist_ok=True)
    LANG = 'en'
    with tempfile.TemporaryDirectory() as tmp:
        ICON_DIR = pathlib.Path(tmp)
        make_icons(ICON_DIR)
        STRIPE = stripe(ICON_DIR / '_stripe.png')
        for lang in sys.argv[3:] or ('en', 'de', 'fr'):
            print(build(lang))
