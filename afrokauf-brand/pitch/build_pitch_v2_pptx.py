#!/usr/bin/env python3
"""AfroKauf pitch, version 2 (December 2026): every slide with real screenshots, detailed text and a speaker script.
    python3 build_pitch_v2_pptx.py <screenshot folder> <out folder>
<screenshot folder> comes from make_screens.js; <screenshot folder>/extra holds the emails, Camtasia frames and brand files.
Writes "AfroKauf Pitch v2 (English|Deutsch|Français).pptx" (16:9, upload to Google Slides). Optional: languages to build (en de fr).
"""
import importlib.util
import pathlib
import sys

from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Pt

_spec = importlib.util.spec_from_file_location('v1', pathlib.Path(__file__).with_name('build_pitch_pptx.py'))
v1 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(v1)
C, px, FONT, bg, textbox, card, foot, notes, stripe, style_table, set_cell = (
    v1.C, v1.px, v1.FONT, v1.bg, v1.textbox, v1.card, v1.foot, v1.notes, v1.stripe, v1.style_table, v1.set_cell)

SH = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)


def img(name):
    # -c = cropped sheet (crop_sheets.py); .jpg = the smaller copies for Drive uploads
    for f in [d / (name + suf + ext) for d in (SH, SH / 'extra') for suf in ('-c', '') for ext in ('.jpg', '.png')]:
        if f.exists():
            return f
    raise SystemExit('missing image ' + name)


# ------------------------------------------------------------------ drawing
def rich(slide, x, y, w, h, paras, anchor='top'):
    """paras: [(runs, space_before)] with runs [(text, size, bold, color)]"""
    tb = slide.shapes.add_textbox(px(x), px(y), px(w), px(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = {'top': MSO_ANCHOR.TOP, 'middle': MSO_ANCHOR.MIDDLE}[anchor]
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


def shape(slide, kind, x, y, w, h, fill, line=None, radius=24):
    s = slide.shapes.add_shape(kind, px(x), px(y), px(w), px(h))
    if kind == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = min(0.5, radius / min(w, h))
    s.fill.solid()
    s.fill.fore_color.rgb = C[fill]
    if line:
        s.line.color.rgb = C[line]
        s.line.width = Pt(1)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    return s


def framed(slide, name, kind, x, y, w, h, caption=None, dark=False):
    """Fit the image into the box (keeping its shape) inside a frame. kind: screen | phone | plain. Returns the used box."""
    f = img(name)
    iw, ih = Image.open(f).size
    cap_h = 40 if caption else 0
    pad = {'screen': 10, 'phone': 14, 'plain': 0}[kind]
    bw, bh = w - 2 * pad, h - 2 * pad - cap_h
    s = min(bw / iw, bh / ih)
    nw, nh = iw * s, ih * s
    fx, fy = x + (w - nw - 2 * pad) / 2, y
    if kind == 'screen':
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, fx, fy, nw + 2 * pad, nh + 2 * pad, 'paper', 'sand', 14)
    elif kind == 'phone':
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, fx, fy, nw + 2 * pad, nh + 2 * pad, 'ink', None, 34)
    slide.shapes.add_picture(str(f), px(fx + pad), px(fy + pad), px(nw), px(nh))
    if caption:
        tb = textbox(slide, x, fy + nh + 2 * pad + 8, w, 34, [(caption, 22, False, 'ondark' if dark else 'soft', 0)])
        tb.text_frame.paragraphs[0].alignment = PP_ALIGN.CENTER
    return fx, fy, nw + 2 * pad, nh + 2 * pad + cap_h


