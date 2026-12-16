/**
 * Cooperative Manager: the office side, used from the Google Sheet menu.
 * Every word shown here comes from the Texts tab (keys menu_*, off_*, pdf_*, mail_*, dash_*),
 * so the menu, messages, PDFs and emails follow Settings > Language.
 */

function t_(key, vars) { return tr_(key, vars); }

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu(t_('menu_title'))
    .addItem(t_('menu_setup'), 'menuSetup')
    .addSeparator()
    .addSubMenu(ui.createMenu(t_('menu_members'))
      .addItem(t_('menu_complete_members'), 'menuCompleteMembers')
      .addItem(t_('menu_send_pins'), 'menuSendCredentials')
      .addItem(t_('menu_reset_pin'), 'menuResetPin')
      .addItem(t_('menu_revoke'), 'menuRevokeDevices'))
    .addSubMenu(ui.createMenu(t_('menu_requests'))
      .addItem(t_('menu_approve'), 'menuApproveRequests')
      .addItem(t_('menu_deliver_requests'), 'menuDeliverRequests')
      .addItem(t_('menu_reject'), 'menuRejectRequests'))
    .addSubMenu(ui.createMenu(t_('menu_orders'))
      .addItem(t_('menu_complete_orders'), 'menuCompleteOrders')
      .addItem(t_('menu_allocate'), 'menuAllocateOrder')
      .addItem(t_('menu_cancel_shares'), 'menuCancelAllocations')
      .addItem(t_('menu_deliver_order'), 'menuDeliverOrder')
      .addItem(t_('menu_invoice'), 'menuInvoice'))
    .addSubMenu(ui.createMenu(t_('menu_payments'))
      .addItem(t_('menu_buyer_payment'), 'menuBuyerPayment')
      .addItem(t_('menu_order_paid'), 'menuOrderPaid'))
    .addSubMenu(ui.createMenu(t_('menu_money'))
      .addItem(t_('menu_payout'), 'menuPayout')
      .addItem(t_('menu_other_entry'), 'menuOtherEntry')
      .addItem(t_('menu_prepare_payouts'), 'menuPreparePayouts')
      .addItem(t_('menu_record_payouts'), 'menuRecordPayoutList')
      .addItem(t_('menu_statement'), 'menuStatement'))
    .addSubMenu(ui.createMenu(t_('menu_reports'))
      .addItem(t_('menu_recalc'), 'menuRecalcBatches')
      .addItem(t_('menu_dashboard'), 'menuDashboard')
      .addItem(t_('menu_archive'), 'menuArchive'))
    .addSeparator()
    .addSubMenu(ui.createMenu(t_('menu_demo'))
      .addItem(t_('menu_load_demo'), 'menuLoadDemo')
      .addItem(t_('menu_remove_demo'), 'menuRemoveDemo'))
    .addToUi();
}

function ui_() { return SpreadsheetApp.getUi(); }
function alert_(msg) { ui_().alert(t_('menu_title'), msg, ui_().ButtonSet.OK); }
function ask_(title, msg) {
  var r = ui_().prompt(title, msg, ui_().ButtonSet.OK_CANCEL);
  return r.getSelectedButton() === ui_().Button.OK ? String(r.getResponseText()).trim() : null;
}
function confirm_(title, msg) { return ui_().alert(title, msg, ui_().ButtonSet.YES_NO) === ui_().Button.YES; }
/** Runs a menu action: checks the Office Staff tab for the area, shows errors politely. */
function run_(area, fn) {
  try { guard_(area); fn(); } catch (e) { alert_(t_('off_not_done', { error: e && e.message ? e.message : e })); }
}

// ---- who may do what (Office Staff tab; empty = everyone with access to the Sheet) ------
function currentEmail_() {
  var e = '';
  try { e = Session.getActiveUser().getEmail(); } catch (x) { /* not allowed */ }
  if (!e) { try { e = Session.getEffectiveUser().getEmail(); } catch (x) { /* not allowed */ } }
  return String(e || '').trim().toLowerCase();
}
function guard_(area) {
  if (!area) return;
  var staff = readTable_(TABS.STAFF).filter(function (s) { return String(s['Email']).trim() && !/^no$/i.test(String(s['Active']).trim()); });
  if (!staff.length) return;                           // nobody listed: no limits
  var me = currentEmail_();
  if (!me) throw trErr_('off_who_unknown');
  var row = staff.filter(function (s) { return String(s['Email']).trim().toLowerCase() === me; })[0];
  if (!row) throw trErr_('off_not_staff', { email: me });
  var can = String(row['Can Do'] || '').toLowerCase().split(/[,;|]+/).map(function (x) { return x.trim(); }).filter(String);
  if (can.indexOf('all') === -1 && can.indexOf(area) === -1) throw trErr_('off_not_allowed', { email: me, area: area });
}
function doneBy_() { return currentEmail_() || 'office'; }

/** Rows of the given tab that are selected (header excluded). */
function selectedRows_(tab) {
  var sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== tab.name) throw trErr_('off_open_tab', { tab: tab.name });
  var rows = [];
  sh.getActiveRangeList().getRanges().forEach(function (r) {
    for (var i = r.getRow(); i < r.getRow() + r.getNumRows(); i++) if (i > 1 && rows.indexOf(i) === -1) rows.push(i);
  });
  if (!rows.length) throw trErr_('off_select_row');
  return rows;
}
function selectedObjects_(tab) {
  var rows = selectedRows_(tab);
  var out = readTable_(tab).filter(function (o) { return rows.indexOf(o._row) !== -1; });
  if (!out.length) throw trErr_('off_select_row');
  return out;
}

// ---- setup ------------------------------------------------------------------------
function menuSetup() { run_('setup', function () { alert_(setupSheets_()); }); }

function setupSheets_() {
  var ss = ss_(), notes = [];
  TAB_ORDER.forEach(function (key, idx) {
    var tab = TABS[key], sh = ss.getSheetByName(tab.name);
    if (!sh) { sh = ss.insertSheet(tab.name, Math.min(idx, ss.getSheets().length)); notes.push(t_('off_created_tab', { tab: tab.name })); }
    if (!tab.headers.length) return;
    var w = tab.headers.length;
    var have = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, Math.max(w, sh.getLastColumn())).getValues()[0] : [];
    var mismatch = [];
    tab.headers.forEach(function (h, i) { if (have[i] && have[i] !== h) mismatch.push(t_('off_col_mismatch', { n: i + 1, have: have[i], want: h })); });
    if (mismatch.length) { notes.push(t_('off_warning_tab', { tab: tab.name, list: mismatch.join('; ') })); return; }
    sh.getRange(1, 1, 1, w).setValues([tab.headers]).setFontWeight('bold').setBackground('#e8f1e4').setFontColor('#1b3d1a');
    sh.setFrozenRows(1);
    textFormat_(tab, sh, 2, Math.max(1, sh.getMaxRows() - 1));
  });
  addMissingSettings_(notes);
  seedIfEmpty_(TABS.PRODUCTS, DEFAULT_PRODUCTS, notes);
  seedIfEmpty_(TABS.FIELDS, DEFAULT_FIELDS, notes);
  seedIfEmpty_(TABS.INPUTS, DEFAULT_INPUTS, notes);
  syncTextsTab_(notes);
  addValidation_();
  sheet_(TABS.MEMBERS).getRange(1, col_(TABS.MEMBERS, 'PIN')).setNote(t_('off_note_pin'));
  sheet_(TABS.MEMBERS).getRange(1, col_(TABS.MEMBERS, 'Officer ID')).setNote(t_('off_note_officer'));
  sheet_(TABS.STAFF).getRange(1, 1).setNote(t_('off_note_staff', { areas: STAFF_AREAS.join(', ') }));
  try { sheet_(TABS.DEVICES).hideSheet(); } catch (e) { /* already hidden */ }
  buildDashboard_();
  var sheetTz = ss.getSpreadsheetTimeZone(), scriptTz = Session.getScriptTimeZone();
  if (sheetTz !== scriptTz) notes.push(t_('off_tz_warning', { sheet: sheetTz, script: scriptTz }));
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && sheet1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sheet1);
  return t_('off_setup_done') + '\n\n' + (notes.length ? notes.join('\n') : t_('off_all_in_place'));
}

