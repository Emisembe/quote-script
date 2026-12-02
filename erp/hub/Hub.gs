/**
 * AfroKauf Hub – receives the nightly summaries of the shops' Shop Managers and shows the whole network
 * (pilot version). Only shops that share (their own choice, written in the membership terms) send data;
 * every summary is signed with the shop's own key, so nobody can send figures in a shop's name.
 *
 * Install: new Google Sheet "AfroKauf Hub" › Extensions › Apps Script › paste this file as Code.gs › run setup ›
 * Deploy › New deployment › Web app (Execute as: Me, Who has access: Anyone) › paste the /exec address in Settings.
 * Add each shop with menu › Add a shop: it makes the shop's key; type the Hub address and key into the shop's Settings.
 */
var VERSION = '1.0';
var TZ = 'Europe/Berlin';
var H = { SET: 'Settings', SHOPS: 'Shops', NET: 'Network', DAILY: 'Daily', STOCK: 'Stock now', ZONES: 'Zones now',
  PRICES: 'Price comparison', TOP: 'Top products', ALERTS: 'Alerts', LOG: 'Log' };
var HC = {};
HC[H.SHOPS] = ['Shop reference', 'Shop name', 'City', 'Key', 'Status', 'Last summary', 'Last result', 'Products', 'Notes'];
HC[H.DAILY] = ['Date', 'Shop reference', 'Shop name', 'City', 'Products', 'Stock value', 'To reorder', 'Expiring', 'Slow movers',
  'Sales 7 days', 'Sales 30 days', 'Margin 30 days', 'Margin %', 'Costs this month', 'Profit this month', 'Received'];
HC[H.STOCK] = ['Shop reference', 'Shop name', 'City', 'SKU', 'Group code', 'Product', 'Category', 'Unit', 'Zone', 'Stock', 'Cost price',
  'Sell price', 'Sold yesterday', 'Sold 30 days', 'Sales 30 days', 'Reorder', 'Updated'];
HC[H.ZONES] = ['Shop reference', 'Shop name', 'Zone', 'Shelf metres', 'Sales 30 days', 'Sales per metre', 'Updated'];
HC[H.LOG] = ['Received', 'Shop reference', 'Result', 'Details'];
var HSETTINGS = [
  ['Hub name', 'AfroKauf Hub', ''],
  ['Owner email', '', 'The morning overview is sent here.'],
  ['Hub address (this web app)', '', 'Paste the /exec address after Deploy. Shops type it into their Settings.'],
  ['Silent after (days)', 2, 'A shop that has not reported for this many days appears under Alerts.'],
  ['Morning email', 'Yes', 'Yes = a short overview every morning.'],
  ['Version', VERSION, '']
];

// ================================================================== menu and setup
function onOpen() {
  SpreadsheetApp.getUi().createMenu('AfroKauf Hub')
    .addItem('Refresh the network view', 'refreshNetwork')
    .addItem('Add a shop (makes its key)', 'addShop')
    .addSeparator()
    .addItem('Set up / update the tabs', 'setup')
    .addToUi();
}
function setup() {
  var ss = SpreadsheetApp.getActive();
  [H.NET, H.ALERTS, H.PRICES, H.TOP, H.SHOPS, H.DAILY, H.STOCK, H.ZONES, H.LOG, H.SET].forEach(function (n) { sh_(n); });
  var s = ensure_(H.SET, ['Setting', 'Value', 'Help']), have = {};
  vals_(s.sh).forEach(function (r) { have[String(r[0]).trim()] = true; });
  HSETTINGS.forEach(function (x) { if (!have[x[0]]) s.sh.appendRow(x); });
  Object.keys(HC).forEach(function (n) { ensure_(n, HC[n]); });
  try {
    var sp = ensure_(H.SHOPS, HC[H.SHOPS]);
    sp.sh.getRange(2, sp.map['Status'], 499, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Active', 'Paused'], true).build());
  } catch (e) {}
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'morning') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('morning').timeBased().everyDays(1).atHour(6).inTimezone(TZ).create();
  refreshNetwork_();
  ss.setActiveSheet(ss.getSheetByName(H.SET));
  ui_('The Hub is ready.\n\n1. Deploy › New deployment › Web app (Execute as: Me, Who has access: Anyone).\n2. Paste the /exec address in Settings.\n' +
    '3. Menu › Add a shop for each pilot shop and type its Hub address and key into the shop\'s Settings.');
}

