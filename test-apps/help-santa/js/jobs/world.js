/* Around the world. Map taps and choices. Calls hooks.success and hooks.miss. */

import { el, svg } from "../dom.js?v=76123d548-20261218165013";
import { check } from "../gen/world.js?v=76123d548-20261218165013";

function sunIcon() {
  return svg("svg", { viewBox: "0 0 64 64", class: "world-icon", "aria-hidden": "true" }, [
    svg("circle", { cx: "32", cy: "32", r: "12", fill: "#d9a84a" }),
    svg("path", {
      d: "M32 8 V16 M32 48 V56 M8 32 H16 M48 32 H56 M14 14 L20 20 M44 44 L50 50 M50 14 L44 20 M20 44 L14 50",
      fill: "none",
      stroke: "#d9a84a",
      "stroke-width": "4",
      "stroke-linecap": "round",
    }),
  ]);
}

function snowIcon() {
  return svg("svg", { viewBox: "0 0 64 64", class: "world-icon", "aria-hidden": "true" }, [
    svg("path", {
      d: "M32 8 V56 M14 18 L50 46 M50 18 L14 46 M32 14 L26 20 M32 14 L38 20 M32 50 L26 44 M32 50 L38 44",
      fill: "none",
      stroke: "#3a6f9a",
      "stroke-width": "4",
      "stroke-linecap": "round",
    }),
  ]);
}

function londonMark() {
  return svg("svg", { viewBox: "0 0 64 64", class: "world-london", "aria-hidden": "true" }, [
    svg("circle", { cx: "32", cy: "32", r: "22", fill: "#235c3f" }),
    svg("circle", { cx: "32", cy: "32", r: "16", fill: "#fffaf1" }),
    svg("path", {
      d: "M32 20 V32 L40 36",
      fill: "none",
      stroke: "#a3262e",
      "stroke-width": "3",
      "stroke-linecap": "round",
    }),
  ]);
}

