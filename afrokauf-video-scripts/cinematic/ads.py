# -*- coding: utf-8 -*-
"""Three cinematic AfroKauf Verbund films: scripts, scenes and picture prompts.

Each film is a list of scenes. A scene has:
  vo     - what the voice says (eleven_v4 tags in [brackets] are spoken as direction)
  text   - big words on screen (brand font), or '' for none
  small  - a small line under the big words, or ''
  img    - picture prompt (no words in the picture; we set all words ourselves)
  move   - camera move for the still: in, out, left, right, up
Cards (no picture) use img=None and a brand colour in 'card'.

Craft notes we followed (guidance only, nothing copied):
  insight -> idea -> execution; start with the ending; plan every second;
  restraint: one idea per film, few words on screen, real human truth.
"""

LOOK = ("Cinematic film still, shot on 35mm film, anamorphic lens, shallow depth of field, "
        "soft natural light, gentle film grain, rich deep greens and warm golden amber tones, "
        "dignified and real, documentary realism, no text, no letters, no logos, no signs with writing.")

FILMS = {}

# ---------------------------------------------------------------- 1. MEMBERS
FILMS['01_Members_YourKey'] = {
    'title': 'Every shop keeps its own key',
    'for': 'African shop, kiosk and restaurant owners in Germany',
    'insight': 'She carries a piece of home for a whole community, and she carries it alone. '
               'The big chains pay less because they buy together.',
    'idea': 'The key. Joining AfroKauf makes you stronger, and you never hand over your key.',
    'ending': 'Alone, you open a shop. Together, we open a market.',
    'music': ('Cinematic instrumental, about 60 seconds. Opens with a lone kora at dawn, slow and intimate, '
              'soft string breath. Builds with warm low cello, gentle djembe and talking drum. Rises at 40 seconds '
              'to a proud, hopeful full swell with warm choir-like pads, ends on one resolved warm chord. '
              'No vocals. Premium brand film.'),
    'scenes': [
        dict(vo='[calm, low] Five in the morning. Germany is still asleep. [pause] She is already open.',
             text='', small='',
             img='Blue hour before dawn on a quiet German street with old stone buildings. A Black woman in her forties '
                 'in a warm coat pulls up the metal shutter of her small African grocery shop alone. Warm golden light '
                 'spills out from inside. Her breath is visible in the cold air.', move='in'),
        dict(vo='She is the buyer. The driver. The bookkeeper.',
             text='', small='',
             img='Close-up of the same woman\'s strong hands lifting a heavy woven sack of rice onto a shelf in a small '
                 'African grocery shop, plantains and yams in the background, early morning light.', move='up'),
        dict(vo='The one who knows every customer\'s mother by name.',
             text='', small='',
             img='Inside a small African grocery shop in Germany, the shop owner laughs warmly with an elderly African '
                 'customer at the counter, colourful spices, palm oil bottles and dried fish around them.', move='right'),
        dict(vo='[slower] Her shop is a little piece of home for a whole community. [pause] And she carries it alone.',
             text='', small='',
             img='Late evening, the shop owner sits alone behind the counter of her small African grocery shop, '
                 'tired, a calculator and a pile of supplier invoices in front of her, one warm lamp, empty street '
                 'outside the window.', move='in'),
        dict(vo='The big chains pay less for the same sack of rice. [pause] Not because they work harder. '
                '[firm] Because they buy together.',
             text='Same sack.\nLower price.', small='Because they buy together.',
             img='A huge modern supermarket warehouse with endless pallets of rice sacks under cold white light, '
                 'forklifts, a sense of scale and power.', move='out'),
        dict(vo='[pause] So what if we did too?',
             text='What if we did too?', small='', img=None, card='green', move='in'),
        dict(vo='[rising] AfroKauf Verbund. African shops, kiosks and restaurants across Germany. '
                'Buying together. Sharing what works. Speaking with one voice.',
             text='AfroKauf Verbund', small='Buy together. Share what works. One voice.',
             img='Aerial view at golden hour of a German city with many small shops lighting up one by one along '
                 'different streets, like a network of warm lights connecting.', move='out'),
        dict(vo='You keep your name. Your customers. Your key.',
             text='Your name. Your customers.\nYour key.', small='',
             img='Extreme close-up of a worn brass shop key on a ring with a small green and gold beaded keychain, '
                 'held in a Black woman\'s palm, warm golden light, shallow depth of field.', move='in'),
        dict(vo='[warm] We build together. But every shop keeps its own key.',
             text='We build together.', small='But every shop keeps its own key.',
             img='Many hands of different African shop owners, men and women of different ages, each holding '
                 'their own shop key, gathered together above a wooden table, warm light, unity.', move='up'),
        dict(vo='[pause] Alone, you open a shop. [pause] [powerful] Together, we open a market.',
             text='Alone, you open a shop.\nTogether, we open a market.', small='', img=None, card='cream', move='in'),
        dict(vo='AfroKauf Verbund. Become a founding member.',
             text='LOGO', small='Become a founding member.', img=None, card='green', move='in'),
    ],
}

