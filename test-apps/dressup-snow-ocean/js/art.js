// The doll compositor (PLAN.md 5.2 and 6.2).
//
// Every picture is a layer {z, src, x, y, w, h} in the 1200 x 1800 rig frame. Layers are
// drawn back to front in data.zOrder. A wand layer may also carry `rotate` (degrees):
// the prop pivots on its handle. A layer with `tint` is repainted by a gradient map;
// with `mask`, only the masked (fabric) pixels are repainted and patterned, so trims and
// gems keep their colours. Source images are decoded only when a layer is first shown,
// and every decoded/canvas bitmap cache is bounded for the 9.7-inch iPad.
import { buildLut, patternInk, hexToRgb } from './colour.js?v=05c56c863-20261223230239';
import { hairShapeOf } from './look.js?v=05c56c863-20261223230239';

const IMAGE_CAP = 14; // ~4.7 MB each decoded: the dressed doll (pinned) plus one tile's sources
const images = new Map();       // LRU: src -> decoded HTMLImageElement
const pendingImages = new Map();
const readyListeners = new Set();
// Sources of the look on the big doll: never evicted while she wears them. Evicting them
// to paint a tile made the doll reload, which repainted the tiles, which evicted again:
// the room flashed without end (owner 2026-11-05).
let pinned = new Set();

export const stats = {
  tintMisses: 0,
  imageCap: IMAGE_CAP,
  imageCount: 0,
  decodedBytes: 0,
  rawCap: 8,
  tintCap: 6,
  thumbTintCap: 16,
  patchCap: 3,
};

export function onImageReady(fn) {
  readyListeners.add(fn);
  return () => readyListeners.delete(fn);
}

function getImage(src) {
  const img = images.get(src);
  if (img) { images.delete(src); images.set(src, img); }
  return img;
}

function rememberImage(src, img) {
  if (images.has(src)) images.delete(src);
  images.set(src, img);
  stats.decodedBytes += img.naturalWidth * img.naturalHeight * 4;
  while (images.size > IMAGE_CAP) {
    let victim = null;
    for (const k of images.keys()) if (k !== src && !pinned.has(k) && !(basePlate && k === basePlate.src)) { victim = k; break; }
    if (victim === null) break; // everything left is in use; go over the cap rather than flash
    const old = images.get(victim);
    images.delete(victim);
    stats.decodedBytes -= old.naturalWidth * old.naturalHeight * 4;
    old.src = '';
  }
  stats.imageCount = images.size;
}

function loadSource(src) {
  if (getImage(src)) return Promise.resolve(images.get(src));
  if (pendingImages.has(src)) return pendingImages.get(src);
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      pendingImages.delete(src);
      rememberImage(src, img);
      for (const fn of readyListeners) fn(src);
      resolve(img);
    };
    img.onerror = () => {
      pendingImages.delete(src);
      reject(new Error(`could not load ${src}`));
    };
    img.src = src;
  });
  pendingImages.set(src, promise);
  return promise;
}

function requestSource(src) {
  loadSource(src).catch((err) => console.error(err));
}

export function allSources(data) {
  const set = new Set();
  const add = (L) => {
    set.add(L.src);
    if (L.mask && (typeof L.mask === 'string' || L.mask.src)) set.add(typeof L.mask === 'string' ? L.mask : L.mask.src);
  };
  data.rig.base.forEach(add);
  if (data.rig.basePlate) set.add(data.rig.basePlate.src);
  data.dolls.forEach((d) => d.layers.forEach(add));
  data.items.forEach((it) => it.layers.forEach(add));
  return [...set];
}

let basePlate = null; // the registered plate every derived layer is compared against
function selectData(data) { basePlate = data.rig.basePlate || null; }

export async function preload(data, firstLook = null) {
  selectData(data);
  const srcs = new Set();
  const add = (L) => {
    srcs.add(L.src);
    if (L.mask && (typeof L.mask === 'string' || L.mask.src)) srcs.add(typeof L.mask === 'string' ? L.mask : L.mask.src);
  };
  data.rig.base.forEach(add);
  if (basePlate) srcs.add(basePlate.src);
  if (firstLook) layersFor(data, firstLook).forEach(({ L }) => add(L));
  await Promise.all([...srcs].map(loadSource));
}

function sourcesOf(data, look, stage) {
  selectData(data);
  const srcs = new Set();
  if (basePlate) srcs.add(basePlate.src);
  layersFor(data, look, { stage }).forEach(({ L }) => {
    srcs.add(L.src);
    if (L.mask && (typeof L.mask === 'string' || L.mask.src)) srcs.add(typeof L.mask === 'string' ? L.mask : L.mask.src);
  });
  return srcs;
}

// Keep the big doll's pictures decoded while she wears them.
export function pinLook(data, look) { pinned = sourcesOf(data, look, true); }

// Every picture this look needs is decoded now, so drawing it paints no empty layer.
export function lookReady(data, look, { stage = false } = {}) {
  for (const src of sourcesOf(data, look, stage)) if (!images.has(src)) return false;
  return true;
}

export function ensureLook(data, look, { stage = false } = {}) {
  selectData(data);
  const srcs = new Set();
  const add = (L) => {
    srcs.add(L.src);
    if (L.mask && (typeof L.mask === 'string' || L.mask.src)) srcs.add(typeof L.mask === 'string' ? L.mask : L.mask.src);
  };
  if (basePlate) srcs.add(basePlate.src);
  layersFor(data, look, { stage }).forEach(({ L }) => add(L));
  return Promise.all([...srcs].map(loadSource));
}

class Lru {
  constructor(cap) { this.cap = cap; this.map = new Map(); }
  get(k) {
    const v = this.map.get(k);
    if (v !== undefined) { this.map.delete(k); this.map.set(k, v); }
    return v;
  }
  set(k, v) {
    this.map.set(k, v);
    while (this.map.size > this.cap) {
      const first = this.map.keys().next().value;
      const c = this.map.get(first);
      this.map.delete(first);
      if (c && c.width) { c.width = 0; c.height = 0; } // release the bitmap memory now
    }
  }
}

const rawCache = new Lru(stats.rawCap);
const tintCache = new Lru(stats.tintCap);
const thumbTint = new Lru(stats.thumbTintCap); // tiles never evict the dressed doll
const lutCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function q(s) { return Math.round(s * 1000) / 1000; }

