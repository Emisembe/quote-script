#!/usr/bin/env python3
"""The "Your own advisory team" slide on its own, to import into decks that are already in Google Slides.
    python3 build_advice_slides_pptx.py <screenshot folder> <out folder>
<screenshot folder> holds md-report-en-c.png, md-report-de-c.png, md-report-fr-c.png
(from afrokauf-market-data/tests/make_screens.js).
Writes "AfroKauf advisory slide (English|Deutsch|Français).pptx" with two slides each:
  1. the vision-deck version (goes after "Four reasons this pays off for every member")
  2. the pitch v2 version (goes after "19 € a month is about 63 cents a day")
In Google Slides: open the deck, Insert > Import slides, pick the file, tick the slide you need.
The slide has no page number, because the decks number their slides as fixed text.
New builds of build_vision_deck_pptx.py and build_pitch_v2_pptx.py already contain the slide.
"""
import pathlib
import sys

from pptx import Presentation

HERE = pathlib.Path(__file__).parent
SHOTS, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(HERE))


def load(name, argv):
    """Run a deck builder without its final build loop and return its functions and slides."""
    src = (HERE / name).read_text(encoding='utf-8')
    src = src[:src.index('\nSTRIPE = stripe(')]
    saved, sys.argv = sys.argv, argv
    ns = {'__file__': str(HERE / name), '__name__': 'deck'}
    exec(compile(src, name, 'exec'), ns)
    sys.argv = saved
    return ns


V = load('build_vision_deck_pptx.py', ['x', str(SHOTS), str(OUT)])
P = load('build_pitch_v2_pptx.py', ['x', str(SHOTS), str(OUT)])
V['STRIPE'] = P['STRIPE'] = V['stripe'](OUT / '_stripe.png')
VSPEC = [s for s in V['SLIDES'] if s['en'].get('eyebrow') == 'Your own advisory team'][0]
PSPEC = [s for s in P['SLIDES'] if s['id'] == 'advice'][0]
NAMES = {'en': 'English', 'de': 'Deutsch', 'fr': 'Français'}

for lang in ('en', 'de', 'fr'):
    prs = Presentation()
    prs.slide_width, prs.slide_height = V['px'](1920), V['px'](1080)
    # 1. vision deck
    s = dict(VSPEC[lang]); s['cols'] = VSPEC['cols']
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    V['bg'](slide, 'cream')
    V['LAYOUTS'][VSPEC['layout']](slide, s)
    V['foot'](slide, '')
    V['notes'](slide, s['notes'])
    # 2. pitch v2
    s = dict(PSPEC[lang])
    s['pics'] = [(p[0], p[1], P['CAPTIONS'][lang].get(p[2], p[2])) for p in PSPEC.get('pics_' + lang, PSPEC['pics'])]
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    P['bg'](slide, 'cream')
    P['LAYOUTS'][PSPEC['layout']](slide, s, '')
    P['foot'](slide, '')
    P['notes'](slide, s['notes'])
    prs.core_properties.title = 'AfroKauf advisory slide (%s)' % NAMES[lang]
    out = OUT / ('AfroKauf advisory slide (%s).pptx' % NAMES[lang])
    prs.save(out)
    print(out)
V['STRIPE'].unlink()
