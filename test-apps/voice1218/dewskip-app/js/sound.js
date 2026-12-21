(() => {
  "use strict";

  // Original bell-and-bass loop in G pentatonic. A zero leaves a breath.
  const melody = [67, 0, 71, 74, 76, 0, 74, 71, 69, 71, 0, 67, 64, 0, 0, 0,
    67, 69, 71, 0, 74, 76, 79, 0, 76, 74, 71, 0, 69, 0, 67, 0];
  const bass = [43, 40, 45, 43, 43, 40, 45, 43];
  const candy = [659.25, 783.99, 880, 987.77, 1174.66];
  const effects = {
    press: [[430, 545, 0.044, 0.035]],
    jump: [[240, 506, 0.13, 0.14]],
    stomp: [[245, 104, 0.09, 0.18], [432, 530, 0.1, 0.06, 0.025]],
    zap: [[760, 295, 0.114, 0.095], [1120, 410, 0.085, 0.05, 0.025]],
    hurt: [[318, 157, 0.17, 0.11]],
    pit: [[418, 220, 0.21, 0.09], [660, 740, 0.19, 0.06, 0.11]],
    checkpoint: [[392, 392, 0.2, 0.10], [494, 494, 0.24, 0.08, 0.07], [587, 587, 0.34, 0.08, 0.14]],
    gate: [[392, 392, 0.28, 0.09], [587, 587, 0.28, 0.09, 0.07], [784, 784, 0.38, 0.08, 0.14]],
    blocked: [[205, 154, 0.07, 0.065]],
    target: [[610, 820, 0.14, 0.10]],
    shield: [[510, 965, 0.17, 0.11]],
    drum: [[165, 93, 0.15, 0.14]],
    beat: [[139, 89, 0.11, 0.042]],
  };

  class Sound {
    constructor() {
      this.enabled = true;
      this.musicEnabled = true;
      this.playing = false;
      this.context = null;
      this.note = 0;
      this.next = 0;
    }

    unlock() {
      if (!this.enabled || (this.context && this.context.state !== "closed")) return;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        const ctx = new AudioContext();
        this.context = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.enabled ? 0.48 : 0;
        this.master.connect(ctx.destination);
        this.music = ctx.createGain();
        this.music.gain.value = this.playing && this.musicEnabled ? 0.51 : 0;
        this.music.connect(this.master);
        const priming = ctx.createBufferSource();
        priming.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        priming.connect(this.master);
        priming.start();
        if (this.detachWake) this.detachWake();
        this.detachWake = AudioWake.attach(() => this.context, () => {
          this.next = 0;
          this.unlock();
        });
      } catch (_) {
        // The visual feedback and controls still work without an audio device.
      }
    }

    sync() {
      const ctx = this.context;
      if (!ctx || ctx.state === "closed" || !this.master || !this.music) return;
      this.master.gain.setTargetAtTime(this.enabled ? 0.48 : 0, ctx.currentTime, 0.026);
      this.music.gain.setTargetAtTime(this.playing && this.musicEnabled && !document.hidden ? 0.51 : 0,
        ctx.currentTime, 0.04);
      if (!this.enabled || !this.musicEnabled || !this.playing) this.next = 0;
    }

    tone(from, to, duration, volume, time, destination, type = "sine") {
      const ctx = this.context;
      if (!ctx || !destination || ctx.state === "closed") return;
      const osc = ctx.createOscillator();
      const envelope = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, time);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, time + duration * 0.7);
      envelope.gain.setValueAtTime(0.0001, time);
      envelope.gain.exponentialRampToValueAtTime(volume, time + 0.013);
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc.connect(envelope);
      envelope.connect(destination);
      osc.start(time);
      osc.stop(time + duration + 0.01);
    }

    play(name, count = 0) {
      if (!this.enabled || !this.context || this.context.state === "closed") return;
      const now = this.context.currentTime + 0.012;
      if (name === "sweet") {
        const pitch = candy[(count - 1 + candy.length) % candy.length];
        this.tone(pitch, pitch, 0.18, 0.13, now, this.master);
        this.tone(pitch * 2, pitch * 2, 0.095, 0.035, now, this.master);
        return;
      }
      const notes = effects[name];
      if (!notes) return;
      for (const [from, to, duration, gain, delay = 0] of notes) {
        this.tone(from, to, duration, gain, now + delay, this.master, name === "zap" ? "triangle" : "sine");
      }
    }

    tick() {
      if (!this.enabled || !this.musicEnabled || !this.playing || document.hidden
          || !this.context || this.context.state !== "running") return;
      const now = this.context.currentTime;
      if (this.next < now) this.next = now + 0.05;
      if (this.next > now + 0.11) return;
      const position = this.note % melody.length;
      const note = melody[position];
      if (note) {
        const hz = 440 * 2 ** ((note - 69) / 12);
        this.tone(hz, hz, 0.31, 0.08, this.next, this.music);
        this.tone(hz * 2, hz * 2, 0.14, 0.012, this.next, this.music);
      }
      if (position % 4 === 0) {
        const hz = 440 * 2 ** ((bass[position / 4] - 69) / 12);
        this.tone(hz, hz, 0.67, 0.075, this.next, this.music, "triangle");
      }
      this.note++;
      this.next += 0.295;
    }
  }

  Dewskip.Sound = Sound;
})();
