/**
 * AfroKauf Verbund – events and tickets (phase 1). Lives in the same Apps Script project as Code.gs and QR.gs.
 *
 * Organisers fill the "Sell tickets" page. You check the event and put it on sale. Buyers reserve tickets on the
 * event page, pay the organiser directly with the organiser's PayPal link (the money never goes through AfroKauf),
 * the organiser clicks "Paid" in a private dashboard, and the buyer gets unique tickets with a QR code by email.
 * At the door, a phone checks every ticket once. AfroKauf earns a commission per paid ticket and sends invoices.
 *
 * Tabs (made by AfroKauf › Set up the sheet): Organisers, Events, Reservations, Tickets, Invoices.
 * Numbers:  event EV0042 · reservation RS-0042-K7P2 · ticket AK-EV0042-7KQ9MX · invoice AK-R-2027-0001
 * Guide: "Events and tickets – setup guide".
 */

var EV_ORGS = 'Organisers', EV_EVENTS = 'Events', EV_RES = 'Reservations', EV_TICKETS = 'Tickets', EV_INV = 'Invoices';
var EV_ORG_COLS = ['Organiser ID', 'Received', 'Status', 'Organiser name', 'Contact person', 'Email', 'Phone', 'Street and number', 'Postcode',
  'City', 'PayPal link', 'Rate %', 'Founding', 'Agreement', 'Language', 'Events', 'Notes'];
var EV_COLS = ['Event ID', 'Received', 'Status', 'Organiser ID', 'Organiser name', 'Organiser email', 'Organiser phone', 'Title', 'Date', 'Start',
  'End', 'Venue', 'Address', 'City', 'Description', 'Ticket types', 'Capacity', 'Door price', 'Sales close', 'Rate %', 'PayPal link',
  'Promotion', 'Promotion invoice', 'Flyer', 'Event page link', 'Post title', 'Post labels', 'Post code (paste in HTML view)', 'Sold', 'Waiting',
  'Checked in', 'Ticket sales', 'Commission', 'Final invoice', 'Organiser told', 'Language', 'Notes'];
var EV_STATUSES = ['New', 'On sale', 'Paused', 'Sales closed', 'Done', 'Cancelled', 'Rejected'];
var EV_RES_COLS = ['Reservation', 'Received', 'Status', 'Event ID', 'Event', 'Ticket type', 'Qty', 'Price', 'Total', 'Buyer', 'Email', 'Phone',
  'Language', 'Source', 'Pay by', 'Paid on', 'Paid by', 'Tickets', 'Privacy consent', 'Marketing consent', 'Notes'];
var EV_RES_STATUSES = ['Waiting for payment', 'Paid', 'Expired', 'Cancelled', 'Refunded'];
var EV_TICKET_COLS = ['Ticket', 'Issued', 'Status', 'Event ID', 'Reservation', 'Ticket type', 'Price', 'Buyer', 'Email', 'Checked in at',
  'Checked in by', 'Scans', 'Commission', 'Invoice'];
var EV_INV_COLS = ['Invoice', 'Date', 'Status', 'Organiser ID', 'Organiser', 'Email', 'Event ID', 'Event', 'Kind', 'Tickets', 'Ticket sales',
  'Net', 'VAT %', 'VAT', 'Total', 'Due', 'PDF', 'Paid on', 'Notes'];
var EV_GET = ['org', 'door', 't'];
var EV_CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';     // no 0/O, 1/I/L: easy to read out at the door
var EV_MAX_QTY = 10;

// ------------------------------------------------------------------ words (emails and pages)
var EV_WORDS = {
  English: {
    hello: 'Hello', reserved: 'Tickets reserved', reservation: 'Reservation', event: 'Event', when: 'When', where: 'Where', tickets: 'Tickets',
    total: 'Total', payBy: 'Please pay by', organiser: 'Organiser', pay: 'Pay {{total}} with PayPal', yourTickets: 'Your tickets',
    open: 'Open my tickets', ticket: 'Ticket', type: 'Type', name: 'Name', show: 'Show this QR code at the door. Each ticket works once.',
    resIntro: 'your tickets for **{{event}}** are reserved for you until **{{payBy}}**.',
    resHow: '## How to pay\n- Pay **{{total}}** with the PayPal button below. The money goes straight to the organiser, {{org}}.\n- In PayPal, write your reservation number **{{ref}}** in the note.\n- Choose **"Goods and services"**, not "Friends and family". This protects you.\n\nWhen the organiser sees your payment, your tickets come by email with a QR code, usually the same day.',
    resFree: 'your free tickets for **{{event}}** are below. Show the QR code at the door.',
    ticketsIntro: 'thank you, your payment for **{{event}}** is confirmed. Here are your tickets. Show the QR code at the door, on your phone or printed.',
    subjRes: 'Reserved: {{event}} ({{ref}}), please pay by {{payBy}}', subjTickets: 'Your tickets: {{event}} ({{ref}})',
    subjExpired: 'Reservation expired: {{event}} ({{ref}})',
    expired: 'your reservation **{{ref}}** for **{{event}}** has expired, because we did not get a payment confirmation in time. The tickets are free again.\n\nDid you already pay? Then reply to this email or write to the organiser, {{org}}. They can still confirm your payment.',
    subjCancel: 'Event cancelled: {{event}}',
    cancelled: 'we are sorry: **{{event}}** on {{date}} is cancelled.\n\nThe organiser, **{{org}}**, pays your money back in full. You do not need to do anything. If you have a question about your refund, write to the organiser: {{orgEmail}}.',
    why: 'You get this email because you reserved tickets on the AfroKauf website.',
    whyOrg: 'You get this email because you sell tickets for your event on AfroKauf.',
    orgNew: 'New reservation', orgNewIntro: '**{{qty}} × {{type}}** for **{{total}}** by {{buyer}}. Wait for the PayPal payment with the number **{{ref}}** in the note, then click **Paid** in your dashboard. The tickets go out at once.',
    dashboard: 'Open my dashboard', subjOrgNew: 'New reservation {{ref}}: {{qty}} × {{type}} ({{total}})',
    pageTitle: 'Your tickets', door: 'Door check', bad: 'This link does not work. Please reply to one of our emails.',
    waiting: 'Waiting for payment', expiredS: 'Expired', paidS: 'Paid', cancelledS: 'Cancelled', refundedS: 'Refunded'
  },
  Deutsch: {
    hello: 'Hallo', reserved: 'Tickets reserviert', reservation: 'Reservierung', event: 'Veranstaltung', when: 'Wann', where: 'Wo', tickets: 'Tickets',
    total: 'Summe', payBy: 'Bitte bezahlen bis', organiser: 'Veranstalter', pay: '{{total}} mit PayPal bezahlen', yourTickets: 'Ihre Tickets',
    open: 'Meine Tickets öffnen', ticket: 'Ticket', type: 'Art', name: 'Name', show: 'Zeigen Sie diesen QR-Code am Eingang. Jedes Ticket gilt einmal.',
    resIntro: 'Ihre Tickets für **{{event}}** sind bis **{{payBy}}** für Sie reserviert.',
    resHow: '## So bezahlen Sie\n- Bezahlen Sie **{{total}}** mit dem PayPal-Knopf unten. Das Geld geht direkt an den Veranstalter, {{org}}.\n- Schreiben Sie in PayPal Ihre Reservierungsnummer **{{ref}}** in die Mitteilung.\n- Wählen Sie **„Waren und Dienstleistungen“**, nicht „Freunde und Familie“. Das schützt Sie.\n\nSobald der Veranstalter Ihre Zahlung sieht, kommen Ihre Tickets mit QR-Code per E-Mail, meist am selben Tag.',
    resFree: 'hier sind Ihre kostenlosen Tickets für **{{event}}**. Zeigen Sie den QR-Code am Eingang.',
    ticketsIntro: 'vielen Dank, Ihre Zahlung für **{{event}}** ist bestätigt. Hier sind Ihre Tickets. Zeigen Sie den QR-Code am Eingang, auf dem Handy oder ausgedruckt.',
    subjRes: 'Reserviert: {{event}} ({{ref}}), bitte bezahlen bis {{payBy}}', subjTickets: 'Ihre Tickets: {{event}} ({{ref}})',
    subjExpired: 'Reservierung abgelaufen: {{event}} ({{ref}})',
    expired: 'Ihre Reservierung **{{ref}}** für **{{event}}** ist abgelaufen, weil keine Zahlungsbestätigung rechtzeitig kam. Die Tickets sind wieder frei.\n\nHaben Sie schon bezahlt? Dann antworten Sie auf diese E-Mail oder schreiben Sie dem Veranstalter, {{org}}. Er kann Ihre Zahlung noch bestätigen.',
    subjCancel: 'Veranstaltung abgesagt: {{event}}',
    cancelled: 'es tut uns leid: **{{event}}** am {{date}} ist abgesagt.\n\nDer Veranstalter, **{{org}}**, zahlt Ihnen das Geld vollständig zurück. Sie müssen nichts tun. Fragen zur Rückzahlung beantwortet der Veranstalter: {{orgEmail}}.',
    why: 'Sie erhalten diese E-Mail, weil Sie auf der AfroKauf-Website Tickets reserviert haben.',
    whyOrg: 'Sie erhalten diese E-Mail, weil Sie Tickets für Ihre Veranstaltung über AfroKauf verkaufen.',
    orgNew: 'Neue Reservierung', orgNewIntro: '**{{qty}} × {{type}}** für **{{total}}** von {{buyer}}. Warten Sie auf die PayPal-Zahlung mit der Nummer **{{ref}}** in der Mitteilung und klicken Sie dann in Ihrem Dashboard auf **Bezahlt**. Die Tickets gehen sofort raus.',
    dashboard: 'Mein Dashboard öffnen', subjOrgNew: 'Neue Reservierung {{ref}}: {{qty}} × {{type}} ({{total}})',
    pageTitle: 'Ihre Tickets', door: 'Einlass', bad: 'Dieser Link funktioniert nicht. Antworten Sie bitte auf eine unserer E-Mails.',
    waiting: 'Wartet auf Zahlung', expiredS: 'Abgelaufen', paidS: 'Bezahlt', cancelledS: 'Storniert', refundedS: 'Erstattet'
  },
  'Français': {
    hello: 'Bonjour', reserved: 'Billets réservés', reservation: 'Réservation', event: 'Événement', when: 'Quand', where: 'Où', tickets: 'Billets',
    total: 'Total', payBy: 'À payer avant le', organiser: 'Organisateur', pay: 'Payer {{total}} avec PayPal', yourTickets: 'Vos billets',
    open: 'Ouvrir mes billets', ticket: 'Billet', type: 'Type', name: 'Nom', show: 'Montrez ce QR code à l’entrée. Chaque billet est valable une fois.',
    resIntro: 'vos billets pour **{{event}}** sont réservés pour vous jusqu’au **{{payBy}}**.',
    resHow: '## Comment payer\n- Payez **{{total}}** avec le bouton PayPal ci-dessous. L’argent va directement à l’organisateur, {{org}}.\n- Dans PayPal, écrivez votre numéro de réservation **{{ref}}** dans le message.\n- Choisissez **« Biens et services »**, pas « Amis et famille ». Cela vous protège.\n\nDès que l’organisateur voit votre paiement, vos billets arrivent par e-mail avec un QR code, en général le jour même.',
    resFree: 'voici vos billets gratuits pour **{{event}}**. Montrez le QR code à l’entrée.',
    ticketsIntro: 'merci, votre paiement pour **{{event}}** est confirmé. Voici vos billets. Montrez le QR code à l’entrée, sur votre téléphone ou imprimé.',
    subjRes: 'Réservé : {{event}} ({{ref}}), à payer avant le {{payBy}}', subjTickets: 'Vos billets : {{event}} ({{ref}})',
    subjExpired: 'Réservation expirée : {{event}} ({{ref}})',
    expired: 'votre réservation **{{ref}}** pour **{{event}}** a expiré, car nous n’avons pas reçu de confirmation de paiement à temps. Les billets sont de nouveau libres.\n\nVous avez déjà payé ? Répondez à cet e-mail ou écrivez à l’organisateur, {{org}}. Il peut encore confirmer votre paiement.',
    subjCancel: 'Événement annulé : {{event}}',
    cancelled: 'nous sommes désolés : **{{event}}** du {{date}} est annulé.\n\nL’organisateur, **{{org}}**, vous rembourse entièrement. Vous n’avez rien à faire. Pour toute question sur le remboursement, écrivez à l’organisateur : {{orgEmail}}.',
    why: 'Vous recevez cet e-mail parce que vous avez réservé des billets sur le site AfroKauf.',
    whyOrg: 'Vous recevez cet e-mail parce que vous vendez des billets pour votre événement via AfroKauf.',
    orgNew: 'Nouvelle réservation', orgNewIntro: '**{{qty}} × {{type}}** pour **{{total}}** par {{buyer}}. Attendez le paiement PayPal avec le numéro **{{ref}}** dans le message, puis cliquez sur **Payé** dans votre tableau de bord. Les billets partent tout de suite.',
    dashboard: 'Ouvrir mon tableau de bord', subjOrgNew: 'Nouvelle réservation {{ref}} : {{qty}} × {{type}} ({{total}})',
    pageTitle: 'Vos billets', door: 'Contrôle à l’entrée', bad: 'Ce lien ne fonctionne pas. Répondez à l’un de nos e-mails.',
    waiting: 'En attente de paiement', expiredS: 'Expirée', paidS: 'Payée', cancelledS: 'Annulée', refundedS: 'Remboursée'
  }
};
// Organiser emails (sign-up received, event on sale, invoices)
var EV_ORG_WORDS = {
  English: {
    received: 'Event received', receivedIntro: 'thank you for listing **{{event}}** on AfroKauf. We check your event and put it on sale, usually within **2 working days**. Then you get your private links by email.',
    terms: '## What you agreed to', termsList: '- Buyers pay you directly with your PayPal link. AfroKauf never holds ticket money.\n- You click "Paid" in your dashboard when a payment arrives. Only then the tickets go out.\n- AfroKauf fee: **{{rate}} %** of the ticket price per paid ticket (at least {{min}} per paid ticket). Free tickets cost nothing.\n- Invoices: {{weekly}}a final invoice the day after the event. Please pay within {{days}} days.\n- If the event is cancelled, you pay every buyer back in full.',
    weekly: 'weekly during the pre-sale and ', attached: 'The full organiser agreement is attached as a PDF. Please keep it.',
    subjReceived: 'We received your event: {{event}} ({{id}})', onSale: 'Your event is on sale', subjOnSale: 'On sale now: {{event}} ({{id}})',
    onSaleIntro: '**{{event}}** is now on sale on AfroKauf. Share the event page everywhere, especially in your WhatsApp groups.',
    links: '## Your private links (do not share them)', dash: 'Your dashboard: see every reservation, click "Paid", see your sales.',
    doorTxt: 'Door check: open this link on the phone that checks tickets at the entrance.', share: 'Share the event page', eventPage: 'Event page',
    promo: 'You booked the promotion package. The invoice comes in a separate email. Please pay it before your live-stream slot.',
    invoice: 'Invoice', subjInvoice: 'Invoice {{no}}: {{event}}', invoiceIntro: 'here is your AfroKauf invoice **{{no}}** for **{{event}}**. The PDF is attached.',
    invoiceDue: 'Please pay **{{total}}** by **{{due}}**.', payInvoice: 'Pay with PayPal', bank: 'Bank transfer',
    guestSubj: 'Guest list: {{event}}', guestIntro: 'the guest list for **{{event}}** is attached (CSV, opens in Excel or Google Sheets).'
  },
  Deutsch: {
    received: 'Veranstaltung erhalten', receivedIntro: 'vielen Dank, dass Sie **{{event}}** bei AfroKauf eintragen. Wir prüfen Ihre Veranstaltung und starten den Verkauf, meist innerhalb von **2 Werktagen**. Dann bekommen Sie Ihre privaten Links per E-Mail.',
    terms: '## Was Sie vereinbart haben', termsList: '- Käufer bezahlen Sie direkt über Ihren PayPal-Link. AfroKauf hält nie Ticketgeld.\n- Sie klicken in Ihrem Dashboard auf „Bezahlt“, wenn eine Zahlung ankommt. Erst dann gehen die Tickets raus.\n- AfroKauf-Gebühr: **{{rate}} %** vom Ticketpreis pro bezahltem Ticket (mindestens {{min}} pro bezahltem Ticket). Kostenlose Tickets kosten nichts.\n- Rechnungen: {{weekly}}eine Schlussrechnung am Tag nach der Veranstaltung. Bitte zahlen Sie innerhalb von {{days}} Tagen.\n- Wird die Veranstaltung abgesagt, zahlen Sie allen Käufern das Geld vollständig zurück.',
    weekly: 'wöchentlich im Vorverkauf und ', attached: 'Die vollständige Veranstalter-Vereinbarung liegt als PDF bei. Bitte heben Sie sie auf.',
    subjReceived: 'Ihre Veranstaltung ist angekommen: {{event}} ({{id}})', onSale: 'Ihr Ticketverkauf läuft', subjOnSale: 'Jetzt im Verkauf: {{event}} ({{id}})',
    onSaleIntro: '**{{event}}** ist jetzt bei AfroKauf im Verkauf. Teilen Sie die Veranstaltungsseite überall, vor allem in Ihren WhatsApp-Gruppen.',
    links: '## Ihre privaten Links (bitte nicht weitergeben)', dash: 'Ihr Dashboard: alle Reservierungen sehen, „Bezahlt“ klicken, Verkäufe sehen.',
    doorTxt: 'Einlass: Öffnen Sie diesen Link auf dem Handy, das am Eingang die Tickets prüft.', share: 'Veranstaltungsseite teilen', eventPage: 'Veranstaltungsseite',
    promo: 'Sie haben das Werbepaket gebucht. Die Rechnung kommt in einer eigenen E-Mail. Bitte bezahlen Sie sie vor Ihrem Livestream-Termin.',
    invoice: 'Rechnung', subjInvoice: 'Rechnung {{no}}: {{event}}', invoiceIntro: 'hier ist Ihre AfroKauf-Rechnung **{{no}}** für **{{event}}**. Das PDF liegt bei.',
    invoiceDue: 'Bitte zahlen Sie **{{total}}** bis zum **{{due}}**.', payInvoice: 'Mit PayPal bezahlen', bank: 'Überweisung',
    guestSubj: 'Gästeliste: {{event}}', guestIntro: 'die Gästeliste für **{{event}}** liegt bei (CSV, öffnet in Excel oder Google Tabellen).'
  },
  'Français': {
    received: 'Événement reçu', receivedIntro: 'merci d’avoir inscrit **{{event}}** sur AfroKauf. Nous vérifions votre événement et lançons la vente, en général sous **2 jours ouvrés**. Vous recevez alors vos liens privés par e-mail.',
    terms: '## Ce que vous avez accepté', termsList: '- Les acheteurs vous paient directement avec votre lien PayPal. AfroKauf ne détient jamais l’argent des billets.\n- Vous cliquez sur « Payé » dans votre tableau de bord quand un paiement arrive. C’est seulement alors que les billets partent.\n- Commission AfroKauf : **{{rate}} %** du prix par billet payé (au moins {{min}} par billet payé). Les billets gratuits ne coûtent rien.\n- Factures : {{weekly}}une facture finale le lendemain de l’événement. Merci de payer sous {{days}} jours.\n- Si l’événement est annulé, vous remboursez entièrement chaque acheteur.',
    weekly: 'chaque semaine pendant la prévente et ', attached: 'L’accord organisateur complet est joint en PDF. Merci de le conserver.',
    subjReceived: 'Nous avons reçu votre événement : {{event}} ({{id}})', onSale: 'Votre billetterie est ouverte', subjOnSale: 'En vente : {{event}} ({{id}})',
    onSaleIntro: '**{{event}}** est maintenant en vente sur AfroKauf. Partagez la page de l’événement partout, surtout dans vos groupes WhatsApp.',
    links: '## Vos liens privés (ne les partagez pas)', dash: 'Votre tableau de bord : voir chaque réservation, cliquer sur « Payé », voir vos ventes.',
    doorTxt: 'Contrôle à l’entrée : ouvrez ce lien sur le téléphone qui contrôle les billets à l’entrée.', share: 'Partager la page de l’événement', eventPage: 'Page de l’événement',
    promo: 'Vous avez réservé le pack promotion. La facture arrive dans un e-mail séparé. Merci de la payer avant votre passage en live.',
    invoice: 'Facture', subjInvoice: 'Facture {{no}} : {{event}}', invoiceIntro: 'voici votre facture AfroKauf **{{no}}** pour **{{event}}**. Le PDF est joint.',
    invoiceDue: 'Merci de payer **{{total}}** avant le **{{due}}**.', payInvoice: 'Payer avec PayPal', bank: 'Virement',
    guestSubj: 'Liste des invités : {{event}}', guestIntro: 'la liste des invités pour **{{event}}** est jointe (CSV, s’ouvre dans Excel ou Google Sheets).'
  }
};

