/* ============================================================
   EFIC ORDER TRACKING  (self-contained Apps Script web app)
   ------------------------------------------------------------
   Files in this project:
     Code.gs        <- this file
     Index.html     <- public tracking page
     Admin.html     <- PIN-protected order editor

   Sheet tabs:
     "Orders"   : Reference | Title | Status | Recipient | Address | Updated | Note | Email
     "Events"   : Reference | Date | Time | Location | Description
     "Settings" : Key | Value
     "Users"    : Name | PIN | Active

   Client Leads link:
     Put the link (or ID) of your Client Leads Sheet in the Settings row
     "Client Leads Sheet". Then a client can type the reference number
     from their confirmation email (e.g. EFIC-20261224-183458) on the
     tracking page and see the Status of their enquiry. The Status comes
     from the Submissions tab of the Client Leads Sheet. Steps you add in
     the Events tab (or with "Add event" on the Admin page) show too.

   Automatic emails:
     When the Status of an order changes to one of the statuses in the
     Settings row "Auto Email Statuses" (Dispatched, Out for Delivery,
     Delivered, On Hold, Cancelled to start with), the client gets the
     status email by itself. This works when you pick the Status in the
     Orders tab and when you save on the Admin page. One email per change.

   First-time setup:
   1. Extensions > Apps Script > paste each file.
   2. Run  authorizeMailApp  ONCE from the editor to grant email permission.
   3. Run "Set up / update all tabs" from the Tracking menu.
   4. Deploy > New deployment > Web app
        Execute as: Me   Access: Anyone
   5. Fill in the Settings tab with your brand info.
   6. Change the PIN 1234 in the Users tab.
   ============================================================ */

var ORDERS_SHEET   = 'Orders';
var EVENTS_SHEET   = 'Events';
var SETTINGS_SHEET = 'Settings';
var USERS_SHEET    = 'Users';

// Wrong PINs allowed before the Admin page pauses sign-in for everyone.
var PIN_MAX_TRIES_     = 10;
var PIN_PAUSE_SECONDS_ = 900;   // 15 minutes

/* -- ONE-TIME AUTHORIZATION ---------------------------------- */
// Run this ONCE from the Apps Script editor (Run button) to grant
// MailApp permission. After that, the Sheets menu and the Admin page
// "Send notification" button both work. Run it again any time to
// re-authorise (e.g. after revoking app permissions in Google).
function authorizeMailApp() {
  var email = Session.getEffectiveUser().getEmail();
  MailApp.sendEmail({
    to:      email,
    subject: 'Order Tracking: email permission granted',
    body:    'MailApp is now authorised for this script. ' +
             'You can delete this test email. ' +
             'The "Send notification" button on the Admin page and the ' +
             '"Send order notification" menu item are now active.'
  });
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(
      'MailApp authorised! A confirmation email was sent to ' + email,
      'Email permission granted', 6
    );
  } catch (e) { /* run from the editor: no toast */ }
}

/* -- MENU ---------------------------------------------------- */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Tracking')
    .addItem('Set up / update all tabs',        'setupTracking')
    .addItem('Apply dropdowns & date pickers',  'applyDropdowns')
    .addItem('Recreate Guide tab',              'recreateGuide')
    .addSeparator()
    .addItem('Check a reference',               'checkReferenceFromMenu')
    .addItem('Send order notification',         'sendNotificationFromMenu')
    .addToUi();
}

// Menu items start with getUi(): it only works inside the Sheet, so a
// visitor of the web app can never run them.
function setupTracking() {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  _ensureSettings_(ss);
  var recoloured = _upgradeColours_(ss);
  _ensureUsers_(ss);
  _ensureOrders_(ss);
  _ensureEvents_(ss);
  // Guide creation is slow (formatting-heavy), so only build it if it doesn't exist yet.
  // Use "Recreate Guide tab" from the menu to force a fresh rebuild.
  if (!ss.getSheetByName('Guide')) _ensureGuide_(ss);
  _applyDropdowns_(ss);
  _ensureEditTrigger_(ss);
  var auto = _autoEmailStatuses_();
  ui.alert(
    'Settings tab is ready.\n' +
    'Fill in your brand name, contact details, and colours there.\n' +
    'To connect your Client Leads, paste its link into "Client Leads Sheet".\n\n' +
    'Users tab is ready.\n' +
    'Add as many users as you like (Name | PIN | Active).\n' +
    'Set Active to "No" to disable a user without deleting the row.\n' +
    'Change the PIN 1234 now if you have not done so.\n\n' +
    'Orders and Events tabs are ready.\n\n' +
    'Guide tab is ready: full documentation for the system.\n\n' +
    'Dropdowns and date pickers applied to the Orders and Events tabs.\n\n' +
    (recoloured ? 'Colours changed to EFIC navy and gold.\n\n' : '') +
    (auto.length
      ? 'Automatic emails are on. The client gets an email when the Status changes to: ' + auto.join(', ') + '.\n' +
        'Change this list in the "Auto Email Statuses" row in Settings.'
      : 'Automatic emails are off (the "Auto Email Statuses" row in Settings is empty).')
  );
}

// Manually recreate the Guide tab (clears and rewrites). Use this any time
// you want to refresh the documentation after a code update.
function recreateGuide() {
  var ui = SpreadsheetApp.getUi();
  _ensureGuide_(SpreadsheetApp.getActiveSpreadsheet());
  ui.alert('Guide tab recreated.');
}

/* -- DROPDOWNS & DATE PICKERS -------------------------------- */

// Menu item: re-apply any time (safe to run on existing tabs).
function applyDropdowns() {
  var ui = SpreadsheetApp.getUi();
  _applyDropdowns_(SpreadsheetApp.getActiveSpreadsheet());
  ui.alert(
    'Done!\n\n' +
    'ORDERS TAB\n' +
    '- Status column: dropdown built from the "Order Statuses" row in your Settings tab.\n' +
    '  Edit that cell (comma-separated), then re-run this menu item to update the dropdown.\n' +
    '- Updated column: date picker\n\n' +
    'EVENTS TAB\n' +
    '- Date column: date picker\n\n' +
    'You can still type a custom value in any cell. The dropdowns are helpers, not restrictions.'
  );
}

// Finds a column by its header name (case-insensitive). Returns 1-based index or null.
function _getColNum_(sheet, headerName) {
  var hdrs = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  var idx  = hdrs.map(function(h) { return String(h).trim().toLowerCase(); })
                 .indexOf(headerName.toLowerCase());
  return idx === -1 ? null : idx + 1;
}

function _applyDropdowns_(ss) {

  // Status list from Settings (editable), with a fixed fallback
  var s = getSettings_();
  var statusList = String(s['Order Statuses'] || '')
    .split(',').map(function(v) { return v.trim(); }).filter(Boolean);
  if (!statusList.length) {
    statusList = [
      'Order Received','In Progress','Processing','Ready','Packed',
      'Dispatched','In Transit','Out for Delivery','Delivered',
      'Collected','Reserved','On Hold','Cancelled'
    ];
  }

  // ORDERS tab: Status column
  var orders = ss.getSheetByName(ORDERS_SHEET);
  if (orders && orders.getLastRow() >= 1) {
    var statusCol = _getColNum_(orders, 'Status');
    if (statusCol) {
      orders.getRange(2, statusCol, 1000, 1).setDataValidation(
        SpreadsheetApp.newDataValidation()
          .requireValueInList(statusList, true)
          .setAllowInvalid(true)   // allow custom text too
          .setHelpText('Pick a status or type your own. Edit the "Order Statuses" row in the Settings tab to change this list.')
          .build()
      );
    }

    // ORDERS tab: Updated column
    var updatedCol = _getColNum_(orders, 'Updated');
    if (updatedCol) {
      orders.getRange(2, updatedCol, 1000, 1).setDataValidation(
        SpreadsheetApp.newDataValidation()
          .requireDate()
          .setAllowInvalid(true)
          .setHelpText('Pick a date from the calendar, or type it manually.')
          .build()
      );
      orders.setColumnWidth(updatedCol, 130);
    }
  }

  // EVENTS tab: Date column
  var events = ss.getSheetByName(EVENTS_SHEET);
  if (events && events.getLastRow() >= 1) {
    var dateCol = _getColNum_(events, 'Date');
    if (dateCol) {
      events.getRange(2, dateCol, 1000, 1).setDataValidation(
        SpreadsheetApp.newDataValidation()
          .requireDate()
          .setAllowInvalid(true)   // allow text dates like "26 Jun 2026" too
          .setHelpText('Pick a date from the calendar, or type it manually.')
          .build()
      );
      events.setColumnWidth(dateCol, 130);
    }
  }
}

/* -- USERS & PIN --------------------------------------------- */

// Creates the Users tab with headers + one default admin row (first run only).
function _ensureUsers_(ss) {
  var NAVY = '#14213D', WHT = '#ffffff';
  var sheet = ss.getSheetByName(USERS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(USERS_SHEET);
    sheet.getRange(1, 1, 1, 3).setValues([['Name', 'PIN', 'Active']]);
    sheet.getRange(1, 1, 1, 3)
      .setFontWeight('bold').setBackground(NAVY).setFontColor(WHT);
    sheet.getRange(2, 1, 1, 3).setValues([['Admin', '1234', 'Yes']]);
    sheet.setColumnWidth(1, 180);
    sheet.setColumnWidth(2, 140);
    sheet.setColumnWidth(3, 100);
    sheet.setFrozenRows(1);
  }
}

