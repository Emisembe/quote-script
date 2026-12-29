/*
 * Builds demo/Cooperative-Manager-Demo.html: one file that runs the real phone app
 * (docs/) against the real server code (apps-script/*.gs) inside the browser, with a
 * guided tour and a live view of the office Sheet. No internet or Google account needed.
 * Run after changing the app or the server code:  npm run demo
 */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
// Text inside <script> must never contain "</script" or "<!--".
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

// Server code: every .gs file in one scope, Config.gs first, like an Apps Script project.
const gsDir = path.join(root, 'apps-script');
const gs = fs.readdirSync(gsDir).filter((f) => f.endsWith('.gs'))
  .sort((a, b) => (a === 'Config.gs' ? -1 : b === 'Config.gs' ? 1 : a.localeCompare(b)))
  .map((f) => '// ---- ' + f + '\n' + fs.readFileSync(path.join(gsDir, f), 'utf8')).join('\n');
const factory = 'window.COOP_GS_FACTORY = function (SpreadsheetApp, Utilities, Session, CacheService, LockService, PropertiesService, MailApp, ContentService, DriveApp, console) {\n' +
  gs + '\n;return function (__code) { return eval(__code); };\n};';

// The phone: the real app files, with its logo inlined and the demo shim loaded first.
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'docs/icons/icon-192.png')).toString('base64');
const appJs = read('docs/app.js').replace(/icons\/icon-192\.png/g, icon);
const phone = '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Member app</title><style>' + read('docs/styles.css') + '</style><body><div id="app" aria-live="polite"></div><div id="toast" role="status"></div>' +
  '<script>' + safe(read('demo/src/phone-shim.js')) + '</script>' +
  '<script>window.COOP_CONFIG = { API_URL: "demo:server" };</script>' +
  '<script>' + safe(read('docs/texts.js')) + '</script>' +
  '<script>' + safe(appJs) + '</script></body></html>';

const scripts = [
  read('demo/src/browser-gas.js'),
  factory,
  'window.PHONE_HTML = ' + JSON.stringify(phone) + ';',
  read('demo/src/demo.js')
].map(safe).join('\n</script>\n<script>\n');

const html = read('demo/src/shell.html')
  .replace('/*CSS*/', () => read('demo/src/demo.css'))
  .replace('/*SCRIPTS*/', () => scripts);
const out = path.join(root, 'demo', 'Cooperative-Manager-Demo.html');
fs.writeFileSync(out, html);
console.log('Saved ' + path.relative(root, out) + ' ' + Math.round(html.length / 1024) + ' KB');
