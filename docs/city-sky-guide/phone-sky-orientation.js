import { clamp, radians, wrap } from "./perspective.js";

const compassTiltLimit = 0.2; // Reject headings within about 12° of a vertical top edge.

export function orientationFromEvent(event, screenAngle = 0) {
  if (!event || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return null;

  const beta = event.beta * radians;
  const gamma = event.gamma * radians;
  const sinBeta = Math.sin(beta);
  const cosBeta = Math.cos(beta);
  const sinGamma = Math.sin(gamma);
  const cosGamma = Math.cos(gamma);
  let yaw = event.alpha;
  let absolute = Number.isFinite(yaw) &&
    (event.absolute === true || (event.absolute == null && event.type === "deviceorientationabsolute"));
  let accuracy = null;

  // WebKit reports the magnetic bearing of the natural portrait top edge.
  // Its horizontal projection becomes unreliable when that edge points up or down.
  const compassHeading = event.webkitCompassHeading;
  const compassAccuracy = event.webkitCompassAccuracy;
  if (!absolute && Number.isFinite(compassHeading) && compassHeading >= 0 && compassHeading <= 360 &&
      Number.isFinite(compassAccuracy) && compassAccuracy >= 0 && Math.abs(cosBeta) >= compassTiltLimit) {
    yaw = (cosBeta < 0 ? 180 : 0) - compassHeading;
    absolute = true;
    accuracy = compassAccuracy;
  }
  if (!Number.isFinite(yaw)) return null;

  // W3C DeviceOrientation uses Rz(alpha) Rx(beta) Ry(gamma). Apply it to
  // the rear-camera axis (0, 0, -1) and to the natural screen's X and Y axes.
  const alpha = yaw * radians;
  const sinAlpha = Math.sin(alpha);
  const cosAlpha = Math.cos(alpha);
  const east = -cosAlpha * sinGamma - sinAlpha * sinBeta * cosGamma;
  const north = -sinAlpha * sinGamma + cosAlpha * sinBeta * cosGamma;
  const up = -cosBeta * cosGamma;
  const horizontal = Math.hypot(east, north);
  const tilt = Math.atan2(up, horizontal);

  const angle = Number.isFinite(screenAngle) ? screenAngle * radians : 0;
  const topX = Math.sin(angle);
  const topY = Math.cos(angle);
  const topEast = (cosAlpha * cosGamma - sinAlpha * sinBeta * sinGamma) * topX -
    sinAlpha * cosBeta * topY;
  const topNorth = (sinAlpha * cosGamma + cosAlpha * sinBeta * sinGamma) * topX +
    cosAlpha * cosBeta * topY;
  const topUp = -cosBeta * sinGamma * topX + sinBeta * topY;

  // At the zenith or nadir use the screen top to choose a stable camera basis.
  const poleSign = up > 0 ? -1 : 1;
  const bearing = horizontal > 1e-8 ? Math.atan2(east, north) :
    Math.atan2(poleSign * topEast, poleSign * topNorth);
  const screenTopRight = topEast * Math.cos(bearing) - topNorth * Math.sin(bearing);
  const screenTopUp = topUp * Math.cos(tilt) - Math.sin(tilt) *
    (topEast * Math.sin(bearing) + topNorth * Math.cos(bearing));

  return {
    az: wrap(bearing / radians),
    alt: tilt / radians,
    roll: Math.atan2(screenTopRight, screenTopUp) / radians,
    absolute,
    accuracy,
  };
}

export function pointingDistance(azA, altA, azB, altB) {
  const heightA = altA * radians;
  const heightB = altB * radians;
  const azimuthDifference = (azB - azA) * radians;
  const haversine = Math.sin((heightB - heightA) / 2) ** 2 +
    Math.cos(heightA) * Math.cos(heightB) * Math.sin(azimuthDifference / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(clamp(haversine, 0, 1))) / radians;
}
