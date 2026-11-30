import { direction, equatorialView } from "./sky.js";
import { calendarAt, cityClock, cityWallHour } from "./tonight.js";
import { weatherObservation } from "./weather-observation-plan.js";

const hour = 3_600_000;
const dayMs = 24 * hour;
const samplesByNight = new Map();
const phaseNames = ["新月", "上弦月", "满月", "下弦月"];
const phaseNotes = [
  "月球和太阳在天空中的方向接近。可以趁夜里月光很弱，找较暗的星星。",
  "月面约一半被照亮。傍晚找月亮，沿着明暗交界看月面起伏。",
  "月球朝向地球的一面几乎全部被照亮。适合看月面，较暗的星星容易被月光淹没。",
  "月面约一半被照亮。后半夜到清晨可以找这半轮月亮。",
];

// Peak forecasts and activity dates are taken from the individual IMO annual editions.
// Radiants are J2000 in degrees. For Gemini the dated positions are interpolated from table 6.
const returns = [
  ["geminids", "2026-12-04", "2026-12-20", "2026-12-14T14:00Z"],
  ["ursids", "2026-12-17", "2026-12-26", "2026-12-22T22:00Z"],
  ["quadrantids", "2026-12-28", "2027-01-12", "2027-01-04T03:25Z"],
  ["geminids", "2027-12-04", "2027-12-20", "2027-12-14T20:00Z"],
  ["ursids", "2027-12-17", "2027-12-26", "2027-12-23T04:00Z"],
];
const showers = {
  geminids: {
    title: "双子座流星雨",
    summary: "轨迹往回延长，会交汇在双子座附近。去暗处用肉眼看开阔的天空，单颗流星出现的时刻和轨迹无法逐条预报。",
  },
  ursids: {
    title: "小熊座流星雨",
    summary: "辐射点在天球北部，北半球更有机会看到。月亮升高时，较暗的流星容易被月光淹没。",
    ra: 217, dec: 76,
  },
  quadrantids: {
    title: "象限仪座流星雨",
    summary: "辐射点在北天牧夫座附近。活动高峰时间较短，宜结合当地的黑夜和月光选时段。",
    ra: 230, dec: 49,
  },
};

const isoDay = (date) => date.toISOString().slice(0, 10);
const shiftDay = (day, offset) => isoDay(new Date(Date.parse(day) + offset * dayMs));
const dayInCity = (clock, date) => isoDay(calendarAt(clock, date));

function geminidsCoordinates(date) {
  const decemberDay = 1 + (date - Date.UTC(date.getUTCFullYear(), 11, 1)) / dayMs;
  const day = Math.max(4, Math.min(20, decemberDay));
  return { ra: 103 + day - 5, dec: day <= 15 ? 33 : 33 - (day - 15) / 5 };
}

function showerHorizon(shower, date, city) {
  const { ra, dec } = shower === "geminids" ? geminidsCoordinates(date) : showers[shower];
  return { ra, dec, ...equatorialView(ra, dec, date, city) };
}

export function geminidsRadiant(time, city) {
  return showerHorizon("geminids", new Date(time), city);
}

function bodyHorizon(body, date, observer) {
  const position = Astronomy.Equator(body, date, observer, true, true);
  return Astronomy.Horizon(date, observer, position.ra, position.dec);
}

function moonSky(date, observer) {
  const moon = bodyHorizon("Moon", date, observer);
  return {
    moonAlt: moon.altitude, moonAz: moon.azimuth,
    moonPercent: Math.round(Astronomy.Illumination("Moon", date).phase_fraction * 100),
  };
}

function slotDescription(event, { alt, az, moonAlt, moonPercent, sunAlt }) {
  const moon = moonAlt > 0 ? `月面照亮 ${moonPercent}%` : "月亮在地平线下";
  if (event.kind === "moon" && event.quarter === 0) {
    if (sunAlt <= -12 && moonAlt <= 0) return "太阳和月亮均在地平线下，月光干扰很小。";
    return `${sunAlt >= 0 ? "太阳在地平线上" : "太阳在地平线下"}，${moon}。`;
  }
  const name = event.kind === "shower" ? "辐射点" : "月亮";
  const where = alt < 0 ? `${direction(az)}方地平线下 ${Math.round(-alt)}°` : `${direction(az)}方，高 ${Math.round(alt)}°`;
  if (event.kind === "shower") return `${name}在${where}，${moon}。`;
  return `${name}在${where}，月面照亮 ${moonPercent}%。`;
}

