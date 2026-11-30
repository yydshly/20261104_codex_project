import { galaxyCases, galaxyCaseFor, galaxyRecordImage } from "./data/galaxy-cases.js";
import { galaxyPrelude, galaxyTour } from "./data/galaxy-tour.js";
import { createGalaxyDistanceOpening } from "./galaxy-distance-opening.js";
import { createGalaxyDistanceScene, galaxyDistanceText } from "./galaxy-distance-scene.js";
import { createMilkyEvidence } from "./galaxy-milky-evidence.js";
import { createMilkyParallax } from "./galaxy-milky-parallax.js";
import { createS2Orbit, s2Scale } from "./galaxy-s2-orbit.js";
import { createS2Spectrum } from "./galaxy-s2-spectrum.js";
import { createGalaxyTypeScene } from "./galaxy-type-scene.js";
import { narrationSource } from "./narration.js";
import { createObjectStage } from "./object-stage.js";
import { clamp } from "./perspective.js";
import { createVoicePlayer } from "./voice-controls.js";

const discoveryStops = galaxyTour.map((clip, caseIndex) => {
  const item = galaxyCaseFor(clip.caseId);
  const record = item.records.find(({ id }) => id === clip.evidence);
  return { clip, item, record, caseIndex, image: galaxyRecordImage(record) };
});
const stops = [
  { clip: galaxyPrelude[0], view: "types", name: "对照形状", description: "可一起转动四种星系" },
  { clip: galaxyPrelude[1], view: "comparison", name: "比较距离", description: "从太阳系拉远到 M87" },
  ...discoveryStops,
];
const typeNotes = {
  spiral: "旋涡星系 · 从正面找旋臂，从侧面看薄星盘",
  elliptical: "椭圆星系 · 换个角度看鼓起来的星光",
  lenticular: "透镜星系 · 扁平星盘和中央隆起",
  irregular: "不规则星系 · 亮区分散，轮廓不对称",
};
const rangeCueKeys = ["milkyWay", "andromeda", "m51", "m87"];
const typeCueKeys = Object.keys(typeNotes);
const turnByCase = {
  andromeda: [0.65, -0.72], m51: [0.42, -0.64], m87: [0.69, -0.19],
};
const maserPaper = "https://arxiv.org/html/1910.03357";
const s2DistancePaper = "https://www.aanda.org/articles/aa/full_html/2019/05/aa35656-19/aa35656-19.html";
const s2Data = "https://authors.library.caltech.edu/records/sgk8r-c8d85#files";
const shapleyPaper = "https://adsabs.harvard.edu/pdf/1918ApJ....48..154S#page=18";
const milkyScenes = {
  band: { label: "从地球看银河", note: "盖亚全天观测 · 沿银盘方向，远近星光叠成一条光带。" },
  disk: { label: "拉远看银盘", note: "3D 结构示意 · 换到银盘侧面看，它比正面看起来薄得多。" },
  parallax: {
    label: "换个位置量距离", note: "从地球轨道相对两侧看同一颗近星，比较它相对背景星的位置。",
    sources: [["视差测距原理", "https://www.nrao.edu/pr/2013/localarm/"]],
  },
  points: {
    label: "把实测点放进星图", note: "199 个位于恒星形成区的射电信号源。每个点的位置按论文中的视差观测换算。",
    sources: [["原始观测数据", `${maserPaper}#A2.T1`]],
  },
  arms: {
    label: "从测量点到旋臂", note: "曲线依据观测拟合。远侧的实测点较少，旋臂走向仍有不确定性。",
    sources: [["旋臂拟合参数", `${maserPaper}#A2.T2`], ["论文中的实测点图", `${maserPaper}v1/Reid_fig1.png`]],
  },
  shapley: {
    label: "1918 年 · 沙普利的星团图", note: "原论文图 4。黑点和空心圆表示星团，十字标出太阳。星团分布的中心偏向右侧。",
    sources: [["1918 年论文图 4", shapleyPaper]],
  },
  s2: {
    label: "第一步 · 量天空里的角度", note: "从地球看，蓝点是每次观测记下的星位。",
    sources: [["S2 实测星位", s2Data]],
  },
  "s2-spectrum": {
    cue: "s2Spectrum", label: "第二步 · 用光谱量速度",
    note: "参考谱线的位置已知。比较它向长波或短波偏了多少，就能测出沿视线的速度。",
    sources: [["光谱速度观测", s2Data], ["论文的实际光谱图", "https://arxiv.org/html/1907.10731v1/fig1.png"]],
  },
  "s2-scale": {
    cue: "s2Physical", label: "第三步 · 对上轨道的大小",
    note: "多晚的速度、星位和观测时间一起拟合。轨道的倾斜也会影响我们测到的速度分量。",
    sources: [["拟合的角尺度与银心距离", s2DistancePaper]],
  },
  "s2-result": {
    cue: "s2Unit", label: "用同一个半长轴算距离",
    note: "把轨道真实半长轴和它对应的角尺度代入小角度关系。",
    sources: [["GRAVITY 银心测距论文", s2DistancePaper]],
  },
  solar: {
    label: "太阳在银河系的哪里", note: "太阳在本地臂，也叫猎户臂，位于人马臂和英仙臂之间。",
    sources: [["太阳和旋臂的位置", "https://science.nasa.gov/asset/webb/milky-way-and-our-location/"]],
  },
};
const milkyPhases = Object.keys(milkyScenes);
const milkyOpening = ["band", "disk", "parallax"];
const s2Phases = ["s2", "s2-spectrum", "s2-scale", "s2-result"];
const shortLength = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const s2PhysicalAu = shortLength.format(s2Scale.physicalAu);
const s2AngularSeconds = (s2Scale.angularMas / 1000).toFixed(6);
const s2DistancePc = shortLength.format(s2Scale.distancePc);
const lightYearsPerParsec = 3.26;
const s2DistanceLy = shortLength.format(Math.round(s2Scale.distancePc * lightYearsPerParsec));
const betweenCues = (now, start, end) => clamp((now - start) / (end - start), 0, 1);

