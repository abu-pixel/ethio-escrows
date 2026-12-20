// Dedicated Service Worker for the Admin portal under /admin
// Keeps /admin cleanly separated from the Users app's root service worker.

const ADMIN_CACHE = 'ee-admin-shell-v1';
const ADMIN_ICONS = [
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(ADMIN_CACHE)
      .then((cache) => cache.addAll(ADMIN_ICONS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('ee-admin-shell-') && key !== ADMIN_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate' && url.pathname.startsWith('/admin')) {
    event.respondWith(
      fetch(req).catch(() =>
        caches.match(req).then((cached) => cached || caches.match('/admin'))
      )
    );
    return;
  }

  if (ADMIN_ICONS.includes(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(ADMIN_CACHE).then((cache) => cache.put(req, copy)).catch(() => undefined);
            }
            return res;
          })
      )
    );
  }
});
