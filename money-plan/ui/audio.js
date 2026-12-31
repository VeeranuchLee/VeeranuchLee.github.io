/**
 * Optional clicks. The AudioContext is created only after the player turns sound on.
 * audio-wake.js (loaded as a classic script) resumes it when the iPad silences the page.
 */

let ctx = null;
let enabled = false;
let detach = null;

export function soundOn() {
  return enabled;
}

export function setSound(on) {
  enabled = !!on;
  if (!enabled) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (window.AudioWake && !detach) {
    detach = window.AudioWake.attach(
      function () { return ctx; },
      function () { ctx = null; detach = null; }
    );
  }
  if (ctx && ctx.state === "suspended") {
    const pending = ctx.resume();
    if (pending && typeof pending.catch === "function") pending.catch(function () {});
  }
  return ctx;
}

export function playClick() {
  if (!enabled || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(620, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.045, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}
