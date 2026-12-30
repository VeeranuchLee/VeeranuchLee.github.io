/* Hair Salon -- the screen (Worker C): stage, doll, hair, tools, trays, history, save.
   Uses, and only uses, the agreed pieces:
     scene.js   createStage(THREE, canvas) -> { renderer, scene, camera, spinner, resize, render, setSalon }
     doll.js    createDoll(THREE, { loadTexture, onReady }) -> { object, setEyes }
     hair.js    class Hair (styles, colour, cut, grow, sway, pick, anchor, cutPieces, state)
     style.js   STYLES
     colours.js COLOURS ({ name, label, base, light, dark, tip? })
     clips.js   CLIPS + makeClip(THREE, name)
     sound.js   sound { enabled, setEnabled, unlock, snip, brush, pop, chime }
   Assumptions the interface left open (written down so a fix is one line):
   - pick/sway work in WORLD space (a Raycaster is world space); anchor is documented as
     group space, so placed clips are parented to hair.object and re-posed from anchor().
   - cutPieces(lock, frac) is called BEFORE cutAt (it builds the piece from the still-long
     lock) and returns an unparented Object3D posed like hair.object's space; the spinner
     is hair.object's parent with an identity transform, so the piece is dropped there.
   - The bars and trays are normal-flow grid rows, so the canvas already is the free area
     and stage.resize gets 0/0 insets. */
import * as THREE from '../vendor/three.module.min.js?v=8d5ee62a1-20261230212355';
import { createStage } from './scene.js?v=8d5ee62a1-20261230212355';
import { createDoll } from './doll.js?v=8d5ee62a1-20261230212355';
import { Hair } from './hair.js?v=8d5ee62a1-20261230212355';
import { STYLES } from './style.js?v=8d5ee62a1-20261230212355';
import { COLOURS } from './colours.js?v=8d5ee62a1-20261230212355';
import { CLIPS, makeClip } from './clips.js?v=8d5ee62a1-20261230212355';
import { sound } from './sound.js?v=8d5ee62a1-20261230212355';

/* ---------- small shared bits ---------- */
const store = typeof SafeStorage !== 'undefined' && SafeStorage && SafeStorage.local
  ? SafeStorage.local : { getItem: () => null, setItem: () => false, removeItem: () => false };
const KEY = 'hair-salon-look-v2';
const SKEY = 'hair-salon-settings-v2';
const UNDO_MAX = 40;                       // whole states, as asked
const HEADWEAR = new Set(['headband', 'tiara']); // crown pieces: origin at the head centre
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduceMotion = () => (window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)').matches : false);

/* ---------- DOM (every id used once) ---------- */
const canvas = document.getElementById('view');
const stageEl = document.getElementById('stage');
const topbarEl = document.getElementById('topbar');
const dockEl = document.getElementById('dock');
const trayEl = document.getElementById('tray');
const hintEl = document.getElementById('hint');
const peekEl = document.getElementById('peek');
const undoBtn = document.getElementById('undo');
const redoBtn = document.getElementById('redo');
const turnBtns = [document.getElementById('turnL'), document.getElementById('turnR')];
const cutLineEl = document.getElementById('cutLine'), demoEl = document.getElementById('demo'), bladesEl = document.getElementById('blades');
const soundBtn = document.getElementById('soundBtn');
const cameraBtn = document.getElementById('camera');
const toolBtns = {
  brush: document.getElementById('tool-brush'),
  cut: document.getElementById('tool-cut'),
  style: document.getElementById('tool-style'),
  colour: document.getElementById('tool-colour'),
  clips: document.getElementById('tool-clips'),
};

/* ---------- scene, doll, hair ---------- */
let dirty = true;
function markDirty() { dirty = true; }

const stage = createStage(THREE, canvas);
stage.setSalon(true);
stage.onWall = () => markDirty();
const spinner = stage.spinner;

const doll = createDoll(THREE, {
  loadTexture: (url) => new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; resolve(t); }, undefined, reject);
  }),
  onReady: () => markDirty(),
});
spinner.add(doll.object);

const hair = new Hair(THREE, stage.renderer);
spinner.add(hair.object);
const LOCK_COUNT = hair.getState().lengths.length;

/* ---------- picking ---------- */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function setRay(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((cx - r.left) / Math.max(r.width, 1)) * 2 - 1, -((cy - r.top) / Math.max(r.height, 1)) * 2 + 1);
  raycaster.setFromCamera(ndc, stage.camera);
}
function pickHair(cx, cy) { setRay(cx, cy); return hair.pick(raycaster); }

