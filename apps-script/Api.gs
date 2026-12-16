/**
 * Cooperative Manager: the API the phone app talks to.
 *
 * Deploy as a web app (Execute as: Me, Who has access: Anyone). The app sends
 * a POST with a JSON body {action, ...}; the reply is JSON {ok, ...}.
 *
 * Actions: ping, texts {lang}, login {id, pin, device}, data {token}, sync {token, ops[]}, logout {token}.
 * A field officer (Members > Role = Officer) logs in once and records for the members
 * whose "Officer ID" column names them (or for everyone, when the officer's own
 * Officer ID is ALL): their ops carry data.memberId.
 * Every op carries an opId made on the phone; an op that was already saved is
 * skipped, so sending the same queue twice never creates duplicates.
 */

function doGet() {
  return json_({ ok: true, app: 'Cooperative Manager API', version: APP_VERSION, time: new Date().toISOString() });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e && e.postData ? e.postData.contents : '{}'); }
  catch (err) { return json_({ ok: false, message: tr_('srv_bad_request') }); }
  try { return json_(handleRequest_(req || {})); }
  catch (err) { return json_({ ok: false, message: String(err && err.message ? err.message : err) }); }
  finally { REQUEST_LANG_ = ''; }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function handleRequest_(req) {
  REQUEST_LANG_ = '';
  switch (req.action) {
    case 'ping': return { ok: true, version: APP_VERSION, coop: getSetting_('Cooperative Name', '') };
    case 'texts': {          // for the login screen, before anyone is logged in
      var lang = langOf_(plainText_(req.lang).slice(0, 40));
      return { ok: true, lang: lang, locale: tr_('locale', null, lang), texts: phoneTexts_(lang) };
    }
    case 'login': return login_(req);
    case 'data': {
      var v = verifyToken_(req.token);
      if (v.ok) REQUEST_LANG_ = v.person.language;
      return v.ok ? { ok: true, data: memberData_(v.person) } : v;
    }
    case 'sync': return sync_(req);
    case 'logout': {
      var t = verifyToken_(req.token);
      if (t.ok) setCell_(TABS.DEVICES, t.deviceRow, 'Status', 'Logged out');
      return { ok: true };
    }
    default: return { ok: false, message: tr_('srv_unknown_action') };
  }
}

function login_(req) {
  var v = verifyPin_(req.id, req.pin);
  if (!v.ok) return v;
  REQUEST_LANG_ = v.person.language;
  var token = issueToken_(v.person.id, req.device || 'Phone');
  return { ok: true, token: token, data: memberData_(v.person) };
}

// ---- what a member sees ------------------------------------------------------------
function catalog_() {
  var fields = readTable_(TABS.FIELDS);
  var products = readTable_(TABS.PRODUCTS).filter(function (p) { return yes_(p['Active']); })
    .map(function (p) { return productView_(p, fields); });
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
    losses: num_(b['Losses']), unitsRemoved: num_(b['Units Removed']), outputHarvested: num_(b['Output Harvested']),
    outputForSale: num_(b['Output For Sale']), outputSold: num_(b['Output Sold']), notes: String(b['Notes'] || '')
  };
}

/** The members an officer records for (never themselves; see officerOf_). */
function clientsOf_(officer, members) {
  if (!officer || officer.role !== 'Officer') return [];
  var me = officer.id.toUpperCase(), all = officer.officerIds.indexOf('ALL') !== -1;
  return (members || getMembers_()).filter(function (m) {
    return m.id.toUpperCase() !== me && m.status === 'Active' && m.role !== 'Officer' && (all || m.officerIds.indexOf(me) !== -1);
  });
}

/** The member an op is for: the person logged in, or one of their members if they are an officer. */
function actingFor_(person, memberId) {
  var id = String(memberId || '').trim().toUpperCase();
  if (!id || id === person.id.toUpperCase()) return person;
  var m = clientsOf_(person).filter(function (c) { return c.id.toUpperCase() === id; })[0];
  if (!m) throw trErr_('srv_not_your_member', { id: memberId });
  return m;
}

