import { betelgeuseId } from "./betelgeuse-observation.js";
import { betelgeuseMotionAt } from "./betelgeuse-motion-data.js";
import { surface } from "./chart.js";
import { setupLook } from "./look-controls.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp, frame, radians, world } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { direction, makeSky, starAt } from "./sky.js";
import { drawSky } from "./sky-view.js";

const gold = "#ffcd86";
const cyan = "#91e4dc";
const tau = Math.PI * 2;
const empty = () => {};
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
const plus = (a, b, amount = 1) => a.map((value, index) => value + amount * b[index]);
const unit = (a) => a.map((value) => value / Math.hypot(...a));
const xyz = ({ x, y, z }) => [x, y, z];
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const beltStars = [26727, 26311, 25930];

function nightProjection(camera, track, until, emphasized) {
  const { ctx, project, width, height } = camera;
  function path(points, color, width, dashed) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (dashed) ctx.setLineDash([5, 5]);
    ctx.beginPath();
    let previous;
    for (const point of points) {
      const next = project(world(point.az, point.alt));
      if (next && previous) ctx.lineTo(...next);
      else if (next) ctx.moveTo(...next);
      previous = next;
    }
    ctx.stroke();
    ctx.restore();
  }
  path(track, "#071623b5", 4, false);
  path(track, emphasized ? "#91e4dc" : "#b4e1e0b0", emphasized ? 2 : 1.6, true);
  path(track.filter(({ time }) => time <= until), cyan, emphasized ? 3 : 2, false);
  if (emphasized) {
    const middle = Math.floor(track.length * .61);
    const [from, to] = track.slice(middle, middle + 2).map(({ az, alt }) => project(world(az, alt)));
    if (from && to) arrow(ctx, from, to, cyan);
  }
  ctx.save();
  ctx.font = '12px "Microsoft YaHei", sans-serif';
  const checkpoints = [track[0], track.at(-1)];
  for (const [index, mark] of checkpoints.entries()) {
    const at = project(world(mark.az, mark.alt));
    if (!at) continue;
    const [x, y] = at;
    if (x < 10 || x > width - 10 || y < 0 || y > height - 18) continue;
    const text = mark.label + " · " + direction(mark.az) + "方";
    const tw = ctx.measureText(text).width;
    const left = clamp(x - tw / 2, 7, width - tw - 7);
    const top = clamp(y + (index ? -12 : 21), 19, height - 15);
    ctx.fillStyle = "#071322e3";
    ctx.fillRect(left - 4, top - 13, tw + 8, 17);
    ctx.fillStyle = "#bfdfdf";
    ctx.fillText(text, left, top);
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, tau);
    ctx.fill();
  }
  ctx.restore();
}

function arrow(ctx, from, to, color, drawLine = false) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  if (drawLine) {
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(...to);
  for (const offset of [-.53, .53])
    ctx.lineTo(to[0] - 8 * Math.cos(angle + offset), to[1] - 8 * Math.sin(angle + offset));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function markUnderHorizon({ ctx, project, width, height }, star, emphasized) {
  const pin = project(world(star.az, star.alt));
  if (!pin || pin[0] < 10 || pin[0] > width - 10 || pin[1] < 18 || pin[1] > height - 20) return false;
  ctx.save();
  ctx.strokeStyle = "#f1bf81";
  ctx.lineWidth = emphasized ? 2 : 1;
  ctx.setLineDash([3, 3]);
  const horizon = emphasized && project(world(star.az, 0));
  if (horizon) {
    ctx.beginPath();
    ctx.moveTo(...horizon);
    ctx.lineTo(...pin);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(...pin, emphasized ? 10 : 7, 0, tau);
  ctx.stroke();
  ctx.font = '12px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = "#efc48d";
  ctx.textAlign = pin[0] < width / 2 ? "left" : "right";
  const text = emphasized ? "参宿四 · 地平线下 " + Math.round(-star.alt) + "°" : "参宿四 · 地平线下";
  ctx.fillText(text, pin[0] + (pin[0] < width / 2 ? 12 : -12), pin[1] - 8);
  ctx.restore();
  return true;
}

function visibleStars(sky, motion, condition) {
  const twilight = clamp((sky.sunAlt + 17) / 16, 0, 1);
  const moonGlare = clamp(motion.moonAlt / 25, 0, 1) * motion.moonFraction;
  const limit = (condition === "clear" ? 5.7 : 3.2) - 7 * twilight - 1.2 * moonGlare;
  const stars = sky.visible.filter((star) => {
    if (condition === "cloud") return false;
    if (star.id === "Moon") return true;
    const air = 0.8 * (1 - clamp(star.alt / 35, 0, 1));
    return star.mag + air <= limit && (sky.sunAlt < 0 || star.kind === "行星" && star.mag < -3);
  });
  return { ...sky, visible: stars };
}

function paintVisibility(canvas, sky, motion, condition) {
  const area = surface(canvas);
  if (!area) return;
  const { ctx, width, height } = area;
  const twilight = clamp((sky.sunAlt + 16) / 18, 0, 1);
  const brighter = Math.round((condition === "city" ? 18 : 0) + Math.max(0, motion.moonAlt) * motion.moonFraction * 0.11);
  const base = ctx.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, `rgb(${5 + twilight * 32}, ${9 + twilight * 75}, ${19 + twilight * 112})`);
  base.addColorStop(1, `rgb(${11 + brighter * 1.8 + twilight * 85}, ${16 + brighter + twilight * 89}, ${27 + brighter + twilight * 105})`);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  if (condition === "cloud") {
    const haze = ctx.createLinearGradient(0, 0, width * .28, height);
    haze.addColorStop(0, "#546177");
    haze.addColorStop(.5, "#353d52");
    haze.addColorStop(1, "#627084");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);
  }
}

