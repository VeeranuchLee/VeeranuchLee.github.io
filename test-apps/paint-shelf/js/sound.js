/* WebAudio only. No audio files. Context is created on the first gesture. */

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

let enabled = true;
let ctx = null;
let master = null;
let wakeAttached = false;

export function isSoundOn() {
  return enabled;
}

export function setSoundOn(on) {
  enabled = !!on;
  if (master) master.gain.value = enabled ? 0.25 : 0;
  return enabled;
}

export function getContext() {
  return ctx;
}

export function ensureContext() {
  if (!enabled) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx || ctx.state === "closed") {
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
    } catch (err) {
      ctx = null;
      master = null;
      return null;
    }
  }
  return ctx;
}

export function unlock() {
  const ac = ensureContext();
  if (ac && ac.state === "suspended") {
    const pending = ac.resume();
    if (pending && typeof pending.catch === "function") pending.catch(() => {});
  }
  return ac;
}

export function attachWake() {
  if (wakeAttached) return;
  wakeAttached = true;
  document.addEventListener("pointerdown", () => { unlock(); }, { capture: true, passive: true });
  if (window.AudioWake && typeof window.AudioWake.attach === "function") {
    window.AudioWake.attach(
      () => ctx,
      () => {
        ctx = null;
        master = null;
        if (enabled) ensureContext();
      }
    );
  }
}

function tone(freq, when, dur, type, gain) {
  if (!enabled || !ctx || !master) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(1, freq), when);
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.02, dur));
  osc.connect(amp);
  amp.connect(master);
  osc.start(when);
  osc.stop(when + dur + 0.03);
}

function ready() {
  unlock();
  return !!(enabled && ctx && master);
}

export function playPick() {
  if (!ready()) return;
  const t = ctx.currentTime;
  tone(480, t, 0.05, "sine", 0.1);
  tone(720, t + 0.028, 0.06, "sine", 0.06);
}

export function playPlace(index) {
  if (!ready()) return;
  const step = index >= 0 ? index : 0;
  const freq = PENTA[step % PENTA.length];
  tone(freq, ctx.currentTime, 0.15, "triangle", 0.14);
}

export function playWrong() {
  if (!ready()) return;
  tone(196, ctx.currentTime, 0.16, "sine", 0.09);
}

/** Soft "not this spot" tone. Quiet on purpose — a miss is not a failure. */
export function playBoop() {
  if (!ready()) return;
  tone(246.94, ctx.currentTime, 0.11, "sine", 0.05);
}

export function playChime() {
  if (!ready()) return;
  const t = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < notes.length; i += 1) tone(notes[i], t + i * 0.08, 0.2, "triangle", 0.1);
}

export function playStage() {
  if (!ready()) return;
  const t = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < notes.length; i += 1) tone(notes[i], t + i * 0.11, 0.18, "triangle", 0.12);
}

export function playBox() {
  if (!ready()) return;
  const t = ctx.currentTime;
  const notes = [784, 988, 1175, 1319, 1568, 1760];
  for (let i = 0; i < notes.length; i += 1) tone(notes[i], t + i * 0.045, 0.1, "sine", 0.07);
}

export function playGrand() {
  if (!ready()) return;
  const t = ctx.currentTime;
  const notes = [523, 659, 784, 659, 880, 1046, 880, 1175, 1046, 1319];
  for (let i = 0; i < notes.length; i += 1) tone(notes[i], t + i * 0.22, 0.24, "triangle", 0.11);
}
