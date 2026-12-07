/** Mulberry32. The only randomness in the simulation. */

export function makeRng(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x6d2b79f5;

  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    int(n) {
      if (!(n > 0)) return 0;
      return Math.floor(next() * n);
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
    poisson(lambda) {
      return poisson(next, lambda);
    },
    get state() {
      return a >>> 0;
    },
    set state(v) {
      a = (v >>> 0) || 1;
    },
  };
}

export function poisson(next, lambda) {
  if (!(lambda > 0)) return 0;
  if (lambda > 40) return Math.max(0, Math.round(lambda));
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= next();
    if (k > 80) return k - 1;
  } while (p > L);
  return k - 1;
}
