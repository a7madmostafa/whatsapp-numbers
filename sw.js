const CACHE = 'numbers-v3';
const FILES = ['./', 'manifest.webmanifest', 'alo-192.png', 'alo-512.png', 'alo-maskable-512.png', 'alo-apple-180.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  // Only this app's caches: other projects on the same github.io domain share the storage.
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('numbers-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Text shared from another app is handled here on the device. It goes to the page in the #fragment,
// which browsers never send to the server.
async function receiveShare(request) {
  const data = await request.formData();
  const text = ['title', 'text', 'url'].map(k => data.get(k)).filter(Boolean).join('\n');
  return Response.redirect(new URL('./#share=' + encodeURIComponent(text), self.registration.scope).href, 303);
}

// Open instantly from the cache, and refresh the copy in the background for next time.
async function cacheFirst(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request, { ignoreSearch: true });
  const fresh = fetch(event.request).then(async response => {
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  });
  if (!saved) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return saved;
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  if (event.request.method === 'POST' && url.pathname.endsWith('/share')) event.respondWith(receiveShare(event.request));
  else if (event.request.method === 'GET') event.respondWith(cacheFirst(event));
});
