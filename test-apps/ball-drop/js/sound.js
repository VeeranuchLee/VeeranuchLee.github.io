/*
 * Bounce & Count — sound. WebAudio synthesis only (AUDIO-DIRECTION.md: interaction sounds
 * are synthesised at runtime and never shipped as files). Each world names a "kit" in its
 * sound slot; the kit decides timbre, the game decides when.
 */
(function () {
  "use strict";
  var ctx = null;
  var master = null;
  var enabled = true;
  // Pentatonic steps (C major pentatonic) so any run of bounces sounds musical.
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  function hz(semi) { return 523.25 * Math.pow(2, semi / 12); } // C5 base

  // ── The shared AudioContext (round 5, 2026-12-06: owner "why i can't hear sound now?") ──
  // Created lazily INSIDE a user gesture (iOS Safari only lets a context start from one),
  // resumed from ANY non-running state -- iOS reports "interrupted" after a lock, a call or
  // backgrounding, and the old code only resumed "suspended", so the game stayed silent until a
  // reload -- and kept awake by the repo's shared audio-wake.js (pointerdown/touchend/keydown,
  // visibilitychange, pageshow; rebuilds a closed context). Voice (js/voice.js) plays on this
  // same context.
  var created = 0, scheduled = 0, primedFor = null;

  function create() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { ctx = null; return null; }
    created++;
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    return ctx;
  }
  function resume(c) {
    if (c && c.state !== "running" && c.state !== "closed") {
      try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ }
    }
  }
  // Inside a gesture: create if needed, resume, and play one silent sample (the classic iOS
  // unlock: a buffer started within the gesture), once per context.
  function prime() {
    if (!enabled) return null;
    if (!ctx || ctx.state === "closed") create();
    if (!ctx) return null;
    resume(ctx);
    if (primedFor !== ctx) {
      primedFor = ctx;
      try {
        var b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource();
        src.buffer = b; src.connect(ctx.destination); src.start(0);
      } catch (e) { /* ignore */ }
    }
    return ctx;
  }
  // Outside a gesture: never create (a context born outside a gesture starts locked on iOS);
  // just resume what exists.
  function ensure() {
    if (!enabled || !ctx) return null;
    if (ctx.state === "closed") return null;
    resume(ctx);
    return ctx;
  }
  // First in line for every gesture, before any click handler runs.
  ["pointerdown", "touchend", "keydown"].forEach(function (name) {
    document.addEventListener(name, prime, { capture: true, passive: true });
  });
  if (window.AudioWake) {
    window.AudioWake.attach(function () { return ctx; }, function () {
      // closed: rebuild a fresh context and master; the next gesture primes it
      ctx = null; master = null; primedFor = null;
      if (enabled) create();
    });
  }

  function tone(opts) {
    var c = ensure();
    if (!c) return;
    scheduled++;
    var t = c.currentTime + (opts.delay || 0);
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = opts.type || "sine";
    o.frequency.setValueAtTime(opts.f, t);
    if (opts.f2) o.frequency.exponentialRampToValueAtTime(opts.f2, t + (opts.sweep || opts.dur));
    var peak = opts.gain == null ? 0.25 : opts.gain;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + opts.dur + 0.05);
  }

  function noise(opts) {
    var c = ensure();
    if (!c) return;
    var t = c.currentTime + (opts.delay || 0);
    var len = Math.floor(c.sampleRate * opts.dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var f = c.createBiquadFilter();
    f.type = opts.filter || "bandpass";
    f.frequency.value = opts.freq || 1200;
    f.Q.value = opts.q || 1;
    var g = c.createGain();
    g.gain.value = opts.gain || 0.15;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  function bell(semi, delay, gain) {
    var f = hz(semi);
    tone({ f: f, dur: 0.9, gain: gain || 0.16, delay: delay });
    tone({ f: f * 2.01, dur: 0.5, gain: (gain || 0.16) * 0.35, delay: delay });
    tone({ f: f * 3.03, dur: 0.25, gain: (gain || 0.16) * 0.15, delay: delay });
  }

  var KITS = {
    garden: {
      bounce: function (step) {           // wooden seed-pod tok
        var f = hz(PENTA[step % PENTA.length] - 5);
        tone({ type: "triangle", f: f, dur: 0.16, gain: 0.22 });
        tone({ f: f * 2.5, dur: 0.05, gain: 0.05 });
      },
      roll: function () { noise({ dur: 0.35, freq: 2500, q: 0.7, gain: 0.05 }); },
      land: function () {
        tone({ type: "sine", f: 180, f2: 110, dur: 0.18, gain: 0.25 });
        noise({ dur: 0.12, freq: 900, q: 0.8, gain: 0.08 });
      },
      payoff: function (i) { bell(PENTA[i % PENTA.length], 0, 0.15); },
      launch: function () { tone({ f: 330, f2: 660, dur: 0.18, sweep: 0.15, gain: 0.12 }); }
    },
    lagoon: {
      bounce: function (step) {           // bubble bloop: rising sine sweep
        var f = hz(PENTA[step % PENTA.length] - 12);
        tone({ f: f, f2: f * 2.2, sweep: 0.09, dur: 0.14, gain: 0.2 });
      },
      roll: function () {
        for (var i = 0; i < 4; i++) tone({ f: 600 + i * 140, f2: 1300 + i * 200, sweep: 0.06, dur: 0.07, gain: 0.05, delay: i * 0.07 });
      },
      land: function () {
        tone({ f: 220, f2: 420, sweep: 0.1, dur: 0.16, gain: 0.2 });
        noise({ dur: 0.2, filter: "lowpass", freq: 700, gain: 0.07 });
      },
      payoff: function (i) {              // glassy marimba
        var f = hz(PENTA[i % PENTA.length]);
        tone({ f: f, dur: 0.55, gain: 0.17 });
        tone({ f: f * 4, dur: 0.12, gain: 0.05 });
      },
      launch: function () { tone({ f: 260, f2: 900, dur: 0.22, sweep: 0.2, gain: 0.1 }); }
    }
  };

  window.BDSound = {
    // Not a gesture at start-up, so this never creates the context; the toggle's click is a
    // gesture and calls unlock() itself.
    setEnabled: function (on) { enabled = !!on; },
    isEnabled: function () { return enabled; },
    unlock: function () { prime(); },
    // The shared context, for the spoken guide (js/voice.js) to schedule its clips on.
    context: function () { return ensure(); },
    debug: function () { return { state: ctx ? ctx.state : "none", created: created, scheduled: scheduled, enabled: enabled }; },
    kit: function (name) {
      var k = KITS[name] || KITS.garden;
      return {
        bounce: function (s) { if (enabled) k.bounce(s); },
        roll: function () { if (enabled) k.roll(); },
        land: function () { if (enabled) k.land(); },
        payoff: function (i) { if (enabled) k.payoff(i); },
        launch: function () { if (enabled) k.launch(); }
      };
    },
    tap: function () { if (enabled) tone({ type: "triangle", f: 880, dur: 0.07, gain: 0.08 }); },
    mark: function (n) { if (enabled) tone({ type: "sine", f: hz(PENTA[Math.min(n, PENTA.length - 1)]), dur: 0.18, gain: 0.12 }); },
    unmark: function () { if (enabled) tone({ type: "sine", f: 440, f2: 330, dur: 0.12, gain: 0.08 }); },
    correct: function () {
      if (!enabled) return;
      [0, 4, 7, 12].forEach(function (s, i) { bell(s, i * 0.09, 0.12); });
    },
    gentleMiss: function () {
      if (!enabled) return;
      tone({ type: "triangle", f: 392, dur: 0.22, gain: 0.09 });
      tone({ type: "triangle", f: 349, dur: 0.3, gain: 0.08, delay: 0.16 });
    },
    hint: function () { if (enabled) tone({ f: 660, f2: 990, sweep: 0.2, dur: 0.3, gain: 0.08 }); },
    // Celebration fanfares (round 3). Every one RISES and lands within about 1.5 s, like the
    // maths apps' celebrate(): a short tune plus a scatter of band-passed sparkle noise.
    fanfare: function (kind, world) {
      if (!enabled) return;
      var sparkle = function (n, start, gap) { for (var i = 0; i < n; i++) noise({ dur: 0.05, delay: start + i * gap, filter: "bandpass", freq: 3000 + Math.random() * 2600, q: 3, gain: 0.05 }); };
      if (kind === "confetti") {
        [0, 4, 7, 12, 16].forEach(function (st, i) { bell(st, i * 0.09, 0.12); });
        sparkle(6, 0.1, 0.12);
      } else if (kind === "burst" && world === "lagoon") {
        for (var i = 0; i < 6; i++) tone({ f: 300 + i * 90, f2: 900 + i * 160, sweep: 0.08, dur: 0.12, gain: 0.12, delay: i * 0.1 });
        bell(12, 0.65, 0.12); bell(16, 0.75, 0.1);
      } else if (kind === "burst") {
        [7, 9, 12, 14, 16, 19, 21].forEach(function (st, i) { bell(st, i * 0.07, 0.09); });
        sparkle(5, 0.2, 0.1);
      } else if (kind === "stars") {
        [24, 21, 19, 16].forEach(function (st, i) { bell(st, i * 0.07, 0.08); });
        [7, 12, 16, 19].forEach(function (st, i) { bell(st, 0.35 + i * 0.09, 0.12); });
        sparkle(4, 0.3, 0.1);
      } else if (kind === "bounce") {
        [0, 4, 7, 12].forEach(function (st, i) {
          var f = hz(st - 12);
          tone({ type: "triangle", f: f * 1.6, f2: f, sweep: 0.12, dur: 0.18, gain: 0.14, delay: i * 0.16 });
        });
        bell(12, 0.7, 0.12);
      } else if (kind === "unlock") {
        [[0, 0], [4, 0.1], [7, 0.2], [12, 0.32], [7, 0.46], [12, 0.58], [16, 0.68], [12, 0.82]].forEach(function (n) { bell(n[0], n[1], 0.12); });
        [12, 16, 19, 24].forEach(function (st, i) { bell(st, 0.9 + i * 0.08, 0.08); });
        sparkle(8, 0.05, 0.13);
      } else { // calm, calm-big: one soft chord
        [0, 4, 7].forEach(function (st) { tone({ f: hz(st), dur: 1.1, gain: 0.06, attack: 0.08 }); });
      }
    }
  };
})();
