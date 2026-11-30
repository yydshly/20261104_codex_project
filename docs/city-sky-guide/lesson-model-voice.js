import { chapters } from "./data/tour.js";
import { guideLessonSky, stopLessonSky } from "./lesson-sky.js";
import { moonCycle } from "./moon-cycle.js";
import { clamp } from "./perspective.js";

const slide = (seconds, start, end) => clamp((seconds - start) / (end - start), 0, 1);

function solar(lesson) {
  const find = (selector) => lesson.querySelector(selector);
  const lunarFigure = ".solar-moon-figure";
  const space = ".solar-orbit-preview";
  const quarter = (index) => find(`[data-quarter="${index}"]`)?.click();
  const start = 3.93;
  const end = 9.39;

  function showMoonOrbit() {
    const toggle = find(".solar-orbit-toggle");
    if (toggle?.getAttribute("aria-pressed") === "false") toggle.click();
  }

  function moveMoon(begin, finish) {
    return ({ currentTime, reducedMotion }) => {
      if (reducedMotion) return;
      const slider = find("#solar-moon-range");
      if (!slider) return;
      const { quarters } = moonCycle();
      const first = quarters[1].offset;
      const last = quarters[2].offset;
      slider.valueAsNumber = first + (last - first) * slide(currentTime, begin, finish);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    };
  }

  return {
    introCues: [
      {
        at: 0, target: lunarFigure, text: "左侧看日地月的三维排列，右侧看同一个月相",
        run() { showMoonOrbit(); quarter(1); },
      },
      { at: start, target: lunarFigure, text: "月球沿 3D 轨道移动，右侧亮面逐渐增多", update: moveMoon(start, end) },
      { at: end, target: lunarFigure, text: "月相来到满月", run: () => quarter(2) },
      { at: 11.28, target: "#solar-planets-title", text: "下方可查询当前城市可见的行星" },
    ],
    steps: [{
      voice: "moon-interaction",
      target: space,
      detachWithin: ".solar-moon :is(canvas, button, input)",
      prepare() {
        showMoonOrbit();
        quarter(1);
      },
      cues: [
        { at: 0, target: space, text: "认一认太阳、地球和月球" },
        { at: 5.52, target: lunarFigure, text: "把时间拨到满月，看日地月怎样排列", update: moveMoon(5.52, 7.48) },
        {
          at: 7.48, target: lunarFigure, text: "满月时，地球在太阳与月球之间一带",
          run: () => quarter(2),
        },
        { at: 9.71, target: "#solar-moon-range", text: "也可以自己拖动时间查看不同月相" },
        { at: 11.44, target: space, text: "拖转三维轨道，换个角度看日地月" },
      ],
    }],
  };
}

function scale(lesson, { scaleLesson } = {}) {
  const object = scaleLesson?.objectGuide;
  const canvas = ".object-canvas";
  const cutaway = ".object-stage-actions button:first-child";
  const pullBack = ".object-next";
  let angle = 0;
  const turnStart = 2.48;
  const turnEnd = 6.04;

  function ensureEarth() {
    if (lesson.querySelector(".object-chooser select")?.value !== "earth") object?.show("earth");
  }

  function interiorCue() {
    const key = lesson.querySelector(".object-section-key");
    return key?.hidden ? lesson.querySelector(cutaway) : key;
  }

  function stopPullBack() {
    object?.rotate(0, 0);
  }

  return {
    introCues: [
      {
        at: 0, target: canvas, text: "从地球模型出发",
        run() { object?.show("earth"); angle = 0; },
      },
      {
        at: turnStart, target: canvas, text: "转动地球，认出陆地和海洋",
        update({ currentTime, reducedMotion }) {
          if (reducedMotion) return;
          const t = slide(currentTime, turnStart, turnEnd);
          const next = 1.25 * t * t * (3 - 2 * t);
          object?.rotate(next - angle, (next - angle) * 0.19);
          angle = next;
        },
      },
      {
        at: 6.04, target: ".object-figure", text: "展开剖面，认识地壳、地幔和地核",
        run: () => object?.setInterior(true),
      },
      {
        at: 10.82, target: canvas, text: "拉远到地月系统，在同一画面里看地球和月球",
        run: () => object?.pullBack(),
      },
      {
        at: 13.75, target: canvas, text: "拉远到银河系，找到太阳系在银盘中的位置",
        run: () => object?.show("milky-way", "solar-system"),
      },
    ],
    steps: [
      { voice: "earth-object", target: canvas, detachWithin: "#object-explorer", prepare: () => object?.show("earth") },
      {
        voice: "earth-cutaway", target: cutaway, detachWithin: "#object-explorer", prepare: ensureEarth,
        cues: [
          { at: 0, target: cutaway, text: "打开地球内部" },
          { at: 1.77, target: interiorCue, text: "从外到内看地壳、地幔和地核", run: () => object?.setInterior(true) },
        ],
      },
      {
        voice: "earth-moon", target: pullBack, detachWithin: "#object-explorer", prepare: ensureEarth,
        cues: [
          { at: 0, target: pullBack, text: "拉远到地月系统" },
          { at: 2.39, target: canvas, text: "找找蓝色的地球和浅灰色的月球", run: () => object?.pullBack() },
        ],
      },
    ],
    onDetach: stopPullBack,
    onPause: stopPullBack,
  };
}

