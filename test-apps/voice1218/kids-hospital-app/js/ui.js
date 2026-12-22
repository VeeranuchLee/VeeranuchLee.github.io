import {
  ANIMALS,
  ROOMS,
  SAVE_KEY,
  animalById,
  problemById,
  quizById,
  roomById,
} from "./data.js?v=6055b1976-20261222115552";
import {
  CAFE_PRICE,
  PLAYROOM_PRICE,
  arriveIfDue,
  buildMemoryDeck,
  buyArea,
  buyItem,
  cafeChangeQuestion,
  cafeIsOpen,
  cheerFriend,
  createHospital,
  dismissHelper,
  enterShop,
  findBed,
  loadState,
  makeCafeOrder,
  makeCorridorMaze,
  markMini,
  maybeSummarize,
  moodComfort,
  offers,
  playroomIsOpen,
  previewRoute,
  releaseReady,
  sellCup,
  sendPatient,
  serialize,
  shouldWalkMaze,
  startNextDay,
  submitPayment,
} from "./game.js?v=6055b1976-20261222115552";
import {
  RING_C,
  animalSvg,
  arrivalSvg,
  arrowSvg,
  bannerSvg,
  bedSvg,
  bigCupSvg,
  bonePieceSvg,
  bubbleSvg,
  cafeSceneSvg,
  cardBackSvg,
  chairSvg,
  coinJarSvg,
  coinSvg,
  colourSvg,
  counterSvg,
  cupSvg,
  deskSceneSvg,

  fishSvg,
  guestSvg,
  handSvg,
  heartSvg,
  hospitalSvg,
  lockedSceneSvg,
  moodSvg,
  nurseSvg,
  paintingSvg,
  patientSvg,
  plantSvg,
  plasterSvg,
  playroomSceneSvg,
  problemBubbleSvg,
  problemSvg,
  ringSvg,
  roomSceneSvg,
  seatedSvg,
  shapeSvg,
  skinSpotSvg,
  snackSvg,
  starSvg,
  sugarSvg,
  sunsetSvg,
  toothSvg,
  toySvg,
} from "./art.js?v=6055b1976-20261222115552";

const IDLE = "Tap a friend, then tap a room.";
const FULL_WAIT = "Every chair is full. New friends will wait outside.";
const SNACKS = [
  { id: "apple", name: "Apple", sugary: false },
  { id: "carrot", name: "Carrot", sugary: false },
  { id: "milk", name: "Milk", sugary: false },
  { id: "cake", name: "Cake", sugary: true },
  { id: "candy", name: "Candy", sugary: true },
  { id: "soda", name: "Fizzy drink", sugary: true },
];
const SIZES = ["small", "medium", "large"];
const SHAPES = ["circle", "square", "triangle"];
const TOYS = ["ball", "block", "drum"];
const COLOURS = ["coral", "gold", "leaf", "sky"];
const PLAY_KINDS = ["bubbles", "memory", "simon", "peek"];

let state = null;
let screen = "title";
let backTo = "title";
let sheet = null;
let selectedId = null;
let note = IDLE;
let justArrived = null;
let payDismissedFor = null;
let flash = "";
let walkAsked = false;
let cafeSession = null;
let playSession = null;
let cafeRound = 0;
let stickerNote = "Tap a sticker.";
let enabled = true;
let ctx = null;
let master = null;
let floorCoins = null;
let pendingPop = false;
let hintPlayed = false;
let hintTimer = 0;
const CHAIR_TINTS = ["#f0c9a0", "#f3b6c8", "#b7e6cf", "#f3d56a", "#c9b6f0"];

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hashId(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffle(list, seedText) {
  const copy = list.slice();
  let h = hashId(seedText);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

function numberChoices(answer, low, high) {
  const wrongs = [];
  for (const candidate of [answer - 1, answer + 1, answer - 2, answer + 2, answer + 3]) {
    if (candidate >= low && candidate <= high && candidate !== answer && !wrongs.includes(candidate)) wrongs.push(candidate);
    if (wrongs.length === 2) break;
  }
  const trio = [answer, wrongs[0], wrongs[1]];
  const shift = Math.abs(answer) % 3;
  return [0, 1, 2].map((index) => trio[(index + shift) % 3]);
}

function $(id) {
  return document.getElementById(id);
}

function setNote(text) {
  note = text || "";
  const live = $("live");
  if (live && live.textContent !== note) live.textContent = note;
}

function save() {
  if (!state) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(serialize(state)));
  } catch (err) {
    /* private mode keeps the visit in memory only */
  }
}

function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return loadState(JSON.parse(raw));
  } catch (err) {
    return null;
  }
}

function createContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch (err) {
    ctx = null;
    return null;
  }
  master = ctx.createGain();
  master.gain.value = enabled ? 0.22 : 0;
  master.connect(ctx.destination);
  return ctx;
}

function prime() {
  if (!enabled) return;
  if (!ctx || ctx.state === "closed") createContext();
  if (ctx && ctx.state === "suspended") {
    const pending = ctx.resume();
    if (pending && pending.catch) pending.catch(() => {});
  }
}

