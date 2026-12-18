/* Add and take away. Number pad into the blank. */

import { el, svg } from "../dom.js?v=7ffc1150b-20261218175958";
import { backArrow } from "../icons.js?v=7ffc1150b-20261218175958";
import { check } from "../gen/add.js?v=7ffc1150b-20261218175958";

function toyImg(name) {
  const img = el("img", { src: "assets/art/toy-" + name + ".webp", alt: "", class: "toy-img" });
  img.addEventListener("error", function () {
    img.replaceWith(el("span", { class: "toy-img missing", "aria-hidden": "true" }));
  });
  return img;
}

function framesFor(count, toy, leaveFrom) {
  const wrap = el("div", { class: "frame-row" });
  let left = Math.max(0, count);
  const blocks = left === 0 ? [0] : [];
  while (left > 0) {
    blocks.push(Math.min(10, left));
    left -= 10;
  }
  let seen = 0;
  for (const n of blocks) {
    const box = el("div", { class: "ten-frame" });
    for (let i = 0; i < 10; i++) {
      const cell = el("span", { class: "frame-cell" });
      if (i < n) {
        cell.append(toyImg(toy));
        if (leaveFrom != null && seen >= leaveFrom) cell.classList.add("can-leave");
        seen += 1;
      }
      box.append(cell);
    }
    wrap.append(box);
  }
  return wrap;
}

function pictureRows(groups, take) {
  const wrap = el("div", { class: "picture-rows" });
  groups.forEach(function (group, groupIndex) {
    const row = el("div", { class: "toy-row" });
    const leave = groupIndex === groups.length - 1 ? take : 0;
    for (let i = 0; i < group.count; i++) {
      const img = toyImg(group.toy);
      if (leave && i >= group.count - leave) img.classList.add("can-leave");
      row.append(img);
    }
    wrap.append(row);
  });
  return wrap;
}

function numberLine(line, showJump) {
  const min = line.min;
  const max = Math.max(min + 1, line.max);
  const w = 1000;
  const h = 150;
  const xOf = function (n) { return 44 + ((n - min) / (max - min)) * (w - 88); };
  const kids = [
    svg("line", {
      x1: "36", y1: "78", x2: String(w - 36), y2: "78",
      stroke: "#235c3f", "stroke-width": "6", "stroke-linecap": "round",
    }),
  ];
  const span = max - min;
  const tickStep = span <= 20 ? 1 : 5;
  for (let n = min; n <= max; n += tickStep) {
    const x = xOf(n);
    const labelled = n % 10 === 0;
    kids.push(svg("line", {
      x1: String(x), y1: labelled ? "62" : "70",
      x2: String(x), y2: labelled ? "94" : "86",
      stroke: "#235c3f", "stroke-width": labelled ? "4" : "2.5",
    }));
    if (labelled) {
      kids.push(svg("text", {
        x: String(x), y: "128", "text-anchor": "middle",
        "font-size": "40", "font-weight": "700", fill: "#3a2a22",
      }, String(n)));
    }
  }
  if (showJump) {
    const x1 = xOf(line.start);
    const x2 = xOf(line.end);
    const mid = (x1 + x2) / 2;
    const dir = x2 >= x1 ? 1 : -1;
    kids.push(svg("path", {
      d: "M " + x1 + " 66 Q " + mid + " 8 " + (x2 - dir * 8) + " 66",
      fill: "none",
      stroke: "#c4842a",
      "stroke-width": "8",
      "stroke-linecap": "round",
    }));
    kids.push(svg("path", {
      d: "M " + x2 + " 66 L " + (x2 - dir * 30) + " 46 L " + (x2 - dir * 30) + " 86 Z",
      fill: "#c4842a",
    }));
  }
  return svg("svg", { viewBox: "0 0 " + w + " " + h, class: "number-line" }, kids);
}

function cube(loose) {
  return el("i", { class: loose ? "cube one-cube" : "cube" });
}

function bundleView(bundles) {
  const wrap = el("div", { class: "bundles", "aria-hidden": "true" });
  const tens = Math.min(10, Math.max(0, bundles.tens | 0));
  for (let i = 0; i < tens; i++) {
    const rod = el("span", { class: "ten-rod" });
    for (let c = 0; c < 10; c++) rod.append(cube(false));
    wrap.append(rod);
  }
  const count = Math.max(0, bundles.ones | 0);
  if (count) {
    const ones = el("span", { class: "ones" });
    for (let i = 0; i < count; i++) ones.append(cube(true));
    wrap.append(ones);
  }
  return wrap;
}

