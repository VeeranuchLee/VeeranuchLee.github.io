/** Plain figures. The Sol sign is written out so a screen reader hears the currency. */

export function sol(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "–";
  // Whole Sol on screen. The books keep cents; the Books-mode formulas show them.
  const abs = Math.round(Math.abs(n));
  const neg = n < 0 && abs > 0;
  const body = abs.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return (neg ? "−" : "") + body + " S";
}

export function pct(ratio) {
  if (typeof ratio !== "number" || !Number.isFinite(ratio)) return "–";
  return (ratio * 100).toFixed(1) + "%";
}

export function num(n, digits) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "–";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits || 0,
    maximumFractionDigits: digits || 0,
  });
}

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => {
    if (ch === "&") return "&amp;";
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === '"') return "&quot;";
    return "&#39;";
  });
}
