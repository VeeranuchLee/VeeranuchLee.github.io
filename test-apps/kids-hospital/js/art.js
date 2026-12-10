/** Inline drawings for Puddle Lane Hospital. No image files. */

export const RING_C = 94.25;

function svg(body, view, extra) {
  return `<svg viewBox="${view || "0 0 120 120"}" aria-hidden="true"${extra || ""}>${body}</svg>`;
}

const MEET_FLOOR = ' preserveAspectRatio="xMidYMax meet"';

function ears(animal) {
  const coat = animal.coat;
  const inner = animal.inner;
  const accent = animal.accent;
  switch (animal.species) {
    case "bunny":
      return `<ellipse cx="42" cy="30" rx="10" ry="22" fill="${coat}"/><ellipse cx="78" cy="30" rx="10" ry="22" fill="${coat}"/><ellipse cx="42" cy="32" rx="5" ry="14" fill="${inner}"/><ellipse cx="78" cy="32" rx="5" ry="14" fill="${inner}"/>`;
    case "cat":
      return `<polygon points="34,50 46,16 58,48" fill="${coat}"/><polygon points="86,50 74,16 62,48" fill="${coat}"/><polygon points="38,46 46,24 52,44" fill="${inner}"/><polygon points="82,46 74,24 68,44" fill="${inner}"/>`;
    case "fox":
      return `<polygon points="30,52 46,12 60,50" fill="${coat}"/><polygon points="90,52 74,12 60,50" fill="${coat}"/><polygon points="38,48 46,22 54,46" fill="${inner}"/><polygon points="82,48 74,22 66,46" fill="${inner}"/>`;
    case "mouse":
      return `<circle cx="28" cy="48" r="16" fill="${coat}"/><circle cx="92" cy="48" r="16" fill="${coat}"/><circle cx="28" cy="48" r="9" fill="${inner}"/><circle cx="92" cy="48" r="9" fill="${inner}"/>`;
    case "panda":
      return `<circle cx="34" cy="38" r="13" fill="${accent}"/><circle cx="86" cy="38" r="13" fill="${accent}"/>`;
    case "owl":
      return `<polygon points="36,46 46,16 56,46" fill="${accent}"/><polygon points="84,46 74,16 64,46" fill="${accent}"/>`;
    case "duck":
      return `<ellipse cx="60" cy="34" rx="8" ry="6" fill="${coat}"/>`;
    default:
      return `<circle cx="34" cy="40" r="14" fill="${coat}"/><circle cx="86" cy="40" r="14" fill="${coat}"/><circle cx="34" cy="40" r="7" fill="${inner}"/><circle cx="86" cy="40" r="7" fill="${inner}"/>`;
  }
}

