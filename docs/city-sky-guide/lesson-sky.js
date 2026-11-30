import { cities } from "./data/cities.js";
import { direction, formatHour, instant, makeSky } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createBackdrop } from "./sky-backdrop.js";
import { setupLook } from "./look-controls.js";

const beijing = cities.find(({ id }) => id === "beijing");
const lessonViews = new WeakMap();

export function guideLessonSky(details, pose, options) {
  lessonViews.get(details)?.guide(pose, options);
}

export function stopLessonSky(details) {
  lessonViews.get(details)?.stop();
}

export function resetLessonSky(details) {
  lessonViews.get(details)?.reset();
}

export function addLessonSky(host, title, observation) {
  const city = observation.city ?? beijing;
  const details = document.createElement("details");
  details.className = "lesson-sky";
  const summary = document.createElement("summary");
  summary.textContent = title;
  details.append(summary);
  host.append(details);
  let selected = observation.target;
  let layers = observation.layers;
  let look;
  let repaint;
  function resetView() {
    if (!look) return;
    look.stop();
    layers = observation.layers;
    look.set(observation.camera.az, observation.camera.alt, observation.camera.fov);
  }
  function showSky() {
    if (repaint) {
      repaint();
      return;
    }
    const stage = document.createElement("div");
    stage.className = "lesson-sky-stage";
    const background = document.createElement("canvas");
    background.setAttribute("aria-hidden", "true");
    const canvas = document.createElement("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "三维星空，可拖动或用方向键环视");
    stage.append(background, canvas);
    const caption = document.createElement("p");
    const bearing = document.createElement("span");
    bearing.className = "lesson-sky-bearing";
    caption.textContent = city.name + " · " + observation.day + " " + formatHour(observation.minutes) +
      "（北京时间） · 拖动环视，滚轮缩放";
    caption.append(" · ", bearing);
    caption.className = "fine";
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "soft-button";
    reset.textContent = "复位视角";
    details.append(stage, caption, reset);
    const view = { ...observation.camera };
    const sky = makeSky(instant(observation.day, observation.minutes), city);
    const backdrop = createBackdrop(background, () => repaint?.());
    repaint = () => {
      if (!details.open || !canvas.isConnected) return;
      drawSky(canvas, sky, selected, layers, view, backdrop);
      const az = Math.round(view.az) % 360;
      const elevation = view.alt < 0 ? "俯角" : "仰角";
      const readout = `${direction(az)} ${az}° · ${elevation} ${Math.round(Math.abs(view.alt))}°`;
      if (bearing.textContent !== readout) bearing.textContent = readout;
    };
    const noop = () => {};
    look = setupLook(canvas, view, repaint, noop, noop, noop);
    reset.onclick = resetView;
    const observer = new ResizeObserver(() => {
      if (canvas.isConnected) repaint();
      else {
        observer.disconnect();
        look.stop();
      }
    });
    observer.observe(canvas);
    repaint();
  }
  details.ontoggle = () => { if (details.open) showSky(); };
  lessonViews.set(details, {
    guide(pose, { target = selected, layers: guideLayers, immediate, reducedMotion } = {}) {
      details.open = true;
      if (!look) showSky();
      selected = target;
      if (guideLayers) layers = { ...observation.layers, ...guideLayers };
      if (pose) look.aim(pose, !immediate && !reducedMotion);
      else repaint();
    },
    reset: resetView,
    stop() { look?.stop(); },
  });
  return {
    select(id) {
      selected = id;
      repaint?.();
    },
  };
}
