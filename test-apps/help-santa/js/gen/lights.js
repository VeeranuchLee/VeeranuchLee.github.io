/* Light the tree. Pure generator.
   A tile mask uses bits N=1, E=2, S=4, W=8.
   rotation is how many clockwise quarter-turns the tile sits from its solution mask.
   The solution array is all zeros. check(round, rotations) is true when every star
   is joined to the plug. */

import { shuffle } from "./rng.js?v=6b28dd0b6-20261215222441";

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
const OPP = { 1: 4, 2: 8, 4: 1, 8: 2 };

const SPECS = {
  1: { size: 3, stars: 1, fill: true, cross: false },
  2: { size: 3, stars: 1, fill: false, cross: false },
  3: { size: 4, stars: 1, fill: false, cross: false },
  4: { size: 4, stars: 2, fill: false, cross: false },
  5: { size: 5, stars: 2, fill: false, cross: false },
  6: { size: 5, stars: 3, fill: false, cross: true },
};

const DECOYS = [3, 5, 6, 9, 10, 12, 7, 11, 13, 14];

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

export function rotateMask(mask, turns) {
  let m = mask & 15;
  const t = ((turns % 4) + 4) % 4;
  for (let i = 0; i < t; i++) {
    let next = 0;
    if (m & N) next |= E;
    if (m & E) next |= S;
    if (m & S) next |= W;
    if (m & W) next |= N;
    m = next;
  }
  return m;
}

export function bitCount(mask) {
  return [N, E, S, W].reduce((sum, bit) => sum + ((mask & bit) ? 1 : 0), 0);
}

function key(cell) {
  return cell.r + "," + cell.c;
}

function index(size, r, c) {
  return r * size + c;
}

function neighbors(size, cell) {
  const out = [];
  if (cell.r > 0) out.push({ r: cell.r - 1, c: cell.c });
  if (cell.c + 1 < size) out.push({ r: cell.r, c: cell.c + 1 });
  if (cell.r + 1 < size) out.push({ r: cell.r + 1, c: cell.c });
  if (cell.c > 0) out.push({ r: cell.r, c: cell.c - 1 });
  return out;
}

function bitBetween(a, b) {
  if (b.r === a.r - 1 && b.c === a.c) return N;
  if (b.r === a.r + 1 && b.c === a.c) return S;
  if (b.c === a.c + 1 && b.r === a.r) return E;
  if (b.c === a.c - 1 && b.r === a.r) return W;
  return 0;
}

function masksFrom(size, plug, stars, edges) {
  const masks = new Array(size * size).fill(0);
  for (const [a, b] of edges) {
    const bit = bitBetween(a, b);
    if (!bit) continue;
    masks[index(size, a.r, a.c)] |= bit;
    masks[index(size, b.r, b.c)] |= OPP[bit];
  }
  masks[index(size, plug.r, plug.c)] |= plug.bit;
  for (const star of stars) masks[index(size, star.r, star.c)] |= star.bit;
  return masks;
}

export function powerState(round, rotations) {
  const size = round.size;
  const masks = rotations.map((turns, i) => rotateMask(round.cells[i].solution, turns));
  const plug = round.plug;
  const lit = new Array(round.stars.length).fill(false);
  const powered = new Array(size * size).fill(false);
  const start = index(size, plug.r, plug.c);
  if ((masks[start] & plug.bit) === 0) return { powered, lit };
  const queue = [start];
  powered[start] = true;
  for (let q = 0; q < queue.length; q++) {
    const at = queue[q];
    const r = Math.floor(at / size);
    const c = at % size;
    const mask = masks[at];
    const steps = [
      [N, r - 1, c],
      [E, r, c + 1],
      [S, r + 1, c],
      [W, r, c - 1],
    ];
    for (const [bit, nr, nc] of steps) {
      if ((mask & bit) === 0) continue;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
      const ni = index(size, nr, nc);
      if ((masks[ni] & OPP[bit]) === 0) continue;
      if (powered[ni]) continue;
      powered[ni] = true;
      queue.push(ni);
    }
  }
  round.stars.forEach((star, s) => {
    const at = index(size, star.r, star.c);
    lit[s] = powered[at] && (masks[at] & star.bit) !== 0;
  });
  return { powered, lit };
}

export function check(round, rotations) {
  if (!round || !Array.isArray(rotations) || rotations.length !== round.cells.length) return false;
  const state = powerState(round, rotations);
  return state.lit.every(Boolean);
}