// ================================================================== helpers
function sh_(n) { var ss = SpreadsheetApp.getActive(); return ss.getSheetByName(n) || ss.insertSheet(n); }
function headerMap_(sh) {
  var map = {}, last = sh.getLastColumn();
  if (!last) return map;
  sh.getRange(1, 1, 1, last).getValues()[0].forEach(function (h, i) { h = String(h).trim(); if (h && !map[h]) map[h] = i + 1; });
  return map;
}
function ensure_(name, cols) {
  var sh = sh_(name), map = headerMap_(sh);
  cols.forEach(function (c) { if (!map[c]) { var col = sh.getLastColumn() + 1; sh.getRange(1, col).setValue(c); map[c] = col; } });
  try { sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setFontColor('#ffffff').setBackground('#0E4D3A'); sh.setFrozenRows(1); } catch (e) {}
  return { sh: sh, map: map };
}
function vals_(sh) { var r = sh.getLastRow(), c = sh.getLastColumn(); return r < 2 || !c ? [] : sh.getRange(2, 1, r - 1, c).getValues(); }
function objs_(name) {
  var e = ensure_(name, HC[name] || []), map = e.map;
  return vals_(e.sh).map(function (v, i) { return { row: i + 2, v: v, get: function (h) { return map[h] ? v[map[h] - 1] : ''; } }; });
}
function num_(v) { var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(n) ? 0 : n; }
function r2_(n) { return Math.round(n * 100) / 100; }
// a date cell may come back as a Date (Sheets turns "2026-12-01" into a date) or as text: always compare as yyyy-MM-dd
function dkey_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function cfg_() {
  var out = {};
  vals_(sh_(H.SET)).forEach(function (r) { var k = String(r[0]).trim(); if (k) out[k] = r[1]; });
  HSETTINGS.forEach(function (x) { if (out[x[0]] === '' || out[x[0]] == null) out[x[0]] = x[1]; });
  return out;
}
function txt_(s, max) { s = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 120); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function eur_(n) { return (Math.round(num_(n) * 100) / 100).toFixed(2).replace('.', ',') + ' €'; }
function stamp_(d) { return Utilities.formatDate(d, TZ, 'dd.MM.yyyy HH:mm'); }
function ui_(m) { try { SpreadsheetApp.getUi().alert(m); } catch (e) { console.log(m); } }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function log_(ref, result, details) { ensure_(H.LOG, HC[H.LOG]).sh.appendRow([new Date(), txt_(ref, 40), result, txt_(details, 300)]); }
// the same signature the Shop Manager makes: HMAC-SHA256 of the body with the shop's key, Base64
function sign_(body, key) { return Utilities.base64Encode(Utilities.computeHmacSha256Signature(body, String(key))); }
function sameSig_(a, b) { a = String(a || ''); b = String(b || ''); if (a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// ================================================================== shops
function addShop() {
  var ui = SpreadsheetApp.getUi();
  var a = ui.prompt('Add a shop', 'Shop reference from the AfroKauf sign-up (AK-...), shop name and city, separated by | \ne.g. AK-LTA-20261121-015412-347 | Lagos Taste Afroshop | Frankfurt', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var parts = a.getResponseText().split('|').map(function (x) { return x.trim(); });
  var res = addShop_(parts[0], parts[1], parts[2]);
  var cfg = cfg_();
  var html = '<div style="font:14px Arial,sans-serif;line-height:1.5"><p>Type these two values into the Settings tab of <b>' + res.name.replace(/</g, '&lt;') + '</b>\'s Shop Manager:</p>' +
    '<p>AfroKauf Hub address:<br><code>' + (String(cfg['Hub address (this web app)'] || '(deploy the Hub first and paste its address in Settings)')).replace(/</g, '&lt;') + '</code></p>' +
    '<p>AfroKauf Hub key:<br><code style="font-size:15px">' + res.key + '</code></p>' +
    '<p>Then the shop sets "Share summary with AfroKauf" to Yes (after signing the membership terms). Keep the key private.</p></div>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(560).setHeight(320), 'Shop added');
}
function addShop_(ref, name, city) {
  ref = String(ref || '').trim().toUpperCase();
  if (!/^AK-[A-Z0-9-]{3,60}$/.test(ref)) throw new Error('Please use the shop reference from the sign-up (AK-...).');
  var S = ensure_(H.SHOPS, HC[H.SHOPS]);
  if (objs_(H.SHOPS).some(function (r) { return String(r.get('Shop reference')).toUpperCase() === ref; })) throw new Error('This shop is already on the Shops tab.');
  var key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
  var row = [];
  for (var i = 0; i < S.sh.getLastColumn(); i++) row.push('');
  var put = function (h, v) { row[S.map[h] - 1] = v; };
  put('Shop reference', ref); put('Shop name', txt_(name || ref, 80)); put('City', txt_(city, 60)); put('Key', key); put('Status', 'Active');
  S.sh.appendRow(row);
  return { ref: ref, name: name || ref, key: key };
}

// ================================================================== receiving a summary
function doPost(e) {
  var raw = e && e.postData ? e.postData.contents : '', req = {};
  try { req = JSON.parse(raw); } catch (x) { return json_({ ok: false, error: 'Not JSON.' }); }
  var ref = String(req.shop || '').trim().toUpperCase();
  try {
    var r = receive_(ref, String(req.body || ''), String(req.sig || ''));
    log_(ref, 'OK', r);
    return json_({ ok: true });
  } catch (err) {
    log_(ref, 'Refused', err.message);
    return json_({ ok: false, error: err.message });
  }
}
function receive_(ref, body, sig) {
  if (!body || body.length > 3000000) throw new Error('Summary missing or too large.');
  var shop = objs_(H.SHOPS).filter(function (r) { return String(r.get('Shop reference')).toUpperCase() === ref; })[0];
  if (!shop) throw new Error('Unknown shop.');
  if (String(shop.get('Status')) !== 'Active') throw new Error('Shop is paused on the Hub.');
  if (!sameSig_(sign_(body, shop.get('Key')), sig)) throw new Error('Wrong signature (check the Hub key in the shop\'s Settings).');
  var p = JSON.parse(body);
  if (String(p.shop || '').toUpperCase() !== ref) throw new Error('Shop reference does not match.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.date || ''))) throw new Error('Date missing.');
  var sent = Date.parse(p.sentAt || '');
  if (!(sent > 0) || Math.abs(Date.now() - sent) > 3 * 864e5) throw new Error('Summary is too old or has a wrong time (check the shop computer clock).');
  var now = new Date(), name = txt_(p.name || shop.get('Shop name'), 80), city = txt_(p.city || shop.get('City'), 60), k = p.kpi || {};
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    // Daily: one row per shop and day (a second summary for the same day replaces the first)
    var D = ensure_(H.DAILY, HC[H.DAILY]), d = {
      'Date': p.date, 'Shop reference': ref, 'Shop name': name, 'City': city, 'Products': num_(k.products), 'Stock value': num_(k.stockValue),
      'To reorder': num_(k.lowStock), 'Expiring': num_(k.expiring), 'Slow movers': num_(k.slow), 'Sales 7 days': num_(k.sales7),
      'Sales 30 days': num_(k.sales30), 'Margin 30 days': num_(k.margin30), 'Margin %': k.marginPct30 == null ? '' : num_(k.marginPct30),
      'Costs this month': num_(k.costsMonth), 'Profit this month': num_(k.profitMonth), 'Received': now };
    var drow = new Array(D.sh.getLastColumn()).join('|').split('|');
    Object.keys(d).forEach(function (h) { drow[D.map[h] - 1] = d[h]; });
    var hit = objs_(H.DAILY).filter(function (r) { return dkey_(r.get('Date')) === p.date && String(r.get('Shop reference')).toUpperCase() === ref; })[0];
    if (hit) D.sh.getRange(hit.row, 1, 1, drow.length).setValues([drow]); else D.sh.appendRow(drow);
    // Stock now and Zones now: this shop's rows are replaced by the new ones
    var stock = (Array.isArray(p.products) ? p.products : []).slice(0, 5000).map(function (x) {
      return { 'Shop reference': ref, 'Shop name': name, 'City': city, 'SKU': txt_(x.sku, 40), 'Group code': txt_(x.group, 40), 'Product': txt_(x.name),
        'Category': txt_(x.cat, 40), 'Unit': txt_(x.unit, 40), 'Zone': txt_(x.zone, 40), 'Stock': num_(x.stock), 'Cost price': num_(x.cost),
        'Sell price': num_(x.price), 'Sold yesterday': num_(x.sold1), 'Sold 30 days': num_(x.sold30), 'Sales 30 days': num_(x.rev30),
        'Reorder': x.low ? 'Yes' : '', 'Updated': now };
    });
    replaceShop_(H.STOCK, ref, stock);
    var zones = (Array.isArray(p.zones) ? p.zones : []).slice(0, 100).map(function (z) {
      var m = num_(z.metres), rev = num_(z.rev30);
      return { 'Shop reference': ref, 'Shop name': name, 'Zone': txt_(z.zone, 40), 'Shelf metres': m || '', 'Sales 30 days': rev,
        'Sales per metre': m > 0 ? r2_(rev / m) : '', 'Updated': now };
    });
    replaceShop_(H.ZONES, ref, zones);
    var S = ensure_(H.SHOPS, HC[H.SHOPS]);
    S.sh.getRange(shop.row, S.map['Last summary']).setValue(now);
    S.sh.getRange(shop.row, S.map['Last result']).setValue('OK ' + p.date);
    S.sh.getRange(shop.row, S.map['Products']).setValue(stock.length);
  } finally { lock.releaseLock(); }
  return stock.length + ' products, ' + p.date;
}
function replaceShop_(name, ref, objects) {
  var E = ensure_(name, HC[name]), width = E.sh.getLastColumn(), col = E.map['Shop reference'] - 1;
  var keep = vals_(E.sh).filter(function (v) { return String(v[col]).toUpperCase() !== ref; });
  objects.forEach(function (o) { var row = new Array(width).join('|').split('|'); Object.keys(o).forEach(function (h) { if (E.map[h]) row[E.map[h] - 1] = o[h]; }); keep.push(row); });
  var last = E.sh.getLastRow();
  if (last > 1) E.sh.getRange(2, 1, last - 1, width).clearContent();
  if (keep.length) E.sh.getRange(2, 1, keep.length, width).setValues(keep);
}

// ================================================================== network view
function refreshNetwork() { refreshNetwork_(); ui_('The network view is up to date.'); }
function refreshNetwork_() {
  var cfg = cfg_(), now = new Date(), silentDays = num_(cfg['Silent after (days)']) || 2;
  var shops = objs_(H.SHOPS), daily = objs_(H.DAILY), stock = objs_(H.STOCK), zones = objs_(H.ZONES);
  var latest = {};
  daily.forEach(function (r) { var ref = String(r.get('Shop reference')).toUpperCase(), d = dkey_(r.get('Date')); if (!latest[ref] || d > latest[ref].d) latest[ref] = { d: d, r: r }; });
  // 1. Network: totals and one line per shop
  var tot = { stock: 0, s7: 0, s30: 0, m30: 0, reorder: 0, exp: 0, reporting: 0 }, active = 0, silent = [];
  var lines = [['Shop', 'City', 'Status', 'Last summary', 'Days silent', 'Products', 'Stock value', 'Sales 7 days', 'Sales 30 days', 'Margin %', 'To reorder', 'Expiring', 'Slow movers']];
  shops.forEach(function (s) {
    var ref = String(s.get('Shop reference')).toUpperCase(), st = String(s.get('Status')), L = latest[ref], last = s.get('Last summary');
    var days = last instanceof Date ? Math.floor((now - last) / 864e5) : null;
    if (st === 'Active') { active++; if (days == null || days >= silentDays) silent.push([s.get('Shop name'), days == null ? 'never' : days + ' days']); }
    var g = function (h) { return L ? L.r.get(h) : ''; };
    if (L && days != null && days < silentDays) {
      tot.reporting++; tot.stock += num_(g('Stock value')); tot.s7 += num_(g('Sales 7 days')); tot.s30 += num_(g('Sales 30 days'));
      tot.m30 += num_(g('Margin 30 days')); tot.reorder += num_(g('To reorder')); tot.exp += num_(g('Expiring'));
    }
    lines.push([s.get('Shop name'), s.get('City'), st, L ? L.d : '', days == null ? '' : days, g('Products'), g('Stock value') === '' ? '' : eur_(g('Stock value')),
      g('Sales 7 days') === '' ? '' : eur_(g('Sales 7 days')), g('Sales 30 days') === '' ? '' : eur_(g('Sales 30 days')), g('Margin %'),
      g('To reorder'), g('Expiring'), g('Slow movers')]);
  });
  var kpi = [[cfg['Hub name'] + ' – network', 'Updated ' + stamp_(now)], ['', ''], ['Active shops', active], ['Reporting (last ' + silentDays + ' days)', tot.reporting],
    ['Stock value in the network', eur_(tot.stock)], ['Sales last 7 days', eur_(tot.s7)], ['Sales last 30 days', eur_(tot.s30)],
    ['Gross margin last 30 days', eur_(tot.m30) + (tot.s30 > 0 ? ' (' + String(Math.round(tot.m30 / tot.s30 * 1000) / 10).replace('.', ',') + ' %)' : '')],
    ['Products to reorder', tot.reorder], ['Deliveries expiring soon', tot.exp]];
  var N = sh_(H.NET);
  N.clear();
  N.getRange(1, 1, kpi.length, 2).setValues(kpi);
  N.getRange(kpi.length + 2, 1, lines.length, lines[0].length).setValues(lines);
  style_(N, kpi.length + 2, lines[0].length);
  try { N.getRange(1, 1).setFontWeight('bold').setFontSize(14).setFontColor('#0E4D3A'); } catch (e) {}
  // 2. Top products (by group code = the same product in every shop)
  var grp = {};
  stock.forEach(function (r) {
    var gcode = String(r.get('Group code')) || String(r.get('SKU')); if (!gcode) return;
    var g = grp[gcode] = grp[gcode] || { name: String(r.get('Product')), unit: String(r.get('Unit')), shops: {}, sold30: 0, rev30: 0, stock: 0, costs: [] };
    g.shops[String(r.get('Shop name'))] = num_(r.get('Cost price'));
    g.sold30 += num_(r.get('Sold 30 days')); g.rev30 += num_(r.get('Sales 30 days')); g.stock += num_(r.get('Stock'));
    if (num_(r.get('Cost price')) > 0) g.costs.push({ shop: String(r.get('Shop name')), cost: num_(r.get('Cost price')), sold30: num_(r.get('Sold 30 days')) });
  });
  var top = [['Group code', 'Product', 'Unit', 'Shops', 'Sold 30 days', 'Sales 30 days', 'Stock in network']];
  Object.keys(grp).sort(function (a, b) { return grp[b].rev30 - grp[a].rev30; }).slice(0, 200).forEach(function (c) {
    var g = grp[c]; top.push([c, g.name, g.unit, Object.keys(g.shops).length, g.sold30, eur_(g.rev30), g.stock]);
  });
  table_(H.TOP, top, 'What sells in the network (same product = same group code in every shop). Updated ' + stamp_(now) + '.');
  // 3. Price comparison: the same product bought at different prices = joint buying
  var pc = [['Group code', 'Product', 'Unit', 'Shops', 'Lowest cost', 'Shop with lowest', 'Highest cost', 'Shop with highest', 'Average cost', 'Spread %', 'Sold 30 days', 'Possible saving / month']];
  Object.keys(grp).map(function (c) {
    var g = grp[c]; if (g.costs.length < 2) return null;
    var lo = g.costs.reduce(function (a, b) { return b.cost < a.cost ? b : a; }), hi = g.costs.reduce(function (a, b) { return b.cost > a.cost ? b : a; });
    var avg = g.costs.reduce(function (a, b) { return a + b.cost; }, 0) / g.costs.length;
    return { c: c, g: g, lo: lo, hi: hi, avg: avg, spread: lo.cost > 0 ? (hi.cost - lo.cost) / lo.cost * 100 : 0, saving: g.costs.reduce(function (t, c) { return t + (c.cost - lo.cost) * c.sold30; }, 0) };   // each shop's units at the lowest price
  }).filter(Boolean).sort(function (a, b) { return b.saving - a.saving; }).slice(0, 300).forEach(function (x) {
    pc.push([x.c, x.g.name, x.g.unit, x.g.costs.length, eur_(x.lo.cost), x.lo.shop, eur_(x.hi.cost), x.hi.shop, eur_(x.avg), Math.round(x.spread), x.g.sold30, eur_(x.saving)]);
  });
  table_(H.PRICES, pc, 'Same product, different purchase prices: candidates for joint buying (saving if everyone paid the lowest price). Updated ' + stamp_(now) + '.');
  // 4. Alerts
  var al = [['Type', 'Shop', 'Product', 'Details']];
  silent.forEach(function (s) { al.push(['Shop silent', s[0], '', 'No summary for ' + s[1]]); });
  stock.forEach(function (r) {
    var st = num_(r.get('Stock'));
    if (st <= 0) al.push(['Sold out', r.get('Shop name'), r.get('Product'), 'Stock ' + st + ': check that the website shows "Sold out" (' + r.get('SKU') + ')']);
    else if (String(r.get('Reorder')) === 'Yes') al.push(['Reorder', r.get('Shop name'), r.get('Product'), 'Stock ' + st]);
  });
  Object.keys(latest).forEach(function (ref) { var L = latest[ref]; if (num_(L.r.get('Expiring')) > 0) al.push(['Expiring', L.r.get('Shop name'), '', L.r.get('Expiring') + ' deliveries expire soon']); });
  table_(H.ALERTS, al, 'Things to look at today. Updated ' + stamp_(now) + '.');
  // 5. Floor space: network average per zone, on the Network tab
  var zs = {};
  zones.forEach(function (r) { var z = String(r.get('Zone')); var o = zs[z] = zs[z] || { m: 0, rev: 0 }; o.m += num_(r.get('Shelf metres')); o.rev += num_(r.get('Sales 30 days')); });
  var zl = [['Floor zone (network)', 'Shelf metres', 'Sales 30 days', 'Sales per metre']];
  Object.keys(zs).sort(function (a, b) { return zs[b].rev - zs[a].rev; }).forEach(function (z) { zl.push([z, zs[z].m, eur_(zs[z].rev), zs[z].m > 0 ? eur_(zs[z].rev / zs[z].m) : '']); });
  var zr = kpi.length + lines.length + 4;
  N.getRange(zr, 1, zl.length, 4).setValues(zl);
  style_(N, zr, 4);
  return { kpi: tot, active: active, silent: silent, alerts: al.length - 1, prices: pc.length - 1 };
}
function table_(name, rows, note) {
  var s = sh_(name);
  s.clear();
  s.getRange(1, 1).setValue(note);
  s.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  style_(s, 2, rows[0].length);
  try { s.getRange(1, 1).setFontStyle('italic').setFontColor('#5b6a63'); s.setFrozenRows(2); } catch (e) {}
}
function style_(s, row, width) { try { s.getRange(row, 1, 1, width).setFontWeight('bold').setFontColor('#ffffff').setBackground('#0E4D3A'); } catch (e) {} }

// morning (trigger, 6 am, after the shops sent their summaries at night): view + short email
function morning() {
  var r = refreshNetwork_(), cfg = cfg_(), to = String(cfg['Owner email'] || '').trim();
  if (!to || !/^(yes|ja)$/i.test(String(cfg['Morning email']).trim())) return r;
  var body = 'Good morning,\n\n' + r.active + ' active shops, ' + r.kpi.reporting + ' reported in time.\n' +
    'Sales last 7 days: ' + eur_(r.kpi.s7) + '\nSales last 30 days: ' + eur_(r.kpi.s30) + '\nStock value: ' + eur_(r.kpi.stock) + '\n' +
    'Products to reorder: ' + r.kpi.reorder + '\nAlerts: ' + r.alerts + '\nJoint-buying candidates: ' + r.prices + '\n' +
    (r.silent.length ? '\nSilent shops: ' + r.silent.map(function (s) { return s[0] + ' (' + s[1] + ')'; }).join(', ') + '\n' : '') +
    '\nOpen the Hub: ' + SpreadsheetApp.getActive().getUrl() + '\n';
  MailApp.sendEmail({ to: to, subject: cfg['Hub name'] + ': morning overview', body: body });
  return r;
}
