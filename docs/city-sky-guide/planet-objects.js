import { planetOrbits } from "./data/cosmic-scale.js";
import { landRings } from "./data/earth-land.js";

const tau = Math.PI * 2;
const rad = Math.PI / 180;
const origin = [0, 0, 0];
const surfaceSize = { width: 512, height: 256 };
const surfaceCache = new Map();

const specimens = {
  earth: { color: "#377fac", radius: 0.78, texture: "earth", glow: 0.33 },
  moon: { color: "#a5a5a9", radius: 0.76, texture: "moon" },
  sun: { color: "#f9bb55", radius: 0.75, texture: "sun", glow: 0.84 },
  neptune: { color: "#719aca", radius: 0.77, texture: "neptune", glow: 0.10 },
  proxima: { color: "#e67f55", radius: 0.72, texture: "proxima", glow: 0.60 },
};

function orbit(radius, height = 0) {
  return Array.from({ length: 81 }, (_, index) => {
    const angle = index / 80 * tau;
    return [Math.cos(angle) * radius, height, Math.sin(angle) * radius];
  });
}

function ellipse(radius, verticalRadius, tilt) {
  return orbit(radius).map(([x, , z]) => [
    x,
    z / radius * verticalRadius * Math.sin(tilt),
    z / radius * verticalRadius * Math.cos(tilt),
  ]);
}

function sphere(id, position, radius, extra = {}) {
  return { id, position, ...specimens[id], radius, ...extra };
}

function label(position, text, emphasized = false) {
  return { position, text, color: emphasized ? "#f4dc9e" : "#c5d8ea", emphasized };
}

function cue(points, color = "#799ba5", alpha = 0.5, dashed = true) {
  return { points, color, alpha, dashed };
}

function earthMoon(focusId) {
  const earthPosition = [-0.52, 0, 0];
  const moonPosition = [0.81, 0, 0];
  const moonOrbit = orbit(1.33).map(([x, , z]) => [earthPosition[0] + x, -0.025, z]);
  return {
    spheres: [
      sphere("earth", earthPosition, 0.44),
      sphere("moon", moonPosition, 0.12),
    ],
    points: [],
    lines: [
      cue(moonOrbit, "#6d8cab", 0.2, false),
      cue([earthPosition, moonPosition], "#b1bad0", 0.75),
    ],
    labels: [
      label([-0.52, 0.53, 0], "地球", focusId !== "moon"),
      label([0.81, 0.23, 0], "月球", focusId === "moon"),
      label([0.14, -0.23, 0], "平均约 38.44 万公里"),
    ],
    focusPosition: focusId === "moon" ? moonPosition : focusId === "earth" ? earthPosition : origin,
    view: { yaw: -0.10, pitch: 0.21, zoom: 1.04 },
  };
}

const solarAngles = [1.20, 2.60, 0.76, 5.05, 3.25, 1.39, 4.54, 5.99];
export const solarOrbitRadius = (au) => 0.14 + 0.98 * Math.log1p(au) / Math.log1p(planetOrbits.at(-1).au);

