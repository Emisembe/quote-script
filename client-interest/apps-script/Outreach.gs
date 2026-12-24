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


// ── WHO MAY USE IT ──────────────────────────────────────────

// Your website form is a public web app of this same script, and any page of
// a script can call its functions. So every Outreach function the window or
// the menu uses first checks that the person is signed in as you (or as an
// editor of this Sheet). A website visitor is never signed in here.
// True when Google's timer started the run: its event names one of this
// project's triggers, which a visitor of the form page cannot know.
function outFromTrigger_(e) {
  if (!e || !e.triggerUid) return false;
  try { return ScriptApp.getProjectTriggers().some(function(t) { return String(t.getUniqueId()) === String(e.triggerUid); }); } catch (x) { return false; }
}

function outGuard_() {
  let me = '';
  try { me = outNormEmail_(Session.getActiveUser().getEmail()); } catch (e) { me = ''; }
  if (me && me === outOwnerEmail_()) return;
  if (me) {
    try {
      const eds = SpreadsheetApp.getActiveSpreadsheet().getEditors().map(function(u) { return outNormEmail_(u.getEmail()); });
      if (eds.indexOf(me) !== -1) return;
    } catch (e) { /* fall through */ }
  }
  throw new Error('EFIC Outreach can only be used from the Sheet, by its owner or an editor.');
}


// ── LANGUAGES ───────────────────────────────────────────────

// Code → name. The first five are your form's languages. Any of these can be
// typed in the Contacts "Language" column as a code (fr) or a name (French,
// Français). Translation uses Google Translate, built into Apps Script.
const OUT_LANGS = [
  ['EN', 'English', 'english'], ['FR', 'Français', 'french francais'], ['DE', 'Deutsch', 'german'],
  ['SW', 'Kiswahili', 'swahili'], ['AR', 'العربية', 'arabic'], ['ES', 'Español', 'spanish espanol'],
  ['PT', 'Português', 'portuguese portugues'], ['IT', 'Italiano', 'italian'], ['NL', 'Nederlands', 'dutch'],
  ['ZH', '中文', 'chinese mandarin'], ['HI', 'हिन्दी', 'hindi'], ['AM', 'አማርኛ', 'amharic'],
  ['SO', 'Soomaali', 'somali'], ['RW', 'Kinyarwanda', 'kinyarwanda rwanda'], ['LG', 'Luganda', 'luganda ganda'],
  ['ZU', 'isiZulu', 'zulu'], ['YO', 'Yorùbá', 'yoruba'], ['HA', 'Hausa', 'hausa'], ['IG', 'Igbo', 'igbo'],
  ['TR', 'Türkçe', 'turkish'], ['RU', 'Русский', 'russian'], ['PL', 'Polski', 'polish']
];
const OUT_RTL = { AR: true };

// Footer and reminder words, ready-made for the most used languages. Any
// other language gets them from Google Translate once (then cached).
const OUT_WORDS = {
  EN: { why: 'You are getting this email because you contacted {org} or we know each other.', stop: 'Prefer not to get these emails?',
        link: 'Unsubscribe', after: 'and we will take you off the list.', there: 'there', reminder: 'Payment reminder',
        invoice: 'Invoice', amount: 'Amount', issued: 'Issued', days: 'Days open', watch: 'Watch the video' },
  FR: { why: 'Vous recevez cet e-mail parce que vous avez contacté {org} ou parce que nous nous connaissons.', stop: 'Vous ne souhaitez plus recevoir ces e-mails ?',
        link: 'Se désabonner', after: 'et nous vous retirerons de la liste.', there: 'à vous', reminder: 'Rappel de paiement',
        invoice: 'Facture', amount: 'Montant', issued: 'Émise le', days: 'Jours ouverts', watch: 'Regarder la vidéo' },
  DE: { why: 'Sie erhalten diese E-Mail, weil Sie {org} kontaktiert haben oder wir uns kennen.', stop: 'Sie möchten diese E-Mails nicht mehr erhalten?',
        link: 'Abmelden', after: 'und wir nehmen Sie von der Liste.', there: 'zusammen', reminder: 'Zahlungserinnerung',
        invoice: 'Rechnung', amount: 'Betrag', issued: 'Ausgestellt am', days: 'Tage offen', watch: 'Video ansehen' },
  SW: { why: 'Unapokea barua pepe hii kwa sababu uliwasiliana na {org} au tunafahamiana.', stop: 'Hutaki kupokea barua pepe hizi tena?',
        link: 'Jiondoe', after: 'na tutakuondoa kwenye orodha.', there: 'rafiki', reminder: 'Kikumbusho cha malipo',
        invoice: 'Ankara', amount: 'Kiasi', issued: 'Tarehe ya ankara', days: 'Siku zilizopita', watch: 'Tazama video' },
  AR: { why: 'تصلك هذه الرسالة لأنك تواصلت مع {org} أو لأننا نعرف بعضنا.', stop: 'لا ترغب في تلقي هذه الرسائل؟',
        link: 'إلغاء الاشتراك', after: 'وسنحذفك من القائمة.', there: 'صديقنا العزيز', reminder: 'تذكير بالدفع',
        invoice: 'الفاتورة', amount: 'المبلغ', issued: 'تاريخ الإصدار', days: 'أيام مفتوحة', watch: 'شاهد الفيديو' },
  ES: { why: 'Recibes este correo porque contactaste con {org} o porque nos conocemos.', stop: '¿Prefieres no recibir estos correos?',
        link: 'Darte de baja', after: 'y te quitaremos de la lista.', there: 'a todos', reminder: 'Recordatorio de pago',
        invoice: 'Factura', amount: 'Importe', issued: 'Emitida el', days: 'Días abierta', watch: 'Ver el vídeo' },
  PT: { why: 'Você recebe este e-mail porque entrou em contato com {org} ou porque nos conhecemos.', stop: 'Prefere não receber estes e-mails?',
        link: 'Cancelar inscrição', after: 'e retiraremos você da lista.', there: 'a todos', reminder: 'Lembrete de pagamento',
        invoice: 'Fatura', amount: 'Valor', issued: 'Emitida em', days: 'Dias em aberto', watch: 'Assistir ao vídeo' }
};

function outLangCode_(v) {
  const t = String(v || '').trim().toLowerCase();
  if (!t) return '';
  for (let i = 0; i < OUT_LANGS.length; i++) {
    const L = OUT_LANGS[i];
    if (t === L[0].toLowerCase() || t === L[1].toLowerCase() || (' ' + L[2] + ' ').indexOf(' ' + t + ' ') !== -1) return L[0];
  }
  return '';
}
function outLangName_(code) {
  const L = OUT_LANGS.filter(function(x) { return x[0] === code; })[0];
  return L ? L[1] : code;
}

function outWords_(lang) {
  if (OUT_WORDS[lang]) return OUT_WORDS[lang];
  const cache = CacheService.getScriptCache();
  const key = 'outWords-' + lang;
  const hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* fall through */ } }
  const en = OUT_WORDS.EN, out = {};
  try {
    Object.keys(en).forEach(function(k) {
      out[k] = LanguageApp.translate(en[k].replace('{org}', 'QQORGQQ'), 'en', lang.toLowerCase()).replace(/Q\s*Q\s*O\s*R\s*G\s*Q\s*Q/i, '{org}');
    });
    cache.put(key, JSON.stringify(out), 21600);
    return out;
  } catch (e) {
    return en;
  }
}

// Google Translate with your tokens kept as they are ({{FirstName}} etc.).
function outTranslateText_(text, from, to) {
  const toks = [];
  const masked = String(text || '').replace(/\{\{[^{}]+\}\}/g, function(m) { toks.push(m); return 'QQ' + (toks.length - 1) + 'QQ'; });
  if (!masked.trim()) return '';
  const out = LanguageApp.translate(masked, from.toLowerCase(), to.toLowerCase());
  return out.replace(/Q\s*Q\s*(\d+)\s*Q\s*Q/gi, function(m, n) { return toks[+n] || ''; });
}


// ── SAVED DRAFT AND RUNNING BATCH  (hidden "_Outreach" tab) ─

function outStoreSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('_Outreach');
  if (!sh) {
    sh = ss.insertSheet('_Outreach');
    sh.getRange(1, 1, 1, 2).setValues([['Key', 'Value (used by Outreach.gs, do not edit)']]);
    sh.hideSheet();
  }
  return sh;
}
function outStoreGet_(key) {
  const sh = outStoreSheet_();
  const last = sh.getLastRow();
  if (last < 2) return null;
  const rows = sh.getRange(2, 1, last - 1, 6).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][0] === key) {
      const json = rows[i].slice(1).join('');
      if (!json) return null;
      try { return JSON.parse(json); } catch (e) { return null; }
    }
  }
  return null;
}
function outStoreSet_(key, obj) {
  const sh = outStoreSheet_();
  const json = obj === null || obj === undefined ? '' : JSON.stringify(obj);
  const parts = [];
  for (let i = 0; i < 5; i++) parts.push(json.slice(i * 45000, (i + 1) * 45000));   // a cell holds 50,000 characters
  const last = sh.getLastRow();
  const keys = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function(r) { return r[0]; }) : [];
  const at = keys.indexOf(key);
  const row = at === -1 ? Math.max(last, 1) + 1 : at + 2;
  sh.getRange(row, 1, 1, 6).setNumberFormat('@').setValues([[key].concat(parts)]);
}


// ── TOKENS  ({{Any Column}} from the person's row) ─────────

function outTokenKey_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g, ''); }

function outCellText_(v, tz) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'dd MMM yyyy');
  return String(v).trim();
}

function outHeaders_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastColumn() < 1) return [];
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function(h) { return String(h).trim(); });
}

function outAllRows_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), 1)).getValues();
}

const OUT_INVOICE_TOKENS = ['Invoice Box', 'Invoice Number', 'Amount', 'Currency', 'Date Issued', 'Days Since Invoice', 'Invoice Status'];
const OUT_BOX_RE = /\{\{\s*invoice\s*box\s*\}\}/gi;
const OUT_BRAND_TOKENS   = ['OrgName', 'Website', 'Phone Number', 'Support Email'];
const OUT_NAME_TOKENS    = ['FirstName', 'Name'];

// Newest "Active" (unpaid) invoice per Client Number, from your Invoice Log.
// Set an invoice's Status to "Paid" there and it gets no more reminders.
function outOpenInvoices_(tz) {
  const map = {};
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  outAllRows_(typeof SHEET_INVOICE_LOG !== 'undefined' ? SHEET_INVOICE_LOG : 'Invoice Log').forEach(function(r) {
    if (String(r[6]).trim() !== 'Active') return;
    const client = String(r[1]).trim();
    if (!client) return;
    const issued = outDay_(r[5], tz);
    const amt = Number(r[3]);
    map[client] = {
      'Invoice Number': String(r[0]).trim(),
      'Amount': isNaN(amt) || r[3] === '' ? String(r[3]) : amt.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
      'Currency': String(r[4]).trim(),
      'Date Issued': outCellText_(r[5], tz),
      'Days Since Invoice': issued ? String(Math.max(0, outDaysBetween_(issued, today))) : '',
      'Invoice Status': 'Active'
    };
  });
  return map;
}