function tone(freq, when, dur, type, gain) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.exponentialRampToValueAtTime(gain, when + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(amp);
  amp.connect(master);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

function playBlip(name) {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  if (name === "correct") {
    tone(523, t, 0.12, "triangle", 0.12);
    tone(659, t + 0.09, 0.16, "triangle", 0.1);
  } else if (name === "coin") {
    tone(880, t, 0.08, "sine", 0.08);
    tone(1175, t + 0.07, 0.1, "sine", 0.07);
    tone(1568, t + 0.14, 0.12, "sine", 0.05);
  } else if (name === "wrong") {
    tone(311, t, 0.16, "sine", 0.045);
  } else if (name === "door") {
    tone(392, t, 0.1, "sine", 0.08);
    tone(523, t + 0.08, 0.18, "sine", 0.07);
  } else if (name === "levelup") {
    tone(523, t, 0.12, "triangle", 0.1);
    tone(659, t + 0.1, 0.12, "triangle", 0.1);
    tone(784, t + 0.2, 0.14, "triangle", 0.1);
    tone(1046, t + 0.3, 0.24, "triangle", 0.09);
  }
}

function blip(name) {
  if (!enabled) return;
  prime();
  if (!ctx) return;
  if (ctx.state === "running") playBlip(name);
  else {
    const pending = ctx.resume();
    if (pending && pending.then) pending.then(() => playBlip(name)).catch(() => {});
  }
}

function attachWake() {
  document.addEventListener("pointerdown", prime, { capture: true, passive: true });
  if (window.AudioWake) {
    window.AudioWake.attach(
      () => ctx,
      () => {
        ctx = null;
        master = null;
        if (enabled) createContext();
      }
    );
  }
}

// Local clips keyed by the words on screen. Only taps trigger narration, never frame().
const VOICE = {
  "Did you know?": "did-you-know-592d1a",
  "Fish tank": "fish-tank-36dd8f",
  "Hire Nurse Dot": "hire-nurse-dot-f20462",
  "Open the cafe": "open-the-cafe-afb5ba",
  "Open the playroom": "open-the-playroom-6eebd2",
  "Hospital shop": "hospital-shop-d6ba91",
  "A friend is ready to pay": "a-friend-is-ready-to-pay-552117",
  "Back to the shop": "back-to-the-shop-b46e42",
  "Visit the shop": "visit-the-shop-4ba264",
  "See the day": "see-the-day-4508af",
  "In the till": "in-the-till-065d4f",
  "Doctor's question": "doctor-s-question-797c6b",
  "Bright smile": "bright-smile-b2a9ac",
  "Snack sort": "snack-sort-4a8a24",
  "Clean teeth": "clean-teeth-cf3d12",
  "Clear eyes": "clear-eyes-9a003c",
  "Match the shape": "match-the-shape-5610d7",
  "Eye chart": "eye-chart-37c1a3",
  "All covered": "all-covered-479825",
  "Find the cut": "find-the-cut-13bcf2",
  "Pick a plaster": "pick-a-plaster-9feb9e",
  "Cup ready": "cup-ready-a14b97",
  "Make the order": "make-the-order-349313",
  "Copy the colours": "copy-the-colours-c618f3",
  "Who peeked?": "who-peeked-11c0e6",
  "Good step.": "good-step-6a5a3e",
  "Puddle Lane Hospital": "puddle-lane-hospital-c6b50e",
  "Help 4 patients today": "help-4-patients-today-1cba7c",
  "You are the manager": "you-are-the-manager-0f4db0",
};
let voice = null;

function stopVoice() {
  if (!voice) return;
  voice.pause();
  voice = null;
}

function speak(text) {
  stopVoice();
  if (!enabled || document.hidden || !VOICE[text]) return;
  try {
    voice = new Audio("assets/voice/v1218/" + VOICE[text] + ".m4a");
    const playing = voice.play();
    if (playing) playing.catch(() => {});
  } catch (err) { /* missing or blocked clip */ }
}

function visibleHeading() {
  const panel = sheet ? $("sheet-card") : $("screen-" + screen);
  const title = panel.querySelector("h1, h2.with-icon span, h2:not(.with-icon)");
  return title ? title.textContent.trim() : "";
}

function handleTap(event) {
  const target = event.target;
  const btn = target.closest("[data-act], #step-back");
  if (!btn) {
    const label = target.closest(".kicker, h1, h2.with-icon span, .shop-head h2");
    if (label) speak((label.querySelector("span") || label).textContent.trim());
    return;
  }
  const before = visibleHeading();
  const label = (btn.querySelector(".shop-copy strong, .room-name") || btn).textContent.trim();
  if (btn.id === "step-back") onBack();
  else onClick(event);

  // A tapped label takes priority when the same tap also opens a new screen.
  const after = visibleHeading();
  if (VOICE[label]) speak(label);
  else if (btn.dataset.act === "quiz-choice" && sheet.solved) speak("Did you know?");
  else if (!sheet && screen === "floor" && ["play", "continue", "confirm-new"].includes(btn.dataset.act)) {
    speak($("hud-goal").textContent.split(" · ")[0]);
  } else if (after !== before) speak(after);
}

function updateSoundBtn() {
  const btn = $("sound-btn");
  btn.setAttribute("aria-pressed", enabled ? "true" : "false");
  btn.setAttribute("aria-label", enabled ? "Sound on" : "Sound off");
  btn.classList.toggle("is-off", !enabled);
}

function paintChrome() {
  const atTitle = screen === "title" && !sheet;
  $("leave-app").hidden = !atTitle;
  const back = $("step-back");
  back.hidden = atTitle;
  if (sheet) back.setAttribute("aria-label", "Back");
  else if (screen === "stickers") back.setAttribute("aria-label", backTo === "title" ? "Back to the title" : "Back to the hospital");
  else if (screen === "shop") back.setAttribute("aria-label", "Back to the day");
  else back.setAttribute("aria-label", "Back to the title");

  const hud = $("hud");
  const showHud = !!(state && screen !== "title" && screen !== "stickers");
  hud.hidden = !showHud;
  if (!showHud || !state) return;
  if (screen === "summary" && state.summary) {
    $("hud-day").textContent = "Day " + state.summary.day;
    $("hud-goal").textContent = "Day is done";
  } else if (screen === "shop") {
    $("hud-day").textContent = "Day " + state.day;
    $("hud-goal").textContent = "Hospital shop";
  } else {
    $("hud-day").textContent = "Day " + state.day;
    $("hud-goal").textContent = "Help " + state.goal + " patients today · " + state.helpedToday + " helped";
  }
  $("hud-coins").textContent = state.coins + " coins";
  $("hud-comfort").textContent = "Comfort " + moodComfort(state);
  $("hud-nurse").innerHTML = state.helper ? nurseSvg() : "";
}

function ensureSheet() {
  if (sheet || screen !== "floor" || !state || state.phase !== "play" || !state.activePayment) return;
  if (payDismissedFor === state.activePayment.patient.id) return;
  sheet = { type: "pay", wrong: 0 };
}

function noteCoins() {
  if (!state) return;
  if (floorCoins !== null && state.coins > floorCoins) pendingPop = true;
  floorCoins = state.coins;
}

function takeFloorPop() {
  if (sheet) return false;
  const pop = pendingPop;
  pendingPop = false;
  return pop;
}

function poseFor(roomId) {
  return roomId === "dentist" || roomId === "eye" ? "sit" : "lie";
}

function animalFor(id) {
  if (!state || !id) return null;
  const bed = findBed(state, id);
  if (bed) return animalById(bed.animalId);
  const waiting = state.waiting.find((item) => item.id === id);
  if (waiting) return animalById(waiting.animalId);
  return null;
}

function head(kind, title) {
  return `<h2 id="sheet-title" class="with-icon">${bannerSvg(kind)}<span>${esc(title)}</span></h2>`;
}

function cheerBurst() {
  const spots = [[6, 10], [78, 0], [16, 42], [72, 36], [44, -8], [88, 24]];
  return `<div class="confetti" aria-hidden="true">${spots.map((spot, i) => `<span style="left:${spot[0]}%;top:${spot[1]}%;animation-delay:${i * 50}ms">${i % 2 === 0 ? starSvg() : heartSvg()}</span>`).join("")}</div>`;
}

function happyArt(animal) {
  const face = animal ? animalSvg(animal, "happy") : moodSvg("smile");
  return `<div class="sheet-art is-happy">${face}${cheerBurst()}</div>`;
}

function isOpening() {
  if (!state || state.waiting.length || state.helpedToday > 0) return false;
  if (state.activePayment || (state.paymentQueue && state.paymentQueue.length)) return false;
  const ids = Object.keys(state.rooms);
  for (let i = 0; i < ids.length; i += 1) {
    if (state.rooms[ids[i]].beds.length) return false;
  }
  return true;
}

function clearHint() {
  document.querySelectorAll(".hint-hand").forEach((node) => node.remove());
  if (hintTimer) {
    clearTimeout(hintTimer);
    hintTimer = 0;
  }
}

function placeHint() {
  const onFloor = screen === "floor" && !sheet && state && state.day === 1 && state.patientsHelped === 0 && state.helpedToday === 0 && state.waiting.length > 0;
  if (!onFloor) {
    if (screen !== "floor" || sheet) clearHint();
    return;
  }
  if (hintPlayed || document.querySelector(".hint-hand")) return;
  const patient = state.waiting[0];
  const problem = problemById(patient.problemId);
  if (!problem) return;
  const chair = document.querySelector('.chair[data-id="' + patient.id + '"]');
  const room = document.querySelector('.room[data-room="' + problem.room + '"]');
  if (!chair || !room) return;
  hintPlayed = true;
  room.classList.add("is-hinted");
  const hand = document.createElement("div");
  hand.className = "hint-hand";
  hand.setAttribute("aria-hidden", "true");
  hand.innerHTML = handSvg();
  const from = chair.getBoundingClientRect();
  const to = room.getBoundingClientRect();
  const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
  const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
  hand.style.left = (from.left + from.width / 2 - 32) + "px";
  hand.style.top = (from.top + from.height / 2 - 28) + "px";
  hand.style.setProperty("--dx", dx + "px");
  hand.style.setProperty("--dy", dy + "px");
  hand.style.setProperty("--rot", (Math.atan2(dy, dx) * 180 / Math.PI) + "deg");
  document.body.appendChild(hand);
  hintTimer = setTimeout(clearHint, 1800);
}

function paint() {
  if (selectedId && state && !state.waiting.some((patient) => patient.id === selectedId)) selectedId = null;
  ensureSheet();
  noteCoins();
  $("screen-title").hidden = screen !== "title";
  $("screen-floor").hidden = screen !== "floor";
  $("screen-summary").hidden = screen !== "summary";
  $("screen-shop").hidden = screen !== "shop";
  $("screen-stickers").hidden = screen !== "stickers";
  $("screen-cafe").hidden = screen !== "cafe";
  $("screen-play").hidden = screen !== "play";
  $("sheet").hidden = !sheet;
  paintTabs();
  paintChrome();
  if (screen === "title") renderTitle();
  if (screen === "floor") renderFloor();
  if (screen === "summary") renderSummary();
  if (screen === "shop") renderShop();
  if (screen === "stickers") renderStickers();
  if (screen === "cafe") renderCafeScreen();
  if (screen === "play") renderPlayScreen();
  renderSheet();
  if (screen === "floor") updateRings(Date.now());
  placeHint();
}

function renderTitle() {
  const saved = !!state;
  let actions = "";
  let lede = "Help each friend find the right room.";
  if (saved) {
    lede = "Day " + state.day + ". " + state.patientsHelped + " friends helped.";
    actions = `<button type="button" class="big-btn primary giant" data-act="continue">Continue</button>
      <button type="button" class="big-btn" data-act="new">New hospital</button>`;
  } else {
    actions = `<button type="button" class="big-btn primary giant" data-act="play">Play</button>`;
  }
  $("title-inner").innerHTML = `<div class="title-hero">${hospitalSvg()}</div>
    <div class="title-copy">
      <p class="kicker">${heartSvg()}<span>You are the manager</span></p>
      <h1>Puddle Lane Hospital</h1>
      <p class="lede">${esc(lede)}</p>
    </div>
    <div class="title-actions">${actions}
      <button type="button" class="big-btn ghost" data-act="stickers">Sticker book</button>
    </div>`;
}

function paintTabs() {
  const bar = $("tab-bar");
  const show = !!(state && screen !== "title");
  bar.hidden = !show;
  document.body.classList.toggle("has-tabs", show);
  const current = screen === "summary" ? "floor" : screen === "play" ? "play" : screen;
  ["floor", "cafe", "play", "shop", "stickers"].forEach((name) => {
    const node = $("tab-" + name);
    if (!node) return;
    const on = name === current;
    node.classList.toggle("is-on", on);
    node.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function renderFloor() {
  const cards = ROOMS.map((room) => (state.unlocked[room.id] ? roomCard(room) : lockedCard(room))).join("");
  const html = cards + deskCard(takeFloorPop());
  const arrivedId = justArrived;
  justArrived = null;
  const chairs = [];
  for (let i = 0; i < 5; i += 1) {
    const patient = state.waiting[i];
    if (!patient) {
      chairs.push(`<div class="chair is-empty">${chairSvg(CHAIR_TINTS[i])}</div>`);
      continue;
    }
    const animal = animalById(patient.animalId);
    const problem = problemById(patient.problemId);
    const selected = patient.id === selectedId;
    const cheer = patient.cheered ? `<span class="cheer">${starSvg()}</span>` : "";
    const bubble = problem ? `<span class="problem-bubble">${problemBubbleSvg(problem.picture)}</span>` : "";
    chairs.push(`<button type="button" class="chair is-waiting${selected ? " is-selected" : ""}${patient.id === arrivedId ? " is-new" : ""}" data-act="patient" data-id="${esc(patient.id)}" aria-pressed="${selected ? "true" : "false"}">${cheer}${bubble}<span class="sitter" style="animation-delay:${i * 0.18}s">${seatedSvg(animal)}</span><span class="pname">${esc(patient.name)}</span></button>`);
  }
  const opening = isOpening();
  const label = opening
    ? `<span class="walker">${arrivalSvg()}</span><p>Doors open! The first friend is coming...</p>`
    : `<p>Waiting room</p>`;
  const root = $("floor-inner");
  root.className = "screen-inner" + (selectedId ? " is-aiming" : "");
  root.innerHTML = `<div class="rooms">${html}</div>
    <div class="waiting${opening ? " is-opening" : ""}"><div class="wait-label">${label}</div><div class="chairs" role="list">${chairs.join("")}</div></div>`;
  const selected = state.waiting.find((patient) => patient.id === selectedId);
  const selectedProblem = selected ? problemById(selected.problemId) : null;
  $("speech-art").innerHTML = selectedProblem ? problemSvg(selectedProblem.picture) : "";
  const walk = selected
    ? `<button type="button" class="walk-btn${walkAsked ? " is-on" : ""}" data-act="walk">Walk them there</button>`
    : decorIcons();
  $("decor-row").innerHTML = walk;
}

function roomCard(room) {
  const model = state.rooms[room.id];
  const full = model.beds.length >= model.places;
  const patients = model.beds.map((bed) => `<span class="patient-wrap">${patientSvg(animalById(bed.animalId), poseFor(room.id))}${ringSvg(bed.startedAt, bed.readyAt)}</span>`).join("");
  const free = model.places - model.beds.length;
  const empties = model.beds.length
    ? Array.from({ length: free }, () => `<span class="empty-place">${bedSvg()}</span>`).join("")
    : "";
  const nurse = state.helper ? `<span class="nurse-spot">${nurseSvg()}</span>` : "";
  const extra = room.id === "doctor" && state.decor.painting ? `<span class="room-extra">${paintingSvg()}</span>` : "";
  const tag = full ? `<span class="full-tag">${heartSvg()}<span>Full</span></span>` : "";
  return `<button type="button" class="room room-${room.id}${full ? " is-full" : ""}" data-act="room" data-room="${room.id}">
    <span class="room-scene">${roomSceneSvg(room.id)}</span>
    ${tag}${nurse}${extra}
    <span class="room-name">${esc(room.name)}</span>
    <span class="room-stage">${patients}${empties}</span>
  </button>`;
}

function lockedCard(room) {
  return `<button type="button" class="room room-${room.id} is-locked" data-act="locked-room" data-room="${room.id}">
    <span class="room-scene">${lockedSceneSvg()}</span>
    <span class="room-name">${esc(room.name)}</span>
    <span class="shop-sign">Opens with the Shop</span>
  </button>`;
}

function deskCard(pop) {
  const waitingPay = state.paymentQueue.length + (state.activePayment ? 1 : 0);
  const label = waitingPay === 0 ? "Front desk" : waitingPay === 1 ? "A friend is ready to pay" : waitingPay + " friends are ready to pay";
  const tank = state.decor.fishtank ? `<span class="desk-fish">${fishSvg()}</span>` : "";
  const burst = pop ? `<span class="till-pop">${[0, 1, 2, 3].map((i) => `<span class="coin-fly" style="animation-delay:${i * 50}ms">${coinSvg()}</span>`).join("")}</span>` : "";
  return `<button type="button" class="room room-desk${pop ? " is-pop" : ""}" data-act="desk">
    <span class="room-scene">${deskSceneSvg(state.coins)}</span>
    ${tank}${burst}
    <span class="room-name">${esc(label)}</span>
    <span class="till-badge">${coinSvg()}<strong>${state.coins}</strong><span>coins</span></span>
  </button>`;
}

function decorIcons() {
  let html = "";
  for (let i = 0; i < state.decor.plant; i += 1) html += plantSvg();
  return html;
}

function updateRings(now) {
  document.querySelectorAll(".ring-value").forEach((node) => {
    const start = Number(node.dataset.start);
    const ready = Number(node.dataset.ready);
    const span = ready - start;
    const progress = span <= 0 ? 1 : Math.min(1, Math.max(0, (now - start) / span));
    node.setAttribute("stroke-dashoffset", String(RING_C * (1 - progress)));
  });
}

function renderSummary() {
  const summary = state.summary || { earned: 0, spent: 0, left: 0, helped: 0, stars: 0, day: state.day, settled: false, cafe: 0 };
  const cafe = summary.cafe || 0;
  const starCount = Math.min(summary.stars || summary.helped || 0, 8);
  const stars = Array.from({ length: starCount }, () => starSvg()).join("");
  const wageLine = summary.spent > 0
    ? "Coins spent today are Nurse Dot's wage. In the till: " + state.coins + " coins."
    : "No helper wage today. In the till: " + state.coins + " coins.";
  const playStars = summary.playStars || 0;
  const helpedLine = "You helped " + summary.helped + " friends." + (playStars > 0 ? " Playroom stars: " + playStars + "." : "");
  const button = summary.settled ? "Back to the shop" : "Visit the shop";
  const peak = Math.max(summary.earned, cafe, summary.spent, Math.abs(summary.left), 1);
  const jar = (label, value, tint) => `<div class="jar"><div class="jar-art">${coinJarSvg(Math.max(0, value) / peak, tint)}</div><b>${value}</b><span>${label}</span></div>`;
  $("summary-inner").innerHTML = `<div class="sunset">${sunsetSvg()}</div>
    <h2>Day ${summary.day} is done</h2>
    <p>${esc(helpedLine)}</p>
    <div class="jars">
      ${jar("Earned", summary.earned, "#f2c14d")}
      ${jar("Cafe", cafe, "#f3b6c8")}
      ${jar("Spent", summary.spent, "#e7a0b4")}
      ${jar("Left", summary.left, "#7dcaa8")}
    </div>
    <p>${esc(wageLine)}</p>
    <div class="stars">${stars}</div>
    <button type="button" class="big-btn primary" data-act="to-shop">${button}</button>`;
}

function renderShop() {
  let list = offers(state);
  let intro = "You have " + state.coins + " coins. Buy what the hospital needs next.";
  if (state.phase === "play") {
    list = list.filter((item) => item.id === "cafe" || item.id === "playroom");
    intro = list.length
      ? "The rest of the shop opens when this day is done. The cafe and the playroom can open now."
      : "The shop opens when this day is done. Friends in the rooms keep going.";
  }
  const cards = list.map((item) => {
    const art = shopArt(item.id);
    const locked = item.mode === "buy" && (item.maxed || !item.affordable);
    const line = item.mode === "dismiss"
      ? item.detail
      : item.maxed
        ? item.detail
        : item.affordable
          ? item.detail
          : "You need " + item.need + " more coins.";
    const act = item.mode === "dismiss" ? "ask-dismiss" : "buy";
    const badge = item.mode === "buy" && !item.maxed
      ? `<span class="coin-badge">${coinSvg()}<b>${item.price}</b></span>`
      : "";
    return `<button type="button" class="shop-item" data-act="${act}" data-id="${esc(item.id)}"${locked ? " disabled" : ""}>
      <span class="shop-art">${art}</span>
      <span class="shop-copy"><strong>${esc(item.name)}</strong><em>${esc(line)}</em></span>
      ${badge}
    </button>`;
  }).join("");
  $("shop-inner").innerHTML = `<div class="shop-head"><h2>Hospital shop</h2><p>${esc(intro)}</p><p class="flash">${esc(flash)}</p></div>
    <div class="shop-grid">${cards}</div>
    ${state.phase === "shop"
      ? `<button type="button" class="big-btn primary" data-act="start-day">Start day ${state.day}</button>`
      : `<button type="button" class="big-btn primary" data-act="tab-floor">Back to the floor</button>`}`;
}

function shopArt(id) {
  if (id === "helper") return nurseSvg();
  if (id === "cafe") return cupSvg();
  if (id === "playroom") return toySvg("ball");
  if (id === "decor:plant") return plantSvg();
  if (id === "decor:painting") return paintingSvg();
  if (id === "decor:fishtank") return fishSvg();
  if (id.indexOf(":") >= 0) {
    const roomId = id.split(":")[1];
    if (roomId === "doctor" || roomId === "bandage" || roomId === "xray" || roomId === "dentist" || roomId === "eye") {
      return roomSceneSvg(roomId);
    }
  }
  return bedSvg();
}

function renderStickers() {
  const cards = ANIMALS.map((animal) => {
    const owned = state && state.stickers.includes(animal.id);
    const name = owned ? `<span class="sname">${esc(animal.name)}</span>` : "";
    return `<button type="button" class="sticker${owned ? "" : " is-ghost"}" data-act="sticker" data-id="${esc(animal.id)}" aria-label="${esc(owned ? animal.name : animal.name + ", not yet")}"><span class="die">${owned ? animalSvg(animal) : ""}</span>${name}</button>`;
  }).join("");
  const count = state ? state.stickers.length : 0;
  $("sticker-inner").innerHTML = `<h2>Sticker book</h2><p>${count} of ${ANIMALS.length} friends collected. ${esc(stickerNote)}</p><div class="sticker-grid">${cards}</div>`;
}

function renderSheet() {
  const card = $("sheet-card");
  if (!sheet) {
    card.innerHTML = "";
    return;
  }
  if (sheet.type === "confirm-new") {
    card.innerHTML = `<h2 id="sheet-title">New hospital</h2><p>Start a new hospital? This one will be put away.</p>
      <button type="button" class="big-btn" data-act="cancel-new">Keep this hospital</button>
      <button type="button" class="big-btn primary" data-act="confirm-new">Start new</button>`;
    return;
  }
  if (sheet.type === "confirm-dismiss") {
    card.innerHTML = `<h2 id="sheet-title">Nurse Dot</h2><p>Nurse Dot can go home. You will not pay her wage tomorrow.</p>
      <button type="button" class="big-btn" data-act="cancel-dismiss">She can stay</button>
      <button type="button" class="big-btn primary" data-act="confirm-dismiss">Let her go</button>`;
    return;
  }
  if (sheet.type === "pay") renderPay(card);
  else if (sheet.type === "paid") renderPaid(card);
  else if (sheet.type === "bridge") {
    card.innerHTML = `<h2 id="sheet-title">All better</h2><p>${esc(sheet.text)}</p><button type="button" class="big-btn primary" data-act="open-pay">Count the coins</button>`;
  } else if (sheet.type === "bone") renderBone(card);
  else if (sheet.type === "quiz") renderQuiz(card);
  else if (sheet.type === "teeth") renderTeeth(card);
  else if (sheet.type === "eye") renderEye(card);
  else if (sheet.type === "bandage") renderBandage(card);
  else if (sheet.type === "maze") renderMaze(card);
  else if (sheet.type === "cafe") renderCafe(card);
  else if (sheet.type === "play") renderPlay(card);
  else card.innerHTML = "";
}

function renderPay(card) {
  const payment = state.activePayment;
  if (!payment) return;
  const question = payment.question;
  const animal = animalById(payment.patient.animalId);
  const wiggle = sheet.wrong ? " wiggle" : "";
  const hint = sheet.wrong ? `<p>${esc(question.hint.sentence)}</p><div class="coin-groups">${coinGroups(question.hint.groups)}</div>` : "";
  const buttons = question.choices.map((choice, index) => `<button type="button" class="choice-btn" data-act="pay-choice" data-index="${index}">${choice}</button>`).join("");
  card.innerHTML = `<div class="sheet-art">${animalSvg(animal)}</div>
    ${head("pay", payment.patient.name + " is ready to pay")}
    <p>${esc(question.prompt)}</p>
    ${hint}
    <div class="choice-row${wiggle}">${buttons}</div>`;
}

function coinGroups(groups) {
  if (!groups || !groups.length) return "";
  if (groups.length > 4) {
    return `<div class="coin-group"><span>${groups.length} groups of ${groups[0].count}</span>${coinRow(groups[0].count)}</div>`;
  }
  return groups.map((group) => `<div class="coin-group"><span>${esc(group.label)}</span>${coinRow(group.count)}</div>`).join("");
}

function coinRow(count) {
  const shown = Math.min(count, 10);
  let dots = "";
  for (let i = 0; i < shown; i += 1) dots += `<span class="coin-dot">${coinSvg()}</span>`;
  const more = count > 10 ? `<span class="coin-more">${count}</span>` : "";
  return `<span class="coin-row">${dots}${more}</span>`;
}

function renderPaid(card) {
  const animal = animalById(sheet.animalId);
  const coins = Math.min(sheet.earn, 8);
  let burst = "";
  for (let i = 0; i < coins; i += 1) burst += `<span class="coin-fly" style="animation-delay:${i * 40}ms">${coinSvg()}</span>`;
  const copy = sheet.kind === "change"
    ? `The change is ${sheet.answer} coins. You give that back. ${sheet.earn} coins stay in the till.`
    : `${sheet.earn} coins go into the till.`;
  const sticker = sheet.stickerNew ? `<p>A new sticker: ${esc(animal.name)}.</p>` : "";
  const label = sheet.summary ? "See the day" : "Next friend";
  card.innerHTML = `${happyArt(animal)}
    ${head("pay", "In the till")}
    <div class="coin-burst">${burst}</div>
    <p>${esc(copy)}</p>
    ${sticker}
    <button type="button" class="big-btn primary" data-act="next-pay">${label}</button>`;
}

function doneButton() {
  return `<button type="button" class="big-btn primary" data-act="mini-done">Lovely</button>`;
}

function renderBone(card) {
  const slots = ["top", "mid", "end"].map((part) => {
    const filled = sheet.placed[part];
    return `<button type="button" class="slot${filled ? " is-filled" : ""}" data-act="bone-slot" data-part="${part}"${filled ? " disabled" : ""}><span class="${filled ? "" : "ghost"}">${bonePieceSvg(part)}</span></button>`;
  }).join("");
  const pieces = sheet.tray.map((part) => `<button type="button" class="piece${sheet.selected === part ? " is-selected" : ""}" data-act="bone-piece" data-part="${part}">${bonePieceSvg(part)}</button>`).join("");
  const limb = sheet.limb === "leg" ? "leg" : sheet.limb === "hand" ? "hand" : "arm";
  const boneFace = sheet.done ? happyArt(animalFor(sheet.patientId)) : "";
  card.innerHTML = `${boneFace}${head("bone", "Fix the " + limb)}
    <p>${esc(sheet.note)}</p>
    <div class="bone-board">${slots}</div>
    <div class="piece-row">${pieces}</div>
    ${sheet.done ? doneButton() : ""}`;
}

function renderQuiz(card) {
  const question = quizById(sheet.quizId);
  if (!question) {
    card.innerHTML = `${head("quiz", "Doctor's question")}<p>You helped.</p>${doneButton()}`;
    return;
  }
  if (sheet.solved) {
    card.innerHTML = `${happyArt(animalFor(sheet.patientId))}${head("quiz", "Well done")}<p>${esc(question.yes)}</p><p class="fact">Did you know? ${esc(question.fact || "")}</p>${doneButton()}`;
    return;
  }
  const buttons = question.choices.map((choice, index) => `<button type="button" class="choice-btn" data-act="quiz-choice" data-index="${index}">${esc(choice)}</button>`).join("");
  card.innerHTML = `${head("quiz", "Living things")}<p>${esc(question.prompt)}</p><p>${esc(sheet.note || "")}</p><div class="choice-row${sheet.wiggle ? " wiggle" : ""}">${buttons}</div>`;
}

function renderTeeth(card) {
  if (sheet.solved) {
    card.innerHTML = `${happyArt(animalFor(sheet.patientId))}${head("teeth", "Bright smile")}<p>${esc(sheet.note)}</p>${doneButton()}`;
    return;
  }
  if (sheet.mode === "sort") {
    const snacks = SNACKS.map((snack) => `<button type="button" class="choice-btn${sheet.found.includes(snack.id) ? " is-found" : ""}" data-act="snack" data-id="${snack.id}">${snackSvg(snack.id)}<small>${esc(snack.name)}</small></button>`).join("");
    card.innerHTML = `${head("teeth", "Snack sort")}<p>Tap each sugary snack. Leave the healthy ones.</p><p>${esc(sheet.note || "")}</p><div class="snack-grid${sheet.wiggle ? " wiggle" : ""}">${snacks}</div>`;
    return;
  }
  const teeth = sheet.spotted.map((spotted) => toothSvg(spotted)).join("");
  const buttons = sheet.choices.map((choice, index) => `<button type="button" class="choice-btn" data-act="teeth-choice" data-index="${index}">${choice}</button>`).join("");
  card.innerHTML = `${head("teeth", "Clean teeth")}<p>How many teeth are clean? Count the ones with no spot.</p><div class="teeth">${teeth}</div><p>${esc(sheet.note || "")}</p><div class="choice-row${sheet.wiggle ? " wiggle" : ""}">${buttons}</div>`;
}

function renderEye(card) {
  if (sheet.solved) {
    card.innerHTML = `${happyArt(animalFor(sheet.patientId))}${head("eye", "Clear eyes")}<p>${esc(sheet.note)}</p>${doneButton()}`;
    return;
  }
  if (sheet.mode === "shapes") {
    const buttons = SHAPES.map((shape) => `<button type="button" class="choice-btn" data-act="shape-choice" data-shape="${shape}">${shapeSvg(shape)}<small>${esc(shape)}</small></button>`).join("");
    card.innerHTML = `${head("eye", "Match the shape")}<div class="shape-target">${shapeSvg(sheet.target)}</div><p>Tap the matching shape.</p><p>${esc(sheet.note || "")}</p><div class="choice-row${sheet.wiggle ? " wiggle" : ""}">${buttons}</div>`;
    return;
  }
  const row2 = sheet.row2.map((letter, index) => `<span class="${index === sheet.big ? "is-big" : ""}">${esc(letter)}</span>`).join("");
  const buttons = sheet.row2.map((letter, index) => `<button type="button" class="choice-btn" data-act="letter-choice" data-index="${index}">${esc(letter)}</button>`).join("");
  card.innerHTML = `${head("eye", "Eye chart")}
    <div class="chart">
      <p class="chart-label">Row 1</p><div class="chart-row big">${esc(sheet.row1)}</div>
      <p class="chart-label">Row 2</p><div class="chart-row mid">${row2}</div>
      <p class="chart-label">Row 3</p><div class="chart-row small">H O T E</div>
    </div>
    <p>Which letter is the big one in row 2?</p>
    <p>${esc(sheet.note || "")}</p>
    <div class="choice-row${sheet.wiggle ? " wiggle" : ""}">${buttons}</div>`;
}

function renderBandage(card) {
  if (sheet.solved) {
    card.innerHTML = `${happyArt(animalFor(sheet.patientId))}${head("bandage", "All covered")}<div class="sheet-art">${plasterSvg(SIZES[sheet.size])}</div><p>${esc(sheet.note)}</p>${doneButton()}`;
    return;
  }
  if (sheet.step === 1) {
    const spots = [0, 1, 2].map((spot) => `<button type="button" class="choice-btn" data-act="spot" data-spot="${spot}">${skinSpotSvg(spot === sheet.cut)}</button>`).join("");
    card.innerHTML = `${head("bandage", "Find the cut")}<p>Tap the little pink line.</p><p>${esc(sheet.note || "")}</p><div class="spot-row${sheet.wiggle ? " wiggle" : ""}">${spots}</div>`;
    return;
  }
  const plasters = SIZES.map((size, index) => `<button type="button" class="choice-btn" data-act="plaster" data-size="${index}">${plasterSvg(size)}<small>${size}</small></button>`).join("");
  card.innerHTML = `${head("bandage", "Pick a plaster")}<p>Pick the plaster that fits.</p><p>${esc(sheet.note || "")}</p><div class="plaster-row${sheet.wiggle ? " wiggle" : ""}">${plasters}</div>`;
}

function roomMark(id) {
  if (id === "dentist") return toothSvg(false);
  if (id === "xray") return bonePieceSvg("mid");
  if (id === "eye") return problemSvg("blurry");
  if (id === "bandage") return plasterSvg("small");
  return nurseSvg();
}

function renderMaze(card) {
  const room = roomById(sheet.roomId);
  const roomName = room ? room.name : "room";
  const animal = animalById(sheet.animalId);
  const maze = sheet.maze;
  const size = maze.size;
  let cells = "";
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = maze.cells[y][x];
      const here = sheet.x === x && sheet.y === y;
      const door = maze.rooms.find((item) => item.x === x && item.y === y);
      const goal = door && door.id === sheet.roomId;
      let art = "";
      if (here) art = animalSvg(animal);
      else if (door) art = roomMark(door.id);
      const walls = `${cell.n ? " wall-n" : ""}${cell.e ? " wall-e" : ""}${cell.s ? " wall-s" : ""}${cell.w ? " wall-w" : ""}`;
      const label = here ? "Here" : goal ? roomName : door ? (roomById(door.id) ? roomById(door.id).name : "Room") : "Floor";
      cells += `<button type="button" class="maze-cell${walls}${here ? " is-here" : ""}${goal ? " is-goal" : ""}${door ? " is-door" : ""}" data-act="maze-cell" data-x="${x}" data-y="${y}" aria-label="${esc(label)}">${art}</button>`;
    }
  }
  const arrows = ["n", "w", "s", "e"].map((dir) => {
    const name = dir === "n" ? "Up" : dir === "s" ? "Down" : dir === "w" ? "Left" : "Right";
    return `<button type="button" class="choice-btn" data-act="maze-arrow" data-dir="${dir}" aria-label="Step ${name}">${arrowSvg(dir)}</button>`;
  }).join("");
  const go = sheet.solved ? `<button type="button" class="big-btn primary" data-act="maze-go">Go into the ${esc(roomName)}</button>` : "";
  card.innerHTML = `${head("maze", "Walk " + sheet.name + " to the " + roomName)}
    <p>${esc(sheet.note)}</p>
    <div class="maze-wrap">
      <div class="maze" style="--maze:${size}">${cells}</div>
      <div class="arrows">${arrows}</div>
    </div>
    ${go}`;
}

function renderCafe(card) {
  if (sheet.sold) {
    let burst = "";
    for (let i = 0; i < sheet.earn; i += 1) burst += `<span class="coin-fly">${coinSvg()}</span>`;
    const more = state.phase === "play" ? `<button type="button" class="big-btn primary" data-act="another-cup">Another cup</button>` : "";
    const line = sheet.earn > 0 ? sheet.earn + " coins from the cafe go into the till." : "The cafe is closed for today.";
    card.innerHTML = `<h2 id="sheet-title">Cup ready</h2><div class="sheet-art">${cupSvg()}</div><p class="cup-word">${esc(sheet.word)}</p><div class="coin-burst">${burst}</div><p>${esc(line)}</p>${more}`;
    return;
  }
  const shown = sheet.word.split("").map((letter, index) => (index < sheet.built.length ? sheet.built[index] : "·")).join(" ");
  const keys = sheet.letters.map((letter, index) => {
    const used = sheet.used[index];
    return `<button type="button" class="choice-btn letter-btn" data-act="cup-letter" data-index="${index}"${used ? " disabled" : ""}>${esc(letter)}</button>`;
  }).join("");
  card.innerHTML = `<h2 id="sheet-title">Cafe</h2>
    <div class="sheet-art">${cupSvg()}</div>
    <p>Write ${esc(sheet.word)} on the cup.</p>
    <p class="cup-word">${esc(shown)}</p>
    <p>${esc(sheet.note || "")}</p>
    <div class="letter-row" style="grid-template-columns: repeat(${sheet.letters.length}, minmax(64px, 1fr))">${keys}</div>`;
}

function renderPlay(card) {
  const who = sheet.name ? sheet.name + " can play too." : "The toys are ready.";
  if (sheet.solved) {
    card.innerHTML = `<h2 id="sheet-title">Playtime</h2><div class="sheet-art">${starSvg()}</div><p>${esc(sheet.note)}</p><p>${esc(who)}</p>
      <button type="button" class="big-btn primary" data-act="close-sheet">Back to the floor</button>`;
    return;
  }
  if (sheet.mode === "bubbles") {
    const bubbles = sheet.popped.map((popped, index) => `<button type="button" class="choice-btn${popped ? " is-popped" : ""}" data-act="bubble" data-index="${index}"${popped ? " disabled" : ""}>${bubbleSvg()}</button>`).join("");
    card.innerHTML = `<h2 id="sheet-title">Playroom</h2><p>${esc(who)} Pop the bubbles.</p><p>${esc(sheet.note || "")}</p><div class="bubble-row">${bubbles}</div>`;
    return;
  }
  const shown = sheet.pattern.map((toy) => toySvg(toy)).join("");
  const buttons = TOYS.map((toy) => `<button type="button" class="choice-btn" data-act="toy" data-toy="${toy}">${toySvg(toy)}<small>${toy}</small></button>`).join("");
  card.innerHTML = `<h2 id="sheet-title">Copy the toys</h2><p>${esc(who)}</p><div class="pattern-row">${shown}</div><p>${esc(sheet.note || "")}</p><div class="choice-row inline">${buttons}</div>`;
}

function mazeSize() {
  const h = window.innerHeight || 800;
  return h >= 900 ? 7 : 6;
}

function prettyWord(word) {
  const lower = String(word || "").toLowerCase();
  return lower ? lower.charAt(0).toUpperCase() + lower.slice(1) : "";
}

function openMaze(patient, roomId) {
  const ids = ROOM_IDS_SAFE();
  if (!ids.includes(roomId)) ids.push(roomId);
  const seed = hashId(patient.id + ":" + roomId + ":" + state.day) || 1;
  const maze = makeCorridorMaze(seed, mazeSize(), ids);
  const room = roomById(roomId);
  sheet = {
    type: "maze",
    friendId: patient.id,
    roomId,
    name: patient.name,
    animalId: patient.animalId,
    maze,
    x: 0,
    y: 0,
    note: "Tap the next step, or use the arrows. Find the " + (room ? room.name : "room") + ".",
    solved: false,
  };
}

function ROOM_IDS_SAFE() {
  const ids = [];
  for (const room of ROOMS) {
    if (state.unlocked[room.id]) ids.push(room.id);
  }
  return ids.length ? ids : ["doctor"];
}

function deskLine() {
  const waitingPay = state.paymentQueue.length + (state.activePayment ? 1 : 0);
  if (!waitingPay) return "";
  return waitingPay === 1
    ? "A friend is ready at the front desk."
    : waitingPay + " friends are ready at the front desk.";
}

function startCafeOrder() {
  cafeRound += 1;
  const seed = (hashId(String(state.day) + ":" + (state.cafeToday || 0) + ":" + state.seq) + cafeRound) || 1;
  const order = makeCafeOrder(seed);
  cafeSession = {
    order,
    picked: [],
    sugars: 0,
    sizePick: "",
    stage: order.mode === "make" ? "make" : "spell",
    note: order.mode === "make" ? "Pick the cup size, then add the sugars." : "Tap the letters in order.",
    wrong: 0,
    question: null,
    earn: 0,
  };
}

function cafeStage(order, onCup) {
  return `<div class="cafe-stage">
      <div class="counter-art">${counterSvg()}</div>
      <div class="guest">${guestSvg(order.role)}</div>
      <div class="big-cup">${bigCupSvg()}<p class="on-cup">${onCup}</p></div>
    </div>`;
}

function renderCafeScreen() {
  const root = $("cafe-inner");
  root.className = "screen-inner";
  if (!state) {
    root.innerHTML = "";
    return;
  }
  if (state.phase !== "play") {
    root.innerHTML = `<div class="preview-scene">${cafeSceneSvg()}</div><h2>Cafe</h2><p>The cafe opens again with the next day. Friends already paid stay paid.</p>
      <button type="button" class="big-btn primary" data-act="tab-floor">Back to the floor</button>`;
    return;
  }
  if (!cafeIsOpen(state)) {
    const need = Math.max(0, CAFE_PRICE - state.coins);
    const line = need > 0 ? "You need " + need + " more coins." : "You can open it now.";
    root.innerHTML = `<div class="preview-scene">${cafeSceneSvg()}</div>
      <h2>Cafe</h2>
      <p>The cafe opens on day 2. Or open it now for ${CAFE_PRICE} coins. ${esc(line)}</p>
      <button type="button" class="big-btn primary" data-act="buy-cafe">Open the cafe</button>`;
    return;
  }
  if (!cafeSession) startCafeOrder();
  root.classList.add("is-serving", "cafe-" + cafeSession.stage);
  const order = cafeSession.order;
  const who = order.role === "nurse" ? "A nurse" : order.role === "doctor" ? "A doctor" : "A parent";
  const orderLine = `<p class="order-line">${esc(who)} asks: ${esc(order.line)}</p>`;
  const desk = (deskLine() ? `<p class="area-note">${esc(deskLine())}</p>` : "")
    + `<p class="cafe-line"><span>Cafe</span> ${state.cafeToday || 0} coins today</p>`;
  if (cafeSession.stage === "done") {
    const coins = Math.min(cafeSession.earn, 8);
    let burst = "";
    for (let i = 0; i < coins; i += 1) burst += `<span class="coin-fly">${coinSvg()}</span>`;
    root.innerHTML = `${cafeStage(order, esc(prettyWord(order.target)))}${orderLine}${head("cafe", "Cup ready")}
      <div class="coin-burst">${burst}</div>
      <p>${cafeSession.earn} coins from the cafe go into the till.</p>${desk}
      <button type="button" class="big-btn primary" data-act="another-cup">Another order</button>`;
    return;
  }
  if (cafeSession.stage === "pay") {
    const question = cafeSession.question;
    const hint = cafeSession.wrong ? `<p>${esc(question.hint.sentence)}</p><div class="coin-groups">${coinGroups(question.hint.groups)}</div>` : "";
    const buttons = question.choices.map((choice, index) => `<button type="button" class="choice-btn" data-act="cafe-pay" data-index="${index}">${choice}</button>`).join("");
    root.innerHTML = `${cafeStage(order, esc(prettyWord(order.label)))}${orderLine}${head("pay", "Cafe")}<p>${esc(question.prompt)}</p>${hint}${desk}<div class="choice-row inline${cafeSession.wrong ? " wiggle" : ""}">${buttons}</div>`;
    return;
  }
  if (cafeSession.stage === "make") {
    const sizes = ["small", "medium", "large"].map((size) => `<button type="button" class="choice-btn${cafeSession.sizePick === size ? " is-found" : ""}" data-act="cup-size" data-size="${size}">${esc(prettyWord(size))}</button>`).join("");
    const added = Array.from({ length: cafeSession.sugars }, () => sugarSvg()).join("");
    root.innerHTML = `${cafeStage(order, esc(prettyWord(order.size)))}${orderLine}${head("cafe", "Make the order")}
      <p>Cup size: ${esc(order.size)}. Add ${order.sugars} sugars.</p>
      <div class="size-row">${sizes}</div>
      <p>Sugars on the counter: ${cafeSession.sugars}</p>
      <div class="pattern-row">${added}</div>
      <p>${esc(cafeSession.note || "")}</p>
      ${desk}
      <div class="size-row">
        <button type="button" class="choice-btn" data-act="sugar-add">Add a sugar</button>
        <button type="button" class="choice-btn" data-act="sugar-sub">Take one off</button>
        <button type="button" class="choice-btn" data-act="order-ready">Order ready</button>
      </div>`;
    return;
  }
  const shown = order.target.split("").map((letter, index) => (index < cafeSession.picked.length ? letter : "·")).join("");
  const keys = order.tiles.map((letter, index) => {
    const used = cafeSession.picked.includes(index);
    return `<button type="button" class="choice-btn letter-btn" data-act="cup-letter" data-index="${index}"${used ? " disabled" : ""}>${esc(letter)}</button>`;
  }).join("");
  const write = order.spellName ? prettyWord(order.visitor) : prettyWord(order.word);
  root.innerHTML = `${cafeStage(order, esc(shown))}${orderLine}${head("cafe", "Cafe")}
    <p>Write ${esc(write)} on the cup.</p>
    <p>${esc(cafeSession.note || "")}</p>
    ${desk}
    <div class="letter-row" style="grid-template-columns: repeat(${Math.min(order.tiles.length, 4)}, minmax(64px, 1fr))">${keys}</div>
    <button type="button" class="big-btn" data-act="cup-back">Back</button>`;
}

function startPlay() {
  const kind = PLAY_KINDS[(state.playedToday || 0) % PLAY_KINDS.length];
  const seed = hashId(String(state.day) + ":" + (state.playedToday || 0) + ":" + kind) || 1;
  const friend = state.waiting.find((item) => item.id === selectedId) || state.waiting[0] || null;
  if (kind === "bubbles") {
    const goals = [7, 7, 6, 8, 5];
    const goal = goals[seed % goals.length];
    const popped = [];
    for (let i = 0; i < goal; i += 1) popped.push(false);
    playSession = { kind, goal, popped, note: "Pop " + goal + " bubbles.", friendId: friend ? friend.id : "", solved: false };
    return;
  }
  if (kind === "memory") {
    playSession = {
      kind,
      cards: buildMemoryDeck(seed),
      up: [],
      matched: [],
      note: "Find the animal pairs.",
      friendId: friend ? friend.id : "",
      solved: false,
    };
    return;
  }
  if (kind === "simon") {
    const length = 3 + (seed % 3);
    const sequence = [];
    let n = seed;
    for (let i = 0; i < length; i += 1) {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      sequence.push(n % COLOURS.length);
    }
    playSession = { kind, sequence, step: 0, phase: "show", note: "Look at the colours, then copy them.", friendId: friend ? friend.id : "", solved: false };
    return;
  }
  const moods = ["smile", "surprise", "wink"];
  const target = moods[seed % 3];
  playSession = { kind: "peek", moods, target, phase: "peek", note: "Remember this face.", friendId: friend ? friend.id : "", solved: false };
}

function finishPlay(line) {
  if (!playSession || playSession.solved) return;
  const res = cheerFriend(state, playSession.friendId);
  playSession.solved = true;
  playSession.note = line;
  playSession.cheerName = res.name || "";
  blip("correct");
  save();
}

function playFrame(inner) {
  return `<div class="play-stage"><div class="preview-scene play-bg">${playroomSceneSvg()}</div><div class="play-game">${inner}</div></div>`;
}

function renderPlayScreen() {
  const root = $("play-inner");
  if (!state) {
    root.innerHTML = "";
    return;
  }
  if (state.phase !== "play") {
    root.innerHTML = `<div class="preview-scene">${playroomSceneSvg()}</div><h2>Playroom</h2><p>The toys wait for the next day.</p>
      <button type="button" class="big-btn primary" data-act="tab-floor">Back to the floor</button>`;
    return;
  }
  if (!playroomIsOpen(state)) {
    const need = Math.max(0, PLAYROOM_PRICE - state.coins);
    const line = need > 0 ? "You need " + need + " more coins." : "You can open it now.";
    root.innerHTML = `<div class="preview-scene">${playroomSceneSvg()}</div>
      <h2>Playroom</h2>
      <p>The playroom opens on day 2. Or open it now for ${PLAYROOM_PRICE} coins. ${esc(line)}</p>
      <button type="button" class="big-btn primary" data-act="buy-play">Open the playroom</button>`;
    return;
  }
  if (!playSession) startPlay();
  const desk = deskLine() ? `<p class="area-note">${esc(deskLine())}</p>` : "";
  if (playSession.solved) {
    const who = playSession.cheerName ? playSession.cheerName + " waits happily. Comfort is up." : "The playroom is ready for the next friend.";
    const pal = animalFor(playSession.friendId);
    root.innerHTML = playFrame(`${happyArt(pal)}${head("play", "Playtime")}<p>${esc(playSession.note)}</p><p>${esc(who)} You earned a star.</p>${desk}
      <button type="button" class="big-btn primary" data-act="play-again">Another game</button>`);
    return;
  }
  if (playSession.kind === "bubbles") {
    const count = playSession.popped.filter(Boolean).length;
    const bubbles = [];
    for (let i = 0; i < playSession.goal; i += 1) {
      const popped = !!playSession.popped[i];
      bubbles.push(`<button type="button" class="choice-btn${popped ? " is-popped" : ""}" data-act="bubble" data-index="${i}"${popped ? " disabled" : ""}>${bubbleSvg()}</button>`);
    }
    root.innerHTML = playFrame(`${head("play", "Playroom")}<p>Pop ${playSession.goal} bubbles. ${count} of ${playSession.goal}</p>${desk}<div class="bubble-grid">${bubbles.join("")}</div>`);
    return;
  }
  if (playSession.kind === "memory") {
    const cards = playSession.cards.map((card, index) => {
      const shown = playSession.matched.includes(card.animalId) || playSession.up.includes(index);
      const face = shown ? animalSvg(animalById(card.animalId)) : cardBackSvg();
      return `<button type="button" class="choice-btn${playSession.matched.includes(card.animalId) ? " is-found" : ""}" data-act="memory" data-index="${index}">${face}</button>`;
    }).join("");
    root.innerHTML = playFrame(`${head("play", "Memory match")}<p>${esc(playSession.note)}</p>${desk}<div class="memory-grid">${cards}</div>`);
    return;
  }
  if (playSession.kind === "simon") {
    const shown = playSession.phase === "show"
      ? `<div class="pattern-row colours">${playSession.sequence.map((index) => colourSvg(COLOURS[index])).join("")}</div><button type="button" class="big-btn primary" data-act="simon-hide">Hide the colours</button>`
      : "";
    const pads = COLOURS.map((name, index) => `<button type="button" class="choice-btn simon-pad" data-act="simon" data-index="${index}" style="background:${name === "coral" ? "#ffd7d2" : name === "gold" ? "#fff1c9" : name === "leaf" ? "#e3f6ea" : "#e5f2ff"}">${colourSvg(name)}</button>`).join("");
    root.innerHTML = playFrame(`${head("play", "Copy the colours")}<p>${esc(playSession.note)}</p>${shown}${desk}<div class="simon-grid">${pads}</div>`);
    return;
  }
  if (playSession.phase === "peek") {
    root.innerHTML = playFrame(`${head("play", "Peek")}<div class="sheet-art">${moodSvg(playSession.target)}</div><p>${esc(playSession.note)}</p>${desk}
      <button type="button" class="big-btn primary" data-act="peek-hide">Hide and find them</button>`);
    return;
  }
  const faces = playSession.moods.map((mood) => `<button type="button" class="choice-btn" data-act="peek-pick" data-mood="${mood}">${moodSvg(mood)}</button>`).join("");
  root.innerHTML = playFrame(`${head("play", "Who peeked?")}<p>${esc(playSession.note)}</p>${desk}<div class="face-grid">${faces}</div>`);
}

function openMini(bed) {
  if (!bed || bed.miniDone) {
    setNote("This visit is already going well.");
    return;
  }
  const problem = problemById(bed.problemId);
  const h = hashId(bed.id);
  if (bed.roomId === "xray") {
    const limb = problem.picture === "leg" ? "leg" : problem.picture === "hand" ? "hand" : "arm";
    sheet = {
      type: "bone",
      patientId: bed.id,
      limb,
      tray: shuffle(["top", "mid", "end"], bed.id),
      placed: { top: false, mid: false, end: false },
      selected: null,
      note: "Tap a bone, then tap its gap.",
      done: false,
    };
  } else if (bed.roomId === "doctor") {
    sheet = { type: "quiz", patientId: bed.id, quizId: bed.quizId, note: "", solved: false, wiggle: 0 };
  } else if (bed.roomId === "dentist") {
    if (h % 2 === 0) {
      const pattern = teethPattern(bed.id);
      sheet = {
        type: "teeth",
        mode: "count",
        patientId: bed.id,
        clean: pattern.clean,
        spotted: pattern.spotted,
        choices: numberChoices(pattern.clean, 0, 8),
        note: "",
        solved: false,
        wiggle: 0,
      };
    } else {
      sheet = { type: "teeth", mode: "sort", patientId: bed.id, found: [], note: "", solved: false, wiggle: 0 };
    }
  } else if (bed.roomId === "eye") {
    if (h % 2 === 0) {
      const chart = eyeChart(bed.id);
      sheet = { type: "eye", mode: "letters", patientId: bed.id, row1: chart.row1, row2: chart.row2, big: chart.big, note: "", solved: false, wiggle: 0 };
    } else {
      sheet = { type: "eye", mode: "shapes", patientId: bed.id, target: SHAPES[h % 3], note: "", solved: false, wiggle: 0 };
    }
  } else {
    sheet = { type: "bandage", patientId: bed.id, step: 1, cut: h % 3, size: (h >> 3) % 3, note: "", solved: false, wiggle: 0 };
  }
}

function teethPattern(id) {
  const h = hashId(id);
  const clean = 3 + (h % 4);
  const spotCount = 8 - clean;
  const spotted = [false, false, false, false, false, false, false, false];
  let placed = 0;
  let n = h;
  while (placed < spotCount) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const index = n % 8;
    if (!spotted[index]) {
      spotted[index] = true;
      placed += 1;
    }
  }
  return { clean, spotted };
}

function eyeChart(id) {
  const letters = ["A", "H", "O", "T", "V", "E", "L", "C", "P", "F"];
  const row2 = [];
  let n = hashId(id + "eye");
  while (row2.length < 3) {
    n = (Math.imul(n, 1103515245) + 12345) >>> 0;
    const letter = letters[n % letters.length];
    if (!row2.includes(letter)) row2.push(letter);
  }
  let row1 = letters[hashId(id + "r1") % letters.length];
  if (row2.includes(row1)) row1 = letters[(letters.indexOf(row1) + 1) % letters.length];
  return { row2, big: hashId(id) % 3, row1 };
}

function finishPaid() {
  const toSummary = sheet && (sheet.summary || (state && state.phase === "summary"));
  sheet = null;
  if (toSummary) {
    screen = "summary";
    blip("levelup");
  } else {
    payDismissedFor = null;
  }
  save();
  paint();
}

function tryMazeStep(nx, ny) {
  if (!sheet || sheet.type !== "maze" || sheet.solved) return;
  const maze = sheet.maze;
  if (nx < 0 || ny < 0 || nx >= maze.size || ny >= maze.size) {
    sheet.note = "A wall is there.";
    blip("wrong");
    paint();
    return;
  }
  const dist = Math.abs(nx - sheet.x) + Math.abs(ny - sheet.y);
  if (dist === 0) return;
  if (dist !== 1) {
    sheet.note = "Take one step at a time.";
    blip("wrong");
    paint();
    return;
  }
  const dir = nx > sheet.x ? "e" : nx < sheet.x ? "w" : ny > sheet.y ? "s" : "n";
  if (maze.cells[sheet.y][sheet.x][dir]) {
    sheet.note = "A wall is there. Try another way.";
    blip("wrong");
    paint();
    return;
  }
  sheet.x = nx;
  sheet.y = ny;
  const door = maze.rooms.find((item) => item.x === nx && item.y === ny);
  if (door && door.id === sheet.roomId) {
    sheet.solved = true;
    sheet.note = "You found the door.";
    blip("door");
  } else if (door) {
    const other = roomById(door.id);
    sheet.note = "That door is the " + (other ? other.name : "other room") + ". Keep going.";
    blip("correct");
  } else {
    sheet.note = "Good step.";
    // Once per maze: every step saying it again would be nagging.
    if (!sheet.praisedStep) { sheet.praisedStep = true; speak(sheet.note); }
    blip("correct");
  }
  paint();
}

function onCafeAct(act, btn) {
  if (!cafeSession || !state || cafeSession.stage === "done") return;
  const order = cafeSession.order;
  if (act === "cup-back") {
    cafeSession.picked.pop();
    cafeSession.note = "That letter is back.";
    paint();
    return;
  }
  if (act === "cup-letter") {
    if (cafeSession.stage !== "spell") return;
    const index = Number(btn.dataset.index);
    if (cafeSession.picked.includes(index)) return;
    const letter = order.tiles[index];
    const need = order.target[cafeSession.picked.length];
    if (letter !== need) {
      cafeSession.wrong = (cafeSession.wrong || 0) + 1;
      cafeSession.note = cafeSession.wrong >= 2 ? "The next letter is " + need + "." : "Try another letter.";
      blip("wrong");
      paint();
      return;
    }
    cafeSession.picked.push(index);
    cafeSession.wrong = 0;
    if (cafeSession.picked.length >= order.target.length) {
      cafeSession.stage = "pay";
      cafeSession.question = cafeChangeQuestion(order);
      cafeSession.note = "";
      blip("correct");
    } else {
      cafeSession.note = "Yes.";
      blip("correct");
    }
    paint();
    return;
  }
  if (act === "cup-size") {
    cafeSession.sizePick = btn.dataset.size;
    cafeSession.note = cafeSession.sizePick === order.size ? "That size matches." : "The order asks for a " + order.size + " cup.";
    blip(cafeSession.sizePick === order.size ? "correct" : "wrong");
    paint();
    return;
  }
  if (act === "sugar-add") {
    if (cafeSession.sugars < 6) cafeSession.sugars += 1;
    cafeSession.note = cafeSession.sugars === order.sugars ? "That is the right number." : "The order asks for " + order.sugars + ".";
    paint();
    return;
  }
  if (act === "sugar-sub") {
    if (cafeSession.sugars > 0) cafeSession.sugars -= 1;
    cafeSession.note = "The order asks for " + order.sugars + ".";
    paint();
    return;
  }
  if (act === "order-ready") {
    if (cafeSession.sizePick === order.size && cafeSession.sugars === order.sugars) {
      cafeSession.stage = "pay";
      cafeSession.question = cafeChangeQuestion(order);
      cafeSession.wrong = 0;
      blip("correct");
    } else {
      cafeSession.note = "Check the size and the " + order.sugars + " sugars.";
      blip("wrong");
    }
    paint();
    return;
  }
  if (act === "cafe-pay") {
    const question = cafeSession.question;
    if (!question) return;
    const choice = question.choices[Number(btn.dataset.index)];
    if (choice !== question.answer) {
      cafeSession.wrong += 1;
      blip("wrong");
      paint();
      return;
    }
    const res = sellCup(state, order.price);
    cafeSession.stage = "done";
    cafeSession.earn = res.ok ? res.earn : 0;
    if (res.ok) blip("coin");
    save();
    paint();
  }
}

function onPlayAct(act, btn) {
  if (!playSession || playSession.solved || !state) return;
  if (act === "bubble") {
    const index = Number(btn.dataset.index);
    if (playSession.popped[index]) return;
    playSession.popped[index] = true;
    const count = playSession.popped.filter(Boolean).length;
    if (count >= playSession.goal) finishPlay("You popped " + playSession.goal + " bubbles.");
    else blip("correct");
    paint();
    return;
  }
  if (act === "memory") {
    const index = Number(btn.dataset.index);
    const card = playSession.cards[index];
    if (!card || playSession.matched.includes(card.animalId) || playSession.up.includes(index)) return;
    if (playSession.up.length === 2) playSession.up = [];
    playSession.up.push(index);
    if (playSession.up.length === 2) {
      const left = playSession.cards[playSession.up[0]];
      const right = playSession.cards[playSession.up[1]];
      if (left.animalId === right.animalId) {
        playSession.matched.push(left.animalId);
        playSession.up = [];
        if (playSession.matched.length >= 3) finishPlay("You found every pair.");
        else {
          playSession.note = "A pair. Find the next one.";
          blip("correct");
        }
      } else {
        playSession.note = "Not a pair yet. Tap another card to turn them back.";
        blip("wrong");
      }
    } else {
      playSession.note = "Find the matching animal.";
      blip("correct");
    }
    paint();
    return;
  }
  if (act === "simon-hide") {
    playSession.phase = "copy";
    playSession.step = 0;
    playSession.note = "Tap the colours in the same order.";
    paint();
    return;
  }
  if (act === "simon") {
    if (playSession.phase !== "copy") return;
    const index = Number(btn.dataset.index);
    if (index !== playSession.sequence[playSession.step]) {
      playSession.phase = "show";
      playSession.step = 0;
      playSession.note = "Let us see them again.";
      blip("wrong");
      paint();
      return;
    }
    playSession.step += 1;
    if (playSession.step >= playSession.sequence.length) finishPlay("You copied the colours.");
    else {
      playSession.note = "Yes. Keep going.";
      blip("correct");
    }
    paint();
    return;
  }
  if (act === "peek-hide") {
    playSession.phase = "find";
    playSession.note = "Tap the face you just saw.";
    paint();
    return;
  }
  if (act === "peek-pick") {
    if (btn.dataset.mood === playSession.target) finishPlay("You found the face.");
    else {
      playSession.phase = "peek";
      playSession.note = "Have another peek.";
      blip("wrong");
    }
    paint();
  }
}

function onBack() {
  if (sheet) {
    if (sheet.type === "paid") {
      finishPaid();
      return;
    }
    if (sheet.type === "bridge" || sheet.type === "pay") {
      if (sheet.type === "pay" && state && state.activePayment) payDismissedFor = state.activePayment.patient.id;
      else payDismissedFor = null;
      sheet = null;
      if (screen === "floor") setNote("The friend is waiting at the front desk.");
      paint();
      return;
    }
    sheet = null;
    paint();
    return;
  }
  if (screen === "stickers") {
    screen = backTo;
    paint();
    return;
  }
  if (screen === "shop") {
    screen = state && state.phase === "shop" ? "summary" : "floor";
    paint();
    return;
  }
  if (screen === "cafe" || screen === "play") {
    screen = "floor";
    paint();
    return;
  }
  screen = "title";
  save();
  paint();
}

function onClick(event) {
  const btn = event.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === "play") {
    state = createHospital(Date.now(), (Date.now() >>> 0) || 1);
    screen = "floor";
    sheet = null;
    cafeSession = null;
    playSession = null;
    walkAsked = false;
    selectedId = null;
    flash = "";
    setNote(IDLE);
    blip("door");
    save();
    paint();
    return;
  }
  if (act === "continue") {
    sheet = null;
    screen = state.phase === "shop" ? "shop" : state.phase === "summary" ? "summary" : "floor";
    if (state.phase === "play") {
      releaseReady(state, Date.now());
      if (maybeSummarize(state)) screen = "summary";
    }
    blip("door");
    save();
    paint();
    return;
  }
  if (act === "new") {
    sheet = { type: "confirm-new" };
    paint();
    return;
  }
  if (act === "cancel-new" || act === "cancel-dismiss") {
    sheet = null;
    paint();
    return;
  }
  if (act === "confirm-new") {
    try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
    state = createHospital(Date.now(), (Date.now() >>> 0) || 1);
    screen = "floor";
    sheet = null;
    cafeSession = null;
    playSession = null;
    walkAsked = false;
    selectedId = null;
    flash = "";
    setNote(IDLE);
    blip("door");
    save();
    paint();
    return;
  }
  if (act === "stickers") {
    backTo = screen;
    screen = "stickers";
    sheet = null;
    paint();
    return;
  }
  if (act === "sticker") {
    const animal = animalById(btn.dataset.id);
    const owned = state && state.stickers.includes(animal.id);
    stickerNote = owned ? animal.name + " has been helped." : "Not yet. Keep helping friends.";
    paint();
    return;
  }
  if (act === "to-shop") {
    if (state.phase === "summary") enterShop(state, Date.now());
    if (state.phase === "shop") {
      screen = "shop";
      flash = "";
      blip("correct");
      save();
      paint();
    }
    return;
  }
  if (act === "start-day") {
    startNextDay(state, Date.now());
    screen = "floor";
    sheet = null;
    cafeSession = null;
    playSession = null;
    walkAsked = false;
    selectedId = null;
    flash = "";
    setNote(IDLE);
    blip("door");
    save();
    paint();
    return;
  }
  if (act === "buy") {
    const item = offers(state).find((offer) => offer.id === btn.dataset.id);
    const res = buyItem(state, btn.dataset.id);
    if (res.ok) {
      flash = (item ? item.name : "That") + " is ready.";
      blip("coin");
    } else if (res.reason === "short") {
      flash = "You need " + res.need + " more coins.";
      blip("wrong");
    } else {
      flash = "That is already in the hospital.";
    }
    save();
    paint();
    return;
  }
  if (act === "ask-dismiss") {
    sheet = { type: "confirm-dismiss" };
    paint();
    return;
  }
  if (act === "confirm-dismiss") {
    dismissHelper(state);
    sheet = null;
    flash = "Nurse Dot waves goodbye.";
    blip("door");
    save();
    paint();
    return;
  }
  if (act === "patient") {
    selectedId = selectedId === btn.dataset.id ? null : btn.dataset.id;
    if (selectedId) {
      const patient = state.waiting.find((item) => item.id === selectedId);
      const problem = patient ? problemById(patient.problemId) : null;
      setNote(problem ? patient.name + " says: " + problem.text : "Tap a room for this friend.");
    } else setNote(IDLE);
    paint();
    return;
  }
  if (act === "locked-room") {
    setNote("Opens with the Shop.");
    paint();
    return;
  }
  if (act === "room") {
    const roomId = btn.dataset.room;
    if (selectedId) {
      const preview = previewRoute(state, selectedId, roomId);
      if (!preview.ok) {
        setNote(preview.line || "Try another room.");
        blip("wrong");
        paint();
        return;
      }
      const patient = state.waiting.find((item) => item.id === selectedId);
      if (shouldWalkMaze(state.routed || 0, walkAsked)) {
        walkAsked = false;
        openMaze(patient, roomId);
        paint();
        return;
      }
      const sent = sendPatient(state, patient.id, roomId, Date.now());
      if (!sent.ok) {
        setNote(sent.line || "Try that room again.");
        blip("wrong");
        paint();
        return;
      }
      selectedId = null;
      const room = roomById(roomId);
      setNote(sent.patient.name + " is in the " + (room ? room.name : "room") + ".");
      blip("door");
      openMini(sent.patient);
      save();
      paint();
      return;
    }
    const model = state.rooms[roomId];
    const bed = model.beds.find((item) => !item.miniDone) || null;
    if (bed) {
      openMini(bed);
      paint();
      return;
    }
    setNote(model.beds.length ? "This visit is going well." : "Tap a friend in the waiting room first.");
    paint();
    return;
  }
  if (act === "walk") {
    walkAsked = !walkAsked;
    setNote(walkAsked ? "The next right room will be a walk." : IDLE);
    paint();
    return;
  }
  if (act === "tab-floor") {
    sheet = null;
    if (!state) screen = "title";
    else if (state.phase === "summary") screen = "summary";
    else if (state.phase === "shop") screen = "shop";
    else screen = "floor";
    paint();
    return;
  }
  if (act === "tab-cafe") {
    sheet = null;
    screen = "cafe";
    paint();
    return;
  }
  if (act === "tab-play") {
    sheet = null;
    screen = "play";
    paint();
    return;
  }
  if (act === "tab-shop") {
    sheet = null;
    if (state && state.phase === "summary" && state.summary && !state.summary.settled) enterShop(state, Date.now());
    screen = "shop";
    flash = "";
    save();
    paint();
    return;
  }
  if (act === "tab-stickers") {
    if (screen !== "stickers") backTo = screen;
    sheet = null;
    screen = "stickers";
    paint();
    return;
  }
  if (act === "buy-cafe" || act === "buy-play") {
    const which = act === "buy-cafe" ? "cafe" : "playroom";
    const res = buyArea(state, which);
    if (!res.ok) {
      blip("wrong");
    } else blip("coin");
    save();
    paint();
    return;
  }
  if (act === "another-cup") {
    cafeSession = null;
    paint();
    return;
  }
  if (act === "play-again") {
    playSession = null;
    paint();
    return;
  }
  if (act === "cup-letter" || act === "cup-back" || act === "cup-size" || act === "sugar-add" || act === "sugar-sub" || act === "order-ready" || act === "cafe-pay") {
    onCafeAct(act, btn);
    return;
  }
  if (act === "bubble" || act === "memory" || act === "simon" || act === "simon-hide" || act === "peek-hide" || act === "peek-pick") {
    onPlayAct(act, btn);
    return;
  }
  if (act === "desk" || act === "open-pay") {
    if (state.activePayment) {
      payDismissedFor = null;
      sheet = { type: "pay", wrong: 0 };
      paint();
    } else {
      setNote("Friends pay here when their visit is finished.");
      sheet = null;
      paint();
    }
    return;
  }
  if (act === "pay-choice") {
    if (!state.activePayment) return;
    const question = state.activePayment.question;
    const choice = question.choices[Number(btn.dataset.index)];
    const res = submitPayment(state, choice);
    if (!res.ok) {
      sheet.wrong = (sheet.wrong || 0) + 1;
      blip("wrong");
      paint();
      return;
    }
    const summary = maybeSummarize(state);
    sheet = {
      type: "paid",
      earn: res.earn,
      kind: res.kind,
      answer: res.answer,
      price: res.price,
      priceName: res.priceName,
      stickerNew: res.stickerNew,
      animalId: res.animalId,
      name: res.name,
      summary: !!summary,
    };
    payDismissedFor = null;
    blip("coin");
    if (res.stickerNew) blip("correct");
    save();
    paint();
    return;
  }
  if (act === "next-pay") {
    finishPaid();
    return;
  }
  if (act === "mini-done") {
    if (sheet && sheet.patientId) markMini(state, sheet.patientId);
    sheet = null;
    setNote("Lovely work. The visit will finish in a moment.");
    blip("correct");
    save();
    paint();
    return;
  }
  if (!sheet) return;
  if (act === "bone-piece") {
    sheet.selected = sheet.selected === btn.dataset.part ? null : btn.dataset.part;
    paint();
    return;
  }
  if (act === "bone-slot") {
    if (!sheet.selected) {
      sheet.note = "Tap a bone first.";
      paint();
      return;
    }
    if (sheet.selected !== btn.dataset.part) {
      sheet.note = "That bone belongs in another gap.";
      blip("wrong");
      paint();
      return;
    }
    sheet.placed[sheet.selected] = true;
    sheet.tray = sheet.tray.filter((part) => part !== sheet.selected);
    sheet.selected = null;
    const done = sheet.placed.top && sheet.placed.mid && sheet.placed.end;
    sheet.done = done;
    sheet.note = done ? "The bone is back together." : "That piece fits.";
    blip("correct");
    paint();
    return;
  }
  if (act === "maze-cell") {
    if (!sheet || sheet.type !== "maze") return;
    tryMazeStep(Number(btn.dataset.x), Number(btn.dataset.y));
    return;
  }
  if (act === "maze-arrow") {
    if (!sheet || sheet.type !== "maze") return;
    const step = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[btn.dataset.dir];
    if (!step) return;
    tryMazeStep(sheet.x + step[0], sheet.y + step[1]);
    return;
  }
  if (act === "maze-go") {
    if (sheet.type !== "maze") return;
    const res = sendPatient(state, sheet.friendId, sheet.roomId, Date.now());
    if (!res.ok) {
      setNote(res.line || "Try that room again.");
      sheet = null;
      blip("wrong");
      save();
      paint();
      return;
    }
    selectedId = null;
    const room = roomById(sheet.roomId);
    setNote(res.patient.name + " is in the " + (room ? room.name : "room") + ".");
    blip("door");
    openMini(res.patient);
    save();
    paint();
    return;
  }
  if (act === "cup-letter" || act === "bubble" || act === "toy" || act === "another-cup") {
    return;
  }
  if (act === "close-sheet") {
    sheet = null;
    paint();
    return;
  }
  if (act === "quiz-choice") {
    const question = quizById(sheet.quizId);
    if (!question) return;
    const choice = question.choices[Number(btn.dataset.index)];
    if (choice === question.answer) {
      sheet.solved = true;
      blip("correct");
    } else {
      sheet.note = question.hint;
      sheet.wiggle = (sheet.wiggle || 0) + 1;
      blip("wrong");
    }
    paint();
    return;
  }
  if (act === "teeth-choice") {
    const choice = sheet.choices[Number(btn.dataset.index)];
    if (choice === sheet.clean) {
      sheet.solved = true;
      sheet.note = "Yes. " + sheet.clean + " teeth are clean.";
      blip("correct");
    } else {
      sheet.note = "Count the shiny teeth with no spot.";
      sheet.wiggle = (sheet.wiggle || 0) + 1;
      blip("wrong");
    }
    paint();
    return;
  }
  if (act === "snack") {
    const snack = SNACKS.find((item) => item.id === btn.dataset.id);
    if (!snack.sugary) {
      sheet.note = "That one is a healthy snack.";
      sheet.wiggle = (sheet.wiggle || 0) + 1;
      blip("wrong");
    } else if (!sheet.found.includes(snack.id)) {
      sheet.found.push(snack.id);
      blip("correct");
      if (sheet.found.length >= 3) {
        sheet.solved = true;
        sheet.note = "You found all the sugary snacks.";
      } else sheet.note = sheet.found.length + " sugary snacks found.";
    }
    paint();
    return;
  }
  if (act === "letter-choice") {
    if (Number(btn.dataset.index) === sheet.big) {
      sheet.solved = true;
      sheet.note = "Yes. The big letter is " + sheet.row2[sheet.big] + ".";
      blip("correct");
    } else {
      sheet.note = "Look for the letter that is taller than the others in row 2.";
      sheet.wiggle = (sheet.wiggle || 0) + 1;
      blip("wrong");
    }
    paint();
    return;
  }
  if (act === "shape-choice") {
    if (btn.dataset.shape === sheet.target) {
      sheet.solved = true;
      sheet.note = "Yes. That shape matches.";
      blip("correct");
    } else {
      sheet.note = "Look at the big shape again.";
      sheet.wiggle = (sheet.wiggle || 0) + 1;
      blip("wrong");
    }
    paint();
    return;
  }
  if (act === "spot") {
    if (Number(btn.dataset.spot) === sheet.cut) {
      sheet.step = 2;
      sheet.note = "Now pick the plaster that fits.";
      blip("correct");
    } else {
      sheet.note = "That skin is fine. Look for the pink line.";
      sheet.wiggle = (sheet.wiggle || 0) + 1;
      blip("wrong");
    }
    paint();
    return;
  }
  if (act === "plaster") {
    const picked = Number(btn.dataset.size);
    if (picked === sheet.size) {
      sheet.solved = true;
      sheet.note = "The plaster fits. The cut is covered.";
      blip("correct");
    } else {
      sheet.note = picked < sheet.size ? "That plaster is too small." : "That plaster is too big.";
      sheet.wiggle = (sheet.wiggle || 0) + 1;
      blip("wrong");
    }
    paint();
  }
}

