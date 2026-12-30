import { clamp, inflation, num, roundBaht } from "./money.js?v=8d5ee62a1-20261230212356";
import { gaussian, normalizeSeed, rand, uid } from "./rng.js?v=8d5ee62a1-20261230212356";
import {
  EDUCATION_PATHS,
  FAMILIES,
  educationForGate,
  jobBenefit,
  professionById,
  qualifies,
  regionOk,
} from "./professions.js?v=8d5ee62a1-20261230212356";
import { instrumentById } from "./instruments.js?v=8d5ee62a1-20261230212356";
import { DEALS, dealById } from "./deals.js?v=8d5ee62a1-20261230212356";
import { EVENTS, SCAM_DEBRIEF, eventById } from "./events.js?v=8d5ee62a1-20261230212356";
import { computePit, esgCapForYear, withholding } from "./tax.js?v=8d5ee62a1-20261230212356";
import { GPF_EMPLOYEE_RATE, GPF_MATCH_RATE, civilPension, ssoMonthlyContribution, ssoPensionMonthly } from "./sso.js?v=8d5ee62a1-20261230212356";
import { quoteAmortizing, quoteFlat } from "./loans.js?v=8d5ee62a1-20261230212356";
import { initMarkets, tickMarkets, unitPrice } from "./markets.js?v=8d5ee62a1-20261230212356";
import { baseNeeds, lifestyleSpend, SPEND_STYLES } from "./costs.js?v=8d5ee62a1-20261230212356";
import { HUSTLES, hustleById, monthEarned } from "./income.js?v=8d5ee62a1-20261230212356";

export { HUSTLES, hustleById, SCAM_DEBRIEF };

const TOURISM = { "cabin-crew": 1, "tour-guide": 1, "cafe-owner": 1, "franchisee": 1 };

export function createLife(opts) {
  const options = opts || {};
  const seed = normalizeSeed(options.seed);
  const family = FAMILIES.filter((f) => f.id === (options.family || "ordinary"))[0] || FAMILIES[1];
  const age = clamp(Math.round(num(options.age) || 22), 18, 30);
  const prof = options.startProfessionId ? professionById(options.startProfessionId) : null;
  const education = prof
    ? educationForGate(prof, options.field || "general")
    : blankEducation(options, age);
  const state = {
    version: 1,
    seed,
    rngState: seed,
    nextId: 1,
    name: sanitizeName(options.name),
    age,
    startAge: age,
    calendarYear: 2026,
    difficulty: options.difficulty === "gentle" || options.difficulty === "storm" ? options.difficulty : "household",
    pace: options.pace === "quarter" ? "quarter" : "year",
    books: !!options.books,
    province: options.province || "bangkok",
    family: family.id,
    education,
    licences: [],
    job: null,
    hustles: [],
    studyPoints: 0,
    healthPoints: 0,
    healthManual: false,
    stats: {
      health: family.health,
      happiness: 70,
      bonds: family.bonds,
      reputation: 22,
    },
    partner: null,
    children: [],
    parents: { alive: true, frail: !!family.frail, pledge: 0, carer: false },
    cash: family.cash,
    holdings: [],
    debts: [],
    vehicles: [],
    policies: { health: false, life: false },
    hasMotorcycle: false,
    hasCar: false,
    helmet: true,
    housing: family.id === "shophouse" ? "family" : "rent",
    housingTier: "modest",
    schoolTier: "public",
    debtPolicy: "aggressive",
    prices: {},
    priceHistory: {},
    regime: "ordinary",
    monthLog: [],
    yearLog: [],
    eventLog: [],
    eventsPending: [],
    deals: [],
    seenEvents: [],
    phase: "planning",
    quarterIndex: 0,
    yearOpen: false,
    mods: {},
    flags: {},
    yearContrib: { rmf: 0, esg: 0, annuity: 0 },
    gateAge: null,
    gateEver: false,
    reserveStreak: 0,
    reserveBest: 0,
    hadInformalDebt: false,
    bestAssetYear: 0,
    shadowDeposit: family.cash,
    happinessSum: 0,
    happinessYears: 0,
    ssoWages: [],
    civilWages: [],
    creatorYears: 0,
    scamCount: 0,
    sickMonths: 0,
    overwork: 0,
    comfortTarget: 800,
    spendStyle: SPEND_STYLES[options.spendStyle] ? options.spendStyle : "ordinary",
    // Year-end spare cash above the reserve. "savings" is the old sweep.
    sweepTarget: options.sweepTarget === "invest" ? "invest" : "savings",
    yearPlan: null,
    yearSwept: { savings: 0, invest: 0 },
    comfortLock: false,
    abroadPlan: false,
    rentCut: false,
    alive: true,
    endReason: null,
    lastStatement: null,
    lastTax: null,
    pendingDebrief: null,
    schooling: null,
  };
  if (family.id === "shophouse" || (options.field === "agriculture")) state.flags.familyFarm = true;
  initMarkets(state);
  if (prof) {
    grantPlacement(state, prof);
    employ(state, prof.id, { force: true, bandRoll: options.bandRoll != null ? options.bandRoll : 0.5 });
  } else if (education.yearsLeft > 0) {
    state.schooling = {
      kind: education.path,
      yearsLeft: education.yearsLeft,
      cost: education.cost || 0,
      grantsLevel: education.grantsLevel,
      grantsField: education.field,
    };
    state.education.level = "secondary";
  }
  return state;
}

function sanitizeName(name) {
  const text = (name || "You").toString().replace(/\s+/g, " ").trim();
  return text.slice(0, 24) || "You";
}

function blankEducation(options, age) {
  const path = EDUCATION_PATHS.filter((p) => p.id === (options.education || "public-bachelor"))[0] || EDUCATION_PATHS[2];
  const field = path.id === "medicine" ? "medicine" : (options.field || "general");
  let yearsLeft = 0;
  if (age < path.doneByAge) yearsLeft = Math.min(path.years, path.doneByAge - age);
  return {
    level: yearsLeft > 0 ? "secondary" : path.level,
    field,
    path: path.id,
    master: false,
    yearsLeft,
    cost: path.cost,
    grantsLevel: path.level,
  };
}

function grantPlacement(state, prof) {
  const map = { law: "law", guide: "guide", insurance: "insurance", pilot: "pilot", car: "drive", medicine: "medicine" };
  const lic = map[prof.gate];
  if (lic && state.licences.indexOf(lic) === -1) state.licences.push(lic);
  if (prof.gate === "motorcycle") state.hasMotorcycle = true;
  if (prof.gate === "car") {
    state.hasCar = true;
    state.hasMotorcycle = true;
    if (state.licences.indexOf("drive") === -1) state.licences.push("drive");
  }
  if (prof.gate === "languages") state.flags.cabin = true;
  if (prof.gate === "portfolio" || prof.gate === "bachelor-or-course") state.flags.portfolio = true;
  if (prof.gate === "short-course") state.flags.shortCourse = true;
}

export function timeReport(state) {
  const lines = [];
  let used = 0;
  if (state.schooling) {
    used += 2;
    lines.push({ id: "school", label: "Study", points: 2, locked: true });
  } else if (state.studyPoints > 0) {
    used += state.studyPoints;
    lines.push({ id: "study", label: "Course", points: state.studyPoints, locked: false });
  }
  if (state.job) {
    const prof = professionById(state.job.id);
    const points = prof ? prof.timePoints : 7;
    used += points;
    lines.push({ id: "job", label: prof ? prof.name : "Work", points, locked: true });
  }
  const holdings = state.holdings || [];
  for (let i = 0; i < holdings.length; i += 1) {
    const points = holdingTime(state, holdings[i]);
    if (points > 0) {
      used += points;
      lines.push({ id: holdings[i].id, label: holdings[i].label || "Venture", points, locked: true });
    }
  }
  const hustles = state.hustles || [];
  for (let i = 0; i < hustles.length; i += 1) {
    const def = hustleById(hustles[i].id);
    used += hustles[i].points;
    lines.push({ id: hustles[i].id, label: def ? def.name : "Hustle", points: hustles[i].points, locked: false });
  }
  const care = carePoints(state);
  if (care > 0) {
    used += care;
    lines.push({ id: "care", label: "Family care", points: care, locked: true });
  }
  const health = state.healthManual ? num(state.healthPoints) : 0;
  const rest = state.healthManual ? health : Math.max(0, 10 - used);
  const over = Math.max(0, used + rest - 10);
  return { lines, used, health: rest, total: used + rest, cap: 10, over, spare: Math.max(0, 10 - used - (state.healthManual ? health : 0)) };
}

function carePoints(state) {
  let care = 0;
  const covered = state.partner && state.partner.coversCare;
  if (!covered) {
    const children = state.children || [];
    for (let i = 0; i < children.length; i += 1) {
      const age = children[i].age || 0;
      if (age < 6) care += 2;
      else if (age < 13) care += 1;
    }
  }
  if (state.parents && state.parents.alive && state.parents.frail && !state.parents.carer) care += 2;
  return care;
}

function holdingTime(state, h) {
  if (!h || h.alive === false) return 0;
  if (state.job && state.job.id === "landlord" && (h.group === "property" || h.group === "land")) return 0;
  if (h.kind === "cafe") return h.manager ? 1 : 7;
  if (h.kind === "franchise") return h.manager ? 1 : 6;
  if (h.kind === "stall") return h.cook ? 0 : 4;
  if (h.kind === "hire-car") return h.driver ? 0 : 6;
  if (h.kind === "inventory") return 2;
  return 0;
}

export function setHustle(state, id, points) {
  const def = hustleById(id);
  if (!def) return { ok: false, reason: "Unknown hustle" };
  const next = Math.max(0, Math.min(def.max, Math.round(num(points))));
  state.hustles = (state.hustles || []).filter((h) => h.id !== id);
  if (next >= def.min) state.hustles.push({ id, points: next });
  else if (next > 0) state.hustles.push({ id, points: def.min });
  return { ok: true };
}

export function setHealthPoints(state, points) {
  state.healthManual = true;
  state.healthPoints = Math.max(0, Math.min(10, Math.round(num(points))));
  return timeReport(state);
}

export function employ(state, professionId, opts) {
  const options = opts || {};
  const prof = professionById(professionId);
  if (!prof) return { ok: false, reason: "That job is not on the board." };
  if (!options.force && state.schooling && prof.gate !== "none") {
    return { ok: false, reason: "Finish the course first." };
  }
  if (!options.force && !qualifies(state, prof)) return { ok: false, reason: gateReason(state, prof) };
  if (!options.force && !regionOk(state, prof)) return { ok: false, reason: "This opening is in another province." };
  if (!options.force && prof.gate === "capital" && state.cash < prof.capitalNeed) {
    return { ok: false, reason: "This needs about " + prof.capitalNeed + " baht of capital." };
  }
  const roll = options.bandRoll != null ? clamp(options.bandRoll, 0, 1) : rand(state);
  state.job = {
    id: prof.id,
    years: 0,
    bandRoll: roll,
    boost: 1,
    startedYear: state.calendarYear,
    privateShift: false,
    benefitOverride: null,
  };
  if (!options.force && prof.gate === "capital") {
    state.cash = roundBaht(state.cash - prof.capitalNeed);
    if (prof.id === "cafe-owner") addCafe(state, prof.capitalNeed);
    if (prof.id === "franchisee") addFranchise(state, prof.capitalNeed);
    if (prof.id === "durian-orchard") state.flags.orchard = true;
  }
  log(state, "New work", prof.name);
  return { ok: true };
}

function gateReason(state, prof) {
  if (prof.gate === "law") return "A law degree and the licence exam come first.";
  if (prof.gate === "medicine") return "Medicine is a six-year licence, not a short course.";
  if (prof.gate === "motorcycle") return "Delivery needs a motorcycle.";
  if (prof.gate === "car") return "Car-hailing needs a car and a driving licence.";
  if (prof.gate === "property") return "Landlord work needs a place you already let.";
  return "The path for this work is still closed.";
}

export function quitJob(state) {
  if (state.job) log(state, "Left a job", professionById(state.job.id).name);
  state.job = null;
  return { ok: true };
}