function memberData_(person) {
  var cat = catalog_();
  var tables = {
    batches: readTable_(TABS.BATCHES), requests: readTable_(TABS.REQUESTS),
    allocations: readTable_(TABS.ALLOCATIONS), ledger: readTable_(TABS.LEDGER)
  };
  var own = personView_(person, cat, tables);
  var clients = clientsOf_(person).map(function (m) { return personView_(m, cat, tables); });
  var codes = {};
  [own].concat(clients).forEach(function (v) { v.member.products.forEach(function (c) { codes[c] = true; }); });
  var products = cat.products.filter(function (p) { return codes[p.code]; });
  var lang = langOf_(person.language);
  return {
    member: own.member,
    coop: { name: getSetting_('Cooperative Name', 'Cooperative'), currency: getSetting_('Currency', ''),
            phone: String(getSetting_('Contact Phone', '')), commission: num_(getSetting_('Commission %', 0)),
            decimals: decimals_(), gps: yes_(getSetting_('Capture GPS', 'Yes')), photos: yes_(getSetting_('Photos', 'Yes')),
            paymentMethods: listSetting_('Payment Methods', '') },
    lang: lang, locale: tr_('locale', null, lang),
    texts: phoneTexts_(lang),
    products: products,
    inputs: cat.inputs.filter(function (i) { return !i.products.length || i.products.some(function (c) { return codes[c]; }); }),
    batches: own.batches, requests: own.requests, allocations: own.allocations, account: own.account,
    clients: clients,
    serverTime: new Date().toISOString()
  };
}

/** What one member sees: their batches, requests, order shares and account. */
function personView_(person, cat, tables) {
  var me = person.id.toUpperCase();
  var mine = function (r) { return String(r['Member ID']).toUpperCase() === me; };
  var allowed = person.products.length ? cat.products.filter(function (p) { return person.products.indexOf(p.code) !== -1; })
    : (person.role === 'Officer' ? [] : cat.products);
  var batches = tables.batches.filter(mine).filter(function (b) { return !b['Archived']; }).map(batchView_);
  var requests = tables.requests.filter(mine).slice(-50).reverse().map(function (r) {
    return { id: String(r['Request ID']), date: fmtDate_(r['Requested']), input: String(r['Input Name']), qty: num_(r['Qty']),
      unit: String(r['Unit']), total: num_(r['Total']), status: String(r['Status']), batchId: String(r['Batch ID'] || '') };
  });
  var allocations = tables.allocations.filter(mine).filter(function (a) { return a['Status'] !== 'Cancelled'; })
    .slice(-50).reverse().map(function (a) {
      return { id: String(a['Allocation ID']), orderId: String(a['Order ID']), batchId: String(a['Batch ID']), product: String(a['Product']),
        source: sourceOf_(a), qty: num_(a['Qty']), saleUnit: String(a['Sale Unit']), estUnits: num_(a['Est. Units']),
        price: num_(a['Price per Unit']), value: num_(a['Value']), status: String(a['Status']), deliveryDate: fmtDate_(a['Delivery Date']) };
    });
  var ledger = tables.ledger.filter(mine);
  var balance = round_(ledger.reduce(function (s, l) { return s + num_(l['Amount']); }, 0), 2);
  return {
    member: { id: person.id, name: person.name, location: person.location, role: person.role,
              products: allowed.map(function (p) { return p.code; }), payMethod: person.payMethod, payAccount: person.payAccount },
    batches: batches, requests: requests, allocations: allocations,
    account: { balance: balance, entries: ledger.slice(-30).reverse().map(function (l) {
      return { date: fmtDate_(l['Date']), type: String(l['Type']), ref: String(l['Reference']), amount: num_(l['Amount']),
        notes: String(l['Notes'] || ''), method: String(l['Method'] || '') };
    }) }
  };
}

// ---- GPS and photos ----------------------------------------------------------------
/** "lat, lng (±acc m)" from {lat, lng, acc}; '' when missing or not a real position. */
function gpsText_(g) {
  if (!g || typeof g !== 'object') return '';
  var lat = Number(g.lat), lng = Number(g.lng), acc = Number(g.acc);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return '';
  return lat.toFixed(5) + ', ' + lng.toFixed(5) + (isFinite(acc) && acc > 0 ? ' (±' + Math.round(acc) + ' m)' : '');
}

