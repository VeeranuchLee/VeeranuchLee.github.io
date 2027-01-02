/* Art Studio UI. Buttons and window.artStudio share these functions. */

import {
  FILL_TOLERANCE,
  HISTORY_LIMIT,
  MAX_FRAMES,
  MAX_LAYERS,
  SHORTCUTS,
  History,
  addFrame as modelAddFrame,
  moveFrame as modelMoveFrame,
  addLayer as modelAddLayer,
  artFileName,
  colorForPress,
  copyFrame as modelCopyFrame,
  createProject,
  deleteFrame as modelDeleteFrame,
  deleteLayer as modelDeleteLayer,
  floodFill,
  longPressReached,
  moveLayer as modelMoveLayer,
  penPressureFactor,
  pickVideoMime,
  animationLoops,
  shouldCancelPinchStroke,
  stickerSize,
} from './core.js?v=35d522cf4-20270102224035';
import { createMusic } from './music.js?v=35d522cf4-20270102224035';
import {
  FONTS,
  blendOver,
  constrainLine,
  constrainSquare,
  drawCurve,
  drawDot,
  drawEllipseShape,
  drawLineShape,
  drawRectShape,
  drawSegment,
  drawStroke,
  drawTextLine,
  hexToRgba,
  normalizeHex,
  pencilWidth,
} from './draw.js?v=35d522cf4-20270102224035';
import { STICKERS, STICKER_GROUPS, addMySticker, myStickers, restoreMyStickers, stickerSrc } from './stickers.js?v=35d522cf4-20270102224035';
import { cutSticker, fitInside, listMyPictures } from './my-pictures.js?v=35d522cf4-20270102224035';
import { openLibrary } from './store.js?v=35d522cf4-20270102224035';
import { createHelper } from './helper.js?v=35d522cf4-20270102224035';
import { createVoice } from './voice.js?v=35d522cf4-20270102224035';
import { createGuide } from './guide.js?v=35d522cf4-20270102224035';
import { MAIN_SWATCHES, createTouch, sheetName } from './touch.js?v=35d522cf4-20270102224035';
import {
  isSoundOn,
  setSoundOn,
  unlockSound,
  playTool,
  playColour,
  playSticker,
  playFill,
  playUndo,
  playChime,
  playFrame,
} from './sound.js?v=35d522cf4-20270102224035';

const W = 960;
const H = 540;
const VIDEO_ERROR = 'This browser can\'t make videos. Try Safari 14.5 or newer, or Chrome.';
const TOOL_LABELS = {
  brush: 'Brush',
  pencil: 'Pencil',
  eraser: 'Eraser',
  fill: 'Fill',
  line: 'Line',
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  text: 'Text',
  sticker: 'Sticker',
  picker: 'Colour picker',
};
const SWATCHES = [
  '#FFB3B3', '#FFD0A8', '#FFE8A3', '#C8F0B0', '#A8EDE0', '#B3D9FF', '#D0C4FF', '#FFC0E0', '#E6C8A8', '#FFFFFF', '#E6E6E6', '#CCCCCC',
  '#E84A5F', '#F08A24', '#F2C200', '#5CB85C', '#2BB5A0', '#3B82F6', '#6D4EE8', '#E84393', '#A97142', '#999999', '#666666', '#333333',
  '#9B1C31', '#B45309', '#A16207', '#2F6B2F', '#0F6E62', '#1D4ED8', '#4C1D95', '#9D174D', '#6B3E26', '#4A4A4A', '#1A1A1A', '#000000',
];

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const view = $('view');
const overlay = $('overlay');
const viewCtx = view.getContext('2d');
const overlayCtx = overlay.getContext('2d');
const textInput = $('text-input');
const statusBar = $('status-bar');
const frameStrip = $('frame-strip');
const layerList = $('layer-list');
const stickerGrid = $('sticker-grid');
const library = openLibrary(location.pathname);

const contexts = new WeakMap();
function ctx2d(canvas) {
  let ctx = contexts.get(canvas);
  if (!ctx) {
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    contexts.set(canvas, ctx);
  }
  return ctx;
}

function makeCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  ctx2d(canvas);
  return canvas;
}

function cloneCanvas(src) {
  const canvas = makeCanvas();
  ctx2d(canvas).drawImage(src, 0, 0);
  return canvas;
}

const mergeCanvas = makeCanvas();
const onionCanvas = makeCanvas();
const exportCanvas = makeCanvas();
const exportCtx = ctx2d(exportCanvas);
const shotCanvas = document.createElement('canvas');
shotCanvas.width = 480;
shotCanvas.height = 270;
const shotCtx = shotCanvas.getContext('2d');
const recordCanvas = $('record-canvas');
const recordCtx = recordCanvas.getContext('2d');

const state = {
  mode: 'draw',
  tool: 'brush',
  primary: '#E84A5F',
  secondary: '#2B2B2B',
  paintWith: 'primary',
  size: 12,
  opacity: 100,
  filled: false,
  font: 'sans',
  playing: false,
  savedLabel: 'not yet',
  title: 'My art',
  titleChosen: false,
  projectId: null,
  dirty: false,
  needsDraft: false,
  stickerGroup: 'animals',
  stickerId: 'animals-bunny',
};

let project = null;
let buffers = [];
let history = new History(HISTORY_LIMIT);
let shots = [];
let playTimer = 0;
let ready = false;
let textSession = null;
let textOpenedAt = 0;
let textFocusQueued = false;
let wheelCarry = 0;
let hoverPoint = null;
let saveResolver = null;
let saveCloseIsCancel = true;
let pendingConfirm = null;
let activeRecord = null;
let lastVoiceLine = '';
let fillMisses = 0;
let undoTimes = [];
let blankTimer = 0;
let videoUrl = '';
let pendingVideo = null;
let stampChain = Promise.resolve();

const gesture = {
  kind: null,
  pointerId: null,
  pointerType: '',
  startedAt: 0,
  pressure: null,
  tool: 'brush',
  color: '#E84A5F',
  points: [],
  start: null,
  current: null,
  lastMid: null,
  token: null,
  shift: false,
};
let pinchBlockedId = null;
const swatchHold = {
  timer: 0,
  pointerId: null,
  x: 0,
  y: 0,
  pointerType: '',
  hex: '',
  moved: 0,
};
let swallowSwatchClick = false;

const stickerCache = new Map();
const PICTURE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="#fff" stroke="#2a241c" stroke-width="1.6"/><circle cx="8.5" cy="9.5" r="1.9" fill="#ffc83d"/><path d="M4 18l5-5 3 3 4-5 4 5v2z" fill="#5cb85c" stroke="#2a241c" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const helper = createHelper({
  img: $('helper-img'),
  tip: $('helper-tip'),
  panel: $('helper-panel'),
  button: $('helper-toggle'),
  notice: $('notice'),
});
const touch = createTouch({
  onChange() {
    if (ready) renderAll();
  },
});
/* Everything the guide needs to know, as plain values. */
function guideSummary() {
  return {
    pages: project.frames.length,
    page: project.activeFrame,
    sheets: project.layers.length,
    sheet: project.activeLayer,
  };
}
const guide = createGuide({
  summary: guideSummary,
  openSheets: () => showSheets(true),
  showPages: () => { if (state.mode !== 'animate') setMode('animate'); },
  cheer: () => playChime(),
  onOpen: () => {
    if (state.playing) stop();
    clearBlankTimer();
  },
  onClose: () => armBlankTimer(),
});
function tell(type, detail) {
  guide.tell({ type, ...detail });
}
const voice = createVoice({
  isSoundOn,
  isGuideOn: () => helper.isOn(),
  isRecording: () => !!activeRecord,
});
const VOICE_FOR_TOOL = {
  brush: 'tool-brush',
  pencil: 'tool-pencil',
  eraser: 'tool-eraser',
  fill: 'tool-fill',
  line: 'tool-shapes',
  rectangle: 'tool-shapes',
  ellipse: 'tool-shapes',
  text: 'tool-text',
  sticker: 'tool-sticker',
  picker: 'tool-picker',
};
let canvasPristine = true;

function speak(id, opts) {
  const ok = opts && opts.once ? voice.sayOnce(id, opts) : voice.say(id, opts);
  if (ok) lastVoiceLine = id;
  return ok;
}

function nudgeVoice() {
  if (speak('welcome')) return;
  voice.preload();
}

function clearBlankTimer() {
  if (blankTimer) clearTimeout(blankTimer);
  blankTimer = 0;
}

function armBlankTimer() {
  clearBlankTimer();
  if (!canvasPristine || document.hidden) return;
  blankTimer = setTimeout(() => {
    blankTimer = 0;
    if (!canvasPristine || document.hidden) return;
    speak('stuck-blank');
  }, 25000);
}

function noteFillResult(changed) {
  if (changed) {
    fillMisses = 0;
    return;
  }
  fillMisses += 1;
  if (fillMisses >= 3 && speak('stuck-fill')) fillMisses = 0;
}

function noteUndoBurst() {
  const now = Date.now();
  undoTimes.push(now);
  const cutoff = now - 10000;
  while (undoTimes.length && undoTimes[0] < cutoff) undoTimes.shift();
  if (undoTimes.length >= 6 && speak('stuck-undo')) undoTimes.length = 0;
}

function makeId() {
  if (globalThis.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function clockLabel(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return pad(date.getHours()) + ':' + pad(date.getMinutes());
}

function resetArtwork() {
  if (playTimer) stop();
  if (textSession) cancelText();
  project = createProject();
  buffers = [project.layers.map(() => makeCanvas())];
  history = new History(HISTORY_LIMIT);
  shots = [];
  state.projectId = null;
  state.title = 'My art';
  state.titleChosen = false;
  state.dirty = false;
  state.needsDraft = false;
  state.savedLabel = 'not yet';
  state.mode = touch.isOn() ? 'animate' : 'draw';
  state.playing = false;
  canvasPristine = true;
}

function markDirty() {
  state.dirty = true;
  state.needsDraft = true;
  if (/^\d{2}:\d{2}$/.test(state.savedLabel)) state.savedLabel = 'unsaved';
  noteAction();
  autosaveSoon();
}

function noteAction() {
  if (!canvasPristine) return;
  canvasPristine = false;
  clearBlankTimer();
  syncEmptyHint();
}

function syncEmptyHint() {
  const hint = $('empty-hint');
  if (hint) hint.hidden = !canvasPristine || !!textSession || !!gesture.kind;
}

function canvasHasInk(canvas) {
  const data = ctx2d(canvas).getImageData(0, 0, W, H).data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 0) return true;
  }
  return false;
}

function pictureHasInk() {
  for (let f = 0; f < buffers.length; f += 1) {
    const row = buffers[f];
    for (let i = 0; i < row.length; i += 1) {
      if (canvasHasInk(row[i])) return true;
    }
  }
  return false;
}

function syncSoundButton() {
  const btn = $('sound-toggle');
  if (!btn) return;
  const on = isSoundOn();
  const label = on ? 'Sound on' : 'Sound off';
  const span = btn.querySelector('span');
  if (span) span.textContent = label;
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = 'Sound (M)';
}

function syncVoiceButton() {
  const btn = $('voice-toggle');
  if (!btn) return;
  const on = voice.isOn();
  const label = on ? 'Voice on' : 'Voice off';
  const span = btn.querySelector('span');
  if (span) span.textContent = label;
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = 'Voice (V)';
}

function syncSizeDot() {
  const dot = $('size-dot');
  if (!dot) return;
  const px = Math.max(1, Math.min(40, state.size));
  dot.style.width = px + 'px';
  dot.style.height = px + 'px';
  dot.style.background = state.primary;
  dot.style.opacity = String(state.opacity / 100);
}

function setButtonLabel(btn, label) {
  const span = btn.querySelector('span');
  if (span) span.textContent = label;
  else btn.textContent = label;
  btn.setAttribute('aria-label', label);
}

function paintLayers(ctx, frameIndex) {
  const row = buffers[frameIndex];
  if (!row) return;
  for (let i = 0; i < project.layers.length; i += 1) {
    if (!project.layers[i].visible || !row[i]) continue;
    ctx.drawImage(row[i], 0, 0);
  }
}

function paintFrameOn(ctx, frameIndex) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  paintLayers(ctx, frameIndex);
}

function redraw() {
  viewCtx.setTransform(1, 0, 0, 1, 0, 0);
  viewCtx.globalAlpha = 1;
  viewCtx.globalCompositeOperation = 'source-over';
  viewCtx.fillStyle = '#ffffff';
  viewCtx.fillRect(0, 0, W, H);
  if (project.onion && state.mode === 'animate' && !state.playing && project.activeFrame > 0) {
    const octx = ctx2d(onionCanvas);
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.globalAlpha = 1;
    octx.globalCompositeOperation = 'source-over';
    octx.clearRect(0, 0, W, H);
    paintLayers(octx, project.activeFrame - 1);
    viewCtx.save();
    viewCtx.globalAlpha = 0.25;
    viewCtx.drawImage(onionCanvas, 0, 0);
    viewCtx.restore();
  }
  paintLayers(viewCtx, project.activeFrame);
  updateThumb(project.activeFrame);
  if (!gesture.kind) paintSheetThumbs();
}

function mergeImageData(frameIndex) {
  paintFrameOn(ctx2d(mergeCanvas), frameIndex);
  return ctx2d(mergeCanvas).getImageData(0, 0, W, H);
}

function statusText() {
  const layer = project.layers[project.activeLayer];
  const mode = state.mode === 'animate' ? 'Animate' : 'Draw';
  return [
    'Tool: ' + TOOL_LABELS[state.tool],
    'Colour: ' + state.primary,
    'Size: ' + state.size,
    'Opacity: ' + state.opacity + '%',
    'Layer: ' + layer.name + ' (' + (project.activeLayer + 1) + ' of ' + project.layers.length + ')',
    'Frame: ' + (project.activeFrame + 1) + ' of ' + project.frames.length,
    'Mode: ' + mode,
    'Saved: ' + state.savedLabel,
    'Sound: ' + (isSoundOn() ? 'on' : 'off'),
  ].join(' | ');
}

function renderStatus() {
  statusBar.textContent = statusText();
}

