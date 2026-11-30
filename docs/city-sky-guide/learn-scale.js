import { cosmicFacts, cosmicStops } from "./data/cosmic-scale.js";
import { scaleLessonSteps } from "./data/cosmic-lesson.js";
import { andromedaDirectionCue, cosmicPositionAt, drawCosmicScale } from "./cosmic-scale-view.js";
import { constellationsById, drawConstellationChart } from "./constellation-view.js";
import { narrationSource } from "./narration.js";
import { claimVoice, releaseVoice } from "./voice-controls.js";
import { createScaleOverview } from "./scale-overview.js";
import { createCosmicSpace } from "./cosmic-space.js";

const distances = cosmicStops.map(({ distanceLy }) => Math.log10(distanceLy));
const directionStep = scaleLessonSteps.length - 1;
const sliderMax = 1024;
const marks = distances.map((distance) => Math.round(
  sliderMax * (distance - distances[0]) / (distances.at(-1) - distances[0]),
));

function zoomFor(value) {
  const next = marks.findIndex((mark) => mark > value);
  if (next < 0) return marks.length - 1;
  const before = next - 1;
  return before + (value - marks[before]) / (marks[next] - marks[before]);
}

function sliderFor(zoom) {
  const step = Math.floor(zoom);
  return Math.round(marks[step] + (marks[step + 1] - marks[step] || 0) * (zoom - step));
}

