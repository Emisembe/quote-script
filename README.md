# River Musa: a Blogger theme

A full-width, responsive Blogger theme for **The River Musa Show**. It works on any Blogger blog: nothing is tied to one blog address, and all text and links are edited in Blogger's **Layout** screen.

- Sticky header with logo, menu and a call-to-action button. On phones the menu folds into a hamburger.
- Full-screen hero on the homepage: tagline, title, intro text, buttons and a host card.
- Homepage slideshow of photos and YouTube videos, and a "Free Downloads" section, both edited as Link Lists.
- YouTube links in posts become responsive players, and episode cards with a video play it right on the homepage.
- "Listen on" platform badges in the hero, a newsletter signup box, related episodes under each post, and Impressum/Datenschutz links in the footer.
- The heading font (Bebas Neue) is built into the theme, so visitors' browsers never contact Google Fonts.
- A 🌐 language menu (English, Français, Deutsch, Kiswahili, Hausa, Yorùbá, አማርኛ, Afaan Oromoo, Português, العربية, 中文) that opens the page in Google Translate. Nothing loads from Google until a language is chosen.
- Episode grid: 3 columns on desktop, 2 on tablet, 1 on phone.
- Single-post layout with a sidebar, share buttons and Blogger comments.
- Topics strip, three-column footer, and a 404 page with search.

**Built on the original theme's foundation.** The blog's original Blogger theme (exported from the account and accepted by Blogger) is the guide for every technical choice. The theme uses only the widget types, widget settings, Blogger tags and data tags that the original used. The comment system is the original's own Blogger-generated code. `scripts/check.py` enforces this using `reference/proven.json` (see [AUDIT.md](AUDIT.md)).

## Install

1. In Blogger, go to **Theme → ▾ (next to Customise) → Backup** and download your current theme.
2. **Theme → ▾ → Restore**, then upload [`theme.xml`](theme.xml). If Restore shows a vague error, use **Theme → ▾ → Edit HTML** instead: select all, paste the file's contents and save. That screen names the exact problem.
3. **Theme → ▾ → Mobile settings → "Desktop"**, so phones get this responsive layout instead of Blogger's basic mobile theme.
4. **Settings → Posts → Max posts shown on main page**: use a multiple of 3 (e.g. 9) so grid rows fill evenly.

## What to edit in Layout

Every gadget is a standard Blogger gadget. The menu, social links, slideshow and downloads are **Link List** gadgets (add, rename, reorder and delete links with buttons); the rest are **HTML/JavaScript** gadgets.

