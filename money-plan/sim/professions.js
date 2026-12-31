/**
 * Forty original professions. Pay bands are late-2026 baht per month.
 * "Mid" is an ordinary tenth year, not a director's chair.
 * Portraits are the closest plate in assets/jobs — eighteen paintings cover forty jobs.
 */

export const PROFESSION_FIELDS = [
  "id", "name", "blurb",
  "startMin", "startMax", "midMin", "midMax",
  "swing", "study", "side",
  "timePoints", "sector", "benefits",
  "portrait", "plate", "incomeKind", "path", "gate",
];

export const SWING = {
  low: 0.03,
  medium: 0.08,
  high: 0.18,
  "very-high": 0.32,
  extreme: 0.55,
};

function row(partial) {
  return Object.assign({
    swing: "medium",
    side: "medium",
    timePoints: 7,
    sector: "private",
    benefits: "sso",
    incomeKind: "salary",
    path: "ladder",
    gate: "none",
    plate: "plate-office",
    capitalNeed: 0,
    study: "See the path",
  }, partial);
}

export const PROFESSIONS = [
  row({
    id: "civil-degree",
    name: "Civil servant, degree",
    blurb: "A kharatchakan desk with a bachelor's degree. The ladder is slow, the swing is small, and CSMBS plus a pension are the real pay.",
    startMin: 18150, startMax: 19970, midMin: 35000, midMax: 55000,
    swing: "low", study: "Bachelor's degree", side: "tight",
    sector: "public", benefits: "csmbs-gpf",
    portrait: "job-civil-servant", plate: "plate-office",
    gate: "bachelor",
  }),
  row({
    id: "civil-vocational",
    name: "Civil servant, vocational",
    blurb: "The lower kharatchakan entry, from a vocational diploma (por wor sor). Steps still beat job-hopping.",
    startMin: 14000, startMax: 15320, midMin: 25000, midMax: 40000,
    swing: "low", study: "Vocational diploma (por wor sor)", side: "tight",
    sector: "public", benefits: "csmbs-gpf",
    portrait: "job-civil-servant", plate: "plate-office",
    gate: "vocational",
  }),
  row({
    id: "public-teacher",
    name: "Public teacher",
    blurb: "A teaching degree, then rank pay. Outside work is tight; tutoring is the usual side path.",
    startMin: 18000, startMax: 19120, midMin: 30000, midMax: 50000,
    swing: "low", study: "Teaching degree", side: "tutoring",
    sector: "public", benefits: "csmbs-gpf",
    portrait: "job-teacher", plate: "plate-office",
    gate: "education",
  }),
  row({
    id: "public-nurse",
    name: "Public nurse",
    blurb: "A nursing degree and shift work in a public hospital. CSMBS covers the household. A private hospital pays more and drops that cover.",
    startMin: 16000, startMax: 22000, midMin: 30000, midMax: 45000,
    swing: "medium", study: "Nursing degree", side: "poor",
    sector: "public", benefits: "csmbs-gpf",
    portrait: "job-nurse", plate: "plate-office",
    gate: "nursing",
  }),
  row({
    id: "public-doctor",
    name: "Public doctor",
    blurb: "Six years of medicine, then the public scale. The salary stays modest. Clinics come later, and CSMBS is part of the package.",
    startMin: 22000, startMax: 24000, midMin: 40000, midMax: 70000,
    swing: "low", study: "Six-year medicine", side: "clinics",
    sector: "public", benefits: "csmbs-gpf",
    portrait: "job-doctor", plate: "plate-office",
    gate: "medicine",
  }),
  row({
    id: "private-doctor",
    name: "Private doctor",
    blurb: "The same licence in a private hospital. Ordinary tenth-year pay sits well above the public scale; a famous specialist is rarer than the ads suggest.",
    startMin: 80000, startMax: 200000, midMin: 150000, midMax: 320000,
    swing: "high", study: "Same medical licence", side: "long-hours",
    timePoints: 8, benefits: "sso",
    portrait: "job-doctor", plate: "plate-office",
    gate: "medicine",
  }),
  row({
    id: "state-enterprise",
    name: "State enterprise, degree",
    blurb: "A degree at a state enterprise. Pay sits above the civil service, outside work is restricted, and the provident match matters.",
    startMin: 25000, startMax: 45000, midMin: 50000, midMax: 120000,
    swing: "low", study: "Bachelor's degree", side: "restricted",
    sector: "public", benefits: "sso-provident",
    portrait: "job-civil-servant", plate: "plate-office",
    gate: "bachelor",
  }),
  row({
    id: "private-teacher",
    name: "Private-school teacher",
    blurb: "A degree, a private school, and room for tutoring. The floor moves more than a public rank step.",
    startMin: 18000, startMax: 35000, midMin: 30000, midMax: 60000,
    swing: "medium", study: "A degree", side: "high",
    portrait: "job-teacher", plate: "plate-home",
    gate: "bachelor",
  }),
  row({
    id: "programmer-local",
    name: "Programmer, local firm",
    blurb: "A local software desk. A degree or a finished course opens it. Freelance hours fit beside it.",
    startMin: 22000, startMax: 35000, midMin: 50000, midMax: 90000,
    swing: "medium", study: "Degree or a course", side: "freelance",
    portrait: "job-programmer", plate: "plate-condo",
    gate: "bachelor-or-course",
  }),
  row({
    id: "programmer-multi",
    name: "Programmer, multinational",
    blurb: "A multinational desk. The band is higher, and a provident fund is part of the offer.",
    startMin: 35000, startMax: 60000, midMin: 100000, midMax: 180000,
    swing: "medium", study: "A degree", side: "freelance",
    benefits: "sso-provident",
    portrait: "job-programmer", plate: "plate-condo",
    gate: "bachelor",
  }),
  row({
    id: "engineer",
    name: "Engineer",
    blurb: "An engineering degree and a site or a design office. The tenth year is comfortable, not glamorous.",
    startMin: 24000, startMax: 35000, midMin: 50000, midMax: 90000,
    swing: "medium", study: "Engineering degree", side: "medium",
    portrait: "job-engineer", plate: "plate-office",
    gate: "engineering",
  }),
  row({
    id: "accountant",
    name: "Accountant",
    blurb: "A degree opens the books. A CPA licence lifts the band. Small-business books are the usual side work.",
    startMin: 22000, startMax: 30000, midMin: 45000, midMax: 80000,
    swing: "low", study: "A degree; CPA helps", side: "sme-books",
    portrait: "job-accountant", plate: "plate-office",
    gate: "bachelor",
  }),
  row({
    id: "lawyer",
    name: "Lawyer, small firm",
    blurb: "A law degree and the licence. A small firm pays a wide band; the licence exam is the door.",
    startMin: 25000, startMax: 55000, midMin: 60000, midMax: 140000,
    swing: "medium", study: "Law degree plus licence", side: "medium",
    portrait: "job-accountant", plate: "plate-office",
    gate: "law",
  }),
  row({
    id: "bank-officer",
    name: "Bank officer",
    blurb: "A branch or a back office. Incentives move the year. Side work is a poor fit.",
    startMin: 18000, startMax: 28000, midMin: 35000, midMax: 70000,
    swing: "medium", study: "A degree", side: "poor",
    benefits: "sso-provident",
    portrait: "job-accountant", plate: "plate-office",
    gate: "bachelor",
  }),
  row({
    id: "factory-400",
    name: "Factory, 400-baht province",
    blurb: "The daily floor in Bangkok and the eastern seaboard is 400 baht. Overtime pushes a month toward 18,000. The base itself stays low.",
    startMin: 10400, startMax: 12000, midMin: 14000, midMax: 20000,
    swing: "low", study: "None; vocational helps", side: "exhausting",
    portrait: "job-factory", plate: "plate-office",
    gate: "none", provinces: ["bangkok", "east"],
  }),
  row({
    id: "factory-337",
    name: "Factory, 337-baht province",
    blurb: "The deep-south floor is 337 baht a day. The month is smaller than the 400-baht provinces, and the ladder is short.",
    startMin: 9000, startMax: 10400, midMin: 12000, midMax: 16000,
    swing: "low", study: "None; vocational helps", side: "exhausting",
    portrait: "job-factory", plate: "plate-provincial-bus",
    gate: "none", provinces: ["deep-south"],
  }),
  row({
    id: "rider",
    name: "Motorbike delivery",
    blurb: "Net of fuel, a full week lands roughly 12,000–25,000. The month swings hard. This is also the classic side job.",
    startMin: 12000, startMax: 25000, midMin: 12000, midMax: 25000,
    swing: "very-high", study: "None", side: "is-the-side",
    sector: "gig", benefits: "none", incomeKind: "net", path: "flat",
    portrait: "job-rider", plate: "plate-skytrain",
    gate: "motorcycle",
  }),
  row({
    id: "car-hail",
    name: "Car-hailing driver",
    blurb: "Stories of 30,000–40,000 net are the upper anecdote. Fuel, repairs, and quiet weeks sit inside a wide band.",
    startMin: 18000, startMax: 32000, midMin: 18000, midMax: 32000,
    swing: "very-high", study: "A licence and a car", side: "fuel",
    sector: "gig", benefits: "none", incomeKind: "net", path: "flat",
    portrait: "job-rider", plate: "plate-skytrain",
    gate: "car",
  }),
  row({
    id: "street-food",
    name: "Street-food stall",
    blurb: "Location decides the month. A known corner can clear 50,000 net; a quiet one stays near 12,000. App orders pay the platform.",
    startMin: 12000, startMax: 50000, midMin: 15000, midMax: 40000,
    swing: "very-high", study: "None", side: "full",
    sector: "informal", benefits: "none", incomeKind: "net", path: "flat",
    portrait: "job-street-food", plate: "plate-nightmarket",
    gate: "none",
  }),
  row({
    id: "market-trader",
    name: "Market trader",
    blurb: "Stock and the day's footfall. A wet-market table is a job, and a bad week of spoilage is the swing.",
    startMin: 10000, startMax: 40000, midMin: 12000, midMax: 30000,
    swing: "high", study: "None", side: "full",
    sector: "informal", benefits: "none", incomeKind: "net", path: "flat",
    portrait: "job-street-food", plate: "plate-wetmarket",
    gate: "none",
  }),
  row({
    id: "rice-farmer",
    name: "Rice, 10–20 rai",
    blurb: "A small holding often earns under 10,000 a month. Flood and the mill price move the year. Off-farm work is how many households eat.",
    startMin: 4000, startMax: 9000, midMin: 5000, midMax: 10000,
    swing: "high", study: "Family skill", side: "needed",
    timePoints: 6, sector: "farm", benefits: "none", incomeKind: "net", path: "seasonal",
    portrait: "job-farmer", plate: "plate-rice",
    gate: "none",
  }),
  row({
    id: "rubber-smallholder",
    name: "Rubber smallholder",
    blurb: "Tapping pays in season and drops near zero when the trees rest. A price slump can cut the season in half for two years.",
    startMin: 5000, startMax: 20000, midMin: 4000, midMax: 12000,
    swing: "very-high", study: "Family skill", side: "needed",
    timePoints: 6, sector: "farm", benefits: "none", incomeKind: "net", path: "seasonal",
    portrait: "job-farmer", plate: "plate-rubber",
    gate: "none",
  }),
  row({
    id: "durian-orchard",
    name: "Durian, bearing trees",
    blurb: "Young trees earn nothing. A bearing year can be huge, and a quiet year is still a year of care. Capital and patience come first.",
    startMin: 0, startMax: 0, midMin: 20000, midMax: 80000,
    swing: "extreme", study: "Capital and years", side: "hard-early",
    timePoints: 5, sector: "farm", benefits: "none", incomeKind: "net", path: "orchard",
    portrait: "job-farmer", plate: "plate-durian",
    gate: "capital", capitalNeed: 400000,
  }),
  row({
    id: "online-shop",
    name: "Online shop, own stock",
    blurb: "Your own stock on a marketplace. Most shops stay modest. Returns and ads can eat a quarter.",
    startMin: 5000, startMax: 40000, midMin: 8000, midMax: 35000,
    swing: "high", study: "None", side: "starts-as-side",
    timePoints: 6, sector: "gig", benefits: "none", incomeKind: "net", path: "flat",
    portrait: "job-online-seller", plate: "plate-nightmarket",
    gate: "none",
  }),
  row({
    id: "affiliate",
    name: "Marketplace affiliate",
    blurb: "Shopee or TikTok Shop links. Many months are near zero, and a rare spike is not a salary.",
    startMin: 0, startMax: 15000, midMin: 0, midMax: 20000,
    swing: "extreme", study: "None", side: "easy",
    timePoints: 4, sector: "gig", benefits: "none", incomeKind: "net", path: "distribution",
    portrait: "job-affiliate", plate: "plate-condo",
    gate: "none",
  }),
  row({
    id: "creator",
    name: "Video creator",
    blurb: "About 10 baht per 1,000 Thai views. A million views is a modest month. Brand posts pay the few channels that get them.",
    startMin: 2000, startMax: 20000, midMin: 8000, midMax: 90000,
    swing: "extreme", study: "Craft", side: "slow-build",
    sector: "gig", benefits: "none", incomeKind: "net", path: "creator",
    portrait: "job-youtuber", plate: "plate-home",
    gate: "none",
  }),
  row({
    id: "freelancer",
    name: "General freelancer",
    blurb: "Feast and famine. A portfolio or a course opens the better tier. The quiet month is part of the job.",
    startMin: 15000, startMax: 80000, midMin: 20000, midMax: 70000,
    swing: "high", study: "A portfolio", side: "is-the-job",
    sector: "gig", benefits: "none", incomeKind: "net", path: "flat",
    portrait: "job-programmer", plate: "plate-condo",
    gate: "portfolio",
  }),
  row({
    id: "designer",
    name: "Staff graphic designer",
    blurb: "A staff seat with a portfolio. Side clients fit. The ladder is a design studio, not a jackpot.",
    startMin: 18000, startMax: 30000, midMin: 35000, midMax: 60000,
    swing: "medium", study: "A portfolio", side: "high",
    portrait: "job-programmer", plate: "plate-office",
    gate: "portfolio",
  }),
  row({
    id: "realtor",
    name: "Real-estate agent",
    blurb: "Many months at zero. A sale near 5 million at about 3% is 150,000 before the desk takes its half.",
    startMin: 0, startMax: 20000, midMin: 15000, midMax: 60000,
    swing: "extreme", study: "A short course", side: "yes",
    timePoints: 6, sector: "gig", benefits: "none", incomeKind: "net", path: "commission",
    portrait: "job-landlord", plate: "plate-condo",
    gate: "short-course",
  }),
  row({
    id: "insurance-agent",
    name: "Insurance agent",
    blurb: "New agents often stay under 15,000. The people who are still here later see 40,000–150,000. Most new agents are not those people.",
    startMin: 5000, startMax: 15000, midMin: 40000, midMax: 150000,
    swing: "extreme", study: "A licence", side: "yes",
    timePoints: 6, sector: "gig", benefits: "none", incomeKind: "net", path: "survivor",
    portrait: "job-accountant", plate: "plate-office",
    gate: "insurance",
  }),
  row({
    id: "cabin-crew",
    name: "Cabin crew",
    blurb: "Published reports cluster somewhere between 35,000 and 80,000 with flying pay, and they disagree. The roster blocks side work. A shock to tourism hits this job first.",
    startMin: 35000, startMax: 80000, midMin: 45000, midMax: 90000,
    swing: "medium", study: "Languages and training", side: "roster",
    portrait: "job-civil-servant", plate: "plate-skytrain",
    gate: "languages",
  }),
  row({
    id: "pilot",
    name: "Pilot, first officer",
    blurb: "A provisional band of 90,000–180,000, after training debt that often runs 2–4 million. Confirm a live airline table before you treat the top of the band as a promise.",
    startMin: 90000, startMax: 180000, midMin: 180000, midMax: 350000,
    swing: "medium", study: "Flight training", side: "low",
    portrait: "job-engineer", plate: "plate-skytrain",
    gate: "pilot",
  }),
  row({
    id: "chef",
    name: "Employed chef",
    blurb: "A kitchen wage, with a head-chef band later. Catering can sit beside it. Vocational training helps; it is not a licence wall.",
    startMin: 18000, startMax: 35000, midMin: 40000, midMax: 80000,
    swing: "medium", study: "A kitchen or a vocational course", side: "catering",
    portrait: "job-chef", plate: "plate-shophouse",
    gate: "none",
  }),
  row({
    id: "mechanic",
    name: "Mechanic",
    blurb: "Staff pay is modest. A bay of your own is the tenth-year story. Evenings are the side path.",
    startMin: 12000, startMax: 25000, midMin: 25000, midMax: 70000,
    swing: "medium", study: "Vocational", side: "evenings",
    portrait: "job-mechanic", plate: "plate-shophouse",
    gate: "vocational",
  }),
  row({
    id: "hairdresser",
    name: "Hairdresser",
    blurb: "Staff pay plus tips, or a booth you rent. The better months belong to the people with a chair of their own.",
    startMin: 12000, startMax: 20000, midMin: 20000, midMax: 60000,
    swing: "medium", study: "Vocational helps", side: "yes",
    sector: "informal", benefits: "none", incomeKind: "net",
    portrait: "job-chef", plate: "plate-nightmarket",
    gate: "none",
  }),
  row({
    id: "tour-guide",
    name: "Tour guide",
    blurb: "A licence, a high season, and a quiet one. Tourism shocks empty the calendar for a year or two.",
    startMin: 15000, startMax: 40000, midMin: 5000, midMax: 15000,
    swing: "high", study: "A licence", side: "seasonal",
    timePoints: 6, sector: "gig", benefits: "none", incomeKind: "net", path: "seasonal",
    portrait: "job-teacher", plate: "plate-provincial-bus",
    gate: "guide",
  }),
  row({
    id: "founder",
    name: "Startup founder",
    blurb: "Most years pay 0–30,000 while the cash burns. A rare year is a power-law outcome. The work eats every time point.",
    startMin: 0, startMax: 30000, midMin: 0, midMax: 80000,
    swing: "extreme", study: "Any path", side: "all-points",
    timePoints: 10, sector: "business", benefits: "none", incomeKind: "net", path: "power",
    portrait: "job-founder", plate: "plate-condo",
    gate: "none",
  }),
  row({
    id: "landlord",
    name: "Landlord, as the job",
    blurb: "Net rent, with vacancy instead of a salary review. Managing it yourself makes the rent earned. An agent makes it passive, and thinner.",
    startMin: 0, startMax: 0, midMin: 0, midMax: 0,
    swing: "medium", study: "A property", side: "management",
    timePoints: 3, sector: "business", benefits: "none", incomeKind: "net", path: "property-job",
    portrait: "job-landlord", plate: "plate-shophouse",
    gate: "property",
  }),
  row({
    id: "cafe-owner",
    name: "Cafe owner",
    blurb: "Often a loss for two years. Survivors land around 30,000–80,000. If you still cook, it is a job. A hired manager makes a thinner passive stream.",
    startMin: 0, startMax: 10000, midMin: 30000, midMax: 80000,
    swing: "high", study: "Capital, about 0.5–2 million", side: "cook-is-job",
    sector: "business", benefits: "none", incomeKind: "net", path: "business",
    portrait: "job-chef", plate: "plate-shophouse",
    gate: "capital", capitalNeed: 800000,
  }),
  row({
    id: "franchisee",
    name: "Food franchisee",
    blurb: "A fee, a fit-out, and a royalty. If the site works, 20,000–70,000 after the brand's cut is the ordinary band.",
    startMin: 10000, startMax: 30000, midMin: 20000, midMax: 70000,
    swing: "high", study: "Fee plus fit-out, about 0.8–3 million", side: "brand-cut",
    timePoints: 6, sector: "business", benefits: "none", incomeKind: "net", path: "business",
    portrait: "job-street-food", plate: "plate-shophouse",
    gate: "capital", capitalNeed: 1800000,
  }),
];

