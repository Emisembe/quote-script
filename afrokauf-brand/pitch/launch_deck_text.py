"""Texts for the AfroKauf online launch deck (English). The speaker script is in 'notes'.
Every [CLICK] in the notes is one click in the slide; the builder checks that both counts match.
Figures: Eurostat (migr_pop1ctz, national accounts), Comext (hair imports), Konzernatlas 2024,
EDEKA figures as on the Vision deck (2025). Screens show SAMPLE shops, not real member data."""

NAME = 'AfroKauf Launch (English)'
FOOTER = 'AfroKauf Verbund · Online launch'
CLICK = '[CLICK]'
LANG = 'en'

SLIDES = [
    # 1 ---------------------------------------------------------------------------------------------
    dict(layout='cover',
         title='Stronger together. Starting today.',
         lead='The launch of AfroKauf Verbund – the network of African shops, kiosks and restaurants in Germany.',
         presenter='Murdock Emisembe · Founder · Online launch, December 2026',
         notes='(Before you start: camera on, slides shared, helper watching the chat. Smile. Wait one minute for latecomers.)\n\n'
               'Good evening, everyone. Welcome. Karibu. Bienvenue. Willkommen.\n\n'
               'Thank you for giving me your evening. I know how hard you work. Six days a week, sometimes seven. '
               'So the fact that you are here tonight already tells me something: you also feel that something has to change.\n\n'
               '[CLICK] Look at this picture. Every circle is a shop. Alone, each one is small. Connected, they become something nobody can ignore. And look at the middle: not one person – our shared name. This belongs to all of us. '
               'That is what tonight is about.\n\n'
               'My name is Murdock Emisembe. In the next 35 minutes I will show you a plan. Then you ask me anything you want.'),
    # 2 ---------------------------------------------------------------------------------------------
    dict(layout='cards', dark=True,
         eyebrow='Before we start',
         title='Tonight is not a sales talk. It is an invitation.',
         cards=[('Tell us where you are', 'Write your city in the chat now. Later I will show you the numbers for your city – live.', 'globe'),
                ('Ask anything', 'Write your questions in the chat at any time. We answer all of them at the end.', 'talk'),
                ('Decide for yourself', 'Nobody has to sign anything tonight. Listen, think, and choose your own step.', 'heart')],
         notes='Before we start, three small things.\n\n'
               '[CLICK] One: please write your city in the chat. Berlin, Hamburg, Frankfurt, Köln – wherever you are. '
               'I am not asking for fun. Later tonight I will show you real numbers for your city.\n\n'
               '[CLICK] Two: questions. Write them in the chat whenever they come. My helper collects them and we answer every single one at the end.\n\n'
               '[CLICK] Three, and this is important: nobody has to sign anything tonight. This is not a sales talk. It is an invitation. '
               'You listen, you think, and you decide your own step.\n\n'
               '(Read out two or three cities from the chat: "Welcome Hamburg! Welcome Stuttgart!")'),
    # 3 ---------------------------------------------------------------------------------------------
    dict(layout='cards',
         eyebrow='Where we stand',
         title='Our shops are the heart of the community – but each one stands alone',
         cards=[('A piece of home', 'People come for the food, the hair, the language and the advice. No chain can replace that.', 'houses'),
                ('Small and alone', 'Every shop buys, advertises and solves problems on its own – with long days and thin margins.', 'alone'),
                ('Strong together, weak apart', 'What one shop cannot do alone, a hundred shops can do easily.', 'people')],
         notes='Let me start with us. With you.\n\n'
               '[CLICK] Our shops are more than shops. When somebody arrives in Germany, where do they go first? To the African shop. '
               'For the taste of home. For hair. For somebody who speaks their language. For advice. No Lidl, no Rewe can replace that.\n\n'
               '[CLICK] But here is the problem. Every one of us does everything alone. We buy alone. We advertise alone. We fight with paperwork alone. '
               'Long days, thin margins. Am sure many of you know this feeling very well.\n\n'
               '[CLICK] And that is the whole idea in one sentence: what one shop cannot do alone, a hundred shops can do easily.'),
    # 4 ---------------------------------------------------------------------------------------------
    dict(layout='cards', cols=4,
         eyebrow='If nothing changes',
         title='The world around our shops is moving fast',
         cards=[('The big chains are coming', 'Supermarkets put African products on their shelves – bought in bulk, cheaper than we can buy.', 'cart'),
                ('Online sellers deliver', 'Customers order with one click. A shop that cannot be found online loses them.', 'phone'),
                ('Costs keep rising', 'Rent, energy, transport and rules grow every year. Small orders mean high prices.', 'coins'),
                ('Who takes over?', 'Many of our children choose other jobs. Without a plan, shops close when the owner stops.', 'stairs')],
         notes='Now let me be honest with you, because you deserve honesty.\n\n'
               '[CLICK] The big chains are coming. Go to Rewe or Kaufland today: you find plantain, gari, palm oil. They buy by the container. '
               'They pay less than we pay.\n\n'
               '[CLICK] Online sellers deliver to the door. One click. If customers cannot find your shop on their phone, for them it does not exist.\n\n'
               '[CLICK] Costs keep rising. Rent, energy, transport. Every year. And when you order small, you pay big prices.\n\n'
               '[CLICK] And the question nobody likes to ask: who takes over your shop one day? Many of our children choose other jobs. '
               'Without a plan, the shop simply closes.\n\n'
               'I am not saying this to make you afraid. I am saying it because there is an answer. And the answer is already in Germany.'),
    # 5 ---------------------------------------------------------------------------------------------
    dict(layout='bignum',
         eyebrow='Who decides what is on the shelf',
         title='Who owns the shelf owns the market',
         big=('1995: 55 %', '2024: about 88 %'),
         big_sub='share of the four biggest groups in German food retail',
         bullets=[('Four groups', 'decide what stands on most shelves in Germany – and at what price.'),
                  ('Independent shops', 'buy alone and pay more for the same goods.')],
         reveal='But look closer: the biggest of the four belongs to independent shop owners.',
         source='Sources: Konzernatlas 2024 (Heinrich-Böll-Stiftung and partners); Bundestag research service (WD 5-120/24).',
         notes='Look at this number.\n\n'
               '[CLICK] In 1995, the four biggest groups had 55 percent of food retail in Germany. Today: about 88 percent. '
               'Almost nine of every ten euros spent on food go to four groups.\n\n'
               '[CLICK] They decide what stands on the shelf, and at what price. And we, the small independent shops, buy alone and pay more.\n\n'
               '[CLICK] But now look closer. (Pause.) The biggest of these four groups – the market leader in Germany – '
               'belongs to independent shop owners. Small shop owners. Like you. Let me tell you their story.'),
    # 6 ---------------------------------------------------------------------------------------------
    dict(layout='path',
         eyebrow='A proven path',
         title='21 small shops started Edeka. Now it is our turn.',
         stages=[('1898 · Berlin', '21 small grocers each bought alone and paid too much. Sound familiar?'),
                 ('They joined forces', 'They bought together, advertised together and owned their group together.'),
                 ('EDEKA today', 'The market leader in Germany – owned by about 3,200 independent shop owners who run 5,629 stores (2025).')],
         band='If 21 small shops could do it in 1898, we can do it in 2026. REWE began the same way.',
         notes='Berlin, 1898. Twenty-one small grocers. Each one buying alone. Each one paying too much. '
               '[CLICK] Does that sound familiar? (Pause.)\n\n'
               '[CLICK] So they did something simple. They joined forces. They bought together. They advertised together. '
               'And – this is the key – they owned their group together. Nobody from outside.\n\n'
               '[CLICK] Today we call them EDEKA. The market leader in Germany. More than five thousand stores. '
               'And still owned by about 3,200 independent shop owners. Every Edeka owner keeps his own shop – but he is never alone. '
               'Rewe started the same way.\n\n'
               '[CLICK] So my question to you tonight is simple: if 21 small shops could do it in 1898 – without phones, without internet – '
               'why can\'t we do it in 2026?'),
    # 7 ---------------------------------------------------------------------------------------------
    dict(layout='numbers',
         eyebrow='Our market, in official figures',
         title='We are bigger than any of us thinks',
         items=[('712,899', 'African citizens live in Germany', '1 January 2025 · Eurostat'),
                ('€2.30 billion', 'they spend a year on food and personal care', 'our verified figure · Eurostat national accounts'),
                ('+5.5 %', 'more African citizens every year', 'average of the last 5 years · Eurostat'),
                ('€137.7 million', 'of hair products imported into Germany in 2025', 'Eurostat Comext · almost none from Africa')],
         band='And this counts only people with an African passport. Their families, partners and friends come on top.',
         notes='Now let me show you something that surprised even me. These are not my guesses. These are official figures from Eurostat.\n\n'
               '[CLICK] 712,899. That is how many African citizens live in Germany today. Only people with an African passport.\n\n'
               '[CLICK] Together they spend 2.3 billion euros a year on food and personal care. Billion. With a B. This is our verified market.\n\n'
               '[CLICK] And it grows: 5.5 percent more every year.\n\n'
               '[CLICK] One more, for the sisters: Germany imported 137.7 million euros of hair products last year. Much of it from China and Indonesia. '
               'Almost nothing from Africa. Think about that.\n\n'
               '[CLICK] And remember: these figures count only passports. The German citizens of African origin, the partners, the children, '
               'the friends who love our food – they all come on top. We are not a small niche. We are a real market.'),
    # 8 ---------------------------------------------------------------------------------------------
    dict(layout='city',
         eyebrow='Your city',
         title='What your city can carry',
         lead='Money African citizens spend on food and personal care, and what part of it could carry African shops and supermarkets.',
         rows=[('Berlin', '€148.3M', '119', '10'), ('Hamburg', '€92.4M', '74', '6'), ('München', '€75.0M', '60', '5'),
               ('Frankfurt am Main', '€71.7M', '57', '5'), ('Bremen', '€57.8M', '46', '4'), ('Köln', '€50.8M', '41', '3')],
         heads=('City', 'Market a year', 'Small shops it can carry', 'Supermarkets it can carry'),
         side=('All of Germany', 'about 1,838 small shops', 'or about 153 supermarkets'),
         note='Our assumptions: 20 % of the spending goes to African shops; a small shop needs €250,000 a year, a supermarket €3 million. '
              'Market: Eurostat and Census 2022. You can change the assumptions in the AfroKauf Market Data sheet.',
         notes='Now, your city. (Look at the chat.)\n\n'
               '[CLICK] Here are the six biggest. Berlin: 148 million euros a year. If only one fifth of that goes to African shops, '
               'Berlin can carry about 119 small shops. Or about 10 real African supermarkets.\n\n'
               '(Read the chat: "Somebody wrote Bremen – Bremen can carry about 46 small shops or 4 supermarkets.")\n\n'
               '[CLICK] For all of Germany: the money is there for about 1,838 small shops – or about 153 supermarkets.\n\n'
               'And here is my long-term dream. First we buy together. We grow together. And one day, in each city, '
               'some of us can join together and open one big, modern African supermarket – owned by us. Not a dream from nowhere. '
               'The numbers say the money is already there.\n\n'
               '(If somebody asks about a city not on the slide: "Send me your city after the call, I send you its numbers tomorrow.")'),
    # 9 ---------------------------------------------------------------------------------------------
    dict(layout='numbers',
         eyebrow='The market we want to capture',
         title='A market this big belongs to organized shops',
         items=[('€2.30 billion', 'the whole market today, every year', 'food and personal care of African citizens · Eurostat'),
                ('€459.5 million', 'already spent in African shops every year', 'our estimate: about 1 in 5 euros'),
                ('€3.0 billion', 'in 5 years, if the community keeps growing', 'a projection, not a promise'),
                ('€23 million', 'a year for our shops – for every 1 % of the market we capture', '1 % of €2.30 billion')],
         band='Alone, each shop gets a small piece. Organized, we capture it – year after year.',
         notes='So let me put it in one sentence: what are we going for?\n\n'
               '[CLICK] The whole market: 2.3 billion euros. Every year.\n\n'
               '[CLICK] About one euro in five already goes to African shops. That is roughly 460 million euros a year. '
               'But today it is split between hundreds of shops that each fight alone.\n\n'
               '[CLICK] And the market is growing. If the community keeps growing like this, it is about 3 billion euros in five years. '
               'That is a projection, not a promise.\n\n'
               '[CLICK] Now listen to this: every single percent of this market that we capture together is 23 million euros a year – for our shops. '
               'Not for a chain. Not for a middleman. For us.\n\n'
               '[CLICK] But be clear: we can only capture it, and keep it, when we are organized. '
               'Alone, each of us gets a small piece. Organized – buying together, found together, with our own brand – we capture it year after year. '
               'That is why we are here tonight.'),
    # 10 --------------------------------------------------------------------------------------------
    dict(layout='steps',
         eyebrow='Our direction',
         title='Three steps – each one built on the last',
         steps=[('Network', 'Connect and be seen', ['Be found together', 'Market together', 'Learn from each other']),
                ('Cooperative', 'Own it together', ['Owned by the members', 'A shared financial base', 'Buy together, save together']),
                ('Warehouse and own brand', 'Grow together', ['Import together', 'Our own AfroKauf products', 'Delivered to our own shops'])],
         notes='So how do we get there? Step by step. Not everything at once.\n\n'
               '[CLICK] Step one, starting tonight: the network. We connect. Customers find us together. We market together. We learn from each other.\n\n'
               '[CLICK] Step two: the cooperative. When we trust each other, we make it official. A company owned by its members – like Edeka. '
               'A shared fund. We buy together and we save together.\n\n'
               '[CLICK] Step three: our own warehouse and our own brand. We import together from Africa, we store together, '
               'and we sell AfroKauf products in our own shops. And the margin stays with us, not with middlemen.\n\n'
               'Each step only starts when the step before works. Small start, low risk.'),
    # 10 --------------------------------------------------------------------------------------------
    dict(layout='overview',
         eyebrow='What you get as a member',
         title='Eight things your shop gets from day one',
         items=[('Be found', 'Your own shop page in 6 languages', 'search'), ('Sell online', 'Orders by WhatsApp or click & collect', 'cart'),
                ('Market together', 'One voice on every platform, weekly live show', 'mega'), ('Shop Manager', 'Stock, reorder, expiry, numbers', 'chart'),
                ('Phone app', 'Scan, goods in, counts – in seconds', 'phone'), ('Advisory team', 'Answers in plain words, in your language', 'talk'),
                ('Buy together', 'Better prices, better contracts', 'coins'), ('Learn and grow', 'Seminars, academy, succession', 'book')],
         notes='Now the part you have been waiting for: what do you actually get?\n\n'
               '[CLICK] Eight things. I go through them quickly now, and then I show you the real screens.\n\n'
               'Your own shop page. Selling online. Marketing together. The Shop Manager. The phone app. Your own advisory team. '
               'Buying together. And learning together.\n\n'
               'Most of this is already built. Let me show you.'),
    # 11 --------------------------------------------------------------------------------------------
    dict(layout='shots',
         eyebrow='Be found · Sell online',
         title='Customers find your shop – and order from it',
         bullets=[('Your shop page:', 'address, opening hours, products, map and a WhatsApp button.'),
                  ('Customers search', 'for egusi, plantain or braiding hair and see who is open now, near them.'),
                  ('Sell online without a webshop:', 'cart, then the order comes to you by WhatsApp or email. They pay and pick up in your shop.'),
                  ('Six languages:', 'English, Deutsch, Français, Kiswahili, Amharic, Tigrinya.')],
         shots=[('s01_07', 'phone', 'Search'), ('s06_07', 'phone', 'Shop page'), ('s07_06', 'phone', 'Product'), ('s07_09', 'phone', 'Cart')],
         caption='Screens with sample shops',
         notes='[CLICK] This is the AfroKauf website. A customer types what they need – egusi, plantain, braiding hair – and chooses the city or "near me".\n\n'
               '[CLICK] They see your shop page. Your address, your opening hours, your products, a map, and one button to send you a WhatsApp.\n\n'
               '[CLICK] And they can order. They put products in the cart, and the order comes to you by WhatsApp or email. '
               'They pay and pick up in your shop. No webshop. No payment fees. No new till rules.\n\n'
               'And all of this in six languages – including Kiswahili, Amharic and Tigrinya. Because our customers come from everywhere.'),
    # 12 --------------------------------------------------------------------------------------------
    dict(layout='shots',
         eyebrow='Market together',
         title='Show it once – every shop is seen',
         bullets=[('One page on every platform:', 'Facebook, Instagram, TikTok, YouTube, LinkedIn and WhatsApp.'),
                  ('A weekly live show', 'in AfroKauf design: shop interviews, offers, questions from shop owners.'),
                  ('A weekly offers list', 'on the website – every offer names its shop.'),
                  ('Shared costs:', 'one brand, one design, one campaign – a fraction of what each shop pays alone.')],
         shots=[('s05_08', 'desktop', 'Live show'), ('s10_10', 'phone', 'TikTok')],
         caption='Live show and phone format, ready to use',
         notes='Marketing. Most of us have no time for it. Photos, posts, adverts – after a 12-hour day? Impossible.\n\n'
               '[CLICK] So we do it together. One AfroKauf page on every platform. One post – and every member shop is seen.\n\n'
               '[CLICK] A weekly live show, with interviews from our shops, the offers of the week, and your questions.\n\n'
               '[CLICK] And the biggest point: we share the costs. One brand, one design, one campaign. '
               'Alone, a good logo, a good flyer, a good video costs you hundreds of euros. Together, it costs each of us a fraction.'),
    # 13 --------------------------------------------------------------------------------------------
    dict(layout='shots',
         eyebrow='Member bonus · Shop Manager',
         title='Your whole shop in one place',
         bullets=[('Every product', 'with barcode, prices, supplier and shelf place.'),
                  ('Every morning:', 'what to reorder, what expires soon, what does not sell.'),
                  ('Your numbers:', 'sales, margin, costs, rough profit – and sales per shelf metre.'),
                  ('Not a till:', 'your sales still come from your certified cash register.')],
         shots=[('s11_04', 'desktop', 'Shop Manager dashboard')],
         caption='Free back office on Google Sheets (sample shop)',
         notes='[CLICK] This is the AfroKauf Shop Manager. Every product in one list: barcode, price, supplier, where it stands on your shelf.\n\n'
               '[CLICK] And every morning it tells you three things: what to reorder before it runs out, what expires soon so you sell it first, '
               'and what does not sell, so your money is not stuck on the shelf.\n\n'
               '[CLICK] And your numbers: sales, margin, costs, profit. One saved box of fish that would have expired – and the month is paid.'),
    # 14 --------------------------------------------------------------------------------------------
    dict(layout='shots',
         eyebrow='The phone app',
         title='Daily work in minutes, on your phone',
         bullets=[('Scan or type:', 'with the phone camera, a hand scanner or by name.'),
                  ('Goods in:', 'quantity, cost price and best-before date on one screen.'),
                  ('Count, waste, returns:', 'the app books the difference itself.'),
                  ('"AfroKauf Shop" for Android:', 'connect in seconds with a QR code. iPhones use the web app.')],
         shots=[('s12_04', 'phone', 'Scan'), ('s12_07', 'phone', 'Goods in'), ('s12_10', 'phone', 'Saved'), ('s13_07', 'phone', 'Connect')],
         caption='Screens with a sample shop',
         notes='[CLICK] And this is the phone app. You or your staff scan a product with the phone camera.\n\n'
               '[CLICK] The delivery comes in: you type the quantity, the price, the best-before date. One screen. Saved.\n\n'
               '[CLICK] Counting the shelf, broken goods, returns – the app does the maths for you.\n\n'
               '[CLICK] And for Android there is our own app, "AfroKauf Shop". You scan one QR code and you are connected. '
               'I built this myself, because I worked with these systems in big warehouses, and I said: our shops deserve the same tools.'),
    # 15 --------------------------------------------------------------------------------------------
    dict(layout='advice',
         eyebrow='Your own advisory team',
         title='Big chains have consultants. Our members have AfroKauf.',
         cards=[('One question every month', 'Prices, products, stock, your shop floor, marketing or funding – in the Premium + Advisory plan.', 'talk'),
                ('A market report every month', 'One page: your customers, food prices, supply from Africa, home currencies – and three things to do.', 'note'),
                ('Compare with the network', 'Margins and best categories from the shops that share data – shown only from 5 shops.', 'chart'),
                ('Tax and legal: licensed partners', 'We connect you with tax advisers and lawyers who know small shops. We do not give tax or legal advice ourselves.', 'shield')],
         shot='md-report-c', shot_caption='Monthly market report',
         notes='Now something the big chains have and we never had: consultants.\n\n'
               '[CLICK] With the Advisory plan, you can ask one question every month. Prices, products, stock, your shop floor, marketing, funding. '
               'And you get an answer in plain words, in your language.\n\n'
               '[CLICK] And every Premium member gets a one-page market report every month: your customers, food prices, supply from Africa, home currencies – and three things to do this month.\n\n'
               '[CLICK] You can compare your shop with the network. Anonymous – we only show figures when at least five shops share data.\n\n'
               '[CLICK] And for tax and legal questions, we connect you with licensed tax advisers and lawyers. We do not play lawyer.\n\n'
               'I use the same methods the big consultancies use: real data, benchmarks, clear reports. The difference: I know our shops.'),
    # 16 --------------------------------------------------------------------------------------------
    dict(layout='shots',
         eyebrow='Buy together',
         title='Same product, different prices – that is our saving',
         bullets=[('Who:', '3 to 5 shops in one city start together.'),
                  ('What:', 'the products with the biggest saving, for example gari, palm oil, Malta.'),
                  ('How:', 'AfroKauf negotiates; each shop orders and pays the supplier directly.'),
                  ('Better contracts:', 'energy, insurance, card terminals and transport – negotiated for all members at once.'),
                  ('Our rule:', 'we share buying and marketing – never selling prices. Your prices stay your decision.')],
         shots=[('s15_06', 'desktop', 'AfroKauf Hub: one product, prices compared')],
         caption='The Hub compares purchase prices across shops (sample data)',
         notes='[CLICK] Buying together starts small: three to five shops in one city.\n\n'
               '[CLICK] We start with the products where the saving is biggest. Gari. Palm oil. Malta. The Hub shows us: same product, different prices.\n\n'
               '[CLICK] AfroKauf negotiates. Each shop still orders and pays the supplier directly. Nobody holds your money.\n\n'
               '[CLICK] And not only goods: energy, insurance, card terminals, transport. One negotiation for all members.\n\n'
               '[CLICK] And one rule we never break: we share buying and marketing. Never selling prices. Your prices stay your decision. '
               'That is fair, and that is also the law.'),
    # 17 --------------------------------------------------------------------------------------------
    dict(layout='cards', cols=3,
         eyebrow='From my experience to your shop',
         title='More help for every member shop',
         cards=[('Shop floor check', 'Where your products stand, sales per shelf metre, what to move – the way big retailers plan their floors.', 'shop'),
                ('Supplier and import checks', 'Quality, delivery notes, damaged goods – and a checklist for German food labels.', 'check'),
                ('Bank and funding ready', 'A simple business plan and help with microloan or bank papers.', 'coins'),
                ('Where to open next', 'City reports: community size, market and how many shops a place can carry.', 'compass'),
                ('Staff and minimum wage guide', 'Hours, the current minimum wage, simple rules – with lawyers for the legal part.', 'people'),
                ('Hair category guide', 'What sells, import prices and margins for one of our strongest categories.', 'star')],
         notes='And now let me add what I personally bring – from my own work.\n\n'
               '[CLICK] I worked at Wayfair in logistics and warehouses, and as a quality auditor. So I can look at your shop floor '
               'the way big retailers do: what stands where, what sells per metre, what should move.\n\n'
               '[CLICK] As a quality auditor I checked suppliers and deliveries. I can help you check yours – and the German food labels.\n\n'
               '[CLICK] My degree is in finance, from a cooperative university. So I can help you prepare a business plan and the papers for a bank or a microloan.\n\n'
               '[CLICK] With our market data, I can tell you where the next shop makes sense.\n\n'
               '[CLICK] I studied labour policies. So I can give you a simple guide for staff and the minimum wage – and for the legal part, a lawyer.\n\n'
               '[CLICK] And a guide for hair – one of our strongest categories.\n\n'
               'The first look is in the Advisory plan; bigger jobs come at fair member prices. '
               'I want to give back to the community what I learned. That is why I am doing this.'),
    # 18 --------------------------------------------------------------------------------------------
    dict(layout='cards', dark=True,
         eyebrow='Share our culture',
         title='Our food belongs on more German tables',
         cards=[('Christmas markets and festivals', 'This winter more African restaurants stood at Christmas markets. Together we can have one AfroKauf stall in every city – costs shared.', 'globe'),
                ('Market days and events', 'Food days, tastings and festivals that bring new customers to all member shops and restaurants.', 'people'),
                ('Recipes that travel', 'Jollof, suya, egusi, puff-puff: we show Germans how to cook with our products – and they come back for more.', 'heart')],
         notes='One more thing, and it is close to my heart.\n\n'
               '[CLICK] This winter we have seen more African restaurants at German Christmas markets. People queue for jollof and suya. '
               'Imagine one AfroKauf stall in every city – several shops and restaurants together, costs shared.\n\n'
               '[CLICK] Market days, tastings, festivals – events that bring new customers to all of us at once.\n\n'
               '[CLICK] And recipes. When a German family learns to cook egusi or jollof, where do they buy the ingredients? In our shops. '
               'Sharing our culture is not only beautiful. It is good business.'),
    # 19 --------------------------------------------------------------------------------------------
    dict(layout='yours',
         eyebrow='What stays yours',
         title='Your shop stays your shop',
         shopname='Your shop name', city='Your city', member_of='Member of',
         bullets=[('Your name and your sign.', 'Customers still come to you – the network only adds "member of".'),
                  ('Your prices.', 'You decide your selling prices. We never agree on prices between shops.'),
                  ('Your customers.', 'They stay yours. The network brings you more.'),
                  ('Your money and your books.', 'Your figures belong to you and are only shared if you agree.'),
                  ('Your decision.', 'You choose what you join, and you can leave by clear rules.')],
         notes='I know what some of you are thinking now: "Murdock, will I lose my shop? Will somebody else decide for me?" No.\n\n'
               '[CLICK] Your name stays on your door. We only add a small sign: member of AfroKauf Verbund.\n\n'
               '[CLICK] Your prices, your customers, your money, your books – they stay yours. Nobody sees your figures unless you say yes.\n\n'
               'And you choose what you join. And you can leave by clear rules. Same as with Edeka: you stay the owner.'),
    # 20 --------------------------------------------------------------------------------------------
    dict(layout='cards', cols=3,
         eyebrow='Trust by design',
         title='Fair rules before money',
         cards=[('One member, one vote', 'Big shop or small shop – every member has the same voice.', 'vote'),
                ('Rules first', 'We write and sign the rules together before any money moves.', 'pen'),
                ('Open books', 'Every member can see the accounts. An official audit checks them.', 'note'),
                ('A neutral mediator', 'For disagreements we name a neutral person in advance.', 'talk'),
                ('Your data stays yours', 'Sharing is off until you switch it on. Never customer data.', 'shield'),
                ('Fair exit', 'Clear rules for leaving: how and when you get your share back.', 'repeat')],
         notes='We all know stories of groups that started well and ended in a fight. About money. About trust. So we do it differently.\n\n'
               '[CLICK] One member, one vote. Big shop or small shop – same voice.\n\n'
               '[CLICK] Rules first. We write and sign the rules together before one single euro moves.\n\n'
               '[CLICK] Open books. Every member can see the accounts.\n\n'
               '[CLICK] A neutral mediator – chosen before any conflict starts.\n\n'
               '[CLICK] Your data stays yours. Sharing is off until you switch it on.\n\n'
               '[CLICK] And a fair exit. Trust is not a feeling. Trust is a system. We build it into the rules.'),
    # 21 --------------------------------------------------------------------------------------------
    dict(layout='founder',
         eyebrow='Who is behind AfroKauf',
         title='Murdock Emisembe – founder',
         subtitle='Kenya-born, living and working in Germany',
         points=[('Inside big retail', 'Worked at Wayfair in Germany – from the warehouse floor up to quality checks. Saw from the inside how the big players buy, store and check goods.'),
                 ('Quality and clear processes', 'Checked suppliers, deliveries and processes – and wrote them down so that anyone can follow them.'),
                 ('Has built a cooperative before', 'Founder and chairman of the first students’ savings and credit cooperative (SACCO) in East and Central Africa, while studying finance in Kenya.'),
                 ('Builds the tools himself', 'The website, shop pages, Shop Manager and app you saw tonight are his own work.')],
         quote='"I know our community, and I know how German retail and warehouses work. I want our shops to own their future – not be the last link in someone else\'s chain."',
         notes='Some of you know me. For those who don\'t, let me tell you who is asking for your trust.\n\n'
               '[CLICK] I was born in Kenya, and I live and work here in Germany. I worked at Wayfair, one of the big online retailers, from the warehouse floor up to quality checks. '
               'I have seen from the inside how the big players buy, store and check their goods – and I want our shops to have the same strength. '
               'And this is not my first cooperative. When I studied finance at the Co-operative University in Kenya, I founded the first students’ savings and credit cooperative (SACCO) in East and Central Africa, and I was its chairman. '
               'So I know how to start a group from nothing, and how to keep members together. Later I did my master in labour policies here in Germany. '
               'And every tool I showed you tonight, I built myself.\n\n'
               '[CLICK] (Read the quote slowly.) I know our community. And I know how German retail works. '
               'I want our shops to own their future – not to be the last link in someone else\'s chain.'),
    # why this will work
    dict(layout='cards', cols=3,
         eyebrow='Why this will work',
         title='Six reasons this will work – and why I can lead it',
         cards=[('A proven model', 'EDEKA and REWE began exactly like this: small shop owners who bought together and owned their group together.', 'houses'),
                ('The money is already here', '€2.30 billion a year, growing 5.5% a year. We do not need to create a market – only to organize it.', 'coins'),
                ('The tools already work', 'Website, shop pages, Shop Manager, phone app and market data are built and running – not just ideas on slides.', 'phone'),
                ('Skills that fit the job', 'Warehouse and logistics for buying together, quality audits for suppliers, finance for the cooperative, labour policy for fair rules.', 'star'),
                ('Small start, small risk', 'Free to join. Step by step. Each step starts only when the last one works.', 'stairs'),
                ('Trust built into the rules', 'One member, one vote. Open books. You stay the owner of your shop.', 'shield')],
         notes='Now you may ask: why should this work? Many groups have tried. Let me give you six honest reasons.\n\n'
               '[CLICK] One: the model is proven. EDEKA and REWE began exactly like this. Small shop owners who bought together and owned their group together. We are not inventing anything.\n\n'
               '[CLICK] Two: the money is already here. 2.3 billion euros a year, growing every year. We do not need to create a market. We only need to organize it.\n\n'
               '[CLICK] Three: the tools already work. You saw them tonight. The website, the shop pages, the Shop Manager, the app, the market data. These are not ideas on slides. They are built and running.\n\n'
               '[CLICK] Four: the skills fit the job. Buying together and stock – that is warehouse and logistics, my work at Wayfair. Checking suppliers – that is quality checks, which I did every day. '
               'Building a cooperative and talking to banks – that is finance, and I have done it before: as a student I founded the first students’ savings and credit cooperative (SACCO) in East and Central Africa. Fair rules and staff – that is labour policy, my master. '
               'Every part of this plan has a skill behind it.\n\n'
               '[CLICK] Five: small start, small risk. Joining is free. We go step by step, and the next step starts only when the last one works.\n\n'
               '[CLICK] Six: trust is built into the rules. One member, one vote. Open books. You stay the owner. '
               'By failing to prepare, you are preparing to fail – so we prepared. That is why I believe this will work.'),
    # 22 --------------------------------------------------------------------------------------------
    dict(layout='price',
         eyebrow='What it costs',
         title='Free to join. Pay only for more.',
         plans=[('Basic', 'Free', ['Your shop page', 'Orders by WhatsApp', 'Member badge', 'WhatsApp community and live show']),
                ('Premium', '€19 a month', ['Everything in Basic', 'Shop Manager and phone app', 'Monthly market report', 'Top of the search, featured in the show']),
                ('Premium + Advisory', '€49 a month', ['Everything in Premium', 'One question every month', 'One shop floor check a year', 'Member prices for bigger jobs'])],
         band='Founding members: half price for the first 12 months – €9.50 and €24.50 a month.',
         note='€19 a month is about 63 cents a day: one saved box of fish or three new customers, and it has paid for itself. '
              'A business expense for your shop. Seminars from €29, members pay less.',
         notes='Now, money. Let me be very clear.\n\n'
               '[CLICK] Joining is free. Your shop page, orders by WhatsApp, the member badge, the community – free. Forever.\n\n'
               '[CLICK] Premium is 19 euros a month: the Shop Manager, the phone app, the monthly market report and more visibility. '
               '19 euros is 63 cents a day. Less than one Malta. One saved box of fish, or three new customers a month – and it has paid for itself.\n\n'
               '[CLICK] Premium plus Advisory is 49 euros a month. That is when you want me and the team for your shop: '
               'one question every month, one shop floor check a year, and member prices for bigger jobs like a business plan for the bank. '
               'Honest advice takes time, so it has its own price. And it is still less than one hour with a consultant.\n\n'
               '[CLICK] And for the founding members who join now: half price for the first twelve months. 9 euros 50, or 24 euros 50.\n\n'
               'For your shop it is a business expense. And if it does not pay for you, you stop. Simple.'),
    # 23 --------------------------------------------------------------------------------------------
    dict(layout='motto',
         eyebrow='Why now',
         motto='If you want to go fast, go alone. If you want to go far, go together.',
         origin='African proverb',
         cards=[('The first steps are done', 'Website, shop pages, Shop Manager, app and market data exist today.'),
                ('Founders shape the rules', 'Those who join first help write the rules for everyone who follows.')],
         notes='(Slow down here. This is the heart of the talk.)\n\n'
               '[CLICK] Our grandparents gave us this wisdom: if you want to go fast, go alone. If you want to go far, go together. (Pause.)\n\n'
               'We have all tried going alone. We know how far that goes.\n\n'
               '[CLICK] Why now? Because the first steps are done. Everything I showed you tonight exists today.\n\n'
               '[CLICK] And because the people who join first will write the rules for everyone who comes after. '
               'In ten years, when there is an AfroKauf supermarket in your city, you can say: I was there from the first day.'),
    # 24 --------------------------------------------------------------------------------------------
    dict(layout='ladder',
         eyebrow='Choose your level',
         title='Start where you feel comfortable',
         levels=[('Listen in', 'Join the AfroKauf WhatsApp community and watch the live show. No obligation.'),
                 ('Be found', 'Get your free shop page: hours, products, photos.'),
                 ('Have your say', 'Come to the founding circle meeting with your three biggest problems.'),
                 ('Test with us', 'Be one of the first pilot shops: simple tools and the first joint purchase.'),
                 ('Shape the rules', 'Join a working group: buying, own brand, or the rules of the cooperative.')],
         footer='Every level is voluntary. You decide how far you go – and when.',
         notes='So what can you do? You choose your own level.\n\n'
               '[CLICK] Level one: just listen. Join our WhatsApp community, watch the live show.\n\n'
               '[CLICK] Level two: get your free shop page.\n\n'
               '[CLICK] Level three: come to the founding circle meeting, with your three biggest problems.\n\n'
               '[CLICK] Level four: be one of the first pilot shops.\n\n'
               '[CLICK] Level five: help write the rules.\n\n'
               'Every level is voluntary. Where do you want to start? (Ask them to write the number in the chat.)'),
    # 25 --------------------------------------------------------------------------------------------
    dict(layout='ask',
         eyebrow='Your invitation',
         title='Join the founding circle tonight',
         cards=[('Write YES in the chat', 'Or reply YES to my email or WhatsApp. I personally call every shop this week.', 'talk'),
                ('Get your free shop page', 'Scan the code and sign up in 5 minutes: hours, products, three photos.', 'shop'),
                ('Founding circle meeting', 'January 2027: the first shops meet, set the priorities and start the rules.', 'people')],
         qr='Your sign-up QR code here',
         contact='Murdock Emisembe · [Phone / WhatsApp] · [Email]',
         notes='So here is my invitation.\n\n'
               '[CLICK] Write YES in the chat now. Or reply YES to my email or WhatsApp tomorrow. I will personally call every single shop this week.\n\n'
               '[CLICK] Scan this code and get your free shop page. Five minutes.\n\n'
               '[CLICK] And in January, the first shops meet as the founding circle. We set the priorities together and start writing the rules.\n\n'
               'One last picture.'),
    # closing circle
    dict(layout='circle',
         title='This circle is not complete without you',
         lead='21 small shops in Berlin founded EDEKA. Tonight we start AfroKauf – together.',
         empty='Your shop',
         notes='[CLICK] Remember this circle from the beginning? Shops, connected – and in the middle, our shared name.\n\n'
               '[CLICK] But look: some places are still empty. One of them is for your shop. '
               'I cannot do this alone. Nobody can. This only works if every one of us is part of it. This circle is not complete without you.\n\n'
               '21 small shops in Berlin started EDEKA. Tonight, we start AfroKauf. Thank you. Asante sana. Merci. Danke.\n\n'
               '(Now open the questions: "Let us look at your questions." Answer all of them. After the call: send the recording, the slides and the sign-up link.)'),
]


