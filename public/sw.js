/* v3 */
/* Guarda la app en el teléfono para que abra sin internet. Los datos no pasan por acá. */
const CACHE = 'viaje-app';
const CODE = ['/', '/app.js', '/app.css'];
const REST = ['/manifest.webmanifest', '/hanken.woff2', '/icon-180.png', '/icon-192.png', '/icon-512.png'];
const get = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok || r.redirected) throw new Error(u); return r; });

self.addEventListener('install', e => e.waitUntil((async () => {
  const all = [...CODE, ...REST], res = await Promise.all(all.map(get)), c = await caches.open(CACHE);
  await Promise.all(all.map((u, i) => c.put(u, res[i])));
  for (const r of await c.keys()) if (!all.includes(new URL(r.url).pathname)) await c.delete(r);
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

/* Busca una versión nueva y la guarda entera o nada, para no mezclar archivos de dos versiones. */
async function refresh() {
  const res = await Promise.all(CODE.map(get)), c = await caches.open(CACHE);
  const now = await Promise.all(res.map(r => r.clone().text()));
  const old = await Promise.all(CODE.map(u => c.match(u).then(r => r?.text())));
  if (now.every((t, i) => t === old[i])) return;
  await Promise.all(CODE.map((u, i) => c.put(u, res[i])));
  for (const w of await self.clients.matchAll()) w.postMessage('nueva');
}

/* Las fotos se guardan la primera vez que se ven. */
async function foto(req) {
  const c = await caches.open('viaje-fotos'), hit = await c.match(req.url);
  if (hit) return hit;
  try { const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' }); if (r.ok) { await c.put(req.url, r.clone()); return r; } } catch {}
  return fetch(req);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.host === 'thumb.wikimedia.org') return e.respondWith(foto(e.request));
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const nav = e.request.mode === 'navigate';
  e.respondWith(caches.open(CACHE).then(c => c.match(nav ? '/' : u.pathname)).then(r => r || fetch(e.request)));
  if (nav) e.waitUntil(refresh().catch(() => {}));
});
