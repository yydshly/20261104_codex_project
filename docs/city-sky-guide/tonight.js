import { catalog, starAt } from "./sky.js";

const minute = 60_000;
const hour = 60 * minute;
const sampleStep = 20 * minute;
const sunLimit = -12;
const starLimit = 15;
const minUp = Math.sin(starLimit * Math.PI / 180);
const brightStars = [...catalog.values()].filter((star) => star.name && star.mag <= 2.2);

export function cityClock(timeZone) {
  const options = {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  };
  try {
    return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: timeZone || "Asia/Shanghai" });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "Asia/Shanghai" });
  }
}

export function calendarAt(clock, date) {
  const parts = Object.fromEntries(clock.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute));
}

export function cityWallHour(clock, localDate, atHour = 12) {
  const wallClock = new Date(localDate).setUTCHours(atHour, 0, 0, 0);
  let time = wallClock;
  // Resolve each civil date separately so twilight and calendar windows survive DST changes.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const local = calendarAt(clock, new Date(time));
    const difference = wallClock - local.getTime();
    if (!difference) break;
    time += difference;
  }
  return time;
}

function sunAt(date, observer) {
  const astronomy = globalThis.Astronomy;
  const equator = astronomy.Equator("Sun", date, observer, true, true);
  return astronomy.Horizon(date, observer, equator.ra, equator.dec).altitude;
}

function sampleNight(start, end, now, observer) {
  const times = new Set([end]);
  if (now >= start && now <= end) times.add(now);
  for (let time = start; time < end; time += sampleStep) times.add(time);
  return [...times].sort((a, b) => a - b).map((time) => {
    const date = new Date(time);
    const dark = sunAt(date, observer) <= sunLimit;
    // The horizontal z components are the observer's zenith in the J2000 basis.
    const up = dark ? Astronomy.Rotation_EQJ_HOR(date, observer).rot.map((axis) => axis[2]) : null;
    return { time, up };
  });
}

function altitudeSine(star, sample) {
  if (!sample.up) return -Infinity;
  const [x, y, z] = sample.up;
  return star.x * x + star.y * y + star.z * z;
}

function usableWindow(star, samples, now) {
  const firstFuture = samples.findIndex((sample) => sample.time >= now && altitudeSine(star, sample) >= minUp);
  if (firstFuture < 0) return null;
  let first = firstFuture;
  let last = firstFuture;
  while (first > 0 && altitudeSine(star, samples[first - 1]) >= minUp) first -= 1;
  while (last < samples.length - 1 && altitudeSine(star, samples[last + 1]) >= minUp) last += 1;
  const wait = (samples[firstFuture].time - now) / hour;
  const duration = (samples[last].time - samples[firstFuture].time) / minute;
  const altitude = altitudeSine(star, samples[firstFuture]);
  const score = star.mag + wait * 1.5 + Math.max(0, .6 - altitude) * 3 + Math.max(0, 45 - duration) / 45;
  return { star, first, last, score };
}

function findBoundary(start, end, available, opening) {
  while (end - start > minute) {
    const middle = Math.floor((start + end) / 2);
    if (available(middle) === opening) end = middle;
    else start = middle;
  }
  return opening ? end : start;
}

function currentStatus(sunAltitude, current) {
  if (!current) return "no-target";
  if (sunAltitude >= 0) return "daylight";
  if (sunAltitude > sunLimit) return "twilight";
  if (current.alt < 0) return "below";
  return current.alt < starLimit ? "low" : "visible";
}

