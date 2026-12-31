/* Hair Salon offline cache: one tier, everything in the shell.
 * Bump CACHE_NAME on every publish. Only this app's own old caches are deleted: the toys
 * share one origin.
 *   v1  2026-12-30  first build. */
const CACHE_NAME = "hair-salon-v1";

const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles.css",
  "./cg-back.css",
  "./cg-update.js",
  "./safe-storage.js",
  "./tap-zoom-guard.js",
  "./js/app.js",
  "./js/clips.js",
  "./js/colours.js",
  "./js/crowns.js",
  "./js/doll.js",
  "./js/hair.js",
  "./js/scene.js",
  "./js/shape.js",
  "./js/sound.js",
  "./js/style.js",
  "./vendor/three.module.min.js",
  "./assets/head-blue.webp",
  "./assets/head-brown.webp",
  "./assets/head-green.webp",
  "./assets/salon-wall.webp",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-512-maskable.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => /^hair-salon-v/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(event.request).then((response) => {
          /* cache-first with runtime fill, same policy as the other apps here */
          if (response.ok && new URL(event.request.url).origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
    )
  );
});
