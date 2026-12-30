import { inflation, roundBaht, clamp } from "./money.js?v=867af9430-20261230190818";
import { gaussian, rand } from "./rng.js?v=867af9430-20261230190818";
import { professionById, jobBenefit, SWING } from "./professions.js?v=867af9430-20261230190818";

/** Side hustles. Points are yearly time, not hours on a clock. */
export const HUSTLES = [
  {
    id: "creator",
    name: "Video channel",
    blurb: "YouTube or TikTok. About 10 baht per 1,000 Thai views. Most channels stay small.",
    min: 1,
    max: 3,
    needs: null,
  },
  {
    id: "affiliate",
    name: "Marketplace affiliate",
    blurb: "Shopee or TikTok Shop links. Easy to stack, and most months pay little.",
    min: 1,
    max: 2,
    needs: null,
  },
  {
    id: "rider",
    name: "Motorbike delivery",
    blurb: "Needs a bike. Net of fuel, a few hundred to about a thousand baht on a working day.",
    min: 2,
    max: 3,
    needs: "motorcycle",
  },
  {
    id: "tutoring",
    name: "Tutoring",
    blurb: "The usual side path for a teacher, and open to anyone who can explain a subject.",
    min: 1,
    max: 2,
    needs: null,
  },
  {
    id: "night-stall",
    name: "Weekend stall",
    blurb: "A small table. Location still decides it.",
    min: 1,
    max: 2,
    needs: null,
  },
  {
    id: "freelance",
    name: "Freelance jobs",
    blurb: "Invoices, not a salary. A portfolio or a course lifts the tier.",
    min: 1,
    max: 3,
    needs: null,
  },
];

export function hustleById(id) {
  for (let i = 0; i < HUSTLES.length; i += 1) {
    if (HUSTLES[i].id === id) return HUSTLES[i];
  }
  return null;
}

function yearlySwing(state, prof) {
  const job = state.job;
  if (job && job._swingYear === state.calendarYear && Number.isFinite(job._swing)) {
    return job._swing;
  }
  const amp = SWING[prof.swing] || 0.08;
  const floor = prof.swing === "extreme" ? 0.25 : 0.40;
  const factor = clamp(1 + amp * gaussian(state), floor, 2.4);
  if (job) {
    job._swing = factor;
    job._swingYear = state.calendarYear;
  }
  return factor;
}

function ladderPay(state, prof) {
  const job = state.job;
  const roll = clamp(job.bandRoll != null ? job.bandRoll : 0.5, 0, 1);
  let start = prof.startMin + (prof.startMax - prof.startMin) * roll;
  let mid = prof.midMin + (prof.midMax - prof.midMin) * roll;
  if (mid < start) mid = start;
  if (state.education && state.education.master && prof.benefits === "csmbs-gpf") {
    start = Math.max(start, 22100);
  }
  let years = job.years || 0;
  if (state.mods && state.mods.freeze && prof.benefits === "csmbs-gpf") {
    years = Math.max(0, years - 1);
  }
  let real;
  if (years <= 10) real = start + (mid - start) * (years / 10);
  else real = mid * Math.pow(1.005, years - 10);
  if (job.boost && job.boost > 1) real *= job.boost;
  if (job.privateShift) real *= prof.id === "public-nurse" ? 1.55 : 1.4;
  if (prof.id === "accountant" && (state.licences || []).indexOf("cpa") !== -1) real *= 1.08;
  if (state.flags && state.flags.courseBoost && (prof.id === "programmer-local" || prof.id === "freelancer" || prof.id === "designer")) {
    real *= state.flags.courseBoost;
  }
  return real * yearlySwing(state, prof) * inflation(state);
}

function inSeason(prof, monthIndex) {
  if (prof.id === "rubber-smallholder") return monthIndex < 8;
  if (prof.id === "tour-guide") return monthIndex <= 3 || monthIndex >= 10;
  return true;
}

export function creatorMonthly(state, points) {
  const pts = Math.max(1, points || 1);
  const years = state.creatorYears || 0;
  const reputation = (state.stats && state.stats.reputation) || 20;
  // Algorithm winter and a viral clip are applied once, by the caller.
  // Audience growth flattens after about a decade; most channels plateau small.
  // Each channel has its own luck, drawn once: most never find an audience.
  if (!Number.isFinite(state.creatorLuck)) state.creatorLuck = clamp(gaussian(state) * 1.1 - 0.4, -3, 2.5);
  const logViews = Math.log(8000) + Math.min(years, 10) * 0.25 + Math.log(pts) + (reputation - 40) / 60 + state.creatorLuck + gaussian(state) * 0.85;
  const views = Math.exp(clamp(logViews, Math.log(500), Math.log(5000000)));
  const ads = (views / 1000) * 10;
  // Brand posts are where Thai creator money actually is, and only for channels
  // with an audience: a micro post 8,000-25,000, a macro post 35,000-90,000.
  let brand = 0;
  if (views > 1000000 && rand(state) < 0.35) brand = 35000 + rand(state) * 55000;
  else if (views > 150000 && rand(state) < 0.25) brand = 8000 + rand(state) * 17000;
  return roundBaht((ads + brand) * inflation(state));
}

