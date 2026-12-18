/* Slide the picture. Pure generator.
   Tiles are home indexes 0..n-2 and GAP (-1) in the missing corner.
   Shortest distance comes from one BFS per board size, cached. */

import { ri } from "./rng.js?v=685796452-20261218121043";

export const GAP = -1;

const SPECS = {
  1: { cols: 3, rows: 2, min: 2, max: 2, numbers: false, perm: false },
  2: { cols: 3, rows: 2, min: 5, max: 8, numbers: false, perm: false },
  3: { cols: 3, rows: 3, min: 6, max: 10, numbers: true, perm: false },
  4: { cols: 3, rows: 3, min: 12, max: 16, numbers: true, perm: false },
  5: { cols: 3, rows: 3, min: 20, max: 31, numbers: false, perm: false },
  6: { cols: 3, rows: 3, min: 20, max: 31, numbers: false, perm: true },
};

const graphs = new Map();

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

export function solvedTiles(count) {
  const tiles = [];
  for (let i = 0; i < count - 1; i++) tiles.push(i);
  tiles.push(GAP);
  return tiles;
}

function pack(arr) {
  const blank = arr.length - 1;
  let key = 0;
  for (let i = 0; i < arr.length; i++) {
    const value = arr[i] === GAP ? blank : arr[i];
    key = key * 9 + value;
  }
  return key;
}

function unpack(key, count, out) {
  const blank = count - 1;
  let rest = key;
  for (let i = count - 1; i >= 0; i--) {
    const value = rest % 9;
    out[i] = value === blank ? GAP : value;
    rest = (rest - value) / 9;
  }
  return out;
}

function graphFor(cols, rows) {
  const id = cols + "x" + rows;
  const cached = graphs.get(id);
  if (cached) return cached;
  const count = cols * rows;
  const start = solvedTiles(count);
  const startKey = pack(start);
  const parent = new Map();
  const depth = new Map([[startKey, 0]]);
  const byDepth = [[startKey]];
  const queue = [startKey];
  const buf = new Array(count);
  let head = 0;
  while (head < queue.length) {
    const key = queue[head];
    head += 1;
    const dist = depth.get(key);
    unpack(key, count, buf);
    let gap = 0;
    for (let i = 0; i < count; i++) {
      if (buf[i] === GAP) { gap = i; break; }
    }
    const row = Math.floor(gap / cols);
    const col = gap % cols;
    const nexts = [];
    if (row > 0) nexts.push(gap - cols);
    if (row + 1 < rows) nexts.push(gap + cols);
    if (col > 0) nexts.push(gap - 1);
    if (col + 1 < cols) nexts.push(gap + 1);
    for (let m = 0; m < nexts.length; m++) {
      const at = nexts[m];
      const tile = buf[at];
      buf[at] = GAP;
      buf[gap] = tile;
      const nextKey = pack(buf);
      buf[gap] = GAP;
      buf[at] = tile;
      if (depth.has(nextKey)) continue;
      depth.set(nextKey, dist + 1);
      parent.set(nextKey, key);
      if (!byDepth[dist + 1]) byDepth[dist + 1] = [];
      byDepth[dist + 1].push(nextKey);
      queue.push(nextKey);
    }
  }
  const graph = { parent: parent, depth: depth, byDepth: byDepth, cols: cols, rows: rows, count: count };
  graphs.set(id, graph);
  return graph;
}

function countSpan(graph, min, max) {
  let total = 0;
  for (let d = min; d <= max; d++) {
    const bucket = graph.byDepth[d];
    if (bucket) total += bucket.length;
  }
  return total;
}

function sampleDepth(rng, cols, rows, min, max) {
  const graph = graphFor(cols, rows);
  const total = countSpan(graph, min, max);
  if (!total) return null;
  let pickAt = Math.floor(rng() * total);
  for (let d = min; d <= max; d++) {
    const bucket = graph.byDepth[d] || [];
    if (pickAt < bucket.length) {
      const tiles = new Array(graph.count);
      unpack(bucket[pickAt], graph.count, tiles);
      return { tiles: tiles, distance: d };
    }
    pickAt -= bucket.length;
  }
  return null;
}

/* Width is odd for both boards, so a position is solvable when the full
   permutation is even. The gap counts as the highest tile. */
function inversions(tiles) {
  const blank = tiles.length - 1;
  let count = 0;
  for (let i = 0; i < tiles.length; i++) {
    const left = tiles[i] === GAP ? blank : tiles[i];
    for (let j = i + 1; j < tiles.length; j++) {
      const right = tiles[j] === GAP ? blank : tiles[j];
      if (left > right) count += 1;
    }
  }
  return count;
}

function twist(tiles) {
  const ix = [];
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== GAP) ix.push(i);
  }
  const a = ix[0];
  const b = ix[1];
  const c = ix[2];
  const first = tiles[a];
  const second = tiles[b];
  const third = tiles[c];
  tiles[a] = third;
  tiles[b] = first;
  tiles[c] = second;
}