export function listOpenings(state) {
  const { PROFESSIONS } = requireProfessions();
  return PROFESSIONS.map((prof) => ({
    id: prof.id,
    name: prof.name,
    blurb: prof.blurb,
    open: qualifies(state, prof) && regionOk(state, prof) && !(prof.gate === "capital" && state.cash < prof.capitalNeed),
    reason: !regionOk(state, prof) ? "Another province" : !qualifies(state, prof) ? gateReason(state, prof) : "",
    portrait: prof.portrait,
    plate: prof.plate,
    timePoints: prof.timePoints,
    study: prof.study,
    side: prof.side,
  }));
}

function requireProfessions() {
  return { PROFESSIONS: professionList() };
}

function professionList() {
  return [
    "civil-degree", "civil-vocational", "public-teacher", "public-nurse", "public-doctor",
    "private-doctor", "state-enterprise", "private-teacher", "programmer-local", "programmer-multi",
    "engineer", "accountant", "lawyer", "bank-officer", "factory-400", "factory-337", "rider",
    "car-hail", "street-food", "market-trader", "rice-farmer", "rubber-smallholder", "durian-orchard",
    "online-shop", "affiliate", "creator", "freelancer", "designer", "realtor", "insurance-agent",
    "cabin-crew", "pilot", "chef", "mechanic", "hairdresser", "tour-guide", "founder", "landlord",
    "cafe-owner", "franchisee",
  ].map((id) => professionById(id));
}

export function moveProvince(state, province) {
  const known = ["bangkok", "chiang-mai", "east", "provincial", "isan", "deep-south"];
  if (known.indexOf(province) === -1) return { ok: false, reason: "Unknown place" };
  if (province === state.province) return { ok: true };
  const cost = roundBaht(15000 * inflation(state));
  if (state.cash < cost) return { ok: false, reason: "Moving costs about " + cost + " baht." };
  state.cash -= cost;
  state.province = province;
  if (state.job && !regionOk(state, professionById(state.job.id))) state.job = null;
  log(state, "Moved", province);
  return { ok: true, cost };
}

export function setSpendStyle(state, style) {
  if (!SPEND_STYLES[style]) return { ok: false, reason: "Unknown spending style." };
  state.spendStyle = style;
  return { ok: true };
}

export function setSweepTarget(state, target) {
  if (target !== "savings" && target !== "invest") return { ok: false, reason: "Unknown plan for spare money." };
  state.sweepTarget = target;
  return { ok: true };
}

/**
 * Budget estimate for the planner. Must not draw a random number: beginYear
 * calls it, and a draw would move every later roll in the life.
 */
export function planPreview(state) {
  const costs = baseNeeds(state);
  const debtMin = debtMinimum(state);
  const jobPay = steadyJobMonthly(state);
  const partner = steadyPartnerMonthly(state);
  const passive = steadyPassiveMonthly(state);
  const hustle = steadyHustleMonthly(state);
  const gross = num(jobPay.salary) + num(jobPay.business) + partner + passive + hustle;
  const prevHint = state._incomeHint;
  const prevDebt = state._debtDue;
  const prevBad = state._badDebt;
  state._incomeHint = gross;
  state._debtDue = debtMin;
  state._badDebt = badDebtNow(state);
  const wants = lifestyleSpend(state, costs.base);
  state._incomeHint = prevHint;
  state._debtDue = prevDebt;
  state._badDebt = prevBad;
  const needs = num(costs.base) + debtMin;
  const benefit = jobBenefit(state);
  const salary = jobPay.salary;
  let ssoMonthly = 0;
  if ((benefit === "sso" || benefit === "sso-provident") && salary > 0) ssoMonthly = ssoMonthlyContribution(salary);
  let gpfMonthly = 0;
  if ((benefit === "csmbs-gpf" || benefit === "sso-provident") && salary > 0) {
    gpfMonthly = roundBaht(salary * GPF_EMPLOYEE_RATE);
  }
  const tax = computePit({
    salary: salary * 12,
    business: (num(jobPay.business) + hustle) * 12,
    ssoPaid: ssoMonthly * 12,
    spouseNoIncome: !!(state.partner && !state.partner.earning),
    children: state.children || [],
    calendarYear: state.calendarYear,
  });
  const spare = gross - ssoMonthly - gpfMonthly - (num(tax.tax) / 12) - needs - wants;
  const spareMonthly = spare > 0 ? spare : 0;
  const invest = state.sweepTarget === "invest";
  return {
    incomeMonthly: roundBaht(gross),
    incomeYear: roundBaht(gross * 12),
    needsMonthly: roundBaht(needs),
    needsYear: roundBaht(needs * 12),
    wantsMonthly: roundBaht(wants),
    wantsYear: roundBaht(wants * 12),
    saveMonthly: roundBaht(invest ? 0 : spareMonthly),
    saveYear: roundBaht((invest ? 0 : spareMonthly) * 12),
    investMonthly: roundBaht(invest ? spareMonthly : 0),
    investYear: roundBaht((invest ? spareMonthly : 0) * 12),
    taxYear: roundBaht(tax.tax),
    ssoYear: roundBaht(ssoMonthly * 12),
    gpfYear: roundBaht(gpfMonthly * 12),
    passiveMonthly: roundBaht(passive),
    spendStyle: state.spendStyle || "ordinary",
    sweep: invest ? "invest" : "savings",
  };
}

function debtMinimum(state) {
  let due = 0;
  const debts = state.debts || [];
  for (let i = 0; i < debts.length; i += 1) due += debtBill(debts[i]).due;
  return due;
}

function badDebtNow(state) {
  const debts = state.debts || [];
  for (let i = 0; i < debts.length; i += 1) {
    const kind = debts[i].kind;
    if ((kind === "card" || kind === "handshake" || kind === "family") && num(debts[i].principal) > 1) return true;
  }
  return false;
}

function steadyJobMonthly(state) {
  const none = { salary: 0, business: 0 };
  if (!state || !state.job) return none;
  const prof = professionById(state.job.id);
  if (!prof || !(num(prof.startMax) > 0)) return none;
  const roll = clamp(state.job.bandRoll != null ? state.job.bandRoll : 0.5, 0, 1);
  let start = num(prof.startMin) + (num(prof.startMax) - num(prof.startMin)) * roll;
  if (state.education && state.education.master && prof.benefits === "csmbs-gpf") start = Math.max(start, 22100);
  const years = num(state.job.years);
  let mid = num(prof.midMin) + (num(prof.midMax) - num(prof.midMin)) * roll;
  if (!(mid > start)) mid = start;
  let real = years <= 10 ? start + (mid - start) * (years / 10) : mid;
  if (state.job.boost > 1) real *= state.job.boost;
  real *= inflation(state);
  const pay = roundBaht(Math.max(0, real));
  if (!(pay > 0)) return none;
  if (prof.incomeKind === "salary") return { salary: pay, business: 0 };
  return { salary: 0, business: pay };
}

function steadyPartnerMonthly(state) {
  if (!state.partner || !state.partner.earning) return 0;
  const base = num(state.partner.income) > 0 ? num(state.partner.income) : 18000;
  return roundBaht(base * inflation(state) * 0.9);
}

function steadyPassiveMonthly(state) {
  let n = 0;
  const inf = inflation(state);
  const list = state.holdings || [];
  for (let i = 0; i < list.length; i += 1) {
    const h = list[i];
    if (!h || h.alive === false) continue;
    const inst = instrumentById(h.instrumentId);
    if (!inst || inst.hazard || h.kind === "scam") continue;
    if (inst.group === "deposit" && inst.valueModel === "cash") {
      n += Math.max(0, num(h.units) * num(inst.yieldAnnual) / 12);
    } else if (inst.group === "pension") {
      continue;
    } else if (h.group === "property" || h.group === "land") {
      if (num(h.rentMonthly) > 0) {
        const vacancy = clamp(num(h.vacancy), 0, 0.85);
        const rent = num(h.rentMonthly) * (1 - vacancy) * inf;
        const cost = num(h.monthlyCost) * inf;
        const agent = h.agent ? rent * 0.1 : 0;
        n += Math.max(0, rent - cost - agent);
      }
    } else if (h.group === "business") {
      if (h.manager || (h.kind === "stall" && h.cook) || (h.kind === "hire-car" && h.driver)) {
        n += Math.max(0, num(h.monthly) * inf);
      }
    } else if (num(inst.yieldAnnual) > 0 && inst.valueModel === "price") {
      n += num(h.units) * unitPrice(state, inst.id) * num(inst.yieldAnnual) / 12;
    }
  }
  return roundBaht(n);
}

function steadyHustleMonthly(state) {
  const list = state.hustles || [];
  let pay = 0;
  const inf = inflation(state);
  for (let i = 0; i < list.length; i += 1) {
    const h = list[i];
    const pts = num(h.points);
    if (!(pts > 0)) continue;
    if (h.id === "rider" && !state.hasMotorcycle) continue;
    let base = 0;
    if (h.id === "creator") base = 1500 * pts;
    else if (h.id === "affiliate") base = 700 * pts * Math.min(2.5, 1 + num(state.affiliateYears) * 0.15);
    else if (h.id === "rider") base = 6400 * pts;
    else if (h.id === "tutoring") base = 3500 * pts;
    else if (h.id === "night-stall") base = 3750 * pts;
    else if (h.id === "freelance") base = 5750 * pts * (state.flags && state.flags.portfolio ? 1.25 : 1);
    pay += base * inf;
  }
  return roundBaht(pay);
}

export function setHousingTier(state, tier) {
  if (tier !== "modest" && tier !== "onebed") return { ok: false };
  state.housingTier = tier;
  if (state.housing === "family" && tier === "onebed") state.housing = "rent";
  return { ok: true };
}

export function setPartner(state, mode) {
  if (mode === "none") {
    state.partner = null;
    return { ok: true };
  }
  if (state.partner) return { ok: false, reason: "Someone already shares the household." };
  state.partner = {
    earning: mode === "earn",
    coversCare: mode === "home",
    income: roundBaht(16000 + rand(state) * 10000),
  };
  state.stats.bonds = clamp(state.stats.bonds + 6, 0, 100);
  state.stats.happiness = clamp(state.stats.happiness + 4, 0, 100);
  log(state, "A shared household", mode === "earn" ? "A partner who works" : "A partner at home");
  return { ok: true };
}

export function addChild(state, how) {
  if ((state.children || []).length >= 4) return { ok: false, reason: "Four children is the most this ledger tracks." };
  if (state.age >= 50) return { ok: false, reason: "This ledger stops new births at fifty." };
  const bill = how === "private" ? roundBaht(130000 * inflation(state)) : roundBaht(8000 * inflation(state));
  if (state.cash < bill && how === "private") return { ok: false, reason: "The private package costs about " + bill + " baht." };
  state.cash = roundBaht(state.cash - Math.min(state.cash, bill));
  if (state.cash < 0) state.cash = 0;
  state.children.push({ age: 0, school: state.schoolTier || "public", bornYear: state.calendarYear });
  state.stats.happiness = clamp(state.stats.happiness + 6, 0, 100);
  state.stats.bonds = clamp(state.stats.bonds + 4, 0, 100);
  log(state, "A child", how === "private" ? "Private birth package" : "Public birth");
  return { ok: true, bill };
}

export function setSchoolTier(state, tier) {
  if (tier !== "public" && tier !== "private" && tier !== "international") return { ok: false };
  state.schoolTier = tier;
  const children = state.children || [];
  for (let i = 0; i < children.length; i += 1) children[i].school = tier;
  return { ok: true };
}

export function setPolicy(state, key, on) {
  if (key !== "health" && key !== "life") return { ok: false };
  state.policies[key] = !!on;
  return { ok: true };
}

export function setHelmet(state, on) {
  state.helmet = !!on;
  return { ok: true };
}

export function setDebtPolicy(state, value) {
  state.debtPolicy = value === "minimum" ? "minimum" : "aggressive";
  return { ok: true };
}

