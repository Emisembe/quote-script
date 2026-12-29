# EFIC Blogger theme

The theme for eficc.blogspot.com, rebranded to the EFIC Brand Colour Guide v1.0.

| File | What it is |
| --- | --- |
| `theme-eficc.xml` | **The file to upload to Blogger.** Generated, so don't edit it by hand. |
| `original/theme-eficc-backup.xml` | The blog's own backup, the theme Blogger already accepts. |
| `live/theme-live.xml` | **The newest backup of the theme running on the blog.** Everything set in Layout (menu, gadget text, numbers, gadgets you added) is copied from it into `theme-eficc.xml`, so an upload never undoes Layout work. Replace it with a fresh backup before each change. |
| `src/brand.css` | The EFIC brand layer (colours, type, layout polish). |
| `scripts/build.py` | Applies the brand layer and the fixes to the backup, then writes `theme-eficc.xml`. |
| `scripts/check.py` | Pre-upload audit. Everything must be proven by the original theme. |
| `reference/proven.json` | What the original theme proves Blogger accepts, plus two documented exceptions. |
| `scripts/preview.py` | Writes `preview/home.html` and `preview/post.html` for browser testing. |
| `tests/` | Browser tests (Playwright): `full.js` menus and sharing, `langtest.js` languages and office cards, `slidetest.js` slideshow, `featuretest.js` Technology tile, message & video, newsletter, certifications, `statstest.js` numbers band, `contacttest.js` contact form prospect number, `cardtest.js` post cards (pictures, videos playing in the card), `booktest.js` booking button and menu link, `carryovertest.py` your Layout content is kept. |

```bash
python3 scripts/build.py && python3 scripts/check.py theme-eficc.xml && python3 scripts/preview.py
node tests/full.js && node tests/langtest.js && node tests/slidetest.js && node tests/featuretest.js && node tests/statstest.js && node tests/contacttest.js && node tests/cardtest.js && node tests/booktest.js && python3 tests/carryovertest.py
```

**Before every theme change:** in Blogger, **Theme → ▾ → Backup → Download**, and save that file as `live/theme-live.xml`. The build then starts from what is live, Layout included. It prints how many gadgets it kept and added. A gadget you deleted in Layout but which is still in the theme comes back after an upload: delete it again, or tell whoever builds the theme so it is removed here too.

## Install

1. **Theme → ▾ → Backup**, to keep a copy of the current theme.
2. **Theme → ▾ → Restore → Upload** `theme-eficc.xml`. If it only says *"Could not restore theme"*, use **Theme → ▾ → Edit HTML**, paste the whole file and save; that screen names the exact problem.
3. **Theme → ▾ → Mobile settings → Desktop**, so phones get this responsive theme.
4. Check: homepage, a post, a label page, a search, a missing page (404), the phone menu, and the contact form.

## What changed

**Brand**
- Navy `#14213D`, Gold `#E7B165` and Deep Navy `#0F1A30` replace the template's sky blue, green and red. Alert Red is gone, because the guide reserves it for LIVE broadcasts.
- Montserrat for headings, menus and buttons. Body copy uses Calibri, with Arial as fallback.
- Only approved colour pairings are used. Gold is never used for text on white, and white text never sits on gold. Hover colours that broke this rule now use navy.
- The hero has a navy overlay, a gold divider, and gold "Get in Touch" and outline "Our Expertise" buttons.
- Post, page and 404 headers are a compact navy bar.
- Section titles have gold rules. Expertise tiles are cards. The process rings and the post-card edge are gold, and sidebar titles use the guide's gold left edge.

**Sharing, social links and footer logo**
- Posts have WhatsApp (now on desktop too), Telegram and Print share buttons. Print gives a clean, EFIC-headed article: no menu, sidebar, comments or footer, and each link's address is printed after it.
- **Social icons:** in **Layout → Footer Social Widget** (or **Top Social Widget**) → *Edit* → *Add new link*. The **Link name** chooses the icon, capitals don't matter, and any other name gets a link icon. Links left as `#` stay hidden.
  - **Brand icons:** facebook, twitter, x, linkedin, instagram, youtube, tiktok, whatsapp, telegram, pinterest, github, medium, reddit, snapchat, spotify, twitch, vimeo, flickr, slack, wechat, xing, quora, google, tumblr, behance, dribbble, soundcloud, skype, rss.
  - **Other icons:** email, website, phone, podcast.
- **Footer logo:** **Layout → Footer Logo → HTML/JavaScript → Edit**. Change the image link, or delete the gadget and use *Add a Gadget* in the same spot.