function outTokenMap_(headers, row, tz, extra) {
  const map = {};
  headers.forEach(function(h, i) { if (h) map[outTokenKey_(h)] = outCellText_(row[i], tz); });
  if (extra) Object.keys(extra).forEach(function(k) { map[outTokenKey_(k)] = extra[k]; });
  return map;
}

function outBrandTokens_(brand) {
  return { orgname: brand.orgName || '', website: brand.website || '', phonenumber: brand.phone || '', supportemail: brand.supportEmail || '' };
}

function outFill_(s, person, words, brand) {
  const name  = person && person.name ? person.name : '';
  const first = name ? name.split(/\s+/)[0] : words.there;
  const tokens = person && person.tokens ? person.tokens : {};
  const bt = outBrandTokens_(brand);
  return String(s || '').replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function(m, raw) {
    const k = outTokenKey_(raw);
    if (k === 'firstname') return first;
    if (k === 'name' || k === 'fullname') return name || words.there;
    if (Object.prototype.hasOwnProperty.call(tokens, k)) return tokens[k];
    if (Object.prototype.hasOwnProperty.call(bt, k)) return bt[k];
    return '';
  });
}

function outTokensUsed_(d) {
  const set = {};
  Object.keys(d.versions).forEach(function(l) {
    const v = d.versions[l];
    [v.subject, v.body, v.btnText, v.headline].join('\n').replace(/\{\{\s*([^{}]+?)\s*\}\}/g, function(m, raw) { set[raw.trim()] = true; return m; });
  });
  return Object.keys(set);
}

function outKnownTokens_() {
  const lead = outHeaders_(SHEET_SUBMISSIONS).filter(Boolean);
  const contact = outHeaders_(OUT_TAB_CONTACTS).filter(Boolean);
  const charts = OUT_CHARTS.filter(function(c) { return !!outFindChart_(c[0]); }).map(function(c) { return 'Chart: ' + c[0]; });
  return { names: OUT_NAME_TOKENS, lead: lead, contact: contact, invoice: OUT_INVOICE_TOKENS, brand: OUT_BRAND_TOKENS, charts: charts };
}


// ── DASHBOARD CHARTS IN AN EMAIL  ({{Chart: Pipeline}}) ─────

// Name in the token → the chart's titles on the Dashboard tab (new, then older).
const OUT_CHARTS = [
  ['Weekly',         ['New leads per week (last 16 weeks)', 'Submissions Per Week (KW)']],
  ['Daily',          ['New leads per day (last 30 days)', 'Leads Per Day — Last 30 Days']],
  ['Pipeline',       ['Active leads by pipeline stage', 'Pipeline Stage']],
  ['Status',         ['All leads by status', 'Status Overview']],
  ['Services',       ['Services leads asked about', 'Services of Interest']],
  ['Sources',        ['How leads found EFIC', 'Lead Source']],
  ['Countries',      ['Leads by country (top 10)', 'Top 10 Countries']],
  ['Contact Method', ['How leads want to be contacted', 'Preferred Communication']],
  ['Languages',      ['Language leads used on the form', 'Form Language Used']]
];
const OUT_CHART_RE = /\{\{\s*chart\s*:\s*([^{}]+?)\s*\}\}/gi;

function outChartSpec_(name) {
  const k = outTokenKey_(name);
  return OUT_CHARTS.filter(function(c) { return outTokenKey_(c[0]) === k; })[0] || null;
}
function outFindChart_(name) {
  const spec = outChartSpec_(name);
  const dash = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(typeof SHEET_DASHBOARD !== 'undefined' ? SHEET_DASHBOARD : 'Dashboard');
  if (!spec || !dash) return null;
  let charts = [];
  try { charts = dash.getCharts(); } catch (e) { return null; }
  for (let t = 0; t < spec[1].length; t++) {
    for (let i = 0; i < charts.length; i++) {
      try { if (charts[i].getOptions().get('title') === spec[1][t]) return charts[i]; } catch (e) { /* skip */ }
    }
  }
  return null;
}

// The charts this draft uses, as pictures. how = 'data' (preview: picture
// inside the page) or 'cid' (sending: picture attached inside the email).
function outChartsFor_(d, how) {
  const used = {};
  Object.keys(d.versions).forEach(function(l) {
    String(d.versions[l].body || '').replace(OUT_CHART_RE, function(m, name) { const sp = outChartSpec_(name); if (sp) used[sp[0]] = true; return m; });
  });
  const out = { byKey: {}, inline: {} };
  Object.keys(used).forEach(function(name, i) {
    const chart = outFindChart_(name);
    if (!chart) return;
    let blob;
    try { blob = chart.getAs('image/png'); } catch (e) { return; }
    const cid = 'chart' + (i + 1);
    blob.setName(cid + '.png');
    out.byKey[outTokenKey_(name)] = {
      title: String(chart.getOptions().get('title') || outChartSpec_(name)[1][0]),
      src: how === 'data' ? 'data:image/png;base64,' + Utilities.base64Encode(blob.getBytes()) : 'cid:' + cid
    };
    out.inline[cid] = blob;
  });
  return out;
}


// ── WHO GETS THE EMAIL ──────────────────────────────────────

