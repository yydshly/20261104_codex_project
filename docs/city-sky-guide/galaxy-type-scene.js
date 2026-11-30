import { surface } from "./chart.js";
import { galaxyObject } from "./galaxy-objects.js";
import { clamp } from "./perspective.js";

const tau = Math.PI * 2;
const white = "#eef3f9";
const gold = "#f6d199";
const muted = "#a5b8cf";
const oldStars = ["#fff1d7", "#f3c98f", "#e0b392", "#b7c2df"];
const youngStars = ["#acd8fc", "#7c9de8", "#e3f0ff", "#ecb2d5"];

const types = [
  { id: "spiral", title: "旋涡星系", feature: "薄星盘与旋臂" },
  { id: "elliptical", title: "椭圆星系", feature: "立体椭球" },
  { id: "lenticular", title: "透镜星系", feature: "星盘与中央隆起" },
  { id: "irregular", title: "不规则星系", feature: "非对称亮区" },
];

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function noise(random) {
  return random() + random() + random() + random() - 2;
}

function cloud(count, random, axes, center = [0, 0, 0]) {
  return Array.from({ length: count }, (_, index) => {
    const y = random() * 2 - 1;
    const phase = random() * tau;
    const radius = Math.pow(random(), 1.16);
    const equator = Math.sqrt(1 - y * y);
    const direction = [equator * Math.cos(phase), y, equator * Math.sin(phase)];
    return {
      position: axes.map((axis, i) => center[i] + axis * direction[i] * radius),
      color: oldStars[index % oldStars.length],
      size: 0.62 + random() * 0.8,
      alpha: (1 - 0.53 * radius) * (0.32 + 0.53 * random()),
    };
  });
}

function makeLenticular() {
  const random = randomSequence(3258);
  const disk = Array.from({ length: 1020 }, (_, index) => {
    const radius = Math.pow(random(), 0.69) * 0.95;
    const phase = random() * tau;
    return {
      position: [radius * Math.cos(phase), noise(random) * 0.045, radius * Math.sin(phase)],
      color: oldStars[index % oldStars.length],
      size: 0.48 + random() * 0.63,
      alpha: (1 - 0.52 * radius) * (0.25 + 0.46 * random()),
    };
  });
  return [...disk, ...cloud(550, random, [0.40, 0.28, 0.36])];
}

function makeIrregular() {
  const random = randomSequence(4449);
  const brightKnots = [
    [[-0.51, 0.17, -0.26], [0.38, 0.18, 0.19], 210],
    [[0.18, -0.13, 0.27], [0.29, 0.25, 0.40], 280],
    [[0.42, 0.29, -0.31], [0.20, 0.14, 0.32], 165],
    [[-0.13, -0.27, 0.25], [0.37, 0.21, 0.20], 210],
  ];
  const scattered = cloud(420, random, [0.87, 0.36, 0.57], [-0.14, 0, 0.05]);
  const knots = brightKnots.flatMap(([center, axes, count]) => cloud(count, random, axes, center));
  return [...scattered, ...knots].map((point, index) => ({
    ...point, color: youngStars[index % youngStars.length],
  }));
}

let meshes;
function morphologyMeshes() {
  meshes ??= [
    galaxyObject("milky-way").points,
    cloud(1480, randomSequence(4406), [0.94, 0.65, 0.76]),
    makeLenticular(),
    makeIrregular(),
  ];
  return meshes;
}

// Pitch measures the view above the disk plane. These beats match the type narration.
const keyframes = [
  [0, -0.34, 0.92], [1.65, -0.11, 1.34], [3.42, 0.08, 0.12],
  [6.28, 0.44, 1.17], [8.24, 0.62, 0.91], [14.10, 1.14, 0.80],
  [18.64, 1.39, 0.12], [20.21, 1.51, 0.29], [24.62, 1.85, 0.93],
];

function narratedPose(seconds, reducedMotion) {
  if (reducedMotion) return { yaw: -0.23, pitch: 0.84 };
  const second = clamp(seconds, 0, keyframes.at(-1)[0]);
  const right = keyframes.findIndex(([time]) => time > second);
  if (right < 0) {
    const [, yaw, pitch] = keyframes.at(-1);
    return { yaw, pitch };
  }
  const [start, fromYaw, fromPitch] = keyframes[right - 1];
  const [end, toYaw, toPitch] = keyframes[right];
  const t = (second - start) / (end - start);
  const amount = t * t * (3 - 2 * t);
  return { yaw: fromYaw + (toYaw - fromYaw) * amount, pitch: fromPitch + (toPitch - fromPitch) * amount };
}

