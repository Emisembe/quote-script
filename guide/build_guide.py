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


def caption(text):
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
        r = cp.add_run(text)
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
p('A farm cooperative system built on Google Sheets, Google Apps Script and an Android phone app that works offline.', italic=True)
p('Version 1.1 · December 2026', size=9)

h1('1. What this system does')
p('Many small farmers can supply together what one farm cannot. This system lets a cooperative run that '
  'from a Google Sheet and the members’ own Android phones:')
bullets([
    'Farmers record their batches (for example 300 organic chickens), daily data (deaths, feed, weight, health) and harvests on the phone, even without signal.',
    'Farmers request inputs (chicks, feed, vaccines). The office approves and delivers them, and the cost is charged to the farmer’s account.',
    'When a buyer orders more than one farm can supply (for example 1,500 kg of organic chicken), the office shares the order fairly among the farmers who will have animals ready in time. Farmers confirm or decline their share in the app.',
    'On delivery, each farmer is credited for their share, minus the cooperative’s commission. Statements and invoices are made as PDF files; the invoice lists which farms supplied the order (traceability).',
    'A live Dashboard shows animals on farms, what will be ready in the next 30 days, death rates, feed used, and how much of the open orders is still to be shared.',
    'It works for chicken, pigs, goats and beef cattle from the start, and for any other product you add as a row in the Sheet, without changing code.'
])
picture('00-system-diagram.png', 'Figure 1. How the parts fit together.')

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
    ['The code files', 'Server script and phone app', 'In the repository: folder apps-script/ (5 .gs files + appsscript.json) and folder docs/ (the phone app)'],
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
     ('Auth', 'c'), (', ', ''), ('Api', 'c'), (' and ', ''), ('Admin', 'c'), ('. You now have 5 files.', '')],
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
picture('20-cooperative-menu.png', 'Figure 2. The Cooperative menu that the script adds to the Sheet (illustration).', 6.0)
p('You now have these tabs:')
table(['Tab', 'What it holds', 'Who fills it'], [
    ['Dashboard', 'Live key figures and the supply / demand table', 'Automatic (formulas)'],
    ['Members', 'Member list, IDs, PINs, products, capacity', 'Office types names; script makes IDs + PINs'],
    ['Batches', 'Every batch of animals with live totals', 'Phones (new batch) + script'],
    ['Daily Records', 'One row per answer from the phones', 'Phones'],
    ['Input Requests', 'Requests for chicks, feed, vaccines ...', 'Phones; office approves / delivers'],
    ['Harvests', 'Animals taken out of batches', 'Phones and order deliveries'],
    ['Buyers, Orders', 'Customers and their orders', 'Office'],
    ['Allocations', 'Each farmer’s share of each order', 'Script; farmers confirm in the app'],
    ['Ledger', 'Money: sales, commission, input charges, payouts', 'Script (and office payouts)'],
    ['Product Types, Record Fields, Input Catalog', 'What the cooperative produces, what farmers record, what inputs exist', 'Office (starter rows included)'],
    ['Settings', 'Name, currency, commission %, app link ...', 'Office'],
    ['Devices (hidden)', 'Logged-in phones (only a fingerprint of each login, no PINs)', 'Automatic'],
], widths=[1.6, 2.9, 2.1])