# ------------------------------------------------------------------ video version (Google Slides 'turn into video')
# The voice reads the notes. Each [CLICK] becomes its own slide; stage directions in (brackets) are dropped by the builder.
# Here: the lines that only make sense in a live call (chat, Q&A, 'tonight') get video wording. Keys are slide numbers.
VIDEO_NAME = 'AfroKauf Launch Video (English)'
VIDEO_WORDS = [('tonight', 'today'), ('Tonight', 'Today')]
VIDEO = {
    1: dict(notes='Hello, everyone. Welcome. Karibu. Bienvenue. Willkommen.\n\n'
                  'Thank you for taking the time to watch this. I know how hard you work. Six days a week, sometimes seven. '
                  'So the fact that you are watching already tells me something: you also feel that something has to change.\n\n'
                  '[CLICK] Look at this picture. Every circle is a shop. Alone, each one is small. Connected, they become something nobody can ignore. '
                  'And look at the middle: not one person – our shared name. This belongs to all of us.\n\n'
                  'My name is Murdock Emisembe. In the next minutes I will show you a plan. At the end I tell you how to reach me.'),
    2: dict(title='This is not a sales talk. It is an invitation.',
            cards=[('Tell us where you are', 'Write your city in the comments or send it to me on WhatsApp. I send you the numbers for your city.', 'globe'),
                   ('Ask anything', 'Send me your questions on WhatsApp or by email. I answer every single one.', 'talk'),
                   ('Decide for yourself', 'Nobody has to sign anything. Listen, think it over, and choose your own step.', 'heart')],
            notes='Before we start, three small things.\n\n'
                  '[CLICK] One: tell me where you are. Write your city in the comments, or send it to me on WhatsApp. '
                  'Later in this video I show you real numbers for the big cities – and for your city, I send you the numbers myself.\n\n'
                  '[CLICK] Two: questions. Send them to me on WhatsApp or by email, whenever they come. I answer every single one.\n\n'
                  '[CLICK] Three, and this is important: nobody has to sign anything. This is not a sales talk. It is an invitation. '
                  'You listen, you think it over, and you decide your own step.'),
    27: dict(cards=[('Reply YES', 'In the comments, by email or on WhatsApp. I personally call every shop that says yes.', 'talk'),
                    ('Get your free shop page', 'Scan the code and sign up in 5 minutes: hours, products, three photos.', 'shop'),
                    ('Founding circle meeting', 'January 2027: the first shops meet, set the priorities and start the rules.', 'people')],
             notes='So here is my invitation.\n\n'
                   '[CLICK] Reply YES – in the comments, to my email, or on WhatsApp. I will personally call every shop that says yes.\n\n'
                   '[CLICK] Scan this code and get your free shop page. Five minutes.\n\n'
                   '[CLICK] And in January, the first shops meet as the founding circle. We set the priorities together and start writing the rules.\n\n'
                   'One last picture.'),
    28: dict(notes='[CLICK] Remember this circle from the beginning? Shops, connected – and in the middle, our shared name.\n\n'
                   '[CLICK] But look: some places are still empty. One of them is for your shop. '
                   'I cannot do this alone. Nobody can. This only works if every one of us is part of it. This circle is not complete without you.\n\n'
                   '21 small shops in Berlin started EDEKA. Today, we start AfroKauf. '
                   'Send me your questions and your YES on WhatsApp or by email – I answer every one. '
                   'Thank you. Asante sana. Merci. Danke.'),
}
