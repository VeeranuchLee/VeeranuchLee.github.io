/* Offline support for the children's apps hub.
 *
 * SCOPE IS THE WHOLE POINT. This file lives in /children-apps/, so its scope is
 * /children-apps/ and nothing above it. The games are published as separate
 * GitHub project sites at /magic-math/, /flower-shooter/, /little-color-garden/,
 * /solar-storybook-feedback/, /animal-book/ and /solar-system-game/ — all OUTSIDE
 * this scope, each already shipping its own worker. Moving this file to the site
 * root would silently put one worker in front of six other apps. Do not.
 *
 * NAVIGATIONS ARE NETWORK-FIRST, deliberately, and this differs from the games'
 * worker. `math-app/service-worker.js` is cache-first for everything, which
 * means a freshly published change is invisible until the launch *after* the one
 * that downloads it — the owner hit exactly that on 2026-08-16 and reasonably
 * concluded the publish had failed. Here the page is always fetched from the
 * network when there is one, and the cache is the fallback rather than the
 * default. A republished hub therefore shows up on the very next load.
 *
 * Static assets stay cache-first: they are content-addressed by name, they only
 * change when this worker's version changes, and serving them from disk is what
 * makes the page instant.
 *
 * Bump CACHE_NAME on every publish, or installed devices keep the old shell.
 *
 *   v1  2026-08-16  first version, when the hub moved to /children-apps/
 *   v2  2026-08-17  Our Animal Book joined the hub
 *   v3  2026-08-20  Space Math and Unicorn Math badges say 11 games, not 9
 *   v4  2026-08-21  Planets & Moons joined the hub
 *   v5  2026-08-24  the AI-voice line, scoped to the voices we actually made
 *   v6  2026-08-26  the badges say 13 games -- and the hub was pushed for the first time
 *                   in weeks, which is why it had been showing 11
 *   v7  2026-08-26  Read Fractions makes it 14
 *   v8  2026-08-28  Planets & Moons has a fourth level, so its card says so
 *   v14 2026-08-29  Writing Book joined the hub, promoted from the Test Hub
 *                  (v9-v13 were badge bumps in other tasks and went unlogged here)
 *   v15 2026-08-29  the hub gets background music: one generated instrumental bed and a
 *                  toggle. The .m4a is deliberately NOT in SHELL — the fetch handler
 *                  below is cache-first and stores what it fetches, so the bed is cached
 *                  the first time it plays. Precaching 866 KB for a file that is off by
 *                  default would slow every install to serve the children who turn it on.
 *   v19 2026-09-07  Dollhouse joined the TEST hub. (v16-v18 went unlogged, as v9-v13 did;
 *                  the version is the release gate, so it moves in tasks that never touch
 *                  this comment.) test-apps/index.html is not in SHELL and never has been
 *                  -- the shell is the children's hub -- so this bump is what lets the
 *                  release happen and what evicts a stale copy, not a precache change.
 *   v20 2026-09-08  the badges said 27 games: Memory Match arrived as three cards.
 *   v21 2026-09-08  back to 24: six arithmetic cards folded into three ribbons.
 *   v22 2026-09-08  down to 22: the three Memory Match cards became one.
 *                  (v20-v22 are RECONSTRUCTED from their bump commits, c685f57c,
 *                  d942f31c and 1887e6e2. This comment stopped at v19 while the
 *                  constant reached v22 -- the same drift the math worker hit at v31
 *                  and again at v35, which is why a bump is not finished when the
 *                  constant moves. They claim nothing new; none of the three ever
 *                  reached production, because the release that would have carried
 *                  them was refused when main moved under its approval.)
 *   v23 2026-09-09  the count badge comes OFF both maths cards, and its rule with it.
 *                  Three bumps in one day did nothing but correct that number, and it
 *                  was still wrong where it mattered: live has been telling children
 *                  "24 games" since 2026-09-07 over an app that has held fewer since
 *                  the arithmetic and Memory Match cards were merged. The count is a
 *                  promise the hub cannot keep -- it goes stale the moment a game is
 *                  added, merged or renamed, and nothing here can see that happen.
 *                  The shelf behind the card is the honest answer, so the badge goes
 *                  and this worker stops moving every time a game does.
 *   v24 2026-09-09  Space Math and Unicorn Math become ONE card, Magic Math, opening the
 *                  Magic Math front door instead of a game. New artwork joins the shell;
 *                  the two sprites it is built from leave it. They stay in `assets/`
 *                  because `tools/build-magic-math-card.py` reads them, but no page
 *                  fetches them any more, so precaching them would cost every install
 *                  50 KB for nothing.
 *   v25 2026-09-09  three cards become one, and the two arrows move with them (335d426b).
 *   v26 2026-09-11  arms the publish the owner approved (#484, 1ec005d4).
 *   v27 2026-09-16  arms the release that puts the Mars pilot on the Test Hub (#668).
 *                  (v25-v27 are RECONSTRUCTED from their bump commits; this note had
 *                  stopped at v24.)
 *   v28 2026-09-16  the Test Hub loses three cards -- Mars Pilot, Toy Keyboard v6 and
 *                  Keyboard -- because Toy Keyboard is on the Music hub now. Nothing in
 *                  this hub's shell changes; the bump arms the site release that carries
 *                  test-apps/index.html.
 *   v30 2026-09-21  Ari & Dot and Planets & Moons become ONE card, Space, opening the
 *                  space hub at ../space/ instead of either app. Its art,
 *                  `assets/space.webp`, joins the shell; the two sprites it replaces
 *                  leave it. They stay in `assets/` because the dashboard still reads
 *                  them, but the hub page no longer fetches them. Without this bump
 *                  an installed hub would open offline with a broken Space tile.
 *   v31 2026-09-24  Our Maze joins the hub. Its tile, `assets/our-maze.webp`, is added
 *                  to the shell so an installed hub sees the new card offline.
 *   v32 2026-09-25  Flags joins the hub (owner: "promote the flag to main hub"). Its
 *                  tile, `assets/flags.webp` (three of the app's own flag SVGs), joins
 *                  the shell.
 *   v33 2026-09-28  Periodic Table joins the hub (owner: "I want it live on main hub").
 *                  Its tile, `assets/periodic-table.webp` (the app's own approved icon,
 *                  resized), joins the shell.
 *   v34 2026-09-29  Nail Salon joins the hub (owner: "promote nail salon to publish in
 *                  main hub"). Its tile, `assets/nail-salon.webp`, is composed from the
 *                  app's own polish-bottle icon on a soft background sampled from its
 *                  salon portrait — no new artwork.
 *   v35 2026-10-01  The ป.2 October homework card joins the hub (owner: "publish on main
 *                  hub pls"). Its tile, `assets/october-homework.webp`, is the page's own
 *                  robot-reader art on a soft backing — no new artwork.
 *   v36 2026-10-01  The Music hub (music.html) gains its third card, Music Book (owner:
 *                  "pls also prepare to promote musicbook to main hub, on this hub"), its
 *                  own music bed `audio/music-hub-bed.m4a` behind the same off-by-default
 *                  button as the main hub, and a class-switched hook for a painted
 *                  backdrop that is not painted yet. SHELL is unchanged on purpose:
 *                  music.html and its card art were never precached (they are cached on
 *                  first visit by the fetch handler below), and the bed is off by default.
 *   v37 2026-10-02  The Read & Write card joins the hub beside the October homework (owner:
 *                  "also, promote การบ้านปิดเทอม read&write to main hub pls."), linking the
 *                  new app at /read-write/. Its tile, `assets/read-write.webp`, is the app's
 *                  own day 1 hero (the penguin huddle) resized — no new artwork.
 *   v38 2026-10-02  The two homework cards become ONE, a Homework category card opening
 *                  the new sub-hub homework.html (owner: "I think for the 'homework' we
 *                  should have the 'homework hub'"), which carries both cards unchanged.
 *                  Handled exactly as music.html is: homework.html is NOT in SHELL (it is
 *                  cached on first visit by the fetch handler below). SHELL is unchanged:
 *                  `october-homework.webp` is still the main hub card's tile, and
 *                  `read-write.webp` stays precached the way `classical-music.webp` stayed
 *                  when Classical Music moved down to music.html -- 16 KB that lets the
 *                  sub-hub open offline with its art.
 *   v39 2026-10-02  THE PLAYROOM BECOMES THE HUB (owner: "Playroom hub -> approved."). index.html
 *                  is now the painted playroom; the old card grid is its Cards view (the toy
 *                  box and the Room / Cards switch). SHELL gains what the room needs to open
 *                  offline: its stylesheet, script, data, the room picture, the Bookshelf
 *                  card art and tap-zoom-guard.js. The category pages (books.html,
 *                  puzzles.html, science-world.html) are NOT in SHELL: like music.html and
 *                  homework.html they are cached on first visit by the fetch handler, and
 *                  their playroom/category.* files are cached the same way.
 *   v40 2026-10-04  Books, Homework, Music, Puzzles and Science & World become
 *                  owner-painted rooms. Their shared renderer/data, five static
 *                  scenes and five shells join SHELL so every shaped object door
 *                  works offline. One branch bump for the complete room set.
 *   v42 2026-10-08  Color Lab joins the hub (owner: "let's promote color lab to publish on
 *                  main too"), in the Art category beside Little Color Garden, which makes
 *                  Art a two-app category with its own card page, art.html. SHELL gains
 *                  `assets/color-lab.webp` (the app's own palette art, no new artwork) and
 *                  art.html. Memory Echo joins Puzzles in the same not-yet-merged release
 *                  candidate (owner: "memory echo -> approved"), with its generated robot
 *                  and four-pad tile precached as `assets/memory-echo.webp`.
 *   v43 2026-10-09  The Discovery Room becomes the main hub (owner: "approve the hub-room."):
 *                  the owner's painted room with category landmarks and pickers, name label
 *                  bubbles, and small pale always-visible labelled badges on each active
 *                  object and in the painted category rooms. SHELL gains room-label.*,
 *                  badges.*, discovery-room.webp and the three inactive-landmark layers, and
 *                  drops scene.webp.
 *   v44 2026-10-15  Number Lab joins Arcade (owner: "let's get number lab on main hub
 *                  -> game."). SHELL gains `assets/number-lab.webp`, composed only from
 *                  the app's existing runtime tile atlas.
 *   v45 2026-10-15  Painted category Cards views now derive membership from the same APPS
 *                  list as the main Cards view. Puzzles gains Petal Kingdom, Memory Echo
 *                  and Number Lab; Books gains Animal Book. No art or shell path changes.
 *   v46 2026-10-20  Owner: "Grammar game missing from the hub". The Words & Books room's
 *                  painted puzzle table (inert since the room was drawn) now opens the
 *                  Grammar Game (../word-book/grammar-game.html); new tile assets/grammar-game.webp.
 *   v49 2026-11-06  Princess Dress Up joins Cards and the Art room, while Lemonade Stand
 *                  joins the Math room's Cards view and the main Cards view. Both approved
 *                  painted app assets join the offline shell in this single cache bump.
 *   v50 2026-11-30  Owner (24 Nov): the Math room showed only Unicorn and Space. It now uses
 *                  Magic Math's three-world painting (maths-room/scene.webp replaces
 *                  books-room/scene.webp) with Space, Unicorn and Mermaid in Room and Cards;
 *                  Lemonade Stand moves to the main room's Shop / Business stall.
 *   v51 2026-12-03  Spelling Stars (new app at /spelling-stars/) joins the Homework room on
 *                  the C-A-T letter blocks and the Homework Cards view (owner: "spelling
 *                  star -> approve to be on public. i think we can add to homework
 *                  section."). Its tile `assets/spelling-stars.webp` joins the shell.
 *   v52 2026-12-07  Kingdom Chess (new app at /kingdom-chess/) joins the Puzzles area: the
 *                  main Cards view and the Puzzles room's Cards view (the painted Puzzles
 *                  room has no chess board, so it has no tap area). Owner note 2026-12-06:
 *                  "Put the Chess app live on the public Children Games site." Its tile
 *                  `assets/kingdom-chess.webp` is the app's own icon at 192px; it joins the shell.
 *   v53 2026-12-12  Art Studio (new app at /art-studio/) joins the Art room: the paint cart
 *                  with the palette beside the easel opens it, and both Cards views list it.
 *                  Owner, 2026-12-12: "A" (Art room, next to Color Garden, Jewel Studio and
 *                  Dress Up). Little Color Garden's polygon now stops at the easel. Tile
 *                  `assets/art-studio.webp` is the app's own icon at 192px; it joins the shell.
 *   v54 (still unpublished) also, 2026-12-30: the Shop stall opens its own painted room with
 *                  Lemonade Stand and the new Money Plan, and the toy shelf and dinosaur open
 *                  the Toy Box (owner: "Prepare all three"). Help Santa joins the Puzzles room: a snow
 *                  globe on a stool was painted into it.
 */
