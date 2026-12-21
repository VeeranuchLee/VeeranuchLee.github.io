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
 * Every clip is fetched up front and decoded on the game's AudioContext, and say()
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

  // Bytes are fetched at load (no audio context needed); DECODING happens on the game's own
  // AudioContext once a tap has created it (round 5: the earlier OfflineAudioContext decode
  // was one more Safari-specific path to go wrong, and decoding on the playing context is
  // what every Safari supports).
  var raw = {}, decoding = {}, errors = [];
  function load(extra) {
    if (have) return;
    have = {};
    try {
      fetch(ROOT + "clips.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.clips) { errors.push("clips.json"); return; }
        j.clips.concat(extra || []).forEach(function (id) {
          have[id] = true;
          fetch(ROOT + id + ".m4a").then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (ab) {
            if (ab) raw[id] = ab; else errors.push("fetch " + id);
          }).catch(function () { errors.push("fetch " + id); });
        });
      }).catch(function () { errors.push("clips.json"); });
    } catch (e) { errors.push("fetch unavailable"); }
  }
  function decode(ctx, id) {
    if (bufs[id]) return Promise.resolve(true);
    if (!raw[id] || !ctx) return Promise.resolve(false);
    if (decoding[id]) return decoding[id];
    decoding[id] = new Promise(function (resolve) {
      var ok = function (b) {
        // Cut the AAC encoder's silent priming and tail, keeping 10/20 ms either side.
        var d = b.getChannelData(0), sr = b.sampleRate, i = 0, k = d.length - 1;
        while (i < k && Math.abs(d[i]) < 0.004) i++;
        while (k > i && Math.abs(d[k]) < 0.004) k--;
        bufs[id] = { b: b, s: Math.max(0, i / sr - 0.01), e: Math.min(b.duration, k / sr + 0.02) };
        decoded++;
        resolve(true);
      };
      var bad = function () { errors.push("decode " + id); decoding[id] = null; resolve(false); };
      try {
        // slice(): Safari detaches the buffer it decodes, and a retry needs the bytes again
        var p = ctx.decodeAudioData(raw[id].slice(0), ok, bad);
        if (p && p.catch) p.catch(bad);
      } catch (e) { bad(); }
    });
    return decoding[id];
  }
  function decodeAll(ctx) { Object.keys(raw).forEach(function (id) { decode(ctx, id); }); }
  // resolves true once the context is running (or false after `ms`)
  function running(ctx, ms) {
    return new Promise(function (resolve) {
      if (!ctx) return resolve(false);
      if (ctx.state === "running") return resolve(true);
      try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ }
      var t0 = performance.now();
      (function poll() {
        if (ctx.state === "running") return resolve(true);
        if (performance.now() - t0 > ms) return resolve(false);
        setTimeout(poll, 30);
      })();
    });
  }

  function dur(id) { var w = bufs[id]; return w ? w.e - w.s : EST; }

  function stop() {
    if (!job) return;
    job.over = true;
    job.srcs.forEach(function (s) { try { s.stop(); } catch (e) { /* already stopped */ } });
    job = null;
  }

  // say(script, {name, onDone}) -> plays (or silently paces) the script; returns the clip list.
  // Waits briefly for the context to be running and the clips to be decoded -- right after
  // the first tap resume() is still pending, and deciding "silent" at that instant is exactly
  // how a whole line used to be lost.
  function say(script, opts) {
    opts = opts || {};
    stop();
    var clips = script.filter(function (x) { return typeof x === "string"; });
    var entry = { name: opts.name || "", clips: clips.slice(), audible: null };
    history.push(entry);
    if (history.length > 30) history.shift();
    var j = { over: false, srcs: [], cues: [], audible: false, ctx: null, name: entry.name, clips: clips, pending: true };
    job = j;
    var ctx = null;
    try { ctx = !document.hidden && window.BDSound && BDSound.isEnabled() ? BDSound.context() : null; } catch (e) { ctx = null; }
    if (!ctx) { start(j, script, false, opts, entry); return clips; }
    decodeAll(ctx);
    Promise.all([running(ctx, 1500)].concat(clips.map(function (id) { return decode(ctx, id); }))).then(function (r) {
      if (j.over) return;
      // An unavailable optional line must not silence the rest of the guide.
      var ready = clips.every(function (id, i) { return r[i + 1] || id.indexOf("v1218/") === 0; });
      start(j, script, r[0] && ready && clips.some(function (id) { return bufs[id]; }), opts, entry);
    });
    return clips;
  }

  function start(j, script, audible, opts, entry) {
    var ctx = audible ? BDSound.context() : null;
    if (audible && !ctx) audible = false;
    j.audible = audible; j.ctx = ctx; j.pending = false; entry.audible = audible;
    var now = audible ? ctx.currentTime : performance.now() / 1000;
    var t = now + 0.05, prevClip = false;
    script.forEach(function (x) {
      if (typeof x === "string") {
        if (prevClip) t += WORD_GAP;
        if (audible && bufs[x]) {
          var w = bufs[x], s = ctx.createBufferSource();
          s.buffer = w.b; s.connect(ctx.destination);
          try {
            s.start(t, w.s, w.e - w.s);
            j.srcs.push(s);
          } catch (e) { /* blocked playback stays silent */ }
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
    requestAnimationFrame(tick);
  }

  function tick() {
    var j = job;
    if (!j || j.over || j.pending) return;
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

  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); });

  window.BDVoice = {
    load: load,
    say: say,
    stop: stop,
    num: num,
    has: function (id) { return !!(have && have[id]); },
    state: function () {
      return { playing: !!job, name: job ? job.name : null, audible: job ? job.audible : null,
        indexed: have ? Object.keys(have).length : 0, fetched: Object.keys(raw).length, decoded: decoded,
        errors: errors.slice(), history: history.slice() };
    }
  };
})();
