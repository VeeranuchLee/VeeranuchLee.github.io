/* The air in Help Santa: falling snow pushed by soft wind, a few motes of sparkle dust,
   and slow sunlight rays (owner, 2026-12-18: "we need particles in the air like wind,
   snow, sparkle dust, sunlight ray").

   One canvas, pointer-events: none, so it can never take a tap. On the village, band and
   finale screens it sits over the picture; in a job it drops behind the board
   (body.is-job) and thins out, so it never sits between the child and the puzzle.
   Sunlight rays are a CSS layer (cheap on the GPU). Nothing moves under
   prefers-reduced-motion, and the loop stops while the page is hidden. */

const MODES = {
  scene: { snow: 46, dust: 14, streaks: true },
  job: { snow: 16, dust: 0, streaks: false },
  sun: { snow: 0, dust: 26, streaks: true },
};

let canvas = null;
let ctx = null;
let rays = null;
let raf = 0;
let mode = "scene";
let flakes = [];
let motes = [];
let streaks = [];
let wind = 0;
let gust = { at: 0, until: 0, peak: 0 };
let last = 0;
let width = 0;
let height = 0;
let ratio = 1;
let still = false;

function rand(a, b) { return a + Math.random() * (b - a); }

function makeFlake(top) {
  return {
    x: rand(0, width),
    y: top ? rand(-height, 0) : rand(0, height),
    r: rand(1.6, 3.8),
    fall: rand(18, 42),
    sway: rand(0.4, 1.2),
    phase: rand(0, Math.PI * 2),
    alpha: rand(0.55, 0.95),
  };
}

function makeMote() {
  return {
    x: rand(0, width),
    y: rand(height * 0.15, height),
    rise: rand(4, 12),
    drift: rand(-6, 6),
    phase: rand(0, Math.PI * 2),
    speed: rand(0.8, 1.8),
    r: rand(1.2, 2.4),
  };
}

function fill() {
  const want = MODES[mode];
  while (flakes.length < want.snow) flakes.push(makeFlake(false));
  flakes.length = want.snow;
  while (motes.length < want.dust) motes.push(makeMote());
  motes.length = want.dust;
}

function resize() {
  if (!canvas) return;
  ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  flakes = [];
  motes = [];
  fill();
}

/* Wind: a light steady drift plus a gust every 7 to 14 seconds that swells and dies. */
function stepWind(now) {
  if (now > gust.until && now > gust.at) {
    gust.at = now + rand(7000, 14000);
    gust.until = gust.at + rand(2600, 4200);
    gust.peak = rand(40, 75);
  }
  let target = 10;
  if (now >= gust.at && now <= gust.until) {
    const t = (now - gust.at) / (gust.until - gust.at);
    target += gust.peak * Math.sin(Math.PI * t);
    if (MODES[mode].streaks && streaks.length < 3 && Math.random() < 0.02) {
      streaks.push({ x: -120, y: rand(height * 0.1, height * 0.7), len: rand(80, 160), life: 0, bend: rand(-18, 18) });
    }
  }
  wind += (target - wind) * 0.05;
}

function draw(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  stepWind(now);
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = "#ffffff";
  for (const f of flakes) {
    f.phase += dt * f.sway;
    f.y += f.fall * dt;
    f.x += (wind * (0.6 + f.r / 4) + Math.sin(f.phase) * 8) * dt;
    if (f.y > height + 6) { Object.assign(f, makeFlake(true)); f.y = -6; }
    if (f.x > width + 6) f.x = -6;
    if (f.x < -6) f.x = width + 6;
    /* A faint blue-grey rim first: white alone vanishes on a snowy, cream picture. */
    ctx.globalAlpha = f.alpha * 0.45;
    ctx.fillStyle = "#7f93b3";
    ctx.beginPath();
    ctx.arc(f.x, f.y + 0.4, f.r + 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = f.alpha;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const m of motes) {
    m.phase += dt * m.speed;
    m.y -= m.rise * dt;
    m.x += (m.drift + wind * 0.3) * dt;
    if (m.y < -4 || m.x > width + 4) Object.assign(m, makeMote(), { y: height + 4 });
    const glow = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(m.phase)), 3);
    ctx.globalAlpha = glow * 0.9;
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
    if (glow > 0.8) {
      ctx.globalAlpha = (glow - 0.8) * 2.5;
      ctx.fillRect(m.x - m.r * 3, m.y - 0.5, m.r * 6, 1);
      ctx.fillRect(m.x - 0.5, m.y - m.r * 3, 1, m.r * 6);
    }
  }
  ctx.fillStyle = "#ffffff";

  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.lineWidth = 2;
  streaks = streaks.filter(function (s) { return s.life < 1; });
  for (const s of streaks) {
    s.life += dt / 1.6;
    s.x += (wind * 6 + 120) * dt;
    ctx.globalAlpha = 0.32 * Math.sin(Math.PI * s.life);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(s.x + s.len / 2, s.y + s.bend, s.x + s.len, s.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  raf = requestAnimationFrame(draw);
}

function run() {
  cancelAnimationFrame(raf);
  raf = 0;
  if (still || document.hidden || !canvas) return;
  last = performance.now();
  raf = requestAnimationFrame(draw);
}

export function install() {
  if (canvas) return;
  rays = document.createElement("div");
  rays.className = "sun-rays";
  rays.setAttribute("aria-hidden", "true");
  canvas = document.createElement("canvas");
  canvas.className = "air";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(rays, canvas);
  ctx = canvas.getContext("2d");
  const query = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  still = !!(query && query.matches);
  if (query && query.addEventListener) {
    query.addEventListener("change", function (e) {
      still = e.matches;
      if (still) ctx.clearRect(0, 0, width, height);
      run();
    });
  }
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", run);
  resize();
  setMode(mode);
  run();
}

/* "scene" over the village, band and finale; "job" thin and behind the board; "sun" for
   the finale's beach, where it does not snow. */
export function setMode(next) {
  mode = MODES[next] ? next : "scene";
  Object.keys(MODES).forEach(function (name) {
    document.body.classList.toggle("air-" + name, name === mode);
  });
  streaks = [];
  fill();
}
