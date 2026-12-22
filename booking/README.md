# EFIC booking page ("Book an appointment")

People pick a service, a free day and time, and enter their details. They get a booking number such as **B-JD-20261222-143005** on screen and by email. You get an email too. Each booking goes into your Google Sheet and, if you want, your Google Calendar. A time that is booked or blocked in your calendar is never offered again.

| File | What it is |
|---|---|
| `efic-booking-page.html` | The Blogger page: paste it into a new page. |
| `apps-script/Code.gs` | The booking service: paste it into Apps Script inside a Google Sheet. |
| `preview/` | Screenshots from the tests. |
| `tests/` | `backendtest.js` checks Code.gs (93 checks), `pagetest.js` checks the page in the EFIC theme (90 checks), `gas-sim.js` is the Apps Script stand-in they use. |

**Why two parts:** a Blogger page can show a form but cannot store anything. The Sheet and its script do the storing, checking and emailing. They run free in your own Google account, so the bookings are yours.

## Set-up (about 15 minutes, once)

### 1. The Google Sheet and the script
1. Go to **sheets.google.com**, start a **Blank spreadsheet** and name it, for example, *EFIC Bookings*.
2. In the Sheet: **Extensions → Apps Script**. A code editor opens.
3. Delete what is in `Code.gs`, paste all of `apps-script/Code.gs`, and click **Save** (the disk icon).
4. Go back to the Sheet tab and reload the page. After a few seconds a menu **EFIC Booking** appears.
5. Click **EFIC Booking → Set up the sheet**. Google asks for permission:
   - **Continue**, choose your account.
   - If you see "Google hasn't verified this app": click **Advanced → Go to … (unsafe)**. This only means you wrote the script yourself; it is not shared with anyone.
   - **Allow**. Then click **Set up the sheet** once more.
6. You now have four tabs: **Bookings**, **Settings**, **Services**, **Closed days**.

### 2. Google Meet links (optional, 1 minute)
For online meetings the script can add a Google Meet link to each booking:
1. In the Apps Script editor, on the left next to **Services**, click **+**.
2. Pick **Google Calendar API** and click **Add** (leave the name as `Calendar`).

Without this step, online bookings still work; the email then says "We will email you the meeting link before your appointment".

### 3. Publish the script as a web app
1. In the Apps Script editor: **Deploy → New deployment**.
2. Click the gear next to "Select type" and pick **Web app**.
3. **Execute as: Me**. **Who has access: Anyone** (visitors don't need a Google account).
4. **Deploy**, allow access again if asked, and **copy the Web app URL**. It looks like `https://script.google.com/macros/s/AKfy…/exec`.
5. Test it: open that link in your browser. It should say *EFIC booking service is running.*

### 4. The Blogger page
1. Open `efic-booking-page.html` in a text editor. Near the bottom, find
   `var BOOKING_URL = 'PASTE_YOUR_WEB_APP_URL_HERE';`
   and put your web app link between the quotes.
2. In Blogger: **Pages → New page**. Title: **Booking** (short, so the link becomes `/p/booking.html`).
3. Click the pencil icon at the top left and switch to **HTML view**. Paste the whole file. **Publish**.
4. Now change the title to **Book an appointment** and click **Update**. The link stays `/p/booking.html`.
5. Open the page and make a test booking with your own email address.

Before step 1, you can already paste the file as it is. It then shows **Preview mode**: everything works, but nothing is saved or emailed.

### 5. The buttons that lead to it
- **Contact section:** the new theme (`blogger-theme/theme-eficc.xml`) adds a gold **Book an appointment** button under "Get in Touch". Upload it via **Theme → ▾ → Restore → Upload**. The button links to `/p/booking.html`, so make the page first (step 4).
- **Top menu:** **Layout → Main Menu → Edit → Add link**. Name `_Book an appointment`, link `/p/booking.html`, then drag it right under **Contact** and **Save**. The `_` makes it an item in the dropdown under Contact, and the theme shows it in gold. Your main menu row is full: an 8th main item would switch big screens to the hamburger menu. If you ever remove a main item, you can add `Book now` as a main item and it becomes a gold button.
- **Any other page or post:** link to `/p/booking.html`. To open it with a service already chosen, add it to the link: `/p/booking.html?service=Project%20meeting` (`%20` is a space).

## Everyday use

Everything is in the Sheet, no coding needed.

- **Settings tab:** working days, opening and closing time, a lunch break, how often start times are offered, the gap between appointments, how far ahead people can book, the meeting formats, your time zone and where notices go. The third column explains each one.
- **Services tab:** one row per appointment type: name, minutes, description, and **Show** (Yes/No). Add a row to add a service; set Show to No to hide one.
- **Closed days tab:** one date per row (for example `2027-04-02`). No bookings on that day. Christmas, Boxing Day and New Year's Day are filled in as examples.
- **Cancelling:** in the Bookings tab set **Status** to **Cancelled**. The time is free again at once. To also delete those events from your calendar, use **EFIC Booking → Remove cancelled bookings from my calendar**. Let the client know by replying to their email.
- **Your own appointments:** anything in your Google Calendar (not all-day events) blocks those times on the booking page.
- **Check it:** **EFIC Booking → Check the settings** shows your hours, services and the next free time. **Send me a test email** sends you both emails.

### After you change the script
If you ever paste a new version of `Code.gs`: **Deploy → Manage deployments → pencil (Edit) → Version: New version → Deploy**. The link stays the same, so the Blogger page needs no change. Settings, services and closed days are only in the Sheet and never need a new deployment.

## How it keeps bookings safe
- **No double bookings:** when someone confirms, the script locks the Sheet, checks the time again and only then saves. If two people pick the same time, the second sees "Sorry, that time was just booked by someone else" and the free times reload.
- **Spam and mistakes:** a hidden field catches simple bots. Name, email, phone and consent are checked on the page and again in the script. One email address can hold at most 3 upcoming bookings (a setting).
- **Safe text:** typed text is never run as code on the page or in the emails, and text starting with `=` can't become a Sheet formula.
- **If something fails:** if the calendar or email is down, the booking is still saved in the Sheet.
- **What the web link can do:** anyone can ask it for free times and make a booking. Nobody can read other people's bookings through it.
- **Limits:** a free Google account can send 100 emails a day, which is 50 bookings a day (two emails each).

## Good to know
- **Time zone:** times are shown in your time zone (Settings, now `Africa/Nairobi`). A visitor in another zone also sees their own time under each slot, for example "07:00 your time".
- **Privacy:** the form asks for consent to store the details. If you have a privacy policy page, you can link it in the consent sentence on the page (`ebk-consent`).
- **The page keeps your site menu and footer** and hides the page title, share bar, comments and sidebar. The theme's page banner (blog name and slogan) is replaced by the page's own navy header.

## Tests
```
node booking/tests/backendtest.js     # Code.gs: settings, free times, double bookings, calendar, Meet, emails, checks
node booking/tests/pagetest.js        # the page in the EFIC theme (needs blogger-theme/preview: python3 blogger-theme/scripts/preview.py)
node blogger-theme/tests/booktest.js  # the theme's contact button and menu link
```
The tests run the real `Code.gs` in a stand-in for Google Apps Script (`gas-sim.js`), so the logic is tested, but not Google's own servers. The test booking in step 4 is the real test.
