import { cities } from "./data/cities.js";
import { crabNebulaArchive } from "./data/crab-nebula-archive.js";
import { crabNebulaGuide } from "./data/crab-nebula-tale.js";
import { setupLook } from "./look-controls.js";
import { clamp, frame, radians, world, wrap } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { catalog, direction, equatorialView, formatHour, instant, makeSky, starAt } from "./sky.js";
import { drawSky } from "./sky-view.js";
import { createVoicePlayer } from "./voice-controls.js";

export const crabNebulaRoute = "learn/stories/crab-nebula";
export const tianguanId = 26451;

const example = { city: cities.find(({ id }) => id === "beijing"), day: "2026-01-15", minutes: 1260 };
// J2000 position from the Hubble image with compass and scale.
const m1 = { ra: 83.6330833, dec: 22.0145 };
const nasaCoordinates = "https://science.nasa.gov/asset/hubble/compass-and-scale-image-for-crab-nebula/";
const songReports = "https://indico.ihep.ac.cn/event/22786/contributions/159864/attachments/80618/101115/%2724%E6%8B%89%E7%B4%A2%E6%9A%91%E6%9C%9F%E7%8F%AD-%E9%99%88%E9%98%B3.pdf";
const olderExpansion = "https://doi.org/10.1073/pnas.7.6.179";
const expansionStudy = "https://doi.org/10.1093/MNRAS/STV2112";
const steps = [
  { id: "sky", label: "找到天关", note: "金牛座有许多颗星。天关是宋代观测所用的参照星。" },
  { id: "record", label: "读宋代记录", note: "古人的记录交代了客星出现的位置、白昼的亮度和逐渐变暗的过程。" },
  { id: "align", label: "对照位置", note: "古籍有「东南」一说，现代测得 M1 在天关西北。星图画的是现代星位，西北按天球坐标计算。" },
  { id: "photo", label: "看星云实拍", note: "哈勃使用不同的可见光滤镜拍摄并合成。亮色的细丝是发光气体。" },
  { id: "evidence", label: "比较 25 年变化", note: "先盯住边缘的一条细丝，再切换年份。用附近的背景星作参照，观察细丝有没有向外移。" },
  { id: "finish", label: "回到城市星空", note: "在自己的城市先找天关。能否用望远镜看到附近的 M1，还要看天空亮度和观测设备。" },
];

const sourceLink = (url, label) => `<a href="${url}" target="_blank" rel="noreferrer">${label} ↗</a>`;

function interpolate(a, b, ratio) {
  const t = clamp(ratio, 0, 1);
  const ease = t * t * (3 - 2 * t);
  return {
    az: wrap(a.az + (wrap(b.az - a.az + 180) - 180) * ease),
    alt: a.alt + (b.alt - a.alt) * ease,
    fov: a.fov * (b.fov / a.fov) ** ease,
  };
}

function separation() {
  const star = catalog.get(tianguanId);
  const a = star.dec * radians;
  const b = m1.dec * radians;
  return Math.acos(Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) *
    Math.cos((star.ra - m1.ra) * radians)) / radians;
}

