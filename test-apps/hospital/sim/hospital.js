import { makeRng } from "./rng.js";
import { RATES, defaultPrices } from "./rates.js";
import { money, clamp } from "./money.js";
import { diseaseById, pickInpatientCase, pickClinicCase, tierDrugNight, tierDrugVisit } from "./diseases.js";
import { getScenario, ROOM_TYPES, PLOT_COUNT } from "./scenarios.js";
import {
  rosterMonthBasic,
  rosterChronicDrip,
  rosterChronicSettlementMonth,
  commonsOpdMonthly,
  clampDiscount,
} from "./payers.js";
import {
  onDuty,
  acceptsPayer,
  isDoctor,
  availableNursingHours,
  nursingTargetHours,
  staffingShortfall,
  infectionChance,
  readmitChance,
} from "./staff.js";
import { scanVariable } from "./equipment.js";
import { freshBooks, collectDue, post, addCash, addReceivable } from "./ledger.js";
import {
  payCashExpense,
  chargeDrug,
  settlePatient,
  settleDoctors,
  settleHybridFloors,
  depreciateMachines,
  payLeases,
  payLoans,
  takeLoan,
  accruePayroll,
  tryClearPayables,
  payUpkeep,
} from "./billing.js";
import { scriptedOn, eventDef } from "./events.js";
import {
  bedCount,
  icuBedCount,
  occupiedCount,
  occupancyRatio,
  alosOf,
  coverage,
  payables,
  careInstant,
  solvencyInstant,
  findNonFinite,
  calendarOf,
} from "./metrics.js";

const FIRST = ["Nim", "Bo", "Suki", "Ren", "Aya", "Tess", "Omar", "Luz", "Theo", "Mina", "Gus", "Ivy", "Noor", "Paz", "Eli", "Hana", "Rio", "Wren"];
const AGE_WORD = { child: "Child", teen: "Teen", adult: "Adult", elder: "Elder" };
const NAMES = {
  hospitalist: ["Dr Idris Moss", "Dr Sera Quill", "Dr Noor Hale", "Dr Pax Ibarra", "Dr Lumen Cho", "Dr Esther Voss"],
  visitor: ["Dr Vetch Alam", "Dr Bram Solen", "Dr Ivo Marsh", "Dr Hester Quill"],
  famous: ["Dr Lumen Park", "Dr Sable Orth"],
  rn: ["Nurse Calico", "Nurse Bramble", "Nurse Estel", "Nurse Jory", "Nurse Nim", "Nurse Haru", "Nurse Tess", "Nurse Opal", "Nurse Wren", "Nurse Solace", "Nurse Piper", "Nurse Marlow", "Nurse Quin", "Nurse Bex", "Nurse Imani", "Nurse Sato", "Nurse Olive", "Nurse Ren", "Nurse Adel", "Nurse Kito", "Nurse Pearl"],
  aide: ["Aide Fenn", "Aide Cress", "Aide Taro", "Aide Bliss", "Aide Nia", "Aide Cob", "Aide Yarrow", "Aide Penn"],
  radiographer: ["Radia Pell", "Radia Moss", "Radia Quinn"],
  pharmacist: ["Pharmacist Rue", "Pharmacist Otto"],
  clerk: ["Clerk Daisy", "Clerk Pip", "Clerk Moss"],
};

function note(state, text, tone = "info") {
  state.notes.unshift({ day: state.day, text, tone });
  if (state.notes.length > 36) state.notes.pop();
}

function blankToday() {
  return {
    df: 0,
    capitation: 0,
    adj: 0,
    adjN: 0,
    discharges: 0,
    nights: 0,
    infections: 0,
    readmissions: 0,
    receivable: 0,
    depreciation: 0,
    patientDays: 0,
    bedDays: 0,
    waits: 0,
    arrivals: 0,
    left: 0,
  };
}

function depSlice(state) {
  let monthly = 0;
  for (const plot of state.plots) {
    if (!plot.built || !(plot.capital > 0) || plot.leased) continue;
    const years = plot.machine === false ? RATES.cost.buildingYears : RATES.equip.years;
    if ((plot.accumDep || 0) < plot.capital) monthly += plot.capital / (years * 12);
  }
  return monthly / 30;
}

function makePlots(scenario) {
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    plots.push({
      id: "plot-" + i,
      built: false,
      kind: null,
      name: "Empty plot",
      beds: 0,
      minutes: 0,
      leased: false,
      capital: 0,
      accumDep: 0,
      missedLease: 0,
    });
  }
  scenario.rooms.forEach((room, i) => {
    const spec = ROOM_TYPES.find((r) => r.kind === room.kind) || {};
    plots[i] = {
      ...plots[i],
      built: true,
      kind: room.kind,
      name: room.name,
      beds: room.beds != null ? room.beds : spec.beds || 0,
      minutes: spec.minutes || 0,
      capital: 0,
    };
  });
  return plots;
}

function takeName(state, key) {
  const bank = NAMES[key] || ["Staff"];
  const n = state.nameCursor[key] || 0;
  state.nameCursor[key] = n + 1;
  return bank[n % bank.length];
}

function addStaff(state, role, payMode, extra = {}) {
  const famous = !!extra.famous;
  const person = {
    id: extra.id || "s" + state.nextId++,
    name: extra.name || takeName(state, famous ? "famous" : role),
    role,
    payMode,
    salary: extra.salary || 0,
    famous,
    schemeFee: !!extra.schemeFee,
    halfDayGuarantee: !!extra.halfDayGuarantee,
    sessions: extra.sessions || (payMode === "df" ? 3 : 7),
    portrait: extra.portrait || portraitFor(role, famous),
    pendingDf: 0,
    dfThisMonth: 0,
  };
  state.staff.push(person);
  return person;
}

function portraitFor(role, famous) {
  if (famous) return "staff-visitor";
  if (role === "hospitalist") return "staff-hospitalist";
  if (role === "visitor") return "staff-visitor";
  if (role === "rn") return "staff-rn";
  if (role === "aide") return "staff-aide";
  if (role === "radiographer") return "staff-radiographer";
  if (role === "pharmacist") return "staff-pharmacist";
  return "staff-clerk";
}

function contractsFor(scenario, autoplay) {
  const offers = scenario.offers || {};
  const yes = (key) => !!(autoplay && offers[key]);
  const rosterN = scenario.roster ? scenario.roster.N : 0;
  return {
    roster: {
      accepted: yes("roster"),
      N: rosterN,
      chronicIndex: scenario.roster ? scenario.roster.chronicIndex : 1,
      rate: RATES.roster.highCost,
      poolRemaining: rosterN ? RATES.roster.poolPerHead * rosterN : 0,
      paidThrough: -1,
      cut: false,
    },
    commons: {
      accepted: yes("commons"),
      M: scenario.commons ? scenario.commons.M : 0,
      ageFactor: scenario.commons ? scenario.commons.ageFactor : 1,
      budgetFactor: 1,
      paidThrough: -1,
    },
    covenant: { accepted: yes("covenant") },
    cover: { accepted: yes("cover") },
  };
}