export function renderScaleLesson(container) {
  container.innerHTML = `
    <article class="panel scale-lesson" id="scale-lesson" aria-labelledby="scale-title">
      <header class="scale-header">
        <h2 id="scale-title" tabindex="-1">跟着六步量宇宙</h2>
        <div class="scale-header-actions">
          <a class="soft-button" href="#learn/galaxies">星系发现史</a>
          <button type="button" class="soft-button scale-back">回到总览</button>
          <button type="button" class="soft-button scale-play">听完整讲解</button>
        </div>
      </header>
      <p class="scale-status" role="status"></p>
      <div class="scale-workspace">
        <div class="scale-story">
          <p class="scale-progress" aria-live="polite"></p>
          <h3 class="scale-question"></h3>
          <p class="scale-answer"></p>
          <p class="scale-cue"></p>
        </div>
        <figure class="scale-figure">
          <div class="scale-display-controls" aria-label="图解呈现方式">
            <button type="button" class="soft-button scale-show-flat" aria-pressed="true">平面图解</button>
            <button type="button" class="soft-button scale-show-space" aria-pressed="false">3D 视图</button>
            <button type="button" class="soft-button scale-reset-space" hidden>复位视角</button>
          </div>
          <section class="scale-elements" id="scale-elements" aria-labelledby="scale-elements-title">
            <h4 id="scale-elements-title">先认图里的元素</h4>
            <dl></dl>
          </section>
          <canvas class="scale-canvas" role="img" aria-describedby="scale-elements"></canvas>
          <canvas class="scale-canvas scale-space-canvas" aria-describedby="scale-elements" hidden></canvas>
          <p class="scale-space-hint" hidden>拖动旋转，滚轮或加减键缩放。3D 天体大小和布局为示意，距离见图解与读数。</p>
          <figcaption class="scale-readout"><span></span><strong></strong></figcaption>
        </figure>
        <div class="scale-step-actions" aria-label="尺度步骤">
          <button type="button" class="soft-button scale-prev">上一步</button>
          <button type="button" class="gold-button scale-next"></button>
          <a class="gold-button scale-atlas" href="#learn/constellations/And" hidden>在星图上看仙女座</a>
        </div>
        <section class="scale-compare" aria-label="同一比例下的距离对比" hidden>
          <h4>用同一把尺子量</h4>
          <div class="scale-measure"><span></span><b></b><i aria-hidden="true"></i></div>
          <div class="scale-measure current"><span></span><b></b><i aria-hidden="true"></i></div>
          <p class="scale-comparison-note" hidden></p>
        </section>
      </div>
      <details class="scale-extra">
        <summary>自由拖动或选段</summary>
        <label class="scale-drag" for="scale-range">拖动拉远视野</label>
        <input id="scale-range" type="range" min="0" max="${sliderMax}" step="1" value="0">
        <div class="scale-stops" role="group" aria-label="选择尺度"></div>
      </details>
      <details class="scale-extra">
        <summary>单位和资料</summary>
        <p class="scale-description"></p>
        <a class="scale-source" target="_blank" rel="noreferrer"></a>
        <p class="scale-note"></p>
      </details>
      <audio preload="none"></audio>
    </article>`;
  const find = (selector) => container.querySelector(selector);
  const stage = find("#scale-lesson");
  const canvas = find(".scale-canvas");
  const spaceCanvas = find(".scale-space-canvas");
  const flat = find(".scale-show-flat");
  const spaceButton = find(".scale-show-space");
  const spaceReset = find(".scale-reset-space");
  const spaceHint = find(".scale-space-hint");
  const figure = find(".scale-figure");
  const legend = find(".scale-elements dl");
  const slider = find("#scale-range");
  const readout = find(".scale-readout");
  const progress = find(".scale-progress");
  const question = find(".scale-question");
  const answer = find(".scale-answer");
  const cue = find(".scale-cue");
  const compare = find(".scale-compare");
  const rows = Array.from(compare.querySelectorAll(".scale-measure"));
  const comparisonNote = find(".scale-comparison-note");
  const previous = find(".scale-prev");
  const next = find(".scale-next");
  const description = find(".scale-description");
  const source = find(".scale-source");
  const atlas = find(".scale-atlas");
  const audio = find("audio");
  const play = find(".scale-play");
  const status = find(".scale-status");
  const stops = find(".scale-stops");
  const header = find("#scale-title");
  const voiceOwner = {};
  const overview = createScaleOverview((step) => {
    goTo(step);
    header.focus({ preventScroll: true });
    stage.scrollIntoView({ behavior: "instant" });
  });
  container.prepend(overview.section);
  find(".scale-back").onclick = () => {
    stop();
    resume = false;
    play.textContent = "听完整讲解";
    overview.title.focus({ preventScroll: true });
    overview.section.scrollIntoView({ behavior: "instant" });
  };
  find(".scale-note").textContent = cosmicFacts.unitsNote + " " + cosmicFacts.diagramNote;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let zoom = 0;
  let shown = -1;
  let animation = 0;
  let request = 0;
  let narrating = false;
  let resume = false;
  let space = null;
  let spatial = false;

  const buttons = scaleLessonSteps.map(({ name }, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.onclick = () => goTo(index);
    stops.append(button);
    return button;
  });

  function measure(row, entry, ratio) {
    row.querySelector("span").textContent = entry.metricLabel;
    row.querySelector("b").textContent = entry.distanceLabel;
    row.style.setProperty("--distance", ratio * 100 + "%");
  }

  function showLegend() {
    const items = scaleLessonSteps[shown].elements[spatial ? "spatial" : "flat"];
    legend.replaceChildren(...items.map(({ label, description, color }) => {
      const entry = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      term.style.setProperty("--element-color", color);
      const meaning = document.createElement("dd");
      meaning.textContent = description;
      entry.append(term, meaning);
      return entry;
    }));
  }

  function show(position, showDirection = false) {
    zoom = position;
    const index = Math.round(position);
    const step = showDirection ? directionStep : index;
    slider.value = String(sliderFor(position));
    if (step !== shown) {
      shown = step;
      showLegend();
      const guide = scaleLessonSteps[step];
      const entry = cosmicStops[index];
      figure.toggleAttribute("data-direction", showDirection);
      progress.textContent = "第 " + (step + 1) + " 步，共 " + scaleLessonSteps.length + " 步 · " + guide.name;
      question.textContent = guide.question;
      answer.textContent = guide.answer;
      cue.textContent = guide.cue;
      readout.firstElementChild.textContent = showDirection ? "金边 · 仙女座天区" : entry.metricLabel;
      readout.lastElementChild.textContent = showDirection ? "蓝圈 · M31 的方向" : entry.distanceLabel;
      description.textContent = entry.description;
      source.href = entry.source.url;
      source.textContent = entry.source.label;
      previous.disabled = step === 0;
      atlas.hidden = !showDirection;
      next.hidden = showDirection;
      if (!showDirection) next.textContent = "下一步 · " + scaleLessonSteps[step + 1].destination;
      compare.hidden = step === 0 || showDirection;
      if (!compare.hidden) {
        const before = cosmicStops[index - 1];
        measure(rows[0], before, before.distanceLy / entry.distanceLy);
        measure(rows[1], entry, 1);
        comparisonNote.hidden = !guide.comparison;
        comparisonNote.textContent = guide.comparison || "";
      }
      const caption = entry.metricLabel + " " + entry.distanceLabel;
      slider.setAttribute("aria-valuetext", caption);
      canvas.setAttribute("aria-label", showDirection
        ? "仙女座天区与仙女座星系 M31 的方向"
        : entry.title + "尺度示意，" + caption + "。" + guide.cue);
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === step)));
    }
    if (spatial) space.show(step);
    else if (showDirection) drawConstellationChart(canvas, constellationsById.get("And"));
    else drawCosmicScale(canvas, reduced.matches ? index : position);
  }

  function showSpatial(on) {
    spatial = on;
    canvas.hidden = on;
    spaceCanvas.hidden = !on;
    spaceHint.hidden = !on;
    spaceReset.hidden = !on;
    flat.setAttribute("aria-pressed", String(!on));
    spaceButton.setAttribute("aria-pressed", String(on));
    if (on) space ||= createCosmicSpace(spaceCanvas);
    showLegend();
    show(zoom, shown === directionStep);
  }

  function stop() {
    ++request;
    narrating = false;
    releaseVoice(voiceOwner);
    audio.pause();
    cancelAnimationFrame(animation);
    animation = 0;
    status.textContent = "";
  }

  function pauseSpeech() {
    if (!narrating) return;
    stop();
    resume = true;
    play.textContent = "继续讲解";
  }

  function speechFailed() {
    stop();
    play.textContent = "重试讲解";
    status.textContent = "讲解暂时无法播放。你可以点「下一步」继续。";
  }

  function setManually(position, showDirection = false) {
    stop();
    resume = false;
    play.textContent = "听完整讲解";
    show(position, showDirection);
  }

  function goTo(step) {
    setManually(Math.min(step, cosmicStops.length - 1), step === directionStep);
  }

  function moveOneStep(offset) {
    goTo(shown + offset);
    if (progress.getBoundingClientRect().top < 90)
      progress.scrollIntoView({ behavior: "instant" });
  }

  function tick() {
    show(cosmicPositionAt(audio.currentTime, reduced.matches), audio.currentTime >= andromedaDirectionCue);
    if (!audio.paused) animation = requestAnimationFrame(tick);
  }

  slider.oninput = () => setManually(zoomFor(Number(slider.value)));
  flat.onclick = () => showSpatial(false);
  spaceButton.onclick = () => showSpatial(true);
  spaceReset.onclick = () => space?.reset();
  previous.onclick = () => moveOneStep(-1);
  next.onclick = () => {
    moveOneStep(1);
    if (!atlas.hidden) atlas.focus({ preventScroll: true });
  };
  play.onclick = async () => {
    if (narrating) {
      pauseSpeech();
      return;
    }
    const token = ++request;
    narrating = true;
    play.textContent = "暂停讲解";
    status.textContent = "正在加载讲解…";
    if (!resume && audio.hasAttribute("src") && !audio.error) audio.currentTime = 0;
    claimVoice(voiceOwner, pauseSpeech);
    try {
      const audioUrl = await narrationSource("cosmic-scale");
      if (token !== request) return;
      if (!audio.hasAttribute("src") || audio.error) audio.src = audioUrl;
      await audio.play();
      if (token !== request) return;
      status.textContent = "";
      tick();
    } catch {
      if (token === request) speechFailed();
    }
  };
  audio.onended = () => {
    if (!narrating || !audio.ended) return;
    stop();
    resume = false;
    play.textContent = "重听讲解";
    show(cosmicStops.length - 1, true);
  };
  audio.onerror = () => {
    if (narrating && audio.error) speechFailed();
  };

  show(0);
  const resize = new ResizeObserver(() => show(zoom, shown === directionStep));
  resize.observe(canvas);
  return {
    stage: overview.section,
    objects: overview.objects,
    objectGuide: overview.objectGuide,
    dispose() {
      stop();
      resize.disconnect();
      space?.dispose();
      overview.dispose();
    },
  };
}
