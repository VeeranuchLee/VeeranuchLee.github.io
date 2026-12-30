/* The guide's demonstrations (owner, 2026-12-23: "i just think of adding guide").
 *
 * Each demo is a pure function of time: draw(kit, t) paints one 960x540 picture. Nothing
 * here can reach the child's drawing. A demo plays once and stays on its last picture.
 * The pictures are the app's own button drawings, its stickers, and shapes drawn in code.
 *
 * `coach` is what "I try" points at afterwards, on the real screen. See js/guide.js.
 *   at      a selector for the real control
 *   say     one short line
 *   done    the app event that finishes the step (js/app.js `tell`)
 *   strict  this item's steps cannot be skipped
 */

export const W = 960;
export const H = 540;
/** Where the sample page sits. 16:9, like the real one. */
export const PAGE = { x: 206, y: 30, w: 724, h: 407 };

const INK = '#2a241c';
const PINK = '#E84393';
const BLUE = '#3B82F6';
const YELLOW = '#F2C200';
const GREEN = '#5CB85C';
const RED = '#E84A5F';
const PURPLE = '#6D4EE8';
const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
/** 0 before `from`, 1 after `to`, smooth in between. */
const ease = (t, from, to) => {
  const k = clamp((t - from) / (to - from), 0, 1);
  return k * k * (3 - 2 * k);
};
const linear = (t, from, to) => clamp((t - from) / (to - from), 0, 1);
const mix = (a, b, k) => a + (b - a) * k;

/** Position of the pencil at time t. path: [[time, x, y], ...]. */
export function along(path, t) {
  if (t <= path[0][0]) return { x: path[0][1], y: path[0][2] };
  for (let i = 1; i < path.length; i += 1) {
    if (t <= path[i][0]) {
      const k = ease(t, path[i - 1][0], path[i][0]);
      return { x: mix(path[i - 1][1], path[i][1], k), y: mix(path[i - 1][2], path[i][2], k) };
    }
  }
  const last = path[path.length - 1];
  return { x: last[1], y: last[2] };
}

function heartPoints(cx, cy, size) {
  const out = [];
  for (let i = 0; i <= 60; i += 1) {
    const a = (i / 60) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3;
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    out.push([cx + (x * size) / 16, cy - (y * size) / 16]);
  }
  return out;
}

const HEART = densify(heartPoints(568, 226, 118), 8);
const SMALL_HEART = densify(heartPoints(742, 150, 34), 8);
const BIG_HEART = densify(heartPoints(742, 150, 58), 8);
const RUB = [
  [612, 300], [800, 262], [640, 226], [820, 196], [650, 160], [812, 132], [690, 300], [830, 300], [840, 190],
];
const CAT_RUB = [
  [470, 150], [660, 175], [470, 215], [664, 250], [470, 290], [664, 325], [480, 362], [660, 372], [560, 130], [560, 380],
];

function partOf(points, k) {
  const n = Math.max(1, Math.round((points.length - 1) * clamp(k, 0, 1)));
  return points.slice(0, n + 1);
}

/** Even steps along a polyline, so rubbing moves at one speed. */
function densify(points, step) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let j = 1; j <= n; j += 1) out.push([mix(ax, bx, j / n), mix(ay, by, j / n)]);
  }
  return out;
}
const RUB_FINE = densify(RUB, 8);
const CAT_FINE = densify(CAT_RUB, 8);

const lastOf = (points) => points[points.length - 1];

