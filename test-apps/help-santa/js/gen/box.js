/* Fit the box. Pure generator. No DOM.
   The box region is cut into connected pieces of 2 to 5 cells.
   answer is a list of { id, rot, r, c }: rot is quarter-turns clockwise from
   the piece's cells, and r, c is the top-left of that turned shape.
   rot 0 at the stored anchor is the cut the pieces came from.
   A piece's rotation field is how it starts in the tray (0 means unturned). */

import { shuffle } from "./rng.js?v=685796452-20261218121043";

const COLOURS = ["#a3262e", "#235c3f", "#d9a84a", "#3a6f9a", "#8d4a2f", "#2b8a86", "#7a3e6a"];

const SPECS = {
  1: { cols: 3, rows: 2, pieces: 3, turned: 0 },
  2: { cols: 3, rows: 3, pieces: 3, turned: 0 },
  3: { cols: 4, rows: 3, pieces: 4, turned: 1 },
  4: { cols: 4, rows: 4, pieces: 5, turned: 2 },
  5: { cols: 5, rows: 4, pieces: 6, turned: 3 },
  6: { cols: 6, rows: 6, pieces: 7, turned: 7 },
};

/* Hamiltonian paths. Consecutive cells share an edge, and the set is the shape. */
const CROSS = [
  [0, 2], [0, 3], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [4, 5],
  [4, 4], [4, 3], [5, 3], [5, 2], [4, 2], [4, 1], [4, 0], [3, 0],
  [2, 0], [1, 0], [1, 1], [1, 2], [2, 2], [2, 1], [3, 1], [3, 2],
  [3, 3], [3, 4], [2, 4], [2, 3],
];

const STAR = [
  [0, 2], [0, 3], [1, 3], [1, 4], [2, 4], [2, 5], [3, 5], [3, 4],
  [4, 4], [4, 3], [5, 3], [5, 2], [4, 2], [4, 1], [3, 1], [3, 0],
  [2, 0], [2, 1], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [3, 2],
];

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

function key(cell) {
  return cell.r + "," + cell.c;
}

export function rotateCells(cells, rot) {
  let cur = cells.map(function (cell) {
    return { r: cell.r, c: cell.c };
  });
  const turns = ((rot % 4) + 4) % 4;
  for (let i = 0; i < turns; i++) {
    cur = cur.map(function (cell) {
      return { r: cell.c, c: -cell.r };
    });
  }
  const minR = Math.min.apply(null, cur.map(function (cell) { return cell.r; }));
  const minC = Math.min.apply(null, cur.map(function (cell) { return cell.c; }));
  return cur.map(function (cell) {
    return { r: cell.r - minR, c: cell.c - minC };
  }).sort(function (a, b) {
    return a.r - b.r || a.c - b.c;
  });
}

function shapeKey(cells) {
  return rotateCells(cells, 0).map(key).join(";");
}

function snakePath(cols, rows, variant) {
  const path = [];
  const horizontal = variant % 2 === 0;
  if (horizontal) {
    for (let r = 0; r < rows; r++) {
      const cs = [];
      for (let c = 0; c < cols; c++) cs.push(c);
      const flip = variant < 4 ? r % 2 === 1 : r % 2 === 0;
      if (flip) cs.reverse();
      for (let i = 0; i < cs.length; i++) path.push({ r: r, c: cs[i] });
    }
  } else {
    for (let c = 0; c < cols; c++) {
      const rs = [];
      for (let r = 0; r < rows; r++) rs.push(r);
      const flip = variant < 4 ? c % 2 === 1 : c % 2 === 0;
      if (flip) rs.reverse();
      for (let i = 0; i < rs.length; i++) path.push({ r: rs[i], c: c });
    }
  }
  if (variant >= 6) path.reverse();
  return path;
}

function spinPath(path, turns) {
  let cur = path.map(function (cell) {
    return { r: cell.r, c: cell.c };
  });
  for (let t = 0; t < turns; t++) {
    cur = cur.map(function (cell) {
      return { r: cell.c, c: 5 - cell.r };
    });
  }
  return cur;
}

function oddPath(shape, turns, reverse) {
  const source = shape === "star" ? STAR : CROSS;
  let path = source.map(function (pair) {
    return { r: pair[0], c: pair[1] };
  });
  path = spinPath(path, turns);
  if (reverse) path.reverse();
  return path;
}

function splitSizes(total, count, rng) {
  const sizes = [];
  for (let i = 0; i < count; i++) sizes.push(2);
  let left = total - 2 * count;
  if (left < 0) return null;
  let guard = 0;
  while (left > 0 && guard < 200) {
    guard += 1;
    const room = [];
    for (let i = 0; i < count; i++) {
      if (sizes[i] < 5) room.push(i);
    }
    if (!room.length) return null;
    const index = room[Math.floor(rng() * room.length)];
    sizes[index] += 1;
    left -= 1;
  }
  return left === 0 ? sizes : null;
}

function evenSizes(total, count) {
  const sizes = [];
  for (let i = 0; i < count; i++) sizes.push(2);
  let left = total - 2 * count;
  let guard = 0;
  while (left > 0 && guard < count * 8) {
    const index = guard % count;
    guard += 1;
    if (sizes[index] >= 5) continue;
    sizes[index] += 1;
    left -= 1;
  }
  return left === 0 ? sizes : null;
}

