/* Paint Shelf. A blank shelf. When every spot has a pot, the shelf checks itself.
   Tap a pot then a spot, or drag. Correct pots lock. Each failed try paints one row. */

import { colourName } from "./stages.js?v=b8767332f-20261222103445";
import {
  SAVE_KEY,
  STAGE_COUNT,
  checkShelf,
  createProgress,
  createSession,
  placePot,
  playAgain as logicAgain,
  publicState,
  resetProgress,
} from "./game.js?v=b8767332f-20261222103445";
import {
  isVoiceOn,
  preload as preloadVoice,
  queue as queueLine,
  setVoiceOn,
  speak,
  speakId,
  stop as stopVoice,
} from "./voice.js?v=b8767332f-20261222103445";
import {
  attachWake,
  isSoundOn,
  playBoop,
  playBox,
  playChime,
  playGrand,
  playPick,
  playPlace,
  playWrong,
  setSoundOn,
  unlock,
} from "./sound.js?v=b8767332f-20261222103445";

const TAP_PX = 8;
const HIT_SCALE = 1.3;
const PAINTINGS = ["rainbow", "sun", "flower", "fish", "house", "tree", "star", "heart"].map((id) => ({
  id,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  src: "assets/art/painting-" + id + ".webp",
}));
const SPARK_COLOURS = ["#fffdf8", "#ffe56b", "#ffffff", "#e7ffe8", "#fff4c4"];

let progress = createProgress(null);
let session = createSession(progress);
let heldIndex = null;
let pointer = null;
let cheering = false;
let cheerTimer = 0;
let cheerOk = true;
let idleTimer = 0;
let gearTimer = 0;
let gearPointer = null;
let soundTimers = [];
let celebrating = false;
let resolving = false;
let coverLabel = 0;
let waitTimer = 0;
let waitToken = 0;
let finaleGen = 0;
let finaleTimers = [];
let autoCheckTimer = 0;
let guideIntroDone = false;
let voiceTimer = 0;
/* A tap that places or refuses a jar also clicks the spot underneath.
   Ignore that click so it cannot speak the spot's name over the line
   just started. The window covers a delayed click; the next tap is later. */
let skipSpotLabelClick = false;
/* While a finished painting is still on the easel, the path keeps the new
   gift wrapped. The card opens when the picture lands on its box. */
let pathLimit = null;
let holdGrand = false;

function $(id) {
  return document.getElementById(id);
}

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const LABELS = new Map([
  ["Vanilla cheering", "vanilla-cheering-8d9260"],
  ["Vanilla the painter's helper", "vanilla-the-painter-s-helper-0556c7"],
  ["Closed reward", "closed-reward-7ef93f"],
  ["Vanilla's art show", "vanilla-s-art-show-25b146"],
  ["Empty shelf spot", "empty-shelf-spot-c687db"],
  ["That colour was already tried there", "that-colour-was-already-tried-there-3110bb"],
  ["Back on the shelf", "back-on-the-shelf-da0f57"],
  ["Put down", "put-down-0abcd5"],
]);

function speakLabel(text) {
  const id = LABELS.get(text);
  return id && speakId("v1218/" + id);
}

function say(text) {
  const live = $("live");
  if (!live) return;
  live.textContent = "";
  live.textContent = text;
  speakLabel(text);
}

function hasFlag(key) {
  try {
    return localStorage.getItem(key) != null;
  } catch (err) {
    return false;
  }
}

function setFlag(key) {
  try {
    localStorage.setItem(key, "1");
  } catch (err) {
    /* this visit still plays; the line can be heard again next time */
  }
}

function stopGuide() {
  if (voiceTimer) {
    clearTimeout(voiceTimer);
    voiceTimer = 0;
  }
  stopVoice();
}

function guideSoon(fn) {
  if (voiceTimer) clearTimeout(voiceTimer);
  voiceTimer = setTimeout(() => {
    voiceTimer = 0;
    try { fn(); } catch (err) { /* a guide line never breaks the shelf */ }
  }, 350);
}

function onGuideGesture() {
  unlock();
  preloadVoice();
  if (guideIntroDone) return;
  if (!isSoundOn() || !isVoiceOn()) return;
  if (progress.stage === 1 && !hasFlag("paintShelf.welcomed")) {
    if (!speakId("welcome-1")) return;
    queueLine("welcome-2");
    setFlag("paintShelf.welcomed");
    guideIntroDone = true;
    return;
  }
  if (!speak("start")) return;
  guideIntroDone = true;
}

function speakWrong(result, newlyGreen, wrongChecks) {
  if (result.hint) {
    if (!hasFlag("paintShelf.hintTold")) {
      if (speakId("hint-1")) setFlag("paintShelf.hintTold");
    } else {
      speak("hint");
    }
    return;
  }
  const splashed = result.judged.some((entry) => !entry.correct);
  if (splashed && !hasFlag("paintShelf.splashTold")) {
    if (speakId("splash-first")) setFlag("paintShelf.splashTold");
    return;
  }
  if (newlyGreen) {
    if (!hasFlag("paintShelf.greenTold")) {
      if (speakId("green-1")) setFlag("paintShelf.greenTold");
    } else {
      speak("green");
    }
    return;
  }
  if (wrongChecks >= 2) {
    speak("encourage");
    return;
  }
  speak("splash");
}

function speakForFinish(result) {
  if (result.grandOpened) {
    speakId("grand-1");
    return;
  }
  if (result.boxOpened) {
    speak("finished");
    return;
  }
  speak("paint");
}

function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && typeof data === "object" ? data : null;
  } catch (err) {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      stage: progress.stage,
      openedBoxes: progress.openedBoxes,
      paintedThirds: progress.paintedThirds,
      grandOpen: progress.grandOpen,
      finished: progress.finished,
      soundOn: isSoundOn(),
    }));
  } catch (err) {
    /* private mode keeps this visit in memory */
  }
}

function setVanilla(isCheering) {
  const img = $("vanilla");
  if (!img) return;
  const useCheer = isCheering && cheerOk;
  const next = useCheer ? "assets/art/vanilla-cheer.webp" : "assets/art/vanilla-sit.webp";
  const nextAlt = useCheer ? "Vanilla cheering" : "Vanilla the painter's helper";
  img.hidden = false;
  if (img.getAttribute("src") !== next) img.src = next;
  if (img.alt !== nextAlt) img.alt = nextAlt;
}

function startCheer() {
  cheering = true;
  setVanilla(true);
  clearTimeout(cheerTimer);
  cheerTimer = setTimeout(() => {
    cheering = false;
    setVanilla(false);
  }, 2000);
}

function laterSound(fn, ms) {
  const id = setTimeout(fn, ms);
  soundTimers.push(id);
}

function clearPendingSounds() {
  soundTimers.forEach(clearTimeout);
  soundTimers = [];
}

function stopCheer() {
  cheering = false;
  clearTimeout(cheerTimer);
  clearPendingSounds();
  setVanilla(false);
}

