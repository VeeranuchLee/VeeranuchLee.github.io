/* Light the tree. Turn a tile a quarter turn. Stars finish the round. */

import { el, svg } from "../dom.js?v=0f892a762-20261215103207";
import { treeBackdrop, star } from "../icons.js?v=0f892a762-20261215103207";
import { check, powerState, rotateMask, N, E, S, W } from "../gen/lights.js?v=0f892a762-20261215103207";
import { whoosh, chime } from "../sound.js?v=0f892a762-20261215103207";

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

const BULB_SPOTS = [
  ["50%", "18%"],
  ["32%", "42%"],
  ["68%", "40%"],
  ["50%", "62%"],
];

export function create(board, hooks) {
  let round = null;
  let current = [];
  let locked = false;
  let glow = -1;
  let hintCount = 0;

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
    treeSide.append(photo);
    const state = powerState(round, current);
    state.lit.forEach(function (on, index) {
      const spot = BULB_SPOTS[index % BULB_SPOTS.length];
      treeSide.append(el("span", {
        class: on ? "tree-bulb is-on" : "tree-bulb",
        style: "left:" + spot[0] + ";top:" + spot[1],
        "aria-hidden": "true",
      }));
    });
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
    hooks.solved(hintCount);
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
      paint();
      hooks.solved(hintCount);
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
      paint();
    },
    hint: function () {
      if (!round) return hintCount;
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
      paint();
      if (!locked && check(round, current)) {
        locked = true;
        hooks.solved(hintCount);
      }
    },
    answer: function (value) {
      if (locked || !round || !Array.isArray(value) || value.length !== current.length) return;
      hooks.poke();
      current = value.map(function (n) { return ((Number(n) % 4) + 4) % 4; });
      round.current = current.slice();
      current.forEach(function (turnValue, index) {
        round.cells[index].rotation = turnValue;
      });
      paint();
      if (check(round, current)) {
        locked = true;
        hooks.solved(hintCount);
      }
    },
    wobble: function () {},
    destroy: function () { board.replaceChildren(); },
    getRound: function () { return round; },
  };
}
