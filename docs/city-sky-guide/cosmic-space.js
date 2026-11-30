import { surface } from "./chart.js";
import { constellationBoundaries } from "./data/constellation-boundaries.js";
import { cosmicBands, cosmicOverview } from "./data/cosmic-overview.js";
import { cosmicFacts, cosmicStops, planetOrbits } from "./data/cosmic-scale.js";
import { clamp, radians } from "./perspective.js";
import { catalog } from "./sky.js";

const tau = 2 * Math.PI;
const gold = "#efd399";
const blue = "#95d7f4";
const pale = "#b9c9dc";
const earth = "#7db7ef";
const sun = "#ffd387";
const origin = [0, 0, 0];
const angles = [[-0.29, 0.24], [-0.33, 0.67], [-0.37, 0.29], [0.23, 0.71], [-0.26, 0.28], [-0.18, 0.60]];
const bandColors = new Map(cosmicBands.map(({ id, color }) => [id, color]));

function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const skyRandom = generator(2367);
const backgroundStars = Array.from({ length: 120 }, () =>
  [skyRandom(), skyRandom(), 0.3 + skyRandom() * 0.85, 0.12 + skyRandom() * 0.4],
);

function disk(seed, arms, twist) {
  const random = generator(seed);
  return Array.from({ length: 720 }, (_, index) => {
    const radius = Math.pow(random(), 1.28);
    const phase = index % 6 === 0
      ? random() * tau
      : (index % arms) / arms * tau + radius * twist + (random() - 0.5) * 0.62;
    const height = (random() - 0.5) * (0.075 + 0.24 * (1 - radius) ** 3);
    return [
      Math.cos(phase) * radius, height, Math.sin(phase) * radius,
      0.25 + random() * 0.62, 0.38 + random() * 0.82,
    ];
  });
}

const milkyWay = disk(2866, 4, 6.6);
const andromeda = disk(6077, 2, 7.4);

function equatorial(ra, dec) {
  const a = ra * radians;
  const d = dec * radians;
  return [Math.sin(a) * Math.cos(d), Math.sin(d), Math.cos(a) * Math.cos(d)];
}

const fieldStars = Array.from(catalog.values())
  .filter(({ mag }) => mag <= 5)
  .map(({ mag, ra, dec }) => ({ mag, point: equatorial(ra, dec) }));
const andromedaEdges = constellationBoundaries.And.map((ring) =>
  ring.map(([ra, dec]) => equatorial(ra, dec)),
);
// NASA Hubble M31: 00h42m44.3s, +41°16′09.4″ (same coordinates as the 2D star map).
const m31 = equatorial(15 * (42 / 60 + 44.3 / 3600), 41 + 16 / 60 + 9.4 / 3600);

function circle(radius, height = 0, segments = 64) {
  return Array.from({ length: segments + 1 }, (_, i) =>
    [radius * Math.cos(i * tau / segments), height, radius * Math.sin(i * tau / segments)],
  );
}

const outerOrbit = planetOrbits.at(-1).au;
const orbitRings = planetOrbits.map(({ au }) => circle(au / outerOrbit));
const plane = circle(1);
const skyGrid = [0, 60, 120].map((offset) =>
  Array.from({ length: 73 }, (_, i) => {
    const angle = i * tau / 72;
    return [Math.sin(angle) * Math.sin(offset * radians), Math.cos(angle), Math.sin(angle) * Math.cos(offset * radians)];
  }),
);
const logMin = Math.log10(cosmicOverview[0].distanceLy);
const logRange = Math.log10(cosmicOverview.at(-1).distanceLy) - logMin;
const overviewPoint = (position) =>
  [-1.06 + 2.12 * position, -0.48 + 0.96 * position, 0.45 - 0.90 * position];
// Lands on a straight coordinate axis in 3D. The camera projects this log scale in perspective.
const landmarks = cosmicOverview.map((entry) => {
  const position = (Math.log10(entry.distanceLy) - logMin) / logRange;
  return { ...entry, point: overviewPoint(position) };
});

function makeFrame(box, camera) {
  const { width, height } = box;
  const cy = Math.cos(camera.yaw);
  const sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch);
  const sp = Math.sin(camera.pitch);
  const focal = Math.min(width * 1.18, height * 1.73) * camera.zoom;
  function rotate([x, y, z]) {
    const right = x * cy + z * sy;
    const turned = z * cy - x * sy;
    const up = y * cp - turned * sp;
    const depth = y * sp + turned * cp;
    return [right, up, depth];
  }
  function project(point) {
    const [right, up, depth] = rotate(point);
    const scale = focal / (3.3 - depth);
    return [width / 2 + right * scale, height * 0.46 - up * scale, scale, depth];
  }
  return { ...box, project, rotate };
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fill();
}