function setPressed(node, on) {
  if (node) node.setAttribute('aria-pressed', on ? 'true' : 'false');
}

function syncTray() {
  const on = state.tool === 'sticker';
  const opening = on && $('sticker-browser').hidden;
  $('sticker-browser').hidden = !on;
  $('sticker-note').hidden = on;
  document.querySelector('.side').classList.toggle('is-sticker', on);
  const shapes = on && state.stickerGroup === 'shapes';
  document.querySelector('.side').classList.toggle('is-shape-pack', shapes);
  const note = document.querySelector('.sticker-colour-note');
  if (note) note.textContent = shapes ? 'Arrows & Boxes use your left colour.' : 'Stickers keep their own colours.';
  if (shapes && stickerGrid.dataset.colour !== state.primary) renderStickers();
  if (opening) showStickerGroup();
}

function syncControls() {
  document.querySelectorAll('[data-action="setTool"]').forEach((btn) => {
    setPressed(btn, btn.dataset.tool === state.tool);
  });
  document.querySelectorAll('[data-action="setMode"]').forEach((btn) => {
    setPressed(btn, btn.dataset.mode === state.mode);
  });
  document.querySelectorAll('[data-swatch]').forEach((btn) => {
    setPressed(btn, btn.dataset.swatch.toUpperCase() === (touch.isOn() ? paintColour() : state.primary));
  });
  document.querySelectorAll('[data-action="stickerGroup"]').forEach((btn) => {
    setPressed(btn, btn.dataset.group === state.stickerGroup);
  });
  setPressed($('onion'), project.onion);
  setPressed($('loop'), project.loop);
  const play = $('play');
  const playWord = state.playing ? 'Stop' : 'Play';
  setButtonLabel(play, playWord);
  play.title = state.playing ? 'Stop (Space)' : 'Play (Space)';
  const iconPlay = play.querySelector('.icon-play');
  const iconStop = play.querySelector('.icon-stop');
  if (iconPlay) iconPlay.hidden = state.playing;
  if (iconStop) iconStop.hidden = !state.playing;
  setPressed(play, state.playing);
  $('undo').disabled = !history.canUndo;
  $('redo').disabled = !history.canRedo;
  $('add-layer').disabled = project.layers.length >= MAX_LAYERS;
  $('delete-layer').disabled = project.layers.length <= 1;
  $('layer-up').disabled = project.activeLayer >= project.layers.length - 1;
  $('layer-down').disabled = project.activeLayer <= 0;
  $('add-frame').disabled = project.frames.length >= MAX_FRAMES;
  $('copy-frame').disabled = project.frames.length >= MAX_FRAMES;
  $('delete-frame').disabled = project.frames.length <= 1;
  $('move-frame').disabled = project.frames.length <= 1;
  $('prev-frame').disabled = project.activeFrame <= 0;
  $('next-frame').disabled = project.activeFrame >= project.frames.length - 1;
  $('size').value = String(state.size);
  $('size-value').textContent = String(state.size);
  $('opacity').value = String(state.opacity);
  $('opacity-value').textContent = state.opacity + '%';
  syncSizeDot();
  syncSoundButton();
  syncVoiceButton();
  syncPaintWith();
  helper.setTool(state.tool);
  syncEmptyHint();
  $('primary-chip').style.background = state.primary;
  $('secondary-chip').style.background = state.secondary;
  const colour = (state.paintWith === 'secondary' ? state.secondary : state.primary).toLowerCase();
  const moreColours = $('more-colours');
  if (moreColours.value.toLowerCase() !== colour) moreColours.value = colour;
  const colourSwatch = moreColours.nextElementSibling;
  if (colourSwatch && colourSwatch.classList.contains('cf-swatch')) colourSwatch.style.backgroundColor = colour;
  $('filled').checked = state.filled;
  $('filled').disabled = state.tool !== 'rectangle' && state.tool !== 'ellipse';
  $('font').value = state.font;
  $('font').disabled = state.tool !== 'text';
  $('fps').value = String(project.fps);
  $('timeline-draw').textContent = touch.isOn()
    ? 'Page ' + (project.activeFrame + 1) + ' of ' + project.frames.length
    : 'Frame ' + (project.activeFrame + 1) + ' of ' + project.frames.length + ' — switch to Animate to make frames';
  $('timeline-draw').hidden = state.mode !== 'draw';
  $('timeline-anim').hidden = state.mode !== 'animate';
  syncTray();
  syncGuideButtons();
  touch.sync({
    tool: state.tool,
    size: state.size,
    opacity: state.opacity,
    colour: paintColour(),
    stickerId: state.stickerId,
  });
  renderStatus();
  if ($('video-dialog').open) updateVideoCopy();
}

function renderLayers() {
  layerList.replaceChildren();
  for (let i = project.layers.length - 1; i >= 0; i -= 1) {
    const layer = project.layers[i];
    const row = document.createElement('div');
    row.className = 'layer-row';
    const select = document.createElement('button');
    select.type = 'button';
    select.dataset.action = 'selectLayer';
    select.dataset.index = String(i);
    const name = touch.isOn() ? sheetName(i, project.layers.length) : layer.name;
    select.textContent = name;
    select.title = name;
    select.setAttribute('aria-label', name);
    if (touch.isOn()) {
      const thumb = document.createElement('canvas');
      thumb.width = 96;
      thumb.height = 54;
      thumb.dataset.sheet = String(i);
      select.prepend(thumb);
    }
    if (i === project.activeLayer) select.setAttribute('aria-current', 'true');
    const vis = document.createElement('button');
    vis.type = 'button';
    vis.dataset.action = 'toggleLayer';
    vis.dataset.index = String(i);
    const showWord = layer.visible ? 'Hide' : 'Show';
    vis.textContent = showWord;
    vis.title = showWord + ' ' + name;
    vis.setAttribute('aria-label', vis.title);
    vis.setAttribute('aria-pressed', layer.visible ? 'true' : 'false');
    row.append(select, vis);
    layerList.append(row);
  }
  paintSheetThumbs();
}

/** Touch only: each sheet shows what is on it, on this page. */
function paintSheetThumbs() {
  if (!touch.isOn() || !touch.sheetsOpen()) return;
  layerList.querySelectorAll('[data-sheet]').forEach((canvas) => {
    const row = buffers[project.activeFrame];
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (row && row[Number(canvas.dataset.sheet)]) ctx.drawImage(row[Number(canvas.dataset.sheet)], 0, 0, canvas.width, canvas.height);
  });
}

function updateThumb(index) {
  const canvas = frameStrip.querySelector('[data-thumb="' + index + '"]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const row = buffers[index];
  if (!row) return;
  for (let i = 0; i < project.layers.length; i += 1) {
    if (!project.layers[i].visible || !row[i]) continue;
    ctx.drawImage(row[i], 0, 0, canvas.width, canvas.height);
  }
}

let movingPages = false;

function moveArrow(step) {
  const to = project.activeFrame + step;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'move-arrow';
  btn.dataset.action = step < 0 ? 'moveFrameLeft' : 'moveFrameRight';
  btn.disabled = to < 0 || to >= project.frames.length;
  const name = step < 0 ? 'Move it earlier' : 'Move it later';
  btn.title = name;
  btn.setAttribute('aria-label', name);
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (step < 0 ? 'M13 5l-7 7 7 7M6 12h13' : 'M11 5l7 7-7 7M18 12H5')
    + '" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return btn;
}

function setMovingPages(on) {
  movingPages = !!on && project.frames.length > 1;
  $('move-frame').setAttribute('aria-pressed', String(movingPages));
  renderFrames();
  if (movingPages) helper.cheer('Tap a page, then tap an arrow. Or hold a page and slide it.', true);
}

function renderFrames() {
  if (movingPages && project.frames.length < 2) {
    movingPages = false;
    $('move-frame').setAttribute('aria-pressed', 'false');
  }
  frameStrip.replaceChildren();
  for (let i = 0; i < project.frames.length; i += 1) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'frame-btn';
    btn.dataset.action = 'gotoFrame';
    btn.dataset.index = String(i);
    const name = (touch.isOn() ? 'Page ' : 'Frame ') + (i + 1);
    btn.title = name;
    btn.setAttribute('aria-label', name);
    if (i === project.activeFrame) btn.setAttribute('aria-current', 'true');
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 36;
    canvas.dataset.thumb = String(i);
    const label = document.createElement('span');
    label.textContent = name;
    btn.append(canvas, label);
    /* While Move page is on, the open page wears an arrow on each side. */
    if (movingPages && i === project.activeFrame) frameStrip.append(moveArrow(-1), btn, moveArrow(1));
    else frameStrip.append(btn);
  }
  for (let i = 0; i < project.frames.length; i += 1) updateThumb(i);
  const current = frameStrip.querySelector('[aria-current="true"]');
  if (current) {
    const left = current.offsetLeft - (frameStrip.clientWidth - current.offsetWidth) / 2;
    frameStrip.scrollLeft = Math.max(0, left);
  }
}

function markActiveFrame() {
  if (movingPages && !state.playing) { renderFrames(); return; }
  frameStrip.querySelectorAll('[data-action="gotoFrame"]').forEach((btn) => {
    if (Number(btn.dataset.index) === project.activeFrame) btn.setAttribute('aria-current', 'true');
    else btn.removeAttribute('aria-current');
  });
}

