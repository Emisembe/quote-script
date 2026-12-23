"""Texte der AfroKauf Online-Launch-Präsentation (Deutsch). Der Sprechertext steht in 'notes'.
Jedes [KLICK] in den Notizen ist ein Klick auf der Folie; der Builder prüft, dass beide Zahlen gleich sind.
Zahlen wie in der englischen Fassung (Eurostat, Comext, Konzernatlas 2024, EDEKA 2025). Bildschirme zeigen BEISPIEL-Läden."""

NAME = 'AfroKauf Launch (Deutsch)'
FOOTER = 'AfroKauf Verbund · Online-Launch'
CLICK = '[KLICK]'
LANG = 'de'

SLIDES = [
    # 1
    dict(layout='cover',
         title='Gemeinsam stärker. Ab heute.',
         lead='Der Start des AfroKauf Verbunds – das Netzwerk der afrikanischen Läden, Kioske und Restaurants in Deutschland.',
         presenter='Murdock Emisembe · Gründer · Online-Launch, Dezember 2026',
         notes='(Vor dem Start: Kamera an, Folien geteilt, Helfer schaut in den Chat. Lächeln. Eine Minute auf Nachzügler warten.)\n\n'
               'Guten Abend, liebe Freunde. Herzlich willkommen. Karibu. Bienvenue. Welcome.\n\n'
               'Danke, dass Sie mir heute Abend Ihre Zeit schenken. Ich weiß, wie hart Sie arbeiten. Sechs Tage die Woche, manchmal sieben. '
               'Dass Sie heute hier sind, sagt mir schon etwas: Auch Sie spüren, dass sich etwas ändern muss.\n\n'
               '[KLICK] Schauen Sie auf dieses Bild. Jeder Kreis ist ein Laden. Allein ist jeder klein. Verbunden werden sie zu etwas, das niemand übersehen kann. Und schauen Sie in die Mitte: nicht eine Person – unser gemeinsamer Name. Das gehört uns allen. '
               'Darum geht es heute Abend.\n\n'
               'Mein Name ist Murdock Emisembe. In den nächsten 35 Minuten zeige ich Ihnen einen Plan. Danach fragen Sie mich alles, was Sie wollen.'),
    # 2
    dict(layout='cards', dark=True,
         eyebrow='Bevor wir beginnen',
         title='Heute ist kein Verkaufsgespräch. Es ist eine Einladung.',
         cards=[('Sagen Sie uns, wo Sie sind', 'Schreiben Sie jetzt Ihre Stadt in den Chat. Später zeige ich Ihnen die Zahlen für Ihre Stadt – live.', 'globe'),
                ('Fragen Sie alles', 'Schreiben Sie Ihre Fragen jederzeit in den Chat. Am Ende beantworten wir alle.', 'talk'),
                ('Entscheiden Sie selbst', 'Niemand muss heute etwas unterschreiben. Zuhören, nachdenken und den eigenen Schritt wählen.', 'heart')],
         notes='Bevor wir anfangen, drei kleine Dinge.\n\n'
               '[KLICK] Erstens: Bitte schreiben Sie Ihre Stadt in den Chat. Berlin, Hamburg, Frankfurt, Köln – wo immer Sie sind. '
               'Nicht zum Spaß. Später zeige ich Ihnen echte Zahlen für Ihre Stadt.\n\n'
               '[KLICK] Zweitens: Fragen. Schreiben Sie sie in den Chat, wann immer sie kommen. Mein Helfer sammelt sie, und am Ende beantworten wir jede einzelne.\n\n'
               '[KLICK] Drittens, und das ist wichtig: Niemand muss heute etwas unterschreiben. Das ist kein Verkaufsgespräch. Es ist eine Einladung. '
               'Sie hören zu, Sie denken nach, und Sie wählen Ihren eigenen Schritt.\n\n'
               '(Zwei oder drei Städte aus dem Chat vorlesen: „Willkommen Hamburg! Willkommen Stuttgart!“)'),
    # 3
    dict(layout='cards',
         eyebrow='Wo wir stehen',
         title='Unsere Läden sind das Herz der Community – aber jeder steht allein',
         cards=[('Ein Stück Heimat', 'Die Menschen kommen für das Essen, die Haare, die Sprache und den Rat. Keine Kette kann das ersetzen.', 'houses'),
                ('Klein und allein', 'Jeder Laden kauft ein, wirbt und löst Probleme allein – mit langen Tagen und dünnen Margen.', 'alone'),
                ('Gemeinsam stark, allein schwach', 'Was ein Laden allein nicht schafft, schaffen hundert Läden leicht.', 'people')],
         notes='Ich fange bei uns an. Bei Ihnen.\n\n'
               '[KLICK] Unsere Läden sind mehr als Läden. Wenn jemand neu nach Deutschland kommt – wohin geht er zuerst? In den Afroshop. '
               'Für den Geschmack von zu Hause. Für Haare. Für jemanden, der seine Sprache spricht. Für einen Rat. Kein Lidl und kein Rewe kann das ersetzen.\n\n'
               '[KLICK] Aber hier ist das Problem: Jeder von uns macht alles allein. Wir kaufen allein ein. Wir werben allein. Wir kämpfen allein mit dem Papierkram. '
               'Lange Tage, dünne Margen. Viele von Ihnen kennen dieses Gefühl sehr gut.\n\n'
               '[KLICK] Und das ist die ganze Idee in einem Satz: Was ein Laden allein nicht schafft, schaffen hundert Läden leicht.'),
    # 4
    dict(layout='cards', cols=4,
         eyebrow='Wenn sich nichts ändert',
         title='Die Welt um unsere Läden bewegt sich schnell',
         cards=[('Die großen Ketten kommen', 'Supermärkte stellen afrikanische Produkte ins Regal – in großen Mengen gekauft, billiger als wir einkaufen.', 'cart'),
                ('Online-Händler liefern', 'Kunden bestellen mit einem Klick. Ein Laden, den man online nicht findet, verliert sie.', 'phone'),
                ('Die Kosten steigen', 'Miete, Energie, Transport und Vorschriften wachsen jedes Jahr. Kleine Bestellungen heißen hohe Preise.', 'coins'),
                ('Wer übernimmt?', 'Viele unserer Kinder wählen andere Berufe. Ohne Plan schließt der Laden, wenn der Inhaber aufhört.', 'stairs')],
         notes='Jetzt bin ich ehrlich zu Ihnen, denn Sie verdienen Ehrlichkeit.\n\n'
               '[KLICK] Die großen Ketten kommen. Gehen Sie heute zu Rewe oder Kaufland: Da finden Sie Kochbananen, Gari, Palmöl. Sie kaufen containerweise. '
               'Sie zahlen weniger als wir.\n\n'
               '[KLICK] Online-Händler liefern bis an die Tür. Ein Klick. Wenn Kunden Ihren Laden nicht auf dem Handy finden, gibt es ihn für sie nicht.\n\n'
               '[KLICK] Die Kosten steigen. Miete, Energie, Transport. Jedes Jahr. Und wer klein bestellt, zahlt große Preise.\n\n'
               '[KLICK] Und die Frage, die niemand gern stellt: Wer übernimmt eines Tages Ihren Laden? Viele unserer Kinder wählen andere Berufe. '
               'Ohne Plan schließt der Laden einfach.\n\n'
               'Ich sage das nicht, um Ihnen Angst zu machen. Ich sage es, weil es eine Antwort gibt. Und die Antwort gibt es schon in Deutschland.'),
    # 5
    dict(layout='bignum',
         eyebrow='Wer entscheidet, was im Regal steht',
         title='Wem das Regal gehört, dem gehört der Markt',
         big=('1995: 55 %', '2024: etwa 88 %'),
         big_sub='Anteil der vier größten Gruppen am deutschen Lebensmittelhandel',
         bullets=[('Vier Gruppen', 'entscheiden, was in den meisten Regalen Deutschlands steht – und zu welchem Preis.'),
                  ('Unabhängige Läden', 'kaufen allein und zahlen mehr für dieselbe Ware.')],
         reveal='Aber schauen Sie genauer hin: Die größte der vier gehört selbstständigen Kaufleuten.',
         source='Quellen: Konzernatlas 2024 (Heinrich-Böll-Stiftung und Partner); Wissenschaftliche Dienste des Bundestages (WD 5-120/24).',
         notes='Schauen Sie auf diese Zahl.\n\n'
               '[KLICK] 1995 hatten die vier größten Gruppen 55 Prozent des Lebensmittelhandels in Deutschland. Heute: etwa 88 Prozent. '
               'Fast neun von zehn Euro für Lebensmittel gehen an vier Gruppen.\n\n'
               '[KLICK] Sie entscheiden, was im Regal steht und zu welchem Preis. Und wir, die kleinen unabhängigen Läden, kaufen allein und zahlen mehr.\n\n'
               '[KLICK] Aber jetzt schauen Sie genauer hin. (Pause.) Die größte dieser vier Gruppen – der Marktführer in Deutschland – '
               'gehört selbstständigen Kaufleuten. Kleinen Ladenbesitzern. So wie Ihnen. Ich erzähle Ihnen ihre Geschichte.'),
    # 6
    dict(layout='path',
         eyebrow='Ein bewährter Weg',
         title='21 kleine Läden haben EDEKA gegründet. Jetzt sind wir dran.',
         stages=[('1898 · Berlin', '21 kleine Kaufleute kauften jeder allein ein und zahlten zu viel. Kommt Ihnen bekannt vor?'),
                 ('Sie taten sich zusammen', 'Sie kauften gemeinsam, warben gemeinsam und besaßen ihre Gruppe gemeinsam.'),
                 ('EDEKA heute', 'Marktführer in Deutschland – im Besitz von rund 3.200 selbstständigen Kaufleuten, die 5.629 Märkte führen (2025).')],
         band='Wenn 21 kleine Läden es 1898 geschafft haben, schaffen wir es 2026. REWE hat genauso angefangen.',
         notes='Berlin, 1898. Einundzwanzig kleine Kaufleute. Jeder kauft allein ein. Jeder zahlt zu viel. '
               '[KLICK] Kommt Ihnen das bekannt vor? (Pause.)\n\n'
               '[KLICK] Also taten sie etwas Einfaches. Sie taten sich zusammen. Sie kauften gemeinsam. Sie warben gemeinsam. '
               'Und – das ist der Schlüssel – sie besaßen ihre Gruppe gemeinsam. Niemand von außen.\n\n'
               '[KLICK] Heute nennen wir sie EDEKA. Marktführer in Deutschland. Mehr als fünftausend Märkte. '
               'Und immer noch im Besitz von rund 3.200 selbstständigen Kaufleuten. Jeder EDEKA-Kaufmann behält seinen eigenen Laden – aber er ist nie allein. '
               'REWE hat genauso angefangen.\n\n'
               '[KLICK] Meine Frage an Sie heute Abend ist also einfach: Wenn 21 kleine Läden es 1898 geschafft haben – ohne Handy, ohne Internet – '
               'warum sollten wir es 2026 nicht schaffen?'),
    # 7
    dict(layout='numbers',
         eyebrow='Unser Markt, in amtlichen Zahlen',
         title='Wir sind größer, als jeder von uns denkt',
         items=[('712.899', 'afrikanische Staatsbürger leben in Deutschland', '1. Januar 2025 · Eurostat'),
                ('2,30 Mrd. €', 'geben sie im Jahr für Lebensmittel und Körperpflege aus', 'unsere geprüfte Zahl · Eurostat, Volkswirtschaftliche Gesamtrechnung'),
                ('+5,5 %', 'mehr afrikanische Staatsbürger jedes Jahr', 'Durchschnitt der letzten 5 Jahre · Eurostat'),
                ('137,7 Mio. €', 'Haarprodukte 2025 nach Deutschland eingeführt', 'Eurostat Comext · fast nichts davon aus Afrika')],
         band='Und das zählt nur Menschen mit afrikanischem Pass. Ihre Familien, Partner und Freunde kommen noch dazu.',
         notes='Jetzt zeige ich Ihnen etwas, das sogar mich überrascht hat. Das sind keine Schätzungen von mir. Das sind amtliche Zahlen von Eurostat.\n\n'
               '[KLICK] 712.899. So viele afrikanische Staatsbürger leben heute in Deutschland. Nur Menschen mit afrikanischem Pass.\n\n'
               '[KLICK] Zusammen geben sie 2,3 Milliarden Euro im Jahr für Lebensmittel und Körperpflege aus. Milliarden. Das ist unser geprüfter Markt.\n\n'
               '[KLICK] Und er wächst: 5,5 Prozent mehr jedes Jahr.\n\n'
               '[KLICK] Noch eine Zahl, für die Schwestern: Deutschland hat letztes Jahr Haarprodukte für 137,7 Millionen Euro eingeführt. Viel davon aus China und Indonesien. '
               'Fast nichts aus Afrika. Denken Sie darüber nach.\n\n'
               '[KLICK] Und vergessen Sie nicht: Diese Zahlen zählen nur Pässe. Die Deutschen afrikanischer Herkunft, die Partner, die Kinder, '
               'die Freunde, die unser Essen lieben – sie kommen alle noch dazu. Wir sind keine kleine Nische. Wir sind ein echter Markt.'),
    # 8
    dict(layout='city',
         eyebrow='Ihre Stadt',
         title='Was Ihre Stadt tragen kann',
         lead='Was afrikanische Staatsbürger für Lebensmittel und Körperpflege ausgeben – und wie viele afrikanische Läden und Supermärkte ein Teil davon tragen kann.',
         rows=[('Berlin', '148,3 Mio. €', '119', '10'), ('Hamburg', '92,4 Mio. €', '74', '6'), ('München', '75,0 Mio. €', '60', '5'),
               ('Frankfurt am Main', '71,7 Mio. €', '57', '5'), ('Bremen', '57,8 Mio. €', '46', '4'), ('Köln', '50,8 Mio. €', '41', '3')],
         heads=('Stadt', 'Markt im Jahr', 'Kleine Läden, die er trägt', 'Supermärkte, die er trägt'),
         side=('Ganz Deutschland', 'etwa 1.838 kleine Läden', 'oder etwa 153 Supermärkte'),
         note='Unsere Annahmen: 20 % der Ausgaben gehen an afrikanische Läden; ein kleiner Laden braucht 250.000 € im Jahr, ein Supermarkt 3 Mio. €. '
              'Markt: Eurostat und Zensus 2022. Die Annahmen lassen sich im AfroKauf-Marktdaten-Blatt ändern.',
         notes='Jetzt Ihre Stadt. (In den Chat schauen.)\n\n'
               '[KLICK] Hier sind die sechs größten. Berlin: 148 Millionen Euro im Jahr. Wenn nur ein Fünftel davon in afrikanische Läden geht, '
               'kann Berlin etwa 119 kleine Läden tragen. Oder etwa 10 richtige afrikanische Supermärkte.\n\n'
               '(Aus dem Chat vorlesen: „Jemand hat Bremen geschrieben – Bremen kann etwa 46 kleine Läden oder 4 Supermärkte tragen.“)\n\n'
               '[KLICK] Für ganz Deutschland: Das Geld reicht für etwa 1.838 kleine Läden – oder etwa 153 Supermärkte.\n\n'
               'Und das ist mein langfristiger Traum. Zuerst kaufen wir gemeinsam ein. Wir wachsen gemeinsam. Und eines Tages können sich in jeder Stadt '
               'einige von uns zusammentun und einen großen, modernen afrikanischen Supermarkt eröffnen – der uns gehört. Kein Traum aus dem Nichts. '
               'Die Zahlen sagen: Das Geld ist schon da.\n\n'
               '(Fragt jemand nach einer Stadt, die nicht auf der Folie steht: „Schicken Sie mir nach dem Call Ihre Stadt, ich schicke Ihnen morgen die Zahlen.“)'),
    # 9
    dict(layout='numbers',
         eyebrow='Der Markt, den wir gewinnen wollen',
         title='Ein so großer Markt gehört organisierten Läden',
         items=[('2,30 Mrd. €', 'der ganze Markt heute, jedes Jahr', 'Lebensmittel und Körperpflege afrikanischer Staatsbürger · Eurostat'),
                ('459,5 Mio. €', 'gehen schon heute jedes Jahr in afrikanische Läden', 'unsere Schätzung: etwa 1 von 5 Euro'),
                ('3,0 Mrd. €', 'in 5 Jahren, wenn die Community weiter wächst', 'eine Hochrechnung, kein Versprechen'),
                ('23 Mio. €', 'im Jahr für unsere Läden – für jedes 1 % des Marktes, das wir gewinnen', '1 % von 2,30 Mrd. €')],
         band='Allein bekommt jeder Laden ein kleines Stück. Organisiert gewinnen wir den Markt – Jahr für Jahr.',
         notes='Lassen Sie es mich in einem Satz sagen: Worum geht es uns?\n\n'
               '[KLICK] Um den ganzen Markt: 2,3 Milliarden Euro. Jedes Jahr.\n\n'
               '[KLICK] Etwa jeder fünfte Euro geht schon heute in afrikanische Läden. Das sind rund 460 Millionen Euro im Jahr. '
               'Aber heute teilen sich das Hunderte von Läden, die jeder allein kämpfen.\n\n'
               '[KLICK] Und der Markt wächst. Wenn die Community so weiter wächst, sind es in fünf Jahren etwa 3 Milliarden Euro. '
               'Das ist eine Hochrechnung, kein Versprechen.\n\n'
               '[KLICK] Und jetzt hören Sie gut zu: Jedes einzelne Prozent dieses Marktes, das wir gemeinsam gewinnen, sind 23 Millionen Euro im Jahr – für unsere Läden. '
               'Nicht für eine Kette. Nicht für einen Zwischenhändler. Für uns.\n\n'
               '[KLICK] Aber seien wir klar: Wir können diesen Markt nur gewinnen und halten, wenn wir organisiert sind. '
               'Allein bekommt jeder von uns ein kleines Stück. Organisiert – gemeinsam einkaufen, gemeinsam gefunden werden, mit unserer eigenen Marke – gewinnen wir ihn Jahr für Jahr. '
               'Darum sind wir heute Abend hier.'),
    # 10
    dict(layout='steps',
         eyebrow='Unsere Richtung',
         title='Drei Schritte – jeder baut auf dem letzten auf',
         steps=[('Netzwerk', 'Verbinden und gesehen werden', ['Gemeinsam gefunden werden', 'Gemeinsam werben', 'Voneinander lernen']),
                ('Genossenschaft', 'Gemeinsam besitzen', ['Im Besitz der Mitglieder', 'Eine gemeinsame finanzielle Basis', 'Gemeinsam einkaufen, gemeinsam sparen']),
                ('Lager und eigene Marke', 'Gemeinsam wachsen', ['Gemeinsam importieren', 'Unsere eigenen AfroKauf-Produkte', 'Geliefert in unsere eigenen Läden'])],
         notes='Wie kommen wir dorthin? Schritt für Schritt. Nicht alles auf einmal.\n\n'
               '[KLICK] Schritt eins, ab heute Abend: das Netzwerk. Wir verbinden uns. Kunden finden uns gemeinsam. Wir werben gemeinsam. Wir lernen voneinander.\n\n'
               '[KLICK] Schritt zwei: die Genossenschaft. Wenn wir einander vertrauen, machen wir es offiziell. Ein Unternehmen, das seinen Mitgliedern gehört – wie EDEKA. '
               'Ein gemeinsamer Topf. Wir kaufen gemeinsam ein und sparen gemeinsam.\n\n'
               '[KLICK] Schritt drei: unser eigenes Lager und unsere eigene Marke. Wir importieren gemeinsam aus Afrika, wir lagern gemeinsam '
               'und verkaufen AfroKauf-Produkte in unseren eigenen Läden. Und die Marge bleibt bei uns, nicht beim Zwischenhändler.\n\n'
               'Jeder Schritt beginnt erst, wenn der vorige funktioniert. Kleiner Start, kleines Risiko.'),
    # 11
    dict(layout='overview',
         eyebrow='Was Sie als Mitglied bekommen',
         title='Acht Dinge, die Ihr Laden vom ersten Tag an bekommt',
         items=[('Gefunden werden', 'Ihre eigene Shop-Seite in 6 Sprachen', 'search'), ('Online verkaufen', 'Bestellungen per WhatsApp oder Click & Collect', 'cart'),
                ('Gemeinsam werben', 'Eine Stimme auf allen Plattformen, wöchentliche Live-Show', 'mega'), ('Shop Manager', 'Bestand, Nachbestellen, Ablaufdatum, Zahlen', 'chart'),
                ('Handy-App', 'Scannen, Wareneingang, Zählen – in Sekunden', 'phone'), ('Beratungsteam', 'Antworten in einfachen Worten, in Ihrer Sprache', 'talk'),
                ('Gemeinsam einkaufen', 'Bessere Preise, bessere Verträge', 'coins'), ('Lernen und wachsen', 'Seminare, Akademie, Nachfolge', 'book')],
         notes='Jetzt der Teil, auf den Sie gewartet haben: Was bekommen Sie konkret?\n\n'
               '[KLICK] Acht Dinge. Ich gehe sie jetzt kurz durch, und dann zeige ich Ihnen die echten Bildschirme.\n\n'
               'Ihre eigene Shop-Seite. Online verkaufen. Gemeinsam werben. Der Shop Manager. Die Handy-App. Ihr eigenes Beratungsteam. '
               'Gemeinsam einkaufen. Und gemeinsam lernen.\n\n'
               'Das meiste davon ist schon gebaut. Ich zeige es Ihnen.'),
    # 12
    dict(layout='shots',
         eyebrow='Gefunden werden · Online verkaufen',
         title='Kunden finden Ihren Laden – und bestellen bei Ihnen',
         bullets=[('Ihre Shop-Seite:', 'Adresse, Öffnungszeiten, Produkte, Karte und ein WhatsApp-Knopf.'),
                  ('Kunden suchen', 'nach Egusi, Kochbananen oder Flechthaar und sehen, wer jetzt in ihrer Nähe geöffnet hat.'),
                  ('Online verkaufen ohne Webshop:', 'Warenkorb, dann kommt die Bestellung per WhatsApp oder E-Mail zu Ihnen. Bezahlt und abgeholt wird im Laden.'),
                  ('Sechs Sprachen:', 'English, Deutsch, Français, Kiswahili, Amharisch, Tigrinya.')],
         shots=[('s01_07', 'phone', 'Suche'), ('s06_07', 'phone', 'Shop-Seite'), ('s07_06', 'phone', 'Produkt'), ('s07_09', 'phone', 'Warenkorb')],
         caption='Bildschirme mit Beispiel-Läden',
         notes='[KLICK] Das ist die AfroKauf-Website. Ein Kunde tippt ein, was er braucht – Egusi, Kochbananen, Flechthaar – und wählt die Stadt oder „in meiner Nähe“.\n\n'
               '[KLICK] Er sieht Ihre Shop-Seite. Ihre Adresse, Ihre Öffnungszeiten, Ihre Produkte, eine Karte und einen Knopf, um Ihnen eine WhatsApp zu schicken.\n\n'
               '[KLICK] Und er kann bestellen. Er legt Produkte in den Warenkorb, und die Bestellung kommt per WhatsApp oder E-Mail zu Ihnen. '
               'Bezahlt und abgeholt wird in Ihrem Laden. Kein Webshop. Keine Zahlungsgebühren. Keine neuen Kassenregeln.\n\n'
               'Und das alles in sechs Sprachen – auch Kiswahili, Amharisch und Tigrinya. Denn unsere Kunden kommen von überall.'),
    # 13
    dict(layout='shots',
         eyebrow='Gemeinsam werben',
         title='Einmal zeigen – jeder Laden wird gesehen',
         bullets=[('Eine Seite auf allen Plattformen:', 'Facebook, Instagram, TikTok, YouTube, LinkedIn und WhatsApp.'),
                  ('Eine wöchentliche Live-Show', 'im AfroKauf-Design: Interviews aus den Läden, Angebote, Fragen von Ladenbesitzern.'),
                  ('Eine wöchentliche Angebotsliste', 'auf der Website – jedes Angebot nennt seinen Laden.'),
                  ('Geteilte Kosten:', 'eine Marke, ein Design, eine Kampagne – ein Bruchteil dessen, was jeder Laden allein zahlt.')],
         shots=[('s05_08', 'desktop', 'Live-Show'), ('s10_10', 'phone', 'TikTok')],
         caption='Live-Show und Handy-Format, fertig zum Einsatz',
         notes='Werbung. Die meisten von uns haben keine Zeit dafür. Fotos, Posts, Anzeigen – nach einem 12-Stunden-Tag? Unmöglich.\n\n'
               '[KLICK] Also machen wir es gemeinsam. Eine AfroKauf-Seite auf jeder Plattform. Ein Post – und jeder Mitgliedsladen wird gesehen.\n\n'
               '[KLICK] Eine wöchentliche Live-Show, mit Interviews aus unseren Läden, den Angeboten der Woche und Ihren Fragen.\n\n'
               '[KLICK] Und der wichtigste Punkt: Wir teilen die Kosten. Eine Marke, ein Design, eine Kampagne. '
               'Allein kosten Sie ein gutes Logo, ein guter Flyer, ein gutes Video Hunderte von Euro. Gemeinsam kostet es jeden von uns einen Bruchteil.'),
    # 14
    dict(layout='shots',
         eyebrow='Mitgliederbonus · Shop Manager',
         title='Ihr ganzer Laden an einem Ort',
         bullets=[('Jedes Produkt', 'mit Barcode, Preisen, Lieferant und Regalplatz.'),
                  ('Jeden Morgen:', 'was nachbestellt werden muss, was bald abläuft, was sich nicht verkauft.'),
                  ('Ihre Zahlen:', 'Umsatz, Marge, Kosten, grober Gewinn – und Umsatz pro Regalmeter.'),
                  ('Keine Kasse:', 'Ihre Verkäufe kommen weiter aus Ihrer zertifizierten Kasse.')],
         shots=[('s11_04', 'desktop', 'Shop-Manager-Übersicht')],
         caption='Kostenloses Backoffice in Google Sheets (Beispiel-Laden)',
         notes='[KLICK] Das ist der AfroKauf Shop Manager. Jedes Produkt in einer Liste: Barcode, Preis, Lieferant, wo es in Ihrem Regal steht.\n\n'
               '[KLICK] Und jeden Morgen sagt er Ihnen drei Dinge: was Sie nachbestellen müssen, bevor es ausgeht, was bald abläuft, damit Sie es zuerst verkaufen, '
               'und was sich nicht verkauft, damit Ihr Geld nicht im Regal festsitzt.\n\n'
               '[KLICK] Und Ihre Zahlen: Umsatz, Marge, Kosten, Gewinn. Ein geretteter Karton Fisch, der sonst abgelaufen wäre – und der Monat ist bezahlt.'),
    # 15
    dict(layout='shots',
         eyebrow='Die Handy-App',
         title='Tägliche Arbeit in Minuten, auf dem Handy',
         bullets=[('Scannen oder tippen:', 'mit der Handykamera, einem Handscanner oder über den Namen.'),
                  ('Wareneingang:', 'Menge, Einkaufspreis und Mindesthaltbarkeit auf einem Bildschirm.'),
                  ('Zählen, Bruch, Rückgaben:', 'die App bucht die Differenz selbst.'),
                  ('„AfroKauf Shop“ für Android:', 'in Sekunden verbunden per QR-Code. iPhones nutzen die Web-App.')],
         shots=[('s12_04', 'phone', 'Scannen'), ('s12_07', 'phone', 'Wareneingang'), ('s12_10', 'phone', 'Gespeichert'), ('s13_07', 'phone', 'Verbinden')],
         caption='Bildschirme mit einem Beispiel-Laden',
         notes='[KLICK] Und das ist die Handy-App. Sie oder Ihr Personal scannen ein Produkt mit der Handykamera.\n\n'
               '[KLICK] Die Lieferung kommt: Sie tippen Menge, Preis und Mindesthaltbarkeit ein. Ein Bildschirm. Gespeichert.\n\n'
               '[KLICK] Regal zählen, kaputte Ware, Rückgaben – die App rechnet für Sie.\n\n'
               '[KLICK] Und für Android gibt es unsere eigene App, „AfroKauf Shop“. Sie scannen einen QR-Code, und Sie sind verbunden. '
               'Ich habe das selbst gebaut, weil ich in großen Lagern mit solchen Systemen gearbeitet habe, und ich habe mir gesagt: Unsere Läden verdienen dieselben Werkzeuge.'),
    # 16
    dict(layout='advice',
         eyebrow='Ihr eigenes Beratungsteam',
         title='Große Ketten haben Berater. Unsere Mitglieder haben AfroKauf.',
         cards=[('Eine Frage jeden Monat', 'Preise, Produkte, Bestand, Ihre Ladenfläche, Werbung oder Finanzierung – im Tarif Premium + Beratung.', 'talk'),
                ('Ein Marktbericht jeden Monat', 'Eine Seite: Ihre Kunden, Lebensmittelpreise, Ware aus Afrika, Heimatwährungen – und drei Dinge zu tun.', 'note'),
                ('Vergleich mit dem Netzwerk', 'Margen und beste Warengruppen der Läden, die Daten teilen – erst ab 5 Läden gezeigt.', 'chart'),
                ('Steuer und Recht: zugelassene Partner', 'Wir verbinden Sie mit Steuerberatern und Anwälten, die kleine Läden kennen. Steuer- oder Rechtsberatung geben wir selbst nicht.', 'shield')],
         shot='md-report-c', shot_caption='Monatlicher Marktbericht',
         notes='Jetzt etwas, das die großen Ketten haben und wir nie hatten: Berater.\n\n'
               '[KLICK] Mit dem Beratungstarif können Sie jeden Monat eine Frage stellen. Preise, Produkte, Bestand, Ihre Ladenfläche, Werbung, Finanzierung. '
               'Und Sie bekommen eine Antwort in einfachen Worten, in Ihrer Sprache.\n\n'
               '[KLICK] Und jedes Premium-Mitglied bekommt jeden Monat einen einseitigen Marktbericht: Ihre Kunden, Lebensmittelpreise, Ware aus Afrika, Heimatwährungen – und drei Dinge, die Sie diesen Monat tun sollten.\n\n'
               '[KLICK] Sie können Ihren Laden mit dem Netzwerk vergleichen. Anonym – wir zeigen Zahlen erst, wenn mindestens fünf Läden Daten teilen.\n\n'
               '[KLICK] Und bei Steuer- und Rechtsfragen verbinden wir Sie mit zugelassenen Steuerberatern und Anwälten. Wir spielen nicht Anwalt.\n\n'
               'Ich nutze dieselben Methoden wie die großen Beratungen: echte Daten, Vergleiche, klare Berichte. Der Unterschied: Ich kenne unsere Läden.'),
    # 17
    dict(layout='shots',
         eyebrow='Gemeinsam einkaufen',
         title='Gleiches Produkt, verschiedene Preise – das ist unsere Ersparnis',
         bullets=[('Wer:', '3 bis 5 Läden in einer Stadt fangen gemeinsam an.'),
                  ('Was:', 'die Produkte mit der größten Ersparnis, zum Beispiel Gari, Palmöl, Malta.'),
                  ('Wie:', 'AfroKauf verhandelt; jeder Laden bestellt und bezahlt den Lieferanten direkt.'),
                  ('Bessere Verträge:', 'Energie, Versicherung, Kartenterminals und Transport – für alle Mitglieder auf einmal verhandelt.'),
                  ('Unsere Regel:', 'Wir teilen Einkauf und Werbung – nie Verkaufspreise. Ihre Preise bleiben Ihre Entscheidung.')],
         shots=[('s15_06', 'desktop', 'AfroKauf Hub: ein Produkt, Preise im Vergleich')],
         caption='Der Hub vergleicht Einkaufspreise der Läden (Beispieldaten)',
         notes='[KLICK] Gemeinsam einkaufen fängt klein an: drei bis fünf Läden in einer Stadt.\n\n'
               '[KLICK] Wir beginnen mit den Produkten, bei denen die Ersparnis am größten ist. Gari. Palmöl. Malta. Der Hub zeigt uns: gleiches Produkt, verschiedene Preise.\n\n'
               '[KLICK] AfroKauf verhandelt. Jeder Laden bestellt und bezahlt den Lieferanten weiter direkt. Niemand verwaltet Ihr Geld.\n\n'
               '[KLICK] Und nicht nur Ware: Energie, Versicherung, Kartenterminals, Transport. Eine Verhandlung für alle Mitglieder.\n\n'
               '[KLICK] Und eine Regel, die wir nie brechen: Wir teilen Einkauf und Werbung. Nie Verkaufspreise. Ihre Preise bleiben Ihre Entscheidung. '
               'Das ist fair, und das ist auch Gesetz.'),
    # 18
    dict(layout='cards', cols=3,
         eyebrow='Aus meiner Erfahrung für Ihren Laden',
         title='Mehr Hilfe für jeden Mitgliedsladen',
         cards=[('Ladenflächen-Check', 'Wo Ihre Produkte stehen, Umsatz pro Regalmeter, was umziehen sollte – so wie große Händler ihre Flächen planen.', 'shop'),
                ('Lieferanten- und Import-Check', 'Qualität, Lieferscheine, beschädigte Ware – und eine Checkliste für deutsche Lebensmitteletiketten.', 'check'),
                ('Fit für Bank und Förderung', 'Ein einfacher Businessplan und Hilfe bei Unterlagen für Mikrokredit oder Bank.', 'coins'),
                ('Wo der nächste Laden hinpasst', 'Stadtberichte: Größe der Community, Markt und wie viele Läden ein Ort tragen kann.', 'compass'),
                ('Leitfaden Personal und Mindestlohn', 'Arbeitszeiten, aktueller Mindestlohn, einfache Regeln – mit Anwälten für den rechtlichen Teil.', 'people'),
                ('Leitfaden Haare', 'Was sich verkauft, Importpreise und Margen in einer unserer stärksten Warengruppen.', 'star')],
         notes='Und jetzt möchte ich ergänzen, was ich persönlich mitbringe – aus meiner eigenen Arbeit.\n\n'
               '[KLICK] Ich habe bei Wayfair in der Logistik und im Lager gearbeitet, und als Qualitätsauditor. Darum kann ich Ihre Ladenfläche so ansehen, '
               'wie große Händler es tun: was wo steht, was pro Meter verkauft wird, was umziehen sollte.\n\n'
               '[KLICK] Als Qualitätsauditor habe ich Lieferanten und Lieferungen geprüft. Ich kann Ihnen helfen, Ihre zu prüfen – und die deutschen Lebensmitteletiketten.\n\n'
               '[KLICK] Ich habe Finanzen an einer genossenschaftlichen Hochschule studiert. Darum kann ich Ihnen helfen, einen Businessplan und die Unterlagen für eine Bank oder einen Mikrokredit vorzubereiten.\n\n'
               '[KLICK] Mit unseren Marktdaten kann ich Ihnen sagen, wo ein nächster Laden Sinn ergibt.\n\n'
               '[KLICK] Ich habe Arbeitspolitik studiert. Darum kann ich Ihnen einen einfachen Leitfaden für Personal und Mindestlohn geben – und für den rechtlichen Teil einen Anwalt.\n\n'
               '[KLICK] Und einen Leitfaden für Haare – eine unserer stärksten Warengruppen.\n\n'
               'Der erste Blick ist im Beratungstarif enthalten; größere Aufträge gibt es zu fairen Mitgliederpreisen. '
               'Ich möchte der Community zurückgeben, was ich gelernt habe. Darum mache ich das.'),
    # 19
    dict(layout='cards', dark=True,
         eyebrow='Unsere Kultur teilen',
         title='Unser Essen gehört auf mehr deutsche Tische',
         cards=[('Weihnachtsmärkte und Feste', 'Diesen Winter standen mehr afrikanische Restaurants auf Weihnachtsmärkten. Gemeinsam können wir in jeder Stadt einen AfroKauf-Stand haben – mit geteilten Kosten.', 'globe'),
                ('Markttage und Events', 'Food-Days, Verkostungen und Feste, die allen Mitgliedsläden und Restaurants neue Kunden bringen.', 'people'),
                ('Rezepte, die reisen', 'Jollof, Suya, Egusi, Puff-Puff: Wir zeigen den Deutschen, wie man mit unseren Produkten kocht – und sie kommen wieder.', 'heart')],
         notes='Noch etwas, das mir am Herzen liegt.\n\n'
               '[KLICK] Diesen Winter haben wir mehr afrikanische Restaurants auf deutschen Weihnachtsmärkten gesehen. Die Leute stehen Schlange für Jollof und Suya. '
               'Stellen Sie sich einen AfroKauf-Stand in jeder Stadt vor – mehrere Läden und Restaurants zusammen, die Kosten geteilt.\n\n'
               '[KLICK] Markttage, Verkostungen, Feste – Events, die uns allen auf einmal neue Kunden bringen.\n\n'
               '[KLICK] Und Rezepte. Wenn eine deutsche Familie lernt, Egusi oder Jollof zu kochen – wo kauft sie die Zutaten? In unseren Läden. '
               'Unsere Kultur zu teilen ist nicht nur schön. Es ist auch gutes Geschäft.'),
    # 20
    dict(layout='yours',
         eyebrow='Was Ihnen bleibt',
         title='Ihr Laden bleibt Ihr Laden',
         shopname='Ihr Shopname', city='Ihre Stadt', member_of='Mitglied im',
         bullets=[('Ihr Name und Ihr Schild.', 'Die Kunden kommen weiter zu Ihnen – das Netzwerk fügt nur „Mitglied im“ hinzu.'),
                  ('Ihre Preise.', 'Sie entscheiden Ihre Verkaufspreise. Wir sprechen nie Preise zwischen Läden ab.'),
                  ('Ihre Kunden.', 'Sie bleiben Ihre. Das Netzwerk bringt Ihnen mehr.'),
                  ('Ihr Geld und Ihre Bücher.', 'Ihre Zahlen gehören Ihnen und werden nur geteilt, wenn Sie zustimmen.'),
                  ('Ihre Entscheidung.', 'Sie wählen, wobei Sie mitmachen, und Sie können nach klaren Regeln austreten.')],
         notes='Ich weiß, was einige von Ihnen jetzt denken: „Murdock, verliere ich meinen Laden? Entscheidet jemand anderes für mich?“ Nein.\n\n'
               '[KLICK] Ihr Name bleibt an Ihrer Tür. Wir fügen nur ein kleines Schild hinzu: Mitglied im AfroKauf Verbund.\n\n'
               '[KLICK] Ihre Preise, Ihre Kunden, Ihr Geld, Ihre Bücher – sie bleiben Ihre. Niemand sieht Ihre Zahlen, wenn Sie nicht Ja sagen.\n\n'
               'Und Sie wählen, wobei Sie mitmachen. Und Sie können nach klaren Regeln austreten. Genau wie bei EDEKA: Sie bleiben der Inhaber.'),
    # 21
    dict(layout='cards', cols=3,
         eyebrow='Vertrauen mit System',
         title='Faire Regeln, bevor Geld fließt',
         cards=[('Ein Mitglied, eine Stimme', 'Großer oder kleiner Laden – jedes Mitglied hat dieselbe Stimme.', 'vote'),
                ('Erst die Regeln', 'Wir schreiben und unterschreiben die Regeln gemeinsam, bevor Geld fließt.', 'pen'),
                ('Offene Bücher', 'Jedes Mitglied kann die Konten einsehen. Eine amtliche Prüfung kontrolliert sie.', 'note'),
                ('Ein neutraler Vermittler', 'Für Streit benennen wir vorher eine neutrale Person.', 'talk'),
                ('Ihre Daten bleiben Ihre', 'Teilen ist aus, bis Sie es einschalten. Nie Kundendaten.', 'shield'),
                ('Fairer Austritt', 'Klare Regeln für den Austritt: wie und wann Sie Ihren Anteil zurückbekommen.', 'repeat')],
         notes='Wir alle kennen Geschichten von Gruppen, die gut angefangen haben und im Streit endeten. Ums Geld. Ums Vertrauen. Darum machen wir es anders.\n\n'
               '[KLICK] Ein Mitglied, eine Stimme. Großer oder kleiner Laden – dieselbe Stimme.\n\n'
               '[KLICK] Erst die Regeln. Wir schreiben und unterschreiben die Regeln gemeinsam, bevor ein einziger Euro fließt.\n\n'
               '[KLICK] Offene Bücher. Jedes Mitglied kann die Konten sehen.\n\n'
               '[KLICK] Ein neutraler Vermittler – ausgewählt, bevor irgendein Streit beginnt.\n\n'
               '[KLICK] Ihre Daten bleiben Ihre. Teilen ist aus, bis Sie es einschalten.\n\n'
               '[KLICK] Und ein fairer Austritt. Vertrauen ist kein Gefühl. Vertrauen ist ein System. Wir bauen es in die Regeln ein.'),
    # 22
    dict(layout='founder',
         eyebrow='Wer hinter AfroKauf steht',
         title='Murdock Emisembe – Gründer',
         subtitle='In Kenia geboren, lebt und arbeitet in Deutschland',
         points=[('Von innen im großen Handel', 'Bei Wayfair in Deutschland gearbeitet – vom Lager bis zur Qualitätskontrolle. Von innen gesehen, wie die Großen einkaufen, lagern und Ware prüfen.'),
                 ('Qualität und klare Abläufe', 'Lieferanten, Lieferungen und Abläufe geprüft – und so aufgeschrieben, dass jeder sie befolgen kann.'),
                 ('Genossenschaft schon gegründet', 'Gründer und Vorsitzender der ersten Spar- und Kreditgenossenschaft für Studierende (SACCO) in Ost- und Zentralafrika – im Finanzstudium in Kenia.'),
                 ('Baut die Werkzeuge selbst', 'Website, Shop-Seiten, Shop Manager und App, die Sie heute gesehen haben, sind seine eigene Arbeit.')],
         quote='„Ich kenne unsere Community, und ich weiß, wie deutscher Handel und Lager funktionieren. Ich will, dass unsere Läden ihre Zukunft besitzen – und nicht das letzte Glied in der Kette eines anderen sind.“',
         notes='Einige von Ihnen kennen mich. Für alle anderen: Lassen Sie mich sagen, wer hier um Ihr Vertrauen bittet.\n\n'
               '[KLICK] Ich bin in Kenia geboren und lebe und arbeite hier in Deutschland. Ich habe bei Wayfair gearbeitet, einem der großen Online-Händler – vom Lager bis zur Qualitätskontrolle. '
               'Ich habe von innen gesehen, wie die Großen einkaufen, lagern und ihre Ware prüfen – und ich will, dass unsere Läden dieselbe Stärke haben. '
               'Und das ist nicht meine erste Genossenschaft. Als ich an der genossenschaftlichen Hochschule in Kenia Finanzen studiert habe, habe ich die erste Spar- und Kreditgenossenschaft für Studierende (SACCO) in Ost- und Zentralafrika gegründet und war ihr Vorsitzender. '
               'Ich weiß also, wie man eine Gruppe aus dem Nichts startet und die Mitglieder zusammenhält. Später habe ich hier in Deutschland meinen Master in Arbeitspolitik gemacht. '
               'Und jedes Werkzeug, das ich Ihnen heute gezeigt habe, habe ich selbst gebaut.\n\n'
               '[KLICK] (Das Zitat langsam lesen.) Ich kenne unsere Community. Und ich weiß, wie der deutsche Handel funktioniert. '
               'Ich will, dass unsere Läden ihre Zukunft besitzen – und nicht das letzte Glied in der Kette eines anderen sind.'),
    # warum das funktioniert
    dict(layout='cards', cols=3,
         eyebrow='Warum das funktioniert',
         title='Warum das klappt – und warum ich es führen kann',
         cards=[('Ein bewährtes Modell', 'EDEKA und REWE haben genauso angefangen: kleine Kaufleute, die gemeinsam einkauften und ihre Gruppe gemeinsam besaßen.', 'houses'),
                ('Das Geld ist schon da', '2,30 Mrd. € im Jahr, +5,5 % jedes Jahr. Wir müssen keinen Markt schaffen – nur ihn organisieren.', 'coins'),
                ('Die Werkzeuge laufen schon', 'Website, Shop-Seiten, Shop Manager, Handy-App und Marktdaten sind gebaut und laufen – keine Ideen auf Folien.', 'phone'),
                ('Fähigkeiten, die passen', 'Lager und Logistik für den gemeinsamen Einkauf, Qualitätsaudits für Lieferanten, Finanzen für die Genossenschaft, Arbeitspolitik für faire Regeln.', 'star'),
                ('Kleiner Start, kleines Risiko', 'Kostenlos beitreten. Schritt für Schritt. Jeder Schritt beginnt erst, wenn der vorige funktioniert.', 'stairs'),
                ('Vertrauen in den Regeln', 'Ein Mitglied, eine Stimme. Offene Bücher. Sie bleiben Inhaber Ihres Ladens.', 'shield')],
         notes='Jetzt fragen Sie vielleicht: Warum soll das funktionieren? Viele Gruppen haben es versucht. Ich gebe Ihnen sechs ehrliche Gründe.\n\n'
               '[KLICK] Erstens: Das Modell ist bewährt. EDEKA und REWE haben genauso angefangen. Kleine Kaufleute, die gemeinsam einkauften und ihre Gruppe gemeinsam besaßen. Wir erfinden nichts.\n\n'
               '[KLICK] Zweitens: Das Geld ist schon da. 2,3 Milliarden Euro im Jahr, und es wächst jedes Jahr. Wir müssen keinen Markt schaffen. Wir müssen ihn nur organisieren.\n\n'
               '[KLICK] Drittens: Die Werkzeuge laufen schon. Sie haben sie heute gesehen. Website, Shop-Seiten, Shop Manager, App, Marktdaten. Das sind keine Ideen auf Folien. Sie sind gebaut und laufen.\n\n'
               '[KLICK] Viertens: Die Fähigkeiten passen zur Aufgabe. Gemeinsam einkaufen und Bestand – das ist Lager und Logistik, meine Arbeit bei Wayfair. Lieferanten prüfen – das ist Qualitätskontrolle, meine tägliche Arbeit. '
               'Eine Genossenschaft aufbauen und mit Banken sprechen – das ist Finanzen, und ich habe es schon einmal gemacht: Als Student habe ich die erste Spar- und Kreditgenossenschaft für Studierende in Ost- und Zentralafrika gegründet. Faire Regeln und Personal – das ist Arbeitspolitik, mein Master. '
               'Hinter jedem Teil dieses Plans steht eine Fähigkeit.\n\n'
               '[KLICK] Fünftens: kleiner Start, kleines Risiko. Der Beitritt ist kostenlos. Wir gehen Schritt für Schritt, und der nächste Schritt beginnt erst, wenn der vorige funktioniert.\n\n'
               '[KLICK] Sechstens: Vertrauen steckt in den Regeln. Ein Mitglied, eine Stimme. Offene Bücher. Sie bleiben der Inhaber. '
               'Wer sich nicht vorbereitet, bereitet sein Scheitern vor – also haben wir uns vorbereitet. Darum glaube ich, dass das funktioniert.'),
    # 23
    dict(layout='price',
         eyebrow='Was es kostet',
         title='Kostenlos beitreten. Nur für mehr bezahlen.',
         plans=[('Basis', 'Kostenlos', ['Ihre Shop-Seite', 'Bestellungen per WhatsApp', 'Mitgliedersiegel', 'WhatsApp-Community und Live-Show']),
                ('Premium', '19 € im Monat', ['Alles aus Basis', 'Shop Manager und Handy-App', 'Monatlicher Marktbericht', 'Oben in der Suche, Auftritt in der Show']),
                ('Premium + Beratung', '49 € im Monat', ['Alles aus Premium', 'Eine Frage jeden Monat', 'Ein Ladenflächen-Check im Jahr', 'Mitgliederpreise für größere Aufträge'])],
         band='Gründungsmitglieder: halber Preis in den ersten 12 Monaten – 9,50 € und 24,50 € im Monat.',
         note='19 € im Monat sind etwa 63 Cent am Tag: ein geretteter Karton Fisch oder drei neue Kunden, und es hat sich bezahlt. '
              'Eine Betriebsausgabe für Ihren Laden. Seminare ab 29 €, Mitglieder zahlen weniger.',
         notes='Jetzt zum Geld. Ich sage es ganz klar.\n\n'
               '[KLICK] Der Beitritt ist kostenlos. Ihre Shop-Seite, Bestellungen per WhatsApp, das Mitgliedersiegel, die Community – kostenlos. Für immer.\n\n'
               '[KLICK] Premium kostet 19 Euro im Monat: der Shop Manager, die Handy-App, der monatliche Marktbericht und mehr Sichtbarkeit. '
               '19 Euro sind 63 Cent am Tag. Weniger als eine Malta. Ein geretteter Karton Fisch oder drei neue Kunden im Monat – und es hat sich bezahlt.\n\n'
               '[KLICK] Premium plus Beratung kostet 49 Euro im Monat. Das ist, wenn Sie mich und das Team für Ihren Laden wollen: '
               'eine Frage jeden Monat, ein Ladenflächen-Check im Jahr und Mitgliederpreise für größere Aufträge, wie einen Businessplan für die Bank. '
               'Ehrliche Beratung braucht Zeit, darum hat sie ihren eigenen Preis. Und es ist immer noch weniger als eine Stunde bei einem Berater.\n\n'
               '[KLICK] Und für die Gründungsmitglieder, die jetzt beitreten: halber Preis in den ersten zwölf Monaten. 9 Euro 50 oder 24 Euro 50.\n\n'
               'Für Ihren Laden ist es eine Betriebsausgabe. Und wenn es sich für Sie nicht lohnt, hören Sie auf. Ganz einfach.'),
    # 24
    dict(layout='motto',
         eyebrow='Warum jetzt',
         motto='Wenn du schnell gehen willst, geh allein. Wenn du weit gehen willst, geh mit anderen.',
         origin='Afrikanisches Sprichwort',
         cards=[('Die ersten Schritte sind gemacht', 'Website, Shop-Seiten, Shop Manager, App und Marktdaten gibt es schon heute.'),
                ('Die Gründer gestalten die Regeln', 'Wer zuerst beitritt, schreibt die Regeln für alle, die danach kommen.')],
         notes='(Hier langsamer werden. Das ist das Herz des Vortrags.)\n\n'
               '[KLICK] Unsere Großeltern haben uns diese Weisheit geschenkt: Wenn du schnell gehen willst, geh allein. Wenn du weit gehen willst, geh mit anderen. (Pause.)\n\n'
               'Wir haben alle versucht, allein zu gehen. Wir wissen, wie weit man damit kommt.\n\n'
               '[KLICK] Warum jetzt? Weil die ersten Schritte gemacht sind. Alles, was ich Ihnen heute gezeigt habe, gibt es schon.\n\n'
               '[KLICK] Und weil die Menschen, die zuerst beitreten, die Regeln für alle schreiben, die danach kommen. '
               'In zehn Jahren, wenn es in Ihrer Stadt einen AfroKauf-Supermarkt gibt, können Sie sagen: Ich war vom ersten Tag an dabei.'),
    # 25
    dict(layout='ladder',
         eyebrow='Wählen Sie Ihre Stufe',
         title='Fangen Sie dort an, wo Sie sich wohlfühlen',
         levels=[('Zuhören', 'Treten Sie der AfroKauf-WhatsApp-Community bei und schauen Sie die Live-Show. Ohne Verpflichtung.'),
                 ('Gefunden werden', 'Holen Sie sich Ihre kostenlose Shop-Seite: Öffnungszeiten, Produkte, Fotos.'),
                 ('Mitreden', 'Kommen Sie zum Treffen des Gründungskreises – mit Ihren drei größten Problemen.'),
                 ('Mit uns testen', 'Seien Sie einer der ersten Pilotläden: einfache Werkzeuge und der erste gemeinsame Einkauf.'),
                 ('Regeln gestalten', 'Machen Sie in einer Arbeitsgruppe mit: Einkauf, eigene Marke oder die Regeln der Genossenschaft.')],
         footer='Jede Stufe ist freiwillig. Sie entscheiden, wie weit Sie gehen – und wann.',
         notes='Was können Sie also tun? Sie wählen Ihre eigene Stufe.\n\n'
               '[KLICK] Stufe eins: einfach zuhören. Treten Sie unserer WhatsApp-Community bei, schauen Sie die Live-Show.\n\n'
               '[KLICK] Stufe zwei: Holen Sie sich Ihre kostenlose Shop-Seite.\n\n'
               '[KLICK] Stufe drei: Kommen Sie zum Treffen des Gründungskreises, mit Ihren drei größten Problemen.\n\n'
               '[KLICK] Stufe vier: Seien Sie einer der ersten Pilotläden.\n\n'
               '[KLICK] Stufe fünf: Helfen Sie, die Regeln zu schreiben.\n\n'
               'Jede Stufe ist freiwillig. Wo möchten Sie anfangen? (Bitten, die Zahl in den Chat zu schreiben.)'),
    # 26
    dict(layout='ask',
         eyebrow='Ihre Einladung',
         title='Treten Sie heute dem Gründungskreis bei',
         cards=[('Schreiben Sie JA in den Chat', 'Oder antworten Sie JA auf meine E-Mail oder WhatsApp. Ich rufe diese Woche jeden Laden persönlich an.', 'talk'),
                ('Ihre kostenlose Shop-Seite', 'Code scannen und in 5 Minuten anmelden: Öffnungszeiten, Produkte, drei Fotos.', 'shop'),
                ('Treffen des Gründungskreises', 'Januar 2027: Die ersten Läden treffen sich, legen die Prioritäten fest und beginnen mit den Regeln.', 'people')],
         qr='Ihr Anmelde-QR-Code hier',
         contact='Murdock Emisembe · [Telefon / WhatsApp] · [E-Mail]',
         notes='Hier ist also meine Einladung.\n\n'
               '[KLICK] Schreiben Sie jetzt JA in den Chat. Oder antworten Sie morgen JA auf meine E-Mail oder WhatsApp. Ich rufe diese Woche jeden einzelnen Laden persönlich an.\n\n'
               '[KLICK] Scannen Sie diesen Code und holen Sie sich Ihre kostenlose Shop-Seite. Fünf Minuten.\n\n'
               '[KLICK] Und im Januar treffen sich die ersten Läden als Gründungskreis. Wir legen gemeinsam die Prioritäten fest und beginnen, die Regeln zu schreiben.\n\n'
               'Ein letztes Bild.'),
    # Schlusskreis
    dict(layout='circle',
         title='Dieser Kreis ist ohne Sie nicht vollständig',
         lead='21 kleine Läden in Berlin haben EDEKA gegründet. Heute Abend starten wir AfroKauf – gemeinsam.',
         empty='Ihr Laden',
         notes='[KLICK] Erinnern Sie sich an diesen Kreis vom Anfang? Läden, verbunden – und in der Mitte unser gemeinsamer Name.\n\n'
               '[KLICK] Aber schauen Sie: Einige Plätze sind noch leer. Einer davon ist für Ihren Laden. '
               'Ich kann das nicht allein. Niemand kann das. Es funktioniert nur, wenn jeder von uns dabei ist. Dieser Kreis ist ohne Sie nicht vollständig.\n\n'
               '21 kleine Läden in Berlin haben EDEKA gegründet. Heute Abend gründen wir AfroKauf. Danke. Asante sana. Merci. Thank you.\n\n'
               '(Jetzt die Fragen öffnen: „Schauen wir uns Ihre Fragen an.“ Alle beantworten. Nach dem Call: Aufzeichnung, Folien und Anmeldelink schicken.)'),
]


