#!/usr/bin/env python3
"""Build "AfroKauf Shop Manager and Hub – setup and pilot guide" as a .docx (uploaded to Drive as a Google Doc).
    python3 build_shop_manager_guide_docx.py <out.docx> <screenshot folder from afrokauf-brand/pitch/make_screens.js>
Step by step, with screenshots: set up the Shop Manager, daily work, sharing, the AfroKauf Hub, the pilot. Plain English.
"""
import pathlib
import sys

_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_here.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))

OUT = pathlib.Path(sys.argv[1])
SH = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path('.')


def find(name):
    for f in (SH / (name + '.jpg'), SH / (name + '.png')):   # .jpg = smaller copies for Drive uploads
        if f.exists():
            return f
    return SH / (name + '.png')


def shot(name, width, caption):
    f = find(name)
    if f.exists():
        image(f, width, caption)
    else:
        print('missing screenshot', f)


def phones(names, caption, width=5.2):
    """2-3 phone screenshots side by side in a borderless table."""
    t = doc.add_table(rows=1, cols=len(names))
    for i, n in enumerate(names):
        f = find(n)
        if f.exists():
            t.rows[0].cells[i].paragraphs[0].add_run().add_picture(str(f), width=Cm(width))
    p = doc.add_paragraph()
    r = p.add_run(caption)
    r.italic = True
    r.font.size = Pt(9)


def warn(text):
    p = doc.add_paragraph()
    r = p.add_run('Important: ')
    r.bold = True
    r.font.color.rgb = CLAY
    p.add_run(text)


doc.add_heading('AfroKauf Shop Manager and Hub – setup and pilot guide', level=0)
para('A free back office for member shops on Google Sheets, a phone app for the staff, and one page for AfroKauf that shows the whole network. '
     'This guide takes you from an empty Google account to a working shop, click by click, and then explains the daily work, '
     'the sharing with AfroKauf, the AfroKauf Hub and the 8-week pilot.')
para('Version 1.0 (pilot), December 2026. The screenshots show example data (“Lagos Taste Afroshop”), produced with the real code.')
table(['Part', 'For whom', 'Time'], [
    ['1–2  The idea and the rules', 'Everyone', '10 minutes reading'],
    ['3  Before you start (checklist)', 'Shop owner + AfroKauf', '15 minutes'],
    ['4  Set up the Shop Manager (steps A1–A14)', 'AfroKauf with the shop owner', 'about 60 minutes per shop'],
    ['5  Daily and weekly work', 'Shop owner and staff', '5–15 minutes a day'],
    ['6  Sharing with AfroKauf', 'Shop owner', '5 minutes'],
    ['7  Set up and use the AfroKauf Hub (steps H1–H8)', 'AfroKauf', '30 minutes once, 2 minutes per shop'],
    ['8–9  Data protection and the pilot', 'AfroKauf', 'reading + planning'],
    ['10–13  Updates, limits, problems, reference', 'Whoever looks after the system', 'when needed'],
], widths=[8.5, 5, 3])

# ====================================================================== 1
h1('1. The idea in one page')
bullets([('For the shop: ', 'one Google Sheet that knows every product, its SKU, its stock, its cost and sell price, where it stands in the shop, '
          'what must be reordered and what expires soon. Staff use a phone app to book goods in, count and waste. '
          'Sales come from the shop’s own till once a day.'),
         ('For AfroKauf: ', 'the Hub. Every night, each shop that agreed sends a small summary. The Hub shows all shops on one page: '
          'stock value, sales, margin, what is low, what expires, which shop is silent, and where the same product is bought at '
          'different prices (joint buying).'),
         ('Membership bonus: ', 'the Shop Manager is free for members (pilot and founding members; later part of Premium). '
          'It saves the shop time and money, and it gives AfroKauf the network view needed for joint buying, '
          'the shop warehouse network and click & collect.')])
shot('sm-dashboard', 16.5, 'The Shop Manager dashboard: stock value, reorder, expiry, sales, margin, costs, top products and sales per shelf metre.')
table(['Part', 'Who has it', 'What it is'], [
    ['Shop Manager', 'Each member shop, in its own Google account', 'Google Sheet with 11 tabs + phone app (web app)'],
    ['Android app “AfroKauf Shop”', 'Shops with Android phones (optional)', 'The same phone app with icon and the phone’s fast scanner (own guide)'],
    ['AfroKauf Hub', 'AfroKauf only', 'Google Sheet with 10 tabs + a receiving address (web app)'],
    ['Nightly summary', 'Sent from shop to Hub at about 1 am', 'Totals and per product: stock, prices, units sold, sales. Never customer data.'],
], widths=[3.8, 5.2, 7.5])

