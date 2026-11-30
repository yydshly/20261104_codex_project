import { constellationsById, constellationPattern, withConstellation } from "./constellation-view.js";
import { stellarLearningObjects } from "./data/stellar-learning-objects.js";
import { galaxyObject } from "./galaxy-objects.js";
import { setupLook } from "./look-controls.js";
import { createObjectPainter } from "./object-stage.js";
import { frame, radians, world } from "./perspective.js";
import { direction, equatorialView, formatHour, instant, makeSky, starAt } from "./sky.js";
import { createBackdrop } from "./sky-backdrop.js";
import { drawSky } from "./sky-view.js";

const orionBelt = [25930, 26311, 26727];
const betelgeuse = 27989;
const orionNebula = stellarLearningObjects.find(({ id }) => id === "m42");
const noop = () => {};

const galaxyCues = {
  "galaxy-overview": { az: 317, alt: 68, fov: 55, note: "从上方看，银河系的旋臂分布在银盘里。" },
  "galaxy-center": { az: 323, alt: 73, fov: 46, focus: "银心", note: "金色圆圈标出银心，四周是中央隆起。" },
  "galaxy-sun": { az: 346, alt: 66, fov: 47, focus: "太阳系", note: "金色圆圈标出太阳系，它在银盘偏外的一带。" },
  "galaxy-disk": { az: 350, alt: 7, fov: 59, note: "侧面看时，旋臂所在的银盘变成一条窄带。" },
  "galaxy-sightline": { az: 351, alt: 16, fov: 52, focus: "太阳系", note: "蓝色虚线示意从太阳系沿着银盘向内看的方向。" },
};

const phases = {
  "city-overview": "city", "city-horizon": "city", "city-east": "city",
  "city-bearing": "city", "city-southeast": "city", "city-elevation": "city",
  "orion-region": "region", "orion-belt": "region", "orion-sword": "region", "orion-betelgeuse": "region",
  "object-location": "object", "object-detail": "object",
};

