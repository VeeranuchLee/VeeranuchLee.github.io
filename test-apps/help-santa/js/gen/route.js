/* Sleigh route. Pure generator. No DOM.
   answer is a shortest plan: an array of "up", "down", "left", "right".
   check(round, plan) is true when the plan stays on the snow, misses every roof,
   and visits every house. Rows are numbered from the top. Column A is the left. */

import { pick, shuffle } from "./rng.js?v=76123d548-20261218165013";

const DIRS = [
  { name: "up", dr: -1, dc: 0 },
  { name: "down", dr: 1, dc: 0 },
  { name: "left", dr: 0, dc: -1 },
  { name: "right", dr: 0, dc: 1 },
];

const DIR_BY = {
  up: DIRS[0],
  down: DIRS[1],
  left: DIRS[2],
  right: DIRS[3],
};

const RULES = {
  1: { size: 4, stops: 1, roofs: 0, min: 3, max: 4 },
  2: { size: 5, stops: 1, roofs: 1, min: 5, max: 16 },
  3: { size: 5, stops: 1, roofs: 3, min: 6, max: 16 },
  4: { size: 6, stops: 2, roofs: 3, min: 8, max: 24 },
  5: { size: 6, stops: 2, roofs: 5, min: 10, max: 24 },
  6: { size: 7, stops: 3, roofs: 6, min: 12, max: 24 },
};

const COLS = "ABCDEFG";

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

function key(cell) {
  return cell.r + "," + cell.c;
}

function same(a, b) {
  return a.r === b.r && a.c === b.c;
}

function corners(size) {
  const last = size - 1;
  return [
    { r: 0, c: 0 },
    { r: 0, c: last },
    { r: last, c: 0 },
    { r: last, c: last },
  ];
}

function manhattan(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

function farCells(size, start, min, max) {
  const found = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = { r: r, c: c };
      if (same(cell, start)) continue;
      const dist = manhattan(start, cell);
      if (dist >= min && dist <= max) found.push(cell);
    }
  }
  return found;
}

function toward(from, to) {
  const path = [{ r: from.r, c: from.c }];
  const stepR = Math.sign(to.r - from.r);
  const stepC = Math.sign(to.c - from.c);
  let r = from.r;
  let c = from.c;
  while (c !== to.c) {
    c += stepC;
    path.push({ r: r, c: c });
  }
  while (r !== to.r) {
    r += stepR;
    path.push({ r: r, c: c });
  }
  return path;
}

function towardColFirst(from, to) {
  const path = [{ r: from.r, c: from.c }];
  const stepR = Math.sign(to.r - from.r);
  const stepC = Math.sign(to.c - from.c);
  let r = from.r;
  let c = from.c;
  while (r !== to.r) {
    r += stepR;
    path.push({ r: r, c: c });
  }
  while (c !== to.c) {
    c += stepC;
    path.push({ r: r, c: c });
  }
  return path;
}

export function shortestPlan(size, start, stops, roofs) {
  const blocked = new Set((roofs || []).map(key));
  const stopAt = new Map();
  (stops || []).forEach(function (stop, index) {
    stopAt.set(key(stop), index);
  });
  const goal = (1 << stops.length) - 1;
  const queue = [{ r: start.r, c: start.c, mask: 0 }];
  const prev = new Map();
  const startKey = start.r + "," + start.c + ",0";
  prev.set(startKey, null);
  let foundKey = "";
  for (let qi = 0; qi < queue.length && !foundKey; qi++) {
    const cur = queue[qi];
    const curKey = cur.r + "," + cur.c + "," + cur.mask;
    if (cur.mask === goal) {
      foundKey = curKey;
      break;
    }
    for (let di = 0; di < DIRS.length; di++) {
      const dir = DIRS[di];
      const nr = cur.r + dir.dr;
      const nc = cur.c + dir.dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
      if (blocked.has(nr + "," + nc)) continue;
      let mask = cur.mask;
      const bit = stopAt.get(nr + "," + nc);
      if (bit != null) mask = mask | (1 << bit);
      const nextKey = nr + "," + nc + "," + mask;
      if (prev.has(nextKey)) continue;
      prev.set(nextKey, { from: curKey, move: dir.name });
      queue.push({ r: nr, c: nc, mask: mask });
    }
  }
  if (!foundKey) return null;
  const moves = [];
  let cursor = foundKey;
  while (prev.get(cursor)) {
    const step = prev.get(cursor);
    moves.push(step.move);
    cursor = step.from;
  }
  moves.reverse();
  return moves;
}

