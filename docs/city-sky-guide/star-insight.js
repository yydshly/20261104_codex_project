import { planetFacts } from "./data/solar.js";
import { photoExample } from "./data/photo.js";
import { starProfiles } from "./data/star-profiles.js";
import { starStories } from "./data/star-stories.js";
import { worldStarStories } from "./data/world-star-stories.js";
import { photoStarContext, photoStarStories } from "./data/star-photo-stories.js";
import { overviewNarration } from "./data/tour.js";
import { catalog, direction } from "./sky.js";
import { playMusic, stopMusic } from "./journal.js";
import { claimVoice, createVoicePlayer, releaseVoice } from "./voice-controls.js";

const profiles = new Map(starProfiles.map((profile) => [profile.id, profile]));
const stories = { ...starStories, ...worldStarStories };
const indexedStories = Object.entries(stories);
const namedStars = [...catalog.values()].filter((star) => star.name);
const cleanups = new WeakMap();
let activeMusic;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function link(text, href) {
  const element = node("a", "", text);
  element.href = href;
  return element;
}

function reference({ label, url }) {
  const element = link(label, url);
  element.className = "star-insight-source";
  element.target = "_blank";
  element.rel = "noopener noreferrer";
  return element;
}

function disclosure(title) {
  const details = node("details", "star-insight-section");
  const content = node("div", "star-insight-content");
  details.append(node("summary", "", title), content);
  return { details, content };
}

function storyContent(content, id, profile) {
  const lead = photoStarStories.get(id);
  const matches = indexedStories.filter(([key, story]) => key !== lead?.key && story.ids.includes(id));
  if (lead) matches.unshift([lead.key, stories[lead.key]]);
  if (profile?.story) content.append(node("p", "", profile.story));
  if (id === "Saturn") {
    const narration = overviewNarration.ringsGalileo + overviewNarration.ringsHuygens;
    content.append(
      node("p", "", narration),
      reference({
        label: "惠更斯 · 土星环图版",
        url: "https://www.e-rara.ch/zut/content/pageview/965602",
      }),
      link("到星空导览看土星环", "#tour"),
    );
    return { narration };
  }
  if (matches.length) {
    const [, primary] = matches[0];
    const narration = lead?.narration ?? lead?.clip?.narration ?? primary.text;
    if (narration) content.append(node("p", "star-insight-transcript", narration));
    const list = node("ul", "star-insight-list");
    for (const [key, story] of matches) {
      const row = node("li");
      row.append(link(story.title, "#learn/stories/" + key), node("p", "", story.summary));
      if (story.sources?.[0]) row.append(reference(story.sources[0]));
      list.append(row);
    }
    content.append(list);
    return {
      title: primary.title,
      clip: lead?.clip,
      narration,
    };
  } else if (profile?.story) {
    const list = node("ul", "star-insight-list");
    for (const source of profile.sources ?? []) {
      const row = node("li");
      row.append(reference(source));
      list.append(row);
    }
    if (list.childElementCount) content.append(list);
    return { narration: profile.story };
  } else {
    content.append(node("p", "", "故事馆暂未收录这颗天体的故事。"), link("浏览星空故事", "#learn/stories"));
  }
}

