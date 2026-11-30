// Local world axes are east, north and up. Azimuth grows from north towards east.
export const radians = Math.PI / 180;
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const wrap = (angle) => ((angle % 360) + 360) % 360;
export function world(az, alt) {
  const a = az * radians,
    h = alt * radians;
  return [Math.cos(h) * Math.sin(a), Math.cos(h) * Math.cos(a), Math.sin(h)];
}
export function frame(camera, width, height) {
  const a = camera.az * radians,
    h = camera.alt * radians;
  const horizonRight = [Math.cos(a), -Math.sin(a), 0];
  const horizonUp = [
    -Math.sin(a) * Math.sin(h),
    -Math.cos(a) * Math.sin(h),
    Math.cos(h),
  ];
  const roll = (camera.roll || 0) * radians;
  const cosRoll = Math.cos(roll), sinRoll = Math.sin(roll);
  const right = roll
    ? horizonRight.map((axis, i) => axis * cosRoll - horizonUp[i] * sinRoll)
    : horizonRight;
  const up = roll
    ? horizonUp.map((axis, i) => axis * cosRoll + horizonRight[i] * sinRoll)
    : horizonUp;
  const forward = world(camera.az, camera.alt);
  const focal = height / 2 / Math.tan((camera.fov * radians) / 2);
  function project(v) {
    const z = dot(v, forward);
    if (z < 0.035) return null;
    return [
      width / 2 + (focal * dot(v, right)) / z,
      height / 2 - (focal * dot(v, up)) / z,
    ];
  }
  return { right, up, forward, focal, project, width, height };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Periodic profiles give a stable terrestrial reference during camera rotation.
// They depict a generic observing site, independently of the astronomical data.
export function ridge(az, layer) {
  const a = az * radians,
    offset = layer * 1.83;
  const profile =
    1.7 * Math.sin(a * 3 + offset) +
    1.1 * Math.cos(a * 7 - offset) +
    0.7 * Math.sin(a * 13 + 0.5 * offset) +
    0.36 * Math.cos(a * 31 - offset) +
    0.19 * Math.sin(a * 67 + offset) +
    0.11 * Math.sin(a * 149 - offset);
  return 3.2 - layer * 2.5 + profile * (1 - layer * 0.16);
}
export const terrainTop = (az) =>
  Math.max(ridge(az, 0), ridge(az, 1), ridge(az, 2));