// The pack row is built from the catalogue, in Little Color Garden's order. It stays one
// line and scrolls sideways, so 19 packs never push the layers off a 768-high screen.
function renderStickerGroups() {
  const row = $('sticker-groups');
  if (!row || row.childElementCount) return;
  for (let i = 0; i < STICKER_GROUPS.length; i += 1) {
    const group = STICKER_GROUPS[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.action = 'stickerGroup';
    btn.dataset.group = group.id;
    btn.title = group.label;
    btn.setAttribute('aria-label', group.label);
    btn.setAttribute('aria-pressed', String(group.id === state.stickerGroup));
    btn.textContent = group.label;
    row.append(btn);
  }
}

function showStickerGroup() {
  const btn = document.querySelector('#sticker-groups [data-group="' + state.stickerGroup + '"]');
  if (btn && typeof btn.scrollIntoView === 'function' && !$('sticker-browser').hidden) {
    btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function renderStickers() {
  renderStickerGroups();
  const keep = stickerGrid.dataset.group === state.stickerGroup ? stickerGrid.scrollTop : 0;
  stickerGrid.dataset.group = state.stickerGroup;
  stickerGrid.dataset.colour = state.primary;
  stickerGrid.replaceChildren();
  const list = STICKERS.filter((item) => item.group === state.stickerGroup);
  if (state.stickerGroup === 'mine') {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'add-mine';
    add.dataset.action = 'myPictures';
    add.setAttribute('aria-label', 'Choose a picture');
    add.title = 'Choose a picture';
    add.innerHTML = PICTURE_ICON + '<span>Choose</span>';
    stickerGrid.append(add);
  }
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.action = 'selectSticker';
    btn.dataset.sticker = item.id;
    btn.title = item.name;
    btn.setAttribute('aria-label', item.name);
    if (item.id === state.stickerId) btn.setAttribute('aria-pressed', 'true');
    const img = document.createElement('img');
    img.alt = '';
    img.src = stickerUrl(item);
    btn.append(img);
    stickerGrid.append(btn);
    // Warm only the open pack (288 stickers is about 7.5 MB); stamping waits for its own image.
    whenSticker(item).catch(() => {});
  }
  stickerGrid.scrollTop = keep;
  showStickerGroup();
}

function renderAll() {
  renderLayers();
  renderFrames();
  renderStickers();
  syncControls();
  redraw();
}

function getState() {
  const layer = project.layers[project.activeLayer];
  return {
    mode: state.mode,
    tool: state.tool,
    primary: state.primary,
    secondary: state.secondary,
    paintWith: state.paintWith,
    size: state.size,
    opacity: state.opacity,
    layer: { index: project.activeLayer, name: layer.name, count: project.layers.length },
    frame: { index: project.activeFrame, count: project.frames.length },
    fps: project.fps,
    onion: project.onion,
    playing: state.playing,
    saved: state.savedLabel,
    sound: isSoundOn(),
    voiceOn: voice.isOn(),
    guideOn: helper.isOn(),
  };
}

function setMode(mode) {
  const next = String(mode || '').toLowerCase();
  if (next !== 'draw' && next !== 'animate') return;
  if (next === 'draw' && state.playing) stop();
  const openedAnimate = next === 'animate' && state.mode !== 'animate';
  state.mode = next;
  syncControls();
  redraw();
  if (openedAnimate) speak('mode-animate', { once: true });
}

function setTool(name) {
  const aliases = {
    rect: 'rectangle',
    circle: 'ellipse',
    'colour picker': 'picker',
    'color picker': 'picker',
    eyedropper: 'picker',
  };
  const key = String(name || '').toLowerCase();
  const tool = aliases[key] || key;
  if (!TOOL_LABELS[tool]) return;
  if (textSession) commitText();
  state.tool = tool;
  syncControls();
  if (touch.isOn()) {
    document.querySelectorAll('.side, .side-scroll').forEach((box) => { box.scrollTop = 0; box.scrollLeft = 0; });
  }
  playTool();
  const guideLine = VOICE_FOR_TOOL[tool];
  if (guideLine) speak(guideLine, { once: true, user: true });
  tell('tool', { tool });
  if (hoverPoint && !gesture.kind) paintOverlay(hoverPoint);
}

function applyColor(hex, which) {
  const normal = normalizeHex(hex);
  if (!normal) return null;
  if (which === 'secondary') state.secondary = normal;
  else state.primary = normal;
  syncControls();
  return normal;
}

function setColor(hex, which) {
  const normal = applyColor(hex, which);
  if (!normal) return;
  const idx = SWATCHES.findIndex((item) => item.toUpperCase() === normal);
  playColour(idx);
}

function syncPaintWith() {
  const btn = $('paint-with');
  if (!btn) return;
  const second = state.paintWith === 'secondary';
  const label = touch.isOn()
    ? 'Paint with: Colour ' + (second ? '2' : '1')
    : 'Paint with: ' + (second ? 'Right' : 'Left') + ' colour';
  btn.textContent = label;
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-pressed', state.paintWith === 'secondary' ? 'true' : 'false');
  btn.title = label;
}

function paintColour() {
  return state.paintWith === 'secondary' ? state.secondary : state.primary;
}

function setPaintWith(which) {
  if (which !== 'primary' && which !== 'secondary') return;
  state.paintWith = which;
  syncControls();
}

function togglePaintWith() {
  setPaintWith(state.paintWith === 'secondary' ? 'primary' : 'secondary');
}

function setSize(n) {
  const value = Math.round(Number(n));
  if (!Number.isFinite(value)) return;
  state.size = Math.max(1, Math.min(80, value));
  syncControls();
  if (state.tool === 'sticker' && hoverPoint && !gesture.kind) paintOverlay(hoverPoint);
}

function setOpacity(pct) {
  const value = Math.round(Number(pct));
  if (!Number.isFinite(value)) return;
  state.opacity = Math.max(10, Math.min(100, value));
  syncControls();
}

function swapColors() {
  const held = state.primary;
  state.primary = state.secondary;
  state.secondary = held;
  syncControls();
}

function setFps(n) {
  const value = Number(n);
  if (![4, 6, 8, 12].includes(value)) return;
  project.fps = value;
  if (state.playing) {
    stop();
    play();
  } else syncControls();
}

function toggleOnion() {
  project.onion = !project.onion;
  syncControls();
  redraw();
  tell('onion');
}

function toggleLoop() {
  project.loop = !project.loop;
  syncControls();
}

function selectLayer(index) {
  const n = Number(index);
  if (!Number.isInteger(n) || n < 0 || n >= project.layers.length) return;
  project.activeLayer = n;
  renderLayers();
  syncControls();
  tell('sheet', { index: n });
}

/** Touch only: the Sheets panel. Putting it away goes back to the top sheet, so a child
    never paints behind her picture without seeing why. */
function showSheets(open) {
  touch.setSheetsOpen(open);
  if (!open && project.activeLayer !== project.layers.length - 1) project.activeLayer = project.layers.length - 1;
  renderLayers();
  syncControls();
  redraw();
  const panel = document.querySelector('.panel.layers');
  if (open && panel) panel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function openMore() {
  if (!$('more-dialog').open) $('more-dialog').showModal();
  tell('more-open');
}

function closeMore() {
  if ($('more-dialog').open) $('more-dialog').close();
}

function showFrame(index, fromPlay) {
  if (!fromPlay && state.playing) stop();
  const n = Math.max(0, Math.min(project.frames.length - 1, index | 0));
  project.activeFrame = n;
  redraw();
  markActiveFrame();
  syncControls();
}

function gotoFrame(index) {
  showFrame(index, false);
}

function stop() {
  state.playing = false;
  if (playTimer) clearInterval(playTimer);
  playTimer = 0;
  syncControls();
  redraw();
}

function play() {
  if (state.mode !== 'animate') setMode('animate');
  if (project.frames.length < 2) speak('stuck-one-frame');
  if (state.playing) return;
  state.playing = true;
  playTimer = setInterval(() => {
    let next = project.activeFrame + 1;
    if (next >= project.frames.length) {
      if (project.loop) next = 0;
      else {
        stop();
        return;
      }
    }
    showFrame(next, true);
  }, 1000 / project.fps);
  syncControls();
  redraw();
  tell('play');
}

function togglePlay() {
  if (state.playing) stop();
  else play();
}

function beginPixels() {
  const frame = project.activeFrame;
  const layer = project.activeLayer;
  const canvas = buffers[frame][layer];
  const ctx = ctx2d(canvas);
  return { frame, layer, canvas, ctx, before: ctx.getImageData(0, 0, W, H) };
}

function takeShot(frameIndex) {
  shotCtx.setTransform(1, 0, 0, 1, 0, 0);
  shotCtx.globalAlpha = 1;
  shotCtx.globalCompositeOperation = 'source-over';
  shotCtx.fillStyle = '#ffffff';
  shotCtx.fillRect(0, 0, 480, 270);
  const row = buffers[frameIndex];
  for (let i = 0; i < project.layers.length; i += 1) {
    if (!project.layers[i].visible || !row[i]) continue;
    shotCtx.drawImage(row[i], 0, 0, 480, 270);
  }
  return { blob: dataUrlToBlob(shotCanvas.toDataURL('image/jpeg', 0.7)), frame: frameIndex };
}

function pushShot(shot) {
  if (!shot) return;
  shots.push(shot);
  if (shots.length > 400) {
    const kept = [];
    for (let i = 0; i < shots.length; i += 2) kept.push(shots[i]);
    shots = kept;
  }
}

function removeShot(shot) {
  if (!shot) return;
  const index = shots.lastIndexOf(shot);
  if (index !== -1) shots.splice(index, 1);
}

function commitPixels(token, kind) {
  const after = token.ctx.getImageData(0, 0, W, H);
  const shot = takeShot(token.frame);
  history.push({
    type: 'pixels',
    kind,
    frame: token.frame,
    layer: token.layer,
    before: token.before,
    after,
    shot,
  });
  pushShot(shot);
  markDirty();
  redraw();
  syncControls();
  tell('ink', { kind, tool: gesture.kind ? gesture.tool : state.tool });
}

function dataUrlToBlob(url) {
  const parts = String(url).split(',');
  const mime = /:(.*?);/.exec(parts[0])[1];
  const bin = atob(parts[1]);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function inkOpts(color, tool, factor) {
  const use = tool || state.tool;
  const hard = use === 'pencil';
  let width = hard ? pencilWidth(state.size) : Math.max(1, state.size);
  if (typeof factor === 'number') width = Math.max(1, width * factor);
  return {
    color,
    width,
    opacity: state.opacity,
    erase: use === 'eraser',
    hard,
    filled: state.filled,
  };
}

function doFill(x, y, color) {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= W || py >= H) return;
  const token = beginPixels();
  const merged = mergeImageData(token.frame);
  const before = new Uint8ClampedArray(merged.data);
  const rgba = hexToRgba(color, state.opacity);
  const filled = floodFill(merged.data, W, H, px, py, rgba, FILL_TOLERANCE);
  if (!filled) {
    noteFillResult(false);
    return;
  }
  noteFillResult(true);
  const layerData = token.ctx.getImageData(0, 0, W, H);
  const src = merged.data;
  for (let i = 0; i < src.length; i += 4) {
    if (src[i] !== before[i] || src[i + 1] !== before[i + 1] || src[i + 2] !== before[i + 2] || src[i + 3] !== before[i + 3]) {
      blendOver(layerData.data, i, rgba);
    }
  }
  token.ctx.putImageData(layerData, 0, 0);
  commitPixels(token, 'fill');
  playFill();
}

function doPick(x, y, which) {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= W || py >= H) return;
  const data = mergeImageData(project.activeFrame).data;
  const o = (py * W + px) * 4;
  const hex = '#' + [data[o], data[o + 1], data[o + 2]].map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase();
  setColor(hex, which);
  tell('caught');
}

function paintText(value, x, y, color) {
  if (!String(value || '').trim()) return;
  if (state.playing) stop();
  const token = beginPixels();
  drawTextLine(token.ctx, value, x, y, {
    color,
    fontSize: state.size * 2,
    opacity: state.opacity,
    font: FONTS[state.font] || FONTS.sans,
  });
  commitPixels(token, 'text');
}

function text(str, x, y) {
  paintText(str, Number(x), Number(y), state.primary);
}

function placeTextInput() {
  if (!textSession) return;
  const rect = view.getBoundingClientRect();
  const scale = rect.width / W;
  textInput.style.left = (textSession.x * scale) + 'px';
  textInput.style.top = (textSession.y * scale) + 'px';
  textInput.style.fontSize = Math.max(12, state.size * 2 * scale) + 'px';
  textInput.style.fontFamily = FONTS[state.font] || FONTS.sans;
  textInput.style.color = textSession.color;
}

function focusTextField() {
  if (!textSession || textInput.hidden) return;
  try { textInput.focus({ preventScroll: true }); }
  catch (err) { textInput.focus(); }
}

function scheduleTextFocus() {
  if (textFocusQueued) return;
  textFocusQueued = true;
  requestAnimationFrame(focusTextField);
  setTimeout(() => {
    textFocusQueued = false;
    focusTextField();
  }, 0);
}

function beginText(x, y, color) {
  textSession = { x, y, color };
  textOpenedAt = performance.now();
  textInput.hidden = false;
  textInput.value = '';
  placeTextInput();
  scheduleTextFocus();
  syncEmptyHint();
}

function closeTextField() {
  textSession = null;
  textInput.hidden = true;
  textInput.value = '';
}

function commitText() {
  if (!textSession) return;
  const session = textSession;
  const value = textInput.value;
  closeTextField();
  paintText(value, session.x, session.y, session.color);
  syncEmptyHint();
}

function cancelText() {
  closeTextField();
  textInput.blur();
  syncEmptyHint();
}

// Arrows & Boxes take the left colour, as in Color Garden: the drawing's currentColor
// becomes state.primary inside a data: URL, cached per shape and colour.
function stickerKey(item) {
  return item.kind === 'shape' ? item.id + '@' + state.primary : item.id;
}

function stickerUrl(item) {
  return stickerSrc(item, state.primary);
}

function resolveSticker(nameOrIndex) {
  if (typeof nameOrIndex === 'number') return STICKERS[nameOrIndex] || null;
  const query = String(nameOrIndex == null ? '' : nameOrIndex).trim().toLowerCase().replace(/\.webp$/, '');
  if (/^\d+$/.test(query)) return STICKERS[Number(query)] || null;
  return STICKERS.find((item) => item.id === query || item.name.toLowerCase() === query) || null;
}

function whenSticker(item) {
  const key = stickerKey(item);
  let img = stickerCache.get(key);
  if (!img) {
    img = new Image();
    img.src = stickerUrl(item);
    stickerCache.set(key, img);
  }
  if (img.complete && img.naturalWidth) return Promise.resolve(img);
  if (img.complete) return Promise.reject(new Error(item.file || item.id));
  return new Promise((resolve, reject) => {
    img.addEventListener('load', () => {
      if (state.tool === 'sticker' && hoverPoint && !gesture.kind) paintOverlay(hoverPoint);
      resolve(img);
    }, { once: true });
    img.addEventListener('error', () => reject(new Error(item.file || item.id)), { once: true });
  });
}

function preloadStickers() {
  const item = resolveSticker(state.stickerId);
  if (item) whenSticker(item).catch(() => {});
}

async function stampNow(nameOrIndex, x, y) {
  const item = resolveSticker(nameOrIndex == null ? state.stickerId : nameOrIndex);
  if (!item) return;
  state.stickerId = item.id;
  if (state.stickerGroup !== item.group) state.stickerGroup = item.group;
  renderStickers();
  syncControls();
  const img = await whenSticker(item);
  if (state.playing) stop();
  const token = beginPixels();
  const long = stickerSize(state.size);
  const scale = long / Math.max(img.naturalWidth, img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  token.ctx.save();
  token.ctx.globalAlpha = state.opacity / 100;
  token.ctx.drawImage(img, x - dw / 2, y - dh / 2, dw, dh);
  token.ctx.restore();
  commitPixels(token, 'sticker');
  playSticker();
}

function sticker(nameOrIndex, x, y) {
  const px = Number(x);
  const py = Number(y);
  stampChain = stampChain.then(() => stampNow(nameOrIndex, px, py)).catch(() => {});
  return stampChain;
}

function listStickers() {
  return STICKERS.map((item) => ({ name: item.name, group: item.group, file: item.file, id: item.id }));
}

function stroke(points, opts) {
  if (!points || !points.length) return;
  if (state.playing) stop();
  const extra = opts || {};
  const tool = extra.erase ? 'eraser' : (state.tool === 'pencil' || state.tool === 'eraser' ? state.tool : 'brush');
  const color = extra.color ? (normalizeHex(extra.color) || state.primary) : state.primary;
  const size = extra.size != null ? Number(extra.size) : state.size;
  const opacity = extra.opacity != null ? Number(extra.opacity) : state.opacity;
  const hard = tool === 'pencil';
  const token = beginPixels();
  drawStroke(token.ctx, points, {
    color,
    width: hard ? pencilWidth(size) : Math.max(1, size),
    opacity,
    erase: tool === 'eraser',
    hard,
  });
  commitPixels(token, 'stroke');
}

function line(x1, y1, x2, y2) {
  if (state.playing) stop();
  const token = beginPixels();
  drawLineShape(token.ctx, Number(x1), Number(y1), Number(x2), Number(y2), inkOpts(state.primary, 'line'));
  commitPixels(token, 'line');
}

function rect(x1, y1, x2, y2, opts) {
  if (state.playing) stop();
  const token = beginPixels();
  const style = inkOpts(state.primary, 'rectangle');
  style.filled = opts && opts.filled != null ? !!opts.filled : state.filled;
  const drew = drawRectShape(token.ctx, Number(x1), Number(y1), Number(x2), Number(y2), style);
  if (drew) commitPixels(token, 'rectangle');
}

function ellipse(x1, y1, x2, y2, opts) {
  if (state.playing) stop();
  const token = beginPixels();
  const style = inkOpts(state.primary, 'ellipse');
  style.filled = opts && opts.filled != null ? !!opts.filled : state.filled;
  const drew = drawEllipseShape(token.ctx, Number(x1), Number(y1), Number(x2), Number(y2), style);
  if (drew) commitPixels(token, 'ellipse');
}

function fill(x, y) {
  if (state.playing) stop();
  doFill(Number(x), Number(y), state.primary);
}

function clearLayer() {
  if (state.playing) stop();
  const token = beginPixels();
  token.ctx.clearRect(0, 0, W, H);
  commitPixels(token, 'clear');
}

function relocate(from, to) {
  const [layer] = project.layers.splice(from, 1);
  project.layers.splice(to, 0, layer);
  for (let f = 0; f < buffers.length; f += 1) {
    const [canvas] = buffers[f].splice(from, 1);
    buffers[f].splice(to, 0, canvas);
  }
  project.activeLayer = to;
}

function drawPicture(ctx, img) {
  const box = fitInside(img.naturalWidth, img.naturalHeight, W, H);
  ctx.drawImage(img, box.x, box.y, box.w, box.h);
}

/** Put a picture on the bottom sheet, under the drawing, of this page or of every page. */
function placePicture(img, everyPage) {
  if (state.playing) stop();
  const frames = everyPage ? project.frames.map((_, i) => i) : [project.activeFrame];
  const items = frames.map((frame) => {
    const canvas = buffers[frame][0];
    const ctx = ctx2d(canvas);
    /* An empty sheet needs no copy to go back to: a long animation would fill the iPad's memory. */
    const before = canvasHasInk(canvas) ? ctx.getImageData(0, 0, W, H) : null;
    drawPicture(ctx, img);
    return { frame, before };
  });
  project.layers[0].visible = true;
  const shot = takeShot(project.activeFrame);
  history.push({ type: 'picture', img, items, shot });
  pushShot(shot);
  markDirty();
  renderAll();
  playSticker();
}

/** Put a picture on a page of its own at the very end: the last page if it is still empty,
    or a new one (owner, 2027-01-02: "the user want it on last page"). One Undo takes it away. */
function placeOnLastPage(img) {
  if (state.playing) stop();
  const last = project.frames.length - 1;
  project.activeFrame = last;
  if (!buffers[last].some(canvasHasInk)) {
    placePicture(img, false);
    return true;
  }
  const result = modelAddFrame(project);
  if (!result.ok) { renderAll(); return false; }
  const canvases = project.layers.map(() => makeCanvas());
  drawPicture(ctx2d(canvases[0]), img);
  buffers.splice(result.index, 0, canvases);
  project.layers[0].visible = true;
  const shot = takeShot(result.index);
  history.push({ type: 'add-frame', index: result.index, frame: result.frame, canvases, shot });
  pushShot(shot);
  markDirty();
  renderAll();
  playFrame();
  return true;
}

function relocateFrame(from, to) {
  modelMoveFrame(project, from, to);
  const [row] = buffers.splice(from, 1);
  buffers.splice(to, 0, row);
}

function moveFrameTo(from, to) {
  if (state.playing) stop();
  const n = Math.max(0, Math.min(project.frames.length - 1, to));
  if (from === n || !project.frames[from]) return false;
  relocateFrame(from, n);
  history.push({ type: 'move-frame', from, to: n });
  markDirty();
  renderAll();
  playFrame();
  return true;
}

function applyEntry(entry, dir) {
  if (entry.type === 'move-frame') {
    if (dir < 0) relocateFrame(entry.to, entry.from);
    else relocateFrame(entry.from, entry.to);
    return;
  }
  if (entry.type === 'picture') {
    entry.items.forEach(({ frame, before }) => {
      const ctx = ctx2d(buffers[frame][0]);
      if (dir > 0) drawPicture(ctx, entry.img);
      else {
        ctx.clearRect(0, 0, W, H);
        if (before) ctx.putImageData(before, 0, 0);
      }
    });
    if (dir < 0) removeShot(entry.shot);
    else pushShot(entry.shot);
    return;
  }
  if (entry.type === 'pixels') {
    ctx2d(buffers[entry.frame][entry.layer]).putImageData(dir < 0 ? entry.before : entry.after, 0, 0);
    project.activeFrame = entry.frame;
    project.activeLayer = entry.layer;
    if (dir < 0) removeShot(entry.shot);
    else pushShot(entry.shot);
    return;
  }
  if (entry.type === 'add-layer') {
    if (dir < 0) {
      project.layers.splice(entry.index, 1);
      for (let f = 0; f < buffers.length; f += 1) buffers[f].splice(entry.index, 1);
      if (project.activeLayer >= project.layers.length) project.activeLayer = project.layers.length - 1;
    } else {
      project.layers.splice(entry.index, 0, entry.layer);
      for (let f = 0; f < buffers.length; f += 1) buffers[f].splice(entry.index, 0, entry.canvases[f] || makeCanvas());
      project.activeLayer = entry.index;
    }
    return;
  }
  if (entry.type === 'delete-layer') {
    if (dir < 0) {
      project.layers.splice(entry.index, 0, entry.layer);
      for (let f = 0; f < buffers.length; f += 1) buffers[f].splice(entry.index, 0, entry.canvases[f] || makeCanvas());
      project.activeLayer = entry.index;
    } else {
      project.layers.splice(entry.index, 1);
      for (let f = 0; f < buffers.length; f += 1) buffers[f].splice(entry.index, 1);
      if (project.activeLayer > entry.index) project.activeLayer -= 1;
      else if (project.activeLayer >= project.layers.length) project.activeLayer = project.layers.length - 1;
    }
    return;
  }
  if (entry.type === 'move-layer') {
    if (dir < 0) relocate(entry.to, entry.from);
    else relocate(entry.from, entry.to);
    return;
  }
  if (entry.type === 'add-frame' || entry.type === 'copy-frame') {
    if (dir < 0) removeShot(entry.shot);
    else pushShot(entry.shot);
    if (dir < 0) {
      project.frames.splice(entry.index, 1);
      buffers.splice(entry.index, 1);
      if (project.activeFrame > entry.index) project.activeFrame -= 1;
      else if (project.activeFrame >= project.frames.length) project.activeFrame = project.frames.length - 1;
    } else {
      project.frames.splice(entry.index, 0, entry.frame);
      buffers.splice(entry.index, 0, entry.canvases);
      project.activeFrame = entry.index;
    }
    return;
  }
  if (entry.type === 'delete-frame') {
    if (dir < 0) {
      project.frames.splice(entry.index, 0, entry.frame);
      buffers.splice(entry.index, 0, entry.canvases);
      project.activeFrame = entry.index;
    } else {
      project.frames.splice(entry.index, 1);
      buffers.splice(entry.index, 1);
      if (project.activeFrame > entry.index) project.activeFrame -= 1;
      else if (project.activeFrame >= project.frames.length) project.activeFrame = project.frames.length - 1;
    }
  }
}

function undo() {
  const entry = history.undo();
  if (!entry) return false;
  applyEntry(entry, -1);
  markDirty();
  renderAll();
  playUndo();
  noteUndoBurst();
  return true;
}

function redo() {
  const entry = history.redo();
  if (!entry) return false;
  applyEntry(entry, 1);
  markDirty();
  renderAll();
  return true;
}

function addLayer() {
  if (state.playing) stop();
  const result = modelAddLayer(project);
  if (!result.ok) return false;
  const canvases = [];
  for (let f = 0; f < buffers.length; f += 1) {
    const canvas = makeCanvas();
    buffers[f].push(canvas);
    canvases.push(canvas);
  }
  history.push({ type: 'add-layer', index: result.index, layer: result.layer, canvases });
  markDirty();
  renderAll();
  tell('sheet-added');
  return true;
}

function deleteLayer() {
  if (state.playing) stop();
  const index = project.activeLayer;
  const canvases = buffers.map((row) => row[index]);
  const result = modelDeleteLayer(project, index);
  if (!result.ok) return false;
  for (let f = 0; f < buffers.length; f += 1) buffers[f].splice(index, 1);
  history.push({ type: 'delete-layer', index, layer: result.layer, canvases });
  markDirty();
  renderAll();
  return true;
}

function moveActiveLayer(direction) {
  const from = project.activeLayer;
  const result = modelMoveLayer(project, from, direction);
  if (!result.ok) return false;
  for (let f = 0; f < buffers.length; f += 1) {
    const [canvas] = buffers[f].splice(from, 1);
    buffers[f].splice(result.to, 0, canvas);
  }
  history.push({ type: 'move-layer', from, to: result.to });
  markDirty();
  renderAll();
  return true;
}

function toggleLayer(index) {
  const n = Number(index);
  if (!Number.isInteger(n) || !project.layers[n]) return;
  project.layers[n].visible = !project.layers[n].visible;
  state.needsDraft = true;
  state.dirty = true;
  renderLayers();
  renderFrames();
  syncControls();
  redraw();
}

function addFrame() {
  if (state.playing) stop();
  const result = modelAddFrame(project);
  if (!result.ok) return false;
  const canvases = project.layers.map(() => makeCanvas());
  buffers.splice(result.index, 0, canvases);
  history.push({ type: 'add-frame', index: result.index, frame: result.frame, canvases });
  markDirty();
  renderAll();
  playFrame();
  helper.cheer(touch.isOn() ? 'New page. Draw the next move!' : 'New frame. Draw the next move!');
  tell('page');
  return true;
}

function copyFrame() {
  if (state.playing) stop();
  const source = project.activeFrame;
  const result = modelCopyFrame(project, source);
  if (!result.ok) return false;
  const canvases = buffers[source].map(cloneCanvas);
  buffers.splice(result.index, 0, canvases);
  history.push({ type: 'copy-frame', index: result.index, frame: result.frame, canvases });
  markDirty();
  renderAll();
  tell('page', { copy: true });
  return true;
}

function deleteFrame() {
  if (state.playing) stop();
  const index = project.activeFrame;
  const canvases = buffers[index];
  const result = modelDeleteFrame(project, index);
  if (!result.ok) return false;
  buffers.splice(index, 1);
  history.push({ type: 'delete-frame', index, frame: result.frame, canvases });
  markDirty();
  renderAll();
  return true;
}

/** Hold a page and slide it to another place. A finger holds first, so a quick swipe still
    scrolls the strip; a mouse only has to pull. */
function bindPageDrag() {
  let drag = null;
  let quiet = false;
  const finish = (drop) => {
    if (!drag) return;
    const { btn, from, to, lifted, timer, edge } = drag;
    clearTimeout(timer);
    clearInterval(edge);
    drag = null;
    if (!lifted) return;
    btn.classList.remove('is-lifted');
    frameStrip.querySelectorAll('.drop-before, .drop-after').forEach((node) => node.classList.remove('drop-before', 'drop-after'));
    btn.style.transform = '';
    quiet = true;
    setTimeout(() => { quiet = false; }, 350);
    if (drop && !moveFrameTo(from, to)) gotoFrame(from);
  };
  const aim = () => {
    const pages = [...frameStrip.querySelectorAll('.frame-btn')];
    drag.btn.style.transform = 'translateX(' + Math.round(drag.x - drag.startX + frameStrip.scrollLeft - drag.scroll) + 'px)';
    let to = 0;
    pages.forEach((page, i) => {
      page.classList.remove('drop-before', 'drop-after');
      if (i === drag.from) return;
      const box = page.getBoundingClientRect();
      if (drag.x > box.left + box.width / 2) to += 1;
    });
    drag.to = to;
    if (to < drag.from) pages[to].classList.add('drop-before');
    else if (to > drag.from) pages[to].classList.add('drop-after');
  };
  const lift = () => {
    if (!drag || drag.lifted) return;
    if (state.playing) stop();
    drag.lifted = true;
    drag.btn.classList.add('is-lifted');
    drag.edge = setInterval(() => {
      const box = frameStrip.getBoundingClientRect();
      const pull = drag.x < box.left + 40 ? -9 : drag.x > box.right - 40 ? 9 : 0;
      if (pull) { frameStrip.scrollLeft += pull; aim(); }
    }, 30);
    aim();
  };
  frameStrip.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('.frame-btn');
    if (!btn || drag || (e.pointerType === 'mouse' && e.button !== 0) || project.frames.length < 2) return;
    const from = Number(btn.dataset.index);
    drag = { btn, from, to: from, id: e.pointerId, mouse: e.pointerType === 'mouse', x: e.clientX, startX: e.clientX, scroll: frameStrip.scrollLeft, lifted: false };
    if (!drag.mouse) drag.timer = setTimeout(lift, 320);
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.x = e.clientX;
    if (!drag.lifted) {
      if (Math.abs(drag.x - drag.startX) < 9) return;
      if (drag.mouse) lift();
      else finish(false);
      return;
    }
    aim();
  });
  window.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) finish(true); });
  window.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) finish(false); });
  /* Once a page is lifted the finger carries it, and the strip must not scroll under it. */
  frameStrip.addEventListener('touchmove', (e) => { if (drag && drag.lifted) e.preventDefault(); }, { passive: false });
  frameStrip.addEventListener('contextmenu', (e) => e.preventDefault());
  frameStrip.addEventListener('click', (e) => { if (quiet) { e.preventDefault(); e.stopPropagation(); } }, true);
}

