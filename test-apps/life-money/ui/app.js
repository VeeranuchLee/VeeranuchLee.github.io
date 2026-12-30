import { baht, esc, percent, plain } from "./format.js?v=8d5ee62a1-20261230212356";
import { RATE, dress, inDollars, setDollars, shown } from "./currency.js?v=8d5ee62a1-20261230212356";
import { playClick, setSound } from "./audio.js?v=8d5ee62a1-20261230212356";
import { drawSparkline } from "./charts.js?v=8d5ee62a1-20261230212356";
import {
  HUSTLES,
  acceptDeal,
  openDeals,
  acknowledgeYear,
  addChild,
  balanceSheet,
  buyInstrument,
  buyVehicle,
  chooseEvent,
  closeBook,
  createLife,
  declineDeal,
  employ,
  endingReport,
  gateView,
  holdingValue,
  listOpenings,
  moveProvince,
  holdingsValue,
  netWorth,
  openYear,
  planPreview,
  plateFor,
  portraitFor,
  quitJob,
  quoteBuy,
  quoteSell,
  resolveQuarter,
  resolveYear,
  sellHolding,
  setDebtPolicy,
  setHealthPoints,
  setHelmet,
  setHousingTier,
  setSpendStyle,
  setSweepTarget,
  setHustle,
  setPartner,
  setPolicy,
  setSchoolTier,
  setVenture,
  startTraining,
  takeHandshake,
  takeTitleLoan,
  timeReport,
} from "../sim/engine.js?v=8d5ee62a1-20261230212356";
import { dealById } from "../sim/deals.js?v=8d5ee62a1-20261230212356";
import { eventById } from "../sim/events.js?v=8d5ee62a1-20261230212356";
import { INSTRUMENTS, instrumentById } from "../sim/instruments.js?v=8d5ee62a1-20261230212356";
import { formatMultiple, quoteFlat } from "../sim/loans.js?v=8d5ee62a1-20261230212356";
import { inflation } from "../sim/money.js?v=8d5ee62a1-20261230212356";
import {
  EDUCATION_PATHS,
  FAMILIES,
  FIELDS,
  PROVINCES,
  professionById,
} from "../sim/professions.js?v=8d5ee62a1-20261230212356";
import { deserialize, serialize } from "../sim/saves.js?v=8d5ee62a1-20261230212356";
import { SPEND_STYLES } from "../sim/costs.js?v=8d5ee62a1-20261230212356";

const SAVE_KEY = "baht-life-save-v1";

const GROUP_LABEL = {
  deposit: "Cash and deposits",
  bond: "Government paper",
  fund: "Funds",
  equity: "Share funds",
  wrapper: "Tax wrappers",
  gold: "Gold",
  crypto: "A licensed Thai exchange",
  property: "Property indexes",
  business: "Businesses",
  pension: "Retirement accounts",
  hazard: "A card that is not an investment",
};

let life = null;
let screen = "title";
let tab = "card";
let pending = null;
let toastTimer = 0;

function $(id) {
  return document.getElementById(id);
}

function toast(message) {
  const el = $("toast");
  if (!el) return;
  el.textContent = shown(message || "");
  el.hidden = !message;
  window.clearTimeout(toastTimer);
  if (message) toastTimer = window.setTimeout(function () { el.hidden = true; }, 4200);
}

function persist() {
  if (!life) return;
  try { localStorage.setItem(SAVE_KEY, serialize(life)); } catch (err) { /* private mode */ }
}

function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return deserialize(raw);
  } catch (err) {
    return null;
  }
}

function booksOn() {
  const btn = $("books-btn");
  return !!(btn && btn.getAttribute("aria-pressed") === "true");
}

function setBooksPressed(on) {
  const btn = $("books-btn");
  if (!btn) return;
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  btn.setAttribute("aria-label", on ? "Books mode on" : "Books mode off");
}

function showCurrency() {
  const btn = $("currency-btn"), on = inDollars();
  if (!btn) return;
  btn.classList.toggle("is-usd", on);
  btn.setAttribute("aria-label", on ? "Money is in dollars. Change to baht" : "Money is in baht. Change to dollars");
}

function valueOf(id) {
  const el = $(id);
  return el ? el.value : "";
}

function byId(list, id) {
  for (let i = 0; i < list.length; i += 1) if (list[i].id === id) return list[i];
  return null;
}

function provinceName(id) {
  const row = byId(PROVINCES, id);
  return row ? row.name : id;
}

function jobName() {
  if (!life || !life.job) return "No job yet";
  const prof = professionById(life.job.id);
  return prof ? prof.name : "Work";
}

function choiceBtn(act, pairs, label, detail) {
  let attrs = "type=\"button\" class=\"choice\" data-act=\"" + esc(act) + "\"";
  const keys = Object.keys(pairs || {});
  for (let i = 0; i < keys.length; i += 1) {
    attrs += " data-" + keys[i] + "=\"" + esc(pairs[keys[i]]) + "\"";
  }
  const small = detail ? "<span class=\"detail\">" + esc(detail) + "</span>" : "";
  return "<button " + attrs + "><strong>" + esc(label) + "</strong>" + small + "</button>";
}

function goBtn(act, label) {
  return "<button type=\"button\" class=\"go\" data-act=\"" + esc(act) + "\">" + esc(label) + "</button>";
}

function options(list, selected) {
  let html = "";
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const sel = item.id === selected ? " selected" : "";
    html += "<option value=\"" + esc(item.id) + "\"" + sel + ">" + esc(item.name) + "</option>";
  }
  return html;
}

function ageOptions(selected) {
  let html = "";
  for (let age = 18; age <= 30; age += 1) {
    const sel = age === selected ? " selected" : "";
    html += "<option value=\"" + age + "\"" + sel + ">" + age + "</option>";
  }
  return html;
}

function meter(label, value) {
  const n = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return "<div class=\"meter\"><span>" + esc(label) + "</span><div class=\"meter-track\" role=\"meter\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"" + n + "\" aria-label=\"" + esc(label) + "\"><div style=\"width:" + n + "%\"></div></div><span>" + n + "</span></div>";
}

function moneyRow(label, value) {
  return "<div class=\"money-row\"><span>" + esc(label) + "</span><strong>" + esc(baht(value)) + "</strong></div>";
}

function debriefHtml(debrief) {
  if (!debrief) return "";
  const lines = Array.isArray(debrief) ? debrief : [debrief];
  let html = "<ul class=\"lesson\">";
  for (let i = 0; i < lines.length; i += 1) html += "<li>" + esc(lines[i]) + "</li>";
  html += "</ul>";
  return html;
}

const HUSTLE_ART = {
  creator: "job-youtuber",
  affiliate: "job-affiliate",
  rider: "job-rider",
  tutoring: "job-teacher",
  "night-stall": "job-street-food",
  freelance: "job-programmer",
};

function payBand(row) {
  const prof = professionById(row.id);
  if (!prof) return "";
  const k = (n) => (n >= 1000 ? Math.round(n / 1000) + "k" : String(n));
  if (!(prof.startMax > 0)) return "Pay depends on what you own";
  return "Starts " + k(prof.startMin) + "–" + k(prof.startMax) + " a month";
}

function pips(report) {
  let html = "<div class=\"pips\" aria-label=\"Ten time points\">";
  const used = Math.min(10, report.used);
  for (let i = 0; i < 10; i += 1) {
    html += "<span class=\"pip" + (i < used ? " on" : "") + "\"></span>";
  }
  html += "</div>";
  return html;
}

