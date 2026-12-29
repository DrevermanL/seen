// Service worker: bewaart de hele app (ook alle kaartdata) op de telefoon, zodat hij offline werkt.
// Verhoog VERSION bij elke wijziging, dan krijgt de telefoon de nieuwe versie.
const VERSION = 'seen-v1.4.1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/data.js', 'js/store.js', 'js/stats.js', 'js/map.js', 'js/sheet.js',
  'js/passport.js', 'js/trips.js', 'js/search.js', 'js/share.js', 'js/more.js', 'js/friends.js', 'js/quickadd.js', 'js/ui.js', 'js/themes.js',
  'vendor/d3.min.js', 'vendor/topojson-client.min.js',
  'fonts/fraunces-latin.woff2', 'fonts/fraunces-latin-ext.woff2',
  'data/countries.json', 'data/world.topo.json', 'data/cities.json', 'data/airports.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

// Eerst uit de cache (snel + offline), anders van internet en dan bewaren.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') return cache.match('index.html');
      throw err;
    }
  })());
});
