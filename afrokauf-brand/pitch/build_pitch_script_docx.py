#!/usr/bin/env python3
"""Speaker script for the AfroKauf pitch v2: one block per slide with the slide picture and its full script.
    python3 build_pitch_script_docx.py <deck.pptx> <folder with slide pictures <prefix>-NN.jpg> <prefix> <out.docx> <en|de|fr> [title]
The script is read from the deck's speaker notes, so it always matches the deck."""
import pathlib
import re
import sys

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.shared import Cm, Pt, RGBColor
from pptx import Presentation

deck, pics, prefix, out, lang = sys.argv[1:6]
GREEN, CLAY = RGBColor(0x0E, 0x4D, 0x3A), RGBColor(0xC4, 0x55, 0x2D)
T = {'en': ('AfroKauf Pitch v2 – speaker script', 'Every slide with its picture and what to say. The same text is in the speaker notes of the deck '
            '(Google Slides: View › Show speaker notes; when presenting: Presenter view). Words in [brackets] are yours to fill in. '
            'Speak slowly; about 1–1.5 minutes per slide, 25–30 minutes in total.', 'Slide'),
     'de': ('AfroKauf Pitch v2 – Sprechertext', 'Jede Folie mit Bild und dem, was Sie sagen. Derselbe Text steht in den Sprechernotizen der Präsentation '
            '(Google Präsentationen: Ansicht › Vortragsnotizen anzeigen; beim Vortrag: Referentenansicht). Wörter in [Klammern] füllen Sie selbst aus. '
            'Langsam sprechen; etwa 1–1,5 Minuten pro Folie, insgesamt 25–30 Minuten.', 'Folie'),
     'fr': ('AfroKauf Pitch v2 – texte de l’orateur', 'Chaque diapositive avec son image et ce qu’il faut dire. Le même texte se trouve dans les notes de l’orateur '
            '(Google Slides : Affichage › Afficher les notes de l’orateur ; pendant la présentation : Mode Présentateur). Les mots entre [crochets] sont à compléter. '
            'Parlez lentement ; environ 1 à 1,5 minute par diapositive, 25 à 30 minutes au total.', 'Diapositive')}[lang]

doc = Document()
sec = doc.sections[0]
sec.orientation = WD_ORIENT.PORTRAIT
sec.left_margin = sec.right_margin = Cm(2)
sec.top_margin = sec.bottom_margin = Cm(1.8)
st = doc.styles['Normal']
st.font.name = 'Arial'
st.font.size = Pt(11)
h = doc.add_heading(sys.argv[6] if len(sys.argv) > 6 else T[0], level=0)   # optional title, e.g. for the vision deck
for r in h.runs:
    r.font.color.rgb = GREEN
doc.add_paragraph(T[1])

prs = Presentation(deck)
for n, slide in enumerate(prs.slides, 1):
    texts = [s.text_frame.text for s in slide.shapes if s.has_text_frame and s.text_frame.text.strip()]
    title = next((t for t in texts if not t.isupper() and len(t) > 6 and 'AfroKauf Verbund' != t.strip()), texts[0] if texts else '')
    if n > 1:
        doc.add_page_break()
    hh = doc.add_heading('%s %d – %s' % (T[2], n, title.split('\n')[0]), level=1)
    for r in hh.runs:
        r.font.color.rgb = GREEN
    pic = pathlib.Path(pics) / ('%s-%02d.jpg' % (prefix, n))
    if pic.exists():
        doc.add_picture(str(pic), width=Cm(15))
    for block in slide.notes_slide.notes_text_frame.text.split('\n\n'):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        m = re.match(r'^([A-ZÄÖÜÉÈÀÇÊ][A-ZÄÖÜÉÈÀÇÊ’\' ]+:)\s*(.*)$', block.strip(), re.S)
        if m:
            r = p.add_run(m.group(1) + ' ')
            r.bold = True
            r.font.color.rgb = CLAY
            p.add_run(m.group(2))
        else:
            p.add_run(block.strip())
doc.save(out)
print('saved', out)
