// Guide voice: pre-rendered clips (narration/guide-lines.json, which does not ship).
// One shared element, so a new line always replaces the one before it. The synthesised
// taps and chimes stay in sound.js and are not touched here.

const CLIP = 'assets/voice/guide';
const GAP_MS = 1200;
const WEAR_GAP_MS = 8000;

// Group -> clip ids. Keep this in step with narration/guide-lines.json.
const CLIPS = {
  welcome: ['welcome-1', 'welcome-2', 'welcome-3'],
  'tab-dresses': ['tab-dresses-1', 'tab-dresses-2'],
  'tab-hair': ['tab-hair-1', 'tab-hair-2'],
  'tab-crowns': ['tab-crowns-1', 'tab-crowns-2'],
  'tab-jewels': ['tab-jewels-1', 'tab-jewels-2'],
  'tab-wings': ['tab-wings-1', 'tab-wings-2'],
  'tab-wands': ['tab-wands-1', 'tab-wands-2'],
  'tab-stages': ['tab-stages-1', 'tab-stages-2'],
  wear: ['wear-1', 'wear-2', 'wear-3', 'wear-4', 'wear-5', 'wear-6', 'wear-7', 'wear-8', 'wear-9', 'wear-10'],
  'wear-crown-butterfly': ['wear-crown-butterfly-1', 'wear-crown-butterfly-2', 'wear-crown-butterfly-3', 'wear-crown-butterfly-4'],
  'wear-wand': ['wear-wand-1', 'wear-wand-2'],
  'wear-wings': ['wear-wings-1', 'wear-wings-2'],
  'wear-dress': ['wear-dress-1', 'wear-dress-2', 'wear-dress-3'],
  show: ['show-1', 'show-2'],
  magic: ['magic-1', 'magic-2'],
};

let enabled = true;
let audio = null;
let tokenN = 0;
let playing = false;
let lastEndedAt = 0;
let lastWearAt = -Infinity;
let welcomed = false;
let welcomeBound = false;
let tabPose = null;
const seenTabs = new Set();
const lastByGroup = Object.create(null);

function element() {
  if (audio) return audio;
  if (typeof Audio !== 'function') return null;
  try { audio = new Audio(); } catch (e) { return null; }
  audio.preload = 'none';
  audio.addEventListener('ended', () => {
    if (!audio || !audio._token || audio._token !== tokenN) return;
    playing = false;
    lastEndedAt = performance.now();
  });
  audio.addEventListener('error', () => {
    if (!audio || !audio._token || audio._token !== tokenN) return;
    playing = false;
  });
  return audio;
}

function stop() {
  tokenN += 1;
  playing = false;
  if (!audio) return;
  audio._token = 0;
  try { audio.pause(); } catch (e) { /* a missing clip stays quiet */ }
}

function canStart(interrupt) {
  if (!enabled) return false;
  if (interrupt) return true;
  if (playing) return false;
  if (audio && !audio.paused && !audio.ended) return false;
  if (lastEndedAt > 0 && performance.now() - lastEndedAt < GAP_MS) return false;
  return true;
}

function pick(group) {
  const ids = CLIPS[group];
  if (!ids || !ids.length) return null;
  let pool = ids;
  const last = lastByGroup[group];
  if (ids.length > 1 && last) pool = ids.filter((id) => id !== last);
  const id = pool[Math.floor(Math.random() * pool.length)];
  lastByGroup[group] = id;
  return id;
}

function playClip(id) {
  const el = element();
  if (!el) return false;
  const token = ++tokenN;
  try {
    el.pause();
    el._token = 0;
    el.src = `${CLIP}/${id}.m4a`;
    el._token = token;
    playing = true;
    const pending = el.play();
    if (pending && typeof pending.catch === 'function') {
      pending.catch(() => { if (el._token === token) playing = false; });
    }
    return true;
  } catch (e) {
    if (el._token === token) playing = false;
    return false;
  }
}

function onFirstGesture(e) {
  window.removeEventListener('click', onFirstGesture, true);
  if (welcomed) return;
  welcomed = true;
  if (!enabled) return;
  const node = e.target && e.target.closest ? e.target : (e.target && e.target.parentElement);
  if (node && node.closest && node.closest('#voice')) return;
  say('welcome');
}

function wearGroup(item) {
  const id = typeof item.id === 'string' ? item.id : '';
  if (item.slot === 'crown' && id.startsWith('bfly-')) return 'wear-crown-butterfly';
  if (item.slot === 'wand') return 'wear-wand';
  if (item.slot === 'wings') return 'wear-wings';
  if (item.slot === 'dress') return 'wear-dress';
  return 'wear';
}

// pose starts a new tab-memory session (standing and runway each hear a tab once).
export function initVoice({ enabled: on, pose } = {}) {
  setVoiceEnabled(on !== false);
  if (pose != null && pose !== tabPose) {
    tabPose = pose;
    seenTabs.clear();
  }
  if (welcomeBound) return;
  welcomeBound = true;
  window.addEventListener('click', onFirstGesture, true);
}

export function setVoiceEnabled(on) {
  enabled = !!on;
  if (!enabled) stop();
}

export function isVoiceEnabled() {
  return enabled;
}

export function say(group) {
  if (!enabled) return false;
  const interrupt = group === 'welcome' || group === 'show';
  if (!canStart(interrupt)) return false;
  const id = pick(group);
  if (!id) return false;
  return playClip(id);
}

export function sayTab(tabId) {
  if (!enabled || tabId == null || tabId === '') return;
  const key = String(tabId);
  if (seenTabs.has(key)) return;
  if (!CLIPS[`tab-${key}`]) return;
  if (!canStart(false)) return;
  seenTabs.add(key);
  say(`tab-${key}`);
}

export function sayWear(item) {
  if (!enabled || !item) return;
  const now = performance.now();
  if (now - lastWearAt < WEAR_GAP_MS) return;
  if (Math.random() >= 1 / 3) return;
  if (say(wearGroup(item))) lastWearAt = now;
}
