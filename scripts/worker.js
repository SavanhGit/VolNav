self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(nameOfCache).then((c) => c.addAll(files))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("volnav-") && key !== nameOfCache)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    url.origin === location.origin &&
    files.includes(url.pathname)
  ) {
    e.respondWith(
      caches
        .open(nameOfCache)
        .then(async (c) => (await c.match(url.pathname)) || fetch(e.request)),
    );
  }
});
