// The studio opens without internet once it has been opened with it.
// Always the newest version when there is internet, otherwise the saved one.
const CACHE = 'teleprompter-studio-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.add('./')).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = e.request.url.split(/[?#]/)[0].replace(/index\.html$/, '');
  if (e.request.method !== 'GET' || url !== self.registration.scope) return;
  const web = fetch(e.request).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put('./', res.clone());
    return res;
  });
  const saved = () => caches.match('./');
  // A connection that hangs must not keep the studio waiting.
  const late = new Promise(done => setTimeout(done, 5000)).then(saved);
  e.waitUntil(web.catch(() => {}));
  e.respondWith(Promise.race([web, late.then(res => res || web)]).catch(async err => {
    const res = await saved();
    if (res) return res;
    throw err;
  }));
});
