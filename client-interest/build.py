#!/usr/bin/env python3
"""Build the Blogger page efic-client-interest-page.html.

Takes src/page.src.html and fills in the texts (T), countries and regions (REGIONS)
and services (SERVICES) exactly as they are in your original form,
apps-script/original/Index.html. Then it makes the file ASCII-only so Blogger saves
it unchanged (same rules as skills/efic-brand-web/scripts/blogger_safe.py).

    python3 client-interest/build.py           # build
    python3 client-interest/build.py --check   # exit 1 if the built file is out of date
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'skills', 'efic-brand-web', 'scripts'))
from blogger_safe import fix  # noqa: E402

SRC = os.path.join(HERE, 'src', 'page.src.html')
ORIGINAL = os.path.join(HERE, 'apps-script', 'original', 'Index.html')
OUT = os.path.join(HERE, 'efic-client-interest-page.html')


def block(js, name):
    """The object literal of `var NAME = {...};` (ends at the first line that is just '};')."""
    m = re.search(r'^var %s\s*=\s*(\{.*?\n\});' % name, js, re.S | re.M)
    if not m:
        sys.exit('build.py: "var %s = {...};" not found in %s' % (name, ORIGINAL))
    return m.group(1)


def build():
    src = open(SRC, encoding='utf-8').read()
    orig = open(ORIGINAL, encoding='utf-8').read()
    for name in ('T', 'REGIONS', 'SERVICES'):
        marker = '/*@%s@*/' % name
        if src.count(marker) != 1:
            sys.exit('build.py: %s must appear once in %s' % (marker, SRC))
        src = src.replace(marker, block(orig, name))
    return fix(src)


def main():
    page = build()
    if '--check' in sys.argv:
        current = open(OUT, encoding='ascii').read() if os.path.exists(OUT) else ''
        if current != page:
            sys.exit('OUT OF DATE  run: python3 client-interest/build.py')
        print('OK  %s is up to date and ASCII-only.' % os.path.relpath(OUT))
        return
    open(OUT, 'w', encoding='ascii').write(page)
    print('Built %s (%d KB, ASCII-only).' % (os.path.relpath(OUT), len(page) // 1024))


if __name__ == '__main__':
    main()