/** New setting keys from an updated version are added; existing values are never changed. */
function addMissingSettings_(notes) {
  var have = {};
  readTable_(TABS.SETTINGS).forEach(function (r) { have[String(r.Key).trim()] = true; });
  var add = DEFAULT_SETTINGS.filter(function (r) { return !have[r[0]]; });
  if (add.length) { appendRows_(TABS.SETTINGS, add); notes.push(t_('off_added_settings', { list: add.map(function (r) { return r[0]; }).join(', ') })); }
  SETTINGS_CACHE_ = null;
}

function seedIfEmpty_(tab, rows, notes) {
  if (sheet_(tab).getLastRow() > 1) return;
  appendRows_(tab, rows);
  notes.push(t_('off_added_starter', { tab: tab.name }));
}

/**
 * Fills the Texts tab: every key, its area, and the built-in English, Kiswahili and Français.
 * Only EMPTY cells are filled, so the office's own wording is never overwritten
 * (clear a cell and run setup to get the default back). Columns added at the right (other languages) are kept.
 */
function syncTextsTab_(notes) {
  var sh = sheet_(TABS.TEXTS), n = sh.getLastRow() - 1, w = TABS.TEXTS.headers.length;
  var data = n > 0 ? sh.getRange(2, 1, n, w).getValues() : [];
  var at = {};
  data.forEach(function (r, i) { if (r[0]) at[String(r[0]).trim()] = i; });
  var langCol = { English: 2 };
  BUILT_IN_LANGUAGES.forEach(function (l) { var c = TABS.TEXTS.headers.indexOf(l); if (c !== -1) langCol[l] = c; });
  var builtIn = function (lang, k) { return lang === 'English' ? DEFAULT_APP_TEXTS[k] : (TEXT_TRANSLATIONS[lang] || {})[k]; };
  var changed = false, add = [];
  Object.keys(DEFAULT_APP_TEXTS).forEach(function (k) {
    var row = at[k] === undefined ? null : data[at[k]];
    if (!row) {
      row = [k, TEXT_AREA_OF_(k)];
      for (var c = 2; c < w; c++) row.push('');
      add.push(row);
    }
    if (row[1] === '') { row[1] = TEXT_AREA_OF_(k); changed = true; }
    Object.keys(langCol).forEach(function (l) {
      var v = builtIn(l, k);
      if ((row[langCol[l]] === '' || row[langCol[l]] === null) && v !== undefined) { row[langCol[l]] = v; changed = true; }
    });
  });
  if (changed && n > 0) sh.getRange(2, 1, n, w).setValues(data);
  if (add.length) { appendRows_(TABS.TEXTS, add); notes.push(t_('off_added_texts', { n: add.length, tab: TABS.TEXTS.name })); }
  sh.getRange(1, 3).setNote(t_('off_note_texts'));
  TEXTS_CACHE_ = null;
}

function addValidation_() {
  var dv = function (tab, header, list, allowOther) {
    var sh = sheet_(tab), rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(!!allowOther).build();
    sh.getRange(2, col_(tab, header), Math.max(1, sh.getMaxRows() - 1), 1).setDataValidation(rule);
  };
  dv(TABS.MEMBERS, 'Status', STATUS.MEMBER);
  dv(TABS.MEMBERS, 'Role', ROLES);
  dv(TABS.BATCHES, 'Status', STATUS.BATCH);
  dv(TABS.REQUESTS, 'Status', STATUS.REQUEST);
  dv(TABS.ORDERS, 'Status', STATUS.ORDER);
  dv(TABS.ALLOCATIONS, 'Status', STATUS.ALLOCATION);
  dv(TABS.FIELDS, 'Type', ['number', 'select', 'text']);
  dv(TABS.PRODUCTS, 'Kind', KINDS);
  dv(TABS.HARVESTS, 'For Sale', ['Yes', 'No']);
  var methods = listSetting_('Payment Methods', 'Cash');
  if (methods.length) {          // a suggestion list; other words are still accepted
    dv(TABS.MEMBERS, 'Payment Method', methods, true);
    dv(TABS.PAYMENTS, 'Method', methods, true);
    dv(TABS.PAYLIST, 'Payment Method', methods, true);
  }
}

// ---- members ------------------------------------------------------------------------
function menuCompleteMembers() {
  run_('members', function () {
    var r = completeNewMembers_();
    alert_(t_('off_members_created', { n: r.created }) + (r.problems.length ? '\n\n' + t_('off_not_done_list') + '\n' + r.problems.join('\n') : '') +
      '\n\n' + t_('off_members_next'));
  });
}
function menuSendCredentials() {
  run_('members', function () {
    if (!getSetting_('App URL', '')) throw trErr_('off_need_app_url');
    var r = sendCredentials_();
    alert_(t_('off_emails_result', { sent: r.sent, failed: r.failed, left: r.left, none: r.noEmail }) + (r.left ? '\n\n' + t_('off_run_again') : ''));
  });
}
function menuResetPin() {
  run_('members', function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    if (!confirm_(t_('menu_reset_pin'), t_('off_reset_confirm', { name: m['Full Name'] }))) return;
    var pin = resetPin_(m['ID']);
    alert_(t_('off_new_pin', { name: m['Full Name'], pin: pin }));
  });
}
function menuRevokeDevices() {
  run_('members', function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    alert_(t_('off_phones_logged_out', { n: revokeTokens_(m['ID']), name: m['Full Name'] }));
  });
}

// ---- input requests -----------------------------------------------------------------
function menuApproveRequests() { run_('requests', function () { alert_(withLock_(function () { return setRequestStatus_(selectedRows_(TABS.REQUESTS), 'Approved'); })); }); }
function menuRejectRequests() { run_('requests', function () { alert_(withLock_(function () { return setRequestStatus_(selectedRows_(TABS.REQUESTS), 'Rejected'); })); }); }
function menuDeliverRequests() { run_('requests', function () { alert_(withLock_(function () { return setRequestStatus_(selectedRows_(TABS.REQUESTS), 'Delivered'); })); }); }

/** Office actions that write money or shared rows run one at a time (two staff, or a phone syncing). */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw trErr_('off_busy');
  try { return fn(); } finally { lock.releaseLock(); }
}

/** Delivered requests are charged to the member's account (negative ledger entry). */
function setRequestStatus_(rows, status) {
  var all = readTable_(TABS.REQUESTS), done = 0, skipped = [], ledger = [], now = new Date();
  all.filter(function (r) { return rows.indexOf(r._row) !== -1; }).forEach(function (r) {
    var cur = r['Status'];
    if (cur === 'Delivered' || cur === 'Rejected') { skipped.push(t_('off_already', { id: r['Request ID'], status: cur })); return; }
    if (status === 'Approved' && cur === 'Approved') return;
    r['Status'] = status; r['Status Date'] = now;
    writeRow_(TABS.REQUESTS, r);
    if (status === 'Delivered') {
      ledger.push(ledgerRow_(now, r['Member ID'], r['Member Name'], 'Input charge', r['Request ID'], -round_(num_(r['Total']), 2),
        r['Qty'] + ' ' + r['Unit'] + ' ' + r['Input Name'], '', ''));
    }
    done++;
  });
  appendRows_(TABS.LEDGER, ledger);
  return t_('off_requests_set', { n: done, status: status }) + (ledger.length ? '\n' + t_('off_charges_added', { n: ledger.length }) : '') +
    (skipped.length ? '\n\n' + t_('off_skipped') + '\n' + skipped.join('\n') : '');
}

function ledgerRow_(date, memberId, name, type, ref, amount, notes, method, payRef) {
  return [date, memberId, name, type, ref, amount, notes || '', method || '', payRef || '', doneBy_()];
}

// ---- orders -----------------------------------------------------------------------------
function menuCompleteOrders() { run_('orders', function () { alert_(completeOrders_()); }); }

