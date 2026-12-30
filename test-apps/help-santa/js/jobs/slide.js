/* Slide the picture. Tap a tile beside the gap.
   Finishes itself: hooks.solved(hintCount). hint() returns how many hints have been used. */

import { el, svg } from "../dom.js?v=6f5f9861b-20261230231158";
import { check, nextMove, GAP } from "../gen/slide.js?v=6f5f9861b-20261230231158";

/* The village map, not the snowy night: that had four near-identical pieces of sky, so the
   harder levels (no numbers) were guesswork. Every piece of the map has its own building. */
const PICTURE = "assets/art/village-map.webp";

function bgFor(tile, cols, rows, crop) {
  const col = tile % cols;
  const row = Math.floor(tile / cols);
  if (crop === "square") {
    const x = ((0.75 + col) / 3.5) * 100;
    const y = (row / (rows - 1)) * 100;
    return { size: "450% 300%", pos: x.toFixed(3) + "% " + y.toFixed(3) + "%" };
  }
  const x = (col / (cols - 1)) * 100;
  const y = (row / (rows - 1)) * 100;
  return { size: (cols * 100) + "% " + (rows * 100) + "%", pos: x + "% " + y + "%" };
}

function sparkNode() {
  return svg("svg", { viewBox: "0 0 64 64", class: "slide-spark", "aria-hidden": "true" }, [
    svg("path", { d: "M32 6 L37 26 L58 32 L37 38 L32 58 L27 38 L6 32 L27 26 Z", fill: "#d9a84a" }),
    svg("path", { d: "M12 12 L14 18 L20 20 L14 22 L12 28 L10 22 L4 20 L10 18 Z", fill: "#fffaf1" }),
  ]);
}

