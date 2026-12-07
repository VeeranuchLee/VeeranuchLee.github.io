/** Soft stand-ins. A missing WebP is removed and the colour underneath stays. */

const TONES = {
  "key-art": "#e7c3b0",
  "staff-pim": "#e7b3c4",
  "staff-hospitalist": "#c9d5c2",
  "staff-visitor": "#e6c98a",
  "staff-rn": "#f0d0c4",
  "staff-aide": "#d5c6b0",
  "staff-radiographer": "#c5d4d8",
  "staff-pharmacist": "#d8c8e4",
  "staff-clerk": "#e4d7c4",
  "patient-child": "#f3d6a8",
  "patient-teen": "#e7c4b4",
  "patient-adult": "#d9c4ae",
  "patient-elder": "#cfc3b4",
  "room-clinic": "#f0dcc8",
  "room-ward": "#e7d3c4",
  "room-icu": "#d5dde4",
  "room-theatre": "#e4d6cf",
  "room-lab": "#dce6d4",
  "room-scanner": "#d4dde6",
  "room-waiting": "#f3e2cc",
  "room-records": "#e6dcc8",
  "bug-copper-cough": "#d9894a",
  "bug-lantern-lung": "#e6c15a",
  "bug-tide-fever": "#6aa8b5",
  "bug-glassbone-fever": "#d8e4ee",
  "bug-echo-heart": "#d46b7a",
  "bug-moth-memory": "#c8b4dc",
  "bug-starsalt-kidneys": "#7aa8c4",
  "bug-velvet-shock": "#8e4d6e",
  "bug-glimmer-blues": "#7f8fd0",
  "bug-kite-fracture": "#d8b07a",
};

export function hasArt(id) {
  return Object.prototype.hasOwnProperty.call(TONES, id);
}

/** A soft colour for an illness without a picture, so wards still read at a glance. */
const SPARE = ["#e7b98f", "#b9cfa5", "#a9c3d6", "#d9b2c9", "#e8d28c", "#b8b0dc", "#d7a79b", "#9fc7bf", "#e3bfa2", "#c7c0a6"];

export function tone(id) {
  if (!TONES[id] && String(id).startsWith("bug-")) {
    let h = 0;
    for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return SPARE[h % SPARE.length];
  }
  return TONES[id] || "#e4d4c4";
}

export function roomArt(kind) {
  if (kind === "ct" || kind === "mri") return "room-scanner";
  if (kind === "waiting") return "room-waiting";
  if (kind === "records") return "room-records";
  if (kind === "clinic" || kind === "ward" || kind === "icu" || kind === "theatre" || kind === "lab") {
    return "room-" + kind;
  }
  return "room-waiting";
}

/** Call after painting. An image that 404s is removed; the colour frame remains. */
export function bindArt(root) {
  if (!root) return;
  root.querySelectorAll("[data-art]").forEach((el) => {
    if (el.querySelector("img")) return;
    // Only the pictures that were drawn. The other illnesses keep their colour.
    if (!Object.prototype.hasOwnProperty.call(TONES, el.getAttribute("data-art"))) return;
    const img = document.createElement("img");
    img.alt = "";
    img.addEventListener("error", () => img.remove());
    img.src = "assets/" + el.getAttribute("data-art") + ".webp";
    el.appendChild(img);
  });
}