/** Gives IDs to new buyers and orders, fills product sale unit, value, balance and status. */
function completeOrders_() {
  var nb = 0, no = 0;
  var sh = sheet_(TABS.BUYERS), n = sh.getLastRow() - 1;
  if (n > 0) sh.getRange(2, 1, n, TABS.BUYERS.headers.length).getValues().forEach(function (r, i) {
    if (!r[0] && r[1]) { var id = newId_('BUY'); sh.getRange(i + 2, 1).setNumberFormat('@').setValue(id); nb++; }
  });
  var buyers = readTable_(TABS.BUYERS);
  var products = catalog_().products;
  var osh = sheet_(TABS.ORDERS), on = osh.getLastRow() - 1, problems = [];
  if (on > 0) {
    var data = osh.getRange(2, 1, on, TABS.ORDERS.headers.length).getValues();
    var C = function (h) { return col_(TABS.ORDERS, h) - 1; };
    data.forEach(function (r, i) {
      if (!r[C('Product')] && !r[C('Buyer Name')]) return;
      var prod = findProduct_(products, r[C('Product')]);
      if (!prod) { problems.push(t_('off_row_unknown_product', { row: i + 2, code: r[C('Product')] })); return; }
      r[C('Product')] = prod.code;
      if (!r[C('Order ID')]) { r[C('Order ID')] = newId_('ORD'); no++; }
      if (!r[C('Order Date')]) r[C('Order Date')] = today_();
      if (!r[C('Sale Unit')]) r[C('Sale Unit')] = prod.saleUnit;
      if (!r[C('Status')]) r[C('Status')] = 'Open';
      if (r[C('Allocated Qty')] === '') r[C('Allocated Qty')] = 0;
      var buyer = buyers.filter(function (b) {
        return (r[C('Buyer ID')] && String(b['Buyer ID']) === String(r[C('Buyer ID')])) ||
               (!r[C('Buyer ID')] && String(b['Name']).toLowerCase() === String(r[C('Buyer Name')]).toLowerCase());
      })[0];
      if (buyer) { r[C('Buyer ID')] = buyer['Buyer ID']; r[C('Buyer Name')] = buyer['Name']; }
      if (['Delivered', 'Part paid', 'Paid'].indexOf(r[C('Status')]) === -1) r[C('Order Value')] = round_(num_(r[C('Quantity')]) * num_(r[C('Price per Unit')]), 2);
      if (r[C('Amount Paid')] === '') r[C('Amount Paid')] = 0;
      r[C('Balance Due')] = round_(num_(r[C('Order Value')]) - num_(r[C('Amount Paid')]), 2);
    });
    osh.getRange(2, 1, on, 1).setNumberFormat('@');
    osh.getRange(2, 1, on, TABS.ORDERS.headers.length).setValues(data);
  }
  return t_('off_orders_created', { orders: no, buyers: nb }) + (problems.length ? '\n\n' + problems.join('\n') : '');
}

function findOrder_(orderId) {
  var o = readTable_(TABS.ORDERS).filter(function (x) { return String(x['Order ID']) === String(orderId); })[0];
  if (!o) throw trErr_('off_order_not_found', { id: orderId });
  return o;
}

/** Recomputes Allocated Qty and Status of one order from its allocations. */
function refreshOrderAllocation_(orderId) {
  var o = findOrder_(orderId);
  if (['Delivered', 'Part paid', 'Paid', 'Cancelled'].indexOf(o['Status']) !== -1) return o;
  var sum = readTable_(TABS.ALLOCATIONS).filter(function (a) { return String(a['Order ID']) === String(orderId) && openAllocation_(a); })
    .reduce(function (s, a) { return s + num_(a['Qty']); }, 0);
  o['Allocated Qty'] = round_(sum, 2);
  o['Status'] = sum <= 0 ? 'Open' : (sum + 1e-9 >= num_(o['Quantity']) ? 'Allocated' : 'Partly allocated');
  writeRow_(TABS.ORDERS, o);
  return o;
}

function menuAllocateOrder() {
  run_('orders', function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    alert_(allocateOrder_(o['Order ID']).message);
  });
}

/**
 * Shares an order fairly among the farmers who can supply it in time, in this order:
 *   1. produce already harvested and in the cooperative store (sold before it spoils),
 *   2. Stock still on farms that is ready in time (animals, crops in the field),
 *   3. expected production of Yield products before the delivery date (eggs, milk, mushrooms),
 *      only the Forecast Share % of it.
 * Within each, every farmer gets a share in proportion to what they have available.
 */
function allocateOrder_(orderId) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw trErr_('off_busy');
  try {
    var o = findOrder_(orderId);
    if (['Open', 'Partly allocated'].indexOf(o['Status']) === -1) throw trErr_('off_cannot_share', { id: orderId, status: o['Status'] });
    var prod = findProduct_(catalog_().products, o['Product']);
    if (!prod) throw trErr_('off_unknown_product', { code: o['Product'] });
    var unit = String(o['Sale Unit'] || prod.saleUnit).trim();
    if (unit.toLowerCase() !== prod.saleUnit.toLowerCase())
      throw trErr_('off_unit_mismatch', { id: orderId, unit: unit, product: prod.name, saleUnit: prod.saleUnit });
    var allocs = readTable_(TABS.ALLOCATIONS);
    var already = allocs.filter(function (a) { return String(a['Order ID']) === String(orderId) && openAllocation_(a); })
      .reduce(function (s, a) { return s + num_(a['Qty']); }, 0);
    var need = Math.floor(num_(o['Quantity']) - already + 1e-9);
    if (need <= 0) return { message: t_('off_fully_shared', { id: orderId }), created: 0 };

    var due = toDate_(o['Delivery Date']) || addDays_(today_(), 30);
    var skip = {};   // a farmer who said no to this order is not asked again for the same source
    allocs.forEach(function (a) { if (String(a['Order ID']) === String(orderId) && a['Status'] === 'Declined') skip[a['Batch ID'] + '|' + sourceOf_(a)] = true; });
    var supply = supplyFor_(prod, due, { allocs: allocs, skip: skip });
    var by = function (src) { return supply.filter(function (c) { return c.source === src; }); };
    var stored = by('Harvested'), live = by('Live'), expected = by('Expected');
    var fromStore = shareOut_(stored, need);
    var fromFarms = shareOut_(live, need - fromStore);
    var fromExpected = shareOut_(expected, need - fromStore - fromFarms);
    var target = fromStore + fromFarms + fromExpected;
    var window = num_(getSetting_('Ready Window Days', 7));
    if (!target) return { message: t_('off_nothing_available', { product: prod.name, date: fmtDate_(due), days: window }), created: 0 };
    var now = new Date(), price = num_(o['Price per Unit']), rows = [];
    stored.concat(live, expected).filter(function (c) { return c.give > 0; }).forEach(function (c) {
      var est = c.source === 'Live' ? Math.min(Math.ceil(c.give / c.factor - 1e-9), c.units) : '';
      rows.push([newId_('ALC'), o['Order ID'], c.b['Member ID'], c.b['Member Name'], c.b['Batch ID'], prod.code, c.source, c.give, prod.saleUnit,
        est, price, round_(c.give * price, 2), 'Proposed', now, due]);
    });
    appendRows_(TABS.ALLOCATIONS, rows);
    refreshOrderAllocation_(orderId);
    var short = need - target;
    return {
      created: rows.length, shortfall: short, fromStore: fromStore, fromFarms: fromFarms, fromExpected: fromExpected,
      message: t_('off_shared', { id: orderId, n: target, unit: prod.saleUnit, shares: rows.length }) + '\n' +
        t_('off_shared_detail', { store: fromStore, farms: fromFarms, expected: fromExpected }) +
        (short > 0 ? '\n\n' + t_('off_short', { n: short, unit: prod.saleUnit, product: prod.name }) : '') +
        '\n\n' + t_('off_farmers_see')
    };
  } finally { lock.releaseLock(); }
}

function menuCancelAllocations() {
  run_('orders', function () {
    var o = selectedObjects_(TABS.ORDERS)[0], n = 0;
    withLock_(function () {
      readTable_(TABS.ALLOCATIONS).forEach(function (a) {
        if (String(a['Order ID']) === String(o['Order ID']) && openAllocation_(a)) { setCell_(TABS.ALLOCATIONS, a._row, 'Status', 'Cancelled'); n++; }
      });
      refreshOrderAllocation_(o['Order ID']);
    });
    alert_(t_('off_shares_cancelled', { n: n, id: o['Order ID'] }));
  });
}

function menuDeliverOrder() {
  run_('orders', function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    if (!confirm_(t_('menu_deliver_order'), t_('off_deliver_confirm', { id: o['Order ID'] }))) return;
    alert_(deliverOrder_(o['Order ID']));
  });
}

function paymentDays_(buyerId) {
  var b = readTable_(TABS.BUYERS).filter(function (x) { return String(x['Buyer ID']) === String(buyerId); })[0];
  var d = b && String(b['Payment Days']).trim() !== '' ? num_(b['Payment Days']) : num_(getSetting_('Default Payment Days', 14));
  return Math.max(0, Math.round(d));
}

