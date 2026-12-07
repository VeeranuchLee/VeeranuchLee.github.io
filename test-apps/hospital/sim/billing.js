import { RATES } from "./rates.js";
import { money, pctOf } from "./money.js";
import {
  composeSelfPay,
  expectedSelfPayCash,
  rosterHighCostAccrual,
  commonsIpd,
  dialysisPay,
  covenantDrugPay,
  covenantIpd,
  coverNet,
  needsPreAuth,
  coverDecision,
} from "./payers.js";
import { dfSplit, schemeFee, monthlyPayroll, onDuty } from "./staff.js";
import { diseaseById } from "./diseases.js";
import {
  straightLineMonthly,
  maintenanceMonthly,
  leaseMonthly,
  loanPayment,
  noteMissedLease,
} from "./equipment.js";
import { addCash, addReceivable, post } from "./ledger.js";

const TIER_RANK = { low: 1, mid: 2, high: 3, "very-high": 4 };

export function payCashExpense(state, key, amount) {
  const cost = money(amount);
  if (typeof cost !== "number" || !Number.isFinite(cost) || cost <= 0) return;
  post(state, "accrual", key, cost);
  if (state.cash >= cost) {
    addCash(state, -cost);
    post(state, "cash", key, cost);
    return;
  }
  const paid = Math.max(0, state.cash);
  if (paid > 0) {
    addCash(state, -paid);
    post(state, "cash", key, paid);
  }
  const rest = money(cost - paid);
  state.buckets[key] = money((state.buckets[key] || 0) + rest);
  state.wholesalerUnpaid = money((state.wholesalerUnpaid || 0) + rest);
}

export function payDoctor(state, amount) {
  const cost = money(amount);
  if (!(cost > 0)) return;
  post(state, "accrual", "dfPay", cost);
  if (state.cash >= cost) {
    addCash(state, -cost);
    post(state, "cash", "dfPay", cost);
  } else {
    const paid = Math.max(0, state.cash);
    if (paid > 0) {
      addCash(state, -paid);
      post(state, "cash", "dfPay", paid);
    }
    state.dfUnpaid = money((state.dfUnpaid || 0) + (cost - paid));
  }
}

export function chargeDrug(state, patient, amount) {
  const cost = money(amount * (state.costMultiplier || 1));
  if (!(cost > 0)) return;
  if (state.stockout) {
    patient.missedDrug = true;
    return;
  }
  patient.drugCost = money((patient.drugCost || 0) + cost);
  payCashExpense(state, "drugs", cost);
}

export function grossDf(state, patient) {
  if (patient.dfOverride != null) return patient.dfOverride;
  if (patient.payer !== "self" && patient.payer !== "cover" && patient.payer !== "covenant") return 0;
  let df = state.prices.consultDF;
  if (patient.theatreMin) df += RATES.df.theatreExtra;
  if (patient.icuDays) df += RATES.df.icuExtra;
  return df;
}

function rememberDf(state, patient, gross) {
  const doc = state.staff.find((s) => s.id === patient.doctorId);
  const scheme = patient.payer === "roster" || patient.payer === "commons";
  if (patient.surgeonFee) {
    const split = dfSplit(patient.surgeonFee, { famous: false });
    state.locumPending = money((state.locumPending || 0) + split.doctor);
  }
  if (!doc) {
    if (gross > 0) {
      const split = dfSplit(gross, { famous: false });
      state.locumPending = money((state.locumPending || 0) + split.doctor);
    }
    return;
  }
  if (doc.payMode === "salary") return;
  if (scheme) {
    if (doc.payMode === "df" && doc.schemeFee) {
      const fee = schemeFee({ admitted: patient.admitted, nights: patient.nights, visits: 1 });
      doc.pendingDf = money((doc.pendingDf || 0) + fee);
    }
    return;
  }
  if (gross > 0 && (doc.payMode === "df" || doc.payMode === "hybrid")) {
    const split = dfSplit(gross, { famous: !!doc.famous });
    doc.pendingDf = money((doc.pendingDf || 0) + split.doctor);
  }
}

