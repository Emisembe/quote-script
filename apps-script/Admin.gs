/**
 * Cooperative Manager: the office side, used from the Google Sheet menu.
 */

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Cooperative')
    .addItem('Set up / repair sheets', 'menuSetup')
    .addSeparator()
    .addSubMenu(ui.createMenu('Members')
      .addItem('Create IDs and PINs for new members', 'menuCompleteMembers')
      .addItem('Email login PINs (not yet sent)', 'menuSendCredentials')
      .addItem('Reset PIN of selected member', 'menuResetPin')
      .addItem('Log out all phones of selected member', 'menuRevokeDevices'))
    .addSubMenu(ui.createMenu('Input requests')
      .addItem('Approve selected', 'menuApproveRequests')
      .addItem('Mark selected as delivered (charge member)', 'menuDeliverRequests')
      .addItem('Reject selected', 'menuRejectRequests'))
    .addSubMenu(ui.createMenu('Orders')
      .addItem('Create IDs for new orders and buyers', 'menuCompleteOrders')
      .addItem('Share selected order among farmers', 'menuAllocateOrder')
      .addItem('Cancel open shares of selected order', 'menuCancelAllocations')
      .addItem('Mark selected order delivered (pay farmers)', 'menuDeliverOrder')
      .addItem('Mark selected order paid by buyer', 'menuOrderPaid')
      .addItem('Make invoice PDF for selected order', 'menuInvoice'))
    .addSubMenu(ui.createMenu('Money')
      .addItem('Record payout to selected member', 'menuPayout')
      .addItem('Record other entry for selected member (fee, share capital, bonus, loan...)', 'menuOtherEntry')
      .addItem('Make statement PDF for selected member', 'menuStatement'))
    .addSeparator()
    .addItem('Recalculate batch totals', 'menuRecalcBatches')
    .addItem('Rebuild dashboard', 'menuDashboard')
    .addSeparator()
    .addSubMenu(ui.createMenu('Demo data')
      .addItem('Load demo data (for training)', 'menuLoadDemo')
      .addItem('Remove demo data', 'menuRemoveDemo'))
    .addToUi();
}

function ui_() { return SpreadsheetApp.getUi(); }
function alert_(msg) { ui_().alert('Cooperative', msg, ui_().ButtonSet.OK); }
function run_(fn) {
  try { fn(); } catch (e) { alert_('Not done: ' + (e && e.message ? e.message : e)); }
}

/** Rows of the given tab that are selected (header excluded). */
function selectedRows_(tab) {
  var sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== tab.name) throw new Error('Open the "' + tab.name + '" tab and select the row(s) first.');
  var rows = [];
  sh.getActiveRangeList().getRanges().forEach(function (r) {
    for (var i = r.getRow(); i < r.getRow() + r.getNumRows(); i++) if (i > 1 && rows.indexOf(i) === -1) rows.push(i);
  });
  if (!rows.length) throw new Error('Select at least one row below the header.');
  return rows;
}
function selectedObjects_(tab) {
  var rows = selectedRows_(tab);
  return readTable_(tab).filter(function (o) { return rows.indexOf(o._row) !== -1; });
}

// ---- setup ------------------------------------------------------------------------
function menuSetup() { run_(function () { var r = setupSheets_(); alert_(r); }); }

function setupSheets_() {
  var ss = ss_(), notes = [];
  TAB_ORDER.forEach(function (key, idx) {
    var tab = TABS[key], sh = ss.getSheetByName(tab.name);
    if (!sh) { sh = ss.insertSheet(tab.name, Math.min(idx, ss.getSheets().length)); notes.push('Created ' + tab.name); }
    if (!tab.headers.length) return;
    var w = tab.headers.length;
    var have = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, Math.max(w, sh.getLastColumn())).getValues()[0] : [];
    var mismatch = [];
    tab.headers.forEach(function (h, i) { if (have[i] && have[i] !== h) mismatch.push('column ' + (i + 1) + ' is "' + have[i] + '", expected "' + h + '"'); });
    if (mismatch.length) { notes.push('WARNING ' + tab.name + ': ' + mismatch.join('; ')); return; }
    sh.getRange(1, 1, 1, w).setValues([tab.headers]).setFontWeight('bold').setBackground('#e8f1e4').setFontColor('#1b3d1a');
    sh.setFrozenRows(1);
    textFormat_(tab, sh, 2, Math.max(1, sh.getMaxRows() - 1));
  });
  // Starter data only into empty tabs.
  addMissingSettings_(notes);
  seedIfEmpty_(TABS.PRODUCTS, DEFAULT_PRODUCTS, notes);
  seedIfEmpty_(TABS.FIELDS, DEFAULT_FIELDS, notes);
  seedIfEmpty_(TABS.INPUTS, DEFAULT_INPUTS, notes);
  syncTextsTab_(notes);
  addValidation_();
  var pin = sheet_(TABS.MEMBERS).getRange(1, col_(TABS.MEMBERS, 'PIN'));
  pin.setNote('Made automatically. Keep this Sheet private: never share it with members.');
  try { sheet_(TABS.DEVICES).hideSheet(); } catch (e) { /* already hidden */ }
  buildDashboard_();
  var sheetTz = ss.getSpreadsheetTimeZone(), scriptTz = Session.getScriptTimeZone();
  if (sheetTz !== scriptTz) notes.push('WARNING: the Sheet time zone (' + sheetTz + ') differs from the script time zone (' + scriptTz +
    '). Dates can shift by a day. Set both to your country: File > Settings in the Sheet, and Project Settings in Apps Script.');
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && sheet1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sheet1);
  return 'Setup finished.\n\n' + (notes.length ? notes.join('\n') : 'All tabs were already in place.');
}

