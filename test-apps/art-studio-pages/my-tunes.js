/* My tunes — one shared shelf of a child's own songs, kept on this device.
 *
 * BYTE-IDENTICAL in toy-keyboard-app/, toy-guitar-app/ and art-studio-app/
 * (art-studio-app/tools/check-art-studio.mjs compares the three). Change all
 * three or none.
 *
 * Owner, 2026-12-22: "add sound to the art studio… record piano or guitar,
 * put on the video", then "they already familiar with toy keyboard and
 * guitar, why not just allow them to use the record there in art studio."
 *
 * WHAT IS KEPT. Not the note list the instruments already record, but the
 * sound itself: while Record is on, a tap on the instrument's one output node
 * copies what the speakers get. Why not re-render the notes later: the guitar
 * plays through an AudioWorklet string model and a rig that swaps itself when
 * idle, so a faithful re-render would need a second copy of each instrument
 * running in Art Studio (and AudioWorklet inside an OfflineAudioContext is not
 * something to bet on in older iPad Safari). The tap is the same few lines for
 * both instruments, works in every Safari that has Web Audio, and keeps
 * exactly what the child heard. It uses ScriptProcessorNode on purpose: it is
 * deprecated but runs everywhere, where an AudioWorklet tap needs a module
 * load that older iPad Safari is the least reliable at.
 *
 * WHERE. IndexedDB on the shared origin (veeranuchlee.github.io), so every app
 * there sees the same shelf. Nothing leaves the device, there is no account,
 * no network, no microphone. The sound is stored as a small mono 16-bit WAV
 * (about 2.6 MB for a full two minutes), which every browser here decodes.
 *
 * HOW MANY. Six. A seventh pushes the oldest out, and the Keep button warns
 * first, showing the tune that would go.
 *
 * A child's own take stored in their browser is not a shipped audio file, so
 * AUDIO-DIRECTION's AI-generated / provenance rules do not apply to it; the
 * instruments themselves stay WebAudio-synthesised (decision 6).
 */