function planNight(city, now, preferredId, allowOtherStars) {
  const date = new Date(now);
  const timestamp = date.getTime();
  const clock = cityClock(city.timeZone);
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const localDate = calendarAt(clock, date);
  const sunAltitude = sunAt(date, observer);
  // The hours after midnight still belong to the previous evening while the sky remains dark.
  if (localDate.getUTCHours() < 12 && sunAltitude <= sunLimit) localDate.setUTCDate(localDate.getUTCDate() - 1);
  const nightDate = localDate.toISOString().slice(0, 10);
  const nextLocalDate = new Date(localDate);
  nextLocalDate.setUTCDate(nextLocalDate.getUTCDate() + 1);
  const samples = sampleNight(cityWallHour(clock, localDate), cityWallHour(clock, nextLocalDate), timestamp, observer);

  const preferred = preferredId == null ? null : catalog.get(Number(preferredId));
  const supportedPreferred = preferred?.name && preferred.mag <= 4;
  let window = supportedPreferred ? usableWindow(preferred, samples, timestamp) : null;
  const preferredStatus = preferredId == null ? null : !supportedPreferred ? "invalid" : window ? "available" : "no-window";
  if (!window && allowOtherStars) {
    for (const star of brightStars) {
      const candidate = usableWindow(star, samples, timestamp);
      if (candidate && (!window || candidate.score < window.score)) window = candidate;
    }
  }

  const plan = {
    timeZone: clock.resolvedOptions().timeZone,
    nightDate,
    targetId: null,
    target: null,
    current: null,
    sunAltitude,
    status: "no-target",
    recommendedTime: null,
    windowStart: null,
    windowEnd: null,
    preferredId: preferred?.id ?? preferredId,
    preferredStatus,
    preferredCurrent: supportedPreferred ? starAt(preferred.id, date, city) : null,
    hasDarkness: samples.some(({ time, up }) => time >= timestamp && up),
  };
  if (!window) {
    if (!allowOtherStars && supportedPreferred) {
      const { id, name, mag } = preferred;
      return {
        ...plan,
        targetId: id,
        target: { id, name, mag, ...plan.preferredCurrent },
        current: plan.preferredCurrent,
        status: currentStatus(sunAltitude, plan.preferredCurrent),
      };
    }
    return plan;
  }

  const { star, first, last } = window;
  const available = (time) => {
    const sample = new Date(time);
    return sunAt(sample, observer) <= sunLimit && starAt(star.id, sample, city).alt >= starLimit;
  };
  const starts = first === 0 ? samples[first].time : findBoundary(samples[first - 1].time, samples[first].time, available, true);
  const ends = last === samples.length - 1 ? samples[last].time : findBoundary(samples[last].time, samples[last + 1].time, available, false);
  const earliest = Math.max(timestamp, starts);
  const preferredTime = earliest === timestamp ? timestamp : earliest + Math.min(15 * minute, (ends - earliest) / 2);
  const firstMinute = Math.ceil(starts / minute) * minute;
  const lastMinute = Math.floor(ends / minute) * minute;
  // The observatory's date and timeline store whole minutes.
  const recommendedTime = new Date(firstMinute <= lastMinute
    ? Math.max(firstMinute, Math.min(lastMinute, Math.floor(preferredTime / minute) * minute))
    : preferredTime);
  const current = starAt(star.id, date, city);
  return {
    ...plan,
    targetId: star.id,
    target: { id: star.id, name: star.name, mag: star.mag, ...starAt(star.id, recommendedTime, city) },
    current,
    status: currentStatus(sunAltitude, current),
    recommendedTime,
    windowStart: new Date(starts),
    windowEnd: new Date(ends),
  };
}

export function planTonight(city, now = new Date(), preferredId = null) {
  return planNight(city, now, preferredId, true);
}

export function planTargetTonight(city, now, targetId) {
  return planNight(city, now, targetId, false);
}

export function planComingNights(city, now = new Date(), count = 4) {
  const total = Math.floor(count);
  if (!Number.isFinite(total) || total < 1) return [];
  const first = planTonight(city, now);
  const plans = [first];
  const clock = cityClock(first.timeZone);
  const evening = new Date(first.nightDate + "T00:00:00Z");
  while (plans.length < total) {
    evening.setUTCDate(evening.getUTCDate() + 1);
    plans.push(planTonight(city, new Date(cityWallHour(clock, evening))));
  }
  return plans;
}

export function observationPlanAt(city, plan, time) {
  if (time == null || !plan?.target || !plan.windowStart || !plan.windowEnd) return plan;
  const date = new Date(time);
  if (!Number.isFinite(date.getTime()) || date < plan.windowStart || date > plan.windowEnd) return plan;
  return {
    ...plan,
    recommendedTime: date,
    target: { ...plan.target, ...starAt(plan.targetId, date, city) },
  };
}
