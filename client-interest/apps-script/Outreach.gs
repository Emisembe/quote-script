// ════════════════════════════════════════════════════════════
//  EFIC OUTREACH  (new file: Outreach.gs)
//
//  Adds to your Client Leads CRM, without changing Code.gs:
//   • Contacts tab   — potential clients who have not filled in the form
//                      yet (school friends, people you met, LinkedIn ...)
//   • Batch emails   — one window: choose who gets it (leads by stage and
//                      status, contacts by group), write it, preview it,
//                      send a test to yourself, then send to everyone.
//                      Same branded header/footer as your other emails.
//   • Unsubscribe    — every email has an Unsubscribe link. Replies to it
//                      land on the "Do Not Email" tab automatically.
//   • Email Log      — who got which email and when. A batch never sends
//                      the same campaign to the same person twice, so if it
//                      stops (daily Gmail limit), run it again tomorrow.
//   • Today tab      — what needs you today: follow-ups that are due or
//                      overdue, new leads nobody has contacted yet, and
//                      your email numbers. Refreshes when the sheet opens.
//
//  HOW TO ADD IT (one time):
//   1. Extensions → Apps Script → "+" next to Files → Script → name it
//      Outreach → paste this whole file → Save.
//   2. At the top, pick the function "setupOutreach" → Run → allow access.
//   3. Go back to the Sheet and reload it. A new menu "EFIC Outreach"
//      appears next to "CRM Setup".
//  No new deployment is needed: the website form is not affected.
//
//  NOTE: "CRM Setup → 2. Set Up Report Triggers" removes ALL triggers,
//  including the one that shows the EFIC Outreach menu. If the menu ever
//  disappears, run setupOutreach once more (step 2 above).
// ════════════════════════════════════════════════════════════

const OUT_TAB_CONTACTS = 'Contacts';
const OUT_TAB_LOG      = 'Email Log';
const OUT_TAB_DNE      = 'Do Not Email';
const OUT_TAB_TODAY    = 'Today';

const OUT_CONTACT_HDRS = ['Contact ID', 'Added On', 'Full Name', 'Email', 'Phone', 'Company', 'Country', 'City',
  'Group', 'OK to Email (Yes/No)', 'Notes / Interests', 'Client Number', 'Last Emailed', 'Emails Sent'];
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
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  outEnsureTab_(ss, OUT_TAB_CONTACTS, OUT_CONTACT_HDRS, [110, 140, 170, 220, 140, 160, 110, 110, 140, 130, 260, 170, 140, 90]);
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
  outSyncContacts_();
  refreshToday(true);

  try {
    SpreadsheetApp.getUi().alert(
      'EFIC Outreach is ready\n\n' +
      '• Contacts tab: add potential clients any time (one per row). Set "OK to Email" to Yes once they agree to hear from you.\n' +
      '• Today tab: follow-ups due, new leads waiting, email numbers.\n' +
      '• Menu "EFIC Outreach → Send Batch Email" sends to leads and contacts.\n\n' +
      'Reload the Sheet if you do not see the EFIC Outreach menu yet.');
  } catch (e) { /* no UI when run from the editor */ }
}

function outreachOnOpen(e) {
  try { addOutreachMenu(); } catch (err) { console.warn('Outreach menu: ' + err.message); }
  try { refreshToday(true); } catch (err) { console.warn('Today tab: ' + err.message); }
}

function addOutreachMenu() {
  SpreadsheetApp.getUi()
    .createMenu('EFIC Outreach')
    .addItem('Send Batch Email...', 'openBatchEmail')
    .addItem('Refresh Today Tab', 'refreshTodayMenu')
    .addSeparator()
    .addItem('Add Email to Do-Not-Email List...', 'addDoNotEmailMenu')
    .addItem('Repair / Set Up Outreach', 'setupOutreach')
    .addToUi();
}

function openBatchEmail() {
  setupOutreachTabsQuiet_();
  outSyncContacts_();
  outScanUnsubscribes_();
  const html = HtmlService.createHtmlOutput(OUT_DIALOG_HTML).setWidth(1000).setHeight(700);
  SpreadsheetApp.getUi().showModalDialog(html, 'Send Batch Email');
}

function refreshTodayMenu() {
  outSyncContacts_();
  outScanUnsubscribes_();
  refreshToday(false);
}