// d: the cleaned draft. Returns everyone who would get it, once each (by
// email address), each with their language and their own tokens.
function outAudience_(d) {
  const tz = outTz_();
  const blocked = outBlockedSet_();
  const seen = {}, list = [];
  const skipped = { noConsent: 0, notOk: 0, unsubscribed: 0, badEmail: 0, duplicate: 0, noInvoice: 0 };
  const firstStage = outList_('Pipeline Stages', DEFAULT_PIPELINE_STAGES)[0] || '';
  const payment = d.type === 'payment';
  const invoices = payment ? outOpenInvoices_(tz) : null;

  // A payment reminder is about a bill, not advertising: it goes to every
  // client with an open invoice, also if they unsubscribed from newsletters.
  function take(p, consentOk) {
    if (!outValidEmail_(p.email)) { skipped.badEmail++; return; }
    if (!consentOk && !payment)   { if (p.from === 'Lead') skipped.noConsent++; else skipped.notOk++; return; }
    if (blocked[p.email] && !payment) { skipped.unsubscribed++; return; }
    if (seen[p.email])            { skipped.duplicate++; return; }
    seen[p.email] = true;
    list.push(p);
  }

  if (d.leads || payment) {
    const hdrs = outHeaders_(SHEET_SUBMISSIONS);
    outAllRows_(SHEET_SUBMISSIONS).forEach(function(r, i) {
      const stage  = String(r[17] || '').trim() || firstStage;
      const status = String(r[18] || '').trim() || 'New';
      if (d.stages.indexOf(stage) === -1 || d.statuses.indexOf(status) === -1) return;   // not chosen
      let inv = null;
      if (payment) {
        inv = invoices[String(r[0]).trim()];
        if (!inv) { skipped.noInvoice++; return; }
      }
      take({ email: outNormEmail_(r[3]), name: String(r[2] || '').trim(), from: 'Lead', ref: String(r[0] || ''), row: i + 2,
             lang: outLangCode_(r[15]), tokens: outTokenMap_(hdrs, r, tz, inv) }, String(r[16]).trim() === 'Yes');
    });
  }
  if (d.contacts && !payment) {
    const hdrs = outHeaders_(OUT_TAB_CONTACTS);
    outAllRows_(OUT_TAB_CONTACTS).forEach(function(r, i) {
      if (!String(r[2]).trim() && !String(r[3]).trim()) return;                     // empty row
      const group = String(r[8] || '').trim() || '(no group)';
      if (d.groups.indexOf(group) === -1) return;                                    // not chosen
      take({ email: outNormEmail_(r[3]), name: String(r[2] || '').trim(), from: 'Contact', ref: String(r[0] || ''), row: i + 2,
             lang: outLangCode_(r[14]), tokens: outTokenMap_(hdrs, r, tz) }, String(r[9]).trim() === 'Yes');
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


// ── THE DRAFT ───────────────────────────────────────────────

function outCleanDraft_(d) {
  d = d || {};
  const versions = {};
  const src = d.versions || {};
  if (!d.versions && (d.subject || d.body)) src.EN = { subject: d.subject, body: d.body, btnText: d.btnText };   // older saved draft
  Object.keys(src).slice(0, 25).forEach(function(k) {
    const code = outLangCode_(k);
    const v = src[k] || {};
    if (!code) return;
    const c = { subject: outClean_(v.subject, 150), body: outClean_(v.body, 10000), btnText: outClean_(v.btnText, 40), headline: outClean_(v.headline, 120) };
    if (c.subject || c.body || c.btnText || c.headline) versions[code] = c;
  });
  const main = outLangCode_(d.main) || 'EN';
  const type = ['news', 'video', 'payment'].indexOf(d.type) !== -1 ? d.type : 'news';
  return {
    type: type,
    campaign: outClean_(d.campaign, 80),
    main: main,
    versions: versions,
    btnUrl:   outClean_(d.btnUrl, 500),
    videoUrl: outClean_(d.videoUrl, 500),
    imageUrl: outClean_(d.imageUrl, 500),
    startAt:  outClean_(d.startAt, 20),
    leads:    !!d.leads,
    contacts: !!d.contacts,
    stages:   (d.stages   || []).slice(0, 30).map(function(s) { return outClean_(s, 80); }),
    statuses: (d.statuses || []).slice(0, 30).map(function(s) { return outClean_(s, 80); }),
    groups:   (d.groups   || []).slice(0, 50).map(function(s) { return outClean_(s, 80); })
  };
}

function outHasVersion_(d, lang) {
  const v = d.versions[lang];
  return !!(v && v.subject && v.body);
}
// The language this person's email is written in: theirs if you wrote it, else your main one.
function outLangFor_(d, person) {
  const l = person && person.lang;
  return l && outHasVersion_(d, l) ? l : d.main;
}

function outUrlOk_(u) { return /^https:\/\/[^\s"'<>]+$/i.test(u || ''); }

function outYouTubeId_(u) {
  const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

function outCheckDraft_(d) {
  if (!d.campaign) return 'Give this email a campaign name first.';
  if (!outHasVersion_(d, d.main)) return 'Write a subject and a message in your main language (' + outLangName_(d.main) + ') first.';
  if (d.type !== 'payment' && !d.leads && !d.contacts) return 'Choose who gets the email first.';
  if (d.btnUrl && !outUrlOk_(d.btnUrl)) return 'The button link must start with https://';
  if (d.type === 'video' && !outUrlOk_(d.videoUrl)) return 'Paste the video link (YouTube, Vimeo, Google Drive ...). It must start with https://';
  if (d.imageUrl && !outUrlOk_(d.imageUrl)) return 'The picture link must start with https://';
  return '';
}


// ── THE EMAIL ───────────────────────────────────────────────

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
      return '<ul style="margin:0 0 16px;padding-left:22px;padding-right:22px;">' + lines.map(function(l) {
        return '<li style="margin:0 0 6px;">' + linkify(outEsc_(l.replace(/^\s*[-*]\s+/, ''))) + '</li>';
      }).join('') + '</ul>';
    }
    return '<p style="margin:0 0 16px;">' + lines.map(function(l) { return linkify(outEsc_(l)); }).join('<br>') + '</p>';
  }).join('');
}

function outButton_(text, url) {
  return '<div style="text-align:center;margin:26px 0 10px;"><a href="' + outEsc_(url) + '" style="display:inline-block;background:' + OUT_GOLD +
    ';color:' + OUT_NAVY + ';padding:13px 28px;border-radius:4px;font-weight:bold;font-size:15px;text-decoration:none;">' + outEsc_(text) + '</a></div>';
}

function outRenderEmail_(d, person, brand, charts) {
  const lang  = outLangFor_(d, person);
  const v     = d.versions[lang] || { subject: '', body: '', btnText: '', headline: '' };
  const words = outWords_(lang);
  const fill  = function(s) { return outFill_(s, person, words, brand); };
  const rtl   = !!OUT_RTL[lang];
  const parts = [];

  if (d.type === 'payment') {
    // Brand rule: no red. A calm reminder banner: off-white, dark-gold edge, navy "!" disc.
    parts.push('<div style="background:' + OUT_OFFWHITE + ';border-' + (rtl ? 'right' : 'left') + ':4px solid #C9924A;padding:16px 22px;margin:0 0 22px;">' +
      '<div style="display:inline-block;width:30px;height:30px;border-radius:50%;background:' + OUT_NAVY + ';color:#fff;text-align:center;line-height:30px;font-weight:bold;font-size:17px;vertical-align:middle;">!</div>' +
      '<span style="font-size:19px;font-weight:bold;color:' + OUT_NAVY + ';vertical-align:middle;padding:0 10px;">' + outEsc_(words.reminder) + '</span></div>');
  }
  if (v.headline) parts.push('<h2 style="font-size:21px;line-height:1.3;color:' + OUT_NAVY + ';margin:0 0 16px;">' + outEsc_(fill(v.headline)) + '</h2>');
  if (d.type === 'news' && outUrlOk_(d.imageUrl)) {
    parts.push('<img src="' + outEsc_(d.imageUrl) + '" alt="" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;margin:0 0 20px;">');
  }
  if (d.type === 'video' && outUrlOk_(d.videoUrl)) {
    const yt = outYouTubeId_(d.videoUrl);
    const thumb = yt ? 'https://img.youtube.com/vi/' + yt + '/hqdefault.jpg' : (outUrlOk_(d.imageUrl) ? d.imageUrl : '');
    if (thumb) {
      parts.push('<a href="' + outEsc_(d.videoUrl) + '" style="display:block;text-decoration:none;margin:0 0 6px;">' +
        '<img src="' + outEsc_(thumb) + '" alt="' + outEsc_(words.watch) + '" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;"></a>');
    }
  }
  let box = '';
  if (d.type === 'payment' && person && person.tokens && person.tokens.invoicenumber) {
    const t = person.tokens;
    const cell = 'padding:9px 12px;border-bottom:1px solid #ECECEE;';
    const row = function(label, value) {
      return '<tr><td style="' + cell + 'font-weight:bold;color:' + OUT_NAVY + ';width:40%;background:#F7F9FB;">' + outEsc_(label) + '</td>' +
        '<td style="' + cell + 'color:#2D3748;">' + outEsc_(value) + '</td></tr>';
    };
    box = '<table style="width:100%;border-collapse:collapse;margin:4px 0 20px;font-size:14px;">' +
      row(words.invoice, t.invoicenumber) + row(words.amount, (t.currency ? t.currency + ' ' : '') + t.amount) +
      row(words.issued, t.dateissued) + (t.dayssinceinvoice ? row(words.days, t.dayssinceinvoice) : '') + '</table>';
  }
  // {{Invoice Box}} in the message puts the box there; without it, the box goes under the message.
  const marked = String(v.body || '').replace(OUT_BOX_RE, '\n\nQQINVOICEBOXQQ\n\n')
    .replace(OUT_CHART_RE, function(m, name) { return '\n\nQQCHART' + outTokenKey_(name) + 'QQ\n\n'; });
  let bodyHtml = outTextToHtml_(fill(marked));
  const hasBox = bodyHtml.indexOf('QQINVOICEBOXQQ') !== -1;
  bodyHtml = bodyHtml.replace(/<p style="margin:0 0 16px;">QQINVOICEBOXQQ<\/p>/g, box).replace(/QQINVOICEBOXQQ/g, '');
  // {{Chart: ...}}: the Dashboard chart as a picture (600px wide, fits the email).
  const byKey = charts && charts.byKey ? charts.byKey : {};
  bodyHtml = bodyHtml.replace(/(?:<p style="margin:0 0 16px;">)?QQCHART([a-z0-9\u00c0-\uffff]+)QQ(?:<\/p>)?/g, function(m, key) {
    const c = byKey[key];
    return c ? '<div style="margin:6px 0 20px;"><img src="' + outEsc_(c.src) + '" alt="' + outEsc_(c.title) + '" width="536" ' +
      'style="display:block;width:100%;max-width:536px;height:auto;border:1px solid #ECECEE;"></div>' : '';
  });
  parts.push(bodyHtml);
  if (box && !hasBox) parts.push(box);
  if (d.type === 'video' && outUrlOk_(d.videoUrl)) parts.push(outButton_(fill(v.btnText) || ('\u25B6 ' + words.watch), d.videoUrl));
  else if (v.btnText && outUrlOk_(d.btnUrl)) parts.push(outButton_(fill(v.btnText), d.btnUrl));

  const unsubTo = outOwnerEmail_() || brand.supportEmail || '';
  const unsub = unsubTo
    ? '<a href="mailto:' + outEsc_(unsubTo) + '?subject=' + encodeURIComponent(OUT_UNSUB_SUBJECT) +
      '" style="color:' + OUT_GREY + ';text-decoration:underline;">' + outEsc_(words.link) + '</a>'
    : outEsc_(words.link);
  const optOut = d.type === 'payment' ? '' :
    '<div style="padding:14px 24px 18px;border-top:1px solid #ECECEE;font-size:11.5px;line-height:1.5;color:' + OUT_GREY + ';">' +
    outEsc_(words.why.replace('{org}', brand.orgName)) + ' ' + outEsc_(words.stop) + ' ' + unsub + ' ' + outEsc_(words.after) + '</div>';
  const dir = rtl ? ' dir="rtl"' : '';
  const inner = '<div' + dir + ' style="padding:28px 24px 20px;font-size:15px;line-height:1.6;color:#2D3748;text-align:' + (rtl ? 'right' : 'left') + ';">' +
    parts.join('') + '</div>' + (optOut ? '<div' + dir + '>' + optOut + '</div>' : '');
  return wrapEmail(inner, brand, 600);
}

function outSubjectFor_(d, person, brand) {
  const lang = outLangFor_(d, person);
  return outFill_(d.versions[lang].subject, person, outWords_(lang), brand);
}

function outPlainText_(d, person, brand) {
  const lang = outLangFor_(d, person);
  const v = d.versions[lang], w = outWords_(lang);
  const tk = person && person.tokens ? person.tokens : {};
  const boxText = tk.invoicenumber ? w.invoice + ': ' + tk.invoicenumber + '\n' + w.amount + ': ' + (tk.currency ? tk.currency + ' ' : '') + tk.amount + '\n' + w.issued + ': ' + tk.dateissued : '';
  let t = outFill_(String(v.body || '').replace(OUT_BOX_RE, boxText).replace(OUT_CHART_RE, function(m, name) {
    const sp = outChartSpec_(name); return sp ? '[Chart: ' + sp[0] + ']' : '';
  }), person, w, brand);
  if (d.type === 'video' && d.videoUrl) t += '\n\n' + (outFill_(v.btnText, person, w, brand) || w.watch) + ': ' + d.videoUrl;
  else if (v.btnText && d.btnUrl) t += '\n\n' + outFill_(v.btnText, person, w, brand) + ': ' + d.btnUrl;
  if (d.type !== 'payment') t += '\n\n--\n' + w.stop + ' ' + w.link + ': mailto:' + outOwnerEmail_() + '?subject=' + encodeURIComponent(OUT_UNSUB_SUBJECT);
  return t;
}


// ── CALLED FROM THE BATCH EMAIL WINDOW ─────────────────────

function outreachDialogData() {
  outGuard_();
  const stages   = outList_('Pipeline Stages', DEFAULT_PIPELINE_STAGES);
  const statuses = outList_('Status Options', DEFAULT_STATUS_OPTIONS);
  const groupCount = {}, langSeen = {};
  outAllRows_(OUT_TAB_CONTACTS).forEach(function(r) {
    if (!String(r[2]).trim() && !String(r[3]).trim()) return;
    const g = String(r[8] || '').trim() || '(no group)';
    groupCount[g] = (groupCount[g] || 0) + 1;
    const l = outLangCode_(r[14]); if (l) langSeen[l] = true;
  });
  outRows_(SHEET_SUBMISSIONS, 16).forEach(function(r) { const l = outLangCode_(r[15]); if (l) langSeen[l] = true; });
  let draft = outStoreGet_('draft');
  if (!draft) {   // a draft saved by the first version of Outreach.gs
    try { const old = PropertiesService.getDocumentProperties().getProperty('outreachDraft'); if (old) draft = JSON.parse(old); } catch (e) { /* none */ }
  }
  return {
    stages: stages,
    statuses: statuses,
    groups: Object.keys(groupCount).sort().map(function(g) { return { name: g, count: groupCount[g] }; }),
    langs: OUT_LANGS.map(function(L) { return { code: L[0], name: L[1] }; }),
    langsInUse: Object.keys(langSeen),
    tokens: outKnownTokens_(),
    draft: draft ? outCleanDraft_(draft) : null,
    owner: outOwnerEmail_(),
    testMode: getSettingValue('Test Mode Email Override'),
    quota: outQuotaLeft_(),
    suggested: 'Newsletter ' + Utilities.formatDate(new Date(), outTz_(), 'MMMM yyyy'),
    job: outJobStatus_()
  };
}

function outreachCount(draft) {
  outGuard_();
  const d = outCleanDraft_(draft);
  const aud = outAudience_(d);
  const sent = d.campaign ? outSentSet_(d.campaign) : {};
  const left = aud.list.filter(function(p) { return !sent[p.email]; });
  const byLang = {}, fallback = {};
  left.forEach(function(p) {
    const l = outLangFor_(d, p);
    byLang[l] = (byLang[l] || 0) + 1;
    if (p.lang && p.lang !== l) fallback[p.lang] = (fallback[p.lang] || 0) + 1;
  });
  const known = {};
  const k = outKnownTokens_();
  [].concat(k.names, k.lead, k.contact, k.invoice, k.brand, k.charts, ['Full Name', 'Phone']).forEach(function(t) { known[outTokenKey_(t)] = true; });
  return {
    ready: left.length,
    alreadySent: aud.list.length - left.length,
    leads: left.filter(function(p) { return p.from === 'Lead'; }).length,
    contacts: left.filter(function(p) { return p.from === 'Contact'; }).length,
    skipped: aud.skipped,
    quota: outQuotaLeft_(),
    byLang: byLang,
    fallback: fallback,
    unknownTokens: outTokensUsed_(d).filter(function(t) { return !known[outTokenKey_(t)]; }),
    job: outJobStatus_()
  };
}

function outSample_(d, lang) {
  const list = outAudience_(d).list;
  return list.filter(function(p) { return outLangFor_(d, p) === lang; })[0] ||
    { name: 'Jane Doe', lang: lang, tokens: { invoicenumber: 'INV-0001', amount: '1,250.00', currency: 'EUR', dateissued: '01 Dec 2026', dayssinceinvoice: '23' }, sample: true };
}

function outreachPreview(draft, lang) {
  outGuard_();
  const d = outCleanDraft_(draft);
  outStoreSet_('draft', d);
  lang = outLangCode_(lang) || d.main;
  if (!outHasVersion_(d, lang)) lang = d.main;
  if (!d.versions[lang]) return { subject: '', html: '', sampleName: '', lang: lang };
  const brand = getEmailBranding();
  const p = outSample_(d, lang);
  const person = Object.assign({}, p, { lang: lang });
  return {
    subject: outFill_(d.versions[lang].subject, person, outWords_(lang), brand),
    html: outRenderEmail_(d, person, brand, outChartsFor_(d, 'data')),
    sampleName: p.sample ? 'Jane Doe (example)' : (p.name || p.email),
    lang: lang
  };
}

function outreachTranslate(draft, from, to) {
  outGuard_();
  const d = outCleanDraft_(draft);
  from = outLangCode_(from) || d.main; to = outLangCode_(to);
  const v = d.versions[from];
  if (!to || !v) return { ok: false, msg: 'Write the ' + outLangName_(from) + ' version first.' };
  try {
    return { ok: true, subject: outTranslateText_(v.subject, from, to), body: outTranslateText_(v.body, from, to),
             btnText: outTranslateText_(v.btnText, from, to), headline: outTranslateText_(v.headline, from, to) };
  } catch (e) {
    return { ok: false, msg: 'Google Translate did not answer (' + e.message + '). Try again in a minute, or write it yourself.' };
  }
}

function outreachSendTest(draft, lang) {
  outGuard_();
  const d = outCleanDraft_(draft);
  lang = outLangCode_(lang) || d.main;
  if (!outHasVersion_(d, lang)) lang = d.main;
  if (!outHasVersion_(d, lang)) return { ok: false, msg: 'Write a subject and a message first.' };
  const to = getSettingValue('Test Mode Email Override') || outOwnerEmail_();
  if (!to) return { ok: false, msg: 'No address found to send the test to.' };
  const brand = getEmailBranding();
  const person = Object.assign({}, outSample_(d, lang), { lang: lang });
  const charts = outChartsFor_(d, 'cid');
  const opts = { htmlBody: outRenderEmail_(d, person, brand, charts), name: brand.orgName };
  if (Object.keys(charts.inline).length) opts.inlineImages = charts.inline;
  GmailApp.sendEmail(to, '[TEST] ' + outSubjectFor_(d, person, brand), outPlainText_(d, person, brand), opts);
  setupOutreachTabsQuiet_();
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_LOG)
    .appendRow([new Date(), d.campaign, to, person.name, 'Test', '', 'Test', 'Test copy, ' + lang]);
  return { ok: true, msg: 'Test (' + outLangName_(lang) + ') sent to ' + to + '. Check your inbox.' };
}

// Send: starts the batch (now, or at the time you chose). If Gmail's daily
// limit stops it, it carries on by itself later, and emails you about it.
function outreachSend(draft) {
  outGuard_();
  const d = outCleanDraft_(draft);
  const problem = outCheckDraft_(d);
  if (problem) return { ok: false, msg: problem };
  outStoreSet_('draft', d);
  const testMode = !!getSettingValue('Test Mode Email Override');
  const job = outStoreGet_('job');
  if (job && String(job.campaign).toLowerCase() !== d.campaign.toLowerCase()) {
    return { ok: false, msg: 'Another batch is still going ("' + job.campaign + '"). Wait until it has finished, or click "Stop the running batch" first.' };
  }
  let startAt = 0;
  if (d.startAt) {
    const m = d.startAt.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
    if (!m) return { ok: false, msg: 'Choose a start date and time, or "Now".' };
    startAt = outLocalTime_(+m[1], +m[2], +m[3], +m[4], +m[5]);
  }
  const newJob = { campaign: d.campaign, draft: d, createdAt: Date.now(), startAt: startAt, pausedNotified: false, notified: 0 };
  if (!testMode && startAt > Date.now() + 60000) {
    outStoreSet_('job', newJob);
    outEnsureContinueTrigger_();
    const when = Utilities.formatDate(new Date(startAt), outTz_(), 'EEE dd MMM yyyy, HH:mm');
    return { ok: true, msg: 'Scheduled: "' + d.campaign + '" starts ' + when + ' (within the hour after). You can close this window.', job: outJobStatus_() };
  }
  const r = outRunBatch_(d, testMode);
  if (testMode || r.stop === 'busy') return r;
  if (r.left > 0) {
    newJob.pausedNotified = r.stop === 'quota';
    outStoreSet_('job', newJob);
    outEnsureContinueTrigger_();
    if (r.stop === 'quota') outNotifyOwner_('paused', d, r);
  } else if (job) {
    outFinishJob_();
  }
  r.job = outJobStatus_();
  return r;
}

// The start time you chose, read in your Settings time zone.
function outLocalTime_(y, mo, da, h, mi) {
  const tz = outTz_();
  let t = Date.UTC(y, mo - 1, da, h, mi);
  for (let i = 0; i < 3; i++) {
    const shown = Utilities.formatDate(new Date(t), tz, 'yyyy-MM-dd HH:mm').match(/^(\d+)-(\d+)-(\d+) (\d+):(\d+)$/);
    const diff = Date.UTC(+shown[1], +shown[2] - 1, +shown[3], +shown[4], +shown[5]) - Date.UTC(y, mo - 1, da, h, mi);
    if (!diff) break;
    t -= diff;
  }
  return t;
}

function outreachStop() {
  outGuard_();
  const job = outStoreGet_('job');
  outFinishJob_();
  return { ok: true, msg: job ? 'Stopped "' + job.campaign + '". Nobody else gets it. Sending again with the same name carries on where it stopped.' : 'Nothing was running.', job: null };
}

function outreachJobMenu() {
  outGuard_();
  const s = outJobStatus_();
  const ui = SpreadsheetApp.getUi();
  if (!s) { ui.alert('No batch email is running.'); return; }
  ui.alert('Batch email "' + s.campaign + '"\n\n' + s.text);
}


// ── THE SENDING ENGINE ──────────────────────────────────────

// Code.gs's mail helper (it honours "Test Mode Email Override"). The new
// Code.gs calls it sendEmailSafe_ (not callable from the web page); older
// copies call it sendEmailSafe.
function outSendMail_(to, subject, body, opts) {
  const f = typeof sendEmailSafe_ === 'function' ? sendEmailSafe_ : sendEmailSafe;
  return f(to, subject, body, opts);
}

function outRunBatch_(d, testMode) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, msg: 'Another batch is sending right now. Try again in a few minutes.', left: -1, stop: 'busy' };
  try {
    setupOutreachTabsQuiet_();
    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const log   = ss.getSheetByName(OUT_TAB_LOG);
    const con   = ss.getSheetByName(OUT_TAB_CONTACTS);
    const brand = getEmailBranding();
    const sent  = outSentSet_(d.campaign);
    const todo  = outAudience_(d).list.filter(function(p) { return !sent[p.email]; });
    const start = Date.now();
    const charts = outChartsFor_(d, 'cid');                // the same chart pictures for everyone
    const hasCharts = Object.keys(charts.inline).length > 0;
    let quota = outQuotaLeft_();
    let done = 0, failed = 0, stop = '';

    // Sheet writes are saved up and written together every 20 emails (one
    // slow call to Google instead of three per email). The 'Last Emailed' and
    // 'Times Emailed' columns of Contacts are read once. If the run stops in
    // between, at most 20 log lines are missing; the time limit below leaves
    // plenty of room for the last write.
    const logRows = [];
    const conLast = con ? con.getLastRow() : 0;
    const conVals = conLast >= 2 ? con.getRange(2, 13, conLast - 1, 2).getValues() : [];
    let conDirty = false;
    const flush = function() {
      if (logRows.length) {
        log.getRange(log.getLastRow() + 1, 1, logRows.length, logRows[0].length).setValues(logRows);
        logRows.length = 0;
      }
      if (conDirty) { con.getRange(2, 13, conVals.length, 2).setValues(conVals); conDirty = false; }
    };

    try {
    for (let i = 0; i < todo.length; i++) {
      if (testMode && done >= OUT_TEST_MODE_MAX) { stop = 'test'; break; }
      if (quota <= 0) { stop = 'quota'; break; }
      if (Date.now() - start > OUT_TIME_BUDGET_MS) { stop = 'time'; break; }
      const p = todo[i];
      const lang = outLangFor_(d, p);
      try {
        const opts = { htmlBody: outRenderEmail_(d, p, brand, charts), name: brand.orgName };
        if (hasCharts) opts.inlineImages = charts.inline;
        outSendMail_(p.email, outSubjectFor_(d, p, brand), outPlainText_(d, p, brand), opts);
        quota--; done++;
        // Test mode: the email went to your override address, so it is logged as a test
        // and the real person will still get it when you send for real.
        logRows.push([new Date(), d.campaign, p.email, p.name, p.from, p.ref, testMode ? 'Test' : 'Sent', (testMode ? 'Test Mode Override, ' : '') + lang]);
        const ci = p.row - 2;
        if (!testMode && p.from === 'Contact' && ci >= 0 && ci < conVals.length) {
          conVals[ci] = [new Date(), (Number(conVals[ci][1]) || 0) + 1];
          conDirty = true;
        }
      } catch (err) {
        failed++;
        logRows.push([new Date(), d.campaign, p.email, p.name, p.from, p.ref, 'Failed', outClean_(err.message, 200)]);
      }
      if (logRows.length >= 20) flush();
    }
    } finally {
      flush();
    }

    const left = todo.length - done - failed;
    let msg = testMode ? 'TEST MODE: ' + done + ' email(s) went to your Test Mode Override address, not to clients.' : 'Sent: ' + done + '.';
    if (failed) msg += ' Failed: ' + failed + ' (see the Email Log tab; they are tried again next time).';
    if (left > 0 && stop === 'quota') msg += ' Paused: ' + left + ' still to go, because Gmail\'s daily limit is reached. It carries on by itself when Gmail allows more (it checks every hour), and emails you when it is finished. You can close this window.';
    if (left > 0 && stop === 'time')  msg += ' ' + left + ' still to go: it carries on by itself within the hour.';
    if (left > 0 && stop === 'test')  msg += ' Clear "Test Mode Email Override" on the Settings tab to send for real.';
    if (left <= 0 && !testMode) msg += ' Everyone you chose has this email now.';
    try { outRefreshToday_(true); } catch (e) { /* the Today tab can wait */ }
    return { ok: true, msg: msg, sent: done, failed: failed, left: Math.max(left, 0), stop: stop, testMode: testMode, total: todo.length + Object.keys(sent).length };
  } finally {
    lock.releaseLock();
  }
}