// ------------------------------------------------------------------ organiser agreement (one text, three languages)
// Also read by the guide builder, which makes the Word/Google Doc version from this same text.
/*AGREEMENT-START*/
var EV_AGREEMENT = {
  "English": {
    "title": "AfroKauf ticket sales: organiser agreement",
    "intro": "This agreement is between AfroKauf Verbund (\"AfroKauf\") and the organiser named in the sign-up (\"you\"). You accept it when you tick the box on the \"Sell tickets\" form. It applies to every event you sell through AfroKauf.",
    "sections": [
      ["1. What AfroKauf does", "AfroKauf shows your event on its website and in its shop, takes ticket reservations, sends every buyer unique tickets with a QR code, and gives you a private dashboard and a door-check page. AfroKauf sells the tickets in your name, as your agent. You are the organiser of the event and the seller of the tickets."],
      ["2. Payments", "Buyers pay you directly, with your own PayPal link (PayPal business account, \"Goods and services\"). AfroKauf never receives or holds ticket money. When a payment arrives, you click \"Paid\" in your dashboard, if possible within 24 hours. Only then are the tickets sent. Reservations that are not paid in time expire and the tickets become free again."],
      ["3. AfroKauf fee", "For every paid ticket, AfroKauf charges a percentage of the ticket price, with a minimum per paid ticket. The rate is shown in your confirmation email and stays the same for that event. Standard rate: 8 % (at least 0.50 € per paid ticket). Founding organisers: 5 %. Free tickets and free events cost nothing."],
      ["4. Counting and invoices", "The system counts every ticket. You see the same numbers in your dashboard that AfroKauf sees. AfroKauf may send invoices weekly during the pre-sale and sends a final invoice the day after the event. Invoices are due within 14 days."],
      ["5. Promotion package (optional)", "For 49 € per event, AfroKauf promotes your event: a slot in the AfroKauf live stream, two social media posts, and a poster in member shops where possible. The package is invoiced in advance and must be paid before the live-stream slot."],
      ["6. Your duties", "You give true and complete information about the event. You hold the event as described. Venue, permits, safety, music licences (e.g. GEMA), insurance and taxes are your responsibility. You let in every person with a valid ticket. You tell AfroKauf at once about any change of date, time, place or programme."],
      ["7. Cancellation and refunds", "If the event is cancelled or moved, you refund every buyer in full within 14 days. AfroKauf informs all buyers by email. The fee is not charged for tickets that are refunded before they are invoiced."],
      ["8. Ticket numbers and other sales", "You decide how many tickets AfroKauf may sell for each ticket type. If you also sell tickets elsewhere, make sure the total does not exceed the capacity of the venue."],
      ["9. Buyer data", "You receive the name, email and phone of your buyers only for this event: to check payments, to let people in, and to inform them about this event. You may send them advertising only if they ticked the marketing box. You do not pass the data on, and you delete it no later than 3 months after the event unless the law requires you to keep it."],
      ["10. Unpaid invoices", "While an invoice is overdue, AfroKauf does not list new events for you. After one reminder, AfroKauf may pause ticket sales for your current events."],
      ["11. Ending the agreement", "Either side can end this agreement at any time by email. Tickets already sold stay valid, and fees for tickets already sold are still due."],
      ["12. Law", "German law applies. If one part of this agreement is not valid, the rest stays valid."]
    ]
  },
  "Deutsch": {
    "title": "AfroKauf Ticketverkauf: Vereinbarung für Veranstalter",
    "intro": "Diese Vereinbarung gilt zwischen AfroKauf Verbund („AfroKauf“) und dem Veranstalter, der sich angemeldet hat („Sie“). Sie stimmen ihr zu, wenn Sie das Kästchen im Formular „Tickets verkaufen“ ankreuzen. Sie gilt für jede Veranstaltung, die Sie über AfroKauf verkaufen.",
    "sections": [
      ["1. Was AfroKauf macht", "AfroKauf zeigt Ihre Veranstaltung auf der Website und im Shop, nimmt Ticket-Reservierungen an, schickt jedem Käufer eindeutige Tickets mit QR-Code und gibt Ihnen ein privates Dashboard und eine Einlass-Seite. AfroKauf verkauft die Tickets in Ihrem Namen, als Vermittler. Sie sind Veranstalter und Verkäufer der Tickets."],
      ["2. Zahlungen", "Käufer bezahlen direkt an Sie, über Ihren eigenen PayPal-Link (PayPal-Geschäftskonto, „Waren und Dienstleistungen“). AfroKauf erhält oder verwahrt nie Ticketgeld. Wenn eine Zahlung ankommt, klicken Sie in Ihrem Dashboard auf „Bezahlt“, möglichst innerhalb von 24 Stunden. Erst dann werden die Tickets verschickt. Reservierungen, die nicht rechtzeitig bezahlt werden, verfallen, und die Tickets sind wieder frei."],
      ["3. AfroKauf-Gebühr", "Für jedes bezahlte Ticket berechnet AfroKauf einen Prozentsatz vom Ticketpreis, mit einem Mindestbetrag pro bezahltem Ticket. Der Satz steht in Ihrer Bestätigungs-E-Mail und bleibt für diese Veranstaltung gleich. Standard: 8 % (mindestens 0,50 € pro bezahltem Ticket). Gründungs-Veranstalter: 5 %. Kostenlose Tickets und kostenlose Veranstaltungen kosten nichts."],
      ["4. Zählung und Rechnungen", "Das System zählt jedes Ticket. Sie sehen in Ihrem Dashboard dieselben Zahlen wie AfroKauf. AfroKauf kann im Vorverkauf wöchentlich Rechnungen schicken und schickt am Tag nach der Veranstaltung eine Schlussrechnung. Rechnungen sind innerhalb von 14 Tagen zu zahlen."],
      ["5. Werbepaket (freiwillig)", "Für 49 € pro Veranstaltung bewirbt AfroKauf Ihre Veranstaltung: ein Platz im AfroKauf-Livestream, zwei Beiträge in den sozialen Medien und, wo möglich, ein Plakat in Mitgliedsgeschäften. Das Paket wird im Voraus berechnet und muss vor dem Livestream-Termin bezahlt sein."],
      ["6. Ihre Pflichten", "Sie machen wahre und vollständige Angaben zur Veranstaltung. Sie führen die Veranstaltung wie beschrieben durch. Ort, Genehmigungen, Sicherheit, Musikrechte (z. B. GEMA), Versicherung und Steuern liegen in Ihrer Verantwortung. Sie lassen jede Person mit gültigem Ticket ein. Sie informieren AfroKauf sofort über jede Änderung von Datum, Uhrzeit, Ort oder Programm."],
      ["7. Absage und Erstattung", "Wird die Veranstaltung abgesagt oder verlegt, erstatten Sie jedem Käufer den vollen Preis innerhalb von 14 Tagen. AfroKauf informiert alle Käufer per E-Mail. Für Tickets, die vor der Rechnungsstellung erstattet werden, fällt keine Gebühr an."],
      ["8. Ticketmengen und andere Verkaufswege", "Sie bestimmen, wie viele Tickets AfroKauf je Ticketart verkaufen darf. Wenn Sie auch anderswo Tickets verkaufen, achten Sie darauf, dass die Gesamtzahl die Kapazität des Ortes nicht übersteigt."],
      ["9. Käuferdaten", "Sie erhalten Name, E-Mail und Telefon Ihrer Käufer nur für diese Veranstaltung: um Zahlungen zu prüfen, für den Einlass und um über diese Veranstaltung zu informieren. Werbung dürfen Sie nur an Käufer schicken, die das Werbe-Kästchen angekreuzt haben. Sie geben die Daten nicht weiter und löschen sie spätestens 3 Monate nach der Veranstaltung, außer das Gesetz verlangt eine längere Aufbewahrung."],
      ["10. Offene Rechnungen", "Solange eine Rechnung überfällig ist, stellt AfroKauf keine neuen Veranstaltungen für Sie ein. Nach einer Erinnerung kann AfroKauf den Ticketverkauf Ihrer laufenden Veranstaltungen pausieren."],
      ["11. Ende der Vereinbarung", "Beide Seiten können diese Vereinbarung jederzeit per E-Mail beenden. Bereits verkaufte Tickets bleiben gültig, und die Gebühren für bereits verkaufte Tickets bleiben fällig."],
      ["12. Recht", "Es gilt deutsches Recht. Ist ein Teil dieser Vereinbarung unwirksam, bleibt der Rest gültig."]
    ]
  },
  "Français": {
    "title": "Billetterie AfroKauf : accord organisateur",
    "intro": "Cet accord est conclu entre AfroKauf Verbund (« AfroKauf ») et l’organisateur inscrit (« vous »). Vous l’acceptez en cochant la case du formulaire « Vendre des billets ». Il s’applique à chaque événement que vous vendez via AfroKauf.",
    "sections": [
      ["1. Ce que fait AfroKauf", "AfroKauf présente votre événement sur son site et dans sa boutique, prend les réservations, envoie à chaque acheteur des billets uniques avec un QR code, et vous donne un tableau de bord privé et une page de contrôle à l’entrée. AfroKauf vend les billets en votre nom, comme intermédiaire. Vous êtes l’organisateur de l’événement et le vendeur des billets."],
      ["2. Paiements", "Les acheteurs vous paient directement, avec votre propre lien PayPal (compte PayPal professionnel, « Biens et services »). AfroKauf ne reçoit ni ne détient jamais l’argent des billets. Quand un paiement arrive, vous cliquez sur « Payé » dans votre tableau de bord, si possible sous 24 heures. C’est seulement alors que les billets sont envoyés. Les réservations non payées à temps expirent et les billets redeviennent libres."],
      ["3. Commission AfroKauf", "Pour chaque billet payé, AfroKauf facture un pourcentage du prix du billet, avec un minimum par billet payé. Le taux figure dans votre e-mail de confirmation et reste le même pour cet événement. Taux standard : 8 % (au moins 0,50 € par billet payé). Organisateurs fondateurs : 5 %. Les billets et événements gratuits ne coûtent rien."],
      ["4. Comptage et factures", "Le système compte chaque billet. Vous voyez dans votre tableau de bord les mêmes chiffres qu’AfroKauf. AfroKauf peut envoyer des factures chaque semaine pendant la prévente et envoie une facture finale le lendemain de l’événement. Les factures sont payables sous 14 jours."],
      ["5. Pack promotion (facultatif)", "Pour 49 € par événement, AfroKauf fait la promotion de votre événement : un passage dans le live AfroKauf, deux publications sur les réseaux sociaux et, si possible, une affiche dans les boutiques membres. Le pack est facturé à l’avance et doit être payé avant le passage en live."],
      ["6. Vos obligations", "Vous donnez des informations vraies et complètes sur l’événement. Vous organisez l’événement comme décrit. Le lieu, les autorisations, la sécurité, les droits musicaux (par ex. GEMA), l’assurance et les impôts relèvent de votre responsabilité. Vous laissez entrer toute personne ayant un billet valable. Vous informez AfroKauf immédiatement de tout changement de date, d’heure, de lieu ou de programme."],
      ["7. Annulation et remboursement", "Si l’événement est annulé ou déplacé, vous remboursez entièrement chaque acheteur sous 14 jours. AfroKauf informe tous les acheteurs par e-mail. Aucune commission n’est due pour les billets remboursés avant d’être facturés."],
      ["8. Nombre de billets et autres ventes", "Vous décidez combien de billets AfroKauf peut vendre pour chaque type. Si vous vendez aussi des billets ailleurs, veillez à ce que le total ne dépasse pas la capacité du lieu."],
      ["9. Données des acheteurs", "Vous recevez le nom, l’e-mail et le téléphone de vos acheteurs uniquement pour cet événement : vérifier les paiements, gérer l’entrée et les informer sur cet événement. Vous ne pouvez leur envoyer de publicité que s’ils ont coché la case marketing. Vous ne transmettez pas les données et vous les supprimez au plus tard 3 mois après l’événement, sauf si la loi impose de les garder."],
      ["10. Factures impayées", "Tant qu’une facture est en retard, AfroKauf ne publie pas de nouvel événement pour vous. Après un rappel, AfroKauf peut suspendre la vente de billets de vos événements en cours."],
      ["11. Fin de l’accord", "Chaque partie peut mettre fin à cet accord à tout moment par e-mail. Les billets déjà vendus restent valables et les commissions sur ces billets restent dues."],
      ["12. Droit applicable", "Le droit allemand s’applique. Si une partie de cet accord n’est pas valable, le reste demeure valable."]
    ]
  }
};
/*AGREEMENT-END*/

