import { siteIntro } from "./data/site-voice-guide.js";
import { narrationSource } from "./narration.js";
import { createVoicePlayer } from "./voice-controls.js";
import { createWelcomeCityScene } from "./welcome-city-scene.js";
import { createWelcomeModelScene } from "./welcome-model-scene.js";
import { createProductOverview } from "./product-overview.js";

const returnToSkyAt = 6.692; // 「现在回到夜空」 in the MiniMax learning clip.
const playLabels = {
  loading: "暂停介绍",
  playing: "暂停介绍",
  paused: "继续播放",
  error: "重试播放",
};

export function createSiteWelcome({ container, audio, getCity, onPrepareTour, onStartTour }) {
  container.classList.add("site-welcome");
  container.setAttribute("aria-labelledby", "site-welcome-title");
  container.innerHTML = `
    <div class="welcome-panel">
      <header class="welcome-heading">
        <h1 id="site-welcome-title">先认识星野手记</h1>
        <p class="welcome-summary">约 32 秒跟着画面认识网站，随后自动接入星空导览。</p>
        <div class="tonight-actions">
          <button class="soft-button welcome-overview-open" type="button">产品全景</button>
          <button class="soft-button" id="welcome-tonight" type="button">今晚认一颗星 ↓</button>
          <button class="gold-button" id="welcome-field-plan" type="button" hidden>现场找星</button>
        </div>
      </header>
      <div class="welcome-stage" aria-label="旁白同步画面" role="region">
        <div class="welcome-sky-shot" hidden></div>
        <div class="welcome-model-shot" hidden></div>
        <span class="welcome-scene-name"></span>
        <span class="welcome-scene-hint" hidden>拖动地球换个角度</span>
        <button type="button" class="soft-button welcome-model-follow" hidden>跟回讲解视角</button>
      </div>
      <p class="welcome-demo-note">上方使用标明城市与日期的导览演示；下方「今晚认一颗星」按你选择的地点和当前日期计算。</p>
      <div class="welcome-player" role="group" aria-label="整站语音介绍">
        <ol class="welcome-chapters" role="list" aria-label="介绍内容"></ol>
        <p class="welcome-progress" aria-live="polite"></p>
        <div class="welcome-caption-row">
          <div class="welcome-controls">
            <button type="button" class="gold-button welcome-play">
              <span class="welcome-play-icon" aria-hidden="true"></span><span></span>
            </button>
            <button type="button" class="welcome-replay" hidden>从头听整站介绍</button>
          </div>
          <p class="welcome-transcript" id="site-welcome-transcript"></p>
        </div>
        <p class="welcome-status" role="status" hidden></p>
      </div>
      <p class="welcome-choice-note">按此刻的需要选择：认识星空、安静听故事，或拍照留下自己的观察。</p>
      <nav class="welcome-destinations" aria-label="直接进入分区">
        <a data-area="tour" href="#tour"><span class="welcome-destination-copy"><strong>开始星空导览</strong><small>跟着声音，先看懂夜空里的天体</small></span><span aria-hidden="true">→</span></a>
        <a data-area="sky" href="#sky"><span class="welcome-destination-copy"><strong>观星台</strong><small>选城市、找星，也能拍照识星</small></span><span aria-hidden="true">→</span></a>
        <a data-area="learn" href="#learn"><span class="welcome-destination-copy"><strong>星图学堂</strong><small>理解天体、运动与发现的过程</small></span><span aria-hidden="true">→</span></a>
        <a data-area="journal" href="#journal"><span class="welcome-destination-copy"><strong>观测手记</strong><small>回看自己的照片、观察与感受</small></span><span aria-hidden="true">→</span></a>
      </nav>
      <section class="sky-values-entry" aria-labelledby="welcome-values-title">
        <div><p class="sv-eyebrow">天空为什么与我有关</p><h2 id="welcome-values-title">天空与我们</h2>
          <p>听星空故事，理解思乡、陪伴、祝愿与探索；也可以在今晚的月亮下安静停留，留一句自己的话。</p></div>
        <a class="soft-button" href="#values">开始认识天空的价值 <span aria-hidden="true">→</span></a>
      </section>
      <section id="site-tonight"></section>
    </div>`;

  const find = (selector) => container.querySelector(selector);
  const stage = find(".welcome-stage");
  const skyShot = find(".welcome-sky-shot");
  const modelShot = find(".welcome-model-shot");
  const sceneName = find(".welcome-scene-name");
  const sceneHint = find(".welcome-scene-hint");
  const modelFollow = find(".welcome-model-follow");
  const chapterList = find(".welcome-chapters");
  const transcript = find(".welcome-transcript");
  const play = find(".welcome-play");
  const playLabel = play.lastElementChild;
  const replay = find(".welcome-replay");
  const progress = find(".welcome-progress");
  const status = find(".welcome-status");
  const tourLink = find('[data-area="tour"]');
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let activeIndex = 0;
  let visible = false;
  let fullIntro = false;
  let frame = 0;
  let lastPaint = -Infinity;
  let cityScene;
  let modelScene;
  let modelDetached = false;

  function setModelDetached(detached) {
    modelDetached = detached;
    stage.dataset.manualModel = String(detached);
    modelFollow.hidden = !detached || stage.dataset.scene !== "earth";
    sceneHint.textContent = detached ? "正在自由转动 · 旁白可以继续" : "拖动地球换个角度";
  }

  const player = createVoicePlayer({
    audio,
    onChange: render,
    onEnd({ clip }) {
      if (!visible || !fullIntro || clip !== siteIntro[activeIndex]) return;
      if (activeIndex < siteIntro.length - 1) start(activeIndex + 1);
      else { fullIntro = false; onStartTour(); }
    },
  });

  const productOverview = createProductOverview({
    host: container,
    trigger: find(".welcome-overview-open"),
    onOpen: () => player.pause(),
  });

  const chapterButtons = siteIntro.map(({ title }, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = title;
    button.setAttribute("aria-controls", transcript.id);
    button.addEventListener("click", () => select(index));
    item.append(button);
    chapterList.append(item);
    return button;
  });

  function drawPreview({ clip, currentTime }) {
    if (!visible) return;
    const beat = siteIntro[activeIndex];
    const seconds = clip === beat ? currentTime : 0;
    const opening = beat.area === "tour";
    const returning = beat.area === "learn" && seconds >= returnToSkyAt;
    const earth = beat.area === "learn" && !returning;
    const next = earth ? "earth" : returning ? "tour" : "sky";
    const reduced = reducedMotion.matches;

    if (stage.dataset.scene !== next) {
      const previous = stage.dataset.scene;
      stage.dataset.scene = next;
      skyShot.hidden = earth;
      modelShot.hidden = !earth;
      sceneHint.hidden = !earth;
      if (!earth) setModelDetached(false);
      if (!earth && modelScene) {
        modelScene.dispose();
        modelScene = undefined;
      }
      if (previous && !reduced && (next === "earth" || previous === "earth")) {
        (earth ? modelShot : skyShot).animate([{ opacity: 0.15 }, { opacity: 1 }], {
          duration: 420,
          easing: "ease-out",
        });
      }
    }

    const heading = earth ? "星图学堂 · 地球模型" : returning ? "星空导览 · 北京演示夜空" : "观星台 · 城市星空演示";
    if (sceneName.textContent !== heading) sceneName.textContent = heading;
    if (earth) {
      modelScene ??= createWelcomeModelScene(modelShot);
      modelScene.render(seconds, { reducedMotion: reduced });
    } else {
      cityScene ??= createWelcomeCityScene(skyShot, { city: getCity?.() });
      cityScene.render(seconds, { reducedMotion: reduced, overview: opening, tourOpening: returning });
    }
  }

  function tick(now) {
    frame = 0;
    const snapshot = player.getState();
    if (!visible || snapshot.state !== "playing") return;
    if (now - lastPaint >= 31) {
      lastPaint = now;
      drawPreview(snapshot);
    }
    frame = requestAnimationFrame(tick);
  }

  function render(snapshot) {
    const { state } = snapshot;
    transcript.textContent = siteIntro[activeIndex].narration;
    chapterButtons.forEach((button, index) => {
      if (index === activeIndex) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    play.dataset.state = state;
    playLabel.textContent = playLabels[state] ?? (activeIndex ? "从这里继续介绍" : "听整站介绍");
    play.setAttribute("aria-pressed", String(state === "playing" || state === "loading"));
    progress.textContent = `第 ${activeIndex + 1} / ${siteIntro.length} 段 · 可随时暂停，介绍结束后接入星空导览`;
    replay.hidden = activeIndex === 0 && state === "idle";
    const message = {
      loading: "正在载入语音…",
      error: "语音暂时无法播放，可以重试或阅读讲稿。",
    }[state] ?? "";
    status.hidden = !message;
    status.textContent = message;
    drawPreview(snapshot);
    cancelAnimationFrame(frame);
    frame = visible && state === "playing" ? requestAnimationFrame(tick) : 0;
  }

  function warmClip(index) {
    const clip = siteIntro[index];
    if (clip) narrationSource(clip.id).catch(() => {});
  }

  function start(index) {
    activeIndex = index;
    if (modelDetached) { modelScene?.dispose(); modelScene = undefined; }
    setModelDetached(false);
    // The tour and welcome share a media element so one user gesture can start the whole show.
    delete audio.dataset.chapter;
    player.play(siteIntro[index]);
    warmClip(index + 1);
  }

  function beginIntro(index = 0) {
    fullIntro = true;
    onPrepareTour?.();
    start(index);
  }

  function select(index) {
    if (index === activeIndex) return;
    const { state } = player.getState();
    if (state === "loading" || state === "playing") {
      start(index);
      return;
    }
    activeIndex = index;
    player.stop();
    render(player.getState());
    warmClip(index);
  }

  play.addEventListener("click", () => {
    const { state } = player.getState();
    if (state === "loading" || state === "playing") player.pause();
    else if (state === "paused" || state === "error") player.resume();
    else beginIntro(activeIndex);
  });
  replay.addEventListener("click", () => beginIntro());
  const modelKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "Home"]);
  const exploringModel = (event) => {
    if (stage.dataset.scene !== "earth" || !event.target.closest(".welcome-model-canvas")) return;
    if (event.type === "pointerdown" && event.button === 0 || event.type === "keydown" && modelKeys.has(event.key) ||
      event.type === "wheel" && document.activeElement === event.target) setModelDetached(true);
  };
  for (const input of ["pointerdown", "keydown", "wheel"]) modelShot.addEventListener(input, exploringModel);
  modelFollow.addEventListener("click", () => {
    if (stage.dataset.scene !== "earth") return;
    modelScene?.dispose();
    modelScene = undefined;
    setModelDetached(false);
    drawPreview(player.getState());
    modelShot.querySelector("canvas")?.focus({preventScroll:true});
  });
  tourLink.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    onPrepareTour?.();
    onStartTour();
  });
  reducedMotion.addEventListener("change", () => drawPreview(player.getState()));
  document.addEventListener("visibilitychange", () => {
    if (visible && document.hidden) player.pause();
  });
  window.addEventListener("pagehide", () => { if (visible) player.pause(); });
  render(player.getState());

  return {
    enter() {
      visible = true;
      warmClip(0);
      render(player.getState());
    },
    leave() {
      productOverview.close();
      visible = false;
      activeIndex = 0;
      fullIntro = false;
      setModelDetached(false);
      player.stop();
      cancelAnimationFrame(frame);
      frame = 0;
      cityScene?.dispose();
      modelScene?.dispose();
      cityScene = modelScene = undefined;
      delete stage.dataset.scene;
    },
  };
}
