#!/usr/bin/env python3
"""Build "AfroKauf – social media profiles: what to fill in, covers and Inkscape templates" (.docx → Google Doc).
    python3 build_social_guide_docx.py <out.docx> <folder with his screenshots 13.png … 23.png> <folder with cover PNGs>
Screenshots: 13 TikTok · 14–17 Facebook About · 18–23 LinkedIn page editor (as he sent them, December 2026)."""
import pathlib
import sys

_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_here.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import social_profile_texts as S  # noqa: E402

OUT, SHOTS, COVERS = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
BRAND = pathlib.Path(__file__).resolve().parent.parent
assert not S.check(), S.check()


def warn(text):
    p = doc.add_paragraph()
    r = p.add_run('Important: ')
    r.bold = True
    r.font.color.rgb = CLAY
    p.add_run(text)


def pic(path, width, caption):
    if path.exists():
        image(path, width, caption)
    else:
        print('missing', path)


def shot(n, width, caption):
    pic(SHOTS / ('%d.png' % n), width, caption)


def fields(rows, widths=(4.2, 8.3, 4)):
    table(['Field', 'What to type or choose', 'Why / note'], rows, widths=list(widths))


def texts(title, d, order=('de', 'en', 'fr')):
    names = {'de': 'Deutsch', 'en': 'English', 'fr': 'Français'}
    h3(title)
    table(['Language', 'Text to copy'], [[names[k], d[k]] for k in order if k in d], widths=[2.6, 13.9])


doc.add_heading('AfroKauf – social media profiles, covers and Inkscape templates', level=0)
para('What to type into every field of the TikTok, Instagram, Facebook and LinkedIn profiles, with your own screenshots, '
     'the new live covers, and how to change the covers yourself in Inkscape. Copy the texts from the tables; '
     'each one fits the platform’s character limit.')
para('December 2026. Live time used everywhere: every Friday at 18:00 (6 pm) – the same as on the YouTube banner and the live templates. '
     'If you choose another time, change it in all texts and in the covers (part 2).')

h1('1. The same name everywhere')
table(['Platform', 'Display name', 'Username / address', 'Status in your screenshots'], [
    ['TikTok', S.NAME, '@' + S.HANDLE, 'Name is “afrokaufverbund” → change to “AfroKauf Verbund”'],
    ['Instagram', S.NAME, '@' + S.HANDLE, 'Use the same username as TikTok'],
    ['Facebook', S.NAME, 'facebook.com/' + S.HANDLE, 'Page name is “Afrokauf Verbund” → capital K: “AfroKauf Verbund”'],
    ['LinkedIn', S.NAME, 'linkedin.com/company/afrokauf', 'Name is “Afrokauf” → change to “AfroKauf Verbund”; keep the address'],
], widths=[2.6, 3.6, 4.6, 5.7])
note('One spelling – AfroKauf Verbund, capital A and K – makes the brand easy to find and look professional. '
     'Profile picture everywhere: the green bag mark (you already use it).')
pic(BRAND / 'exports/social/profile-1080-green.png', 4, 'Profile picture for every platform (Drive › brand kit › social › profile-1080-green.png).')

h1('2. The live covers (new)')
para('Two kinds of covers, each in German, English and French:')
table(['File', 'Size', 'Where to use it'], [
    ['facebook-cover-live-de / en / fr', '1640 × 624', 'Facebook page cover (Edit cover photo › Upload photo). Tells every visitor when the live show is.'],
    ['facebook-event-live-de / en / fr', '1920 × 1005', 'Cover of a Facebook event or a scheduled live (Create › Event / Live video › Schedule), '
     'and as a post or WhatsApp status the day before the live.'],
], widths=[5.4, 2.4, 8.7])
pic(COVERS / 'facebook-cover-live-de-1640x624.png', 16.5, 'Facebook page cover, German.')
pic(COVERS / 'facebook-cover-live-en-1640x624.png', 16.5, 'Facebook page cover, English.')
pic(COVERS / 'facebook-event-live-de-1920x1005.png', 16.5, 'Event / live announcement cover, German. The French and English versions are in the same folder.')
note('Which language for the page cover? German reaches most people in Germany and is understood by most of the community; '
     'use the English or French cover for a week when you plan a show in that language.')
