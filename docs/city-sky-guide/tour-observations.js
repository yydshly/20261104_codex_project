import { cities } from "./data/cities.js";
import { seasons, seasonCityId } from "./data/seasons.js";
import { formatHour, instant, localNow, makeSky, starAt } from "./sky.js";
import { clamp } from "./perspective.js";

export const citySwitch = 7.3;
export const nightMotion = { start: 6.1, end: 9.55 };
const polaris = 11767;
const dipperHandle = 67301;
const minute = 60_000;

const seasonById = new Map(seasons.map((season) => [season.id, season]));
const constellationDate = instant("2026-07-18", 21 * 60);
const sydney = cities.find(({ id }) => id === "sydney");
const sydneyClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Australia/Sydney", dateStyle: "short", timeStyle: "short",
});
// Boundaries and connecting lines enter at the corresponding spoken phrases.
const constellationShots = [
  {
    start: 0, boundaryFrom: 2.1, patternFrom: 5.72,
    id: "UMa", name: "大熊座", pattern: "dipper", patternName: "北斗七星",
    shape: "勺形星群", camera: { az: 312, alt: 40, fov: 78 },
    wide: { az: 317, alt: 38, fov: 89 },
  },
  {
    start: 9.5, boundaryFrom: 10.34, patternFrom: 11.48,
    id: "Cas", name: "仙后座", pattern: "cassiopeia", patternName: "五颗亮星",
    shape: "W 形折线", camera: { az: 23, alt: 21, fov: 51 },
  },
  {
    start: 14.48, boundaryFrom: 15.12, patternFrom: 15.62,
    id: "Cru", name: "南十字座", pattern: "crux", patternName: "四颗亮星",
    shape: "十字形", camera: { az: 214, alt: 27, fov: 30 },
    wide: { az: 214, alt: 21, fov: 58 }, place: sydney,
  },
];
export function constellationShot(seconds) {
  return constellationShots.findLast(({ start }) => start <= (seconds ?? 0));
}

// Beats are measured against the sky-overview MiniMax recording.
const solarTourOffset = 69.6995;
const saturnTravelOffset = 14.904;
const ringHistoryOffset = 39.024;
const uranusHistoryOffset = 24.732;
const neptuneHistoryOffset = 56.844;
const planetHistoryOffset = uranusHistoryOffset + neptuneHistoryOffset;
const openingOffset = 20.214 + saturnTravelOffset + ringHistoryOffset;
const overviewTailOffset = 35.1095 + solarTourOffset + openingOffset + planetHistoryOffset;
export const openingCues = {
  objects: 6.467, star: 12.486, emission: 16.93,
  saturn: 19.233, depart: 21.658, night: 23.904, orbit: 28.709, wideOrbit: 31.9, explore: 35.222,
  sunlight: 38.205, incident: 38.205, reflection: 40.572, inbound: 42.504, return: 45.737, saturnVisible: 50.697,
};
export const ringHistoryCues = {
  naked: 55.593, telescope: 59.321, galileo: 59.815, manuscript: 66.686, vanished: 69.633,
  huygens: 73.181, edgeStart: 82.433, edge: 85.891, explore: 89.973,
};
export const planetDiscoveryCues = {
  uranus: {
    sight: 146.925, telescope: 153.886, record: 156.806, motion: 159.455, archive: 162.465,
    orbit: 164.349, orbitDemo: 167.403,
  },
  neptune: {
    residual: 176.337, expected: 178.672, observed: 180.469, discrepancy: 182.625, multiple: 185.813,
    predict: 189.801, hypothesis: 191.103, try: 195.235, hold: 202.870,
    direction: 207.445, viewFromEarth: 211.397, search: 215.125, chart: 221.592, found: 223.164,
    confirm: 224.649, nextNight: 227.074, archive: 227.703,
  },
};

