/**
 * Puddle Lane Hospital rules. No DOM. Times are milliseconds passed in by the caller.
 */
import {
  ANIMALS,
  DRINKS,
  NAMES,
  NURSE_BY_PROBLEM,
  PROBLEMS,
  QUIZ,
  ROOM_IDS,
  VISITOR_NAMES,
  roomById,
  problemById,
} from "./data.js?v=fb8af44d5-20261222055029";

export const HELPER_WAGE = 6;
export const CAFE_CUP = 4;
export const CAFE_PRICE = 8;
export const PLAYROOM_PRICE = 8;
export const HIRE_PRICE = 14;
export const MAX_PLACES = 3;
export const MAX_WAITING = 5;
export const TREAT_MS = 8000;
export const TREAT_HELP_MS = 4500;
export const UNLOCK_PRICE = { dentist: 40, eye: 30 };
export const DECOR = {
  plant: { price: 8, max: 3, comfort: 1, name: "Plant" },
  painting: { price: 10, max: 2, comfort: 1, name: "Painting" },
  fishtank: { price: 16, max: 1, comfort: 2, name: "Fish tank" },
};

const TENDERS = {
  doctor: [20, 30],
  bandage: [10, 20],
  xray: [30, 50],
  dentist: [20, 30],
  eye: [20, 30],
};

const TIMES = [
  [2, 2], [2, 3], [2, 4], [2, 5], [2, 6], [2, 8], [2, 10],
  [3, 3], [3, 4], [3, 5], [3, 6], [3, 10],
  [4, 2], [4, 3], [4, 5],
  [5, 2], [5, 4], [5, 5], [5, 6],
  [10, 2], [10, 3], [10, 4], [10, 5],
];

export function goalForDay(day) {
  if (day <= 1) return 4;
  if (day === 2) return 5;
  return 6;
}

export function treatmentMs(state) {
  return state.helper ? TREAT_HELP_MS : TREAT_MS;
}

export function moodComfort(state) {
  let extra = 0;
  if (state && state.waiting) {
    for (const patient of state.waiting) {
      if (patient && patient.cheered) extra += 1;
    }
  }
  return ((state && state.comfort) || 0) + extra;
}

export function arrivalGap(state) {
  return 10000 + moodComfort(state) * 800;
}

export function cafeIsOpen(state) {
  return !!(state && (state.cafeOwned || state.day >= 2));
}

export function playroomIsOpen(state) {
  return !!(state && (state.playroomOwned || state.day >= 2));
}

/** Every 3rd friend walks, and so does a friend she chose to walk. */
export function shouldWalkMaze(routed, walkAsked) {
  if (walkAsked) return true;
  return ((routed || 0) % 3) === 2;
}

export function placePrice(places) {
  return 18 + (places - 1) * 14;
}

function nextRand(state) {
  let a = state.rng | 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  state.rng = (t ^ (t >>> 14)) >>> 0;
  return state.rng / 4294967296;
}

function pick(state, list) {
  const index = Math.floor(nextRand(state) * list.length) % list.length;
  return list[index];
}

function emptyRooms() {
  const rooms = {};
  for (const id of ROOM_IDS) rooms[id] = { places: 1, beds: [] };
  return rooms;
}

export function createHospital(now = 0, seed = 1) {
  const unlocked = {};
  for (const room of ROOM_IDS) unlocked[room] = false;
  unlocked.doctor = true;
  unlocked.bandage = true;
  unlocked.xray = true;
  return {
    v: 1,
    day: 1,
    phase: "play",
    coins: 0,
    patientsHelped: 0,
    helpedToday: 0,
    earnedToday: 0,
    cafeToday: 0,
    playedToday: 0,
    starsToday: 0,
    cafeOwned: false,
    playroomOwned: false,
    routed: 0,
    goal: goalForDay(1),
    waiting: [],
    rooms: emptyRooms(),
    unlocked,
    helper: false,
    comfort: 0,
    decor: { plant: 0, painting: 0, fishtank: 0 },
    stickers: [],
    asked: [],
    paymentQueue: [],
    activePayment: null,
    payCount: 0,
    summary: null,
    nextArrivalAt: now + 800,
    seq: 1,
    rng: seed >>> 0,
  };
}

