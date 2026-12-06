(() => {
  "use strict";
  const { TILE, mix, clamp } = Dewskip;
  const TAU = Math.PI * 2;
  const INK = "#3a2d47";
  const SWEET = ["#ff819d", "#ffc354", "#87dbdb", "#c5a1f6"];
  const BOOST = { nectar: "#ffc450", pollen: "#ff9cbc", cloak: "#87dfef", bud: "#ffc5e6", tug: "#d2adff" };

  function oval(ctx, x, y, rx, ry, color, rotation = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
    ctx.fill();
  }

  function line(ctx, x, y, toX, toY, color, width) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(toX, toY);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  function leaf(ctx, x, y, size, color, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(size * 0.45, -size * 0.8, size, -size * 0.2);
    ctx.quadraticCurveTo(size * 0.55, size * 0.38, 0, 0);
    ctx.fill();
    line(ctx, 1, 0, size * 0.66, -size * 0.16, "#ffffff45", 1);
    ctx.restore();
  }

  function star(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
    ctx.fill();
  }

  function flower(ctx, x, y, r, petals, middle) {
    for (let i = 0; i < 5; i++) {
      const angle = i * TAU / 5 - Math.PI / 2;
      oval(ctx, x + Math.cos(angle) * r * 0.62, y + Math.sin(angle) * r * 0.62,
        r * 0.61, r * 0.42, petals, angle);
    }
    oval(ctx, x, y, r * 0.43, r * 0.43, middle);
    oval(ctx, x - r * 0.12, y - r * 0.14, r * 0.13, r * 0.12, "#fff6d8");
  }

  function eyes(ctx, x, y, gap, r, asleep) {
    if (asleep) {
      line(ctx, x - gap - r, y + 1, x - gap + r, y + 1, INK, 1.6);
      line(ctx, x + gap - r, y + 1, x + gap + r, y + 1, INK, 1.6);
      return;
    }
    oval(ctx, x - gap, y, r * 0.75, r, INK);
    oval(ctx, x + gap, y, r * 0.75, r, INK);
    oval(ctx, x - gap - r * 0.19, y - r * 0.3, r * 0.29, r * 0.29, "#fff7e5");
    oval(ctx, x + gap - r * 0.19, y - r * 0.3, r * 0.29, r * 0.29, "#fff7e5");
  }

  function smile(ctx, x, y, size) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.quadraticCurveTo(x, y + size * 1.5, x + size, y);
    ctx.stroke();
  }

  function kip(ctx, x, y, p, time, reduced) {
    const step = p.ground && Math.abs(p.vx) > 15 ? Math.sin(p.phase) : 0;
    const airborne = p.ground ? 0 : clamp(-p.vy / 2400, -0.13, 0.17);
    const squash = p.squash * 0.94;
    const faceWall = !p.ground && p.wall && !p.wallLock;
    ctx.save();
    ctx.translate(x, y - 2);
    if (p.invul > 0 && !reduced && Math.floor(p.invul * 12) % 2) ctx.globalAlpha *= 0.48;
    if (p.invul > 0 && reduced) oval(ctx, 0, -19, 21, 22, "#ffe6ed85");
    if (p.boost === "cloak") oval(ctx, 0, -18, 22, 23, "#a7ecff94");
    ctx.scale(p.direction * (1 + squash - airborne), 1 - squash + airborne);
    if (faceWall) ctx.rotate(p.vy < 0 ? 0.22 : -0.14);
    oval(ctx, -7 - step * 6, -3 - Math.max(0, step) * 3, 6.8, 4.1, "#3e8c68", -0.18);
    oval(ctx, 7 + step * 6, -3 + Math.min(0, step) * 3, 6.8, 4.1, "#38845e", 0.2);
    leaf(ctx, -11, -13, 15, "#479e68", 2.84 + step * 0.39);
    leaf(ctx, 10, -15, 16, "#61b975", p.pose > 0 ? -0.06 : -0.61 - step * 0.45);

    const bob = p.ground ? -Math.abs(step) * 1.4 : 0;
    ctx.translate(0, -18 + bob);
    oval(ctx, 0, 0, 16, 15, "#b84777");
    oval(ctx, 0, -2, 14.8, 13.8, "#f48bad");
    oval(ctx, 1, 2, 11.5, 9.5, "#ffd0bc");
    oval(ctx, -9, -8, 4.5, 2.4, "#ffe8db", -0.57);
    leaf(ctx, -1, -11, 13, "#4b9968", -1.87);
    leaf(ctx, 0, -12, 10, "#80c980", -0.65);
    oval(ctx, -5.3, 5, 2.6, 1.5, "#ef8f96");
    oval(ctx, 10.3, 5, 2.5, 1.5, "#ef8f96");
    eyes(ctx, 2.2, 1.4, 4.8, 2.6, !reduced && p.ground && time % 4.7 > 4.58);
    if (p.pose > 0) oval(ctx, 11, 6, 2.6, 2.1, INK);
    else smile(ctx, 3, 6, 2.4);
    ctx.restore();
  }

  function pestArt(ctx, pest, x, y, time, reduced) {
    const nap = pest.nap;
    const t = reduced ? 0 : time * 7 + pest.phase;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pest.direction, 1);
    if (nap) {
      const settle = Math.min(nap / 0.38, 1);
      ctx.translate(reduced ? 0 : Math.sin(settle * Math.PI) * 10, reduced ? 0 : -Math.sin(settle * Math.PI) * 11);
      ctx.rotate(reduced ? 0 : Math.sin(settle * Math.PI * 2.5) * (1 - settle) * 2.4);
      ctx.scale(1.06, 0.77);
    }
    if (pest.type === "grubble") {
      for (let i = 0; i < 3; i++) {
        const px = -11 + i * 7;
        oval(ctx, px, -2, 4, 2.6, "#748340");
        oval(ctx, px, -8 + Math.sin(t + i) * (nap ? 0 : 1.3), 8, 7.6, i % 2 ? "#c4da70" : "#9dbd55");
      }
      oval(ctx, 8, -11, 9, 9, "#d2e889");
      line(ctx, 8, -17, 11, -22, "#758e47", 2);
      eyes(ctx, 10, -12, 3.2, 2.15, nap);
      smile(ctx, 12, -7, 2);
    } else if (pest.type === "ant") {
      for (let i = 0; i < 3; i++) line(ctx, -11 + i * 7, -8, -13 + i * 7 + Math.sin(t + i) * 3, -1, "#834b65", 2);
      oval(ctx, -8, -10, 10, 9, "#b86370");
      oval(ctx, 5, -13, 11, 10, "#e99085");
      line(ctx, 7, -20, 4, -26, "#965471", 2);
      line(ctx, 11, -20, 14, -26, "#965471", 2);
      eyes(ctx, 6, -13, 3.5, 2.4, nap);
      if (!nap) {
        ctx.save();
        ctx.translate(11, -8);
        ctx.rotate(-0.63);
        oval(ctx, 3, -4, 6.4, 14, "#bf5798");
        oval(ctx, 3, -5, 4.9, 11.7, "#ff9dc9");
        line(ctx, 2, -3, 3, -13, "#ffe6e9", 1.5);
        ctx.restore();
      }
    } else if (pest.type === "moth") {
      const flutter = nap ? 0.46 : 0.74 + 0.25 * Math.sin(t * 2.7);
      oval(ctx, -9, -18, 12 * flutter, 10, "#d9bafa", 0.4);
      oval(ctx, 9, -18, 12 * flutter, 10, "#efcffc", -0.4);
      oval(ctx, -8, -19, 3.1, 4.5, "#fff1da", 0.4);
      oval(ctx, 8, -19, 3.1, 4.5, "#fff1da", -0.4);
      oval(ctx, 0, -11, 10, 11, "#bda0e2");
      oval(ctx, 0, -12, 8.6, 8.3, "#ffe4e4");
      eyes(ctx, 0.6, -13, 3.5, 2, nap);
    } else if (pest.type === "thorn") {
      ctx.fillStyle = "#a85163";
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const angle = i * TAU / 12;
        const r = i % 2 ? 11 : 16;
        ctx.lineTo(Math.cos(angle) * r, -12 + Math.sin(angle) * r * 0.75);
      }
      ctx.fill();
      oval(ctx, 0, -12, 11, 10, "#ee9378");
      leaf(ctx, 0, -21, 10, "#79bd65", -0.52);
      leaf(ctx, 0, -21, 8, "#a5cc71", -2.6);
      eyes(ctx, 0, -12, 3.8, 2.3, nap);
    } else {
      oval(ctx, 2, -5, 17, 5, "#76b291");
      oval(ctx, -5, -12, 12, 12, "#c777a2");
      oval(ctx, -5, -12, 10, 10, "#f1a8bb");
      ctx.strokeStyle = "#b96798";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(-5, -12, 6, 0.9, 6);
      ctx.stroke();
      oval(ctx, -5, -12, 2.1, 2.1, "#c06e98");
      oval(ctx, 12, -8, 7, 7, "#a5d6a0");
      line(ctx, 13, -11, 15, -18, "#689e81", 1.9);
      eyes(ctx, 13, -8, 2.6, 1.8, nap);
    }
    ctx.restore();
    if (nap > 0.32) {
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillStyle = "#543567";
      ctx.fillText("z", x + 8, y - 25);
      ctx.fillText("z", x + 15, y - 32);
    }
  }

  function sweetArt(ctx, x, y, number, time, reduced, rhythm) {
    const bob = reduced ? 0 : Math.sin(time * (rhythm >= 0 ? 19 - 5 * rhythm : 3.1) + number) * 2.8;
    y += bob;
    const color = SWEET[number % SWEET.length];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x - 14, y - 6);
    ctx.lineTo(x - 13, y + 6);
    ctx.lineTo(x + 13, y - 6);
    ctx.lineTo(x + 14, y + 6);
    ctx.lineTo(x + 6, y);
    ctx.fill();
    oval(ctx, x, y, 9, 8, "#873b64");
    oval(ctx, x, y - 1, 8.3, 7.5, color);
    oval(ctx, x - 2.3, y - 3.1, 3.6, 1.8, "#fff9ed", -0.28);
    if (reduced || (time * 2 + number * 0.67) % 4 < 1.1) {
      star(ctx, x + 9, y - 9, reduced ? 2.7 : 4, "#fffde2");
    }
  }

  function tileStamps() {
    const sheet = document.createElement("canvas");
    sheet.width = 4 * TILE;
    sheet.height = 4 * TILE;
    const ctx = sheet.getContext("2d");
    for (let kind = 0; kind < 4; kind++) {
      for (let style = 0; style < 4; style++) {
        ctx.save();
        ctx.translate(style * TILE, kind * TILE);
        if (kind === 3) {
          stemBody(ctx, style);
          // A soft petal rim marks the top of a climbable stem.
          ctx.fillStyle = "#f6a9c4";
          ctx.beginPath();
          ctx.moveTo(0, 9);
          for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(i * 8 + 4, 17, i * 8 + 8, 9);
          ctx.lineTo(32, 0);
          ctx.lineTo(0, 0);
          ctx.fill();
          ctx.fillStyle = "#ffd3e2";
          ctx.fillRect(0, 0, 32, 4);
          line(ctx, 1, 1.5, 31, 1.5, "#fff4f8b0", 1.5);
          ctx.restore();
          continue;
        }
        const base = kind === 0 ? "#8e6170" : kind === 1 ? "#509b68" : "#c36e7e";
        const top = kind === 0 ? "#92c265" : kind === 1 ? "#b6d576" : "#ffac9b";
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, 32, 32);
        const shade = ctx.createLinearGradient(0, 0, 0, 32);
        shade.addColorStop(0, "#3e234433");
        shade.addColorStop(1, "#3e234400");
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 32, 32);
        for (let dot = 0; dot < 4; dot++) {
          oval(ctx, (dot * 13 + style * 9) % 29 + 2, 14 + (dot * 19 + style * 3) % 17,
            1.7 + dot * 0.3, 0.9, "#ffddc94a", 0.32);
        }
        ctx.fillStyle = top;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(32, 0);
        ctx.lineTo(32, 8);
        ctx.bezierCurveTo(23, 14, 19, 5, 13, 10);
        ctx.quadraticCurveTo(7, 15, 0, 8);
        ctx.fill();
        line(ctx, 1, 1.5, 31, 1.5, "#fff1ab8c", 1.5);
        if (style === 1 || kind === 2) leaf(ctx, 16, 11, 10, "#fff0bc65", -0.38);
        ctx.restore();
      }
    }
    return sheet;
  }

  function stemBody(ctx, style) {
    ctx.fillStyle = "#4d9a66";
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = "#6fb878";
    ctx.fillRect(4, 0, 7, 32);
    ctx.fillStyle = "#9bd38f";
    ctx.fillRect(6, 0, 2.5, 32);
    ctx.fillStyle = "#3b7f56";
    ctx.fillRect(24, 0, 8, 32);
    if (style === 2) {
      line(ctx, 3, 27, 29, 23, "#3b7f5688", 2);
      leaf(ctx, 30, 22, 14, "#7cc27c", -0.5);
    }
  }

  // Soil gets darker with depth and carries a few pebbles and roots, so a
  // deep bank reads as earth rather than one flat block.
  function soilStamps() {
    const sheet = document.createElement("canvas");
    sheet.width = 4 * TILE;
    sheet.height = 4 * TILE;
    const ctx = sheet.getContext("2d");
    const bands = ["#835a6b", "#744e62", "#654459"];
    for (let band = 0; band < 3; band++) {
      for (let style = 0; style < 4; style++) {
        ctx.save();
        ctx.translate(style * TILE, band * TILE);
        ctx.fillStyle = bands[band];
        ctx.fillRect(0, 0, 32, 32);
        for (let dot = 0; dot < 3; dot++) {
          const x = (dot * 11 + style * 7 + band * 5) % 26 + 3;
          const y = (dot * 9 + style * 13 + band * 3) % 24 + 4;
          oval(ctx, x, y, 2.6 + (dot + style) % 3, 1.7 + dot * 0.3, band ? "#5a3c5040" : "#a87a8640", dot);
        }
        if (style === (band + 1) % 4) {
          oval(ctx, 7 + band * 7, 10 + band * 6, 3.6, 2.6, "#a98a93aa", 0.2);
          oval(ctx, 6.4 + band * 7, 9.2 + band * 6, 1.8, 1, "#d7c0c288");
        }
        if (band === 0 && style % 2) {
          ctx.strokeStyle = "#5f8f5f88";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(6 + style * 3, 0);
          ctx.quadraticCurveTo(12 + style * 2, 10, 8 + style * 3, 20);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    for (let style = 0; style < 4; style++) {
      ctx.save();
      ctx.translate(style * TILE, 3 * TILE);
      stemBody(ctx, style);
      ctx.restore();
    }
    return sheet;
  }

  function hills(ctx, width, height, cx, cy, near) {
    const span = near ? 305 : 411;
    const offset = cx * (near ? 0.32 : 0.19);
    const first = Math.floor(offset / span) - 1;
    const base = height * (near ? 0.86 : 0.73) - (cy - 80) * (near ? 0.14 : 0.09);
    ctx.fillStyle = near ? "#76a66a75" : "#b2ba7290";
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(first * span - offset, base);
    for (let i = first; i * span - offset < width + span; i++) {
      const x = i * span - offset;
      const peak = 65 + Math.sin(i * 91.4) * 26;
      ctx.bezierCurveTo(x + span * 0.27, base - peak, x + span * 0.73, base - peak, x + span, base);
    }
    ctx.lineTo(width + span, height);
    ctx.closePath();
    ctx.fill();

    if (!near) return;
    const step = 94;
    const start = Math.floor(offset / step);
    for (let i = start; i * step - offset < width + 32; i++) {
      const x = i * step - offset;
      const y = base - 31 + Math.sin(i * 1.31) * 28;
      const len = 18 + Math.cos(i * 3) * 11;
      line(ctx, x, y + len, x + 3, y, "#427b6073", 3);
      leaf(ctx, x, y + len * 0.55, 10, "#427b6069", 2.9);
      flower(ctx, x + 3, y, 5 + (Math.abs(i) % 3), "#e1b6939c", "#fff2b294");
    }
  }

  function hummArt(ctx, x, y, rhythm, time, reduced) {
    const asleep = rhythm === 3;
    const flutter = reduced || asleep ? 0.2 : Math.sin(time * (24 - rhythm * 6));
    y += reduced || asleep ? 6 : Math.sin(time * (3.5 - rhythm * 0.67)) * 5;
    oval(ctx, x - 33, y - 6, 24, 11, "#f9f4dce0", 0.52 + flutter * 0.44);
    oval(ctx, x + 33, y - 6, 24, 11, "#f9f4dce0", -0.52 - flutter * 0.44);
    oval(ctx, x, y, 37, 28, "#975b59");
    oval(ctx, x, y - 2, 35, 27, "#f3ac54");
    oval(ctx, x, y - 9, 29, 19, "#ffd782");
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 35, 27, 0, 0, TAU);
    ctx.clip();
    oval(ctx, x, y + 17, 36, 7, "#aa725a");
    oval(ctx, x, y + 29, 35, 5, "#aa725a");
    ctx.restore();
    line(ctx, x - 13, y - 24, x - 19, y - 34, "#975b59", 3);
    line(ctx, x + 13, y - 24, x + 19, y - 34, "#975b59", 3);
    oval(ctx, x - 19, y - 35, 3.6, 3.6, "#bd7565");
    oval(ctx, x + 19, y - 35, 3.6, 3.6, "#bd7565");
    eyes(ctx, x, y - 5, 8.5, 3.8, asleep);
    oval(ctx, x - 16, y + 1, 5, 2.3, "#ed9a7f");
    oval(ctx, x + 16, y + 1, 5, 2.3, "#ed9a7f");
    if (asleep) {
      oval(ctx, x, y + 5, 3.4, 3.7, "#975b59");
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.fillStyle = "#5c3c62";
      ctx.fillText("z z", x + 38, y - 25);
    } else {
      smile(ctx, x, y + 3, 4);
    }
  }

  function gateArt(ctx, x, y, g) {
    for (let side = -1; side <= 1; side += 2) {
      ctx.strokeStyle = "#438459";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x + side * 39, y);
      ctx.quadraticCurveTo(x + side * 45, y - 59, x, y - 79);
      ctx.stroke();
      leaf(ctx, x + side * 38, y - 19, 22, "#71b871", side > 0 ? -0.6 : -2.54);
      leaf(ctx, x + side * 36, y - 42, 19, "#a3c67b", side > 0 ? -0.83 : -2.31);
    }
    if (!g.open) {
      oval(ctx, x, y - 34, 26, 20, "#684c68");
      leaf(ctx, x + 15, y - 25, 33, "#b979a2", -2.4);
      leaf(ctx, x - 15, y - 25, 33, "#e18bb3", -0.71);
    } else {
      oval(ctx, x, y - 33, 27, 31, "#fff9bdad");
      star(ctx, x, y - 37, 15, "#fffde5");
    }
    flower(ctx, x, y - 79, 13, g.open ? "#ffc0cf" : "#b9a0c9", "#ffde7b");
    ctx.fillStyle = "#3e3350";
    ctx.fillRect(x - 49, y - 118, 98, 25);
    ctx.fillStyle = "#fff7df";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(g.open ? "Gate open!" : `${Math.min(g.main, g.level.gate)} / ${g.level.gate} sweets`, x, y - 101);
    ctx.textAlign = "left";
  }

  class Art {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.ground = tileStamps();
      this.soil = soilStamps();
      this.bg = new Image();
      this.bg.src = "./assets/bg/bg-meadow.webp";
      this.width = 1024;
      this.height = 768;
      this.zoom = 1;
      this.ratio = 1;
    }

    resize() {
      const width = this.canvas.clientWidth;
      const height = this.canvas.clientHeight;
      if (!width || !height) return false;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      // About 19 tiles across and 17.5 tall at most, so Kip reads at iPad size.
      this.zoom = clamp(Math.min(width / 600, height / 560), 0.55, 1.6);
      this.width = width / this.zoom;
      this.height = height / this.zoom;
      this.ratio = ratio * this.zoom;
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
        this.canvas.width = pixelWidth;
        this.canvas.height = pixelHeight;
      }
      return true;
    }

    far(c, cx, cy, reduced) {
      const { width, height, bg } = this;
      c.fillStyle = "#e4efbd";
      c.fillRect(0, 0, width, height);
      if (bg.naturalWidth) {
        const factor = Math.max(width / bg.naturalWidth, height / bg.naturalHeight) * 1.09;
        const span = bg.naturalWidth * factor;
        const tall = bg.naturalHeight * factor;
        const y = (height - tall) * 0.5 - clamp((cy - 80) * 0.044, -28, 28);
        const shift = cx * (reduced ? 0.024 : 0.085);
        const tile = Math.floor(shift / span);
        for (let i = tile; i * span - shift < width; i++) {
          const x = i * span - shift;
          c.save();
          c.translate(x + (i % 2 ? span : 0), 0);
          if (i % 2) c.scale(-1, 1);
          c.drawImage(bg, 0, Math.min(0, y), span + 1, tall + Math.max(0, height - y - tall));
          c.restore();
        }
      }
      hills(c, width, height, cx, cy, false);
      hills(c, width, height, cx, cy, true);
    }

    terrain(c, g, left, right, top, bottom) {
      const h = g.level.height;
      const firstX = Math.max(0, Math.floor(left / TILE));
      const lastX = Math.min(g.level.width - 1, Math.floor(right / TILE));
      const firstY = Math.max(0, Math.floor(top / TILE));
      const lastY = Math.floor(bottom / TILE);
      // Below the level floor, solid columns carry on as deep soil.
      const at = (col, row) => row < h ? g.tile(col, row) : g.tile(col, h - 1) && 1;
      for (let row = firstY; row <= lastY; row++) {
        for (let col = firstX; col <= lastX; col++) {
          const tile = at(col, row);
          if (!tile) continue;
          const x = col * TILE;
          const y = row * TILE;
          if (at(col, row - 1)) {
            const band = tile === 4 ? 3 : !at(col, row - 2) ? 0 : !at(col, row - 3) ? 1 : 2;
            const style = ((col * 2654435761) ^ (row * 40503)) >>> 0;
            c.drawImage(this.soil, (style % 4) * TILE, band * TILE, TILE, TILE, x, y, TILE + 0.5, TILE + 0.5);
            const edge = tile === 4 ? "#2f6a48" : "#4f354a";
            if (!at(col - 1, row)) {
              c.fillStyle = edge;
              c.fillRect(x, y, 3, TILE + 0.5);
            }
            if (!at(col + 1, row)) {
              c.fillStyle = edge;
              c.fillRect(x + TILE - 3, y, 3, TILE + 0.5);
            }
          } else {
            if ((tile === 2 || tile === 3) && col % 3 === 0) {
              line(c, x + 13, y + 23, x + 21, y + 55, "#529864", 4);
              leaf(c, x + 19, y + 44, 19, "#80bc78", -0.42);
            }
            c.drawImage(this.ground, (col % 4) * TILE, (tile - 1) * TILE, TILE, TILE, x, y, TILE + 0.6, TILE + 0.5);
            if (tile === 1 && col % 4 === 0) {
              line(c, x + 8, y + 1, x + 8, y - 9, "#579b59", 2);
              flower(c, x + 8, y - 10, 4.6, col % 8 === 0 ? "#f7b4cd" : "#fff2ba", "#e7b95e");
            }
          }
        }
      }
    }

    draw(g, alpha, reduced) {
      const { ctx: c, ratio, width, height } = this;
      const camera = g.camera;
      const cx = mix(camera.px, camera.x, alpha);
      const cy = mix(camera.py, camera.y, alpha);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.far(c, cx, cy, reduced);
      const shake = reduced ? 0 : Math.sin(camera.shake * 95) * camera.shake * 22;
      c.save();
      c.translate(-cx + shake, -cy);
      const left = cx - 64;
      const right = cx + width + 64;
      for (let col = Math.max(0, Math.floor(left / TILE)); col <= Math.floor(right / TILE); col++) {
        if (!g.tile(col, 20)) {
          const x = (col + 0.5) * TILE;
          const y = TILE * 20.65 + (col % 2 ? 12 : 0);
          leaf(c, x, y + 9, 22, "#72aa79", -0.4);
          leaf(c, x, y + 8, 18, "#8db879", -2.7);
          flower(c, x, y, 13, "#f8b6cf", "#ffe389");
        }
      }
      this.terrain(c, g, left, right, cy - 64, cy + height + 64);
      for (const [column, row] of g.level.signs) {
        const x = (column + 0.5) * TILE;
        if (x < left || x > right) continue;
        const y = row * TILE;
        line(c, x, y, x, y - 23, "#856258", 3);
        oval(c, x, y - 23, 10, 8, "#a56682");
        oval(c, x, y - 24, 9, 7, "#ffeac2");
        star(c, x, y - 24, 4, "#a46c87");
      }
      for (let i = 0; i < g.sweets.length; i++) {
        const s = g.sweets[i];
        if (s.got || s.x <= left || s.x >= right) continue;
        const nearHumm = g.humm && g.rhythm < 3 && Math.abs(s.x - g.humm.x) < TILE * 13;
        sweetArt(c, s.x, s.y, i, g.time, reduced, nearHumm ? g.rhythm : -1);
      }
      for (const f of g.flowers) {
        if (f.x < left || f.x > right) continue;
        line(c, f.x, f.y, f.x, f.y - 32, "#428565", 5);
        leaf(c, f.x, f.y - 12, 19, "#95c568", 2.8);
        leaf(c, f.x, f.y - 16, 20, "#80b96e", -0.35);
        if (f.open) flower(c, f.x, f.y - 35, 15, "#fcacd6", "#ffda71");
        else {
          oval(c, f.x, f.y - 32, 11, 13, "#a55788");
          oval(c, f.x - 1, f.y - 34, 8, 10, "#ed96b3");
        }
      }
      for (const pest of g.pests) {
        if (pest.x > left && pest.x < right) pestArt(c, pest, mix(pest.px, pest.x, alpha),
          mix(pest.py, pest.y, alpha), g.time, reduced);
      }
      for (const target of g.targets) {
        if (target.got || target.x < left || target.x > right) continue;
        oval(c, target.x, target.y, 13, 13, "#ad7fa1");
        for (let i = 0; i < 6; i++) {
          const angle = i * TAU / 6;
          oval(c, target.x + Math.cos(angle) * 8, target.y + Math.sin(angle) * 8, 6, 6, "#f7dbea");
        }
        oval(c, target.x, target.y, 5.4, 5.4, "#e1a1be");
      }
      for (const b of g.boosts) {
        if (b.got || b.x < left || b.x > right) continue;
        oval(c, b.x, b.y, 13, 13, "#fff0c6a8");
        flower(c, b.x, b.y, 8, BOOST[b.kind], "#fff1b0");
      }
      for (const d of g.drums) {
        if (d.x < left || d.x > right) continue;
        if (!d.hit) {
          const pulse = reduced ? 0 : Math.sin(g.time * (12 - g.rhythm * 2) + d.x) * 2;
          oval(c, d.x, d.y + 2, 20 + pulse, 8, "#c56079");
          oval(c, d.x, d.y - 1, 19, 7, "#ffc77f");
          star(c, d.x, d.y - 14, 6, "#ffe8ae");
        } else {
          flower(c, d.x, d.y + 1, 13, "#a1d595", "#fce88a");
        }
      }
      if (g.humm && g.humm.x > left && g.humm.x < right) {
        hummArt(c, g.humm.x, g.humm.y, g.rhythm, g.time, reduced);
      }
      if (g.exitX > left && g.exitX < right) gateArt(c, g.exitX, g.exitY, g);
      for (const b of g.bolts) {
        if (b.life <= 0) continue;
        const x = mix(b.px, b.x, alpha);
        oval(c, x - Math.sign(b.vx) * 4, b.y, b.radius + 5, b.radius * 0.6, "#ffefad76");
        oval(c, x, b.y, b.radius, b.radius * 0.75, "#ffcb67");
        star(c, x + Math.sign(b.vx) * 2, b.y - 1, b.radius * 0.73, "#fff9d1");
      }
      const p = g.p;
      const px = mix(p.px, p.x, alpha);
      const py = mix(p.py, p.y, alpha);
      if (p.recover > 0) {
        flower(c, px, py - 12, 18, "#fdbadc", "#ffe698");
      } else {
        if (p.ground) oval(c, px, py + 1, 18, 3.8, "#2f534557");
        kip(c, px, py, p, g.time, reduced);
      }
      for (const spark of g.sparkles) {
        if (spark.life <= 0 || (reduced && !spark.still)) continue;
        c.globalAlpha = reduced ? 0.7 : Math.min(1, spark.life * 3);
        star(c, reduced ? spark.originX : spark.x, reduced ? spark.originY : spark.y, 3.8, spark.color);
      }
      c.globalAlpha = 1;
      c.restore();
    }
  }

  function portrait(canvas) {
    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width / 2, canvas.height * 0.78);
    ctx.scale(4.1, 4.1);
    oval(ctx, 0, 1, 22, 3.7, "#51355b29");
    star(ctx, -25, -24, 4, "#fff1b0");
    star(ctx, 25, -18, 3.5, "#fff9da");
    kip(ctx, 0, 0, { direction: 1, ground: true, vx: 0, squash: 0 }, 0, true);
  }

  Object.assign(Dewskip, { Art, portrait });
})();
