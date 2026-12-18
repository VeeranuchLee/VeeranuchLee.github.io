/* The sleigh finale, about 30 seconds, shown when all ten presents are on the sleigh.
   Four scenes: the sleigh ready in the village, up over the snowy roofs, on to a sunny
   beach, and a thank-you card with "Watch again" and "Back to the village". Every line is
   read in Alice's voice (finale.1 .. finale.4, finale.choices). */

import { el } from "./dom.js?v=7ffc1150b-20261218175958";
import { house } from "./icons.js?v=7ffc1150b-20261218175958";
import { playChain, stop } from "./voice.js?v=7ffc1150b-20261218175958";
import { bells, chime, sparkle, whoosh } from "./sound.js?v=7ffc1150b-20261218175958";
import { setMode as setAir } from "./ambient.js?v=7ffc1150b-20261218175958";
import { vanillaFigure, hop } from "./vanilla.js?v=7ffc1150b-20261218175958";

const SCENES = [
  { plate: "village-map", line: "finale.1", text: "Every present is on the sleigh. Santa's sleigh is ready!", ms: 6500, fly: "ready" },
  { plate: "finale-snow", line: "finale.2", text: "Up and away, over the snowy roofs.", ms: 9000, fly: "snow" },
  { plate: "finale-beach", line: "finale.3", text: "Then far across the world, to a warm, sunny beach.", ms: 9000, fly: "beach" },
];
const THANKS = "Santa says thank you, helper. Merry Christmas!";
const CHOICES = "Watch again, or go back to the village.";

let timers = [];

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function later(fn, ms) {
  timers.push(setTimeout(fn, ms));
}

function picture(src, className) {
  const img = el("img", { src: src, alt: "", class: className, draggable: "false" });
  img.addEventListener("error", function () {
    img.replaceWith(el("span", { class: className + " missing", "aria-hidden": "true" }));
  });
  return img;
}

function team() {
  const group = el("div", { class: "fin-team", "aria-hidden": "true" });
  group.append(picture("assets/art/reindeer.webp", "fin-reindeer"));
  group.append(picture("assets/art/santa-sleigh.webp", "fin-sleigh"));
  return group;
}

export function renderFinale(root, actions) {
  clearTimers();
  root.replaceChildren();
  const stage = el("div", { class: "fin-stage" });
  const plate = el("div", { class: "fin-plate" });
  const flyer = team();
  const caption = el("p", { class: "fin-caption" });
  const home = el("button", { type: "button", class: "tap icon-btn fin-home", "aria-label": "Back to the village" }, [house()]);
  home.addEventListener("click", function () { leave(); });
  stage.append(plate, flyer, caption);
  root.append(stage, home);

  function leave() {
    clearTimers();
    stop();
    actions.onBack();
  }

  function scene(i) {
    if (i >= SCENES.length) {
      thanks();
      return;
    }
    const s = SCENES[i];
    plate.style.backgroundImage = "url(assets/art/" + s.plate + ".webp)";
    plate.classList.remove("is-in");
    void plate.offsetWidth;
    plate.classList.add("is-in");
    flyer.className = "fin-team fly-" + s.fly;
    caption.textContent = s.text;
    setAir(s.fly === "beach" ? "sun" : "scene");
    playChain([s.line]);
    if (s.fly === "ready") chime();
    else {
      whoosh();
      bells();
      later(bells, 2600);
    }
    later(function () { scene(i + 1); }, s.ms);
  }

  function thanks() {
    actions.onSeen();
    setAir("scene");
    stage.replaceChildren();
    const card = el("div", { class: "fin-card" });
    const art = el("div", { class: "fin-card-art" });
    art.append(picture("assets/art/santa-wave.webp", "fin-santa"));
    const pup = vanillaFigure("vanilla-scarf-cheer", "fin-vanilla");
    art.append(pup);
    later(function () { hop(pup); }, 500);
    card.append(art, el("p", { class: "fin-thanks", text: THANKS }));
    const buttons = el("div", { class: "reward-actions" });
    const again = el("button", { type: "button", class: "tap primary", text: "Watch again" });
    again.addEventListener("click", function () { renderFinale(root, actions); });
    const back = el("button", { type: "button", class: "tap", text: "Back to the village" });
    back.addEventListener("click", leave);
    buttons.append(again, back);
    card.append(buttons);
    stage.append(card);
    chime();
    sparkle();
    playChain(["finale.4", "finale.choices"]);
  }

  scene(0);
  return { destroy: function () { clearTimers(); } };
}

export function cancelFinale() {
  clearTimers();
}

export const FINALE_TEXT = { lines: SCENES.map(function (s) { return [s.line, s.text]; }).concat([["finale.4", THANKS], ["finale.choices", CHOICES]]) };
