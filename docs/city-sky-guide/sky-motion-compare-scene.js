import { surface } from "./chart.js";
import { jupiterTurnMarks } from "./sky-motion-jupiter-data.js";
import { setupLook } from "./look-controls.js";
import { clamp, frame, radians, world, wrap } from "./perspective.js";
import { makeSky } from "./sky.js";
import { createBackdrop } from "./sky-backdrop.js";
import { drawSky } from "./sky-view.js";

const bodyStyle = {
  Betelgeuse: { label: "参宿四", color: "#f6b87a" },
  Jupiter: { label: "木星", color: "#a4dbfa" },
  Moon: { label: "月亮", color: "#e4d7f1" },
};
const quiet = () => {};
const canonical = (id) => String(id) === "27989" ? "Betelgeuse" : id;
const namedBodies = ["Betelgeuse", "Jupiter", "Moon"];
const highlighted = new Set([27989, "Jupiter", "Moon"]);
const closeupLayers = { localHorizon: false, compass: false };
const referenceColor = "#9be3d6";
const trackPhases = [
  { key: "direct-before", color: "#a4dbfa", label: "顺行 · 向东" },
  { key: "retrograde", color: "#ffc993", label: "逆行 · 向西" },
  { key: "direct-after", color: "#a6e9cb", label: "恢复顺行 · 向东" },
];
const narrationCues = {
  "night-all": { mode: "night", title: "先认三个亮点", detail: "参宿四、木星、月亮各有一条轨迹。", group: true },
  "night-betelgeuse": { mode: "night", title: "参宿四 · 猎户座的肩膀", detail: "沿猎户座连线找橙红色亮星。", subjects: ["Betelgeuse"] },
  "night-jupiter": { mode: "night", title: "木星 · 行星", detail: "看蓝色圆圈标出的亮点。", subjects: ["Jupiter"] },
  "night-moon": { mode: "night", title: "月亮 · 地球的卫星", detail: "看浅紫色圆圈里的月面。", subjects: ["Moon"] },
  "night-motion": { mode: "night", title: "沿同一晚的轨迹前进", detail: "虚线是全程，箭头指出各天体此刻的移动方向。", group: true, arrows: true },
  "night-earth": { mode: "night", title: "地球向东自转 · 夜空整体向西移动", detail: "用地平线和罗盘作参照，看三条轨迹的箭头。", group: true, arrows: true, horizon: true },
  "relative-lock": { mode: "relative", title: "锁住当地钟点", detail: "只切换日期，每晚取同一钟点的星位。", clock: true },
  "relative-background": { mode: "relative", title: "把背景恒星对齐", detail: "用十字标出的亮星作参照，几晚叠在同一个星场。", guides: true },
  "relative-origin": { mode: "relative", title: "以第一晚为起点", detail: "空心圆标出首晚位置，实心点跟着观测夜变化。", group: true, origin: true },
  "relative-moon": { mode: "relative", title: "月亮 · 移过一大片背景", detail: "沿浅紫色轨迹比较首晚和所选夜的角距离。", subjects: ["Moon"], arrows: true },
  "relative-jupiter": { mode: "relative", title: "木星 · 移动幅度小", detail: "请看同角尺度的放大图，空心圆和实心点逐渐分开。", subjects: ["Jupiter"], inset: true },
  "relative-betelgeuse": { mode: "relative", title: "参宿四 · 几晚都留在原处", detail: "放大图上的首晚和当前夜标记基本重合。", subjects: ["Betelgeuse"], inset: true },
  "relative-return": { mode: "relative", title: "两条视线，对回两晚的星位", detail: "空心圈是首晚，实心点是当前夜。沿月亮的长轨迹，再看木星的放大图。", subjects: ["Moon", "Jupiter"], arrows: true, origin: true, inset: true },
  "quiz-compare": { mode: "quiz", title: "拖动日期，对照 A 和 B", detail: "空心圆是第一晚，实心点是当前夜。", group: true },
  "prograde-start": { mode: "retrograde", title: "赶上之前 · 向东顺行", detail: "沿浅蓝段看木星接近第一次转向。", phase: "direct-before" },
  "retrograde": { mode: "retrograde", title: "地球赶超前后 · 向西逆行", detail: "看金色段相对同一背景星场往回移动。", phase: "retrograde" },
  "prograde-end": { mode: "retrograde", title: "地球超过木星后 · 恢复向东", detail: "从第二次转向沿浅绿段继续看。", phase: "direct-after" },
};

