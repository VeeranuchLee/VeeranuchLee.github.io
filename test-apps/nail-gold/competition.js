(() => {
  'use strict';

  const rules = window.NailCompetitionRules;
  const editor = window.NailSalonCompetitionEditor;
  const { themes } = rules;
  const studio = document.querySelector('.app');
  const stage = document.querySelector('#competitionStage');
  const goalCard = document.querySelector('#competitionGoal');
  const entry = document.querySelector('#competitionEntry');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const testSlot = location.pathname.match(/\/test-apps\/([^/]+)/);
  const storageKey = 'ns_competition_v1' + (testSlot ? '@' + testSlot[1] : '');
  let storage;
  try { storage = window.localStorage; } catch (_) { /* Use visit-only rewards. */ }
  const rewards = rules.rewardsFor(storage, storageKey);
  const art = name => './assets/competition/' + name + '.webp';
  const stickerArt = name => './assets/stickers/' + name + '.webp';
  const icons = {
    star: '<path d="m24 3 6 13 15 2-11 11 3 16-13-8-14 8 3-16L2 18l15-2Z"/>',
    paw: '<ellipse cx="11" cy="19" rx="5" ry="7"/><ellipse cx="20" cy="10" rx="5" ry="7"/><ellipse cx="29" cy="10" rx="5" ry="7"/><ellipse cx="38" cy="19" rx="5" ry="7"/><path d="M11 34c0-5 8-13 13-13s13 8 13 13c0 11-8 5-13 5s-13 6-13-5Z"/>',
    snowflake: '<path d="M24 3v42M6 13l36 22M6 35l36-22M18 9l6 6 6-6m-12 30 6-6 6 6M8 22l9-2-2-9m18 26-2-9 9-2M8 26l9 2-2 9m18-26-2 9 9 2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    trophy: '<path d="M12 9H4v6c0 6 5 10 12 10m20-16h8v6c0 6-5 10-12 10" fill="none" stroke="currentColor" stroke-width="3"/><path d="M10 5h28l-2 12c-1 7-5 12-10 13v8h8l3 6H11l3-6h8v-8c-5-1-9-6-10-13Z" stroke="currentColor" stroke-width="2"/>',
    nail: '<path d="M10 42C7 34 8 15 12 8c5-7 19-7 24 0 4 7 5 26 2 34-9-3-19-3-28 0Z"/><path d="M15 29c-1-6 0-13 2-16" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="3"/>'
  };

  let screen = 'salon';
  let theme;
  let lastGoals;
  let revealTimer;
  let pendingTitle = '';
  const lines = new Map();
  const voice = window.NailSalonVoice;
  let tappedLabel;
  // Luma's lines are pre-rendered offline (narration/competition-lines.json, AUDIO-DIRECTION.md);
  // the bubble always shows the same words, so a missing clip only loses the sound.
  const linesReady = fetch('./narration/competition-lines.json')
    .then(response => {
      if (!response.ok) return;
      return response.json();
    })
    .then(manifest => (manifest?.lines || manifest)?.forEach(({ id, text }) => lines.set(id, text)))
    .catch(() => {});

  function make(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    if (tag === 'h1' || className === 'competition-contender-name' || className === 'competition-clap' ||
        className === 'competition-new-polish' || className === 'competition-bubble') {
      node.addEventListener('click', () => voice.say(node.textContent));
    }
    return node;
  }

  function image(src, className) {
    const node = make('img', className);
    node.alt = '';
    node.src = src;
    return node;
  }

  function icon(name) {
    const wrapper = make('span', 'competition-icon');
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.innerHTML = '<svg viewBox="0 0 48 48" focusable="false">' + icons[name] + '</svg>';
    return wrapper;
  }

  function button(label, action, className = 'competition-button') {
    const node = make('button', className, label);
    node.type = 'button';
    node.addEventListener('click', event => {
      tappedLabel = label;
      action(event);
      if (tappedLabel) voice.say(tappedLabel);
      tappedLabel = null;
    });
    return node;
  }

  function speech(bubble, id, fallback) {
    bubble.textContent = lines.get(id) || fallback;
    if (!lines.has(id)) {
      linesReady.then(() => {
        if (bubble.isConnected && bubble.textContent === fallback) bubble.textContent = lines.get(id) || fallback;
      });
    }
  }

  function runVoice(steps) {
    let index = 0;
    (function next() {
      if (index >= steps.length) return;
      steps[index++](next);
    })();
  }
  function speak(id, extra) {
    // One line at a time: the tapped label, then the new screen's title, then Luma, then one new sentence.
    const label = tappedLabel;
    tappedLabel = null;
    const title = pendingTitle;
    pendingTitle = '';
    const steps = [];
    const heard = Object.create(null);
    function addText(text) {
      if (!text || heard[text]) return;
      heard[text] = true;
      steps.push(done => voice.say(text, done));
    }
    addText(label);
    addText(title);
    if (id) steps.push(done => voice.play('./assets/voice/competition/' + id + '.m4a', done));
    addText(extra);
    runVoice(steps);
  }

  function luma(id, fallback, className = '') {
    const line = make('div', 'competition-luma ' + className);
    const bubble = make('p', 'competition-bubble');
    bubble.setAttribute('role', 'status');
    let lineId = id;
    const replay = button('', () => speak(lineId), 'competition-portrait');
    replay.setAttribute('aria-label', 'Hear Luma again');
    replay.append(image(art('judge-luma')));
    line.append(replay, bubble);
    function update(nextId, text) {
      lineId = nextId;
      speech(bubble, nextId, text);
    }
    update(id, fallback);
    return { line, update };
  }

  function changeScreen(next) {
    clearTimeout(revealTimer);
    voice.stop();
    pendingTitle = '';
    screen = next;
    const design = next === 'design';
    const inSalon = design || next === 'salon';
    studio.hidden = !inSalon;
    studio.classList.toggle('competition-design', design);
    goalCard.hidden = !design;
    stage.hidden = inSalon;
    stage.replaceChildren();
    stage.classList.remove('competition-celebrate');
    stage.dataset.screen = next;
    window.scrollTo(0, 0);
    entry.querySelector('small').textContent = design ? 'Back' : 'Show';
    entry.setAttribute('aria-label', design ? 'Back to Nail Show themes' : 'Enter the Nail Show');
  }

  function stagePage(title, back, backLabel) {
    pendingTitle = title;
    const header = make('header', 'competition-header');
    const heading = make('h1', '', title);
    heading.tabIndex = -1;
    header.append(button(backLabel, back, 'competition-button competition-back'), heading);
    const body = make('div', 'competition-body');
    stage.append(header, body);
    heading.focus({ preventScroll: true });
    return { body, heading };
  }

  function actions(...buttons) {
    const row = make('div', 'competition-actions');
    row.append(...buttons);
    return row;
  }

  function trophy(item, earned) {
    const cup = make('span', 'competition-trophy' + (earned ? ' earned' : ''));
    cup.setAttribute('aria-hidden', 'true');
    cup.style.setProperty('--trophy-colour', item.prize);
    cup.append(icon('trophy'));
    const emblem = icons[item.emblem] ? icon(item.emblem) : image(stickerArt(item.emblem));
    emblem.classList.add('competition-emblem');
    cup.append(emblem);
    return cup;
  }

  function syncPolish() {
    editor.setPrizePolishes(themes.filter(item => rewards.has(item.id, 'polish')));
  }

  function hello() {
    changeScreen('hello');
    const { body } = stagePage('Nail Show', leaveShow, 'Salon');
    const greeting = luma('hello', 'Let’s make nails for the show.', 'competition-greeting');
    const start = button('Start', picker, 'competition-button primary');
    const shelf = button('Prize shelf', () => showShelf(hello));
    start.prepend(icon('nail'));
    shelf.prepend(icon('trophy'));
    body.append(greeting.line, actions(start, shelf));
    speak('hello');
  }

  function leaveShow() {
    changeScreen('salon');
    editor.refreshHand();
    entry.focus();
  }

  function picker() {
    changeScreen('picker');
    const { body } = stagePage('Pick a theme', hello, 'Nail Show');
    const row = make('div', 'competition-theme-row');
    const previous = button('Earlier', () => scrollThemes(-1));
    const next = button('More', () => scrollThemes(1));
    function scrollThemes(direction) {
      row.scrollBy({ left: direction * row.clientWidth * .78, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
    function syncArrows() {
      previous.disabled = row.scrollLeft < 2;
      next.disabled = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    }
    for (const item of themes) {
      const won = rewards.has(item.id, 'trophy');
      const card = button('', () => design(item), 'competition-theme');
      card.setAttribute('aria-label', item.name + (won ? ', trophy earned' : ', trophy to collect'));
      card.append(image(art('theme-' + item.id)), make('strong', '', item.name), trophy(item, won));
      row.append(card);
    }
    row.addEventListener('scroll', syncArrows, { passive: true });
    const prompt = luma('pick-theme', 'Which picture shall we make?');
    body.append(prompt.line, row, actions(previous, button('Prize shelf', () => showShelf(picker)), next));
    requestAnimationFrame(syncArrows);
    speak('pick-theme');
  }

  function showShelf(back) {
    changeScreen('shelf');
    const { body } = stagePage('Prize shelf', back, 'Back');
    const judge = luma('prize-shelf', 'Here’s your prize shelf.');
    const slots = make('div', 'competition-shelf');
    for (const item of themes) {
      const won = rewards.has(item.id, 'trophy');
      const hasPearl = rewards.has(item.id, 'pearl');
      const slot = button('', () => {
        judge.update('theme-' + item.id, item.name);
        speak('theme-' + item.id);
      }, 'competition-shelf-slot');
      slot.disabled = !won && !hasPearl;
      slot.setAttribute('aria-label', item.name + (won ? ', trophy earned' : ', empty trophy slot') +
        (hasPearl ? ', pearl earned' : ''));
      slot.append(trophy(item, won), make('strong', '', item.name));
      if (hasPearl) slot.append(make('span', 'competition-pearl'));
      slots.append(slot);
    }
    body.append(judge.line, slots);
    speak('prize-shelf');
  }

  const goalKeys = ['colour', 'sticker', 'hand'];

  function goalLabels(item) {
    return {
      colour: item.colourCount ? item.colourCount + ' different colours from the card' : 'A colour from the card',
      sticker: item.id === 'snow' ? 'A cloud or pearl, and glitter or shimmer' :
        item.id === 'rainbow' ? 'A rainbow sticker or rainbow pattern' : 'A ' + item.name + ' sticker',
      hand: 'Paint all five nails'
    };
  }

  function goalList(item, result) {
    const row = make('ul', 'competition-goals');
    const labels = goalLabels(item);
    for (const key of goalKeys) {
      const tile = make('li', 'competition-goal-icon');
      tile.dataset.goal = key;
      const pictures = make('div', 'competition-goal-pictures');
      pictures.setAttribute('aria-hidden', 'true');
      if (key === 'colour') {
        for (const colour of item.colours) {
          const dot = make('i', 'competition-dot');
          dot.style.setProperty('--dot', colour);
          pictures.append(dot);
        }
        if (item.colourCount) pictures.append(make('b', 'competition-count', String(item.colourCount)));
      } else if (key === 'sticker') {
        for (const id of item.stickers.slice(0, 3)) pictures.append(image(stickerArt(id)));
        if (item.id === 'snow') {
          pictures.append(image('./assets/icons/gem-pearl.webp'), make('b', '', '+'),
            image('./assets/icons/finish-glitter.webp'));
        }
      } else {
        pictures.append(icon('star'));
      }
      const mark = make('span', 'competition-goal-mark');
      mark.setAttribute('aria-hidden', 'true');
      const caption = make('span', 'competition-sr-only');
      tile.append(pictures, mark, caption);
      row.append(tile);
      paintGoal(tile, labels[key], !!result.goals[key], false);
    }
    return row;
  }

  function paintGoal(tile, label, met, animate) {
    tile.classList.toggle('met', met);
    tile.classList.toggle('goal-pop', animate && met);
    tile.querySelector('.competition-sr-only').textContent = label + (met ? ', complete' : ', open');
  }

  function currentGoals() {
    return rules.judge(theme, editor.snapshot().nails);
  }

  function design(item, retry = false) {
    theme = item;
    changeScreen('design');
    lastGoals = currentGoals().goals;
    const title = make('h2', 'competition-goal-title', item.name);
    const replay = button('', () => speak('theme-' + item.id), 'competition-goal-replay');
    replay.setAttribute('aria-label', 'Hear the ' + item.name + ' theme again');
    replay.append(image(art('theme-' + item.id)));
    const speechBubble = make('p', 'competition-bubble competition-theme-line');
    const labels = goalLabels(item);
    speech(speechBubble, 'theme-' + item.id, labels.colour + ' and ' + labels.sticker.toLowerCase() + '.');
    const checklist = goalList(item, { goals: lastGoals });
    checklist.setAttribute('aria-live', 'polite');
    const ready = button('I’m ready', reveal, 'competition-button primary competition-ready');
    goalCard.replaceChildren(title, replay, speechBubble, checklist, ready);
    if (!retry) editor.openPolish();
    editor.refreshHand();
    replay.focus({ preventScroll: true });
    speak('theme-' + item.id);
  }

  document.addEventListener('nail-design-change', () => {
    if (screen !== 'design') return;
    const { goals } = currentGoals();
    const labels = goalLabels(theme);
    let gained = false;
    for (const key of goalKeys) {
      if (goals[key] === lastGoals[key]) continue;
      paintGoal(goalCard.querySelector('[data-goal="' + key + '"]'), labels[key], goals[key], true);
      gained ||= goals[key];
    }
    lastGoals = goals;
    if (gained) editor.chime();
  });

  function contender(name, hand, result, isPip) {
    const panel = make('div', 'competition-contender');
    const title = make('h2', 'competition-contender-name', name);
    if (isPip) title.prepend(image(art('rival-pip'), 'competition-pip'));
    panel.append(title, hand, goalList(theme, result));
    return panel;
  }

  function reveal() {
    const childDesign = editor.snapshot();
    const pipDesign = rules.rivalDesign(theme);
    const child = rules.judge(theme, childDesign.nails);
    const pip = rules.judge(theme, pipDesign.nails);
    changeScreen('reveal');
    const { body, heading } = stagePage(theme.name + ' show', () => design(theme, true), 'My nails');
    speak();
    const hands = make('div', 'competition-contenders');
    const childHand = editor.showHand(childDesign, 'Your nails', 'show-child-');
    const childPanel = contender('Your nails', childHand, child, false);
    const pipPanel = contender('Pip', editor.showHand(pipDesign, 'Pip’s nails', 'show-pip-'), pip, true);
    hands.append(childPanel, pipPanel);
    const clap = make('p', 'competition-clap', 'Pip claps for you!');
    const footer = make('div', 'competition-reveal-footer');
    const curtain = button('Tap to peek', finishReveal, 'competition-curtain');
    pipPanel.append(curtain);
    body.append(hands, footer);
    curtain.focus({ preventScroll: true });
    editor.chime(reducedMotion.matches ? [440, 523] : [349, 415, 494, 587], .18);
    revealTimer = setTimeout(finishReveal, reducedMotion.matches ? 250 : 1650);

    function finishReveal(event) {
      if (screen !== 'reveal') return;
      clearTimeout(revealTimer);
      screen = 'result';
      stage.dataset.screen = 'result';
      const hadFocus = document.activeElement === curtain;
      if (reducedMotion.matches) curtain.remove();
      else {
        curtain.disabled = true;
        curtain.setAttribute('aria-hidden', 'true');
        curtain.classList.add('opening');
        curtain.addEventListener('animationend', () => curtain.remove(), { once: true });
      }
      if (hadFocus) heading.focus({ preventScroll: true });
      const outcome = rules.compare(child, pip);
      pipPanel.classList.add('competition-clapping');
      for (const tile of hands.querySelectorAll('.met')) tile.classList.add('goal-pop');
      if (outcome === 'encourage') {
        const [id, fallback] = missingLine(child);
        footer.append(luma(id, fallback).line, clap, actions(
          button('Try again', () => design(theme, true), 'competition-button primary'),
          button('Still show this', () => collectPrize(child, pip, childHand))
        ));
        if (event) speak(id, 'Pip claps for you!');
      } else {
        const [id, fallback] = outcome === 'ahead' ? ['every-picture', 'You lit up every picture!'] :
          ['both-did-it', 'You both did it!'];
        footer.append(luma(id, fallback).line, clap,
          actions(button('See your prize', () => collectPrize(child, pip, childHand), 'competition-button primary')));
        if (event) speak(id, 'Pip claps for you!');
      }
    }
  }

  function missingLine(result) {
    if (!result.goals.sticker) {
      return theme.id === 'snow' && result.motif
        ? ['so-close-snow-sparkle', 'Add glitter or shimmer to make the snow sparkle.']
        : ['so-close-' + theme.id + '-sticker', 'Try a decoration from the card.'];
    }
    if (!result.goals.colour) return ['so-close-' + theme.id + '-colour', 'Try a colour from the card.'];
    return ['so-close-hand', 'Paint all five nails to light up the star.'];
  }

  function collectPrize(child, pip, childHand) {
    const award = rewards.award(theme.id, child, pip);
    syncPolish();
    showPrize(award, childHand, true);
  }

  function showPrize(award, childHand, celebrate = false) {
    changeScreen('prize');
    stage.classList.toggle('competition-celebrate', celebrate);
    const { body } = stagePage('Show prizes', leaveShow, 'Salon');
    const line = award.trophy ? ['this-one-is-yours', 'This one is yours!'] :
      award.pearl ? ['prize-pearl', 'A pearl for your shelf!'] : ['thank-you', 'Thank you for showing us your nails!'];
    const spokenPrize = award.polish ? theme.name + ' polish is in your tray!' :
      (!award.trophy && !award.pearl ? 'Your ' + theme.name + ' pearl is on the shelf' : '');
    const judge = luma(...line);
    const display = make('div', 'competition-prize-display');
    if (award.trophy) {
      for (const name of ['Your trophy', 'Pip’s trophy']) {
        const stand = make('div', 'competition-prize-stand');
        stand.append(trophy(theme, true), make('strong', '', name));
        display.append(stand);
      }
    } else {
      const stand = make('div', 'competition-prize-stand');
      stand.append(make('span', 'competition-pearl'), make('strong', '', award.pearl ? theme.name + ' pearl' : 'Your ' + theme.name + ' pearl is on the shelf'));
      display.append(stand);
    }
    for (const stand of display.children) {
      stand.addEventListener('click', () => voice.say(stand.querySelector('strong').textContent));
    }
    const status = make('p', 'competition-photo-status');
    status.setAttribute('role', 'status');
    const photo = button('Take photo', async () => {
      photo.disabled = true;
      try { await window.NailSalonPhoto.takePhoto(message => { status.textContent = message; if (status.isConnected) voice.say(message); }, childHand); }
      finally { photo.disabled = false; }
    });
    body.append(judge.line, display);
    if (award.polish) {
      const polish = make('p', 'competition-new-polish', theme.name + ' polish is in your tray!');
      const swatch = make('i', 'competition-dot');
      swatch.style.setProperty('--dot', theme.prize);
      polish.prepend(swatch);
      body.append(polish);
    }
    body.append(actions(photo, button('Play again', () => design(theme), 'competition-button primary'),
      button('Pick another', picker), button('Prize shelf', () => showShelf(() => showPrize(award, childHand)))), status);
    if (celebrate && (award.trophy || award.pearl)) editor.chime([523, 659, 784], .13);
    speak(line[0], spokenPrize);
  }

  entry.addEventListener('click', () => {
    if (screen === 'design') picker();
    else hello();
  });
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(storageKey + ':') && event.newValue === '1') syncPolish();
  });
  syncPolish();
})();
