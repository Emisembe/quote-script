#!/usr/bin/env python3
"""The Unity Principles as a document (charter + pledge to sign), .docx → Google Doc.
    python3 build_unity_charter_docx.py <out.docx> <en|de|fr> [logo.png]
Same text as the deck (unity_principles_text.py), plus "in daily life", the questions, how the principles change, and the pledge."""
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
_guide = (HERE.parent / 'guide' / 'build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_guide.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))
sys.path.insert(0, str(HERE))
from unity_principles_text import CHARTER, PRINCIPLES, SLIDES, UI  # noqa: E402

OUT, LANG = pathlib.Path(sys.argv[1]), sys.argv[2]
LOGO = pathlib.Path(sys.argv[3]) if len(sys.argv) > 3 else None
T, U = CHARTER[LANG], UI[LANG]
S = {s['layout']: s.get(LANG) for s in SLIDES}
Q = {'en': '“%s”', 'de': '„%s“', 'fr': '« %s »'}[LANG]


def lead(label, text):
    p = doc.add_paragraph()
    r = p.add_run(label + ': ')
    r.bold = True
    r.font.color.rgb = CLAY
    p.add_run(text)
    return p


if LOGO and LOGO.exists():
    doc.add_picture(str(LOGO), width=Cm(6))
doc.add_heading(T['title'], level=0)
p = doc.add_paragraph()
r = p.add_run(T['status'])
r.italic = True
r.font.color.rgb = CLAY
for t in T['intro']:
    para(t)

h1(T['overview'])
table(list(T['col']), [[str(i), p_[LANG]['name'], p_[LANG]['short']] for i, p_ in enumerate(PRINCIPLES, 1)], [1.4, 5.6, 9.6])
para(T['groups'])

h1(T['detail'])
for i, p_ in enumerate(PRINCIPLES, 1):
    d = p_[LANG]
    h2('%d. %s' % (i, d['name']))
    p = doc.add_paragraph()
    r = p.add_run(d['short'])
    r.bold = True
    r.font.color.rgb = GREEN
    lead(U['meaning'], d['meaning'] + ' ' + d['talk'])
    lead(U['why'], d['why'])
    lead(U['daily'], d['daily'])
    p = lead(U['real'], '')
    bullets(d['real'])
    saying = Q % d['quote'] + (' – ' + d['trans'] if d['trans'] else '') + ' (' + d['origin'] + ')'
    p = doc.add_paragraph()
    r = p.add_run(saying)
    r.italic = True
    lead(T['question'], d['question'])

h1(T['life'])
steps(['%s – %s' % (t, b) for t, b in S['steps']['steps']])
h1(T['broken'])
steps(['%s – %s' % (t.split('  ', 1)[-1], b) for t, b in S['broken']['stages']])
para(S['broken']['band'])
h1(T['founder'])
bullets(['%s – %s' % (t, b) for t, b in S['founder']['points']])
p = doc.add_paragraph()
r = p.add_run(Q % S['founder']['quote'] + ' – ' + S['founder']['subtitle'])
r.bold = True
r.font.color.rgb = GREEN
h1(T['change'])
bullets(T['change_text'])
p = doc.add_paragraph()
r = p.add_run(Q % S['motto']['motto'] + ' (' + S['motto']['origin'] + ')')
r.italic = True

doc.add_page_break()
h1(T['pledge'])
para(T['pledge_text'])
doc.add_paragraph()
tb = doc.add_table(rows=len(T['sign']), cols=2)
tb.style = 'Table Grid'
for row, lab in zip(tb.rows, T['sign']):
    row.cells[0].text = lab
    row.cells[0].paragraphs[0].runs[0].bold = True
    row.cells[0].width, row.cells[1].width = Cm(4), Cm(12.5)
    row.height = Cm(1.2)
fix_numbering()
for s in doc.sections:
    s.footer.paragraphs[0].text = T['footer']
doc.save(OUT)
print('saved', OUT)
