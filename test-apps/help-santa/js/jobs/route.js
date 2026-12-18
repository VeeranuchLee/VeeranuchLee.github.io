/* Sleigh route. Plan arrows, then press Go.
   Finishes with hooks.solved(hint presses + bumps, capped at 2).
   A bump that leaves the snow or hits a roof counts inside the job.
   It does not call hooks.miss(). Hint 2 fills the shortest plan; the child presses Go. */

import { el, svg } from "../dom.js?v=685796452-20261218121043";
import { play } from "../gen/route.js?v=685796452-20261218121043";
import { bonk, chime, pop, sparkle } from "../sound.js?v=685796452-20261218121043";

const PRESENTS = ["red", "green", "blue", "gold"];

function arrowSvg(dir, className) {
  const turn = { up: 0, right: 90, down: 180, left: 270 }[dir] || 0;
  const ghost = className === "route-ghost" ? "position:absolute;inset:18%;width:64%;height:64%;pointer-events:none;" : "";
  return svg("svg", {
    viewBox: "0 0 64 64",
    class: className || "route-arrow",
    style: "transform:rotate(" + turn + "deg);" + ghost,
    "aria-hidden": "true",
  }, [
    svg("path", { d: "M32 8 L52 34 H42 V56 H22 V34 H12 Z", fill: "currentColor" }),
  ]);
}

function roofSvg() {
  return svg("svg", { viewBox: "0 0 64 64", class: "route-roof", style: "width:100%;height:100%;display:block", "aria-hidden": "true" }, [
    svg("rect", { x: "40", y: "8", width: "9", height: "20", fill: "#8d4a2f" }),
    svg("rect", { x: "38", y: "6", width: "13", height: "5", rx: "2", fill: "#fffaf1" }),
    svg("polygon", { points: "2,56 14,22 50,22 62,56", fill: "#6b4a3a" }),
    svg("polygon", { points: "10,30 14,22 50,22 54,30", fill: "#fffaf1" }),
    svg("rect", { x: "2", y: "54", width: "60", height: "6", rx: "2", fill: "#4a3428" }),
  ]);
}

function houseSvg() {
  return svg("svg", { viewBox: "0 0 64 64", class: "route-house", style: "width:100%;height:100%;display:block", "aria-hidden": "true" }, [
    svg("polygon", { points: "6,32 32,12 58,32", fill: "#235c3f" }),
    svg("rect", { x: "14", y: "32", width: "36", height: "22", rx: "2", fill: "#fffaf1" }),
    svg("rect", { x: "28", y: "40", width: "8", height: "14", fill: "#d9a84a" }),
  ]);
}

function starSvg() {
  return svg("svg", { viewBox: "0 0 64 64", class: "route-star-svg", "aria-hidden": "true" }, [
    svg("path", {
      d: "M32 6 L38 24 H58 L42 36 L48 56 L32 44 L16 56 L22 36 L6 24 H26 Z",
      fill: "#d9a84a",
    }),
  ]);
}

function sleighGraphic() {
  const holder = el("div", { class: "route-sleigh", "aria-hidden": "true" });
  holder.style.position = "absolute";
  holder.style.pointerEvents = "none";
  holder.style.zIndex = "4";
  const img = el("img", {
    src: "assets/art/santa-sleigh.webp",
    alt: "",
    style: "position:absolute;inset:0;width:100%;height:100%;object-fit:contain",
  });
  img.addEventListener("error", function () { img.remove(); });
  holder.append(img);
  return holder;
}

function stepMs() {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  return 250;
}

