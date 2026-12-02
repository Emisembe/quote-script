#!/usr/bin/env python3
"""Build "AfroKauf Shop Manager and Hub – pilot guide" as a .docx (uploaded to Drive as a Google Doc).
    python3 build_shop_manager_guide_docx.py <out.docx> [phone-app-screenshot.png]
The ERP-lite for member shops (stock, goods in, sales import, costs, floor space, reorder, expiry) and the AfroKauf Hub
that shows the whole network. Plain English.
"""
import pathlib
import sys

_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_here.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))

OUT = pathlib.Path(sys.argv[1])
SHOT = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None

doc.add_heading('AfroKauf Shop Manager and Hub – pilot guide', level=0)
para('A free back office for member shops on Google Sheets, and one page for AfroKauf that shows the whole network. '
     'This guide explains what it does, what it must never do, how to set it up and how to run a pilot with 3 to 5 shops.')
para('Version 1.0 (pilot), December 2026. Code: Shop Manager = Code.gs + App.html, Hub = Hub.gs (folder “13 Shop Manager (ERP pilot)”).')

# ------------------------------------------------------------------ 1
h1('1. The idea in one page')
bullets([('For the shop: ', 'one Google Sheet that knows every product, its SKU, its stock, its cost and sell price, where it stands in the shop, '
          'what must be reordered and what expires soon. Staff use a phone app to book goods in, count and waste. '
          'Sales come from the shop’s own till once a day.'),
         ('For AfroKauf: ', 'the Hub. Every night, each shop that agreed sends a small summary. The Hub shows all shops on one page: '
          'stock value, sales, margin, what is low, what expires, which shop is silent, and – most important – '
          'where the same product is bought at different prices (joint buying).'),
         ('Membership bonus: ', 'the Shop Manager is free for members. It saves the shop time and money, and it gives AfroKauf the '
          'network view needed for joint buying, the shop warehouse network and click & collect.')])
table(['Part', 'Who has it', 'What it is'], [
    ['Shop Manager', 'Each member shop (its own Google account)', 'Google Sheet with 11 tabs + phone app (web app)'],
    ['AfroKauf Hub', 'AfroKauf only', 'Google Sheet with 10 tabs + a receiving address (web app)'],
    ['Nightly summary', 'Sent from shop to Hub at 1 am', 'Totals and per product: stock, prices, units sold, sales. Never customer data.'],
], widths=[3.5, 5.5, 7.5])

# ------------------------------------------------------------------ 2
h1('2. What it is not (read this first)')
h2('2.1 Not a cash register')
para('In Germany every electronic till must have a certified security module (TSE) and must be registered with the tax office '
     '(KassenSichV, § 146a AO). A Google Sheet cannot do this. So the Shop Manager never takes payments and never prints receipts.')
