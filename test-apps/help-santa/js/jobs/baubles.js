/* Bauble rules. Tap the bauble that belongs on the empty hook. */

import { el, svg } from "../dom.js?v=685796452-20261218121043";
import { check, sameItem } from "../gen/baubles.js?v=685796452-20261218121043";

const COLOR = {
  red: "#a3262e",
  green: "#235c3f",
  gold: "#d9a84a",
  blue: "#3a6f9a",
  silver: "#c5ccd3",
};

function shapeNode(shape, fill) {
  if (shape === "star") {
    return svg("path", {
      d: "M32 12 L37 24 L50 24 L40 32 L44 46 L32 38 L20 46 L24 32 L14 24 L27 24 Z",
      fill: fill,
    });
  }
  if (shape === "bell") {
    return svg("path", {
      d: "M32 14 C23 14 18 24 18 32 V40 H46 V32 C46 24 41 14 32 14 Z M26 42 H38 L36 48 H28 Z",
      fill: fill,
    });
  }
  if (shape === "drop") {
    return svg("path", {
      d: "M32 12 C32 12 16 30 16 40 A16 16 0 0 0 48 40 C48 30 32 12 32 12 Z",
      fill: fill,
    });
  }
  return svg("circle", { cx: "32", cy: "36", r: "18", fill: fill });
}

function graphic(entry) {
  const numeric = typeof entry === "number" || (entry && entry.shape == null && entry.n != null);
  if (numeric) {
    const n = typeof entry === "number" ? entry : entry.n;
    const wrap = el("span", { class: "bauble num" });
    wrap.append(svg("svg", { viewBox: "0 0 64 64", class: "bauble-svg", "aria-hidden": "true" }, [
      svg("rect", { x: "29", y: "2", width: "6", height: "8", rx: "2", fill: "#c48a28" }),
      svg("circle", { cx: "32", cy: "34", r: "22", fill: "#d9a84a" }),
    ]));
    wrap.append(el("span", { class: "bauble-num", text: String(n) }));
    return wrap;
  }
  const fill = COLOR[entry.color] || "#d9a84a";
  return el("span", { class: "bauble" }, [
    svg("svg", { viewBox: "0 0 64 64", class: "bauble-svg", "aria-hidden": "true" }, [
      svg("rect", { x: "29", y: "2", width: "6", height: "8", rx: "2", fill: "#c48a28" }),
      shapeNode(entry.shape, fill),
    ]),
  ]);
}

function emptyHook(square) {
  if (square) {
    return svg("svg", { viewBox: "0 0 64 64", class: "bauble-svg", "aria-hidden": "true" }, [
      svg("rect", {
        x: "6", y: "6", width: "52", height: "52", rx: "12",
        fill: "rgba(255,250,241,0.4)",
        stroke: "#a3262e", "stroke-width": "3", "stroke-dasharray": "8 6",
      }),
    ]);
  }
  return svg("svg", { viewBox: "0 0 64 64", class: "bauble-svg", "aria-hidden": "true" }, [
    svg("rect", { x: "29", y: "2", width: "6", height: "8", rx: "2", fill: "none", stroke: "#a3262e", "stroke-width": "2", "stroke-dasharray": "2 2" }),
    svg("circle", {
      cx: "32", cy: "36", r: "20",
      fill: "rgba(255,250,241,0.35)",
      stroke: "#a3262e", "stroke-width": "3", "stroke-dasharray": "7 5",
    }),
  ]);
}

function branchArt() {
  const needles = [];
  const spots = [70, 150, 240, 330, 430, 520, 610, 700];
  spots.forEach(function (x, index) {
    const y = 46 + (index % 2 === 0 ? -6 : 8);
    needles.push(svg("ellipse", {
      cx: String(x), cy: String(y - 10), rx: "16", ry: "7",
      fill: "#3d8f5a", transform: "rotate(" + (index % 2 === 0 ? -24 : 18) + " " + x + " " + y + ")",
    }));
    needles.push(svg("ellipse", {
      cx: String(x + 10), cy: String(y - 4), rx: "14", ry: "6",
      fill: "#246b40", transform: "rotate(" + (index % 2 === 0 ? 20 : -16) + " " + (x + 10) + " " + y + ")",
    }));
  });
  return svg("svg", { viewBox: "0 0 800 78", class: "branch-line", "aria-hidden": "true" }, [
    svg("path", {
      d: "M8 58 C 140 18, 280 70, 420 40 S 640 16, 792 48",
      fill: "none", stroke: "#1a4a30", "stroke-width": "16", "stroke-linecap": "round",
    }),
    svg("path", {
      d: "M8 54 C 140 14, 280 66, 420 36 S 640 12, 792 44",
      fill: "none", stroke: "#2f7a4a", "stroke-width": "9", "stroke-linecap": "round",
    }),
  ].concat(needles));
}

function diffLabel(step) {
  if (step > 0) return "+" + step;
  return String(step);
}

