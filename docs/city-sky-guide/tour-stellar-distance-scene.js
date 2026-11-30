import { surface } from "./chart.js";
import { cosmicFacts, planetOrbits } from "./data/cosmic-scale.js";
import { clamp } from "./perspective.js";

// Walczak et al. (2013), section 2, gives this revised Hipparcos parallax.
const parallaxMas = 8.33;
const parallaxErrorMas = 0.53;
const lightYearsPerParsec = 3.26156;
const algenibLightYears = 1000 / parallaxMas * lightYearsPerParsec;
const algenibAu = algenibLightYears * cosmicFacts.auPerLightYear;

export const stellarDistanceFacts = {
  algenib: {
    parallaxMas, parallaxErrorMas,
    lightYears: algenibLightYears,
    au: algenibAu,
    approxLightYears: Math.round(algenibLightYears / 10) * 10,
    approxAu: Math.round(algenibAu / 1_000_000) * 1_000_000,
    source: { label: "Walczak 等 · 壁宿一 Hipparcos 视差", url: "https://arxiv.org/abs/1304.4129" },
  },
};

const earth = planetOrbits.find(({ id }) => id === "earth");
const neptune = planetOrbits.find(({ id }) => id === "neptune");
const neptuneAu = Math.round(neptune.au);
const star = stellarDistanceFacts.algenib;
const algenibAuText = `${(star.approxAu / 10_000).toLocaleString("zh-CN")} 万 AU`;
const points = [
  { id: earth.id, name: earth.name, au: earth.au, detail: `${earth.au} AU`, color: earth.color },
  { id: neptune.id, name: neptune.name, au: neptune.au, detail: `约 ${neptuneAu} AU`, color: neptune.color, below: true },
  { id: "algenib", name: "壁宿一", au: star.au, detail: `约 ${algenibAuText}`, color: "#f5ce88" },
];
const notes = {
  earth: "如果把日地距离缩成 1 米",
  neptune: `日地缩成 1 米，海王星在约 ${neptuneAu} 米处`,
  algenib: `日地缩成 1 米，壁宿一在约 ${(star.approxAu / 10_000_000).toFixed(1)} 万公里外`,
};
const tickLabels = ["1", "10", "100", "1 千", "1 万", "10 万", "100 万", "1,000 万", "1 亿"];
const chartDescription = `以太阳为参照的对数距离轴。相邻小刻度的距离数值相差十倍。地球 ${earth.au} 天文单位，海王星约 ${neptuneAu} 天文单位。按 Hipparcos 视差估算，壁宿一约 ${star.approxLightYears} 光年，约 ${algenibAuText}。`;

function drawText(ctx, text, x, y, color, size, { align = "center", weight = 500 } = {}) {
  ctx.font = `${weight} ${size}px "Microsoft YaHei", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawLine(ctx, x, y, endX, endY, color, stroke = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
}

function drawMarker(ctx, point, x, axisY, width, compact, active) {
  const radius = active ? 5 : 3.5;
  const labelWidth = point.id === "algenib" ? 98 : 48;
  const labelX = clamp(x, labelWidth / 2 + 12, width - labelWidth / 2 - 12);
  const nameY = axisY + (point.below ? 35 : -37);
  const detailY = nameY + (compact ? 15 : 18);
  const lineEnd = point.below ? nameY - 8 : detailY + 7;
  const tone = active ? "#ffffff" : "#d5dfec";
  drawLine(ctx, x, axisY + (point.below ? 18 : -radius), labelX, lineEnd, `${point.color}a0`);

  if (active) {
    const glow = ctx.createRadialGradient(x, axisY, 0, x, axisY, 14);
    glow.addColorStop(0, `${point.color}99`);
    glow.addColorStop(1, `${point.color}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 14, axisY - 14, 28, 28);
  }
  ctx.fillStyle = point.color;
  ctx.beginPath();
  ctx.arc(x, axisY, radius, 0, 2 * Math.PI);
  ctx.fill();
  drawText(ctx, point.name, labelX, nameY, tone, compact ? 13 : 16, { weight: active ? 700 : 600 });
  drawText(ctx, point.detail, labelX, detailY, point.color, compact ? 12 : 14);
}

function paintDistance(canvas, focus) {
  const box = surface(canvas);
  if (!box) return;
  const { ctx, width, height } = box;
  const compact = width < 660 || height < 320;
  const inset = Math.max(compact ? 30 : 48, (width - 970) / 2);
  const axisY = height < 255 ? Math.min(119, height - 103) : height * 0.52;
  const position = (au) => inset + Math.log10(au) / 8 * (width - 2 * inset);
  const fill = ctx.createRadialGradient(width / 2, axisY, 0, width / 2, axisY, Math.max(width, height) * 0.64);
  fill.addColorStop(0, "#1a304d");
  fill.addColorStop(0.56, "#101e32");
  fill.addColorStop(1, "#080f1e");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);

  drawText(ctx, "到太阳的距离", width / 2, axisY - (compact ? 37 : 74), "#d9e4ef", compact ? 12 : 18, { weight: 650 });

  const activePoint = points.find(({ id }) => id === focus);
  drawLine(ctx, inset, axisY, width - inset, axisY, "#819bbb", 1.35);
  drawLine(ctx, inset, axisY, position(activePoint.au), axisY, `${activePoint.color}a0`, 2);
  tickLabels.forEach((label, exponent) => {
    const x = position(10 ** exponent);
    const major = !compact || exponent % 2 === 0;
    drawLine(ctx, x, axisY - 3, x, axisY + (major ? 6 : 3), "#a6bad2");
    if (major) drawText(ctx, label, x, axisY + 15, "#bdcdde", compact ? 10 : 12);
  });
  for (const point of points) drawMarker(ctx, point, position(point.au), axisY, width, compact, point.id === focus);

  const footnoteY = height < 255 ? height - 25 : axisY + 82;
  drawText(ctx, notes[focus], width / 2, footnoteY, "#f7dda9", compact ? 12 : 16, { weight: 650 });
  const interpretation = focus === "algenib" ? `约 ${star.approxLightYears} 光年（Hipparcos）` : "1 AU 是日地平均距离";
  const more = `${interpretation} · 对数刻度，每小格 ×10`;
  drawText(ctx, more, width / 2, footnoteY + (compact ? 15 : 22), "#b7cadf", compact ? 11 : 13);
}

export function createTourStellarDistanceScene(container) {
  const canvas = document.createElement("canvas");
  canvas.className = "tour-stellar-distance-scene";
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none";
  canvas.setAttribute("role", "img");
  canvas.hidden = true;
  container.append(canvas);

  let currentFocus;
  const resize = new ResizeObserver(() => {
    if (currentFocus) paintDistance(canvas, currentFocus);
  });
  resize.observe(canvas);

  return {
    render(phase, _progress, _reduced, { opacity = 1, focus = "earth" } = {}) {
      if (phase !== "distance" || opacity <= 0) {
        canvas.hidden = true;
        delete canvas.dataset.phase;
        delete canvas.dataset.focus;
        currentFocus = undefined;
        return;
      }
      const active = Object.hasOwn(notes, focus) ? focus : "earth";
      canvas.hidden = false;
      canvas.style.opacity = opacity;
      if (currentFocus === active) return;
      currentFocus = active;
      canvas.dataset.phase = phase;
      canvas.dataset.focus = active;
      canvas.setAttribute("aria-label", `${chartDescription}${notes[active]}。`);
      paintDistance(canvas, active);
    },
    dispose() {
      resize.disconnect();
      canvas.remove();
    },
  };
}
