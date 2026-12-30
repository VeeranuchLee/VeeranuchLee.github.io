/* style.js: where each lock goes in every hairstyle. Pure numbers.
   A lock first lies along the scalp to the gathering point, then follows the tail. */
import { headRadius, sstep } from './shape.js?v=a063c83cd-20261230135218';
export const STYLES = ['loose', 'wavy', 'curly', 'ponytail', 'pigtails', 'braid', 'bun'];
const TAIL = { ponytail: 2.3, pigtails: 1.95, braid: 2.0, bun: 1.7 };
const PI2 = Math.PI * 2;
export function gatherPoint(style, side) {
  if (style === 'ponytail') return [0, 0.98, -0.6];
  if (style === 'pigtails') return [side * 0.98, -0.06, -0.3];
  if (style === 'bun') return [0, 1.02, -0.42];
  return [0.5, -0.56, -0.74];
}
/* The braid runs from the nape over her left shoulder and down the front. */
const AX = [[0.5, -0.56, -0.74], [0.8, -1.0, -0.34], [0.86, -1.36, 0.2], [0.72, -1.74, 0.68], [0.62, -2.2, 0.86], [0.58, -2.8, 0.9]];
const AD = [0]; for (let i = 1; i < AX.length; i++) AD[i] = AD[i - 1] + Math.hypot(AX[i][0] - AX[i - 1][0], AX[i][1] - AX[i - 1][1], AX[i][2] - AX[i - 1][2]);
export function braidAxis(d, out) {
  let i = 0; while (i < AX.length - 2 && d > AD[i + 1]) i++;
  const f = Math.max(0, (d - AD[i]) / (AD[i + 1] - AD[i])), P = k => AX[Math.max(0, Math.min(AX.length - 1, k))];
  for (let c = 0; c < 3; c++) {
    const a = P(i - 1)[c], b = P(i)[c], e = P(i + 1)[c], g = P(i + 2)[c];
    out[c] = f > 1 ? e + (e - b) * (f - 1) : 0.5 * (2 * b + (e - a) * f + (2 * a - 5 * b + 4 * e - g) * f * f + (3 * b - a - 3 * e + g) * f * f * f);
  }
  return out;
}
/* Strand k (0,1,2) at distance d: [sideways, outwards] from the braid's axis. */
export function braidStrand(k, d) {
  const w = d * PI2 / 0.95 + k * PI2 / 3, on = sstep(d, 0, 0.2) * (1 - sstep(d, 1.5, 1.7));
  return [0.16 * Math.sin(w) * on, 0.095 * Math.sin(2 * w) * on];
}
const a0 = [0, 0, 0], a1 = [0, 0, 0];
export function tailPoint(style, L, d, out) {
  const g = gatherPoint(style, L.side), ang = L.ang ?? L.phase * 7, q = L.fill ?? 0.7;
  if (style === 'braid') {
    braidAxis(d, out); braidAxis(Math.max(0, d - 0.02), a0); braidAxis(d + 0.02, a1);
    let tx = a1[0] - a0[0], ty = a1[1] - a0[1], tz = a1[2] - a0[2], n = Math.hypot(tx, ty, tz) || 1; tx /= n; ty /= n; tz /= n;
    let nx = out[0], ny = 0.25, nz = out[2] + 0.25; const k = nx * tx + ny * ty + nz * tz; nx -= k * tx; ny -= k * ty; nz -= k * tz;
    n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, [e1, e2] = braidStrand(L.strand, d);
    const rho = q * (0.095 * sstep(d, 0, 0.2) * (1 - 0.6 * sstep(d, 1.5, 1.68)) + 0.13 * sstep(d, 1.72, 2.05));
    const u = e1 + Math.cos(ang) * rho, v = e2 + 0.1 * sstep(d, 0, 0.3) + Math.sin(ang) * rho * 0.8;
    out[0] += bx * u + nx * v; out[1] += by * u + ny * v; out[2] += bz * u + nz * v; return out;
  }
  if (style === 'bun') {
    const on = sstep(d, 0, 0.35), w = ang + d * 4.2, R = 0.35 - 0.05 * (1 - q), pol = 0.5 + 1.75 * (0.5 - 0.5 * Math.cos(d * 1.9 + q * 6));
    const ex = Math.sin(pol) * Math.cos(w) * R, ey = Math.sin(pol) * Math.sin(w) * R, ez = Math.cos(pol) * R + 0.17;
    /* axis (0, .92, -.39), and two directions across it */
    out[0] = g[0] + ex * on; out[1] = g[1] + (ey * 0.39 + ez * 0.92) * on; out[2] = g[2] + (ey * 0.92 - ez * 0.39) * on; return out;
  }
  const e = 1 - Math.exp(-2.4 * d);
  const rho = q * (style === 'ponytail' ? 0.27 : 0.21) * sstep(d, 0, 0.75) * (1 - 0.45 * sstep(d, 1.1, 2.3)), swing = 0.05 * Math.sin(d * 2.6) * sstep(d, 0.3, 1);
  if (style === 'ponytail') {
    out[0] = swing + Math.cos(ang) * rho * 1.15; out[1] = g[1] + 0.95 * e * Math.exp(-0.9 * d) - (d - 0.36 * e) * 0.95; out[2] = g[2] - 0.95 * e + 0.12 * sstep(d, 0.9, 2.2) + Math.sin(ang) * rho * 0.8;
  } else {
    out[0] = g[0] + L.side * (0.3 * e - 0.16 * sstep(d, 0.8, 2)) + Math.cos(ang) * rho; out[1] = g[1] - (d - 0.24 * e); out[2] = g[2] + 0.62 * sstep(d, 0.1, 1.7) + swing + Math.sin(ang) * rho * 0.9;
  }
  return out;
}
/* The styled place of lock L at arc length s, given its loose place b. */
export function targetAt(style, L, s, b, out) {
  out[0] = b[0]; out[1] = b[1]; out[2] = b[2];
  if (style === 'loose') return out;
  if (style === 'wavy' || style === 'curly') {
    const curl = style === 'curly', from = Math.max(0.3, (L.sLeave ?? 1) - 0.35), amp = (curl ? 0.1 : 0.085) * sstep(s, from, from + 0.7);
    const w = s * PI2 / (curl ? 0.56 : 1.05) + L.phase * (curl ? 3 : 1), h = Math.hypot(b[0], b[2]) || 1, rx = b[0] / h, rz = b[2] / h;
    const u = Math.sin(w) * amp, v = (Math.cos(w) + 1) * amp * (curl ? 0.95 : 0.4);
    out[0] += rz * u * L.side + rx * v; out[2] += -rx * u * L.side + rz * v; return out;
  }
  const g = gatherPoint(style, L.side), r = L.root || { x: 0.3, y: 0.6, z: -0.5 }, rl = Math.hypot(r.x, r.y, r.z), gl = Math.hypot(g[0], g[1], g[2]);
  const cos = Math.max(-1, Math.min(1, (r.x * g[0] + r.y * g[1] + r.z * g[2]) / (rl * gl))), th = Math.acos(cos), lay = Math.max(0.12, th * 1.02);
  const f0 = L.full ?? 3, m = Math.max(1, (lay + 1) / f0), len = (L.len ?? 3) * m, full = f0 * m, keep = sstep(len, lay + 0.05, lay + 0.4);      // cut too short to reach: it stays loose
  let x, y, z; s *= m;                      // hair from the far side reaches too
  if (s < lay) {
    const f = s / lay, sn = Math.sin(th), A = sn < 1e-3 ? 1 - f : Math.sin((1 - f) * th) / sn, B = sn < 1e-3 ? f : Math.sin(f * th) / sn;
    x = r.x / rl * A + g[0] / gl * B; y = r.y / rl * A + g[1] / gl * B; z = r.z / rl * A + g[2] / gl * B;
    const n = Math.hypot(x, y, z) || 1; x /= n; y /= n; z /= n;
    const R = (headRadius({ x, y, z }) + 0.02 + (0.03 + 0.022 * (L.layer || 0)) * sstep(s, 0, 0.45)) * (1 - sstep(f, 0.8, 1)) + gl * sstep(f, 0.8, 1); x *= R; y *= R; z *= R;
  } else { const p = tailPoint(style, L, (s - lay) / Math.max(0.3, full - lay) * TAIL[style], [0, 0, 0]); x = p[0]; y = p[1]; z = p[2]; }
  out[0] += (x - b[0]) * keep; out[1] += (y - b[1]) * keep; out[2] += (z - b[2]) * keep; return out;
}
