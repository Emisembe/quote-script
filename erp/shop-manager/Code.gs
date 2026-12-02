/**
 * AfroKauf Shop Manager – the back office of one shop, in its own Google Sheet (pilot version).
 *
 * Products (with SKU) · stock ledger (every change is one row, never deleted) · goods in · sales from the shop's
 * certified till (import) · counts · waste · suppliers · costs · floor zones · reorder list · expiry list ·
 * dashboard · phone app (scan, receive, count) · optional nightly summary to the AfroKauf Hub.
 *
 * NOT a cash register: in Germany a till needs a certified security device (KassenSichV). The shop keeps its till;
 * this sheet takes the day's sales from it (import) or as daily totals.
 *
 * Install: new Google Sheet › Extensions › Apps Script › paste this file as Code.gs and App.html as "App" ›
 * run setup › allow access › Deploy › New deployment › Web app (Execute as: Me, Who has access: Anyone) for the
 * phone app. After every change of the code: Deploy › Manage deployments › edit › New version.
 */
var VERSION = '1.0';
var TZ = 'Europe/Berlin';
var T = { SET: 'Settings', PROD: 'Products', MOVE: 'Movements', SUP: 'Suppliers', COST: 'Costs', ZONE: 'Zones',
  IMP: 'Sales import', REO: 'Reorder', EXP: 'Expiry', DASH: 'Dashboard', LOG: 'Shared with AfroKauf' };
var COLS = {};
COLS[T.PROD] = ['SKU', 'Barcode', 'Product', 'Category', 'Unit', 'Supplier', 'Cost price', 'Sell price', 'Zone', 'Shelf place',
  'Reorder level', 'Reorder qty', 'Active', 'Stock', 'Stock value', 'Margin %'];
COLS[T.MOVE] = ['Date', 'Type', 'SKU', 'Product', 'Qty', 'Unit cost', 'Unit price', 'Value', 'Reference', 'Expiry date', 'Supplier',
  'Entered by', 'Note'];
COLS[T.SUP] = ['Supplier', 'Contact person', 'Phone', 'Email', 'Lead time (days)', 'Notes'];
COLS[T.COST] = ['Date', 'Category', 'Amount', 'Note'];
COLS[T.ZONE] = ['Zone', 'Shelf metres', 'Notes'];
COLS[T.IMP] = ['Date', 'SKU or barcode', 'Product name', 'Qty', 'Price per unit', 'Problem'];
COLS[T.LOG] = ['Sent at', 'Result', 'Shared figures'];
var FORMULA_COLS = ['Stock', 'Stock value', 'Margin %'];          // calculated by the sheet: never type here

// stock change per type: +1 adds to stock, -1 takes away (the app asks for positive numbers)
var TYPES = ['Goods in', 'Sale', 'Waste', 'Count correction', 'Customer return', 'Return to supplier'];
var SIGN = { 'Goods in': 1, 'Sale': -1, 'Waste': -1, 'Customer return': 1, 'Return to supplier': -1 };
var CATEGORIES = ['Food', 'Drinks', 'Frozen', 'Hair & Beauty', 'Fashion', 'Household', 'Services', 'Other'];
var COST_CATS = ['Rent', 'Wages', 'Energy', 'Transport', 'Marketing', 'Fees & insurance', 'Repairs', 'Other'];
var ZONES = [['Food', 6, 'Dry food shelves'], ['Drinks', 2, ''], ['Frozen', 2, 'Freezer'], ['Hair & Beauty', 4, ''],
  ['Fashion', 2, ''], ['Household', 1, ''], ['Other', 1, '']];
var SETTINGS = [
  ['Shop name', '', 'Your shop name, as on AfroKauf.'],
  ['AfroKauf shop reference', '', 'Your reference from the AfroKauf sign-up (AK-...).'],
  ['City', '', ''],
  ['Owner email', '', 'Daily problems and reorder lists are sent here.'],
  ['Staff PIN (phone app)', '', '4 to 8 digits. Staff type it in the phone app. Change it when a staff member leaves.'],
  ['Phone app address', '', 'Paste the web app address (ends in /exec) after Deploy, so the menu can show it.'],
  ['Expiry warning (days)', 30, 'Products that expire within this many days appear on the Expiry tab.'],
  ['Slow mover (days without sale)', 60, 'Products in stock but not sold for this many days.'],
  ['Share summary with AfroKauf', 'No', 'Yes only after you signed the AfroKauf membership terms. Every night the shop figures ' +
    'listed on the "Shared with AfroKauf" tab are sent. Never customer data.'],
  ['AfroKauf Hub address', '', 'Given by AfroKauf.'],
  ['AfroKauf Hub key', '', 'Given by AfroKauf. Keep it private.'],
  ['Version', VERSION, 'Shop Manager version (do not change).']
];
var SKU_CATS = { 'Food': 'FD', 'Drinks': 'FD', 'Frozen': 'FD', 'Hair & Beauty': 'BT', 'Fashion': 'FS', 'Household': 'HM',
  'Services': 'SV', 'Restaurant': 'RS', 'Wholesale': 'WS' };

// ================================================================== menu and setup
function onOpen() {
  SpreadsheetApp.getUi().createMenu('AfroKauf Shop Manager')
    .addItem('Open the phone app (scan, goods in, count)', 'showAppLink')
    .addItem('Connect the Android app (QR code)', 'showAppQr')
    .addItem('Book the sales import (from the till)', 'bookSalesImport')
    .addItem('Refresh stock lists and dashboard', 'refreshReports')
    .addSeparator()
    .addItem('Give SKUs to products without one', 'fillMissingSkus')
    .addItem('Show what is shared with AfroKauf', 'showShared')
    .addItem('Send summary to AfroKauf now', 'sendSummary')
    .addSeparator()
    .addItem('Set up / update the tabs', 'setup')
    .addToUi();
}

