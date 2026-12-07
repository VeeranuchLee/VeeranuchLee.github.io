import { money } from "./money.js";
import { dueDay } from "./payers.js";

export const REVENUE_KEYS = [
  "capitation",
  "chronic",
  "highCost",
  "commonsOpd",
  "commonsIpd",
  "dialysis",
  "covenant",
  "cover",
  "selfPay",
  "other",
];

export const EXPENSE_KEYS = [
  "wages",
  "dfPay",
  "drugs",
  "supplies",
  "upkeep",
  "referrals",
  "depreciation",
  "maintenance",
  "lease",
  "interest",
  "clawback",
  "badDebt",
  "marketing",
];

export function emptySide() {
  const side = {};
  for (const k of REVENUE_KEYS) side[k] = 0;
  for (const k of EXPENSE_KEYS) side[k] = 0;
  side.loanDraw = 0;
  side.loanPrincipal = 0;
  side.capex = 0;
  return side;
}

export function freshBooks() {
  return { accrual: emptySide(), cash: emptySide() };
}

export function sideTotal(side, keys) {
  let t = 0;
  for (const k of keys) t += side[k] || 0;
  return money(t);
}

export function post(state, which, key, amount) {
  if (typeof amount !== "number" || amount === 0) {
    if (typeof amount === "number" && !Number.isFinite(amount)) {
      state.books.month[which][key] = amount;
    }
    return;
  }
  const a = money(amount);
  state.books.month[which][key] = money((state.books.month[which][key] || 0) + a);
  state.books.life[which][key] = money((state.books.life[which][key] || 0) + a);
}

export function addCash(state, amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    state.cash = amount;
    return;
  }
  state.cash = money(state.cash + amount);
}

export function addReceivable(state, spec) {
  const amount = money(spec.amount);
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount === 0) return null;
  const row = {
    id: state.nextId++,
    payer: spec.payer,
    kind: spec.kind,
    bookKey: spec.bookKey,
    amount,
    bornDay: state.day,
    dueDay: spec.dueDay != null ? spec.dueDay : dueDay(state.day, spec.kind),
    adjrw: spec.adjrw != null ? spec.adjrw : null,
    rate: spec.rate != null ? spec.rate : null,
  };
  state.receivables.push(row);
  post(state, "accrual", spec.bookKey, amount);
  state.today.receivable += amount;
  return row;
}

export function collectDue(state) {
  const left = [];
  let cashIn = 0;
  for (const r of state.receivables) {
    if (r.dueDay <= state.day) {
      addCash(state, r.amount);
      post(state, "cash", r.bookKey, r.amount);
      cashIn = money(cashIn + r.amount);
    } else {
      left.push(r);
    }
  }
  state.receivables = left;
  return cashIn;
}

export function openReceivableTotal(state) {
  let t = 0;
  for (const r of state.receivables) t += r.amount;
  return money(t);
}

export function agingGrid(state) {
  const payers = ["roster", "commons", "covenant", "cover", "self"];
  const grid = payers.map(() => [0, 0, 0, 0]);
  for (const r of state.receivables) {
    const age = Math.max(0, state.day - r.bornDay);
    const b = age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : 3;
    const i = payers.indexOf(r.payer);
    if (i >= 0) grid[i][b] = money(grid[i][b] + r.amount);
  }
  return {
    payers,
    labels: ["0–30", "31–60", "61–90", "91+"],
    grid,
  };
}

/** Pure collection, used by the timing test without a full hospital. */
export function collectRows(rows, day) {
  const kept = [];
  const collected = [];
  for (const r of rows) {
    if (!r.collected && r.dueDay <= day) {
      r.collected = true;
      collected.push(r);
    }
    if (!r.collected) kept.push(r);
  }
  return { kept, collected };
}
