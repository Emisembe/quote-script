# Products, orders and payments

## Contents
1. Adding a product (owner instructions)
2. Product block reference
3. Choosing how orders arrive
4. Apps Script order inbox
5. Payments
6. Legal checklist (Germany / EU)

---

## 1. Adding a product (give the owner these steps)

1. **Posts → New post.** Title = product name.
2. Upload the photos first (square or 4:5, ideally on a plain or transparent background). The first photo
   becomes the card image; all photos form the gallery.
3. Switch to **HTML view** (the `<>` pencil icon at top left → HTML view) and add the product block at the **very top**:
   ```html
   <div class="product" data-price="39.90" data-old-price="49.90" data-stock="12"
        data-sku="TS-01" data-options="Size: S, M, L | Colour: Red, Black">Price: 39.90 EUR</div>
   ```
   The text inside ("Price: …") is what visitors without JavaScript and simple crawlers see. Keep it honest.
4. Switch back to compose view and write the description.
5. If you use **Insert jump break**, keep the product block *above* it (list pages only receive the text before the break).
6. **Labels = categories** (`Shirts`, `Women`). They drive the menu and category pages.
7. Publish. Change the price later by editing `data-price` in HTML view.

## 2. Product block reference

| Attribute | Required | Meaning |
|---|---|---|
| `data-price` | yes | Current price. `39.90`, `39,90` and `1.299,00` all work |
| `data-old-price` | no | Previous price. Shown crossed out with a "Sale" badge, but only if higher than the price |
| `data-stock` | no | Units in stock. `0` = sold out; empty = unlimited; the cart never exceeds it |
| `data-sku` | no | Article number, used in structured data and the order |
| `data-options` | no | `Name: a, b, c` groups separated by `|`. The buyer must choose one per group |
| `data-video` | no | YouTube link(s), comma-separated. Shown in the gallery after the photos (played from youtube-nocookie.com) |
| `data-digital` | no | `yes` = digital product (e-book, template, course). No address or shipping at checkout, email required, "Digital" badge; the download link is emailed after payment (§4b) |
| `data-weight` | no | Shipping weight of one piece, in kg (`0.4`) or grams (`400 g`). Shown on the product page; summed for weight-based delivery prices |
| `data-dimensions` | no | Size as plain text (`38 x 30 x 12 cm`). Shown on the product page |

**Who enters weight and size? The owner, never the buyer.** The buyer can't know a parcel's weight, and a
price that depends on what the buyer types can be gamed. The owner weighs each product once (packed, if
possible), writes it into the block, and the checkout adds it up.

**SpotCommerce labels** (`_39` price, `-49` old price, `!0` stock) still work when Shop settings has
`label_prices: yes`. The block wins when both exist.

What the shop layer does with it: prices, "−20%" sale badges, "Only 2 in stock" and sold-out states on
cards; a photo + video gallery, option pickers, quantity and Add to cart on the product page; `Product` +
`Offer` (+ `AggregateRating`) JSON-LD for Google; the block itself is hidden once JS has read it.

**Description building blocks** (CSS in shop.css; ready-made posts in `assets/samples/`):

