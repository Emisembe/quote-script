#!/usr/bin/env python3
"""Launch event posters, as Inkscape project files (SVG with live text and layers).

    python3 build_launch_poster.py          # writes templates/launch/*.svg

- A4 print poster (210 x 297 mm), English, German, French
- Social poster 1080 x 1350 (Instagram, Facebook, WhatsApp status), English, German, French
Every text you may want to change has a label that starts with "EDIT:" (Inkscape: Layers and Objects panel).
Date, time and the join line are in the TEXT block below: change them here and run the script again,
or change them in Inkscape. Install the fonts in fonts/ before you edit in Inkscape.
Each file has a hidden "QR code (optional)" layer: switch it on and replace the box with your QR code.
Export high-resolution files with render_launch_poster.js.
"""
import build_brand as B

T, doc, lockup, dots, stripe, fmt, write, qr_box = B.T, B.doc, B.lockup, B.dots, B.stripe, B.fmt, B.write, B.qr_box
GREEN, GOLD, CLAY, CREAM, SAND, INK, MUTED = B.GREEN, B.GOLD, B.CLAY, B.CREAM, B.SAND, B.INK, B.MUTED
SOFT = '#CFE0D8'

TEXT = {
    'en': dict(
        pill='LIVE ONLINE · FREE',
        title=['Stronger together.', 'Starting today.'],
        lead='The launch of AfroKauf Verbund – the network of African shops, kiosks and restaurants in Germany.',
        date='Sunday, 27 December 2026', time='6 pm German time · about 60 minutes',
        head='What you take home',
        points=[('Buy together', 'better prices when many shops order as one'),
                ('Your shop online', 'your own shop page and orders by WhatsApp'),
                ('Your city in numbers', 'how many shops your market can carry'),
                ('Free to join', 'listen first, decide later – no obligation')],
        who='For owners of African shops, kiosks, hair salons and restaurants – and everyone who wants to start one.',
        join_h='How to join', join='Online, from your phone or laptop. Send me a WhatsApp and I send you the link.',
        sign='Murdock Emisembe · Founder', share='Please share with every African shop you know.'),
    'de': dict(
        pill='LIVE ONLINE · KOSTENLOS',
        title=['Gemeinsam stärker.', 'Ab heute.'],
        lead='Der Start des AfroKauf Verbunds – das Netzwerk der afrikanischen Läden, Kioske und Restaurants in Deutschland.',
        date='Sonntag, 27. Dezember 2026', time='18:00 Uhr · etwa 60 Minuten',
        head='Das nehmen Sie mit',
        points=[('Gemeinsam einkaufen', 'bessere Preise, wenn viele Läden zusammen bestellen'),
                ('Ihr Laden online', 'eigene Ladenseite und Bestellungen per WhatsApp'),
                ('Ihre Stadt in Zahlen', 'wie viele Läden Ihr Markt tragen kann'),
                ('Kostenlos dabei', 'erst zuhören, später entscheiden – ohne Pflicht')],
        who='Für Inhaberinnen und Inhaber afrikanischer Läden, Kioske, Friseursalons und Restaurants – und alle, die einen eröffnen wollen.',
        join_h='So sind Sie dabei', join='Online, mit Handy oder Laptop. Schreiben Sie mir per WhatsApp, ich schicke Ihnen den Link.',
        sign='Murdock Emisembe · Gründer', share='Bitte an jeden afrikanischen Laden weiterleiten, den Sie kennen.'),
    'fr': dict(
        pill='EN DIRECT · GRATUIT',
        title=['Plus forts ensemble.', 'Dès aujourd’hui.'],
        lead='Le lancement d’AfroKauf Verbund – le réseau des boutiques, kiosques et restaurants africains en Allemagne.',
        date='Dimanche 27 décembre 2026', time='18 h (heure allemande) · environ 60 minutes',
        head='Ce que vous emportez',
        points=[('Acheter ensemble', 'de meilleurs prix quand beaucoup de boutiques commandent ensemble'),
                ('Votre boutique en ligne', 'votre page boutique et des commandes par WhatsApp'),
                ('Votre ville en chiffres', 'combien de boutiques votre marché peut porter'),
                ('Adhésion gratuite', 'écoutez d’abord, décidez ensuite – sans obligation')],
        who='Pour les propriétaires de boutiques, kiosques, salons de coiffure et restaurants africains – et tous ceux qui veulent en ouvrir un.',
        join_h='Comment participer', join='En ligne, depuis votre téléphone ou ordinateur. Envoyez-moi un WhatsApp et je vous envoie le lien.',
        sign='Murdock Emisembe · Fondateur', share='Merci de partager avec toutes les boutiques africaines que vous connaissez.'),
}

