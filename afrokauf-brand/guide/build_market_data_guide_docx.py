#!/usr/bin/env python3
"""Build "AfroKauf Market Data – setup guide and advisory handbook" as a .docx (uploaded to Drive as a Google Doc).
    python3 build_market_data_guide_docx.py <out.docx> <screenshot folder from afrokauf-market-data/tests/make_screens.js>
Plain English, step by step, with screenshots of the real code running on real public data.
"""
import pathlib
import sys

_here = pathlib.Path(__file__).with_name('build_guide_docx.py').read_text(encoding='utf-8')
exec(compile(_here.split('# ====================================================================== CONTENT')[0], 'build_guide_docx.py', 'exec'))

OUT = pathlib.Path(sys.argv[1])
SH = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path('.')
MENU = 'AfroKauf Data'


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


def warn(text):
    p = doc.add_paragraph()
    r = p.add_run('Important: ')
    r.bold = True
    r.font.color.rgb = CLAY
    p.add_run(text)


def menu(item):
    return '%s › %s' % (MENU, item)


doc.add_heading('AfroKauf Market Data – setup guide and advisory handbook', level=0)
para('A Google Sheet that builds itself, downloads free official data about our customers and our products, and turns it into '
     'charts, plain explanations and a one-page report for the member shops every month. It is also the base of the '
     'AfroKauf advisory offer: “Big chains have consultants. Our members have AfroKauf.”')
para('Version 1.0, December 2026. The screenshots show the real code with real data from Eurostat, the World Bank and the IMF. '
     'Only the network figures on the screenshots are example shops (made up).')
table(['Part', 'For whom', 'Time'], [
    ['1  What it is and what it shows', 'Everyone', '5 minutes reading'],
    ['2  Set it up (steps S1–S8)', 'AfroKauf', 'about 10 minutes, once'],
    ['3  The tabs, one by one', 'AfroKauf', '15 minutes reading'],
    ['4  Network figures from the Hub', 'AfroKauf', '5 minutes'],
    ['5  The monthly report', 'AfroKauf', '10 minutes a month'],
    ['6  The advisory offer: how to run it', 'AfroKauf', 'reading + every member question'],
    ['7–9  Updates, limits, problems', 'Whoever looks after the sheet', 'when needed'],
], widths=[8.5, 5, 3])

# ====================================================================== 1
h1('1. What it is and what it shows')
para('Every number comes from an official free source. No account, no API key and no payment is needed. '
     'The sheet downloads everything itself, in about one minute.')
table(['Tab', 'What it shows', 'Source'], [
    ['Dashboard', 'The key numbers on one page, with four charts.', 'all below'],
    ['Communities', 'African citizens in Germany by home country (10 years), by city or district, and by state.', 'Eurostat, Census 2022'],
    ['Imports', 'What the EU buys from Africa of our products: value, quantity, price per kg, main supplier countries.', 'Eurostat Comext'],
    ['Import_Prices', 'The price per kg at the EU border, product by product, this year and before.', 'Eurostat Comext'],
    ['Food_Prices', 'How prices in German shops change: food, tubers and plantains, fish, oils, rice, electricity …', 'Eurostat (consumer prices)'],
    ['Home_Countries', 'How much local money one euro buys, inflation, money sent home and what sending costs.', 'World Bank, IMF'],
    ['Network', 'Margins, best categories and sales per shelf metre of our member shops – only from 5 shops.', 'AfroKauf Hub'],
    ['Monthly_Report', 'One page for the members in English, German or French, with three things to do this month.', 'all above'],
    ['Health_Check', 'Is everything working? Every row says OK, CHECK or INFO and what to do.', '–'],
], widths=[3.4, 9.6, 3.5])
shot('md-dashboard', 16.5, 'The Dashboard with real data: key numbers, where African citizens live, the biggest home countries, '
     'EU imports by product and price changes in Germany.')
warn('the population figures count people with an African passport. Germans of African origin are not in them, '
     'so the real customer base is bigger. Say this when you show the numbers.')