function averageDirection(samples, minAltitude = -12) {
  let x = 0, y = 0, z = 0;
  for (const sample of samples) {
    const [east, north, up] = world(sample.az, sample.alt);
    x += east;
    y += north;
    z += up;
  }
  return {
    az: wrap(Math.atan2(x, y) / radians),
    alt: clamp(Math.atan2(z, Math.hypot(x, y)) / radians, minAltitude, 90),
  };
}

function fitPose(samples, width, height, narrow, { minFov = 3.1, roll = 0, minAltitude = -12 } = {}) {
  const visible = samples.length ? samples : [{ az: 180, alt: 35 }];
  const center = { ...averageDirection(visible, minAltitude), roll };
  const guide = frame({ ...center, fov: 90 }, width, height);
  let scale = narrow ? Math.tan(minFov * radians / 2) : .44;
  for (const point of visible) {
    const p = guide.project(world(point.az, point.alt));
    if (!p) { scale = Math.max(scale, 2.15); continue; }
    scale = Math.max(scale, Math.abs(2 * p[0] / width - 1) / .72,
      Math.abs(2 * p[1] / height - 1) / .68);
  }
  return { ...center, fov: clamp(2 * Math.atan(scale) / radians, minFov, 132) };
}

function eclipticEast(station, city, referenceDate) {
  const astronomy = globalThis.Astronomy;
  const longitude = station.longitude * radians;
  if (!Number.isFinite(longitude)) return;
  const equatorial = astronomy.RotateVector(astronomy.InverseRotation(astronomy.Rotation_EQJ_ECL()),
    { x: -Math.sin(longitude), y: Math.cos(longitude), z: 0 });
  const rotation = astronomy.Rotation_EQJ_HOR(referenceDate, new astronomy.Observer(city.lat, city.lon, 0));
  const { x, y, z } = astronomy.RotateVector(rotation, equatorial);
  return [-y, x, z];
}

function turnPose(samples, east, width, height) {
  const base = frame({ ...averageDirection(samples, -90), fov: 90 }, width, height);
  const component = (axis) => axis.reduce((sum, value, i) => sum + value * east[i], 0);
  const roll = east ? -Math.atan2(component(base.up), component(base.right)) / radians : 0;
  return fitPose(samples, width * .86, height * .75, true, { minFov: .012, minAltitude: -90, roll });
}

function pathStroke(ctx, project, points, color, dashed, width) {
  ctx.save();
  ctx.setLineDash(dashed ? [4, 6] : []);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  let continuing = false;
  for (const value of points) {
    const point = value && project(world(value.az, value.alt));
    if (!point) { continuing = false; continue; }
    if (continuing) ctx.lineTo(...point);
    else ctx.moveTo(...point);
    continuing = true;
  }
  ctx.stroke();
  ctx.restore();
}

function disk(ctx, x, y, radius, color, filled) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

function traceArrow(ctx, camera, track, time, color) {
  const index = track.findLastIndex((point) => +point.time <= +time);
  const current = track[index], before = track[Math.max(0, index - 1)], after = track[index + 1];
  if (!current) return;
  const tip = camera.project(world(current.az, current.alt));
  const other = after ?? before;
  if (!other || other === current || !inFrame(tip, camera)) return;
  const adjacent = camera.project(world(other.az, other.alt));
  if (!adjacent) return;
  const sign = after ? 1 : -1;
  const x = sign * (adjacent[0] - tip[0]), y = sign * (adjacent[1] - tip[1]);
  const length = Math.hypot(x, y);
  if (length < .1) return;
  const dx = x / length, dy = y / length;
  const endX = tip[0] + dx * 24, endY = tip[1] + dy * 24;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(tip[0] + dx * 9, tip[1] + dy * 9);
  ctx.lineTo(endX, endY);
  ctx.lineTo(endX - dx * 6 - dy * 4, endY - dy * 6 + dx * 4);
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - dx * 6 + dy * 4, endY - dy * 6 - dx * 4);
  ctx.stroke();
  ctx.restore();
}

