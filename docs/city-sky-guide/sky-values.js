import { SKY_VALUE_THEMES, SKY_VALUE_SOURCES, skyValueTheme } from "./data/sky-values.js";
import { mountSkyValuesScene } from "./sky-values-scene.js";
import { createVoicePlayer } from "./voice-controls.js";
import { narrationSource } from "./narration.js";

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
const storageKey = "xingye-sky-values-v1";

function savedState() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return data && typeof data === "object" ? data : {};
  } catch { return {}; }
}

export function mountSkyValues(container, { city, day, minutes, themeId, onRecord } = {}) {
  const saved = savedState();
  let theme = skyValueTheme(themeId) ?? SKY_VALUE_THEMES[0];
  let stepIndex = 0;
  let sequence = "theme";
  let continuous = false;
  let disposed = false;
  let frame = 0;
  let position = 0;
  let completed = false;
  let hasSelection = false;
  const visited = new Set(Array.isArray(saved.visited) ? saved.visited : []);
  const drafts = saved.drafts && typeof saved.drafts === "object" ? saved.drafts : {};
  const sources = new Map(SKY_VALUE_SOURCES.map((source) => [source.id, source]));

  container.classList.add("sky-values");
  container.innerHTML = `
    <header class="sv-heading">
      <div><p class="sv-eyebrow">人与天空 · 从生活到宇宙</p>
        <h1>天空与我们</h1>
        <p class="sv-intro">天空曾帮人安排生活、寻找归途，也承载挂念和探索。选一个与你有关的问题，从画面里慢慢理解。</p>
      </div>
      <div class="sv-start"><button class="gold-button" type="button" data-sv-all><i data-lucide="headphones" aria-hidden="true"></i>听完整价值导览</button>
        <span>约6分14秒 · 六个主题连续讲解</span></div>
    </header>
    <nav class="sv-themes" aria-label="天空价值主题">${SKY_VALUE_THEMES.map((item, index) => `
      <a href="#values/${escape(item.id)}" data-sv-theme="${escape(item.id)}" style="--sv-theme-color:${escape(item.color)}">
        <span class="sv-theme-number">0${index + 1}</span><i data-lucide="${escape(item.icon)}" aria-hidden="true"></i>
        <strong>${escape(item.title)}</strong><span class="sv-theme-question">${escape(item.question)}</span>
      </a>`).join("")}</nav>
    <section class="sv-moon-entry" hidden><div><p class="sv-eyebrow">真实月亮 · 四类独立短导览 · 中外作品与故事</p><h2>从今晚的月亮，走到心里的挂念</h2><p>按亲情、故乡、离别与祝愿选择，听中外诗歌、日本物语与希腊神话。可以只听一则，最后留一句自己的话。</p></div><a class="gold-button" href="#values/feelings/moon"><i data-lucide="headphones" aria-hidden="true"></i>选择一种挂念</a></section>
    <section class="sv-experience" aria-labelledby="sv-theme-title">
      <div class="sv-visual-column"><div class="sv-context"><span>观测地 · ${escape(city.name)}</span><a href="#sky">在观星台更换城市 →</a></div>
        <p class="sv-now-label"></p><div class="sv-stage" role="region" aria-label="随讲解变化的互动三维画面"></div>
        <div class="sv-player">
          <div class="sv-player-top"><span class="sv-sequence"></span><span class="sv-progress-label"></span></div>
          <div class="sv-player-actions"><button class="iconbtn" type="button" data-sv-prev aria-label="上一段"><i data-lucide="skip-back" aria-hidden="true"></i></button>
            <button class="gold-button" type="button" data-sv-play><i data-lucide="play" aria-hidden="true"></i><span>听这个主题</span></button>
            <button class="iconbtn" type="button" data-sv-next aria-label="下一段"><i data-lucide="skip-forward" aria-hidden="true"></i></button>
            <button class="soft-button" type="button" data-sv-reset>回到讲解视角</button></div>
          <label class="sv-timeline-label">本段进度<input type="range" min="0" max="1000" value="0" step="1" class="sv-timeline" aria-label="本段讲解进度"></label>
          <p class="sv-status" role="status"></p>
        </div>
        <div class="sv-step-list" role="group" aria-label="本主题的三个步骤"></div>
      </div>
      <article class="sv-copy"><p class="sv-topic-kicker"></p><h2 id="sv-theme-title"></h2><p class="sv-summary"></p>
        <div class="sv-current"><span class="sv-kind"></span><h3 class="sv-step-title"></h3><p class="sv-narration"></p></div>
        <div class="sv-evidence"><span>理解这段话的依据</span><p></p></div>
        <div class="sv-links"></div>
        <details class="sv-sources"><summary>查看本段资料出处</summary><ul></ul></details>
      </article>
    </section>
    <section class="sv-task" aria-labelledby="sv-task-title"><div><p class="sv-eyebrow">把天空带回自己的生活</p><h2 id="sv-task-title"></h2><p class="sv-task-instruction"></p><p class="sv-task-prompt"></p></div>
      <form class="sv-reflection"><label for="sv-reflection-text">留下一句自己的观察、挂念或问题</label>
        <textarea id="sv-reflection-text" maxlength="2000" rows="3"></textarea>
        <p class="sv-draft-status" role="status"></p>
        <div class="sv-save-row"><p>随想保存在本设备。学习记录与实地观测分别标注。</p><button class="gold-button" type="submit"><i data-lucide="notebook-pen" aria-hidden="true"></i>保存到观测手记</button></div>
        <p class="sv-save-status" role="status"></p>
      </form>
    </section>
    <section class="sv-bottom"><p>从这里继续</p><a href="#sky/tonight">看我这里今晚的天空 <span aria-hidden="true">→</span></a><a href="#learn/stories">浏览星空故事与原始资料 <span aria-hidden="true">→</span></a><a href="#journal">打开自己的手记 <span aria-hidden="true">→</span></a></section>`;

  const find = (selector) => container.querySelector(selector);
  const transcript = find(".sv-narration");
  const play = find("[data-sv-play]");
  const timeline = find(".sv-timeline");
  const reflection = find("textarea");
  const stage = mountSkyValuesScene(find(".sv-stage"), { city, day, minutes });
  const audio = new Audio();
  const player = createVoicePlayer({
    audio, loadingTimeout: 18000,
    onChange(snapshot) {
      if (disposed) return;
      const { state } = snapshot;
      play.querySelector("span").textContent = ({ loading: "暂停载入", playing: "暂停讲解", paused: "继续讲解", error: "重试语音" })[state] ?? (completed ? "重听这个主题" : "听这个主题");
      play.setAttribute("aria-pressed", String(state === "playing" || state === "loading"));
      find(".sv-status").textContent = state === "loading" ? "正在载入自然人声…" : state === "error" ? "语音暂时无法播放。可重试，或用下一段继续看图阅读。" : state === "paused" ? "已暂停，可以自由拖动画面。" : "";
      if (state !== "playing") cancelAnimationFrame(frame);
      if (state === "playing") { cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); }
    },
    onCue: updateProgress,
    onEnd() {
      visited.add(theme.id + "/" + stepIndex);
      persist();
      if (!continuous || disposed) return;
      if (stepIndex < theme.steps.length - 1) selectStep(stepIndex + 1, true);
      else if (sequence === "all" && SKY_VALUE_THEMES.indexOf(theme) < SKY_VALUE_THEMES.length - 1) {
        selectTheme(SKY_VALUE_THEMES[SKY_VALUE_THEMES.indexOf(theme) + 1].id, { autoplay: true, all: true });
      } else {
        completed = true;
        continuous = false;
        find(".sv-status").textContent = sequence === "all" ? "六个主题已讲完。选一个与你有关的小任务，留下一句自己的发现。" : "这个主题已讲完。可以继续探索，或留下自己的随想。";
        play.querySelector("span").textContent = "重听这个主题";
        find(".sv-task").classList.add("sv-task-ready");
      }
    },
  });

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ visited: [...visited], drafts }));
      if (!disposed) find(".sv-draft-status").textContent = "";
    } catch {
      if (!disposed) find(".sv-draft-status").textContent = "草稿暂时无法保留，离开前请保存到手记。";
    }
  }
  function rememberDraft() { if (hasSelection) { drafts[theme.id] = reflection.value; persist(); } }
  function updateProgress(snapshot) {
    if (disposed) return;
    const duration = snapshot.duration || 1;
    position = Math.min(1, snapshot.currentTime / duration);
    timeline.value = String(Math.round(position * 1000));
    stage.setProgress(position, { playing: snapshot.state === "playing" });
  }
  function tick() {
    if (disposed || player.getState().state !== "playing") return;
    updateProgress(player.getState());
    frame = requestAnimationFrame(tick);
  }
  function setUrl() { history.replaceState(null, "", "#values/" + theme.id); }
  function selectTheme(id, { autoplay = false, all = false } = {}) {
    rememberDraft();
    theme = skyValueTheme(id) ?? SKY_VALUE_THEMES[0];
    stepIndex = 0;
    sequence = all ? "all" : "theme";
    continuous = autoplay;
    completed = false;
    setUrl();
    container.style.setProperty("--sv-accent", theme.color);
    for (const link of container.querySelectorAll("[data-sv-theme]")) {
      if (link.dataset.svTheme === theme.id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    find(".sv-topic-kicker").textContent = "0" + (SKY_VALUE_THEMES.indexOf(theme) + 1) + " / 06 · " + theme.question;
    find("#sv-theme-title").textContent = theme.title;
    find(".sv-summary").textContent = theme.summary;
    find(".sv-moon-entry").hidden = theme.id !== "feelings";
    find("#sv-task-title").textContent = theme.task?.title ?? "留下一句自己的发现";
    find(".sv-task-instruction").textContent = theme.task?.instruction ?? "";
    find(".sv-task-prompt").textContent = theme.task?.prompt ?? "把刚才想到的人、地方或问题记下来。";
    reflection.placeholder = theme.task?.placeholder ?? "这片天空，让我想到了……";
    reflection.value = typeof drafts[theme.id] === "string" ? drafts[theme.id] : "";
    hasSelection = true;
    find(".sv-save-status").textContent = "";
    find(".sv-task").classList.remove("sv-task-ready");
    find(".sv-step-list").innerHTML = theme.steps.map((step, index) => `<button type="button" data-sv-step="${index}"><span>0${index + 1}</span>${escape(step.title)}</button>`).join("");
    const actions = Array.isArray(theme.action) ? theme.action : theme.action ? [theme.action] : [];
    find(".sv-links").innerHTML = actions.map((action) => `<a class="soft-button" href="${escape(action.href)}">${escape(action.label)} <span aria-hidden="true">→</span></a>`).join("");
    selectStep(0, autoplay);
  }
  function selectStep(index, autoplay = false) {
    player.stop();
    cancelAnimationFrame(frame);
    stepIndex = Math.max(0, Math.min(theme.steps.length - 1, index));
    position = 0;
    timeline.value = "0";
    completed = false;
    continuous = autoplay;
    const step = theme.steps[stepIndex];
    find(".sv-kind").textContent = typeof step.fact === "string" ? step.fact : "知识与文化";
    find(".sv-step-title").textContent = step.title;
    find(".sv-now-label").textContent = "正在看 · " + step.title;
    transcript.textContent = step.narration;
    find(".sv-evidence p").textContent = step.evidence;
    find(".sv-sequence").textContent = sequence === "all" ? "完整导览 · " + theme.title : "主题导览 · " + theme.title;
    const total = SKY_VALUE_THEMES.reduce((sum, entry) => sum + entry.steps.length, 0);
    const before = SKY_VALUE_THEMES.slice(0, SKY_VALUE_THEMES.indexOf(theme)).reduce((sum, entry) => sum + entry.steps.length, 0);
    find(".sv-progress-label").textContent = sequence === "all" ? `${before + stepIndex + 1} / ${total}` : `${stepIndex + 1} / ${theme.steps.length}`;
    find("[data-sv-prev]").disabled = stepIndex === 0 && (sequence !== "all" || theme === SKY_VALUE_THEMES[0]);
    find("[data-sv-next]").disabled = stepIndex === theme.steps.length - 1 && (sequence !== "all" || theme === SKY_VALUE_THEMES.at(-1));
    container.querySelectorAll("[data-sv-step]").forEach((button, i) => button.setAttribute("aria-pressed", String(i === stepIndex)));
    const linked = (step.sourceIds ?? []).map((id) => sources.get(id)).filter(Boolean);
    find(".sv-sources ul").innerHTML = linked.map((source) => `<li><a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.title)} <span aria-hidden="true">↗</span></a></li>`).join("");
    find(".sv-sources").hidden = !linked.length;
    stage.setStep(theme.id, stepIndex, step);
    stage.setProgress(0);
    if (autoplay) {
      void player.play(step);
      const next = theme.steps[stepIndex + 1] ?? (sequence === "all" && SKY_VALUE_THEMES[SKY_VALUE_THEMES.indexOf(theme) + 1]?.steps[0]);
      if (next) void narrationSource(next.id).catch(() => {});
    }
  }

  container.addEventListener("click", onClick);
  function onClick(event) {
    const link = event.target.closest("[data-sv-theme]");
    if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
      event.preventDefault();
      selectTheme(link.dataset.svTheme);
      return;
    }
    const step = event.target.closest("[data-sv-step]");
    if (step) selectStep(Number(step.dataset.svStep), player.getState().state === "playing");
  }
  find("[data-sv-all]").onclick = () => {
    selectTheme(SKY_VALUE_THEMES[0].id, { autoplay: true, all: true });
    find(".sv-experience").scrollIntoView({ behavior: "instant", block: "start" });
  };
  play.onclick = () => {
    const { state } = player.getState();
    if (state === "playing" || state === "loading") player.pause();
    else if (state === "paused" || state === "error") { continuous = true; void player.resume(); }
    else selectStep(completed ? 0 : stepIndex, true);
  };
  const advance = (delta) => {
    const autoplay = player.getState().state === "playing" || player.getState().state === "loading";
    if (stepIndex + delta >= theme.steps.length) selectTheme(SKY_VALUE_THEMES[SKY_VALUE_THEMES.indexOf(theme) + 1]?.id ?? theme.id, { autoplay, all: sequence === "all" });
    else if (stepIndex + delta < 0) {
      const previous = SKY_VALUE_THEMES[SKY_VALUE_THEMES.indexOf(theme) - 1];
      if (previous) { selectTheme(previous.id, { all: true }); selectStep(previous.steps.length - 1, autoplay); }
    } else selectStep(stepIndex + delta, autoplay);
  };
  find("[data-sv-prev]").onclick = () => advance(-1);
  find("[data-sv-next]").onclick = () => advance(1);
  find("[data-sv-reset]").onclick = () => { stage.reset(); stage.setProgress(position, { playing: player.getState().state === "playing" }); };
  timeline.oninput = () => {
    position = Number(timeline.value) / 1000;
    const snapshot = player.getState();
    if (snapshot.duration > 0 && snapshot.state !== "loading") audio.currentTime = position * snapshot.duration;
    stage.setProgress(position, { playing: snapshot.state === "playing" });
  };
  reflection.oninput = rememberDraft;
  find("form").onsubmit = async (event) => {
    event.preventDefault();
    const submittedDraft = reflection.value;
    const text = submittedDraft.trim();
    const status = find(".sv-save-status");
    if (!text) { status.textContent = "先写下一句自己的发现或问题。"; reflection.focus(); return; }
    const button = event.currentTarget.querySelector("button[type=submit]");
    button.disabled = true;
    const recordedTheme = theme;
    try {
      await onRecord?.({ theme: recordedTheme, text });
      if (drafts[recordedTheme.id] === submittedDraft) drafts[recordedTheme.id] = "";
      persist();
      if (disposed) return;
      if (theme === recordedTheme) {
        status.textContent = "已保存为学习随想。可以去观测手记回看。";
        if (reflection.value === submittedDraft) reflection.value = "";
      }
    } catch { if (theme === recordedTheme) status.textContent = "保存失败，文字仍保留在这里，请稍后重试。"; }
    finally { if (!disposed) button.disabled = false; }
  };
  const onVisibility = () => { if (document.hidden) player.pause(); };
  const onPageHide = () => player.pause();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  selectTheme(theme.id);
  window.lucide?.createIcons();
  return () => {
    rememberDraft();
    disposed = true;
    cancelAnimationFrame(frame);
    player.dispose();
    stage.dispose();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
    container.removeEventListener("click", onClick);
    container.replaceChildren();
  };
}
