#!/usr/bin/env python3
"""Build "AfroKauf – Termin buchen page: setup guide" (.docx → Google Doc).
    python3 build_booking_guide_docx.py <out.docx> <folder with page screenshots>
Screenshots (made with a test copy of afroshop-directory/signup/termin-buchen.html):
  page-de.png (German, topic chosen), page-phone-fr.png (French, phone, top part), calendar-de.png (after "Show free times")."""
import pathlib
import sys

_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_here.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))

OUT, SHOTS = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])


def warn(text):
    p = doc.add_paragraph()
    r = p.add_run('Important: ')
    r.bold = True
    r.font.color.rgb = CLAY
    p.add_run(text)


def pic(name, width, caption):
    path = SHOTS / name
    if path.exists():
        image(path, width, caption)
    else:
        print('missing', path)


def code(text):
    p = doc.add_paragraph()
    r = p.add_run(text)
    r.font.name = 'Courier New'
    r.font.size = Pt(9)
    return p


doc.add_heading('AfroKauf – “Termin buchen” page: setup guide', level=0)
para('This guide sets up the page where shop owners book a free talk with AfroKauf. It takes about 30 minutes. '
     'You need: a computer (Google’s booking settings are not in the phone app), your AfroKauf Google account, '
     'and Blogger. Everything is free.')
para('Last updated: 3 December 2026', bold_lead='')

h1('1. What the page does')
para('The page is in German, English and French and follows the language button of the website. The visitor:')
steps([('Chooses a topic: ', 'Get to know AfroKauf · Set up my shop page · Interview on the Friday live show · Branding day in my shop.'),
       ('Clicks “Freie Termine anzeigen”: ', 'only then the Google calendar loads (data protection, see part 5).'),
       ('Picks a free time ', 'and types name and email. Google sends a confirmation email and puts the meeting in your calendar.'),
       ('No time fits? ', 'Two buttons: WhatsApp (with the topic already written in the message) and email.')])
pic('page-de.png', 15.5, 'The page in German, with the topic “Meine Shop-Seite einrichten” chosen.')
pic('calendar-de.png', 15.5, 'After “Freie Termine anzeigen”: your Google booking calendar appears in the white box (here a placeholder).')
pic('page-phone-fr.png', 7, 'The page on a phone, in French.')
note('A link can choose the topic for the visitor: add ?topic=intro, ?topic=setup, ?topic=live or ?topic=branding to the '
     'address. Example: send a shop owner …/p/termin-buchen.html?topic=setup and “Set up my shop page” is already ticked.')

h1('2. Make your booking calendar in Google Calendar')
para('A free Google account can have one booking page. One is enough: all four topics use it, and the page asks people '
     'to mention their topic when they book.')
steps([('Open ', 'calendar.google.com on a computer and sign in with the AfroKauf Google account (not your private one).'),
       ('Click ', '“+ Create” (top left) → “Appointment schedule”.'),
       ('Fill in the settings ', 'from the table below.'),
       ('Click “Next” ', 'and fill in the booking page part (table below).'),
       ('Click “Save”.', '')])
h3('Settings')
table(['Setting', 'What to choose', 'Why'], [
    ['Title', 'Gespräch mit AfroKauf', 'Shown on the booking page and in the emails. Short and clear for German visitors.'],
    ['Appointment duration', '30 minutes', 'Long enough for every topic. The page says 20 minutes for some topics; the extra time is your buffer.'],
    ['General availability', 'Weekly, e.g. Tue + Thu 10:00–12:00 and 15:00–17:00', 'Only times you can really keep. Start small; add more when bookings come.'],
    ['Scheduling window', 'Available now · max. 30 days in advance · min. 24 hours before', 'Nobody books for tomorrow morning while you sleep; you have a day to prepare.'],
    ['Adjusted availability', 'Block holidays and live-show Fridays', 'So nobody books during the live show.'],
    ['Booked appointment settings', 'Buffer time 15 min · max. 3 bookings per day (if your account shows these options)', 'Time to write notes between talks. Some options are only in paid plans – skip them if you don’t see them.'],
    ['Calendars checked for availability', 'Your AfroKauf calendar', 'Times when you already have something are hidden automatically.'],
], widths=[4, 6.5, 6])
h3('Booking page and form')
table(['Setting', 'What to choose', 'Why'], [
    ['Photo and name', 'The AfroKauf logo (profile picture) and “AfroKauf Verbund”', 'People see who they book with.'],
    ['Location and conferencing', 'Google Meet video conferencing', 'Every booking gets a video link automatically. For a phone call, just call the number instead.'],
    ['Description', 'The three-language text below', 'Explains the topics again on Google’s page.'],
    ['Booking form', 'First name, last name, email (always there). Add phone number if your account offers it.', 'You need a way to call back.'],
    ['Booking confirmation', 'On', 'The person gets an email with the time and the video link.'],
    ['Email reminders', 'On, 1 day before – only if your account offers it', 'Free accounts send only the confirmation. Then send a short WhatsApp reminder yourself (part 6).'],
], widths=[4, 6.5, 6])
h3('Description text (copy and paste)')
code('DE: Kostenloses Gespräch mit AfroKauf. Bitte schreiben Sie Ihr Thema und den Namen Ihres Ladens dazu: '
     'AfroKauf kennenlernen · Shop-Seite einrichten · Interview in der Live-Show · Branding-Tag.\n'
     'EN: Free talk with AfroKauf. Please add your topic and your shop name: Get to know AfroKauf · Set up my shop page · '
     'Live show interview · Branding day.\n'
     'FR : Échange gratuit avec AfroKauf. Indiquez votre sujet et le nom de votre boutique : Découvrir AfroKauf · '
     'Créer ma page boutique · Interview en direct · Journée image.')
