/* Music for the video maker (owner, 2026-12-22: "add sound to the art studio…
 * record piano or guitar, put on the video", then "they already familiar with
 * toy keyboard and guitar, why not just allow them to use the record there").
 *
 * The songs come from My tunes (../my-tunes.js): a child records in Toy
 * Keyboard or Toy Guitar, taps Keep, and the song waits on this device. Here a
 * child picks one, hears it with their animation, sets how loud it is, or
 * takes it off again. Nothing is fetched and nothing leaves the device.
 *
 * Export: the chosen song plays through one AudioContext into the speakers and
 * into a MediaStreamAudioDestinationNode whose track joins the canvas track in
 * the MediaRecorder. Where a browser cannot record the two together the video
 * is still made, without music, and the result says so in words.
 */

const STORE_KEY = 'art-studio-music';
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="#6d4ee8"/></svg>';
const ICON_STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" fill="#6d4ee8"/></svg>';
const ICON_NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V6l10-2v11.5" fill="none" stroke="#2a241c" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7" cy="17.5" r="2.6" fill="#ffd23a" stroke="#2a241c" stroke-width="1.4"/><circle cx="17" cy="15.5" r="2.6" fill="#ffd23a" stroke="#2a241c" stroke-width="1.4"/></svg>';
const ICON_REMOVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" stroke="#e2384a" stroke-width="2.4" stroke-linecap="round"/></svg>';

function readPrefs() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (err) { return {}; }
}

