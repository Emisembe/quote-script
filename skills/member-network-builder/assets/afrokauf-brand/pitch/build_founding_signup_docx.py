#!/usr/bin/env python3
"""Printable one-page 'Founding circle – sign-up' sheet (EN/DE/FR) to hand out after the vision pitch.
It asks for the level of taking part, the three products to buy together and the biggest problems.
    python3 build_founding_signup_docx.py <out folder> <logo png> "<contact line>"
"""
import pathlib
import sys

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT, LOGO = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
CONTACT = sys.argv[3] if len(sys.argv) > 3 else '[contact]'
GREEN, CLAY, SOFT = RGBColor(0x0E, 0x4D, 0x3A), RGBColor(0xC4, 0x55, 0x2D), RGBColor(0x4A, 0x4F, 0x49)

T = {
 'en': dict(file='AfroKauf - Founding circle sign-up sheet (English).docx', title='Founding circle – sign-up',
   intro='Thank you for listening. Fill in what you like – every part is voluntary.',
   fields=['Your name', 'Shop name', 'City', 'Phone / WhatsApp', 'Email'],
   level_h='Your level (tick one or more)',
   levels=['1 Listen in (WhatsApp community, live show)', '2 Be found (free shop page)', '3 Have your say (founding circle meeting)',
           '4 Test with us (pilot shop)', '5 Shape the rules (working group)'],
   prod_h='Three products you would like to buy together with other shops',
   prod_cols=['Product (and size)', 'About how much per month?', 'What you pay today (optional)'],
   prob_h='Your three biggest problems in the shop', q_h='Questions you want answered at the founding circle meeting',
   consent='I agree that AfroKauf stores these details to contact me about the founding circle. Prices are used only anonymously for joint buying and are never shown to other shops. I can withdraw at any time.',
   sign='Date and signature'),
 'de': dict(file='AfroKauf - Gründungskreis Anmeldebogen (Deutsch).docx', title='Gründungskreis – Anmeldung',
   intro='Danke fürs Zuhören. Füllen Sie aus, was Sie möchten – jeder Teil ist freiwillig.',
   fields=['Ihr Name', 'Name des Shops', 'Stadt', 'Telefon / WhatsApp', 'E-Mail'],
   level_h='Ihre Stufe (eine oder mehrere ankreuzen)',
   levels=['1 Zuhören (WhatsApp-Community, Live-Show)', '2 Gefunden werden (kostenlose Shop-Seite)', '3 Mitreden (Treffen des Gründungskreises)',
           '4 Mit uns testen (Pilot-Shop)', '5 Regeln gestalten (Arbeitsgruppe)'],
   prod_h='Drei Produkte, die Sie gern gemeinsam mit anderen Shops einkaufen würden',
   prod_cols=['Produkt (und Größe)', 'Etwa wie viel pro Monat?', 'Was Sie heute zahlen (freiwillig)'],
   prob_h='Ihre drei größten Probleme im Laden', q_h='Fragen, die beim Treffen des Gründungskreises beantwortet werden sollen',
   consent='Ich bin einverstanden, dass AfroKauf diese Angaben speichert, um mich zum Gründungskreis zu kontaktieren. Preise werden nur anonym für den gemeinsamen Einkauf genutzt und nie anderen Shops gezeigt. Ich kann jederzeit widerrufen.',
   sign='Datum und Unterschrift'),
 'fr': dict(file='AfroKauf - Fiche d’inscription cercle des fondateurs (Français).docx', title='Cercle des fondateurs – inscription',
   intro='Merci de votre écoute. Remplissez ce que vous voulez – chaque partie est volontaire.',
   fields=['Votre nom', 'Nom de la boutique', 'Ville', 'Téléphone / WhatsApp', 'E-mail'],
   level_h='Votre niveau (cochez un ou plusieurs)',
   levels=['1 Écouter (communauté WhatsApp, émission en direct)', '2 Être trouvé (page gratuite)', '3 Donner votre avis (rencontre du cercle des fondateurs)',
           '4 Tester avec nous (boutique pilote)', '5 Écrire les règles (groupe de travail)'],
   prod_h='Trois produits que vous aimeriez acheter avec d’autres boutiques',
   prod_cols=['Produit (et format)', 'Environ combien par mois ?', 'Ce que vous payez aujourd’hui (facultatif)'],
   prob_h='Vos trois plus grands problèmes en boutique', q_h='Questions auxquelles vous voulez une réponse lors de la rencontre',
   consent='J’accepte qu’AfroKauf enregistre ces informations pour me contacter au sujet du cercle des fondateurs. Les prix ne sont utilisés que de façon anonyme pour les achats groupés et ne sont jamais montrés aux autres boutiques. Je peux retirer mon accord à tout moment.',
   sign='Date et signature'),
}