function addDoNotEmailMenu() {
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
  }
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

  rows.forEach(function(r, i) {
    const hasPerson = String(r[2]).trim() || String(r[3]).trim();
    if (!hasPerson) return;
    const rowNo = i + 2;
    if (!String(r[0]).trim()) {
      maxId++;
      con.getRange(rowNo, 1, 1, 2).setValues([['CON-' + ('000' + maxId).slice(-4), r[1] || new Date()]]);
    }
    const lead = leadByEmail[outNormEmail_(r[3])];
    if (lead && String(r[11]).trim() !== lead) con.getRange(rowNo, 12).setValue(lead);
  });
}


// ── WHO GETS THE EMAIL ──────────────────────────────────────

// sel: { leads, stages[], statuses[], contacts, groups[] }
// Returns everyone who would get the email, once each (by email address),
// plus counts of who was left out and why.
function outAudience_(sel) {
  sel = sel || {};
  const blocked = outBlockedSet_();
  const seen = {}, list = [];
  const skipped = { noConsent: 0, notOk: 0, unsubscribed: 0, badEmail: 0, duplicate: 0 };
  const firstStage = outList_('Pipeline Stages', DEFAULT_PIPELINE_STAGES)[0] || '';
  const stages   = sel.stages   || [];
  const statuses = sel.statuses || [];
  const groups   = sel.groups   || [];

  function take(email, name, from, ref, rowNo, consentOk) {
    if (!outValidEmail_(email))   { skipped.badEmail++; return; }
    if (!consentOk)               { if (from === 'Lead') skipped.noConsent++; else skipped.notOk++; return; }
    if (blocked[email])           { skipped.unsubscribed++; return; }
    if (seen[email])              { skipped.duplicate++; return; }
    seen[email] = true;
    list.push({ email: email, name: String(name || '').trim(), from: from, ref: String(ref || ''), row: rowNo });
  }

  if (sel.leads) {
    outRows_(SHEET_SUBMISSIONS, 19).forEach(function(r, i) {
      const stage  = String(r[17] || '').trim() || firstStage;
      const status = String(r[18] || '').trim() || 'New';
      if (stages.indexOf(stage) === -1 || statuses.indexOf(status) === -1) return;   // not chosen
      take(outNormEmail_(r[3]), r[2], 'Lead', r[0], i + 2, String(r[16]).trim() === 'Yes');
    });
  }
  if (sel.contacts) {
    outRows_(OUT_TAB_CONTACTS, 12).forEach(function(r, i) {
      if (!String(r[2]).trim() && !String(r[3]).trim()) return;                     // empty row
      const group = String(r[8] || '').trim() || '(no group)';
      if (groups.indexOf(group) === -1) return;                                      // not chosen
      take(outNormEmail_(r[3]), r[2], 'Contact', r[0], i + 2, String(r[9]).trim() === 'Yes');
    });
  }
  return { list: list, skipped: skipped };
}

function outSentSet_(campaign) {
  const set = {};
  const name = String(campaign || '').trim().toLowerCase();
  outRows_(OUT_TAB_LOG, 7).forEach(function(r) {
    if (String(r[1]).trim().toLowerCase() === name && String(r[6]) === 'Sent') set[outNormEmail_(r[2])] = true;
  });
  return set;
}

function outQuotaLeft_() {
  return Math.max(0, MailApp.getRemainingDailyQuota() - OUT_RESERVED_DAILY);
}


// ── THE EMAIL ───────────────────────────────────────────────

function outCleanDraft_(d) {
  d = d || {};
  return {
    campaign: outClean_(d.campaign, 80),
    subject:  outClean_(d.subject, 150),
    body:     outClean_(d.body, 10000),
    btnText:  outClean_(d.btnText, 40),
    btnUrl:   outClean_(d.btnUrl, 500),
    leads:    !!d.leads,
    contacts: !!d.contacts,
    stages:   (d.stages   || []).slice(0, 30).map(function(s) { return outClean_(s, 80); }),
    statuses: (d.statuses || []).slice(0, 30).map(function(s) { return outClean_(s, 80); }),
    groups:   (d.groups   || []).slice(0, 50).map(function(s) { return outClean_(s, 80); })
  };
}

// Plain text → email HTML. A blank line starts a new paragraph, lines that
// start with "- " become a bullet list, and web links become clickable.
function outTextToHtml_(text) {
  const linkify = function(s) {
    return s.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g,
      '<a href="$1" style="color:' + OUT_NAVY + ';font-weight:bold;">$1</a>');
  };
  return String(text).replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(function(block) {
    const lines = block.split('\n').filter(function(l) { return l.trim(); });
    if (!lines.length) return '';
    if (lines.every(function(l) { return /^\s*[-*]\s+/.test(l); })) {
      return '<ul style="margin:0 0 16px;padding-left:22px;">' + lines.map(function(l) {
        return '<li style="margin:0 0 6px;">' + linkify(outEsc_(l.replace(/^\s*[-*]\s+/, ''))) + '</li>';
      }).join('') + '</ul>';
    }
    return '<p style="margin:0 0 16px;">' + lines.map(function(l) { return linkify(outEsc_(l)); }).join('<br>') + '</p>';
  }).join('');
}

