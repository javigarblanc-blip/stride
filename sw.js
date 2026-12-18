// Stride service worker — sube VERSION cuando cambies este archivo
const VERSION = 'stride-v5';
const APP = ['./', './stride.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const CDN = ['https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c =>
    c.addAll(APP).then(() => Promise.all(CDN.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {}))))
  ));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // IA y Strava (POST) van directas
  const url = new URL(req.url);
  if (/(^|\.)strava\.com$|anthropic\.com$|open-meteo|api\./.test(url.hostname)) return; // datos en vivo: sin caché

  // La app: primero red (para recibir tus actualizaciones), si no hay conexión, la copia guardada
  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('.html'))) {
    e.respondWith(
      Promise.race([
        fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put('./stride.html', cp)); return r; }),
        new Promise((_, rej) => setTimeout(() => rej('timeout'), 4000))
      ]).catch(() => caches.match('./stride.html'))
    );
    return;
  }

  // Resto (Chart.js, fuentes, iconos): caché primero y se refresca en segundo plano
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
