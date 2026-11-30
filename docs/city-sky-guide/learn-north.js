import { cities } from "./data/cities.js";
import { direction, formatHour, instant, makeSky, starAt } from "./sky.js";
import { clamp, radians, world, wrap } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { drawSky } from "./sky-view.js";
import { setupLook } from "./look-controls.js";

const date = "2026-03-21";
const exampleTime = 21 * 60;
const polaris = 11767;
const merak = 53910;
const dubhe = 54061;
const gacrux = 61084;
const acrux = 60718;
const singapore = { id: "singapore", name: "新加坡", lat: 1.28967, lon: 103.85007 };
const examples = [cities.find(({ id }) => id === "beijing"), singapore,
  cities.find(({ id }) => id === "sydney")];

const methods = {
  north: "找北斗斗口的天璇和天枢。由天璇经过天枢，把方向延长约五倍两星间距，找北极星。面向它在地平线上的投影，就是大致的真北。",
  equator: "靠近赤道时，南北天极都贴近各自的地平线。北极星即使在地平线上方也很低。若天色、雾霾或建筑让它难以辨认，用地图或按当地磁偏角校正指南针来核对。",
  south: "沿南十字长轴从十字架一经过十字架二，再延长约四倍半长轴，找南天极附近。由那里垂直落到地平线，先得到南方。转身一百八十度，就是北方。",
};

function skyPole(place) {
  return place.lat < 0
    ? { az: 180, alt: -place.lat, name: "南天极", dir: "南" }
    : { az: 0, alt: place.lat, name: "北天极", dir: "北" };
}

function viewTowardPole(pole, star) {
  const offset = star ? wrap(star.az - pole.az + 180) - 180 : 0;
  const highPoint = Math.max(pole.alt, star?.alt ?? 0);
  return { az: wrap(pole.az + offset * 0.37), alt: clamp(highPoint * 0.5, 11, 57), fov: 80 };
}

function crossExtension(top, bottom) {
  const from = world(top.az, top.alt);
  const start = world(bottom.az, bottom.alt);
  const cosine = clamp(start.reduce((sum, n, i) => sum + n * from[i], 0), -1, 1);
  const separation = Math.acos(cosine);
  const sine = Math.sin(separation);
  const along = start.map((n, i) => (n * cosine - from[i]) / sine);
  const points = Array.from({ length: 25 }, (_, i) => {
    const distance = separation * 4.5 * i / 24;
    return start.map((n, axis) => n * Math.cos(distance) + along[axis] * Math.sin(distance));
  });
  return points;
}

function skyState(place, minutes) {
  const time = instant(date, minutes);
  const sky = makeSky(time, place);
  const pole = skyPole(place);
  const south = pole.dir === "南";
  if (south) {
    const top = sky.byId.get(gacrux);
    const bottom = sky.byId.get(acrux);
    if (top) top.name = "十字架一";
    if (bottom) bottom.name = "十字架二";
  }
  const visiblePattern = (south ? [gacrux, acrux] : [merak, dubhe, polaris])
    .every((id) => sky.byId.has(id));
  const layers = {
    horizon: pole.az,
    horizonLabel: false,
    altitudeArc: { az: pole.az, degrees: pole.alt },
    patternColor: "#abc6e5ab",
    patterns: [south ? "crux" : "dipper"],
    labels: south ? [gacrux, acrux] : [merak, dubhe, polaris],
  };
  if (visiblePattern) {
    if (south) sky.constellationRings = [crossExtension(sky.byId.get(gacrux), sky.byId.get(acrux))];
    else layers.pointer = [dubhe, polaris];
  }
  return {
    sky,
    pole,
    layers,
    visiblePattern,
    camera: viewTowardPole(pole, sky.byId.get(south ? gacrux : merak)),
    selected: south ? null : polaris,
  };
}