/* ---------- history: 40 whole states ---------- */
const undoStack = [], redoStack = [];
let savePending = true;
function saveSoon() { savePending = true; }
function fullState() {
  const h = hair.getState();
  return {
    style: h.style, colour: h.colour, lengths: h.lengths,
    clips: placements.map((p) => ({ name: p.name, lock: p.lock, t: p.t })),
  };
}
function commit(prev) {
  if (!prev) return;
  undoStack.push(prev);
  if (undoStack.length > UNDO_MAX) undoStack.shift();
  redoStack.length = 0;
  historyChanged();
}
function historyChanged() {
  undoBtn.disabled = undoStack.length === 0;
  redoBtn.disabled = redoStack.length === 0;
  saveSoon();
}
function applyLook(s, instant) {
  if (STYLES.includes(s.style) && COLOURS.some((c) => c.name === s.colour) &&
      Array.isArray(s.lengths) && s.lengths.length === LOCK_COUNT) {
    hair.setState({ style: s.style, colour: s.colour, lengths: s.lengths }, !!instant);
  }
  setPlacements(Array.isArray(s.clips) ? s.clips : []);
  refreshTrayHighlights();
  syncAnchors();
  markDirty();
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(fullState());
  applyLook(undoStack.pop(), false);
  sound.pop();
  historyChanged();
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(fullState());
  applyLook(redoStack.pop(), false);
  sound.pop();
  historyChanged();
}
undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);
function growNow() {
  const lens = hair.getState().lengths;
  if (!lens.length || !hair.canGrow) { sound.pop(); return; }
  commit(fullState());
  hair.grow();
  sound.chime();
  saveSoon();
  markDirty();
}

/* ---------- placed clips: anchored to their lock through every style change ---------- */
const placements = [];                    // { name, lock, t, obj }
function addPlacement(name, lock, t) {
  const obj = makeClip(THREE, name);
  const p = { name, lock, t, obj };
  obj.userData.placementIndex = placements.length;
  placements.push(p);
  hair.object.add(obj);                   // anchor() speaks hair.object's space
  return p;
}
function refreshClipIndices() { placements.forEach((p, i) => { p.obj.userData.placementIndex = i; }); }
function setPlacements(list) {
  while (placements.length) hair.object.remove(placements.pop().obj);
  for (const c of list) {
    if (!c || !CLIPS.includes(c.name)) continue;
    const lock = Number.isInteger(c.lock) && c.lock >= 0 && c.lock < LOCK_COUNT ? c.lock : -1;
    const t = clamp(Number(c.t) >= 0 ? Number(c.t) : 0.1, 0, 1);
    addPlacement(c.name, HEADWEAR.has(c.name) ? -1 : lock, t);
  }
  refreshClipIndices();
}
function removePlacementAt(i) {
  if (i < 0 || i >= placements.length) return;
  commit(fullState());
  hair.object.remove(placements.splice(i, 1)[0].obj);
  refreshClipIndices();
  sound.pop();
  saveSoon();
  markDirty();
}
function syncAnchors() {
  for (const p of placements) {
    if (p.lock >= 0) {
      const a = hair.anchor(p.lock, p.t);
      if (a && a.position && a.quaternion) { p.obj.position.copy(a.position); p.obj.quaternion.copy(a.quaternion); p.obj.scale.setScalar(1.45); continue; }
    }
    p.obj.position.set(0, 0, 0);          // crown pieces: origin at the head centre
    p.obj.quaternion.identity();
  }
}
let armedClip = null;
function placeArmedClip(hit) {
  if (!armedClip) return;
  if (!HEADWEAR.has(armedClip) && !hit) return;
  commit(fullState());
  if (HEADWEAR.has(armedClip)) {          // one crown piece at a time
    for (let i = placements.length - 1; i >= 0; i--)
      if (HEADWEAR.has(placements[i].name)) hair.object.remove(placements.splice(i, 1)[0].obj);
  }
  addPlacement(armedClip, HEADWEAR.has(armedClip) ? -1 : hit.lock, HEADWEAR.has(armedClip) ? 0 : clamp(hit.t, 0.03, 0.95));
  refreshClipIndices();
  syncAnchors();
  sound.pop();
  saveSoon();
  markDirty();
}
function setArmed(name) {
  armedClip = name;
  trayParts.clips.querySelectorAll('[data-clip]').forEach((b) => {
    const on = b.dataset.clip === name;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
function pickPlacedClip(cx, cy) {
  if (!placements.length) return -1;
  setRay(cx, cy);
  const hits = raycaster.intersectObjects(placements.map((p) => p.obj), true);
  if (!hits.length) return -1;
  let o = hits[0].object;
  while (o && o.userData.placementIndex === undefined) o = o.parent;
  return o ? o.userData.placementIndex : -1;
}

/* ---------- cut-off ends fall and fade ---------- */
const falling = [];
function collectMats(root, out) {         // clone so fading a piece never fades the hair
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const clones = ms.map((m) => { const c = m.clone(); c.transparent = true; return c; });
    o.material = Array.isArray(o.material) ? clones : clones[0];
    out.push(...clones);
  });
}
function dropPiece(obj) {
  const mats = [];
  collectMats(obj, mats);
  spinner.add(obj);
  falling.push({ obj, mats, vy: 0.1, vx: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.3) * 0.25,
    spin: (Math.random() - 0.5) * 4, life: 0 });
  while (falling.length > 24) {
    const f = falling.shift();
    spinner.remove(f.obj);
    disposePiece(f);
  }
}
function disposePiece(f) {
  f.obj.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  for (const m of f.mats) m.dispose();
}
function stepFalling(dt) {
  if (!falling.length) return false;
  for (let i = falling.length - 1; i >= 0; i--) {
    const f = falling[i];
    f.life += dt;
    f.vy -= 5.5 * dt;
    f.obj.position.x += f.vx * dt;
    f.obj.position.y += f.vy * dt;
    f.obj.position.z += f.vz * dt;
    f.obj.rotation.z += f.spin * dt;
    const op = Math.max(0, 1 - f.life / 1.05);
    for (const m of f.mats) m.opacity = op;
    if (f.life >= 1.05) { spinner.remove(f.obj); disposePiece(f); falling.splice(i, 1); }
  }
  return true;
}