export function createGame(opts = {}) {
  const scenario = getScenario(opts.scenario || 1);
  const seed = (opts.seed >>> 0) || 1207;
  const rng = makeRng(seed);
  const autoplay = !!opts.autoplay;
  const tier = scenario.hearthmark || 0;
  const state = {
    version: 1,
    seed,
    rngState: rng.state,
    rng,
    scenarioId: scenario.id,
    autoplay,
    day: 0,
    cash: scenario.cash,
    voice: "story",
    reputation: scenario.reputation,
    rnSalary: scenario.rnSalary,
    prices: defaultPrices(),
    policies: { holdSelfPay: false, earlyDischarge: false, marketing: 0 },
    contracts: contractsFor(scenario, autoplay),
    plots: makePlots(scenario),
    staff: [],
    nameCursor: {},
    patients: [],
    receivables: [],
    loans: [],
    books: { month: freshBooks(), life: freshBooks() },
    closedMonths: [],
    totals: {
      patientDays: 0,
      bedDays: 0,
      discharges: 0,
      nights: 0,
      readmissions: 0,
      infections: 0,
      arrivals: 0,
      highCostCases: 0,
    },
    trail: [],
    notes: [],
    inbox: [],
    ghosts: [],
    readmitQueue: [],
    flags: {},
    buckets: {},
    mix: {
      quarterPaidAdj: 0,
      quarterTrueTier: 0,
      quarterN: 0,
      quarterCovenant: 0,
      prevPaidMean: 0,
      prevTier: 0,
      prevN: 0,
    },
    today: blankToday(),
    careScore: 72,
    solvencyScore: 64,
    payrollUnpaid: 0,
    payrollArrearsDays: 0,
    dfUnpaid: 0,
    dfUnpaidAge: 0,
    wholesalerUnpaid: 0,
    wholesalerAge: 0,
    locumPending: 0,
    stockout: false,
    highOccDays: 0,
    diverting: false,
    sentinel: false,
    costMultiplier: 1,
    rivalDays: 0,
    marketingLive: 0,
    dailyCapitation: 0,
    dailyChronic: 0,
    dailyCommons: 0,
    lastShortfall: 0,
    theatreUsed: 0,
    nextId: 1,
    lost: false,
    won: false,
    lossReason: "",
    lastBill: null,
    hearthmark: { tier, validUntil: tier ? 360 : 0, lapsed: false, ever: tier > 0 },
    tutorial: opts.tutorial ? { active: true, throughDay: 2 } : null,
  };
  const plan = scenario.staff || {};
  if (plan.pim) {
    addStaff(state, "rn", "salary", {
      id: "pim",
      name: "Auntie Pim",
      salary: scenario.rnSalary,
      portrait: "staff-pim",
    });
  }
  const extraNurses = Math.max(0, (plan.rn || 0) - (plan.pim ? 1 : 0));
  for (let i = 0; i < extraNurses; i += 1) addStaff(state, "rn", "salary", { salary: scenario.rnSalary });
  for (let i = 0; i < (plan.aide || 0); i += 1) addStaff(state, "aide", "salary", { salary: RATES.pay.aide });
  for (let i = 0; i < (plan.hospitalist || 0); i += 1) {
    addStaff(state, "hospitalist", "salary", { salary: RATES.pay.hospitalist });
  }
  for (let i = 0; i < (plan.hybrid || 0); i += 1) {
    addStaff(state, "hospitalist", "hybrid", { salary: RATES.pay.hybridGuarantee });
  }
  for (let i = 0; i < (plan.pharmacist || 0); i += 1) {
    addStaff(state, "pharmacist", "salary", { salary: RATES.pay.pharmacist });
  }
  for (let i = 0; i < (plan.clerk || 0); i += 1) addStaff(state, "clerk", "salary", { salary: RATES.pay.clerk });
  for (let i = 0; i < (plan.radiographer || 0); i += 1) {
    addStaff(state, "radiographer", "salary", { salary: RATES.pay.radiographer });
  }
  if (scenario.offers && scenario.offers.roster && scenario.roster) {
    note(state, "Registration week. The roster office offers " + scenario.roster.N.toLocaleString("en-US") + " members.");
  }
  if (scenario.offers && scenario.offers.commons && scenario.commons) {
    note(state, "Commons offers a panel of " + scenario.commons.M.toLocaleString("en-US") + ".");
  }
  if (opts.tutorial) {
    note(state, "Auntie Pim is at the desk. Three mornings, one patient, one hire.", "story");
  }
  state.rngState = rng.state;
  return state;
}

export function registrationOpen(state) {
  return state.day % RATES.timing.yearDays < 7;
}

function payAdvance(state, amount, key) {
  const a = money(amount);
  if (!(a > 0)) return;
  addCash(state, a);
  post(state, "cash", key, a);
  post(state, "accrual", key, a);
}

function addSettlement(state, amount) {
  const a = money(amount);
  if (!(a > 0)) return;
  const yearEnd = (Math.floor(state.day / RATES.timing.yearDays) + 1) * RATES.timing.yearDays;
  addReceivable(state, {
    payer: "roster",
    kind: "roster-settlement",
    bookKey: "chronic",
    amount: a,
    dueDay: yearEnd,
  });
}

export function contractDecided(state, payer) {
  const c = state.contracts[payer];
  return !!c && c.decidedYear === Math.floor(state.day / RATES.timing.yearDays);
}

export function setContract(state, payer, accept) {
  if (!registrationOpen(state)) return { ok: false, reason: "Registration week is closed." };
  if (!state.contracts[payer]) return { ok: false, reason: "Unknown payer." };
  // A yes or a no lasts the year. Without this, accepting banks the month's
  // capitation in advance and refusing the same afternoon keeps it.
  if (contractDecided(state, payer)) return { ok: false, reason: "That contract is settled until next registration week." };
  state.contracts[payer].decidedYear = Math.floor(state.day / RATES.timing.yearDays);
  const month = Math.floor(state.day / 30);
  const left = (30 - (state.day % 30)) / 30;
  if (payer === "roster") {
    const c = state.contracts.roster;
    c.accepted = !!accept;
    if (accept) {
      if (!(c.poolRemaining > 0)) c.poolRemaining = RATES.roster.poolPerHead * c.N;
      if (c.paidThrough !== month) {
        payAdvance(state, rosterMonthBasic(c.N) * left, "capitation");
        payAdvance(state, rosterChronicDrip(c.N, c.chronicIndex) * left, "chronic");
        addSettlement(state, rosterChronicSettlementMonth(c.N, c.chronicIndex) * left);
        c.paidThrough = month;
      }
      state.dailyCapitation = rosterMonthBasic(c.N) / 30;
      state.dailyChronic = rosterChronicDrip(c.N, c.chronicIndex) / 30;
      note(state, "Roster accepted. " + c.N.toLocaleString("en-US") + " members. Capitation is in the till; heavy admissions are a promise.");
    } else {
      state.dailyCapitation = 0;
      state.dailyChronic = 0;
      note(state, "Roster refused for this year.");
    }
    return { ok: true };
  }
  if (payer === "commons") {
    const c = state.contracts.commons;
    c.accepted = !!accept;
    if (accept) {
      if (c.paidThrough !== month) {
        payAdvance(state, commonsOpdMonthly(c.M, c.ageFactor) * left, "commonsOpd");
        c.paidThrough = month;
      }
      state.dailyCommons = commonsOpdMonthly(c.M, c.ageFactor) / 30;
      note(state, "Commons accepted. Outpatient money arrives in advance. Inpatient weight is paid late.");
    } else {
      state.dailyCommons = 0;
      note(state, "Commons refused for this year.");
    }
    return { ok: true };
  }
  if (payer === "covenant" || payer === "cover") {
    state.contracts[payer].accepted = !!accept;
    note(state, (accept ? "Accepted " : "Refused ") + payer + " for this year.");
    return { ok: true };
  }
  return { ok: false, reason: "Unknown payer." };
}

