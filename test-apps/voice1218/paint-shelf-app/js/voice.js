/* Spoken guide. Every line is a pre-rendered clip in assets/voice/.
   Playback uses the game AudioContext from sound.js. One voice at a time. */

import { getContext, isSoundOn } from "./sound.js?v=6055b1976-20261222115552";

const VOICE_KEY = "paintShelf.voice";

/* id, group and text copied from narration/guide-lines.json.
   That folder is not shipped, so this table is the runtime copy. */
const LINES = [
  { id: "welcome-1", group: "welcome", text: "Hello! Let's paint. Put the jars on the shelf, one in every spot." },
  { id: "welcome-2", group: "welcome", text: "Put a jar in every spot, and the shelf will check them for you." },
  { id: "start-1", group: "start", text: "A new shelf! Put the jars on." },
  { id: "start-2", group: "start", text: "Here are some colours. Can you find their spots?" },
  { id: "start-3", group: "start", text: "Let's fill another shelf." },
  { id: "start-4", group: "start", text: "Ready? Put a jar in every spot." },
  { id: "green-1", group: "green", text: "Green means that jar is right!" },
  { id: "green-2", group: "green", text: "That one's right. It stays there." },
  { id: "green-3", group: "green", text: "Lovely! Green spots are done." },
  { id: "green-4", group: "green", text: "Well done, that jar is in the right spot." },
  { id: "splash-first", group: "splash", text: "A splash means that colour isn't right there. Try a different one." },
  { id: "splash-1", group: "splash", text: "Not quite. Try the others again." },
  { id: "splash-2", group: "splash", text: "Good try! Look at the splashes." },
  { id: "splash-3", group: "splash", text: "Hmm, let's try different spots." },
  { id: "tried-1", group: "tried", text: "We tried that colour there already." },
  { id: "tried-2", group: "tried", text: "Not that one. Look at the splash." },
  { id: "encourage-1", group: "encourage", text: "You're getting closer!" },
  { id: "encourage-2", group: "encourage", text: "Keep going, you can do it." },
  { id: "hint-1", group: "hint", text: "Here's some help. The shining jar goes in the shining spot." },
  { id: "hint-2", group: "hint", text: "Look! The glowing jar goes in the glowing spot." },
  { id: "paint-1", group: "paint", text: "You did it! Let's paint the picture." },
  { id: "paint-2", group: "paint", text: "Hooray! Watch the colours go." },
  { id: "paint-3", group: "paint", text: "Beautiful! The picture is getting brighter." },
  { id: "paint-4", group: "paint", text: "Yes! Every jar is right." },
  { id: "finished-1", group: "finished", text: "The picture is finished! Let's open a present." },
  { id: "finished-2", group: "finished", text: "All painted! That one is yours to keep." },
  { id: "grand-1", group: "grand", text: "Wow, you finished every shelf! Welcome to the art show." },
];

const buffers = new Map();
const inflight = new Map();
let decodedOn = null;
const lastPick = Object.create(null);
const waiting = [];

let voiceOn = readStored();
let voiceGain = null;
let source = null;
let ticket = 0;
let activeTicket = null;
let didPreload = false;

function readStored() {
  try {
    return localStorage.getItem(VOICE_KEY) !== "off";
  } catch (err) {
    return true;
  }
}

function writeStored() {
  try {
    localStorage.setItem(VOICE_KEY, voiceOn ? "on" : "off");
  } catch (err) {
    /* private mode keeps this visit in memory */
  }
}

export function isVoiceOn() {
  return voiceOn;
}

export function setVoiceOn(on) {
  voiceOn = !!on;
  writeStored();
  if (!voiceOn) stop();
  return voiceOn;
}

function clipUrl(id) {
  const path = id.startsWith("v1218/") ? id : "guide/" + id;
  return new URL("../assets/voice/" + path + ".m4a", import.meta.url);
}

function loadBuffer(id) {
  const ctx = getContext();
  if (decodedOn && ctx && decodedOn !== ctx) {
    buffers.clear();
    decodedOn = null;
  }
  if (buffers.has(id)) return Promise.resolve(buffers.get(id));
  const pending = inflight.get(id);
  if (pending) return pending;
  const job = fetchAndDecode(id);
  inflight.set(id, job);
  job.then(() => {
    inflight.delete(id);
  }, () => {
    inflight.delete(id);
  });
  return job;
}

async function fetchAndDecode(id) {
  try {
    const ctx = getContext();
    if (!ctx || ctx.state === "closed") return null;
    const response = await fetch(clipUrl(id));
    if (!response.ok) return null;
    const bytes = await response.arrayBuffer();
    const decoded = await ctx.decodeAudioData(bytes.slice(0));
    if (!decoded) return null;
    buffers.set(id, decoded);
    decodedOn = ctx;
    return decoded;
  } catch (err) {
    return null;
  }
}