/**
 * Delivery: every open share becomes Delivered and the farmer's account is credited
 * (sale minus commission). A share from the farm writes a harvest row so the batch count goes
 * down; a share from the store or from expected harvests only adds to what was sold.
 * The buyer owes the delivered value, due after the buyer's Payment Days.
 */
function deliverOrder_(orderId) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw trErr_('off_busy');
  try {
    var o = findOrder_(orderId);
    if (['Delivered', 'Part paid', 'Paid'].indexOf(o['Status']) !== -1) throw trErr_('off_order_already', { id: orderId, status: o['Status'] });
    var pct = num_(getSetting_('Commission %', 0)), now = new Date(), ledger = [], harvests = [], qty = 0, value = 0;
    var batches = readTable_(TABS.BATCHES), shares = 0, price = num_(o['Price per Unit']), touched = {};
    var products = catalog_().products;
    readTable_(TABS.ALLOCATIONS).forEach(function (a) {
      if (String(a['Order ID']) !== String(orderId) || !openAllocation_(a)) return;
      var b = batches.filter(function (x) { return String(x['Batch ID']) === String(a['Batch ID']); })[0];
      var prod = findProduct_(products, a['Product']) || { kind: 'Stock', perUnit: 1, saleUnit: a['Sale Unit'] };
      var q = num_(a['Qty']), src = sourceOf_(a);
      a['Price per Unit'] = price;                 // the office may have corrected Qty or price since sharing
      a['Value'] = round_(q * price, 2);
      if (src === 'Live' && b) {
        var units = Math.min(Math.ceil(q / saleFactor_(prod, b) - 1e-9), num_(b['Current Qty']));
        a['Est. Units'] = units;
        harvests.push(harvestRow_(newId_('HAR'), today_(), b, units, q, a['Sale Unit'], '', true, t_('off_delivered_for', { id: orderId }), 'ORDER-' + a['Allocation ID']));
        addHarvestToBatch_(b, units, q, true);
        if (num_(b['Current Qty']) === 0 && b['Status'] === 'Active') b['Status'] = 'Harvested';
      }
      if (b) { b['Output Sold'] = round_(num_(b['Output Sold']) + q, 2); touched[b['Batch ID']] = b; }
      a['Status'] = 'Delivered';
      writeRow_(TABS.ALLOCATIONS, a);
      shares++; qty += q; value += a['Value'];
      ledger.push(ledgerRow_(now, a['Member ID'], a['Member Name'], 'Sale', orderId, a['Value'],
        t_('off_sale_note', { qty: q, unit: a['Sale Unit'], product: a['Product'], batch: a['Batch ID'], source: t_('pdf_src_' + src) })));
      if (pct) ledger.push(ledgerRow_(now, a['Member ID'], a['Member Name'], 'Commission', orderId, -round_(a['Value'] * pct / 100, 2), t_('off_commission_note', { pct: pct })));
    });
    if (!shares) throw trErr_('off_no_open_shares', { id: orderId });
    Object.keys(touched).forEach(function (id) { writeRow_(TABS.BATCHES, touched[id]); });
    appendRows_(TABS.LEDGER, ledger);
    appendRows_(TABS.HARVESTS, harvests);
    value = round_(value, 2);
    var paid = num_(o['Amount Paid']);
    o['Allocated Qty'] = round_(qty, 2);
    o['Order Value'] = value;
    o['Balance Due'] = round_(value - paid, 2);
    o['Payment Due'] = addDays_(today_(), paymentDays_(o['Buyer ID']));
    o['Status'] = paid + 0.005 >= value ? 'Paid' : paid > 0 ? 'Part paid' : 'Delivered';
    o['Notes'] = plainText_(o['Notes'] + (o['Notes'] ? ' | ' : '') + t_('off_delivered_note', { date: fmtDate_(now), qty: qty, unit: o['Sale Unit'] }));
    writeRow_(TABS.ORDERS, o);
    return t_('off_delivered', { id: orderId, qty: qty, unit: o['Sale Unit'], shares: shares, value: money_(value) }) + '\n' +
      (pct ? t_('off_credited_commission', { pct: pct }) : t_('off_credited')) + '\n' +
      t_('off_buyer_owes', { amount: money_(o['Balance Due']), date: fmtDate_(o['Payment Due']) });
  } finally { lock.releaseLock(); }
}

// ---- buyer payments (part payments, credit, any method) ---------------------------------
function menuBuyerPayment() {
  run_('payments', function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    var bal = round_(num_(o['Order Value']) - num_(o['Amount Paid']), 2);
    var amt = ask_(t_('menu_buyer_payment'), t_('off_pay_prompt_amount', { id: o['Order ID'], buyer: o['Buyer Name'], balance: money_(bal) }));
    if (amt === null) return;
    var method = ask_(t_('off_method'), t_('off_pay_prompt_method', { list: listSetting_('Payment Methods', 'Cash').join(', ') }));
    if (method === null) return;
    var ref = ask_(t_('off_reference'), t_('off_pay_prompt_ref'));
    if (ref === null) return;
    var r = withLock_(function () { return recordBuyerPayment_(o['Order ID'], num_(amt), method, ref, ''); });
    alert_(r.message);
  });
}
function menuOrderPaid() {
  run_('payments', function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    var bal = round_(num_(o['Order Value']) - num_(o['Amount Paid']), 2);
    if (bal <= 0) throw trErr_('off_nothing_owed', { id: o['Order ID'] });
    var method = ask_(t_('off_method'), t_('off_paid_full_method', { balance: money_(bal), list: listSetting_('Payment Methods', 'Cash').join(', ') }));
    if (method === null) return;
    var ref = ask_(t_('off_reference'), t_('off_pay_prompt_ref'));
    if (ref === null) return;
    alert_(withLock_(function () { return recordBuyerPayment_(o['Order ID'], bal, method, ref, ''); }).message);
  });
}

/** One payment from a buyer for an order (deposit before delivery, part payment, or the rest). */
function recordBuyerPayment_(orderId, amount, method, reference, note) {
  var o = findOrder_(orderId);
  if (o['Status'] === 'Cancelled') throw trErr_('off_order_cancelled', { id: orderId });
  amount = round_(num_(amount), decimals_());
  if (amount <= 0) throw trErr_('off_amount_positive');
  var value = num_(o['Order Value']), paid = num_(o['Amount Paid']);
  if (amount > round_(value - paid, 2) + 0.005) throw trErr_('off_overpay', { amount: money_(amount), balance: money_(value - paid) });
  method = plainText_(method).slice(0, 40) || listSetting_('Payment Methods', 'Cash')[0] || 'Cash';
  var id = newId_('PAYB');
  appendRows_(TABS.PAYMENTS, [[id, new Date(), o['Order ID'], o['Buyer ID'], o['Buyer Name'], amount, method, plainText_(reference).slice(0, 80),
    plainText_(note).slice(0, 300), doneBy_()]]);
  paid = round_(paid + amount, 2);
  o['Amount Paid'] = paid;
  o['Balance Due'] = round_(value - paid, 2);
  if (['Delivered', 'Part paid'].indexOf(o['Status']) !== -1) o['Status'] = o['Balance Due'] <= 0.005 ? 'Paid' : 'Part paid';
  writeRow_(TABS.ORDERS, o);
  return { id: id, balance: o['Balance Due'], status: o['Status'],
    message: t_('off_payment_recorded', { amount: money_(amount), method: method, id: orderId, balance: money_(o['Balance Due']), status: o['Status'] }) };
}

// ---- documents (PDF) -----------------------------------------------------------------
function docsFolder_() {
  var id = getSetting_('Documents Folder ID', '');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* make a new one */ } }
  var f = DriveApp.createFolder(getSetting_('Cooperative Name', 'Cooperative') + ' - ' + t_('off_documents'));
  setSetting_('Documents Folder ID', f.getId());
  return f;
}

function pdfFromHtml_(html, name) {
  var blob = Utilities.newBlob(html, 'text/html', name + '.html').getAs('application/pdf').setName(name + '.pdf');
  return docsFolder_().createFile(blob);
}

