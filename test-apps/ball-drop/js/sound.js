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

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) { /* ignore */ } }
    return ctx;
  }

  function tone(opts) {
    var c = ensure();
    if (!c) return;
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
    setEnabled: function (on) { enabled = !!on; if (enabled) ensure(); },
    isEnabled: function () { return enabled; },
    unlock: function () { ensure(); },
    // The shared context, for the spoken guide (js/voice.js) to schedule its clips on.
    context: function () { return ensure(); },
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
