/* Princess Dress Up Room offline cache -- the dollhouse-app one-tier shell pattern.
 *
 * The shell and every art source named by the two production data files install together,
 * so every shipped look works offline. This fills CacheStorage only; the app still decodes
 * images lazily through its bounded canvas/image caches. Bump CACHE_NAME on every change
 * that must reach an installed device; the
 * activate handler deletes this app's own older caches (dress-up-v*) and nobody else's:
 * several apps share one origin when published, so a foreign cache is not ours to touch.
 *
 *   v1  2026-11-06  first production candidate: Standing and Runway wardrobes.
 *   v2  2026-12-10  Hair tab (style and colour), every doll and colour shown at once, three
 *                   Japanese-style stages (owner 2026-12-10: "Yes publish both").
 *
 * SHELL names the non-art runtime, the guide voice clips included (one per line of
 * narration/guide-lines.json) and the v1218 label clips. Art is derived from the data rather than duplicated in
 * a second hand-maintained list, and the static gate proves the result equals the ship list.
 * A staged Test Hub copy carries no service worker at all (AGENTS.md).
 */

// v4 2026-12-23: ten butterfly crowns, a guide voice and spoken tab and button names.
const CACHE_NAME = "dress-up-v4";
const PRECACHE_DATA = ["data/items.json", "data/runway.json"];
const SHELL = [
  "./",
  "index.html",
  "styles.css",
  "cg-back.css",
  "tap-zoom-guard.js",
  "safe-storage.js",
  "audio-wake.js",
  "cg-update.js",
  "manifest.webmanifest",
  "data/items.json",
  "data/runway.json",
  "icons/icon-180.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "js/app.js",
  "js/art.js",
  "js/colour.js",
  "js/icons.js",
  "js/look.js",
  "js/poses.js",
  "js/show.js",
  "js/sound.js",
  "js/store.js",
  "js/voice.js",
  "assets/voice/guide/welcome-1.m4a",
  "assets/voice/guide/welcome-2.m4a",
  "assets/voice/guide/welcome-3.m4a",
  "assets/voice/guide/tab-dresses-1.m4a",
  "assets/voice/guide/tab-dresses-2.m4a",
  "assets/voice/guide/tab-hair-1.m4a",
  "assets/voice/guide/tab-hair-2.m4a",
  "assets/voice/guide/tab-crowns-1.m4a",
  "assets/voice/guide/tab-crowns-2.m4a",
  "assets/voice/guide/tab-jewels-1.m4a",
  "assets/voice/guide/tab-jewels-2.m4a",
  "assets/voice/guide/tab-wings-1.m4a",
  "assets/voice/guide/tab-wings-2.m4a",
  "assets/voice/guide/tab-wands-1.m4a",
  "assets/voice/guide/tab-wands-2.m4a",
  "assets/voice/guide/tab-stages-1.m4a",
  "assets/voice/guide/tab-stages-2.m4a",
  "assets/voice/guide/wear-1.m4a",
  "assets/voice/guide/wear-2.m4a",
  "assets/voice/guide/wear-3.m4a",
  "assets/voice/guide/wear-4.m4a",
  "assets/voice/guide/wear-5.m4a",
  "assets/voice/guide/wear-6.m4a",
  "assets/voice/guide/wear-7.m4a",
  "assets/voice/guide/wear-8.m4a",
  "assets/voice/guide/wear-9.m4a",
  "assets/voice/guide/wear-10.m4a",
  "assets/voice/guide/wear-crown-butterfly-1.m4a",
  "assets/voice/guide/wear-crown-butterfly-2.m4a",
  "assets/voice/guide/wear-crown-butterfly-3.m4a",
  "assets/voice/guide/wear-crown-butterfly-4.m4a",
  "assets/voice/guide/wear-wand-1.m4a",
  "assets/voice/guide/wear-wand-2.m4a",
  "assets/voice/guide/wear-wings-1.m4a",
  "assets/voice/guide/wear-wings-2.m4a",
  "assets/voice/guide/wear-dress-1.m4a",
  "assets/voice/guide/wear-dress-2.m4a",
  "assets/voice/guide/wear-dress-3.m4a",
  "assets/voice/guide/show-1.m4a",
  "assets/voice/guide/show-2.m4a",
  "assets/voice/guide/magic-1.m4a",
  "assets/voice/guide/magic-2.m4a",
  "assets/voice/v1218/dresses-2e129c.m4a",
  "assets/voice/v1218/hair-e5be3c.m4a",
  "assets/voice/v1218/crowns-769c17.m4a",
  "assets/voice/v1218/jewels-4d2c6c.m4a",
  "assets/voice/v1218/wings-daaf17.m4a",
  "assets/voice/v1218/wands-d060f3.m4a",
  "assets/voice/v1218/stages-c1d33a.m4a",
  "assets/voice/v1218/all-6a7208.m4a",
  "assets/voice/v1218/princess-ec65a7.m4a",
  "assets/voice/v1218/idol-711587.m4a",
  "assets/voice/v1218/everyday-bdcc12.m4a",
  "assets/voice/v1218/magical-1265b5.m4a",
  "assets/voice/v1218/undo-39fc72.m4a",
  "assets/voice/v1218/start-over-51dd91.m4a",
  "assets/voice/v1218/show-d97d1e.m4a",
  "assets/voice/v1218/album-dfb4c9.m4a",
  "assets/voice/v1218/wear-94433a.m4a",
  "assets/voice/v1218/hold-3bd328.m4a",
  "assets/voice/v1218/hana-abc560.m4a",
  "assets/voice/v1218/yuna-a75f0d.m4a",
  "assets/voice/v1218/mina-6e6700.m4a",
  "assets/voice/v1218/rina-972cd0.m4a",
  "assets/voice/v1218/sora-6a553a.m4a",
  "assets/voice/v1218/lily-89a254.m4a",
  "assets/voice/v1218/hana-two-tone-b29992.m4a",
  "assets/voice/v1218/mina-black-cfcd4f.m4a",
  "assets/voice/v1218/full-coord-996885.m4a"
];

function collectArt(value, out) {
  if (Array.isArray(value)) {
    value.forEach((entry) => collectArt(entry, out));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, entry] of Object.entries(value)) {
    if (key === "src" && typeof entry === "string" && entry.startsWith("art/")) out.add(entry);
    collectArt(entry, out);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(SHELL);
      const art = new Set();
      const datasets = await Promise.all(PRECACHE_DATA.map((path) => cache.match(path).then((response) => response.json())));
      datasets.forEach((dataset) => collectArt(dataset, art));
      await cache.addAll([...art].sort());
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(
        keys.filter((k) => /^dress-up-v/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(event.request).then((resp) => {
          const url = new URL(event.request.url);
          if (resp.ok && url.origin === self.location.origin) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return resp;
        })
    )
  );
});