function backdrop({ ctx, width, height }, yaw, stars = true) {
  const glow = ctx.createRadialGradient(width * 0.48, height * 0.43, 0, width * 0.48, height * 0.43, Math.max(width, height) * 0.66);
  glow.addColorStop(0, "#172a41");
  glow.addColorStop(1, "#060c17");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  if (!stars) return;
  for (const [x, y, size, opacity] of backgroundStars) {
    ctx.globalAlpha = opacity;
    dot(ctx, ((x + yaw * 0.017) % 1 + 1) % 1 * width, y * height, size, "#d4e7ff");
  }
  ctx.globalAlpha = 1;
}

function path({ ctx, project }, points, color, dashed = false) {
  ctx.beginPath();
  for (const [index, point] of points.entries()) {
    const [x, y] = project(point);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color;
  ctx.setLineDash(dashed ? [4, 4] : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function body({ ctx, project }, position, radius, tone) {
  const [x, y, factor] = project(position);
  const size = Math.max(2.6, radius * factor);
  const halo = ctx.createRadialGradient(x, y, size * 0.28, x, y, size * 2.3);
  halo.addColorStop(0, tone + "8c");
  halo.addColorStop(1, tone + "00");
  dot(ctx, x, y, size * 2.3, halo);
  const shaded = ctx.createRadialGradient(x - size * 0.31, y - size * 0.37, 0, x, y, size * 1.15);
  shaded.addColorStop(0, "#fff3d7");
  shaded.addColorStop(0.35, tone);
  shaded.addColorStop(1, "#162537");
  dot(ctx, x, y, size, shaded);
}

function caption({ ctx, width, height }, x, y, label, color, size = 13, align = "center") {
  ctx.font = "600 " + size + 'px "Microsoft YaHei", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const length = ctx.measureText(label).width;
  const left = align === "center" ? length / 2 : 0;
  const right = align === "left" ? length : length / 2;
  const px = clamp(x, 6 + left, Math.max(6 + left, width - right - 6));
  const py = clamp(y, 11, height - 13);
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0a1525";
  ctx.strokeText(label, px, py);
  ctx.fillStyle = color;
  ctx.fillText(label, px, py);
  ctx.lineWidth = 1;
}

function pin(frame, point, label, color = pale, offset = 14) {
  const [x, y] = frame.project(point);
  caption(frame, x, y - offset, label, color);
}

function ruler(frame, start, end, label, segments = 1) {
  const { ctx, project } = frame;
  const a = project(start);
  const b = project(end);
  const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
  path(frame, [start, end], "#96b4cfb0", true);
  if (span < 16) return;
  const nx = (b[1] - a[1]) / span;
  const ny = (a[0] - b[0]) / span;
  ctx.strokeStyle = "#b1c2d7";
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const point = project(start.map((value, j) => value + (end[j] - value) * i / segments));
    const tick = i % 5 === 0 ? 4.5 : 2.4;
    ctx.moveTo(point[0] - nx * tick, point[1] - ny * tick);
    ctx.lineTo(point[0] + nx * tick, point[1] + ny * tick);
  }
  ctx.stroke();
  caption(frame, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 16, label, gold, 12);
}

function pair(frame, distance, rightName, rightColor, rightRadius) {
  const a = [-0.90, 0, 0];
  const b = [0.90, 0, 0];
  path(frame, circle(1.12, -0.25), "#6a89a649");
  ruler(frame, a, b, distance);
  for (const item of [[a, 0.17, sun], [b, rightRadius, rightColor]].sort((s, t) => frame.project(s[0])[3] - frame.project(t[0])[3]))
    body(frame, ...item);
  pin(frame, a, "太阳", gold, 25);
  pin(frame, b, rightName, rightColor, 19);
}

function solarSystem(frame) {
  for (const [index, ring] of orbitRings.entries())
    path(frame, ring, index === 7 ? "#98b9ef9e" : "#7b9ab670");
  const planets = planetOrbits.map((planet, index) => {
    const angle = [0.29, 3.24, 5.1, 2.34, 4.27, 2.75, 0.95, 0.16][index];
    const length = planet.au / outerOrbit;
    return { ...planet, point: [Math.cos(angle) * length, 0, Math.sin(angle) * length] };
  });
  ruler(frame, origin, planets.at(-1).point, cosmicStops[1].distanceLabel);
  body(frame, origin, 0.064, sun);
  for (const planet of planets.sort((a, b) => frame.project(a.point)[3] - frame.project(b.point)[3]))
    body(frame, planet.point, planet.au >= 5 ? 0.033 : 0.013, planet.color);
  pin(frame, origin, "太阳", gold, 16);
  const names = frame.width > 400 ? ["earth", "jupiter", "saturn", "uranus", "neptune"] : ["saturn", "neptune"];
  for (const planet of planets.filter(({ id }) => names.includes(id)))
    pin(frame, planet.point, planet.name, planet.color, planet.id === "earth" ? -14 : 12);
}

function galaxy(frame, points, center, radius, tilt = 0, warm = false) {
  const { ctx, project } = frame;
  const [x, y, scale] = project(center);
  const halo = ctx.createRadialGradient(x, y, 0, x, y, Math.max(5, radius * scale * 0.83));
  halo.addColorStop(0, warm ? "#eac48642" : "#adc3ed42");
  halo.addColorStop(0.56, "#6a91bb26");
  halo.addColorStop(1, "#426a9700");
  dot(ctx, x, y, radius * scale * 0.83, halo);
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  for (const [px, py, pz, opacity, size] of points) {
    const [tx, ty, pScale] = project([
      center[0] + px * radius,
      center[1] + (py * c - pz * s) * radius,
      center[2] + (py * s + pz * c) * radius,
    ]);
    ctx.globalAlpha = opacity;
    dot(ctx, tx, ty, size * clamp(pScale / scale, 0.55, 1.5), warm ? "#e9d8ba" : "#dce6f6");
  }
  ctx.globalAlpha = 1;
  body(frame, center, radius * 0.038, warm ? "#eabd79" : "#ebd9b6");
}

function galaxyDisk(frame) {
  path(frame, plane, "#93b6d378");
  galaxy(frame, milkyWay, origin, 1);
  const solar = [2 * cosmicFacts.sunGalacticRadiusLightYears / cosmicFacts.milkyWayDiameterLightYears, 0, 0];
  ruler(frame, [-1, -0.12, 0], [1, -0.12, 0], "主盘约 10 万光年", 5);
  body(frame, solar, 0.031, sun);
  pin(frame, solar, "太阳系", gold, 17);
  pin(frame, origin, "银心", pale, 15);
}

function galaxies(frame) {
  const center = [-0.94, 0, 0];
  const target = [0.89, 0, 0];
  const observer = [-0.84, 0.02, 0];
  galaxy(frame, milkyWay, center, 0.35, -0.21);
  galaxy(frame, andromeda, target, 0.44, 0.37, true);
  ruler(frame, observer, target, cosmicStops[4].distanceLabel, 25);
  body(frame, observer, 0.039, earth);
  pin(frame, observer, "地球 · 银河系", blue, 24);
  pin(frame, target, "仙女座星系 M31", gold, 24);
}

function celestialSphere(frame) {
  const { ctx, project } = frame;
  for (const ring of skyGrid) path(frame, ring, "#698ead3f");
  for (const { point, mag } of fieldStars) {
    const [x, y, scale, depth] = project(point);
    if (depth < -0.1) continue;
    ctx.globalAlpha = Math.max(0.2, depth * 0.84);
    dot(ctx, x, y, clamp((1.73 - mag * 0.22) * scale / 116, 0.38, 2.2), "#e6f0ff");
  }
  ctx.globalAlpha = 1;
  for (const ring of andromedaEdges)
    if (ring.some((point) => project(point)[3] > 0))
      path(frame, ring, gold);
  const [x, y, , depth] = project(m31);
  if (depth < 0) return;
  ctx.strokeStyle = blue;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, tau);
  ctx.stroke();
  caption(frame, x + 9, y - 12, "M31", blue, 13, "left");
}

// For the visible hemisphere, the dot product between each surface normal and
// the light points to a terminator ellipse. Its short axis is the light depth.
function litBody({ ctx, project, rotate }, point, radius, dayColor, nightColor) {
  const [x, y, scale] = project(point);
  const [lx, ly, lz] = rotate([-1, 0, 0]);
  const size = Math.max(4, radius * scale);
  dot(ctx, x, y, size, nightColor);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(-ly, lx));
  ctx.beginPath();
  ctx.arc(0, 0, size, -Math.PI / 2, Math.PI / 2);
  for (let i = 1; i <= 32; i++) {
    const v = 1 - 2 * i / 32;
    ctx.lineTo(-lz * Math.sqrt(Math.max(0, 1 - v * v)) * size, v * size);
  }
  ctx.closePath();
  ctx.fillStyle = dayColor;
  ctx.fill();
  ctx.restore();
}