function inFrame(point, frame) {
  return point && point[0] >= 7 && point[0] <= frame.width - 7 &&
    point[1] >= 8 && point[1] <= frame.height - 8;
}

function label(ctx, camera, point, text, color, occupied) {
  const [x, y] = point;
  ctx.save();
  ctx.font = '500 12px "Microsoft YaHei",sans-serif';
  const width = ctx.measureText(text).width + 12;
  const offsets = [[10, -24], [10, 9], [-width - 10, -24], [-width - 10, 9], [10, -41], [10, 27]];
  const labels = offsets.map(([dx, dy]) => ({
    left: clamp(x + dx, 4, camera.width - width - 4),
    top: clamp(y + dy, 4, camera.height - 22),
  }));
  const choice = labels.find(({ left, top }) => occupied.every((other) =>
    left + width + 3 < other.left || left > other.left + other.width + 3 ||
    top + 20 < other.top || top > other.top + 20)) ?? labels[0];
  const { left, top } = choice;
  occupied.push({ left, top, width });
  ctx.lineWidth = .8;
  ctx.strokeStyle = color + "94";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(clamp(x, left + 2, left + width - 2), clamp(y, top + 2, top + 15));
  ctx.stroke();
  ctx.fillStyle = "#081320e6";
  ctx.fillRect(left, top, width, 18);
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.fillText(text, left + 6, top + 13);
  ctx.restore();
}

function turnScale(ctx, camera) {
  const usableAngle = Math.atan(camera.width * .21 / camera.focal) / radians;
  const power = 10 ** Math.floor(Math.log10(usableAngle));
  const angle = ([5, 2, 1].find((multiple) => power * multiple <= usableAngle) ?? 1) * power;
  const length = camera.focal * Math.tan(angle * radians);
  const [x, y] = [camera.width / 2, camera.height - 17];
  ctx.save();
  ctx.fillStyle = "#081320e6";
  ctx.fillRect(0, y - 12, camera.width, 29);
  ctx.strokeStyle = "#a8bbd0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - length / 2, y);
  ctx.lineTo(x - length / 2, y + 4);
  ctx.lineTo(x + length / 2, y + 4);
  ctx.lineTo(x + length / 2, y);
  ctx.stroke();
  ctx.fillStyle = "#cedce9";
  ctx.font = '11px "Microsoft YaHei",sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(Number(angle.toPrecision(2)) + "°", x, y - 1);
  ctx.textAlign = "left";
  ctx.fillText("← 黄道西", 10, y + 4);
  ctx.textAlign = "right";
  ctx.fillText("黄道东 →", camera.width - 10, y + 4);
  ctx.restore();
}

function namedStyle(id, state) {
  if (state.mode === "quiz" && !state.revealed) {
    return { label: state.quizOrder.indexOf(id) === 0 ? "A" : "B", color: "#e6f4ff" };
  }
  const style = bodyStyle[id];
  if (state.mode === "quiz") {
    return { ...style, label: (state.quizOrder.indexOf(id) === 0 ? "A · " : "B · ") + style.label };
  }
  return style;
}

function measure(shift) {
  if (!Number.isFinite(shift)) return "";
  if (!shift) return "0°";
  return shift.toFixed(shift < 1 ? 2 : 1) + "°";
}

