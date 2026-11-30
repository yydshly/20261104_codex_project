import { cities } from "./data/cities.js";
import { qixiStoryArchive } from "./data/qixi-story-archive.js";
import { qixiStoryGuide } from "./data/qixi-story-tale.js";
import { starStories } from "./data/star-stories.js";
import { setupLook } from "./look-controls.js";
import { clamp, radians, world, wrap } from "./perspective.js";
import { createQixiSpace, qixiStars } from "./qixi-space.js";
import { createBackdrop } from "./sky-backdrop.js";
import { direction, formatHour, instant, makeSky, starAt } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createVoicePlayer } from "./voice-controls.js";

export const qixiStoryRoute = "learn/stories/qixi";
const beijing = cities.find(({ id }) => id === "beijing");
const example = { city: beijing, day: "2026-08-19", minutes: 1260 };
const [vega, altair, deneb] = qixiStars;
const { cues, beats } = qixiStoryGuide;
const steps = [
  { id: "vega", label: "抬头找织女星", note: "这晚织女星接近头顶，先从最亮的一个角找起。" },
  { id: "triangle", label: "认夏季大三角", note: "三颗亮星各在一个星座里。连线帮助我们记住地球上看到的形状。" },
  { id: "poem", label: "听七夕故事", note: "从古诗里查找织女和牵牛的名字，再读后来流传的鹊桥故事。" },
  { id: "rays", label: "拉远看距离", note: "看星光来的方向，也看每颗星离地球有多远。可以切到真实比例对照。" },
  { id: "rotate", label: "转一转星空", note: "换个视角看三颗星，再回到地球，比较同一组星从不同位置看是什么形状。" },
  { id: "finish", label: "找我这座城的星", note: "先在选定的城市和时刻定位亮星。银河淡到看不见时，也能用三颗星辨方向。" },
];
const distanceSources = [
  { label: "NASA · 夏季大三角和近处两颗星的距离", url: "https://science.nasa.gov/image-article/apod-2015-june-27-stars-of-a-summer-triangle/" },
  { label: "SIMBAD · 织女星视差", url: "https://simbad.u-strasbg.fr/simbad/sim-id?Ident=Vega" },
  { label: "SIMBAD · 牛郎星视差", url: "https://simbad.u-strasbg.fr/simbad/sim-id?Ident=Altair" },
  { label: "Nurmakhametova 等（2026）· 天津四约 622 秒差距", url: "https://www.mdpi.com/2075-4434/14/5/87" },
  { label: "Schiller 与 Przybilla · 天津四的距离估计", url: "https://arxiv.org/pdf/0712.0040#page=3" },
  { label: "Chesneau 等 · 天津四的不同距离估计", url: "https://doi.org/10.1051/0004-6361/201014509" },
  { label: "香港天文台 · 2026 年公历与农历对照", url: "https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2026.pdf" },
];
const sourceLink = (url, label) => `<a href="${url}" target="_blank" rel="noreferrer">${label} ↗</a>`;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const folioCues = { names: beats[5].start, poem: beats[6].start, bridge: beats[7].start };
const bridgeSource = "https://ctext.org/wiki.pl?chapter=299878&if=gb";

function skyline(sky) {
  const center = qixiStars.map(({ id }) => sky.byId.get(id)).map(({ az, alt }) => world(az, alt))
    .reduce((sum, p) => sum.map((n, i) => n + p[i]), [0, 0, 0]);
  const [x, y, z] = center;
  return { az: wrap(Math.atan2(x, y) / radians), alt: Math.atan2(z, Math.hypot(x, y)) / radians, fov: 60 };
}

function findBand(sky, view) {
  const axis = world(view.az, view.alt);
  let closest = 0;
  let score = -Infinity;
  sky.band.forEach(({ az, alt }, index) => {
    const point = world(az, alt);
    const fit = point.reduce((sum, n, i) => sum + n * axis[i], 0);
    if (fit > score) { score = fit; closest = index; }
  });
  return [Math.max(0, closest - 11), Math.min(sky.band.length - 1, closest + 11)];
}

function archiveFigure(asset, marks = false) {
  return `<figure class="qixi-archive">
    <div class="qixi-scan"><img src="./assets/${asset.file}" width="${asset.width}" height="${asset.height}" alt="${asset.alt}">
      ${marks ? (asset.boxes ?? []).map(({ x, y, width, height }) => `<span aria-hidden="true" style="left:${x * 100}%;top:${y * 100}%;width:${width * 100}%;height:${height * 100}%"></span>`).join("") : ""}
    </div>
    <figcaption>${sourceLink(asset.source, asset.label)} · ${asset.credit}</figcaption>
  </figure>`;
}

