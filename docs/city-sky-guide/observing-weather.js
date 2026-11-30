import { cities } from "./data/cities.js";

const cacheDuration = 15 * 60 * 1000;
const hourSeconds = 3600;
const cached = new Map();
const pending = new Map();

const percentage = (value) => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;

function weatherCoordinates(city) {
  if (city?.id === "device") {
    const { lat, lon } = city;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      throw new Error("Invalid device coordinates for weather forecast.");
    }
    const round = (degrees) => (Math.round(degrees * 20) / 20).toFixed(2);
    return { latitude: round(lat), longitude: round(lon) };
  }
  const preset = cities.find(({ id }) => id === city?.id);
  if (!preset) throw new Error("Weather forecasts require a preset city or valid device coordinates.");
  return { latitude: String(preset.lat), longitude: String(preset.lon) };
}

function forecastRequest(city) {
  const { latitude, longitude } = weatherCoordinates(city);
  const parameters = new URLSearchParams({
    hourly: "cloud_cover,precipitation_probability",
    current: "cloud_cover",
    timezone: "GMT",
    timeformat: "unixtime",
    forecast_days: 6,
  });
  const key = `${Number(latitude)},${Number(longitude)}?${parameters}`;
  parameters.set("latitude", latitude);
  parameters.set("longitude", longitude);
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = parameters;
  return { url, key };
}

function forecastTime(seconds) {
  if (!Number.isSafeInteger(seconds)) return null;
  const date = new Date(seconds * 1000);
  return Number.isFinite(date.getTime()) ? date : null;
}

function forecastHours(payload) {
  const { time, cloud_cover, precipitation_probability } = payload?.hourly ?? {};
  const clouds = Array.isArray(cloud_cover) ? cloud_cover : null;
  const rain = Array.isArray(precipitation_probability) ? precipitation_probability : null;
  if (!Array.isArray(time) || (!clouds && !rain)) {
    throw new Error("Open-Meteo returned invalid hourly forecast data.");
  }

  const hours = [];
  for (const [index, seconds] of time.entries()) {
    const date = forecastTime(seconds);
    if (!date) continue;
    if (hours.at(-1)?.time >= date) throw new Error("Open-Meteo returned out-of-order forecasts.");

    const consecutive = time[index + 1] === seconds + hourSeconds;
    const startCloud = percentage(clouds?.[index]);
    const endCloud = percentage(clouds?.[index + 1]);
    hours.push({
      time: date,
      cloud: consecutive && startCloud !== null && endCloud !== null ? Math.max(startCloud, endCloud) : null,
      // Probability is reported for the hour ending at the forecast timestamp.
      rainChance: consecutive ? percentage(rain?.[index + 1]) : null,
    });
  }
  if (!hours.length) throw new Error("Open-Meteo returned no usable forecast times.");
  return hours;
}

async function fetchWeather(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException("Weather forecast timed out.", "TimeoutError")), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: "omit", cache: "no-store" });
    if (!response.ok) throw new Error(`Open-Meteo forecast request failed (${response.status}).`);
    const payload = await response.json();
    const forecast = { fetchedAt: new Date(), hours: forecastHours(payload), source: "Open-Meteo" };
    const currentTime = forecastTime(payload.current?.time);
    if (currentTime) forecast.current = { time: currentTime, cloud: percentage(payload.current.cloud_cover) };
    return forecast;
  } finally {
    clearTimeout(timer);
  }
}

function cancelReason(signal) {
  return signal.reason ?? new DOMException("Weather forecast cancelled.", "AbortError");
}

export async function getObservingWeather(city, { signal, timeoutMs = 6500 } = {}) {
  if (signal?.aborted) throw cancelReason(signal);
  const { url, key } = forecastRequest(city);
  const freshAfter = Date.now() - cacheDuration;
  for (const [cachedKey, value] of cached) {
    if (value.fetchedAt.getTime() <= freshAfter) cached.delete(cachedKey);
  }
  const previous = cached.get(key);
  if (previous) return previous;

  let request = pending.get(key);
  if (!request) {
    request = fetchWeather(url, timeoutMs).then((forecast) => {
      const hasCurrentCloud = forecast.current?.cloud != null;
      if (hasCurrentCloud || forecast.hours.some(({ cloud, rainChance }) => cloud !== null || rainChance !== null)) {
        cached.set(key, forecast);
      }
      return forecast;
    }).finally(() => pending.delete(key));
    pending.set(key, request);
  }
  if (!signal) return request;

  // Cancelling a view must leave other views' shared forecast request intact.
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(cancelReason(signal));
    signal.addEventListener("abort", onAbort, { once: true });
    request.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}