function happyFace(animal) {
  const ink = "#3c3550";
  const blush = `<ellipse cx="38" cy="70" rx="7" ry="4" fill="#ef8aa6" opacity="0.55"/><ellipse cx="82" cy="70" rx="7" ry="4" fill="#ef8aa6" opacity="0.55"/>`;
  const smile = `<path d="M46 76 Q60 92 74 76" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
  if (animal.species === "panda") {
    return `<ellipse cx="46" cy="58" rx="12" ry="10" fill="${animal.accent}"/><ellipse cx="74" cy="58" rx="12" ry="10" fill="${animal.accent}"/><path d="M38 58 Q46 50 54 58" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M66 58 Q74 50 82 58" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><ellipse cx="60" cy="72" rx="5" ry="3.4" fill="${animal.accent}"/>${smile}${blush}`;
  }
  if (animal.species === "duck") {
    return `<path d="M40 58 Q48 50 56 58" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M64 58 Q72 50 80 58" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><ellipse cx="60" cy="74" rx="16" ry="9" fill="${animal.accent}"/><ellipse cx="60" cy="72" rx="10" ry="4" fill="#f6c56a"/>${blush}`;
  }
  if (animal.species === "owl") {
    return `<circle cx="46" cy="60" r="12" fill="${animal.inner}"/><circle cx="74" cy="60" r="12" fill="${animal.inner}"/><path d="M38 60 Q46 52 54 60" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M66 60 Q74 52 82 60" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><polygon points="60,68 54,76 66,76" fill="${animal.accent}"/>${blush}`;
  }
  const eyes = `<path d="M40 58 Q48 50 56 58" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/><path d="M64 58 Q72 50 80 58" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
  return `${eyes}${smile}${blush}`;
}

function face(animal, mood) {
  if (mood === "happy") return happyFace(animal);
  const ink = "#3c3550";
  const accent = animal.accent;
  const inner = animal.inner;
  if (animal.species === "panda") {
    return `<ellipse cx="46" cy="60" rx="11" ry="9" fill="${accent}"/><ellipse cx="74" cy="60" rx="11" ry="9" fill="${accent}"/><circle cx="46" cy="60" r="4" fill="#fff"/><circle cx="74" cy="60" r="4" fill="#fff"/><circle cx="46" cy="60" r="2.2" fill="${ink}"/><circle cx="74" cy="60" r="2.2" fill="${ink}"/><ellipse cx="60" cy="72" rx="5" ry="3.4" fill="${accent}"/><path d="M52 78 Q60 84 68 78" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`;
  }
  if (animal.species === "duck") {
    return `<circle cx="48" cy="58" r="4.2" fill="${ink}"/><circle cx="70" cy="58" r="4.2" fill="${ink}"/><circle cx="49.2" cy="56.8" r="1.4" fill="#fff"/><circle cx="71.2" cy="56.8" r="1.4" fill="#fff"/><ellipse cx="60" cy="72" rx="16" ry="9" fill="${accent}"/><ellipse cx="60" cy="70" rx="10" ry="4" fill="#f6c56a"/>`;
  }
  if (animal.species === "owl") {
    return `<circle cx="46" cy="60" r="12" fill="${inner}"/><circle cx="74" cy="60" r="12" fill="${inner}"/><circle cx="46" cy="60" r="5" fill="${accent}"/><circle cx="74" cy="60" r="5" fill="${accent}"/><circle cx="47.2" cy="58.6" r="1.6" fill="#fff"/><circle cx="75.2" cy="58.6" r="1.6" fill="#fff"/><polygon points="60,68 54,76 66,76" fill="${accent}"/>`;
  }
  if (animal.species === "fox") {
    return `<ellipse cx="60" cy="74" rx="16" ry="12" fill="${inner}"/><circle cx="48" cy="58" r="4" fill="${ink}"/><circle cx="72" cy="58" r="4" fill="${ink}"/><circle cx="49.3" cy="56.7" r="1.4" fill="#fff"/><circle cx="73.3" cy="56.7" r="1.4" fill="#fff"/><ellipse cx="40" cy="68" rx="6" ry="3.2" fill="${accent}" opacity="0.35"/><ellipse cx="80" cy="68" rx="6" ry="3.2" fill="${accent}" opacity="0.35"/><path d="M52 78 Q60 84 68 78" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>`;
  }
  const whiskers = animal.species === "cat" || animal.species === "mouse"
    ? `<path d="M28 70 H42 M28 76 H42 M78 70 H92 M78 76 H92" stroke="${ink}" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>`
    : "";
  return `<circle cx="48" cy="58" r="4.2" fill="${ink}"/><circle cx="72" cy="58" r="4.2" fill="${ink}"/><circle cx="49.4" cy="56.6" r="1.4" fill="#fff"/><circle cx="73.4" cy="56.6" r="1.4" fill="#fff"/><ellipse cx="40" cy="68" rx="6" ry="3.4" fill="${accent}" opacity="0.4"/><ellipse cx="80" cy="68" rx="6" ry="3.4" fill="${accent}" opacity="0.4"/><path d="M50 74 Q60 82 70 74" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>${whiskers}`;
}

function animalInner(animal, mood) {
  const coat = animal.coat;
  const inner = animal.inner;
  return `${ears(animal)}<ellipse cx="60" cy="96" rx="30" ry="18" fill="${coat}"/><circle cx="60" cy="62" r="34" fill="${coat}"/><ellipse cx="60" cy="78" rx="16" ry="12" fill="${inner}" opacity="0.85"/>${face(animal, mood)}`;
}

export function animalSvg(animal, mood) {
  return svg(animalInner(animal, mood));
}

const BUNNY = { species: "bunny", coat: "#f3b6c8", inner: "#fff5f8", accent: "#e58aa6" };
const BEAR = { species: "bear", coat: "#e0a56a", inner: "#fbe6cf", accent: "#c4844a" };
const CAT = { species: "cat", coat: "#f0a05a", inner: "#ffe3c4", accent: "#d4783a" };
const DUCK = { species: "duck", coat: "#f6d15a", inner: "#fff4c4", accent: "#e0892d" };
const FOX = { species: "fox", coat: "#e8843c", inner: "#ffe7d2", accent: "#c85a28" };

export function heartSvg() {
  return svg(
    `<path d="M20 32 C18 22 6 20 6 32 C6 44 20 54 20 54 C20 54 34 44 34 32 C34 20 22 22 20 32 Z" fill="#ef6f62"/>`,
    "0 0 40 58"
  );
}

export function coinSvg() {
  return svg(
    `<circle cx="20" cy="20" r="16" fill="#f2c14d" stroke="#c4891a" stroke-width="3"/><circle cx="20" cy="20" r="8" fill="none" stroke="#c4891a" stroke-width="2"/>`,
    "0 0 40 40"
  );
}

export function starSvg() {
  return svg(
    `<polygon points="12,2 14.8,8.6 22,9.2 16.6,13.8 18.2,21 12,17.2 5.8,21 7.4,13.8 2,9.2 9.2,8.6" fill="#f2c14d" stroke="#c4891a" stroke-width="1"/>`,
    "0 0 24 24"
  );
}

export function chairSvg(tint) {
  const seat = tint || "#f0c9a0";
  return svg(
    `<rect x="28" y="10" width="24" height="40" rx="8" fill="#e7c4a4"/><rect x="14" y="40" width="52" height="16" rx="7" fill="${seat}"/><rect x="18" y="54" width="10" height="18" rx="4" fill="#c4926a"/><rect x="52" y="54" width="10" height="18" rx="4" fill="#c4926a"/><ellipse cx="40" cy="46" rx="16" ry="5" fill="#fff" opacity="0.35"/>`,
    "0 0 80 80"
  );
}

export function bedSvg() {
  return svg(
    `<rect x="8" y="18" width="14" height="36" rx="4" fill="#d7c4ae"/><rect x="18" y="28" width="50" height="24" rx="8" fill="#fff6ea" stroke="#e2c7aa" stroke-width="2"/><rect x="20" y="32" width="16" height="12" rx="4" fill="#f3d2dc"/>`,
    "0 0 80 72"
  );
}

export function ringSvg(start, ready) {
  return `<svg class="ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="#eadfce" stroke-width="4"></circle><circle class="ring-value" cx="18" cy="18" r="15" fill="none" stroke="#2f8f6b" stroke-width="4" stroke-linecap="round" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}" data-start="${start}" data-ready="${ready}" transform="rotate(-90 18 18)"></circle></svg>`;
}

export function plantSvg() {
  return svg(
    `<ellipse cx="20" cy="34" rx="10" ry="4" fill="#c4891a"/><rect x="18" y="18" width="4" height="16" rx="2" fill="#3e8f6e"/><circle cx="12" cy="18" r="6" fill="#7dcaa8"/><circle cx="28" cy="16" r="6" fill="#3e8f6e"/><circle cx="20" cy="12" r="5" fill="#b7e6cf"/>`,
    "0 0 40 40"
  );
}

export function paintingSvg() {
  return svg(
    `<rect x="4" y="6" width="32" height="26" rx="3" fill="#c4891a"/><rect x="8" y="10" width="24" height="18" fill="#d7ecff"/><circle cx="16" cy="16" r="3" fill="#f2c14d"/><path d="M8 28 L16 18 L22 24 L28 16 L32 28 Z" fill="#7dcaa8"/>`,
    "0 0 40 40"
  );
}

export function fishSvg() {
  return svg(
    `<rect x="4" y="6" width="32" height="26" rx="4" fill="#d7ecff" stroke="#8fb7d6" stroke-width="2"/><rect x="6" y="18" width="28" height="12" fill="#b9dff2"/><ellipse cx="16" cy="20" rx="5" ry="3" fill="#ef7d6e"/><polygon points="11,20 6,16 6,24" fill="#ef7d6e"/><circle cx="18" cy="19" r="0.8" fill="#3c3550"/>`,
    "0 0 40 40"
  );
}

export function nurseSvg() {
  return svg(
    `${ears(BUNNY)}<ellipse cx="60" cy="100" rx="28" ry="16" fill="#d9f3ea"/><circle cx="60" cy="64" r="32" fill="${BUNNY.coat}"/><path d="M40 42 H80 Q86 42 82 54 H38 Q34 42 40 42 Z" fill="#fff" stroke="#e7d3c4" stroke-width="2"/><path d="M32 112 Q32 84 60 84 Q88 84 88 112 Z" fill="#fffdf9"/><path d="M46 112 Q46 92 60 92 Q74 92 74 112 Z" fill="#d9f3ea"/><path d="M60 98 C60 93 54 93 54 99 C54 104 60 109 60 109 C60 109 66 104 66 99 C66 93 60 93 60 98 Z" fill="#ef6f62"/>${happyFace(BUNNY)}`,
    "0 0 120 120"
  );
}

