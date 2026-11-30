const minute = 60_000;
const guideCache = "xingye-device-reminder-guides-v1";
const leads = [[30, "提前 30 分钟"], [1440, "提前一天"], [0, "观测时段开始时"]];
const localDate = (time, zone) => new Intl.DateTimeFormat("zh-CN", {
  timeZone: zone, month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
}).format(time);
const calendarTime = (time) => new Date(time).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const escapeText = (text) => String(text).replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/([;,])/g, "\\$1");

function foldLine(line) {
  const bytes = new TextEncoder();
  let result = "", used = 0;
  for (const ch of line) {
    const length = bytes.encode(ch).length;
    if (used + length > 75) { result += "\r\n "; used = 1; }
    result += ch;
    used += length;
  }
  return result;
}

export function makeReminderCalendar({ title, city, startsAt, endsAt, guideUrl, slot, lead, now = Date.now() }) {
  const starts = new Date(startsAt).getTime();
  const ends = new Date(endsAt ?? starts + 60 * minute).getTime();
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Xingye//Sky Calendar//ZH", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", "UID:" + slot + "@xingye-calendar", "DTSTAMP:" + calendarTime(now),
    "DTSTART:" + calendarTime(starts), "DTEND:" + calendarTime(ends > starts ? ends : starts + 60 * minute),
    "SUMMARY:" + escapeText(title + " · " + city.name), "LOCATION:" + escapeText(city.name),
    "DESCRIPTION:" + escapeText("找一片开阔、避开灯光的天空，用肉眼看大范围。打开现场指南\n" + guideUrl),
    "URL:" + guideUrl, "BEGIN:VALARM", "TRIGGER:" + (lead ? "-PT" + lead + "M" : "PT0M"),
    "ACTION:DISPLAY", "DESCRIPTION:" + escapeText("观测提醒 · " + title + " · " + city.name),
    "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ].map(foldLine).join("\r\n") + "\r\n";
}

function applicationKey(key) {
  const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}

function devicePlace(guide) {
  const params = new URLSearchParams(guide?.split("?")[1] || "");
  if (!params.has("lat") || !params.has("lon") || !params.get("tz")) return null;
  return [Number(params.get("lat")).toFixed(2), Number(params.get("lon")).toFixed(2), params.get("tz")].join(",");
}

// A read/write transaction also gives simultaneous tabs the same random ID.
function localPlaceId(place) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("xingye-reminder-places", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("places");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const transaction = database.transaction("places", "readwrite");
      const records = transaction.objectStore("places");
      let id;
      const lookup = records.get(place);
      lookup.onsuccess = () => {
        id = lookup.result;
        if (!id) {
          id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
          records.add(id, place);
        }
      };
      transaction.oncomplete = () => { database.close(); resolve(id); };
      transaction.onabort = () => { database.close(); reject(transaction.error); };
    };
  });
}

let lastCacheCheck = 0;
async function pruneDeviceGuides(cache) {
  const current = Date.now();
  if (current - lastCacheCheck < 6 * 60 * minute) return;
  lastCacheCheck = current;
  for (const key of await cache.keys()) {
    const stored = await cache.match(key);
    if (!stored) continue;
    const at = Number(new URLSearchParams((await stored.text()).split("?")[1]).get("at"));
    if (at && at < current - 36 * 60 * minute) await cache.delete(key);
  }
}

