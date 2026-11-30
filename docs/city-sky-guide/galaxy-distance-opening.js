import { galaxyObject } from "./galaxy-objects.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { planetObject } from "./planet-objects.js";

const center = [0, 0, 0];
const blue = "#92e7f3";
const gold = "#f6cf91";
const soft = "#c2d5e9";
const solar = planetObject("solar-system", "earth");
const globe = solar.spheres.find(({ id }) => id === "earth");
const sun = solar.spheres.find(({ id }) => id === "sun");
const galaxy = galaxyObject("milky-way", "solar-system");
// A half turn keeps the transition's home marker to the left of the silver core.
const turnGalaxy = ([x, y, z]) => [-x, y, -z];
const home = turnGalaxy(galaxy.focusPosition);
const disk = galaxy.points.map((point) => ({ ...point, position: turnGalaxy(point.position) }));
const localScale = 0.07;
const intoGalaxy = (position) => position.map((value, index) => home[index] + localScale * value);
const solarDistance = 3.25;
const mix = (start, end, amount) => start + (end - start) * amount;
const mixPoint = (start, end, amount) => start.map((value, index) => mix(value, end[index], amount));
const ease = (t) => t * t * (3 - 2 * t);
const ramp = (t, start, end) => ease(clamp((t - start) / (end - start), 0, 1));

const descriptions = {
  earth: "蓝色的地球，是太阳系内的一颗行星。",
  solar: "镜头从地球拉远，太阳在中心，地球和其他行星各自沿轨道围绕太阳。所示轨道和天体大小为示意。",
  milkyOut: "镜头从太阳系拉远到银河系。蓝色点是银盘内的太阳系，金色点是银心。银河系星光结构为示意。",
};

function dimensions(canvas) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  return { width, height, focal: Math.min(width * 1.3, height * 1.61) };
}

function solarCamera(canvas, t) {
  const { width, height, focal } = dimensions(canvas);
  const globePixels = Math.min(width * 0.18, height * 0.27);
  const closeZoom = solarDistance * globePixels / (globe.radius * focal);
  const wideZoom = solarDistance * Math.min(width * 0.37, height * 0.61) / (1.12 * focal);
  const pull = ramp(t, 0, 0.83);
  const turn = ramp(t, 0.05, 0.92);
  return {
    target: mixPoint(globe.position, center, ramp(t, 0.10, 0.68)),
    yaw: mix(0.35, -0.22, turn), pitch: mix(0.12, 0.66, turn),
    distance: solarDistance, zoom: closeZoom * (wideZoom / closeZoom) ** pull, centerY: 0.44,
  };
}

function textBox(view, label, x, y, color) {
  const { ctx, width, height } = view;
  const size = width < 400 ? 11 : 13;
  ctx.font = `600 ${size}px "Microsoft YaHei", sans-serif`;
  const half = ctx.measureText(label).width / 2 + 7;
  const middle = clamp(x, half + 6, width - half - 6);
  const top = clamp(y - 10, 5, height - 23);
  ctx.beginPath();
  ctx.roundRect(middle - half, top, half * 2, 20, 5);
  ctx.fillStyle = "#0a1526ed";
  ctx.fill();
  ctx.strokeStyle = color + "63";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, middle, top + 10);
  return [middle, top];
}

