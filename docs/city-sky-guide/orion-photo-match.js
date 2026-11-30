import { photoExample } from "./data/photo.js";
import { stars as catalogue, starNames } from "./data/stars.js";

const patterns = [
  {
    id: "orion", name: "猎户座", reference: photoExample.markers,
    minMatches: 6, candidateMatches: 5, primary: 7,
    anchorPairs: [[2, 4, 3, 0], [0, 6, 2, 3], [1, 5, 2, 3]],
  },
  {
    id: "dipper", name: "北斗七星", ids: [54061, 53910, 58001, 59774, 62956, 65378, 67301],
    minMatches: 7, candidateMatches: 5, primary: 7,
    anchorPairs: [[0, 6, 2, 5], [1, 5, 0, 3], [2, 6, 1, 4]],
  },
  {
    id: "cassiopeia", name: "仙后座", ids: [746, 3179, 4427, 6686, 8886, 2920, 2599, 5542, 11569, 117863],
    minMatches: 5, candidateMatches: 4, primary: 5,
    anchorPairs: [[0, 4, 1, 3], [0, 3, 2, 4], [1, 4, 0, 2]],
  },
  {
    id: "summer", name: "夏季大三角",
    // Vega, Altair, Deneb, followed by bright stars from Cygnus, Aquila, and Lyra.
    ids: [91262, 97649, 102098, 100453, 102488, 95947, 97165, 97278, 98036, 92420, 93194],
    minMatches: 6, candidateMatches: 3, primary: 3,
    anchorPairs: [[0, 1, 2, 7], [0, 2, 1, 3], [1, 2, 0, 4]],
  },
  {
    id: "crux", name: "南十字与两颗指针星",
    // The four stars of Crux, Alpha and Beta Centauri, then nearby check stars.
    ids: [61084, 60718, 62434, 59747, 71683, 68702, 60260, 56561, 71908, 57363, 66657],
    minMatches: 6, candidateMatches: 5, primary: 6,
    anchorPairs: [[0, 4, 1, 5], [1, 5, 2, 4], [1, 0, 2, 3]],
  },
];
const maxStars = 72;
const maxSide = 1500;
const localRadius = 8;
const radians = Math.PI / 180;
const dot = (a, b) => a.reduce((sum, component, index) => sum + component * b[index], 0);

function unit(vector) {
  const length = Math.hypot(...vector);
  return vector.map((value) => value / length);
}

function tangentAxes(center) {
  const east = unit([-center[1], center[0], 0]);
  const north = [-center[2] * east[1], center[2] * east[0], center[0] * east[1] - center[1] * east[0]];
  return { east, north };
}

function patternProjector(pattern) {
  if (pattern.reference) return () => pattern.reference;
  const vectors = pattern.ids.map((hip) => {
    const [, ra, dec] = catalogue.find(([id]) => id === hip);
    const cosDec = Math.cos(dec * radians);
    return [cosDec * Math.cos(ra * radians), cosDec * Math.sin(ra * radians), Math.sin(dec * radians)];
  });
  const average = unit([0, 1, 2].map((axis) => vectors.slice(0, pattern.primary).reduce((sum, v) => sum + v[axis], 0)));
  const { east, north } = tangentAxes(average);
  // Real photos can center a constellation well off the optical axis. Project the
  // same catalogue directions through several possible centers before fitting roll.
  return (across, up) => {
    const center = unit(average.map((value, axis) => value + east[axis] * across + north[axis] * up));
    const axes = tangentAxes(center);
    return vectors.map((vector, index) => {
      const hip = pattern.ids[index], depth = dot(vector, center);
      // The overall scale is arbitrary. It matches the original Orion template's extent.
      return { hip, name: starNames[hip]?.zh, x: dot(vector, axes.east) / depth * 0.8, y: -dot(vector, axes.north) / depth * 0.8 };
    });
  };
}

const templates = patterns.map((pattern) => {
  const projector = patternProjector(pattern);
  const offsets = pattern.reference ? [0] : pattern.id === "summer" ? [0, -0.5, 0.5, -0.9, 0.9] : [0, -0.4, 0.4];
  const views = offsets.flatMap((across) => offsets.map((up) => ({ across, up, reference: projector(across, up) })));
  return { ...pattern, projector, views };
});

