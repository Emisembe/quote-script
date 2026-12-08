// Talks to the Android app ({{BRIDGE}}). bridge(cmd, data) returns a Promise with the app's answer.
(function () {
  var waiting = {}, n = 0, B = window['{{BRIDGE}}'];
  if (B) B.onmessage = function (e) {
    var m = {}; try { m = JSON.parse(e.data); } catch (x) {}
    var w = waiting[m.id]; if (w) { delete waiting[m.id]; w(m); }
  };
  window.bridge = function (cmd, data) {
    return new Promise(function (resolve) {
      if (!B) return resolve({ ok: false, error: 'not in the app' });
      var id = 'm' + (++n); waiting[id] = resolve;
      var msg = data || {}; msg.cmd = cmd; msg.id = id;
      B.postMessage(JSON.stringify(msg));
    });
  };
})();
