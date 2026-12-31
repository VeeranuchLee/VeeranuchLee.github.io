/* Small DOM helpers. UI modules only. */

export function el(tag, props, kids) {
  const node = document.createElement(tag);
  attrs(node, props);
  append(node, kids);
  return node;
}

export function svg(name, props, kids) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  attrs(node, props);
  append(node, kids);
  return node;
}

export function art(src, className) {
  const img = el("img", { src: src, alt: "", class: className || "art" });
  img.addEventListener("error", function () {
    const spot = el("span", { class: (className || "art") + " missing", "aria-hidden": "true" });
    img.replaceWith(spot);
  });
  return img;
}

function attrs(node, props) {
  if (!props) return;
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.setAttribute("class", value);
    else if (key === "text") node.textContent = String(value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
}

function append(node, kids) {
  if (kids == null) return;
  const list = Array.isArray(kids) ? kids : [kids];
  for (const kid of list) {
    if (kid == null || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
}
