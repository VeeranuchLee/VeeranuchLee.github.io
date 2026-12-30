/* Add and take away. Pure generator: generate(level, rng) and check(round, answer). */

import { ri, pick } from "./rng.js?v=6f5f9861b-20261230231158";

export const TOYS = ["teddy", "train", "ball", "drum", "kite", "doll", "robot", "boat", "puppet", "car"];
export const PLACES = ["London", "Paris", "Sydney", "Bangkok", "Rome", "Tokyo"];

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

/* Verb agreement for story text: one(n, "rolls", "roll"). */
function one(n, singular, many) { return n === 1 ? singular : many; }

export function plural(toy, n) {
  if (n === 1) return toy;
  if (toy === "teddy") return "teddies";
  return toy + "s";
}

function twoPlaces(rng) {
  const first = pick(rng, PLACES);
  let second = pick(rng, PLACES);
  let guard = 0;
  while (second === first && guard < 8) {
    second = pick(rng, PLACES);
    guard += 1;
  }
  if (second === first) second = first === "London" ? "Paris" : "London";
  return [first, second];
}

function base(level, extra) {
  return Object.assign({
    job: "add",
    level,
    groups: [],
    places: [],
    line: null,
    take: 0,
  }, extra);
}

function addWithin(rng, maxSum) {
  const a = ri(rng, 1, maxSum - 1);
  const b = ri(rng, 1, maxSum - a);
  return { a, b, answer: a + b };
}

function subWithin(rng, maxN) {
  /* At least three to start with and one left: "1 puppet, 1 rides away" is no question. */
  const a = ri(rng, 3, maxN);
  const b = ri(rng, 1, a - 1);
  return { a, b, answer: a - b };
}

function pictureAdd(level, rng, maxSum, visual) {
  const toy = pick(rng, TOYS);
  const sum = addWithin(rng, maxSum);
  const templates = [
    `${sum.a} ${plural(toy, sum.a)} ${one(sum.a, "is", "are")} on the bench. ${sum.b} more ${one(sum.b, "rolls", "roll")} in. How many now?`,
    `${sum.a} ${plural(toy, sum.a)} ${one(sum.a, "sits", "sit")} in the workshop. ${sum.b} more ${one(sum.b, "comes", "come")} off the line. How many?`,
  ];
  return base(level, {
    op: "add",
    visual,
    toy,
    parts: { a: sum.a, b: sum.b },
    answer: sum.answer,
    groups: [
      { toy, count: sum.a },
      { toy, count: sum.b },
    ],
    prompt: pick(rng, templates),
    hintText: "Group them into tens and ones.",
  });
}

function pictureSub(level, rng, maxN, visual) {
  const toy = pick(rng, TOYS);
  const sum = subWithin(rng, maxN);
  const templates = [
    `There ${one(sum.a, "is", "are")} ${sum.a} ${plural(toy, sum.a)}. ${sum.b} ${one(sum.b, "goes", "go")} on the sleigh. How many are left?`,
    `${sum.a} ${plural(toy, sum.a)} ${one(sum.a, "is", "are")} ready. ${sum.b} ${one(sum.b, "rides", "ride")} away. How many are left?`,
  ];
  return base(level, {
    op: "sub",
    visual,
    toy,
    parts: { a: sum.a, b: sum.b },
    answer: sum.answer,
    take: sum.b,
    groups: [{ toy, count: sum.a }],
    prompt: pick(rng, templates),
    hintText: "Count the ones that stay.",
  });
}

/* Two-digit plus one-digit, ones digits do not cross ten, total stays within 100. */
function addNoCross(rng) {
  const tens = ri(rng, 1, 9);
  const ones = ri(rng, 0, 8);
  const a = tens * 10 + ones;
  const b = ri(rng, 1, 9 - ones);
  return { a, b, answer: a + b };
}

/* Two-digit minus one-digit. The approved level-4 sample (24 - 9) crosses a ten,
   so story take-aways at this level may borrow. The result stays at least 0. */
