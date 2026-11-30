import { s2Astrometry } from "./data/milky-way-observations.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp, radians } from "./perspective.js";

// GRAVITY Collaboration (2019), Table 1, noise model fit, and section 4.2.
// The length is the angular fit in arcseconds multiplied by its distance in parsecs.
export const s2Scale = { angularMas: 125.066, physicalAu: 1022.789748, distancePc: 8178 };

const tau = 2 * Math.PI;
const center = [0, 0, 0];
const cyan = "#91e5ef";
const gold = "#ffd38b";
const pale = "#d2e1f2";
const coral = "#ffa88c";
const orbit = {
  eccentricity: 0.884293,
  inclination: 133.904 * radians,
  ascendingNode: 228.075 * radians,
  argument: 66.253 * radians,
  periapsis: 2018.379,
  period: Math.sqrt(s2Scale.physicalAu ** 3 / 4.152e6),
};

function orbitalToWorld(x, y) {
  const along = x * Math.cos(orbit.argument) - y * Math.sin(orbit.argument);
  const across = x * Math.sin(orbit.argument) + y * Math.cos(orbit.argument);
  const north = along * Math.cos(orbit.ascendingNode) - across * Math.cos(orbit.inclination) * Math.sin(orbit.ascendingNode);
  const east = along * Math.sin(orbit.ascendingNode) + across * Math.cos(orbit.inclination) * Math.cos(orbit.ascendingNode);
  return [-east, north, -across * Math.sin(orbit.inclination)];
}

function orbitPoint(anomaly) {
  return orbitalToWorld(Math.cos(anomaly) - orbit.eccentricity,
    Math.sqrt(1 - orbit.eccentricity ** 2) * Math.sin(anomaly));
}

function positionAt(epoch) {
  const fraction = (epoch - orbit.periapsis) / orbit.period;
  const mean = ((fraction + 0.5) % 1 + 1) % 1 * tau - Math.PI;
  let anomaly = mean < 0 ? -Math.PI : Math.PI;
  for (let i = 0; i < 14; i++) {
    anomaly -= (anomaly - orbit.eccentricity * Math.sin(anomaly) - mean) /
      (1 - orbit.eccentricity * Math.cos(anomaly));
  }
  return orbitPoint(anomaly);
}

const projected = ([x, y]) => [x, y, 0];
const curve3D = Array.from({ length: 181 }, (_, i) => orbitPoint(tau * i / 180));
const skyCurve = curve3D.map(projected);
const orbitCenter = orbitalToWorld(-orbit.eccentricity, 0);
const majorAxis = [orbitCenter, orbitPoint(Math.PI)];
const observations = s2Astrometry.map(([date, x, y]) => ({ date, position: [x / s2Scale.angularMas, y / s2Scale.angularMas, 0] }));
const earlier = observations.find(({ date }) => date === "2009-05-04");
const later = observations.find(({ date }) => date === "2018-05-19");
const pairAngleMas = Math.hypot(earlier.position[0] - later.position[0], earlier.position[1] - later.position[1]) * s2Scale.angularMas;
const lines = (points, color, alpha = 1, width = 1.5, dashed = false) => ({ points, color, alpha, width, dashed });
const dot = (position, color, size = 3, alpha = 1) => ({ position, color, size, alpha });
const label = (position, text, color = pale) => ({ position, text, color, emphasized: true });
const ease = (t) => t * t * (3 - 2 * t);
const span = (t, start, end) => clamp((t - start) / (end - start), 0, 1);

const descriptions = {
  s2: "地球视角下的 S2 实测星位。2009 年 5 月 4 日与 2018 年 5 月 19 日的星位相差约 189 毫角秒。",
  "s2-spectrum": "固定在从地球看银心的方向。标记显示所选观测日期对应的 S2 轨道拟合位置。",
  "s2-scale": "可拖动的 S2 三维轨道。蓝线表示地球所见的投影，金线表示空间轨道。用方向键旋转，按 Home 回到地球视角。",
  "s2-result": "同一条 S2 轨道，联合拟合的半长轴约为 1023 天文单位，角尺度约 125 毫角秒，对应银心距离 8178 秒差距。可用方向键旋转，按 Home 回到地球视角。",
};