# ---------------------------------------------------------------- 2. TEAM
FILMS['02_Team_PullUpAChair'] = {
    'title': 'Pull up a chair',
    'for': 'People who want to help build the AfroKauf team (part-time, from home, in their own town)',
    'insight': 'A network is people. The founder cannot build it alone, and the best people often tried before and '
               'found it too hard alone.',
    'idea': 'A long table being set. Every role is a chair waiting for someone.',
    'ending': 'Pull up a chair.',
    'music': ('Cinematic instrumental, about 60 seconds. Warm, inviting and hopeful. Soft solo piano and kalimba '
              'at the start, joined by light Afrobeat-inspired percussion and plucked guitar, building into a warm, '
              'confident groove with strings by 35 seconds, ending gently on a full chord. No vocals.'),
    'scenes': [
        dict(vo='[calm] Every big thing started with one person, setting a table.',
             text='', small='',
             img='A Black man in his thirties in a simple shirt sets a long empty wooden table in a warm empty room, '
                 'placing the first plate, morning light through tall windows, many empty chairs.', move='in'),
        dict(vo='This is AfroKauf Verbund. A network of African shops in Germany. [pause] And a network is people.',
             text='A network is people.', small='',
             img='Warm evening street in a German city, the glowing windows of a small African shop, people of '
                 'African heritage chatting and laughing outside with shopping bags.', move='right'),
        dict(vo='So we are setting the table. [pause] [warm] And there is a chair for you.',
             text='There is a chair for you.', small='',
             img='One single empty wooden chair pulled slightly out from a long beautifully set table, a soft '
                 'golden beam of light falling on it, cinematic, inviting.', move='in'),
        dict(vo='A chair for someone who loves numbers, and can talk to suppliers.',
             text='1', small='Numbers and suppliers',
             img='A young African woman with braids at a table with a laptop showing simple bar charts and a phone '
                 'to her ear, confident smile, warm light.', move='left'),
        dict(vo='For someone who can film, design and post, and talk to our members every day.',
             text='2', small='Film, design, post and member contact',
             img='A young African man holding a small camera on a gimbal, filming inside a colourful African grocery '
                 'shop, a ring light nearby, creative energy.', move='right'),
        dict(vo='For someone who knows the shops in their town.',
             text='3', small='Knows the shops in their town',
             img='A friendly middle-aged African woman walking down a German shopping street, greeting a shop owner '
                 'at the door of a small African kiosk with a warm handshake.', move='left'),
        dict(vo='For someone who keeps the papers clean.',
             text='4', small='Keeps the papers clean',
             img='Neat folders, a fountain pen and organised receipts on a wooden desk, an older African man with '
                 'reading glasses carefully checking papers, calm order.', move='up'),
        dict(vo='For someone who can help a shop owner with an app.',
             text='5', small='Helps owners with an app',
             img='A young African person kindly showing an older African shop owner how to use an app on a tablet '
                 'at the shop counter, both smiling, warm light.', move='right'),
        dict(vo='[softer] Maybe you tried something like this before. [pause] Maybe it was too hard alone.',
             text='', small='',
             img='A person of African heritage sitting alone by a rainy window at night, thoughtful, soft city '
                 'lights blurred outside.', move='in'),
        dict(vo='[rising] Then you are exactly who we need.',
             text='Then you are exactly\nwho we need.', small='', img=None, card='green', move='in'),
        dict(vo='We start part-time. From home. In our own towns. And we grow together.',
             text='Part-time. From home.\nIn your own town.', small='And we grow together.',
             img='The long wooden table now full of smiling people of African heritage, men and women of all ages, '
                 'sharing food and laptops and papers, warm golden evening light, joyful teamwork.', move='out'),
        dict(vo='Send Murdock the number of your chair, and two sentences about you.',
             text='Send the number of your chair\n+ two sentences about you.', small='', img=None, card='cream',
             move='in'),
        dict(vo='[pause] [warm, powerful] Pull up a chair. [pause] AfroKauf Verbund.',
             text='LOGO', small='Pull up a chair.', img=None, card='green', move='in'),
    ],
}