// Runs every hour while a batch is waiting (paused by the daily limit, or scheduled).
function outreachContinue(e) {
  if (!outFromTrigger_(e)) outGuard_();   // Google's hourly timer, or you
  const job = outStoreGet_('job');
  if (!job) { outDeleteContinueTrigger_(); return; }
  if (job.startAt && Date.now() < job.startAt) return;              // scheduled for later
  if (getSettingValue('Test Mode Email Override')) return;          // never auto-send in test mode
  if (outQuotaLeft_() <= 0) return;                                 // Gmail limit still reached
  const d = outCleanDraft_(job.draft);
  const r = outRunBatch_(d, false);
  if (r.stop === 'busy') return;
  if (r.left <= 0) {
    outNotifyOwner_('finished', d, r);
    outFinishJob_();
    return;
  }
  if (r.stop === 'quota') {
    if (!job.pausedNotified || r.sent > 0) outNotifyOwner_('paused', d, r);
    job.pausedNotified = true;
  }
  job.startAt = 0;
  outStoreSet_('job', job);
}

function outFinishJob_() {
  outStoreSet_('job', null);
  outDeleteContinueTrigger_();
}

function outEnsureContinueTrigger_() {
  const has = ScriptApp.getProjectTriggers().some(function(t) { return t.getHandlerFunction() === 'outreachContinue'; });
  if (!has) ScriptApp.newTrigger('outreachContinue').timeBased().everyHours(1).create();
}
function outDeleteContinueTrigger_() {
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === 'outreachContinue') ScriptApp.deleteTrigger(t); });
}

