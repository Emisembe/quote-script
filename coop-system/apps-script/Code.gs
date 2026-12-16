// ===== COOP SYSTEM: main server file =====
// Google Apps Script bound to a Google Sheet. Sprint 1: setup, membership
// application with e-signature, staff approval, member login and account,
// loan calculator. See docs/DATA-DESIGN.md for every tab and rule.

var APP_VERSION = '0.1.1';

// ---- tabs (columns are only ever appended at the end) -----------------------
var TABS = {
  Settings: ['Key', 'Value', 'Description'],
  Members: ['Member ID', 'Full Name', 'Email', 'Phone', 'PIN Hash', 'Status', 'Date of Birth', 'National ID No',
    'Address', 'Occupation', 'Monthly Income', 'Next of Kin', 'Next of Kin Phone', 'Applied At', 'Joined Date',
    'Approved By', 'Payment Code', 'Recruited By', 'Agreement ID', 'Credentials Sent', 'Notes'],
  Staff: ['Staff ID', 'Full Name', 'Email', 'PIN Hash', 'Role', 'Status', 'Created At'],
  Contributions: ['Txn ID', 'Member ID', 'Payment Date', 'Amount', 'Type', 'Method', 'Reference', 'Proof File',
    'Recorded By', 'Recorded At', 'Status', 'Verified By', 'Verified At', 'Receipt No', 'Notes',
    'Currency', 'Original Amount', 'Exchange Rate'],
  Loans: ['Loan ID', 'Member ID', 'Applied At', 'Amount', 'Months', 'Monthly Rate', 'Monthly Instalment',
    'Total Repayable', 'Purpose', 'Self Cover', 'Guarantee Required', 'Status', 'Approved By', 'Approved At',
    'Disbursed At', 'Balance', 'Agreement ID', 'Notes'],
  Guarantors: ['Guarantee ID', 'Loan ID', 'Borrower ID', 'Guarantor ID', 'Amount Pledged', 'Status', 'Requested At',
    'Responded At', 'Agreement ID', 'Amount Recovered'],
  Repayments: ['Repayment ID', 'Loan ID', 'Member ID', 'Payment Date', 'Amount', 'Interest Part', 'Principal Part',
    'Method', 'Reference', 'Proof File', 'Recorded By', 'Recorded At', 'Status', 'Verified By', 'Verified At', 'Receipt No',
    'Currency', 'Original Amount', 'Exchange Rate'],
  ExchangeRates: ['Currency', 'Rate', 'Effective From', 'Set By', 'Set At', 'Notes'],
  Agreements: ['Agreement ID', 'Type', 'Member ID', 'Related ID', 'Version', 'Signed Name', 'Signed At',
    'Email Verified', 'PDF File', 'Signature File', 'Consents'],
  FollowUps: ['Follow-up ID', 'Loan ID', 'Member ID', 'Step', 'Due Date', 'Done At', 'Action', 'By', 'Notes'],
  Tickets: ['Ticket ID', 'Member ID', 'Opened At', 'Channel', 'Subject', 'Message', 'Status', 'Assigned To',
    'Resolved At', 'Resolution'],
  AuditLog: ['Timestamp', 'Actor', 'Action', 'Entity', 'Entity ID', 'Details']
};

var DEFAULT_SETTINGS = [
  ['COOP_NAME', '', 'Name shown on pages, receipts and agreements'],
  ['COOP_ADDRESS', '', 'Registered address, printed on agreements'],
  ['COOP_REG_NO', '', 'Registration number of the cooperative'],
  ['CURRENCY', '', 'Home currency code (UGX, KES, NGN, EUR ...). All balances are kept in it. Set it once, before the first payment'],
  ['CURRENCY_DECIMALS', 2, 'Decimals shown on amounts: 0 (for example UGX) or 2 (for example EUR)'],
  ['MEMBER_ID_PREFIX', 'MEM', 'Start of every member ID'],
  ['PAYMENT_CODE_PREFIX', 'C', 'Start of every payment code'],
  ['MIN_MEMBERSHIP_MONTHS', 6, 'Months of membership before a member can borrow'],
  ['MIN_MONTHLY_CONTRIBUTION', 0, 'Smallest monthly saving the rules require'],
  ['ENTRANCE_FEE', 0, 'One-time fee on joining'],
  ['LOAN_MULTIPLIER', 3, 'Loan limit = savings x this number, minus what is still owed'],
  ['LOAN_MULTIPLIER_GOOD', 4, 'Multiplier for members with a good record'],
  ['GOOD_RECORD_MONTHS', 12, 'Months of on-time saving for the good-record multiplier'],
  ['MONTHLY_INTEREST_RATE', 0.01, 'Interest per month on the reducing balance (0.01 = 1%)'],
  ['MAX_LOAN_MONTHS', 24, 'Longest repayment period'],
  ['MAX_GUARANTORS', 3, 'Most guarantors on one loan'],
  ['MAX_INSTALLMENT_INCOME_RATIO', 0.333, 'Monthly instalment may not exceed this share of monthly income'],
  ['BRAND_COLOR', '#0F766E', 'Main colour of the app'],
  ['APP_URL', '', 'Web app address, filled in after deployment'],
  ['SUPPORT_PHONE', '', 'Number for the Call a teller button'],
  ['SUPPORT_WHATSAPP', '', 'WhatsApp number, digits only with country code'],
  ['SUPPORT_EMAIL', '', 'Receives copies of agreements and alerts'],
  ['RECORDS_FOLDER_ID', '', 'Set by setup: Drive folder for signatures and PDFs'],
  ['AGREEMENT_VERSION', '2026-12', 'Version printed on every signed agreement']
];