function raw(src, box, s) {
  const key = `${src}@${q(s)}`;
  let c = rawCache.get(key);
  if (c) return c;
  const img = getImage(src);
  if (!img) { requestSource(src); return makeCanvas(box.w * s, box.h * s); }
  c = makeCanvas(box.w * s, box.h * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  rawCache.set(key, c);
  return c;
}

function lut(hex) {
  let l = lutCache.get(hex);
  if (!l) { l = buildLut(hex); lutCache.set(hex, l); }
  return l;
}


// ---------- layers derived from registered whole figures (PLAN.md 5.2) ----------
// The Codex pilot draws every item as a whole figure, a reference edit of the base
// plate. A layer marked derive: "changed" keeps only the pixels that differ from
// rig.basePlate (a crown, earrings, a locket). Registration is measured, not assumed:
// the pilot's faces differ from the base by about 9 (sum of |dRGBA|) against a cut-off
// of 72, and one-pixel resampling edges are removed by the neighbour rule.
const T_CHANGED = 72;
const ACCESSORY_Z = new Set(['crown', 'earrings', 'necklace']);
const T_PATCH = 36;
const patchCache = new Lru(stats.patchCap);

function regionCanvas(src, box, region, s) {
  const c = makeCanvas(region.w * s, region.h * s);
  const img = getImage(src);
  if (!img) { requestSource(src); return c; }
  c.getContext('2d').drawImage(img, (box.x - region.x) * s, (box.y - region.y) * s, box.w * s, box.h * s);
  return c;
}
const pixels = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
// premultiplied, so the colour hidden under a transparent pixel never counts
const dist = (a, b, i) => {
  const ka = a[i + 3] / 255, kb = b[i + 3] / 255;
  return Math.abs(a[i] * ka - b[i] * kb) + Math.abs(a[i + 1] * ka - b[i + 1] * kb) + Math.abs(a[i + 2] * ka - b[i + 2] * kb) + Math.abs(a[i + 3] - b[i + 3]);
};
// the smallest distance from a[i] to b at the same place or one pixel away: two renders
// resampled from different source sizes disagree by a pixel along every outline
function near(a, b, p, w, h) {
  const x = p % w, y = (p / w) | 0;
  let best = 1e9;
  for (let dy = -1; dy <= 1; dy++) {
    const yy = y + dy;
    if (yy < 0 || yy >= h) continue;
    for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx;
      if (xx < 0 || xx >= w) continue;
      const j = (yy * w + xx) * 4, ka = a[p * 4 + 3] / 255, kb = b[j + 3] / 255;
      const d = Math.abs(a[p * 4] * ka - b[j] * kb) + Math.abs(a[p * 4 + 1] * ka - b[j + 1] * kb) + Math.abs(a[p * 4 + 2] * ka - b[j + 2] * kb) + Math.abs(a[p * 4 + 3] - b[j + 3]);
      if (d < best) { best = d; if (best <= 12) return best; }
    }
  }
  return best;
}
// the slip and the skin: what a doll's own figure must never paint over an outfit
const slipOrSkin = (d, i) => {
  if (d[i + 3] < 200) return false;
  const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (mx - mn <= 14 && lum > 0.6) return true;                       // white slip and its grey shading
  return r > g && g > b && r - b > 30 && r - b < 110 && lum > 0.62;  // light warm skin
};
// drop pixels with fewer than `min` kept neighbours: resampling edges are one pixel wide
function despeckle(keep, w, h, min = 3) {
  const out = new Uint8Array(keep.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!keep[i]) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && keep[yy * w + xx]) n++;
    }
    if (n >= min) out[i] = 1;
  }
  return out;
}

// Morphological opening of a 0/1 mask with a square of radius r: thin strokes (a garment
// render's copy of the base hair's outline, a few pixels wide) vanish, while solid regions
// keep their exact edges. Separable min then max filters.
function openMask(mask, w, h, r) {
  if (r < 1) return mask;
  const pass = (src, horiz, wantMin) => {
    const out = new Uint8Array(src.length);
    const n = horiz ? w : h, m = horiz ? h : w;
    for (let j = 0; j < m; j++) {
      let run = 0; // count of 1s in the window
      const at = (i) => (horiz ? j * w + i : i * w + j);
      for (let i = -r; i < n + r; i++) {
        const add = i + r, drop = i - r - 1;
        if (add >= 0 && add < n) run += src[at(add)];
        if (drop >= 0 && drop < n) run -= src[at(drop)];
        if (i < 0 || i >= n) continue;
        const lo = Math.max(0, i - r), hi = Math.min(n - 1, i + r);
        out[at(i)] = wantMin ? (run === hi - lo + 1 ? 1 : 0) : (run > 0 ? 1 : 0);
      }
    }
    return out;
  };
  const eroded = pass(pass(mask, true, true), false, true);
  return pass(pass(eroded, true, false), false, false);
}

function changedLayer(L, s, clean = false) {
  const key = `chg${clean ? '+clean' : ''}:${basePlate ? basePlate.src : '-'}|${L.src}@${q(s)}|${L.region ? JSON.stringify(L.region) : ''}`;
  let c = rawCache.get(key);
  if (c) return c;
  if (!getImage(L.src) || (basePlate && !getImage(basePlate.src))) {
    requestSource(L.src);
    if (basePlate) requestSource(basePlate.src);
    return makeCanvas(L.w * s, L.h * s);
  }
  c = regionCanvas(L.src, L, L, s);
  if (basePlate) {
    const b = pixels(regionCanvas(basePlate.src, basePlate, L, s)).data;
    const img = pixels(c), d = img.data;
    const keep = new Uint8Array(c.width * c.height);
    // only inside the accessory's region: renders also redraw fingers and nudge edges
    const R = L.region || L;
    const rx0 = (R.x - L.x) * s, ry0 = (R.y - L.y) * s, rx1 = rx0 + R.w * s, ry1 = ry0 + R.h * s;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const x = p % c.width, y = (p / c.width) | 0;
      keep[p] = x >= rx0 && x < rx1 && y >= ry0 && y < ry1 && d[i + 3] > 0 && dist(d, b, i) > T_CHANGED && near(d, b, p, c.width, c.height) > T_CHANGED ? 1 : 0;
    }
    let k = despeckle(keep, c.width, c.height);
    if (clean) k = dropHairSpecks(k, d, b, c.width, c.height, s, L);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) if (!k[p]) d[i + 3] = 0;
    c.getContext('2d').putImageData(img, 0, 0);
  }
  rawCache.set(key, c);
  return c;
}

// cleanBaseHair, for an accessory picture: below the crown line, small pink specks lying
// over the base's hair are its own copy of that hair, not a jewel (a jewel is larger)
function dropHairSpecks(k, d, b, w, h, s, L) {
  const N = w * h, pink = new Uint8Array(N), pb = new Uint8Array(N);
  const y0 = (300 - L.y) * s;
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    if (b[i + 3] > 100 && pinkHair(b, i)) pb[p] = 1;
    if (k[p] && ((p / w) | 0) >= y0 && pinkHair(d, i)) pink[p] = 1;
  }
  const hz = dilateMask(pb, w, h, Math.max(1, Math.round(16 * s)));
  const { lab, n } = labelMask(pink, w, h);
  if (!n) return k;
  const tot = new Float64Array(n + 1), inz = new Float64Array(n + 1);
  for (let p = 0; p < N; p++) if (lab[p]) { tot[lab[p]]++; if (hz[p]) inz[lab[p]]++; }
  const small = Math.max(8, Math.round(60 * s * s));
  const out = new Uint8Array(k);
  for (let p = 0; p < N; p++) {
    const l = lab[p];
    if (l && tot[l] <= small && inz[l] / tot[l] > 0.85) out[p] = 0;
  }
  return out;
}

