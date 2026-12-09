#!/usr/bin/env python3
"""Build "AfroKauf – Events and tickets: setup guide" (.docx → Google Doc).
    python3 build_events_guide_docx.py <out.docx> <folder with screenshots>
Screenshots come from afroshop-directory/tests/events_test.js (rendered emails and pages), the website preview
(event page, ticket box) and signup/sell-tickets.html. File names are listed in pic() calls below."""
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


doc.add_heading('AfroKauf – Events and tickets: setup guide', level=0)
para('With this, AfroKauf sells tickets for events of other organisers: concerts, parties, dinners, workshops, church '
     'and community events. The event appears in the AfroKauf shop like a product. Buyers reserve tickets, pay the '
     'organiser directly with PayPal, and get unique QR tickets by email. At the door any phone checks the tickets. '
     'AfroKauf earns a small fee per ticket and sends the invoice by itself.')
para('You need: the AfroKauf CRM Google Sheet with its Apps Script (the one behind “List your shop”), Blogger, and about '
     '45 minutes for the first setup. Everything runs on free Google tools.')
para('Last updated: 9 December 2026', bold_lead='')

h1('1. How it works in one page')
steps([('The organiser fills in the “Sell tickets” page ', 'on the website: event, flyer, ticket types, PayPal link, and ticks the agreement. '
        'They get the agreement as a PDF by email.'),
       ('You check the event ', '(is it real, is the flyer OK, are the prices clear) and put it on the website with one post.'),
       ('You set it “On sale”. ', 'The organiser gets two private links: the dashboard (sales live) and the door check.'),
       ('A buyer reserves tickets ', 'on the event page. The tickets are held for 48 hours. The buyer pays the organiser’s PayPal '
        'with the reservation number in the note.'),
       ('The organiser sees the money ', 'in PayPal and clicks “Paid” in the dashboard. The buyer gets one QR ticket per person by email.'),
       ('At the door ', 'a phone scans each QR code. A ticket works once. A second scan shows “Already used at 21:04”.'),
       ('The day after the event ', 'the CRM sends the organiser the final invoice for the AfroKauf fee (PDF, payable in 14 days).')])
pic('web-phone-two.png', 14, 'On the phone: the buyer chooses tickets (left) and gets the reservation number and the PayPal button (right).')

h3('Prices for organisers')
table(['What', 'Price', 'Notes'], [
    ['Founding organisers', '5 % per paid ticket', 'The first 5 organisers, until 30 June 2027. The rate stays for them.'],
    ['Standard', '8 % per paid ticket, at least 0,50 €', 'A 10 € ticket costs the organiser 0,80 €. A 5 € ticket costs 0,50 €.'],
    ['Free events', '0 €', 'Free tickets still get QR codes and the door check. Good for community events and a first test.'],
    ['Promotion package', '49 € per event', 'Live stream slot, two social media posts, posters in member shops where possible. Invoiced in advance.'],
    ['Refunded tickets', '0 €', 'No fee on tickets refunded before the invoice is made.'],
], widths=[4, 4.5, 8])
note('The money for tickets never passes through AfroKauf. You only send an invoice for the fee. That keeps you out of '
     'payment rules and makes the organiser trust the system: they see every euro in their own PayPal.')

h1('2. One-time setup in the CRM (Apps Script)')
para('The events system is three files in the same Apps Script project as the CRM. All files are in Drive › AfroKauf › '
     '09 Website › Sign-up form (and in the repository under afroshop-directory/signup).')