const CACHE_NAME = "children-apps-v54";

/* Everything needed to render the hub with no network at all. Keep in step with
   index.html — a missing entry fails install and ships a broken offline page. */
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./fonts.css",
  "./fonts/Nunito-latin.woff2",
  "./fonts/Nunito-latin-ext.woff2",
  "./fonts/FredokaOne-latin.woff2",
  "./assets/magic-math.webp",
  "./assets/our-word-book.webp",
  "./assets/classical-music.webp",
  "./assets/petal-kingdom.webp",
  "./assets/little-color-garden.webp",
  "./assets/space.webp",
  "./assets/animal-book.webp",
  "./assets/shadow-matching.webp",
  "./assets/our-maze.webp",
  "./assets/flags.webp",
  "./assets/periodic-table.webp",
  "./assets/nail-salon.webp",
  "./assets/color-lab.webp",
  "./assets/jewel-studio.svg",
  "./assets/lemonade-stand.webp",
  "./assets/money-plan.webp",
  "./assets/toy-box.webp",
  "./assets/help-santa.webp",
  "./assets/princess-dress-up.webp",
  "./assets/art-studio.webp",
  "./assets/memory-echo.webp",
  "./assets/number-lab.webp",
  "./assets/october-homework.webp",
  "./assets/read-write.webp",
  "./assets/spelling-stars.webp",
  "./assets/kingdom-chess.webp",
  "./playroom/playroom.css",
  "./playroom/playroom.js",
  "./cg-update.js",
  "./playroom/room-label.css",
  "./playroom/room-label.js",
  "./playroom/badges.css",
  "./playroom/badges.js",
  "./playroom/destinations.js",
  "./playroom/category.css",
  "./playroom/category.js",
  "./playroom/discovery-room.webp",
  "./playroom/inactive-computer-moderate.webp",
  "./playroom/inactive-shop-moderate.webp",
  "./playroom/tiles/bookshelf.webp",
  "./art.html",
  "./books.html",
  "./homework.html",
  "./maths.html",
  "./music.html",
  "./puzzles.html",
  "./shop.html",
  "./science-world.html",
  "./maths-room/scene.webp",
  "./art-room/scene.webp",
  "./words-books-room/scene.webp",
  "./homework-room/scene.webp",
  "./music-room/scene.webp",
  "./puzzles-room/scene.webp",
  "./shop-room/scene.webp",
  "./science-world-room/scene.webp",
  "./tap-zoom-guard.js",
  "./assets/app-192.png",
  "./assets/app-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      /* Evict only this hub's old versions (children-apps-v*). The header above
         names the neighbours this worker shares its origin with — every game on
         the hub ships its own worker and cache at a sibling subpath, and this
         hub updates often, so "delete every cache that is not ours" was evicting
         every game's offline cache on each hub publish (and each game's worker
         could return the favor). Foreign cache names are not ours to touch. */
      .then((keys) => Promise.all(keys.filter((k) => /^children-apps-v/.test(k) && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  // Never touch another origin.
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // A link out to a game leaves this scope, so it never reaches this worker.
  // This guard only matters for anything that somehow resolves inside the scope
  // but is not ours; leaving it to the network is the safe answer.
  if (!url.pathname.startsWith(new URL("./", self.location).pathname)) return;

  if (request.mode === "navigate") {
    // Network-first: always prefer a fresh page, fall back to the cached one.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((c) => c || caches.match("./index.html")))
    );
    return;
  }

  // Everything else: cache-first, filling the cache on the way past.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