/** New setting keys from an updated version are added; existing values are never changed. */
function addMissingSettings_(notes) {
  var have = {};
  readTable_(TABS.SETTINGS).forEach(function (r) { have[String(r.Key).trim()] = true; });
  var add = DEFAULT_SETTINGS.filter(function (r) { return !have[r[0]]; });
  if (add.length) { appendRows_(TABS.SETTINGS, add); notes.push('Added settings: ' + add.map(function (r) { return r[0]; }).join(', ')); }
  SETTINGS_CACHE_ = null;
}

/** Adds every app text key to the App Texts tab. English is refreshed; "Your Text" is never touched. */
function syncTextsTab_(notes) {
  var sh = sheet_(TABS.TEXTS), have = {}, n = sh.getLastRow() - 1;
  var data = n > 0 ? sh.getRange(2, 1, n, 3).getValues() : [];
  data.forEach(function (r, i) { if (r[0]) have[String(r[0]).trim()] = i; });
  var changed = false, add = [];
  Object.keys(DEFAULT_APP_TEXTS).forEach(function (k) {
    if (have[k] === undefined) add.push([k, DEFAULT_APP_TEXTS[k], '']);
    else if (data[have[k]][1] !== DEFAULT_APP_TEXTS[k]) { data[have[k]][1] = DEFAULT_APP_TEXTS[k]; changed = true; }
  });
  if (changed) sh.getRange(2, 2, n, 1).setValues(data.map(function (r) { return [r[1]]; }));
  if (add.length) { appendRows_(TABS.TEXTS, add); notes.push('Added ' + add.length + ' app text(s) to ' + TABS.TEXTS.name); }
  sh.getRange(1, 3).setNote('Type your own wording or translation here. Leave empty to use the English. ' +
    'Keep words in {braces} as they are: the app fills them in. Phones update at their next sync.');
  TEXTS_CACHE_ = null;
}

function seedIfEmpty_(tab, rows, notes) {
  if (sheet_(tab).getLastRow() > 1) return;
  appendRows_(tab, rows);
  notes.push('Added starter rows to ' + tab.name);
}

function addValidation_() {
  var dv = function (tab, header, list) {
    var sh = sheet_(tab), rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build();
    sh.getRange(2, col_(tab, header), Math.max(1, sh.getMaxRows() - 1), 1).setDataValidation(rule);
  };
  dv(TABS.MEMBERS, 'Status', STATUS.MEMBER);
  dv(TABS.BATCHES, 'Status', STATUS.BATCH);
  dv(TABS.REQUESTS, 'Status', STATUS.REQUEST);
  dv(TABS.ORDERS, 'Status', STATUS.ORDER);
  dv(TABS.PRODUCTS, 'Kind', KINDS);
  dv(TABS.HARVESTS, 'For Sale', ['Yes', 'No']);
  dv(TABS.ALLOCATIONS, 'Status', STATUS.ALLOCATION);
  dv(TABS.FIELDS, 'Type', ['number', 'select', 'text']);
}

// ---- members ------------------------------------------------------------------------
function menuCompleteMembers() {
  run_(function () {
    var r = completeNewMembers_();
    alert_(r.created + ' new member(s) got an ID and PIN.' + (r.problems.length ? '\n\nNot done:\n' + r.problems.join('\n') : '') +
      '\n\nNext: Cooperative > Members > Email login PINs. Members without email: read their PIN to them in person.');
  });
}
function menuSendCredentials() {
  run_(function () {
    if (!getSetting_('App URL', '')) throw new Error('Fill in "App URL" in the Settings tab first, so the email has the link to the app.');
    var r = sendCredentials_();
    alert_('Emails sent: ' + r.sent + '\nFailed: ' + r.failed + '\nStill to send (quota or time): ' + r.left +
      '\nMembers without email: ' + r.noEmail + (r.left ? '\n\nRun this again to send the rest.' : ''));
  });
}
function menuResetPin() {
  run_(function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    var ok = ui_().alert('Reset PIN', 'Give ' + m['Full Name'] + ' a new PIN? The old PIN and all their logged-in phones stop working.', ui_().ButtonSet.YES_NO);
    if (ok !== ui_().Button.YES) return;
    var pin = resetPin_(m['ID']);
    alert_('New PIN for ' + m['Full Name'] + ': ' + pin + '\n\nIt will be emailed with the next "Email login PINs", or tell them in person.');
  });
}
function menuRevokeDevices() {
  run_(function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    alert_(revokeTokens_(m['ID']) + ' phone(s) logged out for ' + m['Full Name'] + '.');
  });
}

// ---- input requests -----------------------------------------------------------------
function menuApproveRequests() { run_(function () { alert_(withLock_(function () { return setRequestStatus_(selectedRows_(TABS.REQUESTS), 'Approved'); })); }); }
function menuRejectRequests() { run_(function () { alert_(withLock_(function () { return setRequestStatus_(selectedRows_(TABS.REQUESTS), 'Rejected'); })); }); }
function menuDeliverRequests() { run_(function () { alert_(withLock_(function () { return setRequestStatus_(selectedRows_(TABS.REQUESTS), 'Delivered'); })); }); }

