"""Textes de la présentation de lancement en ligne AfroKauf (français). Le texte de l'orateur est dans 'notes'.
Chaque [CLIC] dans les notes est un clic sur la diapositive ; le builder vérifie que les deux nombres sont égaux.
Chiffres comme dans la version anglaise (Eurostat, Comext, Konzernatlas 2024, EDEKA 2025). Les écrans montrent des boutiques EXEMPLES."""

NAME = 'AfroKauf Launch (Français)'
FOOTER = 'AfroKauf Verbund · Lancement en ligne'
CLICK = '[CLIC]'
LANG = 'fr'

SLIDES = [
    # 1
    dict(layout='cover',
         title='Plus forts ensemble. Dès aujourd’hui.',
         lead='Le lancement d’AfroKauf Verbund – le réseau des boutiques, kiosques et restaurants africains en Allemagne.',
         presenter='Murdock Emisembe · Fondateur · Lancement en ligne, décembre 2026',
         notes='(Avant de commencer : caméra allumée, diapositives partagées, l’assistant surveille le chat. Sourire. Attendre une minute les retardataires.)\n\n'
               'Bonsoir à tous. Bienvenue. Karibu. Willkommen. Welcome.\n\n'
               'Merci de m’offrir votre soirée. Je sais à quel point vous travaillez dur. Six jours par semaine, parfois sept. '
               'Le fait que vous soyez là ce soir me dit déjà quelque chose : vous aussi, vous sentez que quelque chose doit changer.\n\n'
               '[CLIC] Regardez cette image. Chaque cercle est une boutique. Seule, chacune est petite. Reliées, elles deviennent quelque chose que personne ne peut ignorer. Et regardez au centre : pas une personne – notre nom commun. Cela nous appartient à tous. '
               'C’est de cela qu’il s’agit ce soir.\n\n'
               'Je m’appelle Murdock Emisembe. Dans les 35 prochaines minutes, je vais vous montrer un plan. Ensuite, vous me posez toutes les questions que vous voulez.'),
    # 2
    dict(layout='cards', dark=True,
         eyebrow='Avant de commencer',
         title='Ce soir, ce n’est pas une vente. C’est une invitation.',
         cards=[('Dites-nous où vous êtes', 'Écrivez votre ville dans le chat maintenant. Plus tard, je vous montre les chiffres de votre ville – en direct.', 'globe'),
                ('Posez toutes vos questions', 'Écrivez vos questions dans le chat à tout moment. Nous répondons à toutes à la fin.', 'talk'),
                ('Décidez vous-même', 'Personne ne doit rien signer ce soir. Écoutez, réfléchissez et choisissez votre propre étape.', 'heart')],
         notes='Avant de commencer, trois petites choses.\n\n'
               '[CLIC] Un : écrivez votre ville dans le chat, s’il vous plaît. Berlin, Hambourg, Francfort, Cologne – où que vous soyez. '
               'Ce n’est pas pour le plaisir. Plus tard ce soir, je vous montrerai de vrais chiffres pour votre ville.\n\n'
               '[CLIC] Deux : les questions. Écrivez-les dans le chat dès qu’elles viennent. Mon assistant les rassemble et nous répondons à chacune à la fin.\n\n'
               '[CLIC] Trois, et c’est important : personne ne doit rien signer ce soir. Ce n’est pas une vente. C’est une invitation. '
               'Vous écoutez, vous réfléchissez, et vous choisissez votre propre étape.\n\n'
               '(Lire deux ou trois villes du chat : « Bienvenue Hambourg ! Bienvenue Stuttgart ! »)'),
    # 3
    dict(layout='cards',
         eyebrow='Où nous en sommes',
         title='Nos boutiques sont le cœur de la communauté – mais chacune est seule',
         cards=[('Un morceau du pays', 'Les gens viennent pour la nourriture, les cheveux, la langue et les conseils. Aucune chaîne ne peut remplacer cela.', 'houses'),
                ('Petites et seules', 'Chaque boutique achète, fait sa publicité et résout ses problèmes seule – avec de longues journées et de faibles marges.', 'alone'),
                ('Forts ensemble, faibles seuls', 'Ce qu’une boutique ne peut pas faire seule, cent boutiques le font facilement.', 'people')],
         notes='Je commence par nous. Par vous.\n\n'
               '[CLIC] Nos boutiques sont plus que des boutiques. Quand quelqu’un arrive en Allemagne, où va-t-il en premier ? À la boutique africaine. '
               'Pour le goût du pays. Pour les cheveux. Pour quelqu’un qui parle sa langue. Pour un conseil. Aucun Lidl, aucun Rewe ne peut remplacer cela.\n\n'
               '[CLIC] Mais voilà le problème. Chacun de nous fait tout seul. Nous achetons seuls. Nous faisons notre publicité seuls. Nous nous battons seuls avec la paperasse. '
               'De longues journées, de faibles marges. Beaucoup d’entre vous connaissent très bien ce sentiment.\n\n'
               '[CLIC] Et voici toute l’idée en une phrase : ce qu’une boutique ne peut pas faire seule, cent boutiques le font facilement.'),
    # 4
    dict(layout='cards', cols=4,
         eyebrow='Si rien ne change',
         title='Le monde autour de nos boutiques bouge vite',
         cards=[('Les grandes chaînes arrivent', 'Les supermarchés mettent des produits africains en rayon – achetés en gros, moins cher que nous.', 'cart'),
                ('La vente en ligne livre', 'Les clients commandent en un clic. Une boutique introuvable en ligne les perd.', 'phone'),
                ('Les coûts augmentent', 'Loyer, énergie, transport et règles augmentent chaque année. Petites commandes, prix élevés.', 'coins'),
                ('Qui prendra la relève ?', 'Beaucoup de nos enfants choisissent d’autres métiers. Sans plan, la boutique ferme quand le patron s’arrête.', 'stairs')],
         notes='Maintenant, je vais être honnête avec vous, parce que vous méritez l’honnêteté.\n\n'
               '[CLIC] Les grandes chaînes arrivent. Allez chez Rewe ou Kaufland aujourd’hui : vous trouvez de la banane plantain, du gari, de l’huile de palme. Elles achètent par conteneurs. '
               'Elles paient moins cher que nous.\n\n'
               '[CLIC] La vente en ligne livre à domicile. Un clic. Si les clients ne trouvent pas votre boutique sur leur téléphone, pour eux elle n’existe pas.\n\n'
               '[CLIC] Les coûts augmentent. Loyer, énergie, transport. Chaque année. Et quand on commande petit, on paie cher.\n\n'
               '[CLIC] Et la question que personne n’aime poser : qui reprendra votre boutique un jour ? Beaucoup de nos enfants choisissent d’autres métiers. '
               'Sans plan, la boutique ferme tout simplement.\n\n'
               'Je ne dis pas cela pour vous faire peur. Je le dis parce qu’il existe une réponse. Et cette réponse existe déjà en Allemagne.'),
    # 5
    dict(layout='bignum',
         eyebrow='Qui décide de ce qui est en rayon',
         title='Qui possède le rayon possède le marché',
         big=('1995 : 55 %', '2024 : environ 88 %'),
         big_sub='part des quatre plus grands groupes dans la distribution alimentaire allemande',
         bullets=[('Quatre groupes', 'décident de ce qui se trouve dans la plupart des rayons en Allemagne – et à quel prix.'),
                  ('Les boutiques indépendantes', 'achètent seules et paient plus cher les mêmes produits.')],
         reveal='Mais regardez de plus près : le plus grand des quatre appartient à des commerçants indépendants.',
         source='Sources : Konzernatlas 2024 (Fondation Heinrich-Böll et partenaires) ; service scientifique du Bundestag (WD 5-120/24).',
         notes='Regardez ce chiffre.\n\n'
               '[CLIC] En 1995, les quatre plus grands groupes avaient 55 pour cent de la distribution alimentaire en Allemagne. Aujourd’hui : environ 88 pour cent. '
               'Presque neuf euros sur dix dépensés en alimentation vont à quatre groupes.\n\n'
               '[CLIC] Ils décident de ce qui est en rayon, et à quel prix. Et nous, les petites boutiques indépendantes, nous achetons seuls et payons plus cher.\n\n'
               '[CLIC] Mais maintenant, regardez de plus près. (Pause.) Le plus grand de ces quatre groupes – le leader du marché en Allemagne – '
               'appartient à des commerçants indépendants. De petits commerçants. Comme vous. Laissez-moi vous raconter leur histoire.'),
    # 6
    dict(layout='path',
         eyebrow='Un chemin qui a fait ses preuves',
         title='21 petites boutiques ont fondé EDEKA. Maintenant, c’est notre tour.',
         stages=[('1898 · Berlin', '21 petits épiciers achetaient chacun seul et payaient trop cher. Cela vous rappelle quelque chose ?'),
                 ('Ils se sont unis', 'Ils ont acheté ensemble, fait leur publicité ensemble et possédé leur groupe ensemble.'),
                 ('EDEKA aujourd’hui', 'Leader du marché en Allemagne – propriété d’environ 3 200 commerçants indépendants qui tiennent 5 629 magasins (2025).')],
         band='Si 21 petites boutiques l’ont fait en 1898, nous pouvons le faire en 2026. REWE a commencé de la même façon.',
         notes='Berlin, 1898. Vingt et un petits épiciers. Chacun achète seul. Chacun paie trop cher. '
               '[CLIC] Cela vous rappelle quelque chose ? (Pause.)\n\n'
               '[CLIC] Alors ils ont fait quelque chose de simple. Ils se sont unis. Ils ont acheté ensemble. Ils ont fait leur publicité ensemble. '
               'Et – c’est la clé – ils possédaient leur groupe ensemble. Personne de l’extérieur.\n\n'
               '[CLIC] Aujourd’hui, on les appelle EDEKA. Leader du marché en Allemagne. Plus de cinq mille magasins. '
               'Et toujours la propriété d’environ 3 200 commerçants indépendants. Chaque commerçant EDEKA garde sa propre boutique – mais il n’est jamais seul. '
               'REWE a commencé de la même façon.\n\n'
               '[CLIC] Alors ma question ce soir est simple : si 21 petites boutiques l’ont fait en 1898 – sans téléphone, sans internet – '
               'pourquoi ne pourrions-nous pas le faire en 2026 ?'),
    # 7
    dict(layout='numbers',
         eyebrow='Notre marché, en chiffres officiels',
         title='Nous sommes plus grands que chacun de nous ne le pense',
         items=[('712 899', 'citoyens africains vivent en Allemagne', '1er janvier 2025 · Eurostat'),
                ('2,30 Md€', 'qu’ils dépensent par an en alimentation et soins personnels', 'notre chiffre vérifié · comptes nationaux Eurostat'),
                ('+5,5 %', 'de citoyens africains en plus chaque année', 'moyenne des 5 dernières années · Eurostat'),
                ('137,7 M€', 'de produits capillaires importés en Allemagne en 2025', 'Eurostat Comext · presque rien venant d’Afrique')],
         band='Et cela ne compte que les personnes avec un passeport africain. Leurs familles, partenaires et amis viennent en plus.',
         notes='Maintenant, je vais vous montrer quelque chose qui m’a moi-même surpris. Ce ne sont pas mes estimations. Ce sont des chiffres officiels d’Eurostat.\n\n'
               '[CLIC] 712 899. C’est le nombre de citoyens africains qui vivent aujourd’hui en Allemagne. Uniquement les personnes avec un passeport africain.\n\n'
               '[CLIC] Ensemble, ils dépensent 2,3 milliards d’euros par an en alimentation et soins personnels. Des milliards. C’est notre marché vérifié.\n\n'
               '[CLIC] Et il grandit : 5,5 pour cent de plus chaque année.\n\n'
               '[CLIC] Encore un chiffre, pour les sœurs : l’Allemagne a importé l’an dernier pour 137,7 millions d’euros de produits capillaires. Une grande partie de Chine et d’Indonésie. '
               'Presque rien d’Afrique. Réfléchissez-y.\n\n'
               '[CLIC] Et n’oubliez pas : ces chiffres ne comptent que les passeports. Les Allemands d’origine africaine, les partenaires, les enfants, '
               'les amis qui aiment notre cuisine – ils viennent tous en plus. Nous ne sommes pas une petite niche. Nous sommes un vrai marché.'),
    # 8
    dict(layout='city',
         eyebrow='Votre ville',
         title='Ce que votre ville peut porter',
         lead='Ce que les citoyens africains dépensent en alimentation et soins personnels – et combien de boutiques et supermarchés africains une partie de cet argent peut faire vivre.',
         rows=[('Berlin', '148,3 M€', '119', '10'), ('Hambourg', '92,4 M€', '74', '6'), ('Munich', '75,0 M€', '60', '5'),
               ('Francfort-sur-le-Main', '71,7 M€', '57', '5'), ('Brême', '57,8 M€', '46', '4'), ('Cologne', '50,8 M€', '41', '3')],
         heads=('Ville', 'Marché par an', 'Petites boutiques possibles', 'Supermarchés possibles'),
         side=('Toute l’Allemagne', 'environ 1 838 petites boutiques', 'ou environ 153 supermarchés'),
         note='Nos hypothèses : 20 % des dépenses vont aux boutiques africaines ; une petite boutique a besoin de 250 000 € par an, un supermarché de 3 M€. '
              'Marché : Eurostat et recensement 2022. Les hypothèses se changent dans la feuille AfroKauf Market Data.',
         notes='Maintenant, votre ville. (Regarder le chat.)\n\n'
               '[CLIC] Voici les six plus grandes. Berlin : 148 millions d’euros par an. Si seulement un cinquième va aux boutiques africaines, '
               'Berlin peut faire vivre environ 119 petites boutiques. Ou environ 10 vrais supermarchés africains.\n\n'
               '(Lire le chat : « Quelqu’un a écrit Brême – Brême peut faire vivre environ 46 petites boutiques ou 4 supermarchés. »)\n\n'
               '[CLIC] Pour toute l’Allemagne : l’argent est là pour environ 1 838 petites boutiques – ou environ 153 supermarchés.\n\n'
               'Et voici mon rêve à long terme. D’abord, nous achetons ensemble. Nous grandissons ensemble. Et un jour, dans chaque ville, '
               'certains d’entre nous peuvent s’unir et ouvrir un grand supermarché africain moderne – qui nous appartient. Ce n’est pas un rêve sorti de nulle part. '
               'Les chiffres disent que l’argent est déjà là.\n\n'
               '(Si quelqu’un demande une ville absente de la diapositive : « Envoyez-moi votre ville après l’appel, je vous envoie ses chiffres demain. »)'),
    # 9
    dict(layout='numbers',
         eyebrow='Le marché que nous voulons gagner',
         title='Un marché aussi grand appartient aux boutiques organisées',
         items=[('2,30 Md€', 'tout le marché aujourd’hui, chaque année', 'alimentation et soins personnels des citoyens africains · Eurostat'),
                ('459,5 M€', 'déjà dépensés chaque année dans les boutiques africaines', 'notre estimation : environ 1 euro sur 5'),
                ('3,0 Md€', 'dans 5 ans, si la communauté continue de grandir', 'une projection, pas une promesse'),
                ('23 M€', 'par an pour nos boutiques – pour chaque 1 % du marché que nous gagnons', '1 % de 2,30 Md€')],
         band='Seule, chaque boutique reçoit un petit morceau. Organisés, nous gagnons ce marché – année après année.',
         notes='Laissez-moi le dire en une phrase : qu’est-ce que nous visons ?\n\n'
               '[CLIC] Tout le marché : 2,3 milliards d’euros. Chaque année.\n\n'
               '[CLIC] Environ un euro sur cinq va déjà aux boutiques africaines. C’est environ 460 millions d’euros par an. '
               'Mais aujourd’hui, cet argent est partagé entre des centaines de boutiques qui se battent chacune seule.\n\n'
               '[CLIC] Et le marché grandit. Si la communauté continue de grandir ainsi, ce sera environ 3 milliards d’euros dans cinq ans. '
               'C’est une projection, pas une promesse.\n\n'
               '[CLIC] Et maintenant, écoutez bien : chaque pour cent de ce marché que nous gagnons ensemble, c’est 23 millions d’euros par an – pour nos boutiques. '
               'Pas pour une chaîne. Pas pour un intermédiaire. Pour nous.\n\n'
               '[CLIC] Mais soyons clairs : nous ne pouvons gagner ce marché, et le garder, que si nous sommes organisés. '
               'Seul, chacun de nous reçoit un petit morceau. Organisés – en achetant ensemble, en étant trouvés ensemble, avec notre propre marque – nous le gagnons année après année. '
               'C’est pour cela que nous sommes là ce soir.'),
    # 10
    dict(layout='steps',
         eyebrow='Notre direction',
         title='Trois étapes – chacune construite sur la précédente',
         steps=[('Réseau', 'Se connecter et être vus', ['Être trouvés ensemble', 'Faire la publicité ensemble', 'Apprendre les uns des autres']),
                ('Coopérative', 'Posséder ensemble', ['Propriété des membres', 'Une base financière commune', 'Acheter ensemble, économiser ensemble']),
                ('Entrepôt et marque propre', 'Grandir ensemble', ['Importer ensemble', 'Nos propres produits AfroKauf', 'Livrés dans nos propres boutiques'])],
         notes='Alors, comment y arriver ? Étape par étape. Pas tout à la fois.\n\n'
               '[CLIC] Étape un, dès ce soir : le réseau. Nous nous connectons. Les clients nous trouvent ensemble. Nous faisons la publicité ensemble. Nous apprenons les uns des autres.\n\n'
               '[CLIC] Étape deux : la coopérative. Quand nous nous faisons confiance, nous le rendons officiel. Une entreprise qui appartient à ses membres – comme EDEKA. '
               'Une caisse commune. Nous achetons ensemble et nous économisons ensemble.\n\n'
               '[CLIC] Étape trois : notre propre entrepôt et notre propre marque. Nous importons ensemble d’Afrique, nous stockons ensemble, '
               'et nous vendons des produits AfroKauf dans nos propres boutiques. Et la marge reste chez nous, pas chez les intermédiaires.\n\n'
               'Chaque étape ne commence que quand la précédente fonctionne. Petit départ, petit risque.'),
    # 11
    dict(layout='overview',
         eyebrow='Ce que vous recevez comme membre',
         title='Huit choses que votre boutique reçoit dès le premier jour',
         items=[('Être trouvé', 'Votre propre page boutique en 6 langues', 'search'), ('Vendre en ligne', 'Commandes par WhatsApp ou retrait en boutique', 'cart'),
                ('Publicité commune', 'Une seule voix sur toutes les plateformes, émission en direct chaque semaine', 'mega'), ('Shop Manager', 'Stock, réassort, dates limites, chiffres', 'chart'),
                ('Application mobile', 'Scanner, réception, inventaire – en quelques secondes', 'phone'), ('Équipe de conseil', 'Des réponses simples, dans votre langue', 'talk'),
                ('Acheter ensemble', 'Meilleurs prix, meilleurs contrats', 'coins'), ('Apprendre et grandir', 'Séminaires, académie, transmission', 'book')],
         notes='Maintenant, la partie que vous attendiez : qu’est-ce que vous recevez concrètement ?\n\n'
               '[CLIC] Huit choses. Je les passe rapidement en revue, puis je vous montre les vrais écrans.\n\n'
               'Votre propre page boutique. La vente en ligne. La publicité commune. Le Shop Manager. L’application mobile. Votre propre équipe de conseil. '
               'Les achats en commun. Et apprendre ensemble.\n\n'
               'La plupart existe déjà. Je vous montre.'),
    # 12
    dict(layout='shots',
         eyebrow='Être trouvé · Vendre en ligne',
         title='Les clients trouvent votre boutique – et y commandent',
         bullets=[('Votre page boutique :', 'adresse, horaires, produits, carte et un bouton WhatsApp.'),
                  ('Les clients cherchent', 'egusi, banane plantain ou mèches à tresser et voient qui est ouvert maintenant, près de chez eux.'),
                  ('Vendre en ligne sans boutique en ligne :', 'panier, puis la commande vous arrive par WhatsApp ou e-mail. Paiement et retrait en boutique.'),
                  ('Six langues :', 'English, Deutsch, Français, Kiswahili, amharique, tigrigna.')],
         shots=[('s01_07', 'phone', 'Recherche'), ('s06_07', 'phone', 'Page boutique'), ('s07_06', 'phone', 'Produit'), ('s07_09', 'phone', 'Panier')],
         caption='Écrans avec des boutiques exemples',
         notes='[CLIC] Voici le site AfroKauf. Un client tape ce dont il a besoin – egusi, banane plantain, mèches à tresser – et choisit la ville ou « près de moi ».\n\n'
               '[CLIC] Il voit votre page boutique. Votre adresse, vos horaires, vos produits, une carte, et un bouton pour vous envoyer un WhatsApp.\n\n'
               '[CLIC] Et il peut commander. Il met des produits dans le panier, et la commande vous arrive par WhatsApp ou par e-mail. '
               'Il paie et récupère dans votre boutique. Pas de boutique en ligne. Pas de frais de paiement. Pas de nouvelles règles de caisse.\n\n'
               'Et tout cela en six langues – y compris le kiswahili, l’amharique et le tigrigna. Parce que nos clients viennent de partout.'),
    # 13
    dict(layout='shots',
         eyebrow='Publicité commune',
         title='Montrer une fois – chaque boutique est vue',
         bullets=[('Une page sur toutes les plateformes :', 'Facebook, Instagram, TikTok, YouTube, LinkedIn et WhatsApp.'),
                  ('Une émission en direct chaque semaine', 'aux couleurs d’AfroKauf : interviews de boutiques, offres, questions des commerçants.'),
                  ('Une liste d’offres chaque semaine', 'sur le site – chaque offre nomme sa boutique.'),
                  ('Coûts partagés :', 'une marque, un design, une campagne – une fraction de ce que chaque boutique paie seule.')],
         shots=[('s05_08', 'desktop', 'Émission en direct'), ('s10_10', 'phone', 'TikTok')],
         caption='Émission en direct et format mobile, prêts à l’emploi',
         notes='La publicité. La plupart d’entre nous n’ont pas le temps. Photos, publications, annonces – après une journée de 12 heures ? Impossible.\n\n'
               '[CLIC] Alors nous la faisons ensemble. Une page AfroKauf sur chaque plateforme. Une publication – et chaque boutique membre est vue.\n\n'
               '[CLIC] Une émission en direct chaque semaine, avec des interviews de nos boutiques, les offres de la semaine et vos questions.\n\n'
               '[CLIC] Et le point le plus important : nous partageons les coûts. Une marque, un design, une campagne. '
               'Seul, un bon logo, un bon prospectus, une bonne vidéo vous coûtent des centaines d’euros. Ensemble, cela coûte à chacun une fraction.'),
    # 14
    dict(layout='shots',
         eyebrow='Bonus membre · Shop Manager',
         title='Toute votre boutique au même endroit',
         bullets=[('Chaque produit', 'avec code-barres, prix, fournisseur et place en rayon.'),
                  ('Chaque matin :', 'quoi recommander, ce qui expire bientôt, ce qui ne se vend pas.'),
                  ('Vos chiffres :', 'ventes, marge, coûts, bénéfice approximatif – et ventes par mètre de rayon.'),
                  ('Pas une caisse :', 'vos ventes viennent toujours de votre caisse certifiée.')],
         shots=[('s11_04', 'desktop', 'Tableau de bord Shop Manager')],
         caption='Gestion gratuite sur Google Sheets (boutique exemple)',
         notes='[CLIC] Voici le Shop Manager AfroKauf. Chaque produit dans une liste : code-barres, prix, fournisseur, sa place dans votre rayon.\n\n'
               '[CLIC] Et chaque matin, il vous dit trois choses : ce qu’il faut recommander avant la rupture, ce qui expire bientôt pour le vendre en premier, '
               'et ce qui ne se vend pas, pour que votre argent ne dorme pas en rayon.\n\n'
               '[CLIC] Et vos chiffres : ventes, marge, coûts, bénéfice. Un carton de poisson sauvé avant la date limite – et le mois est payé.'),
    # 15
    dict(layout='shots',
         eyebrow='L’application mobile',
         title='Le travail du jour en quelques minutes, sur votre téléphone',
         bullets=[('Scanner ou taper :', 'avec l’appareil photo, une douchette ou par le nom.'),
                  ('Réception :', 'quantité, prix d’achat et date limite sur un seul écran.'),
                  ('Inventaire, casse, retours :', 'l’application calcule la différence elle-même.'),
                  ('« AfroKauf Shop » pour Android :', 'connecté en quelques secondes avec un QR code. Les iPhone utilisent l’application web.')],
         shots=[('s12_04', 'phone', 'Scanner'), ('s12_07', 'phone', 'Réception'), ('s12_10', 'phone', 'Enregistré'), ('s13_07', 'phone', 'Connexion')],
         caption='Écrans avec une boutique exemple',
         notes='[CLIC] Et voici l’application mobile. Vous ou votre personnel scannez un produit avec l’appareil photo du téléphone.\n\n'
               '[CLIC] La livraison arrive : vous tapez la quantité, le prix, la date limite. Un seul écran. Enregistré.\n\n'
               '[CLIC] Compter le rayon, la marchandise cassée, les retours – l’application fait le calcul pour vous.\n\n'
               '[CLIC] Et pour Android, il y a notre propre application, « AfroKauf Shop ». Vous scannez un QR code et vous êtes connecté. '
               'Je l’ai construite moi-même, parce que j’ai travaillé avec ces systèmes dans de grands entrepôts, et je me suis dit : nos boutiques méritent les mêmes outils.'),
    # 16
    dict(layout='advice',
         eyebrow='Votre propre équipe de conseil',
         title='Les grandes chaînes ont des consultants. Nos membres ont AfroKauf.',
         cards=[('Une question chaque mois', 'Prix, produits, stock, surface de vente, publicité ou financement – dans la formule Premium + Conseil.', 'talk'),
                ('Un rapport de marché chaque mois', 'Une page : vos clients, les prix alimentaires, l’offre d’Afrique, les devises – et trois choses à faire.', 'note'),
                ('Se comparer au réseau', 'Marges et meilleures catégories des boutiques qui partagent leurs données – affichées seulement à partir de 5 boutiques.', 'chart'),
                ('Fiscal et juridique : partenaires agréés', 'Nous vous mettons en relation avec des conseillers fiscaux et des avocats qui connaissent les petites boutiques. Nous ne donnons pas nous-mêmes de conseil fiscal ou juridique.', 'shield')],
         shot='md-report-c', shot_caption='Rapport de marché mensuel',
         notes='Maintenant, quelque chose que les grandes chaînes ont et que nous n’avons jamais eu : des consultants.\n\n'
               '[CLIC] Avec la formule Conseil, vous pouvez poser une question chaque mois. Prix, produits, stock, votre surface de vente, publicité, financement. '
               'Et vous recevez une réponse simple, dans votre langue.\n\n'
               '[CLIC] Et chaque membre Premium reçoit chaque mois un rapport de marché d’une page : vos clients, les prix alimentaires, l’offre d’Afrique, les devises – et trois choses à faire ce mois-ci.\n\n'
               '[CLIC] Vous pouvez comparer votre boutique au réseau. De façon anonyme – nous montrons des chiffres seulement quand au moins cinq boutiques partagent leurs données.\n\n'
               '[CLIC] Et pour les questions fiscales et juridiques, nous vous mettons en relation avec des conseillers fiscaux et des avocats agréés. Nous ne jouons pas aux avocats.\n\n'
               'J’utilise les mêmes méthodes que les grands cabinets : de vraies données, des comparaisons, des rapports clairs. La différence : je connais nos boutiques.'),
    # 17
    dict(layout='shots',
         eyebrow='Acheter ensemble',
         title='Même produit, prix différents – voilà notre économie',
         bullets=[('Qui :', '3 à 5 boutiques dans une ville commencent ensemble.'),
                  ('Quoi :', 'les produits où l’économie est la plus grande, par exemple gari, huile de palme, Malta.'),
                  ('Comment :', 'AfroKauf négocie ; chaque boutique commande et paie le fournisseur directement.'),
                  ('Meilleurs contrats :', 'énergie, assurance, terminaux de paiement et transport – négociés pour tous les membres à la fois.'),
                  ('Notre règle :', 'nous partageons les achats et la publicité – jamais les prix de vente. Vos prix restent votre décision.')],
         shots=[('s15_06', 'desktop', 'AfroKauf Hub : un produit, prix comparés')],
         caption='Le Hub compare les prix d’achat des boutiques (données exemples)',
         notes='[CLIC] Acheter ensemble commence petit : trois à cinq boutiques dans une ville.\n\n'
               '[CLIC] Nous commençons par les produits où l’économie est la plus grande. Gari. Huile de palme. Malta. Le Hub nous montre : même produit, prix différents.\n\n'
               '[CLIC] AfroKauf négocie. Chaque boutique commande et paie toujours le fournisseur directement. Personne ne garde votre argent.\n\n'
               '[CLIC] Et pas seulement la marchandise : énergie, assurance, terminaux de paiement, transport. Une négociation pour tous les membres.\n\n'
               '[CLIC] Et une règle que nous ne cassons jamais : nous partageons les achats et la publicité. Jamais les prix de vente. Vos prix restent votre décision. '
               'C’est juste, et c’est aussi la loi.'),
    # 18
    dict(layout='cards', cols=3,
         eyebrow='De mon expérience à votre boutique',
         title='Plus d’aide pour chaque boutique membre',
         cards=[('Contrôle de la surface de vente', 'Où sont vos produits, ventes par mètre de rayon, ce qu’il faut déplacer – comme les grands distributeurs planifient leurs magasins.', 'shop'),
                ('Contrôle fournisseurs et importation', 'Qualité, bons de livraison, marchandise abîmée – et une liste de contrôle pour les étiquettes alimentaires allemandes.', 'check'),
                ('Prêt pour la banque', 'Un plan d’affaires simple et de l’aide pour les dossiers de microcrédit ou de banque.', 'coins'),
                ('Où ouvrir la prochaine boutique', 'Rapports par ville : taille de la communauté, marché et nombre de boutiques possibles.', 'compass'),
                ('Guide personnel et salaire minimum', 'Horaires, salaire minimum actuel, règles simples – avec des avocats pour la partie juridique.', 'people'),
                ('Guide des cheveux', 'Ce qui se vend, prix d’importation et marges dans l’une de nos catégories les plus fortes.', 'star')],
         notes='Et maintenant, je veux ajouter ce que j’apporte personnellement – de mon propre travail.\n\n'
               '[CLIC] J’ai travaillé chez Wayfair dans la logistique et les entrepôts, et comme auditeur qualité. Je peux donc regarder votre surface de vente '
               'comme le font les grands distributeurs : ce qui est où, ce qui se vend par mètre, ce qui doit bouger.\n\n'
               '[CLIC] Comme auditeur qualité, j’ai contrôlé des fournisseurs et des livraisons. Je peux vous aider à contrôler les vôtres – et les étiquettes alimentaires allemandes.\n\n'
               '[CLIC] J’ai étudié la finance dans une université coopérative. Je peux donc vous aider à préparer un plan d’affaires et les dossiers pour une banque ou un microcrédit.\n\n'
               '[CLIC] Avec nos données de marché, je peux vous dire où une prochaine boutique a du sens.\n\n'
               '[CLIC] J’ai étudié les politiques du travail. Je peux donc vous donner un guide simple sur le personnel et le salaire minimum – et pour la partie juridique, un avocat.\n\n'
               '[CLIC] Et un guide pour les cheveux – l’une de nos catégories les plus fortes.\n\n'
               'Le premier regard est compris dans la formule Conseil ; les travaux plus importants se font à des prix membres justes. '
               'Je veux rendre à la communauté ce que j’ai appris. C’est pour cela que je fais tout cela.'),
    # 19
    dict(layout='cards', dark=True,
         eyebrow='Partager notre culture',
         title='Notre cuisine a sa place sur plus de tables allemandes',
         cards=[('Marchés de Noël et fêtes', 'Cet hiver, plus de restaurants africains étaient sur les marchés de Noël. Ensemble, nous pouvons avoir un stand AfroKauf dans chaque ville – coûts partagés.', 'globe'),
                ('Jours de marché et événements', 'Journées gourmandes, dégustations et fêtes qui amènent de nouveaux clients à toutes les boutiques et restaurants membres.', 'people'),
                ('Des recettes qui voyagent', 'Jollof, suya, egusi, puff-puff : nous montrons aux Allemands comment cuisiner avec nos produits – et ils reviennent.', 'heart')],
         notes='Encore une chose, qui me tient à cœur.\n\n'
               '[CLIC] Cet hiver, nous avons vu plus de restaurants africains sur les marchés de Noël allemands. Les gens font la queue pour le jollof et le suya. '
               'Imaginez un stand AfroKauf dans chaque ville – plusieurs boutiques et restaurants ensemble, les coûts partagés.\n\n'
               '[CLIC] Jours de marché, dégustations, fêtes – des événements qui nous amènent à tous de nouveaux clients d’un coup.\n\n'
               '[CLIC] Et les recettes. Quand une famille allemande apprend à cuisiner l’egusi ou le jollof, où achète-t-elle les ingrédients ? Dans nos boutiques. '
               'Partager notre culture n’est pas seulement beau. C’est aussi une bonne affaire.'),
    # 20
    dict(layout='yours',
         eyebrow='Ce qui reste à vous',
         title='Votre boutique reste votre boutique',
         shopname='Votre boutique', city='Votre ville', member_of='Membre de',
         bullets=[('Votre nom et votre enseigne.', 'Les clients viennent toujours chez vous – le réseau ajoute seulement « membre de ».'),
                  ('Vos prix.', 'Vous décidez de vos prix de vente. Nous ne fixons jamais de prix entre boutiques.'),
                  ('Vos clients.', 'Ils restent les vôtres. Le réseau vous en amène plus.'),
                  ('Votre argent et vos comptes.', 'Vos chiffres vous appartiennent et ne sont partagés que si vous êtes d’accord.'),
                  ('Votre décision.', 'Vous choisissez à quoi vous participez, et vous pouvez partir selon des règles claires.')],
         notes='Je sais ce que certains d’entre vous pensent maintenant : « Murdock, est-ce que je vais perdre ma boutique ? Quelqu’un d’autre va-t-il décider pour moi ? » Non.\n\n'
               '[CLIC] Votre nom reste sur votre porte. Nous ajoutons seulement un petit panneau : membre d’AfroKauf Verbund.\n\n'
               '[CLIC] Vos prix, vos clients, votre argent, vos comptes – ils restent à vous. Personne ne voit vos chiffres si vous ne dites pas oui.\n\n'
               'Et vous choisissez à quoi vous participez. Et vous pouvez partir selon des règles claires. Comme chez EDEKA : vous restez le propriétaire.'),
    # 21
    dict(layout='cards', cols=3,
         eyebrow='La confiance par le système',
         title='Des règles justes avant l’argent',
         cards=[('Un membre, une voix', 'Grande ou petite boutique – chaque membre a la même voix.', 'vote'),
                ('Les règles d’abord', 'Nous écrivons et signons les règles ensemble avant que l’argent ne circule.', 'pen'),
                ('Comptes ouverts', 'Chaque membre peut voir les comptes. Un audit officiel les vérifie.', 'note'),
                ('Un médiateur neutre', 'Pour les désaccords, nous nommons à l’avance une personne neutre.', 'talk'),
                ('Vos données restent à vous', 'Le partage est désactivé jusqu’à ce que vous l’activiez. Jamais de données clients.', 'shield'),
                ('Une sortie juste', 'Des règles claires pour partir : comment et quand vous récupérez votre part.', 'repeat')],
         notes='Nous connaissons tous des histoires de groupes qui ont bien commencé et ont fini dans la dispute. Pour l’argent. Pour la confiance. Alors nous faisons autrement.\n\n'
               '[CLIC] Un membre, une voix. Grande ou petite boutique – la même voix.\n\n'
               '[CLIC] Les règles d’abord. Nous écrivons et signons les règles ensemble avant qu’un seul euro ne circule.\n\n'
               '[CLIC] Comptes ouverts. Chaque membre peut voir les comptes.\n\n'
               '[CLIC] Un médiateur neutre – choisi avant tout conflit.\n\n'
               '[CLIC] Vos données restent à vous. Le partage est désactivé jusqu’à ce que vous l’activiez.\n\n'
               '[CLIC] Et une sortie juste. La confiance n’est pas un sentiment. La confiance est un système. Nous l’inscrivons dans les règles.'),
    # 22
    dict(layout='founder',
         eyebrow='Qui est derrière AfroKauf',
         title='Murdock Emisembe – fondateur',
         subtitle='Né au Kenya, vit et travaille en Allemagne',
         points=[('De l’intérieur du grand commerce', 'A travaillé chez Wayfair en Allemagne – de l’entrepôt jusqu’au contrôle qualité. A vu de l’intérieur comment les grands achètent, stockent et contrôlent la marchandise.'),
                 ('Qualité et processus clairs', 'A contrôlé fournisseurs, livraisons et processus – et les a écrits pour que chacun puisse les suivre.'),
                 ('A déjà fondé une coopérative', 'Fondateur et président de la première coopérative d’épargne et de crédit pour étudiants (SACCO) d’Afrique de l’Est et centrale, pendant ses études de finance au Kenya.'),
                 ('Construit les outils lui-même', 'Le site, les pages boutiques, le Shop Manager et l’application vus ce soir sont son propre travail.')],
         quote='« Je connais notre communauté, et je sais comment fonctionnent le commerce et les entrepôts en Allemagne. Je veux que nos boutiques possèdent leur avenir – et ne soient pas le dernier maillon de la chaîne de quelqu’un d’autre. »',
         notes='Certains d’entre vous me connaissent. Pour les autres, laissez-moi vous dire qui vous demande votre confiance.\n\n'
               '[CLIC] Je suis né au Kenya, et je vis et travaille ici en Allemagne. J’ai travaillé chez Wayfair, l’un des grands vendeurs en ligne – de l’entrepôt jusqu’au contrôle qualité. '
               'J’ai vu de l’intérieur comment les grands achètent, stockent et contrôlent leur marchandise – et je veux que nos boutiques aient la même force. '
               'Et ce n’est pas ma première coopérative. Quand j’étudiais la finance à l’université coopérative du Kenya, j’ai fondé la première coopérative d’épargne et de crédit pour étudiants (SACCO) d’Afrique de l’Est et centrale, et j’en étais le président. '
               'Je sais donc comment lancer un groupe à partir de rien, et comment garder les membres ensemble. Ensuite, j’ai fait mon master en politiques du travail ici en Allemagne. '
               'Et chaque outil que je vous ai montré ce soir, je l’ai construit moi-même.\n\n'
               '[CLIC] (Lire la citation lentement.) Je connais notre communauté. Et je sais comment fonctionne le commerce en Allemagne. '
               'Je veux que nos boutiques possèdent leur avenir – et ne soient pas le dernier maillon de la chaîne de quelqu’un d’autre.'),
    # pourquoi cela va marcher
    dict(layout='cards', cols=3,
         eyebrow='Pourquoi cela va marcher',
         title='Pourquoi cela va marcher – et pourquoi moi',
         cards=[('Un modèle qui a fait ses preuves', 'EDEKA et REWE ont commencé exactement ainsi : de petits commerçants qui achetaient ensemble et possédaient leur groupe ensemble.', 'houses'),
                ('L’argent est déjà là', '2,30 Md€ par an, +5,5 % chaque année. Nous n’avons pas à créer un marché – seulement à l’organiser.', 'coins'),
                ('Les outils fonctionnent déjà', 'Site web, pages boutiques, Shop Manager, application et données de marché sont construits et tournent – pas des idées sur des diapositives.', 'phone'),
                ('Des compétences adaptées', 'Entrepôt et logistique pour les achats en commun, audits qualité pour les fournisseurs, finance pour la coopérative, politiques du travail pour des règles justes.', 'star'),
                ('Petit départ, petit risque', 'Adhésion gratuite. Étape par étape. Chaque étape ne commence que quand la précédente fonctionne.', 'stairs'),
                ('La confiance dans les règles', 'Un membre, une voix. Comptes ouverts. Vous restez propriétaire de votre boutique.', 'shield')],
         notes='Vous vous demandez peut-être : pourquoi cela marcherait-il ? Beaucoup de groupes ont essayé. Je vous donne six raisons honnêtes.\n\n'
               '[CLIC] Un : le modèle a fait ses preuves. EDEKA et REWE ont commencé exactement ainsi. De petits commerçants qui achetaient ensemble et possédaient leur groupe ensemble. Nous n’inventons rien.\n\n'
               '[CLIC] Deux : l’argent est déjà là. 2,3 milliards d’euros par an, et cela grandit chaque année. Nous n’avons pas à créer un marché. Nous devons seulement l’organiser.\n\n'
               '[CLIC] Trois : les outils fonctionnent déjà. Vous les avez vus ce soir. Le site, les pages boutiques, le Shop Manager, l’application, les données de marché. Ce ne sont pas des idées sur des diapositives. Ils sont construits et ils tournent.\n\n'
               '[CLIC] Quatre : les compétences correspondent au travail. Acheter ensemble et gérer le stock – c’est l’entrepôt et la logistique, mon travail chez Wayfair. Contrôler les fournisseurs – c’est le contrôle qualité, mon travail de chaque jour. '
               'Construire une coopérative et parler aux banques – c’est la finance, et je l’ai déjà fait : étudiant, j’ai fondé la première coopérative d’épargne et de crédit pour étudiants d’Afrique de l’Est et centrale. Des règles justes et le personnel – ce sont les politiques du travail, mon master. '
               'Derrière chaque partie de ce plan, il y a une compétence.\n\n'
               '[CLIC] Cinq : petit départ, petit risque. L’adhésion est gratuite. Nous avançons étape par étape, et l’étape suivante ne commence que quand la précédente fonctionne.\n\n'
               '[CLIC] Six : la confiance est inscrite dans les règles. Un membre, une voix. Comptes ouverts. Vous restez le propriétaire. '
               'Ne pas se préparer, c’est se préparer à échouer – alors nous nous sommes préparés. C’est pour cela que je crois que cela va marcher.'),
    # 23
    dict(layout='price',
         eyebrow='Ce que cela coûte',
         title='Adhésion gratuite. Payez seulement pour plus.',
         plans=[('Basic', 'Gratuit', ['Votre page boutique', 'Commandes par WhatsApp', 'Badge de membre', 'Communauté WhatsApp et émission en direct']),
                ('Premium', '19 € par mois', ['Tout Basic', 'Shop Manager et application mobile', 'Rapport de marché mensuel', 'En tête de la recherche, présenté dans l’émission']),
                ('Premium + Conseil', '49 € par mois', ['Tout Premium', 'Une question chaque mois', 'Un contrôle de la surface de vente par an', 'Prix membres pour les travaux plus importants'])],
         band='Membres fondateurs : moitié prix pendant les 12 premiers mois – 9,50 € et 24,50 € par mois.',
         note='19 € par mois, c’est environ 63 centimes par jour : un carton de poisson sauvé ou trois nouveaux clients, et c’est payé. '
              'Une charge professionnelle pour votre boutique. Séminaires à partir de 29 €, moins cher pour les membres.',
         notes='Maintenant, l’argent. Je vais être très clair.\n\n'
               '[CLIC] L’adhésion est gratuite. Votre page boutique, les commandes par WhatsApp, le badge de membre, la communauté – gratuit. Pour toujours.\n\n'
               '[CLIC] Premium coûte 19 euros par mois : le Shop Manager, l’application mobile, le rapport de marché mensuel et plus de visibilité. '
               '19 euros, c’est 63 centimes par jour. Moins qu’une Malta. Un carton de poisson sauvé, ou trois nouveaux clients par mois – et c’est payé.\n\n'
               '[CLIC] Premium plus Conseil coûte 49 euros par mois. C’est quand vous voulez mon équipe et moi pour votre boutique : '
               'une question chaque mois, un contrôle de la surface de vente par an, et des prix membres pour les travaux plus importants, comme un plan d’affaires pour la banque. '
               'Un conseil honnête prend du temps, alors il a son propre prix. Et c’est toujours moins qu’une heure avec un consultant.\n\n'
               '[CLIC] Et pour les membres fondateurs qui adhèrent maintenant : moitié prix pendant les douze premiers mois. 9 euros 50 ou 24 euros 50.\n\n'
               'Pour votre boutique, c’est une charge professionnelle. Et si cela ne vous rapporte pas, vous arrêtez. C’est simple.'),
    # 24
    dict(layout='motto',
         eyebrow='Pourquoi maintenant',
         motto='Seul, on va plus vite. Ensemble, on va plus loin.',
         origin='Proverbe africain',
         cards=[('Les premiers pas sont faits', 'Site web, pages boutiques, Shop Manager, application et données de marché existent déjà.'),
                ('Les fondateurs écrivent les règles', 'Ceux qui adhèrent en premier écrivent les règles pour tous ceux qui suivent.')],
         notes='(Ralentir ici. C’est le cœur de la présentation.)\n\n'
               '[CLIC] Nos grands-parents nous ont laissé cette sagesse : seul, on va plus vite. Ensemble, on va plus loin. (Pause.)\n\n'
               'Nous avons tous essayé d’avancer seuls. Nous savons jusqu’où cela mène.\n\n'
               '[CLIC] Pourquoi maintenant ? Parce que les premiers pas sont faits. Tout ce que je vous ai montré ce soir existe déjà.\n\n'
               '[CLIC] Et parce que ceux qui adhèrent en premier écriront les règles pour tous ceux qui viendront après. '
               'Dans dix ans, quand il y aura un supermarché AfroKauf dans votre ville, vous pourrez dire : j’étais là dès le premier jour.'),
    # 25
    dict(layout='ladder',
         eyebrow='Choisissez votre niveau',
         title='Commencez là où vous vous sentez à l’aise',
         levels=[('Écouter', 'Rejoignez la communauté WhatsApp AfroKauf et regardez l’émission en direct. Sans engagement.'),
                 ('Être trouvé', 'Recevez votre page boutique gratuite : horaires, produits, photos.'),
                 ('Donner votre avis', 'Venez à la réunion du cercle des fondateurs avec vos trois plus grands problèmes.'),
                 ('Tester avec nous', 'Soyez l’une des premières boutiques pilotes : des outils simples et le premier achat en commun.'),
                 ('Écrire les règles', 'Rejoignez un groupe de travail : achats, marque propre ou règles de la coopérative.')],
         footer='Chaque niveau est volontaire. Vous décidez jusqu’où vous allez – et quand.',
         notes='Alors, que pouvez-vous faire ? Vous choisissez votre propre niveau.\n\n'
               '[CLIC] Niveau un : écouter simplement. Rejoignez notre communauté WhatsApp, regardez l’émission en direct.\n\n'
               '[CLIC] Niveau deux : recevez votre page boutique gratuite.\n\n'
               '[CLIC] Niveau trois : venez à la réunion du cercle des fondateurs, avec vos trois plus grands problèmes.\n\n'
               '[CLIC] Niveau quatre : soyez l’une des premières boutiques pilotes.\n\n'
               '[CLIC] Niveau cinq : aidez à écrire les règles.\n\n'
               'Chaque niveau est volontaire. Où voulez-vous commencer ? (Demander d’écrire le chiffre dans le chat.)'),
    # 26
    dict(layout='ask',
         eyebrow='Votre invitation',
         title='Rejoignez le cercle des fondateurs ce soir',
         cards=[('Écrivez OUI dans le chat', 'Ou répondez OUI à mon e-mail ou à mon WhatsApp. J’appelle personnellement chaque boutique cette semaine.', 'talk'),
                ('Votre page boutique gratuite', 'Scannez le code et inscrivez-vous en 5 minutes : horaires, produits, trois photos.', 'shop'),
                ('Réunion du cercle des fondateurs', 'Janvier 2027 : les premières boutiques se réunissent, fixent les priorités et commencent les règles.', 'people')],
         qr='Votre QR code d’inscription ici',
         contact='Murdock Emisembe · [Téléphone / WhatsApp] · [E-mail]',
         notes='Voici donc mon invitation.\n\n'
               '[CLIC] Écrivez OUI dans le chat maintenant. Ou répondez OUI demain à mon e-mail ou à mon WhatsApp. J’appellerai personnellement chaque boutique cette semaine.\n\n'
               '[CLIC] Scannez ce code et recevez votre page boutique gratuite. Cinq minutes.\n\n'
               '[CLIC] Et en janvier, les premières boutiques se réunissent comme cercle des fondateurs. Nous fixons les priorités ensemble et commençons à écrire les règles.\n\n'
               'Une dernière image.'),
    # cercle final
    dict(layout='circle',
         title='Ce cercle n’est pas complet sans vous',
         lead='21 petites boutiques à Berlin ont fondé EDEKA. Ce soir, nous lançons AfroKauf – ensemble.',
         empty='Votre boutique',
         notes='[CLIC] Vous vous souvenez de ce cercle du début ? Des boutiques reliées – et au centre, notre nom commun.\n\n'
               '[CLIC] Mais regardez : certaines places sont encore vides. L’une d’elles est pour votre boutique. '
               'Je ne peux pas le faire seul. Personne ne le peut. Cela ne marche que si chacun de nous en fait partie. Ce cercle n’est pas complet sans vous.\n\n'
               '21 petites boutiques à Berlin ont fondé EDEKA. Ce soir, nous lançons AfroKauf. Merci. Asante sana. Danke. Thank you.\n\n'
               '(Ouvrir maintenant les questions : « Regardons vos questions. » Répondre à toutes. Après l’appel : envoyer l’enregistrement, les diapositives et le lien d’inscription.)'),
]