h2('Step 3.4: Fill in the Settings tab')
table(['Key', 'What to write'], [
    ['Cooperative Name', 'Your name, e.g. "Hill Farmers Organic Cooperative"'],
    ['Currency', 'Any code or symbol, e.g. KES, UGX, NGN, GHS, ZAR, EUR, GBP, USD, \u20ac'],
    ['Currency Decimals', '2 for currencies with cents; 0 for currencies without (e.g. UGX, RWF)'],
    ['Commission %', 'Share of each sale kept by the cooperative, e.g. 5'],
    ['App URL', 'Fill in after step 5 (the address of the phone app)'],
    ['Login Days', 'How long a phone stays logged in (default 180)'],
    ['Ready Window Days', 'A batch ready up to this many days after an order’s delivery date can still get a share (default 7)'],
    ['Contact Phone', 'Office number shown in the app'],
    ['Harvest Grades', 'Quality grades farmers can pick, separated by | (default A|B|C)'],
], widths=[1.8, 4.8])
box('Practise first:', 'Cooperative > Demo data > Load demo data adds 3 demo farmers (IDs DEMO-1, DEMO-2, DEMO-3 with PINs 111111, 222222, 333333), 4 batches and an open order. '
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
p('The app is a set of small files in the docs folder (index.html, app.js, styles.css, sw.js, manifest.webmanifest, config.js, icons). '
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
     ('Products', 'b'), (' (codes from the Product Types tab, e.g. ', ''), ('CHICKEN', 'c'), (' or ', ''), ('CHICKEN,PIGS', 'c'),
     ('; leave empty to allow all), Capacity per Cycle (animals per cycle).', '')],
    [('Click ', ''), ('Cooperative > Members > Create IDs and PINs for new members', 'b'), ('. Every new row gets an ID like ', ''), ('MEM-20261208-143005', 'c'), (' and a 6-digit PIN.', '')],
    [('Click ', ''), ('Cooperative > Members > Email login PINs (not yet sent)', 'b'), ('. Each member with an email gets one email with the app link, ID and PIN. Run it again any time: people already emailed are skipped.', '')],
    'Members without email: give them the ID and PIN on a small card or by SMS, in person.',
])
picture('21-sheet-members.png', 'Figure 3. Members tab: the script fills the ID and PIN (highlighted). Illustration from demo data.')
bullets([
    'Two members sharing one email address (a household): write "Shared email" in their Notes; they get one email with both logins. Without that note, a second member with the same email is refused, so nobody is registered twice.',
    'Lost or leaked PIN: select the member’s row > Cooperative > Members > Reset PIN of selected member. The old PIN and every phone logged in with it stop working at once.',
    'A member leaves: set Status to "Left" or "Suspended". Their phone is logged out at its next sync.',
])
box('Keep the Sheet private.', 'Never share the Sheet with members: it contains every PIN. Members only ever use the app.', 'FDECEA')

# -------------------------------------------------------------------------------------
h1('7. Install the app on an Android phone')
steps([
    'Open the app link (from the email) in Chrome.',
    'Type the Member ID and PIN and tap Log in. The first login needs internet.',
    'Install: tap Chrome’s menu (three dots) > "Add to Home screen" or "Install app". An icon appears like any other app. (If the app shows a green "Install this app on the phone" button, tap that.)',
    'From now on the app opens without internet. The phone stays logged in (180 days by default) until the member taps Log out or the office resets the PIN.',
])
phones([('01-login.png', 'Figure 4. Login with member ID and PIN.'), ('02-home.png', 'Figure 5. Home screen with big buttons and active batches.')])

# -------------------------------------------------------------------------------------
h1('8. Daily use by farmers')
h2('Record today')
p('Tap Record today, choose the batch, answer the questions and tap Save record. The questions come from the Record Fields tab, so each product has its own. '
  'Deaths and feed are required; weight only when the animals were weighed.')
phones([('03-record-form.png', 'Figure 6. Daily record for a chicken batch.'), ('04-offline-saved.png', 'Figure 7. No signal: the record is saved on the phone ("Offline (1 saved)", "Waiting to send").')])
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
  'If the server refuses a record (for example more deaths than animals left), it appears under "Needs your attention" with the reason, and the farmer can delete it and enter it again.')
phones([('05-synced.png', 'Figure 8. Back online: "All sent"; the batch now shows the new weight.'), ('10-batches.png', 'Figure 9. All my batches with live totals.')])
h2('Start a new batch')
p('When new animals arrive: New batch > product, start date, number of animals. The app shows when the batch should be ready (from Cycle Days in Product Types).')
h2('Request inputs')
p('Request inputs > choose the item, the quantity and (optionally) the batch. The app shows the estimated cost. '
  'The request status (Requested, Approved, Delivered, Rejected) is shown under "My recent requests".')
