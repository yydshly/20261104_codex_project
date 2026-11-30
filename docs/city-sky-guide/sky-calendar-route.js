import { cities } from "./data/cities.js";

export function calendarLink(city, event = "", mode = "", night = "", time) {
  const params = new URLSearchParams({ city: city.id });
  if (city.id === "device") {
    params.set("lat", city.lat.toFixed(2));
    params.set("lon", city.lon.toFixed(2));
    params.set("tz", city.timeZone);
  }
  if (night) params.set("night", night);
  if (time instanceof Date && Number.isFinite(time.getTime())) params.set("at", String(time.getTime()));
  return "#calendar" + (event ? "/" + event : "") + (mode ? "/" + mode : "") + "?" + params;
}

export function calendarCity(params, fallback) {
  const id = params.get("city");
  if (id !== "device") return cities.find((city) => city.id === id) ?? fallback;
  const lat = Number(params.get("lat")), lon = Number(params.get("lon"));
  const timeZone = params.get("tz");
  if (!params.get("lat") || !params.get("lon") || !Number.isFinite(lat) || Math.abs(lat) > 90 ||
      !Number.isFinite(lon) || Math.abs(lon) > 180 || !timeZone) return fallback;
  try { new Intl.DateTimeFormat("zh-CN", { timeZone }); } catch { return fallback; }
  return { id, name: "我的位置", lat, lon, timeZone };
}

export function calendarSelectionTime(params, night, timeZone) {
  const value = params.get("at");
  if (!value || !night?.time || params.get("night") !== night.day) return night?.time;
  const time = new Date(Number(value));
  if (!Number.isFinite(+time) || Math.abs(time - night.time) > 86400000) return night.time;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", hourCycle: "h23" }).formatToParts(time);
  const at = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const evening = new Date(`${at.year}-${at.month}-${at.day}T12:00:00Z`);
  if (Number(at.hour) < 12) evening.setUTCDate(evening.getUTCDate() - 1);
  return evening.toISOString().slice(0, 10) === night.day ? time : night.time;
}
