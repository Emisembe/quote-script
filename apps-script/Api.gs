/**
 * Cooperative Manager: the API the phone app talks to.
 *
 * Deploy as a web app (Execute as: Me, Who has access: Anyone). The app sends
 * a POST with a JSON body {action, ...}; the reply is JSON {ok, ...}.
 *
 * Actions: ping, login {id, pin, device}, data {token}, sync {token, ops[]}, logout {token}.
 * Every op carries an opId made on the phone; an op that was already saved is
 * skipped, so sending the same queue twice never creates duplicates.
 */

function doGet() {
  return json_({ ok: true, app: 'Cooperative Manager API', version: APP_VERSION, time: new Date().toISOString() });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e && e.postData ? e.postData.contents : '{}'); }
  catch (err) { return json_({ ok: false, message: 'The request could not be read.' }); }
  try { return json_(handleRequest_(req || {})); }
  catch (err) { return json_({ ok: false, message: String(err && err.message ? err.message : err) }); }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function handleRequest_(req) {
  switch (req.action) {
    case 'ping': return { ok: true, version: APP_VERSION, coop: getSetting_('Cooperative Name', '') };
    case 'login': return login_(req);
    case 'data': {
      var v = verifyToken_(req.token);
      return v.ok ? { ok: true, data: memberData_(v.person) } : v;
    }
    case 'sync': return sync_(req);
    case 'logout': {
      var t = verifyToken_(req.token);
      if (t.ok) setCell_(TABS.DEVICES, t.deviceRow, 'Status', 'Logged out');
      return { ok: true };
    }
    default: return { ok: false, message: 'Unknown action.' };
  }
}

function login_(req) {
  var v = verifyPin_(req.id, req.pin);
  if (!v.ok) return v;
  var token = issueToken_(v.person.id, req.device || 'Phone');
  return { ok: true, token: token, data: memberData_(v.person) };
}

// ---- what a member sees ------------------------------------------------------------
function catalog_() {
  var fields = readTable_(TABS.FIELDS);
  var products = readTable_(TABS.PRODUCTS).filter(function (p) { return yes_(p['Active']); }).map(function (p) {
    var code = String(p['Code']).trim().toUpperCase();
    return {
      code: code, name: String(p['Name']), unit: String(p['Unit'] || 'animals'),
      saleUnit: String(p['Sale Unit'] || 'head').toLowerCase() === 'kg' ? 'kg' : 'head',
      cycleDays: num_(p['Cycle Days']), targetWeight: num_(p['Target Weight (kg)']), organic: yes_(p['Organic']),
      fields: fields.filter(function (f) { return String(f['Product Code']).trim().toUpperCase() === code; })
        .sort(function (a, b) { return num_(a['Order']) - num_(b['Order']); })
        .map(function (f) {
          return {
            key: String(f['Field Key']).trim(), label: String(f['Label']), type: String(f['Type'] || 'number').toLowerCase(),
            unit: String(f['Unit'] || ''), required: yes_(f['Required']),
            options: String(f['Options'] || '').split('|').map(function (s) { return s.trim(); }).filter(String)
          };
        })
    };
  });
  var inputs = readTable_(TABS.INPUTS).filter(function (i) { return yes_(i['Active']); }).map(function (i) {
    return {
      code: String(i['Code']).trim().toUpperCase(), name: String(i['Name']), unit: String(i['Unit']),
      price: num_(i['Unit Price']), organic: yes_(i['Organic Approved']),
      products: String(i['Product Codes'] || '').toUpperCase().split(/[,;\s]+/).filter(String)
    };
  });
  return { products: products, inputs: inputs };
}

function batchView_(b) {
  return {
    id: String(b['Batch ID']), product: String(b['Product']), startDate: fmtDate_(b['Start Date']), startQty: num_(b['Start Qty']),
    expectedReady: fmtDate_(b['Expected Ready']), status: String(b['Status']), currentQty: num_(b['Current Qty']),
    avgWeight: num_(b['Latest Avg Weight (kg)']), weightDate: fmtDate_(b['Weight Date']), feedKg: num_(b['Total Feed (kg)']),
    deaths: num_(b['Deaths']), harvested: num_(b['Harvested Qty']), notes: String(b['Notes'] || '')
  };
}