// Returns the Name of the first active user whose PIN matches, or null.
// After PIN_MAX_TRIES_ wrong PINs, sign-in pauses for PIN_PAUSE_SECONDS_,
// so nobody can try all 10,000 four-digit PINs.
function getLoginUser_(pin) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('pinFails') || 0);
  if (fails >= PIN_MAX_TRIES_) {
    throw new Error('Too many wrong PINs. Please wait 15 minutes and try again.');
  }
  var name = _matchPin_(pin);
  if (name === null) cache.put('pinFails', String(fails + 1), PIN_PAUSE_SECONDS_);
  return name;
}

function _matchPin_(pin) {
  if (!pin) return null;
  pin = String(pin).trim();
  try {
    var ss    = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(USERS_SHEET);
    if (sheet && sheet.getLastRow() >= 2) {
      var data = sheet.getDataRange().getValues();
      var hdr  = data[0].map(function(h) { return String(h).trim().toLowerCase(); });
      var nameCol   = hdr.indexOf('name');
      var pinCol    = hdr.indexOf('pin');
      var activeCol = hdr.indexOf('active');
      if (pinCol >= 0) {
        for (var r = 1; r < data.length; r++) {
          var rowPin = String(data[r][pinCol] || '').trim();
          if (!rowPin || rowPin !== pin) continue;
          // If there's an Active column, "No" (case-insensitive) disables the user.
          if (activeCol >= 0 &&
              String(data[r][activeCol] || '').trim().toLowerCase() === 'no') continue;
          return nameCol >= 0 ? (String(data[r][nameCol] || '').trim() || 'Admin') : 'Admin';
        }
      }
    }
  } catch (e) { /* fall through to legacy check */ }

  // Legacy fallback: a PIN previously set with the old setAdminPin() still works.
  var saved = PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
  if (saved && String(pin) === String(saved)) return 'Admin';
  return null;
}

function checkPin_(pin) {
  return getLoginUser_(pin) !== null;
}

/* -- SETTINGS ------------------------------------------------ */

var SETTINGS_MEMO_ = { data: null };   // read the Settings tab once per run

// Returns a flat key -> value object from the Settings tab.
// Falls back to sensible defaults so the page always works.
function getSettings_() {
  if (SETTINGS_MEMO_.data) return SETTINGS_MEMO_.data;
  var defaults = {
    'Brand Name':          'Order Tracking',
    'Tagline':             '',
    'Logo URL':            '',
    'Brand Colour':        '#14213D',
    'Accent Colour':       '#E7B165',
    'Address':             '',
    'Phone':               '',
    'WhatsApp URL':        '',
    'Email':               '',
    'Website':             '',
    'Copyright':           '\u00A9 ' + new Date().getFullYear() + ' Order Tracking',
    'Donation Link':       '',
    'Donation Label':      'Support Us',
    'Powered By Text':     '',
    'Powered By URL':      '',
    'Tracking Page URL':   '',
    'Email From Name':     '',
    'Email Subject Prefix':'Order Update:',
    'Order Statuses':      'Order Received,In Progress,Processing,Ready,Packed,Dispatched,In Transit,Out for Delivery,Delivered,Collected,Reserved,On Hold,Cancelled',
    'Client Leads Sheet':  '',
    'Client Leads Tab':    'Submissions',
    'Enquiry Title':       'Your enquiry',
    'Enquiry Status Labels': 'New=Received, Lost=Closed',
    'Show Enquiry Stage':  'No',
    'Enquiry Subject Prefix': 'Enquiry update:',
    'Auto Email Statuses': 'Dispatched, Out for Delivery, Delivered, On Hold, Cancelled'
  };
  try {
    var ss    = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SETTINGS_SHEET);
    if (sheet) {
      sheet.getDataRange().getValues().forEach(function(row) {
        var k = String(row[0] || '').trim();
        var v = String(row[1] || '').trim();
        if (k) defaults[k] = v;
      });
    }
  } catch (e) { /* return defaults on any error */ }
  SETTINGS_MEMO_.data = defaults;
  return defaults;
}

// Only these Settings go into the public pages. The Client Leads link
// and the other private rows stay on the server.
var PUBLIC_SETTING_KEYS_ = [
  'Brand Name', 'Tagline', 'Logo URL', 'Brand Colour', 'Accent Colour',
  'Address', 'Phone', 'WhatsApp URL', 'Email', 'Website', 'Copyright',
  'Donation Link', 'Donation Label', 'Powered By Text', 'Powered By URL'
];

function _publicSettings_() {
  var s = getSettings_(), out = {};
  PUBLIC_SETTING_KEYS_.forEach(function(k) { out[k] = s[k] || ''; });
  return out;
}

/* -- ORDERS & EVENTS TABS ------------------------------------ */

// Creates the Orders tab if it is missing. If it exists, appends any
// missing header columns at the end. Safe to re-run.
function _ensureOrders_(ss) {
  var NAVY = '#14213D', WHT = '#ffffff';
  var expected = ['Reference','Title','Status','Recipient','Address','Updated','Note','Email'];
  var sheet = ss.getSheetByName(ORDERS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(ORDERS_SHEET);
    sheet.getRange(1, 1, 1, expected.length).setValues([expected])
      .setFontWeight('bold').setBackground(NAVY).setFontColor(WHT);
    [130, 190, 145, 165, 185, 130, 250, 220].forEach(function(w, i) { sheet.setColumnWidth(i + 1, w); });
    sheet.setFrozenRows(1);
    sheet.setTabColor('#E7B165');
    return;
  }
  var existing = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0]
    .map(function(h) { return String(h).trim().toLowerCase(); });
  var missing = expected.filter(function(col) { return existing.indexOf(col.toLowerCase()) === -1; });
  if (missing.length) {
    var start = sheet.getLastRow() === 0 ? 1 : sheet.getLastColumn() + 1;
    sheet.getRange(1, start, 1, missing.length).setValues([missing])
      .setFontWeight('bold').setBackground(NAVY).setFontColor(WHT);
  }
}

// Creates the Events tab if it is missing. Leaves an existing tab alone.
function _ensureEvents_(ss) {
  if (ss.getSheetByName(EVENTS_SHEET)) return;
  var sheet = ss.insertSheet(EVENTS_SHEET);
  sheet.getRange(1, 1, 1, 5).setValues([['Reference', 'Date', 'Time', 'Location', 'Description']])
    .setFontWeight('bold').setBackground('#14213D').setFontColor('#ffffff');
  [140, 130, 100, 165, 310].forEach(function(w, i) { sheet.setColumnWidth(i + 1, w); });
  sheet.setFrozenRows(1);
  sheet.setTabColor('#5A6273');
}

/* -- MENU: CHECK A REFERENCE --------------------------------- */

