import { maserParallaxes } from "./data/milky-way-observations.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp, radians } from "./perspective.js";

const fullTurn = 2 * Math.PI;
const center = [0, 0, 0];
const gold = "#ffd38b";
const cyan = "#8be3ef";
const pale = "#cbd7e8";
const gray = "#8b9cb7";
const sunRadiusKpc = 8.15;
const unitKpc = 13;
const sun = [0, 0.0055 / unitKpc, -sunRadiusKpc / unitKpc];
const phaseLabels = {
  points: "银河系三维观测图。彩点依次标出 199 个有射电视差测量的恒星形成区。",
  arms: "在实测星区之间叠加论文拟合的旋臂段。远处测得较稀疏。",
  solar: "太阳位于英仙臂与人马臂之间的本地臂，又称猎户臂，距银心约 2.66 万光年。",
};

// Reid et al. (2019), Table 2. Values are the published azimuth limits, kink
// azimuth, radius at the kink, and pitch angles on either side of the kink.
const armColors = {
  inner: "#f3aa78", norma: "#e99979", scutum: "#87a8f2", sagittarius: "#e9a8db",
  local: cyan, perseus: "#a8dfab", outer: "#e6c477",
};
const fits = [
  ["inner", 15, 18, 15, 3.52, -4.2, -4.2],
  ["norma", 5, 54, 18, 4.46, -1.0, 19.5],
  ["scutum", 0, 104, 23, 4.91, 14.1, 12.1],
  ["sagittarius", 2, 97, 24, 6.04, 17.1, 1.0],
  ["local", -8, 34, 9, 8.26, 11.4, 11.4],
  ["perseus", -23, 115, 40, 8.87, 10.3, 8.7],
  ["outer", -16, 71, 18, 12.24, 3.0, 9.4],
];

const armCodes = {
  "3kN": "inner", "3kF": "inner", Nor: "norma", ScN: "scutum", ScF: "scutum", OSC: "scutum",
  SgN: "sagittarius", SgF: "sagittarius", Loc: "local", Per: "perseus", Out: "outer",
};

const mix = (from, to, t) => from + (to - from) * t;
const interval = (value, from, to) => clamp((value - from) / (to - from), 0, 1);
const ease = (value) => value * value * (3 - 2 * value);
const line = (points, color, alpha, width = 1, dashed = false) => ({ points, color, alpha, width, dashed });
const dot = (position, color, alpha = 1, size = 3) => ({ position, color, alpha, size });

function galacticPosition(radiusKpc, azimuth) {
  return [radiusKpc * Math.sin(azimuth) / unitKpc, 0, -radiusKpc * Math.cos(azimuth) / unitKpc];
}

function fitPosition([, , , kink, atKink, before, after], azimuth, radialOffset = 0) {
  const pitch = (azimuth <= kink ? before : after) * radians;
  const radius = atKink * Math.exp(-(azimuth - kink) * radians * Math.tan(pitch));
  return galacticPosition(radius + radialOffset, azimuth * radians);
}

function fitPath(fit, radialOffset = 0) {
  const [, from, to] = fit;
  return Array.from({ length: 81 }, (_, i) => fitPosition(fit, mix(from, to, i / 80), radialOffset));
}

const measured = maserParallaxes.map(([longitude, latitude, parallax, uncertainty, code]) => {
  const l = longitude * radians;
  const b = latitude * radians;
  const distance = 1 / parallax;
  const horizontal = Math.cos(b) * distance;
  return {
    position: [horizontal * Math.sin(l) / unitKpc,
      (0.0055 + distance * Math.sin(b)) / unitKpc,
      (horizontal * Math.cos(l) - sunRadiusKpc) / unitKpc],
    distance,
    color: armColors[armCodes[code]] ?? gray,
    size: uncertainty / parallax <= 0.12 ? 2.4 : 1.8,
  };
}).sort((a, b) => a.distance - b.distance);

const armPaths = fits.map((fit) => ({ id: fit[0], points: fitPath(fit) }));
const local = fits.find(([id]) => id === "local");
// Fig. 1 uses ±1.65 widths for the 90% corridor. Approximate its edges using
// radial offsets from the local fit (width at the kink: 0.31 kpc).
const localEdges = [-1.65, 1.65].map((factor) => fitPath(local, 0.31 * factor));
const referenceRings = [5, 10].map((radius) => line(
  Array.from({ length: 101 }, (_, i) => galacticPosition(radius, fullTurn * i / 100)), gray, 0.21, 0.8, true));
const label = (position, text, color = pale, emphasized = false) => ({ position, text, color, emphasized });

function legend(view, rows) {
  const { ctx, width, height } = view;
  const gap = 7;
  const rowHeight = 19;
  ctx.save();
  ctx.font = '500 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const contentWidth = Math.max(...rows.map(([text]) => ctx.measureText(text).width));
  const boxWidth = Math.min(width - 18, contentWidth + gap * 3);
  const boxHeight = rows.length * rowHeight + gap;
  const left = (width - boxWidth) / 2;
  const top = height - boxHeight - 10;
  ctx.fillStyle = "#0a1423ee";
  ctx.strokeStyle = "#425773";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(left, top, boxWidth, boxHeight, 8);
  ctx.fill();
  ctx.stroke();
  for (const [index, [text, color]] of rows.entries()) {
    ctx.fillStyle = color;
    ctx.fillText(text, width / 2, top + gap / 2 + rowHeight * (index + 0.5), boxWidth - gap * 2);
  }
  ctx.restore();
}