function quotePanel() {
  if (!pending) return "";
  if (pending.type === "buy") {
    const inst = instrumentById(pending.id);
    const q = pending.quote;
    let text = "Spend " + baht(q.total) + ".";
    if (inst && inst.group === "gold") text = plain(q.units) + " baht-weight, about " + baht(q.total) + ".";
    text += " " + (q.feeNote || "") + " " + (q.taxNote || "");
    return "<section class=\"sheet quote\"><h2>Confirm the buy</h2><p>" + esc(text) + "</p>" +
      goBtn("buy-confirm", "Buy") + choiceBtn("cancel", {}, "Leave it", "") + "</section>";
  }
  if (pending.type === "sell") {
    const q = pending.quote;
    let text = "You receive about " + baht(q.proceeds) + ". " + (q.taxNote || "");
    if (q.tax) text += " Withholding about " + baht(q.tax) + ".";
    if (q.claw) text += " Early-sale clawback about " + baht(q.claw) + ".";
    if (q.friction) text += " Sale friction about " + percent(q.friction) + ".";
    return "<section class=\"sheet quote\"><h2>Confirm the sale</h2><p>" + esc(text) + "</p>" +
      goBtn("sell-confirm", "Sell") + choiceBtn("cancel", {}, "Keep it", "") + "</section>";
  }
  if (pending.type === "handshake") {
    const hand = formatMultiple(0.10);
    return "<section class=\"sheet quote hazard\"><h2>10% a month</h2><p>" + esc(hand.sentence) + "</p><p>The minimum payment is the interest. The principal can sit there until it has multiplied.</p>" +
      choiceBtn("handshake-confirm", {}, "Take 20,000 anyway", "This sets the handshake star to lost.") +
      choiceBtn("cancel", {}, "Leave it", "") + "</section>";
  }
  if (pending.type === "title") {
    return "<section class=\"sheet quote\"><h2>Title loan</h2><p>About half the car's value, at 24% effective, for two years. That is the ceiling used as a warning. It is legal in this ledger, and it is still harsh. It does not by itself remove the handshake star.</p>" +
      goBtn("title-confirm", "Borrow against the car") + choiceBtn("cancel", {}, "Keep the title", "") + "</section>";
  }
  if (pending.type === "end") {
    return "<section class=\"sheet quote\"><h2>Close the book</h2><p>This scores the life as it stands. You can still read the screens.</p>" +
      goBtn("end-confirm", "End the story here") + choiceBtn("cancel", {}, "Keep living", "") + "</section>";
  }
  return "";
}

function screenTitle() {
  const saved = readSave();
  let resume = "";
  if (saved) {
    const who = saved.name || "You";
    resume = "<section class=\"sheet\"><h2>Continue</h2><p>" + esc(who) + ", age " + esc(saved.age) + ", " + esc(provinceName(saved.province)) + ".</p>" +
      goBtn("continue", "Open this plan") + "</section>";
  }
  return resume + "<section class=\"sheet\"><h2>New plan</h2>" +
    "<p class=\"lede\">Plan the year before it opens. Needs, wants, and where spare baht goes. The Gate opens when passive income has covered essential bills for 24 months, and a reserve covers six of those months. This is a teaching ledger, not advice.</p>" +
    "<div class=\"grid two\">" +
    "<label class=\"field\">Name<input id=\"life-name\" type=\"text\" maxlength=\"24\" value=\"You\" autocomplete=\"nickname\"></label>" +
    "<label class=\"field\">Start age<select id=\"life-age\">" + ageOptions(22) + "</select></label>" +
    "<label class=\"field\">Place<select id=\"life-province\">" + options(PROVINCES, "bangkok") + "</select></label>" +
    "<label class=\"field\">Family<select id=\"life-family\">" + options(FAMILIES, "ordinary") + "</select></label>" +
    "<label class=\"field\">Education<select id=\"life-education\">" + options(EDUCATION_PATHS, "public-bachelor") + "</select></label>" +
    "<label class=\"field\">Field<select id=\"life-field\">" + options(FIELDS, "general") + "</select></label>" +
    "<label class=\"field\">Difficulty<select id=\"life-difficulty\">" +
      "<option value=\"gentle\">Gentle</option><option value=\"household\" selected>Household</option><option value=\"storm\">Storm</option></select></label>" +
    "<label class=\"field\">Pace<select id=\"life-pace\">" +
      "<option value=\"year\" selected>One year at a time</option><option value=\"quarter\">Quarter by quarter</option></select></label>" +
    "<label class=\"field\">Seed (optional)<input id=\"life-seed\" type=\"text\" inputmode=\"numeric\" placeholder=\"20261207\"></label>" +
    "</div>" +
    "<p class=\"detail\">A kharatchakan is a civil servant. Por wor sor is a vocational diploma. Sin sod is a wedding gift to the bride's family. CSMBS is civil-service medical cover. Kor bor khor, the civil provident fund, is modelled here at a provisional 3% from you and 3% from the employer.</p>" +
    goBtn("start", "Begin") +
    "<label class=\"field\">Import a ledger<input id=\"import-file\" type=\"file\" accept=\"application/json,.json\"></label>" +
    "</section>";
}

function phaseBanner() {
  if (life.phase === "ended") return "<p class=\"note\">This plan is closed. The scores are below, and the full book is on Year.</p>";
  if (life.phase === "summary") return "<p class=\"note\">The year is posted. Read the review, then set the next plan.</p>";
  if (life.phase === "events") return "<p class=\"note\">A choice is waiting. The cautious one is listed first. The plan below still applies.</p>";
  if (life.phase === "ready" || life.phase === "quarter") {
    const label = life.pace === "quarter" ? "Post three months" : "Post this year";
    return goBtn("live", label);
  }
  return "";
}

function eventBlock() {
  const pendingEvents = life.eventsPending || [];
  if (!pendingEvents.length) return "";
  const first = eventById(pendingEvents[0].eventId);
  if (!first) return "";
  let html = "<section class=\"sheet" + (first.scam ? " hazard" : "") + "\"><h2>" + esc(first.title) + "</h2><p>" + esc(first.story) + "</p><div class=\"grid\">";
  const choices = first.choices || [];
  for (let i = 0; i < choices.length; i += 1) {
    const choice = choices[i];
    html += choiceBtn("choose", { id: first.id, choice: choice.id }, choice.label, choice.detail);
  }
  html += "</div>";
  html += choiceBtn("cautious", {}, "Use the cautious choice for what is left", "The first choice on each waiting card.");
  if (pendingEvents.length > 1) {
    html += "<p>Also waiting:</p><ul>";
    for (let i = 1; i < pendingEvents.length; i += 1) {
      const next = eventById(pendingEvents[i].eventId);
      html += "<li>" + esc(next ? next.title : "A card") + "</li>";
    }
    html += "</ul>";
  }
  html += "</section>";
  return html;
}

function feedBlock() {
  const log = life.eventLog || [];
  if (!log.length) return "";
  let html = "<section class=\"sheet\"><h2>What already happened</h2><ul class=\"feed\">";
  const n = Math.min(8, log.length);
  for (let i = 0; i < n; i += 1) {
    const entry = log[i];
    html += "<li><strong>" + esc(entry.title) + "</strong> · " + esc(entry.year) + "<br>" + esc(entry.choice || "") + debriefHtml(entry.debrief) + "</li>";
  }
  html += "</ul></section>";
  return html;
}

function savingsHoldings() {
  let n = 0;
  const list = life.holdings || [];
  for (let i = 0; i < list.length; i += 1) {
    const id = list[i].instrumentId;
    if (id === "savings" || id === "mmf" || id === "tbill" || id === "fixed-deposit") n += holdingValue(life, list[i]);
  }
  return n;
}

function debtTotal() {
  let n = 0;
  const debts = life.debts || [];
  for (let i = 0; i < debts.length; i += 1) n += Number(debts[i].principal) || 0;
  return n;
}

function identityLine() {
  return "<p class=\"who\"><strong>" + esc(life.name) + "</strong> · age " + esc(life.age) +
    " · " + esc(life.calendarYear) + " · " + esc(provinceName(life.province)) +
    " · " + esc(jobName()) + "</p>";
}

function summaryStrip() {
  const plan = planPreview(life);
  const last = (life.monthLog && life.monthLog.length) ? life.monthLog[life.monthLog.length - 1] : null;
  const passive = last ? last.passive : plan.passiveMonthly;
  const essential = last ? last.essential : plan.needsMonthly;
  const saved = savingsHoldings();
  const invested = Math.max(0, holdingsValue(life) - saved);
  const debt = debtTotal();
  const cells = [
    ["Cash", life.cash, ""],
    ["Savings", saved, ""],
    ["Invested", invested, ""],
    ["Debt", debt, debt > 1 ? "debt" : ""],
    ["Net worth", netWorth(life), ""],
  ];
  let html = "<section class=\"summary\" aria-label=\"Money summary\">";
  for (let i = 0; i < cells.length; i += 1) {
    html += "<div class=\"stat " + cells[i][2] + "\"><span class=\"stat-label\">" + esc(cells[i][0]) + "</span><strong class=\"stat-num\">" + esc(baht(cells[i][1])) + "</strong></div>";
  }
  const covered = essential > 0 && passive + 0.5 >= essential;
  html += "<div class=\"stat" + (covered ? " ok" : "") + "\"><span class=\"stat-label\">Passive vs bills</span><strong class=\"stat-num\">" + esc(baht(passive)) + "</strong><span class=\"stat-unit\">of " + esc(baht(essential)) + " essential</span></div>";
  html += "</section>";
  return html;
}

