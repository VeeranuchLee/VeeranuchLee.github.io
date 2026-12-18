/* Vanilla, alive: she breathes, blinks now and then, and hops when a present goes on
   the sleigh (owner, 2026-12-18: "vanilla looks static too").

   The blink is an overlay the size of her own picture, made by tools/blink-patch.py from
   that same picture, so the lids sit exactly on her eyes. All motion is CSS (see
   "Vanilla's idle life" in styles.css) and stops under prefers-reduced-motion. */

import { el } from "./dom.js?v=76123d548-20261218165013";

const BLINKS = { "vanilla-scarf-point": true, "vanilla-scarf-cheer": true };

export function vanillaFigure(pose, className) {
  const wrap = el("span", { class: "vanilla-life " + (className || ""), "aria-hidden": "true" });
  const body = el("span", { class: "vanilla-breath" });
  const img = el("img", { src: "assets/art/" + pose + ".webp", alt: "", class: "vanilla-pic", draggable: "false" });
  img.addEventListener("error", function () { wrap.classList.add("missing"); });
  body.append(img);
  if (BLINKS[pose]) {
    body.append(el("img", { src: "assets/art/" + pose + "-blink.webp", alt: "", class: "vanilla-blink", draggable: "false" }));
  }
  wrap.append(body);
  return wrap;
}

/* A happy hop, once. */
export function hop(node) {
  if (!node) return;
  node.classList.remove("is-hop");
  void node.offsetWidth;
  node.classList.add("is-hop");
  node.addEventListener("animationend", function done(e) {
    if (e.target !== node) return;
    node.classList.remove("is-hop");
    node.removeEventListener("animationend", done);
  });
}
