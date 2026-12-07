import { money } from "./money.js";
import { openReceivableTotal } from "./ledger.js";
import { monthlyPayroll } from "./staff.js";

export function bedCount(state) {
  let n = 0;
  for (const p of state.plots) {
    if (p.built && p.beds) n += p.beds;
  }
  return n;
}

export function icuBedCount(state) {
  let n = 0;
  for (const p of state.plots) {
    if (p.built && p.kind === "icu") n += p.beds || 0;
  }
  return n;
}

export function occupiedCount(state) {
  let n = 0;
  for (const p of state.patients) {
    if (p.phase === "ward" || p.phase === "icu") n += 1;
  }
  return n;
}

export function occupancyRatio(state) {
  if (!(state.totals.bedDays > 0)) return 0;
  return state.totals.patientDays / state.totals.bedDays;
}

export function alosOf(state) {
  if (!(state.totals.discharges > 0)) return 0;
  return state.totals.nights / state.totals.discharges;
}

export function loanRemaining(state) {
  let t = 0;
  for (const loan of state.loans) t += loan.remaining || 0;
  return money(t);
}

export function payables(state) {
  return money(
    (state.payrollUnpaid || 0) +
      (state.dfUnpaid || 0) +
      (state.wholesalerUnpaid || 0) +
      loanRemaining(state)
  );
}

export function coverage(state) {
  return money(state.cash + openReceivableTotal(state));
}

export function recentRatio(state, numKey, denKey, days = 90) {
  const rows = state.trail.slice(-days);
  let n = 0;
  let d = 0;
  for (const r of rows) {
    n += r[numKey] || 0;
    d += r[denKey] || 0;
  }
  if (!(d > 0)) return 0;
  return n / d;
}

export function scoreLabel(solvency, care) {
  const solvent = solvency >= 60;
  const trusted = care >= 60;
  if (solvent && trusted) return "Solvent and trusted";
  if (solvent && !trusted) return "Solvent and untrusted";
  if (!solvent && trusted) return "Trusted and thin";
  return "Thin and untrusted";
}

export function calendarOf(day) {
  const year = Math.floor(day / 360) + 1;
  const month = Math.floor((day % 360) / 30) + 1;
  const date = (day % 30) + 1;
  return { year, month, date, label: "Y" + year + " M" + month + " D" + date };
}

export function findNonFinite(value, path = "$", out = [], seen = new Set()) {
  if (typeof value === "function") return out;
  if (value && typeof value === "object") {
    if (seen.has(value)) return out;
    seen.add(value);
    if (typeof value.next === "function" && typeof value.state === "number") {
      return findNonFinite(value.state, path + ".rng", out, seen);
    }
    for (const k of Object.keys(value)) {
      findNonFinite(value[k], path + "." + k, out, seen);
    }
    return out;
  }
  if (typeof value === "number" && !Number.isFinite(value)) out.push(path);
  return out;
}

export function solvencyInstant(state) {
  const pay = monthlyPayroll(state.staff, state.rnSalary);
  if (!(pay > 0)) return state.cash > 0 ? 100 : 0;
  const months = state.cash / pay;
  return Math.max(0, Math.min(100, (months / 3) * 100));
}

export function careInstant(state) {
  const inf = recentRatio(state, "infections", "patientDays", 30);
  const read = recentRatio(state, "readmissions", "discharges", 90);
  const waits = recentRatio(state, "waits", "arrivals", 14);
  let score = 78;
  score -= (state.lastShortfall || 0) * 45;
  score -= inf * 400;
  score -= read * 180;
  score -= Math.min(20, waits * 30);
  if (state.diverting) score -= 12;
  if (state.stockout) score -= 18;
  return Math.max(0, Math.min(100, score));
}