# ---------------------------------------------------------------- 3. PRINCIPLES
FILMS['03_Principles_TenSticks'] = {
    'title': 'Ten sticks, one bundle',
    'for': 'Members, future members and partners',
    'insight': 'Our communities stopped trusting groups because of lost money and broken promises. '
               'Trust comes back through rules everyone can see.',
    'idea': 'One stick breaks. A bundle does not. Ten principles are ten sticks, tied into one bundle.',
    'ending': 'Ten promises. One bundle. Unbreakable.',
    'music': ('Cinematic instrumental, about 90 seconds. Solemn, proud and steady. Begins with a single deep '
              'talking drum and low humming strings, a steady heartbeat rhythm with soft kora melody that grows '
              'slightly with each section, rising to a powerful dignified finale with full drums and strings at '
              '75 seconds, ending on one strong held note. No vocals.'),
    'scenes': [
        dict(vo='[slow, deep] Our elders said: one stick breaks easily.',
             text='', small='',
             img='Close-up of an elderly African man\'s weathered hands snapping one thin dry stick in two, '
                 'warm dusk light, dark background.', move='in'),
        dict(vo='[pause] A bundle of sticks cannot be broken.',
             text='', small='',
             img='The same elderly hands holding a thick bundle of sticks tied with a green and gold cloth band, '
                 'strong and unbreakable, warm dusk light, dark background.', move='in'),
        dict(vo='AfroKauf Verbund is built on ten promises. [pause] Ten sticks. One bundle.',
             text='10 promises', small='Ten sticks. One bundle.', img=None, card='green', move='in'),
        dict(vo='One. Owners stay owners. We build together, but every shop keeps its own key.',
             text='1  Owners stay owners', small='Every shop keeps its own key.',
             img='A Black shop owner turning the key in the door lock of his own small African grocery shop in '
                 'Germany at sunrise, proud.', move='in'),
        dict(vo='Two. Open books. Trust is good. Open books are better.',
             text='2  Open books', small='Trust is good. Open books are better.',
             img='An open ledger book and receipts on a table under warm light, several African hands pointing at '
                 'the pages together, transparent and calm.', move='up'),
        dict(vo='Three. Keep your word. Ahadi ni deni. [pause] A promise is a debt.',
             text='3  Keep your word', small='Ahadi ni deni. A promise is a debt.',
             img='Two African men shaking hands firmly across a shop counter, close-up on the handshake, warm light.',
             move='in'),
        dict(vo='Four. Small steps, proven wins. Little by little fills the measure.',
             text='4  Small steps, proven wins', small='Haba na haba hujaza kibaba.',
             img='Grains of rice pouring slowly into a traditional wooden measuring bowl, filling it little by '
                 'little, macro, warm light.', move='up'),
        dict(vo='Five. Your data, your decision. What is yours stays yours.',
             text='5  Your data, your decision', small='Nothing is shared without your yes.',
             img='An African woman shop owner holding her phone close to her chest, calm and confident, in her '
                 'shop, soft light, privacy and trust.', move='left'),
        dict(vo='Six. Speak to, not about. Wisdom is like hair: everyone has their own.',
             text='6  Speak to, not about', small='Akili ni nywele, kila mtu ana zake.',
             img='A circle of African shop owners in a meeting room, one woman speaking openly while others listen '
                 'with respect, warm light.', move='right'),
        dict(vo='Seven. One family, every flag. Wherever you come from, you belong.',
             text='7  One family, every flag', small='No tribe, nation or faith above another.',
             img='A joyful group of Africans from many different countries and cultures, different traditional '
                 'fabrics and modern clothes, standing together outside a shop, golden hour.', move='out'),
        dict(vo='Eight. Neighbours, not enemies. When elephants clash, it is the grass that suffers.',
             text='8  Neighbours, not enemies', small='Wapiganapo tembo, nyasi huumia.',
             img='Two small African shops side by side on the same German street, the two owners standing in their '
                 'doorways smiling and waving at each other, morning light.', move='left'),
        dict(vo='Nine. One name, one standard. One shop\'s name is every shop\'s name.',
             text='9  One name, one standard', small='One shop\'s name is every shop\'s name.',
             img='A spotless, beautifully organised African grocery shop shelf with neat rows of products, '
                 'fresh produce, warm inviting light.', move='right'),
        dict(vo='Ten. Leaders serve and answer. A chief is a chief through the people.',
             text='10  Leaders serve and answer', small='Kgosi ke kgosi ka batho.',
             img='A community meeting where many African members raise their hands to vote, seen from behind a '
                 'standing leader who listens, warm hall light.', move='out'),
        dict(vo='[pause] [slow, powerful] Ten promises. [pause] One bundle. [pause] Unbreakable.',
             text='Unbreakable.', small='',
             img='A thick bundle of ten sticks bound with a green and gold cloth, standing upright on dark earth, '
                 'dramatic golden backlight, epic and strong.', move='in'),
        dict(vo='AfroKauf Verbund. Stronger together.',
             text='LOGO', small='Stronger together.', img=None, card='green', move='in'),
    ],
}



# ---------------------------------------------------------------- 4 + 5. FOR GERMANS AND EUROPEANS: COME IN
COLD = ("Cinematic film still, shot on 35mm film, anamorphic lens, shallow depth of field, cool desaturated "
        "blue-grey tones, rainy, gentle film grain, documentary realism, no text, no letters, no logos, "
        "no signs with writing.")
