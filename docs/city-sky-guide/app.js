import { cities } from "./data/cities.js";
import { calendarCity, calendarLink } from "./sky-calendar-route.js";
import { createCalendarDialog } from "./calendar-dialog.js";
import { photoExample } from "./data/photo.js";
import {
  makeSky,
  formatHour,
  instant,
  localNow,
  direction,
  skyColor,
  catalog,
  starAt,
  nightTrack,
} from "./sky.js";
import { patternArt } from "./chart.js";
import { drawSky } from "./sky-view.js";
import { createBackdrop } from "./sky-backdrop.js";
import { setupLook } from "./look-controls.js";
import { clamp, wrap } from "./perspective.js";
import { renderLesson, chooseStory } from "./lessons.js";
import { drawGlobe } from "./globe.js";
import { allNotes, addNote, playMusic, stopMusic } from "./journal.js";
import { createTour } from "./tour.js";
import { starProfiles } from "./data/star-profiles.js";
import { seasonCityId } from "./data/seasons.js";
import { renderStarLibrary } from "./learn-stars.js";
import { renderStellarAtlas } from "./stellar-atlas.js";
import { learnIntroScene } from "./learn-intro-scene.js";
import { renderRoomExperience, roomBetelgeuseRoute } from "./room-experience.js";
import { renderSeasonLibrary } from "./learn-seasons.js";
import { renderSolarLibrary, solarDiscoveryRoute } from "./learn-solar.js";
import { renderStarInsight } from "./star-insight.js";
import { renderConstellationLibrary } from "./learn-constellations.js";
import { constellationsById, horizonLabels, withConstellation } from "./constellation-view.js";
import { renderScaleLesson } from "./learn-scale.js";
import { createSiteWelcome } from "./site-welcome.js";
import { createModuleVoice } from "./module-voice.js";
import { createPhoneSky } from "./phone-sky.js";
import { createObservingRed } from "./observing-red.js";
import { createPhoneSkyVoice } from "./phone-sky-voice.js";
import { planTonight } from "./tonight.js";
import { betelgeuseId, betelgeuseTonight, betelgeusePractice, loadBetelgeuseWeather } from "./betelgeuse-observation.js";
import { hasPhotoRecognitionDraft } from "./photo-recognition.js";
import {
  decodeObservationPlan, encodeObservationPlan, makeObservationPlan, readObservationPlan, saveObservationPlan,
} from "./observation-plan.js";
import {
  createSkyWeather, createTonightPanel, observingWeatherText, tonightDirection, tonightTime, tonightWindow,
} from "./tonight-panel.js";
import { detailVoice, moduleVoice } from "./data/site-voice-guide.js";
import { stopActiveVoice } from "./voice-controls.js";
import { lessonVoiceScenes } from "./lesson-voice-scenes.js";
import { lessonModelVoice } from "./lesson-model-voice.js";
import { galaxyVoiceKey, renderGalaxyLesson } from "./learn-galaxies.js";
import { galaxyCaseFor, galaxyCases } from "./data/galaxy-cases.js";
import { renderGalaxyOverview } from "./galaxy-overview.js";
import { renderGalaxyJourney, warmGalaxyJourney } from "./galaxy-journey.js";
import { renderNorthLesson } from "./learn-north.js";
import { dipperLayers, dipperPosition, dipperSkyRoute, dipperTonight, dipperView, dunhuangRoute, renderDunhuangStory } from "./story-dunhuang.js";
import { crabNebulaRoute, renderCrabNebulaStory, tianguanId } from "./story-crab-nebula.js";
import { orionScorpiusRoute, renderOrionScorpiusStory } from "./story-orion-scorpius.js";
import { qixiStoryRoute, renderQixiStory } from "./story-qixi.js";
import { matarikiStoryRoute, renderMatarikiStory } from "./story-matariki.js";
import { emuStoryRoute, renderEmuStory } from "./story-emu.js";
import { mountSkyValues } from "./sky-values.js";
import { mountMoonFeelings } from "./moon-feelings.js";

const $ = (id) => document.getElementById(id);
const icons = () => window.lucide?.createIcons();
const profilesById = new Map(starProfiles.map((profile) => [profile.id, profile]));
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
const belowConstellationNotice = "这片天区当前在地平线下，可调整观测时间或城市。";
const fmtCoord = (v, pos, neg) =>
  Math.abs(v).toFixed(2) + "°" + (v >= 0 ? pos : neg);
const initial = localNow();
const state = {
  city: cities[0],
  day: initial.day,
  minutes: initial.minutes,
  selected: null,
};
let locationChosen = false;
try {
  const savedCity = cities.find((c) => c.id === localStorage.getItem("xingye-city"));
  if (savedCity) {
    state.city = savedCity;
    locationChosen = true;
  }
} catch {}
let observingCity = state.city;
const seasonCity = cities.find(({ id }) => id === seasonCityId);
const layers = { lines: true, names: true, grids: false, terrain: true };
const cleanLayers = { lines: false, names: false, grids: false, terrain: true, compass: false };
const view = { az: 55, alt: 19, fov: 71 };
let sky,
  selectedTarget,
  clean = false,
  playback = 0,
  trackKey = "",
  mapped = [],
  currentPage = "",
  currentConstellation = null,
  currentDipper = false,
  tab = "intro",
  urls = [],
  journalRevision = 0,
  pending = false;
const dialog = $("dialog"),
  lesson = $("lesson");
let statusTimer;
let scaleLesson;
let disposePhotoLesson;
let disposeStellarAtlas;
let disposeBetelgeuseMotion;
let disposeRoomExperience;
let disposeCalendar;
let disposeSkyValues;
let calendarNavigation = 0;
let disposeTargetInsight;
let disposeSolarLesson;
let galaxyLesson;
let galaxyJourney;
let galaxyOverview;
let disposeNorthLesson;
let storyGuide;
let pendingDipper;
let pendingTonight;
let tonightPlan;
let betelgeuseSession;
let pendingBetelgeusePlan;
let autoLocateBetelgeuse = false;
let pendingPhotoObservation;
let pressedBackdrop = false;
let skyVoiceLayers;
let takeSkyVoiceView;
function notify(text) {
  clearTimeout(statusTimer);
  $("toast").textContent = text;
  statusTimer = setTimeout(() => ($("toast").textContent = ""), 3200);
}
function openDialog(title, body) {
  stopPlayback();
  stopActiveVoice();
  disposeTargetInsight?.();
  disposeTargetInsight = undefined;
  $("dialog-title").textContent = title;
  $("dialog-body").innerHTML = body;
  pressedBackdrop = false;
  if (!dialog.open) dialog.showModal();
  icons();
}
$("close-dialog").onclick = () => dialog.close();
dialog.onpointerdown = (e) => {
  const r = dialog.getBoundingClientRect();
  pressedBackdrop = e.target === dialog && (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
  );
};
dialog.onclick = (e) => {
  if (pressedBackdrop && e.target === dialog) dialog.close();
  pressedBackdrop = false;
};
function sources() {
  openDialog(
    "读图说明与数据来源",
    '<p>你站在观测点向外看。左右拖动环视四周，上下拖动改变仰角。滚轮或双指缩放，方向键也能转动视角。点击星点可看方位、高度和亮度。</p><p class="fine">观星台采用几何地平线与城市中心坐标；未计建筑遮挡、天气、空气折射与光污染。银河底图使用 J2000 天球坐标对齐的 NASA 巡天数据，经过亮度增强。山脊为可关闭的示意地景。显示的星数是计算结果，实际肉眼所见因地而异。</p><ul class="source-list">' +
      [
        [
          "HYG v4.0 · 星表（5,041 颗）",
          "https://github.com/astronexus/HYG-Database",
        ],
        [
          "Stellarium · 20 组连线，星表与连线 CC BY-SA 4.0",
          "./data/SOURCES.md",
        ],
        [
          "Astronomy Engine 2.1.19 · 月球、行星与坐标换算",
          "https://github.com/cosinekitty/astronomy",
        ],
        [
          "GeoNames · 城市中心坐标（CC BY 4.0）",
          "https://www.geonames.org/export/",
        ],
        [
          "Natural Earth · 地球陆地轮廓（公有领域）",
          "https://www.naturalearthdata.com/",
        ],
        ["NOIRLab · 猎户座原始影像（CC BY 4.0）", photoExample.sourceUrl],
        [
          "NASA SVS · Deep Star Maps 2020 / Gaia DR2",
          "https://svs.gsfc.nasa.gov/4851/",
        ],
      ]
        .map(
          ([label, url]) =>
            '<li><a target="_blank" rel="noreferrer" href="' +
            url +
            '">' +
            label +
            "</a></li>",
        )
        .join("") +
      '</ul><p class="fine">北京时间 UTC+8。恒星以 J2000 星表位置换算至观测日期，未逐星修正自行，适合肉眼观星。</p>',
  );
}
$("help").onclick = sources;
$("sources").onclick = sources;
function getSky() {
  return makeSky(instant(state.day, state.minutes), state.city);
}
function recalc() {
  sky = getSky();
  if (!state.selected)
    state.selected = sky.targets[0]?.id ?? sky.visible[0]?.id;
  readTarget();
}
function readTarget() {
  const id = state.selected;
  selectedTarget = sky.byId.get(id) || sky.planets.find((s) => s.id === id);
  if (!selectedTarget && catalog.has(id)) {
    selectedTarget = {
      ...catalog.get(id),
      ...starAt(id, instant(state.day, state.minutes), state.city),
      kind: "恒星",
    };
  }
  if (!selectedTarget) selectedTarget = sky.targets[0] || sky.visible[0];
  state.selected = selectedTarget.id;
}
const ticks = $("compass-ticks");
for (let angle = -90; angle <= 450; angle += 15) {
  const label = document.createElement("span");
  label.style.left = angle * 1.6 + "px";
  if (angle % 45 === 0) label.textContent = direction(wrap(angle));
  ticks.append(label);
}
function draw() {
  if (currentPage === "tour") {
    const scene = tour.render();
    if (scene) {
      const picture = scene.constellationId ? withConstellation(scene.sky, scene.constellationId) : scene.sky;
      mapped = drawSky($("sky-map"), picture, scene.selected, scene.layers, view, backdrop);
    } else {
      mapped = [];
      mapTip.hidden = true;
    }
    return;
  }
  if (currentPage !== "sky" || !sky) return;
  const activeLayers = clean
    ? { ...cleanLayers, terrain: layers.terrain }
    : currentDipper && layers.lines ? { ...layers, ...dipperLayers(sky), ...(!layers.names && { labels: [] }), ...skyVoiceLayers }
      : skyVoiceLayers ? { ...layers, ...skyVoiceLayers } : layers;
  const picture = currentConstellation && !clean ? withConstellation(sky, currentConstellation) : sky;
  const exercise = !clean && betelgeuseSession?.mode === "practice";
  const practiceLayers = exercise ? { ...activeLayers, names: false, patterns: ["orion"], labels: [26727, 26311, 25930] } : activeLayers;
  const selected = clean || (exercise && !betelgeuseSession.hinted) ? null : state.selected;
  mapped = drawSky($("sky-map"), picture, selected, practiceLayers, view, backdrop);
  if (clean) return;
  ticks.style.transform = "translateX(" + -view.az * 1.6 + "px)";
  const az = wrap(Math.round(view.az));
  $("view-heading").textContent = direction(az) + " " + az + "°";
  $("view-alt").textContent =
    (view.alt >= 0 ? "仰角 " : "俯角 ") + Math.abs(Math.round(view.alt)) + "°";
  $("view-fov").textContent = Math.round(view.fov) + "°";
}
function guide() {
  const s = selectedTarget;
  const name = s.name || "HIP " + s.id;
  const aboveHorizon = s.alt >= 0;
  $("target-name").textContent = name;
  $("target-position").textContent = aboveHorizon
    ? direction(s.az) + " · 仰角 " + Math.round(s.alt) + "°"
    : "在地平线下";
  $("target-details").setAttribute("aria-label", "查看" + name + "的介绍");
  $("center-target").disabled = !aboveHorizon;
  $("obj-type").textContent =
    s.kind + (s.kind === "恒星" ? " · HIP " + s.id : " · 太阳系");
  $("obj-name").textContent = name;
  $("obj-en").textContent = s.en || "Hipparcos catalogue";
  $("obj-dir").textContent = direction(s.az);
  $("obj-alt").textContent = s.alt.toFixed(1) + "°";
  $("obj-mag").textContent = s.mag.toFixed(1);
  const detail =
    sky.sunAlt >= 0
      ? "太阳在地平线上方。当前为白昼星位模拟，观星可将时间移到入夜后。"
      : sky.sunAlt > -12
        ? "天空仍有暮光，优先寻找月球和明亮的天体。"
        : s.alt < 15
          ? "目标贴近地平线，容易被楼宇遮住。请找视野开阔的位置。"
          : "伸直手臂，一个拳头约对应 10°，可用来粗略估计高度。";
  $("obj-tip").textContent =
    (aboveHorizon
      ? "朝" + direction(s.az) + "方（" + wrap(Math.round(s.az)) +
        "°），从地平线向上看约 " + Math.round(s.alt) + "°。" + detail
      : name + "在地平线下约 " + Math.round(-s.alt) + "°。拖动时间轴可查看它何时出现。") +
    (s.id === "Moon" ? " 此时月面照明约 " + Math.round(sky.moonFraction * 100) + "%。" : "");
  $("recommend").innerHTML = sky.targets
    .filter((t) => t.id !== s.id)
    .slice(0, 3)
    .map(
      (t) =>
        '<button class="rec" data-id="' +
        t.id +
        '"><span><i style="color:' +
        skyColor(t) +
        '"></i>' +
        t.name +
        "</span><small>" +
        direction(t.az) +
        " · " +
        Math.round(t.alt) +
        "°</small></button>",
    )
    .join("");
}
function showSky() {
  showConstellationLocation();
  $("sky-heading").textContent =
    (state.city.id === "device" ? "此地" : state.city.name) +
    (sky.sunAlt >= 0 ? "的天空" : "的夜空");
  $("city-name").textContent = state.city.name;
  $("sky-calendar-open").href = calendarLink(state.city);
  $("coords").textContent =
    fmtCoord(state.city.lat, "N", "S") +
    "  " +
    fmtCoord(state.city.lon, "E", "W");
  $("day").value = state.day;
  const key = state.day + "/" + state.city.lat + "/" + state.city.lon;
  if (key !== trackKey) {
    $("hour").style.setProperty("--night-track", "linear-gradient(90deg," + nightTrack(state.day, state.city) + ")");
    trackKey = key;
  }
  $("hour").value = state.minutes;
  $("clock").textContent = formatHour(state.minutes);
  $("hour").setAttribute(
    "aria-valuetext",
    formatHour(state.minutes) + " 北京时间",
  );
  $("map-caption").textContent =
    (sky.sunAlt >= 0
      ? "白昼星位模拟"
      : sky.sunAlt > -12
        ? "暮光星空"
        : "夜间星空") +
    " · " +
    sky.visible.filter((s) => s.kind === "恒星").length +
    " 颗星在地平线上方";
  draw();
  guide();
  showTonightObservation();
  showBetelgeuseTask();
  $("photo-result-return").hidden = !hasPhotoRecognitionDraft();
  skyWeather.update(state.city);
}