function subOneDigit(rng) {
  const a = ri(rng, 10, 99);
  const b = ri(rng, 1, 9);
  return { a, b, answer: a - b };
}

function addCross(rng) {
  let guard = 0;
  while (guard < 20) {
    guard += 1;
    const tens = ri(rng, 1, 8);
    const ones = ri(rng, 1, 9);
    const room = 9 - (10 - ones) + 1;
    const b = (10 - ones) + ri(rng, 0, Math.max(0, 9 - (10 - ones)));
    const a = tens * 10 + ones;
    if (ones + b >= 10 && b <= 9 && a + b <= 100) return { a, b, answer: a + b };
    if (room < 1) continue;
  }
  return { a: 28, b: 5, answer: 33 };
}

function subBorrow(rng) {
  const tens = ri(rng, 2, 9);
  const ones = ri(rng, 0, 7);
  const a = tens * 10 + ones;
  const b = ri(rng, ones + 1, 9);
  return { a, b, answer: a - b };
}

function missingWithin(rng, maxTotal) {
  const total = ri(rng, 4, maxTotal);
  const known = ri(rng, 1, total - 1);
  return { known, total, answer: total - known, blankFirst: rng() < 0.5 };
}

function lineFor(start, end) {
  const top = Math.max(10, Math.ceil(Math.max(start, end) / 10) * 10);
  return { start, end, min: 0, max: Math.min(100, top) };
}

function level1(rng) {
  if (rng() < 0.5) return pictureAdd(1, rng, 10, "pictures");
  return pictureSub(1, rng, 10, "pictures");
}

function level2(rng) {
  /* Sample: 7 teddies and 5 more. */
  if (rng() < 0.12) {
    return base(2, {
      op: "add",
      visual: "frames",
      toy: "teddy",
      parts: { a: 7, b: 5 },
      answer: 12,
      groups: [
        { toy: "teddy", count: 7 },
        { toy: "teddy", count: 5 },
      ],
      prompt: "7 teddies, 5 more come off the line. How many?",
      hintText: "Fill a ten, then count the ones left over.",
    });
  }
  if (rng() < 0.5) return pictureAdd(2, rng, 20, "frames");
  return pictureSub(2, rng, 20, "frames");
}

function level3(rng) {
  /* Sample shape: 8 + ? = 15. */
  let missing;
  if (rng() < 0.12) missing = { known: 8, total: 15, answer: 7, blankFirst: false };
  else missing = missingWithin(rng, 20);
  const toy = pick(rng, TOYS);
  const blank = missing.blankFirst ? "?" : String(missing.known);
  const other = missing.blankFirst ? String(missing.known) : "?";
  const prompt = missing.blankFirst
    ? `Some ${plural(toy, 2)} are here. ${missing.known} more ${one(missing.known, "makes", "make")} ${missing.total}. How many were here?`
    : `${missing.known} ${plural(toy, missing.known)} ${one(missing.known, "is", "are")} here. How many more make ${missing.total}?`;
  return base(3, {
    op: "missing",
    visual: "frames",
    toy,
    parts: { known: missing.known, total: missing.total, blankFirst: missing.blankFirst },
    answer: missing.answer,
    groups: [{ toy, count: missing.known }],
    frameTotal: missing.total,
    equation: `${blank} + ${other} = ${missing.total}`,
    prompt,
    hintText: "Count on from the toys you can see.",
  });
}

function storySub(level, rng, parts, toy) {
  const name = toy || pick(rng, TOYS);
  return base(level, {
    op: "sub",
    visual: "line",
    toy: name,
    parts: { a: parts.a, b: parts.b },
    answer: parts.answer,
    take: parts.b,
    groups: [],
    line: lineFor(parts.a, parts.answer),
    bundles: { tens: Math.floor(parts.a / 10), ones: parts.a % 10 },
    prompt: `The workshop made ${parts.a} ${plural(name, parts.a)}. ${parts.b} went on the sleigh. How many are left?`,
    hintText: "Jump back along the number line.",
  });
}

