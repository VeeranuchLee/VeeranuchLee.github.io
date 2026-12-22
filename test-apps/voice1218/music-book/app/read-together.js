// Read Together — the guided chapter mode.
//
// The architecture's non-negotiable position is that Read Together is the
// default and Explore is the return mode, unlocked after the chapter has been
// completed once. Only Room 1 has an authored chapter so far
// (`curation/ROOM-01-READ-TOGETHER.md`); every other room still opens straight
// into Explore, which is why `chapterFor()` returns null for them rather than
// this module inventing a chapter shape for 23 rooms nobody has designed.
//
// Spread A ("The Doorway") is painted: a 4:3 plate with the lens, tags, plaque
// and ribbon laid over it in plate percentages (owner concept, 2026-09-24).
// Spreads B-D are painted the same way (C and D since 2026-09-27); each still
// keeps its wireframe as the fallback for a scene whose plate is not made.
// What is never a placeholder is the teaching layer: contours, the round, the
// surprise, and the note-following all read the real scores in
// `data/catalogue.js`. That split is the point — the art can be replaced without
// touching a single musical claim, and no musical claim depends on a generated
// image being counted correctly. The painted plate carries no ribbon, no notes
// and no words: the ribbon over it is the same score-derived contour.

import { chapterFor, MAP_BRIDGE_PENDING_VOICE_LINES } from '../data/read-together-room-01.js?v=b8767332f-20261222103445';
import { trackBeats } from './player.js?v=b8767332f-20261222103445';
import { noteToFrequency } from './audio-engine.js?v=b8767332f-20261222103445';
import { MAP_BRIDGE_CLIP_TEXTS } from './mapbridge-clips.js?v=b8767332f-20261222103445';
const RT_BACK='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',RT_PLAY='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>',RT_MUSIC='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="17" cy="16" r="3" fill="currentColor"/></svg>';
import { configureMapBridge, speakMapBridgeClip, stopMapBridgeClip } from './mapbridge.js?v=b8767332f-20261222103445';

// ── deriving the teaching layer from the scores ──────────────────────────────

// Pitch as a vertical position. Using the engine's own frequency table rather
// than a second semitone map means a contour can never disagree with the sound:
// there is only one place a pitch becomes a number.
function pitchHeight(note) {
  if (!note || note.n === null || note.n === undefined) return null;
  const name = Array.isArray(note.n) ? note.n[0] : note.n;
  return Math.log2(noteToFrequency(name));
}

/**
 * A melody's contour as SVG polyline points, straight from its note events.
 * Nothing here is authored: if the score changes, the drawing changes with it.
 */