# ====================================================================== 2
h1('2. What it is not (read this first)')
h2('2.1 Not a cash register')
para('In Germany every electronic till must have a certified security module (TSE) and must be registered with the tax office '
     '(KassenSichV, § 146a AO). A Google Sheet cannot do this. So the Shop Manager never takes payments and never prints receipts.')
bullets(['The shop keeps selling with its own certified till (or a till app such as Lightspeed, ready2order, SumUp or orderbird).',
         'Once a day the shop exports the sales from the till and pastes them on the “Sales import” tab. One click books them and takes them out of stock (part 5.6).',
         'The button “Sale (back office)” in the phone app is only for corrections and sales that were already booked in the till '
         '(for example a wholesale invoice). It is not a till.'])
h2('2.2 Not the accounting')
para('Bookkeeping and tax (GoBD, VAT return) stay with the shop’s tax adviser (Steuerberater). The Shop Manager helps with stock, '
     'buying and decisions. Its year-end stock value can help with the stocktake (Inventur), but the tax adviser decides what counts.')
h2('2.3 No hidden data collection')
para('Data from a shop reaches AfroKauf only when the shop owner says Yes – in writing (membership terms) and in the sheet '
     '(Settings › “Share summary with AfroKauf” = Yes). The default is No. The owner can see exactly what is sent '
     '(menu › Show what is shared) and every sending is listed on the “Shared with AfroKauf” tab. Setting it back to No stops it the same night.')
note('Never add a secret copy or a hidden code. Trust is the whole business of a Verbund: one shop that finds a hidden copy can end it.')

# ====================================================================== 3
h1('3. Before you start – checklist')
table(['What', 'Why', 'Done?'], [
    ['A Google account for the shop (best: a separate one, e.g. lagostaste.shop@gmail.com)', 'The sheet, the code and the phone app live in this account. A separate account survives staff changes.', '☐'],
    ['A computer with Chrome (laptop is fine)', 'Setting up Apps Script is easier on a big screen. Daily work then happens on the phone.', '☐'],
    ['A smartphone for the shop (Android or iPhone)', 'For goods in, counting and waste. Android can use the AfroKauf Shop app.', '☐'],
    ['The two code files from AfroKauf: “Shop Manager - Code.gs.txt” and “Shop Manager - App.html.txt”', 'You paste them into the sheet’s script (step A3/A4).', '☐'],
    ['The shop’s AfroKauf reference (AK-…) from the sign-up email', 'Connects the shop to the Hub.', '☐'],
    ['A list of the top 50 products with size, cost price and sell price', 'You can add the rest later, also with the phone.', '☐'],
    ['The suppliers with phone and email', 'Appear on the reorder list.', '☐'],
    ['A tape measure: the shelf metres of each zone (Food, Drinks, Frozen, Hair & Beauty …)', 'For sales per shelf metre.', '☐'],
    ['How the till exports daily sales (CSV/Excel “item sales” report)', 'For the daily sales import (part 5.6).', '☐'],
    ['Optional: a USB/Bluetooth barcode scanner (about 25–40 €)', 'Fastest for goods in; works like a keyboard.', '☐'],
], widths=[7.3, 7.7, 1.5])

# ====================================================================== 4
h1('4. Set up the Shop Manager, step by step')
para('Do these steps once per shop, ideally together: AfroKauf on the laptop, the owner next to you. Each step says what you click and what you should see.')

h2('A1. Create the sheet')
steps(['Sign in to the shop’s Google account in Chrome.',
       'Open sheets.new (type it in the address bar). An empty Google Sheet opens.',
       'Click on “Untitled spreadsheet” top left and type: AfroKauf Shop Manager – <shop name>. Press Enter.'])

h2('A2. Open the script editor')
steps(['In the sheet menu choose Extensions › Apps Script. A new tab opens with the script editor and a file called Code.gs.',
       'Click on “Untitled project” top left and type: AfroKauf Shop Manager. Click Rename.'])

h2('A3. Paste the main code (Code.gs)')
steps(['Open “Shop Manager - Code.gs.txt” from the AfroKauf Drive folder (or the file AfroKauf sent you). Click into the text, press Ctrl+A (select all), then Ctrl+C (copy). On a Mac: Cmd instead of Ctrl.',
       'Go back to the script editor, click into Code.gs, press Ctrl+A and then Ctrl+V. The old text (function myFunction…) is replaced.',
       'Press Ctrl+S (or the disk icon) to save. No red error message should appear.'])
