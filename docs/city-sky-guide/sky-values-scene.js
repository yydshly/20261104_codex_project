import { createObjectPainter } from "./object-stage.js";
import { planetObject } from "./planet-objects.js";
import { galaxyObject } from "./galaxy-objects.js";
import { drawSky } from "./sky-view.js";
import { catalog, direction, equatorialView, instant, localNow, makeSky, starAt } from "./sky.js";
import { moonSample } from "./moon-cycle.js";
import { cities } from "./data/cities.js";
import { clamp, frame, radians, world, wrap } from "./perspective.js";

const tau = Math.PI * 2;
const dayMs = 86400000;
const yearlyOrbits = new Map();
const starGroups = {
  "vega-altair": [91262, 97649, 102098],
  pleiades: [17702, 17499, 17573, 17608, 17531, 17847],
  dunhuang: [11767, 54061, 53910, 58001, 59774, 62956, 65378, 67301],
  variable: [11767, 72607, 75097],
  elements: [27989, 24436],
  "crab-nebula": [26451],
  emu: [60718, 61084, 65474],
  "light-pollution": [27989, 24436, 25930, 26311, 26727],
};
const textNode = (tag, className, text = "") => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const unit = (v) => { const length = Math.hypot(...v) || 1; return v.map((x) => x / length); };
const vector = (v, scale = 1) => [v.x * scale, v.z * scale, v.y * scale];
const line = (points, color = "#a8c9e3", alpha = 0.6, dashed = true) => ({ points, color, alpha, dashed });
const label = (position, text, emphasized = false, color = "#dbe9f5") => ({ position, text, emphasized, color });
const offset = (position, y) => [position[0], position[1] + y, position[2]];

function circle(radius, axis = 0) {
  return Array.from({ length: 73 }, (_, i) => {
    const t = i / 72 * tau;
    return axis ? [Math.cos(t) * radius, Math.sin(t) * radius * 0.39, Math.sin(t) * radius * 0.92]
      : [Math.cos(t) * radius, 0, Math.sin(t) * radius];
  });
}

function solarYear(date) {
  const earthPosition = vector(Astronomy.HelioVector("Earth", date), 0.92);
  const solarToEarth = unit(earthPosition);
  const earth = { ...planetObject("earth").spheres[0], position: earthPosition, radius: 0.105,
    lightDirection: solarToEarth.map((v) => -v) };
  const sun = { ...planetObject("sun").spheres[0], position: [0, 0, 0], radius: 0.15 };
  const year = date.getUTCFullYear();
  if (!yearlyOrbits.has(year)) {
    const first = new Date(Date.UTC(year, 0, 1));
    yearlyOrbits.set(year, Array.from({ length: 73 }, (_, i) => vector(Astronomy.HelioVector("Earth", new Date(+first + i / 72 * 365.25 * dayMs)), 0.92)));
  }
  const orbit = yearlyOrbits.get(year);
  const poleA = offset(earthPosition, -0.2), poleB = offset(earthPosition, 0.22);
  const labels = [label([0, 0.23, 0], "太阳", true, "#ffdc96"), label(offset(earthPosition, 0.15), "地球", true),
    label(offset(poleB, 0.05), "地轴方向")];
  const solstices = [[2, 20, "春分附近"], [5, 21, "夏至附近"], [8, 23, "秋分附近"], [11, 22, "冬至附近"]];
  for (const [month, day, name] of solstices) {
    const p = vector(Astronomy.HelioVector("Earth", new Date(Date.UTC(date.getUTCFullYear(), month, day))), 0.92);
    labels.push(label(offset(p, -0.16), name));
  }
  return { spheres: [sun, earth], points: [], labels,
    lines: [line(orbit, "#809ebd", 0.55, false), line([poleA, poleB], "#80d9f3", 1, false),
      line([[0, 0, 0], earthPosition], "#ffda89", 0.7, false)] };
}

function earthLight(date, city) {
  const eq = Astronomy.Equator("Sun", date, new Astronomy.Observer(0, 0, 0), true, true);
  const lon = (eq.ra - Astronomy.SiderealTime(date)) * 15 * radians;
  const dec = eq.dec * radians;
  const lightDirection = [Math.cos(dec) * Math.cos(lon), Math.sin(dec), Math.cos(dec) * Math.sin(lon)];
  const lat = city.lat * radians, lng = city.lon * radians;
  const marker = [Math.cos(lat) * Math.cos(lng) * 0.79, Math.sin(lat) * 0.79, Math.cos(lat) * Math.sin(lng) * 0.79];
  const sun = lightDirection.map((v) => v * 1.35);
  return { points: [], spheres: [
    { ...planetObject("earth").spheres[0], lightDirection },
    { position: marker, radius: 0.025, color: "#f6d18f", glow: true },
  ], labels: [label(offset(marker, 0.09), city.name, true, "#ffe0a6"), label(offset(sun, 0.08), "阳光来自这一侧", true),
    label([0, -0.9, 0], "地球 · 城市与昼夜")], lines: [line([sun, lightDirection.map((v) => v * 0.8)], "#f4d38e", 0.8, false)] };
}

