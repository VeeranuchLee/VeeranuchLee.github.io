/* sound.js — WebAudio voice for the Bead Frame. Everything is synthesised at
 * runtime (AUDIO-DIRECTION.md, decided 2026-08-20): no audio files ship, so there
 * is nothing to download and no provenance to track. audio-wake.js (classic script,
 * from maze-app) keeps the context alive through Safari's suspensions.
 */

export function createSound() {
  const KEY = 'beadframe.sound';
  let ctx = null;
  let enabled = SafeStorage.local.getItem(KEY) !== 'off';
  let noiseBuf = null;
  const live = new Set();

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (_) { return null; }
    }
    if (ctx.state === 'suspended') {
      try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    }
    return ctx;
  }
  if (typeof AudioWake !== 'undefined') {
    AudioWake.attach(() => ctx, () => { ctx = null; noiseBuf = null; live.clear(); });
  }

  function tone(f0, f1, when, dur, type, vol) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + (when || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.14, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    live.add(o);
    o.onended = () => live.delete(o);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function tick(when, freq, vol) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + (when || 0);
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource();
    s.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 1.4;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
    s.stop(t + 0.07);
  }

  return {
    /* A wooden click; pitch rises along the wire with the bead's index. */
    click(i, soft) {
      if (!enabled) return;
      const f = 560 * Math.pow(1.062, Math.max(0, Math.min(9, i || 0)));
      tone(f, f * 0.93, 0, 0.075, 'sine', soft ? 0.09 : 0.15);
      tone(f * 0.52, f * 0.5, 0, 0.05, 'triangle', soft ? 0.06 : 0.1);
      tick(0, 1700 + (i || 0) * 95, soft ? 0.035 : 0.06);
    },
    /* A full wire: one soft little chord. */
    chord(delay) {
      if (!enabled) return;
      [523.25, 659.25, 783.99].forEach((f, j) => tone(f, f, (delay || 0) + j * 0.03, 0.5, 'triangle', 0.085));
    },
    /* Beads sliding by themselves (Look rounds, all back): one quiet breath. */
    slide() { if (enabled) tone(300, 205, 0, 0.24, 'sine', 0.05); },
    success() {
      if (!enabled) return;
      tone(659, 659, 0, 0.14, 'triangle', 0.11);
      tone(880, 880, 0.1, 0.24, 'triangle', 0.11);
    },
    /* A card that does not match only sways — this is its sound, equally gentle. */
    sway() { if (enabled) tone(238, 184, 0, 0.28, 'sine', 0.09); },
    /* All hundred: a warm rising run, one wire after another, then shimmer. */
    sparkle() {
      if (!enabled) return;
      for (let w = 0; w < 10; w++) {
        const f = 620 * Math.pow(1.09, w);
        tone(f, f * 1.02, w * 0.13, 0.3, 'sine', 0.09);
        tick(w * 0.13, 2200 + w * 120, 0.025);
      }
      tone(1860, 2480, 1.3, 0.5, 'sine', 0.045);
    },
    stop() { for (const o of live) { try { o.disconnect(); } catch (_) {} } live.clear(); },
    toggle() {
      enabled = !enabled;
      SafeStorage.local.setItem(KEY, enabled ? 'on' : 'off');
      if (enabled) this.click(0);
      else this.stop();
      return enabled;
    },
    get enabled() { return enabled; },
  };
}
