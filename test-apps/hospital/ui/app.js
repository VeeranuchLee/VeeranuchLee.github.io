import {
  getScenario,
  createGame,
  tickDay,
  setContract,
  hireStaff,
  dismissStaff,
  setSchemeTerms,
  buildOn,
  setPrice,
  setPolicy,
  takeLoan,
  resolveChoice,
  dischargeNow,
  holdTonight,
  toPlain,
  revive,
  agingGrid,
} from "../sim/index.js";
import { saveGame, loadGame } from "./storage.js";
import { attachWake, setSound, soundOn, blip } from "./audio.js";
import { bindArt } from "./art.js";
import { drawAging } from "./chart.js";
import { menuHtml, topHtml, floorHtml, tabsHtml, panelHtml, ledgerHtml, sheetHtml } from "./view.js";

let state = null;
let screen = "menu";
let speed = 0;
let tab = "today";
let books = "accrual";
let sheet = null;
let pendingMonthSheet = false;
let timer = 0;

const wideQuery = window.matchMedia("(min-aspect-ratio: 3/2)");

function docked() {
  return wideQuery.matches;
}

function say(text) {
  const el = document.getElementById("toast");
  if (!el) return;
  if (!text) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = text;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => {
    el.hidden = true;
  }, 3200);
}

function setSpeed(n) {
  speed = n;
  if (timer) clearInterval(timer);
  timer = 0;
  if (n === 1) timer = setInterval(() => step(false), 720);
  if (n === 3) timer = setInterval(() => step(false), 240);
}

function persist(quiet) {
  if (!state) return false;
  const ok = saveGame(toPlain(state));
  if (!quiet) say(ok ? "Saved on this device." : "This browser refused the save.");
  return ok;
}

function waitingChoice() {
  return !!(state && state.inbox.some((card) => !card.resolved));
}

function step(manual) {
  if (!state || screen !== "play") return;
  if (waitingChoice()) {
    setSpeed(0);
    tab = "events";
    say("Choose on the card before the next morning.");
    paint();
    return;
  }
  const wasLost = state.lost;
  const wasWon = state.won;
  const start = state.day;
  tickDay(state);
  if (start % 30 === 0) {
    const ok = persist(true);
    say(ok ? "Month saved on this device." : "This browser refused the save.");
  }
  const ended = (!wasLost && state.lost) || (!wasWon && state.won);
  if (!wasLost && state.lost) blip("bad");
  else if (!wasWon && state.won) blip("good");
  else blip("day");
  if (ended) {
    sheet = { type: "end" };
    setSpeed(0);
  } else if (start % 30 === 0 && start > 0 && state.closedMonths.length) {
    // The month closes before the next month opens, so the sheet shows the finished month.
    // If another sheet is open, queue the statement instead of dropping it (GLM review 2026-12-07).
    if (sheet) pendingMonthSheet = true;
    else sheet = { type: "month" };
    setSpeed(0);
  }
  if (waitingChoice() || state.lost || ended) setSpeed(0);
  if (waitingChoice()) tab = "events";
  paint();
}

function startScenario(id, tutorial) {
  const scenario = getScenario(id);
  const seed = (Date.now() >>> 0) % 1000000 || 1207;
  state = createGame({ scenario: scenario.id, tutorial: !!tutorial, seed });
  pendingMonthSheet = false;
  speed = 0;
  setSpeed(0);
  tab = "today";
  books = "accrual";
  sheet = scenario.glossaryFirst ? { type: "glossary" } : null;
  screen = "play";
  say(tutorial ? "Hire one doctor, then open the first morning." : scenario.title);
  paint();
}

