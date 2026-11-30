import { cosmicFacts, cosmicStops, planetOrbits } from "./data/cosmic-scale.js";
import { surface } from "./chart.js";
import { clamp } from "./perspective.js";

const tau = 2 * Math.PI;
const colors = { sun: "#ffce85", earth: "#8bc6ef", star: "#d7e7f4", accent: "#eec88d" };
const neptuneOrbit = planetOrbits.at(-1).au;

function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function glow(ctx, x, y, radius, color) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.2);
  halo.addColorStop(0, color + "aa");
  halo.addColorStop(0.36, color + "30");
  halo.addColorStop(1, color + "00");
  disc(ctx, x, y, radius * 3.2, halo);
  disc(ctx, x, y, radius, color);
}

function label(ctx, value, x, y, color = "#e2ebf3", align = "center", size = 13) {
  ctx.font = "500 " + size + 'px "Microsoft YaHei", sans-serif';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function line(ctx, x, y, ex, ey, style = "#8199ae88") {
  ctx.strokeStyle = style;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
}

function measure(ctx, from, to, y, text, ticks = 1) {
  const [x, firstY] = from;
  const [end, secondY] = to;
  const tickColor = "#8fb0cd";
  ctx.save();
  ctx.setLineDash([2, 4]);
  line(ctx, x, firstY, x, y, "#8fb0cd9c");
  line(ctx, end, secondY, end, y, "#8fb0cd9c");
  ctx.setLineDash([]);
  line(ctx, x, y, end, y, tickColor);
  for (let i = 0; i <= ticks; i++) {
    const at = x + (end - x) * i / ticks;
    const length = i === 0 || i === ticks ? 5 : i % 5 === 0 ? 3 : 2;
    line(ctx, at, y - length, at, y + length, tickColor);
  }
  label(ctx, text, (x + end) / 2, y + 18, colors.accent);
  ctx.restore();
}

let seed = 94;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}

const backdrop = Array.from({ length: 125 }, () =>
  [random(), random(), 0.34 + random() * 0.7, 0.12 + random() * 0.28],
);
const diskStars = Array.from({ length: 920 }, (_, i) => {
  const radius = Math.pow(random(), 1.4);
  const angle = i % 5 === 0 ? random() * tau :
    (i % 4) * tau / 4 + radius * 7.4 + (random() - 0.5) * 0.64;
  const color = i % 13 === 0 ? "#a3cdf5" : i % 11 === 0 ? "#f4cfaa" : "#b2c7dc";
  return [radius * Math.cos(angle), radius * Math.sin(angle), random(), color];
});

function drawBackground(ctx, w, h, position) {
  const field = ctx.createRadialGradient(w * 0.52, h * 0.5, 0, w * 0.52, h * 0.5, Math.max(w * 0.67, h * 0.78));
  field.addColorStop(0, "#192b43");
  field.addColorStop(1, "#080f1b");
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, w, h);
  for (const [sx, sy, size, alpha] of backdrop) {
    ctx.globalAlpha = alpha;
    const depth = 1 - (0.047 * position);
    const x = ((sx - 0.5) * depth + 0.5) * w;
    const y = ((sy - 0.5) * depth + 0.5) * h;
    disc(ctx, x, y, size, "#a8bfd7");
  }
  ctx.globalAlpha = 1;
}

function earthAndSun(ctx, w, h) {
  const left = w * 0.21;
  const right = w * 0.79;
  const y = h * 0.46;
  const sunSize = Math.min(w * 0.066, h * 0.12, 34);
  ctx.setLineDash([4, 5]);
  line(ctx, left, y, right, y, "#ddb6759e");
  ctx.setLineDash([]);
  measure(ctx, [left, y], [right, y], h * 0.70, "约 1 天文单位");
  glow(ctx, left, y, sunSize, colors.sun);
  glow(ctx, right, y, sunSize * 0.36, colors.earth);
  label(ctx, "太阳", left, y - sunSize - 11, colors.sun);
  label(ctx, "地球", right, y - sunSize - 11, colors.earth);
}

