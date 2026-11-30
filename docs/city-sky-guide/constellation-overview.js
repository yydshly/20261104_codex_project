import { surface } from "./chart.js";
import { constellations } from "./data/constellations.js";
import { constellationBoundaries } from "./data/constellation-boundaries.js";
import { catalog } from "./sky.js";

const references = new Set(["UMa", "Cas", "Cyg", "Aql", "Leo", "Tau", "Ori", "Peg", "Cru", "Car"]);
const brightStars = [...catalog.values()].filter((star) => star.mag <= 4);

function plotSize(width, height) {
  const left = width < 500 ? 15 : 28;
  const top = 23;
  return { left, top, width: width - left * 2, height: height - top - 45 };
}

function project(ra, dec, plot) {
  return [
    plot.left + (1 - ra / 360) * plot.width,
    plot.top + (90 - dec) / 180 * plot.height,
  ];
}

// Keep each edge continuous when the ring crosses 0h. Polar rings close
// across the top or bottom edge of the chart, rather than across the sky.
function unwrap(ring) {
  let previous = ring[0][0];
  let min = previous;
  let max = previous;
  const points = ring.map(([ra, dec]) => {
    const delta = ((ra - previous) % 360 + 540) % 360 - 180;
    previous += delta;
    min = Math.min(min, previous);
    max = Math.max(max, previous);
    return [previous, dec];
  });
  const first = points[0];
  const last = points.at(-1);
  const pole = Math.abs(last[0] - first[0]) > 180 ? (first[1] > 0 ? 90 : -90) : null;
  return { points, min, max, pole };
}

const unwrapped = new Map(Object.entries(constellationBoundaries).map(([id, rings]) =>
  [id, rings.map(unwrap)],
));

function trace(rings, plot, fill = false) {
  const path = new Path2D();
  for (const { points, min, max, pole } of rings) {
    const first = points[0];
    const last = points.at(-1);
    const firstCopy = Math.ceil(-max / 360);
    const lastCopy = Math.floor((360 - min) / 360);
    for (let copy = firstCopy; copy <= lastCopy; copy++) {
      const offset = copy * 360;
      path.moveTo(...project(first[0] + offset, first[1], plot));
      for (let i = 1; i < points.length; i++) {
        const [ra, dec] = points[i];
        path.lineTo(...project(ra + offset, dec, plot));
      }
      if (fill && pole !== null) {
        path.lineTo(...project(last[0] + offset, pole, plot));
        path.lineTo(...project(first[0] + offset, pole, plot));
      }
      if (pole === null || fill) path.closePath();
    }
  }
  return path;
}

