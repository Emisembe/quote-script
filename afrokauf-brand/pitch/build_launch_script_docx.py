#!/usr/bin/env python3
"""Speaker script for the AfroKauf online launch: run-of-show, checklist, then every slide with its picture and what to say.
    python3 build_launch_script_docx.py <deck.pptx> <folder with slide pictures <prefix>-NN.jpg> <prefix> <out.docx> [en|de|fr]
[CLICK] is highlighted, so you see at a glance when to click. Text in (brackets) is a stage direction, not to be read out."""
import pathlib
import re
import sys

from docx import Document
from docx.enum.text import WD_COLOR_INDEX
from docx.shared import Cm, Pt, RGBColor
from pptx import Presentation

deck, pics, prefix, out = sys.argv[1:5]
lang = sys.argv[5] if len(sys.argv) > 5 else 'en'
GREEN, CLAY = RGBColor(0x0E, 0x4D, 0x3A), RGBColor(0xC4, 0x55, 0x2D)
T = {
    'en': dict(
        title='AfroKauf online launch – speaker script', click='CLICK', slide='Slide', order='Running order', check='Checklist',
        intro=['Every slide with its picture and what to say. The same text is in the speaker notes of the deck '
               '(Google Slides: Slideshow › Presenter view; PowerPoint: Presenter View).',
               'CLICK means: click once (or press the arrow key) – the next part of the slide appears. Each slide starts with its heading only; '
               'the content comes in step by step while you speak. Text in (brackets) tells you what to do – do not read it out.',
               'Time: about 35 minutes of talk, then 10–15 minutes of questions. A free Google account ends group calls after 60 minutes – start on time.'],
        heads=('Minutes', 'Slides', 'What happens'),
        rows=[('0–3', '1–2', 'Welcome, cities in the chat, the three rules'),
              ('3–10', '3–6', 'Where we stand, what is changing, who owns the shelf, the Edeka story'),
              ('10–16', '7–10', 'Our market in official figures, your city, the market we want to capture, the three steps'),
              ('16–28', '11–19', 'What members get: screens, advisory team, buying together, more help, culture'),
              ('28–35', '20–24', 'What stays yours, fair rules, who I am, why this will work, what it costs'),
              ('35–38', '25–28', 'Why now, choose your level, the invitation'),
              ('38–50', '28', 'Questions from the chat – answer all of them')],
        checklist=['A week before: test run with 2–3 friends on Google Meet – share the slides in presenter view, check sound and light.',
                   'Put your sign-up QR code on the last slide (the dashed box) and your phone and email in the last line.',
                   'One helper: lets people in, watches the chat, collects the cities and questions, posts the links.',
                   'Start recording when you begin (Meet: Activities › Recording, if your account has it; otherwise record the screen).',
                   'Light in front of you, camera at eye level, quiet room, phone on silent.',
                   'After the call: thank-you message with the recording, the slides as PDF and the sign-up link – the same evening.']),
    'de': dict(
        title='AfroKauf Online-Launch – Sprechertext', click='KLICK', slide='Folie', order='Ablauf', check='Checkliste',
        intro=['Jede Folie mit Bild und dem, was Sie sagen. Derselbe Text steht in den Sprechernotizen der Präsentation '
               '(Google Präsentationen: Bildschirmpräsentation › Vortragsansicht; PowerPoint: Referentenansicht).',
               'KLICK heißt: einmal klicken (oder Pfeiltaste) – der nächste Teil der Folie erscheint. Jede Folie beginnt nur mit der Überschrift; '
               'der Inhalt kommt Schritt für Schritt, während Sie sprechen. Text in (Klammern) sagt Ihnen, was Sie tun – nicht vorlesen.',
               'Zeit: etwa 35 Minuten Vortrag, dann 10–15 Minuten Fragen. Ein kostenloses Google-Konto beendet Gruppenanrufe nach 60 Minuten – pünktlich anfangen.'],
        heads=('Minuten', 'Folien', 'Was passiert'),
        rows=[('0–3', '1–2', 'Begrüßung, Städte im Chat, die drei Regeln'),
              ('3–10', '3–6', 'Wo wir stehen, was sich ändert, wem das Regal gehört, die EDEKA-Geschichte'),
              ('10–16', '7–10', 'Unser Markt in amtlichen Zahlen, Ihre Stadt, der Markt, den wir gewinnen wollen, die drei Schritte'),
              ('16–28', '11–19', 'Was Mitglieder bekommen: Bildschirme, Beratungsteam, gemeinsamer Einkauf, mehr Hilfe, Kultur'),
              ('28–35', '20–24', 'Was Ihnen bleibt, faire Regeln, wer ich bin, warum das funktioniert, was es kostet'),
              ('35–38', '25–28', 'Warum jetzt, Ihre Stufe, die Einladung'),
              ('38–50', '28', 'Fragen aus dem Chat – alle beantworten')],
        checklist=['Eine Woche vorher: Probelauf mit 2–3 Freunden in Google Meet – Folien in der Vortragsansicht teilen, Ton und Licht prüfen.',
                   'Ihren Anmelde-QR-Code auf die letzte Folie setzen (das gestrichelte Feld) und Telefon und E-Mail in die letzte Zeile.',
                   'Ein Helfer: lässt Leute herein, schaut in den Chat, sammelt Städte und Fragen, postet die Links.',
                   'Aufzeichnung starten, wenn Sie beginnen (Meet: Aktivitäten › Aufzeichnen, wenn Ihr Konto das hat; sonst den Bildschirm aufnehmen).',
                   'Licht vor Ihnen, Kamera auf Augenhöhe, ruhiger Raum, Handy lautlos.',
                   'Nach dem Call: Danke-Nachricht mit Aufzeichnung, Folien als PDF und Anmeldelink – am selben Abend.']),
    'fr': dict(
        title='Lancement en ligne AfroKauf – texte de l’orateur', click='CLIC', slide='Diapositive', order='Déroulé', check='Liste de contrôle',
        intro=['Chaque diapositive avec son image et ce qu’il faut dire. Le même texte se trouve dans les notes de l’orateur '
               '(Google Slides : Diaporama › Mode Présentateur ; PowerPoint : Mode Présentateur).',
               'CLIC veut dire : cliquer une fois (ou flèche du clavier) – la partie suivante de la diapositive apparaît. Chaque diapositive commence avec son titre seulement ; '
               'le contenu arrive pas à pas pendant que vous parlez. Le texte entre (parenthèses) vous dit quoi faire – ne pas le lire.',
               'Durée : environ 35 minutes de présentation, puis 10 à 15 minutes de questions. Un compte Google gratuit coupe les appels de groupe après 60 minutes – commencer à l’heure.'],
        heads=('Minutes', 'Diapositives', 'Ce qui se passe'),
        rows=[('0–3', '1–2', 'Accueil, villes dans le chat, les trois règles'),
              ('3–10', '3–6', 'Où nous en sommes, ce qui change, qui possède le rayon, l’histoire d’EDEKA'),
              ('10–16', '7–10', 'Notre marché en chiffres officiels, votre ville, le marché que nous voulons gagner, les trois étapes'),
              ('16–28', '11–19', 'Ce que reçoivent les membres : écrans, équipe de conseil, achats en commun, plus d’aide, culture'),
              ('28–35', '20–24', 'Ce qui reste à vous, règles justes, qui je suis, pourquoi cela va marcher, ce que cela coûte'),
              ('35–38', '25–28', 'Pourquoi maintenant, votre niveau, l’invitation'),
              ('38–50', '28', 'Questions du chat – répondre à toutes')],
        checklist=['Une semaine avant : répétition avec 2 ou 3 amis sur Google Meet – partager les diapositives en mode présentateur, vérifier le son et la lumière.',
                   'Mettre votre QR code d’inscription sur la dernière diapositive (le cadre en pointillés) et votre téléphone et e-mail sur la dernière ligne.',
                   'Un assistant : fait entrer les gens, surveille le chat, rassemble les villes et les questions, publie les liens.',
                   'Lancer l’enregistrement au début (Meet : Activités › Enregistrement, si votre compte le permet ; sinon enregistrer l’écran).',
                   'Lumière devant vous, caméra à hauteur des yeux, pièce calme, téléphone en silencieux.',
                   'Après l’appel : message de remerciement avec l’enregistrement, les diapositives en PDF et le lien d’inscription – le soir même.']),
}[lang]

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


