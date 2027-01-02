/* Pure Art Studio logic. No DOM, no network. */

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;
export const MAX_LAYERS = 5;
export const MAX_FRAMES = 60;
export const HISTORY_LIMIT = 40;
export const FILL_TOLERANCE = 32;

export const VIDEO_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

/* With music (js/music.js): a container that names an audio codec first, so
   a browser that would record video-only under a bare type is not picked. */
export const VIDEO_AUDIO_MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export const SHORTCUTS = [
  { id: 'brush', combo: 'b', keys: 'B', label: 'Brush' },
  { id: 'pencil', combo: 'p', keys: 'P', label: 'Pencil' },
  { id: 'eraser', combo: 'e', keys: 'E', label: 'Eraser' },
  { id: 'fill', combo: 'f', keys: 'F', label: 'Fill' },
  { id: 'line', combo: 'l', keys: 'L', label: 'Line' },
  { id: 'rectangle', combo: 'r', keys: 'R', label: 'Rectangle' },
  { id: 'ellipse', combo: 'o', keys: 'O', label: 'Ellipse' },
  { id: 'text', combo: 't', keys: 'T', label: 'Text' },
  { id: 'sticker', combo: 's', keys: 'S', label: 'Sticker' },
  { id: 'picker', combo: 'i', keys: 'I', label: 'Colour picker' },
  { id: 'size-down', combo: '[', keys: '[', label: 'Smaller brush' },
  { id: 'size-up', combo: ']', keys: ']', label: 'Larger brush' },
  { id: 'swap', combo: 'x', keys: 'X', label: 'Swap colours' },
  { id: 'undo', combo: 'mod+z', keys: 'Ctrl/Cmd+Z', label: 'Undo' },
  { id: 'redo', combo: 'mod+shift+z', keys: 'Ctrl/Cmd+Shift+Z', label: 'Redo' },
  { id: 'redo-y', combo: 'mod+y', keys: 'Ctrl/Cmd+Y', label: 'Redo' },
  { id: 'save', combo: 'mod+s', keys: 'Ctrl/Cmd+S', label: 'Save' },
  { id: 'add-frame', combo: 'n', keys: 'N', label: 'Add frame' },
  { id: 'copy-frame', combo: 'shift+n', keys: 'Shift+N', label: 'Copy frame' },
  { id: 'prev-frame', combo: ',', keys: ',', label: 'Previous frame' },
  { id: 'next-frame', combo: '.', keys: '.', label: 'Next frame' },
  { id: 'play', combo: 'space', keys: 'Space', label: 'Play or stop' },
  { id: 'onion', combo: 'k', keys: 'K', label: 'Onion skin' },
  { id: 'sound', combo: 'm', keys: 'M', label: 'Sound on or off' },
  { id: 'voice', combo: 'v', keys: 'V', label: 'Voice on or off' },
  { id: 'guide', combo: 'g', keys: 'G', label: 'Guide on or off' },
  { id: 'mode-draw', combo: '1', keys: '1', label: 'Draw mode' },
  { id: 'mode-animate', combo: '2', keys: '2', label: 'Animate mode' },
  { id: 'help', combo: '?', keys: '?', label: 'Help' },
  { id: 'help-h', combo: 'h', keys: 'H', label: 'Help' },
  { id: 'cancel', combo: 'escape', keys: 'Escape', label: 'Close or cancel' },
];

let idSeed = 0;

function nextId(prefix) {
  idSeed += 1;
  return prefix + '-' + idSeed.toString(36) + '-' + Math.random().toString(36).slice(2, 7);
}

function nextLayerName(layers) {
  const used = new Set(layers.map((layer) => layer.name));
  let n = layers.length + 1;
  while (used.has('Layer ' + n)) n += 1;
  return 'Layer ' + n;
}

export function databaseName(pathname) {
  const path = String(pathname || '');
  const mark = '/test-apps/';
  const at = path.indexOf(mark);
  if (at === -1) return 'art-studio';
  const folder = path.slice(at + mark.length).split('/')[0];
  if (!folder) return 'art-studio';
  return 'art-studio@' + folder;
}

/** 'primary' or 'secondary'. A right button is always the second colour. */
export function colorForPress(button, paintWith) {
  if (Number(button) === 2) return 'secondary';
  if (paintWith === 'secondary') return 'secondary';
  return 'primary';
}

/** Touch or pen held still. Mouse holds do not count. */
export function longPressReached(pointerType, elapsedMs, movedPx) {
  if (pointerType !== 'touch' && pointerType !== 'pen') return false;
  const elapsed = Number(elapsedMs);
  const moved = Number(movedPx);
  if (!Number.isFinite(elapsed) || !Number.isFinite(moved)) return false;
  return elapsed >= 500 && moved <= 10;
}

/**
 * Width factor for a pen, from 0.4 to 1. Null leaves the size alone.
 * Mouse and touch never scale, and pressure 0 does not either.
 */
