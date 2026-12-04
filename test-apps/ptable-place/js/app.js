/*
 * Periodic Table first build: one dataset, one table, four modes.
 * Explore and every game call PeriodicVoice.speak; no game owns narration logic.
 */
(function () {
  "use strict";

  const elements = Array.isArray(window.PERIODIC_ELEMENTS)
    ? window.PERIODIC_ELEMENTS
    : Object.freeze([]);
  const byNumber = new Map(elements.map((element) => [element.atomicNumber, element]));

  const CATEGORY_LABELS = Object.freeze({
    "alkali metal": "Alkali",
    "alkaline earth metal": "Alkaline earth",
    "transition metal": "Transition",
    "post-transition metal": "Post-transition",
    metalloid: "Metalloids",
    "reactive nonmetal": "Nonmetals",
    halogen: "Halogens",
    "noble gas": "Noble gases",
    lanthanide: "Lanthanides",
    actinide: "Actinides",
    unknown: "Unknown"
  });

  const CATEGORY_COLORS = Object.freeze({
    "alkali metal": "#ffd0d9",
    "alkaline earth metal": "#ffdca8",
    "transition metal": "#ffe985",
    "post-transition metal": "#baf0c5",
    metalloid: "#9fe1c9",
    "reactive nonmetal": "#b9ddff",
    halogen: "#e4cfff",
    "noble gas": "#d4bfff",
    lanthanide: "#ffcce1",
    actinide: "#ffd2d5",
    unknown: "#dce2e8"
  });

  const app = document.getElementById("app");
  const mainGrid = document.getElementById("main-grid");
  const fBlock = document.getElementById("f-block");
  const legend = document.getElementById("legend");
  const prompt = document.getElementById("game-prompt");
  const infoPreview = document.getElementById("info-preview");
  const infoSentence = document.getElementById("info-sentence");
  const speakButton = document.getElementById("speak-button");
  const nextQuestionButton = document.getElementById("next-question");

  const state = {
    mode: "explore",
    set: "starter",
    selectedNumber: 8,
    round: 0,
    game: null
  };

  function categoryClass(category) {
    return `category-${category.replace(/\s+/g, "-")}`;
  }

  function createTile(element) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = `element-tile ${categoryClass(element.category)}`;
    tile.dataset.atomicNumber = String(element.atomicNumber);
    tile.dataset.symbol = element.symbol;
    tile.dataset.name = element.name;
    tile.setAttribute("aria-label", `${element.name}, element number ${element.atomicNumber}, ${CATEGORY_LABELS[element.category] || element.category}`);
    tile.setAttribute("aria-pressed", "false");

    const number = document.createElement("span");
    number.className = "atomic-number";
    number.textContent = String(element.atomicNumber);

    const symbolLine = document.createElement("span");
    symbolLine.className = "symbol-line";
    const symbol = document.createElement("span");
    symbol.className = "symbol";
    symbol.textContent = element.symbol;
    const icon = document.createElement("span");
    icon.className = "icon";
    icon.setAttribute("aria-hidden", "true");
    const iconImg = document.createElement("img");
    iconImg.src = `icons/${String(element.atomicNumber).padStart(3, "0")}-${element.symbol}.webp`;
    iconImg.alt = "";
    iconImg.draggable = false;
    iconImg.onerror = function () {
      // Owner rule 2026-10-20: no emoji a child can see, so a missing drawing
      // leaves the icon layer empty (element.icon data is never rendered).
      this.onerror = null;
      this.remove();
    };
    icon.append(iconImg);
    symbolLine.append(symbol);

    const name = document.createElement("span");
    name.className = "element-name";
    name.textContent = element.name;

    // The icon is a direct child of the tile so its inset:2px fills the whole
    // cell (inside .symbol-line it only filled the 8px label: icon-first fix).
    tile.append(icon, number, symbolLine, name);
    return tile;
  }

  function buildLegend() {
    for (const category of Object.keys(CATEGORY_LABELS)) {
      const chip = document.createElement("span");
      chip.className = "legend-chip";
      chip.style.setProperty("--chip-color", CATEGORY_COLORS[category]);
      chip.textContent = CATEGORY_LABELS[category];
      legend.append(chip);
    }
  }

  function buildMainGrid() {
    for (let group = 1; group <= 18; group += 1) {
      const label = document.createElement("span");
      label.className = "group-number";
      label.style.gridColumn = String(group);
      label.textContent = String(group);
      mainGrid.append(label);
    }

    for (const element of elements) {
      if (element.series === "lanthanide" || element.series === "actinide") continue;
      const tile = createTile(element);
      tile.style.gridColumn = String(element.group);
      tile.style.gridRow = String(element.period + 1);
      mainGrid.append(tile);
    }

    const placeholders = [
      { period: 6, text: "57–71\n…" },
      { period: 7, text: "89–103\n…" }
    ];
    for (const placeholder of placeholders) {
      const node = document.createElement("div");
      node.className = "series-placeholder";
      node.style.gridColumn = "3";
      node.style.gridRow = String(placeholder.period + 1);
      node.textContent = placeholder.text;
      node.setAttribute("aria-label", placeholder.period === 6 ? "Lanthanides 57 to 71" : "Actinides 89 to 103");
      mainGrid.append(node);
    }
  }

  function buildFBlock() {
    for (const series of ["lanthanide", "actinide"]) {
      const row = document.createElement("div");
      row.className = "f-row";
      const label = document.createElement("span");
      label.className = "series-label";
      label.textContent = series === "lanthanide" ? "Lanthanides\n57–71" : "Actinides\n89–103";
      row.append(label);
      for (const element of elements.filter((item) => item.series === series)) {
        const tile = createTile(element);
        tile.style.gridColumn = String(element.atomicNumber - (series === "lanthanide" ? 55 : 87));
        row.append(tile);
      }
      fBlock.append(row);
    }
  }

  function clearHintClasses() {
    for (const node of document.querySelectorAll(".hint-glow, .hint-shown, .wrong-gently")) {
      node.classList.remove("hint-glow", "hint-shown", "wrong-gently");
    }
  }

  function clearSelection() {
    for (const tile of document.querySelectorAll(".element-tile.is-selected")) {
      tile.classList.remove("is-selected");
      tile.setAttribute("aria-pressed", "false");
    }
  }

  function renderInfo(element) {
    state.selectedNumber = element.atomicNumber;
    infoPreview.className = `info-preview ${categoryClass(element.category)}`;
    infoPreview.querySelector(".atomic-number").textContent = String(element.atomicNumber);
    infoPreview.querySelector(".symbol").textContent = element.symbol;
    const infoIcon = infoPreview.querySelector(".icon");
    infoIcon.replaceChildren();
    const infoIconImg = document.createElement("img");
    infoIconImg.src = `icons/${String(element.atomicNumber).padStart(3, "0")}-${element.symbol}.webp`;
    infoIconImg.alt = "";
    infoIconImg.draggable = false;
    infoIconImg.onerror = function () {
      // Owner rule 2026-10-20: no emoji a child can see, so a missing drawing
      // leaves the icon layer empty (element.icon data is never rendered).
      this.onerror = null;
      this.remove();
    };
    infoIcon.append(infoIconImg);
    infoPreview.querySelector(".element-name").textContent = element.name;

    const strong = document.createElement("strong");
    strong.textContent = element.name;
    infoSentence.replaceChildren(strong, document.createTextNode(` — ${element.fact}`));
    speakButton.dataset.audioId = element.audioId;
  }

  function selectElement(element, shouldSpeak) {
    clearSelection();
    const tile = document.querySelector(`.element-tile[data-atomic-number="${element.atomicNumber}"]`);
    if (tile) {
      tile.classList.add("is-selected");
      tile.setAttribute("aria-pressed", "true");
    }
    renderInfo(element);
    if (shouldSpeak) window.PeriodicVoice.speak(element.audioId, element.fact);
  }

  function setPrompt(message, isQuestion) {
    prompt.replaceChildren(document.createTextNode(message));
    prompt.classList.toggle("is-question", Boolean(isQuestion));
  }

  function poolForSet(setName) {
    return elements.filter((element) => element.difficultySets.includes(setName));
  }

  function rotate(items, amount) {
    if (!items.length) return [];
    const offset = ((amount % items.length) + items.length) % items.length;
    return items.slice(offset).concat(items.slice(0, offset));
  }

  function renderSymbolChoices() {
    if (state.mode !== "symbol-match" || !state.game) return;
    const group = document.createElement("span");
    group.className = "symbol-choices";
    group.setAttribute("aria-label", "Answer choices");
    for (const choice of state.game.choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "symbol-choice";
      button.dataset.correct = String(choice.atomicNumber === state.game.target.atomicNumber);
      button.dataset.atomicNumber = String(choice.atomicNumber);
      button.textContent = state.game.direction === "symbol" ? choice.symbol : choice.name;
      button.setAttribute("aria-label", `${state.game.direction === "symbol" ? "Symbol" : "Name"} ${button.textContent}`);
      group.append(button);
    }
    prompt.append(group);
  }

  function placeGame() {
    return window.__periodicPlace || null;
  }

  function newQuestion() {
    if (state.mode === "explore" || state.mode === "place") return;
    const pool = poolForSet(state.set);
    if (!pool.length) return;
    clearHintClasses();
    clearSelection();
    for (const button of document.querySelectorAll(".symbol-choice")) {
      button.removeAttribute("aria-disabled");
      button.classList.remove("is-selected");
    }
    const target = pool[state.round % pool.length];
    const game = {
      kind: state.mode,
      target,
      attempts: 0,
      complete: false,
      direction: "symbol",
      choices: []
    };

    if (state.mode === "symbol-match") {
      game.direction = state.round % 2 === 0 ? "symbol" : "name";
      const distractors = rotate(pool.filter((element) => element.atomicNumber !== target.atomicNumber), state.round + 1).slice(0, 3);
      game.choices = rotate([target].concat(distractors), state.round);
    }
    state.game = game;
    nextQuestionButton.hidden = true;

    if (state.mode === "find-it") {
      setPrompt(`Find ${target.name}.`, true);
    } else if (state.mode === "atomic-number") {
      setPrompt(`Find element number ${target.atomicNumber}.`, true);
    } else {
      const question = game.direction === "symbol"
        ? `Which symbol means ${target.name}?`
        : `What is ${target.symbol}?`;
      setPrompt(question, true);
      renderSymbolChoices();
    }
  }

  function showWrongFeedback(node) {
    if (node) {
      node.classList.add("wrong-gently");
      window.setTimeout(() => node.classList.remove("wrong-gently"), 650);
    }
    const game = state.game;
    game.attempts += 1;

    if (game.attempts === 2) {
      setPrompt("Almost — look for the gentle glow.", true);
    } else if (game.attempts >= 3) {
      setPrompt(`This one is ${game.target.name}. Tap it when you are ready.`, true);
    } else {
      setPrompt("That is not this one. Try again gently.", true);
    }
    if (state.mode === "symbol-match") renderSymbolChoices();

    const targetNode = state.mode === "symbol-match"
      ? document.querySelector(`.symbol-choice[data-atomic-number="${game.target.atomicNumber}"]`)
      : document.querySelector(`.element-tile[data-atomic-number="${game.target.atomicNumber}"]`);
    if (game.attempts === 2 && targetNode) targetNode.classList.add("hint-glow");
    if (game.attempts >= 3 && targetNode) targetNode.classList.add("hint-shown");
  }

  function finishCorrect(target) {
    const game = state.game;
    game.complete = true;
    clearHintClasses();
    selectElement(target, true);
    setPrompt(`Yes! ${target.name} is element number ${target.atomicNumber}.`, true);
    if (state.mode === "symbol-match") renderSymbolChoices();
    nextQuestionButton.hidden = false;
    for (const button of document.querySelectorAll(".symbol-choice")) {
      /* aria-disabled rather than disabled: a finished round still answers a
         late tap with the press pulse instead of going dead (crawl 2026-11-15).
         The prompt click handler already guards on state.game.complete. */
      button.setAttribute("aria-disabled", "true");
      if (button.dataset.correct === "true") button.classList.add("is-selected");
    }
  }

  function handleTile(element) {
    if (state.mode === "place") {
      if (placeGame()) placeGame().answer(document.querySelector(`.element-tile[data-atomic-number="${element.atomicNumber}"]`));
      return;
    }
    if (state.mode === "explore") {
      selectElement(element, true);
      return;
    }
    if (!state.game || state.game.complete || state.mode === "symbol-match") return;
    if (element.atomicNumber === state.game.target.atomicNumber) finishCorrect(element);
    else showWrongFeedback(document.querySelector(`.element-tile[data-atomic-number="${element.atomicNumber}"]`));
  }

  function chooseMode(mode) {
    state.mode = mode;
    app.dataset.mode = mode;
    state.game = null;
    clearHintClasses();
    clearSelection();
    for (const button of document.querySelectorAll(".mode-chip")) {
      const active = button.dataset.mode === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    nextQuestionButton.hidden = true;
    if (mode !== "place" && placeGame()) placeGame().stop();
    if (mode === "place") {
      if (placeGame()) placeGame().start(state.set);
    } else if (mode === "explore") {
      setPrompt("Tap any element to hear one short fact.", false);
      const selected = byNumber.get(state.selectedNumber) || byNumber.get(8) || elements[0];
      if (selected) {
        const tile = document.querySelector(`.element-tile[data-atomic-number="${selected.atomicNumber}"]`);
        if (tile) tile.classList.add("is-selected");
        renderInfo(selected);
      }
    } else {
      newQuestion();
    }
  }

  function chooseSet(setName) {
    state.set = setName;
    for (const button of document.querySelectorAll(".set-chip")) {
      const active = button.dataset.set === setName;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    state.round = 0;
    if (state.mode === "place") {
      if (placeGame()) placeGame().start(setName);
    } else if (state.mode !== "explore") newQuestion();
  }

  /* Nightly crawl 2026-11-15: a tap on an option that is already selected must
     still answer the child. One delegated listener gives every tappable
     control a visible press pulse; game logic stays in the click handlers. */
  function wirePressPulse() {
    const tappable = ".chip, .element-tile, .symbol-choice, .speak-button, .next-question, .picture-door, .panel-speak, .element-chip, .scene-target";
    document.addEventListener("pointerdown", (event) => {
      const control = event.target instanceof Element ? event.target.closest(tappable) : null;
      if (!control) return;
      control.classList.remove("is-tapped");
      void control.offsetWidth; /* restart the pulse on rapid taps */
      control.classList.add("is-tapped");
    }, true);
  }

  function wireControls() {
    for (const button of document.querySelectorAll(".mode-chip")) {
      button.addEventListener("click", () => chooseMode(button.dataset.mode));
    }
    for (const button of document.querySelectorAll(".set-chip")) {
      button.addEventListener("click", () => chooseSet(button.dataset.set));
    }
    document.querySelector(".main-grid").addEventListener("click", (event) => {
      const tile = event.target.closest(".element-tile");
      if (!tile) return;
      handleTile(byNumber.get(Number(tile.dataset.atomicNumber)));
    });
    fBlock.addEventListener("click", (event) => {
      const tile = event.target.closest(".element-tile");
      if (!tile) return;
      handleTile(byNumber.get(Number(tile.dataset.atomicNumber)));
    });
    prompt.addEventListener("click", (event) => {
      const choice = event.target.closest(".symbol-choice");
      if (!choice || !state.game || state.game.complete) return;
      const element = byNumber.get(Number(choice.dataset.atomicNumber));
      if (element.atomicNumber === state.game.target.atomicNumber) finishCorrect(element);
      else showWrongFeedback(choice);
    });
    speakButton.addEventListener("click", () => {
      const element = byNumber.get(state.selectedNumber);
      if (element) window.PeriodicVoice.speak(element.audioId, element.fact);
    });
    nextQuestionButton.addEventListener("click", () => {
      state.round += 1;
      newQuestion();
    });
  }

  function adjustNavigation() {
    const isTestHub = window.location.pathname.includes("/test-apps/");
    document.getElementById("home-link").href = isTestHub ? "../../children-apps/" : "../children-apps/";
    /* One way out (INTERACTION-DIRECTION.md, 2026-10-23): the back button goes to Children Games;
       the old separate Home link is hidden in the page. */
    document.getElementById("back-link").href = isTestHub ? "../../children-apps/" : "../children-apps/";
  }

  function registerWorker() {
    if (window.__PERIODIC_DISABLE_SW__) return;
    if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
      Promise.resolve() /* Test Hub staging: no service worker */;
    }
  }

  buildLegend();
  buildMainGrid();
  buildFBlock();
  wireControls();
  wirePressPulse();
  adjustNavigation();
  chooseMode("explore");
  window.PeriodicVoice.load();
  registerWorker();

  window.__periodicApp = Object.freeze({
    getState() {
      return {
        mode: state.mode,
        set: state.set,
        selectedNumber: state.selectedNumber,
        round: state.round,
        targetNumber: state.game ? state.game.target.atomicNumber : null,
        targetName: state.game ? state.game.target.name : null,
        attempts: state.game ? state.game.attempts : 0,
        complete: state.game ? state.game.complete : false,
        direction: state.game ? state.game.direction : null
      };
    },
    getElement(atomicNumber) {
      return byNumber.get(atomicNumber) || null;
    },
    openElement(symbol) {
      const element = elements.find((item) => item.symbol === symbol);
      if (!element) return false;
      chooseMode("explore");
      selectElement(element, true);
      return true;
    },
    chooseMode,
    chooseSet,
    newQuestion
  });
})();

