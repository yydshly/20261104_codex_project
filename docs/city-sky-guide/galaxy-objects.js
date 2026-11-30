import { cosmicFacts } from "./data/cosmic-scale.js";

const tau = Math.PI * 2;
const center = [0, 0, 0];
const cooler = ["#729bcf", "#aec8f4", "#dceaff", "#f3c9ae"];
const warmer = ["#8fadcf", "#cbd8ed", "#f4dec2", "#f6c18d"];
const webColors = ["#799ace", "#aaa6dc", "#d2baf6", "#f2caa4"];
const markerColor = "#8de2ef";
const gold = "#f6d199";
const soft = "#c6d1e6";

function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function normal(random) {
  return random() + random() + random() + random() - 2;
}

function add(a, b) {
  return a.map((value, i) => value + b[i]);
}

function scale(position, factor) {
  return position.map((value) => value * factor);
}

function sampleBall(random) {
  const y = random() * 2 - 1;
  const angle = random() * tau;
  const radius = Math.sqrt(1 - y * y);
  return [radius * Math.cos(angle), y, radius * Math.sin(angle)];
}

function rotateDisk([x, y, z], angle, tilt) {
  const planarX = x * Math.cos(angle) - z * Math.sin(angle);
  const planarZ = x * Math.sin(angle) + z * Math.cos(angle);
  return [
    planarX,
    y * Math.cos(tilt) - planarZ * Math.sin(tilt),
    y * Math.sin(tilt) + planarZ * Math.cos(tilt),
  ];
}

function point(position, color, size, alpha) {
  return { position, color, size, alpha };
}

function label(position, text, color = soft) {
  return { position, text, color };
}

function scene(view) {
  return { view, points: [], lines: [], labels: [], spheres: [] };
}

// A morphologic illustration. The particle positions model a bar, a thin disk
// and spiral arms, and are intentionally independent of the angular star catalogue.
function addSpiral(model, { at, radius, seed, count, angle = 0, tilt = 0, warm = false, bar = true }) {
  const random = generator(seed);
  const palette = warm ? warmer : cooler;
  const intoScene = (position) => add(at, scale(rotateDisk(position, angle, tilt), radius));
  const nominalSize = radius < 0.5 ? 0.77 : 1.10;
  const diskCount = Math.round(count * 0.82);
  for (let i = 0; i < diskCount; i++) {
    const arm = i % 7;
    const radial = 0.13 + Math.pow(random(), 1.25) * 0.87;
    const barAngle = bar ? 0.38 : 0;
    let phase = Math.log(radial / 0.15) * (warm ? 2.85 : 2.28) + barAngle;
    if (arm > 4) phase += (arm === 5 ? 0.5 : 1.5) * Math.PI;
    else if (arm % 2) phase += Math.PI;
    if (i % 5 === 0) phase = random() * tau;
    phase += normal(random) * (arm > 4 ? 0.53 : 0.26);
    const height = normal(random) * (0.017 + (1 - radial) * 0.052);
    const tone = palette[Math.floor(random() * palette.length)];
    const rawAlpha = (0.70 - radial * 0.31) * (0.40 + random() * 0.60);
    model.points.push(point(
      intoScene([radial * Math.cos(phase), height, radial * Math.sin(phase)]),
      tone, nominalSize * (0.52 + random() * 0.87), rawAlpha,
    ));
  }

  const bulgeCount = Math.round(count * 0.13);
  for (let i = 0; i < bulgeCount; i++) {
    const globe = scale(sampleBall(random), Math.pow(random(), 1.6));
    const position = bar ? [globe[0] * 0.30, globe[1] * 0.095, globe[2] * 0.107]
      : [globe[0] * 0.20, globe[1] * 0.105, globe[2] * 0.16];
    model.points.push(point(
      intoScene(rotateDisk(position, 0.38, 0)), i % 3 === 0 ? "#fff0d7" : "#e8b77e",
      nominalSize * (0.77 + random() * 0.78), 0.27 + random() * 0.54,
    ));
  }

  for (let i = 0; i < count - diskCount - bulgeCount; i++) {
    const position = scale(sampleBall(random), 0.35 + random() * 0.72);
    position[1] *= 0.55;
    model.points.push(point(intoScene(position), cooler[i % 3], nominalSize * 0.76, 0.12 + random() * 0.19));
  }
}

