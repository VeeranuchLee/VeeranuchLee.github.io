/* Quiet WebAudio tones. No audio files. One context, created on the first gesture. */

const STORAGE_KEY = 'art-studio-sound';
const C6 = 1046.5;
const E6 = 1318.5;

let enabled = true;
let ctx = null;
let master = null;

try {
  if (localStorage.getItem(STORAGE_KEY) === 'off') enabled = false;
} catch (err) { /* keep the default, sound on */ }

export function isSoundOn() {
  return enabled;
}

export function setSoundOn(on) {
  enabled = !!on;
  try { localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off'); } catch (err) { /* the button still updates */ }
  return enabled;
}

function context() {
  if (!enabled) return null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.08;
      master.connect(ctx.destination);
    }
    return ctx;
  } catch (err) {
    return null;
  }
}

export function unlockSound() {
  const ac = context();
  if (ac && ac.state === 'suspended') ac.resume();
}

function tone(type, from, to, duration, when) {
  const ac = context();
  if (!ac || !master) return;
  const start = when == null ? ac.currentTime : when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(1, from), start);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.85, start + Math.min(0.02, duration * 0.35));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

export function playTool() {
  tone('sine', 600, 900, 0.06);
}

export function playColour(index) {
  const i = index >= 0 ? index : 18;
  const freq = 420 + i * 18;
  tone('triangle', freq, freq, 0.05);
}

export function playSticker() {
  tone('sine', 300, 500, 0.09);
}

export function playFill() {
  tone('sine', 500, 250, 0.12);
}

export function playUndo() {
  tone('sine', 680, 280, 0.08);
}

export function playChime() {
  const ac = context();
  if (!ac) return;
  const t = ac.currentTime;
  tone('sine', C6, C6, 0.1, t);
  tone('sine', E6, E6, 0.1, t + 0.1);
}

export function playFrame() {
  tone('sine', 880, 880, 0.04);
}