warn('Use the AfroKauf Google account, not your private one. The confirmation emails come from that account and show its name.')

h1('3. Copy the calendar code into the page file')
steps([('In Google Calendar, ', 'click your new appointment schedule (it is in the calendar grid, or in the left list under “Booking pages”).'),
       ('Click “Share”. ', 'Choose “Website embed” → “Inline calendar” → “Copy”. You now have a code that starts with <iframe src="https://calendar.google.com/calendar/appointments/schedules/…'),
       ('Open the page file ', '“Termin buchen – page code (paste in Blogger).txt” from Drive › 09 Website (double-click; it opens in a text editor, or use Notepad).'),
       ('Find the SETTINGS part ', 'near the start of the <script> part. Replace PASTE_YOUR_GOOGLE_BOOKING_PAGE_HERE with the code you copied. Keep the quotes around it.'),
       ('Fill in WHATSAPP ', 'with the AfroKauf WhatsApp number: country code without + and without spaces, e.g. 4915112345678.'),
       ('Fill in EMAIL ', 'with the AfroKauf email address.')])
para('When you are done, the SETTINGS part looks like this (with your own code and numbers):')
code("var BOOKING = {\n"
     "  all: '<iframe src=\"https://calendar.google.com/calendar/appointments/schedules/AcZss…?gv=true\" style=\"border: 0\" width=\"100%\" height=\"600\" frameborder=\"0\"></iframe>',\n"
     "  intro: '', setup: '', live: '', branding: ''\n"
     "};\n"
     "var WHATSAPP = '4915112345678';\n"
     "var EMAIL = 'info@your-afrokauf-address.de';")
warn('The code from Google contains double quotes ("). That is fine, because it sits between single quotes (\'). '
     'Do not add line breaks inside it.')
note('If you only have the short link (https://calendar.app.google/…), you can paste that instead. Then the page shows a '
     'button “Kalender in neuem Tab öffnen” instead of the calendar inside the page. The inline code from step 2 is nicer.')

h1('4. Make the page in Blogger')
steps([('Blogger → Pages → “New page”.', ''),
       ('Title: ', 'Termin buchen (exactly like this, so the address becomes /p/termin-buchen.html – the website links already point there).'),
       ('Switch to HTML view: ', 'the < > icon top left (“HTML view”).'),
       ('Paste ', 'the whole content of the edited file. Delete anything that was there before.'),
       ('Click “Publish”.', ''),
       ('Open the page ', 'on your phone and computer: choose a topic → “Freie Termine anzeigen” → your free times appear.'),
       ('Test booking: ', 'book a time with a second email address, check the confirmation email, then cancel it in Google Calendar.')])
warn('Blogger sometimes changes code when you switch back to “Compose view”. After pasting, stay in HTML view and publish. '
     'For later changes, always edit in HTML view.')

h1('5. Add a paragraph to the Datenschutz page')
para('The page loads the Google calendar only after a click, and it tells visitors that data goes to Google. You still '
     'need to mention the booking on your Datenschutz page. A draft you can adapt (have it checked, e.g. with the '
     'data protection generator you used for the rest of the page – this is not legal advice):')