function imageLight({ data, width, height }) {
  const luminance = new Uint8Array(width * height);
  const stride = width + 1;
  const summed = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const pixel = index * 4;
      const light = data[pixel + 3] < 128 ? 0 : (2 * data[pixel] + 5 * data[pixel + 1] + data[pixel + 2]) >> 3;
      luminance[index] = light;
      rowSum += light;
      const cell = (y + 1) * stride + x + 1;
      summed[cell] = rowSum + summed[cell - stride];
    }
  }
  const mean = (x, y, radius) => {
    const top = (y - radius) * stride;
    const bottom = (y + radius + 1) * stride;
    const left = x - radius;
    const right = x + radius + 1;
    return (summed[bottom + right] - summed[bottom + left] - summed[top + right] + summed[top + left]) /
      (2 * radius + 1) ** 2;
  };
  return { luminance, mean };
}

function localPeak(light, p, width) {
  const value = light[p];
  return value > light[p - 1] && value >= light[p + 1] &&
    value > light[p - width - 1] && value > light[p - width] && value > light[p - width + 1] &&
    value >= light[p + width - 1] && value >= light[p + width] && value >= light[p + width + 1];
}

function findStars(image) {
  const { width, height } = image;
  const { luminance, mean } = imageLight(image);
  const peaks = [];
  let cutoff = 0;
  for (let y = localRadius; y < height - localRadius; y++) {
    for (let x = localRadius; x < width - localRadius; x++) {
      const p = y * width + x;
      if (luminance[p] < 22 || !localPeak(luminance, p, width)) continue;
      const background = mean(x, y, localRadius);
      const contrast = luminance[p] - background;
      if (contrast < 12) continue;
      const score = contrast + Math.max(0, mean(x, y, 2) - background);
      if (score < cutoff) continue;
      peaks.push({ x, y, score, background });
      if (peaks.length >= 512) {
        peaks.sort((a, b) => b.score - a.score);
        peaks.length = 256;
        cutoff = peaks.at(-1).score;
      }
    }
  }

  peaks.sort((a, b) => b.score - a.score);
  const stars = [];
  for (const peak of peaks) {
    const { x, y, background } = peak;
    let total = 0, weightedX = 0, weightedY = 0;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const weight = Math.max(0, luminance[(y + dy) * width + x + dx] - background);
        total += weight;
        weightedX += weight * dx;
        weightedY += weight * dy;
      }
    }
    if (total <= 0) continue;
    const cx = x + 0.5 + weightedX / total;
    const cy = y + 0.5 + weightedY / total;
    if (stars.some((star) => (cx - star.x) ** 2 + (cy - star.y) ** 2 < 5 ** 2)) continue;
    stars.push({ x: cx, y: cy, index: stars.length });
    if (stars.length === maxStars) break;
  }
  return stars;
}

function reduceImage(image, longestSide) {
  const factor = longestSide / Math.max(image.width, image.height);
  const width = Math.round(image.width * factor), height = Math.round(image.height * factor);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const top = Math.floor(y * image.height / height);
    const bottom = Math.floor((y + 1) * image.height / height);
    for (let x = 0; x < width; x++) {
      const left = Math.floor(x * image.width / width);
      const right = Math.floor((x + 1) * image.width / width);
      const output = (y * width + x) * 4;
      let total = 0;
      for (let row = top; row < bottom; row++) {
        for (let column = left; column < right; column++) {
          const pixel = (row * image.width + column) * 4;
          if (image.data[pixel + 3] >= 128) {
            total += (2 * image.data[pixel] + 5 * image.data[pixel + 1] + image.data[pixel + 2]) >> 3;
          }
        }
      }
      const light = total / ((bottom - top) * (right - left));
      data[output] = data[output + 1] = data[output + 2] = light;
      data[output + 3] = 255;
    }
  }
  return { width, height, data };
}

function starSearch(stars, width, height) {
  const size = 12;
  const columns = Math.ceil(width / size), rows = Math.ceil(height / size);
  const buckets = new Array(rows * columns);
  for (const star of stars) {
    const cell = Math.floor(star.y / size) * columns + Math.floor(star.x / size);
    (buckets[cell] ??= []).push(star);
  }

  return function nearestStar(x, y, radius) {
    let closest = null, distance = radius ** 2;
    const minRow = Math.max(0, Math.floor((y - radius) / size));
    const maxRow = Math.min(rows - 1, Math.floor((y + radius) / size));
    const minColumn = Math.max(0, Math.floor((x - radius) / size));
    const maxColumn = Math.min(columns - 1, Math.floor((x + radius) / size));
    for (let row = minRow; row <= maxRow; row++) {
      for (let column = minColumn; column <= maxColumn; column++) {
        const bucket = buckets[row * columns + column];
        if (!bucket) continue;
        for (const star of bucket) {
          const error = (star.x - x) ** 2 + (star.y - y) ** 2;
          if (error < distance) {
            closest = star;
            distance = error;
          }
        }
      }
    }
    return closest;
  };
}

