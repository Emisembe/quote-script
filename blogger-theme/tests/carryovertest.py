#!/usr/bin/env python3
"""Run: python3 blogger-theme/tests/carryovertest.py
The theme file must keep everything the owner set in Layout (live/theme-live.xml):
gadget content, titles, menu links, gadgets added in Layout. And nothing blank that
could make the upload fail."""
import pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
out = (ROOT / 'theme-eficc.xml').read_text(encoding='utf-8')
live = (ROOT / 'live' / 'theme-live.xml').read_text(encoding='utf-8')
R = []
def ok(c, m): R.append(('PASS ' if c else 'FAIL ') + m)

W = re.compile(r"<b:widget id='([^']+)'[^>]*>.*?</b:widget>", re.S)
S = re.compile(r"<b:widget-setting name='([^']+)'>(.*?)</b:widget-setting>", re.S)
mine = {m.group(1): m.group(0) for m in W.finditer(out)}
theirs = {m.group(1): m.group(0) for m in W.finditer(live)}
ok(set(theirs) <= set(mine), 'every gadget on the blog is in the theme file (also the ones added in Layout) ' + str(sorted(set(theirs) - set(mine))))
for wid, block in theirs.items():
    if wid not in mine:
        continue
    want = dict(S.findall(block)); have = dict(S.findall(mine[wid]))
    ok(all(have.get(k) == v for k, v in want.items()), f'{wid}: Layout settings kept')
    t1 = re.match(r"<b:widget [^>]*title='([^']*)'", block); t2 = re.match(r"<b:widget [^>]*title='([^']*)'", mine[wid])
    ok(not t1 or (t2 and t1.group(1) == t2.group(1)), f'{wid}: title kept')
ok("name='link-17'>/p/track.html<" in out and "name='text-17'>_Track<" in out, 'menu: "_Track" to /p/track.html kept')
order = lambda xml, sid: re.findall(r"<b:widget id='([^']+)'", xml[xml.find("id='" + sid + "'"):xml.find('</b:section>', xml.find("id='" + sid + "'"))])
ok(order(out, 'stats') == order(live, 'stats'), 'numbers band: same gadgets in the same order ' + str(order(out, 'stats')))
ok(not re.search(r"<b:widget-setting name='content'/>", out), 'no empty gadget content (an upload can refuse it)')
fails = [r for r in R if r.startswith('FAIL')]
print('\n'.join(R)); print(f'\n{len(R) - len(fails)}/{len(R)} passed')
sys.exit(1 if fails else 0)
