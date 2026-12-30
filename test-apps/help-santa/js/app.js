/* Help Santa. Hash screens, five jobs, saved progress, voice and sound. */

import { mulberry32 } from "./gen/rng.js?v=6f5f9861b-20261230231158";
import { generate as genAdd, signature as sigAdd } from "./gen/add.js?v=6f5f9861b-20261230231158";
import { generate as genBaubles, signature as sigBaubles } from "./gen/baubles.js?v=6f5f9861b-20261230231158";
import { generate as genSpell, signature as sigSpell } from "./gen/spell.js?v=6f5f9861b-20261230231158";
import { generate as genLights, signature as sigLights } from "./gen/lights.js?v=6f5f9861b-20261230231158";
import { generate as genLogic, signature as sigLogic } from "./gen/logic.js?v=6f5f9861b-20261230231158";
import { generate as genSacks, signature as sigSacks } from "./gen/sacks.js?v=6f5f9861b-20261230231158";
import { generate as genWorld, signature as sigWorld } from "./gen/world.js?v=6f5f9861b-20261230231158";
import { generate as genRoute, signature as sigRoute } from "./gen/route.js?v=6f5f9861b-20261230231158";
import { generate as genBox, signature as sigBox } from "./gen/box.js?v=6f5f9861b-20261230231158";
import { generate as genSlide, signature as sigSlide } from "./gen/slide.js?v=6f5f9861b-20261230231158";
import { nextState, clampLevel } from "./adapt.js?v=6f5f9861b-20261230231158";
import { JOB_IDS, OPEN_JOBS, load, save, applyBand, clearSaved } from "./progress.js?v=6f5f9861b-20261230231158";
import { play, playChain, stop, numberKey, warm } from "./voice.js?v=6f5f9861b-20261230231158";
import { install, pop, bonk, chime, sparkle, bells, whoosh } from "./sound.js?v=6f5f9861b-20261230231158";
import { renderVillage, cancelHold, PLACES } from "./village.js?v=6f5f9861b-20261230231158";
import { mount } from "./round-ui.js?v=6f5f9861b-20261230231158";
import { el } from "./dom.js?v=6f5f9861b-20261230231158";
import { speaker, helperFigure } from "./icons.js?v=6f5f9861b-20261230231158";
import { PRAISE, TRY, INTRO, HINT, ANSWER_SHOWN, TITLES, FINALE_GO, PUZZLES, asSentence } from "./copy.js?v=6f5f9861b-20261230231158";
import { renderFinale as paintFinale, cancelFinale } from "./finale.js?v=6f5f9861b-20261230231158";
import { install as installAir, setMode as setAir } from "./ambient.js?v=6f5f9861b-20261230231158";
import { install as installMusic, setPlace as setMusicPlace, button as musicButton } from "./music.js?v=6f5f9861b-20261230231158";
import { create as createAdd } from "./jobs/add.js?v=6f5f9861b-20261230231158";
import { create as createBaubles } from "./jobs/baubles.js?v=6f5f9861b-20261230231158";
import { create as createSpell } from "./jobs/spell.js?v=6f5f9861b-20261230231158";
import { create as createLights } from "./jobs/lights.js?v=6f5f9861b-20261230231158";
import { create as createLogic } from "./jobs/logic.js?v=6f5f9861b-20261230231158";
import { create as createSacks } from "./jobs/sacks.js?v=6f5f9861b-20261230231158";
import { create as createWorld } from "./jobs/world.js?v=6f5f9861b-20261230231158";
import { create as createRoute } from "./jobs/route.js?v=6f5f9861b-20261230231158";
import { create as createBox } from "./jobs/box.js?v=6f5f9861b-20261230231158";
import { create as createSlide } from "./jobs/slide.js?v=6f5f9861b-20261230231158";


const GENS = {
  add: { generate: genAdd, signature: sigAdd, create: createAdd },
  baubles: { generate: genBaubles, signature: sigBaubles, create: createBaubles },
  spell: { generate: genSpell, signature: sigSpell, create: createSpell },
  lights: { generate: genLights, signature: sigLights, create: createLights },
  logic: { generate: genLogic, signature: sigLogic, create: createLogic },
  sacks: { generate: genSacks, signature: sigSacks, create: createSacks },
  world: { generate: genWorld, signature: sigWorld, create: createWorld },
  route: { generate: genRoute, signature: sigRoute, create: createRoute },
  box: { generate: genBox, signature: sigBox, create: createBox },
  slide: { generate: genSlide, signature: sigSlide, create: createSlide },
};

const random = mulberry32((Date.now() ^ 0x9e3779b9) >>> 0);

let saved = load();
let session = null;
let idleTimer = 0;
let greeted = false;
let justFinished = "";

