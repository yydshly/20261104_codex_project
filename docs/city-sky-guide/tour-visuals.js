import { clamp, wrap } from "./perspective.js";
import {
  constellationShot, nightMotion, openingCues, overviewCues, overviewShot, planetDiscoveryCues,
  ringHistoryCues, solarTourStops,
} from "./tour-observations.js";

// Seconds measured against the MiniMax clips in assets/tour.
// Poses use the azimuth, altitude and vertical field of view of the observer.
const shots = {
  horizon: [
    [0, 160, 11, 66],
    [2.35, 160, 11, 66],
    [5.05, 176, 14, 68],
    [5.34, 176, 14, 68],
    [8.45, 176, 29, 76],
    [13.75, 176, 29, 76],
  ],
  polaris: [
    [0, 330, 27, 65],
    [2.72, 330, 28, 63],
    [7.38, 344, 31, 77],
    [9.55, 348, 29, 75],
    [11.75, 348, 25, 76],
    [14.14, 337, 30, 84],
  ],
  "milky-way": [
    [0, 184, 24, 65],
    [3.50, 166, 47, 69],
    [7.70, 156, 54, 70],
    [10.5, 141, 60, 73],
    [13.1, 121, 64, 75],
    [16.05, 121, 62, 79],
  ],
  qixi: [
    [0, 132, 54, 61],
    [1.10, 135, 54, 62],
    [2.95, 103, 71, 67],
    [4.35, 100, 66, 77],
    [5.75, 104, 68, 75],
    [11.20, 104, 68, 69],
    [14.5, 104, 68, 76],
    [16.66, 104, 68, 76],
  ],
  "bright-stars": [
    [0, 104, 68, 76],
    [1.35, 104, 68, 76],
    [2.26, 131, 54, 61],
    [3.55, 131, 54, 61],
    [4.26, 104, 74, 64],
    [8.7, 104, 74, 68],
    [9.92, 80, 63, 61],
    [16.12, 80, 63, 65],
    [17.55, 104, 68, 76],
  ],
};

const triangle = [
  { id: 97649, from: 2.01, distance: "约 17 光年" },
  { id: 91262, from: 4.07, distance: "约 25 光年" },
  { id: 102098, from: 9.38, distance: "千光年量级" },
];
const wallStar = 1067;
const saturn = "Saturn";
const southeastSky = { az: 132, alt: 36, fov: 84 };
const southeastTargets = [wallStar, saturn, 113368]; // 壁宿一、土星、北落师门
const galaxyCue = overviewCues.galaxy;
const historyFadeStart = galaxyCue.exit - 0.92;
const neptuneStop = solarTourStops.find(({ focus }) => focus === "neptune").start;
const kuiperStop = solarTourStops.find(({ focus }) => focus === "kuiper").start;
const galaxyShots = [
  { start: galaxyCue.exit, end: galaxyCue.system, phase: "outward", title: "从北京拉远" },
  { start: galaxyCue.out, end: galaxyCue.disk, phase: "galaxyOut", title: "从太阳系拉远" },
  { start: galaxyCue.disk, end: galaxyCue.solar, phase: "disk", title: "银河系全貌" },
  { start: galaxyCue.solar, end: galaxyCue.return, phase: "solar", title: "太阳系的位置" },
  { start: galaxyCue.return, end: galaxyCue.band + 0.2, phase: "return", title: "回到地球" },
];
const distanceFocus = [[galaxyCue.distanceNeptune, "neptune"], [galaxyCue.distanceAlgenib, "algenib"]];

export function blendCamera(from, to, fraction) {
  const yaw = wrap(to.az - from.az + 180) - 180;
  return {
    az: wrap(from.az + yaw * fraction),
    alt: from.alt + (to.alt - from.alt) * fraction,
    fov: from.fov + (to.fov - from.fov) * fraction,
  };
}

const smooth = (t) => t * t * (3 - 2 * t);
const progress = (time, start, end, reduced) => reduced
  ? Number(time >= start)
  : smooth(clamp((time - start) / (end - start), 0, 1));
const fraction = (time, start, end) => clamp((time - start) / (end - start), 0, 1);
const pose = ([, az, alt, fov]) => ({ az, alt, fov });

