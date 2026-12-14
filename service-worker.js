const CACHE_NAME = 'martins-foutcodes-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './database.json',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return null;
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;

  if (event.data.type === 'REFRESH_DATABASE') {
    event.waitUntil(
      (async () => {
        try {
          const cache = await caches.open(CACHE_NAME);
          const freshResponses = await Promise.all(
            CORE_ASSETS.map(async (assetUrl) => {
              const req = new Request(assetUrl, { cache: 'no-store' });
              const res = await fetch(req);
              if (!res.ok) {
                throw new Error(`HTTP ${res.status} bij ophalen van ${assetUrl}`);
              }
              return { assetUrl, res };
            })
          );

          for (const item of freshResponses) {
            await cache.put(item.assetUrl, item.res);
          }

          if (event.source) {
            event.source.postMessage({
              type: 'REFRESH_COMPLETE',
              ok: true,
              timestamp: new Date().toISOString()
            });
          }
        } catch (err) {
          if (event.source) {
            event.source.postMessage({
              type: 'REFRESH_COMPLETE',
              ok: false,
              error: err && err.message ? err.message : 'Geen verbinding met server'
            });
          }
        }
      })()
    );
  }

  if (event.data.type === 'CHECK_CACHE_STATUS') {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const dbMatch = await cache.match('./database.json');
        const htmlMatch = await cache.match('./index.html');
        if (event.source) {
          event.source.postMessage({
            type: 'CACHE_STATUS',
            ready: Boolean(dbMatch && htmlMatch)
          });
        }
      })()
    );
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') {
    return;
  }

  const requestUrl = new URL(event.request.url);

  // Cache-first strategie voor 100% offline werking diep in de machinekamer
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // Voor navigatie-verzoeken altijd direct uit cache leveren indien aanwezig
      if (event.request.mode === 'navigate') {
        const cachedIndex = await cache.match('./index.html');
        if (cachedIndex) {
          return cachedIndex;
        }
      }

      // Zoek exact of zonder querystring (bijv. ./database.json)
      const cachedResponse =
        (await cache.match(event.request)) ||
        (await cache.match(requestUrl.pathname)) ||
        (requestUrl.pathname.endsWith('/database.json') ? await cache.match('./database.json') : null);

      if (cachedResponse) {
        return cachedResponse;
      }

      try {
        const networkResponse = await fetch(event.request);
        if (networkResponse && networkResponse.status === 200 && requestUrl.origin === self.location.origin) {
          cache.put(event.request, networkResponse.clone());
        }
        return networkResponse;
      } catch (error) {
        if (event.request.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        throw error;
      }
    })()
  );
});