| Area | Gadget | What it controls |
|---|---|---|
| Top bar | **Link List** (`LinkList8`, "Announcements") | Thin teal announcement bar above the header. *Site Name* = message, *Site URL* = where it leads (`-` for no link). Start a message with `LIVE` (e.g. `LIVE: Recording now in Berlin`) to show a red **LIVE** badge instead of the icon. Several messages rotate every 5 s (pause on hover/touch, dots to switch, no motion for reduced-motion users). An SVG icon is picked from the words (episode, live/event/date, download, video, newsletter, support, shop; otherwise a megaphone); start a message with an emoji to use that instead. Hidden while empty. |
| Brand | **Header** (`Header1`) | Blog title and description. The teal bar before the name is the brand mark; upload a square logo to show it there instead. Choose *Instead of title and description* to use a wide logo. |
| Main menu | **Link List** (`LinkList1`) | Menu links. Start a link's name with `_` to make it a sub-page of the link above (shown as a dropdown; the `_` is hidden). `/#about`, `/#episodes`, `/#downloads`, `/#topics` and `#connect` jump to homepage sections. |
| Header button | HTML (`HTML2`) | One link, shown as the teal button. |
| Hero | HTML (`HTML16`, "Hero headline") | The big stacked headline. *Content*: one line per row, up to 3 (line 1 white, line 2 teal, line 3 amber), default `Culture.` / `Conversation.` / `Connection.`. *Title* = the small amber tag above it ("New episode"; when it says new/latest it links to the newest post). |
| Hero | HTML (`HTML3`) | *Content* = the intro paragraph. *Title* (optional) = a small teal line under the headline; leave it empty. |
| Hero | HTML (`HTML4`) | Hero buttons, as a list of links. The first is solid teal, the rest are outlined. On phones they fill the screen width, one under another; on tablets they share one row. |
| Hero | **Link List** (`LinkList6`, "Listen on") | Platform badges under the hero buttons (YouTube, Spotify, Apple Podcasts, TikTok, ...): *Site Name* = the label, *Site URL* = your show's page there. Icons are added from the address. Hidden while empty. |
| Hero | HTML (`HTML5`) | Host card in a slanted panel with a name tag: *Title* = name (white box), *Content* = role (teal box, e.g. `Host`). Paste a **YouTube link** on its own line and the video appears in the card (it loads only when played). Or add `<img src="PHOTO-URL">` to show a photo instead of the microphone. |
| Slideshow | **Link List** (`LinkList3`, titled "Highlights") | Homepage slideshow under the hero. The gadget's **title is the heading** above it (clear it for no heading). Each link is one slide: *Site URL* = a photo address (Blogger/Google Photos image, a public Google Drive image, or any image URL) or a YouTube link; *Site Name* = the caption (type `-` for no caption). Slides change every 6 seconds and swipe on phones. A strip of thumbnails under the slideshow shows every slide (the video's own thumbnail for YouTube links, including YouTube Studio links). The arrows hide while a video plays so they don't cover YouTube's buttons. Hidden while empty. |
| Bands | HTML (`HTML17`, "Band words", under the first band) | The three tilted teal bands with one big navy word. *Content*: one word per line, for band 1 (above Highlights), band 2 (above the label sections) and band 3 (above Topics). A line with just `-` hides that band. |
| World clock | HTML (`HTML12`, "Two worlds, right now") | Strip under the hero with the local time in each city. *Content* = city names separated by commas (Nairobi, Lagos, Addis Ababa, Berlin, Kampala, Accra, Cairo, Johannesburg, London, Paris, New York, Dubai, Beijing and more are built in; others as `City (Area/Zone)`, e.g. `Gulu (Africa/Kampala)`). Up to 6 cities. |
| Featured episode | (automatic) | Label a post **Featured** and the newest such post shows as a wide spotlight card above the episodes, with its video playable in place. |
| Numbers band | HTML (`HTML13`, "The show in numbers") | Navy band with big counting-up numbers. *Content*: one `number | label` per line (e.g. `120 | Episodes`, `45+ | Guests`). Hidden until it has a number. |
| Sections from labels | **Link List** (`LinkList9`, "Homepage sections") | One homepage section per link: *Site Name* = heading (e.g. "Latest News"), *Site URL* = `/search/label/News`. Shows the 3 newest posts with that label and a "See all" link; hidden while the label has no posts. |
| Rankings | HTML (`HTML14` in the **Rankings** area) | Bloomberg-style ranked list. *Title* = `Heading | subheading`. *Content*: one `Name | Value | Detail | Photo address | Link` per line (Detail, Photo, Link optional), plus optional `Updated: …` and `Link: See the rest | /p/page.html`. Add more Rankings boxes with "Add a Gadget" in that area. |
| Data tables | HTML (`HTML15` in the **Data tables** area) | Table with teal ▲ / amber ▼ values. *Content*: one `Name | +12.4% | Link` per line, plus optional `Columns: …`, `Updated: …`, `Note: …`. Add more tables with "Add a Gadget" in that area. |
| Free Downloads | **Link List** (`LinkList4`) | Download cards. *Site Name* = the file title (end with `(PDF)` etc. to show the type), *Site URL* = the file link. Google Drive, Docs, Sheets, Slides and Dropbox share links are turned into direct downloads. Link to it with `/#downloads`. Hidden while empty. |
| Posts | **Blog Posts** (`Blog1`) | Its title ("Latest Episodes") is the heading above the grid. |
| Topics | **Labels** (`Label1`) | Homepage topic pills, built from your post labels. |
| Sidebar | `PopularPosts1`, `Label2` | Shown next to single posts and pages. You can add more gadgets here. |
| Newsletter | HTML (`HTML9`) | Signup box above the footer on every page. *Title* = heading, *Content* = the text plus **one** of: a link to your signup page (becomes a button), a Substack link (shows Substack's own signup box), a `mailto:` link (opens an email with "Subscribe" as subject), or the embed code from Mailchimp/Brevo/Kit (styled to match). Hidden until it has a link or form. |
| Footer | HTML `HTML6`, **Link List** `LinkList2`, HTML `HTML8` | About text, social and contact links (icons are added automatically from the address: YouTube, TikTok, Instagram, LinkedIn, Facebook, X, WhatsApp, Spotify, podcasts, `mailto:` email, `tel:` phone), and quick links. There is no "Powered by Blogger" line. |
| Footer buttons | **Link List** (`LinkList7`, "Support the Show") | Big buttons above the copyright: starts with *Chat on WhatsApp* (`https://wa.me/`), *Join on Telegram* (`https://t.me/`) and *Support the Show* (`https://www.paypal.com/paypalme/`). Replace the links with yours (`https://wa.me/49151…`, `https://t.me/yourchannel`, your PayPal.me / Ko-fi / Buy Me a Coffee page). Donation links become the solid teal button. Full width on phones. |
| 404 page | HTML (`HTML10`) | Under "Page not found": *Title* = heading, *Content* = a YouTube link (shown as the branded video player). The 3 newest episodes are added automatically. With no link, only the episodes show. |
| Footer bar | **Link List** (`LinkList5`, "Legal") | Links next to the copyright. Starts with *Impressum* → `/p/impressum.html` and *Datenschutz* → `/p/datenschutz.html`: create pages with exactly those titles. |
| Posts | (automatic) | **Share bar** with icons: a big "Share this episode" button for the phone's own share menu (where supported), then Facebook, X, LinkedIn, WhatsApp, Telegram, Copy link (with a "Link copied" message) and **Print**. Round icon buttons on phones, icon + name on computers. Printing gives a clean page: just the article, videos as links, and the post's address. |
| Header | (automatic) | **Language menu**: the list lives in `src/theme.js` (`LANGUAGES`). Each entry links to the current page on `<host>.translate.goog`; on a translated page, "English" returns to the original address. The show name is marked `notranslate`. |
| Posts | HTML (`HTML11`, "Enjoyed this episode?") | **Support box** under every post (after the share bar, before related episodes): *Title* = heading, *Content* = short text plus up to two links (first = teal button with a heart, second = outlined button). With no link it uses the donation link from the footer's "Support the Show" list; with neither it's hidden. Never shown on pages or the homepage. |
| Posts | (automatic) | **Reading time** in the post details, a thin teal **reading-progress bar** at the top, and a **back-to-top** button on every page after scrolling down. |
| Posts | (automatic) | **Related episodes** under each post: up to 3 posts with the same first label, topped up with the newest posts. Video posts play in the card. |

**Videos in posts:** paste a YouTube link on its own line in a post (in Compose view, or as a link), or add it with Blogger's video button, and it becomes the same branded player as the host card: the video's HD thumbnail with a teal play button, loading YouTube only when played. A link inside a sentence stays a normal link. On the homepage, a card whose post contains a video shows the video's thumbnail with a play button and plays the video in the card.

**Favicon:** `assets/favicon-rivermusa.png` (512×512, 23 KB) is ready for **Settings → Favicon**. Blogger needs a square image under 100 KB. Browsers cache favicons, so check in a private window.

**Search engines (SEO):** the theme adds Open Graph/Twitter tags (title, description, picture for shared links), `noindex` on archive and 404 pages, and structured data built in the browser: `WebSite` + `Organization` (with your profile links as `sameAs`) on the homepage, and `BlogPosting`, one `VideoObject` per YouTube video and `BreadcrumbList` on posts. Post images without alt text get the post title. The heading font is built in and videos load on click, which keeps pages fast. Ranking still depends on content: write a search description for every post, use clear titles, labels and show notes, and submit `/sitemap.xml` in Google Search Console (see the guide).

**Placeholder links to replace:** the YouTube, TikTok, Instagram and LinkedIn links point to each site's homepage. "Learn More" and "Shop" go to `/p/about.html` and `/p/shop.html`, so create pages with those names or change the links.

**Page templates** in `page-templates/`: `downloads-page.html` (document cards with cover, type, description and Download button, by category), `about-team-page.html` (intro, values, team cards, call to action), `contact-page.html` (email/WhatsApp/Telegram/phone cards, optional Google Form, info box), `be-a-guest-page.html` (who we look for, topics, how it works, apply buttons), `events-page.html` (upcoming events with date badge, status, place, time and ticket button; past events; invite box) `faq-page.html` (questions that open on tap, grouped, no JavaScript) and `partners-page.html` (audience numbers, reasons to partner, three packages, partner logos, media kit and enquiry buttons). In Blogger: Pages → New page → HTML view → paste → edit the parts marked EDIT → Publish. Styles are scoped to the template, so they don't affect the rest of the site. They use the River Musa Bold look: amber tag above a big Bebas headline (on light pages the last words sit on a teal block, on navy panels they turn teal), square corners, Bebas buttons, slanted pictures with a teal line, navy panels with an offset teal block shadow and cards that push up onto a teal shadow on hover. To change which words are highlighted, move the `<span>…</span>` in the headline.

**Business card:** `print/business-card/` has an Inkscape file with both sides (85 × 55 mm, 3 mm bleed), the Bebas Neue font to install, and instructions.

**Design: River Musa Bold.** Big stacked Bebas Neue headlines, slanted photo panels with a teal line along the slant, tilted teal bands with one pillar word, amber tags, name tags, square corners, flat colours (the only gradient is a navy fade over photos) and offset teal block shadows. Motion is CSS only (headline slides in, bands slide in, cards push up on hover) and switches off for visitors who ask for reduced motion.

**Colours:** the theme uses only the River Musa Show palette: Deep Navy `#0D1C2E`, Signal Teal `#00C0A8` (Teal Light `#33D4C0` for hovers), page `#F5F7FA`, text `#1C2B3A`, muted `#6B7A8D`, borders `#DDE2EA`, plus Amber `#F2B33D` for small tags only and Red `#E5484D` for the LIVE badge only. Fonts: Bebas Neue (uppercase, 2–6px letter-spacing) for headlines, labels and buttons, Poppins 600 for small labels (built in, no Google request) and Arial for text. `scripts/check.py` fails if any other colour or font appears in the theme, if a rounded corner or a non-navy gradient creeps into the theme, if red is used anywhere but the LIVE badge, the page templates or the business card, or if the colours under **Theme → Customise → Advanced** no longer default to the brand. Only change colours there if you mean to rebrand; **Reset** brings back the brand colours.

## Working on the theme

`theme.xml` is **generated**, so edit the files in `src/` and rebuild:

```
src/theme.xml          page structure, sections and gadgets (with @@ markers)
src/skin.css           all styles + colour variables  -> goes into <b:skin>
src/theme.js           menu, slideshow, downloads, video players, header shadow, initials, image sizing, dates, copy-link
src/includables/       gadget code taken from the blog's original Blogger theme
src/fonts/             Bebas Neue (OFL), inlined into the skin at build time
reference/proven.json  what the original theme proves Blogger accepts
```

```bash
python3 scripts/build.py      # writes theme.xml (+ dist/ for the preview)
python3 scripts/check.py      # audits theme.xml against the rules in AUDIT.md
```

Open `preview/home.html` and `preview/post.html` in a browser to see the design with sample content (run the build first).

GitHub Actions runs the build check and the audit on every push.