export function hireStaff(state, spec) {
  const role = spec.role;
  let payMode = spec.payMode || "salary";
  if (role === "visitor") payMode = "df";
  if (role !== "hospitalist" && role !== "visitor" && payMode !== "salary") payMode = "salary";
  const salary =
    payMode === "df"
      ? 0
      : payMode === "hybrid"
        ? RATES.pay.hybridGuarantee
        : role === "hospitalist"
          ? RATES.pay.hospitalist
          : role === "rn"
            ? state.rnSalary
            : RATES.pay[role] || 0;
  const person = addStaff(state, role === "visitor" ? "visitor" : role === "hospitalist" ? "hospitalist" : role, payMode, {
    salary,
    famous: !!spec.famous,
    schemeFee: !!spec.schemeFee,
    halfDayGuarantee: !!spec.halfDayGuarantee,
    sessions: spec.sessions || 3,
  });
  // Wages for the rest of this month. The month open bills every whole month after.
  const left = (30 - (state.day % 30)) / 30;
  if (payMode !== "df" && left < 1) {
    const part = money((payMode === "hybrid" ? 0 : role === "rn" ? state.rnSalary : salary) * left);
    if (part > 0) {
      post(state, "accrual", "wages", part);
      state.payrollUnpaid = money((state.payrollUnpaid || 0) + part);
      tryClearPayables(state);
    }
  }
  if (payMode === "hybrid") person.floorShare = left;
  note(state, person.name + " joins as " + payMode + ".");
  return person;
}

export function dismissStaff(state, id) {
  if (id === "pim" && state.tutorial && state.tutorial.active) return { ok: false, reason: "Auntie Pim is still teaching." };
  const person = state.staff.find((s) => s.id === id);
  if (!person) return { ok: false };
  state.staff = state.staff.filter((s) => s.id !== id);
  note(state, person.name + " has left.");
  return { ok: true };
}

export function setSchemeTerms(state, id, spec) {
  const person = state.staff.find((s) => s.id === id);
  if (!person || person.payMode !== "df") return { ok: false };
  if (spec.schemeFee != null) person.schemeFee = !!spec.schemeFee;
  if (spec.halfDayGuarantee != null) person.halfDayGuarantee = !!spec.halfDayGuarantee;
  if (spec.famous != null) person.famous = !!spec.famous;
  return { ok: true };
}

export function buildOn(state, plotId, kind, how) {
  const plot = state.plots.find((p) => p.id === plotId);
  const spec = ROOM_TYPES.find((r) => r.kind === kind);
  if (!plot || plot.built || !spec) return { ok: false, reason: "That plot is not empty." };
  const lease = how === "lease" && !!spec.capital;
  if (!spec.capital && how === "lease") return { ok: false, reason: "Only scanners can be leased." };
  if (!lease) {
    if (state.cash < spec.cost) return { ok: false, reason: "Not enough cash. Accrual cannot pour concrete." };
    addCash(state, -spec.cost);
    post(state, "cash", "capex", spec.cost);
  }
  const same = state.plots.filter((p) => p.built && p.kind === kind).length;
  plot.built = true;
  plot.kind = kind;
  plot.name = spec.name + (same > 0 ? " " + (same + 1) : "");
  plot.beds = spec.beds || 0;
  plot.minutes = spec.minutes || 0;
  plot.leased = lease;
  plot.capital = spec.cost;
  plot.machine = !!spec.capital;
  plot.accumDep = 0;
  plot.missedLease = 0;
  note(
    state,
    lease
      ? plot.name + " is leased. Two missed payments and it goes back."
      : plot.name + " is open. Its price is spread over " + (spec.capital ? RATES.equip.years : RATES.cost.buildingYears) + " years from the next month open."
  );
  return { ok: true };
}

export function setPrice(state, key, value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return { ok: false };
  if (key === "drugMarkup" || key === "deposit") {
    state.prices[key] = Math.min(1.5, n);
    return { ok: true };
  }
  if (key === "coverDiscount") {
    state.prices.coverDiscount = clampDiscount(n);
    return { ok: true };
  }
  state.prices[key] = money(n);
  return { ok: true };
}

export function setPolicy(state, key, value) {
  if (key === "marketing") state.policies.marketing = Math.max(0, money(Number(value) || 0));
  else if (key === "holdSelfPay" || key === "earlyDischarge") state.policies[key] = !!value;
  else if (key === "voice") state.voice = value === "books" ? "books" : "story";
  return { ok: true };
}

export { takeLoan };

function pickAge(rng, payer) {
  const table = {
    roster: [["adult", 62], ["teen", 20], ["elder", 12], ["child", 6]],
    commons: [["adult", 36], ["elder", 30], ["child", 22], ["teen", 12]],
    covenant: [["adult", 55], ["elder", 25], ["teen", 12], ["child", 8]],
    cover: [["adult", 50], ["elder", 22], ["teen", 16], ["child", 12]],
    self: [["adult", 48], ["elder", 20], ["teen", 18], ["child", 14]],
  };
  const rows = table[payer] || table.self;
  let roll = rng.int(100);
  for (const [age, w] of rows) {
    roll -= w;
    if (roll < 0) return age;
  }
  return "adult";
}

function demandParts(state) {
  const scenario = getScenario(state.scenarioId);
  const idx = state.contracts.roster.chronicIndex || 1;
  const rep = 0.75 + state.reputation / 200;
  const price = clamp(1.1 - ((state.prices.roomPerNight || 4500) / 4500 - 1) * 0.35, 0.45, 1.25);
  const market = 1 + (state.marketingLive || 0) / 40000;
  const rival = state.rivalDays > 0 ? 0.8 : 1;
  const parts = [];
  if (state.contracts.roster.accepted) {
    parts.push(["roster", state.contracts.roster.N * RATES.flow.rosterAdmitPerPerson * idx]);
  }
  if (state.contracts.commons.accepted) {
    parts.push(["commons", state.contracts.commons.M * RATES.flow.commonsAdmitPerPerson]);
  }
  if (state.contracts.covenant.accepted) parts.push(["covenant", scenario.covenantAdmits || 0]);
  if (state.contracts.cover.accepted) parts.push(["cover", (scenario.coverAdmits || 0) * rep]);
  parts.push(["self", (scenario.selfAdmits || 0) * rep * price * market * rival]);
  return parts;
}

