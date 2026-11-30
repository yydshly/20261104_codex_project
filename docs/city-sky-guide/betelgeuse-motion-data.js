import { betelgeuseId } from "./betelgeuse-observation.js";
import { cities } from "./data/cities.js";
import { catalog, direction, starAt } from "./sky.js";
import { calendarAt, cityClock, cityWallHour } from "./tonight.js";

const minute = 60_000;
const day = 24 * 60 * minute;
const twilight = -12;
const evening = "2026-12-14";
const followingEvening = "2026-12-15";
const comparisonEvening = "2027-06-14";
const demoCity = cities.find(({ id }) => id === "haikou");
const { x, y, z, dec } = catalog.get(betelgeuseId);
const star = [x, y, z];

function sunAltitude(time, observer) {
  const equator = Astronomy.Equator("Sun", time, observer, true, true);
  return Astronomy.Horizon(time, observer, equator.ra, equator.dec).altitude;
}

function atLocalClock(clock, date, wall) {
  return new Date(cityWallHour(clock, date, wall.getUTCHours()) + wall.getUTCMinutes() * minute);
}

export function betelgeuseMotionAt(time, city) {
  const date = new Date(time);
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const moon = Astronomy.Equator("Moon", date, observer, true, true);
  const rotation = Astronomy.Rotation_EQJ_HOR(date, observer).rot;
  const helio = Astronomy.HelioVector("Earth", date);
  const earth = [helio.x, helio.y, helio.z];
  const distance = Math.hypot(...earth);
  return {
    ...starAt(betelgeuseId, date, city),
    sunAlt: sunAltitude(date, observer),
    moonAlt: Astronomy.Horizon(date, observer, moon.ra, moon.dec).altitude,
    moonFraction: Astronomy.Illumination("Moon", date).phase_fraction,
    zenith: rotation.map((axis) => axis[2]),
    sun: earth.map((axis) => -axis / distance),
    star,
    earth,
  };
}

function caseFor(city) {
  // Near-zenith crossings reverse azimuth almost instantly. Use the same
  // explicitly labelled example there as for places without a dark track.
  if (Math.abs(city.lat - dec) < 2) return null;
  const clock = cityClock(city.timeZone);
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const from = cityWallHour(clock, evening, 20);
  const until = cityWallHour(clock, followingEvening, 6);
  const samples = [];
  for (let moment = from; moment <= until; moment += 5 * minute) {
    const time = new Date(moment);
    samples.push({ time, ...starAt(betelgeuseId, time, city), sunAlt: sunAltitude(time, observer) });
  }
  const peak = samples.reduce((best, sample) => sample.alt > best.alt ? sample : best);
  if (peak === samples[0] || peak === samples.at(-1) || peak.sunAlt > twilight) return null;
  const first = samples.find(({ az, alt, sunAlt }) => az >= 55 && az <= 125 && alt >= 5 && sunAlt <= twilight);
  if (!first || peak.time - first.time < 60 * minute) return null;
  const track = samples.filter(({ time }) => time >= first.time && time <= peak.time);
  const tenOClock = cityWallHour(clock, evening, 22);
  let closest = Infinity;
  let baseline, halfYear;
  for (const sample of track) {
    const wall = calendarAt(clock, sample.time);
    const distanceFromTen = Math.abs(sample.time - tenOClock);
    if (distanceFromTen >= closest || sample.alt < 12 || sample.sunAlt > twilight) continue;
    // Prefer the same civil date + 6 months even when the observing night
    // crosses midnight. Resolve the offset separately for the destination date.
    const comparisonDate = wall.getUTCHours() < 12 ? "2027-06-15" : comparisonEvening;
    const time = atLocalClock(clock, comparisonDate, wall);
    if (sunAltitude(time, observer) > twilight || starAt(betelgeuseId, time, city).alt >= 0) continue;
    baseline = sample.time;
    halfYear = time;
    closest = distanceFromTen;
  }
  if (!baseline) return null;
  return {
    city,
    timeZone: clock.resolvedOptions().timeZone,
    nightStart: first.time,
    nightEnd: peak.time,
    baseline,
    halfYear,
    seasonDays: Math.round((calendarAt(clock, halfYear) - calendarAt(clock, baseline)) / day),
    track,
    crossingDirection: direction(peak.az),
  };
}

export function buildBetelgeuseMotion(city) {
  const local = caseFor(city);
  return local ? { ...local, example: false } : { ...caseFor(demoCity), example: true };
}

export function betelgeuseSeasonTime(lesson, dayOffset) {
  const offset = Math.round(dayOffset);
  if (offset <= 0) return lesson.baseline;
  if (offset >= lesson.seasonDays) return lesson.halfYear;
  const clock = cityClock(lesson.timeZone);
  const wall = calendarAt(clock, lesson.baseline);
  return atLocalClock(clock, new Date(+wall + offset * day), wall);
}