/* ---------- the cutting line: slide it up or down, then Snip ---------- */
const LINE_LOW = -2.3;
const LINE_AT = { loose: { top: -0.62, short: -0.72, shoulder: -1.32, long: -1.85 },   // a ponytail hangs high behind her
  ponytail: { top: 0.35, short: 0.15, shoulder: -0.15, long: -0.45 }, pigtails: { top: -0.5, short: -0.7, shoulder: -1.0, long: -1.4 } };
const lineAt = () => LINE_AT[hair.getState().style] || LINE_AT.loose;
let lineY = LINE_AT.loose.shoulder;
const vA = new THREE.Vector3();
function lineToScreen() { return (1 - (vA.set(0, lineY, 0.6).project(stage.camera).y + 1) / 2) * stageEl.clientHeight; }
function screenToLine(cy) {
  const r = canvas.getBoundingClientRect();
  vA.set(0, 1 - ((cy - r.top) / Math.max(1, r.height)) * 2, 0.5).unproject(stage.camera);
  const c = stage.camera.position, k = (0.6 - c.z) / (vA.z - c.z);
  return c.y + (vA.y - c.y) * k;
}
function setLine(y) { lineY = clamp(y, LINE_LOW, lineAt().top); cutLineEl.style.top = `${lineToScreen()}px`; if (!demoEl.hidden && demoEl.classList.contains('cut')) demoEl.style.top = cutLineEl.style.top; }
function snipLine() {
  const cuts = [];
  for (let i = 0; i < LOCK_COUNT; i++) { const f = hair.fractionAtHeight(i, lineY); if (f !== null) cuts.push([i, f]); }
  if (!cuts.length) { hint('Her hair is already shorter. Move the line up.'); sound.pop(); return 0; }
  const before = fullState(), every = Math.max(1, Math.ceil(cuts.length / 22));
  cuts.forEach(([i, f], n) => { if (n % every === 0) { const p = hair.cutPieces(i, f); if (p) dropPiece(p); } });
  let any = 0;
  for (const [i, f] of cuts) if (hair.cutAt(i, f, true)) any++;
  if (!any) { hint('That is as short as it goes!'); sound.pop(); return 0; }
  hair.rebuildAll(); syncAnchors();
  commit(before); sound.snip(); setTimeout(() => sound.snip(), 130); saveSoon(); markDirty(); refreshCut();
  return any;
}
/* ---------- little snips: the finger is the scissors, and only what it touches is cut ---------- */
const REACH = 0.17;                                    // about two or three strands
let straight = false, stroke = null;                   // stroke: what one touch has cut so far (one Undo)
function hairInFront(x, y) {                           // null over her face or fringe, where the hair is behind
  const hit = pickHair(x, y); if (!hit) return null;
  const near = raycaster.intersectObjects([doll.object, hair.fringe], true)[0];
  return near && near.distance < raycaster.ray.origin.distanceTo(hit.point) - 0.04 ? null : hit;
}
function snipAt(x, y) {
  const hit = hairInFront(x, y); if (!hit) return 0;
  let n = 0;
  for (const { i, f } of hair.strandsAt(hit.point, REACH)) {
    if (stroke.done.has(i)) continue;                  // one touch cuts a strand once, however the finger wanders
    stroke.done.add(i);
    const piece = hair.cutPieces(i, f);
    if (!hair.cutAt(i, f, true)) continue;
    if (piece) dropPiece(piece);
    n++;
  }
  if (n) { stroke.n += n; hair.rebuildAll(); syncAnchors(); const now = performance.now(); if (now - stroke.heard > 140) { stroke.heard = now; sound.snip(); } markDirty(); }
  return n;
}
function snipAlong(x, y) {                             // a quick finger must not skip strands
  const k = Math.max(1, Math.ceil(Math.hypot(x - lastX, y - lastY) / 12));
  for (let j = 1; j <= k; j++) snipAt(lastX + (x - lastX) * j / k, lastY + (y - lastY) * j / k);
}
function endSnip() {
  if (!stroke) return;
  const s = stroke; stroke = null; bladesEl.hidden = true;
  if (s.n) { commit(s.before); saveSoon(); refreshCut(); } else hint('Touch the hair you want to cut');
}
function showBlades(x, y) { const r = stageEl.getBoundingClientRect(); bladesEl.hidden = false; bladesEl.style.left = `${x - r.left}px`; bladesEl.style.top = `${y - r.top}px`; }
function setStraight(on) {
  straight = on;
  for (const b of trayParts.cut.querySelectorAll('[data-way]')) { const me = (b.dataset.way === 'line') === on; b.classList.toggle('on', me); b.setAttribute('aria-pressed', String(me)); }
  for (const b of trayParts.cut.querySelectorAll('.line-only')) b.hidden = !on;
  cutLineEl.hidden = !on || tool !== 'cut' || clean; refreshCut();
  if (tool !== 'cut') return;
  if (on) { yaw = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; lineY = lineAt().shoulder; }
  requestAnimationFrame(() => requestAnimationFrame(() => { if (on) setLine(lineY); showDemo(on ? 'cut' : 'snips'); }));
  hint(on ? 'Move the line, then tap Snip!' : 'Touch the hair you want to cut');
}
function refreshCut() { const g = document.getElementById('grow'); if (g) g.disabled = !hair.canGrow; }