/** Outpatient visits per day by payer. Scheme panels come because they are registered, not because of the price list. */
function clinicParts(state) {
  const scenario = getScenario(state.scenarioId);
  const idx = state.contracts.roster.chronicIndex || 1;
  const rep = 0.75 + state.reputation / 200;
  const market = 1 + (state.marketingLive || 0) / 40000;
  const rival = state.rivalDays > 0 ? 0.8 : 1;
  const parts = [];
  if (state.contracts.roster.accepted) {
    parts.push(["roster", state.contracts.roster.N * RATES.flow.rosterVisitPerPerson * idx]);
  }
  if (state.contracts.commons.accepted) {
    parts.push(["commons", state.contracts.commons.M * RATES.flow.commonsVisitPerPerson]);
  }
  if (state.contracts.covenant.accepted) parts.push(["covenant", (scenario.covenantAdmits || 0) * RATES.flow.clinicPerAdmit]);
  if (state.contracts.cover.accepted) parts.push(["cover", (scenario.coverAdmits || 0) * RATES.flow.clinicPerAdmit * rep]);
  parts.push(["self", ((scenario.selfAdmits || 0) * RATES.flow.clinicPerAdmit + (scenario.clinicExtra || 0)) * rep * market * rival]);
  return parts;
}

function pickWeighted(rng, parts) {
  let total = 0;
  for (const p of parts) total += p[1];
  if (!(total > 0)) return "self";
  let roll = rng.next() * total;
  for (const p of parts) {
    roll -= p[1];
    if (roll <= 0) return p[0];
  }
  return parts[parts.length - 1][0];
}

function spawn(state, spec) {
  const disease = diseaseById(spec.diseaseId);
  if (!disease) return null;
  const age = spec.age || pickAge(state.rng, spec.payer);
  const patient = {
    id: state.nextId++,
    name: spec.name || state.rng.pick(FIRST) + ", " + (AGE_WORD[age] || "Adult"),
    age,
    payer: spec.payer,
    diseaseId: disease.id,
    intent: spec.intent || "clinic",
    phase: "clinic",
    clinicalStay: spec.clinicalStay || disease.stay,
    nights: 0,
    wait: 0,
    admitted: false,
    admittedDay: null,
    doctorId: null,
    drugCost: 0,
    drugPerNight: spec.drugPerNight || 0,
    special: !!disease.special,
    icuDays: disease.icuDays || 0,
    icuDone: 0,
    theatreMin: disease.theatreMin || 0,
    needsScanner: disease.scanner === "ct" || disease.scanner === "mri" ? disease.scanner : null,
    priority: !!spec.priority,
    scripted: !!spec.scripted,
    surgeonFee: spec.surgeonFee || 0,
    readmitOf: !!spec.readmitOf,
    ctScans: 0,
    mriScans: 0,
    holdOne: false,
    early: false,
    downgraded: false,
    settled: false,
  };
  state.patients.push(patient);
  state.today.arrivals += 1;
  state.totals.arrivals += 1;
  if (patient.readmitOf) {
    state.totals.readmissions += 1;
    state.today.readmissions += 1;
  }
  return patient;
}

/**
 * A registered member who leaves unseen is treated somewhere else, and the scheme
 * deducts that hospital's bill from yours. Capitation is not free money for an empty desk.
 */
function referOut(state, patient, admitted) {
  const disease = diseaseById(patient.diseaseId);
  const cost = admitted ? RATES.cost.referPerAdj * (disease ? disease.adjrw : 1) : RATES.cost.referVisit;
  payCashExpense(state, "referrals", cost);
  state.today.referred = (state.today.referred || 0) + 1;
  state.totals.referred = (state.totals.referred || 0) + 1;
  state.reputation = clamp(state.reputation - (admitted ? 0.1 : 0.02), 5, 98);
}

function freeBeds(state) {
  return Math.max(0, bedCount(state) - occupiedCount(state));
}

function finish(state, patient) {
  settlePatient(state, patient);
  if (patient.scripted) {
    state.lastBill = {
      name: patient.name,
      diseaseId: patient.diseaseId,
      nights: patient.nights,
      drugCost: patient.drugCost,
      doctorId: patient.doctorId,
      bill: patient.bill || null,
      collection: patient.collection || null,
      dfGross: patient.dfGross || 0,
    };
  }
  if (patient.admitted && patient.pendingReadmit) {
    const chance = readmitChance({
      short: state.lastShortfall || 0,
      early: patient.pendingReadmit.early,
      rushed: patient.pendingReadmit.rushed,
    });
    if (state.rng.chance(chance)) {
      state.readmitQueue.push({
        diseaseId: patient.diseaseId,
        payer: patient.payer,
        age: patient.age,
        due: state.day + 10 + state.rng.int(16),
      });
    }
  }
  if ((patient.nights || 0) > patient.clinicalStay && patient.payer === "self") {
    const doc = state.staff.find((s) => s.id === patient.doctorId);
    if (doc && doc.payMode === "df") state.flags.boredUntil = state.day + 7;
  }
}

function makeRoom(state) {
  if (freeBeds(state) > 0) return true;
  let victim = null;
  for (const p of state.patients) {
    if ((p.phase !== "ward" && p.phase !== "icu") || (p.nights || 0) < 1) continue;
    if (!victim || p.nights > victim.nights) victim = p;
  }
  if (!victim) return false;
  if ((victim.nights || 0) < victim.clinicalStay) victim.early = true;
  finish(state, victim);
  return freeBeds(state) > 0;
}

function place(state, patient) {
  if (patient.priority) makeRoom(state);
  if (freeBeds(state) <= 0) {
    patient.phase = "holding";
    patient.wait += 1;
    state.today.waits += 1;
    if (!patient.scripted && !patient.priority && patient.wait >= 4) {
      patient.phase = "gone";
      state.today.left += 1;
      state.reputation = clamp(state.reputation - 0.15, 5, 98);
      if (patient.payer === "roster" || patient.payer === "commons") referOut(state, patient, true);
    }
    return;
  }
  const disease = diseaseById(patient.diseaseId);
  const icuOpen = icuBedCount(state) - state.patients.filter((p) => p.phase === "icu").length;
  if ((disease.icuDays || 0) > 0 && icuOpen > 0) patient.phase = "icu";
  else {
    patient.phase = "ward";
    if ((disease.icuDays || 0) > 0) patient.downgraded = true;
  }
  patient.admitted = true;
  patient.admittedDay = state.day;
  patient.wait = 0;
  if (!(patient.drugPerNight > 0)) patient.drugPerNight = tierDrugNight(disease.tier);
}

function doctorRows(state) {
  const bored = (state.flags.boredUntil || 0) > state.day;
  const rows = [];
  for (const doc of state.staff) {
    if (!isDoctor(doc) || !onDuty(doc, state.day)) continue;
    const base = doc.payMode === "df" ? RATES.doctor.visitorContacts : RATES.doctor.salariedContacts;
    rows.push({ doc, left: bored && doc.payMode === "df" ? RATES.doctor.boredContacts : base });
  }
  return rows;
}

function takeDoctor(rows, payer) {
  for (const row of rows) {
    if (row.left > 0 && acceptsPayer(row.doc, payer)) {
      row.left -= 1;
      return row.doc;
    }
  }
  return null;
}