function addElliptical(model, at, radius, seed, count, tilt = 0) {
  const random = generator(seed);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = scale(sampleBall(random), Math.pow(random(), 1.6));
    const position = add(at, scale(rotateDisk([x, y * 0.51, z * 0.79], 0.46, tilt), radius));
    model.points.push(point(position, warmer[i % warmer.length], 0.55 + random() * 0.87, 0.28 + random() * 0.60));
  }
}

function ring(radius, axis = "y", segments = 90) {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const theta = i / segments * tau;
    const a = radius * Math.cos(theta);
    const b = radius * Math.sin(theta);
    if (axis === "x") return [0, a, b];
    if (axis === "z") return [a, b, 0];
    return [a, 0, b];
  });
}

function longitude(radius, theta) {
  return Array.from({ length: 49 }, (_, i) => {
    const latitude = Math.PI * (i / 48 - 0.5);
    const horizontal = radius * Math.cos(latitude);
    return [horizontal * Math.cos(theta), radius * Math.sin(latitude), horizontal * Math.sin(theta)];
  });
}

const solar = [2 * cosmicFacts.sunGalacticRadiusLightYears / cosmicFacts.milkyWayDiameterLightYears, 0, 0];
const m31 = [0.61, 0.10, -0.03];
const ourGalaxy = [-0.60, -0.025, 0.04];
const m33 = [0.60, 0.36, 0.53];
const localRegion = [-0.72, -0.34, 0.39];
const virgoRegion = [-0.38, -0.20, 0.34];
const wallRegion = [0.64, 0.36, -0.31];

function milkyWay() {
  const model = scene({ yaw: -0.28, pitch: 0.96, zoom: 1.04 });
  addSpiral(model, { at: center, radius: 1.02, seed: 3428, count: 1880 });
  model.labels.push(label(center, "银心", gold), label([-0.70, 0.06, 0.55], "旋臂"), label(solar, "太阳系", markerColor));
  model.spheres.push({ position: solar, radius: 0.023, color: markerColor, glow: true });
  return model;
}

function andromeda() {
  const model = scene({ yaw: -0.18, pitch: 0.94, zoom: 1.11 });
  addSpiral(model, { at: center, radius: 0.96, seed: 5911, count: 1850, angle: 0.65, tilt: 0.21, warm: true });
  addElliptical(model, [-0.79, 0.09, 0.48], 0.102, 341, 91);
  addElliptical(model, [0.55, 0.19, 0.58], 0.131, 471, 115, 0.47);
  model.labels.push(label(center, "中央隆起", gold), label([0.57, 0.07, -0.66], "旋臂与星盘"), label([-0.79, 0.09, 0.48], "伴星系 M32"));
  return model;
}

const whirlpoolCore = [-0.23, 0.01, 0.01];
const whirlpoolCompanion = [0.84, -0.12, -0.45];
const whirlpoolArm = [-0.63, 0.03, 0.47];
const m87JetKnot = [0.68, 0.28, -0.09];

function whirlpool() {
  const model = scene({ yaw: 0.10, pitch: 1.05, zoom: 1.04 });
  const random = generator(5194);
  const palette = ["#7da4e8", "#b3cfff", "#f2dcda", "#ffc5dd"];
  const outerPhase = -0.43;

  // Two distinct arms lie in a much thinner disk than the companion's stellar body.
  for (let i = 0; i < 2380; i++) {
    const radius = 0.07 + Math.pow(random(), 0.91) * 0.85;
    const winding = outerPhase + 2.48 * Math.log(radius / 0.92) + (i % 2) * Math.PI;
    const phase = i % 5 ? winding + normal(random) * 0.32 : random() * tau;
    const position = add(whirlpoolCore, [
      radius * Math.cos(phase), normal(random) * (0.018 + (1 - radius) * 0.039), radius * Math.sin(phase),
    ]);
    model.points.push(point(
      position, palette[i % palette.length], 0.45 + random() * 0.91,
      (0.49 + random() * 0.34) * (1 - 0.44 * radius),
    ));
  }
  addElliptical(model, whirlpoolCore, 0.24, 1289, 440, -0.08);
  addElliptical(model, whirlpoolCompanion, 0.21, 5195, 475, 0.29);

  // This exaggerated faint continuation marks the interaction region rather
  // than orbit, separation, or a measured three-dimensional distribution.
  const link = [0.53, -0.02, -0.34];
  for (let i = 0; i < 220; i++) {
    const t = random();
    const spread = 0.025 + Math.sin(t * Math.PI) * 0.046;
    const position = link.map((coordinate, axis) =>
      coordinate + (whirlpoolCompanion[axis] - coordinate) * t + normal(random) * spread,
    );
    model.points.push(point(position, palette[i % 3], 0.42 + random() * 0.55, 0.19 + random() * 0.21));
  }
  model.spheres.push({ position: whirlpoolCore, radius: 0.026, color: "#f0c889", glow: true });
  model.labels.push(
    label(whirlpoolCore, "M51 主星系", gold),
    label(whirlpoolArm, "旋臂"),
    label(whirlpoolCompanion, "伴星系 NGC 5195", gold),
  );
  return model;
}

