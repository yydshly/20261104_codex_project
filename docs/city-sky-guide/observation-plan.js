import { cities } from "./data/cities.js";
import { catalog } from "./sky.js";

const storageKey = "xingye-observation-plan";
const storageVersion = 1;
const planCodePrefix = "XY1";
// Match the observatory date picker's range, which is expressed in Beijing time.
const firstSupportedTime = Date.parse("1900-01-01T00:00:00+08:00");
const endSupportedTime = Date.parse("2101-01-01T00:00:00+08:00");

function timestamp(value) {
  const time = value instanceof Date ? value.getTime() : value;
  return Number.isSafeInteger(time) && time >= firstSupportedTime && time < endSupportedTime ? time : null;
}

function deviceTimeZone(timeZone) {
  try {
    return new Intl.DateTimeFormat("zh-CN", { timeZone }).resolvedOptions().timeZone;
  } catch {
    return "Asia/Shanghai";
  }
}

function planCity(city) {
  const preset = cities.find(({ id }) => id === city?.id);
  if (preset) return { ...preset };
  if (city?.id !== "device" || !Number.isFinite(city.lat) || !Number.isFinite(city.lon) ||
      Math.abs(city.lat) > 90 || Math.abs(city.lon) > 180) return null;
  return {
    id: "device",
    name: "我的位置",
    lat: city.lat,
    lon: city.lon,
    timeZone: deviceTimeZone(city.timeZone),
  };
}

function planRecord(source) {
  if (!source) return null;
  const city = planCity(source.city);
  const id = source.targetId;
  const targetId = typeof id === "string" && /^\d+$/.test(id) ? Number(id) : id;
  const star = catalog.get(targetId);
  const plannedAt = timestamp(source.plannedAt);
  if (!city || !star?.name || plannedAt === null) return null;

  const plan = { city, targetId, targetName: star.name, plannedAt };
  const windowStart = timestamp(source.windowStart);
  const windowEnd = timestamp(source.windowEnd);
  if (windowStart !== null && windowEnd !== null && windowStart <= plannedAt && plannedAt <= windowEnd) {
    plan.windowStart = windowStart;
    plan.windowEnd = windowEnd;
  }
  return plan;
}

export function makeObservationPlan(city, plan) {
  return planRecord({
    city,
    targetId: plan?.targetId,
    plannedAt: plan?.recommendedTime,
    windowStart: plan?.windowStart,
    windowEnd: plan?.windowEnd,
  });
}

export function readObservationPlan() {
  try {
    const stored = JSON.parse(globalThis.localStorage.getItem(storageKey));
    if (!stored || (stored.version !== undefined && stored.version !== storageVersion)) return null;
    return planRecord(stored);
  } catch {
    return null;
  }
}

export function saveObservationPlan(plan) {
  const record = planRecord(plan);
  if (!record) return false;
  try {
    globalThis.localStorage.setItem(storageKey, JSON.stringify({ version: storageVersion, ...record }));
    return true;
  } catch {
    return false;
  }
}

export function encodeObservationPlan(record) {
  if (record?.city?.id === "device") return null;
  const plan = planRecord(record);
  if (!plan) return null;
  const fields = [planCodePrefix, plan.city.id, plan.targetId, plan.plannedAt];
  if (plan.windowStart !== undefined) fields.push(plan.windowStart, plan.windowEnd);
  else if (record.windowStart != null || record.windowEnd != null) return null;
  return fields.join(".");
}

export function decodeObservationPlan(code) {
  if (typeof code !== "string") return null;
  const [prefix, cityId, hip, ...times] = code.trim().split(".");
  if (prefix !== planCodePrefix || cityId === "device" || (times.length !== 1 && times.length !== 3)) return null;
  if (!/^[1-9]\d*$/.test(hip) || !times.every((time) => /^(?:0|-?[1-9]\d*)$/.test(time))) return null;
  const [plannedAt, windowStart, windowEnd] = times.map(Number);
  const plan = planRecord({ city: { id: cityId }, targetId: Number(hip), plannedAt, windowStart, windowEnd });
  return times.length === 3 && plan?.windowStart === undefined ? null : plan;
}
