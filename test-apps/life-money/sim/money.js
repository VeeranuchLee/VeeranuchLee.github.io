/** Whole-baht helpers. A non-finite input becomes 0 so one bad draw cannot poison a life. */

export function num(value) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function roundBaht(value) {
  return Math.round(num(value));
}

export function clamp(value, lo, hi) {
  const n = num(value);
  return Math.min(hi, Math.max(lo, n));
}

/** Inflation index. Bands in the data files are late-2026 baht. */
export function inflation(state) {
  const years = Math.max(0, num(state && state.calendarYear) - 2026);
  return Math.pow(1.02, years);
}
