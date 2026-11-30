const minute = 60_000;
const hour = 60 * minute;
const weatherRank = { favorable: 0, mixed: 1, unknown: 2, poor: 3 };

function weatherPercent(value) {
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

function weatherStatus(cloud, rainChance) {
  if (cloud >= 80 || rainChance >= 45) return "poor";
  if (cloud === null || rainChance === null) return "unknown";
  return cloud <= 35 && rainChance <= 20 ? "favorable" : "mixed";
}

function inRange(value, start, end) {
  return Math.max(start, Math.min(end, value));
}

function weatherChoice(start, end, cloud, rainChance, preferred) {
  const status = weatherStatus(cloud, rainChance);
  const firstMinute = Math.ceil(start / minute) * minute;
  const lastMinute = Math.floor(end / minute) * minute;
  const candidate = preferred >= start && preferred <= end
    ? preferred
    : start + Math.min(10 * minute, (end - start) / 2);
  const time = firstMinute <= lastMinute
    ? inRange(Math.round(candidate / minute) * minute, firstMinute, lastMinute)
    : Math.floor(candidate);
  const distance = Math.abs(time - preferred) / hour;
  const duration = (end - start) / minute;
  const quality = (cloud ?? 0) + 2 * (rainChance ?? 0) + 2 * Math.max(0, 20 - duration);
  const score = 12 * distance + (status === "unknown" ? 0 : quality);
  return { status, time, cloud, rainChance, start, end, score };
}

export function weatherObservation(plan, forecast, now = new Date()) {
  const start = Math.max(plan?.windowStart?.getTime() ?? NaN, new Date(now).getTime());
  const end = plan?.windowEnd?.getTime() ?? NaN;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
    return { status: "no-window", time: null, cloud: null, rainChance: null, windowStart: null, windowEnd: null };
  }

  const recommended = plan.recommendedTime?.getTime();
  const preferred = Number.isFinite(recommended) ? inRange(recommended, start, end) : start;
  const hours = (forecast?.hours ?? [])
    .map((forecastHour) => ({ ...forecastHour, time: forecastHour?.time?.getTime?.() }))
    .filter(({ time }) => time <= end && time + hour > start)
    .sort((a, b) => a.time - b.time);

  const choices = [];
  let covered = start - 1;
  for (const forecastHour of hours) {
    const left = Math.max(start, forecastHour.time);
    // Hour labels denote the start of their forecast hour. Do not select its exclusive end.
    const right = Math.min(end, forecastHour.time + hour - 1);
    if (left > covered + 1) choices.push(weatherChoice(covered + 1, left - 1, null, null, preferred));
    choices.push(weatherChoice(left, right, weatherPercent(forecastHour.cloud), weatherPercent(forecastHour.rainChance), preferred));
    covered = Math.max(covered, right);
  }
  if (covered < end) choices.push(weatherChoice(covered + 1, end, null, null, preferred));
  choices.sort((a, b) => weatherRank[a.status] - weatherRank[b.status] || a.score - b.score || a.time - b.time);

  const choice = choices[0];
  return {
    status: choice.status,
    time: new Date(choice.time),
    cloud: choice.cloud,
    rainChance: choice.rainChance,
    windowStart: new Date(choice.start),
    windowEnd: new Date(choice.end),
  };
}
