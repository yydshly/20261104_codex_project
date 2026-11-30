import { cities } from "./data/cities.js";
import { betelgeuseMotionVoice } from "./data/betelgeuse-motion-voice.js";
import { betelgeuseSeasonTime, buildBetelgeuseMotion } from "./betelgeuse-motion-data.js";
import { mountBetelgeuseMotionScene } from "./betelgeuse-motion-scene.js";
import { betelgeuseTonight, loadBetelgeuseWeather } from "./betelgeuse-observation.js";
import { observingWeatherText, tonightDirection, tonightTime, tonightWindow } from "./tonight-panel.js";
import { calendarAt, cityClock, cityWallHour } from "./tonight.js";
import { createVoicePlayer } from "./voice-controls.js";
import { narrationSource } from "./narration.js";

const labels = ["一晚的星移", "半年后", "肉眼看什么", "今晚去哪找"];

export function mountBetelgeuseMotion(host, { city, locate, onChooseCity, onObserve }) {
  host.innerHTML = `
    <article class="bm-lesson" aria-labelledby="bm-title">
      <header class="bm-header">
        <div><h2 id="bm-title">参宿四在天空中怎么移动？</h2><p>跟住猎户座肩膀上的橙红色亮星，看看一晚和半年有多大不同。</p></div>
        <div class="bm-place"><label>观测地点 <select aria-label="参宿四观测城市"></select></label>
          <button type="button" class="soft-button" data-locate>使用当前位置</button></div>
      </header>
      <p class="bm-place-status" role="status"></p>
      <nav class="bm-steps" aria-label="参宿四练习步骤"></nav>
      <div class="bm-tools">
        <div><h3 class="bm-step-title"></h3><p class="bm-context"></p></div>
        <button type="button" class="gold-button" data-voice>开始语音引导</button>
      </div>
      <p class="bm-cue" aria-live="polite" hidden></p>
      <section class="bm-tonight" aria-label="今晚找参宿四" hidden>
        <h3></h3><p data-when></p><p data-window></p><p data-weather role="status"></p>
        <button class="soft-button" data-observe type="button">到观星台找参宿四</button>
      </section>
      <div class="bm-scene"></div>
      <div class="bm-timeline">
        <label for="bm-time-range"></label><output for="bm-time-range"></output>
        <input type="range" id="bm-time-range" min="0" step="1">
        <div class="bm-ticks"></div>
      </div>
      <div class="bm-eye" aria-label="对照同一方向的天空" role="group" hidden>
        <button class="soft-button" type="button" data-view="map">标准星图</button>
        <button class="soft-button" type="button" data-view="naked" data-light="clear">肉眼 · 较暗天空</button>
        <button class="soft-button" type="button" data-view="naked" data-light="city">肉眼 · 城市灯光</button>
        <button class="soft-button" type="button" data-view="naked" data-light="cloud">肉眼 · 厚云</button>
        <p>对照使用同一地点、时刻和方向。肉眼画面为示意，出门时请结合云层和视野遮挡。</p>
      </div>
      <div class="bm-footer">
        <p class="bm-caption"></p>
        <button class="soft-button" type="button" data-next></button>
      </div>
      <p class="bm-status" role="status"></p>
      <a class="soft-button bm-compare-link" href="#learn/stars/motion/compare">继续练习 · 对照参宿四、木星和月亮 →</a>
    </article>`;
  const root = host.querySelector(".bm-lesson");
  const el = (selector) => root.querySelector(selector);
  const scene = mountBetelgeuseMotionScene(el(".bm-scene"), {
    onMove() { cameraControlled = true; },
    onRecenter() { cameraControlled = false; },
  });
  const timeline = el(".bm-timeline"), controls = el(".bm-tools");
  el(".bm-ground").after(timeline);
  const voiceButton = el("[data-voice]"), range = el("#bm-time-range");
  const citySelect = el(".bm-place select"), eye = el(".bm-eye"), tonight = el(".bm-tonight"), next = el("[data-next]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let selectedCity = city;
  let example = buildBetelgeuseMotion(city);
  let times = example.track.map(({ time }) => time);
  let step = 0, value = 0, viewMode = "map", visibilityCondition = "city";
  let followNarration = true, plan, planNow, weatherRequest, animation = 0, disposed = false;
  let activeCue, cameraControlled = false;
  let tonightForCity, weatherStatus = "", locationVersion = 0;

  function updateCities() {
    const options = selectedCity.id === "device" ? [selectedCity, ...cities] : cities;
    citySelect.replaceChildren(...options.map((option) =>
      new Option(option.name, option.id, false, option.id === selectedCity.id)));
  }
  const steps = labels.map((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => jump(index);
    el(".bm-steps").append(button);
    return button;
  });
  const displayDate = (date) => tonightTime(date, example.timeZone);

  function updateScene() {
    const observe = step === 3;
    const date = step === 0 ? times[value] : step === 1 ? betelgeuseSeasonTime(example, value) :
      observe ? plan.recommendedTime ?? planNow : example.baseline;
    const place = observe ? selectedCity : example.city;
    const focus = activeCue?.focus ?? "";
    scene.update({ city: place, date, samples: step === 0 ? times : [], orbitStart: example.baseline,
      step: betelgeuseMotionVoice[step].step, viewMode, visibilityCondition, focus });
    root.dataset.focus = focus;
    if (step <= 1) {
      range.value = value;
      const time = displayDate(date);
      el(".bm-timeline output").textContent = time;
      range.setAttribute("aria-valuetext", place.name + "当地时间 " + time);
    }
    for (const button of eye.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.view === viewMode &&
        (viewMode === "map" || button.dataset.light === visibilityCondition)));
    }
  }

  function setValue(index) {
    if (value === index) return;
    value = index;
    updateScene();
  }
  function renderPlan() {
    const recommended = plan.recommendedTime;
    tonight.querySelector("h3").textContent = selectedCity.name + " · 今晚找参宿四";
    tonight.querySelector("[data-when]").textContent = recommended
      ? "当地时间 " + tonightTime(recommended, plan.timeZone) + "，" + tonightDirection(plan.target) + "。"
      : "今晚暂无合适的观测时段。" + (plan.hasDarkness ? "天色够暗时，参宿四没有升到适合寻找的高度。" : "剩余观测时段没有足够暗的天空。");
    tonight.querySelector("[data-window]").textContent = recommended ? "按星位算出的观测窗口 " + tonightWindow(plan) + "（当地时间）。" : "";
    tonight.querySelector("[data-weather]").textContent = weatherStatus;
    tonight.querySelector("[data-observe]").textContent = recommended ? "在观星台查看这个时段" : "到观星台查看当地星空";
  }

  function preparePlan() {
    if (tonightForCity === selectedCity && plan) return;
    weatherRequest?.abort();
    const city = selectedCity, now = new Date();
    planNow = now;
    tonightForCity = city;
    const clock = cityClock(city.timeZone);
    const localDate = calendarAt(clock, now);
    const localNoon = cityWallHour(clock, localDate);
    // Before noon, use this civil evening instead of the tail of the previous night.
    plan = betelgeuseTonight(city, new Date(Math.max(+now, localNoon)));
    weatherStatus = plan.recommendedTime ? "正在查这个时段的云量和降水预报…" : "";
    if (!plan.recommendedTime) return;
    const request = new AbortController();
    weatherRequest = request;
    loadBetelgeuseWeather(city, plan, { now, signal: request.signal }).then((updated) => {
      if (request.signal.aborted) return;
      plan = updated;
      const weather = plan.weather;
      weatherStatus = weather?.status && weather.status !== "unknown"
        ? observingWeatherText(weather) + "。云层和遮挡以现场为准。"
        : "暂无可靠的天气判断。上述时段来自星位推算。";
      if (step === 3) { renderPlan(); updateScene(); }
    }, () => {
      if (request.signal.aborted) return;
      weatherStatus = "天气暂未取得。上述时段来自星位推算。";
      if (step === 3) renderPlan();
    });
  }

  function setCue(cue) {
    activeCue = cue;
    const note = el(".bm-cue");
    note.hidden = !cue;
    note.textContent = cue?.caption ?? "";
  }

  function selectStep(index, keepCamera = false) {
    cancelAnimationFrame(animation);
    step = index;
    value = 0;
    viewMode = "map";
    visibilityCondition = "city";
    followNarration = true;
    cameraControlled = keepCamera;
    setCue(null);
    if (step === 3) { preparePlan(); renderPlan(); }
    const clip = betelgeuseMotionVoice[step];
    steps.forEach((button, i) => button.setAttribute("aria-current", i === step ? "step" : "false"));
    el(".bm-step-title").textContent = clip.title;
    const context = [
      "拖到" + displayDate(example.nightEnd) + "，看参宿四如何从东方升高，走到" + example.crossingDirection + "方附近。",
      "当地钟点保持不变。拖动日期，从" + displayDate(example.baseline) + "到" + displayDate(example.halfYear) + "。",
      "回到" + displayDate(example.baseline) + "，用同一个取景对照星图和肉眼观感。",
      plan?.recommendedTime ? "画面推算到建议观测时刻，可用腰带三星在现场辨认。" : "画面显示当地此刻推算的星位。",
    ];
    const place = step === 3 ? selectedCity : example.city;
    el(".bm-context").textContent = (step === 3 ? "" : place.name + " · 教学案例 · 当地时间。") +
      (step < 3 && example.example ? selectedCity.name + "的今晚安排会在最后显示。" : "") + context[step];
    el(".bm-caption").textContent = clip.narration;
    el(".bm-status").textContent = "";
    timeline.hidden = step > 1;
    eye.hidden = step !== 2;
    tonight.hidden = step !== 3;
    next.hidden = step === 3;
    next.textContent = step < 3 ? "下一步 · " + labels[step + 1] : "";
    voiceButton.textContent = step === 0 ? "开始语音引导" : "从这一步听";
    if (step <= 1) {
      range.max = String(step === 0 ? times.length - 1 : example.seasonDays);
      el(".bm-timeline label").textContent = step === 0 ? "拖动一晚的时间" : "锁定钟点，拖动日期";
      const ticks = step === 0
        ? [times[0], example.baseline, times.at(-1)]
        : [example.baseline, example.halfYear];
      el(".bm-ticks").replaceChildren(...ticks.map((date) => {
        const label = document.createElement("span");
        label.textContent = displayDate(date);
        return label;
      }));
    }
    updateScene();
    if (!keepCamera) scene.recenter();
  }

  function renderAudio() {
    cancelAnimationFrame(animation);
    if (disposed) return;
    const { state, currentTime } = voice.getState();
    if (state !== "playing") return;
    const { advance, cues } = betelgeuseMotionVoice[step];
    const cue = cues.findLast(({ at }) => currentTime >= at);
    const newCue = cue !== activeCue;
    const oldValue = value;
    const oldView = viewMode + visibilityCondition;
    if (newCue) setCue(cue);
    if (followNarration) {
      if (advance && currentTime >= advance.at) {
        const progress = reducedMotion.matches ? 1 : Math.min(1, (currentTime - advance.at) / advance.duration);
        value = Math.round(progress * Number(range.max));
      }
      const appearance = cues.findLast(({ at, appearance }) => appearance && currentTime >= at)?.appearance;
      if (appearance) {
        viewMode = "naked";
        visibilityCondition = appearance;
      }
    }
    if (newCue || oldValue !== value || oldView !== viewMode + visibilityCondition) updateScene();
    if (newCue && cue?.recenter && followNarration && !cameraControlled) scene.recenter();
    animation = requestAnimationFrame(renderAudio);
  }

  const voice = createVoicePlayer({
    loadingTimeout: 10000,
    onChange({ state }) {
      cancelAnimationFrame(animation);
      if (state === "playing") renderAudio();
      voiceButton.textContent = { loading: "暂停加载", playing: "暂停旁白", paused: "继续听", error: "重试旁白",
        ended: "再听一遍" }[state] ?? (step === 0 ? "开始语音引导" : "从这一步听");
      el(".bm-status").textContent = state === "error" ? "旁白暂时无法播放，可以拖动时间或继续下一步。" :
        state === "loading" ? "正在加载旁白…" : "";
    },
    onEnd() {
      if (followNarration && step <= 1) setValue(Number(range.max));
      if (step < labels.length - 1) {
        selectStep(step + 1, cameraControlled);
        void voice.play(betelgeuseMotionVoice[step]);
      } else el(".bm-status").textContent = "导览结束。可以重看任一步，或到观星台继续观察。";
    },
  });

  function jump(index) {
    if (step === index) return;
    const wasPlaying = ["playing", "loading"].includes(voice.getState().state);
    voice.stop();
    selectStep(index);
    if (wasPlaying) void voice.play(betelgeuseMotionVoice[step]);
  }
  voiceButton.onclick = () => {
    const { state } = voice.getState();
    if (state === "playing" || state === "loading") return voice.pause();
    if (state === "paused" || state === "error") { void voice.resume(); return; }
    if (matchMedia("(max-width: 690px)").matches) controls.scrollIntoView({ block: "start", behavior: "instant" });
    if (state === "ended") selectStep(0);
    if (step <= 1) setValue(0);
    if (step === 2) { viewMode = "map"; updateScene(); }
    followNarration = true;
    void voice.play(betelgeuseMotionVoice[step]);
    for (const clip of betelgeuseMotionVoice.slice(step + 1)) void narrationSource(clip.id).catch(() => {});
  };
  range.oninput = () => {
    followNarration = false;
    cameraControlled = true;
    voice.pause();
    setCue(null);
    value = Number(range.value);
    updateScene();
  };
  eye.onclick = (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    followNarration = false;
    voice.pause();
    setCue(null);
    viewMode = button.dataset.view;
    visibilityCondition = button.dataset.light ?? "city";
    updateScene();
  };
  next.onclick = () => {
    jump(step + 1);
    controls.scrollIntoView({ block: "start", behavior: "instant" });
    voiceButton.focus({ preventScroll: true });
  };
  tonight.querySelector("[data-observe]").onclick = () => onObserve(selectedCity, plan);

  function changeCity(newCity) {
    if (disposed) return;
    ++locationVersion;
    voice.stop();
    selectedCity = newCity;
    example = buildBetelgeuseMotion(newCity);
    times = example.track.map(({ time }) => time);
    onChooseCity(newCity);
    updateCities();
    selectStep(step);
  }
  citySelect.onchange = () => {
    const chosen = cities.find((place) => place.id === citySelect.value);
    if (chosen) changeCity(chosen);
  };
  el("[data-locate]").onclick = async (event) => {
    const button = event.currentTarget, status = el(".bm-place-status");
    const requestVersion = locationVersion;
    button.disabled = true;
    status.textContent = "正在获取设备位置…";
    try {
      const located = await locate();
      if (!disposed && locationVersion === requestVersion) changeCity(located);
      status.textContent = "";
    } catch {
      if (!disposed && locationVersion === requestVersion) status.textContent = "未取得设备位置，可以继续使用所选城市。";
      else status.textContent = "";
    } finally { if (!disposed) button.disabled = false; }
  };
  const onHide = () => { if (document.hidden) voice.pause(); };
  document.addEventListener("visibilitychange", onHide);
  updateCities();
  selectStep(0);
  void narrationSource(betelgeuseMotionVoice[0].id).catch(() => {});
  return () => {
    disposed = true;
    weatherRequest?.abort();
    cancelAnimationFrame(animation);
    document.removeEventListener("visibilitychange", onHide);
    voice.dispose();
    scene.dispose();
    root.remove();
  };
}