export function startTraining(state, kind) {
  if (state.schooling) return { ok: false, reason: "You are already studying." };
  if (kind === "course") {
    const fee = roundBaht(4000 * inflation(state));
    if (state.cash < fee) return { ok: false, reason: "The course fee is about " + fee + " baht." };
    state.cash -= fee;
    state.studyPoints += 1;
    state.flags.courseThisYear = true;
    log(state, "Online course", "One time point");
    return { ok: true };
  }
  if (kind === "master") {
    if (state.education.level !== "bachelor" && state.education.level !== "master") {
      return { ok: false, reason: "A master's sits on a bachelor's degree." };
    }
    state.schooling = { kind: "master", yearsLeft: 2, cost: 80000, grantsLevel: "master" };
    log(state, "Master's", "Two years");
    return { ok: true };
  }
  if (kind === "cabin") {
    state.schooling = { kind: "cabin", yearsLeft: 1, cost: 60000, grantsFlag: "cabin" };
    return { ok: true };
  }
  if (kind === "pilot") {
    const loan = 3000000;
    state.debts.push(makeAmortizing(state, "personal", loan, 0.08, 8));
    state.cash += loan;
    state.schooling = { kind: "pilot", yearsLeft: 2, cost: 0, grantsLicence: "pilot" };
    log(state, "Flight school", "A loan of 3,000,000 baht at 8% effective");
    return { ok: true };
  }
  if (kind === "drive") {
    const fee = 3000;
    if (state.cash < fee) return { ok: false, reason: "The licence fee is 3,000 baht." };
    state.cash -= fee;
    if (state.licences.indexOf("drive") === -1) state.licences.push("drive");
    return { ok: true };
  }
  if (kind === "property-course") {
    const fee = 8000;
    if (state.cash < fee) return { ok: false, reason: "The short course is 8,000 baht." };
    state.cash -= fee;
    state.flags.shortCourse = true;
    return { ok: true };
  }
  if (kind === "exam") return sitExam(state, 8000, 0.62);
  return { ok: false, reason: "Unknown training" };
}

function sitExam(state, fee, pass) {
  const licence = examTarget(state);
  if (!licence) return { ok: false, reason: "No exam is open. Law, accounting, guiding, and insurance each have their own." };
  const cost = roundBaht(fee * inflation(state));
  if (state.cash < cost) return { ok: false, reason: "The fee is about " + cost + " baht." };
  state.cash -= cost;
  if (rand(state) < pass) {
    if (state.licences.indexOf(licence) === -1) state.licences.push(licence);
    state.stats.happiness = clamp(state.stats.happiness + 4, 0, 100);
    log(state, "Licence", licence);
    return { ok: true, passed: true, licence };
  }
  state.stats.happiness = clamp(state.stats.happiness - 3, 0, 100);
  log(state, "Exam", "Not this sitting");
  return { ok: true, passed: false };
}

function examTarget(state) {
  const field = state.education.field;
  const lic = state.licences || [];
  if (field === "law" && lic.indexOf("law") === -1 && (state.education.level === "bachelor" || state.education.level === "master")) return "law";
  if (field === "accounting" && lic.indexOf("cpa") === -1 && (state.education.level === "bachelor" || state.education.level === "master")) return "cpa";
  if (state.flags.wantGuide && lic.indexOf("guide") === -1) return "guide";
  if (state.flags.wantInsurance && lic.indexOf("insurance") === -1) return "insurance";
  return null;
}

export function buyVehicle(state, kind, price, finance) {
  const cost = roundBaht(price);
  if (kind === "moto") {
    if (!finance) {
      if (state.cash < cost) return { ok: false, reason: "Not enough cash." };
      state.cash -= cost;
    } else {
      const q = quoteAmortizing(cost, 0.18, 3);
      state.debts.push(makeAmortizing(state, "moto", cost, 0.18, 3, q.payment));
    }
    state.hasMotorcycle = true;
    state.vehicles.push({ id: uid(state, "v"), kind: "moto", value: cost });
    log(state, "Motorcycle", finance ? "Financed at 18% effective" : "Bought with cash");
    return { ok: true };
  }
  const years = 5;
  const flat = 0.03;
  const q = quoteFlat(cost, flat, years);
  if (finance) {
    state.debts.push({
      id: uid(state, "d"),
      kind: "car",
      method: "flat",
      principal: cost,
      payment: q.payment,
      flatMonthlyInterest: q.flatMonthlyInterest,
      annualEffective: q.effective,
      flatAnnual: flat,
      monthsLeft: q.months,
      openedYear: state.calendarYear,
    });
  } else if (state.cash < cost) {
    return { ok: false, reason: "Not enough cash. The effective rate on a 3% flat loan would be about " + (q.effective * 100).toFixed(2) + "%." };
  } else {
    state.cash -= cost;
  }
  state.hasCar = true;
  state.vehicles.push({ id: uid(state, "v"), kind: "car", value: cost });
  log(state, "Car", "Flat " + (flat * 100) + "%, effective about " + (q.effective * 100).toFixed(2) + "%");
  return { ok: true, quote: q };
}

export function takeHandshake(state, amount) {
  const principal = roundBaht(Math.max(0, amount));
  if (principal < 5000) return { ok: false, reason: "That amount is too small to be this kind of loan." };
  state.cash += principal;
  state.hadInformalDebt = true;
  state.debts.push({
    id: uid(state, "d"),
    kind: "handshake",
    method: "handshake",
    principal,
    monthlyRate: 0.10,
    annualEffective: Math.pow(1.10, 12) - 1,
    openedYear: state.calendarYear,
  });
  log(state, "Handshake loan", "10% a month");
  return { ok: true };
}

export function takeTitleLoan(state) {
  if (!state.hasCar) return { ok: false, reason: "A title loan needs the car." };
  const car = (state.vehicles || []).filter((v) => v.kind === "car")[0];
  const amount = roundBaht((car ? car.value : 200000) * 0.5);
  const q = quoteAmortizing(amount, 0.24, 2);
  state.cash += amount;
  state.debts.push(makeAmortizing(state, "title", amount, 0.24, 2, q.payment));
  log(state, "Title loan", "24% effective");
  return { ok: true, quote: q };
}

function makeAmortizing(state, kind, principal, rate, years, payment) {
  const q = quoteAmortizing(principal, rate, years);
  return {
    id: uid(state, "d"),
    kind,
    method: "amortizing",
    principal: roundBaht(principal),
    annualEffective: rate,
    payment: payment || q.payment,
    monthsLeft: q.months,
    openedYear: state.calendarYear,
  };
}

export function quoteBuy(state, instrumentId, spend) {
  const inst = instrumentById(instrumentId);
  if (!inst || !inst.tradable || inst.hazard) return { ok: false, reason: "This is not a buy ticket." };
  const amount = roundBaht(spend);
  if (inst.group === "gold") {
    const weight = Math.max(1, Math.round(num(spend)));
    const ask = unitPrice(state, inst.id) * (1 + inst.spread);
    const total = roundBaht(ask * weight);
    return {
      ok: true,
      total,
      units: weight,
      ask,
      bid: unitPrice(state, inst.id) * (1 - inst.spread),
      taxNote: inst.blurb,
      feeNote: "Spread about " + Math.round(inst.spread * 1000) / 10 + "% each way.",
    };
  }
  if (amount < inst.minBuy) return { ok: false, reason: "Minimum is " + inst.minBuy + " baht." };
  const ask = unitPrice(state, inst.id) * (1 + (inst.spread || 0));
  const units = ask > 0 ? amount / ask : 0;
  return {
    ok: true,
    total: amount,
    units,
    ask,
    taxNote: inst.tax === "dividend10" ? "Distributions can carry 10% withholding, treated as final." : inst.tax === "interest15" ? "Interest is withheld at 15%, treated as final." : inst.tax === "crypto-window" ? "Licensed-exchange gains are exempt through 2029, then 15%." : "See the instrument card.",
    feeNote: inst.ter > 0 ? "Fund expense about " + (inst.ter * 100).toFixed(1) + "% a year, inside the path." : "No separate buy fee in this sim.",
  };
}

export function buyInstrument(state, instrumentId, spend) {
  const quote = quoteBuy(state, instrumentId, spend);
  if (!quote.ok) return quote;
  if (state.cash < quote.total) return { ok: false, reason: "Not enough cash." };
  const inst = instrumentById(instrumentId);
  if (inst.group === "wrapper") {
    const room = inst.id === "thai-esg" ? esgRoom(state) : rmfRoom(state);
    if (quote.total > room + 1) return { ok: false, reason: "The deduction room left this year is about " + room + " baht." };
  }
  state.cash = roundBaht(state.cash - quote.total);
  addUnits(state, inst, quote.units, quote.total);
  if (inst.id === "thai-esg") state.yearContrib.esg += quote.total;
  if (inst.id === "rmf") state.yearContrib.rmf += quote.total;
  log(state, "Bought", inst.name);
  return { ok: true, quote };
}

function addUnits(state, inst, units, cost) {
  let holding = null;
  const list = state.holdings;
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].instrumentId === inst.id && list[i].group !== "property") holding = list[i];
  }
  if (!holding) {
    holding = {
      id: uid(state, "h"),
      instrumentId: inst.id,
      group: inst.group,
      units: 0,
      costBasis: 0,
      buyYear: state.calendarYear,
      lockUntilYear: inst.lockYears ? state.calendarYear + inst.lockYears : 0,
      alive: true,
      label: inst.name,
    };
    list.push(holding);
  }
  holding.units += units;
  holding.costBasis += cost;
}

export function quoteSell(state, holdingId, fraction) {
  const h = findHolding(state, holdingId);
  if (!h) return { ok: false, reason: "Nothing to sell." };
  const inst = instrumentById(h.instrumentId);
  const part = clamp(fraction == null ? 1 : fraction, 0, 1);
  if (part <= 0) return { ok: false, reason: "Choose an amount." };
  if (inst && inst.group === "pension") return { ok: false, reason: "Locked toward retirement." };
  if (inst && inst.hazard) return { ok: false, reason: "There is no market for this note." };
  if (h.group === "property" || h.group === "land" || (inst && inst.valueModel === "business") || h.group === "business") {
    const gross = holdingValue(state, h) * part;
    const years = state.calendarYear - (h.buyYear || state.calendarYear);
    let friction = 0.05;
    if (years < 5) friction += 0.033;
    const proceeds = roundBaht(gross * (1 - friction));
    const basis = roundBaht((h.costBasis || 0) * part);
    const gain = proceeds - basis;
    return {
      ok: true,
      proceeds,
      gain,
      friction,
      taxNote: "Sale friction is about " + Math.round(friction * 1000) / 10 + "%. A gain on land, a room, or a private company joins assessable income. Listed-fund gains do not.",
      part,
    };
  }
  const price = unitPrice(state, h.instrumentId);
  const bid = price * (1 - ((inst && inst.spread) || 0));
  const units = h.units * part;
  const proceedsGross = units * bid;
  const basis = h.units > 0 ? h.costBasis * part : 0;
  const gain = proceedsGross - basis;
  let tax = 0;
  if (inst && inst.gainTax === "crypto-window") tax = withholding("crypto", Math.max(0, gain), state.calendarYear);
  if (inst && inst.gainTax === "taxable") tax = 0;
  let claw = 0;
  if (inst && (inst.id === "thai-esg" || inst.id === "rmf") && state.calendarYear < (h.lockUntilYear || 0)) {
    claw = roundBaht(Math.max(0, basis) * 0.1);
  }
  if (inst && inst.id === "rmf" && state.age < 55) claw = Math.max(claw, roundBaht(Math.max(0, basis) * 0.1));
  const proceeds = roundBaht(proceedsGross - tax - claw);
  return {
    ok: true,
    proceeds,
    gain,
    tax,
    claw,
    part,
    taxNote: inst && inst.gainTax === "exempt" ? "Listed-fund gains are exempt for an individual." : inst && inst.gainTax === "crypto-window" ? "Through 2029 a licensed-exchange gain is exempt. After that, 15%." : "A private-company gain is taxable when the year closes.",
  };
}