function docShell_(title, body, lang) {
  var coop = getSetting_('Cooperative Name', 'Cooperative');
  return '<html><body style="font-family:Arial,sans-serif;font-size:12px;color:#222;margin:30px">' +
    '<div style="border-bottom:3px solid #2e7d32;padding-bottom:8px;margin-bottom:18px">' +
    '<div style="font-size:20px;font-weight:bold;color:#1b5e20">' + escHtml_(coop) + '</div>' +
    '<div style="font-size:15px;margin-top:4px">' + escHtml_(title) + '</div></div>' + body +
    '<p style="margin-top:30px;color:#777;font-size:10px">' + escHtml_(tr_('pdf_made_on', { date: fmtDate_(new Date()) }, lang)) + '</p></body></html>';
}

function table_(head, rows) {
  var th = head.map(function (h) { return '<th style="text-align:left;border-bottom:1px solid #999;padding:5px">' + escHtml_(h) + '</th>'; }).join('');
  var tr = rows.map(function (r) {
    return '<tr>' + r.map(function (c) { return '<td style="border-bottom:1px solid #eee;padding:5px">' + escHtml_(c) + '</td>'; }).join('') + '</tr>';
  }).join('');
  return '<table style="border-collapse:collapse;width:100%">' + '<tr>' + th + '</tr>' + tr + '</table>';
}

function menuInvoice() {
  run_('orders', function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    var f = makeInvoice_(o['Order ID']);
    alert_(t_('off_invoice_saved', { name: f.getName() }));
  });
}

/** Invoice in the buyer's language (Buyers > Language), else the cooperative's. */
function makeInvoice_(orderId) {
  var o = findOrder_(orderId);
  var buyer = readTable_(TABS.BUYERS).filter(function (b) { return String(b['Buyer ID']) === String(o['Buyer ID']); })[0] || {};
  var L = langOf_(buyer['Language']), T = function (k, v) { return tr_(k, v, L); };
  var shares = readTable_(TABS.ALLOCATIONS).filter(function (a) { return String(a['Order ID']) === String(orderId) && a['Status'] !== 'Cancelled' && a['Status'] !== 'Declined'; });
  var members = {};
  getMembers_().forEach(function (m) { members[m.id] = m; });
  var done = ['Delivered', 'Part paid', 'Paid'].indexOf(o['Status']) !== -1;
  var qty = done ? num_(o['Allocated Qty']) : num_(o['Quantity']);
  var total = round_(qty * num_(o['Price per Unit']), 2), paid = num_(o['Amount Paid']);
  var payments = readTable_(TABS.PAYMENTS).filter(function (p) { return String(p['Order ID']) === String(orderId); });
  var body = '<table style="width:100%;margin-bottom:16px"><tr><td style="vertical-align:top"><b>' + escHtml_(T('pdf_bill_to')) + '</b><br>' +
    escHtml_(buyer['Name'] || o['Buyer Name']) + '<br>' + escHtml_(buyer['Contact Person'] || '') + '<br>' + escHtml_(buyer['Address'] || '') +
    '</td><td style="vertical-align:top;text-align:right">' + escHtml_(T('pdf_invoice_no')) + ' <b>INV-' + escHtml_(orderId) + '</b><br>' +
    escHtml_(T('pdf_order_date')) + ': ' + fmtDate_(o['Order Date']) + '<br>' + escHtml_(T('pdf_delivery_date')) + ': ' + fmtDate_(o['Delivery Date']) +
    (o['Payment Due'] ? '<br>' + escHtml_(T('pdf_payment_due')) + ': ' + fmtDate_(o['Payment Due']) : '') +
    '<br>' + escHtml_(T('pdf_status')) + ': ' + escHtml_(T('pdf_status_' + String(o['Status']).replace(/\W+/g, '_'))) + '</td></tr></table>' +
    table_([T('pdf_product'), T('pdf_quantity'), T('pdf_price_per', { unit: o['Sale Unit'] }), T('pdf_amount')],
      [[o['Product'], qty + ' ' + o['Sale Unit'], money_(o['Price per Unit']), money_(total)]]) +
    '<p style="text-align:right;font-size:15px"><b>' + escHtml_(T('pdf_total')) + ': ' + money_(total) + '</b>' +
    (paid ? '<br>' + escHtml_(T('pdf_paid')) + ': ' + money_(paid) + '<br><b>' + escHtml_(T('pdf_balance_due')) + ': ' + money_(total - paid) + '</b>' : '') + '</p>' +
    (payments.length ? '<h3 style="margin-top:18px;font-size:13px">' + escHtml_(T('pdf_payments')) + '</h3>' +
      table_([T('pdf_date'), T('pdf_method'), T('pdf_reference'), T('pdf_amount')], payments.map(function (p) {
        return [fmtDate_(p['Date']), p['Method'], p['Reference'], money_(p['Amount'])];
      })) : '') +
    (String(getSetting_('Payment Methods', '')).trim() ? '<p style="font-size:11px;color:#555">' + escHtml_(T('pdf_pay_by', { list: listSetting_('Payment Methods').join(', ') })) + '</p>' : '') +
    '<h3 style="margin-top:24px;font-size:13px">' + escHtml_(T('pdf_traceability')) + '</h3>' +
    table_([T('pdf_batch'), T('pdf_farm'), T('pdf_location'), T('pdf_from'), T('pdf_quantity')], shares.map(function (a) {
      var m = members[a['Member ID']] || {};
      return [a['Batch ID'], a['Member Name'], m.location || '', T('pdf_src_' + sourceOf_(a)), a['Qty'] + ' ' + a['Sale Unit']];
    }));
  var f = pdfFromHtml_(docShell_(T('pdf_invoice'), body, L), T('pdf_invoice') + ' ' + orderId);
  setCell_(TABS.ORDERS, o._row, 'Invoice Link', f.getUrl());
  return f;
}

// ---- money --------------------------------------------------------------------------------
function memberBalance_(memberId) {
  return round_(readTable_(TABS.LEDGER).filter(function (l) { return String(l['Member ID']) === String(memberId); })
    .reduce(function (s, l) { return s + num_(l['Amount']); }, 0), 2);
}

function menuPayout() {
  run_('money', function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    var bal = memberBalance_(m['ID']);
    var amt = ask_(t_('menu_payout'), t_('off_payout_prompt', { name: m['Full Name'], balance: money_(bal) }));
    if (amt === null) return;
    var method = ask_(t_('off_method'), t_('off_payout_method', { method: m['Payment Method'] || '-', account: m['Payment Account'] || '-',
      list: listSetting_('Payment Methods', 'Cash').join(', ') }));
    if (method === null) return;
    var ref = ask_(t_('off_reference'), t_('off_pay_prompt_ref'));
    if (ref === null) return;
    withLock_(function () { recordPayout_(m['ID'], num_(amt), t_('off_paid_by_office'), method || m['Payment Method'], ref); });
    alert_(t_('off_payout_done', { amount: money_(num_(amt)), balance: money_(memberBalance_(m['ID'])) }));
  });
}

function recordPayout_(memberId, amount, note, method, payRef) {
  var m = findMember_(memberId);
  if (!m) throw trErr_('off_member_not_found', { id: memberId });
  if (!(num_(amount) > 0)) throw trErr_('off_amount_positive');
  appendRows_(TABS.LEDGER, [ledgerRow_(new Date(), m.id, m.name, 'Payout', newId_('PAY'), -round_(num_(amount), 2), plainText_(note),
    plainText_(method).slice(0, 40), plainText_(payRef).slice(0, 80))]);
}

var LEDGER_SYSTEM_TYPES = ['Sale', 'Commission', 'Input charge', 'Payout'];

function menuOtherEntry() {
  run_('money', function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    var type = ask_(t_('off_other_title', { name: m['Full Name'] }), t_('off_other_type'));
    if (type === null) return;
    var amt = ask_(t_('off_amount'), t_('off_other_amount'));
    if (amt === null) return;
    var note = ask_(t_('off_note_optional'), t_('off_other_note')) || '';
    var a = num_(String(amt).replace(/\s/g, ''));
    withLock_(function () { recordLedgerEntry_(m['ID'], type, a, note); });
    alert_(t_('off_entry_done', { amount: money_(a), balance: money_(memberBalance_(m['ID'])) }));
  });
}

/** Any other money movement: share capital, fees, bonus, loans, transport, adjustments. */
function recordLedgerEntry_(memberId, type, amount, note, method, payRef) {
  var m = findMember_(memberId);
  if (!m) throw trErr_('off_member_not_found', { id: memberId });
  type = plainText_(type).slice(0, 40);
  if (!type) throw trErr_('off_entry_type_needed');
  if (LEDGER_SYSTEM_TYPES.some(function (x) { return x.toLowerCase() === type.toLowerCase(); })) throw trErr_('off_system_type', { type: type });
  amount = round_(num_(amount), decimals_());
  if (!amount) throw trErr_('off_amount_not_zero');
  var ref = newId_('ENT');
  appendRows_(TABS.LEDGER, [ledgerRow_(new Date(), m.id, m.name, type, ref, amount, plainText_(note).slice(0, 300), method, payRef)]);
  return ref;
}

