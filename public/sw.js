/* v2 */
/* Guarda la app en el teléfono para que abra sin internet. Los datos no pasan por acá. */
const CACHE = 'viaje-app';
const CODE = ['/', '/app.js', '/app.css'];
const REST = ['/manifest.webmanifest', '/overpass.woff2', '/icon-180.png', '/icon-192.png', '/icon-512.png'];
const get = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok || r.redirected) throw new Error(u); return r; });

self.addEventListener('install', e => e.waitUntil((async () => {
  const all = [...CODE, ...REST], res = await Promise.all(all.map(get)), c = await caches.open(CACHE);
  await Promise.all(all.map((u, i) => c.put(u, res[i])));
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

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const nav = e.request.mode === 'navigate';
  e.respondWith(caches.open(CACHE).then(c => c.match(nav ? '/' : u.pathname)).then(r => r || fetch(e.request)));
  if (nav) e.waitUntil(refresh().catch(() => {}));
});