const hooks = {
  poke: function () { armIdle(); },
  miss: function () { onMiss(); },
  success: function () { onSuccess(); },
  placed: function () { onPlaced(); },
  solved: function (count) { onSolved(count); },
  /* A clue card read on its own when tapped. */
  say: function (text) { armIdle(); playChain([{ say: text }]); },
  /* A whole recorded line, such as the Whose Present rule. */
  line: function (key) { armIdle(); play(key); },
};

function picture(src, className) {
  const img = el("img", { src: src, alt: "", class: className });
  img.addEventListener("error", function () {
    img.replaceWith(el("span", { class: className + " missing", "aria-hidden": "true" }));
  });
  return img;
}

function parseHash() {
  const raw = String(location.hash || "").replace(/^#/, "");
  if (raw === "village" || raw === "band" || raw === "finale") return { name: raw, id: "" };
  if (raw.indexOf("job/") === 0) return { name: "job", id: raw.slice(4) };
  return { name: "", id: "" };
}

function go(hash) {
  const next = String(hash || "").charAt(0) === "#" ? String(hash) : "#" + hash;
  if (location.hash === next) show();
  else location.hash = next;
}

function paint(name) {
  ["band", "village", "job", "finale"].forEach(function (id) {
    document.getElementById("screen-" + id).hidden = id !== name;
  });
  document.getElementById("leave-app").hidden = !(name === "band" || name === "village");
  document.body.classList.toggle("is-job", name === "job");
  setAir(name === "job" ? "job" : "scene");
  /* Each job has its own painted room behind it (owner, 2026-12-18: "pls make good bg for each"). */
  const bg = document.querySelector(".job-bg");
  const route = parseHash();
  if (bg) {
    const known = name === "job" && OPEN_JOBS.indexOf(route.id) >= 0;
    bg.classList.toggle("has-scene", known);
    bg.style.backgroundImage = known ? "url(assets/art/bg-" + route.id + ".webp)" : "";
    document.body.dataset.job = known ? route.id : "";
  }
  setMusicPlace(name === "job" ? "job" : "scene");
}

function clearSession() {
  clearTimeout(idleTimer);
  if (session && session.view) session.view.destroy();
  session = null;
}

function bandCard(band, label, src, kind) {
  const button = el("button", { type: "button", class: "band-card tap" });
  const wrap = el("span", { class: "band-art" });
  const img = el("img", { src: src, alt: "" });
  img.addEventListener("error", function () {
    img.replaceWith(helperFigure(kind));
  });
  wrap.append(img);
  button.append(wrap, el("span", { class: "band-label", text: label }));
  button.addEventListener("click", function () {
    saved = save(applyBand(saved, band));
    pop();
    go("village");
  });
  return button;
}

function renderBand() {
  const root = document.getElementById("screen-band");
  root.replaceChildren();
  const head = el("div", { class: "band-head" });
  head.append(el("h1", { class: "village-title", text: "Help Santa" }));
  const speak = el("button", { type: "button", class: "tap icon-btn", "aria-label": "Hear it again" }, [speaker()]);
  speak.addEventListener("click", function () { playChain(["band.ask", "band.choices"]); });
  head.append(musicButton(), speak);
  const ask = el("p", { class: "band-ask", text: "How old is the helper today?" });
  const row = el("div", { class: "band-row" });
  row.append(bandCard("5-6", "Ages 5-6", "assets/art/band-younger.webp", "young"));
  row.append(bandCard("7-9", "Ages 7-9", "assets/art/band-older.webp", "older"));
  root.append(head, ask, row);
  playChain(["band.ask", "band.choices"]);
}

function showVillage() {
  cancelHold();
  const done = {};
  JOB_IDS.forEach(function (id) { done[id] = !!(saved.jobs[id] && saved.jobs[id].done); });
  renderVillage(document.getElementById("screen-village"), {
    done: done,
    today: saved.today,
    band: saved.band,
    allDone: JOB_IDS.every(function (id) { return done[id]; }),
    justDone: justFinished,
  }, {
    musicButton: musicButton,
    onPlace: function (id) {
      pop();
      go("job/" + id);
    },
    onSoon: function (id) { playChain([{ say: asSentence(placeName(id)) }, "job.soon"]); },
    onVanilla: function () { play("village.hello"); },
    onBand: function () { go("band"); },
    onReset: function () {
      saved = clearSaved();
      greeted = false;
      whoosh();
      go("band");
    },
    onFinale: function () { go("finale"); },
  });
  justFinished = "";
  if (!greeted) {
    greeted = true;
    const keys = ["village.hello"];
    if (saved.today) keys.push("village.today");
    if (JOB_IDS.every(function (id) { return done[id]; })) keys.push({ say: FINALE_GO });
    playChain(keys);
  }
}

function renderFinale() {
  const root = document.getElementById("screen-finale");
  const allDone = JOB_IDS.every(function (id) { return saved.jobs[id] && saved.jobs[id].done; });
  if (!allDone) {
    root.replaceChildren();
    root.append(picture("assets/art/santa-wave.webp", "finale-art"));
    root.append(el("p", { class: "finale-copy", text: "The sleigh flies when every present is on." }));
    const back = el("button", { type: "button", class: "tap primary", text: "Back to the village" });
    back.addEventListener("click", function () { go("village"); });
    root.append(back);
    play("finale.soon");
    return;
  }
  paintFinale(root, {
    onBack: function () { go("village"); },
    onSeen: function () {
      saved.finaleSeen = true;
      saved = save(saved);
    },
  });
}

function show() {
  const route = parseHash();
  if (!saved.band && route.name !== "band") {
    go("band");
    return;
  }
  cancelFinale();
  if (route.name === "job") {
    if (OPEN_JOBS.indexOf(route.id) < 0) {
      go("village");
      return;
    }
    paint("job");
    if (!session || session.id !== route.id) {
      stop();
      startJob(route.id);
    }
    return;
  }
  stop();
  clearSession();
  document.body.classList.toggle("is-finale", route.name === "finale");
  if (route.name === "band") {
    paint("band");
    renderBand();
    return;
  }
  if (route.name === "finale") {
    paint("finale");
    renderFinale();
    return;
  }
  if (route.name === "village") {
    paint("village");
    showVillage();
    return;
  }
  go(saved.band ? "village" : "band");
}

function makeRound(id, level) {
  const gen = GENS[id];
  let round = gen.generate(level, random);
  let sig = gen.signature(round);
  for (let i = 0; i < 6 && sig === session.lastSig; i++) {
    round = gen.generate(level, random);
    sig = gen.signature(round);
  }
  session.lastSig = sig;
  return round;
}

function armIdle() {
  clearTimeout(idleTimer);
  if (!session || session.phase !== "play") return;
  idleTimer = setTimeout(function () {
    if (!session || session.phase !== "play") return;
    showHint(false);
  }, 12000);
}

function placeName(id) {
  const place = PLACES.find(function (p) { return p.id === id; });
  return place ? place.name : "";
}

/* What is written on the board this round, read out (owner: "I want all read out."). */
function roundSpeech() {
  const r = session.round;
  if (session.id === "add") return [{ say: r.prompt }];
  if (session.id === "logic") return r.clues.map(function (clue) { return { say: clue.text }; });
  if (session.id === "spell") return [r.voice];
  if (Array.isArray(r.speech)) return r.speech.map(function (text) { return { say: text }; });
  return [];
}

function speakRound(fromButton) {
  if (!session || !session.round) return;
  const intro = INTRO[session.id];
  const question = roundSpeech();
  if (fromButton) {
    playChain(question.length ? question : [intro]);
    armIdle();
    return;
  }
  let items;
  if (session.index === 0) {
    items = [{ say: asSentence(placeName(session.id)) }, { say: asSentence(TITLES[session.id]) }, intro].concat(question);
  } else if (saved.band === "5-6" || !question.length) {
    items = [intro].concat(question);
  } else items = question;
  playChain(items);
  if (session.round.hintText) warm([{ say: session.round.hintText }]);
}

function showHint(fromButton) {
  if (!session || session.phase !== "play" || session.closing) return;
  if (!fromButton && (session.hinted || session.hintCount > 0)) return;
  const count = session.view.hint();
  if (!session || session.phase !== "play" || session.closing) return;
  session.chrome.setHint(session.round.hintText || "");
  if (PUZZLES.indexOf(session.id) >= 0 && typeof count === "number") session.hintCount = count;
  else session.hinted = true;
  playChain([hintSpeech()]);
}

function hintSpeech() {
  const text = session.round && session.round.hintText;
  return text ? { say: text } : HINT[session.id];
}

function onMiss() {
  if (!session || session.phase !== "play" || session.closing) return;
  bonk();
  session.misses += 1;
  if (session.misses === 1) {
    const count = session.view.hint();
    session.chrome.setHint(session.round.hintText || "");
    if (PUZZLES.indexOf(session.id) >= 0 && typeof count === "number") session.hintCount = count;
    else session.hinted = true;
    session.view.wobble();
    const line = TRY[Math.floor(random() * TRY.length)];
    playChain([line[0], hintSpeech()]);
    armIdle();
    return;
  }
  clearTimeout(idleTimer);
  session.phase = "reveal";
  session.view.reveal();
  const keys = ["answer.shown"];
  if (typeof session.round.answer === "number") {
    const key = numberKey(session.round.answer);
    if (key) keys.push(key);
  }
  playChain(keys);
  session.chrome.setHint(ANSWER_SHOWN);
}

function onSuccess() {
  if (!session || session.phase !== "play" || session.closing) return;
  const attempt = session.misses === 0 ? 1 : 2;
  finishRound({ try: attempt, correct: true });
}

function onPlaced() {
  if (!session || session.phase !== "reveal" || session.closing) return;
  finishRound({ try: 2, correct: false });
}

function onSolved(count) {
  if (!session || session.phase !== "play" || session.closing) return;
  const hints = typeof count === "number" ? count : session.hintCount;
  if (hints >= 2) finishRound({ try: 2, correct: false });
  else if (hints === 1) finishRound({ try: 2, correct: true });
  else finishRound({ try: 1, correct: true });
}

function finishRound(outcome) {
  if (!session || session.closing) return;
  session.closing = true;
  session.phase = "done";
  clearTimeout(idleTimer);
  const id = session.id;
  const next = nextState({ level: saved.jobs[id].level, streak: saved.jobs[id].streak }, outcome);
  saved.jobs[id].level = next.level;
  saved.jobs[id].streak = next.streak;
  saved.jobs[id].started = true;
  saved = save(saved);
  session.chrome.setLevel(saved.jobs[id].level);
  session.index += 1;
  session.chrome.setDots(session.index);
  if (session.index >= 5) {
    saved.jobs[id].done = true;
    saved.jobs[id].plays += 1;
    justFinished = id;
    saved = save(saved);
    chime();
    sparkle();
    bells();
    playChain(["job.done", "reward.choices"]);
    session.chrome.showReward({
      onAgain: replay,
      onHome: leaveJob,
    });
    return;
  }
  let message = "";
  if (outcome.correct) {
    chime();
    const praise = PRAISE[Math.floor(random() * PRAISE.length)];
    play(praise[0]);
    message = praise[1];
  } else {
    /* The child has just put the shown answer in place: say so, not the same sentence again. */
    pop();
    const done = PRAISE.find(function (line) { return line[0] === "praise.6"; });
    play(done[0]);
    message = done[1];
  }
  session.chrome.showBetween(message, beginRound);
}

function beginRound() {
  if (!session) return;
  clearTimeout(idleTimer);
  session.phase = "play";
  session.closing = false;
  session.misses = 0;
  session.hinted = false;
  session.hintCount = 0;
  session.round = makeRound(session.id, saved.jobs[session.id].level);
  session.chrome.setTitle(TITLES[session.id]);
  session.chrome.setLevel(saved.jobs[session.id].level);
  session.chrome.setDots(session.index);
  session.chrome.setHint("");
  session.chrome.hideBetween();
  session.chrome.hideReward();
  if (session.view) session.view.destroy();
  session.view = GENS[session.id].create(session.chrome.board, hooks);
  session.view.show(session.round);
  speakRound(false);
  armIdle();
}

function replay() {
  if (!session) return;
  session.index = 0;
  session.lastSig = "";
  session.closing = false;
  beginRound();
}

function startJob(id) {
  clearTimeout(idleTimer);
  if (session && session.view) session.view.destroy();
  session = {
    id: id,
    index: 0,
    misses: 0,
    phase: "play",
    hintCount: 0,
    hinted: false,
    lastSig: "",
    round: null,
    view: null,
    chrome: null,
    closing: false,
  };
  session.chrome = mount(document.getElementById("screen-job"), {
    onHome: leaveJob,
    onSpeak: function () { speakRound(true); },
    onHint: function () { showHint(true); },
  });
  beginRound();
}

function leaveJob() {
  stop();
  clearSession();
  go("village");
}

function state() {
  return JSON.parse(JSON.stringify(saved));
}

function round() {
  if (!session || !session.round) return null;
  return JSON.parse(JSON.stringify(session.round));
}

function answer(value) {
  if (!session || !session.view) return;
  if (session.phase !== "play" && session.phase !== "reveal") return;
  session.view.answer(value);
}

function setLevel(job, n) {
  if (!saved.jobs || !saved.jobs[job]) return;
  saved.jobs[job].level = clampLevel(n);
  saved = save(saved);
  if (session && session.id === job && session.chrome) {
    session.chrome.setLevel(saved.jobs[job].level);
  }
}

install();
installAir();
installMusic();
window.helpSanta = { state: state, go: go, round: round, answer: answer, setLevel: setLevel };
window.addEventListener("hashchange", show);
if (!location.hash) location.hash = saved.band ? "#village" : "#band";
else show();
