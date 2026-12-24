/* cg-air.js -- living air for three home screens (trial, 2026-12-24). Owner: every
   environment should feel alive (moving air, light, dust) but must stay calm and
   never get in the way. Modelled on christmas-game/js/ambient.js.
   One canvas, aria-hidden, pointer-events:none, position:fixed, z-index 0, first
   child of `host` (default document.body), so content always paints above it: never
   a tap, never over a button, card or word. A page whose background art is its own
   layer (word-book .backdrop, reading-app .wall) passes that layer as host, so the
   air lies over the art and under the content. Reduced motion draws nothing (and
   the file reacts if it changes); the loop halts while the page is hidden; about 30
   frames a second; devicePixelRatio capped at 2; safe resize; no sound, network,
   storage or flashes. start({ kind, host, after, density }) / stop();
   `after` places the canvas right after that child of host instead of first. */
(function () {
  "use strict";
  var COUNTS = { stars: 24, sun: 16, lamp: 18 }, TAU = Math.PI * 2;
  var canvas = null, ctx = null, box = null, kind = "stars", density = 1;
  var bits = [], rays = [], raf = 0, last = 0, w = 0, h = 0, wired = false, rm = null, sprites = {};

  function rand(a, b) { return a + Math.random() * (b - a); }

  function reduced() {
    if (!rm && window.matchMedia) rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    return !!(rm && rm.matches);
  }

  /* One mote: rising pollen, or dust that wanders. */
  function makeBit(rising) {
    var b = { x: rand(0, w), y: rand(0, h), ph: rand(0, TAU), r: 1, rate: 1, a: 0.3 };
    if (rising) { b.r = rand(1.6, 3.4); b.rise = rand(3.5, 9); b.drift = rand(-5, 5); b.rate = rand(0.5, 1.1); b.a = rand(0.55, 0.95); }
    else { b.r = rand(1.2, 2.6); b.vx = rand(-3, 3); b.vy = rand(-1.5, 1.5); b.rate = rand(0.3, 0.8); b.a = rand(0.4, 0.75); }
    return b;
  }

  function fill() {
    bits = []; rays = [];
    var n = Math.round((COUNTS[kind] || 24) * density), i;
    if (kind === "stars") {
      for (i = 0; i < n; i++) bits.push({
        x: rand(0, w), y: rand(0, h), r: rand(1.2, 2.8), vx: rand(-6, 6), vy: rand(-4, 4),
        ph: rand(0, TAU), rate: rand(0.35, 0.8), a: rand(0.6, 1)
      });
      return;
    }
    if (kind === "sun") for (i = 0; i < Math.max(2, Math.round(3 * density)); i++) rays.push({
      x: w * (0.18 + 0.32 * i) + rand(-w * 0.04, w * 0.04),
      tilt: rand(-0.16, 0.16), ph: rand(0, TAU), wide: rand(0.16, 0.26)
    });
    for (i = 0; i < n; i++) bits.push(makeBit(kind === "sun"));
  }

  function wrap(b, m) {
    if (b.x < -m) b.x += w + 2 * m; else if (b.x > w + m) b.x -= w + 2 * m;
    if (b.y < -m) b.y += h + 2 * m; else if (b.y > h + m) b.y -= h + 2 * m;
  }

  /* A soft glow, painted once per colour and then stamped: bright core, no hard edge. */
  function sprite(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    var s = document.createElement("canvas"), c = s.getContext("2d"), g;
    s.width = s.height = 64;
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,250,232,1)"); g.addColorStop(0.16, "rgba(" + rgb + ",0.9)");
    g.addColorStop(0.45, "rgba(" + rgb + ",0.22)"); g.addColorStop(1, "rgba(" + rgb + ",0)");
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    return (sprites[rgb] = s);
  }
  function dot(x, y, r, a, rgb) {
    var d = r * 14;
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.drawImage(sprite(rgb), x - d / 2, y - d / 2, d, d);
  }

  function resize() {
    if (!canvas) return;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    w = (box && box.clientWidth) || window.innerWidth || 0;
    h = (box && box.clientHeight) || window.innerHeight || 0;
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    canvas.style.width = w + "px"; canvas.style.height = h + "px";
    if (ctx) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    fill();
  }

  function drawRay(r, dt) {
    r.ph += dt * 0.12;                          /* one very slow sway and breath */
    var ang = r.tilt + Math.sin(r.ph) * 0.05;   /* about 3 degrees either side */
    var a = 0.24 + 0.16 * (0.5 + 0.5 * Math.sin(r.ph * 0.9));
    var len = h * 1.25, wide = w * r.wide;
    ctx.save(); ctx.translate(r.x, -h * 0.06); ctx.rotate(ang);
    var g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, "rgba(255,238,190," + a.toFixed(3) + ")");
    g.addColorStop(1, "rgba(255,238,190,0)");
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.17;                     /* six nested wedges: no hard edge */
    for (var k = 1; k <= 6; k++) {
      var s = wide * k / 6;
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, 0); ctx.lineTo(s * 0.12, 0); ctx.lineTo(s, len);
      ctx.lineTo(-s, len); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function draw(now, dt) {
    var i, b;
    ctx.clearRect(0, 0, w, h);
    if (kind === "stars") {
      for (i = 0; i < bits.length; i++) {
        b = bits[i];
        b.ph += dt * b.rate; b.x += b.vx * dt; b.y += b.vy * dt; wrap(b, 8);
        dot(b.x, b.y, b.r, b.a * (0.6 + 0.4 * Math.sin(b.ph)), "255,206,110");
      }
    } else if (kind === "sun") {
      for (i = 0; i < rays.length; i++) drawRay(rays[i], dt);
      for (i = 0; i < bits.length; i++) {
        b = bits[i];
        b.ph += dt * b.rate; b.y -= b.rise * dt; b.x += (b.drift + Math.sin(b.ph) * 3) * dt; wrap(b, 8);
        dot(b.x, b.y, b.r, b.a * (0.65 + 0.35 * Math.sin(b.ph * 0.8)), "255,222,110");
      }
    } else {
      /* The lamp: one warm glow at the painted lamp on the right, breathing over about 9 seconds. */
      var cx = w * 0.96, cy = h * 0.16, rad = Math.max(w, h) * 0.6;
      var ga = 0.34 + 0.12 * Math.sin((now / 1000) * 0.7);
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, "rgba(255,196,98," + ga.toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,196,98,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (i = 0; i < bits.length; i++) {
        b = bits[i];
        b.ph += dt * b.rate;
        b.x += (b.vx + Math.sin(b.ph) * 2) * dt; b.y += (b.vy + Math.cos(b.ph * 0.8) * 1.5) * dt; wrap(b, 6);
        dot(b.x, b.y, b.r, b.a * (0.6 + 0.4 * Math.sin(b.ph * 0.9)), "232,160,48");
      }
    }
    ctx.globalAlpha = 1;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 31) return;                /* about 30 frames a second, no more */
    draw(now, Math.min(0.05, (now - last) / 1000 || 0.016));
    last = now;
  }

  function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function run() {
    halt();
    if (!canvas || !ctx || document.hidden || reduced()) return;
    last = 0; raf = requestAnimationFrame(frame);
  }

  function wire() {
    if (wired) return;
    wired = true; reduced();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", run);
    window.addEventListener("pageshow", run);  /* a bfcache restore restarts the loop */
    if (rm && rm.addEventListener) rm.addEventListener("change", function (e) {
      if (e.matches && ctx) { halt(); ctx.clearRect(0, 0, w, h); }
      run();
    });
  }

  function stop() {
    halt();
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = null; ctx = null; bits = []; rays = [];
  }

  function start(opts) {
    try {
      opts = opts || {}; kind = COUNTS[opts.kind] ? opts.kind : "stars";
      density = isFinite(opts.density) ? Math.min(2, Math.max(0, opts.density)) : 1;
      var next = opts.host || document.body;
      if (!next || !next.insertBefore) return;
      stop();
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.cssText = "position:fixed;inset:0;z-index:0;pointer-events:none";
      box = next === document.body ? null : next;
      if (box) canvas.style.position = "absolute";
      next.insertBefore(canvas, opts.after ? opts.after.nextSibling : next.firstChild);
      ctx = canvas.getContext("2d");
      if (!ctx) return stop();
      wire(); resize(); run();
    } catch (e) { try { stop(); } catch (e2) {} }
  }
  window.cgAir = { start: start, stop: stop };
})();
