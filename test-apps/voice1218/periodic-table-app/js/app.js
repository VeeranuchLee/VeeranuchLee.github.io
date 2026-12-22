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
      if (placeGame()) placeGame().start(state.set, "place-it-a2c89a");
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
    const tappable = ".chip, .place-level, .element-tile, .symbol-choice, .speak-button, .next-question, .picture-door, .panel-speak, .element-chip, .scene-target";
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
 * Place It (owner note 2026-12-04, reworked 2026-12-14). Modelled on the Solar System
 * game's levels: twelve rounds, the board keeping earlier levels, one element at a time.
 * The child drags the piece onto its slot, or taps the slot. No atomic number is shown
 * or spoken until the element is in its place. Interaction sounds are WebAudio only.
 */
(function () {
  "use strict";

  /* PLACE-LEVELS-BEGIN */
  const PLACE_LEVELS = [
    { name: "Light gases", symbols: ["H", "He", "Ne", "Ar"] },
    { name: "Elements you know", symbols: ["O", "C", "N", "Fe", "Au", "Ag", "Cu", "Na", "Ca"] },
    { name: "Finish rows 2 and 3", symbols: ["Li", "F", "Mg", "Al", "Si", "S", "Cl", "P", "B", "Be"] },
    { name: "More famous ones", symbols: ["K", "Zn", "Ni", "Sn", "Pb", "Hg", "Pt", "I", "Ti", "W", "Cr", "Xe"] },
    { name: "Finish row 4", symbols: ["Kr", "Br", "Co", "Mn", "Se", "As", "Ge", "Ga", "V", "Sc"] },
    { name: "Row 5, first half", symbols: ["Sr", "Rb", "Zr", "Mo", "Y", "Nb", "Tc"] },
    { name: "Row 5, second half", symbols: ["Pd", "Cd", "Sb", "Te", "In", "Rh", "Ru"] },
    { name: "Finish row 6", symbols: ["Rn", "Ba", "Cs", "Bi", "Ir", "Os", "Tl", "Po", "At", "Re", "Ta", "Hf"] },
    { name: "Lanthanides", symbols: ["La", "Ce", "Nd", "Eu", "Gd", "Pr", "Sm", "Tb", "Dy", "Ho", "Er", "Tm", "Yb", "Lu", "Pm"] },
    { name: "Actinides", symbols: ["U", "Pu", "Th", "Ac", "Pa", "Np", "Am", "Cm", "Bk", "Cf", "Es", "Fm", "Md", "No", "Lr"] },
    { name: "Row 7, first half", symbols: ["Ra", "Fr", "Rf", "Db", "Sg", "Bh", "Hs", "Mt"] },
    { name: "The newest elements", symbols: ["Og", "Ds", "Rg", "Cn", "Nh", "Fl", "Mc", "Lv", "Ts"] }
  ];
  /* PLACE-LEVELS-END */

  const LEVEL_LINES = [
    "Level one. Light gases. Hydrogen and helium live in the very top row.",
    "Level two. Elements you know, like oxygen, iron and gold.",
    "Level three. Let's finish rows two and three.",
    "Level four. More famous ones, like zinc, tin and platinum.",
    "Level five. Let's finish row four.",
    "Level six. The first half of row five.",
    "Level seven. The second half of row five.",
    "Level eight. Let's finish row six.",
    "Level nine. The lanthanides. They live in their own row at the bottom.",
    "Level ten. The actinides. Uranium lives here.",
    "Level eleven. The first half of row seven. These are very heavy.",
    "Level twelve. The newest elements. Scientists made them in laboratories."
  ];

  const ROW_WORDS = ["one", "two", "three", "four", "five", "six", "seven"];
  const STORAGE_KEY = "ptable-place";
  const DRAG_START = 9;    /* px a finger must travel before a press becomes a drag */
  const SLACK = 8;         /* px of forgiveness around a slot for a drop */
  const FACT_CAP = 7000;   /* a clip that never ends must not freeze the next piece */
  const LINE_CAP = 5500;
  /* Button and tray lines from narration/just-in-case-1218.json. They share PeriodicVoice
     with the level sentence, so a new line stops the one before it. The two short
     lead-ins together wait at most LEAD_CAP, then the level sentence plays as before. */
  const UI_HOW = "drag-it-to-its-spot-or-tap-its-spot-e66ed1";
  const UI_NEXT = "next-level-d7525d";
  const UI_AGAIN = "play-again-576766";
  const UI_FRESH = "a-new-level-19b0ae";
  const LEAD_CAP = 2000;
  const HOW_CAP = 4000;

  const elements = Array.isArray(window.PERIODIC_ELEMENTS) ? window.PERIODIC_ELEMENTS : [];
  const bySymbol = new Map(elements.map((element) => [element.symbol, element]));
  const byNumber = new Map(elements.map((element) => [element.atomicNumber, element]));

  const state = {
    active: false,
    level: 1,
    unlocked: 1,
    queue: [],
    placed: [],
    misses: 0,
    drag: null,
    offering: false,
    advancing: false,
    rowsShown: 7,
    heardHow: false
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
  const nextBtn = document.getElementById("place-next");
  if (!app || !tray || !piece || !again || !nextBtn) return;

  let flow = 0;
  let speakSerial = 0;
  let leadId = null;
  const numberText = new Map();
  const originalLabel = new Map();

  function tiles() { return Array.from(document.querySelectorAll(".element-tile")); }
  function tileFor(number) { return document.querySelector(`.element-tile[data-atomic-number="${number}"]`); }
  function queueFor(level) {
    const info = PLACE_LEVELS[level - 1];
    if (!info) return [];
    return info.symbols.map((symbol) => bySymbol.get(symbol)).filter(Boolean);
  }
  function current() {
    const done = new Set(state.placed);
    return state.queue.find((element) => !done.has(element.atomicNumber)) || null;
  }
  function clamp(n, lo, hi) {
    if (!Number.isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, Math.round(n)));
  }
  function delay(ms) {
    return new Promise((resolve) => { window.setTimeout(resolve, ms); });
  }

  function say(message) {
    if (!prompt) return;
    prompt.replaceChildren(document.createTextNode(message));
    prompt.classList.add("is-question");
  }

  function setTray(name, how) {
    words.querySelector(".place-name").textContent = name;
    words.querySelector(".place-how").textContent = how;
  }

  function clearHelp() {
    for (const node of document.querySelectorAll(".element-tile.hint-glow, .element-tile.hint-shown, .element-tile.drop-over, .element-tile.row-hint")) {
      node.classList.remove("hint-glow", "hint-shown", "drop-over", "row-hint");
    }
  }

  function categoryClass(category) { return `category-${String(category).replace(/\s+/g, "-")}`; }

  function askId(element) {
    return `place-ask-${String(element.atomicNumber).padStart(3, "0")}`;
  }

  function levelAudioId(level) {
    return `place-level-${String(level).padStart(2, "0")}`;
  }

  /* A new speak() pauses the clip already playing, and that older promise can
     stay pending. A newer line settles the older wait so the two never overlap. */
  function speakLine(audioId, text) {
    const serial = ++speakSerial;
    const voice = window.PeriodicVoice;
    const spoken = voice ? voice.speak(audioId, text) : Promise.resolve();
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearInterval(timer);
        resolve();
      };
      const timer = window.setInterval(() => {
        if (speakSerial !== serial) finish();
      }, 40);
      spoken.then(finish, finish);
    });
  }

  function capped(audioId, text, capMs) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(finish, capMs);
      speakLine(audioId, text).then(finish);
    });
  }

  /* A fixed tray or button line. "stopped" means a newer line, or leaving, took the player. */
  function speakUiCapped(id, capMs) {
    const voice = window.PeriodicVoice;
    if (!voice || typeof voice.speakClip !== "function") return Promise.resolve("silent");
    return new Promise((resolve) => {
      let settled = false;
      const finish = (why) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(why);
      };
      const timer = window.setTimeout(() => finish("capped"), capMs);
      voice.speakClip(id).then(finish, () => finish("silent"));
    });
  }

  /* Short lines before the level sentence. The budget is the whole lead-in, so a
     clip that never ends cannot push the piece past the level sentence's own cap. */
  async function speakLeads(ids) {
    const started = performance.now();
    for (let i = 0; i < ids.length; i += 1) {
      if (document.hidden) return "stopped";
      const left = LEAD_CAP - (performance.now() - started);
      if (left < 250) return "capped";
      const why = await speakUiCapped(ids[i], left);
      if (why === "stopped") return "stopped";
    }
    return "ended";
  }

  function takeLead() {
    const id = leadId;
    leadId = null;
    return id;
  }

  function voiceLines() {
    const lines = [];
    for (const element of elements) {
      lines.push({ audioId: askId(element), text: `Where does ${element.name} go?` });
    }
    LEVEL_LINES.forEach((text, index) => {
      lines.push({ audioId: levelAudioId(index + 1), text });
    });
    ROW_WORDS.forEach((word, index) => {
      lines.push({
        audioId: `place-row-${index + 1}`,
        text: `Not that spot. Try row ${word}.`
      });
    });
    lines.push(
      { audioId: "place-row-la", text: "Not that spot. Try the lanthanide row at the bottom." },
      { audioId: "place-row-ac", text: "Not that spot. Try the actinide row at the bottom." },
      { audioId: "place-glow", text: "Almost! Look for the gentle glow." },
      { audioId: "place-show", text: "It goes in the glowing spot." },
      { audioId: "place-level-done", text: "Level done! Every one is in its place." },
      { audioId: "place-all-done", text: "You built the whole periodic table! All one hundred and eighteen." }
    );
    return lines;
  }

  function rowSpeech(element) {
    if (element.series === "lanthanide") {
      return {
        audioId: "place-row-la",
        spoken: "Not that spot. Try the lanthanide row at the bottom.",
        screen: "Not that spot. Try the lanthanide row at the bottom."
      };
    }
    if (element.series === "actinide") {
      return {
        audioId: "place-row-ac",
        spoken: "Not that spot. Try the actinide row at the bottom.",
        screen: "Not that spot. Try the actinide row at the bottom."
      };
    }
    const period = clamp(element.period, 1, 7);
    return {
      audioId: `place-row-${period}`,
      spoken: `Not that spot. Try row ${ROW_WORDS[period - 1]}.`,
      screen: `Not that spot. Try row ${period}.`
    };
  }

  function resetPiece(animate) {
    piece.classList.remove("is-dragging");
    piece.classList.toggle("is-returning", Boolean(animate));
    piece.style.transform = "";
    if (animate) window.setTimeout(() => piece.classList.remove("is-returning"), 320);
  }

  function rememberFace() {
    if (numberText.size) return;
    for (const tile of tiles()) {
      const node = tile.querySelector(":scope > .atomic-number");
      if (node) numberText.set(tile, node.textContent);
      originalLabel.set(tile, tile.getAttribute("aria-label") || "");
    }
  }

  function applyFace() {
    rememberFace();
    for (const tile of tiles()) {
      const element = byNumber.get(Number(tile.dataset.atomicNumber));
      const node = tile.querySelector(":scope > .atomic-number");
      const placed = tile.classList.contains("is-placed");
      if (node) node.textContent = placed ? (numberText.get(tile) || "") : "";
      if (element) {
        /* An empty spot must not name its element either: VoiceOver would read the answer. */
        tile.setAttribute("aria-label", placed ? (originalLabel.get(tile) || element.name) : "Empty spot");
      }
    }
  }

  function restoreFace() {
    for (const [tile, text] of numberText) {
      const node = tile.querySelector(":scope > .atomic-number");
      if (node) node.textContent = text;
    }
    for (const [tile, label] of originalLabel) tile.setAttribute("aria-label", label);
  }

  function fitSpots() {
    if (!state.active) return;
    const zone = document.getElementById("periodic-zone");
    if (!zone) return;
    const zoneH = zone.clientHeight;
    if (zoneH < 80) return;
    const showF = state.level >= 9;
    const bands = state.rowsShown + (showF ? 2 : 0);
    const overhead = 18 + 10 + (showF ? 8 : 0);
    let rowH = Math.floor((zoneH - overhead) / Math.max(1, bands));
    if (!Number.isFinite(rowH)) return;
    /* The 18 columns fix a spot's width, so a row taller than about 1.25 widths only makes
       towers; and the whole table (levels 9-12) must still fit, so no high floor. */
    const grid = document.getElementById("main-grid");
    const colW = grid && grid.clientWidth ? grid.clientWidth / 18 : 56;
    rowH = Math.max(34, Math.min(rowH, Math.round(colW * 1.25)));
    document.documentElement.style.setProperty("--row-h", `${rowH}px`);
  }

  function scheduleFit() {
    fitSpots();
    window.requestAnimationFrame(() => { if (state.active) fitSpots(); });
  }

  function paint() {
    const done = new Set(state.placed);
    for (let i = 0; i < state.level - 1; i += 1) {
      for (const symbol of PLACE_LEVELS[i].symbols) {
        const element = bySymbol.get(symbol);
        if (element) done.add(element.atomicNumber);
      }
    }
    for (const tile of tiles()) {
      tile.classList.remove("is-placed", "just-placed", "wrong-gently", "hint-glow", "hint-shown", "drop-over", "row-hint", "place-hidden");
      if (done.has(Number(tile.dataset.atomicNumber))) tile.classList.add("is-placed");
    }
    const full = state.level >= 9;
    const rows = full ? 7 : queueFor(state.level).reduce((max, element) => Math.max(max, element.period), 1);
    state.rowsShown = rows;
    const grid = document.getElementById("main-grid");
    const fBlock = document.getElementById("f-block");
    app.style.setProperty("--place-rows", String(rows));
    if (grid) {
      grid.style.gridTemplateRows = `18px repeat(${rows}, var(--row-h))`;
      for (const tile of grid.querySelectorAll(".element-tile")) {
        const element = byNumber.get(Number(tile.dataset.atomicNumber));
        tile.classList.toggle("place-hidden", !element || element.period > rows);
      }
      for (const node of grid.querySelectorAll(".series-placeholder")) {
        const period = Number(node.style.gridRow) - 1;
        node.classList.toggle("place-hidden", !(period >= 1 && period <= rows));
      }
    }
    if (fBlock) fBlock.classList.toggle("place-hide-f", !full);
    applyFace();
    scheduleFit();
  }

  function clearBoardChrome() {
    const grid = document.getElementById("main-grid");
    const fBlock = document.getElementById("f-block");
    if (grid) {
      grid.style.gridTemplateRows = "";
      for (const node of grid.querySelectorAll(".place-hidden")) node.classList.remove("place-hidden");
    }
    if (fBlock) fBlock.classList.remove("place-hide-f");
    app.style.removeProperty("--place-rows");
    document.documentElement.style.removeProperty("--row-h");
  }

  function offer(token, lead) {
    if (token !== flow || !state.active) return;
    const element = current();
    if (!element) {
      showComplete(token, null);
      return;
    }
    clearHelp();
    state.misses = 0;
    state.advancing = false;
    state.offering = true;
    again.hidden = true;
    nextBtn.hidden = true;
    piece.className = `place-piece ${categoryClass(element.category)} is-arriving`;
    piece.dataset.atomicNumber = String(element.atomicNumber);
    piece.setAttribute("aria-label", `${element.name}. Drag it to its spot, or tap its spot.`);
    const numberNode = piece.querySelector(".atomic-number");
    if (numberNode) numberNode.textContent = "";
    piece.querySelector(".symbol").textContent = element.symbol;
    const icon = piece.querySelector(".icon");
    const img = document.createElement("img");
    img.src = `icons/${String(element.atomicNumber).padStart(3, "0")}-${element.symbol}.webp`;
    img.alt = "";
    img.draggable = false;
    img.onerror = function () { this.onerror = null; this.remove(); };
    icon.replaceChildren(img);
    setTray(element.name, "Drag it to its spot, or tap its spot.");
    say(`Where does ${element.name} go?`);
    scheduleFit();
    piece.hidden = false;
    window.setTimeout(() => piece.classList.remove("is-arriving"), 360);
    const ask = () => {
      if (token !== flow || !state.active || document.hidden) return;
      speakLine(askId(element), `Where does ${element.name} go?`);
    };
    /* The hint is on screen for every piece. Say it once each time Place It starts
       a level, then the question. A tap during the hint stops it and is not followed
       by the question. The piece is already on screen, so this wait is not a lock. */
    const playHowThenAsk = () => {
      if (token !== flow || !state.active || document.hidden) return;
      if (state.heardHow) {
        ask();
        return;
      }
      state.heardHow = true;
      const mark = speakSerial;
      speakUiCapped(UI_HOW, HOW_CAP).then((why) => {
        if (why === "stopped" || speakSerial !== mark) return;
        ask();
      });
    };
    if (lead) {
      speakUiCapped(lead, 1200).then((why) => {
        if (why === "stopped" || token !== flow || !state.active || document.hidden) return;
        playHowThenAsk();
      });
    } else playHowThenAsk();
  }

  async function intro(token, lead) {
    const info = PLACE_LEVELS[state.level - 1];
    say(`Level ${state.level}: ${info.name}`);
    setTray(info.name, "A new level.");
    piece.hidden = true;
    state.offering = false;
    const leads = [];
    if (lead) leads.push(lead);
    leads.push(UI_FRESH);
    await speakLeads(leads);
    if (token !== flow || !state.active) return;
    /* Hiding the page stops the voice. Still hand the piece over, or the level sits
       with nothing to move. While the page is hidden, start no further line. */
    if (!document.hidden) {
      await capped(levelAudioId(state.level), LEVEL_LINES[state.level - 1], LINE_CAP);
      if (token !== flow || !state.active) return;
    }
    offer(token);
  }

  async function nextAfter(element, token, started) {
    await capped(element.audioId, element.fact, FACT_CAP);
    const remain = 650 - (performance.now() - started);
    if (remain > 0) await delay(remain);
    if (token !== flow || !state.active) return;
    state.advancing = false;
    offer(token);
  }

  async function celebrate(element, level, token) {
    await capped(element.audioId, element.fact, FACT_CAP);
    if (token !== flow || !state.active) return;
    if (level >= 12) {
      await capped("place-all-done", "You built the whole periodic table! All one hundred and eighteen.", LINE_CAP);
    } else {
      await capped("place-level-done", "Level done! Every one is in its place.", LINE_CAP);
    }
  }

  function showComplete(token, element) {
    const level = state.level;
    if (level < 12) state.unlocked = Math.max(state.unlocked, level + 1);
    state.offering = false;
    state.advancing = false;
    piece.hidden = true;
    again.hidden = false;
    nextBtn.hidden = level >= 12;
    if (level >= 12) {
      setTray("You built the whole periodic table!", "All one hundred and eighteen.");
      say("You built the whole periodic table!");
    } else {
      setTray(`Level ${level} done!`, "Every one is in its place.");
      say(`Level ${level} done!`);
    }
    saveProgress();
    syncLevels();
    if (element) {
      sfx.done();
      celebrate(element, level, token);
    }
  }

  function land(tile) {
    const element = current();
    if (!element) return;
    tile.classList.add("is-placed", "just-placed");
    window.setTimeout(() => tile.classList.remove("just-placed"), 700);
    state.placed.push(element.atomicNumber);
    state.misses = 0;
    state.offering = false;
    clearHelp();
    applyFace();
    saveProgress();
    sfx.yes();
    resetPiece(false);
    piece.hidden = true;
    say(`Yes! ${element.name} is number ${element.atomicNumber}.`);
    const token = flow;
    const started = performance.now();
    if (!current()) {
      showComplete(token, element);
      return;
    }
    state.advancing = true;
    nextAfter(element, token, started);
  }

  function hintRow(element) {
    for (const tile of tiles()) {
      if (tile.classList.contains("is-placed") || tile.classList.contains("place-hidden")) continue;
      if (tile.closest(".f-block.place-hide-f")) continue;
      const other = byNumber.get(Number(tile.dataset.atomicNumber));
      if (!other) continue;
      const same = element.series === "main"
        ? other.series === "main" && other.period === element.period
        : other.series === element.series;
      if (same) tile.classList.add("row-hint");
    }
  }

  /* A placed element beside the answer, and where the answer sits from it. */
  function placedNeighbour(element) {
    const find = (test) => elements.find(test);
    const candidates = element.series === "main" && element.group != null
      ? [
          [find((o) => o.series === "main" && o.period === element.period && o.group === element.group - 1), "just right of"],
          [find((o) => o.series === "main" && o.period === element.period && o.group === element.group + 1), "just left of"],
          [find((o) => o.series === "main" && o.group === element.group && o.period === element.period - 1), "just below"],
          [find((o) => o.series === "main" && o.group === element.group && o.period === element.period + 1), "just above"]
        ]
      : [
          [find((o) => o.series === element.series && o.atomicNumber === element.atomicNumber - 1), "just right of"],
          [find((o) => o.series === element.series && o.atomicNumber === element.atomicNumber + 1), "just left of"]
        ];
    const hit = candidates.find(([other]) => {
      if (!other) return false;
      const tile = tileFor(other.atomicNumber);
      return Boolean(tile && tile.classList.contains("is-placed"));
    });
    return hit ? { name: hit[0].name, where: hit[1] } : null;
  }

  function miss(tile) {
    const element = current();
    if (!element) return;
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
      const row = rowSpeech(element);
      hintRow(element);
      say(row.screen);
      speakLine(row.audioId, row.spoken);
    } else if (state.misses === 2) {
      let message = "Almost! Look for the gentle glow.";
      const neighbour = placedNeighbour(element);
      if (neighbour) message += ` It sits ${neighbour.where} ${neighbour.name}.`;
      say(message);
      if (target) target.classList.add("hint-glow");
      speakLine("place-glow", "Almost! Look for the gentle glow.");
    } else {
      say(`${element.name} goes in the glowing spot.`);
      if (target) {
        target.classList.remove("hint-glow");
        target.classList.add("hint-shown");
      }
      speakLine("place-show", "It goes in the glowing spot.");
    }
  }

  /* A tap on a slot, or a drop onto one: one decision point for both. */
  function answer(tile) {
    if (!state.active || !tile) return;
    if (tile.classList.contains("is-placed")) {
      const placed = byNumber.get(Number(tile.dataset.atomicNumber));
      if (placed) speakLine(placed.audioId, placed.fact);
      if (state.offering) resetPiece(true);
      return;
    }
    if (!state.offering || state.advancing) return;
    const element = current();
    if (!element) return;
    if (Number(tile.dataset.atomicNumber) === element.atomicNumber) land(tile);
    else miss(tile);
  }

  /* The slot under a point, nearest centre wins; empty space answers nothing.
     Hidden rows (display:none, or a closed f-block) are not slots. */
  function slotAt(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const tile of tiles()) {
      if (tile.classList.contains("place-hidden")) continue;
      if (tile.closest(".f-block.place-hide-f")) continue;
      const r = tile.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (x < r.left - SLACK || x > r.right + SLACK || y < r.top - SLACK || y > r.bottom + SLACK) continue;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestDist) { bestDist = d; best = tile; }
    }
    return best;
  }

  function onDown(event) {
    if (!state.active || !state.offering || state.drag || !current()) return;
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
  again.addEventListener("click", () => {
    leadId = UI_AGAIN;
    startLevel(state.level);
  });
  nextBtn.addEventListener("click", () => {
    if (state.level < 12) {
      leadId = UI_NEXT;
      startLevel(state.level + 1);
    }
  });

  const levelBar = document.createElement("div");
  levelBar.id = "place-levels";
  levelBar.className = "place-levels";
  levelBar.setAttribute("role", "group");
  levelBar.setAttribute("aria-label", "Level");
  const setPicker = document.querySelector(".set-picker");
  const controlStrip = document.querySelector(".control-strip");
  if (setPicker) setPicker.insertAdjacentElement("afterend", levelBar);
  else if (controlStrip) controlStrip.append(levelBar);
  for (let i = 0; i < PLACE_LEVELS.length; i += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "place-level";
    button.dataset.level = String(i + 1);
    button.textContent = String(i + 1);
    button.setAttribute("aria-label", `Level ${i + 1}: ${PLACE_LEVELS[i].name}`);
    button.addEventListener("click", () => {
      if (!state.active || button.disabled) return;
      startLevel(i + 1);
    });
    levelBar.append(button);
  }

  function syncLevels() {
    for (const button of levelBar.querySelectorAll(".place-level")) {
      const level = Number(button.dataset.level);
      const current = state.active && level === state.level;
      button.classList.toggle("is-current", current);
      button.disabled = level > state.unlocked;
      if (current) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
  }

  function loadProgress() {
    let unlocked = 1;
    let level = 1;
    let placed = [];
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        unlocked = clamp(Number(raw.unlocked), 1, 12);
        level = clamp(Number(raw.level), 1, unlocked);
        const allowed = new Set(queueFor(level).map((element) => element.atomicNumber));
        const seen = new Set();
        if (Array.isArray(raw.placed)) {
          for (const value of raw.placed) {
            const n = Number(value);
            if (!allowed.has(n) || seen.has(n)) continue;
            seen.add(n);
            placed.push(n);
          }
        }
      }
    } catch (_error) { /* private mode, or a value that is not JSON */ }
    return { unlocked, level, placed };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        unlocked: state.unlocked,
        level: state.level,
        placed: state.placed.slice()
      }));
    } catch (_error) { /* private mode */ }
  }

  function begin(token, withIntro) {
    const lead = takeLead();
    state.active = true;
    state.queue = queueFor(state.level);
    state.misses = 0;
    state.drag = null;
    state.offering = false;
    state.advancing = false;
    state.heardHow = false;
    resetPiece(false);
    piece.hidden = true;
    again.hidden = true;
    nextBtn.hidden = true;
    paint();
    syncLevels();
    saveProgress();
    if (state.queue.length && state.placed.length >= state.queue.length) {
      showComplete(token, null);
      if (lead) speakUiCapped(lead, 1200);
      return;
    }
    if (withIntro && state.placed.length === 0) intro(token, lead);
    else offer(token, lead);
  }

  function start(_setName, lead) {
    if (typeof lead === "string") leadId = lead;
    const saved = loadProgress();
    state.unlocked = saved.unlocked;
    state.level = saved.level;
    state.placed = saved.placed.slice();
    flow += 1;
    begin(flow, state.placed.length === 0);
  }

  function startLevel(n) {
    const level = clamp(Math.round(Number(n)), 1, 12);
    state.active = true;
    state.level = level;
    state.placed = [];
    flow += 1;
    begin(flow, true);
  }

  function stop() {
    flow += 1;
    state.active = false;
    leadId = null;
    if (window.PeriodicVoice && window.PeriodicVoice.stop) window.PeriodicVoice.stop();
    state.offering = false;
    state.advancing = false;
    state.drag = null;
    state.rowsShown = 7;
    clearHelp();
    resetPiece(false);
    piece.hidden = true;
    again.hidden = true;
    nextBtn.hidden = true;
    for (const tile of tiles()) {
      tile.classList.remove("is-placed", "just-placed", "wrong-gently", "place-hidden", "row-hint");
    }
    clearBoardChrome();
    restoreFace();
    syncLevels();
  }

  window.addEventListener("resize", () => { if (state.active) fitSpots(); });
  const zone = document.getElementById("periodic-zone");
  if (zone && window.ResizeObserver) {
    const observer = new ResizeObserver(() => { if (state.active) fitSpots(); });
    observer.observe(zone);
  }

  window.__periodicPlace = Object.freeze({
    start,
    stop,
    answer,
    startLevel,
    voiceLines,
    isActive() { return state.active; },
    getState() {
      const element = state.offering ? current() : null;
      return {
        active: state.active,
        level: state.level,
        unlocked: state.unlocked,
        total: state.queue.length,
        placed: state.placed.length,
        currentNumber: element ? element.atomicNumber : null,
        currentName: element ? element.name : null,
        misses: state.misses,
        offered: piece.hidden ? 0 : 1,
        rowsShown: state.rowsShown
      };
    }
  });
})();