/** Office actions that write money or shared rows run one at a time (two staff, or a phone syncing). */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Another change is in progress. Please try again in a moment.');
  try { return fn(); } finally { lock.releaseLock(); }
}

/** Delivered requests are charged to the member's account (negative ledger entry). */
function setRequestStatus_(rows, status) {
  var all = readTable_(TABS.REQUESTS), done = 0, skipped = [], ledger = [], now = new Date();
  all.filter(function (r) { return rows.indexOf(r._row) !== -1; }).forEach(function (r) {
    var cur = r['Status'];
    if (cur === 'Delivered' || cur === 'Rejected') { skipped.push(r['Request ID'] + ' is already ' + cur); return; }
    if (status === 'Approved' && cur === 'Approved') return;
    r['Status'] = status; r['Status Date'] = now;
    writeRow_(TABS.REQUESTS, r);
    if (status === 'Delivered') {
      ledger.push([now, r['Member ID'], r['Member Name'], 'Input charge', r['Request ID'], -round_(num_(r['Total']), 2),
        r['Qty'] + ' ' + r['Unit'] + ' ' + r['Input Name']]);
    }
    done++;
  });
  appendRows_(TABS.LEDGER, ledger);
  return done + ' request(s) set to ' + status + '.' + (ledger.length ? '\n' + ledger.length + ' charge(s) added to the Ledger.' : '') +
    (skipped.length ? '\n\nSkipped:\n' + skipped.join('\n') : '');
}

// ---- orders -----------------------------------------------------------------------------
function menuCompleteOrders() { run_(function () { alert_(completeOrders_()); }); }

/** Gives IDs to new buyers and orders, fills product sale unit, value and status. */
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
      if (!prod) { problems.push('Row ' + (i + 2) + ': unknown product "' + r[C('Product')] + '"'); return; }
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
      r[C('Order Value')] = round_(num_(r[C('Quantity')]) * num_(r[C('Price per Unit')]), 2);
    });
    osh.getRange(2, 1, on, 1).setNumberFormat('@');
    osh.getRange(2, 1, on, TABS.ORDERS.headers.length).setValues(data);
  }
  return no + ' new order(s) and ' + nb + ' new buyer(s) got an ID.' + (problems.length ? '\n\n' + problems.join('\n') : '');
}

function findOrder_(orderId) {
  var o = readTable_(TABS.ORDERS).filter(function (x) { return String(x['Order ID']) === String(orderId); })[0];
  if (!o) throw new Error('Order not found: ' + orderId);
  return o;
}

/** Recomputes Allocated Qty and Status of one order from its allocations. */
function refreshOrderAllocation_(orderId) {
  var o = findOrder_(orderId);
  if (o['Status'] === 'Delivered' || o['Status'] === 'Paid' || o['Status'] === 'Cancelled') return o;
  var sum = readTable_(TABS.ALLOCATIONS).filter(function (a) { return String(a['Order ID']) === String(orderId) && openAllocation_(a); })
    .reduce(function (s, a) { return s + num_(a['Qty']); }, 0);
  o['Allocated Qty'] = round_(sum, 2);
  o['Status'] = sum <= 0 ? 'Open' : (sum + 1e-9 >= num_(o['Quantity']) ? 'Allocated' : 'Partly allocated');
  writeRow_(TABS.ORDERS, o);
  return o;
}

function menuAllocateOrder() {
  run_(function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    if (!o) throw new Error('Select an order row.');
    var r = allocateOrder_(o['Order ID']);
    alert_(r.message);
  });
}

/**
 * Shares an order fairly among the farmers who can supply it in time.
 * Produce already harvested and in the cooperative store is used first (so it
 * is sold before it spoils), then Stock still on farms that is ready in time.
 * Within each, every farmer gets a share in proportion to what they have
 * available, so a big farm gets more and a small farm still gets its part.
 */