function distanceLabel(item) {
  return `${item.id === "milky-way" ? "太阳系到银心" : "距地球"}约 ${galaxyDistanceText(item.distanceLy)}`;
}

export function warmGalaxyJourney() {
  narrationSource(stops[0].clip.id).catch(() => {});
}

export function renderGalaxyJourney(host) {
  host.innerHTML = `
    <section class="galaxy-journey" aria-labelledby="galaxy-journey-title">
      <header class="galaxy-journey-head">
        <div><a href="#learn/galaxies">← 星系总览</a><h2 id="galaxy-journey-title" tabindex="-1">认识星系，一路拉远</h2></div>
        <p class="galaxy-journey-distance"></p>
      </header>
      <figure class="galaxy-journey-figure">
        <div class="galaxy-journey-stage" data-scene="types">
          <canvas id="galaxy-journey-types-canvas"></canvas>
          <canvas id="galaxy-distance-opening" role="img" hidden></canvas>
          <canvas id="galaxy-journey-space" hidden></canvas>
          <div class="galaxy-distance-measurement" hidden>
            <span><small>起点</small><strong class="galaxy-distance-from"></strong></span>
            <span class="galaxy-distance-arrow" aria-hidden="true">→</span>
            <span><small>终点</small><strong class="galaxy-distance-to"></strong></span>
            <strong class="galaxy-distance-value"></strong>
          </div>
          <img class="galaxy-journey-photo" hidden>
          <canvas id="galaxy-journey-model" role="img" tabindex="0" hidden></canvas>
          <canvas id="galaxy-milky-parallax" role="img" hidden></canvas>
          <canvas id="galaxy-milky-evidence" role="img" hidden></canvas>
          <canvas id="galaxy-s2-orbit" role="img" hidden></canvas>
          <div class="galaxy-s2-spectrum" hidden></div>
          <div class="galaxy-shapley" hidden>
            <div class="galaxy-shapley-paper">
              <img src="./assets/shapley-1918-star-clusters.webp" width="973" height="727" alt="沙普利 1918 年论文图 4 的局部。太阳用零刻度处的十字表示，球状星团的黑点和空心圆主要分布在它右侧。">
              <span class="galaxy-shapley-sun" aria-hidden="true" hidden><span>太阳</span></span>
              <span class="galaxy-shapley-direction" aria-hidden="true" hidden><span>朝星团分布中心</span></span>
            </div>
          </div>
          <span class="galaxy-journey-shot"></span>
        </div>
        <figcaption class="galaxy-journey-caption">
          <span></span> <a hidden target="_blank" rel="noreferrer">原图 ↗</a> <a hidden target="_blank" rel="noreferrer"></a>
          <button type="button" class="soft-button galaxy-journey-restore" hidden>回到讲解视角</button>
        </figcaption>
      </figure>
      <p class="galaxy-journey-beat" hidden></p>
      <div class="galaxy-journey-controls">
        <button type="button" class="gold-button galaxy-journey-play"></button>
        <button type="button" class="soft-button galaxy-journey-restart" hidden>从头开始</button>
        <progress class="galaxy-journey-progress" max="${stops.length}" value="0" aria-label="全程播放进度"></progress>
        <p class="galaxy-journey-status" role="status"></p>
      </div>
      <aside class="galaxy-s2-calculation" aria-label="太阳系到银心的距离换算" hidden>
        <dl class="galaxy-s2-measures">
          <div><dt>空间里的半长轴</dt><dd>${s2PhysicalAu} <small>天文单位</small></dd></div>
          <div><dt>计入倾角的半长轴角度</dt><dd>${s2AngularSeconds} <small>角秒</small></dd></div>
        </dl>
        <div class="galaxy-s2-equation" hidden>
          <p>在 1 秒差距处，1 天文单位张开的角度约为 1 角秒。</p>
          <p class="galaxy-s2-distance-result" hidden>
            <span>${s2PhysicalAu} ÷ ${s2AngularSeconds} ≈ <strong>${s2DistancePc} 秒差距</strong></span>
            <span>${s2DistancePc} × ${lightYearsPerParsec} ≈ <strong>${s2DistanceLy} 光年</strong> <small>约 2.66 万光年</small></span>
          </p>
        </div>
      </aside>
      <ol class="galaxy-journey-stops" aria-label="两幕总览与四个发现案例"></ol>
      <article class="galaxy-journey-evidence" aria-labelledby="galaxy-journey-evidence-title" hidden>
        <p class="galaxy-journey-source-person"></p>
        <h3 id="galaxy-journey-evidence-title"></h3>
        <p class="galaxy-journey-inference"></p>
        <a class="galaxy-journey-evidence-link" target="_blank" rel="noreferrer"></a>
        <a class="galaxy-journey-case-link">查看本案例的全部记录 →</a>
      </article>
      <details class="galaxy-journey-transcript"><summary>查看本幕讲稿</summary><p></p></details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const stage = find(".galaxy-journey-stage");
  const typeCanvas = find("#galaxy-journey-types-canvas");
  const space = find("#galaxy-journey-space");
  const comparisonCanvas = find("#galaxy-distance-opening");
  const measurement = find(".galaxy-distance-measurement");
  const measureFrom = find(".galaxy-distance-from");
  const measureTo = find(".galaxy-distance-to");
  const measureValue = find(".galaxy-distance-value");
  const image = find(".galaxy-journey-photo");
  const modelCanvas = find("#galaxy-journey-model");
  const milkyCanvas = find("#galaxy-milky-parallax");
  const evidenceCanvas = find("#galaxy-milky-evidence");
  const s2Canvas = find("#galaxy-s2-orbit");
  const spectrumHost = find(".galaxy-s2-spectrum");
  const s2Calculation = find(".galaxy-s2-calculation");
  const s2Equation = find(".galaxy-s2-equation");
  const s2DistanceResult = find(".galaxy-s2-distance-result");
  const shapley = find(".galaxy-shapley");
  const shapleySun = find(".galaxy-shapley-sun");
  const shapleyDirection = find(".galaxy-shapley-direction");
  const shot = find(".galaxy-journey-shot");
  const beat = find(".galaxy-journey-beat");
  const caption = find(".galaxy-journey-caption");
  const [captionText, original, license, restoreView] = caption.children;
  const play = find(".galaxy-journey-play");
  const restart = find(".galaxy-journey-restart");
  const progress = find(".galaxy-journey-progress");
  const status = find(".galaxy-journey-status");
  const chapterList = find(".galaxy-journey-stops");
  const evidenceCard = find(".galaxy-journey-evidence");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const typeScene = createGalaxyTypeScene(typeCanvas);
  restoreView.onclick = () => {
    if (stage.dataset.scene === "types") typeScene.reset();
    else s2Orbit?.resetView();
  };
  const distanceScene = createGalaxyDistanceScene(space, galaxyCases);
  let comparisonOpening;
  let shownRange;
  let modelStage;
  let milkyParallax;
  let milkyEvidence;
  let s2Orbit;
  let s2Spectrum;
  let exploration;
  let index = 0;
  let visual;
  let angle = 0;
  let manualModel = false;
  let complete = false;
  let frame = 0;
  let lastFrame = -Infinity;

  const player = createVoicePlayer({
    onChange(snapshot) {
      render(snapshot);
      cancelAnimationFrame(frame);
      frame = snapshot.state === "playing" ? requestAnimationFrame(tick) : 0;
    },
    onEnd() {
      if (index + 1 < stops.length) start(index + 1);
      else {
        complete = true;
        render(player.getState());
      }
    },
  });

  const buttons = stops.map(({ item, name, description }, step) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    const title = document.createElement("strong");
    const label = document.createElement("small");
    title.textContent = item?.title ?? name;
    label.textContent = item ? distanceLabel(item) : description;
    button.append(title, label);
    button.onclick = () => {
      if (step === index) return;
      start(step);
      stage.scrollIntoView({ block: "nearest", behavior: "instant" });
    };
    li.append(button);
    chapterList.append(li);
    return button;
  });

  function show(phase, stop) {
    const key = `${index}/${phase}`;
    if (visual === key) return;
    visual = key;
    if (stage.dataset.scene === "parallax" && phase !== "parallax") {
      milkyParallax?.render(null, 0);
      if (exploration === "parallax") exploration = undefined;
    }
    const useS2 = s2Phases.includes(phase);
    if (!useS2 && s2Phases.includes(stage.dataset.scene)) {
      s2Orbit?.render(null, 0);
      if (exploration === "s2") exploration = undefined;
    }
    stage.dataset.scene = phase;
    stage.dataset.galaxy = stop.item?.id ?? "";
    const isScale = phase === "distance" || phase === "comparison";
    const isImage = phase === "photo" || phase === "archive";
    const milky = milkyScenes[phase];
    const opening = milkyOpening.includes(phase);
    typeCanvas.hidden = phase !== "types";
    restoreView.hidden = phase !== "types";
    restoreView.textContent = phase === "types" ? "回到讲解视角" : "回到地球视角";
    space.hidden = !isScale;
    space.style.opacity = "";
    comparisonCanvas.hidden = true;
    measurement.hidden = true;
    shownRange = undefined;
    delete stage.dataset.range;
    shot.hidden = !isImage && phase !== "model" && !milky;
    image.hidden = !isImage;
    modelCanvas.hidden = phase !== "model";
    milkyCanvas.hidden = !opening;
    evidenceCanvas.hidden = !milky || opening || useS2 || phase === "shapley";
    s2Canvas.hidden = !useS2;
    spectrumHost.hidden = phase !== "s2-spectrum";
    s2Calculation.hidden = true;
    shapley.hidden = phase !== "shapley";
    original.hidden = !isImage;
    license.hidden = true;
    if (milky) {
      shot.textContent = milky.label;
      const sources = phase === "band"
        ? [["盖亚全天观测原图", stop.item.photo.source], ["CC BY-SA 3.0 IGO", stop.item.photo.license]] : milky.sources;
      captionText.textContent = phase === "band" ? `${milky.note} ESA/Gaia/DPAC · 鸣谢 A. Moitinho` : milky.note;
      for (const [index, link] of [original, license].entries()) {
        const source = sources?.[index];
        link.hidden = !source;
        if (source) {
          link.textContent = `${source[0]} ↗`;
          link.href = source[1];
        }
      }
    } else if (phase === "types") {
      typeScene.reset();
    } else if (isScale) {
      captionText.textContent = "右上角放大了太阳系内的地球和太阳。金线从标出的起点量到目标，长度按对数刻度显示。";
    } else if (phase === "model") {
      modelStage ??= createObjectStage(modelCanvas);
      modelStage.show(stop.item.model.id);
      modelCanvas.setAttribute("aria-label", `${stop.item.title}的三维结构示意，可拖动或用方向键旋转`);
      shot.textContent = "3D 结构示意";
      captionText.textContent = stop.item.model.note;
      angle = 0;
      manualModel = false;
    } else {
      const media = phase === "archive" ? stop.image ?? stop.item.photo : stop.item.photo;
      image.src = `./assets/${media.file}`;
      image.alt = media.alt;
      shot.textContent = phase === "archive" && stop.image ? "档案与观测记录" : stop.item.photo.label ?? "盖亚全天观测";
      captionText.textContent = media.credit;
      original.href = media.source;
      original.textContent = "原图 ↗";
      if (media.license) {
        license.hidden = false;
        license.href = media.license;
        license.textContent = media.license.includes("by-sa") ? "CC BY-SA 3.0 IGO"
          : media.license.includes("publicdomain") ? "公有领域" : "CC BY 4.0";
      }
    }
    if (!reduced.matches && (isImage || phase === "model")) {
      (isImage ? image : modelCanvas).animate([{ opacity: 0.35 }, { opacity: 1 }], {
        duration: 230, easing: "ease-out",
      });
    }
  }

  function takeExploration(kind) {
    exploration = kind;
    if (player.getState().state === "playing") player.pause();
    else render(player.getState());
  }

  function drawS2(phase, cues, now) {
    s2Orbit ??= createS2Orbit(s2Canvas, { onTake: () => takeExploration("s2") });
    const reducedMotion = reduced.matches;
    if (phase === "s2") {
      const t = 0.47 * betweenCues(now, cues.s2, cues.s2Angle) + 0.53 * betweenCues(now, cues.s2Angle, cues.s2Spectrum);
      const note = now < cues.s2Angle ? milkyScenes.s2.note
        : "半长轴是椭圆最长直径的一半。125 毫角秒是拟合得到的角尺度。";
      if (captionText.textContent !== note) captionText.textContent = note;
      s2Orbit.render(phase, t, { reduced: reducedMotion });
      return;
    }
    if (phase === "s2-spectrum") {
      const blue = now >= cues.s2Blue;
      const red = !blue && now >= cues.s2Red;
      const sample = blue ? "blue" : red ? "red" : "rest";
      const from = blue ? cues.s2Blue : red ? cues.s2Red : cues.s2Spectrum;
      const epoch = blue ? 2018.707 : red ? 2018.241 : undefined;
      const note = now >= cues.s2Velocity ? "光谱提供沿视线的速度信息。正式拟合还会校正银心附近的相对论效应。"
        : milkyScenes[phase].note;
      if (captionText.textContent !== note) captionText.textContent = note;
      s2Spectrum ??= createS2Spectrum(spectrumHost);
      s2Spectrum.render(betweenCues(now, from, from + 1.4), { reduced: reducedMotion, sample });
      s2Orbit.render(phase, 1, { reduced: reducedMotion, epoch });
      return;
    }

    const result = phase === "s2-result";
    const interactive = now >= cues.s2Scale;
    const fraction = 0.30 * betweenCues(now, cues.s2Physical, cues.s2Scale)
      + 0.15 * betweenCues(now, cues.s2Scale, cues.s2Scale + 1.3)
      + 0.55 * betweenCues(now, cues.s2Hold, cues.s2Unit - 0.5);
    const note = exploration === "s2" ? "旁白已暂停。转动轨道，对照蓝色投影和金色半长轴，再点「继续讲解」。"
      : result ? milkyScenes[phase].note
        : interactive ? "拖动轨道，或按方向键。蓝线是地球所见的投影，金色半长轴标出实际长度。"
          : milkyScenes[phase].note;
    if (captionText.textContent !== note) captionText.textContent = note;
    restoreView.hidden = !interactive;
    s2Calculation.hidden = !interactive;
    s2Equation.hidden = !result;
    s2DistanceResult.hidden = now < cues.s2Result;
    s2Orbit.render(phase, result ? 1 : fraction, { reduced: reducedMotion, interactive });
  }

  function drawMilky(stop, now) {
    const { cues, beats } = stop.clip;
    const cue = (name) => cues[milkyScenes[name]?.cue ?? name];
    const phase = milkyPhases.findLast((name) => now >= cue(name)) ?? "band";
    show(phase, stop);
    showBeat(beats, now);
    const nextCue = cue(milkyPhases[milkyPhases.indexOf(phase) + 1]) ?? cues.end;
    let t = betweenCues(now, cue(phase), nextCue);
    if (milkyOpening.includes(phase)) {
      milkyParallax ??= createMilkyParallax(milkyCanvas, { onTake: () => takeExploration("parallax") });
      const interactive = phase === "parallax" && now >= cues.drag;
      if (phase === "disk") {
        const note = now < cues.thin ? "3D 结构示意 · 从太阳附近升起，看沿盘面和朝盘外的两条视线。"
          : milkyScenes.disk.note;
        if (captionText.textContent !== note) captionText.textContent = note;
        t = 0.62 * betweenCues(now, cues.disk, cues.thin) + 0.38 * betweenCues(now, cues.thin, cues.parallax);
      } else if (phase === "parallax") {
        const note = exploration === "parallax" ? "旁白已暂停。试着把地球拖到另一侧，再点「继续讲解」。"
          : interactive ? "拖动蓝色地球，或按方向键。拖动时暂停旁白。"
            : now >= cues.shift ? "两侧总角位移的一半是视差角。用地球轨道半径和这个角，就能算出恒星距离。"
              : milkyScenes.parallax.note;
        if (captionText.textContent !== note) captionText.textContent = note;
        t = now < cues.hold ? betweenCues(now, cues.shift, cues.drag)
          : 1 - betweenCues(now, cues.hold, cues.points - 0.85);
      }
      milkyParallax.render(phase, t, { reduced: reduced.matches, interactive });
    } else if (phase === "shapley") {
      shapleySun.hidden = now < cues.sunCross;
      shapleyDirection.hidden = now < cues.clusterCenter;
    } else if (s2Phases.includes(phase)) {
      drawS2(phase, cues, now);
    } else {
      milkyEvidence ??= createMilkyEvidence(evidenceCanvas);
      milkyEvidence.render(phase, t, { reduced: reduced.matches });
    }
  }

  function showBeat(beats, now) {
    const sentence = beats.findLast(({ start }) => now >= start)?.text ?? "";
    if (beat.textContent !== sentence) beat.textContent = sentence;
  }

  function describeRange(key, item) {
    if (shownRange === key) return;
    shownRange = stage.dataset.range = key;
    measurement.hidden = !item;
    original.hidden = !item;
    if (item) {
      const inside = item.id === "milky-way";
      measureFrom.textContent = inside ? "太阳系" : "地球";
      measureTo.textContent = inside ? "银河系中心（银心）" : item.title;
      measureValue.textContent = `约 ${galaxyDistanceText(item.distanceLy)}`;
      original.href = item.distanceSource;
      original.textContent = "距离资料 ↗";
      captionText.textContent = "金线从起点量到终点。距离尺使用对数刻度，星系大小和方位为示意。";
      return;
    }
    captionText.textContent = {
      earth: "先认出地球。接下来拉远，看看它在哪里。",
      solar: "地球沿轨道绕太阳运行，是太阳系的一颗行星。天体大小和轨道间距为示意。",
      milkyOut: "继续拉远，刚才看到的整个太阳系缩成银盘里的一点。星点描绘了银盘的结构。",
      fromEarth: "后三站都从地球量起。图上的蓝色标记是共同的起点。",
      handoff: "镜头回到银河系，接着看我们怎样从内部测绘它。",
    }[key];
  }

  function drawRange(stop, now) {
    const { cues, beats } = stop.clip;
    showBeat(beats, now);
    const reducedMotion = reduced.matches;
    const fade = reducedMotion ? Number(now >= cues.milkyWay) : betweenCues(now, cues.milkyWay, cues.milkyWay + 0.65);
    comparisonCanvas.hidden = fade === 1;
    space.hidden = fade === 0;
    space.style.opacity = fade === 1 ? "" : fade;

    if (!comparisonCanvas.hidden) {
      const phase = now < cues.solar ? "earth" : now < cues.milkyOut ? "solar" : "milkyOut";
      const end = phase === "earth" ? cues.solar : phase === "solar" ? cues.milkyOut : cues.milkyWay;
      describeRange(phase);
      comparisonOpening ??= createGalaxyDistanceOpening(comparisonCanvas);
      comparisonOpening.render(phase, betweenCues(now, cues[phase], end), { reducedMotion });
    }
    if (space.hidden) return;

    let from, to, progress, key;
    if (now >= cues.handoff) {
      from = galaxyCases.length - 1;
      to = 0;
      key = "handoff";
      progress = betweenCues(now, cues.handoff, cues.end - 0.65);
    } else if (now < cues.fromEarth) {
      from = -1;
      to = 0;
      key = "milkyWay";
      progress = 1;
    } else if (now < cues.andromeda) {
      from = 0;
      to = -1;
      key = "fromEarth";
      progress = betweenCues(now, cues.fromEarth, cues.fromEarth + 1.65);
    } else {
      to = rangeCueKeys.findLastIndex((name) => now >= cues[name]);
      from = to === 1 ? -1 : to - 1;
      key = rangeCueKeys[to];
      progress = betweenCues(now, cues[key], cues[key] + 1.25);
    }
    const item = key === "handoff" ? null : galaxyCases[to];
    if (comparisonCanvas.hidden) describeRange(key, item);
    distanceScene.render({ from, to, progress, reducedMotion, comparison: true,
      showRoute: Boolean(item), earthBased: key === "fromEarth" || to > 0 });
  }

  function drawOverview(stop, now) {
    const { cues } = stop.clip;
    show(stop.view, stop);
    if (stop.view === "types") {
      const active = typeCueKeys.findLast((type) => now >= cues[type]) ?? null;
      const text = `${typeNotes[active] ?? "四种形状对照"} · 拖动或按方向键换角度`;
      if (captionText.textContent !== text) captionText.textContent = text;
      typeScene.render({ seconds: now, active, reducedMotion: reduced.matches });
      return;
    }
    drawRange(stop, now);
  }

  function draw({ clip, duration, currentTime }) {
    const stop = stops[index];
    const now = clip === stop.clip ? currentTime : 0;
    progress.value = complete ? stops.length : index + clamp(now / (duration || stop.clip.cues.end), 0, 1);
    if (stop.view) {
      drawOverview(stop, now);
      return;
    }
    if (stop.item.id === "milky-way") {
      drawMilky(stop, now);
      return;
    }
    const { arrival, evidence, model, end } = stop.clip.cues;
    const m51Image = stop.item.id === "m51" && now >= 10.15;
    const phase = now < arrival ? "distance" : now < evidence || (m51Image && now < model) ? "photo"
      : now < model ? "archive" : "model";
    show(phase, stop);
    if (phase === "distance") {
      distanceScene.render({ from: stop.caseIndex - 1, to: stop.caseIndex, progress: clamp(now / arrival, 0, 1), reducedMotion: reduced.matches });
    } else if (phase === "model" && !manualModel) {
      const [yaw, pitch] = turnByCase[stop.item.id];
      const t = reduced.matches ? 1 : clamp((now - model) / Math.min(end - model, 3.6), 0, 1);
      const next = t * t * (3 - 2 * t);
      if (next !== angle) modelStage.rotate(yaw * (next - angle), pitch * (next - angle));
      angle = next;
    }
  }

  function tick(now) {
    const snapshot = player.getState();
    if (snapshot.state !== "playing") return;
    if (now - lastFrame >= 31) {
      lastFrame = now;
      draw(snapshot);
    }
    frame = requestAnimationFrame(tick);
  }

  function render(snapshot) {
    const { clip, item, record } = stops[index];
    find(".galaxy-journey-distance").textContent = item ? `${item.title} · ${distanceLabel(item)}` : clip.title;
    evidenceCard.hidden = !record;
    if (record) {
      find(".galaxy-journey-source-person").textContent = `${record.year} · ${record.person}`;
      find("#galaxy-journey-evidence-title").textContent = record.title;
      find(".galaxy-journey-inference").textContent = record.inference;
      const source = find(".galaxy-journey-evidence-link");
      source.href = record.source.url;
      source.textContent = `${record.source.label} ↗`;
      find(".galaxy-journey-case-link").href = `#learn/galaxies/${item.id}`;
    }
    find(".galaxy-journey-transcript p").textContent = clip.narration;
    beat.hidden = !clip.beats;
    for (const [step, button] of buttons.entries()) {
      if (step === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    }
    play.textContent = complete ? "重看整场" : ({
      loading: "暂停导览", playing: "暂停导览", paused: exploration ? "继续讲解" : "继续导览", error: "重试播放",
    }[snapshot.state] ?? "开始完整导览");
    restart.hidden = snapshot.state === "idle" || complete;
    status.textContent = complete ? "总览和四个发现案例已播完。" : ({
      loading: "加载旁白…", error: "语音暂未播放。可重试或查看本幕讲稿。",
    }[snapshot.state] ?? "");
    draw(snapshot);
  }

  function start(step = 0) {
    index = step;
    complete = false;
    visual = undefined;
    player.play(stops[index].clip);
    const next = stops[index + 1];
    if (next) narrationSource(next.clip.id).catch(() => {});
    const images = [stops[index].item?.photo, stops[index].image, next?.item?.photo];
    for (const media of images.filter(Boolean)) new Image().src = `./assets/${media.file}`;
  }

  function toggle() {
    const { state } = player.getState();
    if (state === "loading" || state === "playing") player.pause();
    else if (state === "paused" || state === "error") {
      exploration = undefined;
      milkyParallax?.release();
      s2Orbit?.release();
      player.resume();
    }
    else start();
  }
  play.onclick = toggle;
  restart.onclick = () => start();
  modelCanvas.addEventListener("pointerdown", () => { manualModel = true; });
  modelCanvas.addEventListener("keydown", (event) => {
    if (event.key.startsWith("Arrow")) manualModel = true;
  });
  const updateMotion = () => draw(player.getState());
  reduced.addEventListener("change", updateMotion);
  render(player.getState());

  return {
    start() {
      find("#galaxy-journey-title").focus({ preventScroll: true });
      start();
    },
    dispose() {
      player.dispose();
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", updateMotion);
      typeScene.dispose();
      distanceScene.dispose();
      comparisonOpening?.dispose();
      modelStage?.dispose();
      milkyParallax?.dispose();
      milkyEvidence?.dispose();
      s2Orbit?.dispose();
      s2Spectrum?.dispose();
    },
  };
}