export function professionById(id) {
  for (let i = 0; i < PROFESSIONS.length; i += 1) {
    if (PROFESSIONS[i].id === id) return PROFESSIONS[i];
  }
  return null;
}

export function jobBenefit(state) {
  if (!state.job) return "none";
  if (state.job.benefitOverride) return state.job.benefitOverride;
  const prof = professionById(state.job.id);
  return prof ? prof.benefits : "none";
}

export function qualifies(state, prof) {
  if (!prof) return false;
  const level = state.education && state.education.level;
  const field = (state.education && state.education.field) || "general";
  const lic = state.licences || [];
  const higher = level === "bachelor" || level === "master" || level === "medicine";
  const postSec = higher || level === "vocational";
  switch (prof.gate) {
    case "none":
      return true;
    case "vocational":
      return postSec;
    case "bachelor":
      return higher;
    case "education":
      return field === "education" && (level === "bachelor" || level === "master");
    case "nursing":
      return field === "nursing" && (level === "bachelor" || level === "master");
    case "engineering":
      return field === "engineering" && (level === "bachelor" || level === "master");
    case "medicine":
      return level === "medicine" || lic.indexOf("medicine") !== -1;
    case "law":
      return field === "law" && lic.indexOf("law") !== -1;
    case "bachelor-or-course":
      return higher || !!state.flags.portfolio;
    case "portfolio":
      return !!state.flags.portfolio || postSec;
    case "short-course":
      return !!state.flags.shortCourse || postSec;
    case "insurance":
      return lic.indexOf("insurance") !== -1;
    case "guide":
      return lic.indexOf("guide") !== -1;
    case "pilot":
      return lic.indexOf("pilot") !== -1;
    case "languages":
      return !!state.flags.cabin;
    case "car":
      return !!state.hasCar && lic.indexOf("drive") !== -1;
    case "motorcycle":
      return !!state.hasMotorcycle;
    case "capital":
      return numCash(state) >= (prof.capitalNeed || 0);
    case "property":
      return (state.holdings || []).some((h) => h.group === "property" && h.alive !== false);
    default:
      return false;
  }
}