export function sellHolding(state, holdingId, fraction) {
  const quote = quoteSell(state, holdingId, fraction);
  if (!quote.ok) return quote;
  const h = findHolding(state, holdingId);
  const inst = instrumentById(h.instrumentId);
  const part = quote.part;
  state.cash = roundBaht(state.cash + quote.proceeds);
  if (quote.gain > 0 && inst && (inst.gainTax === "taxable" || h.group === "property" || h.group === "land" || h.kind === "private")) {
    state._propertyGain = (state._propertyGain || 0) + Math.max(0, quote.gain);
  }
  if (h.group === "property" || h.group === "land" || h.group === "business" || part >= 0.999) {
    h.units = 0;
    h.bookValue = 0;
    h.alive = false;
    h.costBasis = 0;
  } else {
    h.units *= (1 - part);
    h.costBasis *= (1 - part);
  }
  state.holdings = state.holdings.filter((item) => item.alive !== false || item.units > 0.0001);
  log(state, "Sold", (inst && inst.name) || h.label || "A holding");
  return { ok: true, quote };
}

function findHolding(state, id) {
  const list = state.holdings || [];
  for (let i = 0; i < list.length; i += 1) if (list[i].id === id) return list[i];
  return null;
}

export function holdingValue(state, h) {
  if (!h || h.alive === false) return 0;
  const inst = instrumentById(h.instrumentId);
  if (h.instrumentId === "guaranteed-note") return Math.max(0, num(h.units));
  if (h.group === "business" || (inst && inst.valueModel === "business")) return Math.max(0, num(h.bookValue));
  if (h.group === "property" || h.group === "land") {
    const idx = unitPrice(state, h.instrumentId);
    const base = h.indexAtBuy || idx || 1;
    if (!(base > 0)) return 0;
    return Math.max(0, num(h.costBasis) * (idx / base));
  }
  if (!inst) return 0;
  if (inst.valueModel === "cash") return Math.max(0, num(h.units));
  return Math.max(0, num(h.units) * unitPrice(state, inst.id));
}

export function holdingsValue(state) {
  let n = 0;
  const list = state.holdings || [];
  for (let i = 0; i < list.length; i += 1) n += holdingValue(state, list[i]);
  return roundBaht(n);
}

export function reserveCash(state) {
  let n = num(state.cash);
  const list = state.holdings || [];
  for (let i = 0; i < list.length; i += 1) {
    const id = list[i].instrumentId;
    if (id === "savings" || id === "mmf" || id === "tbill" || id === "fixed-deposit") n += holdingValue(state, list[i]);
  }
  return roundBaht(n);
}

export function netWorth(state) {
  let vehicles = 0;
  const fleet = state.vehicles || [];
  for (let i = 0; i < fleet.length; i += 1) vehicles += num(fleet[i].value);
  let debt = 0;
  const debts = state.debts || [];
  for (let i = 0; i < debts.length; i += 1) debt += num(debts[i].principal);
  const nw = num(state.cash) + holdingsValue(state) + vehicles - debt;
  return Number.isFinite(nw) ? roundBaht(nw) : 0;
}

export function balanceSheet(state) {
  const buckets = { cash: num(state.cash), gold: 0, funds: 0, property: 0, business: 0, pension: 0, other: 0 };
  const list = state.holdings || [];
  for (let i = 0; i < list.length; i += 1) {
    const h = list[i];
    const value = holdingValue(state, h);
    const inst = instrumentById(h.instrumentId);
    const group = (inst && inst.group) || h.group;
    if (group === "gold") buckets.gold += value;
    else if (group === "property" || h.group === "land") buckets.property += value;
    else if (group === "business" || h.group === "business") buckets.business += value;
    else if (group === "pension") buckets.pension += value;
    else if (group === "hazard") buckets.other += value;
    else buckets.funds += value;
  }
  const fleet = state.vehicles || [];
  for (let i = 0; i < fleet.length; i += 1) buckets.other += num(fleet[i].value);
  const liabilities = { home: 0, car: 0, card: 0, informal: 0, other: 0 };
  const debts = state.debts || [];
  for (let i = 0; i < debts.length; i += 1) {
    const d = debts[i];
    if (d.kind === "home") liabilities.home += num(d.principal);
    else if (d.kind === "car" || d.kind === "moto") liabilities.car += num(d.principal);
    else if (d.kind === "card") liabilities.card += num(d.principal);
    else if (d.kind === "handshake") liabilities.informal += num(d.principal);
    else if (d.kind === "family") liabilities.family = (liabilities.family || 0) + num(d.principal);
    else liabilities.other += num(d.principal);
  }
  return { assets: buckets, liabilities, netWorth: netWorth(state) };
}

export function assessGate(months, reserve) {
  const list = months || [];
  let streak = 0;
  for (let i = 0; i < list.length; i += 1) {
    if (num(list[i].passive) + 0.5 >= num(list[i].essential)) streak += 1;
    else streak = 0;
  }
  const essential = list.length ? num(list[list.length - 1].essential) : 0;
  const reserveOk = num(reserve) + 0.5 >= essential * 6;
  const open = streak >= 24 && essential > 0 && reserveOk;
  return { streak, reserveOk, essential, need: 24, open };
}

export function gateView(state) {
  const gate = assessGate(state.monthLog || [], reserveCash(state));
  return {
    open: gate.open,
    streak: gate.streak,
    need: 24,
    reserveOk: gate.reserveOk,
    essential: gate.essential,
    reserve: reserveCash(state),
    gateAge: state.gateAge,
    wasOpen: !!state.gateEver,
  };
}

function esgRoom(state) {
  const cap = esgCapForYear(state.calendarYear);
  return Math.max(0, cap - num(state.yearContrib && state.yearContrib.esg));
}

function rmfRoom(state) {
  const assessable = state.lastTax && state.lastTax.assessable ? state.lastTax.assessable : 240000;
  const cap = Math.min(500000, 0.3 * assessable);
  const used = num(state.yearContrib && state.yearContrib.rmf);
  return Math.max(0, Math.min(100000, cap - used));
}

export function openYear(state) {
  if (state.phase !== "planning") return { ok: false, reason: "The year is already open." };
  if (!state.alive) return { ok: false, reason: "This life has closed." };
  assignRest(state);
  state.eventsPending = pickEvents(state).map((event) => ({ eventId: event.id }));
  state.deals = pickDeals(state);
  state.phase = state.eventsPending.length ? "events" : "ready";
  state.quarterIndex = 0;
  state.yearOpen = false;
  return { ok: true, events: state.eventsPending.length, deals: state.deals.length };
}

function assignRest(state) {
  const report = timeReport(state);
  if (!state.healthManual) state.healthPoints = Math.max(0, 10 - report.used);
  const rest = state.healthManual ? state.healthPoints : Math.max(0, 10 - report.used);
  state.overwork = Math.max(0, report.used + rest - 10);
}

function pickEvents(state) {
  const pool = [];
  for (let i = 0; i < EVENTS.length; i += 1) {
    const event = EVENTS[i];
    if (event.once && state.seenEvents.indexOf(event.id) !== -1) continue;
    const weight = eventWeight(state, event);
    if (weight <= 0) continue;
    if (!eventEligible(state, event)) continue;
    pool.push({ event, weight });
  }
  const n = 1 + (rand(state) < 0.55 ? 1 : 0) + (rand(state) < 0.22 ? 1 : 0);
  const chosen = [];
  const bag = pool.slice();
  while (chosen.length < n && bag.length) {
    let total = 0;
    for (let i = 0; i < bag.length; i += 1) total += bag[i].weight;
    let ticket = rand(state) * total;
    let index = 0;
    for (let i = 0; i < bag.length; i += 1) {
      ticket -= bag[i].weight;
      if (ticket <= 0) { index = i; break; }
    }
    const picked = bag[index].event;
    chosen.push(picked);
    bag.splice(index, 1);
    // At most one scam pitch a year.
    if (picked.scam) {
      for (let i = bag.length - 1; i >= 0; i -= 1) if (bag[i].event.scam) bag.splice(i, 1);
    }
  }
  if (!chosen.length) chosen.push(eventById("lottery-habit"));
  return chosen;
}

function eventWeight(state, event) {
  let weight = event.weight || 1;
  if (event.scam) {
    // Scams grow more persuasive when happiness is low, time is stretched, or debt is informal.
    let k = 1;
    if (state.difficulty === "gentle") k = 0.5;
    if (state.difficulty === "storm") k += 1;
    if (state.stats.happiness < 45) k += 1;
    if (state.overwork > 0) k += 0.5;
    if (state.hadInformalDebt) k += 0.5;
    weight *= k;
  }
  if (event.id === "parent-dies" || event.id === "gold-inheritance") weight = Math.max(1, state.age - 36);
  if (state.difficulty === "gentle" && (event.id === "handshake-loan" || event.id === "title-loan")) weight = 0.4;
  return weight;
}

function eventEligible(state, event) {
  const job = state.job && professionById(state.job.id);
  const when = event.when;
  if (when === "always") return true;
  if (when === "parents") return !!(state.parents && state.parents.alive);
  if (when === "parents-older") return !!(state.parents && state.parents.alive && state.age >= 40);
  if (when === "motorcycle") return !!state.hasMotorcycle;
  if (when === "no-motorcycle") return !state.hasMotorcycle;
  if (when === "no-car") return !state.hasCar;
  if (when === "has-car") return !!state.hasCar;
  if (when === "csmbs") return jobBenefit(state) === "csmbs-gpf";
  if (when === "formal") return jobBenefit(state) === "sso" || jobBenefit(state) === "sso-provident" || jobBenefit(state) === "csmbs-gpf";
  if (when === "civil") return jobBenefit(state) === "csmbs-gpf";
  if (when === "factory") return !!(job && (job.id === "factory-400" || job.id === "factory-337"));
  if (when === "nurse-or-public-doctor") return !!(job && (job.id === "public-nurse" || job.id === "public-doctor") && !state.job.privateShift);
  if (when === "ground-floor") return groundFloor(state);
  if (when === "rice-or-rubber") return !!(job && (job.id === "rice-farmer" || job.id === "rubber-smallholder"));
  if (when === "durian") return !!(job && job.id === "durian-orchard");
  if (when === "rubber") return !!(job && job.id === "rubber-smallholder");
  if (when === "exam-ready") return !!examTarget(state);
  if (when === "can-master") return state.education.level === "bachelor" && !state.schooling;
  if (when === "no-partner") return !state.partner;
  if (when === "partner") {
    if (!state.partner) return false;
    if (event.id === "pregnancy") return (state.children || []).length < 4 && state.age < 45;
    return true;
  }
  if (when === "has-child") return (state.children || []).length > 0;
  if (when === "older-child") return (state.children || []).some((child) => child.age >= 16);
  if (when === "has-card") return (state.debts || []).some((d) => d.kind === "card" && d.principal > 1000);
  if (when === "creator") return !!(job && job.id === "creator") || (state.hustles || []).some((h) => h.id === "creator");
  if (when === "food-app") return !!(job && (job.id === "street-food" || job.id === "cafe-owner" || TOURISM[job.id]));
  if (when === "owns-condo") return (state.holdings || []).some((h) => h.alive !== false && (h.instrumentId === "bkk-condo" || h.instrumentId === "cm-condo"));
  if (when === "holds-crypto") return (state.holdings || []).some((h) => h.instrumentId === "crypto-coin" && h.units > 0);
  if (when === "esg-era") return state.calendarYear >= 2027;
  return false;
}

function groundFloor(state) {
  if (state.housing === "family") return true;
  const job = state.job && state.job.id;
  if (job === "street-food" || job === "market-trader" || job === "cafe-owner" || job === "franchisee") return true;
  return (state.holdings || []).some((h) => h.alive !== false && (h.instrumentId === "shophouse" || h.kind === "stall" || h.kind === "cafe"));
}

export function chooseEvent(state, eventId, choiceId) {
  const pending = state.eventsPending[0];
  if (!pending || pending.eventId !== eventId) return { ok: false, reason: "That event is not waiting." };
  const event = eventById(eventId);
  if (!event) return { ok: false, reason: "Missing event." };
  let choice = null;
  for (let i = 0; i < event.choices.length; i += 1) if (event.choices[i].id === choiceId) choice = event.choices[i];
  if (!choice) return { ok: false, reason: "Missing choice." };
  applyChoice(state, event, choice);
  state.eventsPending.shift();
  if (state.seenEvents.indexOf(event.id) === -1) state.seenEvents.push(event.id);
  if (!state.eventsPending.length && state.phase === "events") state.phase = "ready";
  return { ok: true };
}