export function create(board, hooks) {
  let round = null;
  let entry = "";
  let locked = false;
  let revealed = false;
  let hinted = false;

  function paint() {
    if (!round) return;
    board.replaceChildren();
    const story = el("p", { class: "story", "aria-live": "polite", text: round.prompt });
    const stage = el("div", { class: hinted ? "add-stage is-hint" : "add-stage" });
    if (round.visual === "frames") {
      const known = round.op === "missing" ? round.parts.known : null;
      if (round.groups && round.groups.length) {
        if (round.groups.length === 1) {
          const count = round.groups[0].count;
          const leaveFrom = round.op === "sub" ? Math.max(0, count - (round.take || 0)) : null;
          stage.append(framesFor(count, round.groups[0].toy, leaveFrom));
        } else {
          round.groups.forEach(function (group) {
            stage.append(framesFor(group.count, group.toy, null));
          });
        }
      } else if (known != null) {
        stage.append(framesFor(known, round.toy, null));
      }
    } else if (round.visual === "pictures" && round.groups) {
      stage.append(pictureRows(round.groups, round.op === "sub" ? round.take : 0));
    }
    if (round.equation) stage.append(el("p", { class: "equation", text: round.equation }));
    if (round.visual === "line" && round.line) stage.append(numberLine(round.line, hinted));
    if (round.bundles) stage.append(bundleView(round.bundles));

    const readout = el("div", {
      class: "readout" + (revealed ? " is-shown" : ""),
      "aria-live": "polite",
      "aria-label": "Your number",
      text: entry === "" ? "?" : entry,
    });
    const pad = el("div", { class: "pad" });
    const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0", "ok"];
    digits.forEach(function (key) {
      let button;
      if (key === "back") {
        button = el("button", { type: "button", class: "tap", "aria-label": "Delete" }, [backArrow()]);
        button.addEventListener("click", backspace);
      } else if (key === "ok") {
        button = el("button", { type: "button", class: "tap primary", text: "OK" });
        button.addEventListener("click", ok);
      } else {
        button = el("button", { type: "button", class: "tap", text: key });
        button.addEventListener("click", function () { typeDigit(key); });
      }
      if (revealed && key !== "ok") button.disabled = true;
      pad.append(button);
    });
    const controls = el("div", { class: "add-controls" });
    controls.append(readout, pad);
    const play = el("div", { class: "add-play" });
    play.append(story, stage, controls);
    board.append(play);
    fit(play, stage);
  }

  /* Owner, 2026-12-18: "add and take away box cover the text". Two or more ten-frames (a
     teen number) used to grow taller than the board and run over the sum and the
     question. Shrink the pictures step by step until the whole job fits. */
  function fit(play, stage) {
    let size = 480;
    stage.style.setProperty("--frame-w", size + "px");
    stage.style.setProperty("--pic", "80px");
    /* A centred column that is too tall spills off the top as well as the bottom, where
       scrollHeight cannot see it, so test the boxes themselves. */
    function crowded() {
      const box = play.getBoundingClientRect();
      /* The stage can be squeezed by the column while its pictures still overflow it. */
      const inner = stage.querySelectorAll(".ten-frame, .toy-row, .equation, .number-line, .bundles");
      const area = stage.getBoundingClientRect();
      for (const n of inner) {
        const r = n.getBoundingClientRect();
        if (r.top < Math.max(area.top, box.top) - 1 || r.bottom > Math.min(area.bottom, box.bottom) + 1) return true;
      }
      const kids = Array.from(play.children).map(function (n) { return n.getBoundingClientRect(); });
      if (kids.some(function (r) { return r.top < box.top - 1 || r.bottom > box.bottom + 1; })) return true;
      for (let a = 0; a < kids.length; a++) {
        for (let b = a + 1; b < kids.length; b++) {
          const p = kids[a];
          const q = kids[b];
          if (p.left < q.right - 2 && q.left < p.right - 2 && p.top < q.bottom - 2 && q.top < p.bottom - 2) return true;
        }
      }
      return false;
    }
    for (let i = 0; i < 12 && crowded(); i++) {
      size = Math.round(size * 0.86);
      stage.style.setProperty("--frame-w", size + "px");
      stage.style.setProperty("--pic", Math.max(30, Math.round(size / 6)) + "px");
    }
  }

  function typeDigit(digit) {
    if (locked || revealed) return;
    hooks.poke();
    if (entry.length >= 3) return;
    const next = entry + digit;
    entry = next.replace(/^0+(\d)/, "$1");
    paint();
  }

  function backspace() {
    if (locked || revealed) return;
    hooks.poke();
    entry = entry.slice(0, -1);
    paint();
  }

  function ok() {
    if (locked) return;
    hooks.poke();
    if (revealed) {
      locked = true;
      hooks.placed();
      return;
    }
    if (entry === "") return;
    if (check(round, entry)) {
      locked = true;
      hooks.success();
      return;
    }
    hooks.miss();
  }

  return {
    show: function (next) {
      round = next;
      entry = "";
      locked = false;
      revealed = false;
      hinted = false;
      paint();
    },
    hint: function () {
      hinted = true;
      paint();
    },
    reveal: function () {
      revealed = true;
      entry = String(round.answer);
      paint();
    },
    answer: function (value) {
      if (locked || !round) return;
      hooks.poke();
      if (!check(round, value)) {
        if (!revealed) hooks.miss();
        return;
      }
      entry = String(round.answer);
      locked = true;
      paint();
      if (revealed) hooks.placed();
      else hooks.success();
    },
    wobble: function () {
      const node = board.querySelector(".readout");
      if (!node) return;
      node.classList.remove("is-wobble");
      void node.offsetWidth;
      node.classList.add("is-wobble");
    },
    destroy: function () { board.replaceChildren(); },
    getRound: function () { return round; },
  };
}
