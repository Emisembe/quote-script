"""Builds the setup guide (.docx with pictures) that is uploaded to Google Drive as a Google Doc.

Run after `node tests/e2e.js` has made the pictures:  python3 guide/build_guide.py
"""
import io
import os
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, 'screens')
OUT = os.path.join(HERE, 'Cooperative-Manager-Setup-Guide.docx')
GREEN = RGBColor(0x1B, 0x5E, 0x20)

doc = Document()
st = doc.styles['Normal']
st.font.name = 'Arial'
st.font.size = Pt(11)
for s in ('Heading 1', 'Heading 2', 'Heading 3', 'Title'):
    doc.styles[s].font.name = 'Arial'
    doc.styles[s].font.color.rgb = GREEN
sec = doc.sections[0]
sec.left_margin = sec.right_margin = Inches(0.9)
sec.top_margin = sec.bottom_margin = Inches(0.8)


def jpeg(name, width):
    im = Image.open(os.path.join(SHOTS, name)).convert('RGB')
    if im.width > width:
        im = im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=80, optimize=True)
    buf.seek(0)
    return buf


def h1(t): doc.add_heading(t, level=1)
def h2(t): doc.add_heading(t, level=2)
def h3(t): doc.add_heading(t, level=3)


def p(text, bold_lead=None, italic=False, size=None):
    para = doc.add_paragraph()
    if bold_lead:
        para.add_run(bold_lead).bold = True
    r = para.add_run(text)
    r.italic = italic
    if size:
        r.font.size = Pt(size)
    return para


def rich(parts, style=None):
    """parts: list of (text, 'b'|'i'|'c'|'') ; c = code font."""
    para = doc.add_paragraph(style=style)
    for text, f in parts:
        r = para.add_run(text)
        if 'b' in f: r.bold = True
        if 'i' in f: r.italic = True
        if 'c' in f:
            r.font.name = 'Courier New'
            r.font.size = Pt(10)
    return para


def bullets(items):
    for it in items:
        if isinstance(it, list):
            rich(it, 'List Bullet')
        else:
            doc.add_paragraph(it, style='List Bullet')


def steps(items):
    """Numbered steps that restart at 1 for every group (numbers written as text, so Google Docs keeps them)."""
    for n, it in enumerate(items, 1):
        parts = it if isinstance(it, list) else [(it, '')]
        para = rich([('%d.  ' % n, 'b')] + parts)
        para.paragraph_format.left_indent = Inches(0.35)
        para.paragraph_format.first_line_indent = Inches(-0.25)
        para.paragraph_format.space_after = Pt(4)


def shade(cell, color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), color)
    tcPr.append(shd)


def box(title, text, color='FFF3E0'):
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = t.rows[0].cells[0]
    shade(c, color)
    para = c.paragraphs[0]
    para.add_run(title + ' ').bold = True
    para.add_run(text)
    doc.add_paragraph()


def code(text):
    t = doc.add_table(rows=1, cols=1)
    c = t.rows[0].cells[0]
    shade(c, 'F1F3F4')
    r = c.paragraphs[0].add_run(text)
    r.font.name = 'Courier New'
    r.font.size = Pt(10)
    doc.add_paragraph()


FIG = [0]


def numbered(text):
    """Captions are numbered in order: 'Figure 7. ...'."""
    FIG[0] += 1
    return 'Figure %d. %s' % (FIG[0], text)


def caption(text):
    text = numbered(text)
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = para.add_run(text)
    r.italic = True
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor(0x55, 0x55, 0x55)


def picture(name, text, width_in=6.6, px=1600):
    doc.add_picture(jpeg(name, px), width=Inches(width_in))
    doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
    caption(text)


def phones(pairs):
    """Two phone screenshots side by side with captions."""
    t = doc.add_table(rows=2, cols=len(pairs))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, (name, text) in enumerate(pairs):
        c = t.rows[0].cells[i]
        c.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        c.paragraphs[0].add_run().add_picture(jpeg(name, 560), width=Inches(2.5))
        cp = t.rows[1].cells[i].paragraphs[0]
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = cp.add_run(numbered(text))
        r.italic = True
        r.font.size = Pt(9)
    doc.add_paragraph()


def table(head, rows, widths=None):
    t = doc.add_table(rows=1, cols=len(head))
    t.style = 'Table Grid'
    for i, h in enumerate(head):
        c = t.rows[0].cells[i]
        shade(c, 'E8F1E4')
        c.paragraphs[0].add_run(h).bold = True
    for r in rows:
        cells = t.add_row().cells
        for i, v in enumerate(r):
            cells[i].paragraphs[0].add_run(str(v))
    if widths:
        for row in t.rows:
            for i, w in enumerate(widths):
                row.cells[i].width = Inches(w)
    doc.add_paragraph()


# =====================================================================================
doc.add_heading('Cooperative Manager: Setup and User Guide', level=0)
p('A cooperative system for any farm product, built on Google Sheets, Google Apps Script and an Android phone app that works offline.', italic=True)
p('Version 3.1 · December 2026', size=9)

h1('1. What this system does')
p('Many small farmers can supply together what one farm cannot. This system lets a cooperative run that '
  'from a Google Sheet and the members’ own Android phones. It works the same for animals, crops, mushrooms, eggs, milk or honey:')
bullets([
    'Farmers record their batches (300 broiler chickens, 12 pigs, a field of 1,500 cabbages, 200 mushroom bags, 500 laying hens), daily data and harvests on the phone, even without signal.',
    'Farmers request inputs (chicks, seedlings, feed, spawn, vaccines). The office approves and delivers them, and the cost is charged to the farmer’s account.',
    'When a buyer orders more than one farm can supply (for example 1,500 kg of chicken or 800 cabbages), the office shares the order fairly among the farmers: first from produce already harvested and in store, then from what will be ready on farms in time. Farmers confirm or decline their share in the app.',
    'On delivery, each farmer is credited for their share, minus the cooperative’s commission. Statements and invoices are made as PDF files; the invoice lists which farms supplied the order (traceability).',
    'Other money (membership fees, share capital, bonuses, loans) is recorded in the same member account.',
    'A live Dashboard shows, per product, what is on farms, what will be ready in 30 days, losses, what was harvested, what is in store, and how much of the open orders is still to be shared.',
    'Seven products are set up as examples (broiler chicken, pigs, goats, beef cattle, cabbages, oyster mushrooms, eggs). You add any other product as a row in the Sheet, with its own questions, units and quality grades, without changing code.',
    'Field officers can record for members who have no smartphone, from their own phone. Records can carry a photo and the GPS location.',
    'Buyers can pay a deposit, pay in parts or on credit (with a due date); any payment method (cash, bank, M-Pesa, MTN MoMo ...). Members are paid one by one or all together from a payout list.',
    'Orders for eggs, milk or mushrooms can be promised from expected harvests, not only from produce already picked.',
    'Everything is in English, Kiswahili or French: the phone app, the Sheet menu, the messages, the invoices, statements and emails. Each member and buyer can have their own language, and you can add any other language or change any word in the Sheet (Texts tab).',
    'Optional office staff rights (who may record payments, payouts ...), and archiving of old records.',
])
picture('00-system-diagram.png', 'How the parts fit together.')

