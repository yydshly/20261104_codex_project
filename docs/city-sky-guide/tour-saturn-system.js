import { cities } from "./data/cities.js";
import { seasons } from "./data/seasons.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { instant } from "./sky.js";
import { createSaturnOrbitControls } from "./tour-saturn-controls.js";

const beijing = cities.find(({ id }) => id === "beijing");
const autumn = seasons.find(({ id }) => id === "autumn");
const exampleTime = instant(autumn.day, autumn.minutes).getTime();
const sun = [0, 0, 0];
const warm = "#ffdb8e";
const cool = "#9de5fc";
const muted = "#aebfd1";
const orbitColor = "#9ab1cb";
const turn = 2 * Math.PI;
const sunRadius = 0.173;
const earthRadius = 0.138;
const saturnRadius = 0.205;
const cameraDistance = 3.25;
const neutralOrbit = { yaw: 0, pitch: 0, zoom: 1 };
const supportedPhases = ["depart", "orbit", "return"];

const dot = ([x, y, z], [a, b, c]) => x * a + y * b + z * c;
const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
const unit = (vector) => vector.map((value) => value / Math.hypot(...vector));
const toward = (from, to) => unit(to.map((value, axis) => value - from[axis]));
const add = (origin, vector, scale) => origin.map((value, axis) => value + scale * vector[axis]);
const mix = (from, to, t) => from + (to - from) * t;
const interpolate = (from, to, t) => from.map((value, i) => mix(value, to[i], t));
const ramp = (t, from, to) => {
  const x = clamp((t - from) / (to - from), 0, 1);
  return x * x * (3 - 2 * x);
};

function blendPose(from, to, t) {
  const yawDifference = ((to.yaw - from.yaw + 3 * Math.PI) % turn) - Math.PI;
  return {
    yaw: from.yaw + yawDifference * t,
    pitch: mix(from.pitch, to.pitch, t),
    zoom: Math.exp(mix(Math.log(from.zoom), Math.log(to.zoom), t)),
    distance: mix(from.distance, to.distance, t),
    centerY: mix(from.centerY, to.centerY, t),
    target: interpolate(from.target, to.target, t),
  };
}

function radialRing(center, normal, radius) {
  const u = unit(cross(normal, [1, 0, 0]));
  const v = cross(normal, u);
  return Array.from({ length: 65 }, (_, index) => {
    const angle = index * turn / 64;
    return add(add(center, u, radius * Math.cos(angle)), v, radius * Math.sin(angle));
  });
}