// ---- payout list: pay many members at once (cash day, bank or mobile-money bulk file) ------
function menuPreparePayouts() { run_('money', function () { alert_(withLock_(preparePayoutList_)); }); }
function menuRecordPayoutList() {
  run_('money', function () {
    if (!confirm_(t_('menu_record_payouts'), t_('off_payout_list_confirm'))) return;
    alert_(withLock_(recordPayoutList_));
  });
}

/** Fills the Payout List tab with every active member the cooperative owes money to. Change "Pay Now" freely. */
function preparePayoutList_() {
  var sh = sheet_(TABS.PAYLIST), n = sh.getLastRow() - 1, w = TABS.PAYLIST.headers.length;
  var open = readTable_(TABS.PAYLIST).filter(function (r) { return !String(r['Status']).trim() && num_(r['Pay Now']) > 0; });
  if (open.length) throw trErr_('off_payout_list_open', { n: open.length });
  var bal = {};
  readTable_(TABS.LEDGER).forEach(function (l) { bal[l['Member ID']] = (bal[l['Member ID']] || 0) + num_(l['Amount']); });
  var rows = getMembers_().filter(function (m) { return m.status === 'Active' && round_(bal[m.id] || 0, 2) > 0; }).map(function (m) {
    var b = round_(bal[m.id], 2);
    return [m.id, m.name, b, m.payMethod || '', m.payAccount || '', b, '', ''];
  });
  if (n > 0) sh.getRange(2, 1, n, w).clearContent();
  appendRows_(TABS.PAYLIST, rows);
  var total = rows.reduce(function (s, r) { return s + r[5]; }, 0);
  return t_('off_payout_list_ready', { n: rows.length, total: money_(total), tab: TABS.PAYLIST.name });
}

/** Records a Payout in the Ledger for every row with "Pay Now" and no Status yet, then marks the row paid. */
function recordPayoutList_() {
  var list = readTable_(TABS.PAYLIST), done = 0, total = 0, problems = [], today = fmtDate_(new Date());
  var bal = {};
  readTable_(TABS.LEDGER).forEach(function (l) { bal[l['Member ID']] = (bal[l['Member ID']] || 0) + num_(l['Amount']); });
  list.forEach(function (r) {
    var amt = round_(num_(r['Pay Now']), 2);
    if (String(r['Status']).trim() || amt <= 0) return;
    var owed = round_(bal[r['Member ID']] || 0, 2);
    if (amt > owed + 0.005) { problems.push(t_('off_payout_too_much', { name: r['Member Name'], amount: money_(amt), owed: money_(owed) })); return; }
    recordPayout_(r['Member ID'], amt, t_('off_from_payout_list'), r['Payment Method'], r['Payment Ref']);
    bal[r['Member ID']] = owed - amt;
    setCell_(TABS.PAYLIST, r._row, 'Status', t_('off_paid_on', { date: today }));
    done++; total += amt;
  });
  return t_('off_payouts_recorded', { n: done, total: money_(total) }) + (problems.length ? '\n\n' + t_('off_skipped') + '\n' + problems.join('\n') : '');
}

function menuStatement() {
  run_('money', function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    var f = makeStatement_(m['ID']);
    var email = String(m['Email'] || '').trim();
    var msg = t_('off_statement_saved', { name: f.getName() });
    if (email && confirm_(t_('menu_statement'), t_('off_statement_email_confirm', { email: email }))) {
      var L = langOf_(m['Language']);
      MailApp.sendEmail({ to: email, subject: tr_('mail_statement_subject', { coop: getSetting_('Cooperative Name', 'Cooperative') }, L),
        body: tr_('mail_statement_body', { name: m['Full Name'] }, L), attachments: [f.getAs('application/pdf')] });
      msg += '\n' + t_('off_emailed_to', { email: email });
    }
    alert_(msg);
  });
}

/** Ledger type in a language: built-in types have a text (ledger_sale ...), the office's own types are shown as written. */
function ledgerType_(type, lang) {
  var k = 'ledger_' + String(type).replace(/\W+/g, '_');
  var t = tr_(k, null, lang);
  return t === k ? String(type) : t;
}

/** Statement in the member's language (Members > Language), else the cooperative's. */
function makeStatement_(memberId) {
  var m = findMember_(memberId);
  if (!m) throw trErr_('off_member_not_found', { id: memberId });
  var L = langOf_(m.language), T = function (k, v) { return tr_(k, v, L); };
  var rows = readTable_(TABS.LEDGER).filter(function (l) { return String(l['Member ID']) === String(m.id); });
  var run = 0;
  var lines = rows.map(function (l) {
    run += num_(l['Amount']);
    var how = [l['Method'], l['Payment Ref']].filter(function (x) { return String(x || '').trim(); }).join(' ');
    return [fmtDate_(l['Date']), ledgerType_(l['Type'], L), l['Reference'], [l['Notes'], how].filter(String).join(' · '), money_(l['Amount']), money_(run)];
  });
  var body = '<p><b>' + escHtml_(m.name) + '</b> (' + escHtml_(m.id) + ')<br>' + escHtml_(m.location) +
    (m.payMethod ? '<br>' + escHtml_(T('pdf_paid_by', { method: m.payMethod, account: m.payAccount })) : '') + '</p>' +
    table_([T('pdf_date'), T('pdf_type'), T('pdf_reference'), T('pdf_details'), T('pdf_amount'), T('pdf_balance')], lines) +
    '<p style="text-align:right;font-size:15px"><b>' + escHtml_(T('pdf_balance')) + ': ' + money_(run) + '</b><br><span style="font-size:11px;color:#666">' +
    escHtml_(run >= 0 ? T('pdf_coop_owes') : T('pdf_member_owes')) + '</span></p>';
  return pdfFromHtml_(docShell_(T('pdf_statement'), body, L), T('pdf_statement') + ' ' + m.name + ' ' + fmtDate_(new Date()));
}

// ---- totals, archive and dashboard ------------------------------------------------------
function menuRecalcBatches() { run_('reports', function () { alert_(recalcAllBatches_()); }); }

/** Rebuilds the batch totals from the Daily Records, Harvests and Allocations tabs (use after manual edits). */
function recalcAllBatches_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw trErr_('off_busy');
  try {
    var tot = {};
    var get = function (id) { return tot[id] = tot[id] || { loss: 0, feed: 0, w: 0, wd: null, removed: 0, out: 0, forSale: 0, sold: 0 }; };
    readTable_(TABS.RECORDS).forEach(function (r) {
      var t = get(r['Batch ID']), f = r['Field'];
      if (isLossField_(f)) t.loss += Math.round(num_(r['Value']));
      if (f === SPECIAL_FIELDS.FEED) t.feed += num_(r['Value']);
      if (f === SPECIAL_FIELDS.WEIGHT && num_(r['Value']) > 0) {
        var d = toDate_(r['Record Date']);
        if (d && (!t.wd || d.getTime() >= t.wd.getTime())) { t.w = num_(r['Value']); t.wd = d; }
      }
    });
    readTable_(TABS.HARVESTS).forEach(function (h) {
      var t = get(h['Batch ID']);
      t.removed += num_(h['Units Removed']); t.out += num_(h['Output Qty']);
      if (yes_(h['For Sale'])) t.forSale += num_(h['Output Qty']);
    });
    readTable_(TABS.ALLOCATIONS).forEach(function (a) { if (a['Status'] === 'Delivered') get(a['Batch ID']).sold += num_(a['Qty']); });
    var sh = sheet_(TABS.BATCHES), n = sh.getLastRow() - 1, w = TABS.BATCHES.headers.length, done = 0;
    if (n < 1) return t_('off_no_batches');
    var data = sh.getRange(2, 1, n, w).getValues(), C = function (h) { return col_(TABS.BATCHES, h) - 1; };
    data.forEach(function (r) {
      if (!r[0] || r[C('Archived')]) return;      // archived batches keep their totals (their records are in the archive file)
      var t = get(r[0]);
      r[C('Losses')] = t.loss; r[C('Total Feed (kg)')] = round_(t.feed, 2); r[C('Units Removed')] = t.removed;
      r[C('Output Harvested')] = round_(t.out, 2); r[C('Output For Sale')] = round_(t.forSale, 2); r[C('Output Sold')] = round_(t.sold, 2);
      r[C('Latest Avg Weight (kg)')] = t.w || ''; r[C('Weight Date')] = t.wd || '';
      r[C('Current Qty')] = Math.max(0, num_(r[C('Start Qty')]) - t.loss - t.removed);
      done++;
    });
    sh.getRange(2, 1, n, w).setValues(data);
    return t_('off_recalculated', { n: done });
  } finally { lock.releaseLock(); }
}