function memberData_(person) {
  var me = person.id.toUpperCase();
  var mine = function (r) { return String(r['Member ID']).toUpperCase() === me; };
  var cat = catalog_();
  var allowed = person.products.length ? cat.products.filter(function (p) { return person.products.indexOf(p.code) !== -1; }) : cat.products;
  var codes = allowed.map(function (p) { return p.code; });
  var batches = readTable_(TABS.BATCHES).filter(mine).map(batchView_);
  var requests = readTable_(TABS.REQUESTS).filter(mine).slice(-50).reverse().map(function (r) {
    return { id: String(r['Request ID']), date: fmtDate_(r['Requested']), input: String(r['Input Name']), qty: num_(r['Qty']),
      unit: String(r['Unit']), total: num_(r['Total']), status: String(r['Status']), batchId: String(r['Batch ID'] || '') };
  });
  var allocations = readTable_(TABS.ALLOCATIONS).filter(mine).filter(function (a) { return a['Status'] !== 'Cancelled'; })
    .slice(-50).reverse().map(function (a) {
      return { id: String(a['Allocation ID']), orderId: String(a['Order ID']), batchId: String(a['Batch ID']), product: String(a['Product']),
        qty: num_(a['Qty']), saleUnit: String(a['Sale Unit']), heads: num_(a['Est. Heads']), price: num_(a['Price per Unit']),
        value: num_(a['Value']), status: String(a['Status']), deliveryDate: fmtDate_(a['Delivery Date']) };
    });
  var ledger = readTable_(TABS.LEDGER).filter(mine);
  var balance = round_(ledger.reduce(function (s, l) { return s + num_(l['Amount']); }, 0), 2);
  return {
    member: { id: person.id, name: person.name, location: person.location, products: codes },
    coop: { name: getSetting_('Cooperative Name', 'Cooperative'), currency: getSetting_('Currency', ''),
            phone: String(getSetting_('Contact Phone', '')), commission: num_(getSetting_('Commission %', 0)),
            decimals: decimals_(),
            grades: String(getSetting_('Harvest Grades', 'A|B|C')).split('|').map(function (g) { return g.trim(); }).filter(String) },
    products: allowed,
    inputs: cat.inputs.filter(function (i) { return !i.products.length || i.products.some(function (c) { return codes.indexOf(c) !== -1; }); }),
    batches: batches, requests: requests, allocations: allocations,
    account: { balance: balance, entries: ledger.slice(-30).reverse().map(function (l) {
      return { date: fmtDate_(l['Date']), type: String(l['Type']), ref: String(l['Reference']), amount: num_(l['Amount']), notes: String(l['Notes'] || '') };
    }) },
    serverTime: new Date().toISOString()
  };
}

// ---- sync: save what the phone recorded ------------------------------------------
function sync_(req) {
  var v = verifyToken_(req.token);
  if (!v.ok) return v;
  var ops = Array.isArray(req.ops) ? req.ops.slice(0, 100) : [];
  var lock = LockService.getScriptLock();
  try { lock.waitLock(30000); } catch (e) { return { ok: false, message: 'The server is busy. Your records are safe on the phone; they will be sent again.' }; }
  var results = [];
  try {
    var ctx = new SyncContext_(v.person);
    ops.forEach(function (op) {
      var opId = plainText_(op && op.opId).slice(0, 64);
      if (!opId) { results.push({ opId: '', ok: false, message: 'Missing op id.' }); return; }
      try {
        if (ctx.seen(op.type, opId)) { results.push({ opId: opId, ok: true, duplicate: true }); return; }
        var r = applyOp_(ctx, op.type, opId, op.data || {});
        results.push({ opId: opId, ok: true, ref: r });
      } catch (err) {
        results.push({ opId: opId, ok: false, message: String(err && err.message ? err.message : err) });
      }
    });
    ctx.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, results: results, data: memberData_(v.person) };
}