warn('Paste the whole file. If the first line is not “/**” or the last lines are missing, copy again.')

h2('A4. Add the phone app (App.html)')
steps(['In the script editor, next to “Files”, click + › HTML.',
       'Type the name: App (exactly this – capital A, without .html; the editor adds .html itself). Press Enter.',
       'Open “Shop Manager - App.html.txt”, copy everything (Ctrl+A, Ctrl+C), click into App.html, Ctrl+A, Ctrl+V, Ctrl+S.'])
note('If the file is called app.html or App.html.html, the phone app shows an error. Rename it to App with the three dots next to the file name.')

h2('A5. Run setup and allow the script')
steps(['At the top of the editor there is a drop-down with function names. Choose setup.',
       'Click Run. A window “Authorization required” appears. Click Review permissions and choose the shop’s Google account.',
       'Google shows “Google hasn’t verified this app”. This is normal for your own script. Click Advanced, then “Go to AfroKauf Shop Manager (unsafe)”.',
       'Read the list (see and edit your spreadsheets, connect to an external service, run when you are not present) and click Allow.',
       'The log at the bottom shows “Execution completed”. In the sheet tab you see a message “Shop Manager is ready” – click OK.'])
table(['Permission Google asks for', 'Why the Shop Manager needs it'], [
    ['See, edit, create and delete your spreadsheets', 'To write products, movements, lists and the dashboard into this sheet.'],
    ['Connect to an external service', 'Only to send the nightly summary to the AfroKauf Hub – and only if Share = Yes.'],
    ['Allow this application to run when you are not present', 'For the nightly update at 1 am (lists, dashboard, summary).'],
    ['Display and run third-party web content in prompts and sidebars', 'For the small windows (phone app link, QR code, what is shared).'],
], widths=[7, 9.5])

h2('A6. Check the tabs and the menu')
para('Go back to the sheet and reload the page (F5). After a few seconds a new menu “AfroKauf Shop Manager” appears to the right of Help. The sheet now has these tabs:')
shot('sm-menu', 16.5, 'The menu “AfroKauf Shop Manager” with all functions.')
table(['Tab', 'What it is for', 'Who writes in it'], [
    ['Dashboard', 'The overview (calculated)', 'Nobody – it is rewritten every night and with menu › Refresh'],
    ['Products', 'One line per product', 'Owner (or the phone app › New product)'],
    ['Movements', 'The stock ledger: every goods in, sale, waste, count …', 'Only the phone app and the sales import'],
    ['Sales import', 'Paste the till’s daily sales here', 'Owner, once a day'],
    ['Reorder', 'What to order, by supplier (calculated)', 'Nobody'],
    ['Expiry', 'What expires soon (calculated)', 'Nobody'],
    ['Suppliers', 'Supplier contacts and lead times', 'Owner'],
    ['Costs', 'Rent, wages, energy … for the monthly profit', 'Owner'],
    ['Zones', 'Floor zones and their shelf metres', 'Owner, once'],
    ['Shared with AfroKauf', 'Log of every summary sent', 'Nobody (the script)'],
    ['Settings', 'Shop name, PIN, sharing switch, Hub key …', 'Owner, once'],
], widths=[3.6, 6.9, 6])

h2('A7. Fill in the Settings tab')
shot('sm-settings', 16.5, 'The Settings tab. Type only in column B (Value); column C explains each line.')
table(['Setting', 'What to type', 'Example'], [
    ['Shop name', 'The name as on AfroKauf', 'Lagos Taste Afroshop'],
    ['AfroKauf shop reference', 'The reference from the sign-up email', 'AK-LTA-20261121-015412-347'],
    ['City', 'Shop city', 'Frankfurt'],
    ['Owner email', 'For your own records (not shared)', 'owner@…'],
    ['Staff PIN (phone app)', '4 to 8 digits. Staff type it in the phone app. Change it when someone leaves.', '2468 (choose your own!)'],
    ['Phone app address', 'Filled in step A11', 'https://script.google.com/macros/s/…/exec'],
    ['Expiry warning (days)', 'Goods expiring within this many days appear on Expiry', '30'],
    ['Slow mover (days without sale)', 'Goods in stock but not sold for this long', '60'],
    ['Share summary with AfroKauf', 'No until the membership terms are signed; then Yes', 'No → later Yes'],
    ['AfroKauf Hub address', 'Given by AfroKauf (step H6)', 'https://script.google.com/macros/s/…/exec'],
    ['AfroKauf Hub key', 'Given by AfroKauf, keep private', '40 letters and numbers'],
    ['Version', 'Do not change', '1.0'],
], widths=[4.6, 7.4, 4.5])