function earthlyKnowledge(date, city, focus) {
  const model = earthLight(date, city);
  if (focus === "clouds") {
    const lat = city.lat * radians, lon = city.lon * radians;
    const direction = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
    const surface = direction.map((v) => v * 0.8), satellite = direction.map((v) => v * 1.2);
    model.spheres.push({ position: satellite, radius: 0.035, color: "#8bd5e4" });
    model.lines.push(line([surface, satellite], "#8bd5e4", 0.9, true));
    model.labels = [label(offset(surface, -0.13), "地面向上观察云", true), label(offset(satellite, 0.15), "卫星从上方观测", true),
      label([0, -0.95, 0], "地面与卫星的观测相互对照")];
  }
  if (focus === "navigation") {
    const location = (lat, lon) => [Math.cos(lat * radians) * Math.cos(lon * radians), Math.sin(lat * radians), Math.cos(lat * radians) * Math.sin(lon * radians)];
    const a = location(21.31, -157.86), b = location(-17.65, -149.43);
    const path = Array.from({ length: 49 }, (_, i) => unit(a.map((v, j) => v * (1 - i / 48) + b[j] * i / 48)).map((v) => v * 0.8));
    model.labels = [label(offset(a.map((v) => v * 0.8), 0.13), "夏威夷", true), label(offset(b.map((v) => v * 0.8), -0.13), "塔希提", true),
      label([0, -0.95, 0], "日月星辰、涌浪等共同帮助认路")];
    model.lines.push(line(path, "#f6d18f", 0.95, false));
    for (const p of [a, b]) model.spheres.push({ position: p.map((v) => v * 0.8), radius: 0.025, color: "#f6d18f", glow: true });
  }
  return model;
}

function earthMoon(date) {
  const lunar = unit(vector(Astronomy.GeoVector("Moon", date, true))).map((v) => v * 0.87);
  const sunDirection = unit(vector(Astronomy.GeoVector("Sun", date, true)));
  const sunPosition = sunDirection.map((v) => v * 1.48);
  const moon = { ...planetObject("moon").spheres[0], position: lunar, radius: 0.083, lightDirection: sunDirection };
  const earth = { ...planetObject("earth").spheres[0], radius: 0.19, lightDirection: sunDirection };
  return { points: [], spheres: [earth, moon,
    { ...planetObject("sun").spheres[0], position: sunPosition, radius: 0.14 }],
    labels: [label([0, 0.3, 0], "地球", true), label(offset(lunar, 0.17), "月球", true),
      label(offset(sunPosition, 0.24), "太阳", true, "#ffe0a6")],
    lines: [line(circle(0.87, 1), "#9bb0cf", 0.28, false), line([sunPosition, lunar], "#f4d38e", 0.65, false),
      line([[0, 0, 0], lunar], "#a8d9ed", 0.8, false)] };
}

function jupiterMoons(date) {
  const satellites = Astronomy.JupiterMoons(date);
  const names = { io: "木卫一", europa: "木卫二", ganymede: "木卫三", callisto: "木卫四" };
  const jupiter = planetObject("solar-system").spheres.find(({ id }) => id === "jupiter");
  const model = { spheres: [{ ...jupiter, position: [0, 0, 0], radius: 0.13 }], points: [],
    lines: [], labels: [label([0, 0.23, 0], "木星", true)] };
  for (const [id, name] of Object.entries(names)) {
    const p = vector(satellites[id], 72);
    model.spheres.push({ position: p, radius: id === "ganymede" ? 0.027 : 0.021, color: "#d9cdb9" });
    model.labels.push(label(offset(p, 0.09), name));
    // The circular guide is a projected plane approximation; positions come from JupiterMoons.
    model.lines.push(line(circle(Math.hypot(...p), 1), "#809db8", 0.2, false));
  }
  return model;
}

function stellarOrigins() {
  const star = { ...planetObject("sun").spheres[0], position: [-0.72, 0, 0], radius: 0.4 };
  const earth = { ...planetObject("earth").spheres[0], position: [0.8, 0, 0], radius: 0.24 };
  return { spheres: [star, earth], points: [],
    labels: [label([-0.72, 0.55, 0], "更早世代的恒星（外观示意）", true),
      label([0.8, 0.4, 0], "地球与生命", true), label([0.05, -0.24, 0], "碳、氧等元素参与后来的物质循环"),
      label([0.05, -0.5, 0], "氢主要形成于早期宇宙")],
    lines: [line([[-0.25, 0, 0], [0.48, 0, 0]], "#efca8f", 0.8, true)] };
}