function outPersonal_(s, name) {
  const full  = name || 'there';
  const first = name ? name.split(/\s+/)[0] : 'there';
  return String(s).split('{{Name}}').join(full).split('{{FirstName}}').join(first);
}

function outRenderEmail_(d, person, brand) {
  const name = person ? person.name : '';
  const body = outTextToHtml_(outPersonal_(d.body, name));
  const button = d.btnText && /^https?:\/\/\S+$/.test(d.btnUrl)
    ? '<div style="margin:24px 0 8px;"><a href="' + outEsc_(d.btnUrl) + '" style="display:inline-block;background:' + OUT_GOLD +
      ';color:' + OUT_NAVY + ';padding:13px 26px;border-radius:4px;font-weight:bold;text-decoration:none;">' + outEsc_(d.btnText) + '</a></div>'
    : '';
  const unsubTo = outOwnerEmail_() || brand.supportEmail || '';
  const unsub = unsubTo
    ? '<a href="mailto:' + outEsc_(unsubTo) + '?subject=' + encodeURIComponent(OUT_UNSUB_SUBJECT) +
      '" style="color:' + OUT_GREY + ';text-decoration:underline;">Unsubscribe</a>'
    : 'reply with the word Unsubscribe';
  const optOut =
    '<div style="padding:14px 30px 18px;border-top:1px solid #ECECEE;font-size:11.5px;line-height:1.5;color:' + OUT_GREY + ';">' +
    'You are getting this email because you contacted ' + outEsc_(brand.orgName) + ' or we know each other. ' +
    'Prefer not to get these emails? ' + unsub + ' and we will take you off the list.</div>';
  const inner = '<div style="padding:32px 30px 20px;font-size:15px;line-height:1.6;color:#2D3748;">' + body + button + '</div>' + optOut;
  return wrapEmail(inner, brand, 600);
}

function outPlainText_(d, name) {
  return outPersonal_(d.body, name) + (d.btnText && d.btnUrl ? '\n\n' + d.btnText + ': ' + d.btnUrl : '') +
    '\n\n--\nPrefer not to get these emails? Reply with the subject "' + OUT_UNSUB_SUBJECT + '".';
}

function outSaveDraft_(d) {
  try { PropertiesService.getDocumentProperties().setProperty('outreachDraft', JSON.stringify(d)); } catch (e) { /* not important */ }
}


// ── CALLED FROM THE BATCH EMAIL WINDOW ─────────────────────

function outreachDialogData() {
  const stages   = outList_('Pipeline Stages', DEFAULT_PIPELINE_STAGES);
  const statuses = outList_('Status Options', DEFAULT_STATUS_OPTIONS);
  const groupCount = {};
  outRows_(OUT_TAB_CONTACTS, 9).forEach(function(r) {
    if (!String(r[2]).trim() && !String(r[3]).trim()) return;
    const g = String(r[8] || '').trim() || '(no group)';
    groupCount[g] = (groupCount[g] || 0) + 1;
  });
  let draft = null;
  try { draft = JSON.parse(PropertiesService.getDocumentProperties().getProperty('outreachDraft') || 'null'); } catch (e) { draft = null; }
  return {
    stages: stages,
    statuses: statuses,
    groups: Object.keys(groupCount).sort().map(function(g) { return { name: g, count: groupCount[g] }; }),
    draft: draft,
    owner: outOwnerEmail_(),
    testMode: getSettingValue('Test Mode Email Override'),
    quota: outQuotaLeft_(),
    suggested: 'Newsletter ' + Utilities.formatDate(new Date(), outTz_(), 'MMMM yyyy')
  };
}

function outreachCount(sel) {
  const d = outCleanDraft_(sel);
  const aud = outAudience_(d);
  const sent = d.campaign ? outSentSet_(d.campaign) : {};
  const left = aud.list.filter(function(p) { return !sent[p.email]; });
  return {
    ready: left.length,
    alreadySent: aud.list.length - left.length,
    leads: left.filter(function(p) { return p.from === 'Lead'; }).length,
    contacts: left.filter(function(p) { return p.from === 'Contact'; }).length,
    skipped: aud.skipped,
    quota: outQuotaLeft_()
  };
}

