import { cities } from "./data/cities.js";
import { seasons } from "./data/seasons.js";
import { chapters } from "./data/tour.js";
import { clamp, wrap } from "./perspective.js";
import { direction, formatHour, instant, makeSky } from "./sky.js";
import { createBackdrop } from "./sky-backdrop.js";
import { drawSky } from "./sky-view.js";
import { overviewShot } from "./tour-observations.js";
import { blendCamera, tourCamera, tourScene } from "./tour-visuals.js";

const beijing = cities.find(({ id }) => id === "beijing");
const winter = seasons.find(({ id }) => id === "winter");
const opening = overviewShot(0);

function ease(seconds, from, to) {
  const t = clamp((seconds - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createWelcomeCityScene(container, {
  city = beijing, day = winter.day, minutes = winter.minutes,
} = {}) {
  const sky = makeSky(instant(day, minutes), city);
  const orionVisible = winter.stars.every((id) => sky.byId.get(id)?.alt >= 8);
  const target = (orionVisible && sky.byId.get(winter.target)) ||
    sky.targets.find(({ kind, alt }) => kind === "恒星" && alt >= 18 && alt <= 72) ||
    sky.targets[0] || sky.visible[0];
  const az = target.az;
  const start = { az: wrap(az - 28), alt: 11, fov: 70 };
  const horizon = { az, alt: 15, fov: 67 };
  const focus = { az, alt: Math.max(25, target.alt - 5), fov: 61 };

  const scene = document.createElement("div");
  scene.className = "welcome-city-scene";
  scene.style.cssText = "position:absolute;inset:0;overflow:hidden;background:#081526";
  const background = document.createElement("canvas");
  background.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  for (const layer of [background, canvas]) {
    layer.style.cssText = "position:absolute;inset:0;display:block;width:100%;height:100%";
  }
  const readout = document.createElement("p");
  readout.className = "welcome-city-readout";
  readout.style.cssText = "position:absolute;left:12px;bottom:12px;max-width:calc(100% - 24px);margin:0;padding:7px 10px;border:1px solid #f4d69f50;border-radius:8px;background:#071421e8;color:#f4dfb9;font-size:12px;line-height:1.45";
  const stamp = document.createElement("span");
  const cityClock = `导览演示 · ${city.name}上空 · ${day} ${formatHour(minutes)} 北京时间`;
  const openingClock = `导览演示 · ${beijing.name}上空 · ${opening.season.day} ${formatHour(opening.season.minutes)} 北京时间`;
  const bearing = document.createElement("span");
  bearing.style.cssText = "display:block;color:#bfcbdc;font-variant-numeric:tabular-nums";
  readout.append(stamp, bearing);
  scene.append(background, canvas, readout);
  container.append(scene);

  const backdrop = createBackdrop(background, paint);
  let seconds = 0;
  let reducedMotion = false;
  let overview = false;
  let tourOpening = false;
  let openingSky;
  let disposed = false;

  function updateReadout(view, selected) {
    const heading = Math.round(view.az) % 360;
    const bearingText = selected
      ? `${selected.name || `HIP ${selected.id}`} · ${direction(selected.az)} ${Math.round(selected.az) % 360}° · 仰角 ${Math.round(selected.alt)}°`
      : `面向${direction(view.az)} ${heading}°`;
    const clockText = tourOpening ? openingClock : cityClock;
    if (stamp.textContent !== clockText) {
      stamp.textContent = clockText;
      canvas.setAttribute("aria-label", `三维星图，${clockText}`);
    }
    readout.style.top = tourOpening ? "48px" : "auto";
    readout.style.bottom = tourOpening ? "auto" : "12px";
    if (bearing.textContent !== bearingText) bearing.textContent = bearingText;
    canvas.dataset.heading = String(heading);
    canvas.dataset.altitude = String(Math.round(view.alt));
    canvas.dataset.target = selected ? String(selected.id) : "";
  }

  function paint() {
    if (disposed || !canvas.clientWidth || !canvas.clientHeight) return;
    if (tourOpening) {
      openingSky ||= makeSky(instant(opening.season.day, opening.season.minutes), beijing);
      const { sky: firstSky, selected, layers } = tourScene(chapters[0], { sky: openingSky, overview: opening }, 0, reducedMotion);
      const view = tourCamera(chapters[0], 0, reducedMotion, openingSky);
      drawSky(canvas, firstSky, selected, layers, view, backdrop);
      updateReadout(view, null);
      return;
    }
    // The city narration asks listeners to find the horizon first and then look up.
    const openingTurn = 0.42;
    const turn = overview ? openingTurn * ease(seconds, 0.6, 8)
      : openingTurn + (1 - openingTurn) * ease(seconds, 1.33, 4.35);
    const rise = overview ? 0 : reducedMotion ? Number(seconds >= 6.05) : ease(seconds, 4.44, 6.62);
    const view = blendCamera(reducedMotion ? horizon : blendCamera(start, horizon, turn), focus, rise);
    const selected = !overview && seconds >= 6.05;
    const highlight = reducedMotion ? Number(selected) : ease(seconds, 6.05, 7.45);
    drawSky(canvas, sky, selected ? target.id : null, {
      terrain: true,
      horizon: az,
      horizonProgress: overview ? 0.4 : 1,
      horizonLabel: !overview && rise < 0.4,
      patterns: orionVisible ? winter.layers.patterns : undefined,
      patternProgress: highlight * 0.8,
      patternColor: "#9ccbedae",
      focusPulse: highlight * 0.85,
      altitudeArc: selected ? { az, degrees: target.alt, progress: highlight } : undefined,
    }, view, backdrop);
    updateReadout(view, selected ? target : null);
  }

  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  paint();
  return {
    render(time, options = {}) {
      const nextReduced = options.reducedMotion ?? false;
      const nextOverview = options.overview ?? false;
      const nextOpening = options.tourOpening ?? false;
      const elapsed = Number.isFinite(time) ? Math.max(0, time) : 0;
      let nextSeconds = Math.min(elapsed, nextOverview ? 8 : 7.45);
      if (nextOpening || (nextReduced && nextOverview)) nextSeconds = 0;
      else if (nextReduced) nextSeconds = elapsed >= 6.05 ? 6.05 : 0;
      if (nextSeconds === seconds && nextReduced === reducedMotion && nextOverview === overview && nextOpening === tourOpening) return;
      seconds = nextSeconds;
      reducedMotion = nextReduced;
      overview = nextOverview;
      tourOpening = nextOpening;
      paint();
    },
    dispose() {
      disposed = true;
      resize.disconnect();
      scene.remove();
    },
  };
}