// Shows what a client would see for a reference number. Also the
// easy way to test the Client Leads link (and to give the script
// permission to open the Client Leads Sheet the first time).
function checkReferenceFromMenu() {
  var ui  = SpreadsheetApp.getUi();
  var res = ui.prompt('Check a reference',
    'Enter an order reference or a client number (e.g. EFIC-20261224-183458):',
    ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var ref = res.getResponseText().trim();
  if (!ref) { ui.alert('No reference entered.'); return; }

  var found;
  try { found = _lookup_(ref, true); }
  catch (err) { ui.alert('Could not read the Client Leads Sheet:\n\n' + String((err && err.message) || err)); return; }

  if (!found) {
    var linked = String(getSettings_()['Client Leads Sheet'] || '').trim();
    ui.alert('Nothing found for "' + ref + '".\n\n' +
      (linked ? 'It is not in the Orders tab or in the Client Leads Sheet.'
              : 'It is not in the Orders tab. The Client Leads Sheet is not linked yet: paste its link into the "Client Leads Sheet" row in Settings.'));
    return;
  }
  var p = found.pub;
  var lines = [
    'Found in: ' + (p.kind === 'enquiry' ? 'Client Leads Sheet' : 'Orders tab'),
    '',
    'The client sees:',
    p.title + '  (' + p.reference + ')',
    'Status: ' + (p.status || '-')
  ];
  p.summary.forEach(function(it) { lines.push(it.label + ': ' + it.value); });
  lines.push('Steps in the history: ' + p.events.length);
  lines.push('Email for notifications: ' + (found.email || 'none'));
  ui.alert(lines.join('\n'));
}

/* -- SEND NOTIFICATION FROM MENU ----------------------------- */

// Menu version: no PIN needed (the owner is running it from the Sheet).
// Asks for the reference, finds the client's email, and sends.
function sendNotificationFromMenu() {
  var ui  = SpreadsheetApp.getUi();
  var res = ui.prompt(
    'Send Order Notification',
    'Enter the order reference or client number (e.g. EFIC-1001):',
    ui.ButtonSet.OK_CANCEL
  );
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var ref = res.getResponseText().trim();
  if (!ref) { ui.alert('No reference entered.'); return; }

  try {
    var sent = _sendNotification_(ref);
    ui.alert('Notification sent!\n\nTo: ' + sent.to + '\nReference: ' + sent.reference + '\nStatus: ' + (sent.status || '-'));
  } catch (err) {
    ui.alert('Not sent: ' + String((err && err.message) || err));
  }
}

/* -- GUIDE TAB ----------------------------------------------- */

// Creates (or recreates) the Guide tab with full system documentation.
// Safe to re-run: it clears and rewrites the tab each time.
function _ensureGuide_(ss) {
  var NAVY  = '#14213D', TEAL  = '#E7B165', WHT = '#ffffff';
  var LGREY = '#f4f6f9', MGREY = '#dde2ea';
  var GUIDE = 'Guide';

  var sheet = ss.getSheetByName(GUIDE);
  if (sheet) { sheet.clear(); } else { sheet = ss.insertSheet(GUIDE); }

  var rows = [
    // TITLE
    ['ORDER TRACKING SYSTEM GUIDE', ''],
    ['This guide explains every tab, setting, and feature in the order tracking system.', ''],
    ['', ''],

    ['HOW IT WORKS', ''],
    ['This is a Google Apps Script web app. It has two pages served from one Code.gs file:', ''],
    ['Public tracking page', 'Customers enter their reference number to see the live status + event timeline. No login needed.'],
    ['Admin page (?page=admin)', 'PIN-protected. Add/update orders, add events, send email notifications.'],
    ['', ''],

    ['YOUR SHEET TABS', ''],
    ['Orders', 'One row per order. The admin page reads and writes here directly.'],
    ['Events', 'One row per tracking event (e.g. "Arrived at sorting hub"). Multiple events per reference.'],
    ['Settings', 'Brand info, colours, contact details, email config. Changes go live on next page load.'],
    ['Users', 'Admin login PINs. Add as many users as you like, no code changes needed.'],
    ['Guide', 'This tab. Safe to regenerate from the menu at any time.'],
    ['', ''],

    ['ORDERS TAB: COLUMN GUIDE', ''],
    ['Reference', 'Unique order ID (e.g. EFIC-1001). Required. Used to look up the order on the public page.'],
    ['Title', 'Short description of the order (e.g. "Shipment: Logistics").'],
    ['Status', 'Current order status. Dropdown values come from the "Order Statuses" row in Settings.'],
    ['Recipient', 'Customer name. Shown on the tracking page.'],
    ['Address', 'Delivery address. Shown on the tracking page.'],
    ['Updated', 'Date the order was last updated. Shown on the tracking page.'],
    ['Note', 'Note for the customer. Shown on the tracking page.'],
    ['Email', 'Customer email address. Used for notification emails. Never shown on the tracking page.'],
    ['', ''],

    ['EVENTS TAB: COLUMN GUIDE', ''],
    ['Reference', 'Must match exactly the Reference in the Orders tab, or a Client Number from the Client Leads Sheet.'],
    ['Date', 'Date of the event. Date picker available.'],
    ['Time', 'Time of the event (e.g. 14:30).'],
    ['Location', 'Where the event happened (e.g. "Hamburg hub"). Optional.'],
    ['Description', 'What happened (e.g. "Parcel arrived at sorting centre").'],
    ['', ''],

    ['CLIENT ENQUIRIES (CLIENT LEADS SHEET)', ''],
    ['What it does', 'A client who filled in your Client Interest Form can type the reference number from their confirmation email (e.g. EFIC-20261224-183458) on the tracking page and see the status of their enquiry.'],
    ['Connect it', 'Open your Client Leads Sheet, copy its link from the address bar, and paste it into the "Client Leads Sheet" row in Settings. Then use "Check a reference" from the Tracking menu once to test it (Google asks for permission the first time).'],
    ['Where the status comes from', 'The Status column of the Submissions tab in the Client Leads Sheet. Change it there, and the tracking page shows the new status straight away.'],
    ['What the client sees', 'Status, services, the date you received the enquiry, the follow-up date, and the steps in the history. Never their name, email, or phone, so a guessed number shows nothing personal.'],
    ['Adding steps', 'Add a step in the Events tab (or with "Add event" on the Admin page) with the client number as the Reference.'],
    ['Emails', '"Send notification" also works for client numbers. The email goes to the address in the Client Leads Sheet.'],
    ['', ''],

    ['AUTOMATIC EMAILS', ''],
    ['What it does', 'When an order\'s Status changes to one of the statuses in the "Auto Email Statuses" row in Settings, the client gets the status email by itself.'],
    ['When', 'When you pick a Status in the Orders tab, when you save an order on the Admin page, and when "Also set status to" changes it in Add event.'],
    ['One email per change', 'Picking the same status again for the same order sends nothing. A note on the Status cell says when the email went out (or why it did not).'],
    ['Daily limit', 'Google lets a free Gmail account send about 100 emails a day. If none are left, no email goes out and the note on the cell says so. Use "Send notification" the next day.'],
    ['Big pastes', 'Pasting more than 50 Status cells at once sends no emails, so a big paste can never email everyone.'],
    ['Switch off', 'Empty the "Auto Email Statuses" row in Settings.'],
    ['', ''],

    ['SETTINGS TAB: KEY GUIDE', ''],
    ['Brand Name', 'Shown in the page header, email header, and browser tab title.'],
    ['Tagline', 'Shown under the brand name in the header and email.'],
    ['Logo URL', 'Direct link to your logo image. Leave blank if you have no logo.'],
    ['Brand Colour', 'Dark header colour (hex, e.g. #14213D). Default: EFIC Navy.'],
    ['Accent Colour', 'Highlight colour for buttons and badges (hex, e.g. #E7B165). Default: EFIC Gold.'],
    ['Address', 'Shown in the page footer and notification emails.'],
    ['Phone', 'Shown in the footer. Renders as a clickable tel: link.'],
    ['WhatsApp URL', 'Full WhatsApp link (e.g. https://wa.me/491234567890). Shows as "WhatsApp" in footer.'],
    ['Email', 'Contact email shown in the footer.'],
    ['Website', 'Your website (without https://). Shown as a clickable link in the footer.'],
    ['Copyright', 'Footer copyright line.'],
    ['Donation Link', 'Optional: shows a donation/support button in the footer. Leave blank to hide.'],
    ['Donation Label', 'Text on the donation button (e.g. "Support Us").'],
    ['Powered By Text', 'Optional "Powered by ..." credit in the footer.'],
    ['Powered By URL', 'Link for the Powered By credit.'],
    ['Tracking Page URL', 'The public /exec URL of this deployment. Used in notification emails as the "Track" button link.'],
    ['Email From Name', 'The sender name shown in notification emails. Defaults to Brand Name.'],
    ['Email Subject Prefix', 'Prefix for order email subjects. Default: "Order Update:".'],
    ['Order Statuses', 'Comma-separated list of Status dropdown values. Edit this cell, then run "Apply dropdowns & date pickers" from the menu.'],
    ['Client Leads Sheet', 'Link (or ID) of your Client Leads Sheet. Leave blank to switch client enquiries off. Never shown on the pages.'],
    ['Client Leads Tab', 'Tab in the Client Leads Sheet that holds the enquiries. Default: Submissions.'],
    ['Enquiry Title', 'Title the client sees above an enquiry. Default: "Your enquiry".'],
    ['Enquiry Status Labels', 'Friendlier words for some statuses, e.g. "New=Received, Lost=Closed". Any status not listed shows as it is.'],
    ['Show Enquiry Stage', '"Yes" also shows the pipeline Stage to the client. Default: No (stages are internal words).'],
    ['Enquiry Subject Prefix', 'Prefix for enquiry email subjects. Default: "Enquiry update:".'],
    ['Auto Email Statuses', 'Comma-separated statuses that email the client by themselves when an order changes to them. Default: Dispatched, Out for Delivery, Delivered, On Hold, Cancelled. Empty = off.'],
    ['', ''],

    ['USERS TAB: COLUMN GUIDE', ''],
    ['Name', 'Display name for the admin user (shown in the Admin page header after login).'],
    ['PIN', 'Login PIN for this user. Keep these private. Change 1234 straight away.'],
    ['Active', '"Yes" = can log in. "No" = blocked without deleting the row.'],
    ['', ''],
    ['TIP', 'You can have multiple users with different PINs. Add a row for each person. After 10 wrong PINs, sign-in pauses for 15 minutes.'],
    ['', ''],

    ['ADMIN PAGE: HOW TO USE', ''],
    ['Access', 'Go to your /exec URL and add ?page=admin to the end.'],
    ['Login', 'Enter any active PIN from the Users tab.'],
    ['Order tab', 'Enter a Reference to create a new order or update an existing one. All fields are optional except Reference.'],
    ['Add event tab', 'Add a timeline step to any order or client number. Use "Also set status to" to update an order\'s status at the same time.'],
    ['All orders tab', 'Lists every order in the sheet. Click any row to load it into the Order form for editing.'],
    ['Send notification', 'After loading or saving an order, click "Send notification" to email the client at the address in the Email field.'],
    ['', ''],

    ['EMAIL NOTIFICATIONS', ''],
    ['How it works', 'The admin page sends a branded HTML email to the client showing the current status, the details, the history, and a "Track" button linking to the public page.'],
    ['Setup', '1. Fill in "Tracking Page URL", "Email From Name", and "Email Subject Prefix" in the Settings tab.\n2. Add the client\'s email to the order in the Email field and save.\n3. Click "Send notification" in the Order form.'],
    ['Email style', 'Navy header with brand name, status banner, details table, branded footer.'],
    ['Sender', 'Emails are sent from the Google account that owns this Apps Script project, using the "Email From Name" as the display name.'],
    ['', ''],

    ['DEPLOYMENT & SETUP', ''],
    ['First time', '1. Paste Code.gs, Index.html, Admin.html into Apps Script.\n2. Run "Set up / update all tabs" from the Tracking menu.\n3. Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).\n4. Copy the /exec URL into the Settings tab under "Tracking Page URL".'],
    ['After code changes', 'Deploy > Manage deployments > Edit (pencil icon) > Version: New version > Deploy. The URL stays the same.'],
    ['Settings changes', 'No redeployment needed. Settings are read live on every page load.'],
    ['', ''],

    ['MENU ITEMS (Tracking menu in Google Sheets)', ''],
    ['Set up / update all tabs', 'Creates the Orders, Events, Settings, Users, and Guide tabs if missing. Appends any missing Settings keys. Re-applies dropdowns. Switches on the automatic emails. Safe to run at any time.'],
    ['Apply dropdowns & date pickers', 'Rebuilds the Status dropdown from the "Order Statuses" setting and re-applies date pickers on the Orders (Updated) and Events (Date) columns.'],
    ['Check a reference', 'Asks for a reference and shows exactly what the client would see. Use it to test the Client Leads link.'],
    ['Send order notification', 'Asks for a reference, finds the client\'s email (Orders tab or Client Leads Sheet), and sends a branded status email. No Admin page login needed.']
  ];

  sheet.getRange(1, 1, rows.length, 2).setValues(rows);

  // COLUMN WIDTHS
  sheet.setColumnWidth(1, 200);
  sheet.setColumnWidth(2, 560);
  sheet.setRowHeightsForced(1, rows.length, 21);

  // TITLE ROW
  sheet.getRange(1, 1, 1, 2).merge().setBackground(NAVY).setFontColor(WHT)
    .setFontWeight('bold').setFontSize(13).setVerticalAlignment('middle');
  sheet.setRowHeight(1, 38);

  // SUBTITLE ROW
  sheet.getRange(2, 1, 1, 2).merge()
    .setFontColor('#888888').setFontSize(11).setFontStyle('italic');

  // Classify rows, then format in bulk via RangeList (a few calls, not hundreds).
  // A section header is a row with only a label written in capitals.
  var sectionRowNums = [], dataLabelA1 = [], dataValueA1 = [], tipA1 = [], tallRowNums = [];
  for (var i = 2; i < rows.length; i++) {
    var rowNum = i + 1;
    var label  = String(rows[i][0]);
    var value  = String(rows[i][1]);
    if (!label && !value) continue;
    if (label && !value) {
      if (label === label.toUpperCase()) sectionRowNums.push(rowNum);
      else tipA1.push('A' + rowNum + ':B' + rowNum);
      continue;
    }
    dataLabelA1.push('A' + rowNum);
    dataValueA1.push('B' + rowNum);
    if (value.indexOf('\n') !== -1 || value.length > 80) tallRowNums.push(rowNum);
  }

  sectionRowNums.forEach(function(r) {
    sheet.getRange(r, 1, 1, 2).merge()
      .setBackground(NAVY).setFontColor(TEAL)
      .setFontWeight('bold').setFontSize(11)
      .setVerticalAlignment('middle');
    sheet.setRowHeight(r, 30);
  });

  if (dataLabelA1.length) {
    sheet.getRangeList(dataLabelA1)
      .setBackground(LGREY).setFontWeight('bold')
      .setFontColor('#333333').setFontSize(11);
  }
  if (dataValueA1.length) {
    sheet.getRangeList(dataValueA1)
      .setBackground(WHT).setFontColor('#444444').setFontSize(11)
      .setWrap(true);
  }
  tipA1.forEach(function(a1) {
    sheet.getRange(a1).merge()
      .setBackground('#fffbf0').setFontColor('#886600')
      .setFontStyle('italic').setFontSize(11);
  });
  tallRowNums.forEach(function(r) { sheet.setRowHeight(r, 54); });

  sheet.getRange(1, 1, rows.length, 2)
    .setBorder(true, true, true, true, false, true,
      MGREY, SpreadsheetApp.BorderStyle.SOLID);

  sheet.setFrozenRows(1);
  sheet.setTabColor(TEAL);
}

// The old code started with teal colours. If Settings still has those exact
// old values, switch them to EFIC navy and gold. Own colours stay as they are.
function _upgradeColours_(ss) {
  var sheet = ss.getSheetByName(SETTINGS_SHEET);
  if (!sheet || sheet.getLastRow() < 1) return false;
  var rng  = sheet.getRange(1, 1, sheet.getLastRow(), 2);
  var vals = rng.getValues(), changed = false;
  var swap = { 'brand colour': ['#0d1c2e', '#14213D'], 'accent colour': ['#00c0a8', '#E7B165'] };
  vals.forEach(function(r) {
    var s = swap[String(r[0]).trim().toLowerCase()];
    if (s && String(r[1]).trim().toLowerCase() === s[0]) { r[1] = s[1]; changed = true; }
  });
  if (changed) { rng.setValues(vals); SETTINGS_MEMO_.data = null; }
  return changed;
}

// Idempotent: creates the Settings tab on first run,
// appends only missing keys on later runs.
function _ensureSettings_(ss) {
  var PRI = '#14213D', WHT = '#ffffff';
  var allRows = [
    ['Brand Name',          'Order Tracking'],
    ['Tagline',             ''],
    ['Logo URL',            ''],
    ['Brand Colour',        '#14213D'],
    ['Accent Colour',       '#E7B165'],
    ['Address',             ''],
    ['Phone',               ''],
    ['WhatsApp URL',        ''],
    ['Email',               ''],
    ['Website',             ''],
    ['Copyright',           '\u00A9 2026 Order Tracking'],
    ['Donation Link',       ''],
    ['Donation Label',      'Support Us'],
    ['Powered By Text',     ''],
    ['Powered By URL',      ''],
    ['Tracking Page URL',   ''],
    ['Email From Name',     ''],
    ['Email Subject Prefix','Order Update:'],
    ['Order Statuses',      'Order Received,In Progress,Processing,Ready,Packed,Dispatched,In Transit,Out for Delivery,Delivered,Collected,Reserved,On Hold,Cancelled'],
    ['Client Leads Sheet',  ''],
    ['Client Leads Tab',    'Submissions'],
    ['Enquiry Title',       'Your enquiry'],
    ['Enquiry Status Labels','New=Received, Lost=Closed'],
    ['Show Enquiry Stage',  'No'],
    ['Enquiry Subject Prefix','Enquiry update:'],
    ['Auto Email Statuses', 'Dispatched, Out for Delivery, Delivered, On Hold, Cancelled']
  ];
  var sheet = ss.getSheetByName(SETTINGS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SETTINGS_SHEET);
    sheet.getRange(1, 1, allRows.length, 2).setValues(allRows);
    sheet.getRange(1, 1, allRows.length, 1)
      .setFontWeight('bold').setBackground(PRI).setFontColor(WHT);
    sheet.setColumnWidth(1, 180);
    sheet.setColumnWidth(2, 340);
    sheet.setFrozenRows(0);
  } else {
    var existingKeys = sheet.getDataRange().getValues()
      .map(function(r) { return String(r[0]).trim(); });
    var missing = allRows.filter(function(r) {
      return existingKeys.indexOf(r[0]) === -1;
    });
    if (missing.length) {
      var startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, missing.length, 2).setValues(missing);
      sheet.getRange(startRow, 1, missing.length, 1)
        .setFontWeight('bold').setBackground(PRI).setFontColor(WHT);
    }
  }
  SETTINGS_MEMO_.data = null;   // re-read on next use
}

