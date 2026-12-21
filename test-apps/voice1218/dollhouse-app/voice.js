/* Shared by both pages and the offline worker. Only visible words have clips. */
const dollVoiceFiles = {
  "Make a doll": "assets/voice/v1218/make-a-doll-949754.m4a",
  "Now it is night time": "assets/voice/v1218/now-it-is-night-time-771255.m4a",
  "Now it is day time": "assets/voice/v1218/now-it-is-day-time-f34169.m4a",
  "Tap a toy to take its battery out": "assets/voice/v1218/tap-a-toy-to-take-its-battery-out-b9fa9c.m4a",
  "Side table": "assets/voice/v1218/side-table-f0d48c.m4a",
  "Floral dress": "assets/voice/v1218/floral-dress-2d1fa4.m4a",
  "Skirt outfit": "assets/voice/v1218/skirt-outfit-f16a13.m4a",
  "Hair bow": "assets/voice/v1218/hair-bow-7e5c0f.m4a",
  "No art in the kit yet.": "assets/voice/v1218/no-art-in-the-kit-yet-850a7b.m4a",
  "Choose a design first.": "assets/voice/v1218/choose-a-design-first-d0fa74.m4a",
  "Nothing to choose from yet — this one needs new art.": "assets/voice/v1218/nothing-to-choose-from-yet-this-one-need-6c9a53.m4a",
  "Only one for now.": "assets/voice/v1218/only-one-for-now-fbc731.m4a",
  "Battery out": "assets/voice/v1218/battery-out-9ce993.m4a"
};

if (typeof document !== "undefined") {
  const button = document.getElementById("sound");
  const key = "dollhouse.sound";
  let enabled = true;
  let audio = null;

  function stop() {
    if (audio) audio.pause();
    audio = null;
  }

  window.speak = (text) => {
    stop();
    if (!enabled || document.hidden || !dollVoiceFiles[text]) return;
    try {
      audio = new Audio(dollVoiceFiles[text]);
      const playing = audio.play();
      if (playing) playing.catch(() => {});
    } catch (_) { /* Missing or blocked audio leaves the text in place. */ }
  };

  function showSound() {
    button.textContent = enabled ? "🔊" : "🔇";
    button.setAttribute("aria-pressed", String(enabled));
  }
  function readSound() {
    try { enabled = localStorage.getItem(key) !== "off"; } catch (_) {}
    if (!enabled) stop();
    showSound();
  }
  readSound();
  button.addEventListener("click", () => {
    enabled = !enabled;
    if (!enabled) stop();
    try { localStorage.setItem(key, enabled ? "on" : "off"); } catch (_) {}
    showSound();
  });
  window.addEventListener("pageshow", readSound);
  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
}
