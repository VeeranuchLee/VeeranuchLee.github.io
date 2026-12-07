import {
  SCENARIOS,
  ROOM_TYPES,
  RATES,
  getScenario,
  DISEASES,
  calendarOf,
  bedCount,
  occupiedCount,
  icuBedCount,
  queueCounts,
  occupancyRatio,
  alosOf,
  scoreLabel,
  glossaryEntries,
  agingGrid,
  eventDef,
  dfSplit,
  registrationOpen,
  payables,
  coverage,
  contractDecided,
  leaseMonthly,
  straightLineMonthly,
} from "../sim/index.js";
import { sol, pct, num, esc } from "./format.js";
import { tone, roomArt, hasArt } from "./art.js";

const BY_ID = new Map(DISEASES.map((d) => [d.id, d]));

const REV = [
  ["capitation", "Capitation"],
  ["chronic", "Chronic"],
  ["highCost", "Expensive roster cases"],
  ["commonsOpd", "Commons outpatient"],
  ["commonsIpd", "Commons inpatient"],
  ["dialysis", "Dialysis"],
  ["covenant", "Covenant"],
  ["cover", "Cover"],
  ["selfPay", "Self-pay"],
  ["other", "Other"],
];

const EXP = [
  ["wages", "Wages"],
  ["dfPay", "Doctor fees paid out"],
  ["drugs", "Drugs and scans"],
  ["supplies", "Food, linen, supplies"],
  ["upkeep", "Utilities and upkeep"],
  ["referrals", "Members referred out"],
  ["depreciation", "Depreciation"],
  ["maintenance", "Maintenance"],
  ["lease", "Leases"],
  ["interest", "Loan interest"],
  ["clawback", "Clawbacks"],
  ["badDebt", "Bad debt"],
  ["marketing", "Marketing"],
];

const PAYER_WORD = { roster: "Roster", commons: "Commons", covenant: "Covenant", cover: "Cover", self: "Self-pay" };

function payerChip(payer) {
  return '<span class="chip payer-' + esc(payer) + '">' + esc(PAYER_WORD[payer] || payer) + "</span>";
}

const ROOM_LINE = {
  clinic: "Outpatient chairs",
  lab: "Bloods and films",
  theatre: "240 theatre minutes a day",
  ct: "CT scanner",
  mri: "MRI scanner",
  waiting: "A softer queue",
  records: "Keeps the registration list",
};

function diseaseName(id) {
  const row = BY_ID.get(id);
  return row ? row.name : id;
}

function frame(id, round, label) {
  const cls = round ? "frame round" : "frame wide";
  const inner = label && !hasArt(id) ? '<span class="initials" aria-hidden="true">' + esc(label) + "</span>" : "";
  return (
    '<span class="' +
    cls +
    '" data-art="' +
    esc(id) +
    '" style="background:' +
    tone(id) +
    '">' +
    inner +
    "</span>"
  );
}

function initials(name) {
  return String(name || "")
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-z]/g, "").charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function seating(state) {
  // Beds are one pool in the simulation. The picture fills each ward up to its beds,
  // so a card never shows more people than it has beds.
  const map = {};
  for (const plot of state.plots) map[plot.id] = [];
  const wards = state.plots.filter((p) => p.built && p.kind === "ward");
  const icus = state.plots.filter((p) => p.built && p.kind === "icu");
  const seat = (people, rooms, spill) => {
    let r = 0;
    for (const person of people) {
      while (r < rooms.length && map[rooms[r].id].length >= (rooms[r].beds || 0)) r += 1;
      if (r < rooms.length) map[rooms[r].id].push(person);
      else spill.push(person);
    }
  };
  const over = [];
  seat(state.patients.filter((p) => p.phase === "icu"), icus, over);
  seat(state.patients.filter((p) => p.phase === "ward"), wards, over);
  const left = [];
  seat(over, wards.concat(icus), left);
  return map;
}

export function menuHtml(hasGame) {
  const cards = SCENARIOS.map((s) => {
    const note = s.glossaryFirst ? " The glossary opens first." : "";
    return (
      '<button type="button" class="choice" data-act="scenario" data-id="' +
      s.id +
      '"><span class="choice-kicker">Scenario ' +
      s.id +
      '</span><span class="choice-title">' +
      esc(s.title) +
      '</span><span class="choice-blurb">' +
      esc(s.blurb + note) +
      "</span></button>"
    );
  }).join("");
  const resume = hasGame
    ? '<button type="button" class="choice resume" data-act="resume"><span class="choice-title">Return to the ward</span><span class="choice-blurb">The hospital in memory is still here. A new scenario replaces it.</span></button>'
    : "";
  return (
    '<div class="menu-wrap">' +
    '<header class="mast">' +
    frame("key-art", false) +
    "<div><p class=\"kicker\">Mallow General</p><h1>A hospital and its two books</h1>" +
    "<p class=\"lede\">Hire for a salary, a doctor fee, or a hybrid. Accept a payer for the year. Watch what the statement earns and what the cash book actually receives.</p></div></header>" +
    '<div class="scenarios">' +
    '<button type="button" class="choice tutorial" data-act="scenario" data-id="1" data-tutorial="1"><span class="choice-kicker">Tutorial</span><span class="choice-title">Three mornings with Auntie Pim</span><span class="choice-blurb">One self-pay patient, Copper Cough. Hire one doctor. Story mode or the formulas.</span></button>' +
    cards +
    resume +
    "</div>" +
    '<p class="menu-foot"><button type="button" class="btn" data-act="load">Load saved month</button> <span>Currency is the Sol (S). Sound is a soft blip you can turn off.</span></p>' +
    "</div>"
  );
}