/* -- ROUTER -------------------------------------------------- */
function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};

  // 1) Admin JSONP actions: checked first
  if (p.action) return handleAction_(p);

  // 2) Public lookup (JSONP / JSON): also used by an older Blogger page
  if (p.ref || p.callback) return apiResponse_(p);

  // 3) Admin page
  if (p.page === 'admin') return page_('Admin', 'Admin', '');

  // 4) Default: public tracking page. ?track=REF opens it with the
  //    number filled in (the "Track" button in emails uses this).
  return page_('Index', 'Track your order or enquiry', p.track || '');
}

// Serve an HTML template. Values go in as JSON, so they can never
// break the page's script.
function page_(name, title, startRef) {
  var s = getSettings_();
  var t = HtmlService.createTemplateFromFile(name);
  t.EXEC_JSON     = _jsonForScript_(getExecUrl_());
  t.SETTINGS_JSON = _jsonForScript_(_publicSettings_());
  t.REF_JSON      = _jsonForScript_(String(startRef || '').slice(0, 60));
  return t.evaluate()
    .setTitle((s['Brand Name'] || 'Order Tracking') + ' \u2014 ' + title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function _jsonForScript_(v) {
  return JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function getExecUrl_() {
  return ScriptApp.getService().getUrl();
}

function jsonOut_(obj, cb) {
  var json = JSON.stringify(obj);
  // Only plain function names are allowed as the JSONP callback.
  if (cb && /^[A-Za-z_$][\w$]{0,80}$/.test(cb)) {
    return ContentService.createTextOutput(cb + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

/* -- ADMIN ACTIONS (JSONP) ----------------------------------- */
function handleAction_(p) {
  var cb  = p.callback ? String(p.callback) : '';
  var pin = p.pin ? String(p.pin) : '';
  var out;
  try {
    switch (p.action) {
      case 'login':
        out = adminLogin(pin);
        break;
      case 'list':
        out = adminListOrders(pin);
        break;
      case 'saveOrder':
        out = adminSaveOrder(pin, JSON.parse(p.data || '{}'));
        break;
      case 'addEvent':
        out = adminAddEvent(pin, JSON.parse(p.data || '{}'));
        break;
      case 'sendNotification':
        out = sendOrderNotification(pin, String(p.ref || ''));
        break;
      default:
        out = { error: 'Unknown action.' };
    }
  } catch (err) {
    out = { error: String((err && err.message) || err) };
  }
  return jsonOut_(out, cb);
}

/* -- PUBLIC LOOKUP ------------------------------------------- */

// What the public page gets for a reference: Orders tab first, then the
// Client Leads Sheet. Never includes an email address.
function getOrder(ref) {
  var found = null;
  try { found = _lookup_(ref, false); } catch (e) { found = null; }
  return found ? found.pub : { found: false };
}

function apiResponse_(p) {
  var ref = (p.ref ? String(p.ref) : '').trim();
  var cb  = p.callback ? String(p.callback) : '';
  return jsonOut_(ref ? getOrder(ref) : { found: false }, cb);
}

// Returns { pub, email } or null. pub is the public view.
// leadErrors = true lets Client Leads errors through (for the menu check).
function _lookup_(ref, leadErrors) {
  ref = (ref ? String(ref) : '').trim();
  if (!ref) return null;
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var order = _findOrderRow_(ss, ref);
  if (order) {
    var title = '', status = '', email = '', summary = [];
    for (var k = 0; k < order.headers.length; k++) {
      var label = String(order.headers[k]).trim(); if (!label) continue;
      var low   = label.toLowerCase();
      var val   = fmt_(order.row[k]);
      if (low === 'reference') continue;
      if (low === 'title')  { title  = val; continue; }
      if (low === 'status') { status = val; continue; }
      if (low === 'email')  { email  = val.trim(); continue; }   // private
      if (val !== '' && val !== '-') summary.push({ label: label, value: val });
    }
    return {
      email: email,
      pub: {
        found: true, kind: 'order',
        reference: String(order.row[order.refCol]).trim(),
        title: title, status: status, summary: summary,
        events: getEvents_(ss, ref)
      }
    };
  }

  var lead = null;
  try { lead = _findLead_(ref); }
  catch (err) { if (leadErrors) throw err; lead = null; }
  if (!lead) return null;
  return { email: lead.email, pub: _leadToPublic_(lead, ss) };
}

// Finds the Orders row for a reference. Returns { headers, row, refCol, rowNum } or null.
function _findOrderRow_(ss, ref) {
  var osheet = ss.getSheetByName(ORDERS_SHEET);
  if (!osheet) return null;
  var data = osheet.getDataRange().getValues();
  if (!data.length) return null;
  var hdr = data[0], refCol = -1;
  for (var c = 0; c < hdr.length; c++) {
    if (String(hdr[c]).trim().toLowerCase() === 'reference') { refCol = c; break; }
  }
  if (refCol < 0) return null;
  var want = String(ref).trim().toLowerCase();
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][refCol] || '').trim().toLowerCase() === want) {
      return { headers: hdr, row: data[r], refCol: refCol, rowNum: r + 1 };
    }
  }
  return null;
}

/* -- CLIENT LEADS LINK --------------------------------------- */

var LEADS_BOOK_MEMO_ = { opened: false, book: null };

// Opens the Client Leads Sheet named in Settings, or returns null if none is set.
function _leadsBook_() {
  if (LEADS_BOOK_MEMO_.opened) return LEADS_BOOK_MEMO_.book;
  var raw = String(getSettings_()['Client Leads Sheet'] || '').trim();
  var m   = raw.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  var id  = m ? m[1] : raw;
  LEADS_BOOK_MEMO_.opened = true;
  LEADS_BOOK_MEMO_.book   = id ? SpreadsheetApp.openById(id) : null;
  return LEADS_BOOK_MEMO_.book;
}

// Finds a client in the Client Leads Sheet by Client Number.
// Reads only the Client Number column, then the one matching row.
function _findLead_(ref) {
  var book = _leadsBook_();
  if (!book) return null;
  var tabName = String(getSettings_()['Client Leads Tab'] || '').trim() || 'Submissions';
  var sh = book.getSheetByName(tabName);
  if (!sh) throw new Error('The Client Leads Sheet has no tab called "' + tabName + '".');
  var last = sh.getLastRow(), lastCol = sh.getLastColumn();
  if (last < 2) return null;

  var hdr = sh.getRange(1, 1, 1, lastCol).getValues()[0]
    .map(function(h) { return String(h).trim().toLowerCase(); });
  var col = function(name) { return hdr.indexOf(name.toLowerCase()); };
  var idCol = col('Client Number');
  if (idCol < 0) throw new Error('The "' + tabName + '" tab has no "Client Number" column.');

  var ids  = sh.getRange(2, idCol + 1, last - 1, 1).getValues();
  var want = String(ref).trim().toLowerCase();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim().toLowerCase() !== want) continue;
    var row = sh.getRange(i + 2, 1, 1, lastCol).getValues()[0];
    var get = function(name) { var k = col(name); return k < 0 ? '' : row[k]; };
    return {
      reference: String(ids[i][0]).trim(),
      timestamp: get('Timestamp'),
      email:     String(get('Email') || '').trim(),
      services:  get('Services of Interest'),
      followUp:  get('Follow-Up Date'),
      stage:     get('Stage'),
      status:    get('Status')
    };
  }
  return null;
}