**One menu bar**
- The homepage-only second menu, with its fixed links and logo, is gone. One bar stays fixed at the top of every page: the logo on the left, then the **Main Menu** gadget with its dropdowns, then the language switcher.
  - The bar is see-through over the homepage photo, and solid navy once you scroll or when the homepage has a slideshow.
  - Below 1180px wide, and whenever the menu items no longer fit on one row (for example after you add more in Layout), it switches to a hamburger button on the right instead of wrapping onto two rows.
- **Logo:** **Layout → Menu Logo → HTML/JavaScript → Edit**, then change the image link. You can also delete the gadget and use *Add a Gadget* in the same spot.
- **Menu links:** **Layout → Main Menu → Edit**. Start a name with `_` to put it in the dropdown under the item above it. To jump to a homepage section, use links like `/#section-2` (Expertise), `/#section-3` (Process), `/#main-wrapper` (Work & Insights), `/#section-5` (Videos) or `/#section-6` (Contact).

**Languages: English, Kiswahili, Deutsch, Français, العربية**
- The switcher is in the menu bar on every page. Visitors pick a language and the whole page is translated, posts included, by Google's website translation.
- The choice is remembered as visitors move around the blog. Choosing **English** brings back the original text.
- Google's script loads only for visitors who pick another language, so English pages stay fast.
- Arabic reads right-to-left in a matching Arabic font (Cairo).
- The company name, logo, addresses, phone numbers and emails are never translated.
- If Google's in-page translation ever stops working, the switcher opens the same page through Google Translate (`…translate.goog`) instead.
- Translation is automatic, so it is good for understanding but not certified. For key pages (services, contact) you can also write your own versions as separate pages and link them from the menu.
- To change the languages, edit `LANGS` and the `<option>` list in `scripts/build.py`, then rebuild.

**Office contacts (head office and branches)**
- **Layout → Office Contacts**: one gadget per office, shown as cards in the homepage contact section.
- **To add a branch:**
  1. Click *Add a Gadget*, then **Text** (or **HTML/JavaScript**).
  2. In the title, enter the office name (e.g. *Mombasa Branch*).
  3. In the content, type one detail per line. For example:
     ```
     Moi Avenue, Mombasa, Kenya
     mombasa@efic.co.ke
     Tel: +254 700 000 000
     WhatsApp: +254 711 000 000
     Mon-Fri 8:00-17:00
     ```
- **What the theme adds for you:**
  - The right icon on each line.
  - Click-to-email and click-to-call links, a WhatsApp link (start the number with `+` and the country code), and a *Get directions* link to Google Maps for the address.
- **Order and editing:** drag the gadgets to change the order. The first gadget, *Head Office*, holds the details that used to be in the theme code; edit it the same way.
- A gadget that contains an image, map or table is shown exactly as you typed it.

**Slideshow below the menu (homepage)**
- **Layout → Slideshow (homepage, below the menu)**: one gadget per slide. Gadget order is slide order.
- **Kinds of slide:**
  - **Photo:** *Add a Gadget* → **Image**. Upload the photo; the title becomes the headline, the caption the text under it, and the optional link makes the slide clickable. Landscape photos at least 1600 px wide look best; the theme asks Blogger for a 1920 px copy.
  - **YouTube video:** *Add a Gadget* → **HTML/JavaScript** (or **Text**). Paste the video link (`youtube.com/watch?v=…`, `youtu.be/…` or `/shorts/…`); the title becomes the headline.
  - **Text only:** a Text gadget with a title and a short line becomes a navy announcement slide.
- **Videos:** they show their YouTube picture with a gold play button. They only load when someone presses play, so the page stays fast. While a video plays, the slideshow waits.
- **Moving between slides:**
  - It moves on every 6 seconds and stops while the mouse is over it.
  - Visitors can use the arrows, dots, keyboard arrows, swipe on phones, or the pause button.
  - Visitors who turn off motion on their device get no automatic movement.
- **Size:** 16:9 on computers and tablets, 4:3 on phones.
- **Placement:** homepage only. With slides, the page goes: solid navy menu bar → slideshow → a compact band with the company name, tagline and buttons. With no slide gadgets, the homepage looks exactly as before.

**Areas of Expertise: Technology**
- A seventh tile, *Technology* (digital tools, data and automation), links to Our Services like the others. With seven tiles, the last row is centred.
- To change its wording, edit the `Seventh` tile in `scripts/build.py` and rebuild.