function frame() {
  if (state && state.phase === "play" && screen !== "title" && !document.hidden) {
    const now = Date.now();
    const arrived = arriveIfDue(state, now);
    const released = releaseReady(state, now);
    const onFloor = screen === "floor";
    if (arrived) {
      justArrived = arrived.id;
      if (onFloor && state.waiting.length >= 5) setNote(FULL_WAIT);
      blip("door");
    } else if (onFloor && note === FULL_WAIT && state.waiting.length < 5) {
      setNote(IDLE);
    }
    const holdSheet = sheet && (sheet.type === "pay" || sheet.type === "paid" || sheet.type === "bridge" || sheet.type === "maze");
    if (onFloor && released.length && sheet && !holdSheet && released.some((bed) => bed.id === sheet.patientId)) {
      sheet = { type: "bridge", text: "All better. You were a big help." };
      blip("correct");
    }
    if (arrived || released.length) {
      save();
      paint();
    } else if (onFloor) {
      updateRings(now);
    }
  }
  requestAnimationFrame(frame);
}

function boot() {
  try {
    enabled = localStorage.getItem("plh_sound_v1") !== "0";
  } catch (err) {
    enabled = true;
  }
  attachWake();
  updateSoundBtn();
  state = readSave();
  $("sound-btn").addEventListener("click", () => {
    enabled = !enabled;
    if (!enabled) stopVoice();
    if (master) master.gain.value = enabled ? 0.22 : 0;
    try { localStorage.setItem("plh_sound_v1", enabled ? "1" : "0"); } catch (err) { /* ignore */ }
    updateSoundBtn();
    if (enabled) blip("correct");
  });
  document.addEventListener("click", handleTap);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopVoice();
      save();
    }
  });
  paint();
  requestAnimationFrame(frame);
}

boot();
