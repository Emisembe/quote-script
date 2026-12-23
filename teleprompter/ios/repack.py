"""Puts a new page and version into an already built, unsigned iPhone app.

Used when only the page changed, so no Mac is needed.
python3 repack.py old.ipa index.html version build new.ipa
"""
import plistlib
import sys
import zipfile

old, page, version, build, new = sys.argv[1:]
APP = 'Payload/Teleprompter.app/'
with zipfile.ZipFile(old) as source, zipfile.ZipFile(new, 'w', zipfile.ZIP_DEFLATED) as target:
    assert {APP + 'index.html', APP + 'Info.plist', APP + 'Teleprompter'} <= set(source.namelist())
    for item in source.infolist():
        data = source.read(item)
        if item.filename == APP + 'index.html':
            with open(page, 'rb') as f:
                data = f.read()
        elif item.filename == APP + 'Info.plist':
            info = plistlib.loads(data)
            info['CFBundleShortVersionString'], info['CFBundleVersion'] = version, build
            data = plistlib.dumps(info, fmt=plistlib.FMT_BINARY)
        target.writestr(item, data)  # keeps the name, date and permissions
print('Made', new, version, build)