// Long hair is split out of a registered doll look so capes and wings stay independent.
// Only pixels below the chin, inside the declared hair region and outside the bun-base
// silhouette survive. This back layer draws above wingsBack but below the outfit plate;
// the same source's patch layer supplies the head, bangs and front locks later.
function backHairLayer(L, s) {
  const key = `backhair:${basePlate ? basePlate.src : '-'}|${L.src}@${q(s)}|${JSON.stringify(L.region || {})}|${L.chinY ?? 430}`;
  let c = rawCache.get(key);
  if (c) return c;
  if (!getImage(L.src) || (basePlate && !getImage(basePlate.src))) {
    requestSource(L.src);
    if (basePlate) requestSource(basePlate.src);
    return makeCanvas(L.w * s, L.h * s);
  }
  c = regionCanvas(L.src, L, L, s);
  if (basePlate) {
    const b = pixels(regionCanvas(basePlate.src, basePlate, L, s)).data;
    const img = pixels(c), d = img.data;
    const keep = new Uint8Array(c.width * c.height);
    const R = L.region || L;
    const rx0 = (R.x - L.x) * s, ry0 = (R.y - L.y) * s;
    const rx1 = rx0 + R.w * s, ry1 = ry0 + R.h * s;
    const chin = ((L.chinY ?? 430) - L.y) * s;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const x = p % c.width, y = (p / c.width) | 0;
      keep[p] = y >= chin && x >= rx0 && x < rx1 && y >= ry0 && y < ry1
        && d[i + 3] > 32 && b[i + 3] < 32 && dist(d, b, i) > T_PATCH ? 1 : 0;
    }
    const k = despeckle(keep, c.width, c.height, 2);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) if (!k[p]) d[i + 3] = 0;
    c.getContext('2d').putImageData(img, 0, 0);
  }
  rawCache.set(key, c);
  return c;
}

// ---- cleanBaseHair helpers (a doll layer flag; the Snow Queen and Little Mermaid) ----
// Every outfit and accessory picture was drawn on the base doll, so each carries its own
// copy of her long pink hair, a little moved. Under a doll with different hair those
// copies showed as pink patches and pale cut-out lines. The flag finds them and replaces
// them; dolls without it are composed exactly as before.
const pinkHair = (d, i) => d[i + 3] > 60 && d[i + 2] > d[i + 1] + 10 && d[i] > d[i + 1] + 30;
const pinkTint = (d, i) => d[i + 3] > 0 && d[i + 2] >= d[i + 1] - 2 && d[i] > d[i + 1] + 15;
const pinkLoose = (d, i) => d[i + 2] > d[i + 1] + 4 && d[i] > d[i + 1] + 15;
const luma = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];

// square dilation of a 0/1 mask by r pixels (separable max)
function dilateMask(mask, w, h, r) {
  if (r < 1) return mask;
  const pass = (src, horiz) => {
    const out = new Uint8Array(src.length);
    const n = horiz ? w : h, m = horiz ? h : w;
    for (let j = 0; j < m; j++) {
      const at = (i) => (horiz ? j * w + i : i * w + j);
      let run = 0;
      for (let i = -r; i < n + r; i++) {
        const add = i + r, drop = i - r - 1;
        if (add >= 0 && add < n) run += src[at(add)];
        if (drop >= 0 && drop < n) run -= src[at(drop)];
        if (i >= 0 && i < n && run > 0) out[at(i)] = 1;
      }
    }
    return out;
  };
  return pass(pass(mask, true), false);
}

// 8-connected components of a mask: label per pixel (0 = none) and the count
function labelMask(mask, w, h) {
  const lab = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  let n = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p] || lab[p]) continue;
    n += 1; let top = 0; stack[top++] = p; lab[p] = n;
    while (top) {
      const q = stack[--top], x = q % w, y = (q / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const r = yy * w + xx;
        if (mask[r] && !lab[r]) { lab[r] = n; stack[top++] = r; }
      }
    }
  }
  return { lab, n };
}

// The outfit's own copy of the base hair that her patch left showing: pink regions lying
// almost wholly over the base's hair. Each such pixel becomes clear where her picture is
// clear (the base's hair hung over the backdrop), her own pixel where that is her hair,
// her hair colour (matched by brightness rank) beside her hair, and otherwise the nearest
// pixel of the finished picture that is not base hair (the cloth it was hiding).
function cleanLeftHair(k, m, B, O, w, h, s, chin, herHair) {
  const N = w * h;
  const pb = new Uint8Array(N), cand = new Uint8Array(N);
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    if (pinkHair(B, i) && B[i + 3] > 100) pb[p] = 1;
    if (!k[p] && pinkHair(O, i)) cand[p] = 1;
  }
  const hz = dilateMask(pb, w, h, Math.max(1, Math.round(24 * s)));
  const { lab, n } = labelMask(cand, w, h);
  if (!n) return null;
  // a leftover of the base's hair is the base's own picture, redrawn a few pixels off; a
  // pink sleeve or bodice lying over the hair is not, so it is kept as cloth
  const r = Math.max(1, Math.round(4 * s));
  const near = (p, i) => {
    const x = p % w, y = (p / w) | 0;
    for (let dy = -r; dy <= r; dy += 1) {
      const yy = y + dy; if (yy < 0 || yy >= h) continue;
      for (let dx = -r; dx <= r; dx += 1) {
        const xx = x + dx; if (xx < 0 || xx >= w) continue;
        const j = (yy * w + xx) * 4;
        if (B[j + 3] > 100 && Math.abs(B[j] - O[i]) + Math.abs(B[j + 1] - O[i + 1]) + Math.abs(B[j + 2] - O[i + 2]) < 30) return true;
      }
    }
    return false;
  };
  const tot = new Float64Array(n + 1), inz = new Float64Array(n + 1), same = new Float64Array(n + 1);
  for (let p = 0, i = 0; p < N; p++, i += 4) if (lab[p]) {
    tot[lab[p]]++; if (hz[p]) inz[lab[p]]++;
    if ((p & 3) === 0 && near(p, i)) same[lab[p]] += 4;
  }
  const sel = new Uint8Array(N);
  let any = false;
  for (let p = 0; p < N; p++) {
    const l = lab[p];
    if (l && inz[l] / tot[l] > 0.85 && same[l] / tot[l] > 0.6) { sel[p] = 1; any = true; }
  }
  if (!any) return null;
  const out = new Uint8ClampedArray(m.length);
  const her = new Uint8Array(N);
  for (let p = 0, i = 0; p < N; p++, i += 4) if (k[p] && ((p / w) | 0) >= chin && herHair(i)) her[p] = 1;
  const nearHer = dilateMask(her, w, h, Math.max(1, Math.round(14 * s)));
  // brightness ranks: the base's hair and hers
  const baseL = [], herPx = [];
  for (let p = 0, i = 0; p < N; p++, i += 4) { if (pb[p]) baseL.push(luma(B, i)); if (her[p]) herPx.push(i); }
  baseL.sort((a, b) => a - b);
  herPx.sort((a, b) => luma(m, a) - luma(m, b));
  const rankColour = (i) => {
    const v = luma(O, i);
    let lo = 0, hi = baseL.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (baseL[mid] < v) lo = mid + 1; else hi = mid; }
    return herPx[Math.min(herPx.length - 1, Math.floor((lo / Math.max(1, baseL.length)) * herPx.length))];
  };
  // nearest finished pixel that is not base hair: a breadth-first fill outwards
  const fill = new Int32Array(N).fill(-1);
  const queue = new Int32Array(N);
  let qh = 0, qt = 0;
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    const a = k[p] ? m[i + 3] : O[i + 3];
    if (!sel[p] && a > 200) { fill[p] = p; queue[qt++] = p; }
  }
  while (qh < qt) {
    const q = queue[qh++], x = q % w, y = (q / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const r = yy * w + xx;
      if (fill[r] < 0) { fill[r] = fill[q]; queue[qt++] = r; }
    }
  }
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    if (!sel[p]) continue;
    if (m[i + 3] < 40) continue;                                   // clear
    if (herHair(i)) { out[i] = m[i]; out[i + 1] = m[i + 1]; out[i + 2] = m[i + 2]; out[i + 3] = m[i + 3]; continue; }
    if (nearHer[p] && herPx.length > 50 && baseL.length > 50) {
      const j = rankColour(i);
      out[i] = m[j]; out[i + 1] = m[j + 1]; out[i + 2] = m[j + 2]; out[i + 3] = O[i + 3];
      continue;
    }
    const f = fill[p];
    if (f < 0) continue;
    const src = k[f] ? m : O, j = f * 4;
    out[i] = src[j]; out[i + 1] = src[j + 1]; out[i + 2] = src[j + 2]; out[i + 3] = src[j + 3];
  }
  return { sel, out };
}

