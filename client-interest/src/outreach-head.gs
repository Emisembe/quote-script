// ════════════════════════════════════════════════════════════
//  EFIC OUTREACH  (file: Outreach.gs)
//
//  Adds to your Client Leads CRM, without changing how Code.gs works:
//   • Contacts tab   — potential clients who have not filled in the form
//                      yet (school friends, people you met, LinkedIn ...).
//                      Menu "Add a Contact" opens a form, so no typing in the tab.
//   • Batch emails   — one window: choose the kind of email (news, video,
//                      payment reminder), who gets it (leads by stage and
//                      status, contacts by group), write it once per
//                      language or let Google translate it, preview it,
//                      send a test to yourself, then send.
//   • Tokens         — {{Any Column Heading}} puts in that person's value,
//                      also for columns you add yourself.
//   • Languages      — each person gets the version in their language
//                      (form language, or the Contacts "Language" column).
//   • Daily limit    — when Gmail's daily limit is reached, the batch
//                      pauses, emails you, and carries on by itself when
//                      Gmail allows more (checked every hour) until everyone
//                      has it. You can also schedule a start time.
//   • Unsubscribe    — every newsletter has an Unsubscribe link. Replies to
//                      it land on the "Do Not Email" tab automatically.
//   • Email Log      — who got which email and when. Nobody gets the same
//                      campaign twice.
//   • Today tab      — follow-ups due or overdue, new leads nobody has
//                      contacted yet, and your email numbers.
//
//  HOW TO ADD OR UPDATE IT:
//   1. Extensions → Apps Script → open (or create with "+" → Script) the
//      file Outreach → select everything → paste this whole file → Save.
//   2. At the top, pick the function "setupOutreach" → Run → allow access.
//   3. Reload the Sheet. The menu "EFIC Outreach" is next to "CRM Setup".
//  No new deployment is needed: the website form is not affected.
//
//  NOTE: with an older Code.gs, "CRM Setup → 2. Set Up Report Triggers"
//  removes ALL triggers, including the one that shows the EFIC Outreach
//  menu (the new Code.gs keeps them). If the menu ever disappears, run
//  setupOutreach once more (step 2 above).
//  This file is built from client-interest/src (build_outreach.py).
// ════════════════════════════════════════════════════════════

const OUT_TAB_CONTACTS = 'Contacts';
const OUT_TAB_LOG      = 'Email Log';
const OUT_TAB_DNE      = 'Do Not Email';
const OUT_TAB_TODAY    = 'Today';

const OUT_CONTACT_HDRS = ['Contact ID', 'Added On', 'Full Name', 'Email', 'Phone', 'Company', 'Country', 'City',
  'Group', 'OK to Email (Yes/No)', 'Notes / Interests', 'Client Number', 'Last Emailed', 'Emails Sent', 'Language'];
const OUT_LOG_HDRS = ['Sent At', 'Campaign', 'Email', 'Name', 'From List', 'Reference', 'Result', 'Note'];
const OUT_DNE_HDRS = ['Email', 'Added On', 'Reason'];

// Emails left over each day for the form's own emails (client confirmation
// and new-lead alert), so a big batch never blocks a new enquiry.
const OUT_RESERVED_DAILY = 10;
const OUT_TIME_BUDGET_MS = 270000;          // stop a run after 4.5 minutes (Apps Script allows 6)
const OUT_TEST_MODE_MAX  = 3;               // with "Test Mode Email Override" set, send at most 3
const OUT_UNSUB_SUBJECT  = 'Unsubscribe EFIC emails';
const OUT_NAVY = '#14213D', OUT_GOLD = '#E7B165', OUT_OFFWHITE = '#F7F6F2', OUT_GREY = '#4A5568';


// ── MENU & SET-UP ───────────────────────────────────────────