h2('A8. Measure the floor zones')
para('On the Zones tab, write the real shelf length of each zone in metres (add the shelves together: 3 shelves of 2 m = 6). '
     'You can rename zones or add new ones (e.g. “Fresh vegetables”, “Fabrics”). Products are then given a zone on the Products tab.')
shot('sm-zones', 12, 'The Zones tab with the starting values. Change them to your shop.')

h2('A9. Add the suppliers')
shot('sm-suppliers', 16.5, 'Suppliers: the name must be written exactly the same on the Products tab, so the reorder list can show the phone and email.')

h2('A10. Add the products')
para('Type the products on the Products tab, one per line, starting in row 2. Leave the SKU empty – menu › “Give SKUs to products without one” makes readable SKUs for all new lines. '
     'You can also add products with the phone app (part 5.5), which makes the SKU at once.')
shot('sm-products', 16.5, 'The Products tab. The last three columns (marked) are calculated by the sheet – never type in them.')
table(['Column', 'What to type', 'Required?'], [
    ['SKU', 'Leave empty; menu › Give SKUs… fills it (e.g. AK-FD-GARIIJEBU-1KG-0001)', 'made automatically'],
    ['Barcode', 'The EAN on the pack (scan it into the cell with a hand scanner)', 'recommended'],
    ['Product', 'Name as customers know it: “Gari Ijebu”', 'yes'],
    ['Category', 'Choose from the list: Food, Drinks, Frozen, Hair & Beauty, Fashion, Household, Services, Other', 'yes'],
    ['Unit', 'Pack size: 1 kg, 500 g, 1 l, 330 ml, 1 pack', 'recommended'],
    ['Supplier', 'Exactly as on the Suppliers tab', 'recommended'],
    ['Cost price', 'What you pay per unit (without VAT if you can claim VAT back)', 'yes'],
    ['Sell price', 'Shelf price per unit', 'yes'],
    ['Zone', 'Floor zone from the Zones tab', 'recommended'],
    ['Shelf place', 'Where it stands: A2, Fridge 1, Freezer 2', 'optional'],
    ['Reorder level', 'At or below this stock the product goes on the Reorder list', 'for important products'],
    ['Reorder qty', 'How many you normally order (empty = twice the level)', 'optional'],
    ['Active', 'Yes, or No for products you no longer sell (keeps the history)', 'yes'],
    ['Stock, Stock value, Margin %', 'Calculated by the sheet from the Movements tab', 'never type here'],
], widths=[3.4, 10.1, 3])
note('SKUs are readable: AK = AfroKauf, FD = food, GARIIJEBU = product, 1KG = size, 0001 = running number. '
     'The part without the number (AK-FD-GARIIJEBU-1KG) is the same in every shop – that is how the Hub compares prices.')

h2('A11. Publish the phone app')
steps(['In the script editor click the blue Deploy button (top right) › New deployment.',
       'Click the gear next to “Select type” and choose Web app.',
       'Description: Phone app 1.0. Execute as: Me (your shop account). Who has access: Anyone.',
       'Click Deploy. If Google asks again for permission, allow it as in step A5.',
       'Copy the “Web app” address (it ends in /exec). Click Done.',
       'Paste the address in the sheet: Settings › Phone app address (column B).'])
warn('“Anyone” means anyone with the address sees the PIN screen. Nothing works without the Staff PIN, which is checked on the server. '
     'After 5 wrong PINs the app locks for 10 minutes. Still: do not post the address publicly.')

h2('A12. Open the app on the phone')
steps(['In the sheet: menu › “Open the phone app (scan, goods in, count)”. A window shows the address.',
       'Send it to the shop phone (WhatsApp to yourself, or email) and open it in Chrome (Android) or Safari (iPhone).',
       'Add it to the home screen: Android Chrome › ⋮ › Add to Home screen. iPhone Safari › Share › Add to Home Screen.',
       'Open it from the home screen and type the Staff PIN.',
       'Android phones can instead install the AfroKauf Shop app and connect it with the QR code: menu › “Connect the Android app (QR code)” – see the Android guide.'])
shot('sm-dialog-applink', 12, 'Menu › Open the phone app: the address to open on the phone.')
phones(['app-1-pin', 'app-2-search', 'app-3-product'], 'Phone app: PIN, search, product card.')