| Markup | Result |
|---|---|
| photos at the top of the post | gallery (they're hidden from the text) |
| `<div class="photo-grid">` (`cols-3` for three) | photos in a grid that stay in the text |
| `<div class="photo-wide">`, `<div class="two-cols">` | one big photo / photo next to text, stays in the text |
| `<div class="video-wide"><iframe …></div>` | a 16:9 video in the text |
| `<ul class="feature-list">` | ticked feature list in columns |
| `<table class="spec-table">` / `size-table` (wrap in `<div class="table-scroll">`) | details / size chart |
| `<div class="note-box">` | highlighted note |
| `<div data-lang="de">` (`"en fr"` for several) | shown only in those languages |

**Reviews** are Blogger comments. A comment that starts with `4/5`, `Rating: 4`, `4 stars` or typed stars `★★★★☆`
shows SVG stars (never text stars); the average appears under the title and in the JSON-LD. Ask the owner to set
**Settings → Comments → Who can comment → Anyone** so buyers don't need a Google account.
Never add "verified buyer" claims the shop can't check.

## 3. Choosing how orders arrive

| Method | Setup | Good for | Watch out |
|---|---|---|---|
| **WhatsApp** (`whatsapp:` number) | none | Small shops, local delivery, markets where people already order by chat | The buyer must press Send in WhatsApp; nothing is recorded until they do (unless the sheet is connected) |
| **Telegram** (`telegram:` @username) | none | Same as WhatsApp | Telegram links can't prefill a message to a person, so the order is copied to the clipboard and the buyer pastes it; the done screen shows the text and a copy button |
| **Email** (`email:`) | none | Fallback | Opens the buyer's mail app (fails on PCs without one) |
| **Apps Script inbox** (`order_endpoint:`) | 5 min (see §4) | Anyone who wants a real order list, confirmation emails and server-checked totals | Redeploy a new version after code changes; the blog's feed must be public and **Full** |
| **PayPal** (`paypal:` PayPal.Me name) | any PayPal account | Paying online immediately | A payment choice, not an order channel: the thank-you screen and buyer email get a PayPal.Me button with the amount (`paypal.com/paypalme/NAME/34.80EUR`). A PayPal *email* falls back to the classic `cgi-bin/webscr` cart, which often fails with "Things don't appear to be working" unless the account is a verified business account. Check the payment arrived before shipping |
| **Bank transfer** (`bank:` text) | none | Shown after the order with the order number as reference | Manual matching |

Order of preference when unsure: Apps Script inbox (+ bank/PayPal for payment) → WhatsApp/Telegram → email.
With `google_sheet:` set, **every** order is recorded, including WhatsApp/Telegram/email/PayPal ones (sent
in the background, status "Sent via WhatsApp – check the chat"). `place_order: no` hides the direct
button but keeps the recording.

Order numbers: first product's initials + date + time to the second (`SST-261104-153012`); shop.js adds
`-2` for a same-second repeat on one device, and Code.gs `uniqueId_()` adds `-2`, `-3` … against the Orders
tab, so numbers never repeat in the sheet.

Checkout asks two separate questions: **how to order** (Place order, WhatsApp, Telegram, email) and
**how to pay** (`payment:` list, e.g. Bank transfer, PayPal, Cash on delivery). The payment is in the
message, the sheet ("Payment" column) and the emails; bank details are shown only for bank transfer.

Checkout asks for street, postcode, city and country. `ship_to:` lines limit the countries, give each a
fee and a city list (with "Other city…"); without them every country is listed in the shop language.
If the owner already runs a Google Sheets shop or POS, use the same Sheet: add the `Orders` tab to it and
deploy Code.gs in that project.

Never use the undocumented Blogger contact-form endpoint for orders (SpotCommerce does). It changes
without notice, and orders are lost silently.

## 4. Apps Script order inbox (assets/apps-script/Code.gs)

1. Open **sheets.new**, then **Extensions → Apps Script**, paste `Code.gs` and set `BLOG_URL` (and
   `OWNER_EMAIL` if orders should go to another address). Shipping, currency, bank details and shop name
   are read from the blog's own Shop settings gadget, so there is one place to edit them.
2. Run **setup** once and allow the permissions: it creates **Orders**, **Order lines** and **Downloads**,
   switches on the "Paid → send download links" trigger and emails a test.
3. **Deploy → New deployment → Web app**, Execute as **Me**, access **Anyone**.
4. Put the `/exec` URL in Shop settings: `google_sheet: https://script.google.com/macros/s/…/exec`.
5. Blogger: **Settings → Site feed → Allow blog feed: Full** (the script reads prices from the feed).
6. Optional Telegram alerts: create a bot with @BotFather, put the token in `TELEGRAM_BOT_TOKEN`, send
   your bot "/start", run **telegramFindChatId**, copy the id into `TELEGRAM_CHAT_ID`, redeploy.
7. Test with a real order. After any code change: Manage deployments → Edit → **New version**.

Lessons from the first live install: owners paste shortened versions of Code.gs (an AI "tidied" it and
dropped `doPost`), so tell them to paste the **whole file** and redeploy a **New version**; a
`BLOG_URL` with a trailing slash is normalised by `blog_()`; tabs with other columns are moved aside as
"(old …)" by `sheet_()`. When the inbox answers with HTML instead of JSON, shop.js logs a console hint and
shows the generic error; a JSON error is shown in brackets.

What it does: re-reads every price and stock value from the post's public feed (cached 10 minutes),
ignoring the prices the browser sent; refuses sold-out and unknown products; writes one row per order
(status `New`, to change by hand) and one row per product in **Order lines**; for direct orders sends
branded HTML emails (built with the `email` skill's Gmail-safe patterns) to the owner (with a "Reply on
WhatsApp" button) and the buyer (with bank details if set); stores customer text as text so a name like
`=IMPORTXML(…)` can't run as a formula. The browser sends `text/plain` JSON, which avoids a CORS preflight and lets it read the reply.
Limits: MailApp sends about 100 emails/day on a free account (each order uses 2). There's no stock decrement.
The owner updates `data-stock` by hand.

### 4a. Discount codes, customers, campaigns, email footer

- **Discount codes:** owner fills the **Discounts** tab (Code, Type Percent/Amount/Free shipping, Value,
  Minimum order, Valid until, Max uses, Used, Once per customer, Active, Note) and adds `discount_codes: yes`
  to Shop settings. The checkout field asks `GET …/exec?discount=CODE`; the order is checked again in `doPost`.
- **Customers tab** (rebuilt daily and from the Shop menu) with stages and the owner's Tags, Notes and
  **Next contact** date; due dates are listed in the daily report.
- **Campaigns tab:** newsletter to confirmed subscribers only, test first, daily limit respected, each email
  with its own unsubscribe link. Needs the business address in Settings (legal requirement in Germany/EU).
- **Settings rows for every email:** tagline/logo at the top; social links, page links, contact, legal line
  and address at the bottom. Website footer icons come from the owner's "Follow us" links.

### 4b. Digital products and download links

1. The product block gets `data-digital="yes"` (sample `assets/samples/07-digital-download.html`).
   Checkout then asks for the withdrawal waiver (required; `digital_waiver: no` removes it) and the sheet
   stores "Agreed + date"; both emails confirm it (EU right of withdrawal, § 356 (5) BGB).
2. The owner uploads the file to Google Drive → Share → "Anyone with the link" → copies the link.
3. The first order of that product adds a row to the **Downloads** tab (Product | Post ID | Download link |
   Message). The owner pastes the link there once (or adds the row by hand: the Post ID is in Order lines).
4. When the money arrives, the owner sets the order's **Status** to `Paid` (also `Bezahlt`, `Payé`). The
   installable trigger `onOrderEdit` (made by `setup`) emails the buyer a branded download email and writes
   the date into **Downloads sent**. Missing links show "Missing link: …" in that cell instead.
   Sheet menu **Shop → Send download links for the selected order** re-sends by hand.
Updating from an older Code.gs: paste the new file, **run setup again** (new permission for the trigger),
redeploy a New version. New columns are added at the end of existing tabs; old orders stay.
Honest limits: a Drive link can be forwarded. For valuable files, use one link per buyer or a service
that expires links.

### 4c. Delivery partners and weight

A gadget wrapped in `<div class='shop-delivery'>` (Night Shop: Layout → **Delivery options**, HTML93),
one option per line:

```
DHL Parcel | 4,90 up to 2 kg; 6,99 up to 5 kg; 10,49 up to 10 kg | 2–4 working days | /p/delivery.html#dhl | Germany
Pickup in Berlin | 0 | By appointment | /p/delivery.html#pickup | Germany
```

name | price (flat, or weight steps "price up to N kg" separated by `;`) | delivery time | page link
(optional) | countries (optional; the names used in `ship_to`, or codes like DE). When options exist, they
decide the shipping fee; `ship_to` keeps deciding which countries and cities are offered. The checkout
shows the options for the buyer's country and parcel weight with fee, time and an "About …" link; an option
whose largest step is lighter than the parcel is hidden. `free_shipping_over` still applies. Code.gs reads
the same gadget and recomputes the fee from the feed weights, so it can't be changed in the browser.
The page template `assets/pages/delivery.html` explains each partner; ids per language (`dhl`, `dhl-de`):
shop.js scrolls to `#dhl-de` when the page is read in German.

### 4d. Logos: partners and accreditation

A gadget wrapped in `<div class='shop-logos'>` becomes a logo row, one logo per line:
`Name | https://logo-image.png | https://website (optional)`. No image = the name as a pill badge.
Night Shop has two: **Our partners** on the homepage (HTML12) and **Certified & accredited** in the footer
(HTML13). Only show seals the owner really holds and is allowed to display (Trusted Shops, IHK, etc.
have usage rules), and link each to its certificate page where one exists.

### 4e. Announcement bar, trust row, logo

- **Announcement bar:** a gadget wrapped in `<div class='shop-announce'>`, placed in its own unconditional
  section before the header (Night Shop: HTML14), one message per line, optional `| link`. Several lines
  rotate every 5 s (paused on hover/focus, off with prefers-reduced-motion), ‹ › step, × hides it for the
  session (sessionStorage, keyed by the text, so a new message shows again). Empty gadget hides the bar.
- **Trust row:** `<div class='shop-trust'>` above the footer (HTML15): `icon | title | text | link`, and
  `pay: …` for payment badges. Unknown icon names fall back to a tick. Keep it to promises the owner keeps.
- **Logo/favicon:** the Header widget's image branches render the logo; CSS caps its height (44 px, 36 px
  on phones). The favicon is set in Blogger Settings → Favicon and is output by `all-head-content`.
  `<meta name='theme-color'>` colours the phone browser bar.

### 4f. Team page

`assets/pages/team.html`: a `<div class="team">` grid of `<div class="team-member">` cards (img, h3, `.team-role`,
`.team-bio`). shop.js turns `data-phone` into a tap-to-call line and `data-email`, `data-whatsapp`,
`data-telegram`, `data-instagram`, `data-facebook`, `data-linkedin`, `data-tiktok`, `data-x`, `data-youtube`
into round icon links with an accessible name ("Anna – Instagram"); only https/mailto links render. Remind
the owner to get written consent for staff photos and private numbers.

More delivery partners = more lines in the `.shop-delivery` gadget; give each an anchor on the delivery page.

### 4g. Homepage sections, request forms and newsletter

Homepage-only gadgets (HTML16–20) sit in unconditional sections hidden by CSS and revealed by the
conditional homepage `<style>` in head. Each line-based block accepts `text:` (intro), `#` (note, never
shown) and `<div data-lang="de">…</div>` blocks; a block with no items hides its whole `<section>`.

- **Services** (`shop-services`): `icon | title | text | button | link`.
- **Steps** (`shop-steps`): `title | text`, numbered automatically.
- **Testimonials** (`shop-testimonials`): `5 | quote | name, city`. Ships with `#` notes only, so the
  section stays hidden until the owner adds **real** reviews (never invent them).
- **FAQ** (`shop-faq`, also usable in pages): `question | answer` → `<details>` list; shop.js adds one
  FAQPage JSON-LD for the boxes that are visible (the active language only).
- **Newsletter** (`shop-newsletter`): `text: …`, `button: …`. Needs `google_sheet`. Posts
  `{type:'lead', kind:'newsletter', fields, consent}`; Code.gs writes the Newsletter tab (Pending), mails a
  confirm link (`doGet ?confirm=TOKEN`), sets Confirmed with date; every mail carries `?unsubscribe=TOKEN`.
  Double opt-in is required in Germany/EU.
- **Request forms** (`<div class="shop-lead" data-kind="fulfilment" data-button="Ask for a quote"
  data-fields="Name*; Email*; Phone; Volume per month: under 100 / 100–1000 / over 1000; Message">`):
  `*` = required, `Label: a / b` = select. Sends `{type:'lead', kind, fields, consent}` → Requests tab +
  owner email + receipt to the sender. Without `google_sheet` it opens WhatsApp with the text.
  A consent checkbox links the privacy page.
- **Floating WhatsApp** (`whatsapp_button: yes` in Shop settings): bottom-right on every page, z-index
  900 (the checkout drawer is 9999), hidden while the cart is open.
- **You may also like**: on product posts, reads `/feeds/posts/default/-/LABEL?alt=json` for the first
  label and shows up to 4 other products. Needs http(s): it is skipped on `file://` previews.

Code.gs routing: `doPost` checks `data.type === 'lead'` first → `lead_()`; everything else is an order.
Tabs are created by `setup` (run it again after updating the script) and old tabs get missing columns appended.

### 4h. News ticker, branches and the "Ask" chat assistant

- **Ticker** (`shop-ticker`, HTML21, section `.ticker` under the header, homepage only): one item per line,
  `text | source | link` (after the first part: `/…` or `https://…` = link, anything else = source shown small in
  brackets). `*text*` is highlighted. The widget title becomes the label (JS hides the h2). JS fills one screen
  width, appends an `aria-hidden` copy (links `tabindex=-1`) and animates `translateX(0 → -50%)` at ~60 px/s;
  pause button (`aria-pressed`), paused on hover/focus-within, `prefers-reduced-motion` → still + swipeable.
- **Branches** (`shop-branches`, HTML22): `name | address | phone | WhatsApp | hours | map link | email`, `text:`
  intro. Directions = the map link or `https://www.google.com/maps/search/?api=1&query=<address>`. LocalBusiness
  JSON-LD is added only where the section is visible (`offsetParent`), so once, on the homepage.
- **Assistant** (`shop-assistant`, HTML23 in the hidden admin area, so on every page): `name:`, `greeting:`,
  `suggest: a ; b`, `use_faq: yes` (adds every `.shop-faq` pair: the FAQ section exists on every page, hidden by
  CSS), `log_unanswered: yes`, then `question | answer | other words`. Matching: lower-case, accents stripped,
  stop words (en/de/fr) removed, light suffix stemming; a query word matches if equal or one contains the other
  (≥ 4 letters, so "zahlen" finds "bezahlen"); keywords 3, question 2.5, answer 0.6; needs ≥ 1 keyword/question hit.
  Answers turn `https://…`, `/p/…`, `/search/…` and emails into links. No match → WhatsApp link with the
  question, suggestion chips, and (once per question) `sendLead({kind:'question', fields:{Question}})` →
  Code.gs `question_()` → **Questions** tab, no email, no consent needed (anonymous), 300 a day max.
  While on, the floating WhatsApp button is not added (the chat window has the WhatsApp link). Empty gadget = off.
  Mention the anonymous question log in the privacy policy (template section 6a).

## 5. Payments

- Never put **secret** keys (`sk_live_…`, API secrets) in a theme. Everyone can read the XML.
  A publishable key is fine only with a server that creates the payment (Apps Script can create a
  Stripe Checkout Session via UrlFetchApp, but only build that if the owner asks for card payments).
- **PayPal.me / payment links** are a low-tech option. Show the link with the order total after an
  inbox order.
- Show bank details only *after* the order, with the order number as the payment reference.

## 6. Legal checklist (Germany / EU) — not legal advice; tell the owner to confirm

- **Impressum** page (name, address, contact) and **Datenschutzerklärung** (privacy policy) linked in the footer.
  The order form collects personal data, and the Apps Script inbox stores it in Google Sheets.
- **AGB** and **Widerrufsbelehrung** (14-day withdrawal right, with a model withdrawal form) for distance selling to consumers.
- Prices shown to consumers include VAT: show "inkl. MwSt., zzgl. Versand" (`tax_note`) or
  "Kein Ausweis der USt. gem. § 19 UStG" for Kleinunternehmer.
- **Button solution (§ 312j BGB):** the final order button must clearly state that ordering costs money,
  e.g. "Zahlungspflichtig bestellen" (set `Send order: Zahlungspflichtig bestellen` in Shop words).
- A sale price (`data-old-price`) must be a price that was actually charged before: the lowest price of
  the previous 30 days (PAngV § 11).
- If orders go through WhatsApp or Telegram, say so in the privacy policy.
- Since 19 June 2026 EU law (Directive 2023/2673) asks for an easy online withdrawal function for online
  contracts. Have the owner check the current German implementation before launch.
- The EU online dispute resolution (ODR) platform closed in July 2025: don't link it in the Impressum.
- Page templates (Shipping, Contact, Impressum, Widerruf, Privacy) are in `assets/pages/`. They are
  starting points, not legal advice.