function paint() {
  if (!sheet && pendingMonthSheet && state && !state.lost) { sheet = { type: "month" }; pendingMonthSheet = false; }
  const menu = document.getElementById("menu");
  const play = document.getElementById("play");
  const leave = document.getElementById("leave-app");
  const back = document.getElementById("to-menu");
  if (screen !== "play" || !state) {
    screen = "menu";
    menu.hidden = false;
    play.hidden = true;
    leave.hidden = false;
    back.hidden = true;
    menu.innerHTML = menuHtml(!!state);
    bindArt(menu);
    return;
  }
  if (docked() && tab === "ledger") tab = "today";
  menu.hidden = true;
  play.hidden = false;
  leave.hidden = true;
  back.hidden = false;
  document.getElementById("top").innerHTML = topHtml(state, speed);
  document.getElementById("floor-wrap").innerHTML = floorHtml(state);
  document.getElementById("tabs").innerHTML = tabsHtml(tab, state.inbox.filter((c) => !c.resolved).length);
  document.getElementById("ledger-dock").innerHTML = ledgerHtml(state, books, "aging-dock");
  const panel = document.getElementById("panel");
  const focused = document.activeElement;
  const keepPrices = tab === "contracts" && focused && panel.contains(focused);
  const showTab = docked() && tab === "ledger" ? "today" : tab;
  if (!keepPrices) {
    const scroll = panel.scrollTop;
    panel.innerHTML = panelHtml(state, showTab, books);
    panel.scrollTop = scroll;
  }
  const layer = document.getElementById("sheet");
  if (sheet) {
    layer.hidden = false;
    layer.innerHTML = sheetHtml(state, sheet);
  } else {
    layer.hidden = true;
    layer.innerHTML = "";
  }
  bindArt(play);
  const aging = agingGrid(state);
  drawAging(document.getElementById("aging-dock"), aging);
  drawAging(document.getElementById("aging"), aging);
}

function onClick(event) {
  const btn = event.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === "scenario") {
    startScenario(Number(btn.dataset.id), btn.dataset.tutorial === "1");
    blip("good");
    return;
  }
  if (act === "resume") {
    if (!state) return;
    screen = "play";
    setSpeed(0);
    paint();
    return;
  }
  if (act === "load") {
    const data = loadGame();
    const revived = data ? revive(data) : null;
    if (!revived) {
      say("No saved month, or it could not be read.");
      return;
    }
    state = revived;
    screen = "play";
    setSpeed(0);
    sheet = null;
    tab = "today";
    say("Loaded. The clock is paused.");
    paint();
    return;
  }
  if (!state) return;
  if (act === "morning") {
    if (state.lost) {
      sheet = { type: "end" };
      paint();
      return;
    }
    step(true);
    return;
  }
  if (act === "speed") {
    const n = Number(btn.dataset.n);
    if (state.lost && n !== 0) {
      sheet = { type: "end" };
      paint();
      return;
    }
    if (waitingChoice() && n !== 0) {
      tab = "events";
      say("Choose on the card before time runs.");
      paint();
      return;
    }
    setSpeed(n);
    paint();
    return;
  }
  if (act === "tab") {
    tab = btn.dataset.tab;
    paint();
    return;
  }
  if (act === "glossary") {
    sheet = { type: "glossary" };
    paint();
    return;
  }
  if (act === "close") {
    sheet = null;
    paint();
    return;
  }
  if (act === "end") {
    sheet = { type: "end" };
    setSpeed(0);
    paint();
    return;
  }
  if (act === "to-title") {
    sheet = null;
    setSpeed(0);
    screen = "menu";
    paint();
    return;
  }
  if (act === "plot") {
    const plot = state.plots.find((p) => p.id === btn.dataset.id);
    if (!plot) return;
    sheet = plot.built ? { type: "room", plotId: plot.id } : { type: "build", plotId: plot.id };
    paint();
    return;
  }
  if (act === "build") {
    const result = buildOn(state, sheet && sheet.plotId, btn.dataset.kind, btn.dataset.how);
    if (!result.ok) say(result.reason || "That plot stayed empty.");
    else {
      say("The plot is open.");
      blip("coin");
      sheet = null;
    }
    paint();
    return;
  }
  if (act === "hire") {
    hireStaff(state, {
      role: btn.dataset.role,
      payMode: btn.dataset.mode,
      famous: btn.dataset.famous === "1",
    });
    blip("good");
    paint();
    return;
  }
  if (act === "dismiss") {
    const result = dismissStaff(state, btn.dataset.id);
    if (!result.ok && result.reason) say(result.reason);
    paint();
    return;
  }
  if (act === "scheme") {
    const person = state.staff.find((s) => s.id === btn.dataset.id);
    if (!person) return;
    const flag = btn.dataset.flag;
    const patch = {};
    patch[flag] = !person[flag];
    setSchemeTerms(state, person.id, patch);
    paint();
    return;
  }
  if (act === "contract") {
    if (state.lost) return;
    const result = setContract(state, btn.dataset.payer, btn.dataset.accept === "1");
    if (!result.ok) say(result.reason || "The contract did not change.");
    else blip("coin");
    paint();
    return;
  }
  if (act === "voice") {
    setPolicy(state, "voice", btn.dataset.voice);
    paint();
    return;
  }
  if (act === "books") {
    books = btn.dataset.side === "cash" ? "cash" : "accrual";
    paint();
    return;
  }
  if (act === "loan") {
    const result = takeLoan(state, Number(btn.dataset.amount));
    if (!result.ok) say(result.reason || "The loan was refused.");
    else blip("coin");
    paint();
    return;
  }
  if (act === "choice") {
    resolveChoice(state, btn.dataset.card, btn.dataset.choice);
    blip("day");
    paint();
    return;
  }
  if (act === "hold") {
    holdTonight(state, Number(btn.dataset.id));
    paint();
    return;
  }
  if (act === "discharge") {
    const result = dischargeNow(state, Number(btn.dataset.id));
    if (!result.ok) say("That person is not in a bed.");
    else blip("day");
    paint();
    return;
  }
  if (act === "save") persist(false);
}

