#!/usr/bin/env python3
"""One-page founder profile (EN/DE/FR) to hand over after the vision pitch.
    python3 build_founder_profile_docx.py <out folder> "<contact line>"
Facts only from his verified CV notes (no birth date, no residence status, no language levels).
The contact line (email · phone) is passed in, so it is not stored in the repository."""
import pathlib
import sys

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.shared import Cm, Pt, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

OUT = pathlib.Path(sys.argv[1])
CONTACT = sys.argv[2] if len(sys.argv) > 2 else '[email] · [phone]'
PHOTO = pathlib.Path(sys.argv[3]) if len(sys.argv) > 3 else None   # portrait photo, kept outside the repository
GREEN, GOLD, CLAY, SOFT = RGBColor(0x0E, 0x4D, 0x3A), RGBColor(0xE9, 0xA2, 0x3B), RGBColor(0xC4, 0x55, 0x2D), RGBColor(0x4A, 0x4F, 0x49)

T = {
 'en': dict(file='AfroKauf - Founder profile - Murdock Emisembe (English).docx',
   role='Founder, AfroKauf Verbund', tag='Kenya-born · living and working in Germany · quality, logistics and digital tools',
   summary='I bring together three things AfroKauf needs: I know our community, I know how warehouses and quality systems work in German retail logistics, and I build digital tools myself. My goal is a network that African shop owners own together – from shared marketing to a cooperative, a shared warehouse and our own brand.',
   bring_h='What I bring to AfroKauf',
   bring=[('Warehouse know-how:', 'cross-dock, loading, damage prevention and audits at Wayfair Germany – the basis for our shared warehouse.'),
          ('Quality and trust:', 'ISO 9001 documentation, audits, process descriptions – the basis for an own brand customers can trust.'),
          ('Cooperative thinking:', 'studied finance at the Co-operative University College of Kenya; Master in Labour Policies and Globalisation.'),
          ('Digital tools:', 'the AfroKauf website, sign-up, shop tools and app are my own work (Google Sheets, Apps Script).')],
   exp_h='Experience',
   exp=[('08/2025 – 10/2025', 'Quality and Certification Officer, Grünstoff Kunststoff-Recycling GmbH, Frankfurt', 'ISO 9001 documentation, process descriptions, training documentation.'),
        ('10/2022 – 08/2025', 'Quality and Compliance Consultant (self-employed), Efic Consultancy', 'Documentation and quality processes for small companies.'),
        ('06/2021 – 10/2022', 'Warehouse Clerk → Quality Auditor, Wayfair Germany, Gießen', 'Promoted after six months; part of the team that cut cross-dock lead time by 30 %; audits, training documentation, data analysis.'),
        ('10/2020 – 01/2021', 'HR and Employee Relations Consultant, Grant Thornton Consulting, Kenya', 'HR administration, contracts, SAP data, HR audits.')],
   edu_h='Education and training',
   edu=['Master of Arts, Labour Policies and Globalisation – University of Kassel and HWR Berlin (2020)',
        'Bachelor in Finance – Co-operative University College of Kenya (2017)',
        'Quality Management Representative training – Bildungswerk der Hessischen Wirtschaft (2026)',
        'ISO 19011 auditing course – TÜV SÜD (2025)'],
   skills_h='Skills', skills='Google Sheets and Apps Script · SAP (HCM/ERP) · warehouse management systems · Microsoft Office · English and German',
   contact_h='Contact'),
 'de': dict(file='AfroKauf - Gründerprofil - Murdock Emisembe (Deutsch).docx',
   role='Gründer, AfroKauf Verbund', tag='Geboren in Kenia · lebt und arbeitet in Deutschland · Qualität, Logistik und digitale Werkzeuge',
   summary='Ich bringe drei Dinge zusammen, die AfroKauf braucht: Ich kenne unsere Community, ich weiß, wie Lager und Qualitätssysteme in der deutschen Handelslogistik funktionieren, und ich baue digitale Werkzeuge selbst. Mein Ziel ist ein Netzwerk, das afrikanischen Shop-Inhabern gemeinsam gehört – von gemeinsamer Werbung bis zu einer Genossenschaft, einem gemeinsamen Lager und einer eigenen Marke.',
   bring_h='Was ich in AfroKauf einbringe',
   bring=[('Lager-Know-how:', 'Cross-Dock, Verladung, Schadensvermeidung und Audits bei Wayfair Deutschland – die Basis für unser gemeinsames Lager.'),
          ('Qualität und Vertrauen:', 'Dokumentation nach ISO 9001, Audits, Prozessbeschreibungen – die Basis für eine Eigenmarke, der Kunden vertrauen.'),
          ('Genossenschaftliches Denken:', 'Finanzstudium am Co-operative University College of Kenya; Master in Labour Policies and Globalisation.'),
          ('Digitale Werkzeuge:', 'Website, Anmeldung, Shop-Werkzeuge und App von AfroKauf sind meine eigene Arbeit (Google Sheets, Apps Script).')],
   exp_h='Berufserfahrung',
   exp=[('08/2025 – 10/2025', 'Qualitäts- und Zertifizierungsbeauftragter, Grünstoff Kunststoff-Recycling GmbH, Frankfurt', 'Dokumentation nach ISO 9001, Prozessbeschreibungen, Schulungsdokumentation.'),
        ('10/2022 – 08/2025', 'Qualitäts- und Compliance-Berater (selbstständig), Efic Consultancy', 'Dokumentations- und Qualitätsprozesse für kleine Unternehmen.'),
        ('06/2021 – 10/2022', 'Warehouse Clerk → Qualitätsauditor, Wayfair Deutschland, Gießen', 'Beförderung nach sechs Monaten; Teil des Teams, das die Cross-Dock-Durchlaufzeit um 30 % senkte; Audits, Schulungsdokumentation, Datenauswertung.'),
        ('10/2020 – 01/2021', 'HR and Employee Relations Consultant, Grant Thornton Consulting, Kenia', 'Personalverwaltung, Verträge, SAP-Daten, HR-Audits.')],
   edu_h='Studium und Weiterbildung',
   edu=['Master of Arts, Labour Policies and Globalisation – Universität Kassel und HWR Berlin (2020)',
        'Bachelor in Finanzwesen – Co-operative University College of Kenya (2017)',
        'Weiterbildung Qualitätsmanagementbeauftragter – Bildungswerk der Hessischen Wirtschaft (2026)',
        'ISO 19011 Auditing – TÜV SÜD (2025)'],
   skills_h='Kenntnisse', skills='Google Sheets und Apps Script · SAP (HCM/ERP) · Lagerverwaltungssysteme · Microsoft Office · Englisch und Deutsch',
   contact_h='Kontakt'),
 'fr': dict(file='AfroKauf - Profil du fondateur - Murdock Emisembe (Français).docx',
   role='Fondateur, AfroKauf Verbund', tag='Né au Kenya · vit et travaille en Allemagne · qualité, logistique et outils numériques',
   summary='J’apporte trois choses dont AfroKauf a besoin : je connais notre communauté, je sais comment fonctionnent les entrepôts et les systèmes qualité dans la logistique du commerce allemand, et je construis moi-même des outils numériques. Mon objectif est un réseau qui appartient ensemble aux propriétaires de boutiques africaines – de la publicité commune à une coopérative, un entrepôt commun et notre propre marque.',
   bring_h='Ce que j’apporte à AfroKauf',
   bring=[('Savoir-faire en entrepôt :', 'cross-dock, chargement, prévention des dommages et audits chez Wayfair Allemagne – la base de notre entrepôt commun.'),
          ('Qualité et confiance :', 'documentation ISO 9001, audits, descriptions de processus – la base d’une marque propre digne de confiance.'),
          ('Esprit coopératif :', 'études de finance au Co-operative University College of Kenya ; master en politiques du travail et mondialisation.'),
          ('Outils numériques :', 'le site, l’inscription, les outils des boutiques et l’application d’AfroKauf sont mon propre travail (Google Sheets, Apps Script).')],
   exp_h='Expérience',
   exp=[('08/2025 – 10/2025', 'Responsable qualité et certification, Grünstoff Kunststoff-Recycling GmbH, Francfort', 'Documentation ISO 9001, descriptions de processus, documentation des formations.'),
        ('10/2022 – 08/2025', 'Consultant qualité et conformité (indépendant), Efic Consultancy', 'Processus de documentation et de qualité pour de petites entreprises.'),
        ('06/2021 – 10/2022', 'Magasinier → auditeur qualité, Wayfair Allemagne, Gießen', 'Promu après six mois ; membre de l’équipe qui a réduit le délai cross-dock de 30 % ; audits, documentation des formations, analyse de données.'),
        ('10/2020 – 01/2021', 'Consultant RH et relations sociales, Grant Thornton Consulting, Kenya', 'Administration du personnel, contrats, données SAP, audits RH.')],
   edu_h='Formation',
   edu=['Master of Arts, politiques du travail et mondialisation – Université de Kassel et HWR Berlin (2020)',
        'Licence en finance – Co-operative University College of Kenya (2017)',
        'Formation responsable du management de la qualité – Bildungswerk der Hessischen Wirtschaft (2026)',
        'Audit ISO 19011 – TÜV SÜD (2025)'],
   skills_h='Compétences', skills='Google Sheets et Apps Script · SAP (HCM/ERP) · systèmes de gestion d’entrepôt · Microsoft Office · anglais et allemand',
   contact_h='Contact'),
}