function outreachPreview(draft) {
  const d = outCleanDraft_(draft);
  outSaveDraft_(d);
  const sample = outAudience_(d).list[0];
  return {
    subject: outPersonal_(d.subject, sample ? sample.name : 'Jane Doe'),
    html: outRenderEmail_(d, sample || { name: 'Jane Doe' }, getEmailBranding()),
    sampleName: sample ? sample.name || sample.email : 'Jane Doe (example)'
  };
}

function outreachSendTest(draft) {
  const d = outCleanDraft_(draft);
  if (!d.subject || !d.body) return { ok: false, msg: 'Write a subject and a message first.' };
  const to = getSettingValue('Test Mode Email Override') || outOwnerEmail_();
  if (!to) return { ok: false, msg: 'No address found to send the test to.' };
  const brand = getEmailBranding();
  const sample = outAudience_(d).list[0] || { name: 'Jane Doe' };
  GmailApp.sendEmail(to, '[TEST] ' + outPersonal_(d.subject, sample.name), outPlainText_(d, sample.name),
    { htmlBody: outRenderEmail_(d, sample, brand), name: brand.orgName });
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_LOG)
    .appendRow([new Date(), d.campaign, to, sample.name, 'Test', '', 'Test', 'Test copy']);
  return { ok: true, msg: 'Test sent to ' + to + '. Check your inbox.' };
}

function outreachSend(draft) {
  const d = outCleanDraft_(draft);
  if (!d.campaign) return { ok: false, msg: 'Give this email a campaign name first.' };
  if (!d.subject || !d.body) return { ok: false, msg: 'Write a subject and a message first.' };
  if (!d.leads && !d.contacts) return { ok: false, msg: 'Choose who gets the email first.' };
  if (d.btnText && !/^https?:\/\/\S+$/.test(d.btnUrl)) return { ok: false, msg: 'The button link must start with https://' };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, msg: 'Another batch is sending right now. Try again in a few minutes.' };
  try {
    outSaveDraft_(d);
    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const log   = ss.getSheetByName(OUT_TAB_LOG);
    const con   = ss.getSheetByName(OUT_TAB_CONTACTS);
    const brand = getEmailBranding();
    const testMode = !!getSettingValue('Test Mode Email Override');
    const sent  = outSentSet_(d.campaign);
    const todo  = outAudience_(d).list.filter(function(p) { return !sent[p.email]; });
    const start = Date.now();
    let quota = outQuotaLeft_();
    let done = 0, failed = 0, stop = '';

    for (let i = 0; i < todo.length; i++) {
      if (testMode && done >= OUT_TEST_MODE_MAX) { stop = 'test'; break; }
      if (quota <= 0) { stop = 'quota'; break; }
      if (Date.now() - start > OUT_TIME_BUDGET_MS) { stop = 'time'; break; }
      const p = todo[i];
      try {
        sendEmailSafe(p.email, outPersonal_(d.subject, p.name), outPlainText_(d, p.name),
          { htmlBody: outRenderEmail_(d, p, brand), name: brand.orgName });
        quota--; done++;
        // Test mode: the email went to your override address, so it is logged as a test
        // and the real person will still get it when you send for real.
        log.appendRow([new Date(), d.campaign, p.email, p.name, p.from, p.ref, testMode ? 'Test' : 'Sent', testMode ? 'Test Mode Override' : '']);
        if (!testMode && p.from === 'Contact' && con) {
          const n = Number(con.getRange(p.row, 14).getValue()) || 0;
          con.getRange(p.row, 13, 1, 2).setValues([[new Date(), n + 1]]);
        }
      } catch (err) {
        failed++;
        log.appendRow([new Date(), d.campaign, p.email, p.name, p.from, p.ref, 'Failed', outClean_(err.message, 200)]);
      }
    }

    const left = todo.length - done - failed;
    let msg = (testMode ? 'TEST MODE: ' + done + ' email(s) went to your Test Mode Override address, not to clients.' : 'Sent: ' + done + '.');
    if (failed) msg += ' Failed: ' + failed + ' (see the Email Log tab).';
    if (left > 0 && stop === 'quota') msg += ' ' + left + ' still to go: Gmail\'s daily limit is reached. Open this window tomorrow and click Send again with the same campaign name; it carries on where it stopped.';
    if (left > 0 && stop === 'time')  msg += ' ' + left + ' still to go: click Send again (same campaign name) to continue.';
    if (left > 0 && stop === 'test')  msg += ' Clear "Test Mode Email Override" on the Settings tab to send for real.';
    if (left <= 0 && !testMode) msg += ' Everyone you chose has this email now.';
    try { refreshToday(true); } catch (e) { /* the Today tab can wait */ }
    return { ok: true, msg: msg, sent: done, failed: failed, left: Math.max(left, 0), testMode: testMode };
  } finally {
    lock.releaseLock();
  }
}