function setup() {
  var ss = SpreadsheetApp.getActive();
  [T.DASH, T.PROD, T.MOVE, T.IMP, T.REO, T.EXP, T.SUP, T.COST, T.ZONE, T.LOG, T.SET].forEach(function (n) { sheet_(n); });
  var s = ensure_(T.SET, ['Setting', 'Value', 'Help']);
  var have = {};
  values_(s.sh).forEach(function (r) { have[String(r[0]).trim()] = true; });
  SETTINGS.forEach(function (x) { if (!have[x[0]]) s.sh.appendRow(x); });
  setSetting_('Version', VERSION);
  Object.keys(COLS).forEach(function (n) { ensure_(n, COLS[n]); });
  var z = ensure_(T.ZONE, COLS[T.ZONE]);
  if (z.sh.getLastRow() < 2) z.sh.getRange(2, 1, ZONES.length, 3).setValues(ZONES);
  var p = ensure_(T.PROD, COLS[T.PROD]), m = ensure_(T.MOVE, COLS[T.MOVE]);
  formulas_(p, m);
  validation_(p, m);
  try { m.sh.protect().setDescription('Stock ledger: add rows with the phone app or the sales import. Do not change old rows.').setWarningOnly(true); } catch (e) {}
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'nightly') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('nightly').timeBased().everyDays(1).atHour(1).inTimezone(TZ).create();
  refreshReports_(true);
  ss.setActiveSheet(ss.getSheetByName(T.SET));
  ui_('Shop Manager is ready (version ' + VERSION + ').\n\n1. Fill in the Settings tab (shop name, PIN).\n2. Add your products on the Products tab.\n' +
    '3. Deploy the phone app (Deploy › New deployment › Web app) and paste its address in Settings.\n4. Every night the lists and the dashboard update by themselves.');
}

// Stock, stock value and margin are calculated by the sheet itself (one formula per column, row 2).
function formulas_(p, m) {
  var L = function (map, h) { return colLetter_(map[h]); };
  var pm = p.map, mm = m.map, A = L(pm, 'SKU');
  var stock = L(pm, 'Stock'), cost = L(pm, 'Cost price'), sell = L(pm, 'Sell price');
  p.sh.getRange(2, pm['Stock']).setFormula('=ARRAYFORMULA(IF(' + A + '2:' + A + '="",,SUMIF(\'' + T.MOVE + '\'!' + L(mm, 'SKU') + '2:' + L(mm, 'SKU') +
    ',' + A + '2:' + A + ',\'' + T.MOVE + '\'!' + L(mm, 'Qty') + '2:' + L(mm, 'Qty') + ')))');
  p.sh.getRange(2, pm['Stock value']).setFormula('=ARRAYFORMULA(IF(' + A + '2:' + A + '="",,IFERROR(ROUND(' + stock + '2:' + stock + '*' + cost + '2:' + cost + ',2),)))');
  p.sh.getRange(2, pm['Margin %']).setFormula('=ARRAYFORMULA(IF((' + A + '2:' + A + '="")+(N(' + sell + '2:' + sell + ')=0),,IFERROR(ROUND((' + sell + '2:' + sell +
    '-' + cost + '2:' + cost + ')/' + sell + '2:' + sell + '*100,1),)))');
  FORMULA_COLS.forEach(function (h) { p.sh.getRange(1, pm[h]).setNote('Calculated by the sheet. Do not type in this column.'); });
}
function validation_(p, m) {
  var rule = function (list) { return SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build(); };
  try {
    p.sh.getRange(2, p.map['Category'], 999, 1).setDataValidation(rule(CATEGORIES));
    p.sh.getRange(2, p.map['Active'], 999, 1).setDataValidation(rule(['Yes', 'No']));
    p.sh.getRange(2, p.map['Zone'], 999, 1).setDataValidation(rule(zoneNames_()));
    m.sh.getRange(2, m.map['Type'], 4999, 1).setDataValidation(rule(TYPES));
    var c = ensure_(T.COST, COLS[T.COST]);
    c.sh.getRange(2, c.map['Category'], 999, 1).setDataValidation(rule(COST_CATS));
  } catch (e) { console.warn('validation', e); }
}

// ================================================================== small helpers
function sheet_(name) { var ss = SpreadsheetApp.getActive(); return ss.getSheetByName(name) || ss.insertSheet(name); }
function colLetter_(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function headerMap_(sh) {
  var map = {}, last = sh.getLastColumn();
  if (!last) return map;
  sh.getRange(1, 1, 1, last).getValues()[0].forEach(function (h, i) { h = String(h).trim(); if (h && !map[h]) map[h] = i + 1; });
  return map;
}
// headers in place; missing columns are added at the END (old rows never move)
function ensure_(name, cols) {
  var sh = sheet_(name), map = headerMap_(sh);
  cols.forEach(function (c) { if (!map[c]) { var col = sh.getLastColumn() + 1; sh.getRange(1, col).setValue(c); map[c] = col; } });
  try { sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setFontColor('#ffffff').setBackground('#0E4D3A'); sh.setFrozenRows(1); } catch (e) {}
  return { sh: sh, map: map };
}
function values_(sh) { var r = sh.getLastRow(), c = sh.getLastColumn(); return r < 2 || !c ? [] : sh.getRange(2, 1, r - 1, c).getValues(); }
// rows as objects: get('Header'), plus the sheet row number
function rows_(name) {
  var e = ensure_(name, COLS[name] || []), map = e.map;
  return { sh: e.sh, map: map, rows: values_(e.sh).map(function (v, i) {
    return { row: i + 2, v: v, get: function (h) { return map[h] ? v[map[h] - 1] : ''; } };
  }) };
}
function num_(v) {
  if (typeof v === 'number') return v;
  var s = String(v == null ? '' : v).replace(/[^\d.,-]/g, '');
  if (s.indexOf(',') > -1 && s.indexOf('.') > -1) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else s = s.replace(',', '.');
  var n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}
function r2_(n) { return Math.round(n * 100) / 100; }
function day_(d) { return Utilities.formatDate(d instanceof Date ? d : new Date(d), TZ, 'yyyy-MM-dd'); }
function toDate_(v) {
  if (v instanceof Date) return v;
  var s = String(v || '').trim(), m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return new Date(+m[1], +m[2] - 1, +m[3], 12);
  if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(s))) return new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], 12);
  return null;
}
function clean_(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200); }
function safe_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) && !/^-?\d/.test(v) ? "'" + v : v; }   // no formula injection
function esc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ui_(msg) { try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); } }
function settings_() {
  var out = {};
  values_(sheet_(T.SET)).forEach(function (r) { var k = String(r[0]).trim(); if (k) out[k] = r[1]; });
  SETTINGS.forEach(function (x) { if (out[x[0]] === '' || out[x[0]] == null) out[x[0]] = x[1]; });
  return out;
}
function setSetting_(key, val) {
  var sh = sheet_(T.SET), v = values_(sh);
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim() === key) { sh.getRange(i + 2, 2).setValue(val); return; }
  sh.appendRow([key, val, '']);
}
function zoneNames_() { return values_(sheet_(T.ZONE)).map(function (r) { return String(r[0]).trim(); }).filter(String); }

