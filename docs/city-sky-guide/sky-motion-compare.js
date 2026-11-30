import { cities } from "./data/cities.js";
import { skyMotionCompareVoice } from "./data/sky-motion-compare-voice.js";
import { buildSkyMotionComparison, compareObjects as objects } from "./sky-motion-compare-data.js";
import { mountSkyMotionCompareScene } from "./sky-motion-compare-scene.js";
import { buildSkyMotionOrbit } from "./sky-motion-orbit-data.js";
import { mountSkyMotionOrbitScene } from "./sky-motion-orbit-scene.js";
import { buildJupiterMotion, jupiterTurnMarks } from "./sky-motion-jupiter-data.js";
import { narrationSource } from "./narration.js";
import { direction } from "./sky.js";
import { tonightTime } from "./tonight-panel.js";
import { createVoicePlayer } from "./voice-controls.js";

const steps = ["同一晚的星移", "隔几晚的位置", "从地面看轨道", "拆开看木星逆行", "藏起名字猜一猜"];
const letters = ["A", "B"];
const degrees = (n) => n.toFixed(2) + "°";
const firstStage = { key: "ground", caption: "先站在第一晚的观测地，找出月亮和木星在天空中的方向。" };
const orbitStops = [
  { key: "ground", label: "地面", scenes: ["ground", "pull-earth"], date: 0 },
  { key: "moon-sightlines", label: "地球和月球", scenes: ["moon-orbit", "moon-sightlines"], date: 1 },
  { key: "jupiter-sightlines", label: "太阳、地球和木星", scenes: ["pull-solar", "solar-orbits", "jupiter-sightlines"], date: 1 },
  { key: "return", label: "对上星图", scenes: ["return"], date: 1 },
];
const jupiterStops = [
  { key: "earth-only", label: "只动地球" },
  { key: "jupiter-only", label: "只动木星" },
  { key: "jupiter-both", label: "两颗一起动" },
  { key: "retrograde-orbit", label: "看地球追过木星" },
  { key: "retrograde-sky", label: "回星图看逆行" },
];
const jupiterMode = { "earth-only": "earth", "jupiter-only": "jupiter", "jupiter-both": "both" };
const phaseLabels = {
  "direct-before": "顺行 · 向东",
  retrograde: "逆行 · 向西",
  "direct-after": "恢复顺行 · 向东",
};
const clampDate = (value) => Math.max(0, Math.min(1, value));
const dateSteps = 1000;
const turnDays = 7;
const signedDirection = (shift) => (shift < 0 ? "向西 " : "向东 ") + degrees(Math.abs(shift));

function turnsFor(retro) {
  const span = turnDays * 86_400_000 / (retro.end - retro.start);
  return retro.stations.map(({ progress }, index) => ({
    index,
    dots: jupiterTurnMarks.map(({ tag }, i) => ({ tag, ...retro.at(progress + (i - 1) * span) })),
  }));
}

function guidedDate(time, points, discrete) {
  const index = points.findLastIndex(([at]) => at <= time);
  if (index < 0) return points[0][1];
  const [at, from] = points[index], next = points[index + 1];
  return discrete || !next ? from : from + (next[1] - from) * clampDate((time - at) / (next[0] - at));
}

function turnTimeline(beat, turns) {
  return [
    [beat.motionAt, 0],
    ...beat.turns.flatMap(({ at, until, stationIndex, samples }) => {
      const { dots } = turns[stationIndex];
      return [[at, dots[0].progress],
        ...samples.map((at, index) => [at, dots[index].progress]),
        [until, dots[2].progress]];
    }),
    [beat.finishAt + 2.6, 1],
  ];
}

function tracksFor(samples) {
  return objects.map(({ id }) => ({
    id,
    points: samples.map(({ time, positions }) => ({ time, ...positions[id] })),
  }));
}

