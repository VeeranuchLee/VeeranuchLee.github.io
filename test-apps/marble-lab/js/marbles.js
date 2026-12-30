/* marbles.js — deterministic marble motion. No three.js.
 * On a track: rolls along samplePath, gains speed downhill (gravity along the slope) and loses it to friction.
 * Off a track: a real fall. It keeps the speed and direction it left with, lands on tracks, board or table,
 * bounces lower each time and rolls on the way it was going until friction stops it. Nothing ever adds height. */
import { route, samplePath, pieceRange, dirVec, LEVEL_H } from './track.js?v=867af9430-20261230190818';

const DT = 1 / 120, G = 9.8, R = 0.15, SPACING = 0.32, QUEUE_GAP = 0.45;
const ROLL_G = G * 5 / 7;                       // a solid ball that rolls gains 5/7 of what a sliding one would
const TRACK_DRAG = 0.95, MIN_V = 0.95, MAX_V = 5; // the slowest roll keeps a flat track from stranding a marble
const BOUNCE = 0.34, REST = 0.55;               // glass on wood; below REST it stays down
const FLOOR_FRICTION = 0.85;
const BOARD = { x0: -1, x1: 8, z0: -1, z1: 6.5, y: -0.62 }, TABLE_Y = -1.05;

const qmul = (a, b) => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
});
const qAxisAngle = (axis, ang) => ({
  w: Math.cos(ang / 2), x: axis[0] * Math.sin(ang / 2), y: axis[1] * Math.sin(ang / 2), z: axis[2] * Math.sin(ang / 2),
});