// ================================================================== SKUs (same rules as the AfroKauf website)
var SKU_SKIP = ' A AN THE AND OF WITH FROM FOR IN BY RAW FRESH GROUND RED WHITE YELLOW BLACK BROWN GREEN DRIED DRY SMOKED ROASTED ' +
  'SWEET HOT SPICY MILD BIG SMALL LARGE MEDIUM MINI ORGANIC PURE NATURAL BEST PREMIUM ORIGINAL NEW QUALITY SPECIAL EXTRA REAL ' +
  'GENUINE HOMEMADE AFRICAN NIGERIAN GHANAIAN CAMEROONIAN CONGOLESE KENYAN ETHIOPIAN ERITREAN SENEGALESE IVORIAN TOGOLESE ' +
  'FRISCH FRISCHE FRISCHES FRISCHER ROH ROTES ROTER ECHT ECHTES BIO NEU AFRIKANISCH AFRIKANISCHES ' +
  'BAG BAGS SACK SACHET TIN TINS JAR BOX CARTON BOTTLE PACKET ';
var SKU_UNITS = /^(KG|G|GR|L|ML|CL|LTR|PCS|PC|PACK|PACKS|PK|X|STK)$/;
function skuWord_(name) {
  var w = String(name || '').split(/[,(|\/]| - /)[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/ß/g, 'SS')
    .split(/[^A-Z0-9]+/).filter(function (x) { return x && !/^\d/.test(x) && SKU_SKIP.indexOf(' ' + x + ' ') < 0 && !SKU_UNITS.test(x); });
  if (!w.length) return 'ITEM';
  var a = w[0].slice(0, 10);
  if (a.length <= 5 && w[1] && (a + w[1]).length <= 10) a += w[1];
  return a;
}
function skuSize_(unit, name) {
  var u = (String(unit || '') + ' ' + String(name || '')).toLowerCase().replace(/(\d),(\d)/g, '$1.$2'), mult = '';
  var m = /(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|gr|g|ltr|litre|liter|l|ml|cl)\b/.exec(u);
  if (m) { mult = m[1] + 'X'; u = m[2] + ' ' + m[3]; }
  m = /(\d+(?:\.\d+)?)\s*(kg|gr|g|ltr|litre|liter|l|ml|cl)\b/.exec(u);
  if (m) {
    var n = parseFloat(m[1]), un = m[2];
    if (un === 'gr') un = 'g';
    if (/^(ltr|litre|liter)$/.test(un)) un = 'l';
    if (un === 'cl') { n = n * 10; un = 'ml'; }
    if (n % 1 !== 0) {
      if (un === 'kg') { n = Math.round(n * 1000); un = 'g'; } else if (un === 'l') { n = Math.round(n * 1000); un = 'ml'; } else n = Math.round(n);
    }
    return mult + n + un.toUpperCase();
  }
  m = /(\d+)\s*(pcs|pc|pieces|piece|stk|stück|stueck|packs|pack|pk|bottles|bottle|cans|can|pairs|pair)\b/.exec(u);
  var short = { pcs: 'PC', pc: 'PC', pieces: 'PC', piece: 'PC', stk: 'PC', 'stück': 'PC', stueck: 'PC', packs: 'PK', pack: 'PK', pk: 'PK',
    bottles: 'BT', bottle: 'BT', cans: 'CN', can: 'CN', pairs: 'PR', pair: 'PR' };
  return m ? m[1] + short[m[2]] : '';
}
function makeSku_(cat, name, unit, number) {
  var no = String(number);
  while (no.length < 4) no = '0' + no;
  return ['AK', SKU_CATS[cat] || 'OT', skuWord_(name), skuSize_(unit, name), no].filter(String).join('-');
}
function cleanSku_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40); }
function groupCode_(sku) { return cleanSku_(sku).replace(/-\d{4,}$/, ''); }
function nextSkuNumber_(P) {
  var n = 0;
  P.rows.forEach(function (r) { var m = /-(\d{4,})$/.exec(String(r.get('SKU'))); if (m) n = Math.max(n, parseInt(m[1], 10)); });
  return n + 1;
}
function fillMissingSkus() {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var done = 0;
  try {
    var P = rows_(T.PROD), next = nextSkuNumber_(P);
    P.rows.forEach(function (r) {
      if (cleanSku_(r.get('SKU')) || !String(r.get('Product')).trim()) return;
      P.sh.getRange(r.row, P.map['SKU']).setValue(makeSku_(String(r.get('Category')), r.get('Product'), r.get('Unit'), next++));
      if (!String(r.get('Active')).trim()) P.sh.getRange(r.row, P.map['Active']).setValue('Yes');
      done++;
    });
  } finally { lock.releaseLock(); }
  ui_(done ? done + ' product(s) got a SKU.' : 'All products already have a SKU.');
}

