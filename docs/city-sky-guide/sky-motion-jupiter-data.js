import { buildSkyMotionOrbit } from "./sky-motion-orbit-data.js";
import { cityClock, cityWallHour } from "./tonight.js";

export const jupiterTurnMarks = [
  { tag: "①", label: "转向前", color: "#a4dbfa" },
  { tag: "②", label: "转向时", color: "#ffc993" },
  { tag: "③", label: "转向后", color: "#a6e9cb" },
];

const day = 86_400_000;
const degrees = 180 / Math.PI;
const components = ({ x, y, z }) => [x, y, z];
const add = (a, b) => a.map((value, index) => value + b[index]);
const subtract = (a, b) => a.map((value, index) => value - b[index]);
const clampProgress = (progress) => Math.min(1, Math.max(0, progress));

function unit(vector) {
  const length = Math.hypot(...vector);
  return vector.map((component) => component / length);
}

function angle([ax, ay, az], [bx, by, bz]) {
  const cross = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
  return Math.atan2(cross, ax * bx + ay * by + az * bz) * degrees;
}

function signedArc(from, to) {
  return (to - from + 540) % 360 - 180;
}

function asVector([x, y, z]) {
  return { x, y, z };
}

function buildRetrograde(astronomy, orbit, longitudeOf) {
  const clock = cityClock(orbit.timeZone);
  const start = new Date(cityWallHour(clock, Date.UTC(2026, 10, 1)));
  const end = new Date(cityWallHour(clock, Date.UTC(2027, 5, 1)));
  const referenceDate = orbit.start;
  const observer = new astronomy.Observer(orbit.city.lat, orbit.city.lon, 0);
  // Keep the background fixed to the first chart night while scrubbing dates.
  const rotation = astronomy.Rotation_EQJ_HOR(referenceDate, observer);
  const sightAt = (time) => unit(components(astronomy.GeoVector("Jupiter", time, true)));
  const longitudeAt = (time) => longitudeOf(sightAt(new Date(time)));
  const baselineSight = sightAt(start);
  const baseLongitude = longitudeOf(baselineSight);

  // A station is where signed apparent ecliptic motion changes direction.
  // Measure on both sides of an instant and bisect each sign change.
  const rateAt = (time) => signedArc(longitudeAt(time - day / 8), longitudeAt(time + day / 8));
  function stationAt(left, right, wasDirect) {
    while (right - left > 1000) {
      const mid = (left + right) / 2;
      if ((rateAt(mid) > 0) === wasDirect) left = mid;
      else right = mid;
    }
    return new Date((left + right) / 2);
  }

  const turns = [];
  let previousDirect = rateAt(+start) > 0;
  let previousTime = +start;
  for (let time = +start + 4 * day; time < +end + 4 * day; time += 4 * day) {
    const sampleTime = Math.min(time, +end);
    const direct = rateAt(sampleTime) > 0;
    if (direct !== previousDirect) {
      turns.push({
        kind: direct ? "retrograde-end" : "retrograde-start",
        time: stationAt(previousTime, sampleTime, previousDirect),
      });
    }
    previousDirect = direct;
    previousTime = sampleTime;
  }
  const [firstTurn, secondTurn] = turns;

  function chartPosition(time) {
    const sight = sightAt(time);
    const { x, y, z } = astronomy.RotateVector(rotation, asVector(sight));
    const longitude = longitudeOf(sight);
    return {
      time,
      progress: (+time - +start) / (+end - +start),
      sight,
      longitude,
      longitudeShift: signedArc(baseLongitude, longitude),
      shift: angle(baselineSight, sight),
      az: (Math.atan2(-y, x) * degrees + 360) % 360,
      alt: Math.atan2(z, Math.hypot(x, y)) * degrees,
      phase: time < firstTurn.time ? "direct-before" : time < secondTurn.time ? "retrograde" : "direct-after",
    };
  }

  const stations = turns.map(({ kind, time }) => ({ ...chartPosition(time), kind }));
  const opposition = chartPosition(astronomy.SearchRelativeLongitude("Jupiter", 0, start).date);
  const dates = [start, end, ...stations.map(({ time }) => time)];
  for (let time = +start + day; time < +end; time += day) dates.push(new Date(time));
  const samples = dates.sort((first, second) => first - second).map(chartPosition);

  function at(progress) {
    const time = new Date(+start + (+end - +start) * clampProgress(progress));
    const earth = components(astronomy.HelioVector("Earth", time));
    return {
      ...chartPosition(time),
      earth,
      jupiter: components(astronomy.HelioVector("Jupiter", time)),
      origin: earth,
    };
  }

  return { start, end, referenceDate, stations, opposition, samples, at };
}

export function buildJupiterMotion(comparison, orbit = buildSkyMotionOrbit(comparison)) {
  const astronomy = globalThis.Astronomy;
  // Use one fixed ecliptic for east/west through both the short and long views.
  const eclipticRotation = astronomy.Rotation_EQJ_ECL();
  const longitudeOf = (sight) => {
    const { x, y } = astronomy.RotateVector(eclipticRotation, asVector(sight));
    return (Math.atan2(y, x) * degrees + 360) % 360;
  };
  const first = orbit.baseline;
  const geometricBaseline = unit(subtract(first.jupiter, first.earth));
  const apparentOrigin = add(first.earth, first.observer);
  const conventions = {
    geometric: { origin: first.earth, sight: geometricBaseline, longitude: longitudeOf(geometricBaseline) },
    apparent: { origin: apparentOrigin, sight: first.jupiterSight, longitude: longitudeOf(first.jupiterSight) },
  };

  function at(progress, mode = "both") {
    const state = orbit.at(clampProgress(progress));
    const earth = mode === "jupiter" ? first.earth : state.earth;
    const jupiter = mode === "earth" ? first.jupiter : state.jupiter;
    // Frozen-planet cases use Earth-center geometry. The both-moving case
    // uses the same position and corrections as the first star chart.
    const measurement = mode === "both" ? "apparent" : "geometric";
    const baseline = conventions[measurement];
    const observer = mode === "both" ? state.observer : [0, 0, 0];
    const origin = mode === "both" ? add(earth, observer) : earth;
    const sight = mode === "both" ? state.jupiterSight : unit(subtract(jupiter, origin));
    const longitude = longitudeOf(sight);
    return {
      mode, measurement, time: state.time, earth, jupiter, origin, sight, observer, longitude,
      baselineOrigin: baseline.origin,
      baselineSight: baseline.sight,
      shift: mode === "both" ? state.jupiterShift : angle(baseline.sight, sight),
      longitudeShift: signedArc(baseline.longitude, longitude),
      earthShift: mode === "jupiter" ? 0 : state.orbitShift.earth,
      jupiterShift: mode === "earth" ? 0 : state.orbitShift.jupiter,
    };
  }

  return {
    city: orbit.city,
    timeZone: orbit.timeZone,
    start: orbit.start,
    end: orbit.end,
    orbit,
    baseline: at(0),
    last: at(1),
    at,
    retrograde: buildRetrograde(astronomy, orbit, longitudeOf),
  };
}