h2('Who is who: members, field officers and the office')
table(['Word in this guide', 'Who it is', 'What they use'], [
    ['Member (farmer)', 'A person in the cooperative who produces: keeps chickens, grows cabbages, picks mushrooms ...', 'The member app on their own Android phone'],
    ['Field officer', 'A cooperative worker (extension officer, collector, lead farmer) who visits members without a smartphone and records for them', 'The same member app, logged in with their own ID; they choose "Working for: <member>"'],
    ['The office', 'The cooperative’s staff who run it day to day: manager, accountant, sales clerk, secretary. They may sit in one office or each work from their own laptop', 'The Google Sheet and its "Cooperative" menu (in a browser, on a computer)'],
    ['Buyer', 'A shop, hotel, school, trader or processor that orders from the cooperative', 'Nothing: they get invoices (PDF) from the office'],
], widths=[1.4, 3.1, 2.1])
p('So "office side" means everything done in the Google Sheet: adding members, approving input requests, sharing orders, recording payments, making invoices. '
  '"Office language" is the language of that side (Settings > Language), which can differ from each member’s own language on the phone.')

h2('Cost')
p('Everything runs on free services: a Google account (Sheets + Apps Script), and GitHub Pages (or Netlify / Cloudflare Pages) to host the phone app. '
  'No Play Store account is needed: farmers install the app from Chrome. A free Gmail account can send about 100 emails a day '
  '(Google Workspace about 1,500), which matters only for emailing PINs and statements.')

h2('About the pictures in this guide')
p('The phone pictures are real screenshots of the app, taken while it ran against the real server code with demo data. '
  'The spreadsheet pictures are drawn from the same test data to show the layout of each tab; your Sheet will look the same, with Google’s own toolbar. '
  'Google’s own screens (Apps Script editor, deployment dialogs) change often, so they are described in words, step by step.')

# -------------------------------------------------------------------------------------
h1('2. What you need before you start')
table(['Item', 'Why', 'Notes'], [
    ['A Google account', 'Owns the Sheet and runs the server script', 'Best: a separate account for the cooperative (e.g. coop.office@gmail.com), not a personal one'],
    ['The code files', 'Server script and phone app', 'In the repository: folder apps-script/ (7 .gs files + appsscript.json) and folder docs/ (the phone app)'],
    ['A GitHub account (free)', 'Hosts the phone app on the internet', 'Or Netlify / Cloudflare Pages: drag and drop the docs folder'],
    ['Android phones with Chrome', 'For the members', 'Android 8 or newer. iPhones also work in Safari.'],
    ['About 1 hour', 'First setup', 'Later changes take minutes'],
], widths=[1.5, 2.1, 3.0])

# -------------------------------------------------------------------------------------
h1('3. Set up the Google Sheet and the server script')
h2('Step 3.1: Create the Sheet')
steps([
    'Go to sheets.google.com (signed in with the cooperative’s Google account) and create a Blank spreadsheet.',
    'Click the title "Untitled spreadsheet" and name it, for example "Cooperative Manager".',
])
h2('Step 3.2: Add the script files')
steps([
    [('In the Sheet, open ', ''), ('Extensions > Apps Script', 'b'), ('. A new tab opens with the script editor and one file called Code.gs.', '')],
    'Click "Untitled project" at the top and name it "Cooperative Manager".',
    [('Rename ', ''), ('Code.gs', 'c'), (' to ', ''), ('Config', 'c'), (' (three dots next to the file > Rename). Delete everything in it and paste the whole content of ', ''), ('apps-script/Config.gs', 'c'), ('.', '')],
    [('Click the ', ''), ('+', 'b'), (' next to "Files" > Script, name it ', ''), ('Util', 'c'), (' and paste ', ''), ('apps-script/Util.gs', 'c'), ('. Do the same for ', ''),
     ('Auth', 'c'), (', ', ''), ('Api', 'c'), (', ', ''), ('Admin', 'c'), (', ', ''), ('Production', 'c'), (' and ', ''), ('Texts', 'c'), ('. You now have 7 files.', '')],
    [('Click the gear icon (', ''), ('Project Settings', 'b'), (') on the left. Tick ', ''), ('Show "appsscript.json" manifest file in editor', 'b'),
     ('. Set the ', ''), ('Time zone', 'b'), (' to your country (for example Africa/Nairobi or Europe/Berlin). Use the same time zone in the Sheet: ', ''),
     ('File > Settings > Time zone', 'b'), ('. Setup warns you if they differ, because dates could shift by a day.', '')],
    [('Back in the Editor, open ', ''), ('appsscript.json', 'c'), (' and replace its content with ', ''), ('apps-script/appsscript.json', 'c'),
     ('. Then change the line ', ''), ('"timeZone": "Etc/UTC"', 'c'), (' to your zone as well.', '')],
    'Click the disk icon (Save project).',
])
box('Tip:', 'Copy each file in full. If one file is missing or cut off, the menu will not appear or you will see "... is not defined".', 'E3F2FD')

h2('Step 3.3: Create the tabs')
steps([
    'Go back to the Sheet tab in your browser and reload the page (F5). After a few seconds a new menu "Cooperative" appears at the top, after "Help".',
    [('Click ', ''), ('Cooperative > Set up / repair sheets', 'b'), ('.', '')],
    'Google asks for permission the first time: click Continue, choose the cooperative account. Because this is your own script and not an app from the Google store, Google shows "Google hasn’t verified this app". Click Advanced > Go to Cooperative Manager (unsafe) > Allow. This is normal for your own scripts.',
    'Click Set up / repair sheets again if it stopped at the permission step. A message lists the tabs it created.',
])
picture('20-cooperative-menu.png', 'The Cooperative menu that the script adds to the Sheet, here in English. With Settings > Language = Kiswahili it reads Ushirika, Wanachama, Oda ... (illustration).', 6.0)
p('You now have these tabs:')
table(['Tab', 'What it holds', 'Who fills it'], [
    ['Dashboard', 'Live key figures and the supply / demand table per product', 'Automatic (formulas)'],
    ['Members', 'Member list, IDs, PINs, products, capacity', 'Office types names; script makes IDs + PINs'],
    ['Batches', 'Every batch (a flock, a pen, a field, a set of mushroom bags) with live totals', 'Phones (new batch) + script'],
    ['Daily Records', 'One row per answer from the phones', 'Phones'],
    ['Input Requests', 'Requests for chicks, seedlings, feed, vaccines ...', 'Phones; office approves / delivers'],
    ['Harvests', 'What was harvested: units taken out, amount, grade, for sale or not', 'Phones and order deliveries'],
    ['Buyers, Orders', 'Customers and their orders', 'Office'],
    ['Allocations', 'Each farmer’s share of each order, from store or from the farm', 'Script; farmers confirm in the app'],
    ['Buyer Payments', 'Every payment received from buyers: deposits, part payments, full payments, with method and reference', 'Script (from the menu)'],
    ['Ledger', 'Member money: sales, commission, input charges, payouts, other entries, with payment method and reference', 'Script and office'],
    ['Payout List', 'A list to pay many members at once (cash day, bank or mobile-money bulk file)', 'Script; office adjusts "Pay Now"'],
    ['Product Types, Record Fields, Input Catalog', 'What the cooperative produces, what farmers record, what inputs exist', 'Office (starter rows included)'],
    ['Settings', 'Name, currency, commission %, app link ...', 'Office'],
    ['Texts', 'Every word of the app, menu, messages, PDFs and emails: one column each for English, Kiswahili, Français, and any language you add', 'Filled by setup; office may change any word'],
    ['Office Staff', 'Optional: who in the office may do what. Empty = everyone with access to the Sheet may do everything', 'Office (optional)'],
    ['Devices (hidden)', 'Logged-in phones (only a fingerprint of each login, no PINs)', 'Automatic'],
], widths=[1.6, 2.9, 2.1])

