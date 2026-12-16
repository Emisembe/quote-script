# Coop System: Data Design

Version 0.1.1 (Sprint 1 and exchange rates). Status: draft for review.

This document fixes the structure of the Google Sheet behind the system: every tab, every column, the status values, and the loan rules. It is the part that is hardest to change later, so please review it before more code is built on top of it.

Two rules apply to every tab:

1. New columns are only ever added at the end of a tab. Existing columns are never moved or renamed, because the code reads them by position.
2. Nobody edits money tabs (Contributions, Loans, Repayments, Guarantors) by hand. All changes go through the app, so that each one is checked and written to the Audit Log.

---

## 1. Settings

One row per setting. Every cooperative that copies the system changes these values and nothing else.

| Key | Default | Meaning |
|---|---|---|
| COOP_NAME | (asked at setup) | Name shown on pages, receipts and agreements |
| COOP_ADDRESS | | Registered address, printed on agreements |
| COOP_REG_NO | | Registration number of the cooperative |
| CURRENCY | (asked at setup) | Home currency code, for example UGX, KES, NGN, EUR. All balances and loans are kept in it. Set it once, before the first payment |
| CURRENCY_DECIMALS | 2 | Decimals shown on amounts: 0 (for example UGX) or 2 (for example EUR) |
| MEMBER_ID_PREFIX | MEM | Start of every member ID, for example MEM-20261216-101500 |
| PAYMENT_CODE_PREFIX | C | Start of every payment code, for example C0042 |
| MIN_MEMBERSHIP_MONTHS | 6 | Months a member must have been active before borrowing |
| MIN_MONTHLY_CONTRIBUTION | 0 | Smallest monthly saving the rules require |
| ENTRANCE_FEE | 0 | One-time fee on joining |
| LOAN_MULTIPLIER | 3 | Loan limit = savings x this number, minus what is still owed |
| LOAN_MULTIPLIER_GOOD | 4 | Multiplier for members with a good record (see 10.6) |
| GOOD_RECORD_MONTHS | 12 | Months of on-time saving needed for the good-record multiplier |
| MONTHLY_INTEREST_RATE | 0.01 | Interest per month on the reducing balance (0.01 = 1%) |
| MAX_LOAN_MONTHS | 24 | Longest repayment period allowed |
| MAX_GUARANTORS | 3 | Most guarantors on one loan |
| MAX_INSTALLMENT_INCOME_RATIO | 0.333 | Monthly instalment may not exceed this share of monthly income |
| BRAND_COLOR | #0F766E | Main colour of the app |
| APP_URL | | The web app address, filled in after deployment |
| SUPPORT_PHONE | | Number for the "Call a teller" button |
| SUPPORT_WHATSAPP | | WhatsApp number, digits only with country code |
| SUPPORT_EMAIL | | Address that receives copies of agreements and alerts |
| RECORDS_FOLDER_ID | (set by setup) | Google Drive folder that holds signatures and PDFs |
| AGREEMENT_VERSION | 2026-12 | Version printed on every signed agreement |

---

## 2. Members

One row per person, from the moment they apply.

| # | Column | Notes |
|---|---|---|
| 1 | Member ID | MEM-yyyyMMdd-HHmmss, unique, never changes |
| 2 | Full Name | |
| 3 | Email | One email = one member |
| 4 | Phone | |
| 5 | PIN Hash | SHA-256 of a secret salt, the ID and the PIN. The PIN itself is never stored |
| 6 | Status | Pending, Active, Suspended, Exited, Rejected |
| 7 | Date of Birth | |
| 8 | National ID No | |
| 9 | Address | |
| 10 | Occupation | |
| 11 | Monthly Income | Used for the affordability check |
| 12 | Next of Kin | |
| 13 | Next of Kin Phone | |
| 14 | Applied At | |
| 15 | Joined Date | Set when approved; membership months count from here |
| 16 | Approved By | Staff ID |
| 17 | Payment Code | C0001, C0002 ... used as the reference on every payment |
| 18 | Recruited By | Member ID or recruiter code, optional |
| 19 | Agreement ID | Link to the signed membership application in Agreements |
| 20 | Credentials Sent | Date the ID and PIN email went out |
| 21 | Notes | |

---

## 3. Staff

Tellers, verifiers and managers. They log in with their own Staff ID and PIN, so every action carries a name.

| # | Column | Notes |
|---|---|---|
| 1 | Staff ID | STF-yyyyMMdd-HHmmss |
| 2 | Full Name | |
| 3 | Email | |
| 4 | PIN Hash | |
| 5 | Role | Teller, Verifier, Manager |
| 6 | Status | Active, Suspended |
| 7 | Created At | |

What each role may do:

| Action | Teller | Verifier | Manager |
|---|---|---|---|
| Record a payment | Yes | Yes | Yes |
| Verify a payment recorded by someone else | No | Yes | Yes |
| Approve a membership application | No | No | Yes |
| Approve a loan | No | No | Yes |
| Reset a member's PIN | Yes | Yes | Yes |

