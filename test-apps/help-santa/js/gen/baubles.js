/* Bauble rules. Pure generator. Items are { shape, color, n } or a number, or null for a gap. */

import { ri, pick, shuffle } from "./rng.js?v=6b28dd0b6-20261215222441";

export const SHAPES = ["round", "star", "bell", "drop"];
export const COLORS = ["red", "green", "gold", "blue", "silver"];

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

function item(shape, color, n) {
  return { shape, color, n: n == null ? null : n };
}

function differentPair(rng, list) {
  const a = pick(rng, list);
  let b = pick(rng, list);
  let guard = 0;
  while (b === a && guard < 8) {
    b = pick(rng, list);
    guard += 1;
  }
  if (b === a) b = list[(list.indexOf(a) + 1) % list.length];
  return [a, b];
}

function distinct(rng, list, count) {
  return shuffle(rng, list).slice(0, count);
}

export function sameItem(a, b) {
  if (typeof a === "number" || typeof b === "number") return a === b;
  if (!a || !b) return a === b;
  return a.shape === b.shape && a.color === b.color && (a.n == null ? null : a.n) === (b.n == null ? null : b.n);
}

function norm(value) {
  if (typeof value === "number") return "n:" + value;
  if (value && typeof value === "object" && value.shape == null && value.n != null) return "n:" + value.n;
  if (!value || typeof value !== "object") return "";
  return value.shape + "|" + value.color + "|" + (value.n == null ? "" : value.n);
}

function choicePool(correct, rng, makeDecoy, size) {
  const choices = [];
  for (const entry of correct) {
    const copy = typeof entry === "number" ? entry : item(entry.shape, entry.color, entry.n);
    if (!choices.some((have) => sameItem(have, copy))) choices.push(copy);
  }
  let guard = 0;
  while (choices.length < size && guard < 40) {
    guard += 1;
    const decoy = makeDecoy();
    if (choices.some((entry) => sameItem(entry, decoy))) continue;
    if (correct.some((entry) => sameItem(entry, decoy))) continue;
    choices.push(decoy);
  }
  return shuffle(rng, choices);
}

function finish(level, extra) {
  return Object.assign({
    job: "baubles",
    level,
    kind: "row",
    items: [],
    choices: [],
    answer: [],
    unit: 0,
    gapWhere: "end",
    hintText: "This group repeats.",
  }, extra);
}

function paint(rng) {
  return item(pick(rng, SHAPES), pick(rng, COLORS), null);
}

function decoyNear(rng, source) {
  const flip = rng() < 0.5;
  const shape = flip ? pick(rng, SHAPES.filter((name) => name !== source.shape)) : source.shape;
  const color = flip ? source.color : pick(rng, COLORS.filter((name) => name !== source.color));
  return item(shape || source.shape, color || source.color, null);
}

function repeatRound(level, unitItems, gaps, where, rng) {
  const unit = unitItems.length;
  const copies = where === "middle" ? 3 : 2;
  const items = [];
  for (let c = 0; c < copies; c++) items.push(...unitItems.map((entry) => item(entry.shape, entry.color, null)));
  const gapAt = [];
  if (where === "end") {
    for (let g = 0; g < gaps; g++) {
      items.push(null);
      gapAt.push(items.length - 1);
    }
  } else {
    const start = unit + Math.floor(unit / 2);
    for (let g = 0; g < gaps; g++) gapAt.push(start + g);
    gapAt.forEach((index) => {
      items[index] = null;
    });
  }
  const answer = gapAt.map((index) => {
    const at = index % unit;
    return item(unitItems[at].shape, unitItems[at].color, null);
  });
  const choices = choicePool(answer, rng, () => decoyNear(rng, answer[0]), answer.length === 1 ? 3 : 4);
  /* A one-gap round still offers a spare different bauble if the pool is short. */
  return finish(level, {
    kind: "row",
    items,
    answer,
    choices,
    unit,
    gapWhere: where,
    gaps: gapAt.length,
    hintText: "This group repeats.",
    hint: { type: "bracket", from: 0, to: unit - 1 },
  });
}

function unitFrom(code, a, b, c) {
  const map = { A: a, B: b, C: c };
  return code.split("").map((letter) => map[letter]);
}