function menuArchive() {
  run_('reports', function () {
    var days = num_(getSetting_('Archive After Days', 365));
    if (!confirm_(t_('menu_archive'), t_('off_archive_confirm', { days: days }))) return;
    alert_(withLock_(function () { return archiveOldRecords_(days); }));
  });
}

/**
 * Moves the Daily Records and Harvests rows of finished batches (not Active, nothing new for `days` days)
 * into a new archive spreadsheet in the documents folder. Batches, orders and the Ledger stay, so totals,
 * balances and statements do not change.
 */
function archiveOldRecords_(days) {
  var limit = addDays_(today_(), -Math.max(1, num_(days) || 365)).getTime();
  var last = {};
  var seen = function (id, d) { d = toDate_(d); if (d) last[id] = Math.max(last[id] || 0, d.getTime()); };
  var recs = readTable_(TABS.RECORDS), harv = readTable_(TABS.HARVESTS);
  recs.forEach(function (r) { seen(r['Batch ID'], r['Record Date']); });
  harv.forEach(function (h) { seen(h['Batch ID'], h['Harvest Date']); });
  var batches = readTable_(TABS.BATCHES).filter(function (b) {
    if (b['Status'] === 'Active' || b['Archived']) return false;
    var l = last[b['Batch ID']] || (toDate_(b['Created']) || new Date()).getTime();
    return l < limit;
  });
  if (!batches.length) return t_('off_nothing_to_archive');
  var ids = {};
  batches.forEach(function (b) { ids[b['Batch ID']] = true; });
  var file = SpreadsheetApp.create(t_('off_archive_name', { coop: getSetting_('Cooperative Name', 'Cooperative'), date: fmtDate_(new Date()) }));
  try { DriveApp.getFileById(file.getId()).moveTo(docsFolder_()); } catch (e) { /* stays in My Drive */ }
  var moved = 0;
  [TABS.RECORDS, TABS.HARVESTS].forEach(function (tab) {
    var all = readTable_(tab), out = all.filter(function (r) { return ids[r['Batch ID']]; });
    if (!out.length) return;
    var ash = file.insertSheet(tab.name);
    ash.getRange(1, 1, 1, tab.headers.length).setValues([tab.headers]);
    ash.getRange(2, 1, out.length, tab.headers.length).setValues(out.map(function (r) { return objToRow_(tab, r); }));
    var keep = all.filter(function (r) { return !ids[r['Batch ID']]; }).map(function (r) { return objToRow_(tab, r); });
    var sh = sheet_(tab), n = sh.getLastRow() - 1;
    sh.getRange(2, 1, n, tab.headers.length).clearContent();
    if (keep.length) sh.getRange(2, 1, keep.length, tab.headers.length).setValues(keep);
    moved += out.length;
  });
  batches.forEach(function (b) { setCell_(TABS.BATCHES, b._row, 'Archived', today_()); });
  return t_('off_archived', { rows: moved, batches: batches.length, url: file.getUrl() });
}

function menuDashboard() { run_('reports', function () { buildDashboard_(); alert_(t_('off_dashboard_done')); }); }

/** Dashboard of live formulas: it updates by itself as data comes in. */
function buildDashboard_() {
  var sh = sheet_(TABS.DASHBOARD);
  sh.clear();
  var q = function (tab) { return "'" + tab.name + "'!"; };
  var colRef = function (tab) { return function (h) { var l = colLetter_(col_(tab, h)); return q(tab) + l + ':' + l; }; };
  var bc = colRef(TABS.BATCHES), oc = colRef(TABS.ORDERS), rc = colRef(TABS.REQUESTS), lc = colRef(TABS.LEDGER),
      hc = colRef(TABS.HARVESTS), mc = colRef(TABS.MEMBERS), P = q(TABS.PRODUCTS);
  var fq = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; };
  sh.getRange('A1').setValue('=' + q(TABS.SETTINGS) + 'B2&' + fq(' - ' + t_('dash_title'))).setFontSize(16).setFontWeight('bold').setFontColor('#1b5e20');
  sh.getRange('A2').setValue('=' + fq(t_('dash_updated') + ' ') + '&TEXT(TODAY(),"yyyy-mm-dd")').setFontColor('#666');
  var owing = '(SUMIFS(' + oc('Balance Due') + ',' + oc('Status') + ',"Delivered")+SUMIFS(' + oc('Balance Due') + ',' + oc('Status') + ',"Part paid"))';
  var overdue = '(COUNTIFS(' + oc('Status') + ',"Delivered",' + oc('Payment Due') + ',"<"&TODAY())+COUNTIFS(' + oc('Status') + ',"Part paid",' + oc('Payment Due') + ',"<"&TODAY()))';
  var kpis = [
    [t_('dash_active_members'), '=COUNTIF(' + mc('Status') + ',"Active")'],
    [t_('dash_active_batches'), '=COUNTIF(' + bc('Status') + ',"Active")'],
    [t_('dash_requests_waiting'), '=COUNTIF(' + rc('Status') + ',"Requested")'],
    [t_('dash_open_orders'), '=COUNTIF(' + oc('Status') + ',"Open")+COUNTIF(' + oc('Status') + ',"Partly allocated")'],
    [t_('dash_sales'), '=SUMIFS(' + lc('Amount') + ',' + lc('Type') + ',"Sale")'],
    [t_('dash_owed_members'), '=SUM(' + lc('Amount') + ')'],
    [t_('dash_owed_by_buyers'), '=' + owing],
    [t_('dash_overdue'), '=' + overdue]
  ];
  sh.getRange(4, 1, 1, 2).setValues([[t_('dash_key_figures'), '']]).setFontWeight('bold');
  sh.getRange(5, 1, kpis.length, 2).setValues(kpis);
  sh.getRange(5, 2, kpis.length, 1).setFontWeight('bold').setHorizontalAlignment('right');
  var top = 5 + kpis.length + 1;
  var head = ['dash_product', 'dash_kind', 'dash_sale_unit', 'dash_batches', 'dash_units', 'dash_ready30', 'dash_losses', 'dash_loss_rate',
              'dash_harvested30', 'dash_in_store', 'dash_open_qty', 'dash_shared', 'dash_to_share'].map(function (k) { return t_(k); });
  sh.getRange(top, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8f1e4');
  var prods = readTable_(TABS.PRODUCTS).map(function (p) { return String(p['Code']); });
  var look = function (A, h) { return '=IFERROR(INDEX(' + P + colLetter_(col_(TABS.PRODUCTS, h)) + ':' + colLetter_(col_(TABS.PRODUCTS, h)) +
    ',MATCH(' + A + ',' + P + 'A:A,0)),"")'; };
  var rows = prods.map(function (code, i) {
    var r = top + 1 + i, A = '$A' + r;
    var st = function (s) { return 'SUMIFS(' + oc('Quantity') + ',' + oc('Product') + ',' + A + ',' + oc('Status') + ',"' + s + '")'; };
    var sa = function (s) { return 'SUMIFS(' + oc('Allocated Qty') + ',' + oc('Product') + ',' + A + ',' + oc('Status') + ',"' + s + '")'; };
    return [code, look(A, 'Kind'), look(A, 'Sale Unit'),
      '=COUNTIFS(' + bc('Product') + ',' + A + ',' + bc('Status') + ',"Active")',
      '=SUMIFS(' + bc('Current Qty') + ',' + bc('Product') + ',' + A + ',' + bc('Status') + ',"Active")',
      '=SUMIFS(' + bc('Current Qty') + ',' + bc('Product') + ',' + A + ',' + bc('Status') + ',"Active",' + bc('Expected Ready') + ',"<="&(TODAY()+30))',
      '=SUMIFS(' + bc('Losses') + ',' + bc('Product') + ',' + A + ')',
      '=IFERROR(G' + r + '/SUMIFS(' + bc('Start Qty') + ',' + bc('Product') + ',' + A + '),0)',
      '=SUMIFS(' + hc('Output Qty') + ',' + hc('Product') + ',' + A + ',' + hc('Harvest Date') + ',">="&(TODAY()-30))',
      '=SUMIFS(' + bc('Output For Sale') + ',' + bc('Product') + ',' + A + ')-SUMIFS(' + bc('Output Sold') + ',' + bc('Product') + ',' + A + ')',
      '=' + st('Open') + '+' + st('Partly allocated') + '+' + st('Allocated'),
      '=' + sa('Partly allocated') + '+' + sa('Allocated'),
      '=K' + r + '-L' + r];
  });
  if (rows.length) {
    sh.getRange(top + 1, 1, rows.length, head.length).setValues(rows);
    sh.getRange(top + 1, 8, rows.length, 1).setNumberFormat('0.0%');
  }
  sh.getRange(top + rows.length + 2, 1).setValue(t_('dash_note')).setFontColor('#666');
  sh.setColumnWidth(1, 220);
  for (var c = 2; c <= head.length; c++) sh.setColumnWidth(c, 115);
  sh.setFrozenRows(0);
}

