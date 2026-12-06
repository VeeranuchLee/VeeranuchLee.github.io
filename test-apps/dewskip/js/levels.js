/* Rows and columns are 32 px. A route entry is [width, gap after, top row].
   Coordinates for signs, sweets and creatures use the row they stand above. */
(() => {
  "use strict";

  const TILE = 32;
  const WORLDS = [
    ["Meadow", "meadow"],
    ["Sunflower Forest", "sunflower"],
    ["Rose Garden", "rose-garden"],
    ["Lily Pond", "lily-pond"],
  ];

  function makeLevel(spec) {
    const platforms = [];
    const sweets = [];
    let x = 0;
    for (const [width, gap, y] of spec.route) {
      platforms.push({ x, y, width, height: 26 - y, kind: "ground" });
      for (let i = 3; i < width - 1; i += 5) sweets.push({ x: x + i, y, main: true });
      x += width + gap;
    }
    const mainTotal = sweets.length;
    // A pillar is a tall stem from its top row to the floor. It is climbed, not hopped.
    for (const [left, y, width] of spec.pillars || []) {
      platforms.push({ x: left, y, width, height: 26 - y, kind: "stem" });
      for (const sweet of sweets) if (sweet.x >= left && sweet.x < left + width) sweet.y = y;
      for (let i = 0; i < width; i += 2) {
        if (!sweets.some(sweet => sweet.x === left + i && sweet.y === y)) sweets.push({ x: left + i, y, main: false });
      }
    }
    for (const [left, y, width, kind = "branch"] of spec.branches) {
      platforms.push({ x: left, y, width, height: 1, kind });
      for (let i = 0; i < width; i += 2) sweets.push({ x: left + i, y, main: false });
    }
    return {
      ...spec, width: x, height: 26, platforms, sweets, mainTotal,
      gate: Math.ceil(mainTotal * 0.6),
    };
  }

  const LEVELS = [
    makeLevel({
      name: "Daisybank Trail",
      goal: "Run and hop",
      start: [3, 18], exit: [439, 18],
      route: [
        [25, 2, 18], [16, 3, 18], [13, 2, 17], [18, 0, 18],
        [13, 3, 18], [17, 2, 17], [18, 3, 18], [24, 0, 18],
        [17, 3, 17], [14, 3, 18], [21, 2, 18], [16, 4, 17],
        [15, 3, 18], [16, 2, 18], [22, 0, 18],
        [14, 2, 17], [12, 3, 16], [15, 2, 17], [20, 0, 18],
        [12, 3, 18], [11, 3, 17], [12, 2, 18], [14, 3, 17], [23, 0, 18],
      ],
      branches: [[11, 16, 6], [71, 16, 5], [74, 14, 6, "secret"],
        [122, 15, 6], [143, 16, 7], [146, 14, 7, "secret"],
        [196, 15, 5], [234, 16, 5], [238, 14, 7, "secret"],
        [351, 16, 6], [354, 14, 6, "secret"], [397, 15, 6]],
      signs: [[7, 18, "Hold an arrow to run"], [18, 18, "Hold Jump to hop higher"],
        [67, 18, "A peach leaf points to extra sweets"],
        [108, 17, "A flower catches you if you fall"],
        [225, 17, "Hop across the blossom beds"],
        [291, 18, "Hop up the daisy steps"], [358, 18, "Look for a peach leaf behind you"]],
      checkpoints: [[97, 17], [191, 18], [260, 18], [351, 18], [425, 18]],
      pests: [[83, 18, "grubble"], [180, 18, "grubble"], [246, 18, "grubble"],
        [336, 17, "grubble"], [385, 17, "grubble"], [429, 18, "grubble"]],
      boosts: [[77, 14, "tug"], [148, 14, "nectar"]],
    }),
    makeLevel({
      name: "Poppy Patches",
      goal: "Bounce on sleepy pests",
      start: [3, 18], exit: [452, 18],
      route: [
        [25, 3, 18], [18, 3, 17], [17, 3, 18], [15, 4, 18],
        [16, 2, 17], [22, 0, 18], [19, 3, 18], [17, 3, 17],
        [17, 3, 18], [22, 0, 18], [16, 4, 17], [17, 3, 18],
        [15, 3, 18], [19, 3, 17], [20, 0, 18],
        [13, 3, 18], [10, 2, 17], [13, 3, 16], [16, 3, 18],
        [12, 2, 17], [15, 3, 17], [14, 4, 18], [14, 2, 17], [24, 0, 18],
      ],
      branches: [[34, 15, 6], [53, 16, 7], [57, 14, 6, "secret"],
        [105, 16, 6], [137, 16, 7], [141, 14, 6, "secret"],
        [169, 15, 6], [216, 15, 7], [219, 13, 7, "secret"], [269, 15, 6],
        [343, 14, 6], [373, 15, 6], [376, 13, 7, "secret"], [424, 15, 7]],
      signs: [[6, 18, "Land on a shell to bounce"], [33, 17, "Land on a pest to tuck it in"],
        [73, 18, "Hop at the tall stem and hold toward it to climb"],
        [126, 18, "Let go to slide down. Jump to kick away"],
        [242, 18, "Bounce across the poppy patch"],
        [312, 18, "Hop between the shells"], [392, 17, "Leafy tops are safe to stomp"]],
      checkpoints: [[96, 17], [161, 17], [240, 18], [357, 18], [426, 17]],
      pests: [[15, 18, "snail"], [39, 17, "grubble"], [82, 18, "grubble"],
        [91, 17, "snail"], [110, 18, "thorn"], [155, 17, "grubble"],
        [182, 18, "thorn"], [199, 18, "snail"], [247, 18, "snail"],
        [257, 18, "thorn"], [272, 17, "grubble"], [320, 18, "snail"],
        [333, 17, "thorn"], [352, 16, "snail"], [368, 18, "grubble"],
        [392, 17, "thorn"], [412, 18, "snail"], [446, 18, "thorn"]],
      boosts: [[61, 14, "cloak"], [145, 14, "bud"]],
      pillars: [[77, 13, 3], [131, 12, 3]],
    }),
    makeLevel({
      name: "Humm’s Hollow",
      goal: "Zap a seed puff",
      start: [3, 18], exit: [450, 18],
      route: [
        [26, 2, 18], [19, 3, 18], [16, 3, 17], [20, 3, 18],
        [19, 2, 18], [18, 3, 17], [16, 3, 18], [19, 0, 18],
        [18, 3, 17], [18, 3, 18], [19, 4, 18], [16, 3, 17],
        [17, 3, 18], [16, 0, 18],
        [18, 2, 18], [14, 3, 17], [14, 2, 18], [18, 2, 18],
        [12, 2, 16], [17, 3, 17], [12, 2, 18], [23, 0, 18], [40, 0, 18],
      ],
      branches: [[13, 16, 6], [50, 15, 6], [53, 13, 6, "secret"],
        [95, 16, 7], [132, 15, 6], [151, 16, 6], [156, 14, 7, "secret"],
        [194, 16, 6], [220, 16, 6], [241, 15, 5], [246, 13, 6, "secret"], [290, 16, 6],
        [314, 15, 7], [340, 16, 6], [344, 14, 7, "secret"], [385, 15, 6]],
      signs: [[5, 18, "Tap Zap to send a seed puff"], [18, 18, "Try your seed puff on the fluffy seed"],
        [34, 18, "Zap a moth or hop up underneath"],
        [76, 18, "Zap behind the ant’s petal"],
        [306, 18, "A puff reaches across small gaps"],
        [409, 18, "Humm is drumming too fast"],
        [422, 18, "Land on three drum flowers to help Humm rest"]],
      checkpoints: [[95, 18], [178, 17], [279, 18], [369, 16], [423, 18]],
      pests: [[37, 17, "moth"], [77, 18, "ant"], [103, 18, "grubble"],
        [124, 17, "ant"], [144, 18, "thorn"], [164, 17, "moth"],
        [184, 17, "ant"], [201, 18, "snail"], [228, 18, "ant"],
        [239, 15, "moth"], [258, 18, "thorn"],
        [301, 18, "ant"], [335, 18, "ant"], [349, 18, "thorn"],
        [376, 17, "moth"], [395, 17, "snail"], [402, 18, "ant"]],
      targets: [[22, 18]],
      boosts: [[54, 13, "pollen"], [159, 14, "tug"], [248, 13, "cloak"]],
      pillars: [[205, 13, 3]],
      drums: [[429, 18], [437, 18], [445, 18]],
      humm: [433, 18],
    }),
  ];

  const KINDS = { ground: 1, branch: 2, secret: 3, stem: 4 };

  function buildTiles(level) {
    const tiles = new Uint8Array(level.width * level.height);
    for (const { x, y, width, height, kind } of level.platforms) {
      for (let row = y; row < y + height; row++) {
        for (let col = x; col < x + width; col++) {
          tiles[row * level.width + col] = KINDS[kind] || 1;
        }
      }
    }
    return tiles;
  }

  globalThis.Dewskip = { TILE, WORLDS, LEVELS, buildTiles };
})();
