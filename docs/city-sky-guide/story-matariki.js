import { cities } from "./data/cities.js";
import { matarikiStoryArchive } from "./data/matariki-story-archive.js";
import { matarikiStoryGuide } from "./data/matariki-story-tale.js";
import { setupLook } from "./look-controls.js";
import { clamp, wrap } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { direction, formatHour, instant, makeSky, starAt } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createVoicePlayer } from "./voice-controls.js";

export const matarikiStoryRoute = "learn/stories/matariki-guide";
const beijing = cities.find(({ id }) => id === "beijing");
const wellington = cities.find(({ id }) => id === "wellington");
const alcyone = 17702;
const rigel = 24436;
const wellDawn = { city: wellington, day: "2026-07-10", minutes: 130 };
const sameBeijing = { ...wellDawn, city: beijing };
const beijingWinter = { city: beijing, day: "2026-12-15", minutes: 1260 };
const presets = { dawn: wellDawn, same: sameBeijing, winter: beijingWinter };
const localClock = new Intl.DateTimeFormat("zh-CN", {
  month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "Pacific/Auckland",
});
const { cues, beats } = matarikiStoryGuide;
const steps = [
  ["dawn", "惠灵顿黎明", "面向东北，在地平线上方找一小簇聚在一起的亮点。"],
  ["cluster", "看清昴星团", "先在星图中拉近，再与 ESO 星野实拍对照。肉眼在暗处能分辨其中几颗亮星。"],
  ["tradition", "听毛利新年", "星团在当地冬日清晨重现，为许多部族提供季节线索。部族的传统各有差异。"],
  ["compare", "对照惠灵顿与北京", "用同一个瞬间对照两地。即使看得见同一组星，地平线、朝向以及当地时间也会不同。"],
  ["practice", "自己试一试", "试着把时间拨到日出以后，再切到北京冬夜。先看高度，再看太阳。"],
];
const cultureCues = {
  legend: beats[2].start,
  gathering: beats[3].start,
  puanga: beats[4].start,
};
const calendarSource = "https://www.tepapa.govt.nz/digital-museum/explore-digital-museum/matariki-maori-new-year/dates-for-matariki-public-holiday";
const sourceLink = (url, label) => `<a href="${url}" target="_blank" rel="noreferrer">${label} ↗</a>`;
const { file, width, height, alt, credit, source, license, licenseUrl, note: photoNote, traditions } = matarikiStoryArchive;

function makeObservation(settings) {
  const time = instant(settings.day, settings.minutes);
  return { ...settings, time, sky: makeSky(time, settings.city), cluster: starAt(alcyone, time, settings.city) };
}

function clockText(observation) {
  const text = `${observation.day} ${formatHour(observation.minutes)}（北京时间）`;
  return observation.city.id === "wellington" ? `惠灵顿当地 ${localClock.format(observation.time)} · ${text}` : `北京 · ${text}`;
}

function reading(observation) {
  const { cluster, sky } = observation;
  const state = sky.sunAlt >= 0 ? "白昼" : sky.sunAlt > -18 ? "曙暮光" : "夜空";
  return `昴宿六 ${cluster.alt >= 0 ? `${direction(cluster.az)} ${Math.round(cluster.az) % 360}° · 仰角 ${cluster.alt.toFixed(1)}°`
    : `在地平线下 ${Math.abs(cluster.alt).toFixed(1)}°`}；太阳高度 ${sky.sunAlt.toFixed(1)}°（${state}）。`;
}

function camera(observation, subject = alcyone) {
  const star = subject === alcyone ? observation.cluster : starAt(subject, observation.time, observation.city);
  return { az: wrap(star.az + 4), alt: clamp(star.alt * 0.70 + 2, 8, 70), fov: star.alt > 42 ? 64 : 52 };
}