function numCash(state) {
  const n = state && state.cash;
  return typeof n === "number" && Number.isFinite(n) ? n : 0;
}

export function regionOk(state, prof) {
  if (!prof || !prof.provinces || !prof.provinces.length) return true;
  return prof.provinces.indexOf(state.province) !== -1;
}

export function educationForGate(prof, field) {
  const base = {
    level: "secondary",
    field: field || "general",
    path: "placed",
    master: false,
  };
  if (!prof) return base;
  switch (prof.gate) {
    case "vocational":
      base.level = "vocational";
      break;
    case "bachelor":
    case "bachelor-or-course":
    case "portfolio":
    case "short-course":
      base.level = "bachelor";
      break;
    case "education":
      base.level = "bachelor";
      base.field = "education";
      break;
    case "nursing":
      base.level = "bachelor";
      base.field = "nursing";
      break;
    case "engineering":
      base.level = "bachelor";
      base.field = "engineering";
      break;
    case "medicine":
      base.level = "medicine";
      base.field = "medicine";
      break;
    case "law":
      base.level = "bachelor";
      base.field = "law";
      break;
    default:
      break;
  }
  return base;
}

export const PROVINCES = [
  { id: "bangkok", name: "Bangkok", blurb: "Wage floor 400 baht a day. Rooms and food cost the most." },
  { id: "chiang-mai", name: "Chiang Mai", blurb: "Wage floor 380 in the city. Rents sit between Bangkok and a small town." },
  { id: "east", name: "Eastern seaboard", blurb: "Chon Buri and the factory coast. Wage floor 400." },
  { id: "provincial", name: "Provincial town", blurb: "A modest town. Rooms are cheaper. The job list is shorter." },
  { id: "isan", name: "Isan town", blurb: "Lower costs, and rice country is close." },
  { id: "deep-south", name: "Deep south", blurb: "The 337-baht floor. Costs are lower with the wage." },
];

