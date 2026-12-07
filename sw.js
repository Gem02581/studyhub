// StudyHub – offline shell.
// Navigace i /assets/ jsou network-first: po deployi se vždy načte čerstvé CSS
// a cache slouží jen jako záloha, když je klient offline (žádné staré assety).
const CACHE_NAME = "studyhub-shell-v23";
const SHELL = [
  "/index.html",
  "/assets/studyhub.css?v=20261215",
  "/assets/redesign.css?v=20261214",
  "/assets/timetables.js?v=20261206",
  "/manifest.webmanifest",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Každý soubor zvlášť, aby jeden 404 neshodil celou instalaci.
    await Promise.all(SHELL.map(url => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function networkFirst(event, request, cacheKey) {
  const key = cacheKey || request;
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response && response.ok) event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
    return response;
  } catch (error) {
    const hit = await cache.match(key);
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(event, request, "/index.html"));
    return;
  }

  if (url.pathname.startsWith("/assets/") || url.pathname === "/manifest.webmanifest") {
    event.respondWith(networkFirst(event, request));
  }
});
