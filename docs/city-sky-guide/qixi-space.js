import { createObjectPainter } from "./object-stage.js";
import { clamp, frame, world } from "./perspective.js";

export const qixiStars = [
  { id: 91262, name: "织女星", group: "天琴座", ly: 25.045, display: "约 25 光年", color: "#a6d7ff" },
  { id: 97649, name: "牛郎星", group: "天鹰座", ly: 16.730, display: "约 17 光年", color: "#ffdfab" },
  { id: 102098, name: "天津四", group: "天鹅座", ly: 2029, display: "约 2030 光年", color: "#c6bdff" },
];

const home = [0, 0, 0];
const extent = 2.2;
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const share = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((value, i) => share(value, b[i], t));
const ease = (t) => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1));

export function createQixiSpace(canvas, sky, skyPose, onRotate) {
  const draw = createObjectPainter(canvas);
  const basis = frame(skyPose, 1, 1);
  const vectors = qixiStars.map(({ id }) => {
    const { az, alt } = sky.byId.get(id);
    const heading = world(az, alt);
    return [dot(heading, basis.right), dot(heading, basis.up), -dot(heading, basis.forward)];
  });
  const nearby = Math.hypot(...vectors[0].map((n, i) => n * qixiStars[0].ly - vectors[1][i] * qixiStars[1].ly));
  let mode = "compressed";
  let showRays = false;
  let focus;
  let pose = { pull: 1, turn: 1 };
  let rotation = { yaw: 0, pitch: 0, zoom: 1 };
  let drag;

  function modelPoint({ ly }, i) {
    const far = qixiStars[2].ly;
    const radius = mode === "compressed" ? Math.log1p(ly / 4) / Math.log1p(far / 4) * extent
      : mode === "linear" ? ly / far * extent : ly / qixiStars[0].ly * 1.26;
    return { position: vectors[i].map((n) => radius * n), radius };
  }

  function paint() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const pull = ease(pose.pull);
    const turn = ease(pose.turn) * pull;
    const data = (mode === "nearby" ? qixiStars.slice(0, 2) : qixiStars)
      .map((star, i) => ({ ...star, ...modelPoint(star, i) }));
    const sideTarget = mode === "nearby"
      ? mix(home, data[0].position, 0.45)
      : mix(home, data.at(-1).position, 0.42);
    const focal = Math.min(width * 1.3, height * 1.61);
    const earthZoom = (height / (2 * Math.tan(skyPose.fov * Math.PI / 360))) / focal;
    const sideZoom = Math.min(1.02, width * (mode === "nearby" ? 1.15 : 0.98) / focal);
    const camera = {
      yaw: turn * 1.26 + rotation.yaw, pitch: turn * 0.17 + rotation.pitch,
      zoom: share(earthZoom, sideZoom, pull) * rotation.zoom,
      target: mix(home, sideTarget, pull),
      distance: share(0.0001, mode === "nearby" ? 2.4 : 3.02, pull),
    };
    const drawEarth = pull > 0.17;
    const lines = [];
    if (showRays && drawEarth) {
      for (const { position, color } of data)
        lines.push({ points: [home, position], color, alpha: 0.6, dashed: true });
    }
    if (pull < 0.64) {
      lines.push({ points: [...data.map(({ position }) => position), data[0].position],
        color: "#f0cb86", alpha: 0.63 * (1 - pull / 0.64), width: 1.35 });
    }
    const farView = mode === "linear" && pull > 0.65;
    if (drawEarth && pull > 0.72) {
      const span = mode === "nearby" ? 1.25 : extent * 0.92;
      for (const z of [-span, -span * 0.5, 0, span * 0.5]) {
        lines.push({ points: [[-span * 0.7, -0.30, z], [span * 0.7, -0.30, z]], color: "#7895c52d" });
      }
      for (const x of [-0.6, 0, 0.6]) {
        lines.push({ points: [[span * x, -0.30, -span], [span * x, -0.30, span * 0.5]], color: "#7895c52d" });
      }
    }
    const points = data.map(({ position, color, radius, id }) => ({
      position, color, radius: Math.min(0.039, Math.max(pull * 0.0035, radius * 0.012) + (focus === id ? pull * 0.012 : 0)),
      glow: true,
    }));
    const labels = data.filter(({ id }) => !farView || id === qixiStars[2].id).map(({ position, id, name, color }) => ({
      position, text: name, color, emphasized: id === focus,
    }));
    if (drawEarth) {
      points.push({ position: home, radius: 0.038 * clamp((pull - 0.15) / 0.68, 0.1, 1), color: "#67a9ee", texture: "earth" });
      labels.push({ position: home, text: farView ? "太阳系附近 · 近星重叠" : "地球 · 观测起点", color: "#a7e6ff", emphasized: true });
    }
    draw({ lines, spheres: points, labels }, camera);
  }

  function set(options) {
    if (options.mode !== undefined) mode = options.mode;
    if (options.showRays !== undefined) showRays = options.showRays;
    if (options.focus !== undefined) focus = options.focus;
    if (options.pose) pose = options.pose;
    if (options.reset) rotation = { yaw: 0, pitch: 0, zoom: 1 };
    paint();
  }

  function rotate(yaw, pitch, zoom = 1) {
    onRotate();
    if (pose.pull < 0.6) {
      pose = { pull: 1, turn: 1 };
      rotation = { yaw: 0, pitch: 0, zoom: 1 };
    }
    rotation.yaw += yaw;
    rotation.pitch = clamp(rotation.pitch + pitch, -1.44, 1.26);
    rotation.zoom = clamp(rotation.zoom * zoom, 0.65, 1.7);
    paint();
  }

  canvas.onpointerdown = (event) => {
    if (event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    canvas.classList.add("is-dragging");
  };
  canvas.onpointermove = (event) => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    rotate(dx * 0.009, dy * 0.009);
    drag.x = event.clientX;
    drag.y = event.clientY;
  };
  canvas.onlostpointercapture = () => { drag = null; canvas.classList.remove("is-dragging"); };
  canvas.onkeydown = (event) => {
    const move = {
      ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12],
      "+": [0, 0, 1.14], "=": [0, 0, 1.14], "-": [0, 0, 1 / 1.14],
    }[event.key];
    if (!move) return;
    event.preventDefault();
    rotate(...move);
  };
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return { set, nearby, dispose: () => resize.disconnect() };
}