function connectTargets(size, plug, targets, maxBits, rng) {
  const inT = new Set([key(plug)]);
  const deg = new Map([[key(plug), 1]]);
  for (const star of targets) deg.set(key(star), 1);
  const edges = [];

  function commit(walk) {
    const add = new Map();
    for (let i = 0; i < walk.length - 1; i++) {
      const a = key(walk[i]);
      const b = key(walk[i + 1]);
      add.set(a, (add.get(a) || 0) + 1);
      add.set(b, (add.get(b) || 0) + 1);
    }
    for (const [id, n] of add) {
      if ((deg.get(id) || 0) + n > maxBits) return false;
    }
    for (let i = 0; i < walk.length - 1; i++) edges.push([walk[i], walk[i + 1]]);
    for (const [id, n] of add) deg.set(id, (deg.get(id) || 0) + n);
    for (const cell of walk) inT.add(key(cell));
    return true;
  }

  function connect(target) {
    if (inT.has(key(target))) return true;
    let cur = { r: target.r, c: target.c };
    const walk = [cur];
    const at = new Map([[key(cur), 0]]);
    for (let step = 0; step < 700 && !inT.has(key(cur)); step++) {
      const nbs = neighbors(size, cur);
      if (!nbs.length) return false;
      const nxt = nbs[Math.floor(rng() * nbs.length)];
      const id = key(nxt);
      if (at.has(id)) {
        const back = at.get(id);
        while (walk.length - 1 > back) at.delete(key(walk.pop()));
        cur = walk[walk.length - 1];
        continue;
      }
      walk.push(nxt);
      at.set(id, walk.length - 1);
      cur = nxt;
    }
    if (!inT.has(key(cur))) return false;
    return commit(walk);
  }

  for (const target of targets) {
    if (!connect(target)) return null;
  }
  return { edges, inT, deg, connect };
}

function ensureCross(size, built, maxBits) {
  if ([...built.deg.values()].some((n) => n >= 4)) return true;
  const cells = [];
  for (const id of built.inT) {
    const [r, c] = id.split(",").map(Number);
    cells.push({ r, c });
  }
  for (const cell of cells) {
    if ((built.deg.get(key(cell)) || 0) !== 2) continue;
    const free = neighbors(size, cell).filter((n) => !built.inT.has(key(n)));
    if (free.length < 2) continue;
    const extra = free.slice(0, 2);
    for (const stub of extra) {
      built.edges.push([cell, stub]);
      built.deg.set(key(stub), 1);
      built.inT.add(key(stub));
    }
    built.deg.set(key(cell), (built.deg.get(key(cell)) || 0) + 2);
    if ((built.deg.get(key(cell)) || 0) <= maxBits) return true;
    return false;
  }
  return false;
}

function assemble(spec, plug, stars, masks) {
  const cells = masks.map((solution) => ({
    solution,
    rotation: 0,
    decoy: solution === 0,
  }));
  /* Empty cells become decoy tiles before the caller fills them. Path cells stay. */
  const solution = cells.map(() => 0);
  const round = {
    job: "lights",
    level: spec.level,
    size: spec.size,
    plug,
    stars,
    cells,
    solution,
    current: solution.slice(),
    answer: solution.slice(),
    hintText: "Follow the warm wire from the plug.",
  };
  return round;
}

function paintDecoys(round, rng, allowCross) {
  const options = allowCross ? DECOYS.concat([15]) : DECOYS;
  for (const cell of round.cells) {
    if (cell.solution !== 0) {
      cell.decoy = false;
      continue;
    }
    cell.solution = options[Math.floor(rng() * options.length)];
    cell.decoy = true;
  }
}

function jumble(round, rng) {
  round.current = round.cells.map((cell) => {
    const options = [];
    for (let t = 1; t <= 3; t++) {
      if (rotateMask(cell.solution, t) !== cell.solution) options.push(t);
    }
    if (!options.length) return 0;
    return options[Math.floor(rng() * options.length)];
  });
  round.cells.forEach((cell, i) => {
    cell.rotation = round.current[i];
  });
}

function forceUnsolved(round) {
  if (!check(round, round.current)) return true;
  for (let i = 0; i < round.cells.length; i++) {
    for (let t = 0; t < 4; t++) {
      const next = round.current.slice();
      next[i] = t;
      if (!check(round, next)) {
        round.current = next;
        round.cells[i].rotation = t;
        return true;
      }
    }
  }
  return false;
}