var MONEY_TABS = ['Contributions', 'Loans', 'Guarantors', 'Repayments', 'AuditLog', 'Agreements', 'ExchangeRates'];

// ---- sheet helpers ------------------------------------------------------------------
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('The tab "' + name + '" is missing. Run Coop > Set up the system.');
  return sh;
}

// All rows of a tab as objects keyed by header, plus _row (sheet row number).
function rows_(name) {
  var sh = sheet_(name), headers = TABS[name], n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, headers.length).getValues().map(function (r, i) {
    var o = { _row: i + 2 };
    headers.forEach(function (h, j) { o[h] = r[j]; });
    return o;
  }).filter(function (o) { return o[headers[0]] !== '' && o[headers[0]] !== null; });
}

function append_(name, obj) {
  var headers = TABS[name], sh = sheet_(name);
  // A leading apostrophe keeps "+256..." as text instead of a formula; Sheets hides it.
  var row = headers.map(function (h) { var v = obj[h] === undefined ? '' : obj[h];
    return typeof v === 'string' && /^\+/.test(v) ? "'" + v : v; });
  sh.appendRow(row);
}

function update_(name, rowNo, changes) {
  var headers = TABS[name], sh = sheet_(name);
  Object.keys(changes).forEach(function (h) {
    var col = headers.indexOf(h) + 1;
    if (col < 1) throw new Error('Unknown column ' + h + ' in ' + name);
    sh.getRange(rowNo, col).setValue(changes[h]);
  });
}

var SETTINGS_CACHE_ = null;
function getSettings_() {
  if (SETTINGS_CACHE_) return SETTINGS_CACHE_;
  var out = {};
  DEFAULT_SETTINGS.forEach(function (d) { out[d[0]] = d[1]; });
  var sh = ss_().getSheetByName('Settings');
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
      if (r[0]) out[String(r[0]).trim()] = r[1];
    });
  }
  SETTINGS_CACHE_ = out;
  return out;
}

function setSetting_(key, value) {
  var sh = sheet_('Settings'), n = sh.getLastRow() - 1;
  var keys = n > 0 ? sh.getRange(2, 1, n, 1).getValues().map(function (r) { return r[0]; }) : [];
  var i = keys.indexOf(key);
  if (i === -1) sh.appendRow([key, value, '']); else sh.getRange(i + 2, 2).setValue(value);
  SETTINGS_CACHE_ = null;
}

function audit_(actor, action, entity, entityId, details) {
  append_('AuditLog', { 'Timestamp': new Date(), 'Actor': actor, 'Action': action, 'Entity': entity,
    'Entity ID': entityId, 'Details': typeof details === 'string' ? details : JSON.stringify(details || {}) });
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('The system is busy. Please try again in a moment.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function fmtDate_(d, withTime) {
  if (!d) return '';
  return Utilities.formatDate(new Date(d), Session.getScriptTimeZone(), withTime ? 'dd MMM yyyy, HH:mm' : 'dd MMM yyyy');
}

// ---- menu and setup -----------------------------------------------------------------
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Coop')
    .addItem('Set up the system', 'setupSystem')
    .addItem('Add a staff member', 'menuAddStaff')
    .addItem('Reset a staff PIN', 'menuResetStaffPin')
    .addSeparator()
    .addItem('Show web app links', 'menuShowLinks')
    .addToUi();
}

// Builds every tab, the settings and the Drive folder, and creates the first
// manager. Safe to run again: it only adds what is missing.
function setupSystem() {
  var ui = SpreadsheetApp.getUi(), ss = ss_();
  Object.keys(TABS).forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    var headers = TABS[name];
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold')
      .setBackground('#E6F2F1').setWrap(true);
    sh.setFrozenRows(1);
  });

  var settings = sheet_('Settings');
  if (settings.getLastRow() < 2) settings.getRange(2, 1, DEFAULT_SETTINGS.length, 3).setValues(DEFAULT_SETTINGS);
  else {
    var have = settings.getRange(2, 1, settings.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; });
    DEFAULT_SETTINGS.forEach(function (d) { if (have.indexOf(d[0]) === -1) settings.appendRow(d); });
  }
  SETTINGS_CACHE_ = null;
  var s = getSettings_();

  if (!s.COOP_NAME) {
    var r = ui.prompt('Name of the cooperative', 'This name appears on every page, receipt and agreement.', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK || !r.getResponseText().trim()) { ui.alert('Setup stopped. Run it again when ready.'); return; }
    setSetting_('COOP_NAME', plainText_(r.getResponseText(), 100));
  }
  if (!getSettings_().CURRENCY) {
    var c = ui.prompt('Currency', 'Enter the currency code, for example UGX, KES, NGN, GHS or EUR.', ui.ButtonSet.OK_CANCEL);
    if (c.getSelectedButton() !== ui.Button.OK || !c.getResponseText().trim()) { ui.alert('Setup stopped. Run it again when ready.'); return; }
    setSetting_('CURRENCY', plainText_(c.getResponseText(), 6).toUpperCase());
  }
  if (!getSettings_().SUPPORT_EMAIL) setSetting_('SUPPORT_EMAIL', Session.getEffectiveUser().getEmail());

  if (!getSettings_().RECORDS_FOLDER_ID) {
    var folder = DriveApp.createFolder(getSettings_().COOP_NAME + ' - Records (private)');
    setSetting_('RECORDS_FOLDER_ID', folder.getId());
  }

  // Number formats: PIN hashes and IDs stay text; money columns get 2 decimals.
  ['Members', 'Staff'].forEach(function (name) {
    var col = TABS[name].indexOf('PIN Hash') + 1;
    sheet_(name).getRange(2, col, sheet_(name).getMaxRows() - 1, 1).setNumberFormat('@');
  });

  // Money tabs: only the owner of the script may edit them by hand.
  MONEY_TABS.forEach(function (name) {
    var sh = sheet_(name);
    if (sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) return;
    var p = sh.protect().setDescription('Changed only by the Coop app');
    p.removeEditors(p.getEditors());
    if (p.canDomainEdit()) p.setDomainEdit(false);
  });

  var sheetOne = ss.getSheetByName('Sheet1');
  if (sheetOne && sheetOne.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sheetOne);

  if (rows_('Staff').length === 0) {
    ui.alert('Almost done', 'Next, create the first manager. This person approves new members and staff.', ui.ButtonSet.OK);
    menuAddStaff('Manager');
  }
  audit_(Session.getEffectiveUser().getEmail(), 'Setup', 'System', APP_VERSION, 'Setup run');
  ui.alert('Setup complete', 'Next steps:\n\n1. Fill in the remaining rows in the Settings tab.\n' +
    '2. Deploy the web app (see the install guide).\n3. Paste the web app address into APP_URL in Settings.', ui.ButtonSet.OK);
}

