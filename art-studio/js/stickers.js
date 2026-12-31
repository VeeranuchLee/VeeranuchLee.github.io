/* Sticker catalogue: the same packs, order and names as Little Color Garden's Blank Page
   (coloring-app/sticker-kit.js `cgStickerPacks`, labels from coloring-app/blank-page.js).
   File: assets/stickers/<pack>-<name>.webp, byte-identical to coloring-app/assets/blank-stamps/.
   Owner, 2026-12-22: Art Studio gets the whole live set (288). Color Garden's letter and
   number tiles are painted in code, not sticker files, and are not part of this list.
   Owner, 2026-12-22, "approve both. put them in art studio pls.": Kings & Queens (28 files,
   after Princess) and Arrows & Boxes (first). Arrows & Boxes are not files: they are the
   drawings in ../blank-shapes.js (byte-identical to Color Garden's), painted in the left
   colour when stamped, as in Color Garden.
   Owner note, 2026-12-27: Sea Friends, the Spelling Exam Prep mermaid and her ten
   buddies (coloring-app/tools/build-friend-stickers.py). */

const FILES = {
  space: ['ringed-planet', 'smiling-star', 'rocket', 'crescent-moon', 'blue-planet', 'comet', 'astronaut-helmet', 'ufo', 'sun', 'constellation', 'satellite', 'telescope', 'galaxy', 'astronaut-boot', 'lunar-rover'],
  princess: ['crown', 'wand', 'glass-slipper', 'gown', 'heart-tiara', 'carriage', 'royal-kitten', 'rose-bouquet', 'gem-heart', 'mirror', 'sceptre', 'pearl-necklace', 'hand-fan', 'royal-pony', 'teacup'],
  royal: ['king-crown', 'royal-robe', 'king-tunic', 'golden-belt', 'royal-boots', 'chain-of-office', 'signet-ring', 'royal-gloves', 'royal-cape', 'queen-crown', 'queen-gown', 'royal-slippers', 'king', 'queen', 'prince', 'little-princess', 'royal-guard', 'jester', 'herald', 'throne', 'royal-orb', 'crown-cushion', 'royal-banner', 'treasure-chest', 'red-carpet', 'royal-feast-table', 'royal-letter', 'royal-dog'],
  mermaid: ['tail', 'seashell', 'pearl-oyster', 'seahorse', 'coral', 'starfish', 'treasure-chest', 'dolphin', 'tropical-fish', 'sea-crown', 'trident', 'hair-comb', 'harp', 'kelp', 'anchor'],
  friends: ['mermaid', 'octopus', 'seahorse', 'reef-fish', 'dolphin', 'sea-turtle', 'crab', 'clownfish', 'starfish', 'pearl-clam', 'penguin'],
  castle: ['rainbow-castle', 'turret', 'magic-door', 'magic-key', 'crystal-ball', 'dragon', 'unicorn', 'potion', 'spell-book', 'crystal', 'wizard-hat', 'cauldron', 'broom', 'shield', 'lantern'],
  animals: ['cat', 'puppy', 'bunny', 'panda', 'fox', 'owl', 'hamster', 'turtle', 'duck', 'koala'],
  bugs: ['grasshopper', 'firefly', 'stag-beetle', 'rhinoceros-beetle', 'cricket', 'luna-moth', 'praying-mantis', 'centipede', 'pill-bug', 'cicada', 'lacewing', 'stick-insect', 'leaf-insect', 'mayfly', 'weevil'],
  ocean: ['fish', 'octopus', 'whale', 'starfish', 'shell', 'crab', 'seahorse', 'dolphin', 'jellyfish', 'coral'],
  food: ['cupcake', 'ice-cream', 'donut', 'strawberry', 'lollipop', 'cookie', 'cake-slice', 'watermelon', 'cherries', 'candy', 'pudding', 'macaron', 'ice-lolly', 'pancake-stack', 'fruit-tart'],
  fruit: ['apple', 'banana', 'orange', 'grapes', 'pear', 'pineapple', 'mango', 'peach', 'lemon', 'kiwi', 'blueberries', 'coconut', 'plum', 'papaya', 'dragon-fruit', 'raspberry', 'blackberry', 'cranberry', 'gooseberry', 'mulberry', 'boysenberry', 'cloudberry', 'goji', 'currants', 'elderberry'],
  veg: ['carrot', 'broccoli', 'tomato', 'corn', 'peas-pod', 'cucumber', 'pumpkin', 'mushroom', 'potato', 'onion', 'bell-pepper', 'aubergine', 'lettuce', 'sweet-potato', 'radish'],
  meals: ['rice-bowl', 'noodle-bowl', 'dumplings', 'sushi', 'fried-egg', 'toast', 'sandwich', 'pizza-slice', 'spaghetti', 'soup-bowl', 'bread-loaf', 'croissant', 'cheese-wedge', 'milk-carton', 'rice-ball'],
  dishes: ['steak-vegetables', 'fried-rice', 'chicken-curry-rice', 'pad-thai', 'ramen', 'burger', 'fish-chips', 'roast-chicken', 'omelette', 'fried-chicken', 'salad-bowl', 'tacos', 'lasagne', 'mac-cheese', 'bibimbap', 'tom-yum-soup', 'green-curry', 'dim-sum-basket', 'pho', 'roast-dinner-plate'],
  vehicles: ['car', 'bus', 'train', 'plane', 'boat', 'bicycle', 'fire-truck', 'tractor', 'hot-air-balloon', 'scooter'],
  home: ['teapot', 'teacup-saucer', 'tea-table', 'sofa', 'armchair', 'pink-princess-castle', 'cupcake-stand', 'lamp', 'cushion', 'bookshelf'],
  beds: ['double-bed', 'king-canopy', 'princess-canopy', 'bunk-bed', 'loft-bed', 'toddler-bed', 'car-bed', 'castle-bed', 'daybed', 'four-poster', 'floor-futon', 'hammock', 'sofa-bed', 'rocket-bed', 'heart-headboard', 'trundle-bed', 'single-bed', 'japanese-futon', 'cloud-bed', 'sleigh-bed'],
  cleaning: ['broom', 'dustpan', 'mop-bucket', 'spray-bottle', 'sponge', 'vacuum-cleaner', 'feather-duster', 'rubber-gloves', 'laundry-basket', 'washing-machine', 'clothes-pegs', 'soap-bottle', 'scrub-brush', 'cleaning-rag', 'trash-bin', 'bug-spray'],
  baby: ['baby-food-jar', 'baby-bottle', 'bib', 'nappy', 'pink-crib', 'pram', 'rattle', 'dummy', 'high-chair', 'baby-bath', 'baby-blanket', 'onesie', 'baby-booties', 'cot-mobile', 'teething-ring', 'spoon-bowl', 'sippy-cup', 'changing-bag', 'stacking-rings', 'baby-monitor'],
  dinosaurs: ['t-rex', 'triceratops', 'stegosaurus', 'brachiosaurus', 'diplodocus', 'ankylosaurus', 'pteranodon', 'parasaurolophus', 'spinosaurus', 'velociraptor', 'egg', 'baby-hatching'],
  effects: ['campfire-flames', 'candle-flame', 'ice-block', 'icicles', 'snowflakes', 'water-splash', 'rain-drops', 'waves', 'bubbles', 'smoke-puff', 'steam-swirl', 'sparkles', 'lightning-bolt', 'rainbow', 'wind-swirl'],
};