function allocateOrder_(orderId) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Another change is in progress. Please try again.');
  try {
    var o = findOrder_(orderId);
    if (['Open', 'Partly allocated'].indexOf(o['Status']) === -1) throw new Error('Order ' + orderId + ' is ' + o['Status'] + '; only Open or Partly allocated orders can be shared.');
    var prod = findProduct_(catalog_().products, o['Product']);
    if (!prod) throw new Error('Unknown or inactive product ' + o['Product']);
    var unit = String(o['Sale Unit'] || prod.saleUnit).trim();
    if (unit.toLowerCase() !== prod.saleUnit.toLowerCase())
      throw new Error('Order ' + orderId + ' is in "' + unit + '" but ' + prod.name + ' is sold in "' + prod.saleUnit + '". Correct the Sale Unit of the order (or of the product) first.');
    var allocs = readTable_(TABS.ALLOCATIONS);
    var already = allocs.filter(function (a) { return String(a['Order ID']) === String(orderId) && openAllocation_(a); })
      .reduce(function (s, a) { return s + num_(a['Qty']); }, 0);
    var need = Math.floor(num_(o['Quantity']) - already + 1e-9);
    if (need <= 0) return { message: 'Order ' + orderId + ' is already fully shared.', created: 0 };

    var due = toDate_(o['Delivery Date']) || addDays_(today_(), 30);
    var skip = {};   // a farmer who said no to this order is not asked again for the same source
    allocs.forEach(function (a) { if (String(a['Order ID']) === String(orderId) && a['Status'] === 'Declined') skip[a['Batch ID'] + '|' + sourceOf_(a)] = true; });
    var supply = supplyFor_(prod, due, { allocs: allocs, skip: skip });
    var stored = supply.filter(function (c) { return c.source === 'Harvested'; });
    var live = supply.filter(function (c) { return c.source === 'Live'; });
    var fromStore = shareOut_(stored, need);
    var fromFarms = shareOut_(live, need - fromStore);
    var target = fromStore + fromFarms;
    var window = num_(getSetting_('Ready Window Days', 7));
    if (!target) return { message: 'No farmer has ' + prod.name + ' in store or ready by ' + fmtDate_(due) +
      (prod.kind === 'Stock' ? ' (plus ' + window + ' days)' : '') + '. Nothing was shared.', created: 0 };
    var now = new Date(), price = num_(o['Price per Unit']), rows = [];
    stored.concat(live).filter(function (c) { return c.give > 0; }).forEach(function (c) {
      var est = c.source === 'Live' ? Math.min(Math.ceil(c.give / c.factor - 1e-9), c.units) : '';
      rows.push([newId_('ALC'), o['Order ID'], c.b['Member ID'], c.b['Member Name'], c.b['Batch ID'], prod.code, c.source, c.give, prod.saleUnit,
        est, price, round_(c.give * price, 2), 'Proposed', now, due]);
    });
    appendRows_(TABS.ALLOCATIONS, rows);
    refreshOrderAllocation_(orderId);
    var short = need - target;
    return {
      created: rows.length, shortfall: short, fromStore: fromStore, fromFarms: fromFarms,
      message: 'Order ' + orderId + ': ' + target + ' ' + prod.saleUnit + ' shared among ' + rows.length + ' share(s)' +
        (fromStore ? ' (' + fromStore + ' from produce in store, ' + fromFarms + ' from farms)' : '') + '.' +
        (short > 0 ? '\n\nShort by ' + short + ' ' + prod.saleUnit + '. Not enough ' + prod.name + ' is available in time.' : '') +
        '\n\nFarmers see their share in the app and can confirm or decline it.'
    };
  } finally { lock.releaseLock(); }
}

function menuCancelAllocations() {
  run_(function () {
    var o = selectedObjects_(TABS.ORDERS)[0], n = 0;
    readTable_(TABS.ALLOCATIONS).forEach(function (a) {
      if (String(a['Order ID']) === String(o['Order ID']) && openAllocation_(a)) { setCell_(TABS.ALLOCATIONS, a._row, 'Status', 'Cancelled'); n++; }
    });
    refreshOrderAllocation_(o['Order ID']);
    alert_(n + ' open share(s) cancelled for order ' + o['Order ID'] + '.');
  });
}

function menuDeliverOrder() {
  run_(function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    var ok = ui_().alert('Deliver order', 'Mark order ' + o['Order ID'] + ' as delivered?\n\nCheck the Qty in the Allocations tab first: ' +
      'farmers are paid for the Qty written there. Shares still "Proposed" are treated as delivered too.', ui_().ButtonSet.YES_NO);
    if (ok !== ui_().Button.YES) return;
    alert_(deliverOrder_(o['Order ID']));
  });
}

/**
 * Delivery: every open share becomes Delivered and the farmer's account is
 * credited (sale minus cooperative commission). A share from the farm writes a
 * harvest row so the batch count goes down; a share from the store only adds
 * to what was sold.
 */
function deliverOrder_(orderId) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Another change is in progress. Please try again.');
  try {
    var o = findOrder_(orderId);
    if (o['Status'] === 'Delivered' || o['Status'] === 'Paid') throw new Error('Order ' + orderId + ' is already ' + o['Status'] + '.');
    var pct = num_(getSetting_('Commission %', 0)), now = new Date(), ledger = [], harvests = [], qty = 0, value = 0;
    var batches = readTable_(TABS.BATCHES), shares = 0, price = num_(o['Price per Unit']), touched = {};
    var products = catalog_().products;
    readTable_(TABS.ALLOCATIONS).forEach(function (a) {
      if (String(a['Order ID']) !== String(orderId) || !openAllocation_(a)) return;
      var b = batches.filter(function (x) { return String(x['Batch ID']) === String(a['Batch ID']); })[0];
      var prod = findProduct_(products, a['Product']) || { kind: 'Stock', perUnit: 1, saleUnit: a['Sale Unit'] };
      var q = num_(a['Qty']);
      // The office may have corrected the Qty or the order price since the order was shared.
      a['Price per Unit'] = price;
      a['Value'] = round_(q * price, 2);
      if (sourceOf_(a) === 'Live' && b) {
        var units = Math.min(Math.ceil(q / saleFactor_(prod, b) - 1e-9), num_(b['Current Qty']));
        a['Est. Units'] = units;
        harvests.push(harvestRow_(newId_('HAR'), today_(), b, units, q, a['Sale Unit'], '', true, 'Delivered for order ' + orderId, 'ORDER-' + a['Allocation ID']));
        addHarvestToBatch_(b, units, q, true);
        if (num_(b['Current Qty']) === 0 && b['Status'] === 'Active') b['Status'] = 'Harvested';
      }
      if (b) { b['Output Sold'] = round_(num_(b['Output Sold']) + q, 2); touched[b['Batch ID']] = b; }
      a['Status'] = 'Delivered';
      writeRow_(TABS.ALLOCATIONS, a);
      shares++; qty += q; value += a['Value'];
      ledger.push([now, a['Member ID'], a['Member Name'], 'Sale', orderId, a['Value'],
        q + ' ' + a['Sale Unit'] + ' ' + a['Product'] + ' (batch ' + a['Batch ID'] + (sourceOf_(a) === 'Harvested' ? ', from store' : '') + ')']);
      if (pct) ledger.push([now, a['Member ID'], a['Member Name'], 'Commission', orderId, -round_(a['Value'] * pct / 100, 2), pct + '% cooperative commission']);
    });
    if (!shares) throw new Error('Order ' + orderId + ' has no open shares. Share it among farmers first.');
    Object.keys(touched).forEach(function (id) { writeRow_(TABS.BATCHES, touched[id]); });
    appendRows_(TABS.LEDGER, ledger);
    appendRows_(TABS.HARVESTS, harvests);
    o['Status'] = 'Delivered';
    o['Allocated Qty'] = round_(qty, 2);
    o['Notes'] = plainText_(o['Notes'] + (o['Notes'] ? ' | ' : '') + 'Delivered ' + fmtDate_(now) + ': ' + qty + ' ' + o['Sale Unit']);
    writeRow_(TABS.ORDERS, o);
    return 'Order ' + orderId + ' delivered: ' + qty + ' ' + o['Sale Unit'] + ' from ' + shares + ' share(s), worth ' + money_(value) +
      '.\nFarmers were credited' + (pct ? ' (minus ' + pct + '% commission)' : '') + '.';
  } finally { lock.releaseLock(); }
}