export function renderNorthLesson(host, { city } = {}) {
  const places = [...examples];
  if (city?.id && Number.isFinite(city.lat) && Number.isFinite(city.lon) &&
      !places.some((place) => place.id === city.id)) places.push(city);
  let place = places.find(({ id }) => id === city?.id) ?? examples[0];
  let minutes = exampleTime;
  let scene = skyState(place, minutes);
  const view = { ...scene.camera };

  host.innerHTML = `
    <section class="north-guide" aria-labelledby="north-title">
      <header class="north-heading">
        <h2 id="north-title">在不同地方，怎么用星星找北</h2>
        <p>真北沿地面指向地理北极，北天极是地轴向北伸进天空的方向。先换一座城市，看看这两个概念怎么连起来。</p>
      </header>
      <div class="north-workbench">
        <article class="panel north-observation">
          <div class="north-observation-bar">
            <h3>换个地点看天空</h3>
            <button class="soft-button" type="button" id="north-snap">回到辨向视角</button>
          </div>
          <div class="north-city-picks" id="north-city-picks" role="group" aria-label="选择观测城市"></div>
          <div class="north-sky-stage" id="north-sky-stage">
            <canvas aria-hidden="true"></canvas>
            <canvas id="north-sky" tabindex="0" aria-label="三维星空，可拖动或用方向键环视，双指或加减键缩放" aria-describedby="north-sky-note"></canvas>
            <p class="north-stage-reading" id="north-bearing"></p>
          </div>
          <p class="fine north-sky-note" id="north-sky-note"></p>
          <div class="north-clock">
            <label for="north-clock">对照时刻</label>
            <output id="north-time" for="north-clock"></output>
            <input id="north-clock" type="range" min="0" max="1430" step="10" value="${exampleTime}">
          </div>
          <p class="north-method" id="north-method"></p>
        </article>
        <aside class="panel north-comparison" aria-labelledby="north-compare-title">
          <h3 id="north-compare-title">同一时刻，不同地平线</h3>
          <p>可见天极的高度等于纬度的绝对值。北极星稍稍偏离北天极，因此它的高度和纬度也略有差异。</p>
          <table id="north-compare">
            <caption>城市纬度与天体的地平高度</caption>
            <thead><tr><th scope="col">城市</th><th scope="col">纬度</th><th scope="col">地平线上方的天极</th><th scope="col">北极星</th></tr></thead>
            <tbody></tbody>
          </table>
          <p class="fine">负高度表示在地平线下。纬度决定天极高低，经度和时刻会改变北斗、南十字等星群的位置。全表用北京时间对照同一瞬间。</p>
        </aside>
      </div>
      <details class="panel north-sources">
        <summary>辨向方法和坐标来源</summary>
        <ul>
          <li><a href="https://science.nasa.gov/solar-system/skywatching/what-is-the-north-star-and-how-do-you-find-it/" target="_blank" rel="noreferrer">NASA · 北极星与北斗的两颗指针星</a></li>
          <li><a href="https://library.dbca.wa.gov.au/Journals/080575/080575-2008.pdf#page=120" target="_blank" rel="noreferrer">珀斯天文台《2008 年天文年历》· 从南十字找南天极</a></li>
          <li><a href="https://aa.usno.navy.mil/faq/alt_az" target="_blank" rel="noreferrer">美国海军天文台 · 地平方位和高度的定义与计算</a></li>
          <li><a href="https://www.geonames.org/1880252/singapore.html" target="_blank" rel="noreferrer">GeoNames · 城市坐标示例</a></li>
        </ul>
      </details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const stage = find("#north-sky-stage");
  const canvas = find("#north-sky");
  const time = find("#north-clock");
  const readout = find("#north-bearing");
  const buttons = places.map((option) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "soft-button";
    button.dataset.northCity = option.id;
    button.textContent = option.name;
    button.addEventListener("click", () => {
      if (place.id === option.id) return;
      place = option;
      update(true);
    });
    find("#north-city-picks").append(button);
    return button;
  });
  const rows = places.map((item) => {
    const row = find("#north-compare tbody").insertRow();
    const title = document.createElement("th");
    title.scope = "row";
    title.textContent = item.name;
    row.append(title);
    const pole = skyPole(item);
    row.insertCell().textContent = Math.abs(item.lat).toFixed(1) + "°" + (item.lat < 0 ? "S" : "N");
    row.insertCell().textContent = pole.alt ? `${pole.name} ${pole.alt.toFixed(1)}°` : "南北天极 0°";
    return { item, row, reading: row.insertCell() };
  });

  const backdrop = createBackdrop(stage.firstElementChild, paint);
  const nothing = () => {};
  const look = setupLook(canvas, view, paint, nothing, nothing, nothing);

  function paint() {
    if (!stage.isConnected) return;
    drawSky(canvas, scene.sky, scene.selected, scene.layers, view, backdrop);
    const az = Math.round(view.az) % 360;
    const tilt = view.alt < 0 ? "俯角" : "仰角";
    const phrase = `${direction(view.az)} ${az}° · ${tilt} ${Math.round(Math.abs(view.alt))}°`;
    if (readout.textContent !== phrase) readout.textContent = phrase;
  }

  function renderText() {
    const at = instant(date, minutes);
    for (const { item, row, reading } of rows) {
      const { alt } = starAt(polaris, at, item);
      reading.textContent = `${alt.toFixed(1)}°${alt < 0 ? "（地平线下）" : ""}`;
      row.classList.toggle("is-current", item.id === place.id);
    }
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.northCity === place.id));
    const timeLabel = `${date} ${formatHour(minutes)} 北京时间`;
    find("#north-time").textContent = timeLabel;
    time.setAttribute("aria-valuetext", timeLabel);
    const method = Math.abs(place.lat) < 8 ? "equator" : place.lat < 0 ? "south" : "north";
    find("#north-method").textContent = methods[method];
    const pattern = place.lat < 0 ? "南十字长轴的两颗星" : "北斗指针星及北极星";
    const geometry = scene.visiblePattern ? `${pattern}都在几何地平线上方。` : `此刻${pattern}未全升到地平线上方。`;
    const light = scene.sky.sunAlt > -12 ? "此刻天色较亮。" : "实际能见度还受云、灯光和遮挡影响。";
    const pole = scene.pole.alt > 0
      ? `金色竖线标出${scene.pole.name}在${scene.pole.dir}方地平线以上的高度。`
      : "南北天极都在各自的地平线上。";
    find("#north-sky-note").textContent = `${place.name} · ${pole}${geometry}${light}`;
  }

  function update(center) {
    scene = skyState(place, minutes);
    renderText();
    if (center) look.aim(scene.camera);
    paint();
  }

  time.addEventListener("input", () => {
    minutes = Number(time.value);
    update(false);
  });
  find("#north-snap").addEventListener("click", () => look.aim(scene.camera));
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  renderText();
  paint();

  return () => {
    resize.disconnect();
    look.stop();
  };
}
