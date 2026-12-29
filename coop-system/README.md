# Coop System

A savings and loans system for cooperatives, built on Google Sheets and Google Apps Script. Any group can make its own copy and run it: members apply and sign on their phone, staff approve them, and every member can see their savings and loan limit at any time.

Version 0.1.1, Sprint 1 of 5, plus exchange rates.

## What Sprint 1 does

- **Setup in one click:** builds every tab of the Sheet, the Settings, a private Drive folder for records, and the first manager.
- **Membership application on the phone:** four steps, then the applicant reads the full agreement with their own details filled in, ticks five consents (including follow-up if they do not pay and deduction from savings), types their name, draws their signature and confirms a one-time code sent to their email.
- **Signed records:** each application is saved as a PDF with the drawn signature, stored in the member's own Drive folder, and emailed to the applicant and the office.
- **Staff page:** staff log in with their own ID and PIN. Managers approve or reject applications. Approval issues a member ID, a PIN and a personal payment code by email. Any staff member can search members and send a new PIN.
- **Member account:** savings, free savings, loan limit and amount owed, whether they can borrow and why not, a loan calculator that shows the instalment and how much is needed from guarantors, payments and guarantees, and buttons to call, WhatsApp or email a teller.
- **Any currency:** the home currency and the number of decimals are set in Settings. Managers can add exchange rates for any other currency, as often as they like, from the staff page. Every change is kept as history and audited, each payment locks the rate of its own date, and members can view their balances in another currency.
- **Safety:** PINs are stored only as salted hashes; logins lock after 5 wrong tries; every action is in an audit log; money tabs are protected against hand edits; text that would become a formula is cleaned.

The icons are SVG drawings (`apps-script/Icons.html`). No emoji are used anywhere.

## Folders

| Path | Contents |
|---|---|
| `apps-script/` | The code to paste into Google Apps Script (8 files) |
| `docs/DATA-DESIGN.md` | Every tab, column, status and loan rule |
| `docs/agreements/` | Drafts of the membership, guarantor and loan agreements |
| `tests/` | Tests that run the real code against fakes of the Google services |

## Install

Follow the install guide (Google Doc). In short: create a Google Sheet, open Extensions > Apps Script, add the 8 files from `apps-script/`, run `setupSystem`, then deploy as a web app (Execute as: Me, Who has access: Anyone).

## Tests

```
npm test        # 43 tests: loan rules, exchange rates, security, full flow from setup to PIN reset
npm run e2e     # browser test with Playwright: apply, sign, approve, set rates, log in, calculate, view in USD
```

## Before going live

1. Have a lawyer in your country review the three agreements in `docs/agreements/`.
2. Register the cooperative as your country's law requires.
3. Run a pilot with 10 to 20 members.

## Next sprints

| Sprint | Scope |
|---|---|
| 2 | Contributions, payment codes, proof-of-payment upload, verification queue, PDF receipts |
| 3 | Loan application, guarantor requests and signing, approval, repayment schedule |
| 4 | Repayments, reminders, follow-up ladder, monthly statements, bank matching, good record |
| 5 | Teller work queue, tickets and booked calls, committee dashboard |

## Demo (explanation only)

`demo/Coop-System-Demo.html` is a clickable walkthrough with made-up data, for showing people how the app works. It runs in any browser, saves nothing and never calls Google. It is **not** the real app: the real app is `apps-script/`. To rebuild the demo after a change to the app's look, run `node demo/build.js` (it copies `apps-script/Styles.html` and `Icons.html` into the page).

## Android app

`android/` is a small Android app (APK) that opens the cooperative's own web app full screen. It asks for the cooperative's link on first open and accepts only `https://script.google.com/.../exec` links. Phone, WhatsApp and email links open in the phone's own apps. Build: put the signing key and a `keystore.properties` file in `android/` (both kept out of git; see the private signing-key folder in Drive), then run `./gradlew assembleRelease` with the Android SDK installed.
