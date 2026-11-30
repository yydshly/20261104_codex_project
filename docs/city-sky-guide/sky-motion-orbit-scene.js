import { surface } from "./chart.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp, radians } from "./perspective.js";
import { jupiterTurnMarks } from "./sky-motion-jupiter-data.js";

const origin = [0, 0, 0];
const colors = {
  sun: "#f6c688", earth: "#7ecced", moon: "#e4d7f1", jupiter: "#a4dbfa",
  previous: "#93a4be", observer: "#9be3d6", sight: "#ffe0a0",
};
const text = {
  ground: ["从观测地出发", "蓝点标出地球上的观测位置"],
  "pull-earth": ["从地面拉远", "蓝点留在地球表面，紫线是月球绕行的路线"],
  "moon-orbit": ["月球绕地球运行", "看月球沿紫色轨迹走过首晚至第五晚"],
  "moon-sightlines": ["两晚看月球的方向", "用同一组背景星作参照，比较两条视线的夹角"],
  "pull-solar": ["把视野拉到太阳系", "跟住蓝色地球，看地月系统位于太阳附近的内侧轨道"],
  "solar-orbits": ["地球与木星都绕太阳运行", "地球约一年一圈，木星约十一点九年一圈"],
  "jupiter-sightlines": ["两晚看木星的方向", "出发点和木星都在变，合起来只留下很小的视角变化"],
  "earth-only": ["先固定木星，只移动地球", "沿蓝箭头拖动地球，看出发点怎样改变视线"],
  "jupiter-only": ["再固定地球，只移动木星", "沿蓝箭头拖动木星，从同一个出发点比较视线"],
  "jupiter-both": ["地球与木星沿真实轨道运行", "拖动地球或时间，看出发点和木星的位置一起变化"],
  "retrograde-orbit": ["从地球看木星为什么会逆行", "地球在内圈赶上并超过木星时，指向木星的方向会反转"],
  return: ["回到地面的星图", "沿视线回到观测地，对照首晚与第五晚的星位"],
};
const jupiterMode = {
  "earth-only": "earth", "jupiter-only": "jupiter", "jupiter-both": "both", "retrograde-orbit": "both",
};
const retrogradeGuide = {
  "direct-before": "地球在内圈追赶木星，当前视线沿黄道向东移",
  retrograde: "地球从木星内侧经过，当前视线沿黄道向西移",
  "direct-after": "地球已经超过木星，当前视线恢复向东移",
};
const add = (a, b, scale = 1) => a.map((value, i) => value + scale * b[i]);
const scale = (v, factor) => v.map((value) => value * factor);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const unit = (vector) => scale(vector, 1 / Math.hypot(...vector));
const blend = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const dayMilliseconds = 86_400_000;
const angularShift = (number) => number.toFixed(2) + "°";

function worldAxes(model) {
  const rotation = Astronomy.Rotation_EQJ_ECL().rot;
  const ecliptic = (v) => rotation[0].map((_, i) => v.reduce((sum, value, j) => sum + value * rotation[j][i], 0));
  const [x, y] = ecliptic(model.baseline.earth);
  const radial = unit([x, y, 0]);
  const prograde = [-radial[1], radial[0], 0];
  return (v) => {
    const p = ecliptic(v);
    return [dot(p, radial), p[2], dot(p, prograde)];
  };
}

function orbitState(model) {
  const axes = worldAxes(model);
  const lunarUnits = 2.04 / Math.hypot(...model.baseline.moon);
  const au = .83;
  const records = Array.from({ length: 81 }, (_, index) => model.at(index / 80));
  return {
    axes, au, lunarUnits, records,
    lunarPath: model.moonPath.map((v) => scale(axes(v), lunarUnits)),
    earthPath: model.earthPath.map((v) => scale(axes(v), au)),
    jupiterPath: model.jupiterPath.map((v) => scale(axes(v), au)),
  };
}

