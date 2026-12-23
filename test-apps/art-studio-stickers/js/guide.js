/* The guide: Show me, its demonstrations, and "I try" (owner, 2026-12-23).
 *
 * It only looks and points. Nothing in this file can change the drawing: the demos paint
 * into the guide's own canvases, and "I try" puts a soft ring round the real button and
 * waits for the child. It hears what she did through `tell`, and never does it for her.
 * It opens only when Show me is tapped. */

import { DEMOS, DEMO_STICKERS, H, PAGE, W, createKit, drawDemo } from './guide-scenes.js?v=e4af45f63-20261223230907';
import { STICKERS } from './stickers.js?v=e4af45f63-20261223230907';

const GLOW_KEY = 'art-studio-guide-glow';
const SCALE = 1.5;
const IGNORE_MS = 60000;
const CHEER_MS = 2600;

const ICONS = {
  brush: '[data-tool="brush"] svg',
  fill: '[data-tool="fill"] svg',
  eraser: '[data-tool="eraser"] svg',
  text: '[data-tool="text"] svg',
  sticker: '[data-tool="sticker"] svg',
  picker: '[data-tool="picker"] svg',
  line: '[data-tool="line"] svg',
  ellipse: '[data-tool="ellipse"] svg',
  shapes: '#shapes svg',
  more: '#more-face svg',
  sheets: '#open-sheets svg',
  add: '#add-frame svg',
  copy: '#copy-frame svg',
  play: '#play .icon-play',
  onion: '#onion svg',
  video: '.btn-video svg',
  film: '[data-kind="animation"] svg',
};

/** Where in each demo the menu card's picture is taken. */
const POSTER = { rub: 2.7, move: 4.98, words: 6.4, before: 4.3, sheets: 2.7, video: 6.9 };

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function iconUrl(svg) {
  const copy = svg.cloneNode(true);
  copy.removeAttribute('hidden');
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '192');
  copy.setAttribute('height', '192');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
}

/**
 * env: { summary(), openSheets(), showPages(), closeMore(), cheer(), onOpen(), onClose() }
 */
