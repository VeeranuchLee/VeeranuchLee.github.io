(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./state-core.js'), require('./colour-wall.js'));
  } else {
    root.NailCompetitionRules = factory(root.NailSalonState, root.NailColourWall);
  }
}(globalThis, function (salon, wall) {
  'use strict';

  const barePolish = salon.createState().nails[0].polish;
  const wallFamilies = new Map();
  for (const family of wall.buildPalette()) {
    for (const shade of family.rows.flat()) {
      const id = family.id === 'mono' && shade.L >= .84 ? 'white' : family.id;
      wallFamilies.set(shade.hex, id);
    }
  }

  // A few tray shades sit on the border between wall families. Keep their
  // names consistent with the theme cards and use the shelf name for wall picks.
  const trayFamilies = {
    '#f58aaa': 'pink', '#f15b9c': 'pink', '#d8205d': 'pink',
    '#e9685e': 'red', '#ff9c87': 'red', '#ffb35c': 'orange',
    '#ffd267': 'yellow', '#d9a021': 'yellow', '#a67c00': 'yellow', '#b4f0b0': 'green',
    '#45b46a': 'green', '#72d8cd': 'blue', '#65bceb': 'blue',
    '#2a3d8f': 'blue', '#d6c2f5': 'purple', '#a989e9': 'purple',
    '#d2a990': 'nude', '#f3efe9': 'white', '#372d3b': 'mono',
    [barePolish]: 'pink'
  };

  function hueFamily(value) {
    if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) return null;
    const hex = value.toLowerCase();
    const named = trayFamilies[hex] || wallFamilies.get(hex);
    if (named) return named;

    // Saved hex values and prize polishes are also accepted. Use the same
    // colour space as the wall to choose the nearest wall hue.
    const [lightness, a, b] = wall.hexToOklab(hex);
    const chroma = Math.hypot(a, b);
    if (lightness >= .84 && chroma < .035) return 'white';
    if (chroma < .025) return 'mono';
    if (chroma < .09 && a > 0 && b > 0) return 'nude';
    const hue = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    let nearest = { distance: Infinity, id: null };
    for (const family of wall.FAMILIES) {
      if (family.id === 'mono' || family.id === 'nude') continue;
      for (const [centre] of family.rows) {
        const difference = Math.abs(hue - centre);
        const distance = Math.min(difference, 360 - difference);
        if (distance < nearest.distance) nearest = { distance, id: family.id };
      }
    }
    return nearest.id;
  }

  const themes = [
    { id: 'ocean', name: 'Ocean', colours: ['#65bceb', '#2a3d8f', '#72d8cd'],
      stickers: ['v2/fish', 'v2/shell', 'v2/starfish', 'v2/whale'], prize: '#397cbd', emblem: 'v2/shell',
      rival: ['#65bceb', '#2a3d8f', '#72d8cd', '#65bceb'] },
    { id: 'garden', name: 'Garden', colours: ['#45b46a', '#b4f0b0', '#f15b9c'],
      stickers: ['v2/tulip', 'v2/rose', 'v2/sunflower', 'daisy', 'v2/butterfly'], prize: '#72bd83', emblem: 'v2/tulip',
      rival: ['#b4f0b0', '#45b46a', '#f15b9c', '#b4f0b0'] },
    { id: 'sweets', name: 'Sweet shop', colours: ['#f58aaa', '#e9685e', '#ffd267'],
      stickers: ['v2/cupcake', 'v2/ice-cream', 'v2/donut', 'v2/lollipop', 'strawberry'], prize: '#f28fc8', emblem: 'v2/lollipop',
      rival: ['#f58aaa', '#ffd267', '#e9685e', '#f58aaa'] },
    { id: 'night', name: 'Night sky', colours: ['#2a3d8f', '#d6c2f5', '#a989e9'],
      stickers: ['v2/moon', 'star', 'v2/shooting-star', 'v2/planet'], prize: '#6351ac', emblem: 'v2/moon',
      rival: ['#2a3d8f', '#a989e9', '#d6c2f5', '#2a3d8f'] },
    { id: 'birthday', name: 'Birthday', colours: ['#f15b9c', '#d9a021', '#ffd267'],
      stickers: ['bow', 'heart', 'v2/cupcake', 'star'], prize: '#edbb49', emblem: 'v2/cupcake',
      rival: ['#f15b9c', '#ffd267', '#d9a021', '#f15b9c'] },
    { id: 'sunshine', name: 'Sunshine', colours: ['#ffd267', '#d9a021', '#ffb35c'],
      stickers: ['v2/sun', 'v2/sunflower', 'daisy'], prize: '#f7a044', emblem: 'v2/sun',
      rival: ['#ffd267', '#ffb35c', '#d9a021', '#ffd267'] },
    { id: 'animals', name: 'Animal friends', colours: ['#f15b9c', '#45b46a', '#d6c2f5'],
      stickers: ['kitten', 'v2/bunny', 'v2/puppy', 'v2/panda', 'v2/fox', 'v2/bear'], prize: '#c99eed', emblem: 'paw',
      rival: ['#d6c2f5', '#f15b9c', '#45b46a', '#d6c2f5'] },
    { id: 'rainbow', name: 'Rainbow', colours: ['#f15b9c', '#ffd267', '#45b46a', '#65bceb'],
      stickers: ['rainbow'], colourCount: 3, prize: '#f268a4', emblem: 'rainbow',
      rival: ['#f15b9c', '#ffd267', '#45b46a', '#65bceb'] },
    { id: 'snow', name: 'Snow sparkle', colours: ['#f3efe9', '#65bceb', '#d6c2f5'],
      stickers: ['v2/cloud'], prize: '#bce3f4', emblem: 'snowflake',
      rival: ['#65bceb', '#d6c2f5', '#f3efe9', '#d6c2f5'] },
    { id: 'fruit', name: 'Picnic fruit', colours: ['#d8205d', '#e9685e', '#45b46a'],
      stickers: ['strawberry', 'cherries'], colourCount: 2, prize: '#f57068', emblem: 'strawberry',
      rival: ['#d8205d', '#45b46a', '#e9685e', '#d8205d'] }
  ];

  function judge(theme, nails) {
    const painted = nails.filter(nail => nail.polish !== barePolish || nail.finish !== 'solid');
    const allowed = new Set(theme.colours.map(hueFamily));
    const used = new Set(nails.filter(nail => nail.polish !== barePolish)
      .map(nail => hueFamily(nail.polish)).filter(family => allowed.has(family)));
    const sticker = nails.some(nail => nail.stickers.some(id => theme.stickers.includes(id)));
    const pearl = nails.some(nail => nail.gems.includes('pearl'));
    const sparkle = nails.some(nail => nail.sparkle === 'glitter' || nail.finish === 'glitter' || nail.finish === 'shimmer');
    const motif = theme.id === 'snow' ? sticker || pearl : sticker ||
      (theme.id === 'rainbow' && nails.some(nail => nail.pattern === 'rainbow'));
    const goals = {
      colour: used.size >= (theme.colourCount || 1),
      sticker: motif && (theme.id !== 'snow' || sparkle),
      hand: painted.length === salon.NAIL_COUNT
    };
    return { goals, motif, sparkle, count: Object.values(goals).filter(Boolean).length };
  }

  function rivalDesign(theme) {
    const design = salon.createState();
    // Pip keeps the fifth nail bare on every visit, leaving the whole-hand
    // star open even when the colour and decoration are complete.
    theme.rival.forEach((polish, index) => {
      design.nails[index].polish = polish;
    });
    design.nails[2].stickers.push(theme.stickers[0]);
    if (theme.id === 'snow') design.nails[1].sparkle = 'glitter';
    return design;
  }

  function compare(child, rival) {
    if (child.count === rival.count) return 'tie';
    return child.count > rival.count ? 'ahead' : 'encourage';
  }

  function rewardsFor(storage, key = 'ns_competition_v1') {
    const earned = new Set();
    function has(id, kind) {
      const entry = key + ':' + id + ':' + kind;
      try {
        if (storage?.getItem(entry) === '1') earned.add(entry);
      } catch (_) { /* Rewards still work for this visit. */ }
      return earned.has(entry);
    }
    function add(id, kind) {
      if (has(id, kind)) return false;
      const entry = key + ':' + id + ':' + kind;
      earned.add(entry);
      try { storage?.setItem(entry, '1'); } catch (_) { /* Keep the in-memory reward. */ }
      return true;
    }
    function award(id, child, rival) {
      const trophy = compare(child, rival) !== 'encourage';
      if (!trophy) return { trophy, polish: false, pearl: add(id, 'pearl') };
      add(id, 'trophy');
      return { trophy, polish: child.count === 3 && add(id, 'polish'), pearl: false };
    }
    return { has, award };
  }

  return { themes, hueFamily, judge, rivalDesign, compare, rewardsFor };
}));