/* ---------- pointer: brush the hair, move the line, place a clip, or turn her ---------- */
let yaw = 0, yawVel = 0, dragging = false, activePointer = -1;
let lastX = 0, lastY = 0, moved = false, dragMode = 'turn';
let lastBrushAt = 0;
const strokeDir = new THREE.Vector3(), camUp = new THREE.Vector3();
function brushAt(x, y, dx, dy) {
  const hit = pickHair(x, y);
  if (!hit) return;
  strokeDir.setFromMatrixColumn(stage.camera.matrixWorld, 0).multiplyScalar(dx);
  camUp.setFromMatrixColumn(stage.camera.matrixWorld, 1).multiplyScalar(-dy);
  strokeDir.add(camUp);
  if (strokeDir.lengthSq() < 1e-8) return;
  strokeDir.normalize();
  hair.sway(hit.point, strokeDir, clamp(0.3 + Math.hypot(dx, dy) * 0.02, 0.3, 0.9));
  const now = performance.now();
  if (now - lastBrushAt > 120) { lastBrushAt = now; sound.brush(); }
  markDirty();
}
function cancelDrag() {
  endSnip();
  dragging = false;
  activePointer = -1;
}
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) { cancelDrag(); return; }   // a second finger means a pinch: let go
  sound.unlock();
  intro = null; turnTo = null; hideDemo();
  dragging = true; activePointer = e.pointerId; moved = false;
  yawVel = 0; lastX = e.clientX; lastY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* keep going without it */ }
  const hit = pickHair(lastX, lastY);
  if (tool === 'cut') {
    if (straight) { dragMode = 'cut'; setLine(screenToLine(lastY)); }
    else if (hairInFront(lastX, lastY)) { dragMode = 'snip'; stroke = { before: fullState(), done: new Set(), n: 0, heard: 0 }; showBlades(lastX, lastY); snipAt(lastX, lastY); }
    else dragMode = 'turn';                             // beside her hair a drag turns her
  } else if (tool === 'clips') {
    dragMode = 'clip';
  } else {
    dragMode = tool === 'brush' && hit ? 'brush' : 'turn';   // only the brush brushes; any other drag turns her
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || e.pointerId !== activePointer) return;
  const x = e.clientX, y = e.clientY, dx = x - lastX, dy = y - lastY;
  if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
  if (dragMode === 'turn') { yaw += dx * 0.011; yawVel = dx * 0.011; markDirty(); }
  else if (dragMode === 'brush') brushAt(x, y, dx, dy);
  else if (dragMode === 'cut') setLine(screenToLine(y));
  else if (dragMode === 'snip') { showBlades(x, y); snipAlong(x, y); }
  else if (dragMode === 'clip' && moved) { dragMode = 'turn'; }
  lastX = x; lastY = y;
});
canvas.addEventListener('pointerup', (e) => {
  if (!dragging || e.pointerId !== activePointer) return;
  dragging = false; activePointer = -1;
  if (dragMode === 'snip') endSnip();
  else if (dragMode === 'turn' && tool === 'cut' && !moved) hint('Touch the hair you want to cut');
  else if (dragMode === 'cut') {
    /* the line stays where she left it */
  } else if (dragMode === 'clip' && !moved) {
    const placed = pickPlacedClip(lastX, lastY);
    if (placed >= 0) removePlacementAt(placed);  // tap a placed clip to take it away
    else moveLastClip(pickHair(lastX, lastY));   // tap the hair to move the chosen one there
  }
});
canvas.addEventListener('pointercancel', cancelDrag);

