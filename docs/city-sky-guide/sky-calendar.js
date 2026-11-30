import { cities } from "./data/cities.js";
import { buildSkyCalendar, calendarShowerEvent, calendarSlotSky, resolveCalendarEvent } from "./sky-calendar-data.js";
import { calendarLink, calendarSelectionTime } from "./sky-calendar-route.js";
import { getObservingWeather } from "./observing-weather.js";
import { tonightTime } from "./tonight-panel.js";
import { mountGeminidsRehearsal } from "./geminids-rehearsal.js";
import { mountCalendarReminders } from "./calendar-reminders.js";

const escape = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[ch]);
const dayText = (key) => `${Number(key.slice(5, 7))}月${Number(key.slice(8))}日`;
const isGeminids = (event) => event?.id.startsWith("geminids-");
const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;
const icons = () => globalThis.lucide?.createIcons();

function dateTile(day) {
  return `<span class="cal-date"><small>${Number(day.slice(5, 7))}月</small><b>${day.slice(8, 10)}</b></span>`;
}

function eventRow(event, city) {
  const night = event.bestNight;
  const link = calendarLink(city, event.id, "", night?.day, night?.time);
  const slot = night ? tonightTime(night.time, city.timeZone) : "";
  const clock = slot.split(" ").at(-1);
  const suggestion = night ? `${dayText(night.day)}晚 · ${Number(clock.split(":")[0]) < 12 ? "次日 " : ""}${clock}` : "当地缺少合适时段";
  return `<a class="cal-row" href="${escape(link)}" data-calendar-preview aria-haspopup="dialog">
    ${dateTile(event.day)}
    <span class="cal-event-copy"><strong>${escape(event.title)}</strong><span>${escape(event.summary)}</span></span>
    <span class="cal-recommend"><small>${night?.weatherStatus === "poor" ? "天气欠佳" : night?.weatherStatus === "unknown" ? "按星位推荐" : "观测建议"}</small>${escape(suggestion)}${night?.cloud != null ? `<small class="cal-row-weather">云量 ${night.cloud}%</small>` : ""}</span>
    ${icon("chevron-right")}</a>`;
}

function feature(event, city) {
  const night = event.bestNight;
  return `<article class="cal-feature"><div><p class="cal-kicker">${icon("volume-2")} 语音星图预演</p>
    <h2>${escape(event.title)}</h2><p>从${escape(city.name)}的地平线找到双子座，认出辐射点，再用广角星图看一场流星雨模拟。</p>
    <a class="gold-button" data-calendar-preview aria-haspopup="dialog" href="${escape(calendarLink(city, event.id, "", night?.day, night?.time))}">${icon("orbit")} 预览这次天象</a></div>
    <div class="cal-peak"><small>预报峰值 · 当地时间</small><strong>${dayText(event.day)}</strong>
    <span>${escape(tonightTime(event.instant, city.timeZone).split(" ").at(-1))} 左右</span></div></article>`;
}

function listBody(calendar, city) {
  const geminids = calendar.events.find(isGeminids);
  return `${geminids ? feature(geminids, city) : ""}
    <div class="cal-section-title"><h2>未来三十天</h2><span>${dayText(calendar.startDay)} — ${dayText(calendar.endDay)}</span></div>
    <div class="cal-events">${calendar.events.map((event) => eventRow(event, city)).join("") || "<p>这段时间没有收录的天象。</p>"}</div>`;
}

function cityControls(city) {
  const choices = city.id === "device" ? [city, ...cities] : cities;
  return `<div class="cal-location"><label>${icon("map-pin")}<select aria-label="天象日历的观测城市">${choices.map((c) =>
    `<option value="${escape(c.id)}"${c.id === city.id ? " selected" : ""}>${escape(c.name)}</option>`).join("")}</select></label>
    <button type="button" data-locate>${icon("locate-fixed")} 当前位置</button></div>`;
}

function weatherAt(forecast, time) {
  return forecast?.hours.find((h) => h.time <= time && time - h.time < 3600000);
}

function slotWeather(forecast, time, pending, failed) {
  const hour = weatherAt(forecast, time);
  if (hour?.cloud != null) {
    const rain = hour.rainChance == null ? "" : `，降水概率 ${hour.rainChance}%`;
    return `${hour.cloud >= 80 ? "云层可能遮住大部分天空" : hour.cloud <= 35 ? "云量较少" : "可能有云遮挡"} · 云量 ${hour.cloud}%${rain}`;
  }
  if (pending) return "正在查询这个时段的云量…";
  if (failed) return "天气暂未取得，可按星位安排，出发前再看云量。";
  return "暂无这个时段的逐小时天气，临近出发再查看。";
}

function sourceLine(event) {
  return `<p class="cal-source">资料来源 <a target="_blank" rel="noreferrer" href="${escape(event.sourceUrl)}">${escape(event.sourceName)} ↗</a></p>`;
}