function menuAddStaff(forcedRole) {
  var ui = SpreadsheetApp.getUi();
  var name = ui.prompt('Staff member: full name', ui.ButtonSet.OK_CANCEL);
  if (name.getSelectedButton() !== ui.Button.OK || !name.getResponseText().trim()) return;
  var email = ui.prompt('Staff member: email address', ui.ButtonSet.OK_CANCEL);
  if (email.getSelectedButton() !== ui.Button.OK) return;
  var role = typeof forcedRole === 'string' ? forcedRole : '';
  if (!role) {
    var r = ui.prompt('Role', 'Type Teller, Verifier or Manager.', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return;
    role = r.getResponseText().trim();
    role = role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
    if (['Teller', 'Verifier', 'Manager'].indexOf(role) === -1) { ui.alert('The role must be Teller, Verifier or Manager.'); return; }
  }
  try {
    var res = addStaff_(name.getResponseText(), email.getResponseText(), role);
    ui.alert('Staff member created', 'Give these details to ' + res.name + ' in person. The PIN is shown only once.\n\n' +
      'Staff ID:  ' + res.id + '\nPIN:  ' + res.pin + '\nRole:  ' + role, ui.ButtonSet.OK);
  } catch (e) { ui.alert(e.message); }
}

function addStaff_(name, email, role) {
  name = plainText_(name, 120); email = (email || '').toString().trim().toLowerCase();
  if (!name) throw new Error('Name is required.');
  if (email && !EMAIL_RX.test(email)) throw new Error('"' + email + '" is not a valid email address.');
  return withLock_(function () {
    var staff = rows_('Staff');
    if (email && staff.some(function (s) { return s['Email'] === email; })) throw new Error('This email already belongs to a staff member.');
    var id = nextId_('STF', staff.map(function (s) { return s['Staff ID']; })), pin = generatePin_();
    append_('Staff', { 'Staff ID': id, 'Full Name': name, 'Email': email, 'PIN Hash': hashPin_(id, pin), 'Role': role,
      'Status': 'Active', 'Created At': new Date() });
    audit_(Session.getEffectiveUser().getEmail(), 'Staff added', 'Staff', id, role);
    return { id: id, pin: pin, name: name };
  });
}

function menuResetStaffPin() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Reset a staff PIN', 'Enter the Staff ID.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var id = r.getResponseText().trim().toUpperCase();
  var s = rows_('Staff').filter(function (x) { return String(x['Staff ID']).toUpperCase() === id; })[0];
  if (!s) { ui.alert('No staff member with ID ' + id + '.'); return; }
  var pin = generatePin_();
  update_('Staff', s._row, { 'PIN Hash': hashPin_(s['Staff ID'], pin) });
  audit_(Session.getEffectiveUser().getEmail(), 'Staff PIN reset', 'Staff', s['Staff ID'], '');
  ui.alert('New PIN for ' + s['Full Name'], 'Staff ID:  ' + s['Staff ID'] + '\nNew PIN:  ' + pin + '\n\nThe old PIN no longer works.', ui.ButtonSet.OK);
}

function menuShowLinks() {
  var url = getSettings_().APP_URL || ScriptApp.getService().getUrl();
  SpreadsheetApp.getUi().alert('Web app links', url ? 'Members:  ' + url + '\nApply:  ' + url + '?page=apply\nStaff:  ' + url + '?page=staff'
    : 'The web app is not deployed yet. See the install guide, step 6.', SpreadsheetApp.getUi().ButtonSet.OK);
}