function tryBuild(spec, rng) {
  const size = spec.size;
  const cols = shuffle(rng, [...Array(size).keys()]);
  const plug = { r: size - 1, c: cols[0], bit: S };
  const stars = [];
  for (let s = 0; s < spec.stars; s++) stars.push({ r: 0, c: cols[s], bit: N });
  const maxBits = spec.cross ? 4 : 3;
  const built = connectTargets(size, plug, stars, maxBits, rng);
  if (!built) return null;
  if (spec.fill) {
    const rest = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) rest.push({ r, c });
    }
    for (const cell of shuffle(rng, rest)) {
      if (built.inT.has(key(cell))) continue;
      if (!built.connect(cell)) return null;
    }
  }
  if (spec.cross && !ensureCross(size, built, maxBits)) return null;
  const masks = masksFrom(size, plug, stars, built.edges);
  if (spec.cross && !masks.some((mask) => bitCount(mask) === 4)) return null;
  if (!spec.cross && masks.some((mask) => bitCount(mask) === 4)) return null;
  const round = assemble(spec, plug, stars, masks);
  if (!spec.fill) paintDecoys(round, rng, spec.cross);
  else {
    for (const cell of round.cells) cell.decoy = false;
  }
  if (round.cells.some((cell) => cell.solution === 0)) return null;
  jumble(round, rng);
  if (!check(round, round.solution)) return null;
  if (!forceUnsolved(round)) return null;
  if (check(round, round.current)) return null;
  return round;
}

function snakeFallback(spec) {
  const size = spec.size;
  const edges = [];
  const order = [];
  for (let r = size - 1; r >= 0; r--) {
    const cols = [];
    for (let c = 0; c < size; c++) cols.push(c);
    if ((size - 1 - r) % 2 === 1) cols.reverse();
    for (const c of cols) order.push({ r, c });
  }
  for (let i = 0; i < order.length - 1; i++) edges.push([order[i], order[i + 1]]);
  const plug = { r: order[0].r, c: order[0].c, bit: S };
  const stars = [{ r: order[order.length - 1].r, c: order[order.length - 1].c, bit: order[order.length - 1].c === size - 1 ? E : N }];
  /* The snake ends at the top-left or top-right. Point the star off that edge. */
  const end = order[order.length - 1];
  if (end.r === 0) stars[0] = { r: 0, c: end.c, bit: N };
  const masks = masksFrom(size, plug, stars, edges);
  return { plug, stars, masks };
}

function spineFallback(spec) {
  const size = spec.size;
  const edges = [];
  const plug = { r: size - 1, c: 0, bit: S };
  for (let r = size - 1; r > 0; r--) edges.push([{ r, c: 0 }, { r: r - 1, c: 0 }]);
  const stars = [{ r: 0, c: 0, bit: N }];
  if (spec.stars >= 2) {
    const col = size - 1;
    for (let c = 0; c < col; c++) edges.push([{ r: 1, c }, { r: 1, c: c + 1 }]);
    edges.push([{ r: 1, c: col }, { r: 0, c: col }]);
    stars.push({ r: 0, c: col, bit: N });
  }
  if (spec.stars >= 3) {
    const col = Math.floor(size / 2);
    edges.push([{ r: 1, c: col }, { r: 0, c: col }]);
    stars.push({ r: 0, c: col, bit: N });
  }
  if (spec.cross) {
    edges.push([{ r: 3, c: 0 }, { r: 3, c: 1 }]);
    edges.push([{ r: 3, c: 1 }, { r: 2, c: 1 }]);
    edges.push([{ r: 3, c: 1 }, { r: 3, c: 2 }]);
    edges.push([{ r: 3, c: 1 }, { r: 4, c: 1 }]);
  }
  const masks = masksFrom(size, plug, stars, edges);
  return { plug, stars, masks };
}

function fallback(spec, rng) {
  const made = spec.fill ? snakeFallback(spec) : spineFallback(spec);
  const round = assemble(spec, made.plug, made.stars, made.masks);
  if (!spec.fill) paintDecoys(round, rng, spec.cross);
  jumble(round, rng);
  if (!forceUnsolved(round) || check(round, round.current)) {
    const total = round.cells.length;
    for (let i = 0; i < total && check(round, round.current); i++) {
      for (let t = 0; t < 4; t++) {
        round.current[i] = t;
        round.cells[i].rotation = t;
        if (!check(round, round.current)) break;
      }
    }
  }
  return round;
}

export function generate(level, rng) {
  const n = clampLevel(level);
  const spec = Object.assign({ level: n }, SPECS[n]);
  for (let attempt = 0; attempt < 48; attempt++) {
    const round = tryBuild(spec, rng);
    if (round) return round;
  }
  return fallback(spec, rng);
}

export function signature(round) {
  return [
    round.level,
    round.size,
    round.plug.r + "," + round.plug.c,
    round.cells.map((cell) => cell.solution + "@" + cell.rotation).join("."),
  ].join("|");
}