export function serialize(state) {
  return JSON.parse(JSON.stringify(state));
}

export function loadState(raw) {
  if (!raw || raw.v !== 1) return null;
  if (typeof raw.coins !== "number" || !Number.isFinite(raw.coins) || raw.coins < 0) return null;
  if (typeof raw.day !== "number" || typeof raw.goal !== "number") return null;
  if (!raw.rooms || !raw.unlocked || !raw.decor) return null;
  if (raw.phase !== "play" && raw.phase !== "summary" && raw.phase !== "shop") return null;
  if (!Array.isArray(raw.waiting) || !Array.isArray(raw.stickers) || !Array.isArray(raw.paymentQueue)) return null;
  const copy = JSON.parse(JSON.stringify(raw));
  if (typeof copy.cafeToday !== "number" || !Number.isFinite(copy.cafeToday) || copy.cafeToday < 0) copy.cafeToday = 0;
  if (typeof copy.playedToday !== "number" || !Number.isFinite(copy.playedToday) || copy.playedToday < 0) copy.playedToday = 0;
  if (typeof copy.starsToday !== "number" || !Number.isFinite(copy.starsToday) || copy.starsToday < 0) copy.starsToday = 0;
  if (typeof copy.routed !== "number" || !Number.isFinite(copy.routed) || copy.routed < 0) copy.routed = 0;
  if (typeof copy.cafeOwned !== "boolean") copy.cafeOwned = false;
  if (typeof copy.playroomOwned !== "boolean") copy.playroomOwned = false;
  if (!Array.isArray(copy.asked)) copy.asked = [];
  for (const id of ROOM_IDS) {
    const room = copy.rooms[id];
    if (!room || typeof room.places !== "number" || !Array.isArray(room.beds)) return null;
  }
  return copy;
}

function countBeds(state) {
  let count = 0;
  for (const id of ROOM_IDS) count += state.rooms[id].beds.length;
  return count;
}

export function findBed(state, patientId) {
  for (const id of ROOM_IDS) {
    const bed = state.rooms[id].beds.find((item) => item.id === patientId);
    if (bed) return bed;
  }
  return null;
}

/** No repeat until every question has been seen, which is more than "most". */
export function drawQuiz(state) {
  if (!Array.isArray(state.asked)) state.asked = [];
  const fresh = QUIZ.filter((question) => !state.asked.includes(question.id));
  const pool = fresh.length ? fresh : QUIZ;
  const question = pick(state, pool);
  if (!state.asked.includes(question.id)) state.asked.push(question.id);
  if (state.asked.length >= QUIZ.length) state.asked = [];
  return question.id;
}

function makePatient(state) {
  const problems = PROBLEMS.filter((problem) => state.unlocked[problem.room]);
  if (!problems.length) return null;
  const problem = pick(state, problems);
  const animal = pick(state, ANIMALS);
  const name = pick(state, NAMES);
  const id = "p" + state.seq;
  state.seq += 1;
  return { id, name, animalId: animal.id, problemId: problem.id };
}

export function arriveIfDue(state, now) {
  if (!state || state.phase !== "play") return null;
  if (state.helpedToday >= state.goal) return null;
  if (state.waiting.length >= MAX_WAITING) {
    state.nextArrivalAt = now + arrivalGap(state);
    return null;
  }
  const paying = state.paymentQueue.length + (state.activePayment ? 1 : 0);
  if (state.helpedToday + state.waiting.length + countBeds(state) + paying >= state.goal + 2) {
    state.nextArrivalAt = now + arrivalGap(state);
    return null;
  }
  if (now < state.nextArrivalAt) return null;
  const patient = makePatient(state);
  if (!patient) return null;
  state.waiting.push(patient);
  state.nextArrivalAt = now + arrivalGap(state);
  return patient;
}

