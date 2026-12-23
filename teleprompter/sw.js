// Latest version when online, saved copy when offline.
const CACHE = 'teleprompter-v2';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  // Only this app's own files, never those of another app on the same site.
  const url = e.request.url.split(/[?#]/)[0].replace(/index\.html$/, '');
  const name = FILES.find(f => new URL(f, self.registration.scope).href === url);
  if (e.request.method !== 'GET' || !name) return;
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
