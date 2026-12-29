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
para('Version 1.5, December 2026. The screenshots show the real code with real data from Eurostat, the World Bank and the IMF. '
     'Only the network shops and the survey answers on the screenshots are examples (made up).')
table(['Part', 'For whom', 'Time'], [
    ['1  What it is and what it shows', 'Everyone', '5 minutes reading'],
    ['2  Set it up (steps S1–S8)', 'AfroKauf', 'about 10 minutes, once'],
    ['3  The tabs, one by one', 'AfroKauf', '15 minutes reading'],
    ['4  Network figures from the Hub', 'AfroKauf', '5 minutes'],
    ['5  The monthly report', 'AfroKauf', '10 minutes a month'],
    ['6  Sending money home and the money survey', 'AfroKauf + member shops', '15 minutes once, then 2 minutes a month'],
    ['7  Market size, city potential, the wider circle and business costs', 'AfroKauf + talks with banks and partners', '15 minutes reading'],
    ['8  The advisory offer: how to run it', 'AfroKauf', 'reading + every member question'],
    ['9–11  Updates, limits, problems', 'Whoever looks after the sheet', 'when needed'],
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
    ['Home_Countries', 'How much local money one euro buys, inflation, money sent home, and what the fees mean in euros for all 54 countries.', 'World Bank, IMF'],
    ['Money_Survey', 'Our own survey: how customers send money home – shown only from 30 answers.', 'AfroKauf survey'],
    ['Survey_Poster', 'The QR poster for the survey, to print for each shop.', '–'],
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
h1('6. Sending money home and the money survey')
para('Many customers come into an African shop partly to send money home. Two things help the shops: knowing what sending costs, '
     'and knowing how people really send. The first comes from the World Bank, the second only from our own survey – '
     'no official statistic shows how Africans in Germany send money.')
h2('What sending money costs, for every country')
para('Home_Countries, part 3, shows the average cost of sending money from Germany in euros (fee on €100, €200, €500 and in a year), '
     'and a table for all 54 countries: citizens in Germany, money received from abroad, the cost of sending 200 US dollars there, '
     'the fee on €200 and the fees in a year. Two charts show the 12 largest communities and the most expensive countries.')
shot('md-home-money', 16.5, 'Home_Countries, part 3 (real data). Example Kenya: 13,808 Kenyans live in Germany; sending 200 dollars to Kenya '
     'costs 11.6% on average – about €23 on €200, or €277 a year for someone who sends €200 every month.')
bullets([('Cost ', '= fees and the exchange-rate margin together (World Bank “Remittance Prices Worldwide”, for 200 US dollars).'),
         ('“Cost of sending to a country” ', 'is the average over all countries people send from, not only Germany.'),
         ('The monthly report ', 'now says what sending costs from Germany in euros, names the most expensive countries among communities '
          'of 10,000 people or more, and can give the tip “become the agent of a licensed money-transfer company”.')])
warn('a shop may only send money for customers as the agent of a licensed money-transfer company (licensed by BaFin or in the EU). '
     'Sending money for others without a licence (for example informal “hawala”) is a crime in Germany. AfroKauf only points to licensed providers.')
h2('The money survey (Google Form with a QR poster)')
steps([('Q1  ', 'Click %s. Allow access the first time (Google Forms and Drive).' % menu('Money survey: make the form and QR poster')),
       ('Q2  ', 'The sheet makes a Google Form with 4 questions in English, German and French: where people send money, how often, '
                'how much each time, and how (app, agent, bank, mobile money, someone travelling, other). It asks no name, no email and no phone number.'),
       ('Q3  ', 'The answers arrive in the grey tab Survey_Responses. The links are on Settings; keep the edit link to yourself.'),
       ('Q4  ', 'The poster PDF is saved in Google Drive › AfroKauf Market Reports. Scan the QR code with your phone to test it, then print one per shop.'),
       ('Q5  ', 'Ask shop owners to put the poster at the till and to tell customers: “one minute, no name”.'),
       ('Q6  ', 'Each month, Compute (or the monthly auto-refresh) updates Money_Survey. From 30 answers the results show, and the report gets one line about them.')])
shot('md-poster', 9, 'The poster (the QR code here is an example; yours opens your own form).')
shot('md-survey', 16.5, 'Money_Survey with 40 EXAMPLE answers (made up): ways of sending, countries, how often, how much, and the typical yearly amount with its fees.')
table(['Privacy rule', 'Why'], [
    ['No name, email or phone number in the form', 'Nobody can be traced from an answer.'],
    ['Results only from 30 answers', 'With few answers, people in a small shop could guess who answered.'],
    ['A country only from 5 answers; fewer are shown as “Other countries”', 'A small community in one shop is easy to recognise.'],
    ['Never share the Survey_Responses tab', 'Show only the totals on Money_Survey or in the report.'],
], widths=[8.5, 8])
para('Making a new survey starts an empty form; the old answers stay in a tab called “Survey_Responses (old …)”. '
     'To stop the survey, open the edit link on Settings and switch off “Accepting responses”.')

# ====================================================================== 7
h1('7. Market size, city potential, the wider circle and business costs')
para('Version 1.2 adds three tabs and a new part on Communities. They answer the questions a bank, a partner or a new member asks first: '
     'how big is the market, how much of it do we have, where are the gaps, and what does it cost to run a shop like ours?')
h2('Market_Size – the figure we can prove')
para('Market = African citizens in Germany (official count) × what one person in Germany spends a year on food, drinks and personal care '
     '(official national accounts, raised to today with the price index). Both numbers are official, so this is our main figure.')
shot('md-market', 16.5, 'Market_Size with real data (January 2025): 712,899 African citizens × €3,223 a person = about €2.3 billion a year. '
     'The member shops here are EXAMPLES (made up), to show how our share and the white spots work.')
bullets([('Part 1 ', 'the market: food and drinks about €1.9 billion, personal care about €0.4 billion. Growth of the community a year, '
          'and the market in 5 years if it keeps growing like this.'),
         ('Part 2 ', 'our share: the member shops’ sales a year ÷ the market. The potential share adds one typical member shop in every white spot. '
          'Shows only from 5 shops.'),
         ('Part 3 ', 'every city and district with its market (from the Census 2022), member shops, and WHITE SPOT where we have no member yet. '
          'Sales per city show only where at least 5 member shops are.'),
         ('Part 4 ', 'the market of each home community (Moroccans, Nigerians, Eritreans …).')])
warn('the figure uses the German average. Africans in Germany may spend more on food and hair care, or less because incomes are lower – '
     'no official figure says which. Shop sales also include customers who are not African. Say “about”, and give the source.')
shot('md-market-nat', 16.5, 'Market_Size, part 4: the market of each home community.')
h2('Market_Size, part 5 – hair: wigs, extensions and braiding hair')
para('Hair is one of the biggest non-food categories of an African shop. The personal-care figure in part 1 is the German average for everyone, '
     'so part 5 looks at hair on its own: two official figures, and an estimate with yellow cells.')
shot('md-hair', 16.5, 'Market_Size, part 5 (real data): 305,901 African women and girls in Germany (January 2025); Germany imported €137.7 million '
     'of hair and wigs in 2025, most of it from China and Indonesia, almost nothing from Africa.')
bullets([('Official ', 'African women and girls (Eurostat), and the hair Germany imports from every country, by year and by supplier country (customs codes 6703 and 6704).'),
         ('Estimate ', 'women and girls × hair spending per person (yellow, starts at €300 a year) = about €92 million a year. The second yellow cell turns border prices '
          'into shop prices (2.5×); the check line shows which part of all hair sold in Germany that would be.'),
         ('By community ', 'women and girls of each home community, with their estimated hair market.'),
         ('For the buying group ', 'the supplier list shows where to buy: from the makers in Asia, together, instead of each shop through several wholesalers.')])
warn('the imports serve all buyers in Germany – also medical wigs, hairdressers and carnival wigs. Never present the hair estimate as an official figure, '
     'and do not add it to the verified market (part 1 already holds the average for personal care).')
h2('City_Potential – how many shops, supermarkets and restaurants a place can carry')
para('The question behind it: when do many small shops in one city make sense as one bigger shop or supermarket? '
     'The tab takes the verified market of each place and asks how many shops that money can carry.')
shot('md-city', 16.5, 'City_Potential with real data and the starting assumptions (yellow). Berlin: €148 million a year verified; '
     '20% of it in African shops = €30 million, enough for about 119 small shops or about 10 supermarkets, and 17 African restaurants.')
steps([('C1  ', 'Check the yellow cells at the top: the share spent in African shops (20%), the sales a small shop needs (€250,000), '
                'a supermarket (€3 million), the share of eating out in African restaurants (10%) and the sales a restaurant needs (€300,000).'),
       ('C2  ', 'Type the African shops and restaurants you know in each place into the yellow columns J and K (Google Maps, member lists, walking the area).'),
       ('C3  ', 'Read column M: “More shops than the market carries” = the shops share too little money – start buying together, later merge. '
                '“Room for more shops” = a place for a new member. Column N says if the money is enough for a supermarket.'),
       ('C4  ', 'To see the market with families and friends, set “Add the wider circle” to Yes. Set it back to No for anything official.')])
warn('a supermarket also needs its customers close by (about 15–20 minutes). A big city like Berlin can carry several, '
     'but only where African customers live – check the boroughs before choosing a place.')
para('The order we recommend: buy together first (lower prices, one brand), then share a warehouse or delivery, and only then merge shops into one bigger shop or supermarket.')
h2('Germany_Market – how much of the German market one business can win')
para('The question behind it: how big is the market for a restaurant, a bakery-café or a coffee shop in our town, and what share do we need to cover our costs? '
     'Part 2 holds the verified national figures with their sources: eating out €88.6 billion a year (2025, chains 41%), craft bakeries €18.14 billion, '
     'purchasing power €31,193 a person (2026). The coffee-shop share is our estimate, in yellow, because no reliable figure exists for cafés alone.')
steps([('G1  ', 'Pick your town from the list (all about 400 cities and districts; the people come from the Census 2022), then type its purchasing-power index (Germany = 100; search “Kaufkraftindex” and the town name).'),
       ('G2  ', 'Pick the type of business (restaurant, snack bar or takeaway, coffee shop, bakery-café, food shop, hair and beauty), your target share, the spend per customer, the opening days and your costs a year.'),
       ('G3  ', 'Read the green line: the local market, what you win at your target, how many customers a day that is, and the share you need to cover your costs.'),
       ('G4  ', 'Part 4 shows each share from 0.1% to 5% next to your break-even; the five charts show the same.')])
warn('a market share is won customer by customer: by being better, closer or different. One business rarely wins more than 1–2% of a town. '
     'Purchasing power is money to spend after tax, not what people spend in shops.')
h2('Sales_Trends, Openings_Closures, World_Food_Prices and Festival_Calendar')
para('Four tabs that answer the questions owners ask most: is the market growing, is it risky, will my prices go up, and when do I stock up?')
bullets([('Sales_Trends ', 'monthly sales of food shops and restaurants in Germany, in euros and in real volume (prices taken out). Euros up and volume flat = people pay more but do not buy more.'),
         ('Openings_Closures ', 'new businesses and bankruptcies in trade and in restaurants, quarter by quarter (2021 = 100). It shows how hard it is to work alone.'),
         ('World_Food_Prices ', 'the FAO world prices of cereals (rice, maize, wheat), vegetable oils (palm oil), sugar, meat and dairy. When a group rises fast, wholesalers follow after 2 to 6 months: buy ahead, together.'),
         ('Festival_Calendar ', 'the big days of our communities in the next 12 months, what sells more and the date to stock up by. Press Compute to update the days to go.')])
warn('Sales_Trends covers all food shops in Germany, supermarkets included, and Openings_Closures is an index, not a count. Ramadan and the Eids can move by one day with the moon.')
h2('Household_Reach – the wider circle (an estimate)')
para('Not every customer has an African passport. Africans who became German, their partners, their children with a German passport, '
     'and friends and colleagues buy African food too. Only the first group is counted officially. The others are our estimates – '
     'kept on their own tab so they never mix with the verified figure.')
shot('md-reach', 16.5, 'Household_Reach: part 1 official, parts 2–4 estimates. Yellow cells are yours. With the middle estimate the market is '
     'about €3.5 billion; the wider circle adds about half.')
table(['Group', 'Low / middle / high', 'Share of spending that counts', 'Why'], [
    ['Africans who became German', 'official count, last 20 years (230,846)', '100%', 'They shop like the core community. A lower bound.'],
    ['Partners without an African passport', '5 / 10 / 20 per 100 African citizens', '50%', 'Guess; no official figure.'],
    ['Children with a German passport', '10 / 20 / 35 per 100', '75%', 'Guess; not counted as African citizens.'],
    ['Friends, colleagues, neighbours', '10 / 30 / 60 per 100', '5%', 'Guess; they buy now and then.'],
], widths=[4.5, 4.5, 3, 4.5])
para('Change a yellow cell and everything below updates at once. Your numbers are kept when you update the sheet. '
     'When you learn more (from shop owners, from the money survey, from a bank), put it in and note why.')
warn('always say which number you show. “The verified market is €2.3 billion. With families and friends we estimate €3.3 to €3.9 billion.” '
     'Never put the estimate in a funding application as if it were official.')
h2('Business_Costs – what it costs to run a shop like ours')
shot('md-costs', 16.5, 'Business_Costs with real data (2024): 8,998 “other food shops” in Germany next to supermarkets.')
bullets([('Margin ', 'shops like ours keep about 41 cents of every euro after paying for the goods, supermarkets about 24. '
          'But staff (17%) and rent, energy and services (18%) take most of it: about 8% is left before the owner’s own pay, interest and tax.'),
         ('Fewer shops ', 'from 10,584 in 2021 to 8,998 in 2024. A buying group helps exactly here: lower purchase prices.'),
         ('Minimum wage ', '€12.82 in 2025, €13.90 in 2026, €14.60 in 2027. For a typical shop with 3.6 full-time staff on the minimum wage that is '
          'about €10,000 more in 2026 and €17,000 more in 2027 than in 2025.'),
         ('Member shops ', 'from 5 shops, part 4 puts their median margin and sales next to the benchmark.')])
warn('NACE 47.29 (“other food shops”) also includes organic shops and delicatessens, not only African shops. Use it as a benchmark, not as our exact figure.')
h2('Communities, part 5 – students, new arrivals, new Germans')
shot('md-newcomers', 16.5, 'Communities, part 5 (real data): 45,743 African students at German universities, 22,880 first asylum applications in 2025, '
     '22,160 Africans who became German in 2024.')
para('Students and new arrivals are tomorrow’s customers: they look for familiar food in their first weeks. Egypt, Tunisia and Cameroon send the most '
     'students; Somalia, Eritrea and Guinea the most new arrivals. Shops near universities and arrival centres can welcome them.')

# ====================================================================== 8
h1('8. The advisory offer: how to run it')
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

# ====================================================================== 9
h1('9. Updates')
steps(['Open Extensions › Apps Script, select all in Code.gs, paste the new code, Save.',
       'Reload the sheet.',
       'Click %s. Your settings, product ticks, country names, all downloaded data and every yellow cell (Household_Reach, City_Potential and your shop counts) are kept.' % menu('Update workbook after pasting new code (keeps your data)'),
       'When a new version downloads new figures (1.3: eating out; 1.4: hair imports and women), click %s once.' % menu('Get the real data (free, about 1 minute)'),
       'Open Health_Check: every line should say OK. Then run %s: it should say “No problems found”.' % menu('Run full audit (Health_Check)')])
para('When the code is newer than the sheet, a small message in the corner reminds you to update. %s starts from zero and deletes the data.'
     % menu('Reset workbook (deletes all data)'))

# ====================================================================== 10
h1('10. The data and its limits')
table(['Data', 'Source', 'How fresh'], [
    ['African citizens by home country, 1 January', 'Eurostat migr_pop1ctz (from the German foreigners register)', 'once a year, about 15 months late'],
    ['Cities, districts and states', 'Eurostat Census 2022 (cens_21ctzha_r3)', 'Census day 15 May 2022'],
    ['Imports from Africa (EU and Germany)', 'Eurostat Comext DS-045409', 'yearly; a year is complete in spring'],
    ['Prices in German shops', 'Eurostat HICP (prc_hicp_minr, ECOICOP 2)', 'monthly, about two weeks after the month'],
    ['Currencies, money sent home, cost of sending', 'World Bank', 'yearly'],
    ['Inflation, with next year’s estimate', 'IMF World Economic Outlook', 'twice a year'],
    ['How customers send money home', 'AfroKauf money survey (Google Form)', 'whenever someone answers'],
    ['What one person spends on food, personal care and eating out', 'Eurostat national accounts (nama_10_co3_p3), population (demo_gind), yearly prices (prc_hicp_aind)', 'yearly, about 3 years late; raised to today with prices'],
    ['Costs and margins of food shops and supermarkets', 'Eurostat business statistics (sbs_ovw_act)', 'yearly, about 2 years late'],
    ['Students, new arrivals, new German citizens', 'Eurostat educ_uoe_mobs02, migr_asyappctza, migr_acq', 'yearly'],
    ['Minimum wage', 'German law (written into the code)', 'every two years'],
    ['Hair and wigs imported into Germany, all countries', 'Eurostat Comext DS-045409 (codes 6703, 6704)', 'monthly, about 2 months late'],
    ['African women and girls', 'Eurostat migr_pop1ctz', 'once a year'],
], widths=[5.5, 6.5, 4.5])
bullets(['Products: the Products tab lists 21 products by their customs code (5 of them hair and wigs). Cashew nuts and sesame start unticked: most of it goes to factories '
         'and would hide the shop products. Tick or untick as you like, then get the real data again.',
         'A customs code can include goods for other uses. Read big jumps with care and check the year before.',
         'The sheet sends no shop or customer data out. It downloads public figures, reads the Hub (if you give the link), and the poster QR picture '
         'is drawn by quickchart.io from the survey link (only the link is sent).'])

# ====================================================================== 11
h1('11. When something goes wrong')
table(['You see', 'Do this'], [
    ['No “AfroKauf Data” menu', 'Reload the sheet. Still nothing: check that the code is saved in Apps Script.'],
    ['Settings says “Failed” for a source', 'Run Get the real data again later. The old figures stay until a download works.'],
    ['Health_Check says CHECK', 'Read the “What to do” column on the same row.'],
    ['“Exceeded maximum execution time”', 'From version 1.5 every long job (Update, Get the real data, Compute, charts, Hub, auto-refresh) runs in steps and goes on by itself. '
     'Wait two or three minutes and watch Settings › Workbook update status until it says Done. If it says Stopped, run the menu item again. '
     'With an older version: paste the newest code and run Update workbook.'],
    ['A chart is empty or old', menu('Charts: redraw charts')],
    ['The report says SAMPLE', 'Get the real data first. A SAMPLE report must not be sent.'],
    ['Network says “from 5 shops”', 'Fewer than 5 shops share data. That is the privacy rule.'],
    ['Money_Survey shows only a count', 'Fewer than 30 answers so far. That is the privacy rule.'],
    ['The poster shows no QR code', 'Make the survey first. If it still shows none, check that quickchart.io is not blocked, or put the link in any QR maker.'],
], widths=[6, 10.5])

fix_numbering()
doc.save(OUT)
print('saved', OUT)
