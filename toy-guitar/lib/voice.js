// Spoken words (owner, 2026-12-22: "add voice to toy guitar with switch to able to turn off").
// Pre-rendered narration clips only (narration/just-in-case-1218.json, Alice, ElevenLabs,
// 2026-12-18). The instruments are untouched: they stay WebAudio synthesis.
//
// One <audio> element for the whole page. A new line stops the one before it. The first
// touch plays a silent clip on it, so a line that starts later — "Finished!" when a
// playback runs out — is still allowed on an iPad. Voice off, a hidden page or a missing
// clip is silence; nothing falls back to speechSynthesis.

const DIR = './assets/voice/v1218/';
const LINES = {
  'New song — the old one goes away!': 'new-song-the-old-one-goes-away-9d4a2b',
  'Record a song first!': 'record-a-song-first-0fbf7d',
  'Finished! press Play again': 'finished-press-play-again-4e5026',
  'Your song — press Play': 'your-song-press-play-4ee57e',
  'Effects: ON': 'effects-on-0ad707'
};
const SILENT = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function createVoice({ isOn }) {
  let el = null; let blessed = false; let gen = 0;
  const audio = () => { if (!el) { el = new Audio(); el.preload = 'auto'; } return el; };

  function stop() {
    gen += 1;
    if (!el) return;
    try { el.pause(); } catch (e) { /* nothing to stop */ }
  }

  function say(text) {
    const id = LINES[text];
    if (!id || !isOn() || document.hidden) return false;
    const a = audio(); const mine = ++gen;
    try {
      a.pause(); a.src = DIR + id + '.m4a';
      const p = a.play();
      if (p && p.catch) p.catch(() => { if (mine === gen) { /* blocked or missing: silence */ } });
    } catch (e) { return false; }
    return true;
  }

  function bless() {
    if (blessed) return;
    blessed = true;
    const a = audio(); const mine = gen;
    if (a.src) return;
    try {
      // Unmuted on purpose: the clip is silence anyway, and some WebKit versions do not
      // count a muted play as the gesture that unlocks later, timer-started lines.
      a.src = SILENT;
      const p = a.play();
      const done = () => { if (mine === gen) { try { a.pause(); } catch (e) { /* fine */ } } };
      if (p && p.then) p.then(done, () => {}); else done();
    } catch (e) { /* silence */ }
  }

  document.addEventListener('pointerdown', bless, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  return { say, stop };
}

export const VOICE_LINES = Object.keys(LINES);
