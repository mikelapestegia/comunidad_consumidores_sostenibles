// Solo guarda recursos estáticos; las páginas (con datos personales) nunca se cachean.
const CACHE = 'pasaporte-estaticos-v2';
const ASSETS = ['/styles.css', '/app.js', '/icon.svg', '/manifest.webmanifest', '/pwa-192.png', '/pwa-512.png', '/maskable-512.png', '/apple-touch-icon.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && ASSETS.includes(url.pathname)) e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