function segButtons(act, attr, items, current) {
  let html = "<div class=\"seg-row\" role=\"group\">";
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const on = item.id === current;
    html += "<button type=\"button\" class=\"choice seg\" data-act=\"" + esc(act) + "\" data-" + esc(attr) + "=\"" + esc(item.id) + "\" aria-pressed=\"" + (on ? "true" : "false") + "\"><strong>" + esc(item.label) + "</strong></button>";
  }
  html += "</div>";
  return html;
}

function budgetBar(plan) {
  const parts = [
    ["needs", "Needs", plan.needsYear],
    ["wants", "Wants", plan.wantsYear],
    ["save", "Save", plan.saveYear],
    ["invest", "Invest", plan.investYear],
  ];
  let total = 0;
  for (let i = 0; i < parts.length; i += 1) total += Math.max(0, Number(parts[i][2]) || 0);
  let aria = "";
  for (let i = 0; i < parts.length; i += 1) {
    aria += (i ? ", " : "") + parts[i][1] + " " + baht(parts[i][2]);
  }
  let bar = "<div class=\"plan-bar\" role=\"img\" aria-label=\"" + esc(aria) + "\">";
  if (total <= 0) bar += "<span class=\"cat empty\" style=\"width:100%\"></span>";
  else {
    for (let i = 0; i < parts.length; i += 1) {
      const amount = Math.max(0, Number(parts[i][2]) || 0);
      if (amount <= 0) continue;
      const pct = (amount / total) * 100;
      bar += "<span class=\"cat " + parts[i][0] + "\" style=\"width:" + pct + "%\"></span>";
    }
  }
  bar += "</div><ul class=\"legend\">";
  for (let i = 0; i < parts.length; i += 1) {
    bar += "<li class=\"" + parts[i][0] + "\"><i></i><span>" + esc(parts[i][1]) + "</span><strong>" + esc(baht(parts[i][2])) + "</strong></li>";
  }
  bar += "</ul>";
  return bar;
}

function planPanel() {
  const plan = planPreview(life);
  const style = life.spendStyle || "ordinary";
  const sweep = life.sweepTarget === "invest" ? "invest" : "savings";
  const styles = [
    { id: "thrifty", label: SPEND_STYLES.thrifty.label },
    { id: "ordinary", label: SPEND_STYLES.ordinary.label },
    { id: "lavish", label: SPEND_STYLES.lavish.label },
  ];
  const sweeps = [
    { id: "savings", label: "Savings reserve" },
    { id: "invest", label: "Index fund" },
  ];
  let notes = "";
  if (plan.incomeYear <= 0) {
    notes += "<p>No pay is on the books yet. A job or side work gives this plan its numbers. Essential bills are still shown.</p>";
  }
  if ((life.debts || []).length && life.debtPolicy !== "minimum") {
    notes += "<p class=\"detail\">Debt payments come out first. Extra cash above a six-month reserve goes to the highest rate, and what remains follows the spare-money choice.</p>";
  }
  if (plan.gpfYear > 0) {
    notes += "<p class=\"detail\">About " + esc(baht(plan.gpfYear)) + " a year is withheld for กบข or a provident fund before this split. Kor bor khor is the civil provident fund.</p>";
  }
  const sweepNote = sweep === "invest"
    ? "The same spare cash buys the Thai stock index fund. The price moves, and a year can be down."
    : "Year-end spare cash, above six months of essentials, goes to a big-bank savings account.";
  let lock = "<p class=\"detail\">You can still change this until the year is posted.</p>";
  if (life.phase === "planning") lock = goBtn("open-year", "Open the year with this plan");
  return "<section class=\"sheet plan\"><h2>Plan this year</h2>" +
    "<p>Bills come first. The spending style is what happens to the money left after them. Spare cash above a six-month reserve is swept when the year closes.</p>" +
    notes +
    "<h3>Spending style</h3>" + segButtons("spend", "style", styles, style) +
    "<p class=\"detail\">" + esc((SPEND_STYLES[style] || SPEND_STYLES.ordinary).blurb) + "</p>" +
    "<h3>Spare money</h3>" + segButtons("sweep", "target", sweeps, sweep) +
    "<p class=\"detail\">" + esc(sweepNote) + "</p>" +
    "<h3>Estimated split</h3>" +
    "<p class=\"detail\">One year, estimated from current pay and bills. Tax and Social Security, about " + esc(baht((plan.taxYear || 0) + (plan.ssoYear || 0))) + ", come off before the split.</p>" +
    budgetBar(plan) + lock + "</section>";
}

function goalBar(label, now, target, caption, tone) {
  const cap = Number(target) || 0;
  const value = Number(now) || 0;
  const pct = cap > 0 ? Math.max(0, Math.min(100, (value / cap) * 100)) : 0;
  const shown = Math.round(pct);
  return "<div class=\"goal\"><div class=\"goal-top\"><span>" + esc(label) + "</span><span>" + shown + "%</span></div>" +
    "<div class=\"goal-track\" role=\"meter\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"" + shown + "\" aria-label=\"" + esc(label) + "\"><div class=\"goal-fill " + esc(tone || "") + "\" style=\"width:" + shown + "%\"></div></div>" +
    "<p class=\"detail\">" + esc(caption) + "</p></div>";
}

function goalsBlock() {
  const gate = gateView(life);
  const plan = planPreview(life);
  const essential = gate.essential > 0 ? gate.essential : plan.needsMonthly;
  const reserveTarget = essential * 6;
  const debt = debtTotal();
  const gateNote = (gate.open ? "The Gate is open. " : "The Gate is shut. ") +
    "Passive income covered essentials for " + gate.streak + " of 24 months." +
    (gate.reserveOk ? " The reserve is in place." : " The reserve is still short.");
  return "<section class=\"sheet\"><h2>Goals</h2>" +
    goalBar("Emergency fund", gate.reserve, reserveTarget, "Reserve " + baht(gate.reserve) + ". Six months of essentials is " + baht(reserveTarget) + ".", "save") +
    goalBar("Debt-free", debt <= 1 ? 1 : 0, 1, debt <= 1 ? "No debt on the books." : baht(debt) + " still to clear. The bar fills at zero.", debt <= 1 ? "save" : "debt") +
    goalBar("The Gate", gate.streak, 24, gateNote, "gate") +
    "</section>";
}

function moneyOrDash(value) {
  if (value == null || value === "") return "—";
  return baht(value);
}

function compareRow(label, planned, actual) {
  return "<div class=\"compare\"><span>" + esc(label) + "</span><span class=\"num\">" + esc(moneyOrDash(planned)) + "</span><span class=\"num\">" + esc(moneyOrDash(actual)) + "</span></div>";
}

function reviewBlock(statement, withLink) {
  if (!statement) return "";
  const plan = statement.plan || null;
  const actualIncome = (Number(statement.playerEarned) || 0) + (Number(statement.partner) || 0) + (Number(statement.passive) || 0);
  const taxPlan = plan ? (Number(plan.taxYear) || 0) + (Number(plan.ssoYear) || 0) : null;
  const taxActual = (Number(statement.tax) || 0) + (Number(statement.sso) || 0);
  let html = "<section class=\"sheet review\"><h2>Year " + esc(statement.year) + " in review</h2>";
  html += "<p class=\"detail\">Planned is the estimate from when the year was posted. Actual is what the ledger recorded. Saved and invested are the year-end sweep, not the balance.</p>";
  if (!plan) html += "<p class=\"detail\">This year has no stored plan. The actuals are still here.</p>";
  html += "<div class=\"compare head\"><span></span><span>Planned</span><span>Actual</span></div>";
  html += compareRow("Income", plan ? plan.incomeYear : null, actualIncome);
  html += compareRow("Essentials", plan ? plan.needsYear : null, statement.essentials);
  html += compareRow("Comfort", plan ? plan.wantsYear : null, statement.comfort);
  html += compareRow("Saved", plan ? plan.saveYear : null, statement.saved);
  html += compareRow("Invested", plan ? plan.investYear : null, statement.invested);
  html += compareRow("Tax and SSO", taxPlan, taxActual);
  if (withLink !== false) {
    html += choiceBtn("tab", { id: "year" }, "Open the full ledger", "Partner pay, debt service, cash flow, and the tax formulas.");
  }
  html += "</section>";
  return html;
}