function ephemeris(date) {
  const A = globalThis.Astronomy;
  const ecliptic = A.Rotation_EQJ_ECL();
  const earthVector = A.HelioVector("Earth", date);
  const saturnVector = A.HelioVector("Saturn", date);
  const eclipticEarth = A.RotateVector(ecliptic, earthVector);
  const longitude = Math.atan2(eclipticEarth.y, eclipticEarth.x);
  const longitudeCos = Math.cos(longitude);
  const longitudeSin = Math.sin(longitude);
  // The +x direction is the day's Sun-to-Earth longitude and +y is ecliptic north.
  const orient = (vector) => {
    const { x, y, z } = A.RotateVector(ecliptic, vector);
    return [x * longitudeCos + y * longitudeSin, z, x * longitudeSin - y * longitudeCos];
  };
  const illumination = A.Illumination("Saturn", date);
  const ratio = 2.62 / Math.log1p(illumination.helio_dist);
  const compress = (vector) => {
    const length = Math.hypot(...vector);
    return vector.map((value) => value * Math.log1p(length) * ratio / length);
  };
  const trueEarth = orient(earthVector);
  const trueSaturn = orient(saturnVector);
  const earth = compress(trueEarth);
  const saturn = compress(trueSaturn);
  const observer = (lat, lon) => unit(orient(A.ObserverVector(date, new A.Observer(lat, lon, 0), false)));
  const beijingNormal = observer(beijing.lat, beijing.lon);
  const beijingSurface = add(earth, beijingNormal, earthRadius);
  const prime = observer(0, 0);
  const east = observer(0, 90);
  const earthNorth = cross(prime, east);
  const earthLight = toward(trueEarth, sun);
  const saturnLight = toward(trueSaturn, sun);
  const saturnPole = unit(orient(A.RotationAxis("Saturn", date).north));
  const saturnRings = [1.46, 1.61, 1.73, 1.95, 2.03, 2.19]
    .map((scale) => radialRing(saturn, saturnPole, saturnRadius * scale));
  const earthOrbit = radialRing(sun, [0, 1, 0], Math.hypot(...earth));
  const saturnBody = { position: saturn, radius: saturnRadius, texture: "saturn",
    color: "#e8c996", lightDirection: saturnLight };
  const sightFromSaturn = toward(trueSaturn, trueEarth);
  const reflectionStart = add(saturn, toward(saturn, beijingSurface), saturnRadius);
  const localRings = saturnRings.map((ring) => ring.map((point) => add(point, saturn, -1)));
  return {
    earth, saturn, saturnRings, beijingNormal, beijingSurface, reflectionStart,
    phase: illumination.phase_fraction,
    sunDistance: illumination.helio_dist,
    earthDistance: illumination.geo_dist,
    inset: {
      saturn: sun,
      saturnRings: localRings,
      scene: {
        spheres: [{ ...saturnBody, position: sun }],
        lines: localRings.map((points) => ({ points, color: "#cbb48e", alpha: 0.7 })),
      },
      camera: {
        yaw: Math.atan2(-sightFromSaturn[0], sightFromSaturn[2]),
        pitch: Math.asin(sightFromSaturn[1]),
        zoom: 1.7, target: [0, -0.095, 0],
      },
    },
    scene: {
      lines: [
        { points: earthOrbit, color: orbitColor, alpha: 0.27, dashed: true },
        ...saturnRings.map((points, index) => ({
          points, color: index < 3 ? "#cbb48e" : "#d4bc95",
          width: index === 3 ? 1.8 : 1, alpha: 0.64,
        })),
      ],
      spheres: [
        { position: sun, radius: sunRadius, texture: "sun", color: "#ffd78b", glow: true },
        { position: earth, radius: earthRadius, texture: "earth", color: "#70c1e7",
          lightDirection: earthLight,
          textureDirection: (normal) => [dot(normal, prime), dot(normal, earthNorth), dot(normal, east)] },
        saturnBody,
      ],
    },
  };
}

function groundPoses(geometry, width, height) {
  const focal = Math.min(width * 1.3, height * 1.61);
  const fromBeijing = geometry.beijingNormal;
  const yaw = Math.atan2(-fromBeijing[0], fromBeijing[2]);
  const pitch = Math.asin(fromBeijing[1]);
  const groundDistance = 0.45;
  const earthDistance = 0.95;
  const surface = {
    yaw, pitch, distance: groundDistance, target: geometry.earth, centerY: 1.12,
    zoom: height * 0.62 * groundDistance / (focal * earthRadius),
  };
  const earth = {
    yaw, pitch, distance: earthDistance, target: geometry.earth, centerY: 0.55,
    zoom: Math.min(width, height) * 0.28 * earthDistance / (focal * earthRadius),
  };
  const spread = Math.min(width * (width < 580 ? 0.67 : 0.76), height * 1.52);
  const wide = {
    yaw: -0.25, pitch: 0.46, distance: cameraDistance,
    centerY: 0.5, target: [1.28, height < 250 ? 0.055 : -0.025, 0.03],
    zoom: cameraDistance * spread / (focal * 2.62),
  };
  return { surface, earth, wide };
}

function orbitPose(wide, progress) {
  return { ...wide, yaw: wide.yaw + progress * 0.31, pitch: wide.pitch + progress * 0.30 };
}

