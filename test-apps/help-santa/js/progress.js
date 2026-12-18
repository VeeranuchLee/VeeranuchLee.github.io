/* Saved progress for Help Santa. Storage goes through SafeStorage only. */

import { clampLevel, bandStart } from "./adapt.js?v=222fd337e-20261218114514";

export const STORAGE_KEY = "cg.helpSanta.v1";

export const JOB_IDS = [
  "add",
  "sacks",
  "baubles",
  "spell",
  "world",
  "route",
  "lights",
  "box",
  "logic",
  "slide",
];

/* All ten are open (part 2, 18 Dec 2026). The "today" order: part-1 jobs first, as before,
   so a child who started them is not sent somewhere new, then the five new ones. */
export const OPEN_JOBS = ["add", "baubles", "spell", "lights", "logic", "sacks", "world", "route", "box", "slide"];

const memory = {
  bag: Object.create(null),
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this.bag, key) ? this.bag[key] : null;
  },
  setItem(key, value) {
    this.bag[key] = String(value);
    return true;
  },
  removeItem(key) {
    delete this.bag[key];
    return true;
  },
};

function store() {
  const root = globalThis;
  if (root && root.SafeStorage && root.SafeStorage.local) return root.SafeStorage.local;
  return memory;
}

function blankJob(level) {
  return { level: clampLevel(level), streak: 0, done: false, plays: 0, started: false };
}

export function freshState() {
  const jobs = {};
  for (const id of JOB_IDS) jobs[id] = blankJob(1);
  return { band: null, jobs, today: OPEN_JOBS[0], finaleSeen: false };
}

export function computeToday(state) {
  for (const id of OPEN_JOBS) {
    if (state.jobs[id] && !state.jobs[id].done) return id;
  }
  return null;
}

function normalise(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  if (!(data.band === null || data.band === "5-6" || data.band === "7-9")) return null;
  if (!data.jobs || typeof data.jobs !== "object" || Array.isArray(data.jobs)) return null;
  const jobs = {};
  for (const id of JOB_IDS) {
    const job = data.jobs[id];
    if (job && (typeof job !== "object" || Array.isArray(job))) return null;
    const src = job || {};
    const level = src.level == null ? 1 : src.level;
    const streak = Number(src.streak);
    const plays = Number(src.plays);
    jobs[id] = {
      level: clampLevel(level),
      streak: Number.isFinite(streak) && streak > 0 ? Math.min(30, Math.floor(streak)) : 0,
      done: !!src.done,
      plays: Number.isFinite(plays) && plays > 0 ? Math.floor(plays) : 0,
      /* Any round finished: the level is the child's own now, so a band change leaves it
         alone (GLM review 2026-12-15 — a half-played job lost its climb). */
      started: !!src.started,
    };
  }
  const state = {
    band: data.band,
    jobs,
    today: null,
    finaleSeen: !!data.finaleSeen,
  };
  state.today = computeToday(state);
  return state;
}

export function parseState(raw) {
  if (typeof raw !== "string" || raw.trim() === "") return freshState();
  try {
    const data = JSON.parse(raw);
    return normalise(data) || freshState();
  } catch (err) {
    return freshState();
  }
}

export function applyBand(state, band) {
  if (band !== "5-6" && band !== "7-9") return state;
  const start = bandStart(band);
  const next = JSON.parse(JSON.stringify(state));
  next.band = band;
  for (const id of JOB_IDS) {
    if (!next.jobs[id].plays && !next.jobs[id].started) {
      next.jobs[id].level = start;
      next.jobs[id].streak = 0;
    }
  }
  next.today = computeToday(next);
  return next;
}

export function load() {
  try {
    return parseState(store().getItem(STORAGE_KEY));
  } catch (err) {
    return freshState();
  }
}

export function save(state) {
  const next = normalise(state) || freshState();
  try {
    store().setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (err) {
    /* the visit still holds the in-memory copy */
  }
  return next;
}

export function clearSaved() {
  try {
    store().removeItem(STORAGE_KEY);
  } catch (err) {
    /* ignore */
  }
  return freshState();
}
