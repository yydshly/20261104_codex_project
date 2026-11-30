import { surface } from "./chart.js";
import { frame, world } from "./perspective.js";
import { setupLook } from "./look-controls.js";
import { skyColor } from "./sky.js";

// Distances from a person on the pillow, in metres. The same sky ray can
// hit the ceiling or a wall, so the pattern stays connected across corners.
const room = { west: -1.56, east: 1.56, south: -1.15, north: 1.6, floor: -0.64, ceiling: 1.96 };
const faceNames = { west: "西墙", east: "东墙", south: "南墙", north: "北墙", ceiling: "天花板" };
const empty = () => {};

function hitRoom(direction) {
  const [x, y, z] = direction;
  const horizontal = x >= 0 ? "east" : "west";
  const vertical = y >= 0 ? "north" : "south";
  const surfaces = [[horizontal, room[horizontal] / x], [vertical, room[vertical] / y], ["ceiling", room.ceiling / z]];
  const [face, distance] = surfaces.reduce((min, item) => item[1] > 0 && item[1] < min[1] ? item : min, [null, Infinity]);
  return { face, point: direction.map((axis) => axis * distance) };
}

export function createRoomView(canvas, sky, channels) {
  const stars = sky.visible.filter(({ kind, alt }) => kind === "恒星" && alt > 0).map((star) => ({
    ...hitRoom(world(star.az, star.alt)),
    id: star.id,
    size: Math.max(0.42, 1.55 - star.mag * 0.22),
    color: skyColor(star),
    opacity: Math.max(0.2, Math.min(0.88, 0.87 - star.mag * 0.1)),
  }));
  const marks = new Map(channels.map((star) => [star.key, { ...star, ...stars.find(({ id }) => id === star.hip) }]));
  const belt = sky.byId.get(channels[1].hip);
  const shoulder = sky.byId.get(channels[3].hip);
  const initial = { az: belt?.az ?? 145, alt: ((belt?.alt ?? 30) + (shoulder?.alt ?? 53)) / 2, fov: 67 };
  const view = { ...initial };
  const edges = roomEdges();
  let active = null;
  let disposed = false;

  function redraw() {
    if (disposed) return;
    const box = surface(canvas);
    if (!box) return;
    const { ctx, width, height } = box;
    const camera = frame(view, width, height);
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#0c1627");
    background.addColorStop(1, "#060a13");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    ctx.lineWidth = 1;
    ctx.strokeStyle = "#324361";
    for (const edge of edges) strokeEdge(ctx, camera.project, edge);

    for (const star of stars) {
      const pixel = camera.project(star.point);
      if (!pixel || pixel[0] < 0 || pixel[0] > width || pixel[1] < 0 || pixel[1] > height) continue;
      ctx.globalAlpha = star.opacity;
      dot(ctx, pixel, star.size, star.color);
    }
    ctx.globalAlpha = 1;
    for (const star of marks.values()) {
      if (!star.point) continue;
      const pixel = camera.project(star.point);
      if (!pixel || pixel[0] < 0 || pixel[0] > width || pixel[1] < 0 || pixel[1] > height) continue;
      const focused = star.key === active;
      if (focused) {
        const halo = ctx.createRadialGradient(...pixel, 2, ...pixel, 23);
        halo.addColorStop(0, star.key === "betelgeuse" ? "#ffb6759a" : "#aed3ffa3");
        halo.addColorStop(1, "#0000");
        dot(ctx, pixel, 23, halo);
      }
      dot(ctx, pixel, focused ? 4.1 : 2.0, star.color);
      if (focused) {
        ctx.font = '600 14px "Microsoft YaHei", sans-serif';
        ctx.textAlign = pixel[0] + 80 < width ? "left" : "right";
        const dx = ctx.textAlign === "left" ? 13 : -13;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#060b14";
        ctx.strokeText(star.name, pixel[0] + dx, pixel[1] - 9);
        ctx.fillStyle = star.color;
        ctx.fillText(star.name, pixel[0] + dx, pixel[1] - 9);
      }
    }
  }

  const look = setupLook(canvas, view, redraw, empty, empty, empty, { minFov: 45, maxFov: 94 });
  const resize = new ResizeObserver(redraw);
  resize.observe(canvas);
  return {
    surfaceName(key) { return faceNames[marks.get(key)?.face] ?? "地平线下"; },
    focus(key) {
      active = key;
      redraw();
    },
    reset() { look.aim(initial); },
    dispose() { disposed = true; look.stop(); resize.disconnect(); },
  };
}

function roomEdges() {
  const corners = [
    [room.west, room.south], [room.east, room.south],
    [room.east, room.north], [room.west, room.north],
  ];
  return corners.flatMap((corner, index) => [
    [[...corner, room.floor], [...corner, room.ceiling]],
    [[...corner, room.ceiling], [...corners[(index + 1) % corners.length], room.ceiling]],
  ]);
}

function strokeEdge(ctx, project, [from, to]) {
  let connected = false;
  ctx.beginPath();
  for (let i = 0; i <= 22; i++) {
    const point = project(from.map((axis, index) => axis + (to[index] - axis) * i / 22));
    if (point) {
      if (connected) ctx.lineTo(...point);
      else ctx.moveTo(...point);
    }
    connected = !!point;
  }
  ctx.stroke();
}

function dot(ctx, [x, y], radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