export function penPressureFactor(pointerType, pressure) {
  if (pointerType !== 'pen') return null;
  const amount = Number(pressure);
  if (!(amount > 0)) return null;
  const t = amount > 1 ? 1 : amount;
  return 0.4 + 0.6 * t;
}

/** A second touch within 150ms of a touch brush, pencil, or eraser stroke. */
export function shouldCancelPinchStroke(info) {
  const src = info || {};
  if (src.secondPointerType !== 'touch' || src.firstPointerType !== 'touch') return false;
  if (src.kind !== 'stroke') return false;
  if (src.tool !== 'brush' && src.tool !== 'pencil' && src.tool !== 'eraser') return false;
  if (src.secondPointerId == null || src.firstPointerId == null) return false;
  if (src.secondPointerId === src.firstPointerId) return false;
  const elapsed = Number(src.elapsedMs);
  if (!Number.isFinite(elapsed)) return false;
  return elapsed >= 0 && elapsed <= 150;
}

export function pickVideoMime(isTypeSupported, withAudio) {
  if (typeof isTypeSupported !== 'function') return null;
  const list = withAudio ? VIDEO_AUDIO_MIME_CANDIDATES : VIDEO_MIME_CANDIDATES;
  for (let i = 0; i < list.length; i += 1) {
    const mime = list[i];
    if (isTypeSupported(mime)) return mime;
  }
  return null;
}

export function artFileName(ext, date = new Date()) {
  const when = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = String(when.getFullYear())
    + pad(when.getMonth() + 1)
    + pad(when.getDate())
    + '-'
    + pad(when.getHours())
    + pad(when.getMinutes());
  const clean = String(ext == null ? 'png' : ext).replace(/^\./, '').replace(/[^a-z0-9]/gi, '') || 'png';
  return 'art-studio-' + stamp + '.' + clean;
}

/** Longer side of a sticker in canvas pixels: clamp(size * 10, 64, 480). */
export function stickerSize(size) {
  const n = Number(size);
  const scaled = (Number.isFinite(n) ? n : 0) * 10;
  return Math.min(480, Math.max(64, scaled));
}

/**
 * Passes needed so an animation lasts at least 3 seconds.
 * `repeat` (1, 2, 3, or 5) multiplies that count. `seconds` never exceeds 30.
 */
export function animationLoops(frames, fps, repeat = 1) {
  const parsedFrames = Math.floor(Number(frames));
  const frameCount = Number.isFinite(parsedFrames) && parsedFrames > 0 ? parsedFrames : 1;
  const parsedFps = Number(fps);
  const fpsValue = Number.isFinite(parsedFps) && parsedFps > 0 ? parsedFps : 6;
  const parsedRepeat = Number(repeat);
  const times = parsedRepeat === 2 || parsedRepeat === 3 || parsedRepeat === 5 ? parsedRepeat : 1;
  const minLoops = Math.max(1, Math.ceil((3 * fpsValue) / frameCount - 1e-9));
  const loops = minLoops * times;
  const naturalSeconds = (loops * frameCount) / fpsValue;
  const capped = naturalSeconds > 30;
  return {
    loops,
    seconds: capped ? 30 : naturalSeconds,
    capped,
  };
}

/**
 * 4-connected scanline flood fill. `color` is [r, g, b] or [r, g, b, a].
 * A pixel matches when every channel differs by at most `tolerance`.
 * Diagonal neighbours are not connected, so a one-pixel diagonal gap holds.
 * Returns how many pixels changed.
 */
export function floodFill(data, width, height, startX, startY, color, tolerance = 0) {
  const w = width | 0;
  const h = height | 0;
  if (!data || w <= 0 || h <= 0) return 0;
  const x0 = Math.floor(Number(startX));
  const y0 = Math.floor(Number(startY));
  if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) return 0;

  const tol = Math.max(0, Number(tolerance) || 0);
  const origin = (y0 * w + x0) * 4;
  const tr = data[origin];
  const tg = data[origin + 1];
  const tb = data[origin + 2];
  const ta = data[origin + 3];
  const fr = color[0] | 0;
  const fg = color[1] | 0;
  const fb = color[2] | 0;
  const fa = color.length > 3 && color[3] != null ? (color[3] | 0) : 255;
  if (tr === fr && tg === fg && tb === fb && ta === fa) return 0;

  const seen = new Uint8Array(w * h);
  const stack = [x0, y0];
  let filled = 0;

  function matches(px, py) {
    const vi = py * w + px;
    if (seen[vi]) return false;
    const o = vi * 4;
    return Math.abs(data[o] - tr) <= tol
      && Math.abs(data[o + 1] - tg) <= tol
      && Math.abs(data[o + 2] - tb) <= tol
      && Math.abs(data[o + 3] - ta) <= tol;
  }

  while (stack.length) {
    const y = stack.pop();
    let x = stack.pop();
    while (x > 0 && matches(x - 1, y)) x -= 1;
    let spanUp = false;
    let spanDown = false;
    while (x < w && matches(x, y)) {
      const vi = y * w + x;
      const o = vi * 4;
      seen[vi] = 1;
      data[o] = fr;
      data[o + 1] = fg;
      data[o + 2] = fb;
      data[o + 3] = fa;
      filled += 1;
      if (y > 0) {
        if (matches(x, y - 1)) {
          if (!spanUp) {
            stack.push(x, y - 1);
            spanUp = true;
          }
        } else spanUp = false;
      }
      if (y < h - 1) {
        if (matches(x, y + 1)) {
          if (!spanDown) {
            stack.push(x, y + 1);
            spanDown = true;
          }
        } else spanDown = false;
      }
      x += 1;
    }
  }
  return filled;
}