export function settleDoctors(state) {
  for (const doc of state.staff) {
    let pay = doc.pendingDf || 0;
    // The half-day floor is owed once per session day, however many times the desk settles.
    if (doc.payMode === "df" && doc.halfDayGuarantee && onDuty(doc, state.day)) {
      if (doc.floorDay !== state.day) {
        doc.floorDay = state.day;
        doc.floorEarned = 0;
        doc.floorPaid = 0;
      }
      doc.floorEarned = money(doc.floorEarned + pay);
      const owed = Math.max(RATES.df.halfDay, doc.floorEarned);
      pay = money(Math.max(0, owed - doc.floorPaid));
      doc.floorPaid = money(doc.floorPaid + pay);
    }
    if (pay > 0) payDoctor(state, pay);
    if (doc.payMode === "hybrid") doc.dfThisMonth = money((doc.dfThisMonth || 0) + (doc.pendingDf || 0));
    doc.pendingDf = 0;
  }
  if (state.wholesalerUnpaid < 0) state.wholesalerUnpaid = 0;
  if (state.locumPending > 0) {
    payDoctor(state, state.locumPending);
    state.locumPending = 0;
  }
}

export function settleHybridFloors(state) {
  for (const doc of state.staff) {
    if (doc.payMode !== "hybrid") continue;
    const got = doc.dfThisMonth || 0;
    const floor = (doc.salary || RATES.pay.hybridGuarantee) * (doc.floorShare ?? 1);
    if (floor > got) payDoctor(state, money(floor - got));
    doc.dfThisMonth = 0;
    doc.floorShare = 1;
  }
}

function trackCaseMix(state, patient, disease, paidAdj, paidAmount) {
  if (patient.payer !== "covenant" || !patient.admitted) return;
  state.mix.quarterPaidAdj += paidAdj;
  state.mix.quarterTrueTier += TIER_RANK[disease.tier] || 2;
  state.mix.quarterN += 1;
  state.mix.quarterCovenant += paidAmount || 0;
}