steps([('Open the CRM Sheet → ', 'Extensions → Apps Script.'),
       ('Code.gs: ', 'select everything in the existing Code.gs and replace it with “Apps Script code (Code.gs).txt”. Save (Ctrl+S).'),
       ('Add QR.gs: ', 'click “+” next to Files → Script → name it QR → paste the content of “Apps Script code (QR.gs).txt”. Save.'),
       ('Add Events.gs: ', 'the same way, name it Events → paste “Apps Script code (Events.gs).txt”. Save.'),
       ('Deploy a new version: ', 'Deploy → Manage deployments → the pencil icon → Version: “New version” → Deploy. '
        'The web app address stays the same, so all website forms keep working.'),
       ('Back in the Sheet, ', 'reload the page. Menu AfroKauf → “Set up the sheet (safe to run again)”. Allow the new permissions '
        '(Drive for flyers and invoices, sending email, triggers).'),
       ('Check: ', 'five new tabs (Organisers, Events, Reservations, Tickets, Invoices) and a new menu “Events & tickets”.')])
pic('sheet-menu.png', 16, 'The new “Events & tickets” menu and tabs. Most actions work on the row you selected.')
warn('After every change to a .gs file you must do “Deploy → Manage deployments → New version” again. Otherwise the website '
     'still talks to the old code. This is the most common reason for “my change does not work”.')

h3('Settings to fill in once (Settings tab)')
para('“Set up the sheet” added these rows at the bottom of the Settings tab. Most already have good values.')
table(['Setting', 'Value', 'What it does'], [
    ['Events: "Sell tickets" page address', '…/p/sell-tickets.html', 'Used in emails to organisers.'],
    ['Events: standard rate %', '8', 'Fee for new organisers.'],
    ['Events: founding organiser rate % / places / offer ends', '5 / 5 / 2027-06-30', 'The founding offer. The rate is saved on each organiser, so changing it later does not change old deals.'],
    ['Events: minimum commission per paid ticket (€)', '0,50', 'So cheap tickets still pay for the work.'],
    ['Events: promotion package price (€)', '49', ''],
    ['Events: hours to pay a reservation', '48', 'After this the reservation expires and the seats go back on sale.'],
    ['Events: email the organiser for every reservation?', 'Yes', 'The organiser knows to watch PayPal.'],
    ['Events: email me for every reservation?', 'No', 'Set Yes in the beginning if you want to watch everything.'],
    ['Events: send the final invoice the day after the event?', 'Yes', 'Sent at 09:00 the next day.'],
    ['Events: weekly invoices during pre-sale?', 'No', 'Yes = an invoice every Monday for tickets sold that week (for big events).'],
    ['Invoice: your legal name / address', 'Your name and address', 'Printed on every invoice. Required by law.'],
    ['Invoice: tax number (Steuernummer) or VAT ID', 'From your tax office', 'Required on invoices.'],
    ['Invoice: small business, no VAT (§ 19 UStG)?', 'Yes', 'If you are a “Kleinunternehmer”. Then the invoice has no VAT and says why.'],
    ['Invoice: VAT %', '19', 'Only used if the line above is No.'],
    ['Invoice: IBAN / PayPal link for paying invoices / days to pay', 'Your bank details · 14', 'How organisers pay your invoice.'],
], widths=[5.8, 3.7, 7])
warn('Ask your tax adviser (Steuerberater) once: Kleinunternehmer yes or no, and what to write on the invoice. '
     'This guide is not tax advice. The ticket money is the organiser’s income, only the fee is yours.')

h1('3. The website: new theme and the “Sell tickets” page')
para('The ticket box on event pages comes with the new theme. Install it first:')
steps([('Blogger → Theme → the arrow next to “Customise” → Backup ', '(keep the old theme file, just in case).'),
       ('Same menu → Restore → upload ', '“AfroKauf Blogger theme (upload in Blogger).xml” from Drive › 09 Website.'),
       ('Check Layout → Directory settings: ', 'crm_endpoint must be your Apps Script web app address (it already is if the shop cart sends orders to the CRM). '
        'Without it, event pages show no ticket box.')])