# one row per scene: German voice, English voice, German words, English words, German small, English small,
#                    picture (None = card), move, card colour
COME_IN = [
    ('[deep voice] [slowly] Jeden Tag gehst du daran vorbei.',
     '[deep voice] [slowly] Every day, you walk right past it.', '', '', '', '',
     'COLD|A grey rainy morning on a German street with old stone buildings. People with dark umbrellas and a '
     'cyclist hurry past without looking. Between them, one small African grocery shop window glows warm gold, '
     'the only warm colour in the cold street.', 'in', None),
    ('Ein kleines Schaufenster. Bunte Dosen. Leise Musik von drinnen.',
     'A small shop window. Colourful tins. Soft music from inside.', '', '', '', '',
     'COLD|Close-up through a rain-streaked shop window at eye level. Behind the glass, warmly lit: colourful '
     'tins, stacked sacks of rice, bunches of green plantains, jars of red palm oil. Reflections of passing '
     'umbrellas on the wet glass.', 'right', None),
    ('[softly] Und du fragst dich: [pause] Was gibt es da drin eigentlich?',
     '[softly] And you wonder: [pause] what is actually in there?',
     'Was gibt es da drin?', 'What is in there?', '', '', None, 'in', 'green'),
    ('[warmly] Komm rein. [pause] Wir zeigen es dir.',
     '[warmly] Come in. [pause] Let us show you.', '', '', '', '',
     'Seen from the rainy street through an open shop door: a smiling African shop owner in his fifties with '
     'a green apron holds the door wide open with a welcoming gesture. Golden warm light floods out of the '
     'colourful shop onto the wet pavement.', 'in', None),
    ('Tee aus Kenia. [pause] Gepflückt im Hochland, wo der Morgennebel über den Hügeln liegt.',
     'Tea from Kenya. [pause] Picked in the highlands, where the morning mist lies over the hills.',
     'Tee aus Kenia', 'Tea from Kenya', 'Aus dem Hochland.', 'From the highlands.',
     'Sunrise over endless bright green tea fields on rolling hills in the Kenyan highlands, soft morning mist '
     'in the valleys. A Kenyan woman tea picker with a woven basket on her back smiles among the bushes, '
     'golden sunbeams.', 'left', None),
    ('Kräftig. Goldbraun. [pause] Mit einem Schuss Milch, einfach perfekt.',
     'Strong. Golden brown. [pause] With a splash of milk, just perfect.',
     'Kräftig. Goldbraun.', 'Strong. Golden.', 'Mit einem Schuss Milch.', 'With a splash of milk.',
     'Macro shot of strong black tea being poured from a pot into a clear glass cup, a swirl of milk blooming '
     'into deep amber and gold, steam rising, warm backlight on a dark wooden table.', 'in', None),
    ('Kaffee aus Äthiopien, dem Land, in dem der Kaffee zu Hause ist.',
     'Coffee from Ethiopia, the land where coffee was born.',
     'Kaffee aus Äthiopien', 'Coffee from Ethiopia', 'Wo der Kaffee zu Hause ist.', 'Where coffee was born.',
     'A traditional Ethiopian coffee ceremony: an Ethiopian woman in a white embroidered dress pours dark '
     'coffee in a long stream from a black clay jebena pot into small white cups, fresh roasted beans smoking '
     'in a pan, incense smoke in warm light.', 'right', None),
    ('Hibiskusblüten. [pause] Als Eistee: tiefrot, frisch und ein bisschen sauer.',
     'Hibiscus flowers. [pause] As iced tea: deep red, fresh and a little tart.',
     'Hibiskus', 'Hibiscus', 'Als Eistee. Tiefrot und frisch.', 'Iced. Deep red. Fresh.',
     'A tall glass of deep ruby-red hibiscus iced tea with ice cubes and fresh mint, condensation drops, dried '
     'dark red hibiscus flowers scattered on a wooden table, sunlight shining through the red drink.', 'up', None),
    ('Kochbananen, Yams und Maniok. [pause] Goldbraun gebraten, süß und knusprig.',
     'Plantain, yam and cassava. [pause] Fried golden, sweet and crispy.',
     'Kochbananen · Yams · Maniok', 'Plantain · Yam · Cassava', '', '',
     'Close-up of ripe plantain slices sizzling golden brown in a black iron pan, oil glistening, steam, next '
     'to a wooden crate of fresh plantains, yams and cassava roots in a warm kitchen.', 'in', None),
    ('Gewürze, die du noch nie gerochen hast. [pause] Wie weißer Pfeffer aus Penja in Kamerun. [pause] Einmal probiert, nie vergessen.',
     'Spices you have never smelled before. [pause] Like white pepper from Penja in Cameroon. [pause] Taste it once, never forget it.',
     'Gewürze', 'Spices', 'Wie Penja-Pfeffer aus Kamerun.', 'Like Penja pepper from Cameroon.',
     'Overhead shot of many small bowls of vivid African spices in red, orange, ochre and brown, dried chillies, '
     'grains of selim, a hand scooping deep red suya pepper with a wooden spoon, fine spice dust in a beam of '
     'warm light.', 'out', None),
    ('Reine Sheabutter für Haut und Haar. [pause] Pflege aus Westafrika, von Hand gemacht.',
     'Pure shea butter for skin and hair. [pause] Care from West Africa, made by hand.',
     'Sheabutter', 'Shea butter', 'Für Haut und Haar.', 'For skin and hair.',
     'Close-up of a West African woman\'s hands holding a wooden bowl of creamy ivory shea butter, shea nuts '
     'around it on woven cloth, soft natural window light, calm and pure.', 'in', None),
    ('[excited] Und wenn du Hunger hast: [pause] Jollof-Reis. Rauchig, würzig, leuchtend rot. [pause] Aus dem Senegal, aus Ghana und Nigeria. [pause] Und jeder sagt: Unserer ist der beste.',
     '[excited] And when you are hungry: [pause] jollof rice. Smoky, spicy, glowing red. [pause] From Senegal, Ghana and Nigeria. [pause] And everyone says: ours is the best.',
     'Jollof-Reis', 'Jollof rice', 'Senegal · Ghana · Nigeria', 'Senegal · Ghana · Nigeria',
     'A beautiful plate of glowing red-orange jollof rice with grilled chicken, fried plantain and fresh salad '
     'in a warm, stylish African restaurant in Germany, steam rising, candlelight, appetising close-up.', 'in', None),
    ('Suya vom Grill, mit Erdnuss und Chili.',
     'Suya from the grill, with peanut and chilli.',
     'Suya vom Grill', 'Suya from the grill', 'Mit Erdnuss und Chili.', 'Peanut and chilli.',
     'Night, a smoky charcoal grill with skewers of suya beef coated in red peanut and chilli spice, flames '
     'and glowing embers, a Nigerian grill master turning the skewers, smoke catching warm street light.', 'left', None),
    ('Injera zum Teilen, mitten auf dem Tisch. [pause] Gegessen mit den Händen, und mit Freunden.',
     'Injera to share, right in the middle of the table. [pause] Eaten with your hands, and with friends.',
     'Zum Teilen gemacht.', 'Made for sharing.', '', '',
     'A big round platter of Ethiopian injera with colourful stews in the middle of a table, a happy mixed group '
     'of friends, German and African, reaching in with their hands and laughing, warm restaurant light.', 'right', None),
    ('[warmly] Du weißt nicht, wie man das kocht? [pause] Frag einfach. [pause] Wir erklären es dir gern, mit Rezept.',
     '[warmly] Not sure how to cook it? [pause] Just ask. [pause] We love to explain, recipe included.',
     'Frag einfach.', 'Just ask.', 'Wir erklären es dir gern.', 'We love to explain.',
     'Inside a colourful African grocery shop, a friendly African woman shop owner in a patterned headwrap '
     'shows a curious young German woman how to choose a ripe plantain, both laughing, shelves of products '
     'behind them, warm light.', 'in', None),
    ('Auf deutschen Weihnachtsmärkten gibt es sie schon: [pause] afrikanische Leckereien, zwischen Glühwein und Bratwurst. [pause] [warmly] Und die Leute genießen es.',
     'At German Christmas markets, you can already find them: [pause] African delicacies, between mulled wine and bratwurst. [pause] [warmly] And people love them.',
     'Auf dem Weihnachtsmarkt', 'At the Christmas market', 'Afrikanische Leckereien. Mitten in Deutschland.',
     'African delicacies. In the heart of Germany.',
     'Night at a traditional German Christmas market with wooden huts, warm fairy lights, a decorated tree and light '
     'snow falling. At one wooden stall, a smiling African woman serves fried plantain and grilled suya skewers to a '
     'happy group of Germans in winter coats holding steaming mugs of mulled wine, everyone tasting and laughing.', 'in', None),
    ('[softly] Pizza war hier auch mal neu. [pause] Döner auch. [pause] Heute gehören sie dazu.',
     '[softly] Pizza was new here once. [pause] So was the kebab. [pause] Today, they feel like home.',
     'Pizza war auch mal neu.', 'Pizza was new once, too.', 'Heute gehört sie dazu.', 'Today it feels like home.',
     None, 'in', 'cream'),
    ('[warmly] Dein nächstes Lieblingsessen wartet schon. [pause] Vielleicht gleich um die Ecke.',
     '[warmly] Your next favourite food is already waiting. [pause] Maybe just around the corner.',
     'Dein nächstes Lieblingsessen', 'Your next favourite food', 'wartet schon.', 'is already waiting.',
     'A German family at home on a cosy evening, parents and two children around a wooden dinner table with '
     'African dishes, jollof rice, fried plantain and a pot of stew, the children laughing and reaching for '
     'more, warm golden lamp light.', 'out', None),
    ('Aus Kenia, Äthiopien, Ghana, Nigeria, Kamerun, dem Senegal, dem Kongo, [pause] und vielen Ländern mehr. [pause] Ein Kontinent. [pause] Vierundfünfzig Länder.',
     'From Kenya, Ethiopia, Ghana, Nigeria, Cameroon, Senegal, Congo, [pause] and many more. [pause] One continent. [pause] Fifty-four countries.',
     'Ein Kontinent. 54 Länder.', 'One continent. 54 countries.',
     'Kenia · Äthiopien · Ghana · Nigeria · Kamerun · Senegal · Kongo · und mehr',
     'Kenya · Ethiopia · Ghana · Nigeria · Cameroon · Senegal · Congo · and more', None, 'in', 'green'),
    ('Wir sind der AfroKauf Verbund: [pause] afrikanische Läden, Kioske und Restaurants, hier in deiner Stadt.',
     'We are AfroKauf Verbund: [pause] African shops, kiosks and restaurants, right here in your city.',
     'AfroKauf Verbund', 'AfroKauf Verbund', 'Afrikanische Läden, Kioske und Restaurants.',
     'African shops, kiosks and restaurants.', 'REUSE|01_06', 'in', None),
    ('Echt. Frisch. [pause] Mit Herz gemacht.',
     'Real. Fresh. [pause] Made with heart.',
     'Echt. Frisch. Mit Herz.', 'Real. Fresh. With heart.', '', '',
     'Evening on a warm-lit German street after the rain: a smiling German couple steps out of a small African '
     'shop carrying a paper bag full of plantains, tea and spices, the shop owner waving goodbye from the glowing '
     'doorway.', 'in', None),
    ('[pause] Also: [pause] Komm rein.',
     '[pause] So: [pause] come in.',
     'Komm rein.', 'Come in.', 'Probier Afrika.', 'Taste Africa.', None, 'in', 'green'),
    ('AfroKauf Verbund. [pause] Probier Afrika. Gleich um die Ecke.',
     'AfroKauf Verbund. [pause] Taste Africa. Just around the corner.',
     'LOGO', 'LOGO', 'Probier Afrika. Gleich um die Ecke.', 'Taste Africa. Just around the corner.',
     None, 'in', 'green'),
]
COME_IN_MUSIC = ('Cinematic instrumental, 125 seconds, instrumental only, no vocals, no singing, no choir. '
                 'Opens cool and quiet like a rainy morning: soft felt piano and light rain texture. At 12 seconds a '
                 'door opens: a warm kora melody and soft shakers enter. From 20 seconds a joyful, elegant West and '
                 'East African groove grows: highlife guitar, warm bass, talking drum, light percussion, inviting '
                 'and appetising, a premium food commercial. At 85 seconds it softens to a warm, tender moment with '
                 'kora and strings. From 100 seconds it rises to a proud, happy, full finale and ends on one warm, '
                 'resolved chord.')


