/*
 * Reading Tree reader -- one engine for every fact book.
 *
 * A book is a folder: reading-app/books/<id>/book.json + art/. books/index.json lists them.
 * Open one with ?book=<id>; with no (or an unknown) id the first listed book opens.
 *
 * Natural page narration is preferred when book.json names a pre-rendered page clip.
 * Timing data holds each word highlighted until the next one starts. Missing, failed, or
 * never-started page clips fall back to the original isolated-word sequence. Tapping a word
 * always plays only its selected word-bank clip.
 * There is NO device text-to-speech and no runtime voice service.
 *
 *   speaker, idle      -> play the natural page clip, or the word sequence as fallback
 *   speaker, playing   -> stop
 *   speaker, stopped   -> (idle again) read from the beginning
 *   tap a word         -> stop page playback, highlight that word, play only it, back to idle
 *   page change        -> stop audio, clear highlight, load the page
 */
(function () {
  "use strict";

  var BOOKS = "../books/";
  var WORDS = "../audio/words/";
  var GAP_MS = 90;            // breath between words during page playback
  var STALL_MS = 4000;        // a page clip that has not started playing by now is not going to
  var PICTURE_WORDS_KEY = "reading-picture-words";
  // Numbers are words too ("76", "2061"): each gets its own spoken clip, never a silent tap.
  var WORD_RE = /[A-Za-z]+(?:'[A-Za-z]+)?|[0-9]+/g;

  var el = {
    book: document.getElementById("book"),
    img: document.getElementById("art-img"),
    pictureWords: document.getElementById("picture-words"),
    pictureWordsToggle: document.getElementById("picture-words-toggle"),
    discoveries: document.getElementById("discoveries"),
    discoveryCard: document.getElementById("discovery-card"),
    text: document.getElementById("text"),
    bubbles: document.getElementById("bubbles"),
    readingMid: document.getElementById("reading-mid"),
    quickWords: document.getElementById("quick-words"),
    speaker: document.getElementById("speaker"),
    prev: document.getElementById("prev"),
    next: document.getElementById("next"),
    dots: document.getElementById("dots"),
    error: document.getElementById("load-error"),
    shelfBack: document.getElementById("shelf-back"),
    readNext: document.getElementById("read-next"),
    readNextImg: document.getElementById("read-next-img")
  };

  var book = null;
  var bookDir = "";
  // "Read next" (owner, 2026-10-06): a book's index.json entry may name `next`, the book after
  // it in a genuine chain (Instructions -> Loops -> Conditions -> Bug, ...). The last page then
  // offers that book's cover. Only a shelved book is offered -- a draft or missing `next` shows
  // nothing -- and it is an invitation, never a lock: every book still opens from the shelf.
  var nextBook = null;        // {id, title} once the next book's cover is known
  var index = 0;
  var run = 0;                // bumps on every stop / page change; stale callbacks check it
  var wordButtons = [];
  var discoveryTimer = 0;
  var fitFrame = 0;
  // There was no existing reader setting to follow. Start with the optional labels out of the
  // painting, then remember an explicit choice on this device. Private/blocked storage is fine.
  var pictureWordsOn = false;
  try { pictureWordsOn = localStorage.getItem(PICTURE_WORDS_KEY) === "on"; } catch (e) { /* off */ }

  // ---------------------------------------------------------------- audio
  // Every clip plays through an <audio> element -- the same path as the page narration.
  // WebAudio was dropped on 2026-10-06 (owner: word taps sometimes silent while the page clip
  // played fine, with the tab's speaker icon showing). WebAudio can keep rendering to an output
  // device the Mac has switched away from, is muted by the iPad's silent switch while media
  // elements are not, and Safari leaves it "interrupted" after an <audio> element has played;
  // a source started on a non-running context plays nothing and never ends. One path, no gaps
  // in behaviour. `ctx` stays null; `load()` only warms the cache now.
  var Ctx = null;
  var ctx = null;
  var buffers = {};           // word -> Promise<AudioBuffer|null>
  var current = null;         // the playing source / element
  var fallbackAudio = null;
  var pageAudio = null;
  var discoveryAudio = null;  // the playing "?" sentence clip, if any
  var pageStall = 0;          // stall-guard timer id for the current page clip; 0 = none armed
  var timingCache = {};       // app-relative timing path -> Promise<object|null>
  var highlightFrame = 0;

  function clearStall() {
    if (!pageStall) return;
    clearTimeout(pageStall);
    pageStall = 0;
  }

  function slug(w) { return w.toLowerCase(); }

  function unlock() {
    if (!Ctx) return;
    if (!ctx) {
      try { ctx = new Ctx(); } catch (e) { ctx = null; return; }
    }
    if (ctx.state === "suspended" && ctx.resume) ctx.resume();
  }

  function load(word) {
    var key = slug(word);
    if (!buffers[key]) {
      buffers[key] = fetch(WORDS + encodeURIComponent(key) + ".m4a")
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(function (data) {
          if (!ctx) return data;  // decoded later, once a tap has made a context
          return new Promise(function (ok, bad) { ctx.decodeAudioData(data, ok, bad); });
        })
        .catch(function (e) {
          console.error("Reading Tree: no clip for \"" + key + "\" -- incomplete build", e);
          delete buffers[key];
          return null;
        });
    }
    return buffers[key].then(function (b) {
      // Pre-tap prefetch kept raw bytes; decode now that a context exists.
      if (b && ctx && !(b instanceof AudioBuffer)) {
        var p = new Promise(function (ok, bad) { ctx.decodeAudioData(b.slice(0), ok, bad); })
          .catch(function () { return null; });
        buffers[key] = p;
        return p;
      }
      return b;
    });
  }

  function stopSound() {
    clearStall();
    if (highlightFrame) {
      cancelAnimationFrame(highlightFrame);
      highlightFrame = 0;
    }
    if (current) {
      // A page performance owns a fresh Audio element. Detach its callbacks before
      // pausing so an old ended/error event cannot settle a later playback attempt.
      if (current === pageAudio) {
        pageAudio.onended = null;
        pageAudio.onerror = null;
        pageAudio.onplaying = null;
        pageAudio = null;
      }
      try {
        if (current.stop) current.stop(); else current.pause();
      } catch (e) { /* already ended */ }
      current = null;
    }
  }

  // Play one word's clip; resolves true when it ended, false when it could not play.
  function playWord(word, myRun, nextWord) {
    var clipWord = ReadingWordClips.clipKey(word, nextWord);
    if (ctx) {
      return load(clipWord).then(function (buf) {
        if (myRun !== run) return false;
        if (!buf || !(buf instanceof AudioBuffer)) return false;
        return new Promise(function (done) {
          var src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.onended = function () { if (current === src) current = null; done(true); };
          current = src;
          src.start(0);
        });
      });
    }
    return new Promise(function (done) {
      if (!fallbackAudio) fallbackAudio = new Audio();
      var a = fallbackAudio;
      var settled = false;
      function end(ok) { if (settled) return; settled = true; clearTimeout(guard); if (current === a) current = null; done(ok); }
      a.onended = function () { end(true); };
      a.onerror = function () { end(false); };
      // A word clip is ~1 s; if it has not ended in 4 s something is stuck -- never hang the reader.
      var guard = setTimeout(function () { try { a.pause(); } catch (e) {} end(false); }, 4000);
      a.src = WORDS + encodeURIComponent(clipWord) + ".m4a";
      current = a;
      var p = a.play();
      if (p && p.catch) p.catch(function () { end(false); });
    });
  }

  // ---------------------------------------------------------------- state
  function setSpeaker(state) {
    el.speaker.setAttribute("data-state", state);
    el.speaker.setAttribute("aria-label", state === "playing" ? "Stop reading" : "Read this page aloud");
  }

  function clearHighlight() {
    wordButtons.forEach(function (b) { b.classList.remove("reading-now"); });
    el.pictureWords.querySelectorAll(".picture-word").forEach(function (b) { b.classList.remove("reading-now"); });
    el.text.classList.remove("page-reading");
    el.bubbles.querySelectorAll(".bubble-reading").forEach(function (b) { b.classList.remove("bubble-reading"); });
  }

  function stopAll() {
    run++;
    stopSound();
    clearHighlight();
    setSpeaker("idle");
  }

  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  function readWordsPage(myRun, from, to) {
    if (!wordButtons.length || myRun !== run) return Promise.resolve(false);
    var i = from || 0;
    var stop = to === undefined ? wordButtons.length : to;
    return new Promise(function (finish) {
      function step() {
        if (myRun !== run) { finish(false); return; }
        if (i >= stop) { clearHighlight(); finish(true); return; }
        var b = wordButtons[i];
        clearHighlight();
        b.classList.add("reading-now");
        playWord(b.getAttribute("data-word"), myRun).then(function (ok) {
          if (myRun !== run) { finish(false); return; }
          if (!ok) flagFailed(b);
          i++;
          return wait(ok ? GAP_MS : 250).then(step);
        });
      }
      step();
    });
  }

  function appAsset(path) {
    return "../" + String(path || "").replace(/^\.\//, "");
  }

  function loadTiming(path) {
    if (!path) return Promise.resolve(null);
    if (!timingCache[path]) {
      timingCache[path] = fetch(appAsset(path))
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .catch(function () { return null; });
    }
    return timingCache[path];
  }

  // `offset`: where in the page recording this clip begins (a bubble's own clip), else 0.
  function followTiming(a, timing, myRun, offset) {
    var words = timing && Array.isArray(timing.words) ? timing.words : [];
    if (!words.length) return;
    // Between words the active index is -1. Clearing on every frame made the highlight
    // blink off in each gap, which reads as flicker rather than as reading. Hold the last
    // spoken word instead: it is replaced only when the next word starts, and dropped by
    // clearHighlight() when playback ends or stops, or when a word is tapped.
    var held = -1;              // last word whose time range covered the playhead
    var shown = -1;             // what is actually marked right now
    function frame() {
      if (myRun !== run || current !== a || a.paused) return;
      var t = a.currentTime + (offset || 0);
      for (var i = 0; i < words.length; i++) {
        if (t >= words[i].start && t < words[i].end) { held = i; break; }
      }
      if (held !== shown) {
        shown = held;
        // Only the per-word mark: clearHighlight() would also drop .page-reading, the soft
        // background that shows the whole page is being read.
        wordButtons.forEach(function (b) { b.classList.remove("reading-now"); });
        if (held >= 0 && wordButtons[held]) wordButtons[held].classList.add("reading-now");
      }
      highlightFrame = requestAnimationFrame(frame);
    }
    frame();
  }

  function playPageClip(narration, myRun, offset) {
    return new Promise(function (done) {
      var a = new Audio();
      a.preload = "auto";
      pageAudio = a;
      var settled = false;
      function finish(ok) {
        if (settled) return;
        settled = true;
        // A clip that was stopped early also ends here, a moment later. By then another tap may
        // be reading, and its glow and stall guard are not this clip's to clear.
        if (myRun === run) {
          clearStall();
          clearHighlight();
        }
        if (current === a) current = null;
        if (pageAudio === a) pageAudio = null;
        done(ok);
      }
      a.onended = function () { finish(true); };
      a.onerror = function () { finish(false); };
      // A page clip that never reaches 'playing' -- a stalled fetch, a decode iPad refuses --
      // would leave this promise pending and the page mute. Arm a guard: if nothing is
      // playing after STALL_MS, stop it and take exactly the path a failed clip takes, so
      // narration-mode runs the word sequence instead. Cleared on playing, error, end and
      // stop, so it can never fire into a clip that started normally.
      a.onplaying = clearStall;
      clearStall();
      pageStall = setTimeout(function () {
        pageStall = 0;
        if (settled) return;
        try { a.pause(); } catch (e) { /* never reached playing */ }
        finish(false);
      }, STALL_MS);
      a.src = appAsset(narration.clip);
      current = a;
      el.text.classList.add("page-reading");
      loadTiming(narration.timing).then(function (timing) {
        if (myRun === run && current === a && timing && timing.text === pageText(book.pages[index])) {
          followTiming(a, timing, myRun, offset);
        }
      });
      var p;
      try { p = a.play(); } catch (e) { finish(false); return; }
      if (p && p.catch) p.catch(function () { finish(false); });
    });
  }

  function pageText(page) {
    return page && page.kind === "cover" ? book.title : ((page && page.text) || "");
  }

  function readPage() {
    stopAll();
    var myRun = run;
    var page = book.pages[index];
    if (!wordButtons.length) return;
    setSpeaker("playing");
    ReadingNarration.play(page,
      function (narration) { return playPageClip(narration, myRun); },
      function () { return readWordsPage(myRun); })
      .then(function () {
        if (myRun !== run) return;
        clearHighlight();
        setSpeaker("idle");
      });
  }

  function readOne(b) {
    stopAll();
    var myRun = run;
    b.classList.add("reading-now");
    var position = wordButtons.indexOf(b);
    var nextWord = position >= 0 && wordButtons[position + 1]
      ? wordButtons[position + 1].getAttribute("data-word") : "";
    playWord(b.getAttribute("data-word"), myRun, nextWord).then(function (ok) {
      if (myRun !== run) return;
      if (!ok) flagFailed(b);
      setTimeout(function () { if (myRun === run) b.classList.remove("reading-now"); }, ok ? 120 : 300);
    });
  }

  function flagFailed(b) {
    b.classList.remove("failed");
    void b.offsetWidth;
    b.classList.add("failed");
  }

  // ---------------------------------------------------------------- rendering
  function renderText(page) {
    var isCover = page.kind === "cover";
    var source = pageText(page);
    var silent = page.narrate === false;
    var comic = isComic(page);
    el.book.classList.toggle("comic", comic);
    el.bubbles.textContent = "";
    el.bubbles.hidden = !comic;
    el.text.className = "text" + (isCover ? " title" : "") + (silent ? " reference-text" : "");
    el.text.textContent = "";
    wordButtons = [];
    el.speaker.hidden = silent;
    if (silent) {
      var reference = document.createElement("span");
      reference.className = "reference-copy";
      reference.textContent = source;
      el.text.appendChild(reference);
      return;
    }
    if (comic) renderBubbles(page);
    else fillWords(el.text, source);
  }

  // Graphic-novel pages (2026-12-27, The Book of Beasts): the words sit over the picture, in
  // narrator boxes and speech bubbles. page.bubbles joined with spaces is exactly page.text, so
  // narration, highlighting and tap-a-word work as on every other page. x, y and w are
  // percentages of the square picture; tip is the point a speech tail reaches towards.
  function isComic(page) { return Array.isArray(page.bubbles) && page.bubbles.length > 0; }

  function renderBubbles(page) {
    page.bubbles.forEach(function (item) {
      var from = wordButtons.length;
      var box = document.createElement("div");
      box.className = "bubble " + (item.tip ? "speech" : "caption");
      box.style.left = item.x + "%";
      box.style.top = item.y + "%";
      box.style.width = item.w + "%";
      fillWords(box, item.text);
      box.setAttribute("data-bubble", el.bubbles.children.length);
      box.setAttribute("data-from", from);
      box.setAttribute("data-to", wordButtons.length);
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", item.text);
      el.bubbles.appendChild(box);
    });
    layoutBubbles();
  }

  // Tap a bubble to hear only that bubble (owner, 2026-12-29). Its clip is that bubble's own part
  // of the page recording (tools/build-bubble-clips.py), so the voice is the same as the full
  // page. Press and hold a word to hear that word alone.
  var HOLD_MS = 450;

  function readBubble(box) {
    stopAll();
    var myRun = run;
    var from = Number(box.getAttribute("data-from")), to = Number(box.getAttribute("data-to"));
    var narration = book.pages[index].narration || {};
    var part = (narration.bubbles || [])[Number(box.getAttribute("data-bubble"))];
    var light = function () { box.classList.add("bubble-reading"); };
    var heard = part
      ? playPageClip({ clip: part.clip, timing: narration.timing }, myRun, part.start)
      : Promise.resolve(false);
    light();
    heard
      .then(function (ok) {
        if (ok || myRun !== run) return ok;
        return readWordsPage(myRun, from, to);
      })
      .then(function () { if (myRun === run) clearHighlight(); });
  }

  // Each bubble shrinks to the narrowest width that keeps its number of lines, centred in its
  // slot. (CSS text-wrap: balance breaks these word buttons too early in WebKit.)
  function layoutBubbles() {
    var page = book && book.pages[index];
    if (!page || !isComic(page)) return;
    var W = el.bubbles.clientWidth;
    el.bubbles.querySelectorAll(".bubble").forEach(function (b, i) {
      var item = page.bubbles[i];
      if (!item || !W) return;
      var full = item.w * W / 100;
      b.style.left = item.x + "%";
      b.style.width = full + "px";
      var tall = b.offsetHeight;
      var css = getComputedStyle(b);
      var edge = b.offsetWidth - b.clientWidth + parseFloat(css.paddingLeft) + parseFloat(css.paddingRight);
      var lo = 0;
      b.querySelectorAll(".chunk").forEach(function (c) { lo = Math.max(lo, c.offsetWidth + edge); });
      var hi = full;
      while (hi - lo > 2) {
        var mid = (lo + hi) / 2;
        b.style.width = mid + "px";
        if (b.offsetHeight > tall) lo = mid; else hi = mid;
      }
      var fit = Math.min(full, Math.ceil(hi) + 2);
      b.style.width = fit + "px";
      b.style.left = item.x * W / 100 + (full - fit) / 2 + "px";
    });
    drawTails();
  }

  // Tails are drawn from the laid-out boxes, so they stay joined at every screen size.
  function drawTails() {
    var page = book && book.pages[index];
    if (!page || !isComic(page)) return;
    var old = el.bubbles.querySelector("svg");
    if (old) old.remove();
    var W = el.bubbles.clientWidth;
    var H = el.bubbles.clientHeight;
    if (!W || !H) return;
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("aria-hidden", "true");
    var boxes = el.bubbles.querySelectorAll(".bubble");
    page.bubbles.forEach(function (item, i) {
      if (!item.tip || !boxes[i]) return;
      var b = boxes[i];
      var tx = item.tip[0] * W / 100;
      var ty = item.tip[1] * H / 100;
      var half = W * 0.013;
      var gap = W * 0.03;
      var L = b.offsetLeft;
      var T = b.offsetTop;
      var R = L + b.offsetWidth;
      var B = T + b.offsetHeight;
      if (tx > L && tx < R && ty > T && ty < B) return;
      var upDown = ty > B || ty < T;
      // The tail opens on the edge nearest the speaker; its fill hides the border there.
      var cx = upDown ? Math.max(L + gap, Math.min(R - gap, tx)) : (tx < L ? L + 2.5 : R - 2.5);
      var cy = upDown ? (ty > B ? B - 2.5 : T + 2.5) : Math.max(T + gap * .7, Math.min(B - gap * .7, ty));
      var px = upDown ? half : 0;
      var py = upDown ? 0 : half;
      var tail = document.createElementNS(NS, "path");
      tail.setAttribute("d", "M" + (cx + px) + " " + (cy + py) + "L" + tx + " " + ty + "L" + (cx - px) + " " + (cy - py));
      svg.appendChild(tail);
    });
    el.bubbles.appendChild(svg);
  }

  function fillWords(target, source) {
    // Split on spaces into chunks ("planets.", "moons,"). A chunk never breaks across a
    // line, so a full stop or comma is never orphaned at a line start; lines break only
    // at the spaces between chunks. Punctuation stays visible but is never spoken.
    source.split(/\s+/).filter(Boolean).forEach(function (chunk, ci) {
      if (ci > 0) target.appendChild(document.createTextNode(" "));
      var wrap = document.createElement("span");
      wrap.className = "chunk";
      var last = 0;
      var m;
      WORD_RE.lastIndex = 0;
      while ((m = WORD_RE.exec(chunk))) {
        if (m.index > last) wrap.appendChild(punct(chunk.slice(last, m.index)));
        var b = document.createElement("button");
        b.type = "button";
        b.className = "word";
        b.textContent = m[0];
        b.setAttribute("data-word", slug(m[0]));
        wrap.appendChild(b);
        wordButtons.push(b);
        last = m.index + m[0].length;
      }
      if (last < chunk.length) wrap.appendChild(punct(chunk.slice(last)));
      target.appendChild(wrap);
    });
  }

  // Give prose more of the page before reducing type, then make only the text panel scroll.
  // The words never change: narration timings and tap-a-word clips are keyed to this exact text.
  function fitTextPanel() {
    if (fitFrame) cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(function () {
      fitFrame = 0;
      el.book.classList.remove("text-roomy");
      el.text.classList.remove("text-compact", "is-scrollable");
      el.readingMid.classList.remove("has-more-text");
      el.text.scrollTop = 0;
      if (el.book.classList.contains("comic")) { layoutBubbles(); return; }
      if (el.text.classList.contains("reference-text") || el.text.classList.contains("title")) return;

      function overflows() { return el.text.scrollHeight > el.text.clientHeight + 1; }
      if (overflows()) el.book.classList.add("text-roomy");
      if (overflows()) el.text.classList.add("text-compact");
      if (overflows()) {
        el.text.classList.add("is-scrollable");
        updateScrollCue();
      }
    });
  }

  function updateScrollCue() {
    var hasMore = el.text.classList.contains("is-scrollable") &&
      el.text.scrollTop + el.text.clientHeight < el.text.scrollHeight - 2;
    el.readingMid.classList.toggle("has-more-text", hasMore);
  }

  function punct(s) {
    var span = document.createElement("span");
    span.className = "punct";
    span.textContent = s;
    return span;
  }

  function renderArt(page) {
    var img = el.img;
    img.classList.remove("loaded");
    img.onload = function () { img.classList.add("loaded"); };
    img.onerror = function () { img.classList.remove("loaded"); };  // cream placeholder stays
    img.src = bookDir + page.art;
    img.alt = "";
  }

  function updatePictureWordsToggle() {
    el.pictureWordsToggle.setAttribute("aria-pressed", pictureWordsOn ? "true" : "false");
    el.pictureWordsToggle.setAttribute("aria-label", (pictureWordsOn ? "Hide" : "Show") + " picture labels");
  }

  // Optional labels are anchored to the square painting, so their percentages survive both
  // tablet orientations. The visible pill is slim; the button itself keeps a 44px tap target.
  function renderPictureWords(page) {
    var items = Array.isArray(page.pictureWords) ? page.pictureWords : [];
    el.pictureWords.textContent = "";
    el.pictureWords.hidden = !pictureWordsOn || items.length === 0;
    items.forEach(function (item) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "picture-word";
      button.textContent = item.word;
      button.style.left = item.x + "%";
      button.style.top = item.y + "%";
      button.setAttribute("data-word", slug(item.word));
      button.setAttribute("aria-label", "Hear " + item.word);
      button.addEventListener("click", function () {
        unlock();
        readOne(button);
      });
      el.pictureWords.appendChild(button);
    });
  }

  // Optional, unscored picture discoveries. Coordinates are percentages of the square
  // painting, so the same data works in both tablet orientations. A tap reveals one short
  // causal sentence; another tap replaces it and it closes itself after six seconds.
  // The "?" sentence is voiced by a pre-rendered clip (item.clip). A missing or failing clip
  // stays silent: no error, the card text still shows.
  function playDiscoveryClip(item) {
    if (!item || !item.clip) return;
    var a = new Audio();
    a.preload = "auto";
    discoveryAudio = a;
    current = a;
    a.onended = function () { if (current === a) current = null; if (discoveryAudio === a) discoveryAudio = null; };
    a.onerror = function () { if (current === a) current = null; if (discoveryAudio === a) discoveryAudio = null; };
    a.src = appAsset(item.clip);
    try {
      var p = a.play();
      if (p && p.catch) p.catch(function () { if (current === a) current = null; });
    } catch (e) { /* silent */ }
  }

  function renderDiscoveries(page) {
    var items = Array.isArray(page.discoveries) ? page.discoveries : [];
    if (discoveryTimer) { clearTimeout(discoveryTimer); discoveryTimer = 0; }
    el.discoveries.textContent = "";
    el.discoveryCard.textContent = "";
    el.discoveryCard.hidden = true;
    el.discoveries.hidden = items.length === 0;
    items.forEach(function (item, itemIndex) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "discovery-hotspot";
      button.style.left = item.x + "%";
      button.style.top = item.y + "%";
      button.style.width = item.w + "%";
      button.style.height = item.h + "%";
      button.setAttribute("aria-label", "Picture discovery " + (itemIndex + 1));
      button.addEventListener("click", function () {
        unlock();
        stopAll();  // silence any page narration, word or earlier discovery clip first
        playDiscoveryClip(item);
        if (discoveryTimer) clearTimeout(discoveryTimer);
        el.discoveries.querySelectorAll(".discovery-hotspot").forEach(function (other) {
          other.classList.toggle("open", other === button);
        });
        el.discoveryCard.textContent = item.label;
        el.discoveryCard.hidden = false;
        discoveryTimer = setTimeout(function () {
          if (current && current === discoveryAudio) stopSound();  // card closed: voice stops
          el.discoveryCard.hidden = true;
          button.classList.remove("open");
          discoveryTimer = 0;
        }, 6000);
      });
      el.discoveries.appendChild(button);
    });
  }

  function renderQuickWords(page) {
    var items = Array.isArray(page.quickWords) ? page.quickWords : [];
    el.quickWords.textContent = "";
    el.quickWords.hidden = items.length === 0;
    el.book.classList.toggle("has-quick-words", items.length > 0);
    if (!items.length) return;

    var label = document.createElement("span");
    label.className = "quick-words-label";
    label.textContent = "Quick Words · คำศัพท์";
    el.quickWords.appendChild(label);
    items.forEach(function (item) {
      var pair = document.createElement("span");
      pair.className = "quick-word-pair";
      pair.textContent = item.en + " — " + item.th;
      el.quickWords.appendChild(pair);
    });
  }

  function renderDots() {
    el.dots.textContent = "";
    book.pages.forEach(function (p, i) {
      var d = document.createElement("span");
      if (i === index) d.className = "on";
      el.dots.appendChild(d);
    });
  }

  function show(i, animate) {
    stopAll();
    index = Math.max(0, Math.min(book.pages.length - 1, i));
    var page = book.pages[index];
    var go = function () {
      renderArt(page);
      renderPictureWords(page);
      renderDiscoveries(page);
      renderQuickWords(page);
      renderText(page);
      fitTextPanel();
      renderDots();
      el.prev.hidden = index === 0;
      var last = index === book.pages.length - 1;
      el.next.classList.toggle("again", last);
      el.next.setAttribute("aria-label", last ? "Back to the cover" : "Next page");
      el.readNext.hidden = !(last && nextBook);
      // Warm the clips for this page and the next.
      wordButtons.forEach(function (b) { load(b.getAttribute("data-word")); });
      el.pictureWords.querySelectorAll(".picture-word").forEach(function (b) { load(b.getAttribute("data-word")); });
      if (page.narration && page.narration.timing) loadTiming(page.narration.timing);
      el.book.classList.remove("turning");
      try { history.replaceState(null, "", "?book=" + encodeURIComponent(book.id) + "&page=" + index + setQuery + fromQuery); } catch (e) { /* file: */ }
    };
    if (animate) {
      el.book.classList.add("turning");
      setTimeout(go, 120);
    } else {
      go();
    }
  }

  // ---------------------------------------------------------------- dev view
  // Owner 2026-10-15: on the Test Hub only (never the live bookshelf), a "Word by word"
  // button reads the page with the tap-a-word clips, to compare against the rendered
  // sentence narration. ?dev=1 shows it locally. It uses the same run/stop rules as the
  // speaker, so the two never talk over each other.
  var DEV = /\/test-apps\//.test(location.pathname) || /[?&]dev=1(?:&|$)/.test(location.search);
  if (DEV) {
    var devWords = document.createElement("button");
    devWords.type = "button";
    devWords.className = "dev-words";
    devWords.setAttribute("data-state", "idle");
    devWords.innerHTML = '<span class="dev-tag">DEV</span><span class="dev-label">Word by word</span>';
    document.body.appendChild(devWords);
    var setDev = function (state) {
      devWords.setAttribute("data-state", state);
      devWords.querySelector(".dev-label").textContent = state === "playing" ? "Stop" : "Word by word";
    };
    var stopAllBase = stopAll;
    stopAll = function () { stopAllBase(); setDev("idle"); };
    devWords.addEventListener("click", function () {
      unlock();
      if (devWords.getAttribute("data-state") === "playing") { stopAll(); return; }
      stopAll();
      var myRun = run;
      if (!wordButtons.length) return;
      setDev("playing");
      readWordsPage(myRun).then(function () {
        if (myRun !== run) return;
        clearHighlight();
        setDev("idle");
      });
    });
  }

  // ---------------------------------------------------------------- events
  el.speaker.addEventListener("click", function () {
    unlock();
    if (el.speaker.getAttribute("data-state") === "playing") stopAll();
    else readPage();
  });
  updatePictureWordsToggle();
  el.pictureWordsToggle.addEventListener("click", function () {
    stopAll();
    pictureWordsOn = !pictureWordsOn;
    try { localStorage.setItem(PICTURE_WORDS_KEY, pictureWordsOn ? "on" : "off"); } catch (e) { /* session only */ }
    updatePictureWordsToggle();
    if (book) renderPictureWords(book.pages[index]);
  });
  el.text.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest(".word") : null;
    if (!b) return;
    unlock();
    readOne(b);
  });
  // A tap reads the bubble; holding a finger on a word reads that word when it lifts, inside
  // the tap itself, which is the only place iPadOS lets sound start.
  var pressedAt = 0;
  el.bubbles.addEventListener("pointerdown", function (e) { pressedAt = e.timeStamp; });
  el.bubbles.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  el.bubbles.addEventListener("click", function (e) {
    var box = e.target.closest ? e.target.closest(".bubble") : null;
    if (!box) return;
    var word = e.target.closest(".word");
    var held = pressedAt && e.timeStamp - pressedAt >= HOLD_MS;
    pressedAt = 0;
    unlock();
    if (word && held) readOne(word); else readBubble(box);
  });
  el.text.addEventListener("scroll", updateScrollCue, { passive: true });
  addEventListener("resize", fitTextPanel);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTextPanel);
  el.prev.addEventListener("click", function () { unlock(); if (index > 0) show(index - 1, true); });
  el.next.addEventListener("click", function () {
    unlock();
    show(index === book.pages.length - 1 ? 0 : index + 1, true);
  });
  document.addEventListener("keydown", function (e) {
    if (!book) return;
    if (e.key === "ArrowRight") el.next.click();
    else if (e.key === "ArrowLeft" && index > 0) el.prev.click();
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden && book) stopAll(); });

  // ---------------------------------------------------------------- boot
  function fail(why) {
    console.error("Reading Tree:", why);
    el.book.hidden = true;
    el.error.hidden = false;
  }

  var params = new URLSearchParams(location.search);
  // ?from=wordbook rides along so the bookshelf's back arrow still returns to Our Word Book.
  var from = params.get("from") === "wordbook" ? "wordbook" : "";
  var fromQuery = from ? "&from=" + from : "";
  // ?set=<id>: the book was opened from a book set's shelf, so back returns there (2026-10-06).
  // The set id rides along on page turns and "Read next"; a stale id falls back to the shelf.
  var setId = params.get("set") || "";
  var setQuery = setId ? "&set=" + encodeURIComponent(setId) : "";
  el.shelfBack.href = "../index.html" + (from ? "?from=" + from : "");
  el.shelfBack.addEventListener("click", stopAll);
  el.readNext.addEventListener("click", stopAll);
  function findNext(entries, id) {
    var me = entries.filter(function (b) { return b && b.id === id; })[0];
    var nx = me && me.next ? entries.filter(function (b) { return b && b.id === me.next && b.draft !== true; })[0] : null;
    if (!nx) return;
    var dir = BOOKS + nx.id + "/";
    fetch(dir + "book.json")
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (b) {
        var pages = b.pages || [];
        var cover = pages.filter(function (p) { return p.kind === "cover"; })[0] || pages[0];
        if (cover && cover.art) el.readNextImg.src = dir + cover.art;
        var title = b.title || nx.title || nx.id;
        el.readNext.href = "./?book=" + encodeURIComponent(nx.id) + setQuery + fromQuery;
        el.readNext.setAttribute("aria-label", "Read next: " + title);
        nextBook = { id: nx.id, title: title };
        if (book && index === book.pages.length - 1) el.readNext.hidden = false;
      })
      .catch(function (err) { console.error("Reading Tree: next book " + nx.id, err); });
  }
  fetch(BOOKS + "index.json")
    .then(function (r) { if (!r.ok) throw new Error("books/index.json " + r.status); return r.json(); })
    .then(function (list) {
      var ids = (list.books || []).map(function (b) { return b.id; });
      var want = params.get("book");
      var id = ids.indexOf(want) >= 0 ? want : ids[0];
      if (!id) throw new Error("no books listed");
      var set = (list.sets || []).filter(function (s) { return s && s.id === setId && (s.books || []).indexOf(id) >= 0; })[0];
      if (set) {
        el.shelfBack.href = "../index.html?set=" + encodeURIComponent(set.id) + fromQuery;
        el.shelfBack.setAttribute("aria-label", "Back to " + set.title);
      } else {
        setId = "";
        setQuery = "";
      }
      findNext(list.books, id);
      bookDir = BOOKS + id + "/";
      return fetch(bookDir + "book.json");
    })
    .then(function (r) { if (!r.ok) throw new Error("book.json " + r.status); return r.json(); })
    .then(function (b) {
      book = b;
      document.title = b.title;
      var p = parseInt(params.get("page"), 10);
      show(isNaN(p) ? 0 : p, false);
    })
    .catch(fail);
})();