function solarSystem(ctx, w, h) {
  const x = w * 0.49;
  const y = h * 0.43;
  const outer = Math.min(w * 0.36, h * 0.56);
  const pxPerAu = outer / neptuneOrbit;
  const tilt = 0.46;
  const earthAngle = 0.68;
  const earthX = x + pxPerAu * Math.cos(earthAngle);
  const earthY = y + pxPerAu * tilt * Math.sin(earthAngle);
  const neptuneX = x + outer;
  for (const [index, orbit] of planetOrbits.entries()) {
    const a = orbit.au * pxPerAu;
    ctx.beginPath();
    ctx.ellipse(x, y, a, a * tilt, 0, 0, tau);
    ctx.strokeStyle = orbit.id === "neptune" ? "#9bbee884" : "#7795b058";
    ctx.stroke();
    const angle = orbit.id === "neptune" ? 0 :
      orbit.id === "earth" ? earthAngle : 0.85 + index * 1.5;
    const pointX = x + a * Math.cos(angle);
    const pointY = y + a * tilt * Math.sin(angle);
    disc(ctx, pointX, pointY, index >= 4 ? 3.2 : 1.7, orbit.color);
  }
  measure(ctx, [x, y], [neptuneX, y], h * 0.77, "约 30 天文单位", 3);
  glow(ctx, x, y, 2.3, colors.sun);
  disc(ctx, earthX, earthY, 1.6, colors.earth);
  line(ctx, x - 3, y - 2, x - 14, y - 15, "#f5c181");
  label(ctx, "太阳", x - 17, y - 12, colors.sun, "right");
  line(ctx, earthX + 2, earthY - 2, x + 24, y - 28, "#8bc6ef");
  label(ctx, "地球", x + 27, y - 28, colors.earth, "left");
  line(ctx, neptuneX, y - 5, neptuneX, y - 15, "#9bbce1");
  label(ctx, "海王星轨道", w < 400 ? w - 8 : neptuneX, y - 20, "#b7d1f3",
    w < 400 ? "right" : "center", 12);
}

function nearby(ctx, w, h) {
  const left = w * 0.15;
  const right = w * 0.85;
  const y = h * 0.46;
  ctx.setLineDash([3, 5]);
  line(ctx, left, y, right, y, "#adc6dbb0");
  ctx.setLineDash([]);
  measure(ctx, [left, y], [right, y], h * 0.70, "约 4.24 光年");
  glow(ctx, left, y, 7, colors.sun);
  glow(ctx, right, y, 5, "#f3a48d");
  label(ctx, "太阳", left, y - 21, colors.sun);
  label(ctx, "比邻星", right, y - 21, "#ffd1bd");
}

function drawDisk(ctx, x, y, radius, oval, spin, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(1, oval);
  const disk = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  disk.addColorStop(0, "#e2bb827a");
  disk.addColorStop(0.21, "#6587b06e");
  disk.addColorStop(0.63, "#547c9860");
  disk.addColorStop(1, "#446c8d00");
  ctx.globalAlpha = alpha;
  disc(ctx, 0, 0, radius, disk);
  for (const [sx, sy, focus, color] of diskStars) {
    ctx.globalAlpha = (0.11 + focus * 0.62) * alpha;
    disc(ctx, sx * radius, sy * radius, 0.33 + focus * Math.min(1.18, radius / 70), color);
  }
  ctx.restore();
}

function milkyWay(ctx, w, h) {
  const radius = Math.min(w * 0.35, h * 0.41);
  const x = w * 0.46;
  const y = h * 0.40;
  drawDisk(ctx, x, y, radius, 0.68, 0, 0.94);
  const sunX = x + (cosmicFacts.sunGalacticRadiusLightYears * radius * 2) /
    cosmicFacts.milkyWayDiameterLightYears;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.68, 0, 0, tau);
  ctx.strokeStyle = "#8199ae49";
  ctx.stroke();
  measure(ctx, [x - radius, y], [x + radius, y], h * 0.77, "银河系主盘宽约 10 万光年");
  line(ctx, x, y, sunX, y, "#e6ba7c89");
  glow(ctx, x, y, 2.7, "#ffe1b9");
  glow(ctx, sunX, y, 3.7, colors.sun);
  const sunLabelX = Math.min(w - 63, sunX + 26);
  line(ctx, sunX + 4, y + 1, sunLabelX - 4, y + 14, "#e5bd87");
  label(ctx, "太阳系", sunLabelX, y + 18, colors.sun, "left");
  label(ctx, "我们在这里", sunLabelX, y + 32, colors.sun, "left", 10);
  label(ctx, "银心", x, y - 14, "#f8e3cb", "center", 12);
}

