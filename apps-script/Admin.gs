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
  dv(TABS.ORDERS, 'Sale Unit', ['head', 'kg']);
  dv(TABS.PRODUCTS, 'Sale Unit', ['head', 'kg']);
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
      var prod = products.filter(function (p) { return p.code === String(r[C('Product')]).trim().toUpperCase(); })[0];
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

function openAllocation_(a) { return a['Status'] === 'Proposed' || a['Status'] === 'Confirmed'; }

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
 * Shares an order fairly among the farmers who will have animals ready in time.
 * Each farmer gets a share in proportion to what they have available (animals
 * still alive and not already promised to another order), so a big farm gets
 * more and a small farm still gets its part. Shortfall is reported.
 */
function allocateOrder_(orderId) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Another change is in progress. Please try again.');
  try {
    var o = findOrder_(orderId);
    if (['Open', 'Partly allocated'].indexOf(o['Status']) === -1) throw new Error('Order ' + orderId + ' is ' + o['Status'] + '; only Open or Partly allocated orders can be shared.');
    var prod = catalog_().products.filter(function (p) { return p.code === String(o['Product']).toUpperCase(); })[0];
    if (!prod) throw new Error('Unknown product ' + o['Product']);
    var unit = String(o['Sale Unit'] || prod.saleUnit).toLowerCase() === 'kg' ? 'kg' : 'head';
    var allocs = readTable_(TABS.ALLOCATIONS);
    var already = allocs.filter(function (a) { return String(a['Order ID']) === String(orderId) && openAllocation_(a); })
      .reduce(function (s, a) { return s + num_(a['Qty']); }, 0);
    var need = Math.floor(num_(o['Quantity']) - already);
    if (need <= 0) return { message: 'Order ' + orderId + ' is already fully shared.', created: 0 };

    var due = toDate_(o['Delivery Date']) || addDays_(today_(), 30);
    var window = num_(getSetting_('Ready Window Days', 7));
    var declined = {};   // a farmer who said no to this order is not asked again
    allocs.forEach(function (a) { if (String(a['Order ID']) === String(orderId) && a['Status'] === 'Declined') declined[a['Batch ID']] = true; });
    var promised = {};   // batch -> heads already promised to open shares
    allocs.filter(openAllocation_).forEach(function (a) { promised[a['Batch ID']] = (promised[a['Batch ID']] || 0) + num_(a['Est. Heads']); });
    var active = {};
    getMembers_().forEach(function (m) { if (m.status === 'Active') active[m.id.toUpperCase()] = m; });

    var cands = readTable_(TABS.BATCHES).filter(function (b) {
      var ready = toDate_(b['Expected Ready']);
      return String(b['Product']).toUpperCase() === prod.code && b['Status'] === 'Active' && !declined[b['Batch ID']] &&
        active[String(b['Member ID']).toUpperCase()] && ready && ready.getTime() <= addDays_(due, window).getTime();
    }).map(function (b) {
      var heads = Math.max(0, num_(b['Current Qty']) - (promised[b['Batch ID']] || 0));
      var w = num_(b['Latest Avg Weight (kg)']);
      w = Math.max(w, prod.targetWeight || 0) || 1;   // planning weight at sale time
      var avail = unit === 'kg' ? Math.floor(heads * w) : heads;
      return { b: b, heads: heads, weight: w, avail: avail, give: 0 };
    }).filter(function (c) { return c.avail > 0; });

    var total = cands.reduce(function (s, c) { return s + c.avail; }, 0);
    if (!total) return { message: 'No farmer has ' + prod.name + ' ready by ' + fmtDate_(due) + ' (plus ' + window + ' days). Nothing was shared.', created: 0 };
    var target = Math.min(need, total);
    cands.forEach(function (c) { c.give = Math.min(c.avail, Math.floor(target * c.avail / total)); });
    var left = target - cands.reduce(function (s, c) { return s + c.give; }, 0);
    cands.sort(function (a, b) { return (b.avail - b.give) - (a.avail - a.give); });
    for (var i = 0; left > 0 && i < cands.length * 2; i++) {
      var c = cands[i % cands.length];
      if (c.give < c.avail) { c.give++; left--; }
    }
    var now = new Date(), price = num_(o['Price per Unit']), rows = [];
    cands.filter(function (c) { return c.give > 0; }).forEach(function (c) {
      var heads = unit === 'kg' ? Math.ceil(c.give / c.weight) : c.give;
      rows.push([newId_('ALC'), o['Order ID'], c.b['Member ID'], c.b['Member Name'], c.b['Batch ID'], prod.code, c.give, unit,
        Math.min(heads, c.heads), price, round_(c.give * price, 2), 'Proposed', now, due]);
    });
    appendRows_(TABS.ALLOCATIONS, rows);
    refreshOrderAllocation_(orderId);
    var short = need - target;
    return {
      created: rows.length, shortfall: short,
      message: 'Order ' + orderId + ': ' + target + ' ' + unit + ' shared among ' + rows.length + ' farmer(s).' +
        (short > 0 ? '\n\nShort by ' + short + ' ' + unit + '. Not enough ' + prod.name + ' is ready in time.' : '') +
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
 * Delivery: every open share becomes Delivered, the farmer's account is
 * credited (sale minus cooperative commission) and a harvest row is written so
 * the batch count goes down.
 */
function deliverOrder_(orderId) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Another change is in progress. Please try again.');
  try {
    var o = findOrder_(orderId);
    if (o['Status'] === 'Delivered' || o['Status'] === 'Paid') throw new Error('Order ' + orderId + ' is already ' + o['Status'] + '.');
    var pct = num_(getSetting_('Commission %', 0)), now = new Date(), ledger = [], harvests = [], qty = 0, value = 0;
    var batches = readTable_(TABS.BATCHES), shares = 0, price = num_(o['Price per Unit']);
    var prod = catalog_().products.filter(function (p) { return p.code === String(o['Product']).toUpperCase(); })[0] || { targetWeight: 0 };
    readTable_(TABS.ALLOCATIONS).forEach(function (a) {
      if (String(a['Order ID']) !== String(orderId) || !openAllocation_(a)) return;
      var bb = batches.filter(function (x) { return x['Batch ID'] === a['Batch ID']; })[0];
      // The office may have corrected the Qty or the order price since the order was shared.
      if (String(a['Sale Unit']) === 'kg') {
        var w = Math.max(bb ? num_(bb['Latest Avg Weight (kg)']) : 0, prod.targetWeight || 0) || 1;
        a['Est. Heads'] = Math.ceil(num_(a['Qty']) / w);
      } else a['Est. Heads'] = num_(a['Qty']);
      a['Price per Unit'] = price;
      a['Value'] = round_(num_(a['Qty']) * price, 2);
      a['Status'] = 'Delivered';
      writeRow_(TABS.ALLOCATIONS, a);
      shares++; qty += num_(a['Qty']); value += a['Value'];
      ledger.push([now, a['Member ID'], a['Member Name'], 'Sale', orderId, a['Value'], a['Qty'] + ' ' + a['Sale Unit'] + ' ' + a['Product'] + ' (batch ' + a['Batch ID'] + ')']);
      if (pct) ledger.push([now, a['Member ID'], a['Member Name'], 'Commission', orderId, -round_(a['Value'] * pct / 100, 2), pct + '% cooperative commission']);
      var b = batches.filter(function (x) { return x['Batch ID'] === a['Batch ID']; })[0];
      if (b) {
        var heads = Math.min(num_(a['Est. Heads']), num_(b['Current Qty']));
        harvests.push([newId_('HAR'), today_(), b['Batch ID'], b['Member ID'], b['Member Name'], b['Product'], heads,
          a['Sale Unit'] === 'kg' ? num_(a['Qty']) : '', '', 'Delivered for order ' + orderId, now, 'ORDER-' + a['Allocation ID']]);
        b['Harvested Qty'] = num_(b['Harvested Qty']) + heads;
        recalcBatch_(b);
        if (num_(b['Current Qty']) === 0) b['Status'] = 'Harvested';
        writeRow_(TABS.BATCHES, b);
      }
    });
    if (!shares) throw new Error('Order ' + orderId + ' has no open shares. Share it among farmers first.');
    appendRows_(TABS.LEDGER, ledger);
    appendRows_(TABS.HARVESTS, harvests);
    o['Status'] = 'Delivered';
    o['Allocated Qty'] = round_(qty, 2);
    o['Notes'] = plainText_(o['Notes'] + (o['Notes'] ? ' | ' : '') + 'Delivered ' + fmtDate_(now) + ': ' + qty + ' ' + o['Sale Unit']);
    writeRow_(TABS.ORDERS, o);
    return 'Order ' + orderId + ' delivered: ' + qty + ' ' + o['Sale Unit'] + ' from ' + shares + ' farmer(s), worth ' + money_(value) +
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
    table_(['Batch', 'Farm (member)', 'Location', 'Qty'], shares.map(function (a) {
      var m = members[a['Member ID']] || {};
      return [a['Batch ID'], a['Member Name'], m.location || '', a['Qty'] + ' ' + a['Sale Unit']];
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

/** Rebuilds Deaths, Feed, Weight, Harvested and Current Qty from the record tabs (use after manual edits). */
function recalcAllBatches_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Another change is in progress.');
  try {
    var tot = {};
    var get = function (id) { return tot[id] = tot[id] || { deaths: 0, feed: 0, w: 0, wd: null, harvested: 0 }; };
    readTable_(TABS.RECORDS).forEach(function (r) {
      var t = get(r['Batch ID']), f = r['Field'];
      if (f === SPECIAL_FIELDS.DEATHS) t.deaths += num_(r['Value']);
      if (f === SPECIAL_FIELDS.FEED) t.feed += num_(r['Value']);
      if (f === SPECIAL_FIELDS.WEIGHT && num_(r['Value']) > 0) {
        var d = toDate_(r['Record Date']);
        if (d && (!t.wd || d.getTime() >= t.wd.getTime())) { t.w = num_(r['Value']); t.wd = d; }
      }
    });
    readTable_(TABS.HARVESTS).forEach(function (h) { get(h['Batch ID']).harvested += num_(h['Qty']); });
    var sh = sheet_(TABS.BATCHES), n = sh.getLastRow() - 1, w = TABS.BATCHES.headers.length;
    if (n < 1) return 'No batches yet.';
    var data = sh.getRange(2, 1, n, w).getValues(), C = function (h) { return col_(TABS.BATCHES, h) - 1; };
    data.forEach(function (r) {
      if (!r[0]) return;
      var t = get(r[0]);
      r[C('Deaths')] = t.deaths; r[C('Total Feed (kg)')] = round_(t.feed, 2); r[C('Harvested Qty')] = t.harvested;
      r[C('Latest Avg Weight (kg)')] = t.w || ''; r[C('Weight Date')] = t.wd || '';
      r[C('Current Qty')] = Math.max(0, num_(r[C('Start Qty')]) - t.deaths - t.harvested);
    });
    sh.getRange(2, 1, n, w).setValues(data);
    return n + ' batch(es) recalculated from the Daily Records and Harvests tabs.';
  } finally { lock.releaseLock(); }
}

function menuDashboard() { run_(function () { buildDashboard_(); alert_('Dashboard rebuilt.'); }); }

/** Dashboard of live formulas: it updates by itself as data comes in. */
function buildDashboard_() {
  var sh = sheet_(TABS.DASHBOARD);
  sh.clear();
  var B = "'" + TABS.BATCHES.name + "'!", O = "'" + TABS.ORDERS.name + "'!", R = "'" + TABS.REQUESTS.name + "'!", L = "'" + TABS.LEDGER.name + "'!";
  var bc = function (h) { return B + colLetter_(col_(TABS.BATCHES, h)) + ':' + colLetter_(col_(TABS.BATCHES, h)); };
  var oc = function (h) { return O + colLetter_(col_(TABS.ORDERS, h)) + ':' + colLetter_(col_(TABS.ORDERS, h)); };
  sh.getRange('A1').setValue('=Settings!B2&" - Dashboard"').setFontSize(16).setFontWeight('bold').setFontColor('#1b5e20');
  sh.getRange('A2').setValue('="Updated live. Today: "&TEXT(TODAY(),"yyyy-mm-dd")').setFontColor('#666');
  var kpis = [
    ['Active members', '=COUNTIF(Members!E:E,"Active")'],
    ['Active batches', '=COUNTIF(' + bc('Status') + ',"Active")'],
    ['Input requests waiting', '=COUNTIF(' + R + 'L:L,"Requested")'],
    ['Open orders', '=COUNTIF(' + oc('Status') + ',"Open")+COUNTIF(' + oc('Status') + ',"Partly allocated")'],
    ['Sales delivered (value)', '=SUMIFS(' + L + 'F:F,' + L + 'D:D,"Sale")'],
    ['Owed to members (balance)', '=SUM(' + L + 'F:F)']
  ];
  sh.getRange(4, 1, 1, 2).setValues([['Key figures', '']]).setFontWeight('bold');
  sh.getRange(5, 1, kpis.length, 2).setValues(kpis);
  sh.getRange(5, 2, kpis.length, 1).setFontWeight('bold').setHorizontalAlignment('right');
  var top = 5 + kpis.length + 1;
  var head = ['Product', 'Active batches', 'Animals on farms', 'Ready in next 30 days', 'Deaths so far', 'Death rate',
              'Feed used (kg)', 'Open order qty', 'Already shared', 'Still to share'];
  sh.getRange(top, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e8f1e4');
  var prods = readTable_(TABS.PRODUCTS).map(function (p) { return String(p['Code']); });
  var rows = prods.map(function (code, i) {
    var r = top + 1 + i, A = '$A' + r;
    var open = '(SUMIFS(' + oc('Quantity') + ',' + oc('Product') + ',' + A + ',' + oc('Status') + ',"Open")+SUMIFS(' + oc('Quantity') + ',' + oc('Product') + ',' + A + ',' + oc('Status') + ',"Partly allocated")+SUMIFS(' + oc('Quantity') + ',' + oc('Product') + ',' + A + ',' + oc('Status') + ',"Allocated"))';
    var shared = '(SUMIFS(' + oc('Allocated Qty') + ',' + oc('Product') + ',' + A + ',' + oc('Status') + ',"Partly allocated")+SUMIFS(' + oc('Allocated Qty') + ',' + oc('Product') + ',' + A + ',' + oc('Status') + ',"Allocated"))';
    return [code,
      '=COUNTIFS(' + bc('Product') + ',' + A + ',' + bc('Status') + ',"Active")',
      '=SUMIFS(' + bc('Current Qty') + ',' + bc('Product') + ',' + A + ',' + bc('Status') + ',"Active")',
      '=SUMIFS(' + bc('Current Qty') + ',' + bc('Product') + ',' + A + ',' + bc('Status') + ',"Active",' + bc('Expected Ready') + ',"<="&(TODAY()+30))',
      '=SUMIFS(' + bc('Deaths') + ',' + bc('Product') + ',' + A + ')',
      '=IFERROR(E' + r + '/SUMIFS(' + bc('Start Qty') + ',' + bc('Product') + ',' + A + '),0)',
      '=SUMIFS(' + bc('Total Feed (kg)') + ',' + bc('Product') + ',' + A + ')',
      '=' + open, '=' + shared, '=H' + r + '-I' + r];
  });
  if (rows.length) {
    sh.getRange(top + 1, 1, rows.length, head.length).setValues(rows);
    sh.getRange(top + 1, 6, rows.length, 1).setNumberFormat('0.0%');
  }
  sh.getRange(top + rows.length + 2, 1).setValue('"Still to share" above zero means buyers want more than has been shared out: use Orders > Share selected order among farmers.')
    .setFontColor('#666');
  sh.setColumnWidth(1, 230);
  for (var c = 2; c <= head.length; c++) sh.setColumnWidth(c, 130);
  sh.setFrozenRows(0);
}

function colLetter_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

// ---- demo data (for training; everything has DEMO in it) ---------------------------------
function menuLoadDemo() { run_(function () { alert_(loadDemo_()); }); }
function menuRemoveDemo() { run_(function () { alert_(removeDemo_()); }); }

function loadDemo_() {
  if (findMember_('DEMO-1')) return 'Demo data is already loaded.';
  var t = today_(), now = new Date();
  var mem = [
    ['DEMO-1', 'Amina Okello (demo)', '', '111111', 'Active', 'DEMO', 'demo', '+000 0001', 'Hill village', '', '', 'CHICKEN', 400, t],
    ['DEMO-2', 'Joseph Mwangi (demo)', '', '222222', 'Active', 'DEMO', 'demo', '+000 0002', 'River village', '', '', 'CHICKEN,PIGS', 600, t],
    ['DEMO-3', 'Grace Achieng (demo)', '', '333333', 'Active', 'DEMO', 'demo', '+000 0003', 'Lake village', '', '', 'CHICKEN,GOATS', 300, t]
  ];
  appendRows_(TABS.MEMBERS, mem);
  var b = function (id, m, name, prod, startAgo, qty, cycle) {
    var s = addDays_(t, -startAgo);
    return [id, m, name, prod, s, qty, addDays_(s, cycle), 'Active', qty, '', '', 0, 0, 0, 'DEMO', now, 'DEMO-' + id];
  };
  appendRows_(TABS.BATCHES, [
    b('DEMO-B1', 'DEMO-1', 'Amina Okello (demo)', 'CHICKEN', 55, 300, 70),
    b('DEMO-B2', 'DEMO-2', 'Joseph Mwangi (demo)', 'CHICKEN', 60, 500, 70),
    b('DEMO-B3', 'DEMO-3', 'Grace Achieng (demo)', 'CHICKEN', 40, 200, 70),
    b('DEMO-B4', 'DEMO-2', 'Joseph Mwangi (demo)', 'PIGS', 120, 12, 180)
  ]);
  appendRows_(TABS.BUYERS, [['DEMO-BUY', 'Fresh Market Ltd (demo)', 'Purchasing office', '', '', 'Town centre', 'DEMO']]);
  appendRows_(TABS.ORDERS, [['DEMO-ORD1', t, 'DEMO-BUY', 'Fresh Market Ltd (demo)', 'CHICKEN', 1500, 'kg', 6.5, 9750, addDays_(t, 21),
    'Open', 0, 'DEMO', '']]);
  buildDashboard_();
  return 'Demo data loaded: 3 members (IDs DEMO-1, DEMO-2, DEMO-3 with PINs 111111, 222222, 333333), 4 batches, ' +
    '1 buyer and 1 open order for 1,500 kg of chicken.\n\nTry: Orders tab > select the demo order > Cooperative > Orders > Share selected order among farmers.\n\n' +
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