function openingCamera(seconds, reduced, sky) {
  const time = seconds ?? 0;
  const shot = overviewShot(seconds);
  if (shot.phase === "galaxy") {
    const lift = progress(time, galaxyCue.exit, galaxyCue.exit + 1.45, reduced);
    const launch = blendCamera(southeastSky, { az: 111, alt: 73, fov: 83 }, lift);
    return blendCamera(launch, shot.camera, progress(time, galaxyCue.return, galaxyCue.band - 0.45, reduced));
  }
  if (shot.phase !== "objects" || !sky) return shot.camera;
  const { objects, star, saturn: planet, depart, return: back } = openingCues;
  const move = (from, to) => progress(time, from, to, reduced);
  const horizon = { ...shot.camera, az: sky.sun.az };
  const east = blendCamera(horizon, southeastSky, move(objects, objects + 2.45));
  const aim = (id, fov) => ({ az: sky.byId.get(id).az, alt: sky.byId.get(id).alt, fov });
  const stellarView = blendCamera(east, aim(wallStar, 37),
    move(star, star + 1.4) * (1 - move(planet - 0.46, planet + 0.38)));
  const planetDirection = aim(saturn, 46);
  const focus = blendCamera(stellarView, planetDirection, move(planet, planet + 1.5));
  // The sky at both ends of the flight faces Saturn, with the horizon centered on the handoff.
  const surface = { ...planetDirection, alt: 1, fov: 92 };
  const launch = blendCamera(focus, surface, move(depart - 0.38, depart + 0.82));
  const ground = blendCamera(launch, southeastSky, move(back, back + 2.05));
  const telescope = move(ringHistoryCues.naked + 0.42, ringHistoryCues.telescope + 0.8) *
    (1 - move(historyFadeStart, galaxyCue.exit));
  return blendCamera(ground, aim(saturn, 26), telescope);
}

function saturnTravel(time, reduced, date) {
  const { depart, night, orbit, wideOrbit, explore, incident, reflection, inbound, return: back } = openingCues;
  const reveal = (from, to) => progress(time, from, to, reduced);
  const opacity = reveal(depart, depart + 1.45) * (1 - reveal(back - 0.24, back + 1.15));
  if (!opacity) return;
  const interactive = time >= explore && time < inbound;
  const orbitStart = orbit + 1.8;
  let phase = "depart", position, location;
  if (time >= inbound) {
    phase = "return";
    position = fraction(time, inbound, back);
    location = "沿反射光回到北京";
  } else if (time >= orbitStart) {
    phase = "orbit";
    position = fraction(time, orbitStart, wideOrbit);
    location = interactive ? "拖动查看三者位置" : "太阳、地球和土星";
  } else if (time >= orbit) {
    position = 0.66 + 0.34 * fraction(time, orbit, orbitStart);
    location = "从地球继续拉远";
  } else {
    position = time < night ? 0.42 * fraction(time, depart, night) : 0.42 + 0.24 * fraction(time, night, orbit);
    location = time >= night ? "北京 · 地球夜侧" : "从北京拉远";
  }
  return {
    phase, progress: position, date, opacity, interactive, location,
    illumination: reveal(incident, incident + 1.15), reflection: reveal(reflection, reflection + 1.15),
  };
}

function saturnRingHistory(sky, layers, seconds, reduced) {
  const { telescope, manuscript, vanished, huygens, edgeStart, edge, explore } = ringHistoryCues;
  const fade = (from, to) => progress(seconds, from, to, reduced);
  const opacity = fade(telescope, telescope + 0.86) * (1 - fade(historyFadeStart, galaxyCue.exit));
  const interactive = seconds >= explore && seconds < historyFadeStart;
  let phase, location, position, year;
  if (seconds >= huygens) {
    phase = "rings";
    location = interactive ? "拖动比较环的开合" : "惠更斯 · 环的解释";
    position = fade(edgeStart, edge + 0.35) * (1 - fade(explore - 0.24, explore + 0.8));
  } else if (seconds >= vanished) {
    phase = "telescope";
    year = 1612;
    location = "1612 · 望远镜里的土星";
    position = fraction(seconds, vanished, vanished + 1.6);
  } else if (seconds >= manuscript) {
    phase = "manuscript";
    location = "1610 · 伽利略手稿";
    position = fraction(seconds, manuscript, vanished);
  } else {
    phase = "telescope";
    year = 1610;
    location = "1610 · 望远镜里的土星";
    position = fraction(seconds, telescope, telescope + 1.8);
  }
  const showStar = opacity < 0.3;
  layers.labels = showStar ? [saturn] : undefined;
  layers.focusPulse = showStar ? 0.72 : 0;
  return {
    sky, layers, selected: showStar ? saturn : undefined,
    comparison: showStar ? {
      kind: "overview", title: "北京 · 肉眼所见", first: ["土星", "东南方的亮点"], active: 0,
    } : undefined,
    ringModel: { phase, progress: position, opacity, interactive, location, year,
      evidence: phase === "rings" && seconds < edgeStart },
  };
}

