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

  let ctx;
  const playingNodes = new Set();
  window.effect = (type="tick") => {
    if (!enabled || document.hidden) return;
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === "suspended") ctx.resume().catch(()=>{});
      const [from,to,duration] = ({
        tick:[630,410,.06], wood:[325,115,.105], switch:[880,180,.07],
        tea:[680,1090,.45], glug:[185,460,.14],
        water:[1100,2500,.42], cloth:[600,180,.24]
      })[type];
      const noise=type==="water" || type==="cloth";
      const source=noise ? ctx.createBufferSource() : ctx.createOscillator();
      const gain=ctx.createGain(), filter=ctx.createBiquadFilter(), t=ctx.currentTime;
      if(noise){
        source.buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);
        const samples=source.buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
        filter.type="bandpass";
      }
      const pitch=noise ? filter.frequency : source.frequency;
      pitch.setValueAtTime(from,t);
      pitch.exponentialRampToValueAtTime(to,t+duration);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(noise?.12:.045,t+duration*.2);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      playingNodes.add(source);
      source.onended=()=>playingNodes.delete(source);
      source.start(t);
      source.stop(t+duration);
    } catch { /* Sound is optional. */ }
  };

  function stop() {
    for(const source of playingNodes) source.stop();
    playingNodes.clear();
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
    if (window.KIT?.icons) button.innerHTML = KIT.icons[enabled?"speaker":"speakerOff"];
    else button.textContent = enabled ? "🔊" : "🔇";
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
