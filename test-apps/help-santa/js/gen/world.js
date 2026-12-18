/* Around the world. Pure generator.
   Times are the December offset from London, in hours.
   Marker rounds answer with a place id. Order rounds answer with ids
   from the first midnight to the last. Time rounds answer with a clock
   label such as "5 pm", "11 am", "noon" or "midnight". */

import { pick, shuffle } from "./rng.js?v=222fd337e-20261218114514";

export const PLACES = [
  { id: "new-zealand", name: "New Zealand", city: "Auckland", x: 91, y: 85, offset: 13, season: "summer", fact: "Red pohutukawa trees flower at Christmas." },
  { id: "australia", name: "Australia", city: "Sydney", x: 82, y: 74, offset: 11, season: "summer", fact: "Many families have Christmas lunch at the beach." },
  { id: "philippines", name: "the Philippines", city: "Manila", x: 78, y: 52, offset: 8, season: "warm", fact: "Star lanterns called parols light the streets." },
  { id: "thailand", name: "Thailand", city: "Bangkok", x: 70, y: 51, offset: 7, season: "cool and dry", fact: "December is the cool, dry season." },
  { id: "ethiopia", name: "Ethiopia", city: "Addis Ababa", x: 57, y: 53, offset: 3, season: "warm", fact: "Many families have Christmas on 7 January." },
  { id: "sweden", name: "Sweden", city: "Stockholm", x: 52, y: 21, offset: 1, season: "winter", fact: "Candles glow through the long, dark nights." },
  { id: "iceland", name: "Iceland", city: "Reykjavik", x: 42, y: 20, offset: 0, season: "winter", fact: "Children put a shoe in the window." },
  { id: "brazil", name: "Brazil", city: "Rio", x: 33, y: 67, offset: -3, season: "summer", fact: "Fireworks light up the warm night." },
];

export const LONDON = {
  id: "london",
  name: "London",
  city: "London",
  x: 46,
  y: 28,
  offset: 0,
  season: "winter",
  fact: "",
};

const CLOCK = ["11 am", "noon", "1 pm", "2 pm", "3 pm", "4 pm", "5 pm", "6 pm", "7 pm", "8 pm", "9 pm", "10 pm", "11 pm"];

function clampLevel(level) {
  const n = Math.round(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 6) return 6;
  return n;
}

export function placeById(id) {
  if (id === LONDON.id) return LONDON;
  for (let i = 0; i < PLACES.length; i++) {
    if (PLACES[i].id === id) return PLACES[i];
  }
  return null;
}

function cities() {
  return PLACES.concat([LONDON]);
}

/* One city for each offset, so midnight order is strict. */
function uniqueCities(rng) {
  const zeros = [];
  const rest = [];
  const all = cities();
  for (let i = 0; i < all.length; i++) {
    if (all[i].offset === 0) zeros.push(all[i]);
    else rest.push(all[i]);
  }
  rest.push(pick(rng, zeros));
  return rest;
}

function marker(place, chip, tap) {
  return {
    id: place.id,
    name: place.name,
    city: place.city,
    x: place.x,
    y: place.y,
    offset: place.offset,
    chip: chip,
    tap: tap,
    photo: place.id !== "london",
  };
}

function pushSpeech(speech, text) {
  if (text && speech.indexOf(text) < 0) speech.push(text);
}

function finish(round) {
  const speech = round.lines.slice();
  const options = round.options || [];
  for (let i = 0; i < options.length; i++) pushSpeech(speech, options[i].label);
  const markers = round.markers || [];
  const said = round.lines.join(" ");
  for (let i = 0; i < markers.length; i++) {
    const chip = markers[i].chip;
    if (chip && said.indexOf(chip.replace(/[.]$/, "")) >= 0) continue;
    pushSpeech(speech, chip);
  }
  round.speech = speech;
  return round;
}

export function timeLabel(diff) {
  if (diff === 12) return "noon";
  if (diff === 0) return "midnight";
  if (diff === 13) return "11 am";
  if (diff >= 1 && diff <= 11) return (12 - diff) + " pm";
  return "";
}