function runClinical(state) {
  const scriptedOnly = state.tutorial && state.tutorial.active && state.day <= 2;
  if (state.tutorial && state.tutorial.active && state.day === 0) {
    spawn(state, {
      diseaseId: "copper-cough",
      payer: "self",
      intent: "admit",
      clinicalStay: 2,
      drugPerNight: 200,
      scripted: true,
      name: "Bo, Adult",
      age: "adult",
    });
  }
  if (!scriptedOnly) {
    const due = [];
    const later = [];
    for (const item of state.readmitQueue) {
      if (item.due <= state.day) due.push(item);
      else later.push(item);
    }
    state.readmitQueue = later;
    for (const item of due) {
      const disease = diseaseById(item.diseaseId);
      spawn(state, {
        diseaseId: item.diseaseId,
        payer: item.payer,
        age: item.age,
        intent: "admit",
        clinicalStay: disease ? disease.stay : 3,
        readmitOf: true,
      });
    }
    const parts = demandParts(state);
    let admitLambda = 0;
    for (const p of parts) admitLambda += p[1];
    if (state.diverting) admitLambda *= 0.15;
    if (state.stockout) admitLambda *= 0.4;
    const cparts = clinicParts(state);
    let clinicLambda = 0;
    for (const p of cparts) clinicLambda += p[1];
    if (state.diverting) clinicLambda *= 0.8;
    const admits = state.rng.poisson(admitLambda);
    const clinics = state.rng.poisson(Math.max(0, clinicLambda));
    for (let i = 0; i < admits; i += 1) {
      const picked = pickInpatientCase(state.rng);
      spawn(state, {
        diseaseId: picked.disease.id,
        payer: pickWeighted(state.rng, parts),
        intent: "admit",
        clinicalStay: picked.stay,
      });
    }
    for (let i = 0; i < clinics; i += 1) {
      const disease = pickClinicCase(state.rng);
      spawn(state, {
        diseaseId: disease.id,
        payer: pickWeighted(state.rng, cparts),
        intent: "clinic",
      });
    }
  }

  for (const p of state.patients) {
    if ((p.phase === "ward" || p.phase === "icu") && p.admittedDay != null && p.admittedDay < state.day) {
      const disease = diseaseById(p.diseaseId);
      p.nights += 1;
      chargeDrug(state, p, p.drugPerNight || tierDrugNight(disease.tier));
      payCashExpense(state, "supplies", RATES.cost.patientDay * (state.costMultiplier || 1));
      if (p.phase === "icu") p.icuDone += 1;
      if (state.rng.chance(infectionChance(state.lastShortfall || 0) + (p.downgraded ? 0.008 : 0))) {
        p.infected = true;
        state.today.infections += 1;
        state.totals.infections += 1;
      }
      if (p.phase === "icu" && p.icuDone >= (p.icuDays || 0)) {
        const wardRoom = bedCount(state) - icuBedCount(state) - state.patients.filter((q) => q.phase === "ward").length;
        if (wardRoom > 0) p.phase = "ward";
      }
      let target = p.clinicalStay;
      if (p.holdOne) target += 1;
      if (state.policies.holdSelfPay && p.payer === "self") target += 1;
      const beds = bedCount(state);
      const occ = beds > 0 ? occupiedCount(state) / beds : 0;
      const early =
        state.policies.earlyDischarge && occ > RATES.flow.divertLine && p.nights >= Math.max(1, p.clinicalStay - 1) && p.nights < target;
      if (p.nights >= target || early) {
        if (p.nights < p.clinicalStay) p.early = true;
        finish(state, p);
      }
    }
  }

  const bag = {
    theatre: 0,
    ct: 0,
    mri: 0,
    rads: state.staff.filter((s) => s.role === "radiographer").length,
  };
  for (const plot of state.plots) {
    if (!plot.built) continue;
    if (plot.kind === "theatre") bag.theatre += plot.minutes || 240;
    if (plot.kind === "ct" && bag.rads > 0) bag.ct += 16;
    if (plot.kind === "mri" && bag.rads > 0) bag.mri += 8;
  }
  const docs = doctorRows(state);

  const pending = state.patients.filter((p) => p.phase === "clinic" || p.phase === "holding" || p.phase === "scanner" || p.phase === "theatre");
  for (const p of pending) {
    if (p.phase === "gone") continue;
    if (p.phase === "scanner") {
      workScanner(state, p, bag);
      continue;
    }
    if (p.phase === "theatre") {
      workTheatre(state, p, bag);
      continue;
    }
    if (p.phase === "holding") {
      place(state, p);
      continue;
    }
    const doc = takeDoctor(docs, p.payer);
    if (!doc && !p.scripted) {
      p.wait += 1;
      state.today.waits += 1;
      if (p.wait >= 2) {
        p.phase = "gone";
        state.today.left += 1;
        // A registered member turned away still costs the scheme nothing this year.
        // It costs you next year's list.
        if (p.payer === "roster" || p.payer === "commons") referOut(state, p, false);
      }
      continue;
    }
    if (doc) p.doctorId = doc.id;
    if (p.intent === "clinic") {
      const disease = diseaseById(p.diseaseId);
      chargeDrug(state, p, tierDrugVisit(disease.tier));
      payCashExpense(state, "supplies", RATES.cost.visit * (state.costMultiplier || 1));
      p.admitted = false;
      finish(state, p);
      continue;
    }
    if (p.needsScanner) {
      p.phase = "scanner";
      p.wait = 0;
      workScanner(state, p, bag);
      continue;
    }
    if (p.theatreMin) {
      p.phase = "theatre";
      p.wait = 0;
      workTheatre(state, p, bag);
      continue;
    }
    place(state, p);
  }
  state.theatreUsed = 0;
  for (const plot of state.plots) {
    if (plot.built && plot.kind === "theatre") state.theatreUsed += (plot.minutes || 240);
  }
  // theatreUsed as capacity minus leftover is the minutes run
  state.theatreUsed = Math.max(0, state.theatreUsed - bag.theatre);
}

function workScanner(state, patient, bag) {
  const kind = patient.needsScanner;
  if (!kind) {
    place(state, patient);
    return;
  }
  const hasMachine = state.plots.some((p) => p.built && p.kind === kind);
  const slot = kind === "mri" ? bag.mri : bag.ct;
  if (hasMachine && bag.rads > 0 && slot > 0) {
    if (kind === "mri") bag.mri -= 1;
    else bag.ct -= 1;
    if (kind === "mri") patient.mriScans += 1;
    else patient.ctScans += 1;
    payCashExpense(state, "drugs", scanVariable(kind));
    patient.needsScanner = null;
    if (patient.theatreMin && patient.intent === "admit") {
      patient.phase = "theatre";
      patient.wait = 0;
      workTheatre(state, patient, bag);
    } else place(state, patient);
    return;
  }
  patient.wait += 1;
  state.today.waits += 1;
  const stuck = !hasMachine || bag.rads <= 0;
  if ((stuck && patient.wait >= 1) || patient.wait >= 3) {
    payCashExpense(state, "drugs", 1500);
    patient.needsScanner = null;
    if (patient.theatreMin) {
      patient.phase = "theatre";
      patient.wait = 0;
      workTheatre(state, patient, bag);
    } else place(state, patient);
  }
}

