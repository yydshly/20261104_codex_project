import { cities } from "./data/cities.js";
import { seasons } from "./data/seasons.js";
import { endGlobeGuide, guideGlobe } from "./globe.js";
import { showConstellationExample } from "./learn-constellations.js";
import { finishSeasonExample, guideSeasonExample, showSeasonExample } from "./learn-seasons.js";
import { showStarProfile } from "./learn-stars.js";
import { guideLessonSky, resetLessonSky, stopLessonSky } from "./lesson-sky.js";
import { clamp } from "./perspective.js";
import { instant, starAt } from "./sky.js";
import { blendCamera } from "./tour-visuals.js";

const beijing = cities.find(({ id }) => id === "beijing");
const summer = seasons.find(({ id }) => id === "summer");
const winter = seasons.find(({ id }) => id === "winter");
const polaris = 11767;
const orionBelt = [25930, 26311, 26727];
const comparisonCities = ["guangzhou", "haikou", "sydney", "wellington"];

const within = (host, selector) => () => host.querySelector(selector);

function timedMotion(start, duration, draw) {
  let last;
  return {
    run() { last = undefined; },
    update({ currentTime, reducedMotion }) {
      const progress = reducedMotion ? 1 : clamp((currentTime - start) / duration, 0, 1);
      if (progress === last) return;
      last = progress;
      draw(progress ** 2 * (3 - 2 * progress), progress);
    },
  };
}

function skyMotion(draw, from, to, start, duration, prepare) {
  const motion = timedMotion(start, duration, (eased, progress) =>
    draw(blendCamera(from, to, eased), progress));
  return {
    ...motion,
    run() {
      motion.run();
      prepare?.();
    },
  };
}