/* ---------- tray pictures (inline SVG, readable at 72px) ---------- */
const HAIR_C = '#9a6b4a', HAIR_DK = '#7c5138', SKIN = '#ffd9c9', ACCENT = '#f2619e';
const FACE = `<circle cx="32" cy="27" r="12.5" fill="${SKIN}"/><circle cx="27.6" cy="27.6" r="1.4" fill="#4a3230"/><circle cx="36.4" cy="27.6" r="1.4" fill="#4a3230"/><path d="M29 32.6q3 2.4 6 0" stroke="#cf7b74" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
const DOME = `<path d="M19 27a13 13 0 0 1 26 0c-4-4-8.5-5.6-13-5.6S23 23 19 27z" fill="${HAIR_C}"/>`;
const svg64 = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${body}</svg>`;
const svg24 = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
const STYLE_ICONS = {
  loose: svg64(`<path d="M32 7C20 7 15 16 15.5 26c.4 8-.6 20 1 31h9.5c-1.6-11-.6-22 .4-27 1.8 1.8 3.8 2.8 5.6 2.8s3.8-1 5.6-2.8c1 5 2 16 .4 27h9.6c1.6-11 .6-23 1-31C49 16 44 7 32 7z" fill="${HAIR_C}"/>${FACE}${DOME}`),
  wavy: svg64(`<path d="M32 7C20 7 15 16 16 25c-3 5 1.5 8-1 12s2 6.5 0 10 .8 7.5 2 11h8.5c-2-8-.6-13 .4-17 1.8 1.8 3.8 2.8 5.6 2.8s3.8-1 5.6-2.8c1 4 2.4 9 .4 17H47c1.2-3.5 2-7.5 0-11s2-6-1-10 2-7-1-12C49 16 44 7 32 7z" fill="${HAIR_C}"/>${FACE}${DOME}`),
  curly: svg64(`<path d="M32 7C21 7 16 15 16.5 24h31C47.5 15 43 7 32 7z" fill="${HAIR_C}"/><circle cx="17" cy="31" r="5.6" fill="${HAIR_C}"/><circle cx="19.5" cy="41" r="5.6" fill="${HAIR_C}"/><circle cx="17" cy="51" r="5.6" fill="${HAIR_C}"/><circle cx="47" cy="31" r="5.6" fill="${HAIR_C}"/><circle cx="44.5" cy="41" r="5.6" fill="${HAIR_C}"/><circle cx="47" cy="51" r="5.6" fill="${HAIR_C}"/>${FACE}${DOME}`),
  ponytail: svg64(`<path d="M32 8c-10 0-15 7-15 15h30c0-8-5-15-15-15z" fill="${HAIR_C}"/><path d="M41 12c9 3 11.5 13 9.5 24-1 8 1 14 2 22h-9.5c1.5-8-.5-14 .5-22 1.5-10-.5-19-6-22z" fill="${HAIR_DK}"/><ellipse cx="41.5" cy="13.5" rx="4.2" ry="2.6" fill="${ACCENT}" transform="rotate(24 41.5 13.5)"/>${FACE}${DOME}`),
  pigtails: svg64(`<path d="M32 8c-10 0-15 7-15 15h30c0-8-5-15-15-15z" fill="${HAIR_C}"/><path d="M19 18c-8 1.5-11 10-9.5 20 .7 6-1 12 0 19h8.5c-1-7-.4-12-.4-17 0-6 1-10 4-12z" fill="${HAIR_DK}"/><path d="M45 18c8 1.5 11 10 9.5 20-.7 6 1 12 0 19h-8.5c1-7 .4-12 .4-17 0-6-1-10-4-12z" fill="${HAIR_DK}"/><circle cx="17.6" cy="24.5" r="2.7" fill="${ACCENT}"/><circle cx="46.4" cy="24.5" r="2.7" fill="${ACCENT}"/>${FACE}${DOME}`),
  braid: svg64(`<path d="M32 7C20 7 15 16 15.5 26c.4 8-.6 20 1 31h9.5c-1.6-11-.6-22 .4-27 1.8 1.8 3.8 2.8 5.6 2.8s3.8-1 5.6-2.8c1 5 2 16 .4 27h9.6c1.6-11 .6-23 1-31C49 16 44 7 32 7z" fill="${HAIR_C}"/><path d="M45 28c5.5 2 5.5 7.5 0 9.5 5.5 2 5.5 7.5 0 9.5 5.5 2 5.5 7.5 0 9.5" stroke="${HAIR_DK}" stroke-width="6.5" fill="none" stroke-linecap="round"/><circle cx="44.5" cy="58" r="3" fill="${ACCENT}"/>${FACE}${DOME}`),
  bun: svg64(`<circle cx="32" cy="8.5" r="6.5" fill="${HAIR_C}"/><path d="M32 9c-10 0-15 7-15 15h30c0-8-5-15-15-15z" fill="${HAIR_C}"/>${FACE}${DOME}`),
};
const CLIP_ICONS = {
  bow: svg24(`<path d="M12 12C9.4 8.2 3.4 7.2 3.4 12s6 3.8 8.6 0z" fill="#f2619e"/><path d="M12 12c2.6-3.8 8.6-4.8 8.6 0s-6 3.8-8.6 0z" fill="#f2619e"/><circle cx="12" cy="12" r="2.1" fill="#c9497f"/>`),
  flower: svg24(`<g fill="#ff8fc0"><circle cx="12" cy="6.6" r="3.3"/><circle cx="16.8" cy="10.1" r="3.3"/><circle cx="15" cy="15.7" r="3.3"/><circle cx="9" cy="15.7" r="3.3"/><circle cx="7.2" cy="10.1" r="3.3"/></g><circle cx="12" cy="11.4" r="2.8" fill="#ffd34d"/>`),
  star: svg24(`<path d="M12 2.8l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 16.9l-5.6 3 1.2-6.2L3 9.4l6.3-.8z" fill="#ffd23f" stroke="#eda72c" stroke-width="1"/>`),
  heart: svg24(`<path d="M12 21C5 16 2 12 2 8.5 2 5.5 4.4 3.4 7 3.4c2 0 4 1.2 5 3.1 1-1.9 3-3.1 5-3.1 2.6 0 5 2.1 5 5.1C22 12 19 16 12 21z" fill="#f4506e"/>`),
  butterfly: svg24(`<g fill="#8fd0ff"><ellipse cx="7.8" cy="8.2" rx="4.6" ry="4"/><ellipse cx="16.2" cy="8.2" rx="4.6" ry="4"/></g><g fill="#c9a7f5"><ellipse cx="8.4" cy="15.6" rx="3.7" ry="3.3"/><ellipse cx="15.6" cy="15.6" rx="3.7" ry="3.3"/></g><path d="M12 5.4v13.2" stroke="#5a4a3a" stroke-width="1.8" stroke-linecap="round"/><path d="M12 5.4 10 3m2 2.4L14 3" stroke="#5a4a3a" stroke-width="1.4" stroke-linecap="round" fill="none"/>`),
  headband: svg24(`<path d="M3.5 15.5a9 9 0 0 1 16.4-4.6" stroke="#f2619e" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="19.6" cy="12.6" r="2.5" fill="#ffd23f"/>`),
  tiara: svg24(`<path d="M4 17.5l2-9 4 4.8 2-7.3 2 7.3 4-4.8 2 9z" fill="#ffd23f" stroke="#eda72c" stroke-width="1" stroke-linejoin="round"/><circle cx="12" cy="4.6" r="1.7" fill="#8fd0ff"/>`),
};
const STYLE_LABELS = { loose: 'Loose', wavy: 'Wavy', curly: 'Curly', ponytail: 'Ponytail', pigtails: 'Two pigtails', braid: 'Braid', bun: 'Bun' };
const CLIP_LABELS = { bow: 'Bow', flower: 'Flower', star: 'Star', heart: 'Heart', butterfly: 'Butterfly', headband: 'Headband', tiara: 'Tiara' };

