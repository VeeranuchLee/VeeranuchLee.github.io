(function (root) {
  "use strict";
  var context = null;
  var chimeGain = null;
  var speechSources = [];
  var sequence = 0;
  var sound = document.getElementById("sound");
  var soundKey = "living-things-lab-sound";
  var enabled;

  function syncSound() {
    enabled = root.SafeStorage.local.getItem(soundKey) !== "off";
    sound.setAttribute("aria-pressed", String(enabled));
    sound.textContent = enabled ? "🔊" : "🔇";
    if (!enabled) stopAll();
  }
  syncSound();
  sound.addEventListener("click", function () {
    root.SafeStorage.local.setItem(soundKey, enabled ? "off" : "on");
    syncSound();
  });
  root.addEventListener("pageshow", syncSound);
  root.addEventListener("pagehide", stopAll);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stopAll();
  });

  function getContext() {
    if (!enabled || document.hidden) return null;
    if (!context) {
      var AudioContext = root.AudioContext || root.webkitAudioContext;
      if (!AudioContext) return null;
      try { context = new AudioContext(); } catch (error) { return null; }
    }
    if (context.state === "suspended") context.resume().catch(function () {});
    return context;
  }

  function chime() {
    var ctx = getContext();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (chimeGain) chimeGain.disconnect();
    var gain = chimeGain = ctx.createGain();
    var first = ctx.createOscillator();
    var second = ctx.createOscillator();
    first.type = "sine";
    second.type = "sine";
    first.frequency.setValueAtTime(620, now);
    second.frequency.setValueAtTime(880, now + .055);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.055, now + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .2);
    first.connect(gain); second.connect(gain); gain.connect(ctx.destination);
    first.start(now); second.start(now + .055); first.stop(now + .16); second.stop(now + .2);
  }

  function stopAll() {
    if (chimeGain) chimeGain.disconnect();
    chimeGain = null;
    stopSpeech();
  }

  function stopSpeech() {
    sequence++;
    speechSources.forEach(function (source) { try { source.stop(); } catch (error) {} });
    speechSources = [];
  }

  async function decode(url, ctx) {
    try {
      var response = await fetch(url);
      if (!response.ok) return null;
      return await ctx.decodeAudioData(await response.arrayBuffer());
    } catch (error) { return null; }
  }

  async function narrate(files) {
    var ctx = getContext();
    if (!ctx) return;
    stopSpeech();
    var mine = sequence;
    var buffers = await Promise.all(files.map(function (file) { return decode(file, ctx); }));
    /* A cold page creates and resumes the context inside the first tap; a decode can finish first. */
    if (ctx.state === "suspended") { try { await ctx.resume(); } catch (e) { /* stays silent */ } }
    if (mine !== sequence || ctx.state !== "running") return;
    var when = ctx.currentTime + .035;
    buffers.forEach(function (buffer) {
      if (!buffer) return;
      var source = ctx.createBufferSource();
      var gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = .92;
      source.connect(gain); gain.connect(ctx.destination);
      source.start(when);
      speechSources.push(source);
      when += buffer.duration + .09;
    });
  }

  function voice(id) {
    narrate(["./assets/voice/v1218/" + id + ".m4a"]).catch(function () {});
  }

  root.LabAudio = { voice: voice, chime: chime, narrate: narrate, stop: stopSpeech };
})(window);
