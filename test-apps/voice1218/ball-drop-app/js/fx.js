/*
 * Bounce & Count — celebrations (round 3, 2026-12-06).
 *
 * Owner, 2026-12-06: "there should be few cerebration if got the answer right (similar to
 * our math apps)". The maths apps celebrate with falling confetti, themed praise lines and
 * a rising WebAudio tune with sparkle noise; this follows the same spirit.
 *
 * Four effects take turns, in order, so each right answer feels a little different:
 *   confetti  paper pieces fall across the whole screen
 *   burst     world-specific: fireflies spiral up and pop (garden) / bubbles rise and pop (lagoon)
 *   stars     a shower of stars arcs out from the middle
 *   bounce    a row of game balls bounces across the bottom, cheering
 * Unlocking a level plays a bigger one (confetti + stars together, longer tune).
 * Calm mode plays "calm": one soft glow and a few still twinkles that fade, nothing flies.
 *
 * Drawn on its own canvas over the board (under the sum sentence) with pointer-events off,
 * so it never blocks a tap or covers the maths.
 * There is no score, streak or prize here: the effect is a reaction, not a reward ladder.
 */
(function () {
  "use strict";
  var TAU = Math.PI * 2;
  var cv = null, ctx = null, dpr = 1, W = 0, H = 0;
  var parts = [];
  var glows = [];
  var running = false, last = 0;
  var ORDER = ["confetti", "burst", "stars", "bounce"];
  var turn = 0;
  var lastKind = null, count = 0;
  var drawBall = null;
  var COLORS = ["#ff6b8a", "#ffd04a", "#6fd3a6", "#6aa8ff", "#c99bff", "#ff9a5a", "#ffffff"];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function size() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var rc = cv.parentElement ? cv.parentElement.getBoundingClientRect() : null;
    W = Math.max(1, Math.round(rc && rc.width ? rc.width : window.innerWidth));
    H = Math.max(1, Math.round(rc && rc.height ? rc.height : window.innerHeight));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
  }

  function star(c, x, y, R) {
    c.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? R * 0.45 : R;
      c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    c.closePath();
  }

  function spawnConfetti(n, dur) {
    for (var i = 0; i < n; i++) {
      parts.push({ k: "paper", x: rand(0, W), y: rand(-H * 0.3, -10), vx: rand(-40, 40), vy: rand(120, 260),
        rot: rand(0, TAU), vr: rand(-6, 6), w: rand(8, 14), h: rand(5, 9), col: pick(COLORS), life: dur + rand(0, 0.6), age: 0, sway: rand(0, TAU) });
    }
  }
  function spawnStars(n, cx, cy, dur) {
    for (var i = 0; i < n; i++) {
      var a = rand(-Math.PI * 0.95, -Math.PI * 0.05), sp = rand(260, 560);
      parts.push({ k: "star", x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 520, R: rand(7, 15),
        rot: rand(0, TAU), vr: rand(-4, 4), col: pick(["#ffd04a", "#fff3a0", "#ffb347", "#ffffff"]), life: dur, age: 0 });
    }
  }
  function spawnBurst(world, n, dur) {
    for (var i = 0; i < n; i++) {
      var x = rand(W * 0.1, W * 0.9);
      if (world === "lagoon") {
        parts.push({ k: "bubble", x: x, y: H + rand(0, 80), vx: 0, vy: -rand(180, 320), R: rand(8, 20), life: dur + rand(0, 0.5), age: 0,
          sway: rand(0, TAU), popAt: rand(0.55, 0.95) });
      } else {
        parts.push({ k: "firefly", x: x, y: H * rand(0.55, 0.85), vx: rand(-30, 30), vy: -rand(140, 260), R: rand(4, 7), life: dur + rand(0, 0.5), age: 0,
          sway: rand(0, TAU), popAt: rand(0.6, 0.95) });
      }
    }
  }
  function spawnBounce(n, dur, bottom) {
    var step = W / (n + 1);
    for (var i = 0; i < n; i++) {
      parts.push({ k: "ball", x: step * (i + 1), base: bottom, y: bottom, delay: i * 0.08, hop: rand(70, 130), r: 18, life: dur, age: 0, phase: i * 0.6 });
    }
  }

  function celebrate(kind, opts) {
    opts = opts || {};
    if (!cv) return null;
    size();
    var k = kind;
    if (!k) { k = ORDER[turn % ORDER.length]; turn++; }
    if (opts.calm) k = opts.big ? "calm-big" : "calm";
    lastKind = k; count++;
    var cx = W / 2, cy = H * 0.42;
    if (k === "confetti") spawnConfetti(70, 1.7);
    else if (k === "stars") spawnStars(40, cx, cy, 1.5);
    else if (k === "burst") spawnBurst(opts.world, 26, 1.5);
    else if (k === "bounce") spawnBounce(7, 1.6, opts.bottom || H * 0.8);
    else if (k === "unlock") { spawnConfetti(110, 2.4); spawnStars(36, cx, cy, 1.8); setTimeout(function () { spawnStars(30, W * 0.25, H * 0.5, 1.6); spawnStars(30, W * 0.75, H * 0.5, 1.6); }, 450); }
    else if (k === "calm" || k === "calm-big") {
      glows.push({ x: cx, y: cy, R: Math.min(W, H) * (k === "calm-big" ? 0.45 : 0.32), life: k === "calm-big" ? 2.2 : 1.4, age: 0 });
      var n = k === "calm-big" ? 12 : 6;
      for (var i = 0; i < n; i++) parts.push({ k: "twinkle", x: cx + rand(-W * 0.3, W * 0.3), y: cy + rand(-H * 0.2, H * 0.2), R: rand(6, 11), life: 1.4, age: 0, delay: i * 0.08 });
    }
    if (opts.ball) drawBall = opts.ball;
    if (!running) { running = true; last = 0; requestAnimationFrame(tick); }
    return k;
  }

  function tick(ts) {
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts;
    var c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    glows = glows.filter(function (g) {
      g.age += dt;
      var a = Math.sin(Math.min(1, g.age / g.life) * Math.PI) * 0.45;
      var gr = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.R);
      gr.addColorStop(0, "rgba(255,244,200," + a.toFixed(3) + ")"); gr.addColorStop(1, "rgba(255,244,200,0)");
      c.fillStyle = gr; c.beginPath(); c.arc(g.x, g.y, g.R, 0, TAU); c.fill();
      return g.age < g.life;
    });
    parts = parts.filter(function (p) {
      p.age += dt;
      var f = p.age / p.life;
      if (f >= 1) return false;
      var fade = f > 0.75 ? 1 - (f - 0.75) / 0.25 : 1;
      c.save();
      c.globalAlpha = fade;
      if (p.k === "paper") {
        p.sway += dt * 4; p.x += (p.vx + Math.sin(p.sway) * 40) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.cos(p.rot * 1.3)) * 0.8 + 0.2);
        c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      } else if (p.k === "star") {
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        c.translate(p.x, p.y); c.rotate(p.rot);
        star(c, 0, 0, p.R); c.fillStyle = p.col; c.fill();
        c.lineWidth = 1.5; c.strokeStyle = "rgba(160,90,20,0.6)"; c.stroke();
      } else if (p.k === "firefly" || p.k === "bubble") {
        p.sway += dt * 3; p.x += (p.vx + Math.sin(p.sway) * 30) * dt; p.y += p.vy * dt;
        if (f > p.popAt) {
          var q = (f - p.popAt) / (1 - p.popAt);
          c.globalAlpha = fade * (1 - q);
          if (p.k === "bubble") { c.strokeStyle = "#ffffff"; c.lineWidth = 2; for (var i = 0; i < 6; i++) { var a = i * TAU / 6; c.beginPath(); c.arc(p.x + Math.cos(a) * p.R * (1 + q * 1.5), p.y + Math.sin(a) * p.R * (1 + q * 1.5), 2.5, 0, TAU); c.stroke(); } }
          else { var g2 = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.R * (3 + q * 6)); g2.addColorStop(0, "rgba(255,236,140,0.9)"); g2.addColorStop(1, "rgba(255,236,140,0)"); c.fillStyle = g2; c.beginPath(); c.arc(p.x, p.y, p.R * (3 + q * 6), 0, TAU); c.fill(); }
        } else if (p.k === "bubble") {
          var bg = c.createRadialGradient(p.x - p.R * 0.3, p.y - p.R * 0.3, 1, p.x, p.y, p.R);
          bg.addColorStop(0, "rgba(255,255,255,0.85)"); bg.addColorStop(1, "rgba(160,230,255,0.25)");
          c.fillStyle = bg; c.beginPath(); c.arc(p.x, p.y, p.R, 0, TAU); c.fill();
          c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 1.5; c.stroke();
        } else {
          var g3 = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.R * 4);
          g3.addColorStop(0, "rgba(255,240,150,1)"); g3.addColorStop(0.3, "rgba(255,210,90,0.7)"); g3.addColorStop(1, "rgba(255,210,90,0)");
          c.fillStyle = g3; c.beginPath(); c.arc(p.x, p.y, p.R * 4, 0, TAU); c.fill();
        }
      } else if (p.k === "ball") {
        var t = Math.max(0, p.age - p.delay);
        var hopT = (t * 2.6 + p.phase) % 1;
        var damp = Math.max(0.25, 1 - t / p.life);
        p.y = p.base - Math.abs(Math.sin(hopT * Math.PI)) * p.hop * damp;
        var squash = hopT < 0.08 || hopT > 0.92 ? 0.85 : 1;
        c.translate(p.x, p.y); c.scale(1 / squash, squash);
        if (drawBall) drawBall(c, 0, 0, p.r);
        else { c.fillStyle = "#ffd04a"; c.beginPath(); c.arc(0, 0, p.r, 0, TAU); c.fill(); }
      } else if (p.k === "twinkle") {
        var tt = Math.max(0, p.age - (p.delay || 0)) / p.life;
        c.globalAlpha = Math.sin(Math.min(1, tt) * Math.PI) * 0.9;
        star(c, p.x, p.y, p.R); c.fillStyle = "#fff6c8"; c.fill();
      }
      c.restore();
      return true;
    });
    if (parts.length || glows.length) requestAnimationFrame(tick);
    else { running = false; c.clearRect(0, 0, W, H); }
  }

  window.BDFx = {
    init: function (canvas) { cv = canvas; ctx = cv.getContext("2d"); size(); window.addEventListener("resize", size); },
    celebrate: celebrate,
    order: ORDER,
    state: function () { return { lastKind: lastKind, count: count, active: parts.length + glows.length }; },
    clear: function () { parts = []; glows = []; }
  };
})();