function workTheatre(state, patient, bag) {
  const need = patient.theatreMin || 60;
  if (bag.theatre >= need) {
    bag.theatre -= need;
    patient.operated = true;
    place(state, patient);
    return;
  }
  patient.wait += 1;
  state.today.waits += 1;
  if (patient.wait >= 2 || bag.theatre <= 0 && patient.wait >= 1) {
    patient.operated = true;
    patient.overtime = true;
    place(state, patient);
  }
}

function beginMonth(state) {
  if (state.day > 0) {
    state.closedMonths.push(JSON.parse(JSON.stringify(state.books.month)));
    if (state.closedMonths.length > 24) state.closedMonths.shift();
  }
  state.books.month = freshBooks();
  const month = Math.floor(state.day / 30);
  if (state.day % 360 === 0 && state.contracts.roster.accepted) {
    state.contracts.roster.poolRemaining = RATES.roster.poolPerHead * state.contracts.roster.N;
    state.contracts.roster.rate = RATES.roster.highCost;
    state.contracts.roster.cut = false;
  }
  if (state.day % 360 === 0) state.contracts.commons.budgetFactor = 1;
  const roster = state.contracts.roster;
  if (roster.accepted && roster.paidThrough !== month) {
    payAdvance(state, rosterMonthBasic(roster.N), "capitation");
    payAdvance(state, rosterChronicDrip(roster.N, roster.chronicIndex), "chronic");
    addSettlement(state, rosterChronicSettlementMonth(roster.N, roster.chronicIndex));
    roster.paidThrough = month;
  }
  state.dailyCapitation = roster.accepted ? rosterMonthBasic(roster.N) / 30 : 0;
  state.dailyChronic = roster.accepted ? rosterChronicDrip(roster.N, roster.chronicIndex) / 30 : 0;
  const commons = state.contracts.commons;
  if (commons.accepted && commons.paidThrough !== month) {
    payAdvance(state, commonsOpdMonthly(commons.M, commons.ageFactor), "commonsOpd");
    commons.paidThrough = month;
  }
  state.dailyCommons = commons.accepted ? commonsOpdMonthly(commons.M, commons.ageFactor) / 30 : 0;
  depreciateMachines(state);
  payUpkeep(state);
  payLeases(state);
  payLoans(state);
  accruePayroll(state);
}

function payMarketing(state) {
  const want = state.policies.marketing || 0;
  const pay = Math.min(want, Math.max(0, state.cash));
  state.marketingLive = pay;
  if (!(pay > 0)) return;
  addCash(state, -pay);
  post(state, "cash", "marketing", pay);
  post(state, "accrual", "marketing", pay);
}

function queueEvent(state, id) {
  const key = id + "@" + state.day;
  if (state.flags["q-" + key]) return;
  state.flags["q-" + key] = true;
  const def = eventDef(id);
  if (!def) return;
  const card = { id: key, eventId: id, day: state.day, resolved: false, choice: null };
  state.inbox.unshift(card);
  if (state.inbox.length > 24) state.inbox.pop();
  if (state.autoplay) {
    const auto = def.choices.find((c) => c.auto) || def.choices[0];
    resolveChoice(state, key, auto.id);
  } else {
    note(state, def.title, "event");
  }
}

function ageInbox(state) {
  for (const card of state.inbox) {
    if (card.resolved) continue;
    if (state.day - card.day < 5) continue;
    const def = eventDef(card.eventId);
    if (!def) continue;
    const auto = def.choices.find((c) => c.auto) || def.choices[0];
    resolveChoice(state, card.id, auto.id);
  }
}

export function resolveChoice(state, cardId, choiceId) {
  const card = state.inbox.find((c) => c.id === cardId);
  if (!card || card.resolved) return { ok: false };
  card.resolved = true;
  card.choice = choiceId;
  applyChoice(state, card.eventId, choiceId);
  return { ok: true };
}

function applyChoice(state, eventId, choiceId) {
  if (eventId === "velvet-offer") {
    spawn(state, {
      diseaseId: "velvet-shock",
      payer: "roster",
      intent: "admit",
      clinicalStay: 5,
      priority: true,
      surgeonFee: choiceId === "visitor" ? 40000 : 0,
      name: "A patient, Adult",
      age: "adult",
    });
    note(
      state,
      choiceId === "visitor"
        ? "A visitor takes Velvet Shock. 34,000 S of the 40,000 S fee leaves now. The roster's 48,000 S, if the pool allows, is still about 60 days out."
        : "Your own doctors take Velvet Shock. The salary does not jump. The roster accrues 12,000 × 4 if the pool has room, and pays about 60 days later.",
      "event"
    );
    return;
  }
  if (eventId === "rival") {
    state.reputation = clamp(state.reputation - 6, 5, 98);
    state.rivalDays = 60;
    note(state, "A rival clinic is taking self-pay. The roster list does not move this week.", "event");
    return;
  }
  if (eventId === "inflation") {
    state.costMultiplier = money(state.costMultiplier * 1.12);
    note(state, "Supplies cost 12% more.", "event");
    return;
  }
  if (eventId === "rate-cut") {
    applyRateCut(state);
    return;
  }
  if (eventId === "overrun") {
    applyOverrun(state);
    return;
  }
  if (eventId === "registration") {
    runRegistration(state);
    return;
  }
  if (eventId === "survey") {
    runSurvey(state);
    return;
  }
  if (eventId === "upcode") {
    if (choiceId === "upcode") {
      state.flags.upcodeUntil = state.day + 90;
      note(state, "Covenant weights will be lifted for 90 days. The audit knows the shape of that.", "bad");
    } else {
      note(state, "Records codes what the ward actually saw.", "info");
    }
  }
}

function applyRateCut(state) {
  const next = RATES.roster.highCostCut;
  state.contracts.roster.rate = next;
  state.contracts.roster.cut = true;
  let cutSum = 0;
  for (const row of state.receivables) {
    if (row.kind !== "roster-high" || !(row.adjrw > 0)) continue;
    const revised = Math.min(row.amount, next * row.adjrw);
    const cut = money(row.amount - revised);
    if (cut > 0) {
      row.amount = revised;
      cutSum = money(cutSum + cut);
    }
  }
  state.receivables = state.receivables.filter((r) => r.amount > 0);
  if (cutSum > 0) post(state, "accrual", "clawback", cutSum);
  note(state, "The expensive-case rate is 8,000 S per AdjRW for the rest of the year. Unpaid promises were written down.", "bad");
}

function applyOverrun(state) {
  const c = state.contracts.commons;
  const factor = 0.88;
  c.budgetFactor = money((c.budgetFactor || 1) * factor);
  let cut = 0;
  for (const row of state.receivables) {
    if (row.kind !== "commons-ipd") continue;
    const revised = money(row.amount * factor);
    cut = money(cut + row.amount - revised);
    row.amount = revised;
  }
  if (cut > 0) post(state, "accrual", "clawback", cut);
  note(state, "The region overran its inpatient budget. Commons weight is paid at " + Math.round(c.budgetFactor * 100) + "% of 8,350 S until the year turns.", "bad");
}