# ====================================================================== 2
h1('2. Set it up (about 10 minutes, once)')
steps([('S1  ', 'Open Google Drive with the AfroKauf Google account. New › Google Sheets › Blank spreadsheet. '
         'Name it “AfroKauf Market Data”.'),
       ('S2  ', 'In the sheet: Extensions › Apps Script. A new tab opens with a file called Code.gs.'),
       ('S3  ', 'Delete everything in Code.gs. Open the file “AfroKauf Market Data – Code.gs.txt” from the Drive folder '
                '“17 Market data and advice”, copy all of it, paste it into Code.gs and press Save (the disk icon).'),
       ('S4  ', 'Go back to the sheet tab and reload the page. After a few seconds the menu “AfroKauf Data” appears on the right of “Help”.'),
       ('S5  ', 'Click %s. The first time, Google asks for permission: Continue › choose the AfroKauf account › '
                '“Google hasn’t verified this app” › Advanced › Go to … (unsafe) › Allow. This is normal for your own scripts.' % menu('Quick start (build + sample data)')),
       ('S6  ', 'Wait about one minute. The sheet builds all tabs and fills them with SAMPLE data, so you can look around. '
                'Every SAMPLE number is marked in red.'),
       ('S7  ', 'Click %s. After about one minute the real figures replace the sample.' % menu('Get the real data (free, about 1 minute)')),
       ('S8  ', 'Open Health_Check. When every row says OK or INFO, the sheet is ready.')])
shot('md-menu', 15, 'The AfroKauf Data menu. The first five items are the ones you use every month.')
shot('md-settings', 15, 'Settings: the yellow cells are yours: analysis year, chart credit, report language, how members ask a question, '
     'and the Hub link. The other rows show the status of each download.')
table(['Setting', 'What to put in'], [
    ['Analysis year', 'The last full year (now 2025). Trade data for a year is complete in spring of the next year.'],
    ['Chart credit', 'The name after “Chart by” under every chart, e.g. AfroKauf Verbund.'],
    ['Report language', 'English, Deutsch or Français.'],
    ['How members ask a question', 'Printed at the end of the report, e.g. your WhatsApp number and email.'],
    ['AfroKauf Hub sheet (link)', 'The address of the AfroKauf Hub sheet (only for network figures, see part 4).'],
    ['Minimum shops before network figures show', '5. It can be higher, never lower.'],
], widths=[4.5, 12])

# ====================================================================== 3
h1('3. The tabs, one by one')
para('Every tab starts with a cream box with four lines: WHAT YOU SEE, HOW TO READ IT, SAY IT LIKE THIS (a sentence you can use '
     'with shop owners) and WATCH OUT. Use − / + on the left to hide or show the box. Yellow cells are pickers: choose a value '
     'and the green NOW SHOWING line confirms what the table and charts show.')
h2('Communities – where our customers come from and live')
shot('md-communities', 16.5, 'Pick a home country (yellow). The table and the chart show 10 years. Below: all home countries, '
     'then cities and districts (Census 2022) and the 16 states.')
para('Use it to decide what to stock: a shop in a city with many Eritreans needs other products than a shop with many Cameroonians. '
     'The fastest-growing large communities are new customers.')
h2('Imports – what Europe buys from Africa')
shot('md-imports', 16.5, 'Pick a product. You see EU imports from Africa per year, the quantity, the price per kg at the border, '
     'what Germany imports directly, Africa’s share, and the main supplier countries.')
warn('most African food reaches German shops through ports in the Netherlands, Belgium and France. That is why the EU figure is '
     'the main one; Germany’s own figure is small. A border price is before transport, duty, the wholesaler and VAT.')
h2('Food_Prices – how prices in German shops move')
shot('md-food', 16.5, 'Change on a year before for each group, the newest month, and the line charts over two years.')
h2('Home_Countries – currencies, inflation and money sent home')
shot('md-home', 16.5, 'Pick a country: how many cedis, naira or shillings one euro buys, inflation (with the IMF estimate for next year), '
     'money sent home and what sending 200 dollars costs.')