function assignStars(nearestStar, reference, pose, radius, from = 0, end = reference.length) {
  const matches = [];
  for (let index = from; index < end; index++) {
    const marker = reference[index];
    const x = pose.x + pose.a * marker.x - pose.b * pose.mirror * marker.y;
    const y = pose.y + pose.b * marker.x + pose.a * pose.mirror * marker.y;
    const star = nearestStar(x, y, radius);
    if (!star || matches.some((match) => match.star === star)) continue;
    matches.push({ index, star, error: (star.x - x) ** 2 + (star.y - y) ** 2 });
  }
  return matches;
}

function seedPose(first, second, from, to, mirror) {
  const dx = to.x - from.x, dy = mirror * (to.y - from.y);
  const tx = second.x - first.x, ty = second.y - first.y;
  const denominator = dx * dx + dy * dy;
  const a = (tx * dx + ty * dy) / denominator;
  const b = (ty * dx - tx * dy) / denominator;
  return { a, b, mirror, x: first.x - a * from.x + b * mirror * from.y, y: first.y - b * from.x - a * mirror * from.y };
}

function refinePose(matches, reference, mirror) {
  let refX = 0, refY = 0, targetX = 0, targetY = 0;
  for (const { index, star } of matches) {
    refX += reference[index].x;
    refY += reference[index].y * mirror;
    targetX += star.x;
    targetY += star.y;
  }
  refX /= matches.length;
  refY /= matches.length;
  targetX /= matches.length;
  targetY /= matches.length;

  let cosine = 0, sine = 0, denominator = 0;
  for (const { index, star } of matches) {
    const x = reference[index].x - refX, y = reference[index].y * mirror - refY;
    const dx = star.x - targetX, dy = star.y - targetY;
    cosine += x * dx + y * dy;
    sine += x * dy - y * dx;
    denominator += x * x + y * y;
  }
  const a = cosine / denominator, b = sine / denominator;
  return { a, b, mirror, x: targetX - a * refX + b * refY, y: targetY - b * refX - a * refY };
}

function brightPairs(stars) {
  const anchors = stars.slice(0, 50);
  const pairs = [];
  for (const first of anchors) {
    for (const second of anchors) {
      if (first === second) continue;
      pairs.push({ first, second, distance: Math.hypot(second.x - first.x, second.y - first.y) });
    }
  }
  return pairs;
}

function registerFit(fits, { matches, primaryCount, rms, radius, confirmed }) {
  const key = matches.map(({ index, star }) => `${index}:${star.index}`).join(",");
  const normalizedError = rms / radius;
  const rank = matches.reduce((sum, { star }) => sum + star.index, 0) / matches.length;
  const quality = matches.length + primaryCount * 0.2 - normalizedError - rank * 0.008;
  const existing = fits.get(key);
  if (!existing || quality > existing.quality) fits.set(key, { matches, rms, radius, quality, confirmed });
}

function bestFit(fits) {
  const ranked = [...fits.values()].sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || b.quality - a.quality);
  const best = ranked[0];
  if (!best) return null;
  const ambiguous = ranked.slice(1).some(({ matches, quality }) =>
    matches.length === best.matches.length && quality >= best.quality - 0.3 &&
    best.matches.filter((entry) => matches.some((other) => entry.index === other.index && entry.star === other.star)).length <
      best.matches.length - 1);
  return { ...best, confirmed: best.confirmed && !ambiguous };
}

