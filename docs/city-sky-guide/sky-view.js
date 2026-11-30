import { patterns } from "./data/stars.js";
import { skyColor } from "./sky.js";
import { surface } from "./chart.js";
import { world, frame, radians, ridge, terrainTop, clamp } from "./perspective.js";

const tau = Math.PI * 2;
const horizonLabels = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
const horizonCurve = Array.from({ length: 181 }, (_, i) => world(i * 2, 0));
const unitProgress = (value) => clamp(value ?? 1, 0, 1);
const cachedStars = new WeakMap();
const gridCurves = [];
for (let alt = 15; alt <= 75; alt += 15)
  gridCurves.push(Array.from({ length: 181 }, (_, i) => world(i * 2, alt)));
for (let az = 0; az < 360; az += 30)
  gridCurves.push(Array.from({ length: 46 }, (_, i) => world(az, i * 2)));
function drawCurve(ctx, camera, curve, color) {
  ctx.strokeStyle = color;
  ctx.beginPath();
  let started = false;
  for (const v of curve) {
    const p = camera.project(v);
    if (!p) {
      started = false;
      continue;
    }
    if (started) ctx.lineTo(...p);
    else ctx.moveTo(...p);
    started = true;
  }
  ctx.stroke();
}
function paragraph(ctx, text, x, y, color, size = 13) {
  ctx.font = size + 'px "Microsoft YaHei",sans-serif';
  ctx.fillStyle = color;
  ctx.shadowColor = "#060d1b";
  ctx.shadowBlur = 4;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}