para('When one euro buys much more than five years ago, goods from that country got cheaper for us in euros – buying directly '
     'can pay off. When sending money from Germany is expensive, a money-transfer partner in the shop can bring visitors.')
h2('Health_Check – is everything working?')
shot('md-health', 15, 'Live checks with OK / CHECK / INFO and what to do. The full audit (menu) looks for missing tabs, error values and missing charts.')

# ====================================================================== 4
h1('4. Network figures from the Hub')
para('The Network tab shows what no single shop can see: the normal margin, the best categories and which part of the shop earns most '
     'per metre of shelf. The figures come from the shops that use the Shop Manager and share their nightly summary with the AfroKauf Hub.')
steps([('N1  ', 'Open the AfroKauf Hub sheet and copy its address from the browser (it starts with https://docs.google.com/spreadsheets/d/…).'),
       ('N2  ', 'Paste it in Settings › AfroKauf Hub sheet (link).'),
       ('N3  ', 'Click %s. The first time, Google asks again for permission (to read the Hub).' % menu('Load network figures from the Hub')),
       ('N4  ', 'Until 5 shops share data, the Network tab and the report say “Network figures show from 5 shops”. That is on purpose.')])
shot('md-network', 16.5, 'The Network tab (example shops): the network in numbers, categories with their share of sales and margin, '
     'and sales per shelf metre by zone. A group with fewer than 5 shops is left out.')
warn('section 4 of the Network tab compares one shop with the network. It is only for advising that shop. Never show a shop reference '
     'or one shop’s numbers to another shop. The 5-shop rule cannot be switched off.')

# ====================================================================== 5
h1('5. The monthly report')
steps([('M1  ', 'Around the 5th of each month (the new price figures are out), click %s.' % menu('Get the real data (free, about 1 minute)')),
       ('M2  ', 'If you have the Hub link: %s.' % menu('Load network figures from the Hub')),
       ('M3  ', 'Read the Monthly_Report tab from top to bottom. Change the language on Settings if needed.'),
       ('M4  ', 'Click %s. The PDF is saved in Google Drive › AfroKauf Market Reports, and the link is on Settings.' % menu('Make the monthly report PDF')),
       ('M5  ', 'Send the PDF to the members (WhatsApp community, email). Add one personal sentence.')])
para('Easier: %s. Then the sheet does M1, M2 and M4 by itself on the 5th of each month at about 6:00. You still read it before you send it.'
     % menu('Monthly auto-refresh ON / OFF'))
shot('md-report', 13, 'The report in English (real data, December 2026). The three tips are chosen from the numbers: prices that rose '
     'or fell a lot, electricity, currencies, growing communities.')
shot('md-report-de', 13, 'The same report in German. The French version looks the same.')
warn('a report that says SAMPLE at the top must not be sent. Get the real data first.')

# ====================================================================== 6
h1('6. The advisory offer: how to run it')
para('This is what we promise members (also on the advisory slide in the vision deck and the pitch deck):')
table(['Part', 'What the member gets', 'Who does it'], [
    ['One question a month', 'An answer in plain words, in their language, about prices, products, stock, the shop floor, marketing or funding.', 'AfroKauf'],
    ['Monthly report', 'The one-page report from this sheet.', 'AfroKauf (this sheet)'],
    ['Network comparison', 'Their margin and best categories next to the network median (from 5 shops).', 'AfroKauf (Hub + this sheet)'],
    ['Tax and legal questions', 'A contact to a licensed tax adviser (Steuerberater) or lawyer.', 'licensed partners'],
    ['Bigger projects', 'For example a new shop layout, a full price check, a funding application: offered at fair member prices.', 'AfroKauf, paid'],
], widths=[3.6, 9.4, 3.5])
h2('What AfroKauf may answer – and what goes to a partner')
para('In Germany, help with taxes is reserved for tax advisers (Steuerberatungsgesetz), and legal advice on a person’s own case is '
     'reserved for lawyers (Rechtsdienstleistungsgesetz). General business advice and general information are fine.')