function applyDefaults(state) {
  while (state.eventsPending.length) {
    const event = eventById(state.eventsPending[0].eventId);
    if (!event) {
      state.eventsPending.shift();
      continue;
    }
    applyChoice(state, event, event.choices[0]);
    state.eventsPending.shift();
    if (state.seenEvents.indexOf(event.id) === -1) state.seenEvents.push(event.id);
  }
  if (state.phase === "events") state.phase = "ready";
}

function applyChoice(state, event, choice) {
  const effects = choice.effects || [];
  for (let i = 0; i < effects.length; i += 1) applyEffect(state, effects[i], event, choice);
  const entry = {
    year: state.calendarYear,
    title: event.title,
    choice: choice.label,
    debrief: null,
  };
  if (choice.effects && choice.effects.some((effect) => effect.op === "debrief") && event.debrief) {
    entry.debrief = event.debrief;
  }
  state.eventLog.unshift(entry);
  if (state.eventLog.length > 60) state.eventLog.pop();
}

function scaleCash(state, amount) {
  let n = amount;
  if (n < 0 && state.difficulty === "gentle") n *= 0.6;
  if (n < 0 && state.difficulty === "storm") n *= 1.2;
  return roundBaht(n);
}

function applyEffect(state, effect, event) {
  const op = effect.op;
  if (op === "cash") {
    const amount = effect.amount != null ? effect.amount : effect.min + rand(state) * (effect.max - effect.min);
    state.cash = roundBaht(state.cash + scaleCash(state, amount));
  } else if (op === "stat") {
    state.stats[effect.stat] = clamp(num(state.stats[effect.stat]) + num(effect.delta), 0, 100);
  } else if (op === "flag") {
    state.flags[effect.key] = effect.value;
  } else if (op === "pledge") {
    state.parents.pledge = effect.amount;
    state.parents.frail = true;
  } else if (op === "mod") {
    state.mods[effect.key] = effect.years || 1;
  } else if (op === "hustle") {
    setHustle(state, effect.id, effect.points);
  } else if (op === "helmet") {
    if (state.helmet) state.stats.health = clamp(state.stats.health + 3, 0, 100);
    else state.stats.health = clamp(state.stats.health - 4, 0, 100);
  } else if (op === "sick") {
    state.sickMonths = 1;
    let bill = 4000;
    const benefit = jobBenefit(state);
    if (benefit === "csmbs-gpf") bill = 0;
    else if (benefit === "sso" || benefit === "sso-provident" || state.policies.health) bill = 800;
    if (state.policies.health) bill = roundBaht(bill * 0.25);
    state.cash = roundBaht(state.cash - bill * inflation(state));
  } else if (op === "raise") {
    if (state.job && state.job.years >= 1) {
      const benefit = jobBenefit(state);
      if (benefit !== "none") state.job.boost = Math.min(1.15, (state.job.boost || 1) * 1.02);
    }
  } else if (op === "private-shift") {
    if (state.job) {
      state.job.privateShift = true;
      state.job.benefitOverride = "sso";
    }
  } else if (op === "exam") {
    sitExam(state, effect.fee || 8000, effect.pass || 0.55);
  } else if (op === "school" && effect.kind === "master") {
    startTraining(state, "master");
  } else if (op === "school" && effect.tier) {
    setSchoolTier(state, effect.tier);
  } else if (op === "course") {
    startTraining(state, "course");
  } else if (op === "partner") {
    setPartner(state, effect.mode === "home" ? "home" : "earn");
  } else if (op === "child") {
    state.children.push({ age: 0, school: effect.school || "public", bornYear: state.calendarYear });
    state.stats.happiness = clamp(state.stats.happiness + 6, 0, 100);
  } else if (op === "abroad") {
    state.abroadPlan = true;
    if (state.hadInformalDebt) state.stats.happiness = clamp(state.stats.happiness - 2, 0, 100);
    else {
      state.stats.happiness = clamp(state.stats.happiness + 3, 0, 100);
      state.stats.reputation = clamp(state.stats.reputation + 4, 0, 100);
    }
  } else if (op === "divorce") {
    state.partner = null;
    state.cash = roundBaht(state.cash * 0.5);
    const list = state.holdings || [];
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].group === "property" || list[i].group === "land") continue;
      list[i].units *= 0.5;
      list[i].costBasis *= 0.5;
      if (list[i].bookValue) list[i].bookValue = roundBaht(list[i].bookValue * 0.5);
    }
    state.stats.bonds = 22;
    state.stats.happiness = clamp(state.stats.happiness - 10, 0, 100);
    if (state.housing === "owned") state.housing = "rent";
  } else if (op === "inherit") {
    inherit(state);
  } else if (op === "gold") {
    grantGold(state, effect);
  } else if (op === "gold-sell") {
    const bid = unitPrice(state, "gold-ornament") * (1 - 0.08);
    state.cash = roundBaht(state.cash + bid * 2);
    log(state, "Gold sold", "The buy-back was under the display price.");
  } else if (op === "gold-on-card") {
    const ask = unitPrice(state, "gold-bar") * 1.015;
    const total = roundBaht(ask);
    addUnits(state, instrumentById("gold-bar"), 1, total);
    addCard(state, total);
  } else if (op === "lottery") {
    const tickets = Math.min(20, effect.tickets || 1);
    state.cash = roundBaht(state.cash - 80 * tickets);
    if (rand(state) < 0.015) state.cash += 2000;
    state.stats.happiness = clamp(state.stats.happiness + (state.stats.happiness < 40 ? 1 : -1), 0, 100);
  } else if (op === "debt-policy") {
    setDebtPolicy(state, effect.value);
  } else if (op === "convert-card") {
    convertCard(state);
  } else if (op === "title-loan") {
    takeTitleLoan(state);
  } else if (op === "handshake") {
    takeHandshake(state, effect.amount || 20000);
  } else if (op === "buy-car") {
    buyVehicle(state, "car", effect.price, true);
    const carDebt = state.debts[state.debts.length - 1];
    if (carDebt && carDebt.kind === "car" && effect.flat) {
      const q = quoteFlat(effect.price, effect.flat, effect.years || 5);
      carDebt.payment = q.payment;
      carDebt.flatMonthlyInterest = q.flatMonthlyInterest;
      carDebt.annualEffective = q.effective;
      carDebt.flatAnnual = effect.flat;
      carDebt.monthsLeft = q.months;
      carDebt.principal = effect.price;
    }
  } else if (op === "buy-moto") {
    buyVehicle(state, "moto", effect.price, !!effect.finance);
  } else if (op === "brand-deal") {
    state.cash = roundBaht(state.cash + (15000 + rand(state) * 135000) * inflation(state));
    state.stats.reputation = clamp(state.stats.reputation + 4, 0, 100);
  } else if (op === "rent-cut") {
    state.rentCut = true;
  } else if (op === "comfort-lock") {
    state.comfortLock = true;
  } else if (op === "rail") {
    state.prices["bkk-condo"] = unitPrice(state, "bkk-condo") * (1.1 + rand(state) * 0.1);
  } else if (op === "crypto-drop") {
    state.mods.cryptoWinter = 1;
  } else if (op === "crypto-sell") {
    state.flags.sellCryptoAfterTick = true;
  } else if (op === "debrief") {
    // The event's own feed entry carries the debrief (see applyChoice); no second copy at year end.
  } else if (op === "scam") {
    const loss = Math.min(num(state.cash), num(effect.amount));
    // One small "payout" arrives, then the account freezes.
    const fraction = 0.75 + rand(state) * 0.25;
    state.cash = roundBaht(state.cash - loss * fraction);
    state.scamCount += 1;
    state.stats.happiness = clamp(state.stats.happiness - 6, 0, 100);
  } else if (op === "wedding-loan") {
    const q = quoteAmortizing(1500000, 0.08, 6);
    state.debts.push(makeAmortizing(state, "personal", 1500000, 0.08, 6, q.payment));
    state.stats.happiness = clamp(state.stats.happiness + 6, 0, 100);
  }
  if (state.cash < 0) {
    addCard(state, -state.cash);
    state.cash = 0;
  }
}

function inherit(state) {
  state.parents.alive = false;
  state.parents.pledge = 0;
  state.parents.frail = false;
  const roll = rand(state) - (state.flags.supportedParents ? 0.08 : 0);
  if (roll < 0.4) {
    grantGold(state, { weight: 2, kind: "gold-ornament" });
    log(state, "Inheritance", "Gold jewellery");
  } else if (roll < 0.7) {
    state.cash += roundBaht((80000 + rand(state) * 120000));
    log(state, "Inheritance", "Cash");
  } else if (roll < 0.85) {
    acceptProperty(state, dealById("market-shophouse"), false);
    log(state, "Inheritance", "A shophouse share, booked at the card's price");
  } else {
    state.debts.push(makeAmortizing(state, "personal", 150000, 0.10, 5));
    log(state, "Inheritance", "A debt came with the name");
  }
  state.stats.happiness = clamp(state.stats.happiness - 6, 0, 100);
}

function grantGold(state, effect) {
  const inst = instrumentById(effect.kind || "gold-bar");
  const weight = effect.weight || 1;
  const ask = unitPrice(state, inst.id) * (1 + inst.spread);
  const total = roundBaht(ask * weight);
  if (effect.cashOnly) {
    if (state.cash < total) return;
    state.cash -= total;
  }
  addUnits(state, inst, weight, total);
}

function convertCard(state) {
  let principal = 0;
  state.debts = state.debts.filter((d) => {
    if (d.kind === "card") {
      principal += d.principal;
      return false;
    }
    return true;
  });
  if (principal > 1000) state.debts.push(makeAmortizing(state, "personal", principal, 0.12, 5));
}

function cardLimit(state) {
  const last = state.yearLog && state.yearLog.length ? state.yearLog[state.yearLog.length - 1] : null;
  const monthly = last ? Math.max(0, num(last.playerEarned) + num(last.partner)) / 12 : 15000;
  return roundBaht(Math.max(50000 * inflation(state), monthly * 3));
}

function addCard(state, amount) {
  let principal = roundBaht(amount);
  if (principal <= 0) return;
  let card = null;
  for (let i = 0; i < state.debts.length; i += 1) if (state.debts[i].kind === "card") card = state.debts[i];
  if (!card) {
    card = {
      id: uid(state, "d"),
      kind: "card",
      method: "revolving",
      principal: 0,
      annualEffective: 0.16,
      openedYear: state.calendarYear,
    };
    state.debts.push(card);
  }
  // A card has a limit. Past it, the family covers the gap and the player moves home.
  const room = Math.max(0, cardLimit(state) - card.principal);
  const onCard = Math.min(principal, room);
  card.principal = roundBaht(card.principal + onCard);
  principal -= onCard;
  if (principal > 0) familyCover(state, principal);
}

function familyCover(state, amount) {
  let loan = null;
  for (let i = 0; i < state.debts.length; i += 1) if (state.debts[i].kind === "family") loan = state.debts[i];
  if (!loan) {
    loan = {
      id: uid(state, "d"),
      kind: "family",
      method: "family",
      principal: 0,
      annualEffective: 0,
      openedYear: state.calendarYear,
    };
    state.debts.push(loan);
    state.stats.bonds = clamp(state.stats.bonds - 8, 0, 100);
    state.stats.happiness = clamp(state.stats.happiness - 8, 0, 100);
    const moved = state.housing === "rent";
    if (moved) state.housing = "family";
    state.eventLog.unshift({
      year: state.calendarYear,
      title: "The card is maxed out",
      choice: moved ? "Moved back in with family" : "Family covered the bills",
      debrief: [
        "Spending ran ahead of income until the credit card hit its limit.",
        "Family is covering the gap as an interest-free loan. It still has to be paid back, and it strains the bonds.",
        "A paying job, or a side job beside a slow start, is what stops the slide.",
      ],
    });
  }
  loan.principal = roundBaht(loan.principal + amount);
}

export function openDeals(state) {
  return state.deals || [];
}

