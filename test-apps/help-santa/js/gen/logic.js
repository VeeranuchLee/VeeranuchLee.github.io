/* Whose present? Pure logic-grid generator.
   A round is kept only when exactly one assignment fits the clues. */

import { shuffle } from "./rng.js?v=76123d548-20261218165013";

const ORDER = ["Ava", "Ben", "Mia", "Leo"];

const CAST = [
  { name: "Ava", age: 9 },
  { name: "Ben", age: 8 },
  { name: "Mia", age: 6 },
  { name: "Leo", age: 7 },
];

const TOYS = [
  { name: "teddy", round: false },
  { name: "train", round: false },
  { name: "ball", round: true },
  { name: "drum", round: false }  /* painted as a cylinder: only the ball reads as round */,
  { name: "kite", round: false },
  { name: "doll", round: false },
  { name: "robot", round: false },
  { name: "boat", round: false },
  { name: "puppet", round: false },
  { name: "car", round: false },
];

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

function permutations(list) {
  if (list.length <= 1) return [list.slice()];
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const rest = list.slice(0, i).concat(list.slice(i + 1));
    for (const perm of permutations(rest)) out.push([list[i]].concat(perm));
  }
  return out;
}

function byName(list, name) {
  return list.find((entry) => entry.name === name);
}

export function clueHolds(clue, assignment, round) {
  if (!clue || !assignment) return false;
  if (clue.type === "is") return assignment[clue.child] === clue.toy;
  if (clue.type === "not") return assignment[clue.child] !== clue.toy;
  if (clue.type === "round" || clue.type === "notRound") {
    const toy = byName(round.presents, assignment[clue.child]);
    if (!toy) return false;
    return clue.type === "round" ? !!toy.round : !toy.round;
  }
  if (clue.type === "older" || clue.type === "younger") {
    const ownerName = Object.keys(assignment).find((name) => assignment[name] === clue.toy);
    const owner = byName(round.children, ownerName);
    const than = byName(round.children, clue.than);
    if (!owner || !than) return false;
    return clue.type === "older" ? owner.age > than.age : owner.age < than.age;
  }
  return false;
}

export function countSolutions(round) {
  const kids = round.children.map((child) => child.name);
  const toys = round.presents.map((toy) => toy.name);
  let found = 0;
  for (const perm of permutations(toys)) {
    const assignment = {};
    kids.forEach((name, i) => {
      assignment[name] = perm[i];
    });
    if (round.clues.every((clue) => clueHolds(clue, assignment, round))) {
      found += 1;
      if (found > 1) return found;
    }
  }
  return found;
}

function sentence(clue) {
  if (clue.type === "is") return clue.child + "'s present is the " + clue.toy + ".";
  if (clue.type === "not") {
    if (clue.phrase === "get") return clue.child + " does not get the " + clue.toy + ".";
    return clue.child + "'s present is not the " + clue.toy + ".";
  }
  if (clue.type === "older") return "The " + clue.toy + " is for someone older than " + clue.than + ".";
  if (clue.type === "younger") return "The " + clue.toy + " is for someone younger than " + clue.than + ".";
  if (clue.type === "round") return clue.child + "'s present is round.";
  if (clue.type === "notRound") return clue.child + "'s present is not round.";
  return "";
}

function withText(clue) {
  const next = Object.assign({}, clue);
  next.text = sentence(next);
  if (next.type === "is" || next.type === "not") {
    next.card = { child: next.child, symbol: next.type === "is" ? "is" : "not", toy: next.toy };
  } else {
    next.card = null;
  }
  return next;
}

function hintCross(round) {
  for (let i = 0; i < round.clues.length; i++) {
    const clue = round.clues[i];
    if (clue.type === "not") return { child: clue.child, toy: clue.toy, clue: i };
    if (clue.type === "is") {
      const other = round.presents.find((toy) => toy.name !== clue.toy);
      if (other) return { child: clue.child, toy: other.name, clue: i };
    }
    if (clue.type === "round" || clue.type === "notRound") {
      const wantRound = clue.type === "round";
      const toy = round.presents.find((entry) => !!entry.round !== wantRound);
      if (toy) return { child: clue.child, toy: toy.name, clue: i };
    }
    if (clue.type === "older" || clue.type === "younger") {
      const than = byName(round.children, clue.than);
      const blocked = round.children.find((child) => (
        clue.type === "older" ? child.age <= than.age : child.age >= than.age
      ));
      if (blocked) return { child: blocked.name, toy: clue.toy, clue: i };
    }
  }
  return null;
}

