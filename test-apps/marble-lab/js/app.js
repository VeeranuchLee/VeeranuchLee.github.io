/* app.js — the screen and all handling. */
import * as track from './track.js?v=a063c83cd-20261230135218';
import { createScene } from './scene.js?v=a063c83cd-20261230135218';
import { createSim } from './marbles.js?v=a063c83cd-20261230135218';
import { createSound } from './sound.js?v=a063c83cd-20261230135218';
import { choices } from './helper.js?v=a063c83cd-20261230135218';

const KEY_BUILD = 'marblelab.build.v1';
const KEY_SEEN = 'marblelab.visited.v1';
const KEY_ALL = 'marblelab.allpieces.v1';
const TRAY = ['STRAIGHT', 'LEFT', 'RIGHT', 'SLOPE', 'DROP', 'FUNNEL', 'SPIRAL', 'SPLIT', 'BASKET'];
const LABELS = { START: 'Start', STRAIGHT: 'Straight', LEFT: 'Curve left', RIGHT: 'Curve right', SLOPE: 'Slope', DROP: 'Drop tube', FUNNEL: 'Funnel', SPIRAL: 'Spiral', SPLIT: 'Splitter', BASKET: 'Basket' };
const TUTORIAL = `MR1
START 1 5 9 E
STRAIGHT 2 5 9 E
SLOPE 3 5 9 E
LEFT 4 5 8 E
FUNNEL 4 4 8 N
LEFT 4 3 7 N
SLOPE 3 3 7 W
SPIRAL 2 3 6 W
RIGHT 1 3 4 W
SLOPE 1 2 4 N
RIGHT 1 1 3 N
FUNNEL 2 1 3 E
STRAIGHT 3 1 2 E
SPLIT 4 1 2 E
RIGHT 4 0 1 N
SLOPE 5 0 1 E
STRAIGHT 6 0 0 E
BASKET 7 0 0 E
LEFT 4 2 1 S
SLOPE 5 2 1 E
BASKET 7 2 0 E
`;
const MISSING = { x: 6, z: 2, level: 0, dir: 'E' };   // the one gap: STRAIGHT
const endKey = (e) => `${e.x}|${e.z}|${e.level}|${e.dir}`;

const $ = (s) => document.querySelector(s);
const canvas = $('#ml-canvas');
const scene3 = createScene(canvas);
const sound = createSound();

let game = track.newGame();
let chosen = null;            // chosen open end (key)
let selectedId = null;        // piece chosen for its little menu
let tutorial = false;
let clearArmed = 0;
let allPieces = SafeStorage.local.getItem(KEY_ALL) === '1'; // the older child's switch: every piece, fitting or not
const offers = new Map();     // end + build -> the pieces offered there, so they never change under her finger

const sim = createSim({
  getBuild: () => game.build,
  onEvent(kind, payload, strength) {
    if (kind === 'piece') sound.tock();
    else if (kind === 'tube') sound.tube();
    else if (kind === 'bounce') sound.bounce(strength);
    else if (kind === 'oops') sound.oops();
    else if (kind === 'open') { /* the fall itself is the message */ }
    else if (kind === 'basket') {
      sound.chime();
      const p = payload;
      scene3.basketPop(p.id);
      scene3.stars([p.x, p.level * 0.5, p.z]);
    }
  },
});

/* --- boot ------------------------------------------------------------------ */

const saved = SafeStorage.local.getItem(KEY_BUILD);
const seen = SafeStorage.local.getItem(KEY_SEEN);
let booted = false;
if (saved) {
  const d = track.decode(saved);
  if (d.ok) { game = track.newGame(d.build); booted = true; }
}
if (!booted) {
  const d = track.decode(TUTORIAL);
  game = track.newGame(d.build);
  tutorial = !seen;
  if (tutorial) SafeStorage.local.setItem(KEY_SEEN, '1');
}

/* --- tray snapshots ---------------------------------------------------------- */