function starDisc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fill();
}
function pointBetween(from, to, progress) {
  return [
    from[0] + (to[0] - from[0]) * progress,
    from[1] + (to[1] - from[1]) * progress,
  ];
}
function pointVisible([x, y], f, margin) {
  return (
    x >= margin && x <= f.width - margin &&
    y >= margin && y <= f.height - margin
  );
}
function drawGuideHorizon(c, f, az, progress, showLabel = true) {
  if (progress <= 0) return;
  const extent = 180 * progress;
  const steps = Math.ceil(extent);
  const curve = progress === 1
    ? horizonCurve
    : Array.from({ length: 2 * steps + 1 }, (_, i) =>
        world(az + extent * (i / steps - 1), 0),
      );
  c.save();
  c.lineWidth = 1;
  drawCurve(c, f, curve, "#ebcc90aa");
  const anchor = f.project(world(az, 0));
  if (
    showLabel && anchor && pointVisible(anchor, f, 20) &&
    anchor[0] >= 45 && anchor[0] <= f.width - 45
  ) {
    c.textAlign = "center";
    c.globalAlpha = Math.min(1, progress * 3);
    paragraph(c, "地平线", anchor[0], anchor[1] - 10, "#f4ddb0", 14);
  }
  c.restore();
}
function drawAltitudeArc(c, f, { az, degrees, progress, labelOffset = 5 }) {
  const altitude = clamp(degrees, 0, 90) * unitProgress(progress);
  if (altitude <= 0) return;
  const steps = Math.ceil(altitude);
  const curve = Array.from({ length: steps + 1 }, (_, i) =>
    world(az, altitude * i / steps),
  );
  c.save();
  c.lineWidth = 1.5;
  drawCurve(c, f, curve, "#f6d890dd");
  const tip = f.project(curve.at(-1));
  if (tip && pointVisible(tip, f, 12)) {
    const [x, y] = tip;
    const putRight = x < f.width - 52;
    starDisc(c, x, y, 3, "#fbdc9d");
    c.textAlign = putRight ? "left" : "right";
    paragraph(
      c,
      Math.round(altitude * 10) / 10 + "°",
      x + (putRight ? 9 : -9),
      y + labelOffset,
      "#ffe7b2",
      14,
    );
  }
  c.restore();
}
function drawHiddenSun(c, f, sun, opacity) {
  const mark = f.project(world(sun.az, sun.alt));
  if (!mark || !pointVisible(mark, f, 10) || sun.alt >= 0) return;
  const [x, y] = mark;
  c.save();
  c.globalAlpha = opacity;
  c.lineWidth = 1.4;
  c.setLineDash([4, 5]);
  const points = Array.from({ length: 25 }, (_, i) => world(sun.az, sun.alt * i / 24));
  drawCurve(c, f, points, "#ebbc76d9");
  c.setLineDash([]);
  c.strokeStyle = "#ffd48e";
  c.beginPath();
  c.arc(x, y, 5, 0, tau);
  c.stroke();
  const left = x + 115 > f.width;
  c.textAlign = left ? "right" : "left";
  paragraph(c, "太阳（地平线下）", x + (left ? -10 : 10), y + 4, "#ffe0a8", 12);
  c.restore();
}
function drawAltitudeReference(c, f, { az, degrees, label }) {
  const point = f.project(world(az, degrees));
  if (!point || !pointVisible(point, f, 12)) return;
  const [x, y] = point;
  c.save();
  c.strokeStyle = "#b4c9e3a0";
  c.lineWidth = 1;
  c.setLineDash([3, 4]);
  c.beginPath();
  c.moveTo(Math.max(8, x - 30), y);
  c.lineTo(Math.min(f.width - 8, x + 30), y);
  c.stroke();
  if (label) {
    c.font = '12px "Microsoft YaHei",sans-serif';
    const half = c.measureText(label).width / 2;
    const labelX = clamp(x + 37 + half, half + 8, f.width - half - 8);
    // Reserve the top bar and the compact comparison panel at its left edge.
    const panelRight = Math.max(12, 0.032 * f.width) + 168;
    if (y >= 52 && (y >= 166 || labelX - half >= panelRight)) {
      c.textAlign = "center";
      paragraph(c, label, labelX, Math.max(65, y + 4), "#c8dcf0", 12);
    }
  }
  c.restore();
}
function drawMotionTrail(c, f, { points, progress }) {
  const last = unitProgress(progress) * (points.length - 1);
  if (last <= 0) return;
  const end = Math.floor(last);
  const directions = points
    .slice(0, end + 1)
    .map(({ az, alt }) => world(az, alt));
  if (last > end) {
    const from = directions.at(-1);
    const { az, alt } = points[end + 1];
    const to = world(az, alt);
    directions.push(from.map((axis, i) => axis + (to[i] - axis) * (last - end)));
  }
  c.save();
  c.lineCap = "round";
  c.lineWidth = 1.6;
  c.setLineDash([1, 5]);
  drawCurve(c, f, directions, "#a8c9f4c7");
  c.restore();
}
function drawGalacticBand(c, f, band, [start, end], glow) {
  const curve = band.slice(start, end + 1).map(({ az, alt }) => world(az, alt));
  if (curve.length < 2) return;
  c.save();
  c.globalAlpha = unitProgress(glow);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.lineWidth = 14;
  drawCurve(c, f, curve, "#9dc8f016");
  c.lineWidth = 5;
  drawCurve(c, f, curve, "#b6d4f128");
  c.lineWidth = 1;
  drawCurve(c, f, curve, "#d8e8ff84");
  c.restore();
}
function drawGuideFocus(c, f, positions, ids, strength) {
  c.save();
  for (const id of ids) {
    const point = positions.get(id);
    if (!point || !pointVisible(point, f, -20)) continue;
    const [x, y] = point;
    const radius = 13 + (1 - strength) * 8;
    const glow = c.createRadialGradient(x, y, 0, x, y, radius + 10);
    glow.addColorStop(0, "#fff3c872");
    glow.addColorStop(0.5, "#efd39326");
    glow.addColorStop(1, "#efd39300");
    c.globalAlpha = strength * 0.75;
    starDisc(c, x, y, radius + 10, glow);
    c.strokeStyle = "#ffe1a4";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x, y, radius, 0, tau);
    c.stroke();
  }
  c.restore();
}
function cached(sky) {
  if (cachedStars.has(sky)) return cachedStars.get(sky);
  const stars = sky.visible.map((s) => ({
    s,
    v: world(s.az, s.alt),
    color: skyColor(s),
    ground: undefined,
  }));
  cachedStars.set(sky, stars);
  return stars;
}
function drawMoon(ctx, x, y, r, sky, f) {
  const s = sky.planets.find((p) => p.id === "Moon"),
    m = world(s.az, s.alt),
    sun = world(sky.sun.az, sky.sun.alt);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const d = dot(sun, m),
    t = sun.map((n, i) => n - d * m[i]);
  const centerZ = dot(m, f.forward),
    derivZ = dot(t, f.forward);
  const angle = Math.atan2(
    -(dot(t, f.up) * centerZ - dot(m, f.up) * derivZ),
    dot(t, f.right) * centerZ - dot(m, f.right) * derivZ,
  );
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  starDisc(ctx, 0, 0, r, "#647387");
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  const terminator = 1 - 2 * sky.moonFraction;
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI / 2 - (i * Math.PI) / 32;
    ctx.lineTo(r * terminator * Math.cos(a), r * Math.sin(a));
  }
  ctx.fillStyle = "#ffe6bf";
  ctx.fill();
  ctx.restore();
}
function drawLand(c, f, az, enabled) {
  const bottomUp = f.forward[2] - (f.height / (2 * f.focal)) * f.up[2];
  if (
    bottomUp /
      Math.hypot(1, f.width / (2 * f.focal), f.height / (2 * f.focal)) >
    Math.sin(10 * radians)
  )
    return;
  const colors = [
    ["#334053", "#202d40"],
    ["#263547", "#142332"],
    ["#162534", "#09131e"],
  ];
  const lineFor = (level, a) =>
    f.project(world(a, enabled ? ridge(a, level) : 0));
  for (let k = 0; k < (enabled ? 3 : 1); k++) {
    // Look through a little beyond the sides to cover wide aspect ratios.
    const points = [];
    for (let delta = -99; delta <= 99; delta += 0.3) {
      const p = lineFor(k, az + delta);
      if (p) points.push(p);
    }
    if (points.length < 2) continue;
    c.beginPath();
    c.moveTo(...points[0]);
    for (const p of points.slice(1)) c.lineTo(...p);
    c.lineTo(points.at(-1)[0], Math.max(f.height + 1, points.at(-1)[1] + 1));
    c.lineTo(points[0][0], Math.max(f.height + 1, points[0][1] + 1));
    c.closePath();
    const wash = c.createLinearGradient(
      0,
      Math.min(...points.map((p) => p[1])),
      0,
      f.height + 10,
    );
    wash.addColorStop(0, colors[k][0]);
    wash.addColorStop(1, colors[k][1]);
    c.fillStyle = enabled ? wash : "#172331";
    c.fill();
  }
}
export function drawSky(canvas, sky, selected, layers, view, backdrop) {
  const box = surface(canvas);
  if (!box) return [];
  const { ctx: c, width: w, height: h } = box,
    f = frame(view, w, h);
  backdrop(f, sky);
  const data = cached(sky),
    positions = new Map(),
    picks = [];
  if (layers.grids) {
    c.lineWidth = 0.8;
    for (const curve of gridCurves)
      drawCurve(c, f, curve, "rgba(154,184,207,.18)");
  }
  if (layers.bandGlow > 0 && layers.bandSegment)
    drawGalacticBand(c, f, sky.band, layers.bandSegment, layers.bandGlow);
  if (layers.motionTrail) drawMotionTrail(c, f, layers.motionTrail);
  if (sky.constellationRings) {
    c.save();
    c.lineWidth = 1.55;
    c.setLineDash([4, 4]);
    for (const ring of sky.constellationRings) drawCurve(c, f, ring, "#f4ce83e0");
    c.restore();
  }
  for (const entry of data) {
    const { s, v, color } = entry;
    if (layers.terrain) {
      entry.ground ??= terrainTop(s.az);
      if (s.alt < entry.ground) continue;
    }
    const p = f.project(v);
    if (!p) continue;
    positions.set(s.id, p);
    if (p[0] < -12 || p[0] > w + 12 || p[1] < -12 || p[1] > h + 12) continue;
    picks.push({ p, s, color });
  }
  const patternProgress = unitProgress(layers.patternProgress);
  if ((layers.lines || layers.patterns?.length) && patternProgress > 0) {
    for (const group of patterns) {
      if (layers.patterns && !layers.patterns.includes(group.id)) continue;
      c.strokeStyle = layers.patternColor ?? (
        group.id === "summer" || layers.patterns
          ? "rgba(223,200,149,.52)"
          : "rgba(166,194,226,.50)");
      c.lineWidth = layers.patternWidth ?? (layers.patterns ? 1.35 : 1);
      c.beginPath();
      const visibleEdges = group.edges.length * patternProgress;
      for (let i = 0; i < visibleEdges; i++) {
        const [a, b] = group.edges[i];
        const p = positions.get(a),
          q = positions.get(b);
        if (p && q) {
          const end = i + 1 > visibleEdges ? pointBetween(p, q, visibleEdges - i) : q;
          c.moveTo(...p);
          c.lineTo(...end);
        }
      }
      c.stroke();
    }
  }
  const pointerProgress = unitProgress(layers.pointerProgress);
  if (layers.pointer && pointerProgress > 0) {
    const [tip, end] = layers.pointer.map((id) => positions.get(id));
    if (tip && end) {
      const story = layers.pointerStory;
      // Only the legend uses a bowed stroke. The navigation ray remains straight.
      const bend = story ? Math.min(46, Math.hypot(end[0] - tip[0], end[1] - tip[1]) * 0.22) : 0;
      const at = (t) => {
        const point = pointBetween(tip, end, t);
        point[1] -= bend * 4 * t * (1 - t);
        return point;
      };
      const front = at(pointerProgress);
      c.save();
      c.lineWidth = story ? 1.7 : 1.25;
      c.setLineDash(story ? [2, 5] : [4, 6]);
      c.strokeStyle = "#f1d9a5c0";
      c.beginPath();
      c.moveTo(...tip);
      const steps = story ? 18 : 1;
      for (let i = 1; i <= steps; i++) c.lineTo(...at(pointerProgress * i / steps));
      c.stroke();
      c.restore();
      if (pointerProgress < 1 && pointVisible(front, f, 0))
        starDisc(c, ...front, 2, "#f9dfa9");
      if (story && pointerProgress >= 0.78) {
        const anchor = at(0.5);
        if (pointVisible(anchor, f, 52)) {
          c.textAlign = "center";
          paragraph(c, story, anchor[0], anchor[1] - 9, "#ffe7b2", 13);
        }
      }
    }
  }
  const daylight = clamp((sky.sunAlt + 12) / 18, 0, 1);
  for (const {
    s,
    p: [x, y],
    color,
  } of picks) {
    const r =
      s.id === "Moon"
        ? Math.max(4, f.focal * Math.tan(0.26 * radians))
        : Math.max(0.55, 2.6 - 0.37 * s.mag);
    const visibility = s.id === "Moon" ? 1 : 1 - daylight * clamp(0.35 + s.mag * 0.11, 0.12, 0.97);
    if (s.mag < 2 && visibility > 0.4) {
      c.globalAlpha = visibility;
      const radius = (s.id === "Moon" ? 6 : 4.6) * r,
        g = c.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, color + "a8");
      g.addColorStop(0.24, color + "42");
      g.addColorStop(1, color + "00");
      starDisc(c, x, y, radius, g);
      c.globalAlpha = 1;
    }
    if (s.id === "Moon") drawMoon(c, x, y, r, sky, f);
    else {
      c.globalAlpha = visibility * clamp(1.14 - 0.095 * s.mag, 0.44, 1);
      starDisc(c, x, y, r, color);
      c.globalAlpha = 1;
    }
  }
  if (layers.localHorizon !== false) drawLand(c, f, view.az, layers.terrain);
  if (layers.horizon !== undefined)
    drawGuideHorizon(c, f, layers.horizon, unitProgress(layers.horizonProgress), layers.horizonLabel);
  if (layers.hiddenSun > 0) drawHiddenSun(c, f, sky.sun, unitProgress(layers.hiddenSun));
  if (layers.referenceAltitude) drawAltitudeReference(c, f, layers.referenceAltitude);
  if (layers.altitudeArc) drawAltitudeArc(c, f, layers.altitudeArc);
  if (layers.compass !== false && (layers.grids || view.alt < 50)) {
    c.textAlign = "center";
    for (let az = 0; az < 360; az += 45) {
      const alt = layers.terrain ? terrainTop(az) : 0,
        p = f.project(world(az, alt));
      if (p && p[0] > 25 && p[0] < w - 25 && p[1] > 24 && p[1] < h - 20)
        paragraph(c, horizonLabels[az / 45], p[0], p[1] + 16, "#d1d9de", 12);
    }
  }
  if (layers.focusPulse > 0)
    drawGuideFocus(
      c, f, positions, layers.focusIds ?? [selected], unitProgress(layers.focusPulse),
    );
  const tags = picks.filter(
    ({ s }) => s.id === selected || layers.labels?.includes(s.id) || (layers.names && s.name),
  );
  tags.sort((a, b) =>
    a.s.id === selected ? -1 : b.s.id === selected ? 1 : a.s.mag - b.s.mag,
  );
  const rectangles = [];
  c.textAlign = "left";
  c.font = '13px "Microsoft YaHei",sans-serif';
  for (const {
    s,
    p: [x, y],
  } of tags) {
    if (x < 3 || x > w - 10 || y < 18 || y > h - 12) continue;
    const active = s.id === selected,
      guided = layers.labels?.includes(s.id),
      showKind = guided && layers.labelKinds,
      name = s.name || "HIP " + s.id,
      text = showKind ? `${name} · ${s.kind}` : name,
      tw = c.measureText(text).width,
      tx = x + tw + 20 < w ? x + 12 : x - tw - 12,
      ty = layers.labelsBelow?.includes(s.id) ? y + 17 : y - 8;
    if (active || showKind) {
      c.strokeStyle = active ? "#efd59b" : "#c4d6e685";
      c.lineWidth = 1;
      c.beginPath();
      c.arc(x, y, active ? 9 : 6, 0, tau);
      c.stroke();
    }
    if (
      rectangles.some(
        ([a, b, right, bottom]) =>
          tx < right + 8 &&
          tx + tw > a - 8 &&
          ty > b - 3 &&
          ty - 13 < bottom + 3,
      )
    )
      continue;
    paragraph(c, text, tx, ty, active || (guided && !showKind) ? "#f5dc9d" : "#c4d6e6");
    rectangles.push([tx, ty - 13, tx + tw, ty]);
    if (rectangles.length > 12) break;
  }
  return picks;
}
