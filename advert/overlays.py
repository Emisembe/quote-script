"""Text overlays for the EFIC advert: transparent 1920x1080 PNGs."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

D = os.path.dirname(os.path.abspath(__file__))
W, H = 1920, 1080
NAVY = (20, 33, 61)
DEEP = (20, 38, 52)   # logo navy #142634
GOLD = (234, 173, 90)   # logo gold #EAAD5A
OFF = (247, 246, 242)
BOLD = os.path.join(D, 'Montserrat-Bold.ttf')
SEMI = os.path.join(D, 'SourceSans3-Semibold.ttf')  # the logo's lettering


def font(path, size):
    return ImageFont.truetype(path, size)


def spaced(draw, xy, text, fnt, fill, spacing=0, shadow=True):
    """Draw text with letter spacing; returns width."""
    x, y = xy
    if shadow:
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh)
        xx = x
        for ch in text:
            sd.text((xx + 2, y + 3), ch, font=fnt, fill=(0, 0, 0, 150))
            xx += fnt.getlength(ch) + spacing
        draw._image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill)
        x += fnt.getlength(ch) + spacing
    return x - xy[0] - spacing


def width(text, fnt, spacing=0):
    return sum(fnt.getlength(c) for c in text) + spacing * (len(text) - 1)


def gradient(img, top=560):
    g = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    for y in range(top, H):
        a = int(215 * ((y - top) / (H - top)) ** 1.4)
        gd.line([(0, y), (W, y)], fill=DEEP + (a,))
    img.alpha_composite(g)


def lower_third(name, title, sub, size=66):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gradient(img)
    d = ImageDraw.Draw(img)
    x, y = 130, 812
    d.rectangle([x, y - 26, x + 96, y - 21], fill=GOLD)
    spaced(d, (x, y), title, font(BOLD, size), OFF + (255,), spacing=4)
    if sub:
        spaced(d, (x + 2, y + size + 22), sub, font(SEMI, 34), GOLD + (255,), spacing=1)
    img.save(os.path.join(D, name))


def steps():
    words = ['CONCEPT', 'PREPARE', 'EXECUTE', 'FINALISE']
    fn, fw = font(BOLD, 24), font(BOLD, 44)
    slot = 400
    x0 = (W - slot * 4) // 2
    for i in range(4):
        img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        if i == 0:
            gradient(img, 640)
        d = ImageDraw.Draw(img)
        cx = x0 + slot * i + slot // 2
        num = '0%d' % (i + 1)
        spaced(d, (cx - width(num, fn, 4) / 2, 860), num, fn, GOLD + (255,), spacing=4)
        d.rectangle([cx - 30, 897, cx + 30, 900], fill=GOLD)
        spaced(d, (cx - width(words[i], fw, 5) / 2, 915), words[i], fw, OFF + (255,), spacing=5)
        img.save(os.path.join(D, 'step%d.png' % (i + 1)))


def end_card():
    # 1: the real EFIC logo (cut out of its navy square)
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    # soft navy glow behind the logo so the gold ribbon never fights the lettering
    plate = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(plate).ellipse([W // 2 - 620, 150, W // 2 + 620, 760], fill=DEEP + (235,))
    img.alpha_composite(plate.filter(ImageFilter.GaussianBlur(90)))
    logo = Image.open(os.path.join(D, 'logo_cut.png'))
    lw = 820
    logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    x, y = (W - lw) // 2, 215
    shadow = Image.new('RGBA', logo.size, (0, 0, 0, 0))
    shadow.putalpha(logo.getchannel('A').point(lambda v: v * 0.55))
    sh.alpha_composite(shadow, (x + 3, y + 5))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(8)))
    img.alpha_composite(logo, (x, y))
    img.save(os.path.join(D, 'end1.png'))
    # 2: slogan
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    fs = font(SEMI, 46)
    t = 'Driving Efficacy and Effective Solutions.'
    spaced(d, ((W - width(t, fs, 2)) / 2, 670), t, fs, GOLD + (255,), spacing=2)
    img.save(os.path.join(D, 'end2.png'))
    # 3: contact
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    fc = font(SEMI, 34)
    t = 'eficc.blogspot.com     |     askeficc@gmail.com'
    spaced(d, ((W - width(t, fc, 1)) / 2, 800), t, fc, OFF + (255,), spacing=1)
    fk = font(SEMI, 24)
    t = 'BOOK AN APPOINTMENT   \u00b7   TRACK YOUR ORDER LIVE'
    spaced(d, ((W - width(t, fk, 3)) / 2, 862), t, fk, GOLD + (255,), spacing=3)
    img.save(os.path.join(D, 'end3.png'))


lower_third('lt_name.png', 'EFIC CONSULTANCY LTD', 'Quality  \u00b7  Logistics  \u00b7  Business Process Optimisation', 62)
lower_third('lt_quality.png', 'QUALITY MANAGEMENT', 'ISO Compliance   \u00b7   Certification')
lower_third('lt_logistics.png', 'LOGISTICS', 'Supplier Audits   \u00b7   Risk Management   \u00b7   Supply Chain Optimisation   \u00b7   Trade Facilitation')
lower_third('lt_bpo.png', 'BUSINESS PROCESS OPTIMISATION', 'Project Management   \u00b7   Process Mapping')
lower_third('lt_book.png', 'BOOK ONLINE. TRACK LIVE.', 'Appointments and order tracking at eficc.blogspot.com')
steps()
end_card()
print('ok')
