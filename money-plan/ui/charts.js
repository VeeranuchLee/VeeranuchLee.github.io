/** One sparkline. A flat line is an honest chart when the price has not moved. */

export function drawSparkline(canvas, series, color) {
  if (!canvas || !canvas.getContext) return;
  const width = canvas.clientWidth || 180;
  const height = canvas.clientHeight || 52;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const data = [];
  const list = series || [];
  for (let i = 0; i < list.length; i += 1) {
    const n = Number(list[i]);
    if (Number.isFinite(n)) data.push(n);
  }

  const ink = color || "#1f6f78";
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = ink;
  if (data.length < 2) {
    ctx.beginPath();
    ctx.moveTo(2, height / 2);
    ctx.lineTo(Math.max(2, width - 2), height / 2);
    ctx.stroke();
    return;
  }

  let lo = data[0];
  let hi = data[0];
  for (let i = 1; i < data.length; i += 1) {
    if (data[i] < lo) lo = data[i];
    if (data[i] > hi) hi = data[i];
  }
  const span = hi - lo || 1;
  const pts = [];
  for (let i = 0; i < data.length; i += 1) {
    pts.push({
      x: 2 + (i / (data.length - 1)) * (width - 4),
      y: (height - 3) - ((data[i] - lo) / span) * (height - 8),
    });
  }
  if (color) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[pts.length - 1].x, height - 1);
    ctx.lineTo(pts[0].x, height - 1);
    ctx.closePath();
    ctx.fillStyle = "rgba(31, 79, 86, 0.12)";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}
