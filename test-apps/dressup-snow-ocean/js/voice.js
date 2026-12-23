// Guide voice: pre-rendered clips (narration/guide-lines.json, which does not ship).
// Label words: pre-rendered clips in assets/voice/v1218/ (narration/just-in-case-1218.json).
// One shared element, so a new line always replaces the one before it. It stops when the
// page is hidden. The guide button silences both; the Sound button stays effects-only
// (owner 2026-12-14). The synthesised taps and chimes stay in sound.js.

const CLIP = 'assets/voice/guide';
const GAP_MS = 1200;
const WEAR_GAP_MS = 8000;

// Group -> clip ids. Keep this in step with narration/guide-lines.json.
const CLIPS = {
  // Every welcome line says "twirl", and she no longer turns (owner 2026-12-23): the
  // welcome stays silent until new lines are rendered (narration/replacement-lines-1223.md).
  welcome: [],
  'tab-dresses': ['tab-dresses-1', 'tab-dresses-2'],
  'tab-hair': ['tab-hair-1', 'tab-hair-2'],
  'tab-crowns': ['tab-crowns-1', 'tab-crowns-2'],
  'tab-jewels': ['tab-jewels-1', 'tab-jewels-2'],
  'tab-wings': ['tab-wings-1', 'tab-wings-2'],
  'tab-wands': ['tab-wands-1', 'tab-wands-2'],
  'tab-stages': ['tab-stages-1'], // tab-stages-2 says "twirl"
  wear: ['wear-1', 'wear-2', 'wear-3', 'wear-4', 'wear-5', 'wear-6', 'wear-7', 'wear-8', 'wear-9', 'wear-10'],
  'wear-crown-butterfly': ['wear-crown-butterfly-1', 'wear-crown-butterfly-2', 'wear-crown-butterfly-3', 'wear-crown-butterfly-4'],
  'wear-wand': ['wear-wand-1', 'wear-wand-2'],
  'wear-wings': ['wear-wings-1', 'wear-wings-2'],
  'wear-dress': ['wear-dress-1', 'wear-dress-2'], // wear-dress-3 says "twirling"
  show: [], // both say "twirl" or "spin": Show plays its fanfare alone
  magic: ['magic-1', 'magic-2'],
};

// Rendered lines that say "twirl" or "spin" and so are no longer played (owner
// 2026-12-23: she is a flat picture and never turns). They still ship; the proposed
// replacements are in narration/replacement-lines-1223.md.
export const RETIRED = ['welcome-1', 'welcome-2', 'welcome-3', 'tab-stages-2', 'wear-dress-3', 'show-1', 'show-2'];

// On-screen words, lower case, trailing punctuation removed. A guide line that already
// speaks for that tap is left in charge (say / sayTab); these play when it does not.
const LABEL_DIR = 'assets/voice/v1218';
const LABEL_IDS = {
  'dresses': 'dresses-2e129c',
  'hair': 'hair-e5be3c',
  'crowns': 'crowns-769c17',
  'jewels': 'jewels-4d2c6c',
  'wings': 'wings-daaf17',
  'wands': 'wands-d060f3',
  'stages': 'stages-c1d33a',
  'all': 'all-6a7208',
  'princess': 'princess-ec65a7',
  'idol': 'idol-711587',
  'everyday': 'everyday-bdcc12',
  'magical': 'magical-1265b5',
  'undo': 'undo-39fc72',
  'start over': 'start-over-51dd91',
  'show': 'show-d97d1e',
  'album': 'album-dfb4c9',
  'wear': 'wear-94433a',
  'hold': 'hold-3bd328',
  'hana': 'hana-abc560',
  'yuna': 'yuna-a75f0d',
  'mina': 'mina-6e6700',
  'rina': 'rina-972cd0',
  'sora': 'sora-6a553a',
  'lily': 'lily-89a254',
  'hana two-tone': 'hana-two-tone-b29992',
  'mina black': 'mina-black-cfcd4f',
  'full coord': 'full-coord-996885',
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
  // A muted element is the unlock gesture below, not a line the child can hear.
  if (audio && !audio.muted && !audio.paused && !audio.ended) return false;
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

function playClip(id, dir) {
  const el = element();
  if (!el) return false;
  const token = ++tokenN;
  try {
    el.pause();
    el.muted = false;
    el._token = 0;
    el.src = `${dir || CLIP}/${id}.m4a`;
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

// iPadOS Safari rejects play() on a clip that starts after the tap (the show card,
// a pose change) unless this same element has already played inside a gesture.
function bless() {
  const el = element();
  if (!el || el._blessed) return;
  el._blessed = true;
  window.removeEventListener('pointerdown', bless, true);
  window.removeEventListener('touchend', bless, true);
  el.muted = true;
  if (!el.src) el.src = `${CLIP}/welcome-1.m4a`;
  try {
    const pending = el.play();
    const finish = () => {
      if (!el._token) { try { el.pause(); } catch (e) { /* unlock only */ } }
      if (!playing) el.muted = false;
    };
    if (pending && typeof pending.then === 'function') pending.then(finish, finish);
    else finish();
  } catch (e) {
    el.muted = false;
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
  window.addEventListener('pointerdown', bless, true);
  window.addEventListener('touchend', bless, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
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
  if (!enabled || tabId == null || tabId === '') return false;
  const key = String(tabId);
  if (seenTabs.has(key)) return false;
  if (!CLIPS[`tab-${key}`]) return false;
  if (!canStart(false)) return false;
  seenTabs.add(key);
  return !!say(`tab-${key}`);
}

export function sayWear(item) {
  if (!enabled || !item) return;
  const now = performance.now();
  if (now - lastWearAt < WEAR_GAP_MS) return;
  if (Math.random() >= 1 / 3) return;
  if (say(wearGroup(item))) lastWearAt = now;
}

function normWords(text) {
  return String(text || '').replace(/[\u2026.!?]+$/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

// The word on a tab, chip, button, doll or photo card. Missing clip: silence.
export function sayWords(text) {
  if (!enabled) return false;
  const id = LABEL_IDS[normWords(text)];
  if (!id) return false;
  if (!canStart(false)) return false;
  return playClip(id, LABEL_DIR);
}