The same person can never record and verify the same payment, whatever their role.

---

## 4. Contributions

Every saving, fee or share payment.

| # | Column | Notes |
|---|---|---|
| 1 | Txn ID | TXN-yyyyMMdd-HHmmss |
| 2 | Member ID | |
| 3 | Payment Date | Date the member paid |
| 4 | Amount | Always positive |
| 5 | Type | Saving, Entrance Fee, Share, Withdrawal |
| 6 | Method | Cash, Bank, Mobile Money, Card |
| 7 | Reference | Bank or mobile money reference |
| 8 | Proof File | Drive file ID of the uploaded slip |
| 9 | Recorded By | Staff ID, or the Member ID if the member uploaded it |
| 10 | Recorded At | |
| 11 | Status | Pending, Verified, Rejected |
| 12 | Verified By | Staff ID, must differ from Recorded By |
| 13 | Verified At | |
| 14 | Receipt No | XXXX-XXXX, issued on verification |
| 15 | Notes | |
| 16 | Currency | Currency the member paid in; empty or the home currency for most payments |
| 17 | Original Amount | Amount in that currency |
| 18 | Exchange Rate | Rate used, locked when the payment is recorded (see 10.9) |

Amount (column 4) is always in the home currency. Only Verified rows count towards a member's savings. A Withdrawal reduces savings.

---

## 5. Loans

| # | Column | Notes |
|---|---|---|
| 1 | Loan ID | LN-yyyyMMdd-HHmmss |
| 2 | Member ID | Borrower |
| 3 | Applied At | |
| 4 | Amount | |
| 5 | Months | |
| 6 | Monthly Rate | Copied from Settings at application time, so later changes do not affect it |
| 7 | Monthly Instalment | |
| 8 | Total Repayable | |
| 9 | Purpose | |
| 10 | Self Cover | Part of the loan secured by the borrower's own free savings |
| 11 | Guarantee Required | Amount minus Self Cover |
| 12 | Status | see below |
| 13 | Approved By | |
| 14 | Approved At | |
| 15 | Disbursed At | |
| 16 | Balance | Principal still owed |
| 17 | Agreement ID | Signed loan agreement |
| 18 | Notes | |

Loan status flow:

Applied, then Awaiting Guarantors, then Under Review, then Approved, then Disbursed, then Repaid.
From Disbursed a loan can also become Late, and from Late it can become Defaulted. A loan can be Rejected or Withdrawn before it is disbursed.

---

## 6. Guarantors

One row per guarantor per loan.

| # | Column | Notes |
|---|---|---|
| 1 | Guarantee ID | GTR-yyyyMMdd-HHmmss |
| 2 | Loan ID | |
| 3 | Borrower ID | |
| 4 | Guarantor ID | Must be an Active member, not the borrower |
| 5 | Amount Pledged | |
| 6 | Status | Requested, Accepted, Declined, Released, Called |
| 7 | Requested At | |
| 8 | Responded At | |
| 9 | Agreement ID | Signed guarantor agreement |
| 10 | Amount Recovered | Filled if the guarantee is called after a default |

Accepted pledges are locked. They are Released when the loan is Repaid, and Called when the loan is Defaulted.

---

## 7. Repayments

| # | Column | Notes |
|---|---|---|
| 1 | Repayment ID | RPY-yyyyMMdd-HHmmss |
| 2 | Loan ID | |
| 3 | Member ID | |
| 4 | Payment Date | |
| 5 | Amount | |
| 6 | Interest Part | Interest due for the month, paid first |
| 7 | Principal Part | The rest reduces the loan balance |
| 8 | Method | |
| 9 | Reference | |
| 10 | Proof File | |
| 11 | Recorded By | |
| 12 | Recorded At | |
| 13 | Status | Pending, Verified, Rejected |
| 14 | Verified By | |
| 15 | Verified At | |
| 16 | Receipt No | |
| 17 | Currency | As in Contributions |
| 18 | Original Amount | |
| 19 | Exchange Rate | |

---

## 7a. ExchangeRates

One row per rate change. Rows are never edited or deleted, so the full history is kept. Only managers add rows, through the staff page, and each change is also written to the Audit Log.

| # | Column | Notes |
|---|---|---|
| 1 | Currency | 3-letter code, for example USD, EUR, KES |
| 2 | Rate | 1 unit of this currency = Rate units of the home currency |
| 3 | Effective From | Date the rate starts to apply |
| 4 | Set By | Staff ID |
| 5 | Set At | When it was entered |
| 6 | Notes | For example the source of the rate |

---

## 8. Agreements

Every signed document, of every type.

| # | Column | Notes |
|---|---|---|
| 1 | Agreement ID | AGR-yyyyMMdd-HHmmss |
| 2 | Type | Membership, Guarantor, Loan |
| 3 | Member ID | The person who signed |
| 4 | Related ID | Loan ID or Guarantee ID, empty for Membership |
| 5 | Version | AGREEMENT_VERSION at signing time |
| 6 | Signed Name | Name typed by the signer |
| 7 | Signed At | |
| 8 | Email Verified | Yes when the one-time email code was confirmed |
| 9 | PDF File | Drive file ID of the signed PDF |
| 10 | Signature File | Drive file ID of the drawn signature (PNG) |
| 11 | Consents | Comma-separated list of the consents ticked |