function runRegistration(state) {
  const retain = Math.min(1.05, 0.86 + state.reputation / 500);
  const signups = Math.round((state.policies.marketing || 0) / 10000) * 50;
  const roster = state.contracts.roster;
  if (roster.accepted && roster.N > 0) {
    roster.N = Math.max(0, Math.round(roster.N * retain + signups));
  }
  const commons = state.contracts.commons;
  if (commons.accepted && commons.M > 0) {
    const keep = Math.min(1.04, 0.9 + state.reputation / 800);
    commons.M = Math.max(0, Math.round(commons.M * keep + signups));
  }
  note(state, "Registration week. Next year's panel follows reputation and what you spent on the town, not this week's admissions.", "event");
}

function runSurvey(state) {
  const healthy = state.careScore >= 58 && (state.lastShortfall || 0) < 0.3;
  if (healthy) {
    if (state.careScore >= 78 && state.hearthmark.tier >= 1 && state.hearthmark.tier < 3) state.hearthmark.tier += 1;
    else if (state.hearthmark.tier < 1) state.hearthmark.tier = 1;
    state.hearthmark.validUntil = state.day + 360;
    state.hearthmark.lapsed = false;
    state.hearthmark.ever = true;
    note(state, "Hearthmark tier " + state.hearthmark.tier + " is on the door.", "good");
    return;
  }
  const failing = state.careScore < 50 || (state.lastShortfall || 0) >= 0.3;
  if (!failing && state.hearthmark.tier > 0) {
    // A conditional pass: the seal stays, with a list of things to fix by the next visit.
    state.hearthmark.validUntil = state.day + 180;
    note(state, "The surveyors kept the Hearthmark on conditions. Care must be 58 or better at the next visit.", "bad");
    return;
  }
  if (state.hearthmark.ever && state.hearthmark.tier > 0) {
    state.hearthmark.tier -= 1;
    if (state.hearthmark.tier === 0) {
      state.hearthmark.lapsed = true;
      note(state, "The Hearthmark lapsed.", "bad");
    } else note(state, "Hearthmark dropped to tier " + state.hearthmark.tier + ".", "bad");
  } else {
    note(state, "The surveyors left. The house is not ready for a seal.", "info");
  }
}

function maybeAudit(state) {
  if (state.day === 0 || state.day % 90 !== 0) return;
  const n = state.mix.quarterN;
  const paidMean = n > 0 ? state.mix.quarterPaidAdj / n : 0;
  const tierMean = n > 0 ? state.mix.quarterTrueTier / n : 0;
  if (
    state.mix.prevN >= 8 &&
    n >= 8 &&
    paidMean > state.mix.prevPaidMean * 1.15 + 0.02 &&
    tierMean <= state.mix.prevTier + 0.05
  ) {
    const claw = money((state.mix.quarterCovenant || 0) * RATES.covenant.clawbackShare);
    applyClawback(state, claw);
    note(state, "Audit. Covenant case-mix jumped without sicker patients. " + Math.round(claw) + " S comes back off the books.", "bad");
  }
  state.mix.prevPaidMean = paidMean;
  state.mix.prevTier = tierMean;
  state.mix.prevN = n;
  state.mix.quarterPaidAdj = 0;
  state.mix.quarterTrueTier = 0;
  state.mix.quarterN = 0;
  state.mix.quarterCovenant = 0;
}

function applyClawback(state, amount) {
  if (!(amount > 0)) return;
  post(state, "accrual", "clawback", amount);
  let left = amount;
  for (const row of state.receivables) {
    if (row.payer !== "covenant" || left <= 0) continue;
    const cut = Math.min(row.amount, left);
    row.amount = money(row.amount - cut);
    left = money(left - cut);
  }
  state.receivables = state.receivables.filter((r) => r.amount > 0.5);
  if (left > 0) {
    const paid = Math.min(Math.max(0, state.cash), left);
    if (paid > 0) {
      addCash(state, -paid);
      post(state, "cash", "clawback", paid);
    }
    const rest = money(left - paid);
    if (rest > 0) state.wholesalerUnpaid = money((state.wholesalerUnpaid || 0) + rest);
  }
}

function measure(state) {
  const beds = bedCount(state);
  const occN = Math.min(occupiedCount(state), beds);
  state.totals.bedDays += beds;
  state.totals.patientDays += occN;
  state.today.bedDays = beds;
  state.today.patientDays = occN;
  let ordinary = 0;
  let special = 0;
  let icu = 0;
  for (const p of state.patients) {
    if (p.phase === "icu") icu += 1;
    else if (p.phase === "ward" && p.special) special += 1;
    else if (p.phase === "ward") ordinary += 1;
  }
  const target = nursingTargetHours({
    ordinaryDays: ordinary,
    specialDays: special,
    icuDays: icu,
    theatreMinutes: state.theatreUsed || 0,
  });
  const available = availableNursingHours(state.staff);
  state.lastShortfall = staffingShortfall(available, target);
  state.today.targetHours = target;
  state.today.nurseHours = available;
  const ratio = beds > 0 ? occupiedCount(state) / beds : 0;
  if (ratio > RATES.flow.divertLine) state.highOccDays += 1;
  else state.highOccDays = 0;
  if (state.highOccDays >= RATES.flow.divertDays) {
    if (!state.diverting) {
      state.diverting = true;
      state.today.infections += 1;
      state.totals.infections += 1;
      note(state, "Five days above 90% occupancy. Emergencies are diverting, and infection stepped up.", "bad");
    }
  }
  if (ratio < 0.85) state.diverting = false;
  const infRate = state.today.patientDays > 0 ? state.totals.infections / Math.max(1, state.totals.patientDays) : 0;
  // A sentinel is a day, not a permanent mark: infection, a full house and too few nurses together.
  const wasSentinel = state.sentinel;
  state.sentinel = infRate > 0.05 && ratio > 0.9 && state.lastShortfall > 0.25;
  if (state.sentinel && !wasSentinel) {
    state.totals.sentinels = (state.totals.sentinels || 0) + 1;
    note(state, "Sentinel harm: infection, a full house, and too few nurses on the same day.", "bad");
  }
  if (state.day % 30 === 29) {
    let delta = (state.careScore - 62) / 40;
    if (state.diverting) delta -= 3;
    if (state.plots.some((p) => p.built && p.kind === "records")) delta += 0.4;
    state.reputation = clamp(state.reputation + delta, 8, 96);
  }
}

