import { cities } from "./data/cities.js";
import { MOON_FEELINGS_STEPS, MOON_CULTURE_THEMES } from "./data/moon-feelings-story.js";
import { buildMoonListeningPaths } from "./data/moon-listening-paths.js";
import { moonTonight } from "./moon-feelings-data.js";
import { mountMoonFeelingsScene } from "./moon-feelings-scene.js";
import { createVoicePlayer } from "./voice-controls.js";
import { narrationSource } from "./narration.js";
import { getObservingWeather } from "./observing-weather.js";
import { libaiDuration } from "./libai-experience.js";
import { LIBAI_TIMING } from "./data/libai-timing.generated.js";
import { renderAmbientCaptions, clearAmbientCaptions } from "./ambient-captions.js";
import { moonStoryTiming, moonStoryMoment, moonStoryTimeline } from "./moon-story-narration.js";
import { isMoonAtmosphereStep, moonStoryPresentation } from "./moon-story-presentation.js";

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const key = "xingye-moon-feelings-draft-v1";
const steps = MOON_FEELINGS_STEPS;
const paths = buildMoonListeningPaths(steps);
const theme = { id: "feelings", title: "月亮与挂念" };
const atMinute = (value) => new Date(Math.floor(+new Date(value) / 60000) * 60000);

