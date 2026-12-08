"""Text for the AfroKauf Unity Principles deck and charter (en / de / fr).
Used by build_unity_deck_pptx.py (slides + speaker notes) and build_unity_charter_docx.py (the principles document).
Speaker notes: [CLICK] marks the moment to click, so the next part of the slide appears."""

NAMES = {'en': ('English', 'Our Unity Principles'), 'de': ('Deutsch', 'Unsere Einheitsprinzipien'),
         'fr': ('Français', 'Nos principes d’unité')}

UI = {
    'en': dict(principle='Principle', of='of', meaning='What it means', why='Why it matters to us', real='How we make it real',
               daily='In daily life', saying='Our saying', footer='AfroKauf Verbund', click='CLICK'),
    'de': dict(principle='Prinzip', of='von', meaning='Was es bedeutet', why='Warum es uns wichtig ist', real='So machen wir es wahr',
               daily='Im Alltag', saying='Unser Leitsatz', footer='AfroKauf Verbund', click='KLICK'),
    'fr': dict(principle='Principe', of='sur', meaning='Ce que cela veut dire', why='Pourquoi c’est important pour nous',
               real='Comment nous le rendons réel', daily='Au quotidien', saying='Notre devise', footer='AfroKauf Verbund', click='CLIC'),
}