function showTonightObservation() {
  const banner = $("tonight-observation");
  banner.hidden = !tonightPlan;
  if (!tonightPlan) return;
  const plan = tonightPlan;
  const available = Boolean(plan.target && plan.recommendedTime);
  const recommended = available && localNow(plan.recommendedTime.getTime());
  const sameStar = available && plan.targetId === state.selected;
  const atRecommendation = sameStar && recommended.day === state.day && recommended.minutes === state.minutes;
  const name = selectedTarget.name || "HIP " + selectedTarget.id;
  const jump = $("tonight-jump");
  jump.hidden = !available || atRecommendation;
  jump.textContent = sameStar ? "跳到推荐时刻" : "找" + (plan.target?.name ?? "");
  $("tonight-listen").hidden = !atRecommendation;
  $("tonight-save-plan").hidden = !sameStar;
  $("tonight-field-start").hidden = !sameStar;
  $("tonight-sky-title").textContent = "今晚认一颗星 · " + name;
  const localLabel = state.city.id === "device" ? "设备时区" : state.city.name + "当地时间";
  const description = !available
    ? "这晚尚未找到合适的观测时段。星图仍显示所选天体和当前设定。"
    : !sameStar
      ? (plan.preferredStatus === "no-window" ? name + "今晚没有达到观测条件的时段。" : "") +
        "已保留当前目标。也可按今晚的推荐找" + plan.target.name + "。"
      : (atRecommendation
          ? localLabel + " " + tonightTime(plan.recommendedTime, plan.timeZone) + " · " + tonightDirection(selectedTarget) + "。"
          : "已保留这颗星，可跳到推荐的观测时刻。") +
        (plan.windowStart && plan.windowEnd
          ? "星位窗口 " + (atRecommendation ? "" : localLabel + " ") + tonightWindow(plan) + "。"
          : "");
  $("tonight-sky-description").textContent = description +
    (sameStar && plan.weather ? " Open-Meteo 预报 · " + observingWeatherText(plan.weather) + "。" : "") +
    (available && sameStar ? " 光害、遮挡和局部云层需现场判断。" : "");
}

function aimTonightRecommendation() {
  if (!tonightPlan?.target || !tonightPlan.recommendedTime) return false;
  stopPlayback();
  tonightVoice.stop();
  takeSkyVoiceView?.();
  Object.assign(state, localNow(tonightPlan.recommendedTime.getTime()), { selected: tonightPlan.targetId });
  recalc();
  look.aim(selectedTarget, false);
  return true;
}

$("tonight-jump").onclick = () => {
  if (aimTonightRecommendation()) showSky();
};
$("tonight-listen").onclick = () => {
  const text = selectedTarget.name + "。" + tonightDirection(selectedTarget) +
    "。伸直手臂，一个拳头约十度。";
  if (!tonightVoice.speak(text)) notify(text);
};
$("tonight-save-plan").onclick = () => keepObservationPlan(state.city, tonightPlan);
$("tonight-field-start").onclick = () => beginFieldObservation(makeObservationPlan(state.city, tonightPlan));

function applyBetelgeuseTime(session, reveal = false) {
  const { plan, demo, city } = session;
  const time = demo?.time ?? plan.recommendedTime ?? new Date();
  Object.assign(state, localNow(time.getTime()), { city: demo?.city ?? city, selected: betelgeuseId });
  recalc();
  const target = demo && !reveal ? sky.byId.get(26311) : selectedTarget;
  if (target?.alt >= 0) look.aim(target, false);
  else look.set(selectedTarget.az, 10, 71);
}

function startBetelgeuseTask(mode, city = observingCity, preparedPlan) {
  betelgeuseSession?.weatherRequest?.abort();
  const plan = preparedPlan ?? betelgeuseTonight(city);
  const demo = mode === "practice" ? betelgeusePractice(city, plan) : null;
  const session = { mode, city, plan, demo };
  betelgeuseSession = session;
  applyBetelgeuseTime(session);
  if (demo || plan.weather || !plan.recommendedTime) return;
  const weatherRequest = new AbortController();
  session.weatherRequest = weatherRequest;
  const initialDay = state.day, initialMinutes = state.minutes;
  loadBetelgeuseWeather(city, plan, { signal: weatherRequest.signal }).then((updated) => {
    if (betelgeuseSession !== session) return;
    session.weatherRequest = null;
    session.plan = updated;
    if (state.selected === betelgeuseId && state.day === initialDay && state.minutes === initialMinutes &&
        updated.recommendedTime?.getTime() !== plan.recommendedTime.getTime()) {
      applyBetelgeuseTime(session);
      showSky();
    } else showBetelgeuseTask();
  }).catch(() => {
    if (betelgeuseSession !== session || weatherRequest.signal.aborted) return;
    session.weatherRequest = null;
    showBetelgeuseTask();
  });
}

function showBetelgeuseTask() {
  const panel = $("betelgeuse-task");
  const session = betelgeuseSession;
  panel.hidden = !session;
  if (!session) return;
  const { city, plan, demo } = session;
  const canObserve = Boolean(plan.recommendedTime);
  $("betelgeuse-title").textContent = demo ? "星图演练 · 找到参宿四" : city.name + "今晚 · 参宿四";
  $("betelgeuse-sky").textContent = demo
    ? (demo.example ? "示例星空 · " : "今晚星位模拟 · ") + demo.city.name + " " +
      tonightTime(demo.time, demo.city.timeZone ?? "Asia/Shanghai") +
      "。先找到连成短线的腰带三星，再点附近偏红的亮星。"
    : canObserve
      ? "当地时间 " + tonightTime(plan.recommendedTime, plan.timeZone) + " · 朝" + direction(plan.target.az) +
        "（" + wrap(Math.round(plan.target.az)) + "°），抬头约 " + Math.round(plan.target.alt) + "°" +
        "。星位窗口 " + tonightWindow(plan) + "。"
      : "今晚没有同时满足天色够暗、参宿四升到合适高度的时段。可以在星图里练习。";
  $("betelgeuse-weather").textContent = demo
    ? "演练用计算的星位，不受现场云层影响。"
    : canObserve
      ? session.weatherRequest ? "正在查询该时段的云量和降水预报…"
        : plan.weather ? "Open-Meteo · " + observingWeatherText(plan.weather) + "。云层和遮挡以现场为准。"
          : "天气暂不可用。上述时间和方向来自星位计算。"
      : "";
  $("betelgeuse-location").textContent = session.locationMessage ??
    (demo && demo.city !== city
      ? "当前选择" + city.name + "，这次演练采用" + demo.city.name + "的示例。"
      : city.id === "device" ? "按设备位置计算。" : "按" + city.name + "的城市坐标计算。");
  $("betelgeuse-use-position").disabled = Boolean(session.locating);
  const aim = $("betelgeuse-aim");
  aim.hidden = !demo && !canObserve;
  aim.textContent = demo
    ? session.hinted ? "重新从腰带开始" : "显示参宿四位置"
    : "查看建议时刻的方向";
  $("betelgeuse-practice").hidden = Boolean(demo);
  $("betelgeuse-tonight").hidden = !demo;
  $("betelgeuse-field").hidden = Boolean(demo || !canObserve);
  $("betelgeuse-photo").hidden = Boolean(demo);
}

