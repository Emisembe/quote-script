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
