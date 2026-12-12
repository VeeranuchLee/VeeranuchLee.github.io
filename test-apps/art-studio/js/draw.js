/* Canvas paint helpers. The browser calls these; the Node check does not. */

export const FONTS = {
  sans: 'system-ui, "Segoe UI", sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  rounded: 'ui-rounded, "Segoe UI", "Trebuchet MS", sans-serif',
  mono: 'ui-monospace, "Cascadia Mono", "Courier New", monospace',
};

export function normalizeHex(input) {
  if (typeof input !== 'string') return null;
  let hex = input.trim();
  if (!hex) return null;
  if (hex[0] !== '#') hex = '#' + hex;
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  return hex.toUpperCase();
}

export function hexToRgba(hex, opacityPct) {
  const n = normalizeHex(hex) || '#000000';
  const r = parseInt(n.slice(1, 3), 16);
  const g = parseInt(n.slice(3, 5), 16);
  const b = parseInt(n.slice(5, 7), 16);
  const pct = Math.max(0, Math.min(100, Number(opacityPct)));
  const a = Math.round((Number.isFinite(pct) ? pct : 100) / 100 * 255);
  return [r, g, b, a];
}

export function blendOver(data, index, rgba) {
  const sa = rgba[3] / 255;
  const da = data[index + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0.0001) {
    data[index] = 0;
    data[index + 1] = 0;
    data[index + 2] = 0;
    data[index + 3] = 0;
    return;
  }
  data[index] = Math.round((rgba[0] * sa + data[index] * da * (1 - sa)) / outA);
  data[index + 1] = Math.round((rgba[1] * sa + data[index + 1] * da * (1 - sa)) / outA);
  data[index + 2] = Math.round((rgba[2] * sa + data[index + 2] * da * (1 - sa)) / outA);
  data[index + 3] = Math.round(outA * 255);
}

export function constrainLine(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const step = Math.PI / 4;
  const snapped = Math.round(Math.atan2(dy, dx) / step) * step;
  const dist = Math.hypot(dx, dy);
  return { x: x1 + Math.cos(snapped) * dist, y: y1 + Math.sin(snapped) * dist };
}

export function constrainSquare(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  const sx = dx < 0 ? -1 : 1;
  const sy = dy < 0 ? -1 : 1;
  return { x: x1 + sx * side, y: y1 + sy * side };
}

export function pencilWidth(size) {
  return Math.max(1, Math.min(3, Math.round(Number(size) || 1)));
}

function prep(ctx, opts) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, opts.width || 1);
  if (opts.erase) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    const alpha = Math.max(0, Math.min(1, (opts.opacity == null ? 100 : opts.opacity) / 100));
    ctx.strokeStyle = 'rgba(0,0,0,' + alpha + ')';
    ctx.fillStyle = ctx.strokeStyle;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0, Math.min(1, (opts.opacity == null ? 100 : opts.opacity) / 100));
    ctx.strokeStyle = opts.color || '#000000';
    ctx.fillStyle = opts.color || '#000000';
  }
}

function dot(ctx, x, y, opts) {
  prep(ctx, opts);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, ctx.lineWidth / 2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStroke(ctx, points, opts) {
  if (!points || !points.length) return;
  if (points.length === 1) {
    dot(ctx, points[0][0], points[0][1], opts);
    return;
  }
  prep(ctx, opts);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  if (opts.hard) {
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  } else {
    for (let i = 1; i < points.length - 1; i += 1) {
      const mx = (points[i][0] + points[i + 1][0]) / 2;
      const my = (points[i][1] + points[i + 1][1]) / 2;
      ctx.quadraticCurveTo(points[i][0], points[i][1], mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last[0], last[1]);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawCurve(ctx, from, ctrl, to, opts) {
  prep(ctx, opts);
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.quadraticCurveTo(ctrl[0], ctrl[1], to[0], to[1]);
  ctx.stroke();
  ctx.restore();
}

export function drawSegment(ctx, from, to, opts) {
  prep(ctx, opts);
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0], to[1]);
  ctx.stroke();
  ctx.restore();
}

export function drawDot(ctx, x, y, opts) {
  dot(ctx, x, y, opts);
}

export function drawLineShape(ctx, x1, y1, x2, y2, opts) {
  if (Math.hypot(x2 - x1, y2 - y1) < 1) {
    dot(ctx, x1, y1, opts);
    return true;
  }
  prep(ctx, opts);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
  return true;
}

export function drawRectShape(ctx, x1, y1, x2, y2, opts) {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  if (w < 1 && h < 1) return false;
  prep(ctx, opts);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  if (opts.filled) ctx.fill();
  ctx.stroke();
  ctx.restore();
  return true;
}

export function drawEllipseShape(ctx, x1, y1, x2, y2, opts) {
  const rx = Math.abs(x2 - x1) / 2;
  const ry = Math.abs(y2 - y1) / 2;
  if (rx < 0.5 && ry < 0.5) return false;
  prep(ctx, opts);
  ctx.beginPath();
  ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.max(rx, 0.5), Math.max(ry, 0.5), 0, 0, Math.PI * 2);
  if (opts.filled) ctx.fill();
  ctx.stroke();
  ctx.restore();
  return true;
}

export function drawTextLine(ctx, text, x, y, opts) {
  const value = String(text || '');
  if (!value) return false;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = Math.max(0, Math.min(1, (opts.opacity == null ? 100 : opts.opacity) / 100));
  ctx.fillStyle = opts.color || '#000000';
  ctx.font = Math.max(2, opts.fontSize || 24) + 'px ' + (opts.font || FONTS.sans);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(value, x, y);
  ctx.restore();
  return true;
}
