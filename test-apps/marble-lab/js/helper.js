/* helper.js — picks the pieces that are offered. Pure: no DOM, no three.js.
 * Owner 2026-12-29: "Marble lab -> hard to play". Nine pieces, most of them not fitting, and
 * ends that led nowhere. Now a few pieces are offered and every one of them works: after any
 * offered piece, each open end still has room for a basket, so a track can always be finished. */
import * as track from './track.js?v=91b4619b4-20261230010113';

const MIDDLE = ['STRAIGHT', 'LEFT', 'RIGHT', 'SLOPE', 'DROP', 'FUNNEL', 'SPIRAL', 'SPLIT'];
const FUN = ['FUNNEL', 'SPIRAL', 'DROP', 'SPLIT'];
const LONG = 18;
const same = (a, b) => a.x === b.x && a.z === b.z && a.level === b.level && a.dir === b.dir;

/* Can every open end still take a basket, all of them together? */
export function finishable(build) {
  let b = build;
  for (const e of track.openEnds(build)) {
    if (!track.canPlace(b, 'BASKET', e)) return false;
    b = track.place(b, 'BASKET', e);
  }
  return true;
}

/* How many more pieces could follow at this end (up to max)? */
function room(build, end, max) {
  if (max <= 0) return 0;
  let best = 0;
  for (const t of ['STRAIGHT', 'LEFT', 'RIGHT']) {
    if (!track.canPlace(build, t, end)) continue;
    const b = track.place(build, t, end), id = b.pieces.at(-1).id;
    const next = track.openEnds(b).find((e) => e.fromId === id);
    best = Math.max(best, 1 + (next ? room(b, next, max - 1) : max - 1));
    if (best >= max) break;
  }
  return best;
}

/* The pieces to offer at an end: all fit, none can strand her. rnd() gives 0..1. */
export function choices(build, end, rnd = Math.random, count = 3) {
  if (!end) return [];
  const before = track.openEnds(build).filter((e) => !same(e, end)).length;
  const placed = track.route(build, 1).pieces.length;
  const list = [];
  for (const t of MIDDLE) {
    if (!track.canPlace(build, t, end)) continue;
    const b = track.place(build, t, end);
    const id = b.pieces.at(-1).id;
    const next = track.openEnds(b).filter((e) => e.fromId === id);
    if (!next.length) { list.push({ t, joins: true, space: 9 }); continue; } // it closes a gap
    if (t === 'SPLIT' && before > 0) continue;                               // two branches at most
    if (!finishable(b)) continue;
    list.push({ t, joins: false, space: Math.min(...next.map((e) => room(b, e, 5))) });
  }
  const joins = list.filter((c) => c.joins).map((c) => c.t);
  if (joins.length) return joins.slice(0, count);

  const basket = track.canPlace(build, 'BASKET', end);
  // Long enough: only the basket is left, so a child who always taps the same place finishes too.
  if (basket && build.pieces.length >= LONG) return ['BASKET'];
  const most = Math.max(0, ...list.map((c) => c.space));
  const roomy = list.filter((c) => c.space >= Math.min(most, 3)); // nothing that walks into a corner
  const pool = (roomy.length ? roomy : list).map((c) => c.t);
  const take = (from) => { const i = Math.floor(rnd() * from.length); const t = from[i]; pool.splice(pool.indexOf(t), 1); return t; };
  const out = [];
  if (basket && (placed >= 7 || end.level <= 1 || !pool.length)) out.push('BASKET');
  const fun = pool.filter((t) => FUN.includes(t));
  if (fun.length) out.push(take(fun));
  while (out.length < count && pool.length) out.push(take(pool));
  return out.sort((a, b) => track.TYPES.indexOf(a) - track.TYPES.indexOf(b));
}
