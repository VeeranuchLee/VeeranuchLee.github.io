/* app.js — the screen and all handling. */
import * as track from './track.js?v=867af9430-20261230190818';
import { createScene } from './scene.js?v=867af9430-20261230190818';
import { createSim } from './marbles.js?v=867af9430-20261230190818';
import { createSound } from './sound.js?v=867af9430-20261230190818';
import { createShelf } from './shelf.js?v=867af9430-20261230190818';
import { choices, toward, arrows, works } from './helper.js?v=867af9430-20261230190818';

const KEY_BUILD = 'marblelab.build.v1';
const KEY_DREW = 'marblelab.drew.v1';
const TRAY = ['FUNNEL', 'SPIRAL', 'DROP', 'SPLIT', 'BASKET']; // the track itself is drawn on the board
const LABELS = { DROP: 'Tube', FUNNEL: 'Funnel', SPIRAL: 'Spiral', SPLIT: 'Two ways', BASKET: 'Finish' };
const FIRST = `MR1
START 0 2 8 E
SLOPE 1 2 8 E
FUNNEL 2 2 7 E
`;
const endKey = (e) => `${e.x}|${e.z}|${e.level}|${e.dir}`;

const $ = (s) => document.querySelector(s);
const canvas = $('#ml-canvas');
const scene3 = createScene(canvas);
const sound = createSound();

let game = track.newGame();
let chosen = null;            // chosen open end (key)
let selectedId = null;        // piece chosen for its little menu
let showing = false;          // the hand shows how to draw, until she touches the board
let clearArmed = 0;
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
let booted = false;
if (saved) {
  const d = track.decode(saved);
  if (d.ok) { game = track.newGame(d.build); booted = true; }
}
if (!booted) game = track.newGame(track.decode(FIRST).build);
showing = !SafeStorage.local.getItem(KEY_DREW);

/* --- tray snapshots ---------------------------------------------------------- */

const trayEl = $('#ml-tray');
const buttons = new Map();
const newBtn = $('#ml-new'), magicBtn = $('#ml-magic');
requestAnimationFrame(() => {
  for (const t of TRAY) {
    const b = document.createElement('button'), word = document.createElement('span');
    b.className = 'ml-slot'; b.type = 'button'; b.dataset.piece = t;
    const img = document.createElement('img');
    img.alt = ''; img.src = scene3.snapshot(t);
    word.className = 'ml-word'; word.textContent = LABELS[t];
    b.append(img, word);
    b.addEventListener('click', () => trayTap(t, b));
    trayEl.insertBefore(b, magicBtn);
    buttons.set(t, b);
  }
  refresh();
  layout();
});

/* --- build state <-> view ------------------------------------------------------ */

function ends() { return track.openEnds(game.build).filter((e) => e.fits); } // an end over the edge or against a track takes nothing, so it is not offered
const theEnd = () => ends().find((x) => endKey(x) === chosen);

function syncTray(es) {
  const e = es.find((x) => endKey(x) === chosen), done = !es.length;
  for (const [t, b] of buttons) { b.hidden = done; b.classList.toggle('is-pale', !works(game.build, t, e)); }
  newBtn.hidden = !done;
  magicBtn.hidden = done;
}

