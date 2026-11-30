import { cities } from "./data/cities.js";
import { orionScorpiusGuide } from "./data/orion-scorpius-tale.js";
import { stellarGuideClips } from "./data/stellar-guide-narration.js";
import { stellarGuideCues } from "./data/stellar-guide-cues.js";
import { stellarLearningObjects } from "./data/stellar-learning-objects.js";
import { stellarRegions } from "./data/stellar-regions.js";
import { createStellarAtlasVoice } from "./stellar-atlas-voice.js";
import { mountStellarGuideScene } from "./stellar-guide-scenes.js";
import { mountStellarObjectView } from "./stellar-guide-object-view.js";
import { narrationSource } from "./narration.js";

const guideLevels = [
  {
    id: "galaxy",
    label: "银河系",
    heading: "先看看我们在银河系的哪里",
  },
  {
    id: "city",
    label: "城市夜空",
    heading: "回到北京，从地平线认方向",
  },
  {
    id: "region",
    label: "星座与天区",
    heading: "缩到猎户座，用腰带找到短剑",
  },
  {
    id: "object",
    label: "单个天体",
  },
];

const beijing = cities.find(({ id }) => id === "beijing");
const winter = { city: beijing, day: "2026-01-15", minutes: 21 * 60 };
const spring = { city: beijing, day: "2026-04-15", minutes: 21 * 60 };
const targetRegion = { m42: "orion", m45: "taurus", "mizar-alcor": "dipper" };
const orion = stellarRegions.find(({ id }) => id === "orion");
const betelgeuse = 27989;
const betelgeuseLesson = {
  id: orionScorpiusGuide.id,
  endAt: orionScorpiusGuide.cues.chinese,
  narration: orionScorpiusGuide.beats[0].text,
  cues: [
    { at: 0, label: "猎户座在哪", scene: "orion-region", note: "先看北京演示夜空里的猎户座。" },
    { at: 1.9, label: "找腰带三星", scene: "orion-belt", note: "找排成短线的三颗亮星，它们像猎户的腰带。" },
    { at: 5.6, label: "认出参宿四", scene: "orion-betelgeuse", note: "从腰带朝肩部看，金圈内偏橙红的亮星就是参宿四。" },
  ],
};

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function button(label, className, action) {
  const element = node("button", className, label);
  element.type = "button";
  element.onclick = action;
  return element;
}

function link(text, href, external = false) {
  const element = node("a", "", text);
  element.href = href;
  if (external) {
    element.target = "_blank";
    element.rel = "noopener noreferrer";
  }
  return element;
}

function objectNotes(object) {
  const notes = node("div", "stellar-guide-object-notes");
  if (object.anchorLabel) notes.append(node("p", "fine", "找路用的亮星 · " + object.anchorLabel));
  notes.append(node("h4", "", "怎么找到它"), node("p", "", object.observe));
  notes.append(node("h4", "", "为什么值得看"), node("p", "", object.significance));
  const sources = node("details", "star-library-sources");
  const list = node("ul");
  for (const reference of object.sources) {
    const item = node("li");
    item.append(link(reference.label, reference.url, true));
    list.append(item);
  }
  sources.append(node("summary", "", "观测资料与出处"), list);
  if (object.story) {
    const story = link(object.story.label, object.story.href);
    story.className = "soft-button";
    notes.append(story);
  }
  notes.append(sources);
  return notes;
}

