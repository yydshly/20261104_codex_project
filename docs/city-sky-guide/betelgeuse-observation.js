import { cities } from "./data/cities.js";
import { seasons } from "./data/seasons.js";
import { getObservingWeather } from "./observing-weather.js";
import { catalog, instant, starAt } from "./sky.js";
import { observationPlanAt, planTargetTonight } from "./tonight.js";
import { weatherObservation } from "./weather-observation-plan.js";

export const betelgeuseId = 27989;

export function betelgeuseTonight(city, now = new Date()) {
  return planTargetTonight(city, now, betelgeuseId);
}

export async function loadBetelgeuseWeather(city, plan, { now = new Date(), signal } = {}) {
  if (!plan.recommendedTime) return plan;
  const forecast = await getObservingWeather(city, { signal });
  const weather = weatherObservation(plan, forecast, now);
  return { ...observationPlanAt(city, plan, weather.time), weather };
}

export function betelgeusePractice(city, plan = betelgeuseTonight(city)) {
  if (plan.recommendedTime) {
    return { city, time: plan.recommendedTime, target: plan.target, example: false };
  }

  const winter = seasons.find(({ id }) => id === "winter");
  const example = betelgeuseTonight(city, instant(winter.day, 12 * 60));
  if (example.recommendedTime) {
    return { city, time: example.recommendedTime, target: example.target, example: true };
  }

  const beijing = cities.find(({ id }) => id === "beijing");
  const time = instant(winter.day, winter.minutes);
  const { id, name, mag } = catalog.get(betelgeuseId);
  return { city: beijing, time, target: { id, name, mag, ...starAt(id, time, beijing) }, example: true };
}
