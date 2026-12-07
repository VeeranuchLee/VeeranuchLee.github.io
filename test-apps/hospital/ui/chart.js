/** Receivables aging. Canvas only, no library. */

const INK = "#3a2a2c";
const FILLS = ["#c9b39a", "#e0a84a", "#d27a4a", "#8e3d55"];
const NAMES = { roster: "Roster", commons: "Commons", covenant: "Covenant", cover: "Cover", self: "Self-pay" };

function short(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M S";
  if (n >= 1e3) return Math.round(n / 1e3) + "k S";
  return Math.round(n) + " S";
}

export function drawAging(canvas, aging) {
  if (!canvas || !aging) return;
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 280;
  const height = 168;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#fff8f1";
  ctx.fillRect(0, 0, width, height);

  let max = 1;
  for (const row of aging.grid) {
    for (const value of row) if (value > max) max = value;
  }
  const empty = max === 1;
  const left = 8;
  const top = 22;
  const chartW = width - 16;
  const chartH = height - 50;
  const groupW = chartW / aging.payers.length;
  const barW = Math.max(4, (groupW - 10) / 4);

  aging.payers.forEach((payer, i) => {
    aging.grid[i].forEach((value, b) => {
      const h = empty ? 0 : (value / max) * (chartH - 8);
      const x = left + i * groupW + 4 + b * barW;
      const y = top + chartH - h;
      ctx.fillStyle = FILLS[b];
      ctx.fillRect(x, y, Math.max(2, barW - 2), h);
    });
    ctx.fillStyle = INK;
    ctx.font = "12px Palatino, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(NAMES[payer] || payer, left + i * groupW + groupW / 2, height - 8);
  });
  if (!empty) {
    ctx.fillStyle = "#6a524a";
    ctx.font = "12px ui-monospace, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillText("tallest bar " + short(max), left, 14);
    ctx.strokeStyle = "#d9c6b4";
    ctx.beginPath();
    ctx.moveTo(left, top + chartH + 0.5);
    ctx.lineTo(left + chartW, top + chartH + 0.5);
    ctx.stroke();
  }

  if (empty) {
    ctx.fillStyle = INK;
    ctx.font = "15px Palatino, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Nothing outstanding.", width / 2, height / 2);
  }
}
