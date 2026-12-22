/* Writing Book — sound.
 *
 * TWO LAYERS, and they are not the same kind of thing.
 *
 * 1. EFFECTS are synthesised here in WebAudio and ship as zero bytes. Repo
 *    decision 2026-08-20: letter tap, successful stroke, word completion and
 *    sticker reveal are never rendered audio files. Do not generate them.
 *
 * 2. VOICE is rendered offline from a manifest and played back as files. See
 *    AUDIO-DIRECTION.md — every shipped clip is AI-generated, and no
 *    child-facing code may call the ElevenLabs API. This file therefore only
 *    ever fetches a static path.
 *
 *    *** Do not reach for speechSynthesis. *** An OS voice is banned by
 *    AUDIO-DIRECTION.md, and it is the obvious-looking shortcut here, so it is
 *    named explicitly: the prototype runs silent-voiced until the manifest in
 *    audio/manifest.json is rendered. Missing clips are a no-op, never an error
 *    and never a message to the child.
 *
 * CONCEPT.md §24: no harsh error sounds. The retry sound is lower and softer
 * than the success sound, never a buzzer.
 */
(function (global) {
  'use strict';

  var ctx = null;
  var master = null;
  var levels = { effects: 0.5, voice: 1.0 };
  var missing = {};   // paths already known to be unrendered; asked for once only

  function audio() {
    if (ctx) return ctx;
    var Ctor = global.AudioContext || global.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = levels.effects;
    master.connect(ctx.destination);
    return ctx;
  }
  if (typeof AudioWake !== "undefined") AudioWake.attach(function () { return ctx; }, function () { ctx = null; master = null; });

  /* iPad will not make a sound until a gesture has unlocked the context. */
  function unlock() {
    var c = audio();
    if (c && c.state === 'suspended') c.resume();
  }

  /* One soft note. Sine waves and long releases only — nothing with an edge. */
  function note(freq, startAt, duration, gain, type) {
    var c = audio();
    if (!c) return;
    var osc = c.createOscillator();
    var env = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, c.currentTime + startAt);
    env.gain.setValueAtTime(0.0001, c.currentTime + startAt);
    env.gain.exponentialRampToValueAtTime(gain, c.currentTime + startAt + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + startAt + duration);
    osc.connect(env);
    env.connect(master);
    osc.start(c.currentTime + startAt);
    osc.stop(c.currentTime + startAt + duration + 0.05);
  }

  var EFFECTS = {
    /* finger touches the paper */
    tap: function () { note(660, 0, 0.07, 0.10, 'triangle'); },

    /* a stroke was accepted — two notes up */
    strokeGood: function () {
      note(784, 0, 0.16, 0.16);
      note(1047, 0.07, 0.22, 0.13);
    },

    /* a stroke needs another go. Lower, quieter, and it resolves rather than
       stops dead, so it reads as "again" and not as "wrong". */
    strokeRetry: function () {
      note(392, 0, 0.18, 0.09, 'sine');
      note(349, 0.09, 0.26, 0.07, 'sine');
    },

    /* a whole letter is finished */
    letterDone: function () {
      note(880, 0, 0.18, 0.13);
      note(1109, 0.08, 0.24, 0.10);
    },

    /* a whole word is finished */
    wordDone: function () {
      [659, 784, 988, 1319].forEach(function (f, i) {
        note(f, i * 0.085, 0.34, 0.14 - i * 0.015);
      });
    },

    /* the sticker turns over */
    stickerReveal: function () {
      [1047, 1319, 1568, 2093].forEach(function (f, i) {
        note(f, i * 0.06, 0.5, 0.09);
      });
    },

    /* the page is complete */
    pageDone: function () {
      [523, 659, 784, 1047, 1319].forEach(function (f, i) {
        note(f, i * 0.1, 0.6, 0.13);
      });
    }
  };

  function play(name) {
    unlock();
    var fx = EFFECTS[name];
    if (fx) fx();
  }

  /* ---- voice ---------------------------------------------------------- */

  /* One narration channel. Previously `cache` held one Audio element per path,
     so a word, letter, spelling, sentence or cue could all continue playing at
     once. The generation makes callbacks captured by an older request inert,
     even if a browser delivers one after pause() or a screen transition. */
  var voiceEl = null;
  var voiceGeneration = 0;
  var voiceTimers = [];
  var voiceListeners = [];
  var completionActive = false;
  var pendingFinish = null;
  var voiceBlessed = false;

  /* Fixed lines from narration/just-in-case-1218.json. The key is the exact
     words on screen. Anything else stays silent: no speechSynthesis, no guess. */
  var LINE_SRC = 'assets/voice/v1218/';
  var LINES = {
    'Follow the line from the dot.': 'follow-the-line-from-the-dot-a408d6',
    'Stay on the line.': 'stay-on-the-line-5e2740',
    'Draw along the line.': 'draw-along-the-line-26aa99',
    'Action Words': 'action-words-1cc0d2',
    'Feelings & Emotions': 'feelings-emotions-4f24d1',
    'Shapes & Sizes': 'shapes-sizes-928428',
    'Describing Words': 'describing-words-81c34a',
    'Numbers & Amounts': 'numbers-amounts-149afc',
    'Position & Direction': 'position-direction-d067e8',
    'People & Family': 'people-family-355fd8',
    'Body & Senses': 'body-senses-0497fe',
    'Health & Care': 'health-care-e1055d',
    'Food & Drink': 'food-drink-a9704a',
    'Jobs & Helpers': 'jobs-helpers-490d7b',
    'Toys & Games': 'toys-games-e3d1a9',
    'Sports & Movement': 'sports-movement-7bf37f',
    'Music & Art': 'music-art-e6102f',
    'Technology & Tools': 'technology-tools-17d7d6',
    'Nature & Plants': 'nature-plants-767b5d',
    'Materials & Textures': 'materials-textures-07a7fd',
    'Which letters are in this word?': 'which-letters-are-in-this-word-59596f',
    'Spell it from the start.': 'spell-it-from-the-start-5dd545',
    'Not in this word.': 'not-in-this-word-2a2210',
    'Tap the glowing letter.': 'tap-the-glowing-letter-d51a1b',
    'First Words': 'first-words-5592c2',
    'Little Animals': 'little-animals-538bea',
    'Doing Words': 'doing-words-e6bc13',
    'People and Things': 'people-and-things-5fbac7',
    'Joining Words': 'joining-words-af9583',
    'Out and About': 'out-and-about-1df29e',
    'Counting and Time': 'counting-and-time-773a98',
    'Busy Words': 'busy-words-eec89d',
    'Story Words': 'story-words-b3da69',
    'My cards': 'my-cards-0c8ffc'
  };

  function clearVoiceListeners() {
    if (!voiceEl) return;
    voiceListeners.forEach(function (pair) {
      voiceEl.removeEventListener(pair[0], pair[1]);
    });
    voiceListeners = [];
  }

  function clearVoiceTimers() {
    voiceTimers.forEach(function (timer) { global.clearTimeout(timer); });
    voiceTimers = [];
  }

  /* Screen-lifetime timers (question/word progression). Unlike narration timers
     these survive a new narration — tapping replay while a word is celebrating
     must not strand the child on a locked word — and die only when the screen
     is left (stop()). */
  var screenGeneration = 0;
  var screenTimers = [];

  function later(delay, callback) {
    var generation = screenGeneration;
    var timer = global.setTimeout(function () {
      var at = screenTimers.indexOf(timer);
      if (at !== -1) screenTimers.splice(at, 1);
      if (generation === screenGeneration) callback();
    }, delay);
    screenTimers.push(timer);
    return timer;
  }

  function leaveScreen() {
    screenGeneration++;
    screenTimers.forEach(function (timer) { global.clearTimeout(timer); });
    screenTimers = [];
    completionActive = false;
    pendingFinish = null;
    stopVoice();
  }

  function stopVoice() {
    voiceGeneration++;
    clearVoiceTimers();
    clearVoiceListeners();
    if (!voiceEl) return;
    voiceEl.pause();
    try { voiceEl.currentTime = 0; } catch (e) { /* metadata may not be loaded */ }
  }

  function listen(type, handler) {
    voiceEl.addEventListener(type, handler);
    voiceListeners.push([type, handler]);
  }

  /* A delayed action that belongs to the current narration/screen lifecycle.
     Starting another narration or leaving the screen clears it; the generation
     check is the second guard for a callback already queued by the event loop. */
  function after(delay, callback) {
    var generation = voiceGeneration;
    var timer = global.setTimeout(function () {
      var at = voiceTimers.indexOf(timer);
      if (at !== -1) voiceTimers.splice(at, 1);
      if (generation === voiceGeneration) callback();
    }, delay);
    voiceTimers.push(timer);
    return timer;
  }

  /* Play a rendered clip if it exists. Silence is the correct behaviour when it
     does not — the child is never told a file is missing. */
  function playVoice(path, onFinished) {
    stopVoice();
    if (global.document.hidden) {
      if (onFinished) onFinished(false);
      return Promise.resolve(false);
    }
    if (missing[path]) {
      if (onFinished) onFinished(false);
      return Promise.resolve(false);
    }
    if (!voiceEl) {
      voiceEl = new Audio();
      voiceEl.preload = 'auto';
    }
    var generation = voiceGeneration;
    voiceEl.src = path;
    voiceEl.muted = false;
    voiceEl.volume = levels.voice;
    try { voiceEl.currentTime = 0; } catch (e) { /* not loaded yet */ }

    listen('error', function () {
      if (generation !== voiceGeneration) return;
      /* Changing src aborts the previous load. That is not a missing file. */
      var mediaError = voiceEl.error;
      if (mediaError && mediaError.code === 1) return;
      missing[path] = true;
      stopVoice();
      if (onFinished) onFinished(false);
    });
    listen('ended', function () {
      if (generation !== voiceGeneration) return;
      clearVoiceListeners();
      if (onFinished) onFinished(true);
    });

    var started = voiceEl.play();
    if (!started || !started.catch) return Promise.resolve(true);
    return started.then(function () {
      return generation === voiceGeneration;
    }).catch(function () {
      if (generation !== voiceGeneration) return false;
      missing[path] = true;
      stopVoice();
      if (onFinished) onFinished(false);
      return false;
    });
  }

  function say(path, onFinished) {
    /* A completed question owns the voice channel until its cheer and quiet
       gap have finished. Replay/card taps during that interval are harmless. */
    if (completionActive) {
      if (onFinished) onFinished(false);
      return Promise.resolve(false);
    }
    return playVoice(path, onFinished);
  }

  /* Speak a wired line, or call onFinished(false) when this screen has no clip.
     One element, so a new line stops the one before it. */
  function sayText(text, onFinished) {
    var id = LINES[text];
    if (!id) {
      if (onFinished) onFinished(false);
      return Promise.resolve(false);
    }
    return say(LINE_SRC + id + '.m4a', onFinished);
  }

  /* iPadOS Safari rejects play() on a fresh Audio element once the gesture is
     over, so a line that starts after a clip or a pause would be silent. The
     first touch plays this same element muted, then pauses it. */
  function blessVoice() {
    if (voiceBlessed) return;
    if (!voiceEl) {
      voiceEl = new Audio();
      voiceEl.preload = 'auto';
    }
    if (!voiceEl.src) {
      try { voiceEl.src = 'audio/letters/a.m4a'; } catch (e) { return; }
    }
    var generation = voiceGeneration;
    var previousVolume = voiceEl.volume;
    voiceEl.muted = true;
    voiceEl.volume = 0;
    var started;
    try { started = voiceEl.play(); } catch (e) {
      voiceEl.muted = false;
      voiceEl.volume = previousVolume;
      return;
    }
    voiceBlessed = true;
    function finish(ok) {
      /* A real line already took the element. It played inside the gesture,
         so leave it running and do not bless again. */
      if (generation !== voiceGeneration) return;
      if (!ok) voiceBlessed = false;
      else { try { voiceEl.pause(); } catch (e2) { /* already stopped */ } }
      voiceEl.muted = false;
      voiceEl.volume = previousVolume;
    }
    if (started && started.then) started.then(function () { finish(true); }, function () { finish(false); });
    else finish(true);
  }

  function completeWord(slug, callback, opts) {
    if (completionActive) return;
    completionActive = true;
    var generation = screenGeneration;
    pendingFinish = function () {
      pendingFinish = null;
      completionActive = false;
      callback();
    };

    function stillHere() { return generation === screenGeneration && completionActive; }
    function quietGap() {
      if (!stillHere()) return;
      later(1350, function () {
        if (!stillHere()) return;
        if (pendingFinish) pendingFinish();
      });
    }
    function cheer() {
      if (!stillHere()) return;
      playVoice('audio/cues/great-job.m4a', quietGap);
    }

    /* Keep §15's spelling recap, then add the owner's cheer. Neither can
       overlap because both use the single voice element in strict sequence.
       opts.recap === false skips the recap for a word that has none — an
       imported dictionary card (MyCards): audio/spell/ holds only the book's
       own hundred, and waiting on that 404 would add a dead pause the child
       hears as nothing happening. */
    if (opts && opts.recap === false) cheer();
    else playVoice('audio/spell/' + slug + '.m4a', cheer);
  }

  var VOICE = {
    word: function (slug) { return say('audio/words/' + slug + '.m4a'); },
    spell: function (slug) { return say('audio/spell/' + slug + '.m4a'); },
    letter: function (ch, onFinished) { return say('audio/letters/' + ch.toLowerCase() + '.m4a', onFinished); },
    /* The word used in a sentence about its own picture. Separate from word() on
       purpose: tapping the card says the word, tapping the badge says the sentence,
       and a child who only wants the word should never have to sit through one. */
    sentence: function (slug) { return say('audio/sentence/' + slug + '.m4a'); },
    /* An imported dictionary card (MyCards). `entry.aud` is resolved once, at
       join time: the local clip when the word is one of the book's own hundred,
       otherwise the word-book clip — online-only like every clip under audio/,
       the stated voice policy. No clip resolves to the same silence as any
       unrendered line here; the child is never told a file is missing. */
    card: function (entry) {
      if (!entry || !entry.aud) return Promise.resolve(false);
      return say(entry.aud);
    },
    cue: function (name) {
      return say('audio/cues/' + name.toLowerCase().replace(/[^a-z]+/g, '-') + '.m4a');
    },
    completeWord: completeWord,
    sayText: sayText,
    stop: leaveScreen,
    after: after,
    later: later
  };

  global.document.addEventListener('pointerdown', blessVoice, true);
  global.document.addEventListener('touchend', blessVoice, true);
  global.addEventListener('pagehide', leaveScreen);
  global.document.addEventListener('visibilitychange', function () {
    if (!global.document.hidden) return;
    /* A tab hidden mid-celebration must not strand the child on a finished
       word: skip the rest of the cheer and gap and move on, silently. */
    if (completionActive && pendingFinish) {
      var finish = pendingFinish;
      screenTimers.forEach(function (timer) { global.clearTimeout(timer); });
      screenTimers = [];
      stopVoice();
      finish();
      return;
    }
    leaveScreen();
  });

  global.WritingSound = {
    play: play,
    voice: VOICE,
    unlock: unlock,
    setLevel: function (kind, value) {
      levels[kind] = value;
      if (kind === 'effects' && master) master.gain.value = value;
    }
  };
})(window);
