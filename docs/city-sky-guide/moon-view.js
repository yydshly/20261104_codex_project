import { surface } from "./chart.js";

const tau = Math.PI * 2;
const halfPi = Math.PI / 2;

function disc(c, x, y, radius, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fill();
}

function ring(c, x, y, radius, stroke, width = 1) {
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.stroke();
}

function label(c, text, x, y, color, size = 12, weight = 400) {
  c.fillStyle = color;
  c.font = weight + ' ' + size + 'px "Microsoft YaHei", sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, x, y);
}

function sunRays(c, start, end, y) {
  if (end - start < 9) return;
  c.strokeStyle = "#e9c58d96";
  c.lineWidth = 1;
  c.beginPath();
  for (const offset of [-6, 0, 6]) {
    c.moveTo(start, y + offset);
    c.lineTo(end, y + offset);
    c.moveTo(end - 3, y + offset - 2);
    c.lineTo(end, y + offset);
    c.lineTo(end - 3, y + offset + 2);
  }
  c.stroke();
}

function litHalf(c, x, y, radius, dark, light) {
  disc(c, x, y, radius, dark);
  c.fillStyle = light;
  c.beginPath();
  c.arc(x, y, radius, halfPi, 3 * halfPi);
  c.closePath();
  c.fill();
}

function orbit(c, width, height, phase) {
  const orbitX = width * 0.61;
  const centerY = height * 0.52;
  const orbitR = Math.min(width * 0.28, height * 0.33, 124);
  const earthR = orbitR * 0.28;
  const moonR = Math.min(12, orbitR * 0.115);
  const sunX = width * 0.12;
  const sunR = Math.min(18, width * 0.052);
  const halo = c.createRadialGradient(sunX, centerY, 0, sunX, centerY, sunR * 2.8);
  halo.addColorStop(0, "#f4bf6664");
  halo.addColorStop(1, "#eeb35e00");
  disc(c, sunX, centerY, sunR * 2.8, halo);
  disc(c, sunX, centerY, sunR, "#f4cd8c");
  sunRays(c, sunX + sunR + 4, orbitX - orbitR - moonR - 5, centerY);

  ring(c, orbitX, centerY, orbitR, "#65799475");
  if (phase > 0.01) {
    c.strokeStyle = "#d9b5758f";
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(orbitX, centerY, orbitR, Math.PI, Math.PI - phase, true);
    c.stroke();
  }
  for (let quarter = 0; quarter < 4; quarter++) {
    const angle = quarter * halfPi;
    disc(c, orbitX - orbitR * Math.cos(angle), centerY + orbitR * Math.sin(angle),
      2, "#879ab2");
  }
  const day = c.createLinearGradient(orbitX - earthR, centerY, orbitX, centerY);
  day.addColorStop(0, "#b2d2f2");
  day.addColorStop(1, "#517ea8");
  litHalf(c, orbitX, centerY, earthR, "#243750", day);
  ring(c, orbitX, centerY, earthR, "#8aadcf75");

  const moonX = orbitX - orbitR * Math.cos(phase);
  const moonY = centerY + orbitR * Math.sin(phase);
  ring(c, moonX, moonY, moonR + 4, "#f1d1949e");
  litHalf(c, moonX, moonY, moonR, "#556277", "#f4e9ce");
  label(c, "太阳", sunX, centerY + sunR + 14, "#ddba88", 12);
  label(c, "地球", orbitX, centerY + earthR + 15, "#afc3da", 12);
  label(c, "轨道示意", width / 2, height * 0.12, "#dce5ef", width < 235 ? 13 : 15, 600);
  label(c, "大小与距离为示意", width / 2, height * 0.91, "#aabcce");
}

function face(c, x, y, radius, phase, fraction) {
  const brightness = c.createRadialGradient(x - radius * 0.22, y - radius * 0.28,
    0, x, y, radius);
  brightness.addColorStop(0, "#253547");
  brightness.addColorStop(1, "#101a2b");
  disc(c, x, y, radius, brightness);
  if (fraction > 0.001) {
    c.save();
    c.translate(x, y);
    if (phase >= Math.PI) c.scale(-1, 1);
    const daylight = c.createRadialGradient(radius * 0.34, -radius * 0.24,
      radius * 0.08, 0, 0, radius * 1.38);
    daylight.addColorStop(0, "#faf3e4");
    daylight.addColorStop(0.6, "#d4d4ce");
    daylight.addColorStop(1, "#788b9c");
    c.fillStyle = daylight;
    const terminator = 1 - 2 * fraction;
    c.beginPath();
    c.arc(0, 0, radius, -halfPi, halfPi);
    if (Math.abs(terminator) < 0.001) c.lineTo(0, -radius);
    else c.ellipse(0, 0, radius * Math.abs(terminator), radius, 0,
      halfPi, -halfPi, terminator > 0);
    c.closePath();
    c.fill();
    c.restore();
  }
  ring(c, x, y, radius, "#8ca2b68a");
}

export function drawMoonCycle(canvas, { phase, fraction }, { includeOrbit = true } = {}) {
  const frame = surface(canvas);
  if (!frame) return;
  const { ctx: c, width, height } = frame;
  const angle = ((phase % 360 + 360) % 360) * Math.PI / 180;
  const illuminated = Math.min(1, Math.max(0, fraction));
  const divider = includeOrbit ? width * 0.55 : 0;
  const faceWidth = width - divider;
  const faceX = divider + faceWidth / 2;
  const faceR = Math.min(faceWidth * 0.34, height * 0.32, 106);
  const background = c.createRadialGradient(divider, height * 0.48, 0,
    divider, height * 0.48, width * 0.58);
  background.addColorStop(0, "#152438");
  background.addColorStop(1, "#0b1525");
  c.fillStyle = background;
  c.fillRect(0, 0, width, height);
  if (includeOrbit) {
    c.strokeStyle = "#7b91ae29";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(divider, height * 0.16);
    c.lineTo(divider, height * 0.85);
    c.stroke();
    orbit(c, divider, height, angle);
  }
  face(c, faceX, height * 0.52, faceR, angle, illuminated);
  label(c, "地球上看到的月面", faceX, height * 0.12, "#dce5ef", faceWidth < 190 ? 13 : 15, 600);
  label(c, "北向上示意", faceX, height * 0.91, "#aabcce");
}
