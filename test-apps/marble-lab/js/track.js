/* track.js — pure marble-run logic. No three.js, no DOM, no mutation.
 * Grid: cells x 0..7, z 0..5, level 0..9. 1 cell = 1 world unit, 1 level = 0.5 units.
 * dir is the direction the marble TRAVELS when it enters the piece. */

export const CELLS_X = 8, CELLS_Z = 6, LEVELS = 10, CELL = 1, LEVEL_H = 0.5;
export const DIRS = ['N', 'E', 'S', 'W'];
const V = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const dirVec = (d) => V[d];
export const leftOf = (d) => ({ N: 'W', E: 'N', S: 'E', W: 'S' }[d]);
export const rightOf = (d) => ({ N: 'E', E: 'S', S: 'W', W: 'N' }[d]);

export const TYPES = ['START', 'STRAIGHT', 'LEFT', 'RIGHT', 'SLOPE', 'DROP', 'FUNNEL', 'SPIRAL', 'SPLIT', 'BASKET'];
const DEPTH = { START: 0, STRAIGHT: 0, LEFT: 0, RIGHT: 0, SLOPE: 1, DROP: 2, FUNNEL: 1, SPIRAL: 2, SPLIT: 1, BASKET: 0 };

export const emptyBuild = () => ({ pieces: [], seq: 1 });

/* --- exits ------------------------------------------------------------------ */

export function exitsOf(p) {
  const L = p.level;
  switch (p.type) {
    case 'START': case 'STRAIGHT': return [{ dir: p.dir, level: L }];
    case 'LEFT': return [{ dir: leftOf(p.dir), level: L }];
    case 'RIGHT': return [{ dir: rightOf(p.dir), level: L }];
    case 'SLOPE': case 'FUNNEL': return [{ dir: p.dir, level: L - 1 }];
    case 'DROP': case 'SPIRAL': return [{ dir: p.dir, level: L - 2 }];
    case 'SPLIT': return [{ dir: leftOf(p.dir), level: L - 1 }, { dir: rightOf(p.dir), level: L - 1 }];
    default: return [];
  }
}

export const pieceRange = (type, level) => [level - (DEPTH[type] || 0), level];
const inGrid = (x, z) => Number.isInteger(x) && Number.isInteger(z) && x >= 0 && x < CELLS_X && z >= 0 && z < CELLS_Z;
const clash = (a, b) => !(a[0] >= b[1] + 2 || b[0] >= a[1] + 2); // share a cell only when >= 2 levels apart

export function canPlace(build, type, end) {
  if (!TYPES.includes(type) || !end || !DIRS.includes(end.dir)) return false;
  if (!inGrid(end.x, end.z)) return false;
  const lvl = end.level;
  if (!Number.isInteger(lvl) || lvl < 0 || lvl >= LEVELS) return false;
  if (lvl - DEPTH[type] < 0) return false;
  const r = pieceRange(type, lvl);
  for (const p of build.pieces) {
    if (p.x === end.x && p.z === end.z && clash(r, pieceRange(p.type, p.level))) return false;
  }
  return true;
}

export function openEnds(build) {
  const ends = [];
  for (const p of build.pieces) {
    exitsOf(p).forEach((e, i) => {
      const x = p.x + V[e.dir][0], z = p.z + V[e.dir][1];
      const taken = build.pieces.some((q) => q.x === x && q.z === z && q.dir === e.dir && q.level === e.level);
      if (taken) return;
      const end = { x, z, level: e.level, dir: e.dir, fromId: p.id, exit: i };
      end.fits = TYPES.some((t) => canPlace(build, t, end));
      ends.push(end);
    });
  }
  return ends;
}

const withPieces = (build, pieces) => ({ pieces, seq: build.seq });
const byId = (build, id) => build.pieces.find((p) => p.id === id);

export function place(build, type, end) {
  if (!canPlace(build, type, end)) return build;
  const piece = { id: build.seq, type, x: end.x, z: end.z, level: end.level, dir: end.dir };
  return { pieces: [...build.pieces, piece], seq: build.seq + 1 };
}

