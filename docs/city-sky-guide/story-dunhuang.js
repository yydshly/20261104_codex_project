import { cities } from "./data/cities.js";
import { dunhuangArchive } from "./data/dunhuang-archive.js";
import { dunhuangGuide } from "./data/dunhuang-tale.js";
import { patterns } from "./data/stars.js";
import { setupLook } from "./look-controls.js";
import { clamp, frame, radians, world, wrap } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { direction, formatHour, instant, localNow, makeSky } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createVoicePlayer } from "./voice-controls.js";

const beijing = cities.find(({ id }) => id === "beijing");
const example = { day: "2026-03-21", minutes: 21 * 60 };
const polaris = 11767;
const merak = 53910;
const dubhe = 54061;
const pointers = [merak, dubhe, polaris];
const dipperIds = [...new Set(patterns.find(({ id }) => id === "dipper").edges.flat())];
const stages = ["archive", "highlight", "compare", "sky", "pointer", "practice", "finish"];
export const dunhuangRoute = "learn/stories/dunhuang";
export const dipperSkyRoute = "sky/dipper";

export function dipperView(sky, width, height, includeNorth = true) {
  const points = dipperIds.map((id) => sky.byId.get(id)).filter(Boolean);
  const pole = includeNorth && sky.byId.get(polaris);
  if (pole) points.push(pole);
  if (!points.length) return { az: 0, alt: 15, fov: 80 };
  const vectors = points.map(({ az, alt }) => world(az, alt));
  const [east, north, up] = vectors.reduce((total, point) =>
    total.map((value, axis) => value + point[axis]), [0, 0, 0]);
  const pose = {
    az: wrap(Math.atan2(east, north) / radians),
    alt: (pole ? Math.max(...points.map(({ alt }) => alt)) / 2 : Math.atan2(up, Math.hypot(east, north)) / radians),
    fov: 67,
  };
  if (!width || !height) return pose;
  const projection = frame({ ...pose, fov: 90 }, width, height);
  if (pole) vectors.push(world(0, 0));
  const zoom = Math.max(0, ...vectors.map((v) => {
    const point = projection.project(v);
    if (!point) return Infinity;
    const [x, y] = point;
    return Math.max(Math.abs(x - width / 2) / (width * 0.40), Math.abs(y - height / 2) / (height * 0.38));
  }));
  pose.fov = clamp(2 * Math.atan(zoom) / radians, includeNorth ? 45 : 38, 100);
  return pose;
}

export function dipperLayers(sky) {
  return {
    patterns: ["dipper"], labels: pointers, names: false, patternColor: "#9fcaece0",
    labelsBelow: [merak],
    pointer: pointers.every((id) => sky.byId.has(id)) ? [dubhe, polaris] : null,
    horizon: sky.byId.has(polaris) ? 0 : undefined,
  };
}

export function dipperTonight(city) {
  const clock = { day: localNow().day, minutes: 21 * 60 };
  const sky = makeSky(instant(clock.day, clock.minutes), city);
  return { ...clock, ...dipperPosition(sky), sunAlt: sky.sunAlt };
}

export function dipperPosition(sky) {
  const visible = dipperIds.filter((id) => sky.byId.has(id));
  const pole = sky.byId.get(polaris);
  return { visible, pole, target: visible.includes(dubhe) ? dubhe : visible[0] ?? pole?.id ?? dubhe };
}

function progress(now, start, finish) {
  const t = clamp((now - start) / (finish - start), 0, 1);
  return t * t * (3 - 2 * t);
}