export function topHtml(state, speed) {
  const cal = calendarOf(state.day);
  const beds = bedCount(state);
  const occ = beds > 0 ? occupiedCount(state) / beds : 0;
  const label = scoreLabel(state.solvencyScore, state.careScore);
  const banner = state.lost
    ? '<button type="button" class="banner bad" data-act="end">' + esc(state.lossReason) + " See the results.</button>"
    : state.won
      ? '<button type="button" class="banner good" data-act="end">The scenario line is met. See the results.</button>'
      : "";
  const speeds = [0, 1, 3]
    .map((n) => {
      const name = n === 0 ? "Pause" : n + "×";
      return (
        '<button type="button" class="seg" data-act="speed" data-n="' +
        n +
        '" aria-pressed="' +
        (speed === n ? "true" : "false") +
        '">' +
        name +
        "</button>"
      );
    })
    .join("");
  const gauge = (name, value) =>
    '<span class="gauge"><span class="gauge-top"><span>' +
    name +
    '</span><b class="money">' +
    num(value, 0) +
    '</b></span><span class="gauge-bar"><span style="width:' +
    Math.max(2, Math.min(100, value)).toFixed(0) +
    '%"></span></span></span>';
  return (
    '<div class="hud">' +
    '<div class="hud-id"><span class="date">Year ' +
    cal.year +
    " · Month " +
    cal.month +
    " · Day " +
    cal.date +
    '</span><span class="money cash' +
    (state.cash < 0 ? " neg" : "") +
    '">' +
    sol(state.cash) +
    "</span></div>" +
    '<div class="hud-gauges">' +
    gauge("Care", state.careScore) +
    gauge("Solvency", state.solvencyScore) +
    '<span class="verdict">' +
    esc(label) +
    "</span></div>" +
    '<div class="hud-clock"><span class="segs" role="group" aria-label="Clock">' +
    speeds +
    '</span><button type="button" class="btn primary" data-act="morning">Next morning</button></div>' +
    "</div>" +
    '<div class="hud-sub"><p class="occ-line">Beds <b class="money">' +
    occupiedCount(state) +
    "/" +
    beds +
    '</b> · occupancy today <b class="money">' +
    pct(occ) +
    '</b> · average stay <b class="money">' +
    (state.totals.discharges ? num(alosOf(state), 1) : "–") +
    "</b> days</p>" +
    '<span class="hud-tools"><button type="button" class="btn small" data-act="glossary">Glossary</button><button type="button" class="btn small" data-act="save">Save</button></span></div>' +
    banner
  );
}

export function floorHtml(state) {
  const seats = seating(state);
  const cards = state.plots
    .map((plot) => {
      if (!plot.built) {
        return (
          '<button type="button" class="plot empty" data-act="plot" data-id="' +
          plot.id +
          '" aria-label="Empty plot. Build here."><span class="plus" aria-hidden="true">+</span><span class="plot-meta">Build</span></button>'
        );
      }
      const people = seats[plot.id] || [];
      let meta = "";
      if (plot.beds) {
        const dots = [];
        for (let i = 0; i < plot.beds; i += 1) {
          const p = people[i];
          dots.push(
            p
              ? '<span class="bed full" title="' + esc(p.name + ", " + diseaseName(p.diseaseId)) + '" style="background:' + tone("bug-" + p.diseaseId) + '"></span>'
              : '<span class="bed"></span>'
          );
        }
        meta =
          '<span class="beds" aria-label="' +
          people.length +
          " of " +
          plot.beds +
          ' beds in use">' +
          dots.join("") +
          '</span><span class="plot-meta"><b class="money">' +
          people.length +
          "/" +
          plot.beds +
          "</b> beds" +
          (plot.kind === "icu" ? " · ICU" : "") +
          "</span>";
      } else {
        meta = '<span class="plot-meta">' + esc(ROOM_LINE[plot.kind] || plot.kind) + (plot.leased ? " · leased" : "") + "</span>";
      }
      return (
        '<button type="button" class="plot kind-' +
        esc(plot.kind) +
        '" data-act="plot" data-id="' +
        plot.id +
        '">' +
        frame(roomArt(plot.kind), false) +
        '<span class="plot-name">' +
        esc(plot.name) +
        "</span>" +
        meta +
        "</button>"
      );
    })
    .join("");
  return '<div class="floor">' + cards + "</div>";
}

export function tabsHtml(tab, waiting) {
  const tabs = [
    ["today", "Today"],
    ["staff", "Staff"],
    ["contracts", "Contracts"],
    ["ledger", "Ledger"],
    ["events", "Events"],
  ];
  return tabs
    .map(([id, label]) => {
      const badge = id === "events" && waiting ? '<span class="badge">' + waiting + "</span>" : "";
      return (
        '<button type="button" class="tab" data-act="tab" data-tab="' +
        id +
        '" aria-pressed="' +
        (tab === id ? "true" : "false") +
        '">' +
        label +
        badge +
        "</button>"
      );
    })
    .join("");
}