# ------------------------------------------------------------------ the ten principles
# icon names are drawn in build_unity_deck_pptx.py (ICONS)
PRINCIPLES = [
    dict(icon='shop',
         en=dict(name='Owners stay owners', short='Your shop stays yours – always.',
                 meaning='Joining AfroKauf never costs you your shop, your name or your customers. You decide your prices, products and opening hours. You can leave at any time and take your data with you.',
                 why='Many owners fear that a group will take over what they built with years of hard work. A network only grows when joining feels safe. Free people work together; trapped people leave.',
                 daily='A member wants to stop after six months. She gets all her product and sales data as a file, and nobody makes it hard for her. She is welcome back at any time.',
                 real=['Membership is voluntary and can end at any time', 'Your data goes with you when you leave', 'No contracts that lock you in'],
                 quote='We build together – but every shop keeps its own key.', trans='', origin='Our saying',
                 talk='AfroKauf is a network of independent shops, not a chain. We add strength; we do not take control.',
                 question='What would you need to see to feel safe joining?'),
         de=dict(name='Inhaber bleiben Inhaber', short='Ihr Laden bleibt Ihr Laden – immer.',
                 meaning='Wer bei AfroKauf mitmacht, verliert nie seinen Laden, seinen Namen oder seine Kunden. Sie bestimmen Preise, Sortiment und Öffnungszeiten. Sie können jederzeit gehen und Ihre Daten mitnehmen.',
                 why='Viele Inhaber fürchten, dass eine Gruppe übernimmt, was sie in Jahren harter Arbeit aufgebaut haben. Ein Netzwerk wächst nur, wenn sich das Mitmachen sicher anfühlt. Freie Menschen arbeiten zusammen; Gefangene gehen.',
                 daily='Ein Mitglied möchte nach sechs Monaten aufhören. Sie bekommt alle ihre Produkt- und Verkaufsdaten als Datei, und niemand macht es ihr schwer. Sie ist jederzeit wieder willkommen.',
                 real=['Mitgliedschaft ist freiwillig und jederzeit kündbar', 'Ihre Daten gehen mit Ihnen, wenn Sie gehen', 'Keine Verträge, die Sie festhalten'],
                 quote='Wir bauen gemeinsam – aber jeder Laden behält seinen eigenen Schlüssel.', trans='', origin='Unser Leitsatz',
                 talk='AfroKauf ist ein Netzwerk selbstständiger Läden, keine Kette. Wir geben Stärke dazu; wir nehmen keine Kontrolle weg.',
                 question='Was müssten Sie sehen, um sich beim Mitmachen sicher zu fühlen?'),
         fr=dict(name='Les propriétaires restent propriétaires', short='Votre boutique reste la vôtre – toujours.',
                 meaning='Rejoindre AfroKauf ne vous coûte jamais votre boutique, votre nom ni vos clients. Vous décidez de vos prix, de vos produits et de vos horaires. Vous pouvez partir à tout moment avec vos données.',
                 why='Beaucoup de commerçants ont peur qu’un groupe prenne ce qu’ils ont construit en des années de travail. Un réseau ne grandit que si l’adhésion paraît sûre. Les gens libres coopèrent ; les gens piégés s’en vont.',
                 daily='Une membre veut arrêter après six mois. Elle reçoit toutes ses données de produits et de ventes dans un fichier, et personne ne lui complique la vie. Elle peut revenir quand elle veut.',
                 real=['L’adhésion est libre et peut s’arrêter à tout moment', 'Vos données partent avec vous', 'Aucun contrat qui vous enferme'],
                 quote='Nous construisons ensemble – mais chaque boutique garde sa propre clé.', trans='', origin='Notre devise',
                 talk='AfroKauf est un réseau de boutiques indépendantes, pas une chaîne. Nous ajoutons de la force ; nous ne prenons pas le contrôle.',
                 question='Qu’auriez-vous besoin de voir pour vous sentir en sécurité en nous rejoignant ?')),
    dict(icon='book',
         en=dict(name='Open books', short='Every euro is visible.',
                 meaning='Every euro that comes into the network and every euro that goes out is written down and shown to all members. Nobody has to ask twice to see where the money went.',
                 why='Money that disappeared is the main reason our communities stopped trusting groups. We can only rebuild that trust with full openness – not with promises.',
                 daily='In the monthly report a member sees 180 euros for the website and 40 euros for printing, with the receipts. If something is unclear, she asks at the meeting and gets an answer.',
                 real=['A simple money report for all members every month', 'Two people sign every payment', 'AfroKauf shows its own costs first'],
                 quote='Trust is good. Open books are better.', trans='', origin='Our saying',
                 talk='Open books protect everybody: the members, and also the people who handle the money, because nobody can suspect them.',
                 question='What would you want to see in a monthly money report?'),
         de=dict(name='Offene Bücher', short='Jeder Euro ist sichtbar.',
                 meaning='Jeder Euro, der ins Netzwerk kommt, und jeder Euro, der hinausgeht, wird aufgeschrieben und allen Mitgliedern gezeigt. Niemand muss zweimal fragen, wohin das Geld gegangen ist.',
                 why='Verschwundenes Geld ist der Hauptgrund, warum unsere Gemeinschaften Gruppen nicht mehr vertrauen. Dieses Vertrauen bauen wir nur mit voller Offenheit wieder auf – nicht mit Versprechen.',
                 daily='Im Monatsbericht sieht ein Mitglied 180 Euro für die Website und 40 Euro für den Druck, mit Belegen. Wenn etwas unklar ist, fragt sie beim Treffen und bekommt eine Antwort.',
                 real=['Jeden Monat ein einfacher Geldbericht für alle', 'Zwei Personen unterschreiben jede Zahlung', 'AfroKauf zeigt zuerst die eigenen Kosten'],
                 quote='Vertrauen ist gut. Offene Bücher sind besser.', trans='', origin='Unser Leitsatz',
                 talk='Offene Bücher schützen alle: die Mitglieder und auch die Menschen, die mit dem Geld arbeiten – denn niemand kann sie verdächtigen.',
                 question='Was möchten Sie in einem monatlichen Geldbericht sehen?'),
         fr=dict(name='Comptes ouverts', short='Chaque euro est visible.',
                 meaning='Chaque euro qui entre dans le réseau et chaque euro qui en sort est noté et montré à tous les membres. Personne n’a besoin de demander deux fois où est passé l’argent.',
                 why='L’argent disparu est la raison principale pour laquelle nos communautés ne font plus confiance aux groupes. Nous ne pouvons reconstruire cette confiance qu’avec une transparence totale – pas avec des promesses.',
                 daily='Dans le rapport du mois, une membre voit 180 euros pour le site web et 40 euros pour l’impression, avec les reçus. Si quelque chose n’est pas clair, elle pose la question à la réunion et reçoit une réponse.',
                 real=['Chaque mois, un rapport financier simple pour tous', 'Deux personnes signent chaque paiement', 'AfroKauf montre d’abord ses propres coûts'],
                 quote='La confiance, c’est bien. Des comptes ouverts, c’est mieux.', trans='', origin='Notre devise',
                 talk='Les comptes ouverts protègent tout le monde : les membres, et aussi ceux qui gèrent l’argent, car personne ne peut les soupçonner.',
                 question='Que voudriez-vous voir dans un rapport financier mensuel ?')),
    dict(icon='check',
         en=dict(name='Keep your word', short='Small promises kept build big trust.',
                 meaning='When we say we will do something, we do it – on time. If we cannot, we say so early and openly. This counts for small things just as much as for big ones.',
                 why='Trust is not built in one big moment. It grows from many small promises that were kept. Every broken promise, even a small one, makes people careful again.',
                 daily='At the meeting, Kofi says he will ask two suppliers for prices by Friday. On Thursday he sends the prices to the group – or he writes early: “I need until Monday.”',
                 real=['Every task has a who, a what and a by-when', 'Open tasks are checked at the next meeting', 'Say early when you cannot keep a date'],
                 quote='Ahadi ni deni.', trans='A promise is a debt.', origin='Swahili proverb',
                 talk='This is the most practical principle of all. You do not need money or a title to live it – only a notebook and honesty.',
                 question='Which small promise could we keep this month to show that we are serious?'),
         de=dict(name='Wort halten', short='Kleine gehaltene Versprechen bauen großes Vertrauen.',
                 meaning='Wenn wir sagen, dass wir etwas tun, dann tun wir es – pünktlich. Wenn wir es nicht schaffen, sagen wir es früh und offen. Das gilt für kleine Dinge genauso wie für große.',
                 why='Vertrauen entsteht nicht in einem großen Moment. Es wächst aus vielen kleinen Versprechen, die gehalten wurden. Jedes gebrochene Versprechen, auch ein kleines, macht Menschen wieder vorsichtig.',
                 daily='Beim Treffen sagt Kofi, dass er bis Freitag zwei Lieferanten nach Preisen fragt. Am Donnerstag schickt er die Preise an die Gruppe – oder er schreibt früh: „Ich brauche bis Montag.“',
                 real=['Jede Aufgabe hat ein Wer, ein Was und ein Bis-wann', 'Offene Aufgaben prüfen wir beim nächsten Treffen', 'Früh sagen, wenn ein Termin nicht klappt'],
                 quote='Ahadi ni deni.', trans='Ein Versprechen ist eine Schuld.', origin='Sprichwort auf Swahili',
                 talk='Das ist das praktischste Prinzip von allen. Man braucht weder Geld noch Titel, um es zu leben – nur ein Notizbuch und Ehrlichkeit.',
                 question='Welches kleine Versprechen könnten wir diesen Monat halten, um zu zeigen, dass wir es ernst meinen?'),
         fr=dict(name='Tenir parole', short='Les petites promesses tenues construisent une grande confiance.',
                 meaning='Quand nous disons que nous allons faire quelque chose, nous le faisons – à temps. Si nous ne pouvons pas, nous le disons tôt et ouvertement. Cela vaut pour les petites choses comme pour les grandes.',
                 why='La confiance ne se construit pas en un seul grand moment. Elle grandit avec beaucoup de petites promesses tenues. Chaque promesse brisée, même petite, rend les gens prudents à nouveau.',
                 daily='À la réunion, Kofi dit qu’il demandera les prix à deux fournisseurs d’ici vendredi. Jeudi, il envoie les prix au groupe – ou il écrit à temps : « J’ai besoin de jusqu’à lundi. »',
                 real=['Chaque tâche a un qui, un quoi et un pour quand', 'Les tâches ouvertes sont vérifiées à la réunion suivante', 'Prévenir tôt quand on ne peut pas tenir une date'],
                 quote='Ahadi ni deni.', trans='Une promesse est une dette.', origin='Proverbe swahili',
                 talk='C’est le principe le plus concret de tous. Il ne faut ni argent ni titre pour le vivre – seulement un carnet et de l’honnêteté.',
                 question='Quelle petite promesse pourrions-nous tenir ce mois-ci pour montrer que nous sommes sérieux ?')),
    dict(icon='stairs',
         en=dict(name='Small steps, proven wins', short='We earn trust before we ask for money.',
                 meaning='We start small, show results, and only then take the next step. Nobody is asked to put in big money before the network has shown that it works.',
                 why='Many groups failed because they asked for large contributions at the start. Small, visible wins show that working together pays – and they make every next step easier.',
                 daily='First, five shops order one product together and save money. Only when that has worked do we plan a shared order of a whole pallet.',
                 real=['First a pilot, then we grow', 'Every step is voluntary – you choose your level', 'We show results before we ask for more'],
                 quote='Haba na haba hujaza kibaba.', trans='Little by little fills the measure.', origin='Swahili proverb',
                 talk='Big plans are good, but people believe what they see. Every small success is proof we can show to the next shop owner.',
                 question='What could be our first small win together?'),
         de=dict(name='Kleine Schritte, sichtbare Erfolge', short='Wir verdienen Vertrauen, bevor wir um Geld bitten.',
                 meaning='Wir fangen klein an, zeigen Ergebnisse und gehen erst dann den nächsten Schritt. Niemand soll viel Geld einzahlen, bevor das Netzwerk gezeigt hat, dass es funktioniert.',
                 why='Viele Gruppen sind gescheitert, weil sie am Anfang große Beiträge verlangt haben. Kleine, sichtbare Erfolge zeigen, dass sich Zusammenarbeit lohnt – und machen jeden nächsten Schritt leichter.',
                 daily='Zuerst bestellen fünf Läden ein Produkt gemeinsam und sparen Geld. Erst wenn das geklappt hat, planen wir eine gemeinsame Bestellung von einer ganzen Palette.',
                 real=['Erst ein Pilot, dann wachsen wir', 'Jeder Schritt ist freiwillig – Sie wählen Ihre Stufe', 'Erst Ergebnisse zeigen, dann um mehr bitten'],
                 quote='Haba na haba hujaza kibaba.', trans='Nach und nach füllt sich das Maß.', origin='Sprichwort auf Swahili',
                 talk='Große Pläne sind gut, aber Menschen glauben, was sie sehen. Jeder kleine Erfolg ist ein Beweis, den wir dem nächsten Inhaber zeigen können.',
                 question='Was könnte unser erster kleiner Erfolg zusammen sein?'),
         fr=dict(name='Petits pas, succès prouvés', short='Nous gagnons la confiance avant de demander de l’argent.',
                 meaning='Nous commençons petit, nous montrons des résultats, et seulement ensuite nous faisons le pas suivant. Personne ne doit mettre beaucoup d’argent avant que le réseau ait montré qu’il marche.',
                 why='Beaucoup de groupes ont échoué parce qu’ils demandaient de grosses cotisations dès le début. De petits succès visibles montrent que travailler ensemble rapporte – et rendent chaque pas suivant plus facile.',
                 daily='D’abord, cinq boutiques commandent un produit ensemble et économisent. Seulement quand cela a marché, nous préparons une commande commune d’une palette entière.',
                 real=['D’abord un pilote, puis nous grandissons', 'Chaque étape est libre – vous choisissez votre niveau', 'Montrer les résultats avant de demander plus'],
                 quote='Haba na haba hujaza kibaba.', trans='Petit à petit, la mesure se remplit.', origin='Proverbe swahili',
                 talk='Les grands projets sont bien, mais les gens croient ce qu’ils voient. Chaque petit succès est une preuve que nous pouvons montrer au prochain commerçant.',
                 question='Quel pourrait être notre premier petit succès ensemble ?')),
    dict(icon='shield',
         en=dict(name='Your data, your decision', short='Your numbers are never shown to competitors.',
                 meaning='Your prices, sales and suppliers belong to you. Nothing is shared without your clear “yes”. The network works only with totals and averages, never with one shop’s numbers.',
                 why='Shop owners only share information when they are sure it cannot be used against them. Protecting data protects trust – and in Germany it is also the law (GDPR).',
                 daily='The network can say: “On average, members pay this much for a 10 kg bag of rice.” Nobody can see what Grace’s shop pays.',
                 real=['Sharing is opt-in – you say yes first', 'Reports show only totals and averages', 'Only a few named people see the raw data'],
                 quote='What you tell the network stays in the network – and only what you allow.', trans='', origin='Our saying',
                 talk='Your numbers are the story of your business. We treat them like a doctor treats a patient file.',
                 question='Which numbers would you be happy to share – and which never?'),
         de=dict(name='Ihre Daten, Ihre Entscheidung', short='Ihre Zahlen sehen Konkurrenten nie.',
                 meaning='Ihre Preise, Umsätze und Lieferanten gehören Ihnen. Nichts wird ohne Ihr klares „Ja“ geteilt. Das Netzwerk arbeitet nur mit Summen und Durchschnitten, nie mit den Zahlen eines einzelnen Ladens.',
                 why='Inhaber teilen Informationen nur, wenn sie sicher sind, dass sie nicht gegen sie verwendet werden. Wer Daten schützt, schützt Vertrauen – und in Deutschland ist es auch Gesetz (DSGVO).',
                 daily='Das Netzwerk kann sagen: „Im Durchschnitt zahlen Mitglieder so viel für einen 10-kg-Sack Reis.“ Niemand sieht, was Graces Laden zahlt.',
                 real=['Teilen nur mit Zustimmung – Sie sagen zuerst Ja', 'Berichte zeigen nur Summen und Durchschnitte', 'Nur wenige benannte Personen sehen Rohdaten'],
                 quote='Was Sie dem Netzwerk sagen, bleibt im Netzwerk – und nur, was Sie erlauben.', trans='', origin='Unser Leitsatz',
                 talk='Ihre Zahlen sind die Geschichte Ihres Geschäfts. Wir behandeln sie so, wie eine Ärztin eine Patientenakte behandelt.',
                 question='Welche Zahlen würden Sie gern teilen – und welche nie?'),
         fr=dict(name='Vos données, votre décision', short='Vos chiffres ne sont jamais montrés aux concurrents.',
                 meaning='Vos prix, vos ventes et vos fournisseurs vous appartiennent. Rien n’est partagé sans votre « oui » clair. Le réseau travaille seulement avec des totaux et des moyennes, jamais avec les chiffres d’une seule boutique.',
                 why='Les commerçants ne partagent des informations que s’ils sont sûrs qu’elles ne seront pas utilisées contre eux. Protéger les données, c’est protéger la confiance – et en Allemagne, c’est aussi la loi (RGPD).',
                 daily='Le réseau peut dire : « En moyenne, les membres paient tant pour un sac de riz de 10 kg. » Personne ne voit ce que paie la boutique de Grace.',
                 real=['Partage seulement avec accord – vous dites oui d’abord', 'Les rapports montrent seulement totaux et moyennes', 'Seules quelques personnes nommées voient les données brutes'],
                 quote='Ce que vous dites au réseau reste dans le réseau – et seulement ce que vous permettez.', trans='', origin='Notre devise',
                 talk='Vos chiffres racontent l’histoire de votre commerce. Nous les traitons comme un médecin traite un dossier de patient.',
                 question='Quels chiffres partageriez-vous volontiers – et lesquels jamais ?')),
    dict(icon='talk',
         en=dict(name='Speak to, not about', short='Open debate inside, one voice outside.',
                 meaning='If you have a problem with someone, you talk to that person or bring it to the meeting – not to the WhatsApp group behind their back. Inside we may disagree openly; outside we speak with one voice.',
                 why='Gossip destroys groups faster than anything else. Honest disagreement makes decisions better; talking behind people’s backs makes them afraid and silent.',
                 daily='Amina thinks a decision was unfair. She does not post angry messages in the group. She calls the coordinator, and the topic goes on the agenda of the next meeting.',
                 real=['Complaints go to the person or the meeting first', 'Everyone may speak; nobody is punished for disagreeing', 'Once decided, we all stand behind the decision'],
                 quote='Akili ni nywele, kila mtu ana zake.', trans='Wisdom is like hair: everyone has their own.', origin='Swahili proverb',
                 talk='Different opinions are not a problem – they are a gift. The problem is only when they travel around in secret.',
                 question='How should we handle a disagreement so that nobody loses face?'),
         de=dict(name='Miteinander reden, nicht übereinander', short='Offene Diskussion innen, eine Stimme nach außen.',
                 meaning='Wenn Sie ein Problem mit jemandem haben, sprechen Sie mit dieser Person oder bringen es ins Treffen – nicht hinter ihrem Rücken in die WhatsApp-Gruppe. Innen dürfen wir offen streiten; nach außen sprechen wir mit einer Stimme.',
                 why='Gerede zerstört Gruppen schneller als alles andere. Ehrlicher Widerspruch macht Entscheidungen besser; Reden hinter dem Rücken macht Menschen ängstlich und still.',
                 daily='Amina findet eine Entscheidung unfair. Sie schreibt keine wütenden Nachrichten in die Gruppe. Sie ruft die Koordinatorin an, und das Thema kommt auf die Tagesordnung des nächsten Treffens.',
                 real=['Beschwerden gehen zuerst an die Person oder ins Treffen', 'Jeder darf sprechen; niemand wird für Widerspruch bestraft', 'Ist es entschieden, stehen alle dahinter'],
                 quote='Akili ni nywele, kila mtu ana zake.', trans='Weisheit ist wie Haar: Jeder hat sein eigenes.', origin='Sprichwort auf Swahili',
                 talk='Verschiedene Meinungen sind kein Problem – sie sind ein Geschenk. Problematisch wird es nur, wenn sie heimlich herumgehen.',
                 question='Wie sollten wir mit Streit umgehen, damit niemand das Gesicht verliert?'),
         fr=dict(name='Parler à l’autre, pas de l’autre', short='Débat ouvert à l’intérieur, une seule voix à l’extérieur.',
                 meaning='Si vous avez un problème avec quelqu’un, vous parlez à cette personne ou vous l’amenez à la réunion – pas dans le groupe WhatsApp derrière son dos. À l’intérieur, nous pouvons être en désaccord ouvertement ; à l’extérieur, nous parlons d’une seule voix.',
                 why='Les rumeurs détruisent les groupes plus vite que tout. Un désaccord honnête rend les décisions meilleures ; parler dans le dos des gens les rend craintifs et silencieux.',
                 daily='Amina trouve une décision injuste. Elle n’envoie pas de messages en colère dans le groupe. Elle appelle la coordinatrice, et le sujet est mis à l’ordre du jour de la prochaine réunion.',
                 real=['Les plaintes vont d’abord à la personne ou à la réunion', 'Chacun peut parler ; personne n’est puni pour son désaccord', 'Une fois décidé, nous soutenons tous la décision'],
                 quote='Akili ni nywele, kila mtu ana zake.', trans='La sagesse est comme les cheveux : chacun a les siens.', origin='Proverbe swahili',
                 talk='Les opinions différentes ne sont pas un problème – elles sont un cadeau. Le problème, c’est seulement quand elles circulent en secret.',
                 question='Comment gérer un désaccord pour que personne ne perde la face ?')),
    dict(icon='people',
         en=dict(name='One family, every flag', short='No tribe, nation, language or religion above another.',
                 meaning='AfroKauf belongs to every African shop owner – from every country, tribe, language and faith. Everyone has the same rights, the same voice and the same respect.',
                 why='Old divisions from home can easily follow us to Germany. If one group feels the network belongs to “the others”, they leave. Our strength is exactly that we are many and different.',
                 daily='The chair of the meeting changes each time: this month someone from Cameroon, next month from Ghana, then from Eritrea. Important papers come in English, French and German.',
                 real=['Leadership roles rotate between members', 'Important information in several languages', 'Politics and religion are never used to divide'],
                 quote='Sticks in a bundle are unbreakable.', trans='', origin='African proverb',
                 talk='Our customers come from all over Africa and beyond. Our network should look like our customers.',
                 question='What would make someone from a different community feel at home with us?'),
         de=dict(name='Eine Familie, alle Flaggen', short='Kein Stamm, keine Nation, Sprache oder Religion über einer anderen.',
                 meaning='AfroKauf gehört allen afrikanischen Ladeninhabern – aus jedem Land, jedem Volk, jeder Sprache und jedem Glauben. Alle haben die gleichen Rechte, die gleiche Stimme und den gleichen Respekt.',
                 why='Alte Spaltungen aus der Heimat folgen uns leicht bis nach Deutschland. Wenn eine Gruppe das Gefühl hat, das Netzwerk gehöre „den anderen“, geht sie. Unsere Stärke ist gerade, dass wir viele und verschieden sind.',
                 daily='Die Leitung des Treffens wechselt jedes Mal: diesen Monat jemand aus Kamerun, nächsten Monat aus Ghana, dann aus Eritrea. Wichtige Unterlagen gibt es auf Englisch, Französisch und Deutsch.',
                 real=['Leitungsrollen wechseln zwischen den Mitgliedern', 'Wichtige Informationen in mehreren Sprachen', 'Politik und Religion werden nie zum Spalten benutzt'],
                 quote='Stöcke im Bündel sind unzerbrechlich.', trans='', origin='Afrikanisches Sprichwort',
                 talk='Unsere Kunden kommen aus ganz Afrika und darüber hinaus. Unser Netzwerk soll aussehen wie unsere Kunden.',
                 question='Was würde jemandem aus einer anderen Gemeinschaft das Gefühl geben, bei uns zu Hause zu sein?'),
         fr=dict(name='Une famille, tous les drapeaux', short='Aucune ethnie, nation, langue ou religion au-dessus d’une autre.',
                 meaning='AfroKauf appartient à chaque commerçant africain – de chaque pays, ethnie, langue et religion. Chacun a les mêmes droits, la même voix et le même respect.',
                 why='Les anciennes divisions du pays peuvent facilement nous suivre jusqu’en Allemagne. Si un groupe sent que le réseau appartient « aux autres », il s’en va. Notre force, c’est justement d’être nombreux et différents.',
                 daily='La présidence de la réunion change chaque fois : ce mois-ci une personne du Cameroun, le mois prochain du Ghana, puis d’Érythrée. Les documents importants existent en anglais, français et allemand.',
                 real=['Les rôles de direction tournent entre les membres', 'Les informations importantes en plusieurs langues', 'La politique et la religion ne servent jamais à diviser'],
                 quote='Les bâtons en fagot sont incassables.', trans='', origin='Proverbe africain',
                 talk='Nos clients viennent de toute l’Afrique et d’ailleurs. Notre réseau doit ressembler à nos clients.',
                 question='Qu’est-ce qui ferait qu’une personne d’une autre communauté se sente chez elle avec nous ?')),
    dict(icon='houses',
         en=dict(name='Neighbours, not enemies', short='We compete fairly – never against each other’s survival.',
                 meaning='Members still compete for customers, and that is healthy. But we compete fairly: no selling below cost to ruin a neighbour, no bad talk about another member’s shop, and no using network information against a member.',
                 why='Price wars between shops on the same street have hurt many of us – in the end only the big supermarkets win. When we stop fighting each other, we can face the real competition together.',
                 daily='Two members have shops in the same street. One gets a good deal on plantains through the network. He does not use it to sell below cost and push his neighbour out.',
                 real=['Every member signs a fair-play pledge', 'Network prices are never used against a member', 'Conflicts are solved by talking, not by price wars'],
                 quote='Wapiganapo tembo, nyasi huumia.', trans='When elephants fight, it is the grass that suffers.', origin='Swahili proverb',
                 talk='The shop next door is not the enemy. The real competition is the big chains that now sell our products too.',
                 question='Where do you see unfair competition today – and how could the network help?'),
         de=dict(name='Nachbarn, nicht Feinde', short='Wir konkurrieren fair – nie gegen das Überleben des anderen.',
                 meaning='Mitglieder konkurrieren weiter um Kunden, und das ist gesund. Aber fair: kein Verkauf unter Einkaufspreis, um einen Nachbarn zu ruinieren, kein schlechtes Reden über einen anderen Mitgliedsladen und keine Netzwerk-Informationen gegen ein Mitglied.',
                 why='Preiskämpfe zwischen Läden in derselben Straße haben vielen von uns geschadet – am Ende gewinnen nur die großen Supermärkte. Wenn wir aufhören, uns zu bekämpfen, können wir der echten Konkurrenz gemeinsam begegnen.',
                 daily='Zwei Mitglieder haben Läden in derselben Straße. Einer bekommt über das Netzwerk ein gutes Angebot für Kochbananen. Er nutzt es nicht, um unter Preis zu verkaufen und seinen Nachbarn zu verdrängen.',
                 real=['Jedes Mitglied unterschreibt ein Fair-Play-Versprechen', 'Netzwerkpreise werden nie gegen ein Mitglied benutzt', 'Konflikte lösen wir im Gespräch, nicht mit Preiskampf'],
                 quote='Wapiganapo tembo, nyasi huumia.', trans='Wenn Elefanten kämpfen, leidet das Gras.', origin='Sprichwort auf Swahili',
                 talk='Der Laden nebenan ist nicht der Feind. Die echte Konkurrenz sind die großen Ketten, die unsere Produkte jetzt auch verkaufen.',
                 question='Wo sehen Sie heute unfairen Wettbewerb – und wie könnte das Netzwerk helfen?'),
         fr=dict(name='Voisins, pas ennemis', short='Une concurrence loyale – jamais contre la survie de l’autre.',
                 meaning='Les membres restent en concurrence pour les clients, et c’est sain. Mais loyalement : pas de vente à perte pour ruiner un voisin, pas de mauvaises paroles sur la boutique d’un autre membre, et pas d’informations du réseau utilisées contre un membre.',
                 why='Les guerres de prix entre boutiques de la même rue ont fait du mal à beaucoup d’entre nous – à la fin, seuls les grands supermarchés gagnent. Quand nous arrêtons de nous battre entre nous, nous pouvons affronter ensemble la vraie concurrence.',
                 daily='Deux membres ont une boutique dans la même rue. L’un obtient un bon prix sur les bananes plantain grâce au réseau. Il ne s’en sert pas pour vendre à perte et chasser son voisin.',
                 real=['Chaque membre signe un engagement de fair-play', 'Les prix du réseau ne sont jamais utilisés contre un membre', 'Les conflits se règlent par le dialogue, pas par des guerres de prix'],
                 quote='Wapiganapo tembo, nyasi huumia.', trans='Quand les éléphants se battent, c’est l’herbe qui souffre.', origin='Proverbe swahili',
                 talk='La boutique d’à côté n’est pas l’ennemie. La vraie concurrence, ce sont les grandes chaînes qui vendent maintenant aussi nos produits.',
                 question='Où voyez-vous une concurrence déloyale aujourd’hui – et comment le réseau pourrait-il aider ?')),
    dict(icon='seal',
         en=dict(name='One name, one standard', short='Shared standards protect every shop.',
                 meaning='When a shop shows the AfroKauf sign, customers must be able to trust it: clean shelves, food within its date, honest prices and friendly service. The name belongs to all of us, so we all look after it.',
                 why='One bad experience in one member shop can damage the name of every member shop. A shared standard is what makes the AfroKauf name worth something – to customers, suppliers and banks.',
                 daily='During a visit, the team sees expired products on a shelf. First they help the owner set up a simple date check. Only if nothing changes does a warning follow.',
                 real=['A short checklist: clean, in date, honest prices', 'Friendly visits – help comes before a warning', 'The sign is removed only as the very last step'],
                 quote='One shop’s name is every shop’s name.', trans='', origin='Our saying',
                 talk='A standard is not a punishment. It is a promise to our customers – and the best advertising we will ever have.',
                 question='What should a customer always find in an AfroKauf member shop?'),
         de=dict(name='Ein Name, ein Standard', short='Gemeinsame Standards schützen jeden Laden.',
                 meaning='Wenn ein Laden das AfroKauf-Zeichen zeigt, müssen Kunden ihm vertrauen können: saubere Regale, Ware innerhalb des Datums, ehrliche Preise und freundlicher Service. Der Name gehört uns allen, also passen wir alle auf ihn auf.',
                 why='Eine schlechte Erfahrung in einem Mitgliedsladen kann den Namen aller Mitgliedsläden beschädigen. Ein gemeinsamer Standard macht den Namen AfroKauf wertvoll – für Kunden, Lieferanten und Banken.',
                 daily='Bei einem Besuch sieht das Team abgelaufene Ware im Regal. Zuerst hilft es dem Inhaber, eine einfache Datumskontrolle einzurichten. Erst wenn sich nichts ändert, folgt eine Ermahnung.',
                 real=['Eine kurze Checkliste: sauber, im Datum, ehrliche Preise', 'Freundliche Besuche – Hilfe kommt vor der Ermahnung', 'Das Zeichen wird nur als allerletzter Schritt entfernt'],
                 quote='Der Name eines Ladens ist der Name aller Läden.', trans='', origin='Unser Leitsatz',
                 talk='Ein Standard ist keine Strafe. Er ist ein Versprechen an unsere Kunden – und die beste Werbung, die wir je haben werden.',
                 question='Was sollte ein Kunde in jedem AfroKauf-Mitgliedsladen immer finden?'),
         fr=dict(name='Un nom, une norme', short='Des normes communes protègent chaque boutique.',
                 meaning='Quand une boutique affiche le signe AfroKauf, les clients doivent pouvoir lui faire confiance : rayons propres, produits dans leur date, prix honnêtes et service aimable. Le nom nous appartient à tous, alors nous en prenons tous soin.',
                 why='Une mauvaise expérience dans une boutique membre peut abîmer le nom de toutes les boutiques membres. Une norme commune donne de la valeur au nom AfroKauf – pour les clients, les fournisseurs et les banques.',
                 daily='Pendant une visite, l’équipe voit des produits périmés en rayon. D’abord, elle aide le commerçant à mettre en place un contrôle simple des dates. Seulement si rien ne change, un avertissement suit.',
                 real=['Une courte liste : propre, dans les dates, prix honnêtes', 'Des visites amicales – l’aide avant l’avertissement', 'Le signe n’est retiré qu’en tout dernier recours'],
                 quote='Le nom d’une boutique est le nom de toutes les boutiques.', trans='', origin='Notre devise',
                 talk='Une norme n’est pas une punition. C’est une promesse à nos clients – et la meilleure publicité que nous aurons jamais.',
                 question='Que doit toujours trouver un client dans une boutique membre AfroKauf ?')),
    dict(icon='vote',
         en=dict(name='Leaders serve and answer', short='Leaders are elected, accountable and replaceable – the founder too.',
                 meaning='Leadership in AfroKauf is a service, not a throne. Leaders are elected by the members, report regularly on what they did, and can be voted out. This includes the founder.',
                 why='Many of us have seen leaders who used a group for themselves and could not be removed. Clear rules for leaders protect the members – and they also protect honest leaders from suspicion.',
                 daily='Every three months the coordinators give a short report: what we did, what it cost, what did not work. Members ask questions, and the answers go into the minutes.',
                 real=['One member, one vote', 'Every leader reports every quarter', 'Fixed terms – leaders stand for election again'],
                 quote='Kgosi ke kgosi ka batho.', trans='A chief is a chief through the people.', origin='Setswana proverb',
                 talk='I include myself in this principle on purpose. If the founder is above the rules, the rules mean nothing.',
                 question='What should a good leader of AfroKauf report to you every quarter?'),
         de=dict(name='Führen heißt dienen', short='Leitende werden gewählt, legen Rechenschaft ab und sind abwählbar – auch der Gründer.',
                 meaning='Führung ist bei AfroKauf ein Dienst, kein Thron. Leitende werden von den Mitgliedern gewählt, berichten regelmäßig, was sie getan haben, und können abgewählt werden. Das gilt auch für den Gründer.',
                 why='Viele von uns haben Leitende erlebt, die eine Gruppe für sich selbst benutzt haben und nicht abgesetzt werden konnten. Klare Regeln für Leitende schützen die Mitglieder – und schützen ehrliche Leitende vor Verdacht.',
                 daily='Alle drei Monate geben die Koordinatoren einen kurzen Bericht: was wir getan haben, was es gekostet hat, was nicht geklappt hat. Mitglieder stellen Fragen, und die Antworten kommen ins Protokoll.',
                 real=['Ein Mitglied, eine Stimme', 'Jede Leitung berichtet jedes Quartal', 'Feste Amtszeiten – Leitende stellen sich wieder zur Wahl'],
                 quote='Kgosi ke kgosi ka batho.', trans='Ein Häuptling ist Häuptling durch das Volk.', origin='Sprichwort auf Setswana',
                 talk='Ich schließe mich in dieses Prinzip mit Absicht ein. Wenn der Gründer über den Regeln steht, bedeuten die Regeln nichts.',
                 question='Worüber sollte eine gute Leitung von AfroKauf Ihnen jedes Quartal berichten?'),
         fr=dict(name='Diriger, c’est servir', short='Les responsables sont élus, rendent des comptes et peuvent être remplacés – le fondateur aussi.',
                 meaning='Chez AfroKauf, diriger est un service, pas un trône. Les responsables sont élus par les membres, rendent régulièrement compte de ce qu’ils ont fait et peuvent être remplacés par un vote. Cela vaut aussi pour le fondateur.',
                 why='Beaucoup d’entre nous ont vu des responsables utiliser un groupe pour eux-mêmes sans pouvoir être écartés. Des règles claires pour les responsables protègent les membres – et protègent aussi les responsables honnêtes contre les soupçons.',
                 daily='Tous les trois mois, les coordinateurs présentent un court rapport : ce que nous avons fait, ce que cela a coûté, ce qui n’a pas marché. Les membres posent des questions, et les réponses vont dans le compte rendu.',
                 real=['Un membre, une voix', 'Chaque responsable rend compte chaque trimestre', 'Des mandats fixes – les responsables se représentent au vote'],
                 quote='Kgosi ke kgosi ka batho.', trans='Un chef est chef par le peuple.', origin='Proverbe setswana',
                 talk='Je m’inclus volontairement dans ce principe. Si le fondateur est au-dessus des règles, les règles ne valent rien.',
                 question='De quoi un bon responsable d’AfroKauf devrait-il vous rendre compte chaque trimestre ?')),
]