export function previewRoute(state, patientId, roomId) {
  if (!state) return { ok: false, reason: "missing" };
  const index = state.waiting.findIndex((patient) => patient.id === patientId);
  if (index < 0) return { ok: false, reason: "missing" };
  const patient = state.waiting[index];
  const problem = problemById(patient.problemId);
  if (!problem || !ROOM_IDS.includes(roomId)) return { ok: false, reason: "missing" };
  if (problem.room !== roomId) {
    return {
      ok: false,
      reason: "wrong",
      line: NURSE_BY_PROBLEM[problem.id] || "That friend needs a different room.",
    };
  }
  if (!state.unlocked[roomId]) {
    return { ok: false, reason: "locked", line: "That room is not open yet." };
  }
  const room = state.rooms[roomId];
  if (room.beds.length >= room.places) {
    return {
      ok: false,
      reason: "full",
      line: "This room is full. Wait for a free place, or buy another one after today.",
    };
  }
  return { ok: true, index, patientId, roomId };
}

export function sendPatient(state, patientId, roomId, now) {
  const preview = previewRoute(state, patientId, roomId);
  if (!preview.ok) return preview;
  const index = preview.index;
  const patient = state.waiting[index];
  const room = state.rooms[roomId];
  state.waiting.splice(index, 1);
  const duration = treatmentMs(state);
  const bed = {
    id: patient.id,
    name: patient.name,
    animalId: patient.animalId,
    problemId: patient.problemId,
    roomId,
    startedAt: now,
    readyAt: now + duration,
    miniDone: false,
    quizId: roomId === "doctor" ? drawQuiz(state) : null,
  };
  room.beds.push(bed);
  state.routed = (state.routed || 0) + 1;
  return { ok: true, roomId, patient: bed };
}

function promotePayment(state) {
  if (state.activePayment || !state.paymentQueue.length) return;
  const patient = state.paymentQueue.shift();
  state.activePayment = { patient, question: makePayment(state, patient) };
}

export function releaseReady(state, now) {
  if (!state || state.phase !== "play") return [];
  const released = [];
  for (const id of ROOM_IDS) {
    const room = state.rooms[id];
    const stay = [];
    for (const bed of room.beds) {
      if (now >= bed.readyAt) released.push(bed);
      else stay.push(bed);
    }
    room.beds = stay;
  }
  for (const bed of released) state.paymentQueue.push(bed);
  promotePayment(state);
  return released;
}

export function markMini(state, patientId) {
  const bed = findBed(state, patientId);
  if (!bed) return { ok: false };
  bed.miniDone = true;
  return { ok: true };
}

function choiceTrio(answer) {
  const wrongs = [];
  const candidates = [
    answer + 1, answer - 1, answer + 2, answer - 2, answer + 5, answer - 5,
    answer + 10, answer - 10, answer + 3, answer + 4,
  ];
  for (const candidate of candidates) {
    if (!Number.isInteger(candidate) || candidate < 0 || candidate > 100) continue;
    if (candidate === answer || wrongs.includes(candidate)) continue;
    wrongs.push(candidate);
    if (wrongs.length === 2) break;
  }
  for (let candidate = 0; candidate <= 100 && wrongs.length < 2; candidate += 1) {
    if (candidate !== answer && !wrongs.includes(candidate)) wrongs.push(candidate);
  }
  const trio = [answer, wrongs[0], wrongs[1]];
  const shift = Math.abs(answer) % 3;
  return [0, 1, 2].map((index) => trio[(index + shift) % 3]);
}

function changeQuestion(roomId, tender) {
  const room = roomById(roomId);
  const answer = tender - room.price;
  return {
    kind: "change",
    prompt: `The ${room.priceName} costs ${room.price} coins. The patient pays ${tender} coins. How much change?`,
    choices: choiceTrio(answer),
    answer,
    earn: room.price,
    price: room.price,
    priceName: room.priceName,
    hint: {
      sentence: "The coins left over are the change. The hospital keeps the visit price.",
      groups: [
        { label: "Paid", count: tender },
        { label: "Visit", count: room.price },
      ],
    },
  };
}

function addQuestion(roomA, roomB) {
  const a = roomById(roomA);
  const b = roomById(roomB);
  const answer = a.price + b.price;
  return {
    kind: "add",
    prompt: `The ${a.priceName} costs ${a.price} coins. The ${b.priceName} costs ${b.price} coins. How many coins altogether?`,
    choices: choiceTrio(answer),
    answer,
    earn: answer,
    price: a.price,
    priceName: a.priceName,
    hint: {
      sentence: "Put the two groups of coins together.",
      groups: [
        { label: a.priceName, count: a.price },
        { label: b.priceName, count: b.price },
      ],
    },
  };
}