export function create(board, hooks) {
  let round = null;
  let placed = [];
  /* Gap indexes in the order they were filled, so Back undoes the last one even when a
     child fills the second gap first (GLM review 2026-12-15: either gap is fine). */
  let order = [];

  function undoLast() {
    const k = order.pop();
    if (k != null) placed[k] = undefined;
  }
  let locked = false;
  let revealed = false;
  let hinted = false;
  let bad = null;

  function paintRow() {
    const items = round.items || [];
    const row = el("div", { class: "pattern" });
    let gapOrdinal = 0;
    items.forEach(function (entry, index) {
      if (hinted && round.hint && round.hint.type === "diffs" && index > 0) {
        const step = round.diffs && round.diffs[index - 1];
        if (step != null) row.append(el("span", { class: "diff-label", text: diffLabel(step) }));
      }
      const hook = el("span", { class: "hook" }, [el("span", { class: "string", "aria-hidden": "true" })]);
      if (hinted && round.hint && round.hint.type === "bracket" && index >= round.hint.from && index <= round.hint.to) {
        hook.classList.add("is-bracket");
      }
      if (entry != null) {
        hook.append(graphic(entry));
      } else {
        const filled = revealed ? round.answer[gapOrdinal] : placed[gapOrdinal];
        const ordinal = gapOrdinal;
        gapOrdinal += 1;
        if (filled == null) hook.append(emptyHook());
        else if (!revealed && ordinal === order[order.length - 1]) {
          const undo = el("button", { type: "button", class: "hook-btn", "aria-label": "Take the last bauble back" });
          undo.append(graphic(filled));
          undo.addEventListener("click", function () {
            if (locked || revealed) return;
            hooks.poke();
            undoLast();
            paint();
          });
          hook.append(undo);
        } else hook.append(graphic(filled));
      }
      row.append(hook);
    });
    return row;
  }

  function paintGrid() {
    const grid = el("div", { class: "bauble-grid" });
    const gap = round.gap || { r: 0, c: 0 };
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cell = el("span", { class: "hook grid-cell" });
        const entry = round.grid[r][c];
        if (hinted && round.hint && round.hint.type === "grid" && (r === gap.r || c === gap.c)) {
          cell.classList.add("is-glow");
        }
        if (entry == null) {
          const filled = revealed ? round.answer[0] : placed[0];
          cell.append(filled == null ? emptyHook(true) : graphic(filled));
        } else cell.append(graphic(entry));
        grid.append(cell);
      }
    }
    return grid;
  }

  function paint() {
    if (!round) return;
    board.replaceChildren();
    const stage = el("div", { class: "branch-wrap" });
    if (round.kind !== "grid") stage.append(branchArt());
    stage.append(round.kind === "grid" ? paintGrid() : paintRow());
    if (revealed) {
      stage.addEventListener("click", function () {
        if (locked) return;
        locked = true;
        hooks.placed();
      });
    }
    const play = el("div", { class: "bauble-play" });
    play.append(stage);

    const choices = el("div", { class: "choices" });
    (round.choices || []).forEach(function (choice) {
      const button = el("button", { type: "button", class: "choice tap", "aria-label": "Choose this bauble" });
      button.append(graphic(choice));
      if (bad != null && sameItem(choice, bad)) button.setAttribute("data-shake", "yes");
      button.addEventListener("click", function () { choose(choice); });
      if (revealed || locked) button.disabled = true;
      choices.append(button);
    });
    play.append(choices);
    if (order.length && !revealed && !locked) {
      const back = el("button", { type: "button", class: "tap", text: "Back" });
      back.addEventListener("click", function () {
        hooks.poke();
        undoLast();
        paint();
      });
      play.append(back);
    }
    if (revealed && !locked) {
      const place = el("button", { type: "button", class: "tap primary", text: "Place it" });
      place.addEventListener("click", function () {
        if (locked) return;
        locked = true;
        hooks.placed();
      });
      play.append(place);
    }
    board.append(play);
  }

  function choose(choice) {
    if (locked || revealed || !round) return;
    hooks.poke();
    let slot = -1;
    for (let k = 0; k < round.answer.length; k++) {
      if (placed[k] == null && sameItem(choice, round.answer[k])) { slot = k; break; }
    }
    if (slot >= 0) {
      bad = null;
      placed[slot] = choice;
      order.push(slot);
      if (order.length === round.answer.length) {
        locked = true;
        paint();
        hooks.success();
        return;
      }
      paint();
      return;
    }
    bad = choice;
    hooks.miss();
  }

  return {
    show: function (next) {
      round = next;
      placed = [];
      order = [];
      locked = false;
      revealed = false;
      hinted = false;
      bad = null;
      paint();
    },
    hint: function () {
      hinted = true;
      paint();
    },
    reveal: function () {
      revealed = true;
      placed = round.answer.slice();
      order = round.answer.map(function (_, i) { return i; });
      paint();
    },
    answer: function (value) {
      if (locked || !round) return;
      hooks.poke();
      if (!check(round, value)) {
        if (!revealed) hooks.miss();
        return;
      }
      placed = round.answer.slice();
      order = round.answer.map(function (_, i) { return i; });
      locked = true;
      paint();
      if (revealed) hooks.placed();
      else hooks.success();
    },
    wobble: function () {
      const node = board.querySelector("[data-shake]") || board.querySelector(".choices");
      if (!node) return;
      node.classList.remove("is-wobble");
      void node.offsetWidth;
      node.classList.add("is-wobble");
    },
    destroy: function () { board.replaceChildren(); },
    getRound: function () { return round; },
  };
}
