/* Whose present? Tap a cell: empty, then a grey cross, then a gold star.

   Owner, 2026-12-18: "whose present -> need better UI such that user know that they need to
   put star on." So: empty squares carry a faint star outline (the slot), the grid's empty
   corner holds a picture key (one tap: cross, two taps: star) that reads the rule aloud when
   tapped, and if no star is placed for a while the key demonstrates the taps once, the
   outlines pulse and Alice says the rule. The demo never points at the answer. */

import { el } from "../dom.js?v=7ffc1150b-20261218175958";
import { star, crossMark } from "../icons.js?v=7ffc1150b-20261218175958";
import { check } from "../gen/logic.js?v=7ffc1150b-20261218175958";

function photo(src, className, fallback) {
  const img = el("img", { src: src, alt: "", class: className });
  img.addEventListener("error", function () {
    img.replaceWith(fallback());
  });
  return img;
}

function face(name) {
  return photo("assets/art/kid-" + name.toLowerCase() + ".webp", "kid-img", function () {
    return el("span", { class: "initial", text: name.slice(0, 1) });
  });
}

function toy(name) {
  return photo("assets/art/toy-" + name + ".webp", "toy-img", function () {
    return el("span", { class: "toy-img missing", "aria-hidden": "true" });
  });
}

export function create(board, hooks) {
  let round = null;
  let marks = {};
  let locked = false;
  let revealed = false;
  let glowClue = -1;
  let bad = false;
  let nudgeTimer = 0;
  let nudges = 0;
  let toldHow = false;

  function hasStar() {
    return Object.values(marks).some(function (row) {
      return Object.values(row).some(function (m) { return m === "tick"; });
    });
  }

  function armNudge() {
    clearTimeout(nudgeTimer);
    if (!round || locked || revealed || hasStar() || nudges >= 3) return;
    nudgeTimer = setTimeout(nudge, nudges === 0 ? 7000 : 12000);
  }

  function nudge() {
    if (!round || locked || revealed || hasStar()) return;
    nudges += 1;
    const grid = board.querySelector(".logic-grid");
    if (grid) {
      grid.classList.remove("is-demo");
      void grid.offsetWidth;
      grid.classList.add("is-demo");
    }
    if (!toldHow && hooks.line) {
      toldHow = true;
      hooks.line("logic.how");
    }
    armNudge();
  }

  function keyCard() {
    const key = el("button", { type: "button", class: "logic-corner logic-key", "aria-label": "How to give a star" });
    function row(dots, mark, cls) {
      const r = el("span", { class: "key-row " + cls });
      const taps = el("span", { class: "key-taps", "aria-hidden": "true" });
      for (let i = 0; i < dots; i++) taps.append(el("span", { class: "key-dot" }));
      r.append(taps, el("span", { class: "key-cell" }, [mark]));
      return r;
    }
    key.append(row(1, crossMark(), "key-cross"), row(2, star(), "key-star"));
    key.addEventListener("click", function () {
      if (hooks.line) hooks.line("logic.how");
      const grid = board.querySelector(".logic-grid");
      if (grid) {
        grid.classList.remove("is-demo");
        void grid.offsetWidth;
        grid.classList.add("is-demo");
      }
    });
    return key;
  }

  function blankMarks() {
    const next = {};
    round.children.forEach(function (child) {
      next[child.name] = {};
      round.presents.forEach(function (present) {
        next[child.name][present.name] = "";
      });
    });
    return next;
  }

  function assignment() {
    const result = {};
    for (const child of round.children) {
      const ticks = round.presents.filter(function (present) {
        return marks[child.name][present.name] === "tick";
      });
      if (ticks.length !== 1) return null;
      result[child.name] = ticks[0].name;
    }
    const used = Object.values(result);
    if (new Set(used).size !== used.length) return null;
    return result;
  }

  function paintClue(clue, index) {
    const card = el("figure", { class: glowClue === index ? "clue-card is-glow" : "clue-card" });
    if (clue.card) {
      const row = el("div", { class: "clue-pictures" });
      row.append(face(clue.card.child));
      if (clue.card.symbol === "is") row.append(el("span", { class: "logic-tick" }, [star()]));
      else row.append(el("span", { class: "logic-cross" }, [crossMark()]));
      row.append(toy(clue.card.toy));
      card.append(row);
    }
    card.append(el("figcaption", { text: clue.text }));
    /* Tap a clue to hear just that one again. */
    card.addEventListener("click", function () { if (hooks.say) hooks.say(clue.text); });
    return card;
  }

  function paint() {
    if (!round) return;
    board.replaceChildren();
    const clues = el("div", { class: "clues" });
    round.clues.forEach(function (clue, index) { clues.append(paintClue(clue, index)); });
    const layout = el("div", { class: "logic-layout" });
    layout.append(clues);

    const grid = el("div", {
      class: "logic-grid" + (bad ? " is-wobble" : "") + (revealed ? " is-shown" : ""),
      style: "--cols:" + round.presents.length,
    });
    grid.append(keyCard());
    round.presents.forEach(function (present) {
      const head = el("span", { class: "logic-head" }, [toy(present.name)]);
      grid.append(head);
    });
    round.children.forEach(function (child) {
      const name = el("span", { class: "logic-name" }, [
        face(child.name),
        el("span", { class: "kid-label", text: child.name }),
      ]);
      if (round.showAges) name.append(el("span", { class: "age", text: String(child.age) }));
      grid.append(name);
      round.presents.forEach(function (present) {
        const mark = marks[child.name][present.name];
        const button = el("button", {
          type: "button",
          class: "logic-cell tap",
          "aria-label": child.name + " and the " + present.name,
        });
        if (mark === "tick") button.append(el("span", { class: "logic-tick" }, [star()]));
        else if (mark === "cross") button.append(el("span", { class: "logic-cross" }, [crossMark()]));
        else button.append(el("span", { class: "logic-slot", "aria-hidden": "true" }, [star()]));
        if (!revealed && !locked) {
          button.addEventListener("click", function () { cycle(child.name, present.name); });
        } else button.disabled = true;
        grid.append(button);
      });
    });
    layout.append(grid);
    if (revealed && !locked) {
      const place = el("button", { type: "button", class: "tap primary", text: "Place it" });
      place.addEventListener("click", function () {
        if (locked) return;
        locked = true;
        hooks.placed();
      });
      layout.append(place);
    }
    board.append(layout);
  }

  function cycle(child, present) {
    if (locked || revealed) return;
    hooks.poke();
    bad = false;
    const now = marks[child][present];
    marks[child][present] = now === "" ? "cross" : now === "cross" ? "tick" : "";
    const guess = assignment();
    paint();
    armNudge();
    if (!guess) return;
    if (check(round, guess)) {
      locked = true;
      hooks.success();
      return;
    }
    hooks.miss();
  }

  function fillSolution() {
    round.children.forEach(function (child) {
      round.presents.forEach(function (present) {
        marks[child.name][present.name] = round.solution[child.name] === present.name ? "tick" : "";
      });
    });
  }

  return {
    show: function (next) {
      round = next;
      marks = blankMarks();
      locked = false;
      revealed = false;
      glowClue = -1;
      bad = false;
      nudges = 0;
      paint();
      armNudge();
    },
    hint: function () {
      if (!round || !round.hintCross) return;
      const hint = round.hintCross;
      if (!marks[hint.child]) return;
      marks[hint.child][hint.toy] = "cross";
      glowClue = hint.clue;
      paint();
    },
    reveal: function () {
      revealed = true;
      fillSolution();
      paint();
    },
    answer: function (value) {
      if (locked || !round) return;
      hooks.poke();
      if (!check(round, value)) {
        if (!revealed) hooks.miss();
        return;
      }
      round.children.forEach(function (child) {
        round.presents.forEach(function (present) {
          marks[child.name][present.name] = value[child.name] === present.name ? "tick" : "";
        });
      });
      locked = true;
      paint();
      if (revealed) hooks.placed();
      else hooks.success();
    },
    wobble: function () {
      bad = true;
      const node = board.querySelector(".logic-grid");
      if (!node) return;
      node.classList.remove("is-wobble");
      void node.offsetWidth;
      node.classList.add("is-wobble");
    },
    destroy: function () { clearTimeout(nudgeTimer); board.replaceChildren(); },
    getRound: function () { return round; },
  };
}