function patientRows(state) {
  const order = { icu: 0, ward: 1, holding: 2, theatre: 3, scanner: 4, clinic: 5 };
  const all = state.patients.filter((p) => p.phase !== "gone");
  const rows = all.slice().sort((a, b) => (order[a.phase] ?? 9) - (order[b.phase] ?? 9)).slice(0, 16);
  if (!rows.length) return '<p class="quiet">The porch is quiet.</p>';
  const more = all.length > rows.length ? '<p class="meta">and ' + (all.length - rows.length) + " more in the queues.</p>" : "";
  return (
    rows
      .map((p) => {
        const age = (p.age || "adult").toLowerCase();
        const bug = "bug-" + p.diseaseId;
        const inBed = p.phase === "ward" || p.phase === "icu";
        const actions = inBed
          ? '<button type="button" class="btn small" data-act="hold" data-id="' +
            p.id +
            '"' +
            (p.holdOne ? " disabled" : "") +
            '>Hold tonight</button><button type="button" class="btn small" data-act="discharge" data-id="' +
            p.id +
            '">Send home</button>'
          : "";
        const where = { ward: "Ward", icu: "ICU", holding: "Waiting for a bed", theatre: "Theatre queue", scanner: "Scanner queue", clinic: "Clinic queue" }[p.phase] || p.phase;
        const stay = inBed
          ? where + ' · night <b class="money">' + num(p.nights || 0, 0) + "</b> of " + p.clinicalStay
          : esc(where);
        return (
          '<article class="person">' +
          '<span class="faces">' +
          frame("patient-" + age, true) +
          '<span class="bugface">' +
          frame(bug, true, initials(diseaseName(p.diseaseId))) +
          "</span></span>" +
          '<div class="person-body"><p class="person-line"><b>' +
          esc(p.name) +
          "</b> " +
          payerChip(p.payer) +
          '</p><p class="meta">' +
          esc(diseaseName(p.diseaseId)) +
          " · " +
          stay +
          (p.early ? ' · <span class="warn">early</span>' : "") +
          (p.infected ? ' · <span class="warn">infection</span>' : "") +
          "</p>" +
          (actions ? '<p class="row-actions">' + actions + "</p>" : "") +
          "</div></article>"
        );
      })
      .join("") + more
  );
}

function ghostRows(state) {
  if (!state.ghosts.length) return "<p>No discharge to compare yet.</p>";
  return state.ghosts
    .map((g) => {
      const mark = g.actual < g.clinical ? "left early" : g.actual > g.clinical ? "held past the clinical day" : "left on the clinical day";
      return (
        "<li><b>" +
        esc(g.name) +
        "</b>, " +
        esc(g.disease) +
        ": clinical " +
        g.clinical +
        " nights, stayed " +
        g.actual +
        " (" +
        mark +
        ").</li>"
      );
    })
    .join("");
}

function todayHtml(state) {
  const q = queueCounts(state);
  const beds = bedCount(state);
  const t = state.today || {};
  const mark = state.hearthmark.tier
    ? "Hearthmark " + state.hearthmark.tier
    : state.hearthmark.lapsed
      ? "Hearthmark lapsed"
      : "No Hearthmark yet";
  const tile = (label, value, sub, warn) =>
    '<div class="tile' + (warn ? " warn" : "") + '"><span class="tile-label">' + label + '</span><b class="money">' + value + "</b>" + (sub ? '<span class="tile-sub">' + sub + "</span>" : "") + "</div>";
  const short = state.lastShortfall || 0;
  const alerts = [];
  if (state.diverting) alerts.push("Emergencies are diverting.");
  if (state.stockout) alerts.push("The wholesaler has stopped deliveries.");
  if (state.payrollUnpaid > 0) alerts.push("Payroll is " + state.payrollArrearsDays + " days late.");
  if (state.dfUnpaid > 0) alerts.push("Doctor fees are late.");
  return (
    '<section class="today">' +
    tutorialBlock(state) +
    (alerts.length ? '<p class="banner bad">' + esc(alerts.join(" ")) + "</p>" : "") +
    '<div class="tiles">' +
    tile("Clinic queue", q.clinic, "seen by a doctor") +
    tile("Waiting for a bed", q.holding, "", q.holding > 0) +
    tile("Scanner · theatre", q.scanner + " · " + q.theatre) +
    tile("Nursing hours", num(t.nurseHours || 0, 0) + "/" + num(t.targetHours || 0, 0), short > 0 ? Math.round(short * 100) + "% short" : "covered", short > 0.15) +
    tile("Occupancy so far", pct(occupancyRatio(state)), "sweet band is near 82%", occupancyRatio(state) > 0.9) +
    tile("ICU beds", icuBedCount(state), esc(mark)) +
    (state.contracts.roster.accepted ? tile("Roster pool left", sol(state.contracts.roster.poolRemaining || 0), "for AdjRW 2 or more") : "") +
    ((state.totals.referred || 0) > 0 ? tile("Referred out", num(state.totals.referred, 0), "members seen elsewhere, on your bill", true) : "") +
    "</div>" +
    "<h3>In the house</h3>" +
    patientRows(state) +
    "<h3>Ghost of the clinical day</h3><ul class=\"ghosts\">" +
    ghostRows(state) +
    "</ul></section>"
  );
}

function tutorialBlock(state) {
  if (!state.tutorial && !state.lastBill) return "";
  const copy = tutorialCopy(state);
  const text = state.voice === "books" ? copy.books : copy.story;
  const active = state.tutorial && state.tutorial.active;
  return (
    '<article class="pim">' +
    frame("staff-pim", true) +
    '<div class="pim-body"><h3>Auntie Pim <span class="meta">senior nurse</span></h3><p>' +
    (active ? "Three mornings. One hire. Then the ordinary days." : "The lesson is on the bill.") +
    '</p><pre class="lesson">' +
    esc(text) +
    "</pre>" +
    '<p class="row-actions"><button type="button" class="btn" data-act="voice" data-voice="story" aria-pressed="' +
    (state.voice === "story") +
    '">Story</button><button type="button" class="btn" data-act="voice" data-voice="books" aria-pressed="' +
    (state.voice === "books") +
    '">Books</button></p></div></article>'
  );
}