// ================================================================== products and stock
function products_() {
  var P = rows_(T.PROD);
  return P.rows.filter(function (r) { return cleanSku_(r.get('SKU')) && String(r.get('Product')).trim(); }).map(function (r) {
    return { row: r.row, sku: cleanSku_(r.get('SKU')), barcode: String(r.get('Barcode')).replace(/^'/, '').replace(/\s/g, ''), name: String(r.get('Product')).trim(),
      cat: String(r.get('Category')), unit: String(r.get('Unit')), supplier: String(r.get('Supplier')).trim(), cost: num_(r.get('Cost price')),
      price: num_(r.get('Sell price')), zone: String(r.get('Zone')).trim(), place: String(r.get('Shelf place')), level: num_(r.get('Reorder level')),
      rqty: num_(r.get('Reorder qty')), active: !/^(no|nein|0)$/i.test(String(r.get('Active')).trim()) };
  });
}
function findProduct_(list, code) {
  var c = String(code || '').trim(), u = cleanSku_(c), n = c.toLowerCase();
  if (!c) return null;
  return list.filter(function (p) { return p.sku === u || (p.barcode && p.barcode === c.replace(/\s/g, '')); })[0] ||
    list.filter(function (p) { return p.name.toLowerCase() === n; })[0] || null;
}
function stockMap_() {
  var M = rows_(T.MOVE), s = {};
  M.rows.forEach(function (r) { var k = cleanSku_(r.get('SKU')); if (k) s[k] = r2_((s[k] || 0) + num_(r.get('Qty'))); });
  return s;
}

// Books one movement. m: { type, code (SKU, barcode or name), qty (positive; for Count correction: the counted stock),
// cost, price, reference, expiry, supplier, note, by }. Returns { sku, product, qty, stock }.
function bookMovement_(m) {
  var type = String(m.type || '');
  if (TYPES.indexOf(type) < 0) throw new Error('Unknown type: ' + type);
  var qty = num_(m.qty);
  if (!(qty >= 0) || qty > 100000 || (type !== 'Count correction' && !(qty > 0))) throw new Error('Please enter a quantity above 0.');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('The system is busy. Please try again in a moment.');
  try {
    var list = products_(), p = findProduct_(list, m.code);
    if (!p) throw new Error('Product not found: ' + clean_(m.code, 60) + '. Add it first.');
    var stock = stockMap_()[p.sku] || 0;
    var signed = type === 'Count correction' ? r2_(qty - stock) : SIGN[type] * qty;
    if (type === 'Count correction' && signed === 0) return { sku: p.sku, product: p.name, qty: 0, stock: stock, note: 'Count matches the stock.' };
    var cost = num_(m.cost) > 0 ? num_(m.cost) : p.cost, price = num_(m.price) > 0 ? num_(m.price) : p.price;
    var exp = toDate_(m.expiry);
    var value = type === 'Sale' || type === 'Customer return' ? r2_(Math.abs(signed) * price) : r2_(Math.abs(signed) * cost);
    var M = ensure_(T.MOVE, COLS[T.MOVE]);
    var vals = { 'Date': m.date ? toDate_(m.date) || new Date() : new Date(), 'Type': type, 'SKU': p.sku, 'Product': p.name, 'Qty': signed,
      'Unit cost': cost, 'Unit price': type === 'Sale' || type === 'Customer return' ? price : '', 'Value': value,
      'Reference': clean_(m.reference, 80), 'Expiry date': type === 'Goods in' && exp ? exp : '', 'Supplier': clean_(m.supplier || (type === 'Goods in' ? p.supplier : ''), 80),
      'Entered by': clean_(m.by || 'Sheet', 60), 'Note': clean_(m.note, 200) };
    var row = new Array(M.sh.getLastColumn());
    for (var i = 0; i < row.length; i++) row[i] = '';
    Object.keys(vals).forEach(function (h) { if (M.map[h]) row[M.map[h] - 1] = safe_(vals[h]); });
    M.sh.appendRow(row);
    // the newest purchase price becomes the product's cost price
    if (type === 'Goods in' && num_(m.cost) > 0 && Math.abs(num_(m.cost) - p.cost) > 0.001) {
      var P = ensure_(T.PROD, COLS[T.PROD]);
      P.sh.getRange(p.row, P.map['Cost price']).setValue(num_(m.cost));
    }
    return { sku: p.sku, product: p.name, qty: signed, stock: r2_(stock + signed) };
  } finally { lock.releaseLock(); }
}

// Adds a product; SKU made automatically. p: { name, barcode, category, unit, cost, price, zone, supplier, level }
function addProduct_(p) {
  var name = clean_(p.name, 120);
  if (!name) throw new Error('Please write the product name.');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) throw new Error('The system is busy. Please try again in a moment.');
  try {
    var P = rows_(T.PROD), list = products_(), bc = String(p.barcode || '').replace(/\s/g, '');
    if (bc && list.some(function (x) { return x.barcode === bc; })) throw new Error('This barcode belongs to another product.');
    var cat = CATEGORIES.indexOf(p.category) > -1 ? p.category : 'Other';
    var sku = cleanSku_(p.sku) || makeSku_(cat, name, p.unit, nextSkuNumber_(P));
    if (list.some(function (x) { return x.sku === sku; })) throw new Error('This SKU exists already: ' + sku);
    var vals = { 'SKU': sku, 'Barcode': bc ? "'" + bc : '', 'Product': safe_(name), 'Category': cat, 'Unit': clean_(p.unit, 40),
      'Supplier': clean_(p.supplier, 80), 'Cost price': num_(p.cost) || '', 'Sell price': num_(p.price) || '', 'Zone': clean_(p.zone, 40),
      'Shelf place': clean_(p.place, 40), 'Reorder level': num_(p.level) || '', 'Reorder qty': num_(p.rqty) || '', 'Active': 'Yes' };
    var last = P.map['Active'], row = [];
    for (var i = 1; i <= last; i++) row.push('');
    Object.keys(vals).forEach(function (h) { if (P.map[h] && P.map[h] <= last) row[P.map[h] - 1] = vals[h]; });
    // first free row after the last typed product (the formula in row 2 must not count as a product)
    var r = 2;
    P.rows.forEach(function (x) { if (x.v.slice(0, last).some(function (c) { return c !== '' && c != null; })) r = x.row + 1; });
    P.sh.getRange(r, 1, 1, last).setValues([row]);       // never write into the formula columns
    return { sku: sku, name: name };
  } finally { lock.releaseLock(); }
}