function timesQuestion(left, right) {
  const answer = left * right;
  return {
    kind: "times",
    prompt: `${left} patients each paid ${right} coins. How many coins?`,
    choices: choiceTrio(answer),
    answer,
    earn: answer,
    price: answer,
    priceName: "coins",
    hint: {
      sentence: "Each patient paid the same. Count every coin.",
      groups: Array.from({ length: left }, () => ({ label: `${right} coins`, count: right })),
    },
  };
}

function makePayment(state, patient) {
  const pattern = ["change", "add", "change", "add", "times"];
  const kind = pattern[state.payCount % pattern.length];
  const roomId = patient.roomId;
  if (kind === "change") {
    const tenders = TENDERS[roomId];
    return changeQuestion(roomId, tenders[state.payCount % tenders.length]);
  }
  if (kind === "add") {
    const others = ROOM_IDS.filter((id) => id !== roomId);
    return addQuestion(roomId, others[state.payCount % others.length]);
  }
  const pair = TIMES[state.payCount % TIMES.length];
  return timesQuestion(pair[0], pair[1]);
}

export function everyPaymentQuestion() {
  const questions = [];
  for (const roomId of ROOM_IDS) {
    for (const tender of TENDERS[roomId]) questions.push(changeQuestion(roomId, tender));
  }
  for (const left of ROOM_IDS) {
    for (const right of ROOM_IDS) {
      if (left !== right) questions.push(addQuestion(left, right));
    }
  }
  for (const pair of TIMES) questions.push(timesQuestion(pair[0], pair[1]));
  return questions;
}

export function submitPayment(state, choice) {
  if (!state.activePayment) return { ok: false, reason: "none" };
  const question = state.activePayment.question;
  if (choice !== question.answer) {
    return { ok: false, reason: "wrong", hint: question.hint };
  }
  const earn = question.earn;
  const patient = state.activePayment.patient;
  state.coins += earn;
  state.earnedToday += earn;
  state.helpedToday += 1;
  state.patientsHelped += 1;
  state.payCount += 1;
  let stickerNew = false;
  if (!state.stickers.includes(patient.animalId)) {
    state.stickers.push(patient.animalId);
    stickerNew = true;
  }
  state.activePayment = null;
  promotePayment(state);
  return {
    ok: true,
    earn,
    kind: question.kind,
    answer: question.answer,
    price: question.price,
    priceName: question.priceName,
    animalId: patient.animalId,
    name: patient.name,
    stickerNew,
  };
}

export function maybeSummarize(state) {
  if (!state || state.phase !== "play") return null;
  if (state.helpedToday < state.goal) return null;
  if (state.activePayment) return null;
  if (state.paymentQueue.length > 0) return null;
  for (const id of ROOM_IDS) {
    if (state.rooms[id].beds.length > 0) return null;
  }
  const spent = state.helper ? HELPER_WAGE : 0;
  const earned = state.earnedToday;
  const cafe = state.cafeToday || 0;
  const left = earned + cafe - spent;
  state.summary = {
    earned,
    cafe,
    spent,
    left,
    played: state.playedToday || 0,
    helped: state.helpedToday,
    playStars: state.starsToday || 0,
    stars: state.helpedToday + (state.starsToday || 0),
    day: state.day,
    settled: false,
  };
  state.phase = "summary";
  return state.summary;
}

export function enterShop(state, now) {
  if (!state || state.phase !== "summary" || !state.summary || state.summary.settled) {
    return { ok: false, reason: "not-ready" };
  }
  const spent = state.summary.spent;
  state.coins -= spent;
  state.summary.settled = true;
  state.phase = "shop";
  state.day += 1;
  state.goal = goalForDay(state.day);
  state.helpedToday = 0;
  state.earnedToday = 0;
  state.cafeToday = 0;
  state.playedToday = 0;
  state.starsToday = 0;
  state.nextArrivalAt = now + 2000;
  return { ok: true, coins: state.coins, spent };
}

export function startNextDay(state, now) {
  if (!state || state.phase !== "shop") return { ok: false };
  state.phase = "play";
  state.summary = null;
  state.nextArrivalAt = now + 1400;
  return { ok: true };
}

