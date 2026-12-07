import { RATES } from "./rates.js";

/** Eight-year straight line. CT 6,000,000 → 62,500 a month. */
export function straightLineMonthly(capital, years = RATES.equip.years) {
  if (!(capital > 0) || !(years > 0)) return 0;
  return capital / (years * 12);
}

/** Maintenance is 8% of capital a year. CT → 40,000 a month. */
export function maintenanceMonthly(capital) {
  if (!(capital > 0)) return 0;
  return (capital * RATES.equip.maintainPct) / 100 / 12;
}

/** Lease payment: straight-line plus a 15% premium, so leasing costs more cash and buys no asset. */
export function leaseMonthly(capital) {
  if (!(capital > 0)) return 0;
  return (capital * RATES.equip.leasePremiumPct) / 100 / (RATES.equip.years * 12);
}

export function scanVariable(kind) {
  if (kind === "mri") return RATES.equip.mriScan;
  if (kind === "ct") return RATES.equip.ctScan;
  return 0;
}

/** Two missed payments in a row, and the lessor takes the machine. A payment resets the count. */
export function noteMissedLease(missedSoFar, paid) {
  const missed = paid ? 0 : (missedSoFar || 0) + 1;
  return { missed, repossess: missed >= 2 };
}

export function loanPayment(principal, annualPct = RATES.loan.annualPct, months = RATES.loan.months) {
  if (!(principal > 0) || !(months > 0)) return 0;
  const r = annualPct / 100 / 12;
  if (r === 0) return principal / months;
  const pow = (1 + r) ** months;
  return (principal * r * pow) / (pow - 1);
}