(function () {
  "use strict";
  if (window.MyTunes) return;

  /* A Test Hub copy (/test-apps/<slot>/…) gets its own shelf, shared by the
     apps staged in that slot, so staging never touches a child's real songs. */
  const DB_NAME = (function () {
    const path = String((window.location && window.location.pathname) || "");
    const at = path.indexOf("/test-apps/");
    if (at === -1) return "cg-my-tunes";
    const slot = path.slice(at + 11).split("/")[0];
    return slot ? "cg-my-tunes@" + slot : "cg-my-tunes";
  })();
  const META = "tunes";
  const AUDIO = "audio";
  const CAP = 6;
  const MAX_SECONDS = 125;
  const SILENT = 0.004; /* below this a sample counts as silence when trimming */

  let dbPromise = null;

  function supported() {
    return typeof indexedDB !== "undefined" && indexedDB !== null;
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!supported()) { reject(new Error("no-storage")); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
        if (!db.objectStoreNames.contains(AUDIO)) db.createObjectStore(AUDIO, { keyPath: "id" });
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => reject(req.error || new Error("open"));
      req.onblocked = () => reject(new Error("blocked"));
    });
    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }

  function done(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("tx"));
      tx.onabort = () => reject(tx.error || new Error("abort"));
    });
  }

  function request(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  /* Newest first. Metadata only, so a list never loads six songs of sound. */
  async function list() {
    const db = await openDb();
    const tx = db.transaction(META, "readonly");
    const store = tx.objectStore(META);
    const all = await new Promise((resolve, reject) => {
      const out = [];
      const cur = store.openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) { resolve(out); return; }
        out.push(c.value);
        c.continue();
      };
      cur.onerror = () => reject(cur.error);
    });
    return all.sort((a, b) => b.createdAt - a.createdAt);
  }

  async function get(id) {
    const db = await openDb();
    const tx = db.transaction([META, AUDIO], "readonly");
    const meta = await request(tx.objectStore(META).get(id));
    const audio = await request(tx.objectStore(AUDIO).get(id));
    if (!meta || !audio) return null;
    return { meta: meta, wav: audio.wav };
  }

  /* The tune that would be pushed out if one more were kept, or null. */
  async function wouldReplace() {
    const all = await list();
    return all.length >= CAP ? all[all.length - 1] : null;
  }

  async function add(tune) {
    const all = await list();
    const removed = all.slice(CAP - 1);
    const id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const meta = {
      id: id,
      instrument: tune.instrument === "guitar" ? "guitar" : "keyboard",
      look: String(tune.look || ""),
      seconds: Math.round((Number(tune.seconds) || 0) * 10) / 10,
      createdAt: Date.now(),
    };
    const db = await openDb();
    const tx = db.transaction([META, AUDIO], "readwrite");
    removed.forEach((old) => {
      tx.objectStore(META).delete(old.id);
      tx.objectStore(AUDIO).delete(old.id);
    });
    tx.objectStore(META).put(meta);
    tx.objectStore(AUDIO).put({ id: id, wav: tune.wav });
    await done(tx);
    return { meta: meta, removed: removed };
  }

  async function remove(id) {
    const db = await openDb();
    const tx = db.transaction([META, AUDIO], "readwrite");
    tx.objectStore(META).delete(id);
    tx.objectStore(AUDIO).delete(id);
    await done(tx);
  }

  /* ---------------------------------------------------------- the tap --- */

  function encodeWav(samples, rate) {
    const buf = new ArrayBuffer(44 + samples.length * 2);
    const v = new DataView(buf);
    const text = (o, s) => { for (let i = 0; i < s.length; i += 1) v.setUint8(o + i, s.charCodeAt(i)); };
    text(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
    text(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    text(36, "data"); v.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i += 1) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buf;
  }

  /* Starts copying `node`'s output at once. stop() gives { wav, seconds },
     trimmed of the silence before the first sound and after the last, or
     null when nothing was heard. Mono; 44.1/48 kHz halves to 22.05/24 kHz. */
  function tap(ctx, node) {
    if (!ctx || !node || !ctx.createScriptProcessor) return null;
    const step = ctx.sampleRate >= 44100 ? 2 : 1;
    const rate = Math.round(ctx.sampleRate / step);
    const limit = MAX_SECONDS * rate;
    const chunks = [];
    let count = 0;
    let proc = null;
    let sink = null;
    try {
      proc = ctx.createScriptProcessor(4096, 2, 1);
      sink = ctx.createGain();
      sink.gain.value = 0;
      node.connect(proc);
      proc.connect(sink);
      sink.connect(ctx.destination);
    } catch (e) {
      return null;
    }
    proc.onaudioprocess = (ev) => {
      if (count >= limit) return;
      const inp = ev.inputBuffer;
      const a = inp.getChannelData(0);
      const b = inp.numberOfChannels > 1 ? inp.getChannelData(1) : a;
      const n = Math.floor(a.length / step);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        let s = 0;
        for (let k = 0; k < step; k += 1) s += a[i * step + k] + b[i * step + k];
        out[i] = s / (2 * step);
      }
      chunks.push(out);
      count += n;
    };
    let stopped = false;
    function detach() {
      if (stopped) return;
      stopped = true;
      proc.onaudioprocess = null;
      try { node.disconnect(proc); } catch (e) { /* gone with a rebuilt context */ }
      try { proc.disconnect(); sink.disconnect(); } catch (e) { /* gone */ }
    }
    return {
      cancel: detach,
      stop() {
        detach();
        const all = new Float32Array(Math.min(count, limit));
        let o = 0;
        for (let i = 0; i < chunks.length && o < all.length; i += 1) {
          const c = chunks[i].subarray(0, all.length - o);
          all.set(c, o);
          o += c.length;
        }
        let first = -1;
        let last = -1;
        for (let i = 0; i < all.length; i += 1) if (Math.abs(all[i]) > SILENT) { first = i; break; }
        if (first < 0) return null;
        for (let i = all.length - 1; i >= 0; i -= 1) if (Math.abs(all[i]) > SILENT) { last = i; break; }
        const from = Math.max(0, first - Math.round(0.08 * rate));
        const to = Math.min(all.length, last + Math.round(0.6 * rate));
        const clip = all.subarray(from, to);
        return { wav: encodeWav(clip, rate), seconds: clip.length / rate };
      },
    };
  }

  /* ------------------------------------------------------ the pictures --- */

  const LOOK_COLOURS = {
    keyboard: { baby: "#ff8a3d", preschool: "#ffc21a", princess: "#ff6fb5", "big-kid": "#3d7bff", advanced: "#2fbf8f", default: "#6d4ee8" },
    guitar: { first: "#ffb020", classical: "#c27a3a", acoustic: "#e0a050", electric: "#e2384a", rock: "#7a3cff", default: "#e2384a" },
  };

  function colourFor(instrument, look) {
    const set = LOOK_COLOURS[instrument === "guitar" ? "guitar" : "keyboard"];
    return set[look] || set.default;
  }

  /* A drawing a child can read without words: a keyboard or a guitar, in the
     colour of the toy it was played on. */
  function icon(instrument, look) {
    const c = colourFor(instrument, look);
    if (instrument === "guitar") {
      return '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
        '<path d="M30 6l6 6-11 11" fill="none" stroke="#2a241c" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M33 4l7 7" stroke="#2a241c" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M22 21c-4-3-11-2-13 3-1 3 1 5 0 8-2 4 1 10 7 11 5 1 8-2 9-5 1-3 4-3 6-6 3-4 0-10-4-10-3 0-3-1-5-1z" fill="' + c + '" stroke="#2a241c" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="20" cy="30" r="3.4" fill="#2a241c"/>' +
        '<path d="M14 37l5-5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';
    }
    return '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
      '<rect x="4" y="12" width="40" height="26" rx="4" fill="' + c + '" stroke="#2a241c" stroke-width="2"/>' +
      '<rect x="8" y="20" width="32" height="14" rx="1.5" fill="#fff" stroke="#2a241c" stroke-width="1.5"/>' +
      '<path d="M16 20v14M24 20v14M32 20v14" stroke="#2a241c" stroke-width="1.3"/>' +
      '<path d="M13 20v8M19.5 20v8M28.5 20v8M35 20v8" stroke="#2a241c" stroke-width="3.2"/>' +
      '<circle cx="11" cy="16" r="1.6" fill="#fff"/><circle cx="16" cy="16" r="1.6" fill="#fff"/></svg>';
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dateLabel(ms) {
    const d = new Date(ms);
    return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function lengthLabel(seconds) {
    const s = Math.max(1, Math.round(seconds || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  /* --------------------------------------- Keep, for the instruments --- */

  const KEEP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path d="M4 9h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="currentColor" opacity=".25"/>' +
    '<path d="M4 9h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM3 5h18v4H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M13 11.5v5.2a1.8 1.8 0 1 1-1.4-1.75V11.5z" fill="currentColor"/></svg>';
  const TICK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  let styled = false;
  function addStyle() {
    if (styled) return;
    styled = true;
    const s = document.createElement("style");
    s.textContent =
      ".mt-keep{position:relative}" +
      ".mt-keep[hidden]{display:none!important}" +
      ".mt-keep.kept{opacity:.75}" +
      ".mt-keep .mt-icon{display:inline-flex;flex:none}" +
      ".mt-keep .mt-icon svg{width:1.25em;height:1.25em;display:block}" +
      ".mt-keep.warn{box-shadow:0 0 0 3px #ffd23a}" +
      ".mt-bubble{position:fixed;z-index:60;max-width:min(320px,86vw);display:flex;gap:10px;align-items:center;" +
      "padding:10px 14px;border-radius:16px;background:#fffdf6;color:#2a241c;border:2px solid #2a241c;" +
      "font:600 15px/1.25 Nunito,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none;" +
      "animation:mt-pop .22s ease-out}" +
      ".mt-bubble[hidden]{display:none}" +
      ".mt-bubble .mt-pic{flex:none;width:44px;height:44px;position:relative}" +
      ".mt-bubble .mt-pic svg{width:44px;height:44px;display:block}" +
      ".mt-bubble .mt-pic.going::after{content:'';position:absolute;inset:4px;border-radius:50%;" +
      "background:linear-gradient(135deg,transparent 45%,#e2384a 45%,#e2384a 55%,transparent 55%);border:3px solid #e2384a}" +
      ".mt-bubble small{display:block;font-weight:400;opacity:.75}" +
      "@keyframes mt-pop{from{transform:scale(.85);opacity:0}to{transform:none;opacity:1}}" +
      "@media (prefers-reduced-motion: reduce){.mt-bubble{animation:none}}";
    document.head.appendChild(s);
  }

  /* One per app. The app tells it when Record starts and stops (recStart /
     recStop) and when the take is gone (discard); mount(transportEl) puts a
     Keep button into a transport row and returns its unmount. */
  function keeper(opts) {
    let live = null;     /* the tap running now */
    let pending = null;  /* { wav, seconds, look } waiting for Keep */
    let kept = false;
    let armedFull = 0;   /* time the "full" warning was shown, for the second tap */
    let busy = false;
    const buttons = new Map(); /* button -> its transport row */
    let bubble = null;
    let bubbleTimer = 0;

    function paint() {
      buttons.forEach((row, b) => {
        const show = Boolean(pending) || kept;
        b.hidden = !show;
        /* An app whose row is tight can make room only while Keep shows. */
        row.classList.toggle("mt-has-keep", show);
        b.classList.toggle("kept", kept);
        b.classList.toggle("warn", Boolean(armedFull));
        b.setAttribute("aria-label", kept ? "Kept in My tunes" : "Keep this song in My tunes");
        b.querySelector(".mt-icon").innerHTML = kept ? TICK_SVG : KEEP_SVG;
        b.querySelector(".mt-word").textContent = kept ? "Kept!" : "Keep";
      });
    }

    function say(anchor, html, ms) {
      addStyle();
      if (!bubble) {
        bubble = document.createElement("div");
        bubble.className = "mt-bubble";
        bubble.setAttribute("role", "status");
        bubble.hidden = true;
        document.body.appendChild(bubble);
      }
      bubble.innerHTML = html;
      bubble.hidden = false;
      const r = anchor.getBoundingClientRect();
      const bw = Math.min(320, window.innerWidth * 0.86);
      const left = Math.max(8, Math.min(window.innerWidth - bw - 8, r.left + r.width / 2 - bw / 2));
      bubble.style.left = left + "px";
      bubble.style.width = "auto";
      const below = r.bottom + 10;
      bubble.style.top = (below + 80 < window.innerHeight ? below : Math.max(8, r.top - 90)) + "px";
      window.clearTimeout(bubbleTimer);
      bubbleTimer = window.setTimeout(() => { bubble.hidden = true; }, ms || 3200);
    }

    function pic(instrument, look, going) {
      return '<span class="mt-pic' + (going ? " going" : "") + '">' + icon(instrument, look) + "</span>";
    }

    async function onKeep(btn) {
      if (busy) return;
      if (kept) {
        say(btn, pic(opts.instrument, pending ? pending.look : "") + "<span>It's in My tunes.<small>Use it in Art Studio.</small></span>", 2600);
        return;
      }
      if (!pending) return;
      if (!supported()) { say(btn, "<span>This browser can't keep songs.</span>", 3000); return; }
      busy = true;
      try {
        const oldest = await wouldReplace();
        if (oldest && (!armedFull || Date.now() - armedFull > 8000)) {
          armedFull = Date.now();
          paint();
          say(btn, pic(oldest.instrument, oldest.look, true) +
            "<span>My tunes is full!<small>Tap Keep again and the oldest song (" + dateLabel(oldest.createdAt) + ") goes.</small></span>", 6000);
          window.setTimeout(() => { if (armedFull && Date.now() - armedFull >= 7900) { armedFull = 0; paint(); } }, 8000);
          return;
        }
        await add({ instrument: opts.instrument, look: pending.look, seconds: pending.seconds, wav: pending.wav });
        armedFull = 0;
        kept = true;
        paint();
        say(btn, pic(opts.instrument, pending.look) + "<span>Kept in My tunes!<small>Use it in Art Studio.</small></span>", 3200);
      } catch (e) {
        say(btn, "<span>Could not keep it this time.</span>", 3000);
      } finally {
        busy = false;
      }
    }

    return {
      recStart() {
        if (live) live.cancel();
        pending = null; kept = false; armedFull = 0;
        const ctx = opts.context();
        const out = ctx && opts.output();
        live = out ? tap(ctx, out) : null;
        paint();
      },
      recStop() {
        if (!live) return;
        const got = live.stop();
        live = null;
        pending = got ? { wav: got.wav, seconds: got.seconds, look: opts.look ? opts.look() : "" } : null;
        kept = false; armedFull = 0;
        paint();
      },
      discard() {
        if (live) { live.cancel(); live = null; }
        pending = null; kept = false; armedFull = 0;
        paint();
      },
      hasPending: () => Boolean(pending),
      mount(row, before) {
        addStyle();
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tbtn mt-keep";
        b.innerHTML = '<span class="mt-icon"></span> <span class="mt-word">Keep</span>';
        b.addEventListener("click", () => onKeep(b));
        row.insertBefore(b, before || row.querySelector(".record-status") || null);
        buttons.set(b, row);
        paint();
        return () => { buttons.delete(b); row.classList.remove("mt-has-keep"); b.remove(); };
      },
    };
  }

  window.MyTunes = {
    CAP: CAP,
    supported: supported,
    list: list,
    get: get,
    add: add,
    remove: remove,
    wouldReplace: wouldReplace,
    tap: tap,
    icon: icon,
    dateLabel: dateLabel,
    lengthLabel: lengthLabel,
    keeper: keeper,
  };
})();