const field = (label) => `<div class="matariki-field"><canvas aria-hidden="true"></canvas><canvas class="matariki-chart"
  tabindex="0" aria-label="${label}，可拖动或用方向键环视"></canvas><span class="matariki-bearing"></span></div>`;

function createChart(wrapper, takeControl) {
  const [back, canvas] = wrapper.querySelectorAll("canvas");
  const tag = wrapper.querySelector(".matariki-bearing");
  const view = { az: 52, alt: 13, fov: 58 };
  let observation;
  let focus;
  const backdrop = createBackdrop(back, paint);
  const controls = setupLook(canvas, view, paint, () => {}, () => {}, takeControl, { minFov: 5 });
  function paint() {
    if (!observation || !canvas.clientWidth || !canvas.isConnected) return;
    const zoomed = view.fov < 15;
    back.style.opacity = clamp((view.fov - 9) / 13, 0, 1);
    drawSky(canvas, observation.sky, focus, {
      terrain: false, labels: focus ? [focus] : [], focusPulse: !zoomed ? 0.65 : 0,
      horizon: zoomed ? undefined : view.az, names: false,
    }, view, zoomed ? () => {} : backdrop);
    const alt = Math.round(view.alt);
    tag.textContent = zoomed ? `${focus === rigel ? "Puanga 近景" : "昴星团近景"} · 视场 ${Math.round(view.fov)}°`
      : `${direction(view.az)} ${Math.round(view.az) % 360}° · ${alt < 0 ? "俯角" : "仰角"} ${Math.abs(alt)}°`;
  }
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    set(next, pose, target) {
      observation = next;
      focus = target;
      if (pose) Object.assign(view, pose);
      paint();
    },
    aim: controls.aim,
    stop: controls.stop,
    dispose() { controls.stop(); resize.disconnect(); },
  };
}