**Numbers band (homepage, under Areas of Expertise)**
- A navy band with big white numbers and gold labels, for example **1,165** *Projects Executed*. The numbers are still (no counting animation).
- **All figures are in one gadget.** Go to **Layout → Numbers band (homepage) → Key figures → Edit**. Each figure is one line: **number | label | link**.
  ```
  1,165 | Projects Executed
  286+ | Global Presence
  2,568 | Happy Clients | /p/our-clients.html
  185+ | Recognitions | https://www.linkedin.com/company/efic-consultancy-ltd/
  ```
  - **The number** is typed exactly as it should look (`1,165`, `286+`, `98%`, `24/7`).
  - **The link is optional.** With one, the whole figure is clickable: a page on your blog (`/p/...`) opens in the same tab, and another website opens in a new tab.
  - **Add or remove a figure** by adding or deleting a line. **Change the order** by moving lines.
  - Lines starting with `#` are notes for you and never show.
- **It ships without numbers.** Each line says `[number]`, so no made-up figures appear on your site. A figure only shows once its number is typed in, and the band stays hidden until at least one is. Use real figures you can back up.
- **One gadget per figure also works,** if you prefer dragging gadgets around. Use **Add a Gadget → HTML/JavaScript**, with the Title as the label and the Content as the number (optionally plus a link).
- **Layout:** 4 figures sit in one row on computers. On tablets and phones they show 2 per row. With 5 or 6 figures, they show 3 per row on computers.
- **Order:** on the homepage it goes Areas of Expertise → Numbers band → Message & Video.

**Our Work & Insights: pictures and videos on the post cards**
- **What each card shows:**
  - **Video:** if a post has a video (a YouTube video, a video uploaded in Blogger, or a YouTube link), the card shows the video's picture with a gold play button. Press it and the video plays **inside the card**, without opening the post. A × button or the Esc key closes it, and starting another video stops the first one.
  - **Picture:** otherwise, the card shows the post's first picture, filling the card. Blogger pictures are loaded at card size, so they are sharp but not heavy.
  - **Neither:** a clean navy card with a faint EFIC behind the title, instead of a broken image.
- **Fixed:** the broken picture with its text above an empty card. The 2016 template turned the "no picture" placeholder into the address `undefined`. The theme now leaves it alone, and the card script replaces it.
- **Clicking the title or the card** still opens the post.
- **Where the picture comes from:** the script reads each post from the blog feed. If your feed is set to short (**Settings → Site feed**), it reads the post page instead, so it works either way.
- **Cards added by Learn More** are handled the same way.

**Booking page: "Book an appointment"**
- The page itself and its Google Sheet are a separate project: see `../booking/README.md`.
- **Contact section:** a gold **Book an appointment** button under "Get in Touch" links to `/p/booking.html`. Make that page first (title it *Booking*, publish, then rename it), so the button never leads nowhere.
- **Menu:** add the link in **Layout → Main Menu → Edit** as `_Book an appointment` with the link `/p/booking.html`, right under **Contact**. It shows in gold in the Contact dropdown and in the phone menu. Your main row is full: an 8th main item would switch big screens to the hamburger menu. A main item linking to `/p/booking…` (for example *Book now*, if you remove another item) is shown as a gold button.

**Contact form: a prospect number for every message**
- Every message sent through the contact form gets a number, for example **P-JD-20261029-143522**:
  - `P` for prospect
  - the sender's initials (`WEB` if they gave no name)
  - the date and time the visitor pressed Send
- **In your email:** the number is the first line of the message Blogger sends you (`Prospect no.: P-JD-20261029-143522`). To find a conversation later, search your inbox for the number.
- **For the visitor:** under "Message sent." they see *Your reference: P-JD-20261029-143522. Please quote it when you contact us.*
- **If sending fails** and they press Send again, the message keeps the same number and never gets a second one.
- **Limits:**
  - Blogger's contact form only emails you, and can't store anything or count. So the numbers are unique but not running numbers (P-0001, P-0002). They also aren't collected in a list for you.
  - For running numbers and a prospect register, the form can send each message to a Google Sheet as well, through Google Apps Script. That's a separate small project.
  - The email subject is set by Blogger and can't include the number.
- **Check it once live:** send yourself a test message and look for the number in the email.

**Message & Video (homepage, under Areas of Expertise)**
- **Layout → Message & Video (homepage)**. Two gadgets:
  - **Who we are** (text): the gadget title is the small heading. In the content, the first line is the big headline, the next lines are paragraphs, and an optional line starting with `—` (for example `— Jane Doe, Managing Director`) is the name under the message. To add a signature, put a signature image at the end. In a Text gadget, use the image button; in HTML, add `<img src="...">`.
  - **EFIC in action** (video card): the gadget title is the big text on the picture. The first content line is the small line above it. A YouTube link gives a gold **Play video** button, and the video opens in a pop-up (it only loads when pressed). The picture is the video's own thumbnail, unless you add a photo.