async function useBetelgeusePosition() {
  const session = betelgeuseSession;
  if (!session || session.locating) return;
  session.locating = true;
  session.locationMessage = "正在获取位置。你也可以选择城市。";
  showBetelgeuseTask();
  try {
    const city = await locateDeviceCity();
    if (betelgeuseSession === session) useCity(city);
  } catch {
    if (betelgeuseSession !== session) return;
    session.locating = false;
    session.locationMessage = "未取得设备位置。现在按" + session.city.name + "计算，也可以换城市。";
    showBetelgeuseTask();
  }
}

function openBetelgeuseTonight() {
  autoLocateBetelgeuse = !locationChosen;
  location.hash = "sky/tonight/betelgeuse";
}

$("betelgeuse-use-position").onclick = useBetelgeusePosition;
$("betelgeuse-change-city").onclick = () => $("city-open").click();
$("betelgeuse-aim").onclick = () => {
  const session = betelgeuseSession;
  if (!session) return;
  if (session.demo) session.hinted = !session.hinted;
  applyBetelgeuseTime(session, session.hinted);
  showSky();
};
$("betelgeuse-field").onclick = () => {
  if (betelgeuseSession?.mode === "tonight")
    beginFieldObservation(makeObservationPlan(betelgeuseSession.city, betelgeuseSession.plan));
};
$("betelgeuse-photo").onclick = () => {
  pendingPhotoObservation = photoObservation();
};

function showConstellationLocation() {
  const info = $("constellation-sky-info");
  info.hidden = !currentConstellation;
  if (!currentConstellation) return;
  const { constellationName, horizon, target } = withConstellation(sky, currentConstellation);
  $("constellation-sky-name").textContent = constellationName;
  $("constellation-sky-position").textContent = horizonLabels[horizon] + (horizon === "below"
    ? "，可调整日期、时间或城市。"
    : " · " + direction(target.az) + "方 · 仰角约 " + Math.round(target.alt) + "°");
  $("constellation-sky-back").href = "#learn/constellations/" + currentConstellation;
  $("center-constellation").hidden = horizon === "below";
  if (horizon !== "below" && $("toast").textContent === belowConstellationNotice) notify("");
}
function aimConstellation() {
  const { horizon, target } = withConstellation(sky, currentConstellation);
  if (horizon === "below") {
    notify(belowConstellationNotice);
    return;
  }
  const canvas = $("sky-map");
  const aspect = Math.min(1, (canvas.clientWidth || 1) / (canvas.clientHeight || 1));
  const radius = Math.min(49, target.radius * 1.18 + 7);
  const fov = 2 * Math.atan(Math.tan(radius * Math.PI / 180) / aspect) * 180 / Math.PI;
  look.set(target.az, target.alt, Math.max(32, fov));
}
$("center-constellation").onclick = aimConstellation;
function aimDipper() {
  const { target, visible } = dipperPosition(sky);
  state.selected = target;
  readTarget();
  const canvas = $("sky-map");
  const camera = dipperView(sky, canvas.clientWidth, canvas.clientHeight);
  look.set(camera.az, camera.alt, camera.fov);
  if (!visible.length) notify("此刻北斗在地平线下，可调整观测时刻或查看不同地点的辨向方法。");
}

function focus(id, turn = true) {
  takeSkyVoiceView?.();
  if (currentPage === "sky" && tonightPlan && state.selected !== id)
    tonightPlan = planTonight(state.city, new Date(), id);
  state.selected = id;
  readTarget();
  if (betelgeuseSession?.mode === "practice" && id === betelgeuseId) betelgeuseSession.hinted = true;
  if (turn && selectedTarget.alt >= 0) look.aim(selectedTarget, currentPage === "sky");
  if (currentPage !== "sky") {
    location.hash = "sky";
    return;
  }
  showSky();
}
function locateFromLesson(id) {
  focus(id);
  if (selectedTarget.alt < 0)
    notify(selectedTarget.name + "此刻在地平线下，可调整观测时刻。");
}
function createSkyVoiceContext() {
  let subject;
  let detached = false;

  function removeOverlays() {
    if (!skyVoiceLayers) return;
    skyVoiceLayers = undefined;
    draw();
  }

  function detach() {
    detached = true;
    removeOverlays();
  }

  function release() {
    if (takeSkyVoiceView !== detach) return;
    takeSkyVoiceView = undefined;
    if (!detached) look.stop();
    removeOverlays();
  }

  function showFrame(camera, overlays, reducedMotion) {
    if (detached || !subject) return;
    skyVoiceLayers = { terrain: false, horizon: subject.az, horizonLabel: true, ...overlays };
    look.aim(camera, !reducedMotion);
    draw();
  }

  function opening({ reducedMotion }) {
    stopPlayback();
    detached = false;
    takeSkyVoiceView = detach;
    subject = selectedTarget.kind === "恒星" && selectedTarget.alt >= 12 && selectedTarget.alt <= 72
      ? selectedTarget
      : sky.targets.find(({ kind, alt }) => kind === "恒星" && alt >= 15 && alt <= 66) ?? sky.targets[0];
    if (!subject) return;
    showFrame({ az: subject.az - 26, alt: 9, fov: 69 }, {}, reducedMotion);
  }

  function spanHorizon({ reducedMotion }) {
    if (!subject) return;
    showFrame({ az: subject.az, alt: 12, fov: 69 }, {}, reducedMotion);
  }

  function emphasizeStar({ reducedMotion }, measureAltitude = false) {
    if (!subject) return;
    const { az, alt, id } = subject;
    const camera = measureAltitude
      ? { az, alt: alt / 2, fov: clamp(alt + 30, 65, 100) }
      : { az, alt: Math.max(alt, 11), fov: 60 };
    showFrame(camera, {
      labels: [id],
      focusIds: [id],
      focusPulse: 0.9,
      altitudeArc: measureAltitude ? { az, degrees: alt, progress: 1, labelOffset: 15 } : undefined,
    }, reducedMotion);
  }

  return {
    introCues: [
      { at: 0, target: "#sky-map", text: "站在当前观测点，先看地平线", run: opening },
      { at: 2.18, target: "#city-open", text: "城市和时间决定这一刻的星空" },
      { at: 3.89, target: "#sky-map", text: "沿地平线环视", run: spanHorizon },
      { at: 5.24, target: "#sky-map", text: "找一颗位于地平线以上的亮星", run: emphasizeStar },
      { at: 6.43, target: "#view-heading", text: "罗盘告诉你该朝哪边看" },
      { at: 8.35, target: "#sky-map", text: "仰角从地平线向上量", run: (options) => emphasizeStar(options, true) },
    ],
    steps: [
      { voice: "sky-city", target: "#city-open", prepare: release },
      { voice: "sky-find", target: "#find-star" },
      { voice: "sky-target", target: "#center-target" },
    ],
    onPause() {
      if (takeSkyVoiceView === detach && !detached) look.stop();
    },
    onDetach: detach,
    onClose: release,
  };
}

function rememberCity(city) {
  observingCity = city;
  locationChosen = true;
  try {
    if (city.id !== "device") localStorage.setItem("xingye-city", city.id);
  } catch {}
}

function locateDeviceCity() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Device location unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({
      id: "device",
      name: "我的位置",
      lat: coords.latitude,
      lon: coords.longitude,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }), reject, { timeout: 10000 });
  });
}