export function calendarSlotSky(city, event, time) {
  const date = new Date(time);
  if (!Number.isFinite(date.getTime()) || !event) return "";
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const moon = moonSky(date, observer);
  const sky = event.kind === "shower" ? showerHorizon(event.shower, date, city)
    : { alt: moon.moonAlt, az: moon.moonAz, sunAlt: bodyHorizon("Sun", date, observer).altitude };
  return slotDescription(event, { ...sky, ...moon });
}

function skySamples(city, clock, day) {
  const key = [city.lat, city.lon, clock.resolvedOptions().timeZone, day].join("|");
  if (samplesByNight.has(key)) return samplesByNight.get(key);
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const start = cityWallHour(clock, day);
  const end = cityWallHour(clock, shiftDay(day, 1));
  const samples = [];
  for (let time = start; time < end; time += hour / 2) {
    const date = new Date(time);
    const sunAlt = bodyHorizon("Sun", date, observer).altitude;
    if (sunAlt > -6) continue;
    samples.push({ time: date, sunAlt, ...moonSky(date, observer) });
  }
  if (samplesByNight.size >= 120) samplesByNight.delete(samplesByNight.keys().next().value);
  samplesByNight.set(key, samples);
  return samples;
}

function localContext(city, now, forecast) {
  const clock = cityClock(city.timeZone);
  const local = calendarAt(clock, now);
  const startDay = isoDay(local);
  const endDay = shiftDay(startDay, 29);
  // The pre-dawn part of today can belong to the previous observing night.
  const dawn = local.getUTCHours() < 12 && bodyHorizon("Sun", now, new Astronomy.Observer(city.lat, city.lon, 0)).altitude <= -12;
  const firstNight = dawn ? shiftDay(startDay, -1) : startDay;
  const forecastEnd = cityWallHour(clock, shiftDay(firstNight, 4));
  const weather = new Map();
  for (const entry of forecast?.hours ?? []) {
    const time = entry.time.getTime();
    if (time < forecastEnd && time + hour > +now) weather.set(Math.floor(time / hour), entry);
  }
  return { clock, startDay, endDay, firstNight, now, weather };
}

function weatherAt(date, weather) {
  const reading = weather.get(Math.floor(date.getTime() / hour));
  if (!reading) return { weatherStatus: "unknown", cloud: null, rainChance: null };
  const { status, cloud, rainChance } = weatherObservation({
    windowStart: date, windowEnd: date, recommendedTime: date,
  }, { hours: [reading] }, date);
  return { weatherStatus: status, cloud, rainChance };
}

function viewingNight(city, context, event, day, from, until) {
  let best = null;
  for (const sample of skySamples(city, context.clock, day)) {
    const { time, sunAlt, moonAlt, moonAz, moonPercent } = sample;
    if (time < from || time >= until) continue;
    let alt = moonAlt;
    let az = moonAz;
    let quality;
    if (event.kind === "shower") {
      if (sunAlt > -12) continue;
      ({ alt, az } = showerHorizon(event.shower, time, city));
      if (alt < 5) continue;
      // Score is solely for comparing candidate slots, not a meteor rate or probability.
      const moonGlare = moonAlt > 0 ? moonPercent * (.18 + .32 * Math.sin(moonAlt * Math.PI / 180)) : 0;
      quality = 30 * Math.sin(alt * Math.PI / 180) - moonGlare + Math.min(6, -12 - sunAlt);
    } else if (event.quarter === 0) {
      if (sunAlt > -12 || moonAlt > 0) continue;
      alt = null;
      az = null;
      quality = Math.min(10, -12 - sunAlt);
    } else {
      if (moonAlt < 5) continue;
      quality = 24 * Math.sin(moonAlt * Math.PI / 180);
    }
    const weather = weatherAt(time, context.weather);
    // Unknown forecasts carry a small uncertainty penalty; a known clear hour wins otherwise equal slots.
    const weatherPenalty = (weather.cloud ?? 0) * .32 + (weather.rainChance ?? 0) * .38
      + (weather.weatherStatus === "unknown" ? 6 : 0)
      + (weather.weatherStatus === "poor" ? 30 : 0);
    const hoursFromPeak = Math.abs(time - event.instant) / hour;
    const score = quality - weatherPenalty - (event.kind === "shower" ? 1 : .6) * hoursFromPeak;
    if (best && score <= best.score) continue;
    best = {
      day, time, alt, az, direction: az === null ? null : direction(az),
      moonAlt, moonPercent, sunAlt, ...weather, score,
    };
  }
  if (!best) return null;
  const weatherNotes = [];
  if (best.cloud !== null) weatherNotes.push(`预报云量 ${best.cloud}%`);
  if (best.rainChance !== null) weatherNotes.push(`降水概率 ${best.rainChance}%`);
  best.reason = slotDescription(event, best) + (weatherNotes.length ? weatherNotes.join("，") + "。" : "暂无该时段天气预报。");
  return best;
}