export function settlePatient(state, patient) {
  const disease = diseaseById(patient.diseaseId);
  if (!disease || patient.settled) return null;
  patient.settled = true;
  const gross = grossDf(state, patient);
  patient.dfGross = gross;
  state.today.df += gross;
  const admitted = !!patient.admitted;
  let bill = null;

  if (patient.payer === "self") {
    bill = composeSelfPay(state.prices, {
      nights: patient.nights || 0,
      consults: 1,
      df: gross,
      drugCost: patient.drugCost || 0,
      ct: patient.ctScans || 0,
      mri: patient.mriScans || 0,
    });
    const took = (state.prices.deposit || 0) > 0;
    const ex = expectedSelfPayCash(bill, took);
    addCash(state, ex.cash);
    post(state, "cash", "selfPay", ex.cash);
    post(state, "accrual", "selfPay", bill.total);
    if (ex.loss > 0) post(state, "accrual", "badDebt", ex.loss);
    patient.bill = bill;
    patient.collection = ex;
  } else if (patient.payer === "cover") {
    bill = composeSelfPay(state.prices, {
      nights: patient.nights || 0,
      consults: 1,
      df: gross,
      drugCost: patient.drugCost || 0,
      ct: patient.ctScans || 0,
      mri: patient.mriScans || 0,
    });
    const allowed = coverNet(bill.total, state.prices.coverDiscount);
    const gap = (patient.nights || 0) * Math.max(0, state.prices.roomPerNight - state.prices.roomCap);
    const insurer = money(Math.max(0, allowed - gap));
    const pre = needsPreAuth({
      total: bill.total,
      mri: (patient.mriScans || 0) > 0 || patient.needsScanner === "mri",
      surgery: (patient.theatreMin || 0) > 0,
      icu: (patient.icuDays || 0) > 0,
    });
    let decision = { denied: false, overturned: false, paid: true };
    if (pre) decision = coverDecision(state.rng);
    if (gap > 0) {
      addCash(state, gap);
      post(state, "cash", "selfPay", gap);
      post(state, "accrual", "selfPay", gap);
    }
    if (decision.paid && insurer > 0) {
      addReceivable(state, {
        payer: "cover",
        kind: "cover",
        bookKey: "cover",
        amount: insurer,
      });
    }
    patient.bill = bill;
    patient.cover = { allowed, gap, insurer, ...decision, pre };
  } else if (patient.payer === "covenant") {
    let amount = 0;
    let paidAdj = disease.adjrw;
    if (!admitted) {
      amount = (RATES.covenant.tariff[disease.tier] || 0) + covenantDrugPay(patient.drugCost || 0);
      if (patient.ctScans) amount += patient.ctScans * 8000;
      if (patient.mriScans) amount += patient.mriScans * 15000;
    } else {
      if (state.flags.upcodeUntil && state.day < state.flags.upcodeUntil) paidAdj = money(disease.adjrw * 1.25);
      amount = covenantIpd(paidAdj, state.hearthmark.tier || 0);
      if (state.rng.chance(0.18)) {
        addCash(state, 1500);
        post(state, "cash", "other", 1500);
        post(state, "accrual", "other", 1500);
      }
    }
    amount = money(amount);
    if (amount > 0) {
      addReceivable(state, { payer: "covenant", kind: "covenant", bookKey: "covenant", amount });
    }
    trackCaseMix(state, patient, disease, paidAdj, amount);
    patient.covenantPay = amount;
  } else if (patient.payer === "commons") {
    if (admitted) {
      const ipd = money(commonsIpd(disease.adjrw, state.contracts.commons.budgetFactor || 1));
      if (ipd > 0) {
        addReceivable(state, { payer: "commons", kind: "commons-ipd", bookKey: "commonsIpd", amount: ipd });
      }
      if (disease.dialysis) {
        const dial = dialysisPay(disease.dialysis);
        addReceivable(state, {
          payer: "commons",
          kind: "commons-dialysis",
          bookKey: "dialysis",
          amount: dial,
        });
      }
      patient.commonsPay = ipd;
    }
  } else if (patient.payer === "roster") {
    if (admitted) {
      const rate = state.contracts.roster.rate || RATES.roster.highCost;
      const amount = rosterHighCostAccrual(disease.adjrw, state.contracts.roster.poolRemaining || 0, rate);
      if (amount > 0) {
        state.contracts.roster.poolRemaining = money((state.contracts.roster.poolRemaining || 0) - amount);
        addReceivable(state, {
          payer: "roster",
          kind: "roster-high",
          bookKey: "highCost",
          amount,
          adjrw: disease.adjrw,
          rate,
        });
        state.totals.highCostCases += 1;
        patient.rosterPay = amount;
      }
    }
  }

  if (admitted) {
    state.totals.discharges += 1;
    state.totals.nights += patient.nights || 0;
    state.today.discharges += 1;
    state.today.nights += patient.nights || 0;
    state.today.adj += disease.adjrw;
    state.today.adjN += 1;
    state.ghosts.push({
      name: patient.name,
      disease: disease.name,
      clinical: patient.clinicalStay,
      actual: patient.nights || 0,
      early: !!patient.early,
      day: state.day,
    });
    if (state.ghosts.length > 8) state.ghosts.shift();
    const early = !!patient.early || (patient.nights || 0) < patient.clinicalStay;
    const rushed = !!(disease.rushFails && (patient.nights || 0) < patient.clinicalStay);
    patient.pendingReadmit = { early, rushed };
  }

  rememberDf(state, patient, gross);
  patient.phase = "gone";
  return patient;
}

export function depreciateMachines(state) {
  for (const plot of state.plots) {
    if (!plot.built || !(plot.capital > 0) || plot.leased) continue;
    // Scanners run eight years and carry a maintenance contract. A room the player
    // built is a building: twenty years, and its running cost sits in upkeep.
    const machine = plot.machine !== false;
    const years = machine ? RATES.equip.years : RATES.cost.buildingYears;
    const monthly = straightLineMonthly(plot.capital, years);
    const room = plot.capital - (plot.accumDep || 0);
    const dep = Math.min(monthly, Math.max(0, room));
    if (dep > 0) {
      plot.accumDep = money((plot.accumDep || 0) + dep);
      post(state, "accrual", "depreciation", dep);
    }
    const keep = machine ? maintenanceMonthly(plot.capital) : 0;
    if (keep > 0) payCashExpense(state, "maintenance", keep);
  }
}