export function pathCells(start, moves) {
  const cells = [{ r: start.r, c: start.c }];
  let r = start.r;
  let c = start.c;
  for (let i = 0; i < moves.length; i++) {
    const dir = DIR_BY[moves[i]];
    if (!dir) break;
    r += dir.dr;
    c += dir.dc;
    cells.push({ r: r, c: c });
  }
  return cells;
}

function orderStops(start, moves, stops) {
  const waiting = new Map();
  stops.forEach(function (stop) {
    waiting.set(key(stop), stop);
  });
  const ordered = [];
  let r = start.r;
  let c = start.c;
  for (let i = 0; i < moves.length; i++) {
    const dir = DIR_BY[moves[i]];
    if (!dir) break;
    r += dir.dr;
    c += dir.dc;
    const id = r + "," + c;
    if (waiting.has(id)) {
      ordered.push(waiting.get(id));
      waiting.delete(id);
    }
  }
  if (ordered.length !== stops.length) return stops.map(function (stop) {
    return { r: stop.r, c: stop.c };
  });
  return ordered;
}

function refOf(cell) {
  return COLS.charAt(cell.c) + String(cell.r + 1);
}

function speechFor(level, stops) {
  if (level < 4) {
    return ["Plan the moves to the house.", "Then press Go."];
  }
  let line = "Deliver to " + stops[0].ref;
  for (let i = 1; i < stops.length; i++) line += ", then " + stops[i].ref;
  line += ".";
  if (level >= 6) {
    return ["Visit all 3 houses.", line, "Can you find the shortest way?", "Then press Go."];
  }
  return [line, "Then press Go."];
}

function pack(level, size, start, stops, roofs, plan) {
  const ordered = orderStops(start, plan, stops).map(function (stop) {
    return { r: stop.r, c: stop.c, ref: refOf(stop) };
  });
  const roofList = roofs.map(function (roof) {
    return { r: roof.r, c: roof.c };
  }).sort(function (a, b) {
    return a.r - b.r || a.c - b.c;
  });
  return {
    job: "route",
    level: level,
    size: size,
    start: { r: start.r, c: start.c },
    roofs: roofList,
    stops: ordered,
    answer: plan.slice(),
    speech: speechFor(level, ordered),
    hintText: "Follow the glowing arrows.",
  };
}

function pickRoofs(size, banned, count, rng) {
  const pool = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!banned.has(r + "," + c)) pool.push({ r: r, c: c });
    }
  }
  if (pool.length < count) return null;
  return shuffle(rng, pool).slice(0, count);
}

