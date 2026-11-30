import { surface } from "./chart.js";
import { clamp } from "./perspective.js";

const restWavelength = 2.1661; // Brackett gamma absorption, in micrometers.
const lightSpeed = 299792.458; // km/s

// Do et al. (2019), Data S1, columns 1, 4 and 5.
// https://authors.library.caltech.edu/records/sgk8r-c8d85#files
// Column 4 is the measured spectroscopic observable c · (λ - λ₀) / λ₀.
const samples = {
  red: { date: "2018-03-30", velocity: 3978, uncertainty: 20 },
  blue: { date: "2018-09-16", velocity: -1811, uncertainty: 18 },
};

const ink = "#e2ebf5";
const muted = "#a8bacf";
const red = "#ffad98";
const blue = "#8de6ff";
const grid = "#32475e";
const wavelengths = [2.145, 2.155, 2.165, 2.175, 2.185, 2.195, 2.205];
const formatNumber = new Intl.NumberFormat("zh-CN");
const wave = (velocity) => restWavelength * (1 + velocity / lightSpeed);
const signed = (value) => `${value < 0 ? "−" : "+"}${formatNumber.format(Math.abs(value))}`;

function label(ctx, value, x, y, { color = ink, size = 12, align = "left", weight = 500 } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Microsoft YaHei", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function line(ctx, x1, y1, x2, y2, color, dashed = false) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.setLineDash(dashed ? [4, 4] : []);
  ctx.lineWidth = 1;
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function absorption(ctx, left, right, baseline, center, scale, color) {
  const depth = Math.min(30, scale * 13);
  const spread = Math.max(4, scale * 4.8);
  const trace = new Path2D();
  for (let x = left; x <= right; x += 2) {
    const offset = (x - center) / spread;
    const y = baseline + depth * Math.exp(-0.5 * offset ** 2);
    if (x === left) trace.moveTo(x, y);
    else trace.lineTo(x, y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke(trace);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(center, baseline + depth, 3, 0, Math.PI * 2);
  ctx.fill();
}

function arrow(ctx, from, to, y, color) {
  const direction = Math.sign(to - from);
  if (Math.abs(to - from) < 8) return;
  line(ctx, from + direction * 2, y, to - direction * 3, y, color);
  ctx.beginPath();
  ctx.moveTo(to - direction * 4, y);
  ctx.lineTo(to - direction * 11, y - 4);
  ctx.lineTo(to - direction * 11, y + 4);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawSpectrum(canvas, scene) {
  const frame = surface(canvas);
  if (!frame) return;
  const { ctx, width, height } = frame;
  const { sample, fraction } = scene;
  const compact = width < 430;
  const padding = compact ? 19 : 32;
  const left = Math.max(padding, (width - 760) / 2);
  const right = width - left;
  const top = Math.max(41, height * 0.13);
  const axis = height - (compact ? 69 : 78);
  const span = Math.max(80, axis - top);
  const labY = top + span * 0.19;
  const arrowY = top + span * 0.49;
  const observationY = top + span * 0.75;
  const scale = clamp(span / 116, 0.80, 2.35);
  const project = (wavelength) => left + (right - left) * (wavelength - 2.143) / (2.207 - 2.143);
  const restX = project(restWavelength);
  const target = samples[sample];
  const fromWave = sample === "blue" ? wave(samples.red.velocity) : restWavelength;
  const amount = fraction * fraction * (3 - 2 * fraction);
  const focus = target ? fromWave + (wave(target.velocity) - fromWave) * amount : restWavelength;
  const focusX = project(focus);
  const color = focus >= restWavelength ? red : blue;

  line(ctx, left, axis, right, axis, grid);
  for (const [index, wavelength] of wavelengths.entries()) {
    const x = project(wavelength);
    const major = !compact || index % 2 === 0;
    line(ctx, x, axis, x, axis + (major ? 5 : 3), grid);
    if (major) label(ctx, wavelength.toFixed(3), x, axis + 14, { color: muted, size: 10, align: "center" });
  }
  label(ctx, "波长 μm", (left + right) / 2, axis + 28, { color: muted, size: 10, align: "center" });

  line(ctx, restX, labY, restX, axis, "#d7e2f5a0", true);
  label(ctx, "实验室波长", left, top + 1, { size: compact ? 12 : 14 });
  label(ctx, "2.1661 μm", right, top + 1, { align: "right", size: compact ? 12 : 14 });
  absorption(ctx, left, right, labY, restX, scale, "#c8d6e7");

  if (target) {
    line(ctx, focusX, arrowY - 4, focusX, axis, `${color}b5`, true);
    arrow(ctx, restX, focusX, arrowY, color);
    if (fraction >= 1) {
      const shift = focus - restWavelength;
      const signedShift = `${shift < 0 ? "−" : "+"}${Math.abs(shift).toFixed(4)} μm`;
      label(ctx, signedShift, (restX + focusX) / 2, arrowY - 12, { color, align: "center", size: compact ? 10 : 12 });
    }
    label(ctx, "S2 吸收线示意", left, observationY - 16, { color, size: compact ? 12 : 14 });
    label(ctx, `${focus.toFixed(4)} μm`, right, observationY - 16, { color, align: "right", size: compact ? 12 : 14 });
    absorption(ctx, left, right, observationY, focusX, scale, color);
  }

  const settled = target && fraction >= 1;
  const formula = "波长偏移 ÷ 基准波长 × 光速 ≈ 视线速度";
  const summary = settled
    ? `${target.date}  ${target.velocity > 0 ? "红移 · 远离" : "蓝移 · 靠近"}  ${signed(target.velocity)} km/s`
    : "氢的 Brγ 吸收线 · 先找到静止时的基准";
  const footerY = height - 23;
  label(ctx, summary, width / 2, footerY, { color: settled ? color : muted, size: compact ? 12 : 15, align: "center", weight: 650 });
  label(ctx, settled ? formula : target ? "观察同一条线相对基准移动的方向和距离" : "谱线的凹口标出这种氢吸收光的位置", width / 2, height - 7,
    { color: muted, size: compact ? 10 : 11, align: "center" });
}

function spectrumState(progress, sample, reduced) {
  if (sample === "rest" || (!sample && progress < 0.16)) return { sample: "rest", fraction: 1 };
  if (sample) return { sample, fraction: reduced ? 1 : clamp(progress, 0, 1) };
  const stage = progress < 0.68 ? "red" : "blue";
  const entered = stage === "blue" ? 0.68 : 0.16;
  return { sample: stage, fraction: reduced ? 1 : clamp((progress - entered) / 0.10, 0, 1) };
}

export function createS2Spectrum(host) {
  const ownsCanvas = !(host instanceof HTMLCanvasElement);
  const canvas = ownsCanvas ? document.createElement("canvas") : host;
  if (ownsCanvas) host.append(canvas);
  canvas.setAttribute("role", "img");
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  let scene;
  const paint = () => scene && drawSpectrum(canvas, scene);
  const size = new ResizeObserver(paint);
  size.observe(canvas);

  return {
    render(progress, { reduced = false, sample } = {}) {
      const next = spectrumState(progress, sample, reduced);
      const changed = scene?.sample !== next.sample;
      if (!changed && scene.fraction === next.fraction) return;
      scene = next;
      if (changed) {
        const target = samples[next.sample];
        canvas.dataset.spectrum = next.sample;
        if (target) {
          canvas.dataset.epoch = target.date;
          canvas.dataset.velocity = target.velocity;
          canvas.setAttribute("aria-label", `S2 吸收线位移示意。实验室波长 2.1661 微米。${target.date} 对应 ${wave(target.velocity).toFixed(4)} 微米，实测视线速度 ${signed(target.velocity)} 千米每秒，测量不确定度 ${target.uncertainty} 千米每秒。正值代表远离，负值代表靠近。`);
        } else {
          delete canvas.dataset.epoch;
          delete canvas.dataset.velocity;
          canvas.setAttribute("aria-label", "S2 光谱示意。氢的 Brγ 吸收线在实验室里位于 2.1661 微米，用于对照波长位移。");
        }
      }
      paint();
    },
    dispose() {
      size.disconnect();
      if (ownsCanvas) canvas.remove();
    },
  };
}