export function create(board, hooks) {
  let round = null;
  let plan = [];
  let hintUses = 0;
  let misses = 0;
  let shown = false;
  let locked = false;
  let running = false;
  let dead = false;
  let runId = 0;
  let timers = [];
  let gridEl = null;
  let sleighEl = null;
  let sleighAt = { r: 0, c: 0 };
  let visited = new Set();

  function stopRun() {
    runId += 1;
    running = false;
    timers.forEach(function (id) { clearTimeout(id); });
    timers = [];
  }

  function later(fn, ms) {
    const token = runId;
    const id = setTimeout(function () {
      if (dead || token !== runId) return;
      fn();
    }, ms);
    timers.push(id);
  }

  function score() {
    if (shown) return 2;
    const sum = hintUses + misses;
    if (sum > 2) return 2;
    if (sum < 0) return 0;
    return sum;
  }

  function onResize() {
    if (dead || !round || !sleighEl) return;
    moveSleigh(sleighAt.r, sleighAt.c, false);
  }

  function moveSleigh(r, c, animate) {
    sleighAt = { r: r, c: c };
    if (!sleighEl) return;
    sleighEl.style.setProperty("--r", String(r));
    sleighEl.style.setProperty("--c", String(c));
    if (!gridEl) return;
    const width = gridEl.getBoundingClientRect().width;
    if (!(width > 0)) return;
    const cell = width / round.size;
    sleighEl.style.transition = animate ? "left 250ms linear, top 250ms linear" : "none";
    sleighEl.style.width = cell + "px";
    sleighEl.style.height = cell + "px";
    sleighEl.style.left = (c * cell) + "px";
    sleighEl.style.top = (r * cell) + "px";
  }

  function flashBump(dir) {
    if (!sleighEl) return;
    sleighEl.setAttribute("data-dir", dir || "up");
    sleighEl.classList.remove("is-bump");
    void sleighEl.offsetWidth;
    sleighEl.classList.add("is-bump");
  }

  function markSeen(frames) {
    const stops = new Set();
    round.stops.forEach(function (stop) { stops.add(stop.r + "," + stop.c); });
    const seen = new Set();
    frames.forEach(function (frame) {
      const id = frame.r + "," + frame.c;
      if (stops.has(id)) seen.add(id);
    });
    visited = seen;
    if (!gridEl) return;
    const cells = gridEl.querySelectorAll(".route-cell");
    cells.forEach(function (cell) {
      cell.classList.toggle("is-visited", seen.has(cell.getAttribute("data-k")));
    });
  }

  function ghostMap() {
    const ghosts = new Map();
    if (!round || hintUses < 1) return ghosts;
    let r = round.start.r;
    let c = round.start.c;
    const n = Math.min(3, round.answer.length);
    for (let i = 0; i < n; i++) {
      const dir = round.answer[i];
      if (dir === "up") r -= 1;
      else if (dir === "down") r += 1;
      else if (dir === "left") c -= 1;
      else if (dir === "right") c += 1;
      else break;
      ghosts.set(r + "," + c, dir);
    }
    return ghosts;
  }

  function addMove(dir) {
    if (running || locked || !round) return;
    hooks.poke();
    if (plan.length >= 24) return;
    plan.push(dir);
    pop();
    paint();
  }

  function removeLast() {
    if (running || locked || !plan.length) return;
    hooks.poke();
    plan.pop();
    pop();
    paint();
  }

  function clearPlan() {
    if (running || locked || !plan.length) return;
    hooks.poke();
    plan = [];
    paint();
  }

  function settle(bumped) {
    if (dead) return;
    running = false;
    if (bumped) misses += 1;
    sleighAt = { r: round.start.r, c: round.start.c };
    visited = new Set();
    paint();
  }

  function runAlong(outcome, steps) {
    const frames = outcome.frames;
    const ms = stepMs();
    let index = 1;
    board.querySelectorAll("button").forEach(function (btn) { btn.disabled = true; });
    function finish() {
      if (dead) return;
      if (outcome.ok) {
        running = false;
        locked = true;
        paint();
        chime();
        if (steps.length === round.answer.length) sparkle();
        hooks.solved(score());
        return;
      }
      if (outcome.bump) {
        flashBump(outcome.bump);
        bonk();
        later(function () { settle(true); }, ms === 0 ? 0 : 280);
        return;
      }
      later(function () { settle(false); }, ms);
    }
    function step() {
      if (dead) return;
      if (index >= frames.length) {
        finish();
        return;
      }
      moveSleigh(frames[index].r, frames[index].c, ms > 0);
      markSeen(frames.slice(0, index + 1));
      index += 1;
      later(step, ms);
    }
    moveSleigh(frames[0].r, frames[0].c, false);
    markSeen(frames.slice(0, 1));
    later(step, ms);
  }

  function onGo() {
    if (running || locked || !round || !plan.length) return;
    hooks.poke();
    const steps = plan.slice();
    const outcome = play(round, steps);
    running = true;
    runAlong(outcome, steps);
  }

  function finishInstant(steps) {
    const outcome = play(round, steps);
    plan = steps.slice();
    if (outcome.ok) {
      const end = outcome.frames[outcome.frames.length - 1];
      sleighAt = { r: end.r, c: end.c };
      visited = outcome.seen;
      locked = true;
      paint();
      chime();
      if (plan.length === round.answer.length) sparkle();
      hooks.solved(score());
      return;
    }
    if (outcome.bump) misses += 1;
    sleighAt = { r: round.start.r, c: round.start.c };
    visited = new Set();
    bonk();
    paint();
    wobble();
  }

  function paint() {
    if (!round) return;
    const refs = round.level >= 4;
    const ghosts = ghostMap();
    const roofAt = new Set();
    round.roofs.forEach(function (roof) { roofAt.add(roof.r + "," + roof.c); });
    const stopAt = new Map();
    round.stops.forEach(function (stop, index) { stopAt.set(stop.r + "," + stop.c, { stop: stop, index: index }); });
    const root = el("div", { class: "route-job", style: "--n:" + round.size });
    const speech = el("div", { class: "route-speech-block" });
    round.speech.forEach(function (line) {
      speech.append(el("p", { class: "route-speech", text: line }));
    });
    const map = el("div", { class: refs ? "route-map has-refs" : "route-map" });
    const grid = el("div", { class: "route-grid" });
    if (refs) {
      const cols = el("div", { class: "route-cols" });
      for (let c = 0; c < round.size; c++) {
        cols.append(el("span", { class: "route-lab", text: "ABCDEFG".charAt(c) }));
      }
      const rows = el("div", { class: "route-rows" });
      for (let r = 0; r < round.size; r++) {
        rows.append(el("span", { class: "route-lab", text: String(r + 1) }));
      }
      map.append(el("span", { class: "route-corner", "aria-hidden": "true" }));
      map.append(cols);
      map.append(rows);
    }
    for (let r = 0; r < round.size; r++) {
      for (let c = 0; c < round.size; c++) {
        const id = r + "," + c;
        const stop = stopAt.get(id);
        const cell = el("div", {
          class: "route-cell" + (roofAt.has(id) ? " is-roof" : "") + (stop ? " is-house" : "") + (visited.has(id) ? " is-visited" : ""),
          "data-k": id,
          style: "position:relative;overflow:hidden;min-width:0;min-height:0",
        });
        if (roofAt.has(id)) {
          cell.append(roofSvg());
        } else if (stop) {
          cell.setAttribute("aria-label", refs ? "House " + stop.stop.ref : "House");
          cell.append(houseSvg());
          const colour = PRESENTS[stop.index % PRESENTS.length];
          const present = el("img", {
            src: "assets/art/present-" + colour + ".webp",
            alt: "",
            class: "route-present",
            style: "position:absolute;width:46%;height:46%;right:4%;bottom:4%;object-fit:contain",
          });
          present.addEventListener("error", function () { present.remove(); });
          cell.append(present);
          if (refs) cell.append(el("span", { class: "route-ref", text: stop.stop.ref }));
        }
        if (ghosts.has(id)) cell.append(arrowSvg(ghosts.get(id), "route-ghost"));
        grid.append(cell);
      }
    }
    grid.append(sleighGraphic());
    map.append(grid);
    const strip = el("div", { class: "route-plan" });
    const chips = el("div", { class: "route-chips" });
    plan.forEach(function (dir, index) {
      const last = index === plan.length - 1;
      if (last && !locked) {
        const chip = el("button", {
          type: "button",
          class: "route-chip is-last",
          "aria-label": "Remove the last move",
        });
        chip.append(arrowSvg(dir, "route-mini"));
        chip.addEventListener("click", removeLast);
        chips.append(chip);
      } else {
        const chip = el("span", { class: "route-chip", "aria-hidden": "true" });
        chip.append(arrowSvg(dir, "route-mini"));
        chips.append(chip);
      }
    });
    strip.append(chips);
    const clear = el("button", { type: "button", class: "route-clear", text: "Clear" });
    clear.addEventListener("click", clearPlan);
    if (!plan.length || locked) clear.disabled = true;
    strip.append(clear);
    if (locked && plan.length > 0 && plan.length === round.answer.length) {
      strip.append(el("span", { class: "route-award", "aria-label": "Shortest way" }, [starSvg()]));
    }
    const pad = el("div", { class: "route-pad" });
    [
      ["up", "Up"],
      ["left", "Left"],
      ["down", "Down"],
      ["right", "Right"],
    ].forEach(function (pair) {
      const button = el("button", {
        type: "button",
        class: "route-key route-" + pair[0],
        "aria-label": pair[1],
      });
      button.append(arrowSvg(pair[0], "route-arrow"));
      button.addEventListener("click", function () { addMove(pair[0]); });
      if (locked) button.disabled = true;
      pad.append(button);
    });
    const go = el("button", { type: "button", class: "route-go tap primary", text: "Go" });
    go.addEventListener("click", onGo);
    if (locked || !plan.length) go.disabled = true;
    pad.append(go);
    const side = el("div", { class: "route-side" });
    side.append(strip);
    side.append(pad);
    const play = el("div", { class: "route-play" });
    play.append(map);
    play.append(side);
    root.append(speech);
    root.append(play);
    board.replaceChildren(root);
    gridEl = grid;
    sleighEl = grid.querySelector(".route-sleigh");
    moveSleigh(sleighAt.r, sleighAt.c, false);
    later(function () {
      chips.scrollLeft = chips.scrollWidth;
    }, 0);
  }

  function wobble() {
    const node = board.querySelector(".route-grid");
    if (!node) return;
    node.classList.remove("is-wobble");
    void node.offsetWidth;
    node.classList.add("is-wobble");
  }

  window.addEventListener("resize", onResize);

  return {
    show: function (next) {
      stopRun();
      dead = false;
      round = next;
      plan = [];
      hintUses = 0;
      misses = 0;
      shown = false;
      locked = false;
      visited = new Set();
      sleighAt = { r: next.start.r, c: next.start.c };
      paint();
    },
    hint: function () {
      if (!round || locked) return hintUses;
      stopRun();
      hintUses += 1;
      if (hintUses >= 2) {
        shown = true;
        plan = round.answer.slice();
      }
      sleighAt = { r: round.start.r, c: round.start.c };
      visited = new Set();
      paint();
      return hintUses;
    },
    reveal: function () {
      if (!round) return;
      stopRun();
      shown = true;
      if (hintUses < 2) hintUses = 2;
      plan = round.answer.slice();
      sleighAt = { r: round.start.r, c: round.start.c };
      visited = new Set();
      if (!locked) paint();
    },
    answer: function (value) {
      if (!round || locked || dead) return;
      hooks.poke();
      stopRun();
      if (value === "solve") {
        finishInstant(round.answer.slice());
        return;
      }
      if (Array.isArray(value)) finishInstant(value.slice());
    },
    wobble: wobble,
    destroy: function () {
      dead = true;
      stopRun();
      window.removeEventListener("resize", onResize);
      board.replaceChildren();
      gridEl = null;
      sleighEl = null;
    },
    getRound: function () { return round; },
  };
}
