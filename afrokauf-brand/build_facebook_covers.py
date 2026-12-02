#!/usr/bin/env python3
"""General Facebook page covers (no live show), as Inkscape templates (SVG with live text and layers).

    python3 build_facebook_covers.py        # writes social/facebook/*.svg

Four designs, each in German, English and French, 1640 x 624 (Facebook's recommended size):
  1 classic   - green, logo + "African shops near you"           (for customers)
  2 home      - cream, "The taste of home, right around the corner" (for customers)
  3 together  - green, "Stronger together" + three benefits     (for shop owners)
  4 network   - green, "Many shops. One voice." + shop network  (for shop owners)
Texts you may change are labelled "EDIT: ..." in Inkscape (install fonts/ first). Each file has a hidden
"Safe zone guide" layer: everything inside it is visible on phones and computers.
Export at width 3280 px (double size) for a sharp picture on every screen.
"""
import math
import random

import build_brand as B

T, doc, lockup, mark, dots, stripe, fmt, write = B.T, B.doc, B.lockup, B.mark, B.dots, B.stripe, B.fmt, B.write
GREEN, GREEN2, GOLD, CLAY, CREAM, SAND, MUTED, SOFT = B.GREEN, '#17644D', B.GOLD, B.CLAY, B.CREAM, B.SAND, B.MUTED, '#CFE0D8'
W, H = 1640, 624
SX, SY, SW, SH = 250, 70, 1140, 420  # safe zone: phones cut the sides, computers cut a little top and bottom

TEXT = {
    'de': dict(
        classic=('Afroshops in deiner Nähe', 'Shops finden · Angebote · Interviews'),
        home=(['Der Geschmack von Zuhause –', 'ganz in deiner Nähe'], 'Afroshops in ganz Deutschland finden'),
        together=('Gemeinsam stark', 'Der Verbund für Afroshops in Deutschland', ['Gefunden werden', 'Gemeinsam werben', 'Gemeinsam einkaufen']),
        network=(['Viele Shops.', 'Eine Stimme.'], 'Der Verbund für Afroshops in Deutschland')),
    'en': dict(
        classic=('African shops near you', 'Find shops · offers · interviews'),
        home=(['The taste of home –', 'right around the corner'], 'Find African shops all over Germany'),
        together=('Stronger together', 'The network for African shops in Germany', ['Get found', 'Market together', 'Buy together']),
        network=(['Many shops.', 'One voice.'], 'The network for African shops in Germany')),
    'fr': dict(
        classic=('Boutiques africaines près de chez vous', 'Boutiques · offres · interviews'),
        home=(['Le goût de chez soi –', 'tout près de chez vous'], 'Trouvez des boutiques africaines partout en Allemagne'),
        together=('Plus forts ensemble', 'Le réseau des boutiques africaines en Allemagne', ['Être trouvé', 'Promouvoir ensemble', 'Acheter ensemble']),
        network=(['Plusieurs boutiques.', 'Une seule voix.'], 'Le réseau des boutiques africaines en Allemagne')),
}


def width(face, text, size):
    return face.paths(text, size)[1]


def fit(face, lines, size, max_w):
    """largest size <= size so every line fits max_w"""
    while max(width(face, s, size) for s in lines) > max_w and size > 10:
        size *= 0.97
    return size


def green_bg(fill=GREEN):
    return ('<rect width="%d" height="%d" fill="%s"/>' % (W, H, fill) + dots(0, 0, W, H, H / 18.0, H / 260.0, '#FFFFFF', 0.08)
            + '<circle cx="%s" cy="%s" r="%s" fill="%s" fill-opacity="0.16"/>' % (fmt(W * 0.88), fmt(H * 0.1), fmt(H * 0.8), GOLD)
            + stripe(0, H - H * 0.04, W, H * 0.04, H * 0.12))


def guide():
    return B.safe_zone(SX, SY, SW, SH, 'SAFE ZONE – keep text and logo inside', H / 40.0)