- **Other card types:** you can replace the video card with an **Image** gadget (photo, caption, link). It then shows a **Learn more** button to the link.
- **Layout:** side by side on computers, stacked on phones. Delete both gadgets to remove the block.
- **Please edit the wording.** The text and the video (`2bjBiOVQrUs`, one of your own videos from the Videos section) are starting points.

**Track your order (Get in Touch section)**
- Under **Book an appointment**: "Already a client? Track your order", navy with a gold underline, to `/p/track.html` (the tracking page from `order-tracking/efic-tracking-page.html`).
- For the menu, add it in **Layout → Main Menu** like any link: `Track your order` → `/p/track.html` (or as a dropdown item under Contact: `_Track your order`).

**Newsletter sign-up (every page, above the footer)**
- **Layout → Newsletter sign-up**. In the gadget, the title is the heading and the text is the invitation. Then add one line with the address that receives sign-ups (`askeficc@gmail.com`; never shown on the page).
- Visitors enter their email and tick the consent box ("I agree to receive emails from Efic Consultancy Ltd. I can unsubscribe at any time.").
- **Without a list:** each sign-up opens the visitor's email app with a request addressed to you.
- **Best for EFIC: your Client Leads CRM.** Add one more line with the CRM's web app link (Apps Script → Deploy → Manage deployments → Web app URL, ends with `/exec`). Each sign-up then lands on the CRM's **Contacts** tab: group **Newsletter**, OK to Email **Yes**, the date and the consent in Notes, language from the menu bar. Same address twice is saved once; an existing contact is updated, not copied. Send newsletters with **EFIC Outreach → Send Batch Email** (tick the Newsletter group); the Unsubscribe link in every newsletter keeps working. The link is never shown on the page.
- **Or another free list.** Add one more line with a form address from one of these:
  - **Google Forms** (simplest; sign-ups land in a Google Sheet):
    1. Create a form with one short-answer question "Email".
    2. ⋮ → **Get pre-filled link**, type `x` in the answer, then **Get link**.
    3. Copy the link, change `viewform` to `formResponse`, and delete everything after `entry.<number>`.
    4. The result looks like `https://docs.google.com/forms/d/e/…/formResponse?entry.123456`.
  - **Mailchimp:** Audience → Signup forms → Embedded form. Copy the `action="…"` address (`…list-manage.com/subscribe/post?u=…&id=…`).
  - **MailerLite:** Forms → embedded form → HTML code. Copy the `action` address (`https://assets.mailerlite.com/jsonp/…/subscribe`).
  - **Brevo:** Forms → share → HTML code. Copy the `action` address (`https://….sibforms.com/serve/…`).
- With a service, a confirmation page opens in a new tab and the band says "Please check your inbox to confirm". Mailchimp, MailerLite and Brevo then send a confirmation email (double opt-in). That is the expected standard in Germany and the EU, and how you prove consent. Google Forms sends no confirmation, so for EU subscribers prefer one of the mailing services.
- Spam bots are filtered by a hidden field.

**Certifications & Memberships (footer)**
- **Layout → Certifications & Memberships (footer)**: one **Image** gadget per badge (upload the logo; the caption shows under it; the link opens in a new tab, for example the certificate or the member directory). A Text gadget with just words, for example *Member of …*, shows as an outlined text badge.
- Badges sit on white tiles between the social icons and the copyright line, and wrap on phones. The section ships empty: add only certifications and memberships EFIC actually holds (ISO and other marks have usage rules).

**Footer icons on phones**
- The social icons were in a fixed 392 px row, so on 320–390 px phones the last icon was cut off. They now wrap onto a second centred row.

**Fixes inherited from the 2017 template**
- Pinch-to-zoom works again (`maximum-scale=1` removed).
- Placeholder meta removed (`YOUR DESCRIPTION HERE`, `@username`, `YOUR-LOGO-IMAGE.png`). Each post now gets its own `og:url`, title and image, and pages without an image fall back to the logo.
- All `http://` fonts, images and share links are now `https://`. Font Awesome loads from cdnjs.
- Homepage sections also show for visitors arriving from Facebook (`?fbclid=`) or `?m=1` links.
- The contact form gadget is no longer inside a `<b:if>`, so it can't vanish from Layout.
- Post titles on the cards show all the time, so they're readable on phones (they used to appear only on hover).
- `document.write` (footer year), the scroll-hijacking SmoothScroll script and the `hentry` Search Console errors are gone. Embeds load lazily.

## Exceptions the audit accepts (see `reference/proven.json`)
- **jQuery** stays. The menu builder, mobile menu, one-page nav, related posts and "load more" depend on it.
- **eficc.blogspot.com links** are the blog's own pages.
