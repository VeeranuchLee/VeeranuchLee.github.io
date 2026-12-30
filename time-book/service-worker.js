/* Time Book offline cache.
 *
 * Pictures and clip index install with the shell. Recordings cache on first play.
 * A missing clip stays silent.
 *
 * Bump CACHE_NAME on every publish. The activate handler deletes every other
 * cache, and that is what actually ships an update to a device that already
 * installed the app.
 *
 *   v1  2026-08-25  first publish, as Clock Game on the test hub
 *   v2  2026-08-27  a back button on the home screen, out to the test hub
 *   v3  2026-08-27  c4 World Clock Explorer (§2.8) and c5 How long? (§2.7).
 *                   Published 2026-08-27, public commit 1481a06.
 *   v4  2026-08-28  the World Clock Explorer keeps time -- c4 captured one
 *                   instant at open and never advanced it, so the clock stopped
 *                   the moment it was drawn. This bump is what carries the fix
 *                   to a device that already installed the app: the worker is
 *                   cache-first, so without it the old app.js is served forever.
 *                   Published 2026-08-28, public commit e603c45.
 *   v5  2026-08-28  c4's popup is parented to `screen`, so it can no longer
 *                   outlive its chapter. On body it survived a keyboard exit and
 *                   sat over the home screen, still driving the chapter the
 *                   child had left.
 *                   Published 2026-08-28, public commit 8f82a91.
 *   v6  2026-08-28  that popup is a real <dialog> now, opened with showModal():
 *                   the background is inert, focus is trapped in the sheet and
 *                   Escape closes it. First bump to carry a styles.css change
 *                   as well -- the UA's own dialog styling has to be undone or
 *                   the dim stops short of the edges of the screen.
 *   v7  2026-08-28  THE VOICE. 3,136 rendered clips and the per-chapter gate:
 *                   c1-c4 speak in the Magic Math Narrator, c5 stays robot
 *                   because its scene sentences cost 6.5x a Creator month and
 *                   do not split. Carries audio/clips.json in the shell and
 *                   38 MB of .m4a cached lazily by the fetch handler, NOT
 *                   precached -- see the header above.
 */

// v9 2026-09-22: zoom-trap fix -- the global gesturestart pinch blocker is
//        gone estate-wide (INTERACTION-DIRECTION.md); this bump carries it.
// v10 2026-09-26: zoom fix C (method C, owner-approved 2026-09-25) -- the shared
//        ./tap-zoom-guard.js stops the second quick tap's zoom and re-delivers the
//        tap, while a multi-finger pinch is never touched. It has to be IN this
//        list, not merely fetched at runtime: a shell list is only read when
//        CACHE_NAME changes, so an offline install without it would have no guard.
const CACHE_NAME = "time-book-v14";

const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles.css",
  "./cg-back.css",
  "./cg-update.js",
  "./fonts.css",
  "./tap-zoom-guard.js",
  "./clock.js",
  "./worldclock.js",
  "./elapsed.js",
  "./app.js",
  "./assets/pip/school.webp", "./assets/pip/home.webp", "./assets/pip/snack.webp",
  "./assets/pip/bath.webp", "./assets/pip/story.webp",
  "./day.js", "./assets/pip/sleep.webp", "./assets/pip/wake.webp",

  "./audio/clips.json",

  "./fonts/Nunito-latin.woff2",
  "./fonts/Nunito-latin-ext.woff2",
  "./fonts/FredokaOne-latin.woff2",

  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-512-maskable.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      /* Evict only this app's old versions (time-book-v*). Several repo apps
         share one origin when published, each with its own worker — deleting
         every cache that is not ours would evict the neighbours' offline caches.
         Foreign cache names are not ours to touch. */
      .then((keys) => Promise.all(keys.filter((key) => /^time-book-v/.test(key) && key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

// Safari requests small byte ranges even for short voice clips. Cache a
// complete file once, then answer each range from those same bytes offline.
async function playRange(request, range) {
  const url = request.url;
  let full = await caches.match(url);
  if (!full) {
    full = await fetch(url);
    if (full.status !== 200) return full;
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(url, full.clone());
    } catch { /* Playback still works when the device is out of space. */ }
  }
  const bytes = await full.arrayBuffer();
  const length = bytes.byteLength;
  const start = range[1] ? Number(range[1]) : Math.max(0, length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(length - 1, Number(range[2])) : length - 1;
  if (start > end) return new Response(null, {status:416, headers:{"Content-Range":"bytes */"+length}});
  return new Response(bytes.slice(start, end+1), {
    status:206,
    headers:{
      "Content-Type":full.headers.get("Content-Type") || "audio/mp4",
      "Accept-Ranges":"bytes",
      "Content-Length":String(end-start+1),
      "Content-Range":"bytes "+start+"-"+end+"/"+length
    }
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  // Never touch another origin.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") || "");
  if (range && url.pathname.endsWith(".m4a")) {
    event.respondWith(playRange(request, range));
    return;
  }
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          // Only store real, complete same-origin responses. Caching an error page
          // would pin the failure until the next version bump.
          if (response && response.status === 200 && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => {
          // Offline and not cached. A navigation gets the book's home screen
          // rather than the browser's error page.
          if (request.mode === "navigate") return caches.match("./index.html");
          throw new Error("offline and not cached: " + url.pathname);
        });
    })
  );
});
