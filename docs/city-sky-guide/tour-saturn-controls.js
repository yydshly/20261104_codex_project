import { clamp } from "./perspective.js";

const startingOrbit = { yaw: 0, pitch: 0, zoom: 1 };
const fullTurn = 2 * Math.PI;
const dragThreshold = 4;
const radiansPerPixel = 0.009;
const keyStep = 0.13;
const zoomStep = 1.12;

export function createSaturnOrbitControls(canvas, { onTake, onChange } = {}) {
  const originalTabIndex = canvas.getAttribute("tabindex");
  const originalStyle = {
    pointerEvents: canvas.style.pointerEvents,
    touchAction: canvas.style.touchAction,
    cursor: canvas.style.cursor,
  };
  let orbit = startingOrbit;
  let enabled = false;
  let taken = false;
  let drag = null;

  function moveTo(yaw, pitch, zoom) {
    const next = {
      yaw: ((yaw + Math.PI) % fullTurn + fullTurn) % fullTurn - Math.PI,
      pitch: clamp(pitch, -1.4, 1.4),
      zoom: clamp(zoom, 0.65, 1.35),
    };
    if (next.yaw === orbit.yaw && next.pitch === orbit.pitch && next.zoom === orbit.zoom) return false;
    orbit = next;
    if (!taken) {
      taken = true;
      onTake?.();
    }
    onChange?.({ ...orbit });
    return true;
  }

  function beginDrag(event) {
    if (!enabled || !event.isPrimary || event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  }

  function moveDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < dragThreshold) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    canvas.style.cursor = "grabbing";
    moveTo(orbit.yaw + dx * radiansPerPixel, orbit.pitch + dy * radiansPerPixel, orbit.zoom);
  }

  function finishDrag() {
    if (!drag) return;
    const { id } = drag;
    drag = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    if (enabled) canvas.style.cursor = "grab";
  }

  function release(event) {
    if (drag?.id === event.pointerId) finishDrag();
  }

  function wheel(event) {
    if (!enabled || document.activeElement !== canvas || event.ctrlKey || event.metaKey || !event.deltaY) return;
    const changed = moveTo(orbit.yaw, orbit.pitch, orbit.zoom * zoomStep ** -Math.sign(event.deltaY));
    if (changed) event.preventDefault();
  }

  const arrows = new Map([
    ["ArrowLeft", [-keyStep, 0]], ["ArrowRight", [keyStep, 0]],
    ["ArrowUp", [0, -keyStep]], ["ArrowDown", [0, keyStep]],
  ]);

  function key(event) {
    if (!enabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = arrows.get(event.key);
    if (direction) moveTo(orbit.yaw + direction[0], orbit.pitch + direction[1], orbit.zoom);
    else if (event.key === "+" || event.key === "=") moveTo(orbit.yaw, orbit.pitch, orbit.zoom * zoomStep);
    else if (event.key === "-") moveTo(orbit.yaw, orbit.pitch, orbit.zoom / zoomStep);
    else if (event.key === "Home") moveTo(0, 0, 1);
    else return;
    event.preventDefault();
  }

  const listeners = [
    ["pointerdown", beginDrag], ["pointermove", moveDrag], ["pointerup", release],
    ["pointercancel", release], ["lostpointercapture", release],
    ["wheel", wheel, { passive: false }], ["keydown", key],
  ];
  for (const listener of listeners) canvas.addEventListener(...listener);

  function setEnabled(active) {
    if (enabled === active) return;
    enabled = active;
    if (active) {
      canvas.tabIndex = 0;
      Object.assign(canvas.style, { pointerEvents: "auto", touchAction: "none", cursor: "grab" });
    } else {
      finishDrag();
      if (originalTabIndex === null) canvas.removeAttribute("tabindex");
      else canvas.setAttribute("tabindex", originalTabIndex);
      Object.assign(canvas.style, originalStyle);
    }
  }

  return {
    setEnabled,
    reset() {
      finishDrag();
      orbit = startingOrbit;
      taken = false;
    },
    dispose() {
      setEnabled(false);
      for (const listener of listeners) canvas.removeEventListener(...listener);
    },
  };
}
