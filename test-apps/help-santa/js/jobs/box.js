/* Fit the box. Drag pieces onto the gift box. From level 3, tap a piece to turn it.
   Finishes with hooks.solved(hint presses, capped at 2).
   A piece that does not fit slides back to the tray. That is not a miss.
   Hint 2 slides every piece into the cut. The child taps Place it, which calls hooks.solved(2). */

import { el } from "../dom.js?v=685796452-20261218121043";
import { check, rotateCells } from "../gen/box.js?v=685796452-20261218121043";
import { bonk, chime, pop } from "../sound.js?v=685796452-20261218121043";

function bounds(cells) {
  let rows = 1;
  let cols = 1;
  cells.forEach(function (cell) {
    if (cell.r + 1 > rows) rows = cell.r + 1;
    if (cell.c + 1 > cols) cols = cell.c + 1;
  });
  return { h: rows, w: cols };
}

export function create(board, hooks) {
  let round = null;
  let live = [];
  let hintUses = 0;
  let hinted = false;
  let shown = false;
  let done = false;
  let bumpId = -1;
  let drag = null;
  let dead = false;

  function pieceById(id) {
    for (let i = 0; i < round.pieces.length; i++) {
      if (round.pieces[i].id === id) return round.pieces[i];
    }
    return null;
  }

  function cellsFor(id, rot, ar, ac) {
    const src = pieceById(id);
    if (!src) return [];
    return rotateCells(src.cells, rot).map(function (cell) {
      return { r: cell.r + ar, c: cell.c + ac };
    });
  }

  function fits(id, rot, ar, ac) {
    const region = new Set();
    round.region.forEach(function (cell) { region.add(cell.r + "," + cell.c); });
    const taken = new Set();
    live.forEach(function (item) {
      if (!item.onBoard || item.id === id) return;
      cellsFor(item.id, item.rotation, item.r, item.c).forEach(function (cell) {
        taken.add(cell.r + "," + cell.c);
      });
    });
    const cells = cellsFor(id, rot, ar, ac);
    for (let i = 0; i < cells.length; i++) {
      const idk = cells[i].r + "," + cells[i].c;
      if (!region.has(idk) || taken.has(idk)) return false;
    }
    return cells.length > 0;
  }

  function allOn() {
    for (let i = 0; i < live.length; i++) {
      if (!live[i].onBoard) return false;
    }
    return live.length > 0;
  }

  function placements() {
    return live.map(function (item) {
      return { id: item.id, rot: item.rotation, r: item.r, c: item.c };
    });
  }

  function applySolution() {
    live.forEach(function (item) {
      const src = pieceById(item.id);
      item.rotation = 0;
      item.r = src.r;
      item.c = src.c;
      item.onBoard = true;
    });
  }

  function glowId() {
    if (!hinted || shown || done) return -1;
    const tray = live.filter(function (item) { return !item.onBoard; });
    if (!tray.length) return -1;
    for (let i = 0; i < tray.length; i++) {
      if (tray[i].id === round.hintId) return tray[i].id;
    }
    return tray[0].id;
  }

  function solutionKeys(id) {
    const src = pieceById(id);
    const keys = new Set();
    if (!src) return keys;
    src.cells.forEach(function (cell) {
      keys.add((cell.r + src.r) + "," + (cell.c + src.c));
    });
    return keys;
  }

  function layoutPieces() {
    const grid = board.querySelector(".box-grid");
    if (!grid || !round) return;
    const width = grid.getBoundingClientRect().width;
    if (!(width > 0)) return;
    const cell = width / round.cols;
    const nodes = board.querySelectorAll(".box-on");
    nodes.forEach(function (node) {
      const r = Number(node.getAttribute("data-r"));
      const c = Number(node.getAttribute("data-c"));
      node.style.left = (c * cell) + "px";
      node.style.top = (r * cell) + "px";
    });
  }

  function onResize() {
    if (!dead) layoutPieces();
  }

  function pieceNode(id, onBoard) {
    const src = pieceById(id);
    const item = live[id];
    const shape = rotateCells(src.cells, item.rotation);
    const box = bounds(shape);
    const classes = ["box-piece"];
    if (onBoard) classes.push("box-on");
    if (onBoard && shown && !done) classes.push("is-slide");
    if (id === glowId()) classes.push("is-glow");
    if (id === bumpId) classes.push("is-wobble");
    const node = el("div", {
      class: classes.join(" "),
      "data-id": String(id),
      "data-r": String(item.r),
      "data-c": String(item.c),
      style: "--pw:" + box.w + ";--ph:" + box.h + ";--colour:" + src.color + ";touch-action:pinch-zoom",
      role: "button",
      tabindex: "0",
      "aria-label": "Gift piece",
    });
    shape.forEach(function (cell) {
      node.append(el("span", {
        class: "box-bit",
        style: "grid-row:" + (cell.r + 1) + ";grid-column:" + (cell.c + 1),
      }));
    });
    if (!shown && !done) {
      node.addEventListener("pointerdown", onDown);
      node.addEventListener("keydown", onKey);
    }
    return node;
  }

  function listenPointers() {
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  }

  function dropPointers() {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
  }

  function onDown(event) {
    if (done || shown || drag || dead) return;
    if (event.button != null && event.button !== 0) return;
    const node = event.currentTarget;
    const id = Number(node.getAttribute("data-id"));
    const rect = node.getBoundingClientRect();
    /* Tray pieces are drawn smaller than the box's squares; a dragged piece grows to the
       box's size, keeping the same spot under the finger, so the drop lines up. */
    const grid = board.querySelector(".box-grid");
    const boardCell = grid && round ? grid.getBoundingClientRect().width / round.cols : 0;
    const pw = Number(node.style.getPropertyValue("--pw")) || 1;
    const grow = boardCell > 0 && rect.width > 0 ? boardCell / (rect.width / pw) : 1;
    drag = {
      id: id,
      pid: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ox: (event.clientX - rect.left) * grow,
      oy: (event.clientY - rect.top) * grow,
      w: rect.width * grow,
      h: rect.height * grow,
      moved: false,
      node: node,
      left: rect.left,
      top: rect.top,
    };
    hooks.poke();
    listenPointers();
    try { node.setPointerCapture(event.pointerId); } catch (err) { /* pointer already gone */ }
  }

  function onMove(event) {
    if (!drag || event.pointerId !== drag.pid) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && dx * dx + dy * dy < 100) return;
    drag.moved = true;
    drag.left = event.clientX - drag.ox;
    drag.top = event.clientY - drag.oy;
    if (drag.originX == null) {
      /* The board has container-type: size, so it, not the viewport, is the containing
         block for position: fixed (GLM review 18 Dec). Measure where (0, 0) lands once. */
      drag.node.style.position = "fixed";
      drag.node.style.left = "0px";
      drag.node.style.top = "0px";
      const at = drag.node.getBoundingClientRect();
      drag.originX = at.left;
      drag.originY = at.top;
    }
    drag.node.style.position = "fixed";
    drag.node.style.left = (drag.left - drag.originX) + "px";
    drag.node.style.top = (drag.top - drag.originY) + "px";
    drag.node.style.width = drag.w + "px";
    drag.node.style.height = drag.h + "px";
    drag.node.style.margin = "0";
    drag.node.style.zIndex = "30";
  }

  function snap(id, left, top) {
    const grid = board.querySelector(".box-grid");
    if (!grid) return null;
    const rect = grid.getBoundingClientRect();
    const cell = rect.width / round.cols;
    if (!(cell > 0)) return null;
    const item = live[id];
    const anchorC = Math.round((left - rect.left) / cell);
    const anchorR = Math.round((top - rect.top) / cell);
    if (!fits(id, item.rotation, anchorR, anchorC)) return null;
    return { r: anchorR, c: anchorC };
  }

  function finishSolved() {
    done = true;
    const count = shown ? 2 : Math.min(2, hintUses);
    paint();
    chime();
    hooks.solved(count);
  }

  function onUp(event) {
    if (!drag || event.pointerId !== drag.pid) return;
    const info = drag;
    drag = null;
    dropPointers();
    try { info.node.releasePointerCapture(info.pid); } catch (err) { /* already released */ }
    if (!info.moved) {
      onTap(info.id, false);
      return;
    }
    const place = snap(info.id, info.left, info.top);
    const item = live[info.id];
    if (!place) {
      item.onBoard = false;
      bumpId = info.id;
      bonk();
      paint();
      return;
    }
    item.onBoard = true;
    item.r = place.r;
    item.c = place.c;
    bumpId = -1;
    pop();
    if (!shown && allOn() && check(round, placements())) {
      finishSolved();
      return;
    }
    paint();
  }

  function onCancel(event) {
    if (!drag || event.pointerId !== drag.pid) return;
    const id = drag.id;
    const moved = drag.moved;
    drag = null;
    dropPointers();
    if (moved) {
      live[id].onBoard = false;
      bumpId = id;
      paint();
    }
  }

  function onKey(event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onTap(Number(event.currentTarget.getAttribute("data-id")), true);
  }

  function onTap(id, fromKey) {
    if (done || shown) return;
    if (fromKey) hooks.poke();
    const item = live[id];
    if (!item) return;
    if (!round.canTurn) {
      if (!item.onBoard) return;
      item.onBoard = false;
      pop();
      paint();
      return;
    }
    item.rotation = (item.rotation + 1) % 4;
    item.onBoard = false;
    pop();
    paint();
  }

  function paint() {
    if (!round) return;
    const root = el("div", {
      class: "box-job" + (shown && !done ? " is-shown" : ""),
      style: "--cols:" + round.cols + ";--rows:" + round.rows,
    });
    round.speech.forEach(function (line) {
      root.append(el("p", { class: "box-speech", text: line }));
    });
    const marks = glowId() >= 0 ? solutionKeys(glowId()) : new Set();
    const region = new Set();
    round.region.forEach(function (cell) { region.add(cell.r + "," + cell.c); });
    const grid = el("div", { class: "box-grid" });
    for (let r = 0; r < round.rows; r++) {
      for (let c = 0; c < round.cols; c++) {
        const id = r + "," + c;
        const inside = region.has(id);
        const slot = el("div", {
          class: "box-slot" + (inside ? "" : " is-out") + (marks.has(id) ? " is-mark" : ""),
        });
        grid.append(slot);
      }
    }
    const layer = el("div", { class: "box-layer" });
    const tray = el("div", { class: "box-tray" });
    const order = round.tray && round.tray.length ? round.tray : live.map(function (item) { return item.id; });
    order.forEach(function (id) {
      const item = live[id];
      if (!item) return;
      const node = pieceNode(id, item.onBoard);
      if (item.onBoard) layer.append(node);
      else tray.append(node);
    });
    live.forEach(function (item) {
      if (item.onBoard && order.indexOf(item.id) < 0) layer.append(pieceNode(item.id, true));
    });
    const boardSide = el("div", { class: "box-board", style: "touch-action:pinch-zoom" });
    boardSide.append(grid);
    boardSide.append(layer);
    tray.style.touchAction = "pinch-zoom";
    const play = el("div", { class: "box-play" });
    play.append(boardSide);
    play.append(tray);
    root.append(play);
    if (shown && !done) {
      const place = el("button", { type: "button", class: "tap primary box-place", text: "Place it" });
      place.addEventListener("click", function () {
        if (done) return;
        hooks.poke();
        done = true;
        hooks.solved(2);
      });
      root.append(place);
    }
    board.replaceChildren(root);
    layoutPieces();
  }

  function wobble() {
    const node = board.querySelector(".box-board") || board.querySelector(".box-tray");
    if (!node) return;
    node.classList.remove("is-wobble");
    void node.offsetWidth;
    node.classList.add("is-wobble");
  }

  window.addEventListener("resize", onResize);

  return {
    show: function (next) {
      dropPointers();
      drag = null;
      dead = false;
      round = next;
      hintUses = 0;
      hinted = false;
      shown = false;
      done = false;
      bumpId = -1;
      live = next.pieces.map(function (piece) {
        return {
          id: piece.id,
          rotation: ((piece.rotation % 4) + 4) % 4,
          onBoard: false,
          r: 0,
          c: 0,
        };
      });
      paint();
    },
    hint: function () {
      if (!round || done) return hintUses;
      dropPointers();
      drag = null;
      hintUses += 1;
      if (hintUses >= 2) {
        shown = true;
        hinted = false;
        applySolution();
        paint();
        return hintUses;
      }
      hinted = true;
      paint();
      return hintUses;
    },
    reveal: function () {
      if (!round || done) return;
      dropPointers();
      drag = null;
      shown = true;
      hinted = false;
      if (hintUses < 2) hintUses = 2;
      applySolution();
      paint();
    },
    answer: function (value) {
      if (!round || done || dead) return;
      hooks.poke();
      dropPointers();
      drag = null;
      if (value === "solve") {
        applySolution();
        finishSolved();
        return;
      }
      if (!Array.isArray(value) || !check(round, value)) {
        bonk();
        bumpId = live.length ? live[0].id : -1;
        paint();
        return;
      }
      value.forEach(function (place) {
        const item = live[place.id];
        if (!item) return;
        item.rotation = Number.isInteger(place.rot) ? ((place.rot % 4) + 4) % 4 : 0;
        item.r = place.r;
        item.c = place.c;
        item.onBoard = true;
      });
      finishSolved();
    },
    wobble: wobble,
    destroy: function () {
      dead = true;
      drag = null;
      dropPointers();
      window.removeEventListener("resize", onResize);
      board.replaceChildren();
    },
    getRound: function () { return round; },
  };
}