# Christmas version (sent on 24 December): announcement wording and a Christmas line
XMAS = {
    'en': dict(pill='MERRY CHRISTMAS · LIVE ONLINE · FREE', title=['Something new', 'for our shops.'],
               lead='This Christmas I am launching AfroKauf Verbund – the network of African shops, kiosks and restaurants in Germany.',
               share='Merry Christmas! Please share with every African shop you know.'),
    'de': dict(pill='FROHE WEIHNACHTEN · LIVE ONLINE · KOSTENLOS', title=['Etwas Neues', 'für unsere Läden.'],
               lead='Zu Weihnachten starte ich den AfroKauf Verbund – das Netzwerk der afrikanischen Läden, Kioske und Restaurants in Deutschland.',
               share='Frohe Weihnachten! Bitte an jeden afrikanischen Laden weiterleiten.'),
    'fr': dict(pill='JOYEUX NOËL · EN DIRECT · GRATUIT', title=['Du nouveau', 'pour nos boutiques.'],
               lead='Pour Noël, je lance AfroKauf Verbund – le réseau des boutiques, kiosques et restaurants africains en Allemagne.',
               share='Joyeux Noël ! Merci de partager avec toutes les boutiques africaines.'),
}


def snowflake(cx, cy, r, color, sw, op=1.0):
    import math
    d = ''
    for k in range(6):
        a = math.pi / 3 * k
        ex, ey = cx + r * math.cos(a), cy + r * math.sin(a)
        d += 'M%s %sL%s %s' % (fmt(cx), fmt(cy), fmt(ex), fmt(ey))
        for f, l in ((0.55, 0.32), (0.8, 0.2)):
            bx, by = cx + r * f * math.cos(a), cy + r * f * math.sin(a)
            for s_ in (-1, 1):
                b = a + s_ * math.pi / 4
                d += 'M%s %sL%s %s' % (fmt(bx), fmt(by), fmt(bx + r * l * math.cos(b)), fmt(by + r * l * math.sin(b)))
    return '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-opacity="%s"/>' % (d, color, fmt(sw), op)


def star(cx, cy, r, color, op=1.0):
    import math
    pts = []
    for k in range(8):
        rr = r if k % 2 == 0 else r * 0.28
        a = math.pi / 4 * k - math.pi / 2
        pts.append('%s,%s' % (fmt(cx + rr * math.cos(a)), fmt(cy + rr * math.sin(a))))
    return '<polygon points="%s" fill="%s" fill-opacity="%s"/>' % (' '.join(pts), color, op)


def xmas_decor(W, top_h, u):
    """snowflakes and stars on the green band, a string of lights above the stripe"""
    g = '<g inkscape:label="Christmas decoration">'
    g += snowflake(W - 30 * u, 26 * u, 14 * u, GOLD, 1.1 * u)
    g += snowflake(W - 58 * u, 14 * u, 6 * u, CREAM, 0.7 * u, 0.55)
    g += snowflake(W - 12 * u, 52 * u, 5 * u, CREAM, 0.6 * u, 0.45)
    for x, y, r, c, o in ((W - 72 * u, 34 * u, 2.2 * u, GOLD, 0.9), (W - 46 * u, 46 * u, 1.6 * u, CREAM, 0.7),
                          (W - 18 * u, 10 * u, 1.8 * u, GOLD, 0.8), (W - 86 * u, 12 * u, 1.3 * u, CREAM, 0.5),
                          (W * 0.55, 8 * u, 1.2 * u, GOLD, 0.6)):
        g += star(x, y, r, c, o)
    # string of lights: a soft wire with bulbs, just above the stripe
    n = 16
    wy = top_h - 5.5 * u
    sag = 2.2 * u
    seg = W / n
    d = 'M0 %s' % fmt(wy)
    for i in range(n):
        d += ' Q%s %s %s %s' % (fmt(seg * i + seg / 2), fmt(wy + sag), fmt(seg * (i + 1)), fmt(wy))
    g += '<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-opacity="0.6"/>' % (d, CREAM, fmt(0.35 * u))
    cols = [GOLD, CLAY, CREAM]
    for i in range(n):
        bx, by = seg * i + seg / 2, wy + sag / 2 + 0.2 * u
        g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s"/>' % (fmt(bx), fmt(by + 1.9 * u), fmt(1.4 * u), fmt(2.0 * u), cols[i % 3])
        g += '<rect x="%s" y="%s" width="%s" height="%s" fill="%s"/>' % (fmt(bx - 0.5 * u), fmt(by - 0.3 * u), fmt(1.0 * u), fmt(0.8 * u), SAND)
    return g + '</g>'