// ── TODAY TAB  (what needs you today) ──────────────────────

function refreshToday(silent) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(OUT_TAB_TODAY);
  if (!sh) sh = ss.insertSheet(OUT_TAB_TODAY, 0);
  sh.clear();

  const tz = outTz_();
  const now = new Date();
  const today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const subs = outRows_(SHEET_SUBMISSIONS, 21);
  const active = subs.filter(function(r) {
    const s = String(r[18] || '').trim() || 'New';
    return s !== STATUS_LOST && s !== STATUS_DONE;
  });
  const comm = function(v) { return (typeof COMM_METHOD_LABELS !== 'undefined' && COMM_METHOD_LABELS[v]) || v || ''; };

  // Follow-ups: overdue first, then today, then the next 7 days.
  const follow = [];
  let overdue = 0, dueToday = 0, next7 = 0, noDate = 0;
  active.forEach(function(r) {
    const day = outDay_(r[12], tz);
    if (!day) { noDate++; return; }
    const diff = outDaysBetween_(today, day);
    if (diff < 0) overdue++; else if (diff === 0) dueToday++; else if (diff <= 7) next7++; else return;
    follow.push([day, diff < 0 ? (-diff) + ' days late' : diff === 0 ? 'Today' : 'In ' + diff + ' days',
      r[0], r[2], r[17], String(r[18] || '') || 'New', comm(r[11]), String(r[4]), r[3]]);
  });
  follow.sort(function(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

  // New leads nobody has picked up yet (Status still "New"), oldest first.
  const waiting = active.filter(function(r) { return (String(r[18] || '').trim() || 'New') === 'New'; })
    .map(function(r) {
      const got = outDay_(r[1], tz);
      return [got, got ? outDaysBetween_(got, today) + ' days' : '', r[0], r[2], r[6], String(r[9]).slice(0, 80), comm(r[11]), String(r[4]), r[3]];
    })
    .sort(function(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

  // Email numbers.
  const contacts = outRows_(OUT_TAB_CONTACTS, 12).filter(function(r) { return String(r[2]).trim() || String(r[3]).trim(); });
  const okContacts = contacts.filter(function(r) { return String(r[9]).trim() === 'Yes'; }).length;
  const turned = contacts.filter(function(r) { return String(r[11]).trim(); }).length;
  const logRows = outRows_(OUT_TAB_LOG, 7);
  const d30 = new Date(now.getTime() - 30 * 86400000);
  const sent30 = logRows.filter(function(r) { return r[6] === 'Sent' && new Date(r[0]) >= d30; }).length;
  const blocked = outRows_(OUT_TAB_DNE, 1).length;
  const camp = {};
  logRows.forEach(function(r) {
    if (r[6] === 'Test') return;
    const k = String(r[1]); camp[k] = camp[k] || { sent: 0, failed: 0, last: null };
    if (r[6] === 'Sent') camp[k].sent++; else camp[k].failed++;
    const t = new Date(r[0]); if (!camp[k].last || t > camp[k].last) camp[k].last = t;
  });
  const campRows = Object.keys(camp).map(function(k) {
    return [k, camp[k].sent, camp[k].failed, Utilities.formatDate(camp[k].last, tz, 'dd MMM yyyy HH:mm')];
  }).sort(function(a, b) { return a[3] < b[3] ? 1 : -1; }).slice(0, 8);

  // ── Layout ──
  const W = 9;
  sh.getRange(1, 1, 1, W).setValue('Today  |  ' + Utilities.formatDate(now, tz, 'EEEE, dd MMMM yyyy'))
    .setFontSize(18).setFontWeight('bold').setFontColor(OUT_NAVY);
  sh.getRange(2, 1, 1, W)
    .setValue('What needs you today. Updates when you open the Sheet, or via EFIC Outreach -> Refresh Today Tab. Last update ' +
      Utilities.formatDate(now, tz, 'HH:mm') + '.')
    .setFontColor(OUT_GREY).setFontSize(10);

  const kpis = [
    ['Overdue follow-ups', overdue], ['Follow-ups today', dueToday], ['Next 7 days', next7],
    ['New leads waiting', waiting.length], ['Active leads, no follow-up date', noDate],
    ['Contacts OK to email', okContacts + ' / ' + contacts.length], ['Contacts now leads', turned],
    ['Emails sent (30 days)', sent30], ['Do Not Email', blocked]
  ];
  sh.getRange(4, 1, 1, W).setValues([kpis.map(function(k) { return k[0]; })])
    .setFontSize(9).setFontWeight('bold').setFontColor(OUT_GREY).setWrap(true);
  sh.getRange(5, 1, 1, W).setValues([kpis.map(function(k) { return k[1]; })])
    .setFontSize(22).setFontWeight('bold').setFontColor(OUT_NAVY).setHorizontalAlignment('left');
  sh.getRange(4, 1, 2, W).setBackground(OUT_OFFWHITE);
  sh.setRowHeight(5, 42);

  let row = 7;
  function section(title, hdrs, data, empty) {
    sh.getRange(row, 1, 1, W).setValue(title).setFontSize(13).setFontWeight('bold').setFontColor(OUT_NAVY);
    row++;
    sh.getRange(row, 1, 1, hdrs.length).setValues([hdrs]).setBackground(OUT_NAVY).setFontColor(OUT_GOLD).setFontWeight('bold');
    row++;
    if (!data.length) {
      sh.getRange(row, 1, 1, W).setValue(empty).setFontColor(OUT_GREY);
      row += 2;
      return row - 2;
    }
    const shown = data.slice(0, 40);
    sh.getRange(row, 1, shown.length, hdrs.length).setNumberFormat('@').setValues(shown);
    const first = row;
    row += shown.length;
    if (data.length > shown.length) {
      sh.getRange(row, 1, 1, W).setValue('+ ' + (data.length - shown.length) + ' more on the Submissions tab').setFontColor(OUT_GREY);
      row++;
    }
    row++;
    return first;
  }

  const fFirst = section('Follow-ups due  (overdue first, then the next 7 days)',
    ['Follow-Up Date', 'When', 'Client Number', 'Name', 'Stage', 'Status', 'Contact By', 'Phone', 'Email'],
    follow, 'Nothing due. Well done.');
  follow.slice(0, 40).forEach(function(f, i) {
    if (/late/.test(f[1])) sh.getRange(fFirst + i, 1, 1, W).setFontWeight('bold').setBackground(OUT_OFFWHITE);
  });
  section('New leads waiting for a first reply  (Status is still "New", oldest first)',
    ['Received', 'Waiting', 'Client Number', 'Name', 'Country', 'Services', 'Contact By', 'Phone', 'Email'],
    waiting, 'No new leads waiting.');
  section('Recent batch emails', ['Campaign', 'Sent', 'Failed', 'Last Sent'], campRows,
    'No batch emails yet. Use EFIC Outreach -> Send Batch Email.');

  [120, 110, 170, 170, 150, 120, 110, 140, 220].forEach(function(w, i) { sh.setColumnWidth(i + 1, w); });
  sh.setFrozenRows(5);
  if (!silent) {
    try { SpreadsheetApp.getUi().alert('Today tab updated.'); } catch (e) { /* no UI */ }
  }
  return { overdue: overdue, dueToday: dueToday, next7: next7, waiting: waiting.length, noDate: noDate, sent30: sent30 };
}


// ── THE BATCH EMAIL WINDOW (HTML) ──────────────────────────

const OUT_DIALOG_HTML = [
'<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8">',
'<style>',
'*{box-sizing:border-box}body{margin:0;font:14px/1.45 Calibri,Arial,sans-serif;color:#14213D;background:#F7F6F2}',
'.wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;padding:14px;height:100vh}',
'.col{overflow:auto;min-width:0}.card{background:#fff;border:1px solid #E2DFD6;border-top:3px solid #14213D;padding:14px 16px;margin:0 0 12px}',
'h2{font:700 15px Montserrat,Arial,sans-serif;margin:0 0 10px}h2 span{display:inline-block;width:22px;height:22px;border-radius:50%;background:#14213D;color:#fff;text-align:center;line-height:22px;font-size:12px;margin-right:6px}',
'label{display:block;font-weight:700;font-size:12.5px;margin:10px 0 4px}small,.hint{color:#4A5568;font-size:12px;font-weight:400}',
'input[type=text],textarea{width:100%;font:15px Calibri,Arial,sans-serif;padding:8px 10px;border:1px solid #CFCBBF;border-radius:3px;color:#14213D;background:#fff}',
'input:focus,textarea:focus{outline:2px solid #E7B165;border-color:#14213D}textarea{height:210px;resize:vertical}',
'.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{display:flex;align-items:center;gap:5px;border:1px solid #CFCBBF;border-radius:3px;padding:5px 8px;font-size:12.5px;background:#fff;cursor:pointer;font-weight:400;margin:0}',
'.chip input{margin:0}.box{border-left:3px solid #E7B165;padding:4px 0 4px 10px;margin:8px 0}.top{display:flex;align-items:center;gap:8px;font-weight:700;margin:0}',
'.count{background:#14213D;color:#fff;padding:12px 14px;margin:0 0 10px;font-size:13px}.count b{color:#E7B165;font-size:22px;font-family:Montserrat,Arial,sans-serif}',
'.btns{display:flex;gap:8px;flex-wrap:wrap}button{font:700 14px Montserrat,Arial,sans-serif;padding:11px 16px;border-radius:3px;cursor:pointer;border:2px solid #14213D}',
'.gold{background:#E7B165;color:#14213D;border-color:#E7B165}.line{background:#fff;color:#14213D}button:disabled{opacity:.5;cursor:default}',
'button:focus-visible{outline:3px solid #14213D;outline-offset:2px}',
'.msg{margin:10px 0 0;padding:10px 12px;border:1px solid #C9924A;background:#fff;display:none}.msg.show{display:block}.msg.bad:before{content:"!";display:inline-block;width:18px;height:18px;border-radius:50%;background:#14213D;color:#fff;text-align:center;font-weight:700;margin-right:6px;line-height:18px}',
'.pv{background:#fff;border:1px solid #E2DFD6}.pvhead{padding:8px 12px;border-bottom:1px solid #E2DFD6;font-size:12.5px;color:#4A5568}.pvhead b{color:#14213D}',
'iframe{width:100%;height:470px;border:0;display:block}.tok{font-family:Consolas,monospace;background:#F7F6F2;padding:0 4px}',
'</style></head><body><div class="wrap"><div class="col">',
'<div class="card"><h2><span>1</span>Who gets it</h2>',
'<div class="box"><label class="top"><input type="checkbox" id="useLeads" checked> Leads from your website form</label>',
'<label>Stage</label><div class="chips" id="stages"></div><label>Status</label><div class="chips" id="statuses"></div>',
'<div class="hint">Only leads who ticked the GDPR consent box.</div></div>',
'<div class="box"><label class="top"><input type="checkbox" id="useContacts" checked> Contacts tab (potential clients)</label>',
'<label>Group</label><div class="chips" id="groups"></div><div class="hint">Only contacts with "OK to Email" = Yes.</div></div></div>',
'<div class="card"><h2><span>2</span>Your email</h2>',
'<label for="campaign">Campaign name <small>(same name = carry on where it stopped; new name = new email for everyone)</small></label><input type="text" id="campaign" maxlength="80">',
'<label for="subject">Subject</label><input type="text" id="subject" maxlength="150">',
'<label for="body">Message <small>Blank line = new paragraph. Start a line with "- " for a bullet. <span class="tok">{{FirstName}}</span> or <span class="tok">{{Name}}</span> = the person\'s name.</small></label>',
'<textarea id="body" maxlength="10000"></textarea>',
'<label for="btnText">Button <small>(optional)</small></label><div style="display:grid;grid-template-columns:1fr 2fr;gap:6px"><input type="text" id="btnText" maxlength="40" placeholder="Button text"><input type="text" id="btnUrl" maxlength="500" placeholder="https://..."></div>',
'</div></div><div class="col">',
'<div class="count" id="count">Counting...</div>',
'<div class="pv"><div class="pvhead">Preview for <b id="pvName">...</b> &nbsp;|&nbsp; Subject: <b id="pvSubject"></b></div><iframe id="pv" title="Email preview"></iframe></div>',
'<div class="card" style="margin-top:12px"><div class="btns"><button class="line" id="test">Send a test to me</button><button class="gold" id="send">Send</button><button class="line" id="close">Close</button></div>',
'<div class="msg" id="msg" role="status" aria-live="polite"></div></div>',
'</div></div>',
'<script>',
'(function(){',
'var D=null,lastCount=null,confirmArmed=false,tCount=null,tPrev=null;',
'function $(id){return document.getElementById(id)}',
'function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}',
'function chips(el,items,checked){el.innerHTML=items.map(function(it){var n=typeof it==="string"?it:it.name,c=typeof it==="string"?"":" ("+it.count+")";return "<label class=\\"chip\\"><input type=\\"checkbox\\" value=\\""+esc(n)+"\\""+(checked(n)?" checked":"")+"> "+esc(n)+c+"</label>"}).join("")||"<span class=\\"hint\\">None yet. Add people on the Contacts tab.</span>"}',
'function ticked(el){return Array.prototype.slice.call(el.querySelectorAll("input:checked")).map(function(i){return i.value})}',
'function draft(){return{campaign:$("campaign").value,subject:$("subject").value,body:$("body").value,btnText:$("btnText").value,btnUrl:$("btnUrl").value,leads:$("useLeads").checked,contacts:$("useContacts").checked,stages:ticked($("stages")),statuses:ticked($("statuses")),groups:ticked($("groups"))}}',
'function say(t,bad){var m=$("msg");m.textContent=t;m.className="msg show"+(bad?" bad":"")}',
'function busy(b){$("send").disabled=b;$("test").disabled=b}',
'function disarm(){confirmArmed=false;$("send").textContent=lastCount&&lastCount.ready?"Send to "+lastCount.ready+" people":"Send"}',
'function count(){clearTimeout(tCount);tCount=setTimeout(function(){google.script.run.withSuccessHandler(showCount).withFailureHandler(fail).outreachCount(draft())},350)}',
'function pl(k,one,many){return k+" "+(k===1?one:many)}',
'function showCount(c){lastCount=c;var s=c.skipped,bits=[];if(s.noConsent)bits.push(pl(s.noConsent,"lead","leads")+" without consent");if(s.notOk)bits.push(pl(s.notOk,"contact","contacts")+" not marked OK to Email");if(s.unsubscribed)bits.push(s.unsubscribed+" unsubscribed");if(s.badEmail)bits.push(s.badEmail+" with no valid email");if(s.duplicate)bits.push(pl(s.duplicate,"double","doubles"));',
'$("count").innerHTML="<b>"+c.ready+"</b> people will get this email ("+pl(c.leads,"lead","leads")+", "+pl(c.contacts,"contact","contacts")+")"+(c.alreadySent?"<br>"+c.alreadySent+" already got this campaign and are skipped.":"")+(bits.length?"<br>Left out: "+esc(bits.join(", "))+".":"")+"<br>You can send about "+c.quota+" today"+(c.ready>c.quota?"; the rest goes tomorrow with the same campaign name.":".")+(D&&D.testMode?"<br>TEST MODE is on: emails go to "+esc(D.testMode)+".":"");disarm()}',
'function preview(){clearTimeout(tPrev);tPrev=setTimeout(function(){google.script.run.withSuccessHandler(function(p){$("pv").srcdoc=p.html;$("pvSubject").textContent=p.subject;$("pvName").textContent=p.sampleName}).withFailureHandler(fail).outreachPreview(draft())},600)}',
'function fail(e){busy(false);say("Something went wrong: "+(e&&e.message?e.message:e),true)}',
'function changed(){count();preview()}',
'function init(d){D=d;var dr=d.draft||{};',
'chips($("stages"),d.stages,function(n){return dr.stages?dr.stages.indexOf(n)>-1:true});',
'chips($("statuses"),d.statuses,function(n){return dr.statuses?dr.statuses.indexOf(n)>-1:n!=="Lost"});',
'chips($("groups"),d.groups,function(n){return dr.groups?dr.groups.indexOf(n)>-1:true});',
'if(dr.leads===false)$("useLeads").checked=false;if(dr.contacts===false)$("useContacts").checked=false;',
'$("campaign").value=dr.campaign||d.suggested;$("subject").value=dr.subject||"";$("body").value=dr.body||"Hi {{FirstName}},\\n\\n";$("btnText").value=dr.btnText||"";$("btnUrl").value=dr.btnUrl||"";',
'changed()}',
'document.addEventListener("input",function(e){if(e.target.closest(".card")){disarm();if(e.target.type==="checkbox"||e.target.id==="campaign")count();preview()}});',
'document.addEventListener("change",function(e){if(e.target.type==="checkbox")changed()});',
'$("test").addEventListener("click",function(){busy(true);say("Sending a test...");google.script.run.withSuccessHandler(function(r){busy(false);say(r.msg,!r.ok)}).withFailureHandler(fail).outreachSendTest(draft())});',
'$("send").addEventListener("click",function(){if(!lastCount||!lastCount.ready){say("Nobody to send to yet. Tick who gets it in step 1.",true);return}',
'if(!confirmArmed){confirmArmed=true;$("send").textContent="Yes, send to "+Math.min(lastCount.ready,lastCount.quota)+" now";say("Check the preview. Click the gold button again to send.");return}',
'busy(true);say("Sending... please keep this window open.");google.script.run.withSuccessHandler(function(r){busy(false);say(r.msg,!r.ok);count()}).withFailureHandler(fail).outreachSend(draft())});',
'$("close").addEventListener("click",function(){google.script.host.close()});',
'google.script.run.withSuccessHandler(init).withFailureHandler(fail).outreachDialogData();',
'})();',
'</script></body></html>'
].join('\n');
