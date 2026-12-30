/* shape.js: the doll's surface as plain numbers. Doll and hair both use it, so they agree. No three, no DOM. */
export const sstep = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* Half the width of the painted head at 41 heights, crown (y 1) to chin (y -1). Read from the painting
   itself (tools/make-head.py), so the paint always fits the head. */
const OUTLINE = [0, 0.288, 0.403, 0.483, 0.549, 0.603, 0.647, 0.685, 0.718, 0.746, 0.769, 0.788, 0.803, 0.816, 0.826, 0.833, 0.836, 0.839, 0.838, 0.834, 0.827, 0.818, 0.811, 0.806, 0.8, 0.792, 0.782, 0.771, 0.757, 0.742, 0.724, 0.706, 0.685, 0.665, 0.639, 0.607, 0.566, 0.51, 0.434, 0.356, 0];
const wide = y => { const t = Math.max(0, Math.min(40, (1 - y) * 20)), i = Math.min(39, Math.floor(t)); return OUTLINE[i] + (OUTLINE[i + 1] - OUTLINE[i]) * (t - i); };
/* Soft hills on the front, straight towards us: [x, y, sx, sy, height] - nose, lips, chin, cheeks, eye hollows. */
const HILLS = [
  [0, -0.4, 0.085, 0.07, 0.115], [0, -0.25, 0.06, 0.12, 0.03], [0, -0.655, 0.16, 0.045, 0.03], [0, -0.88, 0.16, 0.08, 0.02],
  [-0.42, -0.5, 0.17, 0.15, 0.035], [0.42, -0.5, 0.17, 0.15, 0.035], [-0.35, -0.14, 0.15, 0.1, -0.02], [0.35, -0.14, 0.15, 0.1, -0.02]
];
/* How far the head reaches forwards or backwards at a height. The face is rounder than a ball low down. */
const deep = (y, front) => front ? 0.86 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y + 0.04) / 1.04, 2.5)), 0.5) + 0.02
  : 0.93 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y - 0.1) / (y > 0.1 ? 0.9 : 1.09), y > 0.1 ? 2.2 : 1.75)), y > 0.1 ? 0.55 : 0.72);
/* Distance from the centre to the skin in a world direction. */
export function headRadius(dir) {
  const n = Math.hypot(dir.x, dir.y, dir.z) || 1, dx = dir.x / n, dy = dir.y / n, dz = dir.z / n, front = dz >= 0;
  let lo = 0.2, hi = 1.25;
  for (let i = 0; i < 26; i++) {      // inside or outside the head? close in on the skin
    const r = (lo + hi) / 2, x = r * dx, y = r * dy, z = r * dz;
    let inside = false;
    if (Math.abs(y) < 1) {
      const w = Math.max(1e-4, wide(y)), side = Math.abs(x) / w;
      if (side < 1) {
        let far = Math.max(0, deep(y, front)) * Math.pow(1 - Math.pow(side, 2.2), 0.5);
        if (front) { let h = 0; for (const [cx, cy, sx, sy, a] of HILLS) h += a * Math.exp(-((x - cx) ** 2 / (2 * sx * sx) + (y - cy) ** 2 / (2 * sy * sy))); far += h * sstep(far, 0.1, 0.5); }
        inside = Math.abs(z) < far;
      }
    }
    if (inside) lo = r; else hi = r;
  }
  return (lo + hi) / 2;
}
/* Half widths of neck, shoulders and bust. */
export function bodyRadius(y) {
  const d = -y;
  return {
    x: 0.285 + 0.02 * sstep(d, 0.95, 1.2) + 0.74 * sstep(d, 1.1, 1.66) + 0.17 * sstep(d, 1.55, 2.1) + 0.1 * sstep(d, 2, 3),
    z: 0.27 + 0.02 * sstep(d, 0.95, 1.2) + 0.3 * sstep(d, 1.14, 1.75) + 0.17 * sstep(d, 1.5, 2.1) + 0.08 * sstep(d, 2, 3)
  };
}
/* The part of the front that hair never crosses. */
export const FACE_OVAL = { z: 0.05, ax: 0.76, ay: 0.75, cy: -0.14 };
export function faceOvalContains(p) {
  return p.z > FACE_OVAL.z && (p.x / FACE_OVAL.ax) ** 2 + ((p.y - FACE_OVAL.cy) / FACE_OVAL.ay) ** 2 < 1;
}
/* Lowest hair height (unit direction) at an angle from the front, 0..PI. */
export function hairlineY(a) {
  a = Math.abs(a);
  return 0.56 - 0.1 * sstep(a, 0, 0.7) - 0.4 * sstep(a, 0.7, 1.3) - 0.55 * sstep(a, 1.6, 2.5);
}
export const HAIRLINE = dir => dir.y >= hairlineY(Math.atan2(dir.x, dir.z));