function setupOutreach() {
  outGuard_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  outEnsureTab_(ss, OUT_TAB_CONTACTS, OUT_CONTACT_HDRS, [110, 140, 170, 220, 140, 160, 110, 110, 140, 130, 260, 170, 140, 90, 110]);
  outEnsureTab_(ss, OUT_TAB_LOG, OUT_LOG_HDRS, [150, 200, 220, 160, 90, 170, 90, 260]);
  outEnsureTab_(ss, OUT_TAB_DNE, OUT_DNE_HDRS, [240, 150, 260]);

  const con = ss.getSheetByName(OUT_TAB_CONTACTS);
  const rows = Math.max(con.getMaxRows() - 1, 1);
  con.getRange(2, 10, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
  con.getRange(2, 5, rows, 1).setNumberFormat('@');   // phone numbers stay as typed (+254 ..., 07...)

  // Same fix for the form's Phone column: new rows keep their + and leading 0.
  const sub = ss.getSheetByName(SHEET_SUBMISSIONS);
  if (sub) sub.getRange(2, 5, Math.max(sub.getMaxRows() - 1, 1), 1).setNumberFormat('@');

  // Menu on every open, as an installable trigger, so Code.gs's onOpen stays as it is.
  const has = ScriptApp.getProjectTriggers().some(function(t) { return t.getHandlerFunction() === 'outreachOnOpen'; });
  if (!has) ScriptApp.newTrigger('outreachOnOpen').forSpreadsheet(ss).onOpen().create();

  try { addOutreachMenu(); } catch (e) { /* run from the editor: the menu shows after a reload */ }
  if (outStoreGet_('job')) outEnsureContinueTrigger_();
  outSyncContacts_();
  outRefreshToday_(true);

  try {
    SpreadsheetApp.getUi().alert(
      'EFIC Outreach is ready\n\n' +
      '• Contacts tab: add potential clients any time (one per row). Set "OK to Email" to Yes once they agree to hear from you.\n' +
      '• Today tab: follow-ups due, new leads waiting, email numbers.\n' +
      '• Menu "EFIC Outreach → Add a Contact": a form for one person at a time.\n' +
      '• Menu "EFIC Outreach → Send Batch Email": news, videos and payment reminders, in any language, with {{column}} tokens.\n' +
      '• Contacts tab, last column "Language": EN, FR, DE, SW, AR ... (leads use their form language).\n\n' +
      'Reload the Sheet if you do not see the EFIC Outreach menu yet.');
  } catch (e) { /* no UI when run from the editor */ }
}

function outreachOnOpen(e) {
  try { addOutreachMenu(); } catch (err) { console.warn('Outreach menu: ' + err.message); }
  try { if (outStoreGet_('job')) outEnsureContinueTrigger_(); } catch (err) { console.warn('Batch trigger: ' + err.message); }
  try { outRefreshToday_(true); } catch (err) { console.warn('Today tab: ' + err.message); }
}

function addOutreachMenu() {
  SpreadsheetApp.getUi()
    .createMenu('EFIC Outreach')
    .addItem('Add a Contact...', 'openAddContact')
    .addItem('Send Batch Email...', 'openBatchEmail')
    .addItem('Batch Email Status', 'outreachJobMenu')
    .addItem('Refresh Today Tab', 'refreshTodayMenu')
    .addSeparator()
    .addItem('Add Email to Do-Not-Email List...', 'addDoNotEmailMenu')
    .addItem('Repair / Set Up Outreach', 'setupOutreach')
    .addToUi();
}

function openBatchEmail() {
  outGuard_();
  setupOutreachTabsQuiet_();
  outSyncContacts_();
  outScanUnsubscribes_();
  const html = HtmlService.createHtmlOutput(OUT_DIALOG_HTML).setWidth(1100).setHeight(760);
  SpreadsheetApp.getUi().showModalDialog(html, 'Send Batch Email');
}

function refreshTodayMenu() {
  outGuard_();
  outSyncContacts_();
  outScanUnsubscribes_();
  outRefreshToday_(false);
}

function addDoNotEmailMenu() {
  outGuard_();
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt('Do Not Email', 'Email address that should get no more batch emails:', ui.ButtonSet.OK_CANCEL);
  if (resp.getSelectedButton() !== ui.Button.OK) return;
  const email = outNormEmail_(resp.getResponseText());
  if (!outValidEmail_(email)) { ui.alert('That does not look like an email address. Nothing was changed.'); return; }
  const added = outAddDoNotEmail_(email, 'Added by hand');
  ui.alert(added ? email + ' will get no more batch emails.' : email + ' was already on the Do Not Email list.');
}


// ── TABS ────────────────────────────────────────────────────

function outEnsureTab_(ss, name, hdrs, widths) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, hdrs.length).setValues([hdrs])
      .setBackground(OUT_NAVY).setFontColor(OUT_GOLD).setFontWeight('bold');
    sh.setFrozenRows(1);
    (widths || []).forEach(function(w, i) { sh.setColumnWidth(i + 1, w); });
    return sh;
  }
  // An older tab: add headings that are missing (new columns go at the end), never move data.
  const have = sh.getRange(1, 1, 1, hdrs.length).getValues()[0];
  hdrs.forEach(function(h, i) {
    if (!String(have[i] || '').trim()) {
      sh.getRange(1, i + 1).setValue(h).setBackground(OUT_NAVY).setFontColor(OUT_GOLD).setFontWeight('bold');
    }
  });
  return sh;
}

function setupOutreachTabsQuiet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  outEnsureTab_(ss, OUT_TAB_CONTACTS, OUT_CONTACT_HDRS);
  outEnsureTab_(ss, OUT_TAB_LOG, OUT_LOG_HDRS);
  outEnsureTab_(ss, OUT_TAB_DNE, OUT_DNE_HDRS);
}