function openingObservationScene({ sky, date }, seconds, reduced) {
  const time = seconds ?? 0;
  const { objects, star, emission, saturn: planet, depart, return: back, saturnVisible } = openingCues;
  const reveal = (from, to) => progress(time, from, to, reduced);
  const lookingWest = time < objects + 1.03;
  const layers = { terrain: true, compass: true, horizon: lookingWest ? sky.sun.az : 135, horizonLabel: lookingWest };
  if (time >= ringHistoryCues.naked) return saturnRingHistory(sky, layers, time, reduced);
  const comparison = { kind: "overview", active: -1 };
  if (lookingWest) {
    layers.hiddenSun = 1 - reveal(objects, objects + 1, reduced);
    comparison.title = "面向西北 · 地平线";
    comparison.first = ["太阳", "下方约 " + Math.round(-sky.sun.alt) + "°"];
    return { sky, layers, comparison };
  }

  layers.labels = southeastTargets;
  layers.labelKinds = true;
  const altitude = (id) => `${Math.round(sky.byId.get(id).alt)}°`;
  comparison.title = time >= back ? "北京 · 同一时刻" : "东南方 · 仰角";
  comparison.first = ["壁宿一", altitude(wallStar)];
  comparison.second = ["土星", altitude(saturn)];
  if (time >= back) {
    comparison.first = ["太阳", "西北地平线下"];
    comparison.second = ["土星", "东南 · " + altitude(saturn)];
    layers.labels = [saturn];
    const point = sky.byId.get(saturn);
    layers.altitudeArc = {
      az: point.az, degrees: point.alt, progress: reveal(saturnVisible, saturnVisible + 1.55),
    };
  }
  let selected;
  let lightModel;
  if (time >= star && time < planet - 0.18) {
    selected = wallStar;
    comparison.active = 0;
    const approach = reveal(star + 0.72, star + 1.48);
    const fade = reveal(planet - 0.68, planet - 0.18);
    const opacity = approach * (1 - fade);
    if (opacity >= 0.45) {
      selected = undefined;
      layers.labels = undefined;
    }
    lightModel = {
      phase: "star", location: "壁宿一 · 放大示意", keepSky: true,
      seconds: time - star, opacity, zoom: 0.28 + 0.69 * approach,
      illumination: reveal(emission, emission + 1.04),
    };
  } else if (time >= planet) {
    selected = saturn;
    comparison.active = 1;
    lightModel = saturnTravel(time, reduced, date);
  }
  const inFlight = time >= depart && time < back;
  if (inFlight) {
    selected = undefined;
    layers.labels = undefined;
  }
  layers.focusPulse = selected ? 0.82 : 0;
  return { sky, layers, comparison: inFlight ? undefined : comparison, selected, lightModel };
}