function outJobStatus_() {
  const job = outStoreGet_('job');
  if (!job) return null;
  const d = outCleanDraft_(job.draft);
  const sentSet = outSentSet_(d.campaign);
  const sent = Object.keys(sentSet).length;
  const left = outAudience_(d).list.filter(function(p) { return !sentSet[p.email]; }).length;
  const tz = outTz_();
  let text;
  if (job.startAt && Date.now() < job.startAt) text = 'Scheduled to start ' + Utilities.formatDate(new Date(job.startAt), tz, 'EEE dd MMM yyyy, HH:mm') + '. ' + left + ' people.';
  else text = sent + ' sent, ' + left + ' still to go. It carries on by itself when Gmail allows more (checked every hour).';
  return { campaign: job.campaign, sent: sent, left: left, startAt: job.startAt || 0, text: text };
}

// A short note to you (the Sheet owner) when a batch pauses or finishes.
function outNotifyOwner_(kind, d, r) {
  const to = outOwnerEmail_();
  if (!to) return;
  const s = outJobStatusFor_(d);
  const subject = kind === 'finished'
    ? 'Batch email finished: ' + d.campaign
    : 'Batch email paused: ' + d.campaign + ' (' + s.left + ' still to go)';
  const body = kind === 'finished'
    ? 'Your batch email "' + d.campaign + '" has gone to everyone you chose: ' + s.sent + ' sent in total.' + (r.failed ? ' ' + r.failed + ' failed; see the Email Log tab.' : '')
    : 'Your batch email "' + d.campaign + '" is paused because Gmail\'s daily sending limit is reached. ' + s.sent + ' sent so far, ' + s.left + ' still to go.\n\n' +
      'You do not need to do anything: it carries on by itself when Gmail allows more (it checks every hour), and you get another email when it is finished.\n\n' +
      'To stop it: open the Sheet, EFIC Outreach -> Send Batch Email -> "Stop the running batch".';
  try {
    GmailApp.sendEmail(to, subject, body, { name: 'EFIC Outreach' });
  } catch (e) {
    console.warn('Owner note not sent: ' + e.message);
  }
}
function outJobStatusFor_(d) {
  const sentSet = outSentSet_(d.campaign);
  const left = outAudience_(d).list.filter(function(p) { return !sentSet[p.email]; }).length;
  return { sent: Object.keys(sentSet).length, left: left };
}


// ── ADD A CONTACT (a form, instead of typing into the tab) ──

function openAddContact() {
  outGuard_();
  setupOutreachTabsQuiet_();
  const html = HtmlService.createHtmlOutput(OUT_ADD_HTML).setWidth(560).setHeight(720);
  SpreadsheetApp.getUi().showModalDialog(html, 'Add a Contact');
}

function outreachAddData() {
  outGuard_();
  const groups = {}, countries = {};
  outAllRows_(OUT_TAB_CONTACTS).forEach(function(r) {
    const g = String(r[8] || '').trim(); if (g) groups[g] = true;
    const c = String(r[6] || '').trim(); if (c) countries[c] = true;
  });
  outRows_(SHEET_SUBMISSIONS, 7).forEach(function(r) { const c = String(r[6] || '').trim(); if (c) countries[c] = true; });
  return {
    groups: Object.keys(groups).sort(),
    countries: Object.keys(countries).sort(),
    langs: OUT_LANGS.map(function(L) { return { code: L[0], name: L[1] }; })
  };
}

// c: { name, email, phone, company, country, city, group, ok ('Yes'/'No'), notes, lang }
function outreachAddContact(c) {
  outGuard_();
  c = c || {};
  const p = {
    name:    outClean_(c.name, 120),
    email:   outNormEmail_(outClean_(c.email, 200)),
    phone:   outClean_(c.phone, 40),
    company: outClean_(c.company, 120),
    country: outClean_(c.country, 80),
    city:    outClean_(c.city, 80),
    group:   outClean_(c.group, 80),
    ok:      c.ok === 'Yes' ? 'Yes' : (c.ok === 'No' ? 'No' : ''),
    notes:   outClean_(c.notes, 1000),
    lang:    outLangCode_(c.lang) || ''
  };
  if (!p.name) return { ok: false, field: 'name', msg: 'Write the person\'s name first.' };
  if (!p.email && !p.phone) return { ok: false, field: 'email', msg: 'Add an email or a phone number, so you can reach them.' };
  if (p.email && !outValidEmail_(p.email)) return { ok: false, field: 'email', msg: 'This email does not look right: ' + p.email };
  if (!p.ok) return { ok: false, field: 'ok', msg: 'Choose Yes or No: has this person agreed to get your emails?' };
  const shownName = p.name;
  // Spreadsheet safety: text that starts with = + - @ is shown as text, never run as a formula.
  // (A phone number like +254 ... stays as it is: the Phone column is plain text.)
  ['name', 'company', 'country', 'city', 'group', 'notes'].forEach(function(k) {
    if (/^[=+\-@]/.test(p[k])) p[k] = "'" + p[k];
  });
  if (/^[=@]/.test(p.phone)) p.phone = "'" + p.phone;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, msg: 'The Sheet is busy. Try again in a moment.' };
  try {
    setupOutreachTabsQuiet_();
    const con = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(OUT_TAB_CONTACTS);
    const rows = outAllRows_(OUT_TAB_CONTACTS);
    if (p.email) {
      for (let i = 0; i < rows.length; i++) {
        if (outNormEmail_(rows[i][3]) === p.email) {
          return { ok: false, field: 'email', msg: p.email + ' is already on the Contacts tab: ' + (String(rows[i][2]).trim() || 'no name') +
            (rows[i][0] ? ' (' + rows[i][0] + ', row ' + (i + 2) + ')' : ' (row ' + (i + 2) + ')') + '. Change that row instead.' };
        }
      }
    }
    // Write into the first row after the last person (never over someone).
    let last = 1;
    rows.forEach(function(r, i) { if (r.slice(0, 15).some(function(v) { return String(v).trim() !== ''; })) last = i + 2; });
    const rowNo = last + 1;
    con.getRange(rowNo, 5).setNumberFormat('@');
    con.getRange(rowNo, 1, 1, 15).setValues([['', new Date(), p.name, p.email, p.phone, p.company, p.country, p.city, p.group, p.ok, p.notes, '', '', '', p.lang]]);
    outSyncContacts_();
    const id = String(con.getRange(rowNo, 1).getValue());
    const lead = String(con.getRange(rowNo, 12).getValue());
    let msg = 'Added ' + shownName + ' (' + id + ').';
    if (lead) msg += ' They also filled in your form: ' + lead + '.';
    if (p.email && outBlockedSet_()[p.email]) msg += ' Note: this email is on your Do Not Email list, so they get no batch emails.';
    else if (p.ok === 'No') msg += ' "OK to Email" is No, so they get no batch emails until you change it to Yes.';
    return { ok: true, msg: msg, id: id, row: rowNo };
  } finally {
    lock.releaseLock();
  }
}


// ── TODAY TAB  (what needs you today) ──────────────────────

// From the window and the menu (checked), and from the open trigger (outRefreshToday_ directly).
function refreshToday(silent) {
  outGuard_();
  return outRefreshToday_(silent);
}