function ridePose(geometry, wide, t) {
  const target = interpolate(geometry.reflectionStart, geometry.beijingSurface, t);
  return {
    ...orbitPose(wide, 1), target, distance: mix(1.44, 0.92, t),
    zoom: wide.zoom * mix(1.42, 1.15, t),
  };
}

function shotPose(geometry, phase, time, reduced, width, height) {
  const { surface, earth, wide } = groundPoses(geometry, width, height);
  if (phase === "depart") {
    const pose = reduced ? earth : blendPose(surface, earth, ramp(time, 0, 0.34));
    return {
      camera: blendPose(pose, wide, reduced ? Number(time >= 0.78) : ramp(time, 0.67, 1)),
      planets: reduced ? Number(time >= 0.78) : ramp(time, 0.68, 0.94),
    };
  }
  if (phase === "orbit") return { camera: orbitPose(wide, reduced ? 1 : time), planets: 1 };
  const packet = reduced ? Number(time >= 0.6) : ramp(time, 0.2, 0.81);
  const approach = blendPose(orbitPose(wide, 1), ridePose(geometry, wide, packet),
    reduced ? 1 : ramp(time, 0, 0.2));
  return {
    camera: reduced ? earth : blendPose(approach, surface, ramp(time, 0.77, 1)),
    planets: reduced ? 0 : 1 - ramp(time, 0.64, 0.93),
    packet,
  };
}