/** Utilities, cleaning and the front office. Paid at each month open whether the rooms are busy or not. */
export function payUpkeep(state) {
  let total = RATES.cost.adminMonth;
  for (const plot of state.plots) {
    if (!plot.built) continue;
    const per = RATES.cost.upkeep[plot.kind] || 0;
    if (plot.kind === "ward" || plot.kind === "icu") {
      const std = plot.kind === "ward" ? 8 : 2;
      total += per * ((plot.beds || std) / std);
    } else total += per;
  }
  payCashExpense(state, "upkeep", money(total));
  return total;
}

export function payLeases(state) {
  for (const plot of state.plots) {
    if (!plot.built || !plot.leased || !(plot.capital > 0)) continue;
    const due = leaseMonthly(plot.capital);
    if (state.cash >= due) {
      addCash(state, -due);
      post(state, "cash", "lease", due);
      post(state, "accrual", "lease", due);
      plot.missedLease = noteMissedLease(plot.missedLease, true).missed;
    } else {
      const result = noteMissedLease(plot.missedLease, false);
      plot.missedLease = result.missed;
      if (result.repossess) {
        plot.built = false;
        plot.kind = null;
        plot.leased = false;
        plot.capital = 0;
        plot.beds = 0;
        plot.name = "Empty plot";
        state.notes.unshift({
          day: state.day,
          tone: "bad",
          text: "A lessor took a machine back after two missed payments.",
        });
      }
    }
  }
}

export function payLoans(state) {
  const keep = [];
  for (const loan of state.loans) {
    const interest = money(loan.remaining * (RATES.loan.annualPct / 100) / 12);
    const due = loan.payment;
    if (state.cash >= due) {
      addCash(state, -due);
      const principalPay = Math.min(loan.remaining, money(Math.max(0, due - interest)));
      loan.remaining = money(loan.remaining - principalPay);
      post(state, "accrual", "interest", interest);
      post(state, "cash", "interest", interest);
      post(state, "cash", "loanPrincipal", principalPay);
      loan.missed = 0;
      if (loan.remaining > 1) keep.push(loan);
    } else {
      loan.missed = (loan.missed || 0) + 1;
      keep.push(loan);
    }
  }
  state.loans = keep;
}

export function takeLoan(state, amount) {
  const principal = money(amount);
  if (!(principal > 0) || state.loans.length >= 2) return { ok: false, reason: "Two loans are already open." };
  const payment = loanPayment(principal);
  state.loans.push({
    principal,
    remaining: principal,
    payment,
    missed: 0,
  });
  addCash(state, principal);
  post(state, "cash", "loanDraw", principal);
  state.notes.unshift({
    day: state.day,
    tone: "info",
    text: "Borrowed " + Math.round(principal) + " S. A loan is cash, not income.",
  });
  return { ok: true };
}

export function accruePayroll(state) {
  let beds = 0;
  for (const plot of state.plots) if (plot.built && plot.beds) beds += plot.beds;
  const bill = monthlyPayroll(state.staff, state.rnSalary) + beds * RATES.pay.supportPerBed;
  if (!(bill > 0)) return 0;
  post(state, "accrual", "wages", bill);
  state.payrollUnpaid = money((state.payrollUnpaid || 0) + bill);
  return bill;
}

export function tryClearPayables(state) {
  const direct = [
    ["payrollUnpaid", "wages"],
    ["dfUnpaid", "dfPay"],
  ];
  for (const [field, key] of direct) {
    const due = state[field] || 0;
    if (!(due > 0) || !(state.cash > 0)) continue;
    const pay = Math.min(state.cash, due);
    addCash(state, -pay);
    post(state, "cash", key, pay);
    state[field] = money(due - pay);
  }
  const keys = Object.keys(state.buckets || {});
  for (const key of keys) {
    const due = state.buckets[key] || 0;
    if (!(due > 0) || !(state.cash > 0)) continue;
    const pay = Math.min(state.cash, due);
    addCash(state, -pay);
    post(state, "cash", key, pay);
    state.buckets[key] = money(due - pay);
    state.wholesalerUnpaid = money((state.wholesalerUnpaid || 0) - pay);
  }
  if (!(state.wholesalerUnpaid > 0)) {
    state.wholesalerUnpaid = 0;
    state.wholesalerAge = 0;
    state.stockout = false;
  }
  if (!(state.dfUnpaid > 0)) state.dfUnpaidAge = 0;
  if (!(state.payrollUnpaid > 0)) state.payrollArrearsDays = 0;
}
