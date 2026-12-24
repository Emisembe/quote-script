# Order Tracking (linked to Client Leads)

A Google Apps Script web app on its own Google Sheet: a public tracking page,
a PIN-protected Admin page and branded status emails. Files to paste into the
Apps Script project: `apps-script/Code.gs`, `apps-script/Index.html`,
`apps-script/Admin.html`.

## Client Leads link

Paste the link (or ID) of the Client Leads Sheet into the Settings row
**Client Leads Sheet**. A client can then type the number from their
confirmation email (e.g. `EFIC-20261224-183458`) on the tracking page.

- Lookup order: Orders tab first, then the Submissions tab of the Client Leads Sheet (by Client Number).
- Status comes from the Submissions Status column. `Enquiry Status Labels` (default `New=Received, Lost=Closed`) swaps in friendlier words.
- The client sees Services, Received date, Follow-Up date ("Next contact") and the history. They never see a name, email, phone, notes, or (unless `Show Enquiry Stage` = Yes) the stage. Numbers are guessable, so nothing personal is shown.
- History: an automatic first step "We received your enquiry." plus any Events-tab rows with that number.
- Add event on a client number adds the step but makes no Orders row; its status stays in the Client Leads Sheet.
- Send notification works for client numbers. The email goes to the address in the Client Leads Sheet, with the subject prefix `Enquiry Subject Prefix`.
- Menu **Tracking > Check a reference** shows what the client would see. It is also how Google asks once for permission to open the Client Leads Sheet.

## Other changes compared with the pasted original

- No emojis anywhere: menu, alerts, email subjects, Guide, buttons.
- Email column never reaches the public page (it did before).
- The "Track your order" email button now opens the page with the number filled in (`?track=`). Before, it showed raw JSON. `?ref=` still answers JSON for the older Blogger page.
- A time typed into Events (14:30) shows as 14:30. Before, it showed "30 Dec 1899".
- After 10 wrong PINs, sign-in pauses for 15 minutes, so a 4-digit PIN can't be guessed by trying them all.
- Menu functions refuse to run outside the Sheet, so a web visitor can't run them.
- Only the brand Settings go into the pages. The Client Leads link stays on the server.
- JSONP callback names are checked. Page values are passed as JSON, so they can't break the page script.
- Setup creates the Orders and Events tabs if they are missing. The Guide's section rows are found automatically (the old fixed row numbers pointed at the wrong rows).
- The login answer includes the user's name, so the badge shows "Admin — Name".

## Tests

`node order-tracking/tests/trackingtest.js` (add `--shots DIR` for pictures):
78 checks in the Apps Script stand-in (`booking/tests/gas-sim.js`) plus 7 in a real browser.

## Automatic emails and the picture track (added later)

**Automatic emails.** When an order's Status changes to one of the statuses in the
Settings row **Auto Email Statuses** (to start: Dispatched, Out for Delivery,
Delivered, On Hold, Cancelled), the client gets the status email by itself.

- Works when the Status is picked in the Orders tab (an installed "on edit"
  trigger, `onTrackingEdit`, switched on by *Set up / update all tabs*), when an
  order is saved on the Admin page, and when "Also set status to" changes it.
- One email per change: picking the same status again sends nothing.
- A note on the Status cell says when the email went out, or why not
  (no email address, no emails left today).
- Pasting more than 50 Status cells at once sends nothing.
- Only Google's own trigger can start it, so a web visitor cannot.
- Empty the Settings row to switch it off.

**Picture track.** The tracking page shows a progress track drawn in SVG:
box (Order received) - warehouse (In the warehouse) - truck (On the way) -
house (Delivered). The bar grows to the current step, the current step pulses,
and the truck moves while in transit. On Hold or Cancelled show an amber note
and no lit step. Enquiries from the Client Leads Sheet get a 3-step track
(Received - We are working on it - Done). Your own status words are matched by
keywords, so new statuses still land on a sensible step.

## EFIC colours (navy and gold)

- Pages and emails use EFIC Navy `#14213D` and EFIC Gold `#E7B165`
  (Montserrat headings, Calibri text). No teal, no blue gradients.
- Gold never carries text on white; gold shapes get navy text or icons.
- *Set up / update all tabs* switches Settings from the old teal defaults
  (`#0D1C2E` / `#00C0A8`) to navy and gold. A colour you chose yourself stays.
- The email has the same progress track, built from table cells, because
  Gmail blocks SVG. The tracking page keeps the SVG pictures.

## Tracking page on the website (Blogger)

`efic-tracking-page.html` is a Blogger page (`/p/track.html`) in EFIC navy and gold
with the same SVG picture track, status, details and history.

- Blogger: Pages > New page > title "Track" > HTML view > paste > Publish, then
  rename to "Track your order". Paste the web app link (ends with /exec) into
  `TRACKING_URL` first; until then the page says tracking is not connected yet.
- It asks the web app over JSONP (`?ref=...&callback=...`), the same public lookup
  as the app's own page, so it never shows emails, names or notes of enquiries.
- `/p/track.html?track=EFIC-1001` looks the number up straight away. Put
  `https://eficc.blogspot.com/p/track.html` into Settings > Tracking Page URL and
  the email button opens the website.
- Keeps the site menu and footer; hides the page title, share bar, comments and
  sidebar on this page only. ASCII-only, so Blogger saves it unchanged.
- Test: `node order-tracking/tests/blogpagetest.js` (34 checks inside the real
  theme preview, bare page, phones at 390 and 320 px). Pictures in `order-tracking/preview/`.