phones([('06-new-batch.png', 'Figure 10. New batch with expected ready date.'), ('07-request-inputs.png', 'Figure 11. Input request with estimated cost and status list.')])
h2('Order shares')
p('When the office shares a buyer’s order, the farmer sees their part: quantity, estimated number of animals, value, and the delivery date. '
  'They tap "I can deliver" or "I cannot". If they cannot, the office shares that part with other farmers.')
h2('My account')
p('Shows what the cooperative owes the farmer (sales minus commission minus inputs received minus payouts), with the latest entries.')
phones([('08-order-share.png', 'Figure 12. A proposed share of a 1,500 kg order, and an earlier delivered one.'), ('09-account.png', 'Figure 13. Account balance and entries.')])
h2('Harvest')
p('Use Harvest only for animals taken out outside a cooperative order (own sale, home use) or to close a batch. Animals delivered for an order are subtracted automatically when the office marks the order delivered.')
phones([('11-harvest.png', 'Figure 14. Harvest form.')])

# -------------------------------------------------------------------------------------
h1('9. Office work in the Sheet')
p('Most office actions follow the same pattern: open the tab, click the row (or select several rows), then choose the action in the Cooperative menu.')
h2('9.1 Input requests')
steps([
    'Open Input Requests. New requests have Status "Requested".',
    'Select the rows > Cooperative > Input requests > Approve selected (or Reject selected).',
    'When the farmer receives the goods: select > Mark selected as delivered. The cost is charged to the farmer in the Ledger (once only).',
])
h2('9.2 Batches and daily records')
p('The Batches tab is updated automatically by every record from the phones: Current Qty = Start Qty − Deaths − Harvested. '
  'If you correct a number by hand in Daily Records or Harvests, run Cooperative > Recalculate batch totals.')
picture('22-sheet-batches.png', 'Figure 15. Batches tab with live totals (illustration from test data).')
picture('23-sheet-records.png', 'Figure 16. Daily Records: one row per answer, easy to filter and total (illustration).')
h2('9.3 Selling: from a buyer’s order to paying the farmers')
steps([
    [('Add the buyer in ', ''), ('Buyers', 'b'), (' (Name, contact, address). Leave Buyer ID empty.', '')],
    [('Add the order in ', ''), ('Orders', 'b'), (': Buyer Name, Product code, Quantity, Price per Unit, Delivery Date. Leave the other columns empty.', '')],
    [('Cooperative > Orders > Create IDs for new orders and buyers', 'b'), ('. The script fills IDs, Sale Unit, Order Value and Status "Open".', '')],
    [('Click the order row > ', ''), ('Cooperative > Orders > Share selected order among farmers', 'b'),
     ('. The script finds every active batch of that product that is ready by the delivery date (plus the Ready Window Days) and gives each farmer a share in proportion to what they have available. '
      'Animals already promised to other orders are not counted twice. If there is not enough, it tells you the shortfall.', '')],
    'Farmers confirm or decline in the app (Allocations tab, Status column). If someone declines, run Share selected order again: the rest is shared among the other farmers.',
    'Before delivery, correct the Qty in Allocations if a farmer delivers more or less.',
    [('After delivery: ', ''), ('Cooperative > Orders > Mark selected order delivered (pay farmers)', 'b'),
     ('. Each farmer is credited in the Ledger (sale minus commission), the animals are subtracted from their batches, and the order becomes "Delivered".', '')],
    [('Cooperative > Orders > Make invoice PDF for selected order', 'b'), (' saves the invoice in a Drive folder and puts the link in the Orders tab. The invoice lists the batches and farms (traceability).', '')],
    'When the buyer pays: Mark selected order paid by buyer.',
])
picture('24-sheet-orders.png', 'Figure 17. Orders tab (illustration).')
picture('25-sheet-allocations.png', 'Figure 18. Allocations: each farmer’s share; Status shows the farmer’s answer (illustration).')
h2('9.4 Money: payouts and statements')
bullets([
    'Pay a farmer: Members tab > click their row > Cooperative > Money > Record payout to selected member. It shows the balance owed, you type the amount paid.',
    'Statement: Cooperative > Money > Make statement PDF for selected member. Saved in Drive, and emailed if the member has an email and you agree.',
    'The Ledger tab is the cooperative’s book of all member money: Sale (+), Commission (−), Input charge (−), Payout (−).',
])
picture('26-sheet-ledger.png', 'Figure 19. Ledger (illustration).')
h2('9.5 Dashboard')
p('The Dashboard updates by itself. "Still to share" above zero means buyers want more than has been shared out. '
  'If you add a product, run Cooperative > Rebuild dashboard.')