function paintingHTML(item) {
  return '<img class="painting-img" src="' + item.src + '" alt="" draggable="false">';
}

function jarSilhouette() {
  const wrap = document.createElement("div");
  wrap.className = "spot-ghost";
  wrap.innerHTML = '<svg viewBox="0 0 80 96" aria-hidden="true"><rect x="19" y="7" width="42" height="11" rx="4" fill="#e7d3b4" stroke="#b08968" stroke-width="2.4"/><path d="M16 26h48c3 0 6 3.5 6 9v34c0 12-10 18-30 18S10 81 10 69V35c0-5.5 3-9 6-9z" fill="#f3e6d4" stroke="#b08968" stroke-width="2.6" stroke-linejoin="round"/></svg>';
  return wrap;
}

function makePot(index, colour, locked) {
  const el = document.createElement("div");
  el.className = "jar" + (locked ? " is-locked" : "");
  el.dataset.index = String(index);
  el.dataset.colour = colour;
  if (locked) {
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", colourName(colour) + " paint, stays");
  } else {
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.setAttribute("aria-label", colourName(colour) + " paint");
  }
  const paint = document.createElement("div");
  paint.className = "jar-paint";
  paint.style.backgroundColor = colour;
  const glass = document.createElement("img");
  glass.className = "jar-glass";
  glass.alt = "";
  glass.draggable = false;
  glass.src = "assets/art/jar.webp";
  el.append(paint, glass);
  return el;
}

function tryRotation(spot, row) {
  return ((spot * 37 + row * 53) % 31) - 15;
}

const LANDSCAPE_MQ = "(orientation: landscape) and (min-height: 700px) and (min-width: 900px)";

function isLandscapeStage() {
  return window.matchMedia(LANDSCAPE_MQ).matches;
}

function renderPath(openedFrom) {
  const list = $("path");
  list.textContent = "";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "path-line");
  svg.setAttribute("aria-hidden", "true");
  list.appendChild(svg);
  const shownBoxes = pathLimit == null ? progress.openedBoxes : pathLimit;
  const grandShown = !!(progress.grandOpen && !holdGrand);
  const next = shownBoxes;
  for (let i = 0; i < PAINTINGS.length; i += 1) {
    const open = i < shownBoxes;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "path-box" + (open ? " is-open" : " is-closed");
    if (!open && i === next) btn.classList.add("is-next");
    btn.dataset.box = String(i);
    const justOpened = open && openedFrom != null && i >= openedFrom && i < shownBoxes;
    if (justOpened) btn.classList.add("is-opening");
    if (open) {
      btn.setAttribute("aria-label", PAINTINGS[i].name);
      btn.innerHTML = paintingHTML(PAINTINGS[i]);
    } else {
      btn.setAttribute("aria-label", "Closed reward");
      btn.innerHTML = '<img src="assets/art/gift-small.webp" alt="" draggable="false">';
    }
    if (justOpened && !reduceMotion()) addSparks(btn);
    list.appendChild(btn);
  }
  const grand = document.createElement("button");
  grand.type = "button";
  grand.className = "path-box grand" + (grandShown ? " is-open" : " is-closed");
  if (!grandShown && next >= PAINTINGS.length) grand.classList.add("is-next");
  grand.dataset.box = "grand";
  grand.setAttribute("aria-label", grandShown ? "Vanilla's art show" : "Grand prize");
  grand.innerHTML = '<img src="assets/art/gift-grand.webp" alt="" draggable="false">';
  list.appendChild(grand);
  layoutRewardPath();
}

function curveThrough(points) {
  if (!points.length) return "";
  const n = (v) => Math.round(v * 10) / 10;
  let d = "M " + n(points[0].x) + " " + n(points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const p = points[i];
    const my = (prev.y + p.y) / 2;
    d += " C " + n(prev.x) + " " + n(my) + ", " + n(p.x) + " " + n(my) + ", " + n(p.x) + " " + n(p.y);
  }
  return d;
}

function paintCurve(svg, points, w, h) {
  svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  let path = svg.querySelector("path");
  if (!path) {
    path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.appendChild(path);
  }
  path.setAttribute("d", curveThrough(points));
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "#b1845c");
  path.setAttribute("stroke-width", "3");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("stroke-dasharray", "5 9");
}

function layoutRewardPath() {
  const list = $("path");
  if (!list) return;
  const winding = isLandscapeStage();
  list.classList.toggle("is-winding", winding);
  const boxes = Array.from(list.querySelectorAll(".path-box"));
  const svg = list.querySelector(".path-line");
  if (!boxes.length || !svg) return;
  if (!winding) {
    boxes.forEach((box) => {
      box.style.position = "";
      box.style.left = "";
      box.style.top = "";
      box.style.width = "";
      box.style.height = "";
    });
    const host = list.getBoundingClientRect();
    if (host.width < 8 || host.height < 8) return;
    const raw = boxes.map((box) => {
      const r = box.getBoundingClientRect();
      return {
        x: r.left - host.left + r.width / 2,
        y: r.top - host.top + r.height * 0.72,
      };
    });
    const base = raw.reduce((sum, p) => sum + p.y, 0) / raw.length;
    raw.forEach((p, i) => {
      const t = raw.length <= 1 ? 0 : i / (raw.length - 1);
      p.y = base - Math.sin(t * Math.PI) * 5 + Math.sin(t * Math.PI * 2) * 4;
    });
    paintCurve(svg, raw, host.width, host.height);
    return;
  }
  const w = list.clientWidth;
  const h = list.clientHeight;
  if (w < 20 || h < 20) return;
  const nGift = boxes.length - 1;
  let grand = Math.min(96, Math.max(78, Math.round(Math.min(w - 20, h * 0.17))));
  let gift = Math.min(64, Math.max(48, Math.floor((h - grand - 4 * nGift) / nGift)));
  let gap = 4;
  const used = () => gift * nGift + grand + gap * nGift;
  while (used() > h - 6 && (gift > 46 || gap > 2 || grand > 72)) {
    if (gift > 48) gift -= 1;
    else if (gap > 2) gap -= 1;
    else if (grand > gift + 30) grand -= 2;
    else if (gift > 40) gift -= 1;
    else grand -= 2;
  }
  if (used() < h - 6) gap = Math.max(gap, Math.floor((h - 6 - gift * nGift - grand) / Math.max(1, nGift)));
  const amp = Math.max(12, Math.min(30, Math.floor((w - grand) / 2 - 8)));
  const block = used();
  let y = Math.max(0, Math.floor((h - block) / 2));
  const points = [];
  boxes.forEach((box, i) => {
    const isGrand = i === boxes.length - 1;
    const size = isGrand ? grand : gift;
    const t = nGift <= 0 ? 0 : i / nGift;
    const wave = Math.sin(t * Math.PI * 2.05);
    let left = (w - size) / 2 + wave * (isGrand ? amp * 0.28 : amp);
    left = Math.max(0, Math.min(w - size, left));
    box.style.position = "absolute";
    box.style.width = size + "px";
    box.style.height = size + "px";
    box.style.left = Math.round(left) + "px";
    box.style.top = Math.round(y) + "px";
    points.push({ x: left + size / 2, y: y + size * 0.62 });
    y += size + (isGrand ? 0 : gap);
  });
  paintCurve(svg, points, w, h);
}