function outerPlanetDiscovery(seconds, reduced) {
  const { uranus, neptune } = planetDiscoveryCues;
  const reveal = (from, to) => progress(seconds, from, to, reduced);
  const motion = (from, to) => fraction(seconds, from, to);
  if (seconds >= uranus.telescope && seconds < neptuneStop) {
    const opacity = reveal(uranus.telescope, uranus.telescope + 0.6) * (1 - reveal(neptuneStop - 0.6, neptuneStop));
    const isOrbit = seconds >= uranus.orbit;
    return {
      phase: isOrbit ? "uranus-orbit" : "uranus-telescope", opacity,
      progress: isOrbit ? motion(uranus.orbitDemo - 0.7, uranus.orbitDemo + 1.65) : motion(uranus.motion - 0.65, uranus.motion + 2.2),
      record: seconds >= uranus.archive && seconds < uranus.orbitDemo ? "herschel" : false,
      location: isOrbit ? "天王星 · 轨道确认" : "1781 · 望远镜里的天王星",
    };
  }
  if (seconds < neptune.residual || seconds >= kuiperStop) return;
  const opacity = reveal(neptune.residual, neptune.residual + 0.6) * (1 - reveal(kuiperStop - 0.64, kuiperStop));
  if (seconds < neptune.predict) {
    const comparison = 0.18 * motion(neptune.expected, neptune.observed)
      + 0.17 * motion(neptune.observed, neptune.discrepancy)
      + 0.23 * motion(neptune.discrepancy, neptune.multiple)
      + 0.22 * motion(neptune.multiple, neptune.multiple + 1.1)
      + 0.20 * motion(neptune.multiple + 1.1, neptune.predict);
    return {
      phase: "neptune-residual", opacity, progress: comparison,
      location: "天王星 · 位置对照",
    };
  }
  if (seconds < neptune.try) {
    return {
      phase: "neptune-infer", opacity, progress: motion(neptune.hypothesis, neptune.try),
      location: "猜测外侧有一颗行星",
    };
  }
  if (seconds < neptune.direction) {
    return {
      phase: "neptune-try", opacity, progress: motion(neptune.hold, neptune.direction - 1.55),
      interactive: seconds < neptune.direction - 0.3,
      location: "拖动假想行星",
    };
  }
  if (seconds < neptune.search) {
    const towardEarth = 0.25 * motion(neptune.direction, neptune.viewFromEarth)
      + 0.39 * motion(neptune.viewFromEarth, neptune.search - 1.25)
      + 0.36 * motion(neptune.search - 1.25, neptune.search);
    return {
      phase: "neptune-direction", opacity, progress: towardEarth,
      record: seconds >= neptune.direction + 2.05 && seconds < neptune.viewFromEarth - 0.18 ? "le-verrier" : false,
      location: "沿预测方向寻找",
    };
  }
  const comparison = seconds < neptune.chart ? 0.35 * motion(neptune.search, neptune.chart)
    : seconds < neptune.found ? 0.35 + 0.08 * motion(neptune.chart, neptune.found)
    : seconds < neptune.nextNight ? 0.43 + 0.24 * motion(neptune.found, neptune.nextNight)
      : 0.67 + 0.33 * motion(neptune.nextNight, neptune.nextNight + 1.45);
  return {
    phase: "neptune-chart", opacity, progress: comparison,
    record: seconds >= neptune.archive + 0.95 ? "galle"
      : seconds >= neptune.found + 1 && seconds < neptune.nextNight ? "bremiker" : false,
    location: seconds >= neptune.nextNight ? "1846 · 翌夜复测" : "1846 · 柏林星图比对",
  };
}

function galaxyTourScene(seconds, reduced) {
  const { exit, system, distance, out, band } = galaxyCue;
  const skyFade = progress(seconds, exit + 0.20, exit + 1.4, reduced);
  const skyReturn = progress(seconds, band - 0.4, band + 0.65, reduced);
  const opacity = skyFade * (1 - skyReturn);
  if (!opacity) return;
  const distanceIn = progress(seconds, distance, distance + 0.6, reduced);
  const distanceOut = progress(seconds, out, out + 0.62, reduced);
  const distanceOpacity = distanceIn * (1 - distanceOut);
  const discovery = outerPlanetDiscovery(seconds, reduced);
  const discoveryOpacity = discovery?.opacity ?? 0;
  const movingBeyondNakedEye = seconds >= planetDiscoveryCues.uranus.sight && seconds < planetDiscoveryCues.uranus.telescope;
  const solarOpacity = seconds < out && distanceIn < 1 && discoveryOpacity < 1
    ? progress(seconds, system - 0.62, system, reduced) : 0;
  const position = (from, to) => fraction(seconds, from, to);
  const shot = galaxyShots.findLast(({ start }) => seconds >= start);
  const stop = solarTourStops.findLast(({ start }) => seconds >= start) ?? solarTourStops[0];
  const focus = distanceFocus.findLast(([start]) => seconds >= start)?.[1] ?? "earth";
  const spaceCovered = Math.max(solarOpacity, distanceOpacity, discoveryOpacity);
  return {
    galaxy: { phase: shot.phase, progress: position(shot.start, shot.end), opacity: spaceCovered === 1 ? 0 : opacity },
    system: {
      phase: "system", progress: position(system - 0.62, distance), opacity: solarOpacity,
      focus: stop.focus, focusProgress: position(stop.start, stop.start + 0.82),
    },
    discovery,
    distance: { phase: "distance", progress: position(distance, out), opacity: distanceOpacity, focus },
    location: discoveryOpacity >= 0.65 ? discovery.location : distanceOpacity >= 0.65 ? "日距对照"
      : movingBeyondNakedEye ? "从肉眼到望远镜" : "三维示意 · " + (solarOpacity >= 0.65 ? "太阳系" : shot.title),
    opacity: Math.max(opacity, spaceCovered),
  };
}