# ------------------------------------------------------------------ Video-Fassung (Google Präsentationen „In Video umwandeln“)
# Die Stimme liest die Notizen. Jeder [KLICK] wird eine eigene Folie; Regieanweisungen in (Klammern) entfernt der Builder.
# Hier: Sätze, die nur live passen (Chat, Fragerunde, „heute Abend“), bekommen Video-Wortlaut. Schlüssel = Foliennummer.
VIDEO_NAME = 'AfroKauf Launch Video (Deutsch)'
VIDEO_WORDS = [('heute Abend', 'heute'), ('Heute Abend', 'Heute')]
VIDEO = {
    1: dict(notes='Hallo zusammen. Herzlich willkommen. Karibu. Bienvenue. Welcome.\n\n'
                  'Danke, dass Sie sich die Zeit für dieses Video nehmen. Ich weiß, wie hart Sie arbeiten. Sechs Tage die Woche, manchmal sieben. '
                  'Dass Sie zuschauen, sagt mir schon etwas: Auch Sie spüren, dass sich etwas ändern muss.\n\n'
                  '[KLICK] Schauen Sie auf dieses Bild. Jeder Kreis ist ein Laden. Allein ist jeder klein. Verbunden werden sie zu etwas, das niemand übersehen kann. '
                  'Und schauen Sie in die Mitte: nicht eine Person – unser gemeinsamer Name. Das gehört uns allen.\n\n'
                  'Mein Name ist Murdock Emisembe. In den nächsten Minuten zeige ich Ihnen einen Plan. Am Ende sage ich Ihnen, wie Sie mich erreichen.'),
    2: dict(title='Das ist kein Verkaufsgespräch. Es ist eine Einladung.',
            cards=[('Sagen Sie uns, wo Sie sind', 'Schreiben Sie Ihre Stadt in die Kommentare oder per WhatsApp. Ich schicke Ihnen die Zahlen für Ihre Stadt.', 'globe'),
                   ('Fragen Sie alles', 'Schicken Sie mir Ihre Fragen per WhatsApp oder E-Mail. Ich beantworte jede einzelne.', 'talk'),
                   ('Entscheiden Sie selbst', 'Niemand muss etwas unterschreiben. Zuhören, nachdenken und den eigenen Schritt wählen.', 'heart')],
            notes='Bevor wir anfangen, drei kleine Dinge.\n\n'
                  '[KLICK] Erstens: Sagen Sie mir, wo Sie sind. Schreiben Sie Ihre Stadt in die Kommentare oder schicken Sie sie mir per WhatsApp. '
                  'Später in diesem Video zeige ich Ihnen echte Zahlen für die großen Städte – und für Ihre Stadt schicke ich Ihnen die Zahlen selbst.\n\n'
                  '[KLICK] Zweitens: Fragen. Schicken Sie sie mir per WhatsApp oder E-Mail, wann immer sie kommen. Ich beantworte jede einzelne.\n\n'
                  '[KLICK] Drittens, und das ist wichtig: Niemand muss etwas unterschreiben. Das ist kein Verkaufsgespräch. Es ist eine Einladung. '
                  'Sie hören zu, Sie denken nach, und Sie wählen Ihren eigenen Schritt.'),
    27: dict(cards=[('Antworten Sie mit JA', 'In den Kommentaren, per E-Mail oder WhatsApp. Ich rufe jeden Laden, der Ja sagt, persönlich an.', 'talk'),
                    ('Ihre kostenlose Shop-Seite', 'Code scannen und in 5 Minuten anmelden: Öffnungszeiten, Produkte, drei Fotos.', 'shop'),
                    ('Treffen des Gründungskreises', 'Januar 2027: Die ersten Läden treffen sich, legen die Prioritäten fest und beginnen mit den Regeln.', 'people')],
             notes='Hier ist also meine Einladung.\n\n'
                   '[KLICK] Antworten Sie mit JA – in den Kommentaren, auf meine E-Mail oder per WhatsApp. Ich rufe jeden Laden, der Ja sagt, persönlich an.\n\n'
                   '[KLICK] Scannen Sie diesen Code und holen Sie sich Ihre kostenlose Shop-Seite. Fünf Minuten.\n\n'
                   '[KLICK] Und im Januar treffen sich die ersten Läden als Gründungskreis. Wir legen gemeinsam die Prioritäten fest und beginnen, die Regeln zu schreiben.\n\n'
                   'Ein letztes Bild.'),
    28: dict(notes='[KLICK] Erinnern Sie sich an diesen Kreis vom Anfang? Läden, verbunden – und in der Mitte unser gemeinsamer Name.\n\n'
                   '[KLICK] Aber schauen Sie: Einige Plätze sind noch leer. Einer davon ist für Ihren Laden. '
                   'Ich kann das nicht allein. Niemand kann das. Es funktioniert nur, wenn jeder von uns dabei ist. Dieser Kreis ist ohne Sie nicht vollständig.\n\n'
                   '21 kleine Läden in Berlin haben EDEKA gegründet. Heute gründen wir AfroKauf. '
                   'Schicken Sie mir Ihre Fragen und Ihr JA per WhatsApp oder E-Mail – ich beantworte jede Nachricht. '
                   'Danke. Asante sana. Merci. Thank you.'),
}
