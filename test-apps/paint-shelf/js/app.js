/* Paint Shelf. Tap a jar then a spot, or drag the jar. A miss only slides home. */

import { colourName, isHex } from "./stages.js?v=f66d50612-20261213164028";
import {
  SAVE_KEY,
  STAGE_COUNT,
  createProgress,
  createSession,
  placeJar as logicPlace,
  playAgain as logicAgain,
  resetProgress,
} from "./game.js?v=f66d50612-20261213164028";
import {
  attachWake,
  isSoundOn,
  playBox,
  playGrand,
  playPick,
  playPlace,
  playStage,
  playWrong,
  setSoundOn,
  unlock,
} from "./sound.js?v=f66d50612-20261213164028";

const TAP_PX = 8;
const HIT_SCALE = 1.3;

/* The eight reward cards are watercolour paintings by Grok Imagine (see
   assets/art/PROVENANCE.md), shown as pictures so they match the painted studio.
   An earlier version drew them in code; the independent art review found those
   looked like flat digital doodles beside the painted art. */
const PAINTINGS = ["Rainbow", "Sun", "Flower", "Fish", "House", "Tree", "Star", "Heart"].map((name) => ({
  name,
  svg: '<img class="painting-img" src="assets/art/painting-' + name.toLowerCase() + '.webp" alt="" draggable="false">',
}));

function paintingCopy(html) {
  return html;
}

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
let freshIndex = -1;
let soundTimers = [];

function $(id) {
  return document.getElementById(id);
}

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function say(text) {
  const live = $("live");
  if (!live) return;
  live.textContent = "";
  live.textContent = text;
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
  const layer = $("confetti");
  if (layer) layer.textContent = "";
}

function paintColour(el, colour) {
  if (isHex(colour)) el.style.backgroundColor = colour;
}

function plusMark() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "plus");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M6.1 1.1h3.8V6h4.9v3.8H9.9v4.9H6.1V9.8H1.2V6h4.9z");
  path.setAttribute("fill", "#fffaf2");
  path.setAttribute("stroke", "#5a3b2e");
  path.setAttribute("stroke-width", "1.15");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path);
  return svg;
}

/* Faint jar outline so an empty spot reads as "a jar goes here". */
function jarSilhouette() {
  const wrap = document.createElement("div");
  wrap.className = "spot-ghost";
  wrap.innerHTML = '<svg viewBox="0 0 80 96" aria-hidden="true"><rect x="19" y="7" width="42" height="11" rx="4" fill="#e7d3b4" stroke="#b08968" stroke-width="2.4"/><path d="M16 26h48c3 0 6 3.5 6 9v34c0 12-10 18-30 18S10 81 10 69V35c0-5.5 3-9 6-9z" fill="#f3e6d4" stroke="#b08968" stroke-width="2.6" stroke-linejoin="round"/></svg>';
  return wrap;
}

function makeSplat(spot) {
  const el = document.createElement("div");
  el.className = "splat" + (spot.mix ? " mix" : "");
  el.setAttribute("role", "img");
  if (spot.mix) {
    el.setAttribute("aria-label", colourName(spot.mix[0]) + " and " + colourName(spot.mix[1]));
    const left = document.createElement("span");
    const right = document.createElement("span");
    left.className = "blob";
    right.className = "blob";
    paintColour(left, spot.mix[0]);
    paintColour(right, spot.mix[1]);
    el.append(left, plusMark(), right);
  } else {
    paintColour(el, spot.colour);
    el.setAttribute("aria-label", colourName(spot.colour) + " paint");
  }
  return el;
}

