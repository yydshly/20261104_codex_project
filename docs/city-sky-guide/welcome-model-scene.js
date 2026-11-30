import { cities } from "./data/cities.js";
import { createObjectStage } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { planetObject } from "./planet-objects.js";

const degrees = Math.PI / 180;
const beijing = cities.find(({ id }) => id === "beijing");
const sydney = cities.find(({ id }) => id === "sydney");
const opening = { lon: beijing.lon - 14, lat: beijing.lat - 13 };
const zoom = 1.12;
const manualKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "Home"]);

function orbitBetween(from, to, time) {
  const fraction = clamp(time, 0, 1);
  const eased = fraction ** 2 * (3 - 2 * fraction);
  return {
    lon: from.lon + (to.lon - from.lon) * eased,
    lat: from.lat + (to.lat - from.lat) * eased,
  };
}

export function createWelcomeModelScene(container) {
  const canvas = document.createElement("canvas");
  canvas.className = "welcome-model-canvas";
  canvas.tabIndex = 0;
  canvas.style.touchAction = "none";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "星图学堂的互动地球模型。可以拖动或用方向键转动。");
  canvas.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight ArrowUp ArrowDown Home");
  container.append(canvas);

  const stage = createObjectStage(canvas);
  const preset = planetObject("earth").view;
  let yaw;
  let pitch;
  let detached = false;
  let lastTime = -Infinity;
  let lastReduced;

  function reset() {
    stage.show("earth");
    stage.zoom(zoom);
    yaw = preset.yaw;
    pitch = preset.pitch;
    detached = false;
  }

  function render(seconds, { reducedMotion = false } = {}) {
    const rewound = seconds < lastTime;
    if (rewound) reset();
    const sameFrame = Math.floor(seconds * 24) === Math.floor(lastTime * 24);
    lastTime = seconds;
    if (!rewound && sameFrame && reducedMotion === lastReduced) return;
    lastReduced = reducedMotion;
    if (detached) return;

    let view;
    if (reducedMotion) view = seconds < 4.6 ? beijing : sydney;
    else if (seconds < 3.85) view = orbitBetween(opening, beijing, (seconds - 0.45) / 3.4);
    else view = orbitBetween(beijing, sydney, (seconds - 3.85) / 2.45);

    const nextYaw = (view.lon - 90) * degrees;
    const nextPitch = view.lat * degrees;
    if (nextYaw === yaw && nextPitch === pitch) return;
    stage.rotate(nextYaw - yaw, nextPitch - pitch);
    yaw = nextYaw;
    pitch = nextPitch;
  }

  const interruptMotion = (event) => {
    if ((event.type === "pointerdown" && event.button === 0) || manualKeys.has(event.key) ||
      (event.type === "wheel" && document.activeElement === canvas)) detached = true;
  };
  const inputs = ["pointerdown", "keydown", "wheel"];
  for (const input of inputs) canvas.addEventListener(input, interruptMotion);
  reset();
  render(0);

  return {
    render,
    dispose() {
      stage.dispose();
      for (const input of inputs) canvas.removeEventListener(input, interruptMotion);
      canvas.remove();
    },
  };
}
