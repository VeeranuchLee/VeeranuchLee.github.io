/*
 * Bounce & Count — prototype, round 2 (2026-12-06).
 *
 * Owner, 2026-12-06, on round 1 (two baskets, "how many altogether"): "it's too easy. i want
 * it such that if it fall on different baskets, different score."
 *
 * Loop: tap Launch -> balls bounce down a peg field (Plinko-like, deflecting left and right)
 * into a row of 3–5 baskets. Every basket shows its value as a big numeral AND a pip
 * pattern. "What's your score?" = sum of (balls in basket × basket value), three tiles.
 * Right: each ball flies up and lights its value's worth of score-meter lights, counting
 * up basket by basket, then the sum sentence. Miss: balls stay, Hint shows one basket's
 * subtotal at a time with a running total.
 *
 * Deliberately absent: timers, lives, high scores, leaderboards, streaks, random prizes.
 * "Score" is the maths answer to this one drop, nothing more.
 * Routes are scripted arcs, not physics: a ball never sticks and every drop ends in exactly
 * the problem that was chosen.
 */
(function () {
  "use strict";
  var W = window.BDWorlds;
  var S = window.BDSound;
  var lines = {
    garden: "v1218/lantern-garden-e78b09",
    lagoon: "v1218/coral-lagoon-143164",
    menu: "v1218/drop-the-balls-every-basket-has-its-own-b8d3af",
    unlock: "v1218/level-2-is-open-12e4b9",
    bounce: "v1218/watch-them-bounce-7e28be"
  };
  var TAU = Math.PI * 2;

  // ---------- level ladder ----------
  // Values left-to-right along the basket row. Repeats keep the row symmetric like a
  // Plinko board. Balls 3–5 per drop, at most 4 per basket (a 2 × 2 nest), at least two
  // baskets used, and at least one ball in a basket worth more than 1 so values matter.
  var LEVELS = [
    { id: 1, values: [1, 2, 1], balls: [3, 5], max: 10 },
    { id: 2, values: [1, 2, 3, 2, 1], balls: [3, 5], max: 15 },
    { id: 3, values: [1, 2, 5, 2, 1], balls: [3, 5], max: 20 },
    { id: 4, values: [1, 5, 10, 5, 1], balls: [3, 5], max: 30 }
  ];
  var SOLVES_TO_UNLOCK = 3;
  var CAP = 4;

  // ---------- settings (per-viewer conveniences only) ----------
  function load(k, d) { try { var v = localStorage.getItem("bd." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem("bd." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  var prefersCalm = false;
  try { prefersCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { /* old browser */ }
  // Sound starts ON every visit (round 5, 2026-12-06): a "sound off" saved on a shared iPad
  // silently persisted into the next session, and a child cannot tell why nothing plays.
  // The toggle still works for the visit; it is just not remembered.
  var settings = { sound: true, calm: load("calm", prefersCalm) };
  try { localStorage.removeItem("bd.sound"); } catch (e) { /* private mode */ }
  var progress = { unlocked: load("unlocked2", 1), level: load("level2", 1), solved: load("solved2", {}) };
  if (!progress.solved || typeof progress.solved !== "object") progress.solved = {};
  if (/[?&]unlock=all\b/.test(location.search)) progress.unlocked = LEVELS.length;
  progress.unlocked = Math.max(1, Math.min(LEVELS.length, progress.unlocked | 0));
  progress.level = Math.max(1, Math.min(progress.unlocked, progress.level | 0));
  S.setEnabled(settings.sound);

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var menu = $("menu"), game = $("game"), canvas = $("board"), ctx = canvas.getContext("2d");
  var stage = $("stage"), dock = $("dock"), banner = $("banner"), live = $("live");
  var tilesEl = $("tiles"), hintBtn = $("hint"), launchBtn = $("launch"), againBtn = $("again"), levelUpBtn = $("level-up");
  var eqSmall = $("eq-small"), msg = $("question"), scoreCount = $("score-count"), levelsEl = $("levels");
  var ASK = "What\u2019s your score?";
  var unlockEl = $("unlock"), fxCanvas = $("fx");
  BDFx.init(fxCanvas);

  // Praise lines, themed per world like the maths apps' PRAISE lists. Taken in turn.
  var PRAISE = {
    garden: ["Lanterns glowing!", "Bright counting!", "You lit them all!", "Garden glow!", "Firefly fantastic!", "You worked it out!"],
    lagoon: ["Splendid splash!", "Pearl-fect!", "Bubbly brilliant!", "Ocean star!", "Making waves!", "You worked it out!"]
  };
  var praiseTurn = 0;

  // Painted backgrounds: one landscape and one portrait plate per world, loaded up front.
  var bgImgs = {};
  function loadBackgrounds() {
    W.list.forEach(function (w) {
      bgImgs[w.id] = {};
      ["landscape", "portrait"].forEach(function (o) {
        var im = new Image();
        im.onload = function () { if (phase === "menu") renderPreviews(); };
        im.src = w.bg[o];
        bgImgs[w.id][o] = im;
      });
    });
  }
  function bgReady(wid, orient) { var im = bgImgs[wid] && bgImgs[wid][orient]; return !!(im && im.complete && im.naturalWidth); }
  function drawBackground(c, w, lay, t, calm) {
    var orient = lay.W >= lay.H ? "landscape" : "portrait";
    var im = bgImgs[w.id] && bgImgs[w.id][orient];
    if (im && im.complete && im.naturalWidth) {
      var sc = Math.max(lay.W / im.naturalWidth, lay.H / im.naturalHeight);
      var dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
      c.drawImage(im, (lay.W - dw) / 2, (lay.H - dh) / 2, dw, dh);
    } else {
      var g = c.createLinearGradient(0, 0, 0, lay.H);
      g.addColorStop(0, w.bg.fallback[0]); g.addColorStop(0.6, w.bg.fallback[1]); g.addColorStop(1, w.bg.fallback[2]);
      c.fillStyle = g; c.fillRect(0, 0, lay.W, lay.H);
    }
    var mb = lay.meterBox;
    c.fillStyle = w.meterBand;
    W.helpers.rr(c, mb.x, mb.y, mb.w, mb.h, 18); c.fill();
    w.ambient(c, lay, t, calm);
  }

  // ---------- state ----------
  var world = W.byId.garden;
  var level = LEVELS[0];
  var L = null;
  var balls = [];
  var pegFlash = {};
  var phase = "menu";
  var problem = null;
  var queued = [];
  var recent = [];
  var guide = null;            // spoken guided count: {basket, bubbles:[{bi,text,strong}]}
  var misses = 0;
  var reminded = {};            // level id -> times the "look at each basket's number" reminder played
  var saidBounce = {};          // world id -> "Watch them bounce" has played this visit
  var saidLaunch = {};          // world id -> the "Tap Launch" line has played this visit
  var lit = [];
  var launcherOpen = 0;
  var clock = 0, lastTs = 0;
  var lastTapBall = { i: -1, t: 0 };
  var timers = [];
  var shownScore = 0;

  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function say(text) { live.textContent = ""; setTimeout(function () { live.textContent = text; }, 30); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ---------- problems ----------
  function makeProblem(counts) {
    var total = 0, n = 0;
    counts.forEach(function (c, i) { total += c * level.values[i]; n += c; });
    return { counts: counts.slice(), values: level.values.slice(), total: total, n: n };
  }
  function fair(counts) {
    var used = 0, big = false, total = 0;
    for (var i = 0; i < counts.length; i++) {
      if (counts[i] > CAP) return false;
      if (counts[i]) { used++; if (level.values[i] > 1) big = true; }
      total += counts[i] * level.values[i];
    }
    return used >= 2 && big && total <= level.max;
  }
  function pickProblem() {
    if (queued.length) return makeProblem(queued.shift());
    var nb = level.values.length;
    var weights = level.values.map(function (_, i) { return (i === 0 || i === nb - 1) ? 2 : 3; });
    for (var tries = 0; tries < 400; tries++) {
      var n = randInt(level.balls[0], level.balls[1]);
      var counts = level.values.map(function () { return 0; });
      for (var k = 0; k < n; k++) {
        var sum = 0, open = weights.map(function (w, i) { return counts[i] < CAP ? w : 0; });
        open.forEach(function (w) { sum += w; });
        var x = Math.random() * sum, i2 = 0;
        while (x > open[i2]) { x -= open[i2]; i2++; }
        counts[i2]++;
      }
      if (!fair(counts)) continue;
      var sig = counts.join(",");
      if (recent.indexOf(sig) >= 0 && tries < 300) continue;
      recent.push(sig); if (recent.length > 5) recent.shift();
      return makeProblem(counts);
    }
    return makeProblem(level.values.length === 3 ? [1, 1, 1] : [1, 0, 1, 0, 1]);
  }
  // Three tiles: the score, the plain ball count (what a child gets by ignoring the
  // values), and the score off by one basket's value. Fallback ±1 / ±2.
  function choicesFor(p) {
    var T = p.total;
    var out = [T];
    function add(v) { if (v > 0 && out.indexOf(v) < 0 && out.length < 3) out.push(v); }
    add(p.n);
    var vals = [];
    p.counts.forEach(function (c, i) { if (c && p.values[i] > 1 && vals.indexOf(p.values[i]) < 0) vals.push(p.values[i]); });
    shuffle(vals);
    var cands = [];
    vals.forEach(function (v) { cands.push(T + v, T - v); });
    shuffle(cands).forEach(add);
    [T + 1, T - 1, T + 2, T - 2, T + 3].forEach(add);
    return out.sort(function (a, b) { return a - b; });
  }

  // ---------- layout ----------
  function layout(cw, ch, lv) {
    var o = { W: cw, H: ch };
    var nB = lv.values.length;
    var gapB = 10, side = 16;
    var bw = Math.min(270, (cw - 2 * side - (nB - 1) * gapB) / nB);
    var r = Math.min(26, (bw - 44) / 4.36, ch * 0.04);
    r = Math.max(15, r);
    var g = r * 0.36;
    var innerH = 4 * r + g + 16;
    var plateH = clamp(r * 1.75, 40, 56);
    var colH = 8 + innerH + 8 + plateH + 10;
    var totalW = nB * bw + (nB - 1) * gapB;
    var x0 = (cw - totalW) / 2;
    var bottom = ch - 14;
    o.r = r;
    o.collectorTop = bottom - colH;
    o.collectors = lv.values.map(function (v, i) {
      var x = x0 + i * (bw + gapB), y = o.collectorTop;
      var k = { index: i, value: v, x: x, y: y, w: bw, h: colH };
      k.inner = { x: x + 14, y: y + 8, w: bw - 28, h: innerH };
      k.plate = { x: x + 10, y: y + 8 + innerH + 8, w: bw - 20, h: plateH };
      var cx = x + bw / 2, d = r + g / 2;
      var by = k.inner.y + innerH - 8 - r, ty = by - 2 * r - g;
      k.slots = [{ x: cx - d, y: by }, { x: cx + d, y: by }, { x: cx - d, y: ty }, { x: cx + d, y: ty }];
      return k;
    });

    // score meter: one light per point, grouped in fives, rows of ten when the level goes past 15
    var maxPts = lv.max;
    var perRow = maxPts <= 15 ? maxPts : 10;
    var rows = Math.ceil(maxPts / perRow);
    var span = cw - 200;
    var unit = span / (perRow + (perRow / 5 - 1) * 0.6);
    var s = Math.min(30, unit * 0.64, rows >= 3 ? 21 : rows === 2 ? 25 : 30);
    var rowH = s * 1.55 + 6;
    o.targetSize = s;
    o.targets = [];
    o.meterRows = [];
    for (var rI = 0; rI < rows; rI++) {
      var y0 = 14 + rI * rowH;
      var count = Math.min(perRow, maxPts - rI * perRow);
      var width = (count - 1) * unit + (Math.ceil(count / 5) - 1) * unit * 0.6;
      var sx0 = cw / 2 - width / 2;
      for (var j = 0; j < count; j++) {
        o.targets.push({ x: sx0 + j * unit + Math.floor(j / 5) * unit * 0.6, y: y0 + s * 0.95 });
      }
      o.meterRows.push({ x0: sx0 - unit * 0.5, x1: sx0 + width + unit * 0.5, y0: y0, sag: 1 });
    }
    var meterBottom = 14 + rows * rowH;
    o.meterBox = { x: Math.min.apply(null, o.meterRows.map(function (m) { return m.x0; })) - 10, y: -24, w: 0, h: meterBottom + 22 };
    o.meterBox.w = Math.max.apply(null, o.meterRows.map(function (m) { return m.x1; })) + 10 - o.meterBox.x;
    o.launcher = { x: cw / 2, y: meterBottom + 46, s: 26 };

    // peg field
    o.pegTop = o.launcher.y + 40;
    o.pegBottom = Math.max(o.pegTop + 50, o.collectorTop - 2 * r - 22);
    var pspan = o.pegBottom - o.pegTop;
    var prow = clamp(Math.round(pspan / 66) + 1, 2, 7);
    var pr = clamp(r * 0.42, 8, 12);
    var sx = clamp(cw * 0.08, 54, 84);
    o.pegR = pr;
    o.sx = sx;
    o.pegs = [];
    o.rows = [];
    for (var k2 = 0; k2 < prow; k2++) {
      var y = lerp(o.pegTop, o.pegBottom, prow === 1 ? 0 : k2 / (prow - 1));
      var rowPegs = [];
      var offx = (k2 % 2) ? sx / 2 : 0;
      for (var jj = -10; jj <= 10; jj++) {
        var x2 = cw / 2 + offx + jj * sx;
        if (x2 < cw * 0.05 || x2 > cw * 0.95) continue;
        if (k2 === 0 && Math.abs(x2 - cw / 2) < 4) continue;
        var p = { x: x2, y: y, r: pr, row: k2, id: o.pegs.length };
        o.pegs.push(p); rowPegs.push(p);
      }
      o.rows.push(rowPegs);
    }
    o.inCountZone = function (x, y, pad) {
      return o.collectors.some(function (k) { return x > k.x - pad && x < k.x + k.w + pad && y > k.y - pad - 14 && y < k.y + k.h + pad; });
    };
    return o;
  }

  function cubic(p0, p1, p2, p3, t) {
    var u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y
    };
  }

  // ---------- routes: Plinko-style deflections, scripted to land where the problem says ----------
  function arcSeg(a, b, h, extra) {
    var dist = Math.hypot(b.x - a.x, b.y - a.y);
    var d = (0.26 + dist * 0.0011 + h * 0.0016) * world.route.speed;
    var s = { k: "arc", x0: a.x, y0: a.y, x1: b.x, y1: b.y, h: h * world.route.arc, d: d };
    if (extra) for (var key in extra) s[key] = extra[key];
    return s;
  }

  function buildRoute(ball) {
    var k = L.collectors[ball.basket];
    var slot = k.slots[ball.slot];
    var r = L.r, segs = [];
    var pos = { x: L.launcher.x, y: L.launcher.y - 6 };
    var nRows = L.rows.length;
    for (var row = 0; row < nRows; row++) {
      var pegs = L.rows[row];
      if (!pegs.length) continue;
      var frac = (row + 1) / (nRows + 1);
      var want = lerp(L.launcher.x, slot.x, frac);
      // suspense: early rows wander left or right, later rows converge on the basket
      if (row < nRows - 1) want += rand(-1, 1) * L.sx * 1.3 * (1 - frac);
      var reach = Math.max(L.sx * 1.7, Math.abs(slot.x - pos.x) / Math.max(1, nRows - row) + L.sx);
      var best = null, bd = 1e9;
      for (var i = 0; i < pegs.length; i++) {
        var dx = Math.abs(pegs[i].x - want);
        if (Math.abs(pegs[i].x - pos.x) > reach) continue;
        if (dx < bd) { bd = dx; best = pegs[i]; }
      }
      if (!best) continue;
      var next = row < nRows - 1 ? want : slot.x;
      var dir = next >= best.x ? 1 : -1;
      var hit = { x: best.x - dir * best.r * 0.3, y: best.y - best.r - r * 0.92 };
      var h = row === 0 ? 44 : Math.max(24, (hit.y - pos.y) * 0.45 + rand(12, 26));
      segs.push(arcSeg(pos, hit, h, { peg: best.id }));
      pos = hit;
    }
    var rimY = k.y - r * 1.2;
    var hh = Math.max(24, (Math.max(pos.y, slot.y) - rimY) - Math.abs(slot.y - pos.y) / 2 + 10);
    segs.push(arcSeg(pos, slot, hh, { land: true }));
    var s1 = arcSeg(slot, slot, r * 0.5, { settle: true }); s1.d = 0.2; segs.push(s1);
    var s2 = arcSeg(slot, slot, r * 0.2, { settle: true }); s2.d = 0.13; segs.push(s2);
    return segs;
  }

  function evalSeg(s, t, ball) {
    if (s.k === "arc") {
      var x = lerp(s.x0, s.x1, t), y = lerp(s.y0, s.y1, t) - s.h * 4 * t * (1 - t);
      if (world.route.sway && !s.settle) x += Math.sin(t * Math.PI) * world.route.sway * (ball.idx % 2 ? 1 : -1);
      return { x: x, y: y };
    }
    if (s.k === "fly") { var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; return cubic(s.p0, s.p1, s.p2, s.p3, e); }
    return { x: s.x1, y: s.y1 };
  }

  // ---------- round flow ----------
  function setPhase(p) {
    phase = p;
    dock.setAttribute("data-phase", p);
    stage.setAttribute("data-phase", p);
  }

  function newRound(entering) {
    clearTimers();
    problem = pickProblem();
    balls = [];
    lit = [];
    guide = null;
    misses = 0;
    BDVoice.stop();
    shownScore = 0;
    banner.hidden = true;
    banner.classList.remove("show");
    unlockEl.hidden = true;
    unlockEl.classList.remove("show");
    hintBtn.hidden = true;
    msg.textContent = ASK;
    levelUpBtn.hidden = true;
    setPhase("ready");
    launchBtn.focus({ preventScroll: true });
    if (entering) {
      var intro = [lines[world.id]];
      if (!saidLaunch[world.id]) intro.push({ gap: 250 }, "bd-tap-launch");
      saidLaunch[world.id] = true;
      BDVoice.say(intro, { name: "launch" });
    }
  }

  function launch() {
    if (phase !== "ready") return;
    S.unlock();
    BDVoice.stop();
    var list = [];
    problem.counts.forEach(function (c, bi) { for (var s = 0; s < c; s++) list.push({ basket: bi, slot: s }); });
    shuffle(list);
    balls = list.map(function (b, idx) { return { basket: b.basket, slot: b.slot, marked: false, phase: "wait", alpha: 1, idx: idx }; });
    var kit = S.kit(world.kit);
    if (settings.calm) {
      balls.forEach(function (b) { var s = L.collectors[b.basket].slots[b.slot]; b.x = s.x; b.y = s.y; b.phase = "settled"; b.alpha = 0; });
      setPhase("settling");
      kit.land();
      later(ask, 450);
      return;
    }
    setPhase("flying");
    say("Here they come!");
    // Once per world visit: the same words every round would turn into nagging.
    if (!saidBounce[world.id]) { saidBounce[world.id] = true; BDVoice.say([lines.bounce], { name: "bounce" }); }
    var stagger = world.route.stagger;
    balls.forEach(function (b, n) {
      b.path = buildRoute(b);
      b.launchAt = clock + n * stagger + 0.15;
      b.seg = 0;
      b.x = L.launcher.x; b.y = L.launcher.y;
    });
  }

  function updateBalls() {
    if (phase !== "flying") return;
    var kit = S.kit(world.kit);
    balls.forEach(function (b) {
      if (b.phase === "settled") return;
      if (b.phase === "wait") {
        if (clock < b.launchAt) return;
        b.phase = "move"; b.segStart = b.launchAt; launcherOpen = 1; kit.launch();
      }
      while (b.seg < b.path.length && clock - b.segStart >= b.path[b.seg].d) {
        var s = b.path[b.seg];
        if (s.peg != null) { pegFlash[s.peg] = 1; kit.bounce(L.pegs[s.peg].row * 2 + (s.peg % 3)); }
        if (s.land) kit.land();
        b.segStart += s.d; b.seg++;
      }
      if (b.seg >= b.path.length) {
        var sl = L.collectors[b.basket].slots[b.slot];
        b.x = sl.x; b.y = sl.y; b.phase = "settled";
        return;
      }
      var cur = b.path[b.seg];
      var p = evalSeg(cur, (clock - b.segStart) / cur.d, b);
      b.x = p.x; b.y = p.y;
    });
    if (balls.length && balls.every(function (b) { return b.phase === "settled"; })) {
      setPhase("settling");
      later(ask, 380);
    }
  }

  function ask() {
    if (phase !== "flying" && phase !== "settling") return; // only once per launch
    setPhase("ask");
    tilesEl.innerHTML = "";
    choicesFor(problem).forEach(function (n) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tile";
      b.textContent = String(n);
      b.setAttribute("data-n", String(n));
      b.setAttribute("aria-label", String(n));
      b.addEventListener("click", function () { choose(n, b); });
      tilesEl.appendChild(b);
    });
    msg.textContent = ASK;
    hintBtn.hidden = false;
    say(ASK);
    var script = ["bd-whats-your-score"];
    // early levels: a short reminder of the method, the first two times per level
    reminded[level.id] = (reminded[level.id] || 0) + 1;
    if (level.id <= 2 && reminded[level.id] <= 2) script.push({ gap: 300 }, "bd-look-at-numbers");
    BDVoice.say(script, { name: "ask" });
  }

  function choose(n, el) {
    if (phase !== "ask" || el.classList.contains("tried")) return;
    S.unlock();
    BDVoice.stop();
    if (n === problem.total) {
      el.classList.add("right");
      S.correct();
      payoff();
    } else {
      el.classList.add("tried");
      el.setAttribute("aria-disabled", "true");
      S.gentleMiss();
      misses++;
      msg.textContent = "Not quite! Let\u2019s count together.";
      say("Not quite. Let's count together.");
      // first miss: count with the child but leave the last step to them; second miss: the whole way
      guidedCount(misses >= 2, "bd-not-quite");
    }
  }

  // ---------- the spoken guided count (round 4) ----------
  // Owner 2026-12-06: "add voice to guide pls. need to help children calculate it."
  // Basket by basket, left to right: the basket lights up, the voice says what it is worth and
  // how many balls it holds, then counts on from the running total as each ball pulses and
  // shows the number ("five... ten"), then "So far, ten". The LAST basket is left for the child
  // ("Now you count on to the end!") unless `full` (second miss), which says the score.
  var VALUE_NAMES = { 1: ["one", "ones"], 2: ["two", "twos"], 3: ["three", "threes"], 5: ["five", "fives"], 10: ["ten", "tens"] };
  var BALL_CLIPS = { 1: "bd-one-ball", 2: "bd-two-balls", 3: "bd-three-balls", 4: "bd-four-balls" };
  function usedBaskets() {
    var out = [];
    problem.counts.forEach(function (c, i) { if (c) out.push(i); });
    return out;
  }
  // "2 fives = 10" rather than "2 × 5 = 10": it matches how the voice skip-counts.
  function groupText(n, v, withTotal) {
    var nm = VALUE_NAMES[v] || [String(v), v + "s"];
    return n + " " + (n === 1 ? nm[0] : nm[1]) + (withTotal ? " = " + n * v : "");
  }
  function guidedCount(full, intro) {
    if (phase !== "ask") return;
    BDVoice.stop();
    balls.forEach(function (b) { b.label = null; });
    guide = { basket: -1, bubbles: [] };
    var used = usedBaskets(), running = 0;
    var script = [intro, { gap: 300 }];
    used.forEach(function (bi, k) {
      var last = k === used.length - 1, v = problem.values[bi], n = problem.counts[bi];
      var mine = balls.filter(function (b) { return b.basket === bi; }).sort(function (p, q) { return p.slot - q.slot; });
      var say_total = !last || full;
      script.push({ cue: function () {
        if (!guide) return;
        guide.basket = bi;
        guide.bubbles.forEach(function (x) { x.strong = false; });
        guide.bubbles.push({ bi: bi, text: groupText(n, v, say_total), strong: true });
      } });
      script.push("bd-basket-worth", BDVoice.num(v), { gap: 250 }, BALL_CLIPS[n], { gap: 200 });
      if (say_total) {
        mine.forEach(function (b) {
          running += v;
          var r = running;
          script.push({ cue: function () { b.label = r; b.pop = clock; } }, BDVoice.num(r), { gap: 220 });
        });
        var r2 = running;
        if (!last) script.push({ cue: function () { msg.textContent = "So far: " + r2; } }, "bd-so-far", BDVoice.num(r2), { gap: 450 });
        else script.push({ cue: function () { msg.textContent = "Your score is " + r2 + "!"; } }, "bd-score-is", BDVoice.num(r2));
      } else {
        var r3 = running;
        script.push({ cue: function () {
          msg.textContent = "So far: " + r3 + ". Now you count on!";
          mine.forEach(function (b) { b.pop = clock; b.nudge = true; });
        } }, "bd-you-finish");
      }
    });
    BDVoice.say(script, { name: full ? "count-full" : "count" });
  }
  function helpCount() {
    if (phase !== "ask") return;
    S.unlock();
    say("Let's count together.");
    msg.textContent = "Let\u2019s count together!";
    guidedCount(misses >= 2, "bd-count-together");
  }
  function praiseClip(text) {
    return "bd-praise-" + text.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/^-+|-+$/g, "").replace(/--/g, "-");
  }

  function payoff() {
    setPhase("payoff");
    guide = null;
    BDVoice.stop();
    balls.forEach(function (b) { b.label = null; b.nudge = false; });
    scoreCount.textContent = "0";
    var kit = S.kit(world.kit);
    var order = balls.slice().sort(function (p, q) { return p.basket - q.basket || p.slot - q.slot; });
    var t = clock + 0.35, running = 0;
    order.forEach(function (b) {
      b.marked = false;
      var v = problem.values[b.basket];
      var dt = v >= 5 ? 0.07 : 0.15;
      var tgt = L.targets[Math.min(L.targets.length - 1, running + Math.floor((v - 1) / 2))];
      var fly = settings.calm ? 0.22 : 0.5;
      b.pay = {
        start: t, calm: settings.calm, first: running, value: v, dt: dt, fly: fly,
        f: { k: "fly", p0: { x: b.x, y: b.y }, p1: { x: b.x, y: b.y - L.H * 0.3 }, p2: { x: tgt.x, y: tgt.y + L.H * 0.25 }, p3: { x: tgt.x, y: tgt.y }, d: fly },
        lightsDone: 0
      };
      b.kit = kit;
      running += v;
      t += fly + v * dt + 0.12;
    });
    later(showEquation, (t - clock) * 1000 + 300);
  }

  function updatePayoff() {
    if (phase !== "payoff") return;
    balls.forEach(function (b) {
      var p = b.pay;
      if (!p || p.done) return;
      var t = clock - p.start;
      if (t < 0) return;
      if (t < p.fly) {
        if (p.calm) b.alpha = Math.max(0, 1 - t / p.fly);
        else { var f = evalSeg(p.f, t / p.fly, b); b.x = f.x; b.y = f.y; b.flying = true; b.shrink = 1 - 0.45 * (t / p.fly); }
        return;
      }
      b.alpha = 0;
      var want = Math.min(p.value, Math.floor((t - p.fly) / p.dt) + 1);
      while (p.lightsDone < want) {
        var i = p.first + p.lightsDone;
        lit[i] = clock;
        b.kit.payoff(i);
        p.lightsDone++;
        shownScore = Math.max(shownScore, i + 1);
        scoreCount.textContent = String(shownScore);
      }
      if (p.lightsDone >= p.value) p.done = true;
    });
  }

  function terms() {
    return balls.slice().sort(function (p, q) { return p.basket - q.basket || p.slot - q.slot; })
      .map(function (b) { return problem.values[b.basket]; });
  }
  function grouped() {
    var byVal = {};
    problem.counts.forEach(function (c, i) { if (c) byVal[problem.values[i]] = (byVal[problem.values[i]] || 0) + c; });
    return Object.keys(byVal).map(Number).sort(function (a, b) { return a - b; })
      .map(function (v) { return byVal[v] + "×" + v; }).join(" + ");
  }

  function showEquation() {
    if (phase !== "payoff") return;
    balls.forEach(function (b) { if (b.pay && !b.pay.done) { for (var i = b.pay.lightsDone; i < b.pay.value; i++) lit[b.pay.first + i] = clock; b.pay.done = true; b.alpha = 0; } });
    var T = problem.total;
    shownScore = T; scoreCount.textContent = String(T);
    var ts = terms();
    var plist = PRAISE[world.id] || PRAISE.garden;
    var praise = plist[praiseTurn++ % plist.length];
    banner.innerHTML = '<p class="praise">' + praise + '</p><div class="eq-row">' +
      ts.map(function (v) { return '<span class="eq-part"><b>' + v + '</b></span>'; }).join('<span class="eq-op">+</span>') +
      '<span class="eq-op">=</span><span class="eq-part eq-total"><b>' + T + '</b></span></div>';
    banner.hidden = false;
    void banner.offsetWidth;
    banner.classList.add("show");
    say(praise + " " + ts.join(" plus ") + " makes " + T + "!");
    eqSmall.textContent = grouped() + " = " + T;
    var solved = progress.solved[level.id] = (progress.solved[level.id] || 0) + 1;
    save("solved2", progress.solved);
    var next = level.id + 1;
    var opened = false;
    if (solved >= SOLVES_TO_UNLOCK && next <= LEVELS.length && progress.unlocked < next) {
      progress.unlocked = next; save("unlocked2", next);
      opened = true;
    }
    celebrate(opened ? next : 0);
    // the sum sentence, then the praise line, in the narrator's voice (after the fanfare starts)
    var sentence = [{ gap: 450 }];
    ts.forEach(function (v, i) { if (i) sentence.push("cw-plus"); sentence.push(BDVoice.num(v)); });
    sentence.push("bd-makes", BDVoice.num(T), { gap: 350 }, praiseClip(praise));
    if (opened && next === 2) sentence.unshift(lines.unlock);
    else if (opened) sentence.push({ gap: 300 }, "bd-level-open");
    BDVoice.say(sentence, { name: "sentence" });
    levelUpBtn.hidden = !(next <= progress.unlocked && next <= LEVELS.length);
    $("level-up-label").textContent = "Level " + next;
    setPhase("solved");
    later(function () { banner.classList.remove("show"); }, 3000);
    later(function () { banner.hidden = true; }, 3500);
  }

  // A short, non-blocking celebration on every right answer; a bigger one when a level opens.
  function celebrate(openedLevel) {
    var rcS = stage.getBoundingClientRect();
    var kind = BDFx.celebrate(openedLevel ? "unlock" : null, {
      calm: settings.calm, big: !!openedLevel, world: world.id,
      bottom: rcS.height * 0.62,
      ball: function (c, x, y, r) { world.ball(c, x, y, r, true); }
    });
    S.fanfare(kind, world.id);
    if (openedLevel) {
      $("unlock-label").textContent = "Level " + openedLevel + " is open!";
      unlockEl.hidden = false;
      void unlockEl.offsetWidth;
      unlockEl.classList.add("show");
      say("Level " + openedLevel + " is open!");
      later(function () { unlockEl.classList.remove("show"); }, 2800);
      later(function () { unlockEl.hidden = true; }, 3300);
    }
  }

  // ---------- input on the board ----------
  canvas.addEventListener("pointerdown", function (e) {
    if (phase !== "ask") return;
    var rc = canvas.getBoundingClientRect();
    var p = { x: e.clientX - rc.left, y: e.clientY - rc.top };
    var best = -1, bd = 1e9;
    balls.forEach(function (b, i) {
      var d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < L.r + 10 && d < bd) { bd = d; best = i; }
    });
    if (best < 0) return;
    var now = performance.now();
    if (lastTapBall.i === best && now - lastTapBall.t < 320) return; // a quick double tap is one tap
    lastTapBall = { i: best, t: now };
    var b = balls[best];
    if (BDVoice.state().playing) BDVoice.stop();
    b.marked = !b.marked;
    b.pop = clock;
    var n = balls.filter(function (q) { return q.marked; }).length;
    if (b.marked) S.mark(n - 1); else S.unmark();
  });

  // ---------- render ----------
  var dpr = 1;
  function resize() {
    var rc = stage.getBoundingClientRect();
    var cw = Math.max(300, Math.round(rc.width)), ch = Math.max(300, Math.round(rc.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + "px"; canvas.style.height = ch + "px";
    L = layout(cw, ch, level);
    balls.forEach(function (b) {
      if (b.phase !== "settled" && phase === "flying") b.phase = "settled";
      if (!b.pay) { var s = L.collectors[b.basket].slots[b.slot]; b.x = s.x; b.y = s.y; }
    });
  }

  function draw() {
    var c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var calm = settings.calm;
    drawBackground(c, world, L, clock, calm);
    L.meterRows.forEach(function (g) { world.garland(c, { garland: g }); });
    L.targets.forEach(function (t, i) {
      var on = lit[i] != null;
      world.target(c, t.x, t.y, L.targetSize, on, on ? clock - lit[i] : 0, "");
    });
    world.launcher(c, L, launcherOpen);
    L.pegs.forEach(function (p) { world.peg(c, p, pegFlash[p.id] || 0); });
    var guideOn = guide && phase === "ask";
    L.collectors.forEach(function (k) {
      world.collector(c, k, guideOn && guide.basket === k.index);
      for (var i = 0; i < CAP; i++) world.slotDimple(c, k.slots[i].x, k.slots[i].y, L.r);
    });
    var order = balls.slice().sort(function (p, q) { return (p.phase === "settled" ? 0 : 1) - (q.phase === "settled" ? 0 : 1); });
    order.forEach(function (b) {
      if (b.phase === "wait" || b.alpha <= 0) return;
      c.save();
      c.globalAlpha = b.alpha;
      var rr = L.r * (b.shrink || 1);
      var pop = (!calm && b.pop != null) ? Math.max(0, 1 - (clock - b.pop) / 0.25) : 0;
      world.ball(c, b.x, b.y - (b.marked ? 3 : 0), rr * (1 + pop * 0.15), b.flying);
      if (b.marked) drawMark(c, b.x, b.y - 3, rr);
      if (b.label != null && phase === "ask") drawLabel(c, b.x, b.y - rr * 1.15, rr, b.label);
      else if (b.nudge && phase === "ask" && !calm) {
        c.lineWidth = 3; c.strokeStyle = "rgba(255,247,176," + (0.5 + 0.4 * Math.sin(clock * 6)).toFixed(2) + ")";
        c.beginPath(); c.arc(b.x, b.y, rr + 7, 0, TAU); c.stroke();
      }
      c.restore();
    });
    if (guideOn) guide.bubbles.forEach(function (x) { var k = L.collectors[x.bi]; bubble(c, k.x + k.w / 2, k.y - 20, x.text, x.strong); });
    if ((phase === "payoff" || phase === "solved") && shownScore > 0) drawScore(c);
  }

  function drawMark(c, x, y, r) {
    c.lineWidth = 5; c.strokeStyle = "rgba(30,30,60,0.75)";
    c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke();
    c.lineWidth = 3.5; c.strokeStyle = "#ffffff";
    c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke();
    var bx = x + r * 0.78, by = y - r * 0.78, br = Math.max(9, r * 0.38);
    c.fillStyle = "#2f7d5b"; c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
    c.strokeStyle = "#ffffff"; c.lineWidth = 2.5; c.stroke();
    c.lineWidth = 3; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(bx - br * 0.45, by); c.lineTo(bx - br * 0.1, by + br * 0.38); c.lineTo(bx + br * 0.5, by - br * 0.38); c.stroke();
  }

  function bubble(c, x, y, text, strong) {
    var fs = strong ? 24 : 20;
    c.font = "900 " + fs + "px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
    var w = c.measureText(text).width + 24, h = fs + 18;
    var bx = clamp(x, w / 2 + 6, L.W - w / 2 - 6);
    c.fillStyle = strong ? "#fff7c2" : "rgba(255,250,240,0.92)";
    W.helpers.rr(c, bx - w / 2, y - h, w, h, h / 2); c.fill();
    c.lineWidth = strong ? 4 : 2.5; c.strokeStyle = strong ? "#c0561e" : "rgba(80,60,40,0.6)"; c.stroke();
    c.beginPath(); c.moveTo(x - 9, y - 1); c.lineTo(x, y + 10); c.lineTo(x + 9, y - 1); c.closePath(); c.fill();
    c.fillStyle = "#3b2a1f"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, bx, y - h / 2 + 1);
  }
  // the running count shown on a ball while the voice says it
  function drawLabel(c, x, y, r, n) {
    var br = Math.max(13, r * 0.62);
    c.fillStyle = "#fff7c2"; c.beginPath(); c.arc(x, y, br, 0, TAU); c.fill();
    c.lineWidth = 3; c.strokeStyle = "#c0561e"; c.stroke();
    c.fillStyle = "#3b2a1f"; c.font = "900 " + Math.round(br * 1.15) + "px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(n), x, y + 1);
  }

  function drawScore(c) {
    var t = L.targets[0], row = L.meterRows[0];
    var x = row.x1 + 30, y = t.y;
    if (x > L.W - 24) return;
    c.font = "900 30px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = 5; c.strokeStyle = "rgba(30,20,50,0.7)";
    c.strokeText(String(shownScore), x, y); c.fillStyle = "#fff4b0"; c.fillText(String(shownScore), x, y);
  }

  function frame(ts) {
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    clock += dt;
    if (phase !== "menu") {
      updateBalls();
      updatePayoff();
      launcherOpen = Math.max(0, launcherOpen - dt * 2.5);
      for (var k in pegFlash) { pegFlash[k] -= dt * 3; if (pegFlash[k] <= 0) delete pegFlash[k]; }
      balls.forEach(function (b) { if (phase !== "payoff" && phase !== "solved" && b.alpha < 1) b.alpha = Math.min(1, b.alpha + dt * 5); });
      draw();
    }
    requestAnimationFrame(frame);
  }

  // ---------- screens ----------
  function setLevel(n) {
    progress.level = n; save("level2", n);
    level = LEVELS[n - 1];
  }
  function startWorld(id) {
    world = W.byId[id] || W.byId.garden;
    level = LEVELS[progress.level - 1];
    document.body.setAttribute("data-world", world.id);
    document.body.classList.add("in-game");
    menu.hidden = true;
    game.hidden = false;
    $("leave-app").hidden = true;
    $("to-menu").hidden = false;
    $("world-name").textContent = world.name;
    resize();
    newRound(true);
  }
  function toMenu() {
    clearTimers();
    BDVoice.stop();
    setPhase("menu");
    game.hidden = true;
    menu.hidden = false;
    $("leave-app").hidden = false;
    $("to-menu").hidden = true;
    document.body.removeAttribute("data-world");
    document.body.classList.remove("in-game");
    renderLevels();
    renderPreviews();
  }

  function renderLevels() {
    levelsEl.innerHTML = "";
    LEVELS.forEach(function (lv) {
      var open = lv.id <= progress.unlocked;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "level";
      b.setAttribute("data-level", String(lv.id));
      b.setAttribute("aria-pressed", String(lv.id === progress.level));
      var vals = [];
      lv.values.forEach(function (v) { if (vals.indexOf(v) < 0) vals.push(v); });
      vals.sort(function (a, c2) { return a - c2; });
      b.innerHTML = '<span class="lv-name">' + (open ? "Level " + lv.id : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>') + '</span>' +
        '<span class="lv-vals">' + vals.map(function (v) { return "<i>" + v + "</i>"; }).join("") + "</span>";
      b.setAttribute("aria-label", "Level " + lv.id + ", baskets worth " + vals.join(", ") + (open ? "" : ", locked"));
      if (!open) { b.disabled = true; b.classList.add("locked"); }
      b.addEventListener("click", function () { if (!open) return; setLevel(lv.id); S.tap(); renderLevels(); renderPreviews(); });
      levelsEl.appendChild(b);
    });
  }

  function renderPreviews() {
    var lv = LEVELS[progress.level - 1];
    W.list.forEach(function (w) {
      var cv = document.querySelector('canvas[data-preview="' + w.id + '"]');
      if (!cv) return;
      var pw = 900, ph = 560;
      var rc = cv.getBoundingClientRect();
      var cssW = Math.max(200, rc.width || 300), cssH = cssW * ph / pw;
      var d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(cssW * d); cv.height = Math.round(cssH * d);
      var c = cv.getContext("2d");
      c.setTransform(d * cssW / pw, 0, 0, d * cssW / pw, 0, 0);
      var pl = layout(pw, ph, lv);
      drawBackground(c, w, pl, 0, true);
      pl.meterRows.forEach(function (g) { w.garland(c, { garland: g }); });
      pl.targets.forEach(function (t, i) { w.target(c, t.x, t.y, pl.targetSize, i < Math.round(pl.targets.length * 0.6), 1, ""); });
      w.launcher(c, pl, 0.5);
      pl.pegs.forEach(function (p, i) { w.peg(c, p, i % 7 === 2 ? 0.8 : 0); });
      pl.collectors.forEach(function (k, gi) {
        w.collector(c, k, false);
        for (var i = 0; i < CAP; i++) w.slotDimple(c, k.slots[i].x, k.slots[i].y, pl.r);
        for (i = 0; i < [1, 2, 1, 0, 1][gi % 5]; i++) w.ball(c, k.slots[i].x, k.slots[i].y, pl.r, false);
      });
    });
  }

  function syncToggles() {
    var sb = $("sound-btn"), cb = $("calm-btn");
    sb.setAttribute("aria-pressed", String(settings.sound));
    sb.setAttribute("aria-label", settings.sound ? "Sound on" : "Sound off");
    sb.classList.toggle("off", !settings.sound);
    cb.setAttribute("aria-pressed", String(settings.calm));
    cb.setAttribute("aria-label", settings.calm ? "Calm motion on" : "Calm motion off");
    cb.classList.toggle("on", settings.calm);
    document.body.classList.toggle("calm", settings.calm);
  }

  // ---------- wiring ----------
  document.querySelectorAll("[data-world-pick]").forEach(function (b) {
    b.addEventListener("click", function () { S.unlock(); S.tap(); startWorld(b.getAttribute("data-world-pick")); });
  });
  function speakMenu() {
    S.unlock();
    BDVoice.say([lines.menu], { name: "menu" });
  }
  document.querySelector(".hero .sub").addEventListener("click", speakMenu);
  $("to-menu").addEventListener("click", function () { S.tap(); toMenu(); speakMenu(); });
  launchBtn.addEventListener("click", launch);
  againBtn.addEventListener("click", function () { S.tap(); newRound(); });
  levelUpBtn.addEventListener("click", function () {
    var next = Math.min(LEVELS.length, level.id + 1);
    if (next > progress.unlocked) return;
    setLevel(next); S.tap(); resize(); newRound();
  });
  hintBtn.addEventListener("click", helpCount);
  $("sound-btn").addEventListener("click", function () {
    settings.sound = !settings.sound;
    S.setEnabled(settings.sound);
    if (settings.sound) { S.unlock(); S.tap(); } else BDVoice.stop();
    syncToggles();
  });
  $("calm-btn").addEventListener("click", function () { settings.calm = !settings.calm; save("calm", settings.calm); S.tap(); syncToggles(); });
  window.addEventListener("resize", function () { if (phase !== "menu") resize(); else renderPreviews(); });

  loadBackgrounds();
  BDVoice.load(Object.keys(lines).map(function (key) { return lines[key]; }));
  syncToggles();
  renderLevels();
  renderPreviews();
  requestAnimationFrame(frame);

  // ---------- test hook (read-only state + forced problems; used by tools/test-play.mjs) ----------
  window.BD_TEST = {
    LEVELS: LEVELS,
    queue: function (counts) { queued.push(counts); },
    state: function () {
      var inK = L ? L.collectors.map(function () { return 0; }) : [];
      balls.forEach(function (b) {
        if (b.alpha <= 0) return;
        L.collectors.forEach(function (k, gi) {
          if (b.x > k.inner.x && b.x < k.inner.x + k.inner.w && b.y > k.inner.y && b.y < k.inner.y + k.inner.h) inK[gi]++;
        });
      });
      var overlap = false;
      for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) {
        if (balls[i].alpha > 0 && balls[j].alpha > 0 && Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y) < L.r * 2) overlap = true;
      }
      return {
        phase: phase, world: world.id, level: level.id, unlocked: progress.unlocked, calm: settings.calm,
        problem: problem, inBaskets: inK, overlap: overlap,
        lit: lit.filter(function (x) { return x != null; }).length,
        meter: L ? L.targets.length : 0,
        choices: Array.prototype.map.call(tilesEl.querySelectorAll(".tile"), function (t) { return Number(t.getAttribute("data-n")); }),
        question: msg.textContent,
        fx: BDFx.state(),
        voice: BDVoice.state(),
        labels: balls.map(function (b) { return b.label == null ? null : b.label; }),
        guideBubbles: guide ? guide.bubbles.map(function (x) { return x.text; }) : [],
        praise: (banner.querySelector(".praise") || {}).textContent || "",
        unlockShown: !unlockEl.hidden,
        bgReady: W.list.map(function (w) { return bgReady(w.id, "landscape") && bgReady(w.id, "portrait"); }),
        orient: L ? (L.W >= L.H ? "landscape" : "portrait") : null,
        r: L && L.r,
        balls: balls.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), k: b.basket, s: b.slot, m: b.marked, l: b.label == null ? null : b.label }; })
      };
    }
  };
})();
