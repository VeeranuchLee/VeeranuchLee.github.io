/* Paint-palette helper. Pose and speech bubble. No name. The Guide switch shows or hides it. */

const STORAGE_KEY = 'art-studio-guide';
const OLD_KEY = 'art-studio-helper';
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
  brush: 'Brush: drag on the page to paint.',
  pencil: 'Pencil: drag on the page for a thin line.',
  eraser: 'Eraser: rub out on this sheet only.',
  fill: 'Fill: tap inside a shape to pour colour.',
  line: 'Line: drag from one end to the other.',
  rectangle: 'Rectangle: drag to make it bigger.',
  ellipse: 'Oval: drag to make it bigger.',
  text: 'Words: tap the page, type, then tap return.',
  sticker: 'Stickers: pick one, then tap the page.',
  picker: 'Catch colour: tap a colour on your page to use it.',
};

const BUSY_DRAW = 'Drawing. Lift the button when the mark is done.';
const BUSY_DRAW_TOUCH = 'Drawing...';

function coarsePointer() {
  try {
    return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  } catch (err) {
    return false;
  }
}

/** The Guide switch. A child who had chosen Hide helper keeps that choice. */
function readOn() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'on' || saved === 'off') return saved === 'on';
    if (localStorage.getItem(OLD_KEY) !== 'hidden') return true;
    localStorage.setItem(STORAGE_KEY, 'off');
    return false;
  } catch (err) { return true; }
}

function storeOn(on) {
  try { localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off'); }
  catch (err) { /* remembered for this visit only */ }
}

export function createHelper(els) {
  let on = readOn();
  let noticeTimer = 0;
  let tool = 'brush';
  let busy = false;
  let busyLine = '';
  let happyLine = '';
  let happyTimer = 0;

  function paint() {
    els.panel.hidden = !on;
    const label = on ? 'Hide helper' : 'Show helper';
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

  /* With the guide off, news that matters (saved, not saved, video ready) still shows. */
  function notice(line) {
    if (!els.notice) return;
    if (noticeTimer) clearTimeout(noticeTimer);
    els.notice.textContent = line;
    els.notice.hidden = false;
    noticeTimer = setTimeout(() => {
      noticeTimer = 0;
      els.notice.hidden = true;
    }, HAPPY_MS);
  }

  function cheer(line, important) {
    if (important && !els.tip.getClientRects().length) notice(line);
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

  function setOn(value) {
    on = !!value;
    storeOn(on);
    paint();
  }

  paint();
  try {
    const query = window.matchMedia('(pointer: coarse)');
    const onChange = () => paint();
    if (typeof query.addEventListener === 'function') query.addEventListener('change', onChange);
    else if (typeof query.addListener === 'function') query.addListener(onChange);
  } catch (err) { /* the tip already matches this load */ }
  return { setTool, setBusy, cheer, setOn, isOn: () => on };
}
