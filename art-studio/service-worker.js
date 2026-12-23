// Art Studio service worker.
// v1 2026-12-12: first publication (owner 2026-12-12: "art studio ->approve.").
// v2 2026-12-23: music from My tunes on videos, Mix a colour, a guide voice, 9.7" iPad fit.
const CACHE_NAME = "art-studio-v2";
const CACHE_PREFIX = "art-studio-v";

const SHELL = [
  "./",
  "./assets/helper/gpu-busy.webp",
  "./assets/helper/gpu-happy.webp",
  "./assets/helper/gpu.webp",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512-maskable.png",
  "./assets/icons/icon-512.png",
  "./assets/stickers/animals-bunny.webp",
  "./assets/stickers/animals-cat.webp",
  "./assets/stickers/animals-duck.webp",
  "./assets/stickers/animals-fox.webp",
  "./assets/stickers/animals-hamster.webp",
  "./assets/stickers/animals-koala.webp",
  "./assets/stickers/animals-owl.webp",
  "./assets/stickers/animals-panda.webp",
  "./assets/stickers/animals-puppy.webp",
  "./assets/stickers/animals-turtle.webp",
  "./assets/stickers/dinosaurs-ankylosaurus.webp",
  "./assets/stickers/dinosaurs-baby-hatching.webp",
  "./assets/stickers/dinosaurs-brachiosaurus.webp",
  "./assets/stickers/dinosaurs-diplodocus.webp",
  "./assets/stickers/dinosaurs-egg.webp",
  "./assets/stickers/dinosaurs-parasaurolophus.webp",
  "./assets/stickers/dinosaurs-pteranodon.webp",
  "./assets/stickers/dinosaurs-spinosaurus.webp",
  "./assets/stickers/dinosaurs-stegosaurus.webp",
  "./assets/stickers/dinosaurs-t-rex.webp",
  "./assets/stickers/dinosaurs-triceratops.webp",
  "./assets/stickers/dinosaurs-velociraptor.webp",
  "./assets/stickers/effects-bubbles.webp",
  "./assets/stickers/effects-campfire-flames.webp",
  "./assets/stickers/effects-candle-flame.webp",
  "./assets/stickers/effects-ice-block.webp",
  "./assets/stickers/effects-icicles.webp",
  "./assets/stickers/effects-lightning-bolt.webp",
  "./assets/stickers/effects-rain-drops.webp",
  "./assets/stickers/effects-rainbow.webp",
  "./assets/stickers/effects-smoke-puff.webp",
  "./assets/stickers/effects-snowflakes.webp",
  "./assets/stickers/effects-sparkles.webp",
  "./assets/stickers/effects-steam-swirl.webp",
  "./assets/stickers/effects-water-splash.webp",
  "./assets/stickers/effects-waves.webp",
  "./assets/stickers/effects-wind-swirl.webp",
  "./assets/stickers/ocean-coral.webp",
  "./assets/stickers/ocean-crab.webp",
  "./assets/stickers/ocean-dolphin.webp",
  "./assets/stickers/ocean-fish.webp",
  "./assets/stickers/ocean-jellyfish.webp",
  "./assets/stickers/ocean-octopus.webp",
  "./assets/stickers/ocean-seahorse.webp",
  "./assets/stickers/ocean-shell.webp",
  "./assets/stickers/ocean-starfish.webp",
  "./assets/stickers/ocean-whale.webp",
  "./assets/stickers/space-astronaut-boot.webp",
  "./assets/stickers/space-astronaut-helmet.webp",
  "./assets/stickers/space-blue-planet.webp",
  "./assets/stickers/space-comet.webp",
  "./assets/stickers/space-constellation.webp",
  "./assets/stickers/space-crescent-moon.webp",
  "./assets/stickers/space-galaxy.webp",
  "./assets/stickers/space-lunar-rover.webp",
  "./assets/stickers/space-ringed-planet.webp",
  "./assets/stickers/space-rocket.webp",
  "./assets/stickers/space-satellite.webp",
  "./assets/stickers/space-smiling-star.webp",
  "./assets/stickers/space-sun.webp",
  "./assets/stickers/space-telescope.webp",
  "./assets/stickers/space-ufo.webp",
  "./assets/stickers/vehicles-bicycle.webp",
  "./assets/stickers/vehicles-boat.webp",
  "./assets/stickers/vehicles-bus.webp",
  "./assets/stickers/vehicles-car.webp",
  "./assets/stickers/vehicles-fire-truck.webp",
  "./assets/stickers/vehicles-hot-air-balloon.webp",
  "./assets/stickers/vehicles-plane.webp",
  "./assets/stickers/vehicles-scooter.webp",
  "./assets/stickers/vehicles-tractor.webp",
  "./assets/stickers/vehicles-train.webp",
  "./cg-back.css",
  "./cg-update.js",
  "./colour-field.js",
  "./index.html",
  "./js/app.js",
  "./js/core.js",
  "./js/draw.js",
  "./js/helper.js",
  "./js/sound.js",
  "./js/music.js",
  "./js/stickers.js",
  "./js/store.js",
  "./manifest.webmanifest",
  "./styles.css",
  "./tap-zoom-guard.js",
  "./my-tunes.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL("./", self.location).pathname)) return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
