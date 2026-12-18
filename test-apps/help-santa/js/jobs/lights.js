/* Light the tree. Turn a tile a quarter turn. Stars finish the round. */

import { el, svg } from "../dom.js?v=7ffc1150b-20261218175958";
import { treeBackdrop, star } from "../icons.js?v=7ffc1150b-20261218175958";
import { check, powerState, rotateMask, N, E, S, W } from "../gen/lights.js?v=7ffc1150b-20261218175958";
import { whoosh, chime } from "../sound.js?v=7ffc1150b-20261218175958";

const ARMS = [
  [N, 50, 6],
  [E, 94, 50],
  [S, 50, 94],
  [W, 6, 50],
];

function wireDrawing(mask, powered) {
  const stroke = powered ? "#e2b043" : "#8ea497";
  const kids = [];
  for (const arm of ARMS) {
    if ((mask & arm[0]) === 0) continue;
    if (powered) {
      kids.push(svg("line", {
        x1: "50", y1: "50", x2: String(arm[1]), y2: String(arm[2]),
        stroke: "#f0c14a", "stroke-width": "16", "stroke-linecap": "round", opacity: "0.45",
      }));
    }
    kids.push(svg("line", {
      x1: "50",
      y1: "50",
      x2: String(arm[1]),
      y2: String(arm[2]),
      stroke: stroke,
      "stroke-width": "9",
      "stroke-linecap": "round",
    }));
  }
  const bits = [N, E, S, W].filter(function (bit) { return mask & bit; }).length;
  if (bits === 4) kids.push(svg("circle", { cx: "50", cy: "50", r: "7", fill: powered ? "#f0c14a" : "#8ea497" }));
  if (!kids.length) kids.push(svg("circle", { cx: "50", cy: "50", r: "5", fill: "#e4d3bc" }));
  return kids;
}

function sideName(bit) {
  if (bit === N) return "n";
  if (bit === E) return "e";
  if (bit === S) return "s";
  return "w";
}

function edgeStyle(bit, r, c, size) {
  const x = ((c + 0.5) / size) * 100;
  const y = ((r + 0.5) / size) * 100;
  if (bit === S) return "left:" + x + "%;top:100%";
  if (bit === N) return "left:" + x + "%;top:0";
  if (bit === E) return "left:100%;top:" + y + "%";
  return "left:0;top:" + y + "%";
}

function plugGraphic() {
  return svg("svg", { viewBox: "0 0 40 58", class: "plug-svg", "aria-hidden": "true" }, [
    svg("path", {
      d: "M20 2 V16",
      fill: "none", stroke: "#3a2a22", "stroke-width": "4", "stroke-linecap": "round",
    }),
    svg("rect", { x: "7", y: "14", width: "26", height: "26", rx: "6", fill: "#c43138" }),
    svg("rect", { x: "11", y: "18", width: "18", height: "6", rx: "2", fill: "#f0c2be" }),
    svg("rect", { x: "12", y: "40", width: "4.5", height: "14", rx: "1", fill: "#d9d3cb" }),
    svg("rect", { x: "23.5", y: "40", width: "4.5", height: "14", rx: "1", fill: "#d9d3cb" }),
  ]);
}

/* The light string on the tree (owner, 2026-12-18: "turn the wire -> need better light
   effect as the level progress"). Every bulb is on the tree from the start, dim; as more
   wire carries power they light from the bottom up, each one blooming on, and the tree's
   glow grows with them. Finishing lights them all, runs a chase, lights the top star and
   throws a sparkle burst before the round closes. Higher levels hang more bulbs in more
   colours. Points are in percent of the tree picture (tree-bare.webp, 473x900). */
const GARLAND = [
  /* y, half-width of the tree at that height; bottom row first */
  [68, 36], [57, 31], [46, 26], [35, 20], [24, 14],
];
const PALETTES = [
  ["#ffd76a"],
  ["#ffd76a"],
  ["#ffd76a", "#ff8a6b"],
  ["#ffd76a", "#ff8a6b", "#ffefb0"],
  ["#ffd76a", "#ff6b6b", "#86dd94", "#8cc4ff"],
  ["#ffd76a", "#ff6b6b", "#86dd94", "#8cc4ff", "#f7a6ff"],
];

