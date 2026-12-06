/*
 * Bounce & Count — spoken guide player (round 4, 2026-12-06).
 *
 * Owner, 2026-12-06: "add voice to guide pls. need to help children calculate it."
 *
 * Every word is a pre-rendered clip (assets/voice/, AUDIO-DIRECTION.md): guide phrases in the
 * Magic Math Narrator voice plus number words reused from Magic Math's cast-words set. Nothing
 * here ever calls a speech service; there is no key and no speechSynthesis.
 *
 * How a line plays, following AUDIO-DIRECTION.md's playback rules ("queue every piece
 * immediately and let the queue order them"; never chain on onend): a script is a list of
 *   "clip-id" | { gap: ms } | { cue: function }
 * Every clip is decoded up front (OfflineAudioContext, which needs no tap), and say()
 * schedules the WHOLE script on the shared AudioContext at once, recording the audio-clock
 * time each cue falls at. A frame loop fires each cue when the audio clock reaches it, so a
 * highlight lands with the word it belongs to rather than on a guessed timer.
 *
 * If sound is off, the context is not running yet, or a clip failed to load, the same script
 * runs silently on its estimated timings: the highlights, ball numbers and text still guide.
 * stop() cancels everything cleanly (answering, launching, leaving, or tapping a ball).
 */
(function () {
  "use strict";
  var ROOT = "assets/voice/";
  var WORD_GAP = 0.03;          // seconds between two clips with no explicit gap
  var EST = 0.7;                // estimated seconds for a clip that is not decoded
  var have = null, bufs = {}, decoded = 0;
  var job = null;
  var history = [];
  var ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];

  function words(n) {
    if (n < 20) return ONES[n];
    var t = { 2: "twenty", 3: "thirty" }[Math.floor(n / 10)];
    return n % 10 ? t + "-" + ONES[n % 10] : t;
  }
  function num(n) { return "cw-" + words(n); }

  function load() {
    if (have) return;
    have = {};
    try {
      fetch(ROOT + "clips.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.clips) return;
        var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        var dec = null;
        try { dec = OAC ? new OAC(1, 1, 24000) : null; } catch (e) { dec = null; }
        j.clips.forEach(function (id) {
          have[id] = true;
          fetch(ROOT + id + ".m4a").then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (ab) {
            if (!ab || !dec) return;
            var done = function (b) {
              // Cut the AAC encoder's silent priming and tail, keeping 10/20 ms either side.
              var d = b.getChannelData(0), sr = b.sampleRate, i = 0, k = d.length - 1;
              while (i < k && Math.abs(d[i]) < 0.004) i++;
              while (k > i && Math.abs(d[k]) < 0.004) k--;
              bufs[id] = { b: b, s: Math.max(0, i / sr - 0.01), e: Math.min(b.duration, k / sr + 0.02) };
              decoded++;
            };
            var p = dec.decodeAudioData(ab, done, function () {});
            if (p && p.catch) p.catch(function () {});
          }).catch(function () {});
        });
      }).catch(function () {});
    } catch (e) { /* no fetch: silent guide */ }
  }

  function dur(id) { var w = bufs[id]; return w ? w.e - w.s : EST; }

  function stop() {
    if (!job) return;
    job.over = true;
    job.srcs.forEach(function (s) { try { s.stop(); } catch (e) { /* already stopped */ } });
    job = null;
  }

  // say(script, {name, onDone}) -> plays (or silently paces) the script; returns the clip list.
  function say(script, opts) {
    opts = opts || {};
    stop();
    var ctx = null;
    try { ctx = window.BDSound && BDSound.isEnabled() ? BDSound.context() : null; } catch (e) { ctx = null; }
    var clips = script.filter(function (x) { return typeof x === "string"; });
    var audible = !!(ctx && ctx.state === "running" && clips.every(function (id) { return bufs[id]; }));
    var j = { over: false, srcs: [], cues: [], audible: audible, ctx: ctx, name: opts.name || "", clips: clips };
    var now = audible ? ctx.currentTime : performance.now() / 1000;
    var t = now + 0.05, prevClip = false;
    script.forEach(function (x) {
      if (typeof x === "string") {
        if (prevClip) t += WORD_GAP;
        if (audible) {
          var w = bufs[x], s = ctx.createBufferSource();
          s.buffer = w.b; s.connect(ctx.destination);
          s.start(t, w.s, w.e - w.s);
          j.srcs.push(s);
        }
        t += dur(x);
        prevClip = true;
      } else if (x && x.gap != null) {
        t += x.gap / 1000; prevClip = false;
      } else if (x && x.cue) {
        j.cues.push({ t: t, fn: x.cue });
      }
    });
    j.end = t;
    j.onDone = opts.onDone;
    history.push({ name: j.name, clips: clips.slice(), audible: audible });
    if (history.length > 30) history.shift();
    job = j;
    requestAnimationFrame(tick);
    return clips;
  }

  function tick() {
    var j = job;
    if (!j || j.over) return;
    var now = j.audible ? j.ctx.currentTime : performance.now() / 1000;
    while (j.cues.length && j.cues[0].t <= now) {
      var c = j.cues.shift();
      try { c.fn(); } catch (e) { /* a cue never breaks the line */ }
      if (j.over) return;
    }
    if (now >= j.end && !j.cues.length) {
      job = null;
      if (j.onDone) try { j.onDone(); } catch (e) { /* ignore */ }
      return;
    }
    requestAnimationFrame(tick);
  }

  window.BDVoice = {
    load: load,
    say: say,
    stop: stop,
    num: num,
    has: function (id) { return !!(have && have[id]); },
    state: function () {
      return { playing: !!job, name: job ? job.name : null, audible: job ? job.audible : null,
        indexed: have ? Object.keys(have).length : 0, decoded: decoded, history: history.slice() };
    }
  };
})();
