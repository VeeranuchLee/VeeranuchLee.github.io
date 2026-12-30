import { num, roundBaht } from "./money.js?v=8d5ee62a1-20261230212356";

/**
 * Simplified Thai personal income tax for a 2026 household sim.
 * Brackets and the main allowances match the published 2026 schedule.
 * This is a teaching ledger, not a filing form: final withholding on
 * bank interest (15%) and Thai-company dividends (10%) stays outside
 * the return, which is the election a person may make.
 *
 * Employment expense is 50% of salary, capped at 100,000.
 * Assessable income is what remains after that expense (and after
 * treating simulated gig and rent figures as already net of their costs).
 */

export const BRACKETS = [
  { upTo: 150000, rate: 0 },
  { upTo: 300000, rate: 0.05 },
  { upTo: 500000, rate: 0.10 },
  { upTo: 750000, rate: 0.15 },
  { upTo: 1000000, rate: 0.20 },
  { upTo: 2000000, rate: 0.25 },
  { upTo: 5000000, rate: 0.30 },
  { upTo: Infinity, rate: 0.35 },
];

export const PERSONAL_ALLOWANCE = 60000;
export const SPOUSE_ALLOWANCE = 60000;
export const CHILD_ALLOWANCE = 30000;
export const LATER_CHILD_ALLOWANCE = 60000;
export const EMPLOYMENT_EXPENSE_CAP = 100000;
export const SSO_DEDUCTION_CAP = 10500;
export const MORTGAGE_INTEREST_CAP = 100000;
export const RETIREMENT_GROUP_CAP = 500000;
export const RETIREMENT_INCOME_FRACTION = 0.30;
export const PROVIDENT_SALARY_FRACTION = 0.15;

/** Annual Thai ESG deduction cap. 300,000 through 2026, then 100,000. */
export function esgCapForYear(calendarYear) {
  const year = num(calendarYear) || 2026;
  return year <= 2026 ? 300000 : 100000;
}

export function withholding(kind, amount, calendarYear) {
  const n = Math.max(0, num(amount));
  if (kind === "dividend") return roundBaht(n * 0.10);
  if (kind === "interest") return roundBaht(n * 0.15);
  if (kind === "crypto") {
    const year = num(calendarYear) || 2026;
    // Licensed-exchange gains are exempt for transfers from 2025 through 2029.
    if (year <= 2029) return 0;
    return roundBaht(n * 0.15);
  }
  return 0;
}

function childAllowance(children) {
  const list = Array.isArray(children) ? children : [];
  let total = 0;
  const lines = [];
  list.forEach((child, index) => {
    const born = typeof child === "number" ? child : num(child && child.bornYear);
    const amount = index === 0 ? CHILD_ALLOWANCE : (born >= 2018 ? LATER_CHILD_ALLOWANCE : CHILD_ALLOWANCE);
    total += amount;
    lines.push(amount);
  });
  return { total, lines };
}

/**
 * @param {object} input
 * @param {number} input.salary annual employment income (section 40(1))
 * @param {number} [input.business] independent net already after costs
 * @param {number} [input.rent] net rent already after modeled costs
 * @param {number} [input.propertyGain] gain on land, a private company, or a condo sale
 * @param {number} [input.ssoPaid]
 * @param {boolean} [input.spouseNoIncome]
 * @param {Array} [input.children]
 * @param {number} [input.mortgageInterest]
 * @param {number} [input.rmf]
 * @param {number} [input.providentEmployee]
 * @param {number} [input.gpfEmployee]
 * @param {number} [input.annuity]
 * @param {number} [input.thaiEsg]
 * @param {number} [input.calendarYear]
 */
