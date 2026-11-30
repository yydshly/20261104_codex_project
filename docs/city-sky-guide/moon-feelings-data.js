import { moonSample } from "./moon-cycle.js";
import { direction, localNow } from "./sky.js";
import { calendarAt, cityClock, cityWallHour } from "./tonight.js";

const minute = 60_000;
const dayMs = 86_400_000;
const sunLimit = -6;
const moonLimit = 5;

function validDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(+date)) throw new RangeError("Expected a valid observation time");
  return date;
}

function civilNight(clock, now) {
  const local = calendarAt(clock, now);
  // A local 00:00–05:59 observation belongs to the preceding evening.
  if (local.getUTCHours() < 6) local.setUTCDate(local.getUTCDate() - 1);
  local.setUTCHours(0, 0, 0, 0);
  return local;
}

function bounds(clock, localDay) {
  const next = new Date(localDay);
  next.setUTCDate(next.getUTCDate() + 1);
  // Resolve the two civil dates separately. A night crossing a DST change
  // can be 11 or 13 elapsed hours even though the wall clock says 18–06.
  return {
    start: new Date(cityWallHour(clock, localDay, 18)),
    end: new Date(cityWallHour(clock, next, 6)),
  };
}

function altitude(body, at, observer) {
  const a = globalThis.Astronomy;
  const equatorial = a.Equator(body, at, observer, true, true);
  // No refraction option: geometric, topocentric altitude of the centre.
  const horizontal = a.Horizon(at, observer, equatorial.ra, equatorial.dec);
  return { az: horizontal.azimuth, alt: horizontal.altitude };
}

function crossings(body, level, start, end, observer) {
  const result = [];
  for (const sense of [-1, 1]) {
    let cursor = +start;
    for (let count = 0; count < 4 && cursor < +end; count += 1) {
      const found = Astronomy.SearchAltitude(body, observer, sense, new Date(cursor), (+end - cursor) / dayMs, level);
      if (!found || +found.date > +end) break;
      if (+found.date >= +start) result.push({ at: found.date, direction: sense });
      cursor = +found.date + 2000;
    }
  }
  return result.sort((a, b) => +a.at - +b.at);
}

function windowsFor(start, end, observer) {
  const points = [
    +start, +end,
    ...crossings("Sun", sunLimit, start, end, observer).map(({ at }) => +at),
    ...crossings("Moon", moonLimit, start, end, observer).map(({ at }) => +at),
  ].sort((a, b) => a - b).filter((value, index, all) => !index || value - all[index - 1] > 1000);
  const usable = (timestamp) => {
    const at = new Date(timestamp);
    return altitude("Sun", at, observer).alt < sunLimit && altitude("Moon", at, observer).alt >= moonLimit;
  };
  const windows = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    if (!usable((points[i] + points[i + 1]) / 2)) continue;
    // Keep endpoints inside the valid region and resolve the root-finder's
    // sub-second error. These are opportunity windows, not a weather promise.
    const startAt = points[i] + (usable(points[i]) ? 0 : 1500);
    const endAt = points[i + 1] - (usable(points[i + 1]) ? 0 : 1500);
    const previous = windows.at(-1);
    if (previous && startAt - +previous.end < 5000) previous.end = new Date(endAt);
    else if (endAt > startAt) windows.push({ start: new Date(startAt), end: new Date(endAt) });
  }
  return windows;
}

function bestMoonTime(windows, observer) {
  let bestAt = null;
  let bestAltitude = -Infinity;
  for (const window of windows) {
    const candidates = [+window.start, +window.end];
    for (let at = +window.start; at < +window.end; at += 10 * minute) candidates.push(at);
    for (const at of candidates) {
      const height = altitude("Moon", new Date(at), observer).alt;
      if (height > bestAltitude) { bestAltitude = height; bestAt = at; }
    }
  }
  if (bestAt == null) return null;
  const window = windows.find(({ start, end }) => bestAt >= +start && bestAt <= +end);
  let left = Math.max(+window.start, bestAt - 10 * minute);
  let right = Math.min(+window.end, bestAt + 10 * minute);
  while (right - left > 10_000) {
    const a = left + (right - left) / 3;
    const b = right - (right - left) / 3;
    if (altitude("Moon", new Date(a), observer).alt < altitude("Moon", new Date(b), observer).alt) left = a;
    else right = b;
  }
  return new Date((left + right) / 2);
}

function insideWindow(window, desired) {
  const firstMinute = Math.ceil(+window.start / minute) * minute;
  const lastMinute = Math.floor(+window.end / minute) * minute;
  return new Date(firstMinute <= lastMinute
    ? Math.max(firstMinute, Math.min(lastMinute, Math.round(desired / minute) * minute))
    : (+window.start + +window.end) / 2);
}

/**
 * A locally computed moon plan. All instants are Date objects; day/minutes in
 * toObservation() retain the observatory's existing UTC+8 storage convention.
 * fraction is 0–1, phase is degrees, az/alt are degrees, and azimuth is clockwise
 * from north. Weather, terrain and the eye's visibility threshold are not modeled.
 */