function menuOrderPaid() {
  run_(function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    if (o['Status'] !== 'Delivered') throw new Error('Only a Delivered order can be marked paid.');
    o['Status'] = 'Paid'; o['Notes'] = plainText_(o['Notes'] + ' | Paid ' + fmtDate_(new Date()));
    writeRow_(TABS.ORDERS, o);
    alert_('Order ' + o['Order ID'] + ' marked as paid.');
  });
}

// ---- documents (PDF) -----------------------------------------------------------------
function docsFolder_() {
  var id = getSetting_('Documents Folder ID', '');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* make a new one */ } }
  var f = DriveApp.createFolder(getSetting_('Cooperative Name', 'Cooperative') + ' - Documents');
  setSetting_('Documents Folder ID', f.getId());
  return f;
}

function pdfFromHtml_(html, name) {
  var blob = Utilities.newBlob(html, 'text/html', name + '.html').getAs('application/pdf').setName(name + '.pdf');
  return docsFolder_().createFile(blob);
}

function docShell_(title, body) {
  var coop = getSetting_('Cooperative Name', 'Cooperative');
  return '<html><body style="font-family:Arial,sans-serif;font-size:12px;color:#222;margin:30px">' +
    '<div style="border-bottom:3px solid #2e7d32;padding-bottom:8px;margin-bottom:18px">' +
    '<div style="font-size:20px;font-weight:bold;color:#1b5e20">' + escHtml_(coop) + '</div>' +
    '<div style="font-size:15px;margin-top:4px">' + escHtml_(title) + '</div></div>' + body +
    '<p style="margin-top:30px;color:#777;font-size:10px">Made on ' + fmtDate_(new Date()) + ' by the cooperative system.</p></body></html>';
}

function table_(head, rows) {
  var th = head.map(function (h) { return '<th style="text-align:left;border-bottom:1px solid #999;padding:5px">' + escHtml_(h) + '</th>'; }).join('');
  var tr = rows.map(function (r) {
    return '<tr>' + r.map(function (c) { return '<td style="border-bottom:1px solid #eee;padding:5px">' + escHtml_(c) + '</td>'; }).join('') + '</tr>';
  }).join('');
  return '<table style="border-collapse:collapse;width:100%">' + '<tr>' + th + '</tr>' + tr + '</table>';
}

function menuInvoice() {
  run_(function () {
    var o = selectedObjects_(TABS.ORDERS)[0];
    var f = makeInvoice_(o['Order ID']);
    alert_('Invoice saved in Google Drive:\n' + f.getName() + '\n\nThe link is in the "Invoice Link" column.');
  });
}

function makeInvoice_(orderId) {
  var o = findOrder_(orderId);
  var buyer = readTable_(TABS.BUYERS).filter(function (b) { return String(b['Buyer ID']) === String(o['Buyer ID']); })[0] || {};
  var shares = readTable_(TABS.ALLOCATIONS).filter(function (a) { return String(a['Order ID']) === String(orderId) && a['Status'] !== 'Cancelled' && a['Status'] !== 'Declined'; });
  var members = {};
  getMembers_().forEach(function (m) { members[m.id] = m; });
  var qty = o['Status'] === 'Delivered' || o['Status'] === 'Paid' ? num_(o['Allocated Qty']) : num_(o['Quantity']);
  var total = round_(qty * num_(o['Price per Unit']), 2);
  var body = '<table style="width:100%;margin-bottom:16px"><tr><td style="vertical-align:top"><b>Bill to</b><br>' +
    escHtml_(buyer['Name'] || o['Buyer Name']) + '<br>' + escHtml_(buyer['Contact Person'] || '') + '<br>' + escHtml_(buyer['Address'] || '') +
    '</td><td style="vertical-align:top;text-align:right">Invoice no. <b>INV-' + escHtml_(orderId) + '</b><br>Order date: ' + fmtDate_(o['Order Date']) +
    '<br>Delivery date: ' + fmtDate_(o['Delivery Date']) + '<br>Status: ' + escHtml_(o['Status']) + '</td></tr></table>' +
    table_(['Product', 'Quantity', 'Price per ' + o['Sale Unit'], 'Amount'],
      [[o['Product'], qty + ' ' + o['Sale Unit'], money_(o['Price per Unit']), money_(total)]]) +
    '<p style="text-align:right;font-size:15px"><b>Total: ' + money_(total) + '</b></p>' +
    '<h3 style="margin-top:24px;font-size:13px">Traceability: where this order comes from</h3>' +
    table_(['Batch', 'Farm (member)', 'Location', 'From', 'Qty'], shares.map(function (a) {
      var m = members[a['Member ID']] || {};
      return [a['Batch ID'], a['Member Name'], m.location || '', sourceOf_(a) === 'Harvested' ? 'Harvested produce' : 'Farm', a['Qty'] + ' ' + a['Sale Unit']];
    }));
  var f = pdfFromHtml_(docShell_('Invoice', body), 'Invoice ' + orderId);
  setCell_(TABS.ORDERS, o._row, 'Invoice Link', f.getUrl());
  return f;
}

