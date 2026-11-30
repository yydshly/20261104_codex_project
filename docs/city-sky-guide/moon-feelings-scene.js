import { surface } from "./chart.js";
import { makeSky, direction } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createObjectPainter } from "./object-stage.js";
import { planetObject, samplePlanetTexture } from "./planet-objects.js";
import { clamp, frame, world, radians, wrap } from "./perspective.js";
import { moonSample } from "./moon-cycle.js";
import { getStoryScenario } from "./story-scenarios.js";
import { renderStoryDiorama } from "./story-diorama.js";
import { libaiChoreography, libaiDuration } from "./libai-experience.js";

const tau = Math.PI * 2;
const dayMs = 86400000;
const unit = (v) => { const size = Math.hypot(...v) || 1; return v.map((n) => n / size); };
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const eq = (v) => [v.x, v.z, v.y];
const add = (a, b) => a.map((v, i) => v + b[i]);
const scale = (v, k) => v.map((n) => n * k);
const mix = (a, b, f) => a + (b - a) * f;
const mixAngle = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
const smooth = (f) => { const x = clamp(f, 0, 1); return x * x * (3 - 2 * x); };
const label = (position, text, emphasized = false, color = "#dce5f0") => ({ position, text, emphasized, color });
const line = (points, color = "#adc7df", alpha = .65, dashed = false) => ({ points, color, alpha, dashed });
const geo = (lon, lat, radius = 1) => [Math.cos(lat * radians) * Math.cos(lon * radians) * radius,
  Math.sin(lat * radians) * radius, Math.cos(lat * radians) * Math.sin(lon * radians) * radius];
const node = (tag, className, text = "") => { const element = document.createElement(tag); element.className = className; element.textContent = text; return element; };

function sphere(id, position, radius, extra = {}) {
  return { ...planetObject(id).spheres[0], id, position, radius, ...extra };
}

// EQJ is an inertial equatorial reference. The rendered Y axis points toward its north pole.
function systemAt(at) {
  const earthPosition = [-.22, 0, 0];
  const rawMoon = eq(Astronomy.GeoMoon(at));
  const rawSun = eq(Astronomy.GeoVector("Sun", at, true));
  const moonDirection = unit(rawMoon), sunDirection = unit(rawSun);
  const moonPosition = add(earthPosition, scale(moonDirection, .94));
  const sunPosition = add(earthPosition, scale(sunDirection, 2.1));
  const moonLight = unit(rawSun.map((v, i) => v - rawMoon[i]));
  const sidereal = Astronomy.SiderealTime(at) * 15 * radians;
  const earthTexture = (point) => {
    const ra = Math.atan2(point[2], point[0]) - sidereal;
    const cosLat = Math.sqrt(Math.max(0, 1 - point[1] ** 2));
    return [cosLat * Math.cos(ra), point[1], cosLat * Math.sin(ra)];
  };
  const orbit = Array.from({ length: 65 }, (_, i) => add(earthPosition,
    scale(unit(eq(Astronomy.GeoMoon(new Date(+at + (i / 64 - .5) * 29.53059 * dayMs)))), .94)));
  const model = {
    points: [],
    spheres: [sphere("earth", earthPosition, .18, { glow: 0, lightDirection: sunDirection, textureDirection: earthTexture }),
      sphere("moon", moonPosition, .078, { lightDirection: moonLight }),
      sphere("sun", sunPosition, .15)],
    lines: [line(orbit, "#9cbad8", .28, true), line([sunPosition, moonPosition], "#f5cf83", .85),
      line([earthPosition, moonPosition], "#91c7e4", .6, true)],
    labels: [label(add(earthPosition, [0, .3, 0]), "地球", true, "#a5d8f4"),
      label(add(moonPosition, [0, .18, 0]), "月球", true),
      label(add(sunPosition, [0, .25, 0]), "太阳 · 光源", true, "#ffe0a2")],
  };
  return { model, earthPosition, moonPosition, sunPosition, sunDirection,
    center: earthPosition.map((n, i) => (n + moonPosition[i] + sunPosition[i]) / 3) };
}

function modelProjection(position, camera, width, height) {
  const [cx, cy, cz] = camera.target ?? [0, 0, 0];
  const x = position[0] - cx, y = position[1] - cy, z = position[2] - cz;
  const ca = Math.cos(camera.yaw), sa = Math.sin(camera.yaw), cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
  const longitudinal = z * ca - x * sa, depth = y * sp + longitudinal * cp;
  const size = Math.min(width * 1.3, height * 1.61) * camera.zoom / Math.max(1.05, 3.25 - depth);
  return [width / 2 + (x * ca + z * sa) * size, height * (camera.centerY ?? .5) - (y * cp - longitudinal * sp) * size, size];
}

