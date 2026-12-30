/* shape.js: the doll's surface as plain numbers. Doll and hair both use it, so they agree. No three, no DOM. */
const HX = 0.87, HY = 1, HZ = 0.9;
export const sstep = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* [x, y, sx, sy, height] on the unit head, placed where the painted face puts each feature. */
const SCULPT = [
  [0, -0.19, 0.05, 0.12, 0.05], [0, -0.33, 0.07, 0.06, 0.075],
  [-0.075, -0.37, 0.04, 0.035, 0.03], [0.075, -0.37, 0.04, 0.035, 0.03],
  [-0.33, 0.2, 0.17, 0.06, 0.03], [0.33, 0.2, 0.17, 0.06, 0.03],
  [-0.36, -0.05, 0.13, 0.09, -0.025], [0.36, -0.05, 0.13, 0.09, -0.025],
  [-0.46, -0.33, 0.15, 0.12, 0.04], [0.46, -0.33, 0.15, 0.12, 0.04],
  [0, -0.6, 0.12, 0.036, 0.035], [0, -0.675, 0.1, 0.042, 0.04],
  [0, -0.745, 0.08, 0.025, -0.015], [0, -0.87, 0.14, 0.08, 0.05],
  [-0.76, 0.15, 0.12, 0.16, -0.025], [0.76, 0.15, 0.12, 0.16, -0.025]
];
/* A point of the unit sphere -> its place on the sculpted head. */
function sculpt(x, y, z) {
  let d = 0;
  if (z > 0) {
    for (const [cx, cy, sx, sy, h] of SCULPT) d += h * Math.exp(-((x - cx) ** 2 / (2 * sx * sx) + (y - cy) ** 2 / (2 * sy * sy)));
    d *= sstep(z, 0.05, 0.4);
  } else d = 0.05 * sstep(-z, 0, 0.8) * sstep(y, -0.2, 0.3);
  const k = 1 + d, t = y < 0 ? sstep(-y, 0, 1) : 0;
  return [x * k * (1 - 0.15 * t) * HX, y * k * HY, z * k * (z < 0 ? 1 - 0.06 * t : 1) * HZ];
}
/* Distance from the centre to the skin in a world direction. The jaw shifts directions a
   little, so the matching sphere point is found by a few correction steps. */
export function headRadius(dir) {
  let x = dir.x / HX, y = dir.y / HY, z = dir.z / HZ, n = Math.hypot(x, y, z) || 1;
  x /= n; y /= n; z /= n;
  let p = sculpt(x, y, z), r = Math.hypot(p[0], p[1], p[2]);
  for (let i = 0; i < 6; i++) {
    x += (dir.x - p[0] / r) / HX; y += (dir.y - p[1] / r) / HY; z += (dir.z - p[2] / r) / HZ;
    n = Math.hypot(x, y, z) || 1; x /= n; y /= n; z /= n;
    p = sculpt(x, y, z); r = Math.hypot(p[0], p[1], p[2]);
  }
  return r;
}
/* Half widths of neck, shoulders and bust. */
export function bodyRadius(y) {
  const d = -y;
  return {
    x: 0.25 + 0.04 * sstep(d, 0.95, 1.2) + 0.74 * sstep(d, 1.1, 1.66) + 0.17 * sstep(d, 1.55, 2.1) + 0.1 * sstep(d, 2, 3),
    z: 0.245 + 0.035 * sstep(d, 0.95, 1.2) + 0.3 * sstep(d, 1.14, 1.75) + 0.17 * sstep(d, 1.5, 2.1) + 0.08 * sstep(d, 2, 3)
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
  return 0.56 - 0.1 * sstep(a, 0, 0.7) - 0.4 * sstep(a, 0.7, 1.3) - 0.53 * sstep(a, 1.35, 2.3);
}
export const HAIRLINE = dir => dir.y >= hairlineY(Math.atan2(dir.x, dir.z));
