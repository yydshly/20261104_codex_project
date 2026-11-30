import { stars, starNames } from "./data/stars.js";
const rad = Math.PI / 180;
export const formatHour = (m) =>
  [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, "0")).join(":");
export const instant = (day, minutes) =>
  new Date(day + "T" + formatHour(minutes) + ":00+08:00");
export const direction = (az) =>
  ["北", "东北", "东", "东南", "南", "西南", "西", "西北"][
    Math.round(az / 45) % 8
  ];
export function localNow(timestamp = Date.now()) {
  const date = new Date(timestamp + 8 * 3600000);
  return {
    day: date.toISOString().slice(0, 10),
    minutes: date.getUTCHours() * 60 + date.getUTCMinutes(),
  };
}
const vectors = stars.map(([id, ra, dec, mag, bv]) => {
  const c = Math.cos(dec * rad);
  return {
    id,
    ra,
    dec,
    mag,
    bv,
    name: starNames[id]?.zh,
    en: starNames[id]?.en,
    x: c * Math.cos(ra * rad),
    y: c * Math.sin(ra * rad),
    z: Math.sin(dec * rad),
  };
});
export const catalog = new Map(vectors.map((s) => [s.id, s]));
const bodies = {
  Moon: "月球",
  Venus: "金星",
  Jupiter: "木星",
  Mars: "火星",
  Saturn: "土星",
  Mercury: "水星",
};
function horizontal(s, r) {
  const north = r[0][0] * s.x + r[1][0] * s.y + r[2][0] * s.z;
  const west = r[0][1] * s.x + r[1][1] * s.y + r[2][1] * s.z;
  const up = r[0][2] * s.x + r[1][2] * s.y + r[2][2] * s.z;
  return {
    az: (Math.atan2(-west, north) / rad + 360) % 360,
    alt: Math.asin(Math.max(-1, Math.min(1, up))) / rad,
  };
}
function planetPosition(body, date, observer) {
  const a = globalThis.Astronomy,
    eq = a.Equator(body, date, observer, true, true),
    h = a.Horizon(date, observer, eq.ra, eq.dec);
  return { az: h.azimuth, alt: h.altitude };
}
export function starAt(id, date, city) {
  return horizontal(
    catalog.get(id),
    Astronomy.Rotation_EQJ_HOR(
      date,
      new Astronomy.Observer(city.lat, city.lon, 0),
    ).rot,
  );
}
export function equatorialView(ra, dec, date, city) {
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const cosDec = Math.cos(dec * rad);
  const vector = { x: cosDec * Math.cos(ra * rad), y: cosDec * Math.sin(ra * rad), z: Math.sin(dec * rad) };
  return {
    ...horizontal(vector, Astronomy.Rotation_EQJ_HOR(date, observer).rot),
    sunAlt: planetPosition("Sun", date, observer).alt,
  };
}
export function nightTrack(day, city) {
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const midnight = instant(day, 0).getTime();
  const belowTwilight = (minutes) => {
    const date = new Date(midnight + minutes * 60000);
    return planetPosition("Sun", date, observer).alt < -12;
  };
  const boundaries = [0];
  const startsDark = belowTwilight(0);
  let dark = startsDark;
  for (let minute = 15; minute <= 1440; minute += 15) {
    const next = belowTwilight(minute);
    if (next === dark) continue;
    let a = minute - 15,
      b = minute;
    while (b - a > 1) {
      const middle = Math.floor((a + b) / 2);
      if (belowTwilight(middle) === dark) a = middle;
      else b = middle;
    }
    boundaries.push((b / 1440) * 100);
    dark = next;
  }
  boundaries.push(100);
  return boundaries
    .slice(0, -1)
    .map((start, i) => {
      const isDark = i % 2 === 0 ? startsDark : !startsDark;
      return (isDark ? "#9b825c" : "#324155") + " " + start + "% " + boundaries[i + 1] + "%";
    })
    .join(", ");
}
export function makeSky(date, city, { includeBelowHorizon = false } = {}) {
  const a = globalThis.Astronomy,
    observer = new a.Observer(city.lat, city.lon, 0),
    r = a.Rotation_EQJ_HOR(date, observer).rot;
  const visible = [];
  for (const s of vectors) {
    const h = horizontal(s, r);
    if (includeBelowHorizon || h.alt >= 0) visible.push(Object.assign({}, s, h, { kind: "恒星" }));
  }
  const planets = [];
  for (const [id, name] of Object.entries(bodies)) {
    const h = planetPosition(id, date, observer),
      info = a.Illumination(id, date);
    const body = {
      id,
      name,
      en: id,
      kind: id === "Moon" ? "月球" : "行星",
      mag: info.mag,
      ...h,
    };
    planets.push(body);
    if (h.alt >= 0) visible.push(body);
  }
  const byId = new Map(visible.map((s) => [s.id, s]));
  const sun = planetPosition("Sun", date, observer);
  const sunAlt = sun.alt;
  const rank = (s) =>
    s.mag + Math.max(0, 28 - s.alt) * 0.18 + (s.id === "Moon" ? 12 : 0);
  const targets = visible
    .filter((s) => s.name && s.alt > 8)
    .sort((s, t) => rank(s) - rank(t));
  const gal = a.Rotation_GAL_EQJ().rot;
  const band = [];
  for (let lon = 0; lon <= 360; lon += 2) {
    const x = Math.cos(lon * rad),
      y = Math.sin(lon * rad);
    band.push(
      horizontal(
        {
          x: x * gal[0][0] + y * gal[1][0],
          y: x * gal[0][1] + y * gal[1][1],
          z: x * gal[0][2] + y * gal[1][2],
        },
        r,
      ),
    );
  }
  return {
    visible,
    sun,
    toJ2000: new Float32Array(
      [0, 1, 2].flatMap((i) => r.map((axis) => axis[i])),
    ),
    byId,
    targets,
    planets,
    band,
    sunAlt,
    phase: a.MoonPhase(date),
    moonFraction: a.Illumination("Moon", date).phase_fraction,
  };
}
export function skyColor(s) {
  if (s.kind === "月球") return "#f7e6b9";
  if (s.kind === "行星") return "#edc990";
  if (s.bv === null) return "#dce4ef";
  if (s.bv > 1.25) return "#efb98e";
  if (s.bv > 0.65) return "#f5dfba";
  if (s.bv < 0.15) return "#b4d2ff";
  return "#e0e9f5";
}