def borders(table, color='C9BFA9'):
    tbl = table._tbl
    pr = tbl.tblPr
    b = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + edge)
        for k, v in (('w:val', 'single'), ('w:sz', '6'), ('w:space', '0'), ('w:color', color)):
            e.set(qn(k), v)
        b.append(e)
    pr.append(b)


def p(doc, text='', size=10, bold=False, color=None, after=3, before=0):
    para = doc.add_paragraph()
    para.paragraph_format.space_after = Pt(after)
    para.paragraph_format.space_before = Pt(before)
    if text:
        r = para.add_run(text)
        r.font.size = Pt(size)
        r.bold = bold
        if color:
            r.font.color.rgb = color
    return para


def grid(doc, rows, widths, header=None, height=0.75):
    t = doc.add_table(rows=0, cols=len(widths))
    t.alignment = WD_TABLE_ALIGNMENT.LEFT
    t.autofit = False
    for col, w in zip(t.columns, widths):
        col.width = Cm(w)
    if header:
        cells = t.add_row().cells
        for c, h, w in zip(cells, header, widths):
            c.width = Cm(w)
            r = c.paragraphs[0].add_run(h)
            r.font.size = Pt(8.5)
            r.bold = True
            r.font.color.rgb = SOFT
    for row in rows:
        tr = t.add_row()
        tr.height = Cm(height)
        for c, val, w in zip(tr.cells, row, widths):
            c.width = Cm(w)
            r = c.paragraphs[0].add_run(val)
            r.font.size = Pt(9.5)
    borders(t)
    return t


for lang, t in T.items():
    doc = Document()
    sec = doc.sections[0]
    sec.left_margin = sec.right_margin = Cm(1.8)
    sec.top_margin = sec.bottom_margin = Cm(1.2)
    doc.styles['Normal'].font.name = 'Arial'
    doc.styles['Normal'].font.size = Pt(10)
    doc.add_picture(str(LOGO), width=Cm(5.2))
    p(doc, t['title'], 18, True, GREEN, after=2, before=4)
    p(doc, t['intro'], 10, False, SOFT, after=6)
    grid(doc, [[f, ''] for f in t['fields']], [4.5, 12.9], height=0.8)
    p(doc, t['level_h'], 10, True, CLAY, after=2, before=8)
    for lv in t['levels']:
        p(doc, '☐  ' + lv, 10, after=1)
    p(doc, t['prod_h'], 10, True, CLAY, after=2, before=8)
    grid(doc, [['1', '', ''], ['2', '', ''], ['3', '', '']], [7.6, 4.9, 4.9], header=t['prod_cols'], height=0.85)
    p(doc, t['prob_h'], 10, True, CLAY, after=2, before=8)
    grid(doc, [['1'], ['2'], ['3']], [17.4], height=0.8)
    p(doc, t['q_h'], 10, True, CLAY, after=2, before=8)
    grid(doc, [[''], ['']], [17.4], height=0.8)
    p(doc, '☐  ' + t['consent'], 8.5, False, SOFT, after=4, before=8)
    p(doc, t['sign'] + ':  ______________________________________________', 10, after=6, before=6)
    p(doc, 'AfroKauf Verbund · ' + CONTACT, 9, True, GREEN)
    doc.save(OUT / t['file'])
    print('saved', OUT / t['file'])