// Where a sticker's picture comes from. Arrows & Boxes have no file: the drawing's
// currentColor becomes `colour` inside a data: URL (Color Garden's default purple if none).
export function stickerSrc(item, colour) {
  if (item.kind === 'mine') return item.src;
  if (item.kind === 'shape') {
    const paint = /^#[0-9a-f]{6}$/i.test(colour || '') ? colour : '#60439b';
    const parts = String(item.shape.viewBox).trim().split(/\s+/).map(Number);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + parts[2] + '" height="' + parts[3]
      + '" viewBox="' + item.shape.viewBox + '">' + item.shape.body.replaceAll('currentColor', paint) + '</svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  return new URL('../assets/stickers/' + item.file, import.meta.url).href;
}

function readable(slug) {
  return slug.split('-').map((part) => {
    if (part === 'ufo') return 'UFO';
    return part.charAt(0).toUpperCase() + part.slice(1);
  }).join(' ');
}

export const STICKER_GROUPS = [
  /* Cut from the child's own pictures (js/my-pictures.js); empty until one is chosen. */
  { id: 'mine', label: 'My pictures' },
  { id: 'shapes', label: 'Arrows & Boxes' },
  { id: 'space', label: 'Space' },
  { id: 'princess', label: 'Princess' },
  { id: 'royal', label: 'Kings & Queens' },
  { id: 'mermaid', label: 'Mermaid' },
  { id: 'friends', label: 'Sea Friends' },
  { id: 'castle', label: 'Magic Castle' },
  { id: 'animals', label: 'Animals & Pets' },
  { id: 'bugs', label: 'Bugs' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'food', label: 'Sweets' },
  { id: 'fruit', label: 'Fruit' },
  { id: 'veg', label: 'Vegetables' },
  { id: 'meals', label: 'Meals & Snacks' },
  { id: 'dishes', label: 'Dishes' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'home', label: 'Home & Tea Party' },
  { id: 'beds', label: 'Beds' },
  { id: 'cleaning', label: 'Cleaning' },
  { id: 'baby', label: 'Baby' },
  { id: 'dinosaurs', label: 'Dinosaurs' },
  { id: 'effects', label: 'Magic Effects' },
];

export const STICKERS = [];

/** Her cut-out stickers travel with the drawing, so an animation can be carried on another day. */
export function myStickers() {
  return STICKERS.filter((item) => item.kind === 'mine').slice(0, 8).map(({ id, name, src }) => ({ id, name, src }));
}

export function restoreMyStickers(list) {
  (Array.isArray(list) ? list : []).slice().reverse().forEach((saved) => {
    if (!saved || !/^mine-/.test(saved.id) || !/^data:image\/png;base64,/.test(saved.src || '')) return;
    if (STICKERS.some((item) => item.id === saved.id)) return;
    STICKERS.unshift({ id: saved.id, file: '', group: 'mine', name: String(saved.name || 'My picture'), kind: 'mine', src: saved.src });
  });
}

/** A picture the child cut out joins the first pack, newest first. */
export function addMySticker(src, name) {
  const item = { id: 'mine-' + Date.now().toString(36), file: '', group: 'mine', name: name || 'My picture', kind: 'mine', src };
  STICKERS.unshift(item);
  return item;
}

const SHAPES = (typeof window !== 'undefined' && Array.isArray(window.BLANK_SHAPES)) ? window.BLANK_SHAPES : [];

for (let g = 0; g < STICKER_GROUPS.length; g += 1) {
  const group = STICKER_GROUPS[g].id;
  if (group === 'shapes') {
    for (let i = 0; i < SHAPES.length; i += 1) {
      const shape = SHAPES[i];
      STICKERS.push({ id: 'shapes-' + shape.id, file: '', group, name: shape.label, kind: 'shape', shape });
    }
    continue;
  }
  const names = FILES[group] || [];
  for (let i = 0; i < names.length; i += 1) {
    const id = group + '-' + names[i];
    STICKERS.push({
      id,
      file: id + '.webp',
      group,
      name: readable(names[i]),
    });
  }
}