function netWorthSeries() {
  const data = [];
  const rows = life.yearLog || [];
  for (let i = 0; i < rows.length; i += 1) data.push(Number(rows[i].netWorth) || 0);
  if (life.yearOpen) data.push(netWorth(life));
  return data;
}

function netWorthCard() {
  const rows = life.yearLog || [];
  if (!rows.length && !life.yearOpen) {
    return "<section class=\"sheet\"><h2>Net worth</h2><p>The line starts when the first year closes.</p></section>";
  }
  const live = life.yearOpen ? ", and the last point is now" : "";
  return "<section class=\"sheet\"><h2>Net worth</h2>" +
    "<canvas class=\"spark nw\" data-spark=\"net-worth\" aria-label=\"Net worth by year\"></canvas>" +
    "<p class=\"detail\">Each point is a closed year" + live + ".</p></section>";
}

function lifeCard() {
  const stats = life.stats || {};
  return "<section class=\"sheet life-card\"><h2>Life</h2>" +
    "<p class=\"detail\">Health, happiness, bonds, and reputation still move the years. They sit beside the plan.</p>" +
    "<div class=\"meters\">" +
    meter("Health", stats.health) + meter("Happiness", stats.happiness) +
    meter("Bonds", stats.bonds) + meter("Reputation", stats.reputation) +
    "</div></section>";
}

function screenPlan() {
  let html = identityLine() + summaryStrip() + phaseBanner() + eventBlock();
  if (life.phase === "summary") {
    const label = life.age >= 70 ? "Close the book" : "Plan the next year";
    html += reviewBlock(life.lastStatement) + netWorthCard() + goBtn("ack", label);
  }
  if (life.phase === "ended") html += reviewBlock(life.lastStatement) + netWorthCard() + endingBlock();
  if (life.phase !== "summary" && life.phase !== "ended") html += planPanel();
  html += goalsBlock();
  if (life.phase !== "summary" && life.phase !== "ended" && life.lastStatement) html += reviewBlock(life.lastStatement);
  if (life.phase !== "summary" && life.phase !== "ended") html += netWorthCard();
  html += lifeCard() + feedBlock();
  return html;
}

function screenWork() {
  const report = timeReport(life);
  let lines = "";
  for (let i = 0; i < report.lines.length; i += 1) {
    const line = report.lines[i];
    lines += "<li>" + esc(line.label) + " · " + esc(line.points) + "</li>";
  }
  const rest = life.healthManual ? life.healthPoints : report.health;
  let over = "";
  if (report.over > 0) {
    over = "<p class=\"warn\">" + esc(report.over) + " points run past ten. Health and happiness fall, and a bad month or a smooth pitch gets more likely.</p>";
  }
  let study = "";
  if (life.schooling) {
    study = "<p>Study has " + esc(life.schooling.yearsLeft) + " year(s) left. Tuition is about " + esc(baht(life.schooling.cost)) + " a year.</p>";
  }
  let job = "<p>No job yet. The board below is filtered by education, licence, place, and capital.</p>";
  if (life.job) {
    const file = portraitFor(life);
    job = "<div class=\"seat\"><img class=\"art seat-portrait\" alt=\"\" src=\"assets/jobs/" + esc(file) + ".webp\"><div>" +
      "<p><strong>" + esc(jobName()) + "</strong> · year " + esc(life.job.years || 0) + " in the seat.</p>" +
      choiceBtn("quit", {}, "Leave this job", "The seat goes empty. A pension account you already have stays.") +
      "</div></div>";
  }
  const openings = listOpenings(life);
  let openHtml = "";
  let shut = "";
  for (let i = 0; i < openings.length; i += 1) {
    const row = openings[i];
    if (row.open) {
      openHtml += "<button type=\"button\" class=\"job\" data-act=\"employ\" data-id=\"" + esc(row.id) + "\">" +
        "<img class=\"art\" alt=\"\" src=\"assets/jobs/" + esc(row.portrait) + ".webp\">" +
        "<span><strong>" + esc(row.name) + "</strong><span class=\"pay\">" + esc(payBand(row)) + " · " + esc(row.timePoints) + " points</span>" +
        "<span class=\"detail\">" + esc(row.blurb) + "</span></span></button>";
    } else {
      shut += "<li><strong>" + esc(row.name) + "</strong> — " + esc(row.reason || "Closed") + "</li>";
    }
  }
  if (!openHtml) openHtml = "<p>Nothing on the board matches this path yet.</p>";
  else openHtml = "<div class=\"jobs\">" + openHtml + "</div>";
  let hustles = "";
  for (let i = 0; i < HUSTLES.length; i += 1) {
    const def = HUSTLES[i];
    let points = 0;
    const have = life.hustles || [];
    for (let h = 0; h < have.length; h += 1) if (have[h].id === def.id) points = have[h].points;
    const blocked = def.needs === "motorcycle" && !life.hasMotorcycle;
    hustles += "<div class=\"sheet hustle\"><img class=\"thumb\" alt=\"\" src=\"assets/jobs/" + esc(HUSTLE_ART[def.id] || "job-online-seller") + ".webp\"><div><h3>" + esc(def.name) + "</h3><p>" + esc(def.blurb) + "</p>";
    if (blocked) hustles += "<p>This needs a motorcycle. The Choices screen can buy one.</p>";
    hustles += "<div class=\"stepper\"><button type=\"button\" data-act=\"hustle\" data-id=\"" + esc(def.id) + "\" data-delta=\"-1\" aria-label=\"Fewer points for " + esc(def.name) + "\">−</button><strong>" + points + "</strong><button type=\"button\" data-act=\"hustle\" data-id=\"" + esc(def.id) + "\" data-delta=\"1\" aria-label=\"More points for " + esc(def.name) + "\">+</button></div></div></div>";
  }
  return "<section class=\"sheet\"><h2>Ten points</h2>" + pips(report) + "<ul>" + lines + "</ul>" +
    "<p>Rest " + esc(rest) + " · used " + esc(report.used) + " of 10.</p>" + over + study +
    "<div class=\"stepper\"><button type=\"button\" data-act=\"rest\" data-delta=\"-1\" aria-label=\"Less rest\">−</button><strong>Rest " + esc(rest) + "</strong><button type=\"button\" data-act=\"rest\" data-delta=\"1\" aria-label=\"More rest\">+</button></div>" +
    choiceBtn("auto-rest", {}, "Let rest fill what is left", "Health is not set by hand.") +
    "</section><section class=\"sheet\"><h2>The seat</h2>" + job + "</section>" +
    "<section class=\"sheet\"><h2>Openings</h2>" + openHtml + "</section>" +
    "<section class=\"sheet\"><h2>Side work</h2><p>YouTube or TikTok, a Shopee or TikTok Shop affiliate link, delivery, tutoring. Points are the year's attention, not a clock.</p>" + hustles + "</section>" +
    "<details class=\"sheet\"><summary>Closed for now</summary><ul>" + shut + "</ul></details>";
}