export function remove(build, id) {
  return withPieces(build, build.pieces.filter((p) => p.id !== id));
}

export function swap(build, id, newType) {
  const p = byId(build, id);
  if (!p || p.type === newType) return build;
  const rest = { ...build, pieces: build.pieces.filter((q) => q.id !== id) };
  if (!canPlace(rest, newType, p)) return build;
  const piece = { ...p, type: newType };
  return { pieces: [...rest.pieces, piece], seq: build.seq };
}

const TURN_CYCLE = { STRAIGHT: 'LEFT', LEFT: 'RIGHT', RIGHT: 'STRAIGHT' };
export function turn(build, id) {
  return withPieces(build, build.pieces.map((p) => (p.id === id && TURN_CYCLE[p.type]) ? { ...p, type: TURN_CYCLE[p.type] } : p));
}

/* --- routes ------------------------------------------------------------------ */

export function route(build, marbleNumber = 1) {
  const start = build.pieces.find((p) => p.type === 'START');
  if (!start) return { pieces: [], end: 'stuck' };
  const out = [start];
  let cur = start;
  for (let hop = 0; hop < 500; hop++) {
    if (cur.type === 'BASKET') return { pieces: out, end: 'basket' };
    const ex = exitsOf(cur);
    if (!ex.length) return { pieces: out, end: 'stuck' };
    const e = ex[cur.type === 'SPLIT' ? (marbleNumber - 1) % 2 : 0]; // marbles alternate L,R,L,R
    const nxt = build.pieces.find((q) => q.x === cur.x + V[e.dir][0] && q.z === cur.z + V[e.dir][1] && q.dir === e.dir && q.level === e.level);
    if (!nxt) return { pieces: out, end: 'open' };
    out.push(nxt);
    cur = nxt;
  }
  return { pieces: out, end: 'stuck' };
}

/* --- path sampling -------------------------------------------------------------
 * samplePath(piece, exitIndex) -> f with f(t) = [x,y,z] (cell-frame world units),
 * arc-length parameterised, endpoints exact, end tangents exactly along the
 * entry/exit directions so neighbouring pieces join in position AND direction. */