function galaxies(ctx, w, h) {
  const left = w * 0.17;
  const right = w * 0.81;
  const y = h * 0.38;
  const radius = Math.min(w * 0.113, h * 0.21, 75);
  const milkyWayRadius = radius * cosmicFacts.milkyWayDiameterLightYears /
    cosmicFacts.andromedaDiameterLightYears;
  const earthX = left + milkyWayRadius * 0.52;
  const subdivisions = Math.round(
    cosmicFacts.andromedaDistanceLightYears / cosmicFacts.milkyWayDiameterLightYears,
  );
  ctx.setLineDash([3, 6]);
  line(ctx, earthX, y, right, y, "#8fa7c1");
  ctx.setLineDash([]);
  drawDisk(ctx, left, y, milkyWayRadius, 0.66, -0.36);
  drawDisk(ctx, right, y, radius, 0.43, -0.35);
  measure(ctx, [earthX, y], [right, y], h * 0.69, cosmicStops.at(-1).distanceLabel, subdivisions);
  glow(ctx, earthX, y, 3.1, colors.earth);
  glow(ctx, right, y, 3.1, colors.sun);
  line(ctx, earthX + 2, y + 4, earthX + 12, y + 16, "#8bc6ef");
  label(ctx, "地球", earthX + 15, y + 21, colors.earth, "left", 12);
  label(ctx, "银河系", left, y - radius * 0.64 - 10, "#b9d4ee");
  label(ctx, "仙女座星系", right, y - radius * 0.64 - 10, "#f2d2a2");
  if (h >= 145) label(ctx, "约 " + subdivisions + " 个银河系主盘宽度",
    (earthX + right) / 2, h * 0.69 + 33, "#b6c6d6", "center", 11);
}

const scenes = [earthAndSun, solarSystem, nearby, milkyWay, galaxies];

export function drawCosmicScale(canvas, position) {
  const box = surface(canvas);
  if (!box) return;
  const { ctx, width, height } = box;
  const zoom = clamp(position, 0, cosmicStops.length - 1);
  const from = Math.floor(zoom);
  const blend = zoom - from;
  drawBackground(ctx, width, height, zoom);
  if (blend === 0) {
    ctx.drawImage(diagramLayer(canvas, from, width, height), 0, 0, width, height);
    return;
  }
  const t = blend * blend * (3 - 2 * blend);
  for (const [index, scale, alpha] of [[from, 1 - 0.34 * t, 1 - t], [from + 1, 1.32 - 0.32 * t, t]]) {
    ctx.save();
    ctx.translate(width * (1 - scale) / 2, height * (1 - scale) / 2);
    ctx.scale(scale, scale);
    // Composite the two diagrams through drawImage so their internal glows retain their color.
    const layer = diagramLayer(canvas, index, width, height);
    ctx.globalAlpha = alpha;
    ctx.drawImage(layer, 0, 0, width, height);
    ctx.restore();
  }
}

// Each scene change follows the corresponding phrase in the MiniMax recording.
const scaleCues = [0, 4.35, 8.52, 12.08, 16.53];
export const andromedaDirectionCue = 20.80;
export function cosmicPositionAt(seconds, reduced = false) {
  const next = scaleCues.findIndex((time) => time > seconds);
  const stage = next < 0 ? scaleCues.length - 1 : Math.max(0, next - 1);
  if (!stage || reduced) return stage;
  return stage - 1 + clamp((seconds - scaleCues[stage]) / 0.74, 0, 1);
}

const transitionLayers = new WeakMap();
function diagramLayer(canvas, index, width, height) {
  if (!transitionLayers.has(canvas)) transitionLayers.set(canvas, new Map());
  const layers = transitionLayers.get(canvas);
  const existing = layers.get(index);
  if (existing?.width === canvas.width && existing.height === canvas.height) return existing;
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  const ctx = layer.getContext("2d");
  ctx.setTransform(layer.width / width, 0, 0, layer.height / height, 0, 0);
  scenes[index](ctx, width, height);
  layers.set(index, layer);
  return layer;
}
