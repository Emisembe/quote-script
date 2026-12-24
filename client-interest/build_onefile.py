#!/usr/bin/env python3
"""Builds apps-script/one-file/Code.gs: Code.gs + WebsiteBridge.gs + Outreach.gs in ONE file.
   Paste it into Code.gs and delete WebsiteBridge.gs and Outreach.gs in the Apps Script editor.
   python3 client-interest/build_onefile.py          write it
   python3 client-interest/build_onefile.py --check  only check it is up to date"""
import os, sys
D = os.path.dirname(os.path.abspath(__file__))
def rd(p): return open(os.path.join(D, 'apps-script', p), encoding='utf-8').read().rstrip() + '\n'
HEAD = """// ════════════════════════════════════════════════════════════
//  EFIC CRM — ALL IN ONE FILE
//  Your Code.gs, the Website Bridge and EFIC Outreach together, so
//  there is only one file to paste.
//
//  HOW TO PUT IT IN (once):
//    1. Apps Script editor: open Code.gs, select everything, delete it,
//       paste this whole file, Save.
//    2. Delete the files WebsiteBridge.gs and Outreach.gs: click the 3
//       dots next to each one → Delete. (They are inside this file now.
//       If they stay, the project has everything twice and stops working.)
//    3. Keep Index.html exactly as it is.
//    4. Deploy → Manage deployments → pencil (Edit) → Version: New
//       version → Deploy. Your website link stays the same.
//
//  Built from client-interest/apps-script by build_onefile.py.
// ════════════════════════════════════════════════════════════


"""
PART = lambda name: '\n\n// ████████████████████████████████████████████████████████████\n//  PART: ' + name + '\n// ████████████████████████████████████████████████████████████\n\n'
out = HEAD + PART('YOUR CRM (was Code.gs)') + rd('Code.gs') + PART('WEBSITE BRIDGE (was WebsiteBridge.gs)') + rd('WebsiteBridge.gs') + PART('EFIC OUTREACH (was Outreach.gs)') + rd('Outreach.gs')
target = os.path.join(D, 'apps-script', 'one-file', 'Code.gs')
if '--check' in sys.argv:
    same = os.path.exists(target) and open(target, encoding='utf-8').read() == out
    print('one-file/Code.gs is up to date' if same else 'one-file/Code.gs is OUT OF DATE: run build_onefile.py')
    sys.exit(0 if same else 1)
open(target, 'w', encoding='utf-8').write(out)
print('wrote', target, out.count('\n') + 1, 'lines')
