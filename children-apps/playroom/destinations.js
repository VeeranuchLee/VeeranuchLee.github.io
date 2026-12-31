/* THE PLAYROOM'S DATA — the one file to edit when the room or the games change.
 *
 * THE DISCOVERY ROOM (owner, 2026-10-07). The main menu is one painted room whose objects are
 * LANDMARKS — Math, Words & Books, Space, Nature ... — not apps, plus a Cards view that lists
 * every app flat. The owner keeps BOTH on purpose: the 7-year-old prefers the room, the 4-year-old
 * prefers the cards, so they are two equal ways in and neither is the "old" one. Both are drawn
 * from this file, so a link or a name cannot differ between them.
 *
 *   APPS — every destination, in card-view order (index.html's old card order). The Cards view
 *     is this list, minus entries with `cards: false`. `landmark` says where the app lives in the
 *     room. Names and descriptions are the hub cards', word for word. `tile` is the card art
 *     (./assets/ as on index.html; `cutout: true` for a sprite that is not a square tile); `tone`
 *     is the card's [edge, shadow, tint].
 *   LANDMARKS — the room, in keyboard order. `boxes` are [left, top, width, height] in percent of
 *     the picture, drawn round the whole object so a tap anywhere on it counts; a fifth item
 *     "ellipse" makes a tap area the ellipse inside its box. One landmark may own several
 *     objects: one door, one keyboard stop, several tap areas. Boxes must NEVER overlap. The
 *     geometry, the label and the state live here and never in the artwork: the picture carries
 *     no names, no hotspot graphics and no "coming soon".
 *       active: true   a landmark with something to open. Its `area` resolves to the category
 *                      hub in MAIN AREAS. The sole direct-app exception is a one-app area with
 *                      no hub page (Space). `view: "cards"` remains available for a future door.
 *       active: false  a future area. It stays in the picture and in this list (so its box is
 *                      ready) but is NOT drawn at all: no link, no hover, no glow, no cursor, no
 *                      focus stop, no label. TO TURN ONE ON: set `active: true` and give an app
 *                      `landmark: "<id>"`. No repainting.
 *
 *   NEW APP: one APPS entry with a `landmark`. It appears in the Cards view; its main-room route
 *     remains the landmark's area hub.
 *   NEW BACKGROUND: change `image` (and `width`/`height`); the boxes are percent, so a 4:3 master
 *     of any size keeps them, provided each object stays inside its box.
 *
 *   MAIN AREAS + BADGES (owner request 2026-10-09): the Discovery Room is a map of areas, not
 *     individual apps. Every active landmark names one `area`; all of that area's hotspots and its
 *     one always-visible badge open the category hub. The only direct-app exceptions are areas with
 *     exactly one app and no hub page (Space and the Toy Box). Category-room badges remain per app.
 *
 * `base` resolves app links and ./assets/ tiles. Empty here: this sits beside index.html in
 * children-apps/, so the links are the live cards' own relative ones. The Test Hub copy sets it
 * to the live children-apps/ URL (site/children-apps/tools/stage-playroom.sh), so its doors open
 * the real apps. Category pages and ./playroom/ files always resolve beside the page itself.
 */