function gigFlat(state, prof) {
  if (prof.path === "power") {
    if (rand(state) < 0.015) return (150000 + rand(state) * 250000) * inflation(state);
    return rand(state) * 25000 * inflation(state);
  }
  if (prof.path === "distribution" || prof.id === "affiliate") {
    const pts = prof.timePoints || 4;
    const median = 1500 * (pts / 1.5);
    const draw = median * Math.exp(clamp(gaussian(state), -2, 2) * 0.7);
    const spike = rand(state) < 0.04 ? 20000 + rand(state) * 60000 : 0;
    return (draw + spike) * inflation(state);
  }
  if (prof.path === "creator" || prof.id === "creator") {
    return creatorMonthly(state, prof.timePoints || 7);
  }
  if (prof.path === "survivor" || prof.id === "insurance-agent") {
    if (!state.flags.insuranceSurvivor) {
      const roll = clamp(state.job.bandRoll != null ? state.job.bandRoll : 0.5, 0, 1);
      const start = prof.startMin + (prof.startMax - prof.startMin) * roll;
      return start * yearlySwing(state, prof) * inflation(state);
    }
    return ladderPay(state, prof);
  }
  if (prof.path === "orchard" || prof.id === "durian-orchard") {
    const years = state.job.years || 0;
    if (years < 5) return 0;
    const roll = clamp(state.job.bandRoll != null ? state.job.bandRoll : 0.5, 0, 1);
    const mid = prof.midMin + (prof.midMax - prof.midMin) * roll;
    let pay = mid * yearlySwing(state, prof) * inflation(state);
    if (state.mods && state.mods.durianSpike) pay *= 2;
    return pay;
  }
  if (prof.path === "commission" || prof.id === "realtor") {
    return 0;
  }
  if (prof.path === "property-job") return 0;
  if (prof.path === "business") {
    const roll = clamp(state.job.bandRoll != null ? state.job.bandRoll : 0.5, 0, 1);
    const years = state.job.years || 0;
    if (prof.id === "cafe-owner" && years < 2) return -8000 * inflation(state);
    const start = prof.startMin + (prof.startMax - prof.startMin) * roll;
    const mid = Math.max(start, prof.midMin + (prof.midMax - prof.midMin) * roll);
    const real = years < 2 ? start : years < 10 ? start + (mid - start) * ((years - 2) / 8) : mid;
    return Math.max(0, real) * yearlySwing(state, prof) * inflation(state);
  }
  // Net self-employed bands are skewed: most stalls and riders sit nearer the
  // low end, and the top of the band is a good location, not the median.
  const roll = clamp(state.job.bandRoll != null ? state.job.bandRoll : 0.5, 0, 1);
  const mean = prof.startMin + (prof.startMax - prof.startMin) * Math.pow(roll, 1.6);
  return mean * yearlySwing(state, prof) * inflation(state);
}

export function ensureYearRolls(state, monthIndex) {
  if (!state.job || monthIndex !== 0) return;
  const prof = professionById(state.job.id);
  if (!prof) return;
  if (prof.path === "commission") {
    const chance = Math.min(0.55, 0.22 + (state.job.years || 0) * 0.02);
    let closings = rand(state) < chance ? 1 : 0;
    if (rand(state) < 0.08) closings += 1;
    state.job._closings = closings;
    state.job._closingMonth = Math.floor(rand(state) * 12);
  }
  if (prof.path === "survivor" && !state.flags.insuranceSurvivor && (state.job.years || 0) >= 2) {
    if (rand(state) < 0.35) state.flags.insuranceSurvivor = true;
  }
}

function shockMultiplier(state, prof) {
  let m = 1;
  const mods = state.mods || {};
  if (mods.drought && (prof.id === "rice-farmer" || prof.id === "rubber-smallholder")) m *= 0.5;
  if (mods.rubberSlump && prof.id === "rubber-smallholder") m *= 0.5;
  if (mods.wageBump && (prof.id === "factory-400" || prof.id === "factory-337")) m *= 1.04;
  if (mods.pandemic) {
    if (prof.id === "cabin-crew" || prof.id === "tour-guide" || prof.id === "cafe-owner" || prof.id === "franchisee") m *= 0.35;
    if (prof.id === "rider" || prof.id === "online-shop" || prof.id === "affiliate") m *= 1.35;
  }
  if (mods.commission && (prof.id === "street-food" || prof.id === "cafe-owner" || prof.id === "franchisee")) m *= 0.85;
  if (mods.winter && prof.id === "creator") m *= 0.3;
  if (mods.viral && prof.id === "creator") m *= 3;
  return clamp(m, 0, 12);
}

/**
 * Player earned income for one month, before SSO and กบข.
 * salary is section 40(1). business is already-net independent income.
 * partner pay is household cash and is not the player's tax.
 */