function giantElliptical() {
  const model = scene({ yaw: -0.27, pitch: 0.25, zoom: 1.06 });
  const random = generator(4486);
  const glowPalette = ["#d6aa82", "#e6c9aa", "#fff0d9", "#c3cbe5"];

  for (let i = 0; i < 3100; i++) {
    const radius = Math.pow(random(), 1.27) * 1.03;
    const [x, y, z] = scale(sampleBall(random), radius);
    const position = [x, y * 0.79, z * 0.94];
    model.points.push(point(position, glowPalette[i % glowPalette.length],
      0.49 + random() * 0.77, (0.33 + random() * 0.38) * (1 - radius * 0.69)));
  }

  // Mark the optical jet on an exaggerated scale. The separate black-hole
  // observations probe a region far smaller than any point drawn here.
  for (let i = 0; i < 540; i++) {
    const t = 1 - Math.pow(random(), 1.45);
    const width = 0.008 + t * 0.050;
    const pulse = 0.35 + 0.65 * Math.sin(t * Math.PI * 6.1) ** 2;
    const position = [t * 0.94, t * 0.38 + normal(random) * width, t * -0.12 + normal(random) * width];
    model.points.push(point(position, i % 4 === 0 ? "#eefaff" : "#89c7ff",
      0.42 + random() * 0.91, (0.27 + random() * 0.63) * pulse));
  }
  model.spheres.push({ position: center, radius: 0.034, color: "#f8d9a9", glow: true });
  model.labels.push(label(center, "星系中心", gold), label([-0.42, -0.42, 0.01], "椭圆形恒星分布"),
    label(m87JetKnot, "喷流（放大示意）", markerColor));
  return model;
}

function localGroup() {
  const model = scene({ yaw: -0.34, pitch: 0.64, zoom: 0.99 });
  addSpiral(model, { at: ourGalaxy, radius: 0.35, seed: 111, count: 850, angle: 1.03, tilt: 0.32 });
  addSpiral(model, { at: m31, radius: 0.43, seed: 232, count: 930, angle: -0.48, tilt: -0.30, warm: true });
  addSpiral(model, { at: m33, radius: 0.19, seed: 365, count: 350, tilt: 0.57, bar: false });
  const satellites = [
    [-0.64, 0.23, 0.54], [-0.45, 0.31, 0.34], [-0.69, -0.34, 0.18],
    [0.57, -0.17, -0.50], [0.20, 0.02, 0.04], [0.86, 0.19, 0.16],
    [0.99, 0.48, -0.24], [-0.38, 0.42, -0.22], [-0.90, -0.08, -0.56],
    [-0.18, -0.32, 0.63], [0.31, -0.54, 0.49], [0.39, 0.42, -0.66],
  ];
  for (const [index, at] of satellites.entries())
    addElliptical(model, at, index < 2 ? 0.070 : 0.038, 416 + index, index < 2 ? 48 : 24, 0.5);
  model.labels.push(label(ourGalaxy, "银河系", markerColor), label(m31, "仙女座星系 M31", gold), label(m33, "三角座星系 M33"));
  return model;
}