const trayEl = $('#ml-tray');
const buttons = new Map();
const newBtn = $('#ml-new'), allBtn = $('#ml-all');
requestAnimationFrame(() => {
  for (const t of TRAY) {
    const b = document.createElement('button');
    b.className = 'ml-slot';
    b.type = 'button';
    b.setAttribute('aria-label', LABELS[t]);
    const img = document.createElement('img');
    img.alt = '';
    img.src = scene3.snapshot(t);
    b.appendChild(img);
    b.addEventListener('pointerdown', (e) => onTrayPointerDown(e, t, b));
    trayEl.insertBefore(b, allBtn);
    buttons.set(t, b);
  }
  refresh();
});

/* --- build state <-> view ------------------------------------------------------ */

function ends() { return track.openEnds(game.build).filter((e) => e.fits); } // an end over the edge or against a track takes nothing, so it is not offered

/* Three pieces, and each of them works (helper.js). */
function offered(e) {
  if (!e) return [];
  const k = track.encode(game.build) + endKey(e);
  if (!offers.has(k)) { if (offers.size > 200) offers.clear(); offers.set(k, choices(game.build, e)); }
  return offers.get(k);
}

function syncTray(es) {
  const e = es.find((x) => endKey(x) === chosen);
  const three = offered(e);
  const done = !es.length;
  for (const [t, b] of buttons) {
    const fits = Boolean(e) && track.canPlace(game.build, t, e);
    b.hidden = done || !(allPieces || three.includes(t));
    b.classList.toggle('is-pale', !fits);
    b.classList.toggle('is-hint', Boolean(tutorial && t === 'STRAIGHT' && chosen === endKey(MISSING)));
  }
  trayEl.classList.toggle('is-few', !allPieces || done);
  newBtn.hidden = !done;
  allBtn.hidden = done;
  allBtn.setAttribute('aria-pressed', String(allPieces));
}

function refresh(keepChosen = true) {
  const es = ends();
  const prev = chosen;
  if (!keepChosen || !es.some((e) => endKey(e) === chosen)) chosen = es.length ? endKey(es[0]) : null;
  else if (tutorial && es.some((e) => endKey(e) === endKey(MISSING))) chosen = endKey(MISSING);
  if (tutorial && prev && prev !== chosen && !es.some((e) => endKey(e) === endKey(MISSING))) {
    tutorial = false; // the gap was filled: roll one marble all the way
    sim.drop(); // marble 1 goes left
    sim.drop(); // marble 2 goes through the gap she filled
  }
  scene3.setBuild(game.build, es, es.find((e) => endKey(e) === chosen));
  syncTray(es);
  $('#ml-undo').disabled = !game.past.length;
  $('#ml-undo').classList.toggle('is-nudge', !es.length && !game.build.pieces.some((p) => p.type === 'BASKET'));
  hidePieceMenu();
  save();
}

function save() {
  SafeStorage.local.setItem(KEY_BUILD, track.encode(game.build));
}

function applyEdit(newBuild, removedIds = new Set(), placedId = null) {
  game = track.commit(game, newBuild);
  sim.resetAfterEdit(removedIds);
  sound.resetChime();
  const next = placedId !== null && ends().find((e) => e.fromId === placedId); // carry on from the piece just placed
  if (next) { chosen = endKey(next); refresh(true); } else refresh(false);
}

/* --- tray: tap to place, drag to anywhere ---------------------------------------- */

let drag = null;

function onTrayPointerDown(e, type, btn) {
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();
  drag = { type, btn, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
  btn.setPointerCapture(e.pointerId);
}
window.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 12) {
    drag.moved = true;
    drag.btn.classList.add('is-lifted');
  }
  if (!drag.moved) return;
  const ground = scene3.screenToGround(e.clientX, e.clientY - 90, 1.2);
  if (ground) scene3.setGhost(drag.type, [ground[0], ground[1], ground[2], chosenDirFor(drag.type)]);
  drag.near = nearestEndWithin(e.clientX, e.clientY, 90);
  scene3.setChosen(drag.near ? endKey(drag.near) : chosen);
});
window.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const { type, moved, near, btn } = drag;
  drag.btn.classList.remove('is-lifted');
  scene3.setGhost(null);
  drag = null;
  if (moved) {
    if (near) placeAt(near, type);
    else sound.shake();
  } else {
    trayTap(type, btn);
  }
});
window.addEventListener('pointercancel', () => {
  if (drag) { drag.btn.classList.remove('is-lifted'); scene3.setGhost(null); drag = null; }
});