// ================================================================== sales from the till
// Paste the till's daily export on the "Sales import" tab (Date, SKU or barcode, Product name, Qty, Price per unit),
// then menu › Book the sales import. Booked rows disappear; rows that do not match a product stay with a note.
function bookSalesImport() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) { ui_('The system is busy. Please try again in a moment.'); return { booked: 0, problems: 0 }; }
  var booked = 0, problems = 0;
  try {
    var I = rows_(T.IMP), list = products_(), M = ensure_(T.MOVE, COLS[T.MOVE]), add = [], keep = [], width = M.sh.getLastColumn();
    I.rows.forEach(function (r) {
      var code = String(r.get('SKU or barcode')).trim(), name = String(r.get('Product name')).trim(), qty = num_(r.get('Qty'));
      if (!code && !name && !qty) return;
      var p = findProduct_(list, code) || findProduct_(list, name);
      var problem = !p ? 'No product with this SKU, barcode or name. Add it on the Products tab, then book again.' :
        !(qty > 0) ? 'Quantity missing.' : qty > 100000 ? 'Quantity too large.' : '';
      if (problem) { problems++; var v = r.v.slice(); v[I.map['Problem'] - 1] = problem; keep.push(v); return; }
      var price = num_(r.get('Price per unit')) || p.price;
      var vals = { 'Date': toDate_(r.get('Date')) || new Date(), 'Type': 'Sale', 'SKU': p.sku, 'Product': p.name, 'Qty': -qty, 'Unit cost': p.cost,
        'Unit price': price, 'Value': r2_(qty * price), 'Reference': 'Till import', 'Entered by': 'Sales import' };
      var row = [];
      for (var i = 0; i < width; i++) row.push('');
      Object.keys(vals).forEach(function (h) { if (M.map[h]) row[M.map[h] - 1] = safe_(vals[h]); });
      add.push(row);
      booked++;
    });
    if (add.length) M.sh.getRange(M.sh.getLastRow() + 1, 1, add.length, width).setValues(add);   // one write for the whole day
    var n = I.sh.getLastRow();
    if (n > 1) I.sh.getRange(2, 1, n - 1, I.sh.getLastColumn()).clearContent();
    if (keep.length) I.sh.getRange(2, 1, keep.length, keep[0].length).setValues(keep);
  } finally { lock.releaseLock(); }
  refreshReports_(true);
  ui_(booked + ' sale line(s) booked.' + (problems ? '\n' + problems + ' line(s) need your help: see the Problem column on "' + T.IMP + '".' : ''));
  return { booked: booked, problems: problems };
}