function stories(lesson) {
  const scene = () => lesson.querySelector(".reading .lesson-sky");
  const step = ".reading .lesson-sky summary";
  const stop = () => stopLessonSky(scene());
  let widenedFilters = false;

  function ensureVisibleStory() {
    widenedFilters = false;
    if (!lesson.querySelector(".reading")?.hidden) return;
    const current = lesson.querySelector(".story-card[aria-current='true']");
    const visible = [...lesson.querySelectorAll(".story-card")].find(card => !card.hidden);
    if (visible) { visible.click(); return; }
    // With no matching cards, the guide needs a visible example. Keep the
    // selected story and explicitly clear the two filters before showing it.
    for (const id of ["story-filter", "story-subject"]) {
      const selector = lesson.querySelector("#" + id);
      if (selector) { selector.value = ""; selector.dispatchEvent(new Event("change", {bubbles:true})); }
    }
    widenedFilters = true;
    if (current?.hidden === false) current.click();
  }

  function storyPan(wide, reducedMotion) {
    const details = scene();
    const chapter = chapters.find(({ id }) => id === details?.parentElement.dataset.skyChapter);
    if (!details) return;
    const pose = chapter ? { ...chapter.camera, az: chapter.camera.az - (wide ? 15 : 0), duration: 1150 } : undefined;
    guideLessonSky(details, pose, { reducedMotion, immediate: wide });
  }

  return {
    introCues: [
      { at: 0, target: ".reading h2", get text() { return widenedFilters ? "筛选没有匹配故事，已显示全部故事作为讲解示例；可以暂停后重新选择。" : "把文章里的故事放回真实星空"; }, run: ensureVisibleStory },
      {
        at: 3.89, target: scene, text: "打开当前故事对应的三维星空",
        run: ({ reducedMotion }) => storyPan(true, reducedMotion),
      },
      {
        at: 6.37, target: scene, text: "沿着银河或星线，找到故事里的星星",
        run: ({ reducedMotion }) => storyPan(false, reducedMotion),
      },
    ],
    steps: [{
      voice: "story-north",
      target: step,
      prepare() {
        const north = lesson.querySelector('[data-article="north"]');
        if (north && (north.hidden || north.getAttribute("aria-current") === "false")) north.click();
      },
      cues: [
        { at: 0, target: step, text: "打开北斗找北的三维星空" },
        { at: 4.8, target: scene, text: "从天璇到天枢，沿线延伸找到北极星" },
      ],
    }],
    onDetach: stop,
    onClose: stop,
    onPause: stop,
  };
}

function photo(lesson) {
  const frame = ".photo-frame";
  const scene = () => lesson.querySelector(".lesson-layout .lesson-sky");
  const marks = () => lesson.querySelector("#photo-marks");
  const picker = (id) => `#photo-stars [data-hip="${id}"]`;
  const pick = (id) => lesson.querySelector(picker(id))?.click();
  const markBelt = (on) => marks()?.toggleAttribute("data-belt-demo", on);
  return {
    introCues: [
      { at: 0, target: frame, text: "从一张经核对标注的猎户座实拍开始" },
      {
        at: 3.56, target: frame, text: "三颗排成斜线的亮星就是猎户座的腰带",
        run() { pick(26311); markBelt(true); },
      },
      {
        at: 6.46, target: frame, text: "点选星名后，照片会标出它的位置",
        run() { pick(26727); markBelt(false); },
      },
      {
        at: 7.73, target: scene, text: "打开三维星空，与实拍互相对照",
        run: () => guideLessonSky(scene()),
      },
    ],
    steps: [{
      voice: "orion-practice",
      target: frame,
      prepare: () => pick(27989),
      cues: [
        { at: 0, target: frame, text: "先在照片上找三颗斜排的星" },
        { at: 4.27, target: picker(26727), text: "点参宿一，在实拍中核对它的位置" },
        { at: 8.18, target: "label:has(#photo-labels)", text: "取消标注，练习自己认出这三颗星" },
      ],
    }],
    onDetach: () => markBelt(false),
    onClose: () => markBelt(false),
  };
}

export const lessonModelVoice = { solar, scale, stories, photo };