function cutPath(path, sizes) {
  const pieces = [];
  let cursor = 0;
  for (let i = 0; i < sizes.length; i++) {
    const chunk = path.slice(cursor, cursor + sizes[i]);
    if (chunk.length !== sizes[i]) return null;
    pieces.push(chunk);
    cursor += sizes[i];
  }
  if (cursor !== path.length) return null;
  return pieces;
}

function visibleTurn(cells, rng) {
  const base = shapeKey(cells);
  const options = [];
  for (let rot = 1; rot <= 3; rot++) {
    if (shapeKey(rotateCells(cells, rot)) !== base) options.push(rot);
  }
  if (!options.length) return 1;
  return options[Math.floor(rng() * options.length)];
}

function speechFor(level) {
  if (level >= 3) {
    return ["Fill the box with all the pieces.", "Tap a piece to turn it."];
  }
  return ["Fill the box with all the pieces."];
}

function makeRound(level, path, cols, rows, shape, turned, rng) {
  const sizes = splitSizes(path.length, SPECS[level].pieces, rng) || evenSizes(path.length, SPECS[level].pieces);
  const chunks = sizes ? cutPath(path, sizes) : null;
  if (!chunks) return null;
  const pieces = chunks.map(function (chunk, id) {
    const anchorR = Math.min.apply(null, chunk.map(function (cell) { return cell.r; }));
    const anchorC = Math.min.apply(null, chunk.map(function (cell) { return cell.c; }));
    return {
      id: id,
      color: COLOURS[id % COLOURS.length],
      cells: rotateCells(chunk, 0),
      rotation: 0,
      turned: false,
      r: anchorR,
      c: anchorC,
    };
  });
  const order = shuffle(rng, pieces.map(function (piece) { return piece.id; }));
  for (let i = 0; i < turned && i < order.length; i++) {
    const piece = pieces[order[i]];
    piece.rotation = visibleTurn(piece.cells, rng);
    piece.turned = piece.rotation !== 0;
  }
  const region = path.map(function (cell) {
    return { r: cell.r, c: cell.c };
  }).sort(function (a, b) {
    return a.r - b.r || a.c - b.c;
  });
  const hint = pieces.find(function (piece) { return piece.rotation === 0; }) || pieces[0];
  const round = {
    job: "box",
    level: level,
    cols: cols,
    rows: rows,
    shape: shape,
    region: region,
    pieces: pieces,
    tray: shuffle(rng, pieces.map(function (piece) { return piece.id; })),
    hintId: hint.id,
    canTurn: level >= 3,
    turned: pieces.filter(function (piece) { return piece.turned; }).length,
    answer: pieces.map(function (piece) {
      return { id: piece.id, rot: 0, r: piece.r, c: piece.c };
    }),
    speech: speechFor(level),
    hintText: "Try the glowing piece in the outlined spot.",
  };
  if (round.turned !== turned) return null;
  if (!check(round, round.answer)) return null;
  return round;
}

function build(level, rng) {
  const spec = SPECS[level];
  if (level < 6) {
    const variant = Math.floor(rng() * 8);
    const path = snakePath(spec.cols, spec.rows, variant);
    return makeRound(level, path, spec.cols, spec.rows, "rect", spec.turned, rng);
  }
  const shape = rng() < 0.5 ? "cross" : "star";
  const turns = Math.floor(rng() * 4);
  const reverse = rng() < 0.5;
  const path = oddPath(shape, turns, reverse);
  return makeRound(level, path, 6, 6, shape, spec.turned, rng);
}

export function generate(level, rng) {
  const n = clampLevel(level);
  for (let attempt = 0; attempt < 12; attempt++) {
    const round = build(n, rng);
    if (round) return round;
  }
  const spec = SPECS[n];
  if (n < 6) {
    return makeRound(n, snakePath(spec.cols, spec.rows, 0), spec.cols, spec.rows, "rect", spec.turned, rng);
  }
  return makeRound(6, oddPath("cross", 0, false), 6, 6, "cross", 7, rng);
}

export function check(round, placements) {
  if (!round || !Array.isArray(placements) || placements.length !== round.pieces.length) return false;
  const region = new Set(round.region.map(key));
  const covered = new Set();
  const seen = new Set();
  for (let i = 0; i < placements.length; i++) {
    const place = placements[i];
    if (!place || seen.has(place.id)) return false;
    const piece = round.pieces.find(function (item) { return item.id === place.id; });
    if (!piece) return false;
    if (!Number.isInteger(place.r) || !Number.isInteger(place.c)) return false;
    seen.add(place.id);
    const rot = Number.isInteger(place.rot) ? ((place.rot % 4) + 4) % 4 : 0;
    const shape = rotateCells(piece.cells, rot);
    for (let k = 0; k < shape.length; k++) {
      const r = shape[k].r + place.r;
      const c = shape[k].c + place.c;
      const id = r + "," + c;
      if (!region.has(id) || covered.has(id)) return false;
      covered.add(id);
    }
  }
  return seen.size === round.pieces.length && covered.size === region.size;
}

export function signature(round) {
  return [
    round.level,
    round.shape,
    round.region.map(key).join("."),
    round.pieces.map(function (piece) {
      return piece.rotation + "@" + piece.r + "," + piece.c + ":" + piece.cells.map(key).join(".");
    }).join("/"),
    round.tray.join(","),
  ].join("|");
}
