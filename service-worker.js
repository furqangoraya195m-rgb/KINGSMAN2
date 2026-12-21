
const CACHE_NAME = 'kingsman-single-sheet-v7';

const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './database/db.js',
  './database/headers.json',
  './js/login.js',
  './js/service-worker-register.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// New version install
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
  );

  self.skipWaiting();
});

// Activate new version and remove old cache
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith('kingsman-') &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

// Receive update activation message
self.addEventListener('message', event => {
  if (event.data?.action === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Always check network first for latest files
self.addEventListener('fetch', event => {
  const request = event.request;

  if (
    request.method !== 'GET' ||
    new URL(request.url).origin !== self.location.origin
  ) {
    return;
  }

  // HTML files: always get latest version
  if (
    request.mode === 'navigate' ||
    request.destination === 'document'
  ) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();

            event.waitUntil(
              caches.open(CACHE_NAME).then(cache =>
                cache.put(request, copy)
              )
            );
          }

          return response;
        })
        .catch(() =>
          caches.match(request).then(cached =>
            cached || caches.match('./index.html')
          )
        )
    );

    return;
  }

  // Other files: network first, cache fallback
  event.respondWith(
    fetch(request, { cache: 'no-store' })
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();

          event.waitUntil(
            caches.open(CACHE_NAME).then(cache =>
              cache.put(request, copy)
            )
          );
        }

        return response;
      })
      .catch(() => caches.match(request))
  );
});