// A doll's own head and hair (layer L, a whole figure in the slip) over an outfit that
// was drawn on the base doll: wherever the outfit left the base's pixels untouched and
// the doll differs from the base, the doll's pixel wins (or the base's hair is erased).
// Where the outfit changed a pixel, the garment stays on top. Returns {erase, paint}.
function patchLayer(L, outfit, s) {
  const key = `patch:${basePlate ? basePlate.src : '-'}|${L.src}|${outfit ? outfit.src : '-'}@${q(s)}|${L.region ? JSON.stringify(L.region) : ''}`;
  let r = patchCache.get(key);
  if (r) return r;
  const needed = [L.src, basePlate && basePlate.src, outfit && outfit.src].filter(Boolean);
  if (needed.some((src) => !getImage(src))) {
    needed.forEach(requestSource);
    const blank = makeCanvas(L.w * s, L.h * s);
    return { erase: blank, paint: makeCanvas(L.w * s, L.h * s), width: blank.width, height: blank.height };
  }
  const M = pixels(regionCanvas(L.src, L, L, s));
  const B = basePlate ? pixels(regionCanvas(basePlate.src, basePlate, L, s)).data : new Uint8ClampedArray(M.data.length);
  const O = outfit ? pixels(regionCanvas(outfit.src, outfit, L, s)).data : B;
  const m = M.data, w = M.width, h = M.height;
  const take = new Uint8Array(w * h);
  const touchesBaseSilhouette = (p) => {
    const x = p % w, y = (p / w) | 0;
    const radius = Math.max(1, Math.ceil(4 * s));
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      if (B[(yy * w + xx) * 4 + 3] > 0) return true;
    }
    return false;
  };
  // below the chin a doll's own figure may only bring her hair: never her slip, its
  // outline or her skin, whose edges sit a pixel or two off the base's
  const chin = ((L.chinY ?? 400) - L.y) * s;
  const own = (i, p) => {
    const y = (p / w) | 0;
    if (y < chin || m[i + 3] < 40) return true;
    // A doll patch is a registered whole figure, not a pre-cut head.  Below the
    // knees, dark anti-aliased leg outlines used to pass the chroma test below as
    // "hair" and reappear beside narrow mermaid tails.  The base plate tells us
    // exactly where the shared lower body is; never import those pixels from the
    // identity patch.  Real long hair remains eligible outside that silhouette.
    const rigY = L.y + y / s;
    if (rigY >= 1000 && touchesBaseSilhouette(p)) return false;
    if (slipOrSkin(m, i)) return false;
    return Math.max(m[i], m[i + 1], m[i + 2]) - Math.min(m[i], m[i + 1], m[i + 2]) > 16;
  };
  const free = new Uint8Array(w * h);               // the outfit left the base untouched here
  const R = L.region || L;
  const rx0 = (R.x - L.x) * s, ry0 = (R.y - L.y) * s, rx1 = rx0 + R.w * s, ry1 = ry0 + R.h * s;
  const inFrontHair = (x, y) => (L.frontHair || []).some((r) => {
    const x0 = (r.x - L.x) * s, y0 = (r.y - L.y) * s;
    return x >= x0 && x < x0 + r.w * s && y >= y0 && y < y0 + r.h * s;
  });
  const hairLike = (i) => {
    const lum = (0.2126 * m[i] + 0.7152 * m[i + 1] + 0.0722 * m[i + 2]) / 255;
    return lum < 0.58 || (m[i + 2] > m[i + 1] + 8 && m[i] > 100);
  };
  const clean = !!L.cleanBaseHair;
  const herHair = (i) => m[i + 3] > 120 && !slipOrSkin(m, i) && dist(m, B, i) > T_PATCH
    && Math.max(m[i], m[i + 1], m[i + 2]) - Math.min(m[i], m[i + 1], m[i + 2]) > 16;
  // where the outfit covers the base; opened so that thin strokes the garment render
  // copied from the base's own hair outline do not count as cloth and cut lines through
  // a different doll's hair
  let cover = new Uint8Array(w * h);
  if (outfit) {
    for (let i = 0, p = 0; i < m.length; i += 4, p++) {
      const x = p % w, y = (p / w) | 0;
      if (x < rx0 || x >= rx1 || y < ry0 || y >= ry1) continue;
      if (dist(O, B, i) > T_CHANGED && near(O, B, p, w, h) > T_CHANGED) cover[p] = 1;
    }
    cover = openMask(cover, w, h, Math.max(1, Math.round(3 * s)));
  }
  for (let i = 0, p = 0; i < m.length; i += 4, p++) {
    const x = p % w, y = (p / w) | 0;
    if (x < rx0 || x >= rx1 || y < ry0 || y >= ry1) continue;
    // frontHairAny: inside the declared boxes every pixel where she differs from the base
    // is her hair (white braids fail the dark/lilac hairLike test; her figure is the base
    // pixel for pixel elsewhere, so nothing else differs)
    const forcedFrontHair = inFrontHair(x, y) && (L.frontHairAny || hairLike(i)) && dist(m, B, i) > T_PATCH
      && (!clean || m[i + 3] > 96);
    let covered = cover[p];
    // clean: the outfit's copy of the base hair is not cloth where she brings her own hair
    if (clean && covered && pinkHair(O, i) && pinkTint(B, i) && herHair(i)) covered = 0;
    if (!forcedFrontHair && covered) continue; // the outfit covers this pixel
    let mine = own(i, p);
    if (clean) {
      // the base had hair here: whatever she shows is what lay under it
      if (pinkTint(B, i)) mine = true;
      // where she is clear, only the base's hair may be erased, never cloth or skin
      if (m[i + 3] < 40 && O[i + 3] > 40 && !pinkLoose(O, i)) mine = false;
    }
    if (!forcedFrontHair && !mine) continue;
    free[p] = 1;
    if (dist(m, B, i) > T_PATCH && near(m, B, p, w, h) > T_PATCH) take[p] = 1; // her hair and face
  }
  // grow by three pixels so the base's soft hair edges go too, never into the garment
  let k = despeckle(take, w, h, 2);
  for (let pass = 0; pass < 3; pass++) {
    const g = new Uint8Array(k);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (k[i] || !free[i]) continue;
      if (k[i - 1] || k[i + 1] || k[i - w] || k[i + w]) g[i] = 1;
    }
    k = g;
  }
  const left = clean && outfit ? cleanLeftHair(k, m, B, O, w, h, s, chin, herHair) : null;
  const erase = makeCanvas(w, h), paint = makeCanvas(w, h);
  const E = erase.getContext('2d').createImageData(w, h), P = paint.getContext('2d').createImageData(w, h);
  for (let i = 0, p = 0; i < m.length; i += 4, p++) {
    if (left && left.sel[p]) {
      E.data[i + 3] = 255;
      P.data[i] = left.out[i]; P.data[i + 1] = left.out[i + 1]; P.data[i + 2] = left.out[i + 2]; P.data[i + 3] = left.out[i + 3];
      continue;
    }
    if (!k[p]) continue;
    E.data[i + 3] = 255;
    P.data[i] = m[i];
    P.data[i + 1] = m[i + 1];
    P.data[i + 2] = m[i + 2];
    P.data[i + 3] = m[i + 3];
  }
  erase.getContext('2d').putImageData(E, 0, 0);
  paint.getContext('2d').putImageData(P, 0, 0);
  r = { erase, paint, width: w, height: h };
  patchCache.set(key, r);
  return r;
}