function gateBlock() {
  const gate = gateView(life);
  const last = (life.monthLog && life.monthLog.length) ? life.monthLog[life.monthLog.length - 1] : null;
  const passive = last ? last.passive : 0;
  const essential = gate.essential || (last ? last.essential : 0);
  let width = 0;
  if (essential > 0) width = Math.max(0, Math.min(100, (passive / essential) * 100));
  const reserveWidth = essential > 0 ? Math.max(0, Math.min(100, (gate.reserve / (essential * 6)) * 100)) : 0;
  const stateWord = gate.open ? "<p class=\"gate-open\">The Gate is open.</p>" : "<p>The Gate is shut.</p>";
  const age = gate.gateAge != null ? " First opened at age " + gate.gateAge + "." : "";
  return "<section class=\"sheet\"><h2>The Gate</h2>" + stateWord +
    "<p>Passive income against essential bills. Comfort spending stays off this test." + esc(age) + "</p>" +
    "<div class=\"gate-track\" aria-label=\"Passive income against essentials\"><div style=\"width:" + width + "%\"></div></div>" +
    "<p>" + esc(baht(passive)) + " passive · " + esc(baht(essential)) + " essential · streak " + esc(gate.streak) + " of 24 months.</p>" +
    "<div class=\"gate-track\" aria-label=\"Reserve against six months of essentials\"><div style=\"width:" + reserveWidth + "%\"></div></div>" +
    "<p>Reserve " + esc(baht(gate.reserve)) + ". Six months would be " + esc(baht(essential * 6)) + ".</p></section>";
}

function statementBlock(statement, title) {
  if (!statement) return "<section class=\"sheet\"><h2>" + esc(title) + "</h2><p>No closed year yet. Set a plan, then open the year.</p></section>";
  return "<section class=\"sheet\"><h2>" + esc(title) + "</h2>" +
    moneyRow("Earned", statement.playerEarned != null ? statement.playerEarned : statement.earned) +
    moneyRow("Partner (their own tax)", statement.partner || 0) +
    moneyRow("Passive", statement.passive || 0) +
    moneyRow("Hazard payouts (not passive)", statement.hazard || 0) +
    moneyRow("Tax", statement.tax || 0) +
    moneyRow("Social Security", statement.sso || 0) +
    moneyRow("Living", statement.living || 0) +
    moneyRow("Debt service", statement.debtService || 0) +
    moneyRow("Cash flow", statement.cashFlow || 0) +
    moneyRow("Cash left", statement.cashLeft || 0) +
    moneyRow("Net worth", statement.netWorth || 0) +
    "</section>";
}

function soFarBlock() {
  if (!life.yearOpen || !life.y) return "";
  const y = life.y;
  return "<section class=\"sheet\"><h2>Posted so far</h2>" +
    moneyRow("Salary", y.salary) + moneyRow("Business", y.business) +
    moneyRow("Passive", y.passive) + moneyRow("Hazard payouts", y.hazard) +
    moneyRow("Living", y.living) + moneyRow("Debt service", y.debtService) +
    "</section>";
}

function balanceBlock() {
  const sheet = balanceSheet(life);
  const a = sheet.assets;
  const l = sheet.liabilities;
  return "<section class=\"sheet\"><h2>Balance sheet</h2>" +
    moneyRow("Cash", a.cash) + moneyRow("Deposits and funds", a.funds) +
    moneyRow("Gold", a.gold) + moneyRow("Property", a.property) +
    moneyRow("Business", a.business) + moneyRow("Pension", a.pension) +
    moneyRow("Other", a.other) +
    moneyRow("Home loan", l.home) + moneyRow("Vehicle loans", l.car) +
    moneyRow("Card", l.card) + moneyRow("Handshake", l.informal) +
    (l.family ? moneyRow("Owed to family", l.family) : "") +
    moneyRow("Other debts", l.other) + moneyRow("Net worth", sheet.netWorth) +
    "</section>";
}

function screenMoney() {
  return "<div class=\"split\">" + statementBlock(life.lastStatement, life.lastStatement ? ("Year " + life.lastStatement.year) : "Income statement") + balanceBlock() + "</div>" +
    soFarBlock() + gateBlock();
}

function historyOf(id) {
  return (life.priceHistory && life.priceHistory[id]) || [];
}

function instrumentCards() {
  const groups = Object.keys(GROUP_LABEL);
  let html = "";
  for (let g = 0; g < groups.length; g += 1) {
    const group = groups[g];
    let block = "";
    for (let i = 0; i < INSTRUMENTS.length; i += 1) {
      const inst = INSTRUMENTS[i];
      if (inst.group !== group) continue;
      const gold = inst.group === "gold";
      block += "<article class=\"sheet" + (inst.hazard ? " hazard" : "") + "\"><h3>" + esc(inst.name) + "</h3>";
      block += "<canvas class=\"spark\" data-spark=\"" + esc(inst.id) + "\" aria-label=\"Price history of " + esc(inst.name) + "\"></canvas>";
      block += "<p>" + esc(inst.blurb) + "</p>";
      if (inst.tradable && !inst.hazard) {
        const unit = gold ? "Baht-weight" : "Baht to spend";
        const usd = inDollars();
        const start = gold ? 1 : Math.max(inst.minBuy || 1000, 10000);
        block += "<label class=\"field\">" + esc(unit) + "<input id=\"spend-" + esc(inst.id) + "\" type=\"number\" min=\"" + (gold ? 1 : usd ? Math.ceil(inst.minBuy / RATE) : inst.minBuy) + "\" step=\"" + (gold || usd ? 1 : 1000) + "\" value=\"" + (usd && !gold ? Math.ceil(start / RATE) : start) + "\"></label>";
        block += choiceBtn("buy-quote", { id: inst.id }, "Quote a buy", "The spread and the tax note show before you confirm.");
      } else if (inst.hazard) {
        block += "<p>There is no buy button. A promise of a few percent a month is the warning.</p>";
      } else {
        block += "<p>This is filled by a job, a deal, or time. It is not a ticket on this list.</p>";
      }
      block += "</article>";
    }
    if (block) html += "<h2>" + esc(GROUP_LABEL[group]) + "</h2>" + block;
  }
  return html;
}

function holdingCards() {
  const list = life.holdings || [];
  if (!list.length) return "<p>No holdings yet. Cash can wait in the wallet, or move when a year closes into savings above a six-month reserve.</p>";
  let html = "";
  for (let i = 0; i < list.length; i += 1) {
    const h = list[i];
    if (h.alive === false && !(h.units > 0)) continue;
    const inst = instrumentById(h.instrumentId);
    const name = h.label || (inst ? inst.name : "Holding");
    html += "<article class=\"sheet" + (h.kind === "scam" ? " hazard" : "") + "\"><h3>" + esc(name) + "</h3>";
    html += "<p>About " + esc(baht(holdingValue(life, h))) + ".</p>";
    if (h.kind === "cafe" || h.kind === "franchise") {
      const next = h.manager ? "0" : "1";
      const label = h.manager ? "You hired a manager (passive, thinner)" : "You run it (earned, more of your ten points)";
      html += choiceBtn("venture", { id: h.id, key: "manager", value: next }, h.manager ? "Take it back yourself" : "Hire a manager", label);
    }
    if (h.kind === "stall") {
      const next = h.cook ? "0" : "1";
      html += choiceBtn("venture", { id: h.id, key: "cook", value: next }, h.cook ? "Run the stall yourself" : "Hire a cook", h.cook ? "A cook makes it passive and costs about 12,000 a month." : "Four points, and the income is earned.");
    }
    if (h.kind === "hire-car") {
      const next = h.driver ? "0" : "1";
      html += choiceBtn("venture", { id: h.id, key: "driver", value: next }, h.driver ? "Drive it yourself" : "Hire a driver", h.driver ? "A driver makes the thin remainder passive." : "Six points, and you keep the driver's share as earned income.");
    }
    if (h.group === "property" || h.group === "land") {
      const next = h.agent ? "0" : "1";
      html += choiceBtn("venture", { id: h.id, key: "agent", value: next }, h.agent ? "Manage it yourself" : "Hire an agent", "An agent takes about 10% of the rent and is what makes that rent passive. Managing it yourself keeps the fee and counts as earned.");
    }
    const pension = inst && inst.group === "pension";
    const hazard = (inst && inst.hazard) || h.kind === "scam";
    if (!pension && !hazard && h.alive !== false) {
      html += "<div class=\"grid two\">" +
        choiceBtn("sell-quote", { id: h.id, fraction: "1" }, "Quote a full sale", "") +
        choiceBtn("sell-quote", { id: h.id, fraction: "0.5" }, "Quote half", "") +
        "</div>";
    }
    html += "</article>";
  }
  return html;
}