export function computePit(input) {
  const src = input || {};
  const salary = Math.max(0, num(src.salary));
  const business = Math.max(0, num(src.business));
  const rent = Math.max(0, num(src.rent));
  const propertyGain = Math.max(0, num(src.propertyGain));
  const ssoPaid = Math.max(0, num(src.ssoPaid));
  const mortgage = Math.max(0, num(src.mortgageInterest));
  const rmf = Math.max(0, num(src.rmf));
  const provident = Math.max(0, num(src.providentEmployee));
  const gpf = Math.max(0, num(src.gpfEmployee));
  const annuity = Math.max(0, num(src.annuity));
  const thaiEsg = Math.max(0, num(src.thaiEsg));
  const year = num(src.calendarYear) || 2026;

  const employmentExpense = Math.min(salary * 0.5, EMPLOYMENT_EXPENSE_CAP);
  const employmentAfter = Math.max(0, salary - employmentExpense);
  const assessable = employmentAfter + business + rent + propertyGain;

  const personal = PERSONAL_ALLOWANCE;
  const spouseAllow = src.spouseNoIncome ? SPOUSE_ALLOWANCE : 0;
  const kids = childAllowance(src.children);
  const ssoDeduction = Math.min(ssoPaid, SSO_DEDUCTION_CAP);
  const mortgageDeduction = Math.min(mortgage, MORTGAGE_INTEREST_CAP);

  const retirementCap = Math.min(RETIREMENT_GROUP_CAP, RETIREMENT_INCOME_FRACTION * assessable);
  const gpfCounted = Math.min(gpf, retirementCap);
  const providentCapBySalary = PROVIDENT_SALARY_FRACTION * salary;
  const providentCounted = Math.min(provident, providentCapBySalary, Math.max(0, retirementCap - gpfCounted));
  let room = Math.max(0, retirementCap - gpfCounted - providentCounted);
  const annuityCounted = Math.min(annuity, room);
  room = Math.max(0, room - annuityCounted);
  const rmfCounted = Math.min(rmf, room);
  const retirement = gpfCounted + providentCounted + annuityCounted + rmfCounted;

  const esgCap = esgCapForYear(year);
  const esgCounted = Math.min(thaiEsg, esgCap, RETIREMENT_INCOME_FRACTION * assessable);

  let net = assessable - personal - spouseAllow - kids.total - ssoDeduction - mortgageDeduction - retirement - esgCounted;
  if (net < 0) net = 0;

  const brackets = [];
  let remaining = net;
  let cursor = 0;
  let rawTax = 0;
  for (let i = 0; i < BRACKETS.length; i += 1) {
    const band = BRACKETS[i];
    if (remaining <= 0) break;
    const width = band.upTo === Infinity ? remaining : Math.max(0, band.upTo - cursor);
    const slice = Math.min(remaining, width);
    const part = slice * band.rate;
    if (slice > 0) {
      brackets.push({
        from: cursor,
        to: cursor + slice,
        rate: band.rate,
        tax: part,
      });
      rawTax += part;
    }
    remaining -= slice;
    cursor += slice;
    if (band.upTo === Infinity) break;
  }
  const tax = roundBaht(rawTax);

  const f = (n) => Math.round(num(n)).toLocaleString("en-US");
  const formulas = [
    "Books mode — simplified 2026 personal income tax. Withholding that you elect as final stays off this return.",
    "Employment income " + f(salary) + " baht",
    "Employment expense deduction min(50% × " + f(salary) + ", 100,000) = " + f(employmentExpense) + " baht",
    "Employment after the expense deduction " + f(employmentAfter) + " baht",
    "Independent net (stall, farm, gig — already after costs, so no second deduction) " + f(business) + " baht",
    "Net rent after modeled costs " + f(rent) + " baht",
    "Taxable gain on land, a private company, or a sold room " + f(propertyGain) + " baht",
    "Assessable income " + f(assessable) + " baht",
    "Personal allowance 60,000 baht",
    (src.spouseNoIncome ? "Spouse with no income 60,000 baht" : "No spouse allowance"),
    "Children " + f(kids.total) + " baht (30,000 for the first, 60,000 for each later child born from 2018)",
    "Social Security deduction min(paid " + f(ssoPaid) + ", 10,500) = " + f(ssoDeduction) + " baht",
    "Home-loan interest min(" + f(mortgage) + ", 100,000) = " + f(mortgageDeduction) + " baht",
    "Retirement group min(30% of assessable, 500,000) counts " + f(retirement) + " baht. Inside that, provident and กบข employee contributions are capped, and the provident employee portion is also capped at 15% of salary. RMF counted " + f(rmfCounted) + " baht.",
    "Thai ESG min(30% of assessable, " + f(esgCap) + " in " + year + ") counts " + f(esgCounted) + " baht. The cap is 300,000 through 2026 and 100,000 from 2027.",
    "Net taxable income " + f(net) + " baht",
  ];
  brackets.forEach((line) => {
    formulas.push(
      f(line.from) + "–" + f(line.to) + " baht at " + (line.rate * 100) + "% = " + f(line.tax) + " baht"
    );
  });
  formulas.push("Tax for the year " + f(tax) + " baht");

  return {
    salary,
    business,
    rent,
    propertyGain,
    employmentExpense,
    employmentAfter,
    assessable,
    personal,
    spouseAllow,
    childAllow: kids.total,
    ssoDeduction,
    mortgageDeduction,
    retirement,
    gpfCounted,
    providentCounted,
    annuityCounted,
    rmfCounted,
    esgCounted,
    esgCap,
    netTaxable: net,
    tax,
    brackets,
    formulas,
  };
}
