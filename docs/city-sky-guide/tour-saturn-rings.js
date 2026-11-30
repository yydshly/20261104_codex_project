import { surface } from "./chart.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { createSaturnOrbitControls } from "./tour-saturn-controls.js";

const tau = Math.PI * 2;
const openTilt = Math.PI * 0.16;
const neutralOrbit = { yaw: 0, pitch: 0, zoom: 1 };
const supportedPhases = ["telescope", "manuscript", "rings"];
const saturn = { spheres: [{ id: "saturn", position: [0, 0, 0], radius: 1, texture: "saturn", color: "#ead0a1" }] };
// Radii in Saturn equatorial radii, based on the NASA Saturnian Rings Fact Sheet.
const ringBands = [
  [1.239, 1.44, "#8c756c", 0.43], [1.45, 1.526, "#ab8d7c", 0.57],
  [1.526, 1.625, "#ddc1a0", 0.75], [1.625, 1.78, "#ddbe92", 0.93],
  [1.78, 1.91, "#ecc698", 0.8], [1.91, 1.95, "#c0a086", 0.65],
  [2.03, 2.214, "#c5a88d", 0.82], [2.22, 2.27, "#d9bda3", 0.69],
];
const lastRadius = ringBands.at(-1)[1];
const asset = (name) => new URL(`./assets/${name}`, import.meta.url).href;
const glow = "#f2d49c";
const muted = "#b5c9e1";
const mix = (from, to, t) => from + (to - from) * t;
const smooth = (value) => value * value * (3 - 2 * value);
const ramp = (progress, from, to) => smooth(clamp((progress - from) / (to - from), 0, 1));

function addImage(parent, file, description, className) {
  const image = document.createElement("img");
  image.className = className;
  image.src = asset(file);
  image.alt = description;
  image.decoding = "async";
  parent.append(image);
  return image;
}

function createManuscript() {
  const figure = document.createElement("figure");
  figure.className = "tour-saturn-manuscript";
  figure.hidden = true;
  const page = addImage(figure, "saturn-galileo-1610.webp", "伽利略在 1610 年 7 月 30 日写的信，信中绘有三个相邻的圆。", "tour-saturn-manuscript-page");
  const info = document.createElement("figcaption");
  info.className = "tour-saturn-manuscript-info";
  const caption = document.createElement("div");
  caption.innerHTML = '<strong>伽利略的信</strong><span>1610 年 7 月 30 日</span>';
  info.append(caption);
  const detail = addImage(info, "saturn-galileo-1610-detail.webp", "手稿局部：一个较大的圆，两边各有一个较小的圆。", "tour-saturn-manuscript-detail");
  const credit = document.createElement("small");
  credit.textContent = "佛罗伦萨国家中央图书馆 · Ms. Gal. 86, f. 42";
  info.append(credit);
  figure.append(info);
  for (const image of [page, detail]) {
    image.onerror = () => { credit.textContent = "馆藏扫描暂不可用，可打开手稿原件查看。"; };
  }
  return figure;
}

function createEvidence() {
  const figure = document.createElement("figure");
  figure.className = "tour-saturn-ring-evidence";
  figure.hidden = true;
  addImage(figure, "saturn-huygens-1659.webp", "惠更斯的土星环图版，同一个环从不同角度看呈现形状变化。", "tour-saturn-evidence-image");
  const caption = document.createElement("figcaption");
  caption.textContent = "惠更斯《土星系统》1659 · 苏黎世联邦理工学院图书馆";
  figure.append(caption);
  return figure;
}

function disc(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = fill;
  ctx.fill();
}

