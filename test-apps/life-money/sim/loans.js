import { num, roundBaht } from "./money.js?v=8d5ee62a1-20261230212356";

/**
 * Flat-rate hire purchase charges interest on the original principal for the
 * whole term. A 3% flat rate over a typical car term lands near 5.6% effective.
 * The legal ceilings used as warnings: about 10% effective on a new private car,
 * 15% used, 23% on a motorcycle, 16% on cards, 25% on supervised personal loans,
 * 24% on a title loan.
 */

export const RATE_CAPS = {
  newCarEffective: 0.10,
  usedCarEffective: 0.15,
  motorcycleEffective: 0.23,
  card: 0.16,
  personal: 0.25,
  title: 0.24,
};

export function quoteFlat(principal, flatAnnual, years) {
  const p = Math.max(0, num(principal));
  const flat = Math.max(0, num(flatAnnual));
  const y = Math.max(1, Math.round(num(years) || 1));
  const months = y * 12;
  const totalInterest = p * flat * y;
  const payment = months > 0 ? (p + totalInterest) / months : 0;
  const effective = effectiveAnnual(p, payment, months);
  return {
    principal: p,
    flatAnnual: flat,
    years: y,
    months,
    totalInterest,
    payment,
    flatMonthlyInterest: months > 0 ? totalInterest / months : 0,
    effective,
  };
}

export function quoteAmortizing(principal, annualEffective, years) {
  const p = Math.max(0, num(principal));
  const annual = Math.max(0, num(annualEffective));
  const y = Math.max(1, Math.round(num(years) || 1));
  const months = y * 12;
  const r = Math.pow(1 + annual, 1 / 12) - 1;
  let payment = 0;
  if (months > 0) {
    payment = r === 0 ? p / months : (p * r) / (1 - Math.pow(1 + r, -months));
  }
  if (!Number.isFinite(payment)) payment = 0;
  return {
    principal: p,
    annualEffective: annual,
    years: y,
    months,
    monthlyRate: r,
    payment,
    effective: annual,
  };
}

/** Bisection on the monthly rate. Stable when Newton would step through a bad derivative. */
export function paymentToMonthlyRate(principal, payment, months) {
  const p = num(principal);
  const pay = num(payment);
  const n = Math.round(num(months));
  if (p <= 0 || pay <= 0 || n <= 0) return 0;
  if (pay * n <= p + 0.5) return 0;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    const pv = mid === 0 ? pay * n : pay * (1 - Math.pow(1 + mid, -n)) / mid;
    if (pv > p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function effectiveAnnual(principal, payment, months) {
  const r = paymentToMonthlyRate(principal, payment, months);
  const annual = Math.pow(1 + r, 12) - 1;
  return Number.isFinite(annual) ? annual : 0;
}

export function handshakeMultiple(monthlyRate, months) {
  const r = Math.max(0, num(monthlyRate));
  const n = Math.max(1, Math.round(num(months) || 12));
  return Math.pow(1 + r, n);
}

export function formatMultiple(monthlyRate) {
  const multiple = handshakeMultiple(monthlyRate, 12);
  const example = roundBaht(10000 * multiple);
  return {
    multiple,
    example,
    sentence: "If 10,000 baht rolls for a year and you pay none of the principal, it becomes about " + example.toLocaleString("en-US") + " baht. That is " + multiple.toFixed(2) + " times the cash you receive today.",
  };
}
