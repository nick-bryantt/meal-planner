const CACHE_NAME = 'meal-planner-v4';
const ASSETS = [
  '/meal-planner/',
  '/meal-planner/index.html',
  '/meal-planner/manifest.json',
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Geist:wght@400;500;600;700;800&display=swap'
];

// Install — cache core assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => Promise.all(ASSETS.map(a => cache.add(a).catch(() => null))))
  );
  self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch strategy
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Supabase API calls — always network
  if (url.hostname.includes('supabase.co')) {
    event.respondWith(
      // No connection: answer with a proper failure (503) so the app switches to offline mode
      fetch(event.request).catch(() => new Response('{"error":"offline"}', {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }))
    );
    return;
  }

  // Version check — always straight from the network
  if (url.pathname.endsWith('/version.json')) return;

  // HTML files — network first (so updates show immediately)
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      // no-store: the browser otherwise keeps a copy for 10 minutes and shows the old app
      fetch(event.request.url, { cache: 'no-store', credentials: 'same-origin' }).then(response => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put('/meal-planner/', clone));
        }
        return response;
      }).catch(() => caches.match('/meal-planner/'))
    );
    return;
  }

  // Everything else (fonts, icons) — cache first
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
