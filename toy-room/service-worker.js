/* Toy Box offline cache — the shelf only.
 *
 * Time-book pattern: one tier. The shelf is one page plus fonts and icons, so
 * it is fully offline from the moment it installs. Each toy app carries its
 * OWN worker and precaches its OWN shell — the shelf never caches toy code
 * (that was the old mounting architecture; linking replaced it 2026-08-28).
 *
 * Bump CACHE_NAME on every publish; the activate handler deletes every other
 * cache, and that is what ships an update to an installed device.
 *
 *   v1  2026-08-28  first build: the room + Pattern Blocks (mounting).
 *                   Never published in that shape. Same-day split to a pure
 *                   linking shelf; contents below are the shelf's first real
 *                   publish set, still v1 because nothing shipped before.
 */

// v3 2026-09-22: zoom-trap fix -- the global gesturestart pinch blocker is
//        gone estate-wide (INTERACTION-DIRECTION.md); this bump carries it.
// v4 2026-09-27: zoom fix C (method C, owner-approved 2026-09-25) -- the shared
//        ./tap-zoom-guard.js stops the ZOOM of a second quick single-finger tap and
//        re-delivers that tap, while a multi-finger pinch is never touched. It is in
//        SHELL because a shell list is only read when CACHE_NAME changes: listing the
//        file without the bump caches nothing, and index.html is precached, so an
//        offline install would otherwise have a page that asks for a guard the cache
//        never got. v3 was itself never published, so this rides an unpublished bump.
// v7 2026-12-30: the Bead Frame joins the shelf (owner 2026-12-29: "Beads ok").
// v8 2026-12-30: Marble Lab and Hair Salon join the shelf (owner 2026-12-30: "marble -> ok", "Both ok").
const CACHE_NAME = "toy-box-v8";

const SHELL = [
  "./assets/shelf-wide.webp",
  "./assets/shelf-tall.webp",
  "./assets/voice/v1218/build-pictures-with-shapes-6f25f8.m4a",
  "./assets/voice/v1218/five-games-with-beads-and-pegs-d2a2d6.m4a",
  "./assets/voice/v1218/pattern-blocks-3db48d.m4a",
  "./assets/voice/v1218/pattern-pegs-beads-674e08.m4a",
  "./assets/voice/v1218/pick-a-toy-and-play-5a7aaa.m4a",
  "./",
  "./index.html",
  "./tap-zoom-guard.js",
  "./manifest.webmanifest",
  "./styles.css",
  "./cg-back.css",
  "./cg-update.js",
  "./fonts.css",
  "./app.js",
  "./shelf.js",

  "./fonts/Nunito-latin.woff2",
  "./fonts/Nunito-latin-ext.woff2",
  "./fonts/FredokaOne-latin.woff2",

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
      /* Evict only THIS app's old versions (toy-box-v*). Several repo apps share
         one origin when published, and each carries its own worker — the
         single-app "delete every other cache" rule evicted the neighbours'
         caches on activate. The #277→#281 upgrade test caught the app's worker
         deleting this shelf's cache. Foreign cache names are not ours to touch. */
      Promise.all(
        keys.filter((k) => /^toy-box-v/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))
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
          /* cache-first with runtime fill, same policy as the other apps here.
             Scope note: the worker's scope is ./ so toy apps (../pattern-blocks-app/)
             are simply outside it — cross-app navigation leaves the shelf's cache. */
          if (response.ok && new URL(event.request.url).origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
    )
  );
});