h2('A13. Count the starting stock')
para('The Shop Manager only knows stock that was booked. So walk through the shop once with the phone: scan or search each product, tap Count, '
     'type what is on the shelf and save. The app books the difference. Do this when the shop is closed, zone by zone.')
phones(['app-6-count', 'app-5-saved'], 'Count: type what is on the shelf now; the app books the difference and shows the new stock.')

h2('A14. Enter the fixed costs')
para('On the Costs tab write one line per cost with date, category, amount and a note (rent on the 1st, wages, energy …). '
     'The Dashboard then shows a rough profit per month.')
shot('sm-costs', 12, 'The Costs tab.')
note('Setup is complete. From now on the lists and the dashboard update every night by themselves (about 1 am), and with menu › “Refresh stock lists and dashboard”.')

# ====================================================================== 5
h1('5. Daily and weekly work')
h2('5.1 The routine')
table(['When', 'What', 'Where', 'Minutes'], [
    ['Every delivery', 'Book goods in (with cost price, best-before, delivery note)', 'Phone app › Goods in', '1 per product'],
    ['Every day (evening)', 'Paste the till’s sales and book them', 'Sheet › Sales import › menu', '5'],
    ['Every day', 'Waste / expired goods', 'Phone app › Waste', '1'],
    ['Every morning', 'Look at Reorder and Expiry', 'Sheet tabs', '3'],
    ['Every week', 'Count one zone (rotating)', 'Phone app › Count', '15'],
    ['Every month', 'Enter costs; look at the Dashboard', 'Costs, Dashboard', '10'],
    ['Every January', 'Archive last year (part 10.3)', 'Sheet', '20'],
], widths=[3.4, 6.4, 4.4, 2.3])

h2('5.2 Goods in (every delivery)')
steps(['Open the phone app, scan the barcode (or type the name).',
       'Tap Goods in. Type the quantity, the cost price per unit (if it changed), the best-before date and the delivery note number.',
       'Tap Save. The app shows “Saved: +24. New stock: 32”.'])
phones(['app-3-product', 'app-4-goods-in', 'app-5-saved'], 'Goods in: product → form → saved. The newest cost price becomes the product’s cost price.')
note('With a Bluetooth hand scanner: tap into the search field, scan, and the product opens. Fastest way for big deliveries.')

h2('5.3 Count (stock check)')
para('Type what is on the shelf now, not the difference. The app books the difference as “Count correction”. Counting the same number twice books nothing.')

h2('5.4 Waste, customer returns, returns to the supplier')
bullets([('Waste / expired: ', 'broken, spoiled or expired goods. Shows up in the money lost per month.'),
         ('Customer return: ', 'the customer brings a product back and it goes back on the shelf.'),
         ('Return to supplier: ', 'you send goods back to the supplier.'),
         ('Sale (back office): ', 'only for sales that are already in the till, e.g. a wholesale invoice. Normal sales come from the sales import.')])

h2('5.5 New products from the phone')
para('Search for the product. If nothing is found, tap New product: the name (or a scanned barcode) is already filled in. Add size, category, prices, zone and reorder level, then Save product. The SKU is made automatically.')
phones(['app-2-search', 'app-7-new'], 'Search (several results) and New product.')

h2('5.6 Sales import from the till (every day)')
steps(['In the till’s back office, export the day’s item sales (CSV or Excel).',
       'Open the file, copy the rows, and paste them on the Sales import tab starting in A2, in this column order: Date, SKU or barcode, Product name, Qty, Price per unit.',
       'Menu › “Book the sales import (from the till)”.',
       'A message says how many lines were booked. Booked lines disappear. Lines that do not match a product stay, with a note in the Problem column.',
       'Fix the problem (add the product, or correct the barcode) and book again.'])
shot('sm-sales-import-before', 16.5, 'Before: the day’s sales pasted (here only two lines are shown).')
shot('sm-sales-import-after', 16.5, 'After booking: these two lines stayed because the products are not on the Products tab yet. The Problem column says what to do.')
note('Put the AfroKauf SKU or the barcode into the till’s article-number field once. Then every import matches by itself.')

h2('5.7 The lists: Reorder and Expiry')
shot('sm-reorder', 16.5, 'Reorder: products at or below their reorder level, grouped by supplier with phone/email, suggested order quantity, days left and order value.')
shot('sm-expiry', 16.5, 'Expiry: deliveries that expire soon. The oldest deliveries are assumed sold first, so only what is probably still on the shelf appears.')

