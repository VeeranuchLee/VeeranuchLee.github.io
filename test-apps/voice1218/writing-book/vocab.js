/* Writing Book — the two vocabulary games.
 *
 * CONCEPT.md §12–§15. Same screen for both, and the same rule underneath it:
 *
 *   THE WRITTEN ANSWER IS NEVER SHOWN.
 *
 * A child gets the picture, the spoken word, and the right number of blank
 * boxes. That is the whole clue. This is why art/words/ ships two crops of every
 * card — `picture/` has the printed word removed for exactly this screen, and
 * `card/` keeps it for the sticker book, where the answer is the reward.
 *
 *   find   §13 — which letters are in this word? Any order. Tapping a letter
 *                fills every box it belongs in at once, so APPLE gives both Ps
 *                for one tap. A wrong letter dims and is not offered again.
 *   spell  §14 — how is this word spelled, start to end? The same screen, but
 *                the letters have to go in in order. A wrong letter does not
 *                enter a box and is NOT taken away — the child tries again.
 *
 * That difference in what a wrong tap costs is the whole difficulty gap between
 * the two games, and it is straight out of the concept.
 *
 * CASE: the keys are lowercase, because every word the child has met in this app
 * is lowercase — on the cards, on the writing paper, in the sticker book. The
 * one word with a capital is the pronoun I, and matching is case-insensitive so
 * the lowercase key fills it. See README, open question 3.
 *
 * ERRORS ARE GENTLE (§24): a wrong tap wiggles and sounds softer than a right
 * one. No buzzer, no red cross, no score, no lives.
 */
