(() => {
  "use strict";

  const { LEVELS, WORLDS, TILE, STEP, Game, Art, Sound, portrait, clamp } = Dewskip;
  const $ = id => document.getElementById(id);
  const screens = { title: $("title-screen"), select: $("select-screen"), game: $("game-screen") };
  const field = $("field");
  const controls = $("controls");
  const pad = {};
  for (const button of controls.querySelectorAll("[data-key]")) pad[button.dataset.key] = button;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const STORAGE = "childrenGames.dewskip.v1";
  const sound = new Sound();
  const art = new Art(field);

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE)) || {};
      return {
        sound: saved.sound !== false,
        music: saved.music !== false,
        mirror: saved.mirror === true,
        levels: LEVELS.map((level, index) => {
          const record = saved.levels?.[index];
          return {
            got: Number.isInteger(record?.got) ? clamp(record.got, 0, level.sweets.length) : 0,
            cleared: record?.cleared === true,
          };
        }),
      };
    } catch (_) {
      return { sound: true, music: true, mirror: false, levels: LEVELS.map(() => ({ got: 0, cleared: false })) };
    }
  }

  const progress = load();

  function save() {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(progress));
    } catch (_) {
      // A blocked store leaves progress available for this visit.
    }
  }

  function saveRun(cleared = false) {
    if (!game) return;
    const record = progress.levels[current];
    if (!cleared && game.count <= record.got) return;
    record.got = Math.max(record.got, game.count);
    if (cleared) record.cleared = true;
    save();
  }

  const voiceClips = {
    "Play this way": "play-this-way-c1ac35",
    "Back to Meadow": "back-to-meadow-7058d0",
    "Restart level": "restart-level-f3ad86",
    "Music on": "music-on-7f19ae",
    "Mirror controls off": "mirror-controls-off-d545e1",
    "Level select": "level-select-469605",
  };
  let voice = null;

  function stopVoice() {
    if (voice) voice.pause();
    voice = null;
  }

  function speakLabel(button) {
    stopVoice();
    const clip = voiceClips[button.textContent.trim()];
    if (!clip || !sound.enabled || document.hidden) return;
    try {
      voice = new Audio("assets/voice/v1218/" + clip + ".m4a");
      const playing = voice.play();
      if (playing) playing.catch(() => {});
    } catch (_) {
      // A missing or blocked clip leaves the button usable.
    }
  }

  function applySettings() {
    sound.enabled = progress.sound;
    sound.musicEnabled = progress.music;
    sound.sync();
    controls.classList.toggle("mirror", progress.mirror);
    for (const button of document.querySelectorAll("[data-setting]")) {
      const kind = button.dataset.setting;
      const value = progress[kind];
      const name = kind === "sound" ? "Sound" : kind === "music" ? "Music" : "Mirror controls";
      button.textContent = name + (value ? " on" : " off");
      button.setAttribute("aria-pressed", String(value));
    }
  }

  const playKeys = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    Space: "jump", KeyZ: "jump", ArrowUp: "jump", KeyW: "jump", KeyX: "zap",
  };
  const pointers = new Map();
  const keys = new Set();
  const held = { left: false, right: false, jump: false, zap: false };
  const input = { axis: 0, jump: false, hold: false, zap: false };
  let pendingJump = false;
  let pendingZap = false;
  let latestRun = 1;
  let pointerPress = -1000;
  let view = "title";
  let mode = "menu";
  let game = null;
  let current = 0;
  let raf = 0;
  let lastFrame = 0;
  let bank = 0;
  let hintUntil = 0;
  let currentSign = -1;
  let currentHint = "";
  let boostStep = -1;

  function hasDirection(action) {
    for (const code of keys) if (playKeys[code] === action) return true;
    for (const pointer of pointers.values()) if (pointer.action === action) return true;
    return false;
  }

  function refreshInput() {
    const left = hasDirection("left");
    const right = hasDirection("right");
    const jump = hasDirection("jump");
    const zap = hasDirection("zap");
    if (left && !held.left) {
      latestRun = -1;
      sound.play("press");
    }
    if (right && !held.right) {
      latestRun = 1;
      sound.play("press");
    }
    if (jump && !held.jump) {
      pendingJump = true;
      sound.play("press");
    }
    if (zap && !held.zap) {
      pendingZap = true;
      sound.play("press");
    }
    held.left = left;
    held.right = right;
    held.jump = jump;
    held.zap = zap;
    pad.left.classList.toggle("down", left);
    pad.right.classList.toggle("down", right);
    pad.jump.classList.toggle("down", jump);
    pad.zap.classList.toggle("down", zap);
  }

  function clearInput() {
    for (const [id, pointer] of pointers) {
      if (pointer.button.hasPointerCapture(id)) pointer.button.releasePointerCapture(id);
    }
    pointers.clear();
    keys.clear();
    refreshInput();
    pendingJump = pendingZap = false;
  }

  controls.addEventListener("pointerdown", event => {
    const button = event.target.closest("[data-key]");
    if (!button || mode !== "playing" || event.button !== 0) return;
    pointerPress = performance.now();
    sound.unlock();
    const action = button.dataset.key;
    pointers.set(event.pointerId, { action, button, run: action === "left" || action === "right" });
    try {
      button.setPointerCapture(event.pointerId);
    } catch (_) {
      // A pointer that has already gone cannot be captured; its up event still clears it.
    }
    refreshInput();
  });

  controls.addEventListener("pointermove", event => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer?.run) return;
    const rect = $("run-controls").getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    const inside = x >= rect.left - 22 && x <= rect.right + 22 && y >= rect.top - 36 && y <= rect.bottom + 32;
    const action = inside ? (x < rect.left + rect.width / 2 ? "left" : "right") : "";
    if (action !== pointer.action) {
      pointer.action = action;
      refreshInput();
    }
  });

  function endPointer(event) {
    if (pointers.delete(event.pointerId)) refreshInput();
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) controls.addEventListener(name, endPointer);

  // Assistive activation can tap a button without a pointer sequence.
  controls.addEventListener("click", event => {
    if (mode !== "playing" || event.detail || performance.now() - pointerPress < 450) return;
    const action = event.target.closest("[data-key]")?.dataset.key;
    if (action !== "jump" && action !== "zap") return;
    sound.unlock();
    if (action === "jump") pendingJump = true;
    if (action === "zap") pendingZap = true;
  });

  function keyboard(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || view !== "game") return;
    if ((event.code === "Escape" || event.code === "KeyP") && !event.repeat) {
      if (mode === "playing") pause();
      else if (mode === "paused") resume();
      else if (mode === "finished" && event.code === "Escape") show("select");
      event.preventDefault();
      return;
    }
    if (mode !== "playing" || !playKeys[event.code]) return;
    event.preventDefault();
    if (!keys.has(event.code)) {
      sound.unlock();
      keys.add(event.code);
      refreshInput();
    }
  }

  window.addEventListener("keydown", keyboard);
  window.addEventListener("keyup", event => {
    if (keys.delete(event.code)) refreshInput();
  });
  window.addEventListener("blur", () => {
    if (mode === "playing") pause(false);
    else clearInput();
  });
  window.addEventListener("pagehide", stopVoice);
  window.addEventListener("pagehide", () => saveRun());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopVoice();
    if (document.hidden && mode === "playing") pause(false);
    sound.sync();
  });

  function unlocked(index) {
    return index === 0 || progress.levels.slice(0, index).every(level => level.cleared);
  }

  function refreshMenu() {
    $("levels").replaceChildren();
    let complete = true;
    LEVELS.forEach((level, index) => {
      const record = progress.levels[index];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "level-card";
      button.disabled = !unlocked(index);
      const number = document.createElement("span");
      number.className = "level-number";
      number.textContent = index + 1;
      const name = document.createElement("span");
      name.className = "level-name";
      name.textContent = level.name;
      const description = document.createElement("span");
      description.className = "level-result";
      description.textContent = button.disabled ? "Locked"
        : `${Math.floor(record.got * 100 / level.sweets.length)}% sweets`;
      button.append(number, name, description);
      button.addEventListener("click", () => start(index));
      $("levels").append(button);
      if (record.got !== level.sweets.length) complete = false;
    });
    $("world-flower").textContent = complete ? "Meadow flower in full bloom!"
      : "Find every sweet to bloom the Meadow flower.";
  }

  function show(screen, focus = true) {
    view = screen;
    for (const name of Object.keys(screens)) screens[name].hidden = name !== screen;
    $("leave-app").hidden = screen !== "title";
    $("back").hidden = screen === "title";
    $("back").setAttribute("aria-label", screen === "select" ? "Back to title" : "Back to level select");
    if (screen !== "game") {
      saveRun();
      mode = "menu";
      clearInput();
      game = null;
      stopLoop();
      if (screen === "select") {
        refreshMenu();
        if (focus) $("select-title").focus({ preventScroll: true });
      } else if (focus) {
        $("play").focus({ preventScroll: true });
      }
    }
  }

  // A portrait touch screen gets one friendly prompt to turn sideways.
  // "Play this way" keeps the narrower view for the rest of the visit.
  let turnDismissed = false;
  function wantsTurn() {
    const touch = navigator.maxTouchPoints > 0 || window.matchMedia("(pointer: coarse)").matches;
    return touch && window.innerHeight > window.innerWidth * 1.05 && !turnDismissed;
  }

  function checkTurn() {
    if (view !== "game") return;
    if (mode === "playing" && wantsTurn()) {
      mode = "turn";
      saveRun();
      clearInput();
      stopLoop();
      overlays();
      $("turn-ok").focus({ preventScroll: true });
    } else if (mode === "turn" && !wantsTurn()) {
      mode = "playing";
      overlays();
      field.focus({ preventScroll: true });
      startLoop();
    }
  }

  function overlays() {
    $("turn-screen").hidden = mode !== "turn";
    $("pause-screen").hidden = mode !== "paused";
    $("finish-screen").hidden = mode !== "finished";
    $("pause").hidden = mode !== "playing";
    controls.hidden = mode !== "playing";
    $("back").hidden = mode === "paused" || mode === "finished";
  }

  $("turn-ok").addEventListener("click", () => {
    speakLabel($("turn-ok"));
    turnDismissed = true;
    sound.unlock();
    checkTurn();
  });

  function start(index) {
    if (!unlocked(index)) return;
    sound.unlock();
    saveRun();
    clearInput();
    current = index;
    game = new Game(LEVELS[index], onEvent);
    mode = "playing";
    show("game");
    overlays();
    hintUntil = 0;
    currentSign = -1;
    currentHint = "";
    boostStep = -1;
    $("hint").hidden = true;
    $("live").textContent = game.level.name + ". " + game.level.goal + ".";
    updateHud();
    resize();
    field.focus({ preventScroll: true });
    sound.note = 0;
    sound.next = 0;
    startLoop();
    checkTurn();
  }

  function pause(focus = true) {
    if (mode !== "playing") return;
    mode = "paused";
    saveRun();
    clearInput();
    stopLoop();
    overlays();
    if (focus) $("resume").focus({ preventScroll: true });
  }

  function resume() {
    if (mode !== "paused") return;
    sound.unlock();
    mode = "playing";
    overlays();
    field.focus({ preventScroll: true });
    startLoop();
  }

  function finish() {
    mode = "finished";
    saveRun(true);
    $("finish-title").textContent = game.humm ? "Humm is resting!" : "Gate cleared!";
    $("finish-summary").textContent = `${game.count} of ${game.sweets.length} sweets found.`;
    $("next").textContent = current < LEVELS.length - 1 ? "Next level" : "Back to Meadow";
    clearInput();
    stopLoop();
    overlays();
    $("next").focus({ preventScroll: true });
  }

  function announce(message, seconds = 2.45) {
    currentHint = message;
    $("hint").textContent = message;
    $("hint").hidden = false;
    $("live").textContent = message;
    hintUntil = game.time + seconds;
  }

  const messages = {
    pit: "A blossom will lift you back!",
    rest: "Back to your checkpoint flower",
    checkpoint: "Checkpoint bloomed · hearts full",
    target: "Nice puff!",
    shield: "Your dew cloak caught the bump",
    gate: "The sweet gate is open!",
  };

  function onEvent(name, value) {
    sound.play(name, value);
    if (name === "sweet" || name === "checkpoint" || name === "hurt"
        || name === "gate" || name === "drum" || name === "respawn") updateHud();
    if (messages[name]) announce(messages[name]);
    if (name === "boost") announce(value);
    if (name === "drum") announce(value === 3 ? "Humm takes a sleepy breath" : `${value} of 3 drum flowers quiet`);
    if (name === "closed") {
      const need = game.level.gate - game.main;
      announce(need > 0 ? `Gather ${need} more trail ${need === 1 ? "sweet" : "sweets"} to open the gate`
        : "Land on the drum flowers to help Humm rest.", 4);
    }
    if (name === "finish") finish();
  }

  const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C8 17 2 14 2 8 2 3 9 2 12 7c3-5 10-4 10 1 0 6-6 9-10 13Z" stroke="#985174" stroke-width="1.2" fill="FILL"/><path d="M5 8c.2-1.2 1-2 2.3-2.2" fill="none" stroke="#fff0e3" stroke-linecap="round" stroke-width="1.4"/></svg>';

  function updateHud() {
    $("hearts").innerHTML = heart.replace("FILL", game.hearts >= 1 ? "#e17e9a" : "#f5e5df")
      + heart.replace("FILL", game.hearts >= 2 ? "#e17e9a" : "#f5e5df")
      + heart.replace("FILL", game.hearts >= 3 ? "#e17e9a" : "#f5e5df");
    $("hearts").setAttribute("aria-label", `${game.hearts} ${game.hearts === 1 ? "heart" : "hearts"}`);
    $("sweets").textContent = `${game.count}/${game.sweets.length} sweets`;
    $("gate").dataset.open = String(game.open);
    $("gate").textContent = game.open ? "Gate open" : `Gate ${Math.min(game.main, game.level.gate)}/${game.level.gate}`;
    $("drums").hidden = !game.humm || Math.abs(game.p.x - game.humm.x) > TILE * 24;
    $("drums").textContent = `${game.rhythm}/3 drums`;
    $("boost").hidden = true;
  }

  function updatePrompts() {
    const p = game.p;
    if (game.humm) $("drums").hidden = Math.abs(p.x - game.humm.x) > TILE * 24;
    const petal = Math.ceil(p.boostTime * 5);
    if (petal !== boostStep || (petal > 0 && $("boost").hidden)) {
      boostStep = petal;
      $("boost").hidden = !petal;
      if (petal) {
        $("boost").style.setProperty("--petal", `${petal * 2.5}%`);
        $("boost").textContent = `✿ ${Math.ceil(p.boostTime)}s`;
      }
    }
    if (game.time < hintUntil) return;
    let nearby = -1;
    let minDistance = 4.4 * TILE;
    for (let i = 0; i < game.level.signs.length; i++) {
      const [x, y] = game.level.signs[i];
      const distance = Math.abs(p.x - (x + 0.5) * TILE);
      if (distance < minDistance && Math.abs(p.y - y * TILE) < TILE * 4) {
        nearby = i;
        minDistance = distance;
      }
    }
    if (nearby === -1) {
      $("hint").hidden = true;
      currentSign = -1;
      return;
    }
    const message = game.level.signs[nearby][2];
    if (currentSign !== nearby || currentHint !== message) {
      $("hint").textContent = message;
      $("hint").hidden = false;
      if (currentSign !== nearby) $("live").textContent = message;
      currentSign = nearby;
      currentHint = message;
    }
  }

  function resize() {
    checkTurn();
    if (!game || !art.resize()) return;
    game.resize(art.width, art.height);
    art.draw(game, 1, motion.matches);
  }

  function startLoop() {
    lastFrame = 0;
    bank = 0;
    sound.playing = true;
    sound.sync();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    sound.playing = false;
    sound.sync();
  }

  function frame(now) {
    raf = 0;
    if (mode !== "playing" || !game) return;
    if (lastFrame) bank += Math.min((now - lastFrame) / 1000, 0.10);
    lastFrame = now;
    while (bank >= STEP && mode === "playing") {
      input.axis = held.left && held.right ? latestRun : held.left ? -1 : held.right ? 1 : 0;
      input.jump = pendingJump;
      input.zap = pendingZap;
      input.hold = held.jump;
      pendingJump = pendingZap = false;
      game.step(input);
      bank -= STEP;
    }
    art.draw(game, bank / STEP, motion.matches);
    if (mode === "playing") {
      updatePrompts();
      sound.tick();
      raf = requestAnimationFrame(frame);
    }
  }

  $("back").addEventListener("click", () => show(view === "game" ? "select" : "title"));
  $("play").addEventListener("click", () => {
    sound.unlock();
    sound.play("press");
    show("select");
  });
  $("pause").addEventListener("click", () => pause());
  $("resume").addEventListener("click", resume);
  $("restart").addEventListener("click", () => {
    speakLabel($("restart"));
    start(current);
  });
  $("replay").addEventListener("click", () => start(current));
  $("next").addEventListener("click", () => {
    speakLabel($("next"));
    if (current + 1 < LEVELS.length) start(current + 1);
    else show("select");
  });
  for (const id of ["select-from-finish", "select-from-pause"]) {
    $(id).addEventListener("click", () => {
      speakLabel($(id));
      show("select");
    });
  }

  // Keep keyboard focus within the open game menu.
  for (const id of ["pause-screen", "finish-screen", "turn-screen"]) {
    $(id).addEventListener("keydown", event => {
      if (event.key !== "Tab") return;
      const buttons = $(id).querySelectorAll("button");
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  for (const button of document.querySelectorAll("[data-setting]")) {
    button.addEventListener("click", () => {
      const kind = button.dataset.setting;
      progress[kind] = !progress[kind];
      applySettings();
      speakLabel(button);
      sound.unlock();
      sound.play("press");
      save();
    });
  }

  for (const [name, slug] of WORLDS.slice(1)) {
    const card = document.createElement("div");
    card.className = "world-card";
    card.style.setProperty("--world", `url("./assets/bg/bg-${slug}.webp")`);
    const label = document.createElement("span");
    label.textContent = name;
    const status = document.createElement("small");
    status.textContent = "Coming soon";
    card.append(label, status);
    $("worlds").append(card);
  }

  portrait($("portrait"));
  applySettings();
  window.addEventListener("resize", resize, { passive: true });
  if (motion.addEventListener) motion.addEventListener("change", resize);
})();