export function tutorialCopy(state) {
  const bill = state.lastBill;
  if (!bill || !bill.bill) {
    return {
      story:
        "Bo has Copper Cough and will stay two nights if you let the clinical day stand. The room default is 4,500 S a night. Drugs will cost whatever the nights use. The doctor fee is its own line, default 600 S. Hire a salaried doctor and the hospital keeps that line. Hire a visitor and they take 85% (a famous name takes 92%). Hire nobody and a locum takes 85%.",
      books:
        "clinical stay = 2 nights\nroom default = 4,500 S / night\nDF default = 600 S, its own line\nlocum or visitor = round(DF × 85) / 100\nfamous hospital cut = 8%",
    };
  }
  const b = bill.bill;
  const doc = state.staff.find((s) => s.id === bill.doctorId);
  const gross = bill.dfGross || b.df || 0;
  let storySplit = "";
  let booksSplit = "";
  if (!doc) {
    const split = dfSplit(gross, { famous: false });
    storySplit =
      "No doctor was on the ward, so a locum keeps " +
      sol(split.doctor) +
      " of the " +
      sol(b.df) +
      " doctor fee. The hospital keeps " +
      sol(split.hospital) +
      ".";
    booksSplit = "locum = round(" + gross + " × 85) / 100 = " + split.doctor + "\nhospital cut = " + split.hospital;
  } else if (doc.payMode === "salary") {
    storySplit =
      doc.name +
      " is salaried, so the hospital keeps the whole " +
      sol(b.df) +
      " doctor fee. The salary does not change because Bo walked in.";
    booksSplit = "salary doctor: DF " + b.df + " stays in hospital revenue\npayroll is a separate line";
  } else {
    const split = dfSplit(gross, { famous: !!doc.famous });
    storySplit =
      doc.name +
      " keeps " +
      sol(split.doctor) +
      ". The hospital cut is " +
      split.cutPct +
      "%, " +
      sol(split.hospital) +
      ".";
    booksSplit =
      "doctor = round(" + gross + " × " + (100 - split.cutPct) + ") / 100 = " + split.doctor + "\nhospital = " + split.hospital;
  }
  const markup = Math.round((state.prices.drugMarkup || 0) * 100);
  const story =
    "Bo stayed " +
    bill.nights +
    " nights with Copper Cough. The room is " +
    sol(state.prices.roomPerNight) +
    " a night, so the room line is " +
    sol(b.room) +
    ". The drugs cost the hospital " +
    sol(b.drugCost) +
    ". The markup is " +
    markup +
    "%, so the drug line is " +
    sol(b.drugCharge) +
    ". The doctor fee is its own line, " +
    sol(b.df) +
    ". " +
    storySplit;
  const books =
    "room = " +
    bill.nights +
    " × " +
    state.prices.roomPerNight +
    " = " +
    b.room +
    "\ndrugCharge = round(" +
    b.drugCost +
    " × " +
    (100 + markup) +
    ") / 100 = " +
    b.drugCharge +
    "\nhospital consult = " +
    b.consultHospital +
    "\nDF = " +
    b.df +
    "\n" +
    booksSplit +
    "\ntotal = " +
    b.total +
    "\ndeposit " +
    Math.round((state.prices.deposit || 0) * 100) +
    "% = " +
    b.deposit;
  return { story, books };
}

function staffHtml(state) {
  const ROLE = { hospitalist: "Doctor", visitor: "Visiting doctor", rn: "Nurse", aide: "Aide", radiographer: "Radiographer", pharmacist: "Pharmacist", clerk: "Clerk" };
  const people = state.staff
    .map((s) => {
      const pay =
        s.payMode === "df"
          ? "Doctor fee · hospital keeps " + (s.famous ? "8%" : "15%")
          : s.payMode === "hybrid"
            ? "Hybrid · floor " + sol(s.salary) + " a month"
            : "Salary " + sol(s.role === "rn" ? state.rnSalary : s.salary) + " a month";
      const scheme =
        s.payMode === "df"
          ? '<button type="button" class="btn small" data-act="scheme" data-id="' +
            s.id +
            '" data-flag="schemeFee" aria-pressed="' +
            s.schemeFee +
            '">Scheme fee</button><button type="button" class="btn small" data-act="scheme" data-id="' +
            s.id +
            '" data-flag="halfDayGuarantee" aria-pressed="' +
            s.halfDayGuarantee +
            '">Half-day 3,200 S</button>'
          : "";
      const canDismiss = !(s.id === "pim" && state.tutorial && state.tutorial.active);
      const dismiss = canDismiss
        ? '<button type="button" class="btn small quiet-btn" data-act="dismiss" data-id="' + s.id + '">Dismiss</button>'
        : "";
      return (
        '<article class="person">' +
        frame(s.portrait || "staff-clerk", true) +
        '<div class="person-body"><p class="person-line"><b>' +
        esc(s.name) +
        '</b> <span class="meta">' +
        esc(ROLE[s.role] || s.role) +
        '</span></p><p class="meta money-soft">' +
        esc(pay) +
        "</p>" +
        (scheme || dismiss ? '<p class="row-actions">' + scheme + dismiss + "</p>" : "") +
        "</div></article>"
      );
    })
    .join("");
  return (
    "<section>" +
    '<p class="explain">A salaried doctor treats every payer and the hospital keeps the doctor-fee line. A visitor keeps 85% of that line and skips roster and commons patients unless you add a scheme fee (400 S a visit, 1,200 S an inpatient day) or a half-day of 3,200 S, absorbed when their own fees are higher. A hybrid gets the higher of the floor and their fees, never both.</p>' +
    "<h3>Hire</h3><div class=\"hire\">" +
    hireBtn("hospitalist", "salary", "0", "staff-hospitalist", "Salaried doctor", sol(RATES.pay.hospitalist) + " a month") +
    hireBtn("hospitalist", "hybrid", "0", "staff-hospitalist", "Hybrid doctor", "Floor " + sol(RATES.pay.hybridGuarantee) + " or fees") +
    hireBtn("visitor", "df", "0", "staff-visitor", "Visiting doctor", "Keeps 85% of DF") +
    hireBtn("visitor", "df", "1", "staff-visitor", "Famous visitor", "Keeps 92% of DF") +
    hireBtn("rn", "salary", "0", "staff-rn", "Nurse", sol(state.rnSalary) + " a month") +
    hireBtn("aide", "salary", "0", "staff-aide", "Aide", sol(RATES.pay.aide) + " a month") +
    hireBtn("radiographer", "salary", "0", "staff-radiographer", "Radiographer", sol(RATES.pay.radiographer) + " a month") +
    hireBtn("pharmacist", "salary", "0", "staff-pharmacist", "Pharmacist", sol(RATES.pay.pharmacist) + " a month") +
    hireBtn("clerk", "salary", "0", "staff-clerk", "Clerk", sol(RATES.pay.clerk) + " a month") +
    "</div><p class=\"meta\">A hire mid-month is paid for the days left in it.</p>" +
    "<h3>On the roster <span class=\"meta\">" +
    state.staff.length +
    " people</span></h3>" +
    people +
    "</section>"
  );
}