export function createGuide(env) {
  const $ = (id) => document.getElementById(id);
  const dialog = $('guide-dialog');
  const bar = $('coach-bar');
  const showMe = $('show-me');
  const art = {};
  let loading = null;
  let on = true;
  let demo = null;
  let raf = 0;
  let coach = null;
  let glowing = null;
  let coachTimer = 0;
  let cheerTimer = 0;
  let glowTimer = 0;

  const calm = () => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (err) { return false; }
  };

  function load() {
    if (loading) return loading;
    const jobs = Object.keys(ICONS).map((name) => {
      const svg = document.querySelector(ICONS[name]);
      return svg ? loadImage(iconUrl(svg)).then((img) => { art[name] = img; }) : null;
    });
    DEMO_STICKERS.forEach((id) => {
      const item = STICKERS.find((s) => s.id === id);
      if (item) jobs.push(loadImage(new URL('../assets/stickers/' + item.file, import.meta.url).href).then((img) => { art[id] = img; }));
    });
    loading = Promise.all(jobs);
    return loading;
  }

  function makeScreen(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute('aria-hidden', 'true');
    const scratch = document.createElement('canvas');
    scratch.width = W;
    scratch.height = H;
    const ctx = canvas.getContext('2d');
    return { canvas, ctx, kit: createKit(ctx, art, scratch) };
  }

  function show(screen, item, t, plain) {
    const { ctx, kit, canvas } = screen;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    drawDemo(kit, item, t, plain);
  }

  /* ---- the menu ---- */

  function buildMenu() {
    const root = $('guide-menu');
    if (root.childElementCount) return;
    DEMOS.forEach((item) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'guide-card';
      card.dataset.action = 'guideDemo';
      card.dataset.demo = item.id;
      card.setAttribute('aria-label', item.title);
      const screen = makeScreen(420, 236);
      const word = document.createElement('span');
      word.textContent = item.title;
      const icon = document.querySelector(ICONS[item.icon]);
      const badge = document.createElement('span');
      badge.className = 'guide-badge';
      if (icon) {
        const copy = icon.cloneNode(true);
        copy.removeAttribute('hidden');
        copy.removeAttribute('class');
        badge.append(copy);
      }
      card.append(screen.canvas, badge, word);
      root.append(card);
      const { ctx, kit, canvas } = screen;
      const whole = item.id === 'sheets';
      const box = whole ? { x: 40, y: 0, w: W, h: H } : PAGE;
      ctx.setTransform(canvas.width / box.w, 0, 0, canvas.height / box.h, 0, 0);
      ctx.translate(-box.x, -box.y);
      drawDemo(kit, item, POSTER[item.id] || item.seconds, true);
    });
  }

  function menu() {
    stopPlaying();
    demo = null;
    $('guide-title').textContent = 'What do you want to do?';
    $('guide-back').hidden = true;
    $('guide-demo').hidden = true;
    $('guide-menu').hidden = false;
  }

  function open() {
    if (!on) return;
    endGlow();
    stopCoach();
    if (env.onOpen) env.onOpen();
    menu();
    if (!dialog.open) dialog.showModal();
    load().then(() => { if (on && dialog.open) buildMenu(); });
  }

  /* ---- one demonstration ---- */

  function stopPlaying() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    dialog.dataset.playing = 'no';
  }

  function play() {
    stopPlaying();
    const item = demo;
    if (!item) return;
    const root = $('guide-screen');
    root.replaceChildren();
    const still = calm();
    root.classList.toggle('is-steps', still);
    $('guide-again').hidden = still;
    if (still) {
      item.steps.forEach((t, i) => {
        const step = document.createElement('div');
        step.className = 'guide-step';
        const number = document.createElement('span');
        number.textContent = String(i + 1);
        const screen = makeScreen(W, H);
        step.append(screen.canvas, number);
        root.append(step);
        show(screen, item, t);
      });
      return;
    }
    const screen = makeScreen(W * SCALE, H * SCALE);
    root.append(screen.canvas);
    let t = 0;
    let before = 0;
    dialog.dataset.playing = 'yes';
    const step = (now) => {
      if (before) t += Math.min(0.1, (now - before) / 1000);
      before = now;
      show(screen, item, Math.min(t, item.seconds));
      if (t >= item.seconds) {
        stopPlaying();
        return;
      }
      raf = requestAnimationFrame(step);
    };
    show(screen, item, 0);
    raf = requestAnimationFrame(step);
  }

  function openDemo(id) {
    const item = DEMOS.find((d) => d.id === id);
    if (!item || !on) return;
    demo = item;
    $('guide-title').textContent = item.title;
    $('guide-say').textContent = item.say;
    $('guide-back').hidden = false;
    $('guide-menu').hidden = true;
    $('guide-demo').hidden = false;
    load().then(() => { if (demo === item && dialog.open) play(); });
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  /* ---- I try ---- */

  function visible(node) {
    return !!node && node.getClientRects().length > 0;
  }

  function dim() {
    if (glowing) glowing.classList.remove('coach-glow');
    glowing = null;
  }

  /* Layers, pages and stickers are rebuilt as she works, so the ring is put back often. */
  function refresh() {
    if (!coach) return;
    const step = coach.steps[coach.index];
    let node = document.querySelector(step.at);
    if (!visible(node) && step.back) node = document.querySelector(step.back);
    if (node !== glowing) {
      dim();
      if (visible(node)) {
        glowing = node;
        node.classList.add('coach-glow');
        node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    if (Date.now() - coach.touched > IGNORE_MS) stopCoach();
  }

  function goTo(index) {
    const steps = coach.steps;
    let i = index;
    while (i < steps.length && steps[i].skip && steps[i].skip(env.summary())) i += 1;
    if (i >= steps.length) {
      finish();
      return;
    }
    coach.index = i;
    coach.touched = Date.now();
    showBar();
    bar.classList.remove('is-cheer');
    $('coach-say').textContent = steps[i].say;
    refresh();
  }

  function finish() {
    stopCoach();
    const cheer = () => {
      cheerTimer = 0;
      if (!on) return;
      if (document.querySelector('dialog[open]')) {
        cheerTimer = setTimeout(cheer, 400);
        return;
      }
      showBar();
      bar.classList.add('is-cheer');
      $('coach-say').textContent = 'You did it!';
      if (env.cheer) env.cheer();
      cheerTimer = setTimeout(() => {
        cheerTimer = 0;
        hideBar();
      }, CHEER_MS);
    };
    cheer();
  }

  /* The coach's line takes the place of the helper's tip. */
  function showBar() {
    bar.hidden = false;
    document.querySelector('.app').classList.add('is-coaching');
  }

  function hideBar() {
    bar.hidden = true;
    document.querySelector('.app').classList.remove('is-coaching');
    bar.classList.remove('is-cheer');
  }

  function stopCoach() {
    if (coachTimer) clearInterval(coachTimer);
    if (cheerTimer) clearTimeout(cheerTimer);
    coachTimer = 0;
    cheerTimer = 0;
    coach = null;
    dim();
    hideBar();
  }

  function tryIt() {
    const item = demo;
    if (!item) return;
    close();
    stopCoach();
    if (item.sheets) env.openSheets();
    if (['move', 'copy', 'before'].includes(item.id)) env.showPages();
    coach = { item, steps: item.coach, index: 0, touched: Date.now() };
    coachTimer = setInterval(refresh, 250);
    goTo(0);
  }

  /** app.js says what the child just did. */
  function tell(event) {
    if (!coach) return;
    const { item, steps, index } = coach;
    if (event.type === 'fresh') {
      stopCoach();
      return;
    }
    const info = { ...event, ...env.summary() };
    const last = item.strict ? index : steps.length - 1;
    for (let i = index; i <= last; i += 1) {
      if (steps[i].done(info)) {
        goTo(i + 1);
        return;
      }
    }
    /* She chose another tool: she is busy with her own idea, so the guide steps back. */
    if (event.type === 'tool' && item.tools && !item.tools.includes(event.tool)) stopCoach();
    else coach.touched = Date.now();
  }

  /* ---- the one-time glow on Show me ---- */

  function endGlow() {
    if (glowTimer) clearTimeout(glowTimer);
    glowTimer = 0;
    showMe.classList.remove('first-glow');
  }

  function glowOnce() {
    if (!on || !visible(showMe)) return;
    try {
      if (localStorage.getItem(GLOW_KEY) === 'yes') return;
      localStorage.setItem(GLOW_KEY, 'yes');
    } catch (err) { return; }
    showMe.classList.add('first-glow');
    glowTimer = setTimeout(endGlow, 12000);
  }

  function setOn(value) {
    on = !!value;
    if (on) return;
    endGlow();
    stopCoach();
    close();
  }

  dialog.addEventListener('close', () => {
    stopPlaying();
    demo = null;
    $('guide-screen').replaceChildren();
    if (env.onClose) env.onClose();
  });

  return {
    open, menu, openDemo, again: play, tryIt, close, tell, stopCoach, setOn, glowOnce,
    coaching: () => (coach ? coach.item.id + ':' + coach.index : ''),
  };
}