h(T['title'], 0)
for t in T['intro']:
    doc.add_paragraph(t)
h(T['order'], 1)
tbl = doc.add_table(rows=1, cols=3)
tbl.style = 'Light Grid Accent 1'
for c, t in zip(tbl.rows[0].cells, T['heads']):
    c.text = t
for row in T['rows']:
    for c, t in zip(tbl.add_row().cells, row):
        c.text = t
h(T['check'], 1)
for t in T['checklist']:
    doc.add_paragraph(t, style='List Bullet')

LABEL = re.compile(r'^(\[(?:CLICK|KLICK|CLIC)\]\s*)?(.*)$', re.S)
prs = Presentation(deck)
for n, slide in enumerate(prs.slides, 1):
    doc.add_page_break()
    title = next((s.text_frame.text for s in slide.shapes if s.name == 'Title'), '')
    h('%s %d%s' % (T['slide'], n, (' – ' + title.replace('\n', ' ')) if title else ''), 1)
    pic = pathlib.Path(pics) / ('%s-%02d.jpg' % (prefix, n))
    if pic.exists():
        doc.add_picture(str(pic), width=Cm(13))
    for block in slide.notes_slide.notes_text_frame.text.split('\n\n'):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        click, rest = LABEL.match(block.strip()).groups()
        if click:
            r = p.add_run(T['click'] + ' ')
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
