import { planetOrbits } from "./data/cosmic-scale.js";
import { createObjectPainter } from "./object-stage.js";
import { planetObject, solarOrbitRadius } from "./planet-objects.js";
import { clamp } from "./perspective.js";

const tau = Math.PI * 2;
const gold = "#f9e0a0";
const muted = "#b9cada";
const base = planetObject("solar-system");
const bodies = new Map(base.spheres.map((body) => [body.id, body]));
const solarPlanets = planetOrbits.map((planet, index) => ({ ...planet, order: index + 1 }));
const planetsById = new Map(solarPlanets.map((planet) => [planet.id, planet]));
const stops = ["sun", ...planetsById.keys(), "kuiper", "oort"];
const names = { sun: "太阳", ...Object.fromEntries(solarPlanets.map(({ id, name }) => [id, name])) };
const orbitLines = base.lines.filter(({ points }) => points.length > 2 && points[1][1] === 0);
const saturnRings = base.lines.find(({ points }) => points.length > 2 && points[1][1] !== 0);
const notes = {
  mercury: "最靠近太阳的行星 · 有岩石表面",
  venus: "浓厚的大气让金星成为表面最热的行星",
  earth: "1 天文单位约等于日地平均距离",
  mars: "表面的氧化铁让火星呈红色",
  jupiter: "太阳系最大的行星 · 气态巨行星",
  saturn: "环由大量冰粒和岩石碎屑组成",
  uranus: "冰巨行星 · 自转轴几乎躺在轨道面上",
  neptune: "八颗行星中离太阳最远的一颗 · 冰巨行星",
};
const regionNotes = {
  sun: ["太阳 · 太阳系唯一的恒星", "行星轨道按从太阳由近到远的顺序展开"],
  kuiper: ["柯伊伯带主体 · 约 30–50 天文单位", "海王星轨道外的一圈冰质小天体"],
  oort: ["奥尔特云 · 推测存在的球状冰体云", "内缘约 2,000–5,000 AU · 外缘约 1 万–10 万 AU"],
};

function orbit(radius) {
  return Array.from({ length: 81 }, (_, i) => {
    const angle = i / 80 * tau;
    return [Math.cos(angle) * radius, 0, Math.sin(angle) * radius];
  });
}

const neptuneRadius = solarOrbitRadius(planetOrbits.at(-1).au);
const kuiperOuterRadius = solarOrbitRadius(50);
const kuiperBoundary = orbit(kuiperOuterRadius);
const kuiperObjects = Array.from({ length: 220 }, (_, i) => {
  const angle = i * 2.399963;
  const radius = neptuneRadius + (kuiperOuterRadius - neptuneRadius) * ((i * 17) % 43) / 43;
  return {
    position: [Math.cos(angle) * radius, 0.05 * Math.sin(i * 13), Math.sin(angle) * radius],
    color: "#8ac4df", size: i % 8 === 0 ? 1.35 : 0.8, alpha: i % 7 === 0 ? 0.65 : 0.35,
  };
});
const cloudRadius = 1.46;
const cloudShell = [orbit(cloudRadius), orbit(cloudRadius).map(([x, , z]) => [x, z, 0]),
  orbit(cloudRadius).map(([x, , z]) => [0, x, z])];
const cloudObjects = Array.from({ length: 1150 }, (_, i) => {
  const angle = i * 2.399963;
  const y = 1 - 2 * (i + 0.5) / 1150;
  const plane = Math.sqrt(1 - y * y);
  const radius = cloudRadius * (0.71 + 0.29 * ((i * 39) % 97) / 96);
  return {
    position: [Math.cos(angle) * plane * radius, y * radius, Math.sin(angle) * plane * radius],
    color: i % 13 === 0 ? "#d6eef4" : "#8eb8dd",
    size: i % 11 === 0 ? 1.3 : 0.7,
    alpha: i % 8 === 0 ? 0.68 : 0.34,
  };
});

function model(focus) {
  const highlightBelt = focus === "kuiper";
  const visibleCount = planetsById.get(focus)?.order ?? (focus === "sun" ? 0 : 8);
  const lines = orbitLines.map((line, i) => ({
    ...line,
    alpha: i + 1 === visibleCount ? 0.85 : i < visibleCount ? 0.33 : 0.10,
  }));
  const selected = bodies.get(focus);
  if (selected && focus !== "sun") {
    lines.push({ points: [bodies.get("sun").position, selected.position],
      color: selected.color, alpha: 0.54, dashed: true });
  }
  if (visibleCount >= 6) lines.push(saturnRings);
  const points = visibleCount >= 5 ? base.points.slice() : [];
  if (visibleCount === 8) {
    points.push(...kuiperObjects.map((object) =>
      highlightBelt ? { ...object, size: object.size + 0.32, alpha: object.alpha + 0.18 } : object));
    lines.push({ points: kuiperBoundary, color: "#80bdcb", alpha: highlightBelt ? 0.76 : 0.27, dashed: true });
  }
  const spheres = base.spheres.map((body, index) => {
    const introduced = index <= visibleCount;
    const radius = body.id === focus
      ? body.id === "sun" ? 0.15 : Math.max(0.047, body.radius)
      : body.radius;
    return {
      ...body, radius, glow: body.id === "sun", texture: introduced ? body.texture : undefined,
      alpha: introduced ? 1 : 0.28,
    };
  });
  return { spheres, lines, points };
}