function level1(rng) {
  const [shapeA, shapeB] = differentPair(rng, SHAPES);
  const [colorA, colorB] = differentPair(rng, COLORS);
  const thirdShape = SHAPES.find((name) => name !== shapeA && name !== shapeB) || shapeA;
  const thirdColor = COLORS.find((name) => name !== colorA && name !== colorB) || colorA;
  const a = item(shapeA, colorA, null);
  const b = item(shapeB, colorB, null);
  const c = item(thirdShape, thirdColor, null);
  const code = rng() < 0.5 ? "ABB" : "ABC";
  return repeatRound(1, unitFrom(code, a, b, c), 1, "end", rng);
}

function level2(rng) {
  const [shapeA, shapeB] = differentPair(rng, SHAPES);
  const [colorA, colorB] = differentPair(rng, COLORS);
  const a = item(shapeA, colorA, null);
  const b = item(shapeB, colorB, null);
  const cShape = SHAPES.find((name) => name !== shapeA && name !== shapeB) || "drop";
  const cColor = COLORS.find((name) => name !== colorA && name !== colorB) || "silver";
  const c = item(cShape, cColor, null);
  const roll = rng();
  /* Sample: red, red, gold, red, red, gold, ?, ? */
  if (roll < 0.4) {
    const red = item("round", "red", null);
    const gold = item("round", "gold", null);
    const round = repeatRound(2, [red, red, gold], 2, "end", rng);
    round.hintText = "Red, red, gold, then it starts again.";
    return round;
  }
  if (roll < 0.7) return repeatRound(2, unitFrom("AABB", a, b, c), 1, "middle", rng);
  return repeatRound(2, unitFrom("ABBC", a, b, c), 1, "middle", rng);
}

function level3(rng) {
  const colors = distinct(rng, COLORS, 2);
  const shapes = distinct(rng, SHAPES, 3);
  /* Colour repeats every 2, shape every 3. Six baubles show two full cycles of each. */
  const shown = 6;
  const items = [];
  for (let i = 0; i < shown; i++) {
    items.push(item(shapes[i % shapes.length], colors[i % colors.length], null));
  }
  items.push(null);
  const answer = [item(shapes[shown % shapes.length], colors[shown % colors.length], null)];
  const choices = choicePool(answer, rng, () => decoyNear(rng, answer[0]), 4);
  return finish(3, {
    kind: "two-rules",
    items,
    answer,
    choices,
    unit: 6,
    gapWhere: "end",
    gaps: 1,
    hintText: "Colour has one pattern. Shape has another.",
    hint: { type: "bracket", from: 0, to: 5 },
  });
}

function numberChoices(answerList, rng, spread) {
  const wanted = new Set(answerList);
  const choices = answerList.slice();
  let guard = 0;
  while (choices.length < 4 && guard < 30) {
    guard += 1;
    const bump = ri(rng, 1, spread);
    const decoy = answerList[0] + (rng() < 0.5 ? bump : -bump);
    if (decoy <= 0 || wanted.has(decoy) || choices.includes(decoy)) continue;
    choices.push(decoy);
  }
  while (choices.length < 4) choices.push(choices[choices.length - 1] + choices.length + 3);
  return shuffle(rng, choices);
}

function numberRound(level, shown, answer, diffs, rng, hintText) {
  const items = shown.concat(answer.map(() => null));
  /* For middle gaps the caller passes nulls inside `shown` and a separate answer. */
  return finish(level, {
    kind: "numbers",
    items: shown.includes(null) ? shown : items,
    answer,
    choices: numberChoices(answer, rng, Math.max(3, Math.abs(diffs[diffs.length - 1] || 2) + 2)),
    unit: 0,
    gapWhere: shown.includes(null) ? "middle" : "end",
    gaps: answer.length,
    diffs,
    hintText,
    hint: { type: "diffs" },
  });
}

function constantStep(rng, forced) {
  const step = forced ? 4 : ri(rng, 2, 6);
  const start = forced ? 3 : ri(rng, 1, 12);
  const shown = [0, 1, 2, 3].map((i) => start + i * step);
  const answer = start + 4 * step;
  const diffs = [step, step, step, step];
  return { shown, answer: [answer], diffs };
}

function level4(rng) {
  const seq = rng() < 0.2 ? constantStep(rng, true) : constantStep(rng, false);
  const round = numberRound(4, seq.shown, seq.answer, seq.diffs, rng, "Each step adds the same number.");
  round.kind = "add-const";
  return round;
}

function subtractSeq(rng) {
  const step = ri(rng, 2, 5);
  const answer = ri(rng, 1, 12);
  const last = answer + step;
  const shown = [3, 2, 1, 0].map((i) => last + i * step);
  return { shown, answer: [answer], diffs: [-step, -step, -step, -step], kind: "subtract" };
}

