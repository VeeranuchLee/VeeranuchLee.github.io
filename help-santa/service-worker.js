/* Help Santa offline cache: the pages, code and pictures. Each voice clip joins the first
 * time it is heard.
 * Bump CACHE_NAME on every publish. Only this app's own old caches are deleted: the apps
 * share one origin.
 *   v1  2026-12-30  first build. */
const CACHE_NAME = "help-santa-v1";

const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles.css",
  "./css/alive.css",
  "./css/finale.css",
  "./css/fit.css",
  "./css/jobs2-A.css",
  "./css/jobs2-B.css",
  "./cg-back.css",
  "./cg-update.js",
  "./tap-zoom-guard.js",
  "./audio-wake.js",
  "./safe-storage.js",
  "./js/adapt.js",
  "./js/ambient.js",
  "./js/app.js",
  "./js/copy.js",
  "./js/dom.js",
  "./js/finale.js",
  "./js/gen/add.js",
  "./js/gen/baubles.js",
  "./js/gen/box.js",
  "./js/gen/lights.js",
  "./js/gen/logic.js",
  "./js/gen/rng.js",
  "./js/gen/route.js",
  "./js/gen/sacks.js",
  "./js/gen/slide.js",
  "./js/gen/spell.js",
  "./js/gen/world.js",
  "./js/icons.js",
  "./js/jobs/add.js",
  "./js/jobs/baubles.js",
  "./js/jobs/box.js",
  "./js/jobs/lights.js",
  "./js/jobs/logic.js",
  "./js/jobs/route.js",
  "./js/jobs/sacks.js",
  "./js/jobs/slide.js",
  "./js/jobs/spell.js",
  "./js/jobs/world.js",
  "./js/music.js",
  "./js/progress.js",
  "./js/round-ui.js",
  "./js/say.js",
  "./js/sound.js",
  "./js/vanilla.js",
  "./js/village.js",
  "./js/voice.js",
  "./assets/art/band-older.webp",
  "./assets/art/band-younger.webp",
  "./assets/art/bg-add.webp",
  "./assets/art/bg-baubles.webp",
  "./assets/art/bg-box.webp",
  "./assets/art/bg-finale.webp",
  "./assets/art/bg-lights.webp",
  "./assets/art/bg-logic.webp",
  "./assets/art/bg-route.webp",
  "./assets/art/bg-sacks.webp",
  "./assets/art/bg-slide.webp",
  "./assets/art/bg-spell.webp",
  "./assets/art/bg-world.webp",
  "./assets/art/finale-beach.webp",
  "./assets/art/finale-snow.webp",
  "./assets/art/kid-ava.webp",
  "./assets/art/kid-ben.webp",
  "./assets/art/kid-leo.webp",
  "./assets/art/kid-mia.webp",
  "./assets/art/place-australia.webp",
  "./assets/art/place-brazil.webp",
  "./assets/art/place-ethiopia.webp",
  "./assets/art/place-iceland.webp",
  "./assets/art/place-new-zealand.webp",
  "./assets/art/place-philippines.webp",
  "./assets/art/place-sweden.webp",
  "./assets/art/place-thailand.webp",
  "./assets/art/present-blue.webp",
  "./assets/art/present-gold.webp",
  "./assets/art/present-green.webp",
  "./assets/art/present-red.webp",
  "./assets/art/reindeer.webp",
  "./assets/art/sack.webp",
  "./assets/art/santa-sleigh.webp",
  "./assets/art/santa-wave.webp",
  "./assets/art/toy-ball.webp",
  "./assets/art/toy-boat.webp",
  "./assets/art/toy-car.webp",
  "./assets/art/toy-doll.webp",
  "./assets/art/toy-drum.webp",
  "./assets/art/toy-kite.webp",
  "./assets/art/toy-puppet.webp",
  "./assets/art/toy-robot.webp",
  "./assets/art/toy-teddy.webp",
  "./assets/art/toy-train.webp",
  "./assets/art/tree-bare.webp",
  "./assets/art/vanilla-scarf-cheer-blink.webp",
  "./assets/art/vanilla-scarf-cheer.webp",
  "./assets/art/vanilla-scarf-point-blink.webp",
  "./assets/art/vanilla-scarf-point.webp",
  "./assets/art/vanilla-scarf-sit.webp",
  "./assets/art/village-map.webp",
  "./assets/art/word-bell.webp",
  "./assets/art/word-candle.webp",
  "./assets/art/word-chimney.webp",
  "./assets/art/word-hat.webp",
  "./assets/art/word-ribbon.webp",
  "./assets/art/word-snowman.webp",
  "./assets/art/word-sock.webp",
  "./assets/art/word-star.webp",
  "./assets/art/word-top.webp",
  "./assets/art/world-map.webp",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512-maskable.png",
  "./assets/icons/icon-512.png",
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
        keys.filter((k) => /^help-santa-v/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))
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