function virgoCluster() {
  const model = scene({ yaw: -0.28, pitch: 0.43, zoom: 1.04 });
  const random = generator(31542);
  const m87 = [-0.13, 0.035, 0.12];
  const m49 = [0.53, -0.30, -0.25];
  for (let i = 0; i < 76; i++) {
    const subgroup = i % 4 === 0 ? m49 : m87;
    const radius = 0.15 + Math.pow(random(), 0.75) * 0.90;
    const at = add(subgroup, scale(sampleBall(random), radius));
    at[1] *= 0.69;
    if (i % 9 === 0 && radius > 0.45)
      addSpiral(model, { at, radius: 0.10, seed: 673 + i, count: 82, angle: random(), tilt: random() - 0.5 });
    else addElliptical(model, at, 0.025 + random() * 0.041, 617 + i, 19 + i % 6);
  }
  addElliptical(model, m87, 0.17, 87, 290, -0.29);
  addElliptical(model, m49, 0.12, 49, 177, 0.23);
  model.labels.push(label(m87, "巨椭圆星系 M87", gold), label(m49, "椭圆星系 M49"), label([-0.87, 0.45, 0.07], "星系团中的不同星系"));
  return model;
}

function addWebPath(model, a, b, count, seed, thickness = 0.08) {
  const random = generator(seed);
  for (let i = 0; i < count; i++) {
    const mix = random();
    const fade = 0.6 + 0.4 * (1 - Math.sin(mix * Math.PI));
    const position = a.map((coordinate, index) =>
      coordinate + (b[index] - coordinate) * mix + normal(random) * thickness,
    );
    model.points.push(point(position, webColors[i % webColors.length], 0.55 + random() * 1.08, (0.28 + random() * 0.56) * fade));
  }
}

function addWebKnot(model, at, radius, count, seed) {
  const random = generator(seed);
  for (let i = 0; i < count; i++) {
    const position = add(at, scale(sampleBall(random), radius * Math.pow(random(), 1.35)));
    model.points.push(point(position, webColors[i % webColors.length], 0.72 + random() * 1.16, 0.45 + random() * 0.44));
  }
}

const webNodes = [
  localRegion, virgoRegion, wallRegion, [-1.04, 0.20, 0.56], [-0.85, 0.58, -0.26],
  [-0.65, -0.62, -0.53], [-0.35, 0.76, 0.39], [-0.11, 0.46, -0.65],
  [0.15, -0.56, -0.45], [0.48, -0.69, 0.23], [0.89, -0.34, 0.51],
  [1.04, 0.39, 0.40], [0.66, 0.79, 0.30], [0.61, 0.22, 0.82], [-0.02, -0.22, 0.85],
  [0.35, -0.19, -0.66], [-0.98, -0.14, -0.27], [-0.02, 0.14, 0.18],
];
const webEdges = [
  [0, 1], [0, 3], [0, 5], [0, 14], [1, 3], [1, 17], [2, 7], [2, 11], [2, 12], [2, 15],
  [3, 4], [4, 6], [4, 7], [4, 16], [5, 8], [5, 16], [6, 7], [6, 12], [6, 17], [7, 15],
  [8, 9], [8, 15], [9, 10], [9, 14], [9, 17], [10, 11], [10, 13], [11, 12], [12, 13],
  [13, 14], [13, 17], [14, 17], [15, 17], [16, 17],
];

function cosmicWeb() {
  const model = scene({ yaw: -0.35, pitch: 0.62, zoom: 1.00 });
  for (const [index, [a, b]] of webEdges.entries())
    addWebPath(model, webNodes[a], webNodes[b], 42 + (index % 5) * 3, 472 + index, 0.066);
  for (const [index, at] of webNodes.entries())
    addWebKnot(model, at, 0.092 + (index % 5) * 0.009, 34 + (index % 3) * 12, 754 + index);
  model.labels.push(label(webNodes[12], "星系团 · 网的结点", gold));
  model.labels.push(label([0.82, -0.06, 0.60], "星系丝"));
  model.labels.push(label([-0.43, 0.16, -0.15], "空洞 · 星系较少", "#a7bdd5"));
  return model;
}

