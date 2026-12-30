/* Spell the tag. Pure generator. Tiles are lower-case letters. */

import { pick, shuffle } from "./rng.js?v=6f5f9861b-20261230231158";

export const WORD_LISTS = {
  1: ["car", "hat", "top", "bell", "star", "drum", "doll", "kite"],
  2: ["sock", "gift", "tree", "boat", "sack", "ball"],
  3: ["train", "robot", "teddy", "candle"],
  4: ["puppet", "present", "snowman"],
  5: ["chimney", "ribbon", "reindeer"],
  6: ["sleigh", "reindeer", "chimney", "present", "snowman"],
};

/* Level 2 builds a 4-letter word from 6 tiles, matching the sample. */
export const SPARE_COUNTS = { 1: 0, 2: 2, 3: 1, 4: 2, 5: 2, 6: 3 };

export const PICTURE_FOR = {
  car: "toy-car",
  teddy: "toy-teddy",
  train: "toy-train",
  ball: "toy-ball",
  drum: "toy-drum",
  kite: "toy-kite",
  doll: "toy-doll",
  robot: "toy-robot",
  boat: "toy-boat",
  puppet: "toy-puppet",
  present: "present-red",
  gift: "present-red",
  sack: "sack",
  tree: "tree-bare",
  reindeer: "reindeer",
  hat: "word-hat",
  top: "word-top",
  bell: "word-bell",
  star: "word-star",
  sock: "word-sock",
  candle: "word-candle",
  snowman: "word-snowman",
  chimney: "word-chimney",
  ribbon: "word-ribbon",
};

const ALPHA = "abcdefghijklmnopqrstuvwxyz".split("");

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

function sparesFor(word, count, rng) {
  const used = new Set(word.split(""));
  const bag = ALPHA.filter((letter) => !used.has(letter));
  return shuffle(rng, bag).slice(0, count);
}

export function generate(level, rng) {
  const n = clampLevel(level);
  const word = pick(rng, WORD_LISTS[n]);
  const spareCount = SPARE_COUNTS[n];
  let tiles = shuffle(rng, word.split("").concat(sparesFor(word, spareCount, rng)));
  if (tiles.join("") === word) tiles = shuffle(rng, tiles);
  /* Only words we have a true picture for get one; the rest show the plain tag on a gift,
     as level 6 does, rather than a red present labelled "hat" (GLM review 2026-12-15). */
  const picture = n < 6 && Boolean(PICTURE_FOR[word]);
  return {
    job: "spell",
    level: n,
    word,
    tiles,
    spareCount,
    picture,
    art: picture ? PICTURE_FOR[word] : null,
    voice: "words/" + word,
    hintText: "The next letter is glowing.",
  };
}

export function check(round, answer) {
  return typeof answer === "string" && answer === round.word;
}

export function signature(round) {
  return round.level + "|" + round.word + "|" + round.tiles.join("");
}

export function allWords() {
  const seen = [];
  for (let level = 1; level <= 6; level++) {
    for (const word of WORD_LISTS[level]) {
      if (!seen.includes(word)) seen.push(word);
    }
  }
  return seen;
}
