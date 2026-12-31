/* colours.js: the paint pots. A dip dye colours only the tips, over the present base. */
const c = (name, label, base, light, dark, tip) => ({ name, label, base, light, dark, ...(tip ? { tip } : {}) });
export const COLOURS = [
  c('honey-blonde', 'Honey blonde', '#f3c65f', '#ffe39a', '#d99a36'),
  c('golden', 'Golden', '#f7b52c', '#ffd766', '#d18412'),
  c('chestnut', 'Chestnut', '#8e4a24', '#b96a39', '#653016'),
  c('dark-brown', 'Dark brown', '#54301f', '#7a4a32', '#391e12'),
  c('black', 'Black', '#27222e', '#474052', '#16131b'),
  c('copper', 'Copper red', '#d85a24', '#f58648', '#a93c12'),
  c('rose-pink', 'Rose pink', '#f76fa8', '#ffa3ca', '#d94687'),
  c('lavender', 'Lavender', '#b08af0', '#d2b8ff', '#8a60d2'),
  c('sky-blue', 'Sky blue', '#52b2f2', '#94d6ff', '#2c87cf'),
  c('mint', 'Mint', '#58d6ae', '#9bf2d4', '#2dac86'),
  c('strawberry', 'Strawberry blonde', '#f2a06a', '#ffc79c', '#cf7644'),
  c('silver', 'Silver', '#d3d6e4', '#f4f6ff', '#a7abc2'),
  c('dip-pink', 'Pink tips', '#f3c65f', '#ffe39a', '#d99a36', '#ff5fa8'),
  c('dip-blue', 'Blue tips', '#f3c65f', '#ffe39a', '#d99a36', '#3fa8ff')
];
export const colourByName = n => COLOURS.find(k => k.name === n) || null;