/** Holds the tabs a sync needs, collects new rows and writes everything once at the end. */
function SyncContext_(person) {
  this.person = person;
  this.cat = catalog_();
  this.batches = readTable_(TABS.BATCHES);
  this.dirty = {};
  this.newBatches = [];
  this.newRows = {};
  this.opIdSets = {};
}
SyncContext_.prototype.tabFor = function (type) {
  return { createBatch: TABS.BATCHES, dailyRecord: TABS.RECORDS, inputRequest: TABS.REQUESTS, harvest: TABS.HARVESTS }[type] || null;
};
SyncContext_.prototype.seen = function (type, opId) {
  var tab = this.tabFor(type);
  if (!tab) return false;
  var key = tabKey_(tab);
  if (!this.opIdSets[key]) {
    var set = {}, sh = sheet_(tab), n = sh.getLastRow() - 1;
    if (n > 0) sh.getRange(2, col_(tab, 'Op ID'), n, 1).getValues().forEach(function (r) { if (r[0]) set[String(r[0])] = true; });
    this.opIdSets[key] = set;
  }
  return !!this.opIdSets[key][opId];
};
SyncContext_.prototype.mark = function (type, opId) {
  var tab = this.tabFor(type);
  if (tab) this.opIdSets[tabKey_(tab)][opId] = true;
};
SyncContext_.prototype.add = function (tab, row) {
  var k = tabKey_(tab);
  (this.newRows[k] = this.newRows[k] || []).push(row);
};
SyncContext_.prototype.myBatch = function (batchId) {
  var me = this.person.id.toUpperCase(), id = String(batchId || '').toUpperCase();
  var b = this.batches.filter(function (x) { return String(x['Batch ID']).toUpperCase() === id; })[0];
  if (!b || String(b['Member ID']).toUpperCase() !== me) throw new Error('Batch ' + batchId + ' was not found in your account.');
  return b;
};
SyncContext_.prototype.product = function (code) {
  code = String(code || '').toUpperCase();
  var p = this.cat.products.filter(function (x) { return x.code === code; })[0];
  if (!p) throw new Error('Unknown product: ' + code);
  return p;
};
SyncContext_.prototype.flush = function () {
  var self = this;
  Object.keys(this.dirty).forEach(function (id) {
    var b = self.dirty[id];
    if (b._row) writeRow_(TABS.BATCHES, b);
  });
  appendRows_(TABS.BATCHES, this.newBatches.map(function (b) { return objToRow_(TABS.BATCHES, b); }));
  Object.keys(this.newRows).forEach(function (k) { appendRows_(TABS[k], self.newRows[k]); });
};

function recalcBatch_(b) {
  b['Current Qty'] = Math.max(0, num_(b['Start Qty']) - num_(b['Deaths']) - num_(b['Harvested Qty']));
}