// The public view of an enquiry: no name, email, or phone.
function _leadToPublic_(lead, ss) {
  var s = getSettings_();
  var summary = [];
  if (fmt_(lead.services)) summary.push({ label: 'Services', value: fmt_(lead.services) });
  if (String(s['Show Enquiry Stage'] || '').trim().toLowerCase() === 'yes' && fmt_(lead.stage)) {
    summary.push({ label: 'Stage', value: fmt_(lead.stage) });
  }
  if (fmt_(lead.timestamp)) summary.push({ label: 'Received', value: fmt_(lead.timestamp) });
  if (fmt_(lead.followUp))  summary.push({ label: 'Next contact', value: fmt_(lead.followUp) });

  var events = [];
  if (fmt_(lead.timestamp)) {
    events.push({
      date: fmt_(lead.timestamp),
      time: (lead.timestamp instanceof Date) ? _fmtTime_(lead.timestamp) : '',
      location: '',
      description: 'We received your enquiry.'
    });
  }
  events = events.concat(getEvents_(ss, lead.reference));

  return {
    found: true, kind: 'enquiry',
    reference: lead.reference,
    title: s['Enquiry Title'] || 'Your enquiry',
    status: _leadStatusLabel_(lead.status, s),
    summary: summary,
    events: events
  };
}

// "New=Received, Lost=Closed" -> friendlier words for the client.
function _leadStatusLabel_(status, s) {
  var raw = String(status || '').trim() || 'New';
  var map = {};
  String(s['Enquiry Status Labels'] || '').split(',').forEach(function(pair) {
    var p = pair.split('=');
    if (p.length === 2 && p[0].trim() && p[1].trim()) map[p[0].trim().toLowerCase()] = p[1].trim();
  });
  return map[raw.toLowerCase()] || raw;
}

/* -- EVENTS -------------------------------------------------- */

function getEvents_(ss, ref) {
  var sheet = ss.getSheetByName(EVENTS_SHEET);
  var ev    = [];
  if (!sheet) return ev;
  var data = sheet.getDataRange().getValues();
  if (!data.length) return ev;
  var col = {};
  for (var c = 0; c < data[0].length; c++) col[String(data[0][c]).trim().toLowerCase()] = c;
  var rc = col['reference'];
  if (rc === undefined) return ev;
  var want = String(ref).trim().toLowerCase();
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][rc] || '').trim().toLowerCase() === want) {
      var t = data[r][col['time']];
      ev.push({
        date:        fmt_(data[r][col['date']]),
        time:        (t instanceof Date) ? _fmtTime_(t) : fmt_(t),   // Sheets turns "14:30" into a time
        location:    fmt_(data[r][col['location']]),
        description: fmt_(data[r][col['description']])
      });
    }
  }
  return ev;
}