function refresh(keepChosen = true) {
  const es = ends();
  if (!keepChosen || !es.some((e) => endKey(e) === chosen)) chosen = es.length ? endKey(es[0]) : null;
  scene3.setBuild(game.build, es, theEnd(), (e) => arrows(game.build, e));
  syncTray(es);
  $('#ml-undo').disabled = !game.past.length;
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

/* --- special pieces: one tap puts it at the glowing end ------------------------------ */

function trayTap(type, btn) {
  const e = theEnd();
  if (!works(game.build, type, e)) {
    btn.classList.add('is-shake');
    setTimeout(() => btn.classList.remove('is-shake'), 350);
    sound.shake();
    return;
  }
  stopMagic();
  const next = track.place(game.build, type, e);
  sound.click();
  applyEdit(next, new Set(), next.pieces.at(-1).id);
  roll();
}

/* Every change answers at once: a marble rolls to it. A finished track gets three. */
function roll() { for (let i = ends().length ? 1 : 3; i > 0 && sim.count() < 6; i--) sim.drop(); }

/* Surprise: the toy builds on by itself to the finish, piece by piece. */
let magic = 0;
function stopMagic() { clearTimeout(magic); magic = 0; }
magicBtn.addEventListener('click', () => {
  if (magic) return;
  const before = game;
  const step = () => {
    const e = theEnd(), list = e ? choices(game.build, e) : [];
    if (!list.length) { magic = 0; game = track.commit(before, game.build); refresh(); roll(); return; }
    const next = track.place(game.build, list[Math.floor(Math.random() * list.length)], e);
    sound.click();
    applyEdit(next, new Set(), next.pieces.at(-1).id);
    game = { ...game, past: before.past };
    magic = setTimeout(step, 170);
  };
  step();
});

/* --- the board: draw the track, turn the board, touch a piece -------------------------- */

const V = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
let touch = null;             // { id, kind: 'draw' | 'turn', ... }

function lay(end, dir) {      // one piece of track from this end towards dir
  const t = toward(game.build, end, dir);
  if (!t) return false;
  sound.click();
  applyEdit(t.build, new Set(), t.build.pieces.at(-1).id);
  return true;
}
function drawTo(px, py) {     // the track follows the finger, cell by cell
  for (let n = 0; n < 16; n++) {
    const e = ends().find((x) => endKey(x) === chosen);
    if (!e || (touch.fromId && e.fromId !== touch.fromId)) return;
    const g = scene3.screenToGround(px, py, e.level * 0.5 + 0.74); // the height of the track there
    if (!g) return;
    const dx = g[0] - e.x, dz = g[2] - e.z;
    const on = V[e.dir], side = Math.abs(on[0] ? dz : dx), ahead = dx * on[0] + dz * on[1];
    if (ahead < 0.55 && side < 0.72) return;                       // still over this cell; a shaky finger does not turn it
    const want = Math.abs(dx) >= Math.abs(dz) ? [dx > 0 ? 'E' : 'W', dz > 0 ? 'S' : 'N'] : [dz > 0 ? 'S' : 'N', dx > 0 ? 'E' : 'W'];
    const minor = Math.min(Math.abs(dx), Math.abs(dz)) >= 0.55;
    if (!lay(e, want[0]) && !(minor && lay(e, want[1]))) return;
    touch.fromId = game.build.pieces.at(-1).id;
    touch.laid++;
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (touch || (e.pointerType === 'mouse' && e.button !== 0)) return; // one finger works, the rest rest
  stopHand();
  const pad = scene3.padAt(e.clientX, e.clientY);
  touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, kind: pad ? 'draw' : 'turn', before: game, laid: 0, pad };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
  if (!pad) return;
  stopMagic();
  if (selectedId) hidePieceMenu();
  chosen = pad.key;
  scene3.hold(true);
  if (lay(pad.end, pad.dir)) { touch.laid = 1; touch.fromId = game.build.pieces.at(-1).id; }
});
canvas.addEventListener('pointermove', (e) => {
  if (!touch || e.pointerId !== touch.id) return;
  if (!touch.moved && Math.hypot(e.clientX - touch.x0, e.clientY - touch.y0) > 10) touch.moved = true;
  if (!touch.moved) return;
  if (touch.kind === 'draw') drawTo(e.clientX, e.clientY);
  else { scene3.orbit(e.clientX - touch.x, e.clientY - touch.y); if (!menuEl.hidden) placeMenu(); }
  touch.x = e.clientX; touch.y = e.clientY;
});
function lift(e) {
  if (!touch || e.pointerId !== touch.id) return;
  const t = touch; touch = null;
  if (t.kind === 'draw') {
    scene3.hold(false);
    if (t.laid) { game = track.commit(t.before, game.build); refresh(); SafeStorage.local.setItem(KEY_DREW, '1'); roll(); } // one stroke, one Undo
    return;
  }
  if (t.moved || e.type === 'pointercancel') return;
  const hit = scene3.pick(e.clientX, e.clientY);
  if (hit && hit.kind === 'ring') { chosen = hit.key; scene3.setChosen(chosen); syncTray(ends()); sound.tock(); return; }
  if (hit && hit.kind === 'piece' && game.build.pieces.find((p) => p.id === hit.id)?.type !== 'START') {
    selectedId = selectedId === hit.id ? null : hit.id;
    if (selectedId) { sound.tock(); showPieceMenu(); } else hidePieceMenu();
  } else hidePieceMenu();
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);

