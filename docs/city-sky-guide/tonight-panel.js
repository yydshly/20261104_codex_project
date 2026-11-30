import { direction } from "./sky.js";
import { observationPlanAt, planComingNights } from "./tonight.js";
import { weatherObservation } from "./weather-observation-plan.js";
import { getObservingWeather } from "./observing-weather.js";

const formatters = new Map();

function dates(timeZone) {
  if (!formatters.has(timeZone)) {
    const locale = { timeZone, hourCycle: "h23" };
    formatters.set(timeZone, {
      day: new Intl.DateTimeFormat("zh-CN", { ...locale, month: "numeric", day: "numeric" }),
      time: new Intl.DateTimeFormat("zh-CN", { ...locale, hour: "2-digit", minute: "2-digit" }),
      calendar: new Intl.DateTimeFormat("en-CA", { ...locale, year: "numeric", month: "2-digit", day: "2-digit" }),
    });
  }
  return formatters.get(timeZone);
}

export function tonightTime(time, timeZone) {
  const { day, time: clock } = dates(timeZone);
  return day.format(time) + " " + clock.format(time);
}

export function tonightWindow({ windowStart, windowEnd, timeZone }) {
  const { day, time } = dates(timeZone);
  const start = day.format(windowStart), end = day.format(windowEnd);
  return start + " " + time.format(windowStart) + " 至 " + (start === end ? "" : end + " ") + time.format(windowEnd);
}

export function tonightDirection({ az, alt }) {
  return "朝" + direction(az) + "方，从地平线往上看约 " + Math.round(alt) + "°";
}

const messages = {
  visible: "这颗星此刻已升到合适高度。",
  daylight: "此刻是白昼，等入夜后再找。",
  twilight: "此刻天空还有暮光，等天色更暗。",
  low: "这颗星此刻靠近地平线，等它升高些。",
  below: "这颗星此刻在地平线下，可看它升起后的时段。",
};
const weatherLabels = {
  favorable: "天气较合适",
  mixed: "天气条件一般",
  poor: "天气不理想",
  unknown: "天气待定",
  "no-window": "星位条件不足",
};
const weatherColors = { favorable: "clear", mixed: "mixed", poor: "cloudy" };

