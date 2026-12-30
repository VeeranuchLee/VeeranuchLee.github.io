/* Equal sacks. Number pad or fact choices. Calls hooks.success and hooks.miss. */

import { el, svg } from "../dom.js?v=6f5f9861b-20261230231158";
import { backArrow } from "../icons.js?v=6f5f9861b-20261230231158";
import { check } from "../gen/sacks.js?v=6f5f9861b-20261230231158";

const COLOURS = ["red", "green", "blue", "gold"];
const FILLS = ["#a3262e", "#235c3f", "#d9a84a", "#3a6f9a"];

function presentImg(index) {
  const img = el("img", {
    src: "assets/art/present-" + COLOURS[index % COLOURS.length] + ".webp",
    alt: "",
    class: "sacks-present",
    draggable: "false",
  });
  img.addEventListener("error", function () {
    if (!img.parentNode) return;
    img.replaceWith(el("span", { class: "sacks-present sacks-fallback", "aria-hidden": "true" }));
  });
  return img;
}

function sackImg() {
  const img = el("img", {
    src: "assets/art/sack.webp",
    alt: "",
    class: "sacks-bag",
    draggable: "false",
  });
  img.addEventListener("error", function () {
    if (!img.parentNode) return;
    img.replaceWith(el("span", { class: "sacks-bag sacks-fallback", "aria-hidden": "true" }));
  });
  return img;
}

function bauble(index) {
  return svg("svg", { viewBox: "0 0 64 64", class: "sacks-bauble", "aria-hidden": "true" }, [
    svg("rect", { x: "29", y: "2", width: "6", height: "8", rx: "2", fill: "#c48a28" }),
    svg("circle", { cx: "32", cy: "36", r: "18", fill: FILLS[index % FILLS.length] }),
  ]);
}

