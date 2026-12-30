import { clamp } from "./money.js?v=867af9430-20261230190818";

/**
 * Mulberry32 stored as a uint32 on the life, so a save replays the same future.
 * Returns a float in [0, 1).
 */
export function rand(state) {
  let a = (state.rngState >>> 0) || 1;
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  state.rngState = (t ^ (t >>> 14)) >>> 0;
  return state.rngState / 4294967296;
}

/** Box-Muller, clamped so a single freak draw cannot explode a price or a wage. */
export function gaussian(state) {
  const u = Math.max(1e-12, rand(state));
  const v = rand(state);
  const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return clamp(g, -3.2, 3.2);
}

export function randInt(state, lo, hi) {
  const a = Math.ceil(lo);
  const b = Math.floor(hi);
  if (b <= a) return a;
  return a + Math.floor(rand(state) * (b - a + 1));
}

export function uid(state, prefix) {
  const n = state.nextId || 1;
  state.nextId = n + 1;
  return (prefix || "id") + n;
}

export function normalizeSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    const s = seed >>> 0;
    return s || 1;
  }
  if (typeof seed === "string" && seed.trim()) {
    let h = 2166136261;
    const text = seed.trim();
    for (let i = 0; i < text.length; i += 1) {
      h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    }
    return (h >>> 0) || 1;
  }
  return 20261207;
}