export const solarTourStops = [
  { start: 23.375, focus: "sun", caption: "galaxySystem" },
  { start: 28.828, focus: "mercury", caption: "solarMercury" },
  { start: 35.536, focus: "venus", caption: "solarVenus" },
  { start: 43.159, focus: "earth", caption: "solarEarth" },
  { start: 48.427, focus: "mars", caption: "solarMars" },
  { start: 54.101, focus: "jupiter", caption: "solarJupiter" },
  { start: 60.669, focus: "saturn", caption: "solarSaturn" },
  { start: 67.590, focus: "uranus", caption: "solarUranus" },
  { start: 72.904 + uranusHistoryOffset, focus: "neptune", caption: "solarNeptune" },
  { start: 77.539 + planetHistoryOffset, focus: "kuiper", caption: "solarKuiper" },
  { start: 82.807 + planetHistoryOffset, focus: "oort", caption: "solarOort" },
].map((stop) => ({ ...stop, start: stop.start + openingOffset }));
const laterSolarOffset = openingOffset + planetHistoryOffset;
export const overviewCues = {
  galaxy: {
    exit: 20.495 + openingOffset, system: solarTourStops[0].start,
    distance: 90.907 + laterSolarOffset, distanceNeptune: 93.557 + laterSolarOffset, distanceAlgenib: 96.331 + laterSolarOffset,
    out: 36.587 + solarTourOffset + laterSolarOffset, disk: 38.179 + solarTourOffset + laterSolarOffset,
    solar: 44.789 + solarTourOffset + laterSolarOffset, return: 49.290 + solarTourOffset + laterSolarOffset,
    band: 56.267 + solarTourOffset + laterSolarOffset,
  },
  patterns: 25.468 + overviewTailOffset,
  lines: 27.983 + overviewTailOffset,
  seasons: 32.805 + overviewTailOffset,
  spring: 33.928 + overviewTailOffset,
  summer: 35.455 + overviewTailOffset,
  autumn: 37.296 + overviewTailOffset,
  winter: 39.317 + overviewTailOffset,
};

const { galaxy } = overviewCues;
const openingCaptions = [
  [0, "horizon"], [openingCues.objects, "objects"], [openingCues.star, "star"],
  [openingCues.saturn, "saturn"], [openingCues.night, "saturnNight"], [openingCues.orbit, "saturnOrbit"],
  [openingCues.sunlight, "sunlight"], [openingCues.inbound, "saturnInbound"], [openingCues.return, "return"],
  [ringHistoryCues.naked, "ringsNaked"], [ringHistoryCues.galileo, "ringsGalileo"],
  [ringHistoryCues.manuscript, "ringsManuscript"], [ringHistoryCues.vanished, "ringsVanished"],
  [ringHistoryCues.huygens, "ringsHuygens"], [ringHistoryCues.explore, "ringsExplore"],
];
const galaxyCaptions = [
  [galaxy.exit, "galaxyExit"],
  ...solarTourStops.map(({ start, caption }) => [start, caption]),
  [planetDiscoveryCues.uranus.sight, "uranusSight"], [planetDiscoveryCues.uranus.record, "uranusRecord"],
  [planetDiscoveryCues.uranus.orbit, "uranusOrbit"],
  [planetDiscoveryCues.neptune.residual, "neptuneResidual"], [planetDiscoveryCues.neptune.predict, "neptunePredict"],
  [planetDiscoveryCues.neptune.try, "neptuneTry"], [planetDiscoveryCues.neptune.direction, "neptuneDirection"],
  [planetDiscoveryCues.neptune.search, "neptuneSearch"], [planetDiscoveryCues.neptune.confirm, "neptuneConfirm"],
  [galaxy.distance, "solarCompare"], [galaxy.distanceAlgenib, "solarWallStar"],
  [galaxy.out, "galaxyDisk"], [galaxy.solar, "galaxySolar"], [galaxy.return, "galaxyReturn"], [galaxy.band, "galaxyBand"],
].sort(([start], [otherStart]) => start - otherStart);
const overviewShots = [
  { start: 0, phase: "objects", season: "autumn", camera: { az: 297, alt: -1, fov: 92 } },
  { start: overviewCues.galaxy.exit, phase: "galaxy", season: "autumn", camera: { az: 39, alt: 46, fov: 72 } },
  { start: overviewCues.patterns, phase: "patterns", season: "summer" },
  { start: overviewCues.spring, phase: "season", season: "spring" },
  { start: overviewCues.summer, phase: "season", season: "summer" },
  { start: overviewCues.autumn, phase: "season", season: "autumn" },
  { start: overviewCues.winter, phase: "season", season: "winter" },
];
export function overviewShot(seconds) {
  const time = seconds ?? 0;
  const shot = overviewShots.findLast(({ start }) => start <= time);
  const season = seasonById.get(shot.season);
  let caption = shot.phase;
  if (shot.phase === "objects") {
    caption = openingCaptions.findLast(([start]) => time >= start)[1];
  } else if (shot.phase === "galaxy") {
    caption = galaxyCaptions.findLast(([start]) => time >= start)[1];
  } else if (time >= overviewCues.seasons) caption = "seasons";
  return { ...shot, season, caption, camera: shot.camera ?? season.camera };
}

