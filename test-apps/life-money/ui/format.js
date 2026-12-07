/** Display helpers. No simulation rules live here. */

export function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function baht(value) {
  const n = Math.round(Number(value) || 0);
  const body = Math.abs(n).toLocaleString("en-US");
  return (n < 0 ? "−" : "") + body + " baht";
}

export function percent(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return "0%";
  return (Math.round(n * 1000) / 10).toFixed(1) + "%";
}

export function plain(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return Math.round(n).toLocaleString("en-US");
}
