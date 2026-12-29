/* hair-salon-app/js/sound.js */
/* sound.js -- Worker B: WebAudio only, no sound files.
   The switch is remembered through SafeStorage when it is present (safe-storage.js is a
   classic script that loads before the modules), so it survives a reload even if the app
   never touches it. Every call is safe with no context, a blocked context, or sound off. */

const KEY = 'hair-salon-sound';
let on = true;
try {
  if (typeof window !== 'undefined' && window.SafeStorage && window.SafeStorage.local) {
    if (window.SafeStorage.local.getItem(KEY) === '0') on = false;
  }
} catch (e) { /* storage refused: keep the default */ }

let ctx = null;
let lastBrush = 0;

function ac(force) {
  if (!on && !force) return null;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function envGain(c, t, attack, dur, vol) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(c.destination);
  return g;
}
function noise(c, t, dur) {
  const n = Math.max(1, Math.floor(c.sampleRate * dur));
  const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b;
  return s;
}
function snip() {                                  // two little metal ticks
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  for (const dt of [0, 0.055]) {
    const s = noise(c, t + dt, 0.05);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2800;
    const g = envGain(c, t + dt, 0.004, 0.05, 0.3);
    s.connect(hp); hp.connect(g); s.start(t + dt);
  }
  const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 2300;
  const g2 = envGain(c, t, 0.003, 0.07, 0.07);
  o.connect(g2); o.start(t); o.stop(t + 0.09);
}
function brush() {                                 // a soft swish through the hair
  const now = Date.now();
  if (now - lastBrush < 90) return;                // never a pile-up under a fast finger
  lastBrush = now;
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const s = noise(c, t, 0.3);
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(700, t);
  bp.frequency.exponentialRampToValueAtTime(1600, t + 0.12);
  bp.frequency.exponentialRampToValueAtTime(500, t + 0.28);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  s.connect(bp); bp.connect(g); g.connect(c.destination);
  s.start(t);
}
function pop() {                                   // a clip going on, a happy little pop
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(600, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.1);
  const g = envGain(c, t, 0.006, 0.12, 0.22);
  o.connect(g); o.start(t); o.stop(t + 0.14);
  const s = noise(c, t, 0.02);
  const g2 = envGain(c, t, 0.002, 0.03, 0.12);
  s.connect(g2); s.start(t);
}
function chime() {                                 // a style has been chosen
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const st = t + i * 0.09;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(i === 3 ? 0.05 : 0.11, st + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.85);
    o.connect(g); g.connect(c.destination);
    o.start(st); o.stop(st + 0.9);
  });
}

export const sound = {
  get enabled() { return on; },
  setEnabled(b) {
    on = !!b;
    try {
      if (typeof window !== 'undefined' && window.SafeStorage && window.SafeStorage.local)
        window.SafeStorage.local.setItem(KEY, on ? '1' : '0');
    } catch (e) { /* refused: holds for this visit */ }
    if (!on && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    if (on) ac();
  },
  unlock() { ac(true); },
  snip, brush, pop, chime,
};
