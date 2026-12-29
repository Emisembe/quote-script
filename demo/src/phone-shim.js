/*
 * Runs inside the demo phone, before the real member app (docs/app.js).
 * It replaces the few things a real phone gives the app:
 *  - the internet: fetch() goes to the demo page, which runs the real server code;
 *  - signal on / off: the demo page can switch it, to show offline saving;
 *  - storage, location and "Are you sure?" questions, which a viewer's browser may block.
 */
(function () {
  'use strict';
  var parentWin = window.parent;
  var send = function (msg) { try { parentWin.postMessage(msg, '*'); } catch (e) { /* no demo page */ } };

  // Storage kept in memory: every page load is a fresh phone.
  var mem = {};
  var storage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    setItem: function (k, v) { mem[k] = String(v); },
    removeItem: function (k) { delete mem[k]; },
    clear: function () { mem = {}; },
    key: function (i) { return Object.keys(mem)[i] || null; },
    get length() { return Object.keys(mem).length; }
  };
  try { Object.defineProperty(window, 'localStorage', { value: storage, configurable: true }); } catch (e) { /* keeps the browser's */ }

  // Signal on / off.
  var online = true;
  try { Object.defineProperty(Navigator.prototype, 'onLine', { get: function () { return online; }, configurable: true }); } catch (e) { /* ignore */ }

  // A fixed location (made up) instead of asking the viewer's browser.
  var fakeGeo = {
    getCurrentPosition: function (ok) {
      setTimeout(function () { ok({ coords: { latitude: -0.0917 + Math.random() / 500, longitude: 34.768 + Math.random() / 500, accuracy: 12 } }); }, 600);
    },
    watchPosition: function () { return 0; }, clearWatch: function () {}
  };
  try { Object.defineProperty(Navigator.prototype, 'geolocation', { get: function () { return fakeGeo; }, configurable: true }); } catch (e) { /* ignore */ }

  // The phone lives in an embedded page, where the browser refuses history.replaceState
  // with an address; moving to the same #screen with location.hash does the same job.
  var fixHistory = function (name) {
    var orig = history[name] && history[name].bind(history);
    history[name] = function (state, title, url) {
      if (typeof url === 'string' && url.charAt(0) === '#') { if (location.hash !== url) location.hash = url; return; }
      try { if (orig) orig(state, title, url); } catch (e) { /* ignore */ }
    };
  };
  fixHistory('replaceState'); fixHistory('pushState');

  // "Are you sure?" questions: the demo answers yes and shows the question beside the phone.
  window.confirm = function (msg) { send({ type: 'phone-confirm', text: String(msg) }); return true; };
  window.alert = function (msg) { send({ type: 'phone-confirm', text: String(msg) }); };

  // The internet: requests to the server go to the demo page.
  var waiting = {}, seq = 0;
  window.fetch = function (url, opts) {
    return new Promise(function (resolve, reject) {
      if (!online) { reject(new TypeError('Failed to fetch')); return; }
      var id = ++seq;
      waiting[id] = function (text) {
        resolve({ ok: true, status: 200, json: function () { return Promise.resolve(JSON.parse(text)); }, text: function () { return Promise.resolve(text); } });
      };
      send({ type: 'api', id: id, body: (opts && opts.body) || '' });
    });
  };

  var setField = function (sel, val) {
    var el = document.querySelector(sel); if (!el) return false;
    el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  };
  window.addEventListener('message', function (e) {
    var m = e.data || {};
    if (m.type === 'api-result' && waiting[m.id]) { var f = waiting[m.id]; delete waiting[m.id]; setTimeout(function () { f(m.text); }, 350); return; }
    if (m.type !== 'cmd') return;
    if (m.cmd === 'online') { online = !!m.value; window.dispatchEvent(new Event(online ? 'online' : 'offline')); }
    if (m.cmd === 'go') { location.hash = m.hash; }
    if (m.cmd === 'select') { setField(m.sel, m.value); }
    if (m.cmd === 'sync') { var pill = document.querySelector('.top [data-act="sync"]') || document.querySelector('[data-act="sync"]'); if (pill && online) pill.click(); }
    if (m.cmd === 'login') {
      var tries = 0;
      (function fill() {
        if (setField('#mid', m.id) && setField('#pin', m.pin)) { if (m.submit) document.getElementById('go').click(); return; }
        if (tries++ < 40) setTimeout(fill, 100);
      })();
    }
  });

  // Tell the demo page where the phone is, so the tour can follow along.
  var report = function () { send({ type: 'phone-route', hash: location.hash, online: online, loggedIn: !!document.querySelector('nav.bottom') }); };
  window.addEventListener('hashchange', report);
  window.addEventListener('load', function () { send({ type: 'phone-ready' }); report(); });
  setInterval(report, 1500);
})();
