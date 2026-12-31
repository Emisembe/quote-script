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


# Spoken form: German brand name in IPA so the voice says it right; tags the model knows.
SAY = [('AfroKauf Verbund', '/ˈafroˌkau̯f fɛɐ̯ˈbʊnt/'),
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
    """Whole voiceover for one film, scenes joined with a pause."""
    return spoken(' [pause] '.join(s['vo'] for s in FILMS[film]['scenes'])).replace('[pause] [pause]', '[long pause]')


if __name__ == '__main__':
    for k, f in FILMS.items():
        t = vo_text(k)
        print(k, len(f['scenes']), 'scenes', len(t), 'chars', sum(1 for s in f['scenes'] if s['img']), 'pictures')