export function mountCalendarReminders(container, { eventId, title, city, startsAt, endsAt, guideUrl }) {
  const starts = new Date(startsAt).getTime();
  const url = new URL(guideUrl, document.baseURI);
  const params = new URLSearchParams(url.hash.slice(url.hash.indexOf("?") + 1));
  const year = /^geminids-(\d{4})$/.exec(eventId)?.[1] || /^#calendar\/geminids-(\d{4})\//.exec(url.hash)?.[1];
  const night = params.get("night");
  if (!Number.isFinite(starts) || !year || !/^\d{4}-\d\d-\d\d$/.test(night) ||
      url.origin !== location.origin || params.get("city") !== city.id) {
    container.textContent = "请选择有观测时段的夜晚再设置提醒。";
    return () => {};
  }
  const baseSlot = ["geminids", year, city.id, night].join(".");
  const place = city.id === "device" ? devicePlace(url.hash) : null;
  let slot = baseSlot, activeSlot = baseSlot;
  // The device's coordinates stay in its own browser, including when a push is scheduled.
  const serverGuide = city.id === "device" ? url.hash.split("?")[0] + "?" + new URLSearchParams({
    city: "device", night, at: params.get("at"),
  }) : url.hash;
  let changed = false, registration, subscription, publicKey, active = false, busy = false, subscribedAt;
  const root = document.createElement("section");
  root.className = "calendar-reminders";
  root.setAttribute("aria-label", "观测提醒");
  root.innerHTML = `<h3>观测提醒</h3><p data-at></p><div class="calendar-reminder-actions">
    <label>提醒时间 <select data-lead></select></label>
    <button type="button" data-push disabled>订阅手机通知</button>
    <button type="button" data-ics>加入系统日历</button></div>
    <p data-status role="status" aria-live="polite"></p>`;
  container.replaceChildren(root);
  const get = (name) => root.querySelector("[data-" + name + "]");
  const select = get("lead"), push = get("push"), system = get("ics"), status = get("status");
  const selectedInfo = city.name + " · " + localDate(starts, city.timeZone) + " 开始观测（当地时间）";
  get("at").textContent = selectedInfo;
  const actions = root.querySelector(".calendar-reminder-actions");
  function restoreOptions() {
    select.replaceChildren();
    for (const [time, label] of leads) {
      if (starts - time * minute > Date.now()) select.add(new Option(label, String(time)));
    }
    actions.hidden = !select.length;
  }
  restoreOptions();

  const api = new URL("./api/calendar-reminders", document.baseURI);
  async function request(action, fields) {
    const response = await fetch(api, action ? {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, slot, endpoint: subscription?.endpoint, ...fields }),
      signal: AbortSignal.timeout(9000),
    } : { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error("reminder-service");
    return response.json();
  }
  function setState(record) {
    active = record.active;
    subscribedAt = active ? record.startsAt ?? record.due + record.lead * minute : null;
    restoreOptions();
    get("at").textContent = selectedInfo;
    if (active) {
      actions.hidden = false;
      if (starts !== subscribedAt) {
        get("at").textContent = city.name + " · 已订阅 " + localDate(subscribedAt, city.timeZone) +
          " 开始观测。当前所选时刻为 " + localDate(starts, city.timeZone) + "。如需更换，请取消原提醒后重新订阅。";
      }
      if (!Array.from(select.options).some((option) => Number(option.value) === record.lead)) {
        const label = leads.find(([time]) => time === record.lead)?.[1] || "已选时间";
        select.add(new Option(label, String(record.lead)));
      }
      select.value = String(record.lead);
    }
    select.disabled = active || busy;
    push.disabled = !publicKey || busy || (!active && Notification.permission === "denied");
    push.textContent = active ? "取消这次通知" : "订阅手机通知";
    status.textContent = active ? "已订阅，将于" + localDate(record.due, city.timeZone) + "提醒。点通知可打开现场指南。" :
      select.length ? "可订阅此设备的通知，也可把观测时段保存到系统日历。" : "这个时段已经开始，可以直接打开现场指南。";
  }
  const deviceKey = (id) => new URL(".reminder-guides/" + id, new URL("./", document.baseURI));
  push.addEventListener("click", async () => {
    if (!registration || busy) return;
    const lead = Number(select.value);
    if (!active && starts - lead * minute <= Date.now()) {
      status.textContent = "这个提醒时间已过，请选择更晚的提醒时间。";
      return;
    }
    busy = true;
    push.disabled = select.disabled = true;
    try {
      if (active) {
        const record = await request("cancel", { slot: activeSlot });
        if (place) await (await caches.open(guideCache)).delete(deviceKey(activeSlot));
        activeSlot = slot;
        busy = false;
        if (!changed) { setState(record); status.textContent = "已取消这次手机通知。"; }
        return;
      }
      subscription ??= await registration.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: applicationKey(publicKey),
      });
      if (place) {
        const cache = await caches.open(guideCache);
        await cache.put(deviceKey(slot), new Response(url.hash));
      }
      const record = await request("schedule", { subscription: subscription.toJSON(), city: city.id,
        guide: serverGuide, startsAt: starts, lead });
      busy = false;
      activeSlot = slot;
      if (!changed) setState(record);
    } catch {
      busy = false;
      if (changed) return;
      push.disabled = !active && Notification.permission === "denied";
      select.disabled = active;
      status.textContent = active ? "暂时无法确认取消结果。请检查连接后再试。" :
        Notification.permission === "denied" ? "此设备已关闭网站通知。可在浏览器设置中允许通知，或加入系统日历。" :
        "未能确认手机订阅。请重试或加入系统日历。";
    }
  });
  system.addEventListener("click", () => {
    const lead = Number(select.value);
    const eventTime = subscribedAt ?? starts;
    if (eventTime - lead * minute <= Date.now()) {
      status.textContent = "这个提醒时间已过，请选择更晚的提醒时间。";
      return;
    }
    const target = new URL(url);
    const fields = new URLSearchParams(params);
    fields.set("at", String(eventTime));
    target.hash = url.hash.split("?")[0] + "?" + fields;
    // Exported device calendar files already carry the selected place in their field link.
    const exportSlot = place && !(active && activeSlot === baseSlot) ? baseSlot + "." + encodeURIComponent(place) : baseSlot;
    const text = makeReminderCalendar({ title, city, startsAt: eventTime, endsAt: eventTime === starts ? endsAt : undefined,
      guideUrl: target.href, slot: exportSlot, lead });
    const link = document.createElement("a");
    const blob = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    link.href = blob;
    link.download = "星野手记-" + title + "-" + night + ".ics";
    root.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blob), 60_000);
    status.textContent = "请在系统日历中打开并保存日程。日程附有现场指南，提醒和删除均可在系统日历中管理。";
  });
  const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (starts > Date.now() + 32 * 24 * 60 * minute) {
    push.hidden = true;
    status.textContent = "这个观测时段距离现在还早。可先加入系统日历，临近观测时再回来订阅手机通知。";
  } else if (!window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window) ||
      !("Notification" in window) || (appleMobile && !matchMedia("(display-mode: standalone)").matches && !navigator.standalone)) {
    push.hidden = true;
    status.textContent = !select.length ? "这个时段已经开始，可以直接打开现场指南。" : appleMobile ? "在 iPhone 或 iPad 上，可先通过分享菜单添加到主屏幕再开启推送，也可直接加入系统日历。" :
      "此浏览器可通过系统日历接收提醒，关闭网页后也能查看日程。";
  } else {
    status.textContent = "正在检查此设备的通知服务…";
    (async () => {
      const config = await request();
      if (changed) return;
      if (!/^[A-Za-z0-9_-]{87}$/.test(config.publicKey)) throw new Error("no-push-service");
      if (place) slot = baseSlot + "." + await localPlaceId(place);
      activeSlot = slot;
      await navigator.serviceWorker.register(new URL("./calendar-reminder-worker.js", document.baseURI));
      registration = await navigator.serviceWorker.ready;
      if (changed) return;
      subscription = await registration.pushManager.getSubscription();
      let record = subscription ? await request("status") : { active: false };
      if (!record.active && place && subscription) {
        const cache = await caches.open(guideCache);
        await pruneDeviceGuides(cache);
        const legacy = await cache.match(deviceKey(baseSlot));
        if (legacy && devicePlace(await legacy.text()) === place) {
          const old = await request("status", { slot: baseSlot });
          if (old.active) { record = old; activeSlot = baseSlot; }
        }
      }
      if (changed) return;
      publicKey = config.publicKey;
      setState(record);
      if (Notification.permission === "denied") status.textContent = "网站通知权限已关闭，可加入系统日历。";
    })().catch(() => {
      if (changed) return;
      push.hidden = true;
      status.textContent = select.length ? "当前预览可通过系统日历提醒。请导入日程，在日程内打开现场指南。" :
        "这个时段已经开始，可以直接打开现场指南。";
    });
  }
  return () => { changed = true; };
}