window.PLAYROOM = {
  base: "",
  /* The owner's Discovery Room, supplied 2026-10-07 (ChatGPT image; original kept outside the repo at
     ~/.local/state/children-games/owner-inputs/discovery-room-2026-10-07.png). It paints no title, label or hotspot. */
  image: "./playroom/discovery-room.webp",
  width: 1448,
  height: 1086,
  /* One switch for the inactive treatment. Runtime filenames are derived from the landmark id:
     inactive-<id>-<strength>.webp. A landmark gets this layer only when lib.door() finds no real
     destination, so changing it to active:true AND giving it somewhere to go restores the
     untouched full-colour master automatically. */
  inactiveFadeStrength: "moderate",
  /* The hub bed — the same file and the same remembered preference as index.html. */
  music: "./audio/hub-bed.m4a",

  /* One badge and one destination per main-room area. Several painted landmarks may share an area:
     Words + Nature are the Books room; Science + Our World are Science & World. `tile` reuses card
     art already shipped by the hub. `badgeAt` is the badge centre in Discovery Room percentages. */
  mainAreas: [
    { id: "maths", name: "Math", tagline: "Choose a maths game",
      href: "./maths.html", landmarks: ["math"], badgeAt: [30.2, 10.6],
      tile: "./assets/magic-math.webp" },
    { id: "homework", name: "Homework", tagline: "Holiday homework",
      href: "./homework.html", landmarks: ["homework"], badgeAt: [74.5, 50.0],
      tile: "./assets/october-homework.webp" },
    { id: "books", name: "Words & Books", tagline: "Read, spell, write and explore books",
      href: "./books.html", landmarks: ["words", "nature"], badgeAt: [13.0, 17.0],
      tile: "./assets/our-word-book.webp" },
    { id: "space", name: "Space", tagline: "Planets, moons and stars",
      app: "space", landmarks: ["space"], badgeAt: [64.5, 7.5],
      tile: "./assets/space.webp" },
    { id: "science-world", name: "Science & World", tagline: "Elements, flags and the world",
      href: "./science-world.html", landmarks: ["science", "world"], badgeAt: [52.5, 27.0],
      tile: "./assets/periodic-table.webp" },
    { id: "art", name: "Art", tagline: "Colour, paint and style",
      href: "./art.html", landmarks: ["art"], badgeAt: [20.0, 72.0],
      tile: "./assets/little-color-garden.webp" },
    { id: "music", name: "Music", tagline: "Play, listen & explore",
      href: "./music.html", landmarks: ["music"], badgeAt: [92.5, 39.1],
      tile: "./assets/music.webp" },
    /* Two shop games since 2026-12-30, so the stall opens their own room (owner 2026-11-24: Lemonade
       belongs with shop/business, not Math). */
    { id: "shop", name: "Shop", tagline: "Shops, money and making things",
      href: "./shop.html", landmarks: ["shop"], badgeAt: [87.5, 63.0],
      tile: "./assets/lemonade-stand.webp", cutout: true },
    /* The toy shelf and the dinosaur open the Toy Box itself: it is already one room of toys. */
    { id: "toys", name: "Toy Box", tagline: "Blocks, beads, marbles and an abacus",
      app: "toy-box", landmarks: ["toy-box"], badgeAt: [29.0, 42.5],
      tile: "./assets/toy-box.webp" },
    { id: "puzzles", name: "Puzzles", tagline: "Mazes, matching and games",
      href: "./puzzles.html", landmarks: ["arcade"], badgeAt: [65.0, 66.0],
      tile: "./assets/our-maze.webp" }
  ],

  landmarks: [
    { id: "math", area: "maths", name: "Math", tagline: "Numbers, shapes and sums", active: true,
      boxes: [[20.2, 13.8, 13.2, 26.7]] },   /* the shelf of number blocks, the abacus and the 100-chart */
    { id: "homework", area: "homework", name: "Homework", tagline: "Read, write and practise", active: true,
      boxes: [[68.2, 42.2, 14.2, 12.3]] },   /* the writing desk and notebooks below the computer */
    { id: "words", area: "books", name: "Words & Books", tagline: "Read, spell and write", active: true,
      boxes: [[0.0, 6.1, 18.1, 31.7], [0.8, 37.8, 19.3, 15.8]] },   /* the bookshelves and the armchair with the sleeping cat */
    { id: "space", area: "space", name: "Space", tagline: "Planets, moons and stars", active: true,
      boxes: [[33.4, 11.6, 8.0, 13.1], [69.1, 0.0, 12.8, 12.9], [80.5, 14.7, 10.8, 17.0]] },   /* the planet mobile, the telescope and the rocket on the shelf */
    { id: "nature", area: "books", name: "Nature", tagline: "Plants, animals and the outdoors", active: true,
      boxes: [[68.2, 20.1, 11.4, 10.9], [91.6, 12.9, 8.4, 19.3]] },   /* the terrarium with the butterfly, and the owl and flowers at the window */
    { id: "science", area: "science-world", name: "Science & Invention", tagline: "Experiments, elements and inventions", active: true,
      boxes: [[55.0, 25.3, 13.1, 14.7]] },   /* the microscope, the flasks and the gear pegboard */
    { id: "world", area: "science-world", name: "Our World", tagline: "Maps, flags and places", active: true,
      boxes: [[41.4, 15.5, 16.0, 9.2], [38.4, 24.7, 16.6, 12.5]] },   /* the world map, the globe and the landmark models */
    { id: "computer", name: "Computer", tagline: "Computers and coding", active: false,
      boxes: [[68.2, 32.2, 14.2, 10.0]] },   /* the monitor; the separate desk below is Homework */
    { id: "art", area: "art", name: "Art & Design", tagline: "Colour, paint and style", active: true,
      boxes: [[0.0, 53.9, 11.9, 17.5], [0.0, 71.4, 33.3, 19.3]] },   /* the easel with the rainbow and the art table */
    { id: "music", area: "music", name: "Music", tagline: "Play, listen & explore", active: true,
      boxes: [[82.5, 35.5, 6.6, 20.3], [89.2, 38.2, 10.8, 12.0], [92.9, 50.2, 7.1, 9.2]] },   /* the piano with its sheet music and the two guitars */
    { id: "arcade", area: "puzzles", name: "Arcade", tagline: "Games to play", active: true,
      boxes: [[56.6, 55.2, 18.4, 21.6], [55.2, 76.9, 11.8, 12.4]] },   /* the star arcade cabinet and its stool */
    { id: "toy-box", area: "toys", name: "Toy Box", tagline: "Blocks, toys and building", active: true,
      boxes: [[21.1, 40.5, 15.0, 9.9], [67.1, 77.2, 8.4, 12.6]] },   /* the toy blocks and stacking toy on the low shelf, and the dinosaur */
    { id: "shop", area: "shop", name: "Shop / Business", tagline: "Shops, money and making things", active: true,
      boxes: [[75.5, 60.0, 24.5, 31.6]] }   /* the market stall with the striped awning and cash register */
  ],

  /* The category pages' own titles (./<id>.html, drawn by category.js). The main room reaches
     these through mainAreas; category rooms retain their independent per-app objects. */
  hubPages: {
    art:             { name: "Art",             tagline: "Colour, paint and style" },
    books:           { name: "Words & Books",   tagline: "Read, spell, write and discover words" },
    homework:        { name: "การบ้านปิดเทอม",   tagline: "Holiday homework" },
    maths:           { name: "Math",            tagline: "Choose a maths game and play" },
    music:           { name: "Music",           tagline: "Play, listen & explore" },
    shop:            { name: "Shop",            tagline: "Shops, money and making things" },
    puzzles:         { name: "Puzzles",         tagline: "Mazes and matching" },
    "science-world": { name: "Science & World", tagline: "Elements, flags and the world" }
  },

  /* Painted category rooms (owner art, 2026-10-04). `category.js` draws both the
     shaped object doors and the fallback Cards view from this one list. Points are
     percentages in the 1672x941 source picture; polygons follow the painted object,
     rather than turning a mostly-empty bounding box into a tap target. */
  categoryRooms: {
    art: {
      /* Built-in image generation, 2026-10-09; precise built-in image edit, 2026-11-06.
         Accepted first room render: no text or characters, three cleanly separated stations
         on rugs, rounded safe shapes. The later edit changes only the flower-picture interior
         to a princess gown on a dress form; see art-room/PROVENANCE.md.
         Master: ~/.codex/generated_images/01a12118-0f6e-7db3-b162-d745a3e28ca5/
         exec-98ca4643-4c50-4f19-b409-aad5c544049e.png. */
      image: "./art-room/scene.webp",
      width: 1448, height: 1086, fit: true,
      objects: [
        { app: "little-color-garden", badgeAt: [22.0, 34.0],   /* 2026-12-12: right edge pulled back to the easel so the paint cart can be Art Studio */
          points: [[0.0,8.0],[31.5,8.0],[32.0,14.0],[31.0,31.0],[33.5,34.0],[34.0,45.0],[31.0,50.0],[15.0,49.0],[0.0,46.0]] },
        { app: "art-studio", badgeAt: [38.5, 17.0],   /* 2026-12-12: the paint cart with the palette beside the easel */
          points: [[32.5,14.0],[42.5,14.0],[43.5,24.0],[43.5,39.0],[34.5,39.0],[34.5,33.5],[31.8,30.5]] },
        { app: "color-lab", badgeAt: [78.0, 35.0],
          points: [[60.0,22.0],[89.0,22.0],[100.0,27.0],[100.0,50.5],[94.0,52.5],[72.0,51.5],[58.0,45.0]] },
        { app: "nail-salon", badgeAt: [55.0, 70.0],
          points: [[21.0,58.0],[39.0,53.0],[68.0,53.0],[82.0,58.0],[91.0,77.0],[88.0,94.0],[72.0,100.0],[31.0,100.0],[13.0,91.0],[14.0,72.0]] },
        { app: "princess-dress-up", badgeAt: [75.0, 10.5],
          points: [[71.5,4.0],[79.0,4.0],[79.0,16.5],[71.5,16.5]] },
        { app: "jewel-studio", badgeAt: [88.0, 11.5],
          points: [[80.5,0.0],[100.0,0.0],[100.0,21.5],[93.0,22.0],[80.5,21.5]] }
      ],
      unmatched: ["potted plants"]
    },
    books: {
      /* Reuse the Word Book's owner-approved night room as a category plate rather than
         linking into that separately published app. The hub therefore keeps its own back
         control and Room | Cards preference while preserving the six original landmarks. */
      image: "./words-books-room/scene.webp",
      width: 1448, height: 1086, fit: true,
      objects: [
        { app: "word-book", badgeAt: [18.3, 45.1],
          points: [[1.9,11.5],[34.4,11.5],[34.4,47.4],[1.9,47.4]] },
        { app: "magic-spelling", badgeAt: [51.2, 40.2],
          points: [[37.6,14.3],[64.9,14.3],[64.9,41.6],[37.6,41.6]] },
        { app: "writing-book", badgeAt: [82.2, 43.8],
          points: [[68.0,9.7],[100.0,9.7],[100.0,46.0],[68.0,46.0]] },
        { app: "spelling-exam", badgeAt: [16.4, 91.0],
          points: [[2.1,48.3],[30.7,48.3],[30.7,93.0],[2.1,93.0]] },
        { app: "grammar-game", badgeAt: [52.6, 86.0],
          points: [[34.2,59.4],[71.1,59.4],[71.1,85.6],[34.2,85.6]] },
        { app: "animal-book", badgeAt: [50.0, 52.0],
          points: [[42.0,44.7],[55.5,44.7],[58.5,46.0],[61.0,50.0],[61.8,55.5],[63.0,57.5],[62.0,59.2],[38.5,59.2],[37.5,57.8],[38.0,51.0],[39.5,46.0]] },
        { app: "bookshelf", badgeAt: [85.3, 90.0],
          points: [[71.8,47.0],[100.0,47.0],[100.0,96.7],[71.8,96.7]] }
      ],
      unmatched: []
    },
    maths: {
      /* Magic Math's three-world pop-up book (owner 2026-11-24): space on the left, the unicorn
         castle in the middle, the mermaid palace on the right -- the same painting and the same
         three shapes as the Magic Math hub itself (math-app/js/math-hub.js landscapePoints).
         Lemonade Stand lives at the Shop stall in the main room, not here. */
      image: "./maths-room/scene.webp",
      objects: [
        { id: "space-math", name: "Space Math", desc: "Maths games in space",
          href: "../magic-math/space-math.html", tile: "./assets/space-math.webp",
          tone: ["#3f6fe0", "#284ba5", "#e8efff"], badgeAt: [18.5, 40.0],
          points: [[4,30],[13,35],[23,29],[33,34],[33,84],[23,79],[13,85],[4,80]] },
        { id: "unicorn-math", name: "Unicorn Math", desc: "Maths games in a magical world",
          href: "../magic-math/unicorn-math.html", tile: "./assets/unicorn-math.webp",
          tone: ["#e5559a", "#a93870", "#ffe9f4"], badgeAt: [51.0, 40.0],
          points: [[34,34],[39,29],[49,34],[57,29],[68,34],[68,84],[57,79],[49,85],[39,80],[34,84]] },
        { id: "mermaid-math", name: "Mermaid Math", desc: "Maths games under the sea",
          href: "../magic-math/mermaid-math.html", tile: "./assets/mermaid-math.webp",
          tone: ["#1fa5c4", "#147a91", "#e3f8fc"], badgeAt: [83.0, 40.0],
          points: [[69,34],[77,29],[87,34],[97,31],[97,80],[87,85],[77,79],[69,84]] }
      ]
    },
    homework: {
      image: "./homework-room/scene.webp",
      objects: [
        { app: "october-homework",
          badgeAt: [13.0, 54.0],
          points: [[3.0,44.0],[8.5,40.0],[20.5,41.0],[23.5,48.5],[22.0,70.0],[18.0,73.0],[5.0,70.0],[2.5,63.0]] },
        { app: "read-write",
          badgeAt: [50.0, 57.0],
          points: [[40.0,49.0],[44.0,47.0],[58.5,47.5],[60.0,53.0],[59.0,68.0],[55.0,71.0],[41.0,69.0],[39.5,63.0]] },
        { app: "spelling-stars",   /* the C-A-T letter blocks (2026-12-03) */
          badgeAt: [32.0, 52.0],
          points: [[24.0,57.0],[29.0,49.5],[35.0,47.5],[38.8,52.0],[38.8,62.0],[37.0,66.5],[26.0,67.0],[24.0,64.0]] }
      ],
      unmatched: ["checklist clipboard", "book rack"]
    },
    music: {
      /* The owner's "Whimsical Pastel Music Studio" plate, supplied 2026-10-07 (4:3, 1448x1086;
         original kept outside the repo at ~/.local/state/children-games/owner-inputs/music-room-2026-10-07.png).
         Shipped as music-room/scene.webp (WebP, quality 85). `fit: true` = the page keeps the picture's own
         shape (width x height) and shows it whole, with a blurred copy of it filling the sides, so the
         percent polygons below can never drift off the art. `tag` is where the name bubble sits (a point
         on the floor beside the instrument, never over it).
         FUTURE objects carry `active: false`: geometry only, no href. category.js draws nothing for them
         (no link, cursor, focus, glow or label), so switching one on later is data only. */
      image: "./music-room/scene.webp",
      width: 1448, height: 1086, fit: true,
      objects: [
        { id: "classical-music", name: "Classical Music", desc: "Listen and guess",
          href: "../magic-math/classical-music.html", tile: "./assets/classical-music.webp", tone: ["#17a2b8", "#0d7c8e", "#e2f7fa"],
          badgeAt: [22.5, 37.0], tag: [22.8, 51.7],   /* the grand piano, music stand, violin and cello on the curtained stage */
          points: [[2.8, 6.4], [16.6, 5.7], [20.7, 16.1], [30.4, 17.5], [34.5, 13.8], [40.1, 17.0], [42.3, 27.6], [42.3, 44.2], [37.3, 48.8], [26.2, 50.5], [8.3, 46.5], [2.8, 36.8]] },
        { id: "toy-keyboard", name: "Toy Keyboard", desc: "Play and make music",
          href: "../toy-keyboard/", tile: "./assets/toy-keyboard.webp", tone: ["#8b6bd9", "#6046aa", "#f0ebff"],
          tag: [78.7, 50.5],   /* the purple keyboard with its stool, speaker and headphones */
          points: [[61.5, 31.8], [64.9, 27.6], [83.6, 24.9], [88.4, 24.1], [92.9, 24.1], [96.1, 29.0], [96.3, 43.3], [92.5, 45.3], [82.9, 45.6], [69.1, 47.4], [61.5, 40.5]] },
        { id: "music-book", name: "Music Book", desc: "Explore songs",
          href: "../music-book/", tile: "./assets/music-book.webp", cutout: true, tone: ["#e280a6", "#b35279", "#fff0f6"],
          tag: [27.6, 86.6],   /* the giant open song book and the cushions round it */
          points: [[0.0, 67.7], [7.6, 63.5], [11.4, 54.8], [21.4, 53.9], [26.2, 58.0], [35.9, 58.9], [41.4, 63.5], [47.7, 68.1], [48.3, 76.4], [44.2, 81.0], [41.4, 79.2], [29.0, 82.4], [15.9, 83.3], [7.6, 83.3], [0.7, 83.3]] },
        { id: "toy-guitar", name: "Toy Guitar", desc: "Strum, pick and drum",
          href: "../toy-guitar/", tile: "./assets/toy-guitar.webp", tone: ["#e08a00", "#a85f00", "#fff1d6"],
          tag: [73.2, 86.6],   /* the red guitar with its stool, amp and pick box */
          points: [[76.0, 58.9], [81.5, 58.9], [86.0, 46.5], [87.4, 46.0], [89.1, 47.9], [89.1, 63.5], [96.3, 64.0], [96.3, 76.4], [99.1, 77.3], [99.1, 85.2], [91.2, 85.2], [88.4, 83.3], [78.0, 83.3], [75.3, 81.0], [68.0, 80.1], [67.7, 68.1], [73.9, 67.2]] },
        /* FUTURE, inert: painted into the room, nothing to open yet. */
        { id: "drums", name: "Drums", active: false, points: [[97.0, 15.7], [100.0, 15.7], [100.0, 30.8], [97.0, 30.8]] },            /* the djembe and drums on the top-right shelf */
        { id: "microphone", name: "Microphone", active: false, points: [[97.0, 50.2], [100.0, 50.2], [100.0, 72.7], [97.0, 72.7]] },   /* the microphone stand at the right edge */
        { id: "record-player", name: "Record Player", active: false, points: [[89.8, 51.6], [96.1, 51.6], [96.1, 62.6], [89.8, 62.6]] }
      ]
    },
    puzzles: {
      image: "./puzzles-room/scene.webp",
      objects: [
        { app: "shadow-matching",
          badgeAt: [75.0, 43.0],
          points: [[65.5,28.7],[82.3,28.8],[85.0,31.5],[84.8,56.5],[82.5,60.5],[64.0,59.0],[61.7,56.0]] },
        { app: "our-maze",
          badgeAt: [42.0, 71.0],
          points: [[1.0,76.0],[5.0,68.0],[14.0,60.0],[28.0,55.0],[45.0,52.5],[62.0,53.5],[73.0,57.0],[77.0,63.0],[76.0,71.0],[76.3,78.0],[73.0,85.0],[61.0,90.5],[46.0,94.0],[31.0,92.5],[20.0,88.0],[11.0,86.0],[5.0,82.0]] },
        { app: "petal-kingdom",
          badgeAt: [33.0, 26.0],
          points: [[31.5,14.5],[34.5,15.5],[36.5,18.5],[38.0,20.5],[39.8,23.5],[39.6,28.5],[38.0,30.5],[39.3,31.5],[39.7,34.0],[38.0,35.2],[28.2,35.2],[26.3,33.0],[26.5,28.0],[28.0,24.0],[28.0,20.0],[29.5,18.0]] },
        { app: "memory-echo",
          badgeAt: [46.5, 24.0],
          points: [[44.5,14.5],[48.5,15.0],[51.5,19.0],[52.0,24.0],[51.0,29.0],[50.8,30.8],[52.6,31.5],[52.5,33.5],[51.5,34.5],[41.3,34.5],[40.5,33.0],[40.8,31.5],[42.0,30.7],[41.2,28.0],[40.7,23.0],[41.5,18.0]] },
        { app: "number-lab",
          badgeAt: [58.8, 24.5],
          points: [[55.5,15.4],[61.8,15.4],[63.5,17.0],[63.7,28.7],[62.8,30.0],[64.3,30.0],[64.3,32.0],[62.8,32.4],[62.8,33.9],[61.0,33.9],[60.8,32.5],[56.0,32.5],[55.8,33.9],[54.0,33.9],[54.0,32.4],[53.2,32.0],[53.2,30.0],[54.2,29.7],[54.2,17.5]] },
        { app: "kingdom-chess",
          badgeAt: [87.0, 91.0],
          points: [[78.5,73.0],[99.0,74.0],[99.8,86.0],[96.0,93.5],[75.6,88.5],[75.6,84.0]] },
        /* The snow globe on its stool was painted in for Help Santa, 2026-12-30. */
        { app: "help-santa",
          badgeAt: [46.4, 50.5],
          points: [[46.4,34.7],[48.7,36.0],[50.1,39.7],[50.2,43.6],[49.4,46.5],[49.6,49.6],[50.2,50.3],[50.2,51.9],[49.8,54.2],[43.0,54.2],[42.6,51.9],[42.6,50.3],[43.2,49.6],[43.3,46.5],[42.6,43.6],[42.7,39.7],[44.1,36.0]] }
      ],
      unmatched: ["shape sorter", "dinosaur card", "teddy", "shelves"]
    },
    shop: {
      /* Codex image generation, 2026-12-30; see shop-room/PROVENANCE.md. */
      image: "./shop-room/scene.webp",
      width: 1448, height: 1086, fit: true,
      objects: [
        { app: "lemonade-stand", badgeAt: [25, 58],
          points: [[5, 14], [9, 8], [41, 8], [45.5, 24], [46, 72], [48, 78], [40, 85], [12, 85], [1, 76], [5, 62]] },
        { app: "money-plan", badgeAt: [75.5, 49],
          points: [[56, 36], [74, 30], [82, 20], [92, 20], [99, 40], [99, 78], [88, 86], [63, 86], [51.5, 76], [52, 50]] }
      ],
      unmatched: []
    },
    "science-world": {
      image: "./science-world-room/scene.webp",
      objects: [
        { app: "flags",
          badgeAt: [10.0, 50.0],
          points: [[23.0,34.5],[29.0,35.5],[34.0,40.5],[37.0,48.0],[38.0,57.0],[37.0,65.0],[34.0,71.5],[29.5,75.5],[23.5,76.0],[19.0,72.5],[16.5,71.0],[13.5,73.5],[5.0,73.5],[2.0,70.0],[2.0,59.0],[5.0,56.5],[7.0,60.0],[9.0,56.0],[11.0,60.5],[13.0,56.5],[15.5,61.0],[15.0,51.0],[14.0,45.0],[15.5,39.5],[19.0,36.0]] },
        { app: "periodic-table",
          badgeAt: [91.0, 55.0],
          points: [[79.0,22.0],[100.0,18.5],[100.0,43.0],[97.0,43.5],[95.0,41.0],[93.0,44.0],[92.0,49.5],[79.0,51.0]] }
      ],
      unmatched: ["microscope", "test tubes", "map rug", "bunting", "rocket"]
    }
  },

  apps: [
    { id: "magic-math", landmark: "math", name: "Magic Math", desc: "Pick your world and play",
      href: "../magic-math/", tile: "./assets/magic-math.webp", tone: ["#a855c7", "#7b3a90", "#f8e8fb"] },
    { id: "lemonade-stand", landmark: "shop", name: "Lemonade Stand", desc: "Make drinks and count up to give change",
      href: "../lemonade-stand/", tile: "./assets/lemonade-stand.webp", cutout: true, tone: ["#e0a72d", "#9c6b1e", "#fff3c7"] },
    { id: "money-plan", landmark: "shop", name: "Money Plan", desc: "Plan your money, year by year",
      href: "../money-plan/", tile: "./assets/money-plan.webp", tone: ["#1f7a80", "#14545a", "#e2f4f3"] },
    { id: "toy-box", landmark: "toy-box", name: "Toy Box", desc: "Blocks, beads, marbles and an abacus",
      href: "../toy-room/", tile: "./assets/toy-box.webp", tone: ["#d9852a", "#ab6212", "#fff0dc"] },
    { id: "word-book", landmark: "words", name: "Our Word Book", desc: "Read, spell, write and discover words",
      href: "../word-book/", tile: "./assets/our-word-book.webp", tone: ["#c2557d", "#93325a", "#ffe9f1"] },
    { id: "music", landmark: "music", name: "Music", desc: "Play, listen & explore",
      href: "./music.html", tile: "./assets/music.webp", tone: ["#17a2b8", "#0d7c8e", "#e2f7fa"] },
    { id: "petal-kingdom", landmark: "arcade", name: "Petal Kingdom", desc: "Pop the flowers and save the garden",
      href: "../flower-shooter/", tile: "./assets/petal-kingdom.webp", cutout: true, tone: ["#f0699b", "#c04574", "#ffecf3"] },
    { id: "little-color-garden", landmark: "art", name: "Little Color Garden", desc: "Colour in the pictures",
      href: "../little-color-garden/", tile: "./assets/little-color-garden.webp", tone: ["#34a853", "#217a3a", "#e6f7ea"] },
    { id: "color-lab", landmark: "art", name: "Color Lab", desc: "Mix paint and discover colour names",
      href: "../color-lab/", tile: "./assets/color-lab.webp", cutout: true, tone: ["#9b59c9", "#6f3a96", "#f3e9fb"] },
    { id: "jewel-studio", landmark: "art", name: "Jewel Studio", desc: "Colour and create your own jewels",
      href: "../jewel-studio/", tile: "./assets/jewel-studio.svg", tone: ["#a65d79", "#763e58", "#f9e7ef"] },
    { id: "princess-dress-up", landmark: "art", name: "Princess Dress Up", desc: "Choose a doll and make a beautiful look",
      href: "../princess-dress-up/", tile: "./assets/princess-dress-up.webp", tone: ["#e8679e", "#a94372", "#fde6f1"] },
    { id: "art-studio", landmark: "art", name: "Art Studio", desc: "Paint, animate and make your own videos",
      href: "../art-studio/", tile: "./assets/art-studio.webp", tone: ["#6d4ee8", "#4a32a8", "#f1ecff"] },
    { id: "space", landmark: "space", name: "Space", desc: "A story about the planets, and a game about where they go",
      href: "../space/", tile: "./assets/space.webp", tone: ["#26306e", "#151c46", "#e6eaff"] },
    { id: "animal-book", landmark: "nature", name: "Our Animal Book", desc: "Tap an animal to hear its name",
      href: "../animal-book/", tile: "./assets/animal-book.webp", tone: ["#d97a16", "#a55606", "#fff1de"] },
    /* Live at /reading/ (Reading Tree) but not on the card hub; it joins the book corner. */
    { id: "bookshelf", landmark: "words", name: "Bookshelf", desc: "Picture books to read and listen to",
      href: "../reading/", tile: "./playroom/tiles/bookshelf.webp", cutout: true, tone: ["#5b64c9", "#3b429c", "#eceeff"] },
    { id: "magic-spelling", landmark: "words", name: "Spelling", desc: "Letters and words, grade by grade",
      href: "../magic-math/magic-spelling.html", tile: "./assets/magic-spelling.webp", tone: ["#6967d9", "#4543a4", "#eeedff"] },
    { id: "writing-book", landmark: "words", name: "Writing Book", desc: "Trace letters and practise writing",
      href: "../writing-book/", tile: "./assets/writing-book.webp", tone: ["#d99b32", "#9e691e", "#fff3da"] },
    { id: "spelling-exam", landmark: "words", name: "Spelling Exam", desc: "Listen and spell the word",
      href: "../spelling-exam/", tile: "./assets/spelling-exam.webp", tone: ["#e46f6f", "#a74747", "#ffeded"] },
    { id: "grammar-game", landmark: "words", name: "Grammar Game", desc: "Pick the word that fits the sentence",
      href: "../word-book/grammar-game.html", tile: "./assets/grammar-game.webp", tone: ["#7d8ee8", "#4a5bc0", "#eef0ff"] },
    { id: "shadow-matching", landmark: "arcade", name: "Shadow Matching", desc: "Look at the picture, find its shadow",
      href: "../shadow-matching/", tile: "./assets/shadow-matching.webp", tone: ["#2d5d7c", "#1b3e56", "#e4eff6"] },
    { id: "our-maze", landmark: "arcade", name: "Our Maze", desc: "Walk the maze to the flag",
      href: "../our-maze/", tile: "./assets/our-maze.webp", tone: ["#8a6d46", "#5c462b", "#f9f1e4"] },
    { id: "memory-echo", landmark: "arcade", name: "Memory Echo", desc: "Watch, remember and echo the pattern",
      href: "../memory-echo/", tile: "./assets/memory-echo.webp", tone: ["#29a8df", "#1676a8", "#e8f8ff"] },
    { id: "number-lab", landmark: "arcade", name: "Number Lab", desc: "Match numbers and grow bigger pieces",
      href: "../number-lab/", tile: "./assets/number-lab.webp", tone: ["#2f8bd8", "#1c568f", "#edf7ff"] },
    { id: "kingdom-chess", landmark: "arcade", name: "Kingdom Chess", desc: "Pick two kingdoms and play chess",
      href: "../kingdom-chess/", tile: "./assets/kingdom-chess.webp", tone: ["#7a4a9e", "#4f2c6b", "#f4ecfa"] },
    { id: "help-santa", landmark: "arcade", name: "Help Santa", desc: "Ten jobs in Santa's village, then the sleigh flies",
      href: "../help-santa/", tile: "./assets/help-santa.webp", tone: ["#b3282d", "#7d1a1f", "#fdeceb"] },
    { id: "flags", landmark: "world", name: "Flags", desc: "Explore flags and name the country",
      href: "../flags/", tile: "./assets/flags.webp", tone: ["#c0392b", "#8e2a20", "#fdecea"] },
    { id: "periodic-table", landmark: "science", name: "Periodic Table",
      desc: "Explore every element, then play Find It, Symbol Match and Atomic Number",
      href: "../periodic-table/", tile: "./assets/periodic-table.webp", tone: ["#6a3fa0", "#4a2b73", "#f1e8fa"] },
    { id: "homework", name: "การบ้านปิดเทอม", desc: "Holiday homework: October maths + Read & Write",
      href: "./homework.html", tile: "./assets/october-homework.webp", tone: ["#d9a514", "#a67c06", "#fff6d8"] },
    { id: "nail-salon", landmark: "art", name: "Nail Salon", desc: "Paint, decorate and sparkle your own nails",
      href: "../nail-salon/", tile: "./assets/nail-salon.webp", tone: ["#c8558a", "#9a3a63", "#fce8f1"] },
    /* Room-only entries (cards: false): the two items inside the homework hub, each at the
       landmark where it belongs. The Cards view still shows the one "การบ้านปิดเทอม" card above,
       exactly as before, so these are never drawn there. */
    { id: "october-homework", landmark: "homework", cards: false, name: "การบ้านปิดเทอม ป.2", desc: "October homework: 20 missions, 200 answers",
      href: "../magic-math/october-homework.html", tile: "./assets/october-homework.webp", tone: ["#5a6fd6", "#3a4aa0", "#e8ecff"] },
    { id: "read-write", landmark: "homework", cards: false, name: "การบ้านปิดเทอม Read & Write", desc: "School-break homework: 20 days of reading and writing",
      href: "../read-write/", tile: "./assets/read-write.webp", tone: ["#2f8f9d", "#1d6570", "#e3f5f7"] },
    { id: "spelling-stars", landmark: "homework", cards: false, name: "Spelling Stars", desc: "This term's spelling words, ready for Friday's dictation",
      href: "../spelling-stars/", tile: "./assets/spelling-stars.webp", tone: ["#d04f97", "#a33574", "#fde8f3"] }
  ]
};

