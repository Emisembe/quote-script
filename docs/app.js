/*
 * Cooperative Member App (offline-first).
 *
 * Everything a farmer records is saved on the phone first (localStorage) as an
 * "op" with its own ID, then sent to the Google Apps Script server when there
 * is signal. The server skips ops it already has, so sending twice is safe.
 *
 * Works for any product (animals, crops, mushrooms, eggs, milk, honey): the
 * words, units and questions come from the Sheet. Every text on screen comes
 * from texts.js and can be changed or translated in the Sheet's "Texts" tab
 * (English, Kiswahili, Français built in; add any language as a column).
 */
(function () {
  'use strict';

  var CFG = window.COOP_CONFIG || {};
  var KEYS = { session: 'coop.session', data: 'coop.data', queue: 'coop.queue', lastSync: 'coop.lastSync', texts: 'coop.texts', acting: 'coop.acting' };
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
    texts: store.get(KEYS.texts, {}),         // the office's own wording (kept for the login screen too)
    acting: store.get(KEYS.acting, ''),       // field officers: the member they are recording for
    syncing: false, online: navigator.onLine, installPrompt: null
  };
  function save() {
    store.set(KEYS.queue, S.queue);
    if (S.server) store.set(KEYS.data, S.server);
    if (S.lastSync) store.set(KEYS.lastSync, S.lastSync);
  }
  function setServer(d) {
    S.server = d;
    S.texts = (d && d.texts) || {};
    store.set(KEYS.texts, S.texts);
  }

  // ---- texts --------------------------------------------------------------------------
  var BASE = window.COOP_TEXTS || {};
  /** Text for a key, {placeholders} filled in. Not HTML-escaped: wrap in esc() when building HTML. */
  function tr(key, vars, fallback) {
    var t = S.texts[key] || BASE[key];
    if (t === undefined) t = fallback !== undefined ? fallback : key;
    return String(t).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m; });
  }
  function T(key, vars) { return tr(key, vars); }
  function E(key, vars) { return esc(tr(key, vars)); }
  function statusText(s) { return tr('status_' + s, null, s); }
  function ledgerText(type) { return tr('ledger_' + String(type).replace(/\W+/g, '_'), null, type); }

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
  /** Date in the phone's own language, e.g. "16 Dec 2026". */
  /** Language of dates and numbers: the "locale" text (en, sw, fr...), else the phone's own. */
  function loc() { var l = tr('locale', null, ''); return l && l !== 'locale' ? l : undefined; }
  function prettyDate(iso) {
    if (!iso) return '';
    var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), o = { day: 'numeric', month: 'short', year: 'numeric' };
    try { return d.toLocaleDateString(loc(), o); } catch (e) { try { return d.toLocaleDateString(undefined, o); } catch (x) { return iso; } }
  }
  function fmt(n, d) { n = Number(n) || 0; return n.toLocaleString(undefined, { maximumFractionDigits: d === undefined ? 1 : d }); }
  function money(n) {
    var coop = (S.server && S.server.coop) || {}, d = coop.decimals === undefined ? 2 : coop.decimals;
    return ((coop.currency || '') + ' ' + (Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d })).trim();
  }
  function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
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
  var LOSS_KEYS = ['loss', 'deaths'];
  function lossIn(values) { return LOSS_KEYS.reduce(function (s, k) { return s + Math.round(+values[k] || 0); }, 0); }
  function isKg(u) { return /^(kg|kgs|kilo|kilos|kilogram|kilograms)$/i.test(String(u || '').trim()); }
  /** Sale units one unit gives (2.2 kg per bird, 0.9 heads per cabbage plant). */
  function factor(p, b) {
    if (p.kind === 'Stock' && isKg(p.saleUnit)) return Math.max(b && b.avgWeight || 0, p.perUnit || 1) || 1;
    return p.perUnit || 1;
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
    if (!CFG.API_URL || /PASTE/.test(CFG.API_URL)) return Promise.reject(new Error(T('not_connected')));
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
    // text/plain body = a "simple" request, so Google's server needs no CORS preflight.
    return fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify(payload), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error(T('server_error') + ' ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }

  /**
   * What the farmer sees: last server data plus everything still waiting on the phone.
   * A field officer also gets the members they record for (d.clients); the screens then show
   * the member chosen under "Working for" (S.acting), and new records are made for that member.
   */
  function data() {
    if (!S.server) return null;
    var d = clone(S.server), own = d.member.id;
    var slices = {};
    slices[own] = { member: d.member, batches: d.batches, requests: d.requests, allocations: d.allocations, account: d.account };
    (d.clients || []).forEach(function (c) { slices[c.member.id] = c; });
    S.queue.forEach(function (op) {
      if (op.error) return;
      var sl = slices[op.data.memberId || own];
      if (sl) applyLocal({ products: d.products, inputs: d.inputs, batches: sl.batches, requests: sl.requests, allocations: sl.allocations }, op);
    });
    d.people = [];
    if (d.clients && d.clients.length) {
      if (d.member.products.length || d.batches.length) d.people.push(slices[own].member);
      d.clients.forEach(function (c) { d.people.push(c.member); });
    }
    var actId = d.people.length ? (slices[S.acting] ? S.acting : d.people[0].id) : own;
    var cur = slices[actId];
    d.self = d.member;
    d.acting = actId === own ? null : cur.member;
    d.member = cur.member; d.batches = cur.batches; d.requests = cur.requests; d.allocations = cur.allocations; d.account = cur.account;
    var codes = cur.member.products || [];
    d.products = d.products.filter(function (p) { return codes.indexOf(p.code) !== -1; });
    d.inputs = d.inputs.filter(function (i) { return !i.products.length || i.products.some(function (c) { return codes.indexOf(c) !== -1; }); });
    return d;
  }
  function product(d, code) { return d.products.filter(function (p) { return p.code === code; })[0]; }
  function productOrBlank(d, code) {
    return product(d, code) || { code: code, name: code, kind: 'Stock', unit: '', saleUnit: '', perUnit: 1, grades: [], fields: [], lossLabel: T('default_loss_label') };
  }
  function batchOf(d, id) { return d.batches.filter(function (b) { return b.id === id; })[0]; }

  function applyLocal(d, op) {
    var x = op.data;
    if (op.type === 'createBatch') {
      var p = product(d, x.product) || { cycleDays: 0 };
      d.batches.push({ id: x.batchId, product: x.product, startDate: x.startDate, startQty: +x.startQty,
        expectedReady: p.cycleDays ? addDays(x.startDate, p.cycleDays) : '', status: 'Active', currentQty: +x.startQty,
        avgWeight: 0, feedKg: 0, losses: 0, unitsRemoved: 0, outputHarvested: 0, outputForSale: 0, outputSold: 0, notes: x.notes || '', pending: true });
    } else if (op.type === 'dailyRecord') {
      var b = batchOf(d, x.batchId); if (!b) return;
      var v = x.values || {}, loss = lossIn(v), out = r2(+v.output || 0);
      b.losses += loss; b.currentQty = Math.max(0, b.currentQty - loss);
      b.feedKg = r2(b.feedKg + (+v.feed_kg || 0));
      if (+v.avg_weight_kg > 0) { b.avgWeight = +v.avg_weight_kg; b.weightDate = x.date; }
      if (out > 0) { b.outputHarvested = r2(b.outputHarvested + out); b.outputForSale = r2(b.outputForSale + out); }
      b.pending = true; b.lastRecord = x.date;
    } else if (op.type === 'inputRequest') {
      var it = d.inputs.filter(function (i) { return i.code === x.inputCode; })[0] || { name: x.inputCode, unit: '', price: 0 };
      d.requests.unshift({ id: '', date: op.created.slice(0, 10), input: it.name, qty: +x.qty, unit: it.unit, total: r2(+x.qty * it.price), status: 'Waiting', pending: true });
    } else if (op.type === 'harvest') {
      var h = batchOf(d, x.batchId); if (!h) return;
      var u = Math.round(+x.units || 0), o = r2(+x.output || 0);
      h.unitsRemoved += u; h.currentQty = Math.max(0, h.currentQty - u);
      h.outputHarvested = r2(h.outputHarvested + o);
      if (x.forSale) h.outputForSale = r2(h.outputForSale + o);
      if (x.final || h.currentQty === 0) h.status = 'Harvested';
      h.pending = true;
    } else if (op.type === 'allocationResponse') {
      var a = d.allocations.filter(function (z) { return z.id === x.allocationId; })[0];
      if (a) { a.status = x.accept ? 'Confirmed' : 'Declined'; a.pending = true; }
    }
  }

  /** Saves an op on the phone. Returns false if the phone's storage is full (nothing is lost then: the form stays). */
  function pushOp(type, payload, d) {
    if (d && d.acting) payload.memberId = d.acting.id;
    S.queue.push({ opId: uid(), type: type, data: payload, created: new Date().toISOString() });
    try { save(); return true; }
    catch (e) { S.queue.pop(); try { save(); } catch (x) { /* nothing more to do */ } toast(T('err_storage_full')); return false; }
  }
  function queueOp(type, payload, message, d) {
    if (!pushOp(type, payload, d)) return;
    toast(message + ' ' + (S.online ? T('saved_sending') : T('saved_offline')));
    go('#/home');
    setTimeout(function () { sync(false); }, 300);
  }
  var MAX_SYNC_CHARS = 4000000;   // photos make ops big: send at most about 4 MB at a time
  function nextBatch() {
    var out = [], size = 0;
    S.queue.some(function (o) {
      if (o.error) return false;
      var n = JSON.stringify(o.data).length;
      if (out.length && (out.length >= 50 || size + n > MAX_SYNC_CHARS)) return true;
      out.push(o); size += n; return false;
    });
    return out;
  }

  function sync(manual) {
    if (S.syncing || !S.session) return Promise.resolve();
    if (!navigator.onLine) { S.online = false; refresh(); if (manual) toast(T('no_connection')); return Promise.resolve(); }
    S.syncing = true; refresh();
    var pending = nextBatch();
    var req = pending.length
      ? { action: 'sync', token: S.session.token, ops: pending.map(function (o) { return { opId: o.opId, type: o.type, data: o.data }; }) }
      : { action: 'data', token: S.session.token };
    return api(req).then(function (r) {
      if (!r.ok) {
        if (r.code === 'AUTH') { endSession(r.message); return; }
        throw new Error(r.message || T('server_error'));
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
      setServer(r.data); S.lastSync = new Date().toISOString(); S.online = true;
      save();
      if (failed) toast(T('need_attention', { n: failed }));
      else if (manual || pending.length) toast(pending.length ? T('all_sent_toast') : T('up_to_date'));
      if (S.queue.some(function (o) { return !o.error; }) && pending.length) { S.syncing = false; return sync(false); }
    }).catch(function (e) {
      if (manual) toast(T('could_not_reach', { error: e.message }));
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
    if (S.syncing) return '<button class="pill busy" data-act="sync">' + E('pill_sending') + '</button>';
    if (!S.online) return '<button class="pill off" data-act="sync">' + E('pill_offline') + (waiting ? ' (' + E('pill_saved', { n: waiting }) + ')' : '') + '</button>';
    if (waiting) return '<button class="pill wait" data-act="sync">' + E('pill_to_send', { n: waiting }) + '</button>';
    return '<button class="pill ok" data-act="sync">' + E('pill_all_sent') + '</button>';
  }
  function header(title, sub, back) {
    return '<header class="top"><div class="wrap">' + (back ? '<button class="back" data-go="' + back + '" aria-label="' + E('back') + '">&#8249;</button>' : '') +
      '<h1>' + esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</h1>' + syncPill() + '</div></header>';
  }
  function nav(active, d) {
    var proposed = d ? d.allocations.filter(function (a) { return a.status === 'Proposed'; }).length : 0;
    var item = function (key, label, ic, badge) {
      return '<button class="' + (active === key ? 'on' : '') + '" data-go="#/' + key + '">' + icon(ic, 24) + esc(label) +
        (badge ? '<span class="badge">' + badge + '</span>' : '') + '</button>';
    };
    return '<nav class="bottom">' + item('home', T('nav_home'), 'home') + item('batches', T('nav_batches'), 'batch') +
      item('orders', T('nav_orders'), 'orders', proposed) + item('account', T('nav_account'), 'account') + '</nav>';
  }
  var REQ = ' <span class="req">*</span>';
  function label(forId, text, required) { return '<label for="' + forId + '">' + esc(text) + (required ? REQ : '') + '</label>'; }

  // ---- screens ------------------------------------------------------------------------
  function viewLogin() {
    return '<main class="wrap login"><img class="logo" src="icons/icon-192.png" alt="">' +
      '<h1>' + E('app_title') + '</h1><p class="sub">' + E('login_sub') + '</p>' +
      '<form id="login">' + label('mid', T('member_id')) +
      '<input id="mid" autocomplete="username" autocapitalize="characters" spellcheck="false" required placeholder="' + E('member_id_ph') + '">' +
      label('pin', T('pin')) + '<input id="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" required placeholder="' + E('pin_ph') + '">' +
      '<button class="btn" id="go">' + E('log_in') + '</button><div id="err"></div>' +
      '<p class="hint">' + E('login_hint') + '</p></form></main>';
  }

  function stat(value, text) { return '<div class="stat"><b>' + value + '</b><span>' + esc(text) + '</span></div>'; }

  function batchCard(d, b, withActions) {
    var p = productOrBlank(d, b.product);
    var left = daysUntil(b.expectedReady), span = b.expectedReady ? Math.max(1, daysUntil(b.expectedReady) - daysUntil(b.startDate)) : 1;
    var done = Math.min(100, Math.max(0, Math.round((1 - left / span) * 100)));
    var tag = b.status !== 'Active' ? '<span class="tag blue">' + esc(statusText(b.status)) + '</span>'
      : b.pending ? '<span class="tag wait">' + E('status_waiting') + '</span>'
      : left === null ? ''
      : left <= 0 ? '<span class="tag">' + E('status_ready') + '</span>' : '<span class="tag">' + E('days_to_go', { n: left }) + '</span>';
    var weighs = p.fields.some(function (f) { return f.key === 'avg_weight_kg'; });
    var third = weighs ? stat(b.avgWeight ? fmt(b.avgWeight, 2) : '&ndash;', T('stat_avg_kg'))
      : stat(fmt(b.outputHarvested), T('stat_output', { saleUnit: p.saleUnit }));
    var inStore = r2(b.outputForSale - b.outputSold);
    var lines = [];
    if (b.feedKg > 0) lines.push(E('feed_line', { n: fmt(b.feedKg) }));
    if (b.unitsRemoved > 0) lines.push(E('removed_line', { n: fmt(b.unitsRemoved, 0), unit: p.unit }));
    if (inStore > 0) lines.push(E('store_line', { n: fmt(inStore), saleUnit: p.saleUnit }));
    if (b.outputSold > 0) lines.push(E('sold_line', { n: fmt(b.outputSold), saleUnit: p.saleUnit }));
    if (b.lastRecord) lines.push(E('last_record', { date: prettyDate(b.lastRecord) }));
    return '<div class="card"><div class="row"><span class="title">' + esc(p.name) + '</span>' + tag + '</div>' +
      '<div class="muted">' + E('batch_line', { id: b.id, start: prettyDate(b.startDate) }) +
        (b.expectedReady ? ' &middot; ' + E('batch_ready_line', { date: prettyDate(b.expectedReady) }) : '') + '</div>' +
      (b.status === 'Active' && b.expectedReady ? '<div class="progress"><i style="width:' + done + '%"></i></div>' : '') +
      '<div class="stats">' + stat(fmt(b.currentQty, 0), T('stat_now', { unit: p.unit })) + stat(fmt(b.losses, 0), p.lossLabel) + third + '</div>' +
      (lines.length ? '<div class="muted">' + lines.join(' &middot; ') + '</div>' : '') +
      (withActions && b.status === 'Active' ? '<div class="actions"><button class="btn small" data-go="#/record?batch=' + esc(b.id) + '">' + E('btn_record') + '</button>' +
        '<button class="btn small sec" data-go="#/harvest?batch=' + esc(b.id) + '">' + E('btn_harvest') + '</button></div>' : '') + '</div>';
  }

  function attention() {
    var bad = S.queue.filter(function (o) { return o.error; });
    if (!bad.length) return '';
    return '<h2>' + E('attention_title') + '</h2>' + bad.map(function (o) {
      return '<div class="card"><div class="row"><span class="title">' + esc(opLabel(o)) + '</span><span class="tag bad">' + E('not_saved') + '</span></div>' +
        '<div class="err">' + esc(o.error) + '</div><div class="actions"><button class="btn small sec" data-del="' + esc(o.opId) + '">' + E('delete_record') + '</button></div></div>';
    }).join('');
  }
  function opLabel(o) {
    return tr('op_' + o.type, null, o.type) + ' ' + (o.data.batchId || o.data.inputCode || '') + (o.data.memberId ? ' - ' + o.data.memberId : '') +
      ' (' + prettyDate(o.created.slice(0, 10)) + ')';
  }

  function viewHome(d) {
    var active = d.batches.filter(function (b) { return b.status === 'Active'; });
    var proposed = d.allocations.filter(function (a) { return a.status === 'Proposed'; }).length;
    var tile = function (go, ic, text, badge, cls) {
      return '<button class="tile ' + (cls || '') + '" data-go="' + go + '">' + icon(ic, cls ? 34 : 28) + '<b>' + esc(text) + '</b>' + (badge ? '<span class="badge">' + badge + '</span>' : '') + '</button>';
    };
    var last = S.lastSync ? T('last_sent', { time: new Date(S.lastSync).toLocaleString(loc() || [], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : T('not_synced');
    return header(d.coop.name, T('hello', { name: (d.self || d.member).name.split(' ')[0] })) + '<main class="wrap">' + actingPicker(d) +
      '<div class="tiles">' + tile('#/record', 'record', T('tile_record'), 0, 'main') + tile('#/new-batch', 'plus', T('tile_new_batch')) +
      tile('#/request', 'inputs', T('tile_request')) + tile('#/harvest', 'harvest', T('tile_harvest')) + tile('#/orders', 'orders', T('tile_orders'), proposed) + '</div>' +
      (S.installPrompt ? '<button class="btn sec" data-act="install">' + E('install_app') + '</button>' : '') +
      attention() +
      '<h2>' + E('my_active_batches', { n: active.length }) + '</h2>' +
      (active.length ? active.map(function (b) { return batchCard(d, b, true); }).join('') : '<div class="empty">' + E('no_active_batch') + '</div>') +
      '<p class="muted" style="text-align:center">' + esc(last) + (d.coop.phone ? ' &middot; ' + E('office', { phone: d.coop.phone }) : '') + '</p></main>' + nav('home', d);
  }

  /** Field officers choose the member they are recording for. */
  function actingPicker(d) {
    if (!d.people || !d.people.length) return '';
    return '<div class="card acting">' + label('acting', T('working_for')) + '<select id="acting">' + d.people.map(function (m) {
      var me = m.id === d.self.id;
      return '<option value="' + esc(m.id) + '"' + (m.id === d.member.id ? ' selected' : '') + '>' +
        esc(me ? T('myself', { name: m.name }) : m.name + ' (' + m.id + (m.location ? ', ' + m.location : '') + ')') + '</option>';
    }).join('') + '</select><p class="hint">' + E('officer_hint') + '</p></div>';
  }
  function forBanner(d) { return d.acting ? '<div class="note for">' + E('recording_for', { name: d.acting.name + ' (' + d.acting.id + ')' }) + '</div>' : ''; }
  /** Photo and location parts of a form (only when the office switched them on in Settings). */
  function extrasFields(d) {
    return (d.coop.photos ? label('photo', T('photo_optional')) +
      '<input id="photo" type="file" accept="image/*" capture="environment"><div id="photoPrev" class="photo-prev"></div>' : '') +
      (d.coop.gps ? '<p class="hint" id="gps"></p>' : '');
  }

  function viewBatches(d) {
    var all = d.batches.slice().sort(function (a, b) { return (b.startDate || '').localeCompare(a.startDate || ''); });
    return header(T('my_batches'), T('n_total', { n: d.batches.length })) + '<main class="wrap">' +
      '<button class="btn" data-go="#/new-batch">' + E('start_new_batch') + '</button><h2>' + E('all_batches') + '</h2>' +
      (all.length ? all.map(function (b) { return batchCard(d, b, true); }).join('') : '<div class="empty">' + E('no_batches') + '</div>') + '</main>' + nav('batches', d);
  }

  function batchOptions(d, selected) {
    return d.batches.filter(function (b) { return b.status === 'Active'; }).map(function (b) {
      var p = productOrBlank(d, b.product);
      return '<option value="' + esc(b.id) + '"' + (b.id === selected ? ' selected' : '') + '>' + esc(p.name + ' - ' + b.id + ' (' + b.currentQty + ' ' + p.unit + ')') + '</option>';
    }).join('');
  }
  function batchSelect(d, sel, required, firstText) {
    return label('batch', T('batch_label'), required) + '<select id="batch" name="batch"' + (required ? ' required' : '') + '><option value="">' +
      esc(firstText || T('choose_batch')) + '</option>' + batchOptions(d, sel) + '</select>';
  }

  function fieldInput(f) {
    var id = 'f_' + f.key, req = f.required ? ' required' : '';
    if (f.type === 'select') {
      return label(id, f.label, f.required) + '<select id="' + id + '" name="' + esc(f.key) + '"' + req + '><option value="">' + E('choose') + '</option>' +
        f.options.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select>';
    }
    if (f.type === 'text') return label(id, f.label, f.required) + '<input id="' + id + '" name="' + esc(f.key) + '"' + req + '>';
    return label(id, f.label, f.required) + '<div class="unit"><input id="' + id + '" name="' + esc(f.key) + '" type="number" inputmode="decimal" min="0" step="any"' + req + '><span>' + esc(f.unit) + '</span></div>';
  }
  function noBatch(title) {
    return header(title, '', '#/home') + '<main class="wrap"><div class="empty">' + E('need_active_batch') + '</div><button class="btn" data-go="#/new-batch">' + E('start_new_batch') + '</button></main>';
  }
  function dateField() { return label('date', T('date')) + '<input id="date" name="date" type="date" value="' + today() + '" max="' + today() + '" required>'; }
  function notesField(ph) { return label('notes', T('notes_optional')) + '<textarea id="notes" name="notes" placeholder="' + esc(ph || T('notes_ph')) + '"></textarea>'; }

  function viewRecord(d, q) {
    var active = d.batches.filter(function (b) { return b.status === 'Active'; });
    if (!active.length) return noBatch(T('tile_record'));
    var sel = q.batch || (active.length === 1 ? active[0].id : '');
    var b = batchOf(d, sel), p = b ? productOrBlank(d, b.product) : null;
    return header(T('tile_record'), b ? p.name + ' - ' + b.id : T('choose_batch_title'), '#/home') + '<main class="wrap">' + forBanner(d) + '<form id="record">' +
      batchSelect(d, sel, true) +
      (p ? dateField() + p.fields.map(fieldInput).join('') + notesField() + extrasFields(d) + '<button class="btn">' + E('save_record') + '</button>'
         : '<p class="hint">' + E('choose_batch_hint') + '</p>') + '<div id="err"></div></form></main>';
  }

  function viewNewBatch(d) {
    var opts = d.products.map(function (p) { return '<option value="' + esc(p.code) + '">' + esc(p.name) + '</option>'; }).join('');
    var first = d.products.length === 1 ? d.products[0] : null;
    if (!d.products.length) return header(T('new_batch_title'), '', '#/home') + '<main class="wrap">' + forBanner(d) + '<div class="empty">' + E('no_products') + '</div></main>';
    return header(T('new_batch_title'), T('new_batch_sub'), '#/home') + '<main class="wrap">' + forBanner(d) + '<form id="newbatch">' +
      label('product', T('what_producing'), true) + '<select id="product" name="product" required>' +
      (d.products.length > 1 ? '<option value="">' + E('choose') + '</option>' : '') + opts + '</select>' +
      label('start', T('start_date'), true) + '<input id="start" name="start" type="date" value="' + today() + '" required>' +
      '<label for="qty" id="qtyLabel">' + E('start_qty', { unit: first ? first.unit : '' }) + REQ + '</label>' +
      '<input id="qty" name="qty" type="number" inputmode="numeric" min="1" step="1" required>' +
      '<p class="hint" id="ready"></p>' + notesField(T('batch_notes_ph')) + (d.coop.gps ? '<p class="hint" id="gps"></p>' : '') +
      '<button class="btn">' + E('save_batch') + '</button><div id="err"></div></form></main>';
  }

  function viewRequest(d) {
    var opts = d.inputs.map(function (i) { return '<option value="' + esc(i.code) + '">' + esc(i.name + ' (' + T('price_per', { price: money(i.price), unit: i.unit }) + ')') + '</option>'; }).join('');
    var reqs = d.requests.slice(0, 10).map(function (r) {
      var cls = r.status === 'Delivered' ? '' : r.status === 'Rejected' ? 'bad' : r.status === 'Approved' ? 'blue' : 'wait';
      return '<div class="card"><div class="row"><span class="title">' + esc(r.input) + '</span><span class="tag ' + cls + '">' +
        esc(r.pending ? T('status_waiting') : statusText(r.status)) + '</span></div>' +
        '<div class="muted">' + fmt(r.qty) + ' ' + esc(r.unit) + ' &middot; ' + money(r.total) + ' &middot; ' + prettyDate(r.date) + '</div></div>';
    }).join('');
    return header(T('request_title'), T('request_sub'), '#/home') + '<main class="wrap">' + forBanner(d) + '<form id="request">' +
      label('input', T('what_need'), true) + '<select id="input" name="input" required><option value="">' + E('choose') + '</option>' + opts + '</select>' +
      label('qty', T('quantity'), true) + '<div class="unit"><input id="qty" name="qty" type="number" inputmode="decimal" min="0" step="any" required><span id="unit"></span></div>' +
      '<p class="hint" id="cost"></p>' +
      label('batch', T('for_batch')) + '<select id="batch" name="batch"><option value="">' + E('not_for_batch') + '</option>' + batchOptions(d) + '</select>' +
      notesField() + '<p class="hint">' + E('request_charge_hint') + '</p>' +
      '<button class="btn">' + E('send_request') + '</button><div id="err"></div></form>' +
      (reqs ? '<h2>' + E('recent_requests') + '</h2>' + reqs : '') + '</main>';
  }

  function viewHarvest(d, q) {
    var active = d.batches.filter(function (b) { return b.status === 'Active'; });
    if (!active.length) return noBatch(T('harvest_title'));
    var sel = q.batch || (active.length === 1 ? active[0].id : '');
    var b = batchOf(d, sel), p = b ? productOrBlank(d, b.product) : null;
    var body = '';
    if (p) {
      body = '<div class="note">' + (p.kind === 'Yield' ? E('harvest_note_yield', { unit: p.unit }) : E('harvest_note_stock')) + '</div>' + dateField() +
        label('output', T('output_qty', { saleUnit: p.saleUnit })) +
        '<div class="unit"><input id="output" name="output" type="number" inputmode="decimal" min="0" step="any"><span>' + esc(p.saleUnit) + '</span></div>' +
        label('units', T('units_removed', { unit: p.unit })) +
        '<div class="unit"><input id="units" name="units" type="number" inputmode="numeric" min="0" step="1"><span>' + esc(p.unit) + '</span></div>' +
        (p.grades.length ? label('grade', T('grade')) + '<select id="grade" name="grade"><option value="">-</option>' +
          p.grades.map(function (g) { return '<option>' + esc(g) + '</option>'; }).join('') + '</select>' : '') +
        '<label class="check"><input type="checkbox" id="forSale" name="forSale" checked> ' + E('for_sale') + '</label>' +
        '<label class="check"><input type="checkbox" id="final" name="final"> ' + E('closes_batch') + '</label>' +
        notesField() + extrasFields(d) + '<button class="btn">' + E('save_harvest') + '</button>';
    } else body = '<p class="hint">' + E('choose_batch_hint') + '</p>';
    return header(T('harvest_title'), b ? p.name + ' - ' + b.id : T('harvest_sub'), '#/home') + '<main class="wrap">' + forBanner(d) + '<form id="harvest">' +
      batchSelect(d, sel, true) + body + '<div id="err"></div></form></main>';
  }

  function viewOrders(d) {
    var list = d.allocations.map(function (a) {
      var p = productOrBlank(d, a.product);
      var cls = a.status === 'Proposed' ? 'wait' : a.status === 'Declined' ? 'bad' : a.status === 'Delivered' ? '' : 'blue';
      var st = statusText(a.status);
      var second = a.source === 'Harvested' ? stat('&#10003;', T('from_store'))
        : a.source === 'Expected' ? stat('&#8987;', T('from_expected')) : stat(fmt(a.estUnits, 0), T('est_units', { unit: p.unit }));
      return '<div class="card"><div class="row"><span class="title">' + esc(p.name) + '</span><span class="tag ' + cls + '">' +
        esc(a.pending ? T('sending_suffix', { status: st }) : st) + '</span></div>' +
        '<div class="stats">' + stat(fmt(a.qty), a.saleUnit) + second + stat(esc(money(a.value)), T('value')) + '</div>' +
        '<div class="muted">' + E('order_line', { order: a.orderId, batch: a.batchId, date: prettyDate(a.deliveryDate), price: money(a.price), saleUnit: a.saleUnit }) + '</div>' +
        (a.status === 'Proposed' && !a.pending ? '<div class="actions"><button class="btn small" data-alloc="' + esc(a.id) + '" data-accept="1">' + E('i_can') + '</button>' +
          '<button class="btn small sec" data-alloc="' + esc(a.id) + '" data-accept="0">' + E('i_cannot') + '</button></div>' : '') + '</div>';
    }).join('');
    return header(T('orders_title'), T('orders_sub')) + '<main class="wrap">' + forBanner(d) +
      '<p class="muted">' + E('orders_intro') + '</p>' +
      (list || '<div class="empty">' + E('no_orders') + '</div>') + '</main>' + nav('orders', d);
  }

  function viewAccount(d) {
    var bal = d.account.balance;
    var rows = d.account.entries.map(function (e) {
      return '<div class="card"><div class="row"><span class="title">' + esc(ledgerText(e.type)) + '</span><b style="color:' + (e.amount < 0 ? 'var(--bad)' : 'var(--green-dark)') + '">' + esc(money(e.amount)) + '</b></div>' +
        '<div class="muted">' + prettyDate(e.date) + ' &middot; ' + esc(e.ref) + (e.method ? ' &middot; ' + esc(e.method) : '') + (e.notes ? ' &middot; ' + esc(e.notes) : '') + '</div></div>';
    }).join('');
    return header(T('account_title'), d.member.id) + '<main class="wrap">' + forBanner(d) +
      '<div class="card"><div class="muted">' + (bal >= 0 ? E('coop_owes') : E('you_owe')) + '</div>' +
      '<div class="balance" style="color:' + (bal < 0 ? 'var(--bad)' : 'var(--green-dark)') + '">' + esc(money(Math.abs(bal))) + '</div>' +
      '<div class="muted">' + E('account_hint') + '</div></div>' +
      '<h2>' + E('recent_entries') + '</h2>' + (rows || '<div class="empty">' + E('no_entries') + '</div>') +
      '<button class="btn sec" data-go="#/request">' + E('see_requests') + '</button>' +
      '<button class="btn sec" data-act="sync">' + E('sync_now') + '</button>' +
      '<button class="btn bad" data-act="logout">' + E('log_out') + '</button>' +
      '<p class="muted" style="text-align:center">' + esc(d.member.name) + ' &middot; ' + esc(d.member.id) +
      (d.member.payMethod ? '<br>' + E('paid_by', { method: d.member.payMethod, account: d.member.payAccount || '' }) : '') + '</p></main>' + nav('account', d);
  }

  // ---- render and events ----------------------------------------------------------------
  function render() {
    var app = $('#app'), r = route(), d = data();
    document.title = (d && d.coop.name) || T('app_title');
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
      if (confirm(T('confirm_delete'))) {
        S.queue = S.queue.filter(function (o) { return o.opId !== t.dataset.del; }); save(); render();
      }
      return;
    }
    if (t.dataset.alloc) {
      var accept = t.dataset.accept === '1';
      if (!accept && !confirm(T('confirm_decline'))) return;
      if (!pushOp('allocationResponse', { allocationId: t.dataset.alloc, accept: accept }, data())) return;
      render(); toast(accept ? T('thanks_accept') : T('declined_msg')); sync(false);
      return;
    }
    var act = t.dataset.act;
    if (act === 'sync') sync(true);
    if (act === 'install' && S.installPrompt) { S.installPrompt.prompt(); S.installPrompt = null; render(); }
    if (act === 'logout') {
      var waiting = S.queue.filter(function (o) { return !o.error; }).length;
      if (!confirm(waiting ? T('confirm_logout_pending', { n: waiting }) : T('confirm_logout'))) return;
      if (S.online) api({ action: 'logout', token: S.session.token }).catch(function () {});
      endSession(T('logged_out'));
    }
  });

  function showErr(msg) { var el = $('#err'); if (el) el.innerHTML = msg ? '<div class="err">' + esc(msg) + '</div>' : ''; }

  function bindLogin() {
    var f = $('#login'); if (!f) return;
    // A new phone has no texts yet: ask the server once for the cooperative's language.
    if (!bindLogin.asked && navigator.onLine && CFG.API_URL && !/PASTE/.test(CFG.API_URL)) {
      bindLogin.asked = true;
      api({ action: 'texts' }).then(function (r) {
        if (r && r.ok && JSON.stringify(r.texts || {}) !== JSON.stringify(S.texts)) {
          S.texts = r.texts || {}; store.set(KEYS.texts, S.texts);
          if (route().name === 'login' && !$('#mid').value) render();
        }
      }).catch(function () { /* stays in the texts it has */ });
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var id = $('#mid').value.trim().toUpperCase(), pin = $('#pin').value.trim(), btn = $('#go');
      if (!navigator.onLine) { showErr(T('login_needs_net')); return; }
      btn.disabled = true; btn.textContent = T('checking'); showErr('');
      api({ action: 'login', id: id, pin: pin, device: (navigator.userAgent.match(/\(([^)]+)\)/) || [, 'Phone'])[1].slice(0, 80) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.message);
          if (S.server && S.server.member.id !== r.data.member.id) S.queue = [];   // different member on this phone
          S.session = { token: r.token, memberId: r.data.member.id, name: r.data.member.name };
          store.set(KEYS.session, S.session);
          setServer(r.data); S.lastSync = new Date().toISOString(); save();
          go('#/home');
          if (S.queue.length) sync(false);
        })
        .catch(function (err) { showErr(err.message); btn.disabled = false; btn.textContent = T('log_in'); });
    });
  }

  /** Location in the background while a form is open; the record is saved with or without it. */
  function startGps(d) {
    var el = $('#gps'), st = { pos: null };
    if (!d.coop.gps || !el || !navigator.geolocation) return st;
    el.textContent = T('gps_getting');
    navigator.geolocation.getCurrentPosition(function (p) {
      st.pos = { lat: r6(p.coords.latitude), lng: r6(p.coords.longitude), acc: Math.round(p.coords.accuracy || 0) };
      if (el.isConnected) el.textContent = T('gps_ok', { m: st.pos.acc });
    }, function () { if (el.isConnected) el.textContent = T('gps_none'); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 300000 });
    return st;
  }
  function r6(n) { return Math.round(n * 1e6) / 1e6; }
  /** One photo, made small on the phone (longest side 1024 px, JPEG) so it fits the phone's storage and slow networks. */
  function bindPhoto() {
    var input = $('#photo'), st = { url: '' };
    if (!input) return st;
    input.addEventListener('change', function () {
      var file = input.files && input.files[0], prev = $('#photoPrev');
      st.url = ''; prev.innerHTML = '';
      if (!file) return;
      var img = new Image(), src = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(src);
        st.url = c.toDataURL('image/jpeg', 0.6);
        prev.innerHTML = '<img src="' + st.url + '" alt=""><button type="button" class="btn small sec" id="photoDel">' + E('photo_remove') + '</button>';
        $('#photoDel').addEventListener('click', function () { st.url = ''; input.value = ''; prev.innerHTML = ''; });
      };
      img.onerror = function () { URL.revokeObjectURL(src); toast(T('photo_failed')); };
      img.src = src;
    });
    return st;
  }

  function bindForms(d) {
    var pick = $('#acting');
    if (pick) pick.addEventListener('change', function () { S.acting = pick.value; store.set(KEYS.acting, S.acting); render(); });

    (function (f) {   // each form keeps its own reference
      if (!f) return;
      $('#batch').addEventListener('change', function () { go('#/record?batch=' + encodeURIComponent(this.value)); });
      var gps = startGps(d), photo = bindPhoto();
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var b = batchOf(d, f.batch.value); if (!b) return showErr(T('err_choose_batch'));
        var p = productOrBlank(d, b.product), values = {};
        p.fields.forEach(function (fl) { var el = f.elements[fl.key]; if (el && el.value !== '') values[fl.key] = fl.type === 'number' ? Number(el.value) : el.value; });
        if (lossIn(values) > b.currentQty) return showErr(T('err_loss_too_many', { loss: p.lossLabel, n: b.currentQty, unit: p.unit }));
        if (!f.date) return;
        queueOp('dailyRecord', { batchId: b.id, date: f.date.value, values: values, notes: f.notes.value.trim(), gps: gps.pos || undefined,
          photo: photo.url || undefined }, T('record_saved'), d);
      });
    })($('#record'));

    (function (f) {
      if (!f) return;
      var upd = function () {
        var p = product(d, f.product.value);
        $('#qtyLabel').innerHTML = E('start_qty', { unit: p ? p.unit : '' }) + REQ;
        $('#ready').textContent = p && p.cycleDays && f.start.value ? T('expected_ready', { date: prettyDate(addDays(f.start.value, p.cycleDays)), n: p.cycleDays }) : '';
      };
      f.product.addEventListener('change', upd); f.start.addEventListener('change', upd); upd();
      var gps = startGps(d);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var p = product(d, f.product.value), qty = Math.round(+f.qty.value);
        if (qty < 1) return showErr(T('err_start_qty', { unit: p ? p.unit : '' }));
        queueOp('createBatch', { batchId: newBatchId(), product: f.product.value, startDate: f.start.value, startQty: qty, notes: f.notes.value.trim(),
          gps: gps.pos || undefined }, T('batch_saved'), d);
      });
    })($('#newbatch'));

    (function (f) {
      if (!f) return;
      var item = function () { return d.inputs.filter(function (i) { return i.code === f.input.value; })[0]; };
      var cost = function () {
        var it = item();
        $('#unit').textContent = it ? it.unit : '';
        $('#cost').textContent = it && +f.qty.value > 0 ? T('est_cost', { amount: money(+f.qty.value * it.price) }) : '';
      };
      f.input.addEventListener('change', cost); f.qty.addEventListener('input', cost);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!(+f.qty.value > 0)) return showErr(T('err_qty'));
        var it = item(), b = batchOf(d, f.batch.value), p = b ? product(d, b.product) : null;
        if (it && p && p.organic && !it.organic && !confirm(T('not_organic_warn'))) return;
        queueOp('inputRequest', { inputCode: f.input.value, qty: +f.qty.value, batchId: f.batch.value, notes: f.notes.value.trim() }, T('request_saved'), d);
      });
    })($('#request'));

    (function (f) {
      if (!f) return;
      $('#batch').addEventListener('change', function () { go('#/harvest?batch=' + encodeURIComponent(this.value)); });
      if (!f.units) return;
      var b = batchOf(d, f.batch.value), p = productOrBlank(d, b.product), typed = false;
      var gps = startGps(d), photo = bindPhoto();
      // Stock: suggest the amount from the units taken out (the farmer can change it).
      f.output.addEventListener('input', function () { typed = f.output.value !== ''; });
      f.units.addEventListener('input', function () {
        if (p.kind === 'Stock' && !typed) f.output.value = +f.units.value > 0 ? r2(+f.units.value * factor(p, b)) : '';
      });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var units = Math.round(+f.units.value || 0), output = r2(+f.output.value || 0);
        if (units > b.currentQty) return showErr(T('err_units_left', { n: b.currentQty, unit: p.unit }));
        if (!units && !output && !f.final.checked) return showErr(T('err_harvest_empty'));
        if (f.final.checked && !confirm(T('confirm_close', { id: b.id }))) return;
        queueOp('harvest', { batchId: b.id, date: f.date.value, units: units, output: output, grade: f.grade ? f.grade.value : '',
          forSale: f.forSale.checked, final: f.final.checked, notes: f.notes.value.trim(), gps: gps.pos || undefined, photo: photo.url || undefined },
          T('harvest_saved'), d);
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