h2('Step 3.4: Fill in the Settings tab')
table(['Key', 'What to write'], [
    ['Cooperative Name', 'Your name, e.g. "Hill Farmers Cooperative"'],
    ['Currency', 'Any code or symbol, e.g. KES, UGX, NGN, GHS, ZAR, EUR, GBP, USD, €'],
    ['Currency Decimals', '2 for currencies with cents; 0 for currencies without (e.g. UGX, RWF)'],
    ['Commission %', 'Share of each sale kept by the cooperative, e.g. 5'],
    ['App URL', 'Fill in after step 5 (the address of the phone app)'],
    ['Login Days', 'How long a phone stays logged in (default 180)'],
    ['Ready Window Days', 'Animals or crops ready up to this many days after an order’s delivery date can still get a share (default 7)'],
    ['Contact Phone', 'Office number shown in the app'],
    ['Language', 'Language of the office side and the default for members: English, Kiswahili, Français, or a language you add to the Texts tab'],
    ['Payment Methods', 'Ways money is paid, separated by |: Cash|Bank transfer|M-Pesa|MTN MoMo|Airtel Money|Cheque. Change freely; it is a suggestion list, other words are accepted.'],
    ['Default Payment Days', 'Days a buyer has to pay after delivery (14). A buyer’s own Payment Days (Buyers tab) wins. 0 = pay on delivery.'],
    ['Forecast Share %', 'How much of the expected production of eggs, milk, mushrooms ... may be promised to buyers before it is picked (70). 0 = sell only what is harvested.'],
    ['Capture GPS', 'Yes: phones add their location to new batches, records and harvests (if the member allows it on the phone)'],
    ['Photos', 'Yes: one photo can be added to a daily record or a harvest (saved in Google Drive)'],
    ['Archive After Days', 'Records of finished batches older than this can be moved to an archive file (365)'],
], widths=[1.8, 4.8])
p('Documents Folder ID and Photos Folder ID are filled in by the system the first time it saves a PDF or a photo.', size=9)
box('Practise first:', 'Cooperative > Demo data > Load demo data adds 5 demo farmers (IDs DEMO-1 to DEMO-5 with PINs 111111, 222222, 333333, 444444, 555555) '
    'and a field officer (DEMO-6, PIN 666666) who records for DEMO-3 and DEMO-4. DEMO-5 uses the app in Kiswahili. They have chicken, pigs, cabbages and mushrooms, 46 kg of mushrooms already in store, and 3 open orders (chicken by kg, mushrooms by kg, cabbages by head). '
    'Use them to try everything in this guide, then remove them with Cooperative > Demo data > Remove demo data before you start for real.', 'E8F5E9')

# -------------------------------------------------------------------------------------
h1('4. Publish the server (web app)')
steps([
    [('In the Apps Script editor click ', ''), ('Deploy > New deployment', 'b'), ('.', '')],
    [('Click the gear next to "Select type" and choose ', ''), ('Web app', 'b'), ('.', '')],
    [('Description: "Cooperative API". ', ''), ('Execute as: Me', 'b'), ('. ', ''), ('Who has access: Anyone', 'b'), ('.', '')],
    'Click Deploy and allow access if asked.',
    [('Copy the ', ''), ('Web app URL', 'b'), ('. It looks like ', ''), ('https://script.google.com/macros/s/AKfy.../exec', 'c'), ('. Keep it: the phone app needs it.', '')],
    'Test it: paste the URL in a browser. You should see a short text starting with {"ok":true,"app":"Cooperative Manager API" ...}.',
])
box('Why "Anyone"?', 'The phones are not signed in to Google, so the server must accept calls from anyone. That does not open your Sheet: '
    'the Sheet stays private, and the server only answers a member who sends a correct ID and PIN (or a valid login from an earlier PIN check). '
    'Wrong PINs are counted and blocked after 5 tries for 10 minutes.', 'E3F2FD')
box('Important when you change the code later:', 'Use Deploy > Manage deployments > pencil icon > Version: New version > Deploy. '
    'This keeps the same URL. "New deployment" would make a new URL, and every phone would have to be updated.')

# -------------------------------------------------------------------------------------
h1('5. Put the phone app online')
p('The app is a set of small files in the docs folder (index.html, app.js, texts.js, styles.css, sw.js, manifest.webmanifest, config.js, icons). '
  'They must be on a website with https so phones can install them.')
h2('Step 5.1: Connect the app to your server')
p('Open docs/config.js in a text editor and paste your Web app URL between the quotes:')
code("window.COOP_CONFIG = {\n  API_URL: 'https://script.google.com/macros/s/AKfy.../exec'\n};")
h2('Step 5.2 (option A): GitHub Pages, free')
steps([
    'On github.com create a new repository, e.g. "coop-app". Free GitHub Pages needs a Public repository (private needs a paid plan). The app files contain no passwords: the server URL alone gives no access to data.',
    'Click "uploading an existing file" and drag in everything inside the docs folder (including the icons folder and the empty .nojekyll file). Commit.',
    [('Repository ', ''), ('Settings > Pages', 'b'), (': Source "Deploy from a branch", Branch ', ''), ('main', 'c'), (', folder ', ''), ('/ (root)', 'c'), (', Save.', '')],
    [('After 1–2 minutes the app is at ', ''), ('https://YOUR-USERNAME.github.io/coop-app/', 'c'), ('.', '')],
])
p('If you keep the whole project in one repository instead, choose the folder /docs in step 3.', italic=True)
h2('Step 5.2 (option B): Netlify or Cloudflare Pages')
p('Create a free account, choose "Deploy manually" / "Upload assets", and drag the docs folder in. You get an https address straight away.')
h2('Step 5.3: Save the address')
p('Write the app address in the Settings tab, key "App URL". It goes into the PIN emails.')