/* Shared by the room, the card view and the category pages: where each thing lives. */
window.PLAYROOM.lib = (function (R) {
  function abs(u, base) { try { return new URL(u, base || document.baseURI).href; } catch (e) { return u; } }
  /* An app link or an ./assets/ tile: against `base` (the live site, from the Test Hub copy). */
  function app(u) { return u.indexOf('./playroom/') === 0 ? abs(u) : abs(u, R.base); }
  function appById(id) { return R.apps.filter(function (a) { return a.id === id; })[0]; }
  function areaById(id) { return R.mainAreas.filter(function (a) { return a.id === id; })[0]; }
  /* The apps an area holds, in the one canonical APPS order. Category Cards views use this
     instead of copying the painted room's object list, whose job is only room geometry. */
  function appsInArea(id) {
    var area = areaById(id);
    if (!area) return [];
    return R.apps.filter(function (a) { return area.landmarks.indexOf(a.landmark) >= 0; });
  }
  /* The Cards view: every app except the room-only entries. */
  function cards() { return R.apps.filter(function (a) { return a.cards !== false; }); }
  /* Where a landmark's door goes. null = no destination: it receives the inactive treatment. */
  function door(l) {
    if (!l.active) return null;
    if (l.view === 'cards') return { kind: 'cards', href: '#cards' };
    var area = l.area && areaById(l.area);
    if (!area || area.landmarks.indexOf(l.id) < 0) return null;
    var list = R.apps.filter(function (a) { return area.landmarks.indexOf(a.landmark) >= 0; });
    if (area.href) return { kind: 'page', href: abs(area.href), apps: list, area: area };
    var direct = area.app && appById(area.app);
    if (direct) return { kind: 'app', href: app(direct.href), app: direct, area: area };
    return null;
  }
  return { abs: abs, app: app, appById: appById, areaById: areaById,
    appsInArea: appsInArea, cards: cards, door: door };
})(window.PLAYROOM);

/* The painted category rooms borrow an object's words, link and tile from APPS (`app: "<id>"`),
   keeping only their own shape (`points`) — the one place a name or a link lives. */
(function (R) {
  Object.keys(R.categoryRooms || {}).forEach(function (id) {
    var room = R.categoryRooms[id];
    room.objects = room.objects.map(function (o) {
      var a = o.app && R.lib.appById(o.app);
      if (!a) return o;
      var m = { id: a.id, name: a.name, desc: a.desc, href: a.href, tile: a.tile, tone: a.tone, points: o.points };
      if (o.badgeAt) m.badgeAt = o.badgeAt;
      if (a.cutout) m.cutout = true;
      return m;
    });
  });
})(window.PLAYROOM);