picture('27-sheet-dashboard.png', 'Figure 20. Dashboard product table (illustration; the real tab also has key figures above it).')

# -------------------------------------------------------------------------------------
h1('10. Adapting it: chicken, pigs, beef, goats, eggs ...')
p('Nothing in the code is specific to one animal. Three tabs decide what the cooperative does:')
table(['Tab', 'What to change'], [
    ['Product Types', 'One row per product: Code (e.g. LAYERS), Name, Unit (birds, pigs ...), Sale Unit (head or kg), Cycle Days, Target Weight (kg), Organic, Active (Yes/No).'],
    ['Record Fields', 'The questions farmers answer daily, per product. Type is number, select (choices in Options separated by |) or text. Required Yes/No. Order sets the order on screen.'],
    ['Input Catalog', 'Items farmers can request, with Unit Price and the Product Codes they apply to.'],
], widths=[1.6, 5.0])
picture('28-sheet-fields.png', 'Figure 21. Record Fields: the questions on the phone come from here (illustration).')
box('Three field keys are special:', 'deaths, feed_kg and avg_weight_kg are added up into the Batches tab. Keep these keys (you may change their labels). '
    'Any other field you add is simply stored in Daily Records.', 'E3F2FD')
p('Phones pick up changes at their next sync. Example for egg production: add product LAYERS (Sale Unit head or a new unit), add a field "eggs_collected" (number, Unit: eggs). The eggs are then in Daily Records for reports.')

# -------------------------------------------------------------------------------------
h2('What you can change, and where')
table(['You want to change ...', 'Where', 'Code?'], [
    ['Currency, decimals, commission %, cooperative name, office phone', 'Settings tab', 'No'],
    ['Products (chicken, pigs, fish, eggs, crops ...), cycle length, target weight, sale unit (head / kg)', 'Product Types tab', 'No'],
    ['The daily questions farmers answer, their order, required or not, choices', 'Record Fields tab', 'No'],
    ['Inputs farmers can request and their prices', 'Input Catalog tab', 'No'],
    ['Which member may record which products; capacity', 'Members tab (Products column)', 'No'],
    ['Harvest quality grades; how long phones stay logged in; ready window for orders', 'Settings tab', 'No'],
    ['Prices of a buyer\u2019s order, or a farmer\u2019s delivered quantity, before delivery', 'Orders / Allocations tabs (used at delivery)', 'No'],
    ['Your own extra columns for notes or reports', 'Any tab, at the far right', 'No'],
    ['App texts and language, colours, app name and icon', 'docs/app.js, docs/styles.css, docs/manifest.webmanifest, docs/icons', 'Small edit'],
    ['Menu wording, invoice and statement layout, email wording', 'apps-script/Admin.gs and Auth.gs', 'Small edit'],
    ['New kinds of records (e.g. a vet visit form with its own tab)', 'apps-script/Api.gs + docs/app.js', 'Developer'],
], widths=[3.2, 2.4, 1.0])

h1('11. Rules that keep it healthy')
bullets([
    'Never move, rename or delete columns. You may add your own columns at the far right of a tab.',
    'Do not type in the ID, PIN, Op ID, Current Qty or Ledger columns by hand unless you know why.',
    'Keep the Sheet private. Share it only with office staff, as Editor, and never with members.',
    'Make a copy every month: File > Make a copy (the copy includes the script).',
    'Size: a Sheet holds up to 10 million cells. Daily Records grows fastest (about 6 rows per record). Around 100 farmers recording daily is roughly 200,000 rows a year, which is fine. When it gets slow, move last year’s Daily Records to an archive Sheet.',
    'Many farmers syncing at the same moment queue up for a few seconds (the script handles one save at a time so nothing is overwritten). If a phone shows "The server is busy", its records stay on the phone and are sent again.',
])

