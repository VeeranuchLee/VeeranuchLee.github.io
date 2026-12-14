/* Sticker catalogue. Group is the file name before the first dash. */

const FILES = {
  animals: ['bunny', 'cat', 'duck', 'fox', 'hamster', 'koala', 'owl', 'panda', 'puppy', 'turtle'],
  dinosaurs: [
    'ankylosaurus', 'baby-hatching', 'brachiosaurus', 'diplodocus', 'egg', 'parasaurolophus',
    'pteranodon', 'spinosaurus', 'stegosaurus', 't-rex', 'triceratops', 'velociraptor',
  ],
  space: [
    'astronaut-boot', 'astronaut-helmet', 'blue-planet', 'comet', 'constellation', 'crescent-moon',
    'galaxy', 'lunar-rover', 'ringed-planet', 'rocket', 'satellite', 'smiling-star', 'sun',
    'telescope', 'ufo',
  ],
  ocean: ['coral', 'crab', 'dolphin', 'fish', 'jellyfish', 'octopus', 'seahorse', 'shell', 'starfish', 'whale'],
  effects: [
    'bubbles', 'campfire-flames', 'candle-flame', 'ice-block', 'icicles', 'lightning-bolt',
    'rain-drops', 'rainbow', 'smoke-puff', 'snowflakes', 'sparkles', 'steam-swirl',
    'water-splash', 'waves', 'wind-swirl',
  ],
  vehicles: [
    'bicycle', 'boat', 'bus', 'car', 'fire-truck', 'hot-air-balloon', 'plane', 'scooter', 'tractor', 'train',
  ],
};

function readable(slug) {
  return slug.split('-').map((part) => {
    if (part === 'ufo') return 'UFO';
    return part.charAt(0).toUpperCase() + part.slice(1);
  }).join(' ');
}

export const STICKER_GROUPS = [
  { id: 'animals', label: 'Animals' },
  { id: 'dinosaurs', label: 'Dinosaurs' },
  { id: 'space', label: 'Space' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'effects', label: 'Effects' },
  { id: 'vehicles', label: 'Vehicles' },
];

export const STICKERS = [];

for (let g = 0; g < STICKER_GROUPS.length; g += 1) {
  const group = STICKER_GROUPS[g].id;
  const names = FILES[group];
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
