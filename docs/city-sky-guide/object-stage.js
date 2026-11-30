import { surface } from "./chart.js";
import { clamp } from "./perspective.js";
import { planetObject, samplePlanetTexture } from "./planet-objects.js";
import { galaxyObject } from "./galaxy-objects.js";

const turns = Math.PI * 2;
const center = [0, 0, 0];
const defaultCamera = { yaw: -0.32, pitch: 0.35, zoom: 1 };
const crustRadius = 0.995;
const outerCoreRadius = 0.547;
const innerCoreRadius = 0.192;

const interiorColors = {
  inner: [249, 218, 144],
  outer: [225, 139, 70],
  mantle: [168, 78, 63],
  crust: [200, 175, 125],
};

function frame(box, camera) {
  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);
  const [cx, cy, cz] = camera.target ?? center;
  const { width, height } = box;
  const focal = Math.min(width * 1.3, height * 1.61) * camera.zoom;
  const distance = camera.distance ?? 3.25;
  const near = Math.min(1.05, distance / 3);
  const centerY = height * (camera.centerY ?? 0.5);
  return {
    ...box,
    project([x, y, z]) {
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      const horizontal = dx * cosYaw + dz * sinYaw;
      const longitudinal = dz * cosYaw - dx * sinYaw;
      const vertical = dy * cosPitch - longitudinal * sinPitch;
      const depth = dy * sinPitch + longitudinal * cosPitch;
      const scale = focal / Math.max(near, distance - depth);
      return [width / 2 + horizontal * scale, centerY - vertical * scale, scale, depth];
    },
    worldNormal(x, y, z) {
      const axial = z * cosPitch - y * sinPitch;
      return [
        x * cosYaw - axial * sinYaw,
        y * cosPitch + z * sinPitch,
        x * sinYaw + axial * cosYaw,
      ];
    },
  };
}

function rgb({ ctx }, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, turns);
  ctx.fillStyle = color;
  ctx.fill();
}

