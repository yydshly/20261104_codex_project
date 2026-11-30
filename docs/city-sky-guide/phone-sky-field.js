import { clamp, frame, world } from "./perspective.js";
import { pointingDistance } from "./phone-sky-orientation.js";
import { skyColor } from "./sky.js";

const lensShortSide = Math.tan(24 * Math.PI / 180);

export function phoneSkyObjects(sky) {
  return sky.visible.filter((body) => body.kind !== "恒星" || body.mag <= (body.name ? 4 : 2.5));
}

export function phoneSkyCandidates(bodies, pose) {
  const radius = clamp((pose.accuracy ?? 9) + 5, 10, 30);
  return bodies
    .map((body) => ({ body, distance: pointingDistance(pose.az, pose.alt, body.az, body.alt) }))
    .filter(({ distance }) => distance <= radius)
    .sort((a, b) => Math.round(a.distance * 20) - Math.round(b.distance * 20) || a.body.mag - b.body.mag)
    .slice(0, 5);
}

export function phoneSkyFinding(bodies, pose, previousId) {
  const options = bodies.filter((body) => body.id !== previousId && body.alt >= 8 && body.name);
  const score = (body) =>
    pointingDistance(pose.az, pose.alt, body.az, body.alt) + clamp(body.mag, -4, 4) * 4;
  return options.sort((a, b) => score(a) - score(b))[0];
}

function fieldOfView(width, height, video) {
  const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 0;
  if (video.hidden || !ratio) return { x: 0, y: 0, width, height, fov: 59 };
  const imageWidth = Math.min(width, height * ratio);
  const imageHeight = imageWidth / ratio;
  // Use the contained video rect and an approximate rear-lens field of view.
  const fov = 2 * Math.atan(lensShortSide * imageHeight / Math.min(imageWidth, imageHeight)) * 180 / Math.PI;
  return { x: (width - imageWidth) / 2, y: (height - imageHeight) / 2, width: imageWidth, height: imageHeight, fov };
}

export function drawPhoneSky(canvas, video, pose, bodies, markers, sunAlt) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height) return [];
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const pixelsWide = Math.round(width * pixelRatio), pixelsHigh = Math.round(height * pixelRatio);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const virtual = video.hidden;
  if (virtual) {
    const background = ctx.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#080e1b");
    background.addColorStop(1, sunAlt >= 0 ? "#273a58" : "#101e34");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  if (!pose) return [];

  const box = fieldOfView(width, height, video);
  const view = frame({ ...pose, fov: box.fov }, box.width, box.height);
  const project = (body) => view.project(world(body.az, body.alt));

  if (virtual) {
    ctx.save();
    ctx.beginPath();
    let joined = false;
    for (let delta = -130; delta <= 130; delta += 3) {
      const point = project({ az: pose.az + delta, alt: 0 });
      if (!point) {
        joined = false;
      } else if (joined) {
        ctx.lineTo(...point);
      } else {
        ctx.moveTo(...point);
        joined = true;
      }
    }
    ctx.strokeStyle = "#627798";
    ctx.setLineDash([5, 7]);
    ctx.stroke();
    ctx.restore();
    for (const body of bodies) {
      const point = project(body);
      if (!point || point[0] < 0 || point[0] > width || point[1] < 0 || point[1] > height) continue;
      ctx.beginPath();
      ctx.arc(...point, body.id === "Moon" ? 5 : clamp(2.9 - body.mag * 0.45, 0.65, 3.1), 0, Math.PI * 2);
      ctx.fillStyle = skyColor(body);
      ctx.fill();
    }
  }
  const points = [];
  for (const body of markers) {
    const point = project(body);
    if (!point || point[0] < 25 || point[0] > box.width - 25 || point[1] < 32 || point[1] > box.height - 15) continue;
    const x = box.x + point[0], y = box.y + point[1];
    if (points.some((other) => Math.abs(other.x - x) < 58 && Math.abs(other.y - y) < 36)) continue;
    points.push({ body, x, y });
  }
  return points.map(({ body, x, y }) => ({ body, x: x / width * 100, y: y / height * 100 }));
}