function lookAtMap(canvas, phase, progress, reduced) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const compact = width < 560;
  const tilt = phase === "points" && !reduced ? ease(interval(progress, 0, 0.54)) : 1;
  const closing = phase === "solar" ? (reduced ? 1 : ease(interval(progress, 0, 0.70))) : 0;
  const distance = 4.8;
  const scale = Math.min(width * 0.40, (height - 85) * 0.60);
  const focal = Math.min(width * 1.3, height * 1.61);
  return {
    yaw: mix(-0.21, mix(-1.4, -0.8, closing), tilt), pitch: mix(0.52, 1.47, tilt), distance,
    centerY: mix(0.43, 0.47, closing),
    zoom: scale * distance / focal * mix(1, compact ? 1.23 : 1.28, closing),
    target: [mix(0.20, 0.34, closing), 0, mix(-0.08, -0.33, closing)],
  };
}

function armCallout(view, position, text, color, side, shift) {
  const { ctx, width, height } = view;
  const [x, y] = view.project(position);
  ctx.save();
  ctx.font = '600 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const textWidth = ctx.measureText(text).width;
  const left = side < 0 ? Math.max(12, x - textWidth - 34) : Math.min(width - textWidth - 12, x + 34);
  const top = clamp(y + shift, 51, height - 68);
  const end = side < 0 ? left + textWidth + 5 : left - 5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(end - side * 11, top);
  ctx.lineTo(end, top);
  ctx.stroke();
  ctx.strokeStyle = "#0a1424";
  ctx.lineWidth = 3;
  ctx.strokeText(text, left, top);
  ctx.fillStyle = color;
  ctx.fillText(text, left, top);
  ctx.restore();
}

function drawMap(canvas, draw, { phase, progress, reduced }) {
  const isPoints = phase === "points";
  const isSolar = phase === "solar";
  const fitProgress = isSolar || reduced ? 1 : ease(interval(progress, 0.03, 0.75));
  const chart = { lines: [...referenceRings], points: [], labels: [] };
  const count = isPoints && !reduced ? Math.max(1, Math.round(measured.length * interval(progress, 0, 0.78))) : measured.length;
  chart.points = measured.slice(0, count).map(({ position, color, size }) =>
    dot(position, isPoints ? "#aff3f6" : color, isSolar ? (color === cyan ? 0.9 : 0.3) : 0.87, size));
  chart.points.push(dot(sun, gold, 1, isSolar ? 5.4 : 4));
  chart.labels.push(label(sun, isPoints ? "观测起点 · 太阳" : isSolar ? "太阳系" : "太阳", gold, true));

  if (!isPoints) {
    for (const { id, points } of armPaths) {
      const emphasized = id === "local";
      chart.lines.push(line(points.slice(0, Math.round(points.length * fitProgress)), armColors[id],
        isSolar ? (emphasized ? 0.95 : 0.44) : 0.90, emphasized && isSolar ? 3.0 : 1.8));
    }
  }

  if (isSolar) {
    chart.lines.push(...localEdges.map((points) => line(points, cyan, 0.5, 1, true)));
    chart.lines.push(line([sun, center], gold, 0.61, 1.5, true));
    chart.points.push(dot(center, gold, 1, 4.5));
    chart.labels.push(label(center, "银心", gold, true));
  }

  const view = draw(chart, lookAtMap(canvas, phase, progress, reduced));
  if (!view) return;
  if (!isPoints && fitProgress >= 0.9) {
    armCallout(view, fitPosition(local, 29), "猎户臂（本地臂）", cyan, 1, -3);
    armCallout(view, fitPosition(fits[3], 43), "人马臂", armColors.sagittarius, 1, 19);
    armCallout(view, fitPosition(fits[5], -11), "英仙臂", armColors.perseus, -1, 2);
  }
  if (isPoints) legend(view, [[`射电视差实测 · ${count} / ${measured.length} 个恒星形成区`, cyan]]);
  else if (isSolar) legend(view, [["太阳靠本地臂内侧，距银心约 2.66 万光年", gold]]);
  else legend(view, [["彩点 · 实测星区　曲线 · 论文拟合段", pale], ["银河系远侧测点较少，旋臂连接仍在研究", gray]]);
}

export function createMilkyEvidence(canvas) {
  const draw = createObjectPainter(canvas);
  let state;

  function paint() {
    if (!state || !canvas.clientWidth || !canvas.clientHeight) return;
    drawMap(canvas, draw, state);
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    render(phase, progress, { reduced = false } = {}) {
      if (!Object.hasOwn(phaseLabels, phase)) {
        state = undefined;
        delete canvas.dataset.milkyEvidence;
        return;
      }
      const step = Math.round(clamp(progress, 0, 1) * 240) / 240;
      if (state?.phase === phase && state.progress === step && state.reduced === reduced) return;
      if (state?.phase !== phase) {
        canvas.dataset.milkyEvidence = phase;
        canvas.setAttribute("aria-label", phaseLabels[phase]);
      }
      state = { phase, progress: step, reduced };
      paint();
    },
    dispose() {
      resize.disconnect();
      state = undefined;
    },
  };
}