function garlandPath() {
  const pts = [];
  GARLAND.forEach(function (row, k) {
    const y = row[0];
    const hw = row[1] * 0.86;
    const leftToRight = k % 2 === 0;
    for (let t = 0; t <= 1.0001; t += 0.125) {
      const u = leftToRight ? t : 1 - t;
      const x = 50 - hw + 2 * hw * u;
      /* Drapes: slants a little and sags in the middle. */
      pts.push([x, y + (leftToRight ? 3 - 6 * t : -3 + 6 * t) * 0.5 + 2.2 * Math.sin(Math.PI * t)]);
    }
  });
  return pts;
}

const PATH = garlandPath();

function sampleBulbs(n) {
  const lengths = [0];
  for (let i = 1; i < PATH.length; i++) {
    const dx = PATH[i][0] - PATH[i - 1][0];
    const dy = (PATH[i][1] - PATH[i - 1][1]) * 1.9; /* the picture is tall */
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
  }
  const total = lengths[lengths.length - 1];
  const out = [];
  for (let b = 0; b < n; b++) {
    const want = (total * (b + 0.5)) / n;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < want) i++;
    const t = (want - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    out.push([
      PATH[i - 1][0] + (PATH[i][0] - PATH[i - 1][0]) * t,
      PATH[i - 1][1] + (PATH[i][1] - PATH[i - 1][1]) * t,
    ]);
  }
  return out;
}

