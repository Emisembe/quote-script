#!/usr/bin/env python3
"""Make a ready-to-build Android app project that shows a web app full screen (Apps Script web app or any https site),
with QR connect, the phone's own barcode scanner for the page, file upload, offline screen and signing.

    python3 make_android_app.py app.json <out folder>

app.json (only app_name and package are required):
{
  "app_name": "Farm Manager",              # name under the icon
  "package": "org.example.farmmanager",    # unique, lower case, never change it after the first release
  "mode": "apps-script",                   # "apps-script" (default) or "website"
  "fixed_url": "",                         # set = the app always opens this address (no connect screen)
  "primary": "#0E4D3A", "accent": "#E9A23B", "background": "#FBF6EE",
  "icon": "icon.png",                      # square PNG, at least 512 px, transparent background works best
  "icon_background": "#0E4D3A",            # colour behind the icon (default: primary)
  "lang": "en",                            # en, de or fr for the app's own screens
  "texts": {"CONNECT_HOW": "On the computer, open the sheet › Menu › Connect the Android app."},
  "bridge": "AppBridge",                   # name of the JS object the page talks to
  "key_env": "APP",                        # prefix of the signing environment variables / GitHub secrets
  "version_code": 1, "version_name": "1.0",
  "project_dir": "android",                # where the project sits in the repo (for the GitHub Actions file)
  "url_regex": "...", "inside_hosts": ["..."], "bridge_origins": ["https://..."]   # advanced, see SKILL.md
}
"""
import json
import pathlib
import re
import shutil
import sys
from urllib.parse import urlparse

HERE = pathlib.Path(__file__).resolve().parent
TEMPLATE = HERE.parent / 'assets' / 'template'
WORKFLOW = HERE.parent / 'assets' / 'android-app.yml'

APPS_SCRIPT = dict(
    url_regex=r'^https://script\.google\.com/(a/[\w.-]+/)?macros/s/[\w-]{20,}/exec$',
    inside_hosts=['script.google.com', '.googleusercontent.com', 'accounts.google.com'],
    bridge_origins=['https://*.googleusercontent.com'],   # Apps Script serves the page from a sandbox iframe there
)