function useCity(city) {
  takeSkyVoiceView?.();
  tonightVoice.stop();
  rememberCity(city);
  if (betelgeuseSession) {
    startBetelgeuseTask(betelgeuseSession.mode, city);
    showSky();
    drawGlobe($("mini-earth"), state.city);
    return;
  }
  state.city = city;
  if (tonightPlan) tonightPlan = planTonight(city, new Date(), state.selected);
  recalc();
  if (selectedTarget.alt >= 0) look.aim(selectedTarget, false);
  else look.set(selectedTarget.az, 8, view.fov);
  if (currentPage === "sky") {
    if (currentConstellation) aimConstellation();
    if (currentDipper) aimDipper();
    showSky();
    drawGlobe($("mini-earth"), city);
  } else location.hash = "sky";
}
function openSeasonExample(season) {
  Object.assign(state, {
    city: seasonCity,
    day: season.day,
    minutes: season.minutes,
    selected: season.target,
  });
  recalc();
  const { az, alt, fov } = season.camera;
  look.set(az, alt, fov);
  location.hash = "sky";
}
$("find-star").onclick = () => {
  openDialog(
    "寻找天体",
    '<label class="form-grid">星名、英文名或 HIP 编号<input id="star-query" type="search" placeholder="例如 北极星、Vega、11767"></label><div id="search-results"></div>',
  );
  const date = instant(state.day, state.minutes);
  const update = () => {
    const q = $("star-query")
      .value.trim()
      .toLowerCase()
      .replace(/^hip\s*/, "");
    const items = q
      ? [...sky.planets, ...catalog.values()]
          .filter(
            (s) =>
              s.name?.includes(q) ||
              s.en?.toLowerCase().includes(q) ||
              String(s.id) === q,
          )
          .slice(0, 10)
      : [...sky.targets.slice(0, 5), catalog.get(11767)].filter(
          (s, i, a) => a.findIndex((t) => t.id === s.id) === i,
        );
    $("search-results").innerHTML =
      items
        .map((s) => {
          const h =
            sky.byId.get(s.id) ||
            (typeof s.id === "string" ? s : starAt(s.id, date, state.city));
          return (
            '<button class="rec" data-search="' +
            s.id +
            '" ' +
            (h.alt < 0 ? "disabled" : "") +
            "><span>" +
            escape(s.name || "HIP " + s.id) +
            "</span><small>" +
            (h.alt < 0
              ? "此刻在地平线下"
              : direction(h.az) + " · " + Math.round(h.alt) + "°") +
            "</small></button>"
          );
        })
        .join("") ||
      '<p class="fine">未找到匹配项。可以尝试中文亮星名或完整 HIP 编号。</p>';
  };
  $("star-query").oninput = update;
  $("search-results").onclick = (e) => {
    const b = e.target.closest("[data-search]");
    if (b && !b.disabled) {
      dialog.close();
      focus(
        isNaN(Number(b.dataset.search))
          ? b.dataset.search
          : Number(b.dataset.search),
      );
    }
  };
  update();
  $("star-query").focus();
};
$("city-open").onclick = () => {
  openDialog(
    "选择观测地点",
    '<div class="picker">' +
      cities
        .map(
          (c) =>
            '<button data-city="' +
            c.id +
            '" class="' +
            (c.id === state.city.id ? "active" : "") +
            '">' +
            c.name +
            "</button>",
        )
        .join("") +
      '</div><div class="actions"><button class="soft-button" id="locate"><i data-lucide="locate-fixed"></i>使用设备位置</button></div><p class="fine" id="geo-msg">城市采用中心坐标。使用设备位置时，天气按周边约几公里的位置查询。星图时间轴使用北京时间。</p>',
  );
  $("dialog-body")
    .querySelectorAll("[data-city]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          dialog.close();
          useCity(cities.find((c) => c.id === b.dataset.city));
        }),
    );
  $("locate").onclick = async (e) => {
    const btn = e.currentTarget,
      msg = $("geo-msg");
    if (!navigator.geolocation) {
      msg.textContent = "浏览器未提供定位功能，可在上方选择城市。";
      return;
    }
    btn.disabled = true;
    msg.textContent = "正在获取位置…";
    try {
      const city = await locateDeviceCity();
      if (!btn.isConnected || !dialog.open) return;
      dialog.close();
      useCity(city);
    } catch {
      if (btn.isConnected && dialog.open) {
        btn.disabled = false;
        msg.textContent = "未取得位置。可在浏览器中允许定位，或选择上方城市。";
      }
    }
  };
};
function updateTime() {
  takeSkyVoiceView?.();
  tonightVoice.stop();
  recalc();
  showSky();
}
function setPlayback(on) {
  const button = $("play-time");
  const label = on ? "暂停时间" : "播放时间";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = '<i data-lucide="' + (on ? "pause" : "play") + '"></i>';
  $("time-status").textContent = on ? "每秒推进 30 分钟" : "北京时间";
  icons();
}
function stopPlayback() {
  if (!playback) return;
  clearInterval(playback);
  playback = 0;
  setPlayback(false);
}
$("play-time").onclick = () => {
  if (playback) {
    stopPlayback();
    return;
  }
  const start = performance.now();
  const base = instant(state.day, state.minutes).getTime();
  playback = setInterval(() => {
    const minutes = Math.floor((performance.now() - start) * 0.03);
    const next = localNow(base + minutes * 60000);
    if (next.day > $("day").max) {
      stopPlayback();
      return;
    }
    if (next.minutes === state.minutes && next.day === state.day) return;
    Object.assign(state, next);
    updateTime();
  }, 120);
  setPlayback(true);
};
$("day").onchange = (e) => {
  stopPlayback();
  const day = e.target.value;
  if (!day || !e.target.validity.valid) {
    e.target.value = state.day;
    return;
  }
  state.day = day;
  updateTime();
};
$("hour").oninput = (e) => {
  stopPlayback();
  state.minutes = Number(e.target.value);
  if (!pending) {
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      updateTime();
    });
  }
};
$("now").onclick = () => {
  stopPlayback();
  Object.assign(state, localNow());
  updateTime();
};
$("recommend").onclick = (e) => {
  const b = e.target.closest("[data-id]");
  if (b)
    focus(isNaN(Number(b.dataset.id)) ? b.dataset.id : Number(b.dataset.id));
};
for (const name of Object.keys(layers))
  $(name).onchange = (e) => {
    layers[name] = e.target.checked;
    draw();
  };