table(['AfroKauf answers', 'Pass it to a licensed partner'], [
    ['Which products sell in this city? What do the numbers say?', 'Questions about a tax return, VAT, a tax amount or a letter from the tax office'],
    ['Is my margin normal? Where is my shelf space wasted?', 'Contracts, leases, a dispute with a landlord or supplier'],
    ['How do I set prices, reorder, cut waste?', 'Employment contracts, notice, a problem with a worker'],
    ['How do I advertise, use the website, the live show?', 'Anything with a court, the police or an authority’s decision'],
    ['Which funding programmes exist? (general information)', 'Filling in a tax-relevant form for the shop'],
], widths=[8.25, 8.25])
h2('How to answer a member question (checklist)')
steps(['Write it down: date, shop, the question in their words.',
       'Is it tax or legal? Then say so, and give the partner contact. Do not answer it yourself.',
       'Look at the numbers first: this sheet, the shop’s Shop Manager (if they share), the Network tab.',
       'Answer in plain words, with one or two concrete steps. Use their language.',
       'Write down the answer and the time you spent. After three months you know which questions come again – they become a seminar, '
       'a report section or a short video.'])
h2('Funding for consulting (check before you mention it)')
para('The federal programme for consulting grants to small firms (BAFA, “Förderung von Unternehmensberatungen für KMU”) is open for '
     'applications until 31 December 2026, as most official sources say. Whether it continues after that is not confirmed. '
     'It is therefore not on the slides. Before you mention it to a member, check bafa.de. The application must be made before the consulting starts.')

# ====================================================================== 7
h1('7. Updates')
steps(['Open Extensions › Apps Script, select all in Code.gs, paste the new code, Save.',
       'Reload the sheet.',
       'Click %s. Your settings, product ticks, country names and all downloaded data are kept.' % menu('Update workbook after pasting new code (keeps your data)')])
para('When the code is newer than the sheet, a small message in the corner reminds you to update. %s starts from zero and deletes the data.'
     % menu('Reset workbook (deletes all data)'))

# ====================================================================== 8
h1('8. The data and its limits')
table(['Data', 'Source', 'How fresh'], [
    ['African citizens by home country, 1 January', 'Eurostat migr_pop1ctz (from the German foreigners register)', 'once a year, about 15 months late'],
    ['Cities, districts and states', 'Eurostat Census 2022 (cens_21ctzha_r3)', 'Census day 15 May 2022'],
    ['Imports from Africa (EU and Germany)', 'Eurostat Comext DS-045409', 'yearly; a year is complete in spring'],
    ['Prices in German shops', 'Eurostat HICP (prc_hicp_minr, ECOICOP 2)', 'monthly, about two weeks after the month'],
    ['Currencies, money sent home, cost of sending', 'World Bank', 'yearly'],
    ['Inflation, with next year’s estimate', 'IMF World Economic Outlook', 'twice a year'],
], widths=[5.5, 6.5, 4.5])
bullets(['Products: the Products tab lists 18 products by their customs code. Cashew nuts and sesame start unticked: most of it goes to factories '
         'and would hide the shop products. Tick or untick as you like, then get the real data again.',
         'A customs code can include goods for other uses. Read big jumps with care and check the year before.',
         'The sheet never sends any data out. It only downloads public figures and reads the Hub (if you give the link).'])

# ====================================================================== 9
h1('9. When something goes wrong')
table(['You see', 'Do this'], [
    ['No “AfroKauf Data” menu', 'Reload the sheet. Still nothing: check that the code is saved in Apps Script.'],
    ['Settings says “Failed” for a source', 'Run Get the real data again later. The old figures stay until a download works.'],
    ['Health_Check says CHECK', 'Read the “What to do” column on the same row.'],
    ['“Exceeded maximum execution time”', 'Nothing to do: the build continues by itself in the background. Wait two minutes.'],
    ['A chart is empty or old', menu('Charts: redraw charts')],
    ['The report says SAMPLE', 'Get the real data first. A SAMPLE report must not be sent.'],
    ['Network says “from 5 shops”', 'Fewer than 5 shops share data. That is the privacy rule.'],
], widths=[6, 10.5])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