// ---- money --------------------------------------------------------------------------------
function memberBalance_(memberId) {
  return round_(readTable_(TABS.LEDGER).filter(function (l) { return String(l['Member ID']) === String(memberId); })
    .reduce(function (s, l) { return s + num_(l['Amount']); }, 0), 2);
}

function menuPayout() {
  run_(function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    var bal = memberBalance_(m['ID']);
    var r = ui_().prompt('Payout to ' + m['Full Name'], 'Balance owed to the member: ' + money_(bal) + '\n\nAmount paid out now:', ui_().ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui_().Button.OK) return;
    var amt = num_(r.getResponseText());
    if (amt <= 0) throw new Error('Enter an amount above zero.');
    withLock_(function () { recordPayout_(m['ID'], amt, 'Paid by office'); });
    alert_('Payout of ' + money_(amt) + ' recorded. New balance: ' + money_(memberBalance_(m['ID'])));
  });
}

function recordPayout_(memberId, amount, note) {
  var m = findMember_(memberId);
  if (!m) throw new Error('Member not found: ' + memberId);
  appendRows_(TABS.LEDGER, [[new Date(), m.id, m.name, 'Payout', newId_('PAY'), -round_(amount, 2), plainText_(note)]]);
}

var LEDGER_SYSTEM_TYPES = ['Sale', 'Commission', 'Input charge', 'Payout'];

function menuOtherEntry() {
  run_(function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    var r1 = ui_().prompt('Other entry for ' + m['Full Name'],
      'What kind of entry? For example: Share capital, Membership fee, Bonus, Loan, Loan repayment, Transport, Adjustment.', ui_().ButtonSet.OK_CANCEL);
    if (r1.getSelectedButton() !== ui_().Button.OK) return;
    var r2 = ui_().prompt('Amount',
      'Positive = adds to what the cooperative owes the member (bonus, refund, loan repayment received).\n' +
      'Negative = the member owes more (membership fee, share capital, a loan or cash advance given).\n\nAmount:', ui_().ButtonSet.OK_CANCEL);
    if (r2.getSelectedButton() !== ui_().Button.OK) return;
    var r3 = ui_().prompt('Note (optional)', 'Details shown on the statement:', ui_().ButtonSet.OK_CANCEL);
    var note = r3.getSelectedButton() === ui_().Button.OK ? r3.getResponseText() : '';
    var amt = num_(String(r2.getResponseText()).replace(/\s/g, ''));
    withLock_(function () { recordLedgerEntry_(m['ID'], r1.getResponseText(), amt, note); });
    alert_('Entry of ' + money_(amt) + ' recorded. New balance: ' + money_(memberBalance_(m['ID'])));
  });
}

/** Any other money movement: share capital, fees, bonus, loans, transport, adjustments. */
function recordLedgerEntry_(memberId, type, amount, note) {
  var m = findMember_(memberId);
  if (!m) throw new Error('Member not found: ' + memberId);
  type = plainText_(type).slice(0, 40);
  if (!type) throw new Error('Enter what kind of entry this is.');
  if (LEDGER_SYSTEM_TYPES.some(function (t) { return t.toLowerCase() === type.toLowerCase(); }))
    throw new Error('"' + type + '" entries are made by the system. Use another name, e.g. Adjustment.');
  amount = round_(num_(amount), decimals_());
  if (!amount) throw new Error('Enter an amount other than zero.');
  var ref = newId_('ENT');
  appendRows_(TABS.LEDGER, [[new Date(), m.id, m.name, type, ref, amount, plainText_(note).slice(0, 300)]]);
  return ref;
}

function menuStatement() {
  run_(function () {
    var m = selectedObjects_(TABS.MEMBERS)[0];
    var f = makeStatement_(m['ID']);
    var email = String(m['Email'] || '').trim();
    var msg = 'Statement saved in Google Drive: ' + f.getName();
    if (email && ui_().alert('Send statement', 'Email the statement to ' + email + '?', ui_().ButtonSet.YES_NO) === ui_().Button.YES) {
      MailApp.sendEmail({ to: email, subject: getSetting_('Cooperative Name', 'Cooperative') + ': your account statement',
        body: 'Hello ' + m['Full Name'] + ',\n\nYour account statement is attached.\n', attachments: [f.getAs('application/pdf')] });
      msg += '\nEmailed to ' + email + '.';
    }
    alert_(msg);
  });
}

