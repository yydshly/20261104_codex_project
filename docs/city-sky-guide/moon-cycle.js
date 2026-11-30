const moonDemoDay = "2026-10-10";

const dayMilliseconds = 86_400_000;
const quarterNames = ["新月", "上弦月", "满月", "下弦月"];
const betweenQuarters = ["蛾眉月", "盈凸月", "亏凸月", "残月"];
let demoCycle;

export function moonCycle() {
  if (demoCycle) return demoCycle;

  const astronomy = globalThis.Astronomy;
  let quarter = astronomy.SearchMoonQuarter(new Date(moonDemoDay + "T00:00:00+08:00"));
  while (quarter.quarter !== 0) quarter = astronomy.NextMoonQuarter(quarter);

  const start = quarter.time.date;
  const quarters = quarterNames.map((name) => {
    const date = quarter.time.date;
    const offset = (date - start) / dayMilliseconds;
    quarter = astronomy.NextMoonQuarter(quarter);
    return { name, date, offset };
  });
  const end = quarter.time.date;
  demoCycle = { start, end, quarters, durationDays: (end - start) / dayMilliseconds };
  return demoCycle;
}

export function moonSample(date) {
  const astronomy = globalThis.Astronomy;
  const phase = astronomy.MoonPhase(date);
  const fraction = astronomy.Illumination("Moon", date).phase_fraction;
  // Allow a short interval around each exact quarter when sliding through the dates.
  const nearestQuarter = Math.round(phase / 90);
  const name = Math.abs(phase - nearestQuarter * 90) <= 3
    ? quarterNames[nearestQuarter % 4]
    : betweenQuarters[Math.floor(phase / 90)];
  return { phase, fraction, name };
}