function judge(state) {
  const care = careInstant(state);
  const sol = solvencyInstant(state);
  state.careScore = clamp(state.careScore * 0.9 + care * 0.1, 0, 100);
  state.solvencyScore = clamp(state.solvencyScore * 0.85 + sol * 0.15, 0, 100);
  if (state.wholesalerUnpaid > 0) {
    state.wholesalerAge += 1;
    if (state.wholesalerAge >= RATES.timing.wholesalerDays) state.stockout = true;
  }
  if (state.dfUnpaid > 0) {
    state.dfUnpaidAge += 1;
    if (state.dfUnpaidAge >= RATES.timing.dfWalkDays && !state.flags.visitorsWalked) {
      const had = state.staff.some((s) => s.payMode === "df");
      state.staff = state.staff.filter((s) => s.payMode !== "df");
      state.flags.visitorsWalked = true;
      if (had) note(state, "Visiting doctors walked. Their fees were late.", "bad");
    }
  } else state.flags.visitorsWalked = false;
  if (state.payrollUnpaid > 0) state.payrollArrearsDays += 1;
  if (!state.lost) {
    if (state.payrollArrearsDays >= RATES.timing.payrollFailDays) {
      state.lost = true;
      state.lossReason = "Payroll went unpaid for 30 days.";
    } else if (state.hearthmark.lapsed && (state.contracts.roster.accepted || state.contracts.commons.accepted)) {
      state.lost = true;
      state.lossReason = "The Hearthmark lapsed while roster or commons was still open.";
    } else if (state.sentinel && state.careScore <= 20) {
      state.lost = true;
      state.lossReason = "A sentinel harm landed while the care score was on the floor.";
    }
  }
  const scenario = getScenario(state.scenarioId);
  if (!state.lost && !state.won && state.day + 1 >= scenario.days) {
    const why = missedLine(state, scenario);
    if (!why) state.won = true;
    else if (!state.autoplay) {
      // Time is up. The headless autoplay keeps running so the checks can read a long run.
      state.lost = true;
      state.lossReason = "Time is up. " + why;
    }
  }
}

function winOk(state, scenario) {
  return !missedLine(state, scenario);
}

/** The first reason the scenario line is not met, or "" when it is. */
export function missedLine(state, scenario = getScenario(state.scenarioId)) {
  if (coverage(state) + 0.5 < payables(state)) return "Cash and receivables do not cover what you owe.";
  const readR = state.totals.discharges > 0 ? state.totals.readmissions / state.totals.discharges : 0;
  const infR = state.totals.patientDays > 0 ? state.totals.infections / state.totals.patientDays : 0;
  if (readR > scenario.maxReadmit) return "Readmissions are above the line.";
  if (infR > scenario.maxInfection) return "Infections are above the line.";
  if (state.hearthmark.lapsed) return "The Hearthmark lapsed.";
  if (!goalsMet(state, scenario)) return "A scenario goal is not met.";
  return "";
}

function goalsMet(state, scenario) {
  for (const goal of scenario.goals || []) {
    if (goal === "highCost" && !(state.totals.highCostCases >= 1)) return false;
    if (goal === "beds100" && bedCount(state) < 100) return false;
    if (goal === "ct" && !state.plots.some((p) => p.built && p.kind === "ct")) return false;
    if (goal === "fivePayers") {
      if (!state.contracts.roster.accepted || !state.contracts.commons.accepted) return false;
      if (!state.contracts.covenant.accepted || !state.contracts.cover.accepted) return false;
    }
    if (goal === "hearthmark" && !(state.hearthmark.tier >= 1 && !state.hearthmark.lapsed)) return false;
    if (goal === "covenantHeld" && !state.contracts.covenant.accepted) return false;
    if (goal === "rosterHeld" && !state.contracts.roster.accepted) return false;
  }
  return true;
}

export function tickDay(state) {
  // Blank the day before events. A scripted admission (Velvet Shock) is spawned
  // from the inbox, and it has to land on this morning's tally, not yesterday's.
  state.today = blankToday();
  ageInbox(state);
  for (const id of scriptedOn(state.scenarioId, state.day)) queueEvent(state, id);
  if (state.day > 0 && state.day % 360 === 0) queueEvent(state, "registration");
  if (state.day > 0 && state.day % 180 === 0) queueEvent(state, "survey");
  maybeAudit(state);
  const monthStart = state.day % 30 === 0;
  if (monthStart) beginMonth(state);
  state.today.capitation = (state.dailyCapitation || 0) + (state.dailyChronic || 0) + (state.dailyCommons || 0);
  state.today.depreciation = depSlice(state);
  collectDue(state);
  tryClearPayables(state);
  if (monthStart) payMarketing(state);
  if (state.rivalDays > 0) state.rivalDays -= 1;
  runClinical(state);
  settleDoctors(state);
  if ((state.day + 1) % 30 === 0) settleHybridFloors(state);
  measure(state);
  // Copy, so a choice made after the morning cannot rewrite the day already filed.
  state.trail.push(Object.assign({}, state.today));
  if (state.trail.length > 400) state.trail.shift();
  judge(state);
  state.patients = state.patients.filter((p) => p.phase !== "gone");
  if (state.patients.length > 420) {
    state.patients = state.patients.filter((p) => p.phase === "ward" || p.phase === "icu" || p.scripted || p.priority).concat(
      state.patients.filter((p) => p.phase !== "ward" && p.phase !== "icu" && !p.scripted && !p.priority).slice(-40)
    );
  }
  state.day += 1;
  if (state.tutorial && state.tutorial.active && state.day > state.tutorial.throughDay) {
    state.tutorial.active = false;
    note(state, "Auntie Pim folds her notes. The ordinary days begin.", "story");
  }

  state.rngState = state.rng.state;
  return state;
}

export function runDays(state, n) {
  const count = n > 0 ? n : 0;
  for (let i = 0; i < count; i += 1) tickDay(state);
  return report(state);
}

export function runScenario(id, days, seed = 1207) {
  const state = createGame({ scenario: id, seed, autoplay: true });
  const summary = runDays(state, days);
  return { state, report: summary };
}

export function report(state) {
  return {
    day: state.day,
    occupancy: occupancyRatio(state),
    alos: alosOf(state),
    cash: state.cash,
    care: state.careScore,
    solvency: state.solvencyScore,
    discharges: state.totals.discharges,
    highCostCases: state.totals.highCostCases,
    lost: !!state.lost,
    won: !!state.won,
    nonFinite: findNonFinite(state),
  };
}

export function dischargeNow(state, id) {
  const patient = state.patients.find((p) => p.id === id);
  if (!patient || (patient.phase !== "ward" && patient.phase !== "icu")) return { ok: false };
  if ((patient.nights || 0) < patient.clinicalStay) patient.early = true;
  finish(state, patient);
  settleDoctors(state);
  state.patients = state.patients.filter((p) => p.phase !== "gone");
  return { ok: true };
}

export function holdTonight(state, id) {
  const patient = state.patients.find((p) => p.id === id);
  if (!patient || (patient.phase !== "ward" && patient.phase !== "icu")) return { ok: false };
  patient.holdOne = true;
  note(state, patient.name + " stays another night.");
  return { ok: true };
}

export function toPlain(state) {
  const rng = state.rng;
  const clone = JSON.parse(JSON.stringify(state, (key, value) => (key === "rng" ? undefined : value)));
  clone.rngState = rng ? rng.state : state.rngState;
  return clone;
}

export function revive(data) {
  if (!data || data.version !== 1) return null;
  const rng = makeRng(data.seed || 1);
  if (data.rngState) rng.state = data.rngState;
  data.rng = rng;
  data.buckets = data.buckets || {};
  data.today = data.today || blankToday();
  data.inbox = data.inbox || [];
  data.notes = data.notes || [];
  data.patients = data.patients || [];
  return data;
}

export function queueCounts(state) {
  const q = { clinic: 0, holding: 0, scanner: 0, theatre: 0, ward: 0, icu: 0 };
  for (const p of state.patients) {
    if (q[p.phase] != null) q[p.phase] += 1;
  }
  return q;
}

export { calendarOf, bedCount, occupiedCount };