// ================================================================== analysis (used by the lists, the dashboard and the summary)
function analyze_() {
  var cfg = settings_(), now = new Date(), DAY = 864e5, today = day_(now);
  var y = new Date(now.getTime() - DAY), yesterday = day_(y), month = today.slice(0, 7);
  var lastMonth = day_(new Date(now.getFullYear(), now.getMonth() - 1, 15)).slice(0, 7);
  var expDays = num_(cfg['Expiry warning (days)']) || 30, slowDays = num_(cfg['Slow mover (days without sale)']) || 60;
  var list = products_(), by = {};
  list.forEach(function (p) {
    by[p.sku] = { p: p, stock: 0, sold1: 0, sold7: 0, sold30: 0, rev7: 0, rev30: 0, cogs30: 0, revM: 0, cogsM: 0, lastSale: null, firstIn: null, batches: [] };
  });
  var M = rows_(T.MOVE);
  M.rows.forEach(function (r) {
    var k = by[cleanSku_(r.get('SKU'))];
    if (!k) return;
    var q = num_(r.get('Qty')), d = toDate_(r.get('Date')) || now, type = String(r.get('Type')), age = (now - d) / DAY;
    k.stock = r2_(k.stock + q);
    if (type === 'Sale') {
      var n = -q, rev = n * num_(r.get('Unit price')), cogs = n * (num_(r.get('Unit cost')) || k.p.cost);
      if (day_(d) === yesterday) k.sold1 += n;
      if (age <= 7) { k.sold7 += n; k.rev7 += rev; }
      if (age <= 30) { k.sold30 += n; k.rev30 += rev; k.cogs30 += cogs; }
      if (day_(d).slice(0, 7) === month) { k.revM += rev; k.cogsM += cogs; }
      if (!k.lastSale || d > k.lastSale) k.lastSale = d;
    }
    if (type === 'Goods in') {
      if (!k.firstIn || d < k.firstIn) k.firstIn = d;
      k.batches.push({ date: d, qty: q, expiry: toDate_(r.get('Expiry date')), ref: String(r.get('Reference')) });
    }
  });
  var out = { cfg: cfg, now: now, items: [], reorder: [], expiring: [], slow: [], zones: [], top: [] };
  var totals = { stockValue: 0, rev7: 0, rev30: 0, cogs30: 0, revM: 0, cogsM: 0 };
  Object.keys(by).forEach(function (sku) {
    var k = by[sku], p = k.p;
    k.value = r2_(Math.max(k.stock, 0) * p.cost);
    ['rev7', 'rev30', 'cogs30', 'revM', 'cogsM'].forEach(function (f) { k[f] = r2_(k[f]); totals[f] += k[f]; });
    totals.stockValue += k.value;
    out.items.push(k);
    if (!p.active) return;
    if (p.level > 0 && k.stock <= p.level) {
      var daily = k.sold30 / 30;
      out.reorder.push({ k: k, suggest: p.rqty > 0 ? p.rqty : Math.max(Math.ceil(p.level * 2 - k.stock), 1), daysLeft: daily > 0 ? Math.max(k.stock, 0) / daily : null });
    }
    // expiry: the newest deliveries are still on the shelf (first in, first out)
    var left = Math.max(k.stock, 0);
    k.batches.slice().sort(function (a, b) { return b.date - a.date; }).forEach(function (b) {
      var take = Math.min(left, Math.max(b.qty, 0));
      left -= take;
      if (take > 0 && b.expiry && (b.expiry - now) / DAY <= expDays) out.expiring.push({ k: k, qty: take, expiry: b.expiry, days: Math.ceil((b.expiry - now) / DAY), ref: b.ref });
    });
    var since = k.lastSale || k.firstIn;
    if (k.stock > 0 && since && (now - since) / DAY >= slowDays) out.slow.push({ k: k, days: Math.floor((now - since) / DAY) });
  });
  out.expiring.sort(function (a, b) { return a.expiry - b.expiry; });
  out.slow.sort(function (a, b) { return b.k.value - a.k.value; });
  out.top = out.items.filter(function (k) { return k.rev30 > 0; }).sort(function (a, b) { return b.rev30 - a.rev30; }).slice(0, 10);
  // floor zones: sales per metre of shelf
  var metres = {};
  values_(sheet_(T.ZONE)).forEach(function (r) { if (String(r[0]).trim()) metres[String(r[0]).trim()] = num_(r[1]); });
  var zr = {};
  out.items.forEach(function (k) { var z = k.p.zone || 'Other'; zr[z] = (zr[z] || 0) + k.rev30; });
  Object.keys(metres).concat(Object.keys(zr).filter(function (z) { return !(z in metres); })).forEach(function (z) {
    var rev = r2_(zr[z] || 0), m = metres[z] || 0;
    out.zones.push({ zone: z, metres: m, rev30: rev, perMetre: m > 0 ? r2_(rev / m) : null });
  });
  var costM = 0, costLast = 0;
  rows_(T.COST).rows.forEach(function (r) {
    var d = toDate_(r.get('Date'));
    if (!d) return;
    var mon = day_(d).slice(0, 7), a = num_(r.get('Amount'));
    if (mon === month) costM += a;
    if (mon === lastMonth) costLast += a;
  });
  Object.keys(totals).forEach(function (f) { totals[f] = r2_(totals[f]); });
  out.kpi = { products: list.filter(function (p) { return p.active; }).length, stockValue: totals.stockValue, lowStock: out.reorder.length,
    expiring: out.expiring.length, slow: out.slow.length, sales7: totals.rev7, sales30: totals.rev30,
    margin30: r2_(totals.rev30 - totals.cogs30), marginPct30: totals.rev30 > 0 ? Math.round((totals.rev30 - totals.cogs30) / totals.rev30 * 1000) / 10 : null,
    salesMonth: totals.revM, marginMonth: r2_(totals.revM - totals.cogsM), costsMonth: r2_(costM), costsLastMonth: r2_(costLast),
    profitMonth: r2_(totals.revM - totals.cogsM - costM), month: month, yesterday: yesterday };
  return out;
}

