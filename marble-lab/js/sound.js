/* sound.js — WebAudio only, made on the first tap, audio-wake pattern (maze-app). */

const KEY = 'marblelab.sound';
const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0];

export function createSound() {
  let ctx = null, rolling = null, enabled = true, landCount = 0;
  try { enabled = SafeStorage.local.getItem(KEY) !== 'off'; } catch (_) {}

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      watchCtx();
    }
    if (ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    return ctx;
  }
  /* audio-wake pattern (maze-app/audio-wake.js), inlined: resume on gesture,
     rebuild if Safari closes the context. No session-type change. */
  function watchCtx() {
    if (!ctx) return;
    try { ctx.addEventListener('statechange', () => { if (ctx && ctx.state === 'closed') { ctx = null; rolling = null; } }); } catch (_) {}
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown']) {
    document.addEventListener(ev, () => { if (enabled) ac(); }, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && enabled) ac(); }, { passive: true });

  function env(gainNode, t, a, peak, dur) {
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.linearRampToValueAtTime(peak, t + a);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(f0, f1, dur, type, vol, when = 0) {
    const c = ac(); if (!c || !enabled) return;
    const t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    env(g, t, 0.008, vol, dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, f0, f1, vol, when = 0) {
    const c = ac(); if (!c || !enabled) return;
    const t = c.currentTime + when;
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); env(g, t, 0.03, vol, dur);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t); src.stop(t + dur + 0.05);
  }

  return {
    get enabled() { return enabled; },
    toggle() {
      enabled = !enabled;
      try { SafeStorage.local.setItem(KEY, enabled ? 'on' : 'off'); } catch (_) {}
      if (!enabled) this.stopRolling(); else tone(660, 660, 0.09, 'sine', 0.12);
      return enabled;
    },
    /* quiet rolling whose pitch follows speed (0..1) */
    rolling(speed01) {
      const c = ac(); if (!c || !enabled) return;
      if (!rolling) {
        const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
        o.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 1200;
        g.gain.value = 0.0001;
        o.connect(lp).connect(g).connect(c.destination);
        o.start();
        rolling = { o, g, c };
      }
      if (rolling.c !== c) { this.stopRolling(); return this.rolling(speed01); }
      const t = c.currentTime;
      rolling.o.frequency.setTargetAtTime(90 + speed01 * 420, t, 0.08);
      rolling.g.gain.setTargetAtTime(0.0001 + speed01 * 0.045, t, 0.09);
    },
    stopRolling() {
      if (rolling) {
        try { rolling.g.gain.setTargetAtTime(0.0001, rolling.c.currentTime, 0.03); rolling.o.stop(rolling.c.currentTime + 0.15); } catch (_) {}
        rolling = null;
      }
    },
    click() { tone(950, 380, 0.06, 'square', 0.1); tone(1900, 1900, 0.03, 'sine', 0.05); },        // piece snaps in
    tock() { tone(300, 190, 0.05, 'sine', 0.16); noise(0.03, 900, 500, 0.05); },                  // wooden tock
    tube() { noise(0.4, 300, 1400, 0.1); },                                                        // tube whoosh
    bounce(k = 1) { tone(210, 130, 0.08, 'sine', 0.05 + 0.12 * k); },                                              // glass on wood: softer each time
    oops() { tone(520, 300, 0.12, 'sine', 0.1); tone(300, 210, 0.14, 'sine', 0.09, 0.13); },      // funny little oops
    chime() {                                                                                      // rising pentatonic per landing
      const i = landCount % 5, oct = Math.min(2, Math.floor(landCount / 5));
      landCount += 1;
      const f = PENTA[i] * Math.pow(2, oct);
      tone(f, f, 0.7, 'sine', 0.16);
      tone(f * 2, f * 2, 0.5, 'sine', 0.05, 0.02);
      tone(f * 3, f * 3, 0.3, 'sine', 0.02, 0.04);
    },
    resetChime() { landCount = 0; },
    shake() { tone(180, 150, 0.08, 'triangle', 0.08); },
  };
}
