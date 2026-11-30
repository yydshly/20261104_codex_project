import { surface } from "./chart.js";
import { galaxyObject } from "./galaxy-objects.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { planetObject } from "./planet-objects.js";

const blue = "#92e7f3";
const gold = "#f6cf91";
const white = "#e6effa";
const center = [0, 0, 0];
const spiral = galaxyObject("milky-way", "solar-system");
const home = spiral.focusPosition;
const globe = planetObject("earth").spheres[0];
const sun = planetObject("sun").spheres[0];
const radius = 0.78;
const subject = [0, 0, -2.25];
const referenceZ = -4.08;
const steps = 80;
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const phase = (t, first, last) => clamp((t - first) / (last - first), 0, 1);
const earthAt = (progress) => [-radius * Math.cos(Math.PI * progress), 0, radius * Math.sin(Math.PI * progress)];
const observationA = earthAt(0);
const observationB = earthAt(1);
const baseline = [observationA, observationB];
const orbit = Array.from({ length: steps + 1 }, (_, i) => earthAt(i / steps));
const backOrbit = orbit.map(([x, , z]) => [x, 0, -z]);
const reference = ([x, , z]) => [x * (referenceZ - subject[2]) / (z - subject[2]), 0, referenceZ];
const referenceA = reference(observationA);
const referenceB = reference(observationB);
const line = (points, color, alpha = 1, width = 1, dashed = false) => ({ points, color, alpha, width, dashed });
const stars = [
  [-1.16, 0, -0.70, 2.1], [-0.87, -0.13, 0.40, 1.4], [-0.80, 0.17, -0.20, 1.7],
  [-0.45, -0.26, -0.15, 1.5], [-0.24, 0.11, 0.24, 1.8], [-0.08, -0.18, 0.60, 1],
  [0.21, 0.24, 0.18, 1.6], [0.38, -0.17, -0.12, 1.8], [0.68, 0.07, 0.08, 1.2],
  [0.91, -0.12, 0.42, 1.6], [1.01, 0.11, -0.18, 2.2], [1.27, -0.23, 0.14, 1.3],
].map(([x, y, dz, size]) => ({ position: [x, y, referenceZ + dz], color: white, size, alpha: 0.8 }));

const descriptions = {
  band: "地球视角，使用盖亚从太阳系附近测绘的全天星光。银河光带穿过画面中央。",
  disk: "银河系银盘的三维结构示意。镜头从地球拉远，蓝点标出太阳系在银盘中的位置。",
  parallax: "视差教学示意。比较地球在轨道两侧看到的同一颗恒星的位置。",
};