def _come_in(lang):
    de = lang == 'de'
    scenes = []
    for v_de, v_en, t_de, t_en, s_de, s_en, img, move, card in COME_IN:
        sc = dict(vo=v_de if de else v_en, text=t_de if de else t_en, small=s_de if de else s_en,
                  img=img, move=move)
        if card:
            sc['card'] = card
        scenes.append(sc)
    return {
        'title': 'Komm rein. Probier Afrika.' if de else 'Come in. Taste Africa.',
        'for': ('Germans' if de else 'Europeans and English speakers in Germany') +
               ' who walk past African shops and restaurants but have never gone in',
        'insight': 'People walk past the African shop every day. They are curious, but they do not know what is '
                   'inside or how to cook it, so they never go in. And yet pizza and kebab were new here once too.',
        'idea': 'The open door: from a cold grey street into a warm, golden world of taste. Come in. Taste Africa.',
        'ending': 'Komm rein. Probier Afrika. Gleich um die Ecke.' if de else 'Come in. Taste Africa. Just around the corner.',
        'music': COME_IN_MUSIC,
        'voice': 'Taron (German, warm, inviting)' if de else 'Steven (West African narrator)',
        'scenes': scenes,
    }


FILMS['04_ComeIn_TasteAfrica_DE'] = _come_in('de')
FILMS['05_ComeIn_TasteAfrica_EN'] = _come_in('en')