function cloudModel(t, inner) {
  const scale = 1 - 0.86 * t;
  const fromSun = (position) => position.map((value) => scale * value);
  const fadeIn = clamp((t - 0.07) / 0.88, 0, 1);
  return {
    spheres: inner.spheres.map((body) => ({ ...body, position: fromSun(body.position), radius: body.radius * scale,
      alpha: body.id === "sun" ? body.alpha : body.alpha * (1 - fadeIn) })),
    lines: [
      ...inner.lines.map((line) => ({ ...line, points: line.points.map(fromSun), alpha: line.alpha * (1 - 0.41 * fadeIn) })),
      ...cloudShell.map((points) => ({ points, color: "#8fb7d2", alpha: 0.25 * fadeIn, dashed: true })),
    ],
    points: [
      ...inner.points.map((object) => ({ ...object, position: fromSun(object.position), alpha: object.alpha * (1 - fadeIn) })),
      ...cloudObjects.map((object) => ({ ...object, alpha: object.alpha * fadeIn })),
    ],
  };
}

function write(ctx, text, x, y, { color = muted, size = 12, align = "center" } = {}) {
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.font = `${size}px "Microsoft YaHei", sans-serif`;
  ctx.strokeStyle = "#07111d";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function annotate({ ctx, width, height, project }, focus, poseMix) {
  const planet = planetsById.get(focus);
  const visible = focus === "kuiper" ? ["sun", "neptune"]
    : planet ? [focus, "sun"] : ["sun"];
  const [sunX, sunY, solarScale] = project(bodies.get("sun").position);
  let avoidLeft = false;
  for (const id of visible) {
    const body = bodies.get(id);
    const [x, y, scale] = project(body.position);
    const active = id === focus;
    const radius = active ? (id === "sun" ? 0.15 : Math.max(0.047, body.radius)) : body.radius;
    const r = radius * scale;
    const color = active ? gold : body.color;
    const overlapsSun = Boolean(active && planet && Math.hypot(x - sunX, y - sunY) < solarScale * 0.113 + 22);
    const side = x >= sunX ? 1 : -1;
    const offset = overlapsSun ? side * 34 : 0;
    const labelX = clamp(x + offset, 30, width - 30);
    const labelY = clamp(y + (id === "sun" && planet ? r + 13 : -r - 14), 66, height - 64);
    if (active) {
      ctx.strokeStyle = gold;
      ctx.globalAlpha = 0.55 + poseMix * 0.45;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, r + 4.5, 0, tau);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (offset) {
      ctx.strokeStyle = "#f9e0a0b0";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + side * r, y);
      ctx.lineTo(labelX - side * 13, labelY + 7);
      ctx.stroke();
    }
    write(ctx, names[id], labelX, labelY, { color, size: active ? 14 : 12 });
    if (active && labelX < 145 && labelY < 77) avoidLeft = true;
  }
  return avoidLeft;
}

function sequenceRail({ ctx, width, height }, active) {
  const spacing = Math.min(72, (width - 18) / solarPlanets.length);
  const first = (width - spacing * (solarPlanets.length - 1)) / 2;
  const y = height - 53;
  const current = planetsById.get(active)?.order ?? 0;
  ctx.strokeStyle = "#52718870";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(first, y - 9);
  ctx.lineTo(width - first, y - 9);
  ctx.stroke();
  for (const { id, name, order } of solarPlanets) {
    const x = first + (order - 1) * spacing;
    const color = id === active ? gold : order < current ? "#bdd0df" : "#849db0";
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y - 9, id === active ? 3 : 1.5, 0, tau);
    ctx.fill();
    write(ctx, name, x, y, { color, size: width < 390 ? 10 : 12 });
  }
}

