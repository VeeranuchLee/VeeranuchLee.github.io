/* The easier touch layout (owner, 2026-12-23: "make the UI easier").
 *
 * On a finger or pencil screen this file moves the real buttons to friendlier places and
 * gives them friendlier words. Every id, data-action and event stays the same, and on a
 * mouse screen everything goes back exactly where index.html put it. The look is in
 * styles.css under `@media (pointer: coarse)`. */

import { STICKERS } from './stickers.js?v=3141c5e42-20261223174705';

/** Words a child reads on a touch screen. The computer layout keeps the words in index.html. */
export const TOUCH_WORDS = [
  ['[data-tool="ellipse"]', 'Oval'],
  ['[data-tool="text"]', 'Words'],
  ['[data-tool="sticker"]', 'Stickers'],
  ['[data-tool="picker"]', 'Catch colour'],
  ['#clear-layer', 'Clear sheet'],
  ['.btn-download', 'Download picture'],
  ['[data-mode="draw"]', 'Hide pages'],
  ['[data-mode="animate"]', 'Show pages'],
  ['#add-frame', 'Add page'],
  ['#copy-frame', 'Copy page'],
  ['#delete-frame', 'Delete page'],
  ['#prev-frame', 'Back'],
  ['#next-frame', 'Next'],
  ['#onion', 'Page before'],
  ['#loop', 'Repeat'],
  ['#add-layer', 'Add sheet'],
  ['#delete-layer', 'Delete sheet'],
  ['#layer-up', 'Move up'],
  ['#layer-down', 'Move down'],
  ['.panel.layers h2', 'Sheets'],
  ['label[data-part="opacity"]', 'See-through'],
  ['label[data-part="size"]', 'Exact size'],
  ['label[data-part="filled"]', 'Filled in'],
  ['label[data-part="font"]', 'Letters'],
  ['#font option[value="sans"]', 'Plain'],
  ['#font option[value="serif"]', 'Storybook'],
  ['#font option[value="rounded"]', 'Round'],
  ['#font option[value="mono"]', 'Computer'],
  ['#fps option[value="4"]', 'Slow'],
  ['#fps option[value="6"]', 'Normal'],
  ['#fps option[value="8"]', 'Fast'],
  ['#fps option[value="12"]', 'Very fast'],
];

/** Real controls and the touch-only slot each one moves to. */
export const MOVES = [
  ['[data-tool="line"]', 'shape-slot'],
  ['[data-tool="rectangle"]', 'shape-slot'],
  ['[data-tool="ellipse"]', 'shape-slot'],
  ['label[data-part="filled"]', 'shape-slot'],
  ['label[data-part="font"]', 'font-slot'],
  ['[data-tool="pencil"]', 'more-draw'],
  ['[data-tool="picker"]', 'more-draw'],
  ['#clear-layer', 'more-draw'],
  ['label[data-part="opacity"]', 'more-paint'],
  ['label[data-part="size"]', 'more-paint'],
  ['.wells', 'more-colours-two'],
  ['#paint-with', 'more-colours-two'],
  ['.btn-download', 'more-draw'],
  ['#add-frame', 'page-make'],
  ['#copy-frame', 'page-make'],
  ['.modes', 'mode-slot'],
  ['#helper-img', 'show-me-face'],
  ['#helper-panel', 'tip-slot'],
];

/** The pots a child sees first. The rest are one tap away under More colours. */
export const MAIN_SWATCHES = [
  '#E84A5F', '#F08A24', '#F2C200', '#5CB85C', '#2BB5A0', '#3B82F6',
  '#6D4EE8', '#E84393', '#A97142', '#999999', '#FFFFFF', '#000000',
];

const SHAPES = ['line', 'rectangle', 'ellipse'];
const DOTS = {
  brush: [4, 8, 12, 24, 44, 72],
  eraser: [8, 12, 24, 36, 54, 80],
  shape: [4, 12, 28],
  text: [16, 32, 60],
  sticker: [12, 22, 40],
};

export function dotKind(tool) {
  if (SHAPES.includes(tool)) return 'shape';
  return DOTS[tool] ? tool : null;
}

/** Which dot is lit for this size: the nearest one. */
export function nearestDot(sizes, size) {
  return sizes.reduce((best, n) => (Math.abs(n - size) < Math.abs(best - size) ? n : best), sizes[0]);
}

export function sheetName(index, count) {
  if (count <= 1) return 'Sheet';
  if (index === count - 1) return 'Top sheet';
  if (index === 0) return 'Bottom sheet';
  return count === 3 ? 'Middle sheet' : 'Middle sheet ' + index;
}

const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(pointer: coarse)') : null;
export const isTouch = () => !!(query && query.matches);

function labelNode(node) {
  const span = node.querySelector(':scope > span:not(.sr-only):not([id])');
  if (span && node.tagName === 'BUTTON') return span;
  return Array.from(node.childNodes).filter((n) => n.nodeType === 3 && n.nodeValue.trim())[0] || null;
}

