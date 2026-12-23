/* Kingdom Chess offline worker -- added 2026-12-06 for the first public release at
   /kingdom-chess/ (TURN-2026-12-06-2336-claude-chess-public). CACHE_NAME is the variable the
   release pipeline reads (publish-app.sh stage 5 matches /CACHE_NAME\s*=/); bump it with
   every release, or installed copies keep the previous shell.
   The shell is the code, the handbook text and the first screen's art. The kingdom boards,
   pieces and story pictures (about 70 WebP) are cached the first time a game draws them, so
   the first visit does not download every kingdom a child may never pick.
   Owner decision 2026-10-25: immediate takeover (skipWaiting + clients.claim) so
   cg-update.js can see the new worker on an open page. */
// v2 2026-12-23: the handbook, lessons, hints and results are read aloud (Alice).
const CACHE_NAME = 'kingdom-chess-v2';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './css/chess.css', './cg-back.css', './cg-update.js', './safe-storage.js',
  './js/tap-zoom-guard.js', './js/chess-engine.js', './js/chess-ai.js', './js/icons.js',
  './js/kingdoms.js', './js/piece-art.js', './js/piece-bounds.json', './js/chess-sound.js',
  './js/tutorial.js', './js/guided-game.js', './js/handbook.js', './js/chess-app.js',
  './design/HANDBOOK.md',
  './art/runtime/icon/icon-192.png', './art/runtime/icon/icon-512.png',
  './art/runtime/guide/guide.webp', './art/runtime/guide/thinking.webp',
  './art/runtime/guide/happy.webp', './art/runtime/guide/cheering.webp'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('kingdom-chess-v') && k !== CACHE_NAME).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok && new URL(e.request.url).origin === location.origin) {
      const copy = r.clone(); caches.open(CACHE_NAME).then(c => c.put(e.request, copy));
    }
    return r;
  })));
});
