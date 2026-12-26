/* Service worker da FLAVORA. Versão e lista de arquivos são preenchidas na compilação (vite.config.ts). */
const CACHE = 'flavora-__VERSION__', FILES = __FILES__;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    // Poucos pedidos por vez, para não disputar rede com a primeira tela.
    const queue = [...FILES];
    await Promise.all(Array.from({ length: 4 }, async () => { for (let f; (f = queue.shift()); ) { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) throw new Error(`${f}: ${r.status}`); await c.put(f, r); } }));
  }));
});
self.addEventListener('message', (e) => { if (e.data === 'assumir') self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('flavora-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' })) ?? (e.request.mode === 'navigate' ? (await c.match('./')) : undefined) ?? fetch(e.request)));
});