export function mountMoonFeelings(container, { city: initialCity, locate, onChooseCity, onObserve, onRecord } = {}) {
  let city = initialCity ?? cities[0];
  let plan, stage, observationDate, weather;
  let index = 0, position = 0, disposed = false, frame = 0, completed = false, following = false, cityRevision = 0, lastPaint = -Infinity;
  let controller;
  let lastText = "";
  let planBrief = "";
  let writingTheme = MOON_CULTURE_THEMES[0].id;
  let activePath = { ...paths.sky, scope: "sky" }, queue = [], queueCursor = 0, selectedTheme;
  let voiceManifest;
  let immersive = false, immersiveReturnFocus, playbackRequest = 0, preparing = false;
  let lastStoryBeat;
  const audio = new Audio();
  let draft = "";
  try {
    draft = localStorage.getItem(key) ?? "";
    const savedTheme = localStorage.getItem(key + "-theme");
    if (MOON_CULTURE_THEMES.some((item) => item.id === savedTheme)) writingTheme = savedTheme;
  } catch {}
  container.classList.add("moon-feelings");
  container.innerHTML = `
    <header class="mf-heading"><a class="mf-back" href="#values/feelings">← 天空与我们 · 情感与挂念</a>
      <p class="sv-eyebrow">月亮与思乡 · 从真实天空走到亲情与挂念</p>
      <h1>把今晚的月亮，留给心里的人</h1><p class="mf-subtitle">从今晚的真实月亮出发，听一段关于亲情、故乡、离别与祝愿的故事，最后留一句自己的话。</p>
      <button class="gold-button mf-start" type="button"><i data-lucide="moon" aria-hidden="true"></i>先看懂今晚的月亮 · <span class="mf-duration">独立短导览</span></button>
      <details class="mf-all-option"><summary>也可以选择完整串听</summary><p>从真实月亮依次走过四个主题。只有在这里主动选择，才会连续听全部故事。</p><button class="soft-button mf-all-start" type="button">完整串听 · <span class="mf-all-duration">查看全部内容</span></button></details>
    </header>
    <section class="mf-place" aria-label="今晚的观测地点"><label>从这里出发<select class="mf-city" aria-label="观测城市">${cities.map((item) => `<option value="${item.id}">${escape(item.name)}</option>`).join("")}</select></label>
      <button class="soft-button mf-locate" type="button"><i data-lucide="locate-fixed" aria-hidden="true"></i>使用我的位置</button>
      <p class="mf-place-status" role="status"></p></section>
    <p class="mf-plan-brief"></p>
    <section class="mf-libai-entry"><div><p>一首诗，一段慢慢听的故事</p><h2>月光落在脚边，也照向故乡</h2><span>让声音和文字陪你停留片刻，再回到你今晚的月亮。</span></div><button type="button" class="gold-button mf-libai-start"><i data-lucide="play" aria-hidden="true"></i>听一段《静夜思》</button></section>
    <section class="mf-themes" aria-label="四种月下的挂念"><div class="mf-themes-heading"><h2>选一种此刻的挂念</h2><p>先展开一组，再选听整组或单独一个故事；每次都会独立结束。</p></div><div class="mf-theme-grid">${MOON_CULTURE_THEMES.map((item) => `<button type="button" data-mf-theme="${item.id}" aria-pressed="false"><span>${escape(item.title)}</span><small>${escape(item.description)}</small><em>展开这组 →</em></button>`).join("")}</div>
      <section class="mf-theme-panel" hidden aria-label="所选主题的故事"><div class="mf-theme-intro"><div><p class="sv-eyebrow">星空里的声音与字幕 · 每组独立结束</p><h3 class="mf-theme-title"></h3><p class="mf-theme-description"></p></div><button class="gold-button mf-theme-start" type="button">听这一组</button></div><ul class="mf-stories"></ul></section>
    </section>
    <div class="mf-layout">
      <div class="mf-visual-column"><div class="mf-scene" role="region" aria-label="跟着月亮、地球与历史转动的三维场景"></div>
        <div class="mf-cue" aria-live="polite"></div>
        <div class="mf-story-context" hidden><p class="mf-story-context-copy"></p><button type="button" class="soft-button mf-story-reset">跟回讲解视角</button></div>
        <section class="mf-sky-summary" aria-label="所选城市与时刻的真实天文数据"><div><span>月相</span><strong class="mf-phase"></strong></div><div><span>月面亮面</span><strong class="mf-light"></strong></div><div><span>方位角</span><strong class="mf-bearing"></strong></div><div><span>地平高度</span><strong class="mf-altitude"></strong></div></section>
        <div class="mf-clock"><p class="mf-view-time"></p><p class="mf-visible-status"></p>
          <label class="mf-night-label">拖动今晚的时间<input class="mf-night-range" aria-label="今晚月亮的观测时间" type="range" min="0" max="1000" step="1" value="0"></label>
          <div class="mf-night-ends"><span></span><span></span></div><div class="mf-clock-actions"><button class="soft-button mf-preview" type="button">回到今晚推荐时刻</button><button class="soft-button mf-now" type="button">回到此刻</button><button class="soft-button mf-reset" type="button">跟回讲解视角</button></div>
        </div>
        <div class="mf-player"><p class="mf-path-name"></p><p class="mf-scope-note"></p><div class="mf-player-meta"><span class="mf-segment"></span><span class="mf-count"></span></div>
          <div class="mf-current-sentence" hidden><span>当前旁白</span><p></p></div>
          <div class="mf-player-actions"><button type="button" class="iconbtn mf-prev" aria-label="上一段"><i data-lucide="skip-back" aria-hidden="true"></i></button><button class="gold-button mf-play" type="button"><i data-lucide="play" aria-hidden="true"></i><span>开始月亮与挂念导览</span></button><button type="button" class="iconbtn mf-next" aria-label="下一段"><i data-lucide="skip-forward" aria-hidden="true"></i></button></div>
          <label class="mf-audio-label">本段讲解进度<input class="mf-audio-range" aria-label="本段旁白进度" type="range" min="0" max="1000" value="0" step="1"></label><p class="mf-play-status" role="status"></p>
        </div>
      </div>
      <article class="mf-reading"><p class="mf-kind"></p><h2 class="mf-step-title" tabindex="-1"></h2><blockquote class="mf-quote" hidden></blockquote><p class="mf-narration"></p><p class="mf-life-bridge" hidden></p>
        <div class="mf-evidence"><span>这段话的依据与边界</span><p></p></div>
        <details class="mf-source-list"><summary>原作与资料出处</summary><ul></ul></details>
        <section class="mf-tonight"><h3>在这里，今晚怎样看月亮</h3><p class="mf-window"></p><p class="mf-weather" role="status"></p><p class="mf-weather-source"></p><button class="soft-button mf-observe" type="button">把这个时刻带到观星台 →</button><p class="mf-conditions">星位计算不包含楼宇、地形和局部云遮。画面为星图与三维模型，实际观看需到现场确认。</p></section>
      </article>
    </div>
    <details class="mf-library"><summary>内容目录与资料 · 可单独听每则故事</summary><ol class="mf-chapters" aria-label="月亮与挂念的内容目录">${steps.flatMap((step, i) => step.guideRole ? [] : [`<li><button type="button" data-mf-step="${i}"><span>${escape(MOON_CULTURE_THEMES.find((item) => item.id === step.theme)?.title ?? (i < 3 ? "真实天空" : "回到生活"))}</span>${escape(step.title)}</button></li>`]).join("")}</ol></details>
    <section class="mf-letter" aria-labelledby="mf-letter-title"><div><p class="sv-eyebrow">回到你自己的今晚</p><h2 id="mf-letter-title">今晚，你想对谁说一句话？</h2><p>可以写给远方的家人、故乡，也可以写给未来的自己。月亮不必正圆，挂念也有它的位置。</p><p class="mf-letter-context"></p><button class="soft-button mf-return-themes" type="button">再选一组故事</button></div>
      <form><div class="mf-writing-themes" role="group" aria-label="这句话关于什么">${MOON_CULTURE_THEMES.map((item, i) => `<button type="button" data-mf-writing="${item.id}" aria-pressed="${i === 0}">${escape(item.title)}</button>`).join("")}</div><p class="mf-letter-prompt"></p><label for="mf-letter-text">留下一句自己的话</label><textarea id="mf-letter-text" maxlength="2000" rows="4" placeholder="今晚看到这轮月亮，我想对你说……"></textarea><p class="mf-draft-status" role="status"></p><div class="mf-save-row"><span>仅保存在本浏览器，作为学习随想。不会自动发送给任何人。</span><button class="gold-button" type="submit"><i data-lucide="notebook-pen" aria-hidden="true"></i>把这句话留在手记里</button></div><p class="mf-save-status" role="status"></p><a class="mf-journal" href="#journal" hidden>去手记回看这句话 →</a></form>
    </section>
    <section class="mf-immersive-chrome mf-ambient-dock" aria-label="月下故事氛围字幕" hidden>
      <header class="mf-ambient-meta"><p class="mf-immersive-title">月下慢听</p><span class="mf-immersive-kind">故事与原创解读</span><details class="mf-immersive-source"><summary><i data-lucide="book-open" aria-hidden="true"></i><span>出处</span></summary><div><h2>原作与讲述</h2><p class="mf-ambient-boundary"></p><p class="mf-ambient-quote-kind"></p><blockquote class="mf-ambient-excerpt"></blockquote><p class="mf-ambient-context"></p><ul></ul><div class="mf-ambient-chapters" role="group" aria-label="重听本次选听的段落"></div></div></details></header>
      <div class="mf-immersive-caption mf-ambient-lines" aria-live="off"></div>
      <footer class="mf-ambient-controls"><button class="mf-immersive-play" type="button" aria-label="暂停讲述"><i class="mf-immersive-play-icon" data-lucide="play" aria-hidden="true"></i><i class="mf-immersive-pause-icon" data-lucide="pause" aria-hidden="true"></i></button><button class="mf-immersive-explore" type="button">停一会儿</button><span class="mf-ambient-progress"></span><button class="mf-ambient-show-moon" type="button" hidden>看当地月亮</button><button class="mf-immersive-write" type="button" hidden>留一句话</button><button class="mf-immersive-close" type="button" aria-label="关闭氛围字幕并暂停"><i data-lucide="x" aria-hidden="true"></i></button></footer>
      <p class="mf-immersive-feedback" role="status"></p>
    </section>`;
  const find = (selector) => container.querySelector(selector);
  const setText = (selector, text) => { const element = find(selector); if (element && element.textContent !== text) element.textContent = text; };
  const reflection = find("textarea");
  find(".mf-ambient-controls").insertBefore(find(".mf-immersive-source"), find(".mf-immersive-close"));
  reflection.value = draft;
  const citySelect = find(".mf-city");
  function setImmersive(enabled, {restoreFocus = false} = {}) {
    if (immersive === enabled) return;
    immersive = enabled;
    container.dataset.ambientCaptions = String(enabled);
    find(".mf-immersive-chrome").hidden = !enabled;
    if (enabled) {
      immersiveReturnFocus = document.activeElement;
      clearAmbientCaptions(find(".mf-immersive-caption"));
    } else {
      clearAmbientCaptions(find(".mf-immersive-caption"));
      find(".mf-immersive-source").open = false;
      if (restoreFocus && immersiveReturnFocus?.isConnected) immersiveReturnFocus.focus({preventScroll: true});
    }
  }
  function immersiveLocalSky() {
    if (!plan || !observationDate) return;
    const sample = plan.sampleAt(observationDate);
    setText(".mf-ambient-context", city.name + " · " + plan.formatTime(observationDate) + " · " + sample.name + " · 亮面 " + Math.round(sample.fraction * 100) + "% · " + sample.direction + " " + Math.round(sample.az) + "° · 仰角 " + sample.alt.toFixed(1) + "°。" + (sample.alt < 0 ? "月亮在地平线下。" : "能否看到还要看云层与遮挡。"));
  }
  function renderAmbientDetails(step) {
    const presentation = moonStoryPresentation(step);
    const pathSources = queue.flatMap(i => steps[i]?.sources ?? []);
    const sources = [...new Map((step.sources?.length ? step.sources : pathSources).map(source => [source.url,source])).values()];
    find(".mf-immersive-source ul").innerHTML = sources.map(source => `<li><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.title)} ↗</a></li>`).join("");
    find(".mf-ambient-excerpt").hidden = !step.quote;
    find(".mf-ambient-quote-kind").hidden = !step.quote;
    setText(".mf-ambient-excerpt", step.quote ?? "");
    setText(".mf-ambient-quote-kind", presentation.quoteKind ?? "原作与文献");
    const beats = step.id === "moon-feelings-libai" ? '<button type="button" data-libai-beat="moonlight">李白·月光</button><button type="button" data-libai-beat="look-up">李白·望月</button><button type="button" data-libai-beat="look-down">李白·思乡</button>' : "";
    const storyBeats = step.continuousNarration ? (moonStoryTiming(step.id)?.beats ?? []).map(beat => `<button type="button" data-story-beat="${escape(beat.beat ?? beat.id)}" aria-pressed="false">${escape(beat.label.split(" · ")[0])}</button>`).join("") : "";
    find(".mf-ambient-chapters").innerHTML = queue.map((i,cursor) => `<button type="button" data-ambient-step="${cursor}" aria-pressed="${cursor === queueCursor}">${escape(steps[i].guideRole === "intro" ? "本组开场" : steps[i].returnToLife ? "回到今晚" : moonStoryPresentation(steps[i]).title)}</button>`).join("") + beats + storyBeats;
  }
  function renderImmersive(state = preparing ? "loading" : player.getState().state) {
    if (!immersive) return;
    const step = steps[index], isLibai = step.id === "moon-feelings-libai";
    const timing = moonStoryTiming(step.id), seconds = position * (timing?.durationSeconds ?? player.getState().duration ?? 0);
    const moment = moonStoryMoment(step.id, seconds);
    const local = Boolean(step.returnToLife || step.guideRole === "outro" || moment?.beat === "return-local" || isLibai && moment?.index >= 7);
    const presentation = moonStoryPresentation(step);
    const active = ["playing", "loading"].includes(state);
    container.dataset.libaiLocal = String(local);
    container.dataset.listeningTheme = step.theme ?? activePath.theme ?? "";
    container.dataset.listeningStep = step.id;
    container.dataset.narrativeBeat = moment?.beat ?? "";
    find(".mf-immersive-chrome").dataset.playback = state;
    setText(".mf-immersive-title", local ? city.name + " · 今晚的月亮" : presentation.title);
    setText(".mf-immersive-kind", local ? "当地计算星空 · 原创引导" : presentation.kind);
    setText(".mf-immersive-source h2", local ? "今晚的月亮与本次选听" : presentation.title);
    setText(".mf-ambient-boundary", presentation.boundary);
    const caption = completed ? "把一顿饭、一条路，或一个熟悉的声音，留在这一刻。" : isLibai ? moment?.text : (step.cues?.findLast((cue) => position >= cue.fraction)?.label ?? "和今晚的月亮，多待一会儿。");
    const themeCopy = MOON_CULTURE_THEMES.find(item => item.id === (activePath.theme ?? step.theme));
    renderAmbientCaptions(find(".mf-immersive-caption"), {text: completed ? themeCopy?.prompt ?? caption : moment?.text ?? caption, seconds, line: moment, timeline: moonStoryTimeline(step.id), clipId: step.id, playing: state === "playing", completed});
    find(".mf-immersive-caption").dataset.sentenceIndex = moment ? String(moment.index) : "";
    find(".mf-immersive-caption").dataset.resumeAt = moment ? moment.resumeAt.toFixed(3) : "";
    find(".mf-immersive-write").hidden = !local;
    find(".mf-ambient-show-moon").hidden = !local;
    setText(".mf-immersive-explore", active ? "停一会儿" : "接着听");
    find(".mf-immersive-play").setAttribute("aria-label", active ? "暂停讲述" : completed ? "重新听本次选听" : "从刚才那句话继续听");
    find(".mf-immersive-play").setAttribute("aria-pressed", String(active));
    setText(".mf-immersive-feedback", state === "loading" ? "正在载入自然人声…" : state === "error" ? "语音暂时没有载入，点播放可重试。" : "");
    const clock = value => Math.floor(value / 60) + ":" + String(Math.floor(value % 60)).padStart(2, "0");
    setText(".mf-ambient-progress", completed ? "已听完" : (local ? "回到今晚" : themeCopy?.title ?? "月下慢听") + " · " + clock(seconds));
    for (const button of container.querySelectorAll("[data-libai-beat]")) {
      const selected = button.dataset.libaiBeat === moment?.beat;
      button.setAttribute("aria-pressed", String(selected));
      const sequence = ["moonlight", "look-up", "look-down", "home"];
      button.dataset.visited = String(sequence.indexOf(button.dataset.libaiBeat) <= sequence.indexOf(moment?.beat));
      button.disabled = !isLibai || state === "loading" || !Number.isFinite(audio.duration) || audio.duration <= 0;
    }
    for (const button of container.querySelectorAll("button[data-story-beat]")) {
      button.setAttribute("aria-pressed", String(button.dataset.storyBeat === moment?.beat));
      button.disabled = state === "loading" || !Number.isFinite(audio.duration) || audio.duration <= 0;
    }
    if (local) immersiveLocalSky();
    else setText(".mf-ambient-context", "原诗摘句与诗意原创讲述分开标识；可以继续浏览页面，字幕会在底部陪伴。");
  }
  function setWritingTheme(id) {
    const item = MOON_CULTURE_THEMES.find((candidate) => candidate.id === id);
    if (!item) return;
    writingTheme = id;
    setText(".mf-letter-prompt", item.prompt);
    container.querySelectorAll("[data-mf-writing]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.mfWriting === id)));
    try { localStorage.setItem(key + "-theme", id); } catch {}
  }
  setWritingTheme(writingTheme);
  function renderCurrentSentence(seconds = position * (moonStoryTiming(steps[index].id)?.durationSeconds ?? 0)) {
    const box = find(".mf-current-sentence"), sentence = moonStoryMoment(steps[index].id, seconds);
    box.hidden = !sentence;
    if (!sentence) return;
    box.querySelector("p").textContent = sentence.text;
    box.dataset.sentenceIndex = String(sentence.index);
    box.dataset.audioTime = seconds.toFixed(3);
    box.dataset.resumeAt = sentence.resumeAt.toFixed(3);
  }
  function pauseGuideAtSentence() {
    if (preparing) { ++playbackRequest; preparing = false; following = false; stage?.setProgress(position, {playing: false}); renderImmersive("paused"); return; }
    const former = player.getState();
    player.pause();
    if (!["playing", "loading"].includes(former.state) || former.duration <= 0) return;
    const sentence = moonStoryMoment(steps[index].id, former.currentTime);
    if (!sentence) return;
    audio.currentTime = sentence.resumeAt;
    position = sentence.resumeAt / former.duration;
    sceneProgress();
    find(".mf-audio-range").value = String(Math.round(position * 1000));
    find(".mf-current-sentence span").textContent = "停在这句 · 继续会从句首接着听";
    find(".mf-play-status").textContent = "已暂停在这句话。你可以自己看看，准备好了再接着听。";
    renderImmersive("paused");
  }
  function durationLabel(ids) {
    const values = ids.map((id) => {
      const duration = moonStoryTiming(id)?.durationSeconds;
      return duration ? duration * 1000 : voiceManifest?.clips?.[id]?.durationMs;
    });
    if (!values.every((value) => Number.isFinite(value) && value > 0)) return `${ids.length}段`;
    const seconds = Math.round(values.reduce((sum, value) => sum + value, 0) / 1000);
    return seconds >= 60 ? `约${Math.floor(seconds / 60)}分${String(seconds % 60).padStart(2, "0")}秒` : `约${seconds}秒`;
  }
  function renderThemePanel() {
    const group = paths.themes.find((item) => item.id === selectedTheme);
    find(".mf-theme-panel").hidden = !group;
    container.querySelectorAll("[data-mf-theme]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.mfTheme === selectedTheme)));
    if (!group) return;
    const copy = MOON_CULTURE_THEMES.find((item) => item.id === group.id);
    setText(".mf-theme-title", copy.title + " · " + group.stories.length + "则故事");
    setText(".mf-theme-description", copy.description);
    setText(".mf-theme-start", "听这一组 · " + durationLabel(group.stepIds));
    find(".mf-stories").innerHTML = group.stories.map((story) => {
      const first = steps.find((step) => step.id === story.stepIds[0]);
      return `<li><div><span>${escape(moonStoryPresentation(first).kind)}</span><h4>${escape(story.title)}</h4><p>${escape(first?.continuousNarration ? "从想念弟弟、不舍到祝愿 · 同一个声音连贯讲完" : first?.culture?.title ?? first?.evidence?.split("。")[0] ?? "")}</p></div><button class="soft-button" type="button" data-mf-story="${escape(story.id)}">${first?.continuousNarration ? "听完整故事" : "听这则故事"} · ${durationLabel(story.stepIds)}</button></li>`;
    }).join("");
  }
  function activatePath(path, autoplay = false, scroll = true) {
    activePath = path;
    queue = path.stepIds.map((id) => steps.findIndex((step) => step.id === id));
    queueCursor = 0;
    if (path.theme && !reflection.value.trim()) setWritingTheme(path.theme);
    find(".mf-letter").classList.remove("mf-letter-ready");
    setText(".mf-path-name", path.title);
    setText(".mf-scope-note", path.scope === "all" ? "完整串听：你主动选择了全部主题。" : path.scope === "sky" ? "只讲今晚的位置与月相，结束后回到你的生活。" : "只播放这" + (path.scope === "story" ? "则故事" : "一组") + "，结束后回到你的今晚，不自动切换其他主题。");
    stage?.reset(); clearAmbientCaptions(find(".mf-immersive-caption"));
    selectStep(queue[0], autoplay);
    if (scroll) find(".mf-scene").scrollIntoView({behavior: "smooth", block: "center"});
  }
  function chooseTheme(id) {
    const group = paths.themes.find((item) => item.id === id);
    if (!group) return;
    selectedTheme = id;
    renderThemePanel();
    activatePath({ ...group, scope: "theme", theme: id }, false, false);
  }
  const player = createVoicePlayer({ audio, loadingTimeout: 18000,
    onChange({ state }) {
      if (disposed) return;
      find(".mf-play span").textContent = ({loading: "暂停载入", playing: "暂停讲解", paused: "继续这段导览", error: "重试语音"})[state] ?? (completed ? "重新听这段导览" : "开始这段短导览");
      find(".mf-play").setAttribute("aria-pressed", String(state === "playing" || state === "loading"));
      find(".mf-play-status").textContent = state === "loading" ? "正在载入自然人声…" : state === "paused" ? "已暂停，可以自己看看画面，再继续听。" : state === "error" ? "语音暂时无法播放，可以重试或按章节看图阅读。" : "";
      stage?.setProgress(position, {playing: state === "playing"});
      renderImmersive(state);
      cancelAnimationFrame(frame);
      if (state === "playing") { find(".mf-current-sentence span").textContent = "当前旁白"; frame = requestAnimationFrame(tick); }
    },
    onEnd() {
      if (disposed || !following) return;
      if (queueCursor < queue.length - 1) { ++queueCursor; selectStep(queue[queueCursor], true); }
      else {
        completed = true; following = false;
        if (steps[index].selfContainedReturn) {
          observationDate = atMinute(plan.previewAt);
          renderSky(); stage.reset();
        }
        find(".mf-play span").textContent = "重新听这段导览";
        find(".mf-play-status").textContent = "「" + activePath.title + "」已结束，已经回到你的今晚。可以留一句自己的话，或再选另一组。";
        find(".mf-letter").classList.add("mf-letter-ready");
        if (immersive) { position = 1; sceneProgress(); renderImmersive("ended"); }
        else find(".mf-letter").scrollIntoView({behavior: "instant", block: "center"});
      }
    },
  });
  function persistDraft() {
    try { localStorage.setItem(key, reflection.value); const status = find(".mf-draft-status"); if (status) status.textContent = ""; }
    catch { const status = find(".mf-draft-status"); if (status) status.textContent = "草稿暂时无法保留，离开前请保存到手记。"; }
  }
  function renderSky() {
    const sample = plan.sampleAt(observationDate);
    const phaseDemo = index === 2 && +observationDate > +plan.nightEnd;
    find(".mf-phase").textContent = sample.name;
    find(".mf-light").textContent = (sample.fraction * 100).toFixed(1) + "%";
    find(".mf-bearing").textContent = sample.direction + " " + Math.round(sample.az) + "°";
    find(".mf-altitude").textContent = (sample.alt >= 0 ? "+" : "") + sample.alt.toFixed(1) + "°";
    const time = (phaseDemo ? "月相成因演示 · " : "") + city.name + " · " + plan.formatTime(observationDate);
    find(".mf-view-time").textContent = time;
    find(".mf-visible-status").textContent = sample.alt < 0 ? "月亮在地平线下，现在无法从这个地点看见。" : !sample.isNight ? "此时为白昼或暮光；图上标的是计算位置，天空亮度会影响辨认。" : sample.alt < 5 ? "月亮贴近地平线，容易被建筑和地形遮住。" : "月亮在地平线上方。能否实际看到，还要看天气与遮挡。";
    find(".mf-letter-context").textContent = time + " · " + sample.name + " · 亮面 " + Math.round(sample.fraction * 100) + "% · 星图预演";
    const fraction = (+observationDate - +plan.nightStart) / (+plan.nightEnd - +plan.nightStart);
    find(".mf-night-range").value = String(Math.round(Math.max(0, Math.min(1, fraction)) * (+plan.nightEnd - +plan.nightStart) / 60000));
    find(".mf-night-label").firstChild.textContent = phaseDemo ? "正在推进一个月解释月相；拖动可暂停并回到今晚" : fraction < 0 || fraction > 1 ? "当前时刻在今晚时间轴之外；拖动可回到今晚" : "拖动今晚的时间，看月亮怎样移动";
    stage?.setObservation(observationDate);
    if (immersive) immersiveLocalSky();
    renderWeather();
  }
  function renderWeather() {
    if (!weather) return;
    const hour = weather.hours.find((item) => +item.time <= +observationDate && +observationDate < +item.time + 3600000);
    if (!hour) { setText(".mf-weather", "这个时刻暂时没有可用的天气预报。"); setText(".mf-plan-brief", planBrief); return; }
    const cloud = Number.isFinite(hour.cloud) ? "云量约 " + Math.round(hour.cloud) + "%" : "云量未知";
    const rain = Number.isFinite(hour.rainChance) ? "，降水概率 " + Math.round(hour.rainChance) + "%" : "";
    setText(".mf-weather", plan.formatTime(hour.time) + "预报：" + cloud + rain + (hour.cloud >= 75 ? "。云较多，月亮可能被遮住；可以先在星图里理解。" : "。预报不能保证现场无遮挡。"));
    setText(".mf-weather-source", "Open-Meteo · 获取于 " + plan.formatTime(weather.fetchedAt));
    setText(".mf-plan-brief", planBrief + (hour.cloud >= 75 ? " 所示时段云量预报约 " + Math.round(hour.cloud) + "% ，月亮可能被遮住；画面未模拟实际云遮。" : ""));
  }
  function sceneProgress() {
    if (disposed || !plan || !stage) return;
    const step = steps[index];
    const moment = moonStoryMoment(step.id, position * (moonStoryTiming(step.id)?.durationSeconds ?? 0));
    if (step.continuousNarration && moment?.beat === "return-local" && lastStoryBeat !== "return-local") {
      observationDate = atMinute(plan.previewAt);
      renderSky(); stage.reset();
    }
    if (step.continuousNarration) {
      const local = moment?.beat === "return-local";
      find(".mf-sky-summary").hidden = !local;
      find(".mf-clock").hidden = !local;
    }
    lastStoryBeat = moment?.beat;
    stage.setNarrationMoment?.(step.continuousNarration ? moment : undefined);
    renderCurrentSentence();
    const cues = step.cues ?? [];
    const cueProgress = position + (step.id === "moon-feelings-libai" ? .025 / libaiDuration : 0);
    const cue = [...cues].reverse().find((item) => cueProgress >= item.fraction) ?? cues[0];
    const text = moment?.label ?? cue?.label ?? step.title;
    if (text !== lastText) { find(".mf-cue").textContent = text; lastText = text; }
    // The position lesson advances tonight; the phase lesson explicitly explores a lunar month.
    if (index === 1 && step.scene === "sky") {
      const a = Math.ceil(+(plan.windowStart ?? plan.nightStart) / 60000) * 60000;
      const b = Math.floor(+(plan.windowEnd ?? plan.nightEnd) / 60000) * 60000;
      observationDate = atMinute(a + Math.max(0, Math.min(1, position)) * (b - a));
      renderSky();
    }
    if (index === 2 && step.scene === "phase") {
      const cycle = position >= .48 && position < .77 ? Math.min(1, (position - .48) / .29) : 0;
      observationDate = atMinute(+plan.previewAt + cycle * 29.53059 * 86400000);
      renderSky();
    }
    stage.setProgress(position, {playing: player.getState().state === "playing"});
    renderImmersive();
  }
  function tick(now) {
    if (disposed || player.getState().state !== "playing") return;
    if (now - lastPaint < 40) { frame = requestAnimationFrame(tick); return; }
    lastPaint = now;
    const snapshot = player.getState();
    position = snapshot.duration > 0 ? Math.min(1, snapshot.currentTime / snapshot.duration) : 0;
    find(".mf-audio-range").value = String(Math.round(position * 1000));
    sceneProgress();
    frame = requestAnimationFrame(tick);
  }
  function preparePlayback(step, {resume = false, request = ++playbackRequest} = {}) {
    preparing = true;
    stage.setProgress(position, {playing: false});
    renderImmersive("loading");
    Promise.resolve().then(() => stage.readyFor?.(step)).then(() => {
      if (disposed || request !== playbackRequest) return;
      preparing = false;
      if (resume) void player.resume();
      else void player.play(step);
    }).catch(() => {
      if (disposed || request !== playbackRequest) return;
      preparing = false; following = false; renderImmersive("error");
      setText(".mf-play-status", "故事暂时没有载入成功，请点播放重试。");
    });
  }
  function selectStep(next, autoplay = false) {
    const request = ++playbackRequest;
    preparing = false;
    player.stop(); cancelAnimationFrame(frame);
    index = Math.max(0, Math.min(steps.length - 1, next)); position = 0; completed = false; following = autoplay; lastStoryBeat = undefined;
    const step = steps[index];
    if (isMoonAtmosphereStep(step) && autoplay) setImmersive(true);
    else if (!(immersive && isMoonAtmosphereStep(step))) setImmersive(false);
    const cultureTheme = MOON_CULTURE_THEMES.find((item) => item.id === step.theme);
    const storyScene = ["culture", "history"].includes(step.scene);
    const storyStage = isMoonAtmosphereStep(step);
    find(".mf-cue").hidden = storyStage;
    find(".mf-sky-summary").hidden = storyScene;
    find(".mf-clock").hidden = storyScene;
    find(".mf-story-context").hidden = !storyScene || storyStage;
    const storyLabel = step.culture?.type === "myth" ? "希腊神话意象" : step.culture?.type === "legend" ? "古典物语意象" : "历史与文学示意";
    find(".mf-story-context-copy").textContent = "现在是" + storyLabel + "，画面不代表故事当夜的真实天象。本段导览结束，会回到" + city.name + "今晚的月亮。";
    find(".mf-tonight h3").textContent = city.name + " · 今晚怎样看月亮";
    find(".mf-step-title").textContent = step.title;
    find(".mf-kind").textContent = step.kind;
    find(".mf-narration").textContent = step.narration;
    renderCurrentSentence(0);
    find(".mf-life-bridge").hidden = !cultureTheme;
    find(".mf-life-bridge").textContent = cultureTheme ? "回到你的生活 · " + cultureTheme.prompt : "";
    find(".mf-quote").hidden = !step.quote;
    find(".mf-quote").textContent = step.quote ?? "";
    find(".mf-evidence p").textContent = step.evidence;
    find(".mf-source-list ul").innerHTML = (step.sources ?? []).map((source) => `<li><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.title)} ↗</a></li>`).join("");
    find(".mf-source-list").hidden = !(step.sources?.length);
    find(".mf-segment").textContent = step.title;
    find(".mf-count").textContent = `${queueCursor + 1} / ${queue.length}`;
    find(".mf-prev").disabled = queueCursor === 0;
    find(".mf-next").disabled = queueCursor === queue.length - 1;
    if (!autoplay) find(".mf-play span").textContent = "开始这段短导览";
    find(".mf-audio-range").value = "0";
    container.querySelectorAll("[data-mf-step]").forEach((button) => button.setAttribute("aria-pressed", String(index === Number(button.dataset.mfStep))));
    observationDate = atMinute(plan.previewAt);
    renderSky();
    stage.show(step, {progress: 0, playing: autoplay});
    if (step.returnToLife || step.guideRole === "outro") stage.reset();
    renderAmbientDetails(step);
    sceneProgress();
    if (autoplay) {
      preparePlayback(step, {request});
      const nextId = activePath.stepIds[queueCursor + 1];
      if (nextId) void narrationSource(nextId).catch(() => {});
    }
  }
  async function configureCity(nextCity, remember = false) {
    const revision = ++cityRevision;
    ++playbackRequest; preparing = false;
    player.stop(); cancelAnimationFrame(frame); controller?.abort();
    city = nextCity; weather = null;
    plan = moonTonight(city);
    observationDate = atMinute(plan.previewAt);
    // Keep the small caption companion while the city-specific sky remounts.
    container.append(find(".mf-ambient-dock"));
    stage?.dispose();
    find(".mf-scene").replaceChildren();
    stage = mountMoonFeelingsScene(find(".mf-scene"), {city, plan, onInteract(event) {
      if (disposed) return;
      if (event.type === "resume") {
        stage.reset(); following = true;
        if (["paused", "error"].includes(player.getState().state)) preparePlayback(steps[index], {resume: true});
        else if (!["playing", "loading"].includes(player.getState().state)) selectStep(index, true);
      } else if (event.type === "write") {
        player.pause();
        setImmersive(false);
        if (event.theme) setWritingTheme(event.theme);
        queueCursor = queue.length - 1;
        selectStep(queue[queueCursor], false);
        find(".mf-letter").classList.add("mf-letter-ready");
        find(".mf-letter").scrollIntoView({behavior: "instant", block: "center"});
      } else pauseGuideAtSentence();
    }});
    find(".mf-scene-viewport").append(find(".mf-ambient-dock"));
    if (city.id === "device" && !citySelect.querySelector('[value="device"]')) citySelect.insertAdjacentHTML("beforeend", '<option value="device">我的位置</option>');
    citySelect.value = city.id;
    find(".mf-night-range").max = String(Math.round((+plan.nightEnd - +plan.nightStart) / 60000));
    find(".mf-night-ends").firstElementChild.textContent = plan.formatTime(plan.nightStart);
    find(".mf-night-ends").lastElementChild.textContent = plan.formatTime(plan.nightEnd);
    const remaining = plan.remainingWindows;
    find(".mf-window").textContent = plan.hasRemainingWindow ? "当地 " + plan.nightDate + " 夜 · 剩余可尝试时段 " + plan.formatTime(remaining[0].start) + " 至 " + plan.formatTime(remaining.at(-1).end) + "。按太阳低于地平线6°、月亮高于5°计算。" : plan.reason + (plan.nextVisibleAt ? " 接下来可尝试：" + plan.formatTime(plan.nextVisibleAt) + "。" : "");
    planBrief = plan.status === "past-window" ? plan.reason : plan.hasRemainingWindow ? city.name + " · 当地 " + plan.nightDate + " 夜，可从 " + plan.formatTime(remaining[0].start) + " 起尝试。" + (plan.preview.alt < 15 ? "开始时月亮较低，要找开阔的地平线。" : "") : plan.reason;
    setText(".mf-plan-brief", planBrief);
    find(".mf-preview").textContent = plan.status === "past-window" ? "回看已过去的月亮时段" : plan.hasRemainingWindow ? "回到今晚推荐时刻" : "查看今晚的计算位置";
    find(".mf-weather").textContent = "正在获取这个地点的逐小时天气…";
    find(".mf-weather-source").textContent = "";
    if (remember) onChooseCity?.(city);
    activatePath(activePath, false, false);
    controller = new AbortController();
    try {
      const result = await getObservingWeather(city, {signal: controller.signal});
      if (disposed || revision !== cityRevision) return;
      weather = result; renderWeather();
    } catch {
      if (disposed || revision !== cityRevision) return;
      find(".mf-weather").textContent = "天气预报暂时无法取得。当前提供星位与月相计算，现场云量仍需确认。";
    }
  }
  find(".mf-play").onclick = () => {
    if (preparing) { pauseGuideAtSentence(); return; }
    const snapshot = player.getState();
    if (snapshot.state === "playing" || snapshot.state === "loading") pauseGuideAtSentence();
    else if (snapshot.state === "paused" || snapshot.state === "error") { if (isMoonAtmosphereStep(steps[index])) setImmersive(true); following = true; preparePlayback(steps[index], {resume: true}); }
    else {
      if (completed) activatePath(activePath, true);
      else selectStep(index, true);
      if (!immersive) find(".mf-layout").scrollIntoView({behavior: "instant", block: "start"});
    }
  };
  find(".mf-start").onclick = () => { selectedTheme = undefined; renderThemePanel(); activatePath({ ...paths.sky, scope: "sky" }, true); };
  find(".mf-all-start").onclick = () => { selectedTheme = undefined; renderThemePanel(); activatePath({ ...paths.all, scope: "all" }, true); };
  const wantsPlayback = () => ["playing", "loading"].includes(player.getState().state);
  find(".mf-prev").onclick = () => { if (queueCursor > 0) { --queueCursor; selectStep(queue[queueCursor], wantsPlayback()); } };
  find(".mf-next").onclick = () => { if (queueCursor < queue.length - 1) { ++queueCursor; selectStep(queue[queueCursor], wantsPlayback()); } };
  function playStory(id) {
    for (const group of paths.themes) {
      const story = group.stories.find((item) => item.id === id);
      if (story) {
        selectedTheme = group.id; renderThemePanel();
        activatePath({ ...story, scope: "story", theme: group.id }, true);
        return;
      }
    }
  }
  find(".mf-libai-start").onclick = () => playStory("moon-feelings-libai");
  find(".mf-immersive-play").onclick = () => find(".mf-play").click();
  find(".mf-immersive-close").onclick = () => {
    pauseGuideAtSentence(); setImmersive(false, {restoreFocus: true});
  };
  find(".mf-immersive-explore").onclick = () => {
    find(".mf-play").click();
  };
  find(".mf-immersive-write").onclick = () => {
    pauseGuideAtSentence(); setImmersive(false); setWritingTheme(activePath.theme ?? steps[index].theme ?? writingTheme);
    if (!steps[index].selfContainedReturn) { queueCursor = queue.length - 1; selectStep(queue[queueCursor], false); }
    find(".mf-letter").classList.add("mf-letter-ready");
    find(".mf-letter").scrollIntoView({behavior: "instant", block: "center"});
    reflection.focus({preventScroll: true});
  };
  find(".mf-ambient-chapters").onclick = (event) => {
    const beatButton = event.target.closest("button[data-story-beat]");
    if (beatButton) {
      if (beatButton.disabled) return;
      const beat = moonStoryTiming(steps[index].id)?.beats?.find(item => (item.beat ?? item.id) === beatButton.dataset.storyBeat);
      if (!beat || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      pauseGuideAtSentence();
      completed = false;
      audio.currentTime = Math.max(0, beat.start - .02);
      position = audio.currentTime / audio.duration;
      find(".mf-immersive-source").open = false;
      clearAmbientCaptions(find(".mf-immersive-caption")); sceneProgress();
      following = true; preparePlayback(steps[index], {resume: true}); return;
    }
    const segment = event.target.closest("[data-ambient-step]");
    if (segment) {
      const cursor = Number(segment.dataset.ambientStep);
      if (!Number.isInteger(cursor) || cursor < 0 || cursor >= queue.length) return;
      find(".mf-immersive-source").open = false;
      queueCursor = cursor; stage.reset(); selectStep(queue[cursor], true); return;
    }
    const button = event.target.closest("[data-libai-beat]");
    if (!button || button.disabled || steps[index].id !== "moon-feelings-libai") return;
    const line = LIBAI_TIMING.lines.find((item) => item.beat === button.dataset.libaiBeat);
    if (!line || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    pauseGuideAtSentence(); audio.currentTime = line.resumeAt;
    position = line.resumeAt / audio.duration; stage.reset(); sceneProgress();
    following = true; preparePlayback(steps[index], {resume: true});
  };
  find(".mf-ambient-show-moon").onclick = () => { stage.reset(); find(".mf-layout").scrollIntoView({behavior:"smooth", block:"start"}); };
  find(".mf-immersive-source").ontoggle = (event) => { if (immersive && event.currentTarget.open) pauseGuideAtSentence(); };
  const onImmersiveKey = (event) => {
    if (!immersive || !find(".mf-ambient-dock").contains(document.activeElement)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (find(".mf-immersive-source").open) find(".mf-immersive-source").open = false;
      else { pauseGuideAtSentence(); setImmersive(false, {restoreFocus: true}); }
    }
  };
  document.addEventListener("keydown", onImmersiveKey);
  const onChapter = (event) => {
    const button = event.target.closest("[data-mf-step]");
    if (!button) return;
    const chosen = steps[Number(button.dataset.mfStep)];
    const group = paths.themes.find((item) => item.stories.some((story) => story.stepIds.includes(chosen.id)));
    const story = group?.stories.find((item) => item.stepIds.includes(chosen.id));
    if (story) { playStory(story.id); return; }
    activatePath({id: chosen.id, title: chosen.title, scope: "story", stepIds: chosen.id === "moon-feelings-your-words" ? [chosen.id] : [chosen.id, "moon-feelings-your-words"]}, true);
  };
  find(".mf-chapters").addEventListener("click", onChapter);
  find(".mf-themes").onclick = (event) => {
    const button = event.target.closest("[data-mf-theme]");
    if (!button) return;
    chooseTheme(button.dataset.mfTheme);
  };
  find(".mf-theme-start").onclick = () => {
    const group = paths.themes.find((item) => item.id === selectedTheme);
    if (group) activatePath({ ...group, scope: "theme", theme: group.id }, true);
  };
  find(".mf-stories").onclick = (event) => { const button = event.target.closest("[data-mf-story]"); if (button) playStory(button.dataset.mfStory); };
  find(".mf-return-themes").onclick = () => { player.pause(); find(".mf-themes").scrollIntoView({behavior: "instant", block: "start"}); };
  find(".mf-writing-themes").onclick = (event) => {
    const button = event.target.closest("[data-mf-writing]");
    if (button) setWritingTheme(button.dataset.mfWriting);
  };
  find(".mf-night-range").oninput = (event) => {
    player.pause(); observationDate = atMinute(+plan.nightStart + Number(event.target.value) * 60000); renderSky();
  };
  find(".mf-preview").onclick = () => { player.pause(); observationDate = atMinute(plan.previewAt); renderSky(); };
  find(".mf-now").onclick = () => { player.pause(); observationDate = atMinute(Date.now()); renderSky(); };
  const resetView = () => { stage.reset(); stage.show(steps[index], {progress: position}); sceneProgress(); };
  find(".mf-reset").onclick = resetView;
  find(".mf-story-reset").onclick = resetView;
  find(".mf-audio-range").oninput = (event) => {
    position = Number(event.target.value) / 1000;
    const {duration, state} = player.getState();
    if (duration > 0 && state !== "loading") audio.currentTime = position * duration;
    sceneProgress();
  };
  citySelect.onchange = () => { const chosen = cities.find(({id}) => id === citySelect.value); if (chosen) void configureCity(chosen, true); };
  find(".mf-locate").onclick = async () => {
    const revision = cityRevision;
    const button = find(".mf-locate"); button.disabled = true;
    find(".mf-place-status").textContent = "正在请求设备位置…";
    try {
      const chosen = await locate();
      if (disposed || revision !== cityRevision) return;
      find(".mf-place-status").textContent = "按设备坐标与设备时区计算。";
      void configureCity(chosen, true);
    } catch { if (!disposed && revision === cityRevision) find(".mf-place-status").textContent = "没有取得设备位置，可以手动选择城市继续。"; }
    finally { if (!disposed) button.disabled = false; }
  };
  find(".mf-observe").onclick = () => { player.pause(); onObserve?.(city, new Date(observationDate)); };
  reflection.oninput = persistDraft;
  find("form").onsubmit = async (event) => {
    event.preventDefault();
    const submitted = reflection.value, text = submitted.trim(), status = find(".mf-save-status");
    if (!text) { status.textContent = "写下一句想留下的话，再保存。"; reflection.focus(); return; }
    const button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true;
    const at = new Date(observationDate), sample = plan.sampleAt(at), savedCity = {...city};
    const reflectionTheme = MOON_CULTURE_THEMES.find((item) => item.id === writingTheme);
    const summary = (index === 2 && +at > +plan.nightEnd ? "月相成因演示 · " : "") + savedCity.name + " · " + plan.formatTime(at) + " · " + sample.name + " · 亮面 " + Math.round(sample.fraction * 100) + "% · " + reflectionTheme.title + " · 星图预演，未经现场确认";
    try {
      await onRecord({theme, text, journey: "moon", context: {city: savedCity, at: at.toISOString(), phase: sample.name, fraction: sample.fraction, az: sample.az, alt: sample.alt, reflectionTheme: writingTheme, listeningPath: {id: activePath.id, title: activePath.title, scope: activePath.scope}, summary}});
      if (disposed) return;
      if (reflection.value === submitted) { reflection.value = ""; persistDraft(); }
      status.textContent = "已把这句话与月相、地点和预演时刻保存在同一条学习随想里。";
      find(".mf-journal").hidden = false;
    } catch { if (!disposed) status.textContent = "暂时没有保存成功，文字仍在这里，可以重试。"; }
    finally { if (!disposed) button.disabled = false; }
  };
  const onHide = () => { if (document.hidden) pauseGuideAtSentence(); };
  const onPageHide = () => pauseGuideAtSentence();
  document.addEventListener("visibilitychange", onHide); window.addEventListener("pagehide", onPageHide);
  void configureCity(city);
  window.lucide?.createIcons();
  void fetch(new URL("./assets/tour/moon-feelings-voice-manifest.json", import.meta.url)).then((response) => {
    if (!response.ok) throw new Error("No voice duration manifest");
    return response.json();
  }).then((manifest) => {
    if (disposed) return;
    voiceManifest = manifest;
    setText(".mf-duration", durationLabel(paths.sky.stepIds));
    setText(".mf-all-duration", durationLabel(paths.all.stepIds));
    renderThemePanel();
  }).catch(() => {});
  return () => {
    persistDraft(); disposed = true; ++cityRevision; ++playbackRequest; preparing = false; controller?.abort(); cancelAnimationFrame(frame);
    setImmersive(false);
    player.dispose(); stage?.dispose();
    document.removeEventListener("keydown", onImmersiveKey);
    document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onPageHide);
    find(".mf-chapters").removeEventListener("click", onChapter);
    container.classList.remove("moon-feelings"); delete container.dataset.ambientCaptions; delete container.dataset.libaiLocal; delete container.dataset.listeningTheme; delete container.dataset.listeningStep; delete container.dataset.narrativeBeat; container.replaceChildren();
  };
}
