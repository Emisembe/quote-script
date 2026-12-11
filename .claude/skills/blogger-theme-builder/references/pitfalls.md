# Blogger theme pitfalls

Each entry: **symptom → cause → fix**. All were hit on real blogs.

## Contents
1. Upload and validation errors
2. Problems in old or downloaded templates
3. Live-blog behaviour
4. CSS
5. JavaScript and images
6. SEO and markup
7. Process

---

## 1. Upload and validation errors

**"The widget settings in widget with id Image1 is not valid. Required field must not be blank"**
→ An Image gadget was shipped with an empty `displayUrl`. Blogger validates gadget settings on upload, and Image requires a picture.
→ Don't ship Image gadgets without a real image URL. Use an HTML gadget instead, e.g. a host card where *title* = name and *content* = role, plus an optional `<img>` that JS moves into the avatar slot. In general: blank settings only where the reference theme has them blank (`check.py` enforces this).

**"Could not restore theme" (Theme → Restore)**
→ Blogger's catch-all message; it never says why.
→ First, check the file is really XML. Its first line must be `<?xml version="1.0" encoding="UTF-8" ?>`. Right-clicking a GitHub file and choosing "Save link as" saves GitHub's HTML page instead; use the attachment or GitHub's **Raw** button. Second, have the user paste the file into **Theme → Edit HTML** and save. That screen reports the precise error.