const yOf = (l) => l * LEVEL_H;
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function fillet3(pts, r) { // rounded corners of a polyline; ends and end tangents kept exact
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const bc = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) || 1;
    const rr = Math.min(r, ab * 0.4, bc * 0.4);
    const p1 = [b[0] - (b[0] - a[0]) / ab * rr, b[1] - (b[1] - a[1]) / ab * rr, b[2] - (b[2] - a[2]) / ab * rr];
    const p2 = [b[0] + (c[0] - b[0]) / bc * rr, b[1] + (c[1] - b[1]) / bc * rr, b[2] + (c[2] - b[2]) / bc * rr];
    for (let k = 1; k <= 7; k++) {
      const t = k / 8, u = 1 - t;
      out.push([u * u * u * p1[0] + 3 * u * u * t * b[0] + 3 * u * t * t * b[0] + t * t * t * p2[0],
                u * u * u * p1[1] + 3 * u * u * t * b[1] + 3 * u * t * t * b[1] + t * t * t * p2[1],
                u * u * u * p1[2] + 3 * u * u * t * b[2] + 3 * u * t * t * b[2] + t * t * t * p2[2]]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function quarterArc(p0, p1, vd, ve, y0, y1) { // turn through a cell, optional descent
  const c = [p0[0] + 0.5 * ve[0], 0, p0[2] + 0.5 * ve[2]];
  let a0 = Math.atan2(p0[2] - c[2], p0[0] - c[0]);
  let a1 = Math.atan2(p1[2] - c[2], p1[0] - c[0]);
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const pts = [[...p0]];
  pts[0][1] = y0;
  pts.push([p0[0] + vd[0] * 0.012, y0, p0[2] + vd[2] * 0.012]); // short straight ends: exact joining direction
  for (let i = 1; i < 20; i++) {
    const t = i / 20, a = a0 + d * t;
    pts.push([c[0] + 0.5 * Math.cos(a), lerp(y0, y1, smooth(t)), c[2] + 0.5 * Math.sin(a)]);
  }
  pts.push([p1[0] - ve[0] * 0.012, y1, p1[2] - ve[2] * 0.012], [p1[0], y1, p1[2]]);
  return pts;
}

function bowlPts(y0, y1, r0, r1, turns) { // entry +x, blended spiral, exit +x (FUNNEL / SPIRAL)
  const A0 = Math.PI, sweep = turns * 2 * Math.PI;
  const bez = (p0, t0, p3, t3, n) => { // cubic bezier from p0 (tangent t0) to p3 (tangent t3), XZ plane
    const p1 = [p0[0] + t0[0] / 3, p0[1], p0[2] + t0[2] / 3];
    const p2 = [p3[0] - t3[0] / 3, p3[1], p3[2] - t3[2] / 3];
    const out = [];
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), u = 1 - t;
      out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
                lerp(p0[1], p3[1], t),
                u * u * u * p0[2] + 3 * u * u * t * p1[2] + 3 * u * t * t * p2[2] + t * t * t * p3[2]]);
    }
    return out;
  };
  const s0 = [Math.cos(A0) * r0, 0, Math.sin(A0) * r0], st = [Math.sin(A0), 0, -Math.cos(A0)]; // spiral start, its tangent (decreasing angle)
  const s1 = [Math.cos(A0 - sweep) * r1, 0, Math.sin(A0 - sweep) * r1], st1 = [Math.sin(A0 - sweep), 0, -Math.cos(A0 - sweep)];
  const pts = [[-0.5, y0, 0], [-0.36, y0, 0]];
  pts.push(...bez([-0.36, y0, 0], [1, 0, 0], s0, st, 6).map((p, i) => [p[0], y0 - 0.03 * smooth((i + 1) / 6), p[2]])); // a gentle dip in, never back up
  const N = 48;
  for (let i = 1; i <= N; i++) {
    const t = i / N, a = A0 - sweep * t, r = lerp(r0, r1, smooth(t));
    pts.push([Math.cos(a) * r, lerp(y0 - 0.03, y1, smooth(t)), Math.sin(a) * r]);
  }
  pts.push(...bez(s1, st1, [0.22, y1, 0], [1, 0, 0], 6).map((p) => [p[0], y1, p[2]])); // out along the bottom
  pts.push([0.36, y1, 0], [0.5, y1, 0]);
  return pts;
}

export function samplePath(piece, exitIndex = 0) {
  const p = piece, d = p.dir, y0 = yOf(p.level);
  const ex = exitsOf(p);
  const e = ex[Math.min(exitIndex, ex.length - 1)] || { dir: d, level: p.level };
  const y1 = yOf(e.level);
  // Local frame: the marble always enters travelling +x; the result is turned to the real direction below.
  const v = [1, 0, 0], ve = e.dir === leftOf(d) ? [0, 0, -1] : e.dir === rightOf(d) ? [0, 0, 1] : [1, 0, 0];
  const entry = [-0.5, y0, 0], exitP = [ve[0] * 0.5, y1, ve[2] * 0.5];
  let pts;
  switch (p.type) {
    case 'LEFT': case 'RIGHT':
      pts = quarterArc(entry, exitP, v, ve, y0, y0); break;
    case 'SPLIT':
      pts = quarterArc(entry, exitP, v, ve, y0, y1); break;
    case 'SLOPE':
      pts = [entry];
      for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([lerp(-0.42, 0.42, t), lerp(y0, y1, smooth(t)), 0]); }
      pts.push(exitP); break;
    case 'DROP':
      pts = fillet3([entry, [0, y0, 0], [0, y1, 0], exitP], 0.16); break;
    case 'FUNNEL':
      pts = bowlPts(y0, y1, 0.33, 0.06, 2); break;
    case 'SPIRAL':
      pts = bowlPts(y0, y1, 0.3, 0.3, 2); break;
    case 'BASKET':
      pts = [entry, [-0.25, y0, 0], [-0.08, y0 - 0.05, 0], [0.04, y0 - 0.16, 0]]; break;
    default:
      pts = [entry, exitP];
  }
  // rotate from local frame (dir E) to the piece's dir, then translate to its cell
  const yaw = { E: 0, S: -Math.PI / 2, W: Math.PI, N: Math.PI / 2 }[d];
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const world = pts.map((q) => [p.x + q[0] * cs + q[2] * sn, q[1], p.z - q[0] * sn + q[2] * cs]);
  return makeSampler(world);
}