function groundPose(star, track, width, height) {
  if (!track.length) return { az: star.az, alt: Math.max(4, star.alt / 2 - 3), fov: 95 };
  const a = track[0].az * radians, b = track.at(-1).az * radians;
  const az = Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b)) / radians;
  const alt = Math.max(15, track.at(-1).alt / 2 - 4);
  const probe = frame({ az, alt, fov: 90 }, width, height);
  let magnification = 1;
  for (const point of [...track, { az: track[0].az, alt: 0 }, { az: track.at(-1).az, alt: 0 }]) {
    const p = probe.project(world(point.az, point.alt));
    if (!p) continue;
    magnification = Math.max(magnification, Math.abs(2 * p[0] / width - 1) / .80,
      Math.abs(2 * p[1] / height - 1) / .83);
  }
  return { az, alt, fov: Math.min(130, 2 * Math.atan(magnification) / radians) };
}

function earthModel(motion, date, city, orbital, focus, startingEarth) {
  const a = Astronomy;
  const rotate = a.Rotation_EQJ_ECL();
  function convert(vector) {
    return orbital ? rotate.rot[0].map((_, index) => vector.reduce(
      (sum, value, axis) => sum + value * rotate.rot[axis][index], 0)) : vector;
  }
  const [sx, sy] = convert(motion.star);
  const horizontal = unit([sx, sy]);
  const basis = [[...horizontal, 0], [0, 0, 1], [horizontal[1], -horizontal[0], 0]];
  const pose = (vector) => basis.map((axis) => dot(axis, convert(vector)));
  const center = orbital ? pose(motion.earth) : [0, 0, 0];
  const lit = pose(motion.sun);
  const star = pose(motion.star);
  const above = pose(motion.zenith);
  const prime = unit(pose(xyz(a.ObserverVector(date, new a.Observer(0, 0, 0), false))));
  const east = unit(pose(xyz(a.ObserverVector(date, new a.Observer(0, 90, 0), false))));
  const north = pose([0, 0, 1]);
  const radius = orbital ? .15 : .62;
  const mark = plus(center, above, radius);
  const lines = [];
  let orbitOrigin;
  const spheres = [{
    position: center, radius, texture: "earth", color: "#6bc1df", lightDirection: lit,
    textureDirection: (normal) => [dot(normal, prime), dot(normal, north), dot(normal, east)],
  }];
  const labels = [];
  if (orbital) {
    const orbit = Array.from({ length: 85 }, (_, index) => {
      const t = index * tau / 84;
      return [Math.cos(t), 0, Math.sin(t)];
    });
    lines.push({ points: orbit, color: "#96b7d180", dashed: true });
    if (focus === "orbit" && startingEarth) {
      const start = pose(startingEarth);
      const angle = Math.atan2(start[2], start[0]);
      const traveled = (angle - Math.atan2(center[2], center[0]) + tau) % tau;
      orbitOrigin = start;
      if (traveled <= Math.PI * 1.15) {
        const arc = Array.from({ length: 48 }, (_, index) => {
          const t = angle - traveled * index / 47;
          return [Math.cos(t), 0, Math.sin(t)];
        });
        lines.push({ points: arc, color: cyan, width: 2.4 });
      }
    }
    spheres.push({ position: [0, 0, 0], radius: .16, texture: "sun", color: "#ffd383", glow: true });
    labels.push({ position: [0, -.15, 0], text: "太阳", color: gold });
    labels.push({ position: plus(center, [0, -.21, 0]), text: "地球" });
  } else {
    lines.push({ points: [plus(center, north, -.84), plus(center, north, .84)], color: focus === "spin" ? cyan : "#b6d4ed91",
      dashed: true, width: focus === "spin" ? 2 : 1 });
    labels.push({ position: plus(center, north, .77), text: "地轴", color: focus === "spin" ? cyan : undefined,
      emphasized: focus === "spin" });
    labels.push({ position: plus(center, lit, 1.08), text: "阳光来向", color: gold });
    lines.push({ points: [plus(center, lit, 1.23), plus(center, lit, .72)], color: gold, width: 1.8 });
  }
  const ray = plus(mark, star, orbital ? .65 : 1);
  lines.push({ points: [mark, ray], color: "#f0b576", width: focus === "blocked" ? 2.2 : 1.5, dashed: motion.alt < 0 });
  labels.push({ position: ray, text: "参宿四方向", color: gold, emphasized: true });
  const eastward = plus(mark, cross(north, above), radius * .62);
  const exit = motion.alt < 0 ? plus(mark, star, -2 * radius * dot(above, star)) : null;
  return { center, mark, city, above, eastward, exit, orbitOrigin, scene: { spheres, lines, labels } };
}