# ------------------------------------------------------------------ script template for the principle slides
SCRIPT = {
    'en': dict(start='(The number, the symbol and the name appear with the slide.)\n\nINTRO: Principle {n}: {name}. In one sentence: {short}',
               meaning='[CLICK] WHAT IT MEANS: {meaning} {talk}',
               why='[CLICK] WHY IT MATTERS TO US: {why}',
               real='[CLICK] HOW WE MAKE IT REAL: Three things make this principle real. First: {r0}. Second: {r1}. Third: {r2}.\n\nIN DAILY LIFE: {daily}',
               proverb='[CLICK] SAYING: There is a saying: “{quote}” – it means: “{trans}” ({origin}).',
               own='[CLICK] OUR SAYING: We put this principle into one sentence: “{quote}”',
               question='QUESTION FOR THE ROOM: {question} (Give one or two people time to answer, then move on.)'),
    'de': dict(start='(Nummer, Symbol und Name erscheinen mit der Folie.)\n\nEINSTIEG: Prinzip {n}: {name}. In einem Satz: {short}',
               meaning='[KLICK] WAS ES BEDEUTET: {meaning} {talk}',
               why='[KLICK] WARUM ES UNS WICHTIG IST: {why}',
               real='[KLICK] SO MACHEN WIR ES WAHR: Drei Dinge machen dieses Prinzip wahr. Erstens: {r0}. Zweitens: {r1}. Drittens: {r2}.\n\nIM ALLTAG: {daily}',
               proverb='[KLICK] SPRICHWORT: Es gibt ein Sprichwort: „{quote}“ – das bedeutet: „{trans}“ ({origin}).',
               own='[KLICK] UNSER LEITSATZ: Wir fassen dieses Prinzip in einem Satz zusammen: „{quote}“',
               question='FRAGE AN DIE RUNDE: {question} (Ein oder zwei Personen antworten lassen, dann weiter.)'),
    'fr': dict(start='(Le numéro, le symbole et le nom apparaissent avec la diapositive.)\n\nINTRODUCTION : Principe {n} : {name}. En une phrase : {short}',
               meaning='[CLIC] CE QUE CELA VEUT DIRE : {meaning} {talk}',
               why='[CLIC] POURQUOI C’EST IMPORTANT POUR NOUS : {why}',
               real='[CLIC] COMMENT NOUS LE RENDONS RÉEL : Trois choses rendent ce principe réel. Premièrement : {r0}. Deuxièmement : {r1}. Troisièmement : {r2}.\n\nAU QUOTIDIEN : {daily}',
               proverb='[CLIC] PROVERBE : Il existe un proverbe : « {quote} » – cela veut dire : « {trans} » ({origin}).',
               own='[CLIC] NOTRE DEVISE : Nous résumons ce principe en une phrase : « {quote} »',
               question='QUESTION À LA SALLE : {question} (Laisser une ou deux personnes répondre, puis continuer.)'),
}


