import { surface } from "./chart.js";
import { planetOrbits } from "./data/cosmic-scale.js";
import { createObjectPainter } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { createNeptuneControls } from "./tour-neptune-controls.js";

const tau = 2 * Math.PI;
const origin = [0, 0, 0];
const uranusDistance = planetOrbits.find(({ id }) => id === "uranus").au;
const outerRadius = planetOrbits.find(({ id }) => id === "neptune").au / uranusDistance;
const saturnRadius = planetOrbits.find(({ id }) => id === "saturn").au / uranusDistance;
const gold = "#f2cf94";
const blue = "#86c1ff";
const cyan = "#95e6da";
const white = "#d8e3ee";
const observationColor = "#ffc478";
const phaseDescriptions = {
  "uranus-telescope": "1781 年的观测过程示意。小圆面在几天内相对于同一背景星场中固定位置的星点移动。",
  "uranus-orbit": "太阳、土星和天王星的三维轨道示意。后续观测确定天王星在土星外侧沿近圆轨道绕太阳运行。",
  "neptune-residual": "简化三维轨道模型。不计未知行星时预测的天王星位置和模拟观测的位置有差异。偏差已放大。",
  "neptune-infer": "假设天王星外侧还有一颗行星，它的引力会改变天王星每次的位置。",
  "neptune-try": "沿外侧轨道拖动假想行星，或用方向键改变方位。比较三次模拟观测的位置差，差值越小越接近。",
  "neptune-direction": "从地球沿模型拟合的方向看出去，把预测的方位转成望远镜该找的天区。",
  "neptune-chart": "1846 年 9 月 23 至 24 日的确认过程示意。在预测天区把望远镜所见与星图比对，发现图中没有的亮点，隔夜复测发现它相对恒星移动。",
};

const archives = {
  herschel: {
    file: "uranus-herschel-1781.webp", title: "赫歇尔《一颗彗星的报告》",
    credit: "1781 年 4 月 2 日及 4 日的星位图 · Smithsonian 馆藏",
    description: "《一颗彗星的报告》图版第二十五的图 7 和 8，比较 1781 年四月两晚的星位。",
  },
  "le-verrier": {
    file: "neptune-le-verrier-1846.webp", title: "勒维耶 · 1846 年计算对照",
    credit: "发现后刊本将预报与观测换算到同一天 · e-rara",
    description: "勒维耶把预测和观测换算到同一日期后放在一起比较的原刊。",
  },
  bremiker: {
    file: "neptune-bremiker-1845.webp", title: "布雷米克 · 柏林恒星图",
    credit: "发现后补记 · 方框为预报，圆圈为观测",
    description: "布雷米克绘于 1845 年的柏林星图局部，后来的铅笔标记方框为计算位置、圆圈为观测位置。",
  },
  galle: {
    file: "neptune-galle-1846.webp", title: "伽勒 · 1846 年确认记录",
    credit: "9 月 25 日回信列出两夜的读数 · e-rara 刊本",
    description: "伽勒确认新行星的回复刊本，列出 9 月 23 日和 24 日两夜的观测。",
  },
};

const mix = (from, to, t) => from + (to - from) * t;
const between = (from, to, t) => from.map((component, axis) => mix(component, to[axis], t));
const progressBetween = (value, start, end) => clamp((value - start) / (end - start), 0, 1);
const ease = (t) => t * t * (3 - 2 * t);
const mixAngle = (from, to, t) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
const point = (radius, angle) => [radius * Math.cos(angle), 0, radius * Math.sin(angle)];
const worldPoint = ([x, z]) => [x, 0, z];
const ring = (radius) => Array.from({ length: 97 }, (_, i) => point(radius, i * tau / 96));
const path = (points, color, alpha = 1, dashed = false, width = 1.2) => ({ points, color, alpha, dashed, width });
const body = (id, position, radius, color, glow = false) => ({ position, radius, color, texture: id, glow });

