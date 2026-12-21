/* Service Worker — Hub Regional de Agendas Batistas PWA (network-first app, cache-first assets/fontes) */
const CACHE = 'calendario-hub-v2.0.37';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './shared/config.js',
  './shared/styles.css',
  './shared/core.js',
  './shared/planilha-mes.js',
  './assets/logo-claro.png',
  './assets/logo-escuro.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/favicon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Nunca intercepta chamadas da API (Google Apps Script ou /api local): a página faz cache próprio em localStorage
  if (url.pathname.startsWith('/api') || /script\.google\.com|script\.googleusercontent\.com/i.test(url.hostname)) {
    return;
  }

  // Fontes Google / Bootstrap Icons: cache-first
  if (/fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net/i.test(url.hostname)) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(resp => {
        const clone = resp.clone();
        caches.open(CACHE).then(c => c.put(req, clone));
        return resp;
      }).catch(() => cached))
    );
    return;
  }

  // Telas e assets locais: network-first com fallback offline
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req).then(resp => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE).then(c => c.put(req, clone));
        }
        return resp;
      }).catch(() => caches.match(req).then(m => m || caches.match('./index.html')))
    );
  }
});