function stillMotion() {
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function create(board, hooks) {
  let round = null;
  let current = [];
  let locked = false;
  let glow = -1;
  let hintCount = 0;
  let shownLit = 0;
  let finishTimer = 0;

  function bulbCount() { return 10 + 2 * (round.level || 1); }

  function litCount(state, done) {
    const n = bulbCount();
    if (done) return n;
    let need = 0;
    let have = 0;
    round.cells.forEach(function (cell, i) {
      if (cell.decoy) return;
      need += 1;
      if (state.powered[i]) have += 1;
    });
    /* Never all of them until the stars are lit: the full string is the finish. */
    return Math.min(n - 1, Math.round((n * have) / Math.max(1, need)));
  }

  function treeLights(state) {
    const n = bulbCount();
    const lit = litCount(state, locked);
    const palette = PALETTES[Math.max(0, Math.min(5, (round.level || 1) - 1))];
    const layer = el("span", { class: "tree-string" + (locked ? " is-done" : ""), "aria-hidden": "true" });
    layer.style.setProperty("--glow", String(lit / n));
    const wire = svg("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", class: "tree-wire" }, [
      svg("polyline", {
        points: PATH.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "),
        fill: "none", stroke: "#3c4a3a", "stroke-width": "1.4", "vector-effect": "non-scaling-stroke", opacity: "0.55",
      }),
    ]);
    layer.append(wire);
    sampleBulbs(n).forEach(function (pt, i) {
      const on = i < lit;
      const fresh = on && i >= shownLit;
      const bulb = el("span", {
        class: "tree-bulb2" + (on ? " is-on" : "") + (fresh ? " is-new" : ""),
        style: "left:" + pt[0].toFixed(2) + "%;top:" + pt[1].toFixed(2) + "%;--c:" + palette[i % palette.length] +
          ";--i:" + i + ";--fresh:" + Math.max(0, i - shownLit),
      });
      layer.append(bulb);
    });
    layer.append(el("span", { class: "tree-topstar" + (locked ? " is-on" : "") }, [star()]));
    if (locked) {
      const burst = el("span", { class: "tree-burst" });
      for (let k = 0; k < 14; k++) burst.append(el("span", { class: "burst-bit", style: "--a:" + (k * 360 / 14) + "deg;--d:" + (k % 3) }));
      layer.append(burst);
    }
    shownLit = lit;
    return layer;
  }

  /* Let the finish play before the round closes. */
  function solvedSoon() {
    clearTimeout(finishTimer);
    finishTimer = setTimeout(function () { hooks.solved(hintCount); }, stillMotion() ? 500 : 1900);
  }

  function shown(index) {
    return rotateMask(round.cells[index].solution, current[index]);
  }

  function turnedTile() {
    for (let i = 0; i < round.cells.length; i++) {
      if (round.cells[i].decoy) continue;
      if (shown(i) !== round.cells[i].solution) return i;
    }
    return -1;
  }

  function paint() {
    board.replaceChildren();
    const wrap = el("div", { class: "lights-wrap" });
    const treeSide = el("div", { class: "tree-side" });
    const photo = el("img", { src: "assets/art/tree-bare.webp", alt: "", class: "tree-photo" });
    photo.addEventListener("error", function () {
      photo.replaceWith(treeBackdrop());
    });
    const frame = el("span", { class: "tree-frame" });
    frame.append(photo);
    const state = powerState(round, current);
    frame.append(treeLights(state));
    treeSide.append(frame);
    wrap.append(treeSide);
    const host = el("div", { class: "grid-host" });
    const box = el("div", { class: "grid-box" });
    const grid = el("div", {
      class: "wire-grid",
      style: "--n:" + round.size,
    });
    for (let i = 0; i < round.cells.length; i++) {
      const button = el("button", {
        type: "button",
        class: "wire-btn" + (glow === i ? " is-glow" : "") + (state.powered[i] ? " is-powered" : ""),
        "aria-label": "Turn wire",
      });
      const drawing = svg("svg", {
        viewBox: "0 0 100 100",
        class: "wires",
        style: "transform:rotate(" + (current[i] * 90) + "deg)",
      }, wireDrawing(round.cells[i].solution, !!state.powered[i]));
      button.append(drawing);
      button.addEventListener("click", function () { turn(i); });
      grid.append(button);
    }
    box.append(grid);
    box.append(el("span", {
      class: "edge-plug",
      "data-side": sideName(round.plug.bit),
      style: edgeStyle(round.plug.bit, round.plug.r, round.plug.c, round.size),
      "aria-hidden": "true",
    }, [plugGraphic()]));
    round.stars.forEach(function (item, starIndex) {
      box.append(el("span", {
        class: state.lit[starIndex] ? "edge-star is-star-lit" : "edge-star",
        "data-side": sideName(item.bit),
        style: edgeStyle(item.bit, item.r, item.c, round.size),
        "aria-hidden": "true",
      }, [star()]));
    });
    host.append(box);
    wrap.append(host);
    board.append(wrap);
  }

  function finishIfLit() {
    if (!check(round, current)) return;
    locked = true;
    paint();
    solvedSoon();
  }

  function turn(index) {
    if (locked || !round) return;
    hooks.poke();
    const before = powerState(round, current).lit.filter(Boolean).length;
    current[index] = (current[index] + 1) % 4;
    round.current[index] = current[index];
    round.cells[index].rotation = current[index];
    whoosh();
    const after = powerState(round, current).lit.filter(Boolean).length;
    if (after > before) chime();
    if (check(round, current)) {
      locked = true;
      chime();
      paint();
      solvedSoon();
      return;
    }
    paint();
  }

  return {
    show: function (next) {
      round = next;
      current = next.current.slice();
      locked = false;
      glow = -1;
      hintCount = 0;
      shownLit = 0;
      clearTimeout(finishTimer);
      paint();
    },
    hint: function () {
      if (!round || locked) return hintCount;
      hintCount += 1;
      if (hintCount === 1) {
        glow = turnedTile();
        paint();
        return hintCount;
      }
      const index = turnedTile();
      glow = index;
      if (index >= 0) {
        current[index] = 0;
        round.current[index] = 0;
        round.cells[index].rotation = 0;
        whoosh();
      }
      finishIfLit();
      if (!locked) paint();
      return hintCount;
    },
    reveal: function () {
      if (!round) return;
      current = round.solution.slice();
      round.current = current.slice();
      current.forEach(function (turnValue, index) {
        round.cells[index].rotation = turnValue;
      });
      if (!locked && check(round, current)) locked = true;
      paint();
      if (locked) solvedSoon();
    },
    answer: function (value) {
      if (locked || !round || !Array.isArray(value) || value.length !== current.length) return;
      hooks.poke();
      current = value.map(function (n) { return ((Number(n) % 4) + 4) % 4; });
      round.current = current.slice();
      current.forEach(function (turnValue, index) {
        round.cells[index].rotation = turnValue;
      });
      if (check(round, current)) locked = true;
      paint();
      if (locked) solvedSoon();
    },
    wobble: function () {},
    destroy: function () { clearTimeout(finishTimer); board.replaceChildren(); },
    getRound: function () { return round; },
  };
}