/** A reusable, locally computed scene. It never asks for camera or location permissions. */
export function mountSkyValuesScene(container, options = {}) {
  const city = options.city ?? { name: "北京", lat: 39.9075, lon: 116.39723, timeZone: "Asia/Shanghai" };
  const now = localNow();
  const baseDate = instant(options.day ?? now.day, Math.round(options.minutes ?? now.minutes));
  const root = textNode("div", "sky-values-scene");
  const viewport = textNode("div", "sv-scene-viewport");
  const canvas = document.createElement("canvas");
  canvas.className = "sv-scene-canvas";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "互动三维天空模型，可拖动、双指缩放或用方向键转动，加减键缩放，Home恢复视角");
  const tag = textNode("span", "sv-scene-tag", "三维示意");
  const hint = textNode("span", "sv-scene-hint", "拖动环视 · 双指缩放");
  const live = textNode("p", "sv-scene-readout");
  live.setAttribute("aria-live", "polite");
  viewport.append(canvas, tag, hint);
  const controls = textNode("div", "sv-scene-controls");
  const sliderLabel = textNode("label", "sv-scene-slider");
  const sliderTitle = textNode("span", "", "拖动时间");
  const slider = document.createElement("input");
  slider.type = "range"; slider.min = "0"; slider.max = "1000"; slider.value = "0";
  sliderLabel.append(sliderTitle, slider);
  const output = textNode("output", "sv-scene-output");
  const buttons = textNode("div", "sv-scene-actions");
  const resetButton = textNode("button", "soft-button", "恢复视角");
  resetButton.type = "button";
  const angleButton = textNode("button", "soft-button", "从侧面看");
  angleButton.type = "button";
  const linesButton = textNode("button", "soft-button", "隐藏星群辅助线");
  linesButton.type = "button"; linesButton.setAttribute("aria-pressed", "true");
  const locateButton = textNode("button", "soft-button", "找可见时刻");
  locateButton.type = "button";
  const nowButton = textNode("button", "soft-button", "回到当前时刻");
  nowButton.type = "button";
  buttons.append(resetButton, angleButton, linesButton, locateButton, nowButton);
  controls.append(sliderLabel, output, buttons);
  const note = textNode("p", "sv-scene-note");
  root.append(viewport, live, controls, note);
  container.append(root);

  const drawModel = createObjectPainter(canvas);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let disposed = false, raf = 0, theme = "life", stepIndex = 0, step = { scene: "earth", focus: "seasons" };
  let progress = 0, timeOffset = 0, manualCamera = false, manualTime = false, showLines = true, side = false;
  let nightPreview = false;
  let date = baseDate, sky, skyKey = "", camera = { yaw: -0.35, pitch: 0.64, zoom: 1 }, skyCamera = { az: 150, alt: 35, fov: 82 };
  let drag = new Map(), lastPinch = 0;
  let lastReadout = "";
  let skyTexture;
  const textureImage = new Image();
  textureImage.onload = () => {
    if (disposed) return;
    const source = document.createElement("canvas"); source.width = 1024; source.height = 512;
    const bitmap = source.getContext("2d", { willReadFrequently: true });
    bitmap.drawImage(textureImage, 0, 0, 1024, 512);
    skyTexture = bitmap.getImageData(0, 0, 1024, 512).data;
    schedule();
  };
  textureImage.src = new URL("./assets/milkyway-j2000.webp", import.meta.url).href;
  const skyBuffer = document.createElement("canvas");
  const listeners = [];
  const bind = (node, event, handler, config) => { node.addEventListener(event, handler, config); listeners.push([node, event, handler, config]); };
  const mode = () => step.focus === "galileo" ? "jupiter" : step.focus === "elements" ? "origins" : step.focus === "emu" ? "stars" : step.scene ?? "earth";
  const starsMode = () => mode() === "stars";
  const dimMode = () => ["light-pollution", "dark-sky"].includes(step.focus) && starsMode();
  const variableMode = () => step.focus === "variable";
  const seasonal = () => ["seasons", "solar-terms"].includes(step.focus);
  const skyCity = () => step.focus === "emu" ? cities.find(({ id }) => id === "sydney") : city;
  const skyDate = () => step.focus === "emu" ? new Date(+new Date("2026-05-01T20:00:00+10:00") + Number(slider.value) / 1000 * dayMs / 3) : date;
  function displayTime(value) {
    return new Intl.DateTimeFormat("zh-CN", { timeZone: city.timeZone ?? "Asia/Shanghai", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(value);
  }
  function getIds() {
    const focus = starGroups[step.focus] ? step.focus : theme === "culture" ? "dunhuang" : "light-pollution";
    return starGroups[focus].filter((id) => catalog.has(id));
  }
  function measureDate() {
    const value = Number(slider.value) / 1000;
    const days = mode() === "moon" ? value * 29.53059 : mode() === "jupiter" ? value * 16.7
      : mode() === "earth" && seasonal() ? value * 365.2422 : mode() === "earth" ? value : value / 3;
    date = new Date(+baseDate + timeOffset + (dimMode() || variableMode() || mode() === "origins" ? 0 : days * dayMs));
  }
  function readout(title, detail, kind = "示意") {
    const time = mode() === "galaxy" || mode() === "origins" ? "结构关系示意" : step.focus === "emu" ? "澳洲天空示例 · 悉尼 · 2026年5月1日晚间" : city.name + " · " + displayTime(date) + "（当地时间）" + (nightPreview ? " · 夜间预演" : "");
    const full = title + " · " + detail;
    if (live.textContent !== full) live.textContent = full;
    const identity = full + time;
    if (identity !== lastReadout) {
      options.onReadout?.({ title, detail, time, kind });
      lastReadout = identity;
    }
  }
  function paintStars() {
    const key = Math.floor(+skyDate() / 60000) + ":" + skyCity().id;
    if (key !== skyKey) { sky = makeSky(skyDate(), skyCity(), { includeBelowHorizon: true }); skyKey = key; }
    const ids = getIds();
    const limit = dimMode() ? 2 + Number(slider.value) / 1000 * 4 : 6;
    const visible = sky.visible.filter((s) => s.alt >= 0 && s.mag <= limit);
    const visibleIds = new Set(visible.map(({ id }) => id));
    const displayed = { ...sky, visible, byId: new Map(visible.map((s) => [s.id, s])) };
    const layers = { lines: false, names: false, terrain: false, compass: true, grids: false,
      labels: ids, labelsBelow: [], labelKinds: true, localHorizon: true, focusIds: ids, focusPulse: 0.35 };
    if (step.focus === "dunhuang" && showLines) layers.patterns = ["dipper"];
    drawSky(canvas, displayed, ids[0], layers, skyCamera, (projection, skyData) => {
      const ctx = canvas.getContext("2d"), w = canvas.clientWidth, h = canvas.clientHeight;
      const shade = skyData.sunAlt > -6 ? 1 : dimMode() ? 1 - (limit - 2) / 4 : 0;
      const glow = ctx.createLinearGradient(0, 0, 0, h);
      glow.addColorStop(0, skyData.sunAlt > -6 ? "#466c96" : shade > 0.5 ? "#29354a" : "#070e20");
      glow.addColorStop(1, skyData.sunAlt > -6 ? "#b7c4cd" : shade > 0.5 ? "#59606a" : "#16243c");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      if (step.focus === "emu" && skyTexture) {
        // Sample the existing J2000 panorama with the same ENU -> J2000 transform as sky-backdrop.js.
        const bw = 360, bh = Math.max(1, Math.round(bw * h / w));
        skyBuffer.width = bw; skyBuffer.height = bh;
        const bitmap = skyBuffer.getContext("2d"), image = bitmap.createImageData(bw, bh), m = skyData.toJ2000;
        const focal = projection.focal * bw / w;
        for (let py = 0; py < bh; py++) for (let px = 0; px < bw; px++) {
          const dx = (px + 0.5 - bw / 2) / focal, dy = (bh / 2 - py - 0.5) / focal;
          const enu = projection.forward.map((v, i) => v + dx * projection.right[i] + dy * projection.up[i]);
          const [E, N, U] = enu, length = Math.hypot(...enu);
          const X = N * m[0] - E * m[3] + U * m[6], Y = N * m[1] - E * m[4] + U * m[7], Z = N * m[2] - E * m[5] + U * m[8];
          const tx = ((Math.floor((0.5 - Math.atan2(Y, X) / tau) * 1024) % 1024) + 1024) % 1024;
          const ty = clamp(Math.floor((0.5 - Math.asin(clamp(Z / length, -1, 1)) / Math.PI) * 512), 0, 511);
          const at = (ty * 1024 + tx) * 4, out = (py * bw + px) * 4;
          const haze = Math.exp(-Math.max(U / length, 0) * 4);
          for (let c = 0; c < 3; c++) image.data[out + c] = (U >= 0 ? skyTexture[at + c] * (0.8 - 0.35 * haze) + 6 + haze * 16 : 13);
          image.data[out + 3] = 255;
        }
        bitmap.putImageData(image, 0, 0); ctx.drawImage(skyBuffer, 0, 0, w, h);
      }
    });
    const ctx = canvas.getContext("2d"), view = frame(skyCamera, canvas.clientWidth, canvas.clientHeight);
    if (showLines && step.focus === "vega-altair") {
      ctx.save(); ctx.strokeStyle = "#e4c48b"; ctx.lineWidth = 1.3; ctx.setLineDash([5, 5]);
      let previous;
      for (const id of ids.slice(0, 2)) {
        const star = sky.byId.get(id), p = star && star.alt >= 0 && view.project(world(star.az, star.alt));
        if (p && previous) { ctx.beginPath(); ctx.moveTo(...previous); ctx.lineTo(...p); ctx.stroke(); }
        previous = p;
      }
      ctx.restore();
    }
    if (variableMode()) {
      const width = Math.min(canvas.clientWidth - 32, 300), height = 96, left = canvas.clientWidth - width - 16, top = canvas.clientHeight - height - 18;
      const p = Number(slider.value) / 1000;
      ctx.save(); ctx.fillStyle = "#0a1327ed"; ctx.fillRect(left, top, width, height);
      ctx.font = '11px "Microsoft YaHei", sans-serif'; ctx.fillStyle = "#f1d9ab"; ctx.fillText("比较方法示意 · 非实测光变", left + 12, top + 18);
      for (const [level, color] of [[0.38, "#8eb5d5"], [0.70, "#8bc5b6"]]) {
        ctx.strokeStyle = color; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(left + 10, top + 27 + level * 50); ctx.lineTo(left + width - 10, top + 27 + level * 50); ctx.stroke();
      }
      ctx.setLineDash([]); ctx.strokeStyle = "#edcc8b"; ctx.beginPath();
      for (let i = 0; i <= 80; i++) { const x = left + 10 + i / 80 * (width - 20), y = top + 53 - Math.sin(i / 80 * tau) * 16; if (!i) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke(); const x = left + 10 + p * (width - 20); ctx.strokeStyle = "#fff2d2"; ctx.beginPath(); ctx.moveTo(x, top + 26); ctx.lineTo(x, top + 83); ctx.stroke();
      ctx.fillStyle = "#aebfd1"; ctx.fillText("金线：目标　虚线：稳定参考", left + 12, top + 90); ctx.restore();
    }
    if (step.focus === "emu") {
      const coal = equatorialView(193.25, -62.5, skyDate(), skyCity());
      const point = view.project(world(coal.az, coal.alt));
      if (point && point[0] > 12 && point[0] < canvas.clientWidth - 12 && point[1] > 12 && point[1] < canvas.clientHeight - 12) {
        const [x, y] = point; ctx.save(); ctx.strokeStyle = "#edcf96"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(x, y, 19, 0, tau); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = '12px "Microsoft YaHei", sans-serif'; ctx.fillStyle = "#ffe2aa"; ctx.fillText("煤袋暗星云", clamp(x - 30, 10, canvas.clientWidth - 100), y - 29); ctx.restore();
      }
    }
    const first = sky.byId.get(ids[0]);
    const status = sky.sunAlt >= -4 ? "当前是白昼或暮光，画面标出星位供学习；可找夜间时刻" : first ? (first.alt >= 0 ? direction(first.az) + "方 · 仰角 " + Math.round(first.alt) + "°" : "此刻在地平线下，可点“找可见时刻”") : "拖动星空环视";
    const count = visible.filter(({ kind }) => kind === "恒星").length;
    const timeLabel = city.name + " · " + displayTime(date) + "（当地）" + (nightPreview ? " · 夜间预演" : "");
    output.textContent = dimMode() ? timeLabel + " · 极限星等 " + limit.toFixed(1) + " · 星表恒星 " + count + " 颗" : variableMode() ? timeLabel + " · 教学时间 " + Math.round(Number(slider.value) / 10) + "%" : step.focus === "emu" ? "悉尼 · 2026年5月1日晚间示例" : timeLabel;
    tag.textContent = sky.sunAlt > -6 ? "白昼／暮光 · 星位示意" : dimMode() ? "可见度对照模拟" : variableMode() ? "真实星位 · 测量方法示意" : step.focus === "emu" ? "澳洲天空示例 · 悉尼" : nightPreview ? "夜间预演 · 真实星位" : "真实星表与天体位置";
    readout(dimMode() ? "亮星保留，暗星逐渐显现" : step.focus === "emu" ? "在银河暗带中辨认形状" : (catalog.get(ids[0])?.name ?? "当前星空"),
      dimMode() ? "同一地点、同一时刻，只改变可见星等阈值" : variableMode() ? "拖动教学时间，对照示意目标与稳定参考；天空里的星位保持不动" : step.focus === "emu" ? "煤袋暗星云靠近南十字座；地方传统以背景暗区组成鸸鹋" : status, dimMode() || variableMode() ? "模拟" : "计算");
    // Keep below-horizon and filtered labels out of the scene, rather than drawing them as visible stars.
    canvas.dataset.visibleStars = String(count);
    canvas.dataset.focusVisible = String(visibleIds.has(ids[0]));
  }
  function paint() {
    raf = 0;
    if (disposed || !canvas.clientWidth) return;
    measureDate();
    if (starsMode()) { paintStars(); return; }
    const kind = mode();
    let model;
    if (kind === "galaxy") model = galaxyObject(step.focus === "andromeda" ? "local-group" : "milky-way", step.focus === "andromeda" ? "andromeda" : "solar-system");
    else if (kind === "origins") model = stellarOrigins();
    else if (kind === "moon") model = earthMoon(date);
    else if (kind === "jupiter") model = jupiterMoons(date);
    else model = seasonal() ? solarYear(date) : earthlyKnowledge(date, city, step.focus);
    drawModel(model, camera);
    output.textContent = kind === "origins" ? "物质来源关系示意" : kind === "galaxy" ? "模型视角 · 俯仰 " + Math.round(camera.pitch / radians) + "° · 可拖动转向" : city.name + " · " + displayTime(date) + "（当地）";
    if (kind === "origins") {
      tag.textContent = "恒星与生命的物质联系";
      readout("碳、氧的来处与恒星演化有关", "连线表示物质循环的关系；不同元素有不同形成路径，不是演化实时模拟");
    } else if (kind === "moon") {
      const sample = moonSample(date);
      tag.textContent = "日地月三维位置";
      readout(sample.name + " · 亮面 " + Math.round(sample.fraction * 100) + "%", "金线表示阳光，蓝线连接地球与月球", "计算");
    } else if (kind === "galaxy") {
      tag.textContent = "结构与位置示意";
      readout(step.focus === "andromeda" ? "银河系与仙女座" : "银河系与太阳系", step.focus === "andromeda" ? "从地球所在的银河系，量到仙女座星系约250万光年" : "太阳系在银盘中，偏离银心；转到侧面看银盘厚度");
    } else if (kind === "jupiter") {
      tag.textContent = "木星与四颗大卫星";
      readout("四个光点绕木星运动", "拖动16.7天，比较卫星在木星两侧的位置", "计算");
    } else {
      tag.textContent = seasonal() ? "地球公转与地轴" : "地球昼夜照明";
      const localSky = makeSky(date, city);
      readout(seasonal() ? "一年中，地轴方向基本保持不变" : step.focus === "clouds" ? "地面与卫星，从两侧理解云" : step.focus === "navigation" ? "海岛之间，沿自然线索认路" : city.name + (localSky.sunAlt >= 0 ? "在地球的日侧" : "在地球的夜侧"),
        step.focus === "clouds" ? "观测方向示意，不是实时云图或当前卫星位置" : step.focus === "navigation" ? "夏威夷与塔希提的位置；金线只示意两地关系，不是实际航迹" : city.name + "的太阳高度 " + Math.round(localSky.sunAlt) + "°；拖动时间对照变化", "计算");
    }
    canvas.dataset.mode = kind;
  }
  function schedule() { if (!disposed && !raf) raf = requestAnimationFrame(paint); }
  function defaultCamera() {
    camera = { yaw: -0.35, pitch: mode() === "earth" && !seasonal() ? 0.15 : 0.64, zoom: 1 };
    if (mode() === "earth" && !seasonal()) { camera.yaw = (city.lon - 90) * radians; camera.pitch = city.lat * radians; }
    if (step.focus === "navigation") { camera.yaw = (-153 - 90) * radians; camera.pitch = 0.07; }
    if (step.focus === "night-earth") {
      const sun = Astronomy.Equator("Sun", date, new Astronomy.Observer(0, 0, 0), true, true);
      const nightLongitude = (sun.ra - Astronomy.SiderealTime(date)) * 15 + 180;
      camera.yaw = (nightLongitude - 90) * radians; camera.pitch = -sun.dec * radians;
    }
    if (mode() === "earth" && seasonal()) {
      const p = vector(Astronomy.HelioVector("Earth", baseDate));
      camera.yaw = Math.atan2(p[2], p[0]); camera.pitch = 0.92;
    }
    if (starsMode()) {
      measureDate();
      const first = starAt(getIds()[0], skyDate(), skyCity());
      skyCamera = { az: first.az, alt: clamp(first.alt, 4, 72), fov: step.focus === "pleiades" ? 24 : 88 };
    }
    side = false; angleButton.textContent = "从侧面看";
  }
  function updateControls() {
    const kind = mode();
    sliderTitle.textContent = dimMode() ? "模拟减少天空辉光 → 更多暗星" : variableMode() ? "拖动教学时间，比较目标与参考" : kind === "origins" ? "转动恒星与地球，看物质联系" : kind === "moon" ? "拖动约一个月，看月相变化"
      : kind === "jupiter" ? "拖动16.7天，看木卫运动" : kind === "earth" ? seasonal() ? "拖动一年，看季节位置" : "拖动一天，看城市昼夜" : kind === "galaxy" ? "拖动视角，看银盘形状" : "拖动八小时，看星星移动";
    slider.setAttribute("aria-label", sliderTitle.textContent);
    angleButton.hidden = starsMode();
    linesButton.hidden = !starsMode() || !["dunhuang", "vega-altair"].includes(step.focus);
    locateButton.hidden = !starsMode() || step.focus === "emu";
    nowButton.hidden = !starsMode() || step.focus === "emu";
    note.textContent = dimMode() ? "教学模拟：星位来自真实星表；阈值和天空辉光是对照条件，不是当地光污染、天气或肉眼可见性的实测。"
      : variableMode() ? "方法示意：星位来自真实星表，右下方光变曲线用于理解目标与参考星的比较方法，不代表北极星实测光变或当前亮度。"
      : kind === "origins" ? "外观与物质来源关系示意，不代表当前太阳正在制造画面中的全部元素；恒星、行星大小和距离不按同一比例。"
      : starsMode() ? "按所选地点与时间计算。文化连线帮助记忆，不表示这些恒星在空间中相邻。未计入实时云层和建筑遮挡。"
      : mode() === "galaxy" ? "银河结构与本星系群位置示意；模型用于说明关系，不是从银河系外拍摄的照片。"
      : "位置与月相按所示时间计算；球体大小和轨道距离分别缩放。轨道线用于解释结构，不是天空中真实存在的线。";
  }
  bind(slider, "input", () => {
    manualTime = true;
    if (["galaxy", "origins"].includes(mode())) { manualCamera = true; camera.yaw = -0.35 + Number(slider.value) / 1000 * 2.4; camera.pitch = 0.12 + Number(slider.value) / 1000 * 1.1; }
    schedule();
  });
  bind(resetButton, "click", () => { manualCamera = false; defaultCamera(); schedule(); });
  bind(angleButton, "click", () => { manualCamera = true; side = !side; camera.pitch = side ? 0.07 : 1.3; angleButton.textContent = side ? "从上方看" : "从侧面看"; schedule(); });
  bind(linesButton, "click", () => { showLines = !showLines; linesButton.setAttribute("aria-pressed", String(showLines)); linesButton.textContent = showLines ? "隐藏星群辅助线" : "显示星群辅助线"; schedule(); });
  function findNight() {
    const target = getIds()[0];
    let best, score = -Infinity;
    for (let minutes = 0; minutes <= 1440; minutes += 15) {
      const candidate = new Date(+baseDate + minutes * 60000);
      const entry = catalog.get(target);
      const star = equatorialView(entry.ra, entry.dec, candidate, city);
      if (star.sunAlt >= -6 || star.alt < 5) continue;
      const value = star.alt;
      if (value > score) { score = value; best = candidate; }
    }
    if (!best) { nightPreview = false; return false; }
    timeOffset = +best - +baseDate; slider.value = "0"; nightPreview = true;
    return true;
  }
  bind(locateButton, "click", () => {
    findNight(); manualTime = true; manualCamera = false;
    defaultCamera(); schedule();
  });
  bind(nowButton, "click", () => {
    timeOffset = Date.now() - +baseDate; slider.value = "0"; nightPreview = false; manualTime = true; manualCamera = false;
    defaultCamera(); schedule();
  });
  const takeCamera = () => { manualCamera = true; };
  bind(canvas, "pointerdown", (event) => {
    if (event.button !== 0 || drag.size >= 2) return;
    takeCamera(); canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId);
    drag.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (drag.size === 2) { const [a, b] = [...drag.values()]; lastPinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  bind(canvas, "pointermove", (event) => {
    const last = drag.get(event.pointerId); if (!last) return;
    const dx = event.clientX - last.x, dy = event.clientY - last.y;
    drag.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (drag.size === 2) {
      const [a, b] = [...drag.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinch > 1 && distance > 1) {
        const scale = distance / lastPinch;
        camera.zoom = clamp(camera.zoom * scale, 0.55, 2.3); skyCamera.fov = clamp(skyCamera.fov / scale, 16, 108);
      }
      lastPinch = distance;
    } else if (starsMode()) { skyCamera.az = wrap(skyCamera.az - dx * 0.16); skyCamera.alt = clamp(skyCamera.alt + dy * 0.14, -8, 89); }
    else { camera.yaw += dx * 0.009; camera.pitch = clamp(camera.pitch + dy * 0.009, -1.4, 1.4); }
    schedule();
  });
  const release = (event) => { drag.delete(event.pointerId); lastPinch = 0; };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) bind(canvas, event, release);
  bind(canvas, "wheel", (event) => {
    if (document.activeElement !== canvas) return;
    event.preventDefault(); takeCamera();
    const factor = Math.exp(-Math.sign(event.deltaY) * 0.1);
    camera.zoom = clamp(camera.zoom * factor, 0.55, 2.3); skyCamera.fov = clamp(skyCamera.fov / factor, 16, 108); schedule();
  }, { passive: false });
  bind(canvas, "keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "Home"].includes(event.key)) return;
    event.preventDefault(); takeCamera();
    if (event.key === "Home") { manualCamera = false; defaultCamera(); }
    if (event.key === "ArrowLeft") { camera.yaw -= 0.12; skyCamera.az = wrap(skyCamera.az - 5); }
    if (event.key === "ArrowRight") { camera.yaw += 0.12; skyCamera.az = wrap(skyCamera.az + 5); }
    if (event.key === "ArrowUp") { camera.pitch = clamp(camera.pitch - 0.1, -1.4, 1.4); skyCamera.alt = clamp(skyCamera.alt + 4, -8, 89); }
    if (event.key === "ArrowDown") { camera.pitch = clamp(camera.pitch + 0.1, -1.4, 1.4); skyCamera.alt = clamp(skyCamera.alt - 4, -8, 89); }
    if (["+", "=", "-"].includes(event.key)) { const factor = event.key === "-" ? 0.9 : 1.1; camera.zoom = clamp(camera.zoom * factor, 0.55, 2.3); skyCamera.fov = clamp(skyCamera.fov / factor, 16, 108); }
    schedule();
  });
  const observer = new ResizeObserver(schedule); observer.observe(canvas);
  function setStep(nextTheme, nextIndex, nextStep) {
    if (disposed) return;
    theme = nextTheme; stepIndex = nextIndex; step = nextStep ?? { scene: "earth", focus: "seasons" };
    progress = 0; slider.value = "0"; timeOffset = 0; skyKey = ""; nightPreview = false;
    manualCamera = manualTime = false; showLines = true;
    linesButton.textContent = "隐藏星群辅助线"; linesButton.setAttribute("aria-pressed", "true");
    root.dataset.theme = theme; root.dataset.focus = step.focus ?? "";
    if (starsMode() && step.focus !== "emu") findNight();
    updateControls(); defaultCamera(); schedule();
  }
  setStep(theme, 0, step);
  return {
    setStep,
    setProgress(fraction, { playing = true } = {}) {
      if (disposed || !playing || reduced.matches) return;
      const next = Math.round(clamp(fraction, 0, 1) * 120) / 120;
      if (next === progress) return;
      progress = next;
      if (!manualTime) slider.value = String(Math.round(progress * (dimMode() ? 1000 : mode() === "moon" ? 500 : 450)));
      if (!manualCamera) {
        if (starsMode()) { measureDate(); const p = starAt(getIds()[0], skyDate(), skyCity()); skyCamera.az = p.az; skyCamera.alt = clamp(p.alt, 4, 72); }
        else {
          const p = seasonal() ? vector(Astronomy.HelioVector("Earth", baseDate)) : null;
          const sun = step.focus === "night-earth" ? Astronomy.Equator("Sun", date, new Astronomy.Observer(0, 0, 0), true, true) : null;
          const nightLongitude = sun ? (sun.ra - Astronomy.SiderealTime(date)) * 15 + 180 : 0;
          camera.yaw = (p ? Math.atan2(p[2], p[0]) : sun ? (nightLongitude - 90) * radians : step.focus === "navigation" ? (-153 - 90) * radians : mode() === "earth" ? (city.lon - 90) * radians : -0.35) + progress * 0.55;
          camera.pitch = mode() === "galaxy" ? 0.12 + progress * 0.95 : seasonal() ? 0.92 : sun ? -sun.dec * radians : mode() === "earth" ? city.lat * radians : 0.64;
        }
      }
      schedule();
    },
    reset() { if (!disposed) setStep(theme, stepIndex, step); },
    dispose() {
      if (disposed) return;
      disposed = true; textureImage.onload = null; cancelAnimationFrame(raf); observer.disconnect();
      for (const [node, event, handler, config] of listeners) node.removeEventListener(event, handler, config);
      drag.clear(); root.remove();
    },
  };
}
