/* Pre-rendered guide lines. One audio element, no network, no queue. */

const STORAGE_ON = 'art-studio-voice';
const STORAGE_WELCOME = 'art-studio-voice-welcome';
const GAP_MS = 4000;

export function createVoice({ isSoundOn, isRecording, isGuideOn }) {
  let on = true;
  try {
    if (localStorage.getItem(STORAGE_ON) === 'off') on = false;
  } catch (err) { /* default on */ }

  const said = new Set();
  let audio = null;
  let clipToken = 0;
  let playing = false;
  let quietUntil = 0;
  let debugged = false;
  let welcomeMarked = false;
  try {
    welcomeMarked = localStorage.getItem(STORAGE_WELCOME) === 'yes';
  } catch (err) { /* ask again only in this visit's memory */ }

  function debugOnce() {
    if (debugged) return;
    debugged = true;
    try { console.debug('art-studio voice: clip unavailable'); }
    catch (err) { /* nothing else to report */ }
  }

  function element() {
    if (!audio) {
      audio = new Audio();
      audio.preload = 'auto';
      audio.loop = false;
      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onError);
    }
    return audio;
  }

  function onEnded() {
    if (!audio || Number(audio.dataset.token) !== clipToken || !audio.ended) return;
    playing = false;
    quietUntil = Date.now() + GAP_MS;
  }

  function onError() {
    if (!audio || audio.dataset.token === 'unlock') return;
    if (Number(audio.dataset.token) !== clipToken || !audio.error) return;
    playing = false;
    quietUntil = Date.now() + GAP_MS;
    debugOnce();
  }

  function gates() {
    if (!on) return false;
    if (typeof isGuideOn === 'function' && !isGuideOn()) return false;
    try {
      if (typeof isSoundOn === 'function' && !isSoundOn()) return false;
    } catch (err) { return false; }
    try {
      if (typeof isRecording === 'function' && isRecording()) return false;
    } catch (err) { return false; }
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  function markWelcome() {
    welcomeMarked = true;
    try { localStorage.setItem(STORAGE_WELCOME, 'yes'); }
    catch (err) { /* remembered for this visit only */ }
  }

  function say(id, opts) {
    const name = String(id || '');
    if (!/^[a-z0-9-]{1,40}$/.test(name)) return false;
    if (name === 'welcome' && welcomeMarked) return false;
    if (!gates()) return false;
    const user = !!(opts && opts.user);
    if (!user && (playing || Date.now() < quietUntil)) return false;
    let url;
    try {
      url = new URL('../assets/voice/guide/' + name + '.m4a', import.meta.url);
    } catch (err) {
      debugOnce();
      return false;
    }
    const el = element();
    try { el.pause(); } catch (err) { /* the next source replaces it */ }
    clipToken += 1;
    el.dataset.token = String(clipToken);
    playing = true;
    if (name === 'welcome') markWelcome();
    el.src = url.href;
    const token = clipToken;
    const pending = el.play();
    if (pending && typeof pending.then === 'function') {
      pending.catch((err) => {
        if (token !== clipToken) return;
        playing = false;
        quietUntil = Date.now() + GAP_MS;
        if (!err || err.name !== 'AbortError') debugOnce();
      });
    }
    return true;
  }

  function sayOnce(id, opts) {
    const name = String(id || '');
    if (!name) return false;
    if (name === 'welcome') return say(name, opts);
    if (said.has(name)) return false;
    const ok = say(name, opts);
    if (ok) said.add(name);
    return ok;
  }

  function stop() {
    const was = playing;
    playing = false;
    clipToken += 1;
    if (was) quietUntil = Date.now() + GAP_MS;
    if (!audio) return;
    try { audio.pause(); }
    catch (err) { /* already idle */ }
    if (audio.dataset) audio.dataset.token = String(clipToken);
  }

  function setOn(value) {
    on = !!value;
    try { localStorage.setItem(STORAGE_ON, on ? 'on' : 'off'); }
    catch (err) { /* the button still updates */ }
    if (!on) stop();
    return on;
  }

  function toggle() {
    return setOn(!on);
  }

  function isOn() {
    return on;
  }

  function preload() {
    const el = element();
    if (playing || el.getAttribute('src')) return;
    el.dataset.token = 'unlock';
    const pending = el.play();
    if (pending && typeof pending.catch === 'function') {
      pending.catch(() => { /* gesture unlock; the clip comes later */ });
    }
  }

  return { say, sayOnce, stop, isOn, setOn, toggle, preload };
}
