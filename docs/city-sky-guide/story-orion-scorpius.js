import { cities } from "./data/cities.js";
import { orionScorpiusArchive } from "./data/orion-scorpius-archive.js";
import { orionScorpiusGuide } from "./data/orion-scorpius-tale.js";
import { starStories } from "./data/star-stories.js";
import { setupLook } from "./look-controls.js";
import { clamp, wrap } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { direction, formatHour, instant, makeSky, starAt } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createVoicePlayer } from "./voice-controls.js";

export const orionScorpiusRoute = "learn/stories/orion-scorpius";

const beijing = cities.find(({ id }) => id === "beijing");
const sydney = cities.find(({ id }) => id === "sydney");
const winter = { day: "2026-01-15", minutes: 1260, city: beijing };
const summer = { day: "2026-07-15", minutes: 1260, city: beijing };
const both = { day: "2026-04-01", minutes: 1185, city: sydney };
const sydneyClock = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Australia/Sydney", month: "numeric", day: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const yearStart = Date.UTC(2026, 0, 1);
const dayMs = 86_400_000;
const betelgeuse = 27989;
const antares = 80763;
const orionBelt = [25930, 26311, 26727];
const stars = [
  { id: betelgeuse, name: "参宿四", pattern: "orion", group: "猎户座", color: "#83bcf2" },
  { id: antares, name: "心宿二", pattern: "scorpius", group: "天蝎座", color: "#eda788" },
];
const steps = [
  { id: "winter", label: "北京冬夜", note: "先认三颗连在一条斜线上的腰带星，再找肩上的参宿四。" },
  { id: "chinese", label: "听参商故事", note: "古代的「参」和「商」指向两片星区。参宿四与心宿二是今天用来辨认这两片天区的亮星。" },
  { id: "summer", label: "北京夏夜", note: "地点和钟表时间都一样，只把日期换到半年后。往南看天蝎座，找偏红的心宿二。" },
  { id: "greek", label: "听猎人与蝎", note: "这是古地中海流传的一种说法。参宿四与心宿二在不同文化的星图里各有名字和故事。" },
  { id: "compare", label: "对照冬夏", note: "地球沿轨道绕太阳走了约半年，夜晚背向太阳时，朝着的星空也变了。" },
  { id: "practice", label: "自己试一试", note: "先试「悉尼同见示例」，再只换城市。星星的方位和高度会随地点、日期及时间改变。" },
];

function observation(settings) {
  const date = instant(settings.day, settings.minutes);
  return {
    ...settings,
    sky: makeSky(date, settings.city),
    stars: stars.map((star) => ({ ...star, ...starAt(star.id, date, settings.city) })),
  };
}

function dateLabel(day, minutes) {
  return `${Number(day.slice(5, 7))} 月 ${Number(day.slice(8, 10))} 日 ${formatHour(minutes)}`;
}

function targetView(star) {
  return { az: wrap(star.az + 8), alt: clamp(star.alt - 4, 7, 85), fov: 64 };
}

function aimFor(observation, id) {
  const star = observation.stars.find((star) => star.id === id && star.alt >= 0)
    ?? observation.stars.filter(({ alt }) => alt >= 0).sort((a, b) => b.alt - a.alt)[0];
  return star ? targetView(star) : { az: 180, alt: 12, fov: 70 };
}

function positionText(star) {
  if (star.alt < 0) return `地平线下 ${Math.abs(star.alt).toFixed(1)}°`;
  return `${direction(star.az)} ${Math.round(star.az) % 360}° · 仰角 ${star.alt.toFixed(1)}°`;
}

function starReadings(observation) {
  return observation.stars.map((star) => `
    <li style="--star-color:${star.color}"><strong>${star.name}</strong><span>${positionText(star)}</span></li>`
  ).join("");
}

function sourceLink(url, label) {
  return `<a href="${url}" target="_blank" rel="noreferrer">${label} ↗</a>`;
}