function text(view, content, bottom, color = muted) {
  const { ctx, width, height } = view;
  const y = height - bottom;
  ctx.font = '500 12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const half = ctx.measureText(content).width / 2;
  ctx.fillStyle = "#081221ea";
  ctx.beginPath();
  ctx.roundRect(width / 2 - half - 7, y - 9, half * 2 + 14, 18, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(content, width / 2, y);
}

function paintTelescope(view, year, progress, reduced) {
  const { ctx, width, height } = view;
  const x = width / 2;
  const y = height * 0.49;
  const magnified = year === 1612 || reduced ? 1 : ramp(progress, 0.08, 0.87);
  const lens = Math.min(width * 0.37, height * 0.34) * mix(0.73, 1, magnified);
  const background = ctx.createRadialGradient(x, y, 0, x, y, Math.max(width, height) * 0.6);
  background.addColorStop(0, "#152235");
  background.addColorStop(1, "#070e1a");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const field = ctx.createRadialGradient(x, y, lens * 0.28, x, y, lens);
  field.addColorStop(0, "#141b22");
  field.addColorStop(0.84, "#090d12");
  field.addColorStop(1, "#03060a");
  disc(ctx, x, y, lens, field);
  ctx.strokeStyle = "#9e846568";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(x, y, lens, 0, tau);
  ctx.stroke();
  for (const [dx, dy, alpha] of [[-0.48, -0.31, 0.32], [0.59, -0.28, 0.23], [0.34, 0.52, 0.18], [-0.32, 0.61, 0.26]]) {
    ctx.globalAlpha = alpha;
    disc(ctx, x + dx * lens, y + dy * lens, 1, "#b9c8c7");
  }
  ctx.globalAlpha = 1;
  const radius = mix(1.75, lens * 0.25, magnified);
  ctx.save();
  ctx.shadowBlur = mix(5, 12, magnified);
  ctx.shadowColor = "#c9bc826a";
  if (year === 1610 && magnified > 0.32) {
    ctx.globalAlpha = ramp(magnified, 0.32, 0.79) * 0.79;
    for (const side of [-1, 1]) {
      const ear = ctx.createRadialGradient(x + side * radius * 1.26, y, radius * 0.16,
        x + side * radius * 1.26, y, radius * 0.66);
      ear.addColorStop(0, "#e0c994");
      ear.addColorStop(1, "#b7a07400");
      disc(ctx, x + side * radius * 1.26, y, radius * 0.66, ear);
    }
  }
  ctx.globalAlpha = 1;
  const planet = ctx.createRadialGradient(x - radius * 0.19, y - radius * 0.16, 0, x, y, radius * 1.13);
  planet.addColorStop(0, "#f5dfad");
  planet.addColorStop(0.72, "#cbb181");
  planet.addColorStop(1, "#8e784e00");
  disc(ctx, x, y, radius * 1.13, planet);
  ctx.restore();
  text(view, `${year} · 望远镜视野示意`, 34, glow);
  text(view, year === 1612 ? "两侧的凸起几乎看不见" : "模糊的土星两侧像各有一个小天体", 14);
}

function projectionRing(view, radius, begin, finish, backwards = false) {
  for (let index = 0; index <= 48; index += 1) {
    const angle = mix(begin, finish, (backwards ? 48 - index : index) / 48);
    const [x, y] = view.project([Math.cos(angle) * radius, 0, Math.sin(angle) * radius]);
    if (index === 0 && !backwards) view.ctx.moveTo(x, y);
    else view.ctx.lineTo(x, y);
  }
}

function drawRingHalf(view, yaw, front) {
  const { ctx } = view;
  const begin = yaw + (front ? 0 : Math.PI);
  const finish = begin + Math.PI;
  for (const [inner, outer, color, alpha] of ringBands) {
    ctx.fillStyle = color;
    ctx.globalAlpha = (front ? 1 : 0.87) * alpha;
    ctx.beginPath();
    projectionRing(view, outer, begin, finish);
    projectionRing(view, inner, begin, finish, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRings(view, yaw, pitch) {
  const { ctx, width, height } = view;
  const [x, y, scale] = view.project([0, 0, 0]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.moveTo(x + scale, y);
  ctx.arc(x, y, scale, 0, tau);
  ctx.clip("evenodd");
  drawRingHalf(view, yaw, false);
  if (Math.abs(pitch) < 0.014) {
    // The plane collapses to one line at zero inclination. Keep the faint edge visible
    // at the current model's resolution, rather than enlarging the ring thickness.
    ctx.strokeStyle = "#dbc8ad7d";
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(x - lastRadius * scale, y);
    ctx.lineTo(x + lastRadius * scale, y);
    ctx.stroke();
  }
  ctx.restore();
  drawRingHalf(view, yaw, true);
}

function paintPlanet(canvas, draw, state, orbit) {
  const { clientHeight: height, clientWidth: width } = canvas;
  if (!height || !width) return;
  const animated = state.reduced ? Number(state.progress >= 0.52) : smooth(state.progress);
  const pitch = clamp((state.tilt ?? openTilt * (1 - animated)) + orbit.pitch, -1.4, 1.4);
  const yaw = -0.16 + animated * 0.21 + orbit.yaw;
  const opening = Math.max(1, lastRadius * Math.abs(Math.sin(pitch)));
  const compactEvidence = state.evidence && width < 620;
  const radius = Math.min(width * 0.162, height * 0.237, height * (compactEvidence ? 0.16 : 0.234) / opening);
  const distance = 9;
  const zoom = (radius * distance / Math.min(width * 1.3, height * 1.61)) * orbit.zoom;
  const view = draw(saturn, { yaw, pitch, zoom, distance, centerY: compactEvidence ? 0.393 : 0.48 });
  if (!view) return;
  drawRings(view, yaw, pitch);
  const angle = Math.round(Math.abs(pitch) * 180 / Math.PI);
  canvas.dataset.ringAngle = angle;
  if (state.evidence && width < 920) return;
  text(view, `视线与环面夹角 ${angle}°`, 36, glow);
  text(view, angle < 2 ? "贴着环面看，薄环几乎只剩一条线" : state.interactive ? "上下拖动，改变看向环面的角度" : "同一圈薄环随视角变宽或变窄", 16);
}

export function createTourSaturnRings(container, { onTake } = {}) {
  const stage = document.createElement("div");
  stage.className = "tour-saturn-ring-stage";
  stage.hidden = true;
  const canvas = document.createElement("canvas");
  canvas.className = "tour-saturn-rings";
  canvas.setAttribute("role", "img");
  const manuscript = createManuscript();
  const evidencePanel = createEvidence();
  stage.append(canvas, manuscript, evidencePanel);
  container.append(stage);
  const draw = createObjectPainter(canvas);
  let shown;
  let orbit = neutralOrbit;
  let resetFrame = 0;

  function paint() {
    if (shown?.phase === "telescope") {
      const view = surface(canvas);
      if (view) paintTelescope(view, shown.year, shown.progress, shown.reduced);
    } else if (shown?.phase === "rings") paintPlanet(canvas, draw, shown, orbit);
  }

  const controls = createSaturnOrbitControls(canvas, {
    onTake,
    onChange(next) {
      cancelAnimationFrame(resetFrame);
      resetFrame = 0;
      orbit = next;
      paint();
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
      const elapsed = Math.min(1, (now - started) / 520);
      const rest = (1 - elapsed) ** 3;
      orbit = { yaw: from.yaw * rest, pitch: from.pitch * rest, zoom: mix(1, from.zoom, rest) };
      paint();
      resetFrame = elapsed < 1 ? requestAnimationFrame(animate) : 0;
    };
    resetFrame = requestAnimationFrame(animate);
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    render(phase, progress, reduced, { opacity = 1, interactive = false, year = 1610, tilt, evidence = false } = {}) {
      if (!supportedPhases.includes(phase) || opacity <= 0) {
        controls.setEnabled(false);
        if (shown) resetView(true);
        stage.hidden = true;
        delete stage.dataset.phase;
        delete canvas.dataset.phase;
        delete canvas.dataset.interactive;
        delete canvas.dataset.ringAngle;
        delete canvas.dataset.year;
        shown = undefined;
        return;
      }
      stage.hidden = false;
      canvas.hidden = phase === "manuscript";
      manuscript.hidden = phase !== "manuscript";
      evidencePanel.hidden = phase !== "rings" || !evidence;
      stage.style.opacity = opacity;
      stage.dataset.phase = phase;
      canvas.dataset.phase = phase;
      if (phase === "telescope") canvas.dataset.year = year;
      else delete canvas.dataset.year;
      if (phase !== "rings") delete canvas.dataset.ringAngle;
      const canExplore = phase === "rings" && interactive;
      controls.setEnabled(canExplore);
      if (shown?.phase !== phase || shown?.year !== year || shown?.interactive !== canExplore) {
        canvas.toggleAttribute("data-interactive", canExplore);
        const description = phase === "telescope" ? `${year} 年伽利略的望远镜视野示意。${year === 1612 ? "土星两侧的凸起几乎看不见。" : "土星两侧各有一个模糊的小凸起。"}`
          : "土星光环三维模型。薄环从侧面看几乎只剩一条细线。";
        canvas.setAttribute("aria-label", description + (canExplore ? "上下拖动或按方向键改变视角。" : ""));
      }
      const nextProgress = Math.round(clamp(progress, 0, 1) * 120) / 120;
      if (shown?.phase === phase && shown.progress === nextProgress && shown.reduced === reduced && shown.year === year &&
          shown.tilt === tilt && shown.interactive === canExplore && shown.evidence === evidence) return;
      shown = { phase, progress: nextProgress, reduced, year, tilt, interactive: canExplore, evidence };
      paint();
    },
    resetView,
    dispose() {
      cancelAnimationFrame(resetFrame);
      controls.dispose();
      resize.disconnect();
      stage.remove();
    },
  };
}