/* Worst case reserved here: 6 pots, plus the headroom above the shelf that
   the try rows grow into (it used to be two history rows and the blob wall).
   Jars keep that same floor. Try rows then shrink from about half a jar down
   to 18px before a jar shrinks. If 18px still does not fit, only the newest
   rows stay. A later pass only shrinks try rows, then jars. */
function fitStage() {
  const root = document.documentElement;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const landscape = isLandscapeStage();
  const phone = vw <= 680;
  const panel = !landscape ? 0 : (vw >= 1600 ? 280 : (vw >= 1200 ? 268 : 260));
  const vanilla = landscape
    ? (vh >= 980 ? 170 : 132)
    : (phone ? 52 : Math.round(Math.min(100, Math.max(84, vh * 0.09))));
  const plank = phone ? 22 : (vh >= 980 ? 36 : (vw >= 1200 ? 34 : 32));
  const frame = phone ? 6 : 11;
  const boardPad = phone ? 6 : 12;
  const chrome = (frame + boardPad) * 2;
  const playPadX = landscape ? 94 : (phone ? 12 : 24);
  const playPadY = landscape ? 30 : (phone ? 10 : 22);
  const rewardH = landscape ? 0 : (88 + vanilla + (phone ? 64 : 96));
  const playW = Math.max(160, vw - panel - playPadX);
  const playH = Math.max(160, vh - rewardH - playPadY);
  const comfort = phone ? 16 : (vh >= 980 ? 64 : (landscape ? 28 : 24));
  const budget = playH - comfort;
  const cols = 6;
  const gapX = phone ? 8 : 10;
  const fixed = chrome + 76 + (phone ? 18 : 28) + plank;
  const tryHeadroom = 0.68 + 0.46;
  const coeff = tryHeadroom + 1.12 + 1.12;
  let piece = Math.floor((budget - fixed) / coeff);
  const widthLimit = Math.floor((playW - chrome - gapX * (cols - 1) - 8) / cols);
  if (Number.isFinite(widthLimit)) piece = Math.min(piece, widthLimit);
  if (phone) piece = Math.max(44, Math.min(piece, 64));
  else piece = Math.max(72, Math.min(piece, 168));
  if (!phone && vh <= 820) piece = Math.min(piece, 132);
  if (widthLimit < piece) piece = Math.max(40, widthLimit);
  root.style.setProperty("--panel", (panel || 260) + "px");
  root.style.setProperty("--vanilla", vanilla + "px");
  root.style.setProperty("--plank", plank + "px");
  root.style.setProperty("--frame", frame + "px");
  root.style.setProperty("--board-pad", boardPad + "px");
  root.style.setProperty("--spot-gap", (phone ? 8 : 10) + "px");
  applyPiece(piece);
}

function applyPiece(piece) {
  const root = document.documentElement;
  root.style.setProperty("--jar", Math.round(piece) + "px");
  root.style.setProperty("--jar-h", Math.round(piece * 1.12) + "px");
}

function playOverflows() {
  const play = $("play");
  if (!play) return false;
  const style = getComputedStyle(play);
  const pad = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
  let total = pad;
  let counted = 0;
  const kids = play.children;
  for (let i = 0; i < kids.length; i += 1) {
    const kid = kids[i];
    if (kid.hidden || kid.classList.contains("picture")) continue;
    const kidStyle = getComputedStyle(kid);
    const pos = kidStyle.position;
    if (pos === "absolute" || pos === "fixed") continue;
    const margin = (parseFloat(kidStyle.marginTop) || 0) + (parseFloat(kidStyle.marginBottom) || 0);
    total += kid.offsetHeight + margin;
    counted += 1;
  }
  const gap = parseFloat(style.rowGap || style.gap) || 0;
  if (counted > 1) total += gap * (counted - 1);
  return total > play.clientHeight + 1;
}

function settleFit() {
  const play = $("play");
  if (!play) return;
  layoutTries();
  let piece = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--jar")) || 80;
  const floor = piece;
  let guard = 0;
  while (playOverflows() && piece > 40 && guard < 8) {
    piece = Math.floor(piece * 0.92);
    /* Try rows already gave up their height. Do not shrink a jar below the
       size fitStage just chose because a row is still on the wall. */
    if (piece < floor && ($("tries") && $("tries").children.length)) break;
    applyPiece(piece);
    layoutTries();
    guard += 1;
  }
}

function addSparks(btn) {
  const colours = ["#ffe56b", "#f272a8", "#8ed4ff", "#8ee08c", "#ff8c1a", "#ffffff"];
  for (let i = 0; i < 6; i += 1) {
    const spark = document.createElement("span");
    spark.className = "spark";
    spark.style.left = (12 + ((i * 17) % 70)) + "%";
    spark.style.top = (12 + ((i * 29) % 60)) + "%";
    spark.style.background = colours[i % colours.length];
    btn.appendChild(spark);
  }
}

function addSparkles(spot) {
  if (reduceMotion()) return;
  for (let i = 0; i < 5; i += 1) {
    const spark = document.createElement("span");
    spark.className = "spark";
    spark.style.background = SPARK_COLOURS[i];
    spark.style.left = (18 + ((i * 17) % 64)) + "%";
    spark.style.top = (10 + ((i * 23) % 36)) + "%";
    spot.appendChild(spark);
  }
}

function shelfFull() {
  const n = session.secret.length;
  for (let i = 0; i < n; i += 1) {
    if (!session.pots.some((pot) => pot.at === i)) return false;
  }
  return n > 0;
}

function renderTries(animateNewest) {
  const tries = $("tries");
  if (!tries) return;
  const data = session.tries || [];
  tries.textContent = "";
  tries.classList.remove("is-faded");
  if (!data.length) return;
  const startNum = session.checks - data.length + 1;
  data.forEach((row, rowIndex) => {
    const rowEl = document.createElement("div");
    rowEl.className = "try-row";
    const rowNum = startNum + rowIndex;
    rowEl.dataset.row = String(rowNum);
    const newest = !!(animateNewest && rowIndex === data.length - 1 && !reduceMotion());
    if (newest) rowEl.classList.add("is-newest");
    row.forEach((cell, spot) => {
      const cellEl = document.createElement("span");
      cellEl.className = "try-cell";
      cellEl.style.setProperty("--i", String(spot));
      if (cell.state === "wrong") {
        const pop = document.createElement("span");
        pop.className = "try-pop";
        const splash = document.createElement("span");
        splash.className = "try-splash";
        splash.style.backgroundColor = cell.colour;
        splash.style.transform = "rotate(" + tryRotation(spot, rowNum) + "deg)";
        pop.appendChild(splash);
        cellEl.appendChild(pop);
      } else if (cell.state === "right") {
        const mark = document.createElement("span");
        mark.className = "try-mark";
        mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4L18 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        cellEl.appendChild(mark);
      }
      rowEl.appendChild(cellEl);
    });
    tries.appendChild(rowEl);
  });
}