export function tourCamera(chapter, seconds, reduced, sky) {
  if (chapter.id === "sky-overview") return openingCamera(seconds, reduced, sky);
  if (chapter.id === "constellation-patterns") {
    const shot = constellationShot(seconds);
    if (reduced) return shot.camera;
    const origin = shot.wide ?? constellationShot(0).camera;
    const begin = shot.id === "UMa" ? 0.75 : shot.start;
    return blendCamera(origin, shot.camera, progress(seconds, begin, shot.boundaryFrom + 0.38, false));
  }
  const frames = shots[chapter.id];
  if (reduced || !frames) return chapter.camera;
  const next = frames.findIndex(([time]) => time > seconds);
  if (next <= 0) return pose(next === 0 ? frames[0] : frames.at(-1));
  const from = frames[next - 1];
  const to = frames[next];
  return blendCamera(pose(from), pose(to), progress(seconds, from[0], to[0], false));
}

function overviewScene(observation, seconds, reduced) {
  const { sky, overview: { phase, season } } = observation;
  if (phase === "objects") return openingObservationScene(observation, seconds, reduced);
  const layers = { terrain: true, compass: false };
  const comparison = { kind: "overview", active: -1 };
  let selected;
  let spaceModel;
  switch (phase) {
    case "galaxy":
      comparison.title = seconds < galaxyCue.band ? "从北京上空拉远" : "从银盘里看银河";
      if (seconds >= galaxyCue.band) comparison.first = ["沿银盘看", "星光聚成一带"];
      layers.bandSegment = [56, 91];
      layers.bandGlow = 0.62 * progress(seconds, galaxyCue.band, galaxyCue.band + 1.45, reduced);
      spaceModel = galaxyTourScene(seconds, reduced);
      break;
    case "patterns":
      comparison.title = "怎样辨认";
      comparison.first = ["星座", "约定的天区"];
      comparison.second = ["星群", "容易认出的图案"];
      Object.assign(layers, season.layers, {
        patternProgress: progress(seconds, overviewCues.lines, overviewCues.lines + 1.6, reduced),
      });
      break;
    case "season":
      comparison.title = "北京 · 四季星空";
      comparison.first = [season.name, season.title];
      comparison.active = 0;
      Object.assign(layers, season.layers);
      selected = season.target;
      break;
  }
  return { sky, selected, layers, comparison, spaceModel };
}

function constellationScene({ sky, constellation }, seconds, reduced) {
  const { id, name, boundaryFrom, patternFrom, pattern, patternName, shape } = constellation;
  const time = seconds ?? Infinity;
  const showBoundary = time >= boundaryFrom;
  const showPattern = time >= patternFrom;
  const comparison = {
    kind: "constellation",
    title: "全天 · 88 个星座",
    active: showPattern ? 1 : 0,
    first: showBoundary ? [name, "星座边界"] : ["天区", "按边界划分"],
    second: showPattern ? [patternName, shape] : undefined,
  };
  return {
    sky,
    layers: {
      terrain: false,
      compass: id === "Cru" && !showBoundary,
      patterns: [pattern],
      patternProgress: progress(time, patternFrom, patternFrom + 1.02, reduced),
      patternColor: "#a5d9f4",
      patternWidth: 2,
    },
    comparison,
    constellationId: showBoundary ? id : undefined,
  };
}

