const day = 86_400_000;
const degrees = 180 / Math.PI;
const components = ({ x, y, z }) => [x, y, z];
const unit = (vector) => {
  const length = Math.hypot(...vector);
  return vector.map((component) => component / length);
};

function angle(a, b) {
  const [ax, ay, az] = a;
  const [bx, by, bz] = b;
  const cross = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
  return Math.atan2(cross, ax * bx + ay * by + az * bz) * degrees;
}

function samplePath(start, periodDays, position) {
  return Array.from({ length: 97 }, (_, index) =>
    components(position(new Date(+start + index * periodDays * day / 96))));
}

export function buildSkyMotionOrbit({ city, timeZone, comparison }) {
  const astronomy = globalThis.Astronomy;
  const observerSite = new astronomy.Observer(city.lat, city.lon, 0);
  const start = comparison[0].time;
  const end = comparison.at(-1).time;

  function geometry(time) {
    const localFrame = astronomy.Rotation_EQJ_HOR(time, observerSite).rot;
    const sightline = (body) => unit(components(astronomy.Equator(body, time, observerSite, false, true).vec));
    return {
      time,
      // All vectors use the J2000 mean equator. Positions are in AU.
      observer: components(astronomy.ObserverVector(time, observerSite, false)),
      up: localFrame.map((axis) => axis[2]),
      north: localFrame.map((axis) => axis[0]),
      east: localFrame.map((axis) => -axis[1]),
      moon: components(astronomy.GeoMoon(time)),
      earth: components(astronomy.HelioVector("Earth", time)),
      jupiter: components(astronomy.HelioVector("Jupiter", time)),
      // The apparent sightlines include the observer's parallax and the
      // same corrections as the star chart. They differ slightly from
      // the straight lines to the simultaneous geometric positions.
      moonSight: sightline("Moon"),
      jupiterSight: sightline("Jupiter"),
    };
  }

  const first = geometry(start);
  function withAngles(state) {
    return {
      ...state,
      moonShift: angle(first.moonSight, state.moonSight),
      jupiterShift: angle(first.jupiterSight, state.jupiterSight),
      orbitShift: {
        moon: angle(first.moon, state.moon),
        earth: angle(first.earth, state.earth),
        jupiter: angle(first.jupiter, state.jupiter),
      },
    };
  }

  const baseline = withAngles(first);
  const last = withAngles(geometry(end));
  const samples = comparison.map(({ time }, index) =>
    index === 0 ? baseline : index === comparison.length - 1 ? last : withAngles(geometry(time)));

  function at(progress) {
    const offset = Math.min(1, Math.max(0, progress)) * (samples.length - 1);
    const index = Math.floor(offset);
    if (offset === index) return samples[index];
    const fraction = offset - index;
    const before = +samples[index].time;
    const after = +samples[index + 1].time;
    return withAngles(geometry(new Date(before + (after - before) * fraction)));
  }

  return {
    city, timeZone, start, end, comparison,
    baseline, last, at,
    // These guides trace the ephemerides across one mean orbital period,
    // so the starts of the paths are also the first-night body positions.
    moonPath: samplePath(start, 27.32, (time) => astronomy.GeoMoon(time)),
    earthPath: samplePath(start, 365.256, (time) => astronomy.HelioVector("Earth", time)),
    jupiterPath: samplePath(start, 4332.59, (time) => astronomy.HelioVector("Jupiter", time)),
  };
}
