/* Shared job chrome: house, title, ladder, speaker, hint, dots, reward. */

import { el } from "./dom.js?v=7ffc1150b-20261218175958";
import { house, speaker, bulb } from "./icons.js?v=7ffc1150b-20261218175958";
import { vanillaFigure, hop } from "./vanilla.js?v=7ffc1150b-20261218175958";

function picture(src, className) {
  const img = el("img", { src: src, alt: "", class: className });
  img.addEventListener("error", function () {
    img.replaceWith(el("span", { class: className + " missing", "aria-hidden": "true" }));
  });
  return img;
}

export function mount(root, actions) {
  root.replaceChildren();
  root.classList.remove("has-overlay");
  const bar = el("header", { class: "job-bar" });
  const home = el("button", { type: "button", class: "tap icon-btn", "aria-label": "Back to the village" }, [house()]);
  home.addEventListener("click", actions.onHome);
  const title = el("h1", { class: "job-title" });
  const ladder = el("div", { class: "ladder", "aria-hidden": "true" });
  const steps = [];
  for (let i = 0; i < 6; i++) {
    const step = el("span", { class: "ladder-step", style: "--step:" + (i + 1) });
    steps.push(step);
    ladder.append(step);
  }
  const speak = el("button", { type: "button", class: "tap icon-btn", "aria-label": "Hear it again" }, [speaker()]);
  speak.addEventListener("click", actions.onSpeak);
  const hintBtn = el("button", { type: "button", class: "tap icon-btn", "aria-label": "Hint" }, [bulb()]);
  hintBtn.addEventListener("click", actions.onHint);
  bar.append(home, title, ladder, speak, hintBtn);

  const hintBanner = el("p", { class: "hint-banner", hidden: true });
  const board = el("div", { class: "job-board" });
  const dots = el("div", { class: "round-dots", "aria-hidden": "true" });
  const dotNodes = [];
  for (let i = 0; i < 5; i++) {
    const dot = el("span", { class: "dot" });
    dotNodes.push(dot);
    dots.append(dot);
  }
  const between = el("div", { class: "overlay", hidden: true });
  const reward = el("div", { class: "overlay reward", hidden: true });
  root.append(bar, hintBanner, board, dots, between, reward);

  return {
    board: board,
    setTitle: function (text) { title.textContent = text; },
    setLevel: function (n) {
      steps.forEach(function (step, index) {
        step.classList.toggle("is-on", index < n);
      });
    },
    setDots: function (done) {
      dotNodes.forEach(function (dot, index) {
        dot.classList.toggle("is-on", index < done);
      });
    },
    setHint: function (text) {
      if (!text) {
        hintBanner.hidden = true;
        hintBanner.textContent = "";
        return;
      }
      hintBanner.hidden = false;
      hintBanner.textContent = text;
    },
    showBetween: function (message, onNext) {
      reward.hidden = true;
      reward.replaceChildren();
      between.hidden = false;
      root.classList.add("has-overlay");
      between.replaceChildren(
        vanillaFigure("vanilla-scarf-cheer", "cheer"),
        el("p", { class: "overlay-copy", text: message }),
      );
      hop(between.firstChild);
      const next = el("button", { type: "button", class: "tap primary", text: "Next" });
      next.addEventListener("click", onNext);
      between.append(next);
      next.focus();
    },
    hideBetween: function () {
      if (reward.hidden) root.classList.remove("has-overlay");
      between.hidden = true;
      between.replaceChildren();
    },
    showReward: function (handlers) {
      between.hidden = true;
      between.replaceChildren();
      reward.hidden = false;
      root.classList.add("has-overlay");
      const sleigh = el("div", { class: "sleigh-strip" });
      sleigh.append(picture("assets/art/santa-sleigh.webp", "sleigh-art"));
      sleigh.append(picture("assets/art/present-gold.webp", "reward-present"));
      const actions = el("div", { class: "reward-actions" });
      const again = el("button", { type: "button", class: "tap primary", text: "Play again" });
      again.addEventListener("click", handlers.onAgain);
      const homeBtn = el("button", { type: "button", class: "tap", text: "Back to the village" });
      homeBtn.addEventListener("click", handlers.onHome);
      actions.append(again, homeBtn);
      reward.replaceChildren(
        sleigh,
        el("p", { class: "overlay-copy", text: "The present is on the sleigh. Thank you!" }),
        actions,
      );
      again.focus();
    },
    hideReward: function () {
      if (between.hidden) root.classList.remove("has-overlay");
      reward.hidden = true;
      reward.replaceChildren();
    },
  };
}