/* ---------- trays: styles, colours, clips; only one open at a time ---------- */
const trayParts = {};
function buildTrays() {
  const mk = (key, ariaLabel) => {
    const row = document.createElement('div');
    row.className = 'tray-row';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', ariaLabel);
    row.hidden = true;
    trayEl.appendChild(row);
    trayParts[key] = row;
    return row;
  };
  const styleRow = mk('style', 'Hairstyles');
  for (const name of STYLES) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pic'; b.dataset.style = name;
    b.setAttribute('aria-label', STYLE_LABELS[name] || name);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = (STYLE_ICONS[name] || '') + `<span>${{ pigtails: 'Pigtails' }[name] || STYLE_LABELS[name]}</span>`;
    b.addEventListener('click', () => chooseStyle(name));
    styleRow.appendChild(b);
  }
  const colourRow = mk('colour', 'Hair colours');
  colourRow.classList.add('pots');
  for (const c of COLOURS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pot'; b.dataset.colour = c.name;
    b.setAttribute('aria-label', (c.label || c.name) + ' hair');
    b.setAttribute('aria-pressed', 'false');
    b.style.background = c.tip ? `linear-gradient(180deg, ${c.tip} 0 42%, ${c.base} 42% 100%)` : c.base;
    b.addEventListener('click', () => chooseColour(c.name));
    colourRow.appendChild(b);
  }
  const clipsRow = mk('clips', 'Hair clips');
  for (const name of CLIPS) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pic pic-clip'; b.dataset.clip = name;
    b.setAttribute('aria-label', CLIP_LABELS[name] || name);
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = (CLIP_ICONS[name] || '') + `<span>${CLIP_LABELS[name]}</span>`;
    b.addEventListener('click', () => chooseClip(name));
    clipsRow.appendChild(b);
  }
}
function buildCutTray() {
  const row = document.createElement('div');
  row.className = 'tray-row'; row.hidden = true; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Cut her hair');
  const mk = (label, cls, svg, fn, id) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; if (id) b.id = id; b.innerHTML = svg + `<span>${label}</span>`; b.addEventListener('click', fn); row.appendChild(b); return b; };
  const pic = (len) => svg64(`<path d="M32 7C20 7 15 16 15.5 26v${len}h9V24h15v${2 + len}h9V26C49 16 44 7 32 7z" fill="${HAIR_C}"/>${FACE}${DOME}`);
  const blades = '<circle cx="6" cy="6.5" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="6" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.4 8.3 20 18.5M8.4 15.7 20 5.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
  mk('Little snips', 'way', svg24(blades), () => { setStraight(false); sound.pop(); }, 'way-snips').dataset.way = 'snips';
  mk('Straight cut', 'way', svg24('<path d="M11.5 12H23" fill="none" stroke="currentColor" stroke-width="2.8" stroke-dasharray="3 2"/><g transform="translate(-1 4) scale(.66)" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="6" cy="6.5" r="3"/><circle cx="6" cy="17.5" r="3"/><path d="M8.4 8.3 19 16M8.4 15.7 19 8"/></g>'), () => { setStraight(true); sound.pop(); }, 'way-line').dataset.way = 'line';
  for (const [k, len, label] of [['short', 12, 'Short'], ['shoulder', 21, 'Middle'], ['long', 31, 'Long']]) mk(label, 'pic line-only', pic(len), () => { setLine(lineAt()[k]); hideDemo(); sound.pop(); });
  mk('Snip!', 'act big line-only', svg24('<circle cx="6" cy="6.5" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="6" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.4 8.3 20 18.5M8.4 15.7 20 5.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'), () => { hideDemo(); snipLine(); }, 'snip');
  mk('Grow back', 'act', svg24('<path d="M12 21V8M12 8 6.5 13.5M12 8l5.5 5.5M5 3.5h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'), () => { growNow(); setTimeout(refreshCut, 900); }, 'grow');
  trayEl.appendChild(row); trayParts.cut = row;
}
function refreshTrayHighlights() {
  const st = hair.getState();
  trayParts.style.querySelectorAll('[data-style]').forEach((b) => {
    const on = b.dataset.style === st.style;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  trayParts.colour.querySelectorAll('[data-colour]').forEach((b) => {
    const on = b.dataset.colour === st.colour;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
function chooseStyle(name) {
  if (!STYLES.includes(name) || hair.getState().style === name) return;
  commit(fullState());
  hair.setStyle(name);                       // 500 ms, inside hair.js
  sound.chime();
  refreshTrayHighlights();
  saveSoon();
  markDirty();
}
function chooseColour(name) {
  if (!COLOURS.some((c) => c.name === name) || hair.getState().colour === name) return;
  commit(fullState());
  hair.setColour(name);
  sound.pop();
  refreshTrayHighlights();
  saveSoon();
  markDirty();
}
/* A clip goes on at once, beside her face; then a tap on the hair moves it there. */
let sideLock = -1;
function chooseClip(name) {
  setArmed(name);
  if (sideLock < 0) { let best = 9; hair.describeLocks().forEach((l, i) => { const d = Math.hypot(l.root.x - 0.42, l.root.y - 0.72, l.root.z - 0.55); if (d < best) { best = d; sideLock = i; } }); }
  placeArmedClip({ lock: sideLock, t: 0.2 + 0.09 * (placements.length % 4) });
  if (!HEADWEAR.has(name)) hint('Tap her hair to move it');
}
function moveLastClip(hit) {
  const p = placements[placements.length - 1];
  if (!hit || !p || p.name !== armedClip || HEADWEAR.has(p.name)) { if (hit) placeArmedClip(hit); return; }
  commit(fullState()); p.lock = hit.lock; p.t = clamp(hit.t, 0.03, 0.95); syncAnchors(); sound.pop(); saveSoon(); markDirty();
}

/* ---------- tools and the tray switch ---------- */
let tool = 'style', trayName = null;
const TRAY_OF = { style: 'style', colour: 'colour', clips: 'clips', cut: 'cut' };
const hintsShown = {};
let hintTimer = 0;
function hint(text) {
  hintEl.textContent = text;
  hintEl.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hintEl.classList.remove('show'), 2600);
}
/* A moving hand shows what to do, the first two times each tool is picked. */
function showDemo(name) {
  hideDemo();
  hintsShown[name] = (hintsShown[name] || 0) + 1;
  if (hintsShown[name] > 2) return;
  demoEl.className = `demo ${name}`; demoEl.style.top = name === 'cut' ? cutLineEl.style.top : ''; demoEl.hidden = false;
  clearTimeout(demoTimer); demoTimer = setTimeout(hideDemo, 6000);
}
let demoTimer = 0;
function hideDemo() { demoEl.hidden = true; }
function setTray(name) {
  trayName = name;
  for (const k of Object.keys(trayParts)) trayParts[k].hidden = k !== name;
  trayEl.hidden = name === null;
  if (name !== 'clips') setArmed(null);
  layoutSoon();
}
function setTool(name) {
  if (!toolBtns[name]) name = 'style';
  tool = name;
  setTray(TRAY_OF[name] || null);
  for (const [k, b] of Object.entries(toolBtns)) {
    const on = k === name;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    if (b.hasAttribute('aria-expanded')) b.setAttribute('aria-expanded', String(on && trayName === k));
  }
  stageEl.classList.toggle('cutmode', tool === 'cut');
  cutLineEl.hidden = true;
  if (tool === 'cut') { if (hair.getState().style === 'bun') chooseStyle('loose'); setStraight(straight); }
  else if (tool === 'brush') { showDemo('brush'); hint('Brush her hair with your finger'); }
  else { hideDemo(); if (tool === 'clips') hint('Tap one to put it on'); }
}
for (const [name, b] of Object.entries(toolBtns)) b.addEventListener('click', () => setTool(name));

/* ---------- the two arrows: a tap turns her a little, holding keeps turning ---------- */
let turnTo = null, holdTimer = 0;
function nudge(dir) { const step = Math.PI / 4; turnTo = Math.round((turnTo ?? yaw) / step) * step + dir * step; yawVel = 0; intro = null; markDirty(); }
turnBtns.forEach((b, i) => {
  const dir = i ? 1 : -1, stop = () => clearInterval(holdTimer);
  b.addEventListener('pointerdown', () => { sound.unlock(); nudge(dir); stop(); holdTimer = setInterval(() => nudge(dir), 330); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stop);
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') nudge(dir); });
});

/* ---------- clean look (camera): everything hides, any tap brings it back ---------- */
let clean = false;
function setClean(on) {
  if (clean === on) return;
  clean = on;
  topbarEl.hidden = on;
  for (const b of turnBtns) b.hidden = on;
  cutLineEl.hidden = on || tool !== 'cut' || !straight; hideDemo();
  dockEl.hidden = on;
  trayName = null;
  trayEl.hidden = true;
  for (const k of Object.keys(trayParts)) trayParts[k].hidden = true;
  setArmed(null);
  hintEl.classList.remove('show');
  peekEl.hidden = !on;
  if (!on) setTray(TRAY_OF[tool] || null);
  cameraBtn.setAttribute('aria-pressed', String(on));
  layoutSoon();
  markDirty();
}
cameraBtn.addEventListener('click', () => { setClean(!clean); sound.pop(); });
peekEl.addEventListener('pointerdown', () => setClean(false));
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && clean) setClean(false); });

/* ---------- sound switch (remembered) ---------- */
function updateSoundBtn() {
  soundBtn.classList.toggle('muted', !sound.enabled);
  soundBtn.setAttribute('aria-pressed', String(!!sound.enabled));
  soundBtn.setAttribute('aria-label', sound.enabled ? 'Sound on' : 'Sound off');
}
soundBtn.addEventListener('click', () => {
  sound.setEnabled(!sound.enabled);
  if (sound.enabled) { sound.unlock(); sound.pop(); }
  updateSoundBtn();
  store.setItem(SKEY, JSON.stringify({ sound: !!sound.enabled }));
});

/* ---------- save / load: everything comes back by itself ---------- */
function flushSave() {
  savePending = false;
  const s = fullState();
  store.setItem(KEY, JSON.stringify({ v: 2, style: s.style, colour: s.colour, lengths: s.lengths, clips: s.clips, yaw }));
}
window.addEventListener('pagehide', () => { if (savePending) flushSave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && savePending) flushSave(); });
function loadAll() {
  try {
    const s = JSON.parse(store.getItem(SKEY) || 'null');
    sound.setEnabled(!s || s.sound !== false);
  } catch (err) { sound.setEnabled(true); }
  let d = null;
  try { d = JSON.parse(store.getItem(KEY) || 'null'); } catch (err) { d = null; }
  if (!d || d.v !== 2) return;
  if (STYLES.includes(d.style) && COLOURS.some((c) => c.name === d.colour) &&
      Array.isArray(d.lengths) && d.lengths.length === LOCK_COUNT &&
      d.lengths.every((v) => typeof v === 'number' && isFinite(v))) {
    hair.setState({ style: d.style, colour: d.colour, lengths: d.lengths }, true);
  }
  if (Array.isArray(d.clips)) setPlacements(d.clips);
  if (typeof d.yaw === 'number' && isFinite(d.yaw)) yaw = d.yaw;
  syncAnchors();
}

/* ---------- layout: the doll is framed into the free area, both orientations ---------- */
function layout() {
  const w = stageEl.clientWidth, h = stageEl.clientHeight;
  if (w > 0 && h > 0) stage.resize(w, h, 0, 0);
  if (tool === 'cut' && straight) setLine(lineY);
  markDirty();
}
function layoutSoon() { requestAnimationFrame(layout); }
window.addEventListener('resize', layoutSoon);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => layout()).observe(stageEl);

