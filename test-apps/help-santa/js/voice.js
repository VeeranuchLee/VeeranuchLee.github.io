/* Alice's voice. Plays pre-rendered clips from assets/voice/ through the shared
   AudioContext, back to back, so a sentence built from pieces (see say.js) runs on
   without gaps the ear catches. One voice at a time: anything new cancels what is
   speaking. A missing clip is skipped quietly. */

import { ready } from "./sound.js?v=76123d548-20261218165013";
import { clips } from "./say.js?v=76123d548-20261218165013";
import { speaking } from "./music.js?v=76123d548-20261218165013";

const buffers = new Map();
let decodedOn = null;
let ticket = 0;
let sources = [];

export function numberKey(n) {
  return Number.isInteger(n) && n >= 0 && n <= 100 ? "numbers." + n : null;
}

function url(key) {
  return "assets/voice/" + key + ".m4a";
}

function load(ctx, key) {
  if (decodedOn !== ctx) {
    buffers.clear();
    decodedOn = ctx;
  }
  if (buffers.has(key)) return buffers.get(key);
  const job = fetch(url(key))
    .then(function (res) { return res.ok ? res.arrayBuffer() : null; })
    .then(function (bytes) {
      if (!bytes) return null;
      return new Promise(function (resolve) {
        ctx.decodeAudioData(bytes, resolve, function () { resolve(null); });
      });
    })
    .catch(function () { return null; });
  buffers.set(key, job);
  return job;
}

export function stop() {
  ticket += 1;
  for (const src of sources) {
    try { src.stop(); } catch (err) { /* already ended */ }
  }
  sources = [];
  speaking(0);
}

/* items: clip keys ("praise.1") or { say: "On-screen sentence." } */
function expand(items) {
  const out = [];
  for (const item of items) {
    if (!item) continue;
    if (typeof item === "string") out.push({ key: item, gap: 0.3 });
    else if (item.say) out.push(...clips(item.say));
  }
  return out;
}

export function playChain(items) {
  stop();
  const list = expand(items || []);
  const ctx = ready();
  if (!list.length || !ctx) return;
  speaking(ctx.currentTime + 3); /* dip now, while the clips decode */
  const mine = ticket;
  Promise.all(list.map(function (item) { return load(ctx, item.key); })).then(function (decoded) {
    if (mine !== ticket) return;
    let at = ctx.currentTime + 0.05;
    decoded.forEach(function (buffer, i) {
      if (!buffer) return;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(at);
      sources.push(src);
      at += buffer.duration + list[i].gap;
    });
    /* The music dips under Alice until she has finished. */
    speaking(at);
  });
}

export function play(key) {
  playChain([key]);
}

export function say(text) {
  playChain([{ say: text }]);
}

/* Fetch and decode ahead, so the first words of a round are not late. */
export function warm(items) {
  const ctx = ready();
  if (!ctx) return;
  for (const item of expand(items || [])) load(ctx, item.key);
}
