/* Home map. Places sit on the painted village. */

import { el } from "./dom.js?v=7ffc1150b-20261218175958";
import { lantern, gift, gear, holdRing } from "./icons.js?v=7ffc1150b-20261218175958";
import { vanillaFigure, hop } from "./vanilla.js?v=7ffc1150b-20261218175958";

export const PLACES = [
  { id: "add", name: "Toy workshop", x: 14, y: 22, open: true },
  { id: "sacks", name: "Sack store", x: 28, y: 33, open: true },
  { id: "baubles", name: "Big tree", x: 46, y: 20, open: true },
  { id: "spell", name: "Letter office", x: 12, y: 48, open: true },
  { id: "world", name: "Globe tower", x: 67, y: 22, open: true },
  { id: "route", name: "Sleigh yard", x: 85, y: 37, open: true },
  { id: "lights", name: "Lights shed", x: 12, y: 76, open: true },
  { id: "box", name: "Wrapping room", x: 36, y: 78, open: true },
  { id: "logic", name: "Name-tag booth", x: 67, y: 80, open: true },
  { id: "slide", name: "Snow-globe shop", x: 88, y: 72, open: true },
];

const PRESENT_ART = ["present-red", "present-green", "present-blue", "present-gold"];

let holdTimer = null;

export function cancelHold() {
  if (holdTimer) clearTimeout(holdTimer);
  holdTimer = null;
}

function picture(src, className) {
  const img = el("img", { src: src, alt: "", class: className });
  img.addEventListener("error", function () {
    img.replaceWith(el("span", { class: className + " missing", "aria-hidden": "true" }));
  });
  return img;
}

export function renderVillage(root, model, actions) {
  cancelHold();
  root.replaceChildren();

  const top = el("div", { class: "village-top" });
  top.append(el("h1", { class: "village-title", text: "Help Santa" }));
  const band = el("button", {
    type: "button",
    class: "band-chip tap",
    text: model.band === "7-9" ? "Ages 7-9" : "Ages 5-6",
  });
  band.addEventListener("click", actions.onBand);
  const gearBtn = el("button", {
    type: "button",
    class: "gear tap",
    "aria-label": "Hold to start over",
  }, [gear(), holdRing()]);
  wireHold(gearBtn, actions.onReset);
  if (actions.musicButton) top.append(actions.musicButton());
  top.append(band, gearBtn);

  const stage = el("div", { class: "village-stage" });
  for (const place of PLACES) {
    stage.append(placeButton(place, model, actions));
  }
  const vanilla = el("button", {
    type: "button",
    class: "vanilla",
    "aria-label": "Vanilla says hello",
  }, [vanillaFigure("vanilla-scarf-point", "vanilla-art")]);
  vanilla.addEventListener("click", function () {
    hop(vanilla.firstChild);
    actions.onVanilla();
  });
  stage.append(vanilla);
  /* Back from a finished job: she hops for the new present. */
  if (model.justDone) setTimeout(function () { hop(vanilla.firstChild); }, 450);

  const row = el("div", { class: "present-row", "aria-hidden": "true" });
  PLACES.forEach(function (place, index) {
    const done = !!model.done[place.id];
    const slot = el("span", { class: done ? "slot is-done" : "slot" });
    if (done) {
      slot.append(picture("assets/art/" + PRESENT_ART[index % PRESENT_ART.length] + ".webp", "slot-art"));
    }
    row.append(slot);
  });
  stage.append(row);

  const cards = el("div", { class: "place-board" });
  for (const place of PLACES) cards.append(placeButton(place, model, actions, true));

  const finale = el("button", {
    type: "button",
    class: "finale-go tap primary",
    text: "Off you go, Santa!",
    hidden: !model.allDone,
  });
  finale.addEventListener("click", actions.onFinale);
  stage.append(finale);

  const doneCount = PLACES.filter(function (place) { return model.done[place.id]; }).length;
  const summary = el("p", { class: "visually-hidden", text: doneCount + " presents on the sleigh." });

  root.append(top, stage, cards, summary);
}

function placeCardFace(place, done) {
  const crop = el("span", {
    class: "place-crop",
    style: "--x:" + place.x + ";--y:" + place.y,
    "aria-hidden": "true",
  });
  const text = el("span", { class: "place-card-copy" });
  text.append(el("span", { class: "place-card-name", text: place.name }));
  const face = el("span", { class: "place-card-main" }, [crop, text]);
  if (done) face.append(el("span", { class: "lantern is-lit card-lamp" }, [lantern()]));
  if (!place.open) face.append(el("span", { class: "closed-gift card-gift" }, [gift()]));
  return face;
}

function placeButton(place, model, actions, asCard) {
  const today = model.today === place.id;
  const done = !!model.done[place.id];
  let chip = "place-chip";
  if (place.x < 22) chip += " chip-start";
  else if (place.x > 78) chip += " chip-end";
  const btn = el("button", {
    type: "button",
    class: (asCard ? "place-card" : "place") + (today ? " is-today" : "") + (done ? " is-done" : ""),
    style: asCard ? "" : "left:" + place.x + "%;top:" + place.y + "%",
    "aria-label": place.name,
  });
  if (asCard) {
    btn.append(placeCardFace(place, done));
  } else {
    const lamp = el("span", { class: done ? "lantern is-lit" : "lantern" }, [lantern()]);
    btn.append(lamp);
    if (!place.open) btn.append(el("span", { class: "closed-gift" }, [gift()]));
    btn.append(el("span", { class: chip, text: place.name }));
  }
  btn.addEventListener("click", function () {
    if (!place.open) {
      const icon = btn.querySelector(".closed-gift");
      if (icon) {
        icon.classList.remove("is-wiggle");
        void icon.offsetWidth;
        icon.classList.add("is-wiggle");
      }
      actions.onSoon(place.id);
      return;
    }
    actions.onPlace(place.id);
  });
  return btn;
}

function wireHold(node, onReset) {
  function start(event) {
    if (holdTimer) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    node.classList.add("holding");
    holdTimer = setTimeout(function () {
      holdTimer = null;
      node.classList.remove("holding");
      onReset();
    }, 2000);
  }
  function cancel() {
    cancelHold();
    node.classList.remove("holding");
  }
  node.addEventListener("pointerdown", start);
  node.addEventListener("pointerup", cancel);
  node.addEventListener("pointerleave", cancel);
  node.addEventListener("pointercancel", cancel);
  node.addEventListener("contextmenu", function (event) { event.preventDefault(); });
  node.addEventListener("keydown", function (event) {
    if (event.key !== " " && event.key !== "Enter") return;
    if (event.repeat) return;
    event.preventDefault();
    start({ pointerType: "key", button: 0 });
  });
  node.addEventListener("keyup", function (event) {
    if (event.key === " " || event.key === "Enter") cancel();
  });
  node.addEventListener("blur", cancel);
}