# ------------------------------------------------------------------ version vidéo (Google Slides « transformer en vidéo »)
# La voix lit les notes. Chaque [CLIC] devient sa propre diapositive ; le builder enlève les indications entre (parenthèses).
# Ici : les phrases qui ne vont qu’en direct (chat, questions, « ce soir ») ont une version vidéo. Clés = numéro de diapositive.
VIDEO_NAME = 'AfroKauf Launch Video (Français)'
VIDEO_WORDS = [('ce soir', 'aujourd’hui'), ('Ce soir', 'Aujourd’hui')]
VIDEO = {
    1: dict(notes='Bonjour à tous. Bienvenue. Karibu. Willkommen. Welcome.\n\n'
                  'Merci de prendre le temps de regarder cette vidéo. Je sais à quel point vous travaillez dur. Six jours par semaine, parfois sept. '
                  'Le fait que vous regardiez me dit déjà quelque chose : vous aussi, vous sentez que quelque chose doit changer.\n\n'
                  '[CLIC] Regardez cette image. Chaque cercle est une boutique. Seule, chacune est petite. Reliées, elles deviennent quelque chose que personne ne peut ignorer. '
                  'Et regardez au centre : pas une personne – notre nom commun. Cela nous appartient à tous.\n\n'
                  'Je m’appelle Murdock Emisembe. Dans les prochaines minutes, je vais vous montrer un plan. À la fin, je vous dis comment me joindre.'),
    2: dict(title='Ce n’est pas une vente. C’est une invitation.',
            cards=[('Dites-nous où vous êtes', 'Écrivez votre ville en commentaire ou par WhatsApp. Je vous envoie les chiffres de votre ville.', 'globe'),
                   ('Posez toutes vos questions', 'Envoyez-moi vos questions par WhatsApp ou par e-mail. Je réponds à chacune.', 'talk'),
                   ('Décidez vous-même', 'Personne ne doit rien signer. Écoutez, réfléchissez et choisissez votre propre étape.', 'heart')],
            notes='Avant de commencer, trois petites choses.\n\n'
                  '[CLIC] Un : dites-moi où vous êtes. Écrivez votre ville en commentaire, ou envoyez-la-moi par WhatsApp. '
                  'Plus loin dans cette vidéo, je vous montre de vrais chiffres pour les grandes villes – et pour votre ville, je vous envoie les chiffres moi-même.\n\n'
                  '[CLIC] Deux : les questions. Envoyez-les-moi par WhatsApp ou par e-mail, dès qu’elles viennent. Je réponds à chacune.\n\n'
                  '[CLIC] Trois, et c’est important : personne ne doit rien signer. Ce n’est pas une vente. C’est une invitation. '
                  'Vous écoutez, vous réfléchissez, et vous choisissez votre propre étape.'),
    27: dict(cards=[('Répondez OUI', 'En commentaire, par e-mail ou par WhatsApp. J’appelle personnellement chaque boutique qui dit oui.', 'talk'),
                    ('Votre page boutique gratuite', 'Scannez le code et inscrivez-vous en 5 minutes : horaires, produits, trois photos.', 'shop'),
                    ('Réunion du cercle des fondateurs', 'Janvier 2027 : les premières boutiques se réunissent, fixent les priorités et commencent les règles.', 'people')],
             notes='Voici donc mon invitation.\n\n'
                   '[CLIC] Répondez OUI – en commentaire, à mon e-mail ou par WhatsApp. J’appellerai personnellement chaque boutique qui dit oui.\n\n'
                   '[CLIC] Scannez ce code et recevez votre page boutique gratuite. Cinq minutes.\n\n'
                   '[CLIC] Et en janvier, les premières boutiques se réunissent comme cercle des fondateurs. Nous fixons les priorités ensemble et commençons à écrire les règles.\n\n'
                   'Une dernière image.'),
    28: dict(notes='[CLIC] Vous vous souvenez de ce cercle du début ? Des boutiques reliées – et au centre, notre nom commun.\n\n'
                   '[CLIC] Mais regardez : certaines places sont encore vides. L’une d’elles est pour votre boutique. '
                   'Je ne peux pas le faire seul. Personne ne le peut. Cela ne marche que si chacun de nous en fait partie. Ce cercle n’est pas complet sans vous.\n\n'
                   '21 petites boutiques à Berlin ont fondé EDEKA. Aujourd’hui, nous lançons AfroKauf. '
                   'Envoyez-moi vos questions et votre OUI par WhatsApp ou par e-mail – je réponds à chaque message. '
                   'Merci. Asante sana. Danke. Thank you.'),
}