function showLesson(deal) {
  if (!deal.hazard) return true;
  return life.difficulty !== "storm" || life.books || booksOn();
}

function dealCards() {
  const deals = openDeals(life);
  if (!deals.length) {
    if (life.phase === "planning") return "<p>Open the year to see one or two deals. Gentle years show one.</p>";
    return "<p>No deals left on this year's board.</p>";
  }
  let html = "";
  for (let i = 0; i < deals.length; i += 1) {
    const deal = deals[i];
    const template = dealById(deal.dealId);
    const lesson = showLesson(deal);
    const blurb = lesson ? deal.blurb : "Advertised at 3% a month.";
    html += "<article class=\"sheet" + (deal.hazard ? " hazard" : "") + "\"><h3>" + esc(deal.name) + "</h3>";
    html += "<p>" + esc(blurb) + "</p>";
    html += "<p>" + esc(baht(deal.price)) + " · " + esc(deal.risk || "") + "</p>";
    if (lesson) {
      html += "<p>" + esc(deal.fees || "") + "</p><p>" + esc(deal.taxNote || "") + "</p>";
      if (deal.hint) html += "<p>" + esc(deal.hint) + "</p>";
    }
    if (template && template.kind === "property") {
      html += "<p>Cash buys it plus about 2% transfer. Finance means 30% down plus that transfer, and the rest at 5.5% effective over 20 years.</p>";
      html += "<div class=\"grid two\">" +
        choiceBtn("deal", { id: deal.uid, finance: "0" }, "Buy with cash", "") +
        choiceBtn("deal", { id: deal.uid, finance: "1" }, "Finance 70%", "5.5% effective, 20 years, 30% down.") +
        "</div>";
    } else if (deal.hazard) {
      html += choiceBtn("deal", { id: deal.uid, finance: "0" }, "Send the money", "The debrief arrives when the payments stop. It names the red flags. It does not teach the trick.");
    } else {
      html += choiceBtn("deal", { id: deal.uid, finance: "0" }, "Take this deal", "");
    }
    html += choiceBtn("decline", { id: deal.uid }, "Pass", "");
    html += "</article>";
  }
  return html;
}

function screenInvest() {
  return quotePanel() + "<section class=\"sheet\"><h2>Deals this year</h2>" + dealCards() + "</section>" +
    "<section class=\"sheet\"><h2>What you hold</h2>" + holdingCards() + "</section>" +
    instrumentCards();
}

function screenChoices() {
  const modest = quoteFlat(700000, 0.03, 5);
  const dear = quoteFlat(1100000, 0.04, 5);
  const hand = formatMultiple(0.10);
  const moveCost = Math.round(15000 * inflation(life));
  let places = "";
  for (let i = 0; i < PROVINCES.length; i += 1) {
    const place = PROVINCES[i];
    if (place.id === life.province) continue;
    places += choiceBtn("move", { id: place.id }, place.name, place.blurb);
  }
  const carText = "3% flat over 5 years is about " + percent(modest.effective) + " effective, near " + baht(modest.payment) + " a month.";
  const dearText = "4% flat over 5 years is about " + percent(dear.effective) + " effective, near " + baht(dear.payment) + " a month.";
  return quotePanel() +
    "<section class=\"sheet\"><h2>Study</h2><p>An online course never grants a medical, law, or guide licence.</p><div class=\"grid\">" +
    choiceBtn("train", { kind: "course" }, "Online course", "About 4,000 baht and one time point.") +
    choiceBtn("train", { kind: "master" }, "Master's", "Two years, about 80,000 a year. A civil start can rise to at least 22,100 baht.") +
    choiceBtn("train", { kind: "cabin" }, "Cabin-crew course", "One year, about 60,000 baht.") +
    choiceBtn("train", { kind: "pilot" }, "Flight school", "A loan of 3,000,000 baht at 8% effective, then two years.") +
    choiceBtn("train", { kind: "drive" }, "Driving licence", "3,000 baht.") +
    choiceBtn("train", { kind: "property-course" }, "Short property course", "8,000 baht. It can open realtor work. It is not a law licence.") +
    choiceBtn("train", { kind: "exam" }, "Sit the open licence exam", "Law, accounting, guiding, or insurance, if that door is already yours.") +
    "</div></section>" +
    "<section class=\"sheet\"><h2>Spending style</h2><p>Bills come first. This is what happens to the money left after them. Plan shows the same choice as a budget split. Now: <b>" + esc((SPEND_STYLES[life.spendStyle] || SPEND_STYLES.ordinary).label) + "</b>.</p><div class=\"grid\">" +
    choiceBtn("spend", { style: "thrifty" }, "Thrifty", SPEND_STYLES.thrifty.blurb) +
    choiceBtn("spend", { style: "ordinary" }, "Ordinary", SPEND_STYLES.ordinary.blurb) +
    choiceBtn("spend", { style: "lavish" }, "Lavish", SPEND_STYLES.lavish.blurb) +
    "</div></section>" +
    "<section class=\"sheet\"><h2>Move</h2><p>About " + esc(baht(moveCost)) + ".</p><div class=\"grid\">" + places + "</div>" +
    "<h3>Roof</h3><div class=\"grid two\">" +
    choiceBtn("housing", { tier: "modest" }, "A modest room", "This is the roof the Gate uses.") +
    choiceBtn("housing", { tier: "onebed" }, "A one-bed", "The essential bill rises, so the Gate rises with it.") +
    "</div></section>" +
    "<section class=\"sheet\"><h2>Household</h2><div class=\"grid\">" +
    choiceBtn("partner", { mode: "earn" }, "A partner who works", "Their pay is theirs, and their tax is theirs. The rent is shared a little.") +
    choiceBtn("partner", { mode: "home" }, "A partner at home", "They cover young children. There is no second pay. You may claim the spouse allowance.") +
    choiceBtn("partner", { mode: "none" }, "Live alone", "This does not split property. A separation event does.") +
    choiceBtn("child", { how: "public" }, "A child, public birth", "A small bill.") +
    choiceBtn("child", { how: "private" }, "A child, private package", "About 130,000 baht.") +
    choiceBtn("school", { tier: "public" }, "Public school", "A small activities bill from school age.") +
    choiceBtn("school", { tier: "private" }, "Thai private school", "The Gate feels this.") +
    choiceBtn("school", { tier: "international" }, "International school", "The Gate feels this a lot.") +
    "</div></section>" +
    "<section class=\"sheet\"><h2>Cover</h2><div class=\"grid\">" +
    choiceBtn("policy", { key: "health" }, life.policies.health ? "Drop the health policy" : "Health policy", "About 15,000 baht a year. It shrinks a hospital bill.") +
    choiceBtn("policy", { key: "life" }, life.policies.life ? "Drop the life policy" : "Life policy", "About 8,000 baht a year. It pays 500,000 if health reaches zero.") +
    choiceBtn("helmet", {}, life.helmet ? "Ride without a helmet" : "Wear a helmet", "A crash card is gentler with one.") +
    choiceBtn("debt", { value: "aggressive" }, "Pay debt down", "Extra cash above a six-month reserve goes to the highest rate.") +
    choiceBtn("debt", { value: "minimum" }, "Pay minimums only", "The card lingers.") +
    "</div></section>" +
    "<section class=\"sheet\"><h2>Vehicles</h2><p>A new-car ceiling in this ledger is about 10% effective. A poster that says 3% flat is higher than 3% once you count the way the interest is charged.</p><div class=\"grid\">" +
    choiceBtn("car", { price: "700000", finance: "1" }, "Finance 700,000", carText) +
    choiceBtn("car", { price: "700000", finance: "0" }, "Buy the 700,000 car with cash", carText) +
    choiceBtn("car", { price: "1100000", finance: "1" }, "Finance 1,100,000", dearText) +
    choiceBtn("moto", { price: "45000", finance: "0" }, "Buy a motorcycle for 45,000", "Cash. Delivery work needs one.") +
    choiceBtn("moto", { price: "70000", finance: "1" }, "Finance a 70,000 motorcycle", "18% effective, under a 23% ceiling, for 3 years.") +
    "</div></section>" +
    "<section class=\"sheet hazard\"><h2>Loans that look easy</h2><p>" + esc(hand.sentence) + "</p><div class=\"grid\">" +
    choiceBtn("handshake-ask", {}, "Look at a handshake loan", "10% a month, interest-only minimum.") +
    choiceBtn("title-ask", {}, "Look at a title loan", "24% effective. Needs the car.") +
    "</div><p>A room on the Invest board can be financed at 5.5% effective for 20 years after 30% down. The deal card says so before you take it.</p></section>" +
    "<section class=\"sheet\"><h2>The book</h2><div class=\"grid\">" +
    choiceBtn("download", {}, "Download this ledger", "A JSON file. The same file imports from the title screen.") +
    choiceBtn("end-ask", {}, "End the story here", "Scores net worth, the Gate, happiness, bonds, and the luck share.") +
    "</div></section>";
}