function build(level, rng) {
  const rule = RULES[level];
  const size = rule.size;
  const start = pick(rng, corners(size));
  const span = (size - 1) * 2;
  const farMin = level === 1 ? 3 : Math.min(rule.min, span);
  const farMax = level === 1 ? 4 : span;
  const options = farCells(size, start, farMin, farMax);
  if (!options.length) return null;
  const first = pick(rng, options);
  const stops = [first];
  if (rule.stops > 1) {
    const pool = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = { r: r, c: c };
        if (same(cell, start) || same(cell, first)) continue;
        pool.push(cell);
      }
    }
    const picked = shuffle(rng, pool);
    for (let i = 0; i < rule.stops - 1; i++) stops.push(picked[i]);
  }
  const open = shortestPlan(size, start, stops, []);
  if (!open) return null;
  let roofs = [];
  if (level === 2) {
    const alongRow = toward(start, first);
    const alongCol = towardColFirst(start, first);
    const spare = new Set(alongCol.map(key));
    const choices = alongRow.filter(function (cell) {
      return !same(cell, start) && !same(cell, first) && !spare.has(key(cell));
    });
    if (!choices.length) return null;
    roofs = [pick(rng, choices)];
  } else if (rule.roofs > 0) {
    const banned = new Set(pathCells(start, open).map(key));
    roofs = pickRoofs(size, banned, rule.roofs, rng);
    if (!roofs) return null;
  }
  const plan = shortestPlan(size, start, stops, roofs);
  if (!plan) return null;
  if (plan.length < rule.min || plan.length > rule.max) return null;
  const round = pack(level, size, start, stops, roofs, plan);
  if (!check(round, round.answer)) return null;
  return round;
}

function fallback(level) {
  if (level === 1) {
    return pack(1, 4, { r: 0, c: 0 }, [{ r: 0, c: 3 }], [], ["right", "right", "right"]);
  }
  const rule = RULES[level];
  const size = rule.size;
  const start = { r: 0, c: 0 };
  const far = { r: size - 1, c: size - 1 };
  const stops = [far];
  if (rule.stops >= 2) stops.push({ r: 0, c: size - 1 });
  if (rule.stops >= 3) stops.push({ r: size - 1, c: 0 });
  const open = shortestPlan(size, start, stops, []);
  const roofs = [];
  const used = new Set(pathCells(start, open).map(key));
  for (let r = 0; r < size && roofs.length < rule.roofs; r++) {
    for (let c = 0; c < size && roofs.length < rule.roofs; c++) {
      const cell = { r: r, c: c };
      if (used.has(key(cell))) continue;
      roofs.push(cell);
    }
  }
  const plan = shortestPlan(size, start, stops, roofs) || open;
  return pack(level, size, start, stops, roofs, plan);
}

export function generate(level, rng) {
  const n = clampLevel(level);
  for (let attempt = 0; attempt < 40; attempt++) {
    const round = build(n, rng);
    if (round) return round;
  }
  return fallback(n);
}

export function play(round, plan) {
  const frames = [];
  const seen = new Set();
  if (!round || !round.start) return { ok: false, frames: frames, seen: seen, bump: "" };
  let r = round.start.r;
  let c = round.start.c;
  frames.push({ r: r, c: c });
  const roofs = new Set((round.roofs || []).map(key));
  const stops = new Set((round.stops || []).map(key));
  if (!Array.isArray(plan)) return { ok: false, frames: frames, seen: seen, bump: "" };
  for (let i = 0; i < plan.length; i++) {
    const dir = DIR_BY[plan[i]];
    if (!dir) return { ok: false, frames: frames, seen: seen, bump: "up" };
    const nr = r + dir.dr;
    const nc = c + dir.dc;
    if (nr < 0 || nc < 0 || nr >= round.size || nc >= round.size || roofs.has(nr + "," + nc)) {
      return { ok: false, frames: frames, seen: seen, bump: plan[i] };
    }
    r = nr;
    c = nc;
    frames.push({ r: r, c: c });
    if (stops.has(r + "," + c)) seen.add(r + "," + c);
  }
  let ok = stops.size > 0;
  stops.forEach(function (id) {
    if (!seen.has(id)) ok = false;
  });
  return { ok: ok, frames: frames, seen: seen, bump: "" };
}

export function check(round, plan) {
  if (!round || !Array.isArray(plan)) return false;
  return play(round, plan).ok;
}

export function signature(round) {
  return [
    round.level,
    round.size,
    round.start.r + "," + round.start.c,
    round.stops.map(function (stop) { return stop.ref || key(stop); }).join(";"),
    round.roofs.map(key).join(";"),
    round.answer.join(","),
  ].join("|");
}
