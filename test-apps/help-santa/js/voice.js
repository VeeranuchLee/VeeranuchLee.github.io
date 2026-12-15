/* Plays assets/voice/<key>.m4a. A missing clip is skipped quietly.
   The code never builds a spoken sentence that is not in voice/lines.json. */

let active = null;

export const NUMBER_KEYS = [
  "numbers.0", "numbers.1", "numbers.2", "numbers.3", "numbers.4",
  "numbers.5", "numbers.6", "numbers.7", "numbers.8", "numbers.9",
  "numbers.10", "numbers.11", "numbers.12", "numbers.13", "numbers.14",
  "numbers.15", "numbers.16", "numbers.17", "numbers.18", "numbers.19",
  "numbers.20", "numbers.30", "numbers.40", "numbers.50", "numbers.60",
  "numbers.70", "numbers.80", "numbers.90", "numbers.100",
];

export function numberKey(n) {
  const key = "numbers." + n;
  return NUMBER_KEYS.indexOf(key) >= 0 ? key : null;
}

function url(key) {
  return "assets/voice/" + key + ".m4a";
}

export function stop() {
  if (!active) return;
  try { active.pause(); } catch (err) { /* already gone */ }
  active = null;
}

export function play(key) {
  stop();
  if (!key || typeof Audio === "undefined") return;
  const audio = new Audio(url(key));
  active = audio;
  audio.preload = "auto";
  audio.addEventListener("error", function () {
    if (active === audio) active = null;
  });
  const started = audio.play();
  if (started && typeof started.catch === "function") {
    started.catch(function () {
      if (active === audio) active = null;
    });
  }
}

export function playChain(keys) {
  stop();
  if (!keys || !keys.length || typeof Audio === "undefined") return;
  let index = 0;
  const step = function () {
    if (index >= keys.length) return;
    const key = keys[index];
    index += 1;
    const audio = new Audio(url(key));
    active = audio;
    audio.preload = "auto";
    let moved = false;
    const go = function () {
      if (moved || active !== audio) return;
      moved = true;
      step();
    };
    audio.addEventListener("error", go);
    audio.addEventListener("ended", go);
    const started = audio.play();
    if (started && typeof started.catch === "function") started.catch(go);
  };
  step();
}