TEXTS = {
    'en': dict(CONNECT_TITLE='Connect this phone', CONNECT_HOW='On the computer, open the menu of your sheet and choose <b>Connect the Android app</b>. A QR code appears.',
               SCAN_BUTTON='Scan the QR code', OR_PASTE='or paste the address', CONNECT_BUTTON='Connect',
               ONCE_NOTE='You do this once. To connect another one later, use “Change” in the app.',
               CONNECTING='Connecting...', SCANNER_FAILED='The scanner could not start. Paste the address instead.',
               OFFLINE_TITLE='No connection', OFFLINE_TEXT='Check that the phone has internet (Wi-Fi or mobile data), then try again.',
               RETRY_BUTTON='Try again', CHANGE_BUTTON='Change', CHANGE_CONFIRM='Disconnect this phone?',
               URL_ERROR='This is not the right address. It starts with https://script.google.com/macros/s/ and ends with /exec.'),
    'de': dict(CONNECT_TITLE='Dieses Handy verbinden', CONNECT_HOW='Öffnen Sie am Computer das Menü Ihrer Tabelle und wählen Sie <b>Android-App verbinden</b>. Ein QR-Code erscheint.',
               SCAN_BUTTON='QR-Code scannen', OR_PASTE='oder Adresse einfügen', CONNECT_BUTTON='Verbinden',
               ONCE_NOTE='Das machen Sie nur einmal. Zum Wechseln später „Wechseln“ in der App nutzen.',
               CONNECTING='Verbinde...', SCANNER_FAILED='Der Scanner startet nicht. Bitte die Adresse einfügen.',
               OFFLINE_TITLE='Keine Verbindung', OFFLINE_TEXT='Prüfen Sie, ob das Handy Internet hat (WLAN oder mobile Daten), und versuchen Sie es erneut.',
               RETRY_BUTTON='Erneut versuchen', CHANGE_BUTTON='Wechseln', CHANGE_CONFIRM='Dieses Handy trennen?',
               URL_ERROR='Das ist nicht die richtige Adresse. Sie beginnt mit https://script.google.com/macros/s/ und endet mit /exec.'),
    'fr': dict(CONNECT_TITLE='Connecter ce téléphone', CONNECT_HOW='Sur l’ordinateur, ouvrez le menu de votre tableau et choisissez <b>Connecter l’application Android</b>. Un QR code apparaît.',
               SCAN_BUTTON='Scanner le QR code', OR_PASTE='ou collez l’adresse', CONNECT_BUTTON='Connecter',
               ONCE_NOTE='À faire une seule fois. Pour changer plus tard, utilisez « Changer » dans l’application.',
               CONNECTING='Connexion...', SCANNER_FAILED='Le scanner ne démarre pas. Collez l’adresse.',
               OFFLINE_TITLE='Pas de connexion', OFFLINE_TEXT='Vérifiez que le téléphone a Internet (Wi-Fi ou données mobiles), puis réessayez.',
               RETRY_BUTTON='Réessayer', CHANGE_BUTTON='Changer', CHANGE_CONFIRM='Déconnecter ce téléphone ?',
               URL_ERROR='Ce n’est pas la bonne adresse. Elle commence par https://script.google.com/macros/s/ et finit par /exec.'),
}
JS_TEXTS = {'CONNECTING', 'SCANNER_FAILED', 'CHANGE_CONFIRM'}      # used inside '...' in JavaScript
KOTLIN_TEXTS = {'URL_ERROR'}                                     # used inside "..." in Kotlin


def kt(s):
    """Kotlin string literal content"""
    return s.replace('\\', '\\\\').replace('"', '\\"').replace('$', '\\$')


def js(s):
    return s.replace('\\', '\\\\').replace("'", "\\'").replace('\n', ' ')


def html_attr(s):
    return s.replace('&', '&amp;').replace('"', '&quot;').replace('<', '&lt;')


def settings(cfg):
    c = dict(cfg)
    for k in ('app_name', 'package'):
        if not c.get(k):
            sys.exit('app.json needs "%s"' % k)
    if not re.match(r'^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$', c['package']):
        sys.exit('package must look like org.example.myapp (lower case, at least one dot)')
    for k in ('primary', 'accent', 'background', 'icon_background'):
        if c.get(k) and not re.match(r'^#[0-9A-Fa-f]{6}$', c[k]):
            sys.exit('%s must be a colour like #0E4D3A' % k)
    c.setdefault('primary', '#0E4D3A')
    c.setdefault('accent', '#E9A23B')
    c.setdefault('background', '#FBF6EE')
    c.setdefault('icon_background', c['primary'])
    c.setdefault('bridge', 'AppBridge')
    if not re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', c['bridge']):
        sys.exit('bridge must be a JavaScript name like AppBridge')
    c.setdefault('key_env', 'APP')
    c.setdefault('version_code', 1)
    c.setdefault('version_name', '1.0')
    c.setdefault('project_dir', 'android')
    c.setdefault('lang', 'en')
    c.setdefault('fixed_url', '')
    words = re.sub(r'[^A-Za-z0-9 ]', ' ', c['app_name']).split()
    c.setdefault('project_name', ''.join(w[:1].upper() + w[1:] for w in words) or 'WebApp')
    c.setdefault('ua_tag', c['project_name'] + 'App')
    mode = c.get('mode', 'apps-script')
    if mode == 'apps-script':
        for k, v in APPS_SCRIPT.items():
            c.setdefault(k, v)
    elif mode == 'website':
        start = c.get('fixed_url') or c.get('start_url')
        if not start and not (c.get('url_regex') and c.get('inside_hosts')):
            sys.exit('mode "website" needs fixed_url (or url_regex + inside_hosts + bridge_origins)')
        if start:
            host = urlparse(start).hostname
            c.setdefault('inside_hosts', [host])
            c.setdefault('bridge_origins', ['https://' + host])
            c.setdefault('url_regex', '^https://' + re.escape(host) + '(/.*)?$')
    else:
        sys.exit('mode must be "apps-script" or "website"')
    if c['fixed_url'] and not c['fixed_url'].startswith('https://'):
        sys.exit('fixed_url must start with https://')
    texts = dict(TEXTS.get(c['lang'], TEXTS['en']))
    texts.update(c.get('texts', {}))
    if mode == 'website' and 'URL_ERROR' not in c.get('texts', {}):
        texts['URL_ERROR'] = {'de': 'Das ist nicht die richtige Adresse.', 'fr': 'Ce n’est pas la bonne adresse.'}.get(c['lang'], 'This is not the right address.')
    c['texts'] = texts
    return c