export function preload() {
  try {
    if (didPreload) return;
    const ctx = getContext();
    if (!ctx || ctx.state === "closed") return;
    didPreload = true;
    LINES.forEach((line) => {
      if (line.group === "welcome" || line.group === "start" || line.group === "green" || line.id === "splash-first") {
        loadBuffer(line.id);
      }
    });
  } catch (err) {
    /* a missed preload just means the first line fetches itself */
  }
}

function canSpeak() {
  if (document.hidden || !voiceOn || !isSoundOn()) return false;
  try {
    const ctx = getContext();
    return !!ctx && ctx.state !== "closed";
  } catch (err) {
    return false;
  }
}

function groupIds(group) {
  const ids = [];
  for (let i = 0; i < LINES.length; i += 1) {
    const line = LINES[i];
    if (line.group !== group) continue;
    /* splash-first is the one-time teaching line, spoken only by id. */
    if (group === "splash" && line.id === "splash-first") continue;
    ids.push(line.id);
  }
  return ids;
}

function remember(id) {
  for (let i = 0; i < LINES.length; i += 1) {
    if (LINES[i].id === id) {
      lastPick[LINES[i].group] = id;
      return;
    }
  }
}

function pick(group) {
  const ids = groupIds(group);
  if (!ids.length) return null;
  let pool = ids;
  const previous = lastPick[group];
  if (previous && ids.length > 1) pool = ids.filter((id) => id !== previous);
  const id = pool[Math.floor(Math.random() * pool.length)];
  remember(id);
  return id;
}

function output(ctx) {
  if (!voiceGain || voiceGain.context !== ctx) {
    voiceGain = ctx.createGain();
    voiceGain.gain.value = 1;
    voiceGain.connect(ctx.destination);
  }
  return voiceGain;
}

function stopSource() {
  const node = source;
  source = null;
  if (!node) return;
  try { node.onended = null; } catch (err) { /* already gone */ }
  try { node.stop(); } catch (err) { /* already stopped */ }
}

export function stop() {
  ticket += 1;
  activeTicket = null;
  waiting.length = 0;
  stopSource();
}

function whenRunning(ctx) {
  return new Promise((resolve) => {
    let elapsed = 0;
    const step = () => {
      try {
        if (!ctx || ctx.state === "closed") {
          resolve(false);
          return;
        }
        if (ctx.state === "running") {
          resolve(true);
          return;
        }
        if (elapsed === 0) {
          const pending = ctx.resume();
          if (pending && typeof pending.catch === "function") pending.catch(() => {});
        }
        if (elapsed >= 800) {
          resolve(false);
          return;
        }
        elapsed += 40;
        setTimeout(step, 40);
      } catch (err) {
        resolve(false);
      }
    };
    step();
  });
}

function begin(id) {
  const gen = ++ticket;
  activeTicket = gen;
  remember(id);
  stopSource();
  loadBuffer(id).then((buffer) => {
    playLoaded(buffer, gen);
  }).catch(() => {
    playLoaded(null, gen);
  });
}

function advance(gen) {
  if (ticket !== gen) return;
  const next = waiting.shift();
  if (!next) {
    activeTicket = null;
    return;
  }
  begin(next);
}

function dropRest(gen) {
  if (ticket !== gen) return;
  waiting.length = 0;
  activeTicket = null;
  stopSource();
}

async function playLoaded(buffer, gen) {
  try {
    if (ticket !== gen) return;
    const ctx = getContext();
    const running = await whenRunning(ctx);
    if (ticket !== gen) return;
    if (!running || !isSoundOn() || !isVoiceOn()) {
      dropRest(gen);
      return;
    }
    if (!buffer) {
      advance(gen);
      return;
    }
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(output(ctx));
    node.onended = () => {
      if (source === node) source = null;
      if (ticket !== gen) return;
      advance(gen);
    };
    source = node;
    node.start(0);
  } catch (err) {
    advance(gen);
  }
}

export function speakId(id) {
  try {
    if (!id || !canSpeak()) return false;
    waiting.length = 0;
    begin(id);
    return true;
  } catch (err) {
    return false;
  }
}

export function speak(group) {
  try {
    if (!canSpeak()) return false;
    const id = pick(group);
    if (!id) return false;
    return speakId(id);
  } catch (err) {
    return false;
  }
}

/* Wait for the current line. Used so welcome-2 follows welcome-1. */
export function queue(id) {
  try {
    if (!id || !canSpeak()) return false;
    if (activeTicket === null) return speakId(id);
    waiting.push(id);
    remember(id);
    return true;
  } catch (err) {
    return false;
  }
}