/* Grow the try stack upward into the empty wall. The negative board margin
   keeps the shelf where it was. Rows shrink before any jar does, and if the
   18px minimum still does not fit, the oldest rows drop off. */
function layoutTries() {
  const root = document.documentElement;
  const play = $("play");
  const board = $("board");
  const tries = $("tries");
  if (!play || !board || !tries) return;
  const rows = Array.prototype.slice.call(tries.querySelectorAll(".try-row"));
  if (!rows.length) {
    root.style.setProperty("--board-lift", "0px");
    tries.classList.remove("is-faded");
    return;
  }

  rows.forEach((row) => row.classList.remove("is-off"));
  tries.classList.remove("is-faded");
  root.style.setProperty("--board-lift", "0px");
  tries.style.position = "absolute";
  const playRect = play.getBoundingClientRect();
  const playStyle = getComputedStyle(play);
  const minTop = playRect.top + (parseFloat(playStyle.paddingTop) || 0) + 2;
  const space = board.getBoundingClientRect().top - minTop;
  tries.style.position = "";

  const jar = parseFloat(getComputedStyle(root).getPropertyValue("--jar")) || 80;
  /* Phones have the most spare wall (owner's screenshot), so rows can be bigger there. */
  const ideal = Math.max(18, Math.round(jar * (window.innerWidth <= 680 ? 0.8 : 0.5)));
  const tryStyle = getComputedStyle(tries);
  const gap = parseFloat(tryStyle.rowGap || tryStyle.gap) || 0;
  const tail = parseFloat(tryStyle.marginBottom) || 0;
  const stackOf = (count, height) => {
    if (count <= 0) return 0;
    return count * height + Math.max(0, count - 1) * gap + tail;
  };

  let visible = rows.length;
  let height = ideal;
  if (space > 0 && stackOf(visible, height) > space) {
    const gaps = Math.max(0, visible - 1) * gap + tail;
    height = Math.floor((space - gaps) / visible);
  }
  while (visible > 1 && height < 18) {
    visible -= 1;
    const gaps = Math.max(0, visible - 1) * gap + tail;
    height = space > 0 ? Math.floor((space - gaps) / visible) : 18;
  }
  if (height > ideal) height = ideal;
  if (height < 18) height = 18;

  const apply = () => {
    root.style.setProperty("--try-h", height + "px");
    rows.forEach((row, index) => {
      row.classList.toggle("is-off", index < rows.length - visible);
    });
    tries.classList.toggle("is-faded", visible < rows.length);
    const shown = tries.offsetHeight + (parseFloat(getComputedStyle(tries).marginBottom) || 0);
    root.style.setProperty("--board-lift", Math.max(0, Math.round(shown)) + "px");
  };
  apply();

  let guard = 0;
  while (guard < 30 && board.getBoundingClientRect().top < minTop - 1 && height > 18) {
    height -= 1;
    apply();
    guard += 1;
  }
  while (guard < 48 && board.getBoundingClientRect().top < minTop - 1 && visible > 1) {
    visible -= 1;
    apply();
    guard += 1;
  }
}

function makeColumn(index, fresh) {
  const column = document.createElement("div");
  column.className = "column";

  const potIndex = session.pots.findIndex((pot) => pot.at === index);
  const spot = document.createElement("div");
  spot.className = "spot";
  spot.dataset.index = String(index);
  const plank = document.createElement("div");
  plank.className = "plank";
  spot.appendChild(plank);
  if (potIndex >= 0) {
    const pot = session.pots[potIndex];
    spot.classList.add("is-filled");
    if (pot.locked) spot.classList.add("is-correct");
    const jar = makePot(potIndex, pot.colour, pot.locked);
    if (potIndex === fresh) jar.classList.add("is-fresh");
    spot.appendChild(jar);
  } else {
    spot.setAttribute("role", "button");
    spot.tabIndex = 0;
    spot.setAttribute("aria-label", "Empty shelf spot");
    if (session.hint && session.hint.spotIndex === index) spot.classList.add("is-hint");
    spot.appendChild(jarSilhouette());
  }
  column.appendChild(spot);
  return column;
}

function render(flags) {
  const openedFrom = flags && flags.openedFrom != null ? flags.openedFrom : null;
  const enter = !!(flags && flags.enter);
  const fresh = flags && flags.fresh != null ? flags.fresh : -1;
  fitStage();
  const labelStage = coverLabel || progress.stage;
  $("stage-label").textContent = "Stage " + labelStage + " of " + STAGE_COUNT;
  setVanilla(cheering);
  renderPath(openedFrom);

  const spots = $("spots");
  spots.textContent = "";
  spots.classList.toggle("is-entering", enter && !reduceMotion());
  for (let i = 0; i < session.secret.length; i += 1) spots.appendChild(makeColumn(i, fresh));
  renderTries(false);

  const shelves = $("shelves");
  shelves.textContent = "";
  const shelf = document.createElement("div");
  shelf.className = "shelf";
  let any = false;
  session.pots.forEach((pot, index) => {
    if (pot.at !== null) return;
    any = true;
    const jar = makePot(index, pot.colour, false);
    if (session.hint && session.hint.potIndex === index) jar.classList.add("is-hint");
    if (index === fresh) jar.classList.add("is-fresh");
    shelf.appendChild(jar);
  });
  if (any) shelves.appendChild(shelf);

  const root = document.querySelector(".app");
  if (root) root.classList.toggle("is-holding", heldIndex !== null);
  if (heldIndex !== null) {
    const held = document.querySelector('.jar[data-index="' + heldIndex + '"]');
    if (held && !held.classList.contains("is-locked")) held.classList.add("is-held");
  }
  settleFit();
  layoutRewardPath();
}

function showFeedback(result) {
  let correctCount = 0;
  if (!result.allCorrect) {
    renderTries(true);
    layoutTries();
  }
  result.judged.forEach((entry) => {
    const spot = document.querySelector('#spots .spot[data-index="' + entry.spotIndex + '"]');
    if (!spot) return;
    if (entry.correct) {
      spot.classList.add("is-correct");
      const pot = spot.querySelector(".jar");
      if (pot) pot.classList.add("is-locked");
      addSparkles(spot);
      const step = correctCount;
      correctCount += 1;
      laterSound(() => playPlace(step), step * 90);
    } else {
      laterSound(() => playBoop(), entry.spotIndex * 70);
    }
  });
}

function wavePath(level) {
  if (level <= 0.001) return "M0,0 L1,0 L1,1 L0,1 Z";
  if (level >= 0.999) return "M0,1 L1,1 L1,1 L0,1 Z";
  const amp = Math.min(0.045, level, 1 - level);
  const y = level;
  // Two whole cubic segments (three coordinate pairs each). A stray fourth pair
  // made the path invalid, and WebKit drew only the wavy band, not the area below.
  return "M0," + (y + amp * 0.35)
    + " C0.16," + (y - amp)
    + " 0.30," + (y + amp)
    + " 0.48," + (y - amp * 0.15)
    + " C0.64," + (y + amp * 0.7)
    + " 0.82," + (y - amp)
    + " 1," + (y + amp * 0.2)
    + " L1,1 L0,1 Z";
}

