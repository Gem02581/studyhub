// StudyHub – offline shell.
// Navigace i /assets/ jsou network-first: po deployi se vždy načte čerstvé CSS
// a cache slouží jen jako záloha, když je klient offline (žádné staré assety).
const CACHE_NAME = "studyhub-shell-v33";
const SHELL = [
  "/index.html",
  "/assets/timetables.js?v=20261238",
  "/assets/qrcode-generator.js",
  "/assets/js/appearance.js?v=20261238",
  "/assets/tailwind.css?v=20261238",
  "/assets/studyhub.css?v=20261238",
  "/assets/skin.css?v=20261238",
  "/assets/base.css?v=20261238",
  "/assets/app.css?v=20261238",
  "/assets/live.css?v=20261238",
  "/assets/landing.css?v=20261238",
  "/assets/reveal.css?v=20261238",
  "/assets/js/landing.js?v=20261238",
  "/assets/js/scroll.js?v=20261238",
  "/assets/modules/landing-scene.js?v=20261238",
  "/assets/js/reveal.js?v=20261238",
  "/assets/js/subject-art.js?v=20261238",
  "/assets/js/schedule.js?v=20261238",
  "/assets/js/motion.js?v=20261238",
  "/assets/js/util.js?v=20261238",
  "/assets/js/photos.js?v=20261238",
  "/assets/js/config.js?v=20261238",
  "/assets/js/pranks.js?v=20261238",
  "/assets/js/profiles.js?v=20261238",
  "/assets/js/auth.js?v=20261238",
  "/assets/js/data.js?v=20261238",
  "/assets/js/chat.js?v=20261238",
  "/assets/js/home.js?v=20261238",
  "/assets/js/nav.js?v=20261238",
  "/assets/js/changelog.js?v=20261238",
  "/assets/js/subject.js?v=20261238",
  "/assets/js/community.js?v=20261238",
  "/assets/js/admin.js?v=20261238",
  "/assets/js/forms.js?v=20261238",
  "/assets/js/ai.js?v=20261238",
  "/assets/js/classes.js?v=20261238",
  "/assets/js/search.js?v=20261238",
  "/assets/js/timetable.js?v=20261238",
  "/assets/js/ui.js?v=20261238",
  "/assets/js/deck.js?v=20261238",
  "/assets/js/live.js?v=20261238",
  "/assets/js/init.js?v=20261238",
  "/assets/js/register-sw.js?v=20261238",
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
