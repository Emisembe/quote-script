"""Text of the organiser deck "Sell your tickets with AfroKauf" (en / de / fr), used by build_events_deck_pptx.py.
Notes: blocks separated by a blank line; a block that starts with [CLICK] / [KLICK] / [CLIC] is said after that click.
Numbers must match Settings in afroshop-directory/signup/Code.gs (5 % / 8 % / 0,50 € / 49 € / 48 hours / 5 founding places)."""

NAMES = {'en': ('English', 'Sell your tickets with AfroKauf'), 'de': ('Deutsch', 'Tickets verkaufen mit AfroKauf'),
         'fr': ('Français', 'Vendez vos billets avec AfroKauf')}
CLICK = {'en': '[CLICK]', 'de': '[KLICK]', 'fr': '[CLIC]'}
FOOT = 'AfroKauf Verbund · afrokauf.blogspot.com/p/sell-tickets.html'

SLIDES = [
    # 1 ------------------------------------------------------------------ cover
    dict(layout='cover', img='web-ticketbox-phone.png',
         en=dict(title='Sell your tickets with AfroKauf', lead='Your event in the community shop. Unique QR tickets. The money goes straight to you.',
                 presenter='For event organisers · AfroKauf Verbund',
                 notes='Welcome, and thank you for your time. I am from AfroKauf Verbund, the network of African shops in Germany.\n\n'
                       'In the next ten minutes I show you how AfroKauf can sell the tickets for your events: concerts, parties, dinners, '
                       'workshops, church and community events.\n\n'
                       'Three things to remember: your event goes into the shop where our community already buys. Every ticket is unique, '
                       'with a QR code that works once. And the money goes straight into your own PayPal, not to us.'),
         de=dict(title='Tickets verkaufen mit AfroKauf', lead='Ihre Veranstaltung im Community-Shop. Eindeutige QR-Tickets. Das Geld geht direkt an Sie.',
                 presenter='Für Veranstalter · AfroKauf Verbund',
                 notes='Herzlich willkommen und danke für Ihre Zeit. Ich bin von AfroKauf Verbund, dem Netzwerk afrikanischer Geschäfte in Deutschland.\n\n'
                       'In den nächsten zehn Minuten zeige ich Ihnen, wie AfroKauf die Tickets für Ihre Veranstaltungen verkaufen kann: Konzerte, '
                       'Partys, Dinner, Workshops, Kirchen- und Gemeinschaftsveranstaltungen.\n\n'
                       'Drei Dinge zum Merken: Ihre Veranstaltung kommt in den Shop, in dem unsere Community schon einkauft. Jedes Ticket ist '
                       'eindeutig, mit einem QR-Code, der nur einmal gilt. Und das Geld geht direkt auf Ihr eigenes PayPal, nicht zu uns.'),
         fr=dict(title='Vendez vos billets avec AfroKauf', lead='Votre événement dans la boutique de la communauté. Des billets QR uniques. L’argent va directement chez vous.',
                 presenter='Pour les organisateurs · AfroKauf Verbund',
                 notes='Bienvenue et merci pour votre temps. Je viens d’AfroKauf Verbund, le réseau des boutiques africaines en Allemagne.\n\n'
                       'Dans les dix prochaines minutes, je vous montre comment AfroKauf peut vendre les billets de vos événements : concerts, '
                       'soirées, dîners, ateliers, événements d’église et de communauté.\n\n'
                       'Trois choses à retenir : votre événement entre dans la boutique où notre communauté achète déjà. Chaque billet est unique, '
                       'avec un QR code qui ne marche qu’une fois. Et l’argent va directement sur votre propre PayPal, pas chez nous.')),

    # 2 ------------------------------------------------------------------ the problem
    dict(layout='cards', icons=('clock', 'cash', 'copy', 'bank'),
         en=dict(eyebrow='The problem', title='Today you carry the risk alone',
                 cards=[('People buy at the last minute', 'You book the hall and the DJ without knowing how many will come.'),
                        ('Cash at the door', 'Long queues, change, counting at 3 a.m., and no record of who paid.'),
                        ('Screenshots and copies', 'A photo of a ticket in a WhatsApp group lets five people in.'),
                        ('Big platforms', 'Extra fees for buyers, your money arrives weeks later, and our community is not there.')],
                 band='You only know on the night if the event works.',
                 notes='Let me start with what many organisers told us.\n\n'
                       '[CLICK] People buy at the last minute. You pay the hall, the DJ and the food in advance, and you only hope people come.\n\n'
                       '[CLICK] Cash at the door: long queues, no change, counting money at three in the morning, and no list of who paid.\n\n'
                       '[CLICK] Paper or simple tickets get copied. One screenshot in a WhatsApp group, and five people walk in with the same ticket.\n\n'
                       '[CLICK] The big ticket platforms add fees for the buyer, pay you weeks later, and our community does not shop there.\n\n'
                       '[CLICK] So you carry all the risk, and you only know on the night if it works. We want to change that.'),
         de=dict(eyebrow='Das Problem', title='Heute tragen Sie das Risiko allein',
                 cards=[('Leute kaufen in letzter Minute', 'Sie buchen Saal und DJ, ohne zu wissen, wie viele kommen.'),
                        ('Bargeld an der Tür', 'Lange Schlangen, Wechselgeld, Zählen um 3 Uhr morgens und keine Liste, wer bezahlt hat.'),
                        ('Screenshots und Kopien', 'Ein Foto eines Tickets in einer WhatsApp-Gruppe lässt fünf Leute rein.'),
                        ('Große Plattformen', 'Extra-Gebühren für Käufer, Ihr Geld kommt Wochen später, und unsere Community ist dort nicht.')],
                 band='Sie wissen erst am Abend, ob die Veranstaltung funktioniert.',
                 notes='Ich beginne mit dem, was uns viele Veranstalter erzählt haben.\n\n'
                       '[KLICK] Die Leute kaufen in letzter Minute. Sie bezahlen Saal, DJ und Essen im Voraus und hoffen nur, dass Leute kommen.\n\n'
                       '[KLICK] Bargeld an der Tür: lange Schlangen, kein Wechselgeld, Geld zählen um drei Uhr morgens und keine Liste, wer bezahlt hat.\n\n'
                       '[KLICK] Papier- oder einfache Tickets werden kopiert. Ein Screenshot in einer WhatsApp-Gruppe, und fünf Leute kommen mit demselben Ticket.\n\n'
                       '[KLICK] Die großen Ticketplattformen nehmen Gebühren vom Käufer, zahlen Sie Wochen später aus, und unsere Community kauft dort nicht.\n\n'
                       '[KLICK] Sie tragen also das ganze Risiko und wissen erst am Abend, ob es klappt. Das wollen wir ändern.'),
         fr=dict(eyebrow='Le problème', title='Aujourd’hui, vous portez le risque seul',
                 cards=[('Les gens achètent au dernier moment', 'Vous réservez la salle et le DJ sans savoir combien viendront.'),
                        ('L’argent liquide à l’entrée', 'Longues files, monnaie, comptage à 3 h du matin, et aucune liste de qui a payé.'),
                        ('Captures d’écran et copies', 'Une photo d’un billet dans un groupe WhatsApp fait entrer cinq personnes.'),
                        ('Les grandes plateformes', 'Des frais en plus pour l’acheteur, votre argent arrive des semaines plus tard, et notre communauté n’y est pas.')],
                 band='Vous ne savez que le soir même si l’événement marche.',
                 notes='Je commence par ce que beaucoup d’organisateurs nous ont dit.\n\n'
                       '[CLIC] Les gens achètent au dernier moment. Vous payez la salle, le DJ et la nourriture à l’avance, et vous espérez seulement que les gens viennent.\n\n'
                       '[CLIC] L’argent liquide à l’entrée : longues files, pas de monnaie, compter l’argent à trois heures du matin, et aucune liste de qui a payé.\n\n'
                       '[CLIC] Les billets en papier ou simples sont copiés. Une capture d’écran dans un groupe WhatsApp, et cinq personnes entrent avec le même billet.\n\n'
                       '[CLIC] Les grandes plateformes ajoutent des frais pour l’acheteur, vous paient des semaines plus tard, et notre communauté n’y achète pas.\n\n'
                       '[CLIC] Vous portez donc tout le risque, et vous ne savez que le soir même si ça marche. Nous voulons changer cela.')),

    # 3 ------------------------------------------------------------------ the idea
    dict(layout='cards', icons=('shop', 'coins', 'qr'),
         en=dict(eyebrow='The idea', title='Your event, sold where the community already shops',
                 cards=[('In the AfroKauf shop', 'Your flyer appears in the shop next to the products of African shops, and on its own event page.'),
                        ('Paid to your PayPal', 'Buyers pay you directly. AfroKauf never holds your money. You see every euro at once.'),
                        ('One QR code per person', 'Every ticket has its own number and works once at the door. No copies, no fake tickets.')],
                 band='AfroKauf only sends a small invoice for its fee, after the event.',
                 notes='Here is the idea.\n\n'
                       '[CLICK] First: your event goes into the AfroKauf shop, next to the products of the African shops, with your flyer and its own event page. '
                       'The people who buy their food and hair products there also see your event.\n\n'
                       '[CLICK] Second: buyers pay you directly with your own PayPal link. AfroKauf does not touch your money. You see every payment at once.\n\n'
                       '[CLICK] Third: every person gets a ticket with its own number and QR code. It works once at the door.\n\n'
                       '[CLICK] And AfroKauf? We send a small invoice for our fee after the event, only for tickets that were really paid.'),
         de=dict(eyebrow='Die Idee', title='Ihre Veranstaltung dort verkauft, wo die Community schon einkauft',
                 cards=[('Im AfroKauf-Shop', 'Ihr Flyer erscheint im Shop neben den Produkten afrikanischer Geschäfte und auf einer eigenen Veranstaltungsseite.'),
                        ('Bezahlt auf Ihr PayPal', 'Käufer bezahlen Sie direkt. AfroKauf hält nie Ihr Geld. Sie sehen jeden Euro sofort.'),
                        ('Ein QR-Code pro Person', 'Jedes Ticket hat eine eigene Nummer und gilt an der Tür nur einmal. Keine Kopien, keine falschen Tickets.')],
                 band='AfroKauf schickt nur eine kleine Rechnung für seine Gebühr, nach der Veranstaltung.',
                 notes='Hier ist die Idee.\n\n'
                       '[KLICK] Erstens: Ihre Veranstaltung kommt in den AfroKauf-Shop, neben die Produkte der afrikanischen Geschäfte, mit Ihrem Flyer und einer eigenen Seite. '
                       'Die Leute, die dort Lebensmittel und Haarprodukte kaufen, sehen auch Ihre Veranstaltung.\n\n'
                       '[KLICK] Zweitens: Käufer bezahlen Sie direkt über Ihren eigenen PayPal-Link. AfroKauf fasst Ihr Geld nicht an. Sie sehen jede Zahlung sofort.\n\n'
                       '[KLICK] Drittens: Jede Person bekommt ein Ticket mit eigener Nummer und QR-Code. Es gilt an der Tür nur einmal.\n\n'
                       '[KLICK] Und AfroKauf? Wir schicken nach der Veranstaltung eine kleine Rechnung für unsere Gebühr, nur für Tickets, die wirklich bezahlt wurden.'),
         fr=dict(eyebrow='L’idée', title='Votre événement vendu là où la communauté achète déjà',
                 cards=[('Dans la boutique AfroKauf', 'Votre flyer apparaît dans la boutique à côté des produits des boutiques africaines, et sur sa propre page.'),
                        ('Payé sur votre PayPal', 'Les acheteurs vous paient directement. AfroKauf ne détient jamais votre argent. Vous voyez chaque euro tout de suite.'),
                        ('Un QR code par personne', 'Chaque billet a son propre numéro et ne marche qu’une fois à l’entrée. Pas de copies, pas de faux billets.')],
                 band='AfroKauf envoie seulement une petite facture pour ses frais, après l’événement.',
                 notes='Voici l’idée.\n\n'
                       '[CLIC] D’abord : votre événement entre dans la boutique AfroKauf, à côté des produits des boutiques africaines, avec votre flyer et sa propre page. '
                       'Les gens qui y achètent leur nourriture et leurs produits pour cheveux voient aussi votre événement.\n\n'
                       '[CLIC] Ensuite : les acheteurs vous paient directement avec votre propre lien PayPal. AfroKauf ne touche pas votre argent. Vous voyez chaque paiement tout de suite.\n\n'
                       '[CLIC] Enfin : chaque personne reçoit un billet avec son propre numéro et un QR code. Il ne marche qu’une fois à l’entrée.\n\n'
                       '[CLIC] Et AfroKauf ? Nous envoyons une petite facture pour nos frais après l’événement, seulement pour les billets vraiment payés.')),

    # 4 ------------------------------------------------------------------ how it works
    dict(layout='steps', icons=('pen', 'check', 'cart', 'coins', 'ticket', 'qr'),
         en=dict(eyebrow='How it works', title='Six steps from flyer to door',
                 steps=[('You send your event', 'On afrokauf…/p/sell-tickets: flyer, ticket types, PayPal link, one tick.'),
                        ('We check and publish', 'Usually within 2 working days. You get your dashboard and door links.'),
                        ('Buyers reserve', 'Seats are held for 48 hours. Nobody can sell more than you allow.'),
                        ('Buyers pay you', 'With PayPal, the reservation number in the note.'),
                        ('You click “Paid”', 'The buyer gets one QR ticket per person by email.'),
                        ('Scan at the door', 'Any phone. A ticket works once.')],
                 notes='How does it work? Six simple steps.\n\n'
                       '[CLICK] One: you fill in the “Sell tickets” page on our website. Flyer, ticket types and prices, your PayPal link, and a tick for the agreement.\n\n'
                       '[CLICK] Two: we check that the event is real and put it on sale, usually within two working days. You get two private links by email.\n\n'
                       '[CLICK] Three: buyers choose their tickets and reserve. The seats are held for 48 hours, so nothing is sold twice.\n\n'
                       '[CLICK] Four: the buyer pays you with PayPal and writes the reservation number in the note.\n\n'
                       '[CLICK] Five: you see the money and click “Paid”. The buyer gets the tickets by email at once.\n\n'
                       '[CLICK] Six: at the door, any phone scans the QR code. Each ticket works once.'),
         de=dict(eyebrow='So funktioniert es', title='Sechs Schritte vom Flyer bis zur Tür',
                 steps=[('Sie senden Ihre Veranstaltung', 'Auf afrokauf…/p/sell-tickets: Flyer, Ticketarten, PayPal-Link, ein Häkchen.'),
                        ('Wir prüfen und veröffentlichen', 'Meist innerhalb von 2 Werktagen. Sie bekommen Dashboard- und Einlass-Link.'),
                        ('Käufer reservieren', 'Plätze werden 48 Stunden gehalten. Niemand verkauft mehr, als Sie erlauben.'),
                        ('Käufer bezahlen Sie', 'Mit PayPal, die Reservierungsnummer in der Mitteilung.'),
                        ('Sie klicken „Bezahlt“', 'Der Käufer bekommt ein QR-Ticket pro Person per E-Mail.'),
                        ('Scan an der Tür', 'Mit jedem Handy. Ein Ticket gilt einmal.')],
                 notes='Wie funktioniert es? Sechs einfache Schritte.\n\n'
                       '[KLICK] Eins: Sie füllen die Seite „Tickets verkaufen“ auf unserer Website aus. Flyer, Ticketarten und Preise, Ihren PayPal-Link und ein Häkchen für die Vereinbarung.\n\n'
                       '[KLICK] Zwei: Wir prüfen, ob die Veranstaltung echt ist, und starten den Verkauf, meist innerhalb von zwei Werktagen. Sie bekommen zwei private Links per E-Mail.\n\n'
                       '[KLICK] Drei: Käufer wählen ihre Tickets und reservieren. Die Plätze werden 48 Stunden gehalten, so wird nichts doppelt verkauft.\n\n'
                       '[KLICK] Vier: Der Käufer bezahlt Sie mit PayPal und schreibt die Reservierungsnummer in die Mitteilung.\n\n'
                       '[KLICK] Fünf: Sie sehen das Geld und klicken „Bezahlt“. Der Käufer bekommt die Tickets sofort per E-Mail.\n\n'
                       '[KLICK] Sechs: An der Tür scannt jedes Handy den QR-Code. Jedes Ticket gilt einmal.'),
         fr=dict(eyebrow='Comment ça marche', title='Six étapes du flyer à l’entrée',
                 steps=[('Vous envoyez votre événement', 'Sur afrokauf…/p/sell-tickets : flyer, types de billets, lien PayPal, une case à cocher.'),
                        ('Nous vérifions et publions', 'En général sous 2 jours ouvrés. Vous recevez vos liens tableau de bord et entrée.'),
                        ('Les acheteurs réservent', 'Les places sont gardées 48 heures. Personne ne vend plus que ce que vous permettez.'),
                        ('Les acheteurs vous paient', 'Avec PayPal, le numéro de réservation dans le message.'),
                        ('Vous cliquez « Payé »', 'L’acheteur reçoit un billet QR par personne par e-mail.'),
                        ('Scan à l’entrée', 'Avec n’importe quel téléphone. Un billet marche une fois.')],
                 notes='Comment ça marche ? Six étapes simples.\n\n'
                       '[CLIC] Un : vous remplissez la page « Vendre des billets » sur notre site. Flyer, types de billets et prix, votre lien PayPal, et une case pour l’accord.\n\n'
                       '[CLIC] Deux : nous vérifions que l’événement est réel et lançons la vente, en général sous deux jours ouvrés. Vous recevez deux liens privés par e-mail.\n\n'
                       '[CLIC] Trois : les acheteurs choisissent leurs billets et réservent. Les places sont gardées 48 heures, donc rien n’est vendu deux fois.\n\n'
                       '[CLIC] Quatre : l’acheteur vous paie avec PayPal et écrit le numéro de réservation dans le message.\n\n'
                       '[CLIC] Cinq : vous voyez l’argent et cliquez sur « Payé ». L’acheteur reçoit les billets tout de suite par e-mail.\n\n'
                       '[CLIC] Six : à l’entrée, n’importe quel téléphone scanne le QR code. Chaque billet marche une fois.')),

    # 5 ------------------------------------------------------------------ buyer view
    dict(layout='shot', img='web-phone-two.png', icons=('cart', 'clock', 'coins'),
         en=dict(eyebrow='What your buyers see', title='Easy on every phone',
                 points=[('Choose and reserve', 'Ticket types with “only 4 left” and early-bird dates. No account needed.'),
                         ('A clear deadline', 'The reservation number and “pay by” date, also by email.'),
                         ('Pay in one tap', 'The PayPal button already has your amount. “Goods and services” protects the buyer.')],
                 notes='This is what your buyers see on the phone.\n\n'
                       '[CLICK] They choose a ticket type and the number. They see when the early bird ends and when only a few tickets are left. They need no account, just a name and an email.\n\n'
                       '[CLICK] They get a reservation number and a clear deadline, on the screen and by email.\n\n'
                       '[CLICK] One tap on the PayPal button, and the amount is already filled in. We ask buyers to pay with “Goods and services”: that protects them, and it makes them trust your event.'),
         de=dict(eyebrow='Was Ihre Käufer sehen', title='Einfach auf jedem Handy',
                 points=[('Auswählen und reservieren', 'Ticketarten mit „nur noch 4“ und Early-Bird-Daten. Kein Konto nötig.'),
                         ('Eine klare Frist', 'Reservierungsnummer und „zahlen bis“, auch per E-Mail.'),
                         ('Bezahlen mit einem Tipp', 'Der PayPal-Knopf hat Ihren Betrag schon drin. „Waren und Dienstleistungen“ schützt den Käufer.')],
                 notes='Das sehen Ihre Käufer auf dem Handy.\n\n'
                       '[KLICK] Sie wählen eine Ticketart und die Anzahl. Sie sehen, wann der Early Bird endet und wann nur noch wenige Tickets da sind. Sie brauchen kein Konto, nur Namen und E-Mail.\n\n'
                       '[KLICK] Sie bekommen eine Reservierungsnummer und eine klare Frist, auf dem Bildschirm und per E-Mail.\n\n'
                       '[KLICK] Ein Tipp auf den PayPal-Knopf, und der Betrag ist schon eingetragen. Wir bitten Käufer, mit „Waren und Dienstleistungen“ zu zahlen: Das schützt sie und schafft Vertrauen in Ihre Veranstaltung.'),
         fr=dict(eyebrow='Ce que voient vos acheteurs', title='Simple sur chaque téléphone',
                 points=[('Choisir et réserver', 'Types de billets avec « plus que 4 » et dates early bird. Pas besoin de compte.'),
                         ('Un délai clair', 'Le numéro de réservation et la date « payer avant », aussi par e-mail.'),
                         ('Payer en un geste', 'Le bouton PayPal contient déjà votre montant. « Biens et services » protège l’acheteur.')],
                 notes='Voici ce que vos acheteurs voient sur leur téléphone.\n\n'
                       '[CLIC] Ils choisissent un type de billet et le nombre. Ils voient quand l’early bird se termine et quand il reste peu de billets. Ils n’ont pas besoin de compte, juste un nom et un e-mail.\n\n'
                       '[CLIC] Ils reçoivent un numéro de réservation et un délai clair, à l’écran et par e-mail.\n\n'
                       '[CLIC] Un geste sur le bouton PayPal, et le montant est déjà rempli. Nous demandons de payer en « Biens et services » : cela protège l’acheteur et donne confiance dans votre événement.')),

    # 6 ------------------------------------------------------------------ dashboard
    dict(layout='shot', img='page-dashboard.png', icons=('chart', 'tick', 'people'),
         en=dict(eyebrow='Your dashboard', title='Every sale, live, on your phone',
                 points=[('Sales per ticket type', 'Paid, waiting, money in, the AfroKauf fee so far, people inside.'),
                         ('One click: “Paid”', 'You check PayPal and click. The tickets go out at once.'),
                         ('Where buyers came from', 'Instagram, WhatsApp, the live show… and the guest list by email.')],
                 notes='You get your own private dashboard. No login, just your link.\n\n'
                       '[CLICK] At the top you see paid tickets, waiting reservations, the money in, our fee so far, and on the night, how many people are inside.\n\n'
                       '[CLICK] When a PayPal payment arrives with a reservation number, you click “Paid”. That is all. The buyer gets the tickets at once.\n\n'
                       '[CLICK] You also see where your buyers came from: Instagram, WhatsApp, our live show. And you can get the guest list by email any time. '
                       'We see exactly the same numbers. Nothing is hidden.'),
         de=dict(eyebrow='Ihr Dashboard', title='Jeder Verkauf, live, auf Ihrem Handy',
                 points=[('Verkauf pro Ticketart', 'Bezahlt, wartend, eingenommen, AfroKauf-Gebühr bisher, Gäste drinnen.'),
                         ('Ein Klick: „Bezahlt“', 'Sie prüfen PayPal und klicken. Die Tickets gehen sofort raus.'),
                         ('Woher die Käufer kommen', 'Instagram, WhatsApp, die Live-Show … und die Gästeliste per E-Mail.')],
                 notes='Sie bekommen Ihr eigenes privates Dashboard. Kein Login, nur Ihr Link.\n\n'
                       '[KLICK] Oben sehen Sie bezahlte Tickets, wartende Reservierungen, die Einnahmen, unsere Gebühr bisher und am Abend, wie viele Gäste drinnen sind.\n\n'
                       '[KLICK] Wenn eine PayPal-Zahlung mit Reservierungsnummer ankommt, klicken Sie „Bezahlt“. Das ist alles. Der Käufer bekommt die Tickets sofort.\n\n'
                       '[KLICK] Sie sehen auch, woher Ihre Käufer kommen: Instagram, WhatsApp, unsere Live-Show. Und die Gästeliste bekommen Sie jederzeit per E-Mail. '
                       'Wir sehen genau dieselben Zahlen. Nichts ist versteckt.'),
         fr=dict(eyebrow='Votre tableau de bord', title='Chaque vente, en direct, sur votre téléphone',
                 points=[('Ventes par type de billet', 'Payés, en attente, encaissé, frais AfroKauf à ce jour, invités entrés.'),
                         ('Un clic : « Payé »', 'Vous vérifiez PayPal et cliquez. Les billets partent tout de suite.'),
                         ('D’où viennent les acheteurs', 'Instagram, WhatsApp, le live… et la liste des invités par e-mail.')],
                 notes='Vous recevez votre propre tableau de bord privé. Pas de connexion, juste votre lien.\n\n'
                       '[CLIC] En haut, vous voyez les billets payés, les réservations en attente, l’argent encaissé, nos frais à ce jour et, le soir même, combien de personnes sont entrées.\n\n'
                       '[CLIC] Quand un paiement PayPal arrive avec un numéro de réservation, vous cliquez sur « Payé ». C’est tout. L’acheteur reçoit ses billets tout de suite.\n\n'
                       '[CLIC] Vous voyez aussi d’où viennent vos acheteurs : Instagram, WhatsApp, notre live. Et vous recevez la liste des invités par e-mail quand vous voulez. '
                       'Nous voyons exactement les mêmes chiffres. Rien n’est caché.')),

    # 7 ------------------------------------------------------------------ door
    dict(layout='shot', img='door-three.png', icons=('qr', 'tick', 'phone'),
         en=dict(eyebrow='At the door', title='Green means welcome. Red means already used.',
                 points=[('Any phone is a scanner', 'Open the door link, tap “Scan ticket”. Several entrances at once.'),
                         ('Copies do not work', 'A second scan shows the time and the entrance of the first one.'),
                         ('Always a way in', 'Photo of the QR code, typing the number, or the AfroKauf Android app.')],
                 notes='Now the night of the event.\n\n'
                       '[CLICK] Every phone becomes a scanner. Your team opens the door link and taps “Scan ticket”. Two or three entrances can scan at the same time; the counter is live on all phones.\n\n'
                       '[CLICK] Green means welcome. If someone shows a copy of a ticket that was already used, the phone turns red and shows when and at which entrance it was used.\n\n'
                       '[CLICK] And if a camera does not work, take a photo of the QR code, or type the ticket number. Our Android app scans even in a dark club.'),
         de=dict(eyebrow='An der Tür', title='Grün heißt willkommen. Rot heißt schon benutzt.',
                 points=[('Jedes Handy ist ein Scanner', 'Einlass-Link öffnen, „Ticket scannen“ tippen. Mehrere Eingänge gleichzeitig.'),
                         ('Kopien funktionieren nicht', 'Ein zweiter Scan zeigt Uhrzeit und Eingang des ersten.'),
                         ('Immer ein Weg rein', 'Foto des QR-Codes, Nummer eintippen oder die AfroKauf-Android-App.')],
                 notes='Jetzt der Abend der Veranstaltung.\n\n'
                       '[KLICK] Jedes Handy wird ein Scanner. Ihr Team öffnet den Einlass-Link und tippt „Ticket scannen“. Zwei oder drei Eingänge können gleichzeitig scannen; der Zähler ist auf allen Handys live.\n\n'
                       '[KLICK] Grün heißt willkommen. Zeigt jemand die Kopie eines Tickets, das schon benutzt wurde, wird das Handy rot und zeigt, wann und an welchem Eingang es benutzt wurde.\n\n'
                       '[KLICK] Und wenn eine Kamera nicht geht: Foto vom QR-Code machen oder die Ticketnummer eintippen. Unsere Android-App scannt sogar im dunklen Club.'),
         fr=dict(eyebrow='À l’entrée', title='Vert veut dire bienvenue. Rouge veut dire déjà utilisé.',
                 points=[('Chaque téléphone est un scanner', 'Ouvrir le lien d’entrée, toucher « Scanner ». Plusieurs entrées en même temps.'),
                         ('Les copies ne marchent pas', 'Un deuxième scan montre l’heure et l’entrée du premier.'),
                         ('Toujours une solution', 'Photo du QR code, taper le numéro, ou l’application Android AfroKauf.')],
                 notes='Maintenant, le soir de l’événement.\n\n'
                       '[CLIC] Chaque téléphone devient un scanner. Votre équipe ouvre le lien d’entrée et touche « Scanner le billet ». Deux ou trois entrées peuvent scanner en même temps ; le compteur est en direct sur tous les téléphones.\n\n'
                       '[CLIC] Vert veut dire bienvenue. Si quelqu’un montre la copie d’un billet déjà utilisé, le téléphone devient rouge et montre quand et à quelle entrée il a été utilisé.\n\n'
                       '[CLIC] Et si une caméra ne marche pas : une photo du QR code, ou taper le numéro du billet. Notre application Android scanne même dans un club sombre.')),

    # 8 ------------------------------------------------------------------ pre-sale
    dict(layout='timeline', icons=('calendar', 'ticket', 'megaphone', 'people'),
         en=dict(eyebrow='Sell early, plan with real numbers', title='Start a month before. Let early birds pay for your planning.',
                 stages=[('6–4 weeks before', 'Early bird: lower price, limited number, end date.'),
                         ('4–1 weeks before', 'Regular price. Share your link with ?from=… to see what works.'),
                         ('Last days', 'Last tickets. The dashboard shows if you need more promotion.'),
                         ('The night', 'Scan at the door. Door price for the rest, if you want.')],
                 band='Money in early = you book the hall, the DJ and the food without guessing.',
                 notes='The most important change for you as an organiser: you sell early.\n\n'
                       '[CLICK] Six to four weeks before: an early-bird ticket. Cheaper, limited, with an end date. People love a deal, and they pay now.\n\n'
                       '[CLICK] Then the regular price. Share your event link everywhere, and add a small tag like “from Instagram”. The dashboard shows which channel sells.\n\n'
                       '[CLICK] In the last days you already know your numbers. If sales are slow, you can still promote, or plan a smaller setup.\n\n'
                       '[CLICK] On the night, you scan, and sell the rest at the door if you want.\n\n'
                       '[CLICK] The result: money comes in early, and you plan with real numbers, not with hope.'),
         de=dict(eyebrow='Früh verkaufen, mit echten Zahlen planen', title='Starten Sie einen Monat vorher. Early Birds finanzieren Ihre Planung.',
                 stages=[('6–4 Wochen vorher', 'Early Bird: niedriger Preis, begrenzte Anzahl, Enddatum.'),
                         ('4–1 Wochen vorher', 'Normaler Preis. Teilen Sie Ihren Link mit ?from=…, um zu sehen, was wirkt.'),
                         ('Letzte Tage', 'Letzte Tickets. Das Dashboard zeigt, ob Sie mehr Werbung brauchen.'),
                         ('Der Abend', 'Scannen an der Tür. Abendkasse für den Rest, wenn Sie wollen.')],
                 band='Früh Geld = Sie buchen Saal, DJ und Essen, ohne zu raten.',
                 notes='Die wichtigste Veränderung für Sie als Veranstalter: Sie verkaufen früh.\n\n'
                       '[KLICK] Sechs bis vier Wochen vorher: ein Early-Bird-Ticket. Günstiger, begrenzt, mit Enddatum. Leute lieben ein Angebot, und sie zahlen jetzt.\n\n'
                       '[KLICK] Dann der normale Preis. Teilen Sie Ihren Veranstaltungslink überall und hängen Sie eine kleine Markierung an, zum Beispiel „von Instagram“. Das Dashboard zeigt, welcher Kanal verkauft.\n\n'
                       '[KLICK] In den letzten Tagen kennen Sie Ihre Zahlen schon. Läuft der Verkauf langsam, können Sie noch werben oder kleiner planen.\n\n'
                       '[KLICK] Am Abend scannen Sie und verkaufen den Rest an der Abendkasse, wenn Sie wollen.\n\n'
                       '[KLICK] Das Ergebnis: Das Geld kommt früh, und Sie planen mit echten Zahlen, nicht mit Hoffnung.'),
         fr=dict(eyebrow='Vendre tôt, planifier avec de vrais chiffres', title='Commencez un mois avant. Les early birds financent votre préparation.',
                 stages=[('6 à 4 semaines avant', 'Early bird : prix plus bas, nombre limité, date de fin.'),
                         ('4 à 1 semaine avant', 'Prix normal. Partagez votre lien avec ?from=… pour voir ce qui marche.'),
                         ('Derniers jours', 'Derniers billets. Le tableau de bord montre s’il faut plus de promotion.'),
                         ('Le soir', 'Scan à l’entrée. Prix sur place pour le reste, si vous voulez.')],
                 band='L’argent arrive tôt = vous réservez salle, DJ et nourriture sans deviner.',
                 notes='Le changement le plus important pour vous comme organisateur : vous vendez tôt.\n\n'
                       '[CLIC] Six à quatre semaines avant : un billet early bird. Moins cher, limité, avec une date de fin. Les gens aiment une bonne affaire, et ils paient maintenant.\n\n'
                       '[CLIC] Ensuite le prix normal. Partagez le lien de votre événement partout, avec une petite étiquette comme « depuis Instagram ». Le tableau de bord montre quel canal vend.\n\n'
                       '[CLIC] Dans les derniers jours, vous connaissez déjà vos chiffres. Si les ventes sont lentes, vous pouvez encore faire de la promotion, ou prévoir plus petit.\n\n'
                       '[CLIC] Le soir, vous scannez, et vous vendez le reste à l’entrée si vous voulez.\n\n'
                       '[CLIC] Le résultat : l’argent arrive tôt, et vous planifiez avec de vrais chiffres, pas avec l’espoir.')),

    # 9 ------------------------------------------------------------------ prices
    dict(layout='prices',
         en=dict(eyebrow='What it costs', title='You only pay for tickets that were really paid',
                 tiles=[('5 %', 'Founding organisers', 'First 5 organisers, for good'), ('8 %', 'Standard', 'At least 0,50 € per paid ticket'),
                        ('0 €', 'Free events', 'QR tickets and door check included'), ('49 €', 'Promotion package', 'Optional, per event')],
                 example='Example: 100 tickets at 15 € = 1 500 € for you. Fee: 75 € (founding) or 120 € (standard). Invoice after the event, 14 days to pay.',
                 notes='What does it cost?\n\n'
                       '[CLICK] For our first five organisers, the founding organisers: five percent of each paid ticket. And that rate stays for you.\n\n'
                       '[CLICK] The standard rate is eight percent, at least fifty cents per paid ticket.\n\n'
                       '[CLICK] Free events cost nothing. You still get QR tickets and the door check, for example for a community meeting.\n\n'
                       '[CLICK] The promotion package is optional: 49 euros per event. More on the next slide.\n\n'
                       '[CLICK] An example: you sell 100 tickets at 15 euros. That is 1 500 euros, all in your PayPal. As a founding organiser you pay us 75 euros, after the event, with 14 days to pay. '
                       'Refunded tickets cost you nothing.'),
         de=dict(eyebrow='Was es kostet', title='Sie zahlen nur für Tickets, die wirklich bezahlt wurden',
                 tiles=[('5 %', 'Gründungs-Veranstalter', 'Die ersten 5, dauerhaft'), ('8 %', 'Standard', 'Mindestens 0,50 € pro bezahltem Ticket'),
                        ('0 €', 'Kostenlose Veranstaltungen', 'QR-Tickets und Einlass inklusive'), ('49 €', 'Werbepaket', 'Freiwillig, pro Veranstaltung')],
                 example='Beispiel: 100 Tickets zu 15 € = 1 500 € für Sie. Gebühr: 75 € (Gründung) oder 120 € (Standard). Rechnung nach der Veranstaltung, 14 Tage Zahlungsziel.',
                 notes='Was kostet es?\n\n'
                       '[KLICK] Für unsere ersten fünf Veranstalter, die Gründungs-Veranstalter: fünf Prozent von jedem bezahlten Ticket. Und dieser Satz bleibt für Sie.\n\n'
                       '[KLICK] Der Standardsatz ist acht Prozent, mindestens fünfzig Cent pro bezahltem Ticket.\n\n'
                       '[KLICK] Kostenlose Veranstaltungen kosten nichts. Sie bekommen trotzdem QR-Tickets und die Einlasskontrolle, zum Beispiel für ein Gemeinschaftstreffen.\n\n'
                       '[KLICK] Das Werbepaket ist freiwillig: 49 Euro pro Veranstaltung. Mehr dazu auf der nächsten Folie.\n\n'
                       '[KLICK] Ein Beispiel: Sie verkaufen 100 Tickets zu 15 Euro. Das sind 1 500 Euro, alles auf Ihrem PayPal. Als Gründungs-Veranstalter zahlen Sie uns 75 Euro, nach der Veranstaltung, mit 14 Tagen Zeit. '
                       'Erstattete Tickets kosten Sie nichts.'),
         fr=dict(eyebrow='Combien ça coûte', title='Vous payez seulement pour les billets vraiment payés',
                 tiles=[('5 %', 'Organisateurs fondateurs', 'Les 5 premiers, pour toujours'), ('8 %', 'Standard', 'Au moins 0,50 € par billet payé'),
                        ('0 €', 'Événements gratuits', 'Billets QR et contrôle inclus'), ('49 €', 'Pack promotion', 'Facultatif, par événement')],
                 example='Exemple : 100 billets à 15 € = 1 500 € pour vous. Frais : 75 € (fondateur) ou 120 € (standard). Facture après l’événement, 14 jours pour payer.',
                 notes='Combien ça coûte ?\n\n'
                       '[CLIC] Pour nos cinq premiers organisateurs, les organisateurs fondateurs : cinq pour cent de chaque billet payé. Et ce taux reste pour vous.\n\n'
                       '[CLIC] Le taux standard est de huit pour cent, au moins cinquante centimes par billet payé.\n\n'
                       '[CLIC] Les événements gratuits ne coûtent rien. Vous avez quand même les billets QR et le contrôle à l’entrée, par exemple pour une réunion de communauté.\n\n'
                       '[CLIC] Le pack promotion est facultatif : 49 euros par événement. Plus de détails sur la diapositive suivante.\n\n'
                       '[CLIC] Un exemple : vous vendez 100 billets à 15 euros. Cela fait 1 500 euros, tout sur votre PayPal. Comme organisateur fondateur, vous nous payez 75 euros, après l’événement, avec 14 jours pour payer. '
                       'Les billets remboursés ne vous coûtent rien.')),

    # 10 ----------------------------------------------------------------- promotion
    dict(layout='cards', icons=('video', 'megaphone', 'shop', 'chart'),
         en=dict(eyebrow='Promotion package · 49 €', title='We bring your event to the community',
                 cards=[('Live stream', 'A slot in the AfroKauf live show: you talk about your event, we show the flyer and the link.'),
                        ('Two social posts', 'On the AfroKauf pages, with your ticket link.'),
                        ('Posters in member shops', 'Where possible, your poster hangs where people buy every week.'),
                        ('Proof, not promises', 'The dashboard shows how many tickets came from the live show and the posts.')],
                 band='Paid in advance. You decide per event.',
                 notes='The promotion package is for organisers who want more reach.\n\n'
                       '[CLICK] You get a slot in our live show. You talk about your event, we show your flyer and your ticket link.\n\n'
                       '[CLICK] Two posts on the AfroKauf social media pages, with the link.\n\n'
                       '[CLICK] Where possible, your poster hangs in our member shops, where people come every week.\n\n'
                       '[CLICK] And you see the result: the dashboard counts the tickets that came from the live show and from the posts.\n\n'
                       '[CLICK] It costs 49 euros per event, paid in advance, and you decide for each event.'),
         de=dict(eyebrow='Werbepaket · 49 €', title='Wir bringen Ihre Veranstaltung zur Community',
                 cards=[('Livestream', 'Ein Platz in der AfroKauf-Live-Show: Sie sprechen über Ihre Veranstaltung, wir zeigen Flyer und Link.'),
                        ('Zwei Social-Media-Beiträge', 'Auf den AfroKauf-Seiten, mit Ihrem Ticketlink.'),
                        ('Plakate in Mitgliedsgeschäften', 'Wo möglich, hängt Ihr Plakat dort, wo Leute jede Woche einkaufen.'),
                        ('Beweise statt Versprechen', 'Das Dashboard zeigt, wie viele Tickets aus der Live-Show und den Beiträgen kamen.')],
                 band='Vorab bezahlt. Sie entscheiden pro Veranstaltung.',
                 notes='Das Werbepaket ist für Veranstalter, die mehr Reichweite wollen.\n\n'
                       '[KLICK] Sie bekommen einen Platz in unserer Live-Show. Sie erzählen von Ihrer Veranstaltung, wir zeigen Ihren Flyer und Ihren Ticketlink.\n\n'
                       '[KLICK] Zwei Beiträge auf den AfroKauf-Seiten in den sozialen Medien, mit dem Link.\n\n'
                       '[KLICK] Wo möglich, hängt Ihr Plakat in unseren Mitgliedsgeschäften, wo die Leute jede Woche hinkommen.\n\n'
                       '[KLICK] Und Sie sehen das Ergebnis: Das Dashboard zählt die Tickets, die aus der Live-Show und den Beiträgen kamen.\n\n'
                       '[KLICK] Es kostet 49 Euro pro Veranstaltung, im Voraus bezahlt, und Sie entscheiden bei jeder Veranstaltung neu.'),
         fr=dict(eyebrow='Pack promotion · 49 €', title='Nous amenons votre événement à la communauté',
                 cards=[('Live', 'Un passage dans le live AfroKauf : vous parlez de votre événement, nous montrons le flyer et le lien.'),
                        ('Deux publications', 'Sur les pages AfroKauf, avec votre lien de billetterie.'),
                        ('Affiches dans les boutiques', 'Si possible, votre affiche est là où les gens achètent chaque semaine.'),
                        ('Des preuves, pas des promesses', 'Le tableau de bord montre combien de billets viennent du live et des publications.')],
                 band='Payé à l’avance. Vous décidez pour chaque événement.',
                 notes='Le pack promotion est pour les organisateurs qui veulent plus de visibilité.\n\n'
                       '[CLIC] Vous avez un passage dans notre live. Vous parlez de votre événement, nous montrons votre flyer et votre lien.\n\n'
                       '[CLIC] Deux publications sur les pages AfroKauf des réseaux sociaux, avec le lien.\n\n'
                       '[CLIC] Si possible, votre affiche est dans nos boutiques membres, où les gens viennent chaque semaine.\n\n'
                       '[CLIC] Et vous voyez le résultat : le tableau de bord compte les billets venus du live et des publications.\n\n'
                       '[CLIC] Cela coûte 49 euros par événement, payé à l’avance, et vous décidez pour chaque événement.')),

    # 11 ----------------------------------------------------------------- fair rules
    dict(layout='cards', icons=('note', 'chart', 'coins', 'shield'),
         en=dict(eyebrow='Clear and fair', title='One simple agreement, the same numbers for both sides',
                 cards=[('One tick, one PDF', 'You accept the agreement on the form and get it as a PDF. You can end it any time by email.'),
                        ('Nothing hidden', 'You and AfroKauf see the same sales. The invoice counts the same tickets.'),
                        ('Invoice after the event', '14 days to pay. While an invoice is overdue, no new events.'),
                        ('You stay the organiser', 'If you cancel, you refund the buyers. Buyer data only for your event, deleted after 3 months.')],
                 band='Trust is built with clear rules.',
                 notes='We keep the rules short and clear.\n\n'
                       '[CLICK] You accept one agreement with a tick on the form, and you get it as a PDF. You can end it any time by email.\n\n'
                       '[CLICK] You and we see the same numbers. The invoice counts exactly the tickets you see in your dashboard.\n\n'
                       '[CLICK] The invoice comes after the event, with 14 days to pay. While an invoice is overdue, we do not list new events. That is fair for everyone.\n\n'
                       '[CLICK] You remain the organiser: if the event is cancelled, you refund the buyers. And the buyers’ data is only for your event; it is deleted after three months.\n\n'
                       '[CLICK] Clear rules build trust, between you and us, and between you and your guests.'),
         de=dict(eyebrow='Klar und fair', title='Eine einfache Vereinbarung, dieselben Zahlen für beide Seiten',
                 cards=[('Ein Häkchen, ein PDF', 'Sie akzeptieren die Vereinbarung im Formular und bekommen sie als PDF. Kündbar jederzeit per E-Mail.'),
                        ('Nichts versteckt', 'Sie und AfroKauf sehen dieselben Verkäufe. Die Rechnung zählt dieselben Tickets.'),
                        ('Rechnung nach der Veranstaltung', '14 Tage Zahlungsziel. Solange eine Rechnung überfällig ist, keine neuen Veranstaltungen.'),
                        ('Sie bleiben Veranstalter', 'Bei Absage erstatten Sie den Käufern. Käuferdaten nur für Ihre Veranstaltung, gelöscht nach 3 Monaten.')],
                 band='Vertrauen entsteht durch klare Regeln.',
                 notes='Wir halten die Regeln kurz und klar.\n\n'
                       '[KLICK] Sie akzeptieren eine Vereinbarung mit einem Häkchen im Formular und bekommen sie als PDF. Sie können sie jederzeit per E-Mail beenden.\n\n'
                       '[KLICK] Sie und wir sehen dieselben Zahlen. Die Rechnung zählt genau die Tickets, die Sie in Ihrem Dashboard sehen.\n\n'
                       '[KLICK] Die Rechnung kommt nach der Veranstaltung, mit 14 Tagen Zeit. Solange eine Rechnung überfällig ist, nehmen wir keine neuen Veranstaltungen an. Das ist fair für alle.\n\n'
                       '[KLICK] Sie bleiben der Veranstalter: Wird die Veranstaltung abgesagt, erstatten Sie den Käufern das Geld. Und die Käuferdaten sind nur für Ihre Veranstaltung; sie werden nach drei Monaten gelöscht.\n\n'
                       '[KLICK] Klare Regeln schaffen Vertrauen, zwischen Ihnen und uns und zwischen Ihnen und Ihren Gästen.'),
         fr=dict(eyebrow='Clair et juste', title='Un accord simple, les mêmes chiffres des deux côtés',
                 cards=[('Une case, un PDF', 'Vous acceptez l’accord dans le formulaire et le recevez en PDF. Vous pouvez y mettre fin à tout moment par e-mail.'),
                        ('Rien de caché', 'Vous et AfroKauf voyez les mêmes ventes. La facture compte les mêmes billets.'),
                        ('Facture après l’événement', '14 jours pour payer. Tant qu’une facture est en retard, pas de nouvel événement.'),
                        ('Vous restez l’organisateur', 'En cas d’annulation, vous remboursez les acheteurs. Leurs données servent seulement à votre événement, effacées après 3 mois.')],
                 band='La confiance se construit avec des règles claires.',
                 notes='Nous gardons des règles courtes et claires.\n\n'
                       '[CLIC] Vous acceptez un accord en cochant une case dans le formulaire, et vous le recevez en PDF. Vous pouvez y mettre fin à tout moment par e-mail.\n\n'
                       '[CLIC] Vous et nous voyons les mêmes chiffres. La facture compte exactement les billets que vous voyez dans votre tableau de bord.\n\n'
                       '[CLIC] La facture arrive après l’événement, avec 14 jours pour payer. Tant qu’une facture est en retard, nous n’ajoutons pas de nouvel événement. C’est juste pour tout le monde.\n\n'
                       '[CLIC] Vous restez l’organisateur : si l’événement est annulé, vous remboursez les acheteurs. Et les données des acheteurs servent seulement à votre événement ; elles sont effacées après trois mois.\n\n'
                       '[CLIC] Des règles claires créent la confiance, entre vous et nous, et entre vous et vos invités.')),

    # 12 ----------------------------------------------------------------- next steps
    dict(layout='next', icons=('pen', 'check', 'megaphone', 'qr'),
         en=dict(eyebrow='Become a founding organiser', title='Only 5 founding places: 5 % for good',
                 steps=[('Fill in the form', 'afrokauf.blogspot.com/p/sell-tickets.html — 10 minutes.'),
                        ('We check', 'Within 2 working days. We call you once.'),
                        ('Share your link', 'Early bird first. Add ?from=… for each channel.'),
                        ('Doors open', 'Scan, welcome, done.')],
                 closing='Start with a free event if you want to test it without risk.',
                 notes='How do you start?\n\n'
                       '[CLICK] Fill in the form on our website. It takes about ten minutes. Have your flyer and your PayPal link ready.\n\n'
                       '[CLICK] We check your event within two working days, and we call you once to get to know you.\n\n'
                       '[CLICK] Then share your event link: early bird first, and a small tag for each channel.\n\n'
                       '[CLICK] And on the night: scan, welcome, done.\n\n'
                       '[CLICK] Only the first five organisers get the founding rate of five percent for good. If you want to test it first, start with a free event; it costs nothing.\n\n'
                       'Thank you. What questions do you have?'),
         de=dict(eyebrow='Werden Sie Gründungs-Veranstalter', title='Nur 5 Gründungsplätze: 5 % dauerhaft',
                 steps=[('Formular ausfüllen', 'afrokauf.blogspot.com/p/sell-tickets.html — 10 Minuten.'),
                        ('Wir prüfen', 'Innerhalb von 2 Werktagen. Wir rufen Sie einmal an.'),
                        ('Link teilen', 'Zuerst Early Bird. ?from=… für jeden Kanal anhängen.'),
                        ('Einlass', 'Scannen, begrüßen, fertig.')],
                 closing='Starten Sie mit einer kostenlosen Veranstaltung, wenn Sie es ohne Risiko testen wollen.',
                 notes='Wie fangen Sie an?\n\n'
                       '[KLICK] Füllen Sie das Formular auf unserer Website aus. Das dauert etwa zehn Minuten. Halten Sie Flyer und PayPal-Link bereit.\n\n'
                       '[KLICK] Wir prüfen Ihre Veranstaltung innerhalb von zwei Werktagen und rufen Sie einmal an, um Sie kennenzulernen.\n\n'
                       '[KLICK] Dann teilen Sie Ihren Veranstaltungslink: zuerst den Early Bird, und eine kleine Markierung für jeden Kanal.\n\n'
                       '[KLICK] Und am Abend: scannen, begrüßen, fertig.\n\n'
                       '[KLICK] Nur die ersten fünf Veranstalter bekommen den Gründungssatz von fünf Prozent dauerhaft. Wenn Sie es erst testen wollen, starten Sie mit einer kostenlosen Veranstaltung; sie kostet nichts.\n\n'
                       'Vielen Dank. Welche Fragen haben Sie?'),
         fr=dict(eyebrow='Devenez organisateur fondateur', title='Seulement 5 places fondatrices : 5 % pour toujours',
                 steps=[('Remplir le formulaire', 'afrokauf.blogspot.com/p/sell-tickets.html — 10 minutes.'),
                        ('Nous vérifions', 'Sous 2 jours ouvrés. Nous vous appelons une fois.'),
                        ('Partager votre lien', 'D’abord l’early bird. Ajoutez ?from=… pour chaque canal.'),
                        ('Ouverture des portes', 'Scanner, accueillir, c’est fait.')],
                 closing='Commencez par un événement gratuit si vous voulez tester sans risque.',
                 notes='Comment commencer ?\n\n'
                       '[CLIC] Remplissez le formulaire sur notre site. Cela prend environ dix minutes. Préparez votre flyer et votre lien PayPal.\n\n'
                       '[CLIC] Nous vérifions votre événement sous deux jours ouvrés, et nous vous appelons une fois pour faire connaissance.\n\n'
                       '[CLIC] Ensuite, partagez le lien de votre événement : d’abord l’early bird, et une petite étiquette pour chaque canal.\n\n'
                       '[CLIC] Et le soir : scanner, accueillir, c’est fait.\n\n'
                       '[CLIC] Seuls les cinq premiers organisateurs ont le taux fondateur de cinq pour cent pour toujours. Si vous voulez d’abord tester, commencez par un événement gratuit ; cela ne coûte rien.\n\n'
                       'Merci. Quelles sont vos questions ?')),
]