para('Then make the page where organisers send their events:')
steps([('Open ', '“Sell tickets – page code (paste in Blogger).txt” from Drive › 09 Website › Sign-up form.'),
       ('At the start of the <script> part, ', 'replace PASTE_YOUR_WEB_APP_URL_HERE with your Apps Script web app address '
        '(the same one as in “List your shop”, it ends with /exec). Fill in WHATSAPP with your number, e.g. 4915112345678.'),
       ('Blogger → Pages → New page, ', 'title: Sell tickets. Switch to HTML view (< > icon), paste everything, Publish. '
        'The address becomes /p/sell-tickets.html.'),
       ('Add the link ', 'to the footer gadget “For shop owners” or the menu: <li><a href="/p/sell-tickets.html">Sell tickets</a></li>.'),
       ('Test it: ', 'send a test event with your own email (choose a date in the future). Check the emails, then set its Status to Rejected.')])
pic('sell-en-desktop.png', 11, 'The “Sell tickets” page (English). It speaks German, English and French and follows the website’s language button.')
pic('sell-tickets-part.png', 14, 'Ticket types: one line each, with price, number and an optional “on sale until” date (for early bird).')
pic('sell-ok-part.png', 14, 'At the end: the agreement (opens on click), the agreement tick and the data protection tick. Both are required.')
note('The page shows the full organiser agreement. If you ever change the agreement in Events.gs, change the version in Settings '
     '(“Events: organiser agreement version”) and copy the new page code from the repository.')

h1('4. A new event comes in')
para('You get an email “New event: …”. The organiser gets a thank-you email with the agreement PDF.')
pic('email-organiser-received.png', 11, 'What the organiser receives right after sending the form.')
h3('Check the event (5 minutes)')
bullets([('Is the organiser real? ', 'Call or WhatsApp them once, especially the first time. Look at their Instagram or Facebook.'),
         ('Flyer: ', 'Drive › “AfroKauf event flyers”. Is it clear, not offensive, no fake brand logos?'),
         ('Prices and numbers: ', 'Ticket types column. Do the numbers fit the venue (Capacity)?'),
         ('PayPal link: ', 'open it. Does it show the organiser’s name? Ideally a business account.'),
         ('Not OK? ', 'Set Status to Rejected and write to the organiser why. Nothing is published.')])
h3('Put it on the website')
steps([('Select the event row ', 'in the Events tab → menu Events & tickets → “Show website post code”. A window shows the title, labels and code.'),
       ('Blogger → New post. ', 'Paste the title. Upload the flyer from Drive as the first picture.'),
       ('Switch to HTML view ', 'and paste the code under the picture. Labels: copy them from the window (e.g. Events, Tickets, Frankfurt).'),
       ('Publish. ', 'Copy the post address (open the post, copy from the address bar).'),
       ('Paste the address ', 'into the column “Event page link” of the event row.'),
       ('Set Status to “On sale” ', '(or menu “Put the selected event on sale”). The organiser gets the email with the dashboard and door links.')])
pic('email-organiser-on-sale.png', 11, 'The organiser’s “on sale” email with the private dashboard link and the door-check link.')
warn('The dashboard and door links are private keys. Anyone with them can mark payments or check people in. The email says so; '
     'remind organisers not to post them in groups.')

h1('5. Selling: what the buyer sees')
pic('web-event-desktop.png', 16, 'The event page with the flyer, the event details and the ticket box.')
pic('web-shop-with-event.png', 16, 'Ticketed events also appear in the shop with a “Buy tickets” button, next to the products.')
steps([('The buyer chooses ', 'a ticket type and the number (max. 10), types name and email, and ticks the data box.'),
       ('“Reserve tickets” ', 'holds the seats for 48 hours. Nobody can oversell: held seats count as sold.'),
       ('The buyer pays ', 'with the PayPal button (the amount is already filled in) and writes the reservation number in the note.'),
       ('Email: ', 'the buyer gets the payment steps again; the organiser gets “New reservation”.')])
pic('email-buyer-reserved.png', 11, 'The buyer’s reservation email with the amount, the deadline and the PayPal button.')
note('Free events skip the payment: the buyer gets the QR tickets right away.')

h1('6. Payment arrives: “Paid” sends the tickets')
para('The organiser (or you) checks PayPal. When a payment with the reservation number has arrived, click “Paid”:')
bullets([('Organiser: ', 'in the dashboard, button “Paid” next to the reservation.'),
         ('You: ', 'Reservations tab → set Status to Paid. Or select the row → menu “Mark the selected reservation as paid”.')])