code('Terminbuchung über Google Kalender\n'
     'Auf unserer Seite „Termin buchen“ können Sie über den Terminplaner von Google Kalender einen Termin mit uns buchen. '
     'Anbieter ist Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland. Der Kalender wird erst geladen, '
     'wenn Sie auf „Freie Termine anzeigen“ klicken (Einwilligung, Art. 6 Abs. 1 lit. a DSGVO). Dabei werden Ihre IP-Adresse '
     'und technische Daten Ihres Browsers an Google übertragen. Die Angaben, die Sie bei der Buchung machen (Name, E-Mail-Adresse, '
     'ggf. Telefonnummer und Thema), verwenden wir, um den Termin vorzubereiten und durchzuführen (Art. 6 Abs. 1 lit. b DSGVO). '
     'Google kann Daten auch in die USA übertragen; Google ist nach dem EU-US Data Privacy Framework zertifiziert. '
     'Wir löschen Termindaten, sobald sie nicht mehr benötigt werden, spätestens nach 12 Monaten, soweit keine gesetzlichen '
     'Aufbewahrungspflichten bestehen. Ihre Einwilligung können Sie jederzeit für die Zukunft widerrufen. '
     'Mehr: https://policies.google.com/privacy')
note('The page links to /p/datenschutz.html. If your Datenschutz page has another address, change PRIVACY_PAGE in the SETTINGS part.')

h1('6. Make people find it')
table(['Where', 'What to do'], [
    ['Website footer', 'The new theme already has “Book a time” under “For shop owners”. If your site runs an older theme: '
                      'Layout → gadget “For shop owners” → add the line <li><a href="/p/termin-buchen.html">Book a time</a></li>.'],
    ['Website FAQ', 'The new theme already has “Can I talk to someone from AfroKauf?”. Older theme: Layout → “Questions and answers” → '
                   'copy the two lines from the new theme file.'],
    ['Website menu (optional)', 'Layout → the Menu gadget → add <li><a href="/p/termin-buchen.html">Termin buchen</a></li>.'],
    ['Instagram, Facebook, TikTok', 'Add the link to the link list of each profile, title “Termin buchen”.'],
    ['WhatsApp Business', 'Settings → Business tools → Greeting message: “… Termin für ein kostenloses Gespräch: <link>”.'],
    ['Founding circle sign-up sheet and visits', 'Show the page on your phone; book the next talk right there with the shop owner.'],
    ['Direct links', 'Send shop owners the link with the topic: ?topic=setup after a visit, ?topic=live for live guests, ?topic=branding before a branding day.'],
], widths=[4.5, 12])
para('The theme words “Book a time” and the FAQ answer are translated in all six website languages (Kiswahili, Amharic and '
     'Tigrinya are drafts, like the rest of those languages).')

h1('7. Every week')
bullets([('A new booking: ', 'Google puts it in your calendar and emails you. Read the topic, note the shop name.'),
         ('One day before: ', 'send a short WhatsApp: “Hallo …, wir sprechen morgen um … Uhr. Bis morgen! AfroKauf”. Free Google accounts send no reminder.'),
         ('After the talk: ', 'write the result into the CRM (Leads tab): shop, topic, next step, date.'),
         ('Can’t keep a time? ', 'Cancel it in Google Calendar – the person gets an email – and offer a new time on WhatsApp.'),
         ('Too many or too few bookings? ', 'Change the weekly availability in the appointment schedule. The website needs no change.')])

h1('8. Later (only if needed)')
bullets([('One booking page per topic: ', 'a paid Google plan (Google One Premium or Google Workspace) allows several appointment schedules, '
                                         'email reminders and more form questions. Then make one schedule per topic and paste each code into '
                                         'BOOKING.intro, BOOKING.setup, BOOKING.live and BOOKING.branding. Topics left empty keep using BOOKING.all.'),
         ('Booking at member shops: ', 'shops with hair or tailoring services could get their own “Book at this shop” button. '
                                       'A good benefit for members after the pilot.')])

h1('Checklist')
table(['✓', 'Step'], [[' ', s] for s in [
    'Appointment schedule made in the AfroKauf Google account (30 min, Google Meet, availability set)',
    'Inline embed code pasted into BOOKING.all; WHATSAPP and EMAIL filled in',
    'Blogger page “Termin buchen” published at /p/termin-buchen.html',
    'Test booking made and cancelled; confirmation email arrived',
    'Datenschutz page has the Google Calendar paragraph',
    'Link added to footer/FAQ (new theme), social profiles and WhatsApp greeting',
]], widths=[1, 15.5])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