/** The painting tools the demos share. `art` holds loaded icons and stickers. */
export function createKit(ctx, art, scratch) {
  const rounded = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const kit = {
    ctx,
    rounded,
    desk() {
      ctx.fillStyle = '#ffeedd';
      ctx.fillRect(0, 0, W, H);
    },
    words(text, x, y, size, color, align) {
      ctx.font = '700 ' + size + 'px ' + FONT;
      ctx.textAlign = align || 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color || INK;
      ctx.fillText(text, x, y);
    },
    /** A big copy of a real control: same picture, same word. */
    button(x, y, w, h, icon, label, on, tapAge) {
      const press = tapAge >= 0 && tapAge < 0.35 ? 1 - Math.sin((tapAge / 0.35) * Math.PI) * 0.08 : 1;
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(press, press);
      ctx.translate(-w / 2, -h / 2);
      if (on) {
        rounded(-5, -5, w + 10, h + 10, 27);
        ctx.fillStyle = '#ffd84a';
        ctx.fill();
      }
      rounded(0, 0, w, h, 22);
      ctx.fillStyle = on ? PURPLE : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = on ? '#4326b8' : '#9ed4f2';
      ctx.stroke();
      const lines = String(label).split('\n');
      const textRoom = lines.length * 26 + 8;
      const side = Math.min(w - 20, h - textRoom - 14);
      const img = art[icon];
      if (img) ctx.drawImage(img, (w - side) / 2, 9, side, side);
      lines.forEach((line, i) => kit.words(line, w / 2, h - textRoom + 14 + i * 26, 22, on ? '#fff' : INK));
      ctx.restore();
    },
    page(rect) {
      const r = rect || PAGE;
      ctx.fillStyle = 'rgba(90,50,20,.14)';
      rounded(r.x + 3, r.y + 8, r.w, r.h, 14);
      ctx.fill();
      ctx.fillStyle = '#fff';
      rounded(r.x, r.y, r.w, r.h, 14);
      ctx.fill();
    },
    stroke(points, color, width) {
      if (!points.length) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
      ctx.stroke();
      ctx.restore();
    },
    sticker(id, x, y, size, alpha, target) {
      const img = art[id];
      const c = target || ctx;
      if (!img || size <= 0) return;
      const scale = size / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
      const w = (img.naturalWidth || img.width) * scale;
      const h = (img.naturalHeight || img.height) * scale;
      c.save();
      c.globalAlpha = alpha == null ? 1 : alpha;
      c.drawImage(img, x - w / 2, y - h / 2, w, h);
      c.restore();
    },
    /** The row of paint pots under the page. */
    pots(chosen) {
      const pots = [RED, YELLOW, GREEN, BLUE, PURPLE, PINK];
      pots.forEach((hex, i) => {
        const x = kit.potX(i);
        ctx.beginPath();
        ctx.arc(x, 490, 30, 0, Math.PI * 2);
        ctx.fillStyle = hex;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,.28)';
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x - 10, 479, 9, 5, -0.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fill();
        if (hex === chosen) {
          ctx.beginPath();
          ctx.arc(x, 490, 38, 0, Math.PI * 2);
          ctx.lineWidth = 6;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      });
    },
    potX: (i) => 318 + i * 100,
    /** The row of small pages. Each page is a function that draws a 960x540 picture. */
    strip(pages, active) {
      pages.forEach((paint, i) => {
        const x = 210 + i * 146;
        const y = 454;
        rounded(x, y, 132, 80, 10);
        ctx.fillStyle = '#2a211c';
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = i === active ? '#ff6f61' : '#1a1410';
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 8, y + 7, 116, 66);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 8, y + 7, 116, 66);
        ctx.clip();
        ctx.translate(x + 8, y + 7);
        ctx.scale(116 / PAGE.w, 66 / PAGE.h);
        ctx.translate(-PAGE.x, -PAGE.y);
        paint();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(x + 14, y + 12, 15, 0, Math.PI * 2);
        ctx.fillStyle = i === active ? '#ff6f61' : '#fff8ee';
        ctx.fill();
        kit.words(String(i + 1), x + 14, y + 13, 20, i === active ? '#fff' : INK);
      });
    },
    onPage(fn, alpha) {
      ctx.save();
      rounded(PAGE.x, PAGE.y, PAGE.w, PAGE.h, 14);
      ctx.clip();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      fn();
      ctx.restore();
    },
    /** Paint something on a see-through scratch sheet, rub part of it out, then lay it down. */
    rubbed(paint, points, width) {
      const s = scratch.getContext('2d');
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.globalCompositeOperation = 'source-over';
      s.clearRect(0, 0, W, H);
      paint(s);
      if (points && points.length > 1) {
        s.globalCompositeOperation = 'destination-out';
        s.lineCap = 'round';
        s.lineJoin = 'round';
        s.lineWidth = width;
        s.beginPath();
        s.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i += 1) s.lineTo(points[i][0], points[i][1]);
        s.stroke();
        s.globalCompositeOperation = 'source-over';
      }
      return scratch;
    },
    ring(x, y, age) {
      if (age < 0 || age > 0.5) return;
      const k = age / 0.5;
      ctx.beginPath();
      ctx.arc(x, y, 14 + 34 * k, 0, Math.PI * 2);
      ctx.lineWidth = 7 * (1 - k) + 1;
      ctx.strokeStyle = 'rgba(255,111,97,' + (1 - k).toFixed(3) + ')';
      ctx.stroke();
    },
    /** The pointer is a big pencil. Its tip is at x, y; `lift` 0 means it touches. */
    pencil(x, y, lift) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(60,40,20,.16)';
      ctx.beginPath();
      ctx.ellipse(8 + lift * 10, 6 + lift * 8, 14, 6, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(lift * 6, -lift * 16);
      ctx.rotate(0.62);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      const shape = (pts, fill) => {
        ctx.beginPath();
        pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
      };
      shape([[0, 0], [-17, -40], [17, -40]], '#f6d3a2');
      shape([[0, 0], [-6, -14], [6, -14]], INK);
      shape([[-17, -40], [17, -40], [17, -132], [-17, -132]], '#ffd23a');
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(-10, -128, 7, 84);
      shape([[-17, -132], [17, -132], [17, -146], [-17, -146]], '#c9d2de');
      shape([[-17, -146], [17, -146], [15, -166], [-15, -166]], '#ff9ec4');
      ctx.restore();
    },
  };
  return kit;
}

const BTN = { x: 30, y: 40, w: 144, h: 126 };
const BTN2 = { x: 30, y: 190, w: 144, h: 126 };
const BTN3 = { x: 30, y: 340, w: 144, h: 126 };
const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2 + 8];
const button = (kit, b, icon, label, on, t, tap) => kit.button(b.x, b.y, b.w, b.h, icon, label, on, t - tap);
const [B1X, B1Y] = mid(BTN);
const [B2X, B2Y] = mid(BTN2);
const [B3X, B3Y] = mid(BTN3);

const ball = (kit, x, y, k) => {
  const pts = [];
  for (let i = 0; i <= 40; i += 1) {
    const a = -Math.PI / 2 + (i / 40) * Math.PI * 2;
    pts.push([x + Math.cos(a) * 46, y + Math.sin(a) * 46]);
  }
  kit.stroke(partOf(pts, k), RED, 16);
};
const BALLS = [[330, 340], [560, 130], [790, 340]];
const ballTip = (i, k) => {
  const a = -Math.PI / 2 + clamp(k, 0, 1) * Math.PI * 2;
  return [BALLS[i][0] + Math.cos(a) * 46, BALLS[i][1] + Math.sin(a) * 46];
};