function solarSystem(focusId) {
  const focused = focusId === "earth-moon" ? "earth" : focusId;
  const spheres = [sphere("sun", origin, 0.113)];
  const lines = [];
  const labels = [label([0, 0.21, 0], "太阳", focused === "sun")];
  planetOrbits.forEach((planet, index) => {
    const { id, name, au, color } = planet;
    // Log-compress heliocentric distances so the inner and outer orbits are both legible.
    const starRadius = solarOrbitRadius(au);
    const angle = solarAngles[index];
    const position = [Math.cos(angle) * starRadius, 0, Math.sin(angle) * starRadius];
    const isFocus = focused === id;
    const radius = id === "jupiter" ? 0.065 : id === "saturn" ? 0.056 : index > 5 ? 0.043 : 0.032;
    spheres.push(sphere(id, position, radius, { color, texture: id }));
    lines.push(cue(orbit(starRadius), color, isFocus ? 0.85 : 0.30, false));
    if (id === "saturn")
      lines.push(cue(orbit(radius * 1.55).map(([x, , z]) => [position[0] + x, z * 0.2, position[2] + z]), color, 0.65, false));
    if (id === "earth") {
      const marker = [position[0] + 0.17, 0.09, position[2]];
      lines.push(cue([position, marker], color, 0.65, false));
      labels.push(label(marker, name, isFocus));
    } else if (isFocus || id === "jupiter" || id === "neptune") {
      labels.push(label([position[0], 0.115, position[2]], name, isFocus));
    }
  });
  const inner = solarOrbitRadius(planetOrbits[3].au);
  const outer = solarOrbitRadius(planetOrbits[4].au);
  const points = Array.from({ length: 76 }, (_, index) => {
    const angle = noise(index, 29) * tau;
    const radius = inner + (outer - inner) * (0.24 + noise(index, 73) * 0.5);
    return {
      position: [radius * Math.cos(angle), (noise(index, 51) - 0.5) * 0.035, radius * Math.sin(angle)],
      color: "#c6a7a3", size: 0.62, alpha: 0.39,
    };
  });
  if (!focused)
    labels.push(label([-0.31, 0.08, (inner + outer) * 0.38], "小行星带"));
  return {
    spheres, lines, labels, points,
    focusPosition: spheres.find(({ id }) => id === focused)?.position ?? origin,
    view: { yaw: -0.24, pitch: 0.81, zoom: 0.96 },
  };
}

function heliopause() {
  const boundary = ellipse(0.96, 0.68, Math.PI * 0.29);
  const end = boundary[4];
  return {
    spheres: [
      sphere("sun", origin, 0.10),
      { position: end, radius: 0.029, color: "#f4e3a5", glow: 0.49 },
    ],
    points: [],
    lines: [
      cue(orbit(0.23), "#7fb0f1", 0.54, false),
      cue(ellipse(0.96, 0.75, 0), "#9ca7df", 0.56),
      cue(ellipse(0.96, 0.61, Math.PI * 0.5), "#9ca7df", 0.62),
      cue(boundary, "#9ca7df", 0.38),
      cue([origin, end], "#e3bc68", 0.70),
    ],
    labels: [
      label([0, 0.18, 0], "太阳"),
      label([-0.25, -0.17, 0], "海王星轨道"),
      label([end[0], end[1] + 0.15, end[2]], "旅行者 1 号穿越点", true),
      label([0.28, -0.52, -0.2], "日球层顶示意"),
    ],
    view: { yaw: -0.12, pitch: 0.27, zoom: 1.04 },
  };
}

export function planetObject(id, focusId = null) {
  if (id === "earth-moon") return earthMoon(focusId);
  if (id === "solar-system") return solarSystem(focusId);
  if (id === "heliopause") return heliopause();
  if (!Object.hasOwn(specimens, id)) return null;
  return {
    spheres: [{ id, position: origin, ...specimens[id] }],
    points: [], lines: [], labels: [],
    view: { yaw: id === "earth" ? 0.35 : -0.16, pitch: 0.12, zoom: 1.05 },
  };
}

