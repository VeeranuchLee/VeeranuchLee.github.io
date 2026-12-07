/** Cent-safe helpers. Non-finite numbers are returned unchanged so a bug stays visible. */

export function money(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return n;
  return Math.round(n * 100) / 100;
}

/** `pct` is a whole-number percent: pctOf(40000, 15) === 6000. */
export function pctOf(amount, pct) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return amount;
  return Math.round(amount * pct) / 100;
}

export function clamp(n, lo, hi) {
  if (typeof n !== "number" || !Number.isFinite(n)) return n;
  return Math.min(hi, Math.max(lo, n));
}