def tokens(c):
    t = {
        'PACKAGE': c['package'], 'APP_NAME': c['app_name'], 'PROJECT_NAME': c['project_name'],
        'PRIMARY': c['primary'], 'ACCENT': c['accent'], 'BACKGROUND': c['background'], 'ICON_BACKGROUND': c['icon_background'],
        'BRIDGE': c['bridge'], 'UA_TAG': c['ua_tag'], 'KEY_ENV': c['key_env'],
        'VERSION_CODE': str(int(c['version_code'])), 'VERSION_NAME': c['version_name'],
        'FIXED_URL': kt(c['fixed_url']), 'URL_REGEX': kt(c['url_regex']),
        'INSIDE_HOSTS': ', '.join('"%s"' % kt(h) for h in c['inside_hosts']),
        'BRIDGE_ORIGINS': ', '.join('"%s"' % kt(o) for o in c['bridge_origins']),
        'LANG': c['lang'], 'LOGO': c.get('logo_svg', ''),
        'URL_PLACEHOLDER': html_attr(c.get('url_placeholder', 'https://script.google.com/macros/s/.../exec' if c.get('mode', 'apps-script') == 'apps-script' else 'https://')),
        'PROJECT_DIR': c['project_dir'], 'ARTIFACT': re.sub(r'[^a-z0-9-]', '-', c['project_name'].lower()) + '-apk',
    }
    for k, v in c['texts'].items():
        t[k] = js(v) if k in JS_TEXTS else kt(v) if k in KOTLIN_TEXTS else v
    return t


def fill(text, t, where):
    out = re.sub(r'\{\{([A-Z_]+)\}\}', lambda m: t[m.group(1)] if m.group(1) in t else m.group(0), text)
    left = re.findall(r'\{\{[A-Z_]+\}\}', out)
    if left:
        sys.exit('%s: no value for %s' % (where, ', '.join(sorted(set(left)))))
    return out


# ------------------------------------------------------------------ launcher icons
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}


