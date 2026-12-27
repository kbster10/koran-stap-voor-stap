// Laat Koran Stap voor Stap ook openen zonder internet.
// Met internet krijg je altijd de nieuwste versie; de bewaarde kopie is alleen de reserve.
// Recitaties bewaart de pagina zelf, per soera, met de knop 'Bewaar offline'.
const CACHE = 'koran-app-v1';
const SHELL = ['./', 'https://cdn.tailwindcss.com', 'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'];
const CDN = ['cdn.tailwindcss.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

const keep = (req, res) => caches.open(CACHE).then((c) => c.put(req, res)).catch(() => {});

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all(SHELL.map((u) => {
    const req = new Request(u, u.startsWith('http') ? { mode: 'no-cors' } : {});
    return fetch(req).then((res) => keep(req, res)).catch(() => {});
  })));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('koran-app-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('range')) return;

  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const saved = (await caches.match(req)) || (req.mode === 'navigate' ? await caches.match('./') : undefined);
      const net = fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); e.waitUntil(keep(req, copy)); }
        return res;
      });
      if (!saved) return net;
      // Slecht bereik: na vier seconden de bewaarde kopie tonen
      const late = new Promise((done) => setTimeout(() => done(saved), 4000));
      return Promise.race([net.catch(() => saved), late]);
    })());
    return;
  }
  if (CDN.includes(url.hostname)) {
    // Vormgeving en lettertypen: direct uit de kopie, en op de achtergrond verversen
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); e.waitUntil(keep(req, copy)); }
        return res;
      });
      if (hit) { net.catch(() => {}); return hit; }
      return net;
    }));
  }
});