/*
 * Place It (owner note 2026-12-04, "Periodic Table: Place the elements"), modelled on the
 * Solar System game's planet placement. The table starts as empty slots; ONE element
 * waits in the tray at a time. The child drags it onto its slot, or taps the slot.
 * Right: it stays in the table and the next one comes. Not right: a soft sound, the slot
 * wobbles, the piece goes back to the tray, and help grows on the second and third try.
 * No score, no timer, nothing taken away. Interaction sounds are WebAudio only.
 */
(function () {
  "use strict";

  const elements = Array.isArray(window.PERIODIC_ELEMENTS) ? window.PERIODIC_ELEMENTS : [];
  const DRAG_START = 9;    /* px a finger must travel before a press becomes a drag */
  const SLACK = 8;         /* px of forgiveness around a slot for a drop */

  const state = {
    active: false,
    queue: [],
    index: 0,
    misses: 0,
    drag: null,
    busy: false
  };

  /* ---------- WebAudio interaction sounds (AUDIO-DIRECTION.md: synthesised, no files) ---------- */
  let audioCtx = null;
  function ctx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { audioCtx = new AC(); } catch (_error) { return null; }
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function tone(freq, at, length, type, level) {
    const c = ctx();
    if (!c) return;
    const start = c.currentTime + at;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level || 0.12, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(start + length + 0.03);
  }
  const sfx = {
    pick() { tone(740, 0, 0.09, "sine", 0.07); },
    yes() { tone(523.25, 0, 0.18); tone(659.25, 0.08, 0.18); tone(783.99, 0.16, 0.3); },
    no() { tone(392, 0, 0.16, "triangle", 0.08); tone(330, 0.11, 0.22, "triangle", 0.07); },
    done() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.26, "sine", 0.1)); }
  };
  /* iPad Safari only lets a context start inside a gesture: wake it on the first touch. */
  document.addEventListener("pointerdown", () => {
    if (state.active) ctx();
  }, true);

  /* ---------- DOM ---------- */
  const app = document.getElementById("app");
  const prompt = document.getElementById("game-prompt");
  const tray = document.getElementById("place-tray");
  const piece = document.getElementById("place-piece");
  const words = document.getElementById("place-words");
  const again = document.getElementById("place-again");
  if (!app || !tray || !piece) return;

  function tiles() { return Array.from(document.querySelectorAll(".element-tile")); }
  function tileFor(number) { return document.querySelector(`.element-tile[data-atomic-number="${number}"]`); }
  function current() { return state.queue[state.index] || null; }

  function say(message) {
    prompt.replaceChildren(document.createTextNode(message));
    prompt.classList.add("is-question");
  }

  function clearHelp() {
    for (const node of document.querySelectorAll(".element-tile.hint-glow, .element-tile.hint-shown, .element-tile.drop-over")) {
      node.classList.remove("hint-glow", "hint-shown", "drop-over");
    }
  }

  function categoryClass(category) { return `category-${category.replace(/\s+/g, "-")}`; }

  function showPiece() {
    const element = current();
    clearHelp();
    state.misses = 0;
    if (!element) {
      piece.hidden = true;
      words.querySelector(".place-name").textContent = "All done!";
      words.querySelector(".place-how").textContent = `Every element is in its place.`;
      again.hidden = false;
      say(`You placed all ${state.queue.length}! The table is full.`);
      sfx.done();
      return;
    }
    again.hidden = true;
    piece.hidden = false;
    piece.className = `place-piece ${categoryClass(element.category)} is-arriving`;
    piece.dataset.atomicNumber = String(element.atomicNumber);
    piece.setAttribute("aria-label", `${element.name}, element number ${element.atomicNumber}. Drag it to its spot, or tap its spot in the table.`);
    piece.querySelector(".atomic-number").textContent = String(element.atomicNumber);
    piece.querySelector(".symbol").textContent = element.symbol;
    const icon = piece.querySelector(".icon");
    const img = document.createElement("img");
    img.src = `icons/${String(element.atomicNumber).padStart(3, "0")}-${element.symbol}.webp`;
    img.alt = "";
    img.draggable = false;
    img.onerror = function () { this.onerror = null; this.remove(); };
    icon.replaceChildren(img);
    words.querySelector(".place-name").textContent = element.name;
    words.querySelector(".place-how").textContent = "Drag it to its spot, or tap its spot.";
    say(`Where does ${element.name} go? Find number ${element.atomicNumber}.`);
    window.setTimeout(() => piece.classList.remove("is-arriving"), 360);
  }

  function resetPiece(animate) {
    piece.classList.remove("is-dragging");
    piece.classList.toggle("is-returning", Boolean(animate));
    piece.style.transform = "";
    if (animate) window.setTimeout(() => piece.classList.remove("is-returning"), 320);
  }

  function land(tile) {
    const element = current();
    tile.classList.add("is-placed", "just-placed");
    window.setTimeout(() => tile.classList.remove("just-placed"), 700);
    sfx.yes();
    if (window.PeriodicVoice) window.PeriodicVoice.speak(element.audioId, element.fact);
    resetPiece(false);
    state.index += 1;
    state.busy = true;
    piece.hidden = true;
    say(`Yes! ${element.name} is number ${element.atomicNumber}.`);
    window.setTimeout(() => {
      state.busy = false;
      if (state.active) showPiece();
    }, 650);
  }

  function miss(tile) {
    const element = current();
    state.misses += 1;
    sfx.no();
    if (tile) {
      tile.classList.remove("wrong-gently");
      void tile.offsetWidth;
      tile.classList.add("wrong-gently");
      window.setTimeout(() => tile.classList.remove("wrong-gently"), 650);
    }
    resetPiece(true);
    const target = tileFor(element.atomicNumber);
    if (state.misses === 1) {
      say(`Not that spot. ${element.name} is number ${element.atomicNumber}. Try another one.`);
    } else if (state.misses === 2) {
      say("Almost! Look for the gentle glow.");
      if (target) target.classList.add("hint-glow");
    } else {
      say(`${element.name} goes in the glowing spot.`);
      if (target) { target.classList.remove("hint-glow"); target.classList.add("hint-shown"); }
    }
  }

  /* A tap on a slot, or a drop onto one: one decision point for both. */
  function answer(tile) {
    const element = current();
    if (!state.active || state.busy || !element || !tile) return;
    if (tile.classList.contains("is-placed")) {
      const placed = window.__periodicApp && window.__periodicApp.getElement(Number(tile.dataset.atomicNumber));
      if (placed && window.PeriodicVoice) window.PeriodicVoice.speak(placed.audioId, placed.fact);
      resetPiece(true);
      return;
    }
    if (Number(tile.dataset.atomicNumber) === element.atomicNumber) land(tile);
    else miss(tile);
  }

  /* The slot under a point, nearest centre wins; empty space answers nothing. */
  function slotAt(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const tile of tiles()) {
      const r = tile.getBoundingClientRect();
      if (x < r.left - SLACK || x > r.right + SLACK || y < r.top - SLACK || y > r.bottom + SLACK) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestDist) { bestDist = d; best = tile; }
    }
    return best;
  }

  function onDown(event) {
    if (!state.active || state.busy || state.drag || !current()) return;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    /* An entrance or wiggle animation owns transform while it runs and would pin the piece. */
    piece.classList.remove("is-arriving", "is-wiggle", "is-returning");
    try { piece.setPointerCapture(event.pointerId); } catch (_error) { /* synthetic events */ }
    const rect = piece.getBoundingClientRect();
    state.drag = {
      id: event.pointerId,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      homeX: rect.left + rect.width / 2,
      homeY: rect.top + rect.height / 2
    };
  }

  function onMove(event) {
    const drag = state.drag;
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_START) return;
      drag.moved = true;
      piece.classList.add("is-dragging");
      sfx.pick();
    }
    /* The piece's centre rides on the finger, shrunk to slot size so the table stays visible. */
    piece.style.transform = `translate(${event.clientX - drag.homeX}px, ${event.clientY - drag.homeY}px) scale(.62)`;
    const over = slotAt(event.clientX, event.clientY);
    for (const node of document.querySelectorAll(".element-tile.drop-over")) {
      if (node !== over) node.classList.remove("drop-over");
    }
    if (over && !over.classList.contains("is-placed")) over.classList.add("drop-over");
  }

  function onUp(event) {
    const drag = state.drag;
    if (!drag || event.pointerId !== drag.id) return;
    state.drag = null;
    for (const node of document.querySelectorAll(".element-tile.drop-over")) node.classList.remove("drop-over");
    if (!drag.moved) {
      /* A tap on the piece itself: a little hello, then wait for a slot. */
      piece.classList.remove("is-wiggle");
      void piece.offsetWidth;
      piece.classList.add("is-wiggle");
      sfx.pick();
      return;
    }
    const tile = event.type === "pointerup" ? slotAt(event.clientX, event.clientY) : null;
    if (tile) answer(tile);
    else resetPiece(true);
  }

  function onLost(event) {
    if (state.drag && event.pointerId === state.drag.id) {
      state.drag = null;
      for (const node of document.querySelectorAll(".element-tile.drop-over")) node.classList.remove("drop-over");
      resetPiece(true);
    }
  }

  piece.addEventListener("pointerdown", onDown);
  piece.addEventListener("pointermove", onMove);
  piece.addEventListener("pointerup", onUp);
  piece.addEventListener("pointercancel", onUp);
  piece.addEventListener("lostpointercapture", onLost);
  piece.addEventListener("animationend", () => piece.classList.remove("is-wiggle"));
  again.addEventListener("click", () => start(state.setName));

  function start(setName) {
    state.active = true;
    state.setName = setName || "starter";
    state.queue = elements
      .filter((element) => element.difficultySets.includes(state.setName))
      .slice()
      .sort((a, b) => a.atomicNumber - b.atomicNumber);
    state.index = 0;
    state.drag = null;
    state.busy = false;
    for (const tile of tiles()) tile.classList.remove("is-placed", "just-placed", "wrong-gently");
    resetPiece(false);
    showPiece();
  }

  function stop() {
    state.active = false;
    state.drag = null;
    clearHelp();
    resetPiece(false);
    for (const tile of tiles()) tile.classList.remove("is-placed", "just-placed");
  }

  window.__periodicPlace = Object.freeze({
    start,
    stop,
    answer,
    isActive() { return state.active; },
    getState() {
      const element = current();
      return {
        active: state.active,
        set: state.setName,
        total: state.queue.length,
        placed: state.index,
        currentNumber: element ? element.atomicNumber : null,
        currentName: element ? element.name : null,
        misses: state.misses,
        offered: piece.hidden ? 0 : 1
      };
    }
  });
})();
