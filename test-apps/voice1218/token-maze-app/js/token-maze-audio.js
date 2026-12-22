/*
 * Token Maze — sound. Interaction sounds are synthesised at runtime with
 * WebAudio (AUDIO-DIRECTION.md decision 6): soft, short, pleasant; nothing is
 * sampled. Two feedback lines are pre-rendered speech in assets/voice/v1218/
 * (narration/just-in-case-1218.json). They play through this same context,
 * one at a time, after the first gesture has resumed it — a line that speaks
 * from the game loop would be silent on a fresh Audio element. The context is
 * created and resumed on the first gesture, and every method is safe to call
 * with no AudioContext at all — sound is a garnish, never a dependency.
 */
(function (root) {
  "use strict";

  /* Ids match narration/just-in-case-1218.json. Loaded after unlock so a later
     line can start from a decoded buffer instead of a fresh element. */
  var VOICE_IDS = ["all-tokens-eaten-aacd1a", "bump-back-to-the-start-1592e5"];

  function TokenMazeAudio() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._voiceSrc = null;
    this._voiceGen = 0;
    this._voiceGain = null;
    this._voiceBufs = {};
    this._voiceLoads = {};
    var self = this;
    if (root.document && root.document.addEventListener) {
      root.document.addEventListener("visibilitychange", function () {
        if (root.document.hidden) self.stopVoice();
      });
    }
  }

  TokenMazeAudio.prototype.unlock = function () {
    try {
      if (!this.ctx) {
        var Ctx = root.AudioContext || root.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
      this._primeVoice();
    } catch (e) { /* sound is optional */ }
  };

  TokenMazeAudio.prototype.setMuted = function (muted) {
    this.muted = !!muted;
    if (this.muted) this.stopVoice();
  };

  TokenMazeAudio.prototype.stopVoice = function () {
    this._voiceGen += 1;
    if (!this._voiceSrc) return;
    try { this._voiceSrc.stop(); } catch (e) { /* already ended */ }
    this._voiceSrc = null;
  };

  TokenMazeAudio.prototype._primeVoice = function () {
    var self = this;
    VOICE_IDS.forEach(function (id) { self._loadVoice(id); });
  };

  TokenMazeAudio.prototype._loadVoice = function (id) {
    var self = this;
    if (this._voiceBufs[id]) return Promise.resolve(this._voiceBufs[id]);
    if (this._voiceLoads[id]) return this._voiceLoads[id];
    if (!this.ctx) return Promise.resolve(null);
    this._voiceLoads[id] = fetch("./assets/voice/v1218/" + id + ".m4a").then(function (response) {
      if (!response.ok) throw new Error("missing");
      return response.arrayBuffer();
    }).then(function (bytes) {
      return self.ctx.decodeAudioData(bytes);
    }).then(function (audioBuf) {
      self._voiceBufs[id] = audioBuf;
      return audioBuf;
    }).catch(function () {
      self._voiceLoads[id] = null;
      return null;
    });
    return this._voiceLoads[id];
  };

  TokenMazeAudio.prototype._startVoice = function (buf) {
    if (!buf || this.muted || !this.ctx) return;
    if (root.document && root.document.hidden) return;
    try {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
      if (!this._voiceGain) {
        this._voiceGain = this.ctx.createGain();
        this._voiceGain.gain.value = 1;
        this._voiceGain.connect(this.ctx.destination);
      }
      var src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this._voiceGain);
      var self = this;
      src.onended = function () { if (self._voiceSrc === src) self._voiceSrc = null; };
      this._voiceSrc = src;
      src.start();
    } catch (e) { /* a blocked or missing clip stays silent */ }
  };

  /* One clip at a time. A missing file, a muted speaker, or a decode failure
     is silence — never speechSynthesis, never a thrown error. */
  TokenMazeAudio.prototype.say = function (id) {
    if (!id || this.muted || !this.ctx) return;
    this.stopVoice();
    var buf = this._voiceBufs[id];
    if (buf) { this._startVoice(buf); return; }
    var gen = this._voiceGen;
    var self = this;
    this._loadVoice(id).then(function (ready) {
      if (!ready || gen !== self._voiceGen || self.muted) return;
      self._startVoice(ready);
    }).catch(function () {});
  };

  TokenMazeAudio.prototype._tone = function (opts) {
    if (!this.ctx || this.muted) return;
    try {
      var o = opts || {};
      var freq = o.freq || 440, dur = o.dur || 0.15, type = o.type || "sine";
      var gain = o.gain || 0.14, delay = o.delay || 0, end = o.end || freq;
      var t0 = this.ctx.currentTime + delay;
      var osc = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (end !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, end), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) { /* one lost blip never matters */ }
  };

  TokenMazeAudio.prototype.ui = function () { this._tone({ freq: 660, dur: 0.07, type: "triangle", gain: 0.1 }); };
  TokenMazeAudio.prototype.step = function () { this._tone({ freq: 390, dur: 0.05, gain: 0.05 }); };
  TokenMazeAudio.prototype.eat = function (n) {
    var scale = [523.25, 587.33, 659.25, 783.99, 880];
    var f = scale[n % scale.length];
    this._tone({ freq: f, dur: 0.14, gain: 0.18 });
    this._tone({ freq: f * 2, dur: 0.1, gain: 0.05, delay: 0.02 });
  };
  TokenMazeAudio.prototype.blocked = function () { this._tone({ freq: 160, end: 120, dur: 0.12, gain: 0.13 }); };
  TokenMazeAudio.prototype.bump = function () {
    this._tone({ freq: 300, end: 150, dur: 0.28, gain: 0.2 });
    this._tone({ freq: 200, end: 110, dur: 0.22, type: "triangle", gain: 0.08, delay: 0.03 });
  };
  TokenMazeAudio.prototype.power = function () {
    var notes = [523.25, 659.25, 880, 1046.5];
    for (var i = 0; i < notes.length; i++)
      this._tone({ freq: notes[i], dur: 0.12, type: "triangle", gain: 0.13, delay: i * 0.07 });
  };
  TokenMazeAudio.prototype.fix = function () {
    this._tone({ freq: 880, dur: 0.1, gain: 0.13 });
    this._tone({ freq: 1174.66, dur: 0.16, gain: 0.11, delay: 0.09 });
  };
  TokenMazeAudio.prototype.win = function () {
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++)
      this._tone({ freq: notes[i], dur: 0.16, type: "triangle", gain: 0.13, delay: i * 0.1 });
    this._tone({ freq: 1318.5, dur: 0.5, gain: 0.09, delay: 0.42 });
  };
  TokenMazeAudio.prototype.sticker = function () {
    this._tone({ freq: 1046.5, dur: 0.4, gain: 0.12 });
    this._tone({ freq: 1568, dur: 0.5, gain: 0.06, delay: 0.05 });
  };

  root.TokenMazeAudio = TokenMazeAudio;
})(typeof self !== "undefined" ? self : this);
