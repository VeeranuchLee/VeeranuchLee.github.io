/* Soft WebAudio effects. No sound files. */

let audio = null;

function getContext() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audio) audio = new AC();
  return audio;
}

export function install() {
  if (window.AudioWake && typeof window.AudioWake.attach === "function") {
    window.AudioWake.attach(function () { return getContext(); }, function () { audio = null; });
  }
}

/* Shared with voice.js: one AudioContext for effects and speech. */
export function ready() {
  const ctx = getContext();
  if (!ctx) return null;
  if (ctx.state !== "running") {
    const resumed = ctx.resume();
    if (resumed && typeof resumed.catch === "function") resumed.catch(function () {});
  }
  return ctx;
}

function tone(freq, dur, type, peak, delay) {
  const ctx = ready();
  if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function pop() {
  tone(620, 0.12, "sine", 0.05);
}

export function bonk() {
  tone(170, 0.2, "sine", 0.06);
}

export function chime() {
  tone(660, 0.24, "sine", 0.05);
  tone(880, 0.3, "sine", 0.04, 0.09);
}

export function sparkle() {
  tone(1170, 0.12, "sine", 0.03);
  tone(1480, 0.14, "sine", 0.03, 0.06);
  tone(1760, 0.18, "triangle", 0.025, 0.12);
}

export function bells() {
  tone(1568, 0.16, "triangle", 0.04);
  tone(2093, 0.18, "triangle", 0.03, 0.08);
  tone(1568, 0.16, "triangle", 0.035, 0.2);
  tone(2093, 0.2, "triangle", 0.028, 0.28);
}

export function whoosh() {
  const ctx = ready();
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * 0.24);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(380, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(1600, ctx.currentTime + 0.2);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.04, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  src.stop(ctx.currentTime + 0.25);
}