function makeStatement_(memberId) {
  var m = findMember_(memberId);
  var rows = readTable_(TABS.LEDGER).filter(function (l) { return String(l['Member ID']) === String(m.id); });
  var run = 0;
  var lines = rows.map(function (l) { run += num_(l['Amount']); return [fmtDate_(l['Date']), l['Type'], l['Reference'], l['Notes'], money_(l['Amount']), money_(run)]; });
  var body = '<p><b>' + escHtml_(m.name) + '</b> (' + escHtml_(m.id) + ')<br>' + escHtml_(m.location) + '</p>' +
    table_(['Date', 'Type', 'Reference', 'Details', 'Amount', 'Balance'], lines) +
    '<p style="text-align:right;font-size:15px"><b>Balance: ' + money_(run) + '</b><br><span style="font-size:11px;color:#666">' +
    (run >= 0 ? 'The cooperative owes you this amount.' : 'You owe the cooperative this amount.') + '</span></p>';
  return pdfFromHtml_(docShell_('Member account statement', body), 'Statement ' + m.name + ' ' + fmtDate_(new Date()));
}

// ---- totals and dashboard --------------------------------------------------------------
function menuRecalcBatches() { run_(function () { alert_(recalcAllBatches_()); }); }

/** Rebuilds the batch totals from the Daily Records, Harvests and Allocations tabs (use after manual edits). */
function recalcAllBatches_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Another change is in progress.');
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
    var sh = sheet_(TABS.BATCHES), n = sh.getLastRow() - 1, w = TABS.BATCHES.headers.length;
    if (n < 1) return 'No batches yet.';
    var data = sh.getRange(2, 1, n, w).getValues(), C = function (h) { return col_(TABS.BATCHES, h) - 1; };
    data.forEach(function (r) {
      if (!r[0]) return;
      var t = get(r[0]);
      r[C('Losses')] = t.loss; r[C('Total Feed (kg)')] = round_(t.feed, 2); r[C('Units Removed')] = t.removed;
      r[C('Output Harvested')] = round_(t.out, 2); r[C('Output For Sale')] = round_(t.forSale, 2); r[C('Output Sold')] = round_(t.sold, 2);
      r[C('Latest Avg Weight (kg)')] = t.w || ''; r[C('Weight Date')] = t.wd || '';
      r[C('Current Qty')] = Math.max(0, num_(r[C('Start Qty')]) - t.loss - t.removed);
    });
    sh.getRange(2, 1, n, w).setValues(data);
    return n + ' batch(es) recalculated from the Daily Records, Harvests and Allocations tabs.';
  } finally { lock.releaseLock(); }
}

function menuDashboard() { run_(function () { buildDashboard_(); alert_('Dashboard rebuilt.'); }); }

/** Dashboard of live formulas: it updates by itself as data comes in. */
function buildDashboard_() {
  var sh = sheet_(TABS.DASHBOARD);
  sh.clear();
  var q = function (tab) { return "'" + tab.name + "'!"; };
  var colRef = function (tab) { return function (h) { var l = colLetter_(col_(tab, h)); return q(tab) + l + ':' + l; }; };
  var bc = colRef(TABS.BATCHES), oc = colRef(TABS.ORDERS), rc = colRef(TABS.REQUESTS), lc = colRef(TABS.LEDGER),
      hc = colRef(TABS.HARVESTS), mc = colRef(TABS.MEMBERS), P = q(TABS.PRODUCTS);
  sh.getRange('A1').setValue('=' + q(TABS.SETTINGS) + 'B2&" - Dashboard"').setFontSize(16).setFontWeight('bold').setFontColor('#1b5e20');
  sh.getRange('A2').setValue('="Updated live. Today: "&TEXT(TODAY(),"yyyy-mm-dd")').setFontColor('#666');
  var kpis = [
    ['Active members', '=COUNTIF(' + mc('Status') + ',"Active")'],
    ['Active batches', '=COUNTIF(' + bc('Status') + ',"Active")'],
    ['Input requests waiting', '=COUNTIF(' + rc('Status') + ',"Requested")'],
    ['Open orders', '=COUNTIF(' + oc('Status') + ',"Open")+COUNTIF(' + oc('Status') + ',"Partly allocated")'],
    ['Sales delivered (value)', '=SUMIFS(' + lc('Amount') + ',' + lc('Type') + ',"Sale")'],
    ['Owed to members (balance)', '=SUM(' + lc('Amount') + ')']
  ];
  sh.getRange(4, 1, 1, 2).setValues([['Key figures', '']]).setFontWeight('bold');
  sh.getRange(5, 1, kpis.length, 2).setValues(kpis);
  sh.getRange(5, 2, kpis.length, 1).setFontWeight('bold').setHorizontalAlignment('right');
  var top = 5 + kpis.length + 1;
  var head = ['Product', 'Kind', 'Sale unit', 'Active batches', 'Units on farms', 'Units ready in 30 days', 'Losses so far', 'Loss rate',
              'Harvested last 30 days', 'In store for sale', 'Open order qty', 'Already shared', 'Still to share'];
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
  sh.getRange(top + rows.length + 2, 1).setValue('Units are what batches are counted in (birds, plants, bags); harvested and store figures are in the sale unit. ' +
    '"Still to share" above zero means buyers want more than has been shared out: use Orders > Share selected order among farmers.')
    .setFontColor('#666');
  sh.setColumnWidth(1, 200);
  for (var c = 2; c <= head.length; c++) sh.setColumnWidth(c, 115);
  sh.setFrozenRows(0);
}

function colLetter_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

// ---- demo data (for training; everything has DEMO in it) ---------------------------------
function menuLoadDemo() { run_(function () { alert_(loadDemo_()); }); }
function menuRemoveDemo() { run_(function () { alert_(removeDemo_()); }); }

