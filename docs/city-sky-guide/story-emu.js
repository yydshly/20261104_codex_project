import { cities } from "./data/cities.js";
import { emuStoryArchive } from "./data/emu-story-archive.js";
import { emuStoryGuide } from "./data/emu-story-tale.js";
import { setupLook } from "./look-controls.js";
import { clamp, frame, radians, world, wrap } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { direction, equatorialView, formatHour, instant, makeSky, starAt } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createVoicePlayer } from "./voice-controls.js";

export const emuStoryRoute = "learn/stories/sky-emu-guide";
const sydney = cities.find(({ id }) => id === "sydney");
const beijing = cities.find(({ id }) => id === "beijing");
const example = { day: "2026-07-10", minutes: 1140, city: sydney };
const compareSettings = { ...example, city: beijing };
const gacrux = 61084;
const acrux = 60718;
const antares = 80763;
// C99 reference position from the IGN atlas. The cloud extends several degrees.
const coal = { ra: 15 * (12 + 51 / 60 + 34.7 / 3600), dec: -(62 + 38 / 60 + 28 / 3600) };
const coordinateSource = "https://astronomia.ign.es/rknowsys-theme/images/webAstro/paginas/publicaciones/atlas-celestes/Atlas_celeste_2026_Peninsula-Baleares_version_nocturna.pdf";
const cityTime = new Intl.DateTimeFormat("zh-CN", {
  month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "Australia/Sydney",
});
const { cues, beats } = emuStoryGuide;
const steps = [
  ["cross", "先找南十字", "先用长轴两端的十字架一和十字架二定位，再看它旁边的银河。"],
  ["dark", "看煤袋暗星云", "暗云挡在一部分恒星前面，亮的银河衬出暗斑。实拍提供了暗区和亮星的对照。"],
  ["story", "听鸸鹋故事", "在一些 Kamilaroi 和 Euahlayi 传承里，从煤袋一带沿银河暗带，可认出鸸鹋的头和身体。"],
  ["compare", "悉尼与北京", "时间保持相同。比较两地的星位与白昼条件，再想想为什么要寻找暗天空。"],
  ["practice", "自己找一找", "可以换地点和时间。先定位亮星，再切到暗带，试着找煤袋附近的黑斑。"],
];
const sourceLink = (url, label) => `<a href="${url}" target="_blank" rel="noreferrer">${label} ↗</a>`;
const archive = emuStoryArchive;

function getObservation(settings) {
  const time = instant(settings.day, settings.minutes);
  return {
    ...settings, time, sky: makeSky(time, settings.city),
    cloud: equatorialView(coal.ra, coal.dec, time, settings.city),
    northEnd: starAt(gacrux, time, settings.city),
    southEnd: starAt(acrux, time, settings.city),
    eastEnd: starAt(antares, time, settings.city),
  };
}

function clockText(observation) {
  const standard = `${observation.day} ${formatHour(observation.minutes)}（北京时间）`;
  return observation.city.id === "sydney" ? `悉尼当地 ${cityTime.format(observation.time)} · ${standard}` : `北京 · ${standard}`;
}

function heightLine(obs) {
  const altitude = (value) => value >= 0 ? `地平线上 ${value.toFixed(1)}°` : `地平线下 ${Math.abs(value).toFixed(1)}°`;
  return `煤袋参考点 ${altitude(obs.cloud.alt)} · 十字架一 ${obs.northEnd.alt.toFixed(1)}° · 十字架二 ${obs.southEnd.alt.toFixed(1)}° · 太阳高度 ${obs.sky.sunAlt.toFixed(1)}°`;
}

function poseFor(obs, focus) {
  if (focus === "route" && obs.cloud.alt > 0 && obs.eastEnd.alt > 0) {
    const towardsScorpius = world(obs.eastEnd.az, obs.eastEnd.alt);
    const [e, n, u] = world(obs.cloud.az, obs.cloud.alt).map((value, i) => value + towardsScorpius[i]);
    return { az: wrap(Math.atan2(e, n) / radians), alt: Math.atan2(u, Math.hypot(e, n)) / radians, fov: 83 };
  }
  if (focus === "compare") {
    return { az: wrap(obs.cloud.az + 3), alt: clamp(obs.cloud.alt * 0.60, 9, 44), fov: 68 };
  }
  const position = focus === "cross" ? obs.southEnd : obs.cloud;
  const az = position.az;
  const alt = position.alt;
  const close = focus === "dark" && alt > 11;
  return { az: wrap(az + (close ? 0 : 4)), alt: clamp(alt - (close ? 0 : 8), 7, 72), fov: close ? 31 : 64 };
}