h1('12. Troubleshooting')
table(['Problem', 'What to do'], [
    ['No "Cooperative" menu', 'Reload the Sheet. Check that all 5 script files are saved. Open the script editor > Executions to see errors.'],
    ['App says "not connected to the server yet (config.js)"', 'Paste the Web app URL into docs/config.js and upload it again.'],
    ['"Could not reach the server"', 'No internet, or the URL in config.js is wrong. Open the URL in a browser: it should show {"ok":true ...}.'],
    ['Login: "Member ID or PIN is incorrect"', 'Check the ID in the Members tab (copy it exactly). After 5 wrong tries the ID is blocked for 10 minutes.'],
    ['"Please log in again"', 'The PIN was reset, the member was suspended, or the login expired (Login Days). Log in with the PIN.'],
    ['Changes to the code do nothing', 'Deploy > Manage deployments > edit > Version: New version > Deploy.'],
    ['A record shows "Not saved" in the app', 'Read the reason under "Needs your attention", delete it and enter it again correctly.'],
    ['Numbers in Batches look wrong after manual edits', 'Cooperative > Recalculate batch totals.'],
    ['PIN emails not sent', 'Fill in App URL in Settings. Daily email limit reached (about 100 on Gmail): run again tomorrow.'],
], widths=[2.4, 4.2])

h1('13. Security, privacy and organic claims')
bullets([
    'PINs are 6 random digits, never starting with 0, stored as text in the private Sheet so the office can re-send them. Failure messages never say whether the ID or the PIN was wrong.',
    'After a correct PIN, the phone gets a long random login code. Only a fingerprint (SHA-256 hash) of it is stored in the hidden Devices tab. Reset PIN, Suspend, or "Log out all phones of selected member" ends it.',
    'The phone keeps the member’s own data and unsent records. Anyone holding an unlocked phone can use the app: members should lock their phones.',
    'Text typed in the app cannot become a formula in the Sheet (leading = + - @ are removed).',
    'Personal data: you store names, phone numbers, locations and money records. Tell members what is stored and why, get their agreement, and follow your country’s data protection law (for example GDPR in the EU).',
    'Organic: the system records feed, inputs and treatments, which helps an inspection, but it does not certify anything. Selling as "organic" needs certification under your country’s rules; in the EU, small farmers can be certified together as a "group of operators".',
])

h1('14. What can be added next')
bullets([
    'A public shop page where buyers see what the cooperative will have ready and place orders straight into the Orders tab.',
    'A map of member farms (from Latitude / Longitude in Members) for collection routes.',
    'QR codes on delivery notes that open the traceability list for that order.',
    'The app in local languages (all texts are in one file, docs/app.js).',
    'A Play Store version of the same app (wrapped as a "Trusted Web Activity"), if members prefer installing from the store.',
])

h1('Appendix: files and tests')
table(['Path', 'What it is'], [
    ['apps-script/Config.gs', 'Tabs, columns, statuses, starter data'],
    ['apps-script/Util.gs', 'Reading/writing tabs in blocks, settings, dates'],
    ['apps-script/Auth.gs', 'Member IDs, PINs, login tokens, PIN emails'],
    ['apps-script/Api.gs', 'The web app the phones talk to (login, data, sync)'],
    ['apps-script/Admin.gs', 'The Cooperative menu: setup, requests, orders, money, dashboard, demo'],
    ['apps-script/appsscript.json', 'Manifest (time zone, web app settings)'],
    ['docs/', 'The phone app (upload to GitHub Pages); docs/config.js holds the server URL'],
    ['tests/', 'Automatic tests: npm test (server, 15 tests) and npm run e2e (phone app in a browser)'],
], widths=[2.2, 4.4])
p('For developers: "npm run dev" starts the app on http://localhost:8787 with the demo data and the real server code on a simulated Sheet.', size=9)

doc.save(OUT)
print('Saved', OUT, round(os.path.getsize(OUT) / 1024), 'KB')