function fmt_(v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'dd MMM yyyy');
  return String(v);
}

function _fmtTime_(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'HH:mm');
}

/* -- ADMIN FUNCTIONS ----------------------------------------- */
function adminListOrders(pin) {
  requirePin_(pin);
  var ss    = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = sheetOrThrow_(ss, ORDERS_SHEET);
  var data  = sheet.getDataRange().getValues();
  if (!data.length) return { headers: [], rows: [] };
  var headers = data[0].map(function(h) { return String(h).trim(); });
  var rows = [];
  for (var r = 1; r < data.length; r++) {
    var obj    = {};
    var hasRef = false;
    for (var c = 0; c < headers.length; c++) {
      if (!headers[c]) continue;
      obj[headers[c]] = fmt_(data[r][c]);
      if (headers[c].toLowerCase() === 'reference' && obj[headers[c]]) hasRef = true;
    }
    if (hasRef) rows.push(obj);
  }
  return { headers: headers.filter(String), rows: rows };
}

function adminSaveOrder(pin, order) {
  requirePin_(pin);
  return _saveOrder_(order);
}

function _saveOrder_(order) {
  if (!order || !order.Reference || !String(order.Reference).trim()) {
    throw new Error('Reference is required.');
  }
  var ss    = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = sheetOrThrow_(ss, ORDERS_SHEET);
  var data  = sheet.getDataRange().getValues();
  var headers = data.length ? data[0].map(function(h) { return String(h).trim(); }) : [];

  Object.keys(order).forEach(function(key) {
    var exists = headers.some(function(h) { return h.toLowerCase() === key.toLowerCase(); });
    if (!exists) {
      headers.push(key);
      sheet.getRange(1, headers.length).setValue(key);
    }
  });

  var idx = {};
  headers.forEach(function(h, i) { idx[h.toLowerCase()] = i; });
  var refCol = idx['reference'];

  var targetRow = -1;
  var ref = String(order.Reference).trim().toLowerCase();
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][refCol] || '').trim().toLowerCase() === ref) { targetRow = r + 1; break; }
  }

  var rowVals = new Array(headers.length).fill('');
  if (targetRow > 0) {
    for (var c = 0; c < data[targetRow - 1].length; c++) rowVals[c] = data[targetRow - 1][c];
  }
  Object.keys(order).forEach(function(key) {
    var ci = idx[key.toLowerCase()];
    if (ci !== undefined) rowVals[ci] = order[key];
  });

  var statusCol = idx['status'];
  var oldStatus = (targetRow > 0 && statusCol !== undefined) ? String(data[targetRow - 1][statusCol] || '').trim() : '';
  var action;
  if (targetRow > 0) {
    sheet.getRange(targetRow, 1, 1, headers.length).setValues([rowVals]);
    action = 'updated';
  } else {
    sheet.appendRow(rowVals);
    targetRow = sheet.getLastRow();
    action = 'added';
  }

  // A changed Status can email the client (see "Auto Email Statuses").
  var mailNote = '';
  if (statusCol !== undefined) {
    var newStatus = String(rowVals[statusCol] || '').trim();
    if (newStatus && newStatus.toLowerCase() !== oldStatus.toLowerCase()) {
      mailNote = _autoEmail_(order.Reference, newStatus, sheet.getRange(targetRow, statusCol + 1));
    }
  }
  return { ok: true, action: action, reference: order.Reference, mailNote: mailNote };
}

function adminAddEvent(pin, ev) {
  requirePin_(pin);
  if (!ev || !ev.Reference || !String(ev.Reference).trim()) {
    throw new Error('Reference is required.');
  }
  var ss    = SpreadsheetApp.getActiveSpreadsheet();
  _ensureEvents_(ss);
  var sheet = sheetOrThrow_(ss, EVENTS_SHEET);
  var data  = sheet.getDataRange().getValues();
  var headers = data.length ? data[0].map(function(h) { return String(h).trim().toLowerCase(); }) : [];
  if (!headers.length || !headers.join('')) {
    headers = ['reference', 'date', 'time', 'location', 'description'];
    sheet.getRange(1, 1, 1, headers.length)
      .setValues([['Reference', 'Date', 'Time', 'Location', 'Description']]);
  }
  var row = headers.map(function(h) {
    switch (h) {
      case 'reference':   return ev.Reference   || '';
      case 'date':        return ev.Date        || '';
      case 'time':        return ev.Time        || '';
      case 'location':    return ev.Location    || '';
      case 'description': return ev.Description || '';
      default:            return '';
    }
  });
  sheet.appendRow(row);

  var note = '';
  if (ev.Description) {
    if (_findOrderRow_(ss, ev.Reference)) {
      try {
        var patch = { Reference: ev.Reference };
        if (ev.SetStatus) patch.Status = ev.SetStatus;
        patch.Updated = ev.Date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMM yyyy');
        note = _saveOrder_(patch).mailNote || '';
      } catch (err) { /* non-fatal */ }
    } else {
      var lead = null;
      try { lead = _findLead_(ev.Reference); } catch (err) { lead = null; }
      if (lead) {
        // A client enquiry: its status lives in the Client Leads Sheet,
        // so no Orders row is made for it here.
        if (ev.SetStatus) note = 'This is a client enquiry. Change its Status in the Client Leads Sheet.';
      } else {
        try {
          var p2 = { Reference: ev.Reference };
          if (ev.SetStatus) p2.Status = ev.SetStatus;
          p2.Updated = ev.Date || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMM yyyy');
          note = _saveOrder_(p2).mailNote || '';
        } catch (err) { /* non-fatal */ }
      }
    }
  }
  return { ok: true, action: 'event-added', reference: ev.Reference, note: note };
}

function adminLogin(pin) {
  var name = getLoginUser_(pin);
  return { ok: name !== null, name: name || '' };
}

function requirePin_(pin) {
  if (!checkPin_(pin)) throw new Error('Wrong PIN. Access denied.');
}

/* -- AUTOMATIC EMAILS ---------------------------------------- */

// The statuses that email the client by themselves.
function _autoEmailStatuses_() {
  return String(getSettings_()['Auto Email Statuses'] || '')
    .split(',').map(function(v) { return v.trim(); }).filter(Boolean);
}

// Setup switches the automatic emails on: one "on edit" trigger for the Sheet.
// (A plain onEdit cannot send email, so it has to be an installed trigger.)
function _ensureEditTrigger_(ss) {
  var has = ScriptApp.getProjectTriggers().some(function(t) {
    return t.getHandlerFunction() === 'onTrackingEdit';
  });
  if (!has) ScriptApp.newTrigger('onTrackingEdit').forSpreadsheet(ss).onEdit().create();
}

// Runs when someone edits the Sheet. Only acts on the Status column of the
// Orders tab, and only when Google itself started it (a web visitor cannot).
function onTrackingEdit(e) {
  if (!e || !e.range || !e.triggerUid) return;
  var ours = ScriptApp.getProjectTriggers().some(function(t) { return t.getUniqueId() === String(e.triggerUid); });
  if (!ours) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== ORDERS_SHEET) return;
  var statusCol = _getColNum_(sh, 'Status'), refCol = _getColNum_(sh, 'Reference');
  if (!statusCol || !refCol) return;
  var c0 = e.range.getColumn(), nc = e.range.getNumColumns();
  if (statusCol < c0 || statusCol > c0 + nc - 1) return;
  var first = Math.max(e.range.getRow(), 2), last = e.range.getRow() + e.range.getNumRows() - 1;
  if (last < first || last - first + 1 > 50) return;   // a big paste never emails everyone
  var refs = sh.getRange(first, refCol, last - first + 1, 1).getValues();
  var sts  = sh.getRange(first, statusCol, last - first + 1, 1).getValues();
  for (var i = 0; i < refs.length; i++) {
    _autoEmail_(refs[i][0], sts[i][0], sh.getRange(first + i, statusCol));
  }
}

// Emails the client if this status is on the list and was not the last one emailed.
// Writes a note on the Status cell. Returns the note ('' if nothing to do).
function _autoEmail_(ref, status, cell) {
  ref = String(ref || '').trim(); status = String(status || '').trim();
  if (!ref || !status) return '';
  var wanted = _autoEmailStatuses_().map(function(v) { return v.toLowerCase(); });
  if (wanted.indexOf(status.toLowerCase()) < 0) return '';
  var props = PropertiesService.getDocumentProperties();
  var key   = 'autoMail:' + ref.toLowerCase();
  if ((props.getProperty(key) || '') === status.toLowerCase()) return '';   // already emailed for this status

  var when = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd MMM yyyy HH:mm');
  var note;
  try {
    if (MailApp.getRemainingDailyQuota() < 1) {
      note = 'Not emailed (' + status + '): no emails left today. Use Send notification tomorrow.';
    } else {
      var sent = _sendNotification_(ref);
      props.setProperty(key, status.toLowerCase());
      note = 'Emailed ' + sent.to + ' (' + status + ') on ' + when;
    }
  } catch (err) {
    note = 'Not emailed (' + status + '): ' + String((err && err.message) || err);
  }
  if (cell) { try { cell.setNote(note); } catch (e2) { /* the note is a nice-to-have */ } }
  return note;
}