function setUpStory({ content, details }, story) {
  if (!story?.narration) return () => {};
  const play = node("button", "soft-button star-insight-play", "听故事");
  play.type = "button";
  if (story.title) play.setAttribute("aria-label", "听故事 · " + story.title);
  const status = node("p", "star-insight-status");
  status.setAttribute("role", "status");
  content.prepend(play, status);
  const owner = {};
  const synth = globalThis.speechSynthesis;
  const Utterance = globalThis.SpeechSynthesisUtterance;
  let audio;
  let player;
  let utterance;
  let playing = false;

  function feedback(message, active = false) {
    playing = active;
    play.textContent = active ? "停止故事" : "听故事";
    const title = story.title ? " · " + story.title : "";
    play.setAttribute("aria-label", play.textContent + title);
    status.textContent = message;
  }

  function finishNative(next, message) {
    if (utterance !== next) return;
    utterance.onend = utterance.onerror = null;
    utterance = undefined;
    releaseVoice(owner);
    feedback(message);
  }

  function stop() {
    player?.stop();
    if (utterance) {
      finishNative(utterance, "已停止故事。");
      synth.cancel();
    } else if (playing) feedback("已停止故事。");
  }

  function speakNative() {
    if (typeof Utterance !== "function" || typeof synth?.speak !== "function" ||
      typeof synth?.cancel !== "function") {
      feedback("此设备暂时无法朗读，可阅读下方故事。");
      return;
    }
    const next = new Utterance(story.narration);
    next.lang = "zh-CN";
    next.onend = () => finishNative(next, "故事已播完。");
    next.onerror = () => finishNative(next, "此设备暂时无法朗读，可阅读下方故事。");
    try {
      utterance = next;
      claimVoice(owner, stop);
      feedback("正在播放故事 · 设备语音", true);
      synth.speak(next);
    } catch {
      finishNative(next, "此设备暂时无法朗读，可阅读下方故事。");
    }
  }

  function onRecordingChange({ state }) {
    if (state === "loading") feedback("正在载入故事音频…", true);
    else if (state === "playing") {
      audio.currentTime = story.clip.from;
      feedback("正在播放故事 · MiniMax 旁白", true);
    } else if (state === "paused") feedback("已停止故事。");
    else if (state === "ended") feedback("故事已播完。");
    else if (state === "error") speakNative();
  }

  function onPlay() {
    if (playing) {
      stop();
      return;
    }
    if (!story.clip || typeof globalThis.Audio !== "function") {
      speakNative();
      return;
    }
    if (!player) {
      audio = new Audio();
      player = createVoicePlayer({
        audio,
        onChange: onRecordingChange,
        onCue({ currentTime }) {
          if (currentTime < story.clip.to) return;
          player.stop();
          feedback("故事已播完。");
        },
      });
    }
    void player.play(story.clip);
  }

  const onToggle = () => { if (!details.open) stop(); };
  play.addEventListener("click", onPlay);
  details.addEventListener("toggle", onToggle);
  return () => {
    stop();
    player?.dispose();
    play.removeEventListener("click", onPlay);
    details.removeEventListener("toggle", onToggle);
  };
}

function bearingText({ az, alt }) {
  if (!Number.isFinite(az) || !Number.isFinite(alt)) return "";
  const bearing = (Math.round(az) % 360 + 360) % 360;
  const degrees = Math.abs(alt).toFixed(1);
  const vertical = alt < 0 ? `地平线下 ${degrees}°` : `仰角 ${degrees}°`;
  return `当前星图 · ${direction(bearing)} ${bearing}° · ${vertical}。`;
}

function valueContent(content, star, kind, profile, planet, context) {
  const position = bearingText(star);
  if (position) content.append(node("p", "star-insight-position", position));
  const example = profile?.observing ?? planet?.description;
  if (example) content.append(node("p", "", example));
  const exercise = kind === "行星"
    ? "隔几晚在接近的时刻再看，比较它和附近恒星的相对位置，找出它在星空里挪了多远。"
    : kind === "月球"
      ? "连着几晚观察月球亮面的形状，认识月相怎样随时间变化。"
      : "在另一个时刻找同一颗星，比较它相对地平线的方位和高度。看清邻近亮星的排列，下次也能认回同一片天区。";
  content.append(node("p", "", exercise));
  const source = profile?.sources?.[0] ?? planet?.source ?? context?.source;
  if (source) content.append(reference(source));
}

function makeMelody(star, fixedStar) {
  if (fixedStar) {
    const nearby = namedStars.filter(({ id }) => id !== fixedStar.id).map((neighbor) => {
      const dot = fixedStar.x * neighbor.x + fixedStar.y * neighbor.y + fixedStar.z * neighbor.z;
      return { star: neighbor, distance: Math.acos(Math.max(-1, Math.min(1, dot))) };
    }).sort((a, b) => a.distance - b.distance).slice(0, 4);
    const span = nearby.at(-1)?.distance || 1;
    return {
      text: "从这颗星起奏，再演奏星表里附近四颗有名字的亮星。按天空中的角距从近到远排列，角距映成音高，视星等映成力度。这是用星位创作的音乐。",
      names: [fixedStar.name || "HIP " + fixedStar.id, ...nearby.map(({ star }) => star.name)],
      notes: [
        { alt: 0, mag: fixedStar.mag },
        // The journal player expects a pitch input between 0 and 90.
        ...nearby.map(({ star, distance }) => ({ alt: 90 * (distance / span), mag: star.mag })),
      ],
    };
  }
  if (!Number.isFinite(star.alt) || !Number.isFinite(star.az)) return null;
  const alt = Math.max(0, Math.min(90, (star.alt + 90) / 2));
  const az = (star.az % 360 + 360) % 360 / 4;
  const mag = Number.isFinite(star.mag) ? star.mag : 3;
  return {
    text: "用当前星图的仰角和方位角取两个音，再回到第一个音。视星等映成力度。这是用星位创作的音乐。",
    names: ["仰角", "方位角", "仰角"],
    notes: [{ alt, mag }, { alt: az, mag }, { alt, mag }],
  };
}

