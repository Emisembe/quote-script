// Latest version when online, saved copy when offline.
const CACHE = 'teleprompter-v1';
const FILES = ['teleprompter.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const name = new URL(e.request.url).pathname.split('/').pop();
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope) || !FILES.includes(name)) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put(name, copy)));
      }
      return res;
    }).catch(() => caches.match(name))
  );
});
