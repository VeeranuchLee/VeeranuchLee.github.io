import { instrumentById, INSTRUMENTS } from "./instruments.js?v=8d5ee62a1-20261230212356";
import { clamp, num, roundBaht } from "./money.js?v=8d5ee62a1-20261230212356";
import { gaussian, rand } from "./rng.js?v=8d5ee62a1-20261230212356";

/**
 * One regime tick per year. Household equity uses a 3.6% total-return mean and
 * 15% volatility, with a crash regime. Dividend yield is paid out as cash by
 * the engine; the chart shows the price leg (total return minus that yield).
 */

const EQUITY = {
  gentle: { mean: 0.06, vol: 0.12, crash: 0.04 },
  household: { mean: 0.036, vol: 0.15, crash: 0.08 },
  storm: { mean: 0.02, vol: 0.18, crash: 0.16 },
};

function difficultyKey(state) {
  if (state.difficulty === "gentle" || state.difficulty === "storm") return state.difficulty;
  return "household";
}

function pushHistory(state, id, price) {
  if (!state.priceHistory[id]) state.priceHistory[id] = [];
  state.priceHistory[id].push(roundBaht(price * 100) / 100);
}

export function initMarkets(state) {
  state.prices = state.prices || {};
  state.priceHistory = state.priceHistory || {};
  for (let i = 0; i < INSTRUMENTS.length; i += 1) {
    const inst = INSTRUMENTS[i];
    if (state.prices[inst.id] == null) state.prices[inst.id] = inst.anchor;
    if (!state.priceHistory[inst.id] || !state.priceHistory[inst.id].length) {
      state.priceHistory[inst.id] = [inst.anchor];
    }
  }
  state.regime = state.regime || "ordinary";
}

function drawEquityTotal(state) {
  const cfg = EQUITY[difficultyKey(state)];
  if (rand(state) < cfg.crash) {
    state.regime = "crash";
    return -0.28 - rand(state) * (state.difficulty === "storm" ? 0.27 : 0.18);
  }
  if (rand(state) < 0.10) {
    state.regime = "boom";
    return cfg.mean + 0.18 + Math.abs(gaussian(state)) * 0.05;
  }
  state.regime = "ordinary";
  // Centre the ordinary years so crash and boom years average back to cfg.mean.
  const crashAvg = state.difficulty === "storm" ? -0.415 : -0.37;
  const pBoom = (1 - cfg.crash) * 0.10;
  const pOrd = (1 - cfg.crash) * 0.90;
  const boomAvg = cfg.mean + 0.18 + 0.04;
  const ordMean = (cfg.mean - cfg.crash * crashAvg - pBoom * boomAvg) / pOrd;
  return ordMean + cfg.vol * gaussian(state);
}

function priceReturn(state, inst, equityTotal) {
  const div = inst.group === "equity" || inst.id === "thai-esg" || inst.id === "prop-fund" ? inst.yieldAnnual : 0;
  if (inst.id === "set-fund" || inst.id === "dividend-fund") {
    const total = inst.id === "dividend-fund" ? equityTotal - 0.01 : equityTotal;
    return total - div - inst.ter;
  }
  if (inst.id === "thai-esg" || inst.id === "rmf") {
    const bond = 0.02 + 0.03 * gaussian(state);
    const mix = inst.id === "rmf" ? equityTotal * 0.5 + bond * 0.5 : equityTotal * 0.7 + bond * 0.3;
    return mix - inst.yieldAnnual - inst.ter;
  }
  if (inst.id === "global-fund") {
    let usd = 0.07 + 0.15 * gaussian(state);
    if (state.regime === "crash") usd = -0.22 + 0.08 * gaussian(state);
    if (state.difficulty === "gentle") usd = 0.07 + 0.11 * gaussian(state);
    const fx = gaussian(state) * 0.08;
    return usd + fx - inst.yieldAnnual - inst.ter;
  }
  if (inst.id === "gov-bond" || inst.id === "bond-fund" || inst.id === "tbill" || inst.id === "mmf") {
    return gaussian(state) * inst.vol - inst.ter;
  }
  if (inst.id === "prop-fund") {
    let r = gaussian(state) * inst.vol - inst.ter;
    if (state.regime === "crash") r -= 0.08;
    return r;
  }
  if (inst.id === "gold-bar" || inst.id === "gold-ornament") {
    let g = 0.04 + 0.15 * gaussian(state);
    if (state.regime === "crash") g += 0.08;
    if (state.mods && state.mods.cryptoWinter) g += 0.02;
    return g;
  }
  if (inst.id === "crypto-coin") {
    let c = 0.70 * gaussian(state);
    if (state.regime === "crash" || (state.mods && state.mods.cryptoWinter)) {
      c = -0.55 + 0.1 * gaussian(state);
    }
    return clamp(c, -0.85, 1.6);
  }
  if (inst.id === "bkk-condo" || inst.id === "cm-condo" || inst.id === "shophouse" || inst.id === "let-house") {
    let drift = inst.mean + gaussian(state) * inst.vol * 0.25;
    if (state.mods && state.mods.condoFreeze && (inst.id === "bkk-condo" || inst.id === "cm-condo")) drift = 0;
    if (state.regime === "crash" && state.difficulty === "storm") drift -= 0.03;
    return drift;
  }
  if (inst.id === "upcountry-land") {
    const roll = rand(state);
    if (roll < 0.7) return 0;
    if (roll < 0.9) return 0.12 + rand(state) * 0.15;
    return -0.08;
  }
  if (inst.group === "deposit" || inst.group === "pension" || inst.group === "hazard" || inst.group === "business") {
    return inst.yieldAnnual;
  }
  return gaussian(state) * (inst.vol || 0);
}