// The fabric of a whole-figure outfit: white and soft-grey pixels below minY (so eyes and
// face are never repainted). Interim until hand-tagged masks exist (PLAN.md 4.3): white
// pearls and silver trim on a white gown are repainted with the fabric.
function autoMaskAlpha(r, g, b, rigY, spec) {
  if (rigY < (spec.minY || 0)) return 0;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), chroma = mx - mn;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.35) return 0;
  // warm pale skin highlights have a chroma of 25-45; white fabric shading stays under ~12
  if (chroma <= 10) return 1;
  if (chroma >= 24) return 0;
  return (24 - chroma) / 14;
}

// ---------- patterns ----------
function seeded(seed) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
}

function starPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
  }
  ctx.closePath();
}
function heartPath(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.9);
  ctx.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.7, cy - r * 1.3, cx, cy - r * 0.45);
  ctx.bezierCurveTo(cx + r * 0.7, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r * 0.9);
  ctx.closePath();
}

// Draws pattern marks (alpha only matters) over a w x h area. `unit` is the rig-pixel
// size of one motif cell, scaled by s, and (ox, oy) is the area's rig-frame origin so
// the pattern lines up across the whole doll rather than restarting per layer.
export function drawPattern(ctx, pattern, w, h, s, ox = 0, oy = 0) {
  if (!pattern || pattern === 'none') return;
  const unit = (pattern === 'glitter' ? 34 : pattern === 'dots' ? 54 : 84) * s;
  ctx.save();
  ctx.fillStyle = '#000';
  const x0 = -((ox * s) % unit) - unit, y0 = -((oy * s) % unit) - unit;
  const rnd = seeded(97);
  let row = 0;
  for (let y = y0; y < h + unit; y += unit, row++) {
    for (let x = x0 + (row % 2 ? unit / 2 : 0); x < w + unit; x += unit) {
      if (pattern === 'stars') { starPath(ctx, x, y, unit * 0.24); ctx.fill(); }
      else if (pattern === 'hearts') { heartPath(ctx, x, y, unit * 0.2); ctx.fill(); }
      else if (pattern === 'dots') { ctx.beginPath(); ctx.arc(x, y, unit * 0.17, 0, Math.PI * 2); ctx.fill(); }
      else if (pattern === 'flowers') {
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
          ctx.beginPath(); ctx.arc(x + Math.cos(a) * unit * 0.12, y + Math.sin(a) * unit * 0.12, unit * 0.09, 0, Math.PI * 2); ctx.fill();
        }
      } else if (pattern === 'glitter') {
        const jx = (rnd() - 0.5) * unit, jy = (rnd() - 0.5) * unit, r = unit * (0.06 + rnd() * 0.12);
        ctx.globalAlpha = 0.45 + rnd() * 0.55;
        if (rnd() > 0.7) { starPath(ctx, x + jx, y + jy, r * 2.2); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(x + jx, y + jy, r, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.restore();
}

// ---------- gradient-mapped layers ----------
function tinted(L, s, hex, pattern, cache) {
  const maskSrc = L.mask ? (typeof L.mask === 'string' ? L.mask : L.mask.src || null) : null;
  const key = `${L.src}@${q(s)}|${hex}|${pattern || 'none'}`;
  let c = cache.get(key);
  if (c) return c;
  const needed = [L.src, maskSrc].filter(Boolean);
  if (needed.some((src) => !getImage(src))) {
    needed.forEach(requestSource);
    return makeCanvas(L.w * s, L.h * s);
  }
  stats.tintMisses++;
  const src = raw(L.src, L, s);
  c = makeCanvas(src.width, src.height);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const px = img.data;
  let mask = null;
  const auto = L.mask && typeof L.mask === 'object' && L.mask.auto ? L.mask : null;
  if (maskSrc && !auto) {
    const mb = typeof L.mask === 'string' ? L : L.mask;
    const m = makeCanvas(c.width, c.height);
    const mctx = m.getContext('2d', { willReadFrequently: true });
    const mimg = getImage(maskSrc);
    if (mimg) mctx.drawImage(mimg, (mb.x - L.x) * s, (mb.y - L.y) * s, mb.w * s, mb.h * s);
    mask = mctx.getImageData(0, 0, c.width, c.height).data;
  }
  let pat = null, ink = null;
  if (pattern && pattern !== 'none') {
    const p = makeCanvas(c.width, c.height);
    const pctx = p.getContext('2d', { willReadFrequently: true });
    drawPattern(pctx, pattern, c.width, c.height, s, L.x, L.y);
    pat = pctx.getImageData(0, 0, c.width, c.height).data;
    ink = patternInk(hex, pattern);
  }
  const table = lut(hex);
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const m = auto ? autoMaskAlpha(r, g, b, L.y + Math.floor(i / 4 / c.width) / s, auto) : mask ? mask[i + 3] / 255 : 1;
    if (m === 0) continue;
    const li = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    let nr = table[li * 3], ng = table[li * 3 + 1], nb = table[li * 3 + 2];
    if (pat && pat[i + 3]) {
      // the pattern follows the fabric's shading: darker in folds, bright on the shine
      const shadeK = Math.min(1.08, 0.5 + 0.58 * (li / 255));
      const a = (pat[i + 3] / 255) * 0.92;
      nr += (ink[0] * shadeK - nr) * a; ng += (ink[1] * shadeK - ng) * a; nb += (ink[2] * shadeK - nb) * a;
    }
    px[i] = r + (nr - r) * m; px[i + 1] = g + (ng - g) * m; px[i + 2] = b + (nb - b) * m;
  }
  ctx.putImageData(img, 0, 0);
  cache.set(key, c);
  return c;
}

// ---------- resolving a look into layers ----------
export function layersFor(data, look, { stage = true } = {}) {
  const byId = new Map(data.items.map((it) => [it.id, it]));
  const doll = data.dolls.find((d) => d.id === look.doll) || data.dolls[0];
  const pal = data.palettes;
  const out = [];
  const push = (L, colour, pattern) => out.push({ L, colour, pattern });
  if (stage && look.stage && byId.has(look.stage)) byId.get(look.stage).layers.forEach((L) => push(L));
  if (look.wings && byId.has(look.wings.id)) byId.get(look.wings.id).layers.forEach((L) => push(L, pal.dress[look.wings.shade] || pal.dress[0]));
  const hairHex = pal.hair[look.hairTint ?? look.hairShade] || pal.hair[0];
  const styleDoll = hairStyleDoll(data, look);
  const hairLayers = styleDoll ? styleDoll.layers : [];
  hairLayers.forEach((L) => push(L, L.tint === 'hair' ? hairHex : null));
  // Another doll's hairstyle brings her whole head; the doll keeps her own eyes.
  if (styleDoll !== doll && data.rig.eyes) {
    const own = doll.layers.find((L) => L.z === 'head');
    if (own) push({ z: 'frontHair', derive: 'eyes', src: own.src, x: own.x, y: own.y, w: own.w, h: own.h, eyes: data.rig.eyes });
  }
  data.rig.base.forEach((L) => push(L));
  const dress = byId.get(look.dress.id);
  if (dress) dress.layers.forEach((L) => push(L, L.tint ? pal.dress[look.dress.shade] || pal.dress[0] : null, look.dress.pattern));
  for (const slot of ['crown', 'earrings', 'necklace', 'wand']) if (look[slot] && byId.has(look[slot])) byId.get(look[slot]).layers.forEach((L) => push(L));
  const outfit = dress ? dress.layers.find((L) => L.z === 'plate') || null : null;
  for (const e of out) if (e.L.derive === 'patch') e.outfit = outfit;
  const order = data.zOrder;
  // stable sort keeps the data's own order inside one z (body before dress)
  return out.map((e, i) => ({ e, i })).sort((a, b) => (order.indexOf(a.e.L.z) - order.indexOf(b.e.L.z)) || (a.i - b.i)).map((x) => x.e);
}

// Which doll's art supplies the hair: her own, another doll with the chosen hair shape,
// or null when the chosen shape is the base plate's own (the runway bun).
export function hairStyleDoll(data, look) {
  const doll = data.dolls.find((d) => d.id === look.doll) || data.dolls[0];
  if (!look.hairStyle || look.hairStyle === doll.hairShape) return doll;
  if (data.rig.baseHairShape && look.hairStyle === data.rig.baseHairShape) return null;
  return data.dolls.find((d) => d.hairShape === look.hairStyle) || doll;
}

// The whole-figure picture the worn hair comes from, in rig coordinates.
function hairSource(data, look) {
  const sd = hairStyleDoll(data, look);
  if (sd) return sd.layers.find((L) => L.z === 'head') || null;
  return data.rig.basePlate || null;
}

// ---------- hair colour (owner 2026-12-04) ----------
// The art has no separate hair layer, so the hair is found by colour inside the hairstyle's
// own picture: a hair model is sampled from a band on top of the head (rig.hairSample),
// the face (rig.face) and eyes (rig.eyes) are never touched, and skin and the slip are
// skipped. A composed pixel is repainted only where the style picture says "hair" here
// AND the composed pixel still looks like that same hair, so garments and crowns that
// cover the hair keep their colours. Shading is kept relative to the hair's own median
// brightness, so black, brown, silver and pink hair all take any shade.
const hairMaskCache = new Lru(8);
const inEllipse = (x, y, e) => ((x - e.x) / e.rx) ** 2 + ((y - e.y) / e.ry) ** 2 <= 1;
function rgbInfo(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
  let hue = 0;
  if (c) {
    if (mx === r) hue = ((g - b) / c + 6) % 6; else if (mx === g) hue = (b - r) / c + 2; else hue = (r - g) / c + 4;
    hue *= 60;
  }
  return { c, hue, lum: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 };
}
const isSkin = (r, g, b, lum) => r > g && g > b && r - b > 30 && r - b < 110 && lum > 0.62;
function hairModel(d, w, h, box) {
  const hues = new Array(36).fill(0), lums = [];
  let chromatic = 0, n = 0;
  for (let y = Math.max(0, box.y0); y < Math.min(h, box.y1); y++) for (let x = Math.max(0, box.x0); x < Math.min(w, box.x1); x++) {
    const i = (y * w + x) * 4;
    if (d[i + 3] < 200) continue;
    const { c, hue, lum } = rgbInfo(d[i], d[i + 1], d[i + 2]);
    n++; lums.push(lum);
    if (c > 30) { chromatic++; hues[Math.floor(hue / 10) % 36]++; }
  }
  lums.sort((a, b) => a - b);
  const refL = Math.max(0.08, lums.length ? lums[lums.length >> 1] : 0.5);
  const ok = new Array(36).fill(false);
  if (chromatic) hues.forEach((v, k) => { if (v >= chromatic * 0.08) for (let j = -2; j <= 2; j++) ok[(k + j + 36) % 36] = true; });
  return { chromatic: n > 0 && chromatic / n > 0.5, ok, refL, kind: chromatic / Math.max(1, n) > 0.5 ? 'colour' : refL < 0.45 ? 'dark' : 'light' };
}
// The style picture is a doll in the plain slip, so above the chin (face and eyes already
// excluded) and outside the body, anything that is not skin is hair. Over the body, only
// what the style drew over the slip, or what matches the sampled hair colour, counts.
function hairLike(model, r, g, b, belowChin, outside, differs) {
  const { c, hue, lum } = rgbInfo(r, g, b);
  if (isSkin(r, g, b, lum)) return false;
  const achromatic = model.kind === 'dark' ? lum < 0.62 && c < 55
    : model.kind === 'light' ? c < 30 && lum > 0.45 : lum < 0.35;
  if (!belowChin || outside) return c >= 22 || achromatic;
  if (c <= 14 && lum > 0.6) return false; // the slip
  if (c >= 22 && model.ok[Math.floor(hue / 10) % 36]) return true;
  return differs; // drawn over the slip by this style and neither slip nor skin: hair
}
function hairMask(data, H, s) {
  const rig = data.rig;
  const key = `hm:${H.src}@${q(s)}|${basePlate ? basePlate.src : '-'}`;
  let m = hairMaskCache.get(key);
  if (m) return m;
  if (!getImage(H.src) || (basePlate && !getImage(basePlate.src))) return null;
  const src = pixels(regionCanvas(H.src, H, H, s));
  const B = basePlate ? pixels(regionCanvas(basePlate.src, basePlate, H, s)).data : null;
  const d = src.data, w = src.width, h = src.height;
  const S = rig.hairSample;
  const model = hairModel(d, w, h, { x0: Math.round((S.x - H.x) * s), y0: Math.round((S.y - H.y) * s), x1: Math.round((S.x + S.w - H.x) * s), y1: Math.round((S.y + S.h - H.y) * s) });
  const R = H.region || { x: H.x, y: H.y, w: H.w, h: H.h };
  const chin = rig.chinY ?? H.chinY ?? 420;
  const no = [...(rig.eyes || []), ...(rig.face ? [rig.face] : [])];
  const mask = new Uint8Array(w * h);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    const ry = H.y + y / s;
    if (ry < R.y || ry >= R.y + R.h) continue;
    for (let x = 0; x < w; x++) {
      const rx = H.x + x / s;
      if (rx < R.x || rx >= R.x + R.w) continue;
      const i = (y * w + x) * 4;
      if (d[i + 3] < 40) continue;
      if (no.some((e) => inEllipse(rx, ry, e))) continue;
      const differs = !!B && dist(d, B, i) > T_PATCH;
      if (!hairLike(model, d[i], d[i + 1], d[i + 2], ry >= chin, !B || B[i + 3] < 32, differs)) continue;
      mask[y * w + x] = 1;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
  }
  m = { mask, src: d, w, h, model, box: { x0, y0, x1, y1 } };
  hairMaskCache.set(key, m);
  return m;
}
function recolourHair(b, data, look, H, x0, y0, s, bufW, bufH) {
  const M = hairMask(data, H, s);
  if (!M || M.box.x1 < M.box.x0) return;
  const ox = Math.round((H.x - x0) * s), oy = Math.round((H.y - y0) * s);
  const bx0 = Math.max(0, ox + M.box.x0), by0 = Math.max(0, oy + M.box.y0);
  const bx1 = Math.min(bufW - 1, ox + M.box.x1), by1 = Math.min(bufH - 1, oy + M.box.y1);
  if (bx1 < bx0 || by1 < by0) return;
  const img = b.getImageData(bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1), p = img.data, iw = img.width;
  const T = hexToRgb(data.palettes.hair[look.hairTint]);
  const dark = [T[0] + (58 - T[0]) * 0.8, T[1] + (40 - T[1]) * 0.8, T[2] + (80 - T[2]) * 0.8];
  const refL = M.model.refL;
  const span = Math.max(0.25, 1 / refL - 1);
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const mx = x - ox, my = y - oy;
    if (mx < 0 || my < 0 || mx >= M.w || my >= M.h) continue;
    const mp = my * M.w + mx;
    if (!M.mask[mp]) continue;
    const i = ((y - by0) * iw + (x - bx0)) * 4, j = mp * 4;
    if (p[i + 3] < 40) continue;
    const dd = Math.abs(p[i] - M.src[j]) + Math.abs(p[i + 1] - M.src[j + 1]) + Math.abs(p[i + 2] - M.src[j + 2]);
    if (dd > 110) continue; // a garment or crown covers the hair here
    const l = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 255;
    const rel = l / refL;
    let r, g, bb;
    if (rel <= 1) {
      const k = Math.pow(rel, 0.9);
      r = dark[0] + (T[0] - dark[0]) * k; g = dark[1] + (T[1] - dark[1]) * k; bb = dark[2] + (T[2] - dark[2]) * k;
    } else {
      const k = Math.min(0.85, ((rel - 1) / span) * 0.85);
      r = T[0] + (255 - T[0]) * k; g = T[1] + (255 - T[1]) * k; bb = T[2] + (255 - T[2]) * k;
    }
    p[i] = r; p[i + 1] = g; p[i + 2] = bb;
  }
  b.putImageData(img, bx0, by0);
}

// The doll's own eyes, feathered, over another doll's hairstyle.
function eyesLayer(L, s) {
  const key = `eyes:${L.src}@${q(s)}`;
  let c = rawCache.get(key);
  if (c) return c;
  if (!getImage(L.src)) { requestSource(L.src); return makeCanvas(L.w * s, L.h * s); }
  c = regionCanvas(L.src, L, L, s);
  const m = makeCanvas(c.width, c.height), mc = m.getContext('2d');
  for (const e of L.eyes) {
    mc.save();
    mc.translate((e.x - L.x) * s, (e.y - L.y) * s);
    mc.scale(e.rx * s, e.ry * s);
    const g = mc.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.82, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.fillStyle = g; mc.beginPath(); mc.arc(0, 0, 1, 0, Math.PI * 2); mc.fill();
    mc.restore();
  }
  const ctx = c.getContext('2d');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(m, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  rawCache.set(key, c);
  return c;
}

// A wand is a prop picture, not a registered plate. The handle is the bottom centre.
// rig.wandHold is that hand (the doll's right hand, on the viewer's left). Canvas
// rotation is clockwise, so a negative angle tips the top outward, away from her body.
function wandPlace(data, L) {
  const hold = L.z === 'wand' && data.rig ? data.rig.wandHold : null;
  const rot = hold && hold.deg != null ? hold.deg : (L.rotate || 0);
  if (hold && typeof hold.x === 'number' && typeof hold.y === 'number') {
    return { x: hold.x - L.w / 2, y: hold.y - L.h, rot };
  }
  return { x: L.x, y: L.y, rot: L.rotate || 0 };
}

function drawPlaced(ctx, bmp, place, s, ox, oy) {
  const dx = ox + place.x * s, dy = oy + place.y * s;
  if (!place.rot) {
    ctx.drawImage(bmp, Math.round(dx), Math.round(dy));
    return;
  }
  ctx.save();
  ctx.translate(dx + bmp.width / 2, dy + bmp.height);
  ctx.rotate(place.rot * Math.PI / 180);
  ctx.drawImage(bmp, -bmp.width / 2, -bmp.height);
  ctx.restore();
}

// Draws the look into ctx with the rig frame mapped by (ox, oy, s): rig (x, y) lands on
// canvas (ox + x*s, oy + y*s). With thumb: true repaints come from the tile cache.
// Wands paint last, in front of the doll and her dress, so a rotated handle is not
// clipped by the doll's composite.
export function drawLook(ctx, data, look, ox, oy, s, { stage = false, thumb = false } = {}) {
  selectData(data);
  const cache = thumb ? thumbTint : tintCache;
  const list = layersFor(data, look, { stage });
  // a doll marked cleanBaseHair (see patchLayer): accessories drop the base's hair specks,
  // and what hangs behind her (a cape, long back hair) is laid in behind the finished
  // figure, so clearing the outfit's copy of the base hair never cuts holes in a cape
  const cleanDoll = list.some((e) => e.L.derive === 'patch' && e.L.cleanBaseHair);
  const bmpOf = (L, colour, pattern) => (colour && L.tint ? tinted(L, s, colour, pattern, cache)
    : L.derive === 'changed' ? changedLayer(L, s, cleanDoll)
      : L.derive === 'eyes' ? eyesLayer(L, s)
        : L.derive === 'backHair' ? backHairLayer(L, s) : raw(L.src, L, s));
  const wands = list.filter((e) => e.L.z === 'wand');
  const rest = list.filter((e) => e.L.z !== 'wand');
  const paintWands = () => {
    for (const e of wands) drawPlaced(ctx, bmpOf(e.L, e.colour, e.pattern), wandPlace(data, e.L), s, ox, oy);
  };
  const H = look.hairTint != null && data.rig.hairSample ? hairSource(data, look) : null;
  if (!H && !rest.some((e) => e.L.derive === 'patch')) {
    for (const { L, colour, pattern } of rest) ctx.drawImage(bmpOf(L, colour, pattern), Math.round(ox + L.x * s), Math.round(oy + L.y * s));
    paintWands();
    return;
  }
  // A patch erases as well as paints, so the doll is composed apart from the stage.
  const doll = rest.filter((e) => e.L.z !== 'stage');
  for (const e of rest) if (e.L.z === 'stage') ctx.drawImage(bmpOf(e.L), Math.round(ox + e.L.x * s), Math.round(oy + e.L.y * s));
  const x0 = Math.min(...doll.map((e) => e.L.x)), y0 = Math.min(...doll.map((e) => e.L.y));
  const x1 = Math.max(...doll.map((e) => e.L.x + e.L.w)), y1 = Math.max(...doll.map((e) => e.L.y + e.L.h));
  const buf = makeCanvas((x1 - x0) * s + 2, (y1 - y0) * s + 2);
  const b = buf.getContext('2d');
  const at = (L) => [Math.round((L.x - x0) * s), Math.round((L.y - y0) * s)];
  let hairDone = !H;
  const tintHair = () => { hairDone = true; recolourHair(b, data, look, H, x0, y0, s, buf.width, buf.height); };
  const behind = cleanDoll ? doll.filter((e) => e.L.z === 'wingsBack' || e.L.z === 'backHair') : [];
  for (const e of doll) {
    if (behind.includes(e)) continue;
    if (!hairDone && ACCESSORY_Z.has(e.L.z)) tintHair();
    if (e.L.derive === 'patch') {
      const p = patchLayer(e.L, e.outfit, s);
      const [px, py] = at(e.L);
      b.globalCompositeOperation = 'destination-out';
      b.drawImage(p.erase, px, py);
      b.globalCompositeOperation = 'source-over';
      b.drawImage(p.paint, px, py);
    } else {
      const [px, py] = at(e.L);
      b.drawImage(bmpOf(e.L, e.colour, e.pattern), px, py);
    }
  }
  if (!hairDone) tintHair();
  if (behind.length) {
    b.globalCompositeOperation = 'destination-over';
    for (const e of behind.slice().reverse()) {
      const [px, py] = at(e.L);
      b.drawImage(bmpOf(e.L, e.colour, e.pattern), px, py);
    }
    b.globalCompositeOperation = 'source-over';
  }
  ctx.drawImage(buf, Math.round(ox + x0 * s), Math.round(oy + y0 * s));
  buf.width = 0; buf.height = 0;
  paintWands();
}

// Stage art covers the whole canvas and keeps its floor under the doll's feet.
export function drawStage(ctx, data, stageId, cw, ch, feetY, s) {
  const st = data.items.find((i) => i.id === stageId);
  if (!st) return;
  ctx.fillStyle = st.bg || '#F6D5E6';
  ctx.fillRect(0, 0, cw, ch);
  const rig = data.rig;
  const ss = Math.max(cw / rig.w, ch / rig.h, s);
  let oy = feetY - rig.feetY * ss;
  oy = Math.min(0, Math.max(ch - rig.h * ss, oy));
  const ox = (cw - rig.w * ss) / 2;
  for (const L of st.layers) ctx.drawImage(raw(L.src, L, ss), Math.round(ox + L.x * ss), Math.round(oy + L.y * ss));
}

// Fit the doll box into a w x h area. Returns {s, ox, oy}. She stands on the floor:
// when the area is taller than she needs, the spare height goes above her head, so she
// never floats over the stage.
export function fitDoll(data, w, h, pad = 0) {
  const b = data.rig.dollBox;
  const s = Math.min((w - pad * 2) / b.w, (h - pad * 2) / b.h);
  return { s, ox: (w - b.w * s) / 2 - b.x * s, oy: h - pad - (b.y + b.h) * s };
}

// A tile picture: the look (with the item on) cropped to the item's thumb box.
// fit "height" scales a tall narrow crop to the tile's height so the whole wand shows.
export function drawThumb(ctx, data, look, crop, w, h, { stage = false, fit = 'cover' } = {}) {
  const s = fit === 'height' ? h / crop.h : Math.max(w / crop.w, h / crop.h);
  const ox = (w - crop.w * s) / 2 - crop.x * s, oy = (h - crop.h * s) / 2 - crop.y * s;
  drawLook(ctx, data, look, ox, oy, s, { stage, thumb: true });
}

// The fabric mask of the worn dress, drawn into ctx at the rig mapping, for the
// show-time transformation glitter.
export function drawDressMask(ctx, data, look, ox, oy, s) {
  const dress = data.items.find((i) => i.id === look.dress.id);
  if (!dress) return;
  for (const L of dress.layers) {
    if (L.mask && typeof L.mask === 'object' && L.mask.auto) {
      const key = `amask:${L.src}@${q(s)}`;
      let c = rawCache.get(key);
      if (!c) {
        c = regionCanvas(L.src, L, L, s);
        const img = pixels(c), d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          if (!d[i + 3]) continue;
          d[i + 3] = Math.round(d[i + 3] * autoMaskAlpha(d[i], d[i + 1], d[i + 2], L.y + Math.floor(i / 4 / c.width) / s, L.mask));
        }
        c.getContext('2d').putImageData(img, 0, 0);
        rawCache.set(key, c);
      }
      ctx.drawImage(c, Math.round(ox + L.x * s), Math.round(oy + L.y * s));
      continue;
    }
    const m = L.mask ? (typeof L.mask === 'string' ? { ...L, src: L.mask } : L.mask) : L;
    ctx.drawImage(raw(m.src, m, s), Math.round(ox + m.x * s), Math.round(oy + m.y * s));
  }
}

export function shadeSwatchColour(hex) { return hexToRgb(hex); }
