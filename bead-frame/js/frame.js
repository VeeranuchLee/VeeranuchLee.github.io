/* frame.js — Bead Frame, PURE logic. No DOM, no three, no window: it runs in node
 * (tools/check-frame.mjs) and in the page unchanged.
 *
 * Model: a wire's whole state is how many of its ten beads are counted (packed at
 * the LEFT). Beads can never pass each other on a wire, so one number per wire is
 * the complete physical truth — pushing, settling and taps are all moves of it.
 *   wire w, bead i (i = 0..9, counted from the left): beads 0..4 are pink, 5..9
 *   violet; bead i is counted exactly when i < wires[w].
 * Hundreds: a full frame is banked on the shelf (max 3), so the total reads
 * hundreds * 100 + beads on the frame, up to 400 (math-app log, 2026-08-24).
 * Every mutation emits narrow events; the app draws and sounds from them.
 */

export const WIRES = 10;
export const PER_WIRE = 10;
export const MAX_HUNDREDS = 3;
export const MODES = ['play', 'make', 'look'];

const FIRST_TARGETS = [1, 2, 3, 4, 5];   // Make: 1 to 5 first, then 10, 20, 50, 100
const LEVELS = [10, 20, 50, 100];

const clampWire = (w) => Math.max(0, Math.min(WIRES - 1, Math.round(Number(w) || 0)));
const clampCount = (c) => Math.max(0, Math.min(PER_WIRE, Math.round(Number(c) || 0)));

