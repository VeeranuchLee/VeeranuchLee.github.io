import { RATES } from "./rates.js";
import { money, pctOf } from "./money.js";

/**
 * Hospital cut is 15% (the doctor keeps 85%).
 * A famous name bargains the hospital cut down to 8%.
 * dfSplit(40000) → doctor 34,000, hospital 6,000.
 */
export function dfSplit(amount, opts = {}) {
  const cutPct = opts.famous ? RATES.df.famousHospitalCut : RATES.df.standardHospitalCut;
  const hospital = pctOf(amount, cutPct);
  const doctor = money(amount - hospital);
  return { cutPct, hospital, doctor };
}

/**
 * Half-day guarantee of 3,200 is absorbed when the doctor's own DF that day is higher.
 * It is not stacked on top.
 */
export function visitorDayPay({ famous = false, privateDf = 0, schemeDf = 0, guarantee = false } = {}) {
  const split = dfSplit(privateDf, { famous });
  const doctorFromFees = money(split.doctor + (schemeDf || 0));
  if (guarantee) {
    const doctor = Math.max(RATES.df.halfDay, doctorFromFees);
    return {
      doctor: money(doctor),
      hospital: split.hospital,
      absorbed: doctor > doctorFromFees,
    };
  }
  return { doctor: doctorFromFees, hospital: split.hospital, absorbed: false };
}

export function schemeFee({ admitted, nights, visits = 1 }) {
  if (admitted) return RATES.df.schemeDay * Math.max(1, nights || 1);
  return RATES.df.schemeVisit * Math.max(1, visits || 1);
}

/**
 * Special ward 1:4 and the tertiary 6 hours per patient-day are the same arithmetic
 * (three 8-hour shifts). ICU 1:2 is 12 hours. Theatre counts 2 nurses for the minutes it runs.
 */
export function nursingTargetHours({
  ordinaryDays = 0,
  specialDays = 0,
  icuDays = 0,
  theatreMinutes = 0,
} = {}) {
  const theatreHours = (theatreMinutes / 60) * 2;
  return (
    ordinaryDays * RATES.nurse.ordinaryHours +
    specialDays * RATES.nurse.specialHours +
    icuDays * RATES.nurse.icuHours +
    theatreHours
  );
}

export function staffingShortfall(availableHours, targetHours) {
  if (!(targetHours > 0)) return 0;
  return Math.max(0, 1 - availableHours / targetHours);
}

export function readmitChance({ short = 0, early = false, rushed = false } = {}) {
  let p = 0.04 + short * 0.12;
  if (early) p += 0.3;
  if (rushed) p += 0.25;
  return Math.min(0.85, p);
}

export function infectionChance(short = 0) {
  return Math.min(0.4, 0.003 + short * 0.03);
}

export function availableNursingHours(staff) {
  let hours = 0;
  for (const s of staff) {
    if (s.role === "rn") hours += RATES.nurse.rnDayHours;
    else if (s.role === "aide") hours += RATES.nurse.aideDayHours;
  }
  return hours;
}

export function onDuty(doc, day) {
  if (!doc || doc.payMode !== "df") return true;
  const sessions = doc.sessions || 3;
  const days = [0, 2, 4, 1, 3, 5, 6].slice(0, sessions);
  return days.includes(day % 7);
}

export function acceptsPayer(doc, payer) {
  if (!doc) return false;
  if (doc.payMode === "salary" || doc.payMode === "hybrid") return true;
  if (payer === "self" || payer === "cover" || payer === "covenant") return true;
  return !!(doc.schemeFee || doc.halfDayGuarantee);
}

export function isDoctor(doc) {
  return !!doc && (doc.role === "hospitalist" || doc.role === "visitor");
}

export function monthlyPayroll(staff, rnSalary) {
  let total = 0;
  for (const s of staff) {
    if (s.payMode === "df") continue;
    if (s.payMode === "hybrid") continue;
    if (s.role === "rn") total += rnSalary;
    else total += s.salary || 0;
  }
  return total;
}