# -------------------------------------------------------------------------------------
h1('6. Add members and give them their PIN')
steps([
    [('In the ', ''), ('Members', 'b'), (' tab, type one row per farmer, leaving ID and PIN empty: Full Name, Email (optional), Phone, Location, ', ''),
     ('Products', 'b'), (' (codes from the Product Types tab, e.g. ', ''), ('CHICKEN', 'c'), (' or ', ''), ('CABBAGE,MUSHROOM', 'c'),
     ('; leave empty to allow all), Capacity per Cycle (how many units they can manage per cycle).', '')],
    [('Click ', ''), ('Cooperative > Members > Create IDs and PINs for new members', 'b'), ('. Every new row gets an ID like ', ''), ('MEM-20261208-143005', 'c'), (' and a 6-digit PIN.', '')],
    [('Click ', ''), ('Cooperative > Members > Email login PINs (not yet sent)', 'b'), ('. Each member with an email gets one email with the app link, ID and PIN. Run it again any time: people already emailed are skipped.', '')],
    'Members without email: give them the ID and PIN on a small card or by SMS, in person.',
])
p('More Members columns (all optional):')
table(['Column', 'What to write'], [
    ['Role', 'Member (default) or Officer (a field officer, see “Field officers” in section 8)'],
    ['Officer ID', 'For a member without a smartphone: the ID of the field officer who records for them (several separated by commas). For an officer: ALL lets them record for every member.'],
    ['Language', 'The member’s own language for the app, statements and emails (English, Kiswahili, Français ...). Empty = Settings > Language.'],
    ['Payment Method, Payment Account', 'How the member is usually paid, e.g. M-Pesa and +254 7..., or Bank transfer and the account number. Used for payouts and the payout list.'],
], widths=[1.8, 4.8])
picture('21-sheet-members.png', 'Members tab: the script fills the ID and PIN; Role, Officer ID, Language and payment details are yours to fill (illustration from demo data).')
bullets([
    'Two members sharing one email address (a household): write "Shared email" in their Notes; they get one email with both logins. Without that note, a second member with the same email is refused, so nobody is registered twice.',
    'Lost or leaked PIN: select the member’s row > Cooperative > Members > Reset PIN of selected member. The old PIN and every phone logged in with it stop working at once.',
    'A member leaves: set Status to "Left" or "Suspended". Their phone is logged out at its next sync.',
])
box('Keep the Sheet private.', 'Never share the Sheet with members: it contains every PIN. Members only ever use the app.', 'FDECEA')

# -------------------------------------------------------------------------------------
h1('7. Install the app on an Android phone')
p('There are two ways. Both are the same app with the same screens; a cooperative can use both at once.')
table(['', 'A: from Chrome (web app)', 'B: Android app file (APK)'], [
    ['What the member gets', 'A link (in the PIN email or by SMS/WhatsApp)', 'A file, "Cooperative Member App 3.0.0.apk", from the Drive folder or sent by WhatsApp'],
    ['What the office must do first', 'Put the phone app online (section 5)', 'Nothing more than section 4: give members the server address (the /exec link)'],
    ['Updates', 'Automatic', 'Install the new APK over the old one (data and login are kept)'],
    ['Best for', 'Most members', 'Phones where Chrome’s "Install app" is missing or confusing, or a cooperative that does not want to host the app'],
], widths=[1.6, 2.5, 2.5])
h2('7.1 Way A: from Chrome')
steps([
    'Open the app link (from the email) in Chrome.',
    'Type the Member ID and PIN and tap Log in. The first login needs internet.',
    'Install: tap Chrome’s menu (three dots) > "Add to Home screen" or "Install app". An icon appears like any other app. (If the app shows a green "Install this app on the phone" button, tap that.)',
    'From now on the app opens without internet. The phone stays logged in (180 days by default) until the member taps Log out or the office resets the PIN.',
])
phones([('01-login.png', 'Login with member ID and PIN.'), ('02-home.png', 'Home screen of a chicken farmer: big buttons and active batches.')])

h2('7.2 Way B: the Android app file (APK)')
p('The APK is in the Drive folder "Cooperative Manager > 6 Android app (APK)". It contains the member app and the demo. It is not in the Google Play Store, so Android asks once whether to allow it.')
steps([
    'Send the APK to the member’s phone (WhatsApp, Bluetooth, or open the Drive folder on the phone) and tap it.',
    'Android says the app is from an unknown source: tap Settings, turn on "Allow from this source" for the app you opened it with (Drive, WhatsApp, Files), go back and tap Install. If Play Protect warns about an unknown developer, tap "More details" > "Install anyway". This is normal for apps not from the Play Store.',
    'Open the app ("Cooperative", with the green barn icon). The first time it asks for the server address: paste the web app link from step 4 (it starts with https://script.google.com/ and ends in /exec). The office can send it by WhatsApp or SMS so members can copy and paste it. The app checks it and says "Connected".',
    'Log in with the Member ID and PIN, as in way A. From then on it works without internet, like the web app.',
    'If the address ever changes, tap "Server settings" under the login form.',
])
phones([('36-apk-setup.png', 'First start of the APK: paste the server address, or try the demo.'), ('37-apk-login.png', 'Then the usual login, with "Server settings" below it.')])
box('Keep the signing key safe:', 'The APK is signed with a key that is in the backup folder ("Signing key – keep private"). An update of the app installs over the old one only if it is signed with the same key. Do not share the key or its passwords.', 'FFF3E0')

h2('Try the demo first')
p('The Drive folder "5 Demo app" (and the "Try the demo" button in the APK) has a working demo with made-up farmers: a guided tour, the member app and a live copy of the office Sheet side by side. '
  'It needs no Google account or internet. Use it to show members and the board how the system works before you set it up.')

# -------------------------------------------------------------------------------------
h1('8. Daily use by farmers')
p('The app shows each farmer only their own products, with that product’s own words: "birds" and "Deaths" for chicken, '
  '"plants" and "Plants lost" for cabbages, "bags" and "Bags spoiled" for mushrooms.')
h2('Record today')
p('Tap Record today, choose the batch, answer the questions and tap Save record. The questions come from the Record Fields tab, so each product has its own. '
  'A chicken farmer records deaths, feed, weight and health; a cabbage farmer the work done, pests and rain; a mushroom grower the kilos picked, spoiled bags, humidity and temperature.')
phones([('03-record-form.png', 'Daily record for a chicken batch.'), ('04-offline-saved.png', 'No signal: the record is saved on the phone ("Offline (1 saved)", "Waiting to send").')])
h2('Working without signal')
p('Everything a farmer saves is kept on the phone first. The pill at the top right shows the state:')
table(['Pill', 'Meaning'], [
    ['All sent (white)', 'Everything is on the server'],
    ['2 to send (orange)', 'Saved on the phone, will be sent automatically'],
    ['Offline (grey)', 'No connection; records are safe on the phone'],
    ['Sending... (blue)', 'Sending now'],
], widths=[2.0, 4.6])
p('When signal comes back the app sends by itself (also every 5 minutes and each time it is opened). Tapping the pill sends at once. '
  'Each record has its own code, so even if a record is sent twice it is saved only once. '
  'If the server refuses a record (for example more losses than units left), it appears under "Needs your attention" with the reason, and the farmer can delete it and enter it again.')
phones([('05-synced.png', 'Back online: "All sent"; the batch now shows the new weight.'), ('10-batches.png', 'All my batches with live totals.')])
h2('Start a new batch')
p('When a new cycle starts (chicks arrive, a field is planted, mushroom bags are spawned): New batch > product, start date, how many units. '
  'The app shows when the batch should be ready (from Cycle Days in Product Types).')
h2('Request inputs')
p('Request inputs > choose the item, the quantity and (optionally) the batch. The app shows the estimated cost. '
  'The request status (Requested, Approved, Delivered, Rejected) is shown under "My recent requests". '
  'If the batch is organic and the item is not organic-approved, the app asks the farmer to confirm, and the request reaches the office with a warning in its Notes.')
phones([('06-new-batch.png', 'New batch with expected ready date.'), ('07-request-inputs.png', 'Input request with estimated cost and status list.')])
h2('Order shares')
p('When the office shares a buyer’s order, the farmer sees their part: quantity, value, delivery date, and either the estimated number of units to take from the farm or "From your harvested stock". '
  'They tap "I can deliver" or "I cannot". If they cannot, the office shares that part with other farmers.')
