import { RATES, LAG_DAYS } from "./rates.js";
import { money, pctOf, clamp } from "./money.js";

/** 1,808 S × N / 12. N = 10,000 → about 1.51 million. */
export function rosterMonthBasic(n) {
  return (RATES.roster.capitationYear * n) / 12;
}

/**
 * 70% of 453 × N × chronic index, in equal monthly drips.
 * N = 10,000 and index 1 → 264,250 (about 0.26 million).
 */
export function rosterChronicDrip(n, chronicIndex = 1) {
  return (RATES.roster.chronicYear * 7 * n * chronicIndex) / 120;
}

/** The other 30%, recognised monthly and collected at the year-end settlement. */
export function rosterChronicSettlementMonth(n, chronicIndex = 1) {
  return (RATES.roster.chronicYear * 3 * n * chronicIndex) / 120;
}

export function rosterHighCostPool(n) {
  return RATES.roster.poolPerHead * n;
}

/**
 * AdjRW of 2 or more: rate × AdjRW, capped by the pool still open.
 * Velvet Shock AdjRW 4 at 12,000 accrues 48,000 inside a pool of 746 × N.
 */
export function rosterHighCostAccrual(adjrw, poolRemaining, rate = RATES.roster.highCost) {
  if (!(adjrw >= RATES.roster.highMinAdj)) return 0;
  const raw = rate * adjrw;
  const pool = Math.max(0, poolRemaining || 0);
  return Math.min(raw, pool);
}

export function commonsAgeFactor(mix) {
  const w = mix || { child: 0.18, teen: 0.1, adult: 0.42, elder: 0.3 };
  const sum = (w.child || 0) + (w.teen || 0) + (w.adult || 0) + (w.elder || 0);
  const raw =
    (w.child || 0) * 0.9 +
    (w.teen || 0) * 0.85 +
    (w.adult || 0) * 1 +
    (w.elder || 0) * 1.18;
  const factor = sum > 0 ? raw / sum : 1;
  return clamp(factor, 0.8, 1.2);
}

/** 1,390 × M × age factor / 12. Age factor stays inside ±20%. */
export function commonsOpdMonthly(m, ageFactor = 1) {
  const f = clamp(ageFactor, 0.8, 1.2);
  return (RATES.commons.opdYear * m * f) / 12;
}

export function commonsIpd(adjrw, budgetFactor = 1) {
  const b = budgetFactor > 0 ? budgetFactor : 0;
  return adjrw * RATES.commons.ipdPerAdj * b;
}

export function dialysisPay(sessions, fee = RATES.commons.dialysisSession) {
  return (sessions || 0) * fee;
}

export function covenantDrugPay(cost) {
  return Math.round(cost * 122) / 100;
}

export function covenantIpd(adjrw, tier) {
  const rate = RATES.covenant.ipdByTier[tier] || 0;
  return adjrw * rate;
}

export function clampDiscount(discount) {
  return clamp(discount, 0.1, 0.25);
}

export function coverNet(listPrice, discount) {
  const d = clampDiscount(discount);
  return money(listPrice * (1 - d));
}

export function needsPreAuth(part) {
  return !!(part && (part.total > RATES.cover.preAuth || part.mri || part.surgery || part.icu));
}

export function coverDecision(rng, opts = {}) {
  const denyRate = opts.denyRate ?? RATES.cover.deny;
  const overturnRate = opts.overturnRate ?? RATES.cover.overturn;
  const denied = rng.next() < denyRate;
  if (!denied) return { denied: false, overturned: false, paid: true };
  const overturned = rng.next() < overturnRate;
  return { denied: true, overturned, paid: overturned };
}

export function badDebtPct(tookDeposit) {
  return tookDeposit ? 2 : 9;
}

export function badDebtRate(tookDeposit) {
  return tookDeposit ? RATES.self.badWithDeposit : RATES.self.badWithout;
}

/**
 * Self-pay bill. DF is its own line.
 * Deposit is collected in full; the unpaid balance then takes the bad-debt rate
 * (2% with a deposit, 9% without).
 */
export function composeSelfPay(prices, parts) {
  const p = prices || {};
  const room = (parts.nights || 0) * (p.roomPerNight ?? RATES.self.room);
  const consultHospital = (parts.consults || 0) * (p.consultHospital ?? RATES.self.consult);
  const df = parts.df != null ? parts.df : (parts.consults || 0) * (p.consultDF ?? RATES.self.df);
  const drugCost = parts.drugCost || 0;
  const markupPct = Math.round(((p.drugMarkup ?? RATES.self.markup) * 100));
  const drugCharge = pctOf(drugCost, 100 + markupPct);
  const drugMarkup = money(drugCharge - drugCost);
  const scans = (parts.ct || 0) * (p.ct || 0) + (parts.mri || 0) * (p.mri || 0);
  const total = money(room + consultHospital + df + drugCharge + scans);
  const depositPct = Math.round(((p.deposit ?? RATES.self.deposit) * 100));
  const deposit = pctOf(total, depositPct);
  return {
    room,
    consultHospital,
    df,
    drugCost,
    drugMarkup,
    drugCharge,
    scans,
    total,
    deposit,
    lines: [
      { key: "room", label: "Room", amount: room },
      { key: "consult", label: "Hospital consult", amount: consultHospital },
      { key: "df", label: "Doctor fee", amount: df },
      { key: "drugs", label: "Drugs", amount: drugCharge },
      { key: "scans", label: "Scans", amount: scans },
    ],
  };
}

export function expectedSelfPayCash(bill, tookDeposit) {
  const deposit = tookDeposit ? bill.deposit : 0;
  const balance = money(bill.total - deposit);
  const loss = pctOf(Math.max(0, balance), badDebtPct(tookDeposit));
  const cash = money(deposit + Math.max(0, balance) - loss);
  return { deposit, balance: Math.max(0, balance), loss, cash };
}

export function dueDay(bornDay, kind) {
  const lag = LAG_DAYS[kind];
  if (lag == null) throw new Error("Unknown receivable kind: " + kind);
  return bornDay + lag;
}

export { LAG_DAYS };