**Unverified engine features**
→ The first rebuild used Layouts v3 features (`b:layoutsVersion='3'`, version-2 widgets, `b:eval`, `b:template-skin`, `data:view.*`, `data:posts.empty`, `resizeImage`, widgets without includables relying on Blogger's defaults). None could be checked offline, and the upload failed.
→ Use only what the reference theme proves (`reference/proven.json`). A legacy reference proves the legacy engine; a v3 export proves v3.

**Sections inside `<b:if>`**
→ Gadgets in those sections can vanish from the Layout editor, so the user can't edit them.
→ Keep every `b:section` unconditional. Hide the wrapper with CSS (`.hero { display: none; }`) and reveal it with a conditional `<style>` in `<head>`.

## 2. Problems in old or downloaded templates

Typical in Sora/"premium" Blogger templates from around 2015–2019:
- **`http://` jQuery, fonts or images.** Browsers block them on HTTPS blogs, so tabs, menus and back-to-top silently break. Use https and load jQuery once (or not at all).
- **jQuery loaded twice** (e.g. `jquery/1` then `1.7.1`). The second load wipes out plugins.
- **Syntax errors.** A stray `});` kills a whole `<script>`. Check every inline script with `node --check`.
- **`.slideDown()(500)`** throws on every click. It should be `.slideDown(500)`.
- **Invalid CSS** such as `*/@media (...) { // comment` (Bootstrap pastes). It silently swallows the rules after it. Also watch for rules nested inside rules, unclosed `@media`, `font-family: ;`, typos like `overfolow`, and undefined `$(variables)`.
- **`$(variable)` used in a plain `<style>` block.** Variables only work inside `<b:skin>`.
- **A second viewport meta with `maximum-scale=1`** blocks pinch-zoom. Keep exactly one: `width=device-width, initial-scale=1`.
- **Placeholder meta** (`YOUR DESCRIPTION HERE`, `YOUR KEYWORDS HERE`). Remove it; `all-head-content` already prints the real description.
- **Leftover content from other blogs** (names, addresses, social links, AdSense ids, author box text). Users notice and get confused. Strip it, and add the names to `extra.banned_strings` so the audit catches them.
- **Google+ share links** and `fb-like-box` (both retired). Replace with LinkedIn/WhatsApp/X links and Facebook's Page Plugin.
- **`selectnav` / `document.write` menus and feeds.** Replace with a vanilla JS hamburger and Blogger's own pagination links.
- **Menu hidden at middle widths** (e.g. `#menu-main { display: none }` at ≤1024px while the dropdown only appeared at ≤770px). Always test 771–1024px.

## 3. Live-blog behaviour

**Homepage-only sections missing for social visitors**
→ `data:blog.url == data:blog.homepageUrl` fails when the URL has `?fbclid=…` (Facebook/Instagram), `?m=1`, or UTM parameters.
→ Add a second condition, `data:blog.canonicalUrl == data:blog.homepageUrl`, as a separate `<b:if>` that emits the same `<style>`. That avoids needing an `or` operator if the reference doesn't use one.

**Mobile visitors get Blogger's basic mobile theme**
→ Legacy-engine custom themes default to Blogger's mobile template.
→ Tell the user: **Theme → ▾ → Mobile settings → Desktop**. A v3 theme can declare `b:responsive='true'` instead, but only if the reference proves it.

**Duplicate gadgets after an update (two menus, two social lists)**
→ Changing a gadget's type between versions (e.g. HTML1 menu → LinkList1) gives it a new id. On restore, Blogger asks whether to keep or delete gadgets the new theme doesn't contain; "keep" leaves the old one alongside the new one.
→ Avoid changing gadget ids/types once a theme is live. When you must, warn the user before they upload: choose **delete** in that dialog (after backing up), or delete the old copy in Layout afterwards. In Layout, a Link List opens "Configure Link List"; an HTML gadget opens a content box. Also tell them to check for a kept **Attribution** gadget ("Powered by Blogger").

**Re-uploading resets gadget content**
→ Restoring a theme can overwrite gadget text and links the user already edited (menu links, social links, hero text, host video).
→ Always say: back up first, and note any edits. New Link Lists ship with only `sorting`, so they start empty.

**Favicon won't upload**
→ Blogger's Settings → Favicon wants a square image under 100 KB (PNG or ICO). A wide logo or a large photo is refused or shows squashed.
→ Make a square 512×512 PNG with simple, bold shapes (initials) that stay readable at 16–32px; keep it far under 100 KB. Browsers cache favicons, so check in a private window.

## 4. CSS

**Blogger injects its own widget stylesheet, sometimes after the skin**
→ Its `.widget { margin: 30px 0 }`, `.widget ul { padding-left: 1.25em }` and `.widget li { padding: .25em 0 }` can beat same-specificity resets.
→ Reset with `body .section, body .widget`, `body .widget ul/ol/li`. Then re-raise the list styles you want back, e.g. `body .widget .post-body ul { list-style: disc; padding-left: 1.4em }`, because posts live inside the Blog widget. Test by loading a copy of those rules *after* the theme CSS in the preview.

**CSS custom properties in the skin**
→ They're readable to author, but if the reference skin never used them, they're an unproven risk.
→ `build.py` resolves `:root { --x: … }` and every `var(--x)` into plain values / `$(variables)` at build time.

**Images in posts on phones**
→ Blogger wraps aligned images in `.separator a` with inline floats and margins. Forcing margins to 0 everywhere ruins desktop alignment.
→ Only at ≤600px: `.post-body .separator a { float: none !important; margin-left: 0 !important; margin-right: 0 !important }`.

**Mobile view looks unbalanced (left-aligned text above a centred card)**
→ A responsive layout that only stacks into one column still reads as lopsided on phones.
→ With phone-only rules (no structure change), centre the hero (whenever it is a single column, ≤959px), section headings, card text and meta, topic pills, post header (labels/title/date), share buttons, pager buttons (full width) and footer. Keep long article paragraphs left-aligned for readability. Turn the hero title's vertical accent bar into a centred bar under the title. Verify with a measurement, not by eye: at 320/360/375/390/414px, compare each element's left and right gap (≤2px difference) and confirm `scrollWidth == innerWidth`.

**`margin: 0 auto` on a section does nothing**
→ The `body .section { margin: 0 }` reset (needed against Blogger's widget CSS) is more specific than `.my-section { margin: 0 auto }`, so a narrowed section sits on the left.
→ Raise the selector: `body .showcase .slideshow-section { max-width: 860px; margin: 0 auto; }`. Measure left/right gaps in the browser test.

**Layout editor**
→ The legacy engine applies the skin to Layout too (`body#layout`). Make hidden-by-default sections visible there: `body#layout .hero, body#layout .sidebar { display: block }`, and un-stick the header.

## 5. JavaScript and images

- **Menu opened while scrolled down shows only a dark overlay ("hangs")**: the scroll lock put `overflow: hidden` on `<body>` (and `body { overflow-x: hidden }` did the same). Overflow on body makes body its own scroll box, so `position: sticky` on the header sticks to body instead of the screen, and the header (with the close button) jumps to the top of the document, off-screen. Fix: put `overflow-x: hidden` on `html`, never on `body`, and lock scrolling with `html.nav-locked { overflow: hidden }` only. Safety net in JS: after opening, if `header.getBoundingClientRect().top < 0`, add a class that makes the header `position: fixed`. **Always test the menu after scrolling down** (e.g. 600 and 1500px), on a narrow desktop window and touch phones, and measure that the header top is 0. Click by coordinates (`page.mouse.click`, `touchscreen.tap`): Playwright's `click(selector)` scrolls the page itself and fakes a "page jump".
- **Mobile menu feels "frozen"**: locking page scroll while a half-height menu is open leaves the lower half of the page visible but dead; only the X closes it. Always add a dimmed backdrop under the header (tap to close), unlock on link tap, Escape and resize, and reset on `pageshow` (back/forward cache). Test with real touch emulation (Playwright `devices['iPhone 13']`, `tap()`), not just clicks.
- **Video in a card or hero**: let the user paste a plain YouTube link into an HTML gadget. JS extracts the 11-character id (watch, youtu.be, shorts, live, embed), removes the link text, and shows a thumbnail (`i.ytimg.com/vi/ID/hqdefault.jpg`) with a play button. Only on click insert `youtube-nocookie.com/embed/ID?autoplay=1`. This keeps the page fast and never needs an Image gadget.
- **"Powered by Blogger"** is the Attribution gadget. Blogger doesn't require it, so removing the gadget is fine. Keep your own copyright line.
- **Flex on a menu `ul`** also hits nested sub-menus. Use `.widget-content > ul` for the top row.
- **Slideshow heading and navigation**: show the gadget's own title as the section heading (editable in Layout, hidden when empty). Use a thumbnail strip instead of dots (YouTube `mqdefault.jpg` for videos, a small photo size for pictures) so every video shows its picture. Hide the arrows while a slide video plays: they sit on top of YouTube's own buttons on phones. Accept YouTube Studio links (`studio.youtube.com/video/ID/edit`) too; channel owners copy those.
- **Phone menu**: centre the items; keep sub-menu toggles absolutely positioned on the right so the text stays centred. Phone overrides must come *after* the base rule they override (same specificity, later wins).
- **Slideshow or download list without new gadget types**: use a Link List (one link = one slide or file) and let JS rebuild it. *Site URL* holds the photo/YouTube/file address, *Site Name* the caption or title (allow `-` for "no caption", since Blogger needs a name). Use a CSS scroll-snap track (swipe works natively), arrows, dots, keyboard arrows, and autoplay that pauses on hover, focus, hidden tab and a playing video and is off for `prefers-reduced-motion`. Stop a slide's video when the user leaves it.
- **Ship such Link Lists empty and hidden**: hide the section in CSS, and have the homepage `<style>` reveal it only once JS adds a class (`.showcase.has-slides`). An empty gadget then never shows a blank box.
- **Google Drive links**: a share link (`/file/d/ID/view`) is an HTML page, not a file. Downloads: `drive.google.com/uc?export=download&id=ID`. Docs/Sheets/Slides: `/export?format=pdf|xlsx` and `/export/pdf`. Images: `drive.google.com/thumbnail?id=ID&sz=w1600`. Dropbox: `dl=0` → `dl=1`. The file must be shared as "Anyone with the link".
- **One video look everywhere**: also convert YouTube `<iframe>`s in post bodies (Blogger's video button inserts `iframe.BLOG_video_class` with `youtube-src-id`), not only pasted links, or posts show YouTube's own player while the rest of the site shows the branded thumbnail. Use `maxresdefault.jpg` (1280px, 16:9) for large players and fall back to `hqdefault.jpg` on error *or* when the loaded image is 120px wide (YouTube's grey "no HD" image comes with a 404 but still loads). Make sure later image-resizing code doesn't rewrite `maxresdefault` back to `hqdefault`.
- **Videos pasted in posts**: turn a YouTube link that is alone on its line (as a link or bare text) into the lite player; leave links inside sentences alone. For homepage cards, take the id from a YouTube `thumbnailUrl` if present, otherwise make one request to the blog's own feed (`/feeds/posts/default?alt=json&max-results=50`, same origin, http(s) only) and match each entry's alternate link to the card's URL.

- **Google Fonts and German privacy law**: loading fonts from `fonts.googleapis.com` sends visitors' IP addresses to Google; a 2022 Munich court ruling (LG München I, 3 O 17493/20) led to a wave of warning letters (*Abmahnungen*) in Germany. For EU/German blogs, embed the font: keep the `.woff2` (open-licensed, e.g. via the `@fontsource` npm package) in `src/fonts/`, write `src: url(@@FONT:name.woff2@@)` in the skin, and `build.py` inlines it as base64. Latin-only `woff2` keeps it small (Bebas Neue: 14 KB). `check.py` skips `url(data:...)` when collecting `data:` tags.
- **Legal pages (Germany)**: put Impressum and Datenschutz links on every page via a footer Link List defaulting to `/p/impressum.html` and `/p/datenschutz.html` (Blogger builds page URLs from the first title). Don't write the legal text yourself; point to generators (e-recht24, datenschutz-generator.de) or a lawyer, and list what the theme loads (YouTube embeds after click, Blogger's cookie notice, Google-hosted images, any newsletter provider).
- **Contact links**: `tel:` and `mailto:` in a Link List give tappable contact details; add icons for both and never set `target="_blank"` on them.
- **Related posts without a gadget**: on item pages, fetch `/feeds/posts/default/-/LABEL?alt=json&max-results=7` (same origin), skip the current URL, top up from `/feeds/posts/default`, and build cards with the same markup as the list cards so all styles and the card-video player apply. Insert after the share bar, before comments.
- **Newsletter box**: Blogger's follow-by-email is gone. Use an HTML gadget (title = heading, non-blank default text) and let JS adapt the content: a pasted `<form>`/`<iframe>` stays; a Substack link becomes `https://NAME.substack.com/embed`; any other link becomes a button; `mailto:` gets `?subject=Subscribe`. Hide the section until there is a link or form.
- **Share and print**: add a native Share button with the `hidden` attribute and reveal it only when `navigator.share` exists (and add `[hidden] { display: none }`, because a `display: inline-flex` button rule overrides the attribute). Print: `@media print` hides header, hero, sidebar, footer, share, comments, related and newsletter; put the post URL in `expr:data-url` on the article and print it with `::after { content: attr(data-url) }`; replace video thumbnails with a printed `Video: https://youtu.be/ID` line. Test print with `page.emulateMedia({ media: 'print' })` and `page.pdf()`.
- **Footer buttons inside `.site-footer`**: footer link colours (`.site-footer a`) beat `.btn-primary`, giving light text on a teal button. Raise the button selectors (`.site-footer .footer-actions a.btn-primary`).
- **SEO with proven tags only**: in `<head>`, add `og:*` and `twitter:*` meta from `data:blog.title`, `pageName`/`pageTitle`, `canonicalUrl`, `metaDescription`, `postImageUrl` (all legacy-proven), and `noindex, follow` for `pageType == "archive"` and `"error_page"`. Structured data that needs post content (BlogPosting, VideoObject for lite-YouTube players that crawlers can't see as iframes, BreadcrumbList, Organization with `sameAs` from the social links) is safest as JSON-LD built in JS with `JSON.stringify` (correct escaping); Google renders JS. Be honest with users: the theme fixes technical SEO, ranking comes from content, search descriptions and Search Console.
- **Rotating bars and autoplay in tests**: Playwright's mouse starts at (0, 0), which sits on a top bar, so hover-pause logic correctly stops rotation and the test looks broken. Move the mouse away first (`page.mouse.move(700, 600)`).
- **Announcement bar**: a Link List above the header (not sticky; the header stays sticky), 30px, one message at a time with dots as buttons, pause on hover/focus/touch, no rotation for `prefers-reduced-motion`, SVG icon chosen from keywords unless the message starts with an emoji (`\p{Extended_Pictographic}` via `new RegExp(..., 'u')` in a try/catch for old browsers).
- **404 extras**: an unconditional section shown only via `.pt-error_page` (body class from `data:blog.pageType`) with an HTML gadget for a video and the newest posts from the feed. Its default content must be non-blank; hide the gadget when no video link is found.
- **Page templates (paste into a page's HTML view)**: ship one self-contained snippet per page type (see `assets/page-templates/`): a `<style>` block scoped under one wrapper class (`.rmd`, `.rmt`), then the markup with EDIT comments. Override the theme's `.post-body a` underline and `.post-body img` margins inside the scope, avoid `ul`/`li` (the theme restores bullets in posts), hide stray `<br>` (`.wrapper br { display: none }`) in case Blogger converts line breaks, and use an SVG/initials placeholder instead of a broken image until the user adds a picture. Test the snippet inside the real post body on a static page (sidebar visible) at 1440, 390 and 320px.
- **Multiple languages on Blogger**: Blogger has no multilingual system and Google's old Website Translator widget is no longer offered. A dependable, privacy-friendly option is a language menu whose links open the current page on Google Translate's proxy: `https://<host with - as -- and . as ->.translate.goog/<path>?<query>&_x_tr_sl=en&_x_tr_tl=<code>&_x_tr_hl=<code>&_x_tr_pto=wapp`. Nothing loads from Google until a visitor clicks. On the proxy page, decode the host back and drop `_x_tr_*` params for the "original" link, and read `_x_tr_tl` for the current language. Mark brand names and the menu itself `class="notranslate" translate="no"`, put `dir="rtl"` only on the Arabic label (not the whole row), and keep the header button icon-only on phones so the title keeps its room.
- **"Link alone on its line" in posts**: Blogger's editor often joins lines with `<br>` inside one `<div>`, so "the parent contains only the link" misses real cases. Treat a link or bare URL as its own line when its nearest non-blank siblings are `<br>` or nothing (climbing out of inline wrappers like `<span>`), and remove those `<br>` when inserting a block player.
- **Centring tests and screen-reader labels**: `Range.getClientRects()` still reports the full text width of visually hidden labels (clip rect, 1px). Ignore such elements when measuring, or the test reports false "off-centre".
- **Editable box inside every post** (support/donation box, author box, call to action): a gadget can't live inside the Blog widget, so put an HTML gadget in its own unconditional section next to it, hide the section with CSS, and have JS move the gadget into `.pt-item .post-single` at the right spot (e.g. after the share bar). Let it borrow a link the user already set elsewhere (the footer's donation link) when its own content has none, and hide it when there is nothing to link to. Anything else inserted later (related posts, fetched async) must use the box as its anchor so the order stays stable.
- **Data boxes users edit in Layout without HTML skills** (rankings, tables, numbers, clocks): use an HTML gadget whose content is plain lines, one item per line with fields separated by `|`, plus keyword lines (`Updated:`, `Note:`, `Columns:`, `Link: text | url`). Lines starting with `#` are instructions, so the default content can explain the format inside the gadget and still render nothing. Parse text with `DOMParser` (assigning `innerHTML` to a detached element still downloads its images). Put each kind in its own `b:section` with `showaddelement='yes'` so users add more boxes of that kind; hide areas left without a card so grids don't keep empty columns (`repeat(auto-fit, minmax(min(100%, 380px), 1fr))`).
- **Sections built from labels**: a Link List whose Site URL is `/search/label/Name` doubles as a working link; also accept a bare word that Blogger may store as `http://Name`. Fetch `/feeds/posts/default/-/Name?alt=json&max-results=3` only on the homepage (check that a homepage-only section is actually visible) and hide sections whose label has no posts. A "Featured" spotlight is the same idea with one fixed label.
- **Card images**: legacy `data:post.thumbnailUrl` is 72px (`/s72-c/`) and `data:post.firstImageUrl` is full size. Rewrite to `/w720-h405-c/` (path form) or `=w720-h405-c` (the newer `=s1600` form), **but only on Google hosts**: `googleusercontent.com`, `blogspot.com`, `ggpht.com`. Never touch other hosts, or you'll break their URLs.
- **YouTube thumbnails** come from both `img.youtube.com` and `i.ytimg.com`. Upgrade `default.jpg` to `hqdefault.jpg`.
- **Dates**: `data:post.timestamp` follows the blog's *timestamp* setting (often a time like "9:00 AM"). Output `<time datetime="{timestampISO8601}">` and format it with `toLocaleDateString` in JS.
- Keep JS dependency-free and guarded (`if (!el) return`). Put it at the end of `<body>` inside `//<![CDATA[ … //]]>`.
- Brand initials, two-colour titles and similar touches: build them with DOM nodes, never `innerHTML` with blog text.
- **Slanted panels with a coloured line along the slant** (a "bold" redesign): give the frame the accent background and a `clip-path: polygon(...)`, and give the image inside the same polygon shifted by the line width (e.g. `polygon(calc(24% + 14px) 0, 100% 0, 100% 100%, 14px 100%)`). A border can't follow a diagonal; an `::after` with a rotated bar drifts at other widths. Keep one CSS variable for the line width.
- **Tilted full-width bands**: rotate a strip wider than the page (≈116%) inside a box with `overflow: hidden`, or the rotated corners cause sideways scrolling on phones. Make them `aria-hidden` (decorative), put the words in an HTML gadget (one per line, `-` to hide a band; don't rely on blank lines, gadget-line parsers drop them), and keep them out of print.
- **Big stacked headlines**: put the lines in an HTML gadget and split them with DOM nodes; keep the blog title inside the h1 as `sr-only` text so search engines and screen readers still get the name. Use `white-space: nowrap` per line with a `clamp()` size tested at 320px.
- **Slide-in animations break screenshot tests**: run browser checks with `reducedMotion: 'reduce'` (and honour `prefers-reduced-motion` in the CSS), or wait for the animation to end before measuring.

## 6. SEO and markup

- **`hentry` without `author`/`updated`** makes Google Search Console report errors. Drop `hentry`, or add the full microformat.
- **One h1 per page.** Homepage: the hero title. Posts: the post title. Label, search and archive pages: give the list heading an h1. Use the same tracking-parameter-proof homepage check, so a homepage visit from Facebook doesn't get two h1s.
- **Breadcrumb schema from `data-vocabulary.org`** is dead. Remove it or use schema.org.
- **Self-closing tags** like `<div class='clear'/>` are fine in the XML; Blogger expands them. Inline SVG with self-closing `<line/>` and `<path/>` is fine too.

## 7. Process

- **Grounding beats guessing.** Every time something unproven was used, it was the thing that broke.
- **Can't reach Blogger or its docs from the sandbox?** That's normal. Say so; don't claim live verification.
- **Mutation-test new audit checks** with a broken copy. One regex check silently passed everything.
- **Brand drift**: across many rounds of edits, near-miss shades creep in (`#6B7A8C` for `#6B7A8D`, a darker teal for hover, a slightly different navy). Put the client's palette in `check.py` as an allow-list (hex, `rgba()` triples, font families), each extra colour with its reason, and also check that the Theme Designer `<Variable>` defaults equal the brand. Run it over page templates and print files too. For small teal/light-accent text on white, use the brand accent rather than inventing a darker shade.
- **Keep the repo reproducible**: `src/` → `build.py` → `theme.xml`, with CI running `build.py --check` and `check.py`.
- **Name the delivered file like a Blogger backup** (`theme-<blog>.xml`) and send it as an attachment. Users struggle to download raw files from GitHub.