function sloanGreatWall() {
  const model = scene({ yaw: -0.28, pitch: 0.39, zoom: 1.06 });
  const wall = [
    [-1.17, -0.13, 0.27], [-0.91, 0.07, -0.05], [-0.58, 0.30, -0.18],
    [-0.26, 0.09, 0.17], [0.08, -0.23, 0.33], [0.46, -0.31, 0.06],
    [0.81, -0.10, -0.36], [1.16, 0.23, -0.41],
  ];
  for (const [index, at] of wall.entries()) {
    if (index) addWebPath(model, wall[index - 1], at, 133, 811 + index, 0.107);
    addWebKnot(model, at, 0.16, 62, 873 + index);
    const offshoot = add(at, [index % 2 ? 0.25 : -0.26, index % 3 ? 0.42 : -0.28, index % 2 ? -0.42 : 0.38]);
    addWebPath(model, at, offshoot, 62, 1001 + index, 0.059);
    addWebKnot(model, offshoot, 0.094, 28, 1009 + index);
  }
  const widthStart = [-1.17, -0.62, 0.17];
  const widthEnd = [1.16, -0.62, -0.49];
  model.lines.push({ points: [widthStart, widthEnd], color: "#b7ace1", width: 1, alpha: 0.65 });
  model.labels.push(label([0.07, 0.08, 0.39], "相连的星系结构", gold), label([0.01, -0.69, -0.13], "跨度约 14 亿光年"));
  return model;
}

function observableUniverse() {
  const model = scene({ yaw: -0.27, pitch: 0.35, zoom: 0.85 });
  const boundary = "#95b7e7";
  const radius = 1.06;
  for (const axis of ["x", "y", "z"]) {
    model.lines.push({ points: ring(radius, axis), color: boundary, width: 1.15, alpha: 0.54 });
  }
  for (const theta of [Math.PI / 4, 3 * Math.PI / 4, 5 * Math.PI / 4, 7 * Math.PI / 4]) {
    model.lines.push({ points: longitude(radius, theta), color: boundary, width: 0.8, alpha: 0.20 });
  }
  const web = cosmicWeb();
  model.points = web.points.map(({ position, size, alpha, color }) =>
    point(scale(position, 0.71), color, size * 0.88, alpha * 0.91),
  );
  model.spheres.push({ position: center, radius: 0.020, color: markerColor, glow: true });
  model.lines.push({ points: [center, [radius, 0, 0]], color: markerColor, alpha: 0.42, dashed: true });
  model.labels.push(label(center, "从地球观测", markerColor), label([0.30, 0.88, 0.03], "可观测范围", gold));
  return model;
}

const builders = {
  "milky-way": milkyWay,
  andromeda,
  m51: whirlpool,
  m87: giantElliptical,
  "local-group": localGroup,
  "virgo-cluster": virgoCluster,
  "sloan-great-wall": sloanGreatWall,
  "cosmic-web": cosmicWeb,
  "observable-universe": observableUniverse,
};

const highlights = {
  m51: {
    arms: [whirlpoolArm, "旋臂"],
    companion: [whirlpoolCompanion, "伴星系 NGC 5195"],
  },
  m87: {
    core: [center, "星系中心"],
    jet: [m87JetKnot, "喷流（放大示意）"],
  },
  "milky-way": {
    "solar-system": [solar, "太阳系"],
    heliopause: [solar, "太阳系附近"],
    proxima: [solar, "太阳与比邻星所在区域"],
  },
  "local-group": {
    "milky-way": [ourGalaxy, "银河系"],
    andromeda: [m31, "仙女座星系 M31"],
  },
  "cosmic-web": {
    "local-group": [localRegion, "本星系群所在区域"],
    "virgo-cluster": [virgoRegion, "室女座星系团（示意）"],
    "sloan-great-wall": [wallRegion, "斯隆长城（示意）"],
  },
  "observable-universe": {
    "cosmic-web": [center, "从地球看宇宙网"],
  },
};
const cache = new Map();

// The galactic coordinates are illustrative, except the Sun's relative radial
// position in the Milky Way disk. The accompanying data supplies sourced scales.
export function galaxyObject(id, focusId = null) {
  if (!Object.hasOwn(builders, id)) return null;
  if (!cache.has(id)) cache.set(id, builders[id]());
  const model = cache.get(id);
  const highlight = Object.hasOwn(highlights[id] || {}, focusId) ? highlights[id][focusId] : null;
  if (!highlight) return model;
  const [focusPosition, text] = highlight;
  return {
    ...model,
    focusPosition,
    labels: [
      ...model.labels.filter((entry) => entry.position !== focusPosition),
      { ...label(focusPosition, text, markerColor), emphasized: true },
    ],
    spheres: [
      ...model.spheres.filter((entry) => entry.position !== focusPosition),
      { position: focusPosition, radius: 0.028, color: markerColor, glow: true },
    ],
  };
}