function mark(view, position, label, color, offsetX, offsetY, radius = 0) {
  if (!view) return;
  const { ctx, width, height } = view;
  const [x, y, scale] = view.project(position);
  if (x < 5 || x > width - 5 || y < 8 || y > height - 28) return;
  const startY = y + (radius && Math.sign(offsetY) * radius * scale);
  const [middle, top] = textBox(view, label, x + offsetX, y + offsetY, color);
  ctx.beginPath();
  ctx.moveTo(middle, offsetY > 0 ? top : top + 20);
  ctx.lineTo(x, startY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function footer(view, label) {
  if (view) textBox(view, label, view.width / 2, view.height - 16, soft);
}

function localScene(visibility) {
  return {
    spheres: visibility ? solar.spheres.map((body) => body === globe ? body : { ...body, alpha: visibility }) : [globe],
    lines: visibility ? solar.lines.map((line) => ({ ...line, alpha: line.alpha * visibility })) : [],
    points: visibility ? solar.points.map((point) => ({ ...point, alpha: point.alpha * visibility })) : [],
  };
}

function paintSolar(canvas, draw, t) {
  const wide = ramp(t, 0.12, 0.56);
  const view = draw(localScene(wide), solarCamera(canvas, t));
  if (!view) return;
  const scale = view.project(globe.position)[2];
  const close = globe.radius * scale;
  mark(view, globe.position, "地球", blue, ramp(t, 0.22, 0.72) * 26, close + 23, globe.radius);
  if (wide > 0.30) mark(view, sun.position, "太阳", gold, -35, -30, sun.radius);
  if (t >= 0.65) footer(view, "太阳系 · 地球和其他行星绕太阳运行");
}

function localInGalaxy(visibility) {
  return {
    points: solar.points.map((point) => ({ ...point, position: intoGalaxy(point.position), alpha: point.alpha * visibility })),
    spheres: solar.spheres.map((body) => ({ ...body, position: intoGalaxy(body.position),
      radius: localScale * body.radius, alpha: visibility })),
    lines: solar.lines.map((line) => ({ ...line, points: line.points.map(intoGalaxy), alpha: line.alpha * visibility })),
  };
}

function paintGalaxy(canvas, draw, t) {
  const { width, height, focal } = dimensions(canvas);
  const from = solarCamera(canvas, 1);
  const reveal = ramp(t, 0.19, 0.81);
  const backingAway = ramp(t, 0, 0.95);
  const distant = 4.1;
  const initialDistance = localScale * solarDistance;
  const finalZoom = distant * Math.min(width * 0.40, height * 0.64) / (1.12 * focal);
  const startVisible = 1 - ramp(t, 0.18, 0.48);
  const nearby = startVisible ? localInGalaxy(startVisible) : { points: [], spheres: [], lines: [] };
  const marker = ramp(t, 0.26, 0.60);
  const core = ramp(t, 0.38, 0.80);
  const view = draw({
    points: reveal ? [...disk.map((point) => ({ ...point, alpha: point.alpha * reveal })), ...nearby.points] : nearby.points,
    lines: nearby.lines,
    spheres: [...nearby.spheres,
      ...(marker ? [{ position: home, radius: 0.027, color: blue, alpha: marker, glow: true }] : []),
      ...(core ? [{ position: center, radius: 0.019, color: gold, alpha: core, glow: true }] : []),
    ],
  }, {
    target: mixPoint(home, [-0.16, 0, 0], reveal),
    yaw: mix(from.yaw, -0.21, reveal), pitch: mix(from.pitch, 0.52, reveal),
    centerY: from.centerY, zoom: mix(from.zoom, finalZoom, reveal),
    distance: initialDistance * (distant / initialDistance) ** backingAway,
  });
  if (!view) return;
  if (marker < 0.38) {
    const earth = intoGalaxy(globe.position);
    const earthRadius = globe.radius * localScale;
    const close = earthRadius * view.project(earth)[2];
    mark(view, earth, "地球", blue, 26, close + 23, earthRadius);
    mark(view, home, "太阳", gold, -35, -30, sun.radius * localScale);
    footer(view, "太阳系 · 地球和其他行星绕太阳运行");
  } else {
    const peel = ramp(t, 0.38, 1);
    mark(view, home, "太阳系", blue, mix(-32, -44, peel), mix(30, 23, peel), 0.02);
    if (core > 0.45) mark(view, center, "银河系中心（银心）", gold, 53, -27, 0.019);
    footer(view, "银河系 · 太阳系的位置在银盘内");
  }
}

export function createGalaxyDistanceOpening(canvas) {
  const draw = createObjectPainter(canvas);
  let state;

  function paint() {
    if (!state || !canvas.clientWidth || !canvas.clientHeight) return;
    const { phase, progress } = state;
    if (phase === "milkyOut") paintGalaxy(canvas, draw, progress);
    else paintSolar(canvas, draw, progress);
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  canvas.setAttribute("role", "img");
  return {
    render(phase, progress, { reducedMotion = false } = {}) {
      if (!Object.hasOwn(descriptions, phase)) {
        delete canvas.dataset.distanceOpening;
        state = undefined;
        return;
      }
      const t = phase === "earth" ? 0 : reducedMotion ? 1 : Math.round(clamp(progress, 0, 1) * 240) / 240;
      if (state?.phase === phase && state.progress === t) return;
      if (state?.phase !== phase) {
        canvas.dataset.distanceOpening = phase;
        canvas.setAttribute("aria-label", descriptions[phase]);
      }
      state = { phase, progress: t };
      paint();
    },
    dispose() {
      resize.disconnect();
      state = undefined;
    },
  };
}