export function createFrame() {
  const st = {
    wires: new Array(WIRES).fill(0), // all beads start at the RIGHT
    hundreds: 0,
    moved: false,                    // has she ever moved a bead (stops the nudges)
    mode: 'play',
    task: { phase: 'list', i: 0, level: 0, streak: 0, mix: 0, solved: false },
    look: { n: 0, options: [] },
    kept: null,                      // her own beads while Look borrows the frame
  };
  const listeners = {};
  function on(ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); }
  function emit(ev, d) { (listeners[ev] || []).slice().forEach((cb) => { try { cb(d); } catch (_) {} }); }

  const count = () => st.wires.reduce((a, b) => a + b, 0);
  const total = () => st.hundreds * 100 + count();
  const fullWires = () => st.wires.map((c, w) => (c === PER_WIRE ? w : -1)).filter((w) => w >= 0);

  function snapshot() {
    return {
      wires: st.wires.slice(), hundreds: st.hundreds, moved: st.moved, mode: st.mode,
      count: count(), total: total(), fullWires: fullWires(),
      task: JSON.parse(JSON.stringify(st.task)),
      look: { n: st.look.n, options: st.look.options.slice() },
      target: makeTarget(),
    };
  }

  function afterChange() {
    emit('change', snapshot());
    if (st.mode === 'make') checkMake();
  }

  /* The one primitive. origin: 'user' counts as her move and drives arrival clicks;
   * 'look' / 'allback' / 'undo' / 'reset' / 'fill' animate but stay quiet. */
  function setWire(w, c, o) {
    w = clampWire(w);
    const from = st.wires[w];
    const to = clampCount(c);
    const origin = (o && o.origin) || 'user';
    const animate = o && o.animate !== undefined ? !!o.animate : true;
    if (from === to) return null;
    st.wires[w] = to;
    if (origin === 'user') st.moved = true;
    emit('settle', { wire: w, from, to, origin, animate });
    afterChange();
    return { from, to };
  }

  function move(w, c, o) { return setWire(w, c, o); }

  /* A tap moves the bead and every bead on its counted side across (app animates
   * this as one 200 ms slide). */
  function tapBead(w, i) {
    w = clampWire(w);
    const k = Math.max(0, Math.min(PER_WIRE - 1, Math.round(Number(i) || 0)));
    const L = st.wires[w];
    return setWire(w, k >= L ? k + 1 : k, { origin: 'user' });
  }

  /* --- Make ------------------------------------------------------------------ */

  function makeTarget() {
    const t = st.task;
    if (t.phase === 'list') return FIRST_TARGETS[Math.min(t.i, FIRST_TARGETS.length - 1)];
    if (t.phase === 'levels') return LEVELS[Math.min(t.level, LEVELS.length - 1)];
    return t.mix || 1;
  }
  function nextMix(prev) {
    let v = 0;
    do { v = 1 + Math.floor(Math.random() * 100); } while (v === prev);
    return v;
  }
  function checkMake() {
    if (st.task.solved) return;
    if (count() === makeTarget()) {
      st.task.solved = true;
      emit('taskSolved', { target: makeTarget(), streak: st.task.streak });
    }
  }
  function makeAdvance() {
    const t = st.task;
    t.streak += 1;
    if (t.phase === 'list') {
      t.i += 1;
      if (t.i >= FIRST_TARGETS.length) { t.phase = 'levels'; t.level = 0; t.streak = 0; }
    } else if (t.phase === 'levels') {
      if (t.streak >= 3) {
        if (t.level < LEVELS.length - 1) { t.level += 1; t.streak = 0; }
        else { t.phase = 'mix'; t.mix = nextMix(0); t.streak = 0; }
      }
    } else {
      t.mix = nextMix(t.mix);
    }
    t.solved = false;
    emit('task', { target: makeTarget(), streak: t.streak, phase: t.phase, level: t.level });
  }

  /* --- Look ------------------------------------------------------------------- */

  function lookOptions(n) {
    const opts = [n];
    let guard = 0;
    while (opts.length < 3 && guard++ < 200) {
      const d = (1 + Math.floor(Math.random() * 15)) * (Math.random() < 0.5 ? -1 : 1);
      const v = Math.max(0, Math.min(100, n + d));
      if (!opts.includes(v)) opts.push(v);
    }
    while (opts.length < 3) opts.push((opts[opts.length - 1] + 1) % 101);
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp;
    }
    return opts;
  }
  function lookNew() {
    let n = 0;
    do {
      n = Math.random() < 0.55
        ? (1 + Math.floor(Math.random() * 10)) * 10
        : 1 + Math.floor(Math.random() * 99);
    } while (n === st.look.n);
    st.look.n = n;
    st.look.options = lookOptions(n);
    for (let w = 0; w < WIRES; w++) {
      setWire(w, Math.max(0, Math.min(PER_WIRE, n - w * PER_WIRE)), { origin: 'look' });
    }
    emit('look', { n, options: st.look.options.slice() });
  }
  function lookGuess(v) {
    if (st.mode !== 'look' || !st.look.options.length) return;
    if (v === st.look.n) emit('lookRight', { n: st.look.n });
    else emit('lookWrong', { picked: v, wires: fullWires() });
  }

  /* --- Hundreds ------------------------------------------------------------------ */

  /* Called by the app AFTER the sparkle: banks a full frame on the shelf and empties
   * the wire. At three frames (400 showing) nothing is thrown away — it stays. */
  function completeHundred() {
    if (count() !== PER_WIRE * WIRES) return false;
    if (st.hundreds >= MAX_HUNDREDS) { emit('maxed', { total: total() }); return false; }
    st.hundreds += 1;
    const from = st.wires.slice();
    st.wires = new Array(WIRES).fill(0);
    emit('hundred', { index: st.hundreds - 1 });
    emit('reset', { from });
    afterChange();
    return true;
  }
  /* A tapped shelf frame comes back as a full frame of beads. Only when the frame is
   * empty, so no bead is ever silently overwritten. */
  function bringBack() {
    if (st.hundreds < 1 || count() !== 0) return false;
    st.hundreds -= 1;
    const from = st.wires.slice();
    st.wires = new Array(WIRES).fill(PER_WIRE);
    emit('hundredBack', { index: st.hundreds });
    emit('fill', { from });
    afterChange();
    return true;
  }

  /* --- All back (undoable) ---------------------------------------------------------- */

  function allBack() {
    const snap = st.wires.slice();
    for (let w = 0; w < WIRES; w++) {
      if (st.wires[w] !== 0) setWire(w, 0, { origin: 'allback' });
    }
    return snap;
  }
  function restoreAllBack(snap) {
    if (!Array.isArray(snap) || snap.length !== WIRES) return false;
    for (let w = 0; w < WIRES; w++) {
      if (st.wires[w] !== clampCount(snap[w])) setWire(w, snap[w], { origin: 'undo' });
    }
    return true;
  }

  /* --- Mode --------------------------------------------------------------------------- */

  function setMode(m) {
    if (!MODES.includes(m) || m === st.mode) return st.mode;
    const was = st.mode;
    st.mode = m;
    // Look borrows the frame; her own beads come back when she leaves.
    if (m === 'look') { st.kept = st.wires.slice(); lookNew(); }
    else if (was === 'look' && st.kept) { const k = st.kept; st.kept = null; for (let w = 0; w < WIRES; w++) setWire(w, k[w], { origin: 'undo' }); }
    if (m === 'make' && st.task.phase === 'mix' && !st.task.mix) st.task.mix = nextMix(0);
    emit('mode', { mode: m });
    if (m !== 'look') emit('change', snapshot());
    if (m === 'make') { emit('task', { target: makeTarget() }); checkMake(); }
    return st.mode;
  }

  /* --- Save ---------------------------------------------------------------------------- */

  function save() {
    return JSON.stringify({
      v: 1, wires: st.wires, hundreds: st.hundreds, moved: st.moved,
      mode: st.mode, task: st.task, look: { n: st.look.n, options: st.look.options }, kept: st.kept,
    });
  }
  function load(txt) {
    let d = null;
    try { d = JSON.parse(txt); } catch (_) { return false; }
    if (!d || d.v !== 1 || !Array.isArray(d.wires) || d.wires.length !== WIRES) return false;
    st.wires = d.wires.map(clampCount);
    st.hundreds = Math.max(0, Math.min(MAX_HUNDREDS, Math.round(Number(d.hundreds) || 0)));
    st.moved = !!d.moved;
    st.mode = MODES.includes(d.mode) ? d.mode : 'play';
    const t = d.task || {};
    st.task = {
      phase: ['list', 'levels', 'mix'].includes(t.phase) ? t.phase : 'list',
      i: Math.max(0, Math.min(FIRST_TARGETS.length, Math.round(Number(t.i) || 0))),
      level: Math.max(0, Math.min(LEVELS.length - 1, Math.round(Number(t.level) || 0))),
      streak: Math.max(0, Math.round(Number(t.streak) || 0)),
      mix: Math.max(0, Math.min(100, Math.round(Number(t.mix) || 0))),
      solved: false,
    };
    st.kept = Array.isArray(d.kept) && d.kept.length === WIRES ? d.kept.map(clampCount) : null;
    const lo = d.look || {};
    st.look = {
      n: Math.max(0, Math.min(100, Math.round(Number(lo.n) || 0))),
      options: Array.isArray(lo.options) ? lo.options.map((v) => Math.round(Number(v) || 0)).slice(0, 3) : [],
    };
    if (st.mode === 'look' && !st.look.options.length) lookNew();
    emit('change', snapshot());
    return true;
  }

  return {
    // constants + queries
    WIRES, PER_WIRE, MAX_HUNDREDS,
    count, total, fullWires, makeTarget,
    wires: () => st.wires.slice(),
    getMode: () => st.mode,
    state: snapshot,
    // moves
    move, tapBead, setWire,
    // hundreds
    completeHundred, bringBack,
    // make / look / mode
    makeAdvance, lookNew, lookGuess, setMode,
    // all back
    allBack, restoreAllBack,
    // persistence
    save, load,
    on,
  };
}