def width(face, text, size):
    return face.paths(text, size)[1]


def fit(face, lines, size, maxw):
    """largest size <= size at which every line fits maxw"""
    while size > 1 and max(width(face, t, size) for t in lines) > maxw:
        size *= 0.97
    return size


def wrap(face, text, size, maxw):
    out, line = [], ''
    for w in text.split():
        t = (line + ' ' + w).strip()
        if line and width(face, t, size) > maxw:
            out.append(line)
            line = w
        else:
            line = t
    return out + [line]


def para(x, y, text, size, weight, fill, maxw, label, lh=1.3, face=None):
    face = face or {400: B.RG, 600: B.SB, 800: B.XB}[weight]
    lines = wrap(face, text, size, maxw)
    return T(x, y, text, size, weight, fill, label=label, lines=lines, lh=lh), len(lines) * size * lh


def pill(x, y, h, text, maxw=None):
    tw = lambda h: width(B.XB, text, h * 0.46) + len(text) * h * 0.03 * (1 if maxw else 0) + h * 1.5
    while maxw and tw(h) > maxw:
        h *= 0.97
    w = tw(h)
    return ('<g inkscape:label="Pill"><rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (fmt(x), fmt(y), fmt(w), fmt(h), fmt(h / 2), CLAY)
            + '<circle cx="%s" cy="%s" r="%s" fill="#FFFFFF"/>' % (fmt(x + h * 0.5), fmt(y + h / 2), fmt(h * 0.15))
            + T(x + h * 0.85, y + h * 0.66, text, h * 0.46, 800, '#FFFFFF', label='Pill text', spacing=fmt(h * 0.03)) + '</g>')


