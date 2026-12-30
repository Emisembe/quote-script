# Night Shop: setup and update guide

Night Shop turns a Blogger blog into a shop. Every post is a product. Visitors fill a cart, choose
how to order (online, WhatsApp, Telegram, email or PayPal), and every order can be saved in your own
Google Sheet.

This guide is kept up to date with every change to the theme. The newest version is always in this
folder (`themes/night-shop/GUIDE.md`), and Claude sends it to you after every change. Start with section 0:
it is the complete setup in order, with what to type and a test list. The other sections explain each part.

## Contents
0. Quick start: the whole setup in order (A–J, test list, what's new)
1. What's in the folder
2. Install or update the theme (do this every time)
3. Shop settings: every line explained
4. Adding a product
5. Languages
5a. Kits, spares and "new on request"
5b. Call and video buttons ("Talk to us")
5c. Our partners and accreditation symbols
5d. Delivery partners, delivery time and weight
5e. Digital products (download link after payment)
5f. Logo, browser icon and the bold look
5g. Announcement bar
5h. Trust row above the footer
5i. Team page (photos, names, phone numbers, social icons)
5j. Homepage sections: What we do, How it works, Customer reviews, Questions & answers, Newsletter
5k. Fulfilment page and Shipping to Kenya page (with request forms)
5l. WhatsApp button and "You may also like"
5m. "Ask Kreislo" chat assistant (questions and answers you edit in Layout)
5n. News ticker on the homepage (announcements and figures)
5o. Our branches (addresses, phone numbers, WhatsApp, directions)
5p. Homepage shop blocks: product rows, campaign band (Black Friday), category tiles, guides, benefit strip, search
6. How orders reach you
7. Saving every order in a Google Sheet (7d discount codes, 7e Customers tab and follow-ups, 7f newsletter campaigns, 7g email header and footer: social media, contact, legal line)
8. Reviews
9. Footer pages (Shipping, Delivery partners, Returns, Contact, Impressum, Privacy)
10. Troubleshooting
11. How we make changes together
12. Ideas for next steps

---

## 0. Quick start: the whole setup in order

Do the parts **in this order** (A → J). Each step says exactly what to click or type and points to the section
with the details. Tick each box. You need: your logo files, your bank details (IBAN), your PayPal.Me name,
your WhatsApp number, your Telegram username, your business email, your address, and your carrier prices.

**Before you start: what each part needs from you**

| You need | Where it goes | Without it |
|---|---|---|
| WhatsApp number (e.g. `+49 157 …`) | Shop settings `whatsapp:` and "Talk to us" | no WhatsApp ordering, no green button |
| Telegram username (e.g. `@kreislo`) | Shop settings `telegram:` | no "Send order on Telegram", no "Ask on Telegram" |
| Business email | Shop settings `email:` | no "Send order by email" |
| PayPal.Me name (not your email) | Shop settings `paypal:` | no PayPal payment |
| Bank name + IBAN | Shop settings `bank:` | no bank details after the order |
| Carrier prices by weight and country | Layout → Delivery options | only the old flat `shipping` price |
| Google Sheet `/exec` link | Shop settings `google_sheet:` | no order sheet, no "Place order", no forms, no newsletter |

---

**A. Blogger basics** (once, 10 minutes)
- [ ] **Back up the old theme:** Theme → ▾ (next to Customise) → **Backup** → Download. Keep the file.
- [ ] **Upload the new theme:** Theme → ▾ → **Restore** → choose the theme file Claude sent you
      (`kreislo-theme.xml`, or `theme-night-shop.xml` from the folder) → Upload (section 2).
- [ ] **Phones:** Theme → ▾ → **Mobile settings** → **Desktop**. (With "Mobile", phones get Blogger's own plain
      theme without the shop.)
- [ ] Settings → **Title**: `Kreislo` · **Description**: `Keep good things moving`.
- [ ] Settings → **Site feed** → Allow blog feed → **Full**. (The sheet and the product rows read your posts from it.)
- [ ] Settings → **Comments** → Who can comment → **Anyone** (reviews without a Google account).
- [ ] Settings → **Favicon** → Logo Project `03 Favicon` → the 512px file (section 5f).
- [ ] Layout → **Header** → Image → Logo Project `01 Website header logo` (88px file) → "Instead of title and
      description" (section 5f).
- [ ] Nothing to set for the look: the **bold type** style, the **EN ▾ language badge** on phones and the sizes
      that fit every screen are built in (sections 5 and 5f).

**B. Shop settings** (Layout → bottom of the page → **Shop settings** → Edit; section 3 explains every line)

Type one line per setting, exactly like this, with your own values:
```
shop_name: Kreislo
currency: EUR
language: en
languages: en, de, fr, es, sw, ar, am, ti, zh
whatsapp: +49 157 12345678
telegram: @yourtelegramname
email: orders@yourdomain.com
google_sheet: https://script.google.com/macros/s/…/exec
place_order: yes
paypal: yourpaypalmename
payment: Bank transfer, PayPal, Cash on delivery
bank: Kreislo, IBAN DE00 0000 0000 0000 0000 00, BIC XXXXDEXX
shipping: 4,90
free_shipping_over: 50
tax_note: Incl. VAT, plus shipping
default_country: DE
ship_to: Germany = Gießen, Frankfurt, Berlin, Hamburg, Munich, Cologne
ship_to: Austria
ship_to: Switzerland
label_prices: yes
```
- [ ] `google_sheet`: leave this line out until part D gives you the real link.
- [ ] `whatsapp`: with country code, spaces are fine. Also put the same number in **Talk to us** (part E).
- [ ] `telegram`: your **username** with or without `@` (Telegram → Settings → Username). Must be set, or
      Telegram does not appear at checkout.
- [ ] `paypal`: only the PayPal.Me **name** (from `paypal.me/yourname`), not your PayPal email.
- [ ] `payment`: only the ways you really accept, in the order you want them shown.
- [ ] `ship_to`: one line for **every country** you deliver to (`Country (fee) = city, city`; fee and cities
      are optional, and buyers can still pick "Other city…"). No `ship_to` lines at all = every country.
- [ ] Optional: `delivery_other: no` switches off "Other delivery" (leave it out to keep it; section 5d).
      It also stays hidden when none of WhatsApp, Telegram, email or the sheet is set, because then nobody
      could confirm the price with the buyer.
- [ ] Save. **Copy the whole text into a note on your phone** (a theme upload resets it).

**C. Delivery options** (Layout → bottom → **Delivery options** → Edit; section 5d)
- [ ] One line per carrier: `Name | price or weight steps | delivery time | info link | countries`.
- [ ] **Every country in `ship_to` needs at least one line** (or a line with the countries part empty, which
      means all countries), or buyers there only see "Other delivery".
      Today Switzerland and Austria only have *DHL International*; add more if you use other carriers.
- [ ] Use your carriers' **current** prices; check the weight steps (a parcel heavier than the last step hides
      that option).
- [ ] Keep "Pickup in Gießen | 0 | By appointment | … | Germany" if buyers can collect.
- [ ] Nothing to add for **Other delivery**: it appears by itself under your carriers.
- [ ] Every product needs a **weight** (`data-weight`), or the weight steps can't work (part G).
- [ ] Save, and copy the text into your note.

**D. Order sheet** (once, about 15 minutes; section 7)
- [ ] **sheets.new** → name it "Kreislo orders".
- [ ] Extensions → **Apps Script** → select all (Ctrl+A) → delete → paste the **whole** `Code.gs` Claude sent
      (about 1,700 lines) → Save.
- [ ] Function list → **setup** → Run → allow (Advanced → Go to … (unsafe) is normal for your own script).
      You get a test email; the tabs Settings, Recipients, Orders, Order lines, Downloads, Requests,
      Newsletter, Questions, Discounts, Customers and Campaigns appear.
- [ ] **Settings tab:** Blog address (`https://yourshop.blogspot.com`), Owner email, Time zone
      (`Europe/Berlin`), and **Test mode: send every email to** = your own email while you test.
      Further down: your **Instagram, TikTok, Facebook, YouTube, WhatsApp … links**, Support email, Business
      address, Impressum/Privacy/Returns page and the legal line (company, VAT ID). They appear at the bottom
      of every email (section 7g). Blank rows are simply not shown.
- [ ] **Recipients tab:** one row per person who should get orders/requests/reports (or leave it empty:
      everything goes to the Owner email).
- [ ] **Deploy → New deployment** → gear → **Web app** → Execute as **Me** → Who has access **Anyone** → Deploy
      → copy the link ending in `/exec`.
- [ ] Blogger → Shop settings → `google_sheet: ` + the link → Save.
- [ ] **Every time Claude sends a new Code.gs** (like now, for Other delivery): paste it over everything →
      Save → run **setup** → **Deploy → Manage deployments → pencil → Version: New version → Deploy**.
      The link stays the same. Without the new version, the shop keeps using the old script.

**E. Pages** (Pages → New page; type the short title first, publish, then change to the nice title; section 9)
- [ ] `shipping` · `delivery` · `returns` · `contact` · `impressum` · `privacy` (footer pages).
- [ ] `team` (5i) · `fulfilment` and `kenya` (5k).
- [ ] The `delivery` page: one block per carrier from part C, with the same marker as the info link (`#dhl`…).
- [ ] Replace every `[square bracket]` with your real details (address, prices, dates, insurance, customs).

