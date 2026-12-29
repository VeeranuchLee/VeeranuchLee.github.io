/* marbles.js — deterministic marble motion along samplePath. No three.js. */
import { route, samplePath } from './track.js?v=83ba02839-20261229231232';

const DT = 1 / 120, G = 9.8, R = 0.15, SPACING = 0.33, FLOOR = -0.62 + R, QUEUE_GAP = 0.45;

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
      seg: 0, t: 0, v: 0.8, quat: { w: 1, x: 0, y: 0, z: 0 }, h0: segs[0].f(0)[1],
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
        const here = seg.f(m.t);
        let v = 1.1 + 0.24 * Math.sqrt(Math.max(0, 2 * G * (m.h0 - here[1])));
        if (seg.piece.type === 'FUNNEL' || seg.piece.type === 'SPIRAL') v *= 1.25;
        m.v = Math.min(v, 6);
        let ds = m.v * dt;
        for (const o of onTrack) { // never overlap on a track
          if (o === m || o.segs[o.seg].piece.id !== seg.piece.id) continue;
          if (o.t > m.t && (o.t - m.t) * seg.f.total < SPACING + ds) ds = 0;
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
            m.seg += 1; m.t = 0;
            if (m.segs[m.seg].piece.type === 'DROP' || m.segs[m.seg].piece.type === 'SPIRAL') events('tube', m);
            else events('piece', m);
          } else {
            const last = m.segs[m.segs.length - 1].piece;
            if (last.type === 'BASKET') {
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
        m.basketT += dt;
        const k = Math.min(1, m.basketT / 0.4);
        m.pos = [m.pos[0] + (m.basketPos[0] - m.pos[0]) * k * 0.4, m.pos[1] - 0.6 * dt * (1 - k), m.pos[2] + (m.basketPos[2] - m.pos[2]) * k * 0.4];
        if (m.basketT > 0.6) m.pos[1] = Math.max(m.basketPos[1], m.pos[1] - dt);
      } else if (m.phase === 'fall') {
        m.vy -= G * dt;
        m.pos[0] += m.vel[0] * dt; m.pos[1] += m.vy * dt; m.pos[2] += m.vel[2] * dt;
        if (m.pos[1] <= FLOOR) {
          m.pos[1] = FLOOR;
          m.bounces += 1;
          if (m.bounces <= 2) {
            m.vy = -m.vy * 0.42; m.vel[0] *= 0.72; m.vel[2] *= 0.72;
            events('bounce', m);
          } else { m.phase = 'roll'; events('oops', m); }
        }
      } else if (m.phase === 'roll') { // two soft bounces done: roll to the front tray
        const target = [Math.max(-0.3, Math.min(7.3, m.pos[0])), FLOOR, 5.95];
        const d = [target[0] - m.pos[0], 0, target[2] - m.pos[2]];
        const dl = Math.hypot(d[0], d[2]);
        if (dl < 0.25) { m.fade -= dt * 2.5; if (m.fade <= 0) m.phase = 'gone'; }
        else {
          const sp = Math.min(1.6, 0.6 + dl * 0.5);
          m.pos[0] += (d[0] / dl) * sp * dt; m.pos[2] += (d[2] / dl) * sp * dt;
          const axis = [d[2] / dl, 0, -d[0] / dl];
          m.quat = qmul(qAxisAngle(axis, (sp * dt) / R), m.quat);
        }
      }
    }
    marbles = marbles.filter((m) => m.phase !== 'gone');
  }

  function rollOff(m) {
    const tan = tangentOf(m);
    m.phase = 'fall';
    m.vel = [tan[0] * m.v * 0.55, 0, tan[2] * m.v * 0.55];
    m.vy = Math.min(0, tan[1] * m.v);
    m.bounces = 0;
    events('open', m);
  }

  return {
    drop,
    step,
    get time() { return time; },
    count: () => marbles.length,
    active: () => marbles.some((m) => m.phase !== 'basket' || m.basketT < 0.7),
    list: () => marbles.map((m) => ({ pos: m.pos, quat: [m.quat.x, m.quat.y, m.quat.z, m.quat.w], color: m.color, scale: Math.max(0.01, m.fade) })),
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