function photosFolder_() {
  var id = getSetting_('Photos Folder ID', '');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* make a new one */ } }
  var f = docsFolder_().createFolder(tr_('off_photos_folder'));
  setSetting_('Photos Folder ID', f.getId());
  return f;
}

var MAX_PHOTO_CHARS = 2800000;   // about 2 MB of picture; phones send about 150 KB
/** Saves a phone photo (data:image/jpeg;base64,...) in Drive; returns its link. */
function savePhoto_(dataUrl, name) {
  if (!dataUrl) return '';
  if (!yes_(getSetting_('Photos', 'Yes'))) return '';
  var m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+\/=]+)$/.exec(String(dataUrl));
  if (!m) throw trErr_('srv_bad_photo');
  if (m[3].length > MAX_PHOTO_CHARS) throw trErr_('srv_photo_too_big');
  var ext = m[2] === 'jpeg' ? 'jpg' : m[2];
  var blob = Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], plainText_(name).replace(/[^\w.-]+/g, '_') + '.' + ext);
  return photosFolder_().createFile(blob).getUrl();
}

// ---- sync: save what the phone recorded ------------------------------------------
function sync_(req) {
  var v = verifyToken_(req.token);
  if (!v.ok) return v;
  REQUEST_LANG_ = v.person.language;
  var ops = Array.isArray(req.ops) ? req.ops.slice(0, 100) : [];
  var lock = LockService.getScriptLock();
  try { lock.waitLock(30000); } catch (e) { return { ok: false, message: tr_('srv_busy') }; }
  var results = [];
  try {
    var ctx = new SyncContext_(v.person);
    ops.forEach(function (op) {
      var opId = plainText_(op && op.opId).slice(0, 64);
      if (!opId) { results.push({ opId: '', ok: false, message: tr_('srv_missing_op') }); return; }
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
SyncContext_.prototype.myBatch = function (batchId, who) {
  var me = (who || this.person).id.toUpperCase(), id = String(batchId || '').toUpperCase();
  var b = this.batches.filter(function (x) { return String(x['Batch ID']).toUpperCase() === id; })[0];
  if (!b || String(b['Member ID']).toUpperCase() !== me) throw trErr_('srv_batch_not_found', { id: batchId });
  return b;
};
SyncContext_.prototype.product = function (code) {
  var p = findProduct_(this.cat.products, code);
  if (!p) throw trErr_('srv_unknown_product', { code: code });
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

function applyOp_(ctx, type, opId, d) {
  var p = actingFor_(ctx.person, d.memberId), by = ctx.person.id, now = new Date(), ref;
  var gps = gpsText_(d.gps);
  switch (type) {
    case 'createBatch': {
      var prod = ctx.product(d.product);
      if (p.products.length && p.products.indexOf(prod.code) === -1) throw trErr_('srv_not_registered', { product: prod.name });
      var id = plainText_(d.batchId).toUpperCase();
      if (!/^[A-Z0-9-]{6,40}$/.test(id)) throw trErr_('srv_bad_batch_id');
      if (ctx.batches.some(function (x) { return String(x['Batch ID']).toUpperCase() === id; })) throw trErr_('srv_batch_exists', { id: id });
      var qty = Math.round(num_(d.startQty));
      if (qty < 1 || qty > 1000000) throw trErr_('srv_start_qty');
      var start = toDate_(d.startDate) || today_();
      var b = {
        'Batch ID': id, 'Member ID': p.id, 'Member Name': p.name, 'Product': prod.code, 'Start Date': start, 'Start Qty': qty,
        'Expected Ready': prod.cycleDays > 0 ? addDays_(start, prod.cycleDays) : '', 'Status': 'Active', 'Current Qty': qty,
        'Latest Avg Weight (kg)': '', 'Weight Date': '', 'Total Feed (kg)': 0, 'Losses': 0, 'Units Removed': 0,
        'Output Harvested': 0, 'Output For Sale': 0, 'Output Sold': 0, 'Notes': plainText_(d.notes).slice(0, 500),
        'Created': now, 'Op ID': opId, 'Location': gps, 'Recorded By': by
      };
      ctx.batches.push(b);
      ctx.newBatches.push(b);           // written in flush(), so same-sync records are included
      ref = id;
      break;
    }
    case 'dailyRecord': {
      var batch = ctx.myBatch(d.batchId, p);
      if (batch['Status'] !== 'Active') throw trErr_('srv_batch_closed', { id: batch['Batch ID'], status: tr_('status_' + batch['Status']) });
      var pr = ctx.product(batch['Product']);
      var date = toDate_(d.date) || today_();
      if (date.getTime() > addDays_(today_(), 1).getTime()) throw trErr_('srv_future_date');
      var values = d.values || {}, rows = [], loss = 0, output = 0;
      pr.fields.forEach(function (f) {
        var raw = values[f.key];
        var empty = raw === undefined || raw === null || String(raw).trim() === '';
        if (empty) { if (f.required) throw trErr_('srv_required', { field: f.label }); return; }
        var val;
        if (f.type === 'number') {
          val = num_(raw);
          if (val < 0 || !isFinite(val)) throw trErr_('srv_not_negative', { field: f.label });
          if (isLossField_(f.key)) loss += Math.round(val);
          if (f.key === SPECIAL_FIELDS.OUTPUT) output += val;
        } else if (f.type === 'select') {
          val = plainText_(raw);
          if (f.options.length && f.options.indexOf(val) === -1) throw trErr_('srv_bad_choice', { field: f.label });
        } else {
          val = plainText_(raw).slice(0, 500);
        }
        rows.push([now, date, batch['Batch ID'], p.id, pr.code, f.key, f.label, val, f.unit, opId, by]);
      });
      var note = plainText_(d.notes).slice(0, 500);
      if (note) rows.push([now, date, batch['Batch ID'], p.id, pr.code, 'notes', tr_('notes', null, officeLang_()), note, '', opId, by]);
      if (!rows.length) throw trErr_('srv_empty_record');
      if (gps) rows.push([now, date, batch['Batch ID'], p.id, pr.code, 'gps', tr_('location', null, officeLang_()), gps, '', opId, by]);
      if (d.photo) rows.push([now, date, batch['Batch ID'], p.id, pr.code, 'photo', tr_('photo', null, officeLang_()),
        savePhoto_(d.photo, batch['Batch ID'] + ' ' + fmtDate_(date) + ' ' + opId), '', opId, by]);
      if (loss > num_(batch['Current Qty']))
        throw trErr_('srv_loss_too_many', { loss: pr.lossLabel, n: loss, id: batch['Batch ID'], left: batch['Current Qty'] });
      batch['Losses'] = num_(batch['Losses']) + loss;
      batch['Total Feed (kg)'] = round_(num_(batch['Total Feed (kg)']) + num_(values[SPECIAL_FIELDS.FEED]), 2);
      var w = num_(values[SPECIAL_FIELDS.WEIGHT]);
      var wd = toDate_(batch['Weight Date']);
      if (w > 0 && (!wd || date.getTime() >= wd.getTime())) { batch['Latest Avg Weight (kg)'] = w; batch['Weight Date'] = date; }
      if (output > 0) {                // eggs, milk, mushrooms collected today go to the cooperative store
        output = round_(output, 2);
        ctx.add(TABS.HARVESTS, harvestRow_(newId_('HAR'), date, batch, 0, output, pr.saleUnit, '', true, tr_('from_daily_record', null, officeLang_()), opId + '-OUT',
          { location: gps, by: by }));
        addHarvestToBatch_(batch, 0, output, true);
      }
      recalcBatch_(batch);
      ctx.dirty[batch['Batch ID']] = batch;
      rows.forEach(function (r) { ctx.add(TABS.RECORDS, r); });
      ref = batch['Batch ID'];
      break;
    }
    case 'inputRequest': {
      var code = String(d.inputCode || '').toUpperCase();
      var item = ctx.cat.inputs.filter(function (i) { return i.code === code; })[0];
      if (!item) throw trErr_('srv_unknown_input', { code: d.inputCode });
      var q = num_(d.qty);
      if (q <= 0 || q > 1000000) throw trErr_('srv_qty_positive');
      var bId = '', notes = plainText_(d.notes).slice(0, 500);
      if (d.batchId) {
        var rb = ctx.myBatch(d.batchId, p);
        bId = rb['Batch ID'];
        var rp = findProduct_(ctx.cat.products, rb['Product']);
        // Accepted (a vet may need to treat sick animals) but flagged for the office.
        if (rp && rp.organic && !item.organic) notes = (tr_('srv_not_organic', { input: item.name, id: bId }, officeLang_()) + ' ' + notes).trim();
      }
      ref = newId_('REQ');
      ctx.add(TABS.REQUESTS, [ref, now, p.id, p.name, item.code, item.name, q, item.unit, item.price, round_(q * item.price, 2),
        bId, 'Requested', now, notes, opId, by]);
      break;
    }
    case 'harvest': {
      var hb = ctx.myBatch(d.batchId, p);
      if (hb['Status'] !== 'Active') throw trErr_('srv_batch_closed', { id: hb['Batch ID'], status: tr_('status_' + hb['Status']) });
      var hp = ctx.product(hb['Product']);
      // Older phones sent {qty, weightKg}: qty = units taken out, weightKg = output.
      var units = Math.round(num_(d.units !== undefined ? d.units : d.qty));
      var hasOut = d.output !== undefined && d.output !== null && String(d.output).trim() !== '';
      var out = round_(num_(hasOut ? d.output : d.weightKg), 2);
      if (units < 0 || out < 0) throw trErr_('srv_not_negative', { field: tr_('output_qty', { saleUnit: hp.saleUnit }) });
      if (!hasOut && !d.weightKg && hp.kind === 'Stock' && units > 0) out = round_(units * saleFactor_(hp, hb), 2);
      if (units === 0 && out === 0 && !d.final) throw trErr_('srv_harvest_empty');
      if (units > num_(hb['Current Qty'])) throw trErr_('srv_units_left', { n: hb['Current Qty'], id: hb['Batch ID'] });
      var hd = toDate_(d.date) || today_();
      if (hd.getTime() > addDays_(today_(), 1).getTime()) throw trErr_('srv_future_date');
      var forSale = d.forSale === undefined ? false : !!d.forSale;
      ref = newId_('HAR');
      var extra = { location: gps, by: by, photo: d.photo ? savePhoto_(d.photo, hb['Batch ID'] + ' ' + fmtDate_(hd) + ' ' + ref) : '' };
      if (units || out) {
        ctx.add(TABS.HARVESTS, harvestRow_(ref, hd, hb, units, out, hp.saleUnit, plainText_(d.grade).slice(0, 40), forSale,
          plainText_(d.notes).slice(0, 500), opId, extra));
        addHarvestToBatch_(hb, units, out, forSale);
      } else {
        ctx.add(TABS.HARVESTS, harvestRow_(ref, hd, hb, 0, 0, hp.saleUnit, '', false, (tr_('closes_batch', null, officeLang_()) + ' ' + plainText_(d.notes)).trim().slice(0, 500), opId, extra));
      }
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
      throw trErr_('srv_unknown_type', { type: type });
  }
  ctx.mark(type, opId);
  return ref;
}

/** A member accepts or declines their proposed share of an order. */
function respondAllocation_(person, allocationId, accept) {
  var id = String(allocationId || '').toUpperCase();
  var a = readTable_(TABS.ALLOCATIONS).filter(function (x) { return String(x['Allocation ID']).toUpperCase() === id; })[0];
  if (!a || String(a['Member ID']).toUpperCase() !== person.id.toUpperCase()) throw trErr_('srv_share_not_found');
  var want = accept ? 'Confirmed' : 'Declined';
  if (a['Status'] === want) return;                       // sent twice: nothing to do
  if (a['Status'] !== 'Proposed' && !(a['Status'] === 'Confirmed' && !accept))
    throw trErr_('srv_share_already', { status: tr_('status_' + a['Status']) });
  setCell_(TABS.ALLOCATIONS, a._row, 'Status', want);
  if (!accept) refreshOrderAllocation_(String(a['Order ID']));
}
