/*
 * Bounce & Count — prototype (2026-12-05). Owner note: "Ball Drop - Add the Groups".
 *
 * Loop: tap Launch -> balls take short bouncy routes into two collectors -> "How many
 * altogether?" with three tiles (correct and its neighbours) -> correct: the balls go
 * through the gate and light that many lanterns, then "a + b = c"; miss: the balls stay,
 * gentle feedback, and an optional hint outlines one group at a time.
 *
 * Deliberately absent: timers, lives, scores, streaks, random prizes, jackpots.
 * Routes are scripted arcs (not a physics engine), so a ball can never get stuck and
 * every launch ends in exactly the problem that was chosen.
 */
(function () {
  "use strict";
  var W = window.BDWorlds;
  var S = window.BDSound;
  var TAU = Math.PI * 2;

  // ---------- settings (per-viewer conveniences only) ----------
  function load(k, d) { try { var v = localStorage.getItem("bd." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem("bd." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  var prefersCalm = false;
  try { prefersCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { /* old browser */ }
  var settings = { sound: load("sound", true), calm: load("calm", prefersCalm), level: load("level", 1) };
  S.setEnabled(settings.sound);

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var menu = $("menu"), game = $("game"), canvas = $("board"), ctx = canvas.getContext("2d");
  var stage = $("stage"), dock = $("dock"), banner = $("banner"), live = $("live");
  var tilesEl = $("tiles"), hintBtn = $("hint"), launchBtn = $("launch"), againBtn = $("again"), levelUpBtn = $("level-up");
  var eqSmall = $("eq-small"), msg = $("question");
  var ASK = "How many altogether?";

  // ---------- state ----------
  var world = W.byId.garden;
  var L = null;                 // layout
  var balls = [];
  var pegFlash = {};
  var phase = "menu";           // ready | flying | ask | payoff | solved
  var problem = null;
  var queued = [];              // test hook: forced problems
  var recent = [];
  var solvedAtLevel = { 1: 0, 2: 0 };
  var hintStep = 0;
  var lit = [];                 // lantern lit times
  var launcherOpen = 0, gateOpen = 0, gateTarget = 0;
  var clock = 0, lastTs = 0;
  var lastTapBall = { i: -1, t: 0 };
  var timers = [];

  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function say(text) { live.textContent = ""; setTimeout(function () { live.textContent = text; }, 30); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ---------- problems ----------
  function pickProblem() {
    if (queued.length) return queued.shift();
    var lv = settings.level, opts = [];
    for (var a = 1; a <= 9; a++) for (var b = 1; b <= 9; b++) {
      var s = a + b;
      if (lv === 1 ? (s >= 2 && s <= 5) : (s >= 6 && s <= 10)) opts.push({ a: a, b: b });
    }
    var fresh = opts.filter(function (p) { return !recent.some(function (r) { return r.a === p.a && r.b === p.b; }); });
    var p = (fresh.length ? fresh : opts)[Math.floor(Math.random() * (fresh.length || opts.length))];
    recent.push(p); if (recent.length > 4) recent.shift();
    return p;
  }
  function choicesFor(c) {
    var max = settings.level === 1 ? 5 : 10;
    var starts = [c - 2, c - 1, c].filter(function (s) { return s >= 1 && s + 2 <= max + 1; });
    var s = starts[Math.floor(Math.random() * starts.length)];
    return [s, s + 1, s + 2];
  }

  // ---------- layout ----------
  function layout(cw, ch) {
    var o = { W: cw, H: ch };
    var gateW = clamp(cw * 0.12, 76, 130);
    var colW = Math.min(cw * 0.4, 430);
    if (2 * colW + gateW + 40 > cw) colW = (cw - gateW - 40) / 2;
    var innerW = colW - 28;
    var r = Math.min(30, (innerW - 16) / (10 + 4 * 0.36), ch * 0.045);
    r = Math.max(16, r);
    var gap = r * 0.36;
    innerW = 10 * r + 4 * gap + 16;
    var innerH = 4 * r + gap + 16;
    colW = innerW + 28;
    var colH = innerH + 18;
    var bottom = ch - 14;
    o.r = r; o.gap = gap;
    o.collectorTop = bottom - colH;
    o.groundY = o.collectorTop - 22;
    var off = gateW / 2 + colW / 2 + 14;
    o.collectors = [-1, 1].map(function (side) {
      var cx = cw / 2 + side * off;
      var k = { side: side, x: cx - colW / 2, y: o.collectorTop, w: colW, h: colH };
      k.inner = { x: cx - innerW / 2, y: o.collectorTop + 8, w: innerW, h: innerH };
      k.slots = [];
      for (var i = 0; i < 10; i++) {
        var row = Math.floor(i / 5), col = i % 5;
        k.slots.push({
          x: k.inner.x + 8 + r + col * (2 * r + gap),
          y: k.inner.y + k.inner.h - 8 - r - row * (2 * r + gap)
        });
      }
      return k;
    });
    var gh = colH * 1.08;
    o.gate = { x: cw / 2, w: gateW * 0.92, h: gh, y: bottom - gh };

    // payoff targets: two strings of five either side of the launcher (a five-and-five frame)
    var halfGap = clamp(cw * 0.07, 52, 80);
    var spanL = cw / 2 - halfGap - 96;
    var s = clamp(spanL / 5 * 0.62, 20, 38);
    o.targetSize = s;
    o.garlands = [
      { x0: 96, x1: cw / 2 - halfGap, y0: 20, sag: 12 },
      { x0: cw / 2 + halfGap, x1: cw - 96, y0: 20, sag: 12 }
    ];
    o.targets = [];
    o.garlands.forEach(function (g) {
      for (var i = 0; i < 5; i++) {
        var t = (i + 0.5) / 5;
        var mx = (g.x0 + g.x1) / 2, my = g.y0 + g.sag * 2;
        var x = (1 - t) * (1 - t) * g.x0 + 2 * (1 - t) * t * mx + t * t * g.x1;
        var y = (1 - t) * (1 - t) * g.y0 + 2 * (1 - t) * t * my + t * t * g.y0;
        o.targets.push({ x: x, y: y + s * 0.95 });
      }
    });
    var targetsBottom = 20 + 12 + s * 1.95;
    o.launcher = { x: cw / 2, y: Math.max(78, targetsBottom - 18), s: clamp(s * 0.95, 24, 36) };

    // peg field
    o.pegTop = Math.max(o.launcher.y + 50, targetsBottom + 34);
    o.pegBottom = o.collectorTop - 2 * r - 26;
    var span = Math.max(60, o.pegBottom - o.pegTop);
    var rows = clamp(Math.round(span / 72) + 1, 3, 6);
    var pr = clamp(r * 0.42, 8, 13);
    var sx = clamp(cw * 0.085, 58, 92);
    o.pegR = pr;

    // ramps: outer-high to inner-low, ending above each collector
    o.ramps = o.collectors.map(function (k) {
      var side = k.side, cx = k.x + k.w / 2;
      var p0 = { x: cx + side * k.w * 0.44, y: o.pegBottom + 6 - Math.min(span * 0.62, k.w * 0.6) };
      var p2 = { x: cx + side * k.w * 0.02, y: o.pegBottom + 6 };
      var p1 = { x: lerp(p0.x, p2.x, 0.5), y: p2.y + 4 };
      return { side: side, p0: p0, p1: p1, p2: p2, r: r };
    });
    function nearRamp(x, y) {
      for (var i = 0; i < o.ramps.length; i++) {
        var rp = o.ramps[i];
        for (var t = 0; t <= 1; t += 0.1) {
          var q = quad(rp.p0, rp.p1, rp.p2, t);
          if (Math.hypot(q.x - x, q.y - y) < pr + r * 2.3) return true;
        }
      }
      return false;
    }
    o.pegs = [];
    o.rows = [];
    for (var k2 = 0; k2 < rows; k2++) {
      var y = rows === 1 ? o.pegTop : lerp(o.pegTop, o.pegBottom, k2 / (rows - 1));
      var rowPegs = [];
      var offx = (k2 % 2) ? sx / 2 : 0;
      for (var j = -8; j <= 8; j++) {
        var x2 = cw / 2 + offx + j * sx;
        if (x2 < cw * 0.07 || x2 > cw * 0.93) continue;
        if (k2 === 0 && Math.abs(x2 - cw / 2) < 4) continue; // keep the launcher mouth clear
        if (nearRamp(x2, y)) continue;
        var p = { x: x2, y: y, r: pr, row: k2, id: o.pegs.length };
        o.pegs.push(p); rowPegs.push(p);
      }
      o.rows.push(rowPegs);
    }
    o.inCountZone = function (x, y, pad) {
      return o.collectors.some(function (k) { return x > k.x - pad && x < k.x + k.w + pad && y > k.y - pad - 14 && y < k.y + k.h + pad; });
    };
    o.garland = o.garlands[0];
    return o;
  }

  function quad(p0, p1, p2, t) {
    var u = 1 - t;
    return { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y };
  }
  function cubic(p0, p1, p2, p3, t) {
    var u = 1 - t;
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y
    };
  }

  // ---------- routes ----------
  function arcSeg(a, b, h, extra) {
    var dist = Math.hypot(b.x - a.x, b.y - a.y);
    var d = (0.26 + dist * 0.0011 + h * 0.0016) * world.route.speed;
    var s = { k: "arc", x0: a.x, y0: a.y, x1: b.x, y1: b.y, h: h * world.route.arc, d: d };
    if (extra) for (var key in extra) s[key] = extra[key];
    return s;
  }

  function buildRoute(ball) {
    var k = L.collectors[ball.group];
    var slot = k.slots[ball.slot];
    var side = k.side;
    var r = L.r;
    var segs = [];
    var useRamp = Math.random() < 0.45;
    var ramp = L.ramps[ball.group];
    var aimX = useRamp ? ramp.p0.x : slot.x;
    var pos = { x: L.launcher.x, y: L.launcher.y - L.launcher.s * 0.3 };
    var nRows = L.rows.length;
    var hits = 0;
    for (var row = 0; row < nRows; row++) {
      var pegs = L.rows[row];
      if (!pegs.length) continue;
      if (row > 0 && row < nRows - 1 && hits >= 2 && Math.random() < 0.3) continue; // sometimes skip a row
      var frac = (row + 1) / (nRows + (useRamp ? 0.6 : 1));
      var want = lerp(L.launcher.x, aimX, frac) + rand(-0.35, 0.35) * Math.abs(aimX - L.launcher.x) / nRows;
      if (row === 0) want = L.launcher.x + side * rand(10, 50);
      var best = null, bd = 1e9;
      for (var i = 0; i < pegs.length; i++) {
        var dx = pegs[i].x - want;
        // never travel back toward the middle once heading out
        if (row > 0 && (pegs[i].x - pos.x) * side < -L.pegR * 2) continue;
        if (Math.abs(dx) < bd) { bd = Math.abs(dx); best = pegs[i]; }
      }
      if (!best) continue;
      var hit = { x: best.x - side * best.r * 0.25, y: best.y - best.r - r * 0.92 };
      var h = row === 0 ? 46 : Math.max(26, (hit.y - pos.y) * 0.45 + rand(12, 26));
      segs.push(arcSeg(pos, hit, h, { peg: best.id }));
      pos = hit;
      hits++;
    }
    if (useRamp) {
      var top = { x: ramp.p0.x, y: ramp.p0.y };
      segs.push(arcSeg(pos, top, Math.max(30, (top.y - pos.y) * 0.4 + 20), { ramp: true }));
      segs.push({ k: "curve", p0: ramp.p0, p1: ramp.p1, p2: ramp.p2, d: 0.5 * world.route.speed, sway: false });
      pos = { x: ramp.p2.x, y: ramp.p2.y };
    }
    // into the collector: make sure the arc clears the rim
    var rimY = k.y - r * 1.4;
    var hh = Math.max(24, (Math.max(pos.y, slot.y) - rimY) - (Math.abs(slot.y - pos.y) / 2) + 10);
    segs.push(arcSeg(pos, slot, hh, { land: true }));
    segs.push(arcSeg(slot, slot, r * 0.55, { settle: true, d0: 0.2 }));
    segs.push(arcSeg(slot, slot, r * 0.2, { settle: true, d0: 0.13 }));
    segs.forEach(function (s) { if (s.d0) s.d = s.d0; });
    return segs;
  }

  function evalSeg(s, t, ball) {
    if (s.k === "arc") {
      var x = lerp(s.x0, s.x1, t), y = lerp(s.y0, s.y1, t) - s.h * 4 * t * (1 - t);
      if (world.route.sway && !s.settle) x += Math.sin(t * Math.PI) * world.route.sway * (ball.group ? 1 : -1);
      return { x: x, y: y };
    }
    if (s.k === "curve") return quad(s.p0, s.p1, s.p2, Math.pow(t, 1.4));
    if (s.k === "fly") { var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; return cubic(s.p0, s.p1, s.p2, s.p3, e); }
    return { x: s.x1, y: s.y1 };
  }

  // ---------- round flow ----------
  function setPhase(p) {
    phase = p;
    dock.setAttribute("data-phase", p);
    stage.setAttribute("data-phase", p);
  }

  function newRound() {
    clearTimers();
    problem = pickProblem();
    balls = [];
    lit = [];
    hintStep = 0;
    gateTarget = 0;
    banner.hidden = true;
    banner.classList.remove("show");
    hintBtn.hidden = true;
    msg.textContent = ASK;
    setPhase("ready");
    launchBtn.focus({ preventScroll: true });
  }

  function launch() {
    if (phase !== "ready") return;
    S.unlock();
    var groups = [];
    for (var i = 0; i < problem.a; i++) groups.push(0);
    for (i = 0; i < problem.b; i++) groups.push(1);
    shuffle(groups);
    var used = [0, 0];
    balls = groups.map(function (g, idx) {
      var b = { group: g, slot: used[g]++, marked: false, phase: "wait", alpha: 1, idx: idx };
      return b;
    });
    var kit = S.kit(world.kit);
    if (settings.calm) {
      balls.forEach(function (b) { var s = L.collectors[b.group].slots[b.slot]; b.x = s.x; b.y = s.y; b.phase = "settled"; b.alpha = 0; });
      setPhase("settling");
      kit.land();
      later(ask, 450);
      return;
    }
    setPhase("flying");
    say("Here they come!");
    var stagger = world.route.stagger * 1000;
    balls.forEach(function (b, n) {
      b.path = buildRoute(b);
      b.launchAt = clock + n * stagger / 1000 + 0.15;
      b.seg = 0;
      b.x = L.launcher.x; b.y = L.launcher.y;
    });
  }

  function updateBalls(dt) {
    if (phase !== "flying") return;
    var kit = S.kit(world.kit);
    var allDone = true;
    balls.forEach(function (b) {
      if (b.phase === "settled") return;
      allDone = false;
      if (b.phase === "wait") {
        if (clock < b.launchAt) return;
        b.phase = "move"; b.segStart = b.launchAt; launcherOpen = 1; kit.launch();
      }
      while (b.seg < b.path.length && clock - b.segStart >= b.path[b.seg].d) {
        var s = b.path[b.seg];
        if (s.peg != null) { pegFlash[s.peg] = 1; kit.bounce(L.pegs[s.peg].row * 2 + (s.peg % 3)); }
        if (s.ramp) kit.roll();
        if (s.land) kit.land();
        b.segStart += s.d; b.seg++;
      }
      if (b.seg >= b.path.length) {
        var sl = L.collectors[b.group].slots[b.slot];
        b.x = sl.x; b.y = sl.y; b.phase = "settled";
        return;
      }
      var cur = b.path[b.seg];
      var p = evalSeg(cur, (clock - b.segStart) / cur.d, b);
      b.x = p.x; b.y = p.y;
    });
    if (allDone && balls.length && balls.every(function (b) { return b.phase === "settled"; })) {
      setPhase("settling");
      later(ask, 380);
    }
  }

  function ask() {
    if (phase !== "flying" && phase !== "settling") return; // only once per launch
    setPhase("ask");
    var c = problem.a + problem.b;
    tilesEl.innerHTML = "";
    choicesFor(c).forEach(function (n) {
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
    say(ASK);
  }

  function choose(n, el) {
    if (phase !== "ask" || el.classList.contains("tried")) return;
    S.unlock();
    var c = problem.a + problem.b;
    if (n === c) {
      el.classList.add("right");
      S.correct();
      payoff();
    } else {
      el.classList.add("tried");
      el.setAttribute("aria-disabled", "true");
      S.gentleMiss();
      msg.textContent = "Let’s count again! How many?";
      hintBtn.hidden = false;
      say("Not yet. Let's count again. You can tap the balls, or ask for a hint.");
    }
  }

  function showHint() {
    if (phase !== "ask") return;
    S.hint();
    hintStep = hintStep === 1 ? 2 : 1;
    msg.textContent = hintStep === 1 ? "Count this group first…" : "…then keep counting these!";
    say(hintStep === 1 ? "Count the first group." : "Now keep counting the second group.");
  }

  function payoff() {
    setPhase("payoff");
    hintStep = 0;
    var kit = S.kit(world.kit);
    var order = balls.slice().sort(function (p, q) { return p.group - q.group || p.slot - q.slot; });
    gateTarget = 1;
    var step = settings.calm ? 0.34 : 0.3;
    order.forEach(function (b, i) {
      b.marked = false;
      var start = clock + 0.35 + i * step;
      if (settings.calm) {
        b.pay = { start: start, calm: true, target: i };
      } else {
        var gx = L.gate.x, gy = L.gate.y + L.gate.h * 0.5;
        var tg = L.targets[i];
        b.pay = {
          start: start, target: i,
          a: arcSeg({ x: b.x, y: b.y }, { x: gx, y: gy }, 60),
          f: { k: "fly", p0: { x: gx, y: gy }, p1: { x: gx, y: gy - L.H * 0.35 }, p2: { x: tg.x, y: tg.y + L.H * 0.25 }, p3: { x: tg.x, y: tg.y }, d: 0.7 }
        };
        b.pay.a.d = 0.42;
      }
    });
    var total = order.length;
    var endAt = 0.35 + (total - 1) * step + (settings.calm ? 0.2 : 1.2);
    later(function () { kitDone(); }, endAt * 1000 + 200);
    function kitDone() { showEquation(); }
    balls.forEach(function (b) { b.kit = kit; });
  }

  function updatePayoff() {
    if (phase !== "payoff" && phase !== "solved") return;
    balls.forEach(function (b) {
      var p = b.pay;
      if (!p || p.done) return;
      var t = clock - p.start;
      if (t < 0) return;
      if (p.calm) {
        b.alpha = Math.max(0, 1 - t / 0.25);
        if (t >= 0.25) { p.done = true; lightTarget(p.target, b.kit); }
        return;
      }
      if (t < p.a.d) { var q = evalSeg(p.a, t / p.a.d, b); b.x = q.x; b.y = q.y; b.flying = true; return; }
      t -= p.a.d;
      if (t < p.f.d) { var f = evalSeg(p.f, t / p.f.d, b); b.x = f.x; b.y = f.y; b.shrink = 1 - 0.45 * (t / p.f.d); return; }
      p.done = true; b.alpha = 0; lightTarget(p.target, b.kit);
    });
  }

  function lightTarget(i, kit) {
    lit[i] = clock;
    (kit || S.kit(world.kit)).payoff(i);
  }

  function showEquation() {
    if (phase !== "payoff") return;
    var a = problem.a, b = problem.b, c = a + b;
    var marks = world.groups.map(function (g) { return g.mark; });
    banner.innerHTML =
      '<span class="eq-part">' + icon(marks[0]) + '<b>' + a + '</b></span>' +
      '<span class="eq-op">+</span>' +
      '<span class="eq-part">' + icon(marks[1]) + '<b>' + b + '</b></span>' +
      '<span class="eq-op">=</span>' +
      '<span class="eq-part eq-total"><b>' + c + '</b></span>';
    banner.hidden = false;
    // reflow so the transition runs
    void banner.offsetWidth;
    banner.classList.add("show");
    say(a + " plus " + b + " makes " + c + "!");
    eqSmall.textContent = a + " + " + b + " = " + c;
    solvedAtLevel[settings.level]++;
    levelUpBtn.hidden = !(settings.level === 1 && solvedAtLevel[1] >= 4);
    setPhase("solved");
    later(function () { banner.classList.remove("show"); }, 2800);
    later(function () { banner.hidden = true; }, 3300);
  }

  function icon(mark) {
    if (mark === "star") return '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0,-10 2.9,-4 9.5,-3.1 4.7,1.5 5.9,8.1 0,5 -5.9,8.1 -4.7,1.5 -9.5,-3.1 -2.9,-4Z" fill="currentColor"/></svg>';
    if (mark === "leaf") return '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-9,7 C-8,-4 0,-9 9,-9 C9,1 3,8 -9,7Z" fill="currentColor"/></svg>';
    return '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0,0 m0,-1 a1,1 0 1,1 -1,2 a3,3 0 1,1 4,-3 a5,5 0 1,1 -7,5 a7.5,7.5 0 1,1 11,-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  }

  // ---------- input on the board ----------
  function boardPoint(e) {
    var rc = canvas.getBoundingClientRect();
    return { x: e.clientX - rc.left, y: e.clientY - rc.top };
  }
  canvas.addEventListener("pointerdown", function (e) {
    if (phase !== "ask") return;
    var p = boardPoint(e);
    var best = -1, bd = 1e9;
    balls.forEach(function (b, i) {
      var d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < L.r + 12 && d < bd) { bd = d; best = i; }
    });
    if (best < 0) return;
    var now = performance.now();
    if (lastTapBall.i === best && now - lastTapBall.t < 320) return; // a quick double tap is one tap
    lastTapBall = { i: best, t: now };
    var b = balls[best];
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
    L = layout(cw, ch);
    // keep settled balls in their slots on rotate; a ball mid-flight just lands
    balls.forEach(function (b) {
      if (b.phase !== "settled" && phase === "flying") { b.phase = "settled"; }
      if (!b.pay || !b.pay.done) { var s = L.collectors[b.group].slots[b.slot]; b.x = s.x; b.y = s.y; }
    });
    if (phase === "payoff") balls.forEach(function (b) { if (b.pay) { b.pay.done = true; b.alpha = 0; lit[b.pay.target] = clock - 1; } });
  }

  function draw() {
    var c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var calm = settings.calm;
    world.background(c, L, clock, calm);
    // payoff strings
    L.garlands.forEach(function (g) { world.garland(c, { garland: g }); });
    L.targets.forEach(function (t, i) {
      var on = lit[i] != null;
      world.target(c, t.x, t.y, L.targetSize, on, on ? clock - lit[i] : 0, on && (phase === "solved" || phase === "payoff") ? String(i + 1) : "");
    });
    world.launcher(c, L, launcherOpen);
    L.ramps.forEach(function (rp) { world.ramp(c, rp); });
    L.pegs.forEach(function (p) { world.peg(c, p, pegFlash[p.id] || 0); });
    world.gate(c, L.gate, gateOpen);
    L.collectors.forEach(function (k, gi) {
      world.collector(c, k, false);
      var count = phase === "ready" ? 0 : (gi === 0 ? problem.a : problem.b);
      for (var i = 0; i < 10; i++) world.slotDimple(c, k.slots[i].x, k.slots[i].y, L.r);
      void count;
    });
    // hint outline: one group at a time
    if (hintStep && phase === "ask") drawHint(c, hintStep - 1);
    // balls: settled first, flying on top
    var order = balls.slice().sort(function (p, q) { return (p.phase === "settled" ? 0 : 1) - (q.phase === "settled" ? 0 : 1); });
    order.forEach(function (b) {
      if (b.phase === "wait" || b.alpha <= 0) return;
      c.save();
      c.globalAlpha = b.alpha;
      var rr = L.r * (b.shrink || 1);
      var pop = b.pop != null ? Math.max(0, 1 - (clock - b.pop) / 0.25) : 0;
      if (calm) pop = 0;
      var dim = hintStep && phase === "ask" && b.group !== hintStep - 1;
      if (dim) c.globalAlpha *= 0.4;
      world.ball(c, b.x, b.y - (b.marked ? 3 : 0), rr * (1 + pop * 0.15), b.group, b.flying);
      if (b.marked) drawMark(c, b.x, b.y - 3, rr);
      c.restore();
    });
  }

  function drawMark(c, x, y, r) {
    c.lineWidth = 5; c.strokeStyle = "rgba(30,30,60,0.75)";
    c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke();
    c.lineWidth = 3.5; c.strokeStyle = "#ffffff";
    c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke();
    // check badge
    var bx = x + r * 0.78, by = y - r * 0.78, br = Math.max(9, r * 0.38);
    c.fillStyle = "#2f7d5b"; c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
    c.strokeStyle = "#ffffff"; c.lineWidth = 2.5; c.stroke();
    c.lineWidth = 3; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(bx - br * 0.45, by); c.lineTo(bx - br * 0.1, by + br * 0.38); c.lineTo(bx + br * 0.5, by - br * 0.38); c.stroke();
  }

  function drawHint(c, g) {
    var mine = balls.filter(function (b) { return b.group === g; });
    if (!mine.length) return;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    mine.forEach(function (b) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x); y1 = Math.max(y1, b.y); });
    var pad = L.r + 10;
    var pulse = settings.calm ? 0 : Math.sin(clock * 4) * 2;
    c.save();
    c.setLineDash([12, 8]);
    c.lineDashOffset = settings.calm ? 0 : -clock * 30;
    c.lineWidth = 7; c.strokeStyle = "rgba(20,20,50,0.6)";
    W.helpers.rr(c, x0 - pad - pulse, y0 - pad - pulse, x1 - x0 + 2 * (pad + pulse), y1 - y0 + 2 * (pad + pulse), 20); c.stroke();
    c.lineWidth = 4.5; c.strokeStyle = "#fff7b0";
    W.helpers.rr(c, x0 - pad - pulse, y0 - pad - pulse, x1 - x0 + 2 * (pad + pulse), y1 - y0 + 2 * (pad + pulse), 20); c.stroke();
    c.restore();
  }

  function frame(ts) {
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    clock += dt;
    if (phase !== "menu") {
      updateBalls(dt);
      updatePayoff();
      launcherOpen = Math.max(0, launcherOpen - dt * 2.5);
      gateOpen += (gateTarget - gateOpen) * Math.min(1, dt * (settings.calm ? 30 : 5));
      for (var k in pegFlash) { pegFlash[k] -= dt * 3; if (pegFlash[k] <= 0) delete pegFlash[k]; }
      balls.forEach(function (b) { if (phase !== "payoff" && phase !== "solved" && b.alpha < 1) b.alpha = Math.min(1, b.alpha + dt * 5); });
      draw();
    }
    requestAnimationFrame(frame);
  }

  // ---------- screens ----------
  function startWorld(id) {
    world = W.byId[id] || W.byId.garden;
    document.body.setAttribute("data-world", world.id);
    document.body.classList.add("in-game");
    menu.hidden = true;
    game.hidden = false;
    $("leave-app").hidden = true;
    $("to-menu").hidden = false;
    $("world-name").textContent = world.name;
    resize();
    newRound();
  }
  function toMenu() {
    clearTimers();
    setPhase("menu");
    phase = "menu";
    game.hidden = true;
    menu.hidden = false;
    $("leave-app").hidden = false;
    $("to-menu").hidden = true;
    document.body.removeAttribute("data-world");
    document.body.classList.remove("in-game");
    renderPreviews();
  }

  function renderPreviews() {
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
      var pl = layout(pw, ph);
      w.background(c, pl, 0, true);
      pl.garlands.forEach(function (g) { w.garland(c, { garland: g }); });
      pl.targets.forEach(function (t, i) { w.target(c, t.x, t.y, pl.targetSize, i < 3 || (i >= 5 && i < 9), 1, ""); });
      w.launcher(c, pl, 0.5);
      pl.ramps.forEach(function (rp) { w.ramp(c, rp); });
      pl.pegs.forEach(function (p, i) { w.peg(c, p, i % 7 === 2 ? 0.8 : 0); });
      w.gate(c, pl.gate, 0);
      pl.collectors.forEach(function (k, gi) {
        w.collector(c, k, false);
        for (var i = 0; i < 10; i++) w.slotDimple(c, k.slots[i].x, k.slots[i].y, pl.r);
        for (i = 0; i < (gi ? 4 : 3); i++) w.ball(c, k.slots[i].x, k.slots[i].y, pl.r, gi, false);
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
    document.querySelectorAll("[data-level]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-level")) === settings.level));
    });
  }

  // ---------- wiring ----------
  document.querySelectorAll("[data-world-pick]").forEach(function (b) {
    b.addEventListener("click", function () { S.unlock(); S.tap(); startWorld(b.getAttribute("data-world-pick")); });
  });
  document.querySelectorAll("[data-level]").forEach(function (b) {
    b.addEventListener("click", function () { settings.level = Number(b.getAttribute("data-level")); save("level", settings.level); S.tap(); syncToggles(); });
  });
  $("to-menu").addEventListener("click", function () { S.tap(); toMenu(); });
  launchBtn.addEventListener("click", launch);
  againBtn.addEventListener("click", function () { S.tap(); newRound(); });
  levelUpBtn.addEventListener("click", function () { settings.level = 2; save("level", 2); syncToggles(); S.tap(); newRound(); });
  hintBtn.addEventListener("click", showHint);
  $("sound-btn").addEventListener("click", function () { settings.sound = !settings.sound; save("sound", settings.sound); S.setEnabled(settings.sound); S.tap(); syncToggles(); });
  $("calm-btn").addEventListener("click", function () { settings.calm = !settings.calm; save("calm", settings.calm); S.tap(); syncToggles(); });
  window.addEventListener("resize", function () { if (phase !== "menu") resize(); else renderPreviews(); });

  syncToggles();
  renderPreviews();
  requestAnimationFrame(frame);

  // ---------- test hook (read-only state + forced problems; used by tools/test-play.mjs) ----------
  window.BD_TEST = {
    queue: function (a, b) { queued.push({ a: a, b: b }); },
    state: function () {
      var inK = [0, 0];
      balls.forEach(function (b) {
        if (b.alpha <= 0) return;
        L.collectors.forEach(function (k, gi) {
          if (b.x > k.inner.x && b.x < k.inner.x + k.inner.w && b.y > k.inner.y && b.y < k.inner.y + k.inner.h) inK[gi]++;
        });
      });
      // overlap check inside the counting zones
      var overlap = false;
      for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) {
        if (Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y) < L.r * 2) overlap = true;
      }
      return {
        phase: phase, world: world.id, level: settings.level, calm: settings.calm,
        problem: problem, inCollectors: inK, overlap: overlap,
        lit: lit.filter(function (x) { return x != null; }).length,
        choices: Array.prototype.map.call(tilesEl.querySelectorAll(".tile"), function (t) { return Number(t.getAttribute("data-n")); }),
        r: L && L.r,
        balls: balls.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), g: b.group, m: b.marked }; })
      };
    }
  };
})();