function hireBtn(role, mode, famous, art, title, detail) {
  return (
    '<button type="button" class="choice hire-card" data-act="hire" data-role="' +
    role +
    '" data-mode="' +
    mode +
    '" data-famous="' +
    famous +
    '">' +
    frame(art, true) +
    '<span class="hire-text"><span class="choice-title">' +
    title +
    '</span><span class="choice-blurb">' +
    esc(detail) +
    "</span></span></button>"
  );
}

function priceField(key, label, value, step) {
  const attr = key === "marketing" ? 'data-policy="marketing"' : 'data-price="' + key + '"';
  return (
    '<label class="field">' +
    esc(label) +
    '<input class="money" ' +
    attr +
    ' type="number" min="0" step="' +
    step +
    '" value="' +
    value +
    '"></label>'
  );
}

function contractsHtml(state) {
  const open = registrationOpen(state);
  const payers = [
    ["roster", "Roster", "1,808 S × N per year, monthly in advance. Chronic drip is 70% of 453 × N × index. Expensive cases, AdjRW at least 2, accrue " + (state.contracts.roster.rate || 12000).toLocaleString("en-US") + " × weight inside a pool of 746 × N."],
    ["commons", "Commons", "Outpatient 1,390 S × M per year, age band within ±20%, in advance. Inpatient is AdjRW × 8,350 × the budget factor, about 75 days later. Dialysis is a separate fee."],
    ["covenant", "Covenant", "Outpatient tariff, branded drugs at cost × 1.22. Inpatient is AdjRW × 7,000 / 10,000 / 13,000 by Hearthmark tier. An audit claws back a jump in case-mix."],
    ["cover", "Cover", "Price list minus the discount you negotiate. Pre-auth above 15,000 S and for MRI, surgery, and ICU. About 8% of those are denied; half of the denials overturn."],
  ];
  const scenario = getScenario(state.scenarioId);
  const cards = payers
    .map(([id, title, blurb]) => {
      const c = state.contracts[id];
      const offered = !!(scenario.offers && scenario.offers[id]);
      const extra =
        id === "roster"
          ? "<p class=\"meta money\">N " + num(c.N, 0) + " · index " + c.chronicIndex + " · pool " + sol(c.poolRemaining || 0) + (c.cut ? " · rate cut" : "") + "</p>"
          : id === "commons"
            ? "<p class=\"meta money\">M " + num(c.M, 0) + " · age factor " + num(c.ageFactor, 2) + "</p>"
            : "";
      const decided = contractDecided(state, id);
      const can = open && !decided;
      const status = c.accepted ? "Accepted for this year" : decided ? "Refused for this year" : "Not accepted";
      const buttons = !offered
        ? '<p class="meta">Not offered to this hospital.</p>'
        : '<p class="row-actions"><button type="button" class="btn" data-act="contract" data-payer="' +
          id +
          '" data-accept="1"' +
          (can ? "" : " disabled") +
          ">Accept</button><button type=\"button\" class=\"btn\" data-act=\"contract\" data-payer=\"" +
          id +
          '" data-accept="0"' +
          (can ? "" : " disabled") +
          '>Refuse</button> <span class="stamp' +
          (c.accepted ? " on" : "") +
          '">' +
          status +
          "</span></p>";
      return '<article class="card contract payer-' + id + (offered ? "" : " dim") + '"><h3>' + title + "</h3><p>" + esc(blurb) + "</p>" + extra + buttons + "</article>";
    })
    .join("");
  const p = state.prices;
  return (
    "<section><h2>Contracts</h2><p>" +
    (open ? "Registration week is open. A yes or a no lasts the year." : "Registration week is closed. You can still edit the price list.") +
    "</p>" +
    cards +
    "<h3>Self-pay price list</h3><p>Self-pay is not a yearly contract. The bill is the list below, doctor fee on its own line, deposit " +
    Math.round(p.deposit * 100) +
    "%, bad debt 2% with the deposit and 9% without.</p>" +
    '<form class="prices" id="price-form">' +
    priceField("roomPerNight", "Room per night", p.roomPerNight, "100") +
    priceField("consultHospital", "Hospital consult", p.consultHospital, "50") +
    priceField("consultDF", "Doctor fee", p.consultDF, "50") +
    priceField("drugMarkup", "Drug markup %", Math.round(p.drugMarkup * 100), "5") +
    priceField("deposit", "Deposit %", Math.round(p.deposit * 100), "5") +
    priceField("ct", "CT price", p.ct, "500") +
    priceField("mri", "MRI price", p.mri, "500") +
    priceField("roomCap", "Cover room cap", p.roomCap, "100") +
    priceField("coverDiscount", "Cover discount %", Math.round(p.coverDiscount * 100), "1") +
    priceField("marketing", "Marketing this month", state.policies.marketing, "1000") +
    "</form>" +
    '<p class="row-actions"><label class="check"><input type="checkbox" data-policy="holdSelfPay"' +
    (state.policies.holdSelfPay ? " checked" : "") +
    "> Hold self-pay an extra night</label>" +
    '<label class="check"><input type="checkbox" data-policy="earlyDischarge"' +
    (state.policies.earlyDischarge ? " checked" : "") +
    "> Discharge a day early when the house is over 90%</label></p></section>"
  );
}