function label(view, text, x, y, color = muted, size = 12, weight = 500) {
  const { ctx, width } = view;
  ctx.font = `${weight} ${size}px "Microsoft YaHei", sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const center = clamp(x, textWidth / 2 + 7, width - textWidth / 2 - 7);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0a1321ed";
  ctx.beginPath();
  ctx.roundRect(center - textWidth / 2 - 6, y - 9, textWidth + 12, 18, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, center, y + 0.5);
}

function drawFrontRings(view, geometry, alpha = 1) {
  const depth = view.project(geometry.saturn)[3];
  const { ctx } = view;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "#e8cfab9e";
  for (const [index, ring] of geometry.saturnRings.entries()) {
    ctx.lineWidth = index === 3 ? 1.8 : 1;
    ctx.beginPath();
    let visible = false;
    for (const point of ring) {
      const [x, y, , pointDepth] = view.project(point);
      if (pointDepth < depth) { visible = false; continue; }
      if (visible) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      visible = true;
    }
    ctx.stroke();
  }
  ctx.restore();
}

function lightPath(view, start, end, padding, progress, color, offset) {
  if (!progress) return;
  const { ctx } = view;
  const [ax, ay] = start;
  const [bx, by] = end;
  const length = Math.hypot(bx - ax, by - ay);
  if (length <= padding[0] + padding[1] + 3) return;
  const dx = (bx - ax) / length;
  const dy = (by - ay) / length;
  const distance = Math.max(0, length - padding[0] - padding[1]) * progress;
  const x = ax + dx * padding[0] - dy * offset;
  const y = ay + dy * padding[0] + dx * offset;
  const tipX = x + dx * distance;
  const tipY = y + dy * distance;
  const head = 7;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tipX - dx * head * 0.52, tipY - dy * head * 0.52);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - head * dx - head * dy / 2, tipY - head * dy + head * dx / 2);
  ctx.lineTo(tipX - head * dx + head * dy / 2, tipY - head * dy - head * dx / 2);
  ctx.closePath();
  ctx.fill();
}

function markBeijing(view, geometry, close) {
  const { ctx, height, width } = view;
  const earth = view.project(geometry.earth);
  const marker = view.project(geometry.beijingSurface);
  if (marker[3] <= earth[3] || marker[0] < 4 || marker[0] > width - 4 || marker[1] < 53 || marker[1] > height - 17) return;
  const bodyRadius = earthRadius * earth[2];
  const textX = close ? marker[0] + 45 : earth[0];
  const textY = close ? marker[1] + 21 : earth[1] + bodyRadius + 19;
  ctx.strokeStyle = "#e1f2fdad";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(marker[0], marker[1]);
  ctx.lineTo(close ? textX - 21 : earth[0] + bodyRadius + 4, textY - 7);
  ctx.stroke();
  ctx.fillStyle = "#e1f4fe";
  ctx.beginPath();
  ctx.arc(marker[0], marker[1], width < 580 ? 2.4 : 3.1, 0, turn);
  ctx.fill();
  label(view, "北京 · 夜侧", textX, textY, cool, width < 580 ? 11 : 12);
}

function earthAtmosphere(view, geometry) {
  const { ctx } = view;
  const [x, y, scale] = view.project(geometry.earth);
  const radius = earthRadius * scale;
  ctx.save();
  ctx.strokeStyle = "#719bc88f";
  ctx.lineWidth = 1.5;
  ctx.shadowColor = "#548eda";
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, turn);
  ctx.stroke();
  ctx.restore();
}

function markSunDirection(view, geometry) {
  const { width, height } = view;
  const [x, y, scale] = view.project(geometry.earth);
  const [sx, sy] = view.project(add(geometry.earth, toward(geometry.earth, sun), 0.06));
  const length = Math.hypot(sx - x, sy - y);
  if (length < 1) return;
  const dx = (sx - x) / length;
  const dy = (sy - y) / length;
  const radius = earthRadius * scale;
  const start = [x + dx * radius * 0.91, y + dy * radius * 0.91];
  const end = [x + dx * (radius + 17), y + dy * (radius + 17)];
  lightPath(view, start, end, [0, 0], 1, warm, 0);
  label(view, "太阳方向", clamp(end[0] + (dx < 0 ? -35 : 35), 28, width - 28),
    clamp(end[1], 64, height - 38), warm, width < 580 ? 10 : 12);
}

function followReflection(view, geometry, packet) {
  const { ctx, width, height } = view;
  const start = view.project(geometry.reflectionStart);
  const point = view.project(interpolate(geometry.reflectionStart, geometry.beijingSurface, packet));
  lightPath(view, start, point, [0, 4], 1, cool, 0);
  ctx.save();
  ctx.shadowColor = cool;
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#d5f8ff";
  ctx.beginPath();
  ctx.arc(point[0], point[1], 4, 0, turn);
  ctx.fill();
  ctx.restore();
  label(view, "沿土星反射光回到北京", width / 2, height - 33, cool);
  const minutes = Math.round(geometry.earthDistance * 8.3167);
  label(view, `光路回放 · 实际约 ${minutes} 分钟`, width / 2, height - 14, muted, 11);
}

function annotate(view, geometry, illumination, reflection) {
  const { ctx, width, height } = view;
  const compact = width < 580;
  const solar = view.project(sun);
  const earth = view.project(geometry.earth);
  const saturn = view.project(geometry.saturn);
  const sunPadding = sunRadius * solar[2];
  const earthPadding = earthRadius * earth[2];
  const saturnPadding = saturnRadius * saturn[2];
  // Near opposition makes both routes nearly overlap. Small screen offsets keep their arrows legible.
  // The enlarged Earth can cover the line in projection. Draw its foreground disk over that line.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.moveTo(earth[0] + earthPadding + 1, earth[1]);
  ctx.arc(earth[0], earth[1], earthPadding + 1, 0, turn);
  ctx.clip("evenodd");
  lightPath(view, solar, saturn, [sunPadding + 2, saturnPadding + 4], illumination, warm, -13);
  ctx.restore();
  lightPath(view, saturn, earth, [saturnPadding + 4, earthPadding + 3], reflection, cool, -12);
  const occupied = [];
  for (const [name, point, padding, color] of [
    ["太阳", solar, sunPadding, warm], ["地球", earth, earthPadding, cool], ["土星", saturn, saturnPadding, warm],
  ]) {
    const [x, y] = point;
    if (x + padding < 0 || x - padding > width || y + padding < 0 || y - padding > height) continue;
    let textY = Math.max(66, y - padding - 13);
    while (occupied.some(([previousX, previousY]) => Math.abs(x - previousX) < 42 && Math.abs(textY - previousY) < 17)) {
      textY += 18;
    }
    label(view, name, x, textY, color, 14, 650);
    occupied.push([x, textY]);
  }
  markBeijing(view, geometry, false);

  if (illumination > 0.24) {
    label(view, `太阳光 → 土星 · ${geometry.sunDistance.toFixed(2)} AU`,
      compact ? width / 2 : width * 0.67, height - (compact ? 50 : 54), warm, compact ? 11 : 13);
  }
  if (reflection > 0.24) {
    label(view, `土星反射光 → 地球 · ${geometry.earthDistance.toFixed(2)} AU`,
      compact ? width / 2 : width * 0.67, height - (compact ? 32 : 34), cool, compact ? 11 : 13);
  }
  const takeaway = reflection > 0.72 ? "从地球看，土星受光面几乎全亮" : "位置按星历 · 大小放大、距离压缩";
  label(view, takeaway, width / 2, height - 13, "#d9e6f2", compact ? 11 : 12);
  if (!compact) label(view, "位置按星历 · 大小和距离为示意", width * 0.2, height - 39, muted, 12);
}

export function createTourSaturnSystem(container, { onTake, onChange } = {}) {
  const canvas = document.createElement("canvas");
  const inset = document.createElement("canvas");
  canvas.className = "tour-saturn-system";
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none";
  canvas.setAttribute("role", "img");
  inset.className = "tour-saturn-earth-view";
  inset.style.cssText = "position:absolute;left:clamp(8px,2vw,26px);bottom:12px;width:clamp(66px,12vw,134px);height:clamp(57px,8vw,93px);border:1px solid #93b3cf46;border-radius:8px;z-index:1;pointer-events:none";
  inset.setAttribute("aria-hidden", "true");
  canvas.hidden = inset.hidden = true;
  container.append(canvas, inset);
  const draw = createObjectPainter(canvas);
  const drawInset = createObjectPainter(inset);
  let currentTime;
  let geometry;
  let shown;
  let orbit = neutralOrbit;
  let resetFrame = 0;

  const controls = createSaturnOrbitControls(canvas, {
    onTake,
    onChange(next) {
      cancelAnimationFrame(resetFrame);
      resetFrame = 0;
      orbit = next;
      paint();
      onChange?.(next);
    },
  });

  function resetView(immediate = false) {
    controls.reset();
    cancelAnimationFrame(resetFrame);
    resetFrame = 0;
    const from = orbit;
    if (immediate || !shown || shown.reduced) {
      orbit = neutralOrbit;
      if (!immediate) paint();
      return;
    }
    const started = performance.now();
    const animate = (now) => {
      const time = Math.min(1, (now - started) / 520);
      const rest = (1 - time) ** 3;
      orbit = { yaw: from.yaw * rest, pitch: from.pitch * rest, zoom: mix(1, from.zoom, rest) };
      paint();
      resetFrame = time < 1 ? requestAnimationFrame(animate) : 0;
    };
    resetFrame = requestAnimationFrame(animate);
  }

  function paint() {
    if (!shown || !canvas.clientWidth || !canvas.clientHeight) return;
    const { phase, progress, reduced, illumination, reflection } = shown;
    const { clientWidth: width, clientHeight: height } = canvas;
    const { camera, planets, packet } = shotPose(geometry, phase, progress, reduced, width, height);
    if (phase === "orbit") {
      camera.yaw += orbit.yaw;
      camera.pitch = clamp(camera.pitch + orbit.pitch, -1.4, 1.4);
      camera.zoom *= orbit.zoom;
    }
    const scene = planets === 1 ? geometry.scene : {
      lines: planets ? geometry.scene.lines.map((line) => ({ ...line, alpha: line.alpha * planets })) : [],
      spheres: geometry.scene.spheres.flatMap((body) => body.texture === "earth" ? [body]
        : planets ? [{ ...body, alpha: planets }] : []),
    };
    const view = draw(scene, camera);
    if (!view) return;
    if (planets) drawFrontRings(view, geometry, planets);
    if (phase === "orbit" || (phase === "depart" && progress >= 0.96)) {
      annotate(view, geometry, illumination, reflection);
    } else if (phase === "return" && !reduced && progress < 0.82) {
      followReflection(view, geometry, packet);
    } else {
      earthAtmosphere(view, geometry);
      markBeijing(view, geometry, true);
      if (phase === "depart" && progress >= 0.28 && progress <= 0.69) markSunDirection(view, geometry);
      if (reduced || (phase === "depart" && progress > 0.17 && progress < 0.76) || (phase === "return" && progress < 0.95)) {
        label(view, phase === "return" ? "土星反射的光抵达北京夜侧" : "北京在地球背向太阳的一侧",
          width / 2, height - 16, cool);
      }
    }
    inset.hidden = phase !== "orbit" || reflection <= 0.72;
    if (!inset.hidden) {
      const closeView = drawInset(geometry.inset.scene, geometry.inset.camera);
      if (closeView) {
        drawFrontRings(closeView, geometry.inset);
        label(closeView, "地球视角", closeView.width / 2, closeView.height - 10, cool, closeView.width < 90 ? 10 : 12);
      }
    }
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    render(phase, progress, reduced, { opacity = 1, illumination = 0, reflection = 0, date, interactive = false } = {}) {
      if (!supportedPhases.includes(phase) || opacity <= 0) {
        controls.setEnabled(false);
        if (shown) resetView(true);
        canvas.hidden = inset.hidden = true;
        delete canvas.dataset.phase;
        delete canvas.dataset.interactive;
        shown = null;
        return;
      }
      const timestamp = date == null ? exampleTime : new Date(date).getTime();
      if (timestamp !== currentTime) {
        currentTime = timestamp;
        geometry = ephemeris(new Date(timestamp));
        shown = null;
      }
      const canExplore = phase === "orbit" && interactive;
      controls.setEnabled(canExplore);
      if (shown?.phase !== phase || shown?.interactive !== canExplore) {
        const lit = (100 * geometry.phase).toFixed(3);
        const description = phase === "depart" ? "镜头从北京的地表逐渐拉到地球外，北京在地球背向太阳的夜侧。"
          : phase === "return" ? "镜头沿土星反射的光回到北京的夜侧。"
            : `太阳、地球、土星在同一时刻的三维位置。阳光到达土星，部分光反射回地球。从地球看土星的受光比例约 ${lit}%。`;
        const controlsHint = canExplore ? "拖动或按方向键转动，按加号或减号缩放。" : "";
        canvas.setAttribute("aria-label", description + "天体大小放大，距离压缩。" + controlsHint);
        canvas.toggleAttribute("data-interactive", canExplore);
      }
      canvas.dataset.phase = phase;
      canvas.hidden = false;
      canvas.style.opacity = opacity;
      inset.style.opacity = opacity;
      const pose = Math.round(clamp(progress, 0, 1) * 150) / 150;
      const incident = reduced ? Number(illumination > 0) : clamp(illumination, 0, 1);
      const reflected = reduced ? Number(reflection > 0) : clamp(reflection, 0, 1);
      if (shown?.phase === phase && shown.progress === pose && shown.reduced === reduced &&
          shown.illumination === incident && shown.reflection === reflected && shown.interactive === canExplore) return;
      shown = { phase, progress: pose, reduced, illumination: incident, reflection: reflected, interactive: canExplore };
      paint();
    },
    resetView,
    dispose() {
      cancelAnimationFrame(resetFrame);
      controls.dispose();
      resize.disconnect();
      canvas.remove();
      inset.remove();
    },
  };
}