/* WebKit does not apply an SVG <mask> referenced by url(#id) to an HTML <img>
   (only a thin strip showed), so the wave is drawn as a data-URL SVG mask image,
   which Safari and Chrome both honour. */
function setReveal(colour, level) {
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1' preserveAspectRatio='none'>"
    + "<path fill='white' d='" + wavePath(level) + "'/></svg>";
  const url = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  colour.style.webkitMaskImage = url;
  colour.style.maskImage = url;
}

function startReveal(third) {
  const colour = $("picture-colour");
  if (!colour) return;
  const startLevel = 1 - (third - 1) / 3;
  const endLevel = 1 - third / 3;
  const gen = finaleGen;
  setReveal(colour, reduceMotion() ? endLevel : startLevel);
  if (reduceMotion()) {
    colour.style.transition = "none";
    colour.style.opacity = "0";
    requestAnimationFrame(() => {
      if (gen !== finaleGen) return;
      colour.style.transition = "opacity 420ms linear";
      colour.style.opacity = "1";
    });
    return;
  }
  colour.style.transition = "";
  colour.style.opacity = "1";
  const t0 = performance.now();
  function frame(now) {
    if (gen !== finaleGen) return;
    const p = Math.min(1, (now - t0) / 1200);
    const eased = 1 - Math.pow(1 - p, 3);
    setReveal(colour, startLevel + (endLevel - startLevel) * eased);
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function sizeFrame() {
  const play = $("play");
  const frame = $("canvas-frame");
  if (!play || !frame) return;
  const room = Math.max(120, play.clientHeight - 96);
  const side = Math.round(Math.min(play.clientHeight * 0.6, room, play.clientWidth * 0.86));
  frame.style.width = side + "px";
  frame.style.height = side + "px";
}

function grabPotRects() {
  const rects = [];
  document.querySelectorAll("#spots .jar").forEach((jar) => {
    const rect = jar.getBoundingClientRect();
    if (rect.width < 1) return;
    rects.push({
      colour: jar.dataset.colour || "#d83a3a",
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  });
  return rects;
}

function flyDrops(rects) {
  if (reduceMotion() || !rects || !rects.length) return;
  const frame = $("canvas-frame");
  const layer = $("confetti");
  if (!frame || !layer) return;
  const target = frame.getBoundingClientRect();
  const tx = target.left + target.width / 2;
  const ty = target.top + target.height / 2;
  rects.forEach((item, i) => {
    const drop = document.createElement("span");
    drop.className = "paint-drop";
    drop.style.background = item.colour;
    drop.style.left = (item.x - 9) + "px";
    drop.style.top = (item.y - 8) + "px";
    const dx = tx - item.x;
    const dy = ty - item.y;
    drop.style.setProperty("--dx", dx + "px");
    drop.style.setProperty("--dy", dy + "px");
    drop.style.setProperty("--mx", (dx * 0.45) + "px");
    drop.style.setProperty("--my", (dy * 0.35 - 70 - (i % 3) * 16) + "px");
    const dur = Math.min(600, 320 + i * 40);
    drop.style.animationDuration = dur + "ms";
    drop.style.animationDelay = (i * 70) + "ms";
    layer.appendChild(drop);
    setTimeout(() => drop.remove(), i * 70 + dur + 80);
  });
}

function arm(ms, fn) {
  const gen = finaleGen;
  const id = setTimeout(() => {
    if (gen !== finaleGen) return;
    fn();
  }, ms);
  finaleTimers.push(id);
  return id;
}

function cancelWait() {
  waitToken += 1;
  if (waitTimer) clearTimeout(waitTimer);
  waitTimer = 0;
  resolving = false;
}

function cancelFinale() {
  clearAutoCheck();
  finaleGen += 1;
  finaleTimers.forEach(clearTimeout);
  finaleTimers = [];
  cancelWait();
  celebrating = false;
  coverLabel = 0;
  pathLimit = null;
  holdGrand = false;
  const pic = $("picture");
  if (pic) pic.hidden = true;
  const next = $("next-btn");
  if (next) next.hidden = true;
  const frame = $("canvas-frame");
  if (frame) {
    frame.style.visibility = "";
    frame.style.transform = "";
    if (typeof frame.getAnimations === "function") {
      frame.getAnimations().forEach((anim) => anim.cancel());
    }
    frame.classList.remove("is-gold");
  }
  const colour = $("picture-colour");
  if (colour) {
    colour.style.opacity = "";
    colour.style.transition = "";
  }
  const layer = $("confetti");
  if (layer) layer.textContent = "";
}

function showArtShow() {
  const host = $("frames");
  host.textContent = "";
  PAINTINGS.forEach((item, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "frame";
    btn.dataset.painting = String(index);
    btn.setAttribute("aria-label", item.name);
    btn.innerHTML = paintingHTML(item);
    host.appendChild(btn);
  });
  const img = $("show-vanilla");
  img.hidden = false;
  img.src = cheerOk ? "assets/art/vanilla-cheer.webp" : "assets/art/vanilla-sit.webp";
  img.alt = cheerOk ? "Vanilla cheering" : "Vanilla the painter's helper";
  $("art-show").hidden = false;
}

function hideArtShow() {
  $("art-show").hidden = true;
}

function openLightbox(index) {
  const item = PAINTINGS[index];
  if (!item) return;
  $("lightbox-card").innerHTML = paintingHTML(item);
  $("lightbox").hidden = false;
}

function continuePlay() {
  if (!celebrating) return;
  const finished = progress.finished;
  cancelFinale();
  if (finished) {
    showArtShow();
    speakLabel("Vanilla's art show");
  }
  render();
  save();
  pokeIdle();
  if (!finished) {
    say("Stage " + progress.stage + " of " + STAGE_COUNT);
    speak("start");
  }
}

function landPainting(result) {
  if (result.landed || !celebrating) return;
  result.landed = true;
  pathLimit = null;
  holdGrand = false;
  const frame = $("canvas-frame");
  if (frame) frame.style.visibility = "hidden";
  render({ openedFrom: result.boxOpened ? result.boxesBefore : null });
  if (result.boxOpened) playBox();
  if (result.grandOpened) {
    playGrand();
    cancelFinale();
    showArtShow();
    save();
    /* Text only: the grand-opening line is still playing and already says it. */
    if ($("live")) { $("live").textContent = ""; $("live").textContent = "Vanilla's art show"; }
    return;
  }
  showNext();
}

function flyFrame(result) {
  const frame = $("canvas-frame");
  const box = document.querySelector('.path-box[data-box="' + result.paintingIndex + '"]');
  if (reduceMotion() || !frame || !box) {
    landPainting(result);
    return;
  }
  const from = frame.getBoundingClientRect();
  const to = box.getBoundingClientRect();
  const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
  const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
  const anim = frame.animate([
    { transform: "translate(0px, 0px) scale(1)" },
    { transform: "translate(" + dx + "px, " + dy + "px) scale(0.18)" },
  ], { duration: 700, easing: "ease-in", fill: "forwards" });
  anim.onfinish = () => landPainting(result);
  arm(780, () => landPainting(result));
}

function showNext() {
  if (!celebrating) return;
  const next = $("next-btn");
  next.hidden = false;
  arm(2500, continuePlay);
}

function afterReveal(result) {
  if (!celebrating) return;
  if (result.paintedThirds < 3) {
    showNext();
    return;
  }
  const frame = $("canvas-frame");
  if (frame) frame.classList.add("is-gold");
  arm(reduceMotion() ? 200 : 560, () => flyFrame(result));
}

function openPicture(result, rects) {
  if (!celebrating) return;
  const item = PAINTINGS[result.paintingIndex];
  if (!item) {
    continuePlay();
    return;
  }
  const grey = $("picture-grey");
  const colour = $("picture-colour");
  const frame = $("canvas-frame");
  grey.src = item.src;
  colour.src = item.src;
  colour.alt = item.name;
  frame.setAttribute("aria-label", item.name);
  frame.style.visibility = "";
  frame.style.transform = "";
  frame.classList.remove("is-gold");
  $("next-btn").hidden = true;
  $("picture").hidden = false;
  sizeFrame();
  startReveal(result.paintedThirds);
  render();
  flyDrops(rects);
  playChime();
  say(item.name);
  speakForFinish(result);
  arm(reduceMotion() ? 480 : 1200, () => afterReveal(result));
}

function clearAutoCheck() {
  if (!autoCheckTimer) return;
  clearTimeout(autoCheckTimer);
  autoCheckTimer = 0;
}

/* A full shelf checks itself after a short beat, so the last jar lands first.
   The beat does not block input: moving a jar cancels it, and filling again restarts it. */
function scheduleAutoCheck() {
  clearAutoCheck();
  if (!shelfFull() || resolving || celebrating || heldIndex !== null) return;
  autoCheckTimer = setTimeout(() => {
    autoCheckTimer = 0;
    if (shelfFull() && !resolving && !celebrating) onCheck();
  }, reduceMotion() ? 250 : 550);
}

function onCheck() {
  clearAutoCheck();
  if (celebrating || resolving) return;
  const boxesBefore = progress.openedBoxes;
  const wasLocked = session.pots.map((pot) => !!pot.locked);
  const result = checkShelf(progress, session);
  if (!result.ok) {
    say("Fill every spot");
    return;
  }
  result.boxesBefore = boxesBefore;
  releaseHold(false);
  pointer = null;
  resolving = true;
  showFeedback(result);
  if (result.allCorrect) {
    const rects = grabPotRects();
    celebrating = true;
    pathLimit = result.boxOpened ? boxesBefore : null;
    holdGrand = !!result.grandOpened;
    coverLabel = result.finishedStage;
    if (!result.grandOpened) session = createSession(progress);
    save();
    startCheer();
    say("The paint is ready");
    arm(reduceMotion() ? 280 : 650, () => openPicture(result, rects));
    return;
  }
  const newlyGreen = result.judged.some((entry) => entry.correct && !wasLocked[entry.potIndex]);
  const wrongChecks = session.checks;
  guideSoon(() => speakWrong(result, newlyGreen, wrongChecks));
  const token = waitToken;
  waitTimer = setTimeout(() => {
    if (token !== waitToken) return;
    waitTimer = 0;
    resolving = false;
    render({ enter: true });
    save();
    say("A new shelf");
    pokeIdle();
  }, 900);
}

function releaseHold(keepTransform) {
  heldIndex = null;
  const root = document.querySelector(".app");
  if (root) root.classList.remove("is-holding");
  document.querySelectorAll(".jar.is-held, .jar.is-dragging").forEach((node) => {
    node.classList.remove("is-held", "is-dragging");
    if (!keepTransform) {
      node.style.transition = "";
      node.style.transform = "";
    }
  });
}

function beginHold(index) {
  clearAutoCheck();
  const already = heldIndex === index;
  if (!already) releaseHold(false);
  heldIndex = index;
  const el = document.querySelector('.jar[data-index="' + index + '"]:not(.is-locked)');
  const root = document.querySelector(".app");
  if (root) root.classList.add("is-holding");
  if (el) {
    if (!already) {
      el.style.transition = "";
      el.style.transform = "";
    }
    el.classList.add("is-held");
    el.classList.remove("is-bob", "is-hint");
  }
  if (!already) {
    playPick();
    const pot = session.pots[index];
    say(pot ? "Picked up " + colourName(pot.colour) : "Picked up");
  }
  return el;
}

function settleBack(el) {
  if (!el) return;
  if (reduceMotion()) {
    el.style.transition = "";
    el.style.transform = "";
    return;
  }
  el.style.transition = "none";
  void el.offsetWidth;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    if (pointer && pointer.el === el) return;
    el.style.transition = "";
    el.style.transform = "";
  };
  el.style.transition = "transform 280ms ease";
  el.style.transform = "translate(0px, 0px) scale(1)";
  el.addEventListener("transitionend", (event) => {
    if (event.target === el && event.propertyName === "transform") finish();
  }, { once: true });
  setTimeout(finish, 380);
}

function applyPlace(potIndex, spotIndex, dragEl) {
  const result = placePot(session, potIndex, spotIndex);
  if (result.reason === "tried") {
    playWrong();
    say("That colour was already tried there");
  }
  if (!result.ok || result.reason === "same") {
    if (dragEl) {
      releaseHold(true);
      settleBack(dragEl);
    } else releaseHold(false);
    pokeIdle();
    scheduleAutoCheck();
    return result;
  }
  const pot = session.pots[potIndex];
  playPick();
  say(spotIndex === null ? "Back on the shelf" : colourName(pot ? pot.colour : "") + " is on the shelf");
  heldIndex = null;
  render({ fresh: potIndex });
  pokeIdle();
  scheduleAutoCheck();
  return result;
}

function spotAt(x, y) {
  let best = null;
  let bestD = Infinity;
  document.querySelectorAll("#spots .spot").forEach((spot) => {
    if (spot.classList.contains("is-correct")) return;
    const rect = spot.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const halfW = (rect.width * HIT_SCALE) / 2;
    const halfH = (rect.height * HIT_SCALE) / 2;
    if (Math.abs(x - cx) <= halfW && Math.abs(y - cy) <= halfH) {
      const dist = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (dist < bestD) {
        bestD = dist;
        best = spot;
      }
    }
  });
  return best;
}

function overShelves(x, y) {
  const shelves = $("shelves");
  const board = $("board");
  if (shelves) {
    const rect = shelves.getBoundingClientRect();
    if (rect.height > 8 && y >= rect.top - 28 && y <= rect.bottom + 36 && x >= rect.left - 24 && x <= rect.right + 24) {
      return true;
    }
  }
  if (!board) return false;
  return y > board.getBoundingClientRect().bottom + 8;
}

function onPointerDown(event) {
  if (pointer) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  pokeIdle();
  onGuideGesture();
  if (event.target.closest("#gear, #play-again")) stopGuide();
  if (event.target.closest("#gear, #sound-btn, #voice-btn, #leave-app, #path, #art-show, #lightbox, #play-again, #next-btn, #picture")) return;
  if (celebrating || resolving) return;
  const jarEl = event.target.closest(".jar");
  if (jarEl) {
    if (jarEl.classList.contains("is-locked")) return;
    clearAutoCheck();
    pointer = {
      id: event.pointerId,
      potIndex: Number(jarEl.dataset.index),
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
      el: jarEl,
    };
    try { jarEl.setPointerCapture(event.pointerId); } catch (err) { /* the document listener still hears the gesture */ }
    return;
  }
  const spotEl = event.target.closest("#spots .spot");
  if (spotEl && heldIndex !== null && !spotEl.classList.contains("is-correct")) {
    pointer = {
      id: event.pointerId,
      fromSpot: true,
      spotIndex: Number(spotEl.dataset.index),
      startX: event.clientX,
      startY: event.clientY,
    };
    return;
  }
  if (event.target.closest("#shelves") && heldIndex !== null) {
    pointer = {
      id: event.pointerId,
      fromShelf: true,
      startX: event.clientX,
      startY: event.clientY,
    };
  }
}

function onPointerMove(event) {
  if (!pointer || pointer.fromSpot || pointer.fromShelf || event.pointerId !== pointer.id) return;
  const dist = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
  if (!pointer.dragging && dist >= TAP_PX) {
    pointer.dragging = true;
    beginHold(pointer.potIndex);
    if (pointer.el) pointer.el.classList.add("is-dragging");
  }
  if (!pointer.dragging || !pointer.el) return;
  const dx = event.clientX - pointer.startX;
  const dy = event.clientY - pointer.startY;
  const lift = reduceMotion() ? 0 : -14;
  const scale = reduceMotion() ? "" : " scale(1.12)";
  pointer.el.style.transition = "none";
  pointer.el.style.transform = "translate(" + dx + "px, " + (dy + lift) + "px)" + scale;
}

function onPointerUp(event) {
  if (!pointer || event.pointerId !== pointer.id) return;
  const info = pointer;
  pointer = null;
  if (info.el) {
    try { info.el.releasePointerCapture(event.pointerId); } catch (err) { /* already released */ }
  }
  if (info.fromSpot) {
    skipSpotLabelClick = true;
    setTimeout(() => { skipSpotLabelClick = false; }, 400);
  }
  if (celebrating || resolving) {
    if (info.el) {
      releaseHold(true);
      settleBack(info.el);
    }
    return;
  }
  if (info.fromSpot) {
    const dist = Math.hypot(event.clientX - info.startX, event.clientY - info.startY);
    if (dist < TAP_PX && heldIndex !== null) applyPlace(heldIndex, info.spotIndex, null);
    return;
  }
  if (info.fromShelf) {
    const dist = Math.hypot(event.clientX - info.startX, event.clientY - info.startY);
    if (dist < TAP_PX && heldIndex !== null) applyPlace(heldIndex, null, null);
    return;
  }
  if (!info.dragging) {
    const pot = session.pots[info.potIndex];
    if (heldIndex !== null && heldIndex !== info.potIndex && pot && pot.at !== null && !pot.locked) {
      applyPlace(heldIndex, pot.at, null);
      return;
    }
    if (heldIndex === info.potIndex) {
      if (pot && pot.at !== null) applyPlace(info.potIndex, null, info.el);
      else {
        releaseHold(true);
        settleBack(info.el);
        say("Put down");
        scheduleAutoCheck();
      }
    } else beginHold(info.potIndex);
    pokeIdle();
    return;
  }
  const rect = info.el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const spot = spotAt(cx, cy);
  if (spot) {
    applyPlace(info.potIndex, Number(spot.dataset.index), info.el);
    return;
  }
  if (overShelves(cx, cy)) {
    applyPlace(info.potIndex, null, info.el);
    return;
  }
  releaseHold(true);
  settleBack(info.el);
  pokeIdle();
  scheduleAutoCheck();
}

function onPointerCancel(event) {
  if (!pointer || event.pointerId !== pointer.id) return;
  const info = pointer;
  pointer = null;
  if (info.el && info.dragging) {
    releaseHold(true);
    settleBack(info.el);
  }
  scheduleAutoCheck();
}

function onKeyDown(event) {
  onGuideGesture();
  if (event.key === "Escape") {
    $("lightbox").hidden = true;
    return;
  }
  if (celebrating || resolving) return;
  if (event.key !== "Enter" && event.key !== " ") return;
  const jar = event.target.closest && event.target.closest(".jar");
  const spot = event.target.closest && event.target.closest("#spots .spot");
  if (jar && !jar.classList.contains("is-locked")) {
    event.preventDefault();
    const index = Number(jar.dataset.index);
    const pot = session.pots[index];
    if (heldIndex !== null && heldIndex !== index && pot && pot.at !== null) {
      applyPlace(heldIndex, pot.at, null);
      return;
    }
    if (heldIndex === index) {
      if (pot && pot.at !== null) applyPlace(index, null, jar);
      else {
        releaseHold(true);
        settleBack(jar);
        say("Put down");
        scheduleAutoCheck();
      }
    } else beginHold(index);
    pokeIdle();
    return;
  }
  if (spot && heldIndex === null && spot.hasAttribute("aria-label")) {
    event.preventDefault();
    speakLabel(spot.getAttribute("aria-label"));
    return;
  }
  if (spot && !spot.classList.contains("is-correct") && heldIndex !== null) {
    event.preventDefault();
    applyPlace(heldIndex, Number(spot.dataset.index), null);
  }
}

function pokeIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(bobHint, 12000);
}

function bobHint() {
  const blocked = !$("art-show").hidden || !$("picture").hidden || celebrating || resolving;
  const loose = document.querySelector("#shelves .jar");
  if (!blocked && heldIndex === null && loose && !reduceMotion() && !loose.classList.contains("is-hint")) {
    loose.classList.remove("is-bob");
    void loose.offsetWidth;
    loose.classList.add("is-bob");
    loose.addEventListener("animationend", () => loose.classList.remove("is-bob"), { once: true });
  }
  pokeIdle();
}

function updateSoundButton() {
  const btn = $("sound-btn");
  const on = isSoundOn();
  btn.classList.toggle("is-off", !on);
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  btn.setAttribute("aria-label", on ? "Sound on" : "Sound off");
}

function toggleSound() {
  setSoundOn(!isSoundOn());
  updateSoundButton();
  save();
  if (isSoundOn()) {
    unlock();
    preloadVoice();
    playPick();
  } else {
    stopGuide();
  }
}

function updateVoiceButton() {
  const btn = $("voice-btn");
  const on = isVoiceOn();
  btn.classList.toggle("is-off", !on);
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  btn.setAttribute("aria-label", on ? "Voice on" : "Voice off");
}

function toggleVoice() {
  const on = !isVoiceOn();
  if (!on) stopGuide();
  setVoiceOn(on);
  updateVoiceButton();
  if (!on) return;
  unlock();
  preloadVoice();
  speak("encourage");
}

function resetGame() {
  stopGuide();
  clearAutoCheck();
  cancelFinale();
  progress = resetProgress();
  session = createSession(progress);
  heldIndex = null;
  pointer = null;
  stopCheer();
  hideArtShow();
  $("lightbox").hidden = true;
  render();
  save();
  pokeIdle();
}

function goToStage(n) {
  stopGuide();
  const stage = Math.round(Number(n));
  if (!Number.isInteger(stage) || stage < 1 || stage > STAGE_COUNT) return state();
  clearAutoCheck();
  cancelFinale();
  progress.stage = stage;
  progress.finished = false;
  session = createSession(progress);
  heldIndex = null;
  pointer = null;
  stopCheer();
  hideArtShow();
  $("lightbox").hidden = true;
  render();
  save();
  pokeIdle();
  return state();
}

function placeFromApi(potIndex, spotIndex) {
  if (celebrating) cancelFinale();
  cancelWait();
  const spot = spotIndex === null ? null : Number(spotIndex);
  applyPlace(Number(potIndex), spot, null);
  return state();
}

function checkFromApi() {
  clearAutoCheck();
  if (celebrating) cancelFinale();
  cancelWait();
  const boxesBefore = progress.openedBoxes;
  const result = checkShelf(progress, session);
  if (!result.ok) return state();
  if (result.allCorrect) {
    if (!result.grandOpened) session = createSession(progress);
    save();
    render({ openedFrom: result.boxOpened ? boxesBefore : null });
    if (result.grandOpened) {
      showArtShow();
      playGrand();
    } else {
      playChime();
      if (result.boxOpened) playBox();
    }
    pokeIdle();
    return state();
  }
  render();
  save();
  pokeIdle();
  return state();
}

function state() {
  const view = publicState(progress, session);
  view.soundOn = isSoundOn();
  return view;
}

function bindGear(gear) {
  const cancel = (event) => {
    if (gearPointer === null || event.pointerId !== gearPointer) return;
    gearPointer = null;
    gear.classList.remove("is-charging");
    if (gearTimer) {
      clearTimeout(gearTimer);
      gearTimer = 0;
    }
  };
  gear.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (gearPointer !== null) return;
    stopGuide();
    gearPointer = event.pointerId;
    try { gear.setPointerCapture(event.pointerId); } catch (err) { /* pointerup on the button still counts */ }
    gear.classList.add("is-charging");
    gearTimer = setTimeout(() => {
      gearTimer = 0;
      gearPointer = null;
      gear.classList.remove("is-charging");
      resetGame();
      say("Starting over");
    }, 1500);
  });
  gear.addEventListener("pointerup", cancel);
  gear.addEventListener("pointercancel", cancel);
  gear.addEventListener("contextmenu", (event) => event.preventDefault());
}