// ================================================================== lists and dashboard
function refreshReports() { refreshReports_(false); }
function refreshReports_(quiet) {
  var a = analyze_(), sup = {};
  values_(sheet_(T.SUP)).forEach(function (r) { if (String(r[0]).trim()) sup[String(r[0]).trim()] = r; });
  // Reorder, grouped by supplier
  var reo = [['Supplier', 'Contact', 'SKU', 'Product', 'Unit', 'Stock', 'Reorder level', 'Order', 'Days left', 'Cost price', 'Order value']];
  a.reorder.sort(function (x, y) { return (x.k.p.supplier || 'zzz').localeCompare(y.k.p.supplier || 'zzz') || x.k.p.name.localeCompare(y.k.p.name); })
    .forEach(function (o) {
      var p = o.k.p, s = sup[p.supplier];
      reo.push([p.supplier || '(no supplier)', s ? [s[2], s[3]].filter(String).join(' · ') : '', p.sku, p.name, p.unit, o.k.stock, p.level, o.suggest,
        o.daysLeft == null ? '' : Math.round(o.daysLeft), p.cost || '', p.cost ? r2_(p.cost * o.suggest) : '']);
    });
  writeTable_(T.REO, reo, 'Products at or below their reorder level. Updated ' + stamp_(a.now) + '.');
  var exp = [['Expiry date', 'Days left', 'SKU', 'Product', 'Qty on shelf (estimate)', 'Delivery reference', 'Shelf place', 'Value at cost']];
  a.expiring.forEach(function (e) {
    exp.push([day_(e.expiry), e.days < 0 ? 'EXPIRED' : e.days, e.k.p.sku, e.k.p.name, e.qty, e.ref, e.k.p.place, r2_(e.qty * e.k.p.cost)]);
  });
  writeTable_(T.EXP, exp, 'Goods that expire within ' + (num_(a.cfg['Expiry warning (days)']) || 30) + ' days (oldest deliveries are assumed sold first). Updated ' + stamp_(a.now) + '.');
  dashboard_(a);
  if (!quiet) ui_('Lists and dashboard are up to date.');
  return a;
}
function stamp_(d) { return Utilities.formatDate(d, TZ, 'dd.MM.yyyy HH:mm'); }
function eur_(n) { return n == null || n === '' ? '' : (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' €'; }
function writeTable_(name, rows, note) {
  var sh = sheet_(name);
  sh.clear();
  sh.getRange(1, 1).setValue(note);
  sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  try {
    sh.getRange(1, 1).setFontStyle('italic').setFontColor('#5b6a63');
    sh.getRange(2, 1, 1, rows[0].length).setFontWeight('bold').setFontColor('#ffffff').setBackground('#0E4D3A');
    sh.setFrozenRows(2);
  } catch (e) {}
}
function dashboard_(a) {
  var sh = sheet_(T.DASH), k = a.kpi, name = a.cfg['Shop name'] || 'My shop';
  sh.clear();
  var blocks = [[name + ' – Shop Manager', 'Updated ' + stamp_(a.now)], ['', ''],
    ['Active products', k.products], ['Stock value (at cost)', eur_(k.stockValue)], ['Products to reorder', k.lowStock],
    ['Deliveries expiring soon', k.expiring], ['Slow movers', k.slow], ['', ''],
    ['Sales last 7 days', eur_(k.sales7)], ['Sales last 30 days', eur_(k.sales30)],
    ['Gross margin last 30 days', eur_(k.margin30) + (k.marginPct30 == null ? '' : ' (' + String(k.marginPct30).replace('.', ',') + ' %)')], ['', ''],
    ['Sales this month', eur_(k.salesMonth)], ['Gross margin this month', eur_(k.marginMonth)], ['Costs this month', eur_(k.costsMonth)],
    ['Rough profit this month', eur_(k.profitMonth)], ['Costs last month', eur_(k.costsLastMonth)]];
  sh.getRange(1, 1, blocks.length, 2).setValues(blocks);
  var top = [['Top products (30 days)', 'Sold', 'Sales', 'Stock']];
  a.top.forEach(function (x) { top.push([x.p.name, x.sold30, eur_(x.rev30), x.stock]); });
  if (top.length === 1) top.push(['No sales booked yet', '', '', '']);
  sh.getRange(1, 4, top.length, 4).setValues(top);
  var z = [['Floor zone', 'Shelf metres', 'Sales 30 days', 'Sales per metre']];
  a.zones.forEach(function (x) { z.push([x.zone, x.metres || '', eur_(x.rev30), x.perMetre == null ? '' : eur_(x.perMetre)]); });
  var zr = top.length + 2;
  sh.getRange(zr, 4, z.length, 4).setValues(z);
  try {
    sh.getRange(1, 1, 1, 2).setFontWeight('bold').setFontSize(14).setFontColor('#0E4D3A');
    [1, zr].forEach(function (r) { sh.getRange(r, 4, 1, 4).setFontWeight('bold').setFontColor('#ffffff').setBackground('#0E4D3A'); });
    sh.setColumnWidth(1, 230); sh.setColumnWidth(2, 170); sh.setColumnWidth(4, 260);
  } catch (e) {}
}

// ================================================================== summary for the AfroKauf Hub (only with "Share summary" = Yes)
// What is shared: shop figures per product (stock, prices, units sold, sales), floor zones and totals. Never customer data.
function summaryPayload_(a) {
  var cfg = a.cfg, k = a.kpi;
  return { v: 1, shop: String(cfg['AfroKauf shop reference']).trim(), name: String(cfg['Shop name']), city: String(cfg['City']),
    date: k.yesterday, sentAt: new Date().toISOString(), version: VERSION,
    kpi: { products: k.products, stockValue: k.stockValue, lowStock: k.lowStock, expiring: k.expiring, slow: k.slow, sales7: k.sales7,
      sales30: k.sales30, margin30: k.margin30, marginPct30: k.marginPct30, costsMonth: k.costsMonth, profitMonth: k.profitMonth },
    products: a.items.filter(function (x) { return x.p.active; }).slice(0, 3000).map(function (x) {
      return { sku: x.p.sku, group: groupCode_(x.p.sku), name: x.p.name, cat: x.p.cat, unit: x.p.unit, zone: x.p.zone, stock: x.stock,
        cost: x.p.cost, price: x.p.price, sold1: x.sold1, sold30: x.sold30, rev30: x.rev30, low: x.p.level > 0 && x.stock <= x.p.level };
    }),
    zones: a.zones.map(function (z) { return { zone: z.zone, metres: z.metres, rev30: z.rev30 }; }) };
}
function sign_(body, key) {
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature(body, String(key)));
}
function sendSummary() { var r = sendSummary_(); ui_(r.message); }
function sendSummary_(a) {
  var cfg = settings_(), log = ensure_(T.LOG, COLS[T.LOG]);
  var write = function (result, figures) { log.sh.appendRow([new Date(), result, figures || '']); return { ok: /^Sent/.test(result), message: result }; };
  if (!/^(yes|ja|oui)$/i.test(String(cfg['Share summary with AfroKauf']).trim())) return write('Not sent: "Share summary with AfroKauf" is No.');
  var hub = String(cfg['AfroKauf Hub address']).trim(), key = String(cfg['AfroKauf Hub key']).trim(), ref = String(cfg['AfroKauf shop reference']).trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(hub) || !key || !ref) return write('Not sent: Hub address, Hub key or shop reference missing in Settings.');
  a = a || analyze_();
  var payload = summaryPayload_(a), body = JSON.stringify(payload);
  var figures = payload.products.length + ' products, stock value ' + eur_(payload.kpi.stockValue) + ', sales 30 days ' + eur_(payload.kpi.sales30);
  try {
    var res = UrlFetchApp.fetch(hub, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ shop: ref, body: body, sig: sign_(body, key) }) });
    var out = {};
    try { out = JSON.parse(res.getContentText()); } catch (e) {}
    return write(out.ok ? 'Sent' : 'Not accepted by the Hub: ' + (out.error || 'HTTP ' + res.getResponseCode()), figures);
  } catch (e) {
    return write('Not sent: ' + e.message, figures);
  }
}
function showShared() {
  var p = summaryPayload_(analyze_()), cfg = settings_();
  var html = '<div style="font:14px Arial,sans-serif;line-height:1.5"><p><b>Sharing is ' +
    (/^(yes|ja|oui)$/i.test(String(cfg['Share summary with AfroKauf']).trim()) ? 'ON' : 'OFF') + '.</b> Change it on the Settings tab.</p>' +
    '<p>This is exactly what would be sent tonight: totals, and per product the stock, prices, units sold and sales. No customer data.</p>' +
    '<pre style="font-size:11px;background:#f4f1ea;padding:10px;white-space:pre-wrap">' + esc_(JSON.stringify(p, null, 1).slice(0, 20000)) + '</pre></div>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(720).setHeight(560), 'What is shared with AfroKauf');
}

