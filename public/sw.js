const CACHE = "consistency-shell-v3";
const PRECACHE = ["/", "/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(PRECACHE.map((url) => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("consistency-shell-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(data.urls.map(async (u) => {
      if (typeof u !== "string") return;
      const url = new URL(u, self.location.origin);
      if (url.origin !== self.location.origin) return;
      if (url.pathname.startsWith("/api/")) return;
      const req = new Request(url.pathname + url.search, { cache: "reload" });
      const res = await fetch(req);
      if (res.ok) await cache.put(req, res);
    }));
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache auth/api

  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok) {
        const copy = res.clone();
        const cache = await caches.open(CACHE);
        // Cache navigations + all same-origin static assets (hashed or not).
        if (req.mode === "navigate" || url.pathname.startsWith("/assets/") || url.pathname === "/favicon.svg" || /\.(js|css|woff2?|png|jpg|svg|ico|webmanifest)$/.test(url.pathname)) {
          await cache.put(req, copy);
        }
      }
      return res;
    } catch {
      const hit = await caches.match(req);
      if (hit) return hit;
      if (req.mode === "navigate") {
        const home = (await caches.match(req, { ignoreSearch: true })) || (await caches.match("/"));
        if (home) return home;
      }
      return new Response("Offline. Open Consistency once online to refresh the app shell.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
  })());
});