// ---- web app ------------------------------------------------------------------------
function doGet(e) {
  var page = (e && e.parameter && e.parameter.page) || '';
  var file = page === 'staff' ? 'Staff' : 'Index';
  var t = HtmlService.createTemplateFromFile(file);
  t.cfg = publicConfig_(page);
  t.cfg.ref = plainText_(e && e.parameter && e.parameter.ref, 60);   // recruiter links: ?page=apply&ref=MEM-...
  return t.evaluate()
    .setTitle(getSettings_().COOP_NAME || 'Cooperative')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

// Only safe, public values go to the page.
function publicConfig_(page) {
  var s = getSettings_();
  return {
    name: s.COOP_NAME || 'Cooperative', currency: s.CURRENCY || '', color: s.BRAND_COLOR || '#0F766E',
    phone: s.SUPPORT_PHONE || '', whatsapp: String(s.SUPPORT_WHATSAPP || '').replace(/\D/g, ''),
    email: s.SUPPORT_EMAIL || '', page: page || '', version: APP_VERSION,
    minMonths: Number(s.MIN_MEMBERSHIP_MONTHS) || 0, multiplier: Number(s.LOAN_MULTIPLIER) || 0,
    rate: Number(s.MONTHLY_INTEREST_RATE) || 0, maxMonths: Number(s.MAX_LOAN_MONTHS) || 0, decimals: decimals_()
  };
}
// JSON that is safe inside a <script> tag.
function jsonForPage_(obj) { return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e'); }

// ---- finders --------------------------------------------------------------------------
function findMember_(id) {
  var k = String(id || '').trim().toUpperCase();
  var m = rows_('Members').filter(function (r) { return String(r['Member ID']).toUpperCase() === k; })[0];
  return m ? Object.assign(m, { pinHash: String(m['PIN Hash'] || ''), status: m['Status'] }) : null;
}
function findStaff_(id) {
  var k = String(id || '').trim().toUpperCase();
  var s = rows_('Staff').filter(function (r) { return String(r['Staff ID']).toUpperCase() === k; })[0];
  return s ? Object.assign(s, { pinHash: String(s['PIN Hash'] || ''), status: s['Status'] }) : null;
}
function requireStaff_(staffId, pin, roles) {
  var v = verifyLogin_('s', staffId, pin, findStaff_);
  if (!v.ok) throw new Error(v.message);
  if (roles && roles.indexOf(v.person['Role']) === -1) throw new Error('Your role (' + v.person['Role'] + ') cannot do this.');
  return v.person;
}

// Everything the loan rules need about one member.
function memberProfile_(m) {
  var id = m['Member ID'];
  var loansAll = rows_('Loans'), loanStatus = {};
  loansAll.forEach(function (l) { loanStatus[l['Loan ID']] = l['Status']; });
  return {
    id: id, status: m['Status'], joinedDate: m['Joined Date'], monthlyIncome: Number(m['Monthly Income']) || 0,
    goodRecord: false,   // Sprint 4
    contributions: rows_('Contributions').filter(function (c) { return c['Member ID'] === id; }).map(function (c) {
      return { status: c['Status'], type: c['Type'], amount: Number(c['Amount']) || 0, date: c['Payment Date'],
        receipt: c['Receipt No'], method: c['Method'], ref: c['Reference'], txn: c['Txn ID'],
        currency: c['Currency'] || '', original: Number(c['Original Amount']) || 0, fx: Number(c['Exchange Rate']) || 0 }; }),
    loans: loansAll.filter(function (l) { return l['Member ID'] === id; }).map(function (l) {
      return { id: l['Loan ID'], status: l['Status'], amount: Number(l['Amount']) || 0, balance: Number(l['Balance']) || 0,
        selfCover: Number(l['Self Cover']) || 0, instalment: Number(l['Monthly Instalment']) || 0, months: l['Months'] }; }),
    pledges: rows_('Guarantors').filter(function (g) { return g['Guarantor ID'] === id; }).map(function (g) {
      return { loanId: g['Loan ID'], borrowerId: g['Borrower ID'], status: g['Status'], amount: Number(g['Amount Pledged']) || 0,
        loanStatus: loanStatus[g['Loan ID']] || '' }; })
  };
}

// =====================================================================================
// PUBLIC API: functions the pages call (no trailing underscore). Each returns a
// plain object and never returns a PIN, a PIN hash or another member's data.
// =====================================================================================

function apiSendCode(email) {
  try { return sendEmailCode_(email, 'apply', getSettings_().COOP_NAME); }
  catch (e) { return { ok: false, message: e.message }; }
}

var APPLY_FIELDS = [
  ['fullName', 'Full name', 120, true], ['email', 'Email', 120, true], ['phone', 'Phone', 30, true],
  ['dob', 'Date of birth', 10, true], ['nationalId', 'National ID number', 40, true], ['address', 'Address', 200, true],
  ['occupation', 'Occupation', 80, true], ['income', 'Monthly income', 15, true], ['kin', 'Next of kin', 120, true],
  ['kinPhone', 'Next of kin phone', 30, true], ['recruitedBy', 'Introduced by', 60, false]
];
var CONSENTS = [
  ['rules', 'I agree to the rules of the Cooperative (section 1).'],
  ['followup', 'I agree to be followed up if I do not pay, as set out in section 3.'],
  ['setoff', 'I agree that money I owe may be deducted from my savings (section 3.3).'],
  ['data', 'I agree that my personal information is stored and used as set out in section 5.'],
  ['esign', 'I agree to sign electronically (section 7).']
];

function cleanApplication_(f) {
  f = f || {};
  var out = {}, missing = [];
  APPLY_FIELDS.forEach(function (d) {
    var v = plainText_(f[d[0]], d[2]);
    if (d[3] && !v) missing.push(d[1]);
    out[d[0]] = v;
  });
  if (missing.length) throw new Error('Please fill in: ' + missing.join(', ') + '.');
  out.phone = phone_(f.phone); out.kinPhone = phone_(f.kinPhone);
  if (out.phone.replace(/\D/g, '').length < 7) throw new Error('Please enter a valid phone number.');
  if (out.kinPhone.replace(/\D/g, '').length < 7) throw new Error('Please enter a valid phone number for your next of kin.');
  out.email = out.email.toLowerCase();
  if (!EMAIL_RX.test(out.email)) throw new Error('Please enter a valid email address.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.dob)) throw new Error('Please enter the date of birth as a date.');
  var income = Number(String(out.income).replace(/[^\d.]/g, ''));
  if (!(income >= 0)) throw new Error('Monthly income must be a number.');
  out.income = income;
  return out;
}

// Phone numbers: digits, spaces, brackets and dashes, with an optional leading +.
function phone_(v) {
  var t = String(v || '').trim(), plus = t.charAt(0) === '+';
  t = t.replace(/[^\d\s()\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 25);
  return (plus ? '+' : '') + t.replace(/^[\-\s]+/, '');
}

// Exchange rates keep 6 significant digits: 3,712.5 or 0.000269
function fmtRate_(r) {
  var t = String(Number(Number(r).toPrecision(6)));
  if (/e/i.test(t)) t = Number(r).toFixed(12).replace(/0+$/, '');
  var parts = t.split('.');
  return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (parts[1] ? '.' + parts[1] : '');
}

function decimals_() { return Number(getSettings_().CURRENCY_DECIMALS) === 0 ? 0 : 2; }

// 1200000 -> "1,200,000.00" (or "1,200,000" when CURRENCY_DECIMALS is 0)
function money_(n, decimals) {
  var dp = decimals === undefined ? decimals_() : decimals;
  var parts = (Math.round((Number(n) || 0) * 100) / 100).toFixed(dp).split('.');
  return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (parts[1] ? '.' + parts[1] : '');
}

function agreementData_(app, extra) {
  var s = getSettings_();
  return Object.assign({
    coopName: s.COOP_NAME, coopAddress: s.COOP_ADDRESS, coopRegNo: s.COOP_REG_NO, currency: s.CURRENCY,
    entranceFee: Number(s.ENTRANCE_FEE) || 0, minContribution: Number(s.MIN_MONTHLY_CONTRIBUTION) || 0,
    minMonths: Number(s.MIN_MEMBERSHIP_MONTHS) || 0, version: s.AGREEMENT_VERSION, app: app,
    consents: CONSENTS, signedName: '', signedAt: '', signature: '', emailVerified: '', agreementId: '', preview: true
  }, extra || {});
}

function renderAgreement_(data) {
  var t = HtmlService.createTemplateFromFile('AgreementMembership');
  t.d = data;
  return t.evaluate().getContent();
}

// The applicant sees the full agreement with their own details before signing.
function apiPreviewAgreement(form) {
  try { return { ok: true, html: renderAgreement_(agreementData_(cleanApplication_(form))), consents: CONSENTS }; }
  catch (e) { return { ok: false, message: e.message }; }
}

// form: the fields above + consents{key:true} + signedName + signature (PNG data URL) + code
function apiSubmitApplication(form) {
  try {
    var app = cleanApplication_(form);
    var missingConsent = CONSENTS.filter(function (c) { return !(form.consents && form.consents[c[0]] === true); });
    if (missingConsent.length) throw new Error('Please tick every consent box before signing.');
    var signedName = plainText_(form.signedName, 120);
    if (!signedName || signedName.toLowerCase() !== app.fullName.toLowerCase())
      throw new Error('Type your full name exactly as above to sign.');
    var sig = String(form.signature || '');
    if (!/^data:image\/png;base64,[A-Za-z0-9+\/]+=*$/.test(sig) || sig.length < 1500 || sig.length > 400000)
      throw new Error('Please draw your signature in the box.');
    if (!checkEmailCode_(app.email, 'apply', form.code)) throw new Error('The email code is wrong or has expired. Please request a new one.');

    var s = getSettings_();
    var result = withLock_(function () {
      var members = rows_('Members');
      var same = members.filter(function (m) { return String(m['Email']).toLowerCase() === app.email && m['Status'] !== 'Rejected'; })[0];
      if (same) throw new Error('An application or membership already exists for this email. Please contact the office.');
      var memberId = nextId_(s.MEMBER_ID_PREFIX || 'MEM', members.map(function (m) { return m['Member ID']; }));
      var agreementId = nextId_('AGR', rows_('Agreements').map(function (a) { return a['Agreement ID']; }));
      var now = new Date();

      var folder = memberFolder_(memberId);
      var sigBlob = Utilities.newBlob(Utilities.base64Decode(sig.split(',')[1]), 'image/png', memberId + ' signature.png');
      var sigFile = folder.createFile(sigBlob);
      var html = renderAgreement_(agreementData_(app, { preview: false, signedName: signedName, signedAt: fmtDate_(now, true),
        signature: sig, emailVerified: 'Yes', agreementId: agreementId, memberId: memberId, appliedAt: fmtDate_(now, true) }));
      var pdf = folder.createFile(Utilities.newBlob(html, 'text/html', 'agreement.html').getAs('application/pdf')
        .setName(memberId + ' Membership Application ' + agreementId + '.pdf'));

      append_('Members', { 'Member ID': memberId, 'Full Name': app.fullName, 'Email': app.email, 'Phone': app.phone,
        'PIN Hash': '', 'Status': 'Pending', 'Date of Birth': app.dob, 'National ID No': app.nationalId,
        'Address': app.address, 'Occupation': app.occupation, 'Monthly Income': app.income, 'Next of Kin': app.kin,
        'Next of Kin Phone': app.kinPhone, 'Applied At': now, 'Recruited By': app.recruitedBy, 'Agreement ID': agreementId });
      append_('Agreements', { 'Agreement ID': agreementId, 'Type': 'Membership', 'Member ID': memberId, 'Related ID': '',
        'Version': s.AGREEMENT_VERSION, 'Signed Name': signedName, 'Signed At': now, 'Email Verified': 'Yes',
        'PDF File': pdf.getId(), 'Signature File': sigFile.getId(), 'Consents': CONSENTS.map(function (c) { return c[0]; }).join(',') });
      audit_(memberId, 'Application submitted', 'Members', memberId, { agreement: agreementId });
      return { memberId: memberId, agreementId: agreementId, pdf: pdf };
    });

    var body = '<p style="margin:0 0 12px">Dear ' + htmlEscape_(app.fullName) + ',</p>' +
      '<p style="margin:0 0 12px">Thank you for applying to join ' + htmlEscape_(s.COOP_NAME) + '. Your signed application is attached.</p>' +
      '<p style="margin:0 0 12px">Application reference: <b>' + result.memberId + '</b></p>' +
      '<p style="margin:0">We will review it and email you your member ID and PIN once it is approved.</p>';
    var mail = { to: app.email, subject: s.COOP_NAME + ': your membership application', htmlBody: emailShell_(s.COOP_NAME, 'Application received', body),
      body: 'Thank you for applying. Your application reference is ' + result.memberId + '. Your signed application is attached.',
      attachments: [result.pdf.getBlob()] };
    if (s.SUPPORT_EMAIL) mail.bcc = s.SUPPORT_EMAIL;
    var mailed = true;
    try { MailApp.sendEmail(mail); } catch (mailErr) { mailed = false; audit_(result.memberId, 'Email failed', 'Members', result.memberId, mailErr.message); }
    return { ok: true, reference: result.memberId, agreementId: result.agreementId, mailed: mailed };
  } catch (e) { return { ok: false, message: e.message }; }
}

function memberFolder_(memberId) {
  var root = DriveApp.getFolderById(getSettings_().RECORDS_FOLDER_ID);
  var members = root.getFoldersByName('Members'), mf = members.hasNext() ? members.next() : root.createFolder('Members');
  var own = mf.getFoldersByName(memberId);
  return own.hasNext() ? own.next() : mf.createFolder(memberId);
}

// ---- member portal ----------------------------------------------------------------------
function apiLogin(id, pin) {
  try {
    var v = verifyLogin_('m', id, pin, findMember_);
    if (!v.ok) return v;
    return { ok: true, account: accountView_(v.person) };
  } catch (e) { return { ok: false, message: e.message }; }
}

function apiAccount(id, pin) { return apiLogin(id, pin); }

function accountView_(m) {
  var s = getSettings_(), p = memberProfile_(m);
  var check = checkLoan_(p, 0, 1, s);
  var general = memberBlockers_(p, s);
  return {
    id: m['Member ID'], name: m['Full Name'], paymentCode: m['Payment Code'], joined: fmtDate_(m['Joined Date']),
    monthsIn: check.monthsIn, savings: check.savings, freeSavings: check.freeSavings, limit: check.limit,
    owed: owedOn_(p.loans), canBorrow: general.length === 0, blockers: general,
    loans: p.loans.map(function (l) { return { id: l.id, status: l.status, amount: l.amount, balance: l.balance, instalment: l.instalment }; }),
    pledges: p.pledges.map(function (g) { return { loanId: g.loanId, status: g.status, amount: g.amount, loanStatus: g.loanStatus }; }),
    payments: p.contributions.slice(-20).reverse().map(function (c) {
      var foreign = c.currency && String(c.currency).toUpperCase() !== String(s.CURRENCY).toUpperCase();
      return { date: fmtDate_(c.date), type: c.type, amount: c.amount, status: c.status, receipt: c.receipt || '',
        paidIn: foreign ? c.currency : '', original: foreign ? c.original : 0, fx: foreign ? c.fx : 0 }; }),
    rates: currentRates_(ratesList_(), s.CURRENCY).map(function (r) { return { currency: r.currency, rate: r.rate }; })
  };
}

function apiCheckLoan(id, pin, amount, months) {
  try {
    var v = verifyLogin_('m', id, pin, findMember_);
    if (!v.ok) return v;
    var r = checkLoan_(memberProfile_(v.person), Number(amount), Number(months), getSettings_());
    return { ok: true, result: r };
  } catch (e) { return { ok: false, message: e.message }; }
}

// ---- exchange rates ------------------------------------------------------------------------
function ratesList_() {
  return rows_('ExchangeRates').map(function (r) {
    return { currency: String(r['Currency']).toUpperCase(), rate: Number(r['Rate']) || 0, from: r['Effective From'],
      setBy: r['Set By'], setAt: r['Set At'], notes: r['Notes'] };
  });
}

// Converts a payment made in any currency to the home currency at the rate of
// its payment date. Sprint 2 stores the result on the payment, so the rate is
// locked: later rate changes never alter old payments or receipts.
function convertPayment_(amount, currency, paymentDate) {
  var s = getSettings_(), home = String(s.CURRENCY).toUpperCase();
  currency = String(currency || home).trim().toUpperCase();
  var c = toHome_(amount, currency, ratesList_(), paymentDate || new Date(), home);
  return { 'Amount': c.amount, 'Currency': currency, 'Original Amount': round2_(amount), 'Exchange Rate': c.rate };
}

function apiRates(staffId, pin) {
  try {
    var st = requireStaff_(staffId, pin), s = getSettings_(), all = ratesList_(), names = {};
    rows_('Staff').forEach(function (x) { names[x['Staff ID']] = x['Full Name']; });
    return { ok: true, home: s.CURRENCY, canEdit: st['Role'] === 'Manager',
      current: currentRates_(all, s.CURRENCY).map(function (r) { return { currency: r.currency, rate: r.rate, from: fmtDate_(r.from) }; }),
      history: all.slice(-50).reverse().map(function (r) { return { currency: r.currency, rate: r.rate, from: fmtDate_(r.from),
        setBy: names[r.setBy] || r.setBy, setAt: fmtDate_(r.setAt, true), notes: r.notes }; }) };
  } catch (e) { return { ok: false, message: e.message }; }
}

// Managers set a rate as often as they like. Each change is a new row (history
// is kept) and is written to the audit log. effectiveFrom: 'yyyy-mm-dd', empty for today.
function apiSetRate(staffId, pin, currency, rate, effectiveFrom, notes) {
  try {
    var st = requireStaff_(staffId, pin, ['Manager']), s = getSettings_();
    var code = String(currency || '').trim().toUpperCase(), home = String(s.CURRENCY).toUpperCase();
    rate = Number(String(rate).replace(/[^\d.]/g, ''));
    if (!/^[A-Z]{3}$/.test(code)) throw new Error('Use a 3-letter currency code, for example USD, EUR or KES.');
    if (code === home) throw new Error(home + ' is the home currency. Its rate is always 1.');
    if (!(rate > 0) || rate > 1e9) throw new Error('Enter a rate above 0.');
    var from;
    if (effectiveFrom) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(effectiveFrom));
      if (!m) throw new Error('Enter the date as a date.');
      from = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    } else { var now = new Date(); from = new Date(now.getFullYear(), now.getMonth(), now.getDate()); }
    withLock_(function () {
      append_('ExchangeRates', { 'Currency': code, 'Rate': rate, 'Effective From': from, 'Set By': st['Staff ID'],
        'Set At': new Date(), 'Notes': plainText_(notes, 200) });
      audit_(st['Staff ID'], 'Exchange rate set', 'ExchangeRates', code, { rate: rate, from: fmtDate_(from) });
    });
    return { ok: true, message: '1 ' + code + ' = ' + fmtRate_(rate) + ' ' + home + ' from ' + fmtDate_(from) + '.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

// ---- staff portal ----------------------------------------------------------------------
function apiStaffLogin(staffId, pin) {
  try {
    var st = requireStaff_(staffId, pin);
    return { ok: true, staff: { id: st['Staff ID'], name: st['Full Name'], role: st['Role'] } };
  } catch (e) { return { ok: false, message: e.message }; }
}

function apiPendingApplications(staffId, pin) {
  try {
    requireStaff_(staffId, pin);
    var list = rows_('Members').filter(function (m) { return m['Status'] === 'Pending'; }).map(function (m) {
      return { id: m['Member ID'], name: m['Full Name'], email: m['Email'], phone: m['Phone'], occupation: m['Occupation'],
        income: Number(m['Monthly Income']) || 0, kin: m['Next of Kin'], appliedAt: fmtDate_(m['Applied At'], true),
        recruitedBy: m['Recruited By'], agreementId: m['Agreement ID'] };
    });
    return { ok: true, list: list };
  } catch (e) { return { ok: false, message: e.message }; }
}

function nextPaymentCode_() {
  var prefix = String(getSettings_().PAYMENT_CODE_PREFIX || 'C'), max = 0;
  rows_('Members').forEach(function (m) {
    var c = String(m['Payment Code'] || '');
    if (c.indexOf(prefix) === 0) { var n = parseInt(c.slice(prefix.length), 10); if (n > max) max = n; }
  });
  return prefix + ('000' + (max + 1)).slice(-Math.max(4, String(max + 1).length));
}

function apiApproveApplication(staffId, pin, memberId) {
  try {
    var st = requireStaff_(staffId, pin, ['Manager']), s = getSettings_();
    var out = withLock_(function () {
      var m = findMember_(memberId);
      if (!m) throw new Error('Application not found.');
      if (m['Status'] !== 'Pending') throw new Error('This application is already ' + m['Status'] + '.');
      var newPin = generatePin_(), code = nextPaymentCode_();
      update_('Members', m._row, { 'Status': 'Active', 'Joined Date': new Date(), 'Approved By': st['Staff ID'],
        'Payment Code': code, 'PIN Hash': hashPin_(m['Member ID'], newPin) });
      audit_(st['Staff ID'], 'Application approved', 'Members', m['Member ID'], { paymentCode: code });
      return { m: m, pin: newPin, code: code };
    });
    sendCredentials_(out.m, out.pin, out.code, false);
    update_('Members', out.m._row, { 'Credentials Sent': new Date() });
    return { ok: true, message: out.m['Full Name'] + ' is now a member. Their ID and PIN were emailed to ' + out.m['Email'] + '.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function apiRejectApplication(staffId, pin, memberId, reason) {
  try {
    var st = requireStaff_(staffId, pin, ['Manager']);
    reason = plainText_(reason, 300);
    if (!reason) throw new Error('Please give a reason. It is recorded and sent to the applicant.');
    var m = withLock_(function () {
      var m = findMember_(memberId);
      if (!m || m['Status'] !== 'Pending') throw new Error('This application is not pending.');
      update_('Members', m._row, { 'Status': 'Rejected', 'Notes': 'Rejected: ' + reason });
      audit_(st['Staff ID'], 'Application rejected', 'Members', m['Member ID'], reason);
      return m;
    });
    var s = getSettings_();
    MailApp.sendEmail({ to: m['Email'], subject: s.COOP_NAME + ': your membership application',
      body: 'Dear ' + m['Full Name'] + ',\n\nWe are sorry, your application was not approved. Reason: ' + reason,
      htmlBody: emailShell_(s.COOP_NAME, 'About your application', '<p style="margin:0 0 12px">Dear ' + htmlEscape_(m['Full Name']) +
        ',</p><p style="margin:0 0 12px">We are sorry, your application was not approved.</p><p style="margin:0">Reason: ' + htmlEscape_(reason) + '</p>') });
    return { ok: true, message: 'Application rejected and the applicant was informed.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function apiFindMember(staffId, pin, query) {
  try {
    requireStaff_(staffId, pin);
    var q = plainText_(query, 60).toLowerCase();
    if (q.length < 2) return { ok: true, list: [] };
    var list = rows_('Members').filter(function (m) {
      return [m['Member ID'], m['Full Name'], m['Email'], m['Phone'], m['Payment Code']].some(function (v) {
        return String(v || '').toLowerCase().indexOf(q) !== -1; });
    }).slice(0, 20).map(function (m) {
      return { id: m['Member ID'], name: m['Full Name'], email: m['Email'], phone: m['Phone'], status: m['Status'],
        paymentCode: m['Payment Code'], joined: fmtDate_(m['Joined Date']) };
    });
    return { ok: true, list: list };
  } catch (e) { return { ok: false, message: e.message }; }
}

function apiResetMemberPin(staffId, pin, memberId) {
  try {
    var st = requireStaff_(staffId, pin);
    var out = withLock_(function () {
      var m = findMember_(memberId);
      if (!m || m['Status'] !== 'Active') throw new Error('Only active members can get a new PIN.');
      var newPin = generatePin_();
      update_('Members', m._row, { 'PIN Hash': hashPin_(m['Member ID'], newPin), 'Credentials Sent': new Date() });
      audit_(st['Staff ID'], 'Member PIN reset', 'Members', m['Member ID'], '');
      return { m: m, pin: newPin };
    });
    sendCredentials_(out.m, out.pin, out.m['Payment Code'], true);
    return { ok: true, message: 'A new PIN was emailed to ' + out.m['Email'] + '. The old PIN no longer works.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function sendCredentials_(m, pin, paymentCode, isReset) {
  var s = getSettings_(), url = s.APP_URL || '';
  var mono = 'font:700 22px/1.3 Consolas,Menlo,monospace;letter-spacing:2px';
  var inner = '<p style="margin:0 0 16px">Dear ' + htmlEscape_(m['Full Name']) + ',</p>' +
    '<p style="margin:0 0 16px">' + (isReset ? 'Here is your new PIN. Your old PIN no longer works.'
      : 'Welcome to ' + htmlEscape_(s.COOP_NAME) + '. Your membership has been approved.') + '</p>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="background:#f3f4f6;border-radius:8px;width:100%;margin:0 0 16px">' +
    '<tr><td style="padding:14px 18px;color:#555">Member ID</td><td style="padding:14px 18px;' + mono + '">' + htmlEscape_(m['Member ID']) + '</td></tr>' +
    '<tr><td style="padding:14px 18px;color:#555">PIN</td><td style="padding:14px 18px;' + mono + '">' + pin + '</td></tr>' +
    '<tr><td style="padding:14px 18px;color:#555">Payment code</td><td style="padding:14px 18px;' + mono + '">' + htmlEscape_(paymentCode) + '</td></tr></table>' +
    '<p style="margin:0 0 16px">Use your <b>payment code</b> as the reference on every payment, so that it is credited to you.</p>' +
    (url ? '<p style="margin:0 0 16px"><a href="' + url + '" style="display:inline-block;background:' + (s.BRAND_COLOR || '#0F766E') +
      ';color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:700">Open my account</a></p>' : '') +
    '<p style="margin:0;color:#555">Lost your PIN? Reply to this email or ask a teller for a new one.</p>';
  MailApp.sendEmail({ to: m['Email'], subject: s.COOP_NAME + (isReset ? ': your new PIN' : ': welcome, your member ID and PIN'),
    body: 'Member ID: ' + m['Member ID'] + '\nPIN: ' + pin + '\nPayment code: ' + paymentCode + (url ? '\n\nOpen your account: ' + url : '') +
      '\n\nKeep your PIN private.', htmlBody: emailShell_(s.COOP_NAME, isReset ? 'Your new PIN' : 'Your membership is approved', inner) });
}