def poster(lang, W, H, u, xmas=False):
    """u = size unit (A4: 1 mm; social: px per mm-equivalent). Layout is the same; sizes scale with u."""
    t = dict(TEXT[lang], **(XMAS[lang] if xmas else {}))
    m = 16 * u                      # margin
    cw = W - 2 * m                  # content width
    top_h = None
    bg = None
    bgf = lambda top_h: ('<rect width="%s" height="%s" fill="%s"/>' % (fmt(W), fmt(H), CREAM)
          + '<rect width="%s" height="%s" fill="%s"/>' % (fmt(W), fmt(top_h), GREEN)
          + dots(0, 0, W, top_h, 4 * u, 0.3 * u, '#FFFFFF', 0.08)
          + '<circle cx="%s" cy="%s" r="%s" fill="%s" fill-opacity="0.18"/>' % (fmt(W * 0.92), fmt(H * 0.03), fmt(W * 0.36), GOLD)
          + stripe(0, top_h, W, 3.5 * u, 7 * u))
    logo, lw, lh = lockup(m, 14 * u, 11 * u, 'reverse', verbund=True)
    y = 14 * u + lh + 12 * u
    art = logo + pill(m, y, 10 * u, t['pill'], (W - 50 * u - m) if xmas else None)
    y += 10 * u + 21 * u
    ts = fit(B.XB, t['title'], 19 * u, cw)
    art += T(m, y, '', ts, 800, CREAM, label='Title line 1', lines=[t['title'][0]])
    art += T(m, y + ts * 1.08, '', ts, 800, GOLD, label='Title line 2', lines=[t['title'][1]])
    y += ts * 1.08 + ts * 0.62
    p, ph = para(m, y + 5 * u, t['lead'], 5.4 * u, 400, SOFT, cw * 0.9, 'Lead')
    art += p
    y += 5 * u + ph + 3 * u
    # date block
    ds = fit(B.XB, [t['date']], 9.6 * u, cw)
    box_y = y
    art += ('<g inkscape:label="Date and time">'
            + T(m, box_y + ds, t['date'], ds, 800, CREAM, label='Date')
            + T(m, box_y + ds + 8 * u, t['time'], 5.4 * u, 600, GOLD, label='Time') + '</g>')
    top_h = max(H * 0.43, box_y + ds + 8 * u + 10 * u)
    bg = bgf(top_h) + (xmas_decor(W, top_h, u) if xmas else '')
    # lower part
    y = top_h + 3.5 * u + 15 * u
    art += T(m, y, t['head'], 7.4 * u, 800, GREEN, label='List heading')
    y += 10 * u
    colw = (cw - 8 * u) / 2
    bx_h = 30 * u
    join_y = H - 14 * u - 9 * u - 8 * u - bx_h
    who_h = len(wrap(B.SB, t['who'], 4.6 * u, cw)) * 4.6 * u * 1.3
    nl = [len(wrap(B.RG, d, 4.2 * u, colw - 9 * u)) for _, d in t['points']]
    rows = [max(nl[0], nl[1]), max(nl[2], nl[3])]
    rh = [11 * u + (n - 1) * 4.2 * u * 1.25 + 9 * u for n in rows]
    for i, (h, d) in enumerate(t['points']):
        cx = m + (i % 2) * (colw + 8 * u)
        cy = y + (rh[0] if i >= 2 else 0)
        art += ('<g inkscape:label="Point %d">' % (i + 1)
                + '<circle cx="%s" cy="%s" r="%s" fill="%s"/>' % (fmt(cx + 3 * u), fmt(cy + 3.2 * u), fmt(3 * u), GOLD)
                + '<path d="M%s %sl%s %sl%s %s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"/>' % (
                    fmt(cx + 1.6 * u), fmt(cy + 3.3 * u), fmt(1 * u), fmt(1 * u), fmt(1.9 * u), fmt(-2.2 * u), GREEN, fmt(0.7 * u))
                + T(cx + 9 * u, cy + 5 * u, h, fit(B.XB, [h], 5.2 * u, colw - 9 * u), 800, INK, label='Point %d title' % (i + 1)))
        q, _ = para(cx + 9 * u, cy + 11 * u, d, 4.2 * u, 400, MUTED, colw - 9 * u, 'Point %d text' % (i + 1), lh=1.25)
        art += q + '</g>'
    y += rh[0] + rh[1]
    w_, wh = para(m, y, t['who'], 4.6 * u, 600, GREEN, cw, 'Who it is for')
    art += w_
    y = max(y + wh + 5 * u, join_y)
    # join box
    art += ('<g inkscape:label="Join box"><rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (
        fmt(m), fmt(y), fmt(cw), fmt(bx_h), fmt(4 * u), GREEN)
        + T(m + 7 * u, y + 10 * u, t['join_h'], 6 * u, 800, GOLD, label='Join heading'))
    jp, _ = para(m + 7 * u, y + 18 * u, t['join'], 4.6 * u, 600, CREAM, cw - 14 * u, 'Join text', lh=1.28)
    art += jp + '</g>'
    # footer
    fy = H - 14 * u
    flogo, flw, flh = lockup(m, fy - 9 * u, 6.5 * u, 'color', verbund=True)
    art += flogo
    art += T(W - m, fy - 3.2 * u, t['sign'], 4.2 * u, 800, INK, 'end', label='Signature')
    art += T(W - m, fy + 2.4 * u, t['share'], 3.4 * u, 400, MUTED, 'end', label='Share line')
    qs = 30 * u
    qr = qr_box(W - m - qs - 6 * u, y + bx_h / 2 - qs / 2, qs, 4 * u)
    poster.overflow = (y + bx_h) - (fy - 9 * u - 6 * u)
    return [('Background', bg, True), ('Artwork and text', art, False), ('QR code (optional)', qr, False, True)]


def fitted(lang, W, H, u, xmas=False):
    """shrink the size unit until the join box clears the footer"""
    while True:
        layers = poster(lang, W, H, u, xmas)
        if poster.overflow <= 0 or u < 0.7 * (W / 210.0):
            return layers
        u *= 0.98


def build():
    out = []
    for lang in TEXT:
        layers = fitted(lang, 210, 297, 1.0)
        out.append(write('templates/launch/launch-poster-A4-%s.svg' % lang,
                         doc(210, 297, '', 'AfroKauf launch poster A4 (%s)' % lang, units='mm', layers=layers)))
        u = 1080 / 210.0
        layers = fitted(lang, 1080, 1350, u * 0.86)
        out.append(write('templates/launch/launch-poster-social-1080x1350-%s.svg' % lang,
                         doc(1080, 1350, '', 'AfroKauf launch poster social (%s)' % lang, layers=layers)))
        # Christmas version
        layers = fitted(lang, 210, 297, 1.0, True)
        out.append(write('templates/launch/christmas/launch-poster-christmas-A4-%s.svg' % lang,
                         doc(210, 297, '', 'AfroKauf launch poster Christmas A4 (%s)' % lang, units='mm', layers=layers)))
        layers = fitted(lang, 1080, 1350, u * 0.86, True)
        out.append(write('templates/launch/christmas/launch-poster-christmas-social-1080x1350-%s.svg' % lang,
                         doc(1080, 1350, '', 'AfroKauf launch poster Christmas social (%s)' % lang, layers=layers)))
    for p in out:
        print(p)


if __name__ == '__main__':
    build()