/* -- EMAIL NOTIFICATION -------------------------------------- */

// Admin page button (via handleAction_). Needs a PIN.
function sendOrderNotification(pin, ref) {
  requirePin_(pin);
  return _sendNotification_(ref);
}

// Sends a branded HTML status email for an order or a client enquiry.
function _sendNotification_(ref) {
  ref = (ref ? String(ref) : '').trim();
  if (!ref) throw new Error('Reference is required.');

  var found = _lookup_(ref, true);
  if (!found) throw new Error('Nothing found for "' + ref + '". Check the reference and try again.');
  var order   = found.pub;
  var toEmail = found.email;
  if (!toEmail) {
    throw new Error(order.kind === 'enquiry'
      ? 'This client has no email address in the Client Leads Sheet.'
      : 'No email address found for order "' + ref + '". Add one in the Email field and save the order first.');
  }

  var s          = getSettings_();
  var brandName  = s['Brand Name']      || 'Order Tracking';
  var fromName   = s['Email From Name'] || brandName;
  var subjPrefix = order.kind === 'enquiry'
    ? (s['Enquiry Subject Prefix'] || 'Enquiry update:')
    : (s['Email Subject Prefix']   || 'Order Update:');
  var subject    = subjPrefix + ' ' + order.reference + (order.status ? ' \u2014 ' + order.status : '');

  MailApp.sendEmail({
    to:       toEmail,
    subject:  subject,
    htmlBody: buildNotificationEmail_(order, s),
    name:     fromName
  });

  return { ok: true, to: toEmail, reference: order.reference, status: order.status, subject: subject };
}

// Returns a style object {bg, fg, icon} for the email status banner
// based on the status text. Same words as tkIsDelivered() in Index.html.
function getStatusStyle_(status, brand) {
  var s = (status || '').toLowerCase();
  // Completed / delivered: accent background, tick
  if (s.indexOf('deliver') >= 0 || s.indexOf('complet') >= 0 ||
      s.indexOf('done')    >= 0 || s.indexOf('collect') >= 0 ||
      s.indexOf('picked')  >= 0) {
    return {
      bg:   brand.accentColor,
      fg:   brand.primaryColor,
      // line-height centring works in all email clients, no flexbox needed
      icon: '<div style="width:44px;height:44px;border-radius:50%;border:3px solid ' + brand.primaryColor + ';margin:0 auto 10px;text-align:center;line-height:38px;font-size:24px;font-weight:900;color:' + brand.primaryColor + ';">&#10003;</div>'
    };
  }
  // Cancelled / on hold / failed / returned: amber background, "!"
  if (s.indexOf('cancel') >= 0 || s.indexOf('on hold') >= 0 ||
      s.indexOf('failed') >= 0 || s.indexOf('return')  >= 0) {
    return {
      bg:   '#F7F6F2',
      fg:   brand.primaryColor,
      hold: true,
      icon: '<div style="width:44px;height:44px;border-radius:50%;border:3px solid #C9924A;margin:0 auto 10px;text-align:center;line-height:38px;font-size:26px;font-weight:900;color:' + brand.primaryColor + ';">!</div>'
    };
  }
  // Default: in progress, navy background, white dot
  return {
    bg:   brand.primaryColor,
    fg:   '#ffffff',
    icon: '<div style="width:44px;height:44px;border-radius:50%;border:3px solid rgba(255,255,255,0.5);margin:0 auto 10px;text-align:center;line-height:42px;font-size:18px;color:#ffffff;">&#9679;</div>'
  };
}

// Which step of the track a status is on. Same words as tkStage() in Index.html.
function _trackStage_(status, kind) {
  var s = String(status || '').toLowerCase();
  if (kind === 'enquiry') {
    if (/done|complet|deliver|finish/.test(s)) return 2;
    if (/progress|await|working|review|proposal|negotiat|active|onboard/.test(s)) return 1;
    return 0;
  }
  if (/deliver|collect|picked|complet|done/.test(s)) return 3;
  if (/dispatch|transit|out for|shipped|on the way|courier|en route/.test(s)) return 2;
  if (/process|progress|ready|pack|warehouse|prepar|reserved|inspect/.test(s)) return 1;
  return 0;
}

// The progress track for emails. Gmail blocks SVG, so it is built from table
// cells: round discs (tick when done, number otherwise) joined by a line.
function _emailTrack_(order, brand) {
  var steps = order.kind === 'enquiry'
    ? ['Received', 'Working on it', 'Done']
    : ['Order received', 'In the warehouse', 'On the way', 'Delivered'];
  var at = _trackStage_(order.status, order.kind), last = steps.length - 1;
  var NAVY = brand.primaryColor, GOLD = brand.accentColor, GREY = '#D9D5CA';
  var w = Math.floor(100 / steps.length);
  var cells = steps.map(function(label, i) {
    var done = i < at || (i === at && i === last), now = i === at && !done;
    var disc = done
      ? 'background:' + GOLD + ';border:2px solid ' + GOLD + ';color:' + NAVY + ';'
      : now ? 'background:' + NAVY + ';border:2px solid ' + NAVY + ';color:' + GOLD + ';'
            : 'background:#ffffff;border:2px solid ' + GREY + ';color:#718096;';
    var line = function(on, show) {
      return '<td style="padding:0;vertical-align:middle;"><div style="height:3px;line-height:3px;font-size:1px;background:' +
        (show ? (on ? GOLD : GREY) : 'transparent') + ';">&nbsp;</div></td>';
    };
    return '<td width="' + w + '%" style="padding:0;vertical-align:top;text-align:center;">' +
      '<table width="100%" cellpadding="0" cellspacing="0" role="presentation"><tr>' +
        line(i <= at, i > 0) +
        '<td width="34" style="padding:0;"><div style="width:30px;height:30px;border-radius:50%;' + disc +
          'text-align:center;line-height:30px;font-size:14px;font-weight:700;font-family:Arial,Helvetica,sans-serif;">' +
          (done ? '&#10003;' : String(i + 1)) + '</div></td>' +
        line(i < at, i < last) +
      '</tr></table>' +
      '<p style="margin:8px 4px 0;font-size:12px;line-height:1.3;font-family:Arial,Helvetica,sans-serif;' +
        (i <= at ? 'color:' + NAVY + ';font-weight:700;' : 'color:#718096;') + '">' + esc_(label) + '</p>' +
    '</td>';
  }).join('');
  return '<div style="padding:22px 0 4px;">' +
    '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" aria-label="Progress: step ' + (at + 1) + ' of ' + steps.length + '">' +
    '<tr>' + cells + '</tr></table></div>';
}

/* -- EMAIL HELPERS ------------------------------------------- */