function drawObserver(view, model, orbital, focus) {
  if (!view) return;
  const { ctx, width, height, project, worldNormal } = view;
  const [x, y] = project(model.mark);
  const [cx, cy] = project(model.center);
  const visible = dot(model.above, worldNormal(0, 0, 1)) > 0;
  ctx.save();
  ctx.strokeStyle = cyan;
  ctx.fillStyle = cyan;
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, tau);
  if (visible) ctx.fill();
  else ctx.stroke();
  if (["spin", "night", "blocked"].includes(focus)) {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, tau);
    ctx.stroke();
  }
  if (model.orbitOrigin) {
    const [ox, oy] = project(model.orbitOrigin);
    ctx.fillStyle = "#dff6f0";
    ctx.beginPath();
    ctx.arc(ox, oy, 2.5, 0, tau);
    ctx.fill();
  }
  if (focus === "spin") {
    const end = project(model.eastward).slice(0, 2);
    if (Math.hypot(end[0] - x, end[1] - y) >= 7) arrow(ctx, [x, y], end, cyan, true);
  } else if (focus === "blocked" && model.exit) {
    const [ex, ey] = project(model.exit);
    ctx.strokeStyle = gold;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (!orbital) {
    const length = Math.hypot(x - cx, y - cy);
    if (length > .2) {
      const ux = (y - cy) / length, uy = (cx - x) / length;
      ctx.beginPath();
      ctx.moveTo(x - 25 * ux, y - 25 * uy);
      ctx.lineTo(x + 25 * ux, y + 25 * uy);
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.font = '12px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = cyan;
  const label = model.city.name;
  const labelX = clamp(x + 7, 6, width - ctx.measureText(label).width - 6);
  const labelY = clamp(y + 15, 15, height - 7);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#080f1e";
  ctx.strokeText(label, labelX, labelY);
  ctx.fillText(label, labelX, labelY);
  ctx.restore();
}

export function mountBetelgeuseMotionScene(host, { onMove = empty, onRecenter = empty } = {}) {
  host.innerHTML = `
    <div class="bm-visuals">
      <section class="bm-ground" aria-label="地面视角">
        <div class="bm-scene-stamp"><strong></strong><span></span></div>
        <div class="bm-sky-view">
          <canvas class="bm-stars-background" aria-hidden="true"></canvas>
          <canvas class="bm-eye-background" aria-hidden="true" hidden></canvas>
          <canvas class="bm-stars" role="img" tabindex="0" aria-label="可拖动的三维星图。方向键环视，加减键缩放。"></canvas>
          <canvas class="bm-track" aria-hidden="true"></canvas>
          <p class="bm-outside" aria-hidden="true" hidden></p>
        </div>
        <div class="bm-sky-actions"><p class="bm-star-status"></p><button type="button">重置视角</button></div>
      </section>
      <figure class="bm-earth-view" hidden>
        <figcaption><strong></strong><span>大小和间距为示意</span></figcaption>
        <canvas role="img" aria-label="地球外视角，随选择的时刻变化"></canvas>
        <p></p>
      </figure>
    </div>`;
  const stage = host.querySelector(".bm-visuals");
  const starCanvas = stage.querySelector(".bm-stars");
  const overlay = stage.querySelector(".bm-track");
  const eyeBackground = stage.querySelector(".bm-eye-background");
  const mapBackground = stage.querySelector(".bm-stars-background");
  const stamp = stage.querySelector(".bm-scene-stamp");
  const outside = stage.querySelector(".bm-outside");
  const starStatus = stage.querySelector(".bm-star-status");
  const earth = stage.querySelector(".bm-earth-view");
  const earthCanvas = earth.querySelector("canvas");
  const earthPainter = createObjectPainter(earthCanvas);
  const view = { az: 135, alt: 31, fov: 90 };
  let disposed = false, state, clock, cityKey, sampleKey, orbitKey, startingEarth;
  let sky, picture, motion, model, track = [];
  let mapRenderer;

  function drawGround() {
    if (!state || disposed) return;
    const inMap = state.viewMode !== "naked";
    const cameraAz = view.az;
    const starFocus = ["star", "orion", "track", "angle"].includes(state.focus);
    const constellationFocus = state.focus === "orion";
    const beltFocus = state.focus === "belt";
    const showAngle = inMap && state.focus === "angle" && motion.alt > 0;
    drawSky(starCanvas, picture, inMap || starFocus ? betelgeuseId : null, {
      terrain: false, compass: inMap, horizon: inMap ? cameraAz : undefined, horizonLabel: inMap,
      patterns: inMap ? ["orion"] : [],
      patternWidth: constellationFocus ? 2 : undefined,
      patternColor: constellationFocus ? "#f7d599" : undefined,
      labels: inMap || beltFocus ? beltStars : [],
      focusIds: beltFocus ? beltStars : [betelgeuseId],
      focusPulse: beltFocus || starFocus ? .93 : 0,
      altitudeArc: showAngle ? { az: motion.az, degrees: motion.alt, progress: 1, labelOffset: 19 } : undefined,
    }, view, (camera, current) => {
      if (inMap) {
        mapRenderer ??= createBackdrop(mapBackground, drawGround);
        mapRenderer(camera, current);
      } else paintVisibility(eyeBackground, sky, motion, state.visibilityCondition);
    });
    const area = surface(overlay);
    outside.hidden = true;
    if (!area) return;
    const camera = { ...area, ...frame(view, area.width, area.height) };
    if (inMap && state.step === "rotation" && track.length > 1) nightProjection(camera, track, state.date, state.focus === "track");
    const starOnScreen = camera.project(world(motion.az, motion.alt));
    const offScreen = !starOnScreen || starOnScreen[0] < 8 || starOnScreen[0] > area.width - 8 ||
      starOnScreen[1] < 15 || starOnScreen[1] > area.height - 15;
    const below = motion.alt < 0;
    if (inMap && below && !markUnderHorizon(camera, motion, ["horizon", "blocked"].includes(state.focus))) {
      outside.textContent = "参宿四在" + direction(motion.az) + "方地平线下 · " + Math.round(-motion.alt) + "°";
      outside.hidden = false;
    } else if (inMap && !below && starFocus && offScreen) {
      outside.textContent = "参宿四在当前画面之外 · " + direction(motion.az) + "方 " + Math.round(motion.alt) + "°";
      outside.hidden = false;
    }
  }

  function drawEarth() {
    if (!model || disposed) return;
    const orbital = state.step === "orbit";
    const camera = orbital ? { yaw: -.05, pitch: 1.08, zoom: .83, centerY: .51 } :
      { yaw: .10, pitch: .73, zoom: .92, centerY: .49 };
    const display = earthPainter(model.scene, camera);
    drawObserver(display, model, orbital, state.focus);
  }

  const look = setupLook(starCanvas, view, drawGround, empty, empty, onMove, { maxFov: 130 });
  function recenter() {
    if (!motion) return;
    const nightly = state.step === "rotation" ? track : [];
    const preset = groundPose(motion, nightly, starCanvas.clientWidth || 350, starCanvas.clientHeight || 285);
    if (motion.alt < 0 && !nightly.length) preset.alt = Math.max(-12, motion.alt / 2);
    look.aim(preset, false);
  }
  stage.querySelector(".bm-sky-actions button").onclick = () => { recenter(); onRecenter(); };
  const resize = new ResizeObserver(() => { drawGround(); drawEarth(); });
  resize.observe(starCanvas);
  resize.observe(earthCanvas);

  function update({ city, date, samples = [], orbitStart, step = "rotation", viewMode = "map", visibilityCondition = "city", focus = "" }) {
    if (disposed) return;
    const nextCity = [city.lat, city.lon, city.timeZone, city.name].join("|");
    const placeChanged = cityKey !== nextCity;
    if (placeChanged) {
      cityKey = nextCity;
      clock = new Intl.DateTimeFormat("zh-CN", {
        timeZone: city.timeZone, year: "numeric", month: "numeric", day: "numeric",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      });
      sampleKey = null;
    }
    const nextTrack = [samples.length, +samples[0], +samples.at(-1)].join("|");
    if (sampleKey !== nextTrack) {
      sampleKey = nextTrack;
      track = samples.map((time) => ({ time, ...starAt(betelgeuseId, time, city), label: clock.format(time).split(" ").at(-1) }));
    }
    if (placeChanged || +date !== +state?.date) {
      sky = makeSky(date, city);
      motion = betelgeuseMotionAt(date, city);
    }
    const refreshEarth = placeChanged || +date !== +state?.date || step !== state?.step || focus !== state?.focus;
    state = { city, date, step, viewMode, visibilityCondition, focus };
    const inMap = viewMode !== "naked";
    eyeBackground.hidden = inMap;
    stage.querySelector(".bm-stars-background").hidden = !inMap;
    picture = inMap ? sky : visibleStars(sky, motion, visibilityCondition);
    stamp.querySelector("strong").textContent = city.name + " · " + clock.format(date) + "（当地时间）";
    stamp.querySelector("span").textContent = (inMap ? "星位计算" : "肉眼观感示意") +
      (step === "tonight" ? "" : " · 教学案例");
    const orientation = direction(motion.az) + "方";
    const elevation = Math.round(Math.abs(motion.alt)) + "°";
    const position = motion.alt >= 0 ? orientation + " · 地平线上约 " + elevation : orientation + " · 地平线下约 " + elevation;
    const detail = inMap ? "" : " · " + { clear: "晴朗暗天空", city: "晴朗城市", cloud: "厚云遮挡" }[visibilityCondition];
    starStatus.textContent = "参宿四 · " + position + detail;
    starCanvas.setAttribute("aria-label", starStatus.textContent + "。可拖动环视，或用方向键和加减键。");
    const orbital = step === "orbit";
    stage.dataset.step = step;
    stage.dataset.viewMode = viewMode;
    stage.dataset.focus = focus;
    stage.dataset.horizon = motion.alt >= 0 ? "above" : "below";
    stage.querySelector(".bm-sky-actions button").textContent = step === "rotation" ? "回到轨迹视角" : "对准参宿四方位";
    earth.hidden = step !== "rotation" && !orbital;
    if (refreshEarth && !earth.hidden) {
      if (orbital && orbitStart && +orbitStart !== orbitKey) {
        orbitKey = +orbitStart;
        startingEarth = xyz(Astronomy.HelioVector("Earth", orbitStart));
      }
      model = earthModel(motion, date, city, orbital, focus, startingEarth);
      earth.querySelector("figcaption strong").textContent = orbital ? "地球绕太阳公转" : "地球自转";
      earth.querySelector("p").textContent = motion.alt < 0
        ? "蓝点是" + city.name + "。此刻沿淡金线看参宿四，视线会被地球挡住。"
        : "蓝点是" + city.name + "。此刻沿金线看，参宿四在地平线上方。";
      earthCanvas.setAttribute("aria-label", earth.querySelector("p").textContent);
      drawEarth();
    }
    if (placeChanged) recenter();
    else drawGround();
  }

  return {
    update, recenter,
    dispose() {
      disposed = true;
      resize.disconnect();
      look.stop();
      stage.remove();
    },
  };
}