function makeJar(index, colour, locked) {
  const el = document.createElement("div");
  el.className = "jar" + (locked ? " is-locked" : "") + (index === freshIndex ? " is-fresh" : "");
  el.dataset.index = String(index);
  if (locked) {
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", colourName(colour) + " paint, home");
  } else {
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.setAttribute("aria-label", colourName(colour) + " paint");
  }
  const paint = document.createElement("div");
  paint.className = "jar-paint";
  paintColour(paint, colour);
  const glass = document.createElement("img");
  glass.className = "jar-glass";
  glass.alt = "";
  glass.draggable = false;
  glass.src = "assets/art/jar.webp";
  el.append(paint, glass);
  return el;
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
  const next = progress.openedBoxes;
  for (let i = 0; i < PAINTINGS.length; i += 1) {
    const open = i < progress.openedBoxes;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "path-box" + (open ? " is-open" : " is-closed");
    if (!open && i === next) btn.classList.add("is-next");
    btn.dataset.box = String(i);
    const justOpened = open && openedFrom != null && i >= openedFrom && i < progress.openedBoxes;
    if (justOpened) btn.classList.add("is-opening");
    if (open) {
      btn.setAttribute("aria-label", PAINTINGS[i].name);
      btn.innerHTML = paintingCopy(PAINTINGS[i].svg);
    } else {
      btn.setAttribute("aria-label", "Closed reward");
      btn.innerHTML = '<img src="assets/art/gift-small.webp" alt="" draggable="false">';
    }
    if (justOpened && !reduceMotion()) addSparks(btn);
    list.appendChild(btn);
  }
  const grand = document.createElement("button");
  grand.type = "button";
  grand.className = "path-box grand" + (progress.grandOpen ? " is-open" : " is-closed");
  if (!progress.grandOpen && next >= PAINTINGS.length) grand.classList.add("is-next");
  grand.dataset.box = "grand";
  grand.setAttribute("aria-label", progress.grandOpen ? "Vanilla's art show" : "Grand prize");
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

/* Piece size for the worst case on this screen: 6 columns and two shelf rows.
   Portrait phones wrap to two rows of three. A later pass only shrinks. */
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
  const comfort = phone ? 12 : (vh >= 980 ? 80 : (landscape ? 52 : 40));
  const budget = playH - comfort;
  const colRows = phone ? 2 : 1;
  const cols = phone ? 3 : 6;
  const shelfRows = 2;
  const colGap = phone ? 4 : 8;
  const rowGap = phone ? 6 : 0;
  const sectionGap = phone ? 6 : 12;
  const shelfGap = phone ? 4 : 8;
  const gapX = phone ? 8 : 10;
  const stand = Math.max(8, plank - 5);
  const fixed = chrome
    + colRows * colGap
    + Math.max(0, colRows - 1) * rowGap
    + sectionGap
    + shelfRows * stand
    + Math.max(0, shelfRows - 1) * shelfGap;
  const jarFactor = 1.12;
  const coeff = colRows * (1 + jarFactor) + shelfRows * jarFactor;
  let piece = Math.floor((budget - fixed) / coeff);
  const widthLimit = Math.floor((playW - chrome - gapX * (cols - 1) - 12) / cols);
  piece = Math.min(piece, widthLimit);
  if (phone) piece = Math.max(44, Math.min(piece, 62));
  else piece = Math.max(72, Math.min(piece, 210));
  if (!phone && widthLimit < piece) piece = widthLimit;
  root.style.setProperty("--panel", (panel || 260) + "px");
  root.style.setProperty("--vanilla", vanilla + "px");
  root.style.setProperty("--plank", plank + "px");
  root.style.setProperty("--frame", frame + "px");
  root.style.setProperty("--board-pad", boardPad + "px");
  applyPiece(piece);
}

function applyPiece(piece) {
  const phone = window.innerWidth <= 680;
  const jar = Math.round(piece);
  const jarH = Math.round(piece * 1.12);
  const splat = jar;
  let mix = Math.round((splat + Math.min(20, splat * 0.18)) / 2);
  if (phone) mix = Math.max(30, mix);
  else if (splat >= 88) mix = Math.max(56, mix);
  if (mix > splat - 8) mix = Math.max(28, splat - 8);
  const root = document.documentElement;
  root.style.setProperty("--jar", jar + "px");
  root.style.setProperty("--jar-h", jarH + "px");
  root.style.setProperty("--splat", splat + "px");
  root.style.setProperty("--mix", mix + "px");
}

