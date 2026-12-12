const VERSION = "v3";
const SHELL_CACHE = `pace-shell-${VERSION}`;
const PAGE_CACHE = `pace-pages-${VERSION}`;
const NEXT_STATIC_CACHE = "pace-next-static-v1";
const SHELL_URLS = ["/", "/offline.html", "/manifest.webmanifest"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL_URLS.map(async url => {
      try { const response = await fetch(url, { cache: "reload" }); if (response.ok) await cache.put(url, response); }
      catch { /* Do not fail installation if an optional shell asset is temporarily offline. */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, PAGE_CACHE, NEXT_STATIC_CACHE]);
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("pace-") && !keep.has(key)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cacheSuccessfulResponse(cacheName, request, response) {
  if (response && response.ok && response.type === "basic") { const cache = await caches.open(cacheName); await cache.put(request, response.clone()); }
  return response;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url); if (url.origin !== self.location.origin) return;
  // APIs, auth endpoints, and Next.js data requests must always use the network.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/data/") || url.pathname.startsWith("/auth/")) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.headers.get("content-type")?.includes("text/html")) { const cache = await caches.open(PAGE_CACHE); await cache.put(request, response.clone()); }
        return response;
      } catch {
        const exactPage = await caches.match(request); if (exactPage) return exactPage;
        if (url.pathname === "/") { const shell = await caches.match("/"); if (shell) return shell; }
        return (await caches.match("/offline.html")) || new Response("PACE is offline. Reconnect and try again.", { status:503, headers:{"Content-Type":"text/plain; charset=utf-8"} });
      }
    })());
    return;
  }
  // Next.js build assets are content-hashed, so cache-first is appropriate.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith((async () => {
      const cache = await caches.open(NEXT_STATIC_CACHE); const cached = await cache.match(request); if (cached) return cached;
      try { return await cacheSuccessfulResponse(NEXT_STATIC_CACHE, request, await fetch(request)); }
      catch { return new Response("", { status:504, statusText:"Static asset unavailable offline" }); }
    })());
    return;
  }
  // Cache public same-origin assets only; never cache arbitrary JSON or API responses.
  if (/\.(?:css|js|woff2?|ttf|otf|svg|png|jpe?g|webp|ico)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE); const cached = await cache.match(request);
      const network = fetch(request).then(response => cacheSuccessfulResponse(SHELL_CACHE, request, response)).catch(() => null);
      return cached || await network || new Response("", { status:504, statusText:"Asset unavailable offline" });
    })());
  }
});