function pickDeals(state) {
  const n = state.difficulty === "gentle" ? 1 : (rand(state) < 0.75 ? 2 : 1);
  const bag = DEALS.filter((deal) => dealOfferOk(state, deal));
  const chosen = [];
  while (chosen.length < n && bag.length) {
    const index = Math.floor(rand(state) * bag.length);
    const deal = bag.splice(index, 1)[0];
    const price = offerPrice(state, deal);
    if (!(price > 0)) continue;
    chosen.push({
      uid: uid(state, "deal"),
      dealId: deal.id,
      name: deal.name,
      blurb: deal.blurb,
      size: deal.size,
      risk: deal.risk,
      price,
      fees: deal.fees,
      taxNote: deal.taxNote,
      hazard: !!deal.hazard,
      hint: deal.hint || "",
    });
  }
  return chosen;
}

function dealOfferOk(state, deal) {
  if (deal.kind === "cafe" && (state.holdings || []).some((h) => h.kind === "cafe" && h.alive !== false)) return false;
  if (deal.kind === "franchise" && (state.holdings || []).some((h) => h.kind === "franchise" && h.alive !== false)) return false;
  if (deal.kind === "scam" && (state.holdings || []).some((h) => h.kind === "scam")) return false;
  if (deal.hazard && state.difficulty === "gentle" && state.stats.happiness > 60) return rand(state) < 0.25;
  return true;
}

function offerPrice(state, deal) {
  if (deal.priceKind === "gold-ask") return roundBaht(unitPrice(state, "gold-bar") * 1.015 * 2);
  if (deal.priceKind === "esg-room") return Math.min(100000, esgRoom(state));
  if (deal.priceKind === "rmf-room") return Math.min(100000, rmfRoom(state));
  return deal.price;
}

export function acceptDeal(state, dealUid, finance) {
  const offered = (state.deals || []).filter((d) => d.uid === dealUid)[0];
  if (!offered) return { ok: false, reason: "That deal has expired." };
  const template = dealById(offered.dealId);
  if (!template) return { ok: false, reason: "Missing deal." };
  if (template.hazard) return acceptScam(state, offered);
  if (template.kind === "property") return acceptProperty(state, template, !!finance, offered.price);
  if (template.kind === "land") return acceptLand(state, template, offered.price);
  if (template.kind === "gold") return buyInstrument(state, "gold-bar", 2);
  if (template.kind === "fund" || template.kind === "wrapper") {
    return buyInstrument(state, template.instrumentId, offered.price);
  }
  if (template.kind === "cafe") return buyVenture(state, offered.price, () => addCafe(state, offered.price));
  if (template.kind === "franchise") return buyVenture(state, offered.price, () => addFranchise(state, offered.price));
  if (template.kind === "hire-car") return buyVenture(state, offered.price, () => addHireCar(state, offered.price));
  if (template.kind === "stall") return buyVenture(state, offered.price, () => addStall(state, offered.price));
  if (template.kind === "inventory") return buyVenture(state, offered.price, () => addInventory(state, offered.price));
  if (template.kind === "private-shares") return buyVenture(state, offered.price, () => addPrivate(state, offered.price));
  return { ok: false, reason: "This card cannot be taken." };
}

function buyVenture(state, price, build) {
  if (state.cash < price) return { ok: false, reason: "Not enough cash." };
  state.cash = roundBaht(state.cash - price);
  build();
  return { ok: true };
}

function acceptScam(state, offered) {
  if (state.cash < offered.price) return { ok: false, reason: "Not enough cash." };
  state.cash -= offered.price;
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: "guaranteed-note",
    group: "hazard",
    kind: "scam",
    units: offered.price,
    costBasis: offered.price,
    monthlyRate: 0.03,
    lifeMonths: 2,
    alive: true,
    label: "Community note",
    buyYear: state.calendarYear,
  });
  log(state, "A gold-trimmed card", "The debrief arrives when the payments stop.");
  return { ok: true };
}

function acceptProperty(state, template, finance, priceOverride) {
  const price = priceOverride || template.price;
  const fee = roundBaht(price * 0.02);
  const down = finance ? roundBaht(price * 0.3) + fee : price + fee;
  if (state.cash < down) return { ok: false, reason: "Cash needed: " + down + " baht, including transfer." };
  state.cash = roundBaht(state.cash - down);
  if (finance) {
    const principal = price - roundBaht(price * 0.3);
    state.debts.push(makeAmortizing(state, "home", principal, 0.055, 20));
  }
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: template.instrumentId,
    group: template.kind === "land" ? "land" : "property",
    units: 1,
    costBasis: price,
    indexAtBuy: unitPrice(state, template.instrumentId),
    rentMonthly: template.rent || 0,
    monthlyCost: template.cost || 0,
    vacancy: template.vacancy || 0,
    agent: true,
    buyYear: state.calendarYear,
    alive: true,
    label: template.name,
  });
  if ((template.rent || 0) > 0 && state.housing === "rent") {
    /* Owning a let room does not automatically move you in. */
  }
  log(state, "Bought", template.name);
  return { ok: true, fee, financed: !!finance };
}

function acceptLand(state, template, price) {
  return acceptProperty(state, template, false, price);
}

function addCafe(state, price) {
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: "cafe-equity",
    group: "business",
    kind: "cafe",
    units: 1,
    costBasis: price,
    bookValue: price,
    monthly: -8000,
    manager: false,
    rolled: false,
    yearsHeld: 0,
    buyYear: state.calendarYear,
    alive: true,
    label: "Cafe",
  });
}

function addFranchise(state, price) {
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: "franchise-unit",
    group: "business",
    kind: "franchise",
    units: 1,
    costBasis: price,
    bookValue: price,
    quality: rand(state),
    manager: false,
    buyYear: state.calendarYear,
    alive: true,
    label: "Franchise",
  });
}

function addHireCar(state, price) {
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: "let-house",
    group: "business",
    kind: "hire-car",
    units: 1,
    costBasis: price,
    bookValue: price,
    driver: true,
    buyYear: state.calendarYear,
    alive: true,
    label: "Hire car",
  });
}

function addStall(state, price) {
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: "cafe-equity",
    group: "business",
    kind: "stall",
    units: 1,
    costBasis: price,
    bookValue: price,
    cook: false,
    buyYear: state.calendarYear,
    alive: true,
    label: "Stall",
  });
}

function addInventory(state, price) {
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: "cafe-equity",
    group: "business",
    kind: "inventory",
    units: 1,
    costBasis: price,
    bookValue: roundBaht(price * 0.5),
    monthly: roundBaht(4000 + rand(state) * 8000),
    lifeLeft: 1,
    buyYear: state.calendarYear,
    alive: true,
    label: "Shop stock",
  });
}

function addPrivate(state, price) {
  state.holdings.push({
    id: uid(state, "h"),
    instrumentId: "friend-shares",
    group: "business",
    kind: "private",
    units: 1,
    costBasis: price,
    bookValue: price,
    buyYear: state.calendarYear,
    alive: true,
    label: "Private shares",
  });
}

export function declineDeal(state, dealUid) {
  state.deals = (state.deals || []).filter((d) => d.uid !== dealUid);
  return { ok: true };
}

export function setVenture(state, holdingId, patch) {
  const h = findHolding(state, holdingId);
  if (!h) return { ok: false };
  if (patch.manager != null) h.manager = !!patch.manager;
  if (patch.cook != null) h.cook = !!patch.cook;
  if (patch.driver != null) h.driver = !!patch.driver;
  if (patch.agent != null) h.agent = !!patch.agent;
  return { ok: true };
}

export function resolveQuarter(state) {
  if (!state.alive || state.phase === "ended" || state.phase === "summary") {
    return { ok: false, reason: "Nothing left to post this year." };
  }
  if (state.phase === "planning") openYear(state);
  applyDefaults(state);
  if (!state.yearOpen) beginYear(state);
  postMonths(state, 3);
  state.quarterIndex += 1;
  if (state.quarterIndex >= 4) closeYear(state);
  else state.phase = "quarter";
  return { ok: true, phase: state.phase };
}

export function resolveYear(state) {
  if (!state.alive || state.phase === "ended" || state.phase === "summary") return state;
  if (state.phase === "planning") openYear(state);
  applyDefaults(state);
  let guard = 0;
  while (state.phase !== "summary" && state.phase !== "ended" && guard < 4) {
    resolveQuarter(state);
    guard += 1;
  }
  return state;
}

function beginYear(state) {
  state.yearPlan = planPreview(state);
  state.yearSwept = { savings: 0, invest: 0 };
  state.markStart = holdingsValue(state);
  state.yearDist = 0;
  state.yearContribToHoldings = 0;
  state.yearSavingsInterest = 0;
  state._propertyGain = state._propertyGain || 0;
  tickMarkets(state);
  if (state.flags.sellCryptoAfterTick) {
    const list = state.holdings.filter((h) => h.instrumentId === "crypto-coin" && h.units > 0);
    for (let i = 0; i < list.length; i += 1) sellHolding(state, list[i].id, 1);
    state.flags.sellCryptoAfterTick = false;
  }
  state.y = {
    salary: 0,
    business: 0,
    partner: 0,
    sso: 0,
    gpfEmployee: 0,
    providentEmployee: 0,
    earned: 0,
    passive: 0,
    taxablePassive: 0,
    living: 0,
    lifestyle: 0,
    base: 0,
    debtInterest: 0,
    debtPrincipal: 0,
    debtService: 0,
    mortgageInterest: 0,
    hazard: 0,
  };
  state.yearOpen = true;
  if (state.difficulty === "storm" && state.regime === "crash") {
    state.mods.stormVacancy = 1;
    if (rand(state) < 0.2 && state.job && jobBenefit(state) !== "none") state.mods.unpaid = 1;
  }
}

function postMonths(state, count) {
  const start = state.quarterIndex * 3;
  for (let i = 0; i < count; i += 1) postOne(state, start + i);
}

function postOne(state, monthIndex) {
  const earned = monthEarned(state, monthIndex);
  const fromHoldings = monthHoldings(state);
  if (state.sickMonths > 0) state.sickMonths -= 1;
  let unpaid = false;
  if (state.mods.unpaid > 0 && monthIndex === 0) {
    unpaid = true;
    earned.salary = 0;
    earned.business = Math.min(0, earned.business);
    state.mods.unpaid -= 1;
  }
  const benefit = jobBenefit(state);
  let sso = 0;
  if (earned.paysSso && earned.salary > 0 && !unpaid) {
    sso = ssoMonthlyContribution(earned.salary);
    state.ssoWages.push(Math.min(earned.salary, 17500));
  }
  let gpfEmp = 0;
  let gpfMatch = 0;
  let provEmp = 0;
  let provMatch = 0;
  if (earned.gpf && earned.salary > 0 && !unpaid) {
    gpfEmp = roundBaht(earned.salary * GPF_EMPLOYEE_RATE);
    gpfMatch = roundBaht(earned.salary * GPF_MATCH_RATE);
    state.civilWages.push(earned.salary);
    addProvident(state, gpfEmp + gpfMatch);
    state.yearContribToHoldings += gpfEmp;
  }
  if (earned.provident && earned.salary > 0 && !unpaid) {
    provEmp = roundBaht(earned.salary * GPF_EMPLOYEE_RATE);
    provMatch = roundBaht(earned.salary * GPF_MATCH_RATE);
    addProvident(state, provEmp + provMatch);
    state.yearContribToHoldings += provEmp;
  }
  state._incomeHint = earned.salary + Math.max(0, earned.business) + earned.partner + Math.max(0, fromHoldings.passive);
  let debtDue = 0;
  let badDebt = false;
  for (let i = 0; i < state.debts.length; i += 1) {
    debtDue += debtBill(state.debts[i]).due;
    if (state.debts[i].kind === "card" || state.debts[i].kind === "handshake" || state.debts[i].kind === "family") badDebt = true;
  }
  state._debtDue = debtDue;
  state._badDebt = badDebt;
  const costs = baseNeeds(state);
  const lifestyle = lifestyleOf(state, costs.base);
  const inflow = earned.salary + earned.business + earned.partner + fromHoldings.wallet - sso - gpfEmp - provEmp;
  state.cash = roundBaht(state.cash + inflow - costs.base - lifestyle);
  if (state.cash < 0) {
    addCard(state, -state.cash);
    state.cash = 0;
  }
  const debt = payDebts(state, costs.base);
  const essential = costs.base + debt.minimum;
  const passive = fromHoldings.passive;
  state.monthLog.push({
    year: state.calendarYear,
    month: monthIndex,
    earned: roundBaht(earned.salary + earned.business + earned.partner),
    passive: roundBaht(passive),
    sso,
    essential: roundBaht(essential),
    lifestyle,
    living: roundBaht(costs.base + lifestyle),
    debtService: debt.paid,
    debtInterest: debt.interest,
    debtPrincipal: debt.principal,
    cash: state.cash,
    reserve: reserveCash(state),
  });
  const y = state.y;
  y.salary += earned.salary;
  y.business += earned.business + fromHoldings.business;
  y.partner += earned.partner;
  y.sso += sso;
  y.gpfEmployee += gpfEmp;
  y.providentEmployee += provEmp;
  y.earned += earned.salary + earned.business + earned.partner + fromHoldings.business;
  y.passive += passive;
  y.taxablePassive += fromHoldings.taxablePassive;
  y.living += costs.base + lifestyle;
  y.lifestyle += lifestyle;
  y.base += costs.base;
  y.debtInterest += debt.interest;
  y.debtPrincipal += debt.principal;
  y.debtService += debt.paid;
  y.mortgageInterest += debt.mortgageInterest;
  y.hazard += fromHoldings.hazard;
  const gate = assessGate(state.monthLog, reserveCash(state));
  if (gate.open && state.gateAge == null) {
    state.gateAge = state.age;
    state.gateEver = true;
  }
}

