// Talks to the Android app (AKBridge). ak(cmd, data) returns a Promise with the app's answer.
(function () {
  var waiting = {}, n = 0;
  if (window.AKBridge) window.AKBridge.onmessage = function (e) {
    var m = {}; try { m = JSON.parse(e.data); } catch (x) {}
    var w = waiting[m.id]; if (w) { delete waiting[m.id]; w(m); }
  };
  window.ak = function (cmd, data) {
    return new Promise(function (resolve) {
      if (!window.AKBridge) return resolve({ ok: false, error: 'not in the app' });
      var id = 'm' + (++n); waiting[id] = resolve;
      var msg = data || {}; msg.cmd = cmd; msg.id = id;
      window.AKBridge.postMessage(JSON.stringify(msg));
    });
  };
})();