function nearestStar(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - rect.left,
    y = event.clientY - rect.top;
  const hitRadius = event.pointerType === "touch" ? 20 : 12;
  let best = null,
    score = Infinity;
  for (const entry of mapped) {
    if (currentPage === "tour" && !profilesById.has(entry.s.id)) continue;
    const distance = Math.hypot(entry.p[0] - x, entry.p[1] - y);
    if (distance > hitRadius) continue;
    const weight = distance + (entry.s.name ? 0 : 4);
    if (weight < score) {
      best = entry;
      score = weight;
    }
  }
  return best;
}
const mapTip = document.createElement("span");
mapTip.className = "sky-tip";
mapTip.hidden = true;
$("sky-map").parentElement.append(mapTip);
const backdrop = createBackdrop($("sky-backdrop"), () => draw());
function hover(e) {
  if (currentPage !== "sky" && currentPage !== "tour") return;
  const best = e && !clean ? nearestStar(e) : null;
  mapTip.hidden = !best;
  if (!best) return;
  const name = best.s.name || "HIP " + best.s.id;
  mapTip.textContent = name + " · 查看介绍";
  mapTip.style.left =
    Math.max(
      2,
      Math.min(
        best.p[0] + 12,
        $("sky-map").clientWidth - mapTip.offsetWidth - 4,
      ),
    ) + "px";
  mapTip.style.top = Math.max(2, best.p[1] - 32) + "px";
}
function tap(e) {
  if (clean || (currentPage !== "sky" && currentPage !== "tour")) return;
  const best = nearestStar(e);
  if (!best) return;
  if (currentPage === "sky") {
    focus(best.s.id, false);
    $("look-hint").classList.add("dismissed");
  }
  mapTip.hidden = true;
  openTargetDetails(best.s);
}
const look = setupLook($("sky-map"), view, draw, tap, hover, () => {
  if (currentPage === "tour") tour.takeView();
  else takeSkyVoiceView?.();
  $("look-hint").classList.add("dismissed");
  mapTip.hidden = true;
});
function startView() {
  const candidates = sky.targets.filter(
    (s) => s.kind === "恒星" && s.alt >= 12 && s.alt <= 52,
  );
  const distance = (s) =>
    Math.min(
      ...sky.band
        .filter((b) => b.alt > 0)
        .map((b) =>
          Math.hypot(
            (wrap(s.az - b.az + 180) - 180) * Math.cos((s.alt * Math.PI) / 180),
            s.alt - b.alt,
          ),
        ),
    );
  const rank = (s) => s.mag + distance(s) * 0.21 + Math.abs(s.alt - 23) * 0.05;
  const subject =
    candidates.sort((a, b) => rank(a) - rank(b))[0] || sky.targets[0];
  if (subject) {
    state.selected = subject.id;
    selectedTarget = subject;
    look.set(subject.az - 9, clamp(subject.alt - 6, 18, 32), 71);
  }
}
$("zoom-in").onclick = () => look.zoom(1 / 1.25);
$("zoom-out").onclick = () => look.zoom(1.25);
$("center-target").onclick = () => {
  takeSkyVoiceView?.();
  if (selectedTarget.alt >= 0) look.aim(selectedTarget);
};
function syncStage() {
  const isolated = clean || $("sky-stage").classList.contains("expanded");
  if (isolated) moduleGuide.close();
  for (const element of document.querySelectorAll(".top, #sky .guide, #sky > .section-head, #sky > .explore, footer"))
    element.inert = isolated;
}
function cleanSky(on, focusControl = true) {
  if (clean === on) return;
  clean = on;
  $("sky-stage").classList.toggle("clean", on);
  $("restore-sky").hidden = !on;
  mapTip.hidden = true;
  syncStage();
  if (focusControl) $(on ? "restore-sky" : "clean-sky").focus({ preventScroll: true });
  draw();
}
$("clean-sky").onclick = () => cleanSky(true);
$("restore-sky").onclick = () => cleanSky(false);
function expanded(on) {
  $("sky-stage").classList.toggle("expanded", on);
  $("full-sky").setAttribute("aria-pressed", String(on));
  const label = on ? "退出全屏" : "全屏观星";
  $("full-sky").title = label;
  $("full-sky").setAttribute("aria-label", label);
  $("full-sky").innerHTML =
    '<i data-lucide="' + (on ? "minimize" : "maximize") + '"></i>';
  syncStage();
  icons();
}
$("full-sky").onclick = async () => {
  const on = !$("sky-stage").classList.contains("expanded");
  expanded(on);
  try {
    if (on) await document.documentElement.requestFullscreen?.();
    else if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    /* The layout-based expanded view also works in embedded browsers. */
  }
};
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) expanded(false);
});
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || dialog.open || $("calendar-preview-dialog").open) return;
  if (clean) cleanSky(false);
  else if ($("sky-stage").classList.contains("expanded")) expanded(false);
});
function explore() {
  $("explore").innerHTML =
    '<a class="explore-card" href="#learn/earth"><canvas class="art" id="mini-earth" aria-hidden="true"></canvas><div><strong>地球与城市</strong><small>换个城市，看看天空怎样改变</small></div></a><a class="explore-card" href="#learn/stories/north"><canvas class="art" id="mini-dipper" aria-hidden="true"></canvas><div><strong>跟着北斗找北</strong><small>用斗口的两颗星辨认方向</small></div></a><a class="explore-card" href="#learn/photo"><img class="art" alt="" src="' +
    photoExample.src +
    '"><div><strong>从照片里认星</strong><small>在真实星野中找到猎户座</small></div></a>';
  drawGlobe($("mini-earth"), state.city);
  patternArt($("mini-dipper"), "dipper");
}
function snapshot(observation, star, camera, scene) {
  return {
    city: { ...observation.city },
    day: observation.day,
    minutes: observation.minutes,
    view: { ...camera },
    target: { id: star.id, name: star.name || "HIP " + star.id, alt: star.alt, az: star.az },
    melody: scene.targets
      .filter((s) => s.kind === "恒星")
      .slice(0, 7)
      .sort((a, b) => a.az - b.az)
      .map((s) => ({ name: s.name, az: s.az, alt: s.alt, mag: s.mag })),
  };
}
function observationLabel({ city, day, minutes }) {
  const timeZone = city.timeZone ?? cities.find(({ id }) => id === city.id)?.timeZone ?? "Asia/Shanghai";
  const local = timeZone === "Asia/Shanghai"
    ? day + " " + formatHour(minutes)
    : Intl.DateTimeFormat("zh-CN", {
        timeZone, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).format(instant(day, minutes));
  const zone = timeZone === "Asia/Shanghai" ? "北京时间" : city.id === "device" ? "设备时区" : "当地时间";
  return city.name + " · " + local + "（" + zone + "）";
}
function newNote() {
  const snap = snapshot(state, selectedTarget, view, sky);
  snap.planned = currentPage === "sky" && Boolean(tonightPlan) && instant(state.day, state.minutes).getTime() > Date.now();
  if (betelgeuseSession?.mode === "practice") snap.practice = true;
  editNote(snap);
}

const sightings = { seen: "看到了", missed: "没有看到", uncertain: "不确定" };
const alignments = { aligned: "对准了", offset: "有偏差", missing: "没有出现星名", unchecked: "未检验" };

function resultSelect(id, label, options) {
  return '<label>' + label + '<select id="' + id + '" required><option value="">请选择</option>' +
    Object.entries(options).map(([value, text]) => '<option value="' + value + '">' + text + '</option>').join("") +
    '</select></label>';
}

function photoResultText(recognition, targetName) {
  if (recognition?.status === "matched") {
    return "照片标记 · " + recognition.names.join("、") +
      (recognition.targetMatched ? "" : "。照片中暂未确认" + targetName);
  }
  if (recognition?.status === "candidates") return "照片候选 · " + recognition.names.join("、");
  return "照片中暂未确认星名。";
}

function editNote(snap, field, originalPhoto) {
  const fromPhoto = field?.source === "photo";
  const resultFields = field
    ? '<p class="fine">' + (fromPhoto
      ? "地点采用" + escape(snap.city.name) + "的观测设置，手记时间采用照片导入时刻。"
      : (field.locationSource === "device" ? "使用现场设备定位" : "沿用计划地点") + " · 请按现场情况填写。") +
      '</p><div class="field-result-fields">' +
      resultSelect("field-sighting", "肉眼看到" + escape(snap.target.name) + "了吗？", sightings) +
      (fromPhoto ? "" : resultSelect("field-alignment", "准星里的星名对上了吗？", alignments)) + '</div>'
    : "";
  const attachment = originalPhoto
    ? '<div class="callout"><strong>已附上原图</strong><p>' + escape(originalPhoto.name || "夜空照片") +
      '</p><p class="fine">' + escape(photoResultText(field.recognition, snap.target.name)) + "</p></div>"
    : '<label>实拍照片（可选，最大 20 MB）<input type="file" id="note-file" accept="image/jpeg,image/png,image/webp"></label>';
  openDialog(
    fromPhoto ? "保存照片和实际观测" : field ? "记录现场结果" : "记录这次观测",
    '<form class="form-grid" id="note-form"><p class="muted">' +
      escape(observationLabel(snap)) +
      " · " +
      escape(snap.target.name) + (snap.practice ? " · 星图演练" : snap.planned ? " · 计划观测" : "") +
      '</p>' + resultFields + '<label>手记标题<input type="text" maxlength="80" id="note-title" required></label><label>我看到的天空<textarea id="note-text" maxlength="4000" placeholder="它在屋檐的哪一边？你和谁一起看见了它？"></textarea></label>' +
      attachment + '<p class="fine">记录与照片保存在本浏览器。星图配乐取自当时地平线以上的亮星。</p><p role="alert" class="error" id="note-error"></p><button class="gold-button" type="submit">保存手记</button></form>',
  );
  $("note-title").value = snap.city.name + " · " + snap.target.name;
  $("note-form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      err = $("note-error"),
      btn = form.querySelector("[type=submit]"),
      title = $("note-title").value.trim(),
      file = $("note-file")?.files[0];
    const result = field ? {
      ...field,
      sighting: $("field-sighting").value,
      ...(!fromPhoto && { alignment: $("field-alignment").value }),
    } : null;
    if (!title) {
      err.textContent = "请填写标题。";
      return;
    }
    if (result && (!Object.hasOwn(sightings, result.sighting) || (!fromPhoto && !Object.hasOwn(alignments, result.alignment)))) {
      err.textContent = fromPhoto ? "请选择肉眼是否看到了目标。" : "请选择肉眼所见和星名对准情况。";
      return;
    }
    if (
      file &&
      (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 20 * 1024 * 1024)
    ) {
      err.textContent = "请选择 20 MB 以内的 JPG、PNG 或 WebP 照片。";
      return;
    }
    btn.disabled = true;
    err.textContent = "";
    try {
      await addNote({
        ...snap,
        id: crypto.randomUUID(),
        created: Date.now(),
        title,
        text: $("note-text").value.trim(),
        photo: originalPhoto ?? file ?? null,
        ...(result && { field: result }),
      });
      if (form.isConnected && dialog.open) dialog.close();
      if (currentPage === "journal") await journal();
      else location.hash = "journal";
      notify("观测手记已保存在本机");
    } catch {
      err.textContent = "保存失败，请检查本浏览器的存储空间或权限后重试。";
      btn.disabled = false;
    }
  };
}

function photoObservation(context = {}) {
  const session = betelgeuseSession;
  const plan = context.plan ?? (session?.mode === "tonight" ? makeObservationPlan(session.city, session.plan) : null);
  return {
    city: { ...(context.city ?? session?.city ?? state.city) },
    targetId: context.targetId ?? (session ? betelgeuseId : undefined),
    fallbackTargetId: state.selected,
    ...(plan && {
      plannedAt: plan.plannedAt,
      plannedCity: plan.city.name,
      plannedTimeZone: plan.city.timeZone ?? "Asia/Shanghai",
    }),
  };
}

function recordPhotoObservation(draft) {
  if (!draft.file) return;
  const context = draft.observation ?? photoObservation();
  const started = Date.parse(draft.receivedAt);
  const receivedAt = Number.isFinite(started) ? started : Date.now();
  const observation = { ...localNow(receivedAt), city: context.city };
  const moment = instant(observation.day, observation.minutes);
  const frame = makeSky(moment, observation.city);
  const id = context.targetId ?? draft.selectedId ?? context.fallbackTargetId ?? betelgeuseId;
  const target = frame.byId.get(id) ?? frame.planets.find((body) => body.id === id) ??
    { ...catalog.get(id), ...starAt(id, moment, observation.city) };
  const match = draft.match;
  const recognition = {
    status: match?.status,
    names: match?.status === "matched" ? match.stars.map(({ name }) => name)
      : match?.patterns.map(({ name }) => name) ?? [],
    targetMatched: match?.status === "matched" && match.stars.some((star) => star.id === target.id),
  };
  const camera = { az: target.az, alt: clamp(target.alt, 8, 90), fov: 71 };
  editNote(snapshot(observation, target, camera, frame), {
    source: "photo",
    receivedAt,
    locationSource: observation.city.id === "device" ? "device" : "city",
    recognition,
    ...(Number.isFinite(context.plannedAt) && {
      plannedAt: context.plannedAt,
      plannedCity: context.plannedCity,
      plannedTimeZone: context.plannedTimeZone,
    }),
  }, draft.file);
}

function recordFieldObservation(plan, result) {
  const time = result.observedAt.getTime();
  const moment = localNow(time);
  const observation = { ...moment, city: result.city };
  const target = { id: plan.targetId, name: plan.targetName, az: result.az, alt: result.alt };
  const camera = {
    az: target.az,
    alt: clamp(target.alt, 8, 90),
    fov: 71,
  };
  const frame = makeSky(instant(moment.day, moment.minutes), result.city);
  editNote(snapshot(observation, target, camera, frame), {
    plannedAt: plan.plannedAt,
    plannedCity: plan.city.name,
    plannedTimeZone: plan.city.timeZone ?? "Asia/Shanghai",
    observedAt: time,
    locationSource: result.locationSource,
  });
}
$("save-open").onclick = newNote;
$("journal-new").onclick = newNote;
function openTargetDetails(star) {
  const observing = currentPage === "sky";
  const profile = profilesById.get(star.id);
  const directionNote = observing
    ? '<p>' + escape($("obj-tip").textContent) + '</p>'
    : "";
  const profileLink = profile
    ? '<a class="soft-button" href="#learn/stars/' + star.id + '">查看完整档案</a>'
    : star.id === "Moon" || star.kind === "行星"
      ? '<a class="soft-button" href="#learn/solar">看月相与行星</a>'
      : "";
  const record = observing
    ? '<button id="target-save" class="gold-button"><i data-lucide="notebook-pen"></i>记录这次观测</button>'
    : "";
  openDialog(
    star.name || "HIP " + star.id,
    '<div class="form-grid"><div id="target-insight"></div>' + directionNote +
      '<div class="split-row">' + profileLink + record + '</div></div>',
  );
  disposeTargetInsight = renderStarInsight($("target-insight"), star, { source: "sky" });
  if (observing) $("target-save").onclick = newNote;
}
$("target-details").onclick = () => openTargetDetails(selectedTarget);
$("object-details").onclick = () => openTargetDetails(selectedTarget);
function revokePhotos() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
}
async function journal() {
  const rev = ++journalRevision;
  revokePhotos();
  const el = $("entries");
  el.textContent = "正在读取本机手记…";
  let notes;
  try {
    notes = await allNotes();
  } catch {
    if (rev === journalRevision)
      el.textContent = "浏览器存储不可用。请使用允许本地存储的浏览器打开。";
    return;
  }
  if (rev !== journalRevision || currentPage !== "journal") return;
  notes.sort((a, b) => b.created - a.created);
  if (!notes.length) {
    el.innerHTML =
      '<div class="panel empty"><i data-lucide="notebook"></i><h2>你的第一份观测手记</h2><p>在观星台选一颗星，把它的方位、自己的照片和感受保存在这里。</p><a class="gold-button" href="#sky">去观星台找星</a></div>';
    icons();
    return;
  }
  el.innerHTML =
    '<div class="notes-grid">' +
    notes
      .map((n) => {
        if (n.skyValueTheme) return '<article class="note-card"><span class="obj-tag">' +
          escape(observationLabel(n)) + ' · 学习随想</span><h2>' + escape(n.title) +
          '</h2><div class="secondary">天空与我们 · ' + escape(n.skyValueTitle) + '</div>' +
          (n.skyValueContext?.summary ? '<p class="fine">' + escape(n.skyValueContext.summary) + '</p>' : '') + '<p>' +
          escape(n.text) + '</p><div class="actions"><a class="soft-button" href="#values/' +
          escape(n.skyValueTheme) + (n.skyValueJourney === "moon" ? '/moon' : '') + '">回到这个主题</a></div></article>';
        let img = "";
        const fieldSummary = n.field && Object.hasOwn(sightings, n.field.sighting)
          ? '<p class="field-result-summary">肉眼 · ' + sightings[n.field.sighting] +
            (Object.hasOwn(alignments, n.field.alignment) ? "　准星标签 · " + alignments[n.field.alignment] : "") +
            "</p>" + (n.field.source === "photo" ? '<p class="fine">' +
              escape(photoResultText(n.field.recognition, n.target.name)) + "</p>" : "") +
            (Number.isFinite(n.field.plannedAt) && n.field.plannedCity
              ? '<p class="fine">原计划 · ' + escape(n.field.plannedCity) + " " +
                escape(tonightTime(new Date(n.field.plannedAt), n.field.plannedTimeZone ?? "Asia/Shanghai")) + "</p>"
              : "")
          : "";
        if (n.photo) {
          const u = URL.createObjectURL(n.photo);
          urls.push(u);
          img = '<img src="' + u + '" loading="lazy" alt="这次观测保存的照片">';
        }
        return (
          '<article class="note-card"><span class="obj-tag">' +
          escape(observationLabel(n)) + (n.practice ? " · 星图演练" : n.planned ? " · 计划观测" : "") +
          "</span><h2>" +
          escape(n.title) +
          '</h2><div class="secondary">' +
          escape(n.target.name) +
          " · " +
          direction(n.target.az) +
          " · 仰角 " +
          n.target.alt.toFixed(1) +
          "°</div>" +
          fieldSummary +
          img +
          "<p>" +
          escape(n.text) +
          '</p><div class="actions"><button class="soft-button" data-restore="' +
          n.id +
          '">重看星图</button><button class="soft-button" data-song="' +
          n.id +
          '"><i data-lucide="music-2"></i>听星图配乐</button></div></article>'
        );
      })
      .join("") +
    "</div>";
  icons();
  el.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const n = notes.find((n) => n.id === (b.dataset.restore || b.dataset.song));
    if (!n) return;
    if (b.dataset.restore) {
      Object.assign(state, {
        city: n.city,
        day: n.day,
        minutes: n.minutes,
        selected: n.target.id,
      });
      recalc();
      if (n.view && [n.view.az, n.view.alt, n.view.fov].every(Number.isFinite))
        look.set(n.view.az, n.view.alt, n.view.fov);
      else if (selectedTarget.alt >= 0) look.aim(selectedTarget, false);
      location.hash = "sky";
    } else {
      openDialog(
        "这片星空的旋律",
        "<p>" +
          escape(observationLabel(n)) +
          '</p><p class="fine">按方位角从小到大演奏。高度确定音阶，视星等控制力度。这是依据观测数据创作的音乐。</p><div class="callout">' +
          n.melody.map((s) => escape(s.name)).join(" · ") +
          '</div><div class="actions"><label>音色 <select id="timbre"><option value="sine">柔和</option><option value="triangle">清亮</option></select></label><button id="play-song" class="gold-button">播放</button></div><p id="song-status" class="fine" role="status"></p>',
      );
      $("play-song").onclick = async (ev) => {
        const button = ev.currentTarget,
          stat = $("song-status");
        stopActiveVoice();
        button.disabled = true;
        stat.textContent = "正在演奏…";
        try {
          await playMusic(n.melody, $("timbre").value);
          stat.textContent = "演奏结束";
        } catch {
          stat.textContent = "尚未取得音频播放权限，请重试。";
        }
        button.disabled = false;
      };
    }
  };
}
dialog.addEventListener("click", (event) => {
  if (event.target.closest('a[href^="#"]')) dialog.close();
});
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  disposeTargetInsight?.();
  disposeTargetInsight = undefined;
  stopMusic();
});
const tour = createTour({ view, look, redraw: draw, icons });
let calendarOrigin;
let requestedCalendarGuide;
const calendarDialog = createCalendarDialog($("calendar-preview-dialog"), {
  getCity: () => currentPage === "sky" ? state.city : observingCity,
  pauseBackground() {
    const continueTour = currentPage === "tour" && $("tour-speak").dataset.playback === "playing";
    const continueClock = currentPage === "sky" && Boolean(playback);
    stopPlayback();
    if (currentPage === "sky") look.stop();
    stopActiveVoice();
    return () => {
      if (document.hidden) return;
      if (continueTour && $("tour-speak").dataset.playback === "paused") $("tour-speak").click();
      if (continueClock && !playback) $("play-time").click();
    };
  },
  onExpand(destination, origin) {
    if (currentPage !== "calendar") calendarOrigin = origin;
    requestedCalendarGuide = destination.startsWith("#calendar/geminids-") ? destination : undefined;
    location.hash = destination;
  },
});