function limb(kind) {
  if (kind === "leg") {
    return `<rect x="28" y="8" width="24" height="64" rx="12" fill="#f3c7a2"/>`;
  }
  if (kind === "hand") {
    return `<circle cx="40" cy="28" r="16" fill="#f3c7a2"/><rect x="34" y="28" width="12" height="28" rx="6" fill="#f3c7a2"/>`;
  }
  return `<rect x="18" y="22" width="64" height="22" rx="11" fill="#f3c7a2"/>`;
}

export function problemSvg(picture) {
  const skin = limb(picture === "leg" || picture === "knee" ? "leg" : picture === "hand" ? "hand" : "arm");
  let mark = "";
  if (picture === "knee" || picture === "scratch" || picture === "elbow") {
    mark = `<path d="M34 40 H48" stroke="#e7a0b4" stroke-width="3" stroke-linecap="round"/>`;
  } else if (picture === "tooth" || picture === "teeth" || picture === "sweet") {
    return svg(`<path d="M28 18 H52 V40 Q40 62 28 40 Z" fill="#fff" stroke="#d7c4ae" stroke-width="3"/>${picture === "sweet" ? `<circle cx="40" cy="34" r="4" fill="#e07a9a"/>` : ""}`, "0 0 80 80");
  } else if (picture === "blurry" || picture === "letters" || picture === "dusty") {
    return svg(`<ellipse cx="40" cy="40" rx="22" ry="14" fill="#fff" stroke="#3c3550" stroke-width="3"/><circle cx="40" cy="40" r="6" fill="#5b4a78"/>`, "0 0 80 80");
  } else if (picture === "throat" || picture === "checkup" || picture === "tummy" || picture === "ear" || picture === "warm") {
    const icon = picture === "ear"
      ? `<path d="M34 28 Q28 40 36 52 Q44 40 40 28" fill="none" stroke="#e07a9a" stroke-width="4"/>`
      : picture === "tummy"
        ? `<ellipse cx="40" cy="44" rx="16" ry="12" fill="none" stroke="#e07a9a" stroke-width="4"/>`
        : `<circle cx="40" cy="36" r="14" fill="none" stroke="#e07a9a" stroke-width="4"/><path d="M40 28 V44" stroke="#e07a9a" stroke-width="3"/>`;
    return svg(`<circle cx="40" cy="40" r="26" fill="#ffe7c2"/>${icon}`, "0 0 80 80");
  }
  return svg(`<rect width="80" height="80" rx="16" fill="#3c3566"/>${skin}${mark}`, "0 0 80 80");
}

export function bonePieceSvg(part) {
  if (part === "top") {
    return svg(`<circle cx="16" cy="24" r="12" fill="#f4efe4"/><rect x="20" y="16" width="40" height="16" rx="8" fill="#f4efe4"/>`, "0 0 80 48");
  }
  if (part === "end") {
    return svg(`<rect x="12" y="16" width="40" height="16" rx="8" fill="#f4efe4"/><circle cx="58" cy="24" r="12" fill="#f4efe4"/>`, "0 0 80 48");
  }
  return svg(`<rect x="10" y="16" width="60" height="16" rx="8" fill="#f4efe4"/>`, "0 0 80 48");
}

export function toothSvg(spotted) {
  const spot = spotted ? `<circle cx="20" cy="18" r="3" fill="#c4891a"/>` : `<path d="M14 12 H18" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`;
  return svg(`<path d="M8 6 H32 V22 Q20 38 8 22 Z" fill="#fffaf4" stroke="#e2c7aa" stroke-width="2"/>${spot}`, "0 0 40 40");
}

export function snackSvg(id) {
  if (id === "apple") return svg(`<circle cx="20" cy="22" r="12" fill="#ef6f62"/><rect x="18" y="8" width="3" height="8" fill="#6b8f4e"/><ellipse cx="24" cy="10" rx="5" ry="3" fill="#7dcaa8"/>`, "0 0 40 40");
  if (id === "carrot") return svg(`<polygon points="20,34 10,12 30,12" fill="#f09a3a"/><path d="M16 12 Q20 4 24 12" fill="#3e8f6e"/>`, "0 0 40 40");
  if (id === "milk") return svg(`<rect x="12" y="10" width="16" height="22" rx="3" fill="#fff" stroke="#d7c4ae" stroke-width="2"/><rect x="12" y="10" width="16" height="6" fill="#d7ecff"/>`, "0 0 40 40");
  if (id === "cake") return svg(`<path d="M8 28 L20 10 L32 28 Z" fill="#f3b6c8"/><rect x="8" y="24" width="24" height="6" fill="#f2c14d"/>`, "0 0 40 40");
  if (id === "candy") return svg(`<ellipse cx="20" cy="20" rx="10" ry="7" fill="#ef7d9a"/><polygon points="8,20 2,14 2,26" fill="#f2c14d"/><polygon points="32,20 38,14 38,26" fill="#f2c14d"/>`, "0 0 40 40");
  return svg(`<rect x="16" y="8" width="12" height="24" rx="4" fill="#7ec8e3" stroke="#3c3550" stroke-width="2"/><circle cx="20" cy="18" r="1.4" fill="#fff"/><circle cx="24" cy="24" r="1.2" fill="#fff"/>`, "0 0 40 40");
}

export function shapeSvg(shape) {
  if (shape === "square") return svg(`<rect x="8" y="8" width="24" height="24" rx="4" fill="#f0a05a"/>`, "0 0 40 40");
  if (shape === "triangle") return svg(`<polygon points="20,6 34,34 6,34" fill="#7dcaa8"/>`, "0 0 40 40");
  return svg(`<circle cx="20" cy="20" r="14" fill="#8fb7e8"/>`, "0 0 40 40");
}

export function plasterSvg(size) {
  const width = size === "large" ? 34 : size === "medium" ? 26 : 18;
  const x = (40 - width) / 2;
  return svg(`<rect x="${x}" y="14" width="${width}" height="12" rx="4" fill="#f7b6c8" stroke="#e07a9a" stroke-width="1.5"/><circle cx="20" cy="20" r="1.4" fill="#fff"/>`, "0 0 40 40");
}

export function cupSvg() {
  return svg(
    `<path d="M8 12 H26 V26 Q17 36 8 26 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="2"/><path d="M26 16 H32 Q38 20 32 26 H26" fill="none" stroke="#e2c7aa" stroke-width="2"/><rect x="10" y="8" width="14" height="5" rx="2" fill="#d7ecff"/>`,
    "0 0 40 40"
  );
}

