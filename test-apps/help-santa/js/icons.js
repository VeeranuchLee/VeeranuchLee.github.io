/* Inline icons. No picture-font characters. */

import { svg } from "./dom.js?v=7ffc1150b-20261218175958";

function stroke(d, extra) {
  return svg("path", Object.assign({
    d: d,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.8",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }, extra || {}));
}

export function house() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, [
    stroke("M4 11 L12 4 L20 11 V20 H4 Z"),
    stroke("M10 20 V14 H14 V20"),
  ]);
}

export function speaker() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, [
    svg("path", { d: "M4 9 H8 L13 5 V19 L8 15 H4 Z", fill: "currentColor" }),
    stroke("M16 9 Q19 12 16 15"),
    stroke("M17.5 6.5 Q22 12 17.5 17.5"),
  ]);
}

export function bulb() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon bulb-icon", "aria-hidden": "true" }, [
    svg("ellipse", {
      cx: "12", cy: "9", rx: "6.1", ry: "6.5",
      fill: "#ffe28a", stroke: "currentColor", "stroke-width": "1.7",
    }),
    svg("path", {
      d: "M9.6 8.1 h1.1 L12 10.6 l1.3-2.5 h1.1",
      fill: "none", stroke: "#a3262e", "stroke-width": "1.35",
      "stroke-linecap": "round", "stroke-linejoin": "round",
    }),
    svg("path", {
      d: "M9.3 14.4 h5.4 l-.5 1.5 h-4.4 z",
      fill: "currentColor",
    }),
    svg("rect", { x: "9", y: "16.2", width: "6", height: "1.7", rx: "0.4", fill: "currentColor" }),
    svg("rect", { x: "9.4", y: "18.4", width: "5.2", height: "1.55", rx: "0.4", fill: "currentColor" }),
    svg("rect", { x: "10", y: "20.4", width: "4", height: "1.45", rx: "0.5", fill: "currentColor" }),
  ]);
}

export function gear() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, [
    svg("circle", { cx: "12", cy: "12", r: "3.2", fill: "none", stroke: "currentColor", "stroke-width": "1.8" }),
    stroke("M12 3 v2.2 M12 18.8 V21 M3 12 h2.2 M18.8 12 H21 M5.6 5.6 l1.6 1.6 M16.8 16.8 l1.6 1.6 M18.4 5.6 l-1.6 1.6 M7.2 16.8 l-1.6 1.6"),
  ]);
}

export function holdRing() {
  return svg("svg", { viewBox: "0 0 24 24", class: "hold-svg", "aria-hidden": "true" }, [
    svg("circle", {
      cx: "12",
      cy: "12",
      r: "10",
      class: "hold-ring",
      pathLength: "100",
      fill: "none",
      stroke: "#d9a84a",
      "stroke-width": "2",
    }),
  ]);
}

export function lantern() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, [
    stroke("M12 2 v3"),
    svg("rect", { x: "7.2", y: "5", width: "9.6", height: "12", rx: "2", fill: "currentColor" }),
    stroke("M9 20.5 h6"),
  ]);
}

export function gift() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, [
    svg("rect", { x: "4", y: "10", width: "16", height: "10", rx: "2", fill: "#a3262e" }),
    svg("rect", { x: "3", y: "7", width: "18", height: "4", rx: "1.2", fill: "#d9a84a" }),
    svg("path", { d: "M12 7 v13", stroke: "#f7efe2", "stroke-width": "2" }),
    svg("path", { d: "M12 7 C10 3 7 4 8 7 M12 7 C14 3 17 4 16 7", fill: "none", stroke: "#f7efe2", "stroke-width": "1.4" }),
  ]);
}

export function star() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon star-icon", "aria-hidden": "true" }, [
    svg("path", {
      d: "M12 3.2 L14.6 8.8 L20.6 9.4 L16.1 13.5 L17.4 19.6 L12 16.6 L6.6 19.6 L7.9 13.5 L3.4 9.4 L9.4 8.8 Z",
      fill: "currentColor",
    }),
  ]);
}

export function crossMark() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon cross-icon", "aria-hidden": "true" }, [
    stroke("M7 7 L17 17 M17 7 L7 17", { "stroke-width": "2.4" }),
  ]);
}

export function backArrow() {
  return svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, [
    stroke("M14 6 L8 12 L14 18", { "stroke-width": "2.4" }),
  ]);
}

export function helperFigure(kind) {
  const young = kind === "young";
  return svg("svg", { viewBox: "0 0 120 160", class: "helper-art", "aria-hidden": "true" }, [
    svg("circle", { cx: "60", cy: young ? "52" : "46", r: young ? "26" : "24", fill: "#f3d2b5" }),
    svg("path", {
      d: young
        ? "M34 50 Q60 20 86 50 Q78 30 60 28 Q42 30 34 50"
        : "M32 42 Q60 14 88 42 Q76 22 60 20 Q44 22 32 42",
      fill: young ? "#4a3428" : "#2c211c",
    }),
    svg("circle", { cx: "50", cy: young ? "54" : "48", r: "2.5", fill: "#3a2a22" }),
    svg("circle", { cx: "70", cy: young ? "54" : "48", r: "2.5", fill: "#3a2a22" }),
    svg("path", {
      d: young ? "M52 64 Q60 70 68 64" : "M52 58 Q60 64 68 58",
      fill: "none",
      stroke: "#a3262e",
      "stroke-width": "2",
      "stroke-linecap": "round",
    }),
    svg("path", {
      d: young
        ? "M38 90 Q60 78 82 90 L88 152 H32 Z"
        : "M30 82 Q60 68 90 82 L98 156 H22 Z",
      fill: young ? "#235c3f" : "#a3262e",
    }),
    svg("path", {
      d: young ? "M42 104 H78" : "M36 96 H84",
      stroke: "#d9a84a",
      "stroke-width": "7",
      fill: "none",
      "stroke-linecap": "round",
    }),
  ]);
}

export function treeBackdrop() {
  return svg("svg", { viewBox: "0 0 200 240", class: "tree-art", "aria-hidden": "true" }, [
    svg("path", { d: "M100 8 L150 78 H124 L162 140 H128 L176 210 H24 L72 140 H38 L76 78 H50 Z", fill: "#235c3f" }),
    svg("rect", { x: "88", y: "210", width: "24", height: "22", rx: "3", fill: "#6b3f2a" }),
    svg("circle", { cx: "100", cy: "18", r: "8", fill: "#d9a84a" }),
  ]);
}