function setUpMusic({ content, details }, melody) {
  if (!melody) {
    content.append(node("p", "", "在观星台选择观测时间，便能用这颗天体的星位生成旋律。"));
    return () => {};
  }
  const play = node("button", "soft-button star-insight-play", "播放音乐");
  play.type = "button";
  const status = node("p", "star-insight-status");
  status.setAttribute("role", "status");
  content.append(node("p", "", melody.text), node("p", "star-insight-notes", melody.names.join(" · ")), play, status);
  const owner = {};
  let session;

  function finish(message, cancel = false) {
    if (!session) return;
    if (activeMusic === session) {
      activeMusic = undefined;
      if (cancel) stopMusic();
    }
    session = undefined;
    releaseVoice(owner);
    play.textContent = "播放音乐";
    status.textContent = message;
  }
  const stop = () => finish("已停止播放。", true);

  async function onPlay() {
    if (session) {
      stop();
      return;
    }
    const token = {};
    session = token;
    claimVoice(owner, stop);
    activeMusic = token;
    play.textContent = "停止音乐";
    status.textContent = "正在播放。";
    try {
      await playMusic(melody.notes);
      if (session === token) finish("播放结束。");
    } catch {
      if (session === token) finish("暂时无法播放音乐，请重试。", true);
    }
  }

  const onToggle = () => { if (!details.open) stop(); };
  play.addEventListener("click", onPlay);
  details.addEventListener("toggle", onToggle);
  return () => {
    stop();
    play.removeEventListener("click", onPlay);
    details.removeEventListener("toggle", onToggle);
  };
}

export function renderStarInsight(container, star, { source, showSummary = true, sample = photoExample } = {}) {
  cleanups.get(container)?.();
  if (star == null) {
    container.replaceChildren();
    return () => {};
  }
  const rawId = star.id ?? star;
  const fixedStar = catalog.get(Number(rawId));
  const id = fixedStar?.id ?? rawId;
  const profile = profiles.get(id);
  const context = photoStarContext.get(id);
  const planet = Object.hasOwn(planetFacts, id) ? planetFacts[id] : undefined;
  const kind = star.kind ?? (fixedStar ? "恒星" : id === "Moon" ? "月球" : planet ? "行星" : "天体");
  const root = node("section", "star-insight");
  let origin;
  if (source === "sample") {
    origin = node("p", "star-insight-origin");
    const url = sample?.sourceUrl ?? photoExample.sourceUrl;
    const name = url === photoExample.sourceUrl ? "公共样图来源 · NOIRLab" : "公共样图来源";
    origin.append(reference({ label: name, url }));
  } else if (source === "photo") {
    origin = node("p", "star-insight-origin", "来源 · 我的照片");
  }

  if (showSummary) {
    const summary = node("div", "star-insight-summary");
    const meta = [kind, profile?.constellation ?? context?.constellation, profile?.distance].filter(Boolean).join(" · ");
    const description = profile?.description ?? planet?.description ?? (id === "Moon"
      ? "月球是地球的天然卫星，我们看到的亮面反射太阳光。"
      : fixedStar ? [context?.description, `视星等约 ${fixedStar.mag.toFixed(1)}，数值越小，看起来越亮。`].filter(Boolean).join("") : "");
    if (origin) summary.append(node("h3", "", star.name || fixedStar?.name || "HIP " + id));
    summary.append(node("p", "star-insight-meta", meta));
    if (description) summary.append(node("p", "star-insight-description", description));
    if (origin) summary.append(origin);
    root.append(summary);
  } else if (origin) root.append(origin);

  const music = disclosure("音乐");
  const story = disclosure("故事");
  const value = disclosure("观测价值");
  const cleanMusic = setUpMusic(music, makeMelody(star, fixedStar));
  const cleanStory = setUpStory(story, storyContent(story.content, id, profile));
  valueContent(value.content, star, kind, profile, planet, context);
  const actions = node("div", "star-insight-actions");
  actions.append(music.details, story.details, value.details);
  root.append(actions);
  container.replaceChildren(root);

  function cleanup() {
    cleanMusic();
    cleanStory();
    if (cleanups.get(container) === cleanup) cleanups.delete(container);
  }
  cleanups.set(container, cleanup);
  return cleanup;
}