export class History {
  constructor(limit = HISTORY_LIMIT) {
    this.limit = limit;
    this.past = [];
    this.future = [];
  }

  push(entry) {
    this.past.push(entry);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  undo() {
    if (!this.past.length) return null;
    const entry = this.past.pop();
    this.future.push(entry);
    return entry;
  }

  redo() {
    if (!this.future.length) return null;
    const entry = this.future.pop();
    this.past.push(entry);
    return entry;
  }

  clear() {
    this.past = [];
    this.future = [];
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }
}

export function createProject() {
  return {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    fps: 6,
    onion: true,
    loop: true,
    layers: [
      { id: nextId('layer'), name: 'Background', visible: true },
      { id: nextId('layer'), name: 'Layer 2', visible: true },
    ],
    activeLayer: 1,
    frames: [{ id: nextId('frame') }],
    activeFrame: 0,
  };
}

export function addLayer(project, name) {
  if (project.layers.length >= MAX_LAYERS) return { ok: false, reason: 'max-layers' };
  const layer = {
    id: nextId('layer'),
    name: name || nextLayerName(project.layers),
    visible: true,
  };
  project.layers.push(layer);
  project.activeLayer = project.layers.length - 1;
  return { ok: true, layer, index: project.activeLayer };
}

export function deleteLayer(project, index = project.activeLayer) {
  if (project.layers.length <= 1) return { ok: false, reason: 'last-layer' };
  if (index < 0 || index >= project.layers.length) return { ok: false, reason: 'range' };
  const [layer] = project.layers.splice(index, 1);
  if (project.activeLayer > index) project.activeLayer -= 1;
  else if (project.activeLayer >= project.layers.length) project.activeLayer = project.layers.length - 1;
  return { ok: true, layer, index };
}

export function moveLayer(project, index, direction) {
  const from = index | 0;
  const dir = direction < 0 ? -1 : direction > 0 ? 1 : 0;
  const to = from + dir;
  if (dir === 0 || from < 0 || from >= project.layers.length || to < 0 || to >= project.layers.length) {
    return { ok: false, reason: 'range' };
  }
  const [layer] = project.layers.splice(from, 1);
  project.layers.splice(to, 0, layer);
  project.activeLayer = to;
  return { ok: true, from, to };
}

export function addFrame(project) {
  if (project.frames.length >= MAX_FRAMES) return { ok: false, reason: 'max-frames' };
  const frame = { id: nextId('frame') };
  const index = project.activeFrame + 1;
  project.frames.splice(index, 0, frame);
  project.activeFrame = index;
  return { ok: true, frame, index };
}

export function copyFrame(project, index = project.activeFrame) {
  if (project.frames.length >= MAX_FRAMES) return { ok: false, reason: 'max-frames' };
  if (index < 0 || index >= project.frames.length) return { ok: false, reason: 'range' };
  const frame = { id: nextId('frame') };
  const insertAt = index + 1;
  project.frames.splice(insertAt, 0, frame);
  project.activeFrame = insertAt;
  return { ok: true, frame, index: insertAt, source: index };
}

/** Lift one page out and put it down at another place. The moved page stays the open one. */
export function moveFrame(project, from, to) {
  const count = project.frames.length;
  if (![from, to].every((n) => Number.isInteger(n) && n >= 0 && n < count) || from === to) return { ok: false, reason: 'range' };
  const [frame] = project.frames.splice(from, 1);
  project.frames.splice(to, 0, frame);
  project.activeFrame = to;
  return { ok: true, from, to };
}

export function deleteFrame(project, index = project.activeFrame) {
  if (project.frames.length <= 1) return { ok: false, reason: 'last-frame' };
  if (index < 0 || index >= project.frames.length) return { ok: false, reason: 'range' };
  const [frame] = project.frames.splice(index, 1);
  if (project.activeFrame > index) project.activeFrame -= 1;
  else if (project.activeFrame >= project.frames.length) project.activeFrame = project.frames.length - 1;
  return { ok: true, frame, index };
}