function timeChoices(correct, rng) {
  const at = CLOCK.indexOf(correct);
  const extras = [];
  const near = [at - 1, at + 1, at - 2, at + 2, at - 3, at + 3];
  for (let i = 0; i < near.length && extras.length < 2; i++) {
    const k = near[i];
    if (k >= 0 && k < CLOCK.length && CLOCK[k] !== correct && extras.indexOf(CLOCK[k]) < 0) {
      extras.push(CLOCK[k]);
    }
  }
  let guard = 0;
  while (extras.length < 2 && guard < 20) {
    guard += 1;
    const extra = CLOCK[Math.floor(rng() * CLOCK.length)];
    if (extra !== correct && extras.indexOf(extra) < 0) extras.push(extra);
  }
  return shuffle(rng, [correct].concat(extras));
}

function timePairs() {
  const all = cities();
  const pairs = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = 0; j < all.length; j++) {
      if (i === j) continue;
      const diff = all[i].offset - all[j].offset;
      if (diff >= 1 && diff <= 13) pairs.push({ east: all[i], west: all[j], diff: diff });
    }
  }
  return pairs;
}

const PAIRS = timePairs();

/* Two other places far enough from the answer and from each other that their 64 px
   pins do not sit on top of one another on a phone-sized map (x and y in % of a 2:1 plate). */
function apart(a, b) {
  const dx = a.x - b.x;
  const dy = (a.y - b.y) / 2;
  return Math.sqrt(dx * dx + dy * dy) >= 13;
}

function spreadOthers(rng, target) {
  const pool = shuffle(rng, PLACES.filter(function (place) { return place.id !== target.id; }));
  const out = [];
  for (const place of pool) {
    if (out.length === 2) break;
    if (apart(place, target) && out.every(function (o) { return apart(o, place); })) out.push(place);
  }
  for (const place of pool) {
    if (out.length === 2) break;
    if (out.indexOf(place) < 0) out.push(place);
  }
  return out;
}

function findRound(rng) {
  const target = pick(rng, PLACES);
  const others = spreadOthers(rng, target);
  const shown = shuffle(rng, [target].concat(others));
  const line = "Where is " + target.name + "? Tap it on the map.";
  return finish({
    job: "world",
    level: 1,
    kind: "find",
    lines: [line],
    options: [],
    markers: shown.map(function (place) { return marker(place, "", true); }),
    showNames: false,
    hintKind: "glow",
    hintText: "The right place is glowing.",
    answer: target.id,
    east: null,
    west: null,
    diff: 0,
  });
}

function seasonRound(level, rng) {
  const band = PLACES.filter(function (place) {
    return place.season === "summer" || place.season === "winter";
  });
  const target = pick(rng, band);
  const line = "Is it summer or winter in " + target.name + " at Christmas?";
  return finish({
    job: "world",
    level: level,
    kind: "season",
    lines: [line],
    options: shuffle(rng, [
      { value: "summer", label: "Summer." },
      { value: "winter", label: "Winter." },
    ]),
    markers: [marker(target, "", false)],
    showNames: false,
    hintKind: "equator",
    hintText: "Places south of the middle line have summer in December.",
    answer: target.season,
    east: null,
    west: null,
    diff: 0,
  });
}

function factRound(level, rng) {
  const target = pick(rng, PLACES);
  const others = spreadOthers(rng, target);
  const shown = shuffle(rng, [target].concat(others));
  return finish({
    job: "world",
    level: level,
    kind: "fact",
    lines: [target.fact, "Tap the place."],
    options: [],
    markers: shown.map(function (place) { return marker(place, place.name + ".", true); }),
    showNames: true,
    hintKind: "glow",
    hintText: "The right place is glowing.",
    answer: target.id,
    east: null,
    west: null,
    diff: 0,
    fact: target.fact,
  });
}

function firstRound(level, rng, count) {
  const chosen = shuffle(rng, uniqueCities(rng)).slice(0, count);
  const sorted = chosen.slice().sort(function (a, b) { return b.offset - a.offset; });
  const options = shuffle(rng, chosen).map(function (place) {
    return { value: place.id, label: place.city + "." };
  });
  return finish({
    job: "world",
    level: level,
    kind: "first",
    lines: ["Midnight comes to the east first. Which gets midnight first?"],
    options: options,
    markers: chosen.map(function (place) { return marker(place, place.city + ".", false); }),
    showNames: true,
    hintKind: "glow",
    hintText: "The place further right on the map is first.",
    answer: sorted[0].id,
    east: null,
    west: null,
    diff: 0,
  });
}

