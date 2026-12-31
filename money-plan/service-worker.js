/* Money Plan offline cache: one tier, everything in the shell.
 * Bump CACHE_NAME on every publish. Only this app's own old caches are deleted: the toys
 * share one origin.
 *   v1  2026-12-30  first build. */
const CACHE_NAME = "money-plan-v1";

const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles.css",
  "./cg-back.css",
  "./cg-update.js",
  "./tap-zoom-guard.js",
  "./audio-wake.js",
  "./assets/jobs/job-accountant.webp",
  "./assets/jobs/job-affiliate.webp",
  "./assets/jobs/job-chef.webp",
  "./assets/jobs/job-civil-servant.webp",
  "./assets/jobs/job-doctor.webp",
  "./assets/jobs/job-engineer.webp",
  "./assets/jobs/job-factory.webp",
  "./assets/jobs/job-farmer.webp",
  "./assets/jobs/job-founder.webp",
  "./assets/jobs/job-landlord.webp",
  "./assets/jobs/job-mechanic.webp",
  "./assets/jobs/job-nurse.webp",
  "./assets/jobs/job-online-seller.webp",
  "./assets/jobs/job-programmer.webp",
  "./assets/jobs/job-rider.webp",
  "./assets/jobs/job-street-food.webp",
  "./assets/jobs/job-teacher.webp",
  "./assets/jobs/job-youtuber.webp",
  "./assets/plates/plate-condo.webp",
  "./assets/plates/plate-durian.webp",
  "./assets/plates/plate-goldshop.webp",
  "./assets/plates/plate-home.webp",
  "./assets/plates/plate-nightmarket.webp",
  "./assets/plates/plate-office.webp",
  "./assets/plates/plate-provincial-bus.webp",
  "./assets/plates/plate-rice.webp",
  "./assets/plates/plate-rubber.webp",
  "./assets/plates/plate-shophouse.webp",
  "./assets/plates/plate-skytrain.webp",
  "./assets/plates/plate-wetmarket.webp",
  "./sim/costs.js",
  "./sim/deals.js",
  "./sim/engine.js",
  "./sim/events.js",
  "./sim/income.js",
  "./sim/instruments.js",
  "./sim/loans.js",
  "./sim/markets.js",
  "./sim/money.js",
  "./sim/professions.js",
  "./sim/rng.js",
  "./sim/saves.js",
  "./sim/sso.js",
  "./sim/tax.js",
  "./ui/app.js",
  "./ui/audio.js",
  "./ui/charts.js",
  "./ui/currency.js",
  "./ui/format.js",
  "./assets/gate-ceremony.webp",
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
        keys.filter((k) => /^money-plan-v/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))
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