function formulasBlock() {
  const tax = life.lastTax;
  if (!tax) return "";
  if (!(life.books || booksOn())) {
    return "<section class=\"sheet\"><h2>Books mode</h2><p>Turn Books on to see the tax formulas for the last closed year. Withholding you treat as final stays off the return.</p></section>";
  }
  const lines = tax.formulas || [];
  let html = "<section class=\"sheet\"><h2>Books mode</h2><ol class=\"formulas\">";
  for (let i = 0; i < lines.length; i += 1) html += "<li>" + esc(lines[i]) + "</li>";
  html += "</ol></section>";
  return html;
}

function endingBlock() {
  const report = endingReport(life);
  const luck = report.netWorth > 0 ? (report.luckShare * 100).toFixed(1) + "% of net worth" : "No luck share while net worth is at or below zero.";
  const gate = report.gateAge == null ? "The Gate never opened." : "The Gate first opened at age " + report.gateAge + ".";
  const art = report.gateAge != null
    ? "<figure class=\"ceremony\"><img class=\"art\" src=\"assets/gate-ceremony.webp\" alt=\"Walking through an open golden gate\"><p class=\"fallback\" hidden>The Gate opened.</p></figure>"
    : "";
  return art +
    "<section class=\"sheet\"><h2>Scores</h2>" +
    "<p>Age " + esc(report.age) + ". " + esc(report.alive ? "Alive" : "The life ended") + ".</p>" +
    moneyRow("Net worth", report.netWorth) +
    moneyRow("Shadow deposit at 0.8% after 15% withholding", report.depositBenchmark) +
    "<p>" + esc(gate) + "</p>" +
    "<p>Average happiness " + esc(Math.round(report.avgHappiness)) + ".</p>" +
    "<p>Family bonds " + esc(Math.round(report.bonds)) + ".</p>" +
    "<p>Luck share: " + esc(luck) + ". The best asset year was " + esc(baht(report.bestAssetYear)) + ".</p>" +
    "<div class=\"stars\"><p>" + (report.starNoInformal ? "Star: no handshake loan." : "A handshake loan was signed.") + "</p>" +
    "<p>" + (report.starReserve ? "Star: ten years with a six-month reserve." : "Reserve star: best run " + report.reserveBest + " year(s).") + "</p></div>" +
    "<p>" + esc(report.ssoPension > 0
      ? "Social Security old-age pension from 55: about " + baht(report.ssoPension) + " a month."
      : report.ssoMonths > 0
        ? "Social Security: " + report.ssoMonths + " of the 180 months a pension needs. Fewer months pay a one-off refund instead."
        : "No Social Security months on the books.") + "</p>" +
    "<p>" + esc(civilLine(report.civil)) + "</p>" +
    "<p>Scam cards taken: " + esc(report.scamCount) + ".</p></section>";
}

function civilLine(civil) {
  if (!civil || !(civil.years > 0)) return "No civil-service pension is on the books.";
  if (civil.monthly > 0) return "Civil pension about " + baht(civil.monthly) + " a month.";
  if (civil.gratuity > 0) return "Civil gratuity about " + baht(civil.gratuity) + ", a lump rather than a monthly pension (under 25 years of service).";
  return "Under ten years of civil service there is no state gratuity. The กบข balance is what leaves with you.";
}

function screenYear() {
  if (life.phase === "ended") return reviewBlock(life.lastStatement, false) + statementBlock(life.lastStatement, "Year-end") + endingBlock() + formulasBlock();
  let next = "";
  if (life.phase === "summary") {
    const label = life.age >= 70 ? "Close the book" : "Plan the next year";
    next = goBtn("ack", label);
  } else {
    next = "<p>Post the year from Plan. This page fills in when it closes.</p>";
  }
  return quotePanel() + reviewBlock(life.lastStatement, false) + statementBlock(life.lastStatement, "Year-end") + next + formulasBlock() + gateBlock();
}

function applyPlate() {
  let id = "plate-home";
  if (screen === "life" && life) {
    if (tab === "invest") id = "plate-goldshop";
    else if (life.phase === "ended") id = "plate-home";
    else id = plateFor(life);
  }
  document.body.style.setProperty("--plate-image", "url(\"assets/plates/" + id + ".webp\")");
}

function render() {
  const app = $("app");
  const tabs = $("tabs");
  const leave = $("leave-app");
  const back = $("step-back");
  if (!app) return;
  try {
    if (screen !== "life" || !life) {
      screen = "title";
      if (tabs) tabs.hidden = true;
      if (leave) leave.hidden = false;
      if (back) back.hidden = true;
      applyPlate();
      app.innerHTML = screenTitle();
      dress(app);
      return;
    }
    if (tabs) tabs.hidden = false;
    if (leave) leave.hidden = true;
    if (back) back.hidden = false;
    const buttons = tabs ? tabs.querySelectorAll("button") : [];
    for (let i = 0; i < buttons.length; i += 1) {
      const on = buttons[i].getAttribute("data-id") === tab;
      if (on) buttons[i].setAttribute("aria-current", "page");
      else buttons[i].removeAttribute("aria-current");
    }
    setBooksPressed(!!life.books);
    applyPlate();
    let html = "";
    if (tab === "work") html = screenWork();
    else if (tab === "money") html = screenMoney();
    else if (tab === "invest") html = screenInvest();
    else if (tab === "choices") html = screenChoices();
    else if (tab === "year") html = screenYear();
    else html = screenPlan();
    app.innerHTML = html;
    dress(app);
    paintCharts();
    wireImages();
    const quote = pending ? app.querySelector(".quote") : null;
    if (quote && quote.scrollIntoView) quote.scrollIntoView({ block: "start" });
  } catch (err) {
    app.innerHTML = "<section class=\"sheet\"><h2>The page stopped</h2><p>" + esc(err && err.message ? err.message : "Unknown") + "</p></section>";
  }
}

function paintCharts() {
  const nodes = document.querySelectorAll("canvas[data-spark]");
  for (let i = 0; i < nodes.length; i += 1) {
    const id = nodes[i].getAttribute("data-spark");
    if (id === "net-worth") drawSparkline(nodes[i], netWorthSeries(), "#1a3a40");
    else drawSparkline(nodes[i], historyOf(id));
  }
}

function wireImages() {
  const nodes = document.querySelectorAll("img.art");
  for (let i = 0; i < nodes.length; i += 1) {
    nodes[i].addEventListener("error", function onErr() {
      nodes[i].hidden = true;
      const fb = nodes[i].parentElement && nodes[i].parentElement.querySelector(".fallback");
      if (fb) fb.hidden = false;
    });
  }
}

function after(result) {
  if (result && result.ok === false) {
    toast(result.reason || "That did not go through.");
    return;
  }
  pending = null;
  persist();
  render();
}