function pointFromEvent(e) {
  const rect = view.getBoundingClientRect();
  const x = rect.width ? ((e.clientX - rect.left) * W) / rect.width : 0;
  const y = rect.height ? ((e.clientY - rect.top) * H) / rect.height : 0;
  return {
    x: Math.max(0, Math.min(W, x)),
    y: Math.max(0, Math.min(H, y)),
  };
}

function shapeBox() {
  const x1 = gesture.start.x;
  const y1 = gesture.start.y;
  let x2 = gesture.current.x;
  let y2 = gesture.current.y;
  if (gesture.shift) {
    const snapped = gesture.tool === 'line'
      ? constrainLine(x1, y1, x2, y2)
      : constrainSquare(x1, y1, x2, y2);
    x2 = snapped.x;
    y2 = snapped.y;
  }
  return { x1, y1, x2, y2 };
}

function paintStickerPreview(cursor) {
  const item = resolveSticker(state.stickerId);
  const img = item ? stickerCache.get(stickerKey(item)) : null;
  const long = stickerSize(state.size);
  let dw = long;
  let dh = long;
  const ready = !!(img && img.complete && img.naturalWidth && img.naturalHeight);
  if (ready) {
    const scale = long / Math.max(img.naturalWidth, img.naturalHeight);
    dw = img.naturalWidth * scale;
    dh = img.naturalHeight * scale;
  }
  overlayCtx.save();
  overlayCtx.globalAlpha = 0.45;
  if (ready) overlayCtx.drawImage(img, cursor.x - dw / 2, cursor.y - dh / 2, dw, dh);
  else {
    const px = W / Math.max(1, stage.clientWidth);
    overlayCtx.strokeStyle = '#6d4ee8';
    overlayCtx.lineWidth = 1.5 * px;
    overlayCtx.strokeRect(cursor.x - dw / 2, cursor.y - dh / 2, dw, dh);
  }
  overlayCtx.restore();
}