function minimizeCalendar(city) {
  const origin = calendarOrigin;
  const destination = origin?.originHash || "#sky";
  const selection = location.hash;
  if (!origin) { state.city = city; recalc(); }
  window.addEventListener("hashchange", () => {
    if (location.hash !== destination) return;
    if (origin) window.scrollTo({ top: origin.scrollY, behavior: "instant" });
    calendarDialog.open(selection, origin?.opener ?? $("sky-calendar-open"));
  }, { once: true });
  location.hash = destination;
}
const moduleVoiceRoot = $("module-voice");
const topVoiceHost = moduleVoiceRoot.parentElement;
const learnTopics = new Map(Array.from($("learn-overview").querySelectorAll("[data-learn-topic]"),
  (link) => [link.dataset.learnTopic, link.textContent]));
const moduleGuide = createModuleVoice(moduleVoiceRoot);
const observingRed = createObservingRed();
const phoneSky = createPhoneSky({
  getCity: () => observingCity,
  onBeforeOpen: observingRed.prepareFieldOpen,
  onPhoto(result) {
    pendingPhotoObservation = photoObservation(result);
  },
});
const tonightVoice = createPhoneSkyVoice();

function beginFieldObservation(plan) {
  if (!plan) return;
  stopPlayback();
  stopActiveVoice();
  phoneSky.open({ ...plan, onRecord: (result) => recordFieldObservation(plan, result) });
}

function keepObservationPlan(city, astronomy) {
  const record = makeObservationPlan(city, astronomy);
  if (!record || !saveObservationPlan(record)) {
    notify("未能保存观星计划，请检查浏览器的本机存储。");
    return false;
  }
  notify("已保存。回到首页的「今晚认一颗星」可打开现场找星。");
  return true;
}

function openTonightPlan(city, plan) {
  rememberCity(city);
  if (currentPage === "sky" && location.hash === "#sky/tonight") {
    state.city = city;
    tonightPlan = plan;
    if (aimTonightRecommendation()) showSky();
    return;
  }
  pendingTonight = plan;
  location.hash = "sky/tonight";
}

function reviewSavedPlan(plan) {
  const recommendedTime = new Date(plan.plannedAt);
  openTonightPlan(plan.city, {
    targetId: plan.targetId,
    target: { id: plan.targetId, name: plan.targetName },
    recommendedTime,
    windowStart: Number.isFinite(plan.windowStart) ? new Date(plan.windowStart) : null,
    windowEnd: Number.isFinite(plan.windowEnd) ? new Date(plan.windowEnd) : null,
    timeZone: plan.city.timeZone ?? "Asia/Shanghai",
  });
}

function showObservationPlanCode(plan) {
  const code = encodeObservationPlan(plan);
  if (!code) return;
  openDialog("观星计划码",
    '<div class="form-grid"><p class="fine">可把计划码存到手机备忘录。预览换地址时，在首页点「恢复计划」并粘贴。</p>' +
    '<label>计划码<input id="field-plan-code" type="text" readonly></label>' +
    '<button class="gold-button" id="copy-field-plan" type="button">复制计划码</button><p id="copy-field-status" role="status"></p></div>');
  const input = $("field-plan-code");
  input.value = code;
  $("copy-field-plan").onclick = async () => {
    const status = $("copy-field-status");
    try {
      await navigator.clipboard.writeText(code);
      if (status) status.textContent = "已复制计划码。";
    } catch {
      input.focus();
      input.select();
      if (status) status.textContent = "已选中计划码，可以手动复制。";
    }
  };
}

function restoreObservationPlan(refresh) {
  openDialog("恢复观星计划",
    '<form class="form-grid" id="restore-field-form"><p class="fine">粘贴已保存的计划码，恢复原来的城市、时刻和目标。</p>' +
    '<label>计划码<input id="restore-field-code" type="text" required maxlength="90" autocomplete="off" spellcheck="false" autocapitalize="none"></label>' +
    '<p id="restore-field-status" class="error" role="alert"></p><button class="gold-button" type="submit">恢复计划</button></form>');
  $("restore-field-form").onsubmit = (event) => {
    event.preventDefault();
    const plan = decodeObservationPlan($("restore-field-code").value);
    if (!plan || !saveObservationPlan(plan)) {
      $("restore-field-status").textContent = plan ? "无法保存，请检查本机存储。" : "计划码无法识别，请检查是否复制完整。";
      return;
    }
    dialog.close();
    refresh();
    notify("已恢复" + plan.targetName + "的观星计划。");
  };
}

$("phone-sky-open").onclick = () => {
  const plan = betelgeuseSession?.mode === "tonight"
    ? makeObservationPlan(betelgeuseSession.city, betelgeuseSession.plan)
    : tonightPlan?.targetId === state.selected && makeObservationPlan(state.city, tonightPlan);
  if (plan) beginFieldObservation(plan);
  else {
    stopPlayback();
    stopActiveVoice();
    phoneSky.open();
  }
};
let startTourOnEnter = false;
let startGalaxyJourneyOnEnter = false;
let startStoryOnEnter;
let currentPlanetDiscovery = false;
const welcome = createSiteWelcome({
  container: $("site-welcome"),
  audio: $("tour-audio"),
  getCity: () => observingCity,
  onPrepareTour: tour.prepare,
  onStartTour() {
    startTourOnEnter = true;
    location.hash = "tour";
  },
});
const tonightPanel = createTonightPanel($("site-tonight"), {
  cities,
  getCity: () => observingCity,
  locate: locateDeviceCity,
  onOpen: openTonightPlan,
  getSavedPlan: readObservationPlan,
  onSavePlan: keepObservationPlan,
  onStartField: beginFieldObservation,
  onReviewPlan: reviewSavedPlan,
  onShowPlanCode: showObservationPlanCode,
  onRestorePlan: restoreObservationPlan,
});
$("welcome-tonight").onclick = tonightPanel.reveal;
const skyWeather = createSkyWeather({
  button: $("sky-weather-open"),
  openDialog,
  closeDialog: () => dialog.close(),
  onPick: openTonightPlan,
});

