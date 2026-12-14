/* Paint-palette helper. Pose and speech bubble. No name. */

const STORAGE_KEY = 'art-studio-helper';
const HAPPY_MS = 2500;

const POSES = {
  calm: new URL('../assets/helper/gpu.webp', import.meta.url).href,
  busy: new URL('../assets/helper/gpu-busy.webp', import.meta.url).href,
  happy: new URL('../assets/helper/gpu-happy.webp', import.meta.url).href,
};

const TIPS = {
  brush: 'Brush: hold the left button and draw. Right button paints with your second colour.',
  pencil: 'Pencil: a thin line for details. Right button paints with your second colour.',
  eraser: 'Eraser: rub out marks on this layer only.',
  fill: 'Fill: click inside a shape to pour colour. Right button uses your second colour.',
  line: 'Line: drag between two points. Hold Shift to snap the angle.',
  rectangle: 'Rectangle: drag across the page. Turn on Filled shape for a solid block.',
  ellipse: 'Ellipse: drag to draw a round shape. Hold Shift for a circle.',
  text: 'Text: click the canvas, type, then press Enter.',
  sticker: 'Sticker: choose one below, then click the canvas to stamp it.',
  picker: 'Colour picker: click a colour on the canvas to catch it.',
};

const TOUCH_TIPS = {
  brush: 'Brush: drag your finger or pencil to paint. Use \'Paint with\' to switch to your second colour.',
  pencil: 'Pencil: drag your finger or pencil for a thin line. Use \'Paint with\' to switch to your second colour.',
  eraser: 'Eraser: rub with your finger or pencil. It only clears this layer.',
  fill: 'Fill: tap inside a shape to pour colour. Use \'Paint with\' to pour your second colour.',
  line: 'Line: drag between two points.',
  rectangle: 'Rectangle: drag across the page. Turn on Filled shape for a solid block.',
  ellipse: 'Ellipse: drag to draw a round shape. Turn on Filled shape for a solid block.',
  text: 'Text: tap the canvas, type, then press Enter.',
  sticker: 'Sticker: choose one below, then tap the canvas to stamp it.',
  picker: 'Colour picker: tap a colour on the canvas to catch it. Use \'Paint with\' to catch it as your second colour.',
};

const BUSY_DRAW = 'Drawing. Lift the button when the mark is done.';
const BUSY_DRAW_TOUCH = 'Drawing. Lift your finger or pencil when the mark is done.';

function coarsePointer() {
  try {
    return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  } catch (err) {
    return false;
  }
}

function readHidden() {
  try { return localStorage.getItem(STORAGE_KEY) === 'hidden'; }
  catch (err) { return false; }
}

function storeHidden(hidden) {
  try { localStorage.setItem(STORAGE_KEY, hidden ? 'hidden' : 'shown'); }
  catch (err) { /* the button still shows the choice */ }
}

export function createHelper(els) {
  let hidden = readHidden();
  let tool = 'brush';
  let busy = false;
  let busyLine = '';
  let happyLine = '';
  let happyTimer = 0;

  function paint() {
    els.panel.hidden = hidden;
    const label = hidden ? 'Show helper' : 'Hide helper';
    const span = els.button.querySelector('span');
    if (span) span.textContent = label;
    els.button.setAttribute('aria-label', label);
    els.button.title = label;
    const pose = busy ? 'busy' : (happyLine ? 'happy' : 'calm');
    if (els.img.dataset.pose !== pose) {
      els.img.dataset.pose = pose;
      els.img.src = POSES[pose];
    }
    const tips = coarsePointer() ? TOUCH_TIPS : TIPS;
    let line = tips[tool] || tips.brush;
    if (busy && busyLine) line = busyLine;
    else if (happyLine) line = happyLine;
    if (els.tip.textContent !== line) els.tip.textContent = line;
  }

  function setTool(name) {
    tool = TIPS[name] ? name : 'brush';
    paint();
  }

  function setBusy(on, line) {
    busy = !!on;
    busyLine = busy ? (line || (coarsePointer() ? BUSY_DRAW_TOUCH : BUSY_DRAW)) : '';
    paint();
  }

  function cheer(line) {
    busy = false;
    busyLine = '';
    happyLine = line;
    if (happyTimer) clearTimeout(happyTimer);
    happyTimer = setTimeout(() => {
      happyLine = '';
      happyTimer = 0;
      paint();
    }, HAPPY_MS);
    paint();
  }

  function toggle() {
    hidden = !hidden;
    storeHidden(hidden);
    paint();
  }

  paint();
  try {
    const query = window.matchMedia('(pointer: coarse)');
    const onChange = () => paint();
    if (typeof query.addEventListener === 'function') query.addEventListener('change', onChange);
    else if (typeof query.addListener === 'function') query.addListener(onChange);
  } catch (err) { /* the tip already matches this load */ }
  return { setTool, setBusy, cheer, toggle };
}