export function ledgerHtml(state, side, canvasId) {
  const book = state.books.month[side];
  const rows = (list) =>
    list
      .map(([key, label]) => {
        return (
          "<tr" +
          (book[key] ? "" : ' class="zero"') +
          "><th scope=\"row\">" +
          label +
          '</th><td class="money">' +
          sol(book[key] || 0) +
          "</td></tr>"
        );
      })
      .join("");
  let rev = 0;
  let exp = 0;
  for (const [key] of REV) rev += book[key] || 0;
  for (const [key] of EXP) exp += book[key] || 0;
  const cashOnly =
    side === "cash"
      ? "<h3>Cash that is not income</h3><table class=\"book\"><tbody><tr><th scope=\"row\">Buildings and machines</th><td class=\"money\">" +
        sol(book.capex || 0) +
        "</td></tr><tr><th scope=\"row\">Loan drawn</th><td class=\"money\">" +
        sol(book.loanDraw || 0) +
        "</td></tr><tr><th scope=\"row\">Loan principal repaid</th><td class=\"money\">" +
        sol(book.loanPrincipal || 0) +
        "</td></tr></tbody></table>"
      : "";
  return (
    '<section class="ledger"><h2>Ledger <span class="meta">this month</span></h2>' +
    '<p class="segs wide" role="group" aria-label="Which book"><button type="button" class="seg" data-act="books" data-side="accrual" aria-pressed="' +
    (side === "accrual") +
    '">Statement (accrual)</button><button type="button" class="seg" data-act="books" data-side="cash" aria-pressed="' +
    (side === "cash") +
    '">Cash book</button></p>' +
    '<p class="meta">' +
    (side === "accrual" ? "What the statement has earned and owes, whether or not the cash has moved." : "Only what actually moved through the till.") +
    "</p>" +
    '<table class="book kv"><tbody><tr><th scope="row">Cash on hand</th><td class="money">' +
    sol(state.cash) +
    '</td></tr><tr><th scope="row">Receivables, still to arrive</th><td class="money">' +
    sol(coverage(state) - state.cash) +
    '</td></tr><tr><th scope="row">Payables and loans</th><td class="money">' +
    sol(payables(state)) +
    "</td></tr></tbody></table>" +
    '<h3>Income</h3><table class="book"><tbody>' +
    rows(REV) +
    '<tr class="total"><th scope="row">Total</th><td class="money">' +
    sol(rev) +
    "</td></tr></tbody></table>" +
    '<h3>Expense</h3><table class="book"><tbody>' +
    rows(EXP) +
    '<tr class="total"><th scope="row">Total</th><td class="money">' +
    sol(exp) +
    '</td></tr><tr class="total grand"><th scope="row">' +
    (side === "accrual" ? "Surplus" : "Net cash from running the place") +
    '</th><td class="money' +
    (rev - exp < 0 ? " neg" : "") +
    '">' +
    sol(rev - exp) +
    "</td></tr></tbody></table>" +
    cashOnly +
    "<h3>Receivables by age</h3>" +
    '<canvas id="' +
    canvasId +
    '" class="aging" aria-label="Receivables aging by payer"></canvas>' +
    '<ul class="legend"><li><i style="background:#c9b39a"></i>0–30 days</li><li><i style="background:#e0a84a"></i>31–60</li><li><i style="background:#d27a4a"></i>61–90</li><li><i style="background:#8e3d55"></i>91 and older</li></ul>' +
    '<p class="meta">The roster settles its chronic 30% at the year end, so that bar is meant to grow old.</p>' +
    '<p class="row-actions"><button type="button" class="btn" data-act="loan" data-amount="500000">Borrow 500,000 S</button>' +
    '<button type="button" class="btn" data-act="loan" data-amount="2000000">Borrow 2,000,000 S</button></p>' +
    "<p class=\"meta\">A loan is cash, not income. Two loans may be open. Payroll unpaid for 30 days ends the run.</p></section>"
  );
}