function comfortOf(decor) {
  return decor.plant * DECOR.plant.comfort
    + decor.painting * DECOR.painting.comfort
    + decor.fishtank * DECOR.fishtank.comfort;
}

export function offers(state) {
  const list = [];
  for (const id of ROOM_IDS) {
    if (!state.unlocked[id]) {
      const price = UNLOCK_PRICE[id];
      const room = roomById(id);
      list.push(offer(state, "unlock:" + id, "Open the " + room.name, price, false, "New friends can visit this room."));
    } else {
      const places = state.rooms[id].places;
      const maxed = places >= MAX_PLACES;
      const price = maxed ? 0 : placePrice(places);
      const room = roomById(id);
      const name = "Extra place · " + room.name;
      const detail = maxed ? "This room has " + places + " places." : "One more bed or chair in this room.";
      list.push(offer(state, "place:" + id, name, price, maxed, detail));
    }
  }
  if (state.helper) {
    list.push({
      id: "helper",
      name: "Nurse Dot",
      price: 0,
      need: 0,
      affordable: true,
      maxed: false,
      mode: "dismiss",
      detail: "She is working. Wage " + HELPER_WAGE + " coins a day.",
    });
  } else {
    list.push(offer(state, "helper", "Hire Nurse Dot", HIRE_PRICE, false, "Visits are quicker. Wage " + HELPER_WAGE + " coins a day."));
  }
  if (!cafeIsOpen(state)) {
    list.push(offer(state, "cafe", "Open the cafe", CAFE_PRICE, false, "Sell a drink at the counter."));
  }
  if (!playroomIsOpen(state)) {
    list.push(offer(state, "playroom", "Open the playroom", PLAYROOM_PRICE, false, "Cheer up a friend who is waiting."));
  }
  for (const key of Object.keys(DECOR)) {
    const item = DECOR[key];
    const owned = state.decor[key];
    const maxed = owned >= item.max;
    const detail = maxed ? "You have " + owned + "." : "Comfort goes up by " + item.comfort + ".";
    list.push(offer(state, "decor:" + key, item.name, maxed ? 0 : item.price, maxed, detail));
  }
  return list;
}

function offer(state, id, name, price, maxed, detail) {
  const need = maxed ? 0 : Math.max(0, price - state.coins);
  return {
    id,
    name,
    price: maxed ? 0 : price,
    need,
    affordable: !maxed && state.coins >= price,
    maxed,
    mode: "buy",
    detail,
  };
}

export function buyItem(state, id) {
  const offerItem = offers(state).find((item) => item.id === id);
  if (!offerItem) return { ok: false, reason: "missing" };
  if (offerItem.mode !== "buy") return { ok: false, reason: "hired" };
  if (offerItem.maxed) return { ok: false, reason: "maxed" };
  if (state.coins < offerItem.price) {
    return { ok: false, reason: "short", need: offerItem.price - state.coins, price: offerItem.price };
  }
  const price = offerItem.price;
  state.coins -= price;
  applyPurchase(state, id);
  return { ok: true, price, coins: state.coins };
}

function applyPurchase(state, id) {
  if (id === "helper") {
    state.helper = true;
    return;
  }
  if (id === "cafe") {
    state.cafeOwned = true;
    return;
  }
  if (id === "playroom") {
    state.playroomOwned = true;
    return;
  }
  if (id.startsWith("unlock:")) {
    state.unlocked[id.slice(7)] = true;
    return;
  }
  if (id.startsWith("place:")) {
    const room = state.rooms[id.slice(6)];
    if (room.places < MAX_PLACES) room.places += 1;
    return;
  }
  if (id.startsWith("decor:")) {
    const key = id.slice(6);
    const item = DECOR[key];
    if (item && state.decor[key] < item.max) state.decor[key] += 1;
    state.comfort = comfortOf(state.decor);
  }
}

export function sellCup(state, amount) {
  if (!state || state.phase !== "play") return { ok: false, reason: "closed" };
  const earn = amount == null ? CAFE_CUP : amount;
  if (!Number.isInteger(earn) || earn < 1 || earn > 100) return { ok: false, reason: "amount" };
  state.cafeToday = (state.cafeToday || 0) + earn;
  state.coins += earn;
  return { ok: true, earn, coins: state.coins, cafe: state.cafeToday };
}

