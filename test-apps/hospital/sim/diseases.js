/** Twenty fictional illnesses. Weights are a design mix so a typical admission stays about 3.8 days. */
export const TIER_DRUG_NIGHT = { low: 120, mid: 280, high: 640, "very-high": 1800 };
export const TIER_DRUG_VISIT = { low: 40, mid: 90, high: 180, "very-high": 420 };

export const DISEASES = [
  { id: "copper-cough", name: "Copper Cough", ward: "Medicine", path: "Exam; film if fever reaches day 3", stay: 4, admitWeight: 3, clinicWeight: 10, adjrw: 0.4, tier: "low", special: true, isolation: true, scanner: "film" },
  { id: "paper-skin", name: "Paper Skin", ward: "Skin", path: "Scrape, cream; biopsy if flagged", stay: 1, admitWeight: 1, clinicWeight: 8, adjrw: 0.3, tier: "low" },
  { id: "orbit-ear", name: "Orbit Ear", ward: "ENT", path: "Booth, then a day procedure", stay: 1, admitWeight: 1, clinicWeight: 6, adjrw: 0.5, tier: "low", theatreMin: 30 },
  { id: "lantern-lung", name: "Lantern Lung", ward: "Chest", path: "Film, gases, oxygen", stay: 3, admitWeight: 8, clinicWeight: 4, adjrw: 0.8, tier: "mid", scanner: "film" },
  { id: "ink-liver", name: "Ink Liver", ward: "Medicine", path: "Labs, ultrasound", stay: 4, admitWeight: 8, clinicWeight: 3, adjrw: 0.9, tier: "mid" },
  { id: "hollow-hunger", name: "Hollow Hunger", ward: "Endocrine", path: "Panel, consult", stay: 4, admitWeight: 6, clinicWeight: 4, adjrw: 0.9, tier: "mid" },
  { id: "tide-fever", name: "Tide Fever", ward: "Infection", path: "Culture, isolation, drip", stay: 5, admitWeight: 6, clinicWeight: 2, adjrw: 1.1, tier: "mid", special: true, isolation: true },
  { id: "clockwound", name: "Clockwound", ward: "Theatre", path: "Explore and close", stay: 2, admitWeight: 2, clinicWeight: 1, adjrw: 1.2, tier: "mid", theatreMin: 80 },
  { id: "glassbone-fever", name: "Glassbone Fever", ward: "Bones", path: "Films, infusion, observe", stay: 5, admitWeight: 6, clinicWeight: 2, adjrw: 1.3, tier: "mid", scanner: "film" },
  { id: "glimmer-blues", name: "Glimmer Blues", ward: "Mind", path: "Consult, a quiet room; rushing it fails", stay: 5, admitWeight: 4, clinicWeight: 3, adjrw: 0.7, tier: "mid", special: true, rushFails: true },
  { id: "kite-fracture", name: "Kite Fracture", ward: "Bones / theatre", path: "Films, fixation", stay: 3, admitWeight: 5, clinicWeight: 2, adjrw: 1.6, tier: "high", theatreMin: 100, scanner: "film" },
  { id: "ash-cradle", name: "Ash Cradle", ward: "Birth", path: "Antenatal visits, a delivery package", stay: 2, admitWeight: 2, clinicWeight: 2, adjrw: 1.3, tier: "high", special: true },
  { id: "echo-heart", name: "Echo Heart", ward: "Heart", path: "ECG, echo, ward or CCU", stay: 4, admitWeight: 5, clinicWeight: 2, adjrw: 1.8, tier: "high", special: true },
  { id: "second-pulse", name: "Second Pulse", ward: "Heart", path: "ECG, drugs or an ablation slot", stay: 2, admitWeight: 1, clinicWeight: 2, adjrw: 2.0, tier: "high", special: true, theatreMin: 40 },
  { id: "moth-memory", name: "Moth Memory", ward: "Brain", path: "CT or MRI, then observe", stay: 3, admitWeight: 4, clinicWeight: 1, adjrw: 1.5, tier: "high", scanner: "ct" },
  { id: "borrowers-spine", name: "Borrower's Spine", ward: "Brain / bones", path: "MRI, brace or theatre", stay: 4, admitWeight: 1, clinicWeight: 1, adjrw: 2.1, tier: "high", scanner: "mri", theatreMin: 120 },
  { id: "quiet-blood", name: "Quiet Blood", ward: "Blood", path: "Panel, clotting factors", stay: 6, admitWeight: 1, clinicWeight: 1, adjrw: 2.2, tier: "high" },
  { id: "starsalt-kidneys", name: "Starsalt Kidneys", ward: "Kidneys", path: "Labs, fluids, a dialysis slot; then chronic visits", stay: 1, admitWeight: 1, clinicWeight: 3, adjrw: 3.0, tier: "high", dialysis: 1 },
  { id: "seedling-sepsis", name: "Seedling Sepsis", ward: "Ward / ICU", path: "Cultures, drip, two ICU days", stay: 6, admitWeight: 1, clinicWeight: 1, adjrw: 2.4, tier: "high", icuDays: 2 },
  { id: "velvet-shock", name: "Velvet Shock", ward: "ER / ICU", path: "Resuscitate, two ICU days, step-down", stay: 5, admitWeight: 0, clinicWeight: 0, adjrw: 4.0, tier: "very-high", icuDays: 2 },
];

const BY_ID = new Map(DISEASES.map((d) => [d.id, d]));

export function diseaseById(id) {
  return BY_ID.get(id) || null;
}

function weighted(rng, key) {
  let total = 0;
  for (const d of DISEASES) total += d[key] || 0;
  if (!(total > 0)) return DISEASES[0];
  let roll = rng.next() * total;
  for (const d of DISEASES) {
    roll -= d[key] || 0;
    if (roll <= 0) return d;
  }
  return DISEASES[DISEASES.length - 1];
}

export function pickInpatientCase(rng) {
  const disease = weighted(rng, "admitWeight");
  return { disease, stay: disease.stay };
}

export function pickClinicCase(rng) {
  return weighted(rng, "clinicWeight");
}

export function tierDrugNight(tier) {
  return TIER_DRUG_NIGHT[tier] ?? TIER_DRUG_NIGHT.mid;
}

export function tierDrugVisit(tier) {
  return TIER_DRUG_VISIT[tier] ?? TIER_DRUG_VISIT.low;
}
