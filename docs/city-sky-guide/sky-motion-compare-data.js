import { betelgeuseId } from "./betelgeuse-observation.js";
import { cities } from "./data/cities.js";
import { catalog } from "./sky.js";
import { cityClock, cityWallHour } from "./tonight.js";

export const compareObjects = [
  { id: "Betelgeuse", skyId: betelgeuseId, name: "参宿四" },
  { id: "Jupiter", skyId: "Jupiter", name: "木星" },
  { id: "Moon", skyId: "Moon", name: "月亮" },
];

const radians = Math.PI / 180;
const step = 10 * 60_000;
const day = 24 * 3600_000;
const nights = 5;
const exampleDay = Date.UTC(2027, 1, 16);
const fallbackCity = cities.find(({ id }) => id === "haikou");
const { x, y, z } = catalog.get(betelgeuseId);
const fixedStar = { x, y, z };

function normalize({ x, y, z }) {
  const length = Math.hypot(x, y, z);
  return { x: x / length, y: y / length, z: z / length };
}

function separate(a, b) {
  const cross = Math.hypot(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  return Math.atan2(cross, a.x * b.x + a.y * b.y + a.z * b.z) / radians;
}

function horizontal({ x, y, z }) {
  return {
    az: (Math.atan2(-y, x) / radians + 360) % 360,
    alt: Math.atan2(z, Math.hypot(x, y)) / radians,
  };
}

function frameAt(time, observer) {
  const astronomy = globalThis.Astronomy;
  // Use the same topocentric correction as the observatory, in J2000 axes
  // so the dates can be registered against a fixed field of background stars.
  const body = (id) => normalize(astronomy.Equator(id, time, observer, false, true).vec);
  const rotation = astronomy.Rotation_EQJ_HOR(time, observer);
  const directions = { Betelgeuse: fixedStar, Jupiter: body("Jupiter"), Moon: body("Moon") };
  const local = Object.fromEntries(compareObjects.map(({ id }) => [
    id, astronomy.RotateVector(rotation, directions[id]),
  ]));
  const sunAlt = horizontal(astronomy.RotateVector(rotation, body("Sun"))).alt;
  const simultaneous = sunAlt <= -12 && Object.values(local).every((value) => horizontal(value).alt >= 5);
  return { time, rotation, directions, local, simultaneous };
}

function sampleAt(frame, origin, relative) {
  const vectors = relative ? frame.directions : frame.local;
  const original = relative ? origin.directions : origin.local;
  const positions = Object.fromEntries(compareObjects.map(({ id }) => {
    const vector = vectors[id];
    const view = horizontal(relative ? Astronomy.RotateVector(origin.rotation, vector) : vector);
    return [id, {
      ...view,
      shift: separate(original[id], vector),
      separation: separate(vectors.Betelgeuse, vector),
    }];
  }));
  const groundPositions = relative ? Object.fromEntries(compareObjects.map(({ id }) => [
    id, horizontal(frame.local[id]),
  ])) : positions;
  return { time: frame.time, positions, groundPositions };
}

function caseFor(city) {
  if (!Number.isFinite(city?.lat) || !Number.isFinite(city?.lon) || Math.abs(city.lat) > 90 || Math.abs(city.lon) > 180)
    return null;
  const clock = cityClock(city.timeZone);
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  for (const hour of [22, 23, 21]) {
    const comparison = Array.from({ length: nights }, (_, i) =>
      frameAt(new Date(cityWallHour(clock, exampleDay + i * day, hour)), observer));
    if (comparison.some((frame) => !frame.simultaneous)) continue;
    const first = comparison[0];

    // Follow a single continuous shared interval. A one-night tutorial ends
    // at the edge of our selected window, or where one object drops too low.
    const before = [], after = [];
    for (const [sign, output] of [[-1, before], [1, after]]) {
      for (let i = 1; i <= 12; i++) {
        const frame = frameAt(new Date(+first.time + sign * i * step), observer);
        if (!frame.simultaneous) break;
        output.push(frame);
      }
    }
    const night = [...before.reverse(), first, ...after];
    if (night.length < 10) continue;
    return {
      city,
      timeZone: clock.resolvedOptions().timeZone,
      night: night.map((frame) => sampleAt(frame, night[0], false)),
      comparison: comparison.map((frame) => sampleAt(frame, first, true)),
    };
  }
  return null;
}

export function buildSkyMotionComparison(city) {
  const local = caseFor(city);
  return local ? { ...local, example: false } : { ...caseFor(fallbackCity), example: true };
}