function ring(ctx, x, y, radius, color = "#ffe4ac") {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function control(text, activate) {
  const button = element("button", "soft-button", text);
  button.type = "button";
  button.onclick = activate;
  return button;
}

function galaxyScene(container) {
  const containerScene = element("figure", "stellar-guide-scene");
  const canvas = element("canvas", "object-canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "银河系结构三维示意图，银心、旋臂与太阳系，拖动或用方向键旋转");
  const heading = element("figcaption", "fine");
  const controls = element("div", "stellar-guide-view-controls object-stage-actions");
  containerScene.append(canvas, heading, controls);
  container.append(containerScene);
  const draw = createObjectPainter(canvas);
  const milkyWay = galaxyObject("milky-way");
  const sun = milkyWay.labels.find(({ text }) => text === "太阳系").position;
  const center = milkyWay.labels.find(({ text }) => text === "银心").position;
  const view = { az: 334, alt: 41, fov: 68 };
  let mode;
  let model = milkyWay;
  let manual = false;
  let disposed = false;

  function paint() {
    if (disposed) return;
    const box = draw(model, { yaw: view.az * radians, pitch: view.alt * radians, zoom: 54 / view.fov });
    if (!box) return;
    const { ctx, project } = box;
    ctx.save();
    if (mode === "galaxy-sightline") {
      const from = project(sun);
      const to = project(center);
      if (from && to) {
        ctx.strokeStyle = "#89cdf6";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(...from);
        ctx.lineTo(...to);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    const focus = galaxyCues[mode].focus;
    const point = focus && project(focus === "太阳系" ? sun : center);
    if (point) ring(ctx, ...point, 13);
    ctx.restore();
  }

  const take = () => { manual = true; };
  canvas.addEventListener("pointerdown", take);
  const camera = setupLook(canvas, view, paint, noop, noop, take, { minFov: 34, maxFov: 87 });
  const observer = new ResizeObserver(paint);
  observer.observe(canvas);
  function cue(name, { immediate = false } = {}) {
    if (disposed || !Object.hasOwn(galaxyCues, name)) return false;
    mode = name;
    const { focus, note, ...pose } = galaxyCues[name];
    model = {
      ...milkyWay,
      labels: milkyWay.labels.filter(({ text }) => !["galaxy-disk", "galaxy-sightline"].includes(name) || text !== "旋臂")
        .map((label) => ({ ...label, emphasized: label.text === focus })),
    };
    heading.textContent = "银河系结构示意 · " + note;
    containerScene.dataset.guideCue = name;
    if (!manual) camera.aim({ ...pose, duration: 900 }, !immediate);
    paint();
    return true;
  }

  function turn(alt) {
    manual = true;
    camera.aim({ az: view.az, alt, fov: 55, duration: 760 });
  }
  controls.append(
    control("从上方看银盘", () => turn(76)),
    control("从侧面看银盘", () => turn(7)),
    control("回到本步视角", () => { manual = false; cue(mode); }),
  );
  cue("galaxy-overview");
  return Object.assign(() => {
    disposed = true;
    camera.stop();
    observer.disconnect();
    canvas.removeEventListener("pointerdown", take);
    containerScene.remove();
  }, { update: () => false, cue, hold: camera.stop });
}

function skyPose(step, sky, constellation, region, target, time, city) {
  const regionCenter = constellation.target;
  if (step === "city") {
    return { az: regionCenter.az, alt: 24, fov: 84 };
  }
  if (step === "region") {
    return {
      az: regionCenter.az,
      alt: Math.max(1, regionCenter.alt),
      fov: Math.max(52, Math.min(95, regionCenter.radius * 2.25)),
    };
  }
  const reference = target?.anchorId ?? region.stars[0].id;
  const position = target && Number.isFinite(target.ra) && Number.isFinite(target.dec)
    ? equatorialView(target.ra, target.dec, time, city)
    : sky.byId.get(reference) ?? starAt(reference, time, city);
  if (position.alt < 0) return { ...position, alt: 5, fov: 49 };
  return { ...position, fov: target?.memberIds?.length > 1 ? 2.8 : 21 };
}

function markObject(canvas, view, { position, label, from }) {
  if (position.alt < 0) return;
  const camera = frame(view, canvas.clientWidth, canvas.clientHeight);
  const point = camera.project(world(position.az, position.alt));
  if (!point) return;
  const [x, y] = point;
  if (x < 13 || x > camera.width - 13 || y < 13 || y > camera.height - 13) return;
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.setLineDash([3, 3]);
  if (from) {
    const start = camera.project(world(from.az, from.alt));
    if (start) {
      ctx.strokeStyle = "#f6d790";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(...start);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  ring(ctx, x, y, 10);
  ctx.setLineDash([]);
  ctx.font = '13px "Microsoft YaHei", sans-serif';
  const atRight = x + ctx.measureText(label).width + 20 < camera.width;
  ctx.textAlign = atRight ? "left" : "right";
  ctx.fillStyle = "#ffe3a4";
  ctx.shadowColor = "#070c18";
  ctx.shadowBlur = 4;
  const labelX = x + (atRight ? 15 : -15);
  const available = atRight ? camera.width - labelX - 4 : labelX - 4;
  ctx.fillText(label, labelX, y - 8, Math.max(1, available));
  ctx.restore();
}

function markOrionBelt(canvas, view, sky, emphasis) {
  const camera = frame(view, canvas.clientWidth, canvas.clientHeight);
  const stars = orionBelt.flatMap((id) => {
    const star = sky.byId.get(id);
    if (!star) return [];
    const point = camera.project(world(star.az, star.alt));
    return point && point[0] > 2 && point[0] < camera.width - 2
      && point[1] > 2 && point[1] < camera.height - 2 ? [{ star, point }] : [];
  }).sort((a, b) => a.point[0] - b.point[0]);
  if (!stars.length) return;
  const separation = Math.min(62, camera.width / 4);
  const inset = (stars.length - 1) / 2 * separation + 26;
  const meanX = stars.reduce((sum, { point }) => sum + point[0], 0) / stars.length;
  const center = Math.max(inset, Math.min(camera.width - inset, meanX));
  const upper = Math.min(...stars.map(({ point }) => point[1]));
  const lower = Math.max(...stars.map(({ point }) => point[1]));
  const labelY = upper > 38 ? upper - 27 : Math.min(camera.height - 9, lower + 34);
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = '12px "Microsoft YaHei", sans-serif';
  ctx.strokeStyle = "#f4dba09c";
  ctx.fillStyle = "#ffe2a0";
  if (emphasis) {
    ctx.beginPath();
    ctx.moveTo(...stars[0].point);
    for (const { point } of stars.slice(1)) ctx.lineTo(...point);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (const { point } of stars) ring(ctx, ...point, 5);
  }
  for (const [index, { star, point: [x, y] }] of stars.entries()) {
    const labelX = center + separation * (index - (stars.length - 1) / 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(labelX, labelY + (labelY < y ? 5 : -12));
    ctx.stroke();
    ctx.shadowColor = "#070c18";
    ctx.shadowBlur = 4;
    ctx.fillText(star.name, labelX, labelY);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function localSkyScene(container, initialStep, initialOptions) {
  const scene = element("figure", "stellar-guide-scene");
  const stage = element("div", "lesson-sky-stage");
  const background = element("canvas", "");
  background.setAttribute("aria-hidden", "true");
  const canvas = element("canvas", "");
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "三维夜空，可拖动、滚动缩放或用方向键环视");
  const summary = element("figcaption", "fine");
  const bearingReadout = element("span", "stellar-guide-view-bearing");
  const controls = element("div", "stellar-guide-view-controls object-stage-actions");
  stage.append(background, canvas);
  scene.append(stage, summary, controls);
  container.append(scene);
  let sky;
  let displayedSky;
  let observation;
  let step;
  let mode;
  let marker;
  let selected;
  let layers;
  let context;
  let revealFrame = 0;
  let manual = false;
  let disposed = false;
  const view = { az: 0, alt: 18, fov: 88 };
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const redraw = () => {
    if (disposed || !displayedSky || !canvas.clientWidth || !canvas.clientHeight) return;
    if (layers.horizon !== undefined) layers.horizon = view.az;
    drawSky(canvas, displayedSky, selected, layers, view, backdrop);
    if (step === "region" && context.definition.id === "Ori") {
      markOrionBelt(canvas, view, sky, mode === "orion-belt");
    }
    if (marker) markObject(canvas, view, marker);
    if (!bearingReadout.hidden) {
      const az = Math.round(view.az) % 360;
      const readout = ` · 镜头中心朝${direction(az)} ${az}°，${view.alt < 0 ? "俯角" : "仰角"} ${Math.round(Math.abs(view.alt))}°`;
      if (bearingReadout.textContent !== readout) bearingReadout.textContent = readout;
    }
  };
  const backdrop = createBackdrop(background, redraw);
  const take = () => { manual = true; };
  canvas.addEventListener("pointerdown", take);
  const look = setupLook(canvas, view, redraw, noop, noop, take, { minFov: 1.5 });
  const resize = new ResizeObserver(redraw);
  resize.observe(canvas);
  controls.append(control("回到本步视角", () => { manual = false; cue(mode); }));

  function cue(name, { immediate = false } = {}) {
    if (disposed || !Object.hasOwn(phases, name) || phases[name] !== step) return false;
    cancelAnimationFrame(revealFrame);
    mode = name;
    const { definition, constellation, region, target, time, city, day, minutes } = context;
    const base = skyPose(step, sky, constellation, region, target, time, city);
    let pose = base;
    let note;
    layers = { terrain: false, names: false };
    marker = null;
    selected = undefined;
    displayedSky = sky;
    if (step === "city") {
      layers.horizon = 0;
      layers.bandSegment = [0, sky.band.length - 1];
      layers.bandGlow = 0.33;
      const guideStar = sky.byId.get(region.stars[0].id);
      if (name === "city-bearing" || name === "city-southeast") {
        const az = name === "city-southeast" ? 135 : Math.round(base.az / 45) * 45 % 360;
        pose = { az, alt: 13, fov: 81 };
        marker = { position: { az, alt: 0 }, label: direction(az) + " " + az + "°" };
        layers.horizonLabel = false;
        note = "沿地平线转身，观察读出的方向怎样改变。";
      } else if (name === "city-elevation" && guideStar) {
        const { az, alt, id } = guideStar;
        pose = { az, alt: Math.max(24, alt / 2 + 5), fov: Math.max(63, alt + 18) };
        layers.horizonLabel = false;
        layers.labels = [id];
        layers.focusIds = [id];
        layers.focusPulse = 0.8;
        layers.altitudeArc = { az, degrees: alt, progress: 1 };
        if (!immediate && !reducedMotion.matches) {
          const start = performance.now();
          layers.altitudeArc.progress = 0;
          const reveal = (now) => {
            const progress = Math.min(1, (now - start) / 760);
            layers.altitudeArc.progress = progress;
            redraw();
            if (progress < 1) revealFrame = requestAnimationFrame(reveal);
          };
          revealFrame = requestAnimationFrame(reveal);
        }
        note = "金色弧线从地平线量到亮星，标出这颗星的仰角。";
      } else if (name === "city-east") {
        pose = { az: 90, alt: 12, fov: 81 };
        note = "金线标出地平线，镜头先朝东。";
      } else if (name === "city-horizon") {
        pose = { ...base, alt: 12 };
        note = "金线是地平线，浅色带标出银河盘面方向。";
      } else {
        note = "北京冬夜的地面视角，可以拖动星图环视。";
      }
    } else if (step === "region") {
      displayedSky = constellation;
      const pattern = constellationPattern(definition);
      layers.patterns = definition.id === "Cyg" ? ["cygnus", "summer"] : pattern ? [pattern.id] : [];
      const ids = region.stars.map(({ id }) => id);
      layers.labels = definition.id === "Ori" ? ids.filter((id) => !orionBelt.includes(id)) : ids;
      const beltCenter = definition.id === "Ori" && sky.byId.get(orionBelt[1]);
      const shoulderStar = definition.id === "Ori" && sky.byId.get(betelgeuse);
      if (name === "orion-betelgeuse" && beltCenter && shoulderStar) {
        pose = { az: shoulderStar.az, alt: shoulderStar.alt - 4, fov: 37 };
        marker = { position: shoulderStar, from: beltCenter, label: shoulderStar.name };
        layers.labels = layers.labels.filter((id) => id !== betelgeuse);
        note = "虚线从腰带中央指向猎户座肩部的参宿四。";
      } else if (name === "orion-belt" && beltCenter) {
        pose = { az: beltCenter.az, alt: beltCenter.alt + 2, fov: 33 };
        note = "追踪三颗亮点的引线，认出参宿一、参宿二和参宿三。";
      } else if (name === "orion-sword" && beltCenter) {
        const position = equatorialView(orionNebula.ra, orionNebula.dec, time, city);
        pose = { az: position.az, alt: position.alt + 3, fov: 24 };
        marker = { position, from: beltCenter, label: "短剑里的 M42" };
        note = "虚线从腰带中央指向短剑里的 M42。";
      } else {
        note = "虚线圈出猎户座天区，连线勾勒它的轮廓。";
      }
    } else {
      if (target?.memberIds?.length) {
        const close = name === "object-detail";
        layers.labels = close ? target.memberIds : [target.anchorId];
        layers.labelsBelow = close ? target.memberIds.slice(1) : [];
        layers.labelKinds = close;
        if (!close) {
          layers.patterns = ["dipper"];
          pose = { ...base, fov: 36 };
        }
        selected = target.anchorId;
        note = close ? "星图按实际方向分开显示开阳和辅星。" : "沿北斗斗柄认出开阳，再向它身边放大。";
      } else if (target && Number.isFinite(target.ra) && Number.isFinite(target.dec)) {
        marker = { position: equatorialView(target.ra, target.dec, time, city), label: target.title };
        if (marker.position.alt >= 0 && name === "object-detail") pose = { ...base, fov: 13 };
        note = name === "object-location" ? "虚线圆标出它在此刻星空中的位置。" : "星图标出方向，望远镜实拍展示这个天体的细节。";
      } else {
        selected = target?.anchorId ?? region.stars[0].id;
        note = "金色圆圈标出正在观察的目标。";
      }
    }
    const bearing = direction(Math.round(pose.az) % 360);
    const hidden = step === "object" && marker?.position.alt < 0 ? " · 目标在地平线下"
      : step === "region" && constellation.horizon === "below" ? " · 天区在地平线下" : "";
    bearingReadout.hidden = step !== "city";
    const stamp = city.name + " · " + day + " " + formatHour(minutes) + "（北京时间）";
    if (step === "city") summary.replaceChildren(stamp, bearingReadout, "。 " + note);
    else summary.textContent = stamp + " · 朝" + bearing + hidden + "。 " + note;
    scene.dataset.guideCue = name;
    if (!manual) look.aim({ ...pose, duration: 850 }, !immediate);
    redraw();
    return true;
  }

  function update(next, { state, region, target }) {
    if (disposed || !["city", "region", "object"].includes(next)) return false;
    step = next;
    const { city, day, minutes } = state;
    const time = instant(day, minutes);
    if (!observation || observation.city !== city || observation.day !== day || observation.minutes !== minutes) {
      sky = makeSky(time, city);
      observation = { city, day, minutes };
    }
    const definition = constellationsById.get(region.constellationId);
    context = { city, day, minutes, time, region, target, definition, constellation: withConstellation(sky, definition.id) };
    scene.dataset.guideScene = step;
    return cue(step === "city" ? "city-overview" : step === "region" ? "orion-region" : "object-location");
  }

  const previous = initialStep === "city" ? { az: 140, alt: 10, fov: 94 } : { az: 125, alt: 23, fov: 83 };
  Object.assign(view, previous);
  update(initialStep, initialOptions);
  return Object.assign(() => {
    disposed = true;
    cancelAnimationFrame(revealFrame);
    look.stop();
    resize.disconnect();
    canvas.removeEventListener("pointerdown", take);
    scene.remove();
  }, { update, cue, hold: look.stop });
}

export function mountStellarGuideScene(container, step, options) {
  return step === "galaxy" ? galaxyScene(container) : localSkyScene(container, step, options);
}