# ---------------------------------------------------------------- 6. WHY THE VERBUND (for members)
# Figures from the launch and vision decks (Eurostat 2025, Konzernatlas 2024, Bundestag WD 5-120/24, EDEKA 2025).
# Projections are labelled as estimates, never as promises.
WHY_MUSIC = ('Cinematic instrumental, 150 seconds, instrumental only, no vocals, no singing, no choir. Opens quiet and '
             'thoughtful: soft felt piano and a low warm cello, like a documentary about money and power. At 30 seconds '
             'a pulse of light percussion and a ticking rhythm, serious and focused. At 55 seconds it turns warm and '
             'historic with a gentle kora and strings, telling an old story. From 80 seconds hope grows: talking drum, '
             'warm bass, a proud rising melody. From 115 seconds a confident, uplifting full finale with big drums and '
             'strings, ending on one warm, resolved chord.')
FILMS['06_WhyVerbund_OrganiseTheMarket'] = {
    'title': 'The market is already here. Let us organise it.',
    'for': 'African shop, kiosk and restaurant owners in Germany who could become members',
    'voice': 'Steven (West African narrator)',
    'insight': 'Our shops think they are small. But together the community spends billions every year. '
               'The money is not missing. What is missing is organisation. The big chains buy together, so they win.',
    'idea': 'Show the money, then show the proof: 21 small grocers in 1898 organised and became EDEKA. '
            'Our market is already here; we only need to organise it.',
    'ending': 'The market is already here. Let us organise it.',
    'steady_voice': True,   # no tags: even level, no whispers (see vo_text)
    'music': WHY_MUSIC,
    'scenes': [
        dict(vo='[calm, low] Let me show you something about our market. [pause] Something most of us never see.',
             text='', small='', img='REUSE|01_06', move='in'),
        dict(vo='Seven hundred and twelve thousand African citizens live in Germany.',
             text='712,899', small='African citizens in Germany  ·  Eurostat, 2025', img=None, card='green', move='in'),
        dict(vo='Every year, they spend two point three billion euros on food and personal care.',
             text='€2.3 billion', small='a year on food and personal care  ·  Eurostat', img=None, card='green', move='in'),
        dict(vo='[slower] Billion. [pause] With a B.',
             text='', small='',
             img='Close-up at the counter of a small African grocery shop in Germany: a customer\'s hand passes euro '
                 'banknotes to the shop owner\'s hand, a basket of plantains, palm oil bottles and spices blurred behind, '
                 'warm golden light.', move='in'),
        dict(vo='And it grows. [pause] Five and a half percent more people, every year.',
             text='+5.5 % a year', small='more African citizens every year  ·  Eurostat', img=None, card='cream', move='in'),
        dict(vo='[pause] So the money is already here. [pause] The real question is: [pause] who gets it?',
             text='The money is already here.', small='Who gets it?',
             img='A long, bright aisle in a huge German chain supermarket under cold white light, with a full shelf of '
                 'plantains, yams, gari bags and palm oil bottles, a shopper with a trolley far away, a sense of scale '
                 'and power.', move='left'),
        dict(vo='In nineteen ninety-five, the four biggest groups held fifty-five percent of food retail in Germany. '
                '[pause] Today: about eighty-eight percent.',
             text='', small='', img='CHART|share', move='in'),
        dict(vo='They buy by the container. [pause] So they pay less for the same sack of gari than we do.',
             text='They buy by the container.', small='So they pay less.',
             img='A huge container port at dusk, endless rows of shipping containers, giant cranes loading a cargo ship, '
                 'cold blue light with warm orange lamps, epic scale.', move='out'),
        dict(vo='And our shops? [pause] Each one buys alone. [pause] Orders small. [pause] Pays big prices.',
             text='Alone, we pay more.', small='', img='REUSE|01_03', move='in'),
        dict(vo='[pause] But here is what most people do not know.',
             text='But look closer.', small='', img=None, card='green', move='in'),
        dict(vo='Berlin, eighteen ninety-eight. [pause] Twenty-one small grocers had exactly our problem.',
             text='Berlin, 1898', small='21 small grocers. Our problem.',
             img='Historic scene, Berlin in 1898: a small old grocery shop with wooden shelves, sacks and jars, a group of '
                 'grocers in period clothes, men and women, gathered around a wooden table by gas light, talking '
                 'seriously, warm sepia and amber tones, like an old photograph come to life.', move='in'),
        dict(vo='So they joined forces. [pause] They bought together. Advertised together. [pause] '
                'And they owned their group together.',
             text='Buy together.\nOwn it together.', small='',
             img='Historic scene, Berlin around 1900: several small grocers in period clothes unload one shared horse cart '
                 'full of sacks and crates together in front of a row of small shops on a cobbled street, morning light, '
                 'warm sepia and amber tones, teamwork.', move='right'),
        dict(vo='Today we call them EDEKA. [pause] The market leader in Germany. [pause] '
                'Still owned by about three thousand two hundred independent shop owners.',
             text='EDEKA today', small='about 3,200 independent owners  ·  5,629 stores (2025)',
             img=None, card='cream', move='in'),
        dict(vo='Each one keeps their own shop. [pause] But none of them is alone.',
             text='', small='', img='REUSE|01_08', move='in'),
        dict(vo='[warm] Now picture our market. [pause] Organised.',
             text='Now picture us.', small='Organised.', img=None, card='green', move='in'),
        dict(vo='About one euro in five already goes to African shops. [pause] Four hundred and sixty million euros a year. '
                '[pause] Split between hundreds of shops, each one on its own.',
             text='€460 million', small='a year already spent in African shops  ·  our estimate',
             img=None, card='green', move='in'),
        dict(vo='Every one percent of the market we win together [pause] is twenty-three million euros a year. '
                '[pause] [firm] For our shops. [pause] Not for a chain. Not for a middleman.',
             text='1 % = €23 million', small='a year, for our shops', img=None, card='cream', move='in'),
        dict(vo='And if the community keeps growing, the market reaches about three billion euros in five years. '
                '[pause] That is a projection, not a promise. [pause] But the direction is clear.',
             text='', small='', img='CHART|growth', move='in'),
        dict(vo='The money is already there for about eighteen hundred small shops. [pause] '
                'Or one hundred and fifty real African supermarkets. [pause] Owned by us.',
             text='Room for 1,838 shops', small='or 153 African supermarkets  ·  our estimate',
             img='Opening day of a large, modern, bright African supermarket in a German city: wide clean aisles full of '
                 'African products, proud African shop owners, men and women, standing together at the entrance, '
                 'customers of all backgrounds walking in, golden evening light.', move='in'),
        dict(vo='[warm] This is AfroKauf Verbund. [pause] Step one: [pause] we are found together, and we market together.',
             text='Step 1  ·  The network', small='Found together. Marketed together.',
             img='Inside a warm African grocery shop in Germany, a young African woman holds a smartphone on a small tripod '
                 'and films a live show, smiling, presenting products to the camera, ring light glow, shelves full of '
                 'colourful products behind her.', move='in'),
        dict(vo='Step two: [pause] we buy together. [pause] Gari, rice, palm oil. [pause] '
                'And better contracts for energy, insurance and transport.',
             text='Step 2  ·  Buy together', small='Better prices. Better contracts.',
             img='Early morning outside a row of small African shops on a German street: a delivery truck unloads pallets '
                 'of rice sacks and palm oil, and several African shop owners, men and women, share the delivery and '
                 'shake hands, warm sunrise light.', move='right'),
        dict(vo='Step three: [pause] our own cooperative. [pause] One member, one vote. [pause] '
                'And what we earn stays with the members.',
             text='Step 3  ·  The cooperative', small='One member, one vote.',
             img='A community hall in Germany: African shop owners, men and women of different ages, sit together at a '
                 'members\' meeting and raise their hands to vote, smiling, warm light, a feeling of ownership and trust.',
             move='in'),
        dict(vo='[firm] You keep your shop. [pause] Your prices. [pause] Your key. '
                '[pause] We share buying and marketing. [pause] Never selling prices.',
             text='Your shop. Your prices.\nYour key.', small='We share buying, never selling prices.',
             img='REUSE|01_07', move='in'),
        # --- the future: our own brand, for our community and for Europe (film 6 v4) ---
        dict(vo='And then, the next step. Our own brand. EDEKA has its own brands. We can have ours. '
                'And this is not a cocoon, only for us.',
             text='The next step: our own brand', small='Not a cocoon. A brand for everyone.',
             img='Inside a warm, modern African grocery shop in Germany: a neat wooden shelf of new own-brand products, '
                 'plain kraft paper bags and glass jars of tea, ginger and porridge flour, all with the same simple deep '
                 'green and gold band and no readable writing, soft morning light, a proud African woman shop owner '
                 'arranging them.', move='in'),
        dict(vo='Our first market is our own community, more than seven hundred thousand people. Our next market is Europe. '
                'People who love new tastes, but cannot travel to Africa. So we bring Africa to them. '
                'And we start in Germany, where people love to try new food.',
             text='First our community. Then Europe.', small='We start in Germany. People here love to taste.',
             img='REUSE|04_15', move='in'),
        dict(vo='Kenyan tea with ginger. A warm ginger porridge. Fresh chapati. And samosas. '
                'Our recipes taste out of this world.',
             text='Ginger tea  ·  Chapati  ·  Samosa', small='Recipes that taste out of this world.',
             img='Morning still life on a rustic wooden bakery counter: a glass of steaming milky Kenyan chai with fresh '
                 'ginger root beside it, a stack of soft golden chapati, a plate of crispy golden samosas, and a small '
                 'bowl of warm porridge with grated ginger, steam rising, warm window light, appetising and inviting.',
             move='right'),
        dict(vo='Germans spend about eighteen billion euros a year at the bakery. Bread is culture here. '
                'But a morning can also be ginger tea and chapati.',
             text='€18 billion', small='a year at German bakeries (2025, bakers’ association)',
             img=None, card='green', move='in'),
        dict(vo='Even half a percent of that market is ninety million euros a year.',
             text='0.5 % = €90 million', small='a year. An example, not a forecast.',
             img=None, card='cream', move='in'),
        dict(vo='One brand. One colour. Shared packaging. Shared adverts. Together, it costs each shop less. '
                'And people see us everywhere, fast.',
             text='One brand. Shared costs.', small='Seen everywhere, fast.',
             img='A sunny morning on a German high street: several different small African shops, a kiosk and a small '
                 'restaurant side by side, each with the same deep green awning with a thin gold stripe, customers of '
                 'many backgrounds carrying matching green and gold paper bags, no readable writing, friendly and busy.',
             move='right'),
        dict(vo='But Europe only opens to us if we are organised. No shop can do this alone.',
             text='Europe opens if we are organised.', small='No shop can do this alone.',
             img=None, card='green', move='in'),
        dict(vo='[slower] If twenty-one small shops could do it in eighteen ninety-eight, [pause] without phones, '
                'without internet, [pause] [warm, powerful] we can do it now.',
             text='If 21 shops could do it in 1898,', small='we can do it now.',
             img='Golden hour on a German street: a proud group of African shop, kiosk and restaurant owners, men and '
                 'women of different ages, stand side by side in front of their shops, looking into the camera with '
                 'confidence, warm sunlight, heroic and dignified.', move='out'),
        dict(vo='[pause] [slow, powerful] The market is already here. [pause] Let us organise it.',
             text='The market is already here.', small='Let us organise it.', img=None, card='green', move='in'),
        dict(vo='AfroKauf Verbund. [pause] Stronger together. [pause] Become a founding member.',
             text='LOGO', small='Stronger together. Become a founding member.', img=None, card='green', move='in'),
    ],
}