function pack(level, children, presents, clues, solution) {
  const showCards = level <= 4;
  const round = {
    job: "logic",
    level,
    children,
    presents,
    clues: clues.map((clue) => {
      const next = withText(clue);
      if (!showCards) next.card = null;
      return next;
    }),
    solution,
    showCards,
    showAges: clues.some((clue) => clue.type === "older" || clue.type === "younger"),
    hintText: "This clue marks one present out.",
  };
  round.hintCross = hintCross(round);
  round.answer = Object.assign({}, solution);
  return round;
}

function pickChildren(count, rng) {
  return shuffle(rng, CAST).slice(0, count).sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name));
}

function pickToys(count, rng, needBothRounds) {
  if (needBothRounds) {
    const rounds = TOYS.filter((toy) => toy.round);
    const others = shuffle(rng, TOYS.filter((toy) => !toy.round)).slice(0, count - rounds.length);
    return shuffle(rng, rounds.concat(others));
  }
  return shuffle(rng, TOYS).slice(0, count);
}

function assign(children, presents, rng) {
  const names = shuffle(rng, presents.map((toy) => toy.name));
  const solution = {};
  children.forEach((child, i) => {
    solution[child.name] = names[i];
  });
  return solution;
}

function trueClues(children, presents, solution, level) {
  const pool = [];
  for (const child of children) {
    const toy = solution[child.name];
    if (level === 1 || level === 2 || level === 4) {
      pool.push({ type: "is", child: child.name, toy });
    }
    for (const present of presents) {
      if (present.name === toy) continue;
      const phrase = level >= 6 && rngPhrase(present, child) ? "get" : "is";
      pool.push({ type: "not", child: child.name, toy: present.name, phrase });
    }
    if (level >= 6) {
      const info = byName(presents, toy);
      pool.push(info && info.round
        ? { type: "round", child: child.name }
        : { type: "notRound", child: child.name });
    }
  }
  if (level >= 4) {
    for (const present of presents) {
      const owner = children.find((child) => solution[child.name] === present.name);
      for (const other of children) {
        if (other.name === owner.name) continue;
        if (owner.age > other.age) pool.push({ type: "older", toy: present.name, than: other.name });
        if (owner.age < other.age) pool.push({ type: "younger", toy: present.name, than: other.name });
      }
    }
  }
  return pool;
}

function rngPhrase(present, child) {
  /* Stable variety without an rng here: use the names so tests stay a pure function of the caller. */
  return (present.name.length + child.name.length) % 2 === 0;
}

function allowed(clue, level, chosen) {
  if (level === 3) return clue.type === "not";
  if (level === 6 && clue.type === "is") return false;
  if ((level === 4 || level === 5) && clue.type === "is") {
    return !chosen.some((item) => item.type === "is");
  }
  if (level === 2) {
    const hasIs = chosen.some((item) => item.type === "is");
    const hasNot = chosen.some((item) => item.type === "not");
    if (!hasIs) return clue.type === "is";
    if (!hasNot) return clue.type === "not";
    return false;
  }
  return clue.type === "is" || clue.type === "not" || clue.type === "older" || clue.type === "younger" || clue.type === "round" || clue.type === "notRound";
}

function composition(clues, level) {
  if (level === 1) return clues.length === 1;
  if (level === 2) {
    return clues.length === 2 && clues.some((clue) => clue.type === "is") && clues.some((clue) => clue.type === "not");
  }
  if (level === 3) return clues.length >= 3 && clues.every((clue) => clue.type === "not");
  if (level === 4) return clues.some((clue) => clue.type === "older" || clue.type === "younger");
  if (level === 5) return clues.length >= 4;
  if (level === 6) {
    return clues.length >= 4
      && clues.some((clue) => clue.type === "round" || clue.type === "notRound")
      && clues.some((clue) => clue.type === "not");
  }
  return true;
}

const LIMITS = {
  1: { n: 2, min: 1, max: 1 },
  2: { n: 3, min: 2, max: 2 },
  3: { n: 3, min: 3, max: 4 },
  4: { n: 3, min: 3, max: 4 },
  5: { n: 4, min: 4, max: 5 },
  6: { n: 4, min: 4, max: 6 },
};