function makeSampler(pts) {
  const n = pts.length, cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const total = cum[n - 1] || 1;
  const f = (t) => {
    t = Math.min(1, Math.max(0, t));
    const s = t * total;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid; else hi = mid; }
    const span = (cum[hi] - cum[lo]) || 1, fr = (s - cum[lo]) / span;
    const a = pts[lo], b = pts[hi];
    return [a[0] + (b[0] - a[0]) * fr, a[1] + (b[1] - a[1]) * fr, a[2] + (b[2] - a[2]) * fr];
  };
  f.total = total;
  f.points = pts;
  return f;
}

/* --- codes -------------------------------------------------------------------- */

export function encode(build) {
  return 'MR1\n' + build.pieces.map((p) => `${p.type} ${p.x} ${p.z} ${p.level} ${p.dir}`).join('\n') + '\n';
}

export function decode(text) {
  const fail = (reason) => ({ ok: false, reason });
  try {
    if (typeof text !== 'string') return fail('not text');
    const lines = text.trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return fail('empty code');
    if (lines[0] !== 'MR1') return fail('unknown format (expected MR1)');
    const pieces = [];
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(/\s+/);
      if (parts.length !== 5) return fail(`line ${i + 1}: expected 5 fields`);
      const [type, xs, zs, ls, dir] = parts;
      if (!TYPES.includes(type)) return fail(`line ${i + 1}: unknown piece "${type}"`);
      if (!DIRS.includes(dir)) return fail(`line ${i + 1}: bad direction "${dir}"`);
      const x = Number(xs), z = Number(zs), level = Number(ls);
      if (!Number.isInteger(x) || !Number.isInteger(z) || !Number.isInteger(level)) return fail(`line ${i + 1}: coordinates must be whole numbers`);
      if (!inGrid(x, z)) return fail(`line ${i + 1}: outside the board`);
      if (level < 0 || level >= LEVELS) return fail(`line ${i + 1}: level out of range`);
      if (level - DEPTH[type] < 0) return fail(`line ${i + 1}: ${type} does not fit at level ${level}`);
      pieces.push({ id: i, type, x, z, level, dir });
    }
    for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
      const a = pieces[i], b = pieces[j];
      if (a.x === b.x && a.z === b.z && clash(pieceRange(a.type, a.level), pieceRange(b.type, b.level)))
        return fail(`lines ${i + 2} and ${j + 2}: pieces too close in the same cell`);
    }
    return { ok: true, build: { pieces, seq: pieces.length + 1 } };
  } catch (err) {
    return fail('could not read this code');
  }
}

/* --- history: 80 whole states --------------------------------------------------- */

export const newGame = (build = emptyBuild()) => ({ build, past: [], future: [] });

export function commit(game, build) {
  if (build === game.build) return game;
  return { build, past: [...game.past, game.build].slice(-80), future: [] };
}
export function undo(game) {
  if (!game.past.length) return game;
  return { build: game.past[game.past.length - 1], past: game.past.slice(0, -1), future: [game.build, ...game.future].slice(0, 80) };
}
export function redo(game) {
  if (!game.future.length) return game;
  return { build: game.future[0], past: [...game.past, game.build].slice(-80), future: game.future.slice(1) };
}