function geometryMatch(pattern, pairs, nearestStar, width, height) {
  const minimumScale = Math.max(100, Math.min(width, height) * 0.13);
  const maximumScale = Math.hypot(width, height) * 3;
  const matchesByKey = new Map();
  for (const { reference } of pattern.views) {
    for (const [fromIndex, toIndex, firstCheck, secondCheck] of pattern.anchorPairs) {
      const from = reference[fromIndex], to = reference[toIndex];
      const checks = [reference[firstCheck], reference[secondCheck]];
      const referenceDistance = Math.hypot(to.x - from.x, to.y - from.y);
      for (const { first, second, distance } of pairs) {
        const scale = distance / referenceDistance;
        if (scale < minimumScale || scale > maximumScale) continue;
        for (const mirror of [1, -1]) {
          const seed = seedPose(first, second, from, to, mirror);
          const coarseRadius = Math.max(2.5, Math.min(8.5, scale * 0.006));
          const likely = checks.some(({ x, y }) => nearestStar(
            seed.x + seed.a * x - seed.b * mirror * y, seed.y + seed.b * x + seed.a * mirror * y, coarseRadius));
          if (!likely) continue;
          const coarse = assignStars(nearestStar, reference, seed, coarseRadius, 0, pattern.primary);
          if (coarse.length < pattern.candidateMatches) continue;
          const refined = refinePose(coarse, reference, mirror);
          const radius = Math.max(2, Math.min(6, scale * 0.0055));
          const matches = assignStars(nearestStar, reference, refined, radius, 0, pattern.primary);
          if (matches.length < pattern.candidateMatches) continue;
          const rms = Math.sqrt(matches.reduce((sum, match) => sum + match.error, 0) / matches.length);
          if (rms > radius * 0.62) continue;
          const bright = matches.filter(({ star }) => star.index < 18).length;
          const extent = Math.hypot(
            Math.max(...matches.map(({ star }) => star.x)) - Math.min(...matches.map(({ star }) => star.x)),
            Math.max(...matches.map(({ star }) => star.y)) - Math.min(...matches.map(({ star }) => star.y)));
          const exactOrion = pattern.id === "orion" && matches.length === pattern.primary &&
            rms <= Math.min(radius * 0.33, extent * 0.008);
          if (bright < 3 && !exactOrion) continue;
          let confirmed = matches.length >= pattern.minMatches && (bright >= 4 || exactOrion);
          if (pattern.id === "crux") {
            const support = assignStars(nearestStar, reference, refined, radius * 0.85, pattern.primary)
              .filter(({ star }) => !matches.some((entry) => entry.star === star));
            confirmed &&= rms <= Math.min(radius * 0.47, extent * 0.008) &&
              support.length >= 2;
          } else if (pattern.id === "cassiopeia") {
            const support = assignStars(nearestStar, reference, refined, radius * 0.8, pattern.primary)
              .filter(({ star }) => !matches.some((entry) => entry.star === star));
            confirmed &&= rms <= Math.min(radius * 0.44, extent * 0.010) &&
              (support.length >= 2 || matches.every(({ star }) => star.index < 15));
          } else {
            confirmed &&= rms <= extent * 0.016;
          }
          if (!confirmed && rms > Math.min(radius * 0.42, extent * 0.013)) continue;
          registerFit(matchesByKey, { matches, primaryCount: matches.length, rms, radius, confirmed });
        }
      }
    }
  }

  return bestFit(matchesByKey);
}

function triangleGeometry(matches, reference, mirror) {
  const pose = refinePose(matches, reference, mirror);
  const errors = matches.map(({ index, star }) => {
    const { x, y } = reference[index];
    return (pose.x + pose.a * x - pose.b * mirror * y - star.x) ** 2 +
      (pose.y + pose.b * x + pose.a * mirror * y - star.y) ** 2;
  });
  return { pose, rms: Math.sqrt(errors.reduce((sum, error) => sum + error, 0) / matches.length) };
}

function refineTriangle(initial, projector, observed, mirror) {
  let solution = initial;
  let step = 0.25;
  // Vary the optical axis after fitting roll and scale. A triangle alone is
  // insufficient evidence, so the surrounding stars are left out of this fit.
  for (let iteration = 0; iteration < 14; iteration++) {
    const { across, up } = solution;
    const trials = [[across + step, up], [across - step, up], [across, up + step], [across, up - step]];
    let improved = false;
    for (const [x, y] of trials) {
      if (Math.hypot(x, y) > 1.7) continue;
      const reference = projector(x, y);
      const candidate = triangleGeometry(observed, reference, mirror);
      if (candidate.rms >= solution.rms) continue;
      solution = { ...candidate, across: x, up: y, reference };
      improved = true;
    }
    if (!improved) step *= 0.56;
  }
  return solution;
}