h2('2.1 Upload the Facebook cover')
steps(['Open the page as admin › click the cover › Edit cover photo › Upload photo.',
       'Choose facebook-cover-live-de-1640x624.png.',
       'Drag it so the text sits in the middle, then Save changes.',
       'Check it on your phone too: the left and right edges are cut on phones; everything important is in the middle (safe zone).'])
h2('2.2 Announce a live with the event cover')
steps(['Facebook: Create › Live video › Schedule (or Create › Event › Online).',
       'Title, e.g. “AfroKauf Live: frische Ware der Woche”, date Friday 18:00.',
       'Cover: facebook-event-live-de-1920x1005.png.',
       'Share the event in WhatsApp groups and as a story on Thursday.'])

h1('3. Change the covers yourself in Inkscape')
para('Every cover is also an Inkscape project (SVG) in the folder “Inkscape templates”. The text stays editable.')
steps([('Install the fonts once: ', 'open the folder fonts/ in the template zip, double-click each BricolageGrotesque file › Install. '
        'Without the fonts Inkscape shows a different typeface.'),
       ('Open the file: ', 'Inkscape (free, inkscape.org) › File › Open › facebook-cover-live-de-1640x624.svg.'),
       ('Find the texts: ', 'Object › Layers and Objects. Every text you may change starts with “EDIT:” (Title, Day and time, What happens, Platforms).'),
       ('Change a text: ', 'press T (text tool), click into the text, type. Keep the same colours.'),
       ('Check the safe zone: ', 'in Layers and Objects, click the eye of “Safe zone guide (hidden)”. Keep text and logo inside the red frame. Hide it again before exporting.'),
       ('Export: ', 'File › Export (Shift+Ctrl+E) › Document › PNG › width 1640 (or 1920 for the event cover) › Export.'),
       ('Save the project ', 'with a new name (File › Save As) so the original template stays clean.')])
note('The background and logo layers are locked so you cannot move them by accident. To change them, unlock the layer (lock icon).')

h1('4. TikTok')
shot(13, 11, 'Your TikTok “Edit profile” screen.')
fields([['Profile photo', 'Green bag mark (done)', 'Same picture everywhere'],
        ['Username', S.HANDLE + ' (keep)', 'Changing it changes the profile link'],
        ['Name', S.NAME, 'Can be changed only once every 7 days – type it carefully'],
        ['Bio (max. 80)', 'German text below (or English)', 'Says what we are and when we are live']])
texts('TikTok bio – choose one language', S.TIKTOK_BIO)
para('Later (Business account): add the website link and an email under Settings › Business account.')

h1('5. Instagram')
para('Switch to a professional account first: Settings › Account type and tools › Switch to professional account › Business › category “Shopping & retail”. '
     'Then the category, contact buttons and the link are shown.')
fields([['Name', S.NAME, 'The name is searchable'],
        ['Username', S.HANDLE, 'Same as TikTok'],
        ['Category', 'Shopping & retail', 'Show category on profile: on'],
        ['Bio (max. 150)', 'Text below', 'Line breaks are allowed'],
        ['Links', 'Website (the sign-up page for shops if possible)', 'The bio ends with “… eintragen:” so the link follows'],
        ['Contact options', 'AfroKauf email and WhatsApp business number', 'Never your private number']])
texts('Instagram bio', S.INSTAGRAM_BIO)

h1('6. Facebook page')
para('In your screenshots: About › Intro, Category, Personal details, Details, Links, Contact info, Privacy and legal info.')
shot(14, 15, 'About › Intro: the Bio is still empty.')
fields([['Page name', S.NAME, 'Settings › Page setup › Name (Facebook may review the change)'],
        ['Bio / Intro (max. 101)', 'Text below', 'Click “About you” to add it'],
        ['Category', 'Shopping & retail + Community organisation', 'Up to 3 categories']])
texts('Facebook bio', S.FACEBOOK_BIO)
shot(16, 15, 'About › Personal details.')
fields([['Personal details (city, home town, date of birth, relationship, family, gender)', 'Leave empty', 'These are for persons. A business page does not need them – keep your private data private.'],
        ['Languages', 'Deutsch, English, Français', 'Shows that the page speaks several languages']])