h2('5.8 The Dashboard')
table(['Figure', 'Meaning'], [
    ['Active products', 'Products with Active = Yes'],
    ['Stock value (at cost)', 'Stock × cost price – money sitting on the shelves'],
    ['Products to reorder / Deliveries expiring soon / Slow movers', 'Count of lines on the lists'],
    ['Sales last 7 / 30 days', 'From the sales import (and back-office sales)'],
    ['Gross margin last 30 days', 'Sales minus cost of the goods sold, and in % of sales'],
    ['Sales / margin / costs this month', 'From the 1st of the month; costs from the Costs tab'],
    ['Rough profit this month', 'Margin minus costs. Early in the month it is negative because rent is paid on the 1st – that is normal.'],
    ['Top products (30 days)', 'Best sellers by sales'],
    ['Floor zone: sales per metre', 'Which shelf space earns most. Use it to decide where more or less shelf space pays off.'],
], widths=[6, 10.5])
h2('5.9 The ledger (Movements)')
shot('sm-movements', 16.5, 'Movements: every stock change with date, type, quantity, value, reference and who entered it. Stock = the sum of this list.')
warn('Never delete or change old rows on Movements. To correct a mistake, book a Count. The tab warns you if you try to edit it.')

# ====================================================================== 6
h1('6. Sharing with AfroKauf')
steps(['Sign the membership terms with the sharing clause (part 8).',
       'AfroKauf gives you the Hub address and your Hub key (step H6). Type them into Settings.',
       'Menu › “Show what is shared with AfroKauf”: you see exactly what will be sent.',
       'Set “Share summary with AfroKauf” to Yes.',
       'Optional: menu › “Send summary to AfroKauf now” to test. The tab “Shared with AfroKauf” shows Sent.'])
shot('sm-dialog-shared', 16.5, 'Menu › Show what is shared: the exact content of tonight’s summary.')
shot('sm-shared', 14, 'The log: every sending with the result and the figures.')
para('To stop sharing: set the switch to No. Nothing is sent from that night on. AfroKauf deletes the data on request (part 8).')

# ====================================================================== 7
h1('7. The AfroKauf Hub (for AfroKauf)')
h2('H1–H5. Set up the Hub (once)')
steps([('H1 ', 'Sign in to the AfroKauf Google account. Open sheets.new and name it “AfroKauf Hub”.'),
       ('H2 ', 'Extensions › Apps Script. Rename the project “AfroKauf Hub”. Paste “AfroKauf Hub - Hub.gs.txt” into Code.gs and save.'),
       ('H3 ', 'Choose setup in the function list › Run › allow (as in step A5). The tabs appear and a 6 am trigger is set.'),
       ('H4 ', 'Deploy › New deployment › Web app. Execute as: Me. Who has access: Anyone. Deploy and copy the /exec address.'),
       ('H5 ', 'In the Hub sheet › Settings: paste the address in “Hub address (this web app)”, write the owner email for the morning overview.')])
shot('hub-menu', 14, 'The Hub menu.')
h2('H6. Add each shop')
steps(['Menu › AfroKauf Hub › Add a shop (makes its key).',
       'Type: reference | shop name | city, for example: AK-LTA-20261121-015412-347 | Lagos Taste Afroshop | Frankfurt.',
       'A window shows the Hub address and the shop’s key. Give both to the shop (in person or by phone – not in a group chat). The shop types them into its Settings.'])
shot('hub-dialog-addshop', 16.5, 'After “Add a shop”: the two values for the shop’s Settings.')
shot('hub-shops', 16.5, 'The Shops tab: reference, key (keep private), Active/Paused, last summary. Set a shop to Paused to stop accepting its data.')
h2('H7. Read the network every morning')
shot('hub-network', 16.5, 'Network: totals of all reporting shops, one line per shop (days silent!), and sales per shelf metre across the network.')
shot('hub-alerts', 16.5, 'Alerts: silent shops, sold out, reorder, expiring.')
shot('hub-prices', 16.5, 'Price comparison: the same product bought at different prices. “Possible saving / month” = what the dearer shops would save at the lowest price. Start joint buying here.')
shot('hub-top', 16.5, 'Top products in the network by group code.')
shot('hub-daily', 16.5, 'Daily: one line per shop per day – the history for charts later.')
h2('H8. Group codes: how the Hub knows it is the same product')
para('The SKU without its running number is the group code: AK-FD-GARIIJEBU-1KG-0001 in one shop and AK-FD-GARIIJEBU-1KG-0137 in another '
     'are both AK-FD-GARIIJEBU-1KG. Because SKUs are made from name and size, products named alike match by themselves. '
     'When two shops name the same product differently (“Gari (sour)” and “Ijebu gari”), correct the readable part of the SKU in one shop. '
     'Later AfroKauf can keep a shared product list so every shop starts with the same SKUs.')
