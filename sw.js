// Service worker: rende l'app installabile e apribile anche senza rete.
// Quando modifichi i file dell'app, aumenta il numero di versione qui sotto.
const CACHE = 'diario-tirocinio-v14';
const FILES = ['./', 'index.html', 'app.js', 'config.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
  'logo-whynot.png', 'logo-header.png'];

self.addEventListener('install', e => {
  // ogni file è salvato da solo: se uno manca sul server il service worker si installa lo stesso
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // le chiamate a Google passano sempre dalla rete
  // rete prima, cache se offline: così gli aggiornamenti arrivano subito
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { // chiede sempre al server se il file è cambiato
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