shot(17, 15, 'About › Details.')
fields([['Rating and reviews', 'On', 'Good reviews build trust'],
        ['Price range', 'Leave empty', 'Prices are the shops’ business'],
        ['Address', 'Leave empty for now', 'Only when AfroKauf has an office; hours need an address, so leave hours empty too'],
        ['Service area', 'Deutschland (or your first cities)', 'Shows where we work'],
        ['Founding date', 'The day AfroKauf went public (e.g. the day the website went online)', 'Use the same date on LinkedIn']])
shot(15, 15, 'About › the rest of the list.')
fields([['Links', 'Website, Instagram, TikTok, YouTube, LinkedIn, WhatsApp', 'All the same name'],
        ['Contact info', 'AfroKauf email and WhatsApp business number', 'Not your private number'],
        ['Privacy and legal info', 'Link to the website’s legal notice (Impressum) and privacy policy (Datenschutz)', 'In Germany, business pages on social media need a reachable Impressum'],
        ['Work, Education, Hobbies, Interests, Travel, Names', 'Leave empty', 'For persons, not for a business page']])
warn('Impressum: business pages in Germany must link to a legal notice with name, a postal address and contact. '
     'If you do not want to show your home address, a business address service can provide one. Have the text checked before you publish.')

h1('7. LinkedIn company page')
para('LinkedIn › your page › Edit page. Tabs: Page info, Buttons, Featured, Details, Workplace, Commitments, Locations, Languages.')
shot(19, 16.5, 'Edit page › Page info. Logo and banner are already in place.')
fields([['Name', S.NAME, 'Currently “Afrokauf”'],
        ['LinkedIn public URL', 'afrokauf (keep)', 'Changing it breaks links you already shared'],
        ['Tagline (max. 120)', 'English text below', 'Shown under the name everywhere']])
texts('LinkedIn tagline', S.LINKEDIN_TAGLINE, order=('en', 'de', 'fr'))
shot(20, 16.5, 'Edit page › Details.')
fields([['Overview (max. 2,000)', 'English overview below', 'German and French go into the Languages tab'],
        ['Website URL', 'The AfroKauf website address', 'Do not tick “doesn’t have a website”'],
        ['Industry', 'Retail (or “Retail Groceries” if LinkedIn offers it)', ''],
        ['Company size', '0–1 employees (change when the team grows)', 'Honest numbers build trust'],
        ['Company type', 'Self-employed (until AfroKauf has a legal form)', 'Change later to Cooperative / Partnership'],
        ['Founded', '2026', 'Same as Facebook'],
        ['Specialties', ', '.join(S.LINKEDIN_SPECIALTIES), 'Type each and press Enter']])
texts('LinkedIn overview', S.LINKEDIN_OVERVIEW, order=('en', 'de', 'fr'))
fields([['Buttons tab', 'Custom button: “Visit website” → website address', 'One click to the shop sign-up'],
        ['Featured tab', 'Pin your best post later (e.g. the first live announcement)', ''],
        ['Commitments tab', 'Skip for now', 'Optional'],
        ['Locations tab', 'Optional: city only, no street', 'Privacy']])
shot(21, 16.5, 'Edit page › Workplace: leave it Off (it is for job ads).')
shot(22, 16.5, 'Edit page › Languages › English: Name “AfroKauf Verbund”, the English tagline and overview.')
shot(23, 16.5, 'Edit page › Languages › Deutsch: the description currently says “new” – replace it with the German overview.')
steps(['Languages › English: Name, tagline and description = the English texts above.',
       'Languages › Deutsch: Name “AfroKauf Verbund”, the German tagline and overview.',
       'Optional: Add language › Français with the French texts. LinkedIn shows each visitor their language.'])

h1('8. Checklist')
table(['Done?', 'Task'], [
    ['☐', 'Same name “AfroKauf Verbund” on TikTok, Instagram, Facebook, LinkedIn'],
    ['☐', 'Bios / intro / tagline from this guide pasted'],
    ['☐', 'Facebook live cover uploaded; checked on a phone'],
    ['☐', 'Instagram switched to a professional account (Shopping & retail)'],
    ['☐', 'LinkedIn overview, website, size, type, founded, specialties; German (and French) language versions'],
    ['☐', 'Links between all profiles and the website; contact = AfroKauf email + WhatsApp business number'],
    ['☐', 'Impressum and privacy policy linked (Facebook › Privacy and legal info, LinkedIn overview or website)'],
    ['☐', 'First live scheduled with the event cover and shared in WhatsApp groups'],
], widths=[1.6, 14.9])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