function loadDemo_() {
  if (findMember_('DEMO-1')) return 'Demo data is already loaded.';
  var t = today_(), now = new Date();
  var m = function (id, name, pin, place, prods, cap) { return [id, name, '', pin, 'Active', 'DEMO', 'demo', '+000 000' + id.slice(-1), place, '', '', prods, cap, t]; };
  appendRows_(TABS.MEMBERS, [
    m('DEMO-1', 'Amina Okello (demo)', '111111', 'Hill village', 'CHICKEN', 400),
    m('DEMO-2', 'Joseph Mwangi (demo)', '222222', 'River village', 'CHICKEN,PIGS', 600),
    m('DEMO-3', 'Grace Achieng (demo)', '333333', 'Lake village', 'CHICKEN,GOATS', 300),
    m('DEMO-4', 'Peter Kamau (demo)', '444444', 'Valley farms', 'CABBAGE', 2000),
    m('DEMO-5', 'Mercy Wanjiru (demo)', '555555', 'Forest edge', 'MUSHROOM,EGGS', 300)
  ]);
  var b = function (id, mem, name, prod, startAgo, qty, cycle, extra) {
    var s = addDays_(t, -startAgo), o = extra || {};
    var row = {
      'Batch ID': id, 'Member ID': mem, 'Member Name': name, 'Product': prod, 'Start Date': s, 'Start Qty': qty,
      'Expected Ready': addDays_(s, cycle), 'Status': 'Active', 'Current Qty': qty, 'Total Feed (kg)': 0, 'Losses': 0,
      'Units Removed': 0, 'Output Harvested': 0, 'Output For Sale': 0, 'Output Sold': 0, 'Notes': 'DEMO', 'Created': now, 'Op ID': 'DEMO-' + id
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
    b('DEMO-B6', 'DEMO-5', 'Mercy Wanjiru (demo)', 'MUSHROOM', 30, 200, 90,
      { 'Output Harvested': 46, 'Output For Sale': 46 })
  ]);
  var batch = function (id) { return readTable_(TABS.BATCHES).filter(function (x) { return x['Batch ID'] === id; })[0]; };
  var mb = batch('DEMO-B6');
  appendRows_(TABS.HARVESTS, [
    harvestRow_('DEMO-H1', addDays_(t, -2), mb, 0, 22, 'kg', 'Premium', true, 'DEMO picking', 'DEMO-H1'),
    harvestRow_('DEMO-H2', addDays_(t, -1), mb, 0, 24, 'kg', 'Premium', true, 'DEMO picking', 'DEMO-H2')
  ]);
  appendRows_(TABS.BUYERS, [['DEMO-BUY', 'Fresh Market Ltd (demo)', 'Purchasing office', '', '', 'Town centre', 'DEMO']]);
  appendRows_(TABS.ORDERS, [
    ['DEMO-ORD1', t, 'DEMO-BUY', 'Fresh Market Ltd (demo)', 'CHICKEN', 1500, 'kg', 6.5, 9750, addDays_(t, 21), 'Open', 0, 'DEMO', ''],
    ['DEMO-ORD2', t, 'DEMO-BUY', 'Fresh Market Ltd (demo)', 'MUSHROOM', 30, 'kg', 4, 120, addDays_(t, 2), 'Open', 0, 'DEMO', ''],
    ['DEMO-ORD3', t, 'DEMO-BUY', 'Fresh Market Ltd (demo)', 'CABBAGE', 800, 'head', 0.4, 320, addDays_(t, 14), 'Open', 0, 'DEMO', '']
  ]);
  buildDashboard_();
  return 'Demo data loaded: 5 members (IDs DEMO-1 to DEMO-5 with PINs 111111, 222222, 333333, 444444, 555555), ' +
    '6 batches (chicken, pigs, cabbages, mushrooms), 46 kg of mushrooms in store, 1 buyer and 3 open orders ' +
    '(chicken by kg, mushrooms by kg, cabbages by head).\n\nTry: Orders tab > select a demo order > Cooperative > Orders > Share selected order among farmers.\n\n' +
    'Remove it all later with Cooperative > Demo data > Remove demo data.';
}

function removeDemo_() {
  var removed = 0;
  var isDemo = function (v) { return /^DEMO/i.test(String(v)); };
  [[TABS.MEMBERS, 'ID'], [TABS.BATCHES, 'Member ID'], [TABS.RECORDS, 'Member ID'], [TABS.REQUESTS, 'Member ID'], [TABS.HARVESTS, 'Member ID'],
   [TABS.BUYERS, 'Buyer ID'], [TABS.ORDERS, 'Buyer ID'], [TABS.ALLOCATIONS, 'Member ID'], [TABS.LEDGER, 'Member ID'], [TABS.DEVICES, 'Member ID']]
    .forEach(function (pair) {
      var tab = pair[0], sh = sheet_(tab);
      var rows = readTable_(tab).filter(function (o) { return isDemo(o[pair[1]]); }).map(function (o) { return o._row; }).sort(function (a, b) { return b - a; });
      // Sheets refuses to delete every row below a frozen header, so keep spare rows first.
      if (rows.length && sh.getMaxRows() - rows.length < 2) sh.insertRowsAfter(sh.getMaxRows(), rows.length);
      rows.forEach(function (r) { sh.deleteRow(r); removed++; });
    });
  return removed + ' demo row(s) removed.';
}