export function buyArea(state, which) {
  if (!state) return { ok: false, reason: "closed" };
  const open = which === "cafe" ? cafeIsOpen(state) : which === "playroom" ? playroomIsOpen(state) : false;
  const price = which === "cafe" ? CAFE_PRICE : which === "playroom" ? PLAYROOM_PRICE : 0;
  if (!price) return { ok: false, reason: "missing" };
  if (open) {
    if (which === "cafe") state.cafeOwned = true;
    else state.playroomOwned = true;
    return { ok: true, already: true, coins: state.coins };
  }
  if (state.coins < price) return { ok: false, reason: "short", need: price - state.coins, price };
  state.coins -= price;
  if (which === "cafe") state.cafeOwned = true;
  else state.playroomOwned = true;
  return { ok: true, price, coins: state.coins };
}

export function notePlay(state) {
  if (!state || state.phase !== "play") return { ok: false, reason: "closed" };
  state.playedToday = (state.playedToday || 0) + 1;
  return { ok: true, played: state.playedToday };
}

/** A waiting friend is cheered. Comfort rises while they wait, and she earns a star. */
export function cheerFriend(state, patientId) {
  const played = notePlay(state);
  if (!played.ok) return played;
  const patient = patientId
    ? state.waiting.find((item) => item.id === patientId)
    : state.waiting[0];
  if (patient) patient.cheered = true;
  state.starsToday = (state.starsToday || 0) + 1;
  return {
    ok: true,
    star: true,
    name: patient ? patient.name : "",
    cheered: !!patient,
    stars: state.starsToday,
    played: state.playedToday,
    comfort: moodComfort(state),
  };
}

export function dismissHelper(state) {
  if (!state.helper) return { ok: false, reason: "none" };
  state.helper = false;
  return { ok: true };
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const MEMORY_ANIMALS = ["bunny", "bear", "cat", "fox", "duck", "owl"];

export function makeRand(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    a = (t ^ (t >>> 14)) >>> 0;
    return a / 4294967296;
  };
}

export function buildSpellTiles(word, seed) {
  const rand = typeof seed === "function" ? seed : makeRand(seed >>> 0);
  const letters = String(word || "").toUpperCase().split("");
  const decoys = [];
  let guard = 0;
  while (decoys.length < 2 && guard < 120) {
    guard += 1;
    const ch = ALPHABET[Math.floor(rand() * ALPHABET.length)];
    if (letters.includes(ch) || decoys.includes(ch)) continue;
    decoys.push(ch);
  }
  for (const ch of ["Q", "Z", "X", "J", "V", "W"]) {
    if (decoys.length >= 2) break;
    if (!letters.includes(ch) && !decoys.includes(ch)) decoys.push(ch);
  }
  const tiles = letters.concat(decoys);
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = tiles[i];
    tiles[i] = tiles[j];
    tiles[j] = swap;
  }
  return tiles;
}

/** True when the tiles can spell the word, using each tile once. */
export function canSpell(tiles, word) {
  const pool = (tiles || []).map((tile) => String(tile).toUpperCase());
  for (const ch of String(word || "").toUpperCase()) {
    const index = pool.indexOf(ch);
    if (index < 0) return false;
    pool.splice(index, 1);
  }
  return true;
}

export function makeCafeOrder(seed) {
  const rand = makeRand(seed >>> 0);
  const drink = DRINKS[Math.floor(rand() * DRINKS.length)];
  const visitor = VISITOR_NAMES[Math.floor(rand() * VISITOR_NAMES.length)];
  const role = ["parent", "nurse", "doctor"][Math.floor(rand() * 3)];
  const spellName = rand() < 0.5;
  const target = spellName ? visitor.toUpperCase() : drink.word;
  const tiles = buildSpellTiles(target, rand);
  const mode = rand() < 0.5 ? "make" : "spell";
  const sizes = ["small", "medium", "large"];
  const size = sizes[Math.floor(rand() * sizes.length)];
  const sugars = 1 + Math.floor(rand() * 3);
  let price = size === "large" ? 5 : size === "medium" ? 4 : 3;
  if (sugars === 3) price += 1;
  const extra = [1, 2, 5, 10][Math.floor(rand() * 4)];
  const tender = price + extra;
  return {
    drinkId: drink.id,
    word: drink.word,
    label: drink.label,
    visitor,
    role,
    spellName,
    target,
    tiles,
    mode,
    size,
    sugars,
    price,
    tender,
    change: tender - price,
    line: drink.label + " for " + visitor,
  };
}