function paintOverlay(cursor) {
  overlayCtx.setTransform(1, 0, 0, 1, 0, 0);
  overlayCtx.clearRect(0, 0, W, H);
  if (gesture.kind === 'shape' && gesture.start && gesture.current) {
    const box = shapeBox();
    const style = inkOpts(gesture.color, gesture.tool, gesture.pressure);
    if (gesture.tool === 'line') drawLineShape(overlayCtx, box.x1, box.y1, box.x2, box.y2, style);
    else if (gesture.tool === 'rectangle') drawRectShape(overlayCtx, box.x1, box.y1, box.x2, box.y2, style);
    else if (gesture.tool === 'ellipse') drawEllipseShape(overlayCtx, box.x1, box.y1, box.x2, box.y2, style);
  }
  if (!cursor) return;
  if (state.tool === 'sticker' && !gesture.kind) {
    paintStickerPreview(cursor);
    return;
  }
  const scale = W / Math.max(1, stage.clientWidth);
  overlayCtx.save();
  overlayCtx.globalAlpha = 1;
  overlayCtx.globalCompositeOperation = 'source-over';
  overlayCtx.strokeStyle = '#6d4ee8';
  overlayCtx.lineWidth = 1.75 * scale;
  const radius = gestureRadius();
  overlayCtx.beginPath();
  if (radius > 0) overlayCtx.arc(cursor.x, cursor.y, Math.max(radius, 1), 0, Math.PI * 2);
  else {
    const arm = 8 * scale;
    overlayCtx.moveTo(cursor.x - arm, cursor.y);
    overlayCtx.lineTo(cursor.x + arm, cursor.y);
    overlayCtx.moveTo(cursor.x, cursor.y - arm);
    overlayCtx.lineTo(cursor.x, cursor.y + arm);
  }
  overlayCtx.stroke();
  overlayCtx.restore();
}

function gestureRadius() {
  if (state.tool === 'pencil') return pencilWidth(state.size) / 2;
  if (state.tool === 'brush' || state.tool === 'eraser' || state.tool === 'line' || state.tool === 'rectangle' || state.tool === 'ellipse') {
    return state.size / 2;
  }
  return 0;
}

function addStrokePoint(p, factor) {
  const pts = gesture.points;
  const prev = pts[pts.length - 1];
  if (Math.hypot(p.x - prev[0], p.y - prev[1]) < 0.4) return;
  pts.push([p.x, p.y]);
  const scale = factor != null ? factor : gesture.pressure;
  const style = inkOpts(gesture.color, gesture.tool, scale);
  if (style.hard) drawSegment(gesture.token.ctx, prev, [p.x, p.y], style);
  else {
    const mid = [(prev[0] + p.x) / 2, (prev[1] + p.y) / 2];
    const from = gesture.lastMid || prev;
    drawCurve(gesture.token.ctx, from, prev, mid, style);
    gesture.lastMid = mid;
  }
  redraw();
}

function onPointerDown(e) {
  if (pinchBlockedId != null && e.pointerId === pinchBlockedId) {
    pinchBlockedId = null;
    return;
  }
  if (!ready || e.target === textInput) return;
  if (!e.target.closest('#stage')) return;
  if (textSession) {
    commitText();
    return;
  }
  if (e.button !== 0 && e.button !== 2) return;
  if (gesture.pointerId != null) return;
  if (state.playing) stop();
  /* Touch only: a mark on a hidden sheet would vanish as she draws it, so the sheet shows. */
  if (touch.isOn() && state.tool !== 'picker' && !project.layers[project.activeLayer].visible) toggleLayer(project.activeLayer);
  const p = pointFromEvent(e);
  const which = colorForPress(e.button, state.paintWith);
  const color = which === 'secondary' ? state.secondary : state.primary;
  if (state.tool === 'fill') {
    doFill(p.x, p.y, color);
    return;
  }
  if (state.tool === 'picker') {
    doPick(p.x, p.y, which);
    return;
  }
  if (state.tool === 'text') {
    e.preventDefault();
    beginText(p.x, p.y, color);
    return;
  }
  if (state.tool === 'sticker') {
    sticker(state.stickerId, p.x, p.y);
    return;
  }
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* the stroke still tracks the pointer */ }
  gesture.kind = (state.tool === 'line' || state.tool === 'rectangle' || state.tool === 'ellipse') ? 'shape' : 'stroke';
  gesture.pointerId = e.pointerId;
  gesture.pointerType = e.pointerType || '';
  gesture.startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  gesture.pressure = penPressureFactor(e.pointerType, e.pressure);
  gesture.tool = state.tool;
  gesture.color = color;
  gesture.points = [[p.x, p.y]];
  gesture.start = p;
  gesture.current = p;
  gesture.lastMid = null;
  gesture.shift = e.shiftKey;
  gesture.token = beginPixels();
  helper.setBusy(true);
}

function notePressure(e) {
  const factor = penPressureFactor(e.pointerType, e.pressure);
  if (factor != null) gesture.pressure = factor;
}

function cancelLiveStroke() {
  const token = gesture.token;
  if (token && token.before && token.ctx) token.ctx.putImageData(token.before, 0, 0);
  const id = gesture.pointerId;
  gesture.kind = null;
  gesture.pointerId = null;
  gesture.pointerType = '';
  gesture.startedAt = 0;
  gesture.pressure = null;
  gesture.token = null;
  gesture.points = [];
  gesture.start = null;
  gesture.current = null;
  gesture.lastMid = null;
  if (id != null) {
    try { stage.releasePointerCapture(id); } catch (err) { /* the finger already left */ }
  }
  helper.setBusy(false);
  syncEmptyHint();
  redraw();
  overlayCtx.setTransform(1, 0, 0, 1, 0, 0);
  overlayCtx.clearRect(0, 0, W, H);
}

function onPossiblePinch(e) {
  if (!gesture.kind || gesture.pointerId == null || e.pointerId === gesture.pointerId) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!shouldCancelPinchStroke({
    secondPointerType: e.pointerType,
    firstPointerType: gesture.pointerType,
    kind: gesture.kind,
    tool: gesture.tool,
    secondPointerId: e.pointerId,
    firstPointerId: gesture.pointerId,
    elapsedMs: now - gesture.startedAt,
  })) return;
  pinchBlockedId = e.pointerId;
  cancelLiveStroke();
}

function onPointerMove(e) {
  if (!ready) return;
  const p = pointFromEvent(e);
  if (e.target.closest && e.target.closest('#stage')) hoverPoint = p;
  if (!gesture.kind || e.pointerId !== gesture.pointerId) {
    if (e.target.closest && e.target.closest('#stage')) paintOverlay(p);
    return;
  }
  if (gesture.kind === 'stroke') {
    const list = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    const events = list && list.length ? list : [e];
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      addStrokePoint(pointFromEvent(ev), penPressureFactor(ev.pointerType, ev.pressure));
    }
    notePressure(e);
  } else {
    gesture.current = p;
    gesture.shift = e.shiftKey;
    notePressure(e);
  }
  paintOverlay(p);
}

function endGesture(e) {
  if (!gesture.kind || (e && e.pointerId !== gesture.pointerId)) return;
  if (e) gesture.shift = !!e.shiftKey;
  if (gesture.kind === 'stroke') {
    const style = inkOpts(gesture.color, gesture.tool, gesture.pressure);
    if (gesture.points.length === 1) {
      drawDot(gesture.token.ctx, gesture.points[0][0], gesture.points[0][1], style);
    } else if (!style.hard && gesture.lastMid) {
      const last = gesture.points[gesture.points.length - 1];
      drawSegment(gesture.token.ctx, gesture.lastMid, last, style);
    }
    commitPixels(gesture.token, 'stroke');
  } else if (gesture.start && gesture.current) {
    const box = shapeBox();
    const style = inkOpts(gesture.color, gesture.tool, gesture.pressure);
    let drew = false;
    if (gesture.tool === 'line') drew = drawLineShape(gesture.token.ctx, box.x1, box.y1, box.x2, box.y2, style);
    else if (gesture.tool === 'rectangle') drew = drawRectShape(gesture.token.ctx, box.x1, box.y1, box.x2, box.y2, style);
    else drew = drawEllipseShape(gesture.token.ctx, box.x1, box.y1, box.x2, box.y2, style);
    if (drew) commitPixels(gesture.token, gesture.tool);
  }
  gesture.kind = null;
  gesture.pointerId = null;
  gesture.token = null;
  helper.setBusy(false);
  syncEmptyHint();
  overlayCtx.clearRect(0, 0, W, H);
}

function downloadBlob(blob, name) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
}

function isCoarsePointer() {
  try {
    return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  } catch (err) {
    return false;
  }
}

function coarseShareFile(blob, name) {
  if (!blob || !isCoarsePointer()) return null;
  if (typeof navigator.canShare !== 'function' || typeof navigator.share !== 'function' || typeof File !== 'function') return null;
  let file;
  try {
    file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
  } catch (err) {
    return null;
  }
  try {
    if (!navigator.canShare({ files: [file] })) return null;
  } catch (err) {
    return null;
  }
  return file;
}

function shareOrDownload(blob, name, title) {
  const file = coarseShareFile(blob, name);
  if (!file) {
    downloadBlob(blob, name);
    return Promise.resolve('downloaded');
  }
  return navigator.share({ files: [file], title: title || name }).then(
    () => 'shared',
    (err) => {
      if (err && err.name === 'AbortError') return 'aborted';
      downloadBlob(blob, name);
      return 'fallback';
    },
  );
}

function finishDeliver(how) {
  if (how === 'aborted') return;
  if (how === 'shared') helper.cheer('Picture shared!', true);
  else if (how === 'fallback') helper.cheer('Download started.', true);
  else helper.cheer('Picture downloaded!', true);
  speak('save-picture', { once: true });
}

function exportPNG() {
  paintFrameOn(exportCtx, project.activeFrame);
  return new Promise((resolve) => {
    exportCanvas.toBlob((blob) => {
      if (!blob) {
        resolve(blob);
        return;
      }
      shareOrDownload(blob, artFileName('png', new Date()), 'Art Studio picture').then((how) => {
        finishDeliver(how);
        resolve(blob);
      });
    }, 'image/png');
  });
}

function snapshotPayload() {
  const frames = [];
  for (let f = 0; f < project.frames.length; f += 1) {
    frames.push({
      id: project.frames[f].id,
      layers: buffers[f].map((canvas) => canvas.toDataURL('image/png')),
    });
  }
  return {
    title: state.title,
    titleChosen: state.titleChosen,
    projectId: state.projectId,
    savedLabel: state.savedLabel,
    dirty: state.dirty,
    mode: state.mode,
    tool: state.tool,
    primary: state.primary,
    secondary: state.secondary,
    size: state.size,
    opacity: state.opacity,
    filled: state.filled,
    font: state.font,
    stickerGroup: state.stickerGroup,
    stickerId: state.stickerId,
    mine: myStickers(),
    fps: project.fps,
    onion: project.onion,
    loop: project.loop,
    activeLayer: project.activeLayer,
    activeFrame: project.activeFrame,
    layers: project.layers.map((layer) => ({ id: layer.id, name: layer.name, visible: layer.visible })),
    frames,
  };
}

/** Every page, small, so the gallery card can play the animation. */
function reel() {
  return project.frames.length > 1 ? project.frames.map((_, i) => thumbnailDataURL(i)) : [];
}

function pagesText(count) {
  return count > 1 ? 'Animation, ' + count + ' pages' : 'Picture';
}

function thumbnailDataURL(frameIndex) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 108;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 192, 108);
  const row = buffers[frameIndex];
  for (let i = 0; i < project.layers.length; i += 1) {
    if (!project.layers[i].visible || !row[i]) continue;
    ctx.drawImage(row[i], 0, 0, 192, 108);
  }
  return canvas.toDataURL('image/jpeg', 0.7);
}

function canvasFromPng(url) {
  const canvas = makeCanvas();
  if (!url) return Promise.resolve(canvas);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx2d(canvas).drawImage(img, 0, 0, W, H);
      resolve(canvas);
    };
    img.onerror = () => resolve(canvas);
    img.src = url;
  });
}

async function applyPayload(payload) {
  const layers = (payload.layers || []).map((layer) => ({
    id: layer.id || makeId(),
    name: layer.name || 'Layer',
    visible: layer.visible !== false,
  }));
  if (!layers.length) return;
  const frames = (payload.frames || []).map((frame) => ({ id: frame.id || makeId() }));
  if (!frames.length) return;
  project = {
    width: W,
    height: H,
    fps: [4, 6, 8, 12].includes(payload.fps) ? payload.fps : 6,
    onion: payload.onion !== false,
    loop: payload.loop !== false,
    layers,
    frames,
    activeLayer: Math.max(0, Math.min(layers.length - 1, payload.activeLayer | 0)),
    activeFrame: Math.max(0, Math.min(frames.length - 1, payload.activeFrame | 0)),
  };
  buffers = [];
  for (let f = 0; f < payload.frames.length; f += 1) {
    const row = [];
    const urls = payload.frames[f].layers || [];
    for (let i = 0; i < layers.length; i += 1) row.push(await canvasFromPng(urls[i]));
    buffers.push(row);
  }
  if (payload.mode === 'draw' || payload.mode === 'animate') state.mode = touch.isOn() ? 'animate' : payload.mode;
  if (payload.tool && TOOL_LABELS[payload.tool]) state.tool = payload.tool;
  if (payload.primary) state.primary = normalizeHex(payload.primary) || state.primary;
  if (payload.secondary) state.secondary = normalizeHex(payload.secondary) || state.secondary;
  if (payload.size != null) state.size = Math.max(1, Math.min(80, payload.size | 0));
  if (payload.opacity != null) state.opacity = Math.max(10, Math.min(100, payload.opacity | 0));
  if (payload.font && FONTS[payload.font]) state.font = payload.font;
  if (payload.filled != null) state.filled = !!payload.filled;
  restoreMyStickers(payload.mine);
  if (payload.stickerGroup) state.stickerGroup = payload.stickerGroup;
  if (payload.stickerId) state.stickerId = payload.stickerId;
  if (!resolveSticker(state.stickerId)) { state.stickerGroup = 'animals'; state.stickerId = 'animals-bunny'; }
  if (payload.title) state.title = payload.title;
  if (payload.titleChosen != null) state.titleChosen = !!payload.titleChosen;
  if (payload.projectId !== undefined) state.projectId = payload.projectId;
  if (payload.dirty != null) state.dirty = !!payload.dirty;
  if (payload.savedLabel) state.savedLabel = payload.savedLabel;
  state.needsDraft = false;
  history = new History(HISTORY_LIMIT);
  shots = [];
  /* A picture that was left on another sheet, or with one hidden, opens with Sheets in view. */
  touch.setSheetsOpen(project.activeLayer !== layers.length - 1 || layers.some((layer) => !layer.visible));
  tell('fresh');
}

