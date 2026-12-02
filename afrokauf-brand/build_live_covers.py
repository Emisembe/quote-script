#!/usr/bin/env python3
"""Live-show covers for social media, as Inkscape templates (SVG with live text and layers).

    python3 build_live_covers.py        # writes social/live/*.svg

- Facebook page cover 1640 x 624 ("Live every Friday"), German, English, French
- Facebook event / live announcement cover 1920 x 1005, German, English, French
Text stays editable in Inkscape (labels start with "EDIT:"); install fonts/ first. Each file has a hidden
"Safe zone guide" layer: switch it on (eye icon) to see what every phone and computer shows.
Logos come from build_brand.py, so they are exactly the brand logos.
"""
import build_brand as B

T, doc, lockup, mark, dots, stripe, fmt, write = B.T, B.doc, B.lockup, B.mark, B.dots, B.stripe, B.fmt, B.write
GREEN, GOLD, CLAY, CREAM, SOFT = B.GREEN, B.GOLD, B.CLAY, B.CREAM, '#CFE0D8'

TEXT = {
    'de': dict(live='LIVE', title=['Jeden Freitag', 'live'], when='Freitags · 18:00 Uhr',
               what='Afroshops, frische Angebote und Interviews', where='Facebook · Instagram · TikTok · YouTube',
               cta='Folgen und nichts verpassen'),
    'en': dict(live='LIVE', title=['Live', 'every Friday'], when='Fridays · 6 pm',
               what='African shops, fresh offers and interviews', where='Facebook · Instagram · TikTok · YouTube',
               cta='Follow so you don’t miss it'),
    'fr': dict(live='EN DIRECT', title=['En direct', 'chaque vendredi'], when='Le vendredi · 18 h',
               what='Boutiques africaines, offres et interviews', where='Facebook · Instagram · TikTok · YouTube',
               cta='Abonnez-vous pour ne rien manquer'),
}


def background(W, H):
    return ('<rect width="%d" height="%d" fill="%s"/>' % (W, H, GREEN) + dots(0, 0, W, H, H / 18.0, H / 260.0, '#FFFFFF', 0.08)
            + '<circle cx="%s" cy="%s" r="%s" fill="%s" fill-opacity="0.16"/>' % (fmt(W * 0.88), fmt(H * 0.12), fmt(H * 0.8), GOLD)
            + stripe(0, H - H * 0.04, W, H * 0.04, H * 0.12))


def pill(x, y, h, text):
    """red LIVE pill with a white dot; returns (svg, width)"""
    w = h * (1.15 + 0.62 * len(text))
    return ('<g inkscape:label="LIVE pill"><rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (fmt(x), fmt(y), fmt(w), fmt(h), fmt(h / 2), CLAY)
            + '<circle cx="%s" cy="%s" r="%s" fill="#FFFFFF"/>' % (fmt(x + h * 0.55), fmt(y + h / 2), fmt(h * 0.17))
            + T(x + h * 0.95, y + h * 0.7, text, h * 0.52, 800, '#FFFFFF', label='Live word', spacing=fmt(h * 0.04)) + '</g>'), w


def safe(x, y, w, h, H, note):
    return B.safe_zone(x, y, w, h, note, H / 40.0)


def facebook_cover(lang):
    """1640 x 624. Every device shows the middle part; keep everything inside the safe zone."""
    W, H = 1640, 624
    t = TEXT[lang]
    sx, sy, sw, sh = 250, 70, 1140, 420
    logo, lw, lh = lockup(0, 0, 70, 'reverse', verbund=True)
    lx = sx + 30
    logo, lw, lh = lockup(lx, sy + sh / 2 - lh / 2 - 12, 70, 'reverse', verbund=True)
    tx = lx + lw + 70
    p, pw = pill(tx, sy + 40, 54, t['live'])
    title = ' '.join(t['title'])
    art = (logo + '<rect x="%s" y="%s" width="4" height="%s" fill="%s"/>' % (fmt(tx - 36), fmt(sy + 50), fmt(sh - 100), GOLD) + p
           + T(tx, sy + 175, title, 66 if len(title) < 22 else 56, 800, CREAM, label='Title')
           + T(tx, sy + 245, t['when'], 44, 800, GOLD, label='Day and time')
           + T(tx, sy + 300, t['what'], 30, 400, SOFT, label='What happens')
           + T(tx, sy + 350, t['where'], 26, 600, CREAM, label='Platforms'))
    return doc(W, H, '', 'Facebook cover – live (%s)' % lang, layers=[
        ('Background', background(W, H), True), ('Logo and text', art, False),
        ('Safe zone guide (hidden)', safe(sx, sy, sw, sh, H, 'SAFE ZONE – keep text and logo inside'), True, True)])


def event_cover(lang):
    """1920 x 1005 (Facebook event and live announcement). The whole picture is shown; keep a margin."""
    W, H = 1920, 1005
    t = TEXT[lang]
    logo, lw, lh = lockup(110, 96, 60, 'reverse', verbund=True)
    p, pw = pill(110, 270, 72, t['live'])
    big = 118 if max(len(s) for s in t['title']) <= 13 else 100
    m, mw = mark(0, 0, 300, 'reverse')
    cx, cy, r = 1530, 470, 290
    m, _ = mark(cx - mw / 2, cy - 150 - 8, 300, 'reverse')
    circle = ('<g inkscape:label="Brand circle (put a host photo here if you like)">'
              '<circle cx="%d" cy="%d" r="%d" fill="#17644D"/><circle cx="%d" cy="%d" r="%d" fill="none" stroke="%s" stroke-width="14"/>%s</g>'
              % (cx, cy, r, cx, cy, r + 18, GOLD, m))
    art = (logo + p
           + T(104, 470, '', big, 800, CREAM, label='Title', lines=t['title'], lh=1.0)
           + T(110, 470 + big * 1.0 + 90, t['what'], 44, 400, SOFT, label='What happens')
           + T(110, 470 + big * 1.0 + 185, t['when'], 60, 800, GOLD, label='Day and time')
           + T(110, 470 + big * 1.0 + 250, t['where'], 36, 600, CREAM, label='Platforms')
           + T(cx, cy + r + 90, t['cta'], 34, 600, CREAM, 'middle', label='Call to action')
           + circle)
    return doc(W, H, '', 'Event / live cover (%s)' % lang, layers=[
        ('Background', background(W, H), True), ('Logo and text', art, False),
        ('Safe zone guide (hidden)', safe(60, 60, W - 120, H - 120, H, 'SAFE ZONE – keep a margin'), True, True)])


def build():
    files = []
    for lang in TEXT:
        files.append(write('social/live/facebook-cover-live-%s-1640x624.svg' % lang, facebook_cover(lang)))
        files.append(write('social/live/facebook-event-live-%s-1920x1005.svg' % lang, event_cover(lang)))
    return files


if __name__ == '__main__':
    for f in build():
        print(f.relative_to(B.ROOT))