export function renderQixiStory(host, { observation, onLocate }) {
  const sky = makeSky(instant(example.day, example.minutes), example.city);
  const reference = skyline(sky);
  const band = findBand(sky, reference);
  const t = instant(observation.day, observation.minutes);
  const localStars = qixiStars.map((star) => ({ ...star, ...starAt(star.id, t, observation.city) }));
  const localClock = `${observation.city.name} · ${observation.day} ${formatHour(observation.minutes)}（北京时间）`;
  const culturalSources = starStories.summer.sources;
  const [daDong, ancientPoem, qixi] = culturalSources;
  const archive = qixiStoryArchive;
  host.innerHTML = `
    <section class="qixi-story story-guide" aria-labelledby="qixi-title">
      <header>
        <nav class="story-guide-links" aria-label="星空故事入口">
          <a class="galaxy-back" href="#learn/stories/summer">← 七夕故事与资料</a>
          <a class="galaxy-back" href="#learn/stories/world">世界星空故事 →</a>
        </nav>
        <h2 id="qixi-title">${qixiStoryGuide.title}</h2>
      </header>
      <nav class="story-chapters" aria-label="导览章节">
        ${steps.map(({ id, label }) => `<button class="soft-button" type="button" data-qixi-step="${id}" aria-current="${id === "vega"}">${label}</button>`).join("")}
      </nav>
      <div class="actions qixi-voice">
        <button class="gold-button qixi-play" type="button">开始讲解</button>
        <progress max="${cues.end}" value="0" aria-label="讲解进度"></progress>
        <p class="fine qixi-status" role="status"></p>
      </div>
      <div class="qixi-stage">
        <figure class="qixi-main">
          <div class="qixi-field">
            <div class="qixi-sky-viewport">
              <canvas aria-hidden="true"></canvas>
              <canvas class="qixi-sky" tabindex="0" aria-label="可拖动的北京夏夜星图，也可用方向键环视"></canvas>
            </div>
            <canvas class="qixi-space" tabindex="0" aria-label="三颗星的立体位置，可拖动或用方向键旋转" hidden></canvas>
            <span class="qixi-view-kind"></span>
          </div>
          <figcaption class="qixi-context"></figcaption>
        </figure>
        <article class="panel qixi-poem" hidden>
          <nav class="qixi-folios" aria-label="七夕的三段故事资料">
            <button class="soft-button" type="button" data-qixi-read="names">《大东》</button>
            <button class="soft-button" type="button" data-qixi-read="poem">古诗原页</button>
            <button class="soft-button" type="button" data-qixi-read="bridge">鹊桥传说</button>
          </nav>
          <section data-qixi-folio="names">
            <h3>诗里先有星名</h3>
            <blockquote>跂彼织女，终日七襄。……睆彼牵牛，不以服箱。</blockquote>
            <p>《诗经·大东》已经用织女和牵牛来称呼夜空中的星。</p>
            <p>${sourceLink(daDong.url, daDong.label)}</p>
          </section>
          <section data-qixi-folio="poem" hidden>
            <h3>一河相隔</h3>
            <blockquote>盈盈一水间，脉脉不得语。</blockquote>
            ${archiveFigure(archive, true)}
            <p class="fine">${archive.note}</p>
            <p>${sourceLink(ancientPoem.url, ancientPoem.label)}</p>
          </section>
          <section data-qixi-folio="bridge" hidden>
            <h3>鹊桥相会</h3>
            <p>七夕传说把两颗亮星想象成隔河相望的人。流传的版本里，喜鹊在七月初七为他们搭桥。</p>
            ${archive.art ? archiveFigure(archive.art) : ""}
            <p>${sourceLink(bridgeSource, "《岁华纪丽》所引鹊桥故事")} · ${sourceLink(qixi.url, qixi.label)}</p>
          </section>
        </article>
      </div>
      <section class="qixi-spatial-controls" aria-label="三维视图控制" hidden>
        <div class="actions qixi-space-actions">
          <button class="soft-button" type="button" data-qixi-view="earth">回到地球视角</button>
          <button class="soft-button" type="button" data-qixi-view="side">从侧面看</button>
          <button class="soft-button qixi-rays" type="button" aria-pressed="false">显示地球视线</button>
          <label>距离比例 <select class="qixi-scale">
            <option value="compressed">压缩距离</option><option value="linear">真实比例</option><option value="nearby">只看牛郎织女（真实比例）</option>
          </select></label>
        </div>
        <ul class="qixi-distance-cards" aria-label="三颗星离地球的距离">
          ${qixiStars.map(({ id, name, display, color }) => `<li data-qixi-distance="${id}" style="--star-color:${color}"><strong>${name}</strong><span>${display}${id === deneb.id ? "（估计）" : ""}</span></li>`).join("")}
        </ul>
        <p class="fine qixi-scale-note"></p>
      </section>
      <p class="qixi-note"></p>
      <p class="qixi-caption"></p>
      <section class="panel qixi-local" hidden>
        <h3>${localClock}</h3>
        <p class="fine">以下为几何星位。天色、月光、城市灯光和遮挡会影响实际能见度。</p>
        <ul class="qixi-local-stars">${localStars.map(({ id, name, az, alt }) => `<li>
          ${alt < 0 ? `<span>${name} · 地平线以下</span>` : `<a class="soft-button" href="#sky" data-qixi-local="${id}">${name} · ${direction(az)} ${Math.round(az) % 360}° · 仰角 ${alt.toFixed(1)}° ↗</a>`}
        </li>`).join("")}</ul>
        <a class="gold-button qixi-example" href="#sky">用七夕北京示例找三颗星</a>
        <a class="soft-button" href="#learn/stories/japanese-tanabata">读日本七夕的故事 →</a>
      </section>
      <details class="qixi-sources">
        <summary>讲稿、诗文与星表资料</summary>
        <p>${qixiStoryGuide.narration}</p>
        <p>模型采用 2026 年研究对天津四的距离估计 622 ± 20 秒差距，约 2030 光年。较早的研究也有约 2600 光年的估计。牛郎星和织女星的距离根据视差估算，光年尺度下用太阳系附近作为地球的起点。</p>
        <p>${archive.note ?? ""} ${sourceLink(archive.licenseUrl, archive.license)}</p>
        ${archive.art ? `<p>${archive.art.credit} · ${sourceLink(archive.art.licenseUrl, archive.art.license)}</p>` : ""}
        <ul>${[...culturalSources, ...distanceSources].map(({ url, label }) => `<li>${sourceLink(url, label)}</li>`).join("")}</ul>
      </details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const story = find(".qixi-story");
  const viewport = find(".qixi-sky-viewport");
  const canvas = find(".qixi-sky");
  const spaceCanvas = find(".qixi-space");
  const reader = find(".qixi-poem");
  const panels = [...reader.querySelectorAll("[data-qixi-folio]")];
  const folios = [...reader.querySelectorAll("[data-qixi-read]")];
  const spaceControls = find(".qixi-spatial-controls");
  const local = find(".qixi-local");
  const summary = find(".qixi-context");
  const viewKind = find(".qixi-view-kind");
  const note = find(".qixi-note");
  const caption = find(".qixi-caption");
  const progress = find("progress");
  const status = find(".qixi-status");
  const play = find(".qixi-play");
  const raysButton = find(".qixi-rays");
  const scale = find(".qixi-scale");
  const scaleNote = find(".qixi-scale-note");
  const distanceCards = [...host.querySelectorAll("[data-qixi-distance]")];
  const buttons = [...host.querySelectorAll("[data-qixi-step]")];
  const audio = new Audio();
  const player = createVoicePlayer({ audio, onChange: renderPlayback });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const view = { ...reference };
  const backdrop = createBackdrop(viewport.firstElementChild, paintSky);
  const skyLook = setupLook(canvas, view, paintSky, () => {}, () => {}, () => {
    ownSky = true;
    pauseForInteraction();
  });
  const space = createQixiSpace(spaceCanvas, sky, reference, () => {
    ownSpace = true;
    setViewKind("空间视角");
    pauseForInteraction();
  });
  const resize = new ResizeObserver(paintSky);
  resize.observe(canvas);
  let animation = 0;
  let lastRender = 0;
  let chosenTime = null;
  let stage;
  let activeFolio;
  let ownSky = false;
  let ownSpace = false;
  let showRays = false;
  let layers = {};
  let focused = vega.id;

  function setViewKind(text) { if (viewKind.textContent !== text) viewKind.textContent = text; }

  function paintSky() {
    if (viewport.hidden || !canvas.isConnected) return;
    drawSky(canvas, sky, focused, layers, view, backdrop);
  }

  function setRays(show) {
    if (showRays === show) return;
    showRays = show;
    raysButton.textContent = show ? "隐藏地球视线" : "显示地球视线";
    raysButton.setAttribute("aria-pressed", String(show));
    space.set({ showRays: show });
  }

  function renderScale() {
    const mode = scale.value;
    const all = {
      compressed: "为了同屏看清，距离按对数压缩。星星的方向和牌上的距离来自真实观测。",
      linear: "等比例显示。牛郎星和织女星挨在地球附近，天津四的真实距离仍有不同估计。",
      nearby: `用两颗星的坐标和视差换算，它们彼此约 ${space.nearby.toFixed(1)} 光年。这里放大太阳系附近，天津四在视野之外。`,
    };
    if (scaleNote.textContent !== all[mode]) scaleNote.textContent = all[mode];
    space.set({ mode });
  }

  function drawSkyStage(seconds, fixed) {
    if (!ownSky) {
      const turn = stage === "vega" && !fixed && !reduced.matches ? smooth(seconds / 4.1) : 1;
      Object.assign(view, reference, { alt: reference.alt - (1 - turn) * 33, fov: reference.fov + (1 - turn) * 15 });
    }
    const early = seconds < beats[2].start;
    const three = seconds >= beats[3].start;
    focused = stage === "finish" || seconds >= beats[4].start ? null : three ? deneb.id : early ? vega.id : altair.id;
    layers = {
      terrain: true, names: false, labels: stage === "finish" || three ? qixiStars.map(({ id }) => id) : early ? [vega.id] : [vega.id, altair.id],
      patterns: three ? ["summer"] : [],
      patternProgress: stage === "finish" || fixed || reduced.matches ? 1 : smooth((seconds - beats[3].start) / 2.6),
      bandSegment: band, bandGlow: seconds >= beats[4].start ? 0.8 : 0,
      focusPulse: focused ? 0.55 : 0,
    };
    setViewKind(seconds >= beats[4].start && stage !== "finish" ? "银河光带 · 地球视角" : "地球视角");
    paintSky();
  }

  function drawSpaceStage(seconds, immediate) {
    const fixed = immediate || reduced.matches;
    const inRays = stage === "rays";
    const returnStart = beats[12].start + 2.4;
    const pull = inRays ? (fixed ? 1 : smooth((seconds - cues.rays) / 4.9))
      : seconds >= returnStart ? (fixed ? 0 : 1 - smooth((seconds - returnStart) / 3.2)) : 1;
    const turn = inRays ? (fixed ? 1 : smooth((seconds - cues.rays - 0.7) / 5.5))
      : seconds >= returnStart ? pull : 1;
    const subject = !inRays ? null : seconds >= beats[10].start ? deneb.id
      : seconds >= beats[9].start ? altair.id : vega.id;
    const fade = inRays && !ownSpace && !fixed ? smooth((seconds - cues.rays) / 0.9) : 1;
    spaceCanvas.style.opacity = fade;
    viewport.hidden = fade >= 1;
    for (const card of distanceCards) card.classList.toggle("qixi-distance-selected", Number(card.dataset.qixiDistance) === subject);
    if (!ownSpace) {
      setRays(seconds < beats[11].start || seconds >= beats[12].start);
      setViewKind(pull < 0.1 ? "地球视角 · 三颗星的投影" : "空间视角 · 地球与三颗星");
      space.set({ pose: { pull, turn }, focus: subject });
    }
  }

  function drawScene(seconds, immediate = false) {
    const step = steps.findLast(({ id }) => seconds >= cues[id]) ?? steps[0];
    const inSpace = step.id === "rays" || step.id === "rotate";
    if (stage !== step.id) {
      const alreadyInSpace = stage === "rays" || stage === "rotate";
      stage = step.id;
      if (story.dataset.step !== stage) story.dataset.step = stage;
      viewport.hidden = inSpace;
      canvas.tabIndex = inSpace ? -1 : 0;
      spaceControls.hidden = !inSpace;
      spaceCanvas.hidden = !inSpace;
      reader.hidden = stage !== "poem";
      local.hidden = stage !== "finish";
      note.textContent = step.note;
      summary.textContent = inSpace ? "按观测方向和距离建立的 3D 模型。光点大小仅用于辨认。"
        : `北京 · ${example.day} ${formatHour(example.minutes)}（北京时间） · 七夕示例`;
      buttons.forEach((b) => b.setAttribute("aria-current", String(b.dataset.qixiStep === stage)));
      if (inSpace && !alreadyInSpace) {
        ownSpace = false;
        scale.value = "compressed";
        space.set({ reset: true });
        renderScale();
      } else if (!inSpace) {
        ownSky = false;
        skyLook.stop();
      }
    }
    if (stage === "poem") {
      const folio = seconds >= folioCues.bridge ? "bridge" : seconds >= folioCues.poem ? "poem" : "names";
      if (folio !== activeFolio) {
        activeFolio = folio;
        for (const panel of panels) panel.hidden = panel.dataset.qixiFolio !== folio;
        for (const button of folios) button.setAttribute("aria-current", String(button.dataset.qixiRead === folio));
      }
    }
    const text = beats.findLast(({ start }) => seconds >= start)?.text ?? "";
    if (caption.textContent !== text) caption.textContent = text;
    progress.value = seconds;
    if (inSpace) drawSpaceStage(seconds, immediate);
    else drawSkyStage(seconds, immediate);
  }

  function pauseForInteraction() {
    if (["loading", "playing"].includes(player.getState().state)) {
      player.pause();
      status.textContent = "已暂停。操作完可以继续听。";
    }
  }

  function tick(now) {
    if (now - lastRender >= 34) {
      drawScene(audio.currentTime);
      lastRender = now;
    }
    if (player.getState().state === "playing") animation = requestAnimationFrame(tick);
  }

  function renderPlayback(snapshot) {
    cancelAnimationFrame(animation);
    if (snapshot.state === "playing" && chosenTime !== null) {
      audio.currentTime = chosenTime;
      chosenTime = null;
    }
    const labels = { loading: "暂停讲解", playing: "暂停讲解", paused: "继续讲解", error: "重试语音", ended: "重看讲解" };
    play.textContent = labels[snapshot.state] ?? "开始讲解";
    status.textContent = snapshot.state === "error" ? "语音暂时无法播放。仍可切换章节，阅读讲稿。" : snapshot.state === "ended" ? "讲解已完成，可以带着星名去观星台。" : "";
    drawScene(chosenTime ?? audio.currentTime, chosenTime !== null);
    if (snapshot.state === "playing") animation = requestAnimationFrame(tick);
  }

  function start() {
    chosenTime = null;
    stage = null;
    ownSky = ownSpace = false;
    player.play(qixiStoryGuide);
  }
  play.onclick = () => {
    const { state } = player.getState();
    if (state === "loading" || state === "playing") player.pause();
    else if (chosenTime !== null) player.play(qixiStoryGuide);
    else if (state === "paused" || state === "error") player.resume();
    else start();
  };
  for (const button of buttons) button.onclick = () => {
    pauseForInteraction();
    stage = null;
    chosenTime = cues[button.dataset.qixiStep];
    drawScene(chosenTime, true);
    play.textContent = chosenTime ? "从这里讲解" : "开始讲解";
    status.textContent = "";
  };
  for (const button of folios) button.onclick = () => {
    pauseForInteraction();
    chosenTime = folioCues[button.dataset.qixiRead];
    drawScene(chosenTime, true);
    play.textContent = "从这里讲解";
    status.textContent = "";
  };
  for (const button of host.querySelectorAll("[data-qixi-view]")) button.onclick = () => {
    ownSpace = true;
    pauseForInteraction();
    const earth = button.dataset.qixiView === "earth";
    if (earth && scale.value === "nearby") {
      scale.value = "linear";
      renderScale();
    }
    setViewKind(earth ? "地球视角 · 三颗星的投影" : "空间视角 · 地球与三颗星");
    space.set({ pose: { pull: Number(!earth), turn: Number(!earth) }, reset: true });
  };
  raysButton.onclick = () => { ownSpace = true; pauseForInteraction(); setRays(!showRays); };
  scale.onchange = () => {
    ownSpace = true;
    pauseForInteraction();
    renderScale();
    setViewKind("空间视角 · 地球与三颗星");
    space.set({ pose: { pull: 1, turn: 1 }, reset: true });
  };
  for (const a of host.querySelectorAll("[data-qixi-local], .qixi-example")) a.onclick = (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const target = Number(a.dataset.qixiLocal);
    onLocate(target ? observation : example, target || vega.id, target ? null : reference);
  };

  drawScene(0, true);
  return { start, dispose() {
    player.dispose();
    cancelAnimationFrame(animation);
    resize.disconnect();
    skyLook.stop();
    space.dispose();
  } };
}