function combineCamera(a, b, amount) {
  const twoPi = Math.PI * 2;
  const turn = ((b.yaw - a.yaw + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
  return {
    target: a.target.map((value, i) => blend(value, b.target[i], amount)),
    yaw: a.yaw + turn * amount,
    pitch: blend(a.pitch, b.pitch, amount),
    distance: blend(a.distance, b.distance, amount),
    zoom: blend(a.zoom, b.zoom, amount),
    centerY: blend(a.centerY, b.centerY, amount),
  };
}

function circle(view, point, radius, color, outline) {
  const { ctx } = view;
  ctx.beginPath();
  ctx.arc(point[0], point[1], radius, 0, Math.PI * 2);
  if (outline) { ctx.strokeStyle = color; ctx.stroke(); }
  else { ctx.fillStyle = color; ctx.fill(); }
}

function callout(view, point, label, color, side = 1, vertical = side > 0 ? 17 : -11) {
  const { ctx, width, height } = view;
  const [x, y] = point;
  if (x < 2 || y < 2 || x > width - 2 || y > height - 2) return;
  ctx.save();
  ctx.font = '600 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const span = ctx.measureText(label).width;
  const offset = side === 0 ? -span / 2 : side > 0 ? 10 : -span - 10;
  const left = clamp(x + offset, 5, width - span - 5);
  const top = clamp(y + vertical, 15, height - 10);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#081221";
  ctx.strokeText(label, left, top);
  ctx.fillStyle = color;
  ctx.fillText(label, left, top);
  ctx.restore();
}

function paintAngle(canvas, degrees, factor, color, focus) {
  const shape = surface(canvas);
  if (!shape) return;
  const { ctx, width, height } = shape;
  const angle = degrees * radians * factor;
  const x = width * .24, y = height * .57;
  const length = Math.min(height * .79, width * .66);
  function ray(slope, stroke, dashed, active) {
    ctx.setLineDash(dashed ? [3, 3] : []);
    const endX = x + Math.cos(slope) * length;
    const endY = y - Math.sin(slope) * length;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = active ? 2.4 : 1.35;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    circle(shape, [endX, endY], 2.6, stroke, dashed);
  }
  ray(-angle / 2, focus === "first-ray" ? "#eef6ff" : colors.previous, true, focus === "first-ray");
  ray(angle / 2, color, false, focus === "current-ray");
  ctx.strokeStyle = color + "a8";
  ctx.beginPath();
  ctx.arc(x, y, length * .47, -Math.abs(angle) / 2, Math.abs(angle) / 2);
  ctx.stroke();
  circle(shape, [x, y], 2.7, colors.observer, false);
}

function dragArrow({ ctx }, point, [dx, dy], radius, color) {
  const [x, y] = point;
  const tipX = x + dx * (radius + 13), tipY = y + dy * (radius + 13);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + dx * (radius + 2), y + dy * (radius + 2));
  ctx.lineTo(tipX, tipY);
  ctx.moveTo(tipX - dx * 5 + dy * 3, tipY - dy * 5 - dx * 3);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - dx * 5 - dy * 3, tipY - dy * 5 + dx * 3);
  ctx.stroke();
  ctx.restore();
}

function planet(name, position, radius, surfaceAlpha, lightDirection) {
  return { texture: name, position, radius, lightDirection, color: colors[name], alpha: surfaceAlpha, glow: name === "sun" };
}

function sightGeometry(record, position, axes) {
  const earth = position(record.earth);
  const jupiter = position(record.jupiter);
  const observer = position(record.origin);
  const end = add(observer, unit(axes(record.sight)), Math.hypot(...add(jupiter, observer, -1)));
  return { earth, jupiter, observer, end };
}

function markTurnSight(frame, a, b, index, color, active) {
  const { ctx, width, height } = frame;
  const from = frame.project(a), to = frame.project(b);
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const t = .27 + index * .23;
  const x = from[0] + dx * t, y = from[1] + dy * t;
  if (x < 4 || x > width - 4 || y < 4 || y > height - 4) return;
  const side = index % 2 === 1 ? -1 : 1;
  const ox = length > 1 ? -dy / length * side * 13 : (index - 1) * 15;
  const oy = length > 1 ? dx / length * side * 13 : 12;
  const tx = clamp(x + ox, 9, width - 9), ty = clamp(y + oy, 9, height - 9);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = active ? 1.7 : 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  circle(frame, [x, y], active ? 2.6 : 1.9, color, false);
  circle(frame, [tx, ty], 8, "#101c2c", false);
  ctx.fillStyle = color;
  ctx.font = '600 15px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(jupiterTurnMarks[index].tag, tx, ty + 1);
  ctx.restore();
}

