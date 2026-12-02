"""Texts to copy into the AfroKauf social media profiles (EN/DE/FR), with each platform's character limit.
Used by build_social_guide_docx.py. Run this file to check every text against its limit."""

NAME = 'AfroKauf Verbund'
HANDLE = 'afrokaufverbund'

TIKTOK_BIO = {  # limit 80
    'de': 'Afroshops in Deutschland finden · Live jeden Freitag 18 Uhr · Gemeinsam stark',
    'en': 'Find African shops in Germany · Live every Friday 6 pm · Stronger together',
    'fr': 'Boutiques africaines en Allemagne · En direct le vendredi à 18 h',
}

INSTAGRAM_BIO = {  # limit 150
    'de': 'Der Verbund für Afroshops in Deutschland\nShops finden · Angebote · Interviews\nLive jeden Freitag 18 Uhr\nShop kostenlos eintragen:',
    'en': 'The network for African shops in Germany\nFind shops · offers · interviews\nLive every Friday 6 pm\nList your shop for free:',
    'fr': 'Le réseau des boutiques africaines en Allemagne\nBoutiques · offres · interviews\nDirect le vendredi 18 h\nInscrivez votre boutique :',
}

FACEBOOK_BIO = {  # limit 101 (page intro)
    'de': 'Der Verbund für Afroshops in Deutschland: Shops finden, Angebote, Live jeden Freitag 18 Uhr.',
    'en': 'The network for African shops in Germany: find shops, offers, live every Friday at 6 pm.',
    'fr': 'Le réseau des boutiques africaines en Allemagne : boutiques, offres, direct le vendredi 18 h.',
}

LINKEDIN_TAGLINE = {  # limit 120
    'en': 'The network for African shops in Germany – get found, market together, buy together.',
    'de': 'Der Verbund für Afroshops in Deutschland – gefunden werden, gemeinsam werben, gemeinsam einkaufen.',
    'fr': 'Le réseau des boutiques africaines en Allemagne – être trouvé, promouvoir et acheter ensemble.',
}

LINKEDIN_OVERVIEW = {  # limit 2000
    'en': ('AfroKauf Verbund is the network for African shops in Germany.\n\n'
           'African shops are more than shops: they are where people find the taste of home, meet their community and get advice '
           'in their own language. But most of them are small, family-run businesses that buy, advertise and solve problems alone.\n\n'
           'AfroKauf brings them together – while every owner stays the owner:\n'
           '• Get found: every shop gets its own page with opening hours, products and a WhatsApp button, in six languages.\n'
           '• Market together: one strong voice on every platform, a weekly live show and a weekly offers list.\n'
           '• Run the shop better: simple, free tools for stock, reordering and expiry dates.\n'
           '• Buy together: pooled orders for better prices – and, step by step, a cooperative, a shared warehouse and our own brand.\n\n'
           'We follow a path that has worked in Germany for over a century: independent shopkeepers who join forces. '
           'Joining is free for shops. Customers never pay anything.\n\n'
           'Shop owners, suppliers and partners: let’s talk.'),
    'de': ('AfroKauf Verbund ist das Netzwerk für Afroshops in Deutschland.\n\n'
           'Afroshops sind mehr als Läden: Hier finden Menschen den Geschmack von Zuhause, treffen ihre Community und bekommen Rat '
           'in ihrer Sprache. Die meisten sind aber kleine Familienbetriebe, die allein einkaufen, allein werben und Probleme allein lösen.\n\n'
           'AfroKauf bringt sie zusammen – und jeder Inhaber bleibt Inhaber:\n'
           '• Gefunden werden: Jeder Shop bekommt eine eigene Seite mit Öffnungszeiten, Produkten und WhatsApp-Button, in sechs Sprachen.\n'
           '• Gemeinsam werben: eine starke Stimme auf jeder Plattform, eine wöchentliche Live-Show und eine Angebotsliste.\n'
           '• Den Laden besser führen: einfache, kostenlose Werkzeuge für Lager, Nachbestellung und Haltbarkeit.\n'
           '• Gemeinsam einkaufen: gebündelte Bestellungen für bessere Preise – und Schritt für Schritt eine Genossenschaft, '
           'ein gemeinsames Lager und eine eigene Marke.\n\n'
           'Wir gehen einen Weg, der in Deutschland seit über hundert Jahren funktioniert: selbstständige Kaufleute, die sich zusammenschließen. '
           'Für Shops ist die Teilnahme kostenlos. Kunden zahlen nie etwas.\n\n'
           'Shop-Inhaber, Lieferanten und Partner: Sprechen Sie uns an.'),
    'fr': ('AfroKauf Verbund est le réseau des boutiques africaines en Allemagne.\n\n'
           'Les boutiques africaines sont plus que des magasins : on y retrouve le goût de chez soi, sa communauté et des conseils '
           'dans sa langue. Mais la plupart sont de petites entreprises familiales qui achètent, font leur publicité et règlent leurs problèmes seules.\n\n'
           'AfroKauf les réunit – et chaque propriétaire reste propriétaire :\n'
           '• Être trouvé : chaque boutique a sa page avec horaires, produits et bouton WhatsApp, en six langues.\n'
           '• Promouvoir ensemble : une voix forte sur chaque plateforme, une émission en direct et une liste d’offres chaque semaine.\n'
           '• Mieux gérer la boutique : des outils simples et gratuits pour le stock, le réassort et les dates.\n'
           '• Acheter ensemble : des commandes groupées pour de meilleurs prix – puis, étape par étape, une coopérative, '
           'un entrepôt commun et notre propre marque.\n\n'
           'Nous suivons un chemin qui marche en Allemagne depuis plus d’un siècle : des commerçants indépendants qui s’unissent. '
           'L’inscription est gratuite pour les boutiques. Les clients ne paient jamais rien.\n\n'
           'Propriétaires, fournisseurs et partenaires : parlons-en.'),
}

LINKEDIN_SPECIALTIES = ['African shops', 'Afroshops', 'African food', 'Retail network', 'Joint buying', 'Cooperative',
                        'Local marketing', 'Live shopping', 'Community', 'Small business tools']

LIMITS = {'TIKTOK_BIO': 80, 'INSTAGRAM_BIO': 150, 'FACEBOOK_BIO': 101, 'LINKEDIN_TAGLINE': 120, 'LINKEDIN_OVERVIEW': 2000}


def check():
    bad = []
    for name, limit in LIMITS.items():
        for lang, text in globals()[name].items():
            if len(text) > limit:
                bad.append('%s %s: %d > %d' % (name, lang, len(text), limit))
    return bad


if __name__ == '__main__':
    for name, limit in LIMITS.items():
        print(name, {k: len(v) for k, v in globals()[name].items()}, 'limit', limit)
    print('problems:', check() or 'none')
