/* Paint Shelf stages. Colours are exact hex; jars and splats are tinted in code.
   Ramp: plain colours, then light/dark pairs, then a few mix splats. */

export const RED = "#d83a3a";
export const YELLOW = "#ffe14a";
export const BLUE = "#2f6fe0";
export const GREEN = "#2f9d4a";
export const ORANGE = "#ff8c1a";
export const PURPLE = "#8a3cc0";
export const PINK = "#f272a8";
export const BROWN = "#8a5428";
export const SKY = "#3eb4e8";
export const BLACK = "#2a2a2a";
export const WHITE = "#fbfbfb";
export const GREY = "#8d8d8d";

export const LIGHT_BLUE = "#8ed4ff";
export const DARK_BLUE = "#123a86";
export const LIGHT_GREEN = "#8ee08c";
export const DARK_GREEN = "#145c28";
export const LIGHT_RED = "#ff9a9a";
export const DARK_RED = "#9a1820";
export const LIGHT_YELLOW = "#ffe56b";
export const DARK_YELLOW = "#7a5a08";
export const LIGHT_ORANGE = "#ffc07a";
export const DARK_ORANGE = "#c45c08";
export const LIGHT_PURPLE = "#e0b0ff";
export const DARK_PURPLE = "#5c2488";
export const LIGHT_PINK = "#ffb6d4";
export const DARK_PINK = "#a12860";

const NAMED = [
  [RED, "red"],
  [YELLOW, "yellow"],
  [BLUE, "blue"],
  [GREEN, "green"],
  [ORANGE, "orange"],
  [PURPLE, "purple"],
  [PINK, "pink"],
  [BROWN, "brown"],
  [SKY, "sky blue"],
  [BLACK, "black"],
  [WHITE, "white"],
  [GREY, "grey"],
  [LIGHT_BLUE, "light blue"],
  [DARK_BLUE, "dark blue"],
  [LIGHT_GREEN, "light green"],
  [DARK_GREEN, "dark green"],
  [LIGHT_RED, "light red"],
  [DARK_RED, "dark red"],
  [LIGHT_YELLOW, "light yellow"],
  [DARK_YELLOW, "dark yellow"],
  [LIGHT_ORANGE, "light orange"],
  [DARK_ORANGE, "dark orange"],
  [LIGHT_PURPLE, "light purple"],
  [DARK_PURPLE, "dark purple"],
  [LIGHT_PINK, "light pink"],
  [DARK_PINK, "dark pink"],
];

function mix(result, a, b) {
  return { colour: result, mix: [a, b] };
}

export const STAGES = [
  { targets: [RED, YELLOW] },
  { targets: [BLUE, YELLOW] },
  { targets: [RED, YELLOW, BLUE] },

  { targets: [RED, YELLOW, GREEN] },
  { targets: [BLUE, YELLOW, ORANGE] },
  { targets: [RED, YELLOW, BLUE, GREEN] },
  { targets: [RED, BLUE, GREEN, ORANGE] },

  { targets: [RED, YELLOW, BLUE, GREEN, PURPLE] },
  { targets: [RED, YELLOW, BLUE, ORANGE, PINK] },
  { targets: [YELLOW, GREEN, ORANGE, PURPLE, PINK] },
  { targets: [RED, BLUE, GREEN, PURPLE, PINK] },

  { targets: [RED, YELLOW, BLUE, GREEN, ORANGE, PURPLE] },
  { targets: [RED, YELLOW, GREEN, PINK, BROWN, PURPLE] },
  { targets: [BLUE, GREEN, ORANGE, PINK, BROWN, BLACK] },

  {
    targets: [LIGHT_BLUE, DARK_BLUE, LIGHT_GREEN, DARK_GREEN],
    shadePairs: [[LIGHT_BLUE, DARK_BLUE], [LIGHT_GREEN, DARK_GREEN]],
  },
  {
    targets: [LIGHT_RED, DARK_RED, LIGHT_YELLOW, DARK_YELLOW],
    shadePairs: [[LIGHT_RED, DARK_RED], [LIGHT_YELLOW, DARK_YELLOW]],
  },
  {
    targets: [LIGHT_BLUE, DARK_BLUE, LIGHT_ORANGE, DARK_ORANGE, LIGHT_PURPLE, DARK_PURPLE],
    shadePairs: [[LIGHT_BLUE, DARK_BLUE], [LIGHT_ORANGE, DARK_ORANGE], [LIGHT_PURPLE, DARK_PURPLE]],
  },
  {
    targets: [LIGHT_GREEN, DARK_GREEN, LIGHT_PINK, DARK_PINK, LIGHT_YELLOW, DARK_YELLOW],
    shadePairs: [[LIGHT_GREEN, DARK_GREEN], [LIGHT_PINK, DARK_PINK], [LIGHT_YELLOW, DARK_YELLOW]],
  },

  { targets: [mix(ORANGE, RED, YELLOW), BLUE, PURPLE] },
  { targets: [mix(ORANGE, RED, YELLOW), mix(GREEN, BLUE, YELLOW), PINK, BROWN] },
  { targets: [mix(PURPLE, RED, BLUE), mix(PINK, RED, WHITE), YELLOW, SKY] },
  { targets: [mix(ORANGE, RED, YELLOW), mix(GREEN, BLUE, YELLOW), mix(PURPLE, RED, BLUE), PINK] },
  { targets: [mix(LIGHT_BLUE, BLUE, WHITE), mix(GREY, BLACK, WHITE), RED, YELLOW, GREEN] },
  { targets: [mix(ORANGE, RED, YELLOW), mix(PINK, RED, WHITE), mix(GREY, BLACK, WHITE), BLUE, GREEN, BROWN] },
];

export function isHex(value) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/.test(value);
}

export function parseHex(value) {
  if (!isHex(value)) return null;
  const n = parseInt(value.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function colourOf(entry) {
  return typeof entry === "string" ? entry : entry.colour;
}

export function colourName(hex) {
  const key = String(hex || "").toLowerCase();
  for (let i = 0; i < NAMED.length; i += 1) {
    if (NAMED[i][0] === key) return NAMED[i][1];
  }
  return "paint";
}

export function rgbDistance(a, b) {
  const left = parseHex(a);
  const right = parseHex(b);
  if (!left || !right) return 0;
  const dr = left.r - right.r;
  const dg = left.g - right.g;
  const db = left.b - right.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** HSL lightness, 0 to 1. A 30% gap is a difference of 0.30. */
export function lightness(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
}