h2('My account')
p('Shows what the cooperative owes the farmer (sales minus commission, inputs received, payouts and other entries), with the latest entries.')
phones([('08-order-share.png', 'A proposed share of a 1,500 kg chicken order, and an earlier delivered one.'), ('09-account.png', 'Account balance and entries.')])
h2('Harvest')
p('Harvest records what was harvested: the amount in the product’s sale unit (kg, heads, trays ...), how many units were taken out of the batch, the quality grade, '
  'and whether it goes to the cooperative store for sale. For animals and crops the app suggests the amount from the number taken out (for example 20 birds × 2.2 kg). '
  'Produce marked "For sale through the cooperative" can then be shared to buyers. What is delivered straight from the farm for an order is counted by the office automatically.')
phones([('11-harvest.png', 'Harvest of 20 birds: the app suggests 44 kg.'), ('14-mushroom-harvest.png', 'Harvest for a mushroom grower: the bags stay in the batch.')])

h2('The same app for a mushroom grower, in Kiswahili')
p('Products that keep producing (mushroom bags, laying hens, dairy cows, beehives) are of kind "Yield": the units stay in the batch and their output is harvested again and again. '
  'Here the kilos picked are part of the daily record and go straight into the cooperative store for sale. The farmer sees what is in store, and order shares can come from that store. '
  'This demo member has Language = Kiswahili in the Members tab, so the whole app is in Kiswahili for her (the product names and questions are as the office wrote them in the Sheet).')
phones([('12-mushroom-home.png', 'Home of a mushroom grower, in Kiswahili: bags, spoiled bags, kg harvested and in store.'), ('13-mushroom-record.png', 'Daily record: kg picked, bags spoiled, humidity, temperature.')])
phones([('15-mushroom-order.png', 'An order share filled from harvested stock.'), ('16-own-wording.png', 'After the office changed three Kiswahili words in the Texts tab ("Oda zangu", "Nyumbani", "Karibu").')])

h2('Field officers: recording for members without a smartphone')
p('Many members have no smartphone, or no data bundle. A field officer can record for them from the officer’s own phone:')
steps([
    'In the Members tab, give the officer a row like any member, with Role = Officer. Create their ID and PIN as usual.',
    'In the rows of the members the officer looks after, write the officer’s ID in the Officer ID column. (Or write ALL in the officer’s own Officer ID cell: they may then record for every member.)',
    'The officer logs in with their own ID and PIN. At the top of the home screen they choose "Working for". Everything they save (new batch, daily record, input request, harvest, answer to an order share) is recorded for that member.',
])
p('The Sheet shows the member in Member ID and the officer in the "Recorded By" column, so the office always knows who typed what. An officer can never record for a member who is not linked to them. '
  'The member still owns their account, batches and money; they can also get their own login later.')
phones([('17-officer-home.png', 'A field officer working for Peter, a cabbage farmer without a smartphone.'), ('18-officer-record.png', 'Recording for Peter, with a photo of the field and the location found.')])
h2('Photos and location')
p('If Settings > Photos is Yes, Record today and Harvest have a "Photo (optional)" button: take one picture (sick animals, pests, the harvest, a delivery). '
  'The phone makes it small (about 100–200 KB) before saving, so it also works on slow networks and is kept on the phone until there is signal. '
  'The photo is saved in Google Drive (folder "Photos from phones" inside the documents folder) and its link is in the Daily Records or Harvests tab. '
  'If Settings > Capture GPS is Yes, the phone adds its location to new batches, daily records and harvests (the member’s phone asks once for permission). '
  'If no location is found the record is saved without it. Locations show where a batch really is (for buyers’ traceability, inspections and collection routes).')

# -------------------------------------------------------------------------------------
h1('9. Office work in the Sheet')
p('Most office actions follow the same pattern: open the tab, click the row (or select several rows), then choose the action in the Cooperative menu.')
h2('9.1 Input requests')
steps([
    'Open Input Requests. New requests have Status "Requested". Check the Notes for an organic warning.',
    'Select the rows > Cooperative > Input requests > Approve selected (or Reject selected).',
    'When the farmer receives the goods: select > Mark selected as delivered. The cost is charged to the farmer in the Ledger (once only).',
])
h2('9.2 Batches, daily records and harvests')
p('The Batches tab is updated automatically by every record from the phones:')
table(['Column', 'Meaning'], [
    ['Current Qty', 'Units still in the batch = Start Qty − Losses − Units Removed'],
    ['Losses', 'Units lost (dead animals, failed plants, spoiled bags), from the daily records'],
    ['Units Removed', 'Units taken out by harvests and deliveries'],
    ['Output Harvested', 'Everything harvested, in the sale unit (kg, heads, trays ...)'],
    ['Output For Sale', 'The part of it put into the cooperative store'],
    ['Output Sold', 'What was delivered to buyers through the cooperative. In store = For Sale − Sold'],
], widths=[1.8, 4.8])
p('If you correct a number by hand in Daily Records, Harvests or Allocations, run Cooperative > Reports > Recalculate batch totals.')
picture('22-sheet-batches.png', 'Batches tab with live totals for chicken, pigs, cabbages and mushrooms (illustration from test data).')
picture('23-sheet-records.png', 'Daily Records: one row per answer, easy to filter and total (illustration).')
picture('31-sheet-harvests.png', 'Harvests: pickings from daily records, harvests for sale, and deliveries straight from farms (illustration).')
h2('9.3 Selling: from a buyer’s order to paying the farmers')
steps([
    [('Add the buyer in ', ''), ('Buyers', 'b'), (' (Name, contact, address). Leave Buyer ID empty.', '')],
    [('Add the order in ', ''), ('Orders', 'b'), (': Buyer Name, Product code, Quantity, Price per Unit, Delivery Date. Leave the other columns empty.', '')],
    [('Cooperative > Orders > Create IDs for new orders and buyers', 'b'), ('. The script fills IDs, Sale Unit (from the product), Order Value and Status "Open".', '')],
    [('Click the order row > ', ''), ('Cooperative > Orders > Share selected order among farmers', 'b'),
     ('. The script first uses produce already harvested for sale and still fresh (within the product’s Shelf Life Days), so it is sold before it spoils. '
      'Then, for animals and crops, it uses batches that will be ready by the delivery date (plus the Ready Window Days). '
      'For products that keep producing (eggs, milk, mushrooms), it then uses expected harvests: what each batch picked for sale in the last 14 days, per day, times the days until delivery '
      '(only days whose produce is still fresh on the delivery date), times Settings > Forecast Share % (70%, so there is room for a bad week). '
      'Within each, every farmer gets a share in proportion to what they have. Nothing is promised twice: produce picked after an "expected" share was promised is kept for it. '
      'If there is not enough, it tells you the shortfall.', '')],
    'Farmers confirm or decline in the app (Allocations tab, Status column; Source says "Harvested" for the store, "Live" for animals or crops on the farm, "Expected" for coming harvests). If someone declines, run Share selected order again: the rest is shared among the other farmers.',
    'Before delivery, correct the Qty in Allocations if a farmer delivers more or less.',
    [('After delivery: ', ''), ('Cooperative > Orders > Mark selected order delivered (pay farmers)', 'b'),
     ('. Each farmer is credited in the Ledger (sale minus commission). Shares from the farm take the units out of the batch; shares from the store or expected harvests count as sold. '
      'The buyer now owes the delivered value: the order gets Balance Due and Payment Due (today + the buyer’s Payment Days), and its status becomes Delivered (or Part paid / Paid if a deposit covered it).', '')],
    [('Cooperative > Orders > Make invoice PDF for selected order', 'b'), (' saves the invoice in a Drive folder and puts the link in the Orders tab. The invoice lists the batches and farms (traceability).', '')],
])
picture('24-sheet-orders.png', 'Orders tab: chicken by kg, mushrooms by kg, cabbages by head; Amount Paid, Balance Due and Payment Due are kept by the system (illustration).')
picture('25-sheet-allocations.png', 'Allocations: each farmer’s share; Source shows store or farm, Status the farmer’s answer (illustration).')
h2('9.4 Buyer payments: deposits, part payments and credit')
p('A buyer may pay before delivery (deposit), after delivery, or in several parts, by any method. Each payment is one row in the Buyer Payments tab.')
steps([
    [('Orders tab > click the order > ', ''), ('Cooperative > Buyer payments > Record a payment for selected order (part or full)', 'b'),
     ('. Type the amount received, how it was paid (Cash, Bank transfer, M-Pesa ...) and the receipt or transaction number.', '')],
    'The order’s Amount Paid and Balance Due are updated. A delivered order becomes "Part paid", then "Paid" when nothing is left. A payment larger than what is still owed is refused.',
    [('Paid everything at once: ', ''), ('Cooperative > Buyer payments > Selected order paid in full', 'b'), (' (asks only for the method and reference).', '')],
    'The invoice PDF shows the payments received, the balance due and the payment due date. Make it again after a payment to send an updated one.',
])
p('Credit: each buyer can have their own Payment Days in the Buyers tab (for example 30 for a supermarket, 0 for a market trader); otherwise Settings > Default Payment Days is used. '
  'The Dashboard shows how much buyers owe and how many orders are overdue. Payment methods are only a list of words in Settings > Payment Methods: add or remove any. '
  'The system records payments; it does not move money itself (no bank or mobile-money connection).')