async function writePiece() {
  try {
    if (!state.projectId) state.projectId = makeId();
    const payload = snapshotPayload();
    const record = {
      id: state.projectId,
      title: state.title || 'My art',
      updated: new Date().toISOString(),
      thumbnail: thumbnailDataURL(project.activeFrame),
      reel: reel(),
      width: W,
      height: H,
      fps: project.fps,
      layers: payload.layers,
      frames: payload.frames,
      mine: payload.mine,
      activeLayer: project.activeLayer,
      activeFrame: project.activeFrame,
      onion: project.onion,
      loop: project.loop,
    };
    await library.savePiece(record);
    state.dirty = false;
    state.needsDraft = false;
    state.savedLabel = clockLabel(new Date());
    payload.savedLabel = state.savedLabel;
    payload.dirty = false;
    payload.projectId = state.projectId;
    payload.titleChosen = true;
    await library.saveDraft(payload);
    syncControls();
    playChime();
    helper.cheer(project.frames.length > 1 ? 'Saved! All ' + project.frames.length + ' pages are in your gallery.' : 'Saved to your gallery!', true);
    speak('save-picture', { once: true });
    return record.id;
  } catch (err) {
    state.savedLabel = 'failed';
    syncControls();
    helper.cheer('That did not save. Please try again.', true);
    return null;
  }
}

function save(title) {
  if (typeof title === 'string' && title.trim()) {
    state.title = title.trim().slice(0, 80);
    state.titleChosen = true;
    return writePiece();
  }
  if (!state.titleChosen) {
    return new Promise((resolve) => {
      saveResolver = resolve;
      saveCloseIsCancel = true;
      $('save-title').value = state.title || 'My art';
      $('save-dialog').showModal();
      $('save-title').focus();
      $('save-title').select();
    });
  }
  return writePiece();
}

function confirmSave() {
  saveCloseIsCancel = false;
  const title = $('save-title').value.trim() || 'My art';
  state.title = title.slice(0, 80);
  state.titleChosen = true;
  $('save-dialog').close();
  writePiece().then((id) => {
    if (saveResolver) {
      saveResolver(id);
      saveResolver = null;
    }
  });
}

function cancelSave() {
  saveCloseIsCancel = true;
  $('save-dialog').close();
}

function openConfirm(message, yesLabel, action) {
  $('confirm-text').textContent = message;
  setButtonLabel($('confirm-yes'), yesLabel);
  $('confirm-yes').title = yesLabel;
  pendingConfirm = action;
  $('confirm-dialog').showModal();
}

function requestNew() {
  if (!state.dirty) {
    doNew();
    return;
  }
  openConfirm('This picture has unsaved changes. Start a new picture anyway?', 'Start new', doNew);
}

function doNew() {
  resetArtwork();
  touch.setSheetsOpen(false);
  tell('fresh');
  library.clearDraft().catch(() => {});
  renderAll();
}

let cardTimers = [];
function stopCards() {
  cardTimers.forEach(clearInterval);
  cardTimers = [];
}

function playCard(img, pictures, fps) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let at = 0;
  cardTimers.push(setInterval(() => {
    at = (at + 1) % pictures.length;
    img.src = pictures[at];
  }, 1000 / (fps || 6)));
}

/* ---- My pictures: Color Garden's My Art album, or a photo from the iPad ---- */
let myPictures = [];
let myUrls = [];
let chosenPicture = null;

function releasePictures() {
  myUrls.forEach((url) => URL.revokeObjectURL(url));
  myUrls = [];
  myPictures = [];
}

function showPictureList() {
  chosenPicture = null;
  $('pictures-choose').hidden = true;
  $('pictures-list').hidden = false;
  $('pictures-title').textContent = 'My pictures';
}

async function openPictures(wanted) {
  const dialog = $('pictures-dialog');
  if (!dialog.open) dialog.showModal();
  if ($('gallery-dialog').open) $('gallery-dialog').close();
  closeMore();
  showPictureList();
  releasePictures();
  const root = $('pictures-grid');
  root.replaceChildren();
  $('pictures-note').textContent = 'Looking for your pictures…';
  const found = await listMyPictures(location.pathname);
  if (!dialog.open) return;
  myPictures = found;
  $('pictures-note').textContent = found.length
    ? 'These are from My Art in Color Garden. Tap one.'
    : 'No pictures here yet. In Color Garden, tap Save to My Art. Then come back.';
  found.forEach((item, i) => {
    const url = URL.createObjectURL(item.blob);
    myUrls.push(url);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.action = 'pickPicture';
    btn.dataset.index = String(i);
    btn.setAttribute('aria-label', item.title);
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.src = url;
    btn.append(img);
    root.append(btn);
  });
  const at = wanted ? found.findIndex((item) => item.key === wanted) : -1;
  if (at >= 0) pickPicture(at);
}

async function choosePicture(url, title) {
  try {
    const img = await loadImage(url);
    if (!$('pictures-dialog').open) return;
    chosenPicture = { img, title };
    $('pictures-big').src = url;
    $('pictures-list').hidden = true;
    $('pictures-choose').hidden = false;
    $('pictures-title').textContent = 'What shall it be?';
    $('picture-every').hidden = project.frames.length < 2;
    const onePage = project.frames.length < 2;
    const empty = onePage && !buffers[0].some(canvasHasInk);
    $('picture-last').hidden = empty || (project.frames.length >= MAX_FRAMES && buffers[project.frames.length - 1].some(canvasHasInk));
    $('picture-page').querySelector('span').textContent = empty ? 'Background' : 'Behind page ' + (project.activeFrame + 1);
  } catch (err) {
    $('pictures-note').textContent = 'That picture did not open. Try another one.';
  }
}

function pickPicture(index) {
  if (myPictures[index]) choosePicture(myUrls[index], myPictures[index].title);
}

function pickPhoto(file) {
  if (!file || !/^image[/]/.test(file.type)) return;
  const url = URL.createObjectURL(file);
  myUrls.push(url);
  choosePicture(url, 'My photo');
}

function usePicture(how) {
  if (!chosenPicture) return;
  const { img, title } = chosenPicture;
  $('pictures-dialog').close();
  if (how === 'last') {
    if (placeOnLastPage(img)) helper.cheer('Your picture is on the last page. Draw on top!', true);
    return;
  }
  if (how !== 'sticker') {
    placePicture(img, how === 'every');
    helper.cheer(how === 'every' ? 'Your picture is on every page. Draw on top!' : 'Your picture is the background. Draw on top!', true);
    return;
  }
  const item = addMySticker(cutSticker(img), title);
  state.stickerGroup = 'mine';
  state.stickerId = item.id;
  setTool('sticker');
  setSize(22);
  renderStickers();
  syncControls();
  helper.cheer('Your picture is a sticker. Tap the page. Move it a bit on each page to make it go!', true);
}

async function refreshGallery() {
  const root = $('gallery-list');
  stopCards();
  root.replaceChildren();
  let items = [];
  try {
    items = await library.listPieces();
  } catch (err) {
    const note = document.createElement('p');
    note.textContent = 'The gallery could not be opened.';
    root.append(note);
    return;
  }
  if (!items.length) {
    const note = document.createElement('p');
    note.textContent = 'No saved pictures yet.';
    root.append(note);
    return;
  }
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const card = document.createElement('article');
    card.className = 'card';
    const img = document.createElement('img');
    img.src = item.thumbnail || '';
    img.alt = '';
    const title = document.createElement('h3');
    title.textContent = item.title || 'My art';
    const kind = document.createElement('p');
    const pages = (item.frames || []).length;
    kind.className = 'card-kind' + (pages > 1 ? ' is-animation' : '');
    kind.textContent = pagesText(pages);
    if (item.reel && item.reel.length > 1) playCard(img, item.reel, item.fps);
    const when = document.createElement('p');
    when.textContent = formatWhen(item.updated);
    card.append(img, title, kind, when, labelledButton('Open', 'open', item.id), labelledButton('Download PNG', 'downloadSaved', item.id), labelledButton('Delete', 'deleteSaved', item.id));
    root.append(card);
  }
}

function labelledButton(text, action, id) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.action = action;
  btn.dataset.id = id;
  btn.textContent = text;
  btn.title = text;
  btn.setAttribute('aria-label', text);
  return btn;
}

function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

async function openGallery() {
  if (!$('gallery-dialog').open) $('gallery-dialog').showModal();
  await refreshGallery();
}

async function listGallery() {
  const items = await library.listPieces();
  return items.map((item) => ({ id: item.id, title: item.title, updated: item.updated }));
}

async function open(id) {
  const record = await library.getPiece(id);
  if (!record || !record.frames) return;
  if (state.playing) stop();
  await applyPayload({
    layers: record.layers,
    frames: record.frames,
    mine: record.mine,
    fps: record.fps,
    onion: record.onion,
    loop: record.loop,
    activeLayer: record.activeLayer,
    activeFrame: record.activeFrame,
    title: record.title,
    titleChosen: true,
    projectId: record.id,
    dirty: false,
  });
  state.projectId = record.id;
  state.title = record.title || 'My art';
  state.titleChosen = true;
  state.dirty = false;
  state.needsDraft = false;
  state.savedLabel = clockLabel(new Date(record.updated));
  canvasPristine = false;
  renderAll();
  try { await library.saveDraft(snapshotPayload()); } catch (err) { /* the opened picture is still on screen */ }
  if ($('gallery-dialog').open) $('gallery-dialog').close();
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = url;
  });
}

async function downloadSaved(id) {
  const record = await library.getPiece(id);
  if (!record || !record.frames || !record.frames.length) return;
  const index = Math.max(0, Math.min(record.frames.length - 1, record.activeFrame | 0));
  const frame = record.frames[index];
  const canvas = makeCanvas();
  const ctx = ctx2d(canvas);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < frame.layers.length; i += 1) {
    if (record.layers[i] && record.layers[i].visible === false) continue;
    try {
      const img = await loadImage(frame.layers[i]);
      ctx.drawImage(img, 0, 0, W, H);
    } catch (err) { /* skip a missing layer */ }
  }
  await new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve();
        return;
      }
      shareOrDownload(blob, artFileName('png', new Date()), 'Art Studio picture').then((how) => {
        finishDeliver(how);
        resolve();
      });
    }, 'image/png');
  });
}

function askDelete(id) {
  openConfirm('Delete this saved picture?', 'Delete', async () => {
    await library.deletePiece(id);
    if (state.projectId === id) {
      state.projectId = null;
      state.dirty = true;
      state.savedLabel = 'unsaved';
      syncControls();
    }
    await refreshGallery();
  });
}

let draftPending = false;
let autosaveTimer = 0;
let autosaveCost = 0;

function hasPages(draft) {
  return !!(draft && draft.payload && draft.payload.frames && draft.payload.frames.length);
}

async function takeLateDraft(draft) {
  if (!hasPages(draft)) return;
  if (canvasPristine && !state.dirty) {
    await applyPayload(draft.payload);
    canvasPristine = false;
    renderAll();
    return;
  }
  /* She has already begun something new: her old picture goes to the gallery, not away. */
  const old = draft.payload;
  await library.savePiece({
    id: old.projectId || makeId(), title: old.title || 'My art', updated: new Date().toISOString(),
    thumbnail: (old.frames[0].layers || []).slice(-1)[0] || '', reel: [], width: W, height: H, fps: old.fps,
    layers: old.layers, frames: old.frames, mine: old.mine, activeLayer: old.activeLayer, activeFrame: old.activeFrame,
    onion: old.onion, loop: old.loop,
  });
}

/** Keep the work a few seconds after the last change. A long animation takes longer to write,
    so it waits for a longer pause and never stops her drawing. */
function autosaveSoon() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(autosave, Math.max(3000, Math.min(20000, autosaveCost * 15)));
}

async function autosave() {
  if (!ready || draftPending || state.playing || !state.needsDraft || gesture.kind || textSession) return;
  try {
    const began = performance.now();
    const payload = snapshotPayload();
    autosaveCost = performance.now() - began;
    state.needsDraft = false;
    if (state.savedLabel === 'not yet' || state.savedLabel === 'unsaved') payload.savedLabel = 'draft';
    payload.dirty = true;
    await library.saveDraft(payload);
    if (state.savedLabel === 'not yet' || state.savedLabel === 'unsaved') state.savedLabel = 'draft';
    renderStatus();
  } catch (err) { state.needsDraft = true; /* the next interval tries again */ }
}

function chosenRepeat() {
  const value = Number($('video-repeat').value);
  return value === 2 || value === 3 || value === 5 ? value : 1;
}

function updateVideoCopy() {
  const timing = animationLoops(project.frames.length, project.fps, chosenRepeat());
  let text = 'Length: ' + timing.seconds.toFixed(1) + ' seconds';
  if (timing.capped) text += ' (capped at 30 seconds)';
  $('video-length').textContent = text;
  $('video-shots').textContent = 'Snapshots: ' + shots.length + '. Plays across ' + $('video-seconds').value + ' seconds, then holds the last picture for 1.5 seconds.';
}

function showVideoSetup() {
  $('video-setup').hidden = false;
  $('video-progress').hidden = true;
  $('video-result').hidden = true;
  $('video-error').hidden = true;
  updateVideoCopy();
}

function showVideoError(message) {
  helper.setBusy(false);
  $('video-setup').hidden = true;
  $('video-progress').hidden = true;
  $('video-result').hidden = true;
  $('video-error').hidden = false;
  $('video-error').textContent = message;
}

