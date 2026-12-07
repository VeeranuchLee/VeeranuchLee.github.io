/** Public surface for the UI and for tools/check-sim.mjs. The DOM stays outside sim/. */

export {
  createGame,
  registrationOpen,
  contractDecided,
  missedLine,
  setContract,
  hireStaff,
  dismissStaff,
  setSchemeTerms,
  buildOn,
  setPrice,
  setPolicy,
  takeLoan,
  resolveChoice,
  tickDay,
  runDays,
  runScenario,
  report,
  dischargeNow,
  holdTonight,
  toPlain,
  revive,
  queueCounts,
  calendarOf,
  bedCount,
  occupiedCount,
} from "./hospital.js";

export { RATES, LAG_DAYS, defaultPrices } from "./rates.js";
export { DISEASES, diseaseById } from "./diseases.js";
export { SCENARIOS, ROOM_TYPES, getScenario, PLOT_COUNT } from "./scenarios.js";
export { glossaryEntries, weekTotals } from "./glossary.js";
export {
  scoreLabel,
  occupancyRatio,
  alosOf,
  findNonFinite,
  payables,
  coverage,
  icuBedCount,
} from "./metrics.js";
export {
  dfSplit,
  visitorDayPay,
  schemeFee,
  nursingTargetHours,
  monthlyPayroll,
} from "./staff.js";
export {
  rosterMonthBasic,
  rosterChronicDrip,
  rosterChronicSettlementMonth,
  rosterHighCostPool,
  rosterHighCostAccrual,
  commonsAgeFactor,
  commonsIpd,
  covenantIpd,
  covenantDrugPay,
  composeSelfPay,
  badDebtRate,
  dueDay,
} from "./payers.js";
export {
  straightLineMonthly,
  maintenanceMonthly,
  leaseMonthly,
  noteMissedLease,
} from "./equipment.js";
export {
  addReceivable,
  collectDue,
  collectRows,
  freshBooks,
  agingGrid,
  openReceivableTotal,
} from "./ledger.js";
export { depreciateMachines, settleDoctors } from "./billing.js";
export { makeRng } from "./rng.js";
export { money } from "./money.js";
export { EVENT_DEFS, eventDef } from "./events.js";
export { pickInpatientCase } from "./diseases.js";