picture('32-sheet-payments.png', 'Buyer Payments: a deposit by M-Pesa and a part payment by bank transfer (illustration).')
picture('35-invoice.png', 'Invoice PDF with payments received, balance due and traceability (made by the system from demo data).', 5.2)

h2('9.5 Paying members: payouts, the payout list, other entries and statements')
bullets([
    'Pay one member: Members tab > click their row > Cooperative > Money > Record payout to selected member. It shows the balance owed; type the amount, the method (leave empty for the member’s usual Payment Method) and the reference.',
    'Pay many members at once (a monthly pay day): Cooperative > Money > Prepare payout list. The Payout List tab gets every active member the cooperative owes money to, with their balance, payment method and account, and "Pay Now" = the full balance. Lower "Pay Now" where you pay less (0 = not this time). Pay them (cash, bank, mobile money). Then Cooperative > Money > Record payouts from the payout list: each row with "Pay Now" becomes a Payout in the Ledger and gets Status "Paid <date>". Rows already paid are never paid twice.',
    'Bulk mobile money or bank file: File > Download > Comma-separated values (.csv) of the Payout List tab gives a list you can adapt for the bulk payment upload of your bank or mobile-money provider.',
    'Other entries: Cooperative > Money > Record other entry for selected member. Type the kind (Share capital, Membership fee, Bonus, Loan, Loan repayment, Transport, Adjustment ...) and a signed amount: positive adds to what the cooperative owes the member, negative is what the member owes.',
    'Statement: Cooperative > Money > Make statement PDF for selected member, in the member’s language, with payment methods and references. Saved in Drive, and emailed if the member has an email and you agree.',
    'The Ledger tab is the book of all member money: Sale (+), Commission (−), Input charge (−), Payout (−), and your other entries, each with who recorded it.',
])
picture('33-sheet-paylist.png', 'Payout List: change "Pay Now", fill in the reference after paying, then record (illustration).')
picture('26-sheet-ledger.png', 'Ledger with payment method and reference (illustration).')
h2('9.6 Dashboard')
p('The Dashboard updates by itself. Key figures include sales, what the cooperative owes members, what buyers owe and orders with payment overdue. "Units" are what batches are counted in (birds, plants, bags); harvested and store figures are in the sale unit. '
  '"Still to share" above zero means buyers want more than has been shared out. If you add a product, run Cooperative > Reports > Rebuild dashboard.')
picture('27-sheet-dashboard.png', 'Dashboard product table (illustration; the real tab also has key figures above it).')

h2('9.7 Office staff: who may do what (optional)')
p('Access to the Sheet itself is given with Google’s Share button: share it only with office staff, as Editor. Inside the Sheet you can, if you want, also limit who may use which part of the Cooperative menu:')
bullets([
    'Office Staff tab empty (the default): everyone who can open the Sheet may use the whole menu. Nothing to do.',
    'As soon as one person is listed, only listed people with Active = Yes may use the menu. Write each person’s Google email, name and "Can Do": all, or several of setup, members, requests, orders, payments, money, reports, demo (separated by commas).',
    'Example: the accountant may do payments, money and reports; the sales clerk orders and requests; the manager all. A person who leaves: set Active to No.',
    'Every payment and Ledger entry records who did it (Recorded By).',
])
box('Note:', 'Google only tells the script who is using the menu when that person is in the same Google Workspace as the owner, or is the owner. With free Gmail accounts, the owner should keep the Office Staff tab empty, '
    'or list only themselves and use Google’s own Share settings (for example "Viewer" for people who should only look). Protected ranges (Data > Protect sheets and ranges) can lock tabs such as Ledger for everyone but the accountant.', 'E3F2FD')
picture('34-sheet-staff.png', 'Office Staff (example).')

h2('9.8 Archiving old records')
p('After a few years, Daily Records and Harvests get long. Cooperative > Reports > Archive old records moves the rows of finished batches (not Active, nothing new for Settings > Archive After Days) '
  'into a new spreadsheet in the documents folder, and marks those batches as Archived. Batches, orders, payments and the Ledger stay, so balances, statements and the Dashboard do not change. '
  'Archived batches no longer appear on the phones. Make a copy of the Sheet (File > Make a copy) before the first archiving.')