/* Music on the video (owner, 2026-12-22): songs kept in Toy Keyboard / Toy
   Guitar, see js/music.js. The preview paints the animation, looping, into
   the dialog's own small canvas while the song plays. */
const music = createMusic({
  width: W,
  height: H,
  paintPreview(ctx, elapsed) {
    const frames = Math.max(1, project.frames.length);
    paintFrameOn(ctx, Math.floor(elapsed * project.fps + 1e-6) % frames);
  },
});
music.mount($('video-setup'));

function openVideo() {
  if (!$('video-dialog').open) $('video-dialog').showModal();
  if (!activeRecord) { showVideoSetup(); music.refresh(); }
  speak('video-open', { once: true });
  tell('video-open');
}

function blobToImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('snapshot'));
    };
    img.src = url;
  });
}

function planAnimation() {
  const frames = Math.max(1, project.frames.length);
  const fps = project.fps;
  const repeat = [1, 2, 3, 5].includes(Number($('video-repeat').value)) ? Number($('video-repeat').value) : 1;
  const timing = animationLoops(frames, fps, repeat);
  const total = timing.seconds;
  return {
    total,
    draw(elapsed) {
      const lastSlot = Math.max(0, Math.round(total * fps) - 1);
      const slot = Math.min(lastSlot, Math.max(0, Math.floor(elapsed * fps + 1e-6)));
      paintFrameOn(recordCtx, slot % frames);
    },
  };
}

async function planTimelapse() {
  const seconds = [10, 20, 30].includes(Number($('video-seconds').value)) ? Number($('video-seconds').value) : 10;
  const total = seconds + 1.5;
  const images = [];
  for (let i = 0; i < shots.length; i += 1) {
    try { images.push(await blobToImage(shots[i].blob)); } catch (err) { /* skip */ }
  }
  return {
    total,
    draw(elapsed) {
      if (elapsed >= seconds || !images.length) {
        paintFrameOn(recordCtx, project.activeFrame);
        return;
      }
      const index = Math.min(images.length - 1, Math.floor((elapsed / seconds) * images.length));
      recordCtx.setTransform(1, 0, 0, 1, 0, 0);
      recordCtx.globalAlpha = 1;
      recordCtx.globalCompositeOperation = 'source-over';
      recordCtx.fillStyle = '#ffffff';
      recordCtx.fillRect(0, 0, W, H);
      recordCtx.drawImage(images[index], 0, 0, W, H);
    },
  };
}

async function exportVideo(opts) {
  const options = opts || {};
  if (options.repeat != null && [1, 2, 3, 5].includes(Number(options.repeat))) {
    $('video-repeat').value = String(Number(options.repeat));
  }
  if (options.seconds != null && [10, 20, 30].includes(Number(options.seconds))) {
    $('video-seconds').value = String(Number(options.seconds));
  }
  openVideo();
  if (activeRecord) return null;
  music.prime();
  if (state.playing) stop();
  const kind = options.kind === 'timelapse' ? 'timelapse' : 'animation';
  if (typeof MediaRecorder === 'undefined' || !recordCanvas.captureStream) {
    showVideoError(VIDEO_ERROR);
    throw new Error(VIDEO_ERROR);
  }
  let mime = pickVideoMime((type) => MediaRecorder.isTypeSupported(type));
  if (!mime) {
    showVideoError(VIDEO_ERROR);
    throw new Error(VIDEO_ERROR);
  }
  const plan = kind === 'timelapse' ? await planTimelapse() : planAnimation();
  /* Music: the song's track joins the canvas track. Where the browser will
     not record the two together, the video is made without it and says so. */
  let audio = null;
  let musicNote = '';
  if (music.hasChoice()) {
    try { audio = await music.exportTrack(plan.total); } catch (err) { audio = { unsupported: true }; }
    if (audio && audio.unsupported) { audio = null; musicNote = 'This browser made the video without music.'; }
  }
  let stream;
  let rec;
  try {
    stream = recordCanvas.captureStream(30);
  } catch (err) {
    showVideoError(VIDEO_ERROR);
    throw new Error(VIDEO_ERROR);
  }
  if (audio) {
    const audioMime = pickVideoMime((type) => MediaRecorder.isTypeSupported(type), true);
    try {
      const mixed = new MediaStream([...stream.getVideoTracks(), audio.track]);
      rec = new MediaRecorder(mixed, { mimeType: audioMime || undefined, videoBitsPerSecond: 4000000, audioBitsPerSecond: 128000 });
      stream = mixed;
      mime = rec.mimeType || audioMime || mime;
    } catch (err) {
      audio.stop();
      audio = null;
      rec = null;
      musicNote = 'This browser made the video without music.';
    }
  }
  if (!rec) {
    try {
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4000000 });
    } catch (err) {
      showVideoError(VIDEO_ERROR);
      throw new Error(VIDEO_ERROR);
    }
  }
  const chunks = [];
  const session = { cancelled: false, raf: 0, rec };
  activeRecord = session;
  voice.stop();
  rec.ondataavailable = (event) => {
    if (event.data && event.data.size) chunks.push(event.data);
  };
  const done = new Promise((resolve, reject) => {
    rec.onstop = () => {
      if (audio) audio.stop();
      stream.getTracks().forEach((track) => track.stop());
      if (session.raf) cancelAnimationFrame(session.raf);
      activeRecord = null;
      if (session.cancelled) {
        helper.setBusy(false);
        if ($('video-dialog').open) showVideoSetup();
        reject(new Error('cancelled'));
        return;
      }
      const blob = new Blob(chunks, { type: mime });
      showVideoResult(blob, mime, audio ? 'With music.' : musicNote);
      resolve({ blob, mime, seconds: plan.total });
    };
    rec.onerror = () => {
      if (audio) audio.stop();
      activeRecord = null;
      helper.setBusy(false);
      showVideoError(VIDEO_ERROR);
      reject(new Error(VIDEO_ERROR));
    };
  });
  $('video-setup').hidden = true;
  $('video-result').hidden = true;
  $('video-error').hidden = true;
  $('video-progress').hidden = false;
  plan.draw(0);
  $('video-progress-text').textContent = 'Recording 0.0 of ' + plan.total.toFixed(1) + ' seconds';
  rec.start();
  if (audio) audio.start();
  helper.setBusy(true, 'Recording. Keep this tab in front.');
  const started = performance.now();
  const step = () => {
    if (session.cancelled) return;
    const elapsed = (performance.now() - started) / 1000;
    const shown = Math.min(elapsed, plan.total);
    $('video-progress-text').textContent = 'Recording ' + shown.toFixed(1) + ' of ' + plan.total.toFixed(1) + ' seconds';
    if (elapsed >= plan.total) {
      plan.draw(plan.total);
      if (rec.state !== 'inactive') rec.stop();
      return;
    }
    plan.draw(elapsed);
    session.raf = requestAnimationFrame(step);
  };
  session.raf = requestAnimationFrame(step);
  return done;
}

function revealPreviewDuration(video, url) {
  const token = {};
  video._durationFix = token;
  let armed = false;
  const stop = () => {
    video.removeEventListener('durationchange', onTick);
    video.removeEventListener('timeupdate', onTick);
  };
  const onTick = () => {
    if (video._durationFix !== token) {
      stop();
      return;
    }
    if (!Number.isFinite(video.duration)) return;
    stop();
    try { video.currentTime = 0; } catch (err) { /* the control still shows the clip */ }
  };
  const arm = () => {
    if (armed || video._durationFix !== token) return;
    if (Number.isFinite(video.duration)) return;
    armed = true;
    video.addEventListener('durationchange', onTick);
    video.addEventListener('timeupdate', onTick);
    try { video.currentTime = 1e9; } catch (err) { /* seek once the clip can play */ }
  };
  video.addEventListener('loadedmetadata', () => {
    if (video._durationFix !== token) return;
    arm();
  }, { once: true });
  video.src = url;
  if (video.readyState >= 1) arm();
}

function showVideoResult(blob, mime, note) {
  helper.setBusy(false);
  $('video-setup').hidden = true;
  $('video-progress').hidden = true;
  $('video-error').hidden = true;
  $('video-result').hidden = false;
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = URL.createObjectURL(blob);
  revealPreviewDuration($('video-preview'), videoUrl);
  const ext = mime.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
  const label = ext === 'mp4' ? 'MP4' : 'WebM';
  $('video-format').textContent = 'Format used: ' + label + ' (' + mime + ').' + (note ? ' ' + note : '');
  pendingVideo = { blob, ext };
  playChime();
  helper.cheer('Video ready!', true);
  tell('video-done');
}

function cancelVideo() {
  const session = activeRecord;
  if (!session || session.cancelled) return;
  session.cancelled = true;
  if (session.raf) cancelAnimationFrame(session.raf);
  session.raf = 0;
  const rec = session.rec;
  try {
    if (rec && rec.state !== 'inactive') rec.stop();
  } catch (err) { /* a second stop is already inactive */ }
}

function closeVideo() {
  if (activeRecord) cancelVideo();
  music.stopPreview();
  $('video-dialog').close();
}

function downloadVideo() {
  if (!pendingVideo) return;
  const blob = pendingVideo.blob;
  shareOrDownload(blob, artFileName(pendingVideo.ext, new Date()), 'Art Studio video').then((how) => {
    if (how === 'fallback') helper.cheer('Download started.', true);
  });
}

function openHelp() {
  if (!$('help-dialog').open) $('help-dialog').showModal();
}

function buildHelp() {
  const table = document.createElement('table');
  const body = document.createElement('tbody');
  for (let i = 0; i < SHORTCUTS.length; i += 1) {
    const row = document.createElement('tr');
    const action = document.createElement('td');
    action.textContent = SHORTCUTS[i].label;
    const keys = document.createElement('td');
    keys.textContent = SHORTCUTS[i].keys;
    row.append(action, keys);
    body.append(row);
  }
  table.append(body);
  $('help-body').append(table);
  const voiceNote = document.createElement('p');
  voiceNote.textContent = 'Every voice here is AI-generated. None is a recording of a real person.';
  $('help-body').append(voiceNote);
}

