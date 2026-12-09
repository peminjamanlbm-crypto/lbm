const APP_CACHE = 'maktabah-shell-v4';
const ASSET_CACHE = 'maktabah-assets-v4';

const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/manifest.json',
  '/logo.png',
  '/favicon.ico',
  '/favicon-32x32.png',
  '/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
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
            .filter((key) => key !== APP_CACHE && key !== ASSET_CACHE)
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

  // Never intercept API, SSE, Vite dev modules, or Firebase/Google API calls
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    (url.hostname.includes('googleapis.com') && !url.hostname.includes('fonts.')) ||
    url.hostname.includes('firebaseapp.com') ||
    (url.hostname.includes('gstatic.com') && !url.hostname.includes('fonts.'))
  ) {
    return;
  }

  // Navigation requests: Network-first with cached app shell fallback for offline boots
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(APP_CACHE).then((cache) => cache.put('/', copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/');
          return cached || Response.error();
        })
    );
    return;
  }

  // Google Fonts: Cache-first so Arabic & Jakarta Sans fonts work offline
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const response = await fetch(req);
          if (response && (response.ok || response.type === 'opaque')) {
            cache.put(req, response.clone());
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    // Hashed production bundles (/assets/*): Cache-first for instant offline startup
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(
        caches.open(ASSET_CACHE).then(async (cache) => {
          const cached = await cache.match(req);
          if (cached) return cached;
          try {
            const response = await fetch(req);
            if (response && response.ok) {
              cache.put(req, response.clone());
            }
            return response;
          } catch {
            return Response.error();
          }
        })
      );
      return;
    }

    // Unhashed same-origin assets (logo, icons, manifest): Network-first so updates show immediately online, offline falls back to cache
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        try {
          const response = await fetch(req);
          if (response && response.ok) {
            cache.put(req, response.clone());
          }
          return response;
        } catch {
          const cached = await cache.match(req);
          return cached || Response.error();
        }
      })
    );
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (err) {
    data = { body: event.data ? event.data.text() : '' };
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // When the app is visible, the in-app SSE handler already shows the notification.
      if (clientList.some((client) => client.visibilityState === 'visible')) {
        return undefined;
      }
      return self.registration.showNotification(data.title || 'LBM MHMTQ', {
        body: data.body || '',
        icon: data.icon || '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: data.tag,
        renotify: true,
        vibrate: [180, 90, 180],
        data: { url: data.url || '/' },
      });
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});
