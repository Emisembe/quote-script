/*
 * Cooperative Member App (offline-first).
 *
 * Everything a farmer records is saved on the phone first (localStorage) as an
 * "op" with its own ID, then sent to the Google Apps Script server when there
 * is signal. The server skips ops it already has, so sending twice is safe.
 */
(function () {
  'use strict';

  var CFG = window.COOP_CONFIG || {};
  var KEYS = { session: 'coop.session', data: 'coop.data', queue: 'coop.queue', lastSync: 'coop.lastSync' };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { localStorage.setItem(k, JSON.stringify(v)); },
    del: function (k) { localStorage.removeItem(k); }
  };

  var S = {
    session: store.get(KEYS.session, null),   // {token, memberId, name}
    server: store.get(KEYS.data, null),       // last data from the server
    queue: store.get(KEYS.queue, []),         // ops not yet confirmed by the server
    lastSync: store.get(KEYS.lastSync, null),
    syncing: false, online: navigator.onLine, installPrompt: null
  };
  function save() {
    store.set(KEYS.queue, S.queue);
    if (S.server) store.set(KEYS.data, S.server);
    if (S.lastSync) store.set(KEYS.lastSync, S.lastSync);
  }

  // ---- small helpers ------------------------------------------------------------
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function addDays(iso, n) { var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysUntil(iso) { if (!iso) return null; var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); var t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((d - t) / 864e5); }
  function prettyDate(iso) {
    if (!iso) return '';
    var p = iso.split('-'), m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return (+p[2]) + ' ' + m[+p[1] - 1] + ' ' + p[0];
  }
  function fmt(n, d) { n = Number(n) || 0; return n.toLocaleString(undefined, { maximumFractionDigits: d === undefined ? 1 : d }); }
  function money(n) {
    var coop = (S.server && S.server.coop) || {}, d = coop.decimals === undefined ? 2 : coop.decimals;
    return ((coop.currency || '') + ' ' + (Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d })).trim();
  }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'op-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  function newBatchId() {
    var d = new Date(), chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = '';
    for (var i = 0; i < 4; i++) r += chars[Math.floor(Math.random() * chars.length)];
    return 'B' + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + r;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }

  var ICONS = {
    record: '<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2"/><path d="M8 12h8M8 16h5"/>',
    batch: '<path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    inputs: '<path d="M3 7h13v10H3zM16 10h3l2 3v4h-5"/><circle cx="7" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
    harvest: '<path d="M4 10h16l-2 10H6z"/><path d="M8 10 12 4l4 6"/>',
    orders: '<path d="M4 5h2l2 11h11l2-8H7"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>',
    account: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M16 12h3M3 10h18"/>',
    home: '<path d="m3 11 9-7 9 7v9H5z"/><path d="M10 20v-6h4v6"/>',
    alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18v.5"/>'
  };
  function icon(name, size) {
    return '<svg class="ic" width="' + (size || 28) + '" height="' + (size || 28) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  // ---- server ---------------------------------------------------------------------
  function api(payload) {
    if (!CFG.API_URL || /PASTE/.test(CFG.API_URL)) return Promise.reject(new Error('The app is not connected to the server yet (config.js).'));
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
    // text/plain body = a "simple" request, so Google's server needs no CORS preflight.
    return fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify(payload), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('Server error ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }

  /** What the farmer sees: last server data plus everything still waiting on the phone. */
  function data() {
    if (!S.server) return null;
    var d = clone(S.server);
    S.queue.forEach(function (op) { if (!op.error) applyLocal(d, op); });
    return d;
  }
  function product(d, code) { return d.products.filter(function (p) { return p.code === code; })[0]; }
  function batchOf(d, id) { return d.batches.filter(function (b) { return b.id === id; })[0]; }

  function applyLocal(d, op) {
    var x = op.data;
    if (op.type === 'createBatch') {
      var p = product(d, x.product) || { cycleDays: 0 };
      d.batches.push({ id: x.batchId, product: x.product, startDate: x.startDate, startQty: +x.startQty, expectedReady: addDays(x.startDate, p.cycleDays || 0),
        status: 'Active', currentQty: +x.startQty, avgWeight: 0, feedKg: 0, deaths: 0, harvested: 0, notes: x.notes || '', pending: true });
    } else if (op.type === 'dailyRecord') {
      var b = batchOf(d, x.batchId); if (!b) return;
      var deaths = Math.round(+x.values.deaths || 0);
      b.deaths += deaths; b.currentQty = Math.max(0, b.currentQty - deaths);
      b.feedKg = Math.round((b.feedKg + (+x.values.feed_kg || 0)) * 100) / 100;
      if (+x.values.avg_weight_kg > 0) { b.avgWeight = +x.values.avg_weight_kg; b.weightDate = x.date; }
      b.pending = true; b.lastRecord = x.date;
    } else if (op.type === 'inputRequest') {
      var it = d.inputs.filter(function (i) { return i.code === x.inputCode; })[0] || { name: x.inputCode, unit: '', price: 0 };
      d.requests.unshift({ id: '', date: op.created.slice(0, 10), input: it.name, qty: +x.qty, unit: it.unit, total: Math.round(+x.qty * it.price * 100) / 100, status: 'Waiting to send', pending: true });
    } else if (op.type === 'harvest') {
      var h = batchOf(d, x.batchId); if (!h) return;
      h.harvested += +x.qty; h.currentQty = Math.max(0, h.currentQty - x.qty);
      if (x.final || h.currentQty === 0) h.status = 'Harvested';
      h.pending = true;
    } else if (op.type === 'allocationResponse') {
      var a = d.allocations.filter(function (z) { return z.id === x.allocationId; })[0];
      if (a) { a.status = x.accept ? 'Confirmed' : 'Declined'; a.pending = true; }
    }
  }

  function queueOp(type, payload, message) {
    S.queue.push({ opId: uid(), type: type, data: payload, created: new Date().toISOString() });
    save();
    toast(message + (S.online ? ' Sending...' : ' Saved on this phone; it will be sent when you have signal.'));
    go('#/home');
    setTimeout(function () { sync(false); }, 300);
  }

  function sync(manual) {
    if (S.syncing || !S.session) return Promise.resolve();
    if (!navigator.onLine) { S.online = false; refresh(); if (manual) toast('No connection. Your records are safe on this phone.'); return Promise.resolve(); }
    S.syncing = true; refresh();
    var pending = S.queue.filter(function (o) { return !o.error; }).slice(0, 50);
    var req = pending.length
      ? { action: 'sync', token: S.session.token, ops: pending.map(function (o) { return { opId: o.opId, type: o.type, data: o.data }; }) }
      : { action: 'data', token: S.session.token };
    return api(req).then(function (r) {
      if (!r.ok) {
        if (r.code === 'AUTH') { endSession(r.message); return; }
        throw new Error(r.message || 'Server error');
      }
      var failed = 0;
      if (r.results) {
        var by = {};
        r.results.forEach(function (x) { by[x.opId] = x; });
        S.queue = S.queue.map(function (o) {
          var x = by[o.opId];
          if (!x) return o;
          if (x.ok) return null;
          failed++;
          o.error = x.message; return o;
        }).filter(Boolean);
      }
      S.server = r.data; S.lastSync = new Date().toISOString(); S.online = true;
      save();
      if (failed) toast(failed + ' record(s) need your attention.');
      else if (manual || pending.length) toast(pending.length ? 'All records sent.' : 'Up to date.');
      if (S.queue.some(function (o) { return !o.error; }) && pending.length) { S.syncing = false; return sync(false); }
    }).catch(function (e) {
      if (manual) toast('Could not reach the server: ' + e.message + '. Your records are safe on this phone.');
    }).then(function () { S.syncing = false; refresh(); });
  }

  function endSession(message) {
    var keep = S.queue.filter(function (o) { return !o.error; }).length;
    S.session = null; store.del(KEYS.session);
    if (!keep) { S.server = null; store.del(KEYS.data); store.del(KEYS.lastSync); S.queue = []; save(); }
    go('#/login');
    if (message) toast(message);
  }

  // ---- routing ----------------------------------------------------------------------
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  function route() {
    var h = location.hash.replace(/^#\/?/, ''), parts = h.split('?'), q = {};
    (parts[1] || '').split('&').forEach(function (kv) { if (kv) { var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); } });
    return { name: parts[0] || 'home', q: q };
  }
  window.addEventListener('hashchange', render);

  // ---- layout -------------------------------------------------------------------------
  function syncPill() {
    var waiting = S.queue.filter(function (o) { return !o.error; }).length;
    if (S.syncing) return '<button class="pill busy" data-act="sync">Sending...</button>';
    if (!S.online) return '<button class="pill off" data-act="sync">Offline' + (waiting ? ' (' + waiting + ' saved)' : '') + '</button>';
    if (waiting) return '<button class="pill wait" data-act="sync">' + waiting + ' to send</button>';
    return '<button class="pill ok" data-act="sync">All sent</button>';
  }
  function header(title, sub, back) {
    return '<header class="top"><div class="wrap">' + (back ? '<button class="back" data-go="' + back + '" aria-label="Back">&#8249;</button>' : '') +
      '<h1>' + esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</h1>' + syncPill() + '</div></header>';
  }
  function nav(active, d) {
    var proposed = d ? d.allocations.filter(function (a) { return a.status === 'Proposed'; }).length : 0;
    var item = function (key, label, ic, badge) {
      return '<button class="' + (active === key ? 'on' : '') + '" data-go="#/' + key + '">' + icon(ic, 24) + label +
        (badge ? '<span class="badge">' + badge + '</span>' : '') + '</button>';
    };
    return '<nav class="bottom">' + item('home', 'Home', 'home') + item('batches', 'Batches', 'batch') +
      item('orders', 'Orders', 'orders', proposed) + item('account', 'Account', 'account') + '</nav>';
  }

  // ---- screens ------------------------------------------------------------------------
  function viewLogin() {
    return '<main class="wrap login"><img class="logo" src="icons/icon-192.png" alt="">' +
      '<h1>Cooperative Member App</h1><p class="sub">Log in with the member ID and PIN from the cooperative office.</p>' +
      '<form id="login"><label for="mid">Member ID</label><input id="mid" autocomplete="username" autocapitalize="characters" spellcheck="false" required placeholder="e.g. MEM-20261208-143005">' +
      '<label for="pin">PIN</label><input id="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" required placeholder="6 digits">' +
      '<button class="btn" id="go">Log in</button><div id="err"></div>' +
      '<p class="hint">The first login needs internet. After that you can record data without signal; it is sent when you are back online.</p></form></main>';
  }

  function batchCard(d, b, withActions) {
    var p = product(d, b.product) || { name: b.product, unit: '' };
    var left = daysUntil(b.expectedReady), total = Math.max(1, daysUntil(b.expectedReady) === null ? 1 : (daysUntil(b.expectedReady) - daysUntil(b.startDate)));
    var done = Math.min(100, Math.max(0, Math.round((1 - left / total) * 100)));
    var status = b.status !== 'Active' ? '<span class="tag blue">' + esc(b.status) + '</span>'
      : (b.pending ? '<span class="tag wait">Waiting to send</span>' : (left <= 0 ? '<span class="tag">Ready</span>' : '<span class="tag">' + left + ' days to go</span>'));
    return '<div class="card"><div class="row"><span class="title">' + esc(p.name) + '</span>' + status + '</div>' +
      '<div class="muted">Batch ' + esc(b.id) + ' &middot; started ' + prettyDate(b.startDate) + ' &middot; ready ' + prettyDate(b.expectedReady) + '</div>' +
      (b.status === 'Active' ? '<div class="progress"><i style="width:' + done + '%"></i></div>' : '') +
      '<div class="stats"><div class="stat"><b>' + fmt(b.currentQty, 0) + '</b><span>' + esc(p.unit) + ' now</span></div>' +
      '<div class="stat"><b>' + fmt(b.deaths, 0) + '</b><span>deaths</span></div>' +
      '<div class="stat"><b>' + (b.avgWeight ? fmt(b.avgWeight, 2) : '&ndash;') + '</b><span>avg kg</span></div></div>' +
      '<div class="muted">Feed so far: ' + fmt(b.feedKg) + ' kg &middot; Harvested: ' + fmt(b.harvested, 0) + (b.lastRecord ? ' &middot; last record ' + prettyDate(b.lastRecord) : '') + '</div>' +
      (withActions && b.status === 'Active' ? '<div class="actions"><button class="btn small" data-go="#/record?batch=' + esc(b.id) + '">Record today</button>' +
        '<button class="btn small sec" data-go="#/harvest?batch=' + esc(b.id) + '">Harvest</button></div>' : '') + '</div>';
  }

  function attention() {
    var bad = S.queue.filter(function (o) { return o.error; });
    if (!bad.length) return '';
    return '<h2>Needs your attention</h2>' + bad.map(function (o) {
      return '<div class="card"><div class="row"><span class="title">' + esc(opLabel(o)) + '</span><span class="tag bad">Not saved</span></div>' +
        '<div class="err">' + esc(o.error) + '</div><div class="actions"><button class="btn small sec" data-del="' + esc(o.opId) + '">Delete this record</button></div></div>';
    }).join('');
  }
  function opLabel(o) {
    return ({ createBatch: 'New batch ', dailyRecord: 'Daily record for ', inputRequest: 'Input request ', harvest: 'Harvest from ', allocationResponse: 'Order reply ' }[o.type] || '') +
      (o.data.batchId || o.data.inputCode || '') + ' (' + o.created.slice(0, 10) + ')';
  }

  function viewHome(d) {
    var active = d.batches.filter(function (b) { return b.status === 'Active'; });
    var proposed = d.allocations.filter(function (a) { return a.status === 'Proposed'; }).length;
    var tile = function (go, ic, label, badge, cls) {
      return '<button class="tile ' + (cls || '') + '" data-go="' + go + '">' + icon(ic, cls ? 34 : 28) + '<b>' + label + '</b>' + (badge ? '<span class="badge">' + badge + '</span>' : '') + '</button>';
    };
    var last = S.lastSync ? 'Last sent ' + new Date(S.lastSync).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not synced yet';
    return header(d.coop.name, 'Hello, ' + d.member.name.split(' ')[0]) + '<main class="wrap">' +
      '<div class="tiles">' + tile('#/record', 'record', 'Record today', 0, 'main') + tile('#/new-batch', 'plus', 'New batch') +
      tile('#/request', 'inputs', 'Request inputs') + tile('#/harvest', 'harvest', 'Harvest') + tile('#/orders', 'orders', 'Order shares', proposed) + '</div>' +
      (S.installPrompt ? '<button class="btn sec" data-act="install">Install this app on the phone</button>' : '') +
      attention() +
      '<h2>My active batches (' + active.length + ')</h2>' +
      (active.length ? active.map(function (b) { return batchCard(d, b, true); }).join('') : '<div class="empty">No active batch yet. Tap <b>New batch</b> when your animals arrive.</div>') +
      '<p class="muted" style="text-align:center">' + esc(last) + (d.coop.phone ? ' &middot; Office: ' + esc(d.coop.phone) : '') + '</p></main>' + nav('home', d);
  }

  function viewBatches(d) {
    var all = d.batches.slice().sort(function (a, b) { return (b.startDate || '').localeCompare(a.startDate || ''); });
    return header('My batches', d.batches.length + ' in total') + '<main class="wrap">' +
      '<button class="btn" data-go="#/new-batch">+ Start a new batch</button><h2>All batches</h2>' +
      (all.length ? all.map(function (b) { return batchCard(d, b, true); }).join('') : '<div class="empty">No batches yet.</div>') + '</main>' + nav('batches', d);
  }

  function batchOptions(d, selected) {
    return d.batches.filter(function (b) { return b.status === 'Active'; }).map(function (b) {
      var p = product(d, b.product) || { name: b.product, unit: '' };
      return '<option value="' + esc(b.id) + '"' + (b.id === selected ? ' selected' : '') + '>' + esc(p.name + ' - ' + b.id + ' (' + b.currentQty + ' ' + p.unit + ')') + '</option>';
    }).join('');
  }

  function fieldInput(f) {
    var id = 'f_' + f.key, req = f.required ? ' required' : '', star = f.required ? ' <span class="req">*</span>' : '';
    if (f.type === 'select') {
      return '<label for="' + id + '">' + esc(f.label) + star + '</label><select id="' + id + '" name="' + esc(f.key) + '"' + req + '><option value="">Choose...</option>' +
        f.options.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select>';
    }
    if (f.type === 'text') return '<label for="' + id + '">' + esc(f.label) + star + '</label><input id="' + id + '" name="' + esc(f.key) + '"' + req + '>';
    return '<label for="' + id + '">' + esc(f.label) + star + '</label><div class="unit"><input id="' + id + '" name="' + esc(f.key) + '" type="number" inputmode="decimal" min="0" step="any"' + req + '><span>' + esc(f.unit) + '</span></div>';
  }

  function viewRecord(d, q) {
    var active = d.batches.filter(function (b) { return b.status === 'Active'; });
    if (!active.length) return header('Record today', '', '#/home') + '<main class="wrap"><div class="empty">You need an active batch first.</div><button class="btn" data-go="#/new-batch">Start a new batch</button></main>';
    var sel = q.batch || (active.length === 1 ? active[0].id : '');
    var b = batchOf(d, sel), p = b ? product(d, b.product) : null;
    return header('Record today', b ? (p ? p.name : '') + ' - ' + b.id : 'Choose a batch', '#/home') + '<main class="wrap"><form id="record">' +
      '<label for="batch">Batch <span class="req">*</span></label><select id="batch" name="batch" required><option value="">Choose your batch...</option>' + batchOptions(d, sel) + '</select>' +
      (p ? '<label for="date">Date</label><input id="date" name="date" type="date" value="' + today() + '" max="' + today() + '" required>' +
        p.fields.map(fieldInput).join('') +
        '<label for="notes">Notes (optional)</label><textarea id="notes" name="notes" placeholder="Anything the office should know"></textarea>' +
        '<button class="btn">Save record</button>' : '<p class="hint">Choose a batch to see the questions for it.</p>') + '<div id="err"></div></form></main>';
  }

  function viewNewBatch(d) {
    var opts = d.products.map(function (p) { return '<option value="' + esc(p.code) + '">' + esc(p.name) + '</option>'; }).join('');
    return header('New batch', 'When new animals arrive', '#/home') + '<main class="wrap"><form id="newbatch">' +
      '<label for="product">What are you raising? <span class="req">*</span></label><select id="product" name="product" required>' +
      (d.products.length > 1 ? '<option value="">Choose...</option>' : '') + opts + '</select>' +
      '<label for="start">Start date <span class="req">*</span></label><input id="start" name="start" type="date" value="' + today() + '" required>' +
      '<label for="qty">Number of animals <span class="req">*</span></label><input id="qty" name="qty" type="number" inputmode="numeric" min="1" step="1" required>' +
      '<p class="hint" id="ready"></p>' +
      '<label for="notes">Notes (optional)</label><textarea id="notes" name="notes" placeholder="Breed, supplier, house number..."></textarea>' +
      '<button class="btn">Save batch</button><div id="err"></div></form></main>';
  }

  function viewRequest(d) {
    var opts = d.inputs.map(function (i) { return '<option value="' + esc(i.code) + '">' + esc(i.name + ' (' + money(i.price) + ' per ' + i.unit.replace(/s$/, '') + ')') + '</option>'; }).join('');
    var reqs = d.requests.slice(0, 10).map(function (r) {
      var cls = r.status === 'Delivered' ? '' : r.status === 'Rejected' ? 'bad' : r.status === 'Approved' ? 'blue' : 'wait';
      return '<div class="card"><div class="row"><span class="title">' + esc(r.input) + '</span><span class="tag ' + cls + '">' + esc(r.status) + '</span></div>' +
        '<div class="muted">' + fmt(r.qty) + ' ' + esc(r.unit) + ' &middot; ' + money(r.total) + ' &middot; ' + prettyDate(r.date) + '</div></div>';
    }).join('');
    return header('Request inputs', 'Feed, chicks, vaccines...', '#/home') + '<main class="wrap"><form id="request">' +
      '<label for="input">What do you need? <span class="req">*</span></label><select id="input" name="input" required><option value="">Choose...</option>' + opts + '</select>' +
      '<label for="qty">Quantity <span class="req">*</span></label><div class="unit"><input id="qty" name="qty" type="number" inputmode="decimal" min="0" step="any" required><span id="unit"></span></div>' +
      '<p class="hint" id="cost"></p>' +
      '<label for="batch">For which batch? (optional)</label><select id="batch" name="batch"><option value="">Not for a specific batch</option>' + batchOptions(d) + '</select>' +
      '<label for="notes">Notes (optional)</label><textarea id="notes" name="notes"></textarea>' +
      '<p class="hint">The cost is charged to your account when the office delivers it.</p>' +
      '<button class="btn">Send request</button><div id="err"></div></form>' +
      (reqs ? '<h2>My recent requests</h2>' + reqs : '') + '</main>';
  }

  function viewHarvest(d, q) {
    var active = d.batches.filter(function (b) { return b.status === 'Active'; });
    if (!active.length) return header('Harvest', '', '#/home') + '<main class="wrap"><div class="empty">No active batch to harvest.</div></main>';
    var sel = q.batch || (active.length === 1 ? active[0].id : '');
    return header('Harvest', 'Animals taken out of a batch', '#/home') + '<main class="wrap"><form id="harvest">' +
      '<div class="note">Animals delivered for a cooperative order are counted automatically by the office. Record here only other harvests (own sale, home use) or to close a batch.</div>' +
      '<label for="batch">Batch <span class="req">*</span></label><select id="batch" name="batch" required><option value="">Choose...</option>' + batchOptions(d, sel) + '</select>' +
      '<label for="date">Date</label><input id="date" name="date" type="date" value="' + today() + '" max="' + today() + '" required>' +
      '<label for="qty">How many animals? <span class="req">*</span></label><input id="qty" name="qty" type="number" inputmode="numeric" min="0" step="1" required>' +
      '<label for="weight">Total weight (optional)</label><div class="unit"><input id="weight" name="weight" type="number" inputmode="decimal" min="0" step="any"><span>kg</span></div>' +
      '<label for="grade">Quality grade (optional)</label><select id="grade" name="grade"><option value="">-</option>' +
        (d.coop.grades || ['A', 'B', 'C']).map(function (g) { return '<option>' + esc(g) + '</option>'; }).join('') + '</select>' +
      '<label class="check"><input type="checkbox" id="final" name="final"> This closes the batch (no animals left)</label>' +
      '<label for="notes">Notes (optional)</label><textarea id="notes" name="notes"></textarea>' +
      '<button class="btn">Save harvest</button><div id="err"></div></form></main>';
  }

  function viewOrders(d) {
    var list = d.allocations.map(function (a) {
      var p = product(d, a.product) || { name: a.product };
      var cls = a.status === 'Proposed' ? 'wait' : a.status === 'Declined' ? 'bad' : a.status === 'Delivered' ? '' : 'blue';
      return '<div class="card"><div class="row"><span class="title">' + esc(p.name) + '</span><span class="tag ' + cls + '">' + esc(a.pending ? a.status + ' (sending)' : a.status) + '</span></div>' +
        '<div class="stats"><div class="stat"><b>' + fmt(a.qty) + '</b><span>' + esc(a.saleUnit) + '</span></div>' +
        '<div class="stat"><b>' + fmt(a.heads, 0) + '</b><span>animals (est.)</span></div><div class="stat"><b>' + money(a.value).replace(/\.00$/, '') + '</b><span>value</span></div></div>' +
        '<div class="muted">Order ' + esc(a.orderId) + ' &middot; batch ' + esc(a.batchId) + ' &middot; deliver by ' + prettyDate(a.deliveryDate) + ' &middot; ' + money(a.price) + ' per ' + esc(a.saleUnit) + '</div>' +
        (a.status === 'Proposed' && !a.pending ? '<div class="actions"><button class="btn small" data-alloc="' + esc(a.id) + '" data-accept="1">I can deliver</button>' +
          '<button class="btn small sec" data-alloc="' + esc(a.id) + '" data-accept="0">I cannot</button></div>' : '') + '</div>';
    }).join('');
    return header('Order shares', 'Your part of cooperative orders') + '<main class="wrap">' +
      '<p class="muted">When a buyer orders more than one farm can supply, the office shares the order among members. Confirm what you can deliver.</p>' +
      (list || '<div class="empty">No order shares yet.</div>') + '</main>' + nav('orders', d);
  }

  function viewAccount(d) {
    var bal = d.account.balance;
    var rows = d.account.entries.map(function (e) {
      return '<div class="card"><div class="row"><span class="title">' + esc(e.type) + '</span><b style="color:' + (e.amount < 0 ? 'var(--bad)' : 'var(--green-dark)') + '">' + money(e.amount) + '</b></div>' +
        '<div class="muted">' + prettyDate(e.date) + ' &middot; ' + esc(e.ref) + (e.notes ? ' &middot; ' + esc(e.notes) : '') + '</div></div>';
    }).join('');
    return header('My account', d.member.id) + '<main class="wrap">' +
      '<div class="card"><div class="muted">' + (bal >= 0 ? 'The cooperative owes you' : 'You owe the cooperative') + '</div>' +
      '<div class="balance" style="color:' + (bal < 0 ? 'var(--bad)' : 'var(--green-dark)') + '">' + money(Math.abs(bal)) + '</div>' +
      '<div class="muted">Sales are added when an order is delivered; inputs are charged when you receive them.</div></div>' +
      '<h2>Recent entries</h2>' + (rows || '<div class="empty">No entries yet.</div>') +
      '<button class="btn sec" data-go="#/request">See my input requests</button>' +
      '<button class="btn sec" data-act="sync">Sync now</button>' +
      '<button class="btn bad" data-act="logout">Log out of this phone</button>' +
      '<p class="muted" style="text-align:center">' + esc(d.member.name) + ' &middot; ' + esc(d.member.id) + '</p></main>' + nav('account', d);
  }

  // ---- render and events ----------------------------------------------------------------
  function render() {
    var app = $('#app'), r = route(), d = data();
    if (!S.session || !d) { if (r.name !== 'login') { history.replaceState(null, '', '#/login'); } app.innerHTML = viewLogin(); bindLogin(); return; }
    if (r.name === 'login') { history.replaceState(null, '', '#/home'); r.name = 'home'; }
    var views = { home: viewHome, batches: viewBatches, record: viewRecord, 'new-batch': viewNewBatch, request: viewRequest, harvest: viewHarvest, orders: viewOrders, account: viewAccount };
    var keepScroll = render.last === location.hash;
    app.innerHTML = (views[r.name] || viewHome)(d, r.q);
    if (!keepScroll) window.scrollTo(0, 0);
    render.last = location.hash;
    bindForms(d, r);
  }

  /** Background updates (sync, signal change) must never wipe a form the farmer is filling in. */
  var FORM_VIEWS = ['record', 'new-batch', 'request', 'harvest'];
  function refresh() {
    var pill = document.querySelector('.top .pill');
    if (S.session && pill && FORM_VIEWS.indexOf(route().name) !== -1) {
      var tmp = document.createElement('div'); tmp.innerHTML = syncPill();
      pill.replaceWith(tmp.firstChild);
      return;
    }
    render();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-go],[data-act],[data-del],[data-alloc]');
    if (!t) return;
    if (t.dataset.go) { e.preventDefault(); go(t.dataset.go); return; }
    if (t.dataset.del) {
      if (confirm('Delete this record from the phone? It was not saved on the server.')) {
        S.queue = S.queue.filter(function (o) { return o.opId !== t.dataset.del; }); save(); render();
      }
      return;
    }
    if (t.dataset.alloc) {
      var accept = t.dataset.accept === '1';
      if (!accept && !confirm('Tell the office you cannot deliver this share?')) return;
      S.queue.push({ opId: uid(), type: 'allocationResponse', data: { allocationId: t.dataset.alloc, accept: accept }, created: new Date().toISOString() });
      save(); render(); toast(accept ? 'Thank you. The office will plan with your share.' : 'The office will share it with other farmers.'); sync(false);
      return;
    }
    var act = t.dataset.act;
    if (act === 'sync') sync(true);
    if (act === 'install' && S.installPrompt) { S.installPrompt.prompt(); S.installPrompt = null; render(); }
    if (act === 'logout') {
      var waiting = S.queue.filter(function (o) { return !o.error; }).length;
      if (!confirm(waiting ? waiting + ' record(s) are not sent yet and will be kept until you log in again. Log out?' : 'Log out of this phone?')) return;
      if (S.online) api({ action: 'logout', token: S.session.token }).catch(function () {});
      endSession('Logged out.');
    }
  });

  function showErr(msg) { var el = $('#err'); if (el) el.innerHTML = msg ? '<div class="err">' + esc(msg) + '</div>' : ''; }

  function bindLogin() {
    var f = $('#login'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var id = $('#mid').value.trim().toUpperCase(), pin = $('#pin').value.trim(), btn = $('#go');
      if (!navigator.onLine) { showErr('You need internet for the first login.'); return; }
      btn.disabled = true; btn.textContent = 'Checking...'; showErr('');
      api({ action: 'login', id: id, pin: pin, device: (navigator.userAgent.match(/\(([^)]+)\)/) || [, 'Phone'])[1].slice(0, 80) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.message);
          if (S.server && S.server.member.id !== r.data.member.id) S.queue = [];   // different member on this phone
          S.session = { token: r.token, memberId: r.data.member.id, name: r.data.member.name };
          store.set(KEYS.session, S.session);
          S.server = r.data; S.lastSync = new Date().toISOString(); save();
          go('#/home');
          if (S.queue.length) sync(false);
        })
        .catch(function (err) { showErr(err.message); btn.disabled = false; btn.textContent = 'Log in'; });
    });
  }

  function bindForms(d, r) {

    (function (f) {   // each form keeps its own reference
      if (!f) return;
      $('#batch').addEventListener('change', function () { go('#/record?batch=' + encodeURIComponent(this.value)); });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var b = batchOf(d, f.batch.value); if (!b) return showErr('Choose a batch.');
        var p = product(d, b.product), values = {};
        p.fields.forEach(function (fl) { var el = f.elements[fl.key]; if (el && el.value !== '') values[fl.key] = fl.type === 'number' ? Number(el.value) : el.value; });
        if ((+values.deaths || 0) > b.currentQty) return showErr('Deaths cannot be more than the ' + b.currentQty + ' animals in this batch.');
        queueOp('dailyRecord', { batchId: b.id, date: f.date.value, values: values, notes: f.notes.value.trim() }, 'Record saved.');
      });
    })($('#record'));
    (function (f) {   // each form keeps its own reference
      if (!f) return;
      var upd = function () {
        var p = product(d, f.product.value);
        $('#ready').textContent = p && f.start.value ? 'Expected ready around ' + prettyDate(addDays(f.start.value, p.cycleDays)) + ' (' + p.cycleDays + ' days).' : '';
      };
      f.product.addEventListener('change', upd); f.start.addEventListener('change', upd); upd();
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var qty = Math.round(+f.qty.value);
        if (qty < 1) return showErr('Enter the number of animals.');
        queueOp('createBatch', { batchId: newBatchId(), product: f.product.value, startDate: f.start.value, startQty: qty, notes: f.notes.value.trim() }, 'Batch saved.');
      });
    })($('#newbatch'));
    (function (f) {   // each form keeps its own reference
      if (!f) return;
      var cost = function () {
        var it = d.inputs.filter(function (i) { return i.code === f.input.value; })[0];
        $('#unit').textContent = it ? it.unit : '';
        $('#cost').textContent = it && +f.qty.value > 0 ? 'Estimated cost: ' + money(+f.qty.value * it.price) : '';
      };
      f.input.addEventListener('change', cost); f.qty.addEventListener('input', cost);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!(+f.qty.value > 0)) return showErr('Enter a quantity above zero.');
        queueOp('inputRequest', { inputCode: f.input.value, qty: +f.qty.value, batchId: f.batch.value, notes: f.notes.value.trim() }, 'Request saved.');
      });
    })($('#request'));
    (function (f) {   // each form keeps its own reference
      if (!f) return;
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var b = batchOf(d, f.batch.value); if (!b) return showErr('Choose a batch.');
        var qty = Math.round(+f.qty.value || 0);
        if (qty > b.currentQty) return showErr('This batch only has ' + b.currentQty + ' animals left.');
        if (qty === 0 && !f.final.checked) return showErr('Enter how many animals, or tick "This closes the batch".');
        if (f.final.checked && !confirm('Close batch ' + b.id + '? You cannot add records to it afterwards.')) return;
        queueOp('harvest', { batchId: b.id, date: f.date.value, qty: qty, weightKg: +f.weight.value || 0, grade: f.grade.value, final: f.final.checked, notes: f.notes.value.trim() }, 'Harvest saved.');
      });
    })($('#harvest'));
  }

  // ---- start ----------------------------------------------------------------------------
  window.addEventListener('online', function () { S.online = true; refresh(); sync(false); });
  window.addEventListener('offline', function () { S.online = false; refresh(); });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installPrompt = e; refresh(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') sync(false); });
  setInterval(function () { if (document.visibilityState === 'visible') sync(false); }, 5 * 60 * 1000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function () {});

  render();
  if (S.session) sync(false);
})();
