/* Time Book — chapters.
 *
 * Built against time-book/CONCEPT.md. Chapter ids carry the concept's own section
 * numbers so the app stays greppable against the owner's brief:
 *
 *   c1  §2.2  How a clock works      — the mechanism, and the two-systems reveal
 *   c2  §2.3  Read the clock         — the seven-stage progression
 *       §2.4  ...with past and to    — merged into stage 6, not a separate chapter
 *   c3  §2.5  Any clock              — read a face you have never seen before
 *   c5  §2.7  How long?              — duration, drawn as an arc on the dial
 *   c4  §2.8  World Clock Explorer   — the same moment, different local times
 *
 * The menu lists chapters in the concept's order, so c5 appears before c4 there.
 * The ids follow the section numbers instead, which is what keeps this file
 * greppable against the brief — and is why the two orders differ.
 *
 * §2.1 and §2.6 are NOT built. See the task records for why; §2.6 in particular is
 * blocked on a decision no agent should make alone.
 *
 * The clock itself lives in clock.js. This file never draws a dial.
 */

(function () {
  'use strict';

  var CLOCK = window.TimeBookClock;
  var STORE_KEY = 'time-book-progress-v1';
  var CG={back:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',forward:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',up:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',down:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',check:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'};

  /* ------------------------------------------------------------------ *
   * Progress
   * ------------------------------------------------------------------ */

  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    } catch (err) {
      return {}; // Private browsing, or a corrupt value. Start fresh, never throw.
    }
  }

  function saveProgress(progress) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(progress));
    } catch (err) {
      /* Storage is full or blocked. The child can still play; only the ticks are
         lost, which is not worth interrupting anyone over. */
    }
  }

  var progress = loadProgress();

  function markDone(key) {
    progress[key] = true;
    saveProgress(progress);
  }

  /* ------------------------------------------------------------------ *
   * Speech — one short utterance at a time, and honest about failing.
   *
   * math-app learned that queued utterances run back to back with a ~5 ms seam,
   * so anything needing a pause has to be chained on `onend`. Nothing here speaks
   * more than one line, which sidesteps that problem class entirely.
   *
   * The harder problem is that speech can be *silently impossible*. Measured
   * 2026-08-17 in the embedded preview browser: `speechSynthesis` exists, 180
   * macOS voices enumerate, `speak()` is accepted, `speaking` goes true — and no
   * utterance ever starts. No error, no event, nothing to catch. Feature-detecting
   * the API therefore proves nothing.
   *
   * So availability is decided by evidence, not by detection: `speechWorks` stays
   * null until an utterance actually reports `start`, and flips to false if none
   * does. The UI then stops claiming to have a voice, which is the same rule the
   * storybook's picture-quality control follows -- a control that cannot deliver
   * hides itself rather than lying.
   * ------------------------------------------------------------------ */

  var speechOn = progress.speech !== false;
  var speechWorks = null;   // null = untested, true = heard it start, false = silent
  var lastSpoken = '';

  /* ------------------------------------------------------------------ *
   * Clips — the rendered voice, resolved by the sentence itself.
   *
   * WORLD-CLOCK-EXPLORER.md's rule, and the reason this layer exists at all:
   * until the bank is rendered the game is FULLY robot, and the day it is
   * rendered it is FULLY voiced. AUDIO-DIRECTION.md forbids a release where a
   * child hears a real voice for one line and `speechSynthesis` for the next, so
   * the gate below is deliberately all-or-nothing in two places:
   *
   *   - `clips.complete` is false while any clip in the bank is unbuilt, and a
   *     partial bank is ignored entirely rather than used for the lines it does
   *     cover. `tools/build-audio.py` sets that flag.
   *   - `speakLines` checks EVERY line before playing ANY of it. One missing
   *     sentence sends the whole run to the robot, rather than voicing two of
   *     three and switching mid-arrival.
   *
   * Resolution is by exact sentence, which is only safe because
   * `tools/check-voice-parity.js` proves the app and the bank say the same 1,588
   * strings. Run it after touching any wording here.
   *
   * A LATE MANIFEST MUST NOT LOSE THE FIRST LINE. The fetch is async and the
   * entry popup can speak before it lands, so `pending` holds the first request
   * and replays it once the map arrives -- a child who taps immediately gets the
   * voice, not the robot, and not silence.
   * ------------------------------------------------------------------ */

  var Clips = (function () {
    var texts = null;         // sentence -> id, null unless a COMPLETE bank landed
    var resolved = false;     // has the fetch finished, either way?
    var robotChapters = [];   // chapters that must stay all-robot
    var chapter = null;       // the chapter on screen, or null on the home screen
    var base = '';
    var element = null;
    var token = 0;            // invalidates in-flight handlers on interruption
    var pending = [];         // requests that arrived before the manifest did
    var chainToken = 0;       // cancels a v1218b run when something else speaks
    var chainDone = null;     // one callback for when that run finishes
    var chainActive = false;
    var blessGen = 0;         // a late unlock must not pause a real clip
    var blessed = false;
    var EXTRA = {};           // exact on-screen sentence -> assets/voice/v1218b file

    function load(onReady) {
      var request = new XMLHttpRequest();
      request.open('GET', 'audio/clips.json', true);
      request.onload = function () {
        try {
          var data = JSON.parse(request.responseText);
          /* `voiceReady`, NOT `complete`. They answer different questions and the
             difference is the whole gate: `complete` means every id in the bank
             has a clip, `voiceReady` means the bank covers everything THIS APP
             SAYS. On 2026-08-28 the first was true and the second was false --
             the bank is the World Clock Explorer's, and nothing has counted what
             the four teaching chapters speak. Gating on `complete` would have
             voiced c4 and left c1/c2/c3/c5 on the robot, which is exactly the
             mixed release AUDIO-DIRECTION.md forbids. */
          if (data && data.voiceReady && data.texts) {
            texts = data.texts;
            base = data.base || 'audio/clips/';
            robotChapters = data.robotChapters || [];
          }
        } catch (err) { texts = null; }
        flush();
        if (onReady) onReady(!!texts);
      };
      /* No manifest, no clips, no error to a child: the robot simply keeps the
         job it already had. */
      request.onerror = flush;
      try { request.send(); } catch (err) { texts = null; flush(); }
    }

    /* `resolved` is set here and NOWHERE else, and it means "the fetch finished",
       NOT "we got clips". Those are different, and conflating them is a bug that
       mutes the whole app: an incomplete bank leaves `texts` null on purpose, so
       a settled()-means-have-texts test would defer every line forever and the
       child would hear nothing at all -- worse than the robot this gate exists to
       fall back to. Every deferred request is replayed, not just the first. */
    function flush() {
      resolved = true;
      var waiting = pending;
      pending = [];
      for (var i = 0; i < waiting.length; i++) waiting[i]();
    }

    function settled() { return resolved; }

    /* Which chapter is on screen. Set before a chapter opens, cleared on the home
       screen. c5 is robot-only: its scene sentences cost 6.5x a Creator month and
       do not split, so it can never be fully voiced -- and its ANSWERS are in the
       bank, so playing "whatever we have" would put a robot question and a real
       voice on the same screen. Refusing wholesale is what keeps each chapter to
       one voice. */
    function setChapter(id) { chapter = id || null; }
    function robotOnly() {
      return chapter !== null && robotChapters.indexOf(chapter) !== -1;
    }
    function has(line) { return !!(texts && !robotOnly() && texts[line]); }
    function hasAll(lines) {
      if (!texts || robotOnly()) return false;
      for (var i = 0; i < lines.length; i++) if (!texts[lines[i]]) return false;
      return true;
    }

    function stop() {
      token++;
      chainToken++;
      chainActive = false;
      chainDone = null;
      if (element) {
        element.onended = null;
        element.onerror = null;
        try { element.pause(); } catch (err) {}
      }
    }

    /* One element for the life of the page. iPadOS will not play a freshly
       created Audio outside the tap that created it, so the first touch unlocks
       this one and every later line reuses it. */
    function audioEl() {
      if (!element) element = new Audio();
      return element;
    }

    function holdBless() {
      blessGen++;
      if (element) element.muted = false;
    }

    function hushSpeech() {
      try {
        if (window.speechSynthesis &&
            (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
          window.speechSynthesis.cancel();
        }
      } catch (err) {}
    }

    function arm() {
      if (blessed) return;
      blessed = true;
      var el = audioEl();
      var gen = blessGen;
      el.muted = true;
      /* play() with no src rejects on some WebKits and unlocks nothing, so the
         first touch plays a few silent samples instead. */
      if (!el.getAttribute('src') && !el.src) {
        try { el.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'; } catch (err) {}
      }
      function release() {
        if (gen !== blessGen) {
          el.muted = false;
          return;
        }
        try { el.pause(); } catch (err) {}
        el.muted = false;
      }
      try {
        var played = el.play();
        if (played && played.then) played.then(release).catch(function () { el.muted = false; });
        else release();
      } catch (err) {
        el.muted = false;
      }
    }

    document.addEventListener('pointerdown', arm);
    document.addEventListener('touchend', arm);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) return;
      stop();
      hushSpeech();
    });

    /* Play a run of sentences in order.
     *
     * Chained on `ended`, which -- unlike `speechSynthesis.onend`, whose failure
     * to fire is why the robot path queues everything at once -- is reliable on
     * an <audio> element. That reliability buys the thing the robot path could
     * not have: a real, chosen GAP between sentences. app.js's own note worried
     * that three queued utterances might read as one run-on; at ~5 ms they would.
     * Here the pause is explicit and audible.
     *
     * `onFail` runs if any clip errors mid-run, so a network hiccup falls back
     * rather than leaving a child halfway through an arrival.
     */
    function playAll(lines, onFail) {
      stop();
      holdBless();
      hushSpeech();
      var mine = ++token;
      var index = 0;
      audioEl();

      function next() {
        if (mine !== token) return;
        if (index >= lines.length) return;
        var line = lines[index++];
        element.onended = function () {
          if (mine !== token) return;
          if (index < lines.length) window.setTimeout(next, GAP_MS);
        };
        element.onerror = function () {
          if (mine !== token) return;
          token++;
          if (onFail) onFail();
        };
        element.src = base + texts[line] + '.m4a';
        var played = element.play();
        if (played && played.catch) {
          played.catch(function () {
            if (mine !== token) return;
            token++;
            if (onFail) onFail();
          });
        }
      }
      next();
      return true;
    }

    /* Long enough that two sentences do not run together, short enough that a
       child does not think it has stopped. Matches the beat a reader leaves at a
       full stop. NOT VERIFIED BY EAR -- the preview pane suspends audio, so this
       needs a real device, and it is one constant to change. */
    var GAP_MS = 320;

    /* v1218b clips: the sentences the big bank never bought (card blurbs, menu
       lines, feedback). Same element as the bank, so a new line stops the old
       one. A missing or blocked file is silence — never the robot. */
    function add(text, file) {
      if (text && file) EXTRA[text] = 'assets/voice/v1218b/' + file;
    }

    function hasExtra(text) { return !!EXTRA[text]; }

    function playChain(lines) {
      var list = [];
      var i;
      for (i = 0; i < lines.length; i++) {
        if (lines[i] && EXTRA[lines[i]]) list.push(lines[i]);
      }
      if (!speechOn || !list.length) return false;
      stop();
      chainActive = true;
      var mine = chainToken;
      var index = 0;
      holdBless();
      hushSpeech();

      function finish() {
        if (mine !== chainToken) return;
        chainActive = false;
        var done = chainDone;
        chainDone = null;
        if (done) done();
      }

      function next() {
        if (mine !== chainToken || !speechOn) {
          chainActive = false;
          return;
        }
        if (index >= list.length) return finish();
        var text = list[index++];
        lastSpoken = text;
        var el = audioEl();
        var moved = false;
        function advance() {
          if (moved || mine !== chainToken) return;
          moved = true;
          next();
        }
        el.onended = advance;
        el.onerror = advance;
        el.src = EXTRA[text];
        speechWorks = true;
        document.body.classList.remove('no-voice');
        refreshVoiceLabel();
        var played = el.play();
        if (played && played.catch) played.catch(advance);
      }
      next();
      return true;
    }

    function say(text) {
      if (!text || !EXTRA[text] || robotOnly()) return false;
      return playChain([text]);
    }

    function whenChainEnds(fn) {
      if (!chainActive) { fn(); return; }
      chainDone = fn;
    }

    /* After the bank clip now playing, say one v1218b line. A failed bank clip
       keeps its own robot fallback and does not also play this. */
    function followWith(text) {
      if (!element || !EXTRA[text] || !speechOn || robotOnly()) return;
      element.onended = function () { say(text); };
    }

    return {
      load: load, settled: settled, has: has, hasAll: hasAll,
      setChapter: setChapter, robotOnly: robotOnly,
      stop: stop, playAll: playAll,
      add: add, hasExtra: hasExtra, say: say, playChain: playChain,
      chainBusy: function () { return chainActive; },
      whenChainEnds: whenChainEnds, followWith: followWith,
      defer: function (fn) { if (resolved) fn(); else pending.push(fn); }
    };
  })();

  function speak(text, onVerdict) {
    lastSpoken = text;
    if (!speechOn) { if (onVerdict) onVerdict(false); return; }

    /* A v1218b line has its own clip. Sound off already returned. On the robot
       chapter, or if the file never plays, stay silent — do not read it with
       speechSynthesis. */
    if (Clips.hasExtra(text)) {
      if (!Clips.robotOnly()) Clips.say(text);
      if (onVerdict) onVerdict(!Clips.robotOnly());
      return;
    }

    /* A card line must not keep talking under a lesson, even while the clip
       map is still loading and this call is waiting to be replayed. */
    Clips.stop();

    /* The rendered voice first. If the manifest has not landed yet, hold this
       request rather than letting the robot answer a line the bank covers --
       the first thing a child taps must not be the one line in the wrong voice. */
    if (!Clips.settled()) {
      Clips.defer(function () { speak(text, onVerdict); });
      return;
    }
    if (Clips.has(text)) {
      var spoke = Clips.playAll([text], function () { robotSpeak(text, onVerdict); });
      if (spoke) {
        speechWorks = true;
        document.body.classList.remove('no-voice');
        refreshVoiceLabel();
        if (onVerdict) onVerdict(true);
        return;
      }
    }
    robotSpeak(text, onVerdict);
  }

  /* The answer clip, then the bare-clock hint. The hint is on screen with the
     answer; it waits until that clip ends so the two never talk at once. */
  function speakThenLine(answer, follow) {
    if (!speechOn) return;
    if (!Clips.settled()) {
      Clips.defer(function () { speakThenLine(answer, follow); });
      return;
    }
    if (Clips.robotOnly() || !Clips.has(answer)) {
      speak(answer);
      return;
    }
    speak(answer);
    Clips.followWith(follow);
  }

  function robotSpeak(text, onVerdict) {
    Clips.stop();
    if (!speechOn || !('speechSynthesis' in window) ||
        typeof window.SpeechSynthesisUtterance !== 'function') {
      if (onVerdict) onVerdict(false);
      return;
    }

    try {
      /* Cancel only when something is genuinely in flight. Calling cancel() and
         speak() back to back in the same tick is a documented way to wedge the
         queue: `speaking` stays true and nothing ever starts again. */
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }

      var utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      utterance.pitch = 1.05;

      var settled = false;

      /* A "worked" verdict is permanent; a "silent" one is provisional.
         Two ways the naive version wrongly muted a device that speaks fine:
           - An utterance cancelled mid-flight never fires `start`, and cancelling
             is routine here (a new question interrupts the previous line). That
             must not demote a device already known to speak.
           - Some devices take well over a second to begin, notably Android
             fetching a network voice, so a late `start` has to be able to correct
             a pessimistic timeout.
         Hence: `true` always wins and can arrive late; `false` only sticks while
         we have never once heard a voice start. */
      function verdict(worked) {
        if (worked) {
          speechWorks = true;
          document.body.classList.remove('no-voice');
        } else if (speechWorks === null) {
          speechWorks = false;
          document.body.classList.add('no-voice');
        }
        refreshVoiceLabel();
        if (!settled) {
          settled = true;
          if (onVerdict) onVerdict(speechWorks === true);
        }
      }

      utterance.onstart = function () { verdict(true); };
      utterance.onerror = function () { verdict(false); };
      window.speechSynthesis.speak(utterance);

      /* Nothing started in time: stop claiming a voice this device may not have.
         Three seconds, not one -- long enough for a network voice to spin up, and
         still short enough that a child is not left waiting on a dead button. */
      setTimeout(function () { verdict(false); }, 3000);
    } catch (err) {
      if (speechWorks === null) {
        speechWorks = false;
        document.body.classList.add('no-voice');
      }
      refreshVoiceLabel();
      if (onVerdict) onVerdict(false);
    }
  }

  /* Several sentences, in order, as separate utterances.
   *
   * Two rules pull against each other here and both are obeyed. One sentence per
   * utterance -- punctuation inside a single string buys almost no pause. And
   * never chain playback on `onend`, which has been observed not to fire, leaving
   * a child with the first line and then silence. So the whole run is handed to
   * the platform queue at once: it orders them, and nothing here has to be told
   * that a line finished.
   *
   * `cancel()` happens once, before the first line, rather than once per line --
   * the single-line `speak()` above cancels every time, which would leave only
   * the last sentence of a three-sentence arrival.
   *
   * NOT VERIFIED BY EAR. No browser in the session that built this produces
   * audible speech, and the preview pane keeps pages hidden, which suspends audio
   * outright. math-app measured roughly a 5 ms seam between queued utterances;
   * whether three sentences separated by that read as three sentences or as one
   * run-on needs a real device. If they run together the fix is a pause between
   * clips at playback, not punctuation inside them.
   */
  function speakLines(lines) {
    lines = (lines || []).filter(Boolean);
    if (!lines.length) return;
    lastSpoken = lines.join(' ');
    if (!speechOn) return;
    Clips.stop();

    if (!Clips.settled()) {
      Clips.defer(function () { speakLines(lines); });
      return;
    }
    /* EVERY line, or none of them. Voicing two sentences of a three-sentence
       arrival and handing the third to the robot is exactly the mixed release
       AUDIO-DIRECTION.md forbids, and it would be more jarring mid-sentence-run
       than an all-robot arrival. */
    if (Clips.hasAll(lines)) {
      var spoke = Clips.playAll(lines, function () { robotLines(lines); });
      if (spoke) {
        speechWorks = true;
        document.body.classList.remove('no-voice');
        refreshVoiceLabel();
        return;
      }
    }
    robotLines(lines);
  }

  function robotLines(lines) {
    Clips.stop();
    if (!speechOn || !('speechSynthesis' in window) ||
        typeof window.SpeechSynthesisUtterance !== 'function') return;

    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
      lines.forEach(function (line, index) {
        var utterance = new SpeechSynthesisUtterance(line);
        utterance.rate = 0.9;
        utterance.pitch = 1.05;
        /* Only the first line reports whether this device speaks at all; the rest
           are queued behind it and would say nothing new. */
        if (index === 0) {
          utterance.onstart = function () {
            speechWorks = true;
            document.body.classList.remove('no-voice');
            refreshVoiceLabel();
          };
        }
        window.speechSynthesis.speak(utterance);
      });
    } catch (err) {
      /* A device that throws here is one the verdict logic has already handled,
         or will on the next single-line prompt. Never let it break a screen. */
    }
  }

  /* The voice button may be on screen when a verdict lands (or lands late), so it
     is re-read from the single source of truth rather than left stale. Skipped
     while the "Listen…" probe is up: toggleVoice's own callback owns putting the
     state label back, and overwriting here would flash a different label first. */
  function refreshVoiceLabel() {
    var button = document.querySelector('.voice-button');
    if (button && !button.dataset.probe) setVoiceLabel(button);
  }

  function replayButton() {
    return h('button', {
      class: 'replay-button',
      type: 'button',
      'aria-label': 'Say that again',
      onclick: function () { if (lastSpoken) speak(lastSpoken); }
    }, [icon('speaker')]);
  }

  /* Pairs a prompt with a replay control. A spoken prompt a slow reader missed is
     worse than no spoken prompt, because there is no way back to it. Hidden by the
     `no-voice` class once speech has been shown not to work. */
  function promptRow(promptNode) {
    return h('div', { class: 'prompt-row' }, [promptNode, replayButton()]);
  }

  /* ------------------------------------------------------------------ *
   * Drawn icons — no emoji in the UI (owner rule, 2026-10-20)
   *
   * Every emoji a child could see is a small inline SVG drawn in this app's
   * own hand instead: rounded strokes on a 24x24 grid, currentColor so an icon
   * takes its button's own colour, sized in em so it keeps the line box the
   * emoji used to occupy (`.ui-icon`, styles.css). A system emoji is chrome
   * pretending to be art -- a grey metal speaker on macOS, something else
   * again on the iPad -- and a flag emoji is worse: Windows prints the letter
   * pair "TH" where the flag should be.
   *
   * Each entry is a list of [tag, attrs]. The <g> in icon() supplies the
   * rounded stroke; a shape that wants to be solid says so in its own attrs.
   * ------------------------------------------------------------------ */

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var ICONS = {
    /* The one speaker shape the book uses, with a slash for muted -- same
       geometry as writing-book/vocab.js and math-app/magic-spelling.html, so
       "say that again" reads as the same control in every app it appears in. */
    speaker: [
      ['path', { d: 'M11 5 6 9H3v6h3l5 4V5z', fill: 'currentColor', stroke: 'none' }],
      ['path', { d: 'M15.5 8.5a5 5 0 0 1 0 7' }],
      ['path', { d: 'M18.5 6a9 9 0 0 1 0 12' }]
    ],
    muted: [
      ['path', { d: 'M11 5 6 9H3v6h3l5 4V5z', fill: 'currentColor', stroke: 'none' }],
      ['line', { x1: 16, y1: 9, x2: 22, y2: 15 }],
      ['line', { x1: 22, y1: 9, x2: 16, y2: 15 }]
    ],
    home: [
      ['path', { d: 'M4 11.6 12 5l8 6.6' }],
      ['path', { d: 'M6.3 10.3v8.4a1 1 0 0 0 1 1h9.4a1 1 0 0 0 1-1v-8.4' }],
      ['path', { d: 'M10.4 19.7v-4.9h3.2v4.9' }]
    ],
    pin: [
      ['path', { d: 'M12 21s-6.5-5.2-6.5-10a6.5 6.5 0 0 1 13 0C18.5 15.8 12 21 12 21z' }],
      ['circle', { cx: 12, cy: 10.6, r: 2.4 }]
    ],
    clockface: [
      ['circle', { cx: 12, cy: 12, r: 8.5 }],
      ['path', { d: 'M12 7.6V12l3.2 1.9' }]
    ],
    dice: [
      ['rect', { x: 4.2, y: 4.2, width: 15.6, height: 15.6, rx: 3.6 }],
      ['circle', { cx: 8.6, cy: 8.6, r: 1.35, fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: 12, cy: 12, r: 1.35, fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: 15.4, cy: 15.4, r: 1.35, fill: 'currentColor', stroke: 'none' }]
    ],
    bulb: [
      ['path', { d: 'M12 3.6a5.8 5.8 0 0 1 3.5 10.4c-.7.5-1 1.2-1 2h-5c0-.8-.3-1.5-1-2A5.8 5.8 0 0 1 12 3.6z' }],
      ['path', { d: 'M9.8 18.9h4.4' }],
      ['path', { d: 'M10.6 21.1h2.8' }]
    ],
    /* c5's scenarios, one drawing per DOINGS row in elapsed.js. */
    car: [
      ['path', { d: 'M3.6 16.4v-3.1a1.6 1.6 0 0 1 1.3-1.6l2.7-.5 1.9-3A2 2 0 0 1 11.2 7h3a2 2 0 0 1 1.7.9l1.9 3 2.6.5a1.6 1.6 0 0 1 1.3 1.6v3.4H3.6z' }],
      ['circle', { cx: 8.1, cy: 17.9, r: 1.5 }],
      ['circle', { cx: 15.9, cy: 17.9, r: 1.5 }]
    ],
    walk: [
      ['circle', { cx: 13.2, cy: 4.1, r: 1.9 }],
      ['path', { d: 'M12.8 6.5 11 12.2' }],
      ['path', { d: 'M11 12.2l3.3 2.1.7 5.3' }],
      ['path', { d: 'M11 12.2 8.1 15.3l-.6 4.6' }],
      ['path', { d: 'M12.2 8.4l3.9 2.3' }],
      ['path', { d: 'M12.2 8.4 8.4 9.8' }]
    ],
    cupcake: [
      ['path', { d: 'M6.4 13.2a5.6 5.6 0 0 1 11.2 0' }],
      ['path', { d: 'M7.4 13.2l1 6a1.3 1.3 0 0 0 1.3 1.1h4.6a1.3 1.3 0 0 0 1.3-1.1l1-6' }],
      ['circle', { cx: 12, cy: 5.4, r: 1.5 }]
    ],
    book: [
      ['path', { d: 'M12 6.6C10.4 5.1 8 4.6 4.4 4.9a.8.8 0 0 0-.7.8v11.6c0 .4.3.8.8.8 3.3-.2 5.9.2 7.5 1.7 1.6-1.5 4.2-1.9 7.5-1.7.5 0 .8-.4.8-.8V5.7a.8.8 0 0 0-.7-.8C16 4.6 13.6 5.1 12 6.6z' }],
      ['path', { d: 'M12 6.6v12.4' }]
    ],
    puzzle: [
      ['path', { d: 'M4 8.6h4.1a2.3 2.3 0 1 1 4.6 0H20V21h-7.6a2.3 2.3 0 1 0-4.6 0H4z' }]
    ],
    piano: [
      ['rect', { x: 3.6, y: 6.6, width: 16.8, height: 10.8, rx: 1.6 }],
      ['path', { d: 'M3.6 12.6h16.8' }],
      ['path', { d: 'M9.2 12.6v4.8M14.8 12.6v4.8' }],
      ['rect', { x: 7.2, y: 6.6, width: 3.2, height: 4, rx: 1, fill: 'currentColor', stroke: 'none' }],
      ['rect', { x: 13.6, y: 6.6, width: 3.2, height: 4, rx: 1, fill: 'currentColor', stroke: 'none' }]
    ],
    swim: [
      ['circle', { cx: 7.4, cy: 7.2, r: 2.1 }],
      ['path', { d: 'M3 14.2c1.7-2.9 4.6-4.2 7.7-3.6 2.4.5 4.3-.3 5.6-2.2' }],
      ['path', { d: 'M2.8 17.3q2.3-2.3 4.6 0t4.6 0t4.6 0t4.6 0' }],
      ['path', { d: 'M5.5 20.4q2.3-2.3 4.6 0t4.6 0t4.6 0' }]
    ],
    film: [
      ['path', { d: 'M3.8 9.8 5.6 5h14.8l-1.8 4.8H3.8z' }],
      ['rect', { x: 3.8, y: 9.8, width: 16.6, height: 9, rx: 1.6 }],
      ['path', { d: 'M8.9 9.2 7.6 5.7M13.2 9.2 11.9 5.7M17.5 9.2 16.2 5.7' }]
    ],
    party: [
      ['rect', { x: 5.2, y: 12.4, width: 13.6, height: 6, rx: 1.4 }],
      ['path', { d: 'M5.2 15.3q1.7 1.7 3.4 0t3.4 0t3.4 0t3.4 0' }],
      ['path', { d: 'M12 12.4V8.9' }],
      ['path', { d: 'M12 5.9c.9.6 1.5 1.2 1.5 2a1.5 1.5 0 0 1-3 0c0-.8.6-1.4 1.5-2z' }]
    ],
    train: [
      ['rect', { x: 4.4, y: 9.6, width: 15.2, height: 7.4, rx: 1.5 }],
      ['rect', { x: 6, y: 5.8, width: 3, height: 3.8, rx: .8 }],
      ['rect', { x: 13, y: 11.4, width: 4.2, height: 3, rx: .8 }],
      ['circle', { cx: 8, cy: 18.6, r: 1.7 }],
      ['circle', { cx: 15.6, cy: 18.6, r: 1.7 }],
      ['path', { d: 'M3.4 21.4h17.2' }]
    ]
  };

  function icon(name) {
    var root = document.createElementNS(SVG_NS, 'svg');
    root.setAttribute('viewBox', '0 0 24 24');
    root.setAttribute('class', 'ui-icon');
    root.setAttribute('aria-hidden', 'true');
    var g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('fill', 'none');
    g.setAttribute('stroke', 'currentColor');
    g.setAttribute('stroke-width', '2.2');
    g.setAttribute('stroke-linecap', 'round');
    g.setAttribute('stroke-linejoin', 'round');
    (ICONS[name] || []).forEach(function (shape) {
      var node = document.createElementNS(SVG_NS, shape[0]);
      Object.keys(shape[1]).forEach(function (key) {
        node.setAttribute(key, shape[1][key]);
      });
      g.appendChild(node);
    });
    root.appendChild(g);
    return root;
  }

  /* An icon followed by its caption, as children rather than one textContent,
     so a label can carry both without string-building SVG into text. */
  function labelChildren(label) {
    return [icon(label.icon), document.createTextNode(' ' + label.text)];
  }

  /* ------------------------------------------------------------------ *
   * Small DOM helpers
   * ------------------------------------------------------------------ */

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === 'class') node.className = attrs[key];
        else if (key === 'text') node.textContent = attrs[key];
        else if (key === 'html') node.innerHTML = attrs[key];
        else if (key.slice(0, 2) === 'on') node.addEventListener(key.slice(2), attrs[key]);
        else node.setAttribute(key, attrs[key]);
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.appendChild(child);
    });
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /* The choice grid picks its column count off this, so four options sit as a tidy
     2x2 instead of three-plus-an-orphan. Called once per question, after the
     options have been appended. */
  function countChoices(node) {
    node.dataset.count = node.children.length;
  }

  function shuffle(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var swap = out[i];
      out[i] = out[j];
      out[j] = swap;
    }
    return out;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  var screen = document.getElementById('screen');

  /* ------------------------------------------------------------------ *
   * Home
   * ------------------------------------------------------------------ */

  var CHAPTERS = [
    {
      id: 'c1',
      section: '§2.2',
      title: 'How a clock works',
      blurb: 'Two hands, one circle, and the secret that the numbers mean two things at once.',
      preview: { minutes: 9 * 60 },
      open: openMechanism
    },
    {
      id: 'c2',
      section: '§2.3',
      title: 'Read the clock',
      blurb: 'Seven steps: from o’clock all the way to any single minute, past and to.',
      menu: 'Seven steps. Start at one.',
      preview: { minutes: 3 * 60 + 15 },
      open: openProgression
    },
    {
      id: 'c3',
      section: '§2.5',
      title: 'Any clock',
      blurb: 'Tick marks, Roman numerals, a digital screen — and a clock with no numbers at all.',
      menu: 'A clock you have never seen before is still a clock.',
      preview: { minutes: 7 * 60 + 45, face: 'ticks' },
      open: openAnyClock
    },
    {
      id: 'c5',
      section: '§2.7',
      title: 'How long?',
      blurb: 'Leave at 3:20 and the drive takes 25 minutes. What will the clock say?',
      /* The preview carries the chapter's own idea: a dial with a journey drawn on
         it, which no other card on this screen shows. */
      preview: { minutes: 200, sweep: 25 },
      open: openElapsed
    },
    {
      id: 'c4',
      section: '§2.8',
      title: 'World Clock Explorer',
      blurb: 'The same moment, all over the Earth. Tap a place and watch the hands move.',
      preview: { minutes: 10 * 60 + 45, ring: true },
      open: openWorldClock
    }
  ];

  /* Sentences that have a v1218b clip. The same constant is what the child
     reads, so the clip cannot drift from the screen. */
  var WORLD_NOTE = 'The same moment, all over the Earth. Only the clocks disagree.';
  var STEP_YOURS = 'This step is yours.';
  var STEP_CLOSE = 'Close. Try this step once more.';
  var BARE_HINT = 'Straight up is 12. The short hand is the hour, even with nothing to point at.';
  var CLOCK_READ = 'You can read this clock.';
  var WHICH_CLOCK = 'Which clock is showing this time?';

  function findChapter(id) {
    for (var i = 0; i < CHAPTERS.length; i++) {
      if (CHAPTERS[i].id === id) return CHAPTERS[i];
    }
    return null;
  }

  function openHome() {
    /* The home screen belongs to no chapter, so nothing is robot-gated here.
       Leaving a chapter stops whatever was speaking. */
    Clips.setChapter(null);
    Clips.stop();
    try {
      if (window.speechSynthesis &&
          (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
        window.speechSynthesis.cancel();
      }
    } catch (err) {}
    clear(screen);

    var cards = CHAPTERS.map(function (chapter) {
      var done = countDone(chapter.id);
      var preview = h('div', { class: 'card-clock' });

      var card = h('button', {
        class: 'chapter-card',
        type: 'button',
        onclick: function () {
          /* Title, blurb, and the menu line when that screen has one. The tap
             is the gesture; a later tap stops this run. */
          var lines = [chapter.title, chapter.blurb];
          if (chapter.menu) lines.push(chapter.menu);
          Clips.playChain(lines);
          Clips.setChapter(chapter.id);
          chapter.open();
        }
      }, [
        preview,
        h('h2', { text: chapter.title }),
        h('p', { text: chapter.blurb }),
        done ? h('span', { class: 'card-done', html: CG.check + ' ' + done }) : null
      ]);

      /* A live clock on every card, each showing a different time, so the home
         screen already looks like the thing the book is about. Each chapter
         carries its own preview: this was a ternary chain on the chapter id, and
         a fourth chapter fell off the end of it and silently borrowed c3's. */
      var previewClock = new CLOCK.Clock(preview, {
        minutes: chapter.preview.minutes,
        face: chapter.preview.face || 'numbers',
        ring: chapter.preview.ring === true
      });
      /* Only §2.7's card asks for one, and it is the whole reason that chapter looks
         different from the others at a glance. */
      if (chapter.preview.sweep) {
        previewClock.setSweep(chapter.preview.minutes, chapter.preview.sweep);
      }

      return card;
    });

    /* Owner, 2026-08-26: "add back button to test hub for the test apps too." It sits on
       the home screen only -- a chapter already has "\u2039 Book" back to here, so the way
       out is one more tap of the same idea rather than a second button on every screen.
       It reads "\u2039 Test Apps" for the same reason the chapter button reads "\u2039 Book":
       this book names where a button GOES. Absolute URL on purpose: published, /time-book/
       and /test-apps/ are siblings; in the repo the hub lives under site/, so a relative
       link would work live and 404 in every local preview. */
    screen.appendChild(h('div', { class: 'home' }, [
      h('div', { class: 'home-toolbar' }, [
        (function () {
          /* The shared back button (INTERACTION-DIRECTION.md "The way out", 2026-10-23). */
          var a = h('a', { class: 'cg-back', href: 'https://veeranuchlee.github.io/children-apps/', 'aria-label': 'Back to Children Games' });
          a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          return a;
        })(),
        h('button', {
          class: 'voice-button home-voice',
          type: 'button',
          'aria-label': speechOn && speechWorks !== false ? 'Voice is on' : 'Voice is off',
          'aria-pressed': String(speechOn && speechWorks !== false),
          onclick: function (event) { toggleVoice(event.currentTarget); }
        }, [icon(voiceLabel().icon)])
      ]),
      h('header', { class: 'home-head' }, [
        h('h1', { class: 'title', text: 'Time Book' }),
        h('p', { class: 'subtitle', text: 'Learn to read any clock in the world.' })
      ]),
      h('div', { class: 'chapter-grid' }, cards)
    ]));
  }

  /* The label states the ACTION, not just the state. "Voice is on" reads as a
     status, so tapping it to hear something is the natural thing to try -- and the
     old version answered that tap by silently switching the voice OFF, which is
     exactly how you end up with an app that seems to have no sound at all. */
  function voiceLabel() {
    if (speechWorks === false) return { icon: 'muted', text: 'This device has no voice' };
    return speechOn
      ? { icon: 'speaker', text: 'Voice is on — tap to mute' }
      : { icon: 'muted', text: 'Muted — tap to hear the voice' };
  }

  /* Every writer of the voice button's label goes through here, so the drawn
     speaker and the words can never fall out of step. */
  function setVoiceLabel(button, label) {
    label = label || voiceLabel();
    clear(button);
    button.appendChild(icon(label.icon));
    button.setAttribute('aria-label', speechOn && speechWorks !== false ? 'Voice is on' : 'Voice is off');
    button.setAttribute('aria-pressed', String(speechOn && speechWorks !== false));
  }

  function toggleVoice(button) {
    speechOn = !speechOn;
    progress.speech = speechOn;
    saveProgress(progress);

    if (!speechOn) {
      /* Stop what is playing NOW. The robot path is cancelled by the next
         speak(); a clip is an <audio> element that would happily keep going,
         so muting has to reach it directly or the tap appears to do nothing. */
      Clips.stop();
      try {
        if (window.speechSynthesis &&
            (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
          window.speechSynthesis.cancel();
        }
      } catch (err) {}
      delete button.dataset.probe;
      setVoiceLabel(button);
      return;
    }

    /* Turning the voice on says something straight away. Two reasons: the tap that
       asked for sound should produce sound, and this is the only honest moment to
       find out whether the device speaks at all -- a verdict needs a real utterance
       inside a real user gesture, which is also what iOS Safari requires before it
       will speak at all. */
    setVoiceLabel(button, { icon: 'speaker', text: 'Listen…' });
    button.dataset.probe = '1';
    speak('Voice is on. I will read the questions to you.', function () {
      delete button.dataset.probe;
      setVoiceLabel(button);
    });
  }

  function countDone(chapterId) {
    return Object.keys(progress).filter(function (key) {
      return key.indexOf(chapterId + ':') === 0;
    }).length;
  }

  function chapterFrame(heading, note, body) {
    clear(screen);
    screen.appendChild(h('div', { class: 'chapter' }, [
      h('header', { class: 'chapter-head' }, [
        (function () {
          var button = h('button', { class: 'back-button cg-back', type: 'button', 'aria-label': 'Back to the book', onclick: openHome });
          button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          return button;
        })(),
        h('span', { class: 'cg-back-slot', 'aria-hidden': 'true' }),
        h('div', { class: 'chapter-titles' }, [
          h('h1', { text: heading }),
          note ? h('p', { text: note }) : null
        ])
      ]),
      body
    ]));
  }

  /* ================================================================== *
   * c1 — §2.2 How a clock works
   *
   * A five-step guided reveal. The order is the argument: one hand alone is
   * understandable, two hands are a system, and the minute ring is the thing
   * almost every clock book leaves out.
   * ================================================================== */

  var MECHANISM_STEPS = [
    {
      key: 'hour',
      title: 'The short hand tells the hour',
      body: 'Drag the short fat hand. It walks around the circle once, past all twelve numbers. ' +
            'Where it points is the hour.',
      face: 'numbers', ring: false, step: 60, hands: 'hour',
      say: function (minutes) { return CLOCK.spoken(minutes); }
    },
    {
      key: 'between',
      title: 'It can point between two numbers',
      body: 'Now it moves in smaller steps. Halfway between 3 and 4 is not three, and it is not ' +
            'four. It is somewhere inside the hour.',
      face: 'numbers', ring: false, step: 15, hands: 'hour',
      say: function (minutes) { return CLOCK.spoken(minutes); }
    },
    {
      key: 'minute',
      title: 'The long hand counts minutes',
      body: 'Drag the long thin hand all the way round. That whole trip is one hour — sixty ' +
            'minutes. Watch what the short hand does while you drag.',
      face: 'numbers', ring: false, step: 1, hands: 'both',
      say: function (minutes) { return CLOCK.digital(minutes); }
    },
    {
      key: 'ring',
      title: 'The numbers mean two things',
      body: 'Here is the secret. Every number is an hour for the short hand — and a jump of five ' +
            'minutes for the long hand. The 3 means three o’clock, and it also means fifteen ' +
            'minutes. Both systems live on one face.',
      face: 'numbers', ring: true, step: 5, hands: 'both',
      say: function (minutes) { return CLOCK.digital(minutes); }
    },
    {
      key: 'free',
      title: 'Try it yourself',
      body: 'Move both hands anywhere. The clock will always tell you what it says.',
      face: 'numbers', ring: true, step: 1, hands: 'both',
      say: function (minutes) { return CLOCK.spoken(minutes); }
    }
  ];

  function openMechanism() {
    var index = 0;
    var clock = null;

    var stage = h('div', { class: 'stage' });
    var readout = h('div', { class: 'readout' });
    var copy = h('div', { class: 'copy' });
    var dots = h('div', { class: 'step-dots' });
    var nextButton = h('button', { class: 'primary-button', type: 'button', html: 'Next ' + CG.forward });

    nextButton.addEventListener('click', function () {
      markDone('c1:' + MECHANISM_STEPS[index].key);
      if (index < MECHANISM_STEPS.length - 1) {
        index += 1;
        renderStep();
      } else {
        openHome();
      }
    });

    function renderReadout() {
      var step = MECHANISM_STEPS[index];
      clear(readout);
      readout.appendChild(h('strong', { text: step.say(clock.minutes) }));
      if (step.hands === 'both') {
        readout.appendChild(h('span', { text: CLOCK.spoken(clock.minutes) }));
      }
    }

    function renderStep() {
      var step = MECHANISM_STEPS[index];

      clear(stage);
      clear(copy);
      clear(dots);

      copy.appendChild(h('h2', { text: step.title }));
      copy.appendChild(h('p', { text: step.body }));

      clock = new CLOCK.Clock(stage, {
        minutes: clock ? clock.minutes : 9 * 60,
        face: step.face,
        ring: step.ring,
        step: step.step,
        draggable: true,
        onChange: renderReadout
      });

      /* Steps that are about the hour hand hide the minute hand outright. Leaving
         it on screen but inert would invite the child to drag a dead hand. */
      stage.querySelector('.clock').classList.toggle('clock--hour-only', step.hands === 'hour');

      MECHANISM_STEPS.forEach(function (other, i) {
        dots.appendChild(h('i', { class: i === index ? 'is-current' : (i < index ? 'is-past' : '') }));
      });

      nextButton.innerHTML = index < MECHANISM_STEPS.length - 1 ? 'Next ' + CG.forward : 'Finish ' + CG.check;
      renderReadout();
      // Title and body as ONE utterance. The instruction is the useful part to
      // hear, and a single utterance avoids the back-to-back seam entirely.
      // The opening card line is already playing; let it finish, then teach.
      var lesson = step.title + '. ' + step.body;
      if (index === 0 && Clips.chainBusy()) {
        Clips.whenChainEnds(function () {
          if (index === 0) speak(lesson);
        });
      } else {
        speak(lesson);
      }
    }

    chapterFrame('How a clock works', '§2.2', h('div', { class: 'mechanism' }, [
      stage, readout, promptRow(copy), dots, nextButton
    ]));

    renderStep();
  }

  /* ================================================================== *
   * c2 — §2.3 the seven-step progression, with §2.4's naming as step 6
   *
   * Each stage sets a snap step and a pool of times. Two task directions run
   * throughout, because reading a clock and setting one are different skills and
   * a child who can only do the first has not finished learning.
   * ================================================================== */

  /* `show` is the time this step's menu picture displays. They all share the 3
     o'clock hour deliberately, so that reading down the list the ONLY thing that
     changes is the minute hand getting more particular: straight up, half turn,
     quarter, a five, an odd minute. That is the progression, drawn rather than
     described -- a child who cannot yet read "Quarters" can still see which row
     matches the clock they are looking at. */
  var STAGES = [
    { key: 's1', name: 'O’clock',         step: 60, pool: everyHour,    naming: false, show: 180 },
    { key: 's2', name: 'Half past',       step: 30, pool: everyHalf,    naming: false, show: 210 },
    { key: 's3', name: 'Quarters',        step: 15, pool: everyQuarter, naming: false, show: 195 },
    { key: 's4', name: 'Five minutes',    step: 5,  pool: everyFive,    naming: false, show: 200 },
    { key: 's5', name: 'Every minute',    step: 1,  pool: everyMinute,  naming: false, show: 187 },
    { key: 's6', name: 'Past and to',     step: 5,  pool: everyFive,    naming: true,  show: 225 },
    { key: 's7', name: 'Any time at all', step: 1,  pool: everyMinute,  naming: true,  show: 223 }
  ];

  function everyHour()    { return Math.floor(Math.random() * 12) * 60; }
  function everyHalf()    { return Math.floor(Math.random() * 24) * 30; }
  function everyQuarter() { return Math.floor(Math.random() * 48) * 15; }
  function everyFive()    { return Math.floor(Math.random() * 144) * 5; }
  function everyMinute()  { return Math.floor(Math.random() * 720); }

  var ROUND_LENGTH = 6;

  function openProgression() {
    openStagePicker();
  }

  function openStagePicker() {
    var buttons = STAGES.map(function (stage, i) {
      var done = progress['c2:' + stage.key];
      var preview = h('div', { class: 'row-clock' });

      var button = h('button', {
        class: 'stage-button' + (done ? ' is-done' : ''),
        type: 'button',
        onclick: function () { runRound(stage); }
      }, [
        h('span', { class: 'stage-number', text: String(i + 1) }),
        preview,
        h('span', { class: 'stage-name', text: stage.name }),
        done ? h('span', { class: 'stage-tick', html: CG.check }) : null
      ]);

      new CLOCK.Clock(preview, { minutes: stage.show, face: 'numbers' });
      return button;
    });

    chapterFrame('Read the clock', findChapter('c2').menu,
      h('div', { class: 'stage-list' }, buttons));
    /* From the home card the menu line is already in the chain. "All steps"
       opens this screen on its own, and that is when it speaks. */
    if (!Clips.chainBusy()) Clips.say(findChapter('c2').menu);
  }

  /* Distractors are the whole teaching value of a multiple-choice question, and
     they also decide how hard a step actually is -- which is where this went wrong.
     `granularity` is the stage's own snap step, in minutes.

     COARSE STEPS GET DISTRACTORS ON THEIR OWN GRID. Step 1 is called "O'clock",
     and it used to show 9:00 against 8:55 / 9:05 / 12:45: a five-minute
     discrimination, which is step 4's skill. Every step was therefore as hard as
     step 5 and the seven-step ladder was fiction. On the coarse steps the wrong
     answers are now other times a child at that step can actually name -- other
     o'clocks, other half hours, other quarters.

     FINE STEPS GET THE REAL CONFUSIONS, because by then they are the content:
       - hands swapped        (3:05 read as 1:15) — by far the commonest error
       - the wrong hour on a "to" time (quarter to four read as quarter to three)
       - five minutes out
       - an hour out
     Every one of those lands on the five-minute grid or finer, so they belong from
     step 4 down and nowhere above it.

     Anything colliding with the right answer is dropped, not nudged. */
  function distractors(minutes, granularity) {
    var hour = Math.floor(minutes / 60) % 12;
    var minute = minutes % 60;
    var out = [];

    if (granularity >= 15) {
      [granularity, -granularity, granularity * 2, -granularity * 2, 60, -60]
        .forEach(function (delta) {
          var value = CLOCK.clampMinutes(minutes + delta);
          if (value !== minutes && out.indexOf(value) === -1) out.push(value);
        });
      return out;
    }

    // Hands swapped: read the hour hand's position as minutes, and the minute
    // hand's position as an hour.
    var swappedHour = Math.round(minute / 5) % 12;
    var swappedMinute = (hour === 0 ? 12 : hour) * 5 % 60;
    out.push(swappedHour * 60 + swappedMinute);

    // "to" said against the hour the hand has already left.
    if (minute > 30) out.push(((hour + 11) % 12) * 60 + minute);

    out.push(CLOCK.clampMinutes(minutes + 5));
    out.push(CLOCK.clampMinutes(minutes - 5));
    out.push(CLOCK.clampMinutes(minutes + 60));

    var seen = {};
    seen[minutes] = true;
    return out.filter(function (value) {
      if (seen[value]) return false;
      seen[value] = true;
      return true;
    });
  }

  /* One time, in the register the question is testing. `naming` picks the
     "quarter past three" form where the time has one; a whole hour only ever has
     "three o'clock", so it falls back rather than inventing a phrasing. */
  function phrase(minutes, naming) {
    var all = CLOCK.names(minutes);
    return naming && all.length > 1 ? all[1] : all[0];
  }

  /* How an option is written.
     Only steps 6 and 7 are about what a time is CALLED, so only they use words.
     Everywhere else the answer is digits -- "3:45", not "three forty-five".

     This is the difference between a child reading a clock and a child reading
     English. Four phrases like "twenty-five minutes past nine" put a reading test
     in front of the actual skill, and digits are recognised years earlier than
     those words are. The voice still says the words aloud, so the naming is still
     being taught; it just is not the gate. */
  function optionLabel(minutes, stage) {
    return stage.naming ? phrase(minutes, true) : CLOCK.digital(minutes);
  }

  function runRound(stage) {
    var asked = 0;
    var right = 0;

    var stageHost = h('div', { class: 'stage' });
    var prompt = h('h2', { class: 'prompt' });
    var choices = h('div', { class: 'choices' });
    var feedback = h('div', { class: 'feedback' });
    var score = h('div', { class: 'score' });
    var actions = h('div', { class: 'actions' });

    chapterFrame(stage.name, 'Step ' + (STAGES.indexOf(stage) + 1) + ' of 7',
      h('div', { class: 'practice' }, [score, promptRow(prompt), stageHost, choices, feedback, actions]));

    nextQuestion();

    function nextQuestion() {
      clear(choices);
      clear(feedback);
      clear(actions);
      clear(stageHost);
      /* clear() only removes children. Without dropping these two classes the
         answer lock survives into the next question and nothing is clickable
         again for the rest of the round. */
      choices.classList.remove('is-locked');
      choices.classList.remove('is-faces');

      if (asked >= ROUND_LENGTH) return finishRound();

      score.textContent = 'Question ' + (asked + 1) + ' of ' + ROUND_LENGTH +
                          '   ·   ' + right + ' right';

      var target = stage.pool();
      // A 'set' task on stage 1 would be trivially easy and on stage 5 is the
      // hardest thing in the chapter, so both directions appear from the start.
      var kind = Math.random() < 0.5 ? 'read' : 'set';

      if (kind === 'read') askRead(target);
      else askSet(target);

      countChoices(choices);
    }

    function askRead(target) {
      new CLOCK.Clock(stageHost, { minutes: target, face: 'numbers' });

      prompt.textContent = 'What time is this?';
      speak('What time is this?');

      /* Every option is written in the SAME register -- all words on a naming
         stage, all digits otherwise.

         This matters more than it looks. Writing only the answer as "quarter to
         nine" and every distractor as "seven forty-five" makes the question
         answerable by picking the odd one out, without ever looking at the clock.
         One register throughout means the child has to read the hands. */
      var answerLabel = optionLabel(target, stage);

      var options = distractors(target, stage.step)
        .map(function (value) { return optionLabel(value, stage); })
        // A distractor that happens to render as the answer would make two options
        // correct and one of them marked wrong. Drop it.
        .filter(function (label) {
          return label !== answerLabel && CLOCK.names(target).indexOf(label) === -1;
        })
        .slice(0, 3)
        .map(function (label) { return { label: label, ok: false }; });

      options = shuffle(options.concat([{ label: answerLabel, ok: true }]));

      options.forEach(function (option) {
        choices.appendChild(h('button', {
          class: 'choice' + (stage.naming ? '' : ' choice--digits'),
          type: 'button',
          text: option.label,
          onclick: function (event) { judgeRead(event.currentTarget, option, target, answerLabel); }
        }));
      });
    }

    function judgeRead(button, option, target, answerLabel) {
      if (choices.classList.contains('is-locked')) return;
      choices.classList.add('is-locked');

      asked += 1;
      if (option.ok) {
        right += 1;
        button.classList.add('is-right');
        clear(feedback);
        feedback.appendChild(h('p', { class: 'good', html: CG.check + ' ' + CLOCK.spoken(target) }));

        /* §2.4 lands here rather than in a lesson: the moment the child is right,
           show the other correct names for the same time. On a digits step the
           spoken name above is already the new information, so only the naming
           steps list alternatives -- otherwise a step deliberately free of word
           answers ends every question with a line of them. */
        if (stage.naming) {
          var others = CLOCK.names(target).filter(function (name) { return name !== option.label; });
          if (others.length) {
            feedback.appendChild(h('p', { class: 'also', text: 'Also: ' + others.join(' · ') }));
          }
        }
        speak(CLOCK.spoken(target));
      } else {
        button.classList.add('is-wrong');
        // Mark the right one by the label this question actually rendered, not by
        // re-deriving it -- on a digits step the answer is "3:45", which appears in
        // no name list at all.
        Array.prototype.forEach.call(choices.children, function (node) {
          if (node.textContent === answerLabel) node.classList.add('is-right');
        });
        clear(feedback);
        feedback.appendChild(h('p', { class: 'bad', text: 'It is ' + answerLabel }));
        feedback.appendChild(h('p', { class: 'also', text: 'Short hand → hour. Long hand → minutes.' }));
        speak(CLOCK.spoken(target));
      }

      actions.appendChild(h('button', {
        class: 'primary-button', type: 'button', html: 'Next ' + CG.forward, onclick: nextQuestion
      }));
    }

    function askSet(target) {
      // Digits on the early steps, a spoken-style name only where naming is the
      // lesson. The voice says the words either way.
      var label = stage.naming ? pick(CLOCK.names(target)) : CLOCK.digital(target);
      clear(prompt);
      prompt.appendChild(document.createTextNode('Make the clock say '));
      prompt.appendChild(h('strong', { class: 'target-time', text: label }));
      /* TWO utterances, not one string. Glued together this is a product -- the
         prefix times every one of 1,452 time forms, 55,455 credits. Split, the
         instruction is one clip and the time is a clip the bank already needs
         for other call sites: 1,452 clips become 1.
         And it is a SENTENCE, not the fragment "Make the clock say". This
         repository rejected concatenating a number bank into templates twice,
         because the seam is audible; one whole sentence per utterance is the
         rule the World Clock follows and the reason its arrival line splits
         cleanly. Wording changed 2026-08-28 for exactly that. */
      speakLines(['Make the clock say this time.',
                  stage.naming ? label : CLOCK.spoken(target)]);

      var live = h('div', { class: 'live-readout' });

      var clock = new CLOCK.Clock(stageHost, {
        minutes: pick([0, 2 * 60, 5 * 60, 8 * 60]),  // never start on the answer
        face: 'numbers',
        step: stage.step,
        draggable: true,
        onChange: function (minutes) { live.textContent = CLOCK.digital(minutes); }
      });
      live.textContent = CLOCK.digital(clock.minutes);
      stageHost.appendChild(live);

      actions.appendChild(h('button', {
        class: 'primary-button',
        type: 'button',
        text: 'Check',
        onclick: function () { judgeSet(clock, target, label); }
      }));
    }

    function judgeSet(clock, target, label) {
      if (choices.classList.contains('is-locked')) return;
      choices.classList.add('is-locked');
      clear(actions);
      asked += 1;

      clear(feedback);
      if (clock.minutes === target) {
        right += 1;
        feedback.appendChild(h('p', { class: 'good', html: CG.check + ' ' + CLOCK.spoken(target) }));
        speak('Exactly right');
      } else {
        // Two digital times side by side, not a sentence: what you set, what was
        // asked. A child who cannot read the sentence can still compare the two.
        feedback.appendChild(h('p', {
          class: 'bad',
          text: CLOCK.digital(clock.minutes) + ' → ' + CLOCK.digital(target)
        }));
        // Show the answer on the same clock instead of describing it in words.
        clock.set(target);
        clock.setDraggable(false);
        feedback.appendChild(h('p', { class: 'also', text: 'Look where the hands sit now.' }));
        /* Say the time the way a person says it, not the way the screen prints it.
           `label` is CLOCK.digital() outside the naming stages -- "10:05" -- which
           is not a sentence, is not in any bank, and is not how a child is being
           taught to read a clock aloud. The digits stay on screen; the voice says
           the words. */
        speak(stage.naming ? label : CLOCK.spoken(target));
      }

      actions.appendChild(h('button', {
        class: 'primary-button', type: 'button', html: 'Next ' + CG.forward, onclick: nextQuestion
      }));
    }

    function finishRound() {
      clear(stageHost);
      score.textContent = '';
      prompt.textContent = right + ' out of ' + ROUND_LENGTH;

      var passed = right >= ROUND_LENGTH - 1;
      if (passed) markDone('c2:' + stage.key);

      clear(feedback);
      feedback.appendChild(h('p', {
        class: passed ? 'good' : 'bad',
        html: passed ? STEP_YOURS + ' ' + CG.check : STEP_CLOSE
      }));

      actions.appendChild(h('button', {
        class: 'primary-button', type: 'button', text: 'Again', onclick: function () { runRound(stage); }
      }));
      actions.appendChild(h('button', {
        class: 'ghost-button', type: 'button', text: 'All steps', onclick: openStagePicker
      }));
      speak(passed ? STEP_YOURS : STEP_CLOSE);
    }
  }

  /* ================================================================== *
   * c3 — §2.5 Any clock
   *
   * The same reading skill against faces the child has not memorised. The bare
   * face is the chapter's argument in one puzzle: if you understood §2.2 you do
   * not need the numbers, because the hands' own lengths and positions carry the
   * time.
   * ================================================================== */

  /* `note` is deliberately short. This menu used to carry a full sentence per row
     and no picture at all -- a chapter whose entire subject is what clock faces
     look like, described in prose. The face itself is the label now; the words are
     the caption. */
  var FACES = [
    { key: 'ticks',   label: 'Tick marks',     note: 'Every mark is a minute.' },
    { key: 'roman',   label: 'Roman numbers',  note: 'On old clocks and towers.' },
    { key: 'bare',    label: 'Nothing at all', note: 'No numbers. Can you still tell?' },
    { key: 'digital', label: 'A screen',       note: 'No hands.' },
    { key: 'h24',     label: '24-hour time',   note: 'After midday: 13, 14, 15…' }
  ];

  function openAnyClock() {
    var buttons = FACES.map(function (face) {
      var done = progress['c3:' + face.key];
      var preview = h('div', { class: 'row-clock' });

      var button = h('button', {
        class: 'stage-button' + (done ? ' is-done' : ''),
        type: 'button',
        onclick: function () { runFaceRound(face); }
      }, [
        preview,
        h('span', { class: 'stage-name' }, [
          h('span', { class: 'stage-label', text: face.label }),
          h('small', { text: face.note })
        ]),
        done ? h('span', { class: 'stage-tick', html: CG.check }) : null
      ]);

      /* Each row previews the thing it opens. The two screen-based rows get a real
         digital readout rather than a dial, which is the whole distinction. */
      if (face.key === 'digital') {
        preview.appendChild(h('span', { class: 'row-digital', text: '3:45' }));
      } else if (face.key === 'h24') {
        preview.appendChild(h('span', { class: 'row-digital', text: '15:45' }));
      } else {
        new CLOCK.Clock(preview, { minutes: 225, face: face.key });
      }

      return button;
    });

    chapterFrame('Any clock', findChapter('c3').menu,
      h('div', { class: 'stage-list stage-list--faces' }, buttons));
    if (!Clips.chainBusy()) Clips.say(findChapter('c3').menu);
  }

  function runFaceRound(face) {
    var asked = 0;
    var right = 0;

    var stageHost = h('div', { class: 'stage' });
    var prompt = h('h2', { class: 'prompt' });
    var choices = h('div', { class: 'choices' });
    var feedback = h('div', { class: 'feedback' });
    var score = h('div', { class: 'score' });
    var actions = h('div', { class: 'actions' });

    chapterFrame(face.label, face.note,
      h('div', { class: 'practice' }, [score, promptRow(prompt), stageHost, choices, feedback, actions]));

    var firstDigital = face.key === 'digital';
    nextQuestion();

    function nextQuestion() {
      clear(choices);
      clear(feedback);
      clear(actions);
      clear(stageHost);
      /* clear() only removes children. Without dropping these two classes the
         answer lock survives into the next question and nothing is clickable
         again for the rest of the round. */
      choices.classList.remove('is-locked');
      choices.classList.remove('is-faces');

      if (asked >= ROUND_LENGTH) return finishRound();

      score.textContent = 'Question ' + (asked + 1) + ' of ' + ROUND_LENGTH +
                          '   ·   ' + right + ' right';

      // Five-minute times on the faces with no numbers: asking for :37 off a bare
      // dial tests eyesight rather than understanding.
      var target = (face.key === 'bare' || face.key === 'ticks')
        ? Math.floor(Math.random() * 144) * 5
        : Math.floor(Math.random() * 720);

      if (face.key === 'digital') askDigital(target);
      else if (face.key === 'h24') ask24Hour(target);
      else askFace(target);

      countChoices(choices);
    }

    function askFace(target) {
      new CLOCK.Clock(stageHost, { minutes: target, face: face.key });
      prompt.textContent = 'What time is this?';
      offerNames(target);
    }

    /* Digital runs the task backwards: the screen states the time, and the child
       finds the analog face that matches. Reading 3:45 off a screen is not a
       skill; knowing it is the same thing as quarter to four is. */
    function askDigital(target) {
      stageHost.appendChild(h('div', { class: 'digital', text: CLOCK.digital(target) }));
      prompt.textContent = WHICH_CLOCK;
      if (firstDigital) {
        firstDigital = false;
        Clips.playChain([face.note, WHICH_CLOCK]);
      } else {
        Clips.say(WHICH_CLOCK);
      }

      /* Deliberately NOT the shared distractor set, which includes five-minutes-out.
         Every other question shows one big clock to read; this one asks the child to
         compare three small dials, and two dials five minutes apart differ by a few
         pixels of hand angle -- that tests eyesight, not telling the time. The hand
         swap and the hour-out are unmistakable at this size and are both real
         confusions. */
      var hour = Math.floor(target / 60) % 12;
      var minute = target % 60;

      /* Each option must sit at least MIN_GAP from every other, or two dials look
         the same. The hand swap is the reason this guard exists: near 3:15 the two
         hands are almost symmetric, so swapping them lands on 3:16 -- a one-minute
         difference, indistinguishable at this size. When the swap is too close it
         is dropped and an hour-out takes its place. */
      var MIN_GAP = 25;
      var wrong = [];
      function farEnough(value) {
        return [target].concat(wrong).every(function (other) {
          var d = Math.abs(value - other);
          return Math.min(d, 720 - d) >= MIN_GAP;
        });
      }

      [
        (Math.round(minute / 5) % 12) * 60 + ((hour === 0 ? 12 : hour) * 5) % 60,  // hands swapped
        CLOCK.clampMinutes(target + 60),                                          // an hour late
        CLOCK.clampMinutes(target - 60),                                          // an hour early
        CLOCK.clampMinutes(target + 30),                                          // half an hour out
        CLOCK.clampMinutes(target + 150)                                          // a last resort
      ].forEach(function (value) {
        if (wrong.length < 2 && farEnough(value)) wrong.push(value);
      });

      var options = shuffle(wrong.concat([target]));

      options.forEach(function (value) {
        var holder = h('button', {
          class: 'face-choice',
          type: 'button',
          onclick: function (event) {
            judge(event.currentTarget, value === target, target, CLOCK.spoken(target));
          }
        });
        choices.appendChild(holder);
        new CLOCK.Clock(holder, { minutes: value, face: 'numbers' });
      });
      choices.classList.add('is-faces');
    }

    /* §2.5's 24-hour line. The clock face cannot show 15:00 — that is exactly the
       point, so the question is which 24-hour label belongs to this face plus a
       stated part of the day. */
    function ask24Hour(target) {
      var afternoon = Math.random() < 0.5;
      var hour12 = Math.floor(target / 60) % 12;
      var minute = target % 60;
      var hour24 = afternoon ? (hour12 === 0 ? 12 : hour12 + 12) : hour12;

      new CLOCK.Clock(stageHost, { minutes: target, face: 'numbers' });
      prompt.textContent = 'It is ' + (afternoon ? 'the afternoon or evening' : 'the morning') +
                           '. What is this in 24-hour time?';

      function label(hour) {
        return (hour < 10 ? '0' : '') + hour + ':' + (minute < 10 ? '0' : '') + minute;
      }

      var correct = label(hour24);

      /* Four candidates, deduped. Two of these collide by construction in the
         afternoon: hour24 is hour12 + 12 there, so (hour24 + 12) % 24 IS hour12,
         and taking the first two without deduping shipped the same wrong answer
         twice in every afternoon question. */
      var wrong = [];
      [
        label(hour12 === 0 ? 12 : hour12),   // the 12-hour reading, left alone
        label((hour24 + 12) % 24),           // the other half of the day
        label((hour24 + 1) % 24),            // an hour late
        label((hour24 + 23) % 24)            // an hour early
      ].forEach(function (value) {
        if (value !== correct && wrong.indexOf(value) === -1) wrong.push(value);
      });

      shuffle(wrong.slice(0, 2).concat([correct])).forEach(function (value) {
        choices.appendChild(h('button', {
          class: 'choice',
          type: 'button',
          text: value,
          onclick: function (event) { judge(event.currentTarget, value === correct, target, correct); }
        }));
      });
    }

    function offerNames(target) {
      var options = shuffle(distractors(target).slice(0, 3).map(function (value) {
        return { label: CLOCK.names(value)[0], ok: false };
      }).concat([{ label: CLOCK.names(target)[0], ok: true }]));

      options.forEach(function (option) {
        choices.appendChild(h('button', {
          class: 'choice',
          type: 'button',
          text: option.label,
          onclick: function (event) {
            judge(event.currentTarget, option.ok, target, CLOCK.names(target)[0]);
          }
        }));
      });
    }

    function judge(button, correct, target, answerText) {
      if (choices.classList.contains('is-locked')) return;
      choices.classList.add('is-locked');
      asked += 1;

      clear(feedback);
      if (correct) {
        right += 1;
        button.classList.add('is-right');
        feedback.appendChild(h('p', { class: 'good', text: 'Yes — ' + answerText + '.' }));
        speak('Yes');
      } else {
        button.classList.add('is-wrong');
        feedback.appendChild(h('p', { class: 'bad', text: 'It is ' + answerText + '.' }));
        if (face.key === 'bare') {
          feedback.appendChild(h('p', { class: 'also', text: BARE_HINT }));
          speakThenLine(answerText, BARE_HINT);
        } else {
          speak(answerText);
        }
      }

      actions.appendChild(h('button', {
        class: 'primary-button', type: 'button', html: 'Next ' + CG.forward, onclick: nextQuestion
      }));
    }

    function finishRound() {
      clear(stageHost);
      choices.classList.remove('is-faces');
      score.textContent = '';
      prompt.textContent = right + ' out of ' + ROUND_LENGTH;

      var passed = right >= ROUND_LENGTH - 1;
      if (passed) markDone('c3:' + face.key);

      clear(feedback);
      feedback.appendChild(h('p', {
        class: passed ? 'good' : 'bad',
        html: passed ? CLOCK_READ + ' ' + CG.check : 'Nearly. One more go.'
      }));
      if (passed) Clips.say(CLOCK_READ);

      actions.appendChild(h('button', {
        class: 'primary-button', type: 'button', text: 'Again',
        onclick: function () { runFaceRound(face); }
      }));
      actions.appendChild(h('button', {
        class: 'ghost-button', type: 'button', text: 'All clocks', onclick: openAnyClock
      }));
    }
  }

  /* ================================================================== *
   * c4 — §2.8 World Clock Explorer
   *
   * Not a quiz. The rest of this book asks questions; this chapter is the
   * reward for climbing them, and there is no right answer in it anywhere.
   *
   * The order on screen is the lesson: clock first, place second, map last. If
   * the map ever becomes the main event, this has drifted into a geography toy.
   *
   * All the arithmetic, the wording and the drawing live in worldclock.js. This
   * function is the screen.
   * ================================================================== */

  var WORLD = window.TimeBookWorld;

  /* Owner decision, 2026-08-27: THREE utterances on arrival, and the gap and the
     date wait for a tap on the panel. Five sentences before a child touches
     anything was too many. Everything is rendered either way, so this costs
     nothing but attention -- which was the point. */
  function openWorldClock() {
    var homeZone = WORLD.deviceZone();
    var homeCity = WORLD.cityForZone(homeZone);
    var instant = new Date();
    /* Is `instant` the real now, or a moment the child invented? The chapter
       explores ONE instant everywhere, so a picked or a surprise time must sit
       perfectly still -- but "Use my local time" promises the device clock, and a
       device clock that stopped the moment it was drawn is simply wrong. It reads
       right for sixty seconds and then it is a minute out, an hour out, and by the
       next morning a day out, on the dial, the digital row and all twenty-two map
       chips at once. See the tick below. */
    var live = true;
    var here = homeCity;
    var level = registerLevel();

    var dial, ribbon, digitalRow, facts, panel, map, hint;

    chapterFrame('World Clock Explorer', WORLD_NOTE, buildBody());
    /* Paint before asking. The popup is see-through at the edges, and a child
       dismissing it without choosing must land on a real screen rather than an
       empty one -- so the chapter is already showing this device's own time
       behind the question. Nothing is spoken until they pick. */
    paint();
    askForTime();

    /* The clock keeps time.
     *
     * Only while `live`: a picked or a surprise time is a moment the child chose
     * to stand in, and hands that crept away from it would break the one idea the
     * chapter exists to make -- that this is a single instant, held still, seen
     * from twenty-two places.
     *
     * Repaint on the minute rather than the second. Nothing on this screen shows
     * seconds, so a second-by-second repaint would rebuild the dial and re-lay
     * twenty-two chips sixty times over to change nothing. The one-second poll is
     * only there to notice the minute turning promptly; `paint()` runs when it
     * does, which is at most once a minute and is the same repaint a city tap
     * already does.
     *
     * A backgrounded tab has its timers throttled, so a child coming back to the
     * iPad could stare at a stale minute while the poll waits its turn. Correct on
     * the way back in rather than making them wait for it. */
    function tick() {
      /* The chapter carries no teardown hook, so the timer retires itself once its
         own dial has left the page -- via the chapter back button, the hub link, or any screen
         built after this one. Without this it would repaint a detached dial for
         the rest of the session, and a second visit would run two of them. */
      if (!document.body.contains(dial)) {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', tick);
        return;
      }
      if (!live) return;
      var now = new Date();
      if (Math.floor(now.getTime() / 60000) === Math.floor(instant.getTime() / 60000)) return;
      instant = now;
      paint();
    }

    var timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);

    /* "Ten forty-five" until the child has met "past" and "to" in c2, then
       "a quarter to eleven" for the same clock. The book's own ladder, carried
       into the voice rather than restated. Tapping the digital readout swaps it
       either way, which is §2.4 in one gesture: one time, several names. */
    function registerLevel() {
      return (countDone('c2') >= 6) ? 'past-to' : 'digital';
    }

    function buildBody() {
      dial = h('div', { class: 'wc-clock' });
      ribbon = h('div', { class: 'wc-ribbon' });
      digitalRow = h('button', {
        class: 'wc-digital', type: 'button',
        title: 'Say it a different way',
        onclick: function () {
          level = (level === 'digital') ? 'past-to' : 'digital';
          paint();
          speakLines([WORLD.register(current().minutesSince12, level)]);
        }
      });
      facts = h('div', { class: 'wc-facts' });
      panel = h('button', {
        class: 'wc-panel', type: 'button',
        onclick: function () { speakLines(panelLines()); }
      });
      hint = h('p', { class: 'wc-hint', text: WORLD.PROMPTS[0] });

      var mapHost = h('div', { class: 'wc-map' });
      map = WORLD.buildMap(function (city) { goTo(city); });
      mapHost.appendChild(map.root);

      return h('div', { class: 'wc' }, [
        h('div', { class: 'wc-stage' }, [
          h('button', {
            class: 'replay-button wc-replay', type: 'button',
            'aria-label': 'Say that again',
            onclick: function () { speakLines(arrivalLines()); }
          }, [icon('speaker')]),
          h('div', {
            class: 'wc-dial-tap', role: 'button', tabindex: '0',
            onclick: function () { speakLines(arrivalLines()); }
          }, [dial]),
          hint
        ]),
        ribbon,
        digitalRow,
        h('div', { class: 'wc-map-wrap' }, [mapHost]),
        panel,
        facts,
        h('div', { class: 'wc-actions' }, [
          h('button', {
            class: 'ghost-button', type: 'button', html: CG.back + ' Your time',
            onclick: function () { goTo(homeCity, true); }
          }),
          h('button', {
            class: 'primary-button', type: 'button', text: WORLD.NAV[0],
            onclick: askForTime
          })
        ])
      ]);
    }

    function current() { return WORLD.readZone(here ? here.zone : homeZone, instant); }
    function home() { return WORLD.readZone(homeZone, instant); }

    function arrivalLines() {
      var part = current();
      if (!here) {
        /* The device is somewhere this map does not name. The clock, the gap and
           the date are all still true -- only the place line has nothing to say,
           so it is left out rather than invented. */
        return [WORLD.register(part.minutesSince12, level),
                WORLD.dayPartLine(WORLD.dayPart(part.hour24))];
      }
      return WORLD.arrivalLines(here, part, level);
    }

    function panelLines() {
      var part = current();
      var base = home();
      return WORLD.panelLines(part.offset - base.offset, part.weekday,
                              sign(part.dayNumber - base.dayNumber));
    }

    function sign(n) { return n > 0 ? 1 : (n < 0 ? -1 : 0); }

    function goTo(city, quiet) {
      if (!city) return;
      here = city;
      paint();
      if (!quiet) speakLines(arrivalLines());
      else speakLines(arrivalLines());
    }

    /* One repaint for everything, so the dial, the ribbon, the map and the panel
       can never show two different moments -- which in a chapter about time
       zones would not be a cosmetic bug. */
    function paint() {
      var part = current();
      var base = home();
      var gap = part.offset - base.offset;
      var dayShift = sign(part.dayNumber - base.dayNumber);
      var isHome = !here || here.zone === homeZone;

      clear(dial);
      new CLOCK.Clock(dial, { minutes: part.minutesSince12, ring: true });

      clear(ribbon);
      /* The drawn flag comes from worldclock.js, which owns the places; the
         home fallback is this file's own house icon. */
      ribbon.appendChild(h('span', { class: 'wc-flag' },
        here ? [WORLD.flagIcon(here.flag)] : [icon('home')]));
      ribbon.appendChild(h('span', {
        class: 'wc-place',
        text: here ? here.name + ', ' + here.country : 'Your time'
      }));

      digitalRow.textContent = WORLD.digital(part) + ' · ' + part.weekday;

      clear(facts);
      facts.appendChild(h('span', { class: 'wc-chip-flat', text: WORLD.offsetLabel(part.offset) }));
      facts.appendChild(dayNightStrip(part.hour24));

      clear(panel);
      panel.className = 'wc-panel' + (isHome ? ' is-home' : '') +
        (dayShift ? ' is-crossing' : '');
      if (isHome) {
        panel.appendChild(h('p', { class: 'wc-gap', text: WORLD.NAV[1] }));
      } else {
        panel.appendChild(h('p', { class: 'wc-gap', text: WORLD.comparisonLine(gap) }));
        panel.appendChild(h('p', {
          class: 'wc-date',
          text: WORLD.dateLine(part.weekday, dayShift)
        }));
      }
      panel.appendChild(h('span', { class: 'wc-panel-hint' }, [icon('speaker')]));

      WORLD.layoutChips(map, function (city) {
        return shortTime(WORLD.readZone(city.zone, instant));
      }, [here ? here.name : '', homeCity ? homeCity.name : '']);

      map.marks.forEach(function (mark) {
        var isHere = here && mark.city.name === here.name;
        var atHome = homeCity && mark.city.name === homeCity.name;
        mark.group.setAttribute('class',
          'wc-pin' + (isHere ? ' is-here' : '') + (atHome ? ' is-home' : ''));
      });
    }

    function shortTime(part) {
      var hour = part.hour24 % 12;
      return (hour === 0 ? 12 : hour) + ':' +
        (part.minute < 10 ? '0' : '') + part.minute;
    }

    /* A day in one bar: midnight at both ends, noon in the middle. The dot says
       where in its own day this place is, which is the thing a digital readout
       alone never shows a child. */
    function dayNightStrip(hour24) {
      var strip = h('span', { class: 'wc-strip' });
      strip.appendChild(h('span', {
        class: 'wc-strip-dot',
        style: 'left:' + ((hour24 + 0.5) / 24 * 100).toFixed(1) + '%'
      }));
      return strip;
    }

    /* ---- the entry popup -------------------------------------------- */

    /* Speaks on a tap of its speaker button, never on open. AUDIO-DIRECTION
       forbids autoplay when a dialog opens, and iOS would refuse anyway: this
       is the first thing in the session, before any gesture. */
    function askForTime() {
      var base = home();
      var pick = { hour: (base.hour24 % 12) || 12, minute: base.minute, pm: base.hour24 >= 12 };

      var hourBox = h('span', { class: 'wc-num' });
      var minuteBox = h('span', { class: 'wc-num' });
      var ampmBox = h('span', { class: 'wc-num wc-num-ampm' });

      function show() {
        hourBox.textContent = pick.hour;
        minuteBox.textContent = (pick.minute < 10 ? '0' : '') + pick.minute;
        ampmBox.textContent = pick.pm ? 'PM' : 'AM';
      }

      function stepper(box, up, down) {
        return h('div', { class: 'wc-stepper' }, [
          h('button', { class: 'wc-step', type: 'button', 'aria-label': 'Up', html: CG.up,
                        onclick: function () { up(); show(); } }),
          box,
          h('button', { class: 'wc-step', type: 'button', 'aria-label': 'Down', html: CG.down,
                        onclick: function () { down(); show(); } })
        ]);
      }

      var sheet = h('div', { class: 'wc-sheet' }, [
        h('div', { class: 'wc-sheet-head' }, [
          h('h2', { text: WORLD.POPUP[0] }),
          h('button', {
            class: 'replay-button', type: 'button', 'aria-label': 'Say that again',
            onclick: function () { speakLines([WORLD.POPUP[0]]); }
          }, [icon('speaker')])
        ]),
        h('div', { class: 'wc-sheet-body' }, [
          h('div', { class: 'wc-picker' }, [
            stepper(hourBox,
              function () { pick.hour = pick.hour === 12 ? 1 : pick.hour + 1; },
              function () { pick.hour = pick.hour === 1 ? 12 : pick.hour - 1; }),
            h('span', { class: 'wc-colon', text: ':' }),
            /* Five-minute steps: forty-five taps to reach :45 one at a time is not
               a picker, it is a punishment. The clock still shows every minute --
               "Use my local time" lands wherever it lands. */
            stepper(minuteBox,
              function () { pick.minute = (pick.minute + 5) % 60; },
              function () { pick.minute = (pick.minute + 55) % 60; }),
            stepper(ampmBox,
              function () { pick.pm = !pick.pm; },
              function () { pick.pm = !pick.pm; })
          ]),
          h('div', { class: 'wc-choices' }, [
            h('button', {
              class: 'primary-button wc-choice', type: 'button',
              onclick: function () { start(new Date(), true); }
            }, labelChildren({ icon: 'pin', text: WORLD.POPUP[1] })),
            h('button', {
              class: 'primary-button wc-choice is-green', type: 'button',
              onclick: function () { start(fromPick(), false); }
            }, labelChildren({ icon: 'clockface', text: WORLD.POPUP[2] })),
            h('button', {
              class: 'primary-button wc-choice is-purple', type: 'button',
              onclick: function () {
                pick.hour = 1 + Math.floor(Math.random() * 12);
                pick.minute = Math.floor(Math.random() * 12) * 5;
                pick.pm = Math.random() < 0.5;
                show();
                start(fromPick(), false);
              }
            }, labelChildren({ icon: 'dice', text: WORLD.POPUP[3] }))
          ])
        ])
      ]);

      function fromPick() {
        var today = home();
        var atHome = new Date(instant.getTime() + home().offset * 60000);
        var hour24 = (pick.hour % 12) + (pick.pm ? 12 : 0);
        return WORLD.instantFor(homeZone,
          atHome.getUTCFullYear(), atHome.getUTCMonth(), atHome.getUTCDate(),
          hour24, pick.minute);
      }

      /* `isLive` is the whole difference between the three ways in: only the
         device clock goes on running. See the tick at the top of the chapter. */
      function start(when, isLive) {
        instant = when;
        live = !!isLive;
        here = homeCity;
        close();
        paint();
        speakLines(arrivalLines());
      }

      /* A real <dialog>, opened with showModal(), rather than a div that merely
         looks like one. The platform then owns the three things a hand-rolled
         overlay has to get right and this one did not: the background goes inert
         (Tab cannot reach the chapter back button behind the question any more, which is what
         made the popup escapable in the first place), focus moves into the sheet
         and is trapped there, and Escape closes it.

         It is also the more portable of the two ways to do this, which is the
         opposite of what the note here used to say. `showModal()` shipped in
         Safari 15.4; the `inert` attribute did not arrive until 15.5, and was
         behind an experimental flag before that. Since showModal() makes
         everything outside the dialog inert BY ITSELF -- the spec's words are "as
         if the inert attribute is specified" -- reaching for `inert` would have
         bought less on a strictly narrower set of devices.

         The dialog is the full-viewport overlay, not the sheet, so `event.target
         === overlay` still reads as "tapped outside the sheet" and the dismissal
         a child already knows is untouched. */
      var overlay = h('dialog', {
        class: 'wc-overlay', 'aria-label': WORLD.POPUP[0],
        onclick: function (event) {
          if (event.target !== overlay) return;
          close();
          /* The chapter note is what's left on screen. Picking a time does not
             come through here; that path speaks the arrival instead. */
          Clips.say(WORLD_NOTE);
        }
      }, [sheet]);

      /* Escape is taken here rather than left to the platform, so that every way
         out runs the same two lines below. The first shape of this hung teardown
         off the dialog's own `close` event, which is the obvious way to catch a
         native Escape -- and that event never arrived in testing, while a `click`
         listener on the same element fired normally. Rather than decide whether
         that is a real engine bug or an artefact of the harness, nothing depends
         on it: preventDefault() suppresses the native dismissal, and close() runs
         because we called it. An event that may or may not fire is a poor thing
         to hang a teardown on either way. */
      overlay.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' || event.key === 'Esc') {
          event.preventDefault();
          close();
          Clips.say(WORLD_NOTE);
        }
      });

      /* Close AND remove, always. A dialog that is merely closed is still in the
         tree, and a popup that is present but invisible is the same half-state
         this chapter was bitten by when the overlay outlived its chapter.
         `.close` is absent where there is no <dialog> at all: there the element
         is an unknown one shown by `[open]`, and removing it is the whole job. */
      function close() {
        if (overlay.open && overlay.close) overlay.close();
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }

      show();
      /* Into `screen`, NOT `document.body` -- so the popup cannot outlive the
         chapter that owns it. On body it was parented outside everything
         `chapterFrame` clears, and one Tab reaches the chapter back button behind the popup
         (nothing here traps focus or makes the background inert), so a keyboard
         Enter left the chapter and marooned the popup on top of the home screen:
         the whole book dimmed behind a question about a chapter the child had
         already left, and answering it spoke three sentences into the wrong
         screen. Parented here, `clear(screen)` takes it with the chapter, and
         that holds for every way out -- including any added later.

         `.wc-overlay` is `position: fixed`, so this does not move it: no
         ancestor of `#screen` sets transform, filter, perspective, will-change
         or contain, and only those would make it a containing block. A modal
         dialog is in the top layer and escapes that ancestry regardless -- and
         leaves the top layer when `clear(screen)` takes it, so the parenting
         above still does its job. */
      screen.appendChild(overlay);
      /* Append first: showModal() on a dialog outside the document throws.
         Below Safari 15.4 there is no showModal, so the `open` attribute shows it
         as a plain overlay -- the behaviour that shipped as v5, which is already
         safe. What is lost there is the trap, not the popup. */
      if (overlay.showModal) overlay.showModal();
      else overlay.setAttribute('open', '');
    }
  }

  /* ================================================================== *
   * c5 — §2.7 elapsed time
   *
   * "Reading a clock and understanding duration are different skills", says the
   * concept, and that sentence decides the chapter. Every other chapter asks where
   * the hands ARE. This one asks how far they MOVED, which is a quantity the dial
   * does not display — so the answer has to be built, and the child has to see the
   * building.
   *
   * Hence the arc. After every answer the journey is drawn on the dial by clock.js's
   * `setSweep`, and twenty-five minutes stops being "45 take away 20" and becomes a
   * piece of the circle, which is the only form in which crossing the hour makes any
   * sense.
   *
   * All five steps' arithmetic and every sentence they say live in `elapsed.js`,
   * where `tools/check-elapsed.js` can run thousands of questions through them. This
   * section is the screen and nothing else.
   * ================================================================== */

  var ELAPSED = window.TimeBookElapsed;

  function openElapsed() {
    openElapsedPicker();
  }

  function openElapsedPicker() {
    var buttons = ELAPSED.STEPS.map(function (step, i) {
      var done = progress['c5:' + step.key];
      var preview = h('div', { class: 'row-clock' });

      var button = h('button', {
        class: 'stage-button' + (done ? ' is-done' : ''),
        type: 'button',
        onclick: function () { runElapsedRound(step); }
      }, [
        h('span', { class: 'stage-number', text: String(i + 1) }),
        preview,
        h('span', { class: 'stage-name' }, [
          h('span', { class: 'stage-label', text: step.name }),
          h('small', { text: step.note })
        ]),
        done ? h('span', { class: 'stage-tick', html: CG.check }) : null
      ]);

      /* Each card previews the chapter's own idea rather than a time: a dial with a
         journey already drawn on it. c3 settled the principle — the picture is the
         label and the words are the caption — and here it also introduces the arc
         before any question depends on reading one. */
      var clock = new CLOCK.Clock(preview, { minutes: step.show.at, face: 'numbers' });
      clock.setSweep(step.show.at, step.show.lasting);

      return button;
    });

    chapterFrame('How long?', 'Five steps. Start at one.',
      h('div', { class: 'stage-list stage-list--five' }, buttons));
  }

  function runElapsedRound(step) {
    var asked = 0;
    var right = 0;
    var misses = 0;
    var rightNode = null;

    var stageHost = h('div', { class: 'elapsed-stage' });
    var scene = h('p', { class: 'scene' });
    var prompt = h('h2', { class: 'prompt' });
    var hint = h('p', { class: 'standing-hint' });
    var choices = h('div', { class: 'choices' });
    var feedback = h('div', { class: 'feedback' });
    var score = h('div', { class: 'score' });
    var actions = h('div', { class: 'actions' });

    chapterFrame(step.name, 'Step ' + (ELAPSED.STEPS.indexOf(step) + 1) + ' of ' + ELAPSED.STEPS.length,
      h('div', { class: 'practice' },
        [score, scene, promptRow(prompt), stageHost, hint, choices, feedback, actions]));

    nextQuestion();

    function nextQuestion() {
      clear(choices);
      clear(feedback);
      clear(actions);
      clear(stageHost);
      clear(scene);
      /* Same trap c2 and c3 hit: clear() only removes children, so without dropping
         the lock class nothing is clickable again for the rest of the round. */
      choices.classList.remove('is-locked');
      rightNode = null;

      if (asked >= ROUND_LENGTH) return finishRound();

      score.textContent = 'Question ' + (asked + 1) + ' of ' + ROUND_LENGTH +
                          '   ·   ' + right + ' right';

      /* Both directions on the steps that have two, 50/50. "When do we arrive?" and
         "when must we leave?" are not the same question, and the second is the one a
         family actually asks. */
      var q = ELAPSED.question(step, Math.random() < 0.5);

      clear(scene);
      if (q.icon) scene.appendChild(h('span', { class: 'scene-emoji' }, [icon(q.icon)]));
      if (q.scene) scene.appendChild(document.createTextNode(q.scene));
      prompt.textContent = q.ask;
      speak((q.sceneSaid ? q.sceneSaid + ' ' : '') + q.ask);

      if (q.kind === 'compare') layoutCompare(q);
      else if (q.kind === 'duration') layoutDuration(q);
      else layoutTime(q);

      countChoices(choices);
    }

    /* Steps 1 to 3: one end of the journey is on the dial, the duration is in the
       sentence, and the child taps the other end. */
    function layoutTime(q) {
      var host = h('div', { class: 'stage' });
      stageHost.appendChild(host);
      var clock = new CLOCK.Clock(host, { minutes: q.shown, face: 'numbers' });

      attachOptions(q, true, function () {
        /* The hands land on the answer and the arc shows where they came from, so
           the reveal is one picture rather than a sentence. */
        clock.set(q.answer);
        clock.setSweep(q.start, q.lasting);
      });
    }

    /* Step 4: both ends are on the dials and the duration is the unknown.

       The digital time sits under each dial on purpose. The concept's own sentence
       is that "reading a clock and understanding duration are different skills", and
       c2 already proved what happens when one question stacks two skills: it stops
       measuring either. Reading the faces is c2 and c3's job. */
    function layoutDuration(q) {
      var startHost = h('div', { class: 'pair-dial' });
      var finishHost = h('div', { class: 'pair-dial' });

      stageHost.appendChild(h('div', { class: 'pair' }, [
        h('div', { class: 'pair-slot' }, [
          h('span', { class: 'pair-label', text: 'Starts' }),
          startHost,
          h('span', { class: 'pair-time', text: CLOCK.digital(q.start) })
        ]),
        h('span', { class: 'pair-arrow', text: '→' }),
        h('div', { class: 'pair-slot' }, [
          h('span', { class: 'pair-label', text: 'Finishes' }),
          finishHost,
          h('span', { class: 'pair-time', text: CLOCK.digital(q.finish) })
        ])
      ]));

      var startClock = new CLOCK.Clock(startHost, { minutes: q.start, face: 'numbers' });
      new CLOCK.Clock(finishHost, { minutes: q.finish, face: 'numbers' });

      attachOptions(q, false, function () { startClock.setSweep(q.start, q.lasting); });
    }

    /* Step 5: two journeys, and the longer one wins. The option IS the pair of
       dials, so the whole card is the tap target. */
    function layoutCompare(q) {
      q.cards.forEach(function (card) {
        var startHost = h('div', { class: 'pair-dial pair-dial--small' });
        var finishHost = h('div', { class: 'pair-dial pair-dial--small' });

        var node = h('button', {
          class: 'doing-choice',
          type: 'button',
          onclick: function (event) { judge(event.currentTarget, card.ok, q, reveal); }
        }, [
          h('span', { class: 'doing-name' }, [
            h('span', { class: 'scene-emoji' }, [icon(card.doing.icon)]),
            document.createTextNode(ELAPSED.sentenceCase(card.doing.name))
          ]),
          h('span', { class: 'pair' }, [
            h('span', { class: 'pair-slot' }, [
              startHost, h('span', { class: 'pair-time', text: CLOCK.digital(card.start) })
            ]),
            h('span', { class: 'pair-arrow', text: '→' }),
            h('span', { class: 'pair-slot' }, [
              finishHost, h('span', { class: 'pair-time', text: CLOCK.digital(card.finish) })
            ])
          ])
        ]);

        if (card.ok) rightNode = node;
        choices.appendChild(node);

        card.clock = new CLOCK.Clock(startHost, { minutes: card.start, face: 'numbers' });
        new CLOCK.Clock(finishHost, { minutes: card.finish, face: 'numbers' });
      });

      /* Both arcs, so the comparison is the picture rather than the caption. Declared
         after the cards because it needs the dials they built. */
      function reveal() {
        q.cards.forEach(function (card) { card.clock.setSweep(card.start, card.lasting); });
      }
    }

    function attachOptions(q, digits, reveal) {
      q.options.forEach(function (option) {
        var node = h('button', {
          class: 'choice' + (digits ? ' choice--digits' : ''),
          type: 'button',
          text: option.label,
          onclick: function (event) { judge(event.currentTarget, option.ok, q, reveal); }
        });
        if (option.ok) rightNode = node;
        choices.appendChild(node);
      });
    }

    function judge(button, correct, q, reveal) {
      if (choices.classList.contains('is-locked')) return;
      choices.classList.add('is-locked');
      asked += 1;

      clear(feedback);
      if (correct) {
        right += 1;
        button.classList.add('is-right');
        feedback.appendChild(h('p', { class: 'good', html: CG.check + ' ' + q.good }));
      } else {
        misses += 1;
        button.classList.add('is-wrong');
        /* Marked by node rather than by matching text: step 5's options are whole
           cards holding two dials each, and there is no label to compare. */
        if (rightNode) rightNode.classList.add('is-right');
        feedback.appendChild(h('p', { class: 'bad', text: q.bad }));
      }

      /* The arc is drawn either way. A child who got it right should still see the
         shape of what they just did — that is the chapter's teaching, not a
         consolation for being wrong. */
      reveal();
      if (q.also) feedback.appendChild(h('p', { class: 'also', text: q.also }));

      /* On the one question where the rule first appears it is spoken INSTEAD of the
         answer. speak() cancels whatever is in flight, so saying both would clip the
         first, and the answer is already on screen in the largest type on the page. */
      if (!offerHint()) speak(q.say);

      actions.appendChild(h('button', {
        class: 'primary-button', type: 'button', html: 'Next ' + CG.forward, onclick: nextQuestion
      }));
    }

    /* Two misses, and the step's rule appears above the options and stays for the
       rest of the round. A rule, deliberately: it teaches the method and gives away
       no answer. */
    function offerHint() {
      if (misses < 2 || hint.textContent) return false;
      /* Icon plus words as children: finishRound resets this line with
         `textContent = ''`, which empties the element ready for this again. */
      hint.appendChild(icon('bulb'));
      hint.appendChild(document.createTextNode(' ' + step.hint));
      speak(step.hint);
      return true;
    }

    function finishRound() {
      clear(stageHost);
      score.textContent = '';
      clear(scene);
      hint.textContent = '';
      prompt.textContent = right + ' out of ' + ROUND_LENGTH;

      var passed = right >= ROUND_LENGTH - 1;
      if (passed) markDone('c5:' + step.key);

      clear(feedback);
      feedback.appendChild(h('p', {
        class: passed ? 'good' : 'bad',
        html: passed ? 'This step is yours. ' + CG.check : 'Close. One more go.'
      }));

      actions.appendChild(h('button', {
        class: 'primary-button', type: 'button', text: 'Again',
        onclick: function () { runElapsedRound(step); }
      }));
      actions.appendChild(h('button', {
        class: 'ghost-button', type: 'button', text: 'All steps', onclick: openElapsedPicker
      }));
      speak(passed ? 'Well done' : 'Try again');
    }
  }

  /* v1218b: register from the live strings, after every chapter and face exists. */
  CHAPTERS.forEach(function (chapter) {
    var files = {
      c1: ['how-a-clock-works-9e65c0.m4a', 'two-hands-one-circle-and-the-secret-that-b26d13.m4a'],
      c2: ['read-the-clock-31548b.m4a', 'seven-steps-from-o-clock-all-the-way-to-c34c48.m4a', 'seven-steps-start-at-one-14346b.m4a'],
      c3: ['any-clock-b316af.m4a', 'tick-marks-roman-numerals-a-digital-scre-2098ba.m4a', 'a-clock-you-have-never-seen-before-is-st-9de6c8.m4a'],
      c5: [null, 'leave-at-3-20-and-the-drive-takes-25-min-245b29.m4a'],
      c4: [null, 'the-same-moment-all-over-the-earth-tap-a-1ccdc1.m4a']
    }[chapter.id];
    if (!files) return;
    Clips.add(chapter.title, files[0]);
    Clips.add(chapter.blurb, files[1]);
    if (chapter.menu) Clips.add(chapter.menu, files[2]);
  });
  FACES.forEach(function (face) {
    if (face.key === 'digital') Clips.add(face.note, 'no-hands-82032b.m4a');
  });
  Clips.add(WORLD_NOTE, 'the-same-moment-all-over-the-earth-only-4f50f2.m4a');
  Clips.add(STEP_YOURS, 'this-step-is-yours-71fc82.m4a');
  Clips.add(STEP_CLOSE, 'close-try-this-step-once-more-a5d606.m4a');
  Clips.add(BARE_HINT, 'straight-up-is-12-the-short-hand-is-the-4aac29.m4a');
  Clips.add(CLOCK_READ, 'you-can-read-this-clock-2f9efd.m4a');
  Clips.add(WHICH_CLOCK, 'which-clock-is-showing-this-time-66922a.m4a');

  /* Fetch the clip map before the first screen. Anything that speaks before it
     lands is held by Clips.defer and replayed, so the opening line is voiced
     rather than robot-voiced -- and if there is no manifest, nothing waits. */
  Clips.load();
  openHome();
}());