function outRows_(name, cols) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) return [];
  const last = sh.getLastRow();
  return last > 1 ? sh.getRange(2, 1, last - 1, cols).getValues() : [];
}


// ── SMALL HELPERS ───────────────────────────────────────────

function outNormEmail_(v) { return String(v || '').trim().toLowerCase(); }
function outValidEmail_(e) { return /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(e); }
function outClean_(v, max) {
  return String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}
function outEsc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function outList_(key, fallback) {
  return (getSettingValue(key) || fallback).split(',').map(function(s) { return s.trim(); }).filter(Boolean);
}
function outTz_() { return getSettingValue('Timezone') || 'Europe/Berlin'; }
function outDay_(v, tz) {
  // A date cell, or the form's "yyyy-mm-dd" text, as "yyyy-MM-dd"; '' if there is none.
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  const m = String(v || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
function outDaysBetween_(a, b) {   // "yyyy-MM-dd" strings; b - a in whole days
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) -
                     Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
}
function outOwnerEmail_() {
  try { return outNormEmail_(Session.getEffectiveUser().getEmail()); } catch (e) { return ''; }
}


// ── DO NOT EMAIL ────────────────────────────────────────────

// Everyone who must not get a batch email: the Do Not Email tab, plus anyone
// marked "Unsubscribed = Yes" on your existing Marketing tab.
function outBlockedSet_() {
  const set = {};
  outRows_(OUT_TAB_DNE, 1).forEach(function(r) { const e = outNormEmail_(r[0]); if (e) set[e] = true; });
  outRows_(SHEET_MARKETING, 5).forEach(function(r) {
    if (String(r[4]).trim() === 'Yes') { const e = outNormEmail_(r[2]); if (e) set[e] = true; }
  });
  return set;
}

function outAddDoNotEmail_(email, reason) {
  setupOutreachTabsQuiet_();
  email = outNormEmail_(email);
  if (!email || outBlockedSet_()[email]) return false;
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_DNE).appendRow([email, new Date(), reason || '']);
  return true;
}

// Replies to the Unsubscribe link arrive with a fixed subject; their senders
// go onto Do Not Email. Quietly does nothing if Gmail can't be read.
function outScanUnsubscribes_() {
  let added = 0;
  try {
    const own = outOwnerEmail_();
    const threads = GmailApp.search('subject:"' + OUT_UNSUB_SUBJECT + '" newer_than:365d', 0, 100);
    threads.forEach(function(t) {
      t.getMessages().forEach(function(m) {
        const from = String(m.getFrom() || '');
        const hit = from.match(/<([^>]+)>/);
        const email = outNormEmail_(hit ? hit[1] : from);
        if (email && email !== own && outValidEmail_(email) && outAddDoNotEmail_(email, 'Replied "Unsubscribe"')) added++;
      });
    });
  } catch (e) {
    console.warn('Unsubscribe scan skipped: ' + e.message);
  }
  return added;
}


// ── CONTACTS ────────────────────────────────────────────────

// Fills in a Contact ID and "Added On" for new rows, and the Client Number
// for contacts who have since filled in the form.
function outSyncContacts_() {
  const ss  = SpreadsheetApp.getActiveSpreadsheet();
  const con = ss.getSheetByName(OUT_TAB_CONTACTS);
  if (!con || con.getLastRow() < 2) return;
  const rows = con.getRange(2, 1, con.getLastRow() - 1, 12).getValues();

  const leadByEmail = {};
  outRows_(SHEET_SUBMISSIONS, 4).forEach(function(r) {
    const e = outNormEmail_(r[3]);
    if (e && !leadByEmail[e]) leadByEmail[e] = String(r[0]);
  });

  let maxId = 0;
  rows.forEach(function(r) { const m = String(r[0]).match(/^CON-(\d+)$/); if (m) maxId = Math.max(maxId, +m[1]); });

  // Worked out in memory, then written in one go per column (writing row by
  // row is slow when you paste hundreds of contacts at once).
  const idCols = rows.map(function(r) { return [r[0], r[1]]; });
  const leadCol = rows.map(function(r) { return [r[11]]; });
  let idDirty = false, leadDirty = false;
  rows.forEach(function(r, i) {
    const hasPerson = String(r[2]).trim() || String(r[3]).trim();
    if (!hasPerson) return;
    if (!String(r[0]).trim()) {
      maxId++;
      idCols[i] = ['CON-' + ('000' + maxId).slice(-4), r[1] || new Date()];
      idDirty = true;
    }
    const lead = leadByEmail[outNormEmail_(r[3])];
    if (lead && String(r[11]).trim() !== lead) { leadCol[i] = [lead]; leadDirty = true; }
  });
  if (idDirty) con.getRange(2, 1, idCols.length, 2).setValues(idCols);
  if (leadDirty) con.getRange(2, 12, leadCol.length, 1).setValues(leadCol);
}