export function tourScene(chapter, observation, seconds, reduced) {
  if (observation.overview) return overviewScene(observation, seconds, reduced);
  if (observation.constellation) return constellationScene(observation, seconds, reduced);
  const { sky, motionTrail, referenceAltitude } = observation;
  const layers = { terrain: true, compass: false, ...chapter.layers };
  let selected = chapter.target;
  if (chapter.id === "bright-stars") {
    const active = seconds === null || seconds >= 16.38 ? -1
      : triangle.findLastIndex((star) => seconds >= star.from);
    const star = triangle[active];
    if (star) {
      selected = star.id;
      layers.focusIds = [star.id];
      layers.focusPulse = progress(seconds, star.from, star.from + 0.6, reduced) * 0.8;
    }
    const [first, second, third] = triangle.map(({ id, distance }) => [sky.byId.get(id).name, distance]);
    return {
      sky, selected, layers,
      comparison: { kind: "stars", title: "距地球", first, second, third, active },
    };
  }
  if (chapter.compareCity || chapter.elapsedMinutes) {
    const star = sky.byId.get(chapter.target);
    const time = seconds ?? Infinity;
    layers.compass = true;
    if (chapter.compareCity) {
      const revealFrom = referenceAltitude ? 10.6 : 3.15;
      layers.altitudeArc = {
        az: star.az, degrees: star.alt,
        progress: progress(time, revealFrom, revealFrom + 1.55, reduced),
        labelOffset: 19,
      };
      layers.referenceAltitude = referenceAltitude;
    } else {
      layers.motionTrail = motionTrail;
      layers.focusPulse = progress(time, nightMotion.end - 1, nightMotion.end + 1.4, reduced) * 0.62;
    }
    return { sky, selected, layers };
  }
  if (seconds === null) return { sky, selected, layers };

  const reveal = (start, end) => progress(seconds, start, end, reduced);
  switch (chapter.id) {
    case "horizon":
      layers.horizonProgress = reveal(0.6, 2.1);
      layers.altitudeArc = { az: 176, degrees: 30, progress: reveal(7.50, 9.68) };
      break;
    case "polaris": {
      layers.patternProgress = reveal(0.25, 2.54);
      layers.labels = [];
      if (seconds >= 1.38) layers.labels.push(53910);
      if (seconds >= 2.02) layers.labels.push(54061);
      if (seconds >= 7.18) layers.labels.push(11767);
      layers.pointerProgress = reveal(2.94, 7.35);
      layers.focusIds = seconds < 2.04 ? [53910] : seconds < 7.18 ? [54061] : [11767];
      layers.focusPulse = seconds < 2.04 ? reveal(1.32, 1.73)
        : seconds < 7.18 ? reveal(2.04, 2.32) * (1 - 0.58 * reveal(3.1, 4.2)) : reveal(7.18, 7.65);
      selected = seconds >= 7.35 ? chapter.target : undefined;
      layers.compass = seconds >= 8.85;
      const star = sky.byId.get(11767);
      if (star) {
        layers.altitudeArc = {
          az: star.az,
          degrees: star.alt,
          progress: reveal(10.85, 12.55),
          labelOffset: 19,
        };
      }
      break;
    }
    case "milky-way":
      layers.bandSegment = [2, Math.round(11 + 30 * reveal(3.56, 10.0))];
      layers.bandGlow = reveal(3.56, 5.4) * (0.73 - 0.45 * reveal(10.7, 14.2));
      break;
    case "qixi":
      layers.labels = [];
      if (seconds >= 0.86) layers.labels.push(97649);
      if (seconds >= 1.9) layers.labels.push(91262);
      if (seconds >= 3.28) layers.labels.push(102098);
      layers.focusIds = layers.labels.slice(-1);
      layers.focusPulse = seconds < 1.9 ? reveal(0.86, 1.19)
        : seconds < 3.28 ? reveal(1.9, 2.23) : reveal(3.28, 3.6) * (1 - 0.68 * reveal(4.8, 5.4));
      layers.patternProgress = reveal(3.82, 5.36);
      layers.pointer = [97649, 91262];
      layers.pointerProgress = reveal(10.22, 11.26);
      layers.pointerStory = "鹊桥 · 传说";
      break;
  }
  return { sky, selected, layers };
}