para('The buyer then gets one QR ticket per person by email. Each ticket has its own number like AK-EV0001-CQD8H6.')
pic('email-buyer-tickets.png', 11, 'The tickets email: one QR code per person, also printable.')
pic('page-dashboard.png', 16, 'The organiser dashboard (here in German): sales per ticket type, waiting payments with “Paid” and “Cancel”, '
    'paid reservations, where buyers came from, and the door link.')
note('Payment came after the 48 hours? You can still set the expired reservation to Paid, as long as seats are free. '
     'Wrong person paid without a number? Ask them by email which reservation it was.')

h1('7. At the door')
steps([('Before the event: ', 'open the door link on each phone that checks tickets. Type a name like “Entrance 1”.'),
       ('Tap “Scan ticket” ', 'and point the camera at the QR code. Green = welcome. Red = already used (with time and phone) or not valid.'),
       ('Camera does not open? ', 'Use “Take a photo of the QR code” or type the ticket number.'),
       ('The counter ', 'at the top shows how many people are inside, live on all phones.')])
pic('door-three.png', 16, 'The door check: ready (left), a valid ticket (middle), the same ticket scanned again (right).')
para('Faster scanning: the AfroKauf Android app (AfroKauf-Shop-1.1.apk in Drive › 13 Shop Manager › Android app) opens the door link too. '
     'Install it, tap “Connect” and scan the QR code of the door link at the bottom of the dashboard. Its scanner works in every light. '
     'The app holds one link at a time: on a phone that also runs the Shop Manager, disconnect after the event and scan the Shop Manager QR code again.')
bullets([('Test before doors open: ', 'scan one ticket of your own, then check the counter.'),
         ('Internet: ', 'the door check needs mobile data. Ask the venue for Wi-Fi as a backup.'),
         ('Guest list as a backup: ', 'dashboard → “Email guest list” (a CSV file with all names and ticket numbers).')])

h1('8. Invoices for your fee')
para('The CRM counts the fee for every paid ticket. The day after the event at 09:00 it makes the final invoice '
     '(number AK-R-2027-0001 and so on), saves the PDF in Drive › “AfroKauf invoices” and emails it to the organiser, '
     'with a copy to you.')
pic('invoice.png', 12, 'An invoice PDF (small business, no VAT). Your name, address and tax number come from the Settings tab.')
bullets([('Promotion package: ', 'select the event → menu “Send the promotion invoice”. Send it before you start promoting.'),
         ('Invoice now: ', 'menu “Make a commission invoice now” (e.g. for a big pre-sale). Only tickets not yet invoiced are counted.'),
         ('Invoice paid: ', 'Invoices tab → Status Paid and the date in “Paid on”.'),
         ('Not paid after 14 days: ', 'send a friendly reminder, Status “Reminder sent”. Still not paid: Organisers tab → Status Blocked. '
          'A blocked organiser cannot send new events.')])

h1('9. Cancelled event, refunds')
bullets([('The organiser cancels: ', 'select the event → menu “Event cancelled: tell every buyer”. All buyers get an email; '
          'the organiser refunds them in PayPal (agreement, part 7).'),
         ('One buyer wants a refund: ', 'the organiser refunds in PayPal and clicks “Refunded” in the dashboard. The tickets stop working '
          'and there is no fee for them if they were not invoiced yet.'),
         ('Wrong reservation: ', '“Cancel” in the dashboard (only while waiting for payment). The seats go back on sale.')])

h1('10. Data protection (Datenschutz)')
para('Buyers tick a box that their details go to AfroKauf and the organiser. Marketing emails only go to buyers who ticked the '
     'second, optional box. Add a paragraph to the Datenschutz page (have it checked; this is not legal advice):')