function createStarView(frame, onInteract) {
  const background = frame.firstElementChild;
  const canvas = frame.querySelector("[data-star-view]");
  const heading = frame.querySelector(".orion-bearing");
  const view = { az: 180, alt: 25, fov: 64 };
  const backdrop = createBackdrop(background, paint);
  const look = setupLook(canvas, view, paint, () => {}, () => {}, onInteract);
  let source;
  let layers;
  let selected;
  let showHorizon;
  function paint() {
    if (!source || !canvas.isConnected || !canvas.clientWidth) return;
    drawSky(canvas, source.sky, selected, showHorizon ? { ...layers, horizon: view.az } : layers, view, backdrop);
    heading.textContent = `${direction(view.az)} ${Math.round(view.az) % 360}° · ${view.alt >= 0 ? "仰角" : "俯角"} ${Math.abs(Math.round(view.alt))}°`;
  }
  const resize = new ResizeObserver(paint);
  resize.observe(canvas);
  return {
    set(observation, pose, { focus = null, patterns = ["orion", "scorpius"], belt = false, horizon = false } = {}) {
      source = observation;
      selected = focus;
      showHorizon = horizon;
      layers = { patterns, labels: belt ? [] : stars.map(({ id }) => id), names: false, terrain: false,
        focusIds: orionBelt, focusPulse: belt ? 0.78 : 0 };
      if (pose) Object.assign(view, pose);
      paint();
    },
    aim: look.aim,
    stop: look.stop,
    dispose() { look.stop(); resize.disconnect(); },
  };
}