const lunarOrbit = circle(0.60, 0, 80);
function lunarSystem(frame, phase) {
  const star = [-1.11, 0, 0];
  const moon = [-0.60 * Math.cos(phase * tau), 0, 0.60 * Math.sin(phase * tau)];
  path(frame, lunarOrbit, "#88a6c891");
  for (const z of [-0.30, 0.30])
    path(frame, [[-0.94, 0, z], [0.85, 0, z]], "#eec99363", true);
  for (const [point, radius, day, night] of [
    [origin, 0.13, "#78c8e8", "#203751"],
    [moon, 0.079, "#eee5cc", "#303c4c"],
  ].sort((a, b) => frame.project(a[0])[3] - frame.project(b[0])[3]))
    litBody(frame, point, radius, day, night);
  body(frame, star, 0.12, sun);
  pin(frame, star, "太阳", gold, 23);
  pin(frame, origin, "地球", blue, 20);
  pin(frame, moon, "月球", pale, -18);
}

function drawScaleMarker(ctx, x, y, kind, color, selected) {
  const size = selected ? 7 : 4;
  ctx.save();
  ctx.beginPath();
  if (kind === "width") {
    ctx.arc(x, y, size, 0, tau);
    ctx.fillStyle = "#122133";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.stroke();
  } else {
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

function overview(frame, selectedId) {
  path(frame, landmarks.map(({ point }) => point), "#8cacceb0");
  for (let decade = 0; decade < logRange; decade++) {
    const [x, y, z] = overviewPoint(decade / logRange);
    const major = decade % 5 === 0;
    path(frame, [[x, y, z], [x, y - (major ? 0.075 : 0.038), z]], major ? "#b1bed0b0" : "#869ab66b");
  }
  for (const [index, entry] of landmarks.entries()) {
    const color = bandColors.get(entry.band);
    const point = entry.point;
    const chosen = entry.id === selectedId;
    const [x, y] = frame.project(point);
    drawScaleMarker(frame.ctx, x, y, entry.kind, color, chosen);
    if (chosen) {
      pin(frame, point, entry.name, color, 17);
    }
    // Label endpoints only on compact screens. The selected mark always carries its name.
    if (!chosen && (index === 0 || index === landmarks.length - 1))
      pin(frame, point, entry.name, color, -17);
  }
}

const scenes = [
  (frame) => pair(frame, cosmicStops[0].distanceLabel, "地球", earth, 0.061),
  solarSystem,
  (frame) => pair(frame, cosmicStops[2].distanceLabel, "比邻星", "#dc956a", 0.086),
  galaxyDisk, galaxies, celestialSphere,
];

export function createCosmicSpace(canvas, { onSelect } = {}) {
  let scene = null;
  let selectedId = cosmicOverview[0].id;
  let phase = 0;
  let frameId = 0;
  const camera = { yaw: 0, pitch: 0, zoom: 1 };
  const pointers = new Map();
  let tap = null;
  const formerTouchAction = canvas.style.touchAction;
  const formerTabIndex = canvas.getAttribute("tabindex");
  const formerLabel = canvas.getAttribute("aria-label");
  canvas.tabIndex = 0;
  canvas.style.touchAction = "none";

  function draw() {
    frameId = 0;
    const box = surface(canvas);
    if (!box || scene === null) return;
    backdrop(box, camera.yaw, scene !== "overview");
    const frame = makeFrame(box, camera);
    if (scene === "overview") overview(frame, selectedId);
    else if (scene === "moon") lunarSystem(frame, phase);
    else scenes[scene](frame);
  }

  function schedule() {
    if (!frameId) frameId = requestAnimationFrame(draw);
  }

  function reset() {
    const [yaw, pitch] = scene === "moon" ? [-0.21, 0.55] : angles[scene] ?? [-0.16, 0.10];
    Object.assign(camera, { yaw, pitch, zoom: scene === 5 ? 0.84 : 1 });
    schedule();
  }

  function show(view) {
    if (view !== "overview" && view !== "moon" && (!Number.isInteger(view) || !scenes[view])) return;
    if (scene === view) return;
    scene = view;
    const label = view === "overview" ? "宇宙尺度总览" : view === "moon" ? "太阳、地球和月球" :
      view === 5 ? "仙女座天区与 M31 方向" : cosmicStops[view].title;
    canvas.setAttribute("aria-label", label + "三维示意。使用方向键旋转，按加号或减号缩放。");
    reset();
  }

  function select(id) {
    if (selectedId === id || !landmarks.some((entry) => entry.id === id)) return;
    selectedId = id;
    if (scene === "overview") schedule();
  }

  function setPhase(value) {
    if (!Number.isFinite(value)) return;
    const next = ((value % 1) + 1) % 1;
    if (phase === next) return;
    phase = next;
    if (scene === "moon") schedule();
  }

  function distance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function down(event) {
    if (event.button !== 0 || pointers.size >= 2) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    tap = scene === "overview" && pointers.size === 1 ? {
      id: event.pointerId, x: event.clientX, y: event.clientY,
    } : null;
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  }

  function move(event) {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 6) tap = null;
    const separation = pointers.size === 2 ? distance() : 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (separation > 8) {
      camera.zoom = clamp(camera.zoom * distance() / separation, 0.65, 2.35);
    } else {
      camera.yaw += (event.clientX - previous.x) * 0.0095;
      camera.pitch = clamp(camera.pitch + (event.clientY - previous.y) * 0.0095, -1.42, 1.42);
    }
    schedule();
  }

  function up(event) {
    pointers.delete(event.pointerId);
    if (!tap || tap.id !== event.pointerId) return;
    tap = null;
    if (event.type !== "pointerup" || scene !== "overview" || !onSelect) return;
    const bounds = canvas.getBoundingClientRect();
    const frame = makeFrame({ width: bounds.width, height: bounds.height }, camera);
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    let nearest;
    let radius = 14;
    for (const landmark of landmarks) {
      const [px, py] = frame.project(landmark.point);
      const delta = Math.hypot(x - px, y - py);
      if (delta >= radius) continue;
      nearest = landmark;
      radius = delta;
    }
    if (nearest) onSelect(nearest.id);
  }

  function wheel(event) {
    if (document.activeElement !== canvas) return;
    event.preventDefault();
    camera.zoom = clamp(camera.zoom * Math.exp(-Math.sign(event.deltaY) * 0.11), 0.65, 2.35);
    schedule();
  }

  const keyMotion = {
    ArrowLeft: [-0.13, 0, 1], ArrowRight: [0.13, 0, 1],
    ArrowUp: [0, -0.13, 1], ArrowDown: [0, 0.13, 1],
    "+": [0, 0, 1.15], "=": [0, 0, 1.15], "-": [0, 0, 1 / 1.15],
  };
  function key(event) {
    if (event.key === "Home") {
      event.preventDefault();
      reset();
      return;
    }
    const change = keyMotion[event.key];
    if (!change) return;
    event.preventDefault();
    camera.yaw += change[0];
    camera.pitch = clamp(camera.pitch + change[1], -1.42, 1.42);
    camera.zoom = clamp(camera.zoom * change[2], 0.65, 2.35);
    schedule();
  }

  const listeners = [
    ["pointerdown", down], ["pointermove", move], ["pointerup", up],
    ["pointercancel", up], ["lostpointercapture", up], ["wheel", wheel, { passive: false }],
    ["keydown", key],
  ];
  for (const listener of listeners) canvas.addEventListener(...listener);
  const resize = new ResizeObserver(schedule);
  resize.observe(canvas);
  return {
    show,
    select,
    setPhase,
    reset,
    dispose() {
      cancelAnimationFrame(frameId);
      resize.disconnect();
      for (const listener of listeners) canvas.removeEventListener(...listener);
      canvas.style.touchAction = formerTouchAction;
      if (formerTabIndex === null) canvas.removeAttribute("tabindex");
      else canvas.setAttribute("tabindex", formerTabIndex);
      if (formerLabel === null) canvas.removeAttribute("aria-label");
      else canvas.setAttribute("aria-label", formerLabel);
      pointers.clear();
    },
  };
}
