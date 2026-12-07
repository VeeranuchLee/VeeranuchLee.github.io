/** Optional WebAudio blips. No files, no speech. The context is created inside a gesture. */

let ctx = null;
let master = null;
let enabled = true;
let primedFor = null;

function create() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
  } catch (err) {
    ctx = null;
    return null;
  }
  master = ctx.createGain();
  master.gain.value = 0.2;
  master.connect(ctx.destination);
  return ctx;
}

function resume(c) {
  if (c && c.state !== "running" && c.state !== "closed") {
    try {
      const pending = c.resume();
      if (pending && pending.catch) pending.catch(() => {});
    } catch (err) {
      /* ignore */
    }
  }
}

export function prime() {
  if (!enabled) return null;
  if (!ctx || ctx.state === "closed") create();
  if (!ctx) return null;
  resume(ctx);
  if (primedFor !== ctx) {
    primedFor = ctx;
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(0);
    } catch (err) {
      /* ignore */
    }
  }
  return ctx;
}

function ensure() {
  if (!enabled || !ctx || ctx.state === "closed") return null;
  resume(ctx);
  return ctx;
}

export function attachWake() {
  ["pointerdown", "touchend", "keydown"].forEach((name) => {
    document.addEventListener(name, prime, { capture: true, passive: true });
  });
  if (window.AudioWake) {
    window.AudioWake.attach(
      () => ctx,
      () => {
        ctx = null;
        master = null;
        primedFor = null;
        if (enabled) create();
      }
    );
  }
}

export function setSound(on) {
  enabled = !!on;
  if (!enabled && ctx && ctx.state === "running") {
    try {
      master.gain.value = 0;
    } catch (err) {
      /* ignore */
    }
  } else if (enabled && master) {
    master.gain.value = 0.2;
  }
  return enabled;
}

export function soundOn() {
  return enabled;
}

const TONES = {
  day: { f: 520, f2: 660, dur: 0.07, type: "sine", gain: 0.12 },
  good: { f: 620, f2: 880, dur: 0.12, type: "triangle", gain: 0.14 },
  bad: { f: 220, f2: 140, dur: 0.18, type: "sine", gain: 0.12 },
  coin: { f: 880, f2: 1320, dur: 0.08, type: "square", gain: 0.05 },
};

export function blip(name) {
  const c = ensure();
  const tone = TONES[name] || TONES.day;
  if (!c || !master) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = tone.type;
  osc.frequency.setValueAtTime(tone.f, t);
  osc.frequency.exponentialRampToValueAtTime(tone.f2, t + tone.dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(tone.gain, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + tone.dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + tone.dur + 0.02);
}