def principle_notes(lang, n, p):
    t = SCRIPT[lang]
    d = dict(p, n=n, r0=p['real'][0], r1=p['real'][1], r2=p['real'][2])
    parts = [t['start'], t['meaning'], t['why'], t['real'], t['proverb'] if p['trans'] else t['own'], t['question']]
    return '\n\n'.join(x.format(**d) for x in parts)


# ------------------------------------------------------------------ the other slides (in order; 'principles' = the ten slides)
SLIDES = [
    dict(layout='cover',
         en=dict(title='Our Unity Principles', lead='Ten promises for how we work together – so that every shop owner can trust the network, and each other.',
                 presenter='Murdock Emisembe · founder, AfroKauf Verbund',
                 notes='OPENING: Good [morning / afternoon], and thank you for coming. Today is not about products, prices or apps. Today is about something more important: how we treat each other.\n\n'
                       'KEY MESSAGE: Before we build a network, we need to agree on how we behave in it. I have written ten principles. They are a draft – your draft. After today I want your comments, and later we vote on them together.\n\n'
                       'The ten circles on the right are the ten principles. Together they hold the network in the middle.\n\n'
                       'TRANSITION: Let me start with an honest question: why do we need this at all?'),
         de=dict(title='Unsere Einheitsprinzipien', lead='Zehn Versprechen, wie wir zusammenarbeiten – damit jeder Inhaber dem Netzwerk vertrauen kann, und einander.',
                 presenter='Murdock Emisembe · Gründer, AfroKauf Verbund',
                 notes='ERÖFFNUNG: Guten [Morgen / Tag], und danke, dass Sie gekommen sind. Heute geht es nicht um Produkte, Preise oder Apps. Heute geht es um etwas Wichtigeres: wie wir miteinander umgehen.\n\n'
                       'KERNAUSSAGE: Bevor wir ein Netzwerk bauen, müssen wir uns einigen, wie wir uns darin verhalten. Ich habe zehn Prinzipien aufgeschrieben. Sie sind ein Entwurf – Ihr Entwurf. Nach heute möchte ich Ihre Kommentare, und später stimmen wir gemeinsam darüber ab.\n\n'
                       'Die zehn Kreise rechts sind die zehn Prinzipien. Zusammen halten sie das Netzwerk in der Mitte.\n\n'
                       'ÜBERLEITUNG: Ich beginne mit einer ehrlichen Frage: Warum brauchen wir das überhaupt?'),
         fr=dict(title='Nos principes d’unité', lead='Dix promesses sur notre façon de travailler ensemble – pour que chaque commerçant puisse faire confiance au réseau, et aux autres.',
                 presenter='Murdock Emisembe · fondateur, AfroKauf Verbund',
                 notes='OUVERTURE : Bonjour, et merci d’être venus. Aujourd’hui, il ne s’agit pas de produits, de prix ou d’applications. Il s’agit de quelque chose de plus important : la façon dont nous nous traitons les uns les autres.\n\n'
                       'POINT CLÉ : Avant de construire un réseau, nous devons nous mettre d’accord sur notre comportement à l’intérieur. J’ai écrit dix principes. C’est un projet – votre projet. Après aujourd’hui, je veux vos commentaires, et plus tard nous voterons ensemble.\n\n'
                       'Les dix cercles à droite sont les dix principes. Ensemble, ils tiennent le réseau au centre.\n\n'
                       'TRANSITION : Je commence par une question honnête : pourquoi avons-nous besoin de cela ?')),
    dict(layout='trust',
         en=dict(eyebrow='Where we start', title='Many of us have been let down before',
                 lead='Before we build anything together, we must talk honestly about trust.',
                 cards=[('Money that disappeared', 'Savings groups and associations where the money was gone and nobody could explain it.'),
                        ('Leaders who served themselves', 'People who used the group’s name for their own benefit.'),
                        ('Neighbours who undercut each other', 'Price wars between shops in the same street, where everyone lost.'),
                        ('Every shop alone', 'Each owner fights alone for prices, suppliers and customers.')],
                 quote='Àjèjé ọwọ́ kan kò gbé ẹrù dórí.', trans='One hand alone cannot lift a load onto the head.', origin='Yoruba proverb',
                 notes='OPENING: Let us be honest with each other. Many of us do not trust groups any more – and we have good reasons.\n\n'
                       '[CLICK] MONEY: Many of us have seen a savings group or an association where the money was suddenly gone, and nobody could explain where.\n\n'
                       '[CLICK] LEADERS: We have seen leaders who used the name of the group for themselves.\n\n'
                       '[CLICK] NEIGHBOURS: We have seen shops in the same street fight each other with prices until nobody made money any more.\n\n'
                       '[CLICK] ALONE: And so today every shop fights alone – for prices, for suppliers, for customers.\n\n'
                       '[CLICK] SAYING: The Yoruba say: “One hand alone cannot lift a load onto the head.” We know this. The question is not whether we need each other. The question is: how can we trust each other again?\n\n'
                       'TRANSITION: Other organisations have answered this question with written principles.'),
         de=dict(eyebrow='Wo wir anfangen', title='Viele von uns wurden schon enttäuscht',
                 lead='Bevor wir etwas gemeinsam aufbauen, müssen wir ehrlich über Vertrauen sprechen.',
                 cards=[('Geld, das verschwand', 'Spargruppen und Vereine, in denen das Geld weg war und niemand es erklären konnte.'),
                        ('Leitende, die sich selbst dienten', 'Menschen, die den Namen der Gruppe für den eigenen Vorteil nutzten.'),
                        ('Nachbarn, die sich unterboten', 'Preiskämpfe zwischen Läden in derselben Straße, bei denen alle verloren.'),
                        ('Jeder Laden allein', 'Jeder Inhaber kämpft allein um Preise, Lieferanten und Kunden.')],
                 quote='Àjèjé ọwọ́ kan kò gbé ẹrù dórí.', trans='Eine Hand allein hebt keine Last auf den Kopf.', origin='Sprichwort der Yoruba',
                 notes='ERÖFFNUNG: Seien wir ehrlich miteinander. Viele von uns vertrauen Gruppen nicht mehr – und wir haben gute Gründe dafür.\n\n'
                       '[KLICK] GELD: Viele von uns haben eine Spargruppe oder einen Verein erlebt, in dem das Geld plötzlich weg war, und niemand konnte erklären, wohin.\n\n'
                       '[KLICK] LEITENDE: Wir haben Leitende erlebt, die den Namen der Gruppe für sich selbst benutzt haben.\n\n'
                       '[KLICK] NACHBARN: Wir haben gesehen, wie Läden in derselben Straße sich mit Preisen bekämpft haben, bis niemand mehr Geld verdient hat.\n\n'
                       '[KLICK] ALLEIN: Und so kämpft heute jeder Laden allein – um Preise, um Lieferanten, um Kunden.\n\n'
                       '[KLICK] SPRICHWORT: Die Yoruba sagen: „Eine Hand allein hebt keine Last auf den Kopf.“ Das wissen wir. Die Frage ist nicht, ob wir einander brauchen. Die Frage ist: Wie können wir einander wieder vertrauen?\n\n'
                       'ÜBERLEITUNG: Andere Organisationen haben diese Frage mit aufgeschriebenen Prinzipien beantwortet.'),
         fr=dict(eyebrow='D’où nous partons', title='Beaucoup d’entre nous ont déjà été déçus',
                 lead='Avant de construire quoi que ce soit ensemble, nous devons parler honnêtement de confiance.',
                 cards=[('L’argent qui a disparu', 'Des tontines et des associations où l’argent avait disparu sans que personne ne puisse l’expliquer.'),
                        ('Des chefs qui se servaient', 'Des personnes qui ont utilisé le nom du groupe pour leur propre intérêt.'),
                        ('Des voisins qui cassaient les prix', 'Des guerres de prix entre boutiques de la même rue, où tout le monde a perdu.'),
                        ('Chaque boutique seule', 'Chaque commerçant se bat seul pour les prix, les fournisseurs et les clients.')],
                 quote='Àjèjé ọwọ́ kan kò gbé ẹrù dórí.', trans='Une seule main ne peut pas soulever une charge sur la tête.', origin='Proverbe yoruba',
                 notes='OUVERTURE : Soyons honnêtes entre nous. Beaucoup d’entre nous ne font plus confiance aux groupes – et nous avons de bonnes raisons.\n\n'
                       '[CLIC] L’ARGENT : Beaucoup d’entre nous ont connu une tontine ou une association où l’argent avait soudain disparu, et personne ne pouvait expliquer où.\n\n'
                       '[CLIC] LES CHEFS : Nous avons vu des responsables utiliser le nom du groupe pour eux-mêmes.\n\n'
                       '[CLIC] LES VOISINS : Nous avons vu des boutiques de la même rue se battre avec les prix jusqu’à ce que plus personne ne gagne d’argent.\n\n'
                       '[CLIC] SEULS : Et donc aujourd’hui, chaque boutique se bat seule – pour les prix, les fournisseurs, les clients.\n\n'
                       '[CLIC] PROVERBE : Les Yoruba disent : « Une seule main ne peut pas soulever une charge sur la tête. » Nous le savons. La question n’est pas de savoir si nous avons besoin les uns des autres. La question est : comment pouvons-nous à nouveau nous faire confiance ?\n\n'
                       'TRANSITION : D’autres organisations ont répondu à cette question avec des principes écrits.')),
    dict(layout='lived',
         en=dict(eyebrow='Why written principles', title='Strong organisations write down how they behave – and then live it',
                 cards=[('Amazon', 'Its Leadership Principles have guided the company for many years. They are used every day: in job interviews, in promotions and in decisions.'),
                        ('Cooperatives worldwide', 'Since the Rochdale pioneers of 1844, cooperatives share common principles: open membership, one member one vote, members own and control.'),
                        ('Edeka and Rewe', 'Both started as buying cooperatives of small independent grocers in Germany – on the ideas of self-help, self-responsibility and self-administration.')],
                 band='Principles on the wall are decoration. Principles in daily decisions are culture.',
                 notes='OPENING: We are not the first to face this problem. Strong organisations solve it by writing down how they want to behave – and then really living it.\n\n'
                       '[CLICK] AMAZON: Amazon has worked with its Leadership Principles for many years. What is special is not the words – it is that they are used every day: when they hire people, when they promote people, and when they argue about decisions.\n\n'
                       '[CLICK] COOPERATIVES: Cooperatives all over the world share common principles. They go back to the Rochdale pioneers in England in 1844 – weavers and workers who opened their own shop together. Open membership, one member one vote, and the members own and control the business.\n\n'
                       '[CLICK] EDEKA AND REWE: Here in Germany, Edeka and Rewe – today giants – both started as buying cooperatives of small independent grocers. Their ideas were simple: self-help, self-responsibility, self-administration. That is exactly where we are today.\n\n'
                       '[CLICK] KEY MESSAGE: Principles on the wall are decoration. Principles in daily decisions are culture. We want culture.\n\n'
                       'TRANSITION: So how does a principle work in practice?'),
         de=dict(eyebrow='Warum aufgeschriebene Prinzipien', title='Starke Organisationen schreiben auf, wie sie handeln – und leben es dann',
                 cards=[('Amazon', 'Seine Leadership Principles leiten das Unternehmen seit vielen Jahren. Sie werden täglich genutzt: in Bewerbungsgesprächen, bei Beförderungen und bei Entscheidungen.'),
                        ('Genossenschaften weltweit', 'Seit den Pionieren von Rochdale 1844 teilen Genossenschaften gemeinsame Prinzipien: offene Mitgliedschaft, ein Mitglied eine Stimme, die Mitglieder besitzen und lenken.'),
                        ('Edeka und Rewe', 'Beide begannen als Einkaufsgenossenschaften kleiner selbstständiger Lebensmittelhändler in Deutschland – nach den Ideen Selbsthilfe, Selbstverantwortung und Selbstverwaltung.')],
                 band='Prinzipien an der Wand sind Dekoration. Prinzipien in täglichen Entscheidungen sind Kultur.',
                 notes='ERÖFFNUNG: Wir sind nicht die Ersten mit diesem Problem. Starke Organisationen lösen es, indem sie aufschreiben, wie sie sich verhalten wollen – und es dann wirklich leben.\n\n'
                       '[KLICK] AMAZON: Amazon arbeitet seit vielen Jahren mit seinen Leadership Principles. Besonders sind nicht die Worte – sondern dass sie jeden Tag benutzt werden: wenn Menschen eingestellt werden, wenn sie befördert werden und wenn über Entscheidungen gestritten wird.\n\n'
                       '[KLICK] GENOSSENSCHAFTEN: Genossenschaften auf der ganzen Welt teilen gemeinsame Prinzipien. Sie gehen auf die Pioniere von Rochdale in England 1844 zurück – Weber und Arbeiter, die gemeinsam ihren eigenen Laden eröffneten. Offene Mitgliedschaft, ein Mitglied eine Stimme, und die Mitglieder besitzen und lenken das Geschäft.\n\n'
                       '[KLICK] EDEKA UND REWE: Hier in Deutschland haben Edeka und Rewe – heute Riesen – beide als Einkaufsgenossenschaften kleiner selbstständiger Lebensmittelhändler angefangen. Ihre Ideen waren einfach: Selbsthilfe, Selbstverantwortung, Selbstverwaltung. Genau da stehen wir heute.\n\n'
                       '[KLICK] KERNAUSSAGE: Prinzipien an der Wand sind Dekoration. Prinzipien in täglichen Entscheidungen sind Kultur. Wir wollen Kultur.\n\n'
                       'ÜBERLEITUNG: Wie funktioniert ein Prinzip also in der Praxis?'),
         fr=dict(eyebrow='Pourquoi des principes écrits', title='Les organisations fortes écrivent comment elles agissent – puis elles le vivent',
                 cards=[('Amazon', 'Ses Leadership Principles guident l’entreprise depuis de nombreuses années. Ils servent chaque jour : aux entretiens d’embauche, aux promotions et aux décisions.'),
                        ('Les coopératives du monde', 'Depuis les pionniers de Rochdale en 1844, les coopératives partagent des principes communs : adhésion ouverte, un membre une voix, les membres possèdent et contrôlent.'),
                        ('Edeka et Rewe', 'Les deux ont commencé comme coopératives d’achat de petits épiciers indépendants en Allemagne – sur les idées d’entraide, de responsabilité et d’autogestion.')],
                 band='Des principes au mur, c’est de la décoration. Des principes dans les décisions de chaque jour, c’est une culture.',
                 notes='OUVERTURE : Nous ne sommes pas les premiers à avoir ce problème. Les organisations fortes le résolvent en écrivant comment elles veulent se comporter – puis en le vivant vraiment.\n\n'
                       '[CLIC] AMAZON : Amazon travaille depuis de nombreuses années avec ses Leadership Principles. Ce qui est spécial, ce ne sont pas les mots – c’est qu’ils sont utilisés chaque jour : pour embaucher, pour promouvoir et pour débattre des décisions.\n\n'
                       '[CLIC] LES COOPÉRATIVES : Les coopératives du monde entier partagent des principes communs. Ils remontent aux pionniers de Rochdale en Angleterre en 1844 – des tisserands et des ouvriers qui ont ouvert ensemble leur propre magasin. Adhésion ouverte, un membre une voix, et les membres possèdent et contrôlent l’entreprise.\n\n'
                       '[CLIC] EDEKA ET REWE : Ici en Allemagne, Edeka et Rewe – aujourd’hui des géants – ont tous les deux commencé comme coopératives d’achat de petits épiciers indépendants. Leurs idées étaient simples : entraide, responsabilité, autogestion. C’est exactement là où nous sommes aujourd’hui.\n\n'
                       '[CLIC] POINT CLÉ : Des principes au mur, c’est de la décoration. Des principes dans les décisions de chaque jour, c’est une culture. Nous voulons une culture.\n\n'
                       'TRANSITION : Alors, comment fonctionne un principe dans la pratique ?')),
    dict(layout='equation',
         en=dict(eyebrow='How each principle works', title='Every principle is a promise with a rule behind it',
                 items=[('Promise', 'What we say', '“Your money is safe with us.”'),
                        ('Rule', 'What we do', 'Two signatures for every payment and a money report every month.'),
                        ('Trust', 'What members feel', '“I can check it myself.”')],
                 band='A promise without a rule is just words. A rule without a promise has no heart.',
                 notes='OPENING: Every one of our ten principles is built the same way.\n\n'
                       '[CLICK] PROMISE: First, a promise – what we say. For example: “Your money is safe with us.” Many groups stop here. Nice words, nothing behind them.\n\n'
                       '[CLICK] RULE: Second, a rule – what we actually do. Two people sign every payment, and every month there is a money report that every member can read.\n\n'
                       '[CLICK] TRUST: When the promise and the rule come together, something new appears: trust. Not blind trust – trust that you can check yourself.\n\n'
                       '[CLICK] KEY MESSAGE: A promise without a rule is just words. A rule without a promise has no heart. That is why every principle today has both.\n\n'
                       'TRANSITION: Here are the ten.'),
         de=dict(eyebrow='Wie jedes Prinzip funktioniert', title='Jedes Prinzip ist ein Versprechen mit einer Regel dahinter',
                 items=[('Versprechen', 'Was wir sagen', '„Ihr Geld ist bei uns sicher.“'),
                        ('Regel', 'Was wir tun', 'Zwei Unterschriften für jede Zahlung und jeden Monat ein Geldbericht.'),
                        ('Vertrauen', 'Was Mitglieder spüren', '„Ich kann es selbst prüfen.“')],
                 band='Ein Versprechen ohne Regel sind nur Worte. Eine Regel ohne Versprechen hat kein Herz.',
                 notes='ERÖFFNUNG: Jedes unserer zehn Prinzipien ist gleich aufgebaut.\n\n'
                       '[KLICK] VERSPRECHEN: Zuerst ein Versprechen – was wir sagen. Zum Beispiel: „Ihr Geld ist bei uns sicher.“ Viele Gruppen hören hier auf. Schöne Worte, nichts dahinter.\n\n'
                       '[KLICK] REGEL: Zweitens eine Regel – was wir wirklich tun. Zwei Personen unterschreiben jede Zahlung, und jeden Monat gibt es einen Geldbericht, den jedes Mitglied lesen kann.\n\n'
                       '[KLICK] VERTRAUEN: Wenn Versprechen und Regel zusammenkommen, entsteht etwas Neues: Vertrauen. Kein blindes Vertrauen – sondern Vertrauen, das Sie selbst prüfen können.\n\n'
                       '[KLICK] KERNAUSSAGE: Ein Versprechen ohne Regel sind nur Worte. Eine Regel ohne Versprechen hat kein Herz. Deshalb hat jedes Prinzip heute beides.\n\n'
                       'ÜBERLEITUNG: Hier sind die zehn.'),
         fr=dict(eyebrow='Comment fonctionne chaque principe', title='Chaque principe est une promesse avec une règle derrière',
                 items=[('Promesse', 'Ce que nous disons', '« Votre argent est en sécurité chez nous. »'),
                        ('Règle', 'Ce que nous faisons', 'Deux signatures pour chaque paiement et un rapport financier chaque mois.'),
                        ('Confiance', 'Ce que ressentent les membres', '« Je peux le vérifier moi-même. »')],
                 band='Une promesse sans règle, ce ne sont que des mots. Une règle sans promesse n’a pas de cœur.',
                 notes='OUVERTURE : Chacun de nos dix principes est construit de la même façon.\n\n'
                       '[CLIC] PROMESSE : D’abord une promesse – ce que nous disons. Par exemple : « Votre argent est en sécurité chez nous. » Beaucoup de groupes s’arrêtent là. De belles paroles, rien derrière.\n\n'
                       '[CLIC] RÈGLE : Ensuite une règle – ce que nous faisons vraiment. Deux personnes signent chaque paiement, et chaque mois il y a un rapport financier que chaque membre peut lire.\n\n'
                       '[CLIC] CONFIANCE : Quand la promesse et la règle se rencontrent, quelque chose de nouveau apparaît : la confiance. Pas une confiance aveugle – une confiance que vous pouvez vérifier vous-même.\n\n'
                       '[CLIC] POINT CLÉ : Une promesse sans règle, ce ne sont que des mots. Une règle sans promesse n’a pas de cœur. C’est pourquoi chaque principe aujourd’hui a les deux.\n\n'
                       'TRANSITION : Voici les dix.')),
    dict(layout='overview',
         en=dict(eyebrow='Our ten principles', title='Ten principles, one network',
                 quote='Igwebuike', trans='There is strength in numbers.', origin='Igbo saying',
                 notes='OPENING: Here are all ten on one page. Do not try to remember them now – we will go through them one by one.\n\n'
                       '[CLICK] (The ten cards appear one after the other.) You can see three groups. Principles 1, 2 and 5 protect what is yours: your shop, your money and your data. Principles 3, 6, 7 and 8 are about how we treat each other. And principles 4, 9 and 10 are about how the network grows and is led.\n\n'
                       '[CLICK] SAYING: The Igbo have a name for this idea: Igwebuike – there is strength in numbers. But numbers alone are not enough. Numbers become strength only when they trust each other.\n\n'
                       'TRANSITION: Let us start with the most important one for every owner.'),
         de=dict(eyebrow='Unsere zehn Prinzipien', title='Zehn Prinzipien, ein Netzwerk',
                 quote='Igwebuike', trans='In der Menge liegt die Kraft.', origin='Ausdruck der Igbo',
                 notes='ERÖFFNUNG: Hier sind alle zehn auf einer Seite. Versuchen Sie nicht, sie sich jetzt zu merken – wir gehen sie einzeln durch.\n\n'
                       '[KLICK] (Die zehn Karten erscheinen nacheinander.) Sie sehen drei Gruppen. Die Prinzipien 1, 2 und 5 schützen, was Ihnen gehört: Ihren Laden, Ihr Geld und Ihre Daten. Die Prinzipien 3, 6, 7 und 8 handeln davon, wie wir miteinander umgehen. Und die Prinzipien 4, 9 und 10 handeln davon, wie das Netzwerk wächst und geführt wird.\n\n'
                       '[KLICK] SPRICHWORT: Die Igbo haben einen Namen für diese Idee: Igwebuike – in der Menge liegt die Kraft. Aber die Menge allein reicht nicht. Eine Menge wird erst zur Kraft, wenn sie einander vertraut.\n\n'
                       'ÜBERLEITUNG: Beginnen wir mit dem wichtigsten Prinzip für jeden Inhaber.'),
         fr=dict(eyebrow='Nos dix principes', title='Dix principes, un réseau',
                 quote='Igwebuike', trans='L’union fait la force.', origin='Expression igbo',
                 notes='OUVERTURE : Voici les dix sur une seule page. N’essayez pas de les retenir maintenant – nous allons les voir un par un.\n\n'
                       '[CLIC] (Les dix cartes apparaissent l’une après l’autre.) Vous voyez trois groupes. Les principes 1, 2 et 5 protègent ce qui est à vous : votre boutique, votre argent et vos données. Les principes 3, 6, 7 et 8 parlent de la façon dont nous nous traitons. Et les principes 4, 9 et 10 parlent de la façon dont le réseau grandit et est dirigé.\n\n'
                       '[CLIC] PROVERBE : Les Igbo ont un nom pour cette idée : Igwebuike – l’union fait la force. Mais le nombre seul ne suffit pas. Le nombre devient une force seulement quand on se fait confiance.\n\n'
                       'TRANSITION : Commençons par le plus important pour chaque commerçant.')),
    dict(layout='principles'),
    dict(layout='steps',
         en=dict(eyebrow='From paper to practice', title='How we bring the principles to life',
                 steps=[('Discuss', 'The founding circle reads them, asks questions and changes them.'),
                        ('Vote', 'Members vote on the final version. One member, one vote.'),
                        ('Sign', 'Every member and every leader signs the pledge.'),
                        ('Start each meeting', 'Five minutes on one principle: a story or a question.'),
                        ('Decide with them', 'Big decisions are checked: which principles does this touch?'),
                        ('Review every year', 'Are they still right? Changes only by a members’ vote.')],
                 notes='OPENING: Principles only work when they are used. Here is how we make sure that happens.\n\n'
                       '[CLICK] DISCUSS: First, the founding circle reads these principles, asks questions and changes them. What you see today is a draft.\n\n'
                       '[CLICK] VOTE: Then the members vote on the final version. One member, one vote.\n\n'
                       '[CLICK] SIGN: Every member and every leader signs the pledge – me first.\n\n'
                       '[CLICK] MEETINGS: Every meeting starts with five minutes on one principle: a short story, or a question like “Where did we keep our word this month?”\n\n'
                       '[CLICK] DECISIONS: Every big decision is checked: which of our principles does this touch? Does it respect them?\n\n'
                       '[CLICK] REVIEW: Once a year we ask: are the principles still right? They can change – but only by a vote of the members, never by one person.\n\n'
                       'TRANSITION: And what happens when someone breaks a principle?'),
         de=dict(eyebrow='Vom Papier in die Praxis', title='So bringen wir die Prinzipien ins Leben',
                 steps=[('Besprechen', 'Der Gründungskreis liest sie, stellt Fragen und ändert sie.'),
                        ('Abstimmen', 'Die Mitglieder stimmen über die Endfassung ab. Ein Mitglied, eine Stimme.'),
                        ('Unterschreiben', 'Jedes Mitglied und jede Leitung unterschreibt das Versprechen.'),
                        ('Jedes Treffen beginnen', 'Fünf Minuten zu einem Prinzip: eine Geschichte oder eine Frage.'),
                        ('Danach entscheiden', 'Große Entscheidungen werden geprüft: Welche Prinzipien berührt das?'),
                        ('Jährlich überprüfen', 'Stimmen sie noch? Änderungen nur durch Abstimmung der Mitglieder.')],
                 notes='ERÖFFNUNG: Prinzipien wirken nur, wenn man sie benutzt. So sorgen wir dafür.\n\n'
                       '[KLICK] BESPRECHEN: Zuerst liest der Gründungskreis diese Prinzipien, stellt Fragen und ändert sie. Was Sie heute sehen, ist ein Entwurf.\n\n'
                       '[KLICK] ABSTIMMEN: Dann stimmen die Mitglieder über die Endfassung ab. Ein Mitglied, eine Stimme.\n\n'
                       '[KLICK] UNTERSCHREIBEN: Jedes Mitglied und jede Leitung unterschreibt das Versprechen – ich zuerst.\n\n'
                       '[KLICK] TREFFEN: Jedes Treffen beginnt mit fünf Minuten zu einem Prinzip: eine kurze Geschichte oder eine Frage wie „Wo haben wir diesen Monat unser Wort gehalten?“\n\n'
                       '[KLICK] ENTSCHEIDUNGEN: Jede große Entscheidung wird geprüft: Welche unserer Prinzipien berührt das? Respektiert sie sie?\n\n'
                       '[KLICK] ÜBERPRÜFEN: Einmal im Jahr fragen wir: Stimmen die Prinzipien noch? Sie können sich ändern – aber nur durch eine Abstimmung der Mitglieder, nie durch eine einzelne Person.\n\n'
                       'ÜBERLEITUNG: Und was passiert, wenn jemand ein Prinzip bricht?'),
         fr=dict(eyebrow='Du papier à la pratique', title='Comment nous faisons vivre les principes',
                 steps=[('Discuter', 'Le cercle fondateur les lit, pose des questions et les modifie.'),
                        ('Voter', 'Les membres votent la version finale. Un membre, une voix.'),
                        ('Signer', 'Chaque membre et chaque responsable signe l’engagement.'),
                        ('Ouvrir chaque réunion', 'Cinq minutes sur un principe : une histoire ou une question.'),
                        ('Décider avec eux', 'Les grandes décisions sont vérifiées : quels principes cela touche-t-il ?'),
                        ('Revoir chaque année', 'Sont-ils toujours justes ? Changements seulement par vote des membres.')],
                 notes='OUVERTURE : Les principes ne marchent que si on les utilise. Voici comment nous nous en assurons.\n\n'
                       '[CLIC] DISCUTER : D’abord, le cercle fondateur lit ces principes, pose des questions et les modifie. Ce que vous voyez aujourd’hui est un projet.\n\n'
                       '[CLIC] VOTER : Ensuite, les membres votent la version finale. Un membre, une voix.\n\n'
                       '[CLIC] SIGNER : Chaque membre et chaque responsable signe l’engagement – moi en premier.\n\n'
                       '[CLIC] RÉUNIONS : Chaque réunion commence par cinq minutes sur un principe : une courte histoire, ou une question comme « Où avons-nous tenu parole ce mois-ci ? »\n\n'
                       '[CLIC] DÉCISIONS : Chaque grande décision est vérifiée : quels principes cela touche-t-il ? Les respecte-t-elle ?\n\n'
                       '[CLIC] REVUE : Une fois par an, nous demandons : les principes sont-ils toujours justes ? Ils peuvent changer – mais seulement par un vote des membres, jamais par une seule personne.\n\n'
                       'TRANSITION : Et que se passe-t-il quand quelqu’un ne respecte pas un principe ?')),
    dict(layout='broken',
         en=dict(eyebrow='When a principle is broken', title='Fair, clear and the same for everyone',
                 stages=[('1  Talk', 'Someone from the circle talks to the person privately. Most problems end here.'),
                         ('2  Written warning', 'If it happens again: a written note, with a clear way to put it right.'),
                         ('3  Pause or exit', 'For serious or repeated breaks, the members’ meeting decides.')],
                 band='Always: the person is heard first. The same rules apply to everyone – the founder too.',
                 notes='OPENING: People make mistakes. Principles only mean something if we also agree what happens when one is broken.\n\n'
                       '[CLICK] TALK: Step one is always a private talk. Someone from the circle talks to the person – not in the WhatsApp group, not in front of others. Most problems end here.\n\n'
                       '[CLICK] WARNING: If it happens again, there is a written note – with a clear way to put it right.\n\n'
                       '[CLICK] PAUSE OR EXIT: Only for serious or repeated breaks – for example, money that is missing – the members’ meeting decides about a pause or an exit. Not one person alone.\n\n'
                       '[CLICK] KEY MESSAGE: At every step, the person is heard first. And the same rules apply to everyone – the founder too.\n\n'
                       'TRANSITION: Which brings me to my own promise.'),
         de=dict(eyebrow='Wenn ein Prinzip gebrochen wird', title='Fair, klar und für alle gleich',
                 stages=[('1  Gespräch', 'Jemand aus dem Kreis spricht unter vier Augen mit der Person. Die meisten Probleme enden hier.'),
                         ('2  Schriftliche Ermahnung', 'Wenn es wieder passiert: eine schriftliche Notiz, mit einem klaren Weg, es gutzumachen.'),
                         ('3  Pause oder Austritt', 'Bei schweren oder wiederholten Brüchen entscheidet die Mitgliederversammlung.')],
                 band='Immer gilt: Die Person wird zuerst angehört. Für alle gelten dieselben Regeln – auch für den Gründer.',
                 notes='ERÖFFNUNG: Menschen machen Fehler. Prinzipien bedeuten nur etwas, wenn wir uns auch einigen, was passiert, wenn eins gebrochen wird.\n\n'
                       '[KLICK] GESPRÄCH: Schritt eins ist immer ein Gespräch unter vier Augen. Jemand aus dem Kreis spricht mit der Person – nicht in der WhatsApp-Gruppe, nicht vor anderen. Die meisten Probleme enden hier.\n\n'
                       '[KLICK] ERMAHNUNG: Wenn es wieder passiert, gibt es eine schriftliche Notiz – mit einem klaren Weg, es gutzumachen.\n\n'
                       '[KLICK] PAUSE ODER AUSTRITT: Nur bei schweren oder wiederholten Brüchen – zum Beispiel wenn Geld fehlt – entscheidet die Mitgliederversammlung über eine Pause oder einen Austritt. Nicht eine Person allein.\n\n'
                       '[KLICK] KERNAUSSAGE: Bei jedem Schritt wird die Person zuerst angehört. Und für alle gelten dieselben Regeln – auch für den Gründer.\n\n'
                       'ÜBERLEITUNG: Und damit komme ich zu meinem eigenen Versprechen.'),
         fr=dict(eyebrow='Quand un principe n’est pas respecté', title='Juste, clair et pareil pour tous',
                 stages=[('1  Discussion', 'Une personne du cercle parle en privé avec la personne concernée. La plupart des problèmes s’arrêtent là.'),
                         ('2  Avertissement écrit', 'Si cela se répète : une note écrite, avec un moyen clair de réparer.'),
                         ('3  Pause ou départ', 'Pour les manquements graves ou répétés, l’assemblée des membres décide.')],
                 band='Toujours : la personne est d’abord écoutée. Les mêmes règles valent pour tous – le fondateur aussi.',
                 notes='OUVERTURE : Les gens font des erreurs. Les principes n’ont de sens que si nous décidons aussi ce qui se passe quand l’un d’eux n’est pas respecté.\n\n'
                       '[CLIC] DISCUSSION : La première étape est toujours une discussion privée. Une personne du cercle parle avec la personne concernée – pas dans le groupe WhatsApp, pas devant les autres. La plupart des problèmes s’arrêtent là.\n\n'
                       '[CLIC] AVERTISSEMENT : Si cela se répète, il y a une note écrite – avec un moyen clair de réparer.\n\n'
                       '[CLIC] PAUSE OU DÉPART : Seulement pour les manquements graves ou répétés – par exemple de l’argent qui manque – l’assemblée des membres décide d’une pause ou d’un départ. Pas une seule personne.\n\n'
                       '[CLIC] POINT CLÉ : À chaque étape, la personne est d’abord écoutée. Et les mêmes règles valent pour tous – le fondateur aussi.\n\n'
                       'TRANSITION : Ce qui m’amène à ma propre promesse.')),
    dict(layout='founder',
         en=dict(eyebrow='My promise to you', title='The founder goes first', subtitle='Murdock Emisembe · founder',
                 points=[('I show my money first', 'AfroKauf shows its own costs and income before asking anyone else to.'),
                         ('I have one vote', 'Like every member – and I stand for election like everyone else.'),
                         ('I answer every quarter', 'What I did, what worked and what did not – in writing.'),
                         ('I sign first', 'I will be the first to sign these principles.')],
                 quote='I am not asking you to trust me. I am asking you to check me.',
                 notes='OPENING: I have asked a lot from you today. So it is fair that I say what I promise you.\n\n'
                       '[CLICK] MONEY: I show my money first. AfroKauf will show its own costs and income before I ask any member to share anything.\n\n'
                       '[CLICK] ONE VOTE: I have one vote – like every member. And I stand for election like everyone else. If the members want someone else, that is their right.\n\n'
                       '[CLICK] REPORTS: Every quarter I answer in writing: what I did, what worked and what did not.\n\n'
                       '[CLICK] SIGN: And I will be the first to sign these principles.\n\n'
                       '[CLICK] KEY MESSAGE: (Say slowly.) I am not asking you to trust me. I am asking you to check me.\n\n'
                       'TRANSITION: Let me end with the idea behind all of this.'),
         de=dict(eyebrow='Mein Versprechen an Sie', title='Der Gründer geht voran', subtitle='Murdock Emisembe · Gründer',
                 points=[('Ich zeige mein Geld zuerst', 'AfroKauf zeigt die eigenen Kosten und Einnahmen, bevor wir andere darum bitten.'),
                         ('Ich habe eine Stimme', 'Wie jedes Mitglied – und ich stelle mich zur Wahl wie alle anderen.'),
                         ('Ich berichte jedes Quartal', 'Was ich getan habe, was geklappt hat und was nicht – schriftlich.'),
                         ('Ich unterschreibe zuerst', 'Ich werde der Erste sein, der diese Prinzipien unterschreibt.')],
                 quote='Ich bitte Sie nicht, mir zu vertrauen. Ich bitte Sie, mich zu prüfen.',
                 notes='ERÖFFNUNG: Ich habe heute viel von Ihnen verlangt. Also ist es fair, dass ich sage, was ich Ihnen verspreche.\n\n'
                       '[KLICK] GELD: Ich zeige mein Geld zuerst. AfroKauf zeigt die eigenen Kosten und Einnahmen, bevor ich irgendein Mitglied bitte, etwas zu teilen.\n\n'
                       '[KLICK] EINE STIMME: Ich habe eine Stimme – wie jedes Mitglied. Und ich stelle mich zur Wahl wie alle anderen. Wenn die Mitglieder jemand anderen wollen, ist das ihr Recht.\n\n'
                       '[KLICK] BERICHTE: Jedes Quartal antworte ich schriftlich: was ich getan habe, was geklappt hat und was nicht.\n\n'
                       '[KLICK] UNTERSCHRIFT: Und ich werde der Erste sein, der diese Prinzipien unterschreibt.\n\n'
                       '[KLICK] KERNAUSSAGE: (Langsam sprechen.) Ich bitte Sie nicht, mir zu vertrauen. Ich bitte Sie, mich zu prüfen.\n\n'
                       'ÜBERLEITUNG: Ich möchte mit der Idee hinter all dem schließen.'),
         fr=dict(eyebrow='Ma promesse envers vous', title='Le fondateur passe en premier', subtitle='Murdock Emisembe · fondateur',
                 points=[('Je montre mon argent d’abord', 'AfroKauf montre ses propres coûts et revenus avant de le demander à qui que ce soit.'),
                         ('J’ai une voix', 'Comme chaque membre – et je me présente aux élections comme tout le monde.'),
                         ('Je rends compte chaque trimestre', 'Ce que j’ai fait, ce qui a marché et ce qui n’a pas marché – par écrit.'),
                         ('Je signe en premier', 'Je serai le premier à signer ces principes.')],
                 quote='Je ne vous demande pas de me faire confiance. Je vous demande de me contrôler.',
                 notes='OUVERTURE : Je vous ai beaucoup demandé aujourd’hui. Il est donc juste que je dise ce que je vous promets.\n\n'
                       '[CLIC] L’ARGENT : Je montre mon argent d’abord. AfroKauf montrera ses propres coûts et revenus avant que je demande à un membre de partager quoi que ce soit.\n\n'
                       '[CLIC] UNE VOIX : J’ai une voix – comme chaque membre. Et je me présente aux élections comme tout le monde. Si les membres veulent quelqu’un d’autre, c’est leur droit.\n\n'
                       '[CLIC] RAPPORTS : Chaque trimestre, je réponds par écrit : ce que j’ai fait, ce qui a marché et ce qui n’a pas marché.\n\n'
                       '[CLIC] SIGNATURE : Et je serai le premier à signer ces principes.\n\n'
                       '[CLIC] POINT CLÉ : (Parler lentement.) Je ne vous demande pas de me faire confiance. Je vous demande de me contrôler.\n\n'
                       'TRANSITION : Je voudrais terminer avec l’idée derrière tout cela.')),
    dict(layout='motto',
         en=dict(eyebrow='The idea behind it all', motto='If you want to go fast, go alone. If you want to go far, go together.', origin='African proverb',
                 sayings=[('“When spider webs unite, they can tie up a lion.”', 'Ethiopian proverb'),
                          ('“Umuntu ngumuntu ngabantu.” – A person is a person through other people.', 'Zulu saying (Ubuntu)')],
                 notes='OPENING: (Pause before you speak.)\n\n'
                       '[CLICK] MOTTO: You all know this one: “If you want to go fast, go alone. If you want to go far, go together.” Alone, each of us has been fast – we opened shops, we survived. Now we want to go far.\n\n'
                       '[CLICK] SPIDER WEBS: The Ethiopians say: “When spider webs unite, they can tie up a lion.” Each web alone is thin. Together they are strong enough for the biggest problem.\n\n'
                       '[CLICK] UBUNTU: And the Zulu word Ubuntu: “A person is a person through other people.” A shop is strong through other shops.\n\n'
                       'TRANSITION: So what happens next?'),
         de=dict(eyebrow='Die Idee hinter allem', motto='Wenn du schnell gehen willst, geh allein. Wenn du weit gehen willst, geh gemeinsam.', origin='Afrikanisches Sprichwort',
                 sayings=[('„Wenn sich Spinnennetze vereinen, können sie einen Löwen fesseln.“', 'Äthiopisches Sprichwort'),
                          ('„Umuntu ngumuntu ngabantu.“ – Ein Mensch ist Mensch durch andere Menschen.', 'Ausdruck der Zulu (Ubuntu)')],
                 notes='ERÖFFNUNG: (Kurze Pause, bevor Sie sprechen.)\n\n'
                       '[KLICK] MOTTO: Sie alle kennen diesen Satz: „Wenn du schnell gehen willst, geh allein. Wenn du weit gehen willst, geh gemeinsam.“ Allein war jeder von uns schnell – wir haben Läden eröffnet, wir haben überlebt. Jetzt wollen wir weit gehen.\n\n'
                       '[KLICK] SPINNENNETZE: Die Äthiopier sagen: „Wenn sich Spinnennetze vereinen, können sie einen Löwen fesseln.“ Jedes Netz allein ist dünn. Zusammen sind sie stark genug für das größte Problem.\n\n'
                       '[KLICK] UBUNTU: Und das Zulu-Wort Ubuntu: „Ein Mensch ist Mensch durch andere Menschen.“ Ein Laden ist stark durch andere Läden.\n\n'
                       'ÜBERLEITUNG: Wie geht es also weiter?'),
         fr=dict(eyebrow='L’idée derrière tout cela', motto='Seul, on va plus vite. Ensemble, on va plus loin.', origin='Proverbe africain',
                 sayings=[('« Quand les toiles d’araignée s’unissent, elles peuvent attacher un lion. »', 'Proverbe éthiopien'),
                          ('« Umuntu ngumuntu ngabantu. » – Une personne est une personne grâce aux autres.', 'Expression zouloue (Ubuntu)')],
                 notes='OUVERTURE : (Faire une petite pause avant de parler.)\n\n'
                       '[CLIC] DEVISE : Vous connaissez tous cette phrase : « Seul, on va plus vite. Ensemble, on va plus loin. » Seuls, nous avons tous été rapides – nous avons ouvert des boutiques, nous avons survécu. Maintenant, nous voulons aller loin.\n\n'
                       '[CLIC] TOILES D’ARAIGNÉE : Les Éthiopiens disent : « Quand les toiles d’araignée s’unissent, elles peuvent attacher un lion. » Chaque toile seule est fine. Ensemble, elles sont assez fortes pour le plus grand problème.\n\n'
                       '[CLIC] UBUNTU : Et le mot zoulou Ubuntu : « Une personne est une personne grâce aux autres. » Une boutique est forte grâce aux autres boutiques.\n\n'
                       'TRANSITION : Alors, quelle est la suite ?')),
    dict(layout='next',
         en=dict(eyebrow='What happens next', title='Read them. Change them. Vote. Sign.',
                 steps=[('Read', 'Take the principles home. Read them with your family and your staff.'),
                        ('Change', 'Tell us what is missing or wrong. Every comment is read.'),
                        ('Vote', 'At the next founding circle meeting we vote on the final version.'),
                        ('Sign', 'Members sign the pledge. From then on, the principles guide everything we do.')],
                 closing='Questions? Talk to us after this meeting – or book a free call on our website (“Book a time”).',
                 notes='OPENING: Here is what I ask from you now.\n\n'
                       '[CLICK] READ: Take the principles home – you get them as a document. Read them with your family and your staff.\n\n'
                       '[CLICK] CHANGE: Tell us what is missing or wrong. Every comment will be read, and you will see what we changed.\n\n'
                       '[CLICK] VOTE: At the next meeting of the founding circle, we vote on the final version.\n\n'
                       '[CLICK] SIGN: Then the members sign the pledge. From that day on, these principles guide everything we do.\n\n'
                       '[CLICK] CLOSING: Thank you. I am here for your questions now – or book a free call on our website. (Hand out the principles document.)'),
         de=dict(eyebrow='Wie es weitergeht', title='Lesen. Ändern. Abstimmen. Unterschreiben.',
                 steps=[('Lesen', 'Nehmen Sie die Prinzipien mit nach Hause. Lesen Sie sie mit Familie und Personal.'),
                        ('Ändern', 'Sagen Sie uns, was fehlt oder falsch ist. Jeder Kommentar wird gelesen.'),
                        ('Abstimmen', 'Beim nächsten Treffen des Gründungskreises stimmen wir über die Endfassung ab.'),
                        ('Unterschreiben', 'Die Mitglieder unterschreiben das Versprechen. Ab dann leiten die Prinzipien alles, was wir tun.')],
                 closing='Fragen? Sprechen Sie uns nach dem Treffen an – oder buchen Sie ein kostenloses Gespräch auf unserer Website („Termin buchen“).',
                 notes='ERÖFFNUNG: Darum bitte ich Sie jetzt.\n\n'
                       '[KLICK] LESEN: Nehmen Sie die Prinzipien mit nach Hause – Sie bekommen sie als Dokument. Lesen Sie sie mit Ihrer Familie und Ihrem Personal.\n\n'
                       '[KLICK] ÄNDERN: Sagen Sie uns, was fehlt oder falsch ist. Jeder Kommentar wird gelesen, und Sie sehen, was wir geändert haben.\n\n'
                       '[KLICK] ABSTIMMEN: Beim nächsten Treffen des Gründungskreises stimmen wir über die Endfassung ab.\n\n'
                       '[KLICK] UNTERSCHREIBEN: Dann unterschreiben die Mitglieder das Versprechen. Ab diesem Tag leiten diese Prinzipien alles, was wir tun.\n\n'
                       '[KLICK] SCHLUSS: Vielen Dank. Ich bin jetzt für Ihre Fragen da – oder buchen Sie ein kostenloses Gespräch auf unserer Website. (Das Prinzipien-Dokument verteilen.)'),
         fr=dict(eyebrow='La suite', title='Les lire. Les changer. Voter. Signer.',
                 steps=[('Lire', 'Emportez les principes chez vous. Lisez-les avec votre famille et votre personnel.'),
                        ('Changer', 'Dites-nous ce qui manque ou ce qui est faux. Chaque commentaire est lu.'),
                        ('Voter', 'À la prochaine réunion du cercle fondateur, nous votons la version finale.'),
                        ('Signer', 'Les membres signent l’engagement. À partir de là, les principes guident tout ce que nous faisons.')],
                 closing='Des questions ? Parlez-nous après la réunion – ou réservez un appel gratuit sur notre site (« Prendre rendez-vous »).',
                 notes='OUVERTURE : Voici ce que je vous demande maintenant.\n\n'
                       '[CLIC] LIRE : Emportez les principes chez vous – vous les recevez sous forme de document. Lisez-les avec votre famille et votre personnel.\n\n'
                       '[CLIC] CHANGER : Dites-nous ce qui manque ou ce qui est faux. Chaque commentaire sera lu, et vous verrez ce que nous avons changé.\n\n'
                       '[CLIC] VOTER : À la prochaine réunion du cercle fondateur, nous votons la version finale.\n\n'
                       '[CLIC] SIGNER : Ensuite, les membres signent l’engagement. À partir de ce jour, ces principes guident tout ce que nous faisons.\n\n'
                       '[CLIC] CONCLUSION : Merci. Je suis là pour vos questions maintenant – ou réservez un appel gratuit sur notre site. (Distribuer le document des principes.)')),
]

