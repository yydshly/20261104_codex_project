import { constellations } from "./data/constellations.js";
import { constellationBoundaries } from "./data/constellation-boundaries.js";
import { patterns } from "./data/stars.js";
import { catalog, skyColor } from "./sky.js";
import { surface } from "./chart.js";
import { clamp, frame, world } from "./perspective.js";

export const constellationsById = new Map(constellations.map((entry) => [entry.id, entry]));
const eqVector = (ra, dec) => world(90 - ra, dec);
// M31 center: NASA Hubble, 00h 42m 44.3s, +41° 16′ 9.4″.
export const andromedaJ2000 = {
  ra: 15 * (42 / 60 + 44.3 / 3600),
  dec: 41 + 16 / 60 + 9.4 / 3600,
};
const andromedaGalaxy = eqVector(andromedaJ2000.ra, andromedaJ2000.dec);
const rotated = new WeakMap();
const outlines = new Map();

function vectors(id) {
  if (!outlines.has(id))
    outlines.set(id, constellationBoundaries[id].map((ring) =>
      ring.map(([ra, dec]) => eqVector(ra, dec)),
    ));
  return outlines.get(id);
}

export function withConstellation(sky, id) {
  if (!rotated.has(sky)) rotated.set(sky, new Map());
  const views = rotated.get(sky);
  if (views.has(id)) return views.get(id);
  const entry = constellationsById.get(id);
  const m = sky.toJ2000;
  const toLocal = ([x, y, z]) => [
    -(m[3] * x + m[4] * y + m[5] * z),
    m[0] * x + m[1] * y + m[2] * z,
    m[6] * x + m[7] * y + m[8] * z,
  ];
  const rings = vectors(id).map((ring) => ring.map(toLocal));
  const center = toLocal(eqVector(entry.ra, entry.dec));
  let highest = center;
  let lowest = center;
  for (const ring of rings) {
    for (const point of ring) {
      if (point[2] > highest[2]) highest = point;
      if (point[2] < lowest[2]) lowest = point;
    }
  }
  const aim = center[2] > 0.08 ? center : highest;
  const target = {
    az: (Math.atan2(aim[0], aim[1]) * 180 / Math.PI + 360) % 360,
    alt: Math.asin(clamp(aim[2], -1, 1)) * 180 / Math.PI,
  };
  let nearestEdgeDot = 1;
  for (const ring of rings) {
    for (const point of ring) {
      if (point[2] < 0) continue;
      nearestEdgeDot = Math.min(nearestEdgeDot, aim[0] * point[0] + aim[1] * point[1] + aim[2] * point[2]);
    }
  }
  target.radius = Math.acos(clamp(nearestEdgeDot, -1, 1)) * 180 / Math.PI;
  const horizon = highest[2] <= 0 ? "below" : lowest[2] < 0 ? "partial" : "above";
  const view = { ...sky, constellationRings: rings, constellationName: entry.name, target, horizon };
  views.set(id, view);
  return view;
}

export const horizonLabels = {
  above: "天区在地平线上",
  partial: "天区部分在地平线上",
  below: "天区在地平线下",
};

const brightestByConstellation = new Map();
export function brightestInConstellation(id) {
  if (!brightestByConstellation.size) {
    for (const star of catalog.values()) {
      const { symbol } = Astronomy.Constellation(star.ra / 15, star.dec);
      const previous = brightestByConstellation.get(symbol);
      if (!previous || previous.mag > star.mag) brightestByConstellation.set(symbol, star);
    }
  }
  return brightestByConstellation.get(id);
}

const diagramStars = Array.from(catalog.values(), (s) => ({
  id: s.id,
  mag: s.mag,
  color: skyColor(s),
  position: eqVector(s.ra, s.dec),
}));
const diagramPositions = new Map(diagramStars.map((star) => [star.id, star.position]));

export function constellationPattern(entry) {
  return patterns.find((pattern) => pattern.name === entry.name ||
    (entry.id === "UMa" && pattern.id === "dipper"));
}

export function drawConstellationChart(canvas, entry) {
  const box = surface(canvas);
  if (!box) return;
  const { ctx, width, height } = box;
  const rings = vectors(entry.id);
  const view = { az: 90 - entry.ra, alt: entry.dec, fov: 90 };
  const trial = frame(view, width, height);
  let extent = 0;
  for (const ring of rings) {
    for (const vector of ring) {
      const point = trial.project(vector);
      if (point)
        extent = Math.max(extent, Math.abs(point[0] / width - 0.5), Math.abs(point[1] / height - 0.5));
    }
  }
  view.fov = clamp(2 * Math.atan(extent / 0.39) * 180 / Math.PI, 11, 132);
  const camera = frame(view, width, height);
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.47, 0, width * 0.5, height * 0.47, width * 0.74);
  bg.addColorStop(0, "#1a2d46");
  bg.addColorStop(1, "#080e1b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (const ring of rings) {
    const points = ring.map(camera.project).filter(Boolean);
    if (points.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = "#e4bd6e21";
    ctx.fill();
    ctx.strokeStyle = "#e7c68c";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const pattern = constellationPattern(entry);
  if (pattern) {
    ctx.beginPath();
    for (const [a, b] of pattern.edges) {
      const from = camera.project(diagramPositions.get(a));
      const to = camera.project(diagramPositions.get(b));
      if (!from || !to) continue;
      ctx.moveTo(...from);
      ctx.lineTo(...to);
    }
    ctx.strokeStyle = "#8ecef2";
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }
  for (const star of diagramStars) {
    const point = camera.project(star.position);
    if (!point || point[0] < 0 || point[0] > width || point[1] < 0 || point[1] > height) continue;
    ctx.beginPath();
    ctx.arc(...point, Math.max(0.56, 2.45 - star.mag * 0.28), 0, Math.PI * 2);
    ctx.fillStyle = star.color;
    ctx.globalAlpha = clamp(1.1 - star.mag * 0.105, 0.42, 1);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (entry.id === "And") {
    const point = camera.project(andromedaGalaxy);
    if (!point) return;
    const [x, y] = point;
    ctx.strokeStyle = "#90d6f6";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '600 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = x > width * 0.60 ? "right" : "left";
    ctx.fillStyle = "#ade6fd";
    ctx.shadowColor = "#06101a";
    ctx.shadowBlur = 4;
    ctx.fillText("M31 仙女座星系", x + (x > width * 0.60 ? -9 : 9), y - 8);
    ctx.shadowBlur = 0;
  }
}
