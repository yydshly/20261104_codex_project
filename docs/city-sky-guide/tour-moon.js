import { moonCycle, moonSample } from "./moon-cycle.js";
import { formatHour, localNow } from "./sky.js";
import { drawMoonCycle } from "./moon-view.js";
import { clamp } from "./perspective.js";

const millisecondsPerDay = 86_400_000;

// The four holds align with the spoken names in the recorded narration.
function demoDate(seconds, reduced) {
  const { start, durationDays, quarters } = moonCycle();
  if (seconds === null) return quarters[1].date;
  const beats = [
    [0, -5],
    [3.53, -5],
    [13.44, 0],
    [13.84, 0],
    [14.55, quarters[1].offset],
    [14.95, quarters[1].offset],
    [15.87, quarters[2].offset],
    [16.3, quarters[2].offset],
    [17.45, quarters[3].offset],
    [17.96, quarters[3].offset],
    [20.17, durationDays],
  ];
  const next = beats.findIndex(([time]) => time > seconds);
  const from = next < 0 ? beats.at(-1) : beats[Math.max(0, next - 1)];
  let offset = from[1];
  if (!reduced && next > 0) {
    const [nextTime, nextOffset] = beats[next];
    const t = clamp((seconds - from[0]) / (nextTime - from[0]), 0, 1);
    offset += (nextOffset - from[1]) * t * t * (3 - 2 * t);
  }
  return new Date(start.getTime() + offset * millisecondsPerDay);
}

export function renderMoonOnTour(canvas, phaseLabel, fractionLabel, seconds, reduced) {
  const date = demoDate(seconds, reduced);
  const sample = moonSample(date);
  const observation = localNow(date.getTime());
  const lit = Number((sample.fraction * 100).toFixed(1));
  const label = "亮面占比 " + lit + "% · " +
    observation.day.slice(5) + " " + formatHour(observation.minutes);
  if (phaseLabel.textContent !== sample.name) phaseLabel.textContent = sample.name;
  if (fractionLabel.textContent !== label) fractionLabel.textContent = label;
  drawMoonCycle(canvas, sample);
}
