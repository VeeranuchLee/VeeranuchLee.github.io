/* app.js — the Bead Frame application: input, modes, sounds, saving.
 * frame.js owns every rule (pure), scene.js owns the picture, sound.js the wooden
 * voice; this file only wires them together and to the DOM.
 */

import { createFrame } from './frame.js?v=1f1726f8f-20261229233751';
import { createScene } from './scene.js?v=1f1726f8f-20261229233751';
import { createSound } from './sound.js?v=1f1726f8f-20261229233751';

(function () {
  'use strict';

  const SAVE_KEY = 'beadframe.save.v1';
  const RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (id) => document.getElementById(id);
  const stage = $('bf-stage'), canvas = $('bf-canvas'), numberEl = $('bf-number');
  const shelfEl = $('bf-shelf'), cardEl = $('bf-card'), cardNum = $('bf-card-num');
  const lookEl = $('bf-look-cards'), fallbackEl = $('bf-fallback');

  /* --- state ------------------------------------------------------------------ */
  const frame = createFrame();
  const sound = createSound();
  const saved = SafeStorage.local.getItem(SAVE_KEY);
  const firstVisit = saved === null;
  if (saved) frame.load(saved);

  let scene = null;
  try {
    scene = createScene(canvas, { reducedMotion: RM });
  } catch (e) {
    fallbackEl.hidden = false;
    canvas.hidden = true;
  }

  /* --- the big number: tens and ones in two soft colours (hundreds a third) ----- */
  function renderNumber(total) {
    const s = String(Math.max(0, Math.min(400, total)));
    let html = '';
    const ones = s.slice(-1);
    const tens = s.length > 1 ? s.slice(-2, -1) : '';
    const huns = s.length > 2 ? s.slice(0, -2) : '';
    if (huns) html += `<span class="nd-h">${huns}</span>`;
    if (tens) html += `<span class="nd-t">${tens}</span>`;
    html += `<span class="nd-o">${ones}</span>`;
    numberEl.innerHTML = html;
  }

  /* --- shelf of completed hundreds ---------------------------------------------- */
  function shelfSvg() {
    let dots = '';
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        dots += `<rect x="${1 + c * 2}" y="${1 + r * 2}" width="1.5" height="1.5" rx="0.75" fill="${c < 5 ? '#ff7fb0' : '#a366ee'}"/>`;
      }
    }
    return `<svg viewBox="0 0 22 22" aria-hidden="true">${dots}</svg>`;
  }
  function renderShelf() {
    const n = frame.state().hundreds;
    shelfEl.hidden = n < 1;
    shelfEl.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'shelf-slot';
      slot.setAttribute('aria-label', 'Bring this hundred back');
      slot.innerHTML = shelfSvg() + '<span class="shelf-label">100</span>';
      slot.addEventListener('click', () => {
        if (busy) return;
        if (frame.bringBack()) sound.chord();
      });
      shelfEl.appendChild(slot);
    }
    refit();
  }

  /* --- modes ---------------------------------------------------------------------- */
  const modeBtns = { play: $('bf-play'), make: $('bf-make'), look: $('bf-look') };
  Object.keys(modeBtns).forEach((m) => {
    modeBtns[m].addEventListener('click', () => { frame.setMode(m); });
  });

  function syncMode() {
    const mode = frame.getMode();
    Object.keys(modeBtns).forEach((m) => modeBtns[m].classList.toggle('is-active', m === mode));
    cardEl.hidden = mode !== 'make';
    lookEl.hidden = mode !== 'look';
    numberEl.hidden = mode === 'look'; // in Look the number would give the answer away
    if (mode === 'make') cardNum.textContent = String(frame.makeTarget());
    refit();
  }

  /* --- Make ------------------------------------------------------------------------- */
  frame.on('task', (d) => { cardNum.textContent = String(d.target); });
  frame.on('taskSolved', () => {
    sound.success();
    cardEl.classList.remove('is-done');
    void cardEl.offsetWidth; // restart the pulse
    cardEl.classList.add('is-done');
    setTimeout(() => frame.makeAdvance(), RM ? 350 : 1000);
  });

  /* --- Look -------------------------------------------------------------------------- */
  function renderLookCards(options) {
    lookEl.innerHTML = '';
    options.forEach((v) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'look-card';
      b.textContent = String(v);
      b.addEventListener('click', () => frame.lookGuess(v));
      lookEl.appendChild(b);
    });
  }
  frame.on('look', (d) => { sound.slide(); renderLookCards(d.options); });
  frame.on('lookRight', () => {
    sound.success();
    setTimeout(() => frame.lookNew(), RM ? 300 : 700);
  });
  frame.on('lookWrong', (d) => {
    sound.sway();
    for (const el of lookEl.children) {
      if (el.textContent === String(d.picked)) {
        el.classList.remove('is-sway');
        void el.offsetWidth;
        el.classList.add('is-sway');
      }
    }
    if (!RM) scene.glowWires(d.wires);
  });

  /* --- frame events → picture and sound ------------------------------------------------ */
  const dragTicks = new Map(); // wire -> Set of bead indices already clicked mid-drag

  frame.on('settle', (d) => {
    if (!scene) return;
    const { wire, from, to, origin, animate } = d;
    if (origin === 'reset' || origin === 'fill') return; // handled below, as cascades
    const ms = origin === 'user' ? (animate ? 200 : 1) : 380;
    const delay = (origin === 'look' || origin === 'allback' || origin === 'undo')
      ? (i, w) => w * 35 + i * 10 : null;
    scene.setWire(wire, to, { ms: RM ? 1 : ms, delay: RM ? null : delay });
    if (origin === 'user') {
      const ticked = dragTicks.get(wire);
      const crossed = [];
      if (to > from) for (let i = from; i < to; i++) crossed.push(i);
      else for (let i = from - 1; i >= to; i--) crossed.push(i);
      crossed.forEach((i, j) => { if (!ticked || !ticked.has(i)) setTimeout(() => sound.click(i), j * 45); });
      if (to === 10) sound.chord(to > from ? crossed.length * 0.045 : 0);
      dragTicks.delete(wire);
      stopNudges();
    } else {
      sound.slide();
    }
  });

  frame.on('change', (d) => {
    renderNumber(d.total);
    scheduleSave();
  });
  frame.on('mode', syncMode);

  /* All hundred: warm sparkle one wire after another, then the frame banks itself. */
  let busy = false;
  frame.on('settle', (d) => {
    if (!scene || busy || d.origin !== 'user') return;
    if (frame.count() === 100) {
      busy = true;
      sound.sparkle();
      scene.sparkle(() => {
        const banked = frame.completeHundred();
        busy = false;
        if (!banked) sound.chord(); // 400 showing: everything stays, nothing is lost
      });
    }
  });
  frame.on('hundred', renderShelf);
  frame.on('maxed', () => { sound.chord(); });
  frame.on('reset', () => {
    for (let w = 0; w < 10; w++) scene.setWire(w, 0, { ms: RM ? 1 : 480, delay: (i, ww) => ww * 55 + i * 12 });
  });
  frame.on('fill', () => {
    for (let w = 0; w < 10; w++) scene.setWire(w, 10, { ms: RM ? 1 : 480, delay: (i, ww) => ww * 55 + i * 12 });
  });
  frame.on('hundredBack', renderShelf);

  /* --- touch: a finger anywhere in a row counts for that wire; two wires at once ------- */
  const active = new Map(); // pointerId -> { wire, bead, x0, y0, t0, dragging, lastLive }

  if (scene) {
    canvas.addEventListener('pointerdown', (e) => {
      if (busy || e.button > 0) return;
      const pick = scene.rowAndBead(e.clientX, e.clientY);
      if (!pick || scene.isDragging(pick.wire) || frame.getMode() === 'look') {
        if (pick && scene.isDragging(pick.wire)) return;
        if (!pick) return;
      }
      // In Look the frame is the question: she taps cards, the beads wait for her.
      if (frame.getMode() === 'look') return;
      quietNudge();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      active.set(e.pointerId, {
        wire: pick.wire, bead: pick.bead,
        x0: e.clientX, y0: e.clientY, t0: performance.now(),
        dragging: false, lastLive: frame.wires()[pick.wire],
      });
    });

    canvas.addEventListener('pointermove', (e) => {
      const p = active.get(e.pointerId);
      if (!p) return;
      if (!p.dragging) {
        if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 8) return;
        p.dragging = true;
        dragTicks.set(p.wire, new Set());
        scene.beginDrag(p.wire, p.bead);
      }
      const world = scene.worldFromClient(e.clientX, e.clientY);
      scene.dragTo(p.wire, world.x);
      const live = scene.liveCount(p.wire);
      if (live !== p.lastLive) {
        const idx = live > p.lastLive ? live - 1 : live; // the bead that just crossed
        dragTicks.get(p.wire).add(idx);
        sound.click(idx, true);
        p.lastLive = live;
      }
      // the number follows her finger
      const wiresNow = frame.wires();
      const liveTotal = frame.state().hundreds * 100
        + frame.state().count - wiresNow[p.wire] + live;
      renderNumber(liveTotal);
    });

    function release(e, cancelled) {
      const p = active.get(e.pointerId);
      if (!p) return;
      active.delete(e.pointerId);
      if (!p.dragging) {
        if (!cancelled && performance.now() - p.t0 < 600) frame.tapBead(p.wire, p.bead);
        return;
      }
      // released or cancelled: settle to the nearer side, safely
      const r = scene.endDrag(p.wire);
      if (r) frame.move(r.wire, r.newLeft);
    }
    canvas.addEventListener('pointerup', (e) => release(e, false));
    canvas.addEventListener('pointercancel', (e) => release(e, true));
    canvas.addEventListener('lostpointercapture', (e) => {
      if (active.has(e.pointerId)) release(e, true);
    });
  }

  /* --- all back, undoable for five seconds ----------------------------------------------- */
  const allBackBtn = $('bf-allback');
  let undoSnap = null, undoTimer = 0;
  allBackBtn.addEventListener('click', () => {
    if (undoSnap) {
      clearTimeout(undoTimer);
      const snap = undoSnap;
      undoSnap = null;
      allBackBtn.classList.remove('is-undo');
      allBackBtn.setAttribute('aria-label', 'All beads back');
      frame.restoreAllBack(snap);
      return;
    }
    undoSnap = frame.allBack();
    allBackBtn.classList.add('is-undo');
    allBackBtn.setAttribute('aria-label', 'Put the beads back');
    undoTimer = setTimeout(() => {
      undoSnap = null;
      allBackBtn.classList.remove('is-undo');
      allBackBtn.setAttribute('aria-label', 'All beads back');
    }, 5000);
  });

  /* --- sound switch, back link --------------------------------------------------------- */
  const soundBtn = $('bf-sound');
  function syncSoundBtn() {
    soundBtn.setAttribute('aria-pressed', String(sound.enabled));
    soundBtn.classList.toggle('is-off', !sound.enabled);
  }
  soundBtn.addEventListener('click', () => { sound.toggle(); syncSoundBtn(); });
  syncSoundBtn();
  $('bf-back').addEventListener('click', () => sound.success());

  /* --- first visit: one bead nudges left, once at 1.5 s, again after 8 quiet s ---------- */
  let nudgeT1 = 0, quietT = 0;
  function stopNudges() {
    if (nudgeT1) { clearTimeout(nudgeT1); nudgeT1 = 0; }
    if (quietT) { clearTimeout(quietT); quietT = 0; }
  }
  function doNudge() {
    if (!scene || frame.state().moved) return;
    scene.nudge(null);
    sound.click(0, true);
  }
  function quietNudge() {
    if (!firstVisit || frame.state().moved) return;
    if (quietT) clearTimeout(quietT);
    quietT = setTimeout(doNudge, 8000);
  }
  if (firstVisit && scene) {
    nudgeT1 = setTimeout(doNudge, 1500);
    quietT = setTimeout(doNudge, 8000 + 1500);
  }

  /* --- saving: by itself, nothing to do --------------------------------------------------- */
  let saveTimer = 0;
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = 0;
      SafeStorage.local.setItem(SAVE_KEY, frame.save());
    }, 400);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
      SafeStorage.local.setItem(SAVE_KEY, frame.save());
      if (scene) scene.setHidden(true);
    } else if (scene) scene.setHidden(false);
  });

  /* --- fit: the canvas keeps its size in every mode; only the camera pads change ----------- */
  function computePads() {
    const mode = frame.getMode();
    const hundreds = frame.state().hundreds > 0;
    const portrait = window.innerHeight > window.innerWidth;
    return {
      top: mode === 'look' ? 0.4 : 2.0,
      bottom: 0.7 + (mode === 'look' ? 2.0 : 0) + (portrait && hundreds ? 1.7 : 0),
      left: 0.9,
      right: 0.9 + (!portrait && hundreds ? 3.0 : 0),
    };
  }
  function refit() {
    if (!scene) return;
    const r = stage.getBoundingClientRect();
    scene.resize(r.width, r.height, computePads());
    const px = scene.beadCssPx();
    if (px < 46) console.warn('bead-frame: bead is ' + px.toFixed(1) + ' css px, under the 46 px floor');
  }
  if (window.ResizeObserver) new ResizeObserver(refit).observe(stage);
  window.addEventListener('orientationchange', () => setTimeout(refit, 250));

  /* --- boot ---------------------------------------------------------------------------------- */
  if (scene) {
    frame.wires().forEach((L, w) => scene.setWire(w, L, { ms: 1 }));
    renderNumber(frame.state().total);
    renderShelf();
    if (frame.getMode() === 'look') renderLookCards(frame.state().look.options);
    syncMode();
    refit();
  }

  /* --- test hook ------------------------------------------------------------------------------ */
  window.__beads = {
    count: () => frame.count(),
    wires: () => frame.wires(),
    move: (w, c) => frame.move(w, c, { origin: 'user' }),
    mode: (m) => (m === undefined ? frame.getMode() : frame.setMode(m)),
    state: () => frame.state(),
  };
})();