// ------------------------------------------------------------------ small helpers
function evW_(lang) { return EV_WORDS[lang_(lang)]; }
function evOW_(lang) { return EV_ORG_WORDS[lang_(lang)]; }
function evMoney_(v) { var n = num_(v); return isNaN(n) ? 0 : Math.round(n * 100) / 100; }
function evNum_(cfg, key, dflt) { var n = num_(cfg[key]); return isNaN(n) ? dflt : n; }
function evRand_(n) {
  var bytes = Utilities.computeHmacSha256Signature(Utilities.getUuid(), secret_()), s = '';
  for (var i = 0; i < n; i++) s += EV_CODE.charAt(((bytes[i] % 256) + 256) % 256 % EV_CODE.length);
  return s;
}
function evDate_(v) {     // a cell (Date or text) -> 'yyyy-MM-dd'
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  var m = String(v || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || String(v || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (!m) return '';
  var y = m[1].length === 4 ? m[1] : m[3], d = m[1].length === 4 ? m[3] : m[1];
  return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + d).slice(-2);
}
function evTime_(v) {     // a cell (Date or text) -> 'HH:mm'
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'HH:mm');
  var m = String(v || '').trim().match(/^(\d{1,2})[:.h](\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}
// 'yyyy-MM-dd' + 'HH:mm' in German time -> Date
function evWhen_(date, time) {
  if (!date) return null;
  var t = time || '00:00';
  var guess = new Date(date + 'T' + t + ':00Z');
  if (isNaN(guess.getTime())) return null;
  var off = Utilities.formatDate(guess, TZ, 'Z');            // +0100 or +0200
  return new Date(date + 'T' + t + ':00' + off.slice(0, 3) + ':' + off.slice(3));
}
function evNice_(date, lang) {   // '2027-01-23' -> 'Sat 23.01.2027'
  var d = evWhen_(date, '12:00');
  if (!d) return date || '';
  var days = { English: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], Deutsch: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    'Français': ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'] }[lang_(lang)];
  var wd = parseInt(Utilities.formatDate(d, TZ, 'u'), 10) % 7;
  return (isNaN(wd) ? '' : days[wd] + ' ') + Utilities.formatDate(d, TZ, 'dd.MM.yyyy');
}
function evFill_(s, t) { return String(s).replace(/\{\{(\w+)\}\}/g, function (_, k) { return t[k] != null ? t[k] : ''; }); }
function evP_(b, html) { return '<p style="' + F_ + 'font-size:15px;color:#222222;line-height:1.7;margin:0 0 14px;">' + html + '</p>'; }
function evIsEmail_(s) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(s || '')); }
function evSheet_(name, cols) { return ensureSheet_(name, cols); }
function evPut_(sh, map, r, vals) { Object.keys(vals).forEach(function (k) { if (map[k]) sh.getRange(r, map[k]).setValue(safeCell_(vals[k])); }); }
function evAppend_(s, vals) {
  var row = new Array(s.sh.getLastColumn());
  for (var i = 0; i < row.length; i++) row[i] = '';
  Object.keys(vals).forEach(function (k) { if (s.map[k]) row[s.map[k] - 1] = safeCell_(vals[k]); });
  s.sh.appendRow(row);
  return s.sh.getLastRow();
}
function evFindRow_(rows, col, id) { for (var i = rows.length - 1; i >= 0; i--) if (String(rows[i].get(col)) === String(id)) return rows[i]; return null; }

// "Early bird | 15 | 50 | 2027-01-10" per line -> [{name, price, qty, until, note}]
function evTypes_(text) {
  return String(text || '').split(/\r?\n/).map(function (line) {
    var p = line.split('|').map(function (x) { return x.trim(); });
    if (!p[0]) return null;
    var price = /^(free|gratis|kostenlos|gratuit|0)$/i.test(p[1] || '') ? 0 : evMoney_(p[1]);
    var qty = parseInt(p[2], 10);
    return { name: clean_(p[0], 40), price: price, qty: isNaN(qty) ? 0 : qty, until: evDate_(p[3]), note: clean_(p[4] || '', 80) };
  }).filter(function (t) { return t && t.qty > 0; });
}
function evTypesText_(list) {
  return list.map(function (t) { return [t.name, t.price ? String(t.price).replace('.', ',') : '0', t.qty, t.until || '', t.note || ''].join(' | ').replace(/( \| )+$/, ''); }).join('\n');
}
function evRate_(cfg, founding) { return founding ? evNum_(cfg, 'Events: founding organiser rate %', 5) : evNum_(cfg, 'Events: standard rate %', 8); }
function evFee_(price, rate, min) { return price > 0 ? Math.max(Math.round(price * rate) / 100, min) : 0; }

// One event row -> a plain object with everything the code needs.
function evRead_(row) {
  var g = row.get;
  return { r: row.r, id: String(g('Event ID')), status: String(g('Status')), orgId: String(g('Organiser ID')), org: String(g('Organiser name')),
    orgEmail: String(g('Organiser email')).trim(), orgPhone: String(g('Organiser phone')), title: String(g('Title')), date: evDate_(g('Date')),
    start: evTime_(g('Start')), end: evTime_(g('End')), venue: String(g('Venue')), address: String(g('Address')), city: String(g('City')),
    description: String(g('Description')), types: evTypes_(g('Ticket types')), capacity: parseInt(g('Capacity'), 10) || 0,
    door: String(g('Door price')), close: evDate_(g('Sales close')), closeTime: evTime_(g('Sales close')), rate: evMoney_(g('Rate %')),
    paypal: String(g('PayPal link')).trim(), promo: /^y/i.test(String(g('Promotion'))), page: String(g('Event page link')).trim(),
    lang: lang_(g('Language')), told: String(g('Organiser told')) };
}
function evEvents_() { var s = rowObjects_(evSheet_(EV_EVENTS, EV_COLS).sh); return s; }
function evGetEvent_(id) {
  var s = evEvents_(), row = evFindRow_(s.rows, 'Event ID', id);
  return row ? evRead_(row) : null;
}
function evStartAt_(ev) { return evWhen_(ev.date, ev.start || '00:00'); }
function evCloseAt_(ev) { return ev.close ? evWhen_(ev.close, ev.closeTime || '23:59') : evStartAt_(ev); }
function evPlace_(ev) { return [ev.venue, ev.address, ev.address.indexOf(ev.city) > -1 ? '' : ev.city].filter(String).join(', '); }
function evWhenText_(ev, lang) { return evNice_(ev.date, lang) + (ev.start ? ', ' + ev.start + (ev.end ? '–' + ev.end : '') : ''); }

// Counts per ticket type: paid tickets + reservations that still hold tickets.
function evCounts_(ev, resRows, now) {
  var c = { types: {}, paid: 0, waiting: 0, sales: 0 };
  ev.types.forEach(function (t) { c.types[t.name] = { paid: 0, waiting: 0 }; });
  resRows.forEach(function (x) {
    if (String(x.get('Event ID')) !== ev.id) return;
    var st = String(x.get('Status')), q = parseInt(x.get('Qty'), 10) || 0, ty = String(x.get('Ticket type'));
    var bucket = c.types[ty] || (c.types[ty] = { paid: 0, waiting: 0 });
    if (st === 'Paid') { bucket.paid += q; c.paid += q; c.sales += evMoney_(x.get('Total')); }
    else if (st === 'Waiting for payment') {
      var by = x.get('Pay by'); by = by instanceof Date ? by : new Date(by);
      if (!(by instanceof Date) || isNaN(by.getTime()) || by > now) { bucket.waiting += q; c.waiting += q; }
    }
  });
  c.sales = Math.round(c.sales * 100) / 100;
  return c;
}
// What a buyer can choose right now.
function evOffer_(ev, counts, now) {
  var total = counts.paid + counts.waiting, capLeft = ev.capacity ? Math.max(ev.capacity - total, 0) : 1e9;
  return ev.types.map(function (t) {
    var used = counts.types[t.name] || { paid: 0, waiting: 0 };
    var left = Math.max(Math.min(t.qty - used.paid - used.waiting, capLeft), 0);
    var over = t.until && evWhen_(t.until, '23:59') < now;
    return { name: t.name, price: t.price, priceText: t.price ? euro_(t.price) : '0 €', left: left, until: t.until, note: t.note,
      available: !over && left > 0, ended: !!over, soldOut: !over && left <= 0 };
  });
}
function evSaleState_(ev, now) {
  if (ev.status !== 'On sale') return ev.status === 'Cancelled' ? 'cancelled' : ev.status === 'Paused' ? 'paused' : ev.status === 'New' ? 'soon' : 'closed';
  var close = evCloseAt_(ev);
  if (close && close < now) return 'closed';
  return 'open';
}

// ================================================================== WEBSITE → SCRIPT (doPost kinds ev-*)
function evPost_(d) {
  var k = String(d.kind || '');
  if (k === 'ev-info') return evInfo_(d);
  if (k === 'ev-reserve') return evReserve_(d);
  if (k === 'ev-submit') return evSubmit_(d);
  return { ok: false, error: 'Unknown request.' };
}

// Live prices and tickets left for the event page (cached 30 seconds).
function evInfo_(d) {
  var id = String(d.event || '').toUpperCase();
  if (!/^EV\d{4,}$/.test(id)) return { ok: false, error: 'Unknown event.' };
  var cache = CacheService.getScriptCache(), hit = cache.get('evi' + id);
  if (hit) return JSON.parse(hit);
  var ev = evGetEvent_(id);
  if (!ev || ev.status === 'Rejected') return { ok: false, error: 'Unknown event.' };
  var now = new Date(), res = rowObjects_(evSheet_(EV_RES, EV_RES_COLS).sh).rows;
  var offer = evOffer_(ev, evCounts_(ev, res, now), now);
  var out = { ok: true, id: ev.id, title: ev.title, date: ev.date, start: ev.start, end: ev.end, place: evPlace_(ev), organiser: ev.org,
    state: evSaleState_(ev, now), free: offer.every(function (t) { return !t.price; }), types: offer,
    holdHours: evNum_(config_(), 'Events: hours to pay a reservation', 48), max: EV_MAX_QTY, door: ev.door };
  cache.put('evi' + id, JSON.stringify(out), 30);
  return out;
}