function eventsHtml(state) {
  const cards = state.inbox
    .filter((c) => !c.resolved)
    .map((c) => {
      const def = eventDef(c.eventId);
      if (!def) return "";
      const text = state.voice === "books" ? def.books : def.story;
      const buttons = def.choices
        .map(
          (choice) =>
            '<button type="button" class="btn" data-act="choice" data-card="' +
            esc(c.id) +
            '" data-choice="' +
            choice.id +
            '">' +
            esc(choice.label) +
            "</button>"
        )
        .join("");
      return (
        '<article class="card"><h3>' +
        esc(def.title) +
        "</h3><p>" +
        esc(text) +
        '</p><p class="row-actions">' +
        buttons +
        "</p></article>"
      );
    })
    .join("");
  const notes = state.notes
    .slice(0, 12)
    .map((n) => "<li>" + esc(calendarOf(n.day).label) + " — " + esc(n.text) + "</li>")
    .join("");
  return (
    "<section><h2>Events</h2>" +
    (cards || "<p>No decision is waiting.</p>") +
    '<p class="row-actions"><button type="button" class="btn" data-act="voice" data-voice="story" aria-pressed="' +
    (state.voice !== "books") +
    '">Story</button><button type="button" class="btn" data-act="voice" data-voice="books" aria-pressed="' +
    (state.voice === "books") +
    '">Books</button></p>' +
    "<h3>Notices</h3><ul>" +
    (notes || "<li>Nothing filed yet.</li>") +
    "</ul></section>"
  );
}

export function panelHtml(state, tab, side) {
  if (tab === "staff") return staffHtml(state);
  if (tab === "contracts") return contractsHtml(state);
  if (tab === "ledger") return ledgerHtml(state, side, "aging");
  if (tab === "events") return eventsHtml(state);
  return todayHtml(state);
}

export function sheetHtml(state, sheet) {
  if (!sheet) return "";
  if (sheet.type === "glossary") return glossaryHtml(state);
  if (sheet.type === "build") return buildHtml(state, sheet.plotId);
  if (sheet.type === "room") return roomHtml(state, sheet.plotId);
  if (sheet.type === "month") return monthHtml(state);
  if (sheet.type === "end") return endHtml(state);
  return "";
}

function glossaryHtml(state) {
  const rows = glossaryEntries(state)
    .map((g) => {
      const extra =
        state.voice === "books" && g.term === "Depreciation"
          ? " Rate card: price / 8 years / 12 months. A 6,000,000 S scanner is 62,500 S a month; the number here is this week's slice of that."
          : "";
      return (
        "<li><b>" +
        esc(g.term) +
        ".</b> " +
        esc(g.sentence + extra) +
        ' <span class="money">' +
        (g.term === "Occupancy" ? num(g.value, 1) + "%" : g.term === "Average stay" ? num(g.value, 1) : g.term === "AdjRW" ? num(g.value, 2) : g.term === "Readmission" ? num(g.value, 0) : sol(g.value)) +
        "</span> <span class=\"meta\">" +
        esc(g.unit) +
        "</span></li>"
      );
    })
    .join("");
  return (
    '<div class="sheet-card"><h2>Glossary</h2><p>Eight words. The number is from this hospital, this week. Reading speed is not the score.</p><ul>' +
    rows +
    '</ul><p class="row-actions"><button type="button" class="btn" data-act="voice" data-voice="story">Story</button><button type="button" class="btn" data-act="voice" data-voice="books">Books</button><button type="button" class="btn" data-act="close">Close</button></p></div>'
  );
}

function buildHtml(state, plotId) {
  const buttons = ROOM_TYPES.map((room) => {
    const upkeep = RATES.cost.upkeep[room.kind] || 0;
    const years = room.capital ? RATES.equip.years : RATES.cost.buildingYears;
    const buy =
      '<button type="button" class="btn" data-act="build" data-kind="' +
      room.kind +
      '" data-how="buy"' +
      (state.cash < room.cost ? " disabled" : "") +
      ">Buy " +
      sol(room.cost) +
      "</button>";
    const lease = room.capital
      ? '<button type="button" class="btn" data-act="build" data-kind="' +
        room.kind +
        '" data-how="lease">Lease ' +
        sol(Math.round(leaseMonthly(room.cost))) +
        " a month</button>"
      : "";
    return (
      '<article class="card build-card">' +
      frame(roomArt(room.kind), false) +
      '<div><h3>' +
      esc(room.name) +
      "</h3><p>" +
      esc(room.blurb) +
      '</p><p class="meta">Depreciation <span class="money">' +
      sol(Math.round(straightLineMonthly(room.cost, years))) +
      "</span> a month over " +
      years +
      " years" +
      (upkeep ? ' · upkeep <span class="money">' + sol(upkeep) + "</span> a month" : "") +
      (room.capital ? ' · maintenance <span class="money">' + sol(Math.round((room.cost * RATES.equip.maintainPct) / 1200)) + "</span>" : "") +
      '</p><p class="row-actions">' +
      buy +
      lease +
      "</p></div></article>"
    );
  }).join("");
  return (
    '<div class="sheet-card" role="dialog" aria-label="Build"><h2>Build on an empty plot</h2><p>Cash on hand <span class="money">' +
    sol(state.cash) +
    "</span>. Buying spends the cash today and spreads the price over the years on the statement. A lease is only for the scanners: no asset, a dearer monthly bill, and two missed payments send it back.</p>" +
    '<div class="build-grid">' +
    buttons +
    '</div><p class="row-actions"><button type="button" class="btn" data-act="close">Close</button></p></div>'
  );
}

