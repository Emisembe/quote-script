#!/usr/bin/env python3
"""Build the organiser agreement as .docx (one per language) from EV_AGREEMENT in afroshop-directory/signup/Events.gs.
    python3 build_events_agreement_docx.py <out folder>
Writes "AfroKauf - Organiser agreement (English|Deutsch|Français).docx". The text is the same one organisers accept on the form."""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
HELPERS = _here.split('# ====================================================================== CONTENT')[0]
gs = (ROOT / 'afroshop-directory/signup/Events.gs').read_text(encoding='utf-8')
AGR = json.loads(re.search(r'/\*AGREEMENT-START\*/\s*var EV_AGREEMENT = (\{.*?\});\s*/\*AGREEMENT-END\*/', gs, re.S).group(1))
VERSION = re.search(r"'Events: organiser agreement version', '([^']+)'", (ROOT / 'afroshop-directory/signup/Code.gs').read_text(encoding='utf-8'))
VERSION = VERSION.group(1) if VERSION else '2026-12'
OUT = pathlib.Path(sys.argv[1])

WORDS = {
    'English': {'ver': 'Version', 'online': 'Organisers accept this agreement with a tick on the “Sell tickets” form and receive it as a PDF. '
                'For an agreement on paper, both sides sign below.', 'org': 'Organiser (name, address)', 'ak': 'AfroKauf Verbund',
                'place': 'Place, date', 'sig': 'Signature', 'rate': 'Agreed rate', 'rate_txt': '☐ 5 % (founding organiser)   ☐ 8 % (standard)   — at least 0,50 € per paid ticket'},
    'Deutsch': {'ver': 'Version', 'online': 'Veranstalter akzeptieren diese Vereinbarung mit einem Häkchen im Formular „Tickets verkaufen“ und erhalten sie als PDF. '
                'Für eine Vereinbarung auf Papier unterschreiben beide Seiten unten.', 'org': 'Veranstalter (Name, Adresse)', 'ak': 'AfroKauf Verbund',
                'place': 'Ort, Datum', 'sig': 'Unterschrift', 'rate': 'Vereinbarter Satz', 'rate_txt': '☐ 5 % (Gründungs-Veranstalter)   ☐ 8 % (Standard)   — mindestens 0,50 € pro bezahltem Ticket'},
    'Français': {'ver': 'Version', 'online': 'Les organisateurs acceptent cet accord en cochant une case dans le formulaire « Vendre des billets » et le reçoivent en PDF. '
                 'Pour un accord sur papier, les deux parties signent ci-dessous.', 'org': 'Organisateur (nom, adresse)', 'ak': 'AfroKauf Verbund',
                 'place': 'Lieu, date', 'sig': 'Signature', 'rate': 'Taux convenu', 'rate_txt': '☐ 5 % (organisateur fondateur)   ☐ 8 % (standard)   — au moins 0,50 € par billet payé'},
}

for lang, A in AGR.items():
    g = {'__name__': 'agr'}
    exec(compile(HELPERS, 'build_guide_docx.py', 'exec'), g)
    doc, para, h1, table = g['doc'], g['para'], g['h1'], g['table']
    W = WORDS[lang]
    doc.add_heading(A['title'], level=0)
    para(W['ver'] + ' ' + VERSION, bold_lead='')
    para(A['intro'])
    for title, text in A['sections']:
        doc.add_heading(title, level=2)
        para(text)
    h1(W['sig'])
    para(W['online'])
    para(W['rate_txt'], bold_lead=W['rate'] + ': ')
    table([W['org'], W['ak']], [['\n\n\n', '\n\n\n'], [W['place'] + ':\n\n', W['place'] + ':\n\n'], [W['sig'] + ':\n\n\n', W['sig'] + ':\n\n\n']], widths=[8.25, 8.25])
    g['fix_numbering']()
    p = OUT / ('AfroKauf - Organiser agreement (%s).docx' % lang)
    doc.save(p)
    print('saved', p)
