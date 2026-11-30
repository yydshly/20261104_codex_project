import { cities } from "./data/cities.js";
import { cosmicFacts } from "./data/cosmic-scale.js";
import { galaxyObject } from "./galaxy-objects.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp, radians } from "./perspective.js";
import { planetObject } from "./planet-objects.js";

const beijing = cities.find(({ id }) => id === "beijing");
const earth = planetObject("earth");
const galaxy = galaxyObject("milky-way", "solar-system");
const sun = galaxy.focusPosition;
const center = [0, 0, 0];
const cyan = "#8de2ef";
const gold = "#f6d199";
const pale = "#c1cfe0";
const earthLon = beijing.lon * radians;
const earthLat = beijing.lat * radians;
const radius = earth.spheres[0].radius + 0.008;
const beijingPin = [radius * Math.cos(earthLat) * Math.cos(earthLon), radius * Math.sin(earthLat),
  radius * Math.cos(earthLat) * Math.sin(earthLon)];

const descriptions = {
  outward: "从北京拉远，看到地球的轮廓和陆地。",
  galaxyOut: "从太阳系拉远。视角升到银河系主盘上方，主盘逐渐进入画面。",
  disk: "银河系的三维结构示意。扁平的星盘包含中央星棒和旋臂。",
  solar: "太阳系位于银河系主盘中的猎户支臂，距离银心约两万六千光年。",
  return: "沿银盘看会越过密集的恒星，向盘外看恒星相对稀疏。视角降低到盘面并回到地球。",
};

const openingView = { yaw: 0.53, pitch: 0.17, zoom: 2.18, target: sun };
const diskEntryView = { yaw: -0.18, pitch: 0.92, zoom: 0.94, target: center };
const diskView = { yaw: 0.17, pitch: 1.19, zoom: 0.94, target: center };
const solarView = { yaw: 0.30, pitch: 0.91, zoom: 1.07, target: [sun[0] * 0.20, 0, 0] };
const nearDiskView = { yaw: 0.58, pitch: 0.085, zoom: 0.92, target: [sun[0] * 0.32, 0, 0] };
const diveView = { yaw: 0.58, pitch: 0.055, zoom: 2.78, target: sun };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (value) => value * value * (3 - 2 * value);
const reveal = (t, start, end) => ease(clamp((t - start) / (end - start), 0, 1));

function between(from, to, t) {
  return {
    yaw: lerp(from.yaw, to.yaw, t),
    pitch: lerp(from.pitch, to.pitch, t),
    zoom: lerp(from.zoom, to.zoom, t),
    target: from.target.map((value, axis) => lerp(value, to.target[axis], t)),
  };
}

function mark(position, text, color = pale, emphasized = false) {
  return { position, text, color, emphasized };
}

function line(points, color, alpha, dashed = false, width = 1) {
  return { points, color, alpha, dashed, width };
}

// Short, schematic segment of the local spur, anchored on the shared Solar System marker.
const orionSpur = Array.from({ length: 41 }, (_, index) => {
  const theta = (index - 18) * 0.021;
  const r = sun[0] * Math.exp(theta / 2.7);
  return [r * Math.cos(theta), 0.003, r * Math.sin(theta)];
});
const bar = [[-0.25, 0.016, -0.10], [0.25, 0.016, 0.10]];
const sunLabel = mark([sun[0], 0.014, 0], "太阳系", cyan, true);
const spurAnchor = [sun[0] + 0.12, -0.22, orionSpur[28][2]];
const spurLabel = mark(spurAnchor, "猎户支臂", cyan);
const discLabels = [mark(center, "中央星棒", gold, true), mark([-0.62, 0.09, 0.52], "旋臂")];
const densePoints = galaxy.points.flatMap((point, i) => {
  if (i % 2) return [point];
  const [x, y, z] = point.position;
  const offset = Math.sin(i * 13.93) * 0.024;
  return [point, { ...point, position: [x + offset, 0.92 * y, z - 0.7 * offset],
    size: point.size * 0.68, alpha: point.alpha * 0.56 }];
});

const galaxyBody = { ...galaxy, points: densePoints };
const earthPin = { position: beijingPin, radius: 0.025, color: gold, glow: true };
const earthWithPin = {
  ...earth,
  spheres: [...earth.spheres, earthPin],
  labels: [mark(beijingPin, "北京", gold, true)],
};

// This ray illustrates an outward direction along the disk, like the north-eastern
// sector of the autumn panorama. The separate upward ray leaves the disk quickly.
const alongDisk = [sun, [sun[0] + 0.52, 0.002, 0.46]];
const aboveDisk = [sun, [sun[0] + 0.13, 0.38, 0.11]];
const alongArrow = [[sun[0] + 0.44, 0.025, 0.39], alongDisk[1], [sun[0] + 0.44, -0.021, 0.39]];
const aboveArrow = [[sun[0] + 0.084, 0.32, 0.094], aboveDisk[1], [sun[0] + 0.140, 0.31, 0.094]];
const directionLabels = [
  mark([sun[0] + 0.33, -0.07, 0.29], "沿盘面", cyan, true),
  mark([sun[0] + 0.16, 0.245, 0.10], "朝盘外", pale),
];

function globeView(zoom, turn) {
  return { yaw: earthLon - Math.PI / 2 + turn, pitch: earthLat - turn * 0.28, zoom };
}