function skyOn(c) {
  c.fillStyle = '#a9defc';
  c.fillRect(PAGE.x, PAGE.y, PAGE.w, PAGE.h);
  c.fillStyle = '#8bd07a';
  c.beginPath();
  c.moveTo(PAGE.x, 372);
  c.quadraticCurveTo(PAGE.x + 200, 318, PAGE.x + 400, 356);
  c.quadraticCurveTo(PAGE.x + 580, 386, PAGE.x + PAGE.w, 336);
  c.lineTo(PAGE.x + PAGE.w, PAGE.y + PAGE.h);
  c.lineTo(PAGE.x, PAGE.y + PAGE.h);
  c.closePath();
  c.fill();
  c.fillStyle = '#ffd84a';
  c.beginPath();
  c.arc(828, 116, 44, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff';
  [[318, 118], [690, 82]].forEach(([x, y]) => {
    c.beginPath();
    c.arc(x, y, 26, 0, Math.PI * 2);
    c.arc(x + 32, y - 12, 32, 0, Math.PI * 2);
    c.arc(x + 68, y, 26, 0, Math.PI * 2);
    c.fill();
  });
}

/** Lay a drawing (in PAGE coordinates) on the table. tilt 1 = seen from the side, 0 = flat. */
function sheet(kit, tilt, dy, paint, glass) {
  const { ctx } = kit;
  ctx.save();
  const cx = mix(PAGE.x + PAGE.w / 2, 470, tilt);
  const cy = mix(PAGE.y + PAGE.h / 2, 300, tilt) + dy;
  ctx.transform(mix(1, 0.8, tilt), 0, mix(0, -0.25, tilt), mix(1, 0.6, tilt), cx, cy);
  ctx.translate(-(PAGE.x + PAGE.w / 2), -(PAGE.y + PAGE.h / 2));
  if (tilt > 0.02 && !glass) {
    ctx.fillStyle = 'rgba(70,40,20,' + (0.16 * tilt).toFixed(3) + ')';
    kit.rounded(PAGE.x + 6, PAGE.y + 22, PAGE.w, PAGE.h, 14);
    ctx.fill();
  }
  kit.rounded(PAGE.x, PAGE.y, PAGE.w, PAGE.h, 14);
  ctx.save();
  ctx.clip();
  if (glass) {
    ctx.fillStyle = 'rgba(225,238,255,' + (0.5 * tilt).toFixed(3) + ')';
    ctx.fillRect(PAGE.x, PAGE.y, PAGE.w, PAGE.h);
  } else {
    ctx.fillStyle = '#fff';
    ctx.fillRect(PAGE.x, PAGE.y, PAGE.w, PAGE.h);
  }
  paint(ctx);
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = glass ? 'rgba(109,78,232,' + tilt.toFixed(3) + ')' : 'rgba(47,107,58,' + tilt.toFixed(3) + ')';
  if (tilt > 0.02) {
    kit.rounded(PAGE.x, PAGE.y, PAGE.w, PAGE.h, 14);
    ctx.stroke();
  }
  ctx.restore();
}

function tag(kit, text, x, y, color, alpha) {
  if (alpha <= 0) return;
  const { ctx } = kit;
  ctx.save();
  ctx.globalAlpha = alpha;
  kit.rounded(x, y, 178, 50, 25);
  ctx.fillStyle = color;
  ctx.fill();
  kit.words(text, x + 89, y + 26, 24, '#fff');
  ctx.restore();
}

const pop = (t, at) => {
  const k = clamp((t - at) / 0.3, 0, 1);
  return k <= 0 ? 0 : k < 0.7 ? (k / 0.7) * 1.12 : 1.12 - ((k - 0.7) / 0.3) * 0.12;
};

const KEYS = ['q w e r t y u i o p', 'a s d f g h j k l', 'z x c v b n m'].map((row) => row.split(' '));
const WORD = 'Hello';
function keyboard(kit, up, lit, returnLit) {
  const { ctx } = kit;
  const top = mix(H + 10, 330, up);
  ctx.fillStyle = '#d5d9e2';
  ctx.fillRect(0, top, W, H - top + 10);
  KEYS.forEach((row, r) => {
    row.forEach((key, i) => {
      const x = 70 + r * 34 + i * 72;
      const y = top + 14 + r * 64;
      kit.rounded(x, y, 62, 54, 9);
      ctx.fillStyle = key === lit ? '#ffd84a' : '#fff';
      ctx.fill();
      kit.words(key, x + 31, y + 28, 26);
    });
  });
  kit.rounded(772, top + 78, 160, 54, 9);
  ctx.fillStyle = returnLit ? '#ffd84a' : '#8f98ab';
  ctx.fill();
  kit.words('return', 852, top + 106, 24, returnLit ? INK : '#fff');
}

function keyAt(letter) {
  for (let r = 0; r < KEYS.length; r += 1) {
    const i = KEYS[r].indexOf(letter);
    if (i !== -1) return [70 + r * 34 + i * 72 + 31, 330 + 14 + r * 64 + 30];
  }
  return [480, 400];
}
const TYPED = WORD.toLowerCase().split('').map((letter, i) => [2.7 + i * 0.36, ...keyAt(letter)]);

export const DEMOS = [
  {
    id: 'paint',
    title: 'Paint',
    say: 'Tap Brush, pick a colour, then drag.',
    icon: 'brush',
    seconds: 6,
    steps: [1.2, 2.3, 5.6],
    path: [[0, 520, 330], [0.8, B1X, B1Y], [1.1, B1X, B1Y], [1.9, 818, 490], [2.2, 818, 490], [2.8, ...HEART[0]]],
    trace: [2.8, 5, HEART],
    taps: [0.9, 2],
    draw(kit, t) {
      kit.desk();
      kit.page();
      kit.pots(t > 2 ? PINK : RED);
      button(kit, BTN, 'brush', 'Brush', t > 0.9, t, 0.9);
      if (t > 2.8) kit.stroke(partOf(HEART, linear(t, 2.8, 5)), PINK, 24);
    },
    tools: ['brush'],
    coach: [
      { at: '[data-tool="brush"]', say: 'Tap Brush.', done: (e) => e.type === 'tool' && e.tool === 'brush' },
      { at: '#stage', say: 'Now drag on your page.', done: (e) => e.type === 'ink' && e.kind === 'stroke' && e.tool === 'brush' },
    ],
  },
  {
    id: 'fill',
    title: 'Fill with colour',
    say: 'Tap Fill, then tap inside a shape.',
    icon: 'fill',
    seconds: 6.4,
    steps: [1.2, 2.3, 6.2],
    path: [[0, 520, 380], [0.8, B1X, B1Y], [1.1, B1X, B1Y], [1.8, 818, 490], [2.1, 818, 490], [2.8, 568, 230], [3.4, 568, 230], [4.1, 418, 490], [4.4, 418, 490], [5, 300, 120], [5.6, 300, 120]],
    taps: [0.9, 1.9, 2.9, 4.2, 5.1],
    draw(kit, t) {
      const { ctx } = kit;
      kit.desk();
      kit.page();
      kit.pots(t > 4.2 ? YELLOW : t > 1.9 ? PINK : RED);
      button(kit, BTN, 'fill', 'Fill', t > 0.9, t, 0.9);
      kit.onPage(() => {
        const back = ease(t, 5.1, 5.7);
        if (back > 0) {
          ctx.fillStyle = YELLOW;
          ctx.beginPath();
          ctx.arc(300, 120, back * 760, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          HEART.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.fillStyle = '#fff';
          ctx.fill();
        }
        const pour = ease(t, 2.9, 3.5);
        if (pour > 0) {
          ctx.save();
          ctx.beginPath();
          HEART.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.clip();
          ctx.fillStyle = PINK;
          ctx.beginPath();
          ctx.arc(568, 230, pour * 190, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        kit.stroke(HEART, INK, 12);
      });
    },
    tools: ['fill'],
    coach: [
      { at: '[data-tool="fill"]', say: 'Tap Fill.', done: (e) => e.type === 'tool' && e.tool === 'fill' },
      { at: '#stage', say: 'Now tap inside a shape.', done: (e) => e.type === 'ink' && e.kind === 'fill' },
    ],
  },
  {
    id: 'shape',
    title: 'Draw a shape',
    say: 'Pick a shape, then drag to make it big.',
    icon: 'shapes',
    seconds: 7,
    steps: [2.2, 3.7, 6.6],
    path: [[0, 520, 330], [0.7, B1X, B1Y], [1, B1X, B1Y], [1.7, B2X, B2Y], [2, B2X, B2Y], [2.6, 470, 70], [3.7, 680, 276], [4.5, B3X, B3Y], [4.8, B3X, B3Y], [5.3, 575, 280], [6.2, 600, 418]],
    drags: [[2.6, 3.7], [5.3, 6.2]],
    taps: [0.8, 1.8, 4.6],
    draw(kit, t) {
      const { ctx } = kit;
      kit.desk();
      kit.page();
      button(kit, BTN, 'shapes', 'Shapes', t > 0.8, t, 0.8);
      if (t > 0.9) {
        button(kit, BTN2, 'ellipse', 'Oval', t > 1.8 && t < 4.6, t, 1.8);
        button(kit, BTN3, 'line', 'Line', t > 4.6, t, 4.6);
      }
      const k = ease(t, 2.6, 3.7);
      if (k > 0) {
        ctx.beginPath();
        ctx.ellipse(470 + 105 * k, 70 + 103 * k, 105 * k, 103 * k, 0, 0, Math.PI * 2);
        ctx.lineWidth = 14;
        ctx.strokeStyle = RED;
        ctx.stroke();
      }
      const s = ease(t, 5.3, 6.2);
      if (s > 0) kit.stroke([[575, 280], [mix(575, 600, s), mix(280, 418, s)]], RED, 14);
    },
    tools: ['line', 'rectangle', 'ellipse'],
    coach: [
      { at: '#shapes', say: 'Tap Shapes.', done: (e) => e.type === 'tool' && ['line', 'rectangle', 'ellipse'].includes(e.tool) },
      { at: '#stage', say: 'Now drag on your page.', done: (e) => e.type === 'ink' && ['line', 'rectangle', 'ellipse'].includes(e.kind) },
    ],
  },
  {
    id: 'sticker',
    title: 'Put a sticker',
    say: 'Pick a sticker, then tap the page.',
    icon: 'sticker',
    seconds: 6.6,
    steps: [1.2, 2.2, 6.4],
    path: [[0, 520, 330], [0.7, B1X, B1Y], [1, B1X, B1Y], [1.7, B2X, B2Y], [2, B2X, B2Y], [2.7, 420, 300], [3.2, 420, 300], [4, B3X, B3Y], [4.3, B3X, B3Y], [5.1, 740, 170], [5.7, 740, 170]],
    taps: [0.8, 1.8, 2.8, 4.1, 5.2],
    draw(kit, t) {
      kit.desk();
      kit.page();
      button(kit, BTN, 'sticker', 'Stickers', t > 0.8, t, 0.8);
      const tile = (b, id, on, tap) => {
        kit.button(b.x, b.y, b.w, b.h, null, '', on, t - tap);
        kit.sticker(id, b.x + b.w / 2, b.y + b.h / 2, 104);
      };
      if (t > 0.9) {
        tile(BTN2, 'animals-bunny', t > 1.8 && t < 4.1, 1.8);
        tile(BTN3, 'space-sun', t > 4.1, 4.1);
      }
      kit.sticker('animals-bunny', 420, 270, 230 * pop(t, 2.8));
      kit.sticker('space-sun', 740, 150, 190 * pop(t, 5.2));
    },
    tools: ['sticker'],
    coach: [
      { at: '[data-tool="sticker"]', say: 'Tap Stickers.', done: (e) => e.type === 'tool' && e.tool === 'sticker' },
      { at: '#sticker-grid', say: 'Pick a sticker you like.', done: (e) => e.type === 'sticker-chosen' },
      { at: '#stage', say: 'Now tap your page.', done: (e) => e.type === 'ink' && e.kind === 'sticker' },
    ],
  },
  {
    id: 'words',
    title: 'Write words',
    say: 'Tap the page, type, then tap return.',
    icon: 'text',
    seconds: 6.6,
    steps: [1.1, 3.6, 6.4],
    path: [[0, 520, 330], [0.7, B1X, B1Y], [1, B1X, B1Y], [1.6, 330, 180], [2, 330, 180], ...TYPED, [5, 852, 436], [5.4, 852, 436], [6, 800, 300]],
    taps: [0.8, 1.7, ...TYPED.map(([at]) => at), 5.1],
    draw(kit, t) {
      const { ctx } = kit;
      kit.desk();
      kit.page();
      button(kit, BTN, 'text', 'Words', t > 0.8, t, 0.8);
      const typed = WORD.slice(0, TYPED.filter(([at]) => t >= at).length);
      const open = t > 1.7 && t < 5.1;
      if (open) {
        kit.rounded(314, 134, Math.max(90, typed.length * 58 + 50), 104, 12);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = PURPLE;
        ctx.stroke();
      }
      kit.words(typed, 334, 188, 96, BLUE, 'left');
      if (open && Math.floor(t * 2.5) % 2 === 0) {
        ctx.font = '700 96px ' + FONT;
        const wide = ctx.measureText(typed).width;
        ctx.fillStyle = PURPLE;
        ctx.fillRect(340 + wide, 150, 5, 74);
      }
      const now = TYPED.findIndex(([at]) => t >= at && t < at + 0.22);
      keyboard(kit, Math.min(ease(t, 1.8, 2.3), 1 - ease(t, 5.3, 5.8)), now >= 0 ? WORD[now].toLowerCase() : '', t >= 5.1 && t < 5.4);
    },
    tools: ['text'],
    coach: [
      { at: '[data-tool="text"]', say: 'Tap Words.', done: (e) => e.type === 'tool' && e.tool === 'text' },
      { at: '#stage', say: 'Tap your page and type.', done: (e) => e.type === 'ink' && e.kind === 'text' },
    ],
  },
  {
    id: 'catch',
    title: 'Catch a colour',
    say: 'Tap a colour in your picture to use it again.',
    icon: 'picker',
    seconds: 7.6,
    steps: [2.1, 3.2, 7.4],
    path: [[0, 520, 380], [0.7, B1X, B1Y], [1, B1X, B1Y], [1.7, B2X, B2Y], [2, B2X, B2Y], [2.8, 408, 196], [3.4, 408, 196], [4.4, B3X, B3Y], [4.7, B3X, B3Y], [5.2, 530, 360]],
    trace: [5.2, 6.8, [[530, 360], [600, 330], [670, 372], [740, 330], [810, 372], [880, 340]]],
    taps: [0.8, 1.8, 2.9, 4.5],
    draw(kit, t) {
      const { ctx } = kit;
      const teal = '#2BB5A0';
      kit.desk();
      kit.page();
      ctx.beginPath();
      ctx.ellipse(400, 200, 116, 76, 0, 0, Math.PI * 2);
      ctx.fillStyle = teal;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(500, 200);
      ctx.lineTo(580, 140);
      ctx.lineTo(580, 260);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(330, 182, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(328, 182, 6, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      button(kit, BTN, 'more', 'More tools', t > 0.8 && t < 1.8, t, 0.8);
      if (t > 0.9) button(kit, BTN2, 'picker', 'Catch colour', t > 1.8 && t < 4.5, t, 1.8);
      if (t > 3.4) button(kit, BTN3, 'brush', 'Brush', t > 4.5, t, 4.5);
      const k = ease(t, 2.9, 3.4);
      ctx.beginPath();
      ctx.arc(568, 490, 34, 0, Math.PI * 2);
      ctx.fillStyle = k > 0 ? teal : RED;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      kit.words('Your colour', 520, 491, 24, INK, 'right');
      if (k > 0 && k < 1) {
        ctx.beginPath();
        ctx.arc(mix(408, 568, k), mix(196, 490, k), 18, 0, Math.PI * 2);
        ctx.fillStyle = teal;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      if (t > 5.2) kit.stroke(partOf(densify([[530, 360], [600, 330], [670, 372], [740, 330], [810, 372], [880, 340]], 8), linear(t, 5.2, 6.8)), teal, 24);
    },
    tools: ['picker'],
    coach: [
      { at: '#more-tools', say: 'Tap More tools.', done: (e) => e.type === 'more-open' },
      { at: '[data-tool="picker"]', back: '#more-tools', say: 'Tap Catch colour.', done: (e) => e.type === 'tool' && e.tool === 'picker' },
      { at: '#stage', say: 'Now tap a colour on your page.', done: (e) => e.type === 'caught' },
    ],
  },
  {
    id: 'rub',
    title: 'Rub out',
    say: 'Tap Eraser, then rub.',
    icon: 'eraser',
    seconds: 5,
    steps: [1.1, 2.6, 4.8],
    path: [[0, 520, 330], [0.8, B1X, B1Y], [1.1, B1X, B1Y], [1.8, ...RUB[0]]],
    trace: [1.8, 4.2, RUB_FINE],
    taps: [0.9],
    draw(kit, t) {
      const { ctx } = kit;
      kit.desk();
      kit.page();
      button(kit, BTN, 'eraser', 'Eraser', t > 0.9, t, 0.9);
      kit.sticker('animals-bunny', 390, 240, 280);
      const rub = t > 1.8 ? partOf(RUB_FINE, linear(t, 1.8, 4.2)) : null;
      ctx.drawImage(kit.rubbed((s) => {
        s.lineWidth = 16;
        s.lineCap = 'round';
        s.lineJoin = 'round';
        s.strokeStyle = PURPLE;
        s.beginPath();
        for (let i = 0; i <= 90; i += 1) {
          const a = i * 0.36;
          const r = 14 + i * 0.72;
          const x = 728 + Math.cos(a) * r;
          const y = 218 + Math.sin(a) * r;
          if (i) s.lineTo(x, y);
          else s.moveTo(x, y);
        }
        s.stroke();
      }, rub, 74), 0, 0);
      if (rub && t < 4.3) {
        const [x, y] = lastOf(rub);
        ctx.beginPath();
        ctx.arc(x, y, 37, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = PURPLE;
        ctx.stroke();
      }
    },
    tools: ['eraser'],
    coach: [
      { at: '[data-tool="eraser"]', say: 'Tap Eraser.', done: (e) => e.type === 'tool' && e.tool === 'eraser' },
      { at: '#stage', say: 'Now rub on your page.', done: (e) => e.type === 'ink' && e.kind === 'stroke' && e.tool === 'eraser' },
    ],
  },
  {
    id: 'move',
    title: 'Make it move',
    say: 'Draw a bit further on each page, then tap Play.',
    icon: 'play',
    seconds: 8,
    steps: [1.1, 4.9, 7.2],
    drags: [[0.1, 0.9], [2.4, 3], [4.4, 5]],
    taps: [1.6, 3.6, 5.6],
    at(t) {
      if (t < 0.9) return ballTip(0, linear(t, 0.1, 0.9));
      if (t < 1.9) { const p = along([[0.9, ...ballTip(0, 1)], [1.5, B1X, B1Y]], t); return [p.x, p.y]; }
      if (t < 2.4) { const p = along([[1.9, B1X, B1Y], [2.4, ...ballTip(1, 0)]], t); return [p.x, p.y]; }
      if (t < 3) return ballTip(1, linear(t, 2.4, 3));
      if (t < 3.9) { const p = along([[3, ...ballTip(1, 1)], [3.5, B1X, B1Y]], t); return [p.x, p.y]; }
      if (t < 4.4) { const p = along([[3.9, B1X, B1Y], [4.4, ...ballTip(2, 0)]], t); return [p.x, p.y]; }
      if (t < 5) return ballTip(2, linear(t, 4.4, 5));
      const p = along([[5, ...ballTip(2, 1)], [5.5, B2X, B2Y]], t);
      return [p.x, p.y];
    },
    draw(kit, t) {
      kit.desk();
      kit.page();
      const count = t > 3.6 ? 3 : t > 1.6 ? 2 : 1;
      const play = t > 5.7;
      const active = play ? Math.floor((t - 5.7) * 4) % 3 : count - 1;
      const progress = [linear(t, 0.1, 0.9), linear(t, 2.4, 3), linear(t, 4.4, 5)];
      const drawBall = (i, k) => { if (k > 0) ball(kit, BALLS[i][0], BALLS[i][1], k); };
      button(kit, BTN, 'add', 'Add page', t > 1.6 && t < 2, t, t > 3 ? 3.6 : 1.6);
      button(kit, BTN2, 'play', 'Play', play, t, 5.6);
      kit.onPage(() => {
        if (!play && active > 0) {
          kit.ctx.globalAlpha = 0.25;
          drawBall(active - 1, 1);
          kit.ctx.globalAlpha = 1;
        }
        drawBall(active, progress[active]);
      });
      kit.strip(Array.from({ length: count }, (_, i) => () => drawBall(i, progress[i])), active);
    },
    coach: [
      { at: '#add-frame', say: 'Tap Add page.', done: (e) => e.type === 'page' },
      { at: '#stage', say: 'Draw it a little further along.', done: (e) => e.type === 'ink' && e.pages > 1 },
      { at: '#play', say: 'Now tap Play.', done: (e) => e.type === 'play' && e.pages > 1 },
    ],
  },
  {
    id: 'copy',
    title: 'Copy a page',
    say: 'Copy page keeps your picture, so you only change a little.',
    icon: 'copy',
    seconds: 8,
    steps: [1.4, 3.4, 5.7],
    drags: [[2, 3], [4.6, 5.6]],
    taps: [0.9, 3.8],
    at(t) {
      const run = (path) => { const p = along(path, t); return [p.x, p.y]; };
      if (t < 2) return run([[0, 520, 380], [0.8, B1X, B1Y], [1.3, B1X, B1Y], [2, ...SMALL_HEART[0]]]);
      if (t < 3) return lastOf(partOf(SMALL_HEART, linear(t, 2, 3)));
      if (t < 4.6) return run([[3, ...lastOf(SMALL_HEART)], [3.7, B1X, B1Y], [4, B1X, B1Y], [4.6, ...BIG_HEART[0]]]);
      if (t < 5.6) return lastOf(partOf(BIG_HEART, linear(t, 4.6, 5.6)));
      return run([[5.6, ...lastOf(BIG_HEART)], [6.1, 880, 500]]);
    },
    draw(kit, t) {
      const base = () => {
        kit.ctx.fillStyle = '#8bd07a';
        kit.ctx.fillRect(PAGE.x, 360, PAGE.w, PAGE.y + PAGE.h - 360);
        kit.sticker('animals-cat', 500, 270, 250);
      };
      const pages = [
        () => base(),
        () => { base(); if (t > 2) kit.stroke(partOf(SMALL_HEART, linear(t, 2, 3)), PINK, 14); },
        () => {
          base();
          kit.stroke(SMALL_HEART, PINK, 14);
          if (t > 4.6) kit.stroke(partOf(BIG_HEART, linear(t, 4.6, 5.6)), PINK, 14);
        },
      ];
      const count = t > 3.8 ? 3 : t > 0.9 ? 2 : 1;
      const flip = t > 6.2;
      const active = flip ? Math.floor((t - 6.2) * 4) % 3 : count - 1;
      kit.desk();
      kit.page();
      button(kit, BTN, 'copy', 'Copy page', (t > 0.9 && t < 1.3) || (t > 3.8 && t < 4.2), t, t > 3 ? 3.8 : 0.9);
      kit.onPage(pages[active]);
      kit.strip(pages.slice(0, count), active);
    },
    strict: true,
    coach: [
      { at: '#copy-frame', say: 'Tap Copy page.', done: (e) => e.type === 'page' && e.copy },
      { at: '#stage', say: 'Your picture is still here. Change a little.', done: (e) => e.type === 'ink' },
    ],
  },
  {
    id: 'before',
    title: 'See the page before',
    say: 'See a pale copy of the last page as you draw.',
    icon: 'onion',
    seconds: 6.6,
    steps: [0.4, 1.6, 4.4],
    path: [[0, 520, 330], [0.9, B1X, B1Y], [1.4, B1X, B1Y], [2.6, 560, 220], [3.2, 560, 220], [4.4, B1X, B1Y], [4.9, B1X, B1Y], [5.6, 300, 330]],
    taps: [1, 2.7, 4.6],
    draw(kit, t) {
      const on = t > 1 && t < 4.6;
      kit.desk();
      kit.page();
      button(kit, BTN, 'onion', 'Page\nbefore', on, t, t > 3 ? 4.6 : 1);
      const first = () => kit.sticker('animals-bunny', 420, 260, 250);
      const second = () => kit.sticker('animals-bunny', 590, 190, 250 * pop(t, 2.7));
      kit.onPage(() => {
        if (t > 1 && t < 4.9) {
          kit.sticker('animals-bunny', 420, 260, 250, 0.28 * Math.min(ease(t, 1, 1.4), 1 - ease(t, 4.6, 4.9)));
        }
        second();
      });
      kit.strip([first, second], 1);
    },
    strict: true,
    coach: [
      { at: '#add-frame', say: 'First, tap Add page.', done: (e) => e.type === 'page', skip: (s) => s.page > 0 },
      { at: '#onion', say: 'Tap Page before to see it, and again to hide it.', done: (e) => e.type === 'onion' },
    ],
  },
  {
    id: 'sheets',
    title: 'Draw behind',
    say: 'Two see-through sheets: rub out the cat, the sky stays.',
    icon: 'sheets',
    seconds: 8,
    steps: [2.7, 5.4, 7.8],
    drags: [[4.8, 6.4]],
    taps: [2.1, 4.3],
    at(t) {
      const run = (path) => { const p = along(path, t); return [p.x, p.y]; };
      if (t < 4.8) return run([[0, 900, 470], [1.4, 860, 440], [2, 468, 186], [2.5, 468, 186], [3.6, 200, 330], [4.2, B1X, B1Y], [4.5, B1X, B1Y], [4.8, ...CAT_FINE[0]]]);
      if (t < 6.4) return lastOf(partOf(CAT_FINE, linear(t, 4.8, 6.4)));
      return run([[6.4, ...lastOf(CAT_FINE)], [7, 876, 356]]);
    },
    draw(kit, t) {
      const { ctx } = kit;
      kit.desk();
      const flat = Math.min(ease(t, 3.1, 3.9), 1 - ease(t, 6.6, 7.4));
      const tilt = 1 - flat;
      /* the table */
      ctx.save();
      ctx.globalAlpha = tilt;
      ctx.fillStyle = '#e8c39a';
      kit.rounded(24, 236, 912, 288, 40);
      ctx.fill();
      ctx.fillStyle = '#d9ae80';
      kit.rounded(24, 500, 912, 26, 13);
      ctx.fill();
      ctx.restore();
      const drop = mix(-460, 66, ease(t, 0, 0.6));
      const wipe = ease(t, 0.6, 1.2);
      sheet(kit, tilt, drop * tilt, (c) => {
        c.save();
        c.beginPath();
        c.rect(PAGE.x, PAGE.y, PAGE.w * wipe, PAGE.h);
        c.clip();
        skyOn(c);
        c.restore();
      }, false);
      if (t > 1.2) {
        const lift = mix(-460, -126, ease(t, 1.2, 1.9));
        const rub = t > 4.8 ? partOf(CAT_FINE, linear(t, 4.8, 6.4)) : null;
        const cat = kit.rubbed((s) => kit.sticker('animals-cat', 566, 256, 270 * pop(t, 2.1), 1, s), rub, 92);
        sheet(kit, tilt, lift * tilt, (c) => c.drawImage(cat, 0, 0), true);
        if (rub && t < 6.5) {
          const [x, y] = lastOf(rub);
          ctx.beginPath();
          ctx.arc(x, y, 46, 0, Math.PI * 2);
          ctx.lineWidth = 4;
          ctx.strokeStyle = PURPLE;
          ctx.stroke();
        }
      }
      tag(kit, 'Bottom sheet', 768, 424, '#2f6b3a', tilt * ease(t, 0.5, 0.8));
      tag(kit, 'Top sheet', 768, 150, PURPLE, tilt * ease(t, 1.7, 2));
      if (flat > 0.5) {
        ctx.save();
        ctx.globalAlpha = ease(flat, 0.5, 1);
        button(kit, BTN, 'eraser', 'Eraser', t > 4.3, t, 4.3);
        ctx.restore();
      }
    },
    strict: true,
    sheets: true,
    coach: [
      { at: '#add-layer', say: 'Tap Add sheet.', done: (e) => e.type === 'sheet-added', skip: (s) => s.sheets > 1 },
      { at: '.layer-row:last-child [data-action="selectLayer"]', say: 'Tap Bottom sheet.', done: (e) => e.type === 'sheet' && e.index === 0 },
      { at: '#stage', say: 'Paint a sky. It goes behind.', done: (e) => e.type === 'ink' && e.sheet === 0 },
      { at: '.layer-row:first-child [data-action="selectLayer"]', say: 'Now tap Top sheet.', done: (e) => e.type === 'sheet' && e.index === e.sheets - 1 },
      { at: '#stage', say: 'Draw in front.', done: (e) => e.type === 'ink' && e.sheet === e.sheets - 1 },
    ],
  },
  {
    id: 'video',
    title: 'Make a video',
    say: 'Tap Make video, then Animation video.',
    icon: 'video',
    seconds: 7.4,
    steps: [1.2, 2.6, 7],
    path: [[0, 520, 380], [0.8, B1X, B1Y], [1.1, B1X, B1Y], [2.1, 568, 330], [2.6, 568, 330], [3.2, 880, 480]],
    taps: [0.9, 2.3],
    draw(kit, t) {
      const { ctx } = kit;
      kit.desk();
      kit.page();
      button(kit, BTN, 'video', 'Make\nvideo', t > 0.9, t, 0.9);
      const hop = (n) => () => {
        ctx.fillStyle = '#8bd07a';
        ctx.fillRect(PAGE.x, 360, PAGE.w, PAGE.y + PAGE.h - 360);
        kit.sticker('animals-bunny', 330 + n * 230, n === 1 ? 170 : 290, 210);
      };
      const pages = [hop(0), hop(1), hop(2)];
      if (t < 1) kit.onPage(pages[0]);
      else if (t < 4) {
        kit.onPage(() => {
          ctx.fillStyle = '#dff8ea';
          ctx.fillRect(PAGE.x, PAGE.y, PAGE.w, PAGE.h);
        });
        if (t < 2.7) {
          kit.words('Make video', 568, 100, 44);
          kit.button(418, 180, 300, 200, 'film', 'Animation video', t > 2.3, t - 2.3);
        } else {
          kit.words('Making your video', 568, 170, 40);
          kit.rounded(338, 230, 460, 44, 22);
          ctx.fillStyle = '#fff';
          ctx.fill();
          kit.rounded(342, 234, Math.max(36, 452 * linear(t, 2.8, 3.9)), 36, 18);
          ctx.fillStyle = '#5cbe96';
          ctx.fill();
        }
      } else {
        const n = Math.floor((t - 4) * 4) % 4;
        kit.onPage(pages[n === 3 ? 1 : n]);
        ctx.fillStyle = '#3d4258';
        ctx.fillRect(PAGE.x, PAGE.y, PAGE.w, 34);
        ctx.fillRect(PAGE.x, PAGE.y + PAGE.h - 34, PAGE.w, 34);
        ctx.fillStyle = '#fff';
        for (let x = PAGE.x + 18; x < PAGE.x + PAGE.w - 20; x += 46) {
          ctx.fillRect(x, PAGE.y + 9, 22, 16);
          ctx.fillRect(x, PAGE.y + PAGE.h - 25, 22, 16);
        }
      }
      kit.strip(pages, t < 4 ? 0 : [0, 1, 2, 1][Math.floor((t - 4) * 4) % 4]);
    },
    coach: [
      { at: '.btn-video', say: 'Tap Make video.', done: (e) => e.type === 'video-open' },
      { at: '[data-action="exportVideo"][data-kind="animation"]', back: '.btn-video', say: 'Tap Animation video.', done: (e) => e.type === 'video-done' },
    ],
  },
];

/** Pencil position and whether it is touching, at time t. */
export function pointer(demo, t) {
  let x;
  let y;
  let touching = false;
  if (demo.at) [x, y] = demo.at(t);
  else {
    const p = along(demo.path, t);
    x = p.x;
    y = p.y;
    if (demo.trace && t >= demo.trace[0]) {
      const [from, to, pts] = demo.trace;
      [x, y] = lastOf(partOf(densify(pts, 8), linear(t, from, to)));
      touching = t <= to;
    }
  }
  if (demo.drags && demo.drags.some(([from, to]) => t >= from && t <= to)) touching = true;
  return { x, y, touching };
}

/** One picture of a demo. `plain` leaves the pencil out, for the menu cards. */
export function drawDemo(kit, demo, t, plain) {
  demo.draw(kit, t);
  if (plain) return;
  const p = pointer(demo, t);
  let lift = p.touching ? 0 : 1;
  demo.taps.forEach((at) => {
    const near = Math.abs(t - at);
    if (near < 0.14) lift = Math.min(lift, near / 0.14);
    if (t >= at && t < at + 0.5) kit.ring(p.x, p.y, t - at);
  });
  kit.pencil(p.x, p.y, lift);
}

/** Stickers the demos use. A missing one is simply not drawn. */
export const DEMO_STICKERS = ['animals-bunny', 'animals-cat', 'space-sun'];
