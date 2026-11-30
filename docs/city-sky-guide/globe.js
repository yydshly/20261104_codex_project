import { landRings } from './data/earth-land.js';

const DEG = Math.PI / 180;
const MASK_WIDTH = 1440;
const MASK_HEIGHT = MASK_WIDTH / 2;
const displays = new WeakMap();
let landMask;

function getLandMask() {
  if (landMask) return landMask;
  const mask = document.createElement('canvas');
  mask.width = MASK_WIDTH;
  mask.height = MASK_HEIGHT;
  const ctx = mask.getContext('2d', { willReadFrequently: true });
  ctx.beginPath();
  for (const ring of landRings) {
    for (let i = 0; i < ring.length; i++) {
      const [lon, lat] = ring[i];
      const x = (lon + 180) * MASK_WIDTH / 360;
      const y = (90 - lat) * MASK_HEIGHT / 180;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  ctx.fill('evenodd');
  landMask = ctx.getImageData(0, 0, mask.width, mask.height).data;
  return landMask;
}

// Invert the orthographic projection for each pixel of the visible hemisphere.
// This handles land polygons that cross the globe's limb or the antimeridian.
function paintGlobe(ctx, cx, cy, radius, pixelRatio, centerLat, centerLon, state) {
  const texture = state.texture ??= document.createElement('canvas');
  const size = Math.min(state.dragging || state.guiding ? 300 : 620, Math.max(48, Math.ceil(2 * radius * pixelRatio)));
  if (texture.width !== size || texture.height !== size) {
    texture.width = texture.height = size;
    state.textureImage = null;
  }
  const surface = texture.getContext('2d');
  const image = state.textureImage ??= surface.createImageData(size, size);
  const mask = getLandMask();
  const sinLat = Math.sin(centerLat);
  const cosLat = Math.cos(centerLat);
  for (let row = 0; row < size; row++) {
    const north = 1 - (row + 0.5) * 2 / size;
    for (let col = 0; col < size; col++) {
      const east = (col + 0.5) * 2 / size - 1;
      const squared = 1 - north * north - east * east;
      if (squared < 0) continue;
      const depth = Math.sqrt(squared);
      const lat = Math.asin(Math.min(1, Math.max(-1, north * cosLat + depth * sinLat)));
      const lon = centerLon + Math.atan2(east, depth * cosLat - north * sinLat);
      const u = (Math.floor((lon / DEG + 540) * MASK_WIDTH / 360) % MASK_WIDTH + MASK_WIDTH) % MASK_WIDTH;
      const v = Math.min(MASK_HEIGHT - 1, Math.floor((90 - lat / DEG) * MASK_HEIGHT / 180));
      const land = mask[(v * MASK_WIDTH + u) * 4 + 3] / 255;
      const light = Math.max(0, -0.42 * east + 0.48 * north + 0.77 * depth);
      const pixel = (row * size + col) * 4;
      image.data[pixel] = 10 + light * 8 + land * (11 + light * 26);
      image.data[pixel + 1] = 20 + light * 13 + land * (16 + light * 31);
      image.data[pixel + 2] = 35 + light * 15 + land * (15 + light * 28);
      image.data[pixel + 3] = Math.min(255, Math.round(squared * size * 140));
    }
  }
  surface.putImageData(image, 0, 0);
  ctx.drawImage(texture, cx - radius, cy - radius, radius * 2, radius * 2);
}

function cityView(city, other) {
  const offset = other ? ((other.lon - city.lon + 540) % 360 - 180) / 2 : 0;
  return {
    lon: city.lon + offset - 8,
    lat: (city.lat + (other?.lat ?? city.lat)) / 2 - 5,
  };
}

function drawMap(canvas, state) {
  const { city, other, dragging } = state;
  const { width, height } = canvas.getBoundingClientRect();
  if (width < 4 || height < 4) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
  const view = state.view ?? cityView(city, other);
  const key = [
    width, height, ratio, city.lat, city.lon, city.name, other?.lat, other?.lon, other?.name,
    view.lat, view.lon, dragging, state.guiding,
  ].join('|');
  if (state.key === key) return;
  state.key = key;
  const bitmapWidth = Math.round(width * ratio);
  const bitmapHeight = Math.round(height * ratio);
  if (canvas.width !== bitmapWidth) canvas.width = bitmapWidth;
  if (canvas.height !== bitmapHeight) canvas.height = bitmapHeight;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width * 0.43, height * 0.465);
  const centerLon = view.lon * DEG;
  const centerLat = view.lat * DEG;
  const cosLat = Math.cos(centerLat);
  const sinLat = Math.sin(centerLat);

  function project(lon, lat) {
    const delta = lon * DEG - centerLon;
    const cp = Math.cos(lat * DEG);
    const sp = Math.sin(lat * DEG);
    const east = cp * Math.sin(delta);
    const meridian = cp * Math.cos(delta);
    return {
      x: cx + radius * east,
      y: cy - radius * (cosLat * sp - sinLat * meridian),
      visible: sinLat * sp + cosLat * meridian >= 0
    };
  }

  paintGlobe(ctx, cx, cy, radius, ratio, centerLat, centerLon, state);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.lineWidth = 0.65;
  ctx.strokeStyle = 'rgba(165,190,206,0.25)';
  ctx.beginPath();
  function graticule(start, end, step, getPoint) {
    let connected = false;
    for (let angle = start; angle <= end; angle += step) {
      const p = getPoint(angle);
      if (p.visible && connected) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      connected = p.visible;
    }
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    graticule(-180, 180, 2, lon => project(lon, lat));
  }
  for (let lon = -180; lon < 180; lon += 30) {
    graticule(-90, 90, 2, lat => project(lon, lat));
  }
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = 'rgba(136,165,184,0.55)';
  ctx.stroke();

  function marker(place, onRight, color) {
    const p = project(place.lon, place.lat);
    if (!p.visible) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = color + '2b';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.font = '500 13px system-ui, "Microsoft YaHei", sans-serif';
    const textWidth = ctx.measureText(place.name).width;
    const side = onRight ? 1 : -1;
    const y = p.y + (onRight ? -12 : 14);
    const x = onRight
      ? Math.min(width - textWidth - 7, p.x + 23)
      : Math.max(textWidth + 7, p.x - 23);
    ctx.beginPath();
    ctx.moveTo(p.x + side * 3, p.y);
    ctx.lineTo(p.x + side * 10, y);
    ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = onRight ? 'left' : 'right';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#172739';
    ctx.strokeText(place.name, x + side * 4, y);
    ctx.fillStyle = color;
    ctx.fillText(place.name, x + side * 4, y);
  }

  const mainOnRight = !other || city.lon >= other.lon;
  if (other) marker(other, !mainOnRight, '#b0cbd4');
  marker(city, mainOnRight, '#e9c58b');
  ctx.restore();
  const summary = other ? city.name + '与' + other.name : city.name;
  const label = summary + '在地球上的位置，陆地边界来源为 Natural Earth。';
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
  canvas.setAttribute('role', 'img');
}

function enableRotation(canvas, state) {
  canvas.tabIndex = 0;
  canvas.style.cursor = 'grab';
  canvas.style.touchAction = 'none';
  canvas.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Home');
  let drag;
  let frame = 0;

  function paint() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (canvas.isConnected) drawMap(canvas, state);
    });
  }

  function rotate(dLon, dLat) {
    const { lon, lat } = state.view ?? cityView(state.city, state.other);
    state.view = {
      lon: ((lon + dLon) % 360 + 540) % 360 - 180,
      lat: Math.max(-89.8, Math.min(89.8, lat + dLat)),
    };
    paint();
  }

  function reset() {
    state.view = null;
    paint();
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const degreesPerPixel = 1 / Math.max(1, Math.min(canvas.clientWidth * 0.43, canvas.clientHeight * 0.465) * DEG);
    state.dragging = true;
    rotate((drag.x - event.clientX) * degreesPerPixel, (event.clientY - drag.y) * degreesPerPixel);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    state.dragging = false;
    canvas.style.cursor = 'grab';
    paint();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, endDrag);
  const arrows = {
    ArrowLeft: [-15, 0],
    ArrowRight: [15, 0],
    ArrowUp: [0, 15],
    ArrowDown: [0, -15],
  };
  canvas.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Home') reset();
    else if (Object.hasOwn(arrows, event.key)) rotate(...arrows[event.key]);
    else return;
    event.preventDefault();
  });
  return reset;
}