bullets(['The shop keeps selling with its own certified till (or a till app like Lightspeed, ready2order, SumUp, orderbird).',
         'Once a day the shop exports the sales from the till (date, SKU or barcode, product, quantity, price) and pastes them on the '
         '“Sales import” tab. One click books them and takes them out of stock.',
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

# ------------------------------------------------------------------ 3
h1('3. What the shop gets')
table(['Tab', 'What it does'], [
    ['Dashboard', 'Stock value, products to reorder, expiring goods, slow movers, sales 7/30 days, margin, costs and rough profit this month, '
                  'top 10 products, sales per shelf metre for each floor zone.'],
    ['Products', 'One line per product: SKU (made automatically), barcode, name, category, size, supplier, cost and sell price, floor zone, '
                 'shelf place, reorder level and quantity. Stock, stock value and margin are calculated by the sheet.'],
    ['Movements', 'The stock ledger: every goods in, sale, waste, count correction and return. Stock = the sum of this list. '
                  'Old rows are never changed (a warning appears if someone tries).'],
    ['Sales import', 'Paste the till’s daily sales here, then menu › Book the sales import.'],
    ['Reorder', 'What to order, grouped by supplier, with phone/email, suggested quantity, days left and order value.'],
    ['Expiry', 'Deliveries that expire soon (oldest assumed sold first), with shelf place and value.'],
    ['Suppliers', 'Name, contact, phone, email, lead time.'],
    ['Costs', 'Rent, wages, energy … one line per cost, for the monthly rough profit.'],
    ['Zones', 'Floor zones and their shelf metres (for sales per metre).'],
    ['Shared with AfroKauf', 'Log of every summary sent (or not sent) and the figures.'],
    ['Settings', 'Shop name, reference, PIN for the phone app, warning days, sharing switch, Hub address and key.'],
], widths=[3.5, 13])
h2('3.1 The phone app')
para('A web app that opens on any phone (add it to the home screen). Staff log in with the Staff PIN. '
     'They search by typing, with a hand scanner (it types the barcode and presses Enter) or with the phone camera '
     '(if the camera does not start, the app takes a photo of the barcode instead).')
bullets([('Goods in: ', 'quantity, cost price, best-before date, delivery note number. The newest cost price becomes the product’s cost price.'),
         ('Count: ', 'type what is on the shelf; the app books the difference.'),
         ('Waste / expired, Customer return, Return to supplier, Sale (back office).', ''),
         ('New product: ', 'name, size, category, barcode, prices, zone. The SKU is made automatically, e.g. AK-FD-GARIIJEBU-1KG-0001.')])
if SHOT and SHOT.exists():
    image(SHOT, 16.5, 'The phone app: PIN, product after scanning, goods in, saved, new product.')
note('Every app action checks the PIN on the server. After 5 wrong PINs the app waits 10 minutes. Change the PIN when a staff member leaves.')
para('Android phones can also use the AfroKauf Shop app: the same phone app with an AfroKauf icon, full screen and the phone’s own fast scanner. '
     'It connects by scanning a QR code from the sheet (menu › Connect the Android app). See the guide “AfroKauf Shop app for Android – install and connect”.')
h2('3.2 Floor space')
para('On the Zones tab the shop writes how many shelf metres each zone has (Food 6 m, Hair & Beauty 4 m …). Each product has a zone. '
     'The Dashboard then shows sales per shelf metre. Example: if Hair & Beauty earns 120 € per metre and Food 40 €, more shelf for '
     'Hair & Beauty may pay off. Shelf place (e.g. “A2”) helps staff find goods and appears on the Expiry list.')

# ------------------------------------------------------------------ 4
h1('4. Set up the Shop Manager (about 20 minutes per shop)')
steps([('Make the sheet: ', 'in the shop’s Google account, create a new Google Sheet called “AfroKauf Shop Manager – <shop name>”.'),
       ('Add the code: ', 'Extensions › Apps Script. Replace the text in Code.gs with the Shop Manager Code.gs. '
        'Then + › HTML, name it App (exactly), and paste App.html. Save.'),
       ('Run setup: ', 'choose the function setup and press Run. Allow the permissions (it is your own script). The 11 tabs appear.'),
       ('Fill in Settings: ', 'shop name, AfroKauf shop reference (AK-… from the sign-up), city, owner email, Staff PIN (4 to 8 digits).'),
       ('Publish the phone app: ', 'Deploy › New deployment › Web app. Execute as: Me. Who has access: Anyone. Copy the address that ends '
        'in /exec and paste it in Settings › Phone app address.'),
       ('Add products: ', 'type them on the Products tab (leave SKU empty and use menu › Give SKUs to products without one) or add them '
        'with the phone app. Fill reorder levels for the important products.'),
       ('Count once: ', 'walk through the shop with the phone and use Count for each product. This sets the starting stock.'),
       ('Daily: ', 'paste the till export on Sales import and use menu › Book the sales import.')])
note('After any change to the code: Deploy › Manage deployments › edit › Version: New version › Deploy. Otherwise the phone keeps the old version.')
h2('4.1 Getting sales out of the till')
para('Most till systems can export the day’s sales as a CSV/Excel file (often called “Artikelumsatz” or “Item sales report”). '
     'Copy the columns into Sales import in this order: Date, SKU or barcode, Product name, Qty, Price per unit. '
     'Lines that do not match a product stay on the tab with a note in the Problem column, so nothing is lost. '
     'Tip: put the AfroKauf SKU or the barcode into the till’s article number field once, then every import matches by itself.')

# ------------------------------------------------------------------ 5
h1('5. The AfroKauf Hub')
h2('5.1 Set up (once)')
steps([('Make the sheet: ', 'in the AfroKauf Google account (infoafrokauf@…), new Google Sheet “AfroKauf Hub”. Extensions › Apps Script › paste Hub.gs into Code.gs.'),
       ('Run setup: ', 'it makes the tabs and a 6 am trigger.'),
       ('Publish: ', 'Deploy › New deployment › Web app (Execute as: Me, Who has access: Anyone). Paste the /exec address in Settings › Hub address.'),
       ('Owner email: ', 'write it in Settings for the short morning overview.'),
       ('Add each pilot shop: ', 'menu › AfroKauf Hub › Add a shop. Type: reference | shop name | city. The Hub makes a private key and shows '
        'the two values the shop types into its own Settings (Hub address and Hub key).'),
       ('Shop says Yes: ', 'after signing the membership terms, the shop sets “Share summary with AfroKauf” to Yes. From that night on its figures arrive.')])
h2('5.2 What you see')
table(['Tab', 'What it shows'], [
    ['Network', 'Totals of all reporting shops (stock value, sales 7/30 days, margin, to reorder, expiring), one line per shop with days '
                'since its last summary, and sales per shelf metre per zone across the network.'],
    ['Alerts', 'Silent shops, products sold out (check that the website shows “Sold out”), products to reorder, expiring deliveries.'],
    ['Price comparison', 'The same product (same group code) bought by different shops at different prices: lowest and highest price, '
                         'which shop, and the possible saving per month if everyone bought at the lowest price. These are your joint-buying candidates.'],
    ['Top products', 'What sells in the network, by group code: units, sales, stock, number of shops.'],
    ['Shops', 'Reference, name, city, key, Active/Paused, last summary. Set a shop to Paused to stop accepting its data.'],
    ['Daily', 'One line per shop per day (history for charts later).'],
    ['Stock now / Zones now', 'The latest figures per product and zone of every shop.'],
    ['Log', 'Every summary received or refused, with the reason.'],
], widths=[3.5, 13])
h2('5.3 Group codes: how the Hub knows it is the same product')
para('The SKU without its running number is the group code: AK-FD-GARIIJEBU-1KG-0001 in one shop and AK-FD-GARIIJEBU-1KG-0137 in another '
     'are both AK-FD-GARIIJEBU-1KG. Because SKUs are made from the name and size, products named alike match by themselves. '
     'When two shops name the same product differently (“Gari (sour)” and “Ijebu gari”), correct the readable part of the SKU in one shop. '
     'Later AfroKauf can keep a shared product list so every shop starts with the same SKUs.')
h2('5.4 Security')
bullets(['Every summary is signed with the shop’s own key (HMAC-SHA256). Without the key nobody can send figures in a shop’s name; '
         'a shop cannot send figures for another shop.',
         'Old summaries sent again are refused (older than 3 days).',
         'If a key leaks: delete the shop line, add the shop again (new key), and give the shop the new key.',
         'The Hub sheet is private to AfroKauf. Share it only with team members who need it.'])

# ------------------------------------------------------------------ 6
h1('6. Data protection and the membership terms')
para('Shop figures are business data, not customer data. But for a sole trader they can still count as personal data (they tell something '
     'about the person’s income). So treat them carefully and put the rules in writing. Have a lawyer check the final text.')
h2('6.1 Suggested clause for the membership terms (draft)')
para('“Shop Manager and data sharing. As a member you may use the AfroKauf Shop Manager free of charge. The Shop Manager runs in your own '
     'Google account; your data stays with you. You may choose to share a daily summary with AfroKauf (switch “Share summary with AfroKauf”). '
     'The summary contains your product list with stock, purchase and sale prices, units sold and sales, your floor zones and totals. '
     'It never contains customer data. AfroKauf uses the summary only to (a) organise joint buying and better purchase prices, '
     '(b) show your products’ availability in the AfroKauf shop if you wish, and (c) produce network figures in which no single shop can be recognised. '
     'AfroKauf does not show your prices or figures to other shops or to third parties. You can stop sharing at any time by setting the switch to No; '
     'on request AfroKauf deletes your shared data within 30 days.”')
h2('6.2 Rules for AfroKauf')
bullets(['Show other shops only anonymous or average figures (“the network pays 2,30 € to 2,90 € for gari”), never “Shop X pays …”, unless that shop agreed.',
         'Keep the Hub private; give access only to the people who need it.',
         'Delete a shop’s rows on Stock now, Zones now and Daily when it leaves and asks for it.',
         'Careful with prices between competitors: talking about joint buying is fine; agreeing on sale prices between shops is not (competition law).'])

# ------------------------------------------------------------------ 7
h1('7. The pilot: 3 to 5 shops, 8 weeks')
table(['Week', 'What happens', 'Who'], [
    ['0', 'Choose 3–5 shops (one per type: food, beauty, mixed). Sign membership terms with the sharing clause.', 'AfroKauf'],
    ['1', 'Set up each Shop Manager together (1 hour on site). Enter the top 50 products. Count once.', 'AfroKauf + shop'],
    ['2', 'Find out how each till exports sales. Daily import starts.', 'Shop, AfroKauf helps'],
    ['3–4', 'Add the rest of the products. Use goods in for every delivery. Hub collects.', 'Shop'],
    ['5', 'First Price comparison: pick 3 products for a first joint purchase.', 'AfroKauf'],
    ['6–7', 'Joint purchase delivered. Reorder and expiry lists in daily use.', 'All'],
    ['8', 'Review: time saved, waste reduced, money saved on joint buying. Decide on the rollout.', 'AfroKauf + shops'],
], widths=[1.6, 11.4, 3.5])
h2('7.1 What to measure')
bullets(['Minutes per day the shop spends on stock (before / after).',
         'Value of expired goods thrown away per month (Waste in the ledger).',
         'Euro saved on the first joint purchase.',
         'Share of days each shop reported (Network › days silent).',
         'Would the shop pay for it later? (A future Premium feature or a reason to stay a member.)'])

# ------------------------------------------------------------------ 8
h1('8. Limits and when to move on')
bullets([('Size: ', 'fine for a shop with up to about 3,000 products and 50,000 ledger lines a year. Each January, copy the year to an archive sheet '
          'and start the ledger with one Count per product.'),
         ('People at the same time: ', 'Apps Script handles about 30 actions at once – plenty for one shop.'),
         ('Not offline: ', 'the phone app needs internet.'),
         ('The Hub: ', 'fine for about 50–100 shops. Beyond that, move the Hub to a small database (for example BigQuery or a hosted app) – '
          'the shops do not need to change anything, because the summary format stays the same.'),
         ('Later features: ', 'shared product list for all shops, purchase orders sent by email from the Reorder tab, '
          'stock shown live on the AfroKauf website (“3 in stock in Frankfurt”), click & collect from the nearest shop.')])

# ------------------------------------------------------------------ 9
h1('9. Problems and answers')
table(['Problem', 'Answer'], [
    ['The phone shows an old version', 'Deploy › Manage deployments › New version.'],
    ['“The owner must set a Staff PIN”', 'Write 4 to 8 digits in Settings › Staff PIN (phone app).'],
    ['“Too many wrong PINs”', 'Wait 10 minutes.'],
    ['Camera does not start', 'Allow the camera for the page, or press the camera button again: the app then takes a photo of the barcode.'],
    ['Stock looks wrong', 'Look at Movements for that SKU (filter). Correct with Count – never change old ledger rows.'],
    ['Sales import line stays on the tab', 'Read the Problem column: usually the product is missing or has another barcode. Add or fix it, then book again.'],
    ['“Shared with AfroKauf” says Not sent', 'Check the switch (Yes), the Hub address (ends in /exec) and the Hub key.'],
    ['Hub Log says Wrong signature', 'The shop typed the key wrongly. Copy it again from the Shops tab.'],
    ['Hub Log says Summary is too old', 'The shop computer clock is wrong, or an old message was sent again.'],
], widths=[5.5, 11])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