def page(title, bg, art):
    return doc(W, H, '', title, layers=[('Background', bg, True), ('Logo and text', art, False),
                                        ('Safe zone guide (hidden)', guide(), True, True)])


def classic(lang):
    title, line = TEXT[lang]['classic']
    bg, art, _ = B.header(W, H, (SX, SY, SW, SH), 'customers', title, line)
    return page('Facebook cover 1 classic (%s)' % lang, bg, art)


def home(lang):
    lines, sub = TEXT[lang]['home']
    bg = ('<rect width="%d" height="%d" fill="%s"/>' % (W, H, CREAM) + dots(0, 0, W, H, H / 18.0, H / 230.0, SAND, 0.9)
          + '<circle cx="%s" cy="%s" r="%s" fill="%s" fill-opacity="0.18"/>' % (fmt(W * 0.9), fmt(H * 0.05), fmt(H * 0.7), GOLD)
          + stripe(0, 0, W, H * 0.025, H * 0.12) + stripe(0, H - H * 0.04, W, H * 0.04, H * 0.12))
    cx, cy, r = SX + SW - 175, SY + SH / 2 + 5, 165
    m, mw = mark(0, 0, 175, 'reverse')
    m, _ = mark(cx - mw / 2, cy - 87 - 6, 175, 'reverse')
    circle = ('<g inkscape:label="Brand circle (put a shop photo here if you like)">'
              '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="10"/>'
              '<circle cx="%s" cy="%s" r="%s" fill="%s"/>%s</g>' % (fmt(cx), fmt(cy), fmt(r + 16), GOLD, fmt(cx), fmt(cy), fmt(r), GREEN, m))
    tx = SX + 30
    max_w = cx - r - 60 - tx
    logo, lw, lh = lockup(tx, SY + 25, 46, 'color')
    size = fit(B.XB, lines, 74, max_w)
    ty = SY + 25 + lh + 40 + size
    subsize = fit(B.RG, [sub], 32, max_w)
    art = (logo
           + T(tx, ty, '', size, 800, GREEN, label='Headline', lines=lines, lh=1.08)
           + '<rect x="%s" y="%s" width="90" height="6" rx="3" fill="%s"/>' % (fmt(tx), fmt(ty + size * 1.08 + 30), CLAY)
           + T(tx, ty + size * 1.08 + 30 + 22 + subsize, sub, subsize, 600, MUTED, label='Line under the headline')
           + circle)
    return page('Facebook cover 2 taste of home (%s)' % lang, bg, art)


def together(lang):
    title, line, chips = TEXT[lang]['together']
    tx = SX + 30
    logo, lw, lh = lockup(tx, SY + 20, 48, 'reverse', verbund=True)
    tsize = fit(B.XB, [title], 84, SW - 60)
    ty = SY + 20 + lh + 30 + tsize
    lsize = fit(B.RG, [line], 34, SW - 60)
    ly = ty + 18 + lsize
    # three benefit chips in one row
    csize = 27
    pad, gap, dot = 26, 18, 22
    widths = [width(B.SB, c, csize) + pad * 2 + dot + 12 for c in chips]
    while sum(widths) + gap * 2 > SW - 60:
        csize *= 0.96
        widths = [width(B.SB, c, csize) + pad * 2 + dot + 12 for c in chips]
    cy, ch, x = ly + 40, csize * 2.2, tx
    row = ''
    for c, w in zip(chips, widths):
        tick = ('<circle cx="%s" cy="%s" r="%s" fill="%s"/><path d="M%s %s l%s %s l%s %s" fill="none" stroke="%s" stroke-width="3" '
                'stroke-linecap="round" stroke-linejoin="round"/>') % (
            fmt(x + pad + dot / 2), fmt(cy + ch / 2), fmt(dot / 2), GOLD, fmt(x + pad + 5.5), fmt(cy + ch / 2 + 0.5), fmt(4), fmt(4), fmt(7), fmt(-8), GREEN)
        row += ('<g inkscape:label="Benefit"><rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" stroke="%s" stroke-width="2"/>%s%s</g>' % (
            fmt(x), fmt(cy), fmt(w), fmt(ch), fmt(ch / 2), GREEN2, GOLD, tick,
            T(x + pad + dot + 12, cy + ch / 2 + csize * 0.35, c, csize, 600, CREAM, label='Benefit')))
        x += w + gap
    art = (logo + T(tx, ty, title, tsize, 800, CREAM, label='Title') + T(tx, ly, line, lsize, 400, SOFT, label='Line') + row)
    return page('Facebook cover 3 stronger together (%s)' % lang, green_bg(), art)