/* The hand: draws along the arrows, lets go, waits, and does it again. Gone at her first touch. */
const handEl = $('#ml-hand');
let handT = 0;
function stopHand() { showing = false; handEl.hidden = true; }
function moveHand(dt) {
  if (!showing || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const e = theEnd(); if (!e) return;
  handT = (handT + dt) % 3.4;
  const v = V[e.dir], k = Math.min(1, Math.max(0, (handT - 0.5) / 1.6)) * 2.1 + 0.78;
  const p = scene3.project([e.x + v[0] * k, e.level * 0.5 + 0.1, e.z + v[1] * k]);
  handEl.hidden = handT > 2.6;
  handEl.style.transform = `translate(${p[0] - 22}px, ${p[1] - 4}px) scale(${handT < 0.5 ? 1.12 - handT * 0.24 : 1})`;
}

const menuEl = $('#ml-piece-menu');
function showPieceMenu() {
  const p = game.build.pieces.find((q) => q.id === selectedId);
  if (!p) { hidePieceMenu(); return; }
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

$('#ml-piece-remove').addEventListener('click', () => {
  if (selectedId == null) return;
  const id = selectedId;
  hidePieceMenu();
  sound.click();
  applyEdit(track.remove(game.build, id), new Set([id]));
});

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

$('#ml-undo').addEventListener('click', () => { stopMagic(); game = track.undo(game); sim.resetAfterEdit(new Set()); refresh(); });
for (const [id, a] of [['#ml-turnL', -Math.PI / 4], ['#ml-turnR', Math.PI / 4]]) $(id).addEventListener('click', () => { stopHand(); hidePieceMenu(); scene3.turnBy(a); sound.tock(); });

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
  stopMagic();
  const pieces = [{ id: 1, type: 'START', x: 0, z: 2, level: 8, dir: 'E' }]; // mid-board: room to build every way
  sim.clearAll();
  sound.click();
  applyEdit({ pieces, seq: 2 });
}
newBtn.addEventListener('click', newTrack); // undo brings the old track back
const soundBtn = $('#toy-sound');
soundBtn.addEventListener('click', () => {
  const on = sound.toggle();
  soundBtn.classList.toggle('is-off', !on);
  soundBtn.setAttribute('aria-pressed', String(on));
});
soundBtn.classList.toggle('is-off', !sound.enabled);
soundBtn.setAttribute('aria-pressed', String(sound.enabled));

/* --- my tracks: keep this one, or open one she kept ------------------------------------ */

const shelf = createShelf(SafeStorage.local), shelfEl = $('#ml-shelf'), listEl = $('#ml-shelf-list');
const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let shelfPic = '';

function button(cls, label, go) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label);
  b.addEventListener('click', go);
  return b;
}
function drawShelf(newest = 0) {
  const code = track.encode(game.build), list = shelf.list(), kept = list.some((t) => t.code === code), full = shelf.full();
  listEl.textContent = '';
  const first = button('ml-card is-now', full ? 'The shelf is full' : 'Save this track', () => {
    if (shelf.keep(code, shelfPic) === 'kept') { sound.chime(); drawShelf(shelf.list()[0].id); } else sound.shake();
  });
  first.id = 'ml-keep'; first.disabled = full;
  const pic = document.createElement('img'), word = document.createElement('span');
  pic.alt = ''; pic.src = shelfPic; word.className = 'ml-card-word';
  word.textContent = full ? 'Shelf is full' : 'Save this one';
  first.append(pic, word); if (!kept) listEl.append(first); // a saved track is on the shelf already, marked green
  list.forEach((t, i) => {
    const cell = document.createElement('div'); cell.className = 'ml-cell' + (t.id === newest ? ' is-new' : '') + (t.code === code ? ' is-here' : ''); cell.dataset.track = t.id;
    const open = button('ml-card', `Open track ${list.length - i}`, () => {
      const d = track.decode(t.code);
      if (!d.ok) return;
      closeShelf(); stopMagic(); stopHand(); sim.clearAll(); sound.click();
      if (t.code !== track.encode(game.build)) applyEdit(d.build); // Undo brings the other track back
      roll();
    });
    const img = document.createElement('img'), n = document.createElement('span');
    img.alt = ''; img.src = t.pic; n.className = 'ml-card-word'; n.textContent = t.code === code ? 'This one' : 'Open';
    open.append(img, n);
    const bin = button('ml-bin', 'Take this track off the shelf', () => { // asks once: the first tap only turns it red
      if (!bin.classList.contains('is-armed')) {
        bin.classList.add('is-armed'); bin.lastChild.textContent = 'Sure?'; sound.tock();
        setTimeout(() => { if (bin.isConnected) { bin.classList.remove('is-armed'); bin.lastChild.textContent = ''; } }, 3000);
        return;
      }
      shelf.remove(t.id); sound.oops(); drawShelf();
    });
    bin.innerHTML = BIN + '<span></span>';
    cell.append(open, bin); listEl.append(cell);
  });
}
function openShelf() {
  if (touch) return;
  stopMagic(); stopHand(); hidePieceMenu();
  shelfPic = scene3.photo();
  drawShelf(); shelfEl.hidden = false; listEl.scrollTop = 0; sound.tock();
  $('#ml-shelf-close').focus({ preventScroll: true });
}
function closeShelf() { shelfEl.hidden = true; }
$('#ml-shelf-open').addEventListener('click', openShelf);
$('#ml-shelf-close').addEventListener('click', () => { closeShelf(); sound.tock(); });
shelfEl.addEventListener('click', (e) => { if (e.target === shelfEl) closeShelf(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeShelf(); });

/* --- resize / loop ------------------------------------------------------------------ */

function layout() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  scene3.setMargins({
    top: 34, bottom: trayEl.offsetHeight + 10, left: innerWidth > innerHeight ? 104 : 14, right: innerWidth > innerHeight ? 112 : 84,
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
  moveHand(dt);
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
  pads: () => scene3.padSpots(),
  yaw: () => scene3.yaw,
  spot: (x, z, level) => scene3.project([x, level * 0.5 + 0.12, z]),
  drop: () => { sim.drop(); return sim.count(); },
  step: (s) => sim.step(s),
  state: () => ({
    pieces: game.build.pieces.length,
    marbles: sim.count(),
    chosen,
    canUndo: game.past.length > 0,
    canRedo: game.future.length > 0,
    ends: ends().length,
    past: game.past.length,
    showing,
  }),
};