export function cafeChangeQuestion(order) {
  const answer = order.tender - order.price;
  return {
    kind: "change",
    prompt: order.label + " costs " + order.price + " coins. " + order.visitor + " pays " + order.tender + " coins. How much change?",
    choices: choiceTrio(answer),
    answer,
    earn: order.price,
    hint: {
      sentence: "The coins left over are the change. The cafe keeps the drink price.",
      groups: [
        { label: "Paid", count: order.tender },
        { label: "Drink", count: order.price },
      ],
    },
  };
}

export function buildMemoryDeck(seed) {
  const rand = makeRand(seed >>> 0);
  const pool = MEMORY_ANIMALS.slice();
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = pool[i];
    pool[i] = pool[j];
    pool[j] = swap;
  }
  const chosen = pool.slice(0, 3);
  const cards = [];
  for (const animalId of chosen) {
    cards.push({ id: animalId + "-1", animalId });
    cards.push({ id: animalId + "-2", animalId });
  }
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = cards[i];
    cards[i] = cards[j];
    cards[j] = swap;
  }
  return cards;
}

/**
 * A perfect corridor maze. Every cell is reachable from the entrance,
 * so every room exit has a path.
 */
export function makeCorridorMaze(seed, size, roomIds) {
  const rand = makeRand(seed >>> 0);
  const n = size;
  const cells = [];
  for (let y = 0; y < n; y += 1) {
    const row = [];
    for (let x = 0; x < n; x += 1) {
      row.push({ n: true, e: true, s: true, w: true });
    }
    cells.push(row);
  }
  const seen = [];
  for (let y = 0; y < n; y += 1) {
    const row = [];
    for (let x = 0; x < n; x += 1) row.push(false);
    seen.push(row);
  }
  const stack = [[0, 0]];
  seen[0][0] = true;
  const deltas = [
    { dx: 0, dy: -1, wall: "n", opp: "s" },
    { dx: 1, dy: 0, wall: "e", opp: "w" },
    { dx: 0, dy: 1, wall: "s", opp: "n" },
    { dx: -1, dy: 0, wall: "w", opp: "e" },
  ];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = [];
    for (const delta of deltas) {
      const nx = x + delta.dx;
      const ny = y + delta.dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      if (seen[ny][nx]) continue;
      options.push({ nx, ny, wall: delta.wall, opp: delta.opp });
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const choice = options[Math.floor(rand() * options.length)];
    cells[y][x][choice.wall] = false;
    cells[choice.ny][choice.nx][choice.opp] = false;
    seen[choice.ny][choice.nx] = true;
    stack.push([choice.nx, choice.ny]);
  }
  const spots = [];
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (x === 0 && y === 0) continue;
      spots.push({ x, y });
    }
  }
  for (let i = spots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = spots[i];
    spots[i] = spots[j];
    spots[j] = swap;
  }
  const rooms = roomIds.map((id, index) => ({ id, x: spots[index].x, y: spots[index].y }));
  return { size: n, entrance: { x: 0, y: 0 }, rooms, cells };
}

export function mazeNeighbors(maze, x, y) {
  const cell = maze.cells[y][x];
  const out = [];
  if (!cell.n && y > 0) out.push({ x, y: y - 1 });
  if (!cell.e && x + 1 < maze.size) out.push({ x: x + 1, y });
  if (!cell.s && y + 1 < maze.size) out.push({ x, y: y + 1 });
  if (!cell.w && x > 0) out.push({ x: x - 1, y });
  return out;
}

export function mazeReachable(maze, from, to) {
  const goal = to.x + "," + to.y;
  const queue = [{ x: from.x, y: from.y }];
  const been = new Set([from.x + "," + from.y]);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x + "," + cur.y === goal) return true;
    const nexts = mazeNeighbors(maze, cur.x, cur.y);
    for (const next of nexts) {
      const key = next.x + "," + next.y;
      if (been.has(key)) continue;
      been.add(key);
      queue.push(next);
    }
  }
  return false;
}