function playOverflows() {
  const play = $("play");
  if (!play) return false;
  const style = getComputedStyle(play);
  const pad = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
  let total = pad;
  const kids = play.children;
  const gap = parseFloat(style.rowGap || style.gap) || 0;
  for (let i = 0; i < kids.length; i += 1) total += kids[i].offsetHeight;
  if (kids.length > 1) total += gap * (kids.length - 1);
  return total > play.clientHeight + 1;
}

function settleFit() {
  const play = $("play");
  if (!play) return;
  let piece = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--jar")) || 80;
  let guard = 0;
  while (playOverflows() && piece > 42 && guard < 6) {
    piece = Math.floor(piece * 0.94);
    applyPiece(piece);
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

function render(flags) {
  freshIndex = flags && flags.fresh != null ? flags.fresh : -1;
  const openedFrom = flags && flags.openedFrom != null ? flags.openedFrom : null;
  fitStage();
  $("stage-label").textContent = "Stage " + progress.stage + " of " + STAGE_COUNT;
  setVanilla(cheering);
  renderPath(openedFrom);

  const columns = $("columns");
  columns.textContent = "";
  session.spots.forEach((spot, index) => {
    const column = document.createElement("div");
    column.className = "column";
    const home = document.createElement("div");
    home.className = "spot";
    home.dataset.index = String(index);
    const jarIndex = session.jars.findIndex((jar) => jar.placedAt === index);
    if (jarIndex >= 0) {
      home.classList.add("is-filled");
      home.appendChild(makeJar(jarIndex, session.jars[jarIndex].colour, true));
    } else {
      home.setAttribute("role", "button");
      home.tabIndex = 0;
      home.setAttribute("aria-label", "Empty shelf spot");
      home.appendChild(jarSilhouette());
    }
    column.append(makeSplat(spot), home);
    columns.appendChild(column);
  });

  const shelves = $("shelves");
  shelves.textContent = "";
  const loose = [];
  session.jars.forEach((jar, index) => {
    if (jar.placedAt === null) loose.push(index);
  });
  const mid = loose.length > 4 ? Math.ceil(loose.length / 2) : loose.length;
  [loose.slice(0, mid), loose.slice(mid)].forEach((row) => {
    if (!row.length) return;
    const shelf = document.createElement("div");
    shelf.className = "shelf";
    row.forEach((index) => shelf.appendChild(makeJar(index, session.jars[index].colour, false)));
    shelves.appendChild(shelf);
  });

  const root = document.querySelector(".app");
  if (root) root.classList.toggle("is-holding", heldIndex !== null);
  if (heldIndex !== null) {
    const held = document.querySelector('.jar[data-index="' + heldIndex + '"]');
    if (held) held.classList.add("is-held");
  }
  freshIndex = -1;
  settleFit();
  layoutRewardPath();
}

function confetti(colours) {
  if (reduceMotion()) return;
  const layer = $("confetti");
  layer.querySelectorAll(".confetti-dot").forEach((node) => node.remove());
  const palette = (colours && colours.length ? colours : ["#d83a3a", "#ffe14a", "#2f6fe0"]).slice();
  for (let i = 0; i < 16; i += 1) {
    const dot = document.createElement("span");
    dot.className = "confetti-dot";
    dot.style.background = palette[i % palette.length];
    dot.style.left = (12 + ((i * 37) % 76)) + "%";
    dot.style.top = (28 + ((i * 13) % 40)) + "%";
    dot.style.animationDelay = (i * 18) + "ms";
    layer.appendChild(dot);
  }
  setTimeout(() => {
    layer.querySelectorAll(".confetti-dot").forEach((node) => node.remove());
  }, 900);
}

function splatPoint(spotIndex) {
  const spot = document.querySelector('#columns .spot[data-index="' + spotIndex + '"]');
  const splat = spot && spot.parentElement ? spot.parentElement.querySelector(".splat") : null;
  if (!splat) return null;
  const rect = splat.getBoundingClientRect();
  if (rect.width < 1) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function makeSpark(colour) {
  const spark = document.createElement("span");
  spark.className = "spark";
  spark.style.background = colour;
  return spark;
}

const SPARK_COLOURS = ["#fffdf8", "#ffe56b", "#ffffff", "#ffd0e0", "#c6ecff", "#ffe9a8"];

function burst(point) {
  if (!point || reduceMotion()) return;
  const layer = $("confetti");
  const nodes = [];
  for (let i = 0; i < 6; i += 1) {
    const spark = makeSpark(SPARK_COLOURS[i % SPARK_COLOURS.length]);
    const angle = (Math.PI * 2 * i) / 6;
    const radius = 16 + (i % 2) * 12;
    spark.style.left = (point.x + Math.cos(angle) * radius - 4) + "px";
    spark.style.top = (point.y + Math.sin(angle) * radius - 4) + "px";
    layer.appendChild(spark);
    nodes.push(spark);
  }
  setTimeout(() => nodes.forEach((node) => node.remove()), 560);
}

function burstOn(spotIndex) {
  if (reduceMotion()) return false;
  const spot = document.querySelector('#columns .spot[data-index="' + spotIndex + '"]');
  const column = spot && spot.parentElement;
  const splat = column && column.querySelector(".splat");
  if (!column || !splat) return false;
  const nodes = [];
  const cx = splat.offsetLeft + splat.offsetWidth / 2;
  const cy = splat.offsetTop + splat.offsetHeight / 2;
  for (let i = 0; i < 6; i += 1) {
    const spark = makeSpark(SPARK_COLOURS[i % SPARK_COLOURS.length]);
    const angle = (Math.PI * 2 * i) / 6;
    const radius = 16 + (i % 2) * 12;
    spark.style.left = (cx + Math.cos(angle) * radius - 4) + "px";
    spark.style.top = (cy + Math.sin(angle) * radius - 4) + "px";
    column.appendChild(spark);
    nodes.push(spark);
  }
  setTimeout(() => nodes.forEach((node) => node.remove()), 560);
  return true;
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
    btn.innerHTML = paintingCopy(item.svg);
    host.appendChild(btn);
  });
  const img = $("show-vanilla");
  img.hidden = false;
  img.src = cheerOk ? "assets/art/vanilla-cheer.webp" : "assets/art/vanilla-sit.webp";
  $("art-show").hidden = false;
}

function hideArtShow() {
  $("art-show").hidden = true;
}

function openLightbox(index) {
  const item = PAINTINGS[index];
  if (!item) return;
  $("lightbox-card").innerHTML = paintingCopy(item.svg);
  $("lightbox").hidden = false;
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
  const already = heldIndex === index;
  if (!already) releaseHold(false);
  heldIndex = index;
  const el = document.querySelector('.jar[data-index="' + index + '"]');
  const root = document.querySelector(".app");
  if (root) root.classList.add("is-holding");
  if (el) {
    if (!already) {
      el.style.transition = "";
      el.style.transform = "";
    }
    el.classList.add("is-held");
    el.classList.remove("is-bob");
  }
  if (!already) {
    playPick();
    const jar = session.jars[index];
    say(jar ? "Picked up " + colourName(jar.colour) : "Picked up");
  }
  return el;
}

function shake(el) {
  if (!el) return;
  el.classList.remove("is-shake");
  void el.offsetWidth;
  el.classList.add("is-shake");
  const clear = () => el.classList.remove("is-shake");
  el.addEventListener("animationend", clear, { once: true });
  setTimeout(clear, 420);
}

function park(el) {
  if (!el || reduceMotion() || el.style.transform) return;
  el.style.transition = "none";
  el.style.transform = "translateY(-14px) scale(1.12)";
}

function settleBack(el, doShake) {
  if (!el) return;
  if (reduceMotion()) {
    el.style.transition = "";
    el.style.transform = "";
    if (doShake) shake(el);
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
    if (doShake) shake(el);
  };
  el.style.transition = "transform 280ms ease";
  el.style.transform = "translate(0px, 0px) scale(1)";
  el.addEventListener("transitionend", (event) => {
    if (event.target === el && event.propertyName === "transform") finish();
  }, { once: true });
  setTimeout(finish, 380);
}

function pulseSpot(index) {
  const spot = document.querySelector('.spot[data-index="' + index + '"]');
  if (!spot) return;
  spot.classList.remove("is-pulse");
  void spot.offsetWidth;
  spot.classList.add("is-pulse");
  const clear = () => spot.classList.remove("is-pulse");
  spot.addEventListener("animationend", clear, { once: true });
  setTimeout(clear, 900);
}

function applyPlacement(jarIndex, spotIndex, dragEl) {
  const boxesBefore = progress.openedBoxes;
  const sparkAt = splatPoint(spotIndex);
  const result = logicPlace(progress, session, jarIndex, spotIndex);
  const el = dragEl || document.querySelector('.jar[data-index="' + jarIndex + '"]');
  if (!result.ok) {
    if (result.reason === "wrong") {
      playWrong();
      say("Not this spot");
      const node = dragEl || el;
      park(node);
      releaseHold(true);
      settleBack(node, true);
      if (result.hintSpot != null) pulseSpot(result.hintSpot);
    } else if (dragEl) {
      releaseHold(true);
      settleBack(dragEl, false);
    }
    pokeIdle();
    return result;
  }

  const placedCount = session.jars.filter((jar) => jar.placedAt !== null).length - 1;
  playPlace(placedCount);
  const colour = session.jars[jarIndex] ? session.jars[jarIndex].colour : "";
  heldIndex = null;
  if (result.completed) {
    const dots = session.jars.map((jar) => jar.colour);
    playStage();
    if (result.boxOpened) laterSound(() => { playBox(); }, 420);
    if (progress.finished) {
      laterSound(() => { playGrand(); }, 700);
      say("Vanilla's art show");
      cheering = true;
      render({ openedFrom: result.boxOpened ? boxesBefore : null });
      startCheer();
      showArtShow();
    } else {
      session = createSession(progress);
      cheering = true;
      render({ openedFrom: result.boxOpened ? boxesBefore : null });
      startCheer();
      say(result.boxOpened
        ? "Stage " + progress.stage + " of " + STAGE_COUNT + ". A reward opened"
        : "Stage " + progress.stage + " of " + STAGE_COUNT);
    }
    confetti(dots);
    burst(sparkAt);
  } else {
    say(colourName(colour) + " is home");
    render({ fresh: jarIndex });
    if (!burstOn(spotIndex)) burst(splatPoint(spotIndex) || sparkAt);
  }
  save();
  pokeIdle();
  return result;
}

function spotAt(x, y) {
  let best = null;
  let bestD = Infinity;
  document.querySelectorAll("#columns .spot").forEach((spot) => {
    // A filled spot is never a target: a drop there slides home quietly, as a tap does,
    // instead of counting as a wrong try (found by the GLM review).
    if (spot.classList.contains("is-filled")) return;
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

function onPointerDown(event) {
  if (pointer) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;
  pokeIdle();
  if (event.target.closest("#gear, #sound-btn, #leave-app, #path, #art-show, #lightbox, #play-again")) return;
  const jarEl = event.target.closest(".jar");
  if (jarEl) {
    if (jarEl.classList.contains("is-locked")) {
      const spotEl = jarEl.closest(".spot");
      if (spotEl && heldIndex !== null) {
        pointer = {
          id: event.pointerId,
          fromSpot: true,
          spotIndex: Number(spotEl.dataset.index),
          startX: event.clientX,
          startY: event.clientY,
        };
      }
      return;
    }
    pointer = {
      id: event.pointerId,
      jarIndex: Number(jarEl.dataset.index),
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
      el: jarEl,
    };
    try { jarEl.setPointerCapture(event.pointerId); } catch (err) { /* the document listener still hears the gesture */ }
    return;
  }
  const spotEl = event.target.closest(".spot");
  if (spotEl && !spotEl.classList.contains("is-filled") && heldIndex !== null) {
    pointer = {
      id: event.pointerId,
      fromSpot: true,
      spotIndex: Number(spotEl.dataset.index),
      startX: event.clientX,
      startY: event.clientY,
    };
  }
}

function onPointerMove(event) {
  if (!pointer || pointer.fromSpot || event.pointerId !== pointer.id) return;
  const dist = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
  if (!pointer.dragging && dist >= TAP_PX) {
    pointer.dragging = true;
    beginHold(pointer.jarIndex);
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
    const dist = Math.hypot(event.clientX - info.startX, event.clientY - info.startY);
    if (dist < TAP_PX && heldIndex !== null) applyPlacement(heldIndex, info.spotIndex, null);
    return;
  }
  if (!info.dragging) {
    if (heldIndex === info.jarIndex) {
      park(info.el);
      releaseHold(true);
      settleBack(info.el, false);
      say("Put down");
    } else {
      beginHold(info.jarIndex);
    }
    pokeIdle();
    return;
  }
  const rect = info.el.getBoundingClientRect();
  const spot = spotAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
  if (!spot) {
    releaseHold(true);
    settleBack(info.el, false);
    pokeIdle();
    return;
  }
  applyPlacement(info.jarIndex, Number(spot.dataset.index), info.el);
}

function onPointerCancel(event) {
  if (!pointer || event.pointerId !== pointer.id) return;
  const info = pointer;
  pointer = null;
  if (info.el && info.dragging) {
    releaseHold(true);
    settleBack(info.el, false);
  }
}

function onKeyDown(event) {
  if (event.key === "Escape") {
    $("lightbox").hidden = true;
    return;
  }
  if (event.key !== "Enter" && event.key !== " ") return;
  const jar = event.target.closest && event.target.closest(".jar");
  const spot = event.target.closest && event.target.closest(".spot");
  if (jar && !jar.classList.contains("is-locked")) {
    event.preventDefault();
    const index = Number(jar.dataset.index);
    if (heldIndex === index) {
      park(jar);
      releaseHold(true);
      settleBack(jar, false);
      say("Put down");
    } else beginHold(index);
    pokeIdle();
    return;
  }
  if (spot && !spot.classList.contains("is-filled") && heldIndex !== null) {
    event.preventDefault();
    applyPlacement(heldIndex, Number(spot.dataset.index), null);
  }
}

function pokeIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(bobHint, 12000);
}

function bobHint() {
  const showOpen = !$("art-show").hidden;
  const loose = document.querySelector("#shelves .jar");
  if (!showOpen && heldIndex === null && loose && !reduceMotion()) {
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
    playPick();
  }
}

function resetGame() {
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
  const stage = Math.round(Number(n));
  if (!Number.isInteger(stage) || stage < 1 || stage > STAGE_COUNT) return state();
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

function placeFromApi(jarIndex, spotIndex) {
  return applyPlacement(Number(jarIndex), Number(spotIndex), null);
}

function state() {
  return {
    stage: progress.stage,
    stageCount: STAGE_COUNT,
    openedBoxes: progress.openedBoxes,
    grandOpen: progress.grandOpen,
    finished: progress.finished,
    soundOn: isSoundOn(),
    held: heldIndex,
    spots: session.spots.map((spot) => spot.colour),
    jars: session.jars.map((jar) => ({
      colour: jar.colour,
      placedAt: jar.placedAt,
      wrongs: jar.wrongs,
    })),
  };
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
  render();
  if (progress.finished) showArtShow();
  watchImages();
  pokeIdle();

  window.addEventListener("resize", () => {
    fitStage();
    settleFit();
    layoutRewardPath();
  });
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerup", onPointerUp);
  document.addEventListener("pointercancel", onPointerCancel);
  document.addEventListener("keydown", onKeyDown);
  $("play").addEventListener("contextmenu", (event) => event.preventDefault());
  $("sound-btn").addEventListener("click", toggleSound);
  bindGear($("gear"));
  $("path").addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn) return;
    if (btn.dataset.box === "grand") {
      if (progress.grandOpen) showArtShow();
      return;
    }
    const index = Number(btn.dataset.box);
    if (index < progress.openedBoxes) openLightbox(index);
  });
  $("art-show").addEventListener("click", (event) => {
    const frame = event.target.closest(".frame");
    if (frame) openLightbox(Number(frame.dataset.painting));
  });
  $("play-again").addEventListener("click", () => {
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
    placeJar: placeFromApi,
    reset: () => {
      resetGame();
      return state();
    },
  };
}

init();