// A buyer reserves tickets. Paid tickets wait for payment; free tickets are sent at once.
function evReserve_(d) {
  if (d.company2) return { ok: true, ref: 'RS-0000-TEST', total: 0 };
  var id = String(d.event || '').toUpperCase(), qty = parseInt(d.qty, 10);
  var name = clean_(d.name, 80), email = clean_(d.email, 120).toLowerCase(), phone = clean_(d.phone, 30);
  if (!/^EV\d{4,}$/.test(id)) return { ok: false, error: 'Unknown event.' };
  if (!name) return { ok: false, error: 'Please write your name.' };
  if (!evIsEmail_(email)) return { ok: false, error: 'Please check your email address. Your tickets are sent there.' };
  if (!(qty >= 1 && qty <= EV_MAX_QTY)) return { ok: false, error: 'Please choose 1 to ' + EV_MAX_QTY + ' tickets.' };
  if (d.consent !== true) return { ok: false, error: 'Please agree to the privacy note.' };
  if (!underLimit_()) return { ok: false, error: 'Too many requests right now. Please try again in an hour.' };
  var cfg = config_(), lang = langFromCode_(d.language), now = new Date();
  var hold = evNum_(cfg, 'Events: hours to pay a reservation', 48);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'Many people are buying right now. Please try again in a minute.' };
  var ref, ev, type, total, payBy, free, tickets = [];
  try {
    ev = evGetEvent_(id);
    if (!ev) return { ok: false, error: 'Unknown event.' };
    var state = evSaleState_(ev, now);
    if (state !== 'open') return { ok: false, error: state === 'cancelled' ? 'This event is cancelled.' : 'Ticket sales for this event are closed.' };
    var R = evSheet_(EV_RES, EV_RES_COLS), resRows = rowObjects_(R.sh).rows;
    var offer = evOffer_(ev, evCounts_(ev, resRows, now), now);
    type = offer.filter(function (t) { return t.name === String(d.type || ''); })[0];
    if (!type) return { ok: false, error: 'Please choose a ticket type.' };
    if (type.ended) return { ok: false, error: '"' + type.name + '" is no longer on sale. Please choose another ticket.' };
    if (type.left < qty) return { ok: false, error: type.left ? 'Only ' + type.left + ' "' + type.name + '" tickets are left.' : '"' + type.name + '" is sold out.' };
    total = Math.round(type.price * qty * 100) / 100;
    free = total === 0;
    payBy = new Date(now.getTime() + hold * 3600e3);
    var start = evStartAt_(ev);
    if (start && payBy > start) payBy = start;
    var seen = {};
    resRows.forEach(function (x) { seen[String(x.get('Reservation'))] = true; });
    do { ref = 'RS-' + id.slice(2) + '-' + evRand_(4); } while (seen[ref]);
    evAppend_(R, { 'Reservation': ref, 'Received': now, 'Status': free ? 'Paid' : 'Waiting for payment', 'Event ID': id, 'Event': ev.title,
      'Ticket type': type.name, 'Qty': qty, 'Price': type.price, 'Total': total, 'Buyer': name, 'Email': email, 'Phone': phone,
      'Language': lang, 'Source': clean_(d.source, 40) || 'website', 'Pay by': free ? '' : payBy, 'Paid on': free ? now : '', 'Paid by': free ? 'free ticket' : '',
      'Privacy consent': 'Yes ' + stamp_(now, 'dd.MM.yyyy HH:mm') + (d.page_url ? ' · ' + clean_(d.page_url, 150) : ''),
      'Marketing consent': d.marketing === true ? 'Yes ' + stamp_(now, 'dd.MM.yyyy HH:mm') : 'No' });
    if (free) tickets = evIssue_(ref);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  CacheService.getScriptCache().put('evi' + id, '', 1);
  var payUrl = free ? '' : evPayUrl_(ev.paypal, total);
  try {
    if (free) evSendTickets_(cfg, ref);
    else evReservationEmails_(cfg, ev, { ref: ref, type: type.name, qty: qty, total: total, payBy: payBy, name: name, email: email, lang: lang, payUrl: payUrl });
  } catch (e) { console.error('reservation mail failed', e); }
  return { ok: true, ref: ref, total: total, totalText: euro_(total), free: free, payUrl: payUrl, tickets: tickets.length,
    payBy: free ? '' : stamp_(payBy, 'dd.MM.yyyy HH:mm'), organiser: ev.org };
}
// A paypal.me link gets the amount added, so the buyer does not have to type it.
function evPayUrl_(link, total) {
  link = String(link || '').trim();
  if (!/^https:\/\//i.test(link)) return '';
  if (/^https:\/\/(www\.)?paypal\.me\/[\w.-]+\/?$/i.test(link)) return link.replace(/\/$/, '') + '/' + total.toFixed(2) + 'EUR';
  return link;
}

// The organiser sends an event from the "Sell tickets" page.
function evSubmit_(d) {
  if (d.company2) return { ok: true, id: 'EV0000' };
  var o = d.organiser || {}, e = d.event || {};
  var problem = (!clean_(o.name) && 'Organiser name is missing.') || (!clean_(o.person) && 'Your name is missing.') ||
    (!evIsEmail_(clean_(o.email)) && 'Email address is not valid.') || (clean_(o.phone).replace(/\D/g, '').length < 6 && 'Phone is missing.') ||
    (!clean_(e.title) && 'Event title is missing.') || (!evDate_(e.date) && 'Date is missing.') || (!evTime_(e.start) && 'Start time is missing.') ||
    (!clean_(e.venue) && 'Venue is missing.') || (!clean_(e.city) && 'City is missing.') || (d.agree !== true && 'Please accept the organiser agreement.') || '';
  if (problem) return { ok: false, error: problem };
  var types = (Array.isArray(e.types) ? e.types : []).slice(0, 8).map(function (t) {
    return { name: clean_(t.name, 40), price: evMoney_(t.price), qty: Math.max(0, Math.min(5000, parseInt(t.qty, 10) || 0)), until: evDate_(t.until), note: clean_(t.note, 80) };
  }).filter(function (t) { return t.name && t.qty > 0 && t.price >= 0; });
  if (!types.length) return { ok: false, error: 'Please add at least one ticket type.' };
  var paid = types.some(function (t) { return t.price > 0; });
  var paypal = clean_(o.paypal, 200);
  if (paid && !/^https:\/\/\S+$/i.test(paypal)) return { ok: false, error: 'Please add your PayPal link (it starts with https://).' };
  if (e.flyer && (typeof e.flyer.data !== 'string' || e.flyer.data.length > 6e6)) return { ok: false, error: 'The flyer is too big.' };
  if (!underLimit_()) return { ok: false, error: 'Too many sign-ups right now. Please try again in an hour.' };
  var cfg = config_(), now = new Date(), lang = langFromCode_(o.language || d.language);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var id, org, rate;
  try {
    var O = evSheet_(EV_ORGS, EV_ORG_COLS), orgs = rowObjects_(O.sh).rows;
    var email = clean_(o.email, 120).toLowerCase();
    var found = orgs.filter(function (x) { return String(x.get('Email')).toLowerCase() === email; })[0];
    if (found && String(found.get('Status')) === 'Blocked') return { ok: false, error: 'Please contact AfroKauf before you list a new event.' };
    if (found) {
      org = { id: String(found.get('Organiser ID')), founding: /^y/i.test(String(found.get('Founding'))), rate: evMoney_(found.get('Rate %')) };
      evPut_(O.sh, O.map, found.r, { 'Phone': clean_(o.phone, 30), 'PayPal link': paypal || found.get('PayPal link'), 'Language': lang,
        'Agreement': 'Accepted ' + stamp_(now, 'dd.MM.yyyy HH:mm') + ' · version ' + cfg['Events: organiser agreement version'],
        'Events': (parseInt(found.get('Events'), 10) || 0) + 1 });
    } else {
      var foundingTaken = orgs.filter(function (x) { return /^y/i.test(String(x.get('Founding'))); }).length;
      var end = evWhen_(evDate_(cfg['Events: founding offer ends (date)']), '23:59');
      var founding = foundingTaken < evNum_(cfg, 'Events: founding places', 5) && (!end || now <= end);
      var top = 0;
      orgs.forEach(function (x) { var n = parseInt(String(x.get('Organiser ID')).replace(/\D/g, ''), 10); if (n > top) top = n; });
      org = { id: 'ORG-' + ('000' + (top + 1)).slice(-4), founding: founding, rate: evRate_(cfg, founding) };
      evAppend_(O, { 'Organiser ID': org.id, 'Received': now, 'Status': 'Active', 'Organiser name': clean_(o.name, 120), 'Contact person': clean_(o.person, 80),
        'Email': email, 'Phone': clean_(o.phone, 30), 'Street and number': clean_(o.street, 120), 'Postcode': clean_(o.zip, 10), 'City': clean_(o.city, 60),
        'PayPal link': paypal, 'Rate %': org.rate, 'Founding': founding ? 'Yes' : 'No',
        'Agreement': 'Accepted ' + stamp_(now, 'dd.MM.yyyy HH:mm') + ' · version ' + cfg['Events: organiser agreement version'], 'Language': lang, 'Events': 1 });
    }
    rate = org.rate || evRate_(cfg, org.founding);
    var E = evSheet_(EV_EVENTS, EV_COLS), evRows = rowObjects_(E.sh).rows, max = 0;
    evRows.forEach(function (x) { var n = parseInt(String(x.get('Event ID')).slice(2), 10); if (n > max) max = n; });
    id = 'EV' + ('000' + (max + 1)).slice(-4);
    var address = [clean_(e.street, 120), [clean_(e.zip, 10), clean_(e.city, 60)].filter(String).join(' ')].filter(String).join(', ');
    evAppend_(E, { 'Event ID': id, 'Received': now, 'Status': 'New', 'Organiser ID': org.id, 'Organiser name': clean_(o.name, 120),
      'Organiser email': email, 'Organiser phone': clean_(o.phone, 30), 'Title': clean_(e.title, 120), 'Date': evDate_(e.date), 'Start': evTime_(e.start),
      'End': evTime_(e.end), 'Venue': clean_(e.venue, 120), 'Address': address, 'City': clean_(e.city, 60), 'Description': clean_(e.description, 3000),
      'Ticket types': evTypesText_(types), 'Capacity': parseInt(e.capacity, 10) || '', 'Door price': clean_(e.door, 60),
      'Sales close': evDate_(e.close) || '', 'Rate %': rate, 'PayPal link': paypal, 'Promotion': d.promotion === true ? 'Yes' : 'No',
      'Language': lang, 'Notes': clean_(e.note, 500) });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  var flyer = '';
  try { flyer = evSaveFlyer_(id, clean_(e.title, 60), e.flyer); } catch (err) { console.error('flyer', err); }
  var ev = evGetEvent_(id);
  var E2 = evSheet_(EV_EVENTS, EV_COLS), post = evPostCode_(ev, cfg);
  evPut_(E2.sh, E2.map, ev.r, { 'Flyer': flyer, 'Post title': post.title, 'Post labels': post.labels, 'Post code (paste in HTML view)': post.code });
  try { evSubmitEmails_(cfg, ev, org, lang, flyer); } catch (err2) { console.error('submit mail', err2); }
  return { ok: true, id: id, rate: rate };
}
function evSaveFlyer_(id, title, f) {
  if (!f || !f.data) return '';
  var props = PropertiesService.getScriptProperties(), fid = props.getProperty('EV_FLYER_FOLDER'), folder = null;
  if (fid) { try { folder = DriveApp.getFolderById(fid); } catch (e) {} }
  if (!folder) { folder = DriveApp.createFolder('AfroKauf event flyers'); props.setProperty('EV_FLYER_FOLDER', folder.getId()); }
  var bytes = Utilities.base64Decode(String(f.data));
  if (bytes.length > 4 * 1024 * 1024) return '';
  return folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', id + ' ' + title + '.jpg')).getUrl();
}

// The ready-to-paste Blogger post for an event.
function evPostCode_(ev, cfg) {
  var from = ev.types.filter(function (t) { return t.price > 0; }).map(function (t) { return t.price; });
  var price = from.length ? (from.length > 1 ? 'ab ' : '') + euro_(Math.min.apply(null, from)) : 'Free';
  var paras = String(ev.description || '').split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(String)
    .map(function (p) { return '<p>' + text_(p).replace(/\n/g, '<br>') + '</p>'; }).join('\n');
  var code = '<!-- 1. Upload the flyer as the FIRST picture of the post (it becomes the picture on the card). -->\n' +
    '<div class="event-info" data-event-id="' + attr_(ev.id) + '" data-date="' + attr_(ev.date) + '" data-time="' + attr_(ev.start + (ev.end ? '-' + ev.end : '')) +
    '" data-place="' + attr_([ev.venue, ev.address].filter(String).join(', ')) + '" data-city="' + attr_(ev.city) + '" data-price="' + attr_(price) +
    '" data-organiser="' + attr_(ev.org) + '" data-tickets="yes"></div>\n' + paras;
  return { title: ev.title + ' – ' + evNice_(ev.date, 'Deutsch') + ' – ' + ev.city, labels: 'Events, Tickets, ' + cityLabel_(ev.city), code: code };
}

// ------------------------------------------------------------------ tickets
// Makes one ticket per seat for a paid reservation. Call inside the lock. Returns the ticket numbers.
function evIssue_(ref) {
  var R = evSheet_(EV_RES, EV_RES_COLS), rs = rowObjects_(R.sh), row = evFindRow_(rs.rows, 'Reservation', ref);
  if (!row) throw new Error('Reservation ' + ref + ' not found.');
  if (String(row.get('Tickets'))) return String(row.get('Tickets')).split(/\s*,\s*/);
  var ev = evGetEvent_(String(row.get('Event ID'))), cfg = config_();
  var T = evSheet_(EV_TICKETS, EV_TICKET_COLS), seen = {};
  rowObjects_(T.sh).rows.forEach(function (x) { seen[String(x.get('Ticket'))] = true; });
  var price = evMoney_(row.get('Price')), fee = evFee_(price, ev ? ev.rate : 0, evNum_(cfg, 'Events: minimum commission per paid ticket (€)', 0.5));
  var list = [], now = new Date();
  for (var i = 0; i < (parseInt(row.get('Qty'), 10) || 0); i++) {
    var no;
    do { no = 'AK-' + row.get('Event ID') + '-' + evRand_(6); } while (seen[no]);
    seen[no] = true;
    list.push(no);
    evAppend_(T, { 'Ticket': no, 'Issued': now, 'Status': 'Valid', 'Event ID': row.get('Event ID'), 'Reservation': ref, 'Ticket type': row.get('Ticket type'),
      'Price': price, 'Buyer': row.get('Buyer'), 'Email': row.get('Email'), 'Scans': 0, 'Commission': fee });
  }
  R.sh.getRange(row.r, rs.map['Tickets']).setValue(list.join(', '));
  return list;
}
// Marks a reservation as paid and sends the tickets. who = 'organiser', 'AfroKauf' or 'sheet'.
function evMarkPaid_(ref, who) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var already = false;
  try {
    var R = evSheet_(EV_RES, EV_RES_COLS), rs = rowObjects_(R.sh), row = evFindRow_(rs.rows, 'Reservation', ref);
    if (!row) throw new Error('Reservation ' + ref + ' not found.');
    var st = String(row.get('Status'));
    if (st === 'Paid' && String(row.get('Tickets'))) already = true;
    else {
      if (st === 'Cancelled' || st === 'Refunded') throw new Error(ref + ' is ' + st.toLowerCase() + '. It cannot be marked as paid.');
      if (st === 'Expired') {   // late payment: only if the seats are still free
        var ev = evGetEvent_(String(row.get('Event ID'))), now = new Date();
        var t = evOffer_(ev, evCounts_(ev, rs.rows, now), now).filter(function (x) { return x.name === String(row.get('Ticket type')); })[0];
        if (!t || t.left < (parseInt(row.get('Qty'), 10) || 0)) throw new Error('This reservation expired and the tickets were sold to someone else. Please pay the money back.');
      }
      evPut_(R.sh, rs.map, row.r, { 'Status': 'Paid', 'Paid on': new Date(), 'Paid by': who || '' });
      evIssue_(ref);
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  if (!already) evSendTickets_(config_(), ref);
  CacheService.getScriptCache().put('eviEV' + String(ref).split('-')[1], '', 1);
  return { ok: true, already: already };
}
// Organiser cancels a reservation that was not paid, or marks a paid one as refunded (its tickets stop working).
function evCancelRes_(ref, refund, who) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var R = evSheet_(EV_RES, EV_RES_COLS), rs = rowObjects_(R.sh), row = evFindRow_(rs.rows, 'Reservation', ref);
    if (!row) throw new Error('Reservation ' + ref + ' not found.');
    var st = String(row.get('Status'));
    if (refund && st !== 'Paid') throw new Error('Only paid reservations can be refunded.');
    if (!refund && ['Waiting for payment', 'Expired'].indexOf(st) < 0) throw new Error('Only unpaid reservations can be cancelled.');
    evPut_(R.sh, rs.map, row.r, { 'Status': refund ? 'Refunded' : 'Cancelled',
      'Notes': stamp_(new Date(), 'dd.MM.yyyy HH:mm') + ' ' + (refund ? 'refunded' : 'cancelled') + ' by ' + who + (row.get('Notes') ? '\n' + row.get('Notes') : '') });
    if (refund) {
      var T = evSheet_(EV_TICKETS, EV_TICKET_COLS), ts = rowObjects_(T.sh);
      ts.rows.forEach(function (x) { if (String(x.get('Reservation')) === ref) T.sh.getRange(x.r, ts.map['Status']).setValue('Cancelled'); });
    }
  } finally {
    lock.releaseLock();
  }
  CacheService.getScriptCache().put('eviEV' + String(ref).split('-')[1], '', 1);
  return { ok: true };
}

// ------------------------------------------------------------------ emails to buyers
function evBuyerRows_(W, ev, lang, extra) {
  return [[W.event, ev.title], [W.when, evWhenText_(ev, lang)], [W.where, evPlace_(ev)], [W.organiser, ev.org]].concat(extra || []);
}
function evReservationEmails_(cfg, ev, r) {
  var W = evW_(r.lang), b = brand_(cfg, r.lang), payBy = stamp_(r.payBy, 'dd.MM.yyyy HH:mm');
  var t = { event: ev.title, payBy: payBy, total: euro_(r.total), org: ev.org, ref: r.ref };
  var body = evP_(b, esc_(W.hello + ' ' + r.name.split(/\s+/)[0] + ',')) + renderText_(evFill_(W.resIntro, t), b).html +
    detailsTable_(b, evBuyerRows_(W, ev, r.lang, [[W.tickets, r.qty + ' × ' + r.type], [W.total, euro_(r.total)], [W.reservation, r.ref], [W.payBy, payBy]])) +
    (r.payUrl ? button_(b, evFill_(W.pay, t), r.payUrl) : '') + renderText_(evFill_(W.resHow, t), b).html;
  var subject = evFill_(W.subjRes, t);
  var plain = renderText_(evFill_(W.resIntro, t) + '\n\n' + evFill_(W.resHow, t), b).plain + (r.payUrl ? '\n\nPayPal: ' + r.payUrl : '');
  send_(r.email, subject, plain, b, wrapEmail_(b, { lang: r.lang, banner: ['info', r.ref, W.reserved], body: body, ref: r.ref, why: W.why, preheader: subject }));
  var copyMe = cfgYes_(cfg, 'Events: email me for every reservation?') ? notifyTo_(cfg) : '';
  if (cfgYes_(cfg, 'Events: email the organiser for every reservation?') && evIsEmail_(ev.orgEmail)) {
    var OW = evW_(ev.lang), ob = brand_(cfg, ev.lang), ot = { qty: r.qty, type: r.type, total: euro_(r.total), buyer: r.name, ref: r.ref };
    var dash = link_(cfg, 'org', ev.id, ev.lang);
    var obody = renderText_(evFill_(OW.orgNewIntro, ot), ob).html + detailsTable_(ob, [[OW.reservation, r.ref], [OW.tickets, r.qty + ' × ' + r.type],
      [OW.total, euro_(r.total)], [OW.name, r.name], ['Email', r.email], [OW.payBy, payBy]]) + (dash ? button_(ob, OW.dashboard, dash) : '');
    var osubj = evFill_(OW.subjOrgNew, ot);
    var o = mailOptions_(ob, wrapEmail_(ob, { lang: ev.lang, banner: ['info', ev.title, OW.orgNew], body: obody, ref: ev.id, why: OW.whyOrg, preheader: osubj }),
      { to: ev.orgEmail, subject: osubj, body: renderText_(evFill_(OW.orgNewIntro, ot), ob).plain + (dash ? '\n\n' + dash : '') });
    if (copyMe && copyMe !== ev.orgEmail) o.bcc = copyMe;
    MailApp.sendEmail(o);
  } else if (copyMe) {
    MailApp.sendEmail({ to: copyMe, subject: '[AfroKauf] Reservation ' + r.ref + ': ' + r.qty + ' × ' + r.type + ' (' + euro_(r.total) + ')',
      body: ev.title + '\n' + r.name + ' <' + r.email + '>\nPay by ' + payBy });
  }
}
// The tickets: one email per reservation, every ticket with its own QR code.
function evSendTickets_(cfg, ref) {
  var rs = rowObjects_(evSheet_(EV_RES, EV_RES_COLS).sh), row = evFindRow_(rs.rows, 'Reservation', ref);
  if (!row) return;
  var ev = evGetEvent_(String(row.get('Event ID'))), lang = lang_(row.get('Language')), W = evW_(lang), b = brand_(cfg, lang);
  var list = String(row.get('Tickets')).split(/\s*,\s*/).filter(String), name = String(row.get('Buyer')), free = !evMoney_(row.get('Total'));
  var t = { event: ev.title };
  var images = {}, cards = list.map(function (no, i) {
    images['qr' + i] = qrImage_(no, 6, 24).blob;
    return '<table role="presentation" width="100%" style="border-collapse:collapse;border:2px dashed ' + b.accent + ';border-radius:10px;margin:0 0 16px;"><tr>' +
      '<td style="padding:14px;width:210px;text-align:center;vertical-align:middle;"><img src="cid:qr' + i + '" alt="' + esc_(no) + '" style="display:block;margin:0 auto;max-width:100%;"></td>' +
      '<td style="padding:14px 14px 14px 4px;vertical-align:middle;' + F_ + '">' +
      '<p style="margin:0 0 4px;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:' + b.clay + ';font-weight:700;">' + esc_(W.ticket) + ' ' + (i + 1) + '/' + list.length + '</p>' +
      '<p style="margin:0 0 8px;font-size:18px;font-weight:700;color:' + b.primary + ';font-family:Consolas,Menlo,monospace;">' + esc_(no) + '</p>' +
      '<p style="margin:0;font-size:14px;color:#222;line-height:1.6;"><strong>' + esc_(row.get('Ticket type')) + '</strong><br>' + esc_(name) + '<br>' +
      esc_(evWhenText_(ev, lang)) + '<br>' + esc_(ev.venue + (ev.city ? ', ' + ev.city : '')) + '</p></td></tr></table>';
  }).join('');
  var page = link_(cfg, 't', ref, lang);
  var body = evP_(b, esc_(W.hello + ' ' + name.split(/\s+/)[0] + ',')) + renderText_(evFill_(free ? W.resFree : W.ticketsIntro, t), b).html +
    sectionLabel_(b, W.yourTickets) + cards + evP_(b, '<strong>' + esc_(W.show) + '</strong>') + (page ? button_(b, W.open, page) : '') +
    detailsTable_(b, evBuyerRows_(W, ev, lang, [[W.reservation, ref]]));
  var subject = evFill_(W.subjTickets, { event: ev.title, ref: ref });
  var o = mailOptions_(b, wrapEmail_(b, { lang: lang, banner: ['ok', ev.title, W.yourTickets], body: body, ref: ref, why: W.why, preheader: subject }),
    { to: String(row.get('Email')), subject: subject, body: list.join('\n') + '\n\n' + evWhenText_(ev, lang) + '\n' + evPlace_(ev) + (page ? '\n\n' + page : '') });
  o.inlineImages = o.inlineImages || {};
  for (var k in images) o.inlineImages[k] = images[k];
  MailApp.sendEmail(o);
}

// ------------------------------------------------------------------ emails to organisers
function evSubmitEmails_(cfg, ev, org, lang, flyer) {
  var OW = evOW_(lang), b = brand_(cfg, lang);
  var t = { event: ev.title, id: ev.id, rate: String(org.rate || ev.rate).replace('.', lang === 'English' ? '.' : ','),
    min: euro_(evNum_(cfg, 'Events: minimum commission per paid ticket (€)', 0.5)), days: evNum_(cfg, 'Invoice: days to pay', 14),
    weekly: cfgYes_(cfg, 'Events: weekly invoices during pre-sale?') ? OW.weekly : '' };
  var W = evW_(lang);
  var body = evP_(b, esc_(W.hello + ',')) + renderText_(evFill_(OW.receivedIntro, t), b).html +
    detailsTable_(b, evBuyerRows_(W, ev, lang, [[W.tickets, ev.types.map(function (x) { return x.name + ': ' + (x.price ? euro_(x.price) : '0 €') + ' (' + x.qty + ')'; }).join('\n')]])) +
    renderText_(evFill_(OW.terms + '\n' + OW.termsList, t), b).html + evP_(b, esc_(OW.attached));
  var subject = evFill_(OW.subjReceived, t);
  var o = mailOptions_(b, wrapEmail_(b, { lang: lang, banner: ['info', ev.id, OW.received], body: body, ref: ev.id, why: W.whyOrg, preheader: subject }),
    { to: ev.orgEmail, subject: subject, body: renderText_(evFill_(OW.receivedIntro, t), b).plain, attachments: [evAgreementPdf_(cfg, lang, ev)] });
  MailApp.sendEmail(o);
  var me = notifyTo_(cfg);
  if (me) MailApp.sendEmail({ to: me, subject: '[AfroKauf] New event ' + ev.id + ': ' + ev.title + ' (' + ev.date + ', ' + ev.city + ')',
    body: 'Organiser: ' + ev.org + ' <' + ev.orgEmail + '> ' + ev.orgPhone + '\nOrganiser ID: ' + org.id + (org.founding ? ' (founding organiser)' : '') +
      '\nRate: ' + (org.rate || ev.rate) + ' %\nTickets:\n' + evTypesText_(ev.types) + '\nPromotion: ' + (ev.promo ? 'Yes' : 'No') + '\nFlyer: ' + (flyer || '(none)') +
      '\n\nCheck the event on the Events tab, make the post (AfroKauf › Events › Show post code), then set the status to "On sale".' });
}
function evAgreementHtml_(cfg, lang, ev) {
  var A = EV_AGREEMENT[lang_(lang)];
  return '<html><head><meta charset="utf-8"><style>body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#1F2420;line-height:1.5;margin:28px;}' +
    'h1{color:#0E4D3A;font-size:18pt;margin:0 0 6px;}h2{color:#0E4D3A;font-size:12pt;margin:16px 0 4px;}.bar{height:6px;background:#E9A23B;margin:0 0 16px;}' +
    '.box{background:#FBF6EE;padding:10px 14px;border-left:4px solid #C4552D;margin:12px 0;}</style></head><body>' +
    '<h1>' + text_(A.title) + '</h1><div class="bar"></div><p>' + text_(A.intro) + '</p>' +
    (ev ? '<div class="box"><b>' + text_(ev.org) + '</b> · ' + text_(ev.orgEmail) + '<br>' + text_(ev.id + ' · ' + ev.title + ' · ' + ev.date) +
      '<br>Rate: ' + text_(String(ev.rate)) + ' % · ' + text_(cfg['Events: organiser agreement version']) + '<br>' + text_(stamp_(new Date(), 'dd.MM.yyyy HH:mm')) + '</div>' : '') +
    A.sections.map(function (s) { return '<h2>' + text_(s[0]) + '</h2><p>' + text_(s[1]) + '</p>'; }).join('') +
    '<p style="color:#7A7A82;font-size:9pt;margin-top:24px;">' + text_(String(cfg['Brand name'] || 'AfroKauf Verbund')) + ' · ' + text_(String(cfg['Website'] || '')) + '</p></body></html>';
}
function evAgreementPdf_(cfg, lang, ev) {
  var name = { English: 'AfroKauf organiser agreement', Deutsch: 'AfroKauf Vereinbarung Veranstalter', 'Français': 'AfroKauf accord organisateur' }[lang_(lang)];
  return Utilities.newBlob(evAgreementHtml_(cfg, lang, ev), 'text/html', name + '.html').getAs('application/pdf').setName(name + '.pdf');
}
// The organiser gets the private links when the event goes on sale.
function evOnSale_(id) {
  var cfg = config_(), ev = evGetEvent_(id);
  if (!ev) throw new Error('Event ' + id + ' not found.');
  if (!evIsEmail_(ev.orgEmail)) throw new Error('The event has no organiser email.');
  if (!ev.page) throw new Error('Paste the event page address into "Event page link" first (publish the post, then copy its address).');
  var dash = link_(cfg, 'org', id, ev.lang), door = link_(cfg, 'door', id, ev.lang);
  if (!dash) throw new Error('Put the web app address (ends with /exec) on the Settings tab first.');
  var OW = evOW_(ev.lang), W = evW_(ev.lang), b = brand_(cfg, ev.lang), t = { event: ev.title };
  var share = ev.page ? 'https://wa.me/?text=' + encodeURIComponent(ev.title + ' – ' + evWhenText_(ev, ev.lang) + '\n' + ev.page + '?from=whatsapp') : '';
  var body = evP_(b, esc_(W.hello + ',')) + renderText_(evFill_(OW.onSaleIntro, t), b).html +
    (ev.page ? detailsTable_(b, [[OW.eventPage, '<a href="' + esc_(ev.page) + '" style="color:' + b.primary + ';">' + esc_(ev.page) + '</a>', true]]) : '') +
    (share ? button_(b, OW.share, share) : '') + renderText_(OW.links, b).html +
    evP_(b, esc_(OW.dash)) + button_(b, W.dashboard, dash) + evP_(b, esc_(OW.doorTxt)) + button_(b, W.door, door) +
    (ev.promo ? evP_(b, esc_(OW.promo)) : '');
  var subject = evFill_(OW.subjOnSale, { event: ev.title, id: id });
  send_(ev.orgEmail, subject, OW.dash + '\n' + dash + '\n\n' + OW.doorTxt + '\n' + door + (ev.page ? '\n\n' + ev.page : ''), b,
    wrapEmail_(b, { lang: ev.lang, banner: ['ok', ev.title, OW.onSale], body: body, ref: id, why: W.whyOrg, preheader: subject }));
  var E = evSheet_(EV_EVENTS, EV_COLS);
  evPut_(E.sh, E.map, ev.r, { 'Organiser told': 'Links sent ' + stamp_(new Date(), 'dd.MM.yyyy HH:mm') });
  CacheService.getScriptCache().put('evi' + id, '', 1);
}
// Event cancelled: every buyer (paid or waiting) gets an email; tickets stop working.
function evCancelEvent_(id) {
  var cfg = config_(), ev = evGetEvent_(id);
  if (!ev) throw new Error('Event ' + id + ' not found.');
  var R = evSheet_(EV_RES, EV_RES_COLS), rs = rowObjects_(R.sh), T = evSheet_(EV_TICKETS, EV_TICKET_COLS), ts = rowObjects_(T.sh), n = 0;
  var E = evSheet_(EV_EVENTS, EV_COLS);
  evPut_(E.sh, E.map, ev.r, { 'Status': 'Cancelled' });
  ts.rows.forEach(function (x) { if (String(x.get('Event ID')) === id && String(x.get('Status')) === 'Valid') T.sh.getRange(x.r, ts.map['Status']).setValue('Cancelled'); });
  rs.rows.forEach(function (x) {
    if (String(x.get('Event ID')) !== id) return;
    var st = String(x.get('Status'));
    if (st === 'Waiting for payment') R.sh.getRange(x.r, rs.map['Status']).setValue('Cancelled');
    if (['Paid', 'Waiting for payment'].indexOf(st) < 0 || !evIsEmail_(x.get('Email'))) return;
    var lang = lang_(x.get('Language')), W = evW_(lang), b = brand_(cfg, lang);
    var t = { event: ev.title, date: evNice_(ev.date, lang), org: ev.org, orgEmail: ev.orgEmail };
    var txt = st === 'Paid' ? W.cancelled : W.cancelled.split('\n\n')[0];
    var body = evP_(b, esc_(W.hello + ' ' + String(x.get('Buyer')).split(/\s+/)[0] + ',')) + renderText_(evFill_(txt, t), b).html +
      detailsTable_(b, evBuyerRows_(W, ev, lang, [[W.reservation, String(x.get('Reservation'))]]));
    send_(String(x.get('Email')), evFill_(W.subjCancel, t), renderText_(evFill_(txt, t), b).plain, b,
      wrapEmail_(b, { lang: lang, banner: ['warn', ev.title, W.cancelledS], body: body, ref: String(x.get('Reservation')), why: W.why }));
    n++;
  });
  CacheService.getScriptCache().put('evi' + id, '', 1);
  return n;
}

// ------------------------------------------------------------------ invoices
// kind 'Commission' (paid tickets not invoiced yet) or 'Promotion' (the package). Returns the invoice number or ''.
function evInvoice_(id, kind, final) {
  var cfg = config_(), ev = evGetEvent_(id);
  if (!ev) throw new Error('Event ' + id + ' not found.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var inv;
  try {
    var T = evSheet_(EV_TICKETS, EV_TICKET_COLS), ts = rowObjects_(T.sh), lines = [], rows = [];
    if (kind === 'Promotion') {
      var price = evNum_(cfg, 'Events: promotion package price (€)', 49);
      lines.push({ text: 'Promotion package: ' + ev.title + ' (' + ev.date + ')', qty: 1, unit: price, sum: price });
    } else {
      var groups = {};
      ts.rows.forEach(function (x) {
        if (String(x.get('Event ID')) !== id || String(x.get('Invoice')) || String(x.get('Status')) === 'Cancelled') return;
        var fee = evMoney_(x.get('Commission'));
        if (!(fee > 0)) return;
        rows.push(x);
        var key = x.get('Ticket type') + '|' + evMoney_(x.get('Price')) + '|' + fee;
        groups[key] = groups[key] || { type: x.get('Ticket type'), price: evMoney_(x.get('Price')), fee: fee, n: 0 };
        groups[key].n++;
      });
      Object.keys(groups).forEach(function (k) {
        var g = groups[k];
        lines.push({ text: 'Commission ' + ev.rate + ' %: ' + g.type + ' à ' + euro_(g.price), qty: g.n, unit: g.fee, sum: Math.round(g.fee * g.n * 100) / 100, sales: g.price * g.n });
      });
    }
    if (!lines.length) return '';
    var small = cfgYes_(cfg, 'Invoice: small business, no VAT (§ 19 UStG)?'), vatPct = small ? 0 : evNum_(cfg, 'Invoice: VAT % (if not small business)', 19);
    var net = Math.round(lines.reduce(function (a, l) { return a + l.sum; }, 0) * 100) / 100;
    var vat = Math.round(net * vatPct) / 100, total = Math.round((net + vat) * 100) / 100;
    var I = evSheet_(EV_INV, EV_INV_COLS), year = Utilities.formatDate(new Date(), TZ, 'yyyy'), count = 0;
    rowObjects_(I.sh).rows.forEach(function (x) { if (String(x.get('Invoice')).indexOf('AK-R-' + year + '-') === 0) count++; });
    inv = 'AK-R-' + year + '-' + ('000' + (count + 1)).slice(-4);
    var due = new Date(Date.now() + evNum_(cfg, 'Invoice: days to pay', 14) * 864e5);
    var o = rowObjects_(evSheet_(EV_ORGS, EV_ORG_COLS).sh).rows.filter(function (x) { return String(x.get('Organiser ID')) === ev.orgId; })[0];
    var org = { name: ev.org, email: ev.orgEmail, address: o ? [o.get('Contact person'), o.get('Street and number'), [o.get('Postcode'), o.get('City')].join(' ').trim()].filter(String).join('\n') : '' };
    var sales = lines.reduce(function (a, l) { return a + (l.sales || 0); }, 0);
    var data = { no: inv, date: new Date(), due: due, org: org, ev: ev, lines: lines, net: net, vatPct: vatPct, vat: vat, total: total, small: small, kind: kind, final: final, sales: sales };
    var pdf = evInvoicePdf_(cfg, data), url = '';
    try { url = evInvoiceFolder_().createFile(pdf).getUrl(); } catch (e) { console.error('invoice pdf', e); }
    evAppend_(I, { 'Invoice': inv, 'Date': new Date(), 'Status': 'Sent', 'Organiser ID': ev.orgId, 'Organiser': ev.org, 'Email': ev.orgEmail, 'Event ID': id,
      'Event': ev.title, 'Kind': kind + (final ? ' (final)' : ''), 'Tickets': rows.length || '', 'Ticket sales': sales || '', 'Net': net, 'VAT %': vatPct, 'VAT': vat,
      'Total': total, 'Due': due, 'PDF': url });
    rows.forEach(function (x) { T.sh.getRange(x.r, ts.map['Invoice']).setValue(inv); });
    var E = evSheet_(EV_EVENTS, EV_COLS);
    if (kind === 'Promotion') evPut_(E.sh, E.map, ev.r, { 'Promotion invoice': inv });
    if (final) evPut_(E.sh, E.map, ev.r, { 'Final invoice': inv });
    SpreadsheetApp.flush();
    data.pdf = pdf;
    evInvoiceEmail_(cfg, data);
  } finally {
    lock.releaseLock();
  }
  return inv;
}
function evInvoiceFolder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('EV_INVOICE_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('AfroKauf invoices');
  props.setProperty('EV_INVOICE_FOLDER', f.getId());
  return f;
}
function evInvoiceHtml_(cfg, x) {
  var de = x.ev.lang === 'Deutsch', fr = x.ev.lang === 'Français';
  var L = de ? { inv: 'Rechnung', no: 'Rechnungsnummer', date: 'Rechnungsdatum', due: 'Zahlbar bis', item: 'Leistung', qty: 'Menge', unit: 'Einzelpreis', sum: 'Betrag',
      net: 'Netto', vat: 'USt.', total: 'Gesamt', pay: 'Bitte überweisen Sie den Betrag mit der Rechnungsnummer als Verwendungszweck.', event: 'Veranstaltung', sales: 'Ticketumsatz (vom Veranstalter direkt vereinnahmt)' }
    : fr ? { inv: 'Facture', no: 'Numéro de facture', date: 'Date', due: 'À payer avant le', item: 'Prestation', qty: 'Qté', unit: 'Prix unitaire', sum: 'Montant',
      net: 'Net', vat: 'TVA', total: 'Total', pay: 'Merci de payer en indiquant le numéro de facture.', event: 'Événement', sales: 'Ventes de billets (encaissées directement par l’organisateur)' }
    : { inv: 'Invoice', no: 'Invoice number', date: 'Date', due: 'Due by', item: 'Service', qty: 'Qty', unit: 'Unit price', sum: 'Amount',
      net: 'Net', vat: 'VAT', total: 'Total', pay: 'Please pay with the invoice number as the payment reference.', event: 'Event', sales: 'Ticket sales (received directly by the organiser)' };
  var me = [cfg['Invoice: your legal name'] || cfg['Brand name'], cfg['Invoice: your address']].filter(String).join('\n');
  var td = 'padding:7px 8px;border-bottom:1px solid #ddd;';
  return '<html><head><meta charset="utf-8"><style>body{font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;color:#1F2420;margin:30px;}' +
    'h1{color:#0E4D3A;font-size:22pt;margin:0;}table{border-collapse:collapse;width:100%;}th{background:#0E4D3A;color:#fff;text-align:left;padding:7px 8px;font-size:9.5pt;}' +
    '.bar{height:6px;background:#E9A23B;margin:10px 0 18px;}.small{color:#666;font-size:9pt;}</style></head><body>' +
    '<table><tr><td style="vertical-align:top;"><h1>' + text_(L.inv) + '</h1></td><td style="text-align:right;vertical-align:top;" class="small">' + text_(me).replace(/\n/g, '<br>') +
    (cfg['Invoice: tax number (Steuernummer) or VAT ID'] ? '<br>' + text_('St.-Nr./USt-IdNr.: ' + cfg['Invoice: tax number (Steuernummer) or VAT ID']) : '') + '</td></tr></table><div class="bar"></div>' +
    '<table><tr><td style="vertical-align:top;width:55%;"><b>' + text_(x.org.name) + '</b><br>' + text_(x.org.address).replace(/\n/g, '<br>') + '<br>' + text_(x.org.email) + '</td>' +
    '<td style="vertical-align:top;"><table>' + [[L.no, x.no], [L.date, stamp_(x.date)], [L.due, stamp_(x.due)], [L.event, x.ev.id + ' · ' + x.ev.title + ' · ' + x.ev.date]]
      .map(function (r) { return '<tr><td class="small" style="padding:2px 8px 2px 0;">' + text_(r[0]) + '</td><td style="padding:2px 0;"><b>' + text_(r[1]) + '</b></td></tr>'; }).join('') +
    '</table></td></tr></table><br>' +
    '<table><tr><th>' + text_(L.item) + '</th><th style="text-align:right;">' + text_(L.qty) + '</th><th style="text-align:right;">' + text_(L.unit) + '</th><th style="text-align:right;">' + text_(L.sum) + '</th></tr>' +
    x.lines.map(function (l) { return '<tr><td style="' + td + '">' + text_(l.text) + '</td><td style="' + td + 'text-align:right;">' + l.qty + '</td><td style="' + td + 'text-align:right;">' + euro_(l.unit) + '</td><td style="' + td + 'text-align:right;">' + euro_(l.sum) + '</td></tr>'; }).join('') +
    '<tr><td colspan="3" style="padding:7px 8px;text-align:right;">' + text_(L.net) + '</td><td style="padding:7px 8px;text-align:right;">' + euro_(x.net) + '</td></tr>' +
    (x.small ? '' : '<tr><td colspan="3" style="padding:7px 8px;text-align:right;">' + text_(L.vat) + ' ' + x.vatPct + ' %</td><td style="padding:7px 8px;text-align:right;">' + euro_(x.vat) + '</td></tr>') +
    '<tr><td colspan="3" style="padding:9px 8px;text-align:right;font-weight:bold;">' + text_(L.total) + '</td><td style="padding:9px 8px;text-align:right;font-weight:bold;font-size:12pt;color:#0E4D3A;">' + euro_(x.total) + '</td></tr></table>' +
    (x.sales ? '<p class="small">' + text_(L.sales) + ': ' + euro_(x.sales) + '</p>' : '') +
    (x.small ? '<p>Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.</p>' : '') +
    '<p>' + text_(L.pay) + '</p><p class="small">' + [cfg['Invoice: IBAN'] ? 'IBAN: ' + text_(cfg['Invoice: IBAN']) : '', cfg['Invoice: PayPal link for paying invoices'] ? 'PayPal: ' + text_(cfg['Invoice: PayPal link for paying invoices']) : ''].filter(String).join('<br>') + '</p>' +
    '</body></html>';
}
function evInvoicePdf_(cfg, x) {
  return Utilities.newBlob(evInvoiceHtml_(cfg, x), 'text/html', x.no + '.html').getAs('application/pdf').setName(x.no + ' ' + x.ev.title + '.pdf');
}
function evInvoiceEmail_(cfg, x) {
  if (!evIsEmail_(x.org.email)) return;
  var lang = x.ev.lang, OW = evOW_(lang), W = evW_(lang), b = brand_(cfg, lang), t = { no: x.no, event: x.ev.title, total: euro_(x.total), due: stamp_(x.due) };
  var pp = String(cfg['Invoice: PayPal link for paying invoices'] || '').trim(), iban = String(cfg['Invoice: IBAN'] || '').trim();
  var body = evP_(b, esc_(W.hello + ',')) + renderText_(evFill_(OW.invoiceIntro, t) + '\n\n' + evFill_(OW.invoiceDue, t), b).html +
    detailsTable_(b, [[OW.invoice, x.no], [W.event, x.ev.title], [W.total, euro_(x.total)], [OW.bank, iban ? 'IBAN ' + iban : '']]) +
    (/^https:\/\//.test(pp) ? button_(b, OW.payInvoice, evPayUrl_(pp, x.total)) : '');
  var o = mailOptions_(b, wrapEmail_(b, { lang: lang, banner: ['info', x.ev.title, OW.invoice + ' ' + x.no], body: body, ref: x.no, why: W.whyOrg }),
    { to: x.org.email, subject: evFill_(OW.subjInvoice, t), body: renderText_(evFill_(OW.invoiceIntro, t) + '\n\n' + evFill_(OW.invoiceDue, t), b).plain, attachments: [x.pdf] });
  var me = notifyTo_(cfg);
  if (me && me !== x.org.email) o.bcc = me;
  MailApp.sendEmail(o);
}

// ------------------------------------------------------------------ every hour: expire, totals, invoices
function evHourly() {
  var cfg = config_(), now = new Date();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  var expired = [];
  try {
    var R = evSheet_(EV_RES, EV_RES_COLS), rs = rowObjects_(R.sh);
    rs.rows.forEach(function (x) {
      if (String(x.get('Status')) !== 'Waiting for payment') return;
      var by = x.get('Pay by'); by = by instanceof Date ? by : new Date(by);
      if (by instanceof Date && !isNaN(by.getTime()) && by < now) { R.sh.getRange(x.r, rs.map['Status']).setValue('Expired'); expired.push(x); }
    });
    evTotals_();
  } finally {
    lock.releaseLock();
  }
  expired.forEach(function (x) {
    try {
      var ev = evGetEvent_(String(x.get('Event ID'))), lang = lang_(x.get('Language')), W = evW_(lang), b = brand_(cfg, lang);
      var t = { ref: String(x.get('Reservation')), event: ev.title, org: ev.org + (ev.orgEmail ? ' (' + ev.orgEmail + ')' : '') };
      send_(String(x.get('Email')), evFill_(W.subjExpired, t), renderText_(evFill_(W.expired, t), b).plain, b,
        wrapEmail_(b, { lang: lang, banner: ['warn', t.ref, W.expiredS], body: evP_(b, esc_(W.hello + ' ' + String(x.get('Buyer')).split(/\s+/)[0] + ',')) + renderText_(evFill_(W.expired, t), b).html, ref: t.ref, why: W.why }));
    } catch (e) { console.error('expiry mail', e); }
  });
  // once a day at 9: events that are over become Done (final invoice), and Monday invoices during the pre-sale
  if (Utilities.formatDate(now, TZ, 'HH') !== '09') return;
  var monday = Utilities.formatDate(now, TZ, 'u') === '1', today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  evEvents_().rows.forEach(function (row) {
    var ev = evRead_(row);
    try {
      if (['On sale', 'Paused', 'Sales closed'].indexOf(ev.status) > -1 && ev.date && ev.date < today) {
        var E = evSheet_(EV_EVENTS, EV_COLS);
        evPut_(E.sh, E.map, ev.r, { 'Status': 'Done' });
        if (cfgYes_(cfg, 'Events: send the final invoice the day after the event?') && !String(row.get('Final invoice'))) evInvoice_(ev.id, 'Commission', true);
      } else if (monday && ev.status === 'On sale' && cfgYes_(cfg, 'Events: weekly invoices during pre-sale?')) {
        evInvoice_(ev.id, 'Commission', false);
      }
    } catch (e) { console.error('daily event job ' + ev.id, e); }
  });
}
// Writes Sold / Waiting / Checked in / Ticket sales / Commission on the Events tab.
function evTotals_() {
  var now = new Date(), E = evSheet_(EV_EVENTS, EV_COLS), es = rowObjects_(E.sh);
  if (!es.rows.length) return;
  var res = rowObjects_(evSheet_(EV_RES, EV_RES_COLS).sh).rows, ts = rowObjects_(evSheet_(EV_TICKETS, EV_TICKET_COLS).sh).rows;
  var tk = {};
  ts.forEach(function (x) {
    var id = String(x.get('Event ID')), s = tk[id] || (tk[id] = { inn: 0, fee: 0 });
    if (String(x.get('Status')) === 'Used') s.inn++;
    if (String(x.get('Status')) !== 'Cancelled') s.fee += evMoney_(x.get('Commission'));
  });
  es.rows.forEach(function (row) {
    var ev = evRead_(row), c = evCounts_(ev, res, now), s = tk[ev.id] || { inn: 0, fee: 0 };
    evPut_(E.sh, es.map, row.r, { 'Sold': c.paid, 'Waiting': c.waiting, 'Checked in': s.inn, 'Ticket sales': c.sales, 'Commission': Math.round(s.fee * 100) / 100 });
  });
}

// ------------------------------------------------------------------ sheet edits (called from onStatusEdit in Code.gs)
// Returns true when the edit was on an events tab.
function evOnEdit_(e) {
  var sh = e.range.getSheet(), name = sh.getName();
  if (name !== EV_RES && name !== EV_EVENTS) return false;
  if (e.range.getRow() < 2) return true;
  var map = headerMap_(sh), c = map['Status'];
  if (!c || e.range.getColumn() > c || e.range.getLastColumn() < c) return true;
  for (var r = e.range.getRow(); r <= e.range.getLastRow(); r++) {
    var st = String(sh.getRange(r, c).getValue());
    try {
      if (name === EV_RES && st === 'Paid' && !String(sh.getRange(r, map['Tickets']).getValue())) {
        var ref = String(sh.getRange(r, map['Reservation']).getValue());
        sh.getRange(r, c).setValue(e.oldValue && e.range.getNumRows() === 1 ? e.oldValue : 'Waiting for payment');   // evMarkPaid_ checks it, sets Paid and sends the tickets
        evMarkPaid_(ref, 'AfroKauf (sheet)');
      }
      if (name === EV_EVENTS && st === 'On sale' && !String(sh.getRange(r, map['Organiser told']).getValue())) evOnSale_(String(sh.getRange(r, map['Event ID']).getValue()));
      if (name === EV_EVENTS) CacheService.getScriptCache().put('evi' + sh.getRange(r, map['Event ID']).getValue(), '', 1);
    } catch (err) {
      if (name === EV_EVENTS && st === 'On sale') sh.getRange(r, c).setValue(e.oldValue && e.range.getNumRows() === 1 ? e.oldValue : 'New');
      sh.getRange(r, map['Notes']).setValue('⚠ ' + stamp_(new Date(), 'dd.MM. HH:mm') + ' ' + err.message);
    }
  }
  return true;
}

// ================================================================== MENU (AfroKauf sheet)
function evMenu_(ui) {
  ui.createMenu('Events & tickets')
    .addItem('Show website post code (Events tab, selected row)', 'evMenuPostCode')
    .addItem('Put the selected event on sale (sends the organiser the links)', 'evMenuOnSale')
    .addItem('Show the organiser and door links (selected event)', 'evMenuLinks')
    .addSeparator()
    .addItem('Mark the selected reservation as paid (sends the tickets)', 'evMenuPaid')
    .addItem('Send the tickets again (selected reservation)', 'evMenuResend')
    .addSeparator()
    .addItem('Make a commission invoice now (selected event)', 'evMenuInvoice')
    .addItem('Send the promotion invoice (selected event)', 'evMenuPromo')
    .addItem('Email the guest list to the organiser (selected event)', 'evMenuGuests')
    .addSeparator()
    .addItem('Event cancelled: tell every buyer (selected event)', 'evMenuCancel')
    .addItem('Update the totals on the Events tab', 'evMenuTotals')
    .addToUi();
}
function evSelected_(tab, col) {
  var ui = SpreadsheetApp.getUi(), sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== tab) throw new Error('Go to the "' + tab + '" tab and click a row first.');
  var r = sh.getActiveRange().getRow();
  if (r < 2) throw new Error('Click a row with data (not the header).');
  var v = String(sh.getRange(r, headerMap_(sh)[col]).getValue());
  if (!v) throw new Error('This row has no ' + col + '.');
  return { ui: ui, id: v, r: r };
}
function evMenuPostCode() { run_(function () {
  var s = evSelected_(EV_EVENTS, 'Event ID'), ev = evGetEvent_(s.id), post = evPostCode_(ev, config_());
  var html = '<div style="font-family:Arial;font-size:13px;"><p><b>Title:</b> ' + text_(post.title) + '<br><b>Labels:</b> ' + text_(post.labels) + '</p>' +
    '<p>In Blogger: New post › paste the title › click the pencil › <b>HTML view</b> › paste the code below › go back to Compose view › upload the flyer as the first picture › add the labels › Publish. ' +
    'Then copy the post address into "Event page link".</p><textarea style="width:100%;height:240px;font-family:monospace;font-size:12px;" onclick="this.select()">' + text_(post.code) + '</textarea></div>';
  s.ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(720).setHeight(460), 'Post code for ' + s.id);
}); }
function evMenuOnSale() { run_(function () {
  var s = evSelected_(EV_EVENTS, 'Event ID'), ev = evGetEvent_(s.id);
  if (!ev.page) throw new Error('Paste the event page address into "Event page link" first (publish the post, then copy its address).');
  var E = evSheet_(EV_EVENTS, EV_COLS);
  evPut_(E.sh, E.map, ev.r, { 'Status': 'On sale' });
  evOnSale_(s.id);
  s.ui.alert('On sale', ev.title + ' is on sale. The organiser got the dashboard and door links by email.', s.ui.ButtonSet.OK);
}); }
function evMenuLinks() { run_(function () {
  var s = evSelected_(EV_EVENTS, 'Event ID'), cfg = config_();
  var dash = link_(cfg, 'org', s.id, 'English'), door = link_(cfg, 'door', s.id, 'English');
  if (!dash) throw new Error('Put the web app address (ends with /exec) on the Settings tab first.');
  s.ui.showModalDialog(HtmlService.createHtmlOutput('<div style="font-family:Arial;font-size:13px;"><p><b>Organiser dashboard</b><br><a target="_blank" href="' + attr_(dash) + '">' + text_(dash) + '</a></p>' +
    '<p><b>Door check</b><br><a target="_blank" href="' + attr_(door) + '">' + text_(door) + '</a></p><p>These links are private. Anyone with them can see the buyers or check people in.</p></div>').setWidth(640).setHeight(260), 'Links for ' + s.id);
}); }
function evMenuPaid() { run_(function () {
  var s = evSelected_(EV_RES, 'Reservation'), r = evMarkPaid_(s.id, 'AfroKauf');
  s.ui.alert(r.already ? 'Already paid: the tickets were sent before. Use "Send the tickets again" if the buyer lost them.' : 'Paid. The tickets are on their way to the buyer.');
}); }
function evMenuResend() { run_(function () {
  var s = evSelected_(EV_RES, 'Reservation');
  evSendTickets_(config_(), s.id);
  s.ui.alert('Sent again.');
}); }
function evMenuInvoice() { run_(function () {
  var s = evSelected_(EV_EVENTS, 'Event ID'), no = evInvoice_(s.id, 'Commission', false);
  s.ui.alert(no ? 'Invoice ' + no + ' is on the Invoices tab and was emailed to the organiser.' : 'Nothing to invoice: there are no new paid tickets.');
}); }
function evMenuPromo() { run_(function () {
  var s = evSelected_(EV_EVENTS, 'Event ID'), ev = evGetEvent_(s.id);
  var have = rowObjects_(evSheet_(EV_EVENTS, EV_COLS).sh).rows.filter(function (x) { return x.r === ev.r; })[0].get('Promotion invoice');
  if (have && s.ui.alert('Invoice ' + have + ' was already sent for this event. Send another one?', s.ui.ButtonSet.OK_CANCEL) !== s.ui.Button.OK) return;
  s.ui.alert('Invoice ' + evInvoice_(s.id, 'Promotion', false) + ' was emailed to the organiser.');
}); }
function evMenuGuests() { run_(function () {
  var s = evSelected_(EV_EVENTS, 'Event ID');
  evEmailGuests_(s.id);
  s.ui.alert('The guest list was emailed to the organiser.');
}); }
function evMenuCancel() { run_(function () {
  var s = evSelected_(EV_EVENTS, 'Event ID'), ev = evGetEvent_(s.id);
  if (s.ui.alert('Cancel "' + ev.title + '"?', 'All tickets stop working and every buyer gets an email that the organiser pays the money back. This cannot be undone.', s.ui.ButtonSet.OK_CANCEL) !== s.ui.Button.OK) return;
  s.ui.alert('Done. ' + evCancelEvent_(s.id) + ' buyers were told.');
}); }
function evMenuTotals() { run_(function () { SpreadsheetApp.getUi(); evTotals_(); }); }

function evGuestCsv_(id) {
  var rows = rowObjects_(evSheet_(EV_TICKETS, EV_TICKET_COLS).sh).rows.filter(function (x) { return String(x.get('Event ID')) === id; });
  var q = function (v) { v = v instanceof Date ? stamp_(v, 'dd.MM.yyyy HH:mm') : String(v == null ? '' : v); return '"' + v.replace(/"/g, '""') + '"'; };
  return ['Ticket;Type;Name;Email;Status;Checked in at'].concat(rows.map(function (x) {
    return [x.get('Ticket'), x.get('Ticket type'), x.get('Buyer'), x.get('Email'), x.get('Status'), x.get('Checked in at')].map(q).join(';');
  })).join('\r\n');
}
function evEmailGuests_(id) {
  var cfg = config_(), ev = evGetEvent_(id), lang = ev.lang, OW = evOW_(lang), W = evW_(lang), b = brand_(cfg, lang), t = { event: ev.title };
  var csv = Utilities.newBlob('\ufeff' + evGuestCsv_(id), 'text/csv', 'Guest list ' + id + '.csv');
  var o = mailOptions_(b, wrapEmail_(b, { lang: lang, banner: ['info', ev.title, OW.guestSubj.replace(': {{event}}', '').replace(' : {{event}}', '')],
    body: evP_(b, esc_(W.hello + ',')) + renderText_(evFill_(OW.guestIntro, t), b).html, ref: id, why: W.whyOrg }),
    { to: ev.orgEmail, subject: evFill_(OW.guestSubj, t), body: renderText_(evFill_(OW.guestIntro, t), b).plain, attachments: [csv] });
  MailApp.sendEmail(o);
}

// ================================================================== PAGES (doGet: a=org dashboard · a=door check-in · a=t tickets)
function evGet_(p) {
  var cfg = config_(), lang = lang_(p.l), W = evW_(lang);
  var id = String(p.r || '');
  if (!id || p.s !== sig_(p.a, id)) return page_(cfg, W.bad, W.bad, PAGE_WORDS[lang].back);
  if (p.a === 't') return evTicketPage_(cfg, id, lang);
  var tpl = evPageShell_(cfg, p.a === 'org' ? 'org' : 'door', { id: id, sig: p.s, lang: lang });
  return HtmlService.createHtmlOutput(tpl).setTitle(p.a === 'org' ? 'AfroKauf – ' + id : W.door + ' – ' + id)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}
var EV_CSS = '*{box-sizing:border-box}body{margin:0;background:#FBF6EE;color:#1F2420;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:15px}' +
  '.top{background:#0E4D3A;color:#fff;padding:14px 18px;display:flex;align-items:center;gap:12px}.top b{font-size:17px}.top small{color:#E9A23B;display:block;font-size:12px}' +
  '.stripe{height:6px;background:linear-gradient(90deg,#E9A23B 0 25%,#C4552D 25% 50%,#17644D 50% 75%,#F3E3C3 75%)}' +
  '.wrap{max-width:860px;margin:0 auto;padding:16px}.card{background:#fff;border:1px solid #ECE4D3;border-radius:12px;padding:16px;margin:0 0 14px}' +
  'h2{font-size:13px;text-transform:uppercase;letter-spacing:1.2px;color:#0E4D3A;margin:0 0 12px}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}' +
  '.kpi{background:#FBF6EE;border-radius:10px;padding:12px}.kpi b{display:block;font-size:24px;color:#0E4D3A}.kpi span{font-size:12px;color:#6B6B6B}' +
  'table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:#6B6B6B;padding:6px;border-bottom:2px solid #E9A23B}' +
  'td{padding:8px 6px;border-bottom:1px solid #F0EADF;vertical-align:top}.btn{border:0;border-radius:8px;padding:9px 14px;font-weight:700;font-size:14px;cursor:pointer}' +
  '.pay{background:#0E4D3A;color:#fff}.no{background:#F3E3C3;color:#7A3A1E}.gold{background:#E9A23B;color:#1F2420}.muted{color:#6B6B6B;font-size:13px}.err{color:#B4491F;font-weight:700}' +
  '.bar{height:10px;background:#F0EADF;border-radius:6px;overflow:hidden}.bar i{display:block;height:100%;background:#E9A23B}.tag{display:inline-block;border-radius:10px;padding:2px 8px;font-size:12px;font-weight:700;background:#FFF3CD;color:#7A5800}' +
  '.ok{background:#DCEBE4;color:#0E4D3A}input{font-size:16px;padding:10px;border:1px solid #CFC6B4;border-radius:8px;width:100%}';
var EV_PAGE_WORDS = {
  English: { sold: 'Tickets paid', waiting: 'Waiting for payment', sales: 'Ticket sales', fee: 'AfroKauf fee so far', inn: 'Checked in', left: 'left',
    pending: 'Waiting for payment', pendingHelp: 'When a PayPal payment arrives with this reservation number in the note, click Paid. The buyer gets the tickets at once.',
    paid: 'Paid', cancel: 'Cancel', refund: 'Refunded', recent: 'Paid reservations', sources: 'Where buyers came from', invoices: 'Invoices',
    door: 'Door check link', doorHelp: 'Open this on the phone at the entrance (or scan the QR code with it).', guests: 'Email me the guest list',
    sure: 'Mark {{ref}} as paid? Only do this when the money is in your PayPal.', sureCancel: 'Cancel {{ref}}? The tickets become free again.',
    sureRefund: 'Did you pay {{ref}} back? The tickets will stop working.', none: 'Nothing here yet.', share: 'Share on WhatsApp',
    scan: 'Scan ticket', photo: 'Take a photo of the QR code', type: 'or type the ticket number', check: 'Check', valid: 'Welcome!',
    used: 'Already used', usedAt: 'Used at {{at}}', invalid: 'Not a valid ticket', other: 'Ticket for another event', cancelled: 'Ticket cancelled',
    inside: 'inside', of: 'of', st: { New: 'Being checked', 'On sale': 'On sale', Paused: 'Paused', 'Sales closed': 'Sales closed', Done: 'Done', Cancelled: 'Cancelled', Rejected: 'Not accepted' }, who: 'Name of this phone (e.g. Entrance 1)', again: 'Next ticket', loading: 'Loading…', expires: 'pay by' },
  Deutsch: { sold: 'Bezahlte Tickets', waiting: 'Warten auf Zahlung', sales: 'Ticketumsatz', fee: 'AfroKauf-Gebühr bisher', inn: 'Eingelassen', left: 'frei',
    pending: 'Warten auf Zahlung', pendingHelp: 'Wenn eine PayPal-Zahlung mit dieser Reservierungsnummer in der Mitteilung ankommt, klicken Sie auf Bezahlt. Der Käufer bekommt die Tickets sofort.',
    paid: 'Bezahlt', cancel: 'Stornieren', refund: 'Erstattet', recent: 'Bezahlte Reservierungen', sources: 'Woher die Käufer kamen', invoices: 'Rechnungen',
    door: 'Einlass-Link', doorHelp: 'Öffnen Sie ihn auf dem Handy am Eingang (oder scannen Sie den QR-Code damit).', guests: 'Gästeliste per E-Mail',
    sure: '{{ref}} als bezahlt markieren? Nur wenn das Geld auf Ihrem PayPal ist.', sureCancel: '{{ref}} stornieren? Die Tickets werden wieder frei.',
    sureRefund: 'Haben Sie {{ref}} zurückgezahlt? Die Tickets werden ungültig.', none: 'Noch nichts da.', share: 'Auf WhatsApp teilen',
    scan: 'Ticket scannen', photo: 'QR-Code fotografieren', type: 'oder Ticketnummer eingeben', check: 'Prüfen', valid: 'Willkommen!',
    used: 'Schon benutzt', usedAt: 'Benutzt um {{at}}', invalid: 'Kein gültiges Ticket', other: 'Ticket für eine andere Veranstaltung', cancelled: 'Ticket storniert',
    inside: 'drinnen', of: 'von', st: { New: 'Wird geprüft', 'On sale': 'Im Verkauf', Paused: 'Pausiert', 'Sales closed': 'Verkauf beendet', Done: 'Vorbei', Cancelled: 'Abgesagt', Rejected: 'Nicht angenommen' }, who: 'Name dieses Handys (z. B. Eingang 1)', again: 'Nächstes Ticket', loading: 'Lädt…', expires: 'zahlen bis' },
  'Français': { sold: 'Billets payés', waiting: 'En attente de paiement', sales: 'Ventes de billets', fee: 'Commission AfroKauf à ce jour', inn: 'Entrés', left: 'restants',
    pending: 'En attente de paiement', pendingHelp: 'Quand un paiement PayPal arrive avec ce numéro de réservation dans le message, cliquez sur Payé. L’acheteur reçoit ses billets tout de suite.',
    paid: 'Payé', cancel: 'Annuler', refund: 'Remboursé', recent: 'Réservations payées', sources: 'D’où viennent les acheteurs', invoices: 'Factures',
    door: 'Lien de contrôle à l’entrée', doorHelp: 'Ouvrez-le sur le téléphone à l’entrée (ou scannez ce QR code avec lui).', guests: 'M’envoyer la liste des invités',
    sure: 'Marquer {{ref}} comme payé ? Seulement si l’argent est sur votre PayPal.', sureCancel: 'Annuler {{ref}} ? Les billets redeviennent libres.',
    sureRefund: 'Avez-vous remboursé {{ref}} ? Les billets ne seront plus valables.', none: 'Rien pour le moment.', share: 'Partager sur WhatsApp',
    scan: 'Scanner un billet', photo: 'Photographier le QR code', type: 'ou saisir le numéro du billet', check: 'Vérifier', valid: 'Bienvenue !',
    used: 'Déjà utilisé', usedAt: 'Utilisé à {{at}}', invalid: 'Billet non valable', other: 'Billet pour un autre événement', cancelled: 'Billet annulé',
    inside: 'entrés', of: 'sur', st: { New: 'En vérification', 'On sale': 'En vente', Paused: 'En pause', 'Sales closed': 'Vente terminée', Done: 'Terminé', Cancelled: 'Annulé', Rejected: 'Non accepté' }, who: 'Nom de ce téléphone (ex. Entrée 1)', again: 'Billet suivant', loading: 'Chargement…', expires: 'payer avant' }
};
function evPageShell_(cfg, kind, o) {
  var P = EV_PAGE_WORDS[o.lang];
  var boot = '<script>var EV=' + JSON.stringify({ id: o.id, sig: o.sig, lang: o.lang, P: P }).replace(/</g, '\\u003c') + ';</script>';
  var head = '<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8"><style>' + EV_CSS + '</style></head><body>' +
    '<div class="top"><div><b>' + text_(String(cfg['Brand name'] || 'AfroKauf Verbund')) + '</b><small id="sub">' + text_(o.id) + '</small></div></div><div class="stripe"></div>';
  return head + boot + (kind === 'org' ? EV_ORG_HTML : EV_DOOR_HTML) + '</body></html>';
}

// Organiser dashboard. Every call checks the signed link again.
function evOrgData(id, sig) {
  if (sig !== sig_('org', id)) throw new Error('This link does not work.');
  var cfg = config_(), ev = evGetEvent_(id), now = new Date();
  if (!ev) throw new Error('Event not found.');
  var res = rowObjects_(evSheet_(EV_RES, EV_RES_COLS).sh).rows.filter(function (x) { return String(x.get('Event ID')) === id; });
  var c = evCounts_(ev, res, now), offer = evOffer_(ev, c, now);
  var tks = rowObjects_(evSheet_(EV_TICKETS, EV_TICKET_COLS).sh).rows.filter(function (x) { return String(x.get('Event ID')) === id; });
  var fee = 0, inn = 0;
  tks.forEach(function (x) { if (String(x.get('Status')) !== 'Cancelled') fee += evMoney_(x.get('Commission')); if (String(x.get('Status')) === 'Used') inn++; });
  var src = {};
  res.forEach(function (x) { if (String(x.get('Status')) === 'Paid') { var s = String(x.get('Source') || 'website'); src[s] = (src[s] || 0) + (parseInt(x.get('Qty'), 10) || 0); } });
  var dt = function (v) { return v instanceof Date ? stamp_(v, 'dd.MM. HH:mm') : String(v || ''); };
  var pick = function (x) { return { ref: String(x.get('Reservation')), status: String(x.get('Status')), type: String(x.get('Ticket type')), qty: x.get('Qty'),
    total: euro_(evMoney_(x.get('Total'))), name: String(x.get('Buyer')), email: String(x.get('Email')), phone: String(x.get('Phone')),
    received: dt(x.get('Received')), payBy: dt(x.get('Pay by')), paidOn: dt(x.get('Paid on')), source: String(x.get('Source')) }; };
  var invoices = rowObjects_(evSheet_(EV_INV, EV_INV_COLS).sh).rows.filter(function (x) { return String(x.get('Event ID')) === id; })
    .map(function (x) { return { no: String(x.get('Invoice')), date: dt(x.get('Date')), kind: String(x.get('Kind')), total: euro_(evMoney_(x.get('Total'))), status: String(x.get('Status')) }; });
  var door = link_(cfg, 'door', id, ev.lang);
  return { title: ev.title, when: evWhenText_(ev, ev.lang), place: evPlace_(ev), status: ev.status, page: ev.page, rate: ev.rate,
    sold: c.paid, waiting: c.waiting, sales: euro_(c.sales), fee: euro_(Math.round(fee * 100) / 100), inn: inn,
    types: offer.map(function (t) { var u = c.types[t.name] || { paid: 0, waiting: 0 }; var q = (ev.types.filter(function (y) { return y.name === t.name; })[0] || {}).qty || 0;
      return { name: t.name, price: t.priceText, paid: u.paid, waiting: u.waiting, qty: q, until: t.until }; }),
    pending: res.filter(function (x) { return ['Waiting for payment', 'Expired'].indexOf(String(x.get('Status'))) > -1; }).map(pick).reverse(),
    paid: res.filter(function (x) { return String(x.get('Status')) === 'Paid'; }).map(pick).reverse().slice(0, 300),
    sources: Object.keys(src).map(function (k) { return [k, src[k]]; }).sort(function (a, b) { return b[1] - a[1]; }),
    invoices: invoices, door: door, doorQr: door ? qrImage_(door, 4, 16).dataUrl : '' };
}
function evOrgAction(id, sig, action, ref) {
  if (sig !== sig_('org', id)) throw new Error('This link does not work.');
  if (action === 'guests') { evEmailGuests_(id); return { ok: true }; }
  if (!/^RS-\d{4,}-[A-Z0-9]{4}$/.test(String(ref)) || 'EV' + String(ref).split('-')[1] !== id) throw new Error('Unknown reservation.');
  if (action === 'paid') return evMarkPaid_(ref, 'organiser');
  if (action === 'cancel') return evCancelRes_(ref, false, 'organiser');
  if (action === 'refund') return evCancelRes_(ref, true, 'organiser');
  throw new Error('Unknown action.');
}
// Door check. code = what the camera read (the ticket number) or what was typed.
function evDoorCheck(id, sig, code, device) {
  if (sig !== sig_('door', id)) throw new Error('This link does not work.');
  var m = String(code || '').toUpperCase().replace(/\s+/g, '').match(/AK-EV\d{4,}-[A-Z0-9]{6}/);
  if (!m) return { r: 'invalid', stats: evDoorStats_(id) };
  var no = m[0], lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var out;
  try {
    var T = evSheet_(EV_TICKETS, EV_TICKET_COLS), ts = rowObjects_(T.sh), row = evFindRow_(ts.rows, 'Ticket', no);
    if (!row) out = { r: 'invalid', ticket: no };
    else {
      var info = { ticket: no, type: String(row.get('Ticket type')), name: String(row.get('Buyer')) };
      var st = String(row.get('Status')), scans = (parseInt(row.get('Scans'), 10) || 0) + 1;
      T.sh.getRange(row.r, ts.map['Scans']).setValue(scans);
      if (String(row.get('Event ID')) !== id) { info.r = 'other'; info.event = String(row.get('Event ID')); }
      else if (st === 'Cancelled') info.r = 'cancelled';
      else if (st === 'Used') {
        var at = row.get('Checked in at');
        info.r = 'used'; info.at = at instanceof Date ? stamp_(at, 'HH:mm') : String(at); info.by = String(row.get('Checked in by'));
      } else {
        evPut_(T.sh, ts.map, row.r, { 'Status': 'Used', 'Checked in at': new Date(), 'Checked in by': clean_(device, 40) || 'door' });
        info.r = 'ok';
      }
      out = info;
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  out.stats = evDoorStats_(id);
  return out;
}
function evDoorStats_(id) {
  var n = 0, inn = 0;
  rowObjects_(evSheet_(EV_TICKETS, EV_TICKET_COLS).sh).rows.forEach(function (x) {
    if (String(x.get('Event ID')) !== id || String(x.get('Status')) === 'Cancelled') return;
    n++; if (String(x.get('Status')) === 'Used') inn++;
  });
  return { total: n, inside: inn };
}
function evDoorInfo(id, sig) {
  if (sig !== sig_('door', id)) throw new Error('This link does not work.');
  var ev = evGetEvent_(id);
  return { title: ev.title, when: evWhenText_(ev, ev.lang), stats: evDoorStats_(id) };
}

// The buyer's ticket page: every ticket of a reservation with its QR code (good for the phone at the door).
function evTicketPage_(cfg, ref, lang) {
  var W = evW_(lang), rs = rowObjects_(evSheet_(EV_RES, EV_RES_COLS).sh), row = evFindRow_(rs.rows, 'Reservation', ref);
  if (!row) return page_(cfg, W.bad, W.bad, PAGE_WORDS[lang].back);
  var ev = evGetEvent_(String(row.get('Event ID'))), st = String(row.get('Status'));
  var status = {}; rowObjects_(evSheet_(EV_TICKETS, EV_TICKET_COLS).sh).rows.forEach(function (x) { if (String(x.get('Reservation')) === ref) status[String(x.get('Ticket'))] = String(x.get('Status')); });
  var list = String(row.get('Tickets')).split(/\s*,\s*/).filter(String);
  var cards = st !== 'Paid' || !list.length
    ? '<div class="card"><p><b>' + text_(W.reservation) + ' ' + text_(ref) + '</b>: ' + text_({ 'Waiting for payment': W.waiting, Expired: W.expiredS, Cancelled: W.cancelledS, Refunded: W.refundedS }[st] || st) + '</p></div>'
    : list.map(function (no, i) {
      var off = status[no] === 'Cancelled';
      return '<div class="card" style="text-align:center;' + (off ? 'opacity:.45;' : '') + '"><p class="muted" style="margin:0 0 6px;">' + text_(W.ticket) + ' ' + (i + 1) + '/' + list.length + ' · ' + text_(row.get('Ticket type')) + '</p>' +
        '<img src="' + qrImage_(no, 8, 24).dataUrl + '" alt="' + attr_(no) + '" style="width:260px;max-width:80%;image-rendering:pixelated;">' +
        '<p style="font-family:Consolas,Menlo,monospace;font-size:20px;font-weight:700;color:#0E4D3A;margin:8px 0 2px;">' + text_(no) + '</p>' +
        '<p style="margin:0;">' + text_(row.get('Buyer')) + (off ? ' · <b class="err">' + text_(W.cancelledS) + '</b>' : '') + '</p></div>';
    }).join('');
  var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' + EV_CSS + '</style></head><body><div class="top"><div><b>' + text_(ev.title) + '</b><small>' +
    text_(evWhenText_(ev, lang)) + ' · ' + text_(evPlace_(ev)) + '</small></div></div><div class="stripe"></div><div class="wrap" style="max-width:480px;">' +
    '<p style="text-align:center;font-weight:700;">' + text_(W.show) + '</p>' + cards + '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(W.pageTitle + ' – ' + ev.title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ------------------------------------------------------------------ the two pages' own code (runs in the browser)
var EV_ORG_HTML = '<div class="wrap"><div id="app"><div class="card muted">…</div></div></div>' +
'<script>' +
'var P=EV.P,D=null;function h(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]})}' +
'function f(s,o){return s.replace(/\\{\\{(\\w+)\\}\\}/g,function(_,k){return o[k]})}' +
'function load(){google.script.run.withSuccessHandler(draw).withFailureHandler(fail).evOrgData(EV.id,EV.sig)}' +
'function fail(e){document.getElementById("app").innerHTML="<div class=card><p class=err>"+h(e.message||e)+"</p></div>"}' +
'function act(a,ref,msg,b){if(msg&&!confirm(f(msg,{ref:ref})))return;if(b){b.disabled=true;b.textContent="…"}' +
'google.script.run.withSuccessHandler(function(){load()}).withFailureHandler(function(e){alert(e.message||e);load()}).evOrgAction(EV.id,EV.sig,a,ref)}' +
'function row(x,btns){return "<tr><td><b>"+h(x.ref)+"</b><br><span class=muted>"+h(x.received)+"</span></td><td>"+h(x.name)+"<br><span class=muted>"+h(x.email)+(x.phone?" · "+h(x.phone):"")+"</span></td><td>"+h(x.qty)+" × "+h(x.type)+"<br><b>"+h(x.total)+"</b></td><td>"+btns(x)+"</td></tr>"}' +
'function draw(d){D=d;document.getElementById("sub").textContent=d.title+" · "+d.when;var o="";' +
'o+="<div class=card><h2>"+h(d.title)+"</h2><p class=muted>"+h(d.when)+" · "+h(d.place)+" · <span class=\\"tag"+(d.status=="On sale"?" ok":"")+"\\">"+h(P.st[d.status]||d.status)+"</span></p>";' +
'o+="<div class=kpis><div class=kpi><b>"+d.sold+"</b><span>"+P.sold+"</span></div><div class=kpi><b>"+d.waiting+"</b><span>"+P.waiting+"</span></div><div class=kpi><b>"+h(d.sales)+"</b><span>"+P.sales+"</span></div><div class=kpi><b>"+h(d.fee)+"</b><span>"+P.fee+" ("+d.rate+" %)</span></div><div class=kpi><b>"+d.inn+"</b><span>"+P.inn+"</span></div></div>";' +
'o+="<table style=\\"margin-top:14px\\">"+d.types.map(function(t){var p=t.qty?Math.round(100*t.paid/t.qty):0;return "<tr><td><b>"+h(t.name)+"</b> "+h(t.price)+(t.until?" <span class=muted>(→ "+h(t.until)+")</span>":"")+"<div class=bar><i style=\\"width:"+p+"%\\"></i></div></td><td style=\\"text-align:right;white-space:nowrap\\">"+t.paid+" / "+t.qty+"<br><span class=muted>+"+t.waiting+" "+P.waiting+"</span></td></tr>"}).join("")+"</table>";' +
'if(d.page)o+="<p><a class=\\"btn gold\\" style=\\"text-decoration:none;display:inline-block\\" href=\\"https://wa.me/?text="+encodeURIComponent(d.title+" – "+d.when+"\\n"+d.page+"?from=whatsapp")+"\\">"+P.share+"</a></p>";o+="</div>";' +
'o+="<div class=card><h2>"+P.pending+" ("+d.pending.length+")</h2><p class=muted>"+P.pendingHelp+"</p>"+(d.pending.length?"<table>"+d.pending.map(function(x){return row(x,function(x){return (x.status=="Expired"?"<span class=tag>"+h(x.status)+"</span><br>":"<span class=muted>"+P.expires+" "+h(x.payBy)+"</span><br>")+"<button class=\\"btn pay\\" onclick=\\"act(\'paid\',\'"+x.ref+"\',P.sure,this)\\">"+P.paid+"</button> <button class=\\"btn no\\" onclick=\\"act(\'cancel\',\'"+x.ref+"\',P.sureCancel,this)\\">"+P.cancel+"</button>"})}).join("")+"</table>":"<p class=muted>"+P.none+"</p>")+"</div>";' +
'o+="<div class=card><h2>"+P.recent+" ("+d.paid.length+")</h2>"+(d.paid.length?"<table>"+d.paid.map(function(x){return row(x,function(x){return "<span class=\\"tag ok\\">"+h(x.paidOn)+"</span><br><button class=\\"btn no\\" style=\\"margin-top:6px\\" onclick=\\"act(\'refund\',\'"+x.ref+"\',P.sureRefund,this)\\">"+P.refund+"</button>"})}).join("")+"</table>":"<p class=muted>"+P.none+"</p>")+"<p><button class=\\"btn gold\\" onclick=\\"act(\'guests\',\'\',\'\',this)\\">"+P.guests+"</button></p></div>";' +
'o+="<div class=card><h2>"+P.sources+"</h2>"+(d.sources.length?"<table>"+d.sources.map(function(s){return "<tr><td>"+h(s[0])+"</td><td style=\\"text-align:right\\"><b>"+s[1]+"</b></td></tr>"}).join("")+"</table>":"<p class=muted>"+P.none+"</p>")+"</div>";' +
'if(d.invoices.length)o+="<div class=card><h2>"+P.invoices+"</h2><table>"+d.invoices.map(function(i){return "<tr><td><b>"+h(i.no)+"</b><br><span class=muted>"+h(i.date)+" · "+h(i.kind)+"</span></td><td style=\\"text-align:right\\">"+h(i.total)+"<br><span class=muted>"+h(i.status)+"</span></td></tr>"}).join("")+"</table></div>";' +
'if(d.door)o+="<div class=card style=\\"text-align:center\\"><h2>"+P.door+"</h2><img src=\\""+d.doorQr+"\\" style=\\"width:200px;image-rendering:pixelated\\"><p class=muted>"+P.doorHelp+"</p><p style=\\"word-break:break-all;font-size:12px\\"><a href=\\""+h(d.door)+"\\">"+h(d.door)+"</a></p></div>";' +
'document.getElementById("app").innerHTML=o}' +
'load();setInterval(load,60000);' +
'</script>';

var EV_DOOR_HTML = '<div class="wrap" style="max-width:520px">' +
'<div class="card" style="text-align:center"><div id="title" class="muted"></div><div style="font-size:34px;font-weight:800;color:#0E4D3A" id="count">–</div><div class="muted" id="countTxt"></div></div>' +
'<div id="res" class="card" style="display:none;text-align:center;padding:26px 16px"></div>' +
'<div class="card" id="scanBox"><div id="reader" style="width:100%"></div>' +
'<p><button class="btn pay" style="width:100%;font-size:18px;padding:16px" id="scanBtn"></button></p>' +
'<p><label class="btn gold" style="display:block;text-align:center" id="photoLbl"><input id="photo" type="file" accept="image/*" capture="environment" style="display:none"><span id="photoTxt"></span></label></p>' +
'<p class="muted" id="typeTxt" style="margin:14px 0 6px"></p><div style="display:flex;gap:8px"><input id="code" placeholder="AK-EV0000-XXXXXX" autocapitalize="characters"><button class="btn pay" id="checkBtn"></button></div>' +
'<p class="muted" style="margin:14px 0 6px" id="whoTxt"></p><input id="who"></div></div>' +
'<script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"></script>' +
'<script>' +
'var P=EV.P,$=function(i){return document.getElementById(i)},busy=false,cam=null;' +
'$("scanBtn").textContent=P.scan;$("photoTxt").textContent=P.photo;$("typeTxt").textContent=P.type;$("checkBtn").textContent=P.check;$("whoTxt").textContent=P.who;' +
'try{$("who").value=localStorage.getItem("akDoorWho")||""}catch(e){}$("who").onchange=function(){try{localStorage.setItem("akDoorWho",$("who").value)}catch(e){}};' +
'function stats(s){if(!s)return;$("count").textContent=s.inside+" / "+s.total;$("countTxt").textContent=P.inside}' +
'google.script.run.withSuccessHandler(function(d){$("title").textContent=d.title+" · "+d.when;$("sub").textContent=d.title;stats(d.stats)}).withFailureHandler(function(e){show("#B4491F","#fff",e.message||e,"")}).evDoorInfo(EV.id,EV.sig);' +
'function beep(ok){try{var c=new (window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator();o.frequency.value=ok?880:220;o.connect(c.destination);o.start();o.stop(c.currentTime+(ok?.15:.5))}catch(e){}if(navigator.vibrate)navigator.vibrate(ok?80:[200,100,200])}' +
'function show(bg,fg,big,small){var r=$("res");r.style.display="block";r.style.background=bg;r.style.color=fg;r.innerHTML="<div style=\\"font-size:30px;font-weight:800;margin:0 0 6px\\">"+big+"</div><div style=\\"font-size:17px\\">"+small+"</div><p><button class=\\"btn gold\\" style=\\"margin-top:14px;font-size:17px;padding:12px 22px\\" onclick=\\"next()\\">"+P.again+"</button></p>";window.scrollTo(0,0)}' +
'function h(s){return String(s==null?"":s).replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c]})}' +
'function check(code){if(busy||!code)return;busy=true;show("#F3E3C3","#1F2420",P.loading,h(code));' +
'google.script.run.withSuccessHandler(function(r){busy=false;stats(r.stats);var who=h(r.name||"")+(r.type?" · "+h(r.type):"");' +
'if(r.r=="ok"){beep(1);show("#0E4D3A","#fff","✓ "+P.valid,who)}else if(r.r=="used"){beep(0);show("#B4491F","#fff",P.used,P.usedAt.replace("{{at}}",h(r.at))+(r.by?" · "+h(r.by):"")+"<br>"+who)}' +
'else{beep(0);show("#B4491F","#fff",r.r=="other"?P.other:r.r=="cancelled"?P.cancelled:P.invalid,h(r.ticket||code))}}).withFailureHandler(function(e){busy=false;show("#B4491F","#fff","!",h(e.message||e))}).evDoorCheck(EV.id,EV.sig,code,$("who").value)}' +
'function next(){$("res").style.display="none";$("code").value="";if(window.AKBridge)scan()}' +
'$("checkBtn").onclick=function(){check($("code").value.trim())};$("code").onkeydown=function(e){if(e.key=="Enter")check($("code").value.trim())};' +
// in the AfroKauf Android app: its own fast scanner; in a normal browser: the camera library
'var APP={w:{},n:0};if(window.AKBridge){AKBridge.onmessage=function(m){try{var d=JSON.parse(m.data);var cb=APP.w[d.id];if(cb){delete APP.w[d.id];cb(d)}}catch(e){}}}' +
'function scan(){if(window.AKBridge){var id="s"+(++APP.n);APP.w[id]=function(d){if(d.text)check(d.text)};AKBridge.postMessage(JSON.stringify({cmd:"scan",id:id,qr:true}));return}' +
'if(!window.Html5Qrcode){alert("Camera library not loaded. Use the photo button.");return}' +
'if(cam){cam.stop().catch(function(){});cam=null;return}cam=new Html5Qrcode("reader");' +
'cam.start({facingMode:"environment"},{fps:10,qrbox:240},function(t){cam.stop().catch(function(){});cam=null;check(t)},function(){}).catch(function(e){cam=null;alert("No live camera here. Use the photo button. ("+e+")")})}' +
'$("scanBtn").onclick=scan;' +
'$("photo").onchange=function(){var f=this.files[0];if(!f)return;if(!window.Html5Qrcode){alert("Camera library not loaded.");return}var q=new Html5Qrcode("reader");q.scanFile(f,false).then(function(t){check(t)}).catch(function(){beep(0);show("#B4491F","#fff",P.invalid,"")});this.value=""};' +
'</script>';

// ------------------------------------------------------------------ setup (called from setup() in Code.gs)
function evSetup_() {
  var rule = function (s, col, list) {
    s.sh.getRange(2, s.map[col], Math.max(s.sh.getMaxRows() - 1, 1), 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build());
  };
  var o = evSheet_(EV_ORGS, EV_ORG_COLS); rule(o, 'Status', ['Active', 'Blocked']);
  var e = evSheet_(EV_EVENTS, EV_COLS); rule(e, 'Status', EV_STATUSES);
  ['Ticket types', 'Description', 'Post code (paste in HTML view)'].forEach(function (c) { e.sh.setColumnWidth(e.map[c], 320); });
  var r = evSheet_(EV_RES, EV_RES_COLS); rule(r, 'Status', EV_RES_STATUSES);
  var t = evSheet_(EV_TICKETS, EV_TICKET_COLS); rule(t, 'Status', ['Valid', 'Used', 'Cancelled']);
  var i = evSheet_(EV_INV, EV_INV_COLS); rule(i, 'Status', ['Sent', 'Paid', 'Reminder sent', 'Cancelled']);
}