export function create(board, hooks) {
  let round = null;
  let locked = false;
  let revealed = false;
  let hinted = false;
  let picked = [];
  let bad = null;

  function badge(id) {
    if (!round || round.kind !== "order") return 0;
    const list = revealed ? round.answer : picked;
    const at = list.indexOf(id);
    return at >= 0 ? at + 1 : 0;
  }

  function shouldGlow(item) {
    if (!hinted || revealed || !round) return false;
    if (round.kind === "order") return item.id === round.answer[picked.length];
    if (round.hintKind === "glow") return item.id === round.answer;
    return false;
  }

  function marked(item) {
    if (!revealed || !round) return false;
    if (round.kind === "order") return round.answer.indexOf(item.id) >= 0;
    if (round.kind === "find" || round.kind === "fact" || round.kind === "first") return item.id === round.answer;
    return false;
  }

  /* The answer sits above a neighbour, so a 64 px pin stays tappable
     when two places are close on a small map. x and y stay on the plate. */
  function inFront(item) {
    if (!round) return false;
    if (round.kind === "order") {
      const id = revealed ? round.answer[0] : round.answer[picked.length];
      return item.id === id;
    }
    if (round.kind === "find" || round.kind === "fact") return item.id === round.answer;
    return false;
  }

  /* Order rounds: the pins on the map only show where the cities are, and a row of city
     buttons under the map takes the taps (on a phone the pins would overlap). */
  function tappable(item) {
    return item.tap && !(round && round.kind === "order");
  }

  function cityRow(shown) {
    const row = el("div", { class: "world-choices world-cities" });
    (round.markers || []).forEach(function (item) {
      const glow = shouldGlow(item);
      const button = el("button", {
        type: "button",
        class: "tap world-choice world-city" + (glow ? " is-glow" : "") + (marked(item) ? " is-right" : ""),
      });
      if (item.photo) button.append(el("img", { src: "assets/art/place-" + item.id + ".webp", alt: "", draggable: "false", class: "world-city-art" }));
      button.append(el("span", { text: item.chip.replace(/[.]$/, "") }));
      const num = badge(item.id);
      if (num) button.append(el("span", { class: "world-badge", text: String(num) }));
      if (bad != null && bad === item.id) button.setAttribute("data-shake", "yes");
      if (revealed || locked) button.disabled = true;
      button.addEventListener("click", function () { tapMarker(item.id); });
      row.append(button);
    });
    return row;
  }

  function pin(item, shown) {
    const glow = shouldGlow(item);
    const live = tappable(item);
    let cls = "world-pin" + (live ? "" : " is-still") + (glow ? " is-glow" : "");
    if (marked(item)) cls += " is-right";
    if (item.y > 68) cls += " is-high";
    const spoken = item.chip ? item.chip.replace(/[.?!]+$/g, "") : "Place";
    const node = live
      ? el("button", { type: "button", class: cls, "aria-label": spoken })
      : el("div", { class: cls, "aria-hidden": "true" });
    node.style.left = item.x + "%";
    node.style.top = item.y + "%";
    node.style.zIndex = String(Math.round(item.y) + (glow ? 20 : 0) + (inFront(item) ? 200 : 0));
    if (item.photo) {
      const img = el("img", {
        src: "assets/art/place-" + item.id + ".webp",
        alt: "",
        draggable: "false",
      });
      img.addEventListener("error", function () {
        if (!img.parentNode) return;
        img.replaceWith(el("span", { class: "world-dot", "aria-hidden": "true" }));
      });
      node.append(img);
    } else node.append(londonMark());
    if (item.chip) {
      shown.add(item.chip);
      node.append(el("span", { class: "world-chip", text: item.chip.replace(/[.]$/, "") }));
    }
    const num = badge(item.id);
    if (num) node.append(el("span", { class: "world-badge", text: String(num) }));
    if (bad != null && bad === item.id) node.setAttribute("data-shake", "yes");
    if (live) node.addEventListener("click", function () { tapMarker(item.id); });
    return node;
  }

  function mapNode(shown) {
    const map = el("div", { class: "world-map" });
    const plate = el("div", { class: "world-plate-box" });
    const img = el("img", {
      src: "assets/art/world-map.webp",
      alt: "",
      class: "world-plate",
      draggable: "false",
    });
    img.addEventListener("error", function () {
      if (!img.parentNode) return;
      img.replaceWith(el("span", { class: "world-fallback", "aria-hidden": "true" }));
    });
    plate.append(img);
    if (hinted && round.hintKind === "equator") {
      plate.append(el("span", { class: "world-equator", "aria-hidden": "true" }));
    }
    (round.markers || []).forEach(function (item) { plate.append(pin(item, shown)); });
    map.append(plate);
    return map;
  }

  function optionRow(shown) {
    const row = el("div", { class: "world-choices" });
    (round.options || []).forEach(function (opt) {
      shown.add(opt.label);
      const right = revealed && check(round, opt.value);
      const button = el("button", {
        type: "button",
        class: "tap world-choice" + (round.kind === "season" ? " is-season" : "") + (right ? " is-right" : ""),
      });
      if (round.kind === "season" && opt.value === "summer") button.append(sunIcon());
      if (round.kind === "season" && opt.value === "winter") button.append(snowIcon());
      button.append(el("span", { text: opt.label.replace(/[.]$/, "") }));
      if (bad != null && String(bad) === String(opt.value)) button.setAttribute("data-shake", "yes");
      button.addEventListener("click", function () { chooseOption(opt.value); });
      row.append(button);
    });
    return row;
  }

  function stripNode() {
    const box = el("div", { class: "world-strip" });
    box.append(el("span", { class: "world-strip-line", "aria-hidden": "true" }));
    if (!round.east || !round.west) return box;
    const min = -3;
    const span = 16;
    function leftOf(offset) {
      return 16 + ((offset - min) / span) * 68;
    }
    for (let hour = round.west.offset; hour <= round.east.offset; hour++) {
      box.append(el("span", {
        class: "world-tick",
        style: "left:" + leftOf(hour) + "%",
        "aria-hidden": "true",
      }));
    }
    [round.east, round.west].forEach(function (city, index) {
      const stop = el("span", {
        class: "world-stop " + (index === 0 ? "is-east" : "is-west"),
        style: "left:" + leftOf(city.offset) + "%",
      });
      const sign = city.offset > 0 ? "+" : "";
      stop.append(el("span", { class: "world-stop-name", text: city.city }));
      stop.append(el("span", { class: "world-stop-hour", text: sign + city.offset }));
      box.append(stop);
    });
    return box;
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
    const play = el("div", { class: "world-play" });
    const shown = new Set();
    const asks = el("div", { class: "world-asks" });
    (round.lines || []).forEach(function (line) {
      shown.add(line);
      asks.append(el("p", { class: "world-ask", text: line }));
    });
    play.append(asks);
    const body = el("div", { class: "world-body" });
    if ((round.markers || []).length) body.append(mapNode(shown));
    const actions = el("div", { class: "world-actions" });
    if ((round.options || []).length) actions.append(optionRow(shown));
    if (round.kind === "order") actions.append(cityRow(shown));
    if (hinted && round.hintKind === "strip") actions.append(stripNode());
    if (revealed && !locked) actions.append(placeButton());
    if (actions.childNodes.length) body.append(actions);
    play.append(body);
    (round.speech || []).forEach(function (sentence) {
      if (!sentence || shown.has(sentence)) return;
      shown.add(sentence);
      asks.append(el("p", { class: "world-ask", text: sentence }));
    });
    board.append(play);
  }

  function tapMarker(id) {
    if (locked || revealed || !round) return;
    hooks.poke();
    if (round.kind === "order") {
      if (picked.indexOf(id) >= 0) return;
      if (id !== round.answer[picked.length]) {
        bad = id;
        hooks.miss();
        return;
      }
      bad = null;
      picked.push(id);
      if (picked.length === round.answer.length) {
        locked = true;
        paint();
        hooks.success();
        return;
      }
      paint();
      return;
    }
    if (check(round, id)) {
      locked = true;
      bad = null;
      paint();
      hooks.success();
      return;
    }
    bad = id;
    hooks.miss();
  }

  function chooseOption(value) {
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
      locked = false;
      revealed = false;
      hinted = false;
      picked = [];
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
      if (round.kind === "order") picked = round.answer.slice();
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
      if (round.kind === "order" && Array.isArray(round.answer)) picked = round.answer.slice();
      locked = true;
      paint();
      if (revealed) hooks.placed();
      else hooks.success();
    },
    wobble: function () {
      const node = board.querySelector("[data-shake]") || board.querySelector(".world-choices") || board.querySelector(".world-map");
      if (!node) return;
      node.classList.remove("is-wobble");
      void node.offsetWidth;
      node.classList.add("is-wobble");
    },
    destroy: function () { board.replaceChildren(); },
  };
}