# -------------------------------------------------------------------------------------
h1('10. Adapting it to any cooperative')
p('Nothing in the code is specific to one animal or crop. Four tabs decide what the cooperative does, and phones pick up every change at their next sync.')
h2('10.1 Products: Stock or Yield')
p('Each row of Product Types is one product. The most important column is Kind:')
table(['Kind', 'Meaning', 'Examples'], [
    ['Stock', 'The units are what is sold. Harvesting takes units out of the batch.', 'Broilers, pigs, goats, beef cattle, fish, cabbages, maize, onions, tomatoes for one picking'],
    ['Yield', 'The units stay and keep producing. Each harvest adds output; units only go down by losses or when removed.', 'Mushroom bags, laying hens (eggs), dairy cows (milk), beehives (honey), fruit trees'],
], widths=[0.8, 3.0, 2.8])
table(['Column', 'What to write'], [
    ['Unit', 'What a batch is counted in: birds, pigs, plants, bags, hens, cows, hives'],
    ['Sale Unit', 'What buyers order: any word, e.g. kg, head, tray, litre, crate, bunch, jar, bag. Orders must use the same word.'],
    ['Sale Units per Unit', 'Stock: sale units one unit gives when sold (2.2 kg per bird, 1 head per pig, 0.9 heads per cabbage plant, because some plants fail). For kg sales the latest weighed average is used when it is higher. Yield: what one unit gives over the cycle (for your planning).'],
    ['Cycle Days', 'Start to ready (Stock) or productive life (Yield). Empty = no ready date.'],
    ['Shelf Life Days', 'Harvested produce older than this is no longer offered to buyers (4 for mushrooms, 21 for eggs). Empty = keeps (grain, live animals).'],
    ['Loss Label', 'The word for losses on the phone: Deaths, Plants lost, Bags spoiled, Hives lost'],
    ['Grades', 'Quality grades separated by |, e.g. Premium|Standard. Empty = no grade question.'],
    ['Organic', 'Yes: the app warns when a non-organic input is requested for this product'],
], widths=[1.6, 5.0])
picture('29-sheet-products.png', 'Product Types: the seven example products (illustration).')
h2('10.2 Daily questions')
p('Record Fields holds the questions farmers answer daily, per product. Type is number, select (choices in Options separated by |) or text. Required Yes/No. Order sets the order on screen.')
picture('28-sheet-fields.png', 'Record Fields: the questions on the phone come from here (illustration).')
box('Four field keys are special:', 'loss (or deaths): units lost, lowers Current Qty.  feed_kg: added up into Total Feed.  '
    'avg_weight_kg: latest value kept, used to plan kg sales.  output: produce collected today (eggs, milk, mushrooms, honey); it becomes a harvest for sale. '
    'Keep these keys (you may change their labels). Any other field you add is simply stored in Daily Records.', 'E3F2FD')
h2('10.3 Example: adding honey')
steps([
    'Product Types: Code HONEY, Name Forest honey, Kind Yield, Unit hives, Sale Unit jar, Sale Units per Unit 20, Cycle Days empty, Shelf Life Days 365, Loss Label Hives lost, Organic No, Active Yes.',
    'Record Fields: HONEY / output / Jars filled today / number / jars; HONEY / loss / Hives lost or absconded / number / hives; HONEY / bees / Bee activity / select / Strong|Weak.',
    'Input Catalog: add items such as "Hive frames" with Product Codes HONEY.',
    'Members: add HONEY to the Products of the beekeepers. Run Cooperative > Reports > Rebuild dashboard.',
])
p('That is all: the beekeepers see honey in New batch, their questions in Record today, and orders for jars are shared from their jars in store. This exact example is part of the automatic tests.')
h2('10.4 Languages and your own wording')
p('Everything people read comes from the Texts tab: the phone app, the messages the server sends to phones, the Cooperative menu and its messages, the Dashboard, the invoice and statement PDFs, and the emails. '
  'The column "Used In" says where each text appears (Phone, Menu, Office, PDF, Email).')
bullets([
    'Built in: English, Kiswahili and Français, one column each. The office side uses Settings > Language; each member’s app, statement and emails use their Language column in Members; each buyer’s invoice uses their Language column in Buyers. Empty = Settings > Language.',
    'Change any word: type over it in the Texts tab, in the column of that language. Your wording is never overwritten by updates. Clear a cell and run Set up / repair sheets to get the built-in text back.',
    'Add a language (Luganda, Kinyarwanda, Amharic, Portuguese, Hausa ...): add a column at the right of the Texts tab, write the language name as header, and type the translations. Texts you have not translated yet are shown in English. Then write that header in Settings > Language or in members’ Language column.',
    'Keep words in curly brackets as they are, for example {name}, {unit} or {amount}: the system fills them in. The key "locale" sets how dates are written on the phone (en, sw, fr, or your language’s code).',
    'Phones get new texts at their next sync, and keep them for the login screen. A new phone’s login screen is in Settings > Language.',
    'After changing the menu language, reload the Sheet to see the new menu.',
])
box('Please check the Kiswahili and French:', 'They were written for this system, not by a professional translator. Ask a member who writes the language well to read the Texts tab once and correct any word in the Sheet.', 'FFF3E0')
picture('30-sheet-texts.png', 'Texts tab: one column per language; the three highlighted words were changed by the office.')

h2('What you can change, and where')
table(['You want to change ...', 'Where', 'Code?'], [
    ['Currency, decimals, commission %, cooperative name, office phone', 'Settings tab', 'No'],
    ['Products, kind, units, sale unit (any word), cycle, shelf life, loss word, grades', 'Product Types tab', 'No'],
    ['The daily questions farmers answer, their order, required or not, choices', 'Record Fields tab', 'No'],
    ['Inputs farmers can request and their prices', 'Input Catalog tab', 'No'],
    ['Which member may record which products; capacity', 'Members tab (Products column)', 'No'],
    ['Every word of the app, menu, messages, PDFs and emails; add a language', 'Texts tab', 'No'],
    ['Language of the office, of each member, of each buyer', 'Settings, Members, Buyers (Language columns)', 'No'],
    ['Payment methods, payment days, buyer credit', 'Settings, Buyers (Payment Days)', 'No'],
    ['Which officer records for which member', 'Members (Role, Officer ID)', 'No'],
    ['Photos and GPS on or off; how much of expected harvests may be sold', 'Settings', 'No'],
    ['Who in the office may do what', 'Office Staff tab (optional)', 'No'],
    ['How long phones stay logged in; ready window for orders', 'Settings tab', 'No'],
    ['Prices of a buyer’s order, or a farmer’s delivered quantity, before delivery', 'Orders / Allocations tabs (used at delivery)', 'No'],
    ['Fees, share capital, bonuses, loans', 'Cooperative > Money > Record other entry', 'No'],
    ['Your own extra columns for notes or reports', 'Any tab, at the far right', 'No'],
    ['Colours, app name and icon', 'docs/styles.css, docs/manifest.webmanifest, docs/icons', 'Small edit'],
    ['Invoice and statement layout (not the words: those are in Texts)', 'apps-script/Admin.gs', 'Small edit'],
    ['New kinds of records (e.g. a vet visit form with its own tab)', 'apps-script/Api.gs + docs/app.js', 'Developer'],
], widths=[3.2, 2.4, 1.0])

h1('11. Rules that keep it healthy')
bullets([
    'Never move, rename or delete columns. You may add your own columns at the far right of a tab.',
    'Do not type in the ID, PIN, Op ID, Current Qty, Output or Ledger columns by hand unless you know why. After hand corrections run Recalculate batch totals.',
    'Do not change a product’s Code once it is used; change its Name instead. To stop a product, set Active to No.',
    'Keep the Sheet private. Share it only with office staff, as Editor, and never with members.',
    'Make a copy every month: File > Make a copy (the copy includes the script).',
    'Size: a Sheet holds up to 10 million cells. Daily Records grows fastest (about 5 rows per record). Around 100 farmers recording daily is roughly 200,000 rows a year, which is fine. When it gets slow, use Reports > Archive old records.',
    'Many farmers syncing at the same moment queue up for a few seconds (the script handles one save at a time so nothing is overwritten). If a phone shows "The server is busy", its records stay on the phone and are sent again.',
])