def head(slide, s, x=128, w=880, y=110, dark=False):
    textbox(slide, x, y, w, 30, [(s['eyebrow'].upper(), 24, True, 'gold' if dark else 'clay', 0)])
    y += 44
    size = 60 if len(s['title']) < 34 else 52
    lines = max(1, -(-int(len(s['title']) * size * 0.52) // int(w)))
    textbox(slide, x, y, w, (size + 12) * lines, [(s['title'], size, True, 'cream' if dark else 'ink', 0)])
    y += (size + 12) * lines + 14
    if s.get('lead'):
        ll = max(1, -(-int(len(s['lead']) * 30 * 0.5) // int(w)))
        textbox(slide, x, y, w, 42 * ll, [(s['lead'], 30, False, 'ondark' if dark else 'soft', 0)])
        y += 42 * ll + 10
    return y + 20


def bullet_list(slide, items, x, y, w, h, dark=False, size=27):
    paras = []
    for i, (b, t) in enumerate(items):
        runs = [('■  ', size - 8, True, 'gold' if dark else 'clay')]
        if b:
            runs.append((b + ' ', size, True, 'cream' if dark else 'ink'))
        runs.append((t, size, False, 'ondark' if dark else 'soft'))
        paras.append((runs, 18 if i else 0))
    rich(slide, x, y, w, h, paras)


# ------------------------------------------------------------------ slide layouts
def layout_split(slide, s, n):
    """text left, pictures right"""
    dark = s.get('dark', False)
    if dark:
        bg(slide, 'green')
    y = head(slide, s, dark=dark)
    bullet_list(slide, s.get('bullets', []), 128, y, 860, 940 - y, dark=dark, size=s.get('size', 27))
    pics = s['pics']
    X0, X1, Y0, Y1 = 1040, 1800, 100, 950
    if len(pics) == 1:
        framed(slide, *pics[0][:2], X0, Y0, X1 - X0, Y1 - Y0, caption=pics[0][2] if len(pics[0]) > 2 else None, dark=dark)
    elif all(p[1] == 'phone' for p in pics):
        w = (X1 - X0 - 30 * (len(pics) - 1)) / len(pics)
        for i, p in enumerate(pics):
            framed(slide, p[0], p[1], X0 + i * (w + 30), Y0 + 40, w, Y1 - Y0 - 40, caption=p[2] if len(p) > 2 else None, dark=dark)
    else:  # stacked: first big, the rest share the second row
        top_h = (Y1 - Y0) * s.get('split', 0.56)
        framed(slide, pics[0][0], pics[0][1], X0, Y0, X1 - X0, top_h, caption=pics[0][2] if len(pics[0]) > 2 else None, dark=dark)
        rest = pics[1:]
        w = (X1 - X0 - 30 * (len(rest) - 1)) / len(rest)
        for i, p in enumerate(rest):
            framed(slide, p[0], p[1], X0 + i * (w + 30), Y0 + top_h + 24, w, Y1 - Y0 - top_h - 24, caption=p[2] if len(p) > 2 else None, dark=dark)


def layout_wide(slide, s, n):
    """title on top, one wide screenshot left, bullet cards right"""
    textbox(slide, 128, 90, 1664, 30, [(s['eyebrow'].upper(), 24, True, 'clay', 0)])
    textbox(slide, 128, 130, 1664, 72, [(s['title'], 56, True, 'ink', 0)])
    if s.get('lead'):
        textbox(slide, 128, 210, 1664, 42, [(s['lead'], 28, False, 'soft', 0)])
    y = 280
    pics = s['pics']
    if len(pics) == 1:
        framed(slide, pics[0][0], pics[0][1], 128, y, 1120, 960 - y, caption=pics[0][2] if len(pics[0]) > 2 else None)
    else:
        h = (960 - y - 20) / 2
        for i, p in enumerate(pics):
            framed(slide, p[0], p[1], 128, y + i * (h + 20), 1120, h, caption=p[2] if len(p) > 2 else None)
    bullet_list(slide, s['bullets'], 1300, y + 10, 492, 960 - y, size=s.get('size', 25))


def layout_cover(slide, s, n):
    bg(slide, 'green')
    slide.shapes.add_picture(str(img('verbund-reverse')), px(128), px(110), px(520), px(140))
    textbox(slide, 128, 330, 820, 180, [(s['title'], 88 if len(s['title']) <= 17 else 72, True, 'cream', 0)])   # long titles (fr) stay on one line
    textbox(slide, 128, 530, 800, 160, [(s['lead'], 34, False, 'ondark', 0)])
    textbox(slide, 128, 740, 800, 40, [(s['presenter'], 28, True, 'gold', 0)])
    framed(slide, s.get('cover_desktop', 'web-home-desktop'), 'screen', 980, 150, 820, 560)
    framed(slide, s.get('cover_phone', 'web-home-phone'), 'phone', 1560, 430, 230, 520)
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


def layout_grid(slide, s, n):
    """proof: 8 tiles with picture + label + status"""
    textbox(slide, 128, 80, 1664, 30, [(s['eyebrow'].upper(), 24, True, 'clay', 0)])
    textbox(slide, 128, 120, 1664, 72, [(s['title'], 56, True, 'ink', 0)])
    textbox(slide, 128, 198, 1664, 40, [(s['lead'], 27, False, 'soft', 0)])
    cols, w, h, gx, gy, y0 = 4, 392, 330, 32, 26, 262
    for i, (name, label, status, ok) in enumerate(s['tiles']):
        x, y = 128 + (i % cols) * (w + gx), y0 + (i // cols) * (h + gy)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, 'paper', 'sand', 18)
        f = img(name)
        iw, ih = Image.open(f).size
        bw, bh = w - 24, 200
        sc = min(bw / iw, bh / ih)
        slide.shapes.add_picture(str(f), px(x + 12 + (bw - iw * sc) / 2), px(y + 12 + (bh - ih * sc) / 2), px(iw * sc), px(ih * sc))
        textbox(slide, x + 16, y + 222, w - 32, 36, [(label, 25, True, 'ink', 0)])
        textbox(slide, x + 16, y + 262, w - 32, 60, [(status, 21, False, 'green2' if ok else 'clay', 0)])


def layout_table(slide, s, n):
    y = head(slide, s, w=1664)
    rows = s['table']
    tw = 1100 if s.get('pics') else 1664
    tbl = slide.shapes.add_table(len(rows), len(rows[0]), px(128), px(y), px(tw), px(64 * len(rows))).table
    style_table(tbl, s['widths'], header=True)
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            set_cell(tbl.cell(r, c), val, r == 0, 'ink')
            for p in tbl.cell(r, c).text_frame.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(s.get('tsize', 24) * 0.5)
    if s.get('pics'):
        p = s['pics'][0]
        framed(slide, p[0], p[1], 1270, y, 530, 950 - y, caption=p[2] if len(p) > 2 else None)
    if s.get('note'):
        textbox(slide, 128, 900, tw, 50, [(s['note'], 24, False, 'soft', 0)])


def layout_phases(slide, s, n):
    y = head(slide, s, w=1664)
    w = (1664 - 64) / 3
    for i, ph in enumerate(s['phases']):
        now = i == 0
        x = 128 + i * (w + 32)
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, 950 - y, 'green' if now else 'paper', None if now else 'sand', 24)
        paras = [([(ph[0], 24, True, 'gold' if now else 'clay')], 0), ([(ph[1], 44, True, 'cream' if now else 'ink')], 10)]
        for item in ph[2]:
            paras.append(([('✓ ' if item.startswith('+') else '■ ', 20, True, 'gold' if now else 'clay'),
                           (item.lstrip('+'), 25, False, 'ondark' if now else 'soft')], 14))
        rich(slide, x + 36, y + 32, w - 72, 950 - y - 64, paras)


def layout_ask(slide, s, n):
    bg(slide, 'green')
    textbox(slide, 128, 130, 1000, 30, [(s['eyebrow'].upper(), 24, True, 'gold', 0)])
    textbox(slide, 128, 172, 1480, 90, [(s['title'], 68, True, 'cream', 0)])
    for i, (t, items) in enumerate(s['cols']):
        x = 128 + i * 520
        shape(slide, MSO_SHAPE.ROUNDED_RECTANGLE, x, 310, 490, 520, 'green2', None, 22)
        paras = [([(t, 36, True, 'cream')], 0)] + [([('■ ', 18, True, 'gold'), (it, 25, False, 'ondark')], 14) for it in items]
        rich(slide, x + 32, 340, 426, 470, paras)
    framed(slide, 'web-home-phone', 'phone', 1660, 300, 240, 540)
    textbox(slide, 128, 880, 1500, 40, [(s['contact'], 30, True, 'gold', 0)])
    slide.shapes.add_picture(str(STRIPE), px(0), px(1064), px(1920), px(16))


LAYOUTS = {'split': layout_split, 'wide': layout_wide, 'cover': layout_cover, 'grid': layout_grid, 'table': layout_table,
           'phases': layout_phases, 'ask': layout_ask}

# ====================================================================== CONTENT
# pics: (image, frame, caption). Captions and all text in both languages.
SLIDES = [
 dict(layout='cover', id='cover',
  en=dict(title='Stronger together', lead='One network for African shops in Germany: get found, sell online, market together, buy together – with free tools for every member.',
          presenter='[Your name] · AfroKauf Verbund · [Date]',
          notes='OPENING: Good [morning / afternoon], and thank you for your time. My name is [Name]. Today I would like to show you an idea that can make every African shop in Germany stronger, without anyone giving up their own shop. And this time I am not only showing an idea: everything you will see on the screenshots today has already been built – the website, the online shop, the sign-up, the live show kit, the stock tool for shops and the Android app.\n\nTRANSITION: Let me begin with the big picture.'),
  de=dict(title='Gemeinsam stark', lead='Ein Netzwerk für afrikanische Shops in Deutschland: gefunden werden, online verkaufen, gemeinsam werben, gemeinsam einkaufen – mit kostenlosen Werkzeugen für jedes Mitglied.',
          presenter='[Ihr Name] · AfroKauf Verbund · [Datum]',
          notes='ERÖFFNUNG: Guten [Morgen / Tag], und vielen Dank für Ihre Zeit. Mein Name ist [Name]. Heute zeige ich Ihnen eine Idee, die jeden afrikanischen Shop in Deutschland stärker machen kann – ohne dass jemand seinen eigenen Laden aufgibt. Und ich zeige nicht nur eine Idee: Alles, was Sie heute auf den Bildschirmfotos sehen, ist bereits gebaut – die Website, der Online-Shop, die Anmeldung, das Live-Show-Paket, das Lagerwerkzeug für Shops und die Android-App.\n\nÜBERLEITUNG: Beginnen wir mit dem großen Ganzen.')),
 dict(layout='split', id='picture', pics=[('web-sec-cities', 'screen', None), ('web-city-desktop', 'screen', None)],
  en=dict(eyebrow='The big picture', title='Afroshops are more than shops',
          lead='They are where people find the taste of home, meet their community and get advice in their own language.',
          bullets=[('In almost every city.', 'From Berlin to Stuttgart, people look for African food, beauty and fashion.'),
                   ('Run by families.', 'Most shops are small, owner-run businesses with long working hours.'),
                   ('Full of potential.', 'Many customers don’t even know the shop around the corner exists.'),
                   ('Already on AfroKauf:', 'shops by city and state, each with its own page (sample data on the screens).')],
          notes='TRANSITION IN: Let me begin with the big picture. Afroshops are not just places to buy food. For many people they are a piece of home: a place to meet, to talk, to get advice. They exist in almost every German city, and most of them are run by families who work long hours. On the right you see how AfroKauf already shows them: by city, and every city with its own list of shops. The shops on the screen are sample data.\n\nKEY POINT: The demand is there and the shops are there. What is missing is the connection between them.\n\nTRANSITION OUT: With that in mind, let’s look at the everyday challenges these shops face.'),
  de=dict(eyebrow='Das große Ganze', title='Afroshops sind mehr als Läden',
          lead='Hier finden Menschen den Geschmack von Zuhause, treffen ihre Community und bekommen Rat in ihrer eigenen Sprache.',
          bullets=[('In fast jeder Stadt.', 'Von Berlin bis Stuttgart suchen Menschen afrikanische Lebensmittel, Kosmetik und Mode.'),
                   ('Familienbetriebe.', 'Die meisten Shops sind kleine, inhabergeführte Läden mit langen Arbeitstagen.'),
                   ('Viel Potenzial.', 'Viele Kunden wissen nicht einmal, dass es den Shop um die Ecke gibt.'),
                   ('Schon auf AfroKauf:', 'Shops nach Stadt und Bundesland, jeder mit eigener Seite (Beispieldaten auf den Bildern).')],
          notes='ÜBERLEITUNG: Beginnen wir mit dem großen Ganzen. Afroshops sind nicht nur Orte zum Einkaufen. Für viele Menschen sind sie ein Stück Zuhause: ein Ort, um sich zu treffen, zu reden und Rat zu bekommen. Es gibt sie in fast jeder deutschen Stadt, und die meisten werden von Familien mit langen Arbeitstagen geführt. Rechts sehen Sie, wie AfroKauf sie schon zeigt: nach Städten, jede Stadt mit eigener Shop-Liste. Die Shops auf dem Bild sind Beispieldaten.\n\nKERNAUSSAGE: Die Nachfrage ist da, die Shops sind da. Es fehlt die Verbindung.\n\nÜBERLEITUNG: Schauen wir uns die täglichen Herausforderungen an.')),
 dict(layout='split', id='problem', pics=[('sm-reorder', 'screen', None), ('price-labels', 'screen', None), ('shop-sign', 'screen', None)],
  en=dict(eyebrow='The challenge', title='Every shop fights alone',
          bullets=[('Small orders, higher prices.', 'Buying alone means paying more for the same rice, oil and fish.'),
                   ('Hard to find online.', 'Many shops have no website and rarely appear in Google search.'),
                   ('No time for marketing.', 'Running the shop leaves little time for photos, posts and adverts.'),
                   ('Stock in the head, not on paper.', 'Empty shelves, expired goods and money tied up in slow products.'),
                   ('Rules and paperwork.', 'Food labels, cash-register rules (TSE) and taxes cost time and nerves.')],
          notes='TRANSITION IN: Let’s look at the everyday challenges. First, buying: a small shop orders small amounts, so it pays more per bag of rice than a big buyer. Second, visibility: many shops have no website, so new customers don’t find them. Third, marketing: after a long day there is no time for photos and posts. Fourth, stock: most owners keep it in their head – so best sellers run out, and goods expire at the back of the shelf. And finally the rules: labels, till rules and taxes.\n\nKEY POINT: Each of these problems gets smaller when shops face it together – and with simple tools. The pictures show some of the tools we already made: a reorder list, price labels and shop signs.\n\nTRANSITION OUT: This raises an important question.'),
  de=dict(eyebrow='Die Herausforderung', title='Jeder Shop kämpft allein',
          bullets=[('Kleine Mengen, hohe Preise.', 'Wer allein einkauft, zahlt mehr für denselben Reis, dasselbe Öl, denselben Fisch.'),
                   ('Online kaum zu finden.', 'Viele Shops haben keine Website und erscheinen selten bei Google.'),
                   ('Keine Zeit für Werbung.', 'Der Ladenalltag lässt wenig Zeit für Fotos, Posts und Anzeigen.'),
                   ('Lager im Kopf, nicht auf Papier.', 'Leere Regale, abgelaufene Ware und Geld in Ladenhütern.'),
                   ('Regeln und Papierkram.', 'Etiketten, Kassenvorschriften (TSE) und Steuern kosten Zeit und Nerven.')],
          notes='ÜBERLEITUNG: Schauen wir uns die täglichen Herausforderungen an. Erstens der Einkauf: Ein kleiner Shop bestellt kleine Mengen und zahlt mehr pro Sack Reis. Zweitens die Sichtbarkeit: Ohne Website finden neue Kunden den Shop nicht. Drittens die Werbung: Nach einem langen Tag bleibt keine Zeit für Fotos und Posts. Viertens das Lager: Die meisten Inhaber haben es im Kopf – Bestseller sind ausverkauft, und hinten im Regal läuft Ware ab. Und schließlich die Vorschriften.\n\nKERNAUSSAGE: Jedes dieser Probleme wird kleiner, wenn Shops es gemeinsam angehen – und mit einfachen Werkzeugen. Die Bilder zeigen einige, die wir schon gebaut haben: Nachbestell-Liste, Preisschilder, Ladenschilder.\n\nÜBERLEITUNG: Das führt zu einer wichtigen Frage.')),
 dict(layout='split', id='insight', pics=[('member-lockup', 'plain', None), ('social-post', 'screen', None)], split=0.4,
  en=dict(eyebrow='The key insight', title='The big chains already solved this problem',
          lead='REWE and EDEKA began as groups of independent shopkeepers.',
          bullets=[('They buy together', 'and get the prices of a big buyer.'),
                   ('They advertise together', 'with one strong brand and one weekly flyer.'),
                   ('They share tools', 'for stock, ordering and training.'),
                   ('Many stores are still run by their own owners.', 'AfroKauf brings that idea to African shops – each shop keeps its own name, with “Member of the AfroKauf Verbund”.')],
          notes='TRANSITION IN: If working together is so powerful, how do we do it without losing our independence? Germany already has the answer. REWE and EDEKA did not start as big companies. They started as groups of independent shopkeepers who decided to buy and advertise together, and later shared tools for stock and ordering. Today, many of their stores are still run by their own owners. The member badge on the right shows our version: the shop’s own name first, then “Member of the AfroKauf Verbund”.\n\nKEY POINT: We are not inventing something risky. We are applying a proven German model to our own community.\n\nTRANSITION OUT: Building on this idea, here is what we propose.'),
  de=dict(eyebrow='Die zentrale Erkenntnis', title='Die großen Ketten haben das Problem längst gelöst',
          lead='REWE und EDEKA begannen als Gruppen selbstständiger Kaufleute.',
          bullets=[('Sie kaufen gemeinsam ein', 'und bekommen die Preise eines Großabnehmers.'),
                   ('Sie werben gemeinsam', 'mit einer starken Marke und einem Wochenprospekt.'),
                   ('Sie teilen Werkzeuge', 'für Lager, Bestellung und Schulung.'),
                   ('Viele Märkte führen noch ihre Inhaber.', 'AfroKauf bringt diese Idee zu afrikanischen Shops – jeder behält seinen Namen, mit „Mitglied im AfroKauf Verbund“.')],
          notes='ÜBERLEITUNG: Wenn Zusammenarbeit so stark ist – wie gelingt sie, ohne die Unabhängigkeit zu verlieren? Deutschland hat die Antwort schon. REWE und EDEKA begannen nicht als Konzerne, sondern als Gruppen selbstständiger Kaufleute, die gemeinsam einkauften und warben und später Werkzeuge für Lager und Bestellung teilten. Viele Märkte werden bis heute von ihren Inhabern geführt. Das Mitglieds-Siegel rechts zeigt unsere Version: zuerst der Name des Shops, dann „Mitglied im AfroKauf Verbund“.\n\nKERNAUSSAGE: Wir erfinden nichts Riskantes. Wir übertragen ein bewährtes deutsches Modell auf unsere Community.\n\nÜBERLEITUNG: Darauf aufbauend, hier ist unser Vorschlag.')),
 dict(layout='split', id='solution', pics=[('web-home-desktop', 'screen', None), ('sm-dashboard', 'screen', None), ('live-newsbar-desktop', 'screen', None)],
  en=dict(eyebrow='Our solution', title='AfroKauf: five promises',
          bullets=[('01 Get found.', 'Every shop gets its own page with hours, products, map and a WhatsApp button.'),
                   ('02 Sell online.', 'Products with SKU, cart, order by WhatsApp or click & collect.'),
                   ('03 Market together.', 'One page on every platform, live shows and a weekly offers list.'),
                   ('04 Run the shop better.', 'Free Shop Manager: stock, reorder, expiry, phone app.'),
                   ('05 Buy together.', 'Pool orders and get better prices – based on real numbers from the Hub.')],
          notes='TRANSITION IN: Here is what we propose. AfroKauf rests on five promises. One: get found – every shop gets its own page. Two: sell online – customers put products in a cart and order by WhatsApp or click & collect. Three: market together – one strong page on every platform and our own live shows. Four: run the shop better – a free stock tool with a phone app. Five: buy together – and because the Shop Manager shows what each shop buys and at which price, we can negotiate with real numbers.\n\nKEY POINT: Each promise works on its own, but together they reinforce each other. The screenshots are the real website, the real Shop Manager dashboard and our live show overlay.\n\nTRANSITION OUT: Let me make this concrete, first for customers.'),
  de=dict(eyebrow='Unsere Lösung', title='AfroKauf: fünf Versprechen',
          bullets=[('01 Gefunden werden.', 'Jeder Shop bekommt eine Seite mit Öffnungszeiten, Produkten, Karte und WhatsApp-Button.'),
                   ('02 Online verkaufen.', 'Produkte mit Artikelnummer, Warenkorb, Bestellung per WhatsApp oder Click & Collect.'),
                   ('03 Gemeinsam werben.', 'Eine Seite auf jeder Plattform, Live-Shows und eine wöchentliche Angebotsliste.'),
                   ('04 Den Laden besser führen.', 'Kostenloser Shop Manager: Lager, Nachbestellung, Haltbarkeit, Handy-App.'),
                   ('05 Gemeinsam einkaufen.', 'Bestellungen bündeln, bessere Preise – mit echten Zahlen aus dem Hub.')],
          notes='ÜBERLEITUNG: Hier ist unser Vorschlag. AfroKauf beruht auf fünf Versprechen. Erstens: gefunden werden – jeder Shop bekommt eine eigene Seite. Zweitens: online verkaufen – Kunden legen Produkte in den Warenkorb und bestellen per WhatsApp oder Click & Collect. Drittens: gemeinsam werben – eine starke Seite auf jeder Plattform und eigene Live-Shows. Viertens: den Laden besser führen – ein kostenloses Lagerwerkzeug mit Handy-App. Fünftens: gemeinsam einkaufen – und weil der Shop Manager zeigt, was jeder Shop zu welchem Preis kauft, verhandeln wir mit echten Zahlen.\n\nKERNAUSSAGE: Jedes Versprechen wirkt allein, zusammen verstärken sie sich. Die Bilder zeigen die echte Website, das echte Shop-Manager-Dashboard und unsere Live-Show-Einblendung.\n\nÜBERLEITUNG: Machen wir es konkret, zuerst für Kunden.')),
 dict(layout='split', id='customers', pics=[('web-home-phone', 'phone', 'Search'), ('web-shop-phone', 'phone', 'Shop page')],
  en=dict(eyebrow='For customers', title='Find your foods in seconds',
          bullets=[('Type what you need:', 'egusi, plantain, braiding hair.'),
                   ('Choose your city', 'or tap “Near me”.'),
                   ('See who is open now,', 'then call, send a WhatsApp or get directions with one tap.'),
                   ('Every shop page', 'shows address, opening hours, what the shop sells and where its products come from.'),
                   ('Free for every customer,', 'on phone and computer.')],
          notes='TRANSITION IN: First the customer. Imagine you need egusi or plantain. You open the website, type the product, choose your city or tap “Near me”, and you see which shops sell it and which are open right now. On the right is the shop page: call, WhatsApp, directions, opening hours and what the shop sells. The website works on every phone; the shops on the screens are sample data.\n\nKEY POINT: Customers never pay anything. Our job is to bring them to the shops.\n\nTRANSITION OUT: Many customers then want to order directly.'),
  de=dict(eyebrow='Für Kunden', title='Lebensmittel in Sekunden finden',
          bullets=[('Eingeben, was man sucht:', 'Egusi, Kochbananen, Flechthaar.'),
                   ('Stadt wählen', 'oder „In meiner Nähe“ antippen.'),
                   ('Sehen, wer jetzt geöffnet hat,', 'dann mit einem Tipp anrufen, WhatsApp schreiben oder die Route öffnen.'),
                   ('Jede Shop-Seite', 'zeigt Adresse, Öffnungszeiten, Sortiment und die Herkunft der Produkte.'),
                   ('Kostenlos für alle Kunden,', 'auf Handy und Computer.')],
          notes='ÜBERLEITUNG: Zuerst der Kunde. Stellen Sie sich vor, Sie brauchen Egusi oder Kochbananen. Sie öffnen die Website, geben das Produkt ein, wählen Ihre Stadt oder tippen auf „In meiner Nähe“ und sehen, welche Shops es haben und welche gerade geöffnet sind. Rechts die Shop-Seite: Anrufen, WhatsApp, Route, Öffnungszeiten und Sortiment. Die Website läuft auf jedem Handy; die Shops auf den Bildern sind Beispieldaten.\n\nKERNAUSSAGE: Kunden zahlen nie etwas. Unsere Aufgabe ist es, sie in die Shops zu bringen.\n\nÜBERLEITUNG: Viele Kunden möchten dann direkt bestellen.')),
 dict(layout='split', id='shop', pics=[('web-products-desktop', 'screen', None), ('web-product-phone', 'phone', 'Product'), ('web-cart-phone', 'phone', 'Cart')], split=0.5,
  en=dict(eyebrow='Sell online', title='Order from the shop – without a webshop',
          bullets=[('Products with photo, price, offer and SKU', '(e.g. AK-FD-GARIIJEBU-1KG-0001) on the shop’s page.'),
                   ('Cart per shop:', 'the customer sends the order by WhatsApp or as an order request for pick-up.'),
                   ('Prices are checked', 'again on our side, so nobody can change them in the browser.'),
                   ('The shop gets an email', 'with the order, the customer gets a confirmation.'),
                   ('Pay and pick up in the shop.', 'No payment fees, no new till rules for the shop.')],
          notes='TRANSITION IN: Many customers want to order directly. So members can show products on AfroKauf. Each product has a readable code, an SKU, so the shop always knows which item is meant. The customer fills a cart and sends the order by WhatsApp, or as an order request for pick-up. Our system checks the prices again, emails the order to the shop and sends the customer a confirmation. The customer pays in the shop.\n\nKEY POINT: The shop sells online without building its own webshop, and without payment fees.\n\nTRANSITION OUT: And it works in the languages of our customers.'),
  de=dict(eyebrow='Online verkaufen', title='Beim Shop bestellen – ohne eigenen Webshop',
          bullets=[('Produkte mit Foto, Preis, Angebot und Artikelnummer', '(z. B. AK-FD-GARIIJEBU-1KG-0001) auf der Shop-Seite.'),
                   ('Warenkorb je Shop:', 'der Kunde sendet die Bestellung per WhatsApp oder als Bestellanfrage zur Abholung.'),
                   ('Preise werden bei uns', 'noch einmal geprüft – niemand kann sie im Browser ändern.'),
                   ('Der Shop bekommt eine E-Mail', 'mit der Bestellung, der Kunde eine Bestätigung.'),
                   ('Bezahlt und abgeholt wird im Laden.', 'Keine Zahlungsgebühren, keine neuen Kassenregeln.')],
          notes='ÜBERLEITUNG: Viele Kunden möchten direkt bestellen. Deshalb können Mitglieder Produkte auf AfroKauf zeigen. Jedes Produkt hat eine lesbare Artikelnummer, damit der Shop immer weiß, welcher Artikel gemeint ist. Der Kunde füllt den Warenkorb und sendet die Bestellung per WhatsApp oder als Bestellanfrage zur Abholung. Unser System prüft die Preise erneut, schickt die Bestellung per E-Mail an den Shop und dem Kunden eine Bestätigung. Bezahlt wird im Laden.\n\nKERNAUSSAGE: Der Shop verkauft online, ohne eigenen Webshop und ohne Zahlungsgebühren.\n\nÜBERLEITUNG: Und das in den Sprachen unserer Kunden.')),
 dict(layout='split', id='languages', pics=[('web-lang-desktop', 'screen', None), ('web-home-de', 'screen', None)], split=0.48,
  en=dict(eyebrow='Our customers’ languages', title='One website, six languages',
          bullets=[('English, Deutsch, Français, Kiswahili, አማርኛ (Amharic), ትግርኛ (Tigrinya).', ''),
                   ('One tap on the globe', 'switches the whole page; the choice is remembered.'),
                   ('Links can open a language directly', '(e.g. ?lang=de) – useful for WhatsApp groups.'),
                   ('Shops write their texts once;', 'buttons, menus and the shop work in every language.')],
          notes='TRANSITION IN: Our customers come from many countries. So the website speaks six languages: English, German, French, Swahili, Amharic and Tigrinya. One tap on the globe switches the page and the choice is remembered. We can also send a link that opens the right language directly – for example in a WhatsApp group of a church or community.\n\nKEY POINT: People trust a shop more when they can read it in their own language.\n\nTRANSITION OUT: Now let’s switch perspective to the shop owner.'),
  de=dict(eyebrow='Die Sprachen unserer Kunden', title='Eine Website, sechs Sprachen',
          bullets=[('English, Deutsch, Français, Kiswahili, አማርኛ (Amharisch), ትግርኛ (Tigrinya).', ''),
                   ('Ein Tipp auf die Weltkugel', 'stellt die ganze Seite um; die Wahl wird gespeichert.'),
                   ('Links können direkt eine Sprache öffnen', '(z. B. ?lang=de) – praktisch für WhatsApp-Gruppen.'),
                   ('Shops schreiben ihre Texte einmal;', 'Knöpfe, Menüs und der Shop funktionieren in jeder Sprache.')],
          notes='ÜBERLEITUNG: Unsere Kunden kommen aus vielen Ländern. Deshalb spricht die Website sechs Sprachen: Englisch, Deutsch, Französisch, Suaheli, Amharisch und Tigrinya. Ein Tipp auf die Weltkugel stellt die Seite um, und die Wahl wird gespeichert. Wir können auch einen Link schicken, der direkt die richtige Sprache öffnet – zum Beispiel in der WhatsApp-Gruppe einer Gemeinde.\n\nKERNAUSSAGE: Menschen vertrauen einem Shop mehr, wenn sie ihn in ihrer Sprache lesen können.\n\nÜBERLEITUNG: Wechseln wir zur Sicht des Inhabers.')),
 dict(layout='split', id='owners', pics=[('signup-form-phone', 'phone', 'Sign-up'), ('email-confirmation', 'phone', 'Confirmation'), ('email-order-shop', 'phone', 'Order email')],
  en=dict(eyebrow='For shop owners', title='Join in five simple steps',
          bullets=[('1 Sign up for free', 'on the website (5 minutes): hours, products, photos, WhatsApp.'),
                   ('2 Confirmation by email', 'with your reference number – in your language.'),
                   ('3 Your shop page goes live', 'within 48 hours, with your member badge for door and WhatsApp.'),
                   ('4 Show products and receive orders', 'by email and WhatsApp.'),
                   ('5 Optional:', 'Premium, Shop Manager, seminars and buying together.')],
          notes='TRANSITION IN: Now the shop owner. Joining takes five minutes: the sign-up form on the website asks for opening hours, products, a few photos and the WhatsApp number. The owner gets a confirmation email with a reference number, in their language. Within 48 hours the shop page is live, and the shop gets its member badge. From then on, products and orders come in by email and WhatsApp – you see a real order email on the right. Everything else is optional.\n\nKEY POINT: The entry barrier is zero. No cost, no contract, no risk.\n\nTRANSITION OUT: Here is where the network really pays off: marketing.'),
  de=dict(eyebrow='Für Shop-Inhaber', title='In fünf einfachen Schritten dabei',
          bullets=[('1 Kostenlos anmelden', 'auf der Website (5 Minuten): Öffnungszeiten, Produkte, Fotos, WhatsApp.'),
                   ('2 Bestätigung per E-Mail', 'mit Ihrer Referenznummer – in Ihrer Sprache.'),
                   ('3 Ihre Shop-Seite geht online', 'innerhalb von 48 Stunden, mit Mitglieds-Siegel für Tür und WhatsApp.'),
                   ('4 Produkte zeigen und Bestellungen erhalten', 'per E-Mail und WhatsApp.'),
                   ('5 Optional:', 'Premium, Shop Manager, Seminare und gemeinsamer Einkauf.')],
          notes='ÜBERLEITUNG: Nun der Inhaber. Die Anmeldung dauert fünf Minuten: Das Formular auf der Website fragt nach Öffnungszeiten, Produkten, einigen Fotos und der WhatsApp-Nummer. Der Inhaber bekommt eine Bestätigung mit Referenznummer, in seiner Sprache. Innerhalb von 48 Stunden ist die Shop-Seite online, mit Mitglieds-Siegel. Danach kommen Produkte und Bestellungen per E-Mail und WhatsApp – rechts sehen Sie eine echte Bestell-E-Mail. Alles andere ist freiwillig.\n\nKERNAUSSAGE: Die Einstiegshürde ist null. Keine Kosten, kein Vertrag, kein Risiko.\n\nÜBERLEITUNG: Hier zahlt sich das Netzwerk richtig aus: bei der Werbung.')),
 dict(layout='split', id='marketing', pics=[('live-newsbar-desktop', 'screen', 'Live show: news bar with QR code'), ('cam-interview', 'screen', 'Video: interview'), ('live-break-mobile', 'phone', 'TikTok / mobile')], split=0.52,
  en=dict(eyebrow='Marketing together', title='Show it once, every shop is seen',
          bullets=[('One page', 'on Facebook, Instagram, TikTok, YouTube, LinkedIn and WhatsApp.'),
                   ('A weekly live show', 'in AfroKauf design: news bar with QR code, break screens, transitions – for desktop and phone.'),
                   ('Videos from the shops:', 'interviews, location and offer tickers, ready-made for Camtasia.'),
                   ('A weekly offers list', 'on the website – every offer names its shop.'),
                   ('Advertising slots', 'in the shows and newsletter for shops and brands.')],
          notes='TRANSITION IN: Here is where the network really pays off. Today, fifty shops each try to win attention alone. AfroKauf builds one strong audience instead. We already have the full kit: live show overlays with a news bar and QR code, break screens and transitions for desktop and TikTok, and video templates for interviews in the shops. When we go live on Friday evening, every member is seen by all our followers at once – and every offer names its shop.\n\nKEY POINT: One post, one live show, one offers list – and every member benefits.\n\nTRANSITION OUT: Now the part that is new since our last meeting: tools for running the shop.'),
  de=dict(eyebrow='Gemeinsam werben', title='Einmal zeigen, jeder Shop wird gesehen',
          bullets=[('Eine Seite', 'auf Facebook, Instagram, TikTok, YouTube, LinkedIn und WhatsApp.'),
                   ('Eine wöchentliche Live-Show', 'im AfroKauf-Design: Laufband mit QR-Code, Pausenbilder, Übergänge – für Computer und Handy.'),
                   ('Videos aus den Shops:', 'Interviews, Ort- und Angebots-Laufbänder, fertig für Camtasia.'),
                   ('Eine wöchentliche Angebotsliste', 'auf der Website – jedes Angebot nennt seinen Shop.'),
                   ('Werbeplätze', 'in Shows und Newsletter für Shops und Marken.')],
          notes='ÜBERLEITUNG: Hier zahlt sich das Netzwerk aus. Heute versuchen fünfzig Shops allein, Aufmerksamkeit zu bekommen. AfroKauf baut stattdessen ein starkes Publikum. Das ganze Paket ist schon da: Live-Einblendungen mit Laufband und QR-Code, Pausenbilder und Übergänge für Computer und TikTok sowie Video-Vorlagen für Interviews in den Shops. Wenn wir freitagabends live gehen, sehen alle unsere Follower jedes Mitglied – und jedes Angebot nennt seinen Shop.\n\nKERNAUSSAGE: Ein Post, eine Live-Show, eine Angebotsliste – und jedes Mitglied profitiert.\n\nÜBERLEITUNG: Jetzt das Neue seit unserem letzten Treffen: Werkzeuge, um den Laden zu führen.')),
 dict(layout='wide', id='shopmanager', pics=[('sm-dashboard', 'screen', None)], size=25,
  en=dict(eyebrow='New: member bonus', title='The AfroKauf Shop Manager',
          lead='A free back office on Google Sheets – stock, buying and numbers in one place.',
          bullets=[('Every product', 'with readable SKU, barcode, prices, supplier, floor zone and shelf place.'),
                   ('Stock', 'from a ledger: goods in, sales, waste, counts.'),
                   ('Every morning:', 'what to reorder, what expires, what does not sell.'),
                   ('Dashboard:', 'sales, margin, costs, rough profit and sales per shelf metre.'),
                   ('Not a till:', 'sales come from the shop’s certified till (KassenSichV).')],
          notes='TRANSITION IN: Now the part that is new: the Shop Manager. It is a free back office in Google Sheets, for every member shop. Every product has its code, barcode, prices, supplier and its place in the shop. Stock is calculated from every delivery, sale, waste and count. Every morning the shop sees what to reorder, what expires soon and what does not sell. The dashboard on the screen shows sales, margin, costs and even sales per metre of shelf – so the owner sees which shelf earns most.\n\nIMPORTANT: It is not a cash register. The shop keeps its certified till; the sales are imported once a day.\n\nKEY POINT: Big chains have these tools. Now our members have them too – for free.\n\nTRANSITION OUT: And the staff use it with a phone.'),
  de=dict(eyebrow='Neu: Mitgliedervorteil', title='Der AfroKauf Shop Manager',
          lead='Ein kostenloses Backoffice in Google Sheets – Lager, Einkauf und Zahlen an einem Ort.',
          bullets=[('Jedes Produkt', 'mit lesbarer Artikelnummer, Barcode, Preisen, Lieferant, Zone und Regalplatz.'),
                   ('Bestand', 'aus einem Journal: Wareneingang, Verkauf, Schwund, Inventur.'),
                   ('Jeden Morgen:', 'was nachbestellen, was läuft ab, was verkauft sich nicht.'),
                   ('Dashboard:', 'Umsatz, Marge, Kosten, grober Gewinn und Umsatz pro Regalmeter.'),
                   ('Keine Kasse:', 'Verkäufe kommen aus der zertifizierten Kasse (KassenSichV).')],
          notes='ÜBERLEITUNG: Jetzt das Neue: der Shop Manager. Ein kostenloses Backoffice in Google Sheets für jeden Mitglieds-Shop. Jedes Produkt hat seine Nummer, seinen Barcode, Preise, Lieferanten und seinen Platz im Laden. Der Bestand ergibt sich aus jeder Lieferung, jedem Verkauf, Schwund und jeder Inventur. Jeden Morgen sieht der Shop, was nachbestellt werden muss, was bald abläuft und was sich nicht verkauft. Das Dashboard zeigt Umsatz, Marge, Kosten und sogar Umsatz pro Regalmeter.\n\nWICHTIG: Es ist keine Kasse. Der Shop behält seine zertifizierte Kasse; die Verkäufe werden einmal am Tag importiert.\n\nKERNAUSSAGE: Große Ketten haben solche Werkzeuge. Jetzt haben unsere Mitglieder sie auch – kostenlos.\n\nÜBERLEITUNG: Und die Mitarbeiter nutzen es mit dem Handy.')),
 dict(layout='split', id='phoneapp', pics=[('app-3-product', 'phone', 'Scan'), ('app-4-goods-in', 'phone', 'Goods in'), ('app-5-saved', 'phone', 'Saved')],
  en=dict(eyebrow='Daily work in minutes', title='The phone app for the staff',
          bullets=[('Scan or type:', 'with the phone camera, a hand scanner or by name.'),
                   ('Goods in:', 'quantity, cost price, best-before date, delivery note – one screen.'),
                   ('Count, waste, returns:', 'the app books the difference itself.'),
                   ('New products', 'from the phone, with automatic SKU.'),
                   ('Safe:', 'PIN checked on the server, lock after 5 wrong tries.')],
          notes='TRANSITION IN: The staff use the Shop Manager with their phone. When a delivery comes, they scan the barcode, type the quantity, the price and the best-before date, and save. Counting works the same way: type what is on the shelf, and the app books the difference. New products can be added from the phone; the code is made automatically. Every action needs the staff PIN, checked on our server.\n\nKEY POINT: Goods in takes about one minute per product. No paper lists, no typing at night.\n\nTRANSITION OUT: Android phones get even more.'),
  de=dict(eyebrow='Tagesarbeit in Minuten', title='Die Handy-App für die Mitarbeiter',
          bullets=[('Scannen oder tippen:', 'mit der Handykamera, einem Handscanner oder per Name.'),
                   ('Wareneingang:', 'Menge, Einkaufspreis, Mindesthaltbarkeit, Lieferschein – ein Bildschirm.'),
                   ('Inventur, Schwund, Retouren:', 'die App bucht die Differenz selbst.'),
                   ('Neue Produkte', 'vom Handy aus, mit automatischer Artikelnummer.'),
                   ('Sicher:', 'PIN-Prüfung auf dem Server, Sperre nach 5 Fehlversuchen.')],
          notes='ÜBERLEITUNG: Die Mitarbeiter nutzen den Shop Manager mit dem Handy. Kommt eine Lieferung, scannen sie den Barcode, tippen Menge, Preis und Mindesthaltbarkeit ein und speichern. Die Inventur funktioniert genauso: eingeben, was im Regal steht, die App bucht die Differenz. Neue Produkte lassen sich vom Handy anlegen; die Nummer entsteht automatisch. Jede Aktion braucht die Mitarbeiter-PIN, die auf unserem Server geprüft wird.\n\nKERNAUSSAGE: Ein Wareneingang dauert etwa eine Minute pro Produkt. Keine Zettel, kein Abtippen am Abend.\n\nÜBERLEITUNG: Android-Handys bekommen noch mehr.')),
 dict(layout='split', id='android', pics=[('sm-dialog-qr', 'screen', 'In the sheet: QR code'), ('android-connect', 'phone', 'Connect'), ('app-8-android-scanned', 'phone', 'Scanned')], split=0.5,
  en=dict(eyebrow='New: Android app', title='“AfroKauf Shop” for Android',
          bullets=[('Own app with the AfroKauf icon,', 'full screen, no browser bar.'),
                   ('Connect in seconds:', 'scan the QR code from the shop’s sheet – done.'),
                   ('The phone’s own fast barcode scanner', '(Google), no camera permission needed.'),
                   ('Always up to date:', 'the app shows the newest phone app – no app updates needed for changes.'),
                   ('Status:', 'built and signed; pilot install by file, Play Store later. iPhones use the web app.')],
          notes='TRANSITION IN: For Android phones we built our own app, “AfroKauf Shop”. The shop opens a menu in its sheet, a QR code appears, the phone scans it – and the app is connected. Scanning uses the phone’s own Google scanner, which is fast and reliable. Because the app shows the shop’s web app, every improvement reaches all phones at once.\n\nHONEST STATUS: The app is built and signed. In the pilot we install it as a file; the Play Store comes later. iPhones use the same app in the browser.\n\nTRANSITION OUT: And now the view that only a network can have.'),
  de=dict(eyebrow='Neu: Android-App', title='„AfroKauf Shop“ für Android',
          bullets=[('Eigene App mit AfroKauf-Symbol,', 'Vollbild, keine Browserleiste.'),
                   ('In Sekunden verbunden:', 'QR-Code aus der Tabelle des Shops scannen – fertig.'),
                   ('Der schnelle Barcode-Scanner des Handys', '(Google), ohne Kamera-Berechtigung.'),
                   ('Immer aktuell:', 'die App zeigt die neueste Handy-App – keine App-Updates für Änderungen.'),
                   ('Stand:', 'gebaut und signiert; im Pilot als Datei installiert, Play Store später. iPhones nutzen die Web-App.')],
          notes='ÜBERLEITUNG: Für Android-Handys haben wir eine eigene App gebaut: „AfroKauf Shop“. Der Shop öffnet ein Menü in seiner Tabelle, ein QR-Code erscheint, das Handy scannt ihn – und die App ist verbunden. Gescannt wird mit dem eigenen Google-Scanner des Handys, schnell und zuverlässig. Weil die App die Web-App des Shops zeigt, erreicht jede Verbesserung alle Handys sofort.\n\nEHRLICHER STAND: Die App ist gebaut und signiert. Im Pilot installieren wir sie als Datei; der Play Store kommt später. iPhones nutzen dieselbe App im Browser.\n\nÜBERLEITUNG: Und jetzt die Sicht, die nur ein Netzwerk haben kann.')),
 dict(layout='wide', id='hub', pics=[('hub-network', 'screen', None)], size=24,
  en=dict(eyebrow='The network view', title='The AfroKauf Hub: all shops on one page',
          lead='Shops that agree send a small summary every night – signed with their own key.',
          bullets=[('Network totals:', 'stock value, sales, margin across all shops.'),
                   ('One line per shop:', 'who reported, what is low, what expires.'),
                   ('Alerts every morning:', 'silent shops, sold out, reorder.'),
                   ('Shelf space:', 'sales per metre per zone across the network.'),
                   ('Never customer data.', 'The owner sees exactly what is sent.')],
          notes='TRANSITION IN: Now the view that only a network can have. Every night, each shop that agreed sends a small summary to the AfroKauf Hub. The Hub shows all shops on one page: stock value, sales and margin, which shop has not reported, what is low and what expires. Every morning there is a short alert list. Each summary is signed with the shop’s own key, so nobody can send figures in a shop’s name. And it never contains customer data.\n\nKEY POINT: For the first time, we can see the African shop market in numbers – and use them for the members.\n\nTRANSITION OUT: The most valuable use is buying together.'),
  de=dict(eyebrow='Die Netzwerk-Sicht', title='Der AfroKauf Hub: alle Shops auf einer Seite',
          lead='Shops, die zustimmen, senden jede Nacht eine kleine Zusammenfassung – signiert mit eigenem Schlüssel.',
          bullets=[('Netzwerk-Summen:', 'Lagerwert, Umsatz, Marge über alle Shops.'),
                   ('Eine Zeile pro Shop:', 'wer gemeldet hat, was knapp ist, was abläuft.'),
                   ('Jeden Morgen Hinweise:', 'stille Shops, ausverkauft, nachbestellen.'),
                   ('Regalfläche:', 'Umsatz pro Meter und Zone im Netzwerk.'),
                   ('Nie Kundendaten.', 'Der Inhaber sieht genau, was gesendet wird.')],
          notes='ÜBERLEITUNG: Jetzt die Sicht, die nur ein Netzwerk haben kann. Jede Nacht sendet jeder Shop, der zugestimmt hat, eine kleine Zusammenfassung an den AfroKauf Hub. Der Hub zeigt alle Shops auf einer Seite: Lagerwert, Umsatz und Marge, welcher Shop nicht gemeldet hat, was knapp ist und was abläuft. Jeden Morgen gibt es eine kurze Hinweisliste. Jede Zusammenfassung ist mit dem eigenen Schlüssel des Shops signiert, niemand kann Zahlen im Namen eines Shops senden. Und sie enthält nie Kundendaten.\n\nKERNAUSSAGE: Zum ersten Mal sehen wir den Markt der afrikanischen Shops in Zahlen – und nutzen sie für die Mitglieder.\n\nÜBERLEITUNG: Der wertvollste Nutzen ist der gemeinsame Einkauf.')),
 dict(layout='wide', id='buying', pics=[('hub-prices', 'screen', None), ('hub-top', 'screen', None)], size=24,
  en=dict(eyebrow='Buying together', title='Same product, different prices – that is our saving',
          lead='The Hub finds the same product in every shop (same SKU group) and compares the purchase prices.',
          bullets=[('Who:', '3 to 5 shops in one city.'),
                   ('What:', 'the products with the biggest saving, e.g. gari, palm oil, Malta.'),
                   ('How:', 'AfroKauf negotiates; each shop orders and pays the supplier directly.'),
                   ('Measure:', 'the money each shop saves, after three months.'),
                   ('Our rule:', 'we share buying and marketing, never selling prices.')],
          notes='TRANSITION IN: This brings us to the biggest lever: buying together. Look at the screen. The Hub recognises the same product in different shops – here gari, palm oil and Malta – and compares what each shop pays. In the example, one shop pays 2,30 euros for gari, another 2,90. If both bought at the lower price, the second shop would save 12 euros a month on this one product alone. That is where we start: a small pilot with three to five shops and the products with the biggest saving. AfroKauf negotiates, but each shop orders and pays the supplier directly.\n\nWHY THE LAST RULE: In Germany, competitors who agree on selling prices break competition law. We share buying, never selling prices.\n\nKEY POINT: Joint buying with real numbers, not guesses.\n\nTRANSITION OUT: Of course, data needs trust.'),
  de=dict(eyebrow='Gemeinsam einkaufen', title='Gleiches Produkt, andere Preise – das ist unsere Ersparnis',
          lead='Der Hub erkennt dasselbe Produkt in jedem Shop (gleiche Artikelgruppe) und vergleicht die Einkaufspreise.',
          bullets=[('Wer:', '3 bis 5 Shops in einer Stadt.'),
                   ('Was:', 'die Produkte mit der größten Ersparnis, z. B. Gari, Palmöl, Malta.'),
                   ('Wie:', 'AfroKauf verhandelt; jeder Shop bestellt und zahlt direkt beim Lieferanten.'),
                   ('Messen:', 'das Geld, das jeder Shop spart, nach drei Monaten.'),
                   ('Unsere Regel:', 'Wir teilen Einkauf und Werbung, nie Verkaufspreise.')],
          notes='ÜBERLEITUNG: Damit kommen wir zum größten Hebel: dem gemeinsamen Einkauf. Schauen Sie auf den Bildschirm. Der Hub erkennt dasselbe Produkt in verschiedenen Shops – hier Gari, Palmöl und Malta – und vergleicht, was jeder Shop zahlt. Im Beispiel zahlt ein Shop 2,30 Euro für Gari, ein anderer 2,90. Würden beide zum niedrigeren Preis kaufen, spart der zweite Shop allein bei diesem Produkt 12 Euro im Monat. Dort starten wir: ein kleiner Pilot mit drei bis fünf Shops und den Produkten mit der größten Ersparnis. AfroKauf verhandelt, aber jeder Shop bestellt und zahlt direkt beim Lieferanten.\n\nWARUM DIE LETZTE REGEL: In Deutschland verstoßen Wettbewerber, die Verkaufspreise absprechen, gegen das Kartellrecht.\n\nKERNAUSSAGE: Gemeinsamer Einkauf mit echten Zahlen statt Schätzungen.\n\nÜBERLEITUNG: Natürlich brauchen Daten Vertrauen.')),
 dict(layout='split', id='trust', pics=[('sm-dialog-shared', 'screen', None), ('sm-settings', 'screen', None)], split=0.55,
  en=dict(eyebrow='Data and trust', title='Your data stays yours',
          bullets=[('Sharing is off', 'until the owner signs the terms and switches it to Yes.'),
                   ('The owner sees exactly', 'what is sent – one click in the menu – and every sending is logged.'),
                   ('Never customer data.', 'Only stock, prices, units sold, sales and shelf zones.'),
                   ('No shop sees another shop’s prices.', 'Others only see anonymous network figures.'),
                   ('Stop any time:', 'switch to No; data deleted on request within 30 days.')],
          notes='TRANSITION IN: Data needs trust, and trust is the whole business of a network. So the rules are simple. Sharing is off until the owner signs the membership terms and switches it on. With one click the owner sees exactly what would be sent tonight – you see that window on the screen – and every sending is logged in the sheet. There is never any customer data in it. No shop sees another shop’s prices. And the owner can stop at any time.\n\nKEY POINT: No hidden copies, no surprises. One shop that finds a hidden copy could end the whole network – so we do the opposite.\n\nTRANSITION OUT: So how does all this pay for itself?'),
  de=dict(eyebrow='Daten und Vertrauen', title='Ihre Daten bleiben Ihre Daten',
          bullets=[('Das Teilen ist aus,', 'bis der Inhaber die Bedingungen unterschreibt und auf Ja stellt.'),
                   ('Der Inhaber sieht genau,', 'was gesendet wird – ein Klick im Menü – und jede Sendung wird protokolliert.'),
                   ('Nie Kundendaten.', 'Nur Bestand, Preise, verkaufte Stück, Umsatz und Regalzonen.'),
                   ('Kein Shop sieht die Preise eines anderen.', 'Andere sehen nur anonyme Netzwerkzahlen.'),
                   ('Jederzeit stoppen:', 'auf Nein stellen; Löschung auf Wunsch innerhalb von 30 Tagen.')],
          notes='ÜBERLEITUNG: Daten brauchen Vertrauen, und Vertrauen ist das ganze Geschäft eines Verbunds. Deshalb sind die Regeln einfach. Das Teilen ist aus, bis der Inhaber die Mitgliedsbedingungen unterschreibt und es einschaltet. Mit einem Klick sieht er genau, was heute Nacht gesendet würde – das Fenster sehen Sie auf dem Bildschirm – und jede Sendung wird in der Tabelle protokolliert. Kundendaten sind nie dabei. Kein Shop sieht die Preise eines anderen. Und der Inhaber kann jederzeit aufhören.\n\nKERNAUSSAGE: Keine versteckten Kopien, keine Überraschungen.\n\nÜBERLEITUNG: Wie trägt sich das alles?')),
 dict(layout='table', id='model', widths=[480, 330, 290], tsize=23, pics=[('web-sec-owners', 'screen', 'On the website: Free and Premium')],
  table_en=[['Offer', 'Who pays', 'Price (starting point)'], ['Basic listing, sign-up, orders by WhatsApp', 'Shops', 'Free'],
            ['Premium listing + Shop Manager + app', 'Shops', '19 € / month (founding 9 €)'], ['Seminars and workshops', 'Shop owners', 'from 29 €, members less'],
            ['Ads in live shows, newsletter, website', 'Shops, brands', '50–150 € per slot'], ['Supplier partnerships, joint buying', 'Wholesalers, importers', 'by agreement / 1–3 %'],
            ['Commission on online orders (later)', 'Shops', '5–10 % per order']],
  table_de=[['Angebot', 'Wer zahlt', 'Preis (Startwert)'], ['Basis-Eintrag, Anmeldung, Bestellungen per WhatsApp', 'Shops', 'Kostenlos'],
            ['Premium-Eintrag + Shop Manager + App', 'Shops', '19 € / Monat (Gründer 9 €)'], ['Seminare und Workshops', 'Inhaber', 'ab 29 €, Mitglieder günstiger'],
            ['Werbung in Live-Shows, Newsletter, Website', 'Shops, Marken', '50–150 € pro Platz'], ['Lieferanten-Partnerschaften, gemeinsamer Einkauf', 'Großhändler, Importeure', 'nach Vereinbarung / 1–3 %'],
            ['Provision auf Online-Bestellungen (später)', 'Shops', '5–10 % pro Bestellung']],
  en=dict(eyebrow='Business model', title='How AfroKauf pays for itself', lead='Free to join, paid for those who want more.',
          note='Running costs stay close to zero: Blogger website, Google Sheets and Apps Script, own design and video kit.',
          notes='TRANSITION IN: How does all of this pay for itself? We start free, because trust comes first and a directory is only useful when many shops are in it. Shops that want more choose Premium: a better place in search, photos, weekly offers – and now also the Shop Manager with the phone app and the Android app. Seminars bring income and value. Brands and shops pay for ad slots in the live shows and the newsletter. Suppliers pay to reach all members, and joint buying can carry a small fee. Later, online orders can carry a commission. These prices are starting points; we test them with the first members.\n\nKEY POINT: Our costs are almost zero, so almost every euro goes back into the network.\n\nTRANSITION OUT: As a shop owner, you may ask: is Premium worth it?'),
  de=dict(eyebrow='Geschäftsmodell', title='So trägt sich AfroKauf', lead='Kostenlos dabei, bezahlt für alle, die mehr wollen.',
          note='Laufende Kosten nahe null: Blogger-Website, Google Sheets und Apps Script, eigenes Design- und Videopaket.',
          notes='ÜBERLEITUNG: Wie trägt sich das alles? Wir starten kostenlos, denn Vertrauen kommt zuerst, und ein Verzeichnis ist erst nützlich, wenn viele Shops darin stehen. Wer mehr will, wählt Premium: besserer Platz in der Suche, Fotos, Wochenangebote – und jetzt auch der Shop Manager mit Handy-App und Android-App. Seminare bringen Einnahmen und Nutzen. Marken und Shops zahlen für Werbeplätze in Live-Shows und Newsletter. Lieferanten zahlen, um alle Mitglieder zu erreichen, und der gemeinsame Einkauf kann eine kleine Gebühr tragen. Später können Online-Bestellungen eine Provision tragen. Die Preise sind Startwerte; wir testen sie mit den ersten Mitgliedern.\n\nKERNAUSSAGE: Unsere Kosten sind fast null, fast jeder Euro geht zurück ins Netzwerk.\n\nÜBERLEITUNG: Als Inhaber fragen Sie sich vielleicht: Lohnt sich Premium?')),
 dict(layout='split', id='value', pics=[('sm-expiry', 'screen', 'Expiry list: sell it before it is waste'), ('sm-reorder', 'screen', 'Reorder list: no more empty shelves')], split=0.5,
  en=dict(eyebrow='Why Premium pays for itself', title='19 € a month is about 63 cents a day',
          bullets=[('Three customers cover it.', 'A new customer spends about 25 €; at 30 % margin, three a month pay for Premium.'),
                   ('Less waste.', 'The expiry list shows what to sell first – one saved box of fish pays a month.'),
                   ('No empty shelves.', 'The reorder list shows best sellers before they run out.'),
                   ('Better buying.', 'Joint purchases save more than the fee on a single product.'),
                   ('It lowers your taxes,', 'and you see the results every month. Stay only if it pays.')],
          notes='TRANSITION IN: Is 19 euros a month worth it? It is about 63 cents a day. Three new customers a month already pay for it. But now there is more: the expiry list shows what to sell first, before it becomes waste – one saved box of frozen fish pays for a whole month. The reorder list warns before best sellers run out, so no customer leaves empty-handed. And joint buying can save more than the fee on a single product. Premium is also a business expense, so it lowers taxes. And every month we show the results. Stay only if it pays.\n\nKEY POINT: Premium is not a cost; it is a tool that pays for itself.\n\nTRANSITION OUT: And there is one more thing every member gets: advice.'),
  de=dict(eyebrow='Warum sich Premium rechnet', title='19 € im Monat sind rund 63 Cent am Tag',
          bullets=[('Drei Kunden reichen.', 'Ein neuer Kunde kauft für etwa 25 €; bei 30 % Marge zahlen drei im Monat Premium.'),
                   ('Weniger Schwund.', 'Die Haltbarkeitsliste zeigt, was zuerst raus muss – eine gerettete Kiste Fisch zahlt einen Monat.'),
                   ('Keine leeren Regale.', 'Die Nachbestell-Liste zeigt Bestseller, bevor sie ausgehen.'),
                   ('Besser einkaufen.', 'Gemeinsame Bestellungen sparen schon bei einem Produkt mehr als die Gebühr.'),
                   ('Senkt die Steuer,', 'und Sie sehen jeden Monat das Ergebnis. Bleiben Sie nur, wenn es sich lohnt.')],
          notes='ÜBERLEITUNG: Lohnen sich 19 Euro im Monat? Das sind rund 63 Cent am Tag. Drei neue Kunden im Monat zahlen es schon. Aber jetzt gibt es mehr: Die Haltbarkeitsliste zeigt, was zuerst verkauft werden muss, bevor es Schwund wird – eine gerettete Kiste Tiefkühlfisch zahlt einen ganzen Monat. Die Nachbestell-Liste warnt, bevor Bestseller ausgehen. Und der gemeinsame Einkauf kann schon bei einem Produkt mehr sparen als die Gebühr. Premium ist eine Betriebsausgabe und senkt die Steuer. Und jeden Monat zeigen wir das Ergebnis.\n\nKERNAUSSAGE: Premium ist keine Ausgabe, sondern ein Werkzeug, das sich selbst bezahlt.\n\nÜBERLEITUNG: Und eines bekommt jedes Mitglied noch dazu: Beratung.')),
 dict(layout='split', id='advice', pics=[('md-report-en-c', 'screen', 'The monthly market report (real data)')],
  pics_de=[('md-report-de-c', 'screen', 'The monthly market report (real data)')],
  en=dict(eyebrow='Advice for every member', title='Your own advisory team',
          bullets=[('One question a month, included.', 'Prices, products, stock, shop floor, marketing, funding – answered in plain words.'),
                   ('A one-page market report.', 'Customers, food prices in Germany, supply from Africa, home currencies – from Eurostat, World Bank and IMF.'),
                   ('Three things to do.', 'Every report ends with three concrete steps for this month.'),
                   ('Network benchmarks.', 'Your margin and best categories next to the network median – from 5 shops, never named.'),
                   ('Tax and legal by licensed partners.', 'We connect you with tax advisers and lawyers; we do not give tax or legal advice ourselves.')],
          notes='TRANSITION IN: Big companies pay consulting firms to tell them where prices are going and what sells. A kiosk cannot. In AfroKauf, every member gets that advice together. One question a month is included – about prices, products, stock, the shop floor, marketing or funding. Every month there is a one-page market report like the one on the right: where African customers live, how food prices in Germany move, what Europe buys from Africa, how the home currencies move – and three concrete things to do this month. The figures come from Eurostat, the World Bank and the IMF, and the report is made automatically from our Market Data sheet. When five or more shops share their figures, each shop can see its margin and best categories next to the network median – without any shop being named. For tax and legal questions we connect members with licensed tax advisers and lawyers; we do not give that advice ourselves.\n\nKEY POINT: Alone, a kiosk has no consultant. Together, every member has an advisory team.\n\nTRANSITION OUT: And all of this is not a plan on paper – let me show you what is already built.'),
  de=dict(eyebrow='Beratung für jedes Mitglied', title='Ihr eigenes Beraterteam',
          bullets=[('Eine Frage pro Monat, inklusive.', 'Preise, Sortiment, Lager, Ladenfläche, Werbung, Förderung – in einfachen Worten beantwortet.'),
                   ('Ein Marktbericht auf einer Seite.', 'Kundschaft, Lebensmittelpreise, Nachschub aus Afrika, Währungen der Herkunftsländer – aus Eurostat, Weltbank und IWF.'),
                   ('Drei Dinge zu tun.', 'Jeder Bericht endet mit drei konkreten Schritten für diesen Monat.'),
                   ('Vergleich mit dem Netzwerk.', 'Ihre Marge und besten Warengruppen neben dem Median – ab 5 Läden, nie mit Namen.'),
                   ('Steuer und Recht über zugelassene Partner.', 'Wir vermitteln Steuerberater und Anwälte; Steuer- oder Rechtsberatung geben wir nicht selbst.')],
          notes='ÜBERLEITUNG: Große Firmen bezahlen Beratungsfirmen, die ihnen sagen, wohin die Preise gehen und was sich verkauft. Ein Kiosk kann das nicht. Bei AfroKauf bekommt jedes Mitglied diese Beratung gemeinsam. Eine Frage pro Monat ist inklusive – zu Preisen, Sortiment, Lager, Ladenfläche, Werbung oder Förderung. Jeden Monat gibt es einen Marktbericht auf einer Seite wie rechts: wo afrikanische Kundschaft lebt, wie sich Lebensmittelpreise in Deutschland bewegen, was Europa in Afrika kauft, wie sich die Währungen der Herkunftsländer bewegen – und drei konkrete Dinge für diesen Monat. Die Zahlen kommen von Eurostat, Weltbank und IWF, und der Bericht entsteht automatisch aus unserer Marktdaten-Tabelle. Wenn fünf oder mehr Läden ihre Zahlen teilen, sieht jeder Laden seine Marge und seine besten Warengruppen neben dem Median des Netzwerks – ohne dass ein Laden genannt wird. Für Steuer- und Rechtsfragen vermitteln wir zugelassene Steuerberater und Anwälte; diese Beratung geben wir nicht selbst.\n\nKERNAUSSAGE: Allein hat ein Kiosk keinen Berater. Gemeinsam hat jedes Mitglied ein Beraterteam.\n\nÜBERLEITUNG: Und das alles ist kein Plan auf Papier – ich zeige Ihnen, was schon gebaut ist.')),
 dict(layout='grid', id='built',
  tiles_en=[('web-home-desktop', 'Website + directory', '✓ Ready (Blogger theme)', True), ('web-cart-phone', 'Online shop + cart', '✓ Ready: WhatsApp + order inbox', True),
            ('signup-form-phone', 'Sign-up + CRM + emails', '✓ Ready, 6 languages', True), ('live-newsbar-desktop', 'Live show kit', '✓ Ready (XSplit, TikTok)', True),
            ('cam-ticker', 'Video assets (Camtasia)', '✓ Ready: 19 assets', True), ('sm-dashboard', 'Shop Manager', '✓ Built and tested · pilot next', True),
            ('hub-network', 'AfroKauf Hub', '✓ Built and tested · pilot next', True), ('android-connect', 'Android app', '✓ Built · real-phone test pending', False)],
  tiles_de=[('web-home-desktop', 'Website + Verzeichnis', '✓ Fertig (Blogger-Theme)', True), ('web-cart-phone', 'Online-Shop + Warenkorb', '✓ Fertig: WhatsApp + Bestell-Eingang', True),
            ('signup-form-phone', 'Anmeldung + CRM + E-Mails', '✓ Fertig, 6 Sprachen', True), ('live-newsbar-desktop', 'Live-Show-Paket', '✓ Fertig (XSplit, TikTok)', True),
            ('cam-ticker', 'Video-Vorlagen (Camtasia)', '✓ Fertig: 19 Vorlagen', True), ('sm-dashboard', 'Shop Manager', '✓ Gebaut und getestet · Pilot als Nächstes', True),
            ('hub-network', 'AfroKauf Hub', '✓ Gebaut und getestet · Pilot als Nächstes', True), ('android-connect', 'Android-App', '✓ Gebaut · Test am echten Handy offen', False)],
  en=dict(eyebrow='Proof', title='What is already built', lead='Everything on these slides exists today – built with almost no running costs.',
          notes='TRANSITION IN: Before the plan, let me show what already exists – because this is not only an idea. The website with the directory and six languages is ready. The online shop with cart and order inbox is ready. The sign-up with its emails and customer list is ready. The live show kit and 19 video templates are ready. The Shop Manager and the Hub are built and tested with example data; the next step is the pilot in real shops. And the Android app is built; the test on a real phone is still open – I want to be honest about that.\n\nKEY POINT: We do not ask you to believe in a promise. We invite you to use tools that already work.\n\nTRANSITION OUT: Here is the plan for the next 18 months.'),
  de=dict(eyebrow='Beweis', title='Was schon gebaut ist', lead='Alles auf diesen Folien gibt es heute – gebaut mit fast keinen laufenden Kosten.',
          notes='ÜBERLEITUNG: Bevor ich den Plan zeige: Was gibt es schon? Denn das ist nicht nur eine Idee. Die Website mit Verzeichnis und sechs Sprachen ist fertig. Der Online-Shop mit Warenkorb und Bestell-Eingang ist fertig. Die Anmeldung mit E-Mails und Kundenliste ist fertig. Das Live-Show-Paket und 19 Video-Vorlagen sind fertig. Shop Manager und Hub sind gebaut und mit Beispieldaten getestet; als Nächstes kommt der Pilot in echten Shops. Und die Android-App ist gebaut; der Test am echten Handy steht noch aus – das sage ich offen.\n\nKERNAUSSAGE: Wir bitten Sie nicht, an ein Versprechen zu glauben. Wir laden Sie ein, Werkzeuge zu nutzen, die schon funktionieren.\n\nÜBERLEITUNG: Hier ist der Plan für die nächsten 18 Monate.')),
 dict(layout='phases', id='roadmap',
  phases_en=[('PHASE 1 · MONTHS 1–3', 'Start', ['+Website, shop, sign-up and live kit built', '[50] shops listed in [3] cities', 'Social pages and weekly live show', 'First seminar', 'Shop Manager pilot: 3–5 shops, 8 weeks']),
             ('PHASE 2 · MONTHS 4–9', 'Grow', ['Premium plans with Shop Manager', 'First joint purchase from the Hub figures', 'Click & collect and order inbox for all', 'Android app in the Play Store', 'Ads in shows and newsletter']),
             ('PHASE 3 · MONTHS 10–18', 'Unite', ['More cities and regions', 'Shared product list for all shops', 'Shop warehouse network for online orders', 'Decide on a cooperative (eG)', 'Academy and own products'])],
  phases_de=[('PHASE 1 · MONATE 1–3', 'Start', ['+Website, Shop, Anmeldung und Live-Paket gebaut', '[50] Shops in [3] Städten', 'Social-Media-Seiten und wöchentliche Live-Show', 'Erstes Seminar', 'Shop-Manager-Pilot: 3–5 Shops, 8 Wochen']),
             ('PHASE 2 · MONATE 4–9', 'Wachsen', ['Premium mit Shop Manager', 'Erster gemeinsamer Einkauf nach Hub-Zahlen', 'Click & Collect und Bestell-Eingang für alle', 'Android-App im Play Store', 'Werbung in Shows und Newsletter']),
             ('PHASE 3 · MONATE 10–18', 'Vereinen', ['Mehr Städte und Regionen', 'Gemeinsame Produktliste für alle Shops', 'Shop-Lagernetz für Online-Bestellungen', 'Entscheidung über eine Genossenschaft (eG)', 'Akademie und eigene Produkte'])],
  en=dict(eyebrow='Roadmap', title='Three phases over 18 months', lead='Each phase only starts when the previous one works.',
          notes='TRANSITION IN: So, what happens next? Phase one, the first three months, is about starting. The tools are built; now we list the first [50] shops in [3] cities, start the social pages and the weekly live show, run the first seminar – and start the Shop Manager pilot with three to five shops for eight weeks. Phase two is about growing: Premium with the Shop Manager, the first joint purchase based on the Hub figures, click & collect for all, the Android app in the Play Store, and ads in shows and newsletter. Phase three is about uniting: more cities, a shared product list, the shops as a small warehouse network for online orders, and together we decide whether to become a registered cooperative, an eG.\n\nKEY POINT: Each phase only starts when the previous one works. Careful, step by step.\n\nTRANSITION OUT: Why will this work?'),
  de=dict(eyebrow='Fahrplan', title='Drei Phasen in 18 Monaten', lead='Jede Phase beginnt erst, wenn die vorige funktioniert.',
          notes='ÜBERLEITUNG: Wie geht es weiter? Phase eins, die ersten drei Monate, ist der Start. Die Werkzeuge sind gebaut; jetzt nehmen wir die ersten [50] Shops in [3] Städten auf, starten die Social-Media-Seiten und die wöchentliche Live-Show, machen das erste Seminar – und starten den Shop-Manager-Pilot mit drei bis fünf Shops für acht Wochen. Phase zwei ist Wachstum: Premium mit Shop Manager, der erste gemeinsame Einkauf auf Basis der Hub-Zahlen, Click & Collect für alle, die Android-App im Play Store und Werbung in Shows und Newsletter. Phase drei ist das Vereinen: mehr Städte, eine gemeinsame Produktliste, die Shops als kleines Lagernetz für Online-Bestellungen, und gemeinsam entscheiden wir über eine eingetragene Genossenschaft.\n\nKERNAUSSAGE: Jede Phase beginnt erst, wenn die vorige funktioniert.\n\nÜBERLEITUNG: Warum wird das funktionieren?')),
 dict(layout='split', id='why', pics=[('member-lockup', 'plain', None), ('web-sec-howto', 'screen', None)], split=0.42,
  en=dict(eyebrow='Why it will work', title='Five reasons to trust this plan',
          bullets=[('A proven model.', 'Independent shops working together is how REWE and EDEKA grew.'),
                   ('You stay the owner.', 'Your shop, your name, your prices. The network only adds strength.'),
                   ('Low cost, low risk.', 'Free to join. We start small and only grow what works.'),
                   ('Already built.', 'Website, shop, live kit, Shop Manager and app exist today.'),
                   ('From the community.', 'Built by people who know these shops and their customers.')],
          notes='TRANSITION IN: Why do I believe this will work? First, the model is proven: it is how some of Germany’s biggest food retailers grew. Second, nobody gives anything up: every owner keeps their shop, name and prices. Third, the risk is low: joining is free, and we only grow what has shown results. Fourth, the tools are already built – you have seen them today. And finally, this comes from the community itself.\n\nKEY POINT: A proven idea, real tools, applied carefully by people who understand the shops.\n\nTRANSITION OUT: Which brings me to what we ask from you.'),
  de=dict(eyebrow='Warum es funktioniert', title='Fünf Gründe, diesem Plan zu vertrauen',
          bullets=[('Ein bewährtes Modell.', 'So sind REWE und EDEKA gewachsen: selbstständige Läden arbeiten zusammen.'),
                   ('Sie bleiben Inhaber.', 'Ihr Laden, Ihr Name, Ihre Preise. Das Netzwerk macht nur stärker.'),
                   ('Wenig Kosten, wenig Risiko.', 'Kostenlos dabei. Wir starten klein und bauen nur aus, was funktioniert.'),
                   ('Schon gebaut.', 'Website, Shop, Live-Paket, Shop Manager und App gibt es heute.'),
                   ('Aus der Community.', 'Gebaut von Menschen, die diese Shops und ihre Kunden kennen.')],
          notes='ÜBERLEITUNG: Warum glaube ich, dass es funktioniert? Erstens: Das Modell ist bewährt – so sind einige der größten Lebensmittelhändler Deutschlands gewachsen. Zweitens: Niemand gibt etwas auf. Drittens: Das Risiko ist gering – die Teilnahme ist kostenlos, und wir bauen nur aus, was Ergebnisse zeigt. Viertens: Die Werkzeuge sind schon gebaut – Sie haben sie heute gesehen. Und schließlich kommt das aus der Community selbst.\n\nKERNAUSSAGE: Eine bewährte Idee, echte Werkzeuge, sorgfältig umgesetzt.\n\nÜBERLEITUNG: Damit komme ich zu unserer Bitte an Sie.')),
 dict(layout='ask', id='ask',
  cols_en=[('Shop owners', ['Join for free today: hours, products, three photos.', 'Your page is live within 48 hours.', 'Join the Shop Manager pilot (3–5 shops).']),
           ('Partners and suppliers', ['Sponsor a seminar or a live show.', 'Offer member prices.', 'Support the first joint purchase.']),
           ('Community', ['Follow and share AfroKauf.', 'Tell your shop about it.', 'Come to the live show on Friday.'])],
  cols_de=[('Shop-Inhaber', ['Heute kostenlos anmelden: Öffnungszeiten, Produkte, drei Fotos.', 'Ihre Seite ist in 48 Stunden online.', 'Beim Shop-Manager-Pilot mitmachen (3–5 Shops).']),
           ('Partner und Lieferanten', ['Ein Seminar oder eine Live-Show unterstützen.', 'Mitgliederpreise anbieten.', 'Den ersten gemeinsamen Einkauf unterstützen.']),
           ('Community', ['AfroKauf folgen und teilen.', 'Ihrem Shop davon erzählen.', 'Freitags zur Live-Show kommen.'])],
  en=dict(eyebrow='Let’s start', title='Join AfroKauf', contact='[Name] · [Phone / WhatsApp] · [Email] · afrokauf.de',
          notes='TRANSITION IN: Which brings me to my final point: what we ask from you. If you own a shop: join today – it is free. Send your opening hours, products and three photos, and your page is live within 48 hours. And if you want to save time and money on stock: join the Shop Manager pilot – we are looking for three to five shops. If you are a partner or supplier: support a seminar or a live show, offer member prices, or help with the first joint purchase. And everyone in the community: follow, share and tell your shop.\n\nCLOSING: Afroshops are strong on their own, and stronger together. AfroKauf helps them get found, sell online, market together, buy together and run their shops better – while every owner stays the owner. Thank you very much. I look forward to your questions.'),
  de=dict(eyebrow='Lassen Sie uns starten', title='Machen Sie mit bei AfroKauf', contact='[Name] · [Telefon / WhatsApp] · [E-Mail] · afrokauf.de',
          notes='ÜBERLEITUNG: Damit komme ich zu meinem letzten Punkt: unserer Bitte an Sie. Wenn Sie einen Shop haben: Melden Sie sich heute an – kostenlos. Schicken Sie Öffnungszeiten, Produkte und drei Fotos, und Ihre Seite ist in 48 Stunden online. Und wenn Sie beim Lager Zeit und Geld sparen möchten: Machen Sie beim Shop-Manager-Pilot mit – wir suchen drei bis fünf Shops. Wenn Sie Partner oder Lieferant sind: Unterstützen Sie ein Seminar oder eine Live-Show, bieten Sie Mitgliederpreise an oder helfen Sie beim ersten gemeinsamen Einkauf. Und alle in der Community: folgen, teilen und Ihrem Shop davon erzählen.\n\nSCHLUSS: Afroshops sind allein stark und gemeinsam stärker. AfroKauf hilft ihnen, gefunden zu werden, online zu verkaufen, gemeinsam zu werben, gemeinsam einzukaufen und ihren Laden besser zu führen – und jeder Inhaber bleibt Inhaber. Vielen Dank. Ich freue mich auf Ihre Fragen.')),
]

CAPTIONS_DE = {'Search': 'Suche', 'Shop page': 'Shop-Seite', 'Product': 'Produkt', 'Cart': 'Warenkorb', 'Sign-up': 'Anmeldung',
               'Confirmation': 'Bestätigung', 'Order email': 'Bestell-E-Mail', 'Live show: news bar with QR code': 'Live-Show: Laufband mit QR-Code',
               'Video: interview': 'Video: Interview', 'TikTok / mobile': 'TikTok / Handy', 'Scan': 'Scannen', 'Goods in': 'Wareneingang',
               'Saved': 'Gespeichert', 'In the sheet: QR code': 'In der Tabelle: QR-Code', 'Connect': 'Verbinden', 'Scanned': 'Gescannt',
               'On the website: Free and Premium': 'Auf der Website: Kostenlos und Premium', 'Expiry list: sell it before it is waste': 'Haltbarkeitsliste: verkaufen, bevor es Schwund wird',
               'Reorder list: no more empty shelves': 'Nachbestell-Liste: keine leeren Regale',
               'The monthly market report (real data)': 'Der monatliche Marktbericht (echte Zahlen)'}


# French: text in pitch_v2_fr.py, merged into the same slides
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import pitch_v2_fr as FRM  # noqa: E402
for _sp in SLIDES:
    _sp['fr'] = FRM.FR[_sp['id']]
    if _sp['id'] in FRM.PICS_FR:
        _sp['pics_fr'] = FRM.PICS_FR[_sp['id']]
_extra = {'model': ('table_fr', FRM.TABLE_FR), 'built': ('tiles_fr', FRM.TILES_FR), 'roadmap': ('phases_fr', FRM.PHASES_FR), 'ask': ('cols_fr', FRM.COLS_FR)}
for _sp in SLIDES:
    if _sp['id'] in _extra:
        _sp[_extra[_sp['id']][0]] = _extra[_sp['id']][1]
CAPTIONS = {'en': {}, 'de': CAPTIONS_DE, 'fr': FRM.CAPTIONS_FR}
NAMES = {'en': 'English', 'de': 'Deutsch', 'fr': 'Français'}


def build(lang):
    prs = Presentation()
    prs.slide_width, prs.slide_height = px(1920), px(1080)
    blank = prs.slide_layouts[6]
    for n, spec in enumerate(SLIDES, 1):
        s = dict(spec[lang])
        if spec.get('pics'):
            s['pics'] = [(p[0], p[1], CAPTIONS[lang].get(p[2], p[2])) for p in spec.get('pics_' + lang, spec['pics'])]
        for k in ('dark', 'split', 'size', 'widths', 'tsize'):
            if k in spec:
                s[k] = spec[k]
        for k in ('table', 'tiles', 'phases', 'cols'):
            if k + '_' + lang in spec:
                s[k] = spec[k + '_' + lang]
        slide = prs.slides.add_slide(blank)
        if spec['layout'] not in ('cover', 'ask') and not s.get('dark'):
            bg(slide, 'cream')
        LAYOUTS[spec['layout']](slide, s, n)
        if spec['layout'] not in ('cover', 'ask'):
            foot(slide, n, s.get('dark', False))
        notes(slide, s['notes'])
    prs.core_properties.title = 'AfroKauf Pitch v2 (%s)' % NAMES[lang]
    out = OUT / ('AfroKauf Pitch v2 (%s).pptx' % NAMES[lang])
    prs.save(out)
    return out


STRIPE = stripe(OUT / '_stripe.png')
for lang in sys.argv[3:] or ('en', 'de', 'fr'):
    print(build(lang))
STRIPE.unlink()
