/* Spell the tag. Tap letters in order. Tap a box to send letters back. */

import { el } from "../dom.js?v=6f5f9861b-20261230231158";
import { speaker } from "../icons.js?v=6f5f9861b-20261230231158";
import { check } from "../gen/spell.js?v=6f5f9861b-20261230231158";

function photo(src, className) {
  const img = el("img", { src: src, alt: "", class: className });
  img.addEventListener("error", function () {
    img.replaceWith(el("span", { class: className + " missing", "aria-hidden": "true" }));
  });
  return img;
}

export function create(board, hooks) {
  let round = null;
  let built = "";
  let used = [];
  let locked = false;
  let revealed = false;
  let hinted = false;
  let badIndex = -1;

  function nextLetter() {
    return round.word[built.length] || "";
  }

  function glowIndex() {
    if (!hinted || revealed) return -1;
    const need = nextLetter();
    return round.tiles.findIndex(function (letter, index) {
      return letter === need && used.indexOf(index) === -1;
    });
  }

  function undoFrom(boxIndex) {
    if (locked || revealed) return;
    hooks.poke();
    built = built.slice(0, boxIndex);
    used = used.slice(0, boxIndex);
    paint();
  }

  function paint() {
    if (!round) return;
    board.replaceChildren();
    const tag = el("div", { class: "tag" });
    tag.append(el("span", { class: "tag-string", "aria-hidden": "true" }));
    tag.append(el("span", { class: "tag-hole", "aria-hidden": "true" }));
    if (round.picture && round.art) {
      const pic = photo("assets/art/" + round.art + ".webp", "present-pic");
      if (revealed) {
        const tap = el("button", { type: "button", class: "pic-btn", "aria-label": "Place it" }, [pic]);
        tap.addEventListener("click", placeShown);
        tag.append(tap);
      } else tag.append(pic);
    } else {
      /* No picture on purpose (level 6): a big speaker, so she listens instead. */
      const box = el("button", { type: "button", class: "present-shape", "aria-label": "Hear the word" }, [speaker()]);
      box.addEventListener("click", function () { hooks.line(round.voice); });
      tag.append(box);
    }
    const boxes = el("div", { class: "boxes" });
    for (let i = 0; i < round.word.length; i++) {
      const letter = revealed ? round.word[i] : (built[i] || "");
      if (letter && !revealed) {
        const box = el("button", { type: "button", class: "letter-box", text: letter, "aria-label": "Take letters back" });
        box.addEventListener("click", function () { undoFrom(i); });
        boxes.append(box);
      } else {
        boxes.append(el("span", { class: letter ? "letter-box is-filled" : "letter-box", text: letter }));
      }
    }
    tag.append(boxes);
    const play = el("div", { class: "spell-play" });
    play.append(tag);

    const tray = el("div", { class: "tiles" });
    const glow = glowIndex();
    round.tiles.forEach(function (letter, index) {
      const taken = used.indexOf(index) !== -1;
      const button = el("button", {
        type: "button",
        class: "letter-tile tap" + (glow === index ? " is-glow" : "") + (taken ? " is-used" : ""),
        text: letter,
        "aria-label": letter,
      });
      if (badIndex === index) button.setAttribute("data-shake", "yes");
      if (taken || revealed || locked) button.disabled = true;
      button.addEventListener("click", function () { tapTile(index); });
      tray.append(button);
    });
    play.append(tray);
    if (revealed && !locked) {
      const place = el("button", { type: "button", class: "tap primary", text: "Place it" });
      place.addEventListener("click", placeShown);
      play.append(place);
    }
    board.append(play);
  }

  function placeShown() {
    if (locked || !revealed) return;
    locked = true;
    hooks.placed();
  }

  function tapTile(index) {
    if (locked || revealed || used.indexOf(index) !== -1) return;
    hooks.poke();
    const letter = round.tiles[index];
    if (letter !== nextLetter()) {
      badIndex = index;
      hooks.miss();
      return;
    }
    badIndex = -1;
    built += letter;
    used.push(index);
    if (built === round.word) {
      locked = true;
      paint();
      hooks.success();
      return;
    }
    paint();
  }

  return {
    show: function (next) {
      round = next;
      built = "";
      used = [];
      locked = false;
      revealed = false;
      hinted = false;
      badIndex = -1;
      paint();
    },
    hint: function () {
      hinted = true;
      paint();
    },
    reveal: function () {
      revealed = true;
      built = round.word;
      paint();
    },
    answer: function (value) {
      if (locked || !round) return;
      hooks.poke();
      if (!check(round, value)) {
        if (!revealed) hooks.miss();
        return;
      }
      built = round.word;
      locked = true;
      paint();
      if (revealed) hooks.placed();
      else hooks.success();
    },
    wobble: function () {
      const node = board.querySelector("[data-shake]") || board.querySelector(".tiles");
      if (!node) return;
      node.classList.remove("is-wobble");
      void node.offsetWidth;
      node.classList.add("is-wobble");
    },
    destroy: function () { board.replaceChildren(); },
    getRound: function () { return round; },
  };
}
