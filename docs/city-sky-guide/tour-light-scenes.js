import { surface } from "./chart.js";
import { clamp } from "./perspective.js";
import { getPlanetTexture } from "./planet-objects.js";

const turn = Math.PI * 2;
const rayColor = "#b4ddff";
const labelColor = "#dbeaff";
const font = '12px "Microsoft YaHei", sans-serif';

function caption({ ctx, width, height }, text, offset, color) {
  const x = width / 2;
  const y = height - offset;
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const half = ctx.measureText(text).width / 2;
  ctx.fillStyle = "#08111fe8";
  ctx.beginPath();
  ctx.roundRect(x - half - 7, y - 9, half * 2 + 14, 18, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 0.5);
}

function photosphere({ ctx, x, y, radius }, buffer, angle) {
  const size = Math.round(clamp(radius * 1.75, 24, 168));
  if (buffer.width !== size) buffer.width = buffer.height = size;
  const painter = buffer.getContext("2d");
  const image = painter.createImageData(size, size);
  // A procedural stellar surface tinted blue-white for this B-type star.
  const { width, height, data } = getPlanetTexture("sun");
  for (let row = 0; row < size; row++) {
    const ny = 1 - 2 * (row + 0.5) / size;
    const lat = Math.asin(ny);
    const v = Math.floor(height * (0.5 - lat / Math.PI));
    for (let col = 0; col < size; col++) {
      const nx = 2 * (col + 0.5) / size - 1;
      const depth = 1 - nx * nx - ny * ny;
      if (depth <= 0) continue;
      const nz = Math.sqrt(depth);
      const lon = Math.atan2(nz, nx) + angle;
      const u = Math.floor(width * (((lon / turn + 0.5) % 1 + 1) % 1));
      const pixel = (row * size + col) * 4;
      const pattern = Math.sin(lon * 5.5 + Math.sin(lat * 9)) * Math.cos(lat * 5 - lon * 1.5);
      const detail = (data[(v * width + u) * 3 + 1] - 182) * 0.57 + pattern * 7;
      const limb = 0.73 + 0.27 * nz;
      image.data[pixel] = (207 + detail * 2.3) * limb;
      image.data[pixel + 1] = (230 + detail * 1.5) * limb;
      image.data[pixel + 2] = (252 + detail * 0.7) * (0.88 + 0.12 * nz);
      image.data[pixel + 3] = 255 * Math.min(1, depth * size * 0.4);
    }
  }
  painter.putImageData(image, 0, 0);
  ctx.drawImage(buffer, x - radius, y - radius, radius * 2, radius * 2);
}

function rays({ ctx, width, height, x, y, radius }, illumination, seconds, reduced) {
  if (!illumination) return;
  ctx.save();
  ctx.globalAlpha = illumination;
  ctx.strokeStyle = rayColor;
  ctx.fillStyle = rayColor;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 11; i++) {
    const angle = turn * i / 11 + 0.14;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const start = radius * (i % 2 ? 1.01 : 0.93);
    const span = radius * (0.45 + 0.25 * illumination);
    const end = start + span;
    const tx = x + dx * end;
    const ty = y + dy * end;
    if (tx < 10 || tx > width - 10 || ty < 60 || ty > height - 51) continue;
    ctx.beginPath();
    ctx.moveTo(x + dx * start, y + dy * start);
    ctx.lineTo(tx, ty);
    for (const bend of [-0.48, 0.48]) {
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 6 * Math.cos(angle + bend), ty - 6 * Math.sin(angle + bend));
    }
    ctx.stroke();
    if (reduced) continue;
    const moving = start + span * ((seconds * 0.75 + i * 0.16) % 1);
    ctx.beginPath();
    ctx.arc(x + dx * moving, y + dy * moving, 1.7, 0, turn);
    ctx.fill();
  }
  ctx.restore();
}

export function createTourStellarCloseup(container) {
  const canvas = document.createElement("canvas");
  const buffer = document.createElement("canvas");
  canvas.className = "tour-light-scene";
  canvas.style.cssText = "position:absolute;inset:0;z-index:1;width:100%;height:100%;pointer-events:none";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "沿北京星图里壁宿一的真实方向放大。壁宿一是银河系中的自发光恒星。视差估算距地球约三百九十光年。");
  canvas.hidden = true;
  container.append(canvas);
  let state;

  function paint() {
    if (!state) return;
    const box = surface(canvas);
    if (!box) return;
    const { ctx, width, height } = box;
    const { seconds, reduced, zoom, illumination } = state;
    const radius = Math.min(width * 0.24, height * 0.25) * zoom;
    const x = width / 2;
    const y = height / 2;
    const view = { ...box, x, y, radius };
    ctx.fillStyle = "#07142546";
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(x, y, radius * 0.64, x, y, radius * 1.85);
    glow.addColorStop(0, "#75acffd0");
    glow.addColorStop(0.37, "#4a85df4a");
    glow.addColorStop(1, "#356ac600");
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
    photosphere(view, buffer, reduced ? 0 : seconds * 0.18);
    rays(view, illumination, seconds, reduced);
    caption(view, "沿这条视线 · 距地球约 390 光年", 39, labelColor);
    caption(view, illumination > 0.25 ? "可见光从恒星表面向外发出" : "银河系 · 太阳系外的恒星", 18, rayColor);
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    render(phase, seconds, reduced, { opacity = 1, zoom = 1, illumination = 1 } = {}) {
      if (phase !== "star" || opacity <= 0) {
        canvas.hidden = true;
        delete canvas.dataset.phase;
        state = null;
        return;
      }
      canvas.dataset.phase = phase;
      canvas.hidden = false;
      canvas.style.opacity = opacity;
      const elapsed = reduced ? 0 : Math.floor(seconds * 20) / 20;
      if (state?.seconds === elapsed && state.reduced === reduced &&
          state.zoom === zoom && state.illumination === illumination) return;
      state = { seconds: elapsed, reduced, zoom, illumination };
      paint();
    },
    dispose() {
      resize.disconnect();
      canvas.remove();
    },
  };
}