function earthLandMask() {
  const { width, height } = surfaceSize;
  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const ctx = mask.getContext("2d", { willReadFrequently: true });
  ctx.beginPath();
  for (const ring of landRings) {
    for (const [index, [lon, lat]] of ring.entries()) {
      const x = (lon + 180) * width / 360;
      const y = (90 - lat) * height / 180;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  ctx.fill("evenodd");
  return ctx.getImageData(0, 0, width, height).data;
}

function noise(x, y) {
  const amount = Math.sin(x * 81.17 + y * 142.88) * 12523.732;
  return amount - Math.floor(amount);
}

const craters = Array.from({ length: 33 }, (_, index) => {
  const lon = (noise(index, 1) - 0.5) * tau;
  const lat = Math.asin(2 * noise(index, 2) - 1);
  const radius = 0.018 + Math.pow(noise(index, 3), 2.0) * 0.105;
  return { lon, lat, radius };
});

function lunarShade(lon, lat, grain) {
  const plains = Math.max(0, Math.sin(lon * 2.2 + lat * 2.4) * Math.cos(lat * 4.0 - lon * 0.5) - 0.40);
  let value = 159 + grain * 27 - plains * 83;
  for (const crater of craters) {
    const wrapped = ((lon - crater.lon + Math.PI * 3) % tau) - Math.PI;
    const dx = wrapped * Math.cos(crater.lat);
    const dy = lat - crater.lat;
    const ratio = Math.hypot(dx, dy) / crater.radius;
    if (ratio < 1) value -= 23 * (1 - ratio * ratio);
    if (ratio > 0.76 && ratio < 1.17) value += 60 * (0.205 - Math.abs(ratio - 0.965));
  }
  return [value + 3, value + 2, value];
}

function rawSurface(texture, lon, lat, land) {
  const grain = noise(lon * 18, lat * 23) - 0.5;
  const ripple = Math.sin(lon * 17 + Math.sin(lat * 11) * 1.8) * Math.sin(lat * 37 - Math.sin(lon * 9));
  if (texture === "earth") {
    const cloud = Math.max(0, Math.sin(lon * 8.6 + lat * 23.4 + Math.sin(lon * 5.9)) +
      Math.cos(lon * 15.3 - lat * 17.2) - 1.39) * 0.69;
    const cap = Math.max(0, Math.abs(lat) - 1.19) * 3;
    const desert = Math.max(0, Math.cos(lat * 6.15 - 2.7) * Math.cos(lon * 1.38 - 0.42) - 0.37);
    const vegetation = Math.cos(lon * 7.9 + 1.0) * Math.cos(lat * 14.3) * 8;
    return [
      23 + land * (39 + 111 * desert + vegetation) + cap * (land ? 125 : 55) + cloud * 112 + grain * 5,
      72 + land * (54 + 41 * desert + vegetation) + cap * (land ? 100 : 53) + cloud * 88 + grain * 9,
      131 + land * (-71 + 49 * desert) + cap * (land ? 143 : 59) + cloud * 63 + grain * 10,
    ];
  }
  if (texture === "moon") return lunarShade(lon, lat, grain);
  if (texture === "sun" || texture === "proxima") {
    const hot = grain * 22 + ripple * 17;
    const proxima = texture === "proxima";
    return [252 + hot * 0.26, (proxima ? 133 : 182) + hot, (proxima ? 79 : 74) + hot * 0.86];
  }
  if (texture === "neptune") {
    const band = Math.sin(lat * 18 + Math.sin(lon * 3.1) * 0.38) * 7.5 +
      Math.cos(lat * 48 + Math.sin(lon * 6)) * 3;
    return [111 + band + grain * 7, 160 + band + grain * 7, 188 + band * 0.69 + grain * 4];
  }
  const color = planetOrbits.find(({ id }) => id === texture)?.color;
  if (!color) return [132, 157, 174];
  const band = (texture === "jupiter" || texture === "saturn") ? Math.sin(lat * 23) * 17 : ripple * 6;
  return [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16) + band + grain * 18);
}

// Textures use real Natural Earth coastlines for Earth and illustrative shading elsewhere.
// These are maps of the body surface, rotated in the renderer along with the sphere.
export function getPlanetTexture(texture) {
  if (!surfaceCache.has(texture)) {
    const { width, height } = surfaceSize;
    const data = new Uint8ClampedArray(width * height * 3);
    const land = texture === "earth" ? earthLandMask() : null;
    for (let row = 0; row < height; row++) {
      const lat = (90 - (row + 0.5) * 180 / height) * rad;
      for (let col = 0; col < width; col++) {
        const lon = ((col + 0.5) * 360 / width - 180) * rad;
        const offset = row * width + col;
        data.set(rawSurface(texture, lon, lat, land ? land[offset * 4 + 3] / 255 : 0), offset * 3);
      }
    }
    surfaceCache.set(texture, { width, height, data });
  }
  return surfaceCache.get(texture);
}

export function samplePlanetTexture(texture, lon, lat) {
  const { width, height, data } = getPlanetTexture(texture);
  const col = Math.floor((((lon + Math.PI) % tau + tau) % tau) * width / tau);
  const row = Math.max(0, Math.min(height - 1, Math.floor((Math.PI / 2 - lat) * height / Math.PI)));
  const i = (row * width + col) * 3;
  return [data[i], data[i + 1], data[i + 2]];
}