function applyOp_(ctx, type, opId, d) {
  var p = ctx.person, now = new Date(), ref;
  switch (type) {
    case 'createBatch': {
      var prod = ctx.product(d.product);
      if (p.products.length && p.products.indexOf(prod.code) === -1) throw new Error('You are not registered for ' + prod.name + '.');
      var id = plainText_(d.batchId).toUpperCase();
      if (!/^[A-Z0-9-]{6,40}$/.test(id)) throw new Error('Invalid batch ID.');
      if (ctx.batches.some(function (x) { return String(x['Batch ID']).toUpperCase() === id; })) throw new Error('Batch ID ' + id + ' already exists.');
      var qty = Math.round(num_(d.startQty));
      if (qty < 1 || qty > 1000000) throw new Error('Number of animals must be between 1 and 1,000,000.');
      var start = toDate_(d.startDate) || today_();
      var b = {
        'Batch ID': id, 'Member ID': p.id, 'Member Name': p.name, 'Product': prod.code, 'Start Date': start, 'Start Qty': qty,
        'Expected Ready': addDays_(start, prod.cycleDays || 0), 'Status': 'Active', 'Current Qty': qty, 'Latest Avg Weight (kg)': '',
        'Weight Date': '', 'Total Feed (kg)': 0, 'Deaths': 0, 'Harvested Qty': 0, 'Notes': plainText_(d.notes).slice(0, 500),
        'Created': now, 'Op ID': opId
      };
      ctx.batches.push(b);
      ctx.newBatches.push(b);           // written in flush(), so same-sync records are included
      ref = id;
      break;
    }
    case 'dailyRecord': {
      var batch = ctx.myBatch(d.batchId);
      if (batch['Status'] !== 'Active') throw new Error('Batch ' + batch['Batch ID'] + ' is ' + batch['Status'] + '; records are closed.');
      var pr = ctx.product(batch['Product']);
      var date = toDate_(d.date) || today_();
      if (date.getTime() > addDays_(today_(), 1).getTime()) throw new Error('The record date is in the future.');
      var values = d.values || {}, rows = [];
      pr.fields.forEach(function (f) {
        var raw = values[f.key];
        var empty = raw === undefined || raw === null || String(raw).trim() === '';
        if (empty) { if (f.required) throw new Error('"' + f.label + '" is required.'); return; }
        var val;
        if (f.type === 'number') {
          val = num_(raw);
          if (val < 0 || !isFinite(val)) throw new Error('"' + f.label + '" must be zero or more.');
        } else if (f.type === 'select') {
          val = plainText_(raw);
          if (f.options.length && f.options.indexOf(val) === -1) throw new Error('"' + f.label + '" has an unknown choice.');
        } else {
          val = plainText_(raw).slice(0, 500);
        }
        rows.push([now, date, batch['Batch ID'], p.id, pr.code, f.key, f.label, val, f.unit, opId]);
      });
      var note = plainText_(d.notes).slice(0, 500);
      if (note) rows.push([now, date, batch['Batch ID'], p.id, pr.code, 'notes', 'Notes', note, '', opId]);
      if (!rows.length) throw new Error('The record is empty.');
      var deaths = Math.round(num_(values[SPECIAL_FIELDS.DEATHS]));
      if (deaths > num_(batch['Current Qty'])) throw new Error('Deaths (' + deaths + ') are more than the animals left in the batch (' + batch['Current Qty'] + ').');
      batch['Deaths'] = num_(batch['Deaths']) + deaths;
      batch['Total Feed (kg)'] = round_(num_(batch['Total Feed (kg)']) + num_(values[SPECIAL_FIELDS.FEED]), 2);
      var w = num_(values[SPECIAL_FIELDS.WEIGHT]);
      var wd = toDate_(batch['Weight Date']);
      if (w > 0 && (!wd || date.getTime() >= wd.getTime())) { batch['Latest Avg Weight (kg)'] = w; batch['Weight Date'] = date; }
      recalcBatch_(batch);
      ctx.dirty[batch['Batch ID']] = batch;
      rows.forEach(function (r) { ctx.add(TABS.RECORDS, r); });
      ref = batch['Batch ID'];
      break;
    }
    case 'inputRequest': {
      var code = String(d.inputCode || '').toUpperCase();
      var item = ctx.cat.inputs.filter(function (i) { return i.code === code; })[0];
      if (!item) throw new Error('Unknown input: ' + d.inputCode);
      var q = num_(d.qty);
      if (q <= 0 || q > 1000000) throw new Error('Quantity must be more than zero.');
      var bId = '';
      if (d.batchId) bId = ctx.myBatch(d.batchId)['Batch ID'];
      ref = newId_('REQ');
      ctx.add(TABS.REQUESTS, [ref, now, p.id, p.name, item.code, item.name, q, item.unit, item.price, round_(q * item.price, 2),
        bId, 'Requested', now, plainText_(d.notes).slice(0, 500), opId]);
      break;
    }
    case 'harvest': {
      var hb = ctx.myBatch(d.batchId);
      if (hb['Status'] !== 'Active') throw new Error('Batch ' + hb['Batch ID'] + ' is already ' + hb['Status'] + '.');
      var hq = Math.round(num_(d.qty));
      if (hq < 0) throw new Error('Quantity cannot be negative.');
      if (hq === 0 && !d.final) throw new Error('Enter how many animals were harvested.');
      if (hq > num_(hb['Current Qty'])) throw new Error('You only have ' + hb['Current Qty'] + ' left in batch ' + hb['Batch ID'] + '.');
      var hd = toDate_(d.date) || today_();
      ref = newId_('HAR');
      ctx.add(TABS.HARVESTS, [ref, hd, hb['Batch ID'], p.id, p.name, hb['Product'], hq, round_(num_(d.weightKg), 2),
        plainText_(d.grade).slice(0, 40), plainText_(d.notes).slice(0, 500), now, opId]);
      hb['Harvested Qty'] = num_(hb['Harvested Qty']) + hq;
      recalcBatch_(hb);
      if (d.final || num_(hb['Current Qty']) === 0) hb['Status'] = 'Harvested';
      ctx.dirty[hb['Batch ID']] = hb;
      break;
    }
    case 'allocationResponse': {
      respondAllocation_(p, d.allocationId, !!d.accept);
      ref = d.allocationId;
      break;
    }
    default:
      throw new Error('Unknown record type: ' + type);
  }
  ctx.mark(type, opId);
  return ref;
}

/** A member accepts or declines their proposed share of an order. */
function respondAllocation_(person, allocationId, accept) {
  var id = String(allocationId || '').toUpperCase();
  var a = readTable_(TABS.ALLOCATIONS).filter(function (x) { return String(x['Allocation ID']).toUpperCase() === id; })[0];
  if (!a || String(a['Member ID']).toUpperCase() !== person.id.toUpperCase()) throw new Error('This order share was not found in your account.');
  var want = accept ? 'Confirmed' : 'Declined';
  if (a['Status'] === want) return;                       // sent twice: nothing to do
  if (a['Status'] !== 'Proposed' && !(a['Status'] === 'Confirmed' && !accept))
    throw new Error('This order share is already ' + a['Status'] + '.');
  setCell_(TABS.ALLOCATIONS, a._row, 'Status', want);
  if (!accept) refreshOrderAllocation_(String(a['Order ID']));
}