function colLetter_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

// ---- demo data (for training; everything has DEMO in it) ---------------------------------
function menuLoadDemo() { run_('demo', function () { alert_(loadDemo_()); }); }
function menuRemoveDemo() { run_('demo', function () { alert_(removeDemo_()); }); }

function loadDemo_() {
  if (findMember_('DEMO-1')) return t_('off_demo_already');
  var t = today_(), now = new Date();
  var m = function (id, name, pin, place, prods, cap, extra) {
    var o = { 'ID': id, 'Full Name': name, 'PIN': pin, 'Status': 'Active', 'Notes': 'DEMO', 'Credentials Sent': 'demo', 'Phone': '+000 000' + id.slice(-1),
      'Location': place, 'Products': prods, 'Capacity per Cycle': cap, 'Joined': t, 'Role': 'Member' };
    for (var k in (extra || {})) o[k] = extra[k];
    return objToRow_(TABS.MEMBERS, o);
  };
  appendRows_(TABS.MEMBERS, [
    m('DEMO-1', 'Amina Okello (demo)', '111111', 'Hill village', 'CHICKEN', 400, { 'Payment Method': 'M-Pesa', 'Payment Account': '+000 0001' }),
    m('DEMO-2', 'Joseph Mwangi (demo)', '222222', 'River village', 'CHICKEN,PIGS', 600, { 'Payment Method': 'Bank transfer', 'Payment Account': 'ACC 00012' }),
    m('DEMO-3', 'Grace Achieng (demo)', '333333', 'Lake village', 'CHICKEN,GOATS', 300, { 'Payment Method': 'Cash', 'Officer ID': 'DEMO-6' }),
    m('DEMO-4', 'Peter Kamau (demo)', '444444', 'Valley farms', 'CABBAGE', 2000, { 'Payment Method': 'M-Pesa', 'Payment Account': '+000 0004', 'Officer ID': 'DEMO-6' }),
    m('DEMO-5', 'Mercy Wanjiru (demo)', '555555', 'Forest edge', 'MUSHROOM,EGGS', 300, { 'Payment Method': 'MTN MoMo', 'Payment Account': '+000 0005', 'Language': 'Kiswahili' }),
    m('DEMO-6', 'Daniel Otieno (demo officer)', '666666', 'Cooperative office', '', 0, { 'Role': 'Officer' })
  ]);
  var b = function (id, mem, name, prod, startAgo, qty, cycle, extra) {
    var s = addDays_(t, -startAgo), o = extra || {};
    var row = {
      'Batch ID': id, 'Member ID': mem, 'Member Name': name, 'Product': prod, 'Start Date': s, 'Start Qty': qty,
      'Expected Ready': addDays_(s, cycle), 'Status': 'Active', 'Current Qty': qty, 'Total Feed (kg)': 0, 'Losses': 0,
      'Units Removed': 0, 'Output Harvested': 0, 'Output For Sale': 0, 'Output Sold': 0, 'Notes': 'DEMO', 'Created': now, 'Op ID': 'DEMO-' + id,
      'Recorded By': mem
    };
    for (var k in o) row[k] = o[k];
    return objToRow_(TABS.BATCHES, row);
  };
  appendRows_(TABS.BATCHES, [
    b('DEMO-B1', 'DEMO-1', 'Amina Okello (demo)', 'CHICKEN', 55, 300, 70),
    b('DEMO-B2', 'DEMO-2', 'Joseph Mwangi (demo)', 'CHICKEN', 60, 500, 70),
    b('DEMO-B3', 'DEMO-3', 'Grace Achieng (demo)', 'CHICKEN', 40, 200, 70),
    b('DEMO-B4', 'DEMO-2', 'Joseph Mwangi (demo)', 'PIGS', 120, 12, 180),
    b('DEMO-B5', 'DEMO-4', 'Peter Kamau (demo)', 'CABBAGE', 80, 1500, 90),
    b('DEMO-B6', 'DEMO-5', 'Mercy Wanjiru (demo)', 'MUSHROOM', 30, 200, 90, { 'Output Harvested': 46, 'Output For Sale': 46 })
  ]);
  var mb = readTable_(TABS.BATCHES).filter(function (x) { return x['Batch ID'] === 'DEMO-B6'; })[0];
  appendRows_(TABS.HARVESTS, [
    harvestRow_('DEMO-H1', addDays_(t, -2), mb, 0, 22, 'kg', 'Premium', true, 'DEMO picking', 'DEMO-H1'),
    harvestRow_('DEMO-H2', addDays_(t, -1), mb, 0, 24, 'kg', 'Premium', true, 'DEMO picking', 'DEMO-H2')
  ]);
  appendRows_(TABS.BUYERS, [['DEMO-BUY', 'Fresh Market Ltd (demo)', 'Purchasing office', '', '', 'Town centre', 'DEMO', 30, '']]);
  var ord = function (id, prod, qty, unit, price, inDays) {
    return objToRow_(TABS.ORDERS, { 'Order ID': id, 'Order Date': t, 'Buyer ID': 'DEMO-BUY', 'Buyer Name': 'Fresh Market Ltd (demo)', 'Product': prod,
      'Quantity': qty, 'Sale Unit': unit, 'Price per Unit': price, 'Order Value': qty * price, 'Delivery Date': addDays_(t, inDays), 'Status': 'Open',
      'Allocated Qty': 0, 'Notes': 'DEMO', 'Amount Paid': 0, 'Balance Due': qty * price });
  };
  appendRows_(TABS.ORDERS, [ord('DEMO-ORD1', 'CHICKEN', 1500, 'kg', 6.5, 21), ord('DEMO-ORD2', 'MUSHROOM', 30, 'kg', 4, 2), ord('DEMO-ORD3', 'CABBAGE', 800, 'head', 0.4, 14)]);
  buildDashboard_();
  return t_('off_demo_loaded');
}

function removeDemo_() {
  var removed = 0;
  var isDemo = function (v) { return /^DEMO/i.test(String(v)); };
  [[TABS.MEMBERS, 'ID'], [TABS.BATCHES, 'Member ID'], [TABS.RECORDS, 'Member ID'], [TABS.REQUESTS, 'Member ID'], [TABS.HARVESTS, 'Member ID'],
   [TABS.BUYERS, 'Buyer ID'], [TABS.ORDERS, 'Buyer ID'], [TABS.ALLOCATIONS, 'Member ID'], [TABS.LEDGER, 'Member ID'], [TABS.DEVICES, 'Member ID'],
   [TABS.PAYMENTS, 'Buyer ID'], [TABS.PAYLIST, 'Member ID']]
    .forEach(function (pair) {
      var tab = pair[0], sh = sheet_(tab);
      var rows = readTable_(tab).filter(function (o) { return isDemo(o[pair[1]]); }).map(function (o) { return o._row; }).sort(function (a, b) { return b - a; });
      // Sheets refuses to delete every row below a frozen header, so keep spare rows first.
      if (rows.length && sh.getMaxRows() - rows.length < 2) sh.insertRowsAfter(sh.getMaxRows(), rows.length);
      rows.forEach(function (r) { sh.deleteRow(r); removed++; });
    });
  return t_('off_demo_removed', { n: removed });
}
