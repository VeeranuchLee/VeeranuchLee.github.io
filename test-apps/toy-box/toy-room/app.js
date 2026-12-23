/* Toy Box — the shelf.
 *
 * The settled structure (owner, 2026-08-28): each substantial toy is its own
 * standalone app; this page is a navigation layer that LINKS to them. Cards
 * are plain anchors — real navigation, no mounting, no shared runtime, no
 * lazy loading. Each toy still owns its own sound toggle. The only sound on
 * this page is the spoken shelf lines below.
 */
(function () {
  'use strict';

  /* THE VOICE (2026-12-22). Pre-rendered Alice clips in assets/voice/v1218/,
     one file per line of narration/just-in-case-1218.json. Files only — no
     speechSynthesis, no fetch of a voice service, no key. One Audio element:
     the first pointerdown/touchend plays it muted and pauses it (so iPad will
     allow a later play), then each line sets .src and plays on that same
     element. A new line stops the one before it. Hiding the page stops it.
     A failed or blocked play() is silence. There is no speaker on the shelf,
     so these lines have no mute of their own. */
  var VOICE = 'assets/voice/v1218/';
  var INTRO_ID = 'pick-a-toy-and-play-5a7aaa';
  var INTRO_TEXT = 'Pick a toy and play';
  var LINES = {
    'Pattern Blocks': 'pattern-blocks-3db48d',
    'Build pictures with shapes': 'build-pictures-with-shapes-6f25f8',
    'Pattern Pegs & Beads': 'pattern-pegs-beads-674e08',
    'Five games with beads and pegs': 'five-games-with-beads-and-pegs-d2a2d6'
  };

  var voiceEl = null;
  try { voiceEl = new Audio(); } catch (e) { voiceEl = null; }
  var unlocked = false;
  var introSaid = false;
  var introWired = false;
  var penDownAt = 0;

  function sameWords(a, b) {
    function n(s) {
      return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/[\u2026.]+$/g, '').trim();
    }
    return n(a) === n(b);
  }

  function lineId(text) {
    var keys = Object.keys(LINES);
    var i;
    for (i = 0; i < keys.length; i++) {
      if (sameWords(text, keys[i])) return LINES[keys[i]];
    }
    return '';
  }

  function voiceStop() {
    if (!voiceEl) return;
    try { voiceEl.pause(); } catch (e) { /* already stopped */ }
  }

  /* No line on this gesture: play the element muted, then pause, so a later
     line can start on the same element. A line played in this same turn does
     not come through here — that play() is itself the unlock. */
  function bless() {
    if (!voiceEl || unlocked) return;
    unlocked = true;
    try {
      voiceEl.muted = true;
      if (!voiceEl.getAttribute('src')) voiceEl.src = VOICE + INTRO_ID + '.m4a';
      var p = voiceEl.play();
      var finish = function () {
        if (!voiceEl) return;
        try { voiceEl.pause(); } catch (e) { /* already stopped */ }
        voiceEl.muted = false;
      };
      if (p && p.then) p.then(finish, function () { if (voiceEl) voiceEl.muted = false; });
      else finish();
    } catch (e) { /* silent */ }
  }

  function voice(id) {
    if (!voiceEl || !id) return;
    var first = !unlocked;
    unlocked = true;
    try {
      try { voiceEl.pause(); } catch (e) { /* not playing yet */ }
      voiceEl.src = VOICE + id + '.m4a';
      if (first) {
        /* Inside the tap: a muted play unlocks the element, then the real one. */
        voiceEl.muted = true;
        var warm = voiceEl.play();
        if (warm && warm.catch) warm.catch(function () {});
        try { voiceEl.pause(); } catch (e2) { /* not started */ }
        try { voiceEl.currentTime = 0; } catch (e3) { /* not seekable yet */ }
      }
      voiceEl.muted = false;
      var p = voiceEl.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* silent */ }
  }

  /* One clip for the thing under the finger. A card speaks its name, unless the
     finger is on the subtitle. The shelf line speaks on its own tap, and once
     on the first tap that is not a card and not the way out. True means this
     tap belongs to a card or a line, so the greeting is not added on top. */
  function maybeSpeak(e) {
    var target = e.target;
    if (!target || !target.closest) return false;
    if (target.closest('#hub-back')) return false;
    var sub = target.closest('.toy-sub');
    if (sub) {
      var subId = sub.getAttribute('data-voice');
      if (subId) voice(subId);
      return true;
    }
    var card = target.closest('.toy-card');
    if (card) {
      var cardId = card.getAttribute('data-voice');
      if (cardId) voice(cardId);
      return true;
    }
    var line = target.closest('[data-voice]');
    if (line && line.getAttribute('data-voice')) {
      introSaid = true;
      voice(line.getAttribute('data-voice'));
      return true;
    }
    if (introWired && !introSaid) {
      introSaid = true;
      voice(INTRO_ID);
      return true;
    }
    return false;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) voiceStop();
  });
  /* One play() inside the gesture. A finger speaks on touchend, because
     pointerdown is not a reliable user gesture on iPad. A mouse or pen speaks
     on pointerdown; the touchend of that same press is skipped. */
  function gesture(e) {
    if (!maybeSpeak(e)) bless();
  }
  document.addEventListener('pointerdown', function (e) {
    if (!e.pointerType || e.pointerType === 'touch') {
      penDownAt = 0;
      return;
    }
    penDownAt = Date.now();
    gesture(e);
  }, true);
  document.addEventListener('touchend', function (e) {
    if (penDownAt && Date.now() - penDownAt < 800) return;
    gesture(e);
  }, { capture: true, passive: true });

  var shelf = window.ToyBoxShelf.TOYS;
  var grid = document.getElementById('room-grid');

  grid.classList.toggle('expanded',shelf.length>2);
  shelf.forEach(function (toy) {
    var card = document.createElement(toy.soon ? 'div' : 'a');
    if (!toy.soon) card.href = toy.href;
    card.className = 'toy-card' + (toy.soon ? ' is-soon' : '');
    var titleId = lineId(toy.title);
    if (titleId) card.setAttribute('data-voice', titleId);
    var subId = toy.subtitle ? lineId(toy.subtitle) : '';
    card.innerHTML =
      '<span class="toy-art">' + toy.art + '</span>' +
      '<span class="toy-name">' + toy.title + '</span>' +
      '<span class="toy-sub"' + (subId ? ' data-voice="' + subId + '"' : '') + '>' + (toy.subtitle || '') + '</span>' +
      (toy.soon ? '<span class="toy-soon-tag">Coming soon</span>' : '');
    grid.appendChild(card);
  });

  var roomSub = document.querySelector('.room-sub');
  if (roomSub && sameWords(roomSub.textContent, INTRO_TEXT)) {
    roomSub.setAttribute('data-voice', INTRO_ID);
    roomSub.addEventListener('click', e=>{ if(e.detail===0) maybeSpeak(e); });
    introWired = true;
  }
})();