function lifestyleOf(state, base) {
  return lifestyleSpend(state, base);
}

function monthHoldings(state) {
  const out = { passive: 0, taxablePassive: 0, business: 0, wallet: 0, hazard: 0 };
  const inf = inflation(state);
  const list = state.holdings || [];
  for (let i = 0; i < list.length; i += 1) {
    const h = list[i];
    if (h.alive === false) continue;
    const inst = instrumentById(h.instrumentId);
    if (!inst) continue;
    if (inst.hazard || h.kind === "scam") {
      if (h.lifeMonths > 0 && h.units > 0) {
        const pay = roundBaht(h.units * (h.monthlyRate || 0.03));
        out.hazard += pay;
        out.wallet += pay;
        h.lifeMonths -= 1;
        if (h.lifeMonths <= 0) {
          h.units = 0;
          h.wiped = true;
          h.alive = false;
          state.pendingDebrief = SCAM_DEBRIEF;
          log(state, "The note stopped", "Payments ended.");
          state.eventLog[0].debrief = SCAM_DEBRIEF;
        }
      }
      continue;
    }
    if (inst.group === "deposit" && inst.valueModel === "cash") {
      const gross = num(h.units) * inst.yieldAnnual / 12;
      let tax = withholding(inst.tax === "dividend10" ? "dividend" : "interest", gross, state.calendarYear);
      if (inst.id === "savings") {
        // Savings-account interest up to 20,000 baht a year is tax-free.
        state.yearSavingsInterest = num(state.yearSavingsInterest) + Math.max(0, gross);
        if (state.yearSavingsInterest <= 20000) tax = 0;
      }
      const net = roundBaht(Math.max(0, gross) - tax);
      out.passive += net;
      out.wallet += net;
      state.yearDist = num(state.yearDist) + net;
      continue;
    }
    if (inst.group === "pension") continue;
    if (h.group === "property" || h.group === "land") {
      if (!(h.rentMonthly > 0)) continue;
      let vacancy = num(h.vacancy);
      if (state.mods.condoFreeze && (h.instrumentId === "bkk-condo" || h.instrumentId === "cm-condo")) vacancy += 0.1;
      if (state.mods.stormVacancy) vacancy *= 1.6;
      vacancy = clamp(vacancy, 0, 0.85);
      const vacant = rand(state) < vacancy;
      const rent = vacant ? 0 : h.rentMonthly * inf;
      const cost = num(h.monthlyCost) * inf;
      const selfManage = state.job && state.job.id === "landlord";
      const agent = !selfManage && h.agent ? rent * 0.1 : 0;
      let net = roundBaht(rent - cost - agent);
      if (state.rentCut && (h.instrumentId === "bkk-condo" || h.instrumentId === "cm-condo")) net = roundBaht(net * 0.9);
      if (selfManage) out.business += net;
      else {
        out.passive += net;
        out.taxablePassive += net;
      }
      out.wallet += net;
      if (net > 0) state.yearDist = num(state.yearDist) + net;
      continue;
    }
    if (h.group === "business") {
      const net = roundBaht(businessMonthly(state, h, inf));
      if (h.manager || (h.kind === "stall" && h.cook) || (h.kind === "hire-car" && h.driver)) {
        out.passive += net;
        out.taxablePassive += net;
      } else out.business += net;
      out.wallet += net;
      if (net > 0 && (h.manager || (h.kind === "hire-car" && h.driver) || (h.kind === "stall" && h.cook))) {
        state.yearDist = num(state.yearDist) + net;
      }
      continue;
    }
    if (inst.yieldAnnual > 0 && inst.valueModel === "price") {
      const gross = num(h.units) * unitPrice(state, inst.id) * inst.yieldAnnual / 12;
      const kind = inst.tax === "dividend10" ? "dividend" : "interest";
      const tax = withholding(kind, gross, state.calendarYear);
      const net = roundBaht(Math.max(0, gross) - tax);
      out.passive += net;
      out.wallet += net;
      state.yearDist = num(state.yearDist) + net;
    }
  }
  return out;
}

function businessMonthly(state, h, inf) {
  if (h.kind === "cafe") {
    if (!h.rolled) return -8000 * inf;
    const base = num(h.monthly) * inf;
    return h.manager ? base * 0.55 : base;
  }
  if (h.kind === "franchise") {
    const quality = h.quality == null ? 0.5 : h.quality;
    const base = (8000 + quality * 42000) * inf;
    return h.manager ? base * 0.7 : base;
  }
  if (h.kind === "stall") {
    const gross = 20000 * inf;
    if (h.cook) return gross - 12000 * inf;
    return gross;
  }
  if (h.kind === "hire-car") {
    if (h.driver) return (18000 - 15000 - 4000) * inf;
    return (18000 - 4000) * inf;
  }
  if (h.kind === "inventory") return num(h.monthly) * inf;
  return 0;
}

function addProvident(state, amount) {
  if (!(amount > 0)) return;
  let holding = null;
  for (let i = 0; i < state.holdings.length; i += 1) {
    if (state.holdings[i].instrumentId === "provident") holding = state.holdings[i];
  }
  if (!holding) {
    holding = {
      id: uid(state, "h"),
      instrumentId: "provident",
      group: "pension",
      units: 0,
      costBasis: 0,
      alive: true,
      label: "Provident / กบข",
      buyYear: state.calendarYear,
    };
    state.holdings.push(holding);
  }
  holding.units = roundBaht(holding.units + amount);
  holding.costBasis += amount;
}

function debtBill(d) {
  if (!d || d.principal <= 1) return { interest: 0, principal: 0, due: 0 };
  if (d.method === "revolving") {
    const r = Math.pow(1.16, 1 / 12) - 1;
    const interest = d.principal * r;
    const minPrin = Math.min(d.principal, Math.max(200, d.principal * 0.03));
    return { interest, principal: minPrin, due: interest + minPrin };
  }
  if (d.method === "family") return { interest: 0, principal: 0, due: 0 };
  if (d.method === "handshake") {
    const interest = d.principal * (d.monthlyRate || 0.1);
    return { interest, principal: 0, due: interest };
  }
  if (d.method === "flat") {
    const interest = Math.min(d.flatMonthlyInterest || 0, d.principal);
    const principal = Math.min(d.principal, Math.max(0, (d.payment || 0) - interest));
    return { interest, principal, due: Math.min(d.payment || 0, interest + principal) };
  }
  const r = Math.pow(1 + num(d.annualEffective), 1 / 12) - 1;
  const interest = d.principal * r;
  const principal = Math.min(d.principal, Math.max(0, (d.payment || 0) - interest));
  return { interest, principal, due: interest + principal };
}

function payDebts(state, baseNeedsMonthly) {
  let interest = 0;
  let principal = 0;
  let paid = 0;
  let minimum = 0;
  let mortgageInterest = 0;
  const debts = state.debts || [];
  for (let i = 0; i < debts.length; i += 1) {
    const bill = debtBill(debts[i]);
    minimum += bill.due;
    let pay = bill.due;
    if (state.cash < pay) pay = Math.max(0, state.cash);
    state.cash = roundBaht(state.cash - pay);
    const toInterest = Math.min(pay, bill.interest);
    let toPrincipal = Math.min(debts[i].principal, Math.max(0, pay - bill.interest));
    if (pay + 0.5 < bill.interest) {
      const unpaid = bill.interest - pay;
      if (debts[i].kind === "card") {
        // Unpaid card interest still respects the limit; past it the family absorbs the gap.
        const room = Math.max(0, cardLimit(state) - debts[i].principal);
        debts[i].principal = roundBaht(debts[i].principal + Math.min(unpaid, room));
        if (unpaid > room) familyCover(state, unpaid - room);
      } else {
        debts[i].principal = roundBaht(debts[i].principal + unpaid);
      }
      toPrincipal = 0;
    } else {
      debts[i].principal = roundBaht(debts[i].principal - toPrincipal);
    }
    interest += toInterest;
    principal += toPrincipal;
    paid += pay;
    if (debts[i].kind === "home") mortgageInterest += toInterest;
    if (debts[i].monthsLeft) debts[i].monthsLeft -= 1;
  }
  if (state.debtPolicy !== "minimum") {
    const floor = baseNeedsMonthly * 6;
    const ordered = debts.slice().sort((a, b) => num(b.annualEffective) - num(a.annualEffective));
    for (let i = 0; i < ordered.length; i += 1) {
      if (state.cash <= floor) break;
      const extra = Math.min(ordered[i].principal, state.cash - floor);
      if (extra <= 0) continue;
      ordered[i].principal = roundBaht(ordered[i].principal - extra);
      state.cash = roundBaht(state.cash - extra);
      principal += extra;
      paid += extra;
    }
  }
  state.debts = debts.filter((d) => d.principal > 1);
  return {
    interest: roundBaht(interest),
    principal: roundBaht(principal),
    paid: roundBaht(paid),
    minimum: roundBaht(minimum),
    mortgageInterest: roundBaht(mortgageInterest),
  };
}