function buildSwatches() {
  const root = $('swatches');
  for (let i = 0; i < SWATCHES.length; i += 1) {
    const hex = SWATCHES[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.action = 'setColor';
    btn.dataset.swatch = hex;
    btn.style.setProperty('--pot', hex);
    btn.title = 'Colour ' + hex + '. Tap or left click sets primary. Right click or a long press sets secondary.';
    btn.setAttribute('aria-label', 'Colour ' + hex);
    if (MAIN_SWATCHES.includes(hex)) btn.classList.add('main-pot');
    root.append(btn);
  }
}

function isTyping(el) {
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

function shortcutId(e) {
  if (e.altKey) return null;
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  if (mod && key === 'z' && e.shiftKey) return 'redo';
  if (mod && key === 'z') return 'undo';
  if (mod && key === 'y') return 'redo';
  if (mod && key === 's') return 'save';
  if (mod) return null;
  if (e.key === '[') return 'size-down';
  if (e.key === ']') return 'size-up';
  if (e.key === '?') return 'help';
  if (key === 'n' && e.shiftKey) return 'copy-frame';
  if (key === 'n') return 'add-frame';
  if (e.key === ',') return 'prev-frame';
  if (e.key === '.') return 'next-frame';
  if (e.key === ' ') return 'play';
  if (key === 'h') return 'help';
  if (e.shiftKey) return null;
  const simple = {
    b: 'brush', p: 'pencil', e: 'eraser', f: 'fill', l: 'line', r: 'rectangle',
    o: 'ellipse', t: 'text', s: 'sticker', i: 'picker', x: 'swap', k: 'onion',
    m: 'sound', v: 'voice', g: 'guide', 1: 'mode-draw', 2: 'mode-animate',
  };
  return simple[key] || null;
}

function runShortcut(id) {
  if (id === 'undo') undo();
  else if (id === 'redo') redo();
  else if (id === 'save') save();
  else if (id === 'size-down') setSize(state.size - 2);
  else if (id === 'size-up') setSize(state.size + 2);
  else if (id === 'swap') swapColors();
  else if (id === 'copy-frame') copyFrame();
  else if (id === 'add-frame') addFrame();
  else if (id === 'prev-frame') gotoFrame(project.activeFrame - 1);
  else if (id === 'next-frame') gotoFrame(project.activeFrame + 1);
  else if (id === 'play') togglePlay();
  else if (id === 'onion') toggleOnion();
  else if (id === 'help') openHelp();
  else if (id === 'sound') toggleSound();
  else if (id === 'voice') toggleVoice();
  else if (id === 'guide') toggleGuide();
  else if (id === 'mode-draw') setMode('draw');
  else if (id === 'mode-animate') setMode('animate');
  else if (TOOL_LABELS[id]) setTool(id);
}

function onKeyDown(e) {
  if (!ready) return;
  if (e.key === 'Escape') {
    if (textSession) {
      e.preventDefault();
      cancelText();
    }
    return;
  }
  if (isTyping(e.target)) return;
  if (document.querySelector('dialog[open]')) return;
  if (document.querySelector('.cf-backdrop:not([hidden])')) return;
  const id = shortcutId(e);
  if (!id) return;
  if (id === 'play' && state.mode !== 'animate') return;
  e.preventDefault();
  if (e.repeat && TOOL_LABELS[id]) return;
  runShortcut(id);
}

function runAction(action, btn) {
  if (!ready) return;
  if (action === 'setMode') setMode(btn.dataset.mode);
  else if (action === 'setTool') {
    closeMore();
    setTool(btn.dataset.tool);
  }
  else if (action === 'new') requestNew();
  else if (action === 'gallery') openGallery();
  else if (action === 'myPictures') openPictures();
  else if (action === 'pickPicture') pickPicture(Number(btn.dataset.index));
  else if (action === 'picturesBack') showPictureList();
  else if (action === 'closePictures') $('pictures-dialog').close();
  else if (action === 'pictureSticker') usePicture('sticker');
  else if (action === 'pictureLast') usePicture('last');
  else if (action === 'picturePage') usePicture('page');
  else if (action === 'pictureEvery') usePicture('every');
  else if (action === 'save') save();
  else if (action === 'exportPNG') exportPNG();
  else if (action === 'openVideo') openVideo();
  else if (action === 'help') openHelp();
  else if (action === 'toggleSound') toggleSound();
  else if (action === 'toggleVoice') toggleVoice();
  else if (action === 'toggleHelper' || action === 'toggleGuide') toggleGuide();
  else if (action === 'showMe') guide.open();
  else if (action === 'guideDemo') guide.openDemo(btn.dataset.demo);
  else if (action === 'guideMenu') guide.menu();
  else if (action === 'guideAgain') guide.again();
  else if (action === 'guideTry') guide.tryIt();
  else if (action === 'closeGuide') guide.close();
  else if (action === 'coachStop') guide.stopCoach();
  else if (action === 'shapes') setTool(touch.shape());
  else if (action === 'moreTools') openMore();
  else if (action === 'closeMore') closeMore();
  else if (action === 'showSheets') {
    closeMore();
    showSheets(true);
  } else if (action === 'hideSheets') showSheets(false);
  else if (action === 'allColours') {
    touch.toggleAllColours();
    syncControls();
  } else if (action === 'sizeDot') setSize(Number(btn.dataset.size));
  else if (action === 'solidPaint') setOpacity(100);
  else if (action === 'togglePaintWith') togglePaintWith();
  else if (action === 'closeHelp') $('help-dialog').close();
  else if (action === 'undo') undo();
  else if (action === 'redo') redo();
  else if (action === 'clearLayer') {
    closeMore();
    clearLayer();
  }
  else if (action === 'swapColors') swapColors();
  else if (action === 'setColor') setColor(btn.dataset.swatch, touch.isOn() ? state.paintWith : 'primary');
  else if (action === 'addLayer') addLayer();
  else if (action === 'deleteLayer') deleteLayer();
  else if (action === 'moveLayerUp') moveActiveLayer(1);
  else if (action === 'moveLayerDown') moveActiveLayer(-1);
  else if (action === 'selectLayer') selectLayer(Number(btn.dataset.index));
  else if (action === 'toggleLayer') toggleLayer(Number(btn.dataset.index));
  else if (action === 'addFrame') addFrame();
  else if (action === 'copyFrame') copyFrame();
  else if (action === 'deleteFrame') deleteFrame();
  else if (action === 'moveFrames') setMovingPages(!movingPages);
  else if (action === 'moveFrameLeft') moveFrameTo(project.activeFrame, project.activeFrame - 1);
  else if (action === 'moveFrameRight') moveFrameTo(project.activeFrame, project.activeFrame + 1);
  else if (action === 'gotoFrame') gotoFrame(Number(btn.dataset.index));
  else if (action === 'prevFrame') gotoFrame(project.activeFrame - 1);
  else if (action === 'nextFrame') gotoFrame(project.activeFrame + 1);
  else if (action === 'togglePlay') togglePlay();
  else if (action === 'toggleOnion') toggleOnion();
  else if (action === 'toggleLoop') toggleLoop();
  else if (action === 'stickerGroup') {
    state.stickerGroup = btn.dataset.group;
    renderStickers();
    syncControls();
  } else if (action === 'selectSticker') {
    state.stickerId = btn.dataset.sticker;
    renderStickers();
    syncControls();
    if (hoverPoint && !gesture.kind) paintOverlay(hoverPoint);
    tell('sticker-chosen');
  } else if (action === 'exportVideo') {
    exportVideo({ kind: btn.dataset.kind }).catch(() => {});
  } else if (action === 'cancelVideo') cancelVideo();
  else if (action === 'closeVideo') closeVideo();
  else if (action === 'downloadVideo') downloadVideo();
  else if (action === 'closeGallery') $('gallery-dialog').close();
  else if (action === 'open') {
    if (state.dirty) openConfirm('This picture has unsaved changes. Open the saved one anyway?', 'Open', () => open(btn.dataset.id));
    else open(btn.dataset.id);
  } else if (action === 'downloadSaved') downloadSaved(btn.dataset.id);
  else if (action === 'deleteSaved') askDelete(btn.dataset.id);
  else if (action === 'confirmYes') {
    const actionFn = pendingConfirm;
    pendingConfirm = null;
    $('confirm-dialog').close();
    if (actionFn) actionFn();
  } else if (action === 'confirmNo') {
    pendingConfirm = null;
    $('confirm-dialog').close();
  } else if (action === 'confirmSave') confirmSave();
  else if (action === 'cancelSave') cancelSave();
}

function setSound(on) {
  const next = !!on;
  const was = isSoundOn();
  setSoundOn(next);
  if (next) unlockSound();
  else if (was) voice.stop();
  syncSoundButton();
  renderStatus();
}

function toggleSound() {
  setSound(!isSoundOn());
}

function setVoiceOn(on) {
  voice.setOn(!!on);
  syncVoiceButton();
  return voice.isOn();
}

function syncGuideButtons() {
  const label = helper.isOn() ? 'Guide on' : 'Guide off';
  document.querySelectorAll('[data-action="toggleGuide"]').forEach((btn) => {
    btn.querySelector('span').textContent = label;
    btn.setAttribute('aria-label', label);
    setPressed(btn, helper.isOn());
  });
  document.querySelector('.app').classList.toggle('guide-off', !helper.isOn());
  $('show-me').hidden = !helper.isOn();
}

/** The Guide switch: Show me, the helper and its tips, the coach, and the spoken lines. */
function setGuideOn(on) {
  helper.setOn(!!on);
  if (!helper.isOn()) voice.stop();
  guide.setOn(helper.isOn());
  syncGuideButtons();
  return helper.isOn();
}

function toggleGuide() {
  setGuideOn(!helper.isOn());
}

function toggleVoice() {
  voice.toggle();
  syncVoiceButton();
}

function clearSwatchHold() {
  if (swatchHold.timer) clearTimeout(swatchHold.timer);
  swatchHold.timer = 0;
  swatchHold.pointerId = null;
}

function armSwatchHold(e) {
  if (!e.target || !e.target.closest) return;
  const swatch = e.target.closest('[data-swatch]');
  if (!swatch) return;
  if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
  if (e.button !== 0) return;
  /* The touch layout shows one colour at a time, so a slow press there is just a press. */
  if (touch.isOn()) return;
  clearSwatchHold();
  swatchHold.pointerId = e.pointerId;
  swatchHold.x = e.clientX;
  swatchHold.y = e.clientY;
  swatchHold.pointerType = e.pointerType;
  swatchHold.hex = swatch.dataset.swatch;
  swatchHold.moved = 0;
  swatchHold.timer = setTimeout(() => {
    swatchHold.timer = 0;
    if (!longPressReached(swatchHold.pointerType, 500, swatchHold.moved)) return;
    swallowSwatchClick = true;
    setColor(swatchHold.hex, 'secondary');
    setTimeout(() => { swallowSwatchClick = false; }, 1000);
  }, 500);
}

function bindEvents() {
  document.addEventListener('pointerdown', () => {
    unlockSound();
    nudgeVoice();
  }, true);
  document.addEventListener('pointerdown', onPossiblePinch, true);
  document.addEventListener('pointerdown', armSwatchHold, true);
  document.addEventListener('pointerdown', (e) => {
    if (pinchBlockedId != null && e.pointerId === pinchBlockedId) pinchBlockedId = null;
  });
  document.addEventListener('pointermove', (e) => {
    if (!swatchHold.timer || e.pointerId !== swatchHold.pointerId) return;
    const dist = Math.hypot(e.clientX - swatchHold.x, e.clientY - swatchHold.y);
    if (dist > swatchHold.moved) swatchHold.moved = dist;
    if (dist > 10) clearSwatchHold();
  });
  document.addEventListener('pointerup', (e) => {
    if (e.pointerId !== swatchHold.pointerId) return;
    clearSwatchHold();
  });
  document.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== swatchHold.pointerId) return;
    clearSwatchHold();
  });
  document.addEventListener('keydown', () => {
    unlockSound();
    nudgeVoice();
  }, true);
  document.body.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    if (btn.dataset.action === 'setColor' && swallowSwatchClick) {
      swallowSwatchClick = false;
      return;
    }
    runAction(btn.dataset.action, btn);
  });
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('#stage')) e.preventDefault();
    const swatch = e.target.closest('[data-swatch]');
    if (swatch) {
      e.preventDefault();
      setColor(swatch.dataset.swatch, 'secondary');
    }
  });
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', endGesture);
  stage.addEventListener('pointercancel', endGesture);
  stage.addEventListener('pointerleave', () => {
    if (!gesture.kind) {
      hoverPoint = null;
      overlayCtx.clearRect(0, 0, W, H);
    }
  });
  stage.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    const mode = e.deltaMode;
    const scale = mode === 1 ? 16 : mode === 2 ? 400 : 1;
    wheelCarry += (Number(e.deltaY) || 0) * scale;
    while (wheelCarry >= 50) {
      wheelCarry -= 50;
      setSize(state.size - 2);
    }
    while (wheelCarry <= -50) {
      wheelCarry += 50;
      setSize(state.size + 2);
    }
  }, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  textInput.addEventListener('pointerdown', (e) => e.stopPropagation());
  textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitText();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelText();
    }
  });
  textInput.addEventListener('blur', () => {
    if (!textSession) return;
    if (performance.now() - textOpenedAt < 250) {
      scheduleTextFocus();
      return;
    }
    commitText();
  });
  $('size').addEventListener('input', () => setSize(Number($('size').value)));
  $('opacity').addEventListener('input', () => setOpacity(Number($('opacity').value)));
  $('more-colours').addEventListener('input', () => applyColor($('more-colours').value, state.paintWith === 'secondary' ? 'secondary' : 'primary'));
  $('more-colours').addEventListener('change', () => setColor($('more-colours').value, state.paintWith === 'secondary' ? 'secondary' : 'primary'));
  $('filled').addEventListener('change', () => { state.filled = $('filled').checked; });
  $('font').addEventListener('change', () => { state.font = $('font').value; });
  $('fps').addEventListener('change', () => setFps(Number($('fps').value)));
  $('video-repeat').addEventListener('change', updateVideoCopy);
  $('video-seconds').addEventListener('change', updateVideoCopy);
  const colours = document.querySelector('.panel.colours');
  if (colours) {
    colours.addEventListener('click', (e) => {
      const swatch = e.target && e.target.closest ? e.target.closest('button.cf-swatch') : null;
      if (!swatch || !colours.contains(swatch)) return;
      speak('colour-mix', { once: true });
    });
  }
  $('save-title').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmSave();
    }
  });
  $('save-dialog').addEventListener('close', () => {
    if (!saveCloseIsCancel) {
      saveCloseIsCancel = true;
      return;
    }
    if (saveResolver) {
      saveResolver(null);
      saveResolver = null;
    }
  });
  ['more-dialog', 'guide-dialog'].forEach((id) => {
    $(id).addEventListener('click', (e) => {
      if (e.target !== $(id)) return;
      const box = $(id).getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) $(id).close();
    });
  });
  $('confirm-dialog').addEventListener('close', () => { pendingConfirm = null; });
  $('video-dialog').addEventListener('close', () => {
    if (activeRecord) cancelVideo();
  });
  window.addEventListener('resize', placeTextInput);
  bindPageDrag();
  $('gallery-dialog').addEventListener('close', stopCards);
  $('pictures-dialog').addEventListener('close', releasePictures);
  $('picture-file').addEventListener('change', (e) => {
    pickPhoto(e.target.files && e.target.files[0]);
    e.target.value = '';
  });
  window.addEventListener('pagehide', () => { autosave(); });
  document.addEventListener('visibilitychange', () => {
    clearBlankTimer();
    undoTimes = [];
    if (document.visibilityState === 'hidden') {
      voice.stop();
      autosave();
    } else {
      armBlankTimer();
    }
  });
}

const api = {
  getState,
  setMode,
  setTool,
  setColor,
  setPaintWith,
  setSize,
  setOpacity,
  stroke,
  line,
  rect,
  ellipse,
  fill,
  text,
  sticker,
  listStickers,
  undo,
  redo,
  clearLayer,
  addLayer,
  selectLayer,
  addFrame,
  copyFrame,
  deleteFrame,
  moveFrame: moveFrameTo,
  gotoFrame,
  play,
  stop,
  setFps,
  exportPNG,
  exportVideo,
  save,
  listGallery,
  open,
  setSound,
  setVoiceOn,
  setGuideOn,
  get lastVoiceLine() { return lastVoiceLine; },
};

async function init() {
  touch.update();
  buildSwatches();
  buildHelp();
  bindEvents();
  resetArtwork();
  try {
    // Never let a blocked or slow IndexedDB keep the studio from starting (reviewer, 2026-12-12).
    // A long animation on an old iPad can take longer than the wait: it is put back when it
    // arrives (2026-12-30; before, it was dropped and the next autosave wrote over it).
    const loading = library.loadDraft();
    const late = {};
    const draft = await Promise.race([loading, new Promise((resolve) => setTimeout(() => resolve(late), 4000))]);
    if (draft === late) {
      draftPending = true;
      loading.then(takeLateDraft, () => {}).then(() => { draftPending = false; });
    } else if (hasPages(draft)) {
      await applyPayload(draft.payload);
    }
  } catch (err) { /* a blank picture is still usable */ }
  canvasPristine = state.savedLabel === 'not yet' && !state.dirty && !pictureHasInk();
  renderAll();
  window.artStudio = api;
  ready = true;
  setGuideOn(helper.isOn());
  guide.glowOnce();
  armBlankTimer();
  setInterval(autosave, 30000);
  preloadStickers();
  /* Ask the browser not to clear her saved pictures when the device runs short of room. */
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  /* Color Garden's Animate it button comes here with the picture's name. */
  const wanted = new URLSearchParams(location.search).get('my-art');
  if (wanted) {
    window.history.replaceState(null, '', location.pathname);
    /* She comes to add to her story, so it opens at its last page, not where she stopped. */
    if (project.frames.length > 1) {
      if (state.mode !== 'animate') setMode('animate');
      gotoFrame(project.frames.length - 1);
      renderFrames();
    }
    openPictures(wanted);
  }
}

init();