function clock(date) {
  const { day, minutes } = localNow(date.getTime());
  return { day, hour: formatHour(minutes) };
}

function sample(city, date, sky) {
  const { day, hour } = clock(date);
  return { location: city.name + " · " + day + " " + hour, sky, date };
}

const elevation = (sky) => "北极星 " + sky.byId.get(polaris).alt.toFixed(1) + "°";
const calendar = (day) => Number(day.slice(5, 7)) + "月" + Number(day.slice(8)) + "日";

export function createTourObservations(date, city) {
  const baseline = sample(city, date, makeSky(date, city));
  const baseStar = baseline.sky.byId.get(polaris);
  const comparisonSites = new Map();
  const seasonalSkies = new Map();
  const constellationSkies = new Map();
  let nightTrail;
  let lastOffset = 0;
  let lastView = baseline;

  function seasonalOverview(seconds) {
    const overview = overviewShot(seconds);
    const season = overview.season;
    if (!seasonalSkies.has(season.id)) {
      const place = cities.find(({ id }) => id === seasonCityId);
      const at = instant(season.day, season.minutes);
      seasonalSkies.set(season.id, sample(place, at, makeSky(at, place)));
    }
    return { ...seasonalSkies.get(season.id), overview };
  }

  function constellationOverview(seconds) {
    const constellation = constellationShot(seconds);
    const place = constellation.place ?? city;
    if (!constellationSkies.has(place.id)) {
      const sky = makeSky(constellationDate, place);
      const observation = constellation.place
        ? { sky, location: place.name + " · " + sydneyClock.format(constellationDate) }
        : sample(place, constellationDate, sky);
      constellationSkies.set(place.id, observation);
    }
    return { ...constellationSkies.get(place.id), constellation };
  }

  function cityComparison(chapter, seconds) {
    if (!comparisonSites.has(chapter.compareCity)) {
      const other = cities.find(({ id }) => id === chapter.compareCity);
      comparisonSites.set(other.id, { ...sample(other, date, makeSky(date, other)), name: other.name });
    }
    const other = comparisonSites.get(chapter.compareCity);
    const switched = seconds !== null && seconds >= citySwitch;
    return {
      ...(switched ? other : baseline),
      comparison: {
        title: "同一时刻 · " + clock(date).hour,
        first: [city.name, elevation(baseline.sky)],
        second: [other.name, elevation(other.sky)],
        active: switched ? 1 : 0,
      },
      referenceAltitude: switched ? { az: baseStar.az, degrees: baseStar.alt, label: city.name } : undefined,
    };
  }

  function nightComparison(chapter, seconds, reduced) {
    const total = chapter.elapsedMinutes;
    const time = seconds ?? 0;
    const fraction = reduced ? Number(time >= nightMotion.end)
      : clamp((time - nightMotion.start) / (nightMotion.end - nightMotion.start), 0, 1);
    const offset = Math.round(fraction * total);
    if (offset !== lastOffset) {
      const at = new Date(date.getTime() + offset * minute);
      lastView = offset ? sample(city, at, makeSky(at, city)) : baseline;
      lastOffset = offset;
    }
    nightTrail ||= Array.from({ length: 25 }, (_, i) =>
      starAt(dipperHandle, new Date(date.getTime() + i / 24 * total * minute), city),
    );
    const from = clock(date);
    const to = clock(new Date(date.getTime() + total * minute));
    return {
      ...lastView,
      comparison: {
        kind: "time",
        title: city.name + " · 时间快进",
        first: [from.hour, calendar(from.day)],
        second: [to.hour, "次日 " + calendar(to.day)],
        active: offset === 0 ? 0 : offset === total ? 1 : -1,
      },
      motionTrail: { points: nightTrail, progress: offset / total },
    };
  }

  return (chapter, seconds, reduced) => {
    if (chapter.id === "sky-overview") return seasonalOverview(seconds);
    if (chapter.id === "constellation-patterns") return constellationOverview(seconds);
    if (chapter.compareCity) return cityComparison(chapter, seconds);
    if (chapter.elapsedMinutes) return nightComparison(chapter, seconds, reduced);
    return baseline;
  };
}