function closeYear(state) {
  const y = state.y || {};
  const tax = computePit({
    salary: y.salary,
    business: Math.max(0, y.business),
    // Interest and dividends were withheld at source as final tax; only rent
    // and managed-business profit join the return.
    rent: Math.max(0, num(y.taxablePassive)),
    propertyGain: Math.max(0, state._propertyGain || 0),
    ssoPaid: y.sso,
    spouseNoIncome: !!(state.partner && !state.partner.earning),
    children: state.children || [],
    mortgageInterest: y.mortgageInterest,
    rmf: state.yearContrib.rmf,
    providentEmployee: y.providentEmployee,
    gpfEmployee: y.gpfEmployee,
    annuity: state.yearContrib.annuity,
    thaiEsg: state.yearContrib.esg,
    calendarYear: state.calendarYear,
  });
  state.lastTax = tax;
  state.cash = roundBaht(state.cash - tax.tax);
  if (state.cash < 0) {
    addCard(state, -state.cash);
    state.cash = 0;
  }
  const essentialNow = (state.monthLog.length && state.monthLog[state.monthLog.length - 1].essential) || baseNeeds(state).base;
  sweepSavings(state, essentialNow * 6);
  const endValue = holdingsValue(state);
  const profit = endValue - num(state.markStart) - num(state.yearContribToHoldings) + num(state.yearDist);
  if (Number.isFinite(profit) && profit > num(state.bestAssetYear)) state.bestAssetYear = profit;
  const contribution = num(y.earned) + num(y.passive) + num(y.hazard) - tax.tax - num(y.sso) - num(y.living) - num(y.debtInterest);
  const depositRate = 0.008 * (1 - 0.15);
  state.shadowDeposit = Math.max(0, num(state.shadowDeposit) * (1 + depositRate) + contribution);
  if (!Number.isFinite(state.shadowDeposit)) state.shadowDeposit = 0;
  const yearMonths = (state.monthLog || []).filter((m) => m.year === state.calendarYear);
  const reserved = yearMonths.length === 12 && yearMonths.every((m) => num(m.reserve) + 0.5 >= num(m.essential) * 6);
  if (reserved) state.reserveStreak += 1;
  else state.reserveStreak = 0;
  state.reserveBest = Math.max(state.reserveBest || 0, state.reserveStreak);
  drift(state);
  graduate(state);
  ageHousehold(state);
  const statement = {
    year: state.calendarYear,
    age: state.age,
    earned: roundBaht(y.earned),
    playerEarned: roundBaht(num(y.salary) + num(y.business)),
    partner: roundBaht(y.partner),
    passive: roundBaht(y.passive),
    hazard: roundBaht(y.hazard),
    tax: tax.tax,
    sso: roundBaht(y.sso),
    living: roundBaht(y.living),
    debtService: roundBaht(y.debtService),
    debtInterest: roundBaht(y.debtInterest),
    debtPrincipal: roundBaht(y.debtPrincipal),
    cashLeft: state.cash,
    netWorth: netWorth(state),
    essentials: roundBaht(essentialsPosted(state)),
    comfort: roundBaht(comfortPosted(state)),
    saved: roundBaht(state.yearSwept && state.yearSwept.savings),
    invested: roundBaht(state.yearSwept && state.yearSwept.invest),
    plan: state.yearPlan || null,
    formulas: tax.formulas,
    taxDetail: tax,
  };
  statement.cashFlow = roundBaht(statement.earned + statement.passive + statement.hazard - statement.tax - statement.sso - statement.living - statement.debtService);
  state.lastStatement = statement;
  state.yearLog.push(statement);
  if (state.pendingDebrief) {
    state.eventLog.unshift({
      year: state.calendarYear,
      title: "What the pitch was",
      choice: "Debrief",
      debrief: state.pendingDebrief,
    });
    state.pendingDebrief = null;
  }
  state.calendarYear += 1;
  state.age += 1;
  state.quarterIndex = 0;
  state.yearOpen = false;
  state.yearContrib = { rmf: 0, esg: 0, annuity: 0 };
  state._propertyGain = 0;
  state.comfortLock = false;
  state.deals = [];
  state.eventsPending = [];
  state.studyPoints = 0;
  decayMods(state);
  ageInventory(state);
  depreciate(state);
  if (state.stats.health <= 0) {
    // A worn-out body usually means a hospital stay, not a funeral. Death from
    // exhaustion is only a real risk later in life.
    const deathOdds = state.age >= 70 ? 0.6 : state.age >= 55 ? 0.3 : 0;
    if (rand(state) < deathOdds) {
      state.alive = false;
      state.endReason = "health";
      state.phase = "ended";
      if (state.policies.life) state.cash += 500000;
      return;
    }
    collapse(state);
  }
  state.phase = "summary";
}

function collapse(state) {
  const inf = inflation(state);
  const benefit = jobBenefit(state);
  let bill = 60000 * inf;
  if (benefit === "csmbs-gpf" || benefit === "sso" || benefit === "sso-provident") bill = 8000 * inf;
  if (state.policies && state.policies.health) bill *= 0.3;
  state.cash = roundBaht(state.cash - bill);
  if (state.cash < 0) {
    addCard(state, -state.cash);
    state.cash = 0;
  }
  state.stats.health = 35;
  state.stats.happiness = clamp(state.stats.happiness - 10, 0, 100);
  state.mods.unpaid = benefit === "none" ? 3 : 1;
  state.collapses = (state.collapses || 0) + 1;
  state.eventLog.unshift({
    year: state.calendarYear - 1,
    title: "Collapsed from exhaustion",
    choice: "Hospital, then months of rest",
    debrief: [
      "Health reached zero because the year's points ran past ten for too long.",
      "Rest points are not wasted time. They are what keeps the earning years going.",
      "The hospital bill was about " + roundBaht(bill).toLocaleString("en-US") + " baht. Formal cover (Social Security or CSMBS) and a health policy make it smaller.",
    ],
  });
}

function essentialsPosted(state) {
  let n = 0;
  const log = state.monthLog || [];
  for (let i = 0; i < log.length; i += 1) {
    if (log[i].year === state.calendarYear) n += num(log[i].essential);
  }
  return n;
}

function comfortPosted(state) {
  let n = 0;
  const log = state.monthLog || [];
  for (let i = 0; i < log.length; i += 1) {
    if (log[i].year === state.calendarYear) n += num(log[i].lifestyle);
  }
  return n;
}

function sweepSavings(state, floor) {
  if (state.cash > floor + 1000) {
    const move = roundBaht(state.cash - floor);
    state.cash -= move;
    state.yearSwept = state.yearSwept || { savings: 0, invest: 0 };
    if (state.sweepTarget === "invest") {
      const inst = instrumentById("set-fund");
      const ask = unitPrice(state, "set-fund") * (1 + ((inst && inst.spread) || 0));
      const units = ask > 0 ? move / ask : 0;
      if (inst) addUnits(state, inst, units, move);
      state.yearSwept.invest = roundBaht(num(state.yearSwept.invest) + move);
      // Count the buy as a contribution so it is not scored as an asset gain.
      state.yearContribToHoldings = num(state.yearContribToHoldings) + move;
      return;
    }
    const inst = instrumentById("savings");
    addUnits(state, inst, move, move);
    state.yearSwept.savings = roundBaht(num(state.yearSwept.savings) + move);
  }
}

function decayMods(state) {
  const keys = Object.keys(state.mods || {});
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (typeof state.mods[key] === "number") {
      state.mods[key] -= 1;
      if (state.mods[key] <= 0) delete state.mods[key];
    }
  }
  if (!state.mods.condoFreeze) state.rentCut = false;
}

function ageInventory(state) {
  const list = state.holdings || [];
  for (let i = 0; i < list.length; i += 1) {
    const h = list[i];
    if (h.kind === "inventory" && h.alive !== false) {
      h.lifeLeft = num(h.lifeLeft) - 1;
      if (h.lifeLeft <= 0) {
        h.alive = false;
        h.monthly = 0;
        h.bookValue = 0;
      }
    }
    if (h.kind === "hire-car" && h.bookValue) h.bookValue = roundBaht(h.bookValue * 0.85);
  }
}

function depreciate(state) {
  const fleet = state.vehicles || [];
  for (let i = 0; i < fleet.length; i += 1) {
    const rate = fleet[i].kind === "moto" ? 0.8 : 0.85;
    fleet[i].value = Math.max(5000, roundBaht(fleet[i].value * rate));
  }
}

function graduate(state) {
  if (state.flags.courseThisYear) {
    if (rand(state) < 0.5) {
      state.flags.portfolio = true;
      state.flags.courseBoost = Math.min(1.2, (state.flags.courseBoost || 1) * 1.08);
    }
    state.flags.courseThisYear = false;
  }
  if (!state.schooling) return;
  state.schooling.yearsLeft -= 1;
  if (state.schooling.yearsLeft > 0) return;
  if (state.schooling.grantsLevel === "master") {
    state.education.level = "master";
    state.education.master = true;
  } else if (state.schooling.grantsLevel) {
    state.education.level = state.schooling.grantsLevel;
    if (state.schooling.grantsField) state.education.field = state.schooling.grantsField;
  }
  if (state.schooling.grantsFlag) state.flags[state.schooling.grantsFlag] = true;
  if (state.schooling.grantsLicence && state.licences.indexOf(state.schooling.grantsLicence) === -1) {
    state.licences.push(state.schooling.grantsLicence);
  }
  log(state, "Finished study", state.schooling.kind || "a course");
  state.schooling = null;
}

function ageHousehold(state) {
  if (state.job) state.job.years = (state.job.years || 0) + 1;
  const children = state.children || [];
  for (let i = 0; i < children.length; i += 1) children[i].age = (children[i].age || 0) + 1;
  if ((state.job && state.job.id === "creator") || (state.hustles || []).some((h) => h.id === "creator")) {
    state.creatorYears += 1;
  }
  if ((state.job && state.job.id === "affiliate") || (state.hustles || []).some((h) => h.id === "affiliate")) {
    state.affiliateYears = (state.affiliateYears || 0) + 1;
  }
}

function drift(state) {
  const rest = state.healthManual ? state.healthPoints : Math.max(0, 10 - timeReport(state).used);
  let health = state.stats.health + rest * 2 - 3 - state.overwork * 3;
  if (state.age > 60) health -= 1;
  let happiness = state.stats.happiness + (rest > 0 ? 1 : -2) - state.overwork * 6;
  if (state.partner) happiness += 2;
  happiness += Math.min(8, (state.children || []).length * 2);
  let bonds = state.stats.bonds + (state.partner ? 1 : 0);
  if (state.parents && state.parents.pledge) bonds += 1;
  if ((state.children || []).length) bonds += 1;
  let reputation = state.stats.reputation;
  if (state.job && (state.job.id === "creator" || state.job.id === "realtor" || state.job.id === "founder")) reputation += 2;
  state.stats.health = clamp(health, 0, 100);
  state.stats.happiness = clamp(happiness, 0, 100);
  state.stats.bonds = clamp(bonds, 0, 100);
  state.stats.reputation = clamp(reputation, 0, 100);
  state.happinessSum += state.stats.happiness;
  state.happinessYears += 1;
}

export function acknowledgeYear(state) {
  if (state.phase !== "summary" && state.phase !== "ended") return state;
  if (!state.alive || state.age >= 70) {
    state.phase = "ended";
    if (!state.endReason) state.endReason = state.alive ? "age" : state.endReason;
    return state;
  }
  state.phase = "planning";
  return state;
}

export function closeBook(state, reason) {
  state.phase = "ended";
  state.endReason = reason || "choice";
  return endingReport(state);
}

export function endingReport(state) {
  const nw = netWorth(state);
  const avg = state.happinessYears ? state.happinessSum / state.happinessYears : state.stats.happiness;
  const luck = nw > 0 && state.bestAssetYear > 0 ? state.bestAssetYear / nw : 0;
  return {
    netWorth: nw,
    depositBenchmark: roundBaht(state.shadowDeposit),
    gateAge: state.gateAge,
    avgHappiness: avg,
    bonds: state.stats.bonds,
    luckShare: luck,
    bestAssetYear: roundBaht(state.bestAssetYear),
    starNoInformal: !state.hadInformalDebt,
    starReserve: (state.reserveBest || 0) >= 10,
    reserveBest: state.reserveBest || 0,
    ssoPension: ssoPensionMonthly(state.ssoWages || []),
    ssoMonths: (state.ssoWages || []).length,
    civil: civilPension(state.civilWages || []),
    age: state.age,
    alive: state.alive,
    endReason: state.endReason,
    scamCount: state.scamCount || 0,
  };
}

export function autoplayYear(state) {
  if (!state.alive || state.phase === "ended") return state;
  if (state.phase === "summary") acknowledgeYear(state);
  if (!state.alive || state.phase === "ended") return state;
  state.healthManual = false;
  if (state.phase === "planning") openYear(state);
  applyDefaults(state);
  state.deals = [];
  resolveYear(state);
  return state;
}

function log(state, title, choice) {
  state.eventLog.unshift({ year: state.calendarYear, title, choice, debrief: null });
  if (state.eventLog.length > 60) state.eventLog.pop();
}

export function portraitFor(state) {
  if (!state.job) return "job-rider";
  const prof = professionById(state.job.id);
  return prof ? prof.portrait : "job-rider";
}

export function plateFor(state) {
  if (state.job) {
    const prof = professionById(state.job.id);
    if (prof && prof.plate) return prof.plate;
  }
  const map = {
    bangkok: "plate-condo",
    "chiang-mai": "plate-rice",
    east: "plate-skytrain",
    provincial: "plate-shophouse",
    isan: "plate-rice",
    "deep-south": "plate-rubber",
  };
  return map[state.province] || "plate-home";
}