// The host supplies a CSS display width and height independent of the bitmap.
export function drawGlobe(canvas, city, otherCity, { interactive = false } = {}) {
  if (!canvas || !city) return;
  let state = displays.get(canvas);
  if (!state) {
    state = {};
    displays.set(canvas, state);
    if (typeof ResizeObserver === 'function') {
      state.observer = new ResizeObserver(() => {
        if (canvas.isConnected) drawMap(canvas, state);
        else state.observer.disconnect();
      });
      state.observer.observe(canvas);
    }
  }
  state.city = city;
  state.other = otherCity && (city.lat !== otherCity.lat || city.lon !== otherCity.lon) ? otherCity : null;
  if (interactive && !state.reset) state.reset = enableRotation(canvas, state);
  drawMap(canvas, state);
  return state.reset;
}

export function guideGlobe(canvas, progress, { moving = false } = {}) {
  const state = displays.get(canvas);
  if (!state) return;
  const from = cityView(state.city);
  const to = state.other ? cityView(state.city, state.other) : { ...from, lon: from.lon + 25 };
  const distance = ((to.lon - from.lon + 540) % 360) - 180;
  state.view = {
    lon: from.lon + distance * progress,
    lat: from.lat + (to.lat - from.lat) * progress,
  };
  state.guiding = moving;
  drawMap(canvas, state);
}

export function endGlobeGuide(canvas) {
  const state = displays.get(canvas);
  if (!state?.guiding) return;
  state.guiding = false;
  drawMap(canvas, state);
}