const field = (label) => `<div class="emu-field">
  <canvas aria-hidden="true"></canvas><canvas class="emu-chart" tabindex="0" aria-label="${label}，可拖动或用方向键环视"></canvas>
  <span class="emu-cloud" hidden><span>煤袋暗星云</span></span><span class="emu-bearing"></span>
</div>`;

function createChart(figure, onInteract) {
  const [background, canvas] = figure.querySelectorAll("canvas");
  const tag = figure.querySelector(".emu-bearing");
  const spot = figure.querySelector(".emu-cloud");
  const view = { az: 210, alt: 37, fov: 64 };
  let observation;
  let emphasis;
  const backdrop = createBackdrop(background, paint);
  const look = setupLook(canvas, view, paint, () => {}, () => {}, onInteract);
  function paint() {
    if (!observation || !canvas.clientWidth || !canvas.isConnected) return;
    const crossMode = emphasis === "cross";
    drawSky(canvas, observation.sky, crossMode ? acrux : emphasis === "route" ? antares : null, {
      terrain: false, patterns: crossMode ? ["crux"] : [],
      labels: crossMode ? [gacrux, acrux] : emphasis === "route" ? [antares] : [],
      horizon: view.alt < 37 ? view.az : undefined, names: false,
    }, view, backdrop);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const point = !crossMode && observation.cloud.alt >= 0
      ? frame(view, w, h).project(world(observation.cloud.az, observation.cloud.alt))
      : null;
    spot.hidden = !point || point[0] < 16 || point[0] > w - 16 || point[1] < 17 || point[1] > h - 23;
    if (!spot.hidden) {
      spot.style.left = `${point[0]}px`;
      spot.style.top = `${point[1]}px`;
      spot.classList.toggle("emu-cloud-left", point[0] > w * 0.62);
    }
    tag.textContent = `${direction(view.az)} ${Math.round(view.az) % 360}° · ${view.alt >= 0 ? "仰角" : "俯角"} ${Math.abs(Math.round(view.alt))}°`;
  }
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    show(next, mode, instant, motion, initialPose) {
      observation = next;
      emphasis = mode;
      const target = initialPose ?? poseFor(next, mode);
      if (instant) { Object.assign(view, target); paint(); }
      else look.aim({ ...target, duration: motion }, true);
    },
    stop: look.stop,
    dispose() { look.stop(); resize.disconnect(); },
  };
}

function segment(photo, aId, bId) {
  const a = photo.marks.find(({ id }) => id === aId);
  const b = photo.marks.find(({ id }) => id === bId);
  if (!a || !b) return "";
  const dx = (b.x - a.x) * photo.width;
  const dy = (b.y - a.y) * photo.height;
  return `<span aria-hidden="true" class="emu-photo-line" style="left:${a.x * 100}%;top:${a.y * 100}%;width:${Math.hypot(dx,dy) / photo.width * 100}%;transform:rotate(${Math.atan2(dy,dx)}rad)"></span>`;
}

function photoFigure(photo, kind) {
  return `<figure class="emu-photo" data-emu-photo="${kind}" hidden>
    <div class="emu-photo-stage">
      <div class="emu-photo-frame" style="--emu-photo-ratio:${photo.width / photo.height}">
        <img src="./assets/${photo.file}" width="${photo.width}" height="${photo.height}" alt="${photo.alt}">
        <div class="emu-markers" data-layer="stars" hidden>
          ${segment(photo, "gacrux", "acrux")}${segment(photo, "mimosa", "imai")}
          ${photo.marks.filter(({ id }) => id !== "coalsack" && id !== "body").map(photoMark).join("")}
        </div>
        <div class="emu-markers" data-layer="clouds" hidden>
          ${photo.marks.filter(({ id }) => id === "coalsack" || id === "body").map(photoMark).join("")}
        </div>
      </div>
    </div>
    <figcaption>${sourceLink(photo.source, "实拍原图")} · ${photo.credit} · ${sourceLink(photo.licenseUrl, photo.license)}</figcaption>
    <p class="fine">${photo.note}</p>
  </figure>`;
}

