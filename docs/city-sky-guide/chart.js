import { patterns } from "./data/stars.js";
import { catalog } from "./sky.js";
const rad = Math.PI / 180,
  tau = 2 * Math.PI;
export function surface(canvas) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (
    canvas.width !== Math.round(width * dpr) ||
    canvas.height !== Math.round(height * dpr)
  ) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}
function circle(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function ring(c, x, y, r, stroke) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.strokeStyle = stroke;
  c.stroke();
}
function line(c, x, y, xx, yy, color) {
  c.beginPath();
  c.strokeStyle = color;
  c.moveTo(x, y);
  c.lineTo(xx, yy);
  c.stroke();
}
function label(c, str, x, y, color, size = 12, align = "center") {
  c.font = size + 'px "Microsoft YaHei", sans-serif';
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(str, x, y);
}
export function patternArt(canvas, id) {
  const frame = surface(canvas);
  if (!frame) return;
  const { ctx: c, width: w, height: h } = frame;
  if (id === "polar") {
    const cx = w / 2,
      cy = h / 2,
      r = Math.min(w * 0.45, h * 0.43);
    for (const radius of [r * 0.34, r * 0.67, r])
      ring(c, cx, cy, radius, "#ba9e693f");
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      line(c, cx, cy, cx + r * Math.sin(a), cy - r * Math.cos(a), "#ad96612e");
    }
    for (const s of catalog.values()) {
      if (s.dec < 50 || s.mag > 5.4) continue;
      const d = ((90 - s.dec) / 40) * r;
      circle(
        c,
        cx + d * Math.sin(s.ra * rad),
        cy - d * Math.cos(s.ra * rad),
        Math.max(0.65, 2.1 - 0.25 * s.mag),
        "#deca9f",
      );
    }
    label(c, "现代星表 · 北极投影示意", cx, h - 5, "#aeb6bd", 11);
    return;
  }
  const pattern = patterns.find((p) => p.id === id);
  if (!pattern) return;
  const samples = [...new Set(pattern.edges.flat())]
    .map((n) => catalog.get(n))
    .filter(Boolean);
  const dec0 = samples.reduce((v, s) => v + s.dec, 0) / samples.length;
  const v = samples.map((s) => ({
    id: s.id,
    x: -s.ra * Math.cos(dec0 * rad),
    y: -s.dec,
  }));
  const xs = v.map((p) => p.x),
    ys = v.map((p) => p.y);
  const xmin = Math.min(...xs),
    xmax = Math.max(...xs),
    ymin = Math.min(...ys),
    ymax = Math.max(...ys);
  const z = Math.min(
    (w * 0.72) / (xmax - xmin || 1),
    (h * 0.62) / (ymax - ymin || 1),
  );
  const points = new Map(
    v.map((p) => [
      p.id,
      [
        (p.x - (xmin + xmax) / 2) * z + w / 2,
        (p.y - (ymin + ymax) / 2) * z + h / 2,
      ],
    ]),
  );
  for (const [a, b] of pattern.edges)
    if (points.has(a) && points.has(b))
      line(c, ...points.get(a), ...points.get(b), "#8da8be");
  for (const p of points.values()) {
    circle(c, ...p, w > 150 ? 5 : 3, "#d9c69a21");
    circle(c, ...p, w > 150 ? 2.3 : 1.6, "#e8d8b5");
  }
}