function outRefreshToday_(silent) {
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


// ── THE BATCH EMAIL WINDOW (HTML, from src/outreach-dialog.html) ──

const OUT_DIALOG_HTML = "<!DOCTYPE html><html><head><base target=\"_top\"><meta charset=\"utf-8\">\n<style>\n*{box-sizing:border-box}\nbody{margin:0;font:14px/1.45 Calibri,Arial,sans-serif;color:#14213D;background:#F7F6F2}\n.wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;padding:14px;height:100vh}\n.col{overflow:auto;min-width:0}\n.card{background:#fff;border:1px solid #E2DFD6;border-top:3px solid #14213D;padding:14px 16px;margin:0 0 12px}\nh2{font:700 15px Montserrat,Arial,sans-serif;margin:0 0 10px}\nh2 span{display:inline-block;width:22px;height:22px;border-radius:50%;background:#14213D;color:#fff;text-align:center;line-height:22px;font-size:12px;margin-right:6px}\nlabel{display:block;font-weight:700;font-size:12.5px;margin:10px 0 4px}\nsmall,.hint{color:#4A5568;font-size:12px;font-weight:400}\ninput[type=text],input[type=datetime-local],textarea,select{width:100%;font:15px Calibri,Arial,sans-serif;padding:8px 10px;border:1px solid #CFCBBF;border-radius:3px;color:#14213D;background:#fff}\ninput:focus,textarea:focus,select:focus{outline:2px solid #E7B165;border-color:#14213D}\ntextarea{height:200px;resize:vertical}\n.chips{display:flex;flex-wrap:wrap;gap:6px}\n.chip{display:flex;align-items:center;gap:5px;border:1px solid #CFCBBF;border-radius:3px;padding:5px 8px;font-size:12.5px;background:#fff;cursor:pointer;font-weight:400;margin:0}\n.chip input{margin:0}\n.box{border-left:3px solid #E7B165;padding:4px 0 4px 10px;margin:8px 0}\n.top{display:flex;align-items:center;gap:8px;font-weight:700;margin:0}\n.types{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}\n.type{border:2px solid #CFCBBF;border-radius:3px;padding:8px;cursor:pointer;background:#fff;margin:0;font-weight:700}\n.type small{display:block;font-weight:400}\n.type.on{border-color:#14213D;background:#F7F6F2}\n.type input{position:absolute;opacity:0}\n.langs{display:flex;flex-wrap:wrap;gap:4px;align-items:center;border-bottom:2px solid #14213D;padding:0 0 6px;margin:4px 0 6px}\n.lang{font:700 12px Montserrat,Arial,sans-serif;padding:6px 9px;border:1px solid #CFCBBF;background:#fff;color:#14213D;border-radius:3px 3px 0 0;cursor:pointer}\n.lang.on{background:#14213D;color:#fff;border-color:#14213D}\n.lang .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#E7B165;margin-left:5px;vertical-align:middle}\n.lang.main:after{content:\" (main)\";font-weight:400}\n.addlang{width:auto;font-size:12px;padding:5px}\n.row2{display:grid;grid-template-columns:1fr 2fr;gap:6px}\n.tok{font-family:Consolas,monospace;font-size:12px;background:#F7F6F2;border:1px solid #E2DFD6;border-radius:3px;padding:2px 6px;cursor:pointer;color:#14213D}\n.tok:hover,.tok:focus-visible{border-color:#14213D}\n.toks{display:flex;flex-wrap:wrap;gap:4px;max-height:96px;overflow:auto}\n.tokgroup{font-size:11px;color:#4A5568;font-weight:700;width:100%;margin-top:4px}\n.count{background:#14213D;color:#fff;padding:12px 14px;margin:0 0 10px;font-size:13px}\n.count b{color:#E7B165;font-size:22px;font-family:Montserrat,Arial,sans-serif}\n.job{background:#fff;border:1px solid #C9924A;border-left:4px solid #C9924A;padding:10px 12px;margin:0 0 10px;display:none}\n.job.show{display:block}\n.btns{display:flex;gap:8px;flex-wrap:wrap}\nbutton{font:700 14px Montserrat,Arial,sans-serif;padding:11px 16px;border-radius:3px;cursor:pointer;border:2px solid #14213D}\n.gold{background:#E7B165;color:#14213D;border-color:#E7B165}\n.line{background:#fff;color:#14213D}\n.small{padding:6px 10px;font-size:12px}\nbutton:disabled{opacity:.5;cursor:default}\nbutton:focus-visible,.lang:focus-visible{outline:3px solid #14213D;outline-offset:2px}\n.msg{margin:10px 0 0;padding:10px 12px;border:1px solid #C9924A;background:#fff;display:none}\n.msg.show{display:block}\n.msg.bad:before{content:\"!\";display:inline-block;width:18px;height:18px;border-radius:50%;background:#14213D;color:#fff;text-align:center;font-weight:700;margin-right:6px;line-height:18px}\n.pv{background:#fff;border:1px solid #E2DFD6}\n.pvhead{padding:8px 12px;border-bottom:1px solid #E2DFD6;font-size:12.5px;color:#4A5568}\n.pvhead b{color:#14213D}\niframe{width:100%;height:440px;border:0;display:block}\n.only{display:none}\nbody[data-type=video] .only.video,body[data-type=news] .only.news,body[data-type=payment] .only.payment{display:block}\nbody[data-type=payment] .nopay{display:none}\n</style></head><body data-type=\"news\"><div class=\"wrap\"><div class=\"col\">\n\n<div class=\"card\"><h2><span>1</span>What kind of email</h2>\n<div class=\"types\" role=\"radiogroup\" aria-label=\"Kind of email\">\n<label class=\"type on\"><input type=\"radio\" name=\"type\" value=\"news\" checked>News / information<small>Updates, offers, tips</small></label>\n<label class=\"type\"><input type=\"radio\" name=\"type\" value=\"video\">Video<small>Link with a picture and a Watch button</small></label>\n<label class=\"type\"><input type=\"radio\" name=\"type\" value=\"payment\">Payment reminder<small>Clients with an unpaid invoice</small></label>\n</div></div>\n\n<div class=\"card\"><h2><span>2</span>Who gets it</h2>\n<div class=\"box\"><label class=\"top\"><input type=\"checkbox\" id=\"useLeads\" checked> Leads from your website form</label>\n<label>Stage</label><div class=\"chips\" id=\"stages\"></div><label>Status</label><div class=\"chips\" id=\"statuses\"></div>\n<div class=\"hint nopay\">Only leads who ticked the GDPR consent box.</div>\n<div class=\"hint only payment\">Only leads with an \"Active\" invoice in your Invoice Log. Set an invoice to \"Paid\" there and it gets no more reminders.</div></div>\n<div class=\"box nopay\"><label class=\"top\"><input type=\"checkbox\" id=\"useContacts\" checked> Contacts tab (potential clients)</label>\n<label>Group</label><div class=\"chips\" id=\"groups\"></div><div class=\"hint\">Only contacts with \"OK to Email\" = Yes.</div></div></div>\n\n<div class=\"card\"><h2><span>3</span>Your email</h2>\n<label for=\"campaign\">Campaign name <small>(same name = carry on where it stopped; new name = new email for everyone)</small></label>\n<input type=\"text\" id=\"campaign\" maxlength=\"80\">\n<label>Language <small>Each person gets their own language. No version in their language? They get your main one.</small></label>\n<div class=\"langs\" id=\"langs\"></div>\n<div class=\"btns\" style=\"margin:0 0 4px\"><button class=\"line small\" id=\"translate\" type=\"button\">Translate from main language</button>\n<button class=\"line small\" id=\"makeMain\" type=\"button\">Make this my main language</button>\n<button class=\"line small\" id=\"dropLang\" type=\"button\">Remove this version</button></div>\n<label for=\"headline\">Headline <small>(optional, big text at the top)</small></label><input type=\"text\" id=\"headline\" maxlength=\"120\">\n<label for=\"subject\">Subject</label><input type=\"text\" id=\"subject\" maxlength=\"150\">\n<label for=\"body\">Message <small>Blank line = new paragraph. \"- \" at the start of a line = bullet.</small></label>\n<textarea id=\"body\" maxlength=\"10000\"></textarea>\n<label>Tokens <small>Click to put one into the message. Any column of the person's row works: write its heading in double curly brackets.</small></label>\n<div class=\"toks\" id=\"toks\"></div>\n<div class=\"only video\"><label for=\"videoUrl\">Video link <small>YouTube shows its picture by itself</small></label><input type=\"text\" id=\"videoUrl\" maxlength=\"500\" placeholder=\"https://www.youtube.com/watch?v=...\"></div>\n<div class=\"only news\"><label for=\"imageUrl\">Picture link <small>(optional, a photo or banner at the top)</small></label><input type=\"text\" id=\"imageUrl\" maxlength=\"500\" placeholder=\"https://...\"></div>\n<label for=\"btnText\">Button <small>(optional)</small></label>\n<div class=\"row2\"><input type=\"text\" id=\"btnText\" maxlength=\"40\" placeholder=\"Button text\"><input type=\"text\" id=\"btnUrl\" maxlength=\"500\" placeholder=\"https://... (not needed for a video)\"></div>\n<label>When</label>\n<div class=\"chips\"><label class=\"chip\"><input type=\"radio\" name=\"when\" value=\"now\" checked> Now</label>\n<label class=\"chip\"><input type=\"radio\" name=\"when\" value=\"later\"> Later:</label>\n<input type=\"datetime-local\" id=\"startAt\" style=\"width:auto\"></div>\n</div></div>\n\n<div class=\"col\">\n<div class=\"count\" id=\"count\">Counting...</div>\n<div class=\"job\" id=\"job\"><b>Running batch:</b> <span id=\"jobText\"></span><div style=\"margin-top:8px\"><button class=\"line small\" id=\"stop\" type=\"button\">Stop the running batch</button></div></div>\n<div class=\"pv\"><div class=\"pvhead\">Preview (<b id=\"pvLang\"></b>) for <b id=\"pvName\">...</b> &nbsp;|&nbsp; Subject: <b id=\"pvSubject\"></b></div><iframe id=\"pv\" title=\"Email preview\"></iframe></div>\n<div class=\"card\" style=\"margin-top:12px\"><div class=\"btns\"><button class=\"line\" id=\"test\" type=\"button\">Send a test to me</button>\n<button class=\"gold\" id=\"send\" type=\"button\">Send</button><button class=\"line\" id=\"close\" type=\"button\">Close</button></div>\n<div class=\"msg\" id=\"msg\" role=\"status\" aria-live=\"polite\"></div></div>\n</div></div>\n<script>\n(function () {\n  var D = null, lastCount = null, armed = false, tCount = null, tPrev = null;\n  var V = {}, cur = 'EN', main = 'EN', type = 'news', shown = [];\n  var NAMES = {};\n  var TEMPLATES = {\n    news: { subject: '', body: 'Hi {{FirstName}},\\n\\n', btnText: '' },\n    video: { subject: 'New video: ', body: 'Hi {{FirstName}},\\n\\nWe made a short video for you about ...\\n\\n', btnText: 'Watch the video' },\n    payment: { subject: 'Payment reminder: invoice {{Invoice Number}}',\n      body: 'Dear {{FirstName}},\\n\\nThis is a friendly reminder that invoice {{Invoice Number}} from {{Date Issued}} for {{Currency}} {{Amount}} is still open.\\n\\n{{Invoice Box}}\\n\\nIf you have already paid, thank you, and please ignore this email. If you have a question, just reply to this email.\\n\\nKind regards,\\n{{OrgName}}', btnText: '' }\n  };\n  function $(id) { return document.getElementById(id); }\n  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;'); }\n  function pl(k, one, many) { return k + ' ' + (k === 1 ? one : many); }\n  function call(fn, arg1, arg2, ok) {\n    google.script.run.withSuccessHandler(ok).withFailureHandler(fail)[fn](arg1, arg2);\n  }\n  function chips(el, items, checked) {\n    el.innerHTML = items.map(function (it) {\n      var n = typeof it === 'string' ? it : it.name, c = typeof it === 'string' ? '' : ' (' + it.count + ')';\n      return '<label class=\"chip\"><input type=\"checkbox\" value=\"' + esc(n) + '\"' + (checked(n) ? ' checked' : '') + '> ' + esc(n) + c + '</label>';\n    }).join('') || '<span class=\"hint\">None yet. Add people on the Contacts tab.</span>';\n  }\n  function ticked(el) { return Array.prototype.slice.call(el.querySelectorAll('input:checked')).map(function (i) { return i.value; }); }\n  function save() { V[cur] = { subject: $('subject').value, body: $('body').value, btnText: $('btnText').value, headline: $('headline').value }; }\n  function load() { var v = V[cur] || {}; $('subject').value = v.subject || ''; $('body').value = v.body || ''; $('btnText').value = v.btnText || ''; $('headline').value = v.headline || ''; }\n  function filled(l) { return V[l] && V[l].subject && V[l].body; }\n  function draft() {\n    save();\n    var later = document.querySelector('input[name=when]:checked').value === 'later';\n    return { type: type, campaign: $('campaign').value, main: main, versions: V, btnUrl: $('btnUrl').value, videoUrl: $('videoUrl').value,\n      imageUrl: $('imageUrl').value, startAt: later ? $('startAt').value : '', leads: $('useLeads').checked, contacts: $('useContacts').checked,\n      stages: ticked($('stages')), statuses: ticked($('statuses')), groups: ticked($('groups')) };\n  }\n  function say(t, bad) { var m = $('msg'); m.textContent = t; m.className = 'msg show' + (bad ? ' bad' : ''); }\n  function busy(b) { $('send').disabled = b; $('test').disabled = b; }\n  function disarm() { armed = false; $('send').textContent = lastCount && lastCount.ready ? 'Send to ' + lastCount.ready + ' people' : 'Send'; }\n  function fail(e) { busy(false); say('Something went wrong: ' + (e && e.message ? e.message : e), true); }\n\n  function drawLangs() {\n    var opts = D.langs.filter(function (L) { return shown.indexOf(L.code) === -1; });\n    $('langs').innerHTML = shown.map(function (c) {\n      return '<button type=\"button\" class=\"lang' + (c === cur ? ' on' : '') + (c === main ? ' main' : '') + '\" data-lang=\"' + c + '\" aria-pressed=\"' + (c === cur) + '\" title=\"' + esc(NAMES[c] || c) + '\">' +\n        c + (filled(c) ? '<span class=\"dot\" aria-label=\"written\"></span>' : '') + '</button>';\n    }).join('') + '<select class=\"addlang\" id=\"addLang\" aria-label=\"Add a language\"><option value=\"\">+ language</option>' +\n      opts.map(function (L) { return '<option value=\"' + L.code + '\">' + esc(L.name) + ' (' + L.code + ')</option>'; }).join('') + '</select>';\n    $('translate').style.display = cur === main ? 'none' : '';\n    $('makeMain').style.display = cur === main ? 'none' : '';\n    $('dropLang').style.display = cur === main ? 'none' : '';\n    $('translate').textContent = 'Translate from ' + (NAMES[main] || main);\n  }\n  function drawTokens() {\n    var t = D.tokens, groups = [['Name', t.names], ['Your brand', t.brand]];\n    if (t.charts && t.charts.length) groups.push(['Dashboard charts (as a picture)', t.charts]);\n    if (type === 'payment') groups.push(['Invoice', t.invoice]);\n    groups.push(['Lead columns (Submissions)', t.lead]);\n    if (type !== 'payment') groups.push(['Contact columns', t.contact.filter(function (n) { return t.lead.indexOf(n) === -1; })]);\n    $('toks').innerHTML = groups.map(function (g) {\n      return '<span class=\"tokgroup\">' + esc(g[0]) + '</span>' + g[1].map(function (n) {\n        return '<button type=\"button\" class=\"tok\" data-tok=\"{{' + esc(n) + '}}\">{{' + esc(n) + '}}</button>';\n      }).join('');\n    }).join('');\n  }\n  function count() {\n    clearTimeout(tCount);\n    tCount = setTimeout(function () { call('outreachCount', draft(), undefined, showCount); }, 350);\n  }\n  function showCount(c) {\n    lastCount = c;\n    var s = c.skipped, bits = [];\n    if (s.noConsent) bits.push(pl(s.noConsent, 'lead', 'leads') + ' without consent');\n    if (s.notOk) bits.push(pl(s.notOk, 'contact', 'contacts') + ' not marked OK to Email');\n    if (s.unsubscribed) bits.push(s.unsubscribed + ' unsubscribed');\n    if (s.badEmail) bits.push(s.badEmail + ' with no valid email');\n    if (s.duplicate) bits.push(pl(s.duplicate, 'double', 'doubles'));\n    if (s.noInvoice && type === 'payment') bits.push(pl(s.noInvoice, 'lead', 'leads') + ' with no open invoice');\n    var langs = Object.keys(c.byLang).map(function (l) { return l + ' ' + c.byLang[l]; }).join(', ');\n    var fb = Object.keys(c.fallback).map(function (l) { return c.fallback[l] + ' ' + (NAMES[l] || l); });\n    var h = '<b>' + c.ready + '</b> people will get this email (' + pl(c.leads, 'lead', 'leads') + ', ' + pl(c.contacts, 'contact', 'contacts') + ')';\n    if (langs) h += '<br>In: ' + esc(langs) + '.';\n    if (fb.length) h += '<br>No version yet in their language: ' + esc(fb.join(', ')) + ' (they get ' + esc(NAMES[main] || main) + ').';\n    if (c.alreadySent) h += '<br>' + c.alreadySent + ' already got this campaign and are skipped.';\n    if (bits.length) h += '<br>Left out: ' + esc(bits.join(', ')) + '.';\n    if (c.unknownTokens.length) h += '<br>Unknown token(s), they stay empty: ' + esc(c.unknownTokens.map(function (t) { return '{{' + t + '}}'; }).join(' ')) + '.';\n    h += '<br>You can send about ' + c.quota + ' today' + (c.ready > c.quota ? '; the rest goes out by itself when Gmail allows more.' : '.');\n    if (D.testMode) h += '<br>TEST MODE is on: emails go to ' + esc(D.testMode) + '.';\n    $('count').innerHTML = h;\n    showJob(c.job);\n    disarm();\n  }\n  function showJob(j) {\n    $('job').className = 'job' + (j ? ' show' : '');\n    $('jobText').textContent = j ? '\"' + j.campaign + '\": ' + j.text : '';\n  }\n  function preview() {\n    clearTimeout(tPrev);\n    tPrev = setTimeout(function () {\n      call('outreachPreview', draft(), cur, function (p) {\n        $('pv').srcdoc = p.html || '<p style=\"font:14px Arial;color:#4A5568;padding:20px\">Write a subject and a message to see the preview.</p>';\n        $('pvSubject').textContent = p.subject; $('pvName').textContent = p.sampleName; $('pvLang').textContent = NAMES[p.lang] || p.lang;\n      });\n    }, 600);\n  }\n  function changed() { disarm(); count(); preview(); }\n  function setType(t, fillIn) {\n    type = t; document.body.setAttribute('data-type', t);\n    Array.prototype.forEach.call(document.querySelectorAll('.type'), function (el) { el.className = 'type' + (el.querySelector('input').value === t ? ' on' : ''); });\n    document.querySelector('input[name=type][value=' + t + ']').checked = true;\n    if (fillIn) {\n      var v = V[main] || {}, isTemplate = !v.body || Object.keys(TEMPLATES).some(function (k) { return v.body === TEMPLATES[k].body; });\n      if (isTemplate) { V[main] = { subject: TEMPLATES[t].subject, body: TEMPLATES[t].body, btnText: TEMPLATES[t].btnText, headline: v.headline || '' }; if (cur === main) load(); }\n    }\n    drawTokens(); drawLangs();\n  }\n  function init(d) {\n    D = d;\n    D.langs.forEach(function (L) { NAMES[L.code] = L.name; });\n    var dr = d.draft || {};\n    chips($('stages'), d.stages, function (n) { return dr.stages ? dr.stages.indexOf(n) > -1 : true; });\n    chips($('statuses'), d.statuses, function (n) { return dr.statuses ? dr.statuses.indexOf(n) > -1 : n !== 'Lost'; });\n    chips($('groups'), d.groups, function (n) { return dr.groups ? dr.groups.indexOf(n) > -1 : true; });\n    if (dr.leads === false) $('useLeads').checked = false;\n    if (dr.contacts === false) $('useContacts').checked = false;\n    V = dr.versions || {};\n    main = dr.main || 'EN'; cur = main;\n    shown = ['EN', 'FR', 'DE', 'SW', 'AR'];\n    d.langsInUse.concat(Object.keys(V)).concat([main]).forEach(function (l) { if (shown.indexOf(l) === -1) shown.push(l); });\n    if (!V[main]) V[main] = { subject: '', body: TEMPLATES.news.body, btnText: '', headline: '' };\n    $('campaign').value = dr.campaign || d.suggested;\n    $('btnUrl').value = dr.btnUrl || ''; $('videoUrl').value = dr.videoUrl || ''; $('imageUrl').value = dr.imageUrl || '';\n    if (dr.startAt) { document.querySelector('input[name=when][value=later]').checked = true; $('startAt').value = dr.startAt; }\n    setType(dr.type || 'news', false);\n    load(); drawLangs(); showJob(d.job);\n    changed();\n  }\n\n  document.addEventListener('input', function (e) {\n    if (!e.target.closest('.card')) return;\n    if (e.target.id === 'startAt') document.querySelector('input[name=when][value=later]').checked = true;\n    disarm();\n    if (e.target.type === 'checkbox' || e.target.id === 'campaign' || /subject|body|headline|btnText/.test(e.target.id)) count();\n    preview();\n    if (/subject|body/.test(e.target.id)) { save(); drawLangs(); }\n  });\n  document.addEventListener('change', function (e) {\n    if (e.target.name === 'type') { setType(e.target.value, true); changed(); return; }\n    if (e.target.id === 'addLang' && e.target.value) {\n      save(); var l = e.target.value; if (shown.indexOf(l) === -1) shown.push(l); cur = l; load(); drawLangs(); preview(); return;\n    }\n    if (e.target.type === 'checkbox' || e.target.type === 'radio') changed();\n  });\n  document.addEventListener('click', function (e) {\n    var b = e.target.closest('.lang');\n    if (b) { save(); cur = b.getAttribute('data-lang'); load(); drawLangs(); preview(); return; }\n    var t = e.target.closest('.tok');\n    if (t) {\n      var ta = $('body'), tok = t.getAttribute('data-tok'), a = ta.selectionStart || ta.value.length, z = ta.selectionEnd || a;\n      ta.value = ta.value.slice(0, a) + tok + ta.value.slice(z); ta.focus(); ta.selectionStart = ta.selectionEnd = a + tok.length;\n      save(); changed();\n    }\n  });\n  $('translate').addEventListener('click', function () {\n    save(); var target = cur; say('Translating to ' + (NAMES[target] || target) + '...');\n    google.script.run.withSuccessHandler(function (r) {\n      if (!r.ok) { say(r.msg, true); return; }\n      V[target] = { subject: r.subject, body: r.body, btnText: r.btnText, headline: r.headline };\n      if (cur === target) load();\n      drawLangs(); changed(); say('Translated by Google. Please read it once before you send.');\n    }).withFailureHandler(fail).outreachTranslate(draft(), main, target);\n  });\n  $('makeMain').addEventListener('click', function () { save(); if (!filled(cur)) { say('Write a subject and a message in this language first.', true); return; } main = cur; drawLangs(); changed(); });\n  $('dropLang').addEventListener('click', function () { delete V[cur]; cur = main; load(); drawLangs(); changed(); });\n  $('test').addEventListener('click', function () {\n    busy(true); say('Sending a test...');\n    google.script.run.withSuccessHandler(function (r) { busy(false); say(r.msg, !r.ok); }).withFailureHandler(fail).outreachSendTest(draft(), cur);\n  });\n  $('send').addEventListener('click', function () {\n    if (!lastCount || !lastCount.ready) { say('Nobody to send to yet. Tick who gets it in step 2.', true); return; }\n    var later = document.querySelector('input[name=when]:checked').value === 'later';\n    if (!armed) {\n      armed = true;\n      $('send').textContent = later ? 'Yes, schedule it' : 'Yes, send to ' + lastCount.ready + ' now';\n      say('Check the preview' + (Object.keys(V).length > 1 ? ' in each language' : '') + '. Click the gold button again to ' + (later ? 'schedule' : 'send') + '.');\n      return;\n    }\n    busy(true); say(later ? 'Scheduling...' : 'Sending... please keep this window open.');\n    google.script.run.withSuccessHandler(function (r) { busy(false); say(r.msg, !r.ok); count(); }).withFailureHandler(fail).outreachSend(draft());\n  });\n  $('stop').addEventListener('click', function () {\n    google.script.run.withSuccessHandler(function (r) { say(r.msg); showJob(null); count(); }).withFailureHandler(fail).outreachStop();\n  });\n  $('close').addEventListener('click', function () { google.script.host.close(); });\n  google.script.run.withSuccessHandler(init).withFailureHandler(fail).outreachDialogData();\n})();\n</script></body></html>\n";

// ── THE ADD A CONTACT WINDOW (HTML, from src/outreach-add.html) ──

const OUT_ADD_HTML = "<!DOCTYPE html><html><head><base target=\"_top\"><meta charset=\"utf-8\">\n<style>\n*{box-sizing:border-box}\nbody{margin:0;font:15px/1.45 Calibri,Arial,sans-serif;color:#14213D;background:#F7F6F2}\nform{padding:16px 18px 18px}\n.card{background:#fff;border:1px solid #E2DFD6;border-top:3px solid #14213D;padding:14px 16px;margin:0 0 12px}\nh2{font:700 15px Montserrat,Arial,sans-serif;margin:0 0 4px}\nlabel{display:block;font-weight:700;font-size:13px;margin:10px 0 4px}\nlabel small,.hint{color:#4A5568;font-size:12px;font-weight:400}\ninput[type=text],input[type=email],input[type=tel],select,textarea{width:100%;font:15px Calibri,Arial,sans-serif;padding:8px 10px;border:1px solid #CFCBBF;border-radius:3px;color:#14213D;background:#fff}\ninput:focus,select:focus,textarea:focus{outline:2px solid #E7B165;border-color:#14213D}\n#name{font-size:19px;padding:10px 12px}\ntextarea{height:64px;resize:vertical}\n.two{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}\n.yn{display:flex;gap:8px}\n.yn label{flex:1;margin:0;border:2px solid #CFCBBF;border-radius:3px;padding:9px 10px;cursor:pointer;background:#fff;font-size:14px}\n.yn label small{display:block}\n.yn input{margin:0 6px 0 0}\n.yn label.on{border-color:#14213D;background:#F7F6F2}\n.bad input,.bad select,.yn.bad label{border-color:#C9924A;background:#FFFDF8}\n.btns{display:flex;gap:8px}\nbutton{font:700 15px Montserrat,Arial,sans-serif;padding:12px 18px;border-radius:3px;cursor:pointer;border:2px solid #14213D}\n.gold{background:#E7B165;color:#14213D;border-color:#E7B165;flex:1}\n.line{background:#fff;color:#14213D}\nbutton:disabled{opacity:.5;cursor:default}\nbutton:focus-visible{outline:3px solid #14213D;outline-offset:2px}\n.msg{margin:10px 0 0;padding:10px 12px;border:1px solid #C9924A;background:#fff;display:none}\n.msg.show{display:block}\n.msg.good{border-color:#14213D;border-left:4px solid #E7B165}\n.msg.bad:before{content:\"!\";display:inline-block;width:18px;height:18px;border-radius:50%;background:#14213D;color:#fff;text-align:center;font-weight:700;margin-right:6px;line-height:18px}\n.count{font-size:12.5px;color:#4A5568;margin:6px 0 0}\n</style></head><body>\n<form id=\"f\" novalidate autocomplete=\"off\">\n<div class=\"card\">\n<h2>Who are you adding?</h2>\n<label for=\"name\">Full name</label>\n<input type=\"text\" id=\"name\" maxlength=\"120\" placeholder=\"e.g. Peter Mwangi\" required>\n<div class=\"two\">\n<div><label for=\"email\">Email</label><input type=\"email\" id=\"email\" maxlength=\"200\" placeholder=\"name@example.com\" inputmode=\"email\"></div>\n<div><label for=\"phone\">Phone / WhatsApp</label><input type=\"tel\" id=\"phone\" maxlength=\"40\" placeholder=\"+254 700 000000\"></div>\n</div>\n<div class=\"hint\">Email or phone: at least one.</div>\n</div>\n\n<div class=\"card\">\n<h2>Where they work and live <small class=\"hint\">(optional)</small></h2>\n<label for=\"company\">Company</label><input type=\"text\" id=\"company\" maxlength=\"120\">\n<div class=\"two\">\n<div><label for=\"country\">Country</label><input type=\"text\" id=\"country\" maxlength=\"80\" list=\"countries\"></div>\n<div><label for=\"city\">City</label><input type=\"text\" id=\"city\" maxlength=\"80\"></div>\n</div>\n<datalist id=\"countries\"></datalist>\n</div>\n\n<div class=\"card\">\n<h2>For your emails</h2>\n<div class=\"two\">\n<div><label for=\"group\">Group <small>pick one or type a new one</small></label><input type=\"text\" id=\"group\" maxlength=\"80\" list=\"groups\" placeholder=\"e.g. School friends\"></div>\n<div><label for=\"lang\">Language</label><select id=\"lang\"></select></div>\n</div>\n<datalist id=\"groups\"></datalist>\n<label id=\"okLabel\">Has this person agreed to get your emails?</label>\n<div class=\"yn\" role=\"radiogroup\" aria-labelledby=\"okLabel\" id=\"okBox\">\n<label><input type=\"radio\" name=\"ok\" value=\"Yes\">Yes<small>They said yes (WhatsApp, a call, a reply)</small></label>\n<label><input type=\"radio\" name=\"ok\" value=\"No\">Not yet<small>Saved, but no batch emails</small></label>\n</div>\n<label for=\"notes\">Notes / interests <small>(optional; you can use it as {{Notes / Interests}})</small></label>\n<textarea id=\"notes\" maxlength=\"1000\" placeholder=\"e.g. Coffee processing, wants machines from Europe\"></textarea>\n</div>\n\n<div class=\"btns\"><button class=\"gold\" id=\"save\" type=\"submit\">Save contact</button><button class=\"line\" id=\"close\" type=\"button\">Close</button></div>\n<div class=\"msg\" id=\"msg\" role=\"status\" aria-live=\"polite\"></div>\n<div class=\"count\" id=\"count\"></div>\n</form>\n<script>\n(function () {\n  var added = 0;\n  function $(id) { return document.getElementById(id); }\n  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\"/g, '&quot;'); }\n  function say(t, kind) { var m = $('msg'); m.textContent = t; m.className = 'msg show ' + (kind || ''); }\n  function mark(field) {\n    Array.prototype.forEach.call(document.querySelectorAll('.bad'), function (el) { el.classList.remove('bad'); });\n    if (!field) return;\n    var el = field === 'ok' ? $('okBox') : $(field);\n    if (!el) return;\n    (field === 'ok' ? el : el.parentNode).classList.add('bad');\n    var focus = field === 'ok' ? el.querySelector('input') : el;\n    focus.focus();\n  }\n  function ok() { var r = document.querySelector('input[name=ok]:checked'); return r ? r.value : ''; }\n  function drawYN() {\n    Array.prototype.forEach.call(document.querySelectorAll('.yn label'), function (l) { l.className = l.querySelector('input').checked ? 'on' : ''; });\n  }\n  function fill(d) {\n    $('groups').innerHTML = d.groups.map(function (g) { return '<option value=\"' + esc(g) + '\">'; }).join('');\n    $('countries').innerHTML = d.countries.map(function (g) { return '<option value=\"' + esc(g) + '\">'; }).join('');\n    $('lang').innerHTML = d.langs.map(function (L) { return '<option value=\"' + L.code + '\"' + (L.code === 'EN' ? ' selected' : '') + '>' + esc(L.name) + ' (' + L.code + ')</option>'; }).join('');\n  }\n  document.addEventListener('change', function (e) { if (e.target.name === 'ok') { drawYN(); mark(''); } });\n  $('f').addEventListener('submit', function (e) {\n    e.preventDefault();\n    var c = { name: $('name').value, email: $('email').value, phone: $('phone').value, company: $('company').value, country: $('country').value,\n      city: $('city').value, group: $('group').value, ok: ok(), notes: $('notes').value, lang: $('lang').value };\n    $('save').disabled = true; say('Saving...');\n    google.script.run.withSuccessHandler(function (r) {\n      $('save').disabled = false;\n      if (!r.ok) { say(r.msg, 'bad'); mark(r.field); return; }\n      mark(''); say(r.msg + ' Add the next one, or click Close.', 'good');\n      added++; $('count').textContent = added + ' added in this window.';\n      // Keep group, country, language and Yes/No for the next person of the same list.\n      ['name', 'email', 'phone', 'company', 'city', 'notes'].forEach(function (k) { $(k).value = ''; });\n      google.script.run.withSuccessHandler(fill).outreachAddData();\n      $('name').focus();\n    }).withFailureHandler(function (err) {\n      $('save').disabled = false; say('Something went wrong: ' + (err && err.message ? err.message : err), 'bad');\n    }).outreachAddContact(c);\n  });\n  $('close').addEventListener('click', function () { google.script.host.close(); });\n  google.script.run.withSuccessHandler(function (d) { fill(d); $('name').focus(); }).withFailureHandler(function (err) { say(String(err && err.message || err), 'bad'); }).outreachAddData();\n})();\n</script></body></html>\n";