function skyGrid() {
  const grid = [];
  const step = 50 / s2Scale.angularMas;
  for (let i = -2; i <= 4; i++) {
    const offset = i * step;
    if (i <= 2) grid.push(lines([[offset, -2 * step, 0], [offset, 4 * step, 0]], cyan, i ? 0.12 : 0.33, 1));
    grid.push(lines([[-2 * step, offset, 0], [2 * step, offset, 0]], cyan, i ? 0.12 : 0.33, 1));
  }
  return grid;
}

const grid = skyGrid();

function annotation(view, text, x, y, color, { align = "center", size = 12 } = {}) {
  const { ctx, width, height } = view;
  ctx.save();
  ctx.font = `600 ${size}px "Microsoft YaHei", sans-serif`;
  const textWidth = Math.min(ctx.measureText(text).width, width - 16);
  const left = align === "center" ? textWidth / 2 + 8 : 8;
  const right = align === "center" ? left : textWidth + 8;
  const boundedX = clamp(x, left, width - right);
  const boundedY = clamp(y, 10, height - 10);
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0a1424";
  ctx.fillStyle = color;
  ctx.strokeText(text, boundedX, boundedY, textWidth);
  ctx.fillText(text, boundedX, boundedY, textWidth);
  ctx.restore();
}

function drawLegend(view, rows) {
  const { ctx, width, height } = view;
  const font = width < 345 ? 11 : 12;
  ctx.save();
  ctx.font = `500 ${font}px "Microsoft YaHei", sans-serif`;
  const widest = Math.max(...rows.map(([value]) => ctx.measureText(value).width));
  const boxWidth = Math.min(widest + 22, width - 14);
  const boxHeight = rows.length * 18 + 7;
  const top = height - boxHeight - 8;
  ctx.fillStyle = "#0b1626f2";
  ctx.strokeStyle = "#415571";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect((width - boxWidth) / 2, top, boxWidth, boxHeight, 7);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  rows.forEach(([value, color], index) => {
    ctx.fillStyle = color;
    ctx.fillText(value, width / 2, top + 12 + index * 18, boxWidth - 12);
  });
  ctx.restore();
}

function measurement(view, a, b, text, color) {
  const [ax, ay] = view.project(a);
  const [bx, by] = view.project(b);
  const { ctx } = view;
  const length = Math.hypot(bx - ax, by - ay);
  if (length < 5) return;
  const tx = (by - ay) / length * 5;
  const ty = (ax - bx) / length * 5;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ax - tx, ay - ty);
  ctx.lineTo(ax + tx, ay + ty);
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.moveTo(bx - tx, by - ty);
  ctx.lineTo(bx + tx, by + ty);
  ctx.stroke();
  ctx.restore();
  if (!text) return;
  const side = tx > 0 ? 1 : -1;
  annotation(view, text, (ax + bx) / 2 + side * tx * 4.5, (ay + by) / 2 + side * ty * 4.5,
    color, { align: "left", size: 11 });
}

function camera(canvas, pose, physical) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  // Near-orthographic during any rotation so orbit depth is visible without making angles depend on its local depth.
  const distance = 1e5;
  const chartScale = Math.min(width / (physical ? 3.25 : 3.05), (height - 95) / 1.92);
  return {
    ...pose,
    distance,
    zoom: chartScale * distance / Math.min(width * 1.3, height * 1.61),
    target: [...orbitCenter.slice(0, 2), physical ? orbitCenter[2] / 2 : 0],
    centerY: 0.45,
  };
}