const guideCompletion = {
  sky: { text: "已走过选城市、找星和读方位仰角。接下来选一颗想看的星，在自己的城市星图里找一找。", label: "自己选一颗星", selector: "#find-star", click: true },
  intro: { text: "已认识地平线、方位和仰角。可以把读图方法带到你所在城市的天空。", label: "去读我的城市星图", href: "#sky" },
  earth: { text: "已比较两地的纬度与星空。再换一座城市，自己看看北极星高度怎样改变。", label: "自己换座城市比较", selector: "#compare-city" },
  seasons: { text: "已看过夏季大三角和冬夜的猎户座。现在选一个季节，自由转动星空。", label: "自己选一个季节", selector: ".season-picker" },
  constellations: { text: "已认识星座边界和辨认线索。可以搜索一个感兴趣的星座，看看它在哪里。", label: "查一个感兴趣的星座", selector: ".constellation-search input" },
  stars: { text: "已看过亮星档案。接下来可以查看这颗星在你所在城市的方向和高度。", label: "去当地星空找这颗星", selector: ".star-library-actions button", click: true },
  solar: { text: "已对照日地月的位置与月相。现在自己拨动时间，看看地球上看到的亮面怎样变化。", label: "自己拨动月相", selector: "#solar-moon-range" },
  scale: { text: "已转动地球、查看内部并拉远到地月系统。现在可以继续选一个对象，看看它的组成与归属。", label: "继续选择一个3D对象", selector: ".object-chooser select" },
  north: { text: "已比较不同地点的辨向方法。选择一个地点，再核对星位与地平线的关系。", label: "自己选地点练习", selector: "#north-city-picks" },
  stories: { text: "已把故事和对应的星空对照起来。可以继续选一篇故事，或在观星台寻找故事里的天体。", label: "继续选择故事", selector: ".story-toolbar" },
  photo: { text: "已练习在实拍中辨认星形。可以选公开示例继续练习，也可以尝试自己的照片。", label: "试认一张照片", selector: "#photo-recognition" },
  journal: { text: "手记会把地点、时刻、照片和感受留在一起。可以从一次本地找星开始记录。", label: "去观星台开始记录", href: "#sky" },
  tour: { text: "已了解导览的操作。现在可以跟着声音和画面，从恒星、行星一路认识星空。", label: "开始完整星空导览", run: () => tour.start() },
};

function guideCompletionAction(item) {
  if (item.href) { location.hash = item.href; return; }
  if (item.run) { item.run(); return; }
  const target = lesson.querySelector(item.selector) ?? document.querySelector(item.selector);
  if (!target || !target.getClientRects().length) return;
  target.scrollIntoView({behavior: "smooth", block: "center"});
  if (item.click) target.click();
  else {
    const control = target.matches("button, input, select, a, [tabindex]") ? target : target.querySelector("button, input, select, a, [tabindex]");
    control?.focus({preventScroll: true});
  }
}

function guideFor(key, isLesson) {
  const intro = moduleVoice[key];
  if (!intro) return null;
  const lessonPlan = lessonVoiceScenes[key] ?? lessonModelVoice[key];
  let plan = lessonPlan?.(lesson, { scaleLesson });
  if (key === "sky") plan = createSkyVoiceContext();
  if (galaxyLesson) plan = galaxyLesson.voice;
  if (key === "north") {
    const show = (city) => () => lesson.querySelector(`[data-north-city="${city}"]`).click();
    plan = {
      introCues: [
        { at: 0, target: "#north-sky-stage", text: "北京 · 沿斗口找北极星", run: show("beijing") },
        { at: 4, target: "#north-sky-stage", text: "新加坡 · 北极星几乎贴地平线", run: show("singapore") },
        { at: 7.2, target: "#north-sky-stage", text: "悉尼 · 用南十字先找南", run: show("sydney") },
        { at: 10.5, target: "#north-compare", text: "比一比三座城市的读数" },
      ],
      steps: [{ voice: "north-practice", target: "#north-city-picks", cues: [
        { at: 3.8, target: "#north-compare", text: "看看北极星在地平线以上还是以下" },
        { at: 7.6, target: "#north-method", text: "按所选地点的办法认方向" },
      ] }],
    };
  }
  if (key === "learn") {
    plan = learnIntroScene($("learn-intro-scene"), $("learn-orion-photo"));
  }
  const completion = guideCompletion[key];
  return {
    key,
    intro,
    continuous: isLesson,
    detachWithin: isLesson ? "#lesson :is(canvas, button, select, input, summary)" : undefined,
    ...plan,
    ...(completion ? {
      completionText: completion.text,
      completionActionLabel: completion.label,
      onCompleteAction: () => guideCompletionAction(completion),
    } : {}),
    steps: plan?.steps?.map((step) => ({ ...step, clip: detailVoice[step.voice] })),
    actionLabel: key === "tour" ? "开始完整导览" : intro.actionLabel,
    onAction: key === "tour" ? tour.start : intro.target ? () => { location.hash = intro.target; } : null,
  };
}