SCALE = 0.93   # one page in all three languages


def run(p, text, size=10, bold=False, color=None, italic=False):
    r = p.add_run(text)
    r.font.size = Pt(round(size * SCALE * 2) / 2)
    r.bold = bold
    r.italic = italic
    if color:
        r.font.color.rgb = color
    return r


def para(doc, after=3):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.space_before = Pt(0)
    return p


def heading(doc, text):
    p = para(doc, 2)
    p.paragraph_format.space_before = Pt(5)
    run(p, text.upper(), 9.5, True, CLAY)


def bar(doc):
    """thin gold line under the header"""
    p = para(doc, 4)
    pPr = p._p.get_or_add_pPr()
    b = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    for k, v in (('w:val', 'single'), ('w:sz', '12'), ('w:space', '1'), ('w:color', 'E9A23B')):
        bottom.set(qn(k), v)
    b.append(bottom)
    pPr.append(b)


for lang, t in T.items():
    doc = Document()
    sec = doc.sections[0]
    sec.left_margin = sec.right_margin = Cm(1.8)
    sec.top_margin = sec.bottom_margin = Cm(1.1)
    st = doc.styles['Normal']
    st.font.name = 'Arial'
    st.font.size = Pt(10)
    head = doc.add_table(rows=1, cols=2)
    head.autofit = False
    for col, wcm in zip(head.columns, (14.4, 3.0)):
        col.width = Cm(wcm)
    left, right = head.rows[0].cells
    for c, wcm in ((left, 14.4), (right, 3.0)):
        c.width = Cm(wcm)
    p = left.paragraphs[0]
    run(p, 'Murdock Emisembe', 22, True, GREEN)
    p = left.add_paragraph()
    run(p, t['role'], 12, True, GOLD)
    p = left.add_paragraph()
    run(p, t['tag'], 9.5, False, SOFT)
    if PHOTO and PHOTO.exists():
        right.paragraphs[0].add_run().add_picture(str(PHOTO), width=Cm(2.6))
    bar(doc)
    p = para(doc, 4)
    run(p, t['summary'], 10)
    heading(doc, t['bring_h'])
    for b, x in t['bring']:
        p = para(doc, 1)
        run(p, '■ ', 8, True, CLAY)
        run(p, b + ' ', 10, True)
        run(p, x, 10)
    heading(doc, t['exp_h'])
    tbl = doc.add_table(rows=0, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl.autofit = False
    for col, wcm in zip(tbl.columns, (3.4, 14.0)):
        col.width = Cm(wcm)
    for when, what, detail in t['exp']:
        cells = tbl.add_row().cells
        for c, wcm in zip(cells, (3.4, 14.0)):
            c.width = Cm(wcm)
            c.paragraphs[0].paragraph_format.space_after = Pt(0)
        run(cells[0].paragraphs[0], when, 9, False, SOFT)
        run(cells[1].paragraphs[0], what, 10, True)
        q = cells[1].add_paragraph()
        run(q, detail, 9.5, False, SOFT)
    heading(doc, t['edu_h'])
    for e in t['edu']:
        p = para(doc, 1)
        run(p, '■ ', 8, True, CLAY)
        run(p, e, 10)
    heading(doc, t['skills_h'])
    p = para(doc, 2)
    run(p, t['skills'], 10)
    heading(doc, t['contact_h'])
    p = para(doc, 0)
    run(p, CONTACT + ' · afrokauf.de', 10, True, GREEN)
    out = OUT / t['file']
    doc.save(out)
    print('saved', out)