// nightly (trigger, 1 am): lists, dashboard, summary
function nightly() {
  var a = refreshReports_(true);
  sendSummary_(a);
}

// ================================================================== phone app (web app)
function doGet() {
  return HtmlService.createHtmlOutputFromFile('App').setTitle('AfroKauf Shop Manager')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}
function showAppLink() {
  var url = String(settings_()['Phone app address'] || '').trim();
  var html = url ? '<p style="font:14px Arial">Open this on your phone and add it to the home screen:</p><p><a href="' + esc_(url) + '" target="_blank">' + esc_(url) + '</a></p>' +
    '<p style="font:13px Arial;color:#555">Staff need the Staff PIN from Settings.</p>' :
    '<p style="font:14px Arial">First publish the app: Deploy › New deployment › Web app (Execute as: Me, Who has access: Anyone). ' +
    'Then paste the address (ends in /exec) into Settings › "Phone app address".</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(480).setHeight(200), 'Phone app');
}
// QR code for the AfroKauf Android app: the app scans it once and then always opens this shop's phone app
function showAppQr() {
  var url = String(settings_()['Phone app address'] || '').trim();
  if (!/^https:\/\/script\.google\.com\/(a\/[\w.-]+\/)?macros\/s\/[\w-]+\/exec$/.test(url)) { showAppLink(); return; }
  var html = '<div style="font:14px Arial,sans-serif;line-height:1.5;text-align:center">' +
    '<p>On the phone: open the <b>AfroKauf Shop</b> app › <b>Scan the QR code</b>.</p>' +
    '<div id="qr" style="display:inline-block;padding:10px;background:#fff"></div>' +
    '<p style="font-size:12px;color:#555;word-break:break-all">' + esc_(url) + '</p>' +
    '<p style="font-size:12px;color:#555">Staff still need the Staff PIN. Do not post this code publicly.</p></div>' +
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>' +
    '<script>try{var q=qrcode(0,"M");q.addData(' + JSON.stringify(url).replace(/</g, '\\u003c') + ');q.make();' +
    'document.getElementById("qr").innerHTML=q.createSvgTag({cellSize:5,margin:2});}catch(e){document.getElementById("qr").textContent="Copy the address below into the app.";}</script>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(420).setHeight(470), 'Connect the Android app');
}

// every app call checks the PIN on the server; 5 wrong PINs lock the app for 10 minutes
function pin_(pin) {
  var cfg = settings_(), want = String(cfg['Staff PIN (phone app)'] || '').trim(), cache = CacheService.getScriptCache();
  if (!/^\d{4,8}$/.test(want)) throw new Error('The owner must set a Staff PIN (4 to 8 digits) on the Settings tab first.');
  var fails = parseInt(cache.get('pinfails') || '0', 10);
  if (fails >= 5) throw new Error('Too many wrong PINs. Please wait 10 minutes.');
  if (String(pin || '').trim() !== want) { cache.put('pinfails', String(fails + 1), 600); throw new Error('Wrong PIN.'); }
  return cfg;
}
function appStart(pin) {
  var cfg = pin_(pin);
  return { shop: String(cfg['Shop name'] || 'Shop Manager'), types: TYPES, categories: CATEGORIES, zones: zoneNames_(),
    suppliers: values_(sheet_(T.SUP)).map(function (r) { return String(r[0]).trim(); }).filter(String) };
}
function appFind(pin, code) {
  pin_(pin);
  var list = products_(), q = String(code || '').trim(), hit = findProduct_(list, q), stock = stockMap_();
  var res = hit ? [hit] : list.filter(function (p) { return q.length >= 2 && (p.name.toLowerCase().indexOf(q.toLowerCase()) > -1 || p.sku.indexOf(q.toUpperCase()) > -1); }).slice(0, 15);
  return res.map(function (p) {
    return { sku: p.sku, barcode: p.barcode, name: p.name, unit: p.unit, price: p.price, cost: p.cost, place: p.place, zone: p.zone,
      supplier: p.supplier, stock: stock[p.sku] || 0, level: p.level };
  });
}
function appBook(pin, m) {
  pin_(pin);
  m = m || {};
  m.by = 'Phone app';
  return bookMovement_(m);
}
function appAddProduct(pin, p) {
  pin_(pin);
  return addProduct_(p || {});
}