function watchImages() {
  const probe = (src, className) => {
    const img = new Image();
    img.onload = () => document.body.classList.add(className);
    img.src = src;
  };
  probe("assets/art/splat-mask.webp", "has-splat");
  probe("assets/art/jar.webp", "has-jar");
  probe("assets/art/shelf.webp", "has-shelf");
  probe("assets/art/gift-small.webp", "has-gift");
  probe("assets/art/gift-grand.webp", "has-grand");

  const cheer = new Image();
  cheer.onerror = () => { cheerOk = false; };
  cheer.src = "assets/art/vanilla-cheer.webp";

  const bg = document.querySelector(".studio-bg");
  if (bg) bg.addEventListener("error", () => { bg.hidden = true; });
  const vanilla = $("vanilla");
  vanilla.addEventListener("error", () => {
    if (vanilla.src.indexOf("vanilla-cheer") !== -1) {
      cheerOk = false;
      vanilla.src = "assets/art/vanilla-sit.webp";
      return;
    }
    vanilla.hidden = true;
  });
  $("show-vanilla").addEventListener("error", () => {
    $("show-vanilla").hidden = true;
  });
}

function init() {
  const saved = readSave();
  progress = createProgress(saved);
  if (saved && typeof saved.soundOn === "boolean") setSoundOn(saved.soundOn);
  session = createSession(progress);
  attachWake();
  updateSoundButton();
  updateVoiceButton();
  render();
  if (progress.finished) showArtShow();
  watchImages();
  pokeIdle();

  window.addEventListener("resize", () => {
    fitStage();
    settleFit();
    layoutRewardPath();
    if (!$("picture").hidden) sizeFrame();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopGuide();
  });
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerup", onPointerUp);
  document.addEventListener("pointercancel", onPointerCancel);
  document.addEventListener("keydown", onKeyDown);
  $("play").addEventListener("contextmenu", (event) => event.preventDefault());
  $("sound-btn").addEventListener("click", toggleSound);
  $("voice-btn").addEventListener("click", toggleVoice);
  $("next-btn").addEventListener("click", continuePlay);
  bindGear($("gear"));
  document.querySelectorAll(".vanilla-img").forEach((img) => {
    img.addEventListener("click", () => speakLabel(img.alt));
  });
  $("spots").addEventListener("click", (event) => {
    if (skipSpotLabelClick) return;
    const spot = event.target.closest(".spot[aria-label]");
    if (spot && heldIndex === null && !celebrating && !resolving) speakLabel(spot.getAttribute("aria-label"));
  });
  $("path").addEventListener("click", (event) => {
    if (celebrating) return;
    const btn = event.target.closest("button");
    if (!btn) return;
    speakLabel(btn.getAttribute("aria-label"));
    if (btn.dataset.box === "grand") {
      if (progress.grandOpen) showArtShow();
      return;
    }
    const index = Number(btn.dataset.box);
    if (index < progress.openedBoxes) openLightbox(index);
  });
  $("art-show").addEventListener("click", (event) => {
    if (event.target.matches("h2")) speakLabel(event.target.textContent);
    const frame = event.target.closest(".frame");
    if (frame) openLightbox(Number(frame.dataset.painting));
  });
  $("play-again").addEventListener("click", () => {
    stopGuide();
    clearAutoCheck();
    cancelFinale();
    logicAgain(progress);
    session = createSession(progress);
    heldIndex = null;
    pointer = null;
    stopCheer();
    hideArtShow();
    $("lightbox").hidden = true;
    render();
    save();
    pokeIdle();
    say("Stage 1 of " + STAGE_COUNT);
  });
  $("lightbox").addEventListener("click", () => {
    $("lightbox").hidden = true;
  });

  window.paintShelf = {
    state,
    goToStage,
    placePot: placeFromApi,
    check: checkFromApi,
    reset: () => {
      resetGame();
      return state();
    },
  };
}

init();