function photoMark({ x, y, label, id }) {
  return `<span class="emu-photo-mark" data-mark="${id}" style="left:${x * 100}%;top:${y * 100}%"><span>${label}</span></span>`;
}

export function renderEmuStory(host, { onLocate }) {
  const night = getObservation(example);
  const sameTime = getObservation(compareSettings);
  const compareCard = (obs) => `<figure><h3>${obs.city.name}</h3>
    ${field(obs.city.name + "天空")}<figcaption>${clockText(obs)}</figcaption><p>${heightLine(obs)}</p></figure>`;
  host.innerHTML = `
    <section class="story-guide emu-story" aria-labelledby="emu-title">
      <header>
        <nav class="story-guide-links" aria-label="星空故事入口">
          <a class="galaxy-back" href="#learn/stories/world">← 世界星空故事</a>
          <a class="galaxy-back" href="#learn/stories/sky-emu">鸸鹋故事与资料 →</a>
        </nav>
        <h2 id="emu-title">${emuStoryGuide.title}</h2>
      </header>
      <nav class="story-chapters" aria-label="导览章节">
        ${steps.map(([id, label]) => `<button class="soft-button" type="button" data-emu-step="${id}" aria-current="${id === "cross"}">${label}</button>`).join("")}
      </nav>
      <div class="actions emu-voice">
        <button class="gold-button emu-play" type="button">开始讲解</button>
        <progress max="${cues.end}" value="0" aria-label="讲解进度"></progress>
        <p class="fine emu-status" role="status"></p>
      </div>
      <div class="emu-stage">
        <figure class="emu-main">${field("悉尼 3D 星图")}<figcaption class="emu-clock"></figcaption></figure>
        ${photoFigure(archive, "close")}
        ${archive.wide ? photoFigure(archive.wide, "wide") : ""}
        <section class="emu-compare" aria-label="悉尼与北京同一时刻的 3D 星图" hidden>${compareCard(night)}${compareCard(sameTime)}</section>
      </div>
      <div class="actions emu-photo-actions" hidden aria-label="实拍图标注">
        <button class="soft-button" data-emu-layer="original" type="button" aria-pressed="false">看原图</button>
        <button class="soft-button" data-emu-layer="stars" type="button" aria-pressed="false">参考亮星</button>
        <button class="soft-button" data-emu-layer="clouds" type="button" aria-pressed="true">标出暗区</button>
      </div>
      <p class="emu-note"></p>
      <p class="emu-caption"></p>
      <section class="panel emu-lab" hidden>
        <h3>换个城市找南十字与暗云</h3>
        <div class="emu-inputs">
          <label>观测城市 <select id="emu-city"><option value="sydney">悉尼</option><option value="beijing">北京</option></select></label>
          <label>北京时间 <output id="emu-hours"></output><input id="emu-time" type="range" min="0" max="1439" step="1"></label>
        </div>
        <p class="emu-result" role="status"></p>
        <div class="actions">
          <button class="soft-button" type="button" data-emu-aim="cross" aria-pressed="true">看南十字</button>
          <button class="soft-button" type="button" data-emu-aim="dark" aria-pressed="false">看煤袋</button>
          <button class="soft-button" type="button" data-emu-aim="route" aria-pressed="false">沿暗带朝天蝎看</button>
          <a class="gold-button emu-locate" href="#sky">带这次设置去观星台</a>
        </div>
        <p class="fine">星位按几何地平线计算。辨认银河暗带还需要晴朗、光害少的天空。</p>
      </section>
      <nav class="story-related" aria-label="同一片银河的故事">
        <a class="soft-button" href="#learn/stories/andean-yacana">看看安第斯怎样认银河里的暗形 →</a>
      </nav>
      <details class="emu-sources">
        <summary>讲稿、实拍与出处</summary>
        <p>${emuStoryGuide.narration}</p>
        <p>实拍和模拟使用各自的时刻与取景。煤袋是范围较大的暗云，星图采用一个参考点。照片上的圈帮助认位置，各社区传下的形状与故事各有细节。</p>
        <ul>
          <li>${sourceLink(archive.source, "煤袋与南十字实拍")} · ${sourceLink(coordinateSource, "西班牙国家地理研究所 · C99 参考坐标")}</li>
          ${archive.traditions.map(({ url, label }) => `<li>${sourceLink(url, label)}</li>`).join("")}
        </ul>
      </details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const story = find(".emu-story");
  const main = find(".emu-main");
  const compare = find(".emu-compare");
  const photoControls = find(".emu-photo-actions");
  const photos = [...story.querySelectorAll("[data-emu-photo]")];
  const layerButtons = [...story.querySelectorAll("[data-emu-layer]")];
  const aimButtons = [...story.querySelectorAll("[data-emu-aim]")];
  const stepsButtons = [...story.querySelectorAll("[data-emu-step]")];
  const lab = find(".emu-lab");
  const city = find("#emu-city");
  const time = find("#emu-time");
  const hours = find("#emu-hours");
  const play = find(".emu-play");
  const status = find(".emu-status");
  const note = find(".emu-note");
  const caption = find(".emu-caption");
  const progress = find("progress");
  const clock = find(".emu-clock");
  const readout = find(".emu-result");
  const audio = new Audio();
  const player = createVoicePlayer({ audio, onChange: renderPlayback });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const map = createChart(main, () => {
    manualMap = true;
    pauseForInteraction();
  });
  let compareViews;
  let active;
  let selectedTime = null;
  let lastFrame = 0;
  let frameId = 0;
  let pendingPractice = 0;
  let manualPhoto = false;
  let manualMap = false;
  let photoLayer;
  let practice = night;
  let practiceFocus = "cross";

  function pauseForInteraction() {
    if (["playing", "loading"].includes(player.getState().state)) {
      player.pause();
      status.textContent = "已暂停。你可以自由操作，再继续听。";
    }
  }

  function showPhotoLayer(layer) {
    if (photoLayer === layer) return;
    photoLayer = layer;
    for (const photo of photos) {
      for (const marker of photo.querySelectorAll("[data-layer]")) marker.hidden = marker.dataset.layer !== layer;
    }
    for (const button of layerButtons) button.setAttribute("aria-pressed", String(button.dataset.emuLayer === layer));
  }

  function showPractice(settings, animate = false) {
    practice = getObservation(settings);
    city.value = settings.city.id;
    time.value = settings.minutes;
    hours.textContent = formatHour(settings.minutes);
    time.setAttribute("aria-valuetext", hours.textContent + " 北京时间");
    clock.textContent = clockText(practice);
    const altitude = practice.sky.sunAlt;
    const message = `${altitude >= 0 ? "白昼" : altitude > -18 ? "曙暮光" : "夜空"} · ${heightLine(practice)}`;
    if (readout.textContent !== message) readout.textContent = message;
    aimButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.emuAim === practiceFocus)));
    map.show(practice, practiceFocus, !animate || reduced.matches, 850);
  }

  function render(seconds, immediate = false) {
    const [step, , description] = steps.findLast(([id]) => seconds >= cues[id]) ?? steps[0];
    const usePhoto = step === "dark" || step === "story";
    if (step !== active) {
      if (active === "practice") cancelAnimationFrame(pendingPractice);
      active = step;
      if (story.dataset.step !== step) story.dataset.step = step;
      manualPhoto = false;
      manualMap = false;
      map.stop();
      main.hidden = step === "compare";
      compare.hidden = step !== "compare";
      lab.hidden = step !== "practice";
      photoControls.hidden = !usePhoto;
      for (const photo of photos) photo.hidden = !usePhoto ||
        photo.dataset.emuPhoto !== (step === "story" && archive.wide ? "wide" : "close");
      for (const button of stepsButtons) button.setAttribute("aria-current", String(button.dataset.emuStep === step));
      note.textContent = description;
      layerButtons.find((button) => button.dataset.emuLayer === "stars").hidden = step === "story" && Boolean(archive.wide);
      if (step === "compare") {
        compareViews ??= [...compare.querySelectorAll("figure")].map((figure) => createChart(figure, pauseForInteraction));
        compareViews[0].show(night, "compare", true);
        compareViews[1].show(sameTime, "compare", true);
      } else if (step === "practice") showPractice(practice);
      else {
        const view = step === "story" ? "route" : step;
        clock.textContent = clockText(night);
        const opening = step === "cross" && !immediate && !reduced.matches;
        map.show(night, view, immediate || reduced.matches || step === "cross", 2350,
          opening ? { az: 184, alt: 24, fov: 76 } : undefined);
      }
    }
    if (usePhoto && !manualPhoto) showPhotoLayer(step === "dark" && seconds < beats[2].start ? "stars" : "clouds");
    const text = beats.findLast(({ start }) => seconds >= start)?.text ?? "";
    if (caption.textContent !== text) caption.textContent = text;
    progress.value = seconds;
  }

  function tick(now) {
    if (now - lastFrame >= 32) {
      render(audio.currentTime);
      lastFrame = now;
    }
    if (player.getState().state === "playing") frameId = requestAnimationFrame(tick);
  }

  function renderPlayback(snapshot) {
    cancelAnimationFrame(frameId);
    if (snapshot.state === "playing" && selectedTime !== null) {
      audio.currentTime = selectedTime;
      selectedTime = null;
    }
    play.textContent = ({ loading: "暂停讲解", playing: "暂停讲解", paused: "继续讲解", error: "重试语音", ended: "重看讲解" })[snapshot.state] ?? "开始讲解";
    status.textContent = snapshot.state === "error" ? "语音暂时无法播放，也可以逐章查看画面。" : snapshot.state === "ended"
      ? "讲解已完成，可以换地点继续找星。" : "";
    render(selectedTime ?? audio.currentTime, selectedTime !== null);
    if (snapshot.state === "playing") {
      if (active === "cross" && audio.currentTime < 0.5 && !manualMap && !reduced.matches)
        map.show(night, "cross", false, 2350);
      frameId = requestAnimationFrame(tick);
    }
  }

  function start() {
    selectedTime = null;
    active = null;
    practice = night;
    practiceFocus = "cross";
    player.play(emuStoryGuide);
  }
  play.onclick = () => {
    const { state } = player.getState();
    if (state === "playing" || state === "loading") { map.stop(); player.pause(); }
    else if (selectedTime !== null) player.play(emuStoryGuide);
    else if (state === "paused" || state === "error") player.resume();
    else start();
  };
  for (const button of stepsButtons) button.onclick = () => {
    pauseForInteraction();
    active = null;
    selectedTime = cues[button.dataset.emuStep];
    render(selectedTime, true);
    play.textContent = selectedTime ? "从这里讲解" : "开始讲解";
    status.textContent = "";
  };
  for (const button of layerButtons) button.onclick = () => {
    manualPhoto = true;
    pauseForInteraction();
    showPhotoLayer(button.dataset.emuLayer);
  };
  city.onchange = time.oninput = () => {
    pauseForInteraction();
    cancelAnimationFrame(pendingPractice);
    pendingPractice = requestAnimationFrame(() => showPractice({
      day: example.day, minutes: Number(time.value), city: city.value === "beijing" ? beijing : sydney,
    }));
  };
  for (const button of aimButtons) button.onclick = () => {
    pauseForInteraction();
    practiceFocus = button.dataset.emuAim;
    showPractice(practice, true);
  };
  find(".emu-locate").onclick = (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const { city, day, minutes, southEnd, eastEnd } = practice;
    const target = practiceFocus === "route" && eastEnd.alt >= 0 ? antares : southEnd.alt >= 0 ? acrux : null;
    onLocate({ city, day, minutes }, target);
  };
  render(0, true);
  return { start, dispose() {
    player.dispose();
    cancelAnimationFrame(frameId);
    cancelAnimationFrame(pendingPractice);
    map.dispose();
    compareViews?.forEach((chart) => chart.dispose());
  } };
}
