import { buildSkyCalendar, calendarShowerEvent, calendarSlotSky, geminidsRadiant, resolveCalendarEvent } from "./sky-calendar-data.js";
import { calendarLink, calendarSelectionTime } from "./sky-calendar-route.js";
import { getObservingWeather } from "./observing-weather.js";
import { tonightTime } from "./tonight-panel.js";
import { makeSky } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { frame, world } from "./perspective.js";
import { mountCalendarReminders } from "./calendar-reminders.js";

const dayLabel = (day) => `${Number(day.slice(5, 7))}月${Number(day.slice(8, 10))}日`;
const isGeminids = (event) => event?.shower === "geminids";

function drawSnapshot(canvas, sky, target, event) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const visible = target?.alt > 0;
  const view = visible
    ? { az: target.az, alt: target.alt / 2 + 2, fov: Math.max(62, target.alt + 36) }
    : { az: 180, alt: 26, fov: 82 };
  drawSky(canvas, sky, visible && event.kind === "moon" ? "Moon" : null, {
    compass: true, terrain: true, patterns: isGeminids(event) ? ["gemini"] : [],
  }, view, () => {});
  if (event.kind !== "shower" || !visible) return;
  const point = frame(view, width, height).project(world(target.az, target.alt));
  if (!point) return;
  const [x, y] = point, ctx = canvas.getContext("2d");
  ctx.save();
  ctx.strokeStyle = "#92e4dc";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.font = '12px "Microsoft YaHei", sans-serif';
  ctx.textAlign = "left";
  ctx.fillStyle = "#b7e8df";
  ctx.fillText("辐射点", x + 9, y + 4);
  ctx.restore();
}