export function mountSkyMotionCompareScene(host) {
  host.innerHTML = '<div class="smc-view"><canvas class="smc-backdrop" aria-hidden="true"></canvas><canvas class="smc-sky" role="img" tabindex="0"></canvas><canvas class="smc-overlay" aria-hidden="true"></canvas><span class="smc-view-label"></span></div>' +
    '<div class="smc-narration-cue" aria-live="polite" hidden><strong></strong><span></span></div>' +
    '<ul class="smc-retrograde-legend" aria-label="背景恒星间的移动方向" hidden></ul>' +
    '<div class="smc-tool-row"><p class="smc-note"></p><div class="smc-actions" role="group" aria-label="星图视角"><button class="soft-button" type="button" data-overview>回到总览</button><div class="smc-focus"></div></div></div>' +
    '<section class="smc-detail" aria-label="同角尺度的局部放大" hidden><p>局部放大 · 同一角尺度 <span>空心点是首晚，实心点是所选夜</span></p><div><figure><figcaption></figcaption><canvas aria-hidden="true"></canvas></figure><figure><figcaption></figcaption><canvas aria-hidden="true"></canvas></figure></div></section>';
  const stage = host.querySelector(".smc-view");
  const skyCanvas = host.querySelector(".smc-sky");
  const overlay = host.querySelector(".smc-overlay");
  const text = host.querySelector(".smc-view-label");
  const note = host.querySelector(".smc-note");
  const actions = host.querySelector(".smc-actions");
  const cuePanel = host.querySelector(".smc-narration-cue");
  const phaseLegend = host.querySelector(".smc-retrograde-legend");
  const phaseItems = trackPhases.map(({ color, label }) => {
    const item = document.createElement("li");
    item.style.setProperty("--phase-color", color);
    item.textContent = label;
    phaseLegend.append(item);
    return item;
  });
  const focusRow = host.querySelector(".smc-focus");
  const detail = host.querySelector(".smc-detail");
  const closeups = [...detail.querySelectorAll("figure")];
  const view = { az: 135, alt: 30, fov: 80 };
  let state, picture, pictureKey, backdrop, focusId, disposed = false;
  let trackById = new Map(), points = [], visibleSubjects = [], focusControlsKey, clockZone, clock;
  let cue, cueKey;
  let retroTracks = [], sourceTrack;
  let stationClock, guideCatalog = [];
  let turnDots, turnSegments, turnEast;

  function emphasizedByCue(id) {
    return cue?.group || cue?.subjects?.includes(id);
  }

  function paintGuideStars(ctx, camera, occupied) {
    const retrograde = state.mode === "retrograde";
    const stars = [];
    for (const star of guideCatalog) {
      if (!retrograde && star.mag > 2.8) break;
      const point = camera.project(world(star.az, star.alt));
      if (!inFrame(point, camera) || point[1] < 43 || point[0] < 22 || point[0] > camera.width - 22 ||
        stars.some(({ point: placed }) =>
        Math.hypot(placed[0] - point[0], placed[1] - point[1]) < 56)) continue;
      stars.push({ point, name: star.name });
      if (stars.length === (retrograde ? 2 : 3)) break;
    }
    for (const [index, { point: [x, y], name }] of stars.entries()) {
      ctx.save();
      ctx.strokeStyle = referenceColor;
      ctx.lineWidth = 1.1;
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        ctx.beginPath();
        ctx.moveTo(x + 5 * dx, y + 5 * dy);
        ctx.lineTo(x + 9 * dx, y + 9 * dy);
        ctx.stroke();
      }
      if (index === 0) label(ctx, camera, [x, y], retrograde && name ? name + " · 背景参照" : "背景恒星参照",
        referenceColor, occupied);
      ctx.restore();
    }
  }

  function markHorizon(ctx, camera, occupied) {
    const first = Math.ceil((view.az - 90) / 5) * 5;
    const line = Array.from({ length: 37 }, (_, i) => ({ alt: 0, az: first + 5 * i }));
    pathStroke(ctx, camera.project, line, "#e4cda2b3", true, 1.3);
    const center = camera.project(world(view.az, 0));
    if (inFrame(center, camera)) label(ctx, camera, center, "地平线 · 固定参照", "#e5cfab", occupied);
  }
  function paintRetrograde(ctx, camera, occupied) {
    const active = cue?.phase ?? state.phase;
    for (const { key, color, points: segment } of retroTracks) {
      const spotlight = key === active;
      pathStroke(ctx, camera.project, segment, color + (spotlight ? "bd" : "6a"), !spotlight, spotlight ? 2.2 : 1.25);
      const observed = segment.filter(({ time }) => +time <= +state.date);
      const current = spotlight && points[0];
      if (current && segment[0]?.time <= state.date) observed.push(current);
      pathStroke(ctx, camera.project, observed, color + (spotlight ? "ff" : "ae"), false, spotlight ? 3.2 : 1.8);
      const middle = segment[Math.floor(segment.length / 2)];
      if (middle) traceArrow(ctx, camera, segment, middle.time, color + (spotlight ? "ff" : "9c"));
    }
    state.stations.forEach((station, i) => {
      const point = camera.project(world(station.az, station.alt));
      if (!inFrame(point, camera)) return;
      ctx.save();
      ctx.lineWidth = 1.5;
      disk(ctx, ...point, 4, "#0e1926", true);
      disk(ctx, ...point, 4, "#ffc993", false);
      label(ctx, camera, point, stationClock.format(station.time) + (i ? " 转向东" : " 转向西"), "#ffc993", occupied);
      ctx.restore();
    });
  }

  function paintTurn(ctx, camera, occupied) {
    const { turn } = state;
    occupied.push({ left: text.offsetLeft - 4, top: text.offsetTop, width: text.offsetWidth + 10 });
    for (const [index, segment] of turnSegments.entries()) {
      const color = jupiterTurnMarks[index === 0 ? 0 : 2].color;
      pathStroke(ctx, camera.project, segment, color + "b8", false, 2.1);
      const arrow = segment[Math.floor((segment.length - 1) / 2)];
      traceArrow(ctx, camera, segment, arrow.time, color);
    }
    for (const [index, dot] of turnDots.entries()) {
      const { color, tag } = jupiterTurnMarks[index];
      const point = camera.project(world(dot.az, dot.alt));
      if (!inFrame(point, camera)) continue;
      const active = index === turn.focusIndex;
      ctx.save();
      ctx.lineWidth = active ? 2 : 1;
      if (active) disk(ctx, ...point, 10, color + "b8", false);
      disk(ctx, ...point, active ? 5 : 4, color, true);
      ctx.restore();
      label(ctx, camera, point, dot.tag ?? tag, color, occupied);
    }
    const current = points[0];
    const cursor = current && camera.project(world(current.az, current.alt));
    if (inFrame(cursor, camera)) {
      ctx.save();
      ctx.lineWidth = 1.4;
      disk(ctx, ...cursor, 2, "#fff8ea", true);
      disk(ctx, ...cursor, 7, "#fff8ea", false);
      ctx.restore();
      if (!turnDots.some(({ time }) => Math.abs(state.date - time) < 36e5)) {
        label(ctx, camera, cursor, "当前木星", "#fff8ea", occupied);
      }
    }
    turnScale(ctx, camera);
    return inFrame(cursor, camera);
  }

  function draw() {
    if (!state || !picture || disposed) return;
    const night = state.mode === "night";
    const retrograde = state.mode === "retrograde";
    const turn = state.turn;
    const pose = turn ? turnPose(turnDots, turnEast, skyCanvas.clientWidth, skyCanvas.clientHeight) : view;
    backdrop ??= createBackdrop(host.querySelector(".smc-backdrop"), draw);
    drawSky(skyCanvas, picture, null, {
      localHorizon: night, terrain: false, compass: night, horizon: night ? view.az : undefined,
      horizonLabel: night, patterns: state.mode === "quiz" ? [] : retrograde ? ["leo", "cancer", "gemini"] : ["orion"],
    }, pose, backdrop);
    const surfaceBox = surface(overlay);
    if (!surfaceBox) return;
    const camera = frame(pose, surfaceBox.width, surfaceBox.height);
    const { ctx } = surfaceBox, occupied = [];
    if (turn) {
      const hasCursor = paintTurn(ctx, camera, occupied);
      const noteText = hasCursor ? "箭头按日期从早到晚，白圈跟随当前时间。" : "木星移出了转向放大范围。";
      if (note.textContent !== noteText) note.textContent = noteText;
      return;
    }
    if (cue?.guides || retrograde) paintGuideStars(ctx, camera, occupied);
    if (cue?.horizon) markHorizon(ctx, camera, occupied);
    if (retrograde) paintRetrograde(ctx, camera, occupied);
    for (const id of visibleSubjects) {
      if (retrograde) break;
      const { color } = namedStyle(id, state);
      const track = trackById.get(id) ?? [];
      const emphasis = Boolean(emphasizedByCue(id));
      const active = !focusId || focusId === id || emphasis;
      const observed = track.filter(({ time }) => time == null || +time <= +state.date);
      if (night) {
        pathStroke(ctx, camera.project, track.map((point) => point.alt >= 0 ? point : null), color + "62", true, 1);
        pathStroke(ctx, camera.project, observed.map((point) => point.alt >= 0 ? point : null),
          color + (emphasis ? "f2" : "b3"), false, emphasis ? 2.3 : 1.55);
      } else if (active) {
        pathStroke(ctx, camera.project, observed, color + (emphasis ? "f2" : "a8"), false, emphasis ? 2.3 : 1.55);
        for (const [index, spot] of observed.entries()) {
          const xy = camera.project(world(spot.az, spot.alt));
          if (inFrame(xy, camera)) {
            const initial = cue?.origin && index === 0;
            disk(ctx, ...xy, initial ? 8 : index === 0 ? 4.8 : 2.2, color + "b9", index > 0);
            if (initial) {
              for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
                ctx.save();
                ctx.strokeStyle = color;
                ctx.beginPath();
                ctx.moveTo(xy[0] + dx * 10, xy[1] + dy * 10);
                ctx.lineTo(xy[0] + dx * 14, xy[1] + dy * 14);
                ctx.stroke();
                ctx.restore();
              }
            }
          }
        }
      }
      if (cue?.arrows && emphasis) traceArrow(ctx, camera, track, state.date, color);
    }
    const inView = [];
    for (const object of points) {
      if (night && object.alt < 0) continue;
      const { label: name, color } = namedStyle(object.id, state);
      const point = camera.project(world(object.az, object.alt));
      if (!inFrame(point, camera)) continue;
      inView.push(object.id);
      const narrated = Boolean(emphasizedByCue(object.id));
      const emphasized = !focusId || focusId === object.id || narrated;
      ctx.save();
      ctx.globalAlpha = emphasized ? 1 : .5;
      ctx.lineWidth = narrated ? 1.8 : 1.2;
      if (narrated) {
        ctx.shadowColor = color + "b0";
        ctx.shadowBlur = 10;
        disk(ctx, ...point, object.id === "Moon" && night ? 17 : 13, color + "b9", false);
        ctx.shadowBlur = 0;
      }
      if (!night) disk(ctx, ...point, 2, color, true);
      disk(ctx, ...point, object.id === "Moon" && night ? 10 : 6.5, color, false);
      const shift = !night && state.mode !== "quiz" && !retrograde ? measure(object.displacement ?? object.shift) : "";
      if (emphasized) label(ctx, camera, point, name + (shift ? " · " + shift : ""), color, occupied);
      ctx.restore();
    }
    const missing = points.filter((object) => !inView.includes(object.id));
    const below = missing.filter((object) => night && object.alt < 0);
    const outside = missing.filter((object) => !night || object.alt >= 0);
    const names = (items) => items.map((object) => namedStyle(object.id, state).label).join("、");
    const notes = [];
    if (below.length) notes.push(names(below) + "在地平线下");
    if (outside.length) notes.push(names(outside) + "在当前画面之外");
    if (!notes.length) notes.push(retrograde ? "箭头是木星相对背景恒星的移动方向。拖日期，比较两个转向点前后的星位。" :
      night ? "虚线标出这一晚的轨迹，实线是已走过的位置。" : "空心点标记首晚的位置，其余点对应之后的观测夜。");
    const next = notes.join(" · ");
    if (note.textContent !== next) note.textContent = next;
  }

  function drawCloseups() {
    if (!state || detail.hidden || disposed) return;
    const subjects = state.mode === "quiz" ? state.quizOrder : ["Betelgeuse", "Jupiter"];
    for (const [index, figure] of closeups.entries()) {
      const id = subjects[index];
      const track = trackById.get(id) ?? [];
      if (!track.length) continue;
      const { label: name, color } = namedStyle(id, state);
      figure.querySelector("figcaption").textContent = name;
      figure.toggleAttribute("data-narrated", Boolean(cue?.inset && emphasizedByCue(id)));
      const canvas = figure.querySelector("canvas");
      const aperture = { az: track[0].az, alt: track[0].alt, fov: 2.15 };
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height) continue;
      drawSky(canvas, picture, null, closeupLayers, aperture, quiet);
      const ctx = canvas.getContext("2d");
      const camera = frame(aperture, width, height);
      const observed = track.filter(({ time }) => time == null || +time <= +state.date);
      pathStroke(ctx, camera.project, observed, color, false, 1.5);
      ctx.save();
      ctx.lineWidth = 1.1;
      const first = camera.project(world(track[0].az, track[0].alt));
      const current = points.find((point) => point.id === id);
      const cursor = current && camera.project(world(current.az, current.alt));
      disk(ctx, ...first, 6, color, false);
      if (cursor) disk(ctx, ...cursor, 3, color, true);
      const halfDegree = camera.focal * Math.tan(.5 * radians);
      const left = width - 11 - 2 * halfDegree, y = height - 13;
      ctx.strokeStyle = "#8aa0b8";
      ctx.beginPath();
      ctx.moveTo(left, y - 3);
      ctx.lineTo(left, y);
      ctx.lineTo(width - 11, y);
      ctx.lineTo(width - 11, y - 3);
      ctx.stroke();
      ctx.font = '10px "Microsoft YaHei",sans-serif';
      ctx.textAlign = "center";
      ctx.fillStyle = "#c5d1df";
      ctx.fillText("1°", left + halfDegree, y - 5);
      ctx.restore();
    }
  }

  const look = setupLook(skyCanvas, view, draw, quiet, quiet, quiet, { minFov: 3, maxFov: 132 });

  function aim(id) {
    if (!state) return;
    focusId = id;
    const night = state.mode === "night";
    const samples = id ? [
      ...points.filter((point) => point.id === id),
      ...(night ? [] : trackById.get(id) ?? []),
    ] : [
      ...points.filter((point) => !night || point.alt >= 0),
      ...visibleSubjects.flatMap((subject) =>
        (trackById.get(subject) ?? []).filter((point) => !night || point.alt >= 0)),
    ];
    const pose = fitPose(samples, skyCanvas.clientWidth || 380, skyCanvas.clientHeight || 285,
      Boolean((id && !night) || state.mode === "retrograde"));
    if (id && night) pose.fov = 60;
    look.aim(pose, false);
    for (const button of focusRow.children) button.setAttribute("aria-pressed", String(button.value === focusId));
    draw();
  }

  function update({ city, date, referenceDate, mode = "night", objects = [], tracks = [], quizOrder = ["Betelgeuse", "Jupiter"],
    revealed = false, stations = [], phase, turn, cue: nextCue }) {
    if (disposed) return;
    const initializing = !state;
    const retrograde = mode === "retrograde";
    const closeup = retrograde && turn?.dots?.length === 3 ? turn : undefined;
    state = { date: new Date(date), mode, quizOrder: quizOrder.map(canonical), revealed, phase, stations, turn: closeup };
    if (cueKey !== nextCue || (cue && cue.mode !== mode)) {
      cueKey = nextCue;
      cue = narrationCues[nextCue]?.mode === mode ? narrationCues[nextCue] : undefined;
      if (cue) {
        cuePanel.querySelector("strong").textContent = cue.title;
        cuePanel.querySelector("span").textContent = cue.detail;
        stage.dataset.cue = nextCue;
      } else delete stage.dataset.cue;
      text.toggleAttribute("data-narrated", !!cue?.clock);
    }
    cuePanel.hidden = !cue || !!closeup;
    visibleSubjects = mode === "quiz" ? state.quizOrder : retrograde ? ["Jupiter"] : namedBodies;
    const bodies = Array.isArray(objects) ? objects : Object.entries(objects).map(([id, point]) => ({ ...point, id }));
    points = bodies.map((object) => ({ ...object, id: canonical(object.id) }))
      .filter((object) => visibleSubjects.includes(object.id) && Number.isFinite(object.az) && Number.isFinite(object.alt));
    const paths = Array.isArray(tracks) ? tracks : Object.entries(tracks).map(([id, points]) => ({ id, points }));
    trackById = new Map(paths.map((track) => [canonical(track.id), track.points]));
    if (retrograde && sourceTrack !== trackById.get("Jupiter")) {
      sourceTrack = trackById.get("Jupiter");
      retroTracks = trackPhases.map((definition, i) => ({
        ...definition,
        points: sourceTrack.filter(({ time }) =>
          (i === 0 || time >= stations[i - 1].time) && (i === stations.length || time <= stations[i].time)),
      }));
    }
    const night = mode === "night";
    const frameTime = night ? state.date : new Date(referenceDate ?? date);
    const key = [city.lat, city.lon, +frameTime, night, mode === "quiz"].join("/");
    if (pictureKey !== key) {
      const current = makeSky(frameTime, city, { includeBelowHorizon: !night });
      picture = { ...current, visible: current.visible.filter((s) => night
        ? s.kind === "恒星" || highlighted.has(s.id)
        : s.kind === "恒星" && (mode !== "quiz" || s.id !== 27989)) };
      guideCatalog = picture.visible.filter((star) => star.kind === "恒星" && star.id !== 27989 && star.mag <= 5.2)
        .sort((a, b) => a.mag - b.mag);
      pictureKey = key;
    }
    if (turnDots !== closeup?.dots) {
      turnDots = closeup?.dots;
      if (turnDots) {
        turnEast = eclipticEast(turnDots[1], city, frameTime);
        turnSegments = turnDots.slice(1).map((end, index) => {
          const start = turnDots[index];
          return [start, ...sourceTrack.filter(({ time }) => time > start.time && time < end.time), end];
        });
      }
    }
    if (clockZone !== city.timeZone || !clock) {
      clockZone = city.timeZone;
      clock = new Intl.DateTimeFormat("zh-CN", { timeZone: clockZone, month: "numeric", day: "numeric",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      stationClock = new Intl.DateTimeFormat("zh-CN", { timeZone: clockZone, month: "numeric", day: "numeric" });
    }
    const convention = night ? "地面视角" : "背景恒星对齐";
    text.textContent = closeup ? "木星转向 · 放大星位" : retrograde ? convention + " · 木星轨迹" :
      city.name + " · " + clock.format(state.date) + "（当地时间） · " + convention;
    skyCanvas.setAttribute("aria-label", closeup ? "木星转向放大星图。标出了转向前、转向和转向后三个星位，白圈为所选日期。黄道向东在右，向西在左。" :
      convention + "的三维星图，标出了" +
      visibleSubjects.map((id) => namedStyle(id, state).label).join("、") + "。可拖动环视，或用方向键和加减键。");
    skyCanvas.tabIndex = closeup ? -1 : 0;
    actions.hidden = !!closeup;
    if (closeup) stage.dataset.turn = closeup.index;
    else delete stage.dataset.turn;
    stage.dataset.mode = mode;
    stage.dataset.named = String(mode !== "quiz" || revealed);
    detail.hidden = night || retrograde;
    phaseLegend.hidden = !retrograde || !!closeup;
    if (retrograde) phaseItems.forEach((item, i) => {
      item.toggleAttribute("data-active", trackPhases[i].key === (cue?.phase ?? phase));
    });
    const nextControlsKey = [mode, revealed, ...visibleSubjects].join("/");
    if (focusControlsKey !== nextControlsKey) {
      focusControlsKey = nextControlsKey;
      focusRow.replaceChildren(...visibleSubjects.map((id) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "soft-button";
        button.value = id;
        button.textContent = namedStyle(id, state).label;
        button.setAttribute("aria-label", "对准" + button.textContent);
        button.setAttribute("aria-pressed", String(focusId === id));
        button.onclick = () => aim(id);
        return button;
      }));
    }
    if (initializing) aim();
    else draw();
    drawCloseups();
  }

  const reset = host.querySelector("[data-overview]");
  reset.onclick = () => aim();
  const resize = new ResizeObserver(() => { draw(); drawCloseups(); });
  resize.observe(skyCanvas);
  return { update, recenter: () => aim(), focus: aim, dispose() {
    disposed = true;
    resize.disconnect();
    look.stop();
    host.replaceChildren();
  } };
}