// A transparent teaching case: circular outer orbit and fixed mass, with the Sun
// and Uranus accelerated by the same candidate. No historical data are fitted here.
const outerMass = 0.0000515;
const modelSteps = 180;
const stepTime = 0.014;
const sampleSteps = [64, 117, 179];
const referenceLongitude = 1.065;
const headingAt = (longitude, time) => longitude + time / outerRadius ** 1.5;
const latestObservationTime = sampleSteps.at(-1) * stepTime;
const initialLongitude = 2.47;

function acceleration([x, z], time, longitude) {
  const radius = Math.hypot(x, z);
  const solar = [-x / radius ** 3, -z / radius ** 3];
  if (longitude === undefined) return solar;
  const [outerX, , outerZ] = point(outerRadius, headingAt(longitude, time));
  const dx = outerX - x;
  const dz = outerZ - z;
  const separation = Math.hypot(dx, dz);
  // Correct for the acceleration of the heliocentric reference frame.
  return [
    solar[0] + outerMass * (dx / separation ** 3 - outerX / outerRadius ** 3),
    solar[1] + outerMass * (dz / separation ** 3 - outerZ / outerRadius ** 3),
  ];
}

function simulate(longitude) {
  let position = [1, 0];
  let velocity = [0, 1];
  const orbit = [position];
  let kick = acceleration(position, 0, longitude);
  for (let step = 1; step <= modelSteps; step++) {
    position = position.map((component, axis) =>
      component + velocity[axis] * stepTime + 0.5 * kick[axis] * stepTime ** 2);
    const next = acceleration(position, step * stepTime, longitude);
    velocity = velocity.map((component, axis) => component + (kick[axis] + next[axis]) * stepTime / 2);
    orbit.push(position);
    kick = next;
  }
  return orbit;
}

function angularErrors(orbit, observation) {
  return sampleSteps.map((step) => {
    const [x, z] = orbit[step];
    const [ox, oz] = observation[step];
    const angle = Math.atan2(z * ox - x * oz, x * ox + z * oz);
    return Math.abs(angle) * 180 * 3600 / Math.PI;
  });
}

function teachingModel() {
  const predicted = simulate();
  const observed = simulate(referenceLongitude);
  const biggest = Math.max(...observed.map(([x, z], i) => Math.hypot(x - predicted[i][0], z - predicted[i][1])));
  const magnification = 0.41 / biggest;
  const display = (track) => track.map(([x, z], i) =>
    worldPoint([mix(predicted[i][0], x, magnification), mix(predicted[i][1], z, magnification)]));

  function readErrors(orbit) {
    const errors = angularErrors(orbit, observed);
    return { errors, mean: errors.reduce((sum, value) => sum + value, 0) / errors.length };
  }

  function search(center, step) {
    let best = { longitude: center, mean: Infinity };
    for (let offset = -12; offset <= 12; offset++) {
      const longitude = center + offset * step;
      const { mean } = readErrors(simulate(longitude));
      if (mean < best.mean) best = { longitude, mean };
    }
    return best.longitude;
  }

  const rough = search(Math.PI, tau / 24);
  const best = search(search(rough, tau / 288), tau / 3456);
  return {
    predicted: predicted.map(worldPoint),
    observed: display(observed),
    baseline: readErrors(predicted),
    best,
    computeTrial(longitude) {
      const orbit = simulate(longitude);
      return { longitude, display: display(orbit), ...readErrors(orbit) };
    },
  };
}

const model = teachingModel();
const outerOrbit = ring(outerRadius);
const uranusOrbit = ring(1);
const sun = body("sun", origin, 0.084, "#f9c15c", true);

function archiveFigure(entry, key) {
  const figure = document.createElement("figure");
  figure.className = "tour-outer-planet-record";
  figure.dataset.record = key;
  figure.hidden = true;
  const image = document.createElement("img");
  image.src = new URL(`./assets/${entry.file}`, import.meta.url).href;
  image.alt = entry.description;
  image.decoding = "async";
  const caption = document.createElement("figcaption");
  const title = document.createElement("strong");
  const credit = document.createElement("span");
  title.textContent = entry.title;
  credit.textContent = entry.credit;
  caption.append(title, credit);
  figure.append(image, caption);
  return figure;
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx, [x, y], [endX, endY], color, arrow = false) {
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  if (arrow) {
    const angle = Math.atan2(endY - y, endX - x);
    for (const side of [-1, 1]) {
      ctx.moveTo(endX, endY);
      ctx.lineTo(endX - 5 * Math.cos(angle + side * 0.5), endY - 5 * Math.sin(angle + side * 0.5));
    }
  }
  ctx.stroke();
}