function chosenDirFor(type) {
  const e = ends().find((x) => endKey(x) === chosen);
  return e ? e.dir : 'E';
}

function nearestEndWithin(px, py, maxPx) {
  let best = null, bd = maxPx;
  for (const e of ends()) {
    const from = game.build.pieces.find((p) => p.id === e.fromId);
    if (!from) continue;
    const tip = track.samplePath(from, e.exit).points.at(-1);
    const sp = scene3.project(tip);
    const d = Math.hypot(sp[0] - px, sp[1] - py);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function trayTap(type, btn) {
  const e = ends().find((x) => endKey(x) === chosen);
  if (selectedId) { // chosen piece: tapping a tray piece swaps it
    const p = game.build.pieces.find((q) => q.id === selectedId);
    if (p) {
      const next = track.swap(game.build, selectedId, type);
      if (next !== game.build) { sound.click(); applyEdit(next, new Set([p.id])); return; }
    }
  }
  if (!e || !track.canPlace(game.build, type, e)) {
    btn.classList.add('is-shake');
    setTimeout(() => btn.classList.remove('is-shake'), 350);
    sound.shake();
    return;
  }
  placeAt(e, type);
}

function placeAt(end, type) {
  const next = track.place(game.build, type, end);
  if (next === game.build) { sound.shake(); return; }
  sound.click();
  const wasTutorial = tutorial;
  applyEdit(next, new Set(), next.pieces.at(-1).id);
  // Every piece answers at once: a marble rolls to it. A finished track gets three.
  if (!wasTutorial) for (let i = ends().length ? 1 : 3; i > 0 && sim.count() < 6; i--) sim.drop();
}

/* --- canvas taps: rings, pieces, piece menu --------------------------------------- */

canvas.addEventListener('pointerdown', (e) => {
  if (drag) return; // a second finger during a drag: the drag owns this gesture
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const hit = scene3.pick(e.clientX, e.clientY);
  if (!hit) { if (selectedId) { selectedId = null; hidePieceMenu(); scene3.markDirty(); } return; }
  if (hit.kind === 'ring') {
    chosen = hit.key;
    scene3.setChosen(chosen);
    syncTray(ends());
    sound.tock();
    return;
  }
  if (hit.kind === 'piece') {
    selectedId = selectedId === hit.id ? null : hit.id;
    if (selectedId) { sound.tock(); showPieceMenu(); } else hidePieceMenu();
    scene3.markDirty();
  }
});

const menuEl = $('#ml-piece-menu');
function showPieceMenu() {
  const p = game.build.pieces.find((q) => q.id === selectedId);
  if (!p) { hidePieceMenu(); return; }
  const canTurn = ['STRAIGHT', 'LEFT', 'RIGHT'].includes(p.type);
  $('#ml-piece-turn').hidden = !canTurn;
  menuEl.hidden = false;
  placeMenu();
}
function placeMenu() {
  const p = game.build.pieces.find((q) => q.id === selectedId);
  if (!p) return;
  const sp = scene3.project([p.x, p.level * 0.5 + 0.9, p.z]);
  menuEl.style.left = Math.max(12, Math.min(innerWidth - 210, sp[0] - 90)) + 'px';
  menuEl.style.top = Math.max(80, sp[1] - 60) + 'px';
}
function hidePieceMenu() { menuEl.hidden = true; selectedId = null; }

$('#ml-piece-turn').addEventListener('click', () => {
  if (selectedId == null) return;
  const next = track.turn(game.build, selectedId);
  if (next !== game.build) { sound.tock(); applyEdit(next, new Set([selectedId])); }
});
$('#ml-piece-remove').addEventListener('click', () => {
  if (selectedId == null) return;
  const id = selectedId;
  hidePieceMenu();
  sound.click();
  applyEdit(track.remove(game.build, id), new Set([id]));
});
$('#ml-piece-close').addEventListener('click', () => { hidePieceMenu(); scene3.markDirty(); });

/* --- side buttons ------------------------------------------------------------------ */

const dropBtn = $('#ml-drop');
let holdTimer = 0, held = false;
dropBtn.addEventListener('pointerdown', (e) => {
  held = false;
  holdTimer = setTimeout(() => { held = true; for (let i = 0; i < 10; i++) sim.drop(); }, 500);
});
const cancelHold = () => { clearTimeout(holdTimer); };
dropBtn.addEventListener('pointerup', () => { cancelHold(); if (!held) sim.drop(); });
dropBtn.addEventListener('pointercancel', cancelHold);
dropBtn.addEventListener('pointerleave', cancelHold);

$('#ml-undo').addEventListener('click', () => { game = track.undo(game); sim.resetAfterEdit(new Set()); refresh(); });
$('#ml-turn').addEventListener('click', () => { scene3.turnNext(); sound.tock(); });

const clearBtn = $('#ml-clear');
clearBtn.addEventListener('click', () => {
  const now = performance.now();
  if (now - clearArmed > 3000) {
    clearArmed = now;
    clearBtn.classList.add('is-armed');
    setTimeout(() => clearBtn.classList.remove('is-armed'), 3000);
    return;
  }
  clearArmed = 0;
  clearBtn.classList.remove('is-armed');
  newTrack();
});

function newTrack() {
  tutorial = false;
  const pieces = [{ id: 1, type: 'START', x: 0, z: 2, level: 8, dir: 'E' }]; // mid-board: room to build every way
  sim.clearAll();
  sound.click();
  applyEdit({ pieces, seq: 2 });
}
newBtn.addEventListener('click', newTrack); // undo brings the old track back
allBtn.addEventListener('click', () => {
  allPieces = !allPieces;
  SafeStorage.local.setItem(KEY_ALL, allPieces ? '1' : '0');
  sound.tock();
  syncTray(ends());
  layout();
});

const soundBtn = $('#toy-sound');
soundBtn.addEventListener('click', () => {
  const on = sound.toggle();
  soundBtn.classList.toggle('is-off', !on);
  soundBtn.setAttribute('aria-pressed', String(on));
});
soundBtn.classList.toggle('is-off', !sound.enabled);
soundBtn.setAttribute('aria-pressed', String(sound.enabled));

/* --- resize / loop ------------------------------------------------------------------ */

function layout() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  scene3.setMargins({
    top: 40, bottom: trayEl.offsetHeight + 14, left: 24, right: 124,
  });
  scene3.resize(w, h);
  if (!menuEl.hidden) placeMenu();
}
addEventListener('resize', layout);
new ResizeObserver(layout).observe(document.body);

let last = performance.now(), rollingOn = false, hadMarbles = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  sim.step(dt);
  const active = sim.active();
  if (sim.count() || hadMarbles) scene3.syncMarbles(sim.list());
  hadMarbles = sim.count() > 0;
  if (active && !document.hidden) {
    const speeds = sim.list();
    sound.rolling(Math.max(0, ...speeds.map((m) => Math.min(1, m.speed / 4))));
    rollingOn = true;
  } else if (rollingOn) { sound.stopRolling(); rollingOn = false; }
  scene3.update(dt, active);
  requestAnimationFrame(frame);
}

refresh();
layout();
requestAnimationFrame(frame);

/* --- test hook ----------------------------------------------------------------------- */

window.__marble = {
  build: () => game.build.pieces.map((p) => ({ ...p })),
  code: () => track.encode(game.build),
  load(text) {
    const d = track.decode(text);
    if (!d.ok) return d;
    applyEdit(d.build);
    return { ok: true };
  },
  ring: () => { const e = ends().find((x) => endKey(x) === chosen); if (!e) return null; const f = game.build.pieces.find((p) => p.id === e.fromId); return scene3.project(track.samplePath(f, e.exit).points.at(-1)); },
  drop: () => { sim.drop(); return sim.count(); },
  step: (s) => sim.step(s),
  state: () => ({
    pieces: game.build.pieces.length,
    marbles: sim.count(),
    chosen,
    canUndo: game.past.length > 0,
    canRedo: game.future.length > 0,
    ends: ends().length,
  }),
};