function attempt(level, rng) {
  const limits = LIMITS[level];
  const children = pickChildren(limits.n, rng);
  const presents = pickToys(limits.n, rng, level >= 6);
  const solution = assign(children, presents, rng);
  const pool = shuffle(rng, trueClues(children, presents, solution, level));
  const chosen = [];
  for (const clue of pool) {
    const ready = countSolutions(pack(level, children, presents, chosen, solution));
    if (ready === 1 && chosen.length >= limits.min && composition(chosen, level)) break;
    if (chosen.length >= limits.max) continue;
    if (!allowed(clue, level, chosen)) continue;
    const next = chosen.concat([clue]);
    const n = countSolutions(pack(level, children, presents, next, solution));
    if (n < 1) continue;
    chosen.push(clue);
  }
  if (countSolutions(pack(level, children, presents, chosen, solution)) !== 1) return null;
  if (!composition(chosen, level)) return null;
  if (chosen.length < limits.min || chosen.length > limits.max) return null;
  const round = pack(level, children, presents, chosen, solution);
  if (!round.hintCross) return null;
  return round;
}

function hand(level, children, presentNames, clueList, solution) {
  const presentSet = presentNames.map((name) => TOYS.find((toy) => toy.name === name));
  const cast = children.map((name) => CAST.find((child) => child.name === name));
  return pack(level, cast, presentSet, clueList, solution);
}

function fallback(level) {
  if (level === 1) {
    return hand(1, ["Ava", "Ben"], ["drum", "ball"], [
      { type: "not", child: "Ben", toy: "drum" },
    ], { Ava: "drum", Ben: "ball" });
  }
  if (level === 2) {
    return hand(2, ["Ava", "Ben", "Mia"], ["kite", "ball", "drum"], [
      { type: "is", child: "Ava", toy: "kite" },
      { type: "not", child: "Ben", toy: "drum" },
    ], { Ava: "kite", Ben: "ball", Mia: "drum" });
  }
  if (level === 3) {
    return hand(3, ["Ava", "Ben", "Mia"], ["kite", "ball", "drum"], [
      { type: "not", child: "Ava", toy: "kite" },
      { type: "not", child: "Ava", toy: "ball" },
      { type: "not", child: "Ben", toy: "kite" },
    ], { Ava: "drum", Ben: "ball", Mia: "kite" });
  }
  if (level === 4) {
    return hand(4, ["Ava", "Ben", "Mia"], ["kite", "ball", "teddy"], [
      { type: "older", toy: "kite", than: "Mia" },
      { type: "not", child: "Ben", toy: "kite" },
      { type: "not", child: "Mia", toy: "ball" },
    ], { Ava: "kite", Ben: "ball", Mia: "teddy" });
  }
  if (level === 5) {
    return hand(5, ["Ava", "Ben", "Mia", "Leo"], ["ball", "drum", "kite", "teddy"], [
      { type: "older", toy: "kite", than: "Ben" },
      { type: "notRound", child: "Mia" },
      { type: "not", child: "Leo", toy: "ball" },
      { type: "round", child: "Ben" },
      { type: "not", child: "Mia", toy: "drum" },
    ], { Ava: "kite", Ben: "ball", Mia: "teddy", Leo: "drum" });
  }
  return hand(6, ["Ava", "Ben", "Mia", "Leo"], ["ball", "drum", "kite", "car"], [
    { type: "round", child: "Ava" },
    { type: "not", child: "Leo", toy: "ball", phrase: "get" },
    { type: "older", toy: "kite", than: "Leo" },
    { type: "notRound", child: "Mia" },
    { type: "not", child: "Leo", toy: "car" },
  ], { Ava: "ball", Ben: "kite", Mia: "car", Leo: "drum" });
}

export function generate(level, rng) {
  const n = clampLevel(level);
  if (n === 6 && rng() < 0.18) {
    const sample = fallback(6);
    if (countSolutions(sample) === 1) return sample;
  }
  if (n === 1 && rng() < 0.2) {
    const sample = fallback(1);
    if (countSolutions(sample) === 1) return sample;
  }
  for (let i = 0; i < 200; i++) {
    const round = attempt(n, rng);
    if (!round) continue;
    if (countSolutions(round) !== 1) continue;
    if (!check(round, round.solution)) continue;
    return round;
  }
  /* Last resort: a hand-made grid, used only if it too has exactly one answer (GLM review
     2026-12-15 found the level 5 and 6 hands had two). Step down a level rather than ever
     return a grid where a correct deduction could be marked as not right. */
  for (let k = n; k >= 1; k--) {
    const hand = fallback(k);
    if (countSolutions(hand) === 1 && check(hand, hand.solution)) return hand;
  }
  return fallback(1);
}

export function check(round, answer) {
  if (!answer || typeof answer !== "object" || Array.isArray(answer)) return false;
  return round.children.every((child) => answer[child.name] === round.solution[child.name]);
}

export function signature(round) {
  return round.level + "|" + round.clues.map((clue) => clue.text).join(" / ");
}
