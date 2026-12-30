import { inflation, roundBaht } from "./money.js?v=8d5ee62a1-20261230212356";

/**
 * Essential bills are the Gate's bar: a modest roof, a food floor, transport,
 * insurance you chose, minimum debt service (added by the engine), any parent
 * pledge, and school. A nicer room, an international school, or a car raises it.
 * Lifestyle comfort sits on the income statement and does not raise the Gate.
 */

const ROOM = {
  modest: {
    bangkok: 5500,
    "chiang-mai": 4000,
    east: 4500,
    provincial: 3000,
    isan: 2500,
    "deep-south": 2500,
  },
  onebed: {
    bangkok: 14000,
    "chiang-mai": 9000,
    east: 10000,
    provincial: 7000,
    isan: 5000,
    "deep-south": 5000,
  },
};

const FOOD = {
  bangkok: 4500,
  "chiang-mai": 4000,
  east: 4200,
  provincial: 3800,
  isan: 3500,
  "deep-south": 3600,
};

const TRANSPORT = {
  bangkok: 1800,
  "chiang-mai": 1200,
  east: 1500,
  provincial: 1000,
  isan: 800,
  "deep-south": 900,
};

const SCHOOL_YEAR = {
  public: 6000,
  private: 250000,
  international: 600000,
};

export function provinceId(state) {
  return state.province || "provincial";
}

export function baseNeeds(state) {
  const inf = inflation(state);
  const prov = provinceId(state);
  const food = (FOOD[prov] || 4000) * inf;
  let roof = (ROOM[state.housingTier || "modest"][prov] || 4000) * inf;
  if (state.housing === "family") roof = 1500 * inf;
  if (state.housing === "owned") roof = 2000 * inf;
  if (state.partner) roof *= 0.72;
  let transport = (TRANSPORT[prov] || 1200) * inf;
  if (state.hasCar) transport = 2800 * inf;
  else if (state.hasMotorcycle) transport = Math.min(transport, 700 * inf);
  let misc = 1000 * inf;
  if (state.hasCar) misc += 1200 * inf;

  let school = 0;
  const children = state.children || [];
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    const age = child.age || 0;
    misc += 2200 * inf;
    if (age >= 4 && age <= 18) {
      const tier = child.school || state.schoolTier || "public";
      school += ((SCHOOL_YEAR[tier] || SCHOOL_YEAR.public) * inf) / 12;
    }
  }
  if (state.abroadPlan) school += (400000 * inf) / 12;

  let care = 0;
  if (state.parents && state.parents.alive && state.parents.pledge) {
    care += state.parents.pledge * inf;
  }
  if (state.parents && state.parents.carer) care += 6000 * inf;

  let cover = 0;
  if (state.policies && state.policies.health) cover += (15000 * inf) / 12;
  if (state.policies && state.policies.life) cover += (8000 * inf) / 12;

  let tuition = 0;
  if (state.schooling && state.schooling.cost) tuition += (state.schooling.cost * inf) / 12;

  const base = food + roof + transport + misc + school + care + cover + tuition;
  return {
    food: roundBaht(food),
    roof: roundBaht(roof),
    transport: roundBaht(transport),
    misc: roundBaht(misc),
    school: roundBaht(school),
    care: roundBaht(care),
    cover: roundBaht(cover),
    tuition: roundBaht(tuition),
    base: roundBaht(base),
  };
}

/**
 * Lifestyle is what a household spends above the essential floor: meals out,
 * phone upgrades, trips, gifts. Thai household surveys leave roughly a fifth of
 * income unspent, so "ordinary" spends most of the surplus above essentials.
 * A higher earner still saves a larger share, which is also what surveys show.
 */
export const SPEND_STYLES = {
  thrifty: { share: 0.45, label: "Thrifty", blurb: "Spend under half of what is left after bills." },
  ordinary: { share: 0.72, label: "Ordinary", blurb: "Most of what is left after bills goes on life." },
  lavish: { share: 0.95, label: "Lavish", blurb: "Almost every spare baht is spent." },
};

export function lifestyleSpend(state, base) {
  const inf = inflation(state);
  const style = SPEND_STYLES[state.spendStyle] || SPEND_STYLES.ordinary;
  const incomeHint = state._incomeHint || 0;
  // Debt payments come before comfort, and expensive debt makes anyone tighten up.
  const surplus = incomeHint - base - (state._debtDue || 0);
  const share = state._badDebt ? Math.min(style.share, 0.35) : style.share;
  let spend = 0;
  if (surplus > 0) {
    const floor = Math.min(surplus, 800 * inf);
    spend = Math.max(floor, surplus * share);
  }
  if (state.comfortLock) spend = Math.max(spend, 1800 * inf);
  return roundBaht(spend);
}