function onChange(event) {
  const t = event.target;
  if (!state || !t || !t.dataset) return;
  if (t.dataset.policy === "marketing") {
    setPolicy(state, "marketing", t.value);
    return;
  }
  if (t.dataset.policy === "holdSelfPay" || t.dataset.policy === "earlyDischarge") {
    setPolicy(state, t.dataset.policy, t.checked);
    return;
  }
  if (!t.dataset.price) return;
  let n = Number(t.value);
  if (!Number.isFinite(n)) return;
  if (t.dataset.price === "drugMarkup" || t.dataset.price === "deposit" || t.dataset.price === "coverDiscount") {
    n = n / 100;
  }
  setPrice(state, t.dataset.price, n);
  if (t.dataset.price === "drugMarkup") t.value = String(Math.round(state.prices.drugMarkup * 100));
  if (t.dataset.price === "deposit") t.value = String(Math.round(state.prices.deposit * 100));
  if (t.dataset.price === "coverDiscount") t.value = String(Math.round(state.prices.coverDiscount * 100));
}

function boot() {
  attachWake();
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("submit", (event) => event.preventDefault());
  document.getElementById("to-menu").addEventListener("click", () => {
    if (sheet) {
      sheet = null;
      paint();
      return;
    }
    setSpeed(0);
    screen = "menu";
    paint();
  });
  document.getElementById("sound-btn").addEventListener("click", () => {
    const on = setSound(!soundOn());
    const btn = document.getElementById("sound-btn");
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Sound on" : "Sound off");
    btn.classList.toggle("is-off", !on);
    if (on) blip("good");
  });
  wideQuery.addEventListener("change", () => {
    if (docked() && tab === "ledger") tab = "today";
    paint();
  });
  paint();
}

boot();

// Test hook for the headless browser pass. Only with ?qa in the address; nothing a player sees.
if (/[?&]qa\b/.test(location.search)) {
  window.__mg = {
    get state() {
      return state;
    },
    run(n) {
      for (let i = 0; i < n && state && !state.lost && !state.won; i += 1) {
        if (waitingChoice()) break;
        tickDay(state);
      }
      paint();
    },
    paint,
  };
}