export function mountCalendarPreview(host, { city, eventId, params = new URLSearchParams(), onExpand }) {
  const controller = new AbortController(), now = new Date();
  let calendar = buildSkyCalendar(city, { now });
  let forecast, weatherState = "loading", explicitNight = params.get("night");
  let event, night, time, sky, target, plannedEventId, disposeReminders;
  let selectionParams = params;
  const root = document.createElement("section");
  root.className = "cal-preview";
  root.setAttribute("aria-label", "天象速览");
  root.innerHTML = `<div class="cp-period"><strong></strong><span></span></div>
    <div class="cp-events" role="group" aria-label="选择天象"></div>
    <div class="cp-empty" hidden>该天象暂未收录。可以打开完整日历查看近期天象。</div>
    <div class="cp-details">
      <figure class="cp-sky"><canvas aria-hidden="true"></canvas><figcaption><span></span><h3></h3></figcaption></figure>
      <div class="cp-plan"><label>观测夜 <select aria-label="选择观测夜"></select></label><time></time></div>
      <p class="cp-local"></p><p class="cp-weather" role="status"></p>
      <details class="cp-reminders" hidden><summary>提醒我观测</summary><div></div></details>
    </div>
    <div class="cp-actions"><button type="button" class="soft-button" data-calendar>查看完整日历</button>
      <button type="button" class="gold-button" data-expand></button></div>`;
  host.replaceChildren(root);
  const el = (selector) => root.querySelector(selector);
  const canvas = el("canvas"), picks = el(".cp-events"), select = el("select"), reminders = el(".cp-reminders");
  const cityName = city.name, timeZone = calendar.timeZone;
  el(".cp-period strong").textContent = cityName;
  el(".cp-period span").textContent = `${dayLabel(calendar.startDay)} — ${dayLabel(calendar.endDay)}`;
  function selectEvent(id) {
    const list = calendar.events;
    event = id ? resolveCalendarEvent(city, id, calendar, now) : list.find(isGeminids) ?? list[0];
    if (event?.kind === "shower" && explicitNight && !event.nights.some((item) => item.day === explicitNight)) {
      event = calendarShowerEvent(city, event.id, { now, forecast });
    }
  }
  function updateReminders() {
    disposeReminders?.();
    disposeReminders = null;
    const holder = reminders.querySelector("div");
    holder.replaceChildren();
    if (reminders.open && !reminders.hidden) {
      explicitNight = night.day;
      selectionParams = new URLSearchParams({ night: night.day, at: String(+time) });
      disposeReminders = mountCalendarReminders(holder, {
        eventId: event.id, title: event.title, city, startsAt: time,
        guideUrl: calendarLink(city, event.id, "field", night.day, time),
      });
    }
  }
  function paint() {
    if (sky && event) drawSnapshot(canvas, sky, target, event);
  }
  const size = new ResizeObserver(paint);
  size.observe(canvas);
  function render() {
    for (const button of picks.children) button.setAttribute("aria-pressed", String(button.value === event?.id));
    const empty = !event;
    el(".cp-details").hidden = empty;
    el(".cp-empty").hidden = !empty;
    el("[data-expand]").hidden = empty;
    if (!event) return;
    night = event.nights.find((item) => item.day === explicitNight) ?? event.bestNight;
    time = calendarSelectionTime(selectionParams, night, timeZone) ?? event.instant;
    const dateLabel = tonightTime(time, timeZone);
    el("figcaption h3").textContent = event.title;
    const archived = !calendar.events.some((item) => item.id === event.id);
    const when = event.kind === "shower" ? "预计峰值" : "月相时刻";
    el("figcaption span").textContent = (archived ? `${event.day.slice(0, 4)} 年案例 · ` : "") + when + " " + tonightTime(event.instant, timeZone);
    const selectedClock = el("time");
    selectedClock.dateTime = time.toISOString();
    selectedClock.textContent = night ? "当地 " + dateLabel : "当地缺少合适的观测时段";
    el(".cp-plan label").hidden = !night;
    select.replaceChildren(...event.nights.map((n) =>
      new Option(dayLabel(n.day) + "晚" + (n.day === event.bestNight?.day ? " · 推荐" : ""), n.day, false, n.day === night?.day)));
    el(".cp-local").textContent = calendarSlotSky(city, event, time);
    const weather = forecast?.hours.find((item) => item.time <= time && time - item.time < 3600000);
    const readings = [];
    if (weather?.cloud != null) readings.push(`预报云量 ${weather.cloud}%`);
    if (weather?.rainChance != null) readings.push(`降水概率 ${weather.rainChance}%`);
    const near = time >= now && time - now < 4 * 86400000;
    el(".cp-weather").textContent = readings.length ? readings.join(" · ") :
      !near ? "暂无该时段天气预报。" : weatherState === "loading" ? "正在查询当地天气…" :
      weatherState === "error" ? "天气暂未取得，可先按星位选夜。" : "暂无该时段天气预报。";
    sky = makeSky(time, city);
    // Keep the small preview legible at phone sizes. The full guide draws the deeper catalogue.
    sky.visible = sky.visible.filter((object) => object.kind !== "恒星" || object.mag <= 3.8);
    if (isGeminids(event)) target = geminidsRadiant(time, city);
    else if (event.kind === "moon") target = sky.planets.find((p) => p.id === "Moon");
    else target = +time === +night?.time ? night : null;
    paint();
    reminders.hidden = !isGeminids(event) || !night || time <= now;
    if (reminders.hidden) reminders.open = false;
    const key = [event.id, night?.day, +time].join("/");
    if (key !== plannedEventId) {
      plannedEventId = key;
      updateReminders();
    }
    el("[data-expand]").textContent = isGeminids(event) ? "进入完整 3D 导览" : "查看天象详情";
  }
  function buildChoices() {
    const events = [...calendar.events];
    if (event && !events.some((item) => item.id === event.id)) events.push(event);
    for (const item of events) {
      const button = document.createElement("button");
      button.type = "button";
      button.value = item.id;
      const name = document.createElement("span"), day = document.createElement("small");
      name.textContent = item.title;
      day.textContent = `${Number(item.day.slice(5, 7))}/${Number(item.day.slice(8))}`;
      button.append(day, name);
      picks.append(button);
    }
  }
  picks.onclick = (ev) => {
    const button = ev.target.closest("button");
    if (!button || button.value === event?.id) return;
    explicitNight = null;
    selectionParams = new URLSearchParams();
    reminders.open = false;
    selectEvent(button.value);
    render();
  };
  select.onchange = () => {
    explicitNight = select.value;
    selectionParams = new URLSearchParams();
    render();
  };
  reminders.ontoggle = updateReminders;
  el("[data-calendar]").onclick = () => onExpand({});
  el("[data-expand]").onclick = () => onExpand({ eventId: event.id, night: night?.day, time, mode: "" });
  selectEvent(eventId);
  buildChoices();
  render();
  getObservingWeather(city, { signal: controller.signal }).then((result) => {
    if (controller.signal.aborted) return;
    forecast = result;
    weatherState = "ready";
    calendar = buildSkyCalendar(city, { now, forecast });
    selectEvent(event?.id ?? eventId);
    render();
  }, () => {
    if (controller.signal.aborted) return;
    weatherState = "error";
    render();
  });
  return () => {
    controller.abort();
    size.disconnect();
    reminders.ontoggle = null;
    disposeReminders?.();
    root.remove();
  };
}