export function renderDunhuangStory(host, { city, onLocate }) {
  const { box, points, width, height, file, source, imageSource, research, license, licenseUrl, credit } = dunhuangArchive;
  const tonight = dipperTonight(city);
  host.innerHTML = `
    <section class="dunhuang-guide story-guide" aria-labelledby="dunhuang-title">
      <header>
        <a class="galaxy-back" href="#learn/stories">← 星空故事</a>
        <h2 id="dunhuang-title" tabindex="-1">${dunhuangGuide.title}</h2>
      </header>
      <div class="dunhuang-stage" data-step="archive">
        <figure class="dunhuang-original">
          <div class="dunhuang-plate-frame">
            <div class="dunhuang-plate" style="--plate-ratio:${width / height}">
              <img src="./assets/${file}" width="${width}" height="${height}" alt="敦煌星图原卷中的北天极图，画有多个星官和星点。">
              <div class="dunhuang-marks" hidden>
                <span class="dunhuang-pin" style="left:${box.x * 100}%;top:${box.y * 100}%;width:${box.width * 100}%;height:${box.height * 100}%"><span>北斗</span></span>
                ${points.map(([x, y]) => `<span class="dunhuang-point" style="left:${x * 100}%;top:${y * 100}%" aria-hidden="true"></span>`).join("")}
              </div>
            </div>
          </div>
          <figcaption>敦煌星图原件 · 北天极图</figcaption>
        </figure>
        <figure class="dunhuang-modern" hidden>
          <div class="dunhuang-night">
            <canvas aria-hidden="true"></canvas>
            <canvas id="dunhuang-sky" role="img" aria-label="现代星图中的北斗"></canvas>
            <span class="dunhuang-modern-label">北斗</span><span class="dunhuang-bearing"></span>
          </div>
          <figcaption>现代星图 · 北京示例 · ${example.day} ${formatHour(example.minutes)}（北京时间）</figcaption>
        </figure>
      </div>
      <p class="dunhuang-note"></p>
      <p class="dunhuang-beat"></p>
      <div class="actions dunhuang-voice-actions">
        <button class="gold-button dunhuang-play" type="button">开始讲解</button>
        <button class="soft-button dunhuang-reset" type="button" hidden>回到北斗</button>
        <progress max="${dunhuangGuide.cues.end}" value="0" aria-label="讲解进度"></progress>
        <p class="fine dunhuang-status" role="status"></p>
      </div>
      <section class="panel dunhuang-local" aria-labelledby="dunhuang-local-title">
        <div>
          <h3 id="dunhuang-local-title"></h3>
          <p class="dunhuang-local-reading"></p>
          <p class="fine">星位以几何地平线为准。云层、灯光和遮挡会影响实际能见度。</p>
        </div>
        <div class="actions">
          <a class="gold-button dunhuang-locate" href="#${dipperSkyRoute}">去观星台找北斗</a>
          <a class="soft-button" href="#learn/north">对照不同地点的辨向方法</a>
        </div>
      </section>
      <details class="dunhuang-references">
        <summary>讲稿和原始资料</summary>
        <p>${dunhuangGuide.narration}</p>
        <p>${credit}</p>
        <ul>
          <li><a href="${source}" target="_blank" rel="noreferrer">敦煌星图馆藏原件 ↗</a> · <a href="${imageSource}" target="_blank" rel="noreferrer">北天极图扫描 ↗</a> · <a href="${licenseUrl}" target="_blank" rel="noreferrer">${license} ↗</a></li>
          <li><a href="${research}" target="_blank" rel="noreferrer">敦煌星图研究论文 ↗</a></li>
          <li><a href="https://science.nasa.gov/solar-system/skywatching/what-is-the-north-star-and-how-do-you-find-it/" target="_blank" rel="noreferrer">NASA · 用北斗找到北极星 ↗</a></li>
        </ul>
      </details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const stage = find(".dunhuang-stage");
  const original = find(".dunhuang-original");
  const modern = find(".dunhuang-modern");
  const marks = find(".dunhuang-marks");
  const canvas = find("#dunhuang-sky");
  const play = find(".dunhuang-play");
  const reset = find(".dunhuang-reset");
  const note = find(".dunhuang-note");
  const beat = find(".dunhuang-beat");
  const meter = find("progress");
  const status = find(".dunhuang-status");
  const bearing = find(".dunhuang-bearing");
  const sky = makeSky(instant(example.day, example.minutes), beijing);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const view = dipperView(sky, 0, 0, false);
  const guideLayers = dipperLayers(sky);
  let layers = { ...guideLayers };
  let highlighted = null;
  let detached = false;
  let exploring = false;
  let lastStep;
  let animation = 0;
  let current = 0;
  let lastPaint = 0;
  let framing;
  const backdrop = createBackdrop(find(".dunhuang-night canvas"), paint);
  const look = setupLook(canvas, view, paint, () => {}, () => {}, takeView);
  const player = createVoicePlayer({ onChange: renderPlayback });

  find("#dunhuang-local-title").textContent = `${city.name} · ${tonight.day} ${formatHour(tonight.minutes)}（北京时间）`;
  const north = tonight.pole ? `北极星仰角 ${tonight.pole.alt.toFixed(1)}°。` : "北极星在地平线下。";
  const count = tonight.visible.length;
  find(".dunhuang-local-reading").textContent = `北斗七星有 ${count} 颗在地平线上方。${north}${tonight.sunAlt > -12 ? "这个时刻天色仍亮。" : ""}`;
  find(".dunhuang-locate").addEventListener("click", (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    onLocate(tonight);
  });

  function paint() {
    if (modern.hidden || !canvas.isConnected) return;
    drawSky(canvas, sky, highlighted, layers, view, backdrop);
    const altitude = Math.round(Math.abs(view.alt));
    const line = `${direction(view.az)} ${Math.round(view.az) % 360}° · ${view.alt < 0 ? "俯角" : "仰角"} ${altitude}°`;
    if (bearing.textContent !== line) bearing.textContent = line;
  }

  function takeView() {
    if (detached) return;
    detached = true;
    if (player.getState().state === "playing") {
      exploring = true;
      player.pause();
    }
  }

  function drawScene(now) {
    current = now;
    const c = dunhuangGuide.cues;
    const step = stages.findLast((name) => now >= c[name]) ?? "archive";
    if (step !== lastStep) {
      lastStep = stage.dataset.step = step;
      original.hidden = now >= c.sky;
      marks.hidden = now < c.highlight;
      modern.hidden = now < c.compare;
      reset.hidden = modern.hidden;
      if (modern.hidden) canvas.removeAttribute("tabindex");
      else canvas.tabIndex = 0;
      canvas.setAttribute("aria-label", now >= c.pointer
        ? "现代星空，北斗星线延伸到北极星。可以拖动或用方向键环视。"
        : "现代星空中的北斗，可以拖动或用方向键环视。");
      note.textContent = {
        archive: "原卷的北天极图是手绘图，点「开始讲解」寻找北斗。",
        highlight: "圈内是研究者辨认出的北斗星群。",
        compare: "先辨认勺身和斗柄。古图和现代星图的画法、方向与比例有差异。",
        sky: "沿旁白从斗形找到斗口的天璇和天枢。",
        pointer: "虚线从天枢延伸到北极星附近，地平线上的北方在它下方。",
        practice: "拖动星图，或按方向键环视。点「回到北斗」可复位。",
        finish: "用下方的城市星位核对今天这组星的位置。",
      }[step];
    }
    meter.value = now;
    const text = dunhuangGuide.beats.findLast(({ start }) => now >= start)?.text ?? "";
    if (beat.textContent !== text) beat.textContent = text;
    if (modern.hidden) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (framing?.w !== w || framing?.h !== h) {
      framing = { w, h, close: dipperView(sky, w, h, false), wide: dipperView(sky, w, h) };
    }
    const { close, wide } = framing;
    const turn = reduced.matches ? Number(now >= c.pointer) : progress(now, c.pointer - 0.4, c.pointer + 2.8);
    if (!detached) {
      view.az = wrap(close.az + (wrap(wide.az - close.az + 180) - 180) * turn);
      view.alt = close.alt + (wide.alt - close.alt) * turn;
      view.fov = close.fov + (wide.fov - close.fov) * turn;
    }
    highlighted = now >= c.pointer ? polaris : now >= c.sky ? dubhe : null;
    layers = { ...guideLayers, horizon: now >= c.pointer ? 0 : undefined,
      patternProgress: reduced.matches ? 1 : progress(now, c.compare, c.compare + 1.3),
      pointerProgress: reduced.matches ? Number(now >= c.pointer) : progress(now, c.pointer, c.pointer + 4.5),
      labels: now >= c.pointer ? pointers : now >= c.sky ? [merak, dubhe] : [],
      terrain: true,
    };
    paint();
  }

  function tick(now) {
    const snapshot = player.getState();
    if (now - lastPaint >= 32) {
      drawScene(snapshot.currentTime);
      lastPaint = now;
    }
    if (snapshot.state === "playing") animation = requestAnimationFrame(tick);
  }

  function renderPlayback(snapshot) {
    cancelAnimationFrame(animation);
    play.textContent = ({ loading: "暂停讲解", playing: "暂停讲解", paused: "继续讲解",
      error: "重试语音", ended: "重看讲解" })[snapshot.state] ?? "开始讲解";
    status.textContent = snapshot.state === "error" ? "语音暂未播放。可以重试或打开讲稿。"
      : exploring && snapshot.state === "paused" ? "已暂停。可以自由环视，点「继续讲解」接着听。"
        : snapshot.state === "ended" ? "讲解已完成。可以打开你的城市星图。" : "";
    drawScene(snapshot.currentTime);
    if (snapshot.state === "playing") animation = requestAnimationFrame(tick);
  }

  function start() {
    detached = exploring = false;
    look.stop();
    player.play(dunhuangGuide);
  }

  play.onclick = () => {
    const { state } = player.getState();
    if (state === "loading" || state === "playing") player.pause();
    else if (state === "paused" || state === "error") {
      exploring = false;
      player.resume();
    } else start();
  };
  reset.onclick = () => {
    detached = false;
    look.stop();
    drawScene(current);
  };
  const resize = new ResizeObserver(() => drawScene(current));
  resize.observe(canvas);
  drawScene(0);
  return {
    start,
    dispose() {
      player.dispose();
      resize.disconnect();
      cancelAnimationFrame(animation);
      look.stop();
    },
  };
}
