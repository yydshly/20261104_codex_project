import { clamp } from "./perspective.js";

const turn = 2 * Math.PI;
const keyStep = turn / 72;
const dragThreshold = 4;
const wrapAngle = (angle) => ((angle % turn) + turn) % turn;
const distanceSquared = (x, y, a, b) => (x - a) ** 2 + (y - b) ** 2;

function markerPoint(angle, points) {
  const next = points.findIndex((point) => point.angle > angle);
  const end = next < 0 ? 0 : next;
  const from = points[(end + points.length - 1) % points.length];
  const to = points[end];
  const portion = wrapAngle(angle - from.angle) / wrapAngle(to.angle - from.angle);
  return [from.x + (to.x - from.x) * portion, from.y + (to.y - from.y) * portion];
}

function closestAngle(x, y, points, fallback) {
  let closest = Infinity;
  let angle = fallback;
  for (let i = 0; i < points.length; i++) {
    const from = points[i];
    const to = points[(i + 1) % points.length];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const lengthSquared = dx ** 2 + dy ** 2;
    if (!lengthSquared) continue;
    const portion = clamp(((x - from.x) * dx + (y - from.y) * dy) / lengthSquared, 0, 1);
    const candidate = distanceSquared(x, y, from.x + dx * portion, from.y + dy * portion);
    if (candidate >= closest) continue;
    closest = candidate;
    angle = from.angle + wrapAngle(to.angle - from.angle) * portion;
  }
  return wrapAngle(angle);
}

export function createNeptuneControls(canvas, { onTake, onChange } = {}) {
  const attributes = ["tabindex", "role", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"];
  const originalAttributes = attributes.map((name) => [name, canvas.getAttribute(name)]);
  const originalStyle = {
    pointerEvents: canvas.style.pointerEvents,
    touchAction: canvas.style.touchAction,
    cursor: canvas.style.cursor,
  };
  let enabled = false;
  let taken = false;
  let angle = 0;
  let points = [];
  let drag;

  function syncValue() {
    const degrees = String(Math.min(359, Math.round(angle * 360 / turn)));
    if (canvas.getAttribute("aria-valuenow") === degrees) return;
    canvas.setAttribute("aria-valuenow", degrees);
    canvas.setAttribute("aria-valuetext", `假想行星试算方位 ${degrees} 度`);
  }

  function change(value) {
    const next = wrapAngle(value);
    const delta = Math.abs(next - angle);
    if (Math.min(delta, turn - delta) < 0.0001) return;
    angle = next;
    syncValue();
    if (!taken) {
      taken = true;
      onTake?.();
    }
    onChange?.(next);
  }

  function localPoint(event) {
    const box = canvas.getBoundingClientRect();
    return [
      (event.clientX - box.left) * canvas.clientWidth / box.width,
      (event.clientY - box.top) * canvas.clientHeight / box.height,
    ];
  }

  function startDrag(event) {
    if (!enabled || points.length < 3 || !event.isPrimary || event.button !== 0 || drag) return;
    const [x, y] = localPoint(event);
    const [markerX, markerY] = markerPoint(angle, points);
    const hitRadius = event.pointerType === "touch" ? 36 : 28;
    if (distanceSquared(x, y, markerX, markerY) > hitRadius ** 2) return;
    drag = { id: event.pointerId, x, y, dx: markerX - x, dy: markerY - y, moved: false };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
  }

  function moveDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const [x, y] = localPoint(event);
    if (!drag.moved && distanceSquared(x, y, drag.x, drag.y) < dragThreshold ** 2) return;
    drag.moved = true;
    canvas.style.cursor = "grabbing";
    change(closestAngle(x + drag.dx, y + drag.dy, points, angle));
  }

  function finishDrag() {
    if (!drag) return;
    const { id } = drag;
    drag = undefined;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    if (enabled) canvas.style.cursor = "grab";
  }

  function endDrag(event) {
    if (drag?.id === event.pointerId) finishDrag();
  }

  function keydown(event) {
    if (!enabled || event.altKey || event.ctrlKey || event.metaKey) return;
    let next;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown": next = angle - keyStep; break;
      case "ArrowRight":
      case "ArrowUp": next = angle + keyStep; break;
      case "Home": next = 0; break;
      case "End": next = turn * 359 / 360; break;
      default: return;
    }
    event.preventDefault();
    change(next);
  }

  const listeners = [
    ["pointerdown", startDrag], ["pointermove", moveDrag], ["pointerup", endDrag],
    ["pointercancel", endDrag], ["lostpointercapture", endDrag], ["keydown", keydown],
  ];
  for (const listener of listeners) canvas.addEventListener(...listener);

  function setEnabled(active) {
    if (enabled === active) return;
    enabled = active;
    canvas.toggleAttribute("data-interactive", enabled);
    if (enabled) {
      canvas.tabIndex = 0;
      canvas.setAttribute("role", "slider");
      canvas.setAttribute("aria-valuemin", "0");
      canvas.setAttribute("aria-valuemax", "359");
      Object.assign(canvas.style, { pointerEvents: "auto", touchAction: "none", cursor: "grab" });
    } else {
      finishDrag();
      taken = false;
      for (const [name, value] of originalAttributes) {
        if (value === null) canvas.removeAttribute(name);
        else canvas.setAttribute(name, value);
      }
      Object.assign(canvas.style, originalStyle);
    }
  }

  return {
    render({ enabled: active, currentAngle = 0, points: samples = [] }) {
      angle = wrapAngle(currentAngle);
      points = samples;
      setEnabled(Boolean(active));
      if (enabled) syncValue();
    },
    release() {
      finishDrag();
      taken = false;
    },
    dispose() {
      setEnabled(false);
      for (const listener of listeners) canvas.removeEventListener(...listener);
    },
  };
}