(function (global) {
  'use strict';

  var Words = global.WritingWords;
  var Sound = global.WritingSound;

  /* Spelling is much quicker than tracing, so a page here is longer than the
     three words the writing sheet holds. Both award one sticker. */
  var SESSION_LENGTH = 5;

  var ROWS = ['abcdefg', 'hijklmn', 'opqrstu', 'vwxyz'];

  var PRAISE = ['Yes!', 'Good!', 'That one!', 'Well done!'];

  /* Drawn rather than set as 🔊: the emoji falls back to a flat monochrome glyph
     in the app's font stack, and this is the one control a child who cannot read
     relies on. */
  var SPEAKER_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var BACK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  function shuffle(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  /* mode: 'find' | 'spell'
     options: { screen, page, onFinished, onBack } */
  function play(mode, options) {
    Sound.voice.stop();
    var screen = options.screen;
    var page = options.page;
    var queue = shuffle(page.words).slice(0, SESSION_LENGTH);
    var at = 0;

    var keys = ROWS.map(function (row) {
      return '<div class="keyrow">' + row.split('').map(function (ch) {
        return '<button class="key" data-key="' + ch + '">' + ch + '</button>';
      }).join('') + '</div>';
    }).join('');

    screen.innerHTML = '' +
      '<div class="bar">' +
      '  <button class="bar__back" id="back" aria-label="Back to the pages">' + BACK_ICON + '</button>' +
      '  <span class="bar__title">' + page.title + '</span>' +
      '  <span class="says" id="says"></span>' +
      '</div>' +
      '<div class="page">' +
      '  <div class="paper" style="background-image:url(' + Words.paper(page.paper) + ')">' +
      '    <div class="quiz">' +
      '      <div class="quiz__dots" id="dots"></div>' +
      '      <div class="quiz__prompt">' +
      '        <img class="quiz__picture" id="picture" alt="">' +
      '        <button class="speak" id="hear" aria-label="Hear the word">' + SPEAKER_ICON + '</button>' +
      '      </div>' +
      '      <div class="boxes" id="boxes"></div>' +
      '      <div class="keys" id="keys">' + keys + '</div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    var says = screen.querySelector('#says');
    var boxes = screen.querySelector('#boxes');
    var picture = screen.querySelector('#picture');
    var dots = screen.querySelector('#dots');
    var keyNodes = {};
    Array.prototype.forEach.call(screen.querySelectorAll('.key'), function (node) {
      keyNodes[node.getAttribute('data-key')] = node;
    });

    var entry = null;
    var letters = [];      // the word's letters, as displayed
    var revealed = [];     // which boxes are open
    var next = 0;          // spell mode: the box waiting to be filled
    var misses = 0;        // spell mode: wrong taps on that box
    var locked = false;
    var introduced = false;

    function tell(text, good) {
      says.textContent = text || '';
      says.classList.toggle('is-good', !!good);
    }

    function hear() {
      Sound.unlock();
      /* An imported card's clip is resolved by MyCards (the local word when the
         book already carries it, otherwise the dictionary's); a book word keeps
         its own slug. */
      if (entry.imported) Sound.voice.card(entry);
      else Sound.voice.word(entry.slug);
    }

    function wiggle(node) {
      node.classList.add('is-wrong');
      window.setTimeout(function () { node.classList.remove('is-wrong'); }, 420);
    }

    function renderBoxes() {
      boxes.innerHTML = letters.map(function (ch, i) {
        return '<span class="box' + (revealed[i] ? ' is-open' : '') + '">' +
               (revealed[i] ? ch : '') + '</span>';
      }).join('');
    }

    function renderDots() {
      dots.innerHTML = queue.map(function (_, i) {
        var cls = i < at ? 'is-done' : (i === at ? 'is-now' : '');
        return '<span class="' + cls + '"></span>';
      }).join('');
    }

    function loadWord() {
      entry = queue[at];
      letters = entry.word.split('');
      revealed = letters.map(function () { return false; });
      next = 0;
      misses = 0;
      locked = false;
      /* entry.pic is an imported card's picture (MyCards); a book word has none
         and takes its own crop. Same rule either way: the picture/ crop, with
         the word removed — never card/, which would hand over the answer. */
      picture.src = entry.pic || Words.picture(entry.slug);
      picture.alt = '';
      Object.keys(keyNodes).forEach(function (k) {
        keyNodes[k].classList.remove('is-spent', 'is-wrong', 'is-hint');
        keyNodes[k].disabled = false;
      });
      renderBoxes();
      renderDots();
      var prompt = mode === 'find' ? 'Which letters are in this word?' : 'Spell it from the start.';
      tell(prompt);
      /* The keys are already live. Title once, when the page opens, then this
         question, then the word — one voice, never piled on top of each other. */
      function promptThenWord() {
        Sound.voice.sayText(prompt, function () { hear(); });
      }
      if (!introduced) {
        introduced = true;
        Sound.voice.sayText(page.title, promptThenWord);
      } else {
        promptThenWord();
      }
    }

    function finishWord() {
      locked = true;
      Sound.play('wordDone');
      boxes.classList.add('is-complete');
      screen.classList.add('is-celebrating');
      tell(entry.word + '!', true);
      /* §15: the completion says the spelling back in the proper order, which
         matters most in `find` where the child discovered it out of order. An
         imported card has no rendered recap (audio/spell/ holds only the book's
         own hundred), so it goes straight to the cheer. */
      Sound.voice.completeWord(entry.slug, function () {
        boxes.classList.remove('is-complete');
        screen.classList.remove('is-celebrating');
        at++;
        if (at >= queue.length) options.onFinished(page);
        else loadWord();
      }, entry.imported ? { recap: false } : null);
    }

    function tap(ch) {
      if (locked) return;
      var node = keyNodes[ch];
      if (!node || node.disabled) return;
      Sound.unlock();

      if (mode === 'find') {
        /* Reveal every box this letter belongs in — one tap gets both Ps of
           APPLE. That is what keeps §13 easier than §14. */
        var hits = 0;
        letters.forEach(function (letter, i) {
          if (!revealed[i] && letter.toLowerCase() === ch) { revealed[i] = true; hits++; }
        });
        if (hits) {
          node.classList.add('is-spent');
          node.disabled = true;
          Sound.play('strokeGood');
          Sound.voice.letter(ch);
          renderBoxes();
          tell(pick(PRAISE), true);
          if (revealed.every(Boolean)) finishWord();
        } else {
          /* §13: not offered again, so the child is never stuck guessing the
             same wrong letter. It dims rather than disappearing. */
          node.classList.add('is-spent');
          node.disabled = true;
          Sound.play('strokeRetry');
          wiggle(node);
          tell('Not in this word.');
          Sound.voice.sayText('Not in this word.');
        }
        return;
      }

      /* spell */
      if (letters[next].toLowerCase() === ch) {
        misses = 0;
        node.classList.remove('is-hint');
        revealed[next] = true;
        next++;
        Sound.play('strokeGood');
        Sound.voice.letter(ch);
        renderBoxes();
        tell(pick(PRAISE), true);
        if (next >= letters.length) finishWord();
      } else {
        /* §14: the letter does not go in, and the key stays available — the
           child gets another attempt at the same box.
           The owner's hint ladder (2026-11-01 audit: this used to say "Try another
           letter." forever). At 2 misses the word is said again and its waiting box
           pulses: listen for the next sound, nothing given away. At 3 the right key
           glows and its letter is said: the reveal, and the child still taps it in. */
        misses++;
        Sound.play('strokeRetry');
        wiggle(node);
        if (misses >= 3) {
          var right = keyNodes[letters[next].toLowerCase()];
          if (right) right.classList.add('is-hint');
          tell('Tap the glowing letter.');
          Sound.voice.letter(letters[next], function () {
            Sound.voice.sayText('Tap the glowing letter.');
          });
        } else if (misses === 2) {
          hear();
          var waiting = boxes.children[next];
          if (waiting) waiting.classList.add('is-asking');
          tell('Listen again. What comes next?');
        } else {
          tell('Try another letter.');
        }
      }
    }

    Array.prototype.forEach.call(screen.querySelectorAll('.key'), function (node) {
      node.addEventListener('click', function () { tap(node.getAttribute('data-key')); });
    });
    screen.querySelector('#hear').addEventListener('click', hear);
    picture.addEventListener('click', hear);
    screen.querySelector('#back').addEventListener('click', function () {
      Sound.play('tap');
      options.onBack();
    });

    loadWord();
  }

  global.WritingVocab = {
    play: play,
    SESSION_LENGTH: SESSION_LENGTH
  };
})(window);