export function monthEarned(state, monthIndex) {
  const out = {
    salary: 0,
    business: 0,
    partner: 0,
    paysSso: false,
    civil: false,
    provident: false,
    gpf: false,
  };
  const benefit = jobBenefit(state);
  if (state.job && !(state.sickMonths > 0 && benefit === "none")) {
    const prof = professionById(state.job.id);
    if (prof && prof.path !== "property-job") {
      ensureYearRolls(state, monthIndex);
      let pay = 0;
      if (prof.path === "ladder" || prof.incomeKind === "salary" && prof.path === "ladder") {
        pay = ladderPay(state, prof);
      } else if (prof.path === "seasonal") {
        pay = inSeason(prof, monthIndex) ? gigFlat(state, prof) : 0;
      } else if (prof.path === "commission") {
        if (monthIndex === state.job._closingMonth) {
          const closings = state.job._closings || 0;
          for (let i = 0; i < closings; i += 1) {
            const sale = 2000000 + rand(state) * 4000000;
            pay += sale * 0.03 * 0.5;
          }
        }
      } else {
        pay = gigFlat(state, prof);
      }
      if (prof.id === "cafe-owner" && hasKind(state, "cafe")) pay = 0;
      if (prof.id === "franchisee" && hasKind(state, "franchise")) pay = 0;
      pay *= shockMultiplier(state, prof);
      pay = roundBaht(pay);
      if (prof.incomeKind === "salary") out.salary += Math.max(0, pay);
      else out.business += pay;
    }
  } else if (state.sickMonths > 0 && benefit === "none") {
    /* Informal month lost. Consumed by the engine once per month. */
  }

  if (benefit === "sso" || benefit === "sso-provident") out.paysSso = out.salary > 0 || (out.business > 0 && benefit !== "none" && professionById(state.job.id) && professionById(state.job.id).incomeKind === "salary");
  if (benefit === "sso" || benefit === "sso-provident") {
    const prof = state.job ? professionById(state.job.id) : null;
    out.paysSso = !!(prof && prof.incomeKind === "salary" && out.salary > 0);
  }
  if (benefit === "csmbs-gpf" && out.salary > 0) {
    out.civil = true;
    out.gpf = true;
  }
  if (benefit === "sso-provident" && out.salary > 0) out.provident = true;

  const hustles = state.hustles || [];
  for (let i = 0; i < hustles.length; i += 1) {
    out.business += hustleMonth(state, hustles[i], monthIndex);
  }

  if (state.partner && state.partner.earning) {
    const inf = inflation(state);
    const base = state.partner.income || 18000;
    out.partner += roundBaht(base * inf * 0.9);
  }

  if (state.mods && state.mods.pandemic && hustleActive(state, "rider")) {
    /* already included via hustle function's own pandemic hook */
  }
  return out;
}

function hasKind(state, kind) {
  const holdings = state.holdings || [];
  for (let i = 0; i < holdings.length; i += 1) {
    if (holdings[i].kind === kind && holdings[i].alive !== false) return true;
  }
  return false;
}

function hustleActive(state, id) {
  return (state.hustles || []).some((h) => h.id === id && h.points > 0);
}

export function hustleMonth(state, hustle, monthIndex) {
  const def = hustleById(hustle.id);
  if (!def || !(hustle.points > 0)) return 0;
  if (def.needs === "motorcycle" && !state.hasMotorcycle) return 0;
  const inf = inflation(state);
  const pts = hustle.points;
  if (state.sickMonths > 0) return 0; // a sick month loses the hustle too (GLM review 2026-12-07)
  let pay = 0;
  if (hustle.id === "creator") {
    pay = creatorMonthly(state, pts) / inf;
    if (state.mods && state.mods.winter) pay *= 0.3;
    if (state.mods && state.mods.viral) pay *= 3;
  } else if (hustle.id === "affiliate") {
    // Most affiliate links earn little; a slow build and a rare spike.
    const build = Math.min(2.5, 1 + (state.affiliateYears || 0) * 0.15);
    const median = 700 * pts * build;
    pay = median * Math.exp(clamp(gaussian(state) * 0.8, -1.8, 1.8));
    if (rand(state) < 0.03) pay += 10000 + rand(state) * 30000;
    if (state.mods && state.mods.pandemic) pay *= 1.3;
  } else if (hustle.id === "rider") {
    const day = 450 + rand(state) * 700;
    const days = 8 * pts;
    pay = day * days;
    if (state.mods && state.mods.pandemic) pay *= 1.25;
  } else if (hustle.id === "tutoring") {
    pay = 3500 * pts * (0.85 + rand(state) * 0.3);
  } else if (hustle.id === "night-stall") {
    pay = (1500 + rand(state) * 4500) * pts;
  } else if (hustle.id === "freelance") {
    const boost = state.flags && state.flags.portfolio ? 1.25 : 1;
    pay = (2500 + rand(state) * 6500) * pts * boost;
  }
  if (state.overwork > 0 && rand(state) < 0.15 * state.overwork) pay *= 0.5;
  return roundBaht(pay * inf);
}