h2('Security of the Hub')
bullets(['Every summary is signed with the shop’s own key (HMAC-SHA256). Without the key nobody can send figures in a shop’s name; a shop cannot send figures for another shop.',
         'Old summaries sent again are refused (older than 3 days). Every refusal is on the Log tab with the reason.',
         'If a key leaks: delete the shop line, add the shop again (new key) and give the shop the new key.',
         'The Hub sheet is private to AfroKauf. Share it only with team members who need it.'])

# ====================================================================== 8
h1('8. Data protection and the membership terms')
para('Shop figures are business data, not customer data. But for a sole trader they can still count as personal data (they tell something '
     'about the person’s income). So treat them carefully and put the rules in writing. Have a lawyer check the final text.')
h2('8.1 Suggested clause for the membership terms (draft)')
para('“Shop Manager and data sharing. As a member you may use the AfroKauf Shop Manager free of charge. The Shop Manager runs in your own '
     'Google account; your data stays with you. You may choose to share a daily summary with AfroKauf (switch “Share summary with AfroKauf”). '
     'The summary contains your product list with stock, purchase and sale prices, units sold and sales, your floor zones and totals. '
     'It never contains customer data. AfroKauf uses the summary only to (a) organise joint buying and better purchase prices, '
     '(b) show your products’ availability in the AfroKauf shop if you wish, and (c) produce network figures in which no single shop can be recognised. '
     'AfroKauf does not show your prices or figures to other shops or to third parties. You can stop sharing at any time by setting the switch to No; '
     'on request AfroKauf deletes your shared data within 30 days.”')
h2('8.2 Rules for AfroKauf')
bullets(['Show other shops only anonymous or average figures (“the network pays 2,30 € to 2,90 € for gari”), never “Shop X pays …”, unless that shop agreed.',
         'Keep the Hub private; give access only to the people who need it.',
         'Delete a shop’s rows on Stock now, Zones now and Daily when it leaves and asks for it.',
         'Careful with prices between competitors: talking about joint buying is fine; agreeing on sale prices between shops is not (competition law).'])

# ====================================================================== 9
h1('9. The pilot: 3 to 5 shops, 8 weeks')
table(['Week', 'What happens', 'Who'], [
    ['0', 'Choose 3–5 shops (one per type: food, beauty, mixed). Sign membership terms with the sharing clause.', 'AfroKauf'],
    ['1', 'Set up each Shop Manager together (part 4, about 1 hour on site). Enter the top 50 products. Count once.', 'AfroKauf + shop'],
    ['2', 'Find out how each till exports sales. Daily import starts.', 'Shop, AfroKauf helps'],
    ['3–4', 'Add the rest of the products. Use goods in for every delivery. Hub collects.', 'Shop'],
    ['5', 'First Price comparison: pick 3 products for a first joint purchase.', 'AfroKauf'],
    ['6–7', 'Joint purchase delivered. Reorder and expiry lists in daily use.', 'All'],
    ['8', 'Review: time saved, waste reduced, money saved on joint buying. Decide on the rollout.', 'AfroKauf + shops'],
], widths=[1.6, 11.4, 3.5])
h2('9.1 What to measure')
bullets(['Minutes per day the shop spends on stock (before / after).',
         'Value of expired goods thrown away per month (Waste in the ledger).',
         'Euro saved on the first joint purchase.',
         'Share of days each shop reported (Network › days silent).',
         'Would the shop pay for it later? (Premium feature or a reason to stay a member.)'])

# ====================================================================== 10
h1('10. Updates and care')
h2('10.1 A new code version from AfroKauf')
steps(['Open the sheet › Extensions › Apps Script.',
       'Replace the text of Code.gs (and App.html if it changed) as in steps A3/A4. Save.',
       'Run setup once more (it only adds what is missing; your data stays).',
       'Deploy › Manage deployments › pencil (edit) › Version: New version › Deploy. The address stays the same.'])
warn('Without “New version” the phone keeps the old app. This is the most common reason for “my change does not work”.')
h2('10.2 Rules that keep the sheet healthy')
bullets(['Never move or delete columns on Products and Movements. Own columns can be added at the far right.',
         'Never type in the calculated columns (Stock, Stock value, Margin %) or on Dashboard, Reorder, Expiry.',
         'Never change old Movements rows; correct with Count.',
         'Keep the Staff PIN private and change it when staff leave.'])