export function createSim({ getBuild, onEvent }) {
  let marbles = [], nextId = 1, time = 0, acc = 0, dropNumber = 0, lastDropAt = -1e9, landCount = 0;
  const events = onEvent || (() => {});

  function drop() {
    dropNumber += 1;
    const build = getBuild();
    const r = route(build, dropNumber);
    if (!r.pieces.length) return;
    const side = (dropNumber - 1) % 2; // the same rule as route(): left, right, left, right
    const segs = r.pieces.map((p) => ({ piece: { ...p }, f: samplePath(p, p.type === 'SPLIT' ? side : 0) }));
    marbles.push({
      id: nextId++, phase: 'queue', releaseAt: Math.max(time, lastDropAt + QUEUE_GAP), segs,
      seg: 0, t: 0, v: MIN_V, quat: { w: 1, x: 0, y: 0, z: 0 },
      pos: segs[0].f(0), color: (dropNumber - 1) % 6, bounces: 0, vy: 0, stuckT: 0, fade: 1,
    });
    lastDropAt = marbles[marbles.length - 1].releaseAt;
  }

  function tangentOf(m, eps = 1e-3) {
    const a = m.segs[m.seg].f(Math.max(0, m.t - eps)), b = m.segs[m.seg].f(Math.min(1, m.t + eps));
    const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...t) || 1;
    return [t[0] / l, t[1] / l, t[2] / l];
  }

  function step(dt) {
    acc += Math.min(dt, 0.25);
    while (acc >= DT) { acc -= DT; tick(DT); }
  }

  function tick(dt) {
    time += DT;
    const onTrack = marbles.filter((m) => m.phase === 'track');
    for (const m of marbles) {
      if (m.phase === 'queue') { if (time >= m.releaseAt) { m.phase = 'track'; m.pos = m.segs[0].f(0); } continue; }
      if (m.phase === 'track') {
        const seg = m.segs[m.seg];
        const slope = tangentOf(m)[1];          // -1 straight down, 0 flat
        m.v += (-slope * ROLL_G - TRACK_DRAG * (m.v - MIN_V)) * dt;
        m.v = Math.min(MAX_V, Math.max(MIN_V, m.v));
        if (seg.piece.type === 'FUNNEL' || seg.piece.type === 'SPIRAL') m.v = Math.min(m.v, 3);
        let ds = m.v * dt;
        for (const o of onTrack) { // never overlap on a track: wait for the marble in front of it on its own way
          if (o === m || o.phase !== 'track') continue;
          const oid = o.segs[o.seg].piece.id, inFront = oid === seg.piece.id ? o.t > m.t || (o.t === m.t && o.id < m.id)
            : m.segs.slice(m.seg + 1, m.seg + 3).some((q) => q.piece.id === oid);
          if (!inFront) continue;
          const gap = Math.hypot(o.pos[0] - m.pos[0], o.pos[1] - m.pos[1], o.pos[2] - m.pos[2]);
          // a funnel or spiral first curls back past its own entrance: the next marble waits a step behind it
          const nextSeg = m.segs[m.seg + 1], curl = nextSeg && nextSeg.piece.id === oid && o.t < 0.3
            && ['FUNNEL', 'SPIRAL'].includes(nextSeg.piece.type) && (1 - m.t) * seg.f.total < 0.24;
          if (gap < SPACING + ds || curl) { m.v = Math.max(0.3, Math.min(m.v, o.v)); ds = 0; }
        }
        if (ds > 0) {
          m.t += ds / seg.f.total;
          const tan = tangentOf(m);
          const axis = [tan[2], 0, -tan[0]]; // cross(up, tangent)
          const al = Math.hypot(...axis);
          if (al > 1e-4) m.quat = qmul(qAxisAngle([axis[0] / al, axis[1] / al, axis[2] / al], ds / R), m.quat);
          const p = seg.f(m.t);
          m.pos = [p[0], p[1] - 0.04, p[2]];
        }
        if (m.t >= 1) {
          if (m.seg < m.segs.length - 1) {
            const over = (m.t - 1) * seg.f.total;   // carry the last bit of this step on: no hitch at a join
            m.seg += 1; m.t = over / m.segs[m.seg].f.total;
            if (m.segs[m.seg].piece.type === 'DROP' || m.segs[m.seg].piece.type === 'SPIRAL') events('tube', m);
            else events('piece', m);
          } else {
            const last = m.segs[m.segs.length - 1].piece;
            if (last.type === 'BASKET') {
              { const tan = tangentOf(m); m.vel = [tan[0] * m.v * 0.5, 0, tan[2] * m.v * 0.5]; m.vy = Math.max(-1.5, tan[1] * m.v); }
              m.phase = 'basket'; m.basketT = 0;
              const n = marbles.filter((o) => o.phase === 'basket' && o.home === last.id).length, a = n * 2.4;
              m.home = last.id;
              m.basketPos = [last.x + Math.cos(a) * 0.13, last.level * 0.5 - 0.4 + Math.floor((n % 6) / 3) * 0.13, last.z + Math.sin(a) * 0.13];
              const full = marbles.filter((o) => o.phase === 'basket' && o.home === last.id && o !== m);
              if (full.length > 5) full[0].phase = 'gone'; // the oldest makes room
              events('basket', last);
            } else { rollOff(m); }
          }
        }
      } else if (m.phase === 'basket') {
        m.basketT += dt;                          // drops into the bowl, one small clack, settles
        m.vy -= G * dt;
        let y = m.pos[1] + m.vy * dt;
        if (y <= m.basketPos[1]) { y = m.basketPos[1]; m.vy = m.vy < -REST ? -m.vy * 0.25 : 0; }
        const pull = 1 - Math.exp(-9 * dt);
        const nx = m.pos[0] + (m.basketPos[0] - m.pos[0]) * pull, nz = m.pos[2] + (m.basketPos[2] - m.pos[2]) * pull;
        spin(m, nx - m.pos[0], nz - m.pos[2]);
        m.pos = [nx, y, nz];
      } else if (m.phase === 'fall') {
        fall(m, dt);
      }
    }
    marbles = marbles.filter((m) => m.phase !== 'gone');
  }

  function spin(m, dx, dz) {
    const l = Math.hypot(dx, dz);
    if (l > 1e-7) m.quat = qmul(qAxisAngle([dz / l, 0, -dx / l], l / R), m.quat);
  }

  function land(m, speed) { // speed: how hard it came down
    m.bounces += 1;
    if (m.bounces <= 4) events('bounce', m, Math.min(1, speed / 6));
    if (m.bounces === 1) events('oops', m);
  }

  // The marble against one track piece: a box as long as the cell, a little wider than the channel.
  function hitPiece(m, p) {
    const along = dirVec(p.dir)[0] !== 0, wide = ['STRAIGHT', 'SLOPE', 'DROP', 'START'].includes(p.type) ? 0.29 : 0.44;
    const hx = along ? 0.5 : wide, hz = along ? wide : 0.5, [lo, hi] = pieceRange(p.type, p.level);
    const y0 = lo * LEVEL_H - 0.2, y1 = hi * LEVEL_H + 0.02;
    const c = [Math.max(p.x - hx, Math.min(p.x + hx, m.pos[0])), Math.max(y0, Math.min(y1, m.pos[1])), Math.max(p.z - hz, Math.min(p.z + hz, m.pos[2]))];
    const d = [m.pos[0] - c[0], m.pos[1] - c[1], m.pos[2] - c[2]], l = Math.hypot(...d);
    if (l >= R) return false;
    if (m.from === p.id) return true;             // still leaving the piece it rolled off
    const n = l > 1e-6 ? d.map((q) => q / l) : [0, 1, 0];
    for (let k = 0; k < 3; k++) m.pos[k] = c[k] + n[k] * R;
    const vn = m.vel[0] * n[0] + m.vy * n[1] + m.vel[2] * n[2];
    if (vn < 0) {
      const j = -(1 + (vn < -REST ? BOUNCE : 0)) * vn;
      m.vel[0] += j * n[0]; m.vy += j * n[1]; m.vel[2] += j * n[2];
      if (vn < -REST) land(m, -vn);
    }
    if (n[1] > 0.9) {                             // on top of a track: roll off the nearer side, never balance there
      const ox = m.pos[0] - p.x, oz = m.pos[2] - p.z;
      if (along) m.vel[2] += (oz < 0 ? -1 : 1) * 1.6 * DT; else m.vel[0] += (ox < 0 ? -1 : 1) * 1.6 * DT;
    }
    return true;
  }

  function fall(m, dt) {
    m.vy -= G * dt;
    m.pos = [m.pos[0] + m.vel[0] * dt, m.pos[1] + m.vy * dt, m.pos[2] + m.vel[2] * dt];
    spin(m, m.vel[0] * dt, m.vel[2] * dt);        // it keeps turning in the air, as it was rolling
    let leaving = false;
    for (const p of getBuild().pieces) if (hitPiece(m, p) && m.from === p.id) leaving = true;
    if (!leaving) m.from = null;
    const onBoard = m.pos[0] > BOARD.x0 && m.pos[0] < BOARD.x1 && m.pos[2] > BOARD.z0 && m.pos[2] < BOARD.z1;
    const ground = (onBoard && m.pos[1] > BOARD.y - 0.1 ? BOARD.y : TABLE_Y) + R;
    if (m.pos[1] <= ground) {
      m.pos[1] = ground;
      if (m.vy < -REST) { land(m, -m.vy); m.vy = -m.vy * BOUNCE; m.vel[0] *= 0.9; m.vel[2] *= 0.9; }
      else {
        m.vy = 0;
        const v = Math.hypot(m.vel[0], m.vel[2]), nv = Math.max(0, v - FLOOR_FRICTION * dt);
        if (v > 0) { m.vel[0] *= nv / v; m.vel[2] *= nv / v; }
        if (nv < 0.02) m.stuckT += dt;
      }
    }
    m.airT += dt;
    if (m.stuckT > 0.9 || m.airT > 9) { m.fade -= dt * 2.5; if (m.fade <= 0) m.phase = 'gone'; }
  }

  function rollOff(m) {
    const tan = tangentOf(m);
    m.phase = 'fall';
    m.vel = [tan[0] * m.v, 0, tan[2] * m.v];       // exactly the speed it had: no push, no brake
    m.vy = tan[1] * m.v;
    m.from = m.segs[m.seg].piece.id;
    m.bounces = 0; m.stuckT = 0; m.airT = 0;
    events('open', m);
  }

  return {
    drop,
    step,
    get time() { return time; },
    count: () => marbles.length,
    active: () => marbles.some((m) => m.phase !== 'basket' || m.basketT < 1.2),
    list: () => marbles.map((m) => ({ id: m.id, phase: m.phase, on: m.segs[m.seg].piece.type, vel: [m.vel?.[0] || 0, m.vy, m.vel?.[2] || 0], speed: m.phase === 'track' ? m.v : Math.hypot(m.vel?.[0] || 0, m.vel?.[2] || 0), pos: m.pos, quat: [m.quat.x, m.quat.y, m.quat.z, m.quat.w], color: m.color, scale: Math.max(0.01, m.fade) })),
    landed: () => landCount,
    noteLanded() { landCount += 1; return landCount; },
    resetAfterEdit(removedIds) {
      dropNumber = 0; lastDropAt = -1e9; // split alternation restarts after each edit
      for (const m of marbles) {
        if (m.phase === 'track' && removedIds.has(m.segs[m.seg].piece.id)) rollOff(m);
      }
    },
    clearAll() { marbles = []; },
  };
}
