import { surface } from "./chart.js";
import { galaxyObject } from "./galaxy-objects.js";
import { clamp } from "./perspective.js";

const tau = Math.PI * 2;
const gold = "#f6d199";
const cyan = "#8de2ef";
const gray = "#a5b9d3";
const axisHeight = -0.50;
const origin = { title: "太阳系", position: 0 };
const ruler = (distance) => Math.log10(1 + distance / 10_000);
const labels = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
export const galaxyDistanceText = (distance) => `${labels.format(distance / 10_000)} 万光年`;

function projectPoint(width, height, { center, yaw, pitch, zoom }) {
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);
  const focal = Math.min(width * 1.08, height * 1.56) * zoom;
  return ([x, y, z]) => {
    const long = (x - center) * sinYaw + z * cosYaw;
    const up = y * cosPitch - long * sinPitch;
    const depth = y * sinPitch + long * cosPitch;
    const scale = focal / Math.max(1.1, 2.8 - depth);
    return [width * 0.50 + ((x - center) * cosYaw - z * sinYaw) * scale,
      height * 0.44 - up * scale, scale];
  };
}

function dot(ctx, x, y, size, color) {
  ctx.beginPath();
  ctx.arc(x, y, size, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function segment(ctx, project, from, to, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...project(from).slice(0, 2));
  ctx.lineTo(...project(to).slice(0, 2));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function note(ctx, text, x, y, color, size, align = "left") {
  ctx.textBaseline = "middle";
  ctx.textAlign = align;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function pointerLabel(ctx, width, height, [x, y], label, color, side) {
  if (x < 7 || x > width - 7 || y < 8 || y > height - 72) return;
  const size = width < 450 ? 12 : 14;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const labelWidth = ctx.measureText(label).width + 14;
  const left = clamp(x + (side < 0 ? -labelWidth - 12 : 12), 7, width - labelWidth - 7);
  const top = clamp(y - 24, 89, height - 79);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(left + (side < 0 ? labelWidth : 0), top + 11);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(left, top, labelWidth, 22, 5);
  ctx.fillStyle = "#0b1627f5";
  ctx.fill();
  ctx.strokeStyle = "#a8c8ec65";
  ctx.stroke();
  note(ctx, label, left + 7, top + 11.5, color, size);
}

function solarInset(ctx, width, earthBased) {
  const compact = width < 450;
  const insetWidth = compact ? 142 : 188;
  const left = width - insetWidth - (compact ? 10 : 15);
  const top = 10;
  const orbitX = left + insetWidth * 0.40;
  const orbitY = top + 39;
  const orbitRadius = insetWidth * 0.32;
  const earthX = orbitX + orbitRadius;
  ctx.beginPath();
  ctx.roundRect(left, top, insetWidth, 72, 8);
  ctx.fillStyle = "#0a1424f2";
  ctx.fill();
  ctx.strokeStyle = earthBased ? "#8de2ef8c" : "#a8c8ec65";
  ctx.lineWidth = 1;
  ctx.stroke();
  note(ctx, "太阳系局部 · 放大示意", left + 9, top + 13, "#b9cce4", 11);
  ctx.beginPath();
  ctx.ellipse(orbitX, orbitY, orbitRadius, 10, 0, 0, tau);
  ctx.strokeStyle = "#91b3d47a";
  ctx.stroke();
  dot(ctx, orbitX, orbitY, 11.5, "#f5b45a30");
  dot(ctx, orbitX, orbitY, 7.2, gold);
  dot(ctx, earthX, orbitY, earthBased ? 11 : 8, "#8de2ef40");
  dot(ctx, earthX, orbitY, 5.5, "#6ab9ef");
  dot(ctx, earthX - 1.2, orbitY - 1, 2, "#9ce0c9");
  note(ctx, "太阳", orbitX, top + 60, gold, 11, "center");
  note(ctx, earthBased ? "地球 · 起点" : "地球", earthX, top + 60, cyan, 11, "center");
}

function drawBackdrop(ctx, width, height) {
  const glow = ctx.createRadialGradient(width * 0.52, height * 0.39, 0,
    width * 0.52, height * 0.39, Math.max(width, height) * 0.66);
  glow.addColorStop(0, "#1a304c");
  glow.addColorStop(0.62, "#0c172b");
  glow.addColorStop(1, "#050b16");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

function modelAt({ id, position }, index) {
  const mesh = galaxyObject(id);
  // The Milky Way schematic keeps the Sun inside its disk. Other galaxies use
  // icon-sized meshes because only their positions on the ruler encode distance.
  const radius = index === 0 ? position / mesh.spheres[0].position[0] : 0.22;
  const points = mesh.points.filter((_, n) => n % 5 === 0);
  return { position, radius, points };
}

function drawMesh(ctx, project, mesh, radius, opacity) {
  for (const { position: [x, y, z], color, size, alpha } of mesh.points) {
    const [px, py, factor] = project([mesh.position - x * radius, y * radius, z * radius]);
    ctx.globalAlpha = alpha * opacity;
    dot(ctx, px, py, clamp(size * factor * radius * 0.011, 0.55, 2.2), color);
  }
  ctx.globalAlpha = 1;
}

// Index -1 is our solar system, then the case order supplied by the lesson.
// Distances are a one-dimensional comparison, not galactic sky coordinates.
export function createGalaxyDistanceScene(canvas, cases) {
  const stops = cases.map((entry) => ({ ...entry, position: ruler(entry.distanceLy) }));
  const models = stops.map(modelAt);
  const border = ruler(stops.at(-1).distanceLy * 2);
  const ticks = [100_000, 1_000_000, 10_000_000].map(ruler);
  let beat = { from: -1, to: 0, progress: 0, reducedMotion: false };
  let orbitYaw = 0;
  let orbitPitch = 0;
  let gesture;
  let description;

  canvas.setAttribute("role", "img");
  canvas.tabIndex = 0;
  canvas.style.touchAction = "pan-y";

  function draw() {
    const box = surface(canvas);
    if (!box) return;
    const { ctx, width, height } = box;
    const { from, to, progress, reducedMotion, comparison = false, showRoute = false, earthBased = to > 0 } = beat;
    const start = stops[from] ?? origin;
    const target = stops[to] ?? origin;
    const raw = reducedMotion ? Number(progress > 0) : clamp(progress, 0, 1);
    const fraction = raw * raw * (3 - 2 * raw);
    const reference = start.position + fraction * (target.position - start.position);
    const pulse = Math.sin(Math.PI * fraction);
    const current = comparison || fraction >= 0.46 ? target : start;
    const firstLeg = from < 0;
    const focal = Math.min(width * 1.08, height * 1.56);
    const reach = Math.max(stops[0].position, reference);
    // Keep Earth and the active endpoint within the same frame at the far stops.
    const fit = Math.min(1.08, 0.61 * width * 2.8 / (focal * reach));
    const project = projectPoint(width, height, {
      center: comparison ? reach / 2 : reference + (firstLeg ? 0.06 : 0.03),
      yaw: (comparison ? 0.15 : 0.12 + (firstLeg ? fraction * 0.24 : -0.11 * pulse)) + orbitYaw,
      pitch: (comparison ? 0.49 : firstLeg ? 0.49 + fraction * 0.21 : 0.51 + 0.19 * pulse) + orbitPitch,
      zoom: comparison ? fit : firstLeg ? 1.16 - fraction * 0.22 : 1 - 0.18 * pulse,
    });

    drawBackdrop(ctx, width, height);
    for (const [offset, color] of [[-0.45, "#57739334"], [0.45, "#57739334"], [0, "#6a91b878"]]) {
      segment(ctx, project, [0, axisHeight, offset], [border, axisHeight, offset], color);
    }
    for (const position of ticks) {
      segment(ctx, project, [position, axisHeight, -0.45], [position, axisHeight, 0.45], "#607b9c47");
    }
    if (showRoute) segment(ctx, project, [origin.position, axisHeight, 0], [target.position, axisHeight, 0], "#f6d19980", 1.4);
    const measured = showRoute ? Math.min(reference, target.position) : reference;
    segment(ctx, project, [origin.position, axisHeight, 0], [measured, axisHeight, 0], gold, 2.2);

    for (const [index, model] of models.entries()) {
      const emphasis = clamp(1 - Math.abs(reference - model.position) / 0.55, 0, 1);
      const radius = index === 0 ? model.radius : model.radius * (0.35 + 0.65 * emphasis);
      drawMesh(ctx, project, model, radius, index === 0 ? 0.68 : 0.38 + 0.62 * emphasis);
    }

    for (const entry of [origin, ...stops]) {
      const onAxis = [entry.position, axisHeight, 0];
      segment(ctx, project, onAxis, [entry.position, 0, 0], "#abc3df54");
      const [x, y] = project(onAxis);
      const active = entry === current;
      dot(ctx, x, y, active ? 5 : 3, active ? gold : gray);
    }

    const startingPoint = project([origin.position, 0, 0]);
    const [sunX, sunY] = startingPoint;
    dot(ctx, sunX, sunY, 11, "#8de2ef27");
    dot(ctx, sunX, sunY, 4, cyan);
    const [pointX, pointY] = project([measured, axisHeight, 0]);
    dot(ctx, pointX, pointY, 10, "#f6d19921");
    dot(ctx, pointX, pointY, 3.6, gold);

    pointerLabel(ctx, width, height, startingPoint, earthBased ? "地球 · 起点" : "太阳系 · 起点", cyan, -1);
    if (current !== origin) {
      const center = project([current.position, 0, 0]);
      dot(ctx, center[0], center[1], 6.5, "#f6d19936");
      dot(ctx, center[0], center[1], 2.8, gold);
      pointerLabel(ctx, width, height, center, current === stops[0] ? "银河系银心" : current.title, gold, 1);
    }
    solarInset(ctx, width, earthBased);

    const margin = width < 450 ? 15 : 22;
    const mainSize = width < 450 ? 20 : 25;
    const compact = height < 225;
    const labelY = height - (compact ? 48 : 72);
    note(ctx, "距离示意 · 对数刻度", margin, 23, gray, 12);
    const distance = current === origin ? "银河系内部的出发点"
      : current === stops[0] ? `太阳系到银心约 ${galaxyDistanceText(current.distanceLy)}`
        : `距地球约 ${galaxyDistanceText(current.distanceLy)}`;
    if (!comparison) {
      note(ctx, current.title, margin, labelY, gold, mainSize);
      note(ctx, distance, margin, labelY + (compact ? 23 : 27), "#deebfc", 14);
      if (!compact) note(ctx, "轨迹比较远近 · 星系大小和方位为示意", margin, height - 17, gray, 11);
    }
    const basis = earthBased ? "从太阳系内的地球量起" : "以银河系内的太阳系为起点";
    const summary = `${current.title}，${distance}。${basis}。右上角的太阳系放大示意标出太阳和地球。对数尺用来比较距离。可按方向键调整视角。`;
    if (summary !== description) canvas.setAttribute("aria-label", summary);
    description = summary;
  }

  function orbit(dx, dy) {
    orbitYaw = clamp(orbitYaw + dx, -0.82, 0.82);
    orbitPitch = clamp(orbitPitch + dy, -0.38, 0.44);
    draw();
  }

  function start(event) {
    if (event.button !== 0 || gesture) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  }

  function move(event) {
    if (event.pointerId !== gesture?.id) return;
    orbit((event.clientX - gesture.x) * 0.009, (gesture.y - event.clientY) * 0.007);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
  }

  function end(event) {
    if (event.pointerId === gesture?.id) gesture = undefined;
  }

  const arrows = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.10], ArrowDown: [0, -0.10] };
  function key(event) {
    if (!Object.hasOwn(arrows, event.key)) return;
    event.preventDefault();
    orbit(...arrows[event.key]);
  }

  const events = { pointerdown: start, pointermove: move, lostpointercapture: end, keydown: key };
  for (const [event, handle] of Object.entries(events)) canvas.addEventListener(event, handle);
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  draw();
  return {
    render(next) {
      beat = next;
      draw();
    },
    dispose() {
      resize.disconnect();
      for (const [event, handle] of Object.entries(events)) canvas.removeEventListener(event, handle);
    },
  };
}