function paintOrbit(canvas, draw, { phase, progress, interactive, epoch }, pose) {
  const comparison = phase === "s2-scale" || phase === "s2-result";
  const firstDate = phase === "s2" && progress >= 0.15;
  const pair = phase === "s2" && progress >= 0.31;
  const fit = comparison || phase === "s2-spectrum" || progress >= 0.74;
  const photo = observations.map(({ position }) => dot(position, cyan, 2.15, 0.79));
  const scene = { points: [...photo, dot(center, coral, 4.4)], lines: [...grid],
    labels: [label(center, "银心黑洞", coral)] };
  if (fit && !comparison) scene.lines.push(lines(skyCurve, cyan, 0.80, 1.4, true));
  if (firstDate) scene.points.push(dot(earlier.position, gold, 4.2));
  if (pair) scene.points.push(dot(later.position, gold, 4.2));
  if (phase === "s2-spectrum") {
    const time = Number.isFinite(epoch) ? epoch : orbit.periapsis;
    const position = projected(positionAt(time));
    scene.points.push(dot(position, gold, 4.9));
    scene.labels.push(label(position, "S2 · 拟合星位", gold));
  }

  if (comparison) {
    const edge = majorAxis[1];
    scene.lines.push(lines(curve3D, gold, 0.96, 2.1), lines(skyCurve, cyan, 0.80, 1.4, true),
      lines(majorAxis.map(projected), cyan, 0.72, 1.25, true), lines([edge, projected(edge)], pale, 0.59, 1.25, true));
    scene.points.push(dot(orbitCenter, gold, 3), dot(majorAxis[1], gold, 4.3));
  }
  const view = draw(scene, camera(canvas, pose, comparison));
  if (!view) return;

  if (firstDate) {
    const [ax, ay] = view.project(earlier.position);
    annotation(view, "2009.05.04", ax - (view.width < 345 ? 21 : 2), ay - 11, gold, { size: 11 });
  }
  if (pair) {
    const [bx, by] = view.project(later.position);
    annotation(view, "2018.05.19", bx + 7, by + 15, gold, { size: 11 });
    measurement(view, later.position, earlier.position, `相差约 ${Math.round(pairAngleMas)} 毫角秒`, gold);
  }

  if (comparison) {
    measurement(view, ...majorAxis, "半长轴 a", gold);
    drawLegend(view, [
      ["蓝虚线 · 从地球看　金线 · 空间轨道", pale],
      ["同一半长轴 · 约 125 毫角秒 ↔ 1,023 AU", gold],
      ...(interactive ? [["拖动或用方向键转动 · Home 回地球视角", cyan]] : []),
    ]);
  } else if (phase === "s2-spectrum") {
    drawLegend(view, [["从地球看 · 蓝点为实测星位", cyan], ["金点 · 光谱时刻的轨道拟合位置", gold]]);
  } else {
    const list = [["从地球看 · 网格每格 50 毫角秒", cyan]];
    if (fit) list.push(["拟合半长轴角尺度 · 约 125 毫角秒（0.125″）", gold]);
    else if (pair) list.push(["金点 · 两个日期的实测位置", gold]);
    drawLegend(view, list);
  }
}