---

## 9. FollowUps, Tickets and AuditLog

**FollowUps**: Follow-up ID, Loan ID, Member ID, Step (1 to 7), Due Date, Done At, Action, By, Notes.

**Tickets** ("Call a teller"): Ticket ID, Member ID, Opened At, Channel (Call, WhatsApp, Ticket), Subject, Message, Status (Received, Assigned, Resolved), Assigned To, Resolved At, Resolution.

**AuditLog**: Timestamp, Actor, Action, Entity, Entity ID, Details. Rows are only ever appended. The tab is protected so that only the script owner can edit it.

---

## 10. Loan rules

All numbers come from Settings.

### 10.1 Savings

savings = verified Saving + verified Share - verified Withdrawal
(Entrance fees are income for the cooperative, not member savings.)

### 10.2 Free savings

free savings = savings - self cover locked on the member's own open loans - amounts pledged (Accepted) for other members' open loans

An open loan is one with status Approved, Disbursed or Late. Free savings can never be negative; if a loss makes it so, the member shows 0.

### 10.3 Loan limit

limit = savings x multiplier - balance still owed on open loans

The multiplier is LOAN_MULTIPLIER, or LOAN_MULTIPLIER_GOOD for a member with a good record.

### 10.4 Eligibility

A member may apply when all of these are true:

1. Status is Active.
2. Months since Joined Date >= MIN_MEMBERSHIP_MONTHS.
3. No loan is Late or Defaulted.
4. Amount <= loan limit.
5. Months <= MAX_LOAN_MONTHS.
6. Monthly instalment <= MAX_INSTALLMENT_INCOME_RATIO x monthly income.

The app lists every rule that fails, so the member knows exactly why.

### 10.5 Security for the loan

self cover = the smaller of (free savings, amount)
guarantee required = amount - self cover

The sum of Accepted pledges must reach the guarantee required before the loan can move to Under Review. A guarantor can pledge at most their own free savings. At most MAX_GUARANTORS guarantors per loan.

Example with the default settings: Amina has 100,000 saved and nothing owed. Her limit is 300,000. She asks for 250,000. Her self cover is 100,000, so she needs guarantors for 150,000, for example Ben pledging 80,000 and Chloe pledging 70,000.

### 10.6 Good record (Sprint 4)

A member has a good record when, for the last GOOD_RECORD_MONTHS months, they made a verified saving each month and had no repayment more than 7 days late.

### 10.7 Instalment

Interest is charged on the reducing balance, with equal monthly instalments:

instalment = P x r / (1 - (1 + r)^-n)

P is the amount, r the monthly rate, n the months. With r = 0, instalment = P / n. Every amount is rounded to 2 decimals; the last instalment absorbs the rounding difference.

### 10.8 Recovery after default (follow-up ladder)

| Step | Days late | Action |
|---|---|---|
| 1 | 3 | Friendly reminder by email and WhatsApp |
| 2 | 7 | Call from a teller |
| 3 | 14 | Formal letter |
| 4 | 30 | Guarantors informed |
| 5 | 45 | Balance set off against the borrower's free savings |
| 6 | 60 | Remaining balance recovered from guarantors, in proportion to their pledges |
| 7 | 90 | Referral for legal action |

Every step is logged in FollowUps. The ladder is set out in the membership application, the loan agreement and the guarantor agreement, and each signer consents to it.

### 10.9 Exchange rates

1. The books are kept in one home currency (CURRENCY). Savings, loan limits, loans, guarantees and repayments are all in it, so a change in a rate never changes a member's balance or limit.
2. Managers can add a rate for any currency, as often as they like, with a start date. The rate in force on a date is the latest row for that currency whose Effective From is on or before that date. If two rows start on the same date, the one entered last wins.
3. A payment in another currency is converted at the rate in force on its payment date. The currency, the original amount and the rate are stored on the payment, so later rate changes never alter that payment or its receipt.
4. A payment in a currency with no rate in force is refused until a manager sets one.
5. Members can view their balances in another currency. That view uses today's rate, is labelled approximate, and is for display only.

---

## 11. Build sprints

| Sprint | Scope | Status |
|---|---|---|
| 1 | Sheet setup, Settings, membership application with e-signature and email code, staff login, approval, member ID and PIN, member account page, loan calculator | Built |
| 1.1 | Exchange rates (any currency, any number of changes, history kept), decimals setting, member view in another currency | Built |
| 2 | Contributions, payment codes, proof upload, verification queue, PDF receipts | Next |
| 3 | Loan application, guarantor requests and signing, approval, schedule | |
| 4 | Repayments, reminders, follow-up ladder, monthly statements, bank matching, good record | |
| 5 | Teller work queue, tickets and booked calls, committee dashboard | |
