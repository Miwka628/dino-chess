const prefix = 'dino-v2:' + self.registration.scope + ':';
const cacheName = prefix + VERSION;
const local = file => new URL(file,self.registration.scope).href;
const shell=local('');
const assets = new Set(FILES.map(file=>file==='index.html'?shell:local(file)));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(cacheName);
      // Ignore HTTP cache so an old HTML document cannot be installed with new assets.
      await cache.addAll([...assets].map(url => new Request(url,{cache:'reload'})));
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_DINO_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const versions = (await caches.keys()).filter(key=>key.startsWith(prefix) && key!==cacheName);
    // Keep the previous build for a tab still loading a lazy module.
    await Promise.all(versions.slice(0,-1).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method!=='GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode==='navigate') {
    event.respondWith(caches.open(cacheName).then(async cache =>
      (await cache.match(shell,{ignoreVary:true})) || fetch(request)));
    return;
  }
  if (!assets.has(request.url) && !request.url.startsWith(local('assets/'))) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const current = await cache.match(request,{ignoreVary:true});
    if (current) return current;
    if (request.url.startsWith(local('assets/'))) {
      for (const name of (await caches.keys()).filter(key=>key.startsWith(prefix) && key!==cacheName).reverse()) {
        const prior = await (await caches.open(name)).match(request,{ignoreVary:true});
        if (prior) return prior;
      }
    }
    return fetch(request);
  })());
});