function doubleSeq(rng, forced) {
  const start = forced ? 2 : pick(rng, [1, 2, 3, 4, 5]);
  const shown = [start, start * 2, start * 4];
  const answer = start * 8;
  return { shown, answer: [answer], diffs: [start, start * 2, start * 4], kind: "double" };
}

function gridRound(level, rng) {
  const shapes = distinct(rng, SHAPES, 3);
  const colors = distinct(rng, COLORS, 3);
  const grid = [];
  for (let r = 0; r < 3; r++) {
    const row = [];
    for (let c = 0; c < 3; c++) row.push(item(shapes[r], colors[c], null));
    grid.push(row);
  }
  const gapR = ri(rng, 0, 2);
  const gapC = ri(rng, 0, 2);
  const answer = item(grid[gapR][gapC].shape, grid[gapR][gapC].color, null);
  grid[gapR][gapC] = null;
  const choices = choicePool([answer], rng, () => {
    return item(pick(rng, shapes), pick(rng, colors), null);
  }, 4);
  return finish(level, {
    kind: "grid",
    items: [],
    grid,
    gap: { r: gapR, c: gapC },
    answer: [answer],
    choices,
    unit: 3,
    gapWhere: "grid",
    gaps: 1,
    hintText: "Colour changes along the row. Shape changes down the column.",
    hint: { type: "grid", r: gapR, c: gapC },
  });
}

function level5(rng) {
  const roll = rng();
  if (roll < 0.34) {
    const seq = subtractSeq(rng);
    const round = numberRound(5, seq.shown, seq.answer, seq.diffs, rng, "Each step takes away the same number.");
    round.kind = "subtract";
    return round;
  }
  if (roll < 0.67) {
    const seq = rng() < 0.4 ? doubleSeq(rng, true) : doubleSeq(rng, false);
    const round = numberRound(5, seq.shown, seq.answer, seq.diffs, rng, "Each number is double the one before.");
    round.kind = "double";
    return round;
  }
  return gridRound(5, rng);
}

function growing(rng, forced) {
  const start = forced ? 1 : ri(rng, 1, 4);
  const first = forced ? 1 : ri(rng, 1, 3);
  const nums = [start];
  let step = first;
  while (nums.length < 6) {
    nums.push(nums[nums.length - 1] + step);
    step += 1;
  }
  const shown = nums.slice(0, 5);
  const diffs = [];
  for (let i = 0; i < 5; i++) diffs.push(nums[i + 1] - nums[i]);
  return { shown, answer: [nums[5]], diffs };
}

function twoMissing(rng) {
  const step = ri(rng, 2, 5);
  const start = ri(rng, 2, 10);
  const full = [0, 1, 2, 3, 4, 5].map((i) => start + i * step);
  const gaps = shuffle(rng, [1, 2, 3, 4]).slice(0, 2).sort((a, b) => a - b);
  const shown = full.slice();
  const answer = gaps.map((index) => shown[index]);
  gaps.forEach((index) => {
    shown[index] = null;
  });
  const diffs = [];
  for (let i = 0; i < full.length - 1; i++) diffs.push(step);
  return { shown, answer, diffs, kind: "two-missing" };
}

function level6(rng) {
  const roll = rng();
  if (roll < 0.42) {
    const seq = rng() < 0.55 ? growing(rng, true) : growing(rng, false);
    const round = numberRound(6, seq.shown, seq.answer, seq.diffs, rng, "The jump grows by one each time.");
    round.kind = "growing";
    return round;
  }
  if (roll < 0.7) {
    const seq = twoMissing(rng);
    const round = numberRound(6, seq.shown, seq.answer, seq.diffs, rng, "Two numbers are missing. The step stays the same.");
    round.kind = "two-missing";
    round.gapWhere = "middle";
    return round;
  }
  return gridRound(6, rng);
}

const BUILDERS = [level1, level2, level3, level4, level5, level6];

export function generate(level, rng) {
  return BUILDERS[clampLevel(level) - 1](rng);
}

export function check(round, answer) {
  const got = Array.isArray(answer) ? answer : [answer];
  if (!round || !round.answer || got.length !== round.answer.length) return false;
  return got.every((entry, index) => norm(entry) === norm(round.answer[index]));
}

export function signature(round) {
  const body = round.kind === "grid"
    ? JSON.stringify(round.grid)
    : (round.items || []).map((entry) => (entry == null ? "_" : norm(entry))).join(",");
  return [round.level, round.kind, body].join("|");
}