export function renderOrionScorpiusStory(host, { onLocate }) {
  const winterSky = observation(winter);
  const summerSky = observation(summer);
  const chinese = starStories["shen-shang"];
  const greek = starStories["greek-orion"];
  const { images, imageNotes, history: [zuo, astronomy], credit, license, licenseUrl } = orionScorpiusArchive;
  const allSources = [...chinese.sources, ...greek.sources];
  const sample = { ...both, city: beijing };
  const cues = orionScorpiusGuide.cues;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const skyFrame = (label) => `
    <div class="orion-sky-frame">
      <canvas aria-hidden="true"></canvas>
      <canvas data-star-view tabindex="0" aria-label="${label}"></canvas>
      <span class="orion-bearing" aria-hidden="true"></span>
    </div>`;
  const comparisonFrame = (source, which, target) => `
    <figure class="orion-comparison-card">
      <h3>${which} · 北京 ${dateLabel(source.day, source.minutes)}</h3>
      ${skyFrame(which + "星图，重点标记" + target + "，可拖动或用方向键环视")}
      <ul class="orion-star-readings">${starReadings(source)}</ul>
    </figure>`;

  host.innerHTML = `
    <section class="orion-story story-guide" aria-labelledby="orion-story-title">
      <header>
        <a class="galaxy-back" href="#learn/stories">← 星空故事</a>
        <h2 id="orion-story-title">${orionScorpiusGuide.title}</h2>
      </header>
      <nav class="story-chapters" aria-label="导览章节">
        ${steps.map(({ id, label }) => `<button class="soft-button" type="button" data-orion-step="${id}" aria-current="${id === "winter"}">${label}</button>`).join("")}
      </nav>
      <div class="actions orion-voice">
        <button class="gold-button orion-play" type="button">开始讲解</button>
        <progress max="${cues.end}" value="0" aria-label="讲解进度"></progress>
        <p class="fine orion-status" role="status"></p>
      </div>
      <div class="orion-stage">
        <figure class="orion-live">
          ${skyFrame("可拖动的 3D 星空，也可用方向键环视")}
          <figcaption class="orion-clock"></figcaption>
        </figure>
        <article class="panel orion-tale orion-chinese" hidden>
          <h3>兄弟分守两片星空</h3>
          <blockquote>${zuo.quote}</blockquote>
          <p>《左传》里，兄弟阏伯和实沈常常争斗，后来被迁到两地，分别掌管辰与参。商人承继阏伯掌管的辰，又称商星。</p>
          <blockquote>人生不相见，动如参与商。</blockquote>
          <p>杜甫借这两个星区形容故人难得重逢。</p>
          <p class="orion-links">${sourceLink(zuo.source, zuo.title)} · ${sourceLink(chinese.sources[1].url, chinese.sources[1].label)}</p>
        </article>
        <article class="panel orion-tale orion-greek" hidden>
          <h3>猎人与蝎子</h3>
          <p>古地中海流传的一种说法里，猎人俄里翁夸口能猎杀地上的动物，大地盖娅派蝎子来对付他。人们把它们放进星空，讲成蝎子升起时，猎人退到地平线下。</p>
          <div class="orion-archive">
            ${images.map(({ file, width, height, label, source, alt }) => `
              <figure><a href="${source}" target="_blank" rel="noreferrer"><img src="./assets/${file}" alt="${alt}" width="${width}" height="${height}"><figcaption>${label} ↗</figcaption></a></figure>`).join("")}
          </div>
          <p class="fine">${credit}。${imageNotes}</p>
          <p class="orion-links">${sourceLink(astronomy.source, "《天文志》卷二原文")}</p>
        </article>
        <section class="orion-compare" aria-label="北京冬夜和夏夜的真实星位对照" hidden>
          ${comparisonFrame(winterSky, "冬夜", "参宿四")}
          ${comparisonFrame(summerSky, "夏夜", "心宿二")}
          <p class="fine">两幅图都使用北京时间 21:00。可以分别拖动两幅星图，比对圆圈标出的亮星。</p>
        </section>
      </div>
      <p class="orion-note"></p>
      <p class="orion-caption"></p>
      <section class="panel orion-lab" aria-labelledby="orion-lab-title" hidden>
        <h3 id="orion-lab-title">同一时刻，两颗星都能升起来吗？</h3>
        <div class="actions orion-presets" aria-label="观测示例">
          <button class="soft-button" type="button" data-epoch="winter">北京冬夜</button>
          <button class="soft-button" type="button" data-epoch="summer">北京夏夜</button>
          <button class="soft-button" type="button" data-epoch="both">悉尼同见示例</button>
        </div>
        <div class="orion-inputs">
          <label>观测城市 <select id="orion-city"><option value="beijing">北京</option><option value="sydney">悉尼</option></select></label>
          <label for="orion-day">2026 年日期 <output id="orion-date"></output>
            <input id="orion-day" type="range" min="0" max="364" step="1">
          </label>
          <label for="orion-minute">北京时间 <output id="orion-time"></output>
            <input id="orion-minute" type="range" min="0" max="1439" step="1">
          </label>
        </div>
        <p class="orion-result" role="status"></p>
        <ul class="orion-star-readings orion-lab-readings"></ul>
        <div class="actions orion-lab-actions">
          <button class="soft-button" type="button" data-aim="${betelgeuse}">转向参宿四</button>
          <button class="soft-button" type="button" data-aim="${antares}">转向心宿二</button>
          <a class="gold-button orion-observe" href="#sky">带这次设置去观星台</a>
        </div>
        <p class="fine">「地平线上方」是按几何星位计算的。白昼、树木、城市灯光和低空雾霾会影响肉眼能否看到。</p>
      </section>
      <details class="orion-sources">
        <summary>讲稿与故事出处</summary>
        <p>${orionScorpiusGuide.narration}</p>
        <p>传为许癸努斯的《天文志》还记有猎人被阿耳忒弥斯的箭射中的版本。</p>
        <ul>${allSources.map(({ url, label }) => `<li>${sourceLink(url, label)}</li>`).join("")}</ul>
        <p>${credit} · ${sourceLink(licenseUrl, license)}</p>
        <p><a href="#learn/stories/shen-shang">阅读参商故事</a> · <a href="#learn/stories/greek-orion">阅读俄里翁故事</a></p>
      </details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const story = find(".orion-story");
  const mainFigure = find(".orion-live");
  const mainClock = find(".orion-clock");
  const comparison = find(".orion-compare");
  const note = find(".orion-note");
  const caption = find(".orion-caption");
  const play = find(".orion-play");
  const status = find(".orion-status");
  const meter = find("progress");
  const lab = find(".orion-lab");
  const city = find("#orion-city");
  const day = find("#orion-day");
  const time = find("#orion-minute");
  const readings = find(".orion-lab-readings");
  const result = find(".orion-result");
  const dateOutput = find("#orion-date");
  const timeOutput = find("#orion-time");
  const buttons = [...host.querySelectorAll("[data-orion-step]")];
  const aimButtons = [...host.querySelectorAll("[data-aim]")];
  const audio = new Audio();
  const player = createVoicePlayer({ audio, onChange: updatePlayback });
  const main = createStarView(mainFigure.querySelector(".orion-sky-frame"), pauseForInteraction);
  let comparisons;
  let active;
  let chosenTime = null;
  let practice = null;
  let practiceRequest = 0;
  let animation = 0;
  let manualView = false;
  let focusedStar = null;
  let lastMove = 0;
  let beltHighlighted;

  function pauseForInteraction() {
    manualView = true;
    if (["loading", "playing"].includes(player.getState().state)) {
      player.pause();
      status.textContent = "已暂停。可以继续操作，点「继续讲解」接着听。";
    }
  }

  function updatePractice(settings, turn = false) {
    practice = observation(settings);
    city.value = practice.city.id;
    day.value = Math.round((Date.parse(practice.day) - yearStart) / dayMs);
    time.value = practice.minutes;
    dateOutput.textContent = `${Number(practice.day.slice(5, 7))} 月 ${Number(practice.day.slice(8, 10))} 日`;
    timeOutput.textContent = formatHour(practice.minutes);
    day.setAttribute("aria-valuetext", dateOutput.textContent);
    time.setAttribute("aria-valuetext", timeOutput.textContent + " 北京时间");
    const up = practice.stars.filter(({ alt }) => alt >= 0);
    const summary = up.length === 2 ? "两颗星都在地平线上方。"
      : up.length === 1 ? `只有${up[0].name}在地平线上方。` : "两颗星都在地平线下。";
    const light = practice.sky.sunAlt >= 0 ? "当前是白昼。" : practice.sky.sunAlt > -18 ? "当前有暮光。" : "当前是夜晚。";
    const message = `${practice.city.name}。${summary}${light}${up.length === 2 ? "试着转向两颗星，看它们各在哪一边。" : ""}`;
    if (result.textContent !== message) result.textContent = message;
    readings.innerHTML = starReadings(practice);
    const previousStar = focusedStar;
    if (!up.some(({ id }) => id === focusedStar)) focusedStar = up[0]?.id ?? null;
    for (const b of aimButtons) {
      b.disabled = !up.some(({ id }) => id === Number(b.dataset.aim));
      b.setAttribute("aria-pressed", String(Number(b.dataset.aim) === focusedStar));
    }
    const local = practice.city.id === "sydney"
      ? " · 悉尼当地 " + sydneyClock.format(instant(practice.day, practice.minutes)) : "";
    mainClock.textContent = `${practice.city.name} · ${practice.day} ${formatHour(practice.minutes)}（北京时间）${local}`;
    main.set(practice, turn || focusedStar !== previousStar ? aimFor(practice, focusedStar) : null, { focus: focusedStar, horizon: true });
  }

  function updateStage(seconds, immediate = false) {
    const step = steps.findLast(({ id }) => seconds >= cues[id]) ?? steps[0];
    if (step.id !== active) {
      const previous = active;
      if (previous === "practice") cancelAnimationFrame(practiceRequest);
      active = step.id;
      if (story.dataset.step !== active) story.dataset.step = active;
      manualView = false;
      main.stop();
      mainFigure.hidden = active === "compare";
      comparison.hidden = active !== "compare";
      lab.hidden = active !== "practice";
      find(".orion-chinese").hidden = active !== "chinese";
      find(".orion-greek").hidden = active !== "greek";
      note.textContent = step.note;
      buttons.forEach((b) => b.setAttribute("aria-current", String(b.dataset.orionStep === active)));
      if (active === "compare") {
        comparisons ??= [...comparison.querySelectorAll(".orion-sky-frame")].map((frame) => createStarView(frame, pauseForInteraction));
        comparisons[0].set(winterSky, aimFor(winterSky, betelgeuse), { focus: betelgeuse, patterns: ["orion"] });
        comparisons[1].set(summerSky, aimFor(summerSky, antares), { focus: antares, patterns: ["scorpius"] });
      } else if (active === "practice") {
        updatePractice(practice ?? sample, true);
      } else {
        const early = active === "winter" || active === "chinese";
        const target = early ? betelgeuse : antares;
        const source = early ? winterSky : summerSky;
        const pose = aimFor(source, target);
        const entering = active === "winter" || active === "summer";
        const move = entering && !immediate && !reduced.matches;
        mainClock.textContent = `北京 · ${source.day} ${formatHour(source.minutes)}（北京时间） · ${source.stars.find(({ id }) => id === target).group}`;
        beltHighlighted = active === "winter" && seconds < 5.1;
        main.set(source, move ? { az: wrap(pose.az + (early ? 23 : -23)), alt: Math.max(4, pose.alt - 12), fov: 79 } : pose,
          { focus: beltHighlighted ? null : target, patterns: [early ? "orion" : "scorpius"], belt: beltHighlighted });
        if (move && (previous || seconds > 0)) main.aim({ ...pose, duration: 2600 }, true);
      }
    }
    if (active === "winter" && beltHighlighted && seconds >= 5.1) {
      beltHighlighted = false;
      main.set(winterSky, null, { focus: betelgeuse, patterns: ["orion"] });
    }
    const line = orionScorpiusGuide.beats.findLast(({ start }) => seconds >= start)?.text ?? "";
    if (caption.textContent !== line) caption.textContent = line;
    meter.value = seconds;
  }

  function tick(now) {
    if (now - lastMove > 32) {
      updateStage(audio.currentTime);
      lastMove = now;
    }
    if (player.getState().state === "playing") animation = requestAnimationFrame(tick);
  }

  function updatePlayback(state) {
    cancelAnimationFrame(animation);
    if (state.state === "playing" && chosenTime !== null) {
      audio.currentTime = chosenTime;
      chosenTime = null;
    }
    const labels = { loading: "暂停讲解", playing: "暂停讲解", paused: "继续讲解", error: "重试语音", ended: "重看讲解" };
    play.textContent = labels[state.state] ?? "开始讲解";
    status.textContent = state.state === "error" ? "语音暂时无法播放。仍可逐章看文字和星图。"
      : state.state === "ended" ? "讲解已完成。你可以继续调日期和城市。" : "";
    updateStage(chosenTime ?? audio.currentTime, chosenTime !== null);
    if (state.state === "playing") {
      if (active === "winter" && audio.currentTime < 0.5 && !manualView && !reduced.matches) {
        main.aim({ ...aimFor(winterSky, betelgeuse), duration: 2600 }, true);
      }
      animation = requestAnimationFrame(tick);
    }
  }

  function start() {
    chosenTime = null;
    active = null;
    manualView = false;
    practice = null;
    focusedStar = null;
    player.play(orionScorpiusGuide);
  }
  play.onclick = () => {
    const { state } = player.getState();
    if (state === "loading" || state === "playing") { main.stop(); player.pause(); }
    else if (chosenTime !== null) player.play(orionScorpiusGuide);
    else if (state === "paused" || state === "error") player.resume();
    else start();
  };
  for (const button of buttons) button.onclick = () => {
    pauseForInteraction();
    active = null;
    chosenTime = cues[button.dataset.orionStep];
    updateStage(chosenTime, true);
    play.textContent = chosenTime ? "从这里讲解" : "开始讲解";
    status.textContent = "";
  };

  function schedulePractice(turn) {
    pauseForInteraction();
    cancelAnimationFrame(practiceRequest);
    practiceRequest = requestAnimationFrame(() => updatePractice({
      city: city.value === "sydney" ? sydney : beijing,
      day: new Date(yearStart + Number(day.value) * dayMs).toISOString().slice(0, 10),
      minutes: Number(time.value),
    }, turn));
  }
  city.onchange = () => schedulePractice(true);
  day.oninput = time.oninput = () => schedulePractice(false);
  for (const button of host.querySelectorAll("[data-epoch]")) button.onclick = () => {
    pauseForInteraction();
    cancelAnimationFrame(practiceRequest);
    focusedStar = null;
    updatePractice({ winter, summer, both }[button.dataset.epoch], true);
  };
  for (const b of aimButtons) b.onclick = () => {
    pauseForInteraction();
    focusedStar = Number(b.dataset.aim);
    updatePractice(practice);
    main.aim({ ...aimFor(practice, focusedStar), duration: 750 }, !reduced.matches);
    mainFigure.scrollIntoView({ block: "nearest", behavior: reduced.matches ? "instant" : "smooth" });
  };
  find(".orion-observe").onclick = (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const { city, day, minutes } = practice;
    onLocate({ city, day, minutes }, focusedStar);
  };

  updateStage(0, true);
  return { start, dispose() {
    player.dispose();
    cancelAnimationFrame(animation);
    cancelAnimationFrame(practiceRequest);
    main.dispose();
    comparisons?.forEach((v) => v.dispose());
  } };
}