export function observingWeatherText({ status, cloud, rainChance }) {
  const readings = [weatherLabels[status]];
  if (cloud !== null) readings.push("云量约 " + Math.round(cloud) + "%");
  if (rainChance !== null) readings.push("降水概率 " + Math.round(rainChance) + "%");
  return readings.filter(Boolean).join(" · ");
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

export function createTonightPanel(container, {
  cities, getCity, locate, onOpen, getSavedPlan, onSavePlan, onStartField, onReviewPlan, onShowPlanCode, onRestorePlan,
}) {
  container.className = "tonight-panel";
  container.setAttribute("aria-labelledby", "tonight-title");
  container.innerHTML = `
    <div class="tonight-heading"><h2 id="tonight-title">今晚认一颗星</h2>
      <p>从你所在城市出发，先认一颗容易找到的亮星。</p></div>
    <div class="tonight-controls">
      <label for="tonight-city">观测城市</label>
      <select id="tonight-city"></select>
      <button class="soft-button" id="tonight-locate" type="button">使用设备位置</button>
      <button class="soft-button" id="tonight-restore-plan" type="button">恢复计划</button>
    </div>
    <section class="field-plan" id="saved-field-plan" aria-labelledby="saved-plan-title" hidden>
      <div class="field-plan-copy"><h3 id="saved-plan-title">下次观星计划</h3><p id="saved-plan-summary"></p></div>
      <div class="tonight-actions">
        <button class="gold-button" id="saved-plan-field" type="button">现场找这颗星</button>
        <button class="soft-button" id="saved-plan-review" type="button">查看计划星图</button>
        <button class="soft-button" id="saved-plan-code" type="button" hidden>查看计划码</button>
      </div>
    </section>
    <section class="observing-weather" aria-labelledby="weather-nights-title">
      <h3 id="weather-nights-title">近四晚观星预报</h3>
      <p class="weather-summary" role="status"></p>
      <ul class="weather-list" role="list" aria-label="选择观测夜"></ul>
      <p class="weather-source"><a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener noreferrer">天气数据由 Open-Meteo 提供</a>
        <span id="weather-fetched"></span> <button class="soft-button" type="button" id="weather-retry" hidden>重试预报</button></p>
    </section>
    <div class="tonight-result" aria-live="polite">
      <p class="tonight-target"></p>
      <p class="tonight-conditions"></p>
      <p class="weather-summary" id="tonight-weather-detail"></p>
      <p class="fine" id="tonight-location-status" role="status"></p>
    </div>
    <div class="tonight-actions">
      <button class="gold-button" type="button" id="tonight-start">在观星台找这颗星</button>
      <button class="soft-button" type="button" id="tonight-save">保存观星计划</button>
    </div>`;
  const element = (selector) => container.querySelector(selector);
  const citySelect = element("#tonight-city");
  const locateButton = element("#tonight-locate");
  const openButton = element("#tonight-start");
  const saveButton = element("#tonight-save");
  const savedPanel = element("#saved-field-plan");
  const planCodeButton = element("#saved-plan-code");
  const fieldButton = element("#saved-plan-field");
  const homeFieldButton = document.getElementById("welcome-field-plan");
  const targetLabel = element(".tonight-target");
  const conditions = element(".tonight-conditions");
  const locationStatus = element("#tonight-location-status");
  const weatherSummary = element(".observing-weather .weather-summary");
  const weatherTime = element("#weather-fetched");
  const weatherRetry = element("#weather-retry");
  const weatherDetail = element("#tonight-weather-detail");
  const nightList = element(".weather-list");
  for (const city of cities) citySelect.add(new Option(city.name, city.id));
  const deviceOption = new Option("设备位置", "device");

  let city, plan, timer, entries, selectedNight;
  let forecast, weatherRequest, attemptedAt;
  let weatherFailed = false;
  let request = 0;

  const nightRows = Array.from({ length: 4 }, (_, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "weather-night";
    const date = document.createElement("span");
    const target = document.createElement("span");
    const status = document.createElement("span");
    button.append(date, target, status);
    item.append(button);
    nightList.append(item);
    button.onclick = () => {
      selectedNight = entries[index]?.astronomy.nightDate;
      renderSelection();
    };
    return { button, date, target, status };
  });

  function showSavedPlan() {
    const saved = getSavedPlan();
    savedPanel.hidden = !saved;
    homeFieldButton.hidden = !saved;
    planCodeButton.hidden = !saved || saved.city.id === "device";
    if (saved) {
      setText(homeFieldButton, "现场找" + saved.targetName);
      setText(element("#saved-plan-summary"), saved.city.name + " · " +
        tonightTime(new Date(saved.plannedAt), saved.city.timeZone ?? "Asia/Shanghai") +
        (saved.city.id === "device" ? " 设备时区 · " : " 当地时间 · ") + saved.targetName);
    }
  }

  function renderSelection() {
    const selected = entries.find(({ astronomy }) => astronomy.nightDate === selectedNight) ?? entries[0];
    const { astronomy, weather } = selected;
    selectedNight = astronomy.nightDate;
    plan = {
      ...observationPlanAt(city, astronomy, weather.time),
      ...(weather.status !== "unknown" && weather.status !== "no-window" && { weather }),
    };
    const { target, status, windowStart } = plan;
    const localLabel = city.id === "device" ? "设备时区" : city.name + "当地时间";
    citySelect.value = city.id;
    setText(targetLabel, target?.name ?? "这晚暂未找到合适的亮星");
    const current = selected === entries[0] ? messages[status] ?? "" : "已选择这晚。";
    setText(conditions, target && windowStart
      ? current + " 星位窗口 " + localLabel + " " + tonightWindow(plan) + "。 " + tonightDirection(target) +
        "（" + tonightTime(plan.recommendedTime, plan.timeZone) + "）。"
      : plan.hasDarkness
        ? "夜里没有找到满足仰角条件的亮星。可以换一座城市看看。"
        : "这一晚的剩余时间里，太阳没有低到推荐观星的高度。");
    const hasWeather = plan.weather && weather.windowStart && weather.windowEnd;
    const description = hasWeather
      ? "参考时段 " + tonightWindow({ ...weather, timeZone: plan.timeZone }) + " · " + observingWeatherText(weather) +
        "。光害、遮挡和局部云层需现场判断。"
      : target ? "目前按星位提供观测建议。光害、遮挡和局部云层需现场判断。" : "";
    setText(weatherDetail, description);
    openButton.hidden = !target;
    saveButton.hidden = !target;
    nightRows.forEach(({ button, date, target: label, status: badge }, index) => {
      const night = entries[index];
      button.hidden = !night;
      if (!night) return;
      const nightPlan = night.astronomy;
      const [, month, day] = nightPlan.nightDate.split("-");
      const time = night.weather.time ?? nightPlan.recommendedTime;
      setText(date, Number(month) + "/" + Number(day) + " 夜");
      setText(label, nightPlan.target && time
        ? nightPlan.target.name + " · " + tonightTime(time, nightPlan.timeZone)
        : "无推荐目标");
      setText(badge, weatherLabels[night.weather.status]);
      badge.dataset.weather = weatherColors[night.weather.status] ?? "unknown";
      button.setAttribute("aria-pressed", String(night === selected));
    });
  }

  function render() {
    const now = new Date();
    entries = planComingNights(city, now).map((astronomy) => ({ astronomy, weather: weatherObservation(astronomy, forecast, now) }));
    const later = entries.slice(1).find(({ weather }) => weather.status === "favorable");
    const status = city.id === "device"
      ? "按设备位置计算星位。选择预设城市可查看天气预报。"
      : weatherRequest
        ? "正在获取逐小时预报…"
        : weatherFailed
          ? "天气预报暂不可用。仍可按星位查看各晚时段。"
          : entries[0].weather.status === "poor" && later
            ? "当前这晚的预报条件不理想，可以选后面天气较合适的一晚。"
            : "同时参考星位窗口、预报云量和降水概率。";
    setText(weatherSummary, status);
    setText(weatherTime, forecast ? " · 获取于 " + tonightTime(forecast.fetchedAt, entries[0].astronomy.timeZone) : "");
    weatherRetry.hidden = !weatherFailed;
    renderSelection();
  }

  async function loadWeather() {
    if (city.id === "device" || weatherRequest) return;
    const controller = new AbortController();
    weatherRequest = controller;
    attemptedAt = Date.now();
    weatherFailed = false;
    render();
    try {
      const data = await getObservingWeather(city, { signal: controller.signal });
      if (weatherRequest === controller) forecast = data;
    } catch {
      if (weatherRequest === controller) {
        forecast = null;
        weatherFailed = true;
      }
    } finally {
      if (weatherRequest === controller) {
        weatherRequest = null;
        render();
      }
    }
  }

  function change(cityChoice) {
    if (!cityChoice) return;
    weatherRequest?.abort();
    weatherRequest = forecast = selectedNight = null;
    weatherFailed = false;
    city = cityChoice;
    if (city.id === "device" && !deviceOption.isConnected) citySelect.add(deviceOption);
    if (city.id === "device") render();
    else void loadWeather();
  }

  citySelect.onchange = () => {
    ++request;
    locateButton.disabled = false;
    locationStatus.textContent = "";
    if (citySelect.value !== "device") {
      deviceOption.remove();
      change(cities.find(({ id }) => id === citySelect.value));
    }
  };
  locateButton.onclick = async () => {
    const token = ++request;
    locateButton.disabled = true;
    locationStatus.textContent = "正在获取设备位置…";
    try {
      const deviceCity = await locate();
      if (token !== request) return;
      change(deviceCity);
      locationStatus.textContent = "时段采用设备时区。";
    } catch {
      if (token === request) locationStatus.textContent = "未取得设备位置，可以手动选择城市。";
    } finally {
      if (token === request) locateButton.disabled = false;
    }
  };
  openButton.onclick = () => {
    if (plan?.target) onOpen(city, plan);
  };
  saveButton.onclick = () => {
    if (!plan?.target || !onSavePlan(city, plan)) return;
    showSavedPlan();
    savedPanel.scrollIntoView({ block: "nearest" });
    fieldButton.focus({ preventScroll: true });
  };
  fieldButton.onclick = homeFieldButton.onclick = () => {
    const saved = getSavedPlan();
    if (saved) onStartField(saved);
  };
  element("#saved-plan-review").onclick = () => {
    const saved = getSavedPlan();
    if (saved) onReviewPlan(saved);
  };
  planCodeButton.onclick = () => {
    const saved = getSavedPlan();
    if (saved) onShowPlanCode(saved);
  };
  element("#tonight-restore-plan").onclick = () => onRestorePlan(showSavedPlan);
  weatherRetry.onclick = loadWeather;

  return {
    enter() {
      clearInterval(timer);
      const initialCity = getCity();
      if (initialCity.id !== "device") deviceOption.remove();
      locationStatus.textContent = initialCity.id === "device" ? "时段采用设备时区。" : "";
      locateButton.disabled = false;
      showSavedPlan();
      change(initialCity);
      timer = setInterval(() => {
        if (forecast && Date.now() - attemptedAt >= 15 * 60000 && !weatherFailed) void loadWeather();
        else render();
      }, 60000);
    },
    leave() {
      ++request;
      clearInterval(timer);
      weatherRequest?.abort();
      weatherRequest = null;
    },
    reveal() {
      container.scrollIntoView({ block: "start" });
      citySelect.focus({ preventScroll: true });
    },
  };
}

export function createSkyWeather({ button, openDialog, closeDialog, onPick }) {
  const minute = 60_000;
  const hour = 60 * minute;
  const cloudPreview = button.querySelector(".sky-weather-cloud");
  const tonightPreview = button.querySelector(".sky-weather-tonight");
  const doc = button.ownerDocument;
  let city, cityKey, forecast, request, timer, dialogView, entries;
  let renderedMinute, attemptedAt = -Infinity;
  let failed = false;

  function dialogOpen() {
    return dialogView?.panel.isConnected && dialogView.panel.closest("dialog")?.open;
  }

  function renderDialog() {
    if (!dialogOpen()) return;
    const { place, summary, fetched, retry, rows } = dialogView;
    const timeZone = entries[0].astronomy.timeZone;
    setText(place, city.name + (city.id === "device" ? " · 设备时区 · 天气按 0.05° 网格查询" : " · 当地时间"));
    setText(summary, request && !forecast
      ? "正在获取逐小时预报，可以先按星位选一晚。"
      : failed
        ? "预报暂不可用，仍可按星位选择观测时段。"
        : "选择一晚，将星图切到它的观测时刻。");
    setText(fetched, forecast ? " · 获取于 " + tonightTime(forecast.fetchedAt, timeZone) : "");
    retry.hidden = !failed;
    rows.forEach(({ row, date, label, timeWindow, status }, index) => {
      const { astronomy, weather } = entries[index];
      const [, month, day] = astronomy.nightDate.split("-");
      row.disabled = !weather.time || !astronomy.target;
      setText(date, Number(month) + "/" + Number(day) + " 夜");
      setText(label, row.disabled ? "没有合适的目标" : astronomy.target.name + " · " + tonightTime(weather.time, timeZone));
      setText(timeWindow, row.disabled ? "" : "时段 " + tonightWindow(weather.status === "unknown"
        ? astronomy : { ...weather, timeZone }));
      setText(status, observingWeatherText(weather));
      status.dataset.weather = weatherColors[weather.status] ?? "unknown";
    });
  }

  function render(force = false) {
    const now = new Date();
    const nextMinute = Math.floor(now.getTime() / minute);
    if (!force && renderedMinute === nextMinute) return;
    renderedMinute = nextMinute;
    const nights = planComingNights(city, now, 5);
    const parts = dates(nights[0].timeZone).calendar.formatToParts(now);
    const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const today = `${year}-${month}-${day}`;
    // Before dawn the astronomy planner can include the preceding evening. This view starts with today's evening.
    entries = nights.filter(({ nightDate }) => nightDate >= today).slice(0, 4)
      .map((astronomy) => ({ astronomy, weather: weatherObservation(astronomy, forecast, now) }));
    const current = forecast?.current;
    const hasCurrent = Number.isFinite(current?.cloud) && Math.abs(now - current.time) <= 90 * minute;
    const cloudHour = forecast?.hours.find(({ time }) => time <= now && now.getTime() < time.getTime() + hour);
    setText(cloudPreview, hasCurrent ? "当前云量约 " + Math.round(current.cloud) + "%"
      : cloudHour?.cloud != null ? "本小时云量约 " + Math.round(cloudHour.cloud) + "%"
        : request ? "云量加载中" : "云量待定");
    const status = entries[0].weather.status;
    setText(tonightPreview, "今晚" + weatherLabels[status]);
    tonightPreview.dataset.weather = weatherColors[status] ?? "unknown";
    renderDialog();
  }

  async function loadWeather() {
    if (!city || request) return;
    const controller = new AbortController();
    request = controller;
    attemptedAt = Date.now();
    failed = false;
    render(true);
    try {
      const data = await getObservingWeather(city, { signal: controller.signal });
      if (request === controller) forecast = data;
    } catch {
      if (request === controller) {
        forecast = null;
        failed = true;
      }
    } finally {
      if (request === controller) {
        request = null;
        render(true);
      }
    }
  }

  function update(place) {
    if (!place) return;
    const key = [place.id, place.lat, place.lon, place.timeZone].join("|");
    city = place;
    if (key !== cityKey) {
      request?.abort();
      request = forecast = null;
      failed = false;
      attemptedAt = -Infinity;
      renderedMinute = undefined;
      cityKey = key;
    }
    if (!timer) timer = setInterval(() => update(city), minute);
    const refreshAfter = failed ? 2 * minute : 15 * minute;
    if (!request && Date.now() - attemptedAt >= refreshAfter) void loadWeather();
    else render();
  }

  function choose(index) {
    if (!dialogOpen()) return;
    const { astronomy, weather: displayedWeather } = entries[index];
    if (!displayedWeather.time || !astronomy.target) return;
    const now = new Date();
    const weather = displayedWeather.time < now ? weatherObservation(astronomy, forecast, now) : displayedWeather;
    if (!weather.time) {
      render(true);
      return;
    }
    const selectedCity = city;
    const plan = {
      ...observationPlanAt(selectedCity, astronomy, weather.time),
      ...(weather.status !== "unknown" && { weather }),
    };
    closeDialog();
    onPick(selectedCity, plan);
  }

  button.onclick = () => {
    if (!city) return;
    openDialog("近四晚观星预报", `
      <section class="sky-weather-dialog" aria-label="观星预报">
        <p class="sky-weather-place"></p>
        <p class="weather-summary" role="status"></p>
        <ul class="weather-list" role="list" aria-label="选择观测夜"></ul>
        <p class="weather-source"><a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener noreferrer">天气数据由 Open-Meteo 提供</a><span class="sky-weather-fetched"></span></p>
        <p class="fine">云量和降水概率为模型估计。实际能否看到目标还取决于现场云层、光害和遮挡。</p>
        <button class="soft-button sky-weather-retry" type="button" hidden>重试预报</button>
      </section>`);
    const panel = doc.getElementById("dialog-body")?.querySelector(".sky-weather-dialog");
    if (!panel) return;
    const list = panel.querySelector(".weather-list");
    const rows = Array.from({ length: 4 }, (_, index) => {
      const item = doc.createElement("li");
      const row = doc.createElement("button");
      row.type = "button";
      row.className = "weather-night";
      const date = doc.createElement("span");
      const details = doc.createElement("span");
      const label = doc.createElement("span");
      const timeWindow = doc.createElement("small");
      timeWindow.className = "sky-weather-window";
      const status = doc.createElement("span");
      details.append(label, " ", timeWindow);
      row.append(date, details, status);
      item.append(row);
      list.append(item);
      row.onclick = () => choose(index);
      return { row, date, label, timeWindow, status };
    });
    dialogView = {
      panel,
      place: panel.querySelector(".sky-weather-place"),
      summary: panel.querySelector(".weather-summary"),
      fetched: panel.querySelector(".sky-weather-fetched"),
      retry: panel.querySelector(".sky-weather-retry"),
      rows,
    };
    dialogView.retry.onclick = loadWeather;
    if (!request && Date.now() - attemptedAt >= 15 * minute) void loadWeather();
    else render(true);
  };

  return {
    update,
    leave() {
      clearInterval(timer);
      timer = null;
      request?.abort();
      request = null;
      city = cityKey = forecast = null;
      if (dialogOpen()) closeDialog();
      dialogView = null;
    },
  };
}
