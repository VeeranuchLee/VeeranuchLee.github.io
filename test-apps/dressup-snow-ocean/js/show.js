// Show time, the photo card and the fashion show (PLAN.md 3.2 and 3.4).
//
// Show time: ~4 s, plays once. Stage, a sweeping spotlight, falling sparkles, the
// mid-way transformation glitter over the dress fabric, then she glides forward while the
// camera pushes in, a band of light sweeps over her and her jewels glint, a fanfare, a
// single soft white fade (never a strobe), then the photo card is taken and flies to
// the album. Taps do nothing until the card is taken. She is never turned or flipped:
// she is a flat picture (owner 2026-12-23).
import { drawLook, drawStage, fitDoll, drawDressMask } from './art.js?v=05c56c863-20261223230239';
import { matchedTheme } from './look.js?v=05c56c863-20261223230239';
import { play } from './sound.js?v=05c56c863-20261223230239';

const reducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
};

function sizeCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return { w, h, dpr };
}

function off(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

function star(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
}

function sparkle(ctx, x, y, r) {
  // a four-point twinkle: reads as light, not a sticker
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

// Where a look's sparkle points sit, in rig pixels: crown and jewels.
function glintPoints(data, look) {
  const byId = new Map(data.items.map((it) => [it.id, it]));
  const pts = [];
  const at = (slot) => (look[slot] && byId.get(look[slot])) || null;
  const crown = at('crown');
  if (crown && crown.anchor) pts.push({ x: crown.anchor.x, y: crown.anchor.y, r: 1.2 });
  const ear = at('earrings');
  if (ear && ear.anchor) { pts.push({ x: ear.anchor.x - 88, y: ear.anchor.y + 40, r: 0.7 }); pts.push({ x: ear.anchor.x + 88, y: ear.anchor.y + 40, r: 0.7 }); }
  const neck = at('necklace');
  if (neck && neck.anchor) pts.push({ x: neck.anchor.x, y: neck.anchor.y + 40, r: 0.9 });
  return pts;
}

// The wand's tip in rig pixels, through the same hold and turn art.js paints it with.
function wandTip(data, look) {
  const it = look.wand && data.items.find((i) => i.id === look.wand);
  const L = it && it.layers && it.layers.find((l) => l.z === 'wand');
  if (!L) return null;
  const hold = data.rig.wandHold;
  const base = hold && typeof hold.x === 'number' ? { x: hold.x, y: hold.y } : { x: L.x + L.w / 2, y: L.y + L.h };
  const deg = hold && hold.deg != null ? hold.deg : (L.rotate || 0);
  const a = (deg * Math.PI) / 180, len = L.h * 0.86;
  return { x: base.x + len * Math.sin(a), y: base.y - len * Math.cos(a) };
}

// What the stage's air does: snow and an aurora in the ice land; bubbles, light rays and
// fish under the sea; sparkles and crossing spotlights everywhere else.
function airOf(stageId) {
  if (stageId === 'stage-iceland') return 'ice';
  if (stageId === 'stage-ocean' || stageId === 'stage-underwater') return 'sea';
  return 'sparkle';
}

const FISH = ['#FFB3C7', '#FFD98A', '#B9E6FF', '#CDB8F5'];

// One scene = stage + doll, with her wings or cape on their own layer so they can lag,
// flutter and ripple behind her, and the stage's own air around her. A flat picture is
// never turned, flipped or squashed (owner 2026-12-23): she glides in, sways and
// breathes (uniform scale about her feet, so her face never distorts), the camera pushes
// in, light sweeps over her and her jewels glint. Shared by Show time and the fashion show.
class Scene {
  constructor(data, look, w, h, rm = false) {
    this.data = data; this.look = look; this.w = w; this.h = h; this.rm = rm;
    const fit = fitDoll(data, w, h, Math.min(w, h) * 0.06);
    this.fit = fit;
    this.feetY = fit.oy + data.rig.feetY * fit.s;
    this.cx = fit.ox + 600 * fit.s;
    this.stage = off(w, h);
    drawStage(this.stage.getContext('2d'), data, look.stage, w, h, this.feetY, fit.s);
    // the doll without wings or cape, and those apart: what differs between the two
    // looks outside her figure is the back layer; over her figure it stays put with her
    // (a cape that drapes over her shoulders keeps its front where it was drawn)
    this.doll = off(w, h);
    const bare = look.wings ? { ...look, wings: null } : look;
    drawLook(this.doll.getContext('2d'), data, bare, fit.ox, fit.oy, fit.s, { stage: false });
    this.back = null; this.front = null;
    this.flutter = false;
    if (look.wings) {
      const full = off(w, h);
      drawLook(full.getContext('2d'), data, look, fit.ox, fit.oy, fit.s, { stage: false });
      this.splitWings(full);
      full.width = 0; full.height = 0;
      this.flutter = !/cape/.test(look.wings.id || '');
    }
    this.mask = off(w, h);
    drawDressMask(this.mask.getContext('2d'), data, look, fit.ox, fit.oy, fit.s);
    this.glitter = off(w, h);
    this.sheen = off(w, h);
    this.glints = glintPoints(data, look);
    this.tip = wandTip(data, look);
    this.trail = [];
    this.air = airOf(look.stage);
    this.particles = [];
    this.fish = [];
    this.rand = Math.random;
    this.waistY = fit.oy + 820 * fit.s;
  }
  splitWings(full) {
    const { w, h } = this;
    const A = full.getContext('2d').getImageData(0, 0, w, h);
    const B = this.doll.getContext('2d').getImageData(0, 0, w, h);
    const back = new ImageData(w, h), front = new ImageData(w, h);
    const a = A.data, b = B.data;
    let anyBack = false, anyFront = false;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] === 0) continue;
      const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]);
      if (d < 24) continue;
      const isBack = b[i + 3] < 200;
      const out = isBack ? back.data : front.data;
      out[i] = a[i]; out[i + 1] = a[i + 1]; out[i + 2] = a[i + 2]; out[i + 3] = a[i + 3];
      if (isBack) anyBack = true; else anyFront = true;
    }
    if (anyBack) { this.back = off(w, h); this.back.getContext('2d').putImageData(back, 0, 0); }
    if (anyFront) { this.front = off(w, h); this.front.getContext('2d').putImageData(front, 0, 0); }
  }
  spawn(n, rm) {
    const { w, h } = this;
    const sea = this.air === 'sea', ice = this.air === 'ice';
    const count = Math.round(n * (ice ? 1.6 : sea ? 0.9 : 1));
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: this.rand() * w, y: sea ? h * (0.3 + this.rand() * 0.9) : -20 - this.rand() * h * 0.9,
        vy: (rm ? 0.03 : 0.05 + this.rand() * 0.12) * h / 1000 * (sea ? -1.2 : 1),
        r: (ice ? 2.5 + this.rand() * 5 : sea ? 3 + this.rand() * 10 : 4 + this.rand() * 9) * w / 800,
        hue: ['#FFFFFF', '#FFF4C9', '#FFD6E7', '#DDF0FF'][Math.floor(this.rand() * 4)], tw: this.rand() * 6,
        drift: this.rand() * Math.PI * 2,
      });
    }
    if (sea && !rm) {
      for (let i = 0; i < 4; i++) {
        const dir = i % 2 ? -1 : 1;
        this.fish.push({ dir, x: this.rand() * w, y: h * (0.16 + 0.5 * this.rand()), r: (16 + this.rand() * 14) * w / 800,
          v: (0.025 + this.rand() * 0.03) * w / 1000, c: FISH[i % FISH.length], ph: this.rand() * 6 });
      }
    }
  }
  // her motion at time t: glide in, sway and breathe, all about her feet, uniform scale only
  pose(t, enter) {
    if (this.rm) return { a: 0, sc: 1, dy: 0, alpha: Math.min(1, enter * 1.6) };
    const e = enter >= 1 ? 1 : enter * enter * (3 - 2 * enter);
    return {
      a: Math.sin(t / 1300) * 0.012,
      sc: (0.9 + 0.1 * e) * (1 + Math.sin(t / 900) * 0.006),
      dy: (1 - e) * this.h * 0.04,
      alpha: Math.min(1, enter * 1.6),
    };
  }
  apply(ctx, P) {
    ctx.translate(this.cx, this.feetY + P.dy);
    ctx.rotate(P.a); ctx.scale(P.sc, P.sc);
    ctx.translate(-this.cx, -this.feetY);
  }
  drawBack(ctx, t, P) {
    if (!this.back) return;
    const lag = this.rm ? P : { ...P, a: Math.sin((t - 380) / 1300) * 0.016 };
    ctx.save();
    this.apply(ctx, lag);
    if (this.rm) ctx.drawImage(this.back, 0, 0);
    else if (this.flutter) {
      // wings beat: the wings alone narrow and widen a little about her spine
      const f = 1 - 0.05 * (0.5 + 0.5 * Math.sin(t / 150));
      ctx.translate(this.cx, 0); ctx.scale(f, 1); ctx.translate(-this.cx, 0);
      ctx.drawImage(this.back, 0, 0);
    } else {
      // a cape ripples below her waist, more towards its hem
      const top = Math.max(0, Math.floor(this.waistY));
      ctx.drawImage(this.back, 0, 0, this.w, top, 0, 0, this.w, top);
      const step = Math.max(4, Math.round(this.h / 220));
      const span = Math.max(1, this.feetY - top);
      const amp = 14 * this.fit.s;
      for (let y = top; y < this.h; y += step) {
        const k = Math.min(1, (y - top) / span);
        const dx = Math.sin(y / (160 * this.fit.s) - t / 380) * amp * k;
        const hh = Math.min(step, this.h - y);
        ctx.drawImage(this.back, 0, y, this.w, hh, dx, y, this.w, hh);
      }
    }
    ctx.restore();
  }
  drawAirBack(ctx, t, dt) {
    const { w, h } = this;
    if (this.air === 'ice') {
      // aurora shimmer across the sky
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const yy = h * (0.08 + k * 0.06) + Math.sin(t / 1700 + k) * h * 0.02;
        const g = ctx.createLinearGradient(0, yy - h * 0.06, 0, yy + h * 0.06);
        const c = ['120,255,214', '150,200,255', '214,170,255'][k];
        const al = (0.10 + 0.06 * Math.sin(t / 900 + k * 2)) * (this.rm ? 0.6 : 1);
        g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.5, `rgba(${c},${al})`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, yy - h * 0.06);
        for (let x = 0; x <= w; x += w / 12) ctx.lineTo(x, yy - h * 0.06 + Math.sin((x / w) * 6 + t / 1100 + k) * h * 0.025);
        ctx.lineTo(w, yy + h * 0.06); ctx.lineTo(0, yy + h * 0.06); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    } else if (this.air === 'sea') {
      // light rays from the surface, slowly breathing
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 5; k++) {
        const x0 = w * (0.1 + k * 0.2) + Math.sin(t / 2100 + k) * w * 0.04;
        const al = 0.07 + 0.05 * Math.sin(t / 1300 + k * 1.7);
        const g = ctx.createLinearGradient(0, 0, 0, h * 0.9);
        g.addColorStop(0, `rgba(255,255,240,${al})`); g.addColorStop(1, 'rgba(255,255,240,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(x0 - w * 0.03, 0); ctx.lineTo(x0 + w * 0.03, 0);
        ctx.lineTo(x0 + w * 0.12, h * 0.9); ctx.lineTo(x0 - w * 0.02, h * 0.9); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // a few small fish drift by behind her
      for (const f of this.fish) {
        f.x += f.v * f.dir * dt;
        if (f.dir > 0 && f.x > w + f.r * 3) f.x = -f.r * 3;
        if (f.dir < 0 && f.x < -f.r * 3) f.x = w + f.r * 3;
        const y = f.y + Math.sin(t / 700 + f.ph) * f.r * 0.6;
        ctx.save();
        ctx.translate(f.x, y); ctx.scale(f.dir, 1);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = f.c;
        ctx.beginPath(); ctx.ellipse(0, 0, f.r, f.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        const wag = Math.sin(t / 160 + f.ph) * f.r * 0.18;
        ctx.beginPath(); ctx.moveTo(-f.r * 0.8, 0); ctx.lineTo(-f.r * 1.6, -f.r * 0.55 + wag); ctx.lineTo(-f.r * 1.6, f.r * 0.55 + wag); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4A3355';
        ctx.beginPath(); ctx.arc(f.r * 0.45, -f.r * 0.12, f.r * 0.11, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else if (!this.rm) {
      // two soft spotlights that cross over her
      ctx.globalCompositeOperation = 'lighter';
      for (const side of [-1, 1]) {
        const ox = side < 0 ? w * 0.05 : w * 0.95;
        const ang = side * (0.32 + 0.22 * Math.sin(t / 1400 + (side > 0 ? Math.PI : 0)));
        const len = h * 1.1;
        const tx = ox - Math.sin(ang) * len, ty = Math.cos(ang) * len;
        const g = ctx.createLinearGradient(ox, 0, tx, ty);
        g.addColorStop(0, 'rgba(255,246,216,0.16)'); g.addColorStop(1, 'rgba(255,246,216,0)');
        ctx.fillStyle = g;
        const px = Math.cos(ang) * w * 0.09, py = Math.sin(ang) * w * 0.09;
        ctx.beginPath(); ctx.moveTo(ox, -10); ctx.lineTo(tx + px, ty + py); ctx.lineTo(tx - px, ty - py); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  drawAirFront(ctx, t, dt) {
    const { w, h } = this;
    for (const p of this.particles) {
      p.y += p.vy * dt;
      if (this.air === 'sea') {
        if (p.y < -20) { p.y = h + 20; p.x = this.rand() * w; }
        const x = p.x + Math.sin(t / 600 + p.drift) * p.r;
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1, p.r * 0.18);
        ctx.beginPath(); ctx.arc(x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.22, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      if (p.y > h + 20) { p.y = -20; p.x = this.rand() * w; }
      if (this.air === 'ice') {
        const x = p.x + Math.sin(t / 1100 + p.drift) * p.r * 4;
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      ctx.fillStyle = p.hue;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t / 160 + p.tw);
      sparkle(ctx, p.x, p.y, p.r);
    }
    ctx.globalAlpha = 1;
  }
  // a band of light that sweeps across her, kept to her own shape
  drawSheen(ctx, k) {
    if (!(k > 0 && k < 1)) return;
    const { w, h } = this;
    const g2 = this.sheen.getContext('2d');
    g2.globalCompositeOperation = 'source-over';
    g2.clearRect(0, 0, w, h);
    g2.drawImage(this.doll, 0, 0);
    if (this.front) g2.drawImage(this.front, 0, 0);
    g2.globalCompositeOperation = 'source-in';
    const x = -w * 0.3 + k * w * 1.6;
    const g = g2.createLinearGradient(x - w * 0.18, 0, x + w * 0.18, h * 0.35);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.11)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = g; g2.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.sheen, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  drawGlints(ctx, t, boost) {
    const s = this.fit.s;
    ctx.fillStyle = '#FFFFFF';
    this.glints.forEach((g, i) => {
      const ph = ((t / 1000 + i * 0.37) % 1.6) / 1.6;
      const k = Math.max(0, Math.sin(ph * Math.PI * 2)) * (0.6 + 0.4 * boost);
      if (k < 0.05) return;
      ctx.globalAlpha = k;
      sparkle(ctx, this.fit.ox + g.x * s, this.fit.oy + g.y * s, (26 + 22 * boost) * g.r * s * k);
    });
    ctx.globalAlpha = 1;
  }
  // the wand leaves a short trail of sparkles from its tip
  drawTrail(ctx, t, dt, P) {
    if (!this.tip) return;
    const s = this.fit.s;
    const dx = this.fit.ox + this.tip.x * s - this.cx, dy = this.fit.oy + this.tip.y * s - this.feetY;
    const ca = Math.cos(P.a), sa = Math.sin(P.a);
    const x = this.cx + (dx * ca - dy * sa) * P.sc, y = this.feetY + P.dy + (dx * sa + dy * ca) * P.sc;
    if (!this.rm && P.alpha >= 1 && dt > 0) {
      for (let i = 0; i < 2; i++) {
        this.trail.push({ x: x + Math.sin(t / 240) * 26 * s, y: y + Math.cos(t / 240) * 14 * s,
          vx: (this.rand() - 0.5) * 0.08 * s, vy: (0.02 + this.rand() * 0.05) * s,
          life: 1, r: (10 + this.rand() * 12) * s, c: ['#FFFFFF', '#FFE08A', '#F9B8D3', '#BDEBFF'][Math.floor(this.rand() * 4)] });
      }
    }
    this.trail = this.trail.filter((p) => p.life > 0);
    for (const p of this.trail) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt / 900;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.c;
      sparkle(ctx, p.x, p.y, p.r * (0.4 + 0.6 * p.life));
    }
    ctx.globalAlpha = 1;
  }
  draw(ctx, t, { spot = null, glitter = 0, burst = 0, flash = 0, dim = 0.18, starsCrown = 0, dt = 16, enter = 1, push = 0, sheen = -1, shine = 0 } = {}) {
    const { w, h } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const pale = this.air === 'ice' || this.air === 'sea';
    // a slow camera push towards her face
    const zoom = this.rm ? 1 : 1 + 0.06 * Math.max(0, Math.min(1, push));
    const fy = this.fit.oy + 520 * this.fit.s;
    ctx.translate(this.cx, fy); ctx.scale(zoom, zoom); ctx.translate(-this.cx, -fy);
    ctx.drawImage(this.stage, 0, 0);
    if (spot !== null) {
      ctx.fillStyle = `rgba(30, 10, 50, ${dim})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(spot, h * 0.55, 0, spot, h * 0.55, h * 0.5);
      // Ice and sea are pale already: full-strength light would bleach her face and the floor white.
      g.addColorStop(0, `rgba(255, 246, 216, ${pale ? 0.2 : 0.55})`);
      g.addColorStop(1, 'rgba(255, 246, 216, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    this.drawAirBack(ctx, t, dt);
    const P = this.pose(t, enter);
    ctx.globalAlpha = P.alpha;
    this.drawBack(ctx, t, P);
    ctx.save();
    this.apply(ctx, P);
    ctx.globalAlpha = P.alpha;
    ctx.drawImage(this.doll, 0, 0);
    if (this.front) ctx.drawImage(this.front, 0, 0);
    ctx.globalAlpha = 1;
    if (glitter > 0) {
      const gctx = this.glitter.getContext('2d');
      gctx.globalCompositeOperation = 'source-over';
      gctx.clearRect(0, 0, w, h);
      gctx.drawImage(this.mask, 0, 0);
      gctx.globalCompositeOperation = 'source-in';
      gctx.fillStyle = `rgba(255,255,255,${pale ? 0.06 : 0.25})`;
      gctx.fillRect(0, 0, w, h);
      gctx.fillStyle = '#FFFFFF';
      const n = 260;
      for (let i = 0; i < n; i++) {
        const px = ((i * 7919) % 1000) / 1000 * w, py = ((i * 104729) % 1000) / 1000 * h;
        const tw = 0.5 + 0.5 * Math.sin(t / 90 + i);
        sparkle(gctx, px, py, (2 + (i % 4) * 2.2) * tw * w / 900);
      }
      ctx.globalAlpha = glitter;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.glitter, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    if (P.alpha >= 1) {
      this.drawSheen(ctx, sheen);
      this.drawGlints(ctx, t, shine);
    }
    ctx.restore();
    this.drawTrail(ctx, t, dt, P);
    if (burst > 0) {
      const by = this.fit.oy + 1050 * this.fit.s;
      const g = ctx.createRadialGradient(this.cx, by, 0, this.cx, by, h * 0.55 * burst + 1);
      g.addColorStop(0, `rgba(255,255,255,${(pale ? 0.2 : 0.55) * (1 - burst)})`);
      g.addColorStop(0.6, `rgba(255,214,231,${(pale ? 0.15 : 0.35) * (1 - burst)})`);
      g.addColorStop(1, 'rgba(255,214,231,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (starsCrown > 0) {
      const cy = this.fit.oy + 150 * this.fit.s, r = 230 * this.fit.s;
      ctx.fillStyle = '#FFE08A'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
      ctx.globalAlpha = starsCrown;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        star(ctx, this.cx + r * Math.cos(a), cy + r * 0.45 * Math.sin(a), 20 * this.fit.s * 2, t / 900);
        ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    this.drawAirFront(ctx, t, dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  }
}

// ---------- the photo card ----------
function dateText(t) {
  try { return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawCard(ctx, data, entry, w, h) {
  const look = entry.look;
  const doll = data.dolls.find((d) => d.id === look.doll) || data.dolls[0];
  const u = w / 300;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  // sparkly frame
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#F9B8D3'); g.addColorStop(0.5, '#DCC6F5'); g.addColorStop(1, '#FFE08A');
  roundRect(ctx, 0, 0, w, h, 18 * u); ctx.fillStyle = g; ctx.fill();
  const pad = 14 * u, footer = 56 * u;
  const iw = w - pad * 2, ih = h - pad * 2 - footer;
  ctx.save();
  roundRect(ctx, pad, pad, iw, ih, 12 * u); ctx.clip();
  ctx.translate(pad, pad);
  const fit = fitDoll(data, iw, ih, 4 * u);
  drawStage(ctx, data, look.stage, iw, ih, fit.oy + data.rig.feetY * fit.s, fit.s);
  drawLook(ctx, data, look, fit.ox, fit.oy, fit.s, { stage: false, thumb: w < 400 });
  ctx.restore();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3 * u;
  roundRect(ctx, pad, pad, iw, ih, 12 * u); ctx.stroke();
  // frame twinkles
  ctx.fillStyle = '#FFFFFF';
  const rnd = (i) => ((i * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 26; i++) {
    const side = i % 4, k = rnd(i + 3);
    const x = side === 0 ? k * w : side === 1 ? w - pad / 2 : side === 2 ? k * w : pad / 2;
    const y = side === 0 ? pad / 2 : side === 1 ? k * (h - footer) : side === 2 ? h - footer + 6 * u : k * (h - footer);
    ctx.globalAlpha = 0.7 + rnd(i) * 0.3;
    sparkle(ctx, x, y, (3 + rnd(i + 9) * 4) * u);
  }
  ctx.globalAlpha = 1;
  // name and date
  ctx.fillStyle = '#5A2E62';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${22 * u}px ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif`;
  ctx.fillText(doll.name, w / 2, h - footer + 22 * u);
  ctx.font = `500 ${13 * u}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
  const theme = matchedTheme(data, look);
  ctx.fillText(theme ? `Full coord!  ${dateText(entry.t)}` : dateText(entry.t), w / 2, h - footer + 44 * u);
  ctx.fillStyle = '#FFE08A'; ctx.strokeStyle = '#B98A2B'; ctx.lineWidth = 1.5 * u;
  star(ctx, w / 2 - 70 * u, h - footer + 22 * u, 9 * u); ctx.fill(); ctx.stroke();
  star(ctx, w / 2 + 70 * u, h - footer + 22 * u, 9 * u); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ---------- Show time ----------
// opts: { makeCard: bool, flyTo: () => {x, y} in CSS px, onCard(entry), onTaken(), entry }
export function runShowTime(canvas, data, look, opts = {}) {
  const { w, h, dpr } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d');
  const rm = reducedMotion();
  const scene = new Scene(data, look, w, h, rm);
  scene.spawn(rm ? 14 : 46, rm);
  const full = !!matchedTheme(data, look);
  const entry = opts.entry || { id: `c${Date.now().toString(36)}`, t: Date.now(), look: JSON.parse(JSON.stringify(look)) };
  const cw = Math.min(w * 0.5, h * 0.42), ch = cw * 1.5;
  const card = off(cw, ch);
  let cardMade = false, taken = false, last = performance.now(), start = last;
  let raf = 0, stopped = false;
  const T = { enter: 900, spotEnd: 1700, gl0: 1500, gl1: 2600, sh0: 2550, sh1: 3200, flash: 3200, card: 3350, fly0: 3800, fly1: 4300 };
  play('fanfare');
  return new Promise((resolve) => {
    const frame = (now) => {
      if (stopped) return;
      const t = now - start, dt = Math.min(48, now - last);
      last = now;
      const spot = rm ? w / 2 : t < T.spotEnd ? w * (0.15 + 0.7 * (t / T.spotEnd)) : w / 2 + Math.sin((t - T.spotEnd) / 900) * w * 0.08;
      const glitter = t < T.gl0 ? 0 : t < T.gl1 ? Math.sin(((t - T.gl0) / (T.gl1 - T.gl0)) * Math.PI) : 0;
      const burst = t > 1900 && t < 2700 ? (t - 1900) / 800 : 0;
      const enter = Math.min(1, t / T.enter);
      const sheen = (t - T.sh0) / (T.sh1 - T.sh0);
      const shine = t > T.sh0 && t < T.flash + 400 ? 1 : 0;
      const push = Math.min(1, t / T.flash);
      // single soft white fade: up over 180 ms, down over 500 ms; never repeats
      const ft = t - T.flash;
      const peak = rm ? 0.35 : 0.72;
      const flash = ft < 0 ? 0 : ft < 180 ? (ft / 180) * peak : ft < 680 ? peak * (1 - (ft - 180) / 500) : 0;
      scene.draw(ctx, t, { spot, glitter, burst, flash, enter, push, sheen, shine, starsCrown: full && t > 2600 ? Math.min(1, (t - 2600) / 400) : 0, dt });
      if (opts.noCard) {
        if (t >= T.flash + 700) taken = true;
      } else if (t >= T.flash && !cardMade) {
        cardMade = true;
        play('click');
        drawCard(card.getContext('2d'), data, entry, card.width, card.height);
        if (opts.onCard) opts.onCard(entry);
      }
      if (cardMade && !taken) {
        // the card appears, then flies to the album corner
        let x = (w - cw) / 2, y = (h - ch) / 2, sc = 1, a = 1;
        if (t < T.fly0) { const k = Math.min(1, (t - T.card) / 300); sc = 1.15 - 0.15 * Math.max(0, k); a = Math.max(0, k); }
        else {
          const k = Math.min(1, (t - T.fly0) / (T.fly1 - T.fly0));
          const e = k * k * (3 - 2 * k);
          const dest = opts.flyTo ? opts.flyTo() : { x: w / dpr - 60, y: 60 };
          const dx = dest.x * dpr - w / 2, dy = dest.y * dpr - h / 2;
          if (rm) { a = 1 - e; } else { x += dx * e; y += dy * e; sc = 1 - 0.85 * e; }
          if (k >= 1) { taken = true; if (opts.onTaken) opts.onTaken(entry); }
        }
        if (!taken) {
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(x + cw / 2, y + ch / 2); ctx.scale(sc, sc); ctx.rotate(rm ? 0 : -0.04);
          ctx.shadowColor = 'rgba(60,20,70,0.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
          ctx.drawImage(card, -cw / 2, -ch / 2);
          ctx.restore();
        }
      }
      if (taken) {
        stopped = true;
        cancelAnimationFrame(raf);
        // leave the finished stage on screen, sparkles still, until a tap
        scene.draw(ctx, t, { spot: w / 2, starsCrown: full ? 1 : 0, dt: 0, push: 1 });
        resolve(entry);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });
}

// ---------- the fashion show ----------
// Every saved look in turn on its stage, ~4 s each, until stop() is called.
export function runFashionShow(canvas, data, entries) {
  const { w, h } = sizeCanvas(canvas);
  const ctx = canvas.getContext('2d');
  const rm = reducedMotion();
  const PER = 4000;
  let scene = null, prev = null, start = performance.now(), last = start, stopped = false, raf = 0, idx = -1;
  const buf = off(w, h);
  const make = (k) => {
    const entry = entries[k % entries.length];
    const s = new Scene(entry.data || data, entry.look, w, h, rm);
    s.spawn(rm ? 10 : 30, rm);
    return s;
  };
  const frame = (now) => {
    if (stopped) return;
    const t = now - start, dt = Math.min(48, now - last);
    last = now;
    const k = Math.floor(t / PER);
    if (k !== idx) { prev = scene; idx = k; scene = make(k); if (k > 0) play('wear'); }
    const lt = t - k * PER;
    // each look glides in, then the light sweeps over her and her jewels glint
    scene.draw(ctx, t, { spot: rm ? w / 2 : w / 2 + Math.sin(t / 700) * w * 0.18, dt,
      enter: Math.min(1, lt / 800), push: lt / PER, sheen: (lt - 1600) / 900, shine: lt > 1600 ? 1 : 0 });
    if (prev && lt < 500) {
      // cross-fade from the previous look
      prev.draw(buf.getContext('2d'), t, { spot: w / 2, dt: 0, push: 1 });
      ctx.globalAlpha = 1 - lt / 500;
      ctx.drawImage(buf, 0, 0);
      ctx.globalAlpha = 1;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
