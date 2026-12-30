/* hair.js: about a hundred wide, soft-ended locks over a smooth cap, all in one mesh.
   Each lock keeps a comb line made once at the start; cutting only shortens how much shows. */
import * as THREE from '../vendor/three.module.min.js?v=3c05e7841-20261230221255';
import { bodyRadius, FACE_OVAL, HAIRLINE, headRadius, hairlineY, sstep } from './shape.js?v=3c05e7841-20261230221255';
import { STYLES, targetAt, gatherPoint, braidAxis } from './style.js?v=3c05e7841-20261230221255';
import { colourByName, COLOURS } from './colours.js?v=3c05e7841-20261230221255';

const RINGS = 40, RADIAL = 6, VPL = RINGS * RADIAL + 2, STEP = 0.03, MIN_LEN = 0.55, END_Y = -2.2, FRINGE_MIN = 0.4;
const HS = [0.87, 1, 0.9];
const _base = [0, 0, 0], _o = [0, 0, 0], _p = [0, 0, 0];
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

/* Keep a hair point off the head, the face, the neck and the shoulders. */
function pushOut(o, layer, side, lift = 1) {
  const qx = o[0] / HS[0], qy = o[1] / HS[1], qz = o[2] / HS[2], r = Math.hypot(qx, qy, qz) || 1e-6, rc = 1.05 + (0.025 + 0.026 * layer) * lift;
  if (r < rc) { const k = rc / r; o[0] *= k; o[1] *= k; o[2] *= k; }
  if (o[2] > FACE_OVAL.z) {
    const ey = (o[1] - FACE_OVAL.cy) / (FACE_OVAL.ay + 0.02 + 0.015 * layer);
    if (Math.abs(ey) < 1) { const tx = (FACE_OVAL.ax + 0.02 + 0.02 * layer) * Math.sqrt(1 - ey * ey), s = Math.abs(o[0]) > 0.3 ? Math.sign(o[0]) : side; if (o[0] * s < tx) o[0] = s * tx; }
  }
  if (o[1] < -0.72) {
    const b = bodyRadius(o[1]), m = 0.05 + 0.028 * layer + 0.1 * sstep(-o[1], 1.2, 1.5), ax = b.x + m, az = b.z + m, e = Math.hypot(o[0] / ax, o[2] / az);
    if (e < 1) { if (e < 1e-4) o[2] = -az; else { o[0] /= e; o[2] /= e; } }
  }
}
function combAt(L, s, out) {
  const cum = L.cum; let lo = 0, hi = cum.length - 1;
  if (s >= cum[hi]) return out.copy(L.pts[hi]);
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  return out.copy(L.pts[lo]).lerp(L.pts[hi], (s - cum[lo]) / Math.max(cum[hi] - cum[lo], 1e-6));
}
/* A lock starts narrow, sunk in the cap, so no blunt end shows. */
const rootTaper = t => 0.25 + 0.75 * sstep(t, 0, 0.1) + 0.15 * sstep(t, 0.35, 0.7);
/* A flat, rounded ribbon along the centres; its flat side faces away from the doll. */
const _T = new THREE.Vector3(), _N = new THREE.Vector3(), _B = new THREE.Vector3(), _Q = new THREE.Vector3();
function writeTube(cs, rings, radiusAt, P, N, baseVert) {
  const fr = { t0: [0, 0, 0], t1: [0, 0, 0], w0: 0, w1: 0 };
  for (let r = 0; r < rings; r++) {
    const c = cs[r]; _T.subVectors(cs[Math.min(r + 1, rings - 1)], cs[Math.max(r - 1, 0)]);
    if (_T.lengthSq() < 1e-10) _T.set(0, -1, 0); _T.normalize();
    _N.set(c.x, Math.max(0, c.y + 0.25), c.z); _N.addScaledVector(_T, -_N.dot(_T));
    if (_N.lengthSq() < 0.01) { if (r) _N.copy(_Q).addScaledVector(_T, -_Q.dot(_T)); else _N.set(_T.y, -_T.x, 0.3).addScaledVector(_T, -0.3 * _T.z); }
    _N.normalize(); if (r) { _N.lerp(_Q, 0.45).addScaledVector(_T, -_N.dot(_T)); if (_N.lengthSq() < 1e-6) _N.copy(_Q); _N.normalize(); } _Q.copy(_N);
    _B.crossVectors(_T, _N).normalize();
    const w = radiusAt(r / (rings - 1)), h = w * 0.42;
    for (let j = 0; j < RADIAL; j++) {
      const a = j / RADIAL * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), o = (baseVert + r * RADIAL + j) * 3;
      let nx = _N.x * ca * 1.5 + _B.x * sa, ny = _N.y * ca * 1.5 + _B.y * sa, nz = _N.z * ca * 1.5 + _B.z * sa; const n = Math.hypot(nx, ny, nz) || 1;
      P[o] = c.x + _N.x * ca * h + _B.x * sa * w; P[o + 1] = c.y + _N.y * ca * h + _B.y * sa * w; P[o + 2] = c.z + _N.z * ca * h + _B.z * sa * w;
      N[o] = nx / n; N[o + 1] = ny / n; N[o + 2] = nz / n;
    }
    if (!r) { fr.t0 = [_T.x, _T.y, _T.z]; fr.w0 = h; } if (r === rings - 1) { fr.t1 = [_T.x, _T.y, _T.z]; fr.w1 = h; }
  }
  return fr;
}
/* Fine light and dark strands, drawn once. */
function strandTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 256, 256); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 210; i++) { const v = 218 + Math.round(rnd() * 37), x = rnd() * 256; g.strokeStyle = `rgba(${v},${v},${v},.7)`; g.lineWidth = 0.6 + rnd() * 2; for (const o of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + o, 0); g.bezierCurveTo(x + o + 5, 85, x + o - 5, 170, x + o, 256); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Hair {
  constructor(_three, renderer) {
    this.object = new THREE.Group(); this.object.name = 'hair';
    this.style = this.prevStyle = 'loose'; this.blend = 1; this.lenAnim = null;
    const first = COLOURS[0]; this.colourName = first.name; this.base = first.base; this.light = first.light; this.dark = first.dark; this.tip = null;
    const map = renderer ? strandTexture() : null;
    this.material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.3, map, bumpMap: map, bumpScale: 0.6, envMapIntensity: 0.8, side: THREE.DoubleSide });
    this.buildLocks(); this.buildCap(); this.buildMesh(); this.buildFringe(); this.buildExtras(); this.paintColours(); this.rebuildAll();
  }
  get lockCount() { return this.locks.length; }
  get triangleCount() { return (this.geo.index.count + this.capGeo.index.count) / 3; }

  buildLocks() {
    let seed = 1224; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const N = 190, gold = Math.PI * (3 - Math.sqrt(5)); this.locks = []; let k = 0;
    for (let i = 0; i < N; i++) {
      const y = 1 - i / (N - 1) * 2, rr = Math.sqrt(1 - y * y), x = Math.cos(gold * i) * rr, z = Math.sin(gold * i) * rr;
      if (x < 0.035 || !HAIRLINE({ x, y: y - 0.05, z })) continue;
      const layer = y > 0.62 ? 2 : y > 0.2 ? 1 : 0, r0 = 0.125 + rnd() * 0.03, shade = 0.93 + rnd() * 0.12, endY = END_Y + (rnd() - 0.5) * 0.12, jit = rnd() * 0.4, fill = 0.35 + 0.65 * Math.sqrt(rnd());
      for (const side of [1, -1]) this.locks.push(this.makeLock(new THREE.Vector3(side * x, y, z), side, layer, { r0, shade, endY, jit, fill, ang: gold * k, strand: k++ % 3 }));
    }
  }
  makeLock(root, side, layer, q) {
    const o = [root.x * HS[0], root.y * HS[1], root.z * HS[2]]; pushOut(o, layer, side, 0);
    const p = new THREE.Vector3(...o), n = new THREE.Vector3(root.x / HS[0], root.y, root.z / HS[2]).normalize(), pts = [p.clone()], prev = new THREE.Vector3();
    const front = sstep(root.z, -0.35, 0.25), d = new THREE.Vector3(side * (0.12 + 0.75 * front), -0.55, root.z > 0.1 ? -0.4 : -0.12);
    d.addScaledVector(n, -d.dot(n)).normalize(); let sLeave = 0;
    for (let i = 0; i < 260 && p.y > q.endY; i++) {
      prev.copy(p); d.multiplyScalar(0.86); d.y -= 0.14; d.normalize(); p.addScaledVector(d, STEP);
      o[0] = p.x; o[1] = p.y; o[2] = p.z; pushOut(o, layer, side, sstep(i * STEP, 0, 0.45)); p.set(o[0], o[1], o[2]);
      d.subVectors(p, prev); if (d.lengthSq() < 1e-8) d.set(0, -1, 0); d.normalize(); pts.push(p.clone()); if (!sLeave && p.y < -0.25) sLeave = pts.length * STEP;
    }
    /* Ease out the small corners the collisions leave. */
    for (let pass = 0; pass < 6; pass++) for (let i = 1; i < pts.length - 1; i++) { tmpA.addVectors(pts[i - 1], pts[i + 1]).multiplyScalar(0.5); pts[i].lerp(tmpA, 0.5); }
    const cum = new Float32Array(pts.length); for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + pts[i].distanceTo(pts[i - 1]);
    const full = cum[cum.length - 1];
    return { root, side, layer, pts, cum, full, len: full, minLen: Math.min(MIN_LEN, full * 0.4), sLeave: sLeave || 1, phase: Math.abs(Math.atan2(root.x, root.z)) * 1.6 + root.y * 2 + q.jit, swayA: 0, swayT: 0, swayX: 0, swayY: 0, swayZ: 0, ...q };
  }
  /* A smooth shell from the crown to the hairline, with a soft groove at the parting. */
  buildCap() {
    const A = 72, R = 26, pos = [], uv = [], idx = [], shade = [];
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) {
      const a = j / A * Math.PI * 2 - Math.PI, low = Math.acos(Math.max(-1, Math.min(1, hairlineY(a) - 0.02))), t = low * i / R;
      const x = Math.sin(t) * Math.sin(a), y = Math.cos(t), z = Math.sin(t) * Math.cos(a), part = Math.exp(-((x / 0.035) ** 2)) * sstep(z, -0.5, -0.1);
      const r = headRadius({ x, y, z }) + (0.052 + 0.03 * sstep(y, 0.7, 0.98)) * (1 - sstep(i / R, 0.86, 1)) + 0.004 - 0.026 * part;
      pos.push(x * r, y * r, z * r); uv.push(Math.abs(a) * 5, t * 1.2); shade.push(0.97 - 0.2 * part);
      if (i < R && j < A) { const v = i * (A + 1) + j; idx.push(v, v + A + 1, v + 1, v + 1, v + A + 1, v + A + 2); }
    }
    const g = this.capGeo = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.computeVertexNormals();
    this.capShade = shade; this.cap = new THREE.Mesh(g, this.material); this.object.add(this.cap);
  }
  buildMesh() {
    const n = this.locks.length, V = n * VPL, idx = [], uv = new Float32Array(V * 2); this.pos = new Float32Array(V * 3); this.nrm = new Float32Array(V * 3); this.col = new Float32Array(V * 3);
    for (let i = 0; i < n; i++) {
      const b = i * VPL, tip = b + RINGS * RADIAL, root = tip + 1, last = b + (RINGS - 1) * RADIAL;
      for (let r = 0; r < RINGS; r++) for (let j = 0; j < RADIAL; j++) {
        const a = b + r * RADIAL + j, c = b + r * RADIAL + (j + 1) % RADIAL; uv[a * 2] = Math.abs(j - 3) / 3 * 0.55 + i * 0.137; uv[a * 2 + 1] = r / RINGS * 2.5;
        if (r < RINGS - 1) idx.push(a, c, a + RADIAL, c, c + RADIAL, a + RADIAL);
      }
      for (let j = 0; j < RADIAL; j++) { const k = (j + 1) % RADIAL; idx.push(last + j, last + k, tip, b + k, b + j, root); }
      uv[tip * 2] = uv[root * 2] = i * 0.137; uv[tip * 2 + 1] = 2.5;
    }
    const g = this.geo = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -0.7, 0), 4); g.boundingBox = null;
    this.locksMesh = new THREE.Mesh(g, this.material); this.locksMesh.frustumCulled = false; this.locksMesh.castShadow = true; this.object.add(this.locksMesh);
    this.centres = this.locks.map(() => Array.from({ length: RINGS }, () => new THREE.Vector3()));
  }

  /* A soft curtain fringe: strands from the parting that sweep over the forehead to the temples.
     Styles leave it alone; scissors and colours reach it. */
  buildFringe() {
    const K = 8, R = 26, per = R * RADIAL, n = K * 2, pos = new Float32Array(n * per * 3), nrm = new Float32Array(n * per * 3), idx = [], uv = new Float32Array(n * per * 2);
    this.fringeShade = []; this.fringeLine = []; this.fringeW = []; this.fringeLen = new Array(n).fill(1);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2) / (K - 1), cs = [];
      const x1 = 0.24 + 0.52 * k, y1 = 0.37 - 0.46 * k * k, z0 = 0.2 + 0.3 * (1 - k);
      for (let r = 0; r < R; r++) {
        const t = r / (R - 1), e = sstep(t, 0, 1), out = 1 - Math.pow(1 - t, 1.7);
        let x = side * (0.03 + (x1 - 0.03) * (0.55 * e + 0.45 * out)), y = 0.94 + (y1 - 0.94) * Math.pow(t, 1.25), z = z0 + (Math.sqrt(Math.max(0.05, 1 - x1 * x1 - y1 * y1)) - z0) * Math.sin(t * Math.PI / 2);
        const l = Math.hypot(x, y, z), d = { x: x / l, y: y / l, z: z / l }, rad = headRadius(d) + 0.045 + 0.075 * sstep(t, 0, 0.3) - 0.03 * sstep(t, 0.7, 1) * (1 - k) + 0.014 * ((k * 7) & 1);
        cs.push(new THREE.Vector3(d.x * rad, d.y * rad, d.z * rad));
      }
      const w = 0.15 - 0.02 * k;
      this.fringeLine.push(cs); this.fringeW.push(w);
      this.fringeShade.push(0.95 + 0.05 * ((i * 7) % 3));
      for (let r = 0; r < R; r++) for (let j = 0; j < RADIAL; j++) {
        const a = i * per + r * RADIAL + j, c = i * per + r * RADIAL + (j + 1) % RADIAL; uv[a * 2] = Math.abs(j - 3) / 3 * 0.5 + i * 0.171; uv[a * 2 + 1] = r / R * 1.4;
        if (r < R - 1) idx.push(a, c, a + RADIAL, c, c + RADIAL, a + RADIAL);
      }
    }
    const g = this.fringeGeo = new THREE.BufferGeometry(); g.setIndex(idx); this.fringeRings = R;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * per * 3), 3));
    this.fringe = new THREE.Mesh(g, this.material); this.fringe.castShadow = true; this.object.add(this.fringe);
    for (let i = 0; i < n; i++) this.rebuildFringe(i);
  }
  /* A point of fringe strand i, u from 0 (parting) to 1 (its uncut end). */
  fringePoint(i, u, out) {
    const cs = this.fringeLine[i], x = Math.max(0, Math.min(1, u)) * (cs.length - 1), k = Math.min(cs.length - 2, Math.floor(x));
    return out.copy(cs[k]).lerp(cs[k + 1], x - k);
  }
  rebuildFringe(i) {
    const R = this.fringeRings, f = this.fringeLen[i], w = this.fringeW[i], cs = []; for (let r = 0; r < R; r++) cs.push(this.fringePoint(i, f * r / (R - 1), new THREE.Vector3()));
    writeTube(cs, R, t => Math.max(0.006, w * (0.35 + 0.65 * sstep(t * f, 0, 0.25)) * (1 - 0.8 * sstep(t, f < 1 ? 0.8 : 0.7, 1))), this.fringeGeo.attributes.position.array, this.fringeGeo.attributes.normal.array, i * R * RADIAL);
    this.fringeGeo.attributes.position.needsUpdate = true; this.fringeGeo.attributes.normal.needsUpdate = true; this.fringeGeo.boundingSphere = null; this.fringeGeo.boundingBox = null;
  }
  fringeAt(point, reach) {
    const q = this.object.worldToLocal(point.clone()), p = new THREE.Vector3(), out = [];
    this.fringeLen.forEach((f, i) => { let best = reach, at = -1; for (let k = 1; k <= 26; k++) { const u = f * k / 26, d = this.fringePoint(i, u, p).distanceTo(q); if (d < best) { best = d; at = u; } } if (at > 0) out.push({ i, f: Math.min(at, f - 0.05) }); });
    return out;
  }
  cutFringe(i, f) {                        // the falling piece, or null when it cannot get shorter
    const from = this.fringeLen[i], to = Math.max(FRINGE_MIN, f); if (to >= from - 1e-3) return null;
    const cs = []; for (let r = 0; r < 8; r++) cs.push(this.fringePoint(i, to + (from - to) * r / 7, new THREE.Vector3()));
    this.fringeLen[i] = to; this.rebuildFringe(i);
    const C = this.fringeGeo.attributes.color.array, o = (i * this.fringeRings + this.fringeRings - 3) * RADIAL * 3;
    return this.tubeMesh(cs, this.fringeW[i], (r, j, c) => C[o + c]);
  }

  /* Where to cut lock i so that nothing of it hangs below height y: a fraction of its full
     length, or null when it already ends above. Follows the hanging end, so a ponytail works too. */
  fractionAtHeight(i, y) {
    const L = this.locks[i], p = new THREE.Vector3(), N = 36; let cut = null;
    for (let k = N; k >= 1; k--) {
      const s = L.len * k / N;
      if (this.lockPoint(L, s, p).y >= y) break;
      cut = s;
    }
    return cut === null ? null : cut / L.full;
  }
  /* The strands a pair of scissors at `point` (world space) can reach: [{ i, f }], f the
     fraction of the full length where each one passes the blades. */
  strandsAt(point, reach) {
    const q = this.object.worldToLocal(point.clone()), p = new THREE.Vector3(), out = [], N = 32;
    for (let i = 0; i < this.locks.length; i++) {
      const L = this.locks[i]; let best = reach, at = -1;
      for (let k = 1; k <= N; k++) { const s = L.len * k / N, d = this.lockPoint(L, s, p).distanceTo(q); if (d < best) { best = d; at = s; } }
      if (at > 0) out.push({ i, d: best, f: Math.min(at, L.len - 0.08) / L.full });   // at the very end it still takes a little off
    }
    return out;
  }
  get canGrow() { return this.locks.some(L => L.full - L.len > 1e-3) || this.fringeLen.some(f => f < 0.999); }

  buildExtras() {
    this.extras = new THREE.Group();
    this.object.add(this.extras);
    const pink = new THREE.MeshPhysicalMaterial({ color: 0xff7fb8, roughness: 0.25, clearcoat: 0.5, clearcoatRoughness: 0.15 });
    const white = new THREE.MeshPhysicalMaterial({ color: 0xfff4fa, roughness: 0.3, clearcoat: 0.5 });
    const torus = (r, t, m) => new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 32), m);
    this.scrunchie = torus(0.15, 0.055, pink);
    this.tieL = torus(0.095, 0.032, pink);
    this.tieR = torus(0.095, 0.032, pink);
    this.braidTie = torus(0.10, 0.034, white);
    this.bunBand = torus(0.28, 0.04, pink);
    [this.scrunchie, this.tieL, this.tieR, this.braidTie, this.bunBand].forEach(m => { m.visible = false; this.extras.add(m); });
    this.placeExtras();
  }

  placeExtras() {
    const S = this.style;
    [this.scrunchie, this.tieL, this.tieR, this.braidTie, this.bunBand].forEach(m => { m.visible = false; });
    const face = (mesh, pos, axis) => {
      mesh.visible = true;
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(axis[0], axis[1], axis[2]).normalize());
    };
    if (S === 'ponytail') {
      const g = gatherPoint('ponytail', 1);
      face(this.scrunchie, [g[0], g[1] + 0.05, g[2] - 0.05], [0, 0.72, -0.7]);
    } else if (S === 'pigtails') {
      for (const side of [1, -1]) {
        const g = gatherPoint('pigtails', side);
        face(side > 0 ? this.tieR : this.tieL, [g[0], g[1] - 0.04, g[2]], [side * 0.9, -0.8, 0.25]);
      }
    } else if (S === 'braid') {
      const a = braidAxis(1.7, [0, 0, 0]);
      face(this.braidTie, a, [0, -1, 0.2]);
    } else if (S === 'bun') {
      face(this.bunBand, [0, 1.07, -0.44], [0, 0.92, -0.39]);
    }
  }

  /* Vertex colours carry the whole tint (material colour stays white): dark at the root,
     base, lighter toward the tips, dip-dye tips, per-lock shade and a lighter crown band. */
  paintColours() {
    const cb = new THREE.Color(this.base), cl = new THREE.Color(this.light), cd = new THREE.Color(this.dark);
    const ct = this.tip ? new THREE.Color(this.tip) : null, tmp = new THREE.Color();
    const col = this.col;
    for (let i = 0; i < this.locks.length; i++) {
      const L = this.locks[i], base = i * VPL;
      for (let r = 0; r < RINGS; r++) {
        const t = r / (RINGS - 1);
        tmp.copy(cd).lerp(cb, 0.5 + 0.5 * sstep(t, 0.04, 0.4)).lerp(cl, 0.85 * sstep(t, 0.5, 0.96));
        if (ct) tmp.lerp(ct, sstep(t, 0.55, 0.85));
        for (let j = 0; j < RADIAL; j++) {
          const under = 1 - 0.06 * Math.max(0, Math.sin((j / RADIAL) * Math.PI * 2));
          const s = L.shade * under, v = (base + r * RADIAL + j) * 3;
          col[v] = tmp.r * s; col[v + 1] = tmp.g * s; col[v + 2] = tmp.b * s;
        }
      }
      const tip = (base + RINGS * RADIAL) * 3, root = tip + 3, last = (base + (RINGS - 1) * RADIAL) * 3, first = base * 3;
      col[tip] = col[last]; col[tip + 1] = col[last + 1]; col[tip + 2] = col[last + 2];
      col[root] = col[first]; col[root + 1] = col[first + 1]; col[root + 2] = col[first + 2];
    }
    { const fc = this.fringeGeo.attributes.color, R = this.fringeRings;
      for (let v = 0; v < fc.count; v++) {
        const i = Math.floor(v / (R * RADIAL)), t = Math.floor((v % (R * RADIAL)) / RADIAL) / (R - 1), s = this.fringeShade[i];
        tmp.copy(cd).lerp(cb, 0.55 + 0.45 * sstep(t, 0.02, 0.4)).lerp(cl, 0.5 * sstep(t, 0.45, 1)); fc.setXYZ(v, tmp.r * s, tmp.g * s, tmp.b * s);
      }
      fc.needsUpdate = true; }
    const cc = this.capGeo.attributes.color;
    tmp.copy(cd).lerp(cb, 0.5);
    for (let k = 0; k < this.capShade.length; k++) {
      const s = this.capShade[k];
      cc.setXYZ(k, tmp.r * s, tmp.g * s, tmp.b * s);
    }
    cc.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }

  /* The styled point of lock L at arc length s (style blend, sway, then push-out, in that
     order, so the final point is never inside the doll). */
  lockPoint(L, s, out) {
    combAt(L, s, out);
    _base[0] = out.x; _base[1] = out.y; _base[2] = out.z;
    targetAt(this.style, L, s, _base, _o);
    if (this.blend < 1) {
      targetAt(this.prevStyle, L, s, _base, _p);
      const w = this.blend;
      _o[0] = _p[0] + (_o[0] - _p[0]) * w;
      _o[1] = _p[1] + (_o[1] - _p[1]) * w;
      _o[2] = _p[2] + (_o[2] - _p[2]) * w;
    }
    if (L.swayA > 0.002) {
      const k = L.swayA * Math.exp(-L.swayT * 2.4) * sstep(s, 0.15, 0.9);
      const wv = Math.sin(s * 7 - L.swayT * 24) * k;
      _o[0] += L.swayX * wv; _o[1] += L.swayY * wv; _o[2] += L.swayZ * wv;
    }
    pushOut(_o, L.layer, L.side, sstep(s, 0, 0.4));
    return out.set(_o[0], _o[1], _o[2]);
  }

  rebuildLock(i) {
    const L = this.locks[i], cs = this.centres[i];
    for (let r = 0; r < RINGS; r++) this.lockPoint(L, L.len * (r / (RINGS - 1)), cs[r]);
    const cut = L.len < L.full - 1e-3, base = i * VPL, slim = 1 - 0.45 * ((this.style === 'braid' ? this.blend : 0) + (this.prevStyle === 'braid' && this.blend < 1 ? 1 - this.blend : 0));
    const fr = writeTube(cs, RINGS,
      cut ? t => Math.max(0.012, L.r0 * (1 + (slim - 1) * sstep(t, 0.3, 0.5)) * rootTaper(t) * (L.len < 1.1 ? 1 - 0.7 * sstep(t, 0.6, 1) : 1 - 0.35 * sstep(t, 0.9, 1)))   // clean cut end; a short tuft gets thin like real hair
          : t => Math.max(0.012, L.r0 * (1 + (slim - 1) * sstep(t, 0.3, 0.5)) * rootTaper(t) * (1 - 0.6 * sstep(t, 0.78, 1))),   // softly tapered grown end
      this.pos, this.nrm, base);
    const tip = (base + RINGS * RADIAL) * 3, root = tip + 3;
    this.pos[tip] = cs[RINGS - 1].x + fr.t1[0] * fr.w1 * 1.2;
    this.pos[tip + 1] = cs[RINGS - 1].y + fr.t1[1] * fr.w1 * 1.2;
    this.pos[tip + 2] = cs[RINGS - 1].z + fr.t1[2] * fr.w1 * 1.2;
    this.nrm[tip] = fr.t1[0]; this.nrm[tip + 1] = fr.t1[1]; this.nrm[tip + 2] = fr.t1[2];
    this.pos[root] = cs[0].x - fr.t0[0] * fr.w0 * 1.1;
    this.pos[root + 1] = cs[0].y - fr.t0[1] * fr.w0 * 1.1;
    this.pos[root + 2] = cs[0].z - fr.t0[2] * fr.w0 * 1.1;
    this.nrm[root] = -fr.t0[0]; this.nrm[root + 1] = -fr.t0[1]; this.nrm[root + 2] = -fr.t0[2];
  }

  rebuildAll() {
    for (let i = 0; i < this.locks.length; i++) this.rebuildLock(i);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  }

  /* Returns true while something still moves (style morph, length animation, brush sway). */
  update(dt) {
    let moving = false;
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / 0.5); moving = true; }
    if (this.lenAnim) {
      const A = this.lenAnim;
      A.t = Math.min(1, A.t + dt / A.dur);
      const e = 1 - Math.pow(1 - A.t, 3);
      for (let k = 0; k < A.list.length; k++) {
        const a = A.list[k];
        if (a.fringe) { this.fringeLen[a.i] = a.from + (a.to - a.from) * e; this.rebuildFringe(a.i); } else
        this.locks[a.i].len = a.from + (a.to - a.from) * e;
      }
      if (A.t >= 1) this.lenAnim = null;
      moving = true;
    }
    let swaying = false;
    for (let i = 0; i < this.locks.length; i++) {
      const L = this.locks[i];
      if (L.swayA > 0.002) { L.swayT += dt; swaying = true; } else L.swayA = 0;
    }
    if (moving || swaying) {
      this.rebuildAll();
      if (this.blend >= 1 && this.prevStyle !== this.style) {
        this.prevStyle = this.style;
        this.placeExtras();
      }
    }
    return moving || swaying;
  }

  setStyle(name, instant) {
    if (STYLES.indexOf(name) < 0) return false;
    if (name === this.style && this.blend >= 1) return false;
    if (instant) {
      this.prevStyle = this.style = name; this.blend = 1;
      this.rebuildAll(); this.placeExtras();
    } else {
      this.prevStyle = this.style; this.style = name; this.blend = 0;
    }
    return true;
  }

  setColour(name) {
    const c = colourByName(name);
    if (!c) return false;
    if (c.tip) { this.tip = c.tip; }                             // dip dye: keep the present base
    else { this.base = c.base; this.light = c.light; this.dark = c.dark; this.tip = null; }
    this.colourName = name;
    this.paintColours();
    return true;
  }

  cutAt(lockIndex, fraction, later) {
    const L = this.locks[lockIndex];
    if (!L) return false;
    const target = Math.max(L.minLen, Math.min(1, fraction) * L.full);
    if (target >= L.len - 1e-3) return false;
    L.len = target;
    if (!later) this.rebuildAll();
    return true;
  }

  setAllLengths(fraction, instant) {
    const list = [];
    for (let i = 0; i < this.locks.length; i++) {
      const L = this.locks[i], to = Math.max(L.minLen, Math.min(1, fraction) * L.full);
      if (Math.abs(to - L.len) > 1e-4) list.push({ i, from: L.len, to });
    }
    if (!list.length) return;
    if (instant) {
      for (let k = 0; k < list.length; k++) this.locks[list[k].i].len = list[k].to;
      this.rebuildAll();
    } else this.lenAnim = { t: 0, dur: 0.45, list };
  }

  grow() {
    const list = [];
    for (let i = 0; i < this.locks.length; i++) {
      const L = this.locks[i];
      if (L.full - L.len > 1e-4) list.push({ i, from: L.len, to: L.full });
    }
    this.fringeLen.forEach((f, i) => { if (f < 1) list.push({ fringe: true, i, from: f, to: 1 }); });
    if (list.length) this.lenAnim = { t: 0, dur: 0.8, list };
  }

  /* Brush: locks near a world-space point sway along the stroke direction and shine (the
     sway is a travelling wave in the rebuild; it decays on its own). */
  sway(point, direction, strength) {
    const p = tmpA.copy(point);
    this.object.worldToLocal(p);
    let dx = direction ? direction.x : 1, dy = direction ? direction.y : 0, dz = direction ? direction.z : 0;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;
    const c = new THREE.Vector3();
    for (let i = 0; i < this.locks.length; i++) {
      const L = this.locks[i];
      this.lockPoint(L, Math.min(L.len, 0.6 * L.full), c);
      const d = c.distanceTo(p);
      const amp = (strength || 1) * 0.15 * Math.exp(-(d * d) / 0.35);
      if (amp > L.swayA) {
        L.swayA = Math.min(amp, 0.16); L.swayT = 0;
        L.swayX = dx; L.swayY = dy * 0.3; L.swayZ = dz;
      }
    }
  }

  pick(raycaster) {
    const hits = raycaster.intersectObject(this.locksMesh, false);
    if (!hits.length) return null;
    const h = hits[0];
    const v = this.geo.index.getX(h.faceIndex * 3);
    const lock = Math.min(this.locks.length - 1, Math.floor(v / VPL));
    const within = v - lock * VPL;
    const ring = within >= RINGS * RADIAL ? (within === RINGS * RADIAL ? RINGS - 1 : 0) : Math.floor(within / RADIAL);
    const L = this.locks[lock];
    const t = Math.min(1, (ring / (RINGS - 1)) * (L.len / Math.max(L.full, 1e-6)));  // fraction of the FULL length
    return { lock, t, point: h.point.clone(), normal: h.face ? h.face.normal.clone() : new THREE.Vector3(0, 1, 0) };
  }

  /* Where a clip should sit to stay fixed to its lock, following style changes. +Z faces
     away from the doll, +Y roughly along the lock. Call it again after a style change. */
  anchor(lockIndex, t) {
    const L = this.locks[Math.max(0, Math.min(this.locks.length - 1, lockIndex | 0))];
    const s = Math.max(0.02, Math.min(L.len, t * L.full));
    const p = this.lockPoint(L, s, new THREE.Vector3());
    const a = this.lockPoint(L, Math.max(0.01, s - 0.1), tmpA);
    const b = this.lockPoint(L, Math.min(L.len, s + 0.1), tmpB);
    const tan = b.sub(a);
    if (tan.lengthSq() < 1e-8) tan.set(0, -1, 0);
    tan.normalize();
    const out2 = new THREE.Vector3(p.x, 0, p.z + (p.z > 0 ? 0.55 : 0));          // front clips turn a little to the viewer
    if (out2.lengthSq() < 1e-4) out2.set(0, 0, 1);
    out2.normalize();
    const m = new THREE.Matrix4();
    m.lookAt(p.clone().add(out2), p, tan.multiplyScalar(-1));
    p.addScaledVector(out2, 0.09).add(new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(0.05));   // on top of the lock, not in it
    return { position: p, quaternion: new THREE.Quaternion().setFromRotationMatrix(m) };
  }

  /* The cut-off end of a lock as a small mesh (in this group's space: give it the same
     parent as hair.object, or apply hair.object.matrixWorld first). The app lets it fall
     and fade. No map on the clone, so it needs no uv. */
  cutPieces(lockIndex, fromFraction) {
    const L = this.locks[lockIndex];
    if (!L) return null;
    const s0 = Math.max(L.minLen, Math.min(1, fromFraction) * L.full);
    if (s0 >= L.len - 0.03) return null;
    const cs = [], at = r => s0 + (L.len - s0) * (r / 7), src = this.col, base = lockIndex * VPL;
    for (let r = 0; r < 8; r++) cs.push(this.lockPoint(L, at(r), new THREE.Vector3()));
    return this.tubeMesh(cs, L.r0, (r, j, c) => src[(base + Math.min(RINGS - 1, Math.round(at(r) / Math.max(L.len, 1e-6) * (RINGS - 1))) * RADIAL + j) * 3 + c]);
  }
  /* Eight rings through cs, coloured by colourAt(ring, corner, channel). */
  tubeMesh(cs, width, colourAt) {
    const R = 8, per = R * RADIAL;
    const pos = new Float32Array(per * 3), nrm = new Float32Array(per * 3), col = new Float32Array(per * 3);
    writeTube(cs, R, t => width * (t < 0.8 ? 1 : 0.5), pos, nrm, 0);
    const idx = [];
    for (let r = 0; r < R - 1; r++) for (let j = 0; j < RADIAL; j++) {
      const a2 = r * RADIAL + j, b2 = r * RADIAL + (j + 1) % RADIAL;
      idx.push(a2, b2, a2 + RADIAL, b2, b2 + RADIAL, a2 + RADIAL);
    }
    for (let r = 0; r < R; r++) for (let j = 0; j < RADIAL; j++) for (let c = 0; c < 3; c++) col[(r * RADIAL + j) * 3 + c] = colourAt(r, j, c);
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = this.material.clone();
    m.map = null; m.bumpMap = null; m.transparent = true;
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    return mesh;
  }

  getState() {
    const lengths = [];
    for (let i = 0; i < this.locks.length; i++) lengths.push(+this.locks[i].len.toFixed(3));
    return { style: this.style, colour: this.colourName, lengths, fringe: this.fringeLen.map(f => +f.toFixed(3)) };
  }

  setState(state, instant) {
    if (!state) return;
    const now = instant !== false;
    if (state.style && STYLES.indexOf(state.style) >= 0) this.setStyle(state.style, now);
    if (Array.isArray(state.lengths)) {
      for (let i = 0; i < this.locks.length && i < state.lengths.length; i++) {
        const L = this.locks[i];
        L.len = Math.max(L.minLen, Math.min(L.full, Number(state.lengths[i]) || 0));
      }
      this.lenAnim = null; this.rebuildAll();     // a style on its way is redrawn anyway; the same style is not
      for (let i = 0; i < this.fringeLen.length; i++) {      // a look saved before the fringe could be cut has none
        const f = Array.isArray(state.fringe) ? Number(state.fringe[i]) : 1;
        this.fringeLen[i] = f >= FRINGE_MIN && f <= 1 ? f : 1; this.rebuildFringe(i);
      }
    }
    if (state.colour && colourByName(state.colour)) this.setColour(state.colour);
  }

  /* Debug / test access (pure data, no DOM). */
  describeLocks() {
    return this.locks.map(L => ({ root: { x: L.root.x, y: L.root.y, z: L.root.z }, side: L.side, layer: L.layer, full: L.full, r0: L.r0 }));
  }
  pointOnLock(i, s) {
    const L = this.locks[i];
    return L ? this.lockPoint(L, s, new THREE.Vector3()) : null;
  }
}
