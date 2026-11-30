import { clamp, frame, radians } from "./perspective.js";

// Choreographed examples. Offsets are angular positions in the wide observing
// view; timing and brightness illustrate variation and do not model a rate.
const passages = [
  { at: .065, x: -20, y: 2, length: 13, seconds: .54, brightness: .9 },
  { at: .17, x: 23, y: 16, length: 7, seconds: .36, brightness: .57 },
  { at: .30, x: 8, y: -12, length: 19, seconds: .72, brightness: 1 },
  { at: .44, x: -29, y: 18, length: 9, seconds: .41, brightness: .68 },
  { at: .57, x: 25, y: -7, length: 14, seconds: .57, brightness: .86 },
  { at: .59, x: -13, y: 19, length: 7, seconds: .34, brightness: .55 },
  { at: .77, x: -10, y: -8, length: 17, seconds: .66, brightness: .96 },
  { at: .89, x: 3, y: 23, length: 10, seconds: .45, brightness: .7 },
];

export function wideObservingView(radiant) {
  return { az: radiant.az + 22, alt: clamp(radiant.alt + 8, 32, 43), fov: 98 };
}

const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);

export function buildMeteorPassages(radiant, pole) {
  const view = frame(wideObservingView(radiant), 1, 1);
  return passages.map((passage) => {
    const raw = view.forward.map((v, i) =>
      v + Math.tan(passage.x * radians) * view.right[i] + Math.tan(passage.y * radians) * view.up[i]);
    const size = Math.hypot(...raw);
    const anchor = raw.map((v) => v / size);
    const angle = Math.acos(clamp(dot(anchor, pole.forward), -1, 1));
    // A great circle through the actual radiant and the illustrated sky position.
    const tangent = anchor.map((v, i) => (v - Math.cos(angle) * pole.forward[i]) / Math.max(1e-8, Math.sin(angle)));
    const start = Math.max(.01, angle - passage.length * radians / 2);
    const path = (fraction) => {
      const distance = start + passage.length * radians * fraction;
      return pole.forward.map((v, i) => Math.cos(distance) * v + Math.sin(distance) * tangent[i]);
    };
    return { ...passage, path };
  });
}

export function paintMeteorPassages(ctx, camera, paths, time, duration, still) {
  for (const [index, passage] of paths.entries()) {
    const age = still ? passage.seconds * .85 : time - passage.at * duration;
    if (age < 0 || age >= passage.seconds + .3 || (still && index % 3 !== 0)) continue;
    const head = Math.min(1, age / passage.seconds);
    const tail = Math.max(0, (age - .26) / passage.seconds);
    if (tail >= head) continue;
    const left = passage.path(tail), right = passage.path(head);
    if (left[2] <= 0 || right[2] <= 0) continue;
    const from = camera.project(left), to = camera.project(right);
    if (!from || !to) continue;
    const fade = 1 - clamp((age - passage.seconds) / .26, 0, 1);
    ctx.save();
    ctx.globalAlpha = passage.brightness * fade;
    const gradient = ctx.createLinearGradient(...from, ...to);
    gradient.addColorStop(0, "rgba(155,195,216,0)");
    gradient.addColorStop(.68, "rgba(183,213,225,.72)");
    gradient.addColorStop(1, "#fff3d0");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = .95 + passage.brightness * 1.25;
    ctx.lineCap = "round";
    ctx.shadowColor = "#b5d6ed";
    ctx.shadowBlur = 5;
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.stroke();
    ctx.fillStyle = "#fff4d8";
    ctx.beginPath();
    ctx.arc(...to, 1.05 + .6 * passage.brightness, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }
}
