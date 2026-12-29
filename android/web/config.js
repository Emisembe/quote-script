// Android app version of docs/config.js. The server address (the Apps Script web app link,
// ending in /exec) is typed once on the setup screen and kept on the phone.
(function () {
  var url = '';
  try { url = localStorage.getItem('coop.serverUrl') || ''; } catch (e) { /* no storage */ }
  window.COOP_CONFIG = { API_URL: url };
  if (!url) { location.replace('setup.html'); return; }
  var lang = (navigator.language || 'en').slice(0, 2);
  try { lang = localStorage.getItem('coop.setupLang') || lang; } catch (e) { /* no storage */ }
  var label = { sw: 'Mipangilio ya seva', fr: 'Réglages du serveur' }[lang] || 'Server settings';
  // A small link under the login form, to change the address later.
  function addLink() {
    var f = document.getElementById('login');
    if (f && !document.getElementById('srvlink')) {
      var a = document.createElement('a');
      a.id = 'srvlink'; a.href = 'setup.html'; a.textContent = label;
      a.style.cssText = 'display:block;text-align:center;margin:18px 0;color:#5f6d5e;font-size:14px';
      f.parentNode.appendChild(a);
    }
  }
  document.addEventListener('DOMContentLoaded', function () {
    addLink();   // the login screen may already be drawn
    new MutationObserver(addLink).observe(document.body, { childList: true, subtree: true });
  });
})();