function drawGrid(ctx, plot) {
  const { left, top, width, height } = plot;
  const right = left + width;
  const bottom = top + height;
  ctx.beginPath();
  for (const dec of [-60, -30, 0, 30, 60]) {
    const y = project(0, dec, plot)[1];
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
  }
  for (let ra = 45; ra < 360; ra += 45) {
    const x = project(ra, 0, plot)[0];
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#829db320";
  ctx.stroke();

  const equator = project(0, 0, plot)[1];
  ctx.beginPath();
  ctx.moveTo(left, equator);
  ctx.lineTo(right, equator);
  ctx.setLineDash([2, 4]);
  ctx.strokeStyle = "#a0b9cb62";
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawAxes(ctx, plot) {
  const { left, top, width, height } = plot;
  ctx.strokeStyle = "#90aac05e";
  ctx.lineWidth = 1;
  ctx.strokeRect(left, top, width, height);
  ctx.font = '11px system-ui, "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#afc1d3";
  ctx.fillText("北天极 +90°", left + width / 2, top - 10);
  ctx.fillText("南天极 −90°", left + width / 2, top + height + 13);
  for (const hours of [24, 18, 12, 6, 0]) {
    const x = project(hours * 15, 0, plot)[0];
    ctx.fillText(hours === 12 ? "赤经 12h" : hours + "h", x, top + height + 30);
  }
  if (width > 440) {
    ctx.textAlign = "left";
    ctx.fillText("天球赤道", left + 6, project(0, 0, plot)[1] - 9);
  }
}

function drawStars(ctx, plot) {
  ctx.fillStyle = "#e3edff";
  for (const star of brightStars) {
    ctx.globalAlpha = Math.max(0.18, 0.6 - star.mag * 0.1);
    ctx.beginPath();
    ctx.arc(...project(star.ra, star.dec, plot), Math.max(0.45, 1.5 - star.mag * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLabels(ctx, plot, selected) {
  const limit = plot.left + plot.width;
  const end = plot.top + plot.height;
  const anchor = selected && project(selected.ra, selected.dec, plot);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (plot.width > 500) {
    ctx.font = '11px system-ui, "Microsoft YaHei", sans-serif';
    ctx.fillStyle = "#b1c2d5";
    ctx.strokeStyle = "#091524";
    ctx.lineWidth = 3;
    for (const entry of constellations) {
      if (entry === selected || !references.has(entry.id)) continue;
      const [x, y] = project(entry.ra, entry.dec, plot);
      if (anchor && Math.abs(anchor[0] - x) < 54 && Math.abs(anchor[1] - y) < 26) continue;
      if (x <= plot.left + 15 || x >= limit - 15) continue;
      ctx.strokeText(entry.name, x, y);
      ctx.fillText(entry.name, x, y);
    }
  }
  if (!anchor) return;

  ctx.font = '600 12px system-ui, "Microsoft YaHei", sans-serif';
  const width = ctx.measureText(selected.name).width + 14;
  const x = Math.max(plot.left + width / 2 + 3, Math.min(limit - width / 2 - 3, anchor[0]));
  const y = Math.max(plot.top + 12, Math.min(end - 12, anchor[1]));
  ctx.strokeStyle = "#e7c68cb0";
  ctx.lineWidth = 1;
  if (x !== anchor[0] || y !== anchor[1]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(...anchor);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 9, width, 18, 4);
  ctx.fillStyle = "#132034";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffe2aa";
  ctx.fillText(selected.name, x, y);
}

export function drawConstellationOverview(canvas, selectedId) {
  const box = surface(canvas);
  if (!box) return;
  const { ctx, width, height } = box;
  const plot = plotSize(width, height);
  if (plot.width <= 0 || plot.height <= 0) return;
  const { left, top } = plot;
  const background = ctx.createLinearGradient(0, top, 0, top + plot.height);
  background.addColorStop(0, "#101d31");
  background.addColorStop(0.52, "#16263c");
  background.addColorStop(1, "#0a1424");
  ctx.fillStyle = "#0c1626";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = background;
  ctx.fillRect(left, top, plot.width, plot.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, plot.width, plot.height);
  ctx.clip();
  drawGrid(ctx, plot);
  ctx.strokeStyle = "#8ea8be71";
  ctx.lineWidth = 0.8;
  for (const rings of unwrapped.values()) ctx.stroke(trace(rings, plot));
  const selected = constellations.find((entry) => entry.id === selectedId);
  if (selected) {
    const rings = unwrapped.get(selected.id);
    ctx.fillStyle = "#ebc4842e";
    ctx.fill(trace(rings, plot, true));
    ctx.strokeStyle = "#efcb87";
    ctx.lineWidth = 1.5;
    ctx.stroke(trace(rings, plot));
  }
  drawStars(ctx, plot);
  drawLabels(ctx, plot, selected);
  ctx.restore();
  drawAxes(ctx, plot);
}

export function constellationAtOverview(canvas, clientX, clientY) {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  const plot = plotSize(canvas.clientWidth, canvas.clientHeight);
  if (plot.width <= 0 || plot.height <= 0) return null;
  const x = (clientX - bounds.left) * canvas.offsetWidth / bounds.width - canvas.clientLeft;
  const y = (clientY - bounds.top) * canvas.offsetHeight / bounds.height - canvas.clientTop;
  if (x < plot.left || x > plot.left + plot.width || y < plot.top || y > plot.top + plot.height) return null;
  const hours = (24 * (1 - (x - plot.left) / plot.width)) % 24;
  const dec = 90 - (y - plot.top) / plot.height * 180;
  return globalThis.Astronomy.Constellation(hours, dec).symbol;
}