function download() {
  if (!life) return;
  const blob = new Blob([serialize(life)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "baht-life.json";
  link.click();
  URL.revokeObjectURL(url);
}

function hustlePoints(id) {
  const have = life.hustles || [];
  for (let i = 0; i < have.length; i += 1) if (have[i].id === id) return have[i].points;
  return 0;
}

function onAct(el) {
  const name = el.getAttribute("data-act");
  if (name === "sound") {
    const on = el.getAttribute("aria-pressed") !== "true";
    setSound(on);
    el.setAttribute("aria-pressed", on ? "true" : "false");
    el.setAttribute("aria-label", on ? "Sound on" : "Sound off");
    if (on) playClick();
    return;
  }
  if (name === "books") {
    const on = el.getAttribute("aria-pressed") !== "true";
    setBooksPressed(on);
    if (life) {
      life.books = on;
      persist();
      if (screen === "life") render();
    }
    return;
  }
  if (name !== "books" && name !== "sound") playClick();
  if (name === "start") return startLife();
  if (name === "continue") {
    life = readSave();
    if (!life) return toast("No ledger is stored on this browser.");
    screen = "life";
    tab = "card";
    pending = null;
    setBooksPressed(!!life.books);
    render();
    return;
  }
  if (name === "tab") {
    tab = el.getAttribute("data-id") || "card";
    pending = null;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (name === "currency") {
    setDollars(!inDollars());
    showCurrency();
    render();
    $("toast").hidden = true;
    if (inDollars()) { toast(" "); $("toast").textContent = "Now in dollars. In this game, 1 dollar is " + RATE + " baht."; } else toast("Now in baht.");
    return;
  }
  if (name === "cancel") {
    pending = null;
    render();
    return;
  }
  if (!life) return;
  if (name === "go-year") { tab = "year"; render(); return; }
  if (name === "open-year") return after(openYear(life));
  if (name === "live") {
    if (life.pace === "quarter") return after(resolveQuarter(life));
    resolveYear(life);
    return after({ ok: true });
  }
  if (name === "ack") {
    acknowledgeYear(life);
    tab = life.phase === "ended" ? "year" : "card";
    return after({ ok: true });
  }
  if (name === "choose") return after(chooseEvent(life, el.getAttribute("data-id"), el.getAttribute("data-choice")));
  if (name === "cautious") {
    let guard = 0;
    while (life.eventsPending && life.eventsPending.length && guard < 8) {
      const eventId = life.eventsPending[0].eventId;
      const event = eventById(eventId);
      if (!event || !event.choices || !event.choices[0]) break;
      const result = chooseEvent(life, eventId, event.choices[0].id);
      if (!result.ok) return after(result);
      guard += 1;
    }
    return after({ ok: true });
  }
  if (name === "employ") return after(employ(life, el.getAttribute("data-id")));
  if (name === "quit") return after(quitJob(life));
  if (name === "hustle") {
    const id = el.getAttribute("data-id");
    const def = byId(HUSTLES, id);
    if (def && def.needs === "motorcycle" && !life.hasMotorcycle && Number(el.getAttribute("data-delta")) > 0) {
      return toast("Delivery needs a motorcycle.");
    }
    return after(setHustle(life, id, hustlePoints(id) + Number(el.getAttribute("data-delta"))));
  }
  if (name === "rest") {
    const report = timeReport(life);
    const current = life.healthManual ? life.healthPoints : report.health;
    setHealthPoints(life, current + Number(el.getAttribute("data-delta")));
    return after({ ok: true });
  }
  if (name === "auto-rest") {
    life.healthManual = false;
    life.healthPoints = 0;
    return after({ ok: true });
  }
  if (name === "buy-quote") {
    const id = el.getAttribute("data-id");
    const input = $("spend-" + id);
    const typed = input ? Number(input.value) : 0;
    const inst = instrumentById(id);
    const spend = inDollars() && !(inst && inst.group === "gold") ? Math.round(typed * RATE) : typed; // the ledger counts in baht
    const quote = quoteBuy(life, id, spend);
    if (!quote.ok) return toast(quote.reason);
    pending = { type: "buy", id: id, spend: spend, quote: quote };
    render();
    return;
  }
  if (name === "buy-confirm" && pending && pending.type === "buy") {
    return after(buyInstrument(life, pending.id, pending.spend));
  }
  if (name === "sell-quote") {
    const id = el.getAttribute("data-id");
    const fraction = Number(el.getAttribute("data-fraction"));
    const quote = quoteSell(life, id, fraction);
    if (!quote.ok) return toast(quote.reason);
    pending = { type: "sell", id: id, fraction: fraction, quote: quote };
    render();
    return;
  }
  if (name === "sell-confirm" && pending && pending.type === "sell") {
    return after(sellHolding(life, pending.id, pending.fraction));
  }
  if (name === "deal") {
    const result = acceptDeal(life, el.getAttribute("data-id"), el.getAttribute("data-finance") === "1");
    if (result && result.ok) declineDeal(life, el.getAttribute("data-id"));
    return after(result);
  }
  if (name === "decline") return after(declineDeal(life, el.getAttribute("data-id")));
  if (name === "venture") {
    const patch = {};
    patch[el.getAttribute("data-key")] = el.getAttribute("data-value") === "1";
    return after(setVenture(life, el.getAttribute("data-id"), patch));
  }
  if (name === "move") return after(moveProvince(life, el.getAttribute("data-id")));
  if (name === "housing") return after(setHousingTier(life, el.getAttribute("data-tier")));
  if (name === "spend") return after(setSpendStyle(life, el.getAttribute("data-style")));
  if (name === "sweep") return after(setSweepTarget(life, el.getAttribute("data-target")));
  if (name === "partner") return after(setPartner(life, el.getAttribute("data-mode")));
  if (name === "child") return after(addChild(life, el.getAttribute("data-how")));
  if (name === "school") return after(setSchoolTier(life, el.getAttribute("data-tier")));
  if (name === "policy") {
    const key = el.getAttribute("data-key");
    return after(setPolicy(life, key, !life.policies[key]));
  }
  if (name === "helmet") return after(setHelmet(life, !life.helmet));
  if (name === "debt") return after(setDebtPolicy(life, el.getAttribute("data-value")));
  if (name === "train") {
    const result = startTraining(life, el.getAttribute("data-kind"));
    if (result && result.ok && result.passed === true) toast("Passed.");
    if (result && result.ok && result.passed === false) toast("Not this sitting.");
    return after(result);
  }
  if (name === "car") return after(buyVehicle(life, "car", Number(el.getAttribute("data-price")), el.getAttribute("data-finance") === "1"));
  if (name === "moto") return after(buyVehicle(life, "moto", Number(el.getAttribute("data-price")), el.getAttribute("data-finance") === "1"));
  if (name === "handshake-ask") { pending = { type: "handshake" }; render(); return; }
  if (name === "handshake-confirm") return after(takeHandshake(life, 20000));
  if (name === "title-ask") { pending = { type: "title" }; render(); return; }
  if (name === "title-confirm") return after(takeTitleLoan(life));
  if (name === "download") return download();
  if (name === "end-ask") { pending = { type: "end" }; tab = "choices"; render(); return; }
  if (name === "end-confirm") {
    closeBook(life, "choice");
    tab = "year";
    return after({ ok: true });
  }
}

function startLife() {
  const seedText = valueOf("life-seed").trim();
  let seed;
  if (seedText) {
    const n = Number(seedText);
    seed = Number.isFinite(n) ? n : seedText;
  }
  life = createLife({
    name: valueOf("life-name") || "You",
    age: Number(valueOf("life-age")) || 22,
    family: valueOf("life-family") || "ordinary",
    province: valueOf("life-province") || "bangkok",
    education: valueOf("life-education") || "public-bachelor",
    field: valueOf("life-field") || "general",
    difficulty: valueOf("life-difficulty") || "household",
    pace: valueOf("life-pace") || "year",
    books: booksOn(),
    seed: seed,
  });
  screen = "life";
  tab = "card";
  pending = null;
  persist();
  render();
}

function onStepBack() {
  playClick();
  if (pending) {
    pending = null;
    render();
    return;
  }
  if (screen === "life" && tab !== "card") {
    tab = "card";
    render();
    return;
  }
  screen = "title";
  render();
}

function boot() {
  document.addEventListener("click", function (event) {
    const el = event.target.closest("[data-act]");
    if (!el) return;
    onAct(el);
  });
  const back = $("step-back");
  if (back) back.addEventListener("click", onStepBack);
  document.addEventListener("change", function (event) {
    const input = event.target;
    if (!input || input.id !== "import-file" || !input.files || !input.files[0]) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        life = deserialize(String(reader.result || ""));
        screen = "life";
        tab = "card";
        pending = null;
        setBooksPressed(!!life.books);
        persist();
        render();
      } catch (err) {
        toast(err.message || "That file is not a Money Plan ledger.");
      }
    };
    reader.readAsText(input.files[0]);
  });
  showCurrency();
  render();
}

boot();