export function createMusic(hooks) {
  const tunes = window.MyTunes || null;
  const prefs = readPrefs();
  let chosen = typeof prefs.id === 'string' ? prefs.id : null;
  let volume = Number.isFinite(prefs.volume) ? Math.max(0, Math.min(1, prefs.volume)) : 0.8;
  let shelf = [];
  let ctx = null;
  let buffer = null;      /* decoded chosen song */
  let bufferId = null;
  let preview = null;     /* { src, gain, raf } */
  let root = null;

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ id: chosen, volume })); } catch (err) { /* private mode */ }
  }

  function context() {
    if (ctx && ctx.state !== 'closed') return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (err) { ctx = null; }
    return ctx;
  }

  /* Call inside a tap: iPad Safari only lets a context start on one. */
  function prime() {
    const c = context();
    if (c && c.state !== 'running') {
      try { c.resume(); } catch (err) { /* resumes on the next tap */ }
    }
    return c;
  }

  function decode(c, data) {
    return new Promise((resolve, reject) => {
      const copy = data.slice(0);
      let settled = false;
      const ok = (b) => { if (!settled) { settled = true; resolve(b); } };
      const bad = (e) => { if (!settled) { settled = true; reject(e || new Error('decode')); } };
      try {
        const p = c.decodeAudioData(copy, ok, bad);
        if (p && p.then) p.then(ok, bad);
      } catch (err) { bad(err); }
    });
  }

  async function loadChosen() {
    if (!chosen || !tunes) return null;
    if (buffer && bufferId === chosen) return buffer;
    const c = context();
    if (!c) return null;
    const got = await tunes.get(chosen);
    if (!got) { chosen = null; save(); return null; }
    buffer = await decode(c, got.wav);
    bufferId = got.meta.id;
    return buffer;
  }

  function chosenMeta() {
    return shelf.find((t) => t.id === chosen) || null;
  }

  /* ------------------------------------------------------- preview --- */

  function stopPreview() {
    if (!preview) return;
    const p = preview;
    preview = null;
    cancelAnimationFrame(p.raf);
    try { p.src.onended = null; p.src.stop(); } catch (err) { /* already ended */ }
    try { p.src.disconnect(); p.gain.disconnect(); } catch (err) { /* gone */ }
    paint();
  }

  async function startPreview() {
    stopPreview();
    const c = prime();
    let b;
    try { b = await loadChosen(); } catch (err) { b = null; }
    if (!c || !b) { say('This song could not play here.'); return; }
    const src = c.createBufferSource();
    const gain = c.createGain();
    gain.gain.value = volume;
    src.buffer = b;
    src.connect(gain);
    gain.connect(c.destination);
    const canvas = root.querySelector('.music-stage');
    const pctx = canvas.getContext('2d');
    const started = performance.now();
    const p = { src, gain, raf: 0 };
    preview = p;
    const step = () => {
      if (preview !== p) return;
      hooks.paintPreview(pctx, (performance.now() - started) / 1000);
      p.raf = requestAnimationFrame(step);
    };
    src.onended = () => { if (preview === p) stopPreview(); };
    src.start();
    step();
    paint();
  }

  /* -------------------------------------------------------- export --- */

  /* Resolves to null with no song chosen; otherwise to the audio track for
     the recorder plus start/stop, fading out at `seconds`. */
  async function exportTrack(seconds) {
    stopPreview();
    if (!chosen) return null;
    const c = context();
    if (!c || !c.createMediaStreamDestination) return { unsupported: true };
    let b;
    try { b = await loadChosen(); } catch (err) { b = null; }
    if (!b) return { unsupported: true };
    const dest = c.createMediaStreamDestination();
    const track = dest.stream.getAudioTracks()[0];
    if (!track) return { unsupported: true };
    let src = null;
    let gain = null;
    return {
      track,
      start() {
        if (c.state !== 'running') { try { c.resume(); } catch (err) { /* best effort */ } }
        src = c.createBufferSource();
        gain = c.createGain();
        src.buffer = b;
        const t = c.currentTime;
        const end = t + Math.max(0.5, seconds);
        gain.gain.setValueAtTime(volume, t);
        if (b.duration > seconds - 0.05) {
          gain.gain.setValueAtTime(volume, Math.max(t, end - 0.5));
          gain.gain.linearRampToValueAtTime(0.0001, end);
        }
        src.connect(gain);
        gain.connect(c.destination);
        gain.connect(dest);
        src.start(t);
        src.stop(end + 0.05);
      },
      stop() {
        try { if (src) src.stop(); } catch (err) { /* ended */ }
        try { if (src) src.disconnect(); if (gain) gain.disconnect(); } catch (err) { /* gone */ }
        try { track.stop(); } catch (err) { /* gone */ }
      },
    };
  }

  /* ------------------------------------------------------------ UI --- */

  let sayTimer = 0;
  function say(text) {
    if (!root) return;
    const el = root.querySelector('.music-say');
    el.textContent = text;
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { el.textContent = ''; }, 4000);
  }

  function card(t) {
    return '<button type="button" class="music-tune" data-music="pick" data-id="' + t.id + '" aria-pressed="' + String(t.id === chosen) + '"'
      + ' aria-label="' + (t.instrument === 'guitar' ? 'Guitar' : 'Keyboard') + ' song, ' + tunes.dateLabel(t.createdAt) + ', ' + tunes.lengthLabel(t.seconds) + '">'
      + '<span class="music-pic">' + tunes.icon(t.instrument, t.look) + '</span>'
      + '<span class="music-date">' + tunes.dateLabel(t.createdAt) + '</span>'
      + '<span class="music-len">' + tunes.lengthLabel(t.seconds) + '</span></button>';
  }

  function paint() {
    if (!root) return;
    const meta = chosenMeta();
    const open = root.dataset.open === 'true';
    const chosenEl = root.querySelector('.music-chosen');
    chosenEl.innerHTML = meta
      ? '<span class="music-pic">' + tunes.icon(meta.instrument, meta.look) + '</span><span>' + tunes.dateLabel(meta.createdAt) + ' · ' + tunes.lengthLabel(meta.seconds) + '</span>'
      : '<span class="music-none">No music</span>';
    const addBtn = root.querySelector('[data-music="open"]');
    addBtn.querySelector('span').textContent = meta ? 'Change music' : 'Add music';
    addBtn.setAttribute('aria-expanded', String(open));
    addBtn.setAttribute('aria-label', meta ? 'Change music' : 'Add music');
    const list = root.querySelector('.music-shelf');
    list.hidden = !open;
    if (open) {
      list.innerHTML = shelf.length
        ? shelf.map(card).join('')
        : '<p class="music-empty"><span class="music-pic">' + tunes.icon('keyboard', '') + '</span><span class="music-pic">' + tunes.icon('guitar', '') + '</span>'
          + '<span>No songs yet. In Toy Keyboard or Toy Guitar, tap Record, play, then Keep.</span></p>';
    }
    const controls = root.querySelector('.music-controls');
    controls.hidden = !meta;
    const prev = root.querySelector('[data-music="preview"]');
    prev.innerHTML = (preview ? ICON_STOP : ICON_PLAY) + '<span>' + (preview ? 'Stop' : 'Hear it') + '</span>';
    prev.setAttribute('aria-label', preview ? 'Stop the song' : 'Hear the song with the animation');
    /* The little screen stays while a song is chosen, showing the first
       picture when nothing plays, so the buttons never jump under a finger
       when a song ends. */
    const stage = root.querySelector('.music-stage');
    stage.hidden = !meta;
    if (meta && !preview) hooks.paintPreview(stage.getContext('2d'), 0);
    root.querySelector('.music-volume input').value = String(Math.round(volume * 100));
  }

  async function refresh() {
    if (!tunes) return;
    try { shelf = await tunes.list(); } catch (err) { shelf = []; }
    if (chosen && !shelf.some((t) => t.id === chosen)) {
      chosen = null;
      buffer = null;
      bufferId = null;
      save();
    }
    paint();
  }

  function mount(host) {
    root = document.createElement('fieldset');
    root.className = 'video-music';
    root.dataset.open = 'false';
    root.innerHTML = '<legend>Music</legend>'
      + '<div class="music-row"><div class="music-chosen"></div>'
      + '<button type="button" data-music="open" aria-label="Add music" title="Add music" aria-expanded="false">' + ICON_NOTE + '<span>Add music</span></button></div>'
      + '<div class="music-shelf" hidden></div>'
      + '<div class="music-controls" hidden>'
      + '<button type="button" data-music="preview" aria-label="Hear the song with the animation" title="Hear it"></button>'
      + '<label class="music-volume">Loud<input type="range" min="0" max="100" step="5" aria-label="Music volume"></label>'
      + '<button type="button" data-music="remove" aria-label="Remove music" title="Remove music">' + ICON_REMOVE + '<span>Remove</span></button>'
      + '</div>'
      + '<canvas class="music-stage" width="' + hooks.width + '" height="' + hooks.height + '" hidden aria-hidden="true"></canvas>'
      + '<p class="music-say" role="status"></p>';
    host.insertBefore(root, host.firstChild);
    if (!tunes || !tunes.supported()) {
      root.querySelector('.music-row').innerHTML = '<span class="music-none">This browser can\'t keep songs, so videos are made without music.</span>';
      return;
    }
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-music]');
      if (!btn) return;
      const what = btn.dataset.music;
      if (what === 'open') {
        prime();
        root.dataset.open = root.dataset.open === 'true' ? 'false' : 'true';
        refresh();
      } else if (what === 'pick') {
        chosen = btn.dataset.id;
        buffer = null;
        bufferId = null;
        root.dataset.open = 'false';
        save();
        paint();
        startPreview();
      } else if (what === 'preview') {
        if (preview) stopPreview();
        else startPreview();
      } else if (what === 'remove') {
        stopPreview();
        chosen = null;
        buffer = null;
        bufferId = null;
        save();
        paint();
        say('Music removed. The video will be quiet.');
      }
    });
    const range = root.querySelector('.music-volume input');
    range.addEventListener('input', () => {
      volume = Math.max(0, Math.min(1, Number(range.value) / 100));
      if (preview) preview.gain.gain.value = volume;
      save();
    });
    refresh();
  }

  return {
    mount,
    refresh,
    prime,
    stopPreview,
    exportTrack,
    hasChoice: () => Boolean(chosen),
    chosenId: () => chosen,
  };
}