/* ---------- open: her hair turns a little left and right once, then waits ---------- */
let intro = reduceMotion() ? null : { t: 0, base: yaw };
function stepIntro(dt) {
  intro.t += dt / 4.2;
  if (intro.t >= 1) { yaw = intro.base; intro = null; return false; }
  yaw = intro.base + Math.sin(intro.t * Math.PI * 2) * 0.3 * (1 - intro.t * 0.35);
  return true;
}

/* ---------- render only when something changed ---------- */
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  let anim = false;
  if (intro) anim = stepIntro(dt);
  if (!dragging && Math.abs(yawVel) > 1e-4) {          // a little momentum after a turn
    yaw += yawVel;
    yawVel *= 0.92;
    if (Math.abs(yawVel) < 1e-4) yawVel = 0;
    anim = true;
  }
  if (turnTo !== null) {
    yaw += (turnTo - yaw) * (1 - Math.exp(-9 * dt));
    if (Math.abs(turnTo - yaw) < 0.002) { yaw = turnTo; turnTo = null; }
    anim = true;
  }
  spinner.rotation.y = yaw;                            // the only rotation anyone applies
  anim = stepFalling(dt) || anim;
  if (hair.update(dt)) { anim = true; syncAnchors(); } // clips ride their lock through styles
  if (dirty || anim) { stage.render(); dirty = false; }
  if (savePending && !anim) flushSave();               // save settled states, never mid-flight
  requestAnimationFrame(frame);
}