export const lessonVoiceScenes = {
  seasons(lesson) {
    const preview = within(lesson, ".season-chart-stage");
    const picker = within(lesson, ".season-picker");
    const belt = starAt(orionBelt[1], instant(winter.day, winter.minutes), beijing);
    const summerRise = { az: summer.camera.az + 34, alt: 40, fov: 72 };
    const winterHorizon = { az: belt.az - 25, alt: 12, fov: 68 };
    const beltView = { az: belt.az, alt: belt.alt, fov: 36 };
    const showSummer = (camera, progress) => guideSeasonExample(lesson, camera, {
      target: progress === 0 ? null : summer.target,
      layers: { patternProgress: progress, labels: progress > 0.55 ? summer.stars : [],
        focusIds: summer.stars, focusPulse: progress * 0.72 },
    });
    const showWinter = (camera, progress) => guideSeasonExample(lesson, camera, {
      target: null,
      layers: { terrain: true, patternProgress: progress, labels: progress > 0.55 ? orionBelt : [],
        focusIds: orionBelt, focusPulse: progress * 0.82 },
    });
    const finish = () => finishSeasonExample(lesson);
    return {
      introCues: [
        { at: 0, target: preview, text: "先看北京的夏季夜空", run: () => showSeasonExample(lesson, "summer") },
        { at: 6, target: preview, text: "换到冬夜 · 认猎户座的腰带", run: () => showSeasonExample(lesson, "winter") },
        { at: 11.77, target: picker, text: "选一个季节，自己环视这片天空" },
      ],
      steps: [{
        voice: "seasons-practice",
        target: picker,
        detachWithin: ".season-picker, .season-chart-stage",
        cues: [
          { at: 0, target: within(lesson, '[data-season-id="summer"]'), text: "先切到北京夏夜",
            run() { showSeasonExample(lesson, "summer"); showSummer(summerRise, 0); } },
          { at: 1.64, target: preview, text: "镜头抬高，三颗亮星连成夏季大三角",
            ...skyMotion(showSummer, summerRise, summer.camera, 1.64, 1.45) },
          { at: 3.4, target: within(lesson, '[data-season-id="winter"]'), text: "换到北京冬夜",
            run() { showSeasonExample(lesson, "winter"); showWinter(winterHorizon, 0); } },
          { at: 4.72, target: preview, text: "转向猎户座，找排成短线的腰带三星",
            ...skyMotion(showWinter, winterHorizon, beltView, 4.72, 1.65) },
        ],
      }],
      onClose: finish,
      onDetach: finish,
    };
  },
  intro(lesson) {
    const sky = within(lesson, ".lesson-sky");
    const stage = within(lesson, ".lesson-sky-stage");
    const target = starAt(winter.target, instant(winter.day, winter.minutes), beijing);
    const horizon = { terrain: true, horizon: target.az, horizonLabel: true, patterns: [], labels: [] };
    const opening = { az: target.az - 38, alt: 9, fov: 72 };
    const facing = { az: target.az, alt: 11, fov: 72 };
    const centered = { az: target.az, alt: Math.max(18, target.alt - 4), fov: 64 };
    const panAt = 3.9;
    const riseAt = 7.31;
    const stop = () => stopLessonSky(sky());
    const aim = (pose) => guideLessonSky(sky(), pose, { immediate: true });
    const openHorizon = () => guideLessonSky(sky(), opening, {
      target: null, layers: horizon, immediate: true,
    });
    const markAltitude = () => guideLessonSky(sky(), facing, {
      target: winter.target,
      layers: { ...horizon, focusPulse: 1, altitudeArc: { az: target.az, degrees: target.alt } },
      immediate: true,
    });
    return {
      introCues: [
        {
          at: 0,
          target: stage,
          text: "星图反映从地面望出去的方向",
          run: openHorizon,
        },
        {
          at: panAt,
          target: stage,
          text: "沿地平线转身，看方位怎样变化",
          ...skyMotion(aim, opening, facing, panAt, 1.65),
        },
        {
          at: riseAt,
          target: stage,
          text: "抬头对准亮星，观察仰角",
          ...skyMotion(aim, facing, centered, riseAt, 1.45, markAltitude),
        },
      ],
      steps: [{
        voice: "chart-practice",
        target: stage,
        detachWithin: ".lesson-sky",
        cues: [
          { at: 0, target: stage, text: "沿地平线转动星图，朝向会变",
            ...skyMotion(aim, opening, facing, 0, 1.65, openHorizon) },
          { at: 1.87, target: stage, text: "相机转过了一个角度，画面下方的罗盘读数跟着变",
            run: () => aim(facing) },
          { at: 3.58, target: stage, text: "抬头对准参宿四，留意仰角读数增大",
            ...skyMotion(aim, facing, centered, 3.58, 1.75, markAltitude) },
          { at: 6.12, target: within(lesson, ".lesson-sky > button"), text: "复位视角回到原来的夜空",
            run: () => resetLessonSky(sky()) },
        ],
      }],
      onClose: stop,
      onDetach: stop,
    };
  },
  earth(lesson) {
    const globe = within(lesson, "#earth-map");
    const height = within(lesson, ".skyline-pair");
    const pickCity = within(lesson, "#compare-city");
    const stop = () => endGlobeGuide(globe());
    const turnStart = 4.03;
    const turn = (start, duration) => timedMotion(start, duration, (eased, progress) =>
      guideGlobe(globe(), eased, { moving: progress < 1 }));
    function chooseComparison() {
      const selector = pickCity();
      if (!selector) return;
      const latitude = Number(selector.dataset.observerLatitude);
      const options = [...selector.options].filter(({ value }) => value !== selector.value);
      const lower = options.filter(({ value }) => cities.find(({ id }) => id === value)?.lat < latitude);
      const next = comparisonCities.find((id) => lower.some(({ value }) => value === id))
        ?? lower[0]?.value ?? options[0]?.value;
      if (next) {
        selector.value = next;
        selector.dispatchEvent(new Event("change", { bubbles: true }));
      }
      guideGlobe(globe(), 0);
    }
    return {
      introCues: [
        {
          at: 0,
          target: globe,
          text: "同一时刻，比较两座城市的天空",
          run: () => guideGlobe(globe(), 0),
        },
        {
          at: turnStart,
          target: globe,
          text: "转动地球，找到两个观测点",
          ...turn(turnStart, 2.2),
        },
        {
          at: 7.19,
          target: height,
          text: "对照北极星离地平线的高度",
          run: () => guideGlobe(globe(), 1),
        },
        { at: 9.92, target: pickCity, text: "试试另一座对照城市" },
      ],
      steps: [{
        voice: "city-compare",
        target: pickCity,
        detachWithin: "#earth-map, #compare-city, #reset-earth-map",
        cues: [
          { at: 0, target: pickCity, text: "换一座城市，看看纬度和视角的变化", run: chooseComparison },
          { at: 3.57, target: height, text: "看北极星离两地地平线有多高" },
          { at: 5.85, target: globe, text: "转动地球，看看金色和浅蓝标记的两座城市",
            ...turn(5.85, 1.35) },
          { at: 7.29, target: within(lesson, ".compare"), text: "对照表中的纬度与北极星高度",
            run: () => guideGlobe(globe(), 1) },
        ],
      }],
      onClose: stop,
      onDetach: stop,
      onPause: stop,
    };
  },
  constellations(lesson) {
    const chart = within(lesson, ".constellation-figure");
    const search = within(lesson, ".constellation-search input");
    return {
      introCues: [
        {
          at: 0,
          target: chart,
          text: "从全天图认识星座天区",
          run: () => showConstellationExample(lesson, "UMa", true),
        },
        {
          at: 4.32,
          target: chart,
          text: "放大大熊座，看看它的边界和北斗七星",
          run: () => showConstellationExample(lesson, "UMa", false),
        },
        { at: 9, target: search, text: "输入另一个星座的名字，看看它的形状" },
      ],
      steps: [{
        voice: "constellation-practice",
        target: search,
        cues: [
          { at: 0, target: search, text: "输入猎户座，点开搜索结果" },
          {
            at: 3.51,
            target: () => lesson.querySelector("#constellation-name")?.textContent === "猎户座" ? chart() : null,
            text: "在猎户座的边界内找三颗排成一线的亮星",
          },
        ],
      }],
    };
  },
  stars(lesson) {
    const directory = within(lesson, ".star-library-directory");
    const detail = within(lesson, ".star-library-detail");
    const locate = within(lesson, ".star-library-actions button");
    return {
      introCues: [
        { at: 0, target: directory, text: "每颗亮星都有一张档案" },
        {
          at: 4.1,
          target: detail,
          text: "打开北极星档案，查看星座和距离",
          run: () => showStarProfile(lesson, polaris),
        },
        { at: 9.26, target: locate, text: "从档案打开自己的城市星空" },
      ],
      steps: [{
        voice: "bright-star-practice",
        target: directory,
        cues: [
          { at: 0, target: directory, text: "挑一颗想认识的亮星" },
          { at: 1.72, target: within(lesson, ".star-library-stats"), text: "看星等和距离，颜色可看档案里的亮星圆点" },
          { at: 5.31, target: locate, text: "在观星台查看这颗星此刻的位置" },
        ],
      }],
    };
  },
};