export function mountSkyMotionComparison(host, { city, onChooseCity, startAt }) {
  host.innerHTML = `
    <article class="bm-lesson smc-lesson" aria-labelledby="smc-title">
      <header class="bm-header">
        <div><h2 id="smc-title">天空里的亮点，都怎么移动？</h2><p>把一晚的移动和几晚下来相对恒星的位置变化放在同一张星图上看。</p></div>
        <div class="bm-place"><label>观测地点 <select aria-label="星移对照的观测城市"></select></label></div>
      </header>
      <nav class="bm-steps smc-steps" aria-label="星移对照步骤"></nav>
      <div class="bm-tools">
        <div><h3 class="bm-step-title"></h3><p class="bm-context"></p></div>
        <button type="button" class="gold-button" data-voice>开始语音引导</button>
      </div>
      <div class="smc-views">
        <div class="smc-scene"></div>
        <section class="smc-linked-orbit" aria-label="与星图同步的 3D 轨道" hidden></section>
      </div>
      <div class="bm-timeline smc-timeline">
        <label for="smc-time"></label><output for="smc-time"></output>
        <input type="range" id="smc-time" min="0" step="1" value="0">
        <div class="bm-ticks"><span></span><span></span></div>
      </div>
      <div class="smc-jupiter-stations" role="group" aria-label="木星逆行的轨迹视角" hidden></div>
      <div class="smc-turn-key" hidden>
        <p class="smc-turn-caption"></p>
        <div class="smc-turn-samples" role="group" aria-label="同时标记视线和星位"></div>
      </div>
      <section class="smc-orbit-guide" aria-label="轨道演示引导" hidden>
        <p class="smc-orbit-caption" aria-live="polite"></p>
        <div class="smc-orbit-stops" role="group" aria-label="查看不同尺度的视角"></div>
        <div class="smc-orbit-stops smc-jupiter-stops" role="group" aria-label="木星运动对照" hidden></div>
        <p class="smc-orbit-result" hidden></p>
      </section>
      <div class="smc-jupiter-hold" hidden><p>拖蓝色地球，或拨日期。看虚线和实线之间的夹角。</p><button type="button" class="gold-button">继续听 · 换木星动</button></div>
      <section class="smc-observations" aria-label="天体位置读数">
        <p class="smc-measure"></p><ul class="smc-values"></ul>
      </section>
      <section class="smc-quiz" aria-label="判断哪一个是恒星" hidden>
        <h3>哪一个是恒星？</h3>
        <p data-quiz-hint></p>
        <div class="smc-answers" role="group" aria-label="选择答案">
          <button type="button" data-answer="0" class="soft-button">A 是恒星</button>
          <button type="button" data-answer="1" class="soft-button">B 是恒星</button>
        </div>
        <p class="smc-feedback" role="status"></p>
        <button type="button" class="soft-button" data-retry hidden>交换 A 和 B 再试一次</button>
      </section>
      <div class="bm-footer smc-footer">
        <details><summary>查看本段旁白</summary><p class="bm-caption"></p></details>
        <button class="soft-button" type="button" data-next></button>
      </div>
      <p class="bm-status" role="status"></p>
      <a class="smc-back" href="#learn/stars/motion">← 回到参宿四观测练习</a>
    </article>`;
  const root = host.querySelector(".smc-lesson");
  const el = (query) => root.querySelector(query);
  const scene = mountSkyMotionCompareScene(el(".smc-scene"));
  const views = el(".smc-views"), linkedOrbit = el(".smc-linked-orbit");
  const chartView = el(".smc-view");
  const orbitLayer = document.createElement("div");
  orbitLayer.className = "smc-orbit-layer";
  orbitLayer.hidden = true;
  chartView.append(orbitLayer);
  const range = el("#smc-time"), select = el("select"), voiceButton = el("[data-voice]"), timeline = el(".smc-timeline");
  const answers = [...root.querySelectorAll("[data-answer]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let selectedCity = city;
  let comparison, tracks, step = 0, position = 0, shown = false, follow = true, frame = 0;
  let highlight, orbitScene, orbitModel, linkedScene;
  let orbitBeat = firstStage, orbitCamera = 0, orbitDate = 0, showJupiterInset = false;
  let jupiterModel, jupiterBeat, jupiterDate, jupiterFocus, jupiterCamera, jupiterClock, jupiterDates;
  let jupiterHeld = false, outgoingOrbitDate = 0, jupiterTurns, jupiterTurn, jupiterTurnFocus, skyTimeline;
  let quizOrder = Math.random() < 0.5 ? ["Betelgeuse", "Jupiter"] : ["Jupiter", "Betelgeuse"];

  const options = city.id === "device" ? [city, ...cities] : cities;
  select.replaceChildren(...options.map((item) => new Option(item.name, item.id, false, item.id === city.id)));
  const tabs = steps.map((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => jump(index);
    el(".smc-steps").append(button);
    return button;
  });
  const orbitButtons = orbitStops.map((stop) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "soft-button";
    button.textContent = stop.label;
    button.onclick = () => {
      voice.stop();
      const beat = currentClip().sceneBeats.find(({ key }) => key === stop.key) ?? firstStage;
      setOrbit(beat, 1, stop.date);
      orbitScene?.recenter();
    };
    el(".smc-orbit-stops").append(button);
    return button;
  });
  const jupiterButtons = jupiterStops.map(({ key, label }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "soft-button";
    button.textContent = label;
    button.onclick = () => {
      voice.stop();
      const beat = currentClip().sceneBeats.find((beat) => beat.key === key);
      setJupiter(beat, 1, 0, undefined);
      if (key !== "retrograde-sky") orbitScene?.recenter();
    };
    el(".smc-jupiter-stops").append(button);
    return button;
  });
  const stationGroup = el(".smc-jupiter-stations");
  const overviewButton = document.createElement("button");
  overviewButton.type = "button";
  overviewButton.className = "soft-button";
  overviewButton.textContent = "全程轨迹";
  overviewButton.onclick = () => {
    voice.pause();
    setJupiter(jupiterBeat, 1, jupiterDate, undefined);
  };
  stationGroup.append(overviewButton);
  const stationButtons = ["开始逆行", "恢复顺行"].map((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "soft-button";
    button.onclick = () => {
      voice.pause();
      const turn = jupiterTurns[index];
      setJupiter(jupiterBeat, 1, turn.dots[1].progress, undefined, turn, 1);
    };
    stationGroup.append(button);
    return { button, label };
  });
  const sampleButtons = jupiterTurnMarks.map(({ tag, label, color }, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "soft-button";
    button.style.setProperty("--turn-color", color);
    const prefix = document.createElement("strong");
    prefix.textContent = tag;
    const name = document.createElement("span");
    name.append(prefix, label);
    const date = document.createElement("span");
    date.className = "smc-turn-sample-date";
    button.append(name, date);
    button.onclick = () => {
      voice.pause();
      setJupiter(jupiterBeat, 1, jupiterTurn.dots[index].progress, undefined, jupiterTurn, index);
    };
    el(".smc-turn-samples").append(button);
    return { button, date };
  });
  const values = objects.map(() => {
    const row = document.createElement("li");
    row.innerHTML = "<strong></strong><span></span>";
    el(".smc-values").append(row);
    return row;
  });

  function loadCity(chosen) {
    comparison = buildSkyMotionComparison(chosen);
    tracks = { night: tracksFor(comparison.night), relative: tracksFor(comparison.comparison) };
    orbitModel = undefined;
    jupiterModel = undefined;
    skyTimeline = undefined;
    const timeZone = comparison.timeZone;
    const calendar = { timeZone, year: "numeric", month: "numeric", day: "numeric" };
    jupiterDates = new Intl.DateTimeFormat("zh-CN", calendar);
    jupiterClock = new Intl.DateTimeFormat("zh-CN", { ...calendar, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  }

  const sampleTime = (date) => tonightTime(date, comparison.timeZone);
  const currentClip = () => skyMotionCompareVoice[step];
  const series = () => currentClip().step === "night" ? comparison.night : comparison.comparison;
  function renderOrbit() {
    orbitScene ??= mountSkyMotionOrbitScene(orbitLayer, {
      onExplore: () => voice.pause(),
      onDragDate(progress) {
        if (currentClip().step !== "jupiter" || !jupiterBeat) return;
        voice.pause();
        setJupiter(jupiterBeat, 1, progress, "current-ray");
      },
    });
    const jupiter = currentClip().step === "jupiter";
    const cue = jupiter ? jupiterBeat.key : orbitBeat.key;
    const visibility = jupiter ? (cue === "retrograde-sky" ? 1 - jupiterCamera : 1) :
      cue === "ground" ? 0 : cue === "pull-earth" ? orbitCamera : cue === "return" ? 1 - orbitCamera : 1;
    const inSpace = visibility > 0;
    orbitLayer.hidden = !inSpace;
    orbitLayer.style.opacity = visibility;
    orbitLayer.inert = visibility < .75;
    skyCanvas.inert = visibility >= .25;
    root.toggleAttribute("data-space", inSpace);
    if (inSpace) {
      const fading = cue === "retrograde-sky";
      orbitScene.update({ model: orbitModel, cue: fading ? "retrograde-orbit" : cue,
        progress: jupiter ? jupiterCamera : orbitCamera, dateProgress: fading ? outgoingOrbitDate : jupiter ? jupiterDate : orbitDate,
        experiment: jupiter ? jupiterModel : undefined, focus: jupiter ? jupiterFocus : undefined });
    }
  }
  function setJupiter(beat, camera, date, focus, turn, turnFocus) {
    const changedBeat = beat !== jupiterBeat;
    const changedTurn = jupiterTurn !== turn;
    if (changedBeat && beat.key === "retrograde-sky") outgoingOrbitDate = jupiterDate;
    jupiterBeat = beat;
    jupiterCamera = camera;
    jupiterDate = clampDate(date);
    jupiterFocus = focus;
    jupiterTurn = turn;
    jupiterTurnFocus = turnFocus;
    const mode = jupiterMode[beat.key];
    const sample = mode ? jupiterModel.at(jupiterDate, mode) : jupiterModel.retrograde.at(jupiterDate);
    const onSky = beat.key === "retrograde-sky";
    showLinkedOrbit(onSky);
    if (onSky) updateJupiterChart(sample, changedBeat || (changedTurn && !turn));
    renderOrbit();
    updateJupiterControls(sample);
  }
  function showLinkedOrbit(visible) {
    linkedOrbit.hidden = !visible;
    views.toggleAttribute("data-linked", visible);
    if (!visible) delete chartView.dataset.time;
  }
  function updateJupiterChart(sample, recenter) {
    const retro = jupiterModel.retrograde;
    const turn = jupiterTurn && { ...jupiterTurn, focusIndex: jupiterTurnFocus };
    scene.update({ city: jupiterModel.city, date: sample.time, referenceDate: retro.referenceDate,
      mode: "retrograde", objects: [{ id: "Jupiter", ...sample }],
      tracks: [{ id: "Jupiter", points: retro.samples }], stations: retro.stations,
      phase: sample.phase, cue: jupiterFocus, turn });
    chartView.dataset.time = sample.time.toISOString();
    linkedScene ??= mountSkyMotionOrbitScene(linkedOrbit, { compact: true, onExplore: () => voice.pause() });
    linkedScene.update({ model: orbitModel, cue: "retrograde-orbit", experiment: jupiterModel,
      dateProgress: jupiterDate, turn, current: sample });
    if (recenter) scene.recenter();
  }
  function updateJupiterControls(sample) {
    const { key, caption } = jupiterBeat;
    const retro = jupiterModel.retrograde;
    const onSky = key === "retrograde-sky";
    const mode = jupiterMode[key];
    const station = onSky && retro.stations.find(({ time }) => Math.abs(time - sample.time) <= 1000);
    const clock = jupiterClock.format(sample.time);
    const phase = station ? stationButtons[retro.stations.indexOf(station)].label : phaseLabels[sample.phase];
    const dates = mode ? jupiterModel : retro;
    const turn = jupiterTurn;
    const start = turn?.dots[0], end = turn?.dots.at(-1);
    const captionNode = el(".smc-orbit-caption");
    if (captionNode.textContent !== caption) captionNode.textContent = caption;
    jupiterButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(jupiterStops[i].key === key)));
    el(".bm-timeline label").textContent = key === "earth-only" ? "拖动日期 · 只移动地球" :
      key === "jupiter-only" ? "拖动日期 · 只移动木星" : onSky ?
        (turn ? "转向前后 14 天 · 轨道与星位同步" : "拖动日期 · 轨道与星位同步") : "拖动日期 · 两颗一起移动";
    el("output").textContent = clock + (onSky ? " · " + phase : "");
    range.setAttribute("aria-valuetext", clock + " 当地时间" + (onSky ? "，" + phase : ""));
    range.value = Math.round((turn ? (jupiterDate - start.progress) / (end.progress - start.progress) : jupiterDate) * dateSteps);
    el(".bm-ticks span:first-child").textContent = jupiterDates.format(start?.time ?? dates.start);
    el(".bm-ticks span:last-child").textContent = jupiterDates.format(end?.time ?? dates.end);
    stationGroup.hidden = !onSky;
    overviewButton.setAttribute("aria-pressed", String(!turn));
    stationButtons.forEach(({ button, label }, i) => {
      button.textContent = jupiterDates.format(retro.stations[i].time) + " · " + label;
      button.setAttribute("aria-pressed", String(turn?.index === i));
    });
    const turnKey = el(".smc-turn-key");
    turnKey.hidden = !turn;
    if (turn) {
      const first = turn.index === 0;
      const text = first ? "先向东，到 ② 转向西。" : "先向西，到 ② 转回向东。";
      const turnCaption = el(".smc-turn-caption");
      if (turnCaption.textContent !== text) turnCaption.textContent = text;
      sampleButtons.forEach(({ button, date }, i) => {
        date.textContent = jupiterDates.format(turn.dots[i].time);
        button.setAttribute("aria-pressed", String(jupiterTurnFocus === i));
      });
    }
    const result = el(".smc-orbit-result");
    result.hidden = !mode;
    if (mode) {
      const shift = sample.longitudeShift;
      if (mode === "both" && jupiterDate > 0) {
        const earthShift = jupiterModel.at(jupiterDate, "earth").longitudeShift;
        const jupiterShift = jupiterModel.at(jupiterDate, "jupiter").longitudeShift;
        result.textContent = "相对首晚 · 只动地球 " + signedDirection(earthShift) +
          " · 只动木星 " + signedDirection(jupiterShift) + " · 一起动 " + signedDirection(shift);
      } else {
        result.textContent = Math.abs(shift) < .005 ? "视线和起点重合" :
          "相对首晚的视线，木星沿黄道" + signedDirection(shift);
      }
    }
  }
  function animateJupiter(playback, beats) {
    const time = playback.currentTime;
    const pauseAt = beats[1].at;
    if (!jupiterHeld && time >= pauseAt) {
      jupiterHeld = true;
      setJupiter(beats[0], 1, jupiterDate, "current-ray");
      voice.pause();
      el(".smc-jupiter-hold").hidden = false;
      return;
    }
    const index = Math.max(0, beats.findLastIndex(({ at }) => at <= time));
    const beat = beats[index];
    const focus = beat.marks.findLast(({ at }) => at <= time)?.focus;
    const nextTime = beats[index + 1]?.at ?? playback.duration;
    let date = jupiterDate;
    let camera = 1;
    let turn, turnFocus;
    if (beat.key === "retrograde-sky") {
      skyTimeline ??= turnTimeline(beat, jupiterTurns);
      const segment = beat.turns.find(({ at, until }) => time >= at && time < until);
      if (segment) {
        turn = jupiterTurns[segment.stationIndex];
        turnFocus = Math.max(0, segment.samples.findLastIndex((at) => time >= at));
      }
      date = guidedDate(time, skyTimeline, reduced.matches);
      camera = reduced.matches ? 1 : clampDate((time - beat.at) / 1.25);
    } else if (beat.key === "retrograde-orbit") {
      const { opposition, stations } = jupiterModel.retrograde;
      const end = stations[1].progress;
      date = guidedDate(time, [
        [beat.motionAt, 0],
        [beat.catchAt, opposition.progress],
        [beat.westAt, (opposition.progress + end) / 2],
        [nextTime, end],
      ], reduced.matches);
    } else if (beat.motionAt !== undefined) {
      date = clampDate((time - beat.motionAt) / Math.max(.1, (nextTime - beat.motionAt) * .74));
      if (reduced.matches && date > 0) date = 1;
    }
    const dateDelta = turn ? (turn.dots[2].progress - turn.dots[0].progress) / dateSteps : .0009;
    if (beat !== jupiterBeat || focus !== jupiterFocus || camera !== jupiterCamera ||
      turn !== jupiterTurn || turnFocus !== jupiterTurnFocus || Math.abs(date - jupiterDate) >= dateDelta) {
      setJupiter(beat, camera, date, focus, turn, turnFocus);
    }
    frame = requestAnimationFrame(animate);
  }
  function setOrbit(beat, camera, date, highlightJupiter = false) {
    const previousBeat = orbitBeat;
    const previousPosition = position;
    const wasInSpace = root.hasAttribute("data-space");
    const changedInset = showJupiterInset !== highlightJupiter;
    orbitBeat = beat;
    orbitCamera = camera;
    orbitDate = date;
    showJupiterInset = highlightJupiter;
    position = Math.round(date * (comparison.comparison.length - 1));
    renderOrbit();
    if (previousBeat !== beat || previousPosition !== position || changedInset || wasInSpace !== root.hasAttribute("data-space")) {
      update();
      if (beat.key === "return" && previousBeat !== beat) scene.recenter();
    }
  }
  function update() {
    const sample = series()[position];
    const clip = currentClip();
    const isOrbit = clip.step === "orbit";
    const isQuiz = clip.step === "quiz";
    const mode = isOrbit ? (orbitBeat.key === "return" ? "relative" : "night") : clip.step;
    const markerIds = isQuiz ? quizOrder : objects.map(({ id }) => id);
    const positions = markerIds.map((id) => {
      const spot = isOrbit && mode === "night" ? sample.groundPositions[id] : sample.positions[id];
      return { id, az: spot.az, alt: spot.alt, displacement: sample.positions[id].shift };
    });
    scene.update({ city: comparison.city, date: sample.time, referenceDate: comparison.comparison[0].time,
      mode, objects: positions, tracks: mode === "night" ? (isOrbit ? [] : tracks.night) :
        tracks.relative.filter(({ id }) => markerIds.includes(id)),
      quizOrder, revealed: shown, cue: isOrbit && orbitBeat.key === "return" ?
        (showJupiterInset ? "relative-jupiter" : "relative-return") : highlight?.key });
    const clock = sampleTime(sample.time);
    el("output").textContent = clip.step === "night" ? clock : "第 " + (position + 1) + " 晚 · " + clock;
    range.setAttribute("aria-valuetext", comparison.city.name + "当地时间 " + clock);
    range.value = position;
    values.forEach((row, index) => {
      const object = positions[index];
      row.hidden = !object;
      row.toggleAttribute("data-active", Boolean(object && highlight?.objects?.includes(object.id)));
      if (!object) return;
      const name = objects.find(({ id }) => id === object.id).name;
      const hidden = isQuiz && !shown;
      row.dataset.object = hidden ? "anonymous" : object.id;
      row.querySelector("strong").textContent = hidden ? letters[index] : isQuiz ? letters[index] + " · " + name : name;
      const elevation = Math.round(Math.abs(object.alt)) + "°";
      row.querySelector("span").textContent = mode !== "night" ? degrees(object.displacement) :
        direction(object.az) + "方 · " + (object.alt < 0 ? "地平线下 " : "仰角 ") + elevation;
    });
    timeline.toggleAttribute("data-active", Boolean(highlight?.timeline));
    el(".smc-quiz").toggleAttribute("data-active", Boolean(highlight?.question && !shown));
    if (isOrbit) {
      const caption = el(".smc-orbit-caption");
      const captionText = orbitBeat.key === "return" && position < comparison.comparison.length - 1 ?
        "回到对齐的星图 · 空心圈是首晚，实心点是当前选中的那一晚" : orbitBeat.caption;
      if (caption.textContent !== captionText) caption.textContent = captionText;
      orbitButtons.forEach((button, index) => button.setAttribute("aria-pressed", String(orbitStops[index].scenes.includes(orbitBeat.key))));
      const result = el(".smc-orbit-result");
      const returned = orbitBeat.key === "return";
      result.hidden = !returned;
      if (returned) {
        const first = comparison.comparison[0].time, last = comparison.comparison.at(-1);
        result.textContent = "从 " + sampleTime(first) + " 到 " + sampleTime(last.time) +
          "，月亮挪了 " + degrees(last.positions.Moon.shift) + "，木星挪了 " +
          degrees(last.positions.Jupiter.shift) + "。两段位移都以背景恒星为参照。";
      }
      el(".smc-measure").textContent = returned ? "相对背景恒星，离第一晚的位置有多远" : "相对当地地平线";
    }
    if (isQuiz) {
      answers.forEach((button) => { button.disabled = position === 0 || shown; });
      el("[data-quiz-hint]").textContent = position === 0 && !shown ? "先拨到第二晚或更后面，看看 A、B 分别挪了多少。" :
        "两个匿名亮点里，一个是恒星，一个是行星。";
    }
  }

  function renderStep(index) {
    cancelAnimationFrame(frame);
    step = index;
    position = 0;
    shown = false;
    highlight = undefined;
    follow = true;
    showLinkedOrbit(false);
    const clip = currentClip(), inOrbit = clip.step === "orbit", inJupiter = clip.step === "jupiter", isQuiz = clip.step === "quiz";
    if (inOrbit) {
      orbitModel ??= buildSkyMotionOrbit(comparison);
      orbitBeat = clip.sceneBeats[0] ?? firstStage;
      orbitCamera = orbitDate = 0;
      showJupiterInset = false;
      renderOrbit();
    } else if (!inJupiter) {
      orbitLayer.hidden = true;
      orbitLayer.inert = true;
      skyCanvas.inert = false;
      root.removeAttribute("data-space");
    }
    const first = sampleTime(comparison.comparison[0].time);
    const clock = first.split(" ").at(-1);
    const year = new Intl.DateTimeFormat("zh-CN", { timeZone: comparison.timeZone, year: "numeric" })
      .format(comparison.comparison[0].time);
    const caseLabel = comparison.city.name + " · " + year + "教学案例。";
    const picked = comparison.example ? selectedCity.name + "在这组日期缺少三者同框的时段。现用" + caseLabel : caseLabel;
    const explanation = [
      "拖动这晚的时间，对照参宿四、木星和月亮相对地平线的轨迹。",
      "每晚都用当地 " + clock + "。把背景恒星对齐后，各天体的位置与第一晚叠在同一张图上。",
      "跟着旁白拉远，比较月球绕地球和两颗行星绕太阳，再用两条视线解释星图上的位移。",
      "用同一组日期分别移动地球和木星，再用更长的轨迹找到木星两次转向的位置。",
      "仍用当地 " + clock + " 对齐星空。这一题只留两个亮点，用位置变化来判断。",
    ];
    el(".bm-step-title").textContent = clip.title;
    el(".bm-context").textContent = (inJupiter ? comparison.city.name + " · " : picked) + explanation[step];
    el(".bm-caption").textContent = clip.narration;
    voiceButton.textContent = inOrbit || inJupiter ? "播放空间引导" : step === 0 ? "开始语音引导" : "听这一步";
    el(".bm-status").textContent = "";
    root.toggleAttribute("data-jupiter", inJupiter);
    el(".smc-orbit-guide").hidden = !inOrbit && !inJupiter;
    el(".smc-orbit-stops").hidden = !inOrbit;
    el(".smc-jupiter-stops").hidden = !inJupiter;
    el(".smc-jupiter-hold").hidden = true;
    stationGroup.hidden = true;
    el(".smc-turn-key").hidden = true;
    el(".smc-quiz").hidden = !isQuiz;
    el(".smc-feedback").textContent = "";
    el("[data-retry]").hidden = true;
    const next = el("[data-next]");
    next.hidden = isQuiz;
    next.textContent = isQuiz ? "" : "下一步 · " + steps[step + 1];
    tabs.forEach((button, i) => button.setAttribute("aria-current", i === step ? "step" : "false"));
    if (inJupiter) {
      orbitModel ??= buildSkyMotionOrbit(comparison);
      if (!jupiterModel) {
        jupiterModel = buildJupiterMotion(comparison, orbitModel);
        jupiterTurns = turnsFor(jupiterModel.retrograde);
      }
      jupiterHeld = false;
      range.max = dateSteps;
      setJupiter(clip.sceneBeats[0], 1, 0, "observer");
      return;
    }
    const samples = series();
    range.max = samples.length - 1;
    el(".bm-timeline label").textContent = step === 0 ? "拖动一晚的时间" : "锁定当地钟点 · 拖动日期";
    el(".bm-ticks span:first-child").textContent = sampleTime(samples[0].time);
    el(".bm-ticks span:last-child").textContent = sampleTime(samples.at(-1).time);
    el(".smc-measure").textContent = step === 0 ? "相对当地地平线" : "相对背景恒星，离第一晚的位置有多远";
    update();
    scene.recenter();
  }

  function setPosition(index) {
    if (position === index) return;
    position = index;
    update();
  }

  function animate() {
    const playback = voice.getState();
    if (playback.state !== "playing") return;
    const clip = currentClip();
    if (clip.step === "jupiter") return animateJupiter(playback, clip.sceneBeats);
    if (clip.step === "orbit") {
      const index = Math.max(0, clip.sceneBeats.findLastIndex(({ at }) => at <= playback.currentTime));
      const beat = clip.sceneBeats[index];
      const nextTime = clip.sceneBeats[index + 1]?.at ?? playback.duration;
      const interval = nextTime - beat.at;
      const fade = beat.key === "return" ? Math.min(interval, 2.6) : interval;
      const progress = (length) => reduced.matches ? 1 : Math.max(0, Math.min(1, (playback.currentTime - beat.at) / Math.max(.1, length)));
      let date = beat.motionAt !== undefined
        ? Math.max(0, Math.min(1, (playback.currentTime - beat.motionAt) / (nextTime - beat.motionAt)))
        : beat.key === "ground" || beat.key === "pull-earth" ? 0 : 1;
      if (reduced.matches && beat.motionAt !== undefined && playback.currentTime >= beat.motionAt) date = 1;
      setOrbit(beat, progress(fade), date, beat.key === "return" && playback.currentTime >= beat.insetAt);
      frame = requestAnimationFrame(animate);
      return;
    }
    const nextHighlight = clip.highlights?.findLast(({ at }) => at <= playback.currentTime);
    const movement = clip.cues.find(({ action }) => action === "advance");
    let nextPosition = position;
    if (follow && movement && playback.currentTime >= movement.at) {
      const progress = reduced.matches ? 1 : Math.min(1, (playback.currentTime - movement.at) / movement.duration);
      nextPosition = Math.round(progress * Number(range.max));
    }
    if (highlight !== nextHighlight || position !== nextPosition) {
      highlight = nextHighlight;
      position = nextPosition;
      update();
    }
    frame = requestAnimationFrame(animate);
  }

  const voice = createVoicePlayer({
    loadingTimeout: 10000,
    onChange({ state }) {
      cancelAnimationFrame(frame);
      if (state !== "paused") el(".smc-jupiter-hold").hidden = true;
      if (state === "playing") animate();
      const spaceLesson = ["orbit", "jupiter"].includes(currentClip().step);
      voiceButton.textContent = { loading: "暂停加载", playing: "暂停旁白", paused: "继续听", error: "重试旁白",
        ended: spaceLesson ? "重听这段引导" : "再听一遍提示" }[voice.getState().state] ??
        (spaceLesson ? "播放空间引导" : step === 0 ? "开始语音引导" : "听这一步");
      el(".bm-status").textContent = state === "error" ? "旁白暂时无法播放，可以手动拖动时间继续。" :
        state === "loading" ? "正在加载旁白…" : "";
    },
    onEnd() {
      if (currentClip().step === "quiz") return;
      if (currentClip().step === "jupiter") {
        setJupiter(currentClip().sceneBeats.at(-1), 1, 1, undefined);
        return;
      }
      if (follow && currentClip().step !== "orbit") setPosition(Number(range.max));
      renderStep(step + 1);
      void voice.play(skyMotionCompareVoice[step]);
    },
  });

  function jump(index) {
    if (step === index) return;
    const state = voice.getState().state;
    voice.stop();
    renderStep(index);
    if (state === "playing" || state === "loading") void voice.play(skyMotionCompareVoice[step]);
  }
  voiceButton.onclick = () => {
    const { state } = voice.getState();
    if (state === "playing" || state === "loading") return voice.pause();
    if (state === "paused" || state === "error") { void voice.resume(); return; }
    if (currentClip().step !== "quiz") {
      follow = true;
      if (currentClip().step === "orbit") {
        setOrbit(currentClip().sceneBeats[0], 0, 0);
        orbitScene?.recenter();
      } else if (currentClip().step === "jupiter") {
        jupiterHeld = false;
        setJupiter(currentClip().sceneBeats[0], 1, 0, "observer");
        orbitScene?.recenter();
      } else setPosition(0);
    }
    if (matchMedia("(max-width: 690px)").matches) el(".bm-tools").scrollIntoView({ block: "start", behavior: "instant" });
    void voice.play(skyMotionCompareVoice[step]);
    for (const clip of skyMotionCompareVoice.slice(step + 1)) void narrationSource(clip.id).catch(() => {});
  };
  range.oninput = () => {
    follow = false;
    voice.pause();
    highlight = undefined;
    if (currentClip().step === "orbit") setOrbit(orbitBeat, orbitCamera, Number(range.value) / Number(range.max));
    else if (currentClip().step === "jupiter") {
      const fraction = Number(range.value) / dateSteps;
      const turn = jupiterTurn;
      const date = turn ? turn.dots[0].progress + (turn.dots[2].progress - turn.dots[0].progress) * fraction : fraction;
      const focusIndex = turn ? turn.dots.findIndex(({ progress }) =>
        Math.abs(progress - date) < (turn.dots[2].progress - turn.dots[0].progress) / dateSteps / 2) : -1;
      setJupiter(jupiterBeat, 1, date, jupiterBeat.key === "retrograde-sky" ? undefined : "current-ray",
        turn, focusIndex === -1 ? undefined : focusIndex);
    }
    else { position = Number(range.value); update(); }
  };
  const skyCanvas = el(".smc-sky");
  el(".smc-jupiter-hold button").onclick = () => { void voice.resume(); };
  skyCanvas.addEventListener("pointerdown", () => voice.pause());
  skyCanvas.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-"].includes(event.key)) voice.pause();
  });
  el("[data-next]").onclick = () => {
    jump(step + 1);
    el(".bm-tools").scrollIntoView({ block: "start", behavior: "instant" });
    voiceButton.focus({ preventScroll: true });
  };
  answers.forEach((button, index) => {
    button.onclick = () => {
      const still = quizOrder.indexOf("Betelgeuse"), moving = 1 - still;
      shown = true;
      const movement = comparison.comparison[position].positions.Jupiter.shift;
      el(".smc-feedback").textContent = (index === still ? "选对了。" : "两点的移动量给出了线索。") +
        letters[still] + " 是恒星参宿四，这几晚在背景星图里几乎留在原处。" + letters[moving] +
        " 是行星木星。到第 " + (position + 1) + " 晚，木星相对背景恒星挪了 " + degrees(movement) + "。";
      el("[data-retry]").hidden = false;
      update();
      el("[data-retry]").focus({ preventScroll: true });
    };
  });
  el("[data-retry]").onclick = () => {
    voice.stop();
    quizOrder = [...quizOrder].reverse();
    renderStep(skyMotionCompareVoice.findIndex(({ step }) => step === "quiz"));
    range.focus({ preventScroll: true });
  };
  select.onchange = () => {
    const chosen = options.find(({ id }) => id === select.value);
    if (!chosen || chosen === selectedCity) return;
    voice.stop();
    selectedCity = chosen;
    onChooseCity(chosen);
    loadCity(chosen);
    renderStep(step);
  };
  loadCity(city);
  const initialStep = Math.max(0, skyMotionCompareVoice.findIndex(({ step }) => step === startAt));
  renderStep(initialStep);
  void narrationSource(currentClip().id).catch(() => {});
  return () => {
    cancelAnimationFrame(frame);
    voice.dispose();
    orbitScene?.dispose();
    linkedScene?.dispose();
    scene.dispose();
    root.remove();
  };
}
