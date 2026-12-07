/**
 * Twenty-five instruments. Means are Household-mode teaching numbers for late 2026,
 * not a forecast. Markets.js applies gentle / household / storm paths on top.
 */

export const INSTRUMENT_FIELDS = [
  "id", "name", "blurb",
  "yieldAnnual", "mean", "vol", "ter", "spread",
  "tax", "gainTax", "anchor", "valueModel",
  "tradable", "hazard", "group",
];

function inst(partial) {
  return Object.assign({
    yieldAnnual: 0,
    mean: 0,
    vol: 0,
    ter: 0,
    spread: 0,
    tax: "none",
    gainTax: "none",
    anchor: 100,
    valueModel: "price",
    tradable: true,
    hazard: false,
    group: "fund",
    lockYears: 0,
    minBuy: 1000,
  }, partial);
}

export const INSTRUMENTS = [
  inst({
    id: "savings",
    name: "Big-bank savings",
    blurb: "About 0.25% a year in late 2026. Interest is withheld at 15%, and you may treat that as final.",
    yieldAnnual: 0.0025, mean: 0.0025, vol: 0.0004, tax: "interest15",
    anchor: 1, valueModel: "cash", group: "deposit", minBuy: 500,
  }),
  inst({
    id: "fixed-deposit",
    name: "12-month fixed deposit",
    blurb: "About 0.8% a year, locked for twelve months. Breaking it early forfeits the interest. Withholding is 15%.",
    yieldAnnual: 0.008, mean: 0.008, vol: 0.0003, tax: "interest15",
    anchor: 1, valueModel: "cash", group: "deposit", lockYears: 1, minBuy: 10000,
  }),
  inst({
    id: "tbill",
    name: "Treasury bills",
    blurb: "Six to twelve months, about 1.0–1.2%. Very little price movement. Interest withholding is 15%.",
    yieldAnnual: 0.011, mean: 0.011, vol: 0.004, tax: "interest15",
    group: "bond",
  }),
  inst({
    id: "gov-bond",
    name: "10-year government bond",
    blurb: "A coupon near 2%. The price moves if you sell before the end. Coupons are withheld at 15%.",
    yieldAnnual: 0.02, mean: 0.0, vol: 0.04, tax: "interest15",
    group: "bond", minBuy: 10000,
  }),
  inst({
    id: "mmf",
    name: "Money-market fund",
    blurb: "Near the policy rate, which was 1.00% in late 2026, after a fund expense near 0.2%.",
    yieldAnnual: 0.01, mean: 0.0, vol: 0.005, ter: 0.002, tax: "interest15",
    group: "fund",
  }),
  inst({
    id: "bond-fund",
    name: "Thai bond fund",
    blurb: "A mix of Thai bonds, about 2% before a fund expense near 0.4%. The price can dip.",
    yieldAnnual: 0.02, mean: 0.0, vol: 0.04, ter: 0.004, tax: "interest15",
    group: "fund",
  }),
  inst({
    id: "set-fund",
    name: "Thai stock index fund",
    blurb: "The main Bangkok stock index. Household mode uses about 3.6% a year total return and 15% volatility, with an occasional crash. A decade of prices can be flat. Listed gains are exempt for an individual. Distributions can carry 10% dividend withholding. Fund expense about 0.8%.",
    yieldAnnual: 0.037, mean: 0.036, vol: 0.15, ter: 0.008, tax: "dividend10", gainTax: "exempt",
    group: "equity",
  }),
  inst({
    id: "dividend-fund",
    name: "High-dividend fund",
    blurb: "Cash yield near 5%. The price can still fall for years. Same tax shape as the index fund: exempt listed gains, 10% on distributions. Volatility about 14%.",
    yieldAnnual: 0.05, mean: 0.036, vol: 0.14, ter: 0.008, tax: "dividend10", gainTax: "exempt",
    group: "equity",
  }),
  inst({
    id: "global-fund",
    name: "Global equity fund",
    blurb: "A textbook mean near 7% in foreign currency, volatility about 15%, and the baht can add or subtract about 8%. Fund expense near 1%.",
    yieldAnnual: 0.015, mean: 0.07, vol: 0.15, ter: 0.01, tax: "dividend10", gainTax: "exempt",
    group: "equity",
  }),
  inst({
    id: "thai-esg",
    name: "Thai ESG fund",
    blurb: "A Thai share-and-bond mix with a tax deduction. Through 2026 the cap is 30% of income up to 300,000, held five years. From 2027 the published cap steps down to 100,000. Locked units stay locked.",
    yieldAnnual: 0.028, mean: 0.036, vol: 0.12, ter: 0.008, tax: "dividend10", gainTax: "exempt",
    group: "wrapper", lockYears: 5, minBuy: 5000,
  }),
  inst({
    id: "rmf",
    name: "RMF",
    blurb: "A retirement mutual fund. Up to 30% of income inside the 500,000 retirement group, which also holds provident contributions, กบข, and annuity premiums. Hold at least five years and to age 55.",
    yieldAnnual: 0.02, mean: 0.04, vol: 0.08, ter: 0.008, tax: "dividend10", gainTax: "exempt",
    group: "wrapper", lockYears: 5, minBuy: 5000,
  }),
  inst({
    id: "gold-bar",
    name: "Gold bar",
    blurb: "No yield. A teaching mean of about 4% nominal, volatility about 15%. The late-2026 anchor is about 61,000 baht per baht-weight (15.244 g, 96.5% gold). The shop spread is about 1–2%.",
    yieldAnnual: 0, mean: 0.04, vol: 0.15, spread: 0.015, tax: "none",
    anchor: 61000, group: "gold", minBuy: 1,
  }),
  inst({
    id: "gold-ornament",
    name: "Gold ornament",
    blurb: "The same metal, and a 5–10% spread. Easy to sell in a family emergency, and a poor thing to trade.",
    yieldAnnual: 0, mean: 0.04, vol: 0.15, spread: 0.08, tax: "none",
    anchor: 61000, group: "gold", minBuy: 1,
  }),
  inst({
    id: "crypto-coin",
    name: "Coin on a licensed Thai exchange",
    blurb: "No fair mean. Volatility about 70%: years of −60% and +100% both happen. Gains on a licensed Thai exchange are exempt through 2029, then 15% withholding. This is a survival-size holding, not a plan.",
    yieldAnnual: 0, mean: 0, vol: 0.70, tax: "crypto-window", gainTax: "crypto-window",
    anchor: 100, group: "crypto", minBuy: 1000,
  }),
  inst({
    id: "fx-deposit",
    name: "Foreign-currency deposit",
    blurb: "A foreign rate minus a spread, plus the baht. Interest is withheld at 15%. The currency move is the real swing.",
    yieldAnnual: 0.015, mean: 0, vol: 0.08, tax: "interest15",
    anchor: 1, valueModel: "cash", group: "deposit", minBuy: 10000,
  }),
  inst({
    id: "bkk-condo",
    name: "Bangkok condo index",
    blurb: "Late 2026 asking prices near 182,000 baht a square metre and rents near 700 a square metre. Gross yield near 4.4%, net often 3–4% after fees, vacancy, and tax. Price drift is slow. Whole rooms are bought on the deals board.",
    yieldAnnual: 0.044, mean: 0.01, vol: 0.06, tax: "rent",
    anchor: 182000, valueModel: "index", tradable: false, group: "property",
  }),
  inst({
    id: "cm-condo",
    name: "Chiang Mai condo index",
    blurb: "Asking rents on a one-bed often 10,000–28,000. Gross-yield talk of 5–8% meets vacancy, and prices can sit still for years.",
    yieldAnnual: 0.06, mean: 0.005, vol: 0.07, tax: "rent",
    anchor: 90000, valueModel: "index", tradable: false, group: "property",
  }),
  inst({
    id: "upcountry-land",
    name: "Upcountry land",
    blurb: "No rent. The price jumps in lumps, or it does not. Title risk and a long wait to sell. A gain is not exempt.",
    yieldAnnual: 0, mean: 0.02, vol: 0.18, tax: "none", gainTax: "taxable",
    anchor: 100, valueModel: "index", tradable: false, group: "property",
  }),
  inst({
    id: "let-house",
    name: "Let house",
    blurb: "Net yield often under a condo, and tenants wear the place out. Maintenance is the quiet bill.",
    yieldAnnual: 0.035, mean: 0.005, vol: 0.06, tax: "rent",
    anchor: 100, valueModel: "index", tradable: false, group: "property",
  }),
  inst({
    id: "shophouse",
    name: "Shophouse",
    blurb: "Gross 6–9% when the tenant trades. Tenant failure and a flooded ground floor are the risks. Management takes time unless you pay an agent.",
    yieldAnnual: 0.075, mean: 0.01, vol: 0.08, tax: "rent",
    anchor: 100, valueModel: "index", tradable: false, group: "property",
  }),
  inst({
    id: "prop-fund",
    name: "Listed property fund",
    blurb: "Cash yield about 5–7%, volatility about 12%. You can sell it. Fees sit inside the yield.",
    yieldAnnual: 0.06, mean: 0.0, vol: 0.12, ter: 0.005, tax: "dividend10", gainTax: "exempt",
    group: "fund",
  }),
  inst({
    id: "cafe-equity",
    name: "Cafe equity",
    blurb: "Profit after wages, or a loss. If your time is the labour, it is a job. A hired manager makes it passive at a thinner margin.",
    yieldAnnual: 0, mean: 0, vol: 0.4, tax: "business",
    anchor: 100, valueModel: "business", tradable: false, group: "business",
  }),
  inst({
    id: "franchise-unit",
    name: "Franchise unit",
    blurb: "After royalty and marketing. The upfront is the story: about 0.8–3 million. Site quality is a hidden roll.",
    yieldAnnual: 0, mean: 0, vol: 0.35, tax: "business",
    anchor: 100, valueModel: "business", tradable: false, group: "business",
  }),
  inst({
    id: "provident",
    name: "Provident fund or กบข",
    blurb: "A balanced mix, teaching mean about 4%, plus the match. Locked toward retirement. The match is the point. กบข member rates here are provisional: 3% from you and 3% from the employer.",
    yieldAnnual: 0.015, mean: 0.04, vol: 0.06, tax: "none",
    anchor: 1, valueModel: "cash", tradable: false, group: "pension",
  }),
  inst({
    id: "guaranteed-note",
    name: "“Guaranteed monthly” note",
    blurb: "Advertised at 2–5% a month. That is a hazard, not an instrument. It may pay once or twice, then the money is gone. It never counts as passive income.",
    yieldAnnual: 0, mean: -1, vol: 0, tax: "none",
    anchor: 1, valueModel: "cash", tradable: false, hazard: true, group: "hazard",
  }),
];

export function instrumentById(id) {
  for (let i = 0; i < INSTRUMENTS.length; i += 1) {
    if (INSTRUMENTS[i].id === id) return INSTRUMENTS[i];
  }
  return null;
}
