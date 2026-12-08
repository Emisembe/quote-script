#!/usr/bin/env python3
"""Speaker script for the Unity Principles deck: every slide with its picture and the full script from the speaker notes.
    python3 build_unity_script_docx.py <deck.pptx> <folder with slide pictures <prefix>-NN.jpg> <prefix> <out.docx> <en|de|fr>
[CLICK] / [KLICK] / [CLIC] is printed in gold, so you see at a glance when to click."""
import pathlib
import re
import sys

from docx import Document
from docx.enum.text import WD_COLOR_INDEX
from docx.shared import Cm, Pt, RGBColor
from pptx import Presentation

deck, pics, prefix, out, lang = sys.argv[1:6]
GREEN, CLAY = RGBColor(0x0E, 0x4D, 0x3A), RGBColor(0xC4, 0x55, 0x2D)
T = {
    'en': ('Our Unity Principles – speaker script',
           ['Every slide with its picture and what to say. The same text is in the speaker notes of the deck '
            '(PowerPoint: Presenter View; Google Slides: Present › Presenter view, or View › Show speaker notes).',
            'CLICK means: click once (or press the arrow key) – the next part of the slide appears. Each slide starts with only its heading; '
            'the content comes in step by step while you speak.',
            'Time: about 35–40 minutes with the questions. Short version (about 20 minutes): skip the “In daily life” examples and the questions.'],
           'Slide'),
    'de': ('Unsere Einheitsprinzipien – Sprechertext',
           ['Jede Folie mit Bild und dem, was Sie sagen. Derselbe Text steht in den Sprechernotizen der Präsentation '
            '(PowerPoint: Referentenansicht; Google Präsentationen: Präsentieren › Vortragsansicht oder Ansicht › Vortragsnotizen anzeigen).',
            'KLICK heißt: einmal klicken (oder Pfeiltaste) – der nächste Teil der Folie erscheint. Jede Folie beginnt nur mit der Überschrift; '
            'der Inhalt kommt Schritt für Schritt, während Sie sprechen.',
            'Zeit: etwa 35–40 Minuten mit den Fragen. Kurzfassung (etwa 20 Minuten): die Beispiele „Im Alltag“ und die Fragen weglassen.'],
           'Folie'),
    'fr': ('Nos principes d’unité – texte de l’orateur',
           ['Chaque diapositive avec son image et ce qu’il faut dire. Le même texte se trouve dans les notes de l’orateur '
            '(PowerPoint : Mode Présentateur ; Google Slides : Présenter › Mode Présentateur, ou Affichage › Afficher les notes de l’orateur).',
            'CLIC veut dire : cliquer une fois (ou flèche du clavier) – la partie suivante de la diapositive apparaît. Chaque diapositive commence seulement avec son titre ; '
            'le contenu arrive pas à pas pendant que vous parlez.',
            'Durée : environ 35 à 40 minutes avec les questions. Version courte (environ 20 minutes) : sauter les exemples « Au quotidien » et les questions.'],
           'Diapositive')}[lang]

doc = Document()
sec = doc.sections[0]
sec.left_margin = sec.right_margin = Cm(2)
sec.top_margin = sec.bottom_margin = Cm(1.8)
st = doc.styles['Normal']
st.font.name = 'Arial'
st.font.size = Pt(11)
h = doc.add_heading(T[0], level=0)
for r in h.runs:
    r.font.color.rgb = GREEN
for t in T[1]:
    doc.add_paragraph(t)

LABEL = re.compile(r'^(\[(?:CLICK|KLICK|CLIC)\]\s*)?([A-ZÄÖÜÉÈÀÇÊÎÔ’\' ]{3,}\s?:)?\s*(.*)$', re.S)
prs = Presentation(deck)
for n, slide in enumerate(prs.slides, 1):
    title = next((s.text_frame.text for s in slide.shapes if s.name == 'Title'), '')
    if n > 1:
        doc.add_page_break()
    hh = doc.add_heading('%s %d – %s' % (T[2], n, title.replace('\n', ' ')), level=1)
    for r in hh.runs:
        r.font.color.rgb = GREEN
    pic = pathlib.Path(pics) / ('%s-%02d.jpg' % (prefix, n))
    if pic.exists():
        doc.add_picture(str(pic), width=Cm(14))
    for block in slide.notes_slide.notes_text_frame.text.split('\n\n'):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        click, lab, rest = LABEL.match(block.strip()).groups()
        if click:
            r = p.add_run(click.strip() + ' ')
            r.bold = True
            r.font.highlight_color = WD_COLOR_INDEX.YELLOW
        if lab:
            r = p.add_run(lab + ' ')
            r.bold = True
            r.font.color.rgb = CLAY
        r = p.add_run(rest)
        if rest.startswith('('):
            r.italic = True
doc.save(out)
print('saved', out)
