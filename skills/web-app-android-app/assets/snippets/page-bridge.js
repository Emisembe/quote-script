// ---- Paste into the web app's page (e.g. Apps Script App.html), inside its <script>.
// Inside the Android app, window.AppBridge exists (the name is "bridge" in app.json). In a normal browser it does not,
// and nothing changes. The app only lets the origins in app.json use it (Apps Script: https://*.googleusercontent.com).
var APP = { waiting: {}, n: 0, on: !!window.AppBridge, noScanner: false };
if (APP.on) {
  window.AppBridge.onmessage = function (e) {
    var m = {}; try { m = JSON.parse(e.data); } catch (x) {}
    var w = APP.waiting[m.id]; if (w) { delete APP.waiting[m.id]; w(m); }
  };
  document.documentElement.classList.add('in-app');        // CSS: .in-app .only-in-app { display: block }
}
function app(cmd, data, done) {
  var id = 'a' + (++APP.n), m = data || {}; m.cmd = cmd; m.id = id; APP.waiting[id] = done || function () {};
  window.AppBridge.postMessage(JSON.stringify(m));
}

// Scan a barcode: the phone's own scanner in the app, else the web camera, else a photo.
//   scanCode(function (text) { find(text); });
function scanCode(done) {
  if (APP.on && !APP.noScanner) {
    app('scan', {}, function (r) {
      if (r.ok) done(r.text);
      else if (r.error !== 'cancel') { APP.noScanner = true; scanCode(done); }   // no Google scanner on this phone
    });
    return;
  }
  webCameraScan(done);   // your existing fallback, e.g. html5-qrcode live video, then <input type=file capture=environment>
}

// "Change" link (only in the app): forget this address and show the connect screen again.
function disconnectApp() { if (confirm('Disconnect this phone?')) app('disconnect'); }