function label(view, content, x, y, color = white, size = 12) {
  const { ctx, width } = view;
  ctx.font = `500 ${size}px "Microsoft YaHei", sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const half = ctx.measureText(content).width / 2;
  const center = clamp(x, half + 6, width - half - 6);
  ctx.fillStyle = "#081321ec";
  ctx.beginPath();
  ctx.roundRect(center - half - 5, y - 9, half * 2 + 10, 18, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(content, center, y);
}

function footer(view, top, bottom = "", color = white) {
  const { width, height } = view;
  label(view, top, width / 2, height - (bottom ? 35 : 17), color);
  if (bottom) label(view, bottom, width / 2, height - 15, white, width < 365 ? 10.5 : 12);
}

const stars = [
  [-.66, -.36, 1.7], [-.42, .13, 2.2], [-.22, -.51, 1.1], [-.12, .52, 1.2],
  [.12, -.32, 1.65], [.64, .19, 1.2], [.49, -.44, 2.2], [.57, .5, 1.8],
  [.31, .43, 1.2], [-.59, .49, 1.4], [.78, -.15, 1.4], [-.8, .13, 1.3],
];

function field(view, x, y, radius, map = false) {
  const { ctx } = view;
  ctx.fillStyle = map ? "#162b3e" : "#050d17";
  ctx.strokeStyle = "#829bb678";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (map) ctx.roundRect(x - radius, y - radius, radius * 2, radius * 2, 5);
  else ctx.arc(x, y, radius, 0, tau);
  ctx.fill();
  ctx.stroke();
  for (const [dx, dy, size] of stars) dot(ctx, x + dx * radius, y + dy * radius, radius < 49 ? size * 0.78 : size, "#c7dbf4");
}

function paintTelescope(view, state) {
  const { ctx, width, height } = view;
  ctx.fillStyle = "#0b1524";
  ctx.fillRect(0, 0, width, height);
  const radius = Math.max(16, Math.min(width * 0.28, (height - 90) * 0.45));
  const x = width * 0.5;
  const y = height * 0.52;
  field(view, x, y, radius);
  const later = state.progress >= 0.48;
  const position = [x - radius * 0.29, y + radius * 0.03];
  const next = [x + radius * 0.25, y + radius * 0.19];
  if (later) {
    ctx.save();
    ctx.setLineDash([4, 3]);
    stroke(ctx, position, next, "#96cfce8a", true);
    ctx.restore();
    ctx.strokeStyle = "#96cfce7e";
    ctx.beginPath();
    ctx.arc(...position, radius * 0.115, 0, tau);
    ctx.stroke();
  }
  const shown = later ? next : position;
  dot(ctx, ...shown, radius * 0.11, "#a5ded4");
  label(view, "小圆面", shown[0], shown[1] - 18, cyan);
  footer(view, later ? "1781 年 3 月 17 日 · 再观测" : "1781 年 3 月 13 日 · 初次记录",
    later ? "星点基本不变，小圆面移动了（示意）" : "放大后能看见小圆面（望远镜示意）", cyan);
}

function paintUranusOrbit(canvas, draw, state) {
  const scene = {
    lines: [path(ring(saturnRadius), gold, 0.47), path(uranusOrbit, cyan, 0.85)],
    spheres: [sun, body("saturn", point(saturnRadius, -0.36), 0.064, gold),
      body("uranus", point(1, -0.15 + state.progress * 0.53), 0.075, cyan)],
  };
  const view = draw(scene, viewPose(canvas, state, false));
  if (!view) return;
  const placements = [["太阳", sun.position, gold], ["土星", scene.spheres[1].position, gold], ["天王星", scene.spheres[2].position, cyan]];
  for (const [name, position, color] of placements) {
    const [x, y] = view.project(position);
    label(view, name, x, y - 15, color);
  }
  footer(view, "后续观测与轨道计算", "沿近圆轨道绕太阳运行，轨道位于土星外侧", cyan);
}

function viewPose(canvas, state, wide = true) {
  const room = Math.min(canvas.clientWidth, (canvas.clientHeight - 91) * (wide ? 1.55 : 1.7));
  const focal = Math.min(canvas.clientWidth * 1.3, canvas.clientHeight * 1.61);
  const halfWidth = Math.max(34, room * 0.47);
  return {
    yaw: -0.24 + (state.reduced ? 0 : state.progress * 0.24),
    pitch: 0.53,
    zoom: halfWidth * 5.2 / (focal * (wide ? outerRadius : 1.08)),
    distance: 5.2, centerY: 0.52,
  };
}

const observationMarkers = ["①", "②", "③"];
const closeTolerance = 3; // Arcseconds in the teaching model.
const earth = point(0.052, -0.22);
const isTeachingPhase = (phase) => ["neptune-residual", "neptune-infer", "neptune-try", "neptune-direction"].includes(phase);
const candidatePosition = (longitude) => point(outerRadius, headingAt(longitude, latestObservationTime));

function outerCamera(canvas, state, wide, focus, zoom, lens = false) {
  const compact = canvas.clientHeight < 270;
  const room = Math.min(canvas.clientWidth * 0.92, (canvas.clientHeight - 94) * (compact ? 2.25 : 1.60));
  const focal = Math.min(canvas.clientWidth * 1.3, canvas.clientHeight * 1.61);
  const halfWidth = Math.max(29, room * (wide ? 0.45 : mix(0.39, 0.45, zoom)));
  return {
    yaw: -0.30 + (state.reduced ? 0 : state.progress * (wide ? 0.08 : 0.24)),
    pitch: compact ? 0.31 : 0.47,
    centerY: compact ? 0.43 : 0.48,
    distance: 5.2,
    zoom: (1 + zoom * (lens ? 5.5 : 1.7)) * halfWidth * 5.2 / (focal * (wide ? outerRadius : 0.99)),
    target: focus && between(origin, focus, zoom),
  };
}

function outline(view, [x, y], radius, color) {
  const { ctx } = view;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.55;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.stroke();
}

function paintSight(view, position, progress) {
  const { ctx, width, height } = view;
  const [px, py] = view.project(position);
  ctx.save();
  ctx.globalAlpha = progress;
  ctx.fillStyle = "#0b1524";
  ctx.fillRect(0, 0, width, height);
  const radius = Math.max(16, Math.min(width * 0.195, (height - 109) * 0.44));
  const x = mix(px, width * 0.5, progress);
  const y = mix(py, height * 0.56, progress);
  ctx.globalAlpha = Math.min(1, progress * 1.35);
  field(view, x, y, radius * mix(0.35, 1, progress));
  stroke(ctx, [x - 8, y], [x + 8, y], gold);
  stroke(ctx, [x, y - 8], [x, y + 8], gold);
  footer(view, "望远镜转向预测天区", "接下来用柏林星图逐一核对", gold);
  ctx.restore();
}

function paintPerturbation(canvas, draw, state, longitude) {
  const residual = state.phase === "neptune-residual";
  const infer = state.phase === "neptune-infer";
  const direction = state.phase === "neptune-direction";
  const { progress, reduced } = state;
  const visibleSamples = residual ? 1 + Number(progress >= 0.58) + Number(progress >= 0.80) : sampleSteps.length;
  const showObserved = !residual || progress >= 0.18;
  const showConnector = !residual || progress >= 0.35;
  const trial = !residual && !infer ? model.computeTrial(longitude) : undefined;
  const assumed = residual || (infer && progress === 0) ? undefined : candidatePosition(longitude);
  const sight = direction ? progressBetween(progress, 0.25, 0.62) : 0;
  const zoom = direction && !reduced ? ease(progressBetween(progress, 0.61, 0.94)) : 0;
  const optical = direction ? ease(progressBetween(progress, 0.69, 1)) : 0;
  const lens = residual && showObserved && visibleSamples === 1
    ? reduced ? 1 : ease(progressBetween(progress, 0.17, 0.31)) * (1 - ease(progressBetween(progress, 0.48, 0.58)))
    : 0;
  const firstStep = sampleSteps[0];
  const focus = lens ? between(model.predicted[firstStep], model.observed[firstStep], 0.5) : assumed;
  const paths = [path(uranusOrbit, trial ? "#647e95" : blue, residual ? 0.45 : 0.23, true)];
  const baseTrace = residual ? model.predicted.slice(0, sampleSteps[visibleSamples - 1] + 1) : model.predicted;
  paths.push(path(baseTrace, trial ? "#647e95" : blue, trial ? 0.43 : 0.89));
  if (assumed) paths.unshift(path(outerOrbit, "#93b1c7", trial ? 0.62 : 0.34 * progressBetween(progress, 0, 0.35), true));
  if (infer && assumed) {
    paths.push(path([assumed, model.observed[sampleSteps[1]]], cyan, 0.36 * progressBetween(progress, 0.24, 0.76), true));
  }
  if (trial) paths.push(path(trial.display, blue, 0.93));
  if (sight) paths.push(path([earth, between(earth, assumed, sight)], gold, 0.94, false, 1.55));
  const sphere = lens ? { ...sun, alpha: 1 - lens } : sight ? { ...sun, radius: 0.030 } : sun;
  const view = draw({ lines: paths, spheres: [sphere] }, outerCamera(canvas, state, !residual, focus, lens || zoom, Boolean(lens)));
  if (!view) return null;
  const { ctx, height, width } = view;
  const [sunX, sunY] = view.project(origin);
  if (sunX >= 12 && sunX <= width - 12 && sunY >= 58 && sunY <= height - 65) {
    label(view, "太阳", sunX, sunY - 15, gold, 11);
  }
  for (let index = 0; index < visibleSamples; index++) {
    const step = sampleSteps[index];
    const predicted = view.project(model.predicted[step]);
    const observed = view.project(model.observed[step]);
    const compared = trial ? view.project(trial.display[step]) : predicted;
    if (showConnector) {
      stroke(ctx, compared, observed, gold);
    }
    dot(ctx, ...compared.slice(0, 2), 3.1, blue);
    if (showObserved) outline(view, observed, 4.5, observationColor);
    const [x, y] = showObserved ? observed : predicted;
    label(view, observationMarkers[index], x, y - 13, white, 12);
  }
  if (assumed) {
    const [x, y] = view.project(assumed);
    const color = direction && sight ? gold : cyan;
    dot(ctx, x, y, trial ? 5.3 : 4, color);
    outline(view, [x, y], 10, direction && sight ? "#f2cf94bd" : "#95e6daa6");
    label(view, sight ? "预测方向" : "假想行星", x, clamp(y < 81 ? y + 20 : y - 18, 63, height - 73), color, 11);
  }
  if (sight) {
    const [x, y] = view.project(earth);
    dot(ctx, x, y, 2.4, blue);
    label(view, "地球", x + 7, y + 14, blue, 11);
  }
  if (optical) paintSight(view, assumed, reduced ? 1 : optical);
  return { view, trial, residual, showObserved, showConnector, visibleSamples, optical };
}

// Galle's two tabulated coordinates. In this schematic, RA increases to the right.
const berlinShift = [-61.7 * Math.cos(13.4 * Math.PI / 180), 21.5];
const berlinShiftSize = Math.hypot(...berlinShift);

function paintChart(view, state) {
  const { ctx, width, height } = view;
  ctx.fillStyle = "#0b1524";
  ctx.fillRect(0, 0, width, height);
  const radius = Math.max(16, Math.min(width * 0.195, (height - 109) * 0.44));
  const x = width * 0.5;
  const y = height * 0.56;
  const gap = Math.min(width * 0.22, radius * 1.25);
  field(view, x - gap, y, radius, true);
  field(view, x + gap, y, radius);
  label(view, "已有星图", x - gap, y - radius - 12);
  label(view, "望远镜所见", x + gap, y - radius - 12);
  const mark = [x + gap + radius * 0.29, y + radius * 0.03];
  const next = mark.map((component, axis) => component + berlinShift[axis] / berlinShiftSize * radius * 0.42);
  const later = state.progress >= 0.68;
  const visible = state.progress >= 0.42;
  if (visible) {
    const overlay = later ? next : mark;
    if (later) stroke(ctx, mark, next, "#a3c3dfa0", true);
    dot(ctx, ...overlay, 3.05, blue);
    ctx.strokeStyle = gold;
    ctx.beginPath();
    ctx.arc(...overlay, 7.6, 0, tau);
    ctx.stroke();
  }
  footer(view, later ? "1846 年 9 月 24 日 · 复测" : "1846 年 9 月 23 日 · 柏林天文台",
    later ? `两夜移动约 ${(berlinShiftSize / 60).toFixed(1)} 角分 · 位移放大`
      : visible ? "望远镜多出一个星图没标的亮点（示意）" : "把预测天区在望远镜里所见与星图逐个比对（示意）",
    visible ? blue : white);
}

function createComparisonPanel() {
  const panel = document.createElement("div");
  panel.className = "tour-neptune-comparison";
  panel.hidden = true;
  const heading = document.createElement("div");
  heading.className = "tour-neptune-hint";
  const legend = document.createElement("div");
  legend.className = "tour-neptune-legend";
  const badges = ["算出的位置", "看到的位置"].map((text, index) => {
    const badge = document.createElement("span");
    badge.dataset.series = ["computed", "observed"][index];
    badge.textContent = text;
    legend.append(badge);
    return badge;
  });
  const scores = document.createElement("div");
  scores.className = "tour-neptune-scores";
  const readings = observationMarkers.map((marker) => {
    const item = document.createElement("div");
    const name = document.createElement("span");
    name.textContent = marker;
    const number = document.createElement("strong");
    item.append(name, number);
    scores.append(item);
    return { item, number };
  });
  const total = document.createElement("strong");
  total.className = "tour-neptune-total";
  const scope = document.createElement("small");
  scope.textContent = "教学模拟 · 位移放大";
  scope.className = "tour-neptune-scope";
  legend.append(scope);
  scores.append(total);
  panel.append(heading, legend, scores);

  return {
    panel,
    render(state, modelView) {
      panel.hidden = !modelView || Boolean(state?.record) || modelView.optical >= 0.5;
      if (panel.hidden) return;
      const { trial, residual, showObserved, showConnector, visibleSamples } = modelView;
      const direction = state.phase === "neptune-direction" && state.progress >= 0.25;
      const allClose = trial?.errors.every((value) => value < closeTolerance);
      heading.textContent = direction ? "从地球朝试算最佳的方向看出去"
        : allClose ? "三次位置都接近了"
        : trial ? (state.interactive ? "沿外圈拖动假想行星，或用方向键调整" : "让三个蓝点同时靠近金点")
        : residual ? (showConnector ? "同一次观测，两个位置之间就是偏差"
          : showObserved ? "同一时刻，望远镜看到天王星在金色点" : "先看只按已知行星算出的天王星位置")
          : "假想外行星的引力，会改变算出来的位置";
      legend.hidden = direction;
      badges[0].textContent = trial ? "试算位置" : "算出的位置";
      badges[1].hidden = !showObserved;
      scores.hidden = direction || !showConnector || !(trial || residual);
      const error = trial ?? model.baseline;
      for (const [index, { item, number }] of readings.entries()) {
        item.hidden = index >= visibleSamples;
        const value = error.errors[index];
        item.dataset.close = String(value < closeTolerance);
        number.textContent = `${value.toFixed(1)}″`;
      }
      total.hidden = !trial;
      total.textContent = `平均差 ${error.mean.toFixed(1)}″`;
    },
  };
}

export function createTourOuterPlanets(container, { onTake } = {}) {
  const stage = document.createElement("div");
  stage.className = "tour-outer-planets-stage";
  stage.hidden = true;
  const canvas = document.createElement("canvas");
  canvas.className = "tour-outer-planets-canvas";
  canvas.setAttribute("role", "img");
  const comparison = createComparisonPanel();
  stage.append(canvas, comparison.panel);
  const figures = new Map(Object.entries(archives).map(([key, entry]) => [key, archiveFigure(entry, key)]));
  for (const figure of figures.values()) stage.append(figure);
  container.append(stage);
  const draw = createObjectPainter(canvas);
  let shown;
  let manualLongitude;
  let lastLongitude = initialLongitude;
  let directionStart = initialLongitude;
  const controls = createNeptuneControls(canvas, {
    onTake,
    onChange(longitude) {
      manualLongitude = longitude;
      paint();
    },
  });

  function paint() {
    if (!shown) return;
    let modelView;
    let orbitPoints = [];
    if (shown.phase === "uranus-orbit") {
      paintUranusOrbit(canvas, draw, shown);
    } else if (isTeachingPhase(shown.phase)) {
      let longitude = initialLongitude;
      if (shown.phase === "neptune-try") {
        longitude = manualLongitude ?? mixAngle(initialLongitude, model.best, ease(shown.progress));
        lastLongitude = longitude;
      } else if (shown.phase === "neptune-direction") {
        const fit = shown.reduced ? 1 : ease(progressBetween(shown.progress, 0, 0.085));
        longitude = mixAngle(directionStart, model.best, fit);
      }
      modelView = paintPerturbation(canvas, draw, shown, longitude);
      if (shown.interactive && modelView) {
        orbitPoints = Array.from({ length: 120 }, (_, index) => {
          const angle = tau * index / 120;
          const [x, y] = modelView.view.project(candidatePosition(angle));
          return { angle, x, y };
        });
      }
    } else {
      const view = surface(canvas);
      if (!view) return;
      if (shown.phase === "uranus-telescope") paintTelescope(view, shown);
      else paintChart(view, shown);
    }
    comparison.render(shown, modelView);
    controls.render({ enabled: shown.interactive && orbitPoints.length > 0, currentAngle: lastLongitude, points: orbitPoints });
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);

  return {
    render(phase, progress, reduced, { opacity = 1, record, interactive = phase === "neptune-try" } = {}) {
      if (!Object.hasOwn(phaseDescriptions, phase) || opacity <= 0) {
        stage.hidden = true;
        delete stage.dataset.phase;
        delete stage.dataset.record;
        delete canvas.dataset.phase;
        shown = undefined;
        manualLongitude = undefined;
        lastLongitude = initialLongitude;
        controls.render({ enabled: false });
        return;
      }
      const archive = record || undefined;
      const activeFigure = figures.get(archive);
      const t = Math.round(clamp(progress, 0, 1) * 100) / 100;
      const enabled = interactive && phase === "neptune-try" && !activeFigure;
      if (shown?.phase !== phase) {
        if (phase === "neptune-try") {
          manualLongitude = undefined;
          lastLongitude = initialLongitude;
        }
        if (phase === "neptune-direction") directionStart = shown?.phase === "neptune-try" ? lastLongitude : model.best;
      }
      if (shown?.phase !== phase || shown.record !== archive) {
        stage.dataset.phase = canvas.dataset.phase = phase;
        if (activeFigure) stage.dataset.record = archive;
        else delete stage.dataset.record;
        for (const figure of figures.values()) figure.hidden = figure !== activeFigure;
        canvas.setAttribute("aria-label", phaseDescriptions[phase]);
      }
      stage.hidden = false;
      stage.style.opacity = opacity;
      if (shown?.phase === phase && shown.progress === t && shown.reduced === reduced &&
          shown.record === archive && shown.interactive === enabled) return;
      shown = { phase, progress: t, reduced, record: archive, interactive: enabled };
      paint();
    },
    resetView(immediate = false) {
      controls.release();
      if (!immediate) return;
      manualLongitude = undefined;
      paint();
    },
    dispose() {
      controls.dispose();
      resize.disconnect();
      stage.remove();
    },
  };
}