// Maps tracking Settings keys to the brand object used by all email helpers.
function getTrackingEmailBrand_(s) {
  var website = String(s['Website'] || '').replace(/^https?:\/\//, '');
  return {
    orgName:      s['Brand Name']     || 'Order Tracking',
    tagline:      s['Tagline']        || '',
    website:      website             ? 'https://' + website : '',
    phone:        s['Phone']          || '',
    supportEmail: s['Email']          || '',
    address:      s['Address']        || '',
    whatsapp:     s['WhatsApp URL']   || '',
    primaryColor: s['Brand Colour']   || '#14213D',
    accentColor:  s['Accent Colour']  || '#E7B165',
    copyright:    s['Copyright']      || '',
    donationLink: s['Donation Link']  || '',
    donationLabel:s['Donation Label'] || 'Support Us',
    trackingUrl:  s['Tracking Page URL'] || ''
  };
}

function buildTrackingEmailHeader_(brand) {
  var contact = [brand.website, brand.phone].filter(Boolean).map(esc_).join(' &nbsp;&middot;&nbsp; ');
  return '' +
    '<div style="background:' + brand.primaryColor + ';padding:28px 24px;text-align:center;">' +
      '<h1 style="color:#fff;margin:0 0 6px;font-size:22px;line-height:1.3;">' + esc_(brand.orgName) + '</h1>' +
      (brand.tagline ? '<p style="color:' + brand.accentColor + ';margin:0 0 8px;font-size:12px;letter-spacing:.5px;">' + esc_(brand.tagline) + '</p>' : '') +
      (contact ? '<p style="color:#C9D2E0;margin:0;font-size:11px;">' + contact + '</p>' : '') +
    '</div>' +
    '<div style="height:4px;background:' + brand.accentColor + ';"></div>';
}

function buildTrackingEmailFooter_(brand) {
  var parts = [];
  if (brand.address)      parts.push(esc_(brand.address));
  if (brand.phone)        parts.push('<a href="tel:' + esc_(brand.phone) + '" style="color:' + brand.primaryColor + ';text-decoration:none;">' + esc_(brand.phone) + '</a>');
  if (brand.supportEmail) parts.push('<a href="mailto:' + esc_(brand.supportEmail) + '" style="color:' + brand.primaryColor + ';text-decoration:none;">' + esc_(brand.supportEmail) + '</a>');
  if (brand.website)      parts.push('<a href="' + esc_(brand.website) + '" style="color:' + brand.primaryColor + ';text-decoration:none;">' + esc_(brand.website.replace(/^https?:\/\//, '')) + '</a>');
  if (brand.whatsapp)     parts.push('<a href="' + esc_(brand.whatsapp) + '" style="color:' + brand.primaryColor + ';text-decoration:none;">WhatsApp</a>');

  var addrHtml  = parts.length ? '<p style="font-size:10px;color:#9A9AA2;margin:0 0 8px;line-height:1.8;">' + parts.join(' &nbsp;&middot;&nbsp; ') + '</p>' : '';
  var copyHtml  = brand.copyright ? '<p style="font-size:10px;color:#9A9AA2;margin:0;">' + esc_(brand.copyright) + '</p>' : '';
  var donateHtml = brand.donationLink
    ? '<p style="margin:14px 0 0;"><a href="' + esc_(brand.donationLink) + '" style="display:inline-block;background:' + brand.accentColor + ';color:' + brand.primaryColor + ';padding:9px 22px;border-radius:4px;text-decoration:none;font-size:12px;font-weight:700;">' + esc_(brand.donationLabel) + '</a></p>'
    : '';

  return '' +
    '<div style="background:#F7F7F9;padding:24px 20px;text-align:center;border-top:1px solid #ECECEE;">' +
      addrHtml + copyHtml + donateHtml +
    '</div>';
}

// Outer email shell with the responsive CSS.
function wrapTrackingEmail_(innerBodyHtml, brand) {
  return '<!DOCTYPE html>\n<html lang="en">\n<head>\n' +
    '<meta charset="UTF-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<meta http-equiv="X-UA-Compatible" content="IE=edge">\n' +
    '<style>\n' +
    '  body { margin:0; padding:0; background:#ffffff; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }\n' +
    '  table { border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }\n' +
    '  img { border:0; height:auto; line-height:100%; outline:none; text-decoration:none; }\n' +
    '  .email-wrapper { width:100%; background:#ffffff; padding:0; }\n' +
    '  .email-container { max-width:600px; width:100%; margin:0 auto; background:#ffffff; border:1px solid #ECECEE; overflow:hidden; font-family:Arial,Helvetica,sans-serif; }\n' +
    '  .email-body { padding:28px 32px; }\n' +
    '  .email-body p { font-size:15px; color:#222222; line-height:1.7; margin:0 0 14px; }\n' +
    '  .email-body h2 { font-size:20px; color:' + brand.primaryColor + '; margin:0 0 16px; line-height:1.3; }\n' +
    '  .btn-primary { display:inline-block; background:' + brand.accentColor + '; color:' + brand.primaryColor + ' !important; padding:13px 30px; border-radius:6px; text-decoration:none; font-weight:700; font-size:15px; letter-spacing:.3px; }\n' +
    '  @media only screen and (max-width:600px) {\n' +
    '    .email-wrapper { padding:0 !important; }\n' +
    '    .email-container { border-left:none !important; border-right:none !important; }\n' +
    '    .email-body { padding:20px 16px !important; }\n' +
    '    .email-body p { font-size:15px !important; }\n' +
    '    .email-body h2 { font-size:18px !important; }\n' +
    '    .btn-primary { display:block !important; text-align:center !important; padding:14px 20px !important; }\n' +
    '    .status-banner { padding:14px 16px !important; }\n' +
    '  }\n' +
    '</style>\n</head>\n<body>\n' +
    '<div class="email-wrapper">\n' +
    '  <div class="email-container">\n' +
    '    ' + buildTrackingEmailHeader_(brand) + '\n' +
    '    <div class="email-body">' + innerBodyHtml + '</div>\n' +
    '    ' + buildTrackingEmailFooter_(brand) + '\n' +
    '  </div>\n' +
    '</div>\n</body>\n</html>';
}

// Builds the full notification email.
function buildNotificationEmail_(order, s) {
  var brand     = getTrackingEmailBrand_(s);
  var trackUrl  = brand.trackingUrl;
  var isEnquiry = order.kind === 'enquiry';
  var titleBit  = (!isEnquiry && order.title) ? ' \u2014 ' + esc_(order.title) : '';

  var st = getStatusStyle_(order.status, brand);
  var statusBanner =
    '<div class="status-banner" style="background:' + st.bg + ';padding:20px 32px;text-align:center;' + (st.hold ? 'border-top:4px solid #E7B165;' : '') + '">' +
      st.icon +
      '<p style="font-size:11px;font-weight:700;color:' + st.fg + ';text-transform:uppercase;letter-spacing:1.2px;margin:0 0 4px;opacity:0.75;">' + (isEnquiry ? 'Enquiry Status' : 'Order Status') + '</p>' +
      '<p style="font-size:26px;font-weight:700;color:' + st.fg + ';margin:0;">' + esc_(order.status || 'Update') + '</p>' +
    '</div>';

  var detailRows = '';
  (order.summary || []).forEach(function(it) {
    if (String(it.label).toLowerCase() === 'email') return;
    detailRows +=
      '<tr>' +
        '<td style="padding:8px 14px;font-size:13px;color:#777;width:140px;vertical-align:top;border-bottom:1px solid #f0f0f0;">' + esc_(it.label) + '</td>' +
        '<td style="padding:8px 14px;font-size:13px;color:#222;vertical-align:top;border-bottom:1px solid #f0f0f0;">' + esc_(it.value) + '</td>' +
      '</tr>';
  });

  var trackBtn = trackUrl
    ? '<div style="text-align:center;margin:24px 0;">' +
        '<a class="btn-primary" href="' + esc_(trackUrl) + (trackUrl.indexOf('?') >= 0 ? '&' : '?') + 'track=' + encodeURIComponent(order.reference) + '">' +
          (isEnquiry ? 'See your enquiry' : 'Track your order') + ' &rsaquo;</a>' +
      '</div>'
    : '';

  // History, newest first (same as the tracking page)
  var timelineRows = '';
  var events = (order.events || []).slice().reverse();
  events.forEach(function(ev, idx) {
    var isFirst  = (idx === 0);
    var isLast   = (idx === events.length - 1);
    var dateStr  = [ev.date, ev.time].filter(Boolean).join(', ');
    var locStr   = ev.location ? ' &nbsp;&middot;&nbsp; <span style="color:#888;font-size:11px;">' + esc_(ev.location) + '</span>' : '';
    var dotColor  = isFirst ? brand.accentColor : '#cccccc';
    var lineStyle = isLast  ? 'visibility:hidden;' : '';
    timelineRows +=
      '<tr>' +
        '<td width="28" style="vertical-align:top;padding:0 8px 0 0;text-align:center;">' +
          '<div style="width:12px;height:12px;border-radius:50%;background:' + dotColor + ';margin:3px auto 0;"></div>' +
          '<div style="width:2px;background:#e8e8e8;margin:4px auto 0;height:100%;min-height:24px;' + lineStyle + '"></div>' +
        '</td>' +
        '<td style="padding:0 0 18px;vertical-align:top;">' +
          (dateStr ? '<p style="font-size:11px;font-weight:700;color:' + brand.primaryColor + ';text-transform:uppercase;letter-spacing:.5px;margin:0 0 2px;">' + esc_(dateStr) + locStr + '</p>' : '') +
          '<p style="font-size:13px;color:#333;margin:0;">' + esc_(ev.description || '') + '</p>' +
        '</td>' +
      '</tr>';
  });

  var timelineHtml = timelineRows
    ? '<h3 style="font-size:13px;font-weight:700;color:' + brand.primaryColor + ';text-transform:uppercase;letter-spacing:.8px;margin:28px 0 14px;border-bottom:2px solid ' + brand.accentColor + ';padding-bottom:8px;">History</h3>' +
      '<table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">' + timelineRows + '</table>'
    : '';

  var innerBodyHtml =
    statusBanner +
    (st.hold ? '' : _emailTrack_(order, brand)) +
    '<div style="padding:28px 0 0;">' +
      '<p>Here is the latest update for your ' + (isEnquiry ? 'enquiry' : 'order') + ' <strong>' + esc_(order.reference) + '</strong>' + titleBit + '.</p>' +
      (detailRows
        ? '<table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #eee;border-radius:6px;margin-bottom:24px;overflow:hidden;">' + detailRows + '</table>'
        : '') +
      timelineHtml +
      trackBtn +
      '<p style="font-size:12px;color:#bbb;margin:24px 0 0;border-top:1px solid #f0f0f0;padding-top:16px;">If you did not request this update, please ignore this email.</p>' +
    '</div>';

  return wrapTrackingEmail_(innerBodyHtml, brand);
}

// HTML-escape helper for the email builder.
function esc_(v) {
  return String(v == null ? '' : v)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function sheetOrThrow_(ss, name) {
  var s = ss.getSheetByName(name);
  if (!s) throw new Error('Sheet "' + name + '" not found. Run "Set up / update all tabs" from the Tracking menu.');
  return s;
}