function backdrop(view) {
  const { ctx, width, height } = view;
  const glow = ctx.createRadialGradient(width * .49, height * .48, 0,
    width * .5, height * .49, Math.max(width * .7, height * .69));
  glow.addColorStop(0, "#1a2a40");
  glow.addColorStop(1, "#070d19");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

function pointCloud(view, points) {
  const { ctx, width, height } = view;
  for (const { position, size = 1, color, alpha = .8 } of points) {
    const [x, y] = view.project(position);
    if (x < 0 || y < 0 || x > width || y > height) continue;
    ctx.globalAlpha = alpha;
    rgb(view, x, y, Math.max(.4, size), color);
  }
  ctx.globalAlpha = 1;
}

function paths(view, lines) {
  const { ctx } = view;
  for (const line of lines) {
    if (!line.points.length) continue;
    ctx.globalAlpha = line.alpha ?? 1;
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.width ?? 1;
    ctx.setLineDash(line.dashed ? [4, 4] : []);
    ctx.beginPath();
    for (const [i, point] of line.points.entries()) {
      const [x, y] = view.project(point);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function sliceRadius(point, direction) {
  if (point[0] <= 0 || point[2] <= 0) return null;
  let t = Infinity;
  for (const axis of [0, 2]) {
    if (direction[axis] > 0.00001) t = Math.min(t, point[axis] / direction[axis]);
  }
  if (!Number.isFinite(t)) return null;
  const depth = Math.hypot(...point.map((value, axis) => value - direction[axis] * t));
  return depth <= 1 ? depth : -1;
}

function sectionColor(radius) {
  if (radius < innerCoreRadius) return interiorColors.inner;
  if (radius < outerCoreRadius) return interiorColors.outer;
  if (radius < crustRadius) return interiorColors.mantle;
  return interiorColors.crust;
}

function textureSphere(view, buffer, body, screen, cutaway) {
  const { ctx } = view;
  const [x, y, radius] = screen;
  const size = Math.round(clamp(radius * 1.75, 26, 156));
  if (buffer.width !== size) buffer.width = buffer.height = size;
  const bitmap = buffer.getContext("2d");
  const image = bitmap.createImageData(size, size);
  const direction = cutaway ? view.worldNormal(0, 0, 1) : null;
  for (let py = 0; py < size; py++) {
    const oy = 1 - (py + .5) * 2 / size;
    for (let px = 0; px < size; px++) {
      const ox = (px + .5) * 2 / size - 1;
      const disc = 1 - ox * ox - oy * oy;
      if (disc <= 0) continue;
      const depth = Math.sqrt(disc);
      const point = view.worldNormal(ox, oy, depth);
      const section = cutaway ? sliceRadius(point, direction) : null;
      if (section === -1) continue;
      const normal = body.textureDirection?.(point) ?? point;
      const color = section === null
        ? samplePlanetTexture(body.texture, Math.atan2(normal[2], normal[0]), Math.asin(clamp(normal[1], -1, 1)))
        : sectionColor(section);
      if (!color) continue;
      const lit = body.lightDirection
        ? point[0] * body.lightDirection[0] + point[1] * body.lightDirection[1] + point[2] * body.lightDirection[2]
        : undefined;
      const light = section !== null ? .87 + .13 * depth : body.glow ? .82 + .18 * depth :
        lit === undefined ? .36 + .64 * Math.max(0, -ox * .43 + oy * .38 + depth * .82) :
        .09 + .91 * Math.max(0, lit) ** .69;
      const pixel = (py * size + px) * 4;
      image.data[pixel] = color[0] * light;
      image.data[pixel + 1] = color[1] * light;
      image.data[pixel + 2] = color[2] * light;
      image.data[pixel + 3] = 255;
    }
  }
  bitmap.putImageData(image, 0, 0);
  ctx.drawImage(buffer, x - radius, y - radius, radius * 2, radius * 2);
}

function spheres(view, sphereList, buffer, cutaway) {
  const { ctx, width, height } = view;
  const projected = sphereList.map((sphere) => ({ sphere, point: view.project(sphere.position) }));
  projected.sort((a, b) => a.point[3] - b.point[3]);
  for (const { sphere, point: [x, y, scale] } of projected) {
    const radius = Math.max(1.4, scale * sphere.radius);
    if (x + radius < 0 || y + radius < 0 || x - radius > width || y - radius > height) continue;
    ctx.globalAlpha = sphere.alpha ?? 1;
    if (sphere.glow) {
      const halo = ctx.createRadialGradient(x, y, radius * .28, x, y, radius * 1.72);
      halo.addColorStop(0, sphere.color + "75");
      halo.addColorStop(1, sphere.color + "00");
      rgb(view, x, y, radius * 1.72, halo);
    }
    if (sphere.texture && radius >= 6)
      textureSphere(view, buffer, sphere, [x, y, radius], cutaway && sphere.texture === "earth");
    else {
      const tint = ctx.createRadialGradient(x - radius * .27, y - radius * .3, 0, x, y, radius * 1.05);
      tint.addColorStop(0, "#e7edf4");
      tint.addColorStop(.35, sphere.color);
      tint.addColorStop(1, sphere.glow ? sphere.color : "#17283b");
      rgb(view, x, y, radius, tint);
    }
  }
  ctx.globalAlpha = 1;
}

function drawLabels(view, labels) {
  const { ctx, width, height } = view;
  const occupied = [];
  const ordered = [...labels].sort((a, b) => Number(Boolean(b.emphasized)) - Number(Boolean(a.emphasized)));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const label of ordered) {
    const [x, y] = view.project(label.position);
    if (x < 0 || y < 0 || x > width || y > height) continue;
    ctx.font = (label.emphasized ? "650 13px" : "500 12px") + ' "Microsoft YaHei", sans-serif';
    const span = ctx.measureText(label.text).width / 2 + 5;
    const left = clamp(x, span, width - span);
    let top = clamp(y - 13, 13, height - 13);
    const overlaps = () => occupied.some(([ox, oy, wide]) =>
      Math.abs(left - ox) < span + wide && Math.abs(top - oy) < 15);
    if (overlaps()) top = clamp(y + 17, 13, height - 13);
    if (overlaps()) continue;
    occupied.push([left, top, span]);
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#080f1e";
    ctx.strokeText(label.text, left, top);
    ctx.fillStyle = label.color ?? "#dbe9f5";
    ctx.fillText(label.text, left, top);
  }
}

export function createObjectPainter(canvas) {
  const buffer = document.createElement("canvas");
  return (scene, camera, cutaway = false) => {
    const box = surface(canvas);
    if (!box || !scene) return null;
    const view = frame(box, camera);
    backdrop(view);
    paths(view, scene.lines ?? []);
    pointCloud(view, scene.points ?? []);
    spheres(view, scene.spheres ?? [], buffer, cutaway);
    drawLabels(view, scene.labels ?? []);
    return view;
  };
}

export function createObjectStage(canvas) {
  const draw = createObjectPainter(canvas);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let scene = null;
  let camera = { ...defaultCamera };
  let cutaway = false;
  let transition = null;
  let raf = 0;
  let drag = null;

  function paint(now) {
    raf = 0;
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    if (scene && transition) {
      const progress = clamp((now - transition.started) / 780, 0, 1);
      const remaining = (1 - progress) ** 3;
      camera.zoom = transition.zoom * (1 + .62 * remaining);
      camera.target = transition.focus.map((coordinate) => coordinate * remaining);
      if (progress === 1) transition = null;
      else schedule();
    }
    draw(scene, camera, cutaway);
  }

  function schedule() {
    if (!raf) raf = requestAnimationFrame(paint);
  }

  function reset() {
    transition = null;
    camera = cutaway ? { ...defaultCamera, yaw: -.58, pitch: .28 } : { ...defaultCamera, ...scene?.view };
    schedule();
  }

  function show(id, { focusId, pullBack = false } = {}) {
    scene = planetObject(id, focusId) ?? galaxyObject(id, focusId);
    cutaway = false;
    reset();
    if (pullBack && !reduced.matches) transition = {
      started: performance.now(), zoom: camera.zoom, focus: scene?.focusPosition ?? center,
    };
  }

  function rotate(yaw, pitch) {
    transition = null;
    camera.yaw += yaw;
    camera.pitch = clamp(camera.pitch + pitch, -1.45, 1.45);
    schedule();
  }

  function zoom(factor) {
    transition = null;
    camera.zoom = clamp(camera.zoom * factor, .55, 2.55);
    schedule();
  }

  function down(event) {
    if (event.button !== 0 || drag) return;
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  }

  function move(event) {
    if (drag?.pointer !== event.pointerId) return;
    rotate((event.clientX - drag.x) * .009, (event.clientY - drag.y) * .009);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }

  function release(event) {
    if (drag?.pointer === event.pointerId) drag = null;
  }

  function wheel(event) {
    if (document.activeElement !== canvas) return;
    event.preventDefault();
    zoom(Math.exp(-Math.sign(event.deltaY) * .12));
  }

  const keyActions = {
    ArrowLeft: () => rotate(-.13, 0),
    ArrowRight: () => rotate(.13, 0),
    ArrowUp: () => rotate(0, -.13),
    ArrowDown: () => rotate(0, .13),
    "+": () => zoom(1.14),
    "=": () => zoom(1.14),
    "-": () => zoom(1 / 1.14),
    Home: reset,
  };

  function key(event) {
    const action = keyActions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  const listeners = [
    ["pointerdown", down], ["pointermove", move], ["pointerup", release],
    ["pointercancel", release], ["lostpointercapture", release],
    ["wheel", wheel, { passive: false }], ["keydown", key],
  ];
  for (const listener of listeners) canvas.addEventListener(...listener);
  const resize = new ResizeObserver(schedule);
  resize.observe(canvas);
  return {
    show,
    reset,
    rotate,
    zoom,
    interior(on) {
      cutaway = on;
      reset();
    },
    dispose() {
      cancelAnimationFrame(raf);
      resize.disconnect();
      for (const listener of listeners) canvas.removeEventListener(...listener);
    },
  };
}