def network_art():
    """Abstract network of shops on the right: dots joined by thin lines, the bag mark in the middle."""
    rnd = random.Random(7)
    hub = (1260, 300)
    nodes = []
    while len(nodes) < 26:
        a, d = rnd.uniform(0, 2 * math.pi), rnd.uniform(110, 330)
        x, y = hub[0] + math.cos(a) * d * 1.25, hub[1] + math.sin(a) * d * 0.82
        if 40 < y < H - 50 and 910 < x < W - 20 and all(math.hypot(x - p[0], y - p[1]) > 62 for p in nodes):
            nodes.append((x, y))
    lines = []
    for i, p in enumerate(nodes):
        near = sorted(range(len(nodes)), key=lambda j: math.hypot(nodes[j][0] - p[0], nodes[j][1] - p[1]))[1:3]
        for j in near:
            if i < j or i not in sorted(range(len(nodes)), key=lambda k: math.hypot(nodes[k][0] - nodes[j][0], nodes[k][1] - nodes[j][1]))[1:3]:
                lines.append((p, nodes[j]))
    for p in nodes:
        if math.hypot(p[0] - hub[0], p[1] - hub[1]) < 230:
            lines.append((p, hub))
    out = ''.join('<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-opacity="0.45" stroke-width="2"/>' % (
        fmt(a[0]), fmt(a[1]), fmt(b[0]), fmt(b[1]), SOFT) for a, b in lines)
    for k, (x, y) in enumerate(nodes):
        r = 9 if k % 3 else 13
        out += '<circle cx="%s" cy="%s" r="%s" fill="%s"/>' % (fmt(x), fmt(y), r, (GOLD, CREAM, CLAY)[k % 3])
    m, mw = mark(0, 0, 92, 'reverse')
    m, _ = mark(hub[0] - mw / 2, hub[1] - 46 - 4, 92, 'reverse')
    out += ('<circle cx="%d" cy="%d" r="86" fill="%s"/><circle cx="%d" cy="%d" r="96" fill="none" stroke="%s" stroke-width="6"/>%s' % (
        hub[0], hub[1], GREEN2, hub[0], hub[1], GOLD, m))
    return '<g inkscape:label="Shop network (decoration)">%s</g>' % out


def network(lang):
    lines, line = TEXT[lang]['network']
    tx = SX + 30
    max_w = 860 - tx  # text stays left of the network
    logo, lw, lh = lockup(tx, SY + 25, 46, 'reverse', verbund=True)
    size = fit(B.XB, lines, 82, max_w)
    ty = SY + 25 + lh + 35 + size
    lsize = fit(B.RG, [line], 30, max_w)
    art = (logo
           + T(tx, ty, '', size, 800, CREAM, label='Title', lines=[lines[0]])
           + T(tx, ty + size * 1.08, '', size, 800, GOLD, label='Title line 2', lines=[lines[1]])
           + T(tx, ty + size * 1.08 + 28 + lsize, line, lsize, 400, SOFT, label='Line'))
    return page('Facebook cover 4 many shops one voice (%s)' % lang, green_bg(), network_art() + art)


DESIGNS = [('1-classic', classic), ('2-taste-of-home', home), ('3-stronger-together', together), ('4-many-shops-one-voice', network)]


def build():
    files = []
    for lang in TEXT:
        for name, fn in DESIGNS:
            files.append(write('social/facebook/facebook-cover-%s-%s-1640x624.svg' % (name, lang), fn(lang)))
    return files


if __name__ == '__main__':
    for f in build():
        print(f.relative_to(B.ROOT))