def make_icons(c, res):
    from PIL import Image, ImageDraw, ImageFont
    bg = tuple(int(c['icon_background'][i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    if c.get('icon'):
        art = Image.open(c['icon']).convert('RGBA')
        if art.width != art.height:
            sys.exit('icon must be square')
    else:  # initials in the accent colour
        n = 1024
        art = Image.new('RGBA', (n, n), (0, 0, 0, 0))
        letters = ''.join(w[0] for w in c['app_name'].split()[:2]).upper() or 'A'
        font = None
        for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
            try:
                font = ImageFont.truetype(f, int(n * (0.62 if len(letters) == 1 else 0.48)))
                break
            except OSError:
                pass
        font = font or ImageFont.load_default()
        d = ImageDraw.Draw(art)
        d.text((n / 2, n / 2), letters, font=font, fill=c['accent'], anchor='mm')
    for name, k in DENSITIES.items():
        folder = res / ('mipmap-' + name)
        folder.mkdir(parents=True, exist_ok=True)
        # adaptive icon foreground: 108 dp canvas, the art inside the 66 dp safe circle
        fs = int(108 * k)
        fg = Image.new('RGBA', (fs, fs), (0, 0, 0, 0))
        a = art.resize((int(fs * 0.58),) * 2, Image.LANCZOS)
        fg.alpha_composite(a, ((fs - a.width) // 2, (fs - a.height) // 2))
        fg.save(folder / 'ic_launcher_foreground.png')
        # legacy icons (Android 7 and older): 48 dp
        ls = int(48 * k)
        sq = Image.new('RGBA', (ls, ls), (0, 0, 0, 0))
        ImageDraw.Draw(sq).rounded_rectangle((0, 0, ls - 1, ls - 1), radius=int(ls * 0.18), fill=bg)
        a = art.resize((int(ls * 0.72),) * 2, Image.LANCZOS)
        sq.alpha_composite(a, ((ls - a.width) // 2, (ls - a.height) // 2))
        sq.save(folder / 'ic_launcher.png')
        rd = Image.new('RGBA', (ls, ls), (0, 0, 0, 0))
        ImageDraw.Draw(rd).ellipse((0, 0, ls - 1, ls - 1), fill=bg)
        a = art.resize((int(ls * 0.66),) * 2, Image.LANCZOS)
        rd.alpha_composite(a, ((ls - a.width) // 2, (ls - a.height) // 2))
        rd.save(folder / 'ic_launcher_round.png')
    # Play Store icon (512 px), handy for the listing or a website download page
    big = Image.new('RGBA', (512, 512), bg)
    a = art.resize((372, 372), Image.LANCZOS)
    big.alpha_composite(a, (70, 70))
    big.save(res.parent.parent.parent.parent / 'store-icon-512.png')


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    cfg_path, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    cfg = json.loads(cfg_path.read_text(encoding='utf-8'))
    if cfg.get('icon') and not pathlib.Path(cfg['icon']).is_absolute():
        cfg['icon'] = str((cfg_path.parent / cfg['icon']).resolve())
    c = settings(cfg)
    t = tokens(c)
    if out.exists() and any(out.iterdir()):
        sys.exit('%s is not empty' % out)
    shutil.copytree(TEMPLATE, out, dirs_exist_ok=True)
    for f in out.rglob('*'):
        if f.is_file() and f.suffix in ('.kt', '.kts', '.xml', '.html', '.js', '.properties', '.pro', '') and f.name not in ('gradlew',):
            f.write_text(fill(f.read_text(encoding='utf-8'), t, f.relative_to(out)), encoding='utf-8')
    # the Kotlin file goes into the package folder
    src = out / 'app/src/main/java/MainActivity.kt'
    dest = out / 'app/src/main/java' / pathlib.Path(*c['package'].split('.')) / 'MainActivity.kt'
    dest.parent.mkdir(parents=True, exist_ok=True)
    src.rename(dest)
    (out / 'gradlew').chmod(0o755)
    make_icons(c, out / 'app/src/main/res')
    ci = out / 'ci'
    ci.mkdir()
    (ci / 'android-app.yml').write_text(fill(WORKFLOW.read_text(encoding='utf-8'), t, 'android-app.yml'), encoding='utf-8')
    (out / 'app.json').write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print('made', out)
    print('  package      ', c['package'], '(never change it after the first release)')
    print('  opens        ', c['fixed_url'] or 'the address the user connects (QR code or paste)')
    print('  page bridge  ', 'window.' + c['bridge'], 'for origins', ', '.join(c['bridge_origins']))
    print('next: echo "sdk.dir=/path/to/android-sdk" > %s/local.properties && (cd %s && ./gradlew assembleDebug)' % (out, out))
    print('      GitHub build: move %s to .github/workflows/ in the repository' % (ci / 'android-app.yml'))


if __name__ == '__main__':
    main()
