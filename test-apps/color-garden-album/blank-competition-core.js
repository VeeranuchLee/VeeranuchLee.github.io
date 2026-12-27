"use strict";

// The Art Show -- pure rules and data (owner brief, 2026-12-28: "Add an art
// competition mode to Blank Page, similar to the nail artist opponent feature
// already in the Nail Salon app ... Keep ordinary free-form Blank Page
// creation available alongside the competition mode"). This file is the Blank
// Page twin of the Nail Salon's competition-core.js: no DOM, no storage side
// effects, no randomness at call time. The UI half is blank-competition.js.
//
// A "page" as the judge reads it (blank-page.js produces it):
//   { stickers: [{ kind, theme?, value, ... }], paper: "white",
//     stats: { colours: [hex...], magic: [brushId...], shapes: number },
//     coverage: 0..1 }
// Every goal kind names the exact variable it is computed from:
//   colours -> page.stats.colours  (distinct colour families, familyOf below)
//   sticker -> page.stickers      (a picture sticker from any pack the goal names)
//   fill    -> page.coverage      (share of the page that is inked or stickered)
//   shape   -> page.stats.shapes, or a "shape"-kind sticker on page.stickers
//   paper   -> page.paper         (anything but "white")
//   magic   -> page.stats.magic   (at least one magic brush stroke committed)
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BlankCompetitionRules = factory();
}(globalThis, function () {

  // The app's own 12 colour families, copied shade for shade from COLOR_FAMILIES
  // in app.js; tools/check-blank-competition.mjs re-reads app.js and fails if
  // the two ever drift. Judging counts FAMILIES, not swatches.
  const FAMILY_SHADES = [
    { hue: "red",    values: ["#ffd3cc", "#ff9184", "#f04455", "#a8203e"] },
    { hue: "orange", values: ["#ffe3c2", "#ffb877", "#ff8a35", "#d15f11"] },
    { hue: "peach",  values: ["#ffeade", "#ffd3b3", "#f0a878", "#cf7f4e"] },
    { hue: "yellow", values: ["#fff8c9", "#ffef9e", "#ffd93d", "#eab215"] },
    { hue: "lime",   values: ["#edf9b8", "#d4f28a", "#b0e04f", "#84b62d"] },
    { hue: "green",  values: ["#cff3d3", "#96e19d", "#51c86b", "#239a4d"] },
    { hue: "teal",   values: ["#ccf4ee", "#93e6da", "#31c8c6", "#0f9b93"] },
    { hue: "blue",   values: ["#cfe3ff", "#97bdff", "#3c83ef", "#1f4fc4"] },
    { hue: "purple", values: ["#e7dbff", "#c1a8f7", "#8257df", "#5930a8"] },
    { hue: "pink",   values: ["#ffdcec", "#ffa9d2", "#f46eb3", "#d63d92"] },
    { hue: "brown",  values: ["#efe0cf", "#d9b48f", "#9b623c", "#5c3a24"] },
    { hue: "grey",   values: ["#ffffff", "#d9dce4", "#9a9aa5", "#30313b"] }
  ];
  const SHADE_TABLE = new Map();
  for (const family of FAMILY_SHADES) for (const value of family.values) SHADE_TABLE.set(value, family.hue);

  // A colour's family: an exact palette swatch first (white included), then the nearest swatch
  // by straight RGB distance (the custom "Your colour" hexes and the magic
  // brushes' fixed art colours are not on the palette). Anything that is not a
  // 6-digit hex has no family, and no goal ever counts it.
  function familyOf(value) {
    if (typeof value !== "string") return null;
    const hex = value.toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hex)) return null;
    const exact = SHADE_TABLE.get(hex);
    if (exact) return exact;
    const red = parseInt(hex.slice(1, 3), 16), green = parseInt(hex.slice(3, 5), 16), blue = parseInt(hex.slice(5, 7), 16);
    if (Math.min(red, green, blue) >= 220) return null; // the magic brushes' near-white glints
    let best = null, bestDistance = Infinity;
    for (const family of FAMILY_SHADES) {
      for (const shade of family.values) {
        const distance = (parseInt(shade.slice(1, 3), 16) - red) ** 2
          + (parseInt(shade.slice(3, 5), 16) - green) ** 2
          + (parseInt(shade.slice(5, 7), 16) - blue) ** 2;
        if (distance < bestDistance) { bestDistance = distance; best = family.hue; }
      }
    }
    return best;
  }

  // The magic brushes' own art colours, and whether the brush also paints with
  // the palette's colour -- mirrored from the `colours`/`usesColor` fields on
  // the brushes list in blank-page.js (each field names the hexes that brush's
  // drawing functions actually lay). The check tool loads the kit and fails if
  // these two tables ever drift.
  const MAGIC_BRUSH_COLOURS = {
    rainbow: ["#ff5f87", "#ff9f43", "#ffe04d", "#49cf7d", "#52b7ff", "#9667ed", "#fff7a8", "#7b5bd6"],
    sparkle: ["#ffd23f", "#fffbe0"],
    stars: ["#ff5f87", "#ff9f43", "#ffe04d", "#49cf7d", "#52b7ff", "#9667ed"],
    hearts: ["#ff8fb4", "#f04455", "#ff5f87", "#ffb3c9"],
    bubbles: ["#589eff"],
    glow: [],
    confetti: ["#ff5f87", "#ff9f43", "#ffe04d", "#49cf7d", "#52b7ff", "#9667ed"],
    flowers: ["#ffd23f", "#e8960c"],
    snow: ["#a9d7ff", "#ffffff"]
  };
  const MAGIC_BRUSH_USES_COLOR = { rainbow: false, sparkle: true, stars: false, hearts: false, bubbles: false, glow: true, confetti: false, flowers: true, snow: false };

  const GOAL_KINDS = ["colours", "sticker", "fill", "shape", "paper", "magic"];

  // The show's kind words. The Nail Salon's own outcome lines are kept word
  // for word where they were never about nails; the rest follow its tone.
  // Every line is a kind one, whoever is ahead.
  const LINES = {
    hello: "Let's make a picture for the show.",
    pick: "Which picture shall we make?",
    shelf: "Here's your prize shelf.",
    clap: "Pip claps for you!",
    ahead: "You lit up every picture!",
    tie: "You both did it!",
    trophy: "This one is yours!",
    pearlNew: "A pearl for your shelf!",
    thanks: "Thank you for showing us your picture!",
    soClose: {
      colours: "Try one more colour.",
      sticker: "Try a sticker like the ones on the card.",
      fill: "Fill a little more of the page with colour.",
      shape: "Try adding a shape.",
      paper: "Try a different paper, any one but white.",
      magic: "Try a magic brush."
    }
  };

  function goalMet(goal, page) {
    if (!goal || !page) return false;
    if (goal.kind === "colours") {
      const families = new Set();
      for (const value of (page.stats && page.stats.colours) || []) {
        const hue = familyOf(value);
        if (hue) families.add(hue);
      }
      return families.size >= (goal.count || 1);
    }
    if (goal.kind === "sticker") {
      return (page.stickers || []).some((sticker) => sticker && sticker.kind === "image" && goal.packs.includes(sticker.theme));
    }
    if (goal.kind === "fill") return typeof page.coverage === "number" && page.coverage >= goal.share;
    if (goal.kind === "shape") {
      if (page.stats && page.stats.shapes > 0) return true;
      return (page.stickers || []).some((sticker) => sticker && sticker.kind === "shape");
    }
    if (goal.kind === "paper") return typeof page.paper === "string" && page.paper !== "white";
    if (goal.kind === "magic") return Boolean(page.stats) && Array.isArray(page.stats.magic) && page.stats.magic.length > 0;
    return false;
  }

  function judge(theme, page) {
    const met = theme.goals.map((goal) => goalMet(goal, page));
    const open = met.map((metYet, index) => (metYet ? -1 : index)).filter((index) => index >= 0);
    return { met, count: met.filter(Boolean).length, open };
  }

  function compare(child, rival) {
    if (child.count === rival.count) return "tie";
    return child.count > rival.count ? "ahead" : "encourage";
  }

  // The so-close line names the first goal still open, never a fault.
  function missingLine(theme, result) {
    const index = result && result.open && result.open[0];
    const goal = Number.isInteger(index) && index >= 0 ? theme.goals[index] : null;
    return goal && LINES.soClose[goal.kind] ? LINES.soClose[goal.kind] : LINES.soClose.colours;
  }

  // Prizes follow the Nail Salon's show exactly, minus its nail-only "polish"
  // prize: a picture the judge ranks even with or ahead of Pip's earns the
  // theme's trophy (once); a picture still shy of Pip's earns the theme's
  // pearl (once). One storage entry per theme and kind, and a storage that
  // throws still leaves the rewards working for this visit.
  function rewardsFor(storage, key = "little-color-garden:blank-show-v1") {
    const earned = new Set();
    const entryFor = (id, kind) => key + ":" + id + ":" + kind;
    function has(id, kind) {
      const entry = entryFor(id, kind);
      try {
        if (typeof storage.getItem === "function" && storage.getItem(entry) === "1") earned.add(entry);
      } catch (_) { /* storage said no; this visit's own memory still knows */ }
      return earned.has(entry);
    }
    function add(id, kind) {
      if (has(id, kind)) return false;
      const entry = entryFor(id, kind);
      earned.add(entry);
      try {
        if (typeof storage.setItem === "function") storage.setItem(entry, "1");
      } catch (_) { /* keep this visit's own memory */ }
      return true;
    }
    function award(id, child, rival) {
      const trophy = compare(child, rival) !== "encourage";
      if (!trophy) return { trophy: false, pearl: add(id, "pearl") };
      add(id, "trophy");
      return { trophy: true, pearl: false };
    }
    return { has, award };
  }

  // Six picture ideas (owner brief: "Six themes, each a short picture idea").
  // Every theme carries a name and idea; a painted cover (a Nail Salon theme
  // card), a prize colour and an emblem sticker; three goals, each computed
  // from the live page as documented at the top of this file (a sticker goal
  // takes any sticker of the packs it names; `cards` are only the pictures on
  // the goal tile); and Pip's own picture: his paper and the ONE goal he
  // leaves open. Every goal kind is missed by exactly one theme.
  const themes = [
    {
      id: "butterfly-garden",
      name: "A garden for a butterfly",
      idea: "Draw flowers and grass, and invite a winged friend.",
      cover: "theme-garden.webp", prize: "#72bd83", emblem: "bugs/luna-moth",
      goals: [
        { kind: "colours", count: 3, label: "Three different colours" },
        { kind: "sticker", label: "A little garden friend", packs: ["bugs", "animals"], cards: ["bugs/luna-moth", "bugs/grasshopper", "animals/bunny"] },
        { kind: "fill", share: .3, label: "Fill the page with colour" }
      ],
      pip: { paper: "white", miss: "fill" }
    },
    {
      id: "under-the-sea",
      name: "Under the sea",
      idea: "Draw the sea, and everyone who lives there.",
      cover: "theme-ocean.webp", prize: "#397cbd", emblem: "friends/reef-fish",
      goals: [
        { kind: "sticker", label: "A sea friend", packs: ["ocean", "mermaid", "friends"], cards: ["friends/octopus", "friends/dolphin", "ocean/whale"] },
        { kind: "colours", count: 2, label: "Two different colours" },
        { kind: "paper", label: "Choose a paper" }
      ],
      pip: { paper: "white", miss: "paper" }
    },
    {
      id: "rocket-trip",
      name: "A rocket trip",
      idea: "Draw the sky, and a rocket zooming through it.",
      cover: "theme-night.webp", prize: "#6351ac", emblem: "space/rocket",
      goals: [
        { kind: "sticker", label: "A space sticker", packs: ["space"], cards: ["space/rocket", "space/ringed-planet", "space/ufo"] },
        { kind: "magic", label: "A magic brush line" },
        { kind: "colours", count: 3, label: "Three different colours" }
      ],
      pip: { paper: "white", miss: "colours" }
    },
    {
      id: "castle-hill",
      name: "A magic castle on a hill",
      idea: "Draw a big green hill, and put a castle on it.",
      cover: "theme-rainbow.webp", prize: "#f268a4", emblem: "castle/rainbow-castle",
      goals: [
        { kind: "sticker", label: "A castle or royal sticker", packs: ["castle", "princess", "royal"], cards: ["castle/rainbow-castle", "castle/dragon", "castle/unicorn"] },
        { kind: "fill", share: .3, label: "Fill the page with colour" },
        { kind: "shape", label: "A shape" }
      ],
      pip: { paper: "white", miss: "shape" }
    },
    {
      id: "pet-party",
      name: "A party for the animals",
      idea: "Draw your animal friends at a party.",
      cover: "theme-animals.webp", prize: "#c99eed", emblem: "animals/puppy",
      goals: [
        { kind: "sticker", label: "An animal friend", packs: ["animals", "friends", "ocean", "bugs"], cards: ["animals/cat", "animals/puppy", "animals/bunny"] },
        { kind: "colours", count: 3, label: "Three different colours" },
        { kind: "magic", label: "A magic brush line" }
      ],
      pip: { paper: "pink", miss: "magic" }
    },
    {
      id: "meadow-picnic",
      name: "A picnic in the meadow",
      idea: "Draw a sunny meadow, and something good to eat.",
      cover: "theme-fruit.webp", prize: "#f57068", emblem: "fruit/apple",
      goals: [
        { kind: "fill", share: .3, label: "Fill the page with colour" },
        { kind: "colours", count: 2, label: "Two different colours" },
        { kind: "sticker", label: "Something yummy", packs: ["food", "fruit", "veg", "meals", "dishes"], cards: ["food/cupcake", "fruit/apple", "meals/sandwich"] }
      ],
      pip: { paper: "white", miss: "sticker" }
    }
  ];

  // Pip's pictures: one fixed scene per theme, made of this app's own papers,
  // stickers and magic brushes plus simple crayon-box shapes. x and y are
  // fractions of the page; r, w, h, size and scale are fractions of its
  // shorter side (scale 1 is the size a fresh sticker lands at), so nothing
  // stretches when the page is tall or wide. A sticker with `base` stands with
  // its feet on that line; one with `y` flies, swims or hangs there. Near
  // things are large and low, far things small and high.
  const PIP_PLANS = {
    "butterfly-garden": [
      { op: "sun", x: .13, y: .17, r: .07, color: "#ffd93d" },
      { op: "hill", y: .9, bump: .02, color: "#96e19d" },
      { op: "flower", x: .1, base: .96, h: .24, color: "#f46eb3", heart: "#ffd93d" },
      { op: "flower", x: .24, base: .985, h: .32, color: "#8257df", heart: "#ffd93d" },
      { op: "flower", x: .66, base: .95, h: .2, color: "#f04455", heart: "#ffef9e" },
      { op: "flower", x: .92, base: .98, h: .3, color: "#ff8a35", heart: "#ffef9e" },
      { op: "stamp", pack: "bugs", value: "luna-moth", x: .47, y: .4, scale: 1.7, rot: -10 },
      { op: "stamp", pack: "bugs", value: "grasshopper", x: .79, base: .97, scale: .9 }
    ],
    "under-the-sea": [
      { op: "fill", color: "#97bdff" },
      { op: "hill", y: .34, bump: .02, color: "#8fb6fb" },
      { op: "hill", y: .84, bump: .04, color: "#ffef9e" },
      { op: "weed", x: .07, base: .95, h: .46, color: "#239a4d" },
      { op: "weed", x: .12, base: .97, h: .32, color: "#51c86b" },
      { op: "weed", x: .95, base: .95, h: .38, color: "#239a4d" },
      { op: "stamp", pack: "ocean", value: "coral", x: .84, base: .97, scale: 1.35 },
      { op: "stamp", pack: "friends", value: "dolphin", x: .3, y: .27, scale: 1.5, rot: -8 },
      { op: "stamp", pack: "friends", value: "octopus", x: .57, base: .9, scale: 1.7 },
      { op: "stamp", pack: "friends", value: "clownfish", x: .8, y: .34, scale: .95, flip: true },
      { op: "stamp", pack: "friends", value: "starfish", x: .28, base: .97, scale: .8 },
      { op: "magic", brush: "bubbles", from: [.7, .56], to: [.66, .1], color: "#3c83ef" }
    ],
    "rocket-trip": [
      { op: "fill", color: "#24508f" },
      { op: "hill", y: .93, bump: .05, color: "#97bdff" },
      { op: "magic", brush: "sparkle", from: [.52, .95], to: [.52, .6], color: "#ffd93d" },
      { op: "stamp", pack: "space", value: "crescent-moon", x: .13, y: .2, scale: 1 },
      { op: "stamp", pack: "space", value: "ringed-planet", x: .82, y: .73, scale: 1.7 },
      { op: "stamp", pack: "space", value: "smiling-star", x: .36, y: .2, scale: .6 },
      { op: "stamp", pack: "space", value: "smiling-star", x: .62, y: .84, scale: .45, rot: 14 },
      { op: "stamp", pack: "space", value: "ufo", x: .85, y: .2, scale: .9 },
      { op: "stamp", pack: "space", value: "rocket", x: .52, y: .46, scale: 1.9 }
    ],
    "castle-hill": [
      { op: "fill", color: "#cfe3ff" },
      { op: "sun", x: .13, y: .17, r: .07, color: "#ffd93d" },
      { op: "cloud", x: .36, y: .16, r: .05, color: "#ffffff" },
      { op: "cloud", x: .88, y: .3, r: .04, color: "#ffffff" },
      { op: "hill", y: .66, bump: .02, color: "#96e19d" },
      { op: "hill", y: .74, bump: .16, color: "#51c86b" },
      { op: "path", from: [.5, .62], to: [.42, 1], w0: .05, w1: .2, color: "#ffef9e" },
      { op: "stamp", pack: "castle", value: "rainbow-castle", x: .5, base: .67, scale: 2.4 },
      { op: "stamp", pack: "castle", value: "dragon", x: .8, base: .96, scale: 1.3 },
      { op: "flower", x: .1, base: .97, h: .16, color: "#f46eb3", heart: "#ffd93d" },
      { op: "flower", x: .2, base: .99, h: .2, color: "#8257df", heart: "#ffd93d" }
    ],
    "pet-party": [
      { op: "hill", y: .78, bump: 0, color: "#d9b48f" },
      { op: "flags", from: [0, .06], to: [1, .06], drop: .16, colours: ["#f04455", "#ffd93d", "#3c83ef", "#51c86b"] },
      { op: "balloon", x: .09, y: .42, base: .82, r: .075, color: "#f04455" },
      { op: "balloon", x: .17, y: .32, base: .82, r: .075, color: "#3c83ef" },
      { op: "balloon", x: .92, y: .38, base: .82, r: .075, color: "#8257df" },
      { op: "stamp", pack: "animals", value: "owl", x: .37, base: .82, scale: 1 },
      { op: "stamp", pack: "animals", value: "bunny", x: .64, base: .82, scale: 1.15 },
      { op: "stamp", pack: "animals", value: "cat", x: .22, base: .97, scale: 1.55 },
      { op: "stamp", pack: "home", value: "cupcake-stand", x: .5, base: .98, scale: 1.35 },
      { op: "stamp", pack: "animals", value: "puppy", x: .79, base: .97, scale: 1.55 }
    ],
    "meadow-picnic": [
      { op: "fill", color: "#cfe3ff" },
      { op: "sun", x: .87, y: .16, r: .07, color: "#ffd93d" },
      { op: "cloud", x: .55, y: .15, r: .045, color: "#ffffff" },
      { op: "hill", y: .5, bump: .07, color: "#96e19d" },
      { op: "hill", y: .6, bump: .03, color: "#7fd68b" },
      { op: "stamp", pack: "vehicles", value: "hot-air-balloon", x: .2, y: .22, scale: 1 },
      { op: "blanket", x: .5, y0: .68, y1: .95, w0: .72, w1: 1, colours: ["#ff9184", "#ffffff"] },
      { op: "stamp", pack: "animals", value: "bunny", x: .5, base: .72, scale: 1.05 },
      { op: "stamp", pack: "home", value: "teapot", x: .43, base: .86, scale: .85 },
      { op: "stamp", pack: "home", value: "teacup-saucer", x: .59, base: .89, scale: .65 },
      { op: "stamp", pack: "animals", value: "panda", x: .15, base: .94, scale: 1.5 },
      { op: "stamp", pack: "animals", value: "puppy", x: .86, base: .94, scale: 1.4 }
    ]
  };

  function pipRecipe(theme) {
    return { id: theme.id, paper: theme.pip.paper, ops: PIP_PLANS[theme.id] || [] };
  }

  // Pip's page as the judge reads it: his ink is counted the way the child's
  // is. Stickers never count as colours, and a magic brush lays its fixed art
  // colours, plus the palette colour where the brush paints with it. How full
  // his page is gets measured on the drawn picture (blank-competition.js).
  function pipPage(recipe) {
    const stats = { colours: [], magic: [], shapes: 0 };
    const stickers = [];
    for (const op of recipe.ops) {
      if (op.op === "stamp") stickers.push({ kind: "image", theme: op.pack, value: op.value });
      else if (op.op === "magic") {
        stats.magic.push(op.brush);
        stats.colours.push(...(MAGIC_BRUSH_COLOURS[op.brush] || []));
        if (MAGIC_BRUSH_USES_COLOR[op.brush]) stats.colours.push(op.color);
      } else stats.colours.push(...[op.color, op.heart, ...(op.colours || [])].filter(Boolean));
    }
    return { stickers, paper: recipe.paper, stats };
  }

  return {
    themes, GOAL_KINDS, FAMILY_SHADES, familyOf,
    MAGIC_BRUSH_COLOURS, MAGIC_BRUSH_USES_COLOR,
    LINES, goalMet, judge, compare, missingLine,
    pipRecipe, pipPage, rewardsFor
  };
}));