$("tour-local").addEventListener("click", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  Object.assign(state, localNow(), { city: observingCity, selected: null });
  recalc();
});
function route() {
  calendarDialog.close(false);
  phoneSky.close();
  const navigation = ++calendarNavigation;
  const focusCalendarGuide = requestedCalendarGuide === location.hash;
  requestedCalendarGuide = undefined;
  const [path, query = ""] = location.hash.slice(1).split("?");
  const [name, section, article, detail] = path.split("/");
  const photoContext = path === "learn/photo" ? pendingPhotoObservation ?? photoObservation() : undefined;
  pendingPhotoObservation = undefined;
  const betelgeuseMode = path === "sky/tonight/betelgeuse" ? "tonight"
    : path === "sky/practice/betelgeuse" ? "practice" : null;
  const preparedBetelgeusePlan = betelgeuseMode === "tonight" ? pendingBetelgeusePlan : undefined;
  pendingBetelgeusePlan = undefined;
  const wantsDevicePosition = betelgeuseMode === "tonight" && autoLocateBetelgeuse;
  autoLocateBetelgeuse = false;
  betelgeuseSession?.weatherRequest?.abort();
  betelgeuseSession = undefined;
  $("betelgeuse-task").hidden = true;
  const planetDiscovery = path === solarDiscoveryRoute;
  const isDunhuang = path === dunhuangRoute;
  const isCrabNebula = path === crabNebulaRoute;
  const isOrionScorpius = path === orionScorpiusRoute;
  const isQixiStory = path === qixiStoryRoute;
  const isMatariki = path === matarikiStoryRoute;
  const isEmu = path === emuStoryRoute;
  const isStoryGuide = isDunhuang || isCrabNebula || isOrionScorpius || isQixiStory || isMatariki || isEmu;
  const isStoryRegion = article === "world" || article === "china";
  const isStellarAtlas = name === "learn" && section === "stars" && article === "atlas";
  const isOrbitComparison = path === "learn/stars/motion/compare/orbit";
  const isJupiterComparison = path === "learn/stars/motion/compare/jupiter";
  const isSkyMotionComparison = isOrbitComparison || isJupiterComparison || path === "learn/stars/motion/compare";
  const isBetelgeuseMotion = path === "learn/stars/motion" || isSkyMotionComparison;
  const isDipper = path === dipperSkyRoute;
  const isTonight = path === "sky/tonight";
  const nextPage = path === roomBetelgeuseRoute ? "room"
    : ["welcome", "tour", "sky", "learn", "journal", "calendar", "values"].includes(name) ? name : "welcome";
  if (nextPage !== "calendar") calendarOrigin = undefined;
  if (nextPage !== "sky") skyWeather.leave();
  const nextTab = nextPage === "learn" && learnTopics.has(section) ? section : null;
  const guideKey = planetDiscovery || isStoryGuide || isStellarAtlas || isBetelgeuseMotion ? null : nextPage === "learn" && nextTab
    ? nextTab === "galaxies" ? galaxyVoiceKey(article) : nextTab : nextPage;
  const keepPractice = moduleGuide.beforeRoute(guideKey);
  disposeRoomExperience?.();
  disposeRoomExperience = null;
  disposeSkyValues?.();
  disposeSkyValues = null;
  disposeCalendar?.();
  disposeCalendar = undefined;
  disposeStellarAtlas?.();
  disposeStellarAtlas = undefined;
  disposeBetelgeuseMotion?.();
  disposeBetelgeuseMotion = undefined;
  disposePhotoLesson?.();
  disposePhotoLesson = undefined;
  scaleLesson?.dispose();
  scaleLesson = null;
  disposeSolarLesson?.();
  disposeSolarLesson = null;
  galaxyLesson?.dispose();
  galaxyLesson = null;
  galaxyJourney?.dispose();
  galaxyJourney = null;
  galaxyOverview?.dispose();
  galaxyOverview = null;
  disposeNorthLesson?.();
  disposeNorthLesson = null;
  storyGuide?.dispose();
  storyGuide = null;
  if (currentPage === "tour" && (nextPage !== "tour" || currentPlanetDiscovery !== planetDiscovery)) tour.leave();
  if (currentPage === "welcome" && nextPage !== "welcome") {
    welcome.leave();
    tonightPanel.leave();
  }
  if (!isTonight) {
    $("tonight-observation").hidden = true;
    tonightVoice.stop();
    tonightPlan = undefined;
  }
  currentPage = nextPage;
  document.documentElement.toggleAttribute("data-observing-page", currentPage === "sky");
  const voiceHost = currentPage === "learn"
    ? $(nextTab ? "learn-lesson-voice" : "learn-overview-voice")
    : topVoiceHost;
  if (moduleVoiceRoot.parentElement !== voiceHost) voiceHost.prepend(moduleVoiceRoot);
  currentPlanetDiscovery = planetDiscovery;
  currentDipper = isDipper;
  currentConstellation = nextPage === "sky" && section === "constellations" && constellationsById.has(article)
    ? article
    : null;
  if (!currentConstellation) {
    $("constellation-sky-info").hidden = true;
    if ($("toast").textContent === belowConstellationNotice) notify("");
  }
  mapTip.hidden = true;
  $("site-welcome").hidden = currentPage !== "welcome";
  for (const p of ["sky", "learn", "journal", "room", "calendar", "values"])
    $(p).hidden = p !== currentPage && !(p === "sky" && currentPage === "tour");
  document.querySelectorAll(".top nav a, .top .brand").forEach((a) => {
    if (a.hash === "#" + (currentPage === "calendar" ? "sky" : currentPage)) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (currentPage !== "sky") {
    stopPlayback();
    look.stop();
    cleanSky(false, false);
    if ($("sky-stage").classList.contains("expanded")) {
      expanded(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  }
  if (currentPage !== "journal") {
    ++journalRevision;
    revokePhotos();
    $("entries").onclick = null;
  }
  if (currentPage === "welcome") {
    welcome.enter();
    tonightPanel.enter();
  }
  if (currentPage === "tour") {
    tour.enter(planetDiscovery ? { planetDiscovery: true } : undefined);
    if (startTourOnEnter || planetDiscovery) {
      $("tour-title").focus({ preventScroll: true });
      tour.start();
    }
  }
  startTourOnEnter = false;
  if (currentPage === "calendar") {
    stopMusic();
    const host = $("calendar"), hash = location.hash, params = new URLSearchParams(query);
    const city = calendarCity(params, observingCity);
    host.textContent = "正在计算" + city.name + "的天象…";
    import("./sky-calendar.js").then(({ mountSkyCalendar }) => {
      if (calendarNavigation !== navigation || location.hash !== hash) return;
      disposeCalendar = mountSkyCalendar(host, {
        city, eventId: section, mode: article, params, locate: locateDeviceCity,
        onMinimize: () => minimizeCalendar(city),
        onReturn() { state.city = city; recalc(); },
        onChooseCity(chosen) { rememberCity(chosen); state.city = chosen; recalc(); },
        onSky(time, targetId) {
          Object.assign(state, localNow(time.getTime()), { city, selected: targetId });
          recalc();
          if (selectedTarget.alt >= 0) look.aim(selectedTarget, false);
          else look.set(selectedTarget.az, 8, view.fov);
          location.hash = "sky";
        },
      });
      if (focusCalendarGuide) {
        const heading = host.querySelector(".gem-heading");
        heading?.scrollIntoView({ block: "start", behavior: "instant" });
        heading?.querySelector(".gem-play")?.focus({ preventScroll: true });
      }
    }).catch((error) => {
      if (calendarNavigation !== navigation || location.hash !== hash) return;
      console.error("天象日历加载失败", error);
      host.innerHTML = '<p>暂时无法载入天象日历。</p><button class="soft-button" type="button">重新载入</button> <a href="#sky">回到观星台</a>';
      host.querySelector("button").onclick = () => location.reload();
    });
  }
  if (currentPage === "room") {
    stopMusic();
    disposeRoomExperience = renderRoomExperience($("room"), observingCity);
  }
  if (currentPage === "values") {
    stopMusic();
    const mountValues = section === "feelings" && article === "moon" ? mountMoonFeelings : mountSkyValues;
    disposeSkyValues = mountValues($("values"), {
      city: observingCity, ...localNow(), themeId: section, locate: locateDeviceCity,
      onChooseCity(chosen) { rememberCity(chosen); state.city = chosen; recalc(); },
      onObserve(chosen, at) {
        rememberCity(chosen);
        Object.assign(state, localNow(at.getTime()), { city: chosen, selected: "Moon" });
        recalc();
        look.set(selectedTarget.az, Math.max(4, selectedTarget.alt), 65);
        location.hash = "sky";
      },
      async onRecord({ theme, text, journey, context }) {
        const now = localNow();
        await addNote({
          id: crypto.randomUUID(), created: Date.now(),
          city: { ...observingCity }, ...now,
          title: "天空与我们 · " + theme.title, text,
          skyValueTheme: theme.id, skyValueTitle: theme.title,
          ...(journey && { skyValueJourney: journey }),
          ...(context && { skyValueContext: context }),
        });
      },
    });
  }
  if (currentPage === "sky") {
    if (betelgeuseMode) startBetelgeuseTask(betelgeuseMode, observingCity, preparedBetelgeusePlan);
    if (isTonight) {
      state.city = observingCity;
      tonightPlan = pendingTonight ?? planTonight(observingCity);
      pendingTonight = undefined;
      if (!aimTonightRecommendation()) {
        Object.assign(state, localNow(), { selected: null });
        recalc();
        startView();
      }
    }
    if (currentConstellation) aimConstellation();
    if (currentDipper) {
      const tonight = pendingDipper ?? dipperTonight(observingCity);
      pendingDipper = null;
      Object.assign(state, { city: observingCity, day: tonight.day, minutes: tonight.minutes, selected: tonight.target });
      recalc();
      aimDipper();
    }
    showSky();
    explore();
    if (wantsDevicePosition) void useBetelgeusePosition();
  }
  if (currentPage === "learn") {
    tab = nextTab;
    $("learn-overview").hidden = Boolean(tab);
    $("learn-lesson-toolbar").hidden = !tab;
    lesson.hidden = !tab;
    $("learn-topic-name").textContent = isSkyMotionComparison ? "夜空亮点对照" :
      isBetelgeuseMotion ? "参宿四观测练习" : learnTopics.get(tab) ?? "";
    if (tab === "stories" && !isStoryGuide) chooseStory(article);
    if (!tab) {
      lesson.replaceChildren();
    } else if (tab === "seasons") {
      renderSeasonLibrary(lesson, {
        selectedId: article,
        onSelect: (id) => (location.hash = "learn/seasons/" + id),
        onLocate: openSeasonExample,
        onInspect: (id) => (location.hash = "learn/stars/" + id),
      });
    } else if (isBetelgeuseMotion) {
      lesson.textContent = "正在计算星位…";
      const pageModule = isSkyMotionComparison
        ? import("./sky-motion-compare.js").then((module) => module.mountSkyMotionComparison)
        : import("./betelgeuse-motion.js").then((module) => module.mountBetelgeuseMotion);
      pageModule.then((mountMotionLesson) => {
        if (calendarNavigation !== navigation) return;
        disposeBetelgeuseMotion = mountMotionLesson(lesson, {
          city: observingCity,
          startAt: isJupiterComparison ? "jupiter" : isOrbitComparison ? "orbit" : undefined,
          locate: locateDeviceCity,
          onChooseCity(chosen) {
            rememberCity(chosen);
            state.city = chosen;
            recalc();
          },
          onObserve(chosen, plan) {
            rememberCity(chosen);
            pendingBetelgeusePlan = plan;
            location.hash = "sky/tonight/betelgeuse";
          },
        });
      }).catch((error) => {
        if (calendarNavigation !== navigation) return;
        console.error("星图练习加载失败", error);
        lesson.innerHTML = '<p>星图练习暂时无法载入。</p><button class="soft-button" type="button">重新载入</button>';
        lesson.querySelector("button").onclick = () => location.reload();
      });
    } else if (isStellarAtlas) {
      disposeStellarAtlas = renderStellarAtlas(lesson, {
        ...state,
        selectedId: detail === "start" ? undefined : detail,
        startGuide: detail === "start",
        onObserve: openBetelgeuseTonight,
        onPractice: () => { location.hash = "sky/practice/betelgeuse"; },
        onLocate: locateFromLesson,
        onSelect: (id) => history.replaceState(null, "", "#learn/stars/atlas/" + id),
      });
    } else if (tab === "stars") {
      renderStarLibrary(lesson, {
        selectedId: article,
        onSelect: (id) => (location.hash = "learn/stars/" + id),
        onLocate: locateFromLesson,
      });
    } else if (tab === "solar") {
      disposeSolarLesson = renderSolarLibrary(lesson, { ...state, onLocate: locateFromLesson });
    } else if (tab === "constellations") {
      renderConstellationLibrary(lesson, {
        selectedId: article,
        city: state.city,
        day: state.day,
        minutes: state.minutes,
        sky,
        onLocate: (id) => (location.hash = "sky/constellations/" + id),
      });
    } else if (tab === "scale") {
      scaleLesson = renderScaleLesson(lesson);
    } else if (tab === "galaxies") {
      if (article === "journey") {
        galaxyJourney = renderGalaxyJourney(lesson);
        if (startGalaxyJourneyOnEnter) galaxyJourney.start();
      } else if (galaxyCaseFor(article)) {
        galaxyLesson = renderGalaxyLesson(lesson, { city: observingCity, id: article });
      } else {
        warmGalaxyJourney();
        galaxyOverview = renderGalaxyOverview(lesson, {
          cases: galaxyCases,
          onStart() {
            startGalaxyJourneyOnEnter = true;
            location.hash = "learn/galaxies/journey";
          },
        });
      }
    } else if (isDunhuang) {
      storyGuide = renderDunhuangStory(lesson, {
        city: observingCity,
        onLocate(tonight) {
          pendingDipper = tonight;
          location.hash = dipperSkyRoute;
        },
      });
    } else if (isCrabNebula) {
      storyGuide = renderCrabNebulaStory(lesson, {
        observation: { city: observingCity, day: state.day, minutes: state.minutes },
        onLocate(observation) {
          Object.assign(state, { ...observation, selected: tianguanId });
          recalc();
          locateFromLesson(tianguanId);
        },
      });
    } else if (isOrionScorpius || isMatariki || isEmu) {
      const renderStory = isEmu ? renderEmuStory : isMatariki ? renderMatarikiStory : renderOrionScorpiusStory;
      storyGuide = renderStory(lesson, {
        onLocate(observation, target) {
          Object.assign(state, { ...observation, selected: target });
          recalc();
          if (target) locateFromLesson(target);
          else {
            startView();
            location.hash = "sky";
          }
        },
      });
    } else if (isQixiStory) {
      storyGuide = renderQixiStory(lesson, {
        observation: { city: observingCity, day: state.day, minutes: state.minutes },
        onLocate(observation, target, camera) {
          Object.assign(state, { ...observation, selected: target });
          recalc();
          if (camera) {
            look.set(camera.az, camera.alt, camera.fov);
            location.hash = "sky";
          } else locateFromLesson(target);
        },
      });
    } else if (tab === "north") {
      disposeNorthLesson = renderNorthLesson(lesson, { city: observingCity });
    } else {
      const dispose = renderLesson(tab, lesson, state, {
        city: useCity, focus, note: newNote,
        photoObservation: photoContext,
        onInspectPhoto: locateFromLesson,
        onRecordPhoto: recordPhotoObservation,
        openStory(path) {
          startStoryOnEnter = path;
          location.hash = path;
        },
      });
      if (tab === "photo") disposePhotoLesson = dispose;
    }
  }
  startGalaxyJourneyOnEnter = false;
  if (storyGuide && startStoryOnEnter === path) storyGuide.start();
  startStoryOnEnter = undefined;
  if (currentPage === "journal") journal();
  moduleGuide.setContext(guideFor(guideKey, currentPage === "learn"), keepPractice);
  icons();
  if (keepPractice) return;
  if (currentPage === "learn" && tab === "solar" && article === "moon") {
    $("solar-moon-title").closest("article").scrollIntoView({ behavior: "instant" });
  } else if (scaleLesson && article === "explore") {
    scaleLesson.stage.scrollIntoView({ behavior: "instant" });
  } else if (scaleLesson && article === "objects") {
    scaleLesson.objects.scrollIntoView({ behavior: "instant" });
  } else if (currentPage === "learn" && tab === "stories" && article && !isStoryGuide && !isStoryRegion) {
    lesson.querySelector(".reading")?.scrollIntoView({ block: "start", behavior: "instant" });
  } else window.scrollTo({ top: 0, behavior: "instant" });
}
recalc();
if (sky.sunAlt > -6) {
  state.minutes = 20 * 60;
  state.selected = null;
  recalc();
}
startView();
window.addEventListener("hashchange", route);
window.addEventListener("pagehide", stopMusic);
window.addEventListener("pagehide", stopPlayback);
window.addEventListener("pagehide", stopActiveVoice);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopPlayback();
    stopActiveVoice();
  }
});
new ResizeObserver(() => {
  draw();
  if (currentPage === "sky" && $("mini-dipper")) patternArt($("mini-dipper"), "dipper");
}).observe($("sky-map"));
route();
