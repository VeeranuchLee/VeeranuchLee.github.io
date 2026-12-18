/* Soft background music, synthesised at runtime. No audio file ships.

   Owner, 2026-12-18: "we also need music (can use music from music book)". This reuses the
   Music Book's own synthesis (music-book/app/audio-engine.js playNote, and the Music Box
   and Glockenspiel timbres from music-book/data/instruments.js) and two of its carols
   (music-book/data/catalogue.js: Silent Night and O Tannenbaum, both public domain).
   AUDIO-DIRECTION.md decision 6: it is synthesis, so it ships no file and costs no credits.
   The owner exception to decision 10a (games get no bed) is recorded there.

   It starts only after a tap (iOS), plays quietly, dips well under Alice's voice, is
   quieter still inside a job, and has one remembered off switch. */

import { ready } from "./sound.js?v=7ffc1150b-20261218175958";

const KEY = "help-santa:music";

const TIMBRES = {
  musicBox: {
    gain: 0.3,
    oscillators: [
      { type: "sine", ratio: 1, gain: 1.0 },
      { type: "sine", ratio: 3.0, gain: 0.34 },
      { type: "sine", ratio: 5.4, gain: 0.17 },
      { type: "sine", ratio: 7.1, gain: 0.08 },
    ],
    decay: 1.9,
    highpass: 260,
  },
  glockenspiel: {
    gain: 0.33,
    oscillators: [
      { type: "sine", ratio: 1, gain: 1.0 },
      { type: "sine", ratio: 4.2, gain: 0.42 },
      { type: "sine", ratio: 9.6, gain: 0.14 },
    ],
    decay: 1.4,
    highpass: 400,
  },
};

/* Note lists copied from music-book/data/catalogue.js ("full" verses). */
const SILENT_NIGHT = [
  ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
  ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
  ["D5", 2], ["D5", 1], ["B4", 3],
  ["C5", 2], ["C5", 1], ["G4", 3],
  ["A4", 2], ["A4", 1], ["C5", 1.5], ["B4", 0.5], ["A4", 1],
  ["G4", 1.5], ["A4", 0.5], ["G4", 1], ["E4", 3],
  ["D5", 2], ["D5", 1], ["F5", 1.5], ["D5", 0.5], ["B4", 1],
  ["C5", 3], ["E5", 3],
  ["C5", 1.5], ["G4", 0.5], ["E4", 1],
  ["G4", 1.5], ["F4", 0.5], ["D4", 1],
  ["C4", 6],
];

const O_TANNENBAUM = [
  ["C4", 1], ["F4", 2], ["F4", 1], ["F4", 2], ["G4", 1],
  ["A4", 2], ["A4", 1], ["A4", 3],
  ["G4", 1], ["A4", 1], ["Bb4", 1], ["E4", 2], ["G4", 1],
  ["F4", 3],
  ["C5", 1], ["C5", 1], ["A4", 1], ["D5", 2], ["C5", 1],
  ["C5", 1], ["Bb4", 1], ["Bb4", 3],
  ["Bb4", 1], ["Bb4", 1], ["G4", 1], ["C5", 2], ["Bb4", 1],
  ["Bb4", 1], ["A4", 1], ["A4", 3],
  ["C4", 1], ["F4", 2], ["F4", 1], ["F4", 2], ["G4", 1],
  ["A4", 2], ["A4", 1], ["A4", 3],
  ["G4", 1], ["A4", 1], ["Bb4", 1], ["E4", 2], ["G4", 1],
  ["F4", 3],
];

/* Slower than the book plays them: this is a bed, not a performance. */
const PIECES = [
  { notes: SILENT_NIGHT, tempo: 60, timbre: "musicBox", rest: 4 },
  { notes: O_TANNENBAUM, tempo: 76, timbre: "glockenspiel", rest: 5 },
];

const SEMITONE = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };

const LEVEL = { scene: 0.16, job: 0.07 };
const UNDER_VOICE = 0.3; /* share of the level kept while Alice speaks */

let enabled = true;
let started = false;
let place = "scene";
let bus = null;
let room = null;
let timer = 0;
let nextAt = 0;
let piece = 0;
let speakingUntil = 0;