function randomEven(rng, count) {
  const tiles = solvedTiles(count);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = tiles[i];
    tiles[i] = tiles[j];
    tiles[j] = tmp;
  }
  if (inversions(tiles) % 2 === 1) {
    const tmp = tiles[0];
    tiles[0] = tiles[1];
    tiles[1] = tmp;
  }
  let solved = true;
  for (let i = 0; i < count - 1; i++) {
    if (tiles[i] !== i) solved = false;
  }
  if (tiles[count - 1] !== GAP) solved = false;
  if (solved) twist(tiles);
  return tiles;
}

function neighborSpots(gap, cols, rows) {
  const row = Math.floor(gap / cols);
  const col = gap % cols;
  const nexts = [];
  if (row > 0) nexts.push(gap - cols);
  if (row + 1 < rows) nexts.push(gap + cols);
  if (col > 0) nexts.push(gap - 1);
  if (col + 1 < cols) nexts.push(gap + 1);
  return nexts;
}

/* Random walk from solved. The move back into the previous gap is the undo. */
function walkBoard(rng, cols, rows, steps) {
  const count = cols * rows;
  const tiles = solvedTiles(count);
  let gap = count - 1;
  let prev = -1;
  for (let s = 0; s < steps; s++) {
    const nexts = neighborSpots(gap, cols, rows);
    const opts = [];
    for (let i = 0; i < nexts.length; i++) {
      if (nexts[i] !== prev) opts.push(nexts[i]);
    }
    const dest = opts[Math.floor(rng() * opts.length)];
    const tile = tiles[dest];
    tiles[gap] = tile;
    tiles[dest] = GAP;
    prev = gap;
    gap = dest;
  }
  return tiles;
}

function makeRound(spec, level, tiles, distance) {
  const count = spec.cols * spec.rows;
  return {
    job: "slide",
    level: level,
    cols: spec.cols,
    rows: spec.rows,
    numbers: spec.numbers,
    crop: spec.rows === 3 ? "square" : "wide",
    tiles: tiles.slice(),
    distance: distance,
    lines: ["Slide the tiles to mend the picture."],
    speech: ["Slide the tiles to mend the picture."],
    hintText: "Slide the glowing tile.",
    answer: solvedTiles(count),
  };
}

function accept(graph, tiles, spec) {
  const distance = graph.depth.get(pack(tiles));
  if (distance == null || distance < spec.min || distance > spec.max) return 0;
  return distance;
}

function levelRound(level, rng) {
  const spec = SPECS[level];
  const graph = graphFor(spec.cols, spec.rows);
  const tries = spec.perm ? 80 : 60;
  for (let attempt = 0; attempt < tries; attempt++) {
    let tiles;
    if (spec.perm) tiles = randomEven(rng, spec.cols * spec.rows);
    else if (spec.min === spec.max) tiles = walkBoard(rng, spec.cols, spec.rows, spec.min);
    else tiles = walkBoard(rng, spec.cols, spec.rows, ri(rng, spec.min, spec.max + 10));
    const distance = accept(graph, tiles, spec);
    if (!distance) continue;
    return makeRound(spec, level, tiles, distance);
  }
  const picked = sampleDepth(rng, spec.cols, spec.rows, spec.min, spec.max);
  if (!picked) throw new Error("slide has no board at level " + level);
  return makeRound(spec, level, picked.tiles, picked.distance);
}

export function pathHome(tiles, cols, rows) {
  const graph = graphFor(cols, rows);
  const steps = [];
  const count = tiles.length;
  const cur = new Array(count);
  const nxt = new Array(count);
  let key = pack(tiles);
  let guard = 0;
  while (graph.parent.has(key) && guard < 80) {
    guard += 1;
    unpack(key, count, cur);
    const prev = graph.parent.get(key);
    unpack(prev, count, nxt);
    let tile = GAP;
    for (let i = 0; i < count; i++) {
      if (cur[i] === GAP) { tile = nxt[i]; break; }
    }
    steps.push(tile);
    key = prev;
  }
  return steps;
}

export function nextMove(tiles, cols, rows) {
  const steps = pathHome(tiles, cols, rows);
  return steps.length ? steps[0] : GAP;
}

export function generate(level, rng) {
  return levelRound(clampLevel(level), rng);
}

export function check(round, tiles) {
  if (!round || !Array.isArray(tiles)) return false;
  const count = round.cols * round.rows;
  if (tiles.length !== count) return false;
  for (let i = 0; i < count - 1; i++) {
    if (tiles[i] !== i) return false;
  }
  return tiles[count - 1] === GAP;
}

export function signature(round) {
  return [round.level, round.distance, round.tiles.join(",")].join("|");
}

export function boardSpec(level) {
  const spec = SPECS[clampLevel(level)];
  return {
    cols: spec.cols,
    rows: spec.rows,
    min: spec.min,
    max: spec.max,
    numbers: spec.numbers,
    perm: spec.perm,
  };
}
