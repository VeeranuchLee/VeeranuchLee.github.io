"use strict";

// The Art Show (owner brief, 2026-12-28) -- the Blank Page twin of the Nail
// Salon's competition.js. One tile in the Blank Page tool strip opens it; a
// child who never taps it sees nothing else change. While a show picture is
// being made, blank-page.js swaps the saved page over to the show's own
// storage key (window.cgBlankShowKit), so the free page is never touched and
// comes back exactly on the way out.
//
// Luma and Pip are the Salon's own judges; their portraits are copied from
// nail-salon-app/assets/competition/ into assets/blank-competition/. No
// recorded voice lines exist for this app's show, so they speak in bubbles
// only: nothing here calls speak() or speech synthesis.
//
// No emoji anywhere; every control is at least 64px and every text at least
// 18px (styles.css, "The Art Show" section); nothing sets touch-action -- the
// show is all taps, so the app's tap-zoom rules are untouched.
(() => {
  const rules = window.BlankCompetitionRules;
  const stage = document.querySelector("#blankShowScreen");
  const blankScreen = document.querySelector("#blankScreen");
  const goalCard = document.querySelector("#blankShowGoal");
  const entryButton = document.querySelector("#blankShowEntry");
  const kit = () => window.cgBlankShowKit;
  if (!rules || !stage || !blankScreen || !goalCard || !entryButton || !kit()) return;

  const themes = rules.themes;
  const pop = window.tinyPop || (() => {});
  const reducedMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  // Rewards live in SafeStorage.local, scoped to a test slot the way the art
  // album scopes its own storage.
  const testSlot = (location.pathname.match(/\/test-apps\/([^\/]+)/) || [])[1];
  const rewardKey = "little-color-garden:blank-show-v1" + (testSlot ? "@" + testSlot : "");
  const store = window.SafeStorage ? SafeStorage.local : { getItem: () => null, setItem: () => {} };
  const rewards = rules.rewardsFor(store, rewardKey);

  // ---- Little DOM helpers (the Salon's make/button/image, this app's style)
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (label, onClick, className = "blank-show-button") => {
    const node = make("button", className, label);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  };
  const image = (src, className, alt = "") => {
    const node = make("img", className);
    node.alt = alt;
    node.src = src;
    return node;
  };
  const art = (name) => `./assets/blank-competition/${name}`;
  const stickerArt = (card) => `./assets/blank-stamps/${card.replace("/", "-")}.webp`;
  const actions = (...buttons) => {
    const row = make("div", "blank-show-actions");
    for (const item of buttons) row.append(item);
    return row;
  };
  const backIcon = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const backButton = (label, onClick) => {
    const node = button("", onClick, "round-button blank-show-back");
    node.setAttribute("aria-label", label);
    node.innerHTML = backIcon;
    return node;
  };
  const ICONS = {
    trophy: '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9H4v6c0 6 5 10 12 10m20-16h8v6c0 6-5 10-12 10" stroke-width="3"/><path d="M10 5h28l-2 12c-1 7-5 12-10 13v8h8l3 6H11l3-6h8v-8c-5-1-9-6-10-13Z" stroke-width="2"/></svg>'
  };

  // A goal that needs a tool wears that tool's own icon from the strip.
  const toolIcon = (tool) => document.querySelector(`[data-blank-tool="${tool}"] svg`).cloneNode(true);

  // ---- Screens ---------------------------------------------------------------
  // free | hello | picker | shelf | design | reveal | result | prize
  let screen = "free";
  let theme = null;
  let lastMet = [false, false, false];
  let revealTimer = null;
  let revealing = false;
  let shelfBack = () => hello();

  function changeScreen(next) {
    window.clearTimeout(revealTimer);
    screen = next;
    const inBlank = next === "free" || next === "design";
    blankScreen.hidden = !inBlank;
    stage.hidden = inBlank;
    stage.replaceChildren();
    goalCard.hidden = next !== "design";
    entryButton.setAttribute("aria-label", next === "design" ? "Back to the Art Show pictures" : "Art show");
  }

  // Back or Escape closed the Blank Page from inside the show: blank-page.js
  // has already saved the show page and brought the free page back
  // (closeBlankPage), so only this UI needs a reset.
  // (My Art hides it too, and comes back: then the show is still active.)
  new MutationObserver(() => {
    if (blankScreen.hidden && screen === "design" && !kit().active()) {
      window.clearTimeout(revealTimer);
      screen = "free";
      stage.hidden = true;
      goalCard.hidden = true;
      theme = null;
      revealing = false;
      lastMet = [false, false, false];
      entryButton.setAttribute("aria-label", "Art show");
    }
  }).observe(blankScreen, { attributes: true, attributeFilter: ["hidden"] });

  function luma(text) {
    const line = make("div", "blank-show-luma");
    const portrait = make("div", "blank-show-portrait");
    portrait.setAttribute("aria-hidden", "true");
    portrait.append(image(art("judge-luma.webp")));
    const bubble = make("p", "blank-show-bubble", text);
    bubble.setAttribute("role", "status");
    line.append(portrait, bubble);
    return line;
  }

  function stagePage(title, back, backLabel) {
    const header = make("header", "blank-show-header");
    const heading = make("h1", "", title);
    heading.tabIndex = -1;
    header.append(backButton(backLabel, back), heading);
    const body = make("div", "blank-show-body");
    stage.append(header, body);
    heading.focus({ preventScroll: true });
    return { body, heading };
  }

  function clap() {
    const line = make("p", "blank-show-clap", rules.LINES.clap);
    line.prepend(image(art("rival-pip.webp"), "blank-show-pip-face"));
    return line;
  }

  function leaveShow() {
    // On screen first, so the free page can be measured, then handed back.
    changeScreen("free");
    kit().leave();
    entryButton.focus({ preventScroll: true });
  }

  function hello() {
    changeScreen("hello");
    const { body } = stagePage("The Art Show", leaveShow, "My page");
    const friends = make("div", "blank-show-friends");
    for (const [name, picture] of [["Luma", "judge-luma.webp"], ["Pip", "rival-pip.webp"]]) {
      const friend = make("div", "blank-show-friend");
      friend.append(image(art(picture)), make("strong", "", name));
      friends.append(friend);
    }
    body.append(
      friends,
      make("p", "blank-show-bubble blank-show-hello-line", rules.LINES.hello),
      actions(
        button("Pick a picture", picker, "blank-show-button primary"),
        button("See the prize shelf", () => showShelf(hello))
      )
    );
  }

  function trophy(item, earned) {
    const cup = make("span", "blank-show-cup" + (earned ? " earned" : ""));
    cup.setAttribute("aria-hidden", "true");
    cup.style.setProperty("--trophy-colour", item.prize);
    cup.innerHTML = ICONS.trophy;
    const emblem = make("span", "blank-show-emblem");
    emblem.append(image(stickerArt(item.emblem)));
    cup.append(emblem);
    return cup;
  }

  function picker() {
    changeScreen("picker");
    const { body } = stagePage("Pick a picture", hello, "The show");
    const row = make("div", "blank-show-themes");
    for (const item of themes) {
      const won = rewards.has(item.id, "trophy");
      const card = button("", () => design(item), "blank-show-theme");
      card.setAttribute("aria-label", item.name + (won ? ", trophy earned" : ", trophy to collect"));
      card.append(image(art(item.cover), "blank-show-cover"), make("strong", "", item.name), trophy(item, won));
      row.append(card);
    }
    body.append(luma(rules.LINES.pick), row, actions(button("See the prize shelf", () => showShelf(picker))));
  }

  function showShelf(back) {
    shelfBack = back;
    changeScreen("shelf");
    const { body } = stagePage("The prize shelf", back, "Back");
    const judge = luma(rules.LINES.shelf);
    const slots = make("div", "blank-show-shelf");
    for (const item of themes) {
      const won = rewards.has(item.id, "trophy");
      const hasPearl = rewards.has(item.id, "pearl");
      const slot = button("", () => { judge.querySelector(".blank-show-bubble").textContent = item.name; pop(520, .05); }, "blank-show-shelf-slot");
      slot.disabled = !won && !hasPearl;
      slot.setAttribute("aria-label", item.name + (won ? ", trophy earned" : hasPearl ? ", pearl earned" : ", waiting for your picture"));
      slot.append(trophy(item, won), make("strong", "", item.name));
      if (hasPearl) slot.append(make("span", "blank-show-pearl"));
      slots.append(slot);
    }
    body.append(judge, slots);
  }

  // ---- The goal card, ticking live while she draws --------------------------

  // The page exactly as the judge reads it (see blank-competition-core.js):
  // stickers, paper and the ink record from blank-page.js, plus the page's
  // colour coverage sampled here.
  function pageState() {
    const state = kit().state();
    return { stickers: state.stickers, paper: state.paper, stats: state.stats, coverage: pageCoverage() };
  }

  // How much of the page carries colour: the bitmap's own non-white pixels
  // (stride-sampled, honest whichever paper is chosen, because the bitmap is
  // always ink on white), plus each placed sticker's live box -- generous to
  // the child, capped at the whole page.
  function pageCoverage() {
    const canvas = document.querySelector("#blankCanvas");
    if (!canvas || !canvas.width || !canvas.height) return 0;
    const painted = canvasCoverage(canvas);
    const layer = document.querySelector("#blankStickers");
    let stickerShare = 0;
    if (layer) {
      const page = layer.getBoundingClientRect();
      if (page.width > 0 && page.height > 0) {
        for (const element of layer.querySelectorAll(".blank-sticker")) {
          const box = element.getBoundingClientRect();
          stickerShare += Math.max(0, Math.min(box.width, page.width)) * Math.max(0, Math.min(box.height, page.height)) / (page.width * page.height);
        }
      }
    }
    return Math.min(1, painted + stickerShare);
  }

  function paintGoal(tile, label, met, animate) {
    tile.classList.toggle("is-met", met);
    tile.classList.toggle("goal-pop", Boolean(animate && met));
    tile.setAttribute("aria-label", label + (met ? ", complete" : ", open"));
  }

  function goalList(item, met) {
    const row = make("ul", "blank-show-goals");
    item.goals.forEach((goal, index) => {
      const tile = make("li", "blank-show-tile");
      tile.dataset.goal = String(index);
      const pictures = make("span", "blank-show-goal-pictures");
      pictures.setAttribute("aria-hidden", "true");
      if (goal.kind === "colours") {
        for (const dot of ["#f04455", "#ffd93d", "#3c83ef"].slice(0, goal.count)) {
          const chip = make("i", "");
          chip.style.background = dot;
          pictures.append(chip);
        }
      } else if (goal.kind === "sticker") {
        for (const card of goal.cards.slice(0, 3)) pictures.append(image(stickerArt(card)));
      } else if (goal.kind === "paper") {
        for (const paper of (kit().papers || []).filter((entry) => entry.id !== "white").slice(0, 3)) {
          const chip = make("i", "blank-show-chip");
          chip.style.background = paper.background;
          pictures.append(chip);
        }
      } else if (goal.kind === "shape") pictures.append(toolIcon("shape"));
      else if (goal.kind === "fill") pictures.append(toolIcon("fill"));
      else if (goal.kind === "magic") pictures.append(toolIcon("magic"));
      tile.append(pictures, make("span", "blank-show-goal-label", goal.label));
      const mark = make("span", "blank-show-goal-mark");
      mark.setAttribute("aria-hidden", "true");
      tile.append(mark);
      paintGoal(tile, goal.label, Boolean(met[index]), false);
      row.append(tile);
    });
    return row;
  }

  // `fresh` starts the picture over; without it a picture begun for this theme
  // comes back. (A picture that is not in My Art yet is saved there first.)
  async function design(item, fresh = false) {
    theme = item;
    lastMet = [false, false, false];
    const idea = make("div", "blank-show-goal-heading");
    idea.append(make("h2", "blank-show-goal-title", item.name), make("p", "blank-show-goal-idea", item.idea));
    const ready = button("I'm ready", reveal, "blank-show-button primary blank-show-ready");
    ready.disabled = true;
    goalCard.replaceChildren(idea, goalList(item, lastMet), ready);
    changeScreen("design");           // the goal row first: the page is sized around it
    await kit().enter(item, fresh);
    ready.disabled = false;
    tick();
    pop(560, .05);
  }

  // Every page change blank-page.js commits announces itself, and the goals
  // re-tick here, exactly the way the Salon's 'nail-design-change' did.
  document.addEventListener("blank-page-change", tick);
  function tick() {
    if (screen !== "design" || !theme) return;
    const met = rules.judge(theme, pageState()).met;
    let gained = false;
    met.forEach((value, index) => {
      if (value === lastMet[index]) return;
      const tile = goalCard.querySelector('[data-goal="' + index + '"]');
      if (tile) paintGoal(tile, theme.goals[index].label, value, true);
      if (value) gained = true;
    });
    lastMet = met;
    if (gained) pop(660, .07);
  }

  // ---- Pip's picture: the recipe, rendered with this app's own things ------

  const stampCache = new Map();
  function loadStamp(src) {
    if (!stampCache.has(src)) {
      stampCache.set(src, new Promise((resolve) => {
        const picture = new Image();
        picture.onload = () => resolve(picture);
        picture.onerror = () => resolve(null);
        picture.src = src;
      }));
    }
    return stampCache.get(src);
  }

  function seeded(seedStart) {
    let state = seedStart | 0;
    return () => {
      state = (state * 1664525 + 1013904223) | 0;
      return ((state >>> 8) % 10000) / 10000;
    };
  }

  function magicWalk(pen, brush, from, to, colour, rand) {
    const env = { color: colour, random: rand };
    const steps = 14;
    let previous = from;
    let carry = 0;
    if (brush.stroke) brush.stroke(pen, from, from, env);
    for (let step = 1; step <= steps; step += 1) {
      const point = { x: from.x + (to.x - from.x) * step / steps, y: from.y + (to.y - from.y) * step / steps };
      if (brush.stroke) brush.stroke(pen, previous, point, env);
      if (brush.stamp) {
        const walk = window.cgMagicBrushKit.stampsAlong(previous, point, brush.spacing, carry);
        carry = walk.carry;
        for (const spot of walk.points) brush.stamp(pen, spot, env);
      }
      previous = point;
    }
  }

  // The crayon-box shapes of Pip's scenes. Everything is measured in the
  // page's shorter side, so a flower is the same flower on a tall page.
  const INK = {
    fill(pen, op, w, h) { pen.fillRect(0, 0, w, h); },
    hill(pen, op, w, h, short) {
      const y = op.y * h, bump = op.bump * h;
      pen.beginPath();
      pen.moveTo(0, h); pen.lineTo(0, y);
      pen.bezierCurveTo(w * .3, y - bump * 1.33, w * .7, y - bump * 1.33, w, y);
      pen.lineTo(w, h); pen.closePath(); pen.fill();
    },
    sun(pen, op, w, h, short) {
      const r = op.r * short, x = op.x * w, y = op.y * h;
      pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.fill();
      pen.lineWidth = r * .2;
      for (let ray = 0; ray < 10; ray += 1) {
        const angle = ray * Math.PI / 5;
        pen.beginPath();
        pen.moveTo(x + Math.cos(angle) * r * 1.3, y + Math.sin(angle) * r * 1.3);
        pen.lineTo(x + Math.cos(angle) * r * 1.65, y + Math.sin(angle) * r * 1.65);
        pen.stroke();
      }
    },
    cloud(pen, op, w, h, short) {
      const r = op.r * short, x = op.x * w, y = op.y * h;
      for (const [dx, dy, size] of [[-1.3, .3, .8], [-.4, -.2, 1.1], [.7, 0, .95], [1.5, .35, .7]]) {
        pen.beginPath(); pen.arc(x + dx * r, y + dy * r, size * r, 0, Math.PI * 2); pen.fill();
      }
      pen.beginPath(); pen.rect(x - 1.3 * r, y + .3 * r, 2.8 * r, .75 * r); pen.fill();
    },
    flower(pen, op, w, h, short) {
      const x = op.x * w, base = op.base * h, tall = op.h * short, r = tall * .15, top = base - tall + r * 2;
      pen.strokeStyle = "#239a4d"; pen.lineWidth = Math.max(3, tall * .05);
      pen.beginPath(); pen.moveTo(x, base); pen.quadraticCurveTo(x + tall * .06, base - tall * .4, x, top); pen.stroke();
      pen.fillStyle = "#239a4d";
      for (const side of [-1, 1]) {
        pen.beginPath(); pen.ellipse(x + side * tall * .12, base - tall * .25, tall * .12, tall * .05, side * -.6, 0, Math.PI * 2); pen.fill();
      }
      pen.fillStyle = op.color;
      for (let petal = 0; petal < 6; petal += 1) {
        const angle = petal * Math.PI / 3;
        pen.beginPath(); pen.arc(x + Math.cos(angle) * r, top + Math.sin(angle) * r, r * .72, 0, Math.PI * 2); pen.fill();
      }
      pen.fillStyle = op.heart; pen.beginPath(); pen.arc(x, top, r * .62, 0, Math.PI * 2); pen.fill();
    },
    weed(pen, op, w, h, short) {
      const x = op.x * w, base = op.base * h, tall = op.h * short;
      pen.lineWidth = Math.max(5, short * .024);
      pen.beginPath(); pen.moveTo(x, base);
      pen.bezierCurveTo(x - tall * .16, base - tall * .33, x + tall * .16, base - tall * .66, x, base - tall); pen.stroke();
    },
    path(pen, op, w, h, short) {
      const [x0, y0, x1, y1] = [op.from[0] * w, op.from[1] * h, op.to[0] * w, op.to[1] * h];
      const a = op.w0 * short / 2, b = op.w1 * short / 2, mid = (y0 + y1) / 2;
      pen.beginPath(); pen.moveTo(x0 - a, y0); pen.quadraticCurveTo(x0 + a, mid, x1 - b, y1);
      pen.lineTo(x1 + b, y1); pen.quadraticCurveTo(x0 + a * 4, mid, x0 + a, y0); pen.closePath(); pen.fill();
    },
    balloon(pen, op, w, h, short) {
      const x = op.x * w, y = op.y * h, r = op.r * short;
      pen.strokeStyle = "#9b623c"; pen.lineWidth = Math.max(2, short * .005);
      pen.beginPath(); pen.moveTo(x, y + r * 1.2); pen.quadraticCurveTo(x + r * .4, (y + op.base * h) / 2, x, op.base * h); pen.stroke();
      pen.beginPath(); pen.ellipse(x, y, r, r * 1.2, 0, 0, Math.PI * 2); pen.fill();
      pen.beginPath(); pen.moveTo(x, y + r * 1.1); pen.lineTo(x - r * .18, y + r * 1.42); pen.lineTo(x + r * .18, y + r * 1.42); pen.closePath(); pen.fill();
      pen.fillStyle = "rgba(255,255,255,.55)"; pen.beginPath(); pen.ellipse(x - r * .38, y - r * .45, r * .16, r * .3, .5, 0, Math.PI * 2); pen.fill();
    },
    flags(pen, op, w, h, short) {
      const drop = op.drop * h, count = Math.max(7, Math.round(w / (short * .12)));
      const at = (t) => ({ x: (op.from[0] + (op.to[0] - op.from[0]) * t) * w, y: op.from[1] * h + drop * 4 * t * (1 - t) });
      const side = short * .075;
      for (let index = 0; index < count; index += 1) {
        const spot = at((index + .5) / count);
        pen.fillStyle = op.colours[index % op.colours.length];
        const before = at(index / count), after = at((index + 1) / count);
        pen.save(); pen.translate(spot.x, spot.y); pen.rotate(Math.atan2(after.y - before.y, after.x - before.x));
        pen.beginPath(); pen.moveTo(-side / 2, 0); pen.lineTo(side / 2, 0); pen.lineTo(0, side * 1.15); pen.closePath(); pen.fill();
        pen.restore();
      }
      pen.strokeStyle = "#9b623c"; pen.lineWidth = Math.max(3, short * .008); pen.beginPath();
      for (let step = 0; step <= 30; step += 1) { const spot = at(step / 30); pen.lineTo(spot.x, spot.y); }
      pen.stroke();
    },
    // A checked cloth lying on the grass: narrower and tighter at the far edge.
    blanket(pen, op, w, h, short) {
      const y0 = op.y0 * h, y1 = op.y1 * h, x = op.x * w, rows = 5, columns = 8;
      const reach = Math.min(w * .62, short * 1.05);
      const half = (t) => reach / 2 * (op.w0 + (op.w1 - op.w0) * t);
      const depth = (row) => { const t = row / rows; return t * (.72 + .28 * t); };
      for (let row = 0; row < rows; row += 1) {
        const a = depth(row), b = depth(row + 1);
        for (let column = 0; column < columns; column += 1) {
          pen.fillStyle = op.colours[(row + column) % 2];
          const u0 = column / columns * 2 - 1, u1 = (column + 1) / columns * 2 - 1;
          pen.beginPath();
          pen.moveTo(x + u0 * half(a), y0 + (y1 - y0) * a); pen.lineTo(x + u1 * half(a), y0 + (y1 - y0) * a);
          pen.lineTo(x + u1 * half(b), y0 + (y1 - y0) * b); pen.lineTo(x + u0 * half(b), y0 + (y1 - y0) * b);
          pen.closePath(); pen.fill();
        }
      }
    }
  };

  // Draw the recipe at the child's page shape. `plain` is ink and stickers on
  // white, the measure the child's page is judged by. `picture` is the page as
  // it looks: the paper, the ink multiplied over it, the stickers on top.
  async function renderPip(recipe, width, height) {
    const short = Math.min(width, height);
    const sheet = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      return canvas;
    };
    const ink = sheet(), top = sheet(), plain = sheet(), picture = sheet();
    const pen = ink.getContext("2d");
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, width, height);
    const rand = seeded(1234 + recipe.ops.length * 7);
    for (const op of recipe.ops) {
      if (op.op === "magic") {
        const brush = window.cgMagicBrushKit.brushes.find((entry) => entry.id === op.brush);
        if (brush) magicWalk(pen, brush, { x: op.from[0] * width, y: op.from[1] * height }, { x: op.to[0] * width, y: op.to[1] * height }, op.color, rand);
      } else if (op.op === "stamp") {
        const source = await loadStamp(stickerArt(op.pack + "/" + op.value));
        if (!source) continue;
        const w = .2 * op.scale * short;
        const h = w * source.naturalHeight / source.naturalWidth;
        // Whole on the page, the way layoutSticker keeps a child's.
        const x = Math.min(width - w / 2, Math.max(w / 2, op.x * width));
        const middle = op.base === undefined ? op.y * height : op.base * height - h / 2;
        const y = Math.min(height - h / 2, Math.max(h / 2, middle));
        const stamp = top.getContext("2d");
        stamp.save();
        stamp.translate(x, y);
        stamp.rotate((op.rot || 0) * Math.PI / 180);
        if (op.flip) stamp.scale(-1, 1);
        stamp.drawImage(source, -w / 2, -h / 2, w, h);
        stamp.restore();
      } else if (INK[op.op]) {
        pen.save();
        pen.fillStyle = pen.strokeStyle = op.color || "#000";
        pen.lineCap = "round"; pen.lineJoin = "round";
        INK[op.op](pen, op, width, height, short);
        pen.restore();
      }
    }
    const flat = plain.getContext("2d");
    flat.drawImage(ink, 0, 0); flat.drawImage(top, 0, 0);
    const composed = picture.getContext("2d");
    kit().paintPaper(composed, recipe.paper, width, height);
    const paper = await kit().paperImage(recipe.paper);
    if (paper) {
      const scale = Math.max(width / paper.naturalWidth, height / paper.naturalHeight);
      composed.drawImage(paper, (width - paper.naturalWidth * scale) / 2, (height - paper.naturalHeight * scale) / 2, paper.naturalWidth * scale, paper.naturalHeight * scale);
    }
    if (recipe.paper !== "white") composed.globalCompositeOperation = "multiply";
    composed.drawImage(ink, 0, 0);
    composed.globalCompositeOperation = "source-over";
    composed.drawImage(top, 0, 0);
    return { plain, picture };
  }

  function canvasCoverage(canvas) {
    try {
      const pen = canvas.getContext("2d", { willReadFrequently: true });
      const data = pen.getImageData(0, 0, canvas.width, canvas.height).data;
      const stride = 6;
      let ink = 0, seen = 0;
      for (let y = 0; y < canvas.height; y += stride) {
        for (let x = 0; x < canvas.width; x += stride) {
          const offset = (y * canvas.width + x) * 4;
          seen += 1;
          if (data[offset] !== 255 || data[offset + 1] !== 255 || data[offset + 2] !== 255) ink += 1;
        }
      }
      return seen ? ink / seen : 0;
    } catch (_) { return 0; }
  }

  // ---- The reveal and the prizes (the Salon's, picture for picture) --------

  function contender(name, pictureCanvas, result, isPip) {
    const panel = make("div", "blank-show-contender");
    const title = make("h2", "blank-show-contender-name", name);
    if (isPip) title.prepend(image(art("rival-pip.webp"), "blank-show-pip-face"));
    const shot = make("img", "blank-show-picture");
    shot.src = pictureCanvas.toDataURL("image/png");
    shot.alt = isPip ? "Pip's picture" : "Your picture";
    panel.append(title, shot, goalList(theme, result.met));
    return panel;
  }

  async function reveal() {
    if (screen !== "design" || !theme || revealing) return;
    revealing = true;
    try {
      const recipe = rules.pipRecipe(theme);
      const childCanvas = await kit().compose();
      const pip = await renderPip(recipe, childCanvas.width, childCanvas.height);
      const child = rules.judge(theme, pageState());
      const pipResult = rules.judge(theme, { ...rules.pipPage(recipe), coverage: canvasCoverage(pip.plain) });
      changeScreen("reveal");
      const { body, heading } = stagePage(theme.name, () => design(theme), "My picture");
      const hands = make("div", "blank-show-contenders");
      hands.append(contender("Your picture", childCanvas, child, false), contender("Pip's picture", pip.picture, pipResult, true));
      const footer = make("div", "blank-show-reveal-footer");
      body.append(hands, footer);
      // The Salon's curtain: it peeks on its own after a moment, or on a tap.
      const curtain = button("Tap to peek", null, "blank-show-curtain");
      hands.lastElementChild.append(curtain);
      curtain.focus({ preventScroll: true });
      pop(440, .12);
      let finished = false;
      const finishReveal = () => {
        if (screen !== "reveal" || finished) return;
        finished = true;
        window.clearTimeout(revealTimer);
        screen = "result";
        if (reducedMotion.matches) curtain.remove();
        else {
          curtain.disabled = true;
          curtain.setAttribute("aria-hidden", "true");
          curtain.classList.add("opening");
          curtain.addEventListener("animationend", () => curtain.remove(), { once: true });
        }
        heading.focus({ preventScroll: true });
        const outcome = rules.compare(child, pipResult);
        for (const tile of hands.querySelectorAll(".is-met")) tile.classList.add("goal-pop");
        if (outcome === "encourage") {
          footer.append(
            luma(rules.missingLine(theme, child)),
            clap(),
            actions(
              button("Try again", () => design(theme), "blank-show-button primary"),
              button("Still show this", () => collectPrize(child, pipResult, childCanvas))
            )
          );
        } else {
          footer.append(
            luma(outcome === "ahead" ? rules.LINES.ahead : rules.LINES.tie),
            clap(),
            actions(button("See your prize", () => collectPrize(child, pipResult, childCanvas), "blank-show-button primary"))
          );
        }
        pop(outcome === "encourage" ? 320 : 660, .12);
      };
      curtain.addEventListener("click", finishReveal);
      revealTimer = window.setTimeout(finishReveal, reducedMotion.matches ? 250 : 1650);
    } finally {
      revealing = false;
    }
  }

  function collectPrize(child, rival, childCanvas) {
    showPrize(rewards.award(theme.id, child, rival), childCanvas, true);
  }

  function showPrize(award, childCanvas, celebrate = false) {
    changeScreen("prize");
    const { body } = stagePage("Show prizes", picker, "All the pictures");
    const judge = luma(award.trophy ? rules.LINES.trophy : award.pearl ? rules.LINES.pearlNew : rules.LINES.thanks);
    const display = make("div", "blank-show-prize-display");
    if (award.trophy) {
      for (const name of ["Your trophy", "Pip's trophy"]) {
        const stand = make("div", "blank-show-prize-stand");
        stand.append(trophy(theme, true), make("strong", "", name));
        display.append(stand);
      }
    } else {
      const stand = make("div", "blank-show-prize-stand");
      stand.append(make("span", "blank-show-pearl"), make("strong", "", theme.name + " pearl"));
      display.append(stand);
    }
    const status = make("p", "blank-show-photo-status");
    status.setAttribute("role", "status");
    // The Salon's "Take photo" is this app's album save: the picture goes to
    // My Art under the theme's own name, and the album shows its toast.
    const photo = button("Save to My Art", async () => {
      photo.disabled = true;
      try {
        const result = await kit().saveToArt({ mode: "blank", title: theme.name });
        status.textContent = (result && result.message) || "";
      } catch (_) { status.textContent = ""; }
      finally { photo.disabled = false; }
    }, "blank-show-button primary");
    body.append(judge, display, actions(
      photo,
      button("Play again", () => design(theme, true), "blank-show-button"),
      button("Pick another picture", picker, "blank-show-button"),
      button("See the prize shelf", () => showShelf(() => showPrize(award, childCanvas)), "blank-show-button")
    ), status);
    if (celebrate && (award.trophy || award.pearl)) pop(760, .12);
  }

  // ---- The one door in ------------------------------------------------------

  // The stage and the friends are fetched when Blank Page opens, so the first
  // screen is never bare while they load.
  new MutationObserver((_, watcher) => {
    if (blankScreen.hidden) return;
    watcher.disconnect();
    const wide = window.matchMedia && window.matchMedia("(orientation: landscape)").matches;
    for (const name of [wide ? "stage-landscape.webp" : "stage-portrait.webp", "judge-luma.webp", "rival-pip.webp", ...themes.map((item) => item.cover)]) new Image().src = art(name);
  }).observe(blankScreen, { attributes: true, attributeFilter: ["hidden"] });

  entryButton.addEventListener("click", () => {
    pop(520, .04);
    if (screen === "design") picker();
    else hello();
  });
})();