function freq(name) {
  const m = /^([A-G][#b]?)(\d)$/.exec(name);
  const midi = (parseInt(m[2], 10) + 1) * 12 + SEMITONE[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function impulse(ctx, seconds, decay) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return buffer;
}

function build(ctx) {
  if (bus && bus.context === ctx) return;
  bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(ctx.destination);
  room = ctx.createConvolver();
  room.buffer = impulse(ctx, 2.0, 2.5);
  room.connect(bus);
}

/* The Music Book's playNote, cut down to struck voices. */
function note(ctx, name, at, timbre) {
  const t = TIMBRES[timbre];
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = t.highpass;
  gain.connect(filter);
  const dry = ctx.createGain();
  dry.gain.value = 0.7;
  filter.connect(dry);
  dry.connect(bus);
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  filter.connect(wet);
  wet.connect(room);
  const stopAt = at + t.decay + 0.05;
  for (const part of t.oscillators) {
    const osc = ctx.createOscillator();
    osc.type = part.type;
    osc.frequency.value = freq(name) * part.ratio;
    const pg = ctx.createGain();
    pg.gain.value = part.gain;
    osc.connect(pg);
    pg.connect(gain);
    osc.start(at);
    osc.stop(stopAt);
  }
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(t.gain, at + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + t.decay);
}

/* Schedule a couple of seconds ahead on the audio clock, a few notes at a time, so only a
   handful of oscillators exist at once (an older iPad notices hundreds). */
const AHEAD = 2.0;
let noteIndex = 0;

function schedule() {
  const ctx = bus && bus.context;
  if (!ctx || !enabled) return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.1; /* woke from a pause */
  while (nextAt < ctx.currentTime + AHEAD) {
    const p = PIECES[piece % PIECES.length];
    const spb = 60 / p.tempo;
    if (noteIndex >= p.notes.length) {
      nextAt += p.rest * spb;
      piece += 1;
      noteIndex = 0;
      continue;
    }
    const [n, d] = p.notes[noteIndex];
    note(ctx, n, nextAt, p.timbre);
    nextAt += d * spb;
    noteIndex += 1;
  }
}

function target() {
  if (!enabled) return 0;
  const ctx = bus && bus.context;
  const level = LEVEL[place] || LEVEL.scene;
  return ctx && ctx.currentTime < speakingUntil ? level * UNDER_VOICE : level;
}

function glide(seconds) {
  if (!bus) return;
  const ctx = bus.context;
  const now = ctx.currentTime;
  bus.gain.cancelScheduledValues(now);
  bus.gain.setValueAtTime(bus.gain.value, now);
  bus.gain.linearRampToValueAtTime(target(), now + seconds);
  if (ctx.currentTime < speakingUntil && enabled) {
    /* Come back up once the voice has finished. */
    bus.gain.setValueAtTime(target(), speakingUntil);
    bus.gain.linearRampToValueAtTime(LEVEL[place] || LEVEL.scene, speakingUntil + 0.8);
  }
}

function begin() {
  if (started || !enabled) return;
  const ctx = ready();
  if (!ctx) return;
  started = true;
  build(ctx);
  nextAt = ctx.currentTime + 0.4;
  tick();
  glide(2.5);
}

function tick() {
  clearInterval(timer);
  timer = 0;
  if (!started || document.hidden) return;
  schedule();
  timer = setInterval(function () {
    const now = ready();
    if (now && bus && bus.context !== now) {
      /* audio-wake.js replaced the context: new clock, so the voice deadline goes too. */
      speakingUntil = 0;
      build(now);
      nextAt = now.currentTime + 0.4;
      glide(1);
    }
    schedule();
  }, 400);
}

function stopAll() {
  started = false;
  clearInterval(timer);
  timer = 0;
  if (bus) {
    const old = bus;
    const now = old.context.currentTime;
    old.gain.cancelScheduledValues(now);
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + 0.3);
    /* Notes already scheduled ring into a silent bus; a fresh bus is made on the next start. */
    setTimeout(function () { try { old.disconnect(); } catch (err) { /* gone */ } }, 400);
    bus = null;
  }
}

function paintButtons(extra) {
  const all = Array.from(document.querySelectorAll(".music-btn"));
  if (extra) all.push(extra);
  for (const b of all) {
    b.classList.toggle("is-off", !enabled);
    b.setAttribute("aria-pressed", enabled ? "true" : "false");
    b.setAttribute("aria-label", enabled ? "Music on" : "Music off");
  }
}

/* Saved through SafeStorage only (it never throws on iPad Safari). */
function store() {
  return window.SafeStorage && window.SafeStorage.local ? window.SafeStorage.local : null;
}

function readSaved() {
  try {
    const area = store();
    return !area || area.getItem(KEY) !== "off";
  } catch (err) { return true; }
}

function writeSaved() {
  try {
    const area = store();
    if (area) area.setItem(KEY, enabled ? "on" : "off");
  } catch (err) { /* private mode */ }
}

export function install() {
  enabled = readSaved();
  /* iOS starts audio only inside a gesture: the first tap anywhere starts the music. */
  const kick = function () { begin(); };
  document.addEventListener("pointerdown", kick, { capture: true });
  document.addEventListener("keydown", kick, { capture: true });
  document.addEventListener("visibilitychange", function () {
    /* No scheduling (and no resume attempts) while hidden; pick up at "now" on return. */
    tick();
    if (!bus) return;
    const ctx = bus.context;
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(document.hidden ? 0 : target(), now + 0.3);
  });
}

/* "scene" (village, band, finale) or "job" (quieter, under the puzzle). */
export function setPlace(next) {
  place = LEVEL[next] ? next : "scene";
  glide(1.2);
}

/* voice.js calls this with the audio-clock time Alice will stop speaking. */
export function speaking(untilTime) {
  speakingUntil = untilTime;
  glide(0.25);
}

export function toggle() {
  enabled = !enabled;
  writeSaved();
  if (enabled) begin();
  else stopAll();
  paintButtons();
}

export function isOn() { return enabled; }

const NOTE_PATH = "M9 18V6l10-2v12";

export function button() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tap icon-btn music-btn";
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icon");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", NOTE_PATH);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2.2");
  path.setAttribute("stroke-linejoin", "round");
  const c1 = document.createElementNS(ns, "circle");
  c1.setAttribute("cx", "6.5"); c1.setAttribute("cy", "18"); c1.setAttribute("r", "2.6");
  c1.setAttribute("fill", "currentColor");
  const c2 = document.createElementNS(ns, "circle");
  c2.setAttribute("cx", "16.5"); c2.setAttribute("cy", "16"); c2.setAttribute("r", "2.6");
  c2.setAttribute("fill", "currentColor");
  const slash = document.createElementNS(ns, "path");
  slash.setAttribute("d", "M4 4l16 16");
  slash.setAttribute("stroke", "currentColor");
  slash.setAttribute("stroke-width", "2.4");
  slash.setAttribute("stroke-linecap", "round");
  slash.setAttribute("class", "music-slash");
  svg.append(path, c1, c2, slash);
  b.append(svg);
  b.addEventListener("click", toggle);
  paintButtons(b);
  return b;
}