export function renderCrabNebulaStory(host, { observation, onLocate }) {
  const { width, height, images: [old, recent], history: [annals, treatise],
    source, research, credit, license, licenseUrl, imageNotes } = crabNebulaArchive;
  const scan = treatise.scan;
  const angle = separation().toFixed(2);
  const clock = instant(example.day, example.minutes);
  const sky = makeSky(clock, example.city);
  const tian = sky.byId.get(tianguanId);
  const crab = equatorialView(m1.ra, m1.dec, clock, example.city);
  const context = { az: wrap(tian.az - 7), alt: tian.alt - 5, fov: 54 };
  const opening = { az: wrap(tian.az - 19), alt: tian.alt - 12, fov: 65 };
  const near = { az: wrap(tian.az + (wrap(crab.az - tian.az + 180) - 180) / 2),
    alt: (tian.alt + crab.alt) / 2, fov: 4.8 };
  const localDate = instant(observation.day, observation.minutes);
  const local = starAt(tianguanId, localDate, observation.city);
  const above = local.alt >= 0;
  const localNight = above && equatorialView(m1.ra, m1.dec, localDate, observation.city).sunAlt < -12;
  const localLine = above
    ? `天关在${direction(local.az)}方，方位 ${Math.round(local.az) % 360}°，仰角 ${local.alt.toFixed(1)}°。${localNight ? "" : "当前天色较亮。"}`
    : "天关此刻在地平线下。可以先看北京一月的示例星空。";

  host.innerHTML = `
    <section class="crab-story story-guide" aria-labelledby="crab-title">
      <header>
        <a class="galaxy-back" href="#learn/stories/tianguan">← 客星故事与资料</a>
        <h2 id="crab-title">${crabNebulaGuide.title}</h2>
      </header>
      <nav class="story-chapters" aria-label="导览章节">
        ${steps.map(({ id, label }) => `<button type="button" class="soft-button" data-crab-step="${id}" aria-current="${id === "sky"}">${label}</button>`).join("")}
      </nav>
      <div class="actions crab-voice">
        <button type="button" class="gold-button crab-play">开始讲解</button>
        <progress max="${crabNebulaGuide.cues.end}" value="0" aria-label="讲解进度"></progress>
        <p class="fine crab-status" role="status"></p>
      </div>
      <div class="crab-stage">
        <figure class="crab-sky-figure">
          <div class="crab-sky-frame">
            <canvas aria-hidden="true"></canvas>
            <canvas id="crab-sky" tabindex="0" aria-label="可拖动的金牛座 3D 星图，也可用方向键环视"></canvas>
            <span class="crab-sightline" aria-hidden="true" hidden></span>
            <span class="crab-marker" hidden><span>M1 蟹状星云位置</span></span>
            <span class="crab-bearing"></span>
          </div>
          <figcaption>现代星图 · 北京 ${example.day} ${formatHour(example.minutes)}（北京时间）</figcaption>
        </figure>
        <figure class="crab-archive-figure" hidden>
          <div class="crab-archive-backdrop">
            <div class="crab-archive-frame" style="--crab-archive-ratio:${scan.width / scan.height}">
              <img src="./assets/${scan.file}" width="${scan.width}" height="${scan.height}" alt="《宋史·天文志》馆藏古籍影印。两处金色框标出客星的观测记载。">
              ${scan.boxes.map(({ x, y, width, height }) => `<span aria-hidden="true" style="left:${x * 100}%;top:${y * 100}%;width:${width * 100}%;height:${height * 100}%"></span>`).join("")}
            </div>
          </div>
          <figcaption>${scan.credit} · ${sourceLink(scan.source, "看清晰原页")}</figcaption>
        </figure>
        <article class="panel crab-record" hidden>
          <h3>宋代记下了什么？</h3>
          <p class="fine">至和元年 · 1054 年</p>
          <blockquote>${treatise.quote}</blockquote>
          <p>《宋史·天文志》记下客星出现在天关附近。《仁宗本纪》载，1056 年春奏报已看不见。</p>
          <blockquote>昼见如太白</blockquote>
          <p>《宋会要》记载，最亮时白天也看得见，亮得像金星。</p>
          <div class="crab-source-links">
            <button type="button" class="soft-button crab-record-toggle">查看馆藏影印</button>
            ${sourceLink(annals.source, "《仁宗本纪》")} ${sourceLink(songReports, "《宋会要》记载")}
          </div>
        </article>
        <figure class="crab-photo-figure" hidden>
          <div class="crab-photo-backdrop">
            <div class="crab-photo-frame" style="--crab-image-ratio:${width / height}">
              <img class="crab-recent" src="./assets/${recent.file}" width="${width}" height="${height}" alt="哈勃望远镜拍摄的蟹状星云，可见从核心附近向外展开的气体细丝">
              <div class="crab-old-layer" aria-hidden="true" hidden>
                <img src="./assets/${old.file}" width="${width}" height="${height}" alt="">
              </div>
              <span class="crab-curtain" aria-hidden="true" hidden></span>
              <span class="crab-year crab-year-old" hidden>1999–2000</span>
              <span class="crab-year crab-year-recent">2024</span>
            </div>
          </div>
          <figcaption>哈勃望远镜实拍 · ${credit}</figcaption>
        </figure>
      </div>
      <div class="crab-compare-controls" hidden>
        <label for="crab-curtain-value">拖动分界线</label>
        <input id="crab-curtain-value" type="range" min="0" max="100" value="50">
        <button type="button" class="soft-button crab-toggle-photo">切换年份</button>
        <button type="button" class="soft-button crab-zoom-photo" aria-pressed="false">放大边缘细丝</button>
      </div>
      <div class="crab-map-controls" hidden>
        <span>天关到 M1 的角距离 <strong>${angle}°</strong>，约两个满月宽</span>
        <button type="button" class="soft-button crab-map-zoom">看周围星空</button>
      </div>
      <p class="crab-note"></p>
      <p class="crab-caption"></p>
      <section class="panel crab-local">
        <div>
          <h3>${observation.city.name} · ${observation.day} ${formatHour(observation.minutes)}（北京时间）</h3>
          <p>${localLine}</p>
        </div>
        <a class="gold-button crab-locate" href="#sky">${above ? "去观星台找天关" : "去观星台看北京示例"}</a>
      </section>
      <details class="crab-references">
        <summary>讲稿、史料与实拍来源</summary>
        <p>${crabNebulaGuide.narration}</p>
        <p>${treatise.title}记载「${treatise.quote}」现代星图上 M1 位于天关西北约 ${angle}°。现代天文学把年代、附近天区和星云向外膨胀的测量合在一起判断。</p>
        <p>1921 年，约翰·邓肯对比早期照片，记录星云的细丝在向外移动。现代研究比较不同年份、不同波段的影像，发现各部分膨胀速度有变化。</p>
        <p>${imageNotes}</p>
        <ul>
          <li>${sourceLink(annals.source, annals.title)} · ${sourceLink(treatise.source, treatise.title)} · ${sourceLink(scan.source, "馆藏影印")} · ${sourceLink(scan.licenseUrl, "馆藏使用说明")} · ${sourceLink(songReports, "《宋会要》记载影印")}</li>
          <li>${sourceLink(nasaCoordinates, "NASA 哈勃 · 星云坐标与角尺度")}</li>
          <li>${sourceLink(source, "NASA 哈勃 · 相隔 25 年的观测")} · ${sourceLink(old.source, old.label + "原图")} · ${sourceLink(recent.source, recent.label + "原图")} · ${sourceLink(licenseUrl, license)}</li>
          <li>${sourceLink(olderExpansion, "邓肯 · 1921 年的膨胀测量")} · ${sourceLink(expansionStudy, "光学与射电膨胀速度")} · ${sourceLink(research, "哈勃跨 25 年研究")}</li>
        </ul>
      </details>
    </section>`;

  const find = (selector) => host.querySelector(selector);
  const story = find(".crab-story");
  const canvas = find("#crab-sky");
  const skyFigure = find(".crab-sky-figure");
  const archiveFigure = find(".crab-archive-figure");
  const record = find(".crab-record");
  const recordToggle = find(".crab-record-toggle");
  const photo = find(".crab-photo-figure");
  const photoFrame = find(".crab-photo-frame");
  const play = find(".crab-play");
  const progress = find("progress");
  const note = find(".crab-note");
  const caption = find(".crab-caption");
  const status = find(".crab-status");
  const bearing = find(".crab-bearing");
  const mark = find(".crab-marker");
  const line = find(".crab-sightline");
  const mapControls = find(".crab-map-controls");
  const mapZoom = find(".crab-map-zoom");
  const compareControls = find(".crab-compare-controls");
  const curtain = find(".crab-curtain");
  const compare = find("#crab-curtain-value");
  const oldImage = find(".crab-old-layer");
  const photoZoom = find(".crab-zoom-photo");
  const oldYear = find(".crab-year-old");
  const recentYear = find(".crab-year-recent");
  const stageButtons = [...host.querySelectorAll("[data-crab-step]")];
  const audio = new Audio();
  const cues = crabNebulaGuide.cues;
  const view = { ...context };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const background = find(".crab-sky-frame canvas");
  const paintBackground = createBackdrop(background, paintSky);
  const look = setupLook(canvas, view, paintSky, () => {}, () => {}, () => {
    userCamera = true;
    pauseForInteraction();
  }, { minFov: 3 });
  const player = createVoicePlayer({ audio, onChange: renderPlayback });
  let activeStep = null;
  let selectedTime = null;
  let animation = 0;
  let lastPaint = 0;
  let userCamera = false;
  let userCurtain = false;
  let recordChoice;
  let narrow = true;
  let dragging = false;

  function paintSky() {
    if (skyFigure.hidden || !canvas.isConnected) return;
    const aligned = activeStep === "align";
    const textureOpacity = clamp((view.fov - 7) / 12, 0, 1);
    background.style.opacity = textureOpacity;
    drawSky(canvas, sky, tianguanId, {
      patterns: view.fov > 20 ? ["taurus"] : [], terrain: true,
      compass: view.fov > 20, names: false, labels: [tianguanId],
      labelsBelow: [tianguanId],
    }, view, textureOpacity ? paintBackground : () => {});
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const projection = frame(view, w, h);
    const point = aligned ? projection.project(world(crab.az, crab.alt)) : null;
    const star = aligned ? projection.project(world(tian.az, tian.alt)) : null;
    const visible = point && point[0] > 12 && point[0] < w - 12 && point[1] > 26 && point[1] < h - 22;
    mark.hidden = !visible;
    line.hidden = !visible || !star;
    if (visible) {
      mark.style.left = `${point[0]}px`;
      mark.style.top = `${point[1]}px`;
      mark.classList.toggle("crab-marker-left", point[0] > w * 0.56);
      if (star) {
        const dx = star[0] - point[0];
        const dy = star[1] - point[1];
        line.style.left = `${point[0]}px`;
        line.style.top = `${point[1]}px`;
        line.style.width = `${Math.hypot(dx, dy)}px`;
        line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
      }
    }
    bearing.textContent = `${direction(view.az)} ${Math.round(view.az) % 360}° · 仰角 ${Math.round(view.alt)}° · 视场 ${view.fov < 10 ? view.fov.toFixed(1) : Math.round(view.fov)}°`;
  }

  function setCurtain(value) {
    const percent = clamp(Math.round(value), 0, 100);
    compare.value = percent;
    photoFrame.style.setProperty("--crab-curtain", `${percent}%`);
    const inCompare = activeStep === "evidence";
    oldYear.hidden = !inCompare || percent < 17;
    recentYear.hidden = inCompare && percent > 87;
    curtain.hidden = !inCompare || percent === 100 || percent === 0;
    compare.setAttribute("aria-valuetext", `旧照 ${percent}% · 2024 年 ${100 - percent}%`);
  }

  function setPhotoZoom(zoomed) {
    if (photoFrame.classList.contains("crab-photo-zoom") === zoomed) return;
    photoFrame.classList.toggle("crab-photo-zoom", zoomed);
    photoZoom.setAttribute("aria-pressed", String(zoomed));
    photoZoom.textContent = zoomed ? "看整张照片" : "放大边缘细丝";
    note.textContent = zoomed ? "看中央上方亮丝的分叉，再切换年份，观察它往画面右上方移了多少。" : steps[4].note;
  }

  function showRecordScan(show) {
    archiveFigure.hidden = !show;
    skyFigure.hidden = show;
    recordToggle.textContent = show ? "切回北京星图" : "查看馆藏影印";
  }

  function drawScene(time, instantCue = false) {
    const step = steps.findLast(({ id }) => time >= cues[id]) ?? steps[0];
    if (step.id !== activeStep) {
      activeStep = story.dataset.step = step.id;
      userCamera = false;
      const inPhoto = step.id === "photo" || step.id === "evidence";
      const inCompare = step.id === "evidence";
      if (step.id === "align") {
        narrow = true;
        mapZoom.textContent = "看周围星空";
      }
      skyFigure.hidden = inPhoto;
      archiveFigure.hidden = true;
      photo.hidden = !inPhoto;
      record.hidden = step.id !== "record";
      mapControls.hidden = step.id !== "align";
      compareControls.hidden = oldImage.hidden = !inCompare;
      note.textContent = step.note;
      stageButtons.forEach((b) => b.setAttribute("aria-current", String(b.dataset.crabStep === step.id)));
      if (inPhoto) {
        setPhotoZoom(false);
        note.textContent = step.note;
        setCurtain(inCompare ? 50 : 0);
      }
    }
    if (activeStep === "record") showRecordScan(recordChoice ?? (instantCue || time >= cues.record + 1.65));
    const text = crabNebulaGuide.beats.findLast(({ start }) => time >= start)?.text ?? "";
    if (caption.textContent !== text) caption.textContent = text;
    progress.value = time;
    if (!skyFigure.hidden) {
      if (!userCamera) {
        const fixed = instantCue || reduced.matches;
        const pose = activeStep === "sky" ? interpolate(opening, context, fixed ? 1 : time / 4.8)
          : activeStep === "align" ? interpolate(context, near, fixed ? 1 : (time - cues.align) / 3.7)
          : context;
        Object.assign(view, pose);
      }
      paintSky();
    } else if (activeStep === "evidence" && !userCurtain && !instantCue && !reduced.matches) {
      const t = time - cues.evidence;
      setPhotoZoom(t >= 10.3);
      const stops = [[0, 50], [1.1, 50], [3.8, 100], [5.2, 100], [7.4, 0], [8.5, 0], [10.3, 50], [12.5, 100], [14.2, 100], [16.4, 0], [18.2, 0]];
      const next = stops.findIndex(([sec]) => sec > t);
      if (next > 0) {
        const [a, from] = stops[next - 1];
        const [b, to] = stops[next];
        setCurtain(from + (to - from) * (t - a) / (b - a));
      } else setCurtain(50);
    }
  }

  function pauseForInteraction() {
    const state = player.getState().state;
    if (state === "playing" || state === "loading") {
      player.pause();
      status.textContent = "已暂停。可以继续操作，点「继续讲解」接着听。";
    }
  }

  function tick(now) {
    const current = player.getState();
    if (now - lastPaint >= 32) {
      drawScene(current.currentTime);
      lastPaint = now;
    }
    if (current.state === "playing") animation = requestAnimationFrame(tick);
  }

  function renderPlayback(snapshot) {
    cancelAnimationFrame(animation);
    if (snapshot.state === "playing" && selectedTime !== null) {
      audio.currentTime = selectedTime;
      selectedTime = null;
    }
    const labels = { loading: "暂停讲解", playing: "暂停讲解", paused: "继续讲解", error: "重试语音", ended: "重看讲解" };
    play.textContent = labels[snapshot.state] ?? "开始讲解";
    status.textContent = snapshot.state === "error" ? "语音暂时无法播放。可以选章节看文字和画面。"
      : snapshot.state === "ended" ? "讲解已完成，可以回观星台找天关。" : "";
    drawScene(selectedTime ?? audio.currentTime, selectedTime !== null);
    if (snapshot.state === "playing") animation = requestAnimationFrame(tick);
  }

  function start() {
    selectedTime = null;
    userCamera = userCurtain = false;
    recordChoice = undefined;
    look.stop();
    player.play(crabNebulaGuide);
  }

  for (const button of stageButtons) button.onclick = () => {
    pauseForInteraction();
    userCamera = userCurtain = false;
    recordChoice = undefined;
    look.stop();
    selectedTime = cues[button.dataset.crabStep];
    if (button.dataset.crabStep === "align") {
      narrow = true;
      mapZoom.textContent = "看周围星空";
    }
    drawScene(selectedTime, true);
    if (button.dataset.crabStep === "evidence") {
      setPhotoZoom(false);
      setCurtain(50);
    }
    play.textContent = selectedTime === 0 ? "开始讲解" : "从这里讲解";
    status.textContent = "";
  };

  play.onclick = () => {
    const { state } = player.getState();
    if (state === "playing" || state === "loading") {
      player.pause();
    } else if (selectedTime !== null) {
      player.play(crabNebulaGuide);
    } else if (state === "paused" || state === "error") {
      player.resume();
    } else start();
  };

  mapZoom.onclick = () => {
    pauseForInteraction();
    userCamera = true;
    narrow = !narrow;
    look.aim(narrow ? near : context, !reduced.matches);
    mapZoom.textContent = narrow ? "看周围星空" : "放大天关与 M1";
  };
  recordToggle.onclick = () => {
    pauseForInteraction();
    recordChoice = archiveFigure.hidden;
    showRecordScan(recordChoice);
    if (!skyFigure.hidden) paintSky();
  };

  function setComparison(value) {
    pauseForInteraction();
    userCurtain = true;
    setCurtain(value);
  }
  compare.oninput = () => setComparison(Number(compare.value));
  find(".crab-toggle-photo").onclick = () => setComparison(Number(compare.value) >= 100 ? 0 : 100);
  photoZoom.onclick = () => {
    pauseForInteraction();
    userCurtain = true;
    setPhotoZoom(photoZoom.getAttribute("aria-pressed") !== "true");
  };
  function moveCurtain(event) {
    const bounds = photoFrame.getBoundingClientRect();
    setComparison((event.clientX - bounds.left) / bounds.width * 100);
  }
  photoFrame.onpointerdown = (event) => {
    if (event.button !== 0 || activeStep !== "evidence") return;
    dragging = true;
    photoFrame.setPointerCapture(event.pointerId);
    moveCurtain(event);
  };
  photoFrame.onpointermove = (event) => { if (dragging) moveCurtain(event); };
  photoFrame.onlostpointercapture = () => { dragging = false; };
  photoFrame.ondragstart = (event) => { if (activeStep === "evidence") event.preventDefault(); };

  find(".crab-locate").onclick = (event) => {
    if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    onLocate(above ? observation : example);
  };
  const resize = new ResizeObserver(paintSky);
  resize.observe(canvas);
  drawScene(0);
  return { start, dispose() {
    player.dispose();
    cancelAnimationFrame(animation);
    resize.disconnect();
    look.stop();
  } };
}
