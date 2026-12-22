#!/usr/bin/env python3
"""Speaker script for the AfroKauf online launch: run-of-show, checklist, then every slide with its picture and what to say.
    python3 build_launch_script_docx.py <deck.pptx> <folder with slide pictures <prefix>-NN.jpg> <prefix> <out.docx>
[CLICK] is highlighted, so you see at a glance when to click. Text in (brackets) is a stage direction, not to be read out."""
import pathlib
import re
import sys

from docx import Document
from docx.enum.text import WD_COLOR_INDEX
from docx.shared import Cm, Pt, RGBColor
from pptx import Presentation

deck, pics, prefix, out = sys.argv[1:5]
GREEN, CLAY = RGBColor(0x0E, 0x4D, 0x3A), RGBColor(0xC4, 0x55, 0x2D)

doc = Document()
sec = doc.sections[0]
sec.left_margin = sec.right_margin = Cm(2)
sec.top_margin = sec.bottom_margin = Cm(1.8)
st = doc.styles['Normal']
st.font.name = 'Arial'
st.font.size = Pt(11)


def h(text, level):
    x = doc.add_heading(text, level=level)
    for r in x.runs:
        r.font.color.rgb = GREEN


h('AfroKauf online launch – speaker script', 0)
for t in ['Every slide with its picture and what to say. The same text is in the speaker notes of the deck '
          '(Google Slides: Slideshow › Presenter view; PowerPoint: Presenter View).',
          'CLICK means: click once (or press the arrow key) – the next part of the slide appears. Each slide starts with its heading only; '
          'the content comes in step by step while you speak. Text in (brackets) tells you what to do – do not read it out.',
          'Time: about 35 minutes of talk, then 10–15 minutes of questions. A free Google account ends group calls after 60 minutes – start on time.']:
    doc.add_paragraph(t)

h('Running order', 1)
tbl = doc.add_table(rows=1, cols=3)
tbl.style = 'Light Grid Accent 1'
for c, t in zip(tbl.rows[0].cells, ('Minutes', 'Slides', 'What happens')):
    c.text = t
for row in [('0–3', '1–2', 'Welcome, cities in the chat, the three rules'),
            ('3–10', '3–6', 'Where we stand, what is changing, who owns the shelf, the Edeka story'),
            ('10–15', '7–9', 'Our market in official figures, your city, the three steps'),
            ('15–27', '10–18', 'What members get: screens, advisory team, buying together, more help, culture'),
            ('27–33', '19–22', 'What stays yours, fair rules, who I am, what it costs'),
            ('33–36', '23–25', 'Why now, choose your level, the invitation'),
            ('36–50', '25', 'Questions from the chat – answer all of them')]:
    cells = tbl.add_row().cells
    for c, t in zip(cells, row):
        c.text = t

h('Checklist', 1)
for t in ['A week before: test run with 2–3 friends on Google Meet – share the slides in presenter view, check sound and light.',
          'Put your sign-up QR code on slide 25 (the dashed box) and your phone and email in the last line.',
          'One helper: lets people in, watches the chat, collects the cities and questions, posts the links.',
          'Start recording when you begin (Meet: Activities › Recording, if your account has it; otherwise record the screen).',
          'Light in front of you, camera at eye level, quiet room, phone on silent.',
          'After the call: thank-you message with the recording, the slides as PDF and the sign-up link – the same evening.']:
    doc.add_paragraph(t, style='List Bullet')

LABEL = re.compile(r'^(\[CLICK\]\s*)?(.*)$', re.S)
prs = Presentation(deck)
for n, slide in enumerate(prs.slides, 1):
    doc.add_page_break()
    title = next((s.text_frame.text for s in slide.shapes if s.name == 'Title'), '')
    h('Slide %d%s' % (n, (' – ' + title.replace('\n', ' ')) if title else ''), 1)
    pic = pathlib.Path(pics) / ('%s-%02d.jpg' % (prefix, n))
    if pic.exists():
        doc.add_picture(str(pic), width=Cm(13))
    for block in slide.notes_slide.notes_text_frame.text.split('\n\n'):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        click, rest = LABEL.match(block.strip()).groups()
        if click:
            r = p.add_run('CLICK ')
            r.bold = True
            r.font.highlight_color = WD_COLOR_INDEX.YELLOW
        # stage directions in brackets: italic, clay
        for part in re.split(r'(\([^)]*\))', rest):
            if not part:
                continue
            r = p.add_run(part)
            if part.startswith('('):
                r.italic = True
                r.font.color.rgb = CLAY
doc.save(out)
print('saved', out)