function projectMesh(ctx, mesh, { yaw, pitch }, cx, cy, radius) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  for (const point of mesh) {
    const [x, y, z] = point.position;
    const depthAxis = x * sa + z * ca;
    const depth = depthAxis * cp + y * sp;
    const perspective = 2.8 / (2.8 - depth);
    const px = cx + (x * ca - z * sa) * radius * perspective;
    const py = cy + (depthAxis * sp - y * cp) * radius * perspective;
    const size = clamp(point.size * perspective * radius / 60, 0.55, 1.9);
    ctx.globalAlpha = point.alpha;
    ctx.fillStyle = point.color;
    ctx.fillRect(px, py, size, size);
  }
  ctx.globalAlpha = 1;
}

function tile(ctx, mesh, type, pose, { x, y, width, height }, active) {
  const cx = x + width / 2;
  const cy = y + (height - 35) / 2;
  const radius = Math.min(width * 0.42, (height - 35) * 0.45);
  const panel = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.74);
  panel.addColorStop(0, active ? "#182941" : "#101f33");
  panel.addColorStop(1, "#080f1d");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 9);
  ctx.fillStyle = panel;
  ctx.fill();
  ctx.clip();
  projectMesh(ctx, mesh, pose, cx, cy, radius);
  ctx.restore();
  ctx.strokeStyle = active ? "#c9a670" : "#253951";
  ctx.lineWidth = active ? 1.6 : 1;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = active ? gold : white;
  ctx.font = "650 14px system-ui, sans-serif";
  ctx.fillText(type.title, cx, y + height - 33);
  ctx.fillStyle = muted;
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText(type.feature, cx, y + height - 15);
}

export function createGalaxyTypeScene(canvas) {
  const models = morphologyMeshes();
  let cue = { seconds: 0, reducedMotion: false, active: null };
  let manualPose;
  let gesture;
  let lastLabel;

  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight ArrowUp ArrowDown Home");
  canvas.tabIndex = 0;
  canvas.style.cursor = "grab";
  canvas.style.touchAction = "none";

  function draw() {
    const box = surface(canvas);
    if (!box) return;
    const { ctx, width, height } = box;
    const pose = manualPose ?? narratedPose(cue.seconds, cue.reducedMotion);
    const columns = width >= 850 ? 4 : 2;
    const gap = width < 450 ? 7 : 10;
    const tileWidth = (width - (columns + 1) * gap) / columns;
    const rows = 4 / columns;
    const tileHeight = (height - (rows + 1) * gap) / rows;
    ctx.fillStyle = "#07101e";
    ctx.fillRect(0, 0, width, height);
    types.forEach((type, index) => {
      tile(ctx, models[index], type, pose, {
        x: gap + (index % columns) * (tileWidth + gap),
        y: gap + Math.floor(index / columns) * (tileHeight + gap),
        width: tileWidth,
        height: tileHeight,
      }, type.id === cue.active);
    });
    const active = types.find((type) => type.id === cue.active);
    const label = `四种星系的三维形状对照。${active ? `当前是${active.title}。` : "旋涡、椭圆、透镜、不规则星系。"}拖动或用方向键一起旋转四个模型，按 Home 复位。`;
    if (label !== lastLabel) canvas.setAttribute("aria-label", label);
    lastLabel = label;
  }

  function orbit(yawDelta, pitchDelta) {
    const pose = manualPose ?? narratedPose(cue.seconds, cue.reducedMotion);
    manualPose = { yaw: pose.yaw + yawDelta, pitch: clamp(pose.pitch + pitchDelta, -1.42, 1.42) };
    draw();
  }

  function down(event) {
    if (event.button !== 0 || gesture) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    canvas.style.cursor = "grabbing";
  }

  function move(event) {
    if (event.pointerId !== gesture?.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (dx || dy) orbit(dx * 0.009, dy * 0.008);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  }

  function end(event) {
    if (event.pointerId !== gesture?.id) return;
    gesture = undefined;
    canvas.style.cursor = "grab";
  }

  const keys = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] };
  function key(event) {
    if (event.key === "Home") {
      event.preventDefault();
      reset();
      return;
    }
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    orbit(...keys[event.key]);
  }

  function reset() {
    manualPose = undefined;
    draw();
  }

  const events = { pointerdown: down, pointermove: move, lostpointercapture: end, keydown: key };
  for (const [name, handler] of Object.entries(events)) canvas.addEventListener(name, handler);
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  draw();
  return {
    render({ seconds = 0, reducedMotion = false, active = null } = {}) {
      const samePose = manualPose || (reducedMotion === cue.reducedMotion && (reducedMotion || seconds === cue.seconds));
      const needsDraw = !samePose || active !== cue.active;
      cue = { seconds, reducedMotion, active };
      if (needsDraw) draw();
    },
    reset,
    dispose() {
      resize.disconnect();
      for (const [name, handler] of Object.entries(events)) canvas.removeEventListener(name, handler);
    },
  };
}