**F. Homepage texts** (Layout; edit or delete what you don't need)
- [ ] Announcement bar (5g) · Banner "Keep good things moving" and its buttons · "Why Kreislo".
- [ ] **Talk to us** (5b): your `call:` and `whatsapp:` lines (and `telegram:` if you want a Telegram button there).
- [ ] What we do · How it works · What customers say (only real reviews) · Questions & answers ·
      Stay in the loop (5j).
- [ ] Shipping to Kenya banner · Shop by category · Our partners (5c) · Trust row (5h) · Certified &
      accredited (5c) · footer texts and menu.
- [ ] **News** ticker (5n) · **Our branches** with your real address and numbers (5o).
- [ ] **Homepage shop blocks** (5p): product rows (labels spelled exactly like in your posts), campaign band
      (set a new `until:` date or it hides itself), category tiles, guides.
- [ ] **Ask assistant** (chat bubble, bottom of Layout): check every answer, add your own (5m).
- [ ] Copy every gadget you changed into your note.

**G. Products** (section 4)
- [ ] 6–10 products: photos at the top of the post, then the product block with **price**, **stock**,
      **options** (size, colour, plug …), **weight** and **labels** (category, `Kits`, `Sale`, `Kenya` …).
- [ ] Use the samples: `12-any-item-template` for machines/tools/appliances, `08–10` kits, `13–14` reading glasses.
- [ ] One digital product (5e): its Drive link in the sheet's **Downloads** tab.

**H. Test everything, on your phone and on a computer** (about 30 minutes; keep Test mode on)
- [ ] **Homepage, phone:** menu opens under the header and closes; the **EN ▾** badge opens the language list;
      no sideways scrolling; "Ask Kreislo" bubble bottom-right; the shop name is not cut off.
- [ ] **Homepage, computer:** bold titles, menu, search (magnifier), product rows scroll with the arrows.
- [ ] News ticker moves, stops when touched, pause button works; links open the right page.
- [ ] Our branches: Call rings your number, WhatsApp opens the right chat, Directions opens Google Maps.
- [ ] Chat bubble: a suggested question; a question in your own words; something it can't know →
      "Ask on WhatsApp" opens with the question, and a row appears in the **Questions** tab.
- [ ] **Product page:** gallery and video, size/colour required, **Ask on WhatsApp** and **Ask on Telegram**
      both shown, share buttons, "You may also like".
- [ ] **Cart:** change the quantity, remove a product, free shipping above `free_shipping_over`.
- [ ] **Checkout, delivery:** change the country → the carriers change (Germany: DHL, Hermes, Pickup;
      Switzerland: DHL International) and the shipping price changes.
- [ ] **Checkout, Other delivery:** choose it → a box opens; try to send it empty (it must stop you); type
      "UPS to my office" → Shipping says **To be confirmed**, Total says "… + shipping".
- [ ] **Remembered:** go "← Back to cart" and return → your delivery choice, the typed text and the order
      channel are still selected, and you can change them.
- [ ] **Checkout, order channels:** test **each** way once: Place order · WhatsApp · **Telegram** (your
      Telegram opens; paste and send the copied order) · Email.
- [ ] **Payments:** Bank transfer (bank details on the thank-you screen) · PayPal (blue button with the amount;
      with Other delivery there is no button: "We confirm the delivery and its price before you pay").
- [ ] Digital product alone: no address asked; set its order to **Paid** in the sheet → download email arrives.
- [ ] Fulfilment and Kenya pages: send each form → a row in **Requests** + an email to you.
- [ ] Newsletter: sign up → confirmation email → click it → **Subscribed** in the Newsletter tab.
- [ ] **In the sheet:** rows in **Orders** and **Order lines** for every test order; the Other-delivery order
      shows `Other: UPS to my office` with an **empty Shipping** cell; you and the buyer got emails.
- [ ] Click the Other-delivery row → sheet menu **Shop → Send payment reminder for the selected order** → it
      must refuse until you type a price in Shipping; then it works.
- [ ] Sheet menu **Shop → Send the daily report now** and **Send the weekly report now**: both arrive.
- [ ] Arabic once (language badge → العربية): the page turns right-to-left and checkout still works.
- [ ] Delete the test rows, and **clear Test mode** in the Settings tab.

**I. Before you announce the launch**
- [ ] Impressum, privacy policy and returns checked (e-recht24.de or a lawyer). Reading glasses: CE marking and
      the supplier's declaration kept (section 5a).
- [ ] No `[square brackets]`, "Your Name", `+49 157 0000000` or example prices left anywhere (search your posts
      and pages for `[`).
- [ ] Your note with every gadget's text is complete (Shop settings, Shop words, Delivery options, menu,
      all homepage gadgets).
- [ ] A theme backup (part A) is saved.

**J. Every day: handling orders** (section 6)
- [ ] Open the sheet (or the daily report email). New WhatsApp/Telegram orders say "Sent via … – check the chat":
      check the message arrived.
- [ ] **Other delivery orders** (Delivery = `Other: …`): agree the carrier and price with the buyer, type the
      price in **Shipping**, correct **Total**, then send the payment details (click the order row → sheet menu **Shop → Send payment reminder for the
      selected order**).
- [ ] When the money is there: Status → **Paid** (digital products send their download link by themselves);
      then Packed → Shipped → Delivered.

### What's new in this version, and what you must do

| Change | What you do |
|---|---|
| **Discount codes** at checkout, checked by the sheet (percent, amount or free shipping; minimum order, end date, number of uses, once per customer) | Paste the new `Code.gs`, run **setup**, New version (part D). Write your codes in the new **Discounts** tab, then add `discount_codes: yes` to Shop settings (section 7d) |
| **Digital products: withdrawal waiver.** The buyer ticks "I agree that you deliver before the 14-day withdrawal period ends…"; the sheet stores "Agreed + date" and both emails confirm it | Upload the new theme **and** paste the new `Code.gs` + New version. Without the new theme, digital website orders are refused (section 5e) |
| **Customers tab:** one row per person from orders, requests and newsletter, with stage (New, Returning, Regular, Inactive, Lead, Subscriber), totals, your own Tags, Notes and **Next contact** date | Nothing; it updates every morning and from **Shop → Update the Customers tab** (section 7e) |
| **Follow-ups due** in the daily report (customers whose Next contact date has come) | Type a date in **Next contact** in the Customers tab |
| **Newsletter campaigns:** write in the **Campaigns** tab, send a test to yourself, then to confirmed subscribers only; the daily email limit is respected | Section 7f. Fill **Business address** in Settings first (the law asks for it under newsletters) |
| **Social media, contact and legal line in every email** | Fill the new rows in the **Settings** tab (section 7g) |
| **Footer icons:** Layout → **Follow us** links to Instagram, TikTok, Facebook, YouTube, LinkedIn, X, Pinterest, WhatsApp or Telegram get their SVG icon | Put your real profile links in the Follow us gadget (section 7g) |
| **Other delivery** at checkout (buyer types their own carrier; price confirmed by you) | Upload the new theme **and** paste the new `Code.gs` + New version (part D). Without the new Code.gs, an "Other" order is charged the first carrier's price |
| Delivery and order channel labelled apart, choices remembered | Nothing (comes with the theme) |
| Telegram ordering | Add `telegram: @yourname` to Shop settings (it is empty after every theme upload) |
| Bold type look | Nothing |
| EN ▾ language badge on phones, sizes that fit every screen | Nothing |
| **No emoji anywhere:** every icon (stars, arrows, close, play, FAQ plus, news diamond, check mark) is an SVG; WhatsApp/Telegram orders and emails use plain words ("Customer:", "Phone:") instead of emoji | Upload the new theme and paste the new `Code.gs` + New version (part D) |
| Countries without a carrier line | Check part C: each `ship_to` country should have at least one line |

## 1. What's in the folder

| File | What it's for |
|---|---|
| `theme-night-shop.xml` (in the main folder) | The theme you upload to Blogger |
| `samples/` | Fourteen ready-made product posts to copy (07 = digital download, 08–10 = kits, 11 = spares pack, 12 = universal template for any item: tractor, machine, vehicle, tool, appliance, furniture, 13–14 = ready-made reading glasses: single pair and family pack of 3, in English, German and Swahili) |
| `WHATSAPP-REPLIES.md` | Ready WhatsApp quick replies (English and Swahili): first contact, kits, objections, order, payment |
| `pages/` | Page templates: shipping, delivery, returns, contact, impressum, privacy, team, fulfilment, kenya |
| `apps-script/Code.gs` | The Google Sheet order inbox |
| `GUIDE.md` | This guide |
| `src/`, `scripts/`, `preview/` | The theme's source; Claude edits these and builds `theme-night-shop.xml` |

## 2. Install or update the theme (do this every time)

Uploading a theme puts every gadget back to the theme's default text. So **save your gadget text first**.

1. **Back up:** Theme → ▾ (next to Customise) → **Backup** → Download. Keep the file.
2. **Copy your settings:** Layout → **Shop settings** (bottom of the page) → Edit → select all text →
   copy it into a note. Do the same for **Shop words**, **Delivery options**, the **menu** gadget, and every
   gadget you changed: Announcement bar, the banner ("Keep good things moving") and its buttons,
   "Why Kreislo", "Talk to us", "What we do", "How it works", "What customers say", "Questions & answers",
   "Stay in the loop", "Shipping to Kenya" banner, "Our partners", Trust row, "Certified & accredited",
   footer texts. (The pages and posts are not touched by a theme upload.)
3. **Upload:** Theme → ▾ → **Restore** → upload `theme-night-shop.xml`.
   If it only says "Could not restore theme": Theme → ▾ → **Edit HTML**, select everything, paste the
   whole file, Save. That screen names the exact problem; send Claude a screenshot.
4. **Paste your settings back:** Layout → Shop settings → Edit → paste → Save. Same for the other gadgets.
5. **Phones:** Theme → ▾ → **Mobile settings** → choose **Desktop** (once is enough).
6. **Blog feed:** Settings → Site feed → Allow blog feed → **Full** (needed by the Google Sheet inbox).
7. **Reviews without a Google account:** Settings → Comments → Who can comment → **Anyone**.
8. **Check** (5 minutes): homepage, one product, add to cart, checkout, a category page, the language
   picker, the phone menu and the WhatsApp button. After a bigger update, do the full test list in
   section 0, part H.

## 3. Shop settings: every line explained

Layout → **Shop settings** → Edit. One setting per line. Capital letters don't matter; `:` or `=` both
work. Leave a value empty to switch it off.