function orderRound(level, rng, count) {
  const chosen = shuffle(rng, uniqueCities(rng)).slice(0, count);
  const sorted = chosen.slice().sort(function (a, b) { return b.offset - a.offset; });
  const line = "Tap the " + count + " cities in the order midnight reaches them.";
  return finish({
    job: "world",
    level: level,
    kind: "order",
    lines: [line],
    options: [],
    markers: chosen.map(function (place) { return marker(place, place.city + ".", true); }),
    showNames: true,
    hintKind: "next",
    hintText: "The place further right on the map is first.",
    answer: sorted.map(function (place) { return place.id; }),
    east: null,
    west: null,
    diff: 0,
  });
}

function timeQuestion(east, west) {
  return "It is midnight in " + east.city + ". What time is it in " + west.city + "?";
}

function timeHint(east, west, diff) {
  const word = diff === 1 ? "hour" : "hours";
  return east.city + " is " + diff + " " + word + " ahead of " + west.city + ".";
}

function timeRound(level, rng, forced) {
  let pair = forced || pick(rng, PAIRS);
  if (forced == null && level >= 6 && rng() < 0.2) {
    const special = PAIRS.filter(function (item) {
      return item.east.id === "new-zealand" && item.west.id === "thailand";
    })[0];
    if (special) pair = special;
  }
  if (forced == null && level === 5 && rng() < 0.16) {
    const special = PAIRS.filter(function (item) {
      return item.east.id === "thailand" && item.west.id === "london";
    })[0];
    if (special) pair = special;
  }
  const answer = timeLabel(pair.diff);
  const choices = timeChoices(answer, rng);
  return finish({
    job: "world",
    level: level,
    kind: "time",
    lines: [timeQuestion(pair.east, pair.west)],
    options: choices.map(function (text) { return { value: text, label: text + "." }; }),
    markers: [marker(pair.east, pair.east.city + ".", false), marker(pair.west, pair.west.city + ".", false)],
    showNames: true,
    hintKind: "strip",
    hintText: timeHint(pair.east, pair.west, pair.diff),
    answer: answer,
    east: { id: pair.east.id, city: pair.east.city, offset: pair.east.offset },
    west: { id: pair.west.id, city: pair.west.city, offset: pair.west.offset },
    diff: pair.diff,
  });
}

function level1(rng) { return findRound(rng); }

function level2(rng) {
  if (rng() < 0.5) return seasonRound(2, rng);
  return factRound(2, rng);
}

function level3(rng) { return firstRound(3, rng, 2); }

function level4(rng) {
  if (rng() < 0.5) return orderRound(4, rng, 4);
  return firstRound(4, rng, 3);
}

function level5(rng) { return timeRound(5, rng, null); }

function level6(rng) {
  if (rng() < 0.5) return orderRound(6, rng, 6);
  return timeRound(6, rng, null);
}

const BUILDERS = [level1, level2, level3, level4, level5, level6];

export function generate(level, rng) {
  return BUILDERS[clampLevel(level) - 1](rng);
}

function norm(value) {
  return String(value).trim().replace(/[.?!]+$/g, "").replace(/\s+/g, " ").toLowerCase();
}

function samePlace(id, value) {
  const place = placeById(id);
  const got = norm(value);
  if (!place) return false;
  return got === place.id || got === norm(place.name) || got === norm(place.city);
}

export function check(round, answer) {
  if (!round) return false;
  if (round.kind === "order") {
    if (!Array.isArray(answer) || answer.length !== round.answer.length) return false;
    for (let i = 0; i < answer.length; i++) {
      if (!samePlace(round.answer[i], answer[i])) return false;
    }
    return true;
  }
  if (round.kind === "find" || round.kind === "fact" || round.kind === "first") {
    return samePlace(round.answer, answer);
  }
  return norm(answer) === norm(round.answer);
}

export function signature(round) {
  const marks = (round.markers || []).map(function (item) { return item.id; }).join(",");
  const opts = (round.options || []).map(function (item) { return item.value; }).join(",");
  const answer = Array.isArray(round.answer) ? round.answer.join(",") : String(round.answer);
  return [round.level, round.kind, round.lines[0], answer, marks, opts].join("|");
}
