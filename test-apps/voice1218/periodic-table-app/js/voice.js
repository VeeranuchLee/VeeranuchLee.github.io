/*
 * Periodic Table voice boundary.
 *
 * Every Explore, scene and Place It call goes through this one player. A rendered AAC
 * clip wins when data/clips.json says audioReady is true; browser speech is the owner's
 * temporary fallback for those mapped lines only. The short Place It lines in
 * assets/voice/v1218/ (speakClip) never fall back to speechSynthesis, and a missing
 * file is silence. No cloud call and no API key ever live in this app.
 *
 * One element, blessed on the first tap: iPadOS Safari will not play a freshly created
 * Audio after a timer, so every line reuses this element. A new line stops the one
 * before it. Hiding the page stops it. A blocked play() is silence for an unmapped
 * clip, and the mapped fallback only when that clip itself cannot play.
 */
(function () {
  "use strict";

  const clips = Object.create(null);
  let ready = false;
  let generation = 0;
  let blessed = false;
  let settle = null;
  const scriptBase = document.currentScript && document.currentScript.src;
  /* A tiny silent wav so the first tap can unlock this element before any real line. */
  const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
  const audio = new Audio();
  audio.preload = "auto";
  audio.playsInline = true;

  function playBrowserVoice(text) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      return Promise.resolve(false);
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const british = voices.find((voice) => /^en-GB$/i.test(voice.lang));
    if (british) utterance.voice = british;
    utterance.lang = "en-GB";
    utterance.rate = 0.92;
    utterance.pitch = 1.03;
    utterance.volume = 1;
    return new Promise((resolve) => {
      utterance.onend = () => resolve(true);
      utterance.onerror = () => resolve(false);
      window.speechSynthesis.speak(utterance);
    });
  }

  function stop(why) {
    generation += 1;
    const finish = settle;
    settle = null;
    audio.onended = null;
    audio.onerror = null;
    try { audio.pause(); } catch (_error) { /* already stopped */ }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_error) { /* no utterance */ }
    }
    if (finish) finish(why || "stopped");
  }

  /* fallbackText is the mapped-line fallback. Null means a missing clip stays silent. */
  function playUrl(url, fallbackText) {
    stop("stopped");
    if (document.hidden) return Promise.resolve("silent");
    const gen = generation;
    audio.muted = false;
    return new Promise((resolve) => {
      let settled = false;
      let failing = false;
      const finish = (why) => {
        if (settled) return;
        settled = true;
        if (settle === finish) settle = null;
        audio.onended = null;
        audio.onerror = null;
        resolve(why);
      };
      const fail = () => {
        if (gen !== generation || settled || failing) return;
        failing = true;
        try { audio.pause(); } catch (_error) { /* already stopped */ }
        if (!fallbackText) {
          finish("silent");
          return;
        }
        playBrowserVoice(fallbackText).then(() => finish("fallback"), () => finish("silent"));
      };
      settle = finish;
      audio.onended = () => {
        if (gen === generation) finish("ended");
      };
      audio.onerror = () => {
        if (gen !== generation) return;
        /* Replacing src aborts the previous load. That is not a missing file. */
        if (audio.error && audio.error.code === 1) return;
        fail();
      };
      try {
        audio.src = url;
        const played = audio.play();
        if (played && typeof played.catch === "function") played.catch(() => fail());
      } catch (_error) {
        fail();
      }
    });
  }

  function clipUrl(audioId) {
    const base = new URL("../audio/", scriptBase || document.baseURI);
    return new URL(`${encodeURIComponent(audioId)}.m4a`, base).href;
  }

  function uiClipUrl(id) {
    const base = new URL("../assets/voice/v1218/", scriptBase || document.baseURI);
    return new URL(`${encodeURIComponent(id)}.m4a`, base).href;
  }

  function bless() {
    if (blessed) return;
    blessed = true;
    const gen = generation;
    audio.muted = true;
    if (!audio.getAttribute("src")) audio.src = SILENT;
    let played = null;
    try { played = audio.play(); } catch (_error) { played = null; }
    const finish = () => {
      if (gen !== generation) return;
      try { audio.pause(); } catch (_error) { /* a real line took the element */ }
      audio.muted = false;
    };
    if (played && typeof played.then === "function") played.then(finish, finish);
    else finish();
  }

  document.addEventListener("pointerdown", bless, { capture: true, passive: true });
  document.addEventListener("touchend", bless, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop("stopped");
  });

  function speak(audioId, text) {
    const entry = clips[audioId];
    if (ready && entry && entry.audioReady === true) {
      return playUrl(clipUrl(audioId), text).then((why) => why === "ended" || why === "fallback");
    }
    stop("stopped");
    if (document.hidden) return Promise.resolve(false);
    return playBrowserVoice(text);
  }

  /* A fixed v1218 line. Resolves "ended", "stopped" or "silent". Never speechSynthesis. */
  function speakClip(id) {
    if (!id) return Promise.resolve("silent");
    return playUrl(uiClipUrl(id), null);
  }

  async function load() {
    try {
      const response = await fetch("./data/clips.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`clip map HTTP ${response.status}`);
      const data = await response.json();
      Object.assign(clips, data.clips || {});
      ready = true;
    } catch (_error) {
      // A missing map must not stop the child-facing temporary voice.
      ready = true;
    }
    return ready;
  }

  window.PeriodicVoice = Object.freeze({
    speak,
    speakClip,
    stop,
    load,
    isClipReady(audioId) {
      return Boolean(clips[audioId] && clips[audioId].audioReady === true);
    }
  });
})();
