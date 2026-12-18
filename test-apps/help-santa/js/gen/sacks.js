/* Equal sacks. Pure generator. Pad rounds answer with a number.
   Fact rounds answer with the matching fact, such as "6 × 4". */

import { ri, pick, shuffle } from "./rng.js?v=76123d548-20261218165013";

const STEPS_EASY = [2, 5, 10];
const STEPS_GROUPS = [2, 3, 4, 5];

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

function factChoices(a, b, rng) {
  const correct = a + " \u00d7 " + b;
  const add = a + " + " + b;
  const other = (a + b) + " \u00d7 " + b;
  return shuffle(rng, [correct, add, other]);
}

function withChoices(lines, choices) {
  const speech = lines.slice();
  for (let i = 0; i < choices.length; i++) speech.push(choices[i] + ".");
  return speech;
}

function groupsRound(level, groups, each) {
  const answer = groups * each;
  const line = groups + " sacks. " + each + " presents in each sack. How many presents?";
  return {
    job: "sacks",
    level: level,
    kind: "groups",
    mode: "pad",
    picture: "sacks",
    groups: groups,
    each: each,
    rows: groups,
    cols: each,
    a: groups,
    b: each,
    total: answer,
    lines: [line],
    options: [],
    speech: [line],
    hintText: "Count up by " + each + " each time.",
    answer: answer,
  };
}

function pickGroups(level, rng, minN, maxN, steps, maxAnswer) {
  for (let guard = 0; guard < 40; guard++) {
    const groups = ri(rng, minN, maxN);
    const each = pick(rng, steps);
    if (groups * each <= maxAnswer) return groupsRound(level, groups, each);
  }
  return groupsRound(level, minN, steps[0]);
}

function factRound(level, groups, each, rng, line) {
  const choices = factChoices(groups, each, rng);
  const options = choices.map(function (text) {
    return { value: text, label: text + "." };
  });
  return {
    job: "sacks",
    level: level,
    kind: "fact",
    mode: "choices",
    picture: level >= 4 ? "baubles" : "sacks",
    groups: groups,
    each: each,
    rows: groups,
    cols: each,
    a: groups,
    b: each,
    total: groups * each,
    lines: [line],
    options: options,
    speech: withChoices([line], choices),
    hintText: "Count up by " + each + " each time.",
    answer: groups + " \u00d7 " + each,
  };
}

function arrayCount(level, rows, cols, picture) {
  const answer = rows * cols;
  const line = rows + " rows of " + cols + " baubles. How many baubles?";
  return {
    job: "sacks",
    level: level,
    kind: "array",
    mode: "pad",
    picture: picture,
    groups: rows,
    each: cols,
    rows: rows,
    cols: cols,
    a: rows,
    b: cols,
    total: answer,
    lines: [line],
    options: [],
    speech: [line],
    hintText: "Add " + cols + " for each row.",
    answer: answer,
  };
}

function arrayFact(level, rows, cols, rng) {
  const line = rows + " rows of " + cols + " baubles. Which fact matches?";
  const made = factRound(level, rows, cols, rng, line);
  made.kind = "fact";
  made.picture = "baubles";
  made.hintText = "Add " + cols + " for each row.";
  return made;
}

function pickArray(rng) {
  if (rng() < 0.12) return { rows: 6, cols: 4 };
  return { rows: ri(rng, 2, 6), cols: ri(rng, 2, 6) };
}

function shareRound(level, groups, each, pictured) {
  const total = groups * each;
  const line = total + " presents shared into " + groups + " sacks. How many in each sack?";
  return {
    job: "sacks",
    level: level,
    kind: "share",
    mode: "pad",
    picture: pictured ? "empty" : "none",
    groups: groups,
    each: each,
    rows: 0,
    cols: 0,
    a: total,
    b: groups,
    total: total,
    lines: [line],
    options: [],
    speech: [line],
    hintText: "Count up by " + groups + " until you reach " + total + ".",
    answer: each,
  };
}

function pickShare(level, rng, pictured) {
  if (level === 6 && rng() < 0.12) return shareRound(level, 7, 8, pictured);
  const groups = ri(rng, 2, 10);
  const each = ri(rng, 2, 10);
  return shareRound(level, groups, each, pictured);
}

function bareTimes(level, a, b) {
  const line = a + " \u00d7 " + b + " = ?";
  return {
    job: "sacks",
    level: level,
    kind: "times",
    mode: "pad",
    picture: "none",
    groups: 0,
    each: 0,
    rows: a,
    cols: b,
    a: a,
    b: b,
    total: a * b,
    lines: [line],
    options: [],
    speech: [line],
    hintText: "Count up by " + b + " each time.",
    answer: a * b,
  };
}

function timesArray(level, rng) {
  let a;
  let b;
  if (rng() < 0.08) {
    a = 10;
    b = 10;
  } else {
    a = ri(rng, 2, 10);
    b = ri(rng, 2, 10);
  }
  const picture = a * b > 30 ? "dots" : "baubles";
  const round = arrayCount(level, a, b, picture);
  round.kind = "times";
  return round;
}

function level1(rng) {
  return pickGroups(1, rng, 2, 5, STEPS_EASY, 100);
}

function level2(rng) {
  return pickGroups(2, rng, 2, 6, STEPS_EASY, 50);
}

function level3(rng) {
  const groups = ri(rng, 2, 5);
  const each = pick(rng, STEPS_GROUPS);
  if (rng() < 0.5) {
    const line = groups + " sacks. " + each + " presents in each sack. Which fact matches?";
    return factRound(3, groups, each, rng, line);
  }
  return groupsRound(3, groups, each);
}

function level4(rng) {
  const size = pickArray(rng);
  if (rng() < 0.5) return arrayFact(4, size.rows, size.cols, rng);
  return arrayCount(4, size.rows, size.cols, "baubles");
}

function level5(rng) {
  if (rng() < 0.5) return timesArray(5, rng);
  return pickShare(5, rng, true);
}

function level6(rng) {
  if (rng() < 0.5) return pickShare(6, rng, false);
  if (rng() < 0.12) return bareTimes(6, 9, 7);
  return bareTimes(6, ri(rng, 2, 10), ri(rng, 2, 10));
}

const BUILDERS = [level1, level2, level3, level4, level5, level6];

export function generate(level, rng) {
  return BUILDERS[clampLevel(level) - 1](rng);
}

function normFact(value) {
  return String(value).trim().replace(/[.?!]+$/g, "").replace(/\s+/g, " ");
}

export function check(round, answer) {
  if (!round) return false;
  if (round.mode === "choices") {
    return normFact(answer) === normFact(round.answer);
  }
  if (typeof answer !== "number" && typeof answer !== "string") return false;
  if (typeof answer === "string" && answer.trim() === "") return false;
  const n = typeof answer === "number" ? answer : Number(answer);
  return Number.isInteger(n) && n === round.answer;
}

export function signature(round) {
  const choice = (round.options || []).map(function (opt) { return opt.value; }).join(",");
  return [
    round.level,
    round.kind,
    round.a,
    round.b,
    round.answer,
    choice,
  ].join("|");
}
