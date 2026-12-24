# EFIC Client Interest Form on the website

Your working Client Interest Form (Apps Script + Google Sheet) now also lives as a real page of eficc.blogspot.com, under your site menu, in navy and gold. Visitors fill in the same 5 steps in EN, SW, DE, FR or AR. The answers go to the **same script and the same Sheet**: same Submissions row, same client number (EFIC-20261224-154213), same confirmation email, same New Lead alert, same dashboard refresh.

**Nothing in your Code.gs changes.** You add one new script file next to it. Your old form link keeps working as before.

| File | What it is |
|---|---|
| `efic-client-interest-page.html` | The Blogger page: paste it into a new page. |
| `apps-script/WebsiteBridge.gs` | The one new script file to add to your project. |
| `apps-script/Code.gs` | Your Code.gs with a better **Dashboard** (bar charts in navy, pipeline in stage order, a second row of numbers: overdue follow-ups, leads this month ...). Only the Dashboard part changed. See [Dashboard](#dashboard). |
| `apps-script/Outreach.gs` | Optional add-on for the CRM: Contacts tab, batch emails (news, video, payment reminders) in any language with `{{column}}` tokens, auto-pause at Gmail's daily limit, unsubscribes, Today tab. See [Outreach](#outreach-contacts-batch-emails-and-the-today-tab). Built from `src/outreach-*` by `build_outreach.py`. |
| `apps-script/original/` | Your Code.gs and Index.html as you sent them (kept for the tests and as a backup; nothing to paste). |
| `src/page.src.html`, `build.py` | The page's source. `build.py` copies your texts, countries and services from `original/Index.html` into it, so the Sheet gets exactly the same words as from your old form. |
| `preview/` | Screenshots from the tests. |
| `tests/` | `bridgetest.js` runs your real Code.gs with the bridge (45 checks), `pagetest.js` runs the page in the EFIC theme against it (76 checks), `outreachtest.js` runs Code.gs + bridge + Outreach together and opens the Batch Email window in a browser (179 checks), `dashboardtest.js` checks the new Dashboard, also as an upgrade of your current one (39 checks). |

**Why a bridge file:** your form talks to the script with `google.script.run`, which only works on pages Apps Script serves itself. A Blogger page has to send the answers over the web link instead. `WebsiteBridge.gs` receives them (`doPost`), checks them again and passes them to your own `submitForm()`.

## Set-up (about 10 minutes, once)

### 1. Add the bridge to your script
1. Open your Client Interest Google Sheet, then **Extensions → Apps Script**.
2. On the left, next to **Files**, click **+ → Script**. Name it `WebsiteBridge` (Apps Script adds `.gs`).
3. Delete what is in the new file, paste all of `apps-script/WebsiteBridge.gs`, and click **Save** (the disk icon).
4. Leave `Code.gs` and `Index.html` exactly as they are.

### 2. Publish the new version (same link)
1. **Deploy → Manage deployments**.
2. Click the **pencil (Edit)** on your web app deployment.
3. **Version: New version**. Check **Execute as: Me** and **Who has access: Anyone**. If it says *Anyone with Google account*, change it to *Anyone*, or visitors without a Google login can't send the form.
4. **Deploy**. Google may ask for permission again: **Allow**.
5. Copy the **Web app URL**. It is the link your form already uses, ending in `/exec`.

### 3. The Blogger page
1. Open `efic-client-interest-page.html` in a text editor. Near the bottom, find
   `var INTEREST_URL = 'PASTE_YOUR_WEB_APP_URL_HERE';`
   and put your web app link between the quotes.
2. In Blogger: **Pages → New page**. Title: **Client Interest Form**.
3. Click the pencil icon at the top left and switch to **HTML view**. Paste the whole file. **Publish**.
   The link becomes `/p/client-interest-form.html`.
4. Open the page and send a test enquiry with your own email address. Check that:
   - a new row appears in **Submissions**,
   - you get the confirmation email,
   - the New Lead alert arrives (to the people marked Yes on the **Recipients** tab).

Before step 1, you can already paste the file as it is. It then shows **Preview mode**: everything works, but nothing is saved or emailed.

### 4. Point your menu to the new page
**Layout → Main Menu → Edit**. Find **_Client Interest Form** (under Our Services) and change its link from the script link to `/p/client-interest-form.html`. **Save**.

To open the form in a language straight away, add it to the link: `/p/client-interest-form.html?lang=de` (or `sw`, `fr`, `ar`). Without it, the form opens in your **Default Language** setting.

## Everyday use
Nothing changes. Leads arrive in **Submissions** as before, with the same columns, stages, status dropdowns, reports, dashboard, marketing list, offers and invoices. The Settings tab still controls the GDPR notice and the default language of the website form.

### After you change the script
- **Code.gs or WebsiteBridge.gs changed:** Deploy → Manage deployments → pencil → Version: New version → Deploy. The link stays the same, so the Blogger page needs no change.
- **Texts or services changed in Index.html:** paste the new Index.html into `apps-script/original/Index.html`, run `python3 client-interest/build.py`, and paste the new page into Blogger again. This keeps the website form and your old form using the same words.

## How it keeps your leads safe
- **Same checks twice:** name, email, country, city, at least one service, a contact method and consent are checked on the page and again in the script.
- **No double rows:** a double tap sends one enquiry. If the connection drops after the Sheet saved it and the visitor tries again, they get the same client number back and no second row or second email.
- **Spam:** a hidden field catches simple bots; their posts are not saved.
- **Safe text:** HTML tags are removed from answers (they go into your HTML emails), and an answer can never start with `=`, so it can't become a Sheet formula. Long answers are cut at 3,000 characters.
- **What the web link can do:** anyone can send an enquiry and read your public form settings (the same ones your old form already shows). Nobody can read submissions through it.
- **Arabic:** the form switches to right-to-left on its own. The site menu and footer are not affected.

## Good to know
- **Confirmation email languages:** your script writes the confirmation email in English, German or Swahili. French and Arabic visitors get the English one, the same as with your old form.
- **Email limits:** a free Google account can send 100 emails a day. Each enquiry sends one confirmation plus one alert per recipient.

## Outreach: contacts, batch emails and the Today tab

`apps-script/Outreach.gs` is one more file for the same Apps Script project. **Code.gs stays as it is**, and no new deployment is needed (the website form is not affected).

**What it adds**

| Tab or menu | What it does |
|---|---|
| **Contacts** tab | Potential clients who have not filled in the form yet: school friends, people you met, LinkedIn. One person per row. Contact ID and date fill in by themselves. When a contact later fills in the form, their Client Number appears in the row. |
| **EFIC Outreach → Send Batch Email** | One window: choose the kind of email (**News**, **Video**, **Payment reminder**), tick who gets it (leads by Stage and Status, contacts by Group), write it, see a live preview, send a test to yourself, then send now or at a time you choose. Uses your branded header and footer. |
| **Batch Email Status** (menu) | Shows a batch that is waiting for Gmail's limit or a start time. |
| **Email Log** tab | Every email sent: when, which campaign, to whom, and whether it worked. |
| **Do Not Email** tab | People who unsubscribed. Every email has an Unsubscribe link; when someone uses it, their reply (subject "Unsubscribe EFIC emails") is found in your Gmail and they go on this tab by themselves. You can add someone by hand from the menu. Your old Marketing tab's "Unsubscribed = Yes" is respected too. |
| **Today** tab (first tab) | What needs you today: follow-ups overdue, due today and in the next 7 days; new leads still on Status "New"; active leads without a follow-up date; contacts OK to email; emails sent in 30 days. Updates when you open the Sheet. |

**Languages:** each person gets the email in their language: leads in the language they used on the form, contacts in the language in the last column of the Contacts tab (write `FR`, `French` or `Français`; most languages work). In the window, a tab per language: write each version yourself, or click **Translate from English** (Google Translate, your `{{tokens}}` are kept) and read it once. People whose language has no version get your main language. The Unsubscribe line and the payment and video words come in their language too. Arabic is set right to left.

**Tokens:** `{{Any Column Heading}}` puts in that person's value from their row: Submissions for leads, Contacts for contacts, for example `{{Company}}`, `{{Country}}`, `{{Services of Interest}}`, `{{Notes / Interests}}`. A column you add yourself works too, just write its heading in double curly brackets. Spelling and capitals don't matter (`{{country}}` works). Also: `{{FirstName}}`, `{{Name}}`, `{{OrgName}}`, `{{Website}}`, and for payment reminders `{{Invoice Number}}`, `{{Amount}}`, `{{Currency}}`, `{{Date Issued}}`, `{{Days Since Invoice}}` and `{{Invoice Box}}` (a small table with the invoice). The window lists them all (click one to put it in) and warns about a token that matches no column.

**Kinds of email**
- **News / information:** text, optional picture at the top, optional headline and button.
- **Video:** paste a YouTube link and its picture appears by itself, with a ▶ Watch the video button. For Vimeo or Google Drive, add a picture link too.
- **Payment reminder:** goes only to leads with an **Active** invoice on your Invoice Log tab (the one your invoices create). When a client has paid, set that invoice's Status to `Paid` and they get no more reminders. A reminder is about a bill, not advertising, so it also reaches clients who did not tick the newsletter box, and it has no Unsubscribe line. Calm design: a navy "!" and a gold edge, no red.

**Who gets a batch email:** leads who ticked the GDPR consent box, and contacts whose "OK to Email" is **Yes**. Set Yes only when the person has agreed to hear from you (for example they said yes on WhatsApp, or replied to your personal email). In the EU, advertising emails need that agreement, and every email must make it easy to stop them: the Unsubscribe link does that.

**Safety**
- One email per person per campaign, even if they are a lead and a contact, or filled in the form twice. Sending again with the **same campaign name** only reaches the people who did not get it yet. A **new name** is a new email for everyone.
- Gmail's daily limit (100 a day on a free account) is respected, and **10 a day are kept for the website form**, so new enquiries still get their confirmation.
- **When the limit is reached, the batch pauses by itself** and you get an email "Batch email paused ... (110 still to go)". Every hour it checks whether Gmail allows more; the next day it carries on by itself until everyone has it, then emails you "Batch email finished". You don't have to open anything. Example: 200 people on a free account = 90 + 90 + 20, done on day 3. To stop it: **Send Batch Email → Stop the running batch**. Only one batch runs at a time.
- **Send later:** choose "Later" and a date and time (in the Settings time zone); it starts within the hour after.
- With **Test Mode Email Override** set on your Settings tab, a batch sends at most 3 emails, all to that address, nobody is marked as sent, and nothing waits or carries on by itself.
- The phone columns (Contacts and Submissions) are set to plain text, so new numbers keep their + and leading 0.

**Set-up (5 minutes, once)**
1. Sheet → **Extensions → Apps Script**. Next to **Files**, click **+ → Script**, name it `Outreach`, delete the empty `function myFunction() {}` in it, paste all of `Outreach.gs`, click **Save**.
2. At the top, choose **setupOutreach** in the function list, click **Run**, and allow access when Google asks.
3. Go back to the Sheet and reload it. The menu **EFIC Outreach** appears next to **CRM Setup**.

If you ever run **CRM Setup → 2. Set Up Report Triggers**, it removes all triggers, including the one for the EFIC Outreach menu and the hourly check of a paused batch. Then do step 2 again (opening the Sheet also brings the hourly check back while a batch waits).

**Updating from the first Outreach.gs:** paste the new file over the old one, Save, run **setupOutreach** once. The Contacts tab gets a Language column at the end; your contacts, Email Log and your saved draft stay. A hidden `_Outreach` tab keeps the draft and a waiting batch: leave it alone.

**Adding contacts:** type them on the Contacts tab, or bring in a list from a file: **File → Import → Upload** your CSV file, then choose **Append to current sheet** while the Contacts tab is open. Columns in this order: Contact ID (leave empty), Added On (leave empty), Full Name, Email, Phone, Company, Country, City, Group, OK to Email, Notes, Client Number, Last Emailed, Emails Sent (these three empty), Language. You can add more columns after Language (for example "Favourite Product") and use them as tokens.

## Dashboard

`apps-script/Code.gs` is your Code.gs with only the Dashboard part improved: every pie chart is now a bar chart in navy with the number on each bar, the pipeline is shown in your stage order (also stages with 0), a full-width weekly chart, and a second row of numbers: Overdue Follow-Ups, Follow-Ups Next 7 Days, Waiting for First Reply, Leads This Month, Leads Last Month, Won. To use it: replace all of Code.gs with it, Save, then **CRM Setup → 3. Create / Update Dashboard**. Your old charts are changed in place, nothing else in the Sheet moves.

## Tests
```
python3 blogger-theme/scripts/preview.py            # theme preview the page test runs in
python3 client-interest/build.py --check             # page is up to date and ASCII-only
node client-interest/tests/bridgetest.js
node client-interest/tests/pagetest.js
node client-interest/tests/outreachtest.js
node client-interest/tests/dashboardtest.js
python3 client-interest/build_outreach.py --check    # Outreach.gs is built from src/
```
