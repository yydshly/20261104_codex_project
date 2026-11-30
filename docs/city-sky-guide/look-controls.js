import { clamp, wrap, radians } from "./perspective.js";

export function setupLook(canvas, view, redraw, onTap, onHover, onHint, { minFov = 25, maxFov = 100 } = {}) {
  const pointers = new Map();
  let moved = false,
    lastMove = 0,
    speed = [0, 0],
    animation = 0,
    frame = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const paint = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        redraw();
      });
  };
  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
    speed = [0, 0];
  }
  function set(az, alt, fov = view.fov) {
    view.az = wrap(az);
    view.alt = clamp(alt, -12, 90);
    view.fov = clamp(fov, minFov, maxFov);
    paint();
  }
  function zoom(factor) {
    stop();
    set(
      view.az,
      view.alt,
      (2 * Math.atan(Math.tan((view.fov * radians) / 2) * factor)) / radians,
    );
    onHint();
  }
  function pan(dx, dy) {
    const focal =
      canvas.clientHeight / (2 * Math.tan((view.fov * radians) / 2));
    const yaw =
      -Math.atan(dx / focal) /
      radians /
      Math.max(0.32, Math.cos(view.alt * radians));
    const pitch = Math.atan(dy / focal) / radians;
    set(view.az + yaw, view.alt + pitch);
    return [yaw, pitch];
  }
  function pair() {
    const [a, b] = pointers.values();
    return [Math.hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2];
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || pointers.size >= 2) return;
    stop();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
    });
    moved = pointers.size === 2;
    lastMove = performance.now();
    canvas.classList.add("is-dragging");
    onHover(null);
  });
  canvas.addEventListener("pointermove", (e) => {
    const point = pointers.get(e.pointerId);
    if (!point) {
      if (!pointers.size && e.pointerType === "mouse") onHover(e);
      return;
    }
    const pinch = pointers.size === 2,
      previous = pinch ? pair() : null;
    if (
      !moved &&
      Math.hypot(e.clientX - point.startX, e.clientY - point.startY) < 4
    )
      return;
    moved = true;
    onHint();
    const dx = e.clientX - point.x,
      dy = e.clientY - point.y;
    point.x = e.clientX;
    point.y = e.clientY;
    if (pinch) {
      const next = pair();
      if (previous[0] > 1 && next[0] > 1) {
        zoom(previous[0] / next[0]);
        pan(next[1] - previous[1], next[2] - previous[2]);
      }
      speed = [0, 0];
    } else {
      const now = performance.now(),
        dt = Math.max(12, now - lastMove),
        delta = pan(dx, dy);
      speed = delta.map((d) => clamp(d / dt, -0.28, 0.28));
      lastMove = now;
    }
  });
  function release(e, cancelled) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) {
      moved = true;
      speed = [0, 0];
      return;
    }
    canvas.classList.remove("is-dragging");
    if (!moved && !cancelled) {
      onTap(e);
      return;
    }
    if (cancelled || reduced.matches || performance.now() - lastMove > 90)
      return;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(35, now - last);
      last = now;
      const drag = Math.exp(-dt / 82);
      speed = speed.map((s) => s * drag);
      if (Math.hypot(...speed) < 0.004) return;
      set(view.az + speed[0] * dt, view.alt + speed[1] * dt);
      animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  }
  canvas.addEventListener("pointerup", (e) => release(e, false));
  canvas.addEventListener("pointercancel", (e) => release(e, true));
  canvas.addEventListener("lostpointercapture", (e) => release(e, true));
  canvas.addEventListener("pointerleave", () => onHover(null));
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const pixels =
        e.deltaY *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      zoom(Math.exp(clamp(pixels * 0.0016, -0.7, 0.7)));
    },
    { passive: false },
  );
  canvas.addEventListener("keydown", (e) => {
    const keys = {
      ArrowLeft: [-5, 0],
      ArrowRight: [5, 0],
      ArrowUp: [0, 5],
      ArrowDown: [0, -5],
    };
    if (keys[e.key]) {
      e.preventDefault();
      stop();
      const [x, y] = keys[e.key];
      set(view.az + x, view.alt + y);
      onHint();
    } else if (["+", "=", "-"].includes(e.key)) {
      e.preventDefault();
      zoom(e.key === "-" ? 1.2 : 1 / 1.2);
    }
  });
  function aim(target, animate = true) {
    stop();
    const endAlt = clamp(target.alt, -12, 90),
      endFov = target.fov ?? view.fov,
      startAz = view.az,
      startAlt = view.alt,
      startFov = view.fov,
      delta = wrap(target.az - startAz + 180) - 180;
    if (!animate || reduced.matches) {
      set(target.az, endAlt, endFov);
      return;
    }
    const start = performance.now(),
      duration = target.duration ?? clamp(Math.hypot(delta, endAlt - startAlt) * 4, 190, 650);
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration),
        ease = t * t * (3 - 2 * t);
      set(startAz + delta * ease, startAlt + (endAlt - startAlt) * ease,
        startFov + (endFov - startFov) * ease);
      if (t < 1) animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  }
  return { aim, zoom, stop, set };
}