h1('12. Troubleshooting')
table(['Problem', 'What to do'], [
    ['No "Cooperative" menu', 'Reload the Sheet. Check that all 7 script files are saved. Open the script editor > Executions to see errors.'],
    ['App says "not connected to the server yet (config.js)"', 'Paste the Web app URL into docs/config.js and upload it again.'],
    ['"Could not reach the server"', 'No internet, or the URL in config.js is wrong. Open the URL in a browser: it should show {"ok":true ...}.'],
    ['Login: "Member ID or PIN is incorrect"', 'Check the ID in the Members tab (copy it exactly). After 5 wrong tries the ID is blocked for 10 minutes.'],
    ['"Please log in again"', 'The PIN was reset, the member was suspended, or the login expired (Login Days). Log in with the PIN.'],
    ['Sharing an order: "is in kg but ... is sold in jar"', 'The order’s Sale Unit must be the product’s Sale Unit. Correct the order (or the product).'],
    ['Sharing finds nothing although produce was harvested', 'Check that the harvest was marked For Sale and is not older than the product’s Shelf Life Days, and that the member is Active.'],
    ['Changes to the code do nothing', 'Deploy > Manage deployments > edit > Version: New version > Deploy.'],
    ['A record shows "Not saved" in the app', 'Read the reason under "Needs your attention", delete it and enter it again correctly.'],
    ['Numbers in Batches look wrong after manual edits', 'Cooperative > Reports > Recalculate batch totals.'],
    ['PIN emails not sent', 'Fill in App URL in Settings. Daily email limit reached (about 100 on Gmail): run again tomorrow.'],
    ['Menu says "... is not in the Office Staff tab" or "did not say who you are"', 'Add that person’s email to Office Staff, or empty the Office Staff tab (see 9.7).'],
    ['Officer: "You cannot record for member ..."', 'Write the officer’s ID in that member’s Officer ID column, then the officer taps the sync pill.'],
    ['No location on records', 'Settings > Capture GPS must be Yes, and the member must allow location for Chrome on the phone (phone Settings > Apps > Chrome > Permissions).'],
    ['"The phone storage is full"', 'Connect to send what is waiting (photos take most space), or save without a photo.'],
    ['Menu still in the old language', 'Reload the Sheet after changing Settings > Language.'],
], widths=[2.4, 4.2])

h1('13. Security, privacy and organic claims')
bullets([
    'PINs are 6 random digits, never starting with 0, stored as text in the private Sheet so the office can re-send them. Failure messages never say whether the ID or the PIN was wrong.',
    'After a correct PIN, the phone gets a long random login code. Only a fingerprint (SHA-256 hash) of it is stored in the hidden Devices tab. Reset PIN, Suspend, or "Log out all phones of selected member" ends it.',
    'The phone keeps the member’s own data and unsent records. Anyone holding an unlocked phone can use the app: members should lock their phones.',
    'Text typed in the app cannot become a formula in the Sheet (leading = + - @ are removed).',
    'Personal data: you store names, phone numbers, locations and money records. Tell members what is stored and why, get their agreement, and follow your country’s data protection law (for example GDPR in the EU).',
    'Photos and locations are personal data too: they are saved in the cooperative’s Google Drive, visible only to people the Drive folder is shared with. Turn them off in Settings if you do not need them.',
    'Office staff rights (Office Staff tab) control the menu, not the Sheet: anyone with edit access can still type in a tab. Use Google’s Share settings and protected ranges for real limits.',
    'Organic: the system records feed, inputs and treatments and flags non-organic inputs for organic batches, which helps an inspection, but it does not certify anything. Selling as "organic" needs certification under your country’s rules; in the EU, small farmers can be certified together as a "group of operators".',
])

h1('14. What it does not do yet')
p('Version 3 added field officers, photos and GPS, part payments and credit, payment methods and the payout list, orders from expected harvests, office staff rights, archiving, '
  'and the office side in Kiswahili and French. Still missing:')
bullets([
    'Sending money automatically: payouts and buyer payments are recorded after you pay or receive money. A direct M-Pesa / MTN MoMo / bank connection needs a contract with the provider and its developer access; the Payout List CSV is the bridge for now.',
    'SMS: members get their PIN by email or in person; there are no SMS reminders (an SMS gateway with its own account would be needed).',
    'Sheet tab names and column headers stay in English (the system finds columns by these names); the words inside the tabs, the menu, PDFs and emails follow the language.',
    'Several cooperatives in one Sheet: use one Sheet (and one copy of the app) per cooperative.',
    'Very large cooperatives (thousands of members recording every day) may outgrow Google Sheets; then a database is the next step.',
])
h2('Ideas for later')
bullets([
    'A public shop page where buyers see what the cooperative will have ready and place orders straight into the Orders tab.',
    'A map of farms and records (from the GPS locations now saved) for collection routes.',
    'QR codes on delivery notes that open the traceability list for that order.',
    'A Play Store version of the same app (wrapped as a "Trusted Web Activity"), if members prefer installing from the store.',
])

h1('Appendix: files and tests')
table(['Path', 'What it is'], [
    ['apps-script/Config.gs', 'Tabs, columns, statuses, starter products, questions and inputs'],
    ['apps-script/Util.gs', 'Reading/writing tabs in blocks, settings, dates, app texts'],
    ['apps-script/Auth.gs', 'Member IDs, PINs, login tokens, PIN emails'],
    ['apps-script/Api.gs', 'The web app the phones talk to (login, data, sync, field officers, photos, GPS)'],
    ['apps-script/Production.gs', 'Product kinds, batch totals, what is available to sell (store, farms, expected harvests)'],
    ['apps-script/Admin.gs', 'The Cooperative menu: setup, requests, orders, buyer payments, money, payout list, staff rights, archive, dashboard, demo'],
    ['apps-script/Texts.gs', 'All built-in texts in English, Kiswahili and French for the Texts tab (made by tools/sync-texts.js; do not edit)'],
    ['texts/office.js, texts/sw.js, texts/fr.js', 'English office texts (menu, messages, PDFs, emails) and the Kiswahili and French translations'],
    ['apps-script/appsscript.json', 'Manifest (time zone, web app settings)'],
    ['docs/', 'The phone app (upload to GitHub Pages); docs/config.js holds the server URL, docs/texts.js the English texts'],
    ['tools/sync-texts.js', 'After editing docs/texts.js or texts/*.js: npm run texts (makes apps-script/Texts.gs and checks the translations)'],
    ['demo/', 'The demo in one file (npm run demo rebuilds it from the app and server code)'],
    ['android/, tools/build-apk.sh', 'The Android app (APK): the member app in a WebView, its setup screen, and the build script (needs the Android SDK)'],
    ['tests/', 'Automatic tests: npm test (server, 34 tests) and npm run e2e (phone app in a browser: chicken farmer, Kiswahili mushroom grower, field officer with photo and GPS)'],
], widths=[2.2, 4.4])
p('For developers: "npm run dev" starts the app on http://localhost:8787 with the demo data and the real server code on a simulated Sheet.', size=9)

doc.save(OUT)
print('Saved', OUT, round(os.path.getsize(OUT) / 1024), 'KB', FIG[0], 'figures')