// Reserve a separate column for the Earth-view inset. During automatic guidance,
// all three bodies and their labels remain visible rather than cropping the light source.
function fitPhaseCamera(model, desired, width, height) {
  const pose = { ...desired, target: [...desired.target] };
  const box = { left: 15, right: Math.max(170, width - (width < 500 ? 132 : 174)), top: 91, bottom: height - 32 };
  const bounds = () => {
    const xs = [], ys = [];
    for (const body of model.spheres) {
      const [x, y, size] = modelProjection(body.position, pose, width, height), radius = size * body.radius;
      xs.push(x - radius - 4, x + radius + 4); ys.push(y - radius - 4, y + radius + 4);
    }
    for (const mark of model.labels) {
      const [x, y] = modelProjection(mark.position, pose, width, height), half = Math.max(20, mark.text.length * 6.5);
      xs.push(x - half, x + half); ys.push(y - 23, y + 12);
    }
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  for (let i = 0; i < 4; i++) {
    let b = bounds();
    const ratio = Math.min(1, (box.right - box.left) / (b.right - b.left), (box.bottom - box.top) / (b.bottom - b.top));
    if (ratio < 1) { pose.zoom *= ratio * .96; b = bounds(); }
    const dx = (box.left + box.right - b.left - b.right) / 2;
    const dy = (box.top + box.bottom - b.top - b.bottom) / 2;
    const size = Math.min(width * 1.3, height * 1.61) * pose.zoom / 3.25;
    const right = [Math.cos(pose.yaw), 0, Math.sin(pose.yaw)];
    const up = [Math.sin(pose.yaw) * Math.sin(pose.pitch), Math.cos(pose.pitch), -Math.cos(pose.yaw) * Math.sin(pose.pitch)];
    pose.target = pose.target.map((n, axis) => n - right[axis] * dx / size + up[axis] * dy / size);
  }
  return pose;
}

function historyModel() {
  const city = geo(119.4, 36.0, .79);
  return {
    points: [], spheres: [sphere("earth", [0, 0, 0], .78),
      { position: city, radius: .018, color: "#f1cb83", glow: .7 }],
    lines: [line([city, scale(city, 1.13)], "#f1cb83", .95)],
    labels: [label(scale(city, 1.16), "密州 · 今山东诸城", true, "#ffe0a2")],
  };
}

function write(ctx, text, x, y, color = "#edf0f5", align = "left", size = 12) {
  ctx.font = `500 ${size}px "Microsoft YaHei",sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.strokeStyle = "#08111e"; ctx.lineWidth = 4; ctx.lineJoin = "round";
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}

// This is an enlarged explanatory lunar surface, not a camera image. Its bright side
// points toward the Sun's projected direction and its lit fraction is the calculated one.
function lunarFace(ctx, buffer, x, y, radius, fraction, sunScreen = [1, 0]) {
  const size = Math.round(clamp(radius * 2, 30, 190));
  if (buffer.width !== size) buffer.width = buffer.height = size;
  const bitmap = buffer.getContext("2d"), image = bitmap.createImageData(size, size);
  const zLight = 2 * clamp(fraction, 0, 1) - 1;
  const tangent = Math.sqrt(Math.max(0, 1 - zLight * zLight));
  const faceSun = unit([sunScreen[0], sunScreen[1], 0]);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const nx = 2 * (px + .5) / size - 1, ny = 1 - 2 * (py + .5) / size;
    const square = 1 - nx * nx - ny * ny;
    if (square <= 0) continue;
    const nz = Math.sqrt(square), lighting = nx * faceSun[0] * tangent + ny * faceSun[1] * tangent + nz * zLight;
    const color = samplePlanetTexture("moon", Math.atan2(nx, nz), Math.asin(ny));
    const brightness = .055 + .945 * Math.max(0, lighting) ** .45;
    const at = (py * size + px) * 4;
    for (let c = 0; c < 3; c++) image.data[at + c] = color[c] * brightness;
    image.data[at + 3] = 255 * Math.min(1, square * size / 2);
  }
  bitmap.putImageData(image, 0, 0);
  ctx.drawImage(buffer, x - radius, y - radius, radius * 2, radius * 2);
}

export function mountMoonFeelingsScene(container, { city, plan, onInteract } = {}) {
  const root = node("div", "moon-feelings-scene");
  const viewport = node("div", "mf-scene-viewport");
  const canvas = document.createElement("canvas");
  canvas.className = "mf-scene-canvas"; canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "可拖动的月亮与地球三维画面；方向键转动，加减键缩放，Home恢复讲解视角");
  const tag = node("span", "mf-scene-tag");
  const cue = node("p", "mf-scene-cue");
  const hint = node("span", "mf-scene-hint", "拖动环视 · 双指缩放");
  const history = node("aside", "mf-history-card");
  history.innerHTML = '<span class="mf-history-kind">有据可查的经历</span><strong class="mf-history-quote">1076年 · 丙辰中秋</strong><p class="mf-history-relation">苏轼在密州任上</p><small class="mf-history-context">地理与文学意象示意，非当年天象复原。</small>';
  history.setAttribute("aria-live", "polite");
  const historyKind = history.querySelector(".mf-history-kind");
  const historyQuote = history.querySelector(".mf-history-quote");
  const historyRelation = history.querySelector(".mf-history-relation");
  const historyContext = history.querySelector(".mf-history-context");
  history.hidden = true;
  const facePanel = node("aside", "mf-phase-inset");
  const faceCanvas = document.createElement("canvas");
  faceCanvas.setAttribute("role", "img"); faceCanvas.setAttribute("aria-label", "从地球方向看到的计算月相，月面纹理为示意");
  const faceText = node("p", "mf-phase-inset-label");
  facePanel.append(faceCanvas, faceText); facePanel.hidden = true;
  viewport.append(canvas, tag, cue, hint, facePanel);
  const storyControls = node("section", "mf-story-controls");
  storyControls.setAttribute("aria-label", "参与故事情景");
  storyControls.hidden = true;
  const storyTitle = node("p", "mf-story-controls-title");
  const storyActions = node("div", "mf-story-actions");
  const storyFeedback = node("p", "mf-story-feedback"); storyFeedback.setAttribute("role", "status");
  const storyTools = node("div", "mf-story-tools");
  const storyMap = node("button", "soft-button", "对照真实地理"); storyMap.type = "button";
  const storyResume = node("button", "soft-button", "继续跟着讲解"); storyResume.type = "button";
  const storyWrite = node("button", "soft-button"); storyWrite.type = "button";
  storyTools.append(storyMap, storyResume, storyWrite);
  storyControls.append(storyTitle, storyActions, storyFeedback, storyTools);
  const readout = node("p", "mf-scene-readout"); readout.setAttribute("aria-live", "polite");
  const note = node("p", "mf-scene-note");
  root.append(viewport, storyControls, history, readout, note); container.append(root);
  const paintObject = createObjectPainter(canvas);
  const moonBuffer = document.createElement("canvas");
  const faceBuffer = document.createElement("canvas");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let at = new Date(plan?.previewAt ?? Date.now());
  let step = { scene: "sky", title: "今晚的月亮" }, progress = 0, playing = false;
  let mode = "sky", lastMode, frameId = 0, disposed = false, manual = false;
  let camera = { yaw: -.3, pitch: .45, zoom: .9 };
  let historyStartCamera, cultureStartCamera;
  let storyConfig, storyPresentation = "stage", storyView = "auto", storyResponse = "", storyAction;
  let storyInteraction = { light: 1, walk: 0 }, lastDiorama;
  const textPreview = node("div", "mf-text-preview");
  textPreview.innerHTML = '<span>李白 ·《静夜思》</span><blockquote>举头望明月，<br>低头思故乡。</blockquote><p>听一段月下的故事，让想念有个停留的地方。</p>';
  textPreview.hidden = true; viewport.append(textPreview);
  const isStorySky = (candidate = step) => ["culture", "history", "reflection"].includes(candidate?.scene)
    || Boolean(candidate?.guideRole || candidate?.returnToLife);
  let skyCamera = { az: 180, alt: 25, fov: 90 };
  let narrationMoment;
  let sky, skyKey = "", lastCue = "", lastReadout = "";
  let systemStamp, systemData, sampleStamp, sampleData;
  let pinchDistance = 0; const pointers = new Map(); const listeners = [];
  const bind = (element, name, handler, options) => { element.addEventListener(name, handler, options); listeners.push([element, name, handler, options]); };
  const formatTime = (date) => plan?.formatTime?.(date) ?? new Intl.DateTimeFormat("zh-CN", {
    timeZone: city?.timeZone ?? "Asia/Shanghai", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(date);
  const isDiorama = () => Boolean(storyConfig && !isStorySky() && storyPresentation === "stage");
  function renderStoryControls() {
    storyControls.hidden = !storyConfig || isStorySky();
    root.dataset.storyLayout = String(Boolean(storyConfig && !isStorySky()));
    root.dataset.presentation = storyPresentation;
    if (!storyConfig) return;
    storyTitle.textContent = storyConfig.title;
    storyActions.replaceChildren(...storyConfig.actions.map((action) => {
      const button = node("button", "soft-button", action.effect === "light" && storyInteraction.light < .5 ? "恢复故事里的窗灯" : action.label);
      button.type = "button"; button.dataset.storyAction = action.id;
      button.setAttribute("aria-pressed", String(storyAction === action.id));
      if (action.effect === "walk" && storyInteraction.walk >= 1) { button.disabled = true; button.textContent = "已走完这一小段路"; }
      return button;
    }));
    storyFeedback.textContent = storyResponse || "拖动看侧面，点人物或用按钮换视点。操作会暂停旁白。";
    storyMap.hidden = !storyConfig.geographic;
    storyMap.textContent = storyPresentation === "map" ? "回到故事情景" : "对照真实地理";
    storyWrite.textContent = storyConfig.reflect;
  }
  function exploreStory() {
    if (!storyConfig) return;
    onInteract?.({type: "explore", storyId: storyConfig.id});
  }
  function actInStory(id) {
    const action = storyConfig?.actions.find((item) => item.id === id);
    if (!action) return;
    exploreStory();
    storyPresentation = "stage"; storyAction = id; manual = false;
    storyView = action.view ?? storyView;
    storyInteraction.perspective = action.perspective;
    if (action.effect === "light") storyInteraction.light = storyInteraction.light < .5 ? 1 : .18;
    if (action.effect === "walk") storyInteraction.walk = Math.min(1, storyInteraction.walk + .2);
    storyResponse = action.feedback + (action.effect === "walk" ? `（已走 ${Math.round(storyInteraction.walk * 100)}%）` : "") + " 点“继续跟着讲解”可接着听。";
    renderStoryControls(); schedule();
    if (!reduced.matches) viewport.animate([{opacity: .65}, {opacity: 1}], {duration: 200});
  }
  function followStory() {
    restoreStoryView(); storyResponse = "已回到讲解视角。";
    renderStoryControls(); schedule();
    onInteract?.({type: "resume", storyId: storyConfig?.id});
  }
  function restoreStoryView() {
    manual = false; storyView = "auto"; storyPresentation = "stage";
    storyInteraction = {light: 1, walk: 0}; storyAction = undefined; storyResponse = "";
    renderStoryControls(); schedule();
  }
  bind(storyActions, "click", (event) => { const button = event.target.closest("[data-story-action]"); if (button) actInStory(button.dataset.storyAction); });
  bind(storyMap, "click", () => {
    exploreStory(); storyPresentation = storyPresentation === "stage" ? "map" : "stage"; manual = false;
    storyResponse = storyPresentation === "map" ? "地图只对照可确认的地理；原创舞台不按地理比例摆放。" : "已回到原创故事舞台，可以继续换视点。";
    renderStoryControls(); schedule();
  });
  bind(storyResume, "click", followStory);
  bind(storyWrite, "click", () => onInteract?.({type: "write", storyId: storyConfig?.id, theme: step.theme}));
  function sample() {
    if (sampleStamp !== +at) {
      sampleStamp = +at;
      sampleData = plan?.sampleAt?.(at) ?? (() => {
        const current = makeSky(at, city), moon = current.planets.find((body) => body.id === "Moon");
        return { at, ...moon, sunAlt: current.sunAlt, ...moonSample(at), direction: direction(moon.az) };
      })();
    }
    return sampleData;
  }
  function currentSystem() {
    if (systemStamp !== +at) { systemStamp = +at; systemData = systemAt(at); }
    return systemData;
  }

  function currentCue() {
    const cues = Array.isArray(step.cues) ? step.cues : [];
    const cueProgress = progress + (step.culture?.id === "libai" ? .025 / libaiDuration : 0);
    return [...cues].reverse().find((item) => (item.fraction ?? 0) <= cueProgress) ?? cues[0] ?? { label: step.title };
  }
  function shot() {
    const cues = Array.isArray(step.cues) ? step.cues : [];
    const index = Math.max(0, cues.findLastIndex((item) => (item.fraction ?? 0) <= progress));
    const active = cues[index] ?? { view: mode === "phase" ? "phase-orbit" : "moon-wide", fraction: 0 };
    return { active, previous: cues[Math.max(0, index - 1)] ?? active,
      blend: reduced.matches ? 1 : smooth((progress - (active.fraction ?? 0)) / .13) };
  }
  function cultureShot() {
    const frames = Array.isArray(step.culture?.frames) ? step.culture.frames : [];
    const cueProgress = progress + (step.culture?.id === "libai" ? .025 / libaiDuration : 0);
    const index = Math.max(0, frames.findLastIndex((item) => (item.at ?? 0) <= cueProgress));
    const active = frames[index] ?? { at: 0, focus: "moon", quote: step.quote ?? "", caption: step.title };
    const nextAt = frames[index + 1]?.at ?? 1;
    const duration = (active.at ?? 0) === 0 ? Math.min(.10, Math.max(.012, (nextAt - (active.at ?? 0)) * .8))
      : Math.min(.08, Math.max(.012, (nextAt - (active.at ?? 0)) * .8));
    return { active, previous: frames[Math.max(0, index - 1)] ?? active,
      blend: reduced.matches ? 1 : smooth((progress - (active.at ?? 0)) / duration) };
  }
  function culturePlaces() {
    return (step.culture?.places ?? []).filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lon));
  }
  function cultureMoonPosition() {
    const place = culturePlaces()[0] ?? { lon: 110, lat: 35 };
    const yaw = (place.lon - 90) * radians, pitch = place.lat * radians;
    const right = [Math.cos(yaw), 0, Math.sin(yaw)];
    const up = [Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
    return add(scale(right, 1.40), scale(up, .20));
  }
  function wrappedText(ctx, text, maxWidth) {
    const lines = []; let current = "";
    for (const character of String(text ?? "")) {
      if (character === "\n" || current && ctx.measureText(current + character).width > maxWidth) {
        lines.push(current); current = character === "\n" ? "" : character;
      } else current += character;
    }
    if (current) lines.push(current);
    return lines.slice(0, 2);
  }
  function culturePose(beat) {
    const places = culturePlaces(), compact = canvas.clientWidth < 500;
    if (places.length) {
      const place = places[beat.placeIndex ?? 0] ?? places[0];
      const lon = beat.focus === "relationship" ? places.reduce((sum, item) => sum + item.lon, 0) / places.length : place.lon;
      const lat = beat.focus === "relationship" ? places.reduce((sum, item) => sum + item.lat, 0) / places.length : place.lat;
      if (beat.focus === "moon") return { yaw: (lon - 90) * radians, pitch: lat * radians,
        zoom: compact ? .60 : .70, target: scale(cultureMoonPosition(), .22), centerY: compact ? .35 : .37 };
      return { yaw: (lon - 90) * radians, pitch: lat * radians,
        zoom: beat.focus === "place" ? (compact ? .94 : 1.04) : compact ? .80 : .90,
        target: [0, 0, 0], centerY: compact ? .35 : .37 };
    }
    const close = beat.focus === "moon", returning = beat.focus === "return";
    if (step.culture?.type === "myth") return {
      yaw: close ? -.18 : returning ? .18 : -.38,
      pitch: close ? .16 : .27,
      zoom: compact ? (close ? 1.04 : .85) : close ? 1.16 : .97,
      target: close ? [.31, .05, 0] : returning ? [-.12, -.01, 0] : [.06, .01, 0],
      centerY: compact ? .35 : .37,
    };
    if (step.culture?.visual === "lonely-poem") return {
      yaw: close ? -.06 : returning ? .18 : -.48, pitch: close ? .21 : .31,
      zoom: compact ? (close ? 1.06 : .80) : close ? 1.16 : .91,
      target: close ? [.36, .08, 0] : returning ? [-.18, -.01, 0] : [.07, 0, 0],
      centerY: compact ? .35 : .37,
    };
    return { yaw: close ? -.20 : returning ? .17 : -.43, pitch: close ? .18 : .32,
      zoom: compact ? (close ? 1.06 : .88) : close ? 1.16 : .98,
      target: close ? [.29, .04, 0] : returning ? [-.10, 0, 0] : [.07, 0, 0],
      centerY: compact ? .35 : .37 };
  }
  function preset() {
    const current = sample(), { active, previous, blend } = shot();
    if (mode === "sky" || mode === "reflection") {
      const targetAlt = current.alt >= 0 ? current.alt : Math.max(-38, current.alt);
      const pose = (beat) => {
        const tight = /close|surface|face|near/.test(String(beat.view ?? ""));
        return { az: current.az, alt: tight ? clamp(targetAlt, -45, 85) : clamp(targetAlt * .43, -24, 35),
          fov: tight ? 27 : mode === "reflection" ? 76 : clamp(Math.abs(targetAlt) * 1.35 + 44, 78, 112) };
      };
      const from = pose(previous), to = pose(active);
      skyCamera = { az: current.az, alt: mix(from.alt, to.alt, blend), fov: mix(from.fov, to.fov, blend) };
      if (mode !== "reflection" && (active.fraction ?? 0) === 0 && !reduced.matches)
        skyCamera.az = wrap(current.az - (1 - smooth(progress / .24)) * 12);
    } else if (mode === "phase") {
      const system = currentSystem(), wideZoom = canvas.clientWidth < 500 ? .73 : .88;
      // Face a partly sunlit hemisphere from outside the Earth–Moon system. The
      // inset remains the separate view from Earth, so a dark backside is never
      // mistaken for tonight's bright visible lunar face.
      const sun = system.sunDirection;
      const north = unit([0, 1, 0].map((n, i) => n - sun[1] * sun[i]));
      const east = unit(cross(sun, north));
      const viewer = unit(sun.map((n, i) => .5 * n + .75 * north[i] - .38 * east[i]));
      const yaw = Math.atan2(-viewer[0], viewer[2]), pitch = Math.asin(viewer[1]);
      const pose = (beat) => {
        const view = String(beat.view ?? "phase-orbit");
        const target = view === "phase-moon" ? system.moonPosition.map((n, i) => mix(system.center[i], n, .38))
          : view === "phase-earth" ? system.earthPosition.map((n, i) => mix(system.center[i], n, .3)) : system.center;
        return { yaw: yaw + (view === "phase-earth" ? .06 : 0), pitch: pitch + (view === "phase-moon" ? -.04 : 0),
          zoom: wideZoom * (view === "phase-orbit" ? 1 : 1.15), target };
      };
      let from = pose(previous), to = pose(active);
      if ((active.fraction ?? 0) === 0) {
        from = { yaw, pitch, zoom: wideZoom * 1.28, target: system.center };
      }
      camera = { yaw: mix(from.yaw, to.yaw, blend), pitch: mix(from.pitch, to.pitch, blend), zoom: mix(from.zoom, to.zoom, blend),
        target: from.target.map((n, i) => mix(n, to.target[i], blend)) };
      camera = fitPhaseCamera(system.model, camera, canvas.clientWidth, canvas.clientHeight);
    } else if (mode === "culture") {
      const { active, previous, blend } = cultureShot();
      let from = culturePose(previous), to = culturePose(active);
      if ((active.at ?? 0) === 0 && !reduced.matches) from = cultureStartCamera ?? (culturePlaces().length
        ? { ...to, yaw: (city.lon - 90) * radians, pitch: city.lat * radians, zoom: to.zoom * .91 }
        : { ...to, yaw: to.yaw - .18, zoom: to.zoom * .91 });
      camera = { yaw: mixAngle(from.yaw, to.yaw, blend), pitch: mix(from.pitch, to.pitch, blend),
        zoom: mix(from.zoom, to.zoom, blend), target: from.target.map((n, i) => mix(n, to.target[i], blend)),
        centerY: to.centerY };
    } else {
      const baseYaw = (119.4 - 90) * radians, basePitch = 36 * radians;
      const compact = canvas.clientWidth < 500;
      const pose = (beat) => {
        const view = String(beat.view ?? "history-mizhou");
        if (view === "history-preface") return { yaw: baseYaw + .015, pitch: basePitch + .025, zoom: compact ? .85 : .94 };
        if (view === "history-distance") return { yaw: baseYaw - .11, pitch: basePitch + .07, zoom: compact ? .73 : .81 };
        if (view === "history-wish") return { yaw: baseYaw + .10, pitch: basePitch + .03, zoom: compact ? .70 : .77 };
        return { yaw: baseYaw, pitch: basePitch, zoom: compact ? .82 : .91 };
      };
      let from = pose(previous), to = pose(active);
      if ((active.fraction ?? 0) === 0) from = historyStartCamera ?? {
        yaw: (city.lon - 90) * radians, pitch: city.lat * radians, zoom: compact ? .82 : .91,
      };
      camera = { yaw: mix(from.yaw, to.yaw, blend), pitch: mix(from.pitch, to.pitch, blend),
        zoom: mix(from.zoom, to.zoom, blend), target: [0, 0, 0], centerY: compact ? .37 : .40 };
    }
  }

  function updateText(value, typeNote) {
    if (value !== lastReadout) { readout.textContent = value; lastReadout = value; }
    note.textContent = typeNote;
    const beat = currentCue(), text = beat.label ?? step.title ?? "";
    if (text !== lastCue) { cue.textContent = text; lastCue = text; }
  }

  function paintSky() {
    const key = Math.floor(+at / 30000);
    if (key !== skyKey) { sky = makeSky(at, city); skyKey = key; }
    const current = sample();
    const display = { ...sky, visible: sky.visible.filter((body) => body.id !== "Moon") };
    const layers = { lines: false, names: false, grids: false, terrain: false, compass: true, localHorizon: true,
      horizon: current.az, horizonProgress: 1, horizonLabel: true };
    const daylight = clamp((sky.sunAlt + 12) / 18, 0, 1);
    drawSky(canvas, display, null, layers, skyCamera, () => {
      const ctx = canvas.getContext("2d"), w = canvas.clientWidth, h = canvas.clientHeight;
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, daylight > .5 ? "#254467" : "#07101f");
      gradient.addColorStop(1, daylight > .5 ? "#758d9f" : "#23314a");
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
    });
    const ctx = canvas.getContext("2d"), w = canvas.clientWidth, h = canvas.clientHeight;
    const view = frame(skyCamera, w, h), moonDirection = world(current.az, current.alt);
    const moonPoint = view.project(moonDirection), horizonPoint = view.project(world(current.az, 0));
    if (horizonPoint) {
      ctx.strokeStyle = "#ecd29a90"; ctx.setLineDash([3, 5]); ctx.lineWidth = 1;
      if (moonPoint) { ctx.beginPath(); ctx.moveTo(...horizonPoint); ctx.lineTo(...moonPoint); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    if (moonPoint && current.alt >= 0 && moonPoint[0] >= -25 && moonPoint[0] <= w + 25 && moonPoint[1] >= -25 && moonPoint[1] <= h + 25) {
      const moonRadius = clamp(15 + (112 - skyCamera.fov) * .4, 15, Math.min(65, w * .16));
      const sunDirection = world(sky.sun.az, sky.sun.alt);
      const tangent = sunDirection.map((n, i) => n - dot(sunDirection, moonDirection) * moonDirection[i]);
      const centerDepth = dot(moonDirection, view.forward), derivDepth = dot(tangent, view.forward);
      const sx = dot(tangent, view.right) * centerDepth - dot(moonDirection, view.right) * derivDepth;
      const sy = dot(tangent, view.up) * centerDepth - dot(moonDirection, view.up) * derivDepth;
      lunarFace(ctx, moonBuffer, moonPoint[0], moonPoint[1], moonRadius, current.fraction, [sx, sy]);
      ctx.strokeStyle = "#f2d59b85"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(...moonPoint, moonRadius + 6, 0, tau); ctx.stroke();
      const textY = clamp(moonPoint[1] + moonRadius + 23, 64, h - 30);
      write(ctx, "月球", clamp(moonPoint[0], 35, w - 35), textY, "#ffe2ac", "center", 14);
    } else if (current.alt < 0) {
      const x = clamp(moonPoint?.[0] ?? w / 2, 60, w - 60), y = clamp(moonPoint?.[1] ?? h * .79, h * .55, h - 76);
      ctx.strokeStyle = "#a5b3c8"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, 11, 0, tau); ctx.stroke(); ctx.setLineDash([]);
      write(ctx, "月球在地平线下", x, y + 27, "#c9d5e6", "center", 12);
      write(ctx, "此刻不能从这里看见", x, y + 46, "#aabbd0", "center", 11);
    }
    tag.textContent = `${String(step.kind ?? "").includes("情境创作") ? "情境创作 · " : /your-words/.test(String(step.id ?? "")) || step.returnToLife ? "回到今晚 · " : step.guideRole === "intro" ? "本组开场 · " : ""}${city.name} · ${formatTime(at)}`;
    const visibility = current.alt < 0 ? "在地平线下" : current.alt < 5 ? "贴近地平线，容易被遮挡" : current.sunAlt > -6 ? "仍有日光或暮光" : "几何位置可观测";
    const description = `${current.name ?? current.phaseName} · 亮面 ${(current.fraction * 100).toFixed(1)}% · ${direction(current.az)} ${current.az.toFixed(0)}° · 仰角 ${current.alt.toFixed(1)}° · ${visibility}`;
    updateText(description, "星位与月相按所示地点、时刻计算。月球角尺寸已放大，月面纹理为示意，非相机实拍；地平线是几何参考，未计入当地云层、楼房和地形遮挡。");
    canvas.dataset.mode = mode; canvas.dataset.moonAlt = current.alt.toFixed(3); canvas.dataset.moonAz = current.az.toFixed(3);
    canvas.dataset.visibleMoon = String(current.alt >= 0); canvas.dataset.date = at.toISOString();
  }

  function paintPhase() {
    const current = sample(), system = currentSystem();
    paintObject(system.model, camera);
    const face = surface(faceCanvas);
    if (face) {
      const radius = Math.min(face.width * .33, face.height * .42);
      const orientation = current.phase >= 180 ? [-1, 0] : [1, 0];
      lunarFace(face.ctx, faceBuffer, face.width / 2, face.height / 2, radius, current.fraction, orientation);
    }
    faceText.textContent = `${current.name ?? current.phaseName} · 亮面 ${(current.fraction * 100).toFixed(1)}%`;
    tag.textContent = "外部视角 · 太阳、地球与月球";
    updateText("主画面从外部看日地月；右上小窗从地球方向看月相。太阳照亮月球的一半。",
      `${+at > +plan.nightEnd ? "月相成因演示：正在按真实轨道推进一个月，并非今晚时刻。" : "回到所示今晚的月相。"}${city.name} · ${formatTime(at)}。位置与照明方向按天文数据计算；日地距离、地月距离和球体大小分别缩放。右上月面为正立月相示意，不是当前地平坐标中的精确月面朝向。`);
    canvas.dataset.mode = mode; canvas.dataset.date = at.toISOString();
  }

  function paintHistory(draw = true) {
    if (draw) paintObject(historyModel(), camera);
    tag.textContent = "1076年 · 密州 · 有据可查的经历";
    const focus = currentCue().focus;
    const wishing = /wish/.test(String(step.id ?? ""));
    let kind = "有据可查的经历", quote = "1076年 · 丙辰中秋", relation = "密州 · 今山东诸城一带";
    let context = "苏轼《水调歌头》· 地理示意，非当年天象复原";
    if (["preface", "brothers"].includes(focus)) {
      kind = "原作摘句 · 《水调歌头》"; quote = "兼怀子由";
      relation = "苏轼（兄） ↔ 苏辙（弟，字子由）";
      context = "“子由”是弟弟苏辙；只标示密州，不推定弟弟当晚的位置。";
    } else if (wishing && focus === "separation") {
      kind = "原作摘句 · 《水调歌头》"; quote = "不应有恨，\n何事长向别时圆？";
      relation = "苏轼（兄） ↔ 苏辙（弟，字子由）";
      context = "原作中的疑问与不舍";
    } else if (wishing && focus === "change") {
      kind = "原作摘句 · 《水调歌头》"; quote = "人有悲欢离合，\n月有阴晴圆缺。";
      relation = "从不能团聚，理解人生的聚散";
      context = "1076年 · 密州 · 对原作的文学理解";
    } else if (wishing && ["wish", "care"].includes(focus)) {
      kind = "原作摘句 · 《水调歌头》"; quote = "但愿人长久，\n千里共婵娟。";
      relation = "苏轼（兄） ↔ 苏辙（弟，字子由）";
      context = "把对远方亲人的牵挂，化作平安长久的祝愿";
    }
    for (const [element, value] of [[historyKind, kind], [historyQuote, quote], [historyRelation, relation], [historyContext, context]])
      if (element.textContent !== value) element.textContent = value;
    history.dataset.focus = focus ?? "year";
    updateText(wishing ? "从离别的疑问，到愿亲人平安的祝愿。" : "苏轼身在密州，词序写着“兼怀子由”；子由是弟弟苏辙。",
      "地球模型只标示密州的大致地理位置；未复原1076年中秋的天气、月亮方位或苏辙当晚所在地点。文学意象与真实经历分开呈现。");
    canvas.dataset.mode = mode; delete canvas.dataset.date;
  }

  function cultureModel() {
    const places = culturePlaces(), { active } = cultureShot();
    if (places.length) {
      const anchors = places.map((place) => geo(place.lon, place.lat, .80));
      const lines = anchors.map((point) => line([point, scale(point, 1.04)], "#f2d59b", .9));
      if (anchors.length > 1 && active.focus === "relationship") {
        for (let i = 1; i < anchors.length; i++) {
          const arc = Array.from({ length: 40 }, (_, j) => {
            const f = j / 39, blended = anchors[0].map((n, axis) => mix(n, anchors[i][axis], f));
            return scale(unit(blended), .81 + .13 * Math.sin(f * Math.PI));
          });
          lines.push(line(arc, "#edc58b", .85, true));
        }
      }
      const hasLiteraryMoon = (step.culture?.frames ?? []).some((beat) => beat.focus === "moon");
      const moon = cultureMoonPosition();
      return { points: [], spheres: [sphere("earth", [0, 0, 0], .78),
        ...anchors.map((position, i) => ({ position, radius: i === (active.placeIndex ?? 0) ? .022 : .016,
          color: i ? "#b0cce8" : "#f2d59b", glow: .65 })),
        ...(hasLiteraryMoon ? [sphere("moon", moon, .17, { lightDirection: unit([-.45, .38, 1]) })] : [])], lines,
        labels: hasLiteraryMoon && active.focus === "moon" ? [label(add(moon, [0, .28, 0]), "歌里的月亮 · 意象", true, "#ecd3a2")] : [] };

    }
    // Literary imagery is deliberately separate from the calculated Moon used
    // in the observation and phase lessons. It does not reconstruct an old sky.
    const earth = [-.54, -.06, 0], moon = [.83, .23, .02];
    const legend = step.culture?.type === "legend", myth = step.culture?.type === "myth";
    const bedtime = step.culture?.visual === "bedtime-poem", lonely = step.culture?.visual === "lonely-poem";
    if (myth) {
      // These are narrative symbols, not a reconstruction of a person or lunar
      // motion. The selected ancient source establishes love and a choice of
      // sleep, not a nightly visit or a physical route from the Moon.
      const person = add(earth, [.10, .30, .27]);
      const connected = active.focus === "relationship";
      const relation = connected ? [line(Array.from({ length: 36 }, (_, i) => {
        const f = i / 35;
        return person.map((n, axis) => mix(n, moon[axis], f) + (axis === 1 ? .11 * Math.sin(Math.PI * f) : 0));
      }), "#d7bfec", .78, true)] : [];
      return { points: [], spheres: [sphere("earth", earth, .40),
        sphere("moon", moon, .22, { lightDirection: unit([-.45, .38, 1]) }),
        { position: person, radius: .027, color: "#d3b5e6", glow: .7 }],
        lines: relation,
        labels: [label(add(earth, [0, .51, 0]), "人间 · 恩底弥翁", true, "#cebce6"),
          label(add(moon, [0, .34, 0]), "塞勒涅 · 月亮人格化", true, "#ecd3a2")] };
    }
    const earthLabel = legend ? "人间 · 物语意象" : bedtime ? "人间的夜晚 · 诗意场景" : lonely ? "相隔的生活 · 诗意意象" : "生活所在的地球";
    const moonLabel = legend ? "月亮 · 物语中的远方" : lonely ? "月亮的独行 · 诗中拟人" : bedtime ? "月亮 · 西方诗歌意象" : "明月 · 文学意象";
    return { points: [], spheres: [sphere("earth", earth, .40),
      sphere("moon", moon, .22, { lightDirection: unit([-.45, .38, 1]) })],
      lines: active.focus === "relationship" ? [line([earth, moon], "#c2b1dc", .6, true)] : [],
      labels: [label(add(earth, [0, .51, 0]), earthLabel, true, bedtime ? "#ead4b3" : "#add5ef"),
        label(add(moon, [0, .34, 0]), moonLabel, true, "#ecd3a2")] };
  }

  function paintCulture() {
    const culture = step.culture ?? {}, { active } = cultureShot(), places = culturePlaces();
    const model = cultureModel();
    // Keep literary labels below the fixed tag/cue band and above the quote
    // card. The generic painter cannot know those HTML overlay bounds.
    const literaryLabels = model.labels ?? [];
    const view = paintObject({ ...model, labels: [] }, camera), compact = canvas.clientWidth < 500;
    if (view && literaryLabels.length) {
      const { ctx, width, height } = view;
      const cardTop = history.parentElement === viewport ? history.offsetTop : height;
      const labelBottom = Math.max(108, cardTop - 14);
      for (const mark of literaryLabels) {
        const [px, py] = view.project(mark.position);
        const size = compact ? 11 : 12;
        ctx.font = `500 ${size}px "Microsoft YaHei",sans-serif`;
        const lines = wrappedText(ctx, mark.text, compact ? width * .44 : width * .38);
        const half = Math.max(...lines.map((text) => ctx.measureText(text).width)) / 2 + 6;
        const x = clamp(px, half, width - half), y = clamp(py - 12, 94, Math.max(94, labelBottom - (lines.length - 1) * 15));
        lines.forEach((text, i) => write(ctx, text, x, y + i * 15, mark.color, "center", size));
      }
    }
    const types = { history: "有据可查的经历", poem: "诗歌与文学理解", legend: "古典物语 · 非史实", myth: "希腊神话 · 非史实" };
    tag.textContent = `${culture.theme ?? "月亮与挂念"} · ${types[culture.type] ?? step.kind ?? "文学意象"}`;
    if (view && places.length) {
      const { ctx, width, height } = view;
      const viewer = [-Math.sin(camera.yaw) * Math.cos(camera.pitch), Math.sin(camera.pitch), Math.cos(camera.yaw) * Math.cos(camera.pitch)];
      for (const [i, place] of places.entries()) {
        const point = geo(place.lon, place.lat, .805);
        if (dot(unit(point), viewer) <= .05) continue;
        const [x, y] = view.project(point), right = i % 2 === 1;
        const tx = right ? width - 18 : 18, ty = clamp(height * (right ? .47 : .28), 100, height - 165);
        ctx.strokeStyle = i === (active.placeIndex ?? 0) || active.focus === "relationship" ? "#f2d59b" : "#9fb8d0";
        ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(right ? tx - 10 : tx + 10, ty + 7); ctx.stroke();
        ctx.fillStyle = "#f2d59b"; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, tau); ctx.fill();
        const nameSize = compact ? 12 : 13, roleSize = compact ? 10 : 11, maxWidth = width * .43;
        ctx.font = `500 ${nameSize}px "Microsoft YaHei",sans-serif`;
        const names = wrappedText(ctx, place.name, maxWidth);
        names.forEach((text, lineIndex) => write(ctx, text, tx, ty + lineIndex * 17, "#ffe0ab", right ? "right" : "left", nameSize));
        ctx.font = `500 ${roleSize}px "Microsoft YaHei",sans-serif`;
        const roles = wrappedText(ctx, place.role, maxWidth);
        roles.forEach((text, lineIndex) => write(ctx, text, tx, ty + names.length * 17 + lineIndex * 14, "#c3d2e4", right ? "right" : "left", roleSize));
      }
    }
    updateCultureDetails();
  }

  function updateCultureDetails() {
    const culture = step.culture ?? {}, { active } = cultureShot(), places = culturePlaces();
    const types = { history: "有据可查的经历", poem: "诗歌与文学理解", legend: "古典物语 · 非史实", myth: "希腊神话 · 非史实" };
    tag.textContent = `${culture.theme ?? "月亮与挂念"} · ${types[culture.type] ?? step.kind ?? "文学意象"}`;
    const quote = active.quote ?? step.quote ?? culture.work ?? step.title;
    const caption = active.caption ?? culture.title ?? step.title;
    for (const [element, value] of [[historyKind, [active.kind, culture.author, culture.work, culture.period].filter(Boolean).join(" · ")],
      [historyQuote, quote], [historyRelation, caption], [historyContext, culture.type === "myth" ? "神话人物与关系意象，非真实月球、轨道或历史现场。" : culture.type === "legend" ? "物语情节与意象演示，不是真实发生的历史。" : places.length ? "地点与人物关系示意；不复原当夜月位与天气。" : "文学意象示意；不推定写作地点或当夜月相。"]])
      if (element.textContent !== value) element.textContent = value;
    history.dataset.focus = active.focus ?? "moon";
    history.dataset.culture = culture.id ?? step.id ?? "";
    if (places.length && active.focus === "moon") historyContext.textContent = "地月为文学意象，大小与距离不按比例；非作歌当夜天象。";
    updateText(caption + (culture.type === "myth" ? " · 紫色点代表神话人物恩底弥翁，虚线只表示人物关系。" : ""),
      culture.disclaimer ?? (places.length ? "地点为现代城市或历史区域参考点，连线表示文学中的人物关系，非行程或同时可见月亮的保证。" : "地球、月球为文学意象；球体大小与距离不按比例，不代表作品写作当晚的真实天象。"));
    canvas.dataset.mode = mode; canvas.dataset.culture = culture.id ?? step.id ?? "";
    canvas.dataset.cultureFrame = String(active.at ?? 0); canvas.dataset.cultureType = culture.type ?? "poem";
    delete canvas.dataset.date;
  }

  function paintStorySky() {
    canvas.style.visibility = "visible"; textPreview.hidden = true;
    root.dataset.textStory = "false"; root.dataset.spokenStory = "true";
    if (!manual) {
      const current = sample();
      skyCamera = {az: current.az, alt: clamp(current.alt >= 0 ? current.alt * .65 : current.alt, -38, 70), fov: 88};
    }
    paintSky(); history.hidden = true; facePanel.hidden = true; storyControls.hidden = true;
    tag.textContent = `${city.name} · ${formatTime(at)} · 今晚星图`;
    const boundary = ({history:"历史背景与文学解读", poem:"原诗与原创解读", legend:"古典故事 · 非史实", myth:"神话 · 非史实"})[step.culture?.type]
      ?? (step.guideRole || step.returnToLife ? "原创生活引导" : step.kind ?? "原创讲述");
    const storyTitle = step.culture?.author ? `${step.culture.author} · ${step.culture.work ?? "月亮故事"}` : step.title;
    cue.textContent = step.continuousNarration && narrationMoment?.label ? narrationMoment.label : `${storyTitle} · ${boundary}`;
    canvas.setAttribute("aria-label", "所选城市与时刻的计算星空，可拖动环视。字幕与故事讲述不影响星空操作；画面不是历史当夜的复原。");
    canvas.dataset.mode = "sky"; canvas.dataset.presentation = "ambient-sky";
    canvas.dataset.storyId = step.culture?.id ?? step.id ?? "";
    canvas.dataset.storyBoundary = boundary;
    canvas.dataset.storyBeat = narrationMoment?.beat ?? "";
    delete canvas.dataset.cultureFrame;
  }

  function paintDiorama() {
    if (mode === "history") paintHistory(false);
    else updateCultureDetails();
    const focus = mode === "history" ? currentCue().focus : cultureShot().active.focus;
    lastDiorama = renderStoryDiorama(canvas, {id: storyConfig.id, progress, focus, view: storyView,
      camera, manual, reducedMotion: reduced.matches, interaction: storyInteraction,
      choreography: storyConfig.id === "libai" ? libaiChoreography(progress) : undefined});
    if (lastDiorama?.camera) camera = { ...lastDiorama.camera };
    tag.textContent = (step.culture?.type === "myth" ? "希腊神话 · 非史实" : step.culture?.type === "legend" ? "古典虚构" : storyConfig.id === "dufu" ? "诗中悬想" : "文学意象") + " · 原创情景演绎";
    updateText(lastDiorama?.description ?? storyConfig.title, storyConfig.boundary + "。人物、建筑与光线为原创视觉意象，不是历史现场复原。");
    canvas.dataset.mode = "story"; canvas.dataset.storyId = storyConfig.id;
    canvas.dataset.storyView = storyView; canvas.dataset.storyLight = String(storyInteraction.light);
    canvas.dataset.storyWalk = String(storyInteraction.walk); canvas.dataset.presentation = "stage";
    canvas.setAttribute("aria-label", storyConfig.title + "，可拖动的立体故事情景；点击人物或下方按钮探索，继续讲解会恢复镜头。");
  }

  function paint() {
    frameId = 0;
    if (disposed || !canvas.clientWidth || !canvas.clientHeight) return;
    if (!isStorySky()) {
      canvas.style.visibility = "visible"; textPreview.hidden = true; root.dataset.textStory = "false"; root.dataset.spokenStory = "false";
      delete canvas.dataset.storyId; delete canvas.dataset.storyBoundary;
    }
    if (isStorySky()) { paintStorySky(); return; }
    if (!manual && !isDiorama()) preset();
    facePanel.hidden = mode !== "phase";
    history.hidden = mode !== "history" && mode !== "culture";
    if (!isDiorama()) {
      canvas.dataset.presentation = storyConfig ? "map" : mode;
      canvas.setAttribute("aria-label", storyConfig ? storyConfig.title + "的地理位置与人物关系对照，可拖动查看；这不是故事当夜的天空。" : "可拖动的月亮与地球三维画面；方向键转动，加减键缩放，Home恢复讲解视角");
    }
    if (isDiorama()) paintDiorama();
    else if (mode === "phase") paintPhase();
    else if (mode === "history") paintHistory();
    else if (mode === "culture") paintCulture();
    else paintSky();
  }
  function schedule() { if (!disposed && !frameId) frameId = requestAnimationFrame(paint); }
  function show(next, { progress: initial = 0, playing: active = false } = {}) {
    if (disposed) return;
    const previousStepId = step.id;
    const preserveSkyView = manual && isStorySky() && isStorySky(next ?? step);
    historyStartCamera = mode === "history" ? { ...camera } : undefined;
    cultureStartCamera = ["culture", "history"].includes(mode) ? { ...camera, target: [...(camera.target ?? [0, 0, 0])] } : undefined;
    step = next ?? step; progress = clamp(initial, 0, 1); playing = active; narrationMoment = undefined;
    mode = ["sky", "phase", "history", "reflection", "culture"].includes(step.scene) ? step.scene : "sky";
    storyConfig = getStoryScenario(step); storyPresentation = "stage"; storyView = "auto";
    storyInteraction = {light: 1, walk: 0}; storyAction = undefined; storyResponse = ""; lastDiorama = undefined;
    renderStoryControls();
    canvas.setAttribute("aria-label", "可拖动的月亮与地球三维画面；方向键转动，加减键缩放，Home恢复讲解视角");
    manual = preserveSkyView; lastCue = ""; skyKey = "";
    if (!isStorySky() && lastMode && (mode !== lastMode || mode === "culture" && previousStepId !== step.id) && !reduced.matches) viewport.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 440, easing: "ease-out" });
    lastMode = mode; root.dataset.scene = mode; schedule();
  }

  bind(canvas, "pointerdown", (event) => {
    if (event.button !== 0 || pointers.size >= 2) return;
    if (isDiorama() && lastDiorama?.camera && !manual) camera = {...lastDiorama.camera};
    if (storyConfig && !isStorySky()) { exploreStory(); storyResponse = "正在自己看。拖动可看侧面；点“继续跟着讲解”接着听。"; renderStoryControls(); }
    manual = true;
    canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, tapCandidate: true });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
      for (const pointer of pointers.values()) pointer.tapCandidate = false;
    }
  });
  bind(canvas, "pointermove", (event) => {
    const previous = pointers.get(event.pointerId); if (!previous) return;
    const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
    pointers.set(event.pointerId, { ...previous, x: event.clientX, y: event.clientY,
      tapCandidate: previous.tapCandidate && Math.hypot(event.clientX - previous.startX, event.clientY - previous.startY) < 7 });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], next = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 1 && next > 1) { const k = next / pinchDistance; camera.zoom = clamp(camera.zoom * k, .45, 3.2); skyCamera.fov = clamp(skyCamera.fov / k, 16, 120); }
      pinchDistance = next;
    } else if (mode === "sky" || mode === "reflection" || isStorySky()) {
      skyCamera.az = wrap(skyCamera.az - dx * .16); skyCamera.alt = clamp(skyCamera.alt + dy * .14, -50, 89);
    } else { camera.yaw += dx * .009; camera.pitch = clamp(camera.pitch + dy * .009, -1.4, 1.4); }
    schedule();
  });
  const release = (event) => {
    const former = pointers.get(event.pointerId);
    if (event.type === "pointerup" && isDiorama() && former?.tapCandidate && Math.hypot(event.clientX - former.startX, event.clientY - former.startY) < 7) {
      const rect = canvas.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
      const hit = lastDiorama?.hitRegions?.filter((item) => Math.hypot(x - item.x, y - item.y) <= (item.radius ?? 20))
        .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))[0];
      const action = hit && storyConfig.actions.find((item) => item.hits?.includes(hit.id));
      if (action) actInStory(action.id);
    }
    pointers.delete(event.pointerId); pinchDistance = 0;
  };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) bind(canvas, event, release);
  bind(canvas, "wheel", (event) => {
    if (document.activeElement !== canvas) return;
    if (isDiorama() && lastDiorama?.camera && !manual) camera = {...lastDiorama.camera};
    if (storyConfig && !isStorySky()) exploreStory();
    event.preventDefault(); manual = true;
    const k = Math.exp(-Math.sign(event.deltaY) * .1);
    camera.zoom = clamp(camera.zoom * k, .45, 3.2); skyCamera.fov = clamp(skyCamera.fov / k, 16, 120); schedule();
  }, { passive: false });
  bind(canvas, "keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "Home"].includes(event.key)) return;
    if (isDiorama() && lastDiorama?.camera && !manual) camera = {...lastDiorama.camera};
    if (storyConfig && !isStorySky()) exploreStory();
    event.preventDefault(); manual = true;
    if (event.key === "Home") { if (storyConfig) restoreStoryView(); else manual = false; }
    if (event.key === "ArrowLeft") { camera.yaw -= .12; skyCamera.az = wrap(skyCamera.az - 5); }
    if (event.key === "ArrowRight") { camera.yaw += .12; skyCamera.az = wrap(skyCamera.az + 5); }
    if (event.key === "ArrowUp") { camera.pitch = clamp(camera.pitch - .1, -1.4, 1.4); skyCamera.alt = clamp(skyCamera.alt + 4, -50, 89); }
    if (event.key === "ArrowDown") { camera.pitch = clamp(camera.pitch + .1, -1.4, 1.4); skyCamera.alt = clamp(skyCamera.alt - 4, -50, 89); }
    if (["+", "=", "-"].includes(event.key)) { const k = event.key === "-" ? .9 : 1.1; camera.zoom = clamp(camera.zoom * k, .45, 3.2); skyCamera.fov = clamp(skyCamera.fov / k, 16, 120); }
    schedule();
  });
  const resize = new ResizeObserver(schedule); resize.observe(canvas); resize.observe(faceCanvas);
  const onReducedMotion = () => schedule(); reduced.addEventListener("change", onReducedMotion);
  show(step);
  return {
    show,
    readyFor() { return Promise.resolve(); },
    beginExplore() { if (storyConfig && !isStorySky()) exploreStory(); },
    setNarrationMoment(moment) {
      if (disposed || narrationMoment?.beat === moment?.beat && narrationMoment?.label === moment?.label) return;
      narrationMoment = moment ? {beat:moment.beat, label:moment.label} : undefined;
      schedule();
    },
    setProgress(value, { playing: active = false } = {}) {
      if (disposed) return;
      const next = isStorySky() ? clamp(value, 0, 1) : Math.round(clamp(value, 0, 1) * 240) / 240;
      if (progress === next && playing === active) return;
      progress = next; playing = active; schedule();
    },
    setObservation(value) {
      const next = new Date(value);
      if (disposed || !Number.isFinite(+next)) return;
      if (+next === +at) return;
      at = next; skyKey = ""; schedule();
    },
    reset() { if (!disposed) restoreStoryView(); },
    dispose() {
      if (disposed) return;
      disposed = true; cancelAnimationFrame(frameId); resize.disconnect(); pointers.clear();
      reduced.removeEventListener("change", onReducedMotion);
      for (const [element, event, handler, options] of listeners) element.removeEventListener(event, handler, options);
      root.remove();
    },
  };
}