function compareNights(event, city) {
  const nearPeak = [...event.nights].sort((a, b) => b.score - a.score).slice(0, 3);
  return nearPeak.map((night) => {
    const weather = night.cloud == null ? "云量待预报" : `预报云量 ${night.cloud}%`;
    const moon = night.moonAlt < 0 ? "月亮在地平线下" : `月面照亮 ${night.moonPercent}%`;
    return `<a href="${escape(calendarLink(city, event.id, "", night.day, night.time))}">
      <strong>${dayText(night.day)}晚</strong><span>当地 ${escape(tonightTime(night.time, city.timeZone))} · 辐射点高 ${Math.round(night.alt)}°</span>
      <small>${moon} · ${weather}</small></a>`;
  }).join("");
}

export function mountSkyCalendar(host, { city, eventId, mode, params, locate, onChooseCity, onReturn, onSky, onMinimize }) {
  const controller = new AbortController(), now = new Date();
  const calendar = buildSkyCalendar(city, { now });
  let disposeRehearsal, disposeReminder;
  let refresh = () => {};
  const back = calendarLink(city);
  host.innerHTML = `<div class="cal-shell"><div class="cal-bar"><nav aria-label="天象日历路径"><a href="#sky">${icon("arrow-left")} 观星台</a>
    ${eventId ? `<span>/</span><a href="${escape(back)}">天象日历</a>` : ""}</nav><button class="cal-minimize" type="button" aria-haspopup="dialog">${icon("minimize-2")} 收起为浮窗</button>${cityControls(city)}</div>
    <p class="cal-location-status" role="status"></p><div class="cal-content"></div></div>`;
  const body = host.querySelector(".cal-content");
  if (params.get("city") === "device" && (!params.has("lat") || !params.has("lon") || city.id !== "device")) {
    host.querySelector(".cal-location-status").textContent = "此设备缺少原预约地点，暂按" + city.name + "显示。可点「当前位置」重新计算。";
  }
  host.querySelector('nav a[href="#sky"]').onclick = onReturn;
  host.querySelector(".cal-minimize").onclick = onMinimize;
  function changeCity(next) {
    if (!next || controller.signal.aborted) return;
    onChooseCity(next);
    const destination = calendarLink(next, eventId ?? "", mode ?? "", params.get("night") ?? "");
    if (location.hash === destination) host.querySelector(".cal-location-status").textContent = "已按当前观测位置显示。";
    else location.hash = destination;
  }
  host.querySelector("select").onchange = (ev) => changeCity(cities.find((c) => c.id === ev.target.value));
  host.querySelector("[data-locate]").onclick = async (ev) => {
    const button = ev.currentTarget, status = host.querySelector(".cal-location-status");
    status.textContent = "正在获取设备位置…";
    button.disabled = true;
    try { changeCity(await locate()); } catch {
      if (!controller.signal.aborted) status.textContent = "未取得定位，可以在城市列表中选择观测地点。";
    } finally { if (!controller.signal.aborted) button.disabled = false; }
  };

  if (!eventId) {
    body.innerHTML = `<header class="cal-heading"><h1>天象日历</h1><p>从${escape(city.name)}看未来三十天的流星雨与月相。</p></header>
      <div class="cal-list-body">${listBody(calendar, city)}</div><p class="cal-footnote" role="status">正在查询近期天气…</p>`;
    refresh = (forecast, failed) => {
      const list = body.querySelector(".cal-list-body");
      const focused = list.contains(document.activeElement) ? document.activeElement.getAttribute("href") : null;
      if (forecast) list.innerHTML = listBody(buildSkyCalendar(city, { now, forecast }), city);
      if (focused) [...list.querySelectorAll("a")].find((a) => a.hash.split("?")[0] === focused.split("?")[0])?.focus({ preventScroll: true });
      body.querySelector(".cal-footnote").textContent = failed
        ? "天气暂未取得。观测建议依据当地星位与月光，出发前请再查云量。"
        : "近期时段结合逐小时天气；较远日期依据当地星位与月光，出发前请再查云量。";
      icons();
    };
  } else {
    let event = resolveCalendarEvent(city, eventId, calendar, now);
    // A saved observing night can outlive its place in the rolling list.
    if (event?.kind === "shower" && params.has("night") && !event.nights.some((n) => n.day === params.get("night")))
      event = calendarShowerEvent(city, event.id, { now }) ?? event;
    if (!event) {
      body.innerHTML = `<header class="cal-heading"><h1>这次天象不在当前日历中</h1><a class="soft-button" href="${escape(back)}">查看未来三十天</a></header>`;
    } else {
      const night = event.nights.find((n) => n.day === params.get("night")) ?? event.bestNight;
      const time = calendarSelectionTime(params, night, city.timeZone) ?? event.instant;
      const field = mode === "field", gem = isGeminids(event);
      const archive = !calendar.events.some((item) => item.id === event.id);
      body.innerHTML = `<header class="cal-heading"><p class="cal-kicker">${escape(city.name)} · ${field ? "现场指南" : archive ? "天象案例" : "当地观测指南"}</p>
        <h1>${escape(event.title)}</h1><p>${field && gem ? "到开阔、背向灯光的地方。先用星图辨认方向，再放下手机，用肉眼看一大片天空。" : escape(event.summary)}</p></header>
        ${field && gem ? `<details class="cal-booked"><summary>查看预约 · ${escape(city.name)} ${escape(tonightTime(time, city.timeZone))}</summary>` : ""}
        <section class="cal-plan" aria-label="观测时间和条件">
          <div><small>${event.kind === "shower" ? "预计峰值" : "月相时刻"} · 当地时间</small><strong>${escape(tonightTime(event.instant, city.timeZone))}</strong></div>
          <div>${night ? `<label for="cal-night">选择观测夜</label><select id="cal-night">${event.nights.filter((n) => n.time).map((n) =>
            `<option value="${n.day}"${n.day === night.day ? " selected" : ""}>${dayText(n.day)}晚${n.day === event.bestNight?.day ? " · 建议" : ""}</option>`).join("")}</select>` : "<small>观测条件</small><strong>未找到合适时段</strong>"}</div>
          <div><small>${night ? "计划时刻" : "演示时刻"} · 当地时间</small><strong>${escape(tonightTime(time, city.timeZone))}</strong></div>
        </section>
        ${event.kind === "shower" ? `<p class="cal-period">活动期 ${event.startDay.slice(0, 4)}年${dayText(event.startDay)}至${event.endDay.slice(0, 4) !== event.startDay.slice(0, 4) ? event.endDay.slice(0, 4) + "年" : ""}${dayText(event.endDay)}</p>` : ""}
        <p class="cal-reason">${escape(calendarSlotSky(city, event, time))}</p>
        <p class="cal-weather" role="status"></p>
        ${field && gem ? "</details>" : ""}
        ${!field && event.kind === "shower" && event.nights.length > 1
          ? `<details class="cal-compare"><summary>比较适合观测的几个夜晚</summary><div>${compareNights(event, city)}</div></details>` : ""}
        ${gem ? `<div class="cal-detail-actions">${!field && night && time > now ? '<button type="button" class="soft-button" data-remind-jump>提醒我观测 ↓</button>' : ""}
          <a class="soft-button" href="${escape(calendarLink(city, event.id, field ? "" : "field", night?.day, time))}">${field ? "回到预演" : "到现场怎么看"}</a></div>
          <div data-rehearsal></div><section class="cal-reminders" data-reminders aria-label="订阅这次观测提醒"></section>` : ""}
        ${!gem && night && event.kind === "moon" ? '<button type="button" class="soft-button" data-sky>打开这晚的星图</button>' : ""}
        ${sourceLine(event)}`;
      body.querySelector("#cal-night")?.addEventListener("change", (ev) => {
        const chosen = event.nights.find((n) => n.day === ev.target.value);
        location.hash = calendarLink(city, event.id, mode ?? "", chosen.day, chosen.time);
      });
      body.querySelector("[data-sky]")?.addEventListener("click", () => onSky(time, night.alt == null ? null : "Moon"));
      refresh = (forecast, failed) => {
        body.querySelector(".cal-weather").textContent = slotWeather(forecast, time, false, failed);
        if (forecast && !archive && night) {
          const updated = buildSkyCalendar(city, { now, forecast }).events.find((item) => item.id === event.id);
          if (updated?.nights.some((n) => n.day === night.day)) {
            event = updated;
            for (const option of body.querySelectorAll("#cal-night option")) {
              option.textContent = dayText(option.value) + "晚" + (option.value === updated.bestNight?.day ? " · 建议" : "");
            }
            const comparison = body.querySelector(".cal-compare > div");
            if (comparison) comparison.innerHTML = compareNights(updated, city);
          }
        }
      };
      body.querySelector(".cal-weather").textContent = slotWeather(null, time, true, false);
      if (gem) {
        disposeRehearsal = mountGeminidsRehearsal(body.querySelector("[data-rehearsal]"), { city, time, field, event });
        const reminders = body.querySelector("[data-reminders]");
        if (night) {
          disposeReminder = mountCalendarReminders(reminders, { eventId: event.id, title: event.title, city, startsAt: time,
            guideUrl: calendarLink(city, event.id, "field", night.day, time) });
          body.querySelector("[data-remind-jump]")?.addEventListener("click", () => {
            reminders.scrollIntoView({ block: "center", behavior: "instant" });
            reminders.querySelector("button:not(:disabled), a, input, select")?.focus({ preventScroll: true });
          });
        } else reminders.hidden = true;
      }
    }
  }
  icons();
  getObservingWeather(city, { signal: controller.signal }).then((forecast) => {
    if (!controller.signal.aborted) refresh(forecast, false);
  }, () => { if (!controller.signal.aborted) refresh(null, true); });
  return () => {
    controller.abort();
    disposeRehearsal?.();
    disposeReminder?.();
    host.replaceChildren();
  };
}