# ------------------------------------------------------------------ extra text for the charter document
CHARTER = {
    'en': dict(title='AfroKauf Verbund – Our Unity Principles', status='Draft for discussion in the founding circle · version 1',
               intro=['These ten principles describe how we work together in the AfroKauf network. They are promises – and every promise has a rule behind it, so that every member can check that it is kept.',
                      'Many of us have been let down by groups before: money that disappeared, leaders who served themselves, neighbours who undercut each other. These principles are our answer. They apply to every member and every leader – the founder too.',
                      'This is a draft. Please read it, write your comments in the margin, and bring them to the next meeting. The members vote on the final version.'],
               overview='The ten principles at a glance', col=('No.', 'Principle', 'In one sentence'),
               groups='Three groups: principles 1, 2 and 5 protect what is yours. Principles 3, 6, 7 and 8 are about how we treat each other. Principles 4, 9 and 10 are about how the network grows and is led.',
               detail='The principles in detail', question='Question to think about',
               life='How we bring the principles to life', broken='When a principle is broken', founder='The founder’s promise',
               change='How the principles can change',
               change_text=['The principles are reviewed once a year at the members’ meeting.', 'Any member can propose a change in writing.',
                            'A change needs a vote of the members’ meeting. (Proposal for the founding circle to decide: a two-thirds majority of the votes cast.)',
                            'No single person – not the founder, not a coordinator – can change the principles alone.'],
               pledge='My pledge',
               pledge_text='I have read the AfroKauf Unity Principles. I promise to live by them in my shop, in our meetings and in our group chats. I know that they apply to me in the same way as to every other member and every leader. If I break a principle, I will listen, and I will put it right.',
               sign=['Name', 'Shop', 'City', 'Date', 'Signature'],
               footer='AfroKauf Verbund · Unity Principles · draft'),
    'de': dict(title='AfroKauf Verbund – Unsere Einheitsprinzipien', status='Entwurf zur Besprechung im Gründungskreis · Version 1',
               intro=['Diese zehn Prinzipien beschreiben, wie wir im AfroKauf-Netzwerk zusammenarbeiten. Sie sind Versprechen – und hinter jedem Versprechen steht eine Regel, damit jedes Mitglied prüfen kann, dass es gehalten wird.',
                      'Viele von uns wurden schon von Gruppen enttäuscht: Geld, das verschwand, Leitende, die sich selbst dienten, Nachbarn, die sich unterboten. Diese Prinzipien sind unsere Antwort. Sie gelten für jedes Mitglied und jede Leitung – auch für den Gründer.',
                      'Dies ist ein Entwurf. Bitte lesen Sie ihn, schreiben Sie Ihre Kommentare an den Rand und bringen Sie sie zum nächsten Treffen mit. Die Mitglieder stimmen über die Endfassung ab.'],
               overview='Die zehn Prinzipien auf einen Blick', col=('Nr.', 'Prinzip', 'In einem Satz'),
               groups='Drei Gruppen: Die Prinzipien 1, 2 und 5 schützen, was Ihnen gehört. Die Prinzipien 3, 6, 7 und 8 handeln davon, wie wir miteinander umgehen. Die Prinzipien 4, 9 und 10 handeln davon, wie das Netzwerk wächst und geführt wird.',
               detail='Die Prinzipien im Einzelnen', question='Frage zum Nachdenken',
               life='So bringen wir die Prinzipien ins Leben', broken='Wenn ein Prinzip gebrochen wird', founder='Das Versprechen des Gründers',
               change='Wie sich die Prinzipien ändern können',
               change_text=['Die Prinzipien werden einmal im Jahr bei der Mitgliederversammlung überprüft.', 'Jedes Mitglied kann schriftlich eine Änderung vorschlagen.',
                            'Eine Änderung braucht eine Abstimmung der Mitgliederversammlung. (Vorschlag, über den der Gründungskreis entscheidet: Zwei-Drittel-Mehrheit der abgegebenen Stimmen.)',
                            'Keine einzelne Person – weder der Gründer noch eine Koordinatorin – kann die Prinzipien allein ändern.'],
               pledge='Mein Versprechen',
               pledge_text='Ich habe die Einheitsprinzipien von AfroKauf gelesen. Ich verspreche, nach ihnen zu handeln – in meinem Laden, in unseren Treffen und in unseren Gruppenchats. Ich weiß, dass sie für mich genauso gelten wie für jedes andere Mitglied und jede Leitung. Wenn ich ein Prinzip breche, höre ich zu und mache es wieder gut.',
               sign=['Name', 'Laden', 'Stadt', 'Datum', 'Unterschrift'],
               footer='AfroKauf Verbund · Einheitsprinzipien · Entwurf'),
    'fr': dict(title='AfroKauf Verbund – Nos principes d’unité', status='Projet à discuter dans le cercle fondateur · version 1',
               intro=['Ces dix principes décrivent comment nous travaillons ensemble dans le réseau AfroKauf. Ce sont des promesses – et derrière chaque promesse il y a une règle, pour que chaque membre puisse vérifier qu’elle est tenue.',
                      'Beaucoup d’entre nous ont déjà été déçus par des groupes : de l’argent qui a disparu, des chefs qui se servaient, des voisins qui cassaient les prix. Ces principes sont notre réponse. Ils s’appliquent à chaque membre et à chaque responsable – le fondateur aussi.',
                      'Ceci est un projet. Lisez-le, écrivez vos commentaires dans la marge et apportez-les à la prochaine réunion. Les membres votent la version finale.'],
               overview='Les dix principes en un coup d’œil', col=('N°', 'Principe', 'En une phrase'),
               groups='Trois groupes : les principes 1, 2 et 5 protègent ce qui est à vous. Les principes 3, 6, 7 et 8 parlent de la façon dont nous nous traitons. Les principes 4, 9 et 10 parlent de la façon dont le réseau grandit et est dirigé.',
               detail='Les principes en détail', question='Question à méditer',
               life='Comment nous faisons vivre les principes', broken='Quand un principe n’est pas respecté', founder='La promesse du fondateur',
               change='Comment les principes peuvent changer',
               change_text=['Les principes sont revus une fois par an à l’assemblée des membres.', 'Chaque membre peut proposer un changement par écrit.',
                            'Un changement demande un vote de l’assemblée des membres. (Proposition à décider par le cercle fondateur : une majorité des deux tiers des voix exprimées.)',
                            'Aucune personne seule – ni le fondateur, ni un coordinateur – ne peut changer les principes.'],
               pledge='Mon engagement',
               pledge_text='J’ai lu les principes d’unité d’AfroKauf. Je promets de les vivre dans ma boutique, dans nos réunions et dans nos groupes de discussion. Je sais qu’ils s’appliquent à moi de la même façon qu’à chaque autre membre et à chaque responsable. Si je ne respecte pas un principe, j’écouterai et je réparerai.',
               sign=['Nom', 'Boutique', 'Ville', 'Date', 'Signature'],
               footer='AfroKauf Verbund · Principes d’unité · projet'),
}