/* ---------- test hook ---------- */
window.__hair = {
  style(name) { if (!STYLES.includes(name)) return false; chooseStyle(name); return true; },
  colour(name) { if (!COLOURS.some((c) => c.name === name)) return false; chooseColour(name); return true; },
  cut(fraction) {
    const f = clamp(Number(fraction) || 0, 0, 1);
    commit(fullState());
    hair.setAllLengths(f);
    sound.snip();
    saveSoon();
    markDirty();
    return true;
  },
  clip(name, lockIndex) {
    if (!CLIPS.includes(name)) return false;
    commit(fullState());
    const lock = Number.isInteger(lockIndex) ? clamp(lockIndex, 0, LOCK_COUNT - 1) : -1;
    addPlacement(name, HEADWEAR.has(name) ? -1 : lock, 0.1);
    refreshClipIndices();
    syncAnchors();
    saveSoon();
    markDirty();
    return true;
  },
  undo, redo, grow: growNow, snipLine, hairAt: (x, y) => !!hairInFront(x, y), line(y) { setLine(y); return lineY; },
  yaw: () => yaw, lineAt: () => lineY,
  lowest() { let m = 9; for (let i = 0; i < LOCK_COUNT; i++) m = Math.min(m, hair.anchor(i, 1).position.y); return +m.toFixed(2); },
  turn(radians) { yaw = Number(radians) || 0; yawVel = 0; intro = null; markDirty(); },
  state() { return fullState(); },
};

/* ---------- go ---------- */
buildTrays();
buildCutTray();
loadAll();
setTool('style');
updateSoundBtn();
historyChanged();
syncAnchors();
layout();
requestAnimationFrame(frame);