export const FAMILIES = [
  { id: "tight", name: "Tight household", blurb: "About 8,000 baht to start, and a parent who may need help.", cash: 8000, bonds: 58, health: 74, frail: true },
  { id: "ordinary", name: "Ordinary household", blurb: "About 60,000 baht to start.", cash: 60000, bonds: 64, health: 78, frail: false },
  { id: "comfortable", name: "Comfortable household", blurb: "About 350,000 baht to start. The habits still matter more than the gift.", cash: 350000, bonds: 72, health: 80, frail: false },
  { id: "shophouse", name: "Shophouse family", blurb: "You can sleep in the family shophouse. You do not own it yet. A ground floor can flood.", cash: 40000, bonds: 70, health: 76, frail: false },
];

export const EDUCATION_PATHS = [
  { id: "secondary", name: "Secondary school", blurb: "You can work now. The door opens onto trades, stalls, gigs, and the wage floor.", years: 2, doneByAge: 18, level: "secondary", cost: 0 },
  { id: "vocational", name: "Vocational diploma", blurb: "Por wor sor. Mechanic, the lower civil exam, and you earn sooner than a bachelor's.", years: 2, doneByAge: 20, level: "vocational", cost: 8000 },
  { id: "public-bachelor", name: "Public bachelor's", blurb: "Cheap and slow. It opens most salaried doors. Tuition is a public-university band.", years: 4, doneByAge: 22, level: "bachelor", cost: 18000 },
  { id: "private-bachelor", name: "Private bachelor's", blurb: "The same door as the public degree, and a much larger bill.", years: 4, doneByAge: 22, level: "bachelor", cost: 120000 },
  { id: "medicine", name: "Medicine", blurb: "Six years. The licence is the door to both doctor jobs. An online course never grants it.", years: 6, doneByAge: 24, level: "medicine", cost: 60000 },
];

export const FIELDS = [
  { id: "general", name: "General" },
  { id: "education", name: "Education" },
  { id: "nursing", name: "Nursing" },
  { id: "engineering", name: "Engineering" },
  { id: "accounting", name: "Accounting" },
  { id: "law", name: "Law" },
  { id: "design", name: "Design" },
  { id: "agriculture", name: "Agriculture" },
];