function text({ ctx }, value, x, y, { color = white, align = "center", size = 13, bold = false } = {}) {
  ctx.font = `${bold ? 650 : 500} ${size}px "Microsoft YaHei", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#080f1e";
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function caption(view, value, color = white) {
  const { ctx, width, height } = view;
  ctx.font = '500 12px "Microsoft YaHei", sans-serif';
  const span = Math.min(width - 12, ctx.measureText(value).width + 18);
  ctx.fillStyle = "#081323ed";
  ctx.beginPath();
  ctx.roundRect((width - span) / 2, height - 27, span, 22, 5);
  ctx.fill();
  text(view, value, width / 2, height - 16, { color, size: width < 315 ? 11 : 12 });
}

function dot({ ctx }, [x, y], size, color, hollow = false) {
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.35;
  if (hollow) ctx.stroke();
  else ctx.fill();
}

function skyBand(view, image, progress, alpha = 1, label = true) {
  const { ctx, width, height } = view;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#0b121f";
  ctx.fillRect(0, 0, width, height);
  if (image.naturalWidth) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * mix(1.12, 1, progress);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }
  const fade = ctx.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, "#080f1f49");
  fade.addColorStop(0.48, "#080f1f00");
  fade.addColorStop(0.62, "#080f1f00");
  fade.addColorStop(1, "#080f1fc0");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  if (label) {
    const y = height * 0.57;
    ctx.strokeStyle = "#f6cf91a0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width / 2, y);
    ctx.lineTo(width / 2, y + 18);
    ctx.stroke();
    text(view, "银河光带", width / 2, y + 29, { color: gold, bold: true });
    caption(view, "地球视角 · 依据盖亚全天观测");
  }
  ctx.restore();
}

function labelHome(view, radius, showingEarth) {
  const { ctx, width, height } = view;
  const [x, y, scale] = view.project(home);
  const size = width < 315 ? 11 : 13;
  const label = showingEarth ? "地球 · 在太阳系内" : "太阳系";
  ctx.font = `650 ${size}px "Microsoft YaHei", sans-serif`;
  const span = ctx.measureText(label).width / 2 + 8;
  const centerX = clamp(x, span + 6, width - span - 6);
  const edge = y + Math.max(3, radius * scale);
  const top = clamp(edge + 12, 25, height - 55);
  ctx.beginPath();
  ctx.moveTo(x, edge);
  ctx.lineTo(centerX, top);
  ctx.strokeStyle = blue;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(centerX - span, top, 2 * span, 22, 5);
  ctx.fillStyle = "#081323ed";
  ctx.fill();
  ctx.strokeStyle = "#92e7f372";
  ctx.stroke();
  text(view, label, centerX, top + 11, { color: blue, size, bold: true });
}

function drawDisk(canvas, draw, image, progress, reduced) {
  const t = reduced ? (progress < 0.62 ? 0.60 : 1) : progress;
  const recede = ease(phase(t, 0.07, 0.66));
  const rise = ease(phase(t, 0.24, 0.59));
  const lower = ease(phase(t, 0.62, 0.90));
  const sightlineReveal = ease(phase(t, 0.51, 0.78));
  const open = 1 - ease(phase(t, 0, 0.26));
  const earthAlpha = reduced ? 0 : ease(phase(t, 0.05, 0.2)) * (1 - ease(phase(t, 0.36, 0.61)));
  const showingEarth = earthAlpha > 0.12;
  const earthRadius = mix(0.15, 0.025, recede);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const fit = Math.min(1.23, w * 1.09 / Math.min(w * 1.3, h * 1.61));
  const along = [home[0] - 0.65, 0.0, home[2] + 0.08];
  const above = [home[0] + 0.10, 0.39, home[2] - 0.03];
  const alpha = sightlineReveal * 0.87;
  const sightlines = [line([home, along], blue, alpha, 1.7), line([home, above], gold, alpha, 1.3, true)];
  const label = (position, value, color) => ({ position, text: value, color, emphasized: true });
  const view = draw({
    points: spiral.points,
    spheres: showingEarth ? [{ ...globe, position: home, radius: earthRadius, alpha: earthAlpha }]
      : spiral.spheres,
    lines: sightlines,
    labels: sightlineReveal > 0.6 ? [
      label([along[0] + 0.15, 0.02, along[2]], "沿盘面看", blue),
      label(above, "朝盘外看", gold),
    ] : [],
  }, {
    yaw: mix(0.42, -0.20, rise) + lower * 0.27,
    pitch: mix(mix(0.035, 1.06, rise), 0.19, lower),
    zoom: fit * mix(1.72, 1.03, recede) * (1 - 0.14 * rise * (1 - lower)),
    target: home.map((value) => value * (1 - recede)),
  });
  if (!view) return;
  if (t > 0.24) {
    const note = lower > 0.55 ? "侧面看 · 恒星集中在薄薄的银盘"
      : rise > 0.65 ? "斜上方看 · 银河系银盘示意" : "视角从盘内拉远 · 比例为示意";
    caption(view, note);
  }
  if (open > 0.01) skyBand(view, image, 1, open, open > 0.7);
  if (open <= 0.7) labelHome(view, showingEarth ? earthRadius : spiral.spheres[0].radius, showingEarth);
}

function drawParallax(canvas, draw, position, interactive) {
  const earth = earthAt(position);
  const apparent = reference(earth);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const distance = 8.4;
  const focal = Math.min(w * 0.38, h * 0.215) * distance;
  const radiusHint = 0.082;
  const view = draw({
    points: stars,
    spheres: [
      { ...sun, position: center, radius: 0.105, glow: true },
      { ...globe, position: earth, radius: radiusHint },
      { position: subject, radius: 0.085, color: gold, glow: true },
    ],
    lines: [
      line(backOrbit, "#647e9d", 0.53, 1, true), line(orbit, blue, 0.75, 1.35),
      line(baseline, "#7a95b5", 0.55, 1, true),
      line([observationA, subject, referenceA], "#7ca1c4", 0.45, 1, true),
      line([observationB, subject, referenceB], "#a59878", 0.49, 1, true),
      line([earth, subject], blue, 0.94, 2), line([subject, apparent], gold, 0.97, 1.55, true),
    ],
  }, { distance, yaw: 0, pitch: 0.69, centerY: 0.46, zoom: focal / Math.min(w * 1.3, h * 1.61), target: [0, 0, -1.36] });
  if (!view) return;
  const { ctx, width, height } = view;
  const a = view.project(observationA);
  const b = view.project(observationB);
  const marker = view.project(earth);
  const near = view.project(subject);
  const star = view.project(apparent);
  const farA = view.project(referenceA);
  const farB = view.project(referenceB);
  const middle = view.project(center);
  const measureY = star[1] - 9;
  ctx.strokeStyle = "#f6cf9174";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(farB[0], measureY + 3);
  ctx.lineTo(farB[0], measureY);
  ctx.lineTo(farA[0], measureY);
  ctx.lineTo(farA[0], measureY + 3);
  ctx.stroke();
  dot(view, a, 5, "#a6c4de", true);
  dot(view, b, 5, "#cbb38a", true);
  dot(view, farA, 4, "#a6c4de", true);
  dot(view, farB, 4, "#cbb38a", true);
  dot(view, star, 3.4, gold);
  dot(view, marker, Math.max(8, marker[2] * radiusHint + 3.2), blue, true);

  text(view, "远处恒星作背景", width / 2, Math.max(36, star[1] - 18), { size: width < 310 ? 11 : 12 });
  text(view, "A 的视位置", farA[0] + 7, farA[1] + 13, { color: white, align: "left", size: 11 });
  text(view, "B 的视位置", farB[0] - 7, farB[1] + 13, { color: white, align: "right", size: 11 });
  text(view, "被测的恒星", near[0] + 13, near[1] - 7, { color: gold, align: "left", size: 12 });
  text(view, "太阳", middle[0], middle[1] - 15, { color: gold, size: 11 });
  text(view, "A", a[0] - 14, a[1], { align: "right", bold: true });
  text(view, "B", b[0] + 14, b[1], { align: "left", bold: true });

  const markerName = interactive ? "地球 · 可拖动" : "地球";
  const markerY = Math.min(height - 35, marker[1] + Math.max(15, marker[2] * radiusHint + 10));
  const span = width < 315 ? 44 : 53;
  text(view, markerName, clamp(marker[0], span, width - span), markerY, { color: blue, bold: true, size: width < 315 ? 11 : 13 });
  caption(view, "相隔半年 · 两端约 2 AU · 角差放大", white);
  return { marker, a, b, trace: orbit.map((point) => view.project(point)) };
}

function closestProgress(x, y, trace) {
  let best = Infinity;
  let progress = 0;
  for (const [index, [tx, ty]] of trace.entries()) {
    const distance = (x - tx) ** 2 + (y - ty) ** 2;
    if (distance >= best) continue;
    best = distance;
    progress = index / (trace.length - 1);
  }
  return progress;
}

export function createMilkyParallax(canvas, { onTake } = {}) {
  const draw = createObjectPainter(canvas);
  const sky = new Image();
  const styles = { cursor: canvas.style.cursor, touchAction: canvas.style.touchAction };
  let state, layout, drag, manual;
  let took = false;

  function paint() {
    if (!state) return;
    if (state.scene === "band") {
      const view = surface(canvas);
      if (view) skyBand(view, sky, state.reduced ? 1 : state.progress);
    } else if (state.scene === "disk") {
      drawDisk(canvas, draw, sky, state.progress, state.reduced);
    } else {
      const position = manual ?? drag?.start ?? state.progress;
      layout = drawParallax(canvas, draw, position, state.interactive);
      if (state.interactive) {
        const value = String(Math.round(position * 100));
        if (canvas.getAttribute("aria-valuenow") === value) return;
        canvas.setAttribute("aria-valuenow", value);
        canvas.setAttribute("aria-valuetext", position === 0 ? "轨道左侧 A，目标靠近背景右侧"
          : position === 1 ? "轨道右侧 B，目标靠近背景左侧" : `从 A 到 B 的轨道位置 ${value}%`);
      }
    }
  }
  sky.onload = paint;
  sky.src = new URL("./assets/milky-way-gaia.webp", import.meta.url).href;
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);

  function localPosition(event) {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    return [(event.clientX - left) * canvas.clientWidth / width, (event.clientY - top) * canvas.clientHeight / height];
  }

  function change(position) {
    const value = clamp(position, 0, 1);
    if (Math.abs(value - (manual ?? drag?.start ?? state.progress)) < 0.001) return;
    manual = value;
    if (!took) {
      took = true;
      onTake?.();
    }
    paint();
  }

  function pointerDown(event) {
    if (!state?.interactive || !layout || drag || !event.isPrimary || event.button !== 0) return;
    const [x, y] = localPosition(event);
    const hit = (point, radius) => Math.hypot(point[0] - x, point[1] - y) <= radius;
    const targetRadius = event.pointerType === "touch" ? 30 : 23;
    if (!hit(layout.marker, targetRadius)) {
      const endpointRadius = event.pointerType === "touch" ? 19 : 15;
      if (hit(layout.a, endpointRadius)) change(0);
      else if (hit(layout.b, endpointRadius)) change(1);
      return;
    }
    drag = {
      id: event.pointerId, x, y, start: manual ?? state.progress,
      dx: layout.marker[0] - x, dy: layout.marker[1] - y, moved: false,
    };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  }

  function pointerMove(event) {
    if (drag?.id !== event.pointerId || !layout) return;
    const [x, y] = localPosition(event);
    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 4) return;
    drag.moved = true;
    canvas.style.cursor = "grabbing";
    change(closestProgress(x + drag.dx, y + drag.dy, layout.trace));
  }

  function releasePointer() {
    if (!drag) return;
    const { id } = drag;
    drag = undefined;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    canvas.style.cursor = state?.interactive ? "grab" : "default";
  }

  function pointerEnd(event) {
    if (drag?.id === event.pointerId) releasePointer();
  }

  function key(event) {
    if (!state?.interactive || event.altKey || event.ctrlKey || event.metaKey) return;
    const position = manual ?? state.progress;
    const targets = {
      ArrowLeft: position - 0.05, ArrowDown: position - 0.05,
      ArrowRight: position + 0.05, ArrowUp: position + 0.05, Home: 0, End: 1,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    change(targets[event.key]);
  }

  const listeners = [
    ["pointerdown", pointerDown], ["pointermove", pointerMove], ["pointerup", pointerEnd],
    ["pointercancel", pointerEnd], ["lostpointercapture", pointerEnd], ["keydown", key],
  ];
  for (const [event, listener] of listeners) canvas.addEventListener(event, listener);
  const attributes = ["role", "aria-label", "tabindex", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"];
  const original = attributes.map((name) => [name, canvas.getAttribute(name)]);

  function setInteraction(interactive) {
    canvas.tabIndex = interactive ? 0 : -1;
    canvas.style.touchAction = interactive ? "none" : "pan-y";
    canvas.setAttribute("role", interactive ? "slider" : "img");
    if (interactive) {
      canvas.setAttribute("aria-valuemin", "0");
      canvas.setAttribute("aria-valuemax", "100");
    } else {
      releasePointer();
      for (const name of attributes.slice(3)) canvas.removeAttribute(name);
    }
    canvas.style.cursor = interactive ? "grab" : "default";
  }

  return {
    render(scene, progress = 0, { reduced = false, interactive = false } = {}) {
      if (!Object.hasOwn(descriptions, scene)) {
        if (state) setInteraction(false);
        state = layout = manual = undefined;
        took = false;
        return;
      }
      const enabled = scene === "parallax" && interactive;
      const value = Math.round(clamp(progress, 0, 1) * 160) / 160;
      if (state?.scene !== scene) {
        manual = undefined;
        took = false;
      }
      if (state?.scene !== scene || state.interactive !== enabled) {
        setInteraction(enabled);
        canvas.setAttribute("aria-label", enabled ? "地球在观测轨道上的位置，用方向键移动" : descriptions[scene]);
      }
      if (state?.scene === scene && state.progress === value && state.reduced === reduced && state.interactive === enabled) return;
      state = { scene, progress: value, reduced, interactive: enabled };
      paint();
    },
    release() {
      releasePointer();
      took = false;
    },
    dispose() {
      releasePointer();
      sky.onload = null;
      resize.disconnect();
      for (const [event, listener] of listeners) canvas.removeEventListener(event, listener);
      for (const [name, value] of original) {
        if (value === null) canvas.removeAttribute(name);
        else canvas.setAttribute(name, value);
      }
      Object.assign(canvas.style, styles);
    },
  };
}