# Spoken form: German brand name in IPA so the voice says it right; tags the model knows.
SAY = [('AfroKauf Verbund', '/ˈafroˌkau̯f fɛɐ̯ˈbʊnt/'), ('EDEKA', '/ˈeːdəka/'),
       ('[calm, low]', '[deep voice] [slowly]'), ('[slow, deep]', '[deep voice] [slowly]'),
       ('[slower]', '[softly]'), ('[softer]', '[softly]'), ('[calm]', '[warmly]'),
       ('[firm]', '[dramatically]'), ('[rising]', '[excited]'), ('[warm]', '[warmly]'),
       ('[powerful]', '[dramatically]'), ('[warm, powerful]', '[warmly] [dramatically]'),
       ('[slow, powerful]', '[slowly] [dramatically]')]


def spoken(t):
    for a, b in SAY:
        t = t.replace(a, b)
    return t


def vo_text(film):
    """Whole voiceover for one film, scenes joined with a pause.
    Films with steady_voice=True drop every [tag]: one even, confident delivery with natural pauses
    from punctuation only (tags made the voice whisper and pause unevenly in film 6, first take)."""
    f = FILMS[film]
    if f.get('steady_voice'):
        import re
        t = ' '.join(re.sub(r'\[[^\]]*\]', ' ', s['vo']) for s in f['scenes'])
        t = re.sub(r'\s+', ' ', t).replace(' ,', ',').replace(' .', '.').strip()
        return spoken(t)
    return spoken(' [pause] '.join(s['vo'] for s in f['scenes'])).replace('[pause] [pause]', '[long pause]')


if __name__ == '__main__':
    for k, f in FILMS.items():
        t = vo_text(k)
        print(k, len(f['scenes']), 'scenes', len(t), 'chars', sum(1 for s in f['scenes'] if s['img']), 'pictures')