export function mountSkyMotionOrbitScene(host, { onExplore, onDragDate, compact = false } = {}) {
  host.innerHTML = `
    <canvas class="smco-canvas" role="img" tabindex="0"></canvas>
    <div class="smco-heading"><strong></strong><span></span></div>
    <div class="smco-guide" aria-hidden="true"><span></span><small>轨道位置按星历计算 · 天体大小与间距为示意</small></div>
    <figure class="smco-angle" hidden>
      <figcaption><span></span><strong></strong></figcaption>
      <canvas aria-hidden="true"></canvas>
      <small>虚线首晚 · 实线当前</small>
    </figure>`;
  host.classList.add("smco-scene");
  host.classList.toggle("smco-compact", compact);
  const canvas = host.querySelector(".smco-canvas");
  const heading = host.querySelector(".smco-heading");
  const guide = host.querySelector(".smco-guide span");
  const guideDetail = host.querySelector(".smco-guide small");
  const inset = host.querySelector(".smco-angle");
  const insetCaption = inset.querySelector("span");
  const insetResult = inset.querySelector("strong");
  const insetCanvas = inset.querySelector("canvas");
  const insetDetail = inset.querySelector("small");
  const draw = createObjectPainter(canvas);
  let model, state, projection, formatter, drawnKey;
  let manual, pointer, dateHandle;
  const jupiterFrames = new Map();

  function applyManual(camera) {
    if (manual) {
      camera.yaw += manual.yaw;
      camera.pitch = clamp(camera.pitch + manual.pitch, -1.46, 1.46);
      camera.zoom *= manual.zoom;
    }
    return camera;
  }

  function renderCompactJupiter() {
    const { dateProgress, experiment, turn, current: sharedSample } = state;
    const sample = sharedSample ?? experiment.retrograde.at(dateProgress);
    const { axes, au, earthPath, jupiterPath } = projection;
    const position = (v) => scale(axes(v), au);
    const { earth, jupiter, observer, end } = sightGeometry(sample, position, axes);
    const dates = (turn?.dots ?? []).map((snapshot, index) => ({
      ...sightGeometry(snapshot, position, axes),
      index,
      color: jupiterTurnMarks[index].color,
      active: turn.focusIndex === index,
      selected: Math.abs(snapshot.time - sample.time) <= 1000,
    }));
    const selectedColor = dates.find(({ selected }) => selected)?.color;
    const liveColor = selectedColor ?? colors.sight;
    const lines = [
      { points: jupiterPath, color: colors.jupiter, alpha: .38 },
      { points: earthPath, color: colors.earth, alpha: .64 },
    ];
    function turnRay({ observer, end, color, active }) {
      lines.push({ points: [observer, end], color, alpha: active ? .98 : .69, width: active ? 2.5 : 1.45, dashed: !active });
    }
    for (const date of dates) if (!date.active && !date.selected) turnRay(date);
    if (!selectedColor) lines.push({ points: [observer, end], color: liveColor, alpha: dates.length ? .72 : .95, width: 1.85 });
    for (const date of dates) if (date.active || date.selected) turnRay({ ...date, active: true });
    const frame = draw({
      lines,
      points: dates.flatMap(({ observer, end, color, active }) =>
        [observer, end].map((point) => ({ position: point, color, size: active ? 3.1 : 2.5, alpha: active ? .98 : .76 }))),
      spheres: [
        planet("sun", origin, .24, 1),
        planet("earth", earth, .145, 1, scale(unit(earth), -1)),
        planet("jupiter", jupiter, .245, 1, scale(unit(jupiter), -1)),
      ],
    }, applyManual({ target: origin, yaw: .37, pitch: .88, zoom: .79, distance: 10.7, centerY: .52 }));
    if (!frame) return;
    const sunPoint = frame.project(origin), earthPoint = frame.project(earth), jupiterPoint = frame.project(jupiter);
    circle(frame, earthPoint, 2.4, liveColor, false);
    callout(frame, sunPoint, "太阳", colors.sun, earthPoint[0] > sunPoint[0] ? -1 : 1, -6);
    callout(frame, earthPoint, "地球", colors.earth, 0, 16);
    callout(frame, jupiterPoint, "木星", colors.jupiter, 0, -12);
    for (const { observer, end, index, color, active, selected } of dates) {
      markTurnSight(frame, observer, end, index, color, active || selected);
    }
    if (!dates.length) callout(frame, frame.project(add(observer, add(end, observer, -1), .52)), "当前视线", liveColor, 0, -9);

    const when = formatter.format(sample.time) + " · 当地时间";
    heading.querySelector("strong").textContent = "地球看向木星";
    heading.querySelector("span").textContent = when;
    guide.textContent = dates.length ? "视线很接近 · 对照星图里的 ①②③" : "拖动旋转 · 时间轴与星图同步";
    inset.hidden = true;
    host.dataset.time = sample.time.toISOString();
    if (turn) host.dataset.turn = String(turn.index);
    else delete host.dataset.turn;
    if (turn?.focusIndex == null) delete host.dataset.turnFocus;
    else host.dataset.turnFocus = String(turn.focusIndex);
    canvas.setAttribute("aria-label", "3D轨道，" + when + "。标出太阳、地球、木星和从地球出发的视线。" +
      (dates.length ? "三条编号视线与星图标记对应。" : "") + "可拖动或用方向键旋转，按加减键缩放。");
  }

  function renderJupiter() {
    const { cue, dateProgress, experiment, focus } = state;
    const { axes, au, earthPath, jupiterPath } = projection;
    const mode = jupiterMode[cue];
    const retrograde = cue === "retrograde-orbit";
    const read = retrograde ? experiment.retrograde.at : (progress) => experiment.at(progress, mode);
    if (!jupiterFrames.has(cue)) jupiterFrames.set(cue, new Map());
    const frames = jupiterFrames.get(cue);
    function cachedAt(progress) {
      if (!frames.has(progress)) frames.set(progress, read(progress));
      return frames.get(progress);
    }
    const first = cachedAt(0), last = cachedAt(1);
    const current = frames.get(dateProgress) ?? read(dateProgress);
    const position = (v) => scale(axes(v), au);
    const { earth, jupiter, observer, end } = sightGeometry(current, position, axes);
    const { earth: firstEarth, jupiter: firstJupiter, observer: firstObserver, end: firstEnd } = sightGeometry(first, position, axes);

    const firstDirection = add(firstJupiter, firstEarth, -1);
    const camera = applyManual({
      target: retrograde ? origin : scale(add(firstEarth, firstJupiter), .44),
      yaw: retrograde ? .37 : Math.atan2(firstDirection[2], firstDirection[0]),
      pitch: .83, zoom: retrograde ? .68 : .92, distance: 10.7, centerY: .46,
    });
    const baselineFocus = focus === "first-ray", liveFocus = focus === "current-ray";
    const orbitFocus = focus === "orbits";
    const baselineColor = baselineFocus ? "#eef6ff" : colors.previous;
    const lines = [];
    function path(points, color, alpha, width = 1, dashed = false) {
      lines.push({ points, color, alpha, width, dashed });
    }
    path(earthPath, colors.earth, orbitFocus ? .92 : mode === "jupiter" ? .24 : .68, orbitFocus ? 1.85 : 1);
    path(jupiterPath, colors.jupiter, orbitFocus ? .86 : mode === "earth" ? .24 : .55, orbitFocus ? 1.85 : 1);
    if (dateProgress > 0) {
      const samples = retrograde ? 48 : 16;
      const traveled = Array.from({ length: Math.ceil(samples * dateProgress) }, (_, i) => cachedAt(i / samples));
      traveled.push(current);
      if (mode !== "jupiter") path(traveled.map(({ earth }) => position(earth)), colors.earth, .95, 2.6);
      if (mode !== "earth") path(traveled.map(({ jupiter }) => position(jupiter)), colors.jupiter, .88, 2.6);
    }
    const baselineRay = () => path([firstObserver, firstEnd], baselineColor, .98, baselineFocus ? 2.6 : 1.65, true);
    if (!baselineFocus) baselineRay();
    path([observer, end], colors.sight, baselineFocus ? .48 : .98, liveFocus ? 2.7 : 1.8);
    if (baselineFocus) baselineRay();
    const earthRadius = .135, jupiterRadius = .25;
    const frame = draw({
      lines,
      spheres: [planet("sun", origin, .21, 1),
        planet("earth", earth, earthRadius, 1, scale(unit(earth), -1)),
        planet("jupiter", jupiter, jupiterRadius, 1, scale(unit(jupiter), -1))],
    }, camera);
    if (!frame) return;
    callout(frame, frame.project(origin), "太阳", colors.sun, 0, 27);
    const earthPoint = frame.project(earth), jupiterPoint = frame.project(jupiter);
    const earthLabel = mode === "jupiter" ? "地球 · 固定" : retrograde ? "地球 · 内圈" : "地球 · 可拖动";
    const jupiterLabel = mode === "earth" ? "木星 · 固定" : mode === "jupiter" ? "木星 · 可拖动" : "木星 · 外圈";
    const earthRing = Math.max(10, earthPoint[2] * earthRadius + 4);
    const jupiterRing = Math.max(11, jupiterPoint[2] * jupiterRadius + 4);
    circle(frame, earthPoint, earthRing, focus === "observer" ? "#e4fff9" : colors.earth + "b8", true);
    circle(frame, jupiterPoint, jupiterRing, focus === "target" ? "#e4fff9" : colors.jupiter + "b8", true);
    callout(frame, earthPoint, earthLabel, colors.earth, -1);
    callout(frame, jupiterPoint, jupiterLabel, colors.jupiter, 1, -11);

    const firstMarker = frame.project(firstObserver), liveMarker = frame.project(observer);
    const markersSeparate = Math.hypot(firstMarker[0] - liveMarker[0], firstMarker[1] - liveMarker[1]) >= 13;
    circle(frame, firstMarker, baselineFocus ? 6.5 : 4.5, baselineColor, true);
    circle(frame, liveMarker, liveFocus ? 3.5 : 2.5, colors.sight, false);
    if (markersSeparate) callout(frame, firstMarker, "首个观测点", baselineColor);
    const currentRayAnchor = frame.project(add(observer, add(end, observer, -1), .54));
    const firstRayAnchor = frame.project(add(firstObserver, add(firstEnd, firstObserver, -1), .54));
    if (focus === "observer") callout(frame, liveMarker, markersSeparate ? "当前观测点" : "观测点", colors.sight);
    if (focus === "first-ray") callout(frame, firstRayAnchor, "起始视线 · 虚线", baselineColor, 0, -13);
    if (focus === "current-ray") callout(frame, currentRayAnchor, "当前视线 · 实线", colors.sight, 0, -13);

    if (!retrograde && onDragDate) {
      const select = mode === "jupiter" ? "jupiter" : "earth";
      const now = select === "earth" ? earthPoint : jupiterPoint;
      const radius = select === "earth" ? earthRing : jupiterRing;
      const a = frame.project(position(first[select])), b = frame.project(position(last[select]));
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const length = Math.hypot(dx, dy);
      const direction = length > .7 ? [dx / length, dy / length] : [1, 0];
      dateHandle = { x: now[0], y: now[1], radius: Math.max(radius + 13, 27), direction };
      dragArrow(frame, now, direction, radius, colors[select]);
    }

    heading.querySelector("strong").textContent = text[cue][0];
    const isNight = model.comparison.some(({ time }) => +current.time === +time);
    heading.querySelector("span").textContent = (retrograde || isNight ? "" : "轨道过渡 · ") + formatter.format(current.time) + " · 当地时间";
    guide.textContent = retrograde ? retrogradeGuide[current.phase] : orbitFocus
      ? "靠近太阳的内圈是地球轨道，外圈是木星轨道" : text[cue][1];
    guideDetail.textContent = mode === "both" ? "轨道位置按星历计算 · 天体大小为示意" : "只改变一个天体的位置 · 天体大小为示意";
    const factor = retrograde ? 1 : Math.min(24, Math.max(1, Math.floor(44 / Math.max(last.shift, .1))));
    const direction = retrograde || current.shift < .005 ? "" : current.longitudeShift > 0 ? "向东" : "向西";
    inset.hidden = false;
    inset.dataset.target = "jupiter";
    insetCaption.textContent = retrograde ? "相对起始视线" : direction ? "视线夹角 · " + direction : "两条视线夹角";
    insetResult.textContent = angularShift(current.shift);
    insetDetail.textContent = "虚线起始 · 实线当前 · 平移到同一起点" + (factor > 1 ? " · 放大 " + factor + " 倍" : "");
    paintAngle(insetCanvas, Math.sign(current.longitudeShift) * current.shift, factor, colors.sight, focus);
    canvas.setAttribute("aria-label", text[cue].join("。") + "。两条视线夹角 " + angularShift(current.shift) +
      (direction ? "，沿黄道" + direction : "") + "。拖动空白或按方向键旋转，按加减键缩放。");
  }

  function render() {
    if (!state || !canvas.clientWidth || !canvas.clientHeight) return;
    dateHandle = undefined;
    if (compact && state.cue === "retrograde-orbit") { renderCompactJupiter(); return; }
    if (state.experiment && jupiterMode[state.cue]) { renderJupiter(); return; }
    const { cue, progress, dateProgress } = state;
    const { axes, lunarUnits, au, records } = projection;
    const currentIndex = Math.round(dateProgress * (records.length - 1));
    const record = records[currentIndex], first = model.baseline;
    const fromGround = cue === "ground" ? 0 : cue === "pull-earth" ? smooth(progress) : 1;
    const exactSolar = ["solar-orbits", "jupiter-sightlines"].includes(cue);
    const solar = exactSolar ? 1 : cue === "pull-solar" ? smooth(progress) : cue === "return" ? 1 - smooth(progress) : 0;
    const toGround = cue === "return" ? smooth(clamp((progress - .43) / .57, 0, 1)) : 0;
    const lunarLights = clamp(1 - solar * 1.55, 0, 1);
    const outerLights = clamp((solar - .28) / .72, 0, 1);
    const planetRadius = blend(.50, .20, solar);
    const lunarScale = lunarUnits * blend(1, .10, solar);
    const earth = scale(axes(record.earth), au * solar);
    const moon = add(earth, axes(record.moon), lunarScale);
    const jupiter = scale(axes(record.jupiter), au);
    const sunLight = scale(unit(axes(record.earth)), -1);
    const zenith = axes(record.up);
    const site = add(earth, zenith, planetRadius);
    const groundCamera = { target: site, yaw: Math.atan2(-zenith[0], zenith[2]),
      pitch: clamp(Math.asin(zenith[1]), -1.41, 1.41), zoom: 1.7, distance: 1.25, centerY: .48 };
    const lunarCamera = { target: earth, yaw: -.48, pitch: .73, zoom: .74, distance: 5.5, centerY: .51 };
    const solarCamera = { target: origin, yaw: .37, pitch: .90, zoom: .72, distance: 10.7, centerY: .52 };
    let camera = combineCamera(groundCamera, lunarCamera, fromGround * (1 - toGround));
    camera = combineCamera(camera, solarCamera, solar);
    applyManual(camera);

    const lines = [], labels = [], spheres = [];
    const path = (points, color, alpha, width = 1, dashed = false) => lines.push({ points, color, alpha, width, dashed });
    const caption = (position, name, color, emphasized) => labels.push({ position, text: name, color, emphasized });
    function orbitTrail(select, color, alpha) {
      if (currentIndex > 0 && alpha > 0) path(records.slice(0, currentIndex + 1).map(select), color, alpha, 2.1);
    }
    if (lunarLights > .04 && fromGround > .12 && toGround < .83) {
      const alpha = lunarLights * fromGround * (1 - toGround);
      path(projection.lunarPath.map((v) => add(earth, v, lunarScale / lunarUnits)), colors.moon, alpha * .48);
      orbitTrail((frame) => add(earth, axes(frame.moon), lunarScale), colors.moon, alpha);
      spheres.push(planet("moon", moon, blend(.165, .078, solar), alpha, sunLight));
      if (alpha > .48) caption(add(moon, [0, .15, 0]), "月球", colors.moon, true);
    }
    if (outerLights > .03) {
      path(projection.earthPath, colors.earth, outerLights * .7);
      path(projection.jupiterPath, colors.jupiter, outerLights * .50);
      orbitTrail((frame) => scale(axes(frame.earth), au), colors.earth, outerLights);
      orbitTrail((frame) => scale(axes(frame.jupiter), au), colors.jupiter, outerLights);
      spheres.push(planet("sun", origin, .405, outerLights), planet("jupiter", jupiter, .48, outerLights, scale(unit(jupiter), -1)));
      if (outerLights > .46) {
        caption([0, .30, 0], "太阳", colors.sun, true);
        caption(add(jupiter, [0, .39, 0]), "木星", colors.jupiter, true);
      }
      if (cue === "solar-orbits") {
        caption(projection.earthPath[34], "地球轨道", colors.earth);
        caption(projection.jupiterPath[53], "木星轨道", colors.jupiter);
      }
    }
    const rotate = Astronomy.Rotation_EQJ_HOR(record.time, new Astronomy.Observer(0, 0, 0)).rot;
    const prime = axes(rotate.map((axis) => axis[2]));
    const north = axes([0, 0, 1]);
    const primeEast = axes(rotate.map((axis) => -axis[1]));
    spheres.push({
      ...planet("earth", earth, planetRadius, 1, sunLight),
      textureDirection(point) { return [dot(point, prime), dot(point, north), dot(point, primeEast)]; },
    });
    if (fromGround > .42 && toGround < .68) caption(add(earth, [0, -.36, 0]), "地球", colors.earth, true);

    const lunarRays = cue === "moon-sightlines";
    const outerRays = cue === "jupiter-sightlines";
    const rayType = lunarRays ? "moon" : outerRays ? "jupiter" : "";
    let firstTarget;
    if (lunarRays) {
      const firstOrigin = add(earth, axes(first.up), planetRadius);
      firstTarget = add(earth, axes(first.moon), lunarScale);
      // The arrows are schematic because sizes and distances are compressed.
      path([firstOrigin, firstTarget], colors.previous, .93, 1.35, true);
      path([site, moon], colors.moon, 1, 1.85);
    }
    if (outerRays) {
      const firstOrigin = scale(axes(first.earth), au);
      const previousJupiter = scale(axes(first.jupiter), au);
      path([firstOrigin, previousJupiter], colors.previous, .95, 1.4, true);
      path([earth, jupiter], colors.jupiter, 1, 1.85);
    }
    const frame = draw({ lines, spheres, labels }, camera);
    if (!frame) return;
    if (exactSolar) {
      const anchor = frame.project(earth);
      const planetSize = anchor[2] * planetRadius;
      circle(frame, anchor, planetSize + 2, colors.earth + "a8", true);
    }
    if (lunarRays && currentIndex > 3) {
      const previous = frame.project(firstTarget);
      circle(frame, previous, 4.5, colors.moon, true);
      callout(frame, previous, "首晚月球", colors.previous, -1);
    }
    if (solar < .66 && toGround < .9) {
      const marker = frame.project(site);
      const facing = dot(zenith, frame.worldNormal(0, 0, 1)) > 0;
      circle(frame, marker, 7, colors.observer + "55", true);
      circle(frame, marker, 3.5, colors.observer, !facing);
      callout(frame, marker, model.city.name + "观测点", colors.observer);
    }

    heading.querySelector("strong").textContent = text[cue][0];
    const night = model.comparison.findIndex(({ time }) => +record.time === +time);
    heading.querySelector("span").textContent = night < 0
      ? "轨道过渡 · 首晚后约 " + ((record.time - model.start) / dayMilliseconds).toFixed(1) + " 天"
      : ["首晚", "第二晚", "第三晚", "第四晚", "第五晚"][night] + " · " + formatter.format(record.time) + " 当地时间";
    guide.textContent = cue === "moon-orbit" ? "绕地球约 27.3 天一圈 · 已转过 " + angularShift(record.orbitShift.moon)
      : cue === "solar-orbits" ? "绕太阳 · 地球约 1 年一圈 · 木星约 11.9 年一圈。相对首晚，地球转过 " +
        angularShift(record.orbitShift.earth) + "，木星转过 " + angularShift(record.orbitShift.jupiter)
        : text[cue][1];
    guideDetail.textContent = "轨道位置按星历计算 · 天体大小与间距为示意";
    const polygonFactor = outerRays ? 45 : 1;
    const angle = outerRays ? record.jupiterShift : record.moonShift;
    inset.hidden = !rayType;
    if (rayType) {
      inset.dataset.target = rayType;
      insetCaption.textContent = lunarRays ? "月球视线夹角" : "木星视线夹角";
      insetResult.textContent = angularShift(angle);
      insetDetail.textContent = outerRays
        ? "虚线首晚 · 实线当前 · 角度放大 45 倍" : "虚线首晚 · 实线当前";
      paintAngle(insetCanvas, angle, polygonFactor, colors[rayType]);
    }
    canvas.setAttribute("aria-label", text[cue].join("。") + "。可拖动或按方向键旋转，按加减键缩放。");
  }

  function update({ model: nextModel, cue = "ground", progress = 0, dateProgress = 0, experiment, focus, turn, current }) {
    if (!nextModel || !text[cue] || (jupiterMode[cue] && !experiment)) return;
    if (nextModel !== model || experiment !== state?.experiment) jupiterFrames.clear();
    if (model !== nextModel) {
      model = nextModel;
      projection = orbitState(model);
      formatter = new Intl.DateTimeFormat("zh-CN", { timeZone: model.timeZone, month: "long", day: "numeric",
        hour: "numeric", minute: "numeric", hourCycle: "h23" });
      drawnKey = undefined;
      manual = undefined;
    }
    const phase = Math.round(clamp(progress, 0, 1) * 85) / 85;
    const time = jupiterMode[cue] ? clamp(dateProgress, 0, 1) : Math.round(clamp(dateProgress, 0, 1) * 80) / 80;
    const key = [cue, phase, time, focus, turn?.index, turn?.focusIndex].join("/");
    if (key === drawnKey && state?.experiment === experiment && state?.turn?.dots === turn?.dots) return;
    if (state?.cue !== cue) canvas.removeAttribute("data-drag-handle");
    state = { cue, progress: phase, dateProgress: time, experiment, focus, turn, current };
    drawnKey = key;
    host.dataset.cue = cue;
    render();
  }

  function explore(yaw, pitch, zoom, notify = true) {
    if (!manual) manual = { yaw: 0, pitch: 0, zoom: 1 };
    if (notify) onExplore?.();
    manual.yaw += yaw;
    manual.pitch = clamp(manual.pitch + pitch, -1.3, 1.3);
    manual.zoom = clamp(manual.zoom * zoom, .6, 1.8);
    render();
  }

  function overDateHandle(event) {
    if (!dateHandle) return false;
    const box = canvas.getBoundingClientRect();
    const distance = Math.hypot(dateHandle.x + box.left - event.clientX, dateHandle.y + box.top - event.clientY);
    return distance <= dateHandle.radius;
  }

  canvas.onpointerdown = (event) => {
    if (event.button !== 0 || pointer) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    if (overDateHandle(event)) pointer.date = { start: state.dateProgress, direction: dateHandle.direction, cue: state.cue };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  };
  canvas.onpointermove = (event) => {
    canvas.toggleAttribute("data-drag-handle", Boolean(pointer?.date) || (!pointer && overDateHandle(event)));
    if (pointer?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    if (!dx && !dy) return;
    if (pointer.date) {
      const { start, direction, cue } = pointer.date;
      if (state.cue === cue) onDragDate(clamp(start + (dx * direction[0] + dy * direction[1]) / 110, 0, 1), cue);
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const firstMove = !pointer.moved;
    pointer.moved = true;
    explore(dx * .008, dy * .008, 1, firstMove);
  };
  function release(event) {
    if (pointer?.id !== event.pointerId) return;
    pointer = undefined;
    canvas.toggleAttribute("data-drag-handle", overDateHandle(event));
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release;
  canvas.onpointerleave = () => canvas.removeAttribute("data-drag-handle");
  canvas.onkeydown = (event) => {
    const steps = { ArrowLeft: [-.11, 0, 1], ArrowRight: [.11, 0, 1], ArrowUp: [0, -.11, 1],
      ArrowDown: [0, .11, 1], "+": [0, 0, 1.12], "=": [0, 0, 1.12], "-": [0, 0, .89] };
    if (!steps[event.key]) return;
    event.preventDefault();
    explore(...steps[event.key]);
  };
  const resize = new ResizeObserver(render);
  resize.observe(canvas);
  return {
    update,
    recenter() { manual = undefined; render(); },
    dispose() { resize.disconnect(); host.replaceChildren(); },
  };
}