export function bubbleSvg() {
  return svg(
    `<circle cx="20" cy="20" r="14" fill="#d7ecff" stroke="#8fb7d6" stroke-width="2"/><circle cx="14" cy="15" r="3" fill="#fff" opacity="0.85"/>`,
    "0 0 40 40"
  );
}

export function toySvg(kind) {
  if (kind === "block") {
    return svg(`<rect x="8" y="10" width="24" height="20" rx="4" fill="#f0a05a"/><rect x="14" y="16" width="6" height="6" rx="1" fill="#fff"/>`, "0 0 40 40");
  }
  if (kind === "drum") {
    return svg(`<ellipse cx="20" cy="14" rx="14" ry="6" fill="#ef7d9a"/><path d="M6 14 V26 Q20 34 34 26 V14" fill="#e07a9a"/><ellipse cx="20" cy="26" rx="14" ry="5" fill="#f3b6c8"/>`, "0 0 40 40");
  }
  return svg(`<circle cx="20" cy="20" r="12" fill="#ef6f62"/><path d="M10 18 Q20 12 30 18" fill="none" stroke="#fff" stroke-width="2"/>`, "0 0 40 40");
}

export function doorSvg(roomId) {
  const colors = {
    doctor: "#9ec9f0",
    bandage: "#f3b6c8",
    xray: "#c9b6f0",
    dentist: "#9ed9be",
    eye: "#f3d56a",
  };
  const fill = colors[roomId] || "#f0c9a0";
  return svg(
    `<rect x="10" y="4" width="20" height="32" rx="3" fill="${fill}" stroke="#c4891a" stroke-width="2"/><circle cx="26" cy="20" r="2" fill="#c4891a"/>`,
    "0 0 40 40"
  );
}

export function skinSpotSvg(cut) {
  const mark = cut ? `<path d="M12 20 H28" stroke="#e7a0b4" stroke-width="3" stroke-linecap="round"/>` : "";
  return svg(`<rect width="40" height="40" rx="12" fill="#f3c7a2"/>${mark}`, "0 0 40 40");
}

export function floorSvg() {
  return svg(
    `<rect x="4" y="4" width="14" height="14" rx="3" fill="#9ec9f0"/><rect x="22" y="4" width="14" height="14" rx="3" fill="#f3b6c8"/><rect x="4" y="22" width="14" height="14" rx="3" fill="#ffe8d6"/><rect x="22" y="22" width="14" height="14" rx="3" fill="#c9b6f0"/>`,
    "0 0 40 40"
  );
}

export function drinkSvg(id) {
  const colours = {
    tea: "#d2a15a",
    milk: "#fffdf8",
    cocoa: "#8d5b40",
    latte: "#f3e0c8",
    juice: "#f0a05a",
    water: "#d7ecff",
    mocha: "#6b3e2e",
    soup: "#e07a4a",
  };
  const fill = colours[id] || "#fff";
  return svg(
    `<path d="M8 14 H26 V26 Q17 36 8 26 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="2"/><path d="M10 18 H24 V26 Q17 32 10 26 Z" fill="${fill}"/><path d="M26 18 H32 Q38 22 32 28 H26" fill="none" stroke="#e2c7aa" stroke-width="2"/>`,
    "0 0 40 40"
  );
}

export function visitorSvg(role) {
  const coat = role === "nurse" ? "#9fd8c8" : role === "doctor" ? "#f7f4ef" : "#f0a05a";
  const band = role === "doctor" ? "#8fb7e8" : role === "nurse" ? "#fff" : "#c4844a";
  return svg(
    `<circle cx="20" cy="12" r="7" fill="#f3c7a2"/><path d="M8 36 Q8 20 20 20 Q32 20 32 36 Z" fill="${coat}"/><rect x="16" y="22" width="8" height="3" rx="1" fill="${band}"/><circle cx="17" cy="12" r="1" fill="#3c3550"/><circle cx="23" cy="12" r="1" fill="#3c3550"/>`,
    "0 0 40 40"
  );
}

export function moodSvg(mood) {
  const eyes = mood === "wink"
    ? `<circle cx="46" cy="58" r="4" fill="#3c3550"/><path d="M66 58 Q74 52 82 58" fill="none" stroke="#3c3550" stroke-width="3" stroke-linecap="round"/>`
    : `<circle cx="46" cy="58" r="4.2" fill="#3c3550"/><circle cx="74" cy="58" r="4.2" fill="#3c3550"/>`;
  const mouth = mood === "surprise"
    ? `<circle cx="60" cy="78" r="7" fill="#e07a9a"/>`
    : `<path d="M46 74 Q60 90 74 74" fill="none" stroke="#3c3550" stroke-width="3" stroke-linecap="round"/>`;
  return svg(`<circle cx="60" cy="64" r="40" fill="#f3c7a2"/>${eyes}${mouth}`, "0 0 120 120");
}

export function colourSvg(name) {
  const fills = { coral: "#ef6f62", gold: "#f2c14d", leaf: "#7dcaa8", sky: "#8fb7e8" };
  return svg(`<circle cx="20" cy="20" r="14" fill="${fills[name] || fills.coral}"/>`, "0 0 40 40");
}

export function cardBackSvg() {
  return svg(
    `<rect x="4" y="4" width="32" height="32" rx="6" fill="#9ec9f0"/><circle cx="20" cy="20" r="6" fill="#fff" opacity="0.85"/>`,
    "0 0 40 40"
  );
}

export function sugarSvg() {
  return svg(
    `<rect x="10" y="14" width="20" height="16" rx="3" fill="#fff" stroke="#e2c7aa" stroke-width="2"/><path d="M14 14 V9 H26 V14" fill="none" stroke="#e2c7aa" stroke-width="2"/>`,
    "0 0 40 40"
  );
}