export function createTouch({ onChange }) {
  const $ = (id) => document.getElementById(id);
  const originals = [];
  const markers = [];
  let on = false;
  let dotsFor = '';
  let shape = 'ellipse';
  let sheetsOpen = false;
  let allColours = false;
  let moreOwn = null;

  function arrange() {
    TOUCH_WORDS.forEach(([selector, word]) => {
      const node = document.querySelector(selector);
      const label = node && labelNode(node);
      if (!label) return;
      const aria = node.tagName === 'BUTTON' ? node.getAttribute('aria-label') : null;
      originals.push({ node, label, text: label.textContent, aria });
      label.textContent = word;
      if (aria) node.setAttribute('aria-label', word);
    });
    MOVES.forEach(([selector, slot]) => {
      const node = document.querySelector(selector);
      if (!node || !$(slot)) return;
      const marker = document.createComment('touch');
      node.replaceWith(marker);
      markers.push([marker, node]);
      $(slot).append(node);
    });
  }

  function restore() {
    while (markers.length) {
      const [marker, node] = markers.pop();
      marker.replaceWith(node);
    }
    while (originals.length) {
      const { node, label, text, aria } = originals.pop();
      label.textContent = text;
      if (aria) node.setAttribute('aria-label', aria);
    }
  }

  function update() {
    if (isTouch() === on) return;
    on = !on;
    if (on) arrange();
    else restore();
    dotsFor = '';
    if (onChange) onChange(on);
  }

  function dotPicture(kind, size, index, state) {
    if (kind === 'sticker') {
      const item = STICKERS.find((s) => s.id === state.stickerId);
      const img = document.createElement('img');
      img.alt = '';
      if (item) img.src = new URL('../assets/stickers/' + item.file, import.meta.url).href;
      img.style.height = [20, 32, 46][index] + 'px';
      return img;
    }
    const dot = document.createElement('span');
    if (kind === 'text') {
      dot.className = 'dot-letter';
      dot.textContent = 'A';
      dot.style.fontSize = [16, 26, 42][index] + 'px';
      return dot;
    }
    const px = Math.round(6 + Math.sqrt(size) * 4.2);
    dot.className = 'dot-round' + (kind === 'eraser' ? ' is-eraser' : '');
    dot.style.width = px + 'px';
    dot.style.height = px + 'px';
    return dot;
  }

  function syncDots(state) {
    const kind = dotKind(state.tool);
    const root = $('size-dots');
    $('size-panel').hidden = !kind;
    if (!kind) return;
    const key = kind + (kind === 'sticker' ? state.stickerId : '');
    if (key !== dotsFor) {
      dotsFor = key;
      root.replaceChildren();
      const names = DOTS[kind].length === 3 ? ['Small', 'Medium', 'Big'] : ['Tiny', 'Small', 'Medium', 'Big', 'Bigger', 'Biggest'];
      DOTS[kind].forEach((size, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.action = 'sizeDot';
        btn.dataset.size = String(size);
        btn.setAttribute('aria-label', names[i]);
        btn.title = names[i];
        btn.append(dotPicture(kind, size, i, state));
        root.append(btn);
      });
    }
    const lit = nearestDot(DOTS[kind], state.size);
    root.style.setProperty('--dot', state.colour);
    root.querySelectorAll('button').forEach((btn) => {
      btn.setAttribute('aria-pressed', Number(btn.dataset.size) === lit ? 'true' : 'false');
    });
  }

  /** While Pencil or Catch colour is in use, More tools wears its picture. */
  function showMoreFace(tool) {
    const face = $('more-face');
    if (!moreOwn) moreOwn = face.querySelector('svg');
    if (face.dataset.shown === tool) return;
    face.dataset.shown = tool;
    const svg = tool ? document.querySelector('[data-tool="' + tool + '"].tool-btn svg') : null;
    face.replaceChildren(svg ? svg.cloneNode(true) : moreOwn);
  }

  function decorateGroups() {
    document.querySelectorAll('[data-action="stickerGroup"]').forEach((btn) => {
      if (btn.querySelector('img')) return;
      const item = STICKERS.find((s) => s.group === btn.dataset.group);
      if (!item) return;
      const img = document.createElement('img');
      img.alt = '';
      img.className = 'touch-only';
      img.src = new URL('../assets/stickers/' + item.file, import.meta.url).href;
      btn.prepend(img);
    });
  }

  /** Called after every change on screen. `state` is a plain summary from app.js. */
  function sync(state) {
    const app = document.querySelector('.app');
    if (SHAPES.includes(state.tool)) shape = state.tool;
    if (!on) return;
    /* Not data-tool: that name belongs to the tool buttons, and selectors must find only them. */
    app.dataset.using = SHAPES.includes(state.tool) ? 'shape' : state.tool;
    app.classList.toggle('sheets-open', sheetsOpen);
    app.classList.toggle('all-colours', allColours);
    $('shapes').setAttribute('aria-pressed', SHAPES.includes(state.tool) ? 'true' : 'false');
    const hidden = state.tool === 'pencil' || state.tool === 'picker';
    $('more-tools').setAttribute('aria-pressed', hidden ? 'true' : 'false');
    showMoreFace(hidden ? state.tool : '');
    $('all-colours').setAttribute('aria-pressed', allColours ? 'true' : 'false');
    $('all-colours').textContent = allColours ? 'Fewer' : 'More';
    $('all-colours').setAttribute('aria-label', allColours ? 'Fewer colours' : 'More pots');
    $('solid-paint').hidden = state.opacity >= 100;
    syncDots(state);
    decorateGroups();
  }

  if (query) {
    if (typeof query.addEventListener === 'function') query.addEventListener('change', update);
    else if (typeof query.addListener === 'function') query.addListener(update);
  }

  return {
    update,
    sync,
    isOn: () => on,
    shape: () => shape,
    sheetsOpen: () => sheetsOpen,
    setSheetsOpen(value) { sheetsOpen = !!value; },
    toggleAllColours() { allColours = !allColours; },
  };
}