export function create(board, hooks) {
  let round = null;
  let entry = "";
  let locked = false;
  let revealed = false;
  let hinted = false;
  let bad = null;

  function sackRow() {
    const row = el("div", { class: "sacks-row", style: "--sn:" + round.groups });
    const groups = round.groups;
    const filled = round.picture === "sacks";
    for (let g = 0; g < groups; g++) {
      const col = el("div", { class: "sacks-col" });
      if (filled) {
        const cols = round.each > 5 ? 5 : round.each;
        const gifts = el("div", { class: "sacks-gifts", style: "--gcols:" + cols });
        for (let i = 0; i < round.each; i++) gifts.append(presentImg(g * round.each + i));
        col.append(gifts);
      }
      col.append(sackImg());
      if (hinted && filled) {
        col.append(el("span", { class: "sacks-skip", text: String((g + 1) * round.each) }));
      }
      row.append(col);
    }
    return row;
  }

  function arrayView() {
    const wrap = el("div", { class: "sacks-array" });
    let run = 0;
    for (let r = 0; r < round.rows; r++) {
      const line = el("div", { class: "sacks-array-line" });
      const cells = el("div", { class: "sacks-array-row", style: "--n:" + round.cols });
      for (let c = 0; c < round.cols; c++) {
        const index = r * round.cols + c;
        if (round.picture === "dots") cells.append(el("i", { class: "sacks-dot", "aria-hidden": "true" }));
        else cells.append(bauble(index));
      }
      line.append(cells);
      if (hinted) {
        run += round.cols;
        line.append(el("span", { class: "sacks-skip", text: String(run) }));
      }
      wrap.append(line);
    }
    return wrap;
  }

  function stageNode() {
    const stage = el("div", { class: "sacks-stage is-" + round.picture });
    if (round.picture === "sacks" || round.picture === "empty") stage.append(sackRow());
    else if (round.picture === "baubles" || round.picture === "dots") stage.append(arrayView());
    return stage;
  }

  function choiceRow(shown) {
    const row = el("div", { class: "sacks-choices" });
    (round.options || []).forEach(function (opt) {
      shown.add(opt.label);
      const right = revealed && check(round, opt.value);
      const button = el("button", {
        type: "button",
        class: "tap sacks-choice" + (right ? " is-right" : ""),
        text: opt.label.replace(/\.$/, ""),
      });
      if (bad != null && String(bad) === String(opt.value)) button.setAttribute("data-shake", "yes");
      button.addEventListener("click", function () { submitChoice(opt.value); });
      row.append(button);
    });
    if (revealed && !locked) row.append(placeButton());
    return row;
  }

  function padBlock() {
    const readout = el("div", {
      class: "readout" + (revealed ? " is-shown" : ""),
      "aria-live": "polite",
      "aria-label": "Your number",
      text: entry === "" ? "?" : entry,
    });
    if (bad != null) readout.setAttribute("data-shake", "yes");
    const controls = el("div", { class: "sacks-controls add-controls" });
    controls.append(readout);
    if (!revealed) {
      const pad = el("div", { class: "pad" });
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0", "ok"].forEach(function (key) {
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
        if (locked) button.disabled = true;
        pad.append(button);
      });
      controls.append(pad);
    }
    if (revealed && !locked) controls.append(placeButton());
    return controls;
  }

  function placeButton() {
    const place = el("button", { type: "button", class: "tap primary", text: "Place it" });
    place.addEventListener("click", function () {
      if (locked) return;
      locked = true;
      hooks.placed();
    });
    return place;
  }

  function paint() {
    if (!round) return;
    board.replaceChildren();
    const play = el("div", { class: "sacks-play" });
    const shown = new Set();
    const asks = el("div", { class: "sacks-asks" });
    (round.lines || []).forEach(function (line) {
      shown.add(line);
      const sum = round.picture === "none" && round.kind === "times";
      asks.append(el("p", { class: sum ? "sacks-ask is-sum" : "sacks-ask", text: line }));
    });
    play.append(asks);
    if (round.picture !== "none") play.append(stageNode());
    if (round.mode === "choices") play.append(choiceRow(shown));
    else play.append(padBlock());
    (round.speech || []).forEach(function (sentence) {
      if (!sentence || shown.has(sentence)) return;
      shown.add(sentence);
      asks.append(el("p", { class: "sacks-ask", text: sentence }));
    });
    board.append(play);
  }

  function typeDigit(digit) {
    if (locked || revealed || !round) return;
    hooks.poke();
    bad = null;
    if (entry.length >= 3) return;
    entry = (entry + digit).replace(/^0+(?=\d)/, "");
    paint();
  }

  function backspace() {
    if (locked || revealed || !round) return;
    hooks.poke();
    bad = null;
    entry = entry.slice(0, -1);
    paint();
  }

  function ok() {
    if (locked || !round) return;
    hooks.poke();
    if (revealed) {
      locked = true;
      hooks.placed();
      return;
    }
    if (entry === "") return;
    if (check(round, entry)) {
      locked = true;
      paint();
      hooks.success();
      return;
    }
    bad = entry;
    hooks.miss();
  }

  function submitChoice(value) {
    if (locked || revealed || !round) return;
    hooks.poke();
    if (check(round, value)) {
      locked = true;
      bad = null;
      paint();
      hooks.success();
      return;
    }
    bad = value;
    hooks.miss();
  }

  return {
    show: function (next) {
      round = next;
      entry = "";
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
      if (!round) return;
      revealed = true;
      bad = null;
      if (round.mode !== "choices") entry = String(round.answer);
      paint();
    },
    answer: function (value) {
      if (locked || !round) return;
      hooks.poke();
      if (!check(round, value)) {
        if (!revealed) {
          bad = value;
          hooks.miss();
        }
        return;
      }
      if (round.mode !== "choices") entry = String(round.answer);
      locked = true;
      paint();
      if (revealed) hooks.placed();
      else hooks.success();
    },
    wobble: function () {
      const node = board.querySelector("[data-shake]") || board.querySelector(".readout") || board.querySelector(".sacks-choices");
      if (!node) return;
      node.classList.remove("is-wobble");
      void node.offsetWidth;
      node.classList.add("is-wobble");
    },
    destroy: function () { board.replaceChildren(); },
  };
}
