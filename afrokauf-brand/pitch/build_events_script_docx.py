#!/usr/bin/env python3
"""Speaker script for the organiser deck (Sell your tickets): every slide with its picture and the full script from the speaker notes.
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
    'en': ('Sell your tickets with AfroKauf – speaker script',
           ['Every slide with its picture and what to say. The same text is in the speaker notes of the deck '
            '(PowerPoint: Presenter View; Google Slides: Present › Presenter view, or View › Show speaker notes).',
            'CLICK means: click once (or press the arrow key) – the next part of the slide appears.',
            'Time: about 10–12 minutes, then questions. Have the “Sell tickets” page open on your phone to show it live, '
            'and the organiser agreement in their language ready to send.'],
           'Slide'),
    'de': ('Tickets verkaufen mit AfroKauf – Sprechertext',
           ['Jede Folie mit Bild und dem, was Sie sagen. Derselbe Text steht in den Sprechernotizen der Präsentation '
            '(PowerPoint: Referentenansicht; Google Präsentationen: Präsentieren › Vortragsansicht oder Ansicht › Vortragsnotizen anzeigen).',
            'KLICK heißt: einmal klicken (oder Pfeiltaste) – der nächste Teil der Folie erscheint.',
            'Zeit: etwa 10–12 Minuten, dann Fragen. Halten Sie die Seite „Tickets verkaufen“ auf dem Handy offen, um sie live zu zeigen, '
            'und die Vereinbarung für Veranstalter in der Sprache des Gegenübers zum Senden bereit.'],
           'Folie'),
    'fr': ('Vendez vos billets avec AfroKauf – texte de l’orateur',
           ['Chaque diapositive avec son image et ce qu’il faut dire. Le même texte se trouve dans les notes de l’orateur '
            '(PowerPoint : Mode Présentateur ; Google Slides : Présenter › Mode Présentateur, ou Affichage › Afficher les notes de l’orateur).',
            'CLIC veut dire : cliquer une fois (ou flèche du clavier) – la partie suivante de la diapositive apparaît.',
            'Durée : environ 10 à 12 minutes, puis les questions. Gardez la page « Vendre des billets » ouverte sur votre téléphone pour la montrer en direct, '
            'et l’accord organisateur dans la langue de votre interlocuteur prêt à envoyer.'],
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