h2('10.3 New year (January)')
steps(['File › Make a copy: “AfroKauf Shop Manager – <shop> – 2026 archive”.',
       'In the working sheet, count every product once (zone by zone) – this sets the new starting stock.',
       'Delete the old year’s Movements rows except the new counts (or ask AfroKauf to help).'])

# ====================================================================== 11
h1('11. Limits and when to move on')
bullets([('Size: ', 'fine for a shop with up to about 3,000 products and 50,000 ledger lines a year.'),
         ('People at the same time: ', 'Apps Script handles about 30 actions at once – plenty for one shop.'),
         ('Not offline: ', 'the phone app needs internet.'),
         ('The Hub: ', 'fine for about 50–100 shops. Beyond that, move the Hub to a database – the shops change nothing, because the summary format stays.'),
         ('Later features: ', 'a shared product list, purchase orders by email from the Reorder tab, stock shown on the AfroKauf website, click & collect from the nearest shop.')])

# ====================================================================== 12
h1('12. Problems and answers')
table(['Problem', 'Answer'], [
    ['No “AfroKauf Shop Manager” menu', 'Reload the sheet (F5) and wait 10 seconds. If still missing: run setup again in the script editor.'],
    ['“Authorization required” every time', 'Finish the permission steps in A5 (Advanced › Go to … › Allow).'],
    ['Phone shows “Script function not found: doGet”', 'Code.gs was not pasted completely or not saved. Paste again, save, deploy a New version.'],
    ['Phone shows an error about App', 'The HTML file must be called App (step A4).'],
    ['The phone shows an old version', 'Deploy › Manage deployments › New version.'],
    ['“The owner must set a Staff PIN”', 'Write 4 to 8 digits in Settings › Staff PIN (phone app).'],
    ['“Too many wrong PINs”', 'Wait 10 minutes.'],
    ['Camera does not start', 'Allow the camera for the page, or tap the camera button again: the app then takes a photo of the barcode.'],
    ['Stock looks wrong', 'Filter Movements by the SKU and look at the lines. Correct with Count – never change old rows.'],
    ['Sales import line stays on the tab', 'Read the Problem column: usually the product is missing or has another barcode. Add or fix it, then book again.'],
    ['Product not on the Reorder list', 'Reorder level is empty, or Active = No.'],
    ['“Shared with AfroKauf” says Not sent', 'Check the switch (Yes), the Hub address (ends in /exec) and the Hub key.'],
    ['Hub Log says Wrong signature', 'The shop typed the key wrongly. Copy it again from the Hub’s Shops tab.'],
    ['Hub Log says Summary is too old', 'The shop computer clock is wrong, or an old message was sent again.'],
    ['Hub: shop shows days silent', 'Check the shop’s “Shared with AfroKauf” tab and its switch.'],
], widths=[5.5, 11])

# ====================================================================== 13
h1('13. Reference')
h2('13.1 Movement types')
table(['Type', 'Stock', 'Typed in the app as', 'Value is calculated with'], [
    ['Goods in', '+', 'quantity received', 'cost price'],
    ['Sale', '−', 'quantity sold (normally from the sales import)', 'sell price'],
    ['Waste', '−', 'quantity thrown away', 'cost price'],
    ['Count correction', '±', 'what is on the shelf now', 'cost price'],
    ['Customer return', '+', 'quantity returned', 'sell price'],
    ['Return to supplier', '−', 'quantity sent back', 'cost price'],
], widths=[3.8, 1.5, 6.2, 5])
h2('13.2 Words used in this guide')
table(['Word', 'Meaning'], [
    ['SKU', 'Stock keeping unit: the shop’s own product code, e.g. AK-FD-GARIIJEBU-1KG-0001.'],
    ['Group code', 'The SKU without its number; the same product in every shop.'],
    ['Ledger', 'The Movements tab: a list of every stock change. Stock is the sum.'],
    ['FIFO', 'First in, first out: the oldest delivery is sold first (used for the Expiry list).'],
    ['Web app / /exec address', 'The address of the phone app (or the Hub) after Deploy.'],
    ['Trigger', 'A timer in Apps Script: nightly at 1 am (shop) and 6 am (Hub).'],
    ['TSE / KassenSichV', 'The certified security module and the law for tills in Germany.'],
], widths=[4, 12.5])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
