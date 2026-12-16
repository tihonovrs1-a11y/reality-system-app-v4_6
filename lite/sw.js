/* Reality Lite — service worker v2. Область: /lite/. Оболочка отдаётся из кэша мгновенно (stale-while-revalidate), свежая версия подтягивается в фоне.
   Запросы к GitHub API и чужие адреса не трогаем: данные идут напрямую, офлайн Lite живёт на последнем срезе из localStorage. */
const CACHE = 'reality-lite-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('reality-lite-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
    e.waitUntil(net);
    if (hit) return hit;
    return (await net) || (r.mode === 'navigate' ? await c.match('./index.html') : null) || Response.error();
  })());
});