export function renderStellarGuide(host, { startGuide = false, onObserve, onPractice } = {}) {
  const levels = startGuide ? guideLevels.slice(0, 3) : guideLevels;
  const startLabel = startGuide ? "开始参宿四引导" : "开始完整引导";
  const title = node("h3", "", startGuide ? "第一次认星 · 参宿四" : "从银河系走到一个天体");
  title.id = "stellar-guide-title";
  host.className = "stellar-guide";
  host.setAttribute("aria-labelledby", title.id);
  const controls = node("div", "stellar-guide-controls");
  const progress = node("nav", "stellar-guide-progress");
  progress.setAttribute("aria-label", "银河系引导步骤");
  const caption = node("div", "stellar-guide-caption");
  const visual = node("div", "stellar-guide-visual");
  const screen = node("div", "stellar-guide-screen");
  const alternatives = node("div", "stellar-guide-alternatives");
  const objects = node("div", "stellar-guide-objects");
  const notes = node("div", "stellar-guide-notes");
  const shots = node("nav", "stellar-guide-cues");
  shots.setAttribute("aria-label", "本段的画面");
  const cueNote = node("p", "stellar-guide-cue-note");
  const transcript = node("details", "stellar-guide-transcript");
  const transcriptText = node("p");
  transcript.append(node("summary", "", "查看讲解全文"), transcriptText);
  const status = node("p", "stellar-guide-voice-status fine");
  status.setAttribute("role", "status");
  const handoff = node("section", "stellar-guide-observe");
  const handoffActions = node("div", "learn-betelgeuse-actions");
  handoffActions.append(
    button("到我的城市找参宿四", "gold-button", observe),
    button("阴天也能练", "soft-button", () => {
      cancelVoice();
      if (onPractice) onPractice(betelgeuse);
      else location.hash = "sky/practice/betelgeuse";
    }),
  );
  handoff.append(
    node("h4", "", "接下来找参宿四"),
    node("p", "", "先记住猎户座腰带和橙红色肩星的位置，再查看你所在城市今晚的观测时段和方向。"),
    handoffActions,
  );

  const voice = createStellarAtlasVoice();
  let active = 0;
  let object = stellarLearningObjects[0];
  let disposeScene;
  let objectView;
  let cues;
  let cueIndex = -1;
  let continuous = false;
  let playing = false;
  let revision = 0;
  let readingTimer;
  let startFrame;

  const start = button(startLabel, "gold-button", () => begin());
  const listen = button("听这一段", "soft-button", () => {
    if (playing) cancelVoice();
    else play();
  });
  const previous = button("上一层", "soft-button", () => open(active - 1));
  const next = button("下一层", "soft-button", () => open(active + 1));
  controls.append(start, listen, previous, next);
  const levelButtons = levels.map((step, index) => button(step.label, "soft-button", () => open(index)));
  progress.append(...levelButtons);
  const objectButtons = stellarLearningObjects.map((target) => button(target.title, "soft-button", () => {
    if (object === target) return;
    cancelVoice();
    object = target;
    show(3);
  }));
  alternatives.setAttribute("role", "group");
  alternatives.setAttribute("aria-label", "换一个天体观察");
  alternatives.append(...objectButtons);
  screen.append(visual, objects);
  host.append(title, progress, caption, controls, status, handoff, alternatives, shots, cueNote, screen, notes, transcript);

  function recordingKey() {
    const phase = levels[active].id;
    return phase === "object" ? object.id : phase;
  }

  function lessonClip() {
    const key = recordingKey();
    return startGuide && key === "region" ? betelgeuseLesson : stellarGuideClips[key];
  }

  function observe() {
    cancelVoice();
    if (onObserve) onObserve(betelgeuse);
    else location.hash = "sky/tonight/betelgeuse";
  }

  function begin(automatic = false) {
    cancelVoice();
    object = stellarLearningObjects[0];
    continuous = true;
    if (active !== 0) show(0);
    else applyCue(0, true);
    host.scrollIntoView({ block: "start", behavior: "instant" });
    play(automatic);
  }

  function applyCue(index, force = false) {
    if (index === cueIndex && !force) return;
    cueIndex = index;
    const cue = cues[index];
    cueNote.textContent = cue.note;
    for (const [position, control] of [...shots.children].entries()) {
      if (position === index) control.setAttribute("aria-current", "true");
      else control.removeAttribute("aria-current");
    }
    if (cue.illustration) objectView?.cue(cue.illustration);
    objects.hidden = !cue.illustration;
    screen.dataset.view = cue.illustration ? "compare" : "sky";
    disposeScene?.cue?.(cue.scene);
  }

  function openCue(index) {
    if (playing && !voice.seek(cues[index].at)) cancelVoice();
    applyCue(index);
  }

  function updateControls() {
    previous.disabled = active === 0;
    next.disabled = active === levels.length - 1;
    listen.textContent = playing ? (continuous ? "停止引导" : "停止讲解") : "听这一段";
    start.disabled = continuous;
    handoff.hidden = active !== levels.length - 1 || continuous;
  }

  function cancelVoice() {
    ++revision;
    clearTimeout(readingTimer);
    continuous = false;
    playing = false;
    voice.stop();
    status.textContent = "";
    updateControls();
  }

  function play(automatic = false) {
    const ticket = ++revision;
    const { id, endAt } = lessonClip();
    playing = true;
    updateControls();
    function advance() {
      if (ticket !== revision) return;
      playing = false;
      if (continuous && active < levels.length - 1) {
        show(active + 1);
        play();
        return;
      }
      if (continuous && startGuide) {
        observe();
        return;
      }
      status.textContent = continuous ? "完整引导已结束，可以查看当地今晚怎样观测参宿四。" : "";
      continuous = false;
      updateControls();
    }
    function readCue() {
      const following = cues[cueIndex + 1];
      const delay = following ? (following.at - cues[cueIndex].at) * 1000 : 5400;
      readingTimer = setTimeout(() => {
        if (ticket !== revision) return;
        if (!following) advance();
        else {
          applyCue(cueIndex + 1);
          readCue();
        }
      }, delay);
    }
    voice.play({
      clip: id,
      startAt: cues[cueIndex].at,
      endAt,
      onTime(seconds) {
        if (ticket !== revision) return;
        const index = cues.findLastIndex(({ at }) => seconds >= at);
        if (index >= 0) applyCue(index);
      },
      onState({ state }) {
        if (ticket !== revision) return;
        if (state === "loading") status.textContent = "正在载入旁白…";
        if (state === "playing") status.textContent = "正在播放 MiniMax 旁白";
        if (state === "unavailable" && automatic) {
          continuous = playing = false;
          status.textContent = "点击「开始参宿四引导」播放旁白，也可以逐步阅读讲解。";
          updateControls();
        } else if (state === "unavailable" && continuous) {
          status.textContent = "旁白暂不可用，按文字阅读节奏继续。";
          readCue();
        } else if (state === "unavailable" || state === "stopped") {
          continuous = playing = false;
          status.textContent = state === "unavailable" ? "旁白暂不可用，可以阅读本步说明并继续。" : "";
          updateControls();
        }
      },
      onEnd: advance,
    });
  }

  function open(index) {
    if (index < 0 || index >= levels.length || index === active) return;
    cancelVoice();
    show(index);
  }

  function show(index) {
    active = index;
    const level = levels[index];
    if (level.id === "region") object = stellarLearningObjects[0];
    const isObject = level.id === "object";
    const isBetelgeuseLesson = startGuide && level.id === "region";
    const heading = node("h4", "", isBetelgeuseLesson ? "在猎户座认出参宿四" : level.heading ?? object.title);
    caption.replaceChildren(heading);
    if (isObject) {
      caption.append(node("p", "fine", [object.type, object.constellationName, object.distance].filter(Boolean).join(" · ")));
    }
    const clip = lessonClip();
    transcriptText.textContent = clip.narration;
    cues = clip.cues ?? stellarGuideCues[recordingKey()];
    cueIndex = -1;
    shots.replaceChildren(...cues.map(({ label }, position) =>
      button(label, "soft-button", () => openCue(position)),
    ));
    for (const [position, control] of levelButtons.entries()) {
      if (position === active) control.setAttribute("aria-current", "step");
      else control.removeAttribute("aria-current");
    }
    for (const [position, control] of objectButtons.entries()) {
      control.setAttribute("aria-pressed", String(object === stellarLearningObjects[position]));
    }
    alternatives.hidden = !isObject;
    objectView?.dispose();
    objectView = isObject ? mountStellarObjectView(objects, object) : undefined;
    notes.replaceChildren(...(isObject ? [objectNotes(object)] : []));
    const date = isObject && object.id === "mizar-alcor" ? spring : winter;
    const sceneOptions = {
      state: date, region: orion, target: isObject ? { ...object, regionId: targetRegion[object.id] } : null,
    };
    if (!disposeScene?.update?.(level.id, sceneOptions)) {
      disposeScene?.();
      disposeScene = mountStellarGuideScene(visual, level.id, sceneOptions);
    }
    applyCue(0);
    updateControls();
  }

  show(0);
  void narrationSource(stellarGuideClips.galaxy.id).catch(() => {});
  if (startGuide) {
    startFrame = requestAnimationFrame(() => {
      if (host.isConnected) begin(true);
    });
  }
  return () => {
    if (startFrame !== undefined) cancelAnimationFrame(startFrame);
    cancelVoice();
    voice.dispose();
    objectView?.dispose();
    disposeScene?.();
  };
}