function withNights(city, context, event, firstDay, lastDay, from, until) {
  const nights = [];
  let bestNight = null;
  for (let day = firstDay; day <= lastDay; day = shiftDay(day, 1)) {
    const night = viewingNight(city, context, event, day, from, until);
    if (!night) continue;
    nights.push(night);
    if (!bestNight || night.score > bestNight.score) bestNight = night;
  }
  return { ...event, nights, bestNight };
}

function showerEvent(row, clock) {
  const [shower, startDay, endDay, peak] = row;
  const year = peak.slice(0, 4);
  const instant = new Date(peak);
  return {
    id: `${shower}-${year}`, shower, kind: "shower", title: showers[shower].title,
    day: dayInCity(clock, instant), startDay, endDay, instant, summary: showers[shower].summary,
    sourceName: `国际流星组织 · ${year} 年历`,
    sourceUrl: `https://www.imo.net/files/meteor-shower/cal${year}.pdf`,
  };
}

function findShower(id) {
  return returns.find(([name, , , peak]) => id === `${name}-${peak.slice(0, 4)}`);
}

// Stable detail links work after a return leaves the rolling calendar.
export function calendarShowerEvent(city, eventId, { now = new Date(), forecast = null } = {}) {
  const row = findShower(eventId);
  if (!row) return null;
  const context = localContext(city, new Date(now), forecast);
  const event = showerEvent(row, context.clock);
  return withNights(city, context, event, event.startDay, event.endDay, -Infinity, Infinity);
}

export function calendarShowerNight(city, eventId, day, { now = new Date(), forecast = null } = {}) {
  const row = findShower(eventId);
  if (!row || typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < row[1] || day > row[2]) return null;
  const context = localContext(city, new Date(now), forecast);
  return viewingNight(city, context, showerEvent(row, context.clock), day, -Infinity, Infinity);
}

export function buildSkyCalendar(city, { now = new Date(), forecast = null } = {}) {
  const context = localContext(city, new Date(now), forecast);
  const { clock, startDay, endDay, firstNight } = context;
  const end = cityWallHour(clock, shiftDay(endDay, 1), 0);
  const events = [];
  for (const row of returns) {
    if (row[1] > endDay || row[2] < firstNight) continue;
    const event = showerEvent(row, clock);
    const first = firstNight > event.startDay ? firstNight : event.startDay;
    const last = endDay < event.endDay ? endDay : event.endDay;
    events.push(withNights(city, context, event, first, last, +context.now, end));
  }
  const start = cityWallHour(clock, startDay, 0);
  let quarter = Astronomy.SearchMoonQuarter(new Date(start));
  while (quarter.time.date.getTime() < end) {
    const instant = quarter.time.date;
    const day = dayInCity(clock, instant);
    const event = {
      id: `moon-${isoDay(instant)}-${quarter.quarter}`, kind: "moon", quarter: quarter.quarter,
      title: phaseNames[quarter.quarter], day, startDay: day, endDay: day, instant,
      summary: phaseNotes[quarter.quarter], sourceName: "Astronomy Engine · 月相星历",
      sourceUrl: "https://github.com/cosinekitty/astronomy/tree/master/source/js#searchmoonquarter",
    };
    const preceding = shiftDay(day, -1);
    events.push(withNights(city, context, event, firstNight > preceding ? firstNight : preceding, day, +context.now, end));
    quarter = Astronomy.NextMoonQuarter(quarter);
  }
  events.sort((a, b) => a.instant - b.instant);
  return { startDay, endDay, timeZone: clock.resolvedOptions().timeZone, events };
}

export function resolveCalendarEvent(city, eventId, calendar, now) {
  const current = calendar.events.find((event) => event.id === eventId || (eventId === "geminids" && event.shower === "geminids"));
  if (current) return current;
  if (eventId === "geminids") {
    const year = Number(calendar.startDay.slice(0, 4));
    return calendarShowerEvent(city, `geminids-${year}`, { now }) ?? calendarShowerEvent(city, "geminids-2027", { now });
  }
  if (/^(geminids|ursids|quadrantids)-\d{4}$/.test(eventId)) return calendarShowerEvent(city, eventId, { now });
  return null;
}