function summerMatch(pattern, stars, search, width, height) {
  const strongest = stars.slice(0, 8);
  const proposals = [];
  const minimumSpan = Math.min(width, height) * 0.28;
  for (const vega of strongest) {
    for (const altair of strongest) {
      if (vega === altair) continue;
      const span = Math.hypot(altair.x - vega.x, altair.y - vega.y);
      if (span < minimumSpan) continue;
      for (const deneb of strongest) {
        if (deneb === vega || deneb === altair) continue;
        const observed = [vega, altair, deneb].map((star, index) => ({ star, index }));
        for (const mirror of [1, -1]) {
          let closest;
          for (const view of pattern.views) {
            const fit = triangleGeometry(observed, view.reference, mirror);
            if (!closest || fit.rms < closest.rms) closest = { ...view, ...fit };
          }
          if (closest.rms > Math.max(3, span * 0.025)) continue;
          proposals.push({ observed, mirror, span, closest, rank: vega.index + altair.index + deneb.index });
        }
      }
    }
  }
  proposals.sort((a, b) => a.closest.rms + a.rank * 0.12 - b.closest.rms - b.rank * 0.12);
  const fits = new Map();
  for (const { observed, mirror, span, closest, rank } of proposals.slice(0, 16)) {
    const fitted = refineTriangle(closest, pattern.projector, observed, mirror);
    if (fitted.rms > Math.max(0.65, span * 0.006)) continue;
    const radius = Math.max(2, Math.min(7, span * 0.020));
    const matches = assignStars(search, fitted.reference, fitted.pose, radius);
    if (!observed.every(({ index, star }) => matches.some((match) => match.index === index && match.star === star))) continue;
    const support = matches.slice(3);
    const inTwoRegions = new Set(support.map(({ index }) => index < 7 ? "cygnus" : index < 9 ? "aquila" : "lyra")).size >= 2;
    const rms = Math.sqrt(matches.reduce((sum, match) => sum + match.error, 0) / matches.length);
    const confirmed = support.length >= 3 && inTwoRegions && rms < radius * 0.57 && rank === 3;
    if (!confirmed && (rank > 10 || (support.length < 2 && rank > 6))) continue;
    registerFit(fits, { matches, primaryCount: 3, rms, radius, confirmed });
  }
  return bestFit(fits);
}

function photoFits(imageData, supported) {
  const empty = { status: "none", patterns: [], stars: [] };
  const { width, height, data } = imageData ?? {};
  const longest = Math.max(width, height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || Math.min(width, height) < 96 ||
      longest > maxSide || data?.length !== width * height * 4) return empty;
  const sizes = [longest, ...[480, 320, 280].filter((size) => size < longest * 0.94)];
  const fitsById = new Map();
  // A smaller view reduces the influence of the halos in long-exposure images.
  for (const size of sizes) {
    const image = size === longest ? imageData : reduceImage(imageData, size);
    const stars = findStars(image);
    if (stars.length < 3) continue;
    const pairs = brightPairs(stars);
    const search = starSearch(stars, image.width, image.height);
    for (const pattern of supported) {
      const previous = fitsById.get(pattern.id);
      if (previous?.fit.confirmed) continue;
      const fit = pattern.id === "summer"
        ? summerMatch(pattern, stars, search, image.width, image.height)
        : geometryMatch(pattern, pairs, search, image.width, image.height);
      if (!fit || (!fit.confirmed && previous && previous.fit.quality >= fit.quality)) continue;
      fitsById.set(pattern.id, { fit, pattern, width: image.width, height: image.height });
    }
  }

  if (!fitsById.size) return empty;
  const confirmed = [...fitsById.values()].filter(({ fit }) => fit.confirmed).sort((a, b) => {
    const evidence = ({ fit, pattern }) => fit.quality - pattern.primary * 0.45;
    return evidence(b) - evidence(a);
  });
  const output = ({ fit, pattern, width, height }) => ({
    id: pattern.id, name: pattern.name, matchedCount: fit.matches.length,
    stars: fit.confirmed ? fit.matches.filter(({ index }) => index < pattern.primary).map(({ index, star }) => {
      const marker = pattern.views[0].reference[index];
      return { id: marker.hip, name: marker.name, x: star.x / width, y: star.y / height };
    }) : [],
  });
  if (!confirmed.length) {
    const candidates = [...fitsById.values()].sort((a, b) => b.fit.quality - a.fit.quality);
    return { status: "candidates", patterns: candidates.map(output), stars: [] };
  }
  const recognized = output(confirmed[0]);
  return { status: "matched", patterns: [recognized], stars: recognized.stars };
}

export function matchSkyPhoto(imageData) {
  return photoFits(imageData, templates);
}

export function matchOrionPhoto(imageData) {
  const result = photoFits(imageData, templates.slice(0, 1));
  return result.status === "matched" ? result.patterns[0] : null;
}