function cameraAt(focus, progress, compact) {
  const planet = planetsById.get(focus);
  const radial = planet ? solarOrbitRadius(planet.au) / neptuneRadius : 0;
  const yaw = -0.47 + 0.61 * progress;
  if (focus === "oort") return { yaw: -0.55 + 0.76 * progress, pitch: 0.36, zoom: compact ? 0.42 : 0.55, target: [0, -0.17, 0] };
  if (focus === "kuiper")
    return { yaw, pitch: 0.77, zoom: compact ? 0.78 : 0.93, target: [0, -0.12, 0] };
  const [x, , z] = bodies.get(focus)?.position ?? [0, 0, 0];
  const pitch = 0.59 + 0.17 * radial;
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
  return {
    yaw,
    pitch,
    zoom: (compact ? 1.98 : 2.25) - (compact ? 1.1 : 1.18) * radial,
    target: [x * 0.33, -0.04 - depth * Math.tan(pitch) * 0.57, z * 0.33],
  };
}

function cameraFor(focus, progress, compact, t) {
  const index = stops.indexOf(focus);
  const from = cameraAt(stops[Math.max(0, index - 1)], progress, compact);
  const to = cameraAt(focus, progress, compact);
  return {
    yaw: from.yaw + (to.yaw - from.yaw) * t,
    pitch: from.pitch + (to.pitch - from.pitch) * t,
    zoom: from.zoom + (to.zoom - from.zoom) * t,
    target: from.target.map((value, axis) => value + (to.target[axis] - value) * t),
  };
}

function caption(focus) {
  const planet = planetsById.get(focus);
  return planet ? [
    `${planet.name} · 第 ${planet.order} 颗行星 · 约 ${planet.au} AU`,
    notes[focus],
  ] : regionNotes[focus];
}

export function createTourSolarSystemScene(container) {
  const canvas = document.createElement("canvas");
  canvas.className = "tour-solar-system-scene";
  canvas.setAttribute("role", "img");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none";
  canvas.hidden = true;
  container.append(canvas);

  const draw = createObjectPainter(canvas);
  const prepared = new Map();
  let state;

  function paint() {
    if (!state) return;
    const { progress, focus, transition } = state;
    const compact = canvas.clientHeight < 260;
    const eased = transition ** 2 * (3 - 2 * transition);
    const oort = focus === "oort";
    const scene = prepared.get(oort ? "kuiper" : focus);
    const view = draw(oort ? cloudModel(eased, scene) : scene, cameraFor(focus, progress, compact, eased));
    if (!view) return;
    const { ctx, width, height } = view;
    const footer = ctx.createLinearGradient(0, height - 72, 0, height - 13);
    footer.addColorStop(0, "#0a122000");
    footer.addColorStop(1, "#0a1220f5");
    ctx.fillStyle = footer;
    ctx.fillRect(0, height - 72, width, 72);
    let avoidLeft = false;
    if (oort) {
      const [sunX, sunY] = view.project(bodies.get("sun").position);
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "#f9e0a0a0";
      ctx.beginPath();
      ctx.moveTo(sunX, sunY + 5);
      ctx.lineTo(sunX, sunY + 17);
      ctx.stroke();
      write(ctx, "中央亮点是太阳", sunX, sunY + 26, { color: gold });
    } else {
      avoidLeft = annotate(view, focus, eased);
      if (focus === "sun" || planetsById.has(focus)) sequenceRail(view, focus);
    }
    write(ctx, "轨道间距与天体大小为示意", avoidLeft ? width - 13 : width < 680 ? 13 : 44,
      width < 680 ? 61 : 82, { size: 11, align: avoidLeft ? "right" : "left" });
    const [title, detail] = caption(focus);
    write(ctx, title, width / 2, height - 32, { color: gold, size: 13 });
    write(ctx, detail, width / 2, height - 15, { size: width < 360 ? 11 : 12 });
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);

  return {
    render(phase, progress, reduced, { opacity = 1, focus = "sun", focusProgress = 1 } = {}) {
      if (phase !== "system" || opacity <= 0) {
        canvas.hidden = true;
        delete canvas.dataset.phase;
        delete canvas.dataset.focus;
        state = null;
        return;
      }
      if (!stops.includes(focus)) focus = "sun";
      const key = focus === "oort" ? "kuiper" : focus;
      if (!prepared.has(key)) prepared.set(key, model(key));
      if (state?.focus !== focus) {
        canvas.dataset.focus = focus;
        canvas.setAttribute("aria-label", `太阳系三维示意。${caption(focus).join("。")}。轨道间距与天体大小为示意。`);
      }
      canvas.dataset.phase = phase;
      canvas.hidden = false;
      canvas.style.opacity = opacity;
      const step = reduced ? 0.5 : Math.round(clamp(progress, 0, 1) * 220) / 220;
      const transition = reduced ? 1 : Math.round(clamp(focusProgress, 0, 1) * 36) / 36;
      if (state?.progress === step && state.transition === transition && state.focus === focus) return;
      state = { progress: step, transition, focus };
      paint();
    },
    dispose() {
      resize.disconnect();
      canvas.remove();
    },
  };
}