export function arrowSvg(dir) {
  const turns = { n: 0, e: 90, s: 180, w: 270 };
  const angle = turns[dir] || 0;
  return svg(
    `<g transform="rotate(${angle} 12 12)"><path d="M12 19 V6 M12 6 L6 12 M12 6 L18 12" fill="none" stroke="#3c3550" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    "0 0 24 24"
  );
}

function floorBand() {
  return `<rect x="0" y="98" width="200" height="32" fill="rgba(120,80,50,0.1)"/><line x1="0" y1="98" x2="200" y2="98" stroke="rgba(90,60,40,0.28)" stroke-width="3"/>`;
}

function windowPane(x, y) {
  return `<rect x="${x}" y="${y}" width="36" height="28" rx="4" fill="#d7f3ff" stroke="#fff" stroke-width="3"/><ellipse cx="${x + 12}" cy="${y + 12}" rx="6" ry="4" fill="#fff"/>`;
}

export function hospitalSvg() {
  const bunny = windowFace(BUNNY, 156, 168);
  const bear = windowFace(BEAR, 214, 168);
  const cat = windowFace(CAT, 156, 214);
  const duck = windowFace(DUCK, 214, 214);
  return svg(
    `<rect width="480" height="320" fill="#cfefff"/>
     <g class="drift"><ellipse cx="70" cy="46" rx="34" ry="16" fill="#fff"/><ellipse cx="98" cy="40" rx="22" ry="14" fill="#fff"/><ellipse cx="48" cy="48" rx="18" ry="11" fill="#fff"/></g>
     <g class="drift drift-late"><ellipse cx="390" cy="58" rx="36" ry="16" fill="#fff"/><ellipse cx="418" cy="50" rx="20" ry="12" fill="#fff"/><ellipse cx="364" cy="56" rx="16" ry="10" fill="#fff"/></g>
     <circle cx="430" cy="36" r="16" fill="#ffe08a"/>
     <ellipse cx="240" cy="286" rx="220" ry="30" fill="#b7e6cf"/>
     <rect x="86" y="214" width="16" height="52" rx="5" fill="#8d5b40"/><circle cx="78" cy="204" r="26" fill="#7dcaa8"/><circle cx="108" cy="214" r="22" fill="#3e8f6e"/><circle cx="92" cy="188" r="18" fill="#b7e6cf"/>
     <rect x="378" y="210" width="16" height="56" rx="5" fill="#8d5b40"/><circle cx="370" cy="200" r="24" fill="#3e8f6e"/><circle cx="400" cy="208" r="20" fill="#7dcaa8"/><circle cx="386" cy="184" r="16" fill="#b7e6cf"/>
     <rect x="132" y="92" width="216" height="168" rx="28" fill="#fff6ea" stroke="#e2c7aa" stroke-width="4"/>
     <path d="M118 112 Q240 36 362 112 V128 H118 Z" fill="#f3b6c8"/>
     <rect x="228" y="58" width="24" height="28" rx="4" fill="#e7a0b4"/>
     <rect x="160" y="118" width="160" height="46" rx="14" fill="#fffdf9" stroke="#e7c4a4" stroke-width="3"/>
     <path d="M196 132 C194 124 184 122 184 132 C184 142 196 150 196 150 C196 150 208 142 208 132 C208 122 198 124 196 132 Z" fill="#ef6f62"/>
     <rect x="250" y="128" width="42" height="16" rx="5" fill="#f7b6c8" stroke="#e07a9a" stroke-width="2"/><circle cx="264" cy="136" r="2" fill="#fff"/><circle cx="274" cy="136" r="2" fill="#fff"/><circle cx="284" cy="136" r="2" fill="#fff"/>
     ${bunny}${bear}${cat}${duck}
     <path d="M214 188 H266 Q270 188 270 196 V252 H210 V196 Q210 188 214 188 Z" fill="#c4926a"/>
     <path d="M218 196 H262 V248 H218 Z" fill="#e7c4a4"/>
     <circle cx="252" cy="224" r="4" fill="#f2c14d"/>
     <ellipse class="puddle" cx="300" cy="300" rx="74" ry="14" fill="#8ec8ea"/>
     <g opacity="0.45"><rect x="286" y="294" width="28" height="8" rx="2" fill="#fff6ea"/><ellipse cx="294" cy="298" rx="5" ry="2.5" fill="#ef6f62"/></g>`,
    "0 0 480 320"
  );
}

function windowFace(animal, x, y) {
  const id = "plh-win-" + x + "-" + y;
  return `<rect x="${x}" y="${y}" width="42" height="40" rx="6" fill="#fff" stroke="#e2c7aa" stroke-width="2"/>
    <clipPath id="${id}"><rect x="${x + 3}" y="${y + 3}" width="36" height="34" rx="4"/></clipPath>
    <g clip-path="url(#${id})"><rect x="${x}" y="${y}" width="42" height="40" fill="#d7f3ff"/><g transform="translate(${x - 8} ${y - 8}) scale(0.46)">${animalInner(animal)}</g></g>`;
}

export function roomSceneSvg(roomId) {
  const win = windowPane(86, 12);
  if (roomId === "bandage") {
    return svg(`${floorBand()}${win}
      <rect x="12" y="28" width="58" height="78" rx="6" fill="#fffdf9" stroke="#e2c7aa" stroke-width="3"/>
      <path d="M16 52 H66 M16 74 H66" stroke="#e7d3c4" stroke-width="3"/>
      <rect x="22" y="34" width="22" height="12" rx="3" fill="#f7b6c8"/><rect x="40" y="56" width="18" height="12" rx="3" fill="#f3d56a"/><rect x="20" y="80" width="26" height="12" rx="3" fill="#c9b6f0"/>
      <ellipse cx="102" cy="86" rx="16" ry="8" fill="#c4926a"/><rect x="96" y="86" width="12" height="18" rx="3" fill="#a8743a"/>
      <rect x="124" y="64" width="64" height="32" rx="10" fill="#fff" stroke="#e2c7aa" stroke-width="3"/>
      <rect x="128" y="68" width="20" height="14" rx="4" fill="#f3b6c8"/>
      <rect x="118" y="58" width="12" height="42" rx="4" fill="#d7c4ae"/>`, "0 0 200 130", MEET_FLOOR);
  }
  if (roomId === "xray") {
    return svg(`${floorBand()}
      <rect x="16" y="16" width="92" height="70" rx="8" fill="#e7f7ff" stroke="#8fb7d6" stroke-width="3"/>
      <circle cx="40" cy="48" r="12" fill="#f4efe4"/><rect x="48" y="40" width="36" height="16" rx="8" fill="#f4efe4"/><circle cx="88" cy="48" r="12" fill="#f4efe4"/>
      <path d="M150 18 H168 V46 H150" fill="none" stroke="#5b4a78" stroke-width="8" stroke-linecap="round"/>
      <circle cx="150" cy="58" r="14" fill="#5b4a78"/><circle cx="150" cy="58" r="6" fill="#9fd8c8"/>
      <rect x="36" y="78" width="120" height="22" rx="8" fill="#4d4678"/>`, "0 0 200 130", MEET_FLOOR);
  }
  if (roomId === "dentist") {
    return svg(`${floorBand()}
      <rect x="150" y="12" width="40" height="52" rx="4" fill="#c4891a"/><rect x="154" y="16" width="32" height="44" fill="#fff"/>
      <path d="M162 24 H178 V40 Q170 54 162 40 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="2"/>
      <rect x="78" y="16" width="30" height="20" rx="8" fill="#b7e6cf"/>
      <rect x="62" y="32" width="62" height="48" rx="14" fill="#9ed9be"/>
      <rect x="40" y="72" width="110" height="22" rx="10" fill="#7dcaa8"/>
      <rect x="86" y="92" width="16" height="16" rx="4" fill="#5b4a78"/>
      <rect x="64" y="106" width="60" height="8" rx="3" fill="#5b4a78"/>`, "0 0 200 130", MEET_FLOOR);
  }
  if (roomId === "eye") {
    return svg(`${floorBand()}
      <rect x="12" y="12" width="70" height="86" rx="6" fill="#fffdf9" stroke="#e2c7aa" stroke-width="3"/>
      <rect x="20" y="22" width="22" height="6" fill="#5b4a78"/><rect x="20" y="22" width="6" height="26" fill="#5b4a78"/><rect x="20" y="32" width="16" height="6" fill="#5b4a78"/><rect x="20" y="42" width="22" height="6" fill="#5b4a78"/>
      <circle cx="52" cy="34" r="8" fill="#8fb7e8"/><rect x="46" y="52" width="16" height="16" rx="3" fill="#f0a05a"/><polygon points="54,74 46,88 62,88" fill="#7dcaa8"/>
      <circle cx="128" cy="58" r="26" fill="none" stroke="#3c3550" stroke-width="6"/><circle cx="176" cy="58" r="26" fill="none" stroke="#3c3550" stroke-width="6"/>
      <path d="M154 58 H150" stroke="#3c3550" stroke-width="6" stroke-linecap="round"/>
      <path d="M102 48 H112 M192 48 H202" stroke="#3c3550" stroke-width="6" stroke-linecap="round"/>`, "0 0 220 130", MEET_FLOOR);
  }
  return svg(`${floorBand()}${win}
    <rect x="148" y="14" width="26" height="72" rx="4" fill="#fffdf9" stroke="#c4891a" stroke-width="3"/>
    <path d="M154 26 H168 M154 38 H168 M154 50 H164 M154 62 H168" stroke="#8fb7d6" stroke-width="3" stroke-linecap="round"/>
    <circle cx="160" cy="44" r="4" fill="#ef6f62"/>
    <path d="M16 18 V36 Q16 54 34 54 Q52 54 52 36 V18" fill="none" stroke="#5b4a78" stroke-width="5" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="5" fill="#5b4a78"/><circle cx="52" cy="16" r="5" fill="#5b4a78"/>
    <path d="M34 54 V68" stroke="#5b4a78" stroke-width="5" stroke-linecap="round"/>
    <circle cx="34" cy="76" r="10" fill="#9fd8c8" stroke="#3c3550" stroke-width="3"/>
    <rect x="70" y="78" width="58" height="20" rx="5" fill="#c4926a"/><rect x="76" y="70" width="24" height="10" rx="3" fill="#e7c4a4"/>
    <rect x="112" y="62" width="76" height="34" rx="10" fill="#fff" stroke="#e2c7aa" stroke-width="3"/>
    <rect x="118" y="68" width="22" height="16" rx="5" fill="#f3b6c8"/>
    <rect x="106" y="56" width="12" height="44" rx="4" fill="#d7c4ae"/>`, "0 0 200 130", MEET_FLOOR);
}

export function lockedSceneSvg() {
  return svg(`${floorBand()}
    <rect x="28" y="36" width="78" height="40" rx="8" fill="#f3b6c8" opacity="0.85"/>
    <rect x="118" y="28" width="12" height="52" rx="4" fill="#c4926a"/>
    <rect x="108" y="22" width="46" height="16" rx="6" fill="#8fd0c0" stroke="#3e8f6e" stroke-width="2"/>
    <circle cx="154" cy="30" r="7" fill="#8fd0c0" stroke="#3e8f6e" stroke-width="2"/>
    <path d="M96 70 Q104 84 112 70" fill="#f3b6c8" opacity="0.9"/>`, "0 0 200 130", MEET_FLOOR);
}

export function problemBubbleSvg(picture) {
  const bubble = `<path d="M4 4 H58 Q64 4 64 12 V40 Q64 48 56 48 H30 L18 60 L24 48 H12 Q4 48 4 40 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="3"/>`;
  let icon = `<rect x="24" y="14" width="20" height="26" rx="3" fill="#fff" stroke="#c4891a" stroke-width="2"/><path d="M28 22 H40 M28 28 H38" stroke="#8a4f86" stroke-width="2" stroke-linecap="round"/>`;
  if (picture === "tooth" || picture === "teeth" || picture === "sweet") {
    icon = `<path d="M26 16 H40 V32 Q33 44 26 32 Z" fill="#fff" stroke="#d7c4ae" stroke-width="2"/>`;
  } else if (picture === "blurry" || picture === "letters" || picture === "dusty") {
    icon = `<circle cx="26" cy="28" r="9" fill="none" stroke="#3c3550" stroke-width="3"/><circle cx="42" cy="28" r="9" fill="none" stroke="#3c3550" stroke-width="3"/><path d="M35 28 H37" stroke="#3c3550" stroke-width="3"/>`;
  } else if (picture === "knee" || picture === "scratch" || picture === "elbow") {
    icon = `<rect x="18" y="22" width="32" height="14" rx="5" fill="#f7b6c8" stroke="#e07a9a" stroke-width="2"/><circle cx="28" cy="29" r="2" fill="#fff"/><circle cx="36" cy="29" r="2" fill="#fff"/>`;
  } else if (picture === "arm" || picture === "leg" || picture === "hand") {
    icon = `<path d="M20 36 Q32 16 46 30" fill="none" stroke="#f3c7a2" stroke-width="8" stroke-linecap="round"/><path d="M18 30 Q34 22 48 34" fill="none" stroke="#9fd8c8" stroke-width="6" stroke-linecap="round"/>`;
  } else if (picture === "throat" || picture === "warm") {
    icon = `<ellipse cx="26" cy="30" rx="10" ry="7" fill="#fff" stroke="#8fb7d6" stroke-width="2"/><ellipse cx="42" cy="24" rx="8" ry="6" fill="#fff" stroke="#8fb7d6" stroke-width="2"/><ellipse cx="36" cy="34" rx="6" ry="4" fill="#fff" stroke="#8fb7d6" stroke-width="2"/>`;
  }
  return svg(bubble + icon, "0 0 68 66");
}

export function seatedSvg(animal) {
  return svg(
    `<rect x="24" y="34" width="62" height="42" rx="14" fill="#e7c4a4"/><rect x="14" y="66" width="82" height="16" rx="7" fill="#f0c9a0"/><rect x="18" y="80" width="12" height="22" rx="4" fill="#c4926a"/><rect x="78" y="80" width="12" height="22" rx="4" fill="#c4926a"/><g transform="translate(4,-2) scale(0.82)">${animalInner(animal)}</g>`,
    "0 0 110 120"
  );
}

export function patientSvg(animal, pose) {
  const who = `<g transform="translate(14,6) scale(0.78)">${animalInner(animal)}</g>`;
  if (pose === "sit") {
    return svg(
      `<rect x="36" y="62" width="56" height="30" rx="10" fill="#9ed9be"/><rect x="14" y="84" width="100" height="18" rx="8" fill="#7dcaa8"/><rect x="52" y="100" width="14" height="14" rx="3" fill="#5b4a78"/>${who}`,
      "0 0 130 120",
      MEET_FLOOR
    );
  }
  return svg(
    `<rect x="8" y="62" width="132" height="42" rx="14" fill="#fffdf9" stroke="#e2c7aa" stroke-width="3"/><rect x="2" y="52" width="16" height="58" rx="5" fill="#d7c4ae"/><rect x="18" y="68" width="28" height="16" rx="5" fill="#f3d56a"/>${who}<path d="M46 84 H136 V98 Q90 116 46 98 Z" fill="#f3b6c8"/>`,
    "0 0 150 120",
    MEET_FLOOR
  );
}

export function deskSceneSvg(coins) {
  const amount = Number(coins) || 0;
  const n = amount <= 0 ? 0 : Math.min(6, 1 + Math.floor(amount / 8));
  let stack = "";
  for (let i = 0; i < n; i += 1) {
    const y = 78 - i * 8;
    stack += `<ellipse cx="158" cy="${y}" rx="18" ry="7" fill="${i === n - 1 ? "#ffe08a" : "#f2c14d"}" stroke="#c4891a" stroke-width="2"/>`;
  }
  return svg(`${floorBand()}
    <rect x="8" y="80" width="184" height="36" rx="8" fill="#e7c4a4"/>
    <rect x="8" y="70" width="184" height="16" rx="6" fill="#c4926a"/>
    <rect x="28" y="34" width="56" height="40" rx="6" fill="#8d5b40"/>
    <rect x="34" y="40" width="44" height="18" rx="3" fill="#f3e0c8"/>
    <circle cx="70" cy="66" r="4" fill="#f2c14d"/>
    <rect x="40" y="66" width="28" height="8" rx="2" fill="#5c3a2a"/>
    ${stack}`, "0 0 200 130", MEET_FLOOR);
}

export function handSvg() {
  return svg(
    `<ellipse cx="30" cy="58" rx="20" ry="18" fill="#f3c7a2" stroke="#d09a78" stroke-width="3"/><rect x="36" y="48" width="38" height="16" rx="8" fill="#f3c7a2" stroke="#d09a78" stroke-width="3"/><ellipse cx="20" cy="46" rx="8" ry="10" fill="#f3c7a2" stroke="#d09a78" stroke-width="3"/>`,
    "0 0 80 90"
  );
}

export function arrivalSvg() {
  return svg(
    `<rect x="6" y="18" width="40" height="78" rx="6" fill="#c4926a"/><rect x="12" y="26" width="28" height="52" rx="3" fill="#e7c4a4"/><circle cx="34" cy="54" r="3" fill="#f2c14d"/><g transform="translate(34,10) scale(0.52)">${animalInner(BUNNY)}</g>`,
    "0 0 110 100"
  );
}

export function cafeSceneSvg() {
  return svg(
    `<rect width="360" height="200" fill="#fff1df"/>
     <rect x="20" y="24" width="70" height="28" rx="6" fill="#f3b6c8"/><rect x="100" y="24" width="70" height="28" rx="6" fill="#ffe08a"/><rect x="180" y="24" width="70" height="28" rx="6" fill="#b7e6cf"/>
     <rect x="0" y="118" width="360" height="82" fill="#e7c4a4"/><rect x="0" y="108" width="360" height="16" fill="#c4926a"/>
     <rect x="28" y="46" width="58" height="64" rx="8" fill="#8d5b40"/><rect x="36" y="54" width="42" height="26" rx="4" fill="#5c3a2a"/><circle cx="74" cy="96" r="6" fill="#f2c14d"/>
     <path d="M44 40 Q52 22 60 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" class="steam"/>
     <path d="M118 150 H168 V118 Q143 104 118 118 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="3"/>
     <path d="M128 150 H178 V118 Q153 104 128 118 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="3"/>
     <ellipse cx="270" cy="78" rx="36" ry="10" fill="#c4891a"/><rect x="258" y="78" width="24" height="32" fill="#c4891a"/><ellipse cx="270" cy="110" rx="36" ry="10" fill="#a8743a"/>
     <ellipse cx="270" cy="70" rx="28" ry="12" fill="#f3b6c8"/><circle cx="270" cy="64" r="5" fill="#fff"/>
     <path d="M300 150 H340 V124 Q320 112 300 124 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="3"/>`,
    "0 0 360 200",
    ' preserveAspectRatio="xMidYMid slice"'
  );
}

export function playroomSceneSvg() {
  return svg(
    `<rect width="360" height="200" fill="#e7f6ea"/>
     <ellipse cx="180" cy="168" rx="150" ry="28" fill="#f3d56a"/>
     <rect x="36" y="108" width="36" height="36" rx="6" fill="#ef6f62"/><rect x="70" y="90" width="36" height="54" rx="6" fill="#8fb7e8"/><rect x="54" y="78" width="28" height="28" rx="5" fill="#f2c14d"/>
     <circle cx="160" cy="124" r="28" fill="#ef7d9a"/><path d="M140 118 Q160 108 180 118" fill="none" stroke="#fff" stroke-width="3"/>
     <circle cx="230" cy="108" r="22" fill="#c9a36a"/><circle cx="214" cy="96" r="8" fill="#c9a36a"/><circle cx="246" cy="96" r="8" fill="#c9a36a"/><ellipse cx="230" cy="128" rx="26" ry="22" fill="#e0a56a"/><circle cx="222" cy="106" r="2" fill="#3c3550"/><circle cx="238" cy="106" r="2" fill="#3c3550"/>
     <path d="M300 150 L300 70 L346 150 Z" fill="#f0a05a"/><rect x="292" y="70" width="16" height="80" rx="3" fill="#c4926a"/><rect x="292" y="86" width="16" height="6" fill="#e7c4a4"/><rect x="292" y="104" width="16" height="6" fill="#e7c4a4"/>`,
    "0 0 360 200",
    ' preserveAspectRatio="xMidYMid slice"'
  );
}

export function counterSvg() {
  return svg(
    `<rect width="360" height="200" fill="#fff1df"/>
     <rect x="0" y="124" width="360" height="76" fill="#e7c4a4"/><rect x="0" y="112" width="360" height="16" fill="#c4926a"/>
     <rect x="24" y="48" width="52" height="66" rx="8" fill="#8d5b40"/><rect x="32" y="56" width="36" height="24" rx="4" fill="#5c3a2a"/><circle cx="64" cy="100" r="5" fill="#f2c14d"/>
     <ellipse cx="300" cy="86" rx="26" ry="8" fill="#c4891a"/><rect x="292" y="86" width="16" height="28" fill="#c4891a"/><ellipse cx="300" cy="70" rx="20" ry="10" fill="#f3b6c8"/>`,
    "0 0 360 200",
    ' preserveAspectRatio="xMidYMax slice"'
  );
}

export function bigCupSvg() {
  return svg(
    `<path d="M30 36 H112 V96 Q70 132 30 96 Z" fill="#fffdf9" stroke="#e2c7aa" stroke-width="4"/>
     <path d="M112 48 H134 Q160 66 134 90 H112" fill="none" stroke="#e2c7aa" stroke-width="4"/>
     <rect x="40" y="18" width="62" height="20" rx="6" fill="#d7ecff"/>
     <path d="M42 52 H100 V92 Q70 114 42 92 Z" fill="#f3e0c8"/>`,
    "0 0 176 140"
  );
}

export function guestSvg(role) {
  const animal = role === "nurse" ? BUNNY : role === "doctor" ? FOX : BEAR;
  const cloth = role === "doctor" ? "#fffdf9" : role === "nurse" ? "#d9f3ea" : "#f0a05a";
  const cap = role === "nurse" ? `<path d="M40 40 H80 Q86 40 82 52 H38 Q34 40 40 40 Z" fill="#fff" stroke="#e7d3c4" stroke-width="2"/>` : "";
  const band = role === "doctor" ? "#8fb7e8" : "#c4891a";
  return svg(
    `${ears(animal)}<ellipse cx="60" cy="108" rx="34" ry="16" fill="${cloth}"/><circle cx="60" cy="64" r="34" fill="${animal.coat}"/>${cap}<path d="M26 124 Q26 88 60 88 Q94 88 94 124 Z" fill="${cloth}"/><rect x="44" y="96" width="32" height="8" rx="3" fill="${band}"/><path d="M60 108 C60 102 52 102 52 109 C52 116 60 122 60 122 C60 122 68 116 68 109 C68 102 60 102 60 108 Z" fill="#ef6f62"/>${face(animal, "happy")}`,
    "0 0 120 132"
  );
}

export function bannerSvg(kind) {
  if (kind === "quiz") {
    return svg(
      `<path d="M16 10 V28 Q16 48 36 48 Q56 48 56 28 V10" fill="none" stroke="#5b4a78" stroke-width="6" stroke-linecap="round"/><circle cx="16" cy="10" r="6" fill="#5b4a78"/><circle cx="56" cy="10" r="6" fill="#5b4a78"/><path d="M36 48 V62" stroke="#5b4a78" stroke-width="6" stroke-linecap="round"/><circle cx="36" cy="72" r="12" fill="#9fd8c8" stroke="#3c3550" stroke-width="3"/>`,
      "0 0 72 88"
    );
  }
  if (kind === "bone") {
    return svg(
      `<rect x="6" y="10" width="60" height="52" rx="6" fill="#e7f7ff" stroke="#8fb7d6" stroke-width="3"/><circle cx="20" cy="36" r="8" fill="#f4efe4"/><rect x="26" y="30" width="22" height="12" rx="6" fill="#f4efe4"/><circle cx="50" cy="36" r="8" fill="#f4efe4"/>`,
      "0 0 72 72"
    );
  }
  if (kind === "pay") {
    return svg(
      `<ellipse cx="22" cy="40" rx="14" ry="14" fill="#f2c14d" stroke="#c4891a" stroke-width="3"/><ellipse cx="36" cy="32" rx="14" ry="14" fill="#ffe08a" stroke="#c4891a" stroke-width="3"/><ellipse cx="50" cy="24" rx="14" ry="14" fill="#f2c14d" stroke="#c4891a" stroke-width="3"/>`,
      "0 0 68 58"
    );
  }
  if (kind === "teeth") return toothSvg(false);
  if (kind === "eye") {
    return svg(
      `<circle cx="16" cy="20" r="12" fill="none" stroke="#3c3550" stroke-width="4"/><circle cx="44" cy="20" r="12" fill="none" stroke="#3c3550" stroke-width="4"/><path d="M28 20 H32" stroke="#3c3550" stroke-width="4"/>`,
      "0 0 60 40"
    );
  }
  if (kind === "bandage") return plasterSvg("large");
  if (kind === "cafe") return cupSvg();
  if (kind === "play") return toySvg("ball");
  if (kind === "maze") return svg(
    `<rect x="8" y="6" width="24" height="30" rx="3" fill="#f3d56a" stroke="#c4891a" stroke-width="3"/><circle cx="26" cy="22" r="2" fill="#c4891a"/>`,
    "0 0 40 40"
  );
  return starSvg();
}

export function coinJarSvg(level, tint) {
  const fill = tint || "#f2c14d";
  const capped = Math.max(0, Math.min(1, Number(level) || 0));
  const h = Math.round(10 + capped * 40);
  const y = 70 - h;
  return svg(
    `<ellipse cx="30" cy="82" rx="16" ry="4" fill="#e7d3c0"/>
     <path d="M14 28 H46 V66 Q30 80 14 66 Z" fill="#fffdf9" stroke="#c4891a" stroke-width="3"/>
     <path d="M17 ${y} H43 V64 Q30 74 17 64 Z" fill="${fill}"/>
     <rect x="16" y="18" width="28" height="12" rx="3" fill="#e7d3c0" stroke="#c4891a" stroke-width="2"/>
     <ellipse cx="30" cy="18" rx="14" ry="5" fill="#fff6ea" stroke="#c4891a" stroke-width="2"/>`,
    "0 0 60 88"
  );
}

export function sunsetSvg() {
  return svg(
    `<rect width="360" height="80" fill="#ffd7b5"/>
     <circle cx="300" cy="46" r="18" fill="#f2c14d"/>
     <circle cx="56" cy="30" r="14" fill="#fff6ea"/>
     <circle cx="64" cy="26" r="12" fill="#ffd7b5"/>
     <ellipse cx="80" cy="70" rx="70" ry="16" fill="#e7a08a"/>
     <ellipse cx="220" cy="74" rx="90" ry="18" fill="#d9899c"/>
     <ellipse cx="320" cy="78" rx="70" ry="14" fill="#c97b8a"/>`,
    "0 0 360 80",
    ' preserveAspectRatio="xMidYMid slice"'
  );
}
