/* Writing Book — screens and flow.
 *
 * The loop from CONCEPT.md §30:
 *
 *   pick a page → see the picture → hear the word → write it or spell it →
 *   gentle feedback → finish the page → one random sticker →
 *   sticker book shows what is still missing → play the page again
 *
 * Three ways in, one sticker book behind them (CONCEPT.md §22):
 *
 *   write   the worksheet in this file — watch the stroke, trace the word
 *   find    vocab.js §13 — which letters are in this word? Any order
 *   spell   vocab.js §14 — the same screen, but in order
 *
 * One job per screen (CONCEPT.md §25): cover, the game, reward, book.
 */
(function () {
  'use strict';

  var L = window.WritingLetters;
  var Strokes = window.WritingStrokes;
  var Words = window.WritingWords;
  var Sound = window.WritingSound;
  var CG={back:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',close:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',check:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',play:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>',pencil:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 4l5 5L9 20H4v-5z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 6l5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',search:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 15l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',book:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 6.5v13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
  /* Optional on purpose: if sentences.js is ever absent the cards simply lose
     their badge rather than throwing on every page. */
  var Sentences = window.WritingSentences;
  var Vocab = window.WritingVocab;
  var MyCards = window.MyCards;

  var screen = document.getElementById('screen');
  var STORE_KEY = 'writing-book/collected/v1';

  /* ---- what the child has collected ------------------------------------ */

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function save(state) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      /* Private browsing. The session still works; it just will not be there
         tomorrow. Never surfaced to the child. */
    }
  }

  var collected = load();

  /* Grader evidence, per tracing tier (owner-commissioned 2026-09-19): the parked
     level-tolerance decision will one day be made from what actually rejected the
     children on this device, not from argument. Same shape as the Spelling Exam's
     db.grader, so the two stores read side by side. Counted in onStroke, shown as a
     muted adult line on the sticker screen; nothing here touches grading itself. */
  if (!collected.grader) {
    collected.grader = { accepted: 0, rejected: {
      1: { start: 0, direction: 0, coverage: 0, accuracy: 0 },
      2: { start: 0, direction: 0, coverage: 0, accuracy: 0 },
      3: { start: 0, direction: 0, coverage: 0, accuracy: 0 } } };
  }
  function graderLine() {
    var g = collected.grader;
    var parts = ['start', 'direction', 'coverage', 'accuracy'].map(function (key) {
      var n = 0;
      [1, 2, 3].forEach(function (L) { n += g.rejected[L][key]; });
      return n ? key + ' ' + n : null;
    }).filter(Boolean);
    if (!g.accepted && !parts.length) return '';
    return 'Grown-ups — grader on this device: ' + g.accepted + ' accepted' +
      (parts.length ? ' · rejected: ' + parts.join(' · ') : '');
  }

  /* The grown-up reset, 2026-09-19: zeroes the EVIDENCE and nothing else. Stickers,
     collected words and every other key in this store survive; the grading thresholds
     live in strokes.js and are never read here. The Exam Prep app carries the same
     reset behind the same kind of small grey ✕ (its evidence lives in a store of its
     own). The ✕ beside the line is the only door to it. */
  function resetGraderEvidence() {
    collected.grader = { accepted: 0, rejected: {
      1: { start: 0, direction: 0, coverage: 0, accuracy: 0 },
      2: { start: 0, direction: 0, coverage: 0, accuracy: 0 },
      3: { start: 0, direction: 0, coverage: 0, accuracy: 0 } } };
    save(collected);
    var row = document.querySelector('.gline-row');
    if (row) row.parentNode.removeChild(row);
  }

  function collectedIn(level) {
    return collected[String(level)] || [];
  }

  function collect(level, slug) {
    var key = String(level);
    collected[key] = collectedIn(level).concat([slug]);
    save(collected);
  }

  /* ---- helpers ---------------------------------------------------------- */

  function shuffle(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function show(html) {
    screen.classList.remove('is-celebrating');
    screen.innerHTML = html;
    return screen;
  }

  function on(selector, handler) {
    var node = screen.querySelector(selector);
    if (node) node.addEventListener('click', handler);
    return node;
  }

  /* ---- what the child is playing ---------------------------------------- */

  /* Drawn icons, not emoji (the estate-wide rule; vocab.js's SPEAKER_ICON is
     the precedent). One 32x32 viewBox each, stroked in the book's own ink, so
     the same drawing reads at the 76px mode tab, the tray's activity buttons
     and the reward's controls. */
  var ICONS = {
    /* Write it: a pencil mid-word, tip to the paper. */
    write: '<svg viewBox="0 0 32 32" aria-hidden="true">' +
           '<path d="M6.5 25.5l1.8-5.2L21.6 7a2.7 2.7 0 0 1 3.8 3.8L12.1 24.1l-5.6 1.4z"' +
           ' fill="#fff" stroke="#2c3e63" stroke-width="2.2" stroke-linejoin="round"/>' +
           '<path d="M19.6 9l3.4 3.4" stroke="#2c3e63" stroke-width="2.2"/></svg>',
    /* Find letters: the magnifier held over the word. */
    find: '<svg viewBox="0 0 32 32" aria-hidden="true">' +
          '<circle cx="13.5" cy="13.5" r="7.6" fill="#fff" stroke="#2c3e63" stroke-width="2.4"/>' +
          '<path d="M19.2 19.2l7.3 7.3" stroke="#2c3e63" stroke-width="3.2" stroke-linecap="round"/></svg>',
    /* Spell it: three tiles in a row — order is the whole game. */
    spell: '<svg viewBox="0 0 32 32" aria-hidden="true">' +
           '<rect x="3" y="9" width="8.6" height="19" rx="2.5" fill="#fff" stroke="#2c3e63" stroke-width="2"/>' +
           '<rect x="11.7" y="9" width="8.6" height="19" rx="2.5" fill="#fff" stroke="#2c3e63" stroke-width="2"/>' +
           '<rect x="20.4" y="9" width="8.6" height="19" rx="2.5" fill="#fff" stroke="#2c3e63" stroke-width="2"/>' +
           '<text x="7.3" y="23.4" text-anchor="middle" font-size="10" font-weight="800" fill="#2c3e63">a</text>' +
           '<text x="16" y="23.4" text-anchor="middle" font-size="10" font-weight="800" fill="#2c3e63">b</text>' +
           '<text x="24.7" y="23.4" text-anchor="middle" font-size="10" font-weight="800" fill="#2c3e63">c</text></svg>',
    /* My stickers: the open book itself. */
    book: '<svg viewBox="0 0 32 32" aria-hidden="true">' +
          '<path d="M16 8.2c-2.9-2-6.7-2.4-9.8-1.3v17.8c3.1-1.1 6.9-.7 9.8 1.3' +
          ' 2.9-2 6.7-2.4 9.8-1.3V6.9C22.7 5.8 18.9 6.2 16 8.2z" fill="#fff"' +
          ' stroke="#2c3e63" stroke-width="2.2" stroke-linejoin="round"/>' +
          '<path d="M16 8.2v17.8" stroke="#2c3e63" stroke-width="2.2"/></svg>',
    /* Import cards: a word card, and the plus that adds one. */
    importCards: '<svg viewBox="0 0 32 32" aria-hidden="true">' +
                 '<rect x="4" y="5" width="15" height="21" rx="3" fill="#fff" stroke="#2c3e63" stroke-width="2.2"/>' +
                 '<path d="M8 11h7M8 15h7" stroke="#2c3e63" stroke-width="2" stroke-linecap="round"/>' +
                 '<circle cx="23.5" cy="22.5" r="6.7" fill="#2f8d63"/>' +
                 '<path d="M23.5 19.2v6.6M20.2 22.5h6.6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };

  /* Three ways into the same hundred words (CONCEPT.md §22), and one sticker
     book behind all of them. The mode is chosen once on the cover and sticks,
     so picking a page stays a single tap. */
  var MODES = [
    { id: 'write', icon: CG.pencil, label: 'Write it', hint: 'Trace the words.' },
    { id: 'find', icon: CG.search, label: 'Find letters', hint: 'Which letters are in the word?' },
    { id: 'spell', icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="8" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="13" y="12" width="8" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 10l2-4 2 4M15 18v-4h2a2 2 0 0 1 0 4z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>', label: 'Spell it', hint: 'Put the letters in order.' }
  ];

  var MODE_KEY = 'writing-book/mode/v1';
  var mode = 'write';
  try {
    var stored = localStorage.getItem(MODE_KEY);
    if (stored && MODES.some(function (m) { return m.id === stored; })) mode = stored;
  } catch (e) { /* private browsing; the default stands */ }

  function setMode(next) {
    mode = next;
    try { localStorage.setItem(MODE_KEY, next); } catch (e) { /* not important */ }
  }

  function currentMode() {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === mode) return MODES[i];
    return MODES[0];
  }

  /* ---- cover ------------------------------------------------------------ */

  function cover() {
    Sound.voice.stop();
    var modes = MODES.map(function (m) {
      return '<button class="mode' + (m.id === mode ? ' is-on' : '') + '" data-mode="' + m.id + '">' +
             '<span class="mode__icon">' + m.icon + '</span>' +
             '<span class="mode__label">' + m.label + '</span></button>';
    }).join('');

    var cards = Words.pages.map(function (page) {
      var have = collectedIn(page.level).length;
      var peek = page.words.slice(0, 3).map(function (w) {
        return '<img src="' + Words.picture(w.slug) + '" alt="" loading="lazy">';
      }).join('');
      return '' +
        '<button class="level" data-level="' + page.level + '"' +
        ' style="background-image:url(' + Words.paper(page.paper) + ')">' +
        '  <span class="level__veil"></span>' +
        '  <span class="level__count">' + have + '/' + page.words.length + '</span>' +
        '  <span class="level__n">LEVEL ' + page.level + '</span>' +
        '  <span class="level__title">' + page.title + '</span>' +
        '  <span class="level__peek">' + peek + '</span>' +
        '</button>';
    }).join('');

    /* MY CARDS. Owner, 2026-10-21: the first page gains one area that is the
       child's own — cards imported from the dictionary (my-cards.js) stay in
       one tray, and all three activities start from it. The ten fixed levels
       below are unchanged; this sits beside them, not instead of them. */
    var mine = MyCards.entries();
    var nonWritable = mine.length > 0 && MyCards.anyNonWritable();
    var thumbs = mine.map(function (entry) {
      return '<button class="traycard" data-sense="' + entry.s + '" aria-label="' + entry.w + '">' +
             '<span class="traycard__pic"><img src="' + entry.pic + '" alt="" loading="lazy"></span>' +
             '<span class="traycard__word">' + entry.w + '</span></button>';
    }).join('');
    var tray = '' +
      '<section class="tray" id="tray">' +
      '  <div class="tray__head">' +
      '    <h2 class="tray__title">My cards</h2>' +
      '    <span class="tray__count">' + mine.length + (mine.length === 1 ? ' card' : ' cards') + '</span>' +
      '    <button class="tray__import" id="import-cards">' + ICONS.importCards + '<span>Import cards</span></button>' +
      '  </div>' +
      (mine.length
        ? '<div class="tray__scroll">' + thumbs + '</div>'
        : '<p class="tray__empty">Add cards from your dictionary and they stay here, ready to write.</p>') +
      '  <div class="tray__acts">' + MODES.map(function (m) {
          var off = !mine.length || (m.id === 'write' && nonWritable);
          return '<button class="trayact" data-activity="' + m.id + '"' + (off ? ' disabled' : '') +
                 ' aria-label="' + m.label + ' with my cards">' +
                 '<span class="trayact__icon">' + m.icon + '</span><span>' + m.label + '</span></button>';
        }).join('') + '</div>' +
      (nonWritable
        ? '<p class="tray__hint">Some of your cards have capital letters — try Find letters or Spell it.</p>'
        : '') +
      '</section>';

    /* Owner, 2026-08-27: "add the writing book back button", after the same thing went
       into Music Book and Clock Game. The cover only -- every screen inside already has a
       bar__back, so leaving the book is one more tap of the arrow the child already uses,
       not a second button competing with the first. Absolute URL on purpose: published,
       this app and its parent are siblings, but in the repo they are separate top-level
       folders, so a relative link would work live and 404 in every local preview.
       2026-09-06: retargeted from /test-apps/ to /children-apps/. The book was promoted
       to the main hub on 2026-08-29 (04896da8) and its Test Hub card was removed that
       same day, but this arrow was not moved with it, so the exit landed the child on a
       hub the book is no longer listed on.
       2026-09-09: retargeted again, to /word-book/. Children Games no longer has a
       Writing Book card -- it has one Our Word Book card, and this book is a section
       inside it. Leaving it pointed here would repeat the 2026-09-06 fault exactly: an
       exit onto a hub that no longer lists the book.
       2026-09-12: both halves of the warning that stood here are now settled, so it is
       rewritten rather than left to be read as still true.
       The ordering held: Our Word Book is live -- https://veeranuchlee.github.io/word-book/
       returns 200 and serves <title>Our Word Book</title>, checked this day -- so this href
       is no longer a pending 404. And "Writing Book is hand-published, it has no service
       worker, so nothing enforces the ordering except a person reading this" stopped being
       true the same day: service-worker.js was added at writing-book-v1 precisely so the
       app HAS a cache version, which is the thing the release gate reads.
       What that warning was right about is now measured history. The retarget above landed
       in main on 2026-09-09 and three days later the live bytes still said /children-apps/,
       because nothing could notice. See release/registry.json, the word-book note. */
    show('' +
      '<div class="cover">' +
      '  <div class="cover__toolbar"><span class="cg-back-slot" aria-hidden="true"></span><a class="cg-back" href="https://veeranuchlee.github.io/word-book/" aria-label="Back to Our Word Book"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a><button class="control cover__stickers" id="open-book">' + CG.book + ' My stickers</button></div>' +
      '  <div class="cover__head">' +
      '    <h1>Writing Book</h1>' +
      '    <p id="cover-hint">' + currentMode().hint + '</p>' +
      '  </div>' +
      '  <div class="modes">' + modes + '</div>' +
      tray +
      '  <div class="levels" aria-label="Writing levels">' + cards + '</div>' +
      '</div>');

    Array.prototype.forEach.call(screen.querySelectorAll('.mode'), function (button) {
      button.addEventListener('click', function () {
        Sound.unlock();
        Sound.play('tap');
        setMode(button.getAttribute('data-mode'));
        Array.prototype.forEach.call(screen.querySelectorAll('.mode'), function (other) {
          other.classList.toggle('is-on', other === button);
        });
        screen.querySelector('#cover-hint').textContent = currentMode().hint;
      });
    });

    Array.prototype.forEach.call(screen.querySelectorAll('.level'), function (button) {
      button.addEventListener('click', function () {
        Sound.unlock();
        Sound.play('tap');
        startSession(parseInt(button.getAttribute('data-level'), 10));
      });
    });

    /* The tray: a thumbnail says its word (review, the same tap as a sticker in
       the book); Import opens the picker, which re-renders the cover on change
       so the new cards and the count are there the moment it closes. */
    Array.prototype.forEach.call(screen.querySelectorAll('.traycard'), function (card) {
      card.addEventListener('click', function () {
        Sound.play('tap');
        var entry = MyCards.find(card.getAttribute('data-sense'));
        if (entry) MyCards.speak(entry);
      });
    });
    on('#import-cards', function () {
      Sound.play('tap');
      MyCards.openPicker({ onChange: cover });
    });
    Array.prototype.forEach.call(screen.querySelectorAll('.trayact'), function (button) {
      button.addEventListener('click', function () {
        Sound.unlock();
        Sound.play('tap');
        startCardsSession(button.getAttribute('data-activity'));
      });
    });
    on('#open-book', function () { Sound.play('tap'); book(); });
  }

  /* ---- a session -------------------------------------------------------- */

  /* All three modes read the same page and fill the same sticker book
     (CONCEPT.md §22). Only the screen in the middle differs. */
  function startSession(level) {
    Sound.voice.stop();
    var page = Words.page(level);
    if (mode === 'write') {
      /* Order is shuffled every run so the child retrieves the word rather than
         remembering the sequence — CONCEPT.md §18. */
      var queue = shuffle(page.words).slice(0, Words.SESSION_LENGTH);
      writing({ page: page, queue: queue, at: 0 });
      return;
    }
    Vocab.play(mode, { screen: screen, page: page, onFinished: reward, onBack: cover });
  }

  /* A session over the child's own cards (owner, 2026-10-21: "able to start
     any of the three activities we have"). Same screens, same sticker moment,
     one synthetic page at level 0 — never among Words.pages, so the level cards
     and Words.page() are untouched, and its stickers live in their own bucket
     (collected["0"]) shown as the book's own section. The activity comes from
     the tray button that was tapped, not from the cover's mode tabs: choosing
     to write the day's cards is not the same decision as the mode the level
     cards will use. */
  function startCardsSession(activity) {
    var words = MyCards.sessionWords();
    if (!words.length) return;
    var page = Words.cardsPage(words);
    page.cardsMode = activity;
    Sound.voice.stop();
    if (activity === 'write') {
      writing({ page: page, queue: shuffle(words).slice(0, Words.SESSION_LENGTH) });
      return;
    }
    Vocab.play(activity, { screen: screen, page: page, onFinished: reward, onBack: cover });
  }

  var PRAISE = ['Great!', 'Lovely!', 'Well done!', 'Beautiful!', 'Yes!'];

  var NUDGE = {
    start: 'Start at the green dot.',
    direction: 'Follow the line from the dot.',
    coverage: 'Keep going to the end.',
    accuracy: 'Stay on the line.',
    tooShort: 'Draw along the line.'
  };

  /* The worksheet page, from the owner's sketch of 2026-08-26.
   *
   *   ┌─────────────────────────────────────────┐
   *   │ ┌────┐   ▶  c u p      ← how it is done │
   *   │ │pic │      ⠉ ⠕ ⠏      ← the child's row│
   *   │ │cup │                                  │
   *   │ └────┘   ▶  c a t                       │
   *   │ ┌────┐      ⠉ ⠁ ⠞                       │
   *   │ │cat │                                  │
   *   ...
   *
   * The words for this page run down the left margin as picture cards, the same
   * place the owner drew them. Each word then gets two rows: the finished word
   * in ink, which writes itself when tapped, and the dotted row underneath that
   * the child traces.
   *
   * Rows activate in order. All three stay on the page the whole time — a child
   * can see what is coming and what they have done — but only one takes input,
   * so there is never a question about where to write next.
   */
  function writing(session) {
    Sound.voice.stop();
    var page = session.page;
    /* Level pages take their tier from the level; the My cards page states its
       own (Words.cardsPage), because its level 0 is an address, not a
       progression — leaving it to tracingLevel() would still hand back tier 1
       today, but by accident rather than by decision. */
    var tracing = page.tracing || Words.tracingLevel(page.level);
    var queue = session.queue;

    /* THE SAY BADGE. Owner, 2026-08-27, choosing it from twelve: the speech bubble,
       because it is the only one whose meaning matches the action -- a bubble is a
       sentence, the speaker is "hear it" -- and the only shortlist member that is
       still legible at the 40px it actually renders at.

       It is a SPAN, not a button, because the card is already a button and a button
       inside a button is invalid. It carries role and tabindex so it is still a
       control to a screen reader and a keyboard, and its handler stops propagation
       so tapping the badge does not also fire the card underneath.

       TOP LEFT, not top right: the green done-tick already owns the right corner. */
    var cards = queue.map(function (entry, i) {
      var says = Sentences && Sentences.of(entry.slug);
      /* entry.pic is an imported card's picture (MyCards); a book word has none
         and takes its own crop. Either way this is the clue picture — the say
         badge is absent for an imported word, which has no sentence clip. */
      return '<button class="wordcard" data-i="' + i + '">' +
             (says ? '<span class="wordcard__say" role="button" tabindex="0"' +
                     ' data-say="' + entry.slug + '"' +
                     ' aria-label="Hear a sentence with ' + entry.word + '"></span>' : '') +
             '<span class="wordcard__pic"><img src="' + (entry.pic || Words.picture(entry.slug)) +
             '" alt="' + entry.word + '"></span>' +
             '<span class="wordcard__word">' + entry.word + '</span>' +
             '<span class="wordcard__tick">' + CG.check + '</span></button>';
    }).join('');

    var entries = queue.map(function (entry, i) {
      return '<div class="entry" data-i="' + i + '">' +
             '  <div class="entry__row entry__row--model">' +
             '    <button class="playrow" data-i="' + i + '" aria-label="Watch ' + entry.word + ' being written">' + CG.play + '</button>' +
             '    <svg class="rowsvg" data-model="' + i + '" role="img" aria-label="' + entry.word + '"></svg>' +
             '  </div>' +
             '  <div class="entry__row entry__row--trace">' +
             '    <span class="playrow playrow--ghost" aria-hidden="true"></span>' +
             '    <svg class="rowsvg" data-trace="' + i + '" role="img" aria-label="Trace ' + entry.word + '"></svg>' +
             '  </div>' +
             '</div>';
    }).join('');

    show('' +
      '<div class="bar">' +
      '  <button class="bar__back" id="back" aria-label="Back to the pages">' + CG.back + '</button>' +
      '  <span class="bar__title">' + page.title + '</span>' +
      '  <span class="says" id="says"></span>' +
      '</div>' +
      '<div class="page">' +
      '  <div class="paper" style="background-image:url(' + Words.paper(page.paper) + ')">' +
      '    <div class="sheet">' +
      '      <aside class="wordlist">' + cards + '</aside>' +
      '      <div class="lines">' + entries + '</div>' +
      '    </div>' +
      '  </div>' +
      '</div>');

    var says = screen.querySelector('#says');
    var models = [];
    var rows = [];
    var failures = 0;
    var at = 0;

    function tell(text, good) {
      says.textContent = text || '';
      says.classList.toggle('is-good', !!good);
    }

    function hear(i) {
      Sound.unlock();
      /* An imported card's clip was resolved by MyCards when the page was
         built (the local word when the book already carries it, otherwise the
         dictionary's); a book word keeps its own slug. */
      if (queue[i].imported) Sound.voice.card(queue[i]);
      else Sound.voice.word(queue[i].slug);
    }

    /* The badge speaks the sentence and nothing else happens: stopPropagation keeps
       the card's own word from firing underneath it, so one tap is one utterance. */
    Array.prototype.forEach.call(screen.querySelectorAll('.wordcard__say'), function (badge) {
      function speak(event) {
        event.stopPropagation();
        event.preventDefault();
        Sound.unlock();
        Sound.play('tap');
        Sound.voice.sentence(badge.getAttribute('data-say'));
      }
      badge.addEventListener('click', speak);
      badge.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') { speak(event); }
      });
    });

    function showRow(i) {
      at = i;
      rows.forEach(function (row, n) { row.setActive(n === i); });
      Array.prototype.forEach.call(screen.querySelectorAll('.entry'), function (node, n) {
        node.classList.toggle('is-active', n === i);
        node.classList.toggle('is-waiting', n > i);
      });
    }

    /* Row 0's word and demo wait for the title clip. A tap that cuts the title
       short clears that callback, so the first tap on row 0 runs them instead. */
    var row0Spoken = false;
    function speakRow(i) {
      if (i >= queue.length) return;
      if (i === 0) row0Spoken = true;
      hear(i);
      /* Write it for them once, unasked. A child who cannot read the buttons
         still sees what the row wants. */
      Sound.voice.after(500, function () { models[i].demoWord('normal'); });
    }

    function activate(i) {
      showRow(i);
      speakRow(i);
    }

    queue.forEach(function (entry, i) {
      models.push(Strokes.create({
        svg: screen.querySelector('svg[data-model="' + i + '"]'),
        word: entry.word,
        mode: 'model'
      }));

      rows.push(Strokes.create({
        svg: screen.querySelector('svg[data-trace="' + i + '"]'),
        word: entry.word,
        level: tracing,
        mode: 'trace',

        onProgress: function (step) {
          failures = 0;
          tell(step.cue === 'Start here' ? 'Start at the green dot.' : step.cue);
        },

        onStroke: function (result) {
          if (result.pass) {
            failures = 0;
            collected.grader.accepted++;
            save(collected);
            Sound.play('strokeGood');
            tell(pick(PRAISE), true);
            return;
          }
          failures++;
          if (result.reason && collected.grader.rejected[tracing][result.reason] != null) {
            collected.grader.rejected[tracing][result.reason]++;
            save(collected);
          }
          Sound.play('strokeRetry');
          var nudge = NUDGE[result.reason] || NUDGE.tooShort;
          tell(nudge);
          Sound.voice.sayText(nudge);
          /* Two misses on the same stroke and the app shows the child how,
             slowly, rather than repeating the same words at them —
             CONCEPT.md §24. */
          if (failures >= 2) {
            failures = 0;
            Sound.voice.after(500, function () { rows[at].demo('slow'); });
          }
        },

        onLetter: function () { Sound.play('letterDone'); },

        onWord: function (word) {
          Sound.play('wordDone');
          tell('You wrote ' + word + '!', true);
          screen.classList.add('is-celebrating');
          /* CONCEPT.md §15: completion restores the proper spelling out loud. */
          var card = screen.querySelector('.wordcard[data-i="' + i + '"]');
          if (card) card.classList.add('is-done');

          /* §15's spelling recap exists only for the book's own hundred; an
             imported card goes straight to the cheer (see completeWord). */
          Sound.voice.completeWord(entry.slug, function () {
            screen.classList.remove('is-celebrating');
            if (i + 1 >= queue.length) {
              rows.forEach(function (r) { r.destroy(); });
              models.forEach(function (m) { m.destroy(); });
              reward(page);
            } else {
              tell('');
              activate(i + 1);
            }
          }, entry.imported ? { recap: false } : null);
        }
      }));
    });

    Array.prototype.forEach.call(screen.querySelectorAll('.playrow[data-i]'), function (button) {
      button.addEventListener('click', function () {
        var i = parseInt(button.getAttribute('data-i'), 10);
        Sound.play('tap');
        hear(i);
        models[i].demoWord('slow');
      });
    });

    Array.prototype.forEach.call(screen.querySelectorAll('.wordcard'), function (card) {
      card.addEventListener('click', function () {
        var n = parseInt(card.getAttribute('data-i'), 10);
        if (n === 0 && !row0Spoken) { speakRow(0); return; }
        hear(n);
      });
    });

    on('#back', function () {
      rows.forEach(function (r) { r.destroy(); });
      models.forEach(function (m) { m.destroy(); });
      cover();
    });

    /* The row is active at once. The title, when it has a clip, finishes
       before the word; a page with no clip speaks the word immediately. */
    showRow(0);
    Sound.voice.sayText(page.title, function () { speakRow(0); });
  }

  /* ---- reward ------------------------------------------------------------ */

  /* CONCEPT.md §19: draw from the stickers this page has not given yet, so the
     child never gets a duplicate and the set is always eventually completable —
     but they still do not know which one is next. */
  function drawSticker(page) {
    var have = collectedIn(page.level);
    var left = page.words.filter(function (w) { return have.indexOf(w.slug) === -1; });
    if (!left.length) return null;
    return pick(left);
  }

  function reward(page) {
    Sound.voice.stop();
    var won = drawSticker(page);
    Sound.play('pageDone');

    if (!won) {
      show('' +
        '<div class="reward">' +
        '  <h2>' + page.title + ' is full!</h2>' +
        '  <p>You have every sticker on this page.</p>' +
        '  <div class="controls">' +
        '    <button class="control" id="again">Play again</button>' +
        '    <button class="control" id="home">Back to the pages</button>' +
        '  </div>' +
        '</div>');
    } else {
      collect(page.level, won.slug);
      /* An imported card has no card/ crop — its picture IS the sticker, and
         the word is spoken over it, the same reveal the book's own stickers
         get. */
      var stickerSrc = won.pic || Words.card(won.slug);
      function sayWon() {
        if (won.imported) Sound.voice.card(won);
        else Sound.voice.word(won.slug);
      }
      show('' +
        '<div class="reward">' +
        '  <h2>Page complete!</h2>' +
        '  <p>Here is your sticker.</p>' +
        '  <img class="sticker" id="sticker" src="' + stickerSrc + '" alt="' + won.word + '">' +
        (graderLine() ? '<p class="gline-row"><span class="gline">' + graderLine() + '</span>' +
          '<button class="greset" id="greset" aria-label="Reset grader evidence for a fresh session">' + CG.close + '</button></p>' : '') +
        /* All three ways on from here. Without the third, a child who wanted a
           different page had to go via the sticker book to find one. */
        '  <div class="controls">' +
        '    <button class="control" id="again">Play again</button>' +
        '    <button class="control" id="book">' + CG.book + ' My stickers</button>' +
        '    <button class="control" id="home">Other pages</button>' +
        '  </div>' +
        '</div>');
      Sound.voice.after(260, function () { Sound.play('stickerReveal'); });
      Sound.voice.after(900, sayWon);
      on('#sticker', sayWon);
      on('#greset', function () { resetGraderEvidence(); });
    }

    /* A My-cards page replays as itself (level 0 is an address, not a level —
       Words.page(0) finds nothing, and the sitting should repeat the activity
       the child chose from the tray, not whatever the cover's mode tabs say). */
    on('#again', function () {
      Sound.play('tap');
      if (page.cards) startCardsSession(page.cardsMode);
      else startSession(page.level);
    });
    on('#book', function () { Sound.play('tap'); book(); });
    on('#home', function () { Sound.play('tap'); cover(); });
  }

  /* ---- sticker book ------------------------------------------------------ */

  function book() {
    Sound.voice.stop();
    /* The My cards section, first because it is the child's own. Bucket "0"
       (Words.cardsPage); shown only when a card has been won — an empty section
       would be a page about nothing. A sense the dictionary no longer holds
       keeps its slot and its question mark rather than vanishing from the
       album. */
    var mine = collectedIn(0);
    var mySection = '';
    if (mine.length) {
      var slots = mine.map(function (sense) {
        var entry = MyCards.find(sense);
        return '<div class="book__item" data-sense="' + sense + '">' +
               '<div class="book__slot">' +
               (entry ? '<img src="' + entry.pic + '" alt="' + entry.w + '" loading="lazy">' : '?') +
               '</div>' +
               '<div class="book__word">' + (entry ? entry.w : '') + '</div></div>';
      }).join('');
      mySection = '<section class="book__page">' +
                  '<h3>My cards · ' + mine.length + '</h3>' +
                  '<div class="book__grid">' + slots + '</div></section>';
    }

    var pages = Words.pages.map(function (page) {
      var have = collectedIn(page.level);
      var slots = page.words.map(function (w) {
        if (have.indexOf(w.slug) === -1) {
          return '<div class="book__item"><div class="book__slot">?</div>' +
                 '<div class="book__word"></div></div>';
        }
        return '<div class="book__item" data-slug="' + w.slug + '">' +
               '<div class="book__slot">' +
               '<img src="' + Words.picture(w.slug) + '" alt="' + w.word + '" loading="lazy"></div>' +
               '<div class="book__word">' + w.word + '</div></div>';
      }).join('');
      return '<section class="book__page">' +
             '<h3>' + page.title + ' · ' + have.length + '/' + page.words.length + '</h3>' +
             '<div class="book__grid">' + slots + '</div></section>';
    }).join('');

    show('' +
      '<div class="bar">' +
      '  <button class="bar__back" id="back" aria-label="Back to the pages">' + CG.back + '</button>' +
      '  <span class="bar__title">My stickers</span>' +
      '</div>' +
      '<div class="book">' + mySection + pages + '</div>');

    on('#back', function () { Sound.play('tap'); cover(); });
    /* A collected sticker says its own word — the reward doubles as review
       (CONCEPT.md §20). */
    Array.prototype.forEach.call(screen.querySelectorAll('.book__item[data-slug]'), function (slot) {
      slot.addEventListener('click', function () {
        Sound.unlock();
        Sound.voice.word(slot.getAttribute('data-slug'));
      });
    });
    Array.prototype.forEach.call(screen.querySelectorAll('.book__item[data-sense]'), function (slot) {
      slot.addEventListener('click', function () {
        Sound.unlock();
        var entry = MyCards.find(slot.getAttribute('data-sense'));
        if (entry) MyCards.speak(entry);
      });
    });
  }

  /* ---- start ------------------------------------------------------------- */

  /* A word with no stroke data would render as an empty writing line, so say so
     here, in the console, rather than letting a child meet a blank page. */
  var gaps = [];
  Words.pages.forEach(function (page) {
    page.words.forEach(function (w) {
      L.missing(w.word).forEach(function (ch) {
        if (gaps.indexOf(ch) === -1) gaps.push(ch);
      });
    });
  });
  if (gaps.length) {
    console.warn('[writing-book] no letterform for:', gaps.join(' '));
  }

  cover();
})();