export function create(board, hooks) {
  let round = null;
  let order = [];
  let locked = false;
  let revealed = false;
  let finished = false;
  let hintCount = 0;
  let glow = GAP;
  let placeMode = "";
  let frame = null;
  let host = null;
  let filler = null;
  let placeBtn = null;
  const nodes = new Map();

  function paintTile(node, tile) {
    const bg = bgFor(tile, round.cols, round.rows, round.crop);
    node.style.backgroundImage = "url(\"" + PICTURE + "\")";
    node.style.backgroundRepeat = "no-repeat";
    node.style.backgroundSize = bg.size;
    node.style.backgroundPosition = bg.pos;
  }

  function placeAt(node, index) {
    const col = index % round.cols;
    const row = Math.floor(index / round.cols);
    node.style.left = (col * 100 / round.cols) + "%";
    node.style.top = (row * 100 / round.rows) + "%";
  }

  function layout() {
    nodes.forEach(function (node, tile) {
      const index = order.indexOf(tile);
      if (index >= 0) placeAt(node, index);
      const on = tile === glow && glow !== GAP && !revealed && !finished;
      node.classList.toggle("is-glow", on);
    });
    if (filler) placeAt(filler, round.cols * round.rows - 1);
  }

  function ensureFiller() {
    if (filler || !frame || !round) return;
    const count = round.cols * round.rows;
    const node = el("div", { class: "slide-tile is-fill", "aria-hidden": "true" });
    paintTile(node, count - 1);
    node.append(sparkNode());
    frame.append(node);
    filler = node;
    placeAt(filler, count - 1);
  }

  function ensurePlace(mode) {
    placeMode = mode;
    if (placeBtn || !host) return;
    placeBtn = el("button", { type: "button", class: "tap primary", text: "Place it" });
    placeBtn.addEventListener("click", function () {
      if (finished) return;
      finished = true;
      locked = true;
      if (placeMode === "placed") hooks.placed();
      else hooks.solved(Math.max(2, hintCount));
    });
    host.append(placeBtn);
  }

  function complete(count) {
    if (finished) return;
    finished = true;
    locked = true;
    ensureFiller();
    hooks.solved(count);
  }

  function showSolved(mode) {
    revealed = true;
    locked = true;
    glow = GAP;
    order = round.answer.slice();
    layout();
    ensureFiller();
    ensurePlace(mode);
  }

  function adjacent(a, b) {
    const cols = round.cols;
    const ar = Math.floor(a / cols);
    const ac = a % cols;
    const br = Math.floor(b / cols);
    const bc = b % cols;
    return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
  }

  function tap(tile) {
    if (locked || revealed || finished || !round) return;
    hooks.poke();
    const from = order.indexOf(tile);
    const gap = order.indexOf(GAP);
    if (from < 0 || gap < 0 || !adjacent(from, gap)) return;
    order[gap] = tile;
    order[from] = GAP;
    glow = GAP;
    layout();
    if (check(round, order)) {
      locked = true;
      ensureFiller();
      complete(hintCount);
    }
  }

  function build() {
    board.replaceChildren();
    nodes.clear();
    filler = null;
    placeBtn = null;
    frame = null;
    host = null;
    const play = el("div", { class: "slide-play" });
    const line = (round.speech && round.speech[0]) || "Slide the tiles to mend the picture.";
    play.append(el("p", { class: "slide-ask", text: line }));
    (round.speech || []).forEach(function (sentence, index) {
      if (index === 0) return;
      play.append(el("p", { class: "slide-ask", text: sentence }));
    });
    const row = el("div", { class: "slide-row" });
    frame = el("div", {
      class: "slide-frame",
      style: "--cols:" + round.cols + ";--rows:" + round.rows,
    });
    const count = round.cols * round.rows;
    for (let tile = 0; tile < count - 1; tile++) {
      const button = el("button", {
        type: "button",
        class: "slide-tile",
        "data-tile": String(tile),
        "aria-label": round.numbers ? "Slide tile " + (tile + 1) : "Slide tile",
      });
      paintTile(button, tile);
      if (round.numbers) button.append(el("span", { class: "slide-num", text: String(tile + 1) }));
      button.addEventListener("click", function () { tap(tile); });
      frame.append(button);
      nodes.set(tile, button);
    }
    const thumb = el("img", {
      src: PICTURE,
      alt: "",
      class: "slide-thumb",
      draggable: "false",
    });
    thumb.addEventListener("error", function () {
      if (!thumb.parentNode) return;
      thumb.replaceWith(el("span", { class: "slide-thumb slide-fallback", "aria-hidden": "true" }));
    });
    row.append(frame, thumb);
    play.append(row);
    host = play;
    board.append(play);
    layout();
  }

  return {
    show: function (next) {
      round = next;
      order = next.tiles.slice();
      locked = false;
      revealed = false;
      finished = false;
      hintCount = 0;
      glow = GAP;
      placeMode = "";
      build();
    },
    hint: function () {
      if (!round || finished) return hintCount;
      hintCount += 1;
      if (hintCount >= 3) {
        showSolved("solved");
        return hintCount;
      }
      glow = nextMove(order, round.cols, round.rows);
      layout();
      return hintCount;
    },
    reveal: function () {
      if (!round) return;
      if (hintCount < 2) hintCount = 2;
      showSolved("placed");
    },
    answer: function (value) {
      if (finished || !round) return;
      hooks.poke();
      const solved = value === "solve" || check(round, value);
      if (!solved) {
        if (Array.isArray(value) && value.length === order.length) {
          order = value.slice();
          layout();
        }
        return;
      }
      order = round.answer.slice();
      layout();
      ensureFiller();
      if (revealed && placeMode === "placed") {
        finished = true;
        locked = true;
        hooks.placed();
        return;
      }
      complete(hintCount);
    },
    wobble: function () {
      const node = board.querySelector(".slide-frame");
      if (!node) return;
      node.classList.remove("is-wobble");
      void node.offsetWidth;
      node.classList.add("is-wobble");
    },
    destroy: function () {
      board.replaceChildren();
      nodes.clear();
      frame = null;
      host = null;
      filler = null;
      placeBtn = null;
    },
  };
}