export function moonTonight(city, now = new Date()) {
  if (!city || !Number.isFinite(city.lat) || !Number.isFinite(city.lon) ||
      Math.abs(city.lat) > 90 || Math.abs(city.lon) > 180) throw new RangeError("Expected a valid city position");
  const observedNow = validDate(now);
  const clock = cityClock(city.timeZone);
  const timeZone = clock.resolvedOptions().timeZone;
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const localDay = civilNight(clock, observedNow);
  const { start: nightStart, end: nightEnd } = bounds(clock, localDay);
  const visibleWindows = windowsFor(nightStart, nightEnd, observer);
  const remainingWindows = visibleWindows.filter(({ end }) => +end > +observedNow).map(({ start, end }) => ({
    start: new Date(Math.max(+start, +observedNow)), end,
  }));
  const bestAt = bestMoonTime(visibleWindows, observer);

  function sampleAt(value) {
    const at = validDate(value);
    const moon = altitude("Moon", at, observer);
    const sunAlt = altitude("Sun", at, observer).alt;
    const phase = moonSample(at);
    const isNight = sunAlt < sunLimit;
    const aboveHorizon = moon.alt >= 0;
    return {
      at, ...moon, sunAlt, ...phase,
      phaseName: phase.name,
      illuminationPercent: phase.fraction * 100,
      direction: direction(moon.az),
      isNight, aboveHorizon,
      usable: isNight && moon.alt >= moonLimit,
      status: !aboveHorizon ? "below-horizon" : sunAlt >= 0 ? "daylight" : !isNight ? "twilight" : moon.alt < moonLimit ? "low" : "available",
    };
  }

  const current = sampleAt(observedNow);
  const preferredAt = new Date(cityWallHour(clock, localDay, 20) + 30 * minute);
  let previewAt;
  if (+observedNow >= +nightStart && +observedNow <= +nightEnd && current.usable) previewAt = observedNow;
  else if (remainingWindows.length) {
    const desired = Math.max(+observedNow, +preferredAt);
    const selected = remainingWindows.reduce((best, window) => {
      const candidate = Math.max(+window.start, Math.min(+window.end, desired));
      const bestCandidate = Math.max(+best.start, Math.min(+best.end, desired));
      return Math.abs(candidate - desired) < Math.abs(bestCandidate - desired) ? window : best;
    });
    previewAt = insideWindow(selected, desired);
  } else previewAt = bestAt ?? preferredAt;

  const lunarEvents = crossings("Moon", 0, nightStart, nightEnd, observer);
  const riseAt = lunarEvents.find(({ direction }) => direction === 1)?.at ?? null;
  const setAt = lunarEvents.find(({ direction }) => direction === -1)?.at ?? null;
  let nextVisibleAt = null;
  if (!remainingWindows.length) {
    for (let offset = 1; offset <= 7; offset += 1) {
      const nextLocalDay = new Date(localDay);
      nextLocalDay.setUTCDate(nextLocalDay.getUTCDate() + offset);
      const { start, end } = bounds(clock, nextLocalDay);
      const searchEnd = new Date(Math.min(+end, +observedNow + 7 * dayMs));
      if (+start >= +searchEnd) break;
      const nextWindows = windowsFor(start, searchEnd, observer);
      if (nextWindows.length) { nextVisibleAt = insideWindow(nextWindows[0], +nextWindows[0].start + 10 * minute); break; }
    }
  }

  const preview = sampleAt(previewAt);
  const hasWindow = visibleWindows.length > 0;
  const hasRemainingWindow = remainingWindows.length > 0;
  const darkness = altitude("Sun", new Date((+nightStart + +nightEnd) / 2), observer).alt < sunLimit ||
    crossings("Sun", sunLimit, nightStart, nightEnd, observer).length > 0;
  const status = hasRemainingWindow ? "available" : hasWindow ? "past-window" : !darkness ? "no-darkness" : "no-window";
  const reason = status === "available" ? "存在月球高于5°且太阳低于−6°的几何窗口，实际能否看见仍需检查云量、地形和遮挡。"
    : status === "past-window" ? "这一夜满足条件的时段已经过去，可以回看当时的星位，并查看下一次机会。"
      : status === "no-darkness" ? "当地18:00至次日06:00内，太阳没有落到地平线下6°，这段时间没有本页定义的暗夜窗口。"
        : (preview.fraction < 0.05 ? "本夜接近新月，月亮和太阳在天空中的方向较近。" : "本夜进入暗夜时，月亮在地平线下或位置过低。") +
          "当地18:00至次日06:00内，没有月球高于5°且太阳低于−6°同时成立的时段。";
  const formatter = new Intl.DateTimeFormat("zh-CN", { timeZone, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const timeFormatter = new Intl.DateTimeFormat("zh-CN", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return {
    city, timeZone, now: observedNow, nightDate: localDay.toISOString().slice(0, 10),
    nightStart, nightEnd, start: nightStart, end: nightEnd,
    windowStart: visibleWindows[0]?.start ?? null, windowEnd: visibleWindows.at(-1)?.end ?? null,
    visibleWindows, remainingWindows, hasWindow, hasRemainingWindow,
    bestAt, previewAt, preferredAt, current, preview, riseAt, setAt,
    nextVisibleAt, nextVisible: nextVisibleAt ? sampleAt(nextVisibleAt) : null,
    status, reason,
    thresholds: { moonAltitude: moonLimit, sunAltitude: sunLimit, geometric: true },
    riseSetNote: "月出月落指月球中心跨越几何地平线，不含大气折射、月面半径和地形，可能与常见月出月落表相差数分钟。",
    thinCrescent: preview.fraction < 0.05,
    visibilityNote: "星位与月相可计算；云层、建筑、山体和极细月牙的肉眼辨认能力不在本模型中。",
    sampleAt,
    toObservation(value = previewAt) { return { city, ...localNow(+validDate(value)) }; },
    formatTime(value, includeDate = true) { return (includeDate ? formatter : timeFormatter).format(validDate(value)) + "（当地时间）"; },
  };
}
