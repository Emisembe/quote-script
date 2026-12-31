# -*- coding: utf-8 -*-
"""Write the script book for the three cinematic films as one HTML file (Drive turns it into a Google Doc).

    python3 build_doc.py <out.html>
"""
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ads  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
G, GOLD, CLAY = '#0E4D3A', '#B97A1E', '#C4552D'


def clean(t):
    return re.sub(r'\s+', ' ', re.sub(r'\[[^\]]+\]', '', t)).strip()


def mmss(s):
    return '%d:%02d' % (int(s) // 60, int(s) % 60)


def main(out):
    e = html.escape
    p = ['<html><head><meta charset="utf-8"></head><body style="font-family:Arial">',
         '<h1 style="color:%s">AfroKauf Verbund – cinematic films (members, team, 10 principles, Come in for Germans, and Why the Verbund)</h1>' % G,
         '<p><b>Made with ElevenLabs:</b> voices “Steven – West African Narrator” and, for the German film, “Taron” (eleven_v4), music (Eleven Music), '
         'pictures (GPT Image, 2K). Put together with slow camera moves, cinema bars, brand words in '
         'Bricolage Grotesque and the brand colours.</p>',
         '<p><b>How we built each film</b> (guidance only, nothing copied): first the human truth (insight), then '
         'one idea, then the film. We wrote the ending first and planned every second. One idea per film, few '
         'words on screen.</p>']
    for n, (k, f) in enumerate(ads.FILMS.items(), 1):
        times = json.load(open(os.path.join(HERE, 'times_%s.json' % k)))
        p.append('<h2 style="color:%s">%d. %s</h2>' % (G, n, e(f['title'])))
        p.append('<table border="1" cellpadding="6" style="border-collapse:collapse">')
        for lab, key in (('For', 'for'), ('Insight', 'insight'), ('Idea', 'idea'), ('Last line', 'ending')):
            p.append('<tr><td style="background:#F3E3C3"><b>%s</b></td><td>%s</td></tr>' % (lab, e(f[key])))
        if f.get('voice'):
            p.append('<tr><td style="background:#F3E3C3"><b>Voice</b></td><td>%s</td></tr>' % e(f['voice']))
        p.append('</table>')
        p.append('<h3 style="color:%s">Script and shots</h3>' % CLAY)
        p.append('<table border="1" cellpadding="5" style="border-collapse:collapse">'
                 '<tr style="background:%s;color:white"><td><b>Time</b></td><td><b>Voice</b></td>'
                 '<td><b>On screen (words)</b></td><td><b>Picture</b></td></tr>' % G)
        for i, s in enumerate(f['scenes']):
            words = (s.get('text') or '').replace('LOGO', 'AfroKauf Verbund logo').replace('\n', ' / ')
            if s.get('small'):
                words += (' — ' if words else '') + s['small']
            pic = s['img'] or ('%s card' % s.get('card', 'green'))
            pic = (('Same picture as film 4 (Christmas market)' if pic == 'REUSE|04_15' else 'Same picture as film 1' + (' (city from above)' if pic == 'REUSE|01_06' else ''))) if pic.startswith('REUSE') else \
                  ('Chart made from the figures (brand colours)' if pic.startswith('CHART') else pic.replace('COLD|', '(cold blue-grey look) '))
            p.append('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
                mmss(times[i] + 0.6), e(clean(s['vo'])), e(words), e(pic)))
        p.append('</table>')
        p.append('<p><b>Music brief:</b> %s</p>' % e(f['music']))
    p.append('<h2 style="color:%s">Notes</h2>' % G)
    p.append('<ul><li>The brand name is spoken the German way (Afro-Kauf Fer-bunt).</li>'
             '<li>Film 2 asks people to send Murdock the number of their chair and two sentences. '
             'Put your contact line in the post text, not in the film.</li>'
             '<li>All people in the films are made by AI; they are not real members.</li>'
             '<li>Each film comes as a 1080p master and a smaller 720p copy for Google Drive.</li></ul>')
    p.append('</body></html>')
    s = '\n'.join(p)
    s = ''.join(c if ord(c) < 128 else '&#x%X;' % ord(c) for c in s)
    open(out, 'w').write(s)


if __name__ == '__main__':
    main(sys.argv[1])
