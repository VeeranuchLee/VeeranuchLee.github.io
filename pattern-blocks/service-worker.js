/* Pattern Blocks offline cache.
 *
 * Time-book pattern: one tier. The toy draws everything in SVG at runtime —
 * the fonts are the biggest thing in it — so the whole app is precached and
 * fully offline from the moment it installs.
 *
 * Bump CACHE_NAME on every publish; the activate handler deletes every other
 * cache, and that is what ships an update to an installed device.
 *
 *   v1  2026-08-28  first standalone build (split out of the Toy Box room
 *                   app the same day; the toy itself is unchanged).
 */

// v3 2026-09-22: zoom-trap fix -- the global gesturestart pinch blocker is
//        gone estate-wide (INTERACTION-DIRECTION.md); this bump carries it.
// v4 2026-09-26: zoom fix C (method C, owner-approved 2026-09-25) -- the shared
//        ./tap-zoom-guard.js stops the second quick tap's zoom and re-delivers
//        the tap, while a multi-finger pinch is never touched. It has to be IN
//        this list, not merely fetched at runtime: a shell list is only read when
//        CACHE_NAME changes, so an offline install without it would have no guard.
// v11 2026-11-01: ./safe-storage.js -- with Safari's "Block All Cookies" on, the
//        bare sound-setting read threw while app.js loaded and the toy never mounted.
//        The shared helper never throws; it is in the shell for the same reason the
//        zoom guard is.
const CACHE_NAME = "pattern-blocks-v11";

const SHELL = [
  "./",
  "./index.html",
  "./audio-wake.js",
  "./manifest.webmanifest",
  "./styles.css",
  "./cg-back.css",
  "./cg-update.js",
  "./fonts.css",
  "./tap-zoom-guard.js",
  "./safe-storage.js",
  "./app.js",
  "./geometry.js",
  "./cards.js",
  "./pattern-blocks.js",

  "./fonts/Nunito-latin.woff2",
  "./fonts/Nunito-latin-ext.woff2",
  "./fonts/FredokaOne-latin.woff2",

  "./assets/audio/music-bed.m4a",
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
      /* Evict only THIS app's old versions (pattern-blocks-v*). The shelf and
         this app share an origin, each with its own worker — the single-app
         "delete every other cache" rule let this worker evict the shelf's
         toy-box cache on activate, breaking the shelf offline. Caught by the
         #277→#281 upgrade test; foreign cache names are not ours to touch. */
      Promise.all(
        keys.filter((k) => /^pattern-blocks-v/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))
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
