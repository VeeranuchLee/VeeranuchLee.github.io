/**
 * Rate card for Mallow General.
 * Figures taken from hospital-app/DESIGN-RESEARCH.md keep the researched values.
 * Keys under `design` are choices the research did not pin to a single tariff.
 */
export const RATES = {
  roster: {
    capitationYear: 1808,
    chronicYear: 453,
    chronicDripShare: 0.7,
    highCost: 12000,
    highCostCut: 8000,
    highMinAdj: 2,
    poolPerHead: 746,
  },
  commons: {
    opdYear: 1390,
    ipdPerAdj: 8350,
    dialysisSession: 3500,
  },
  covenant: {
    drugFactor: 1.22,
    ipdByTier: { 1: 7000, 2: 10000, 3: 13000 },
    clawbackShare: 0.12,
    tariff: { low: 350, mid: 900, high: 1800, "very-high": 4000 },
  },
  cover: {
    preAuth: 15000,
    deny: 0.08,
    overturn: 0.5,
  },
  self: {
    room: 4500,
    consult: 800,
    df: 600,
    markup: 0.7,
    deposit: 0.3,
    badWithDeposit: 0.02,
    badWithout: 0.09,
  },
  df: {
    standardHospitalCut: 15,
    famousHospitalCut: 8,
    schemeVisit: 400,
    schemeDay: 1200,
    halfDay: 3200,
    theatreExtra: 4000,
    icuExtra: 2000,
  },
  equip: {
    ct: 6000000,
    mri: 20000000,
    years: 8,
    maintainPct: 8,
    ctScan: 400,
    mriScan: 900,
    leasePremiumPct: 115,
  },
  nurse: {
    ordinaryHours: 6,
    specialHours: 6,
    icuHours: 12,
    // An 8-hour shift on about 22 days a month, averaged over every calendar day.
    rnDayHours: 6,
    aideDayHours: 3,
  },
  // Design figures. The research gives cost shares, not a tariff: wages are the biggest
  // block, materials next. These keep a well-run house near a thin single-digit margin.
  cost: {
    patientDay: 650, // food, linen, consumables for one inpatient night
    visit: 120, // consumables for one outpatient visit
    adminMonth: 60000, // front office, insurance, the lights in the corridor
    upkeep: { clinic: 40000, ward: 50000, icu: 80000, theatre: 90000, lab: 35000, ct: 25000, mri: 45000, waiting: 8000, records: 10000 },
    buildingYears: 20,
    // A registered member you turn away is seen elsewhere, and the scheme deducts
    // that bill from you. 9,600 per AdjRW is the out-of-area inpatient rate in the research.
    referVisit: 700,
    referPerAdj: 9600,
  },
  doctor: {
    salariedContacts: 40, // patients one full-time doctor can see in a day
    visitorContacts: 24, // a visitor's session day
    boredContacts: 12,
  },
  flow: {
    // About 0.09 admissions and 3 outpatient visits per roster member a year;
    // commons is older and sicker. A heavier chronic index raises both.
    rosterAdmitPerPerson: 0.00025,
    commonsAdmitPerPerson: 0.00035,
    rosterVisitPerPerson: 0.0083,
    commonsVisitPerPerson: 0.0095,
    clinicPerAdmit: 1.7,
    sweet: 0.82,
    divertLine: 0.9,
    divertDays: 5,
  },
  pay: {
    hospitalist: 85000,
    hybridGuarantee: 48000,
    aide: 16000,
    radiographer: 34000,
    pharmacist: 36000,
    clerk: 18000,
    supportPerBed: 6000, // cooks, cleaners, porters: wages that scale with beds, not with the roster you choose
  },
  loan: { annualPct: 8, months: 12 },
  timing: {
    payrollFailDays: 30,
    wholesalerDays: 45,
    dfWalkDays: 14,
    monthDays: 30,
    yearDays: 360,
  },
};

export const LAG_DAYS = {
  "roster-high": 60,
  "commons-ipd": 75,
  "commons-dialysis": 75,
  covenant: 45,
  cover: 40,
  self: 0,
};

export function defaultPrices() {
  return {
    roomPerNight: RATES.self.room,
    consultHospital: RATES.self.consult,
    consultDF: RATES.self.df,
    drugMarkup: RATES.self.markup,
    deposit: RATES.self.deposit,
    ct: 12000,
    mri: 28000,
    roomCap: 3000,
    coverDiscount: 0.18,
  };
}