function roomHtml(state, plotId) {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot) return "";
  const seats = seating(state)[plot.id] || [];
  const names = seats.map((p) => "<li>" + esc(p.name) + " · " + esc(diseaseName(p.diseaseId)) + "</li>").join("");
  return (
    '<div class="sheet-card">' +
    frame(roomArt(plot.kind), false) +
    "<h2>" +
    esc(plot.name) +
    "</h2><p>" +
    esc(plot.kind) +
    (plot.leased ? " · leased" : "") +
    (plot.beds ? " · " + plot.beds + " beds" : "") +
    "</p><ul>" +
    (names || "<li>No one is assigned to this room on the plan.</li>") +
    '</ul><p><button type="button" class="btn" data-act="close">Close</button></p></div>'
  );
}

function monthHtml(state) {
  const closed = state.closedMonths[state.closedMonths.length - 1];
  if (!closed) return "";
  const cal = calendarOf(Math.max(0, Math.floor((state.day - 1) / 30) * 30 - 1));
  const line = ([key, label]) => {
    const a = closed.accrual[key] || 0;
    const c = closed.cash[key] || 0;
    if (!a && !c) return "";
    return '<tr><th scope="row">' + label + '</th><td class="money">' + sol(a) + '</td><td class="money">' + sol(c) + "</td></tr>";
  };
  let ra = 0, rc = 0, ea = 0, ec = 0;
  for (const [k] of REV) { ra += closed.accrual[k] || 0; rc += closed.cash[k] || 0; }
  for (const [k] of EXP) { ea += closed.accrual[k] || 0; ec += closed.cash[k] || 0; }
  const gap = ra - ea - (rc - ec);
  const why =
    Math.abs(gap) < 1
      ? "The two books agree this month."
      : gap > 0
        ? "The statement is " + sol(gap) + " ahead of the till. That is money earned and not yet received, or costs like depreciation that never leave as cash."
        : "The till is " + sol(-gap) + " ahead of the statement. Old claims arrived, or this month paid for things the statement counted earlier.";
  return (
    '<div class="sheet-card month" role="dialog" aria-label="Month close"><p class="kicker">Month close</p><h2>Year ' +
    cal.year +
    ", month " +
    cal.month +
    "</h2>" +
    '<table class="book two"><thead><tr><th></th><th scope="col">Statement</th><th scope="col">Cash book</th></tr></thead><tbody>' +
    REV.map(line).join("") +
    '<tr class="total"><th scope="row">Income</th><td class="money">' + sol(ra) + '</td><td class="money">' + sol(rc) + "</td></tr>" +
    EXP.map(line).join("") +
    '<tr class="total"><th scope="row">Expense</th><td class="money">' + sol(ea) + '</td><td class="money">' + sol(ec) + "</td></tr>" +
    '<tr class="total grand"><th scope="row">Result</th><td class="money' + (ra - ea < 0 ? " neg" : "") + '">' + sol(ra - ea) + '</td><td class="money' + (rc - ec < 0 ? " neg" : "") + '">' + sol(rc - ec) + "</td></tr>" +
    "</tbody></table>" +
    "<p>" + esc(why) + "</p>" +
    '<p class="meta">Buildings, machines and loans move cash without being income or expense. They are on the cash book under the Ledger tab.</p>' +
    '<p class="row-actions"><button type="button" class="btn primary" data-act="close">Carry on</button></p></div>'
  );
}

function endHtml(state) {
  const life = state.books.life;
  let rev = 0, exp = 0;
  for (const [k] of REV) rev += life.accrual[k] || 0;
  for (const [k] of EXP) exp += life.accrual[k] || 0;
  const t = state.totals;
  const readR = t.discharges ? t.readmissions / t.discharges : 0;
  const infR = t.patientDays ? t.infections / t.patientDays : 0;
  const scenario = getScenario(state.scenarioId);
  const label = scoreLabel(state.solvencyScore, state.careScore);
  const head = state.lost ? "The run ended" : state.won ? "The scenario line is met" : "Results so far";
  const row = (k, v) => '<tr><th scope="row">' + k + '</th><td class="money">' + v + "</td></tr>";
  return (
    '<div class="sheet-card end ' +
    (state.lost ? "lost" : "won") +
    '" role="dialog" aria-label="Results"><div class="end-head">' +
    frame("staff-pim", true) +
    '<div><p class="kicker">' +
    esc(scenario.title) +
    "</p><h2>" +
    head +
    "</h2><p>" +
    esc(state.lost ? state.lossReason : "Cash and receivables cover what you owe, and care stayed inside the line.") +
    ' <b>' +
    esc(label) +
    ".</b></p></div></div>" +
    '<div class="end-cols"><div><h3>Sol</h3><table class="book">' +
    row("Cash", sol(state.cash)) +
    row("Receivables", sol(coverage(state) - state.cash)) +
    row("Payables and loans", sol(payables(state))) +
    row("Statement surplus, whole run", sol(rev - exp)) +
    row("Solvency score", num(state.solvencyScore, 0)) +
    '</table></div><div><h3>Care</h3><table class="book">' +
    row("Care score", num(state.careScore, 0)) +
    row("Readmission", pct(readR) + " (line " + pct(scenario.maxReadmit) + ")") +
    row("Infection per patient-day", pct(infR) + " (line " + pct(scenario.maxInfection) + ")") +
    row("Average stay", num(alosOf(state), 1) + " days") +
    row("Occupancy", pct(occupancyRatio(state))) +
    row("Members referred out", num(t.referred || 0, 0)) +
    "</table></div></div>" +
    '<p class="meta">There is no star for profit alone. A rich hospital with long waits is solvent and untrusted.</p>' +
    '<p class="row-actions"><button type="button" class="btn primary" data-act="to-title">Back to the title</button><button type="button" class="btn" data-act="close">Look around</button></p></div>'
  );
}

export { agingGrid };