export function contourPoints(notes, width, height, pad = 6) {
  const heights = notes.map(pitchHeight);
  const real = heights.filter((h) => h !== null);
  if (!real.length) return '';
  const lo = Math.min(...real);
  const hi = Math.max(...real);
  const span = hi - lo || 1;
  const total = trackBeats(notes) || 1;

  const pts = [];
  let beat = 0;
  notes.forEach((note, i) => {
    const h = heights[i];
    if (h !== null) {
      const x = pad + (beat / total) * (width - pad * 2);
      const y = height - pad - ((h - lo) / span) * (height - pad * 2);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    beat += note.d;
  });
  return pts.join(' ');
}

/** Where each note sits along the contour, so a highlight can ride it. */
function contourStops(notes, width, height, pad = 6) {
  const heights = notes.map(pitchHeight);
  const real = heights.filter((h) => h !== null);
  const lo = Math.min(...real);
  const hi = Math.max(...real);
  const span = hi - lo || 1;
  const total = trackBeats(notes) || 1;
  const stops = [];
  let beat = 0;
  notes.forEach((note, i) => {
    const h = heights[i];
    stops.push(
      h === null
        ? null
        : {
            x: pad + (beat / total) * (width - pad * 2),
            y: height - pad - ((h - lo) / span) * (height - pad * 2)
          }
    );
    beat += note.d;
  });
  return stops;
}

/**
 * The index of the score's highest note — Pop Goes the Weasel's "pop".
 *
 * Derived, never typed in. The alternative is an animator picking a timestamp
 * by ear, which is exactly how a surprise ends up landing half a beat after the
 * sound it is meant to belong to.
 */
export function highestNoteIndex(notes) {
  let best = -1;
  let bestH = -Infinity;
  notes.forEach((note, i) => {
    const h = pitchHeight(note);
    if (h !== null && h > bestH) { bestH = h; best = i; }
  });
  return best;
}

/**
 * How far apart two voices of a round should enter, in beats.
 *
 * Read out of the score's own shape rather than asserted: find the shortest
 * block length the melody divides into evenly where each block is itself a
 * repeated half. Frère Jacques as encoded is four 8-beat sections, each a
 * 4-beat phrase sung twice, so this returns 8 — the classic canon distance.
 *
 * Returns null when the score has no such structure, and the caller then
 * declines to offer a round rather than inventing one. Blocker 5 in the spec
 * still stands: this is derived from our own unverified transcription, and the
 * entry point wants confirming against a source edition before release.
 */
export function roundEntryBeats(notes) {
  const total = trackBeats(notes);
  const sig = [];
  let beat = 0;
  for (const note of notes) { sig.push({ beat, key: `${note.n}:${note.d}` }); beat += note.d; }
  const sliceKey = (from, to) =>
    sig.filter((s) => s.beat >= from && s.beat < to).map((s) => `${(s.beat - from).toFixed(3)}${s.key}`).join('|');

  for (let block = 2; block <= total / 2; block += 1) {
    if (total % block !== 0) continue;
    let ok = true;
    for (let start = 0; start < total && ok; start += block) {
      if (sliceKey(start, start + block / 2) !== sliceKey(start + block / 2, start + block)) ok = false;
    }
    if (ok) return block;
  }
  return null;
}

/** The same melody twice on one clock, the second entry genuinely late. */
export function buildRoundScore(score) {
  const entry = roundEntryBeats(score.notes);
  if (entry === null) return null;
  return {
    tempo: score.tempo,
    tracks: [
      { id: 'voice-1', notes: score.notes },
      { id: 'voice-2', notes: score.notes, offsetBeats: entry, gain: 0.82 }
    ]
  };
}

// ── the chapter ──────────────────────────────────────────────────────────────

const W = 240;
const H = 78;

// Painted plates, by scene. Every position is a percentage of the 4:3 plate
// (== the 4:3 stage), so the overlays track the painting at any stage size.
// Measured off the plate itself; re-measure if the plate is ever replaced.
const PLATES = {
  doorway: {
    art: 'assets/backgrounds/r01-doorway-plate.webp',
    // The painted lens: centre and radius (radius in % of plate WIDTH).
    lens: { x: 50.8, y: 41, r: 11.6 },
    // The score's contour: a band that enters from the doorway and runs
    // through the lens glass (viewBox units: 1000 x 750).
    ribbon: { x: 185, y: 262, w: 420, h: 96 },
    // Where the ribbon leaves the glass (viewBox units).
    exit: { x: 640, y: 308 },
    // The three painted brass hooks, top to bottom (viewBox units). A tag
    // hangs from each; the ribbon's branch meets the tag's eyelet.
    hooks: [{ x: 884, y: 176 }, { x: 884, y: 296 }, { x: 884, y: 400 }]
  },
  lane: {
    art: 'assets/backgrounds/r01-meet-sounds-plate.webp',
    // One continuous ribbon, two halves (viewBox units: 1000 x 750). Each half
    // is its own tune's contour from the score: London Bridge rides above the
    // painted bridge, Three Blind Mice descends along the painted brass rail.
    // Neither half is drawn by hand; only the joins between them are.
    ribbons: {
      bridge: { x: 95, y: 150, w: 380, h: 60 },
      lanterns: { x: 530, y: 175, w: 430, h: 85 }
    },
    // Tap areas over the painted objects (plate %), and the lantern glows.
    hits: {
      bridge: { x: 9, y: 19, w: 40, h: 36 },
      lanterns: { x: 52, y: 32, w: 45, h: 30 }
    },
    lanterns: [{ x: 61.5, y: 43 }, { x: 73, y: 48 }, { x: 85, y: 53.5 }],
    // The two painted console panels (plate %), in station order.
    panels: [{ x: 20.4, y: 63.3, w: 25.7, h: 10.5 }, { x: 53.7, y: 63.3, w: 25.9, h: 10.5 }]
  },
  // Spread C, measured on a 1600x1200 plate and checked against
  // `curation/ROOM-01-PLATES-C-D-PROMPTS.md`'s recorded tap targets. Two
  // bands rule the layout: the landscape header reaches plate-y 14.2 and the
  // dialogue wash starts at 73, so every label lives in 19..72.5. Recorded
  // numbers are the floor, never the ceiling — each tap area is the union of
  // what the plate records and what the plate actually paints, because a tap
  // area smaller than its prop is a tap that misses.
  machines: {
    art: 'assets/backgrounds/r01-spread-c-plate.webp',
    // The pop. The painted closed box is replaced by the open sprite at the
    // placement its own provenance records (ROOM-01-C-SPRITES-PROMPTS.md,
    // pixel (25, 20, 764, 694) on the 1600x1200 plate). The open sprite shows
    // the box and the spring but NOT the weasel — the weasel was composited at
    // plate x 19.5-24.8, y 18.6-24.8, which is ~40px on a 1024px stage: too
    // small to read, so the controller rejected it. The weasel is a SEPARATE
    // element (`r01-c-weasel.webp`), sized large and placed on top of the
    // spring so it pops up clearly when the highest note plays.
    pop: { art: 'assets/read-together/r01-c-box-open.webp', x: 1.56, y: 1.67, w: 47.75, h: 57.83 },
    // The weasel on top of the spring. The spring sits at plate x ~26-34, y ~6-10
    // (center of the open-box cavity); the weasel (269x640, aspect 0.42) is
    // sized at ~12% wide / ~29% tall so the head is clearly visible as it rises.
    // y=0 lets the head clear the top of the plate; the tail emerges from the
    // spring area at plate y ~20-29%.  Verified with box-open-placement.py: the
    // weasel's bottom third covers the spring, not the plate's painted text.
    popWeasel: { art: 'assets/read-together/r01-c-weasel.webp', x: 25.5, y: 9, w: 8.2, h: 26 },
    // Recorded: crank handle and shaft (1, 42, 20, 15), box body and closed lid
    // (15, 31, 36, 31); painted: body top rim y 28, right edge x 47, crank
    // x 12-23, y 35-60. Union, in plate %: x 1-51, y 28-62.
    hits: {
      crank: { x: 1, y: 28, w: 50, h: 34 },
      // Recorded: echo turntable including brass rim (57, 38, 36, 24);
      // composition line: x 55-92, y 27-69; painted disc x 56.5-88.5 with its
      // top edge at 32.5 and its bottom rim band ending at 53.6.
      turntable: { x: 55, y: 28, w: 38, h: 35 }
    },
    // Each machine's name on the blank wall above it. Both sit in the clear band
    // under the header, over the same wall the open lid rises against.
    plaques: {
      crank: { x: 5, y: 19, w: 19, h: 6.5 },
      turntable: { x: 57, y: 19, w: 36, h: 6.5 }
    },
    // The turntable's two grooves are code: the plate's own are not separately
    // resolvable at this size. Centre and radii in plate % (rx of plate WIDTH,
    // ry of plate HEIGHT), taken as the middle of the recorded box, the
    // composition box and the measured disc. Invisible at rest; each lights
    // with the voice that is singing it, which is what makes a round look like
    // one melody twice.
    grooves: { x: 73, y: 46, rx: 17.5, ry: 11.5, inner: 0.68 },
    // What the child noticed, one slip each, laid along the painted evidence
    // rail (recorded group 20, 64, 66, 12; the five painted rest centres
    // measured 26.5, 41, 56.5, 70.5, 82.5). Three zones across it, no overlap,
    // all above the dialogue wash. The round's tab and then its note share the
    // last zone, so hearing the round visibly replaces the offer with the fact.
    slips: {
      crank: { x: 20, y: 64.5, w: 22, h: 7.5 },
      turntable: { x: 43, y: 64.5, w: 22, h: 7.5 },
      round: { x: 66, y: 64.5, w: 20, h: 7.5 }
    }
  },
  // Spread D, same two rules. Recorded: five evidence rests (12, 51, 14, 10)
  // and friends — their centres measured 19, 34, 49, 65, 80, which is the
  // recorded box exactly, so the recorded numbers are used as they stand.
  mapdesk: {
    art: 'assets/backgrounds/r01-spread-d-plate.webp',
    // The five painted token trays, grown a percent for the rims actually
    // painted around each blank interior. These are LEFT edges, as recorded.
    trays: { x: [12, 27, 42, 58, 73], y: 50, w: 14, h: 11.5 },
    // The card, over the desk's own bright recess (recorded 33, 61, 34, 15),
    // stopped at the dialogue wash, and the tab that puts it on the map —
    // beside the card on the blank desk, because the desk has nothing below it.
    card: { x: 33, y: 62, w: 34, h: 11 },
    placeTab: { x: 6, y: 62, w: 24, h: 11 }
    // The two exit routes ("Back to the map", "Explore this workshop") are
    // rendered as compact footer buttons once the card is placed — see render()'s
    // rt-foot. They were originally plate-positioned pills but the controller
    // rejected them for covering the painted plate.
  }
};

const GUIDE_PORTRAITS = {
  curious: 'assets/guides/mouse-curious.webp',
  knowing: 'assets/guides/owl-knowing.webp'
};

// Small tag charms, drawn rather than typed so they read as pictures on the
// parchment. Keyed by label id; anything unlisted falls back to its data charm.
const TAG_ICONS = {
  twinkle: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.7l1-6.1L3.2 9.3l6.1-.9z" fill="currentColor"/></svg>',
  baa: '<svg viewBox="0 0 32 24" aria-hidden="true"><g fill="#fffdf6" stroke="#6b5a45" stroke-width="1.1"><circle cx="11" cy="10" r="4.2"/><circle cx="16" cy="8.6" r="4.4"/><circle cx="21" cy="10.4" r="4"/><circle cx="13.5" cy="13.6" r="4"/><circle cx="19" cy="13.8" r="4"/></g><ellipse cx="25.6" cy="11.2" rx="3.2" ry="2.7" fill="#3b3430"/><g stroke="#3b3430" stroke-width="1.8" stroke-linecap="round"><path d="M12 17v4.5M15.5 17.4v4.2M19 17.4v4.2M22 17v4.5"/></g></svg>',
  abc: '<span class="rt-tag__abc" aria-hidden="true"><b>A</b><b>B</b><b>C</b></span>'
};

export function createChapter(deps) {
  const { stage, engine, player, journey, pieceById, companionById, exitToExplore, exitToWing,
    canPlaySound = () => true, atmosphere = () => {} } = deps;

  configureMapBridge({ engine });

  let chapter = null;
  let spreadIndex = 0;
  let state = null;
  let playing = null;   // { pieceId, which, trackStops }

  const freshState = () => ({
    labelsTried: new Set(),
    activeLabel: null,
    stationsHeard: new Set(),
    roundHeard: false,
    mapIndex: 0,
    mapCorrect: false,
    mapFeedback: '',
    mapMisses: 0,
    mapWrongPiece: '',
    mapWrongSequence: 0,
    heardOnce: new Set(),
    noteFor: null,
    mapIntroSpoken: false,
    mapCompleteSpoken: false
  });

  const spread = () => chapter.spreads[spreadIndex];

  function scoreFor(p, which) {
    if (which === 'excerpt') return p.excerpt || p.full;
    return p.full || p.excerpt;
  }

  // ── playback ───────────────────────────────────────────────────────────────

  function stop() {
    player.stop();
    engine.duck('piece', false);
    playing = null;
    paintPlaying();
    stopMapBridgeClip();
    atmosphere();               // the page's tune comes back
  }

  function play(pieceId, which, opts = {}) {
    const p = pieceById(pieceId);
    const score = opts.score || scoreFor(p, which);
    if (!score) return;
    if (!canPlaySound()) return;

    // Same tap twice is a stop. A child who taps the box again expects the box
    // to stop, not to start a second box.
    if (playing && playing.pieceId === pieceId && playing.which === which && player.playing) {
      stop();
      return;
    }

    stop();
    engine.setInstrument(companionById(journey.companionId));
    engine.duck('piece', true);

    playing = { pieceId, which, popIndex: opts.popIndex ?? -1, popped: false };
    player.onNote = (_i, slot) => onNote(slot);
    player.onFinish = () => {
      const finished = playing;
      playing = null;
      engine.duck('piece', false);
      atmosphere();
      if (finished) {
        state.heardOnce.add(`${finished.pieceId}:${finished.which}`);
        opts.onFinish?.();
      }
      render();
    };
    player.load(score);
    player.play();
    paintPlaying();
    atmosphere();               // the page's tune steps aside for the piece
  }

  // The moving highlight. Driven by the player's own AudioContext-derived
  // timeline, so the picture cannot slide out of step with the sound.
  function onNote(slot) {
    // Every drawing of the playing tune follows it (a painted spread can show
    // one tune twice: on the ribbon and in its console strip); a page with a
    // single contour keeps its old behaviour.
    const all = [...stage.querySelectorAll('[data-live-contour]')];
    const mine = playing ? all.filter((h) => h.dataset.liveContour === `c-${playing.pieceId}-${playing.which}`) : [];
    const hosts = mine.length ? mine : all.slice(0, 1);
    all.forEach((h) => { if (!hosts.includes(h)) { const d = h.querySelector('.rt-contour__dot'); if (d) d.style.opacity = '0'; } });
    for (const host of hosts) {
      const dot = host.querySelector('.rt-contour__dot');
      const stops = host.__stops || [];
      const at = slot && slot.track !== 'voice-2' ? stops[slot.index] : null;
      if (dot) {
        if (at) { dot.setAttribute('cx', at.x); dot.setAttribute('cy', at.y); dot.style.opacity = '1'; }
        else dot.style.opacity = '0';
      }
    }
    // The second voice lights its own ribbon, which is what makes a round look
    // like one melody twice instead of two different tunes.
    const echo = stage.querySelector('[data-echo-ribbon]');
    if (echo) echo.classList.toggle('is-lit', !!slot && slot.track === 'voice-2');
    const lead = stage.querySelector('[data-lead-ribbon]');
    if (lead) lead.classList.toggle('is-lit', !!slot && slot.track !== 'voice-2');

    if (playing && playing.popIndex >= 0 && slot && slot.index === playing.popIndex && !playing.popped) {
      playing.popped = true;
      // Remembered on the spread state so a re-render (the tune ending) keeps the
      // box open and the weasel up, instead of snapping shut the moment it popped.
      if (state) state.boxPopped = true;
      stage.querySelector('[data-popbox]')?.classList.add('is-open');
    }
  }

  function paintPlaying() {
    stage.querySelectorAll('[data-rt-play]').forEach((el) => {
      const [id, which] = el.dataset.rtPlay.split(':');
      el.classList.toggle('is-playing', !!playing && playing.pieceId === id && playing.which === which);
    });
    stage.classList.toggle('is-listening', !!playing);
    stage.dataset.playing = playing ? playing.pieceId : '';
  }

  // ── progress ───────────────────────────────────────────────────────────────

  function spreadDone() {
    const need = spread().requires || {};
    if (need.labelsTried && state.labelsTried.size < need.labelsTried) return false;
    if (need.stationsHeard && state.stationsHeard.size < need.stationsHeard) return false;
    if (need.roundHeard && !state.roundHeard) return false;
    if (need.mapMatches && state.mapIndex < need.mapMatches) return false;
    return true;
  }

  // ── drawing ────────────────────────────────────────────────────────────────

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function dialogueMarkup(lines) {
    return lines.map((d) => `
      <p class="rt-line rt-line--${d.who}"><span class="rt-who">${d.who === 'curious' ? 'Curious' : 'Knowing'}</span>${esc(d.line)}</p>`).join('');
  }

  // Painted spreads: a painted portrait and a speech bubble per line. The mouse
  // and the owl come from the owner's Doorway concept (2026-09-24); the
  // permanent guide cast is still formally open, so they live only here.
  function paintedDialogueMarkup(lines) {
    return lines.map((d) => `
      <div class="rt-say rt-say--${d.who}">
        <span class="rt-portrait" aria-hidden="true">
          <img class="rt-portrait__img" src="${GUIDE_PORTRAITS[d.who]}" alt="">
          <small>${d.who === 'curious' ? 'curious' : 'knowing'}</small>
        </span>
        <p class="rt-bubble"><span class="rt-sr">${d.who === 'curious' ? 'Curious' : 'Knowing'}: </span>${esc(d.line)}</p>
      </div>`).join('');
  }

  function contourMarkup(pieceId, which, { live = false, small = false } = {}) {
    const p = pieceById(pieceId);
    const score = scoreFor(p, which);
    if (!score) return '';
    const w = small ? 120 : W;
    const h = small ? 44 : H;
    const pts = contourPoints(score.notes, w, h);
    const stops = contourStops(score.notes, w, h);
    const id = `c-${pieceId}-${which}`;
    return `
      <svg class="rt-contour${small ? ' rt-contour--small' : ''}" viewBox="0 0 ${w} ${h}" role="img"
           aria-label="The shape of ${esc(p.shortTitle || p.title)}, drawn from its notes"
           ${live ? `data-live-contour="${id}"` : ''}>
        <polyline class="rt-contour__line" points="${pts}"></polyline>
        ${live ? '<circle class="rt-contour__dot" r="5" cx="-20" cy="-20"></circle>' : ''}
      </svg>`;
  }

  // Attach the stop tables after innerHTML, since they are data not markup.
  function bindContours() {
    stage.querySelectorAll('[data-live-contour]').forEach((svg) => {
      const [, pieceId, which] = svg.dataset.liveContour.match(/^c-(.+)-([^-]+)$/) || [];
      if (!pieceId) return;
      const p = pieceById(pieceId);
      const score = scoreFor(p, which);
      if (!score) return;
      const d = svg.dataset;
      if (d.cw) {
        // A ribbon laid over a painted plate: same derivation, offset into place.
        const ox = +d.cx0; const oy = +d.cy0;
        svg.__stops = contourStops(score.notes, +d.cw, +d.ch)
          .map((at) => (at ? { x: at.x + ox, y: at.y + oy } : null));
      } else {
        svg.__stops = contourStops(score.notes, W, H);
      }
    });
  }

  function guidesMarkup(spr) {
    // Two reserved zones, no identities. The permanent cast is unresolved, so
    // the wireframe holds the composition open rather than casting it by
    // accident: whatever is drawn here first is what everyone argues from.
    return `
      <div class="rt-guide rt-guide--curious" aria-hidden="true"><span>?</span><small>curious</small></div>
      <div class="rt-guide rt-guide--knowing" aria-hidden="true"><span>!</span><small>knowing</small></div>`;
  }

  function spreadA(spr) {
    const heard = state.heardOnce.has(`${spr.invite.pieceId}:${spr.invite.which}`);
    const active = spr.labels.find((l) => l.id === state.activeLabel);
    const plate = PLATES[spr.scene];
    if (!plate) return spreadAWireframe(spr, heard, active);

    const p = pieceById(spr.invite.pieceId);
    const score = scoreFor(p, spr.invite.which);
    const rb = plate.ribbon;
    const pts = score ? contourPoints(score.notes, rb.w, rb.h) : '';
    const first = pts.split(' ')[0]?.split(',') || [0, 0];
    const last = pts.split(' ').pop()?.split(',') || [0, 0];
    const ex = plate.exit;
    // From the doorway to the tune's first note, and from its last note out of
    // the glass — decorative leads only; every bend between them is the score.
    const leadIn = `M 60 ${rb.y + rb.h * 0.62} C 100 ${rb.y + rb.h * 0.62}, ${rb.x - 30} ${+first[1] + rb.y}, ${rb.x + +first[0]} ${+first[1] + rb.y}`;
    const leadOut = `M ${rb.x + +last[0]} ${+last[1] + rb.y} C ${rb.x + +last[0] + 12} ${+last[1] + rb.y}, ${ex.x - 12} ${ex.y}, ${ex.x} ${ex.y}`;
    const branches = plate.hooks.map((h, i) => {
      const l = spr.labels[i];
      const lit = heard && (!state.activeLabel || state.activeLabel === l?.id);
      // The eyelet: the tag is 17% of the plate wide (170 units), centred on
      // its hook, with its point at mid-height (12% of the plate tall, so 45).
      const ey = h.y + 45;
      const exx = h.x - 78;
      return `<path class="rt-flow__branch${lit ? ' is-lit' : ''}" d="M ${ex.x} ${ex.y} C ${ex.x + 70} ${ex.y}, ${exx - 80} ${ey}, ${exx} ${ey}"></path>`;
    }).join('');
    const lens = plate.lens;

    return `
      <div class="rt-scene rt-scene--doorway rt-scene--painted${heard ? ' is-heard' : ''}" style="background-image:url(${plate.art})">
        <svg class="rt-flow" viewBox="0 0 1000 750" aria-hidden="true">
          <defs>
            <filter id="rt-glow" x="-20%" y="-60%" width="140%" height="220%">
              <feGaussianBlur stdDeviation="5" result="b"></feGaussianBlur>
              <feMerge><feMergeNode in="b"></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge>
            </filter>
          </defs>
          <g class="rt-flow__branches">${branches}</g>
          <path class="rt-flow__lead" d="${leadIn}"></path>
          <path class="rt-flow__lead" d="${leadOut}"></path>
        </svg>
        <svg class="rt-flow rt-flow--ribbon" viewBox="0 0 1000 750" role="img" data-lead-ribbon
             aria-label="The shape of ${esc(p.shortTitle || p.title)}, drawn from its notes"
             data-live-contour="c-${spr.invite.pieceId}-${spr.invite.which}"
             data-cx0="${rb.x}" data-cy0="${rb.y}" data-cw="${rb.w}" data-ch="${rb.h}">
          <g transform="translate(${rb.x} ${rb.y})">
            <polyline class="rt-contour__halo" points="${pts}"></polyline>
            <polyline class="rt-contour__line" points="${pts}"></polyline>
          </g>
          <circle class="rt-contour__dot" r="9" cx="-40" cy="-40"></circle>
        </svg>

        <button class="rt-lens rt-lens--painted" data-rt-invite data-rt-play="${spr.invite.pieceId}:${spr.invite.which}"
                aria-label="${esc(spr.invite.label)}"
                style="--lx:${lens.x}%;--ly:${lens.y}%;--lr:${lens.r}%">
          <span class="rt-lens__glass"></span>
          <span class="rt-lens__cap">${esc(spr.invite.label)}</span>
        </button>

        <div class="rt-tagrail" ${heard ? 'role="group" aria-label="Names for this tune"' : 'aria-hidden="true"'}>
          ${plate.hooks.map((h, i) => {
            const l = spr.labels[i];
            const pos = `style="--tx:${h.x / 10}%;--ty:${h.y / 7.5}%"`;
            if (!heard || !l) return `<span class="rt-hang rt-tagslot" ${pos}><span class="rt-hang__card"><span class="rt-tagslot__placeholder" aria-hidden="true"><span>${RT_MUSIC}</span><span>?</span></span></span></span>`;
            return `
              <button class="rt-hang rt-tag${state.activeLabel === l.id ? ' is-current' : ''}" data-rt-label="${l.id}" ${pos}>
                <span class="rt-hang__card">
                  <span class="rt-tag__text">${esc(l.text)}</span>
                  <span class="rt-tag__charm" aria-hidden="true">${TAG_ICONS[l.id] || l.charm}</span>
                </span>
              </button>`;
          }).join('')}
        </div>
        ${active?.note ? `<p class="rt-note rt-note--slip">${esc(active.note)}</p>` : ''}
      </div>`;
  }

  // The pre-plate layout, kept for a scene whose plate is not painted yet.
  function spreadAWireframe(spr, heard, active) {
    return `
      <div class="rt-scene rt-scene--doorway">
        <div class="rt-door" aria-hidden="true"></div>
        <div class="rt-bench" aria-hidden="true"></div>
        <button class="rt-lens" data-rt-invite data-rt-play="${spr.invite.pieceId}:${spr.invite.which}"
                aria-label="${esc(spr.invite.label)}">
          <span class="rt-lens__glass"></span>
          <span class="rt-lens__cap">${esc(spr.invite.label)}</span>
        </button>
        <div class="rt-ribbon" data-lead-ribbon>
          ${contourMarkup(spr.invite.pieceId, spr.invite.which, { live: true })}
        </div>
        ${heard ? `
          <div class="rt-tags" role="group" aria-label="Names for this tune">
            ${spr.labels.map((l) => `
              <button class="rt-tag${state.activeLabel === l.id ? ' is-current' : ''}" data-rt-label="${l.id}">
                <span class="rt-tag__charm" aria-hidden="true">${TAG_ICONS[l.id] || l.charm}</span>${esc(l.text)}
              </button>`).join('')}
          </div>` : ''}
        ${active?.note ? `<p class="rt-note">${esc(active.note)}</p>` : ''}
        ${guidesMarkup(spr)}
      </div>`;
  }

  function stationMarkup(st, extra = '') {
    const done = state.stationsHeard.has(st.id);
    return `
      <div class="rt-station${done ? ' is-done' : ''}">
        <button class="rt-station__hit" data-rt-station="${st.id}" data-rt-play="${st.pieceId}:${st.which}">
          <span class="rt-station__shape rt-station__shape--${st.id}" aria-hidden="true"></span>
          <span class="rt-station__label">${esc(st.label)}</span>
        </button>
        ${done ? `<p class="rt-note">${esc(st.note)}</p>` : ''}
        ${extra}
      </div>`;
  }

  // A contour laid into a painted place: the same derivation as contourMarkup,
  // with the geometry the stop table needs to follow it.
  function placedContour(pieceId, which, box, { dotR = 9 } = {}) {
    const p = pieceById(pieceId);
    const score = scoreFor(p, which);
    const pts = score ? contourPoints(score.notes, box.w, box.h) : '';
    return {
      pts,
      first: (pts.split(' ')[0] || '0,0').split(',').map(Number),
      last: (pts.split(' ').pop() || '0,0').split(',').map(Number),
      attrs: `data-live-contour="c-${pieceId}-${which}" data-cx0="${box.x}" data-cy0="${box.y}" data-cw="${box.w}" data-ch="${box.h}"`,
      dotR
    };
  }

  // A smooth ribbon through the score's own points: every note is still a
  // point the curve passes through (and where the dot lands); only the
  // corners between notes are rounded, so it reads as a ribbon, not a graph.
  function ribbonPath(pts) {
    const p = pts.split(' ').filter(Boolean).map((xy) => xy.split(',').map(Number));
    if (p.length < 2) return '';
    let d = `M ${p[0][0]} ${p[0][1]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] || p[i]; const p1 = p[i]; const p2 = p[i + 1]; const p3 = p[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0]} ${p2[1]}`;
    }
    return d;
  }

  function spreadB(spr) {
    const plate = PLATES[spr.scene];
    if (!plate) return spreadBWireframe(spr);
    const [lb, tbm] = spr.stations;
    const R = plate.ribbons;
    const a = placedContour(lb.pieceId, lb.which, R[lb.id]);
    const b = placedContour(tbm.pieceId, tbm.which, R[tbm.id]);
    const ax = (i) => R[lb.id].x + a[i][0]; const ay = (i) => R[lb.id].y + a[i][1];
    const bx = (i) => R[tbm.id].x + b[i][0]; const by = (i) => R[tbm.id].y + b[i][1];
    const leadIn = `M 0 ${ay('first') + 30} C 30 ${ay('first') + 30}, ${ax('first') - 30} ${ay('first')}, ${ax('first')} ${ay('first')}`;
    const join = `M ${ax('last')} ${ay('last')} C ${ax('last') + 40} ${ay('last')}, ${bx('first') - 40} ${by('first')}, ${bx('first')} ${by('first')}`;
    const leadOut = `M ${bx('last')} ${by('last')} C ${bx('last') + 20} ${by('last')}, 990 ${by('last') + 10}, 1010 ${by('last') + 14}`;
    const half = (st, c) => `
      <svg class="rt-flow rt-flow--ribbon rt-flow--${st.id}" viewBox="0 0 1000 750" role="img" ${c.attrs}
           aria-label="The shape of ${esc(st.label)}, drawn from its notes">
        <g transform="translate(${R[st.id].x} ${R[st.id].y})">
          <path class="rt-contour__halo" d="${ribbonPath(c.pts)}"></path>
          <path class="rt-contour__line" d="${ribbonPath(c.pts)}" data-points="${c.pts}"></path>
        </g>
        <circle class="rt-contour__dot" r="9" cx="-40" cy="-40"></circle>
      </svg>`;
    const hit = (st) => {
      const h = plate.hits[st.id];
      const done = state.stationsHeard.has(st.id);
      return `
        <div class="rt-station rt-station--painted${done ? ' is-done' : ''}" style="left:${h.x}%;top:${h.y}%;width:${h.w}%;height:${h.h}%">
          <button class="rt-station__hit" data-rt-station="${st.id}" data-rt-play="${st.pieceId}:${st.which}"
                  aria-label="Play ${esc(st.label)}"></button>
        </div>`;
    };
    const panel = (st, i) => {
      const box = plate.panels[i];
      const heard = state.stationsHeard.has(st.id);
      const pos = `style="left:${box.x}%;top:${box.y}%;width:${box.w}%;height:${box.h}%"`;
      const plaque = `<span class="rt-panel__plaque">${esc(st.label)}</span>`;
      if (!heard) return `<div class="rt-panel rt-panel--${st.id}" ${pos}>${plaque}</div>`;
      const c = placedContour(st.pieceId, st.which, { x: 0, y: 0, w: 300, h: 70 });
      return `
        <button class="rt-panel rt-panel--${st.id} rt-strip" data-rt-play="${st.pieceId}:${st.which}" ${pos}
                aria-label="Play ${esc(st.label)} again">
          ${plaque}
          <svg class="rt-contour rt-panel__contour" viewBox="-6 -6 312 82" preserveAspectRatio="none" ${c.attrs} aria-hidden="true">
            <polyline class="rt-contour__line" points="${c.pts}"></polyline>
            <circle class="rt-contour__dot" r="5" cx="-40" cy="-40"></circle>
          </svg>
        </button>
        <p class="rt-panel__note" style="left:${box.x}%;top:${box.y + box.h + 1.2}%;width:${box.w}%">${esc(st.note)}</p>`;
    };
    return `
      <div class="rt-scene rt-scene--lane rt-scene--painted" style="background-image:url(${plate.art})">
        <svg class="rt-flow" viewBox="0 0 1000 750" aria-hidden="true">
          <defs>
            <filter id="rt-glow" x="-20%" y="-60%" width="140%" height="220%">
              <feGaussianBlur stdDeviation="5" result="b"></feGaussianBlur>
              <feMerge><feMergeNode in="b"></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge>
            </filter>
          </defs>
          <path class="rt-flow__lead" d="${leadIn}"></path>
          <path class="rt-flow__lead" d="${join}"></path>
          <path class="rt-flow__lead" d="${leadOut}"></path>
        </svg>
        ${half(lb, a)}
        ${half(tbm, b)}
        <div class="rt-lanterns" aria-hidden="true">
          ${plate.lanterns.map((l, i) => `<span class="rt-lantern" style="left:${l.x}%;top:${l.y}%;--i:${i}"></span>`).join('')}
        </div>
        ${spr.stations.map(hit).join('')}
        <div class="rt-console" aria-label="What you have noticed so far">
          ${spr.stations.map(panel).join('')}
        </div>
      </div>`;
  }

  function spreadBWireframe(spr) {
    return `
      <div class="rt-scene rt-scene--lane">
        <div class="rt-channel" aria-hidden="true"></div>
        <div class="rt-stations">
          ${spr.stations.map((st) => stationMarkup(st)).join('')}
        </div>
        <div class="rt-rail" aria-label="What you have noticed so far">
          ${spr.stations.filter((st) => state.stationsHeard.has(st.id)).map((st) => `
            <button class="rt-strip" data-rt-play="${st.pieceId}:${st.which}">
              ${contourMarkup(st.pieceId, st.which, { small: true })}
              <span>${esc(st.label)}</span>
            </button>`).join('')}
        </div>
        ${guidesMarkup(spr)}
      </div>`;
  }

  function spreadC(spr) {
    const plate = PLATES[spr.scene];
    if (!plate) return spreadCWireframe(spr);
    const crank = spr.stations[0];
    const turn = spr.stations[1];
    const p = pieceById(turn.pieceId);
    const canRound = !!buildRoundScore(scoreFor(p, turn.which));
    const offerRound = state.stationsHeard.has(turn.id) && canRound;
    const box = (b) => `left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%`;

    // The two grooves, as rings on the measured rim: the outer one IS the rim,
    // the inner one 0.68 of it. Neither is drawn until its voice sings, so a
    // still turntable is just the painted one.
    const ring = (k) => {
      const g = plate.grooves;
      return `left:${g.x - g.rx * k}%;top:${g.y - g.ry * k}%;width:${g.rx * 2 * k}%;height:${g.ry * 2 * k}%`;
    };

    const hit = (st) => {
      const done = state.stationsHeard.has(st.id);
      return `
        <div class="rt-station rt-station--painted${done ? ' is-done' : ''}" style="${box(plate.hits[st.id])}">
          <button class="rt-station__hit" data-rt-station="${st.id}" data-rt-play="${st.pieceId}:${st.which}"
                  aria-label="Play ${esc(st.label)}"></button>
        </div>`;
    };
    // The machine's own name, on the blank wall above it.
    const plaque = (st) => `<span class="rt-plaque" style="${box(plate.plaques[st.id])}">${esc(st.label)}</span>`;
    // What the child noticed, on a slip laid on the painted evidence rail.
    // `pointer-events: none` in CSS: a slip is a consequence, not a control,
    // and one that swallowed taps would steal them from the machine above it.
    const slip = (st) => state.stationsHeard.has(st.id)
      ? `<p class="rt-slip" style="${box(plate.slips[st.id])}">${esc(st.note)}</p>` : '';
    const roundZone = box(plate.slips.round);
    // The round's offer, and then the round's own note, in the same place on the
    // rail: the tab is where the thought goes, so hearing it fills the tab in
    // rather than adding a fourth thing to a spread that has no room for one.
    const roundMarkup = state.roundHeard
      ? `<p class="rt-slip" style="${roundZone}">${esc(spr.round.note)}</p>`
      : offerRound
        ? `<button class="rt-echo-tab rt-echo-tab--painted" data-rt-round style="${roundZone}"
                   aria-label="${esc(spr.round.tab)}">${esc(spr.round.tab)}</button>`
        : '';

    return `
      <div class="rt-scene rt-scene--machines rt-scene--painted" style="background-image:url(${plate.art})">
        <div class="rt-turntable rt-turntable--painted" aria-hidden="true">
          <span class="rt-groove rt-groove--lead" style="${ring(1)}" data-lead-ribbon></span>
          <span class="rt-groove rt-groove--echo${state.roundHeard ? '' : ' is-dim'}" style="${ring(plate.grooves.inner)}" data-echo-ribbon></span>
        </div>
        <div class="rt-popbox rt-popbox--painted${state.boxPopped ? ' is-open' : ''}" data-popbox aria-hidden="true">
          <img class="rt-popbox__spring" src="${plate.pop.art}" alt="" decoding="async"
               style="${box(plate.pop)}">
          <img class="rt-popbox__weasel" src="${plate.popWeasel.art}" alt="" decoding="async"
               style="${box(plate.popWeasel)}">
        </div>
        ${[crank, turn].map(plaque).join('')}
        ${[crank, turn].map(hit).join('')}
        ${slip(crank)}
        ${slip(turn)}
        ${roundMarkup}
      </div>`;
  }

  // The pre-plate layout, kept for a scene whose plate is not painted yet.
  function spreadCWireframe(spr) {
    const crank = spr.stations[0];
    const turn = spr.stations[1];
    const p = pieceById(turn.pieceId);
    const canRound = !!buildRoundScore(scoreFor(p, turn.which));
    const offerRound = state.stationsHeard.has(turn.id) && canRound;
    return `
      <div class="rt-scene rt-scene--machines">
        <div class="rt-machines">
          ${stationMarkup(crank, `<div class="rt-popbox" data-popbox aria-hidden="true"><span class="rt-popbox__lid"></span><span class="rt-popbox__pop">!</span></div>`)}
          ${stationMarkup(turn, `
            <div class="rt-turntable" aria-hidden="true">
              <span class="rt-groove rt-groove--lead" data-lead-ribbon></span>
              <span class="rt-groove rt-groove--echo${state.roundHeard ? '' : ' is-dim'}" data-echo-ribbon></span>
            </div>
            ${offerRound ? `<button class="rt-echo-tab${state.roundHeard ? ' is-done' : ''}" data-rt-round>${esc(spr.round.tab)}</button>` : ''}
            ${state.roundHeard ? `<p class="rt-note">${esc(spr.round.note)}</p>` : ''}`)}
        </div>
        ${guidesMarkup(spr)}
      </div>`;
  }

  function spreadD(spr) {
    const plate = PLATES[spr.scene];
    if (!plate) return spreadDWireframe(spr);
    const box = (b) => `left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%`;
    const complete = state.mapIndex >= spr.tokens.length;
    const current = spr.tokens[Math.min(state.mapIndex, spr.tokens.length - 1)];
    // Keep three deterministic choices without teaching "always tap the first
    // card". The correct contour moves left, middle, right across questions.
    const choiceOffsets = [[0, 1, 2], [1, 0, 2], [1, 2, 0]][state.mapIndex % 3];
    const choices = complete ? [] : choiceOffsets.map((offset) => spr.tokens[(state.mapIndex + offset) % spr.tokens.length]);
    const choice = (t, i) => {
      const isAnswer = t.pieceId === current.pieceId;
      const classes = [
        'rt-map-choice',
        state.mapCorrect && isAnswer ? 'is-correct' : '',
        !state.mapCorrect && state.mapWrongPiece === t.pieceId ? 'is-wrong' : '',
        !state.mapCorrect && state.mapMisses >= 3 && isAnswer ? 'is-revealed' : ''
      ].filter(Boolean).join(' ');
      return `<button class="${classes}"
      data-rt-map-choice="${t.pieceId}" style="${box({ x: [15, 39, 63][i], y: 48, w: 22, h: 18 })}"
      aria-label="Choose the shape of ${esc(t.text)}${state.mapMisses >= 3 && isAnswer ? ' — this is the matching shape' : ''}" ${state.mapCorrect ? 'disabled' : ''}>
      ${contourMarkup(t.pieceId, t.which, { small: true })}<span>${esc(t.text)}</span></button>`;
    };
    return `
      <div class="rt-scene rt-scene--mapdesk rt-scene--painted" style="background-image:url(${plate.art})">
        ${complete ? `<p class="rt-map-complete" style="${box({ x: 25, y: 43, w: 50, h: 22 })}">${esc(MAP_BRIDGE_CLIP_TEXTS['mapbridge-complete'])}</p>` : `
          <p class="rt-map-question">Which shape matches this tune? <span>${state.mapIndex + 1} of ${spr.tokens.length}</span></p>
          <button class="rt-map-hear${!state.mapCorrect && state.mapMisses === 2 ? ' is-hint' : ''}" data-rt-play="${current.pieceId}:${current.which}">${RT_PLAY} Hear the tune</button>
          <div class="rt-map-choices" role="group" aria-label="Choose one shape">${choices.map(choice).join('')}</div>
          <p class="rt-map-feedback" aria-live="polite">${esc(state.mapFeedback)}</p>
          ${state.mapCorrect ? '<button class="rt-map-next" data-rt-map-next>Next tune</button>' : ''}`}
      </div>`;
  }

  // The pre-plate layout, kept for a scene whose plate is not painted yet.
  function spreadDWireframe(spr) {
    return `
      <div class="rt-scene rt-scene--mapdesk">
        <div class="rt-desk" aria-hidden="true"></div>
        <div class="rt-card${state.cardPlaced ? ' is-placed' : ''}">
          <p class="rt-card__line">${esc(spr.card.line)}</p>
          <ul class="rt-card__cues">
            ${spr.card.cues.map((c) => `<li data-rt-cue="${c.id}">${esc(c.text)}</li>`).join('')}
          </ul>
          ${state.cardPlaced ? '' : `<button class="rt-card__place" data-rt-place>Put the card on the map</button>`}
        </div>
        <div class="rt-tokens" aria-label="Everything you heard in this room">
          ${spr.tokens.map((t) => `
            <button class="rt-token" data-rt-play="${t.pieceId}:${t.which}" data-rt-token="${t.pieceId}">
              ${contourMarkup(t.pieceId, t.which, { small: true })}
              <span>${esc(t.text)}</span>
            </button>`).join('')}
        </div>
        ${state.cardPlaced ? `
          <div class="rt-routes">
            <button class="rt-route" data-rt-exit="explore">Explore this workshop</button>
            <button class="rt-route" data-rt-exit="wing">Back to the map</button>
          </div>` : ''}
        ${guidesMarkup(spr)}
      </div>`;
  }

  function render() {
    const spr = spread();
    const done = spreadDone();
    const body = { A: spreadA, B: spreadB, C: spreadC, D: spreadD }[spr.id](spr);

    const plate = PLATES[spr.scene];
    const talk = done ? [...spr.dialogue.open, ...spr.dialogue.done] : spr.dialogue.open;

    stage.className = `stage stage--chapter${plate ? ' stage--painted' : ''}`;
    // The plate is painted on the scene box, not the stage: in landscape the box
    // IS the stage; in portrait the stage fills the screen and the box is a 4:3
    // band across it, so the overlays still track the painting (styles.css).
    stage.style.backgroundImage = '';
    document.body.classList.toggle('rt-painted', !!plate);
    stage.innerHTML = `
      <div class="rt${plate ? ` rt--painted rt--${spr.scene}` : ''}">
        <div class="rt-top">
          <button class="round-btn" data-rt-back aria-label="Back">${RT_BACK}</button>
          <div class="rt-head">
            <h1>${esc(spr.title)}</h1>
            <p>${esc(spr.opening)}</p>
          </div>
          ${plate ? '<span class="rt-top__balance" aria-hidden="true"></span>'
            : '<span class="rt-flag" title="Placeholder scenes: the painted plates are not made yet">wireframe</span>'}
        </div>

        <ol class="rt-marks" aria-label="Where you are in this chapter">
          ${chapter.markers.map((m, i) => `
            <li class="rt-mark${i === spreadIndex ? ' is-current' : ''}${i < spreadIndex ? ' is-done' : ''}">
              <span>${esc(m)}</span>
            </li>`).join('')}
        </ol>

        ${body}

        <div class="rt-talk">
          ${plate ? paintedDialogueMarkup(talk) : dialogueMarkup(talk)}
        </div>

        <div class="rt-foot">
          ${spr.scene === 'mapdesk' && spreadDone()
            ? `<button class="rt-btn rt-btn--quiet" data-rt-exit="wing">Back to the map</button>
               <button class="rt-btn" data-rt-exit="explore">Explore this workshop</button>`
            : `<button class="rt-btn rt-btn--quiet" data-rt-explore>Skip to Explore</button>`}
          ${spreadIndex < chapter.spreads.length - 1
            ? `<button class="rt-btn${done ? ' is-ready' : ''}" data-rt-next>Continue</button>`
            : ''}
        </div>
      </div>`;
    bindContours();
    paintPlaying();

    // Map Bridge voice lines: intro on first entry, correct/try-again on tap,
    // complete when the last match is made. The bubble text is already rendered,
    // so a missing clip is a silent audio failure, not a silent control.
    if (spr.scene === 'mapdesk') {
      const complete = state.mapIndex >= spr.tokens.length;
      if (complete && !state.mapCompleteSpoken) {
        state.mapCompleteSpoken = true;
        if (canPlaySound()) speakMapBridgeClip('mapbridge-complete');
      } else if (!complete && !state.mapIntroSpoken) {
        state.mapIntroSpoken = true;
        if (canPlaySound()) speakMapBridgeClip('mapbridge-intro');
      }
    }
  }

  // ── clicks ─────────────────────────────────────────────────────────────────

  function click(target) {
    const spr = spread();

    if (target.closest('[data-rt-back]')) {
      stop();
      if (spreadIndex === 0) { exitToWing(); return true; }
      spreadIndex -= 1; render(); return true;
    }
    if (target.closest('[data-rt-next]')) { stop(); spreadIndex += 1; render(); return true; }
    if (target.closest('[data-rt-explore]')) { stop(); exitToExplore(); return true; }

    const exit = target.closest('[data-rt-exit]');
    if (exit) {
      stop();
      // The chapter has a visible end, and reaching it is what opens Explore.
      // Only this route counts: the "Skip to Explore" escape hatch above is for
      // an adult in a hurry and must not quietly mark the chapter as read.
      journey.finishChapter(chapter.roomId);
      if (exit.dataset.rtExit === 'explore') exitToExplore(); else exitToWing();
      return true;
    }

    const label = target.closest('[data-rt-label]');
    if (label) {
      const id = label.dataset.rtLabel;
      state.activeLabel = id;
      state.labelsTried.add(id);
      // Same score, every time. Being the same tune is the lesson.
      play(spr.invite.pieceId, spr.invite.which, { onFinish: () => {} });
      render();
      return true;
    }

    const round = target.closest('[data-rt-round]');
    if (round) {
      const st = spr.stations.find((s) => s.id === spr.round.stationId);
      const p = pieceById(st.pieceId);
      const score = buildRoundScore(scoreFor(p, st.which));
      if (score) {
        play(st.pieceId, 'round', { score, onFinish: () => { state.roundHeard = true; } });
      }
      render();
      return true;
    }

    const mapChoice = target.closest('[data-rt-map-choice]');
    if (mapChoice) {
      const current = spr.tokens[state.mapIndex];
      state.mapCorrect = mapChoice.dataset.rtMapChoice === current.pieceId;
      state.mapFeedback = state.mapCorrect ? MAP_BRIDGE_CLIP_TEXTS['mapbridge-correct'] : MAP_BRIDGE_CLIP_TEXTS['mapbridge-try-again'];
      if (canPlaySound()) {
        speakMapBridgeClip(state.mapCorrect ? 'mapbridge-correct' : 'mapbridge-try-again');
      }
      if (state.mapCorrect) {
        state.mapWrongPiece = '';
      } else {
        state.mapMisses += 1;
        state.mapWrongPiece = mapChoice.dataset.rtMapChoice;
        const sequence = ++state.mapWrongSequence;
        const index = state.mapIndex;
        setTimeout(() => {
          if (state.mapWrongSequence !== sequence || state.mapIndex !== index || state.mapCorrect) return;
          state.mapWrongPiece = '';
          render();
        }, 1000);
      }
      render();
      return true;
    }
    if (target.closest('[data-rt-map-next]')) {
      state.mapIndex += 1; state.mapCorrect = false; state.mapFeedback = '';
      state.mapMisses = 0; state.mapWrongPiece = ''; state.mapWrongSequence += 1;
      render(); return true;
    }

    const hit = target.closest('[data-rt-play]');
    if (hit) {
      const [pieceId, which] = hit.dataset.rtPlay.split(':');
      const station = hit.closest('[data-rt-station]') || target.closest('[data-rt-station]');
      const stationId = station?.dataset.rtStation || hit.dataset.rtStation;
      const opts = {};
      if (stationId) {
        const st = spr.stations?.find((s) => s.id === stationId);
        if (st?.popsOnHighestNote) {
          const score = scoreFor(pieceById(pieceId), which);
          opts.popIndex = highestNoteIndex(score.notes);
        }
        opts.onFinish = () => { state.stationsHeard.add(stationId); };
      }
      play(pieceId, which, opts);
      return true;
    }
    return false;
  }

  // ── api ────────────────────────────────────────────────────────────────────

  return {
    /** True when this room has an authored chapter the child has not finished. */
    isFor(roomId) {
      return !!chapterFor(roomId) && !journey.hasFinishedChapter(roomId);
    },
    open(roomId) {
      chapter = chapterFor(roomId);
      if (!chapter) return false;
      spreadIndex = 0;
      state = freshState();
      render();
      return true;
    },
    active() { return !!chapter; },
    close() { stop(); chapter = null; document.body.classList.remove('rt-painted'); },
    click,
    render
  };
}
