/*
 * Local test server: serves the phone app from docs/ and answers its API calls
 * with the real Apps Script code running on the in-memory fake Sheet.
 * Usage: npm run dev   then open http://localhost:8787
 */
'use strict';
process.env.TZ = 'UTC';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createGas } = require('./fake-gas');

function startServer(port, prepare) {
  const g = createGas();
  g.setupSheets_();
  g.loadDemo_();
  if (prepare) prepare(g);
  const root = path.join(__dirname, '..', 'docs');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const out = g.doPost({ postData: { contents: body } }).content;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(out);
      });
      return;
    }
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/config.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript' });
      return res.end("window.COOP_CONFIG = { API_URL: '/api' };");
    }
    const file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, g })));
}

module.exports = { startServer };
if (require.main === module) {
  startServer(8787).then(() => console.log('Member app on http://localhost:8787  (demo logins DEMO-1 to DEMO-5, PINs 111111 to 555555: chicken, pigs, goats, cabbages, mushrooms)'));
}