export function renderMatarikiStory(host, { onLocate }) {
  const dawn = makeObservation(wellDawn);
  const beijingSame = makeObservation(sameBeijing);
  const compareFigure = (observation) => `<figure>
    <h3>${observation.city.name}</h3>
    ${field(observation.city.name + "同一时刻的 3D 星空")}
    <figcaption>${clockText(observation)}</figcaption>
    <p>${reading(observation)}</p></figure>`;

  host.innerHTML = `
    <section class="matariki-story story-guide" aria-labelledby="matariki-title">
      <header>
        <nav class="story-guide-links" aria-label="星空故事入口">
          <a class="galaxy-back" href="#learn/stories/world">← 世界星空故事</a>
          <a class="galaxy-back" href="#learn/stories/matariki">毛利新年原文与资料 →</a>
        </nav>
        <h2 id="matariki-title">${matarikiStoryGuide.title}</h2>
      </header>
      <nav class="story-chapters" aria-label="导览章节">
        ${steps.map(([id, title]) => `<button class="soft-button" type="button" data-matariki-step="${id}" aria-current="${id === "dawn"}">${title}</button>`).join("")}
      </nav>
      <div class="actions matariki-voice">
        <button class="gold-button matariki-play" type="button">开始讲解</button>
        <progress max="${cues.end}" value="0" aria-label="讲解进度"></progress>
        <p class="fine matariki-status" role="status"></p>
      </div>
      <div class="matariki-stage">
        <figure class="matariki-main">${field("昴星团 3D 星图")}<figcaption class="matariki-clock"></figcaption></figure>
        <figure class="matariki-photo" hidden>
          <div class="matariki-photo-frame">
            <img src="./assets/${file}" width="${width}" height="${height}" alt="${alt}">
            <span class="matariki-photo-mark"><span>昴星团 M45</span></span>
          </div>
          <figcaption>${sourceLink(source, "ESO 昴星团实拍")} · ${credit} · ${sourceLink(licenseUrl, license)}</figcaption>
          <p class="fine">照片里淡蓝色的光来自尘埃散射的星光。</p>
        </figure>
        <article class="panel matariki-culture" hidden>
          <nav class="matariki-passages" aria-label="毛利新年资料">
            <button class="soft-button" type="button" data-matariki-read="legend">风神传说</button>
            <button class="soft-button" type="button" data-matariki-read="gathering">迎新习俗</button>
            <button class="soft-button" type="button" data-matariki-read="puanga">Puanga</button>
          </nav>
          <section data-matariki-culture="legend">
            <h3>风神的眼睛</h3>
            <p>在 Te Papa 记录的一则传说里，天空与大地分开后，风神 Tāwhirimātea 把自己的眼睛抛向天空。它们化成了 Matariki 的星光。</p>
            <p>${sourceLink(traditions[0].url, traditions[0].label)}</p>
          </section>
          <section data-matariki-culture="gathering" hidden>
            <h3>聚在一起，迎接新一年</h3>
            <ul>
              <li><strong>回望</strong>　纪念上一年来离世的人。</li>
              <li><strong>当下</strong>　与家人朋友相聚，感谢已有的一切。</li>
              <li><strong>未来</strong>　想想新一年要做什么。</li>
            </ul>
            <p>${sourceLink(traditions[1].url, traditions[1].label)}</p>
          </section>
          <section data-matariki-culture="puanga" hidden>
            <h3>有些部族看 Puanga</h3>
            <p>星图现在转向猎户座的参宿七。有些 iwi 以这颗星的出现标记新年。观测传统还会考虑地方地平线、月相与季节。</p>
            <p>${sourceLink(traditions[3].url, traditions[3].label)}</p>
          </section>
        </article>
        <section class="matariki-compare" aria-label="惠灵顿和北京同一时刻的星图对照" hidden>
          ${compareFigure(dawn)}${compareFigure(beijingSame)}
        </section>
      </div>
      <p class="matariki-note"></p>
      <p class="matariki-caption"></p>
      <section class="panel matariki-lab" hidden>
        <h3>换个地点或时刻，看看还能不能找到它</h3>
        <div class="actions matariki-presets">
          <button class="soft-button" type="button" data-matariki-preset="dawn">惠灵顿黎明</button>
          <button class="soft-button" type="button" data-matariki-preset="same">同一时刻的北京</button>
          <button class="soft-button" type="button" data-matariki-preset="winter">北京冬夜</button>
        </div>
        <div class="matariki-inputs">
          <label>观测城市 <select id="matariki-city"><option value="wellington">惠灵顿</option><option value="beijing">北京</option></select></label>
          <label>北京时间 <output id="matariki-hours"></output><input id="matariki-time" type="range" min="0" max="1439" step="1"></label>
        </div>
        <p class="matariki-result" role="status"></p>
        <a class="gold-button matariki-locate" href="#sky">带这次设置去观星台</a>
        <p class="fine">星位以几何地平线为准。雾霾、灯光、月光和遮挡会影响实际能见度。</p>
      </section>
      <nav class="story-related" aria-label="同一片星空的其他故事">
        <a class="soft-button" href="#learn/stories/greek-pleiades">古希腊的七姐妹与农时 →</a>
        <a class="soft-button" href="#learn/stories/mesopotamian-mul-apin">两河流域的泥板星历 →</a>
      </nav>
      <details class="matariki-sources">
        <summary>讲稿、图像与文化出处</summary>
        <p>${matarikiStoryGuide.narration}</p>
        <p>惠灵顿示例取自 2026 年 7 月 10 日新西兰 Matariki 公共假日当天黎明。不同年份的假日不同，地方传统也会因部族而变化。</p>
        <p>${photoNote} ${sourceLink(source, credit)} · ${sourceLink(licenseUrl, license)}</p>
        <ul><li>${sourceLink(calendarSource, "Te Papa · Matariki 公共假日日期与定法")}</li>
          ${traditions.map(({ url, label }) => `<li>${sourceLink(url, label)}</li>`).join("")}
        </ul>
      </details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const story = find(".matariki-story");
  const main = find(".matariki-main");
  const clock = find(".matariki-clock");
  const photo = find(".matariki-photo");
  const culture = find(".matariki-culture");
  const compare = find(".matariki-compare");
  const lab = find(".matariki-lab");
  const practiceTime = find("#matariki-time");
  const practiceCity = find("#matariki-city");
  const hours = find("#matariki-hours");
  const result = find(".matariki-result");
  const play = find(".matariki-play");
  const status = find(".matariki-status");
  const note = find(".matariki-note");
  const caption = find(".matariki-caption");
  const progress = find("progress");
  const buttons = [...story.querySelectorAll("[data-matariki-step]")];
  const passages = [...culture.querySelectorAll("[data-matariki-culture]")];
  const passageButtons = [...culture.querySelectorAll("[data-matariki-read]")];
  const audio = new Audio();
  const player = createVoicePlayer({ audio, onChange: renderPlayback });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const map = createChart(main, pauseForInteraction);
  let comparisonViews;
  let stage;
  let passage;
  let chosenTime = null;
  let currentPractice = dawn;
  let animation = 0;
  let redrawPractice = 0;
  let lastTick = 0;
  let changedByUser = false;

  function pauseForInteraction() {
    changedByUser = true;
    if (["playing", "loading"].includes(player.getState().state)) {
      player.pause();
      status.textContent = "已暂停。可以继续操作，或回到讲解。";
    }
  }

  function updatePractice(settings) {
    currentPractice = makeObservation(settings);
    practiceCity.value = settings.city.id;
    practiceTime.value = settings.minutes;
    hours.textContent = formatHour(settings.minutes);
    practiceTime.setAttribute("aria-valuetext", hours.textContent + " 北京时间");
    clock.textContent = clockText(currentPractice);
    const message = settings.city.name + " · " + reading(currentPractice);
    if (result.textContent !== message) result.textContent = message;
    map.set(currentPractice, camera(currentPractice), alcyone);
  }

  function showCulture(seconds, immediate) {
    const active = seconds >= cultureCues.puanga ? "puanga" : seconds >= cultureCues.gathering ? "gathering" : "legend";
    if (active === passage) return;
    passage = active;
    for (const item of passages) item.hidden = item.dataset.matarikiCulture !== active;
    for (const button of passageButtons) button.setAttribute("aria-current", String(button.dataset.matarikiRead === active));
    const target = active === "puanga" ? rigel : alcyone;
    map.set(dawn, null, target);
    if (!changedByUser) map.aim({ ...camera(dawn, target), duration: 1700 }, !immediate && !reduced.matches);
  }

  function render(seconds, immediate = false) {
    const [id, , line] = steps.findLast(([id]) => seconds >= cues[id]) ?? steps[0];
    if (stage !== id) {
      if (stage === "practice") cancelAnimationFrame(redrawPractice);
      stage = id;
      if (story.dataset.step !== id) story.dataset.step = id;
      passage = undefined;
      changedByUser = false;
      map.stop();
      main.hidden = id === "compare";
      photo.hidden = id !== "cluster";
      culture.hidden = id !== "tradition";
      compare.hidden = id !== "compare";
      lab.hidden = id !== "practice";
      note.textContent = line;
      buttons.forEach((b) => b.setAttribute("aria-current", String(b.dataset.matarikiStep === id)));
      if (id === "compare") {
        comparisonViews ??= [...compare.querySelectorAll("figure")].map((figure) => createChart(figure, pauseForInteraction));
        comparisonViews[0].set(dawn, camera(dawn), alcyone);
        comparisonViews[1].set(beijingSame, camera(beijingSame), alcyone);
      } else if (id === "practice") updatePractice(currentPractice);
      else {
        clock.textContent = clockText(dawn);
        const pose = camera(dawn);
        if (id === "cluster") {
          const close = { az: dawn.cluster.az, alt: dawn.cluster.alt, fov: 7.5, duration: 2400 };
          const move = !immediate && !reduced.matches;
          map.set(dawn, move ? null : close, alcyone);
          if (move) map.aim(close, true);
        } else {
          map.set(dawn, id === "dawn" && !immediate && !reduced.matches ? { ...pose, az: pose.az + 32 } : pose, alcyone);
        }
      }
    }
    if (id === "tradition") showCulture(seconds, immediate);
    const text = beats.findLast(({ start }) => seconds >= start)?.text ?? "";
    if (caption.textContent !== text) caption.textContent = text;
    progress.value = seconds;
  }

  function tick(now) {
    if (now - lastTick >= 32) {
      render(audio.currentTime);
      lastTick = now;
    }
    if (player.getState().state === "playing") animation = requestAnimationFrame(tick);
  }

  function renderPlayback(snapshot) {
    cancelAnimationFrame(animation);
    if (snapshot.state === "playing" && chosenTime !== null) {
      audio.currentTime = chosenTime;
      chosenTime = null;
    }
    play.textContent = ({ loading: "暂停讲解", playing: "暂停讲解", paused: "继续讲解", error: "重试语音",
      ended: "重看讲解" })[snapshot.state] ?? "开始讲解";
    status.textContent = snapshot.state === "error" ? "语音暂时无法播放，可以按章节看画面和讲稿。"
      : snapshot.state === "ended" ? "讲解已完成。现在可以自己找昴星团。" : "";
    render(chosenTime ?? audio.currentTime, chosenTime !== null);
    if (snapshot.state === "playing") {
      if (stage === "dawn" && audio.currentTime < 0.5 && !changedByUser && !reduced.matches)
        map.aim({ ...camera(dawn), duration: 2450 }, true);
      animation = requestAnimationFrame(tick);
    }
  }

  function start() {
    chosenTime = null;
    stage = null;
    currentPractice = dawn;
    player.play(matarikiStoryGuide);
  }
  play.onclick = () => {
    const { state } = player.getState();
    if (state === "playing" || state === "loading") { map.stop(); player.pause(); }
    else if (chosenTime !== null) player.play(matarikiStoryGuide);
    else if (state === "paused" || state === "error") player.resume();
    else start();
  };
  for (const button of buttons) button.onclick = () => {
    pauseForInteraction();
    stage = null;
    chosenTime = cues[button.dataset.matarikiStep];
    render(chosenTime, true);
    play.textContent = chosenTime ? "从这里讲解" : "开始讲解";
    status.textContent = "";
  };
  for (const button of passageButtons) button.onclick = () => {
    pauseForInteraction();
    changedByUser = false;
    chosenTime = cultureCues[button.dataset.matarikiRead];
    render(chosenTime, true);
    play.textContent = "从这里讲解";
    status.textContent = "";
  };
  function changePractice() {
    pauseForInteraction();
    cancelAnimationFrame(redrawPractice);
    redrawPractice = requestAnimationFrame(() => updatePractice({
      city: practiceCity.value === "beijing" ? beijing : wellington,
      day: currentPractice.day, minutes: Number(practiceTime.value),
    }));
  }
  practiceCity.onchange = practiceTime.oninput = changePractice;
  for (const button of lab.querySelectorAll("[data-matariki-preset]")) button.onclick = () => {
    pauseForInteraction();
    cancelAnimationFrame(redrawPractice);
    updatePractice(presets[button.dataset.matarikiPreset]);
  };
  find(".matariki-locate").onclick = (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const { city, day, minutes, cluster } = currentPractice;
    onLocate({ city, day, minutes }, cluster.alt >= 0 ? alcyone : null);
  };
  render(0, true);
  return { start, dispose() {
    player.dispose();
    cancelAnimationFrame(animation);
    cancelAnimationFrame(redrawPractice);
    map.dispose();
    comparisonViews?.forEach((view) => view.dispose());
  } };
}