```
shop_name: Kreislo
currency: EUR
locale: de-DE
language: en
languages: en, de, fr
whatsapp: +49 170 1234567
telegram: @night_shop
email: orders@example.com
google_sheet: https://script.google.com/macros/s/…/exec
place_order: yes
paypal: yourpaypalme_name
payment: Bank transfer, PayPal, Cash on delivery
bank: Sparkasse, IBAN DE00 0000 0000 0000 0000 00
shipping: 4,90
free_shipping_over: 50
default_country: DE
ship_to: Germany = Berlin, Hamburg, Munich, Frankfurt, Cologne
ship_to: Austria (9,90) = Vienna, Graz
ship_to: Switzerland (14,90)
tax_note: Incl. VAT, plus shipping
label_prices: yes
whatsapp_button: yes
hero_image:
banner_image:
```

| Line | What it does |
|---|---|
| `shop_name` | Name used in order messages and emails. Empty = the blog title |
| `currency`, `locale` | Price currency, and how numbers look (`de-DE` gives "29,90 €") |
| `language` | The language visitors see first: `en`, `de` or `fr` |
| `languages` | Languages in the header picker. Empty = no picker |
| `whatsapp` | Your WhatsApp number with country code. Adds "Send order on WhatsApp" and "Ask on WhatsApp" |
| `telegram` | Your Telegram username. Adds "Send order on Telegram" and "Ask on Telegram" |
| `email` | Adds "Send order by email" (opens the buyer's email app) |
| `google_sheet` | The link of your order inbox (section 7). Every order is then saved in the sheet |
| `place_order` | `yes` shows "Place order (we confirm by email)", which sends straight to the sheet. `no` hides it but still records WhatsApp/Telegram orders |
| `discount_codes` | `yes` shows a **Discount code** field at checkout. Needs `google_sheet`; the codes live in the Discounts tab (section 7d) |
| `digital_waiver` | Leave it out: carts with digital products show the required withdrawal-waiver checkbox (section 5e). `no` switches it off (only if you give buyers a 14-day right of withdrawal anyway) |
| `delivery_other` | Optional. Leave it out (or `yes`) and checkout offers **Other delivery**: the buyer types their own carrier or wish and you confirm the price (section 5d). `no` switches it off |
| `paypal` | Your **PayPal.Me name** (the part after `paypal.me/`). Buyers who choose PayPal get a "Pay now with PayPal" button with the amount filled in. Works with any PayPal account. (A PayPal email instead uses PayPal's older cart page, which needs a verified business account and often shows "Things don't appear to be working".) |
| `payment` | The answers to "How will you pay?" at checkout, in your own words. "Bank transfer" shows your bank details after ordering; "PayPal" shows the PayPal button; anything else (Cash on delivery, Cash on pickup…) is just noted on the order. Empty = Bank transfer and/or PayPal if `bank`/`paypal` are filled in |
| `bank` | Shown after ordering when the buyer chose bank transfer, with the order number as the payment reference |
| `shipping` | Shipping fee for countries without their own fee |
| `free_shipping_over` | Order value from which shipping is free |
| `ship_to` | One line per country you deliver to: `Country (fee) = city, city`. The fee and the city list are optional. The buyer can still pick "Other city…". No `ship_to` lines = every country in the world |
| `default_country` | Country selected at checkout (`DE` or `Germany`) |
| `tax_note` | Small line under the price |
| `label_prices` | `yes` keeps old SpotCommerce labels (`_39` = price, `-49` = old price, `!0` = sold out) working |
| `whatsapp_button` | `no` hides the round WhatsApp button in the corner of every page (section 5l). Empty or `yes` = shown |
| `hero_image`, `banner_image` | A photo link (`https://…`) for the big homepage background and the "Shipping to Kenya" banner. Empty = the drawn city lights |

**How to get a photo link:** upload the photo into any post (it can stay a draft), switch to HTML view
(the `<>` pencil icon at top left), and copy the address inside `src="…"`.

## 4. Adding a product

1. **Posts → New post.** The title is the product name.
2. **Upload the photos first** (square or 4:5 works best). They become the gallery; the first one is the
   photo on the product card.
3. Switch to **HTML view** and put the **product block** at the very top:

```html
<div class="product" data-price="29,90" data-old-price="34,90" data-stock="12" data-sku="TS-01"
     data-options="Size: S, M, L | Colour: Blue, White" data-video="https://youtu.be/VIDEO_ID">Price: 29,90 EUR</div>
```

| Part | Meaning |
|---|---|
| `data-price` | Price (required) |
| `data-old-price` | Old price: crossed out, with a "−15%" badge |
| `data-stock` | How many you have. `0` = sold out; 3 or less shows "Only 3 in stock"; leave it out for unlimited |
| `data-sku` | Your article number (optional) |
| `data-options` | Choices the buyer must make, groups separated by `|` |
| `data-video` | YouTube link(s), shown in the gallery after the photos |
| `data-weight` | Shipping weight of one piece: `0.8` (kg) or `400 g`. Shown on the product page and used for the delivery price (section 5d) |
| `data-dimensions` | Size, e.g. `38 x 30 x 12 cm`. Shown on the product page |
| `data-digital` | `yes` for a download (e-book, template …): no address or shipping at checkout (section 5e) |

**Weight and size: you enter them, not the buyer.** Weigh each product once, packed if you can, and
write it into the block. The checkout adds up the weights of everything in the cart and picks the right
price step. Buyers never type measurements: they can't know them, and a price based on what they type
could be cheated.

4. Write the description. You can use these building blocks (copy them from `samples/`):

| Block | Looks like |
|---|---|
| `<ul class="feature-list">` | Ticked list in columns |
| `<table class="size-table">` | Size chart with a dark header |
| `<table class="spec-table">` | Two-column details table |
| `<div class="photo-grid">` (or `photo-grid cols-3`) | Photos side by side, inside the description |
| `<div class="photo-wide">` | One big photo inside the description |
| `<div class="two-cols">` | Photo next to text |
| `<div class="video-wide">` + YouTube iframe | Big video inside the description |
| `<div class="note-box">` | Highlighted note |
| `<div data-lang="de">` | Text only for German visitors (section 5) |

5. **Labels** = categories (Women, Men, Sale…). The menu links to `/search/label/Women` and so on.
6. If you use **Insert jump break**, keep the product block above it.
7. **Publish.** To change a price or stock later: edit the post → HTML view → change the number.

**The seven samples:** `01` T-shirt with sizes and a size chart · `02` sneakers with video and details
table · `03` sale item with lifestyle photo grid · `04` sold out · `05` bag with photo-and-text block ·
`06` product in three languages · `07` digital download (e-book). Samples 01–06 now include
`data-weight`, and 02 and 05 `data-dimensions`.

## 5. Languages

- `language: en` is what visitors see first; `languages: en, de, fr, es, sw, ar, am, ti, zh` shows the picker
  in the header, with each language in its own name (Español, Kiswahili, العربية, አማርኛ, ትግርኛ, 中文). The visitor's choice is
  remembered on their device. Leave out any language you don't want.
- **On phones** the picker shows as a small badge with the language code (**EN ▾**, **DE ▾**) so your shop name keeps its
  room in the header. Tap it and the full list appears. From tablet size up you see the normal menu with full names.
- **Built in:** all shop buttons and messages, the menu and gadget titles of this theme, and fixed theme
  text (search, pages, 404) in **English, German, French, Spanish, Swahili, Arabic, Amharic, Tigrinya and Chinese
  (simplified)**.
- **The homepage texts** (news ticker, What we do, How it works, Questions & answers, Our branches,
  newsletter, the Ask Kreislo chat, banner and footer text) already have a block for every one of these
  languages in the theme. If you change the English text, change the other blocks too, or delete them
  (then that language shows English there).
- **Arabic** is written right to left: when a visitor picks العربية, the whole page turns around (menu,
  cards, chat). Phone numbers, prices and web addresses stay left to right.
- **Letters:** Amharic and Tigrinya (Ge'ez script) and Arabic use the free Noto fonts from Google, loaded
  only when those letters are on the page. Chinese uses the Chinese font every phone and computer already
  has, so nothing extra is downloaded.
- **Have the translations checked** by a native speaker before you advertise in a language, especially
  Amharic, Tigrinya and Chinese: they are careful first drafts. Change any word in the gadget (homepage texts) or
  with **Shop words** (buttons and messages), e.g. `[sw] Add to cart: Ongeza kwenye kikapu`.
- The chat assistant understands questions in all these languages (it compares words in any script;
  Chinese, which has no spaces, is compared in pairs of characters). In the Chinese chat block, write the
  extra words in the third column with spaces between them, e.g. `运费 多少钱 价格`.
- **Your own text** (product descriptions, hero text, pages): write one block per language:

```html
<p data-lang="en">Soft cotton tee.</p>
<p data-lang="de">Weiches Baumwoll-Shirt.</p>
<p data-lang="fr">T-shirt en coton doux.</p>
```

  Text outside a `data-lang` block shows in every language. `data-lang="en fr"` shows in both.
- **Your own wording or another language:** Layout → **Shop words**, one per line:

```
Send order: Zahlungspflichtig bestellen
[de] New arrivals: Neu eingetroffen
[es] Add to cart: Añadir al carrito
```

  Plain lines change a text for every language; `[xx]` lines only for that language. For a language
  that is not built in (for example Somali), add its code to `languages:` and give the shop words in it.
  Language codes: `es` Spanish, `sw` Swahili, `ar` Arabic, `am` Amharic, `ti` Tigrinya, `zh` Chinese,
  `so` Somali, `it` Italian, `pt` Portuguese, `tr` Turkish.
- Product **titles** stay as you typed them (Blogger has one title per post).

## 5a. Kits, spares and "new on request" (optional add-on)

Nothing in the theme changes for this; it's content you add when you want it.

- **Kits** are ordinary product posts with one price and a table of what's inside (`samples/08`, `09`, `10`).
  Give them the label **Kits**, so `/search/label/Kits` lists them (the Kenya page links there). `data-stock`
  = how many complete kits you can put together; `data-weight` = the whole kit. Mention that any item can be
  swapped; the swap itself happens on WhatsApp and you send the new price.
- **Spares pack** (`samples/11`) is a small add-on product with `data-options` for the appliance type. Mention
  it in every appliance post ("Add the spares pack to your order"). Cheap in Germany, hard to get in Kenya.
- **New on request**: the Kenya page (`pages/kenya.html`) has a section "Need something new? We buy it for you".
  You buy only after the customer confirms your written quote (shop price + buying fee + shipping). No stock.
- **"Buy once instead of three times"**: the argument is on the Kenya page, in the FAQ gadget and in the chat
  helper (English and German). Add it to other languages in the same gadgets if you advertise there.
- **Any other item** (tractor, excavator, concrete mixer, car, e-bike, furniture …): `samples/12-any-item-template.html`
  is one template for everything. It has a condition grade (A/B/C), a key-facts table (keep the rows that fit:
  hours, PTO and tyres for a tractor, voltage for a tool, energy class for an appliance), "What we tested" with
  numbers and a date, "Known wear" (say it before the buyer finds it), what's included, photos, delivery
  (Germany and Kenya, drained machines) and warranty. Delete the sections that don't fit and publish.
- Ready WhatsApp replies for all of this: `WHATSAPP-REPLIES.md`.
- **Reading glasses** (`samples/13`, `14`): new, ready-made reading glasses, label **Glasses**. The buyer picks the
  strength (+1.0 to +3.5) and colour; the pack makes them pick a strength for each of the 3 pairs. Only sell pairs
  with CE marking and keep the supplier's declaration of conformity: ready-made reading glasses are medical devices.
  Keep the "does not replace an eye test" note. Prescription glasses are a regulated optician's craft and are not
  part of Kreislo. Larger quantities for shops in Kenya: quote first, after checking the import rules.
- **Leave out** tax advice, instalment plans and maintenance contracts unless you have a licence and a partner
  in Kenya for them. The replies sheet already answers "no cash now" and "spare parts?" without them.

## 5b. Call and video buttons ("Talk to us")

The homepage strip under the top banner shows a call, a Zoom and a Google Meet button with their call
times. Edit it in **Layout → "Talk to us" → Edit**, one line per button:

```
text: Prefer to talk? Call us or join a video call at these times.
call: +49 157 00000000 | Mon–Fri 9:00–18:00
zoom: https://zoom.us/j/1234567890 | Tue & Thu 18:00–19:00
meet: https://meet.google.com/abc-defg-hij | Sat 10:00–12:00
```

`type: link or number | call times | own button text (optional)`. Types: `call`, `zoom`, `meet`,
`teams`, `whatsapp`, `telegram`, `email`. Delete a line to remove a button. Use a Zoom/Meet link that
stays the same (your personal room or a recurring meeting). Your own times in German or French: Shop
words, e.g. `[de] Wed 17:00–19:00: Mi 17:00–19:00 Uhr`.

## 5c. Our partners and accreditation symbols

Two logo rows, both edited in **Layout**:
- **Our partners**: on the homepage, under "Shop by category".
- **Certified & accredited**: in the footer on every page, above the © line.

One logo per line: `Name | logo picture link | website (optional)`

```
Atelier Nord | https://blogger.googleusercontent.com/img/…/atelier-logo.png | https://atelier-nord.de
Trusted Shops | https://…/trusted-shops-seal.png | https://www.trustedshops.de/bewertung/info_XXXX.html
14-day returns | | /p/returns.html
```

**How logos look:** all logos sit in one clean row, the same height, grey until the mouse is over them
(then in their own colours). Each logo is scaled to fit the same space (130 × 60 px; three per row on
phones), never stretched or cut off, so wide, tall and square logos line up.
The whole tile is clickable: a website link (`https://…`) opens in a new tab, a page of your blog
(`/p/…`) opens in the same tab. No third part = the logo is shown but not clickable.

**Getting a logo picture link:**
1. Ask the partner for their logo as a **PNG with a transparent background** (or JPG on white), at least 400 px wide.
2. **Crop away the empty space** around the logo first (any photo app): a logo surrounded by a lot of white
   looks tiny in its tile.
3. Blogger → **New post** → Insert image → Upload the logo → switch to **HTML view** → copy the address that
   starts with `https://blogger.googleusercontent.com/…`. Close the post **without publishing** (keep it as a draft).
4. Paste it as the 2nd part of the line in the gadget and save.

Without a picture link the name shows as a round badge. If a picture link stops working, the name shows
instead. Options, each on its own line in the gadget: `grey: no` = logos always in colour;
`style: tiles` = each logo in a white box. Seals in the footer always sit on small white cards so dark
logos stay visible on the dark background.
Lines starting with `#` are notes. Only show seals and memberships you really hold, and link them to the
certificate page; most seal providers have rules for how their logo may be used.

## 5d. Delivery partners, delivery time and weight

At checkout the buyer chooses how the parcel travels (DHL, Hermes, pickup …) and sees the price,
the estimated delivery time and an "About DHL Parcel" link for each option. Edit the options in
**Layout → Delivery options** (bottom of the page, next to Shop settings), one option per line:

```
DHL Parcel | 4,90 up to 2 kg; 6,99 up to 5 kg; 10,49 up to 10 kg; 16,49 up to 31,5 kg | 2–4 working days | /p/delivery.html#dhl | Germany
Hermes | 4,50 up to 5 kg; 6,95 up to 10 kg | 3–5 working days | /p/delivery.html#hermes | Germany
DHL International | 14,90 up to 5 kg; 24,90 up to 20 kg | 4–7 working days | /p/delivery.html#dhl-international | Austria, Switzerland
Pickup in Berlin | 0 | By appointment | /p/delivery.html#pickup | Germany
```

| Part | Meaning |
|---|---|
| 1. Name | What the buyer sees, e.g. `DHL Parcel` |
| 2. Price | One price (`4,90`, `0` = free) **or** weight steps: `4,90 up to 2 kg; 6,99 up to 5 kg`. A parcel heavier than the last step hides the option |
| 3. Delivery time | Free text: `2–4 working days`, `By appointment` |
| 4. Info page | Optional link to the partner's part of your Delivery partners page |
| 5. Countries | Optional. The country names from your `ship_to` lines. Empty = all countries |

**Adding more delivery partners:** add one more line in Layout → Delivery options and Save. There is no
limit; each line becomes one choice at checkout, in the same order as the lines. For example:

```
GLS | 4,49 up to 2 kg; 5,99 up to 5 kg; 8,99 up to 20 kg | 2–3 working days | /p/delivery.html#gls | Germany
DPD | 5,20 up to 3 kg; 7,90 up to 10 kg | 1–2 working days | /p/delivery.html#dpd | Germany, Austria
Local courier (Berlin) | 7,50 | Same day if ordered by 12:00 | /p/delivery.html#courier | Germany
```

Then copy one partner block on the Delivery partners page (from `<div class="product-section" id="…">`
to its `</div>`), change the id to match the link (`id="gls"`, German `id="gls-de"`) and fill in the
details. To remove a partner, delete its line. Take the prices from the carrier's current price list.

Good to know:
- When Delivery options has lines, they set the shipping price. `ship_to` still decides which countries
  and cities can be chosen; its fees in brackets are no longer used. Empty Delivery options = old behaviour.
- `free_shipping_over` still makes every option free above that amount. Delete the line if you don't want that.
- The order message, the sheet (columns **Delivery**, **Delivery time**, **Weight (kg)**) and the emails
  show the chosen option. The sheet recalculates the price from your posts, so it can't be cheated.
- German/French names of options and times go into Shop words: `[de] By appointment: Nach Absprache`.

**Other delivery (the buyer's own carrier or wish)**

Under your options checkout always shows **Other delivery · Price on request**. The buyer types how they
want it delivered (`UPS Express to my office`, `my own courier`, `sea freight to Mombasa`, `pickup by my
cousin`). Nothing to set up; to switch it off write `delivery_other: no` in Shop settings.
- The total shows "29,90 € + shipping" and Shipping says **To be confirmed**. No delivery fee is charged.
- The order message, the sheet and the emails show `Other: UPS Express to my office`. In the sheet the
  **Shipping** cell stays empty and Delivery time says "To be confirmed".
- Your next step: agree the delivery and price with the buyer, then write the price in **Shipping** and
  update **Total**. Payment reminders wait until Shipping is filled in, and the buyer is told not to pay
  yet (no "Pay now with PayPal" button for these orders).
- A country in `ship_to` without any line here no longer stops the order: the buyer gets Other delivery.
- The buyer's choice (option, typed text, WhatsApp/Telegram/email) is remembered on their device, so going
  back to the cart keeps it, and they can still change it.

**Delivery and order channel are two different things at checkout:** *Delivery* (DHL, Hermes, pickup,
Other) is how the parcel travels. *How do you want to order?* (WhatsApp, Telegram, email, Place order) is
where the buyer sends you the order. Each list only shows what you set up: Telegram appears there only when
Shop settings has `telegram: @yourname` (or the Talk to us gadget has a `telegram:` line).

**The Delivery partners page** (explains each partner): create it like the other footer pages (section 9)
with the short title `delivery` and paste `pages/delivery.html`. Each partner has a marker
(`id="dhl"`, German `id="dhl-de"`), which the 4th part of the option line jumps to. The footer's
"Customer service" list links to it.

## 5e. Digital products (download link after payment)

1. Upload your file to **Google Drive** → right-click → **Share** → General access: **Anyone with the
   link** → **Copy link**.
2. Create the product like any other, with `data-digital="yes"` in the product block
   (`samples/07-digital-download.html`):
   ```html
   <div class="product" data-price="12,90" data-digital="yes">Price: 12,90 EUR (digital download)</div>
   ```
   The card gets a "Digital" badge. At checkout a cart with only digital products asks for name, phone
   and **email** (required), no address, no shipping. A mixed cart asks for the address as usual.
3. **In your order sheet, tab "Downloads":** the first order of the product adds a row for it
   (Product | Post ID | Download link | Message to the buyer). Paste the Drive link into **Download link**
   once. "Message" is optional, e.g. a password or "Open with Adobe Reader".
4. **When the money has arrived:** in **Orders**, set the order's **Status** to `Paid`. Within seconds the
   buyer gets an email with a big Download button, and **Downloads sent** shows the date.
   If the link is missing you see "Missing link: (product)": add it, then set Status to Paid again.
   To send again: click the order's row → menu **Shop → Send download links for the selected order**.

**Right of withdrawal (EU / Germany).** Normally a buyer may cancel within 14 days. For a download that
right ends when you start the delivery, but only if the buyer agreed to that first and you confirm it
(§ 356 (5) BGB). So when the cart has a digital product, checkout shows a required box: *"I agree that you
deliver the digital products before the 14-day withdrawal period ends. I know that I lose my right of
withdrawal once delivery has started."* (translated into every shop language). The **Withdrawal waiver**
column in Orders says `Agreed 12.03.2026 14:05`, and the order email and the download email both repeat the
confirmation, so the buyer has it in writing. Chat orders show "Not confirmed" if the box was not ticked:
ask in the chat before you send the link. `digital_waiver: no` in Shop settings removes the box.

This needs the newest `Code.gs` (section 7) and running **setup** once more (it asks for one extra
permission to watch the Status column). Honest limit: a Drive link can be passed on. For valuable files,
make a separate copy and link per buyer.

## 5f. Logo, browser icon and the bold look

**Logo:** Layout → **Header** (top) → Edit → Image → upload your logo → choose
- **"Instead of title and description"**: only the logo shows. Best for a wide logo with your name in it
  (PNG with a transparent background, about 440 × 88 px; it shows at most 44 px high, 36 px on phones).
- **"Behind title and description"**: a small square logo shows next to the shop name (about 200 × 200 px).

Save. Remove the image the same way to go back to the text name.

**Which Kreislo file:** Logo Project → `01 Website header logo` → the "88px high" PNG (white letters for
the black header). Browser icon: `03 Favicon` → the "512px" PNG.

**Browser icon (favicon):** Settings → **Favicon** → upload a square image (at least 48 × 48 px, under
100 KB). It shows in the browser tab and in Google search results. The theme also colours the phone's
browser bar black to match the header.

**The bold look (built in):** the theme uses the "Bold type" style: heavier, bigger headings, buttons in capital
letters (SHOP NOW, ADD TO CART), heavier prices and a thicker orange line under the header. Colours and layout
are the same as before. It adapts by itself: in Arabic, Amharic, Tigrinya and Chinese the buttons keep normal
letter spacing so the writing stays correct, and on small phones the big titles shrink to fit. Nothing to set.
If you ever want the lighter look back, ask Claude, or in Edit HTML delete the block that starts with
`Bold type: heavier, bigger headings` (it is at the very end of the style part).

## 5g. Announcement bar

The thin coloured bar above the header, on every page. Edit it in **Layout → Announcement bar** (top of
the page), one message per line, with an optional link after `|`:

```
Free shipping from 50 € | /p/shipping.html
Order easily on WhatsApp or Telegram
New arrivals every week
```

With several lines the messages take turns every 5 seconds; ‹ › let visitors step through them, and ×
hides the bar until they close the browser. One line = one fixed message. Empty gadget = no bar.
Translations: Shop words, e.g. `[de] New arrivals every week: Jede Woche neue Stücke`. Its colour is the
theme's accent colour (Theme → Customise).

## 5h. Trust row above the footer

Four short promises with icons above the footer on every page, plus "We accept" payment badges. Edit it in
**Layout → Trust row** (the gadget just above the footer; its title is not shown on the site), one promise per line:

```
truck | Free shipping from 50 € | Delivered in 2–4 working days | /p/delivery.html
return | 14-day returns | Easy and personal | /p/returns.html
lock | Secure payment | PayPal or bank transfer
chat | Personal service | We answer within a day | /p/contact.html
pay: PayPal, Bank transfer, Cash on delivery
```

`icon | title | small text | link (optional)`. Icons: `truck`, `return`, `lock`, `shield`, `chat`,
`card`, `gift`, `star`, `leaf`, `heart`, `box`, `check`, `clock`, `phone`, `mail`. Three to four promises
look best; on phones they show two per row. Only promise what you really do: change "50 €" if your
`free_shipping_over` is different.

## 5i. Team page (photos, names, phone numbers, social icons)

A page with one card per person: round photo, name, job, a short text, a phone number people can tap to
call, and round buttons for WhatsApp, Telegram, email, Instagram, Facebook, LinkedIn, TikTok, X and YouTube.
The template is `pages/team.html`; create it like the footer pages (section 9) with the short title `team`,
then rename it "Our team". The footer's Customer service list already links to `/p/team.html`.

Each person is one block. Copy a whole block to add someone, delete one to remove them:

```html
<div class="team-member" data-phone="+49 157 0000001" data-email="anna@yourshop.de"
     data-whatsapp="+49 157 0000001" data-instagram="https://www.instagram.com/yourshop">
<img src="PASTE_PHOTO_LINK_1" alt="Anna Becker">
<h3>Anna Becker</h3>
<p class="team-role">Founder &amp; buyer</p>
<p class="team-bio">Picks every piece by hand and checks it before it goes online.</p>
</div>
```

- **Photo:** square, at least 300 × 300 px. Upload it in a draft post, copy its
  `https://blogger.googleusercontent.com/…` address into `src="…"`. Don't publish the draft.
- **Buttons:** only the `data-…` parts you fill in appear. `data-whatsapp` is a number with country code,
  `data-telegram` an @username, the social ones the full `https://` link.
- **Languages:** the template has each job and text twice, with `data-lang="en"` and `data-lang="de"`.
- **Privacy (GDPR):** ask each person in writing before showing their photo, phone number or private
  accounts. A shop phone number or a shared shop email is often the better choice.

## 5j. Homepage sections: What we do, How it works, Customer reviews, Questions & answers, Newsletter

Five new homepage sections, each edited in **Layout** (gadget title = heading). One item per line, parts
separated by `|`. A line starting with `text:` is the intro sentence. Lines starting with `#` are notes and
are not shown. Write each language in its own block, `<div data-lang="en"> … </div>` and
`<div data-lang="de"> … </div>`; visitors see their language (English if their language is missing).

| Section (Layout) | One line = | Example |
|---|---|---|
| **What we do** | `icon | title | text | button text | link` | `warehouse | Fulfilment for sellers | We store, pack and ship … | Request a quote | /p/fulfilment.html` |
| **How it works** | `title | text` (numbered automatically) | `Choose | Find your item in the shop …` |
| **What customers say** | `stars 1–5 | what they said | name, city` | `5 | Fast and friendly. | Amina, Gießen` |
| **Questions & answers** | `question | answer` | `How do I pay? | By bank transfer, PayPal or cash on pickup.` |
| **Stay in the loop** (newsletter) | `text: …` and `button: …` | `button: Subscribe` |

- Icons for "What we do": `tag`, `globe`, `download`, `warehouse`, `truck`, `return`, `lock`, `shield`,
  `chat`, `card`, `gift`, `star`, `leaf`, `heart`, `box`, `check`, `clock`, `phone`, `mail`.
- **Customer reviews stay hidden** until you add a line without `#`. Only use real reviews, and ask the
  customer before quoting them.
- The **FAQ** also tells Google your questions and answers (it can show them in search results).
- The **newsletter** needs `google_sheet` (section 7). Sign-ups land in the **Newsletter** tab. Each
  subscriber gets an email with a "Yes, subscribe me" button (double opt-in, required in Germany); only
  people with Status **Subscribed** may get your newsletter. Every email has an unsubscribe link.
  Send newsletters from Gmail to the Subscribed addresses (BCC), or import them into a newsletter service.

## 5k. Fulfilment page and Shipping to Kenya page (with request forms)

Two page templates: `pages/fulfilment.html` (short title `fulfilment`, then "Fulfilment for sellers") and
`pages/kenya.html` (short title `kenya`, then "Shipping to Kenya"). Create them like the footer pages
(section 9) and replace everything in `[square brackets]`, especially the next shipping date to Kenya,
your prices, insurance and customs details. The menu, the footer and "What we do" already link to them.

Each page has a **request form**. Requests land in the **Requests** tab of your order sheet (Type,
name, email, phone, company, details, Status) and you get an email with a "Reply on WhatsApp" button.
Without `google_sheet` the request opens in WhatsApp instead. Change the questions in the form's
`data-fields`: separate them with `;`, `*` = required, `Question: a / b / c` = a choice list.

```html
<div class="shop-lead" data-kind="quote" data-button="Request a quote"
     data-fields="Name*; Company; Email*; Phone; What do you sell?*; Orders per month: under 50 / 50–200 / over 200; Message"></div>
```

You can put a form like this on any page; `data-kind` is the type shown in the sheet (quote, kenya, …).

## 5l. WhatsApp button and "You may also like"

- **WhatsApp button:** while the "Ask Kreislo" assistant is on (section 5m), WhatsApp is inside its chat
  window. Without the assistant, a round green button sits in the bottom-right corner of every page, using
  the `whatsapp:` number from Shop settings. On a product page the message already names the product and
  its link. To switch the round button off: `whatsapp_button: no` in Shop settings.
- **You may also like:** under each product, up to 4 other products from the same category (the first
  label), with photo and price. It reads your blog feed, so **Settings → Site feed → Full** is needed.

## 5m. "Ask Kreislo" chat assistant (questions and answers you edit in Layout)

A round **Ask Kreislo** button sits in the bottom-right corner of every page. It opens a small chat window
with a greeting and a few suggested questions. Visitors tap one or type their own question; the assistant
finds the closest question in your list and shows your answer. When it has no answer it says so and
offers **Ask on WhatsApp**, with the visitor's question already typed in. A "Chat with a person on
WhatsApp" link is always at the bottom of the window, so this button replaces the round WhatsApp button.

It is **not AI**: it only knows what you write, it costs nothing and sends no visitor data anywhere except
the optional "unanswered questions" list below. Edit it in **Layout → bottom of the page → "Ask
assistant (chat bubble)"**:

```
<div data-lang="en">
name: Ask Kreislo
greeting: Hi! I am the Kreislo helper. Ask me about payment, delivery, shipping to Kenya or fulfilment.
suggest: How do I pay? ; Do you ship to Kenya? ; Where can I pick up? ; How do I order?
use_faq: yes
log_unanswered: yes
Where can I pick up? | Pickup is in Gießen by appointment. Send us a WhatsApp message. | pickup collect address visit
How much does shipping to Kenya cost? | It depends on size and weight … More: /p/kenya.html | price mombasa nairobi freight
</div>
<div data-lang="de">
name: Fragen Sie Kreislo
…
</div>
```

| Line | What it does |
|---|---|
| `name:` | Text on the button and at the top of the chat window |
| `greeting:` | First message when the window opens |
| `suggest:` | Questions shown as buttons, separated by `;` (write them exactly like the questions in your list) |
| `use_faq: yes` | Also answers with everything in **Questions & answers** (section 5j), so you don't type answers twice |
| `log_unanswered: yes` | Questions it could not answer are saved in your order sheet, tab **Questions** (needs `google_sheet`) |
| `question \| answer \| other words` | One question per line. "Other words" are words people might use instead (freight, cost, Mombasa…): they help it find the right answer |

- **Links in answers:** write `/p/kenya.html` or a full `https://…` address in the answer; it becomes a link.
  An email address becomes a mail link.
- **Make it better every week:** open the **Questions** tab, add a line to the assistant for each real
  question people asked, then type "Yes" in "Added to the assistant?".
- **Privacy:** the Questions tab only stores the question, the language and the page, no name or address.
  Add one sentence to your privacy policy, e.g. "Questions typed into the chat assistant that it cannot
  answer are stored anonymously so we can improve our answers." Or switch it off with `log_unanswered: no`.
- **Switch the assistant off:** empty the gadget (the round WhatsApp button comes back).

## 5n. News ticker on the homepage (announcements and figures)

A dark strip under the header on the homepage, with your news scrolling slowly from right to left. The
gadget title (**News**) is the orange label on the left. It stops when someone points at it or taps it,
has a pause button, and stands still for visitors whose phone is set to "reduce motion" (they can swipe it).
Edit it in **Layout → News** (under the header). One item per line:

```
New in: washing machines and fridges, tested and cleaned | /search/label/Appliances
Next container to Mombasa: loading on 15 December | /p/kenya.html
Online retail in Germany: *€XX bn* in 2025 | Source: name of the study, year | https://link-to-the-study
```

- The part after the first `|` that starts with `/` or `https://` is the link (optional).
- Any other part is shown small in brackets as the source, e.g. "(Source: HDE 2025)".
- `*Text between stars*` is highlighted in orange: use it for numbers.
- **Figures:** only use numbers you can show a source for, and say which year they are from. Check them
  every few months.
- Lines starting with `#` are notes and are not shown. An empty gadget hides the ticker.
- German lines go in a `<div data-lang="de"> … </div>` block, like the other homepage sections.

## 5o. Our branches (addresses, phone numbers, WhatsApp, directions)

A homepage section with one card per branch: name, address, phone number, opening hours, and the
buttons **Call**, **WhatsApp** and **Directions** (opens Google Maps at the address). Google also gets the
address and phone number of every branch, which helps you appear in local search and on Google Maps.
Edit it in **Layout → Our branches**. One branch per line, always in this order:

```
text: Visit us, call us or send a WhatsApp message.
Kreislo Gießen – shop and warehouse | Musterstraße 1, 35390 Gießen, Germany | +49 157 0000000 | +49 157 0000000 | Mon–Fri 9:00–18:00
Kreislo Mombasa | Moi Avenue 1, Mombasa, Kenya | +254 700 000000 | +254 700 000000 | Mon–Sat 8:00–17:00 | https://maps.app.goo.gl/… | mombasa@kreislo.de
```

`name | address | phone | WhatsApp number | opening hours | map link (optional) | email (optional)`

- Write phone numbers with the country code (`+49 …`, `+254 …`). Leave a part empty (`| |`) to skip it,
  e.g. a branch without WhatsApp.
- **Map link:** without one, Directions searches Google Maps for the address. For an exact pin, open your
  place in Google Maps → Share → Copy link, and paste it as the 6th part.
- **Replace the example address** (Musterstraße) before you go live: a wrong address on Google is worse
  than none. Only list addresses where customers may come or call.

## 5p. Homepage shop blocks: product rows, campaign band, category tiles, guides, benefit strip, search

The homepage now reads like a shop window: from top to bottom you see the **benefit strip**, the **category tiles**,
the **campaign band** (e.g. Black Friday) and the **product rows**; further down, the **guides** row. Every block
fills itself from your posts and their labels, and **hides itself when it has nothing to show**. Each is a gadget
in Layout; empty the gadget to switch a block off. All of them work in every language of the shop.

**Product rows** (Layout → the gadget in the "rows" section): one row per line, `title | label | filter`:

```
New in |
Kits for a fresh start | Kits
Appliances, tested | Appliances
Under 50 € | | max 50
count: 10
```

- An empty label = your newest products. `sale` = only reduced products (with an old price); `max 50` = only up to 50 €.
- Sold-out products are left out. A row with no products disappears by itself.
- Phones swipe the rows sideways; computers get arrow buttons. "See all" opens the label page.
- Other languages: the same lines inside `<div data-lang="de">…</div>` with translated titles (the labels stay the same).

**Campaign band** (the gadget in the "campaign" section): a big band in your colours with a product row.

```
label: Sale
filter: sale
style: dark            (or accent = Kreislo orange, or light)
until: 2026-11-30      (the band disappears by itself after this day)
title: Black Friday
text: Tested appliances, tools and kits at reduced prices – until 30 November.
button: See all deals | /search/label/Sale
```

- It only shows while products with that label (and filter) exist, so it never promises a sale that isn't there.
- For a sale: give the products an old price (`data-old-price`, see section 4) and the label **Sale**.
- Re-use it all year: "Next container to Kenya" (label Kenya, style accent), "Moving-out sale", "New kits".

**Category tiles** (the first gadget in "Shop by category"): `name | icon or picture link | link`.

```
Appliances | fridge | /search/label/Appliances
Kenya | kenya | /p/kenya.html
```

- Icons: fridge, washer, sofa, tools, shirt, kit, kenya, digital, bike, baby, laptop, sale, warehouse.
- Or a photo: paste a picture link (`https://…`) instead of the icon word; a square photo works best.
- When the tiles are there, the old plain list of labels is hidden. Phones swipe the tiles sideways.

**Guides row** (the gadget "Guides & tips" before the FAQ): posts with the label **Guide** appear as article cards
(picture, title, first lines). Write a few: how shipping to Kenya works, what we test, buying a used washing
machine. They help people trust you and bring visitors from Google. `label:` and `count:` can be changed.

**Benefit strip** under the banner: shows the first four promises of the **trust row** (section 5h), so you edit
them in one place. To switch the strip off, add the line `top_strip: no` to the trust row gadget.

**Search**: the magnifier next to the cart opens a search box under the header; it uses Blogger's own search.

## 6. How orders reach you

| The buyer picks | What happens |
|---|---|
| **Send order on WhatsApp** | WhatsApp opens with the full order typed in; the buyer presses Send |
| **Send order on Telegram** | Telegram can't type a message for the buyer, so the order is **copied** and your Telegram chat opens; the buyer pastes and sends. The thank-you screen shows the order with a "Copy order again" button |
| **Send order by email** | The buyer's email app opens with the order |
| **Place order** (needs the sheet) | Sent straight to your sheet; you and the buyer get an email |

A way only appears at checkout when its line is filled in Shop settings: WhatsApp needs `whatsapp:`,
Telegram needs `telegram:`, email needs `email:`, Place order needs `google_sheet:` (and is off with `place_order: no`).
If Telegram is missing at checkout, `telegram:` is empty. The order way is only **how the order reaches
you**; how the parcel travels is the separate delivery choice above it.

**Other delivery orders.** When the buyer picks "Other delivery" and types a carrier, the order shows
Shipping **To be confirmed** and "Total + shipping", no PayPal button, and the buyer is told not to pay yet.
In the sheet the Delivery cell says `Other: …` and Shipping is empty; your email has a yellow note.
Agree the carrier and price with the buyer, type the price in **Shipping**, correct **Total**, then send
the payment details (Shop → Send payment reminder for the selected order). Reminders refuse these orders
until Shipping has a price.

Then the buyer answers **"How will you pay?"** (your `payment` list). Bank transfer → your bank details
on the thank-you screen and in the buyer's email. PayPal → a blue "Pay now with PayPal (34,80 €)"
button that opens your PayPal.Me with the amount; check in PayPal that the money arrived before you ship.

Each order has a number made of the first product's initials, the date and the time to the second,
e.g. **BRA-261104-153012** ("Bra", 4 Nov 2026, 15:30:12) or **SST-…** for "Sportiva Swing Tee". A second
order with the same number gets **-2** (same phone, same second), and the Google Sheet adds -2, -3 … to any
number it already has, so no two rows share a number. Ask buyers to use it as the payment reference.
Checkout asks for name, phone, email, street, postcode, city and country, the delivery partner (with
price and delivery time), how to order and how to pay, plus an optional note. A cart with only digital
products skips the address and delivery and requires the email.

## 7. Saving every order in a Google Sheet

You can't paste a normal Sheet link into the shop: a sheet can't receive orders by itself. A small
script acts as the sheet's "inbox". **Where is it?** In the kit zip, folder `apps-script`, file `Code.gs`
(Claude also sends it as its own file, already filled in with your blog address and email).

**Paste the whole file, unchanged.** It is about 1,700 lines long. If you only have a short version
(for example one an AI "tidied up"), orders fail with "Sorry, the order could not be sent", because
the part that receives orders (`doPost`) is missing. Set it up once (about 5 minutes):

1. Open **sheets.new** and name the sheet, e.g. "Night Shop orders".
2. **Extensions → Apps Script.** Select everything in the editor (Ctrl+A), delete it, and paste all of `Code.gs`.
   Save (disk icon). You don't need to change anything in the code.
3. Choose **setup** in the function list next to Run, press **Run**, and allow the permissions
   ("Advanced → Go to … (unsafe)" is normal for your own script). You get a test email, and the tabs
   **Settings**, **Recipients**, **Orders**, **Order lines**, **Downloads**, **Requests**, **Newsletter**,
   **Questions**, **Discounts**, **Customers** and **Campaigns** appear.
4. Open the **Settings** tab and fill in **Blog address** (e.g. `https://yourshop.blogspot.com`) and
   **Owner email**. Everything else can stay as it is. The third column explains each line.
5. **Deploy → New deployment** → gear icon → **Web app** → Execute as **Me** → Who has access
   **Anyone** → Deploy. Copy the **Web app URL** (ends in `/exec`).
6. Blogger: Layout → Shop settings → `google_sheet: ` + paste the URL → Save.
7. Place a test order. A new row appears in **Orders** (one row per order) and **Order lines** (one
   row per product). Send one fulfilment request and one newsletter sign-up too: rows appear in
   **Requests** and **Newsletter**.

**Replacing an older script:** paste the new file over everything, Save, run **setup** again (new
columns are added at the end of your tabs and your orders stay; tabs from a completely different script
are renamed "Orders (old …)", nothing is deleted), then **Deploy → Manage deployments →
pencil → Version: New version → Deploy**. Without the new version, the shop keeps talking to the old
script. If your old script had the blog address and email typed into the code, setup copies them into
the Settings tab the first time, so you don't type them again.

### 7a. The Settings tab (nothing to edit in the code)

| Setting | What it does |
|---|---|
| Blog address | Your shop. Needed. |
| Owner email | Where alerts go when the Recipients tab is empty; also the reply address of reminders. |
| Email the buyer | yes/no: buyers get a confirmation for website orders. |
| Email me for chat orders | yes/no: also email WhatsApp/Telegram/email/PayPal orders. |
| Telegram bot token / chat id | Optional instant alerts (see below). |
| Test mode: send every email to | While an address is here, **every** email (buyers, alerts, reports) goes there instead, with the real recipient in the subject. Use it while you test; clear it to go live. |
| Daily report time / Weekly report day and time | When the reports are sent. `off` switches one off. Run **setup** again after changing. |
| Time zone | e.g. `Europe/Berlin` or `Africa/Nairobi`. |
| Payment reminder after (days) | Unpaid bank-transfer or PayPal orders older than this appear in the daily report. |
| Email colours | Header and button colours of the emails. |
| Regular customer from (orders) / Inactive customer after (days) | Stages in the Customers tab (default 4 orders, 180 days). |
| Tagline, Logo link | Top of every email: a short line under the shop name, or your logo picture (an `https://` link) instead of the name. |
| Support email, Phone (email footer), Business address | Bottom of every email. Replies to newsletters go to the Support email. |
| Impressum / Privacy / Returns / Contact page | Links at the bottom of every email. `/p/impressum.html` is enough (the blog address is added). |
| Company name, Managing director, Commercial register, VAT ID | The small legal line at the bottom of every email. Blank = not shown. |
| Email notice (very bottom) | Optional small print, e.g. a confidentiality note. |
| Instagram, TikTok, Facebook, YouTube, LinkedIn, X, Pinterest, WhatsApp, Telegram link | Buttons at the bottom of every email. Full `https://` links only (WhatsApp: `https://wa.me/49157…`). |

### 7b. The Recipients tab (who gets what)

One row per person: email, name, then yes/no for **Active**, **New orders**, **New requests**, **Daily
report**, **Weekly report**. Set Active to `no` when someone leaves. If the tab is empty, everything goes
to the Owner email.

### 7c. What the sheet does for you now

- **Returning customers:** the **Customer** column says "New customer" or "3rd order · last KR-…"
  (same email or phone as an earlier order). The order alert shows it too.
- **Status dropdown:** New, Paid, Packed, Shipped, Delivered, Cancelled, Refunded (other texts still allowed).
- **Payment reminder:** click an unpaid order → menu **Shop → Send payment reminder**. The buyer gets a
  friendly email with the items, amount, bank details or PayPal link and the order number as reference;
  the **Reminder sent** column shows the date. Never sent twice by accident: it's a click, not automatic.
- **Daily report** (default 07:00): yesterday's orders and revenue, orders started on WhatsApp/Telegram
  that you should check, unpaid orders older than the reminder days, new requests, newsletter sign-ups,
  chat questions without an answer.
- **Weekly report** (default Monday 08:00): revenue and orders against the week before, average order,
  returning customers, top products, revenue by country, how people ordered, shop language, payment
  methods, requests, newsletter growth. Both can be sent any time from the **Shop** menu.

What you get: every order, whichever way the buyer ordered. WhatsApp/Telegram/email/PayPal orders get
the status "Sent via WhatsApp – check the chat", so you can see who started an order but didn't send
it. Prices in the sheet are re-checked against your posts (an edited cart can't change them).
Shipping, currency and bank details are read from your Shop settings, so you only change them in one
place. Change the **Status** column by hand (Paid, Shipped…).

**Telegram alert for every order (optional):** in Telegram, open **@BotFather** → `/newbot` → copy the
token into Settings → **Telegram bot token**. Send your new bot any message, run **telegramFindChatId**
in the script editor, copy the number from the log into **Telegram chat id**. No redeploy needed for
Settings changes.

**After changing the script:** Deploy → **Manage deployments** → pencil → Version: **New version** →
Deploy. The link stays the same.

### 7d. Discount codes

1. Open the **Discounts** tab. One row per code:

| Code | Type | Value | Minimum order | Valid until | Max uses | Used | Once per customer | Active | Note |
|---|---|---|---|---|---|---|---|---|---|
| WELCOME10 | Percent | 10 | | | | 0 | yes | yes | 10 % for new customers |
| SUMMER5 | Amount | 5 | 30 | 31.08.2026 | 100 | 0 | | yes | 5 € off from 30 € |
| FREESHIP | Free shipping | | 50 | | | 0 | | yes | |

   Codes use letters, numbers, `-` and `_`; buyers can type them in small letters. **Minimum order** is the
   products total. **Used** is counted by the script. **Once per customer** checks the email and phone of
   earlier orders. **Active** `no` pauses a code (blank counts as yes). The example row WELCOME10 starts
   with Active `no`: write `yes` to use it.
2. Blogger → Shop settings → add `discount_codes: yes` → Save.
3. Checkout now has a **Discount code** field with **Apply**. The sheet answers "applied", "not valid",
   "expired", "used up" or "valid from 30,00 €"; the summary shows "Discount (SUMMER5) −5,00 €".
   The code goes into the WhatsApp/Telegram/email text, the PayPal cart and the emails.
4. **Safe:** when the order arrives, the sheet checks the code again and works out the discount itself.
   A made-up or edited code changes nothing. A website order with a code that is no longer valid is
   refused with the reason; a chat order is saved at full price with "CODE (refused: …)" in **Discount
   code**, and your email has a yellow note so you can tell the buyer the right amount.
5. Columns **Discount code** and **Discount** in Orders; the weekly report lists how often each code was used.
   "Free shipping from" (`free_shipping_over`) counts the total after the discount.

### 7e. Customers tab and follow-ups

The **Customers** tab is your customer list (CRM). It is rebuilt every morning before the daily report,
when you run setup, and from **Shop → Update the Customers tab**. One row per person: orders, requests and
newsletter sign-ups with the same email, or the same phone number written differently, are joined.

- **Stage** (automatic): **New** (1 order), **Returning** (2–3), **Regular** (from 4, see Settings),
  **Inactive** (no order for 180 days: a good list for a "we miss you" code), **Lead** (asked or started a
  chat order, nothing paid yet), **Subscriber** (newsletter only).
- **Orders** and **Total spent** count website orders and chat orders whose Status you changed (e.g. to
  Paid). Cancelled and refunded orders don't count.
- **Tags, Notes, Next contact** are yours and are kept every time, as is the Customer ID (C-0001 …).
  A row you type yourself (someone you met at a market) stays as it is.
- **Next contact:** type a date. From that day the customer appears in the daily report under
  **Follow-ups due** with phone, email, notes and "2 days late". Done? Clear or move the date.

### 7f. Newsletter campaigns

1. Settings: fill **Business address** (newsletters need your postal address by law) and **Support email**
   (replies go there).
2. **Campaigns** tab, one row per email: **Campaign** (a name for you), **Subject**, **Message** (plain
   text; a blank line starts a new paragraph), optional **Button text** and **Button link** (`https://…`
   or `/p/…`), **Language** (blank = everyone; `de` = only German sign-ups).
3. Click the row → **Shop → Send a test of the selected campaign to me**. Check it on your phone.
4. **Shop → Send the selected campaign to subscribers.** A window says how many confirmed subscribers get
   it and whether the daily email limit allows all today. Press Yes.
5. Only **Subscribed** (confirmed) addresses get it, each once. Every email has its own **Unsubscribe**
   link. The Newsletter tab notes the last campaign per person. **Status** shows Sent, or "Paused: 120 left,
   continues tomorrow by itself" when Google's daily limit (about 100 emails a day on a free Gmail account)
   is reached: the rest goes out automatically. Test mode blocks sending to subscribers.

### 7g. Email header and footer: social media, contact, legal line

The **Settings** tab now has rows for what customers see around every
email (order confirmations, download links, reminders, newsletters, reports):

- **Top:** Tagline, or your Logo (picture link) instead of the shop name.
- **Bottom:** buttons for Instagram, TikTok, Facebook, YouTube, LinkedIn, X, Pinterest, WhatsApp and
  Telegram; links to Contact, Returns, Privacy and Impressum; Support email and phone; the legal line
  (company, managing director, register, VAT ID); © and your address; optional small print.

Only filled rows are shown. Emails use small text buttons, because Gmail and Outlook block SVG icons.

**On the website:** Layout → footer gadget **Follow us** (HTML). Put your real profile links there, one
per line, for example:

```html
<ul>
<li><a href="https://www.instagram.com/yourshop">Instagram</a></li>
<li><a href="https://www.tiktok.com/@yourshop">TikTok</a></li>
<li><a href="https://www.facebook.com/yourshop">Facebook</a></li>
<li><a href="https://www.youtube.com/@yourshop">YouTube</a></li>
</ul>
```

Each link to Instagram, TikTok, Facebook, YouTube, LinkedIn, X, Pinterest, WhatsApp (`wa.me`) or Telegram
(`t.me`) gets its SVG icon in front of the name and opens in a new tab. Other links stay plain text. Keep
a copy: a theme upload resets the gadget to the empty profile links.

## 8. Reviews

Reviews are Blogger comments under each product. A comment that starts with `5/5`, `Rating: 4`,
`4 stars` (or typed stars like `★★★★★`) shows SVG stars; the typed rating itself is removed from the text. The average appears above the reviews and next to the price,
and Google can show it in search results. Set **Settings → Comments → Who can comment → Anyone** so
buyers don't need a Google account. Moderate comments in **Comments** in Blogger.

## 9. Footer pages (Shipping, Delivery partners, Returns, Contact, Impressum, Privacy)

The footer already links to `/p/shipping.html`, `/p/delivery.html`, `/p/team.html`, `/p/fulfilment.html`,
`/p/kenya.html`, `/p/returns.html`, `/p/contact.html`, `/p/impressum.html` and `/p/privacy.html`; the menu
links to Kenya and Fulfilment. Create each page once:

1. **Pages → New page.**
2. Title: the **short name first**: `shipping` (then `delivery`, `team`, `fulfilment`, `kenya`, `returns`,
   `contact`, `impressum`, `privacy`). The file to paste has the same name, e.g. `pages/kenya.html`.
   Blogger makes the page address from the first title.
3. HTML view → paste the matching file from `pages/` → replace everything in `[square brackets]`.
4. **Publish.** Then change the title to the nice name ("Shipping & delivery", "Returns (Widerruf)" …)
   and **Update**. The address stays the same.

The Impressum, Widerruf and Privacy templates are **starting points, not legal advice**. Check them with
a generator such as e-recht24.de or a lawyer, especially the new 2026 EU rule for an online
"withdraw from contract" function. If you sell privately (not as a business), ask whether you need an
Impressum and Widerruf at all.

## 10. Troubleshooting

| Problem | Fix |
|---|---|
| Checkout says "Online ordering is not available yet" | Shop settings has no `whatsapp`, `telegram`, `email`, `paypal` or `google_sheet` value |
| "Sorry, the order could not be sent" (Place order) | The script in the sheet is incomplete or the newest version isn't deployed: section 7, "Replacing an older script". If the message shows a reason in brackets (e.g. "Product not found"), see the next rows |
| Telegram missing at checkout ("How do you want to order?") | Shop settings → `telegram: @yourname` (your Telegram username). It is empty in a freshly uploaded theme. Then checkout shows "Send order on Telegram" and product pages "Ask on Telegram" |
| Only one delivery choice (e.g. only DHL International) | That country has only one line in Layout → Delivery options (Switzerland and Austria: DHL International). Add more lines with that country in the 5th part; Other delivery is always offered as well |
| "Ask on WhatsApp" / "Ask on Telegram" missing on product pages | Your `whatsapp:`/`telegram:` lines are empty (a theme upload resets Shop settings). Paste them back into Shop settings, or keep `whatsapp:`/`telegram:` lines in the "Talk to us" gadget: the buttons use those too |
| A delivery option doesn't appear at checkout | Its country (5th part) isn't spelled like the `ship_to` country, or the parcel is heavier than its last weight step |
| The announcement bar is gone for me | You pressed × : it stays hidden until the browser is closed. Other visitors still see it |
| Logo is missing in the header | Layout → Header → the image must be set to "Instead of title" or "Behind title"; very wide logos are scaled down to fit |
| "What customers say" shows lines starting with # | Fixed in this version: a section without real reviews now stays hidden. Add real reviews as lines without # (`5 \| what they said \| name, city`) and the cards appear. The preview showed demo reviews marked [demo] only for testing |
| Text in a form box is white or invisible | Fixed in this version: form boxes always use dark text on white |
| A translated word looks wrong (any language) | Change it in the gadget (homepage texts) or in Shop words (`[zh] English text: your word`) |
| A homepage section is missing | "What customers say" stays hidden until it has a line without `#`. The newsletter is hidden without `google_sheet` |
| "Stay in the loop" (newsletter) is gone, or sign-ups open an email instead of "Please confirm" | The `google_sheet:` line is missing in Shop settings, usually because a theme upload reset it. Paste it back (section 7). Without it, the newsletter box still shows, but each sign-up comes to you as an email (or WhatsApp) instead of landing in the Newsletter tab with double opt-in |
| Request form or newsletter says "Something went wrong" | The newest Code.gs isn't deployed: paste it, run setup, Deploy → Manage deployments → New version |
| Menu on the phone seems to freeze, or opens nowhere | Fixed in this version: upload the new theme (Theme → ⋮ → Restore). The menu now opens under the header wherever you are on the page |
| A product row, the campaign band or the guides row is missing | They hide when nothing matches: check the label is spelled exactly like in your posts (capital letters count), the campaign's `until` date, and that sale products have an old price |
| No "Discount code" field at checkout | Shop settings needs `discount_codes: yes` **and** `google_sheet:` |
| Every discount code says "not valid" | The Discounts tab is missing (run **setup**), the code has a typo or a space, or the new Code.gs isn't deployed (New version) |
| "please tick the box about the right of withdrawal" | The buyer has a digital product in the cart and didn't tick the waiver box; or the theme is old while Code.gs is new: upload the new theme |
| A campaign says "Paused … continues tomorrow" | Google's daily email limit is reached; the rest is sent automatically. Nothing to do |
| No social buttons in the emails | Fill the Instagram/TikTok/… rows in the Settings tab with full `https://` links |
| No icons next to Instagram/TikTok in the website footer | The Follow us links still point to `#` or to the bare site; use your full profile link |
| No daily or weekly report arrives | Settings → report time not `off`, then run **setup** once (it makes the triggers); check the Recipients tab has a `yes` under Daily/Weekly report |
| Customers get emails while I'm testing | Settings → **Test mode: send every email to** = your address. Clear it before you go live |
| The returning-customer column is empty for old orders | It is filled from now on; old rows stay as they are |
| Newsletter confirm link says "not valid" | The link was already used, or the row was deleted in the Newsletter tab |
| No "Ask Kreislo" button | The assistant gadget (Layout, bottom) is empty or was reset by a theme upload: paste your saved text back |
| The assistant gives the wrong answer | Add "other words" to the right question (3rd part), or make the question more specific. Test again with the same words |
| Nothing arrives in the **Questions** tab | `log_unanswered: yes` and `google_sheet` are needed; paste the newest Code.gs, run **setup** once, then Deploy → Manage deployments → New version |
| The ticker doesn't move | Your phone or computer is set to "reduce motion" (then it stands still on purpose), or you pressed pause |
| "You may also like" doesn't appear | The product has no category label, there are no other products in it, or the blog feed isn't set to Full |
| "Missing link: …" in Downloads sent | Paste the Drive link into the Downloads tab, then set Status to Paid again |
| Download email not sent when setting Paid | Run **setup** once after pasting the new Code.gs (it creates the trigger), and type exactly `Paid` |
| PayPal shows "Things don't appear to be working" | You entered a PayPal email: use your PayPal.Me name in `paypal:` instead |
| A word appears in English in another language | A line in **Shop words** overrides it (e.g. `Add to cart: Add to cart`). Delete that line |
| "Search This Blog", "Blog Archive", "Report Abuse", "Home" boxes appear on product pages | Gadgets from your old Blogger theme that Blogger moved into the new sidebar. Layout → sidebar → open each → Remove (keep any you want) |
| Reviews or the sidebar stretch across the whole screen, "0 comments" not turned into Reviews | The product post has an extra `</div>`. The theme now repairs the page, but open the post in HTML view and remove the stray `</div>` |
| A product shows no price | The product block is missing, or not at the very top, or `data-price` has a typo. Check in HTML view |
| Sheet gets nothing | `google_sheet` link must end in `/exec`; deployment access must be **Anyone**; after code changes deploy a **New version** |
| Sheet says "Product not found" | Blog feed must be **Full**, and the blog must be public |
| Settings gone after updating the theme | Paste the copy you saved in step 2 of section 2 |
| The shop name is cut off on a small phone, or the page scrolls sideways | Fixed in this version: on phones the language menu becomes a short badge (EN ▾, tap it to choose), titles and spacing shrink smoothly with the screen, and big monitors show the page slightly larger. A very long shop name still ends in … on 320 px phones: use a shorter name or a logo image |
| Phones show a plain Blogger look, or the shop hangs on a phone | Theme → ▾ → Mobile settings → **Desktop** ("Mobile" gives phones Blogger's own simple theme without the shop) |
| "Could not restore theme" | Use Edit HTML (section 2, step 3) and send Claude a screenshot of the message |

## 11. How we make changes together

1. Tell Claude what you want, with screenshots from your phone if something looks wrong.
2. Claude changes `src/`, rebuilds `theme-night-shop.xml`, runs two automatic checks, tests desktop
   and phone in a browser, updates this guide, and sends you the new file.
3. You follow section 2 (backup → copy settings → upload → paste settings → check).
4. Tell Claude what you saw. Anything Blogger complains about gets fixed from the exact error message.

Keep the newest `theme-night-shop.xml` and your backup files. To undo an update, restore the backup.

## 12. Ideas for next steps

- **Stock that updates itself:** the sheet lowers `data-stock` when an order is marked Paid (needs the Blogger API).
- **Order status page:** buyers enter their order number and see "Paid / Shipped".
- **Google Shopping:** a product feed from the sheet for free listings in Google Merchant Center.
- **Filters** on category pages: price range, size, in stock only.
- **Wishlist** and **recently viewed** products.
- **"New" badge** for products from the last 14 days.
- **Parcel labels:** a button in the sheet that creates a DHL label from the order row.
- **One download link per buyer** (copies made automatically in Drive) for valuable files.
