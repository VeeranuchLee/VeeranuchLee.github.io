import { num, roundBaht } from "./money.js?v=8d5ee62a1-20261230212356";

/**
 * Social Security from 1 January 2026: the wage base tops out at 17,500 baht,
 * the employee pays 5%, and the contribution is therefore at most 875 baht a month.
 * The income-tax deduction for those contributions is capped at 10,500 a year
 * (see tax.js). Civil servants in this sim are on CSMBS and กบข, not SSO.
 *
 * Old-age pension: after 180 months, 20% of the average capped wage of the last
 * 60 months, plus 1.5 percentage points for each further year of contributions.
 * The extra step is the Social Security Act schedule; the design note's
 * "about 20%" is the 15-year floor.
 */

export const SSO_WAGE_CAP = 17500;
export const SSO_RATE = 0.05;
export const SSO_MONTHLY_CAP = 875;
export const SSO_ANNUAL_DEDUCTION_CAP = 10500;
export const PENSION_MONTHS = 180;

/** Provisional กบข / provident rates until a current pamphlet replaces them. */
export const GPF_EMPLOYEE_RATE = 0.03;
export const GPF_MATCH_RATE = 0.03;

export function ssoMonthlyContribution(monthlyWage) {
  const wage = num(monthlyWage);
  if (wage <= 0) return 0;
  const base = Math.min(wage, SSO_WAGE_CAP);
  return Math.min(SSO_MONTHLY_CAP, roundBaht(base * SSO_RATE));
}

export function average(values) {
  if (!values || !values.length) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += num(values[i]);
  return sum / values.length;
}

export function ssoPensionMonthly(cappedMonthlyWages) {
  const history = Array.isArray(cappedMonthlyWages) ? cappedMonthlyWages : [];
  if (history.length < PENSION_MONTHS) return 0;
  const last60 = history.slice(-60);
  const avg = average(last60);
  const years = Math.floor(history.length / 12);
  const rate = 0.20 + Math.max(0, years - 15) * 0.015;
  return roundBaht(avg * rate);
}

/**
 * Civil-service pension ≈ years of service × average salary of the last 60 months / 50.
 * Capped at 70% of that average. From 10 to 25 years: a one-off gratuity of last
 * monthly salary × years. Under 10 years: nothing beyond the กบข balance.
 */
export function civilPension(monthlySalaries) {
  const history = Array.isArray(monthlySalaries) ? monthlySalaries : [];
  const years = history.length / 12;
  if (years <= 0) return { monthly: 0, gratuity: 0, years: 0 };
  const last60 = history.slice(-60);
  const avg = average(last60);
  const last = num(history[history.length - 1]);
  if (years >= 25) {
    // The pension is capped at 70% of that average.
    return { monthly: roundBaht(Math.min(years * avg / 50, avg * 0.7)), gratuity: 0, years };
  }
  if (years >= 10) {
    return { monthly: 0, gratuity: roundBaht(last * years), years };
  }
  // Under ten years of service there is no state gratuity; the กบข balance is what leaves with you.
  return { monthly: 0, gratuity: 0, years };
}