function legend(view, text) {
  if (!view || !text) return;
  const { ctx, width, height } = view;
  ctx.font = '500 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labelWidth = ctx.measureText(text).width;
  const y = height - 17;
  ctx.fillStyle = "#060f1ee6";
  ctx.beginPath();
  ctx.roundRect((width - labelWidth) / 2 - 8, y - 9, labelWidth + 16, 18, 5);
  ctx.fill();
  ctx.fillStyle = pale;
  ctx.fillText(text, width / 2, y);
}

function makeLayer(stage) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;display:block;width:100%;height:100%";
  canvas.setAttribute("aria-hidden", "true");
  stage.append(canvas);
  return { canvas, paint: createObjectPainter(canvas) };
}

export function createTourGalaxyScene(container) {
  const stage = document.createElement("div");
  stage.className = "tour-galaxy-scene";
  stage.style.cssText = "position:absolute;inset:0;z-index:1;pointer-events:none";
  stage.setAttribute("role", "img");
  stage.hidden = true;
  const diskLayer = makeLayer(stage);
  const earthLayer = makeLayer(stage);
  container.append(stage);
  let state;

  function showEarth(zoom, turn, alpha) {
    earthLayer.canvas.style.opacity = alpha;
    if (alpha <= 0) return;
    const hasPin = zoom > 0.6;
    const view = earthLayer.paint(hasPin ? earthWithPin : earth, globeView(zoom, turn));
    legend(view, hasPin ? "地球 · 北京" : "地球");
  }

  function showDisk(camera, { labels, lines = [], sunVisible, note }) {
    const view = diskLayer.paint({ ...galaxyBody, labels, lines,
      spheres: sunVisible ? galaxyBody.spheres : [] }, camera);
    legend(view, note);
  }

  function paint() {
    if (!state) return;
    const { phase, t, reduced } = state;
    if (phase === "outward") {
      diskLayer.canvas.style.opacity = 0;
      showEarth(reduced ? 1.05 : 1.51 * Math.exp(-2.65 * ease(t)), 0.28 * t, 1);
      return;
    }

    diskLayer.canvas.style.opacity = 1;
    showEarth(0, 0, 0);
    if (phase === "galaxyOut") {
      const camera = between(openingView, diskEntryView, reduced ? 1 : ease(t));
      showDisk(camera, {
        labels: [sunLabel], sunVisible: true,
        note: t < 0.62 && !reduced ? "视角离开银盘" : "银河系主盘",
      });
      return;
    }

    if (phase === "disk") {
      showDisk(between(diskEntryView, diskView, reduced ? 1 : ease(t)), {
        labels: discLabels,
        lines: [line(bar, gold, 0.32, false, 1.4)],
        sunVisible: false,
        note: `银河系主盘直径约 ${cosmicFacts.milkyWayDiameterLightYears / 10_000} 万光年`,
      });
      return;
    }

    if (phase === "solar") {
      const emphasis = reduced ? 1 : reveal(t, 0, 0.55);
      showDisk(between(diskView, solarView, reduced ? 1 : ease(t)), {
        labels: [sunLabel, mark(center, "银心", gold), ...(emphasis > 0.18 ? [spurLabel] : [])],
        lines: [line(orionSpur, cyan, 0.72 * emphasis, false, 1.8),
          line([orionSpur[28], spurAnchor], cyan, 0.52 * emphasis),
          line([center, sun], gold, 0.55 * emphasis, true)],
        sunVisible: true,
        note: `太阳系距银心约 ${cosmicFacts.sunGalacticRadiusLightYears / 10_000} 万光年`,
      });
      return;
    }

    const lower = reduced ? 1 : reveal(t, 0, 0.55);
    const approach = reduced ? 0 : reveal(t, 0.56, 0.92);
    const earthAlpha = reduced ? 0 : reveal(t, 0.72, 0.92);
    const rayStrength = (reduced ? 1 : reveal(t, 0.15, 0.44)) * (1 - earthAlpha);
    const camera = between(between(solarView, nearDiskView, lower), diveView, approach);
    showDisk(camera, {
      labels: [sunLabel, ...(rayStrength > 0.30 ? directionLabels : [])],
      lines: [line(alongDisk, cyan, rayStrength * 0.90, false, 2), line(alongArrow, cyan, rayStrength * 0.90),
        line(aboveDisk, pale, rayStrength * 0.80, true, 1.4), line(aboveArrow, pale, rayStrength * 0.80)],
      sunVisible: true,
      note: "沿银盘望去，许多恒星的光叠成一条带",
    });
    showEarth(lerp(0.13, 1.4, reveal(t, 0.70, 1)), 0.31 * (1 - t), earthAlpha);
  }

  const resize = new ResizeObserver(paint);
  resize.observe(stage);
  return {
    render(phase, progress, reduced, { opacity = 1 } = {}) {
      if (!Object.hasOwn(descriptions, phase) || opacity <= 0) {
        stage.hidden = true;
        delete stage.dataset.phase;
        state = null;
        return;
      }
      if (state?.phase !== phase) {
        stage.dataset.phase = phase;
        stage.setAttribute("aria-label", descriptions[phase]);
      }
      stage.hidden = false;
      stage.style.opacity = opacity;
      const t = reduced ? 1 : Math.round(clamp(progress, 0, 1) * 160) / 160;
      if (state?.phase === phase && state.t === t && state.reduced === reduced) return;
      state = { phase, t, reduced };
      paint();
    },
    dispose() {
      resize.disconnect();
      stage.remove();
    },
  };
}
