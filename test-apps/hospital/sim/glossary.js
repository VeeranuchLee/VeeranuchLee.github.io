import { occupancyRatio, alosOf } from "./metrics.js";
import { openReceivableTotal } from "./ledger.js";
import { money } from "./money.js";

export function weekTotals(state) {
  const rows = state.trail.slice(-7);
  const acc = {
    df: 0,
    capitation: 0,
    adj: 0,
    adjN: 0,
    patientDays: 0,
    bedDays: 0,
    discharges: 0,
    nights: 0,
    readmissions: 0,
    depreciation: 0,
    days: rows.length,
  };
  for (const r of rows) {
    acc.df += r.df || 0;
    acc.capitation += r.capitation || 0;
    acc.adj += r.adj || 0;
    acc.adjN += r.adjN || 0;
    acc.patientDays += r.patientDays || 0;
    acc.bedDays += r.bedDays || 0;
    acc.discharges += r.discharges || 0;
    acc.nights += r.nights || 0;
    acc.readmissions += r.readmissions || 0;
    acc.depreciation += r.depreciation || 0;
  }
  return acc;
}

/** Eight words. One sentence each, and one number from this hospital's own week. */
export function glossaryEntries(state) {
  const w = weekTotals(state);
  const occ = w.bedDays > 0 ? (w.patientDays / w.bedDays) * 100 : occupancyRatio(state) * 100;
  const stay = w.discharges > 0 ? w.nights / w.discharges : alosOf(state);
  const adj = w.adjN > 0 ? w.adj / w.adjN : 0;
  return [
    {
      term: "DF",
      sentence: "The doctor fee is its own line on the bill. The hospital collects it, then pays the doctor their share.",
      value: money(w.df),
      unit: "S billed this week",
    },
    {
      term: "Capitation",
      sentence: "A fixed sum per registered person for the year, earned whether they walk in or not. The cash for it arrives in advance.",
      value: money(w.capitation),
      unit: "S earned this week",
    },
    {
      term: "AdjRW",
      sentence: "Adjusted relative weight. The roster pays the expensive-case rate only when this number is 2 or more.",
      value: money(adj),
      unit: "mean weight this week",
    },
    {
      term: "Occupancy",
      sentence: "Patient-days divided by beds times days. Near 82% is the sweet band. Five days above 90% and emergencies are turned away.",
      value: money(occ),
      unit: "% this week",
    },
    {
      term: "Average stay",
      sentence: "Inpatient nights divided by inpatient discharges. Sending people home early shortens it and invites them back.",
      value: money(stay),
      unit: "days this week",
    },
    {
      term: "Receivable",
      sentence: "Money the statement has already earned that the cash book has not yet received.",
      value: openReceivableTotal(state),
      unit: "S still to arrive",
    },
    {
      term: "Depreciation",
      sentence: "A machine's price spread in a straight line over 8 years. It is an expense on the statement even when no cash moves.",
      value: money(w.depreciation),
      unit: "S this week",
    },
    {
      term: "Readmission",
      sentence: "A return within 30 days. Early discharge and a short nursing roster push the number up.",
      value: w.readmissions,
      unit: "returns this week",
    },
  ];
}