export function tickMarkets(state) {
  initMarkets(state);
  const equityTotal = drawEquityTotal(state);
  state.equityTotal = equityTotal;
  for (let i = 0; i < INSTRUMENTS.length; i += 1) {
    const inst = INSTRUMENTS[i];
    const ret = priceReturn(state, inst, equityTotal);
    let next = num(state.prices[inst.id]) * (1 + num(ret));
    if (!Number.isFinite(next) || next <= 0) next = inst.anchor > 0 ? inst.anchor : 1;
    if (inst.valueModel === "cash" && inst.id !== "fx-deposit") {
      const index = (state.prices[inst.id] || inst.anchor) * (1 + inst.yieldAnnual * 0.85);
      state.prices[inst.id] = index;
      pushHistory(state, inst.id, index);
    } else {
      state.prices[inst.id] = next;
      pushHistory(state, inst.id, next);
    }
  }
  const holdings = state.holdings || [];
  for (let i = 0; i < holdings.length; i += 1) {
    const h = holdings[i];
    if (h.instrumentId === "provident") {
      const r = clamp(0.04 + 0.05 * gaussian(state), -0.12, 0.22);
      h.units = roundBaht(Math.max(0, num(h.units) * (1 + r)));
    }
    if (h.instrumentId === "fx-deposit") {
      const fx = gaussian(state) * 0.08;
      h.units = roundBaht(Math.max(0, num(h.units) * (1 + fx)));
    }
    if (h.instrumentId === "friend-shares") {
      const roll = rand(state);
      if (roll < 0.12) h.bookValue = 0;
      else if (roll < 0.22) h.bookValue = roundBaht(num(h.bookValue) * 2);
      else h.bookValue = roundBaht(num(h.bookValue) * (1 + gaussian(state) * 0.1));
    }
    // Age a venture only after the year it was bought, so the opening tick
    // does not resolve a cafe or erase inventory before the first year posts.
    if (h.group === "business" && h.buyYear !== state.calendarYear && h.kind !== "inventory") {
      growBusiness(state, h);
    }
  }
}

function growBusiness(state, h) {
  h.yearsHeld = (h.yearsHeld || 0) + 1;
  if (h.kind === "inventory") return;
  if (h.kind === "cafe" && !h.rolled && h.yearsHeld >= 2) {
    const roll = rand(state);
    h.rolled = true;
    if (roll < 0.30) {
      h.alive = false;
      h.bookValue = 0;
      h.monthly = 0;
    } else if (roll < 0.60) {
      h.bookValue = roundBaht(num(h.costBasis) * 0.5);
      h.monthly = 0;
      h.forSale = true;
    } else {
      h.monthly = 30000;
      h.bookValue = h.costBasis;
    }
  }
}

export function unitPrice(state, instrumentId) {
  const inst = instrumentById(instrumentId);
  if (!inst) return 1;
  const price = state.prices && state.prices[instrumentId];
  if (Number.isFinite(price) && price > 0) return price;
  return inst.anchor > 0 ? inst.anchor : 1;
}
