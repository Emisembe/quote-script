#!/usr/bin/env python3
"""Builds apps-script/Outreach.gs from src/outreach-*.gs and src/outreach-dialog.html.
   python3 client-interest/build_outreach.py          write it
   python3 client-interest/build_outreach.py --check  only check it is up to date"""
import json, os, sys
D = os.path.dirname(os.path.abspath(__file__))
def rd(p): return open(os.path.join(D, p), encoding='utf-8').read()
html = rd('src/outreach-dialog.html')
out = (rd('src/outreach-head.gs') + rd('src/outreach-core.gs') + '\n\n' + rd('src/outreach-add.gs') + '\n' + rd('src/outreach-today.gs') +
       '// ── THE BATCH EMAIL WINDOW (HTML, from src/outreach-dialog.html) ──\n\nconst OUT_DIALOG_HTML = ' +
       json.dumps(html, ensure_ascii=False) + ';\n\n' +
       '// ── THE ADD A CONTACT WINDOW (HTML, from src/outreach-add.html) ──\n\nconst OUT_ADD_HTML = ' +
       json.dumps(rd('src/outreach-add.html'), ensure_ascii=False) + ';\n')
target = os.path.join(D, 'apps-script', 'Outreach.gs')
if '--check' in sys.argv:
    same = os.path.exists(target) and open(target, encoding='utf-8').read() == out
    print('Outreach.gs is up to date' if same else 'Outreach.gs is OUT OF DATE: run build_outreach.py')
    sys.exit(0 if same else 1)
open(target, 'w', encoding='utf-8').write(out)
print('wrote', target, len(out), 'chars')