function storyAdd(level, rng, parts, toy) {
  const name = toy || pick(rng, TOYS);
  return base(level, {
    op: "add",
    visual: "line",
    toy: name,
    parts: { a: parts.a, b: parts.b },
    answer: parts.answer,
    groups: [],
    line: lineFor(parts.a, parts.answer),
    bundles: { tens: Math.floor(parts.a / 10), ones: parts.a % 10 },
    prompt: `The workshop has ${parts.a} ${plural(name, parts.a)}. ${parts.b} more ${one(parts.b, "arrives", "arrive")}. How many now?`,
    hintText: "Jump on along the number line.",
  });
}

function level4(rng) {
  /* Sample: 24 trains, 9 went, 15 left. */
  if (rng() < 0.14) return storySub(4, rng, { a: 24, b: 9, answer: 15 }, "train");
  if (rng() < 0.5) return storyAdd(4, rng, addNoCross(rng), null);
  return storySub(4, rng, subOneDigit(rng), null);
}

function storyMissing(level, rng, missing) {
  const toy = pick(rng, TOYS);
  const known = missing.blankFirst ? missing.total - missing.answer : missing.known;
  const prompt = missing.blankFirst
    ? `? + ${missing.known} = ${missing.total}. What is the missing number?`
    : `${missing.known} + ? = ${missing.total}. What is the missing number?`;
  return base(level, {
    op: "missing",
    visual: "line",
    toy,
    parts: { known: missing.known, total: missing.total, blankFirst: !!missing.blankFirst },
    answer: missing.answer,
    groups: [],
    line: lineFor(missing.known, missing.total),
    equation: missing.blankFirst
      ? `? + ${missing.known} = ${missing.total}`
      : `${known} + ? = ${missing.total}`,
    prompt,
    hintText: "Jump from the number you know to the total.",
  });
}

function level5(rng) {
  /* Sample: ? + 17 = 40. */
  if (rng() < 0.16) {
    return storyMissing(5, rng, { known: 17, total: 40, answer: 23, blankFirst: true });
  }
  const roll = rng();
  if (roll < 0.34) return storyAdd(5, rng, addCross(rng), null);
  if (roll < 0.67) return storySub(5, rng, subBorrow(rng), null);
  const missing = missingWithin(rng, 100);
  /* Keep a two-digit partner often, so the jump is a real one. */
  if (missing.known < 10 && missing.total > 20) missing.known = ri(rng, 10, missing.total - 1);
  missing.answer = missing.total - missing.known;
  return storyMissing(5, rng, missing);
}

function twoStep(rng, fixed) {
  let start;
  let a;
  let b;
  let places;
  if (fixed) {
    start = 50;
    a = 18;
    b = 17;
    places = ["London", "Paris"];
  } else {
    start = ri(rng, 30, 100);
    a = ri(rng, 5, Math.max(5, start - 6));
    b = ri(rng, 1, start - a);
    places = twoPlaces(rng);
  }
  const answer = start - a - b;
  return base(6, {
    op: "twostep",
    visual: "line",
    toy: "present",
    parts: { start, a, b },
    answer,
    places,
    groups: [],
    line: lineFor(start, answer),
    bundles: { tens: Math.floor(start / 10), ones: start % 10 },
    prompt: `Santa had ${start} presents. He gave ${a} in ${places[0]} and ${b} in ${places[1]}. How many are left?`,
    hintText: "Take away one city, then the other.",
  });
}

function level6(rng) {
  if (rng() < 0.16) return twoStep(rng, true);
  return twoStep(rng, false);
}

const BUILDERS = [level1, level2, level3, level4, level5, level6];

export function generate(level, rng) {
  const n = clampLevel(level);
  return BUILDERS[n - 1](rng);
}

export function check(round, answer) {
  if (typeof answer !== "number" && typeof answer !== "string") return false;
  if (typeof answer === "string" && answer.trim() === "") return false;
  const n = typeof answer === "number" ? answer : Number(answer);
  return Number.isInteger(n) && n === round.answer;
}

export function signature(round) {
  return [round.level, round.op, round.prompt].join("|");
}