export function createS2Orbit(canvas, { onTake } = {}) {
  const draw = createObjectPainter(canvas);
  const initial = new Map(["role", "tabindex", "aria-label"].map((name) => [name, canvas.getAttribute(name)]));
  const initialCursor = canvas.style.cursor;
  const initialTouchAction = canvas.style.touchAction;
  let state;
  let manual;
  let drag;
  let took = false;

  function guidedPose() {
    const scale = state.phase === "s2-scale" || state.phase === "s2-result";
    const turn = scale ? (state.reduced || state.phase === "s2-result" ? 1 : ease(span(state.progress, 0.08, 0.72))) : 0;
    return { yaw: 0.61 * turn, pitch: -0.35 * turn };
  }

  function paint() {
    if (!state || !canvas.clientWidth || !canvas.clientHeight) return;
    paintOrbit(canvas, draw, state, manual ?? guidedPose());
  }

  function take(pose) {
    manual = pose;
    if (!took) {
      took = true;
      onTake?.();
    }
    paint();
  }

  function down(event) {
    if (!state?.interactive || drag || !event.isPrimary || event.button !== 0) return;
    const pose = manual ?? guidedPose();
    drag = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, pose };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  }

  function move(event) {
    if (event.pointerId !== drag?.pointerId) return;
    const dx = event.clientX - drag.clientX;
    const dy = event.clientY - drag.clientY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    canvas.style.cursor = "grabbing";
    take({ yaw: drag.pose.yaw + dx * 0.011, pitch: clamp(drag.pose.pitch + dy * 0.011, -1.45, 1.45) });
  }

  function releasePointer() {
    if (!drag) return;
    const pointer = drag.pointerId;
    drag = undefined;
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    canvas.style.cursor = state?.interactive ? "grab" : "default";
  }

  function end(event) {
    if (event.pointerId === drag?.pointerId) releasePointer();
  }

  function key(event) {
    if (!state?.interactive || event.altKey || event.ctrlKey || event.metaKey) return;
    const { yaw, pitch } = manual ?? guidedPose();
    const poses = {
      ArrowLeft: [yaw - 0.15, pitch], ArrowRight: [yaw + 0.15, pitch],
      ArrowUp: [yaw, clamp(pitch - 0.15, -1.45, 1.45)], ArrowDown: [yaw, clamp(pitch + 0.15, -1.45, 1.45)],
      Home: [0, 0],
    };
    if (!Object.hasOwn(poses, event.key)) return;
    event.preventDefault();
    const [nextYaw, nextPitch] = poses[event.key];
    if (nextYaw !== yaw || nextPitch !== pitch) take({ yaw: nextYaw, pitch: nextPitch });
  }

  const listeners = [
    ["pointerdown", down], ["pointermove", move], ["pointerup", end],
    ["pointercancel", end], ["lostpointercapture", end], ["keydown", key],
  ];
  for (const [event, listener] of listeners) canvas.addEventListener(event, listener);
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);

  return {
    render(phase, progress, { reduced = false, interactive = false, epoch } = {}) {
      if (!Object.hasOwn(descriptions, phase)) {
        releasePointer();
        state = manual = undefined;
        took = false;
        canvas.tabIndex = -1;
        canvas.setAttribute("role", "img");
        canvas.removeAttribute("aria-label");
        canvas.style.cursor = "default";
        canvas.style.touchAction = "pan-y";
        return;
      }
      const enabled = (phase === "s2-scale" || phase === "s2-result") && interactive;
      const step = Math.round(clamp(progress, 0, 1) * 240) / 240;
      if (state?.phase !== phase || state.interactive !== enabled) {
        if (phase === "s2" || phase === "s2-spectrum") manual = undefined;
        if (!enabled) releasePointer();
        canvas.tabIndex = enabled ? 0 : -1;
        canvas.setAttribute("role", enabled ? "group" : "img");
        canvas.setAttribute("aria-label", descriptions[phase]);
        canvas.style.cursor = enabled ? "grab" : "default";
        canvas.style.touchAction = enabled ? "none" : "pan-y";
      }
      if (state?.phase === phase && state.progress === step && state.reduced === reduced && state.epoch === epoch && state.interactive === enabled) return;
      state = { phase, progress: step, reduced, interactive: enabled, epoch };
      paint();
    },
    release() {
      releasePointer();
      took = false;
    },
    resetView() {
      releasePointer();
      manual = { yaw: 0, pitch: 0 };
      paint();
    },
    dispose() {
      releasePointer();
      for (const [event, listener] of listeners) canvas.removeEventListener(event, listener);
      resize.disconnect();
      for (const [name, value] of initial) {
        if (value === null) canvas.removeAttribute(name);
        else canvas.setAttribute(name, value);
      }
      canvas.style.cursor = initialCursor;
      canvas.style.touchAction = initialTouchAction;
      state = manual = undefined;
    },
  };
}
