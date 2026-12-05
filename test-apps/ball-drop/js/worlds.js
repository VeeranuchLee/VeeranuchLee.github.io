/*
 * Bounce & Count — worlds. Every world fills the same shared slots, so the counting game
 * never changes between themes (owner note 2026-12-05: "Build the other worlds from shared
 * slots for launch route, collector art, sound and payoff, rather than six separate math
 * games"):
 *
 *   route      motion feel of the launch path (arc height, speed, float/sway, stagger)
 *   ramp       how the side ramps look (the path itself is computed by the game)
 *   collector  the two counting cups — both identical, mirrored, equally easy to read
 *   ball       the two group looks; each group has its own SHAPE MARK so colour is never
 *              needed to tell them apart
 *   payoff     the row of ten things that light up, one per counted ball, and the gate
 *   sound      a kit name in js/sound.js
 *
 * The art here is vector stand-in art drawn on canvas. ART-NEEDED.md lists the painted
 * assets that should replace each slot.
 */
(function () {
  "use strict";
  var TAU = Math.PI * 2;

  // ---------- small drawing helpers ----------
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function leafPath(c, x, y, len, wid, ang) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.3, -wid, len * 0.75, -wid * 0.9, len, 0);
    c.bezierCurveTo(len * 0.75, wid * 0.9, len * 0.3, wid, 0, 0);
    c.closePath();
    c.restore();
  }
  function leaf(c, x, y, len, wid, ang, fill, vein) {
    leafPath(c, x, y, len, wid, ang);
    c.fillStyle = fill;
    c.fill();
    if (vein) {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.strokeStyle = vein;
      c.lineWidth = Math.max(1, wid * 0.08);
      c.beginPath();
      c.moveTo(len * 0.04, 0);
      c.quadraticCurveTo(len * 0.5, -wid * 0.08, len * 0.94, 0);
      for (var i = 1; i < 5; i++) {
        var px = len * i / 5.5;
        c.moveTo(px, 0); c.lineTo(px + len * 0.1, -wid * 0.55);
        c.moveTo(px, 0); c.lineTo(px + len * 0.1, wid * 0.55);
      }
      c.stroke();
      c.restore();
    }
  }
  function star(c, x, y, R, pts) {
    pts = pts || 5;
    c.beginPath();
    for (var i = 0; i < pts * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / pts;
      var rad = i % 2 ? R * 0.45 : R;
      c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    c.closePath();
  }
  function glow(c, x, y, r, col, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col.replace("A", a));
    g.addColorStop(1, col.replace("A", 0));
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  // Seeded noise so painted details stay put between frames.
  function seeded(seed) {
    var s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
  }

  // Shape marks: group 0 is always a STAR. Group 1 is a LEAF (garden) or a SPIRAL SHELL
  // (lagoon). Drawn white with a dark keyline so they read on any ball colour.
  function markStar(c, x, y, r) {
    star(c, x, y, r * 0.5);
    c.fillStyle = "#fffdf4"; c.fill();
    c.lineWidth = Math.max(1.5, r * 0.08); c.strokeStyle = "rgba(60,40,20,0.55)"; c.stroke();
  }
  function markLeaf(c, x, y, r) {
    leafPath(c, x - r * 0.42, y + r * 0.22, r * 0.9, r * 0.32, -0.55);
    c.fillStyle = "#fffdf4"; c.fill();
    c.lineWidth = Math.max(1.5, r * 0.08); c.strokeStyle = "rgba(30,60,30,0.55)"; c.stroke();
  }
  function markShell(c, x, y, r) {
    c.beginPath();
    for (var i = 0; i <= 40; i++) {
      var a = i / 40 * TAU * 1.6;
      var rad = r * 0.08 + r * 0.38 * i / 40;
      c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    c.lineCap = "round";
    c.lineWidth = r * 0.24; c.strokeStyle = "rgba(20,50,80,0.45)"; c.stroke();
    c.lineWidth = r * 0.14; c.strokeStyle = "#fffdf4"; c.stroke();
  }

  function shadedBall(c, x, y, r, light, mid, dark) {
    var g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, light); g.addColorStop(0.55, mid); g.addColorStop(1, dark);
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.lineWidth = Math.max(2, r * 0.09); c.strokeStyle = "rgba(40,25,20,0.45)"; c.stroke();
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.45, r * 0.26, r * 0.15, -0.6, 0, TAU); c.fill();
  }

  // Lantern / payoff-target shared outline helpers
  function lanternGarland(c, L) {
    var g = L.garland;
    c.strokeStyle = "rgba(60,40,30,0.75)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(g.x0, g.y0);
    c.quadraticCurveTo((g.x0 + g.x1) / 2, g.y0 + g.sag * 2, g.x1, g.y0);
    c.stroke();
  }

  // =====================================================================
  var garden = {
    id: "garden",
    name: "Lantern Garden",
    tagline: "Fireflies bounce off seed pods",
    kit: "garden",
    route: { arc: 1, speed: 1, sway: 0, stagger: 0.32 },
    rampStyle: "leaf",
    groups: [
      { name: "fireflies", mark: "star" },
      { name: "seed pods", mark: "leaf" }
    ],
    theme: { dock: "#21324f", dockInk: "#fff4dc", tile: "#fff6e3", tileInk: "#3b2a1f", accent: "#ffb347", page: "#1c2a44" },

    background: function (c, L, t, calm) {
      var W = L.W, H = L.H;
      var sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#26315f");
      sky.addColorStop(0.42, "#5d4f8f");
      sky.addColorStop(0.68, "#d98f86");
      sky.addColorStop(0.8, "#f4c38c");
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      var rnd = seeded(7);
      // stars
      for (var i = 0; i < 40; i++) {
        var sx = rnd() * W, sy = rnd() * H * 0.4;
        var tw = calm ? 0.6 : 0.4 + 0.4 * Math.sin(t * 1.5 + i);
        c.fillStyle = "rgba(255,248,220," + tw.toFixed(2) + ")";
        c.beginPath(); c.arc(sx, sy, 1 + rnd() * 1.4, 0, TAU); c.fill();
      }
      // moon
      glow(c, W * 0.86, H * 0.2, 70, "rgba(255,240,200,A)", 0.35);
      c.fillStyle = "#fff3d1"; c.beginPath(); c.arc(W * 0.86, H * 0.2, 22, 0, TAU); c.fill();
      // hills
      var hy = L.groundY - H * 0.12;
      c.fillStyle = "#56609a";
      c.beginPath(); c.moveTo(0, hy);
      for (var x = 0; x <= W; x += W / 6) c.quadraticCurveTo(x + W / 12, hy - 40 - rnd() * 40, x + W / 6, hy);
      c.lineTo(W, H); c.lineTo(0, H); c.fill();
      c.fillStyle = "#3d6b5e";
      c.beginPath(); c.moveTo(0, hy + 40);
      for (x = 0; x <= W; x += W / 4) c.quadraticCurveTo(x + W / 8, hy - 10 - rnd() * 30, x + W / 4, hy + 40);
      c.lineTo(W, H); c.lineTo(0, H); c.fill();
      // ground
      var gr = c.createLinearGradient(0, L.groundY, 0, H);
      gr.addColorStop(0, "#4f8a5b"); gr.addColorStop(1, "#2f5e43");
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(0, L.groundY + 10);
      c.quadraticCurveTo(W * 0.5, L.groundY - 18, W, L.groundY + 10);
      c.lineTo(W, H); c.lineTo(0, H); c.fill();
      // little flowers outside the counting zones
      for (i = 0; i < 26; i++) {
        var fx = rnd() * W, fy = L.groundY + 8 + rnd() * (H - L.groundY - 10);
        if (L.inCountZone(fx, fy, 12)) continue;
        var col = ["#ffd6e8", "#fff1a8", "#d8c8ff", "#ffffff"][i % 4];
        for (var p = 0; p < 5; p++) {
          c.fillStyle = col;
          c.beginPath(); c.arc(fx + Math.cos(p * TAU / 5) * 4, fy + Math.sin(p * TAU / 5) * 4, 3.2, 0, TAU); c.fill();
        }
        c.fillStyle = "#f2a33a"; c.beginPath(); c.arc(fx, fy, 2.4, 0, TAU); c.fill();
      }
      // corner foliage (painted detail outside the counting zones)
      leaf(c, -20, H * 0.55, W * 0.16, 36, -0.5, "#2f6b4f", "rgba(180,230,190,0.35)");
      leaf(c, -10, H * 0.62, W * 0.13, 30, -0.1, "#3e8a5f", "rgba(180,230,190,0.35)");
      leaf(c, W + 20, H * 0.55, W * 0.16, 36, Math.PI + 0.5, "#2f6b4f", "rgba(180,230,190,0.35)");
      leaf(c, W + 10, H * 0.62, W * 0.13, 30, Math.PI + 0.1, "#3e8a5f", "rgba(180,230,190,0.35)");
      // ambient fireflies in the sky only (never over the count)
      if (!calm) {
        for (i = 0; i < 9; i++) {
          var ax = (i * 137 + t * 14 * (i % 2 ? 1 : -1)) % W; if (ax < 0) ax += W;
          var ay = L.pegTop + 30 + Math.sin(t * 0.7 + i) * 26 + (i % 3) * 30;
          if (ay > L.collectorTop - 30) continue;
          var a = 0.25 + 0.25 * Math.sin(t * 3 + i * 2);
          glow(c, ax, ay, 10, "rgba(255,230,120,A)", a);
        }
      }
    },

    garland: lanternGarland,

    target: function (c, x, y, s, lit, litT, label) {
      // paper lantern
      c.strokeStyle = "rgba(60,40,30,0.75)"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y - s * 0.9); c.lineTo(x, y - s * 0.62); c.stroke();
      if (lit) glow(c, x, y, s * 2.1 * Math.min(1, litT * 2), "rgba(255,190,90,A)", 0.55);
      var body = c.createRadialGradient(x - s * 0.15, y - s * 0.15, s * 0.1, x, y, s * 0.75);
      if (lit) { body.addColorStop(0, "#fffbe0"); body.addColorStop(0.5, "#ffc45c"); body.addColorStop(1, "#e2702f"); }
      else { body.addColorStop(0, "#efe2cf"); body.addColorStop(1, "#b9a38f"); }
      c.fillStyle = body;
      c.beginPath(); c.ellipse(x, y, s * 0.55, s * 0.66, 0, 0, TAU); c.fill();
      c.strokeStyle = lit ? "rgba(160,70,20,0.6)" : "rgba(90,70,60,0.45)"; c.lineWidth = 1.5;
      for (var i = -1; i <= 1; i++) {
        c.beginPath(); c.ellipse(x, y, s * 0.55 * Math.abs(i * 0.6 + (i === 0 ? 0.02 : 0)), s * 0.66, 0, 0, TAU); c.stroke();
      }
      c.fillStyle = "#6b3e2b";
      rr(c, x - s * 0.3, y - s * 0.74, s * 0.6, s * 0.14, 3); c.fill();
      rr(c, x - s * 0.3, y + s * 0.6, s * 0.6, s * 0.14, 3); c.fill();
      c.strokeStyle = lit ? "#e8743b" : "#8a6a55"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y + s * 0.74); c.lineTo(x, y + s * 0.98); c.stroke();
      if (label) {
        c.fillStyle = "#fff4dc"; c.font = "800 " + Math.round(s * 0.5) + "px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
        c.textAlign = "center"; c.textBaseline = "top";
        c.lineWidth = 4; c.strokeStyle = "rgba(40,30,60,0.8)";
        c.strokeText(label, x, y + s * 1.02); c.fillText(label, x, y + s * 1.02);
      }
    },

    launcher: function (c, L, open) {
      var x = L.launcher.x, y = L.launcher.y, s = L.launcher.s;
      // stem and bud (a seed pod that opens to release fireflies)
      c.strokeStyle = "#3c6d48"; c.lineWidth = 5;
      c.beginPath(); c.moveTo(x, y - s * 1.6); c.quadraticCurveTo(x + 10, y - s * 1.2, x, y - s * 0.6); c.stroke();
      leaf(c, x, y - s * 1.25, s * 0.9, s * 0.28, -0.4, "#4f9a63", "rgba(255,255,255,0.3)");
      leaf(c, x, y - s * 1.15, s * 0.8, s * 0.26, Math.PI + 0.4, "#4f9a63", "rgba(255,255,255,0.3)");
      var o = open * 0.6;
      for (var i = 0; i < 5; i++) {
        var a = Math.PI / 2 + (i - 2) * (0.42 + o * 0.35);
        leafPath(c, x, y - s * 0.55, s * (0.95 + o * 0.15), s * 0.38, -a);
        c.fillStyle = i % 2 ? "#e98aa7" : "#f4a9be"; c.fill();
        c.strokeStyle = "rgba(120,40,70,0.35)"; c.lineWidth = 1.5; c.stroke();
      }
      glow(c, x, y - s * 0.1, s * 0.9, "rgba(255,230,140,A)", 0.25 + open * 0.5);
    },

    peg: function (c, p, flash) {
      if (flash > 0) glow(c, p.x, p.y, p.r * 3, "rgba(255,230,140,A)", 0.7 * flash);
      var g = c.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
      g.addColorStop(0, flash > 0 ? "#fff3c4" : "#e7d9a8");
      g.addColorStop(1, flash > 0 ? "#e9a640" : "#a0864d");
      c.fillStyle = g;
      c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.9, 0, 0, TAU); c.fill();
      c.strokeStyle = "rgba(70,50,20,0.5)"; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = "#5b7a3a"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(p.x, p.y - p.r * 0.85); c.quadraticCurveTo(p.x + 3, p.y - p.r * 1.3, p.x + 6, p.y - p.r * 1.35); c.stroke();
    },

    ramp: function (c, rp) {
      // a long leaf lying along the ramp curve
      var dx = rp.p2.x - rp.p0.x, dy = rp.p2.y - rp.p0.y;
      var len = Math.hypot(dx, dy) * 1.18;
      var ang = Math.atan2(dy, dx);
      var sx = rp.p0.x - Math.cos(ang) * len * 0.08, sy = rp.p0.y - Math.sin(ang) * len * 0.08 + rp.r * 1.05;
      leaf(c, sx, sy, len, rp.r * 0.75, ang, "#5aa86a", "rgba(230,255,220,0.5)");
      c.strokeStyle = "rgba(30,70,40,0.55)"; c.lineWidth = 2;
      leafPath(c, sx, sy, len, rp.r * 0.75, ang); c.stroke();
    },

    collector: function (c, k, highlight) {
      // woven basket bowl, identical for both groups
      var x = k.x, y = k.y, w = k.w, h = k.h;
      c.fillStyle = "rgba(20,30,20,0.25)";
      c.beginPath(); c.ellipse(x + w / 2, y + h + 4, w * 0.52, 10, 0, 0, TAU); c.fill();
      var g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#d9a066"); g.addColorStop(1, "#9b6436");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w, y);
      c.quadraticCurveTo(x + w - 4, y + h, x + w - 26, y + h);
      c.lineTo(x + 26, y + h);
      c.quadraticCurveTo(x + 4, y + h, x, y);
      c.closePath(); c.fill();
      c.save(); c.clip();
      c.strokeStyle = "rgba(110,60,25,0.35)"; c.lineWidth = 3;
      for (var yy = y + 14; yy < y + h; yy += 14) { c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); }
      c.lineWidth = 2;
      for (var xx = x + 10; xx < x + w; xx += 18) { c.beginPath(); c.moveTo(xx, y); c.lineTo(xx + 6, y + h); c.stroke(); }
      // inner well, lighter, so balls read clearly
      c.fillStyle = "rgba(255,240,215,0.82)";
      rr(c, k.inner.x, k.inner.y, k.inner.w, k.inner.h, 18); c.fill();
      c.restore();
      c.fillStyle = "#7a4a26";
      rr(c, x - 8, y - 9, w + 16, 16, 8); c.fill();
      c.fillStyle = "rgba(255,220,170,0.5)";
      rr(c, x - 4, y - 7, w + 8, 5, 3); c.fill();
      if (highlight) { c.strokeStyle = "#fff4b8"; c.lineWidth = 4; rr(c, x - 12, y - 14, w + 24, h + 24, 16); c.stroke(); }
    },

    slotDimple: function (c, x, y, r) {
      c.fillStyle = "rgba(160,110,60,0.18)";
      c.beginPath(); c.arc(x, y, r * 0.92, 0, TAU); c.fill();
    },

    gate: function (c, gt, open) {
      // round moon gate in a hedge
      var x = gt.x, y = gt.y, w = gt.w, h = gt.h;
      c.fillStyle = "#2f6a48";
      rr(c, x - w * 0.6, y + h * 0.1, w * 1.2, h * 0.9, 18); c.fill();
      var cx = x, cy = y + h * 0.48, R = w * 0.42;
      c.fillStyle = open > 0 ? "rgba(255,220,140," + (0.35 + 0.5 * open) + ")" : "#1d3b2c";
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
      if (open < 1) {
        // two half-moon doors sliding apart
        var d = open * R * 1.1;
        c.fillStyle = "#8a5a35";
        c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
        c.fillRect(cx - R - d, cy - R, R, R * 2);
        c.fillRect(cx + d, cy - R, R, R * 2);
        c.strokeStyle = "rgba(60,30,15,0.5)"; c.lineWidth = 2;
        for (var i = 1; i < 4; i++) {
          c.beginPath(); c.moveTo(cx - R - d + i * R / 4, cy - R); c.lineTo(cx - R - d + i * R / 4, cy + R); c.stroke();
          c.beginPath(); c.moveTo(cx + d + i * R / 4, cy - R); c.lineTo(cx + d + i * R / 4, cy + R); c.stroke();
        }
        c.restore();
      }
      c.strokeStyle = "#c9b48a"; c.lineWidth = Math.max(6, w * 0.07);
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
      for (i = 0; i < 7; i++) {
        var a = -Math.PI * 0.95 + i * 0.32;
        leaf(c, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 18, 6, a + 1.2, "#5fb070");
      }
    },

    ball: function (c, x, y, r, group, lit) {
      if (group === 0) {
        glow(c, x, y, r * (lit ? 2.2 : 1.6), "rgba(255,220,100,A)", lit ? 0.6 : 0.35);
        shadedBall(c, x, y, r, "#fff7c2", "#ffcf4a", "#d98a1c");
        markStar(c, x, y + r * 0.04, r);
      } else {
        shadedBall(c, x, y, r, "#e9ffd6", "#8fd47e", "#3f8f4f");
        markLeaf(c, x, y, r);
      }
    },

    foreground: function () {}
  };

  // =====================================================================
  var lagoon = {
    id: "lagoon",
    name: "Coral Lagoon",
    tagline: "Bubbles float through coral arches",
    kit: "lagoon",
    route: { arc: 0.7, speed: 1.35, sway: 7, stagger: 0.4 },
    rampStyle: "arch",
    groups: [
      { name: "pearl bubbles", mark: "star" },
      { name: "shell bubbles", mark: "shell" }
    ],
    theme: { dock: "#11466b", dockInk: "#eafcff", tile: "#f2fdff", tileInk: "#163a52", accent: "#ff9db5", page: "#0e3a5a" },

    background: function (c, L, t, calm) {
      var W = L.W, H = L.H;
      var sea = c.createLinearGradient(0, 0, 0, H);
      sea.addColorStop(0, "#8be6ea"); sea.addColorStop(0.35, "#3fb5cf"); sea.addColorStop(1, "#1a5f90");
      c.fillStyle = sea; c.fillRect(0, 0, W, H);
      // light rays
      for (var i = 0; i < 5; i++) {
        var rx = W * (0.12 + i * 0.2) + (calm ? 0 : Math.sin(t * 0.3 + i) * 14);
        var rg = c.createLinearGradient(0, 0, 0, H * 0.8);
        rg.addColorStop(0, "rgba(255,255,255,0.22)"); rg.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = rg;
        c.beginPath(); c.moveTo(rx - 18, 0); c.lineTo(rx + 22, 0); c.lineTo(rx + 90, H * 0.8); c.lineTo(rx + 10, H * 0.8); c.fill();
      }
      var rnd = seeded(11);
      // sand
      var sy = L.groundY;
      var sg = c.createLinearGradient(0, sy, 0, H);
      sg.addColorStop(0, "#f6e2ae"); sg.addColorStop(1, "#d8b77a");
      c.fillStyle = sg;
      c.beginPath(); c.moveTo(0, sy + 14);
      c.quadraticCurveTo(W * 0.3, sy - 10, W * 0.55, sy + 6);
      c.quadraticCurveTo(W * 0.8, sy + 18, W, sy);
      c.lineTo(W, H); c.lineTo(0, H); c.fill();
      c.strokeStyle = "rgba(180,140,80,0.35)"; c.lineWidth = 2;
      for (i = 0; i < 14; i++) {
        var px = rnd() * W, py = sy + 20 + rnd() * (H - sy - 24);
        if (L.inCountZone(px, py, 20)) continue;
        c.beginPath(); c.arc(px, py, 10 + rnd() * 10, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      }
      // seaweed at the edges, swaying
      function weed(x0, h, col, ph) {
        c.strokeStyle = col; c.lineWidth = 9; c.lineCap = "round";
        c.beginPath(); c.moveTo(x0, H);
        for (var k = 1; k <= 6; k++) {
          var sw = calm ? 0 : Math.sin(t * 1.2 + ph + k * 0.6) * 6 * k / 6;
          c.lineTo(x0 + Math.sin(k * 1.3 + ph) * 10 + sw, H - h * k / 6);
        }
        c.stroke();
      }
      weed(14, H * 0.5, "#2e8a68", 0); weed(34, H * 0.38, "#3fa77c", 1); weed(W - 16, H * 0.5, "#2e8a68", 2); weed(W - 38, H * 0.36, "#3fa77c", 3);
      // coral clusters in the bottom corners
      function coral(x0, y0, s, col) {
        c.strokeStyle = col; c.lineCap = "round";
        (function br(x, y, a, len, wdt, d) {
          var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
          c.lineWidth = wdt; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
          if (d > 0) { br(x2, y2, a - 0.45, len * 0.72, wdt * 0.72, d - 1); br(x2, y2, a + 0.4, len * 0.7, wdt * 0.72, d - 1); }
        })(x0, y0, -Math.PI / 2, s, s * 0.32, 3);
      }
      coral(W * 0.035, H, 40, "#ff8fa3"); coral(W * 0.965, H, 44, "#ffb36b");
      // ambient bubbles rising at the edges
      if (!calm) {
        for (i = 0; i < 10; i++) {
          var bx = (i % 2 ? W - 60 : 60) + Math.sin(t + i) * 10 + (i % 3) * 12;
          var by = H - ((t * 40 + i * 83) % (H * 0.9));
          c.strokeStyle = "rgba(255,255,255,0.5)"; c.lineWidth = 1.5;
          c.beginPath(); c.arc(bx, by, 3 + (i % 3) * 2, 0, TAU); c.stroke();
        }
      }
    },

    garland: function (c, L) {
      var g = L.garland;
      c.strokeStyle = "#3a8a63"; c.lineWidth = 4; c.lineCap = "round";
      c.beginPath(); c.moveTo(g.x0, g.y0);
      c.quadraticCurveTo((g.x0 + g.x1) / 2, g.y0 + g.sag * 2, g.x1, g.y0);
      c.stroke();
    },

    target: function (c, x, y, s, lit, litT, label) {
      // scallop shell that opens to show a glowing pearl
      if (lit) glow(c, x, y, s * 2 * Math.min(1, litT * 2), "rgba(255,240,255,A)", 0.55);
      var open = lit ? Math.min(1, litT * 2) : 0;
      // bottom half
      c.fillStyle = "#f7c6d4";
      c.beginPath(); c.ellipse(x, y + s * 0.05, s * 0.6, s * 0.38, 0, 0, Math.PI); c.fill();
      c.strokeStyle = "rgba(150,70,100,0.5)"; c.lineWidth = 1.5; c.stroke();
      if (lit) {
        var pg = c.createRadialGradient(x - s * 0.08, y - s * 0.12, 1, x, y, s * 0.3);
        pg.addColorStop(0, "#ffffff"); pg.addColorStop(1, "#d9c9ff");
        c.fillStyle = pg; c.beginPath(); c.arc(x, y - s * 0.02, s * 0.26, 0, TAU); c.fill();
      }
      // top half (fan), rotated up when open
      c.save();
      c.translate(x, y + s * 0.05);
      c.rotate(-open * 0.9);
      c.translate(-s * 0.0, 0);
      c.beginPath();
      for (var i = 0; i <= 7; i++) {
        var a = Math.PI + i * Math.PI / 7;
        c.lineTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.66);
      }
      c.closePath();
      var sh = c.createLinearGradient(0, -s * 0.6, 0, 0);
      sh.addColorStop(0, lit ? "#fff0f5" : "#e7b8c6"); sh.addColorStop(1, lit ? "#ffa8c2" : "#c48b9d");
      c.fillStyle = sh; c.fill();
      c.strokeStyle = "rgba(130,60,90,0.55)"; c.lineWidth = 1.5; c.stroke();
      for (i = 1; i < 7; i++) {
        var aa = Math.PI + i * Math.PI / 7;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(aa) * s * 0.58, Math.sin(aa) * s * 0.62); c.stroke();
      }
      c.restore();
      if (label) {
        c.fillStyle = "#ffffff"; c.font = "800 " + Math.round(s * 0.5) + "px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
        c.textAlign = "center"; c.textBaseline = "top";
        c.lineWidth = 4; c.strokeStyle = "rgba(10,50,80,0.8)";
        c.strokeText(label, x, y + s * 0.55); c.fillText(label, x, y + s * 0.55);
      }
    },

    launcher: function (c, L, open) {
      var x = L.launcher.x, y = L.launcher.y - L.launcher.s * 0.35, s = L.launcher.s;
      // a big clam that opens and puffs bubbles out; a pearl shows inside
      function shell(top, lift) {
        c.save();
        c.translate(x, y);
        if (top) c.translate(0, -lift);
        c.beginPath();
        var n = 9;
        for (var i = 0; i <= n; i++) {
          var a = Math.PI + i * Math.PI / n;
          var rad = s * (i % 2 ? 0.98 : 1.05);
          c.lineTo(Math.cos(a) * rad, (top ? 1 : -1) * Math.sin(a) * rad * (top ? 0.62 : 0.42));
        }
        c.closePath();
        var g = c.createLinearGradient(0, top ? -s * 0.6 : 0, 0, top ? 0 : s * 0.4);
        g.addColorStop(0, top ? "#e9c8ff" : "#a979cf"); g.addColorStop(1, top ? "#b48ad8" : "#8a5cb5");
        c.fillStyle = g; c.fill();
        c.strokeStyle = "rgba(70,30,100,0.55)"; c.lineWidth = 2; c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.45)"; c.lineWidth = 1.5;
        for (i = 1; i < n; i++) {
          var aa = Math.PI + i * Math.PI / n;
          c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(aa) * s * 0.9, (top ? 1 : -1) * Math.sin(aa) * s * (top ? 0.56 : 0.38)); c.stroke();
        }
        c.restore();
      }
      shell(false, 0);
      var lift = s * (0.12 + open * 0.3);
      var pg = c.createRadialGradient(x - s * 0.1, y - s * 0.12, 1, x, y - s * 0.05, s * 0.3);
      pg.addColorStop(0, "#ffffff"); pg.addColorStop(1, "#f3d6f0");
      c.fillStyle = pg; c.beginPath(); c.arc(x, y - s * 0.08, s * 0.24, 0, TAU); c.fill();
      shell(true, lift);
      glow(c, x, y - s * 0.1, s * 0.9, "rgba(255,255,255,A)", 0.1 + open * 0.45);
    },

    peg: function (c, p, flash) {
      if (flash > 0) glow(c, p.x, p.y, p.r * 3, "rgba(255,255,255,A)", 0.7 * flash);
      var g = c.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, 1, p.x, p.y, p.r);
      g.addColorStop(0, flash > 0 ? "#ffffff" : "#ffd0da");
      g.addColorStop(1, flash > 0 ? "#ff8fb0" : "#e46d8c");
      c.fillStyle = g;
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
      c.fillStyle = "rgba(255,255,255,0.6)";
      for (var i = 0; i < 4; i++) { c.beginPath(); c.arc(p.x + Math.cos(i * 1.7) * p.r * 0.5, p.y + Math.sin(i * 1.7) * p.r * 0.5, 1.6, 0, TAU); c.fill(); }
    },

    ramp: function (c, rp) {
      // a curved coral ledge the bubbles roll along, ending in a little arch they sweep through
      c.lineCap = "round";
      c.strokeStyle = "#e9785f"; c.lineWidth = rp.r * 0.62;
      c.beginPath(); c.moveTo(rp.p0.x, rp.p0.y + rp.r * 1.2); c.quadraticCurveTo(rp.p1.x, rp.p1.y + rp.r * 1.2, rp.p2.x, rp.p2.y + rp.r * 1.2); c.stroke();
      c.strokeStyle = "#ffb08f"; c.lineWidth = rp.r * 0.22;
      c.beginPath(); c.moveTo(rp.p0.x, rp.p0.y + rp.r * 1.05); c.quadraticCurveTo(rp.p1.x, rp.p1.y + rp.r * 1.05, rp.p2.x, rp.p2.y + rp.r * 1.05); c.stroke();
      // knobbly coral bumps along the ledge
      c.fillStyle = "#ff9a7a";
      for (var t = 0.1; t < 0.95; t += 0.2) {
        var u = 1 - t, qx = u * u * rp.p0.x + 2 * u * t * rp.p1.x + t * t * rp.p2.x, qy = u * u * rp.p0.y + 2 * u * t * rp.p1.y + t * t * rp.p2.y;
        c.beginPath(); c.arc(qx, qy + rp.r * 1.55, rp.r * 0.22, 0, TAU); c.fill();
      }
      // the arch over the ledge's lower end
      var ax = rp.p2.x + (rp.p0.x - rp.p2.x) * 0.18, ay = rp.p2.y + rp.r * 1.2, R = rp.r * 1.75;
      c.strokeStyle = "#ff8f7a"; c.lineWidth = rp.r * 0.5;
      c.beginPath(); c.arc(ax, ay, R, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
      c.strokeStyle = "rgba(255,230,210,0.7)"; c.lineWidth = rp.r * 0.14;
      c.beginPath(); c.arc(ax, ay, R - rp.r * 0.08, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
    },

    collector: function (c, k, highlight) {
      // scalloped shell cup, identical for both groups
      var x = k.x, y = k.y, w = k.w, h = k.h;
      c.fillStyle = "rgba(10,40,60,0.25)";
      c.beginPath(); c.ellipse(x + w / 2, y + h + 4, w * 0.52, 10, 0, 0, TAU); c.fill();
      var g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#ffe1c4"); g.addColorStop(1, "#f0a986");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y);
      var n = 7;
      for (var i = 0; i < n; i++) {
        var x0 = x + w * i / n, x1 = x + w * (i + 1) / n;
        c.quadraticCurveTo((x0 + x1) / 2, y - 14, x1, y);
      }
      c.quadraticCurveTo(x + w, y + h, x + w / 2, y + h);
      c.quadraticCurveTo(x, y + h, x, y);
      c.closePath(); c.fill();
      c.save(); c.clip();
      c.strokeStyle = "rgba(190,100,70,0.3)"; c.lineWidth = 3;
      for (i = 1; i < n; i++) {
        c.beginPath(); c.moveTo(x + w * i / n, y); c.quadraticCurveTo(x + w / 2 + (i - n / 2) * 8, y + h * 0.7, x + w / 2, y + h); c.stroke();
      }
      c.fillStyle = "rgba(255,250,245,0.85)";
      rr(c, k.inner.x, k.inner.y, k.inner.w, k.inner.h, 22); c.fill();
      c.restore();
      if (highlight) { c.strokeStyle = "#ffffff"; c.lineWidth = 4; rr(c, x - 12, y - 20, w + 24, h + 30, 18); c.stroke(); }
    },

    slotDimple: function (c, x, y, r) {
      c.fillStyle = "rgba(220,140,110,0.2)";
      c.beginPath(); c.arc(x, y, r * 0.92, 0, TAU); c.fill();
    },

    gate: function (c, gt, open) {
      // reef gate: two coral pillars with a shell on top; kelp curtain parts when open
      var x = gt.x, y = gt.y, w = gt.w, h = gt.h;
      var pw = w * 0.2;
      c.fillStyle = "#ff8f7a";
      rr(c, x - w / 2, y + h * 0.15, pw, h * 0.85, pw / 2); c.fill();
      rr(c, x + w / 2 - pw, y + h * 0.15, pw, h * 0.85, pw / 2); c.fill();
      c.fillStyle = open > 0 ? "rgba(255,255,255," + (0.25 + 0.45 * open) + ")" : "rgba(10,40,70,0.55)";
      c.fillRect(x - w / 2 + pw, y + h * 0.25, w - pw * 2, h * 0.75);
      var d = open * (w / 2 - pw);
      c.strokeStyle = "#2f9a6e"; c.lineWidth = 5; c.lineCap = "round";
      for (var i = 0; i < 4; i++) {
        var lx = x - w / 2 + pw + 5 + i * ((w / 2 - pw) / 4) - d;
        var rx = x + 5 + i * ((w / 2 - pw) / 4) + d;
        if (lx > x - w / 2 + pw - 2) { c.beginPath(); c.moveTo(lx, y + h * 0.25); c.quadraticCurveTo(lx + 6, y + h * 0.6, lx, y + h); c.stroke(); }
        if (rx < x + w / 2 - pw + 2) { c.beginPath(); c.moveTo(rx, y + h * 0.25); c.quadraticCurveTo(rx + 6, y + h * 0.6, rx, y + h); c.stroke(); }
      }
      // shell crest
      c.fillStyle = "#ffd7a8";
      c.beginPath(); c.ellipse(x, y + h * 0.2, w * 0.45, h * 0.2, 0, Math.PI, TAU); c.fill();
      c.strokeStyle = "rgba(170,100,60,0.5)"; c.lineWidth = 2;
      for (i = 1; i < 6; i++) {
        var a = Math.PI + i * Math.PI / 6;
        c.beginPath(); c.moveTo(x, y + h * 0.2); c.lineTo(x + Math.cos(a) * w * 0.43, y + h * 0.2 + Math.sin(a) * h * 0.19); c.stroke();
      }
    },

    ball: function (c, x, y, r, group, lit) {
      if (lit) glow(c, x, y, r * 2, "rgba(255,255,255,A)", 0.55);
      if (group === 0) shadedBall(c, x, y, r, "#fff1f6", "#ffb3c8", "#d9668a");
      else shadedBall(c, x, y, r, "#effffd", "#8fe3e0", "#2c9aa6");
      // bubble rim shine
      c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, r * 0.8, Math.PI * 0.15, Math.PI * 0.55); c.stroke();
      if (group === 0) markStar(c, x, y + r * 0.04, r); else markShell(c, x, y, r);
    },

    foreground: function () {}
  };

  window.BDWorlds = { list: [garden, lagoon], byId: { garden: garden, lagoon: lagoon }, helpers: { rr: rr, glow: glow, star: star, leaf: leaf } };
})();