code('Ticketverkauf für Veranstaltungen\n'
     'Wenn Sie über unsere Website Tickets reservieren, verarbeiten wir Ihren Namen, Ihre E-Mail-Adresse, optional Ihre '
     'Telefonnummer, die Reservierung und die Tickets, um den Kauf abzuwickeln, die Tickets zu senden und den Einlass zu prüfen '
     '(Art. 6 Abs. 1 lit. b DSGVO). Diese Daten erhält auch der jeweilige Veranstalter; er nutzt sie nur für diese Veranstaltung. '
     'Die Zahlung erfolgt direkt an den Veranstalter über PayPal (PayPal (Europe) S.à r.l. et Cie, S.C.A., Luxemburg); '
     'dafür gelten die Datenschutzhinweise von PayPal. Werbung per E-Mail senden wir und der Veranstalter nur, wenn Sie dem '
     'gesondert zugestimmt haben (Art. 6 Abs. 1 lit. a DSGVO); diese Einwilligung können Sie jederzeit widerrufen. '
     'Reservierungs- und Ticketdaten löschen wir 3 Monate nach der Veranstaltung, soweit keine gesetzlichen Aufbewahrungspflichten '
     '(z. B. für Rechnungen) bestehen.')
note('Delete old buyer data: 3 months after an event, filter the Reservations and Tickets tabs by that Event ID and clear name, '
     'email and phone (keep numbers and amounts for the invoices).')

h1('11. Finding organisers')
bullets([('Presentation: ', '“AfroKauf – Sell your tickets (organiser deck)” in English, German and French, with a spoken script. '
          'Present it in 10 minutes in a call or at a meeting.'),
         ('Founding offer: ', 'only the first 5 organisers get 5 % for good. Say it honestly: it is limited.'),
         ('Start free: ', 'offer a free community event first. The organiser sees the door check working, without risk.'),
         ('Source links: ', 'give each channel its own link, e.g. …/afrobeats-night.html?from=instagram, ?from=live, ?from=whatsapp. '
          'The dashboard counts tickets per source. That proves to organisers what AfroKauf brings them.'),
         ('Agreement: ', 'the organiser ticks it on the form and gets the PDF. For a talk, send them the agreement document '
          '(Drive › 16 Events and tickets) in their language beforehand.')])

h1('12. Problems and answers')
table(['Problem', 'Answer'], [
    ['The website shows no ticket box', 'Is the new theme installed and crm_endpoint set in Directory settings? Status must be On sale, the post code must contain data-tickets="yes", and the event must be in the future. Deployed a New version?'],
    ['The ticket box says “Ticket sales start soon.”', 'The event is still New. Set it On sale.'],
    ['Buyer did not get the tickets', 'Check spam. Then select the reservation → “Send the tickets again”.'],
    ['Organiser lost the links', 'Select the event → “Show the organiser and door links” and send them again.'],
    ['Too many emails today', 'Free Gmail sends about 100 emails a day from scripts. For big events use a Google Workspace account (1 500 a day).'],
    ['Wrong price or number of tickets', 'Change the Ticket types cell (format: Name | price | number | until | note, one line each). Never lower below the tickets already sold.'],
    ['Door camera does not start', 'Use “Take a photo of the QR code”, or the Android app. Allow the camera in the browser settings.'],
], widths=[5, 11.5])

h1('Checklist')
table(['✓', 'Step'], [[' ', s] for s in [
    'Code.gs replaced, QR.gs and Events.gs added, New version deployed',
    'New Blogger theme restored; crm_endpoint set in Directory settings',
    '“Set up the sheet” run: five new tabs and the Events & tickets menu are there',
    'Invoice settings filled in after talking to the tax adviser',
    '“Sell tickets” page published with ENDPOINT and WHATSAPP filled in, linked in the footer',
    'Test event sent, checked, put on sale, a ticket reserved, marked Paid, scanned at the “door”, then rejected/cancelled',
    'Datenschutz page has the ticket paragraph',
    'Android app 1.1 installed on the door phone(s)',
    'First organiser contacted with the deck and the agreement',
]], widths=[1, 15.5])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
