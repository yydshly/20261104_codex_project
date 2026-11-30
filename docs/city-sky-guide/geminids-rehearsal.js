import { geminidsGuide } from "./data/geminids-guide.js";
import { buildMeteorPassages, paintMeteorPassages, wideObservingView } from "./geminids-finale.js";
import { surface } from "./chart.js";
import { setupLook } from "./look-controls.js";
import { narrationSource } from "./narration.js";
import { clamp, frame, radians, world } from "./perspective.js";
import { createBackdrop } from "./sky-backdrop.js";
import { geminidsRadiant } from "./sky-calendar-data.js";
import { drawSky } from "./sky-view.js";
import { direction, makeSky } from "./sky.js";
import { calendarAt, cityClock } from "./tonight.js";
import { createVoicePlayer } from "./voice-controls.js";

const castor = 36850;
const pollux = 37826;
const finalStep = geminidsGuide.findIndex((clip) => clip.id === "geminids-finale");
const finaleDuration = 25.812;
const trailShapes = [
  { bearing: 150, start: 12, end: 28 },
  { bearing: 64, start: 15, end: 33 },
  { bearing: 240, start: 14, end: 27 },
];

// Each illustrated track follows a great circle through the local radiant.
function trailPoint(pole, bearing, distance) {
  const angle = bearing * radians;
  const arc = distance * radians;
  return pole.forward.map((v, i) => v * Math.cos(arc) + Math.sin(arc) *
    (Math.sin(angle) * pole.right[i] + Math.cos(angle) * pole.up[i]));
}

function paintTracks(ctx, camera, pole, progress) {
  for (const [i, { bearing, start, end }] of trailShapes.entries()) {
    const ray = (distance) => trailPoint(pole, bearing, distance);
    const flight = clamp((progress - i * 0.092) / 0.105, 0, 1);
    const backtrack = clamp((progress - 0.32) / 0.28, 0, 1);
    if (flight <= 0) continue;
    const tip = start + (end - start) * flight;
    const startVector = ray(start);
    const endVector = ray(tip);
    if (startVector[2] <= 0 || endVector[2] <= 0) continue;
    const a = camera.project(startVector);
    const b = camera.project(endVector);
    if (!a || !b) continue;
    ctx.save();
    ctx.lineCap = "round";
    if (backtrack > 0) {
      const back = camera.project(ray(start * (1 - backtrack)));
      if (back) {
        ctx.strokeStyle = "#97ced5b3";
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.lineTo(...back);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    const glow = ctx.createLinearGradient(...a, ...b);
    glow.addColorStop(0, "#9bc9d547");
    glow.addColorStop(1, "#eaffffff");
    ctx.strokeStyle = glow;
    ctx.shadowColor = "#89d8e8";
    ctx.shadowBlur = 5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
    ctx.restore();
  }
}

function mark(ctx, camera, position, text, offsetX, offsetY, radiant = false) {
  if (!position || position.alt < 0) return;
  const p = camera.project(world(position.az, position.alt));
  if (!p) return;
  const [x, y] = p;
  if (x < 8 || x > camera.width - 8 || y < 10 || y > camera.height - 10) return;
  ctx.save();
  ctx.font = '500 13px "Microsoft YaHei", sans-serif';
  const width = ctx.measureText(text).width + 12;
  const left = clamp(x + offsetX - (offsetX < 0 ? width : 0), 4, camera.width - width - 4);
  const midY = clamp(y + offsetY, 15, camera.height - 15);
  const color = radiant ? "#96e4df" : "#efce94";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(x, y, radiant ? 8 : 5, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + (offsetX > 0 ? 5 : -5), y);
  ctx.lineTo(offsetX > 0 ? left : left + width, midY);
  ctx.stroke();
  ctx.fillStyle = "#10212ee6";
  ctx.fillRect(left, midY - 11, width, 22);
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.fillText(text, left + 6, midY + 4);
  ctx.restore();
}

export function mountGeminidsRehearsal(host, { city, time, field = false, event }) {
  host.innerHTML = `
    <section class="gem-rehearsal" aria-label="双子座流星雨观测导览">
      <div class="gem-heading"><h3>在星图里看双子座流星雨</h3>
        <button class="gold-button gem-play" type="button">开始语音预演</button>
        <div class="gem-mode" role="group" aria-label="星图时间">
          <button type="button" data-mode="plan">预演时段</button><button type="button" data-mode="now">现场 · 现在</button>
        </div>
      </div>
      <div class="gem-view">
        <canvas class="gem-background" aria-hidden="true"></canvas>
        <canvas class="gem-stars" tabindex="0" role="img" aria-label="可拖动的本地三维星图。方向键转动，加减键缩放。"></canvas>
        <canvas class="gem-overlay" aria-hidden="true"></canvas>
        <div class="gem-view-label"><strong></strong><span></span></div>
        <div class="gem-view-footer"><span class="gem-track-label">拖动环视 · 双指缩放</span>
          <button class="gem-recenter" type="button">回到导览视角</button></div>
      </div>
      <div class="gem-reading"><b></b><span></span></div>
      <div class="gem-steps" role="group" aria-label="跳到讲解步骤"></div>
      <p class="gem-caption" aria-live="polite"></p>
      <p class="gem-status" role="status"></p>
    </section>`;
  const el = (selector) => host.querySelector(selector);
  const stage = el(".gem-view");
  const canvas = el(".gem-stars");
  const overlay = el(".gem-overlay");
  const play = el(".gem-play");
  const view = { az: 0, alt: 12, fov: 85 };
  const previewDate = new Date(time);
  const clock = new Intl.DateTimeFormat("zh-CN", {
    timeZone: city.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const localeClock = cityClock(city.timeZone);
  let onsite = field;
  let step = onsite ? 3 : 0;
  let progress = 1;
  let sky, radiant, pole, date, passages;
  let disposed = false;
  let tracker = 0;
  let sceneRevision = 0;
  let lastPaint = "";
  let lastCamera;
  let horizonAligned = false;
  let finaleTime = 0, finaleLength = finaleDuration;
  let silentPlayback;

  const background = createBackdrop(el(".gem-background"), () => {
    lastPaint = "";
    paint();
  });
  function paint() {
    if (disposed || !sky || !canvas.clientWidth || !canvas.clientHeight) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const key = [sceneRevision, width, height, view.az, view.alt, view.fov, step].join("|");
    if (lastPaint !== key) {
      drawSky(canvas, sky, null, {
        terrain: true, compass: step !== finalStep,
        horizon: step === 0 ? radiant.az : undefined,
        patterns: step === 1 || step === 2 ? ["gemini"] : [],
        patternColor: "rgba(245,200,122,.62)",
      }, view, background);
      lastCamera = frame(view, width, height);
      lastPaint = key;
    }
    const layer = surface(overlay);
    if (!layer) return;
    const ctx = layer.ctx;
    if (step === finalStep) {
      if (radiant.alt > 0 && sky.sunAlt < -6)
        paintMeteorPassages(ctx, lastCamera, passages, finaleTime, finaleLength, reduced.matches);
      return;
    }
    if (step === 0 && horizonAligned) mark(ctx, lastCamera, { az: radiant.az, alt: 0 }, "沿此方向抬头", 20, -26, true);
    if (step === 0 || step === 3) return;
    if (step === 2 && radiant.alt > 0) paintTracks(ctx, lastCamera, pole, progress);
    if (step === 1) {
      mark(ctx, lastCamera, sky.byId.get(castor), "北河二", -23, 22);
      mark(ctx, lastCamera, sky.byId.get(pollux), "北河三", 18, 28);
    }
    mark(ctx, lastCamera, radiant, "辐射点", 16, -30, true);
  }
  const look = setupLook(canvas, view, paint, () => {}, () => {}, () => {});
  function focus(animate = true) {
    const az = radiant.az;
    const alt = clamp(radiant.alt, 0, 87);
    const views = [
      { az: horizonAligned ? az : az - 22, alt: 12, fov: 82 },
      { az, alt: Math.max(alt, 6), fov: 45 },
      { az, alt: Math.max(alt, 10), fov: 77 },
      { az: az + 28, alt: clamp(alt + 8, 28, 68), fov: 98 },
      wideObservingView(radiant),
    ];
    look.aim({ ...views[step], duration: 1500 }, animate);
  }
  function updateSky() {
    date = onsite ? new Date() : previewDate;
    sky = makeSky(date, city);
    radiant = geminidsRadiant(date, city);
    pole = frame({ az: radiant.az, alt: radiant.alt, fov: 60 }, 1, 1);
    passages = buildMeteorPassages(radiant, pole);
    sceneRevision++;
    el(".gem-view-label strong").textContent = city.name + " · " + clock.format(date);
    el(".gem-view-label span").textContent = onsite ? "现在的星图 · 当地时间" : "观测时段预演 · 当地时间";
    const altitude = Math.round(Math.abs(radiant.alt));
    const local = calendarAt(localeClock, date);
    const localDay = local.toISOString().slice(0, 10);
    // The final observing night continues into the following local morning.
    const nightDay = new Date(+local - 12 * 3600000).toISOString().slice(0, 10);
    const outsideActivity = onsite && event && (localDay < event.startDay || nightDay > event.endDay);
    const light = sky.sunAlt > -6 ? " · 天空尚亮" : radiant.alt < 0 ? " · 地平线以上才能观测" : "";
    el(".gem-reading b").textContent = outsideActivity ? "当前处于本次流星雨活动期以外" : "辐射点在" + direction(radiant.az) + "方";
    el(".gem-reading span").textContent = outsideActivity ? "可切回预演时段，提前认方向。" :
      "地平线" + (radiant.alt < 0 ? "下" : "上") + "约 " + altitude + "°" + light;
    for (const button of host.querySelectorAll("[data-mode]"))
      button.setAttribute("aria-pressed", String(onsite === (button.dataset.mode === "now")));
  }
  const buttons = geminidsGuide.map((clip, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = clip.title;
    button.onclick = () => {
      const autoplay = ["playing", "loading"].includes(voice.getState().state);
      voice.stop();
      chooseStep(index);
      if (index === finalStep && !autoplay && innerWidth <= 680)
        el(".gem-view").scrollIntoView({ block: "center", behavior: "instant" });
      if (autoplay || index === finalStep) void voice.play(clip);
    };
    el(".gem-steps").append(button);
    return button;
  });
  function chooseStep(index, animate = true) {
    cancelAnimationFrame(tracker);
    silentPlayback = undefined;
    step = index;
    if (step === finalStep && onsite) {
      onsite = false;
      updateSky();
    }
    finaleTime = 0;
    finaleLength = finaleDuration;
    horizonAligned = false;
    progress = 1;
    canvas.dataset.scene = ["horizon", "gemini", "trails", "field", "finale"][step];
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === step)));
    updateTrackLabel();
    const caption = onsite && step === 3
      ? "找一处视野开阔的暗地，调暗屏幕，给眼睛约半小时适应黑暗，再用肉眼看一大片天空。"
      : geminidsGuide[step].narration;
    el(".gem-caption").textContent = caption;
    el(".gem-status").textContent = "";
    play.textContent = step === 0 ? "开始语音预演" : "从这里听";
    focus(animate);
    paint();
  }
  function updateTrackLabel() {
    let label = "拖动环视 · 双指缩放";
    if (step === 2) label = "流星轨迹示意";
    if (step === finalStep) {
      label = "完整观测模拟 · " + (reduced.matches ? "静态轨迹" : "划过时刻为示意");
      if (sky.sunAlt >= -6) label = "所选时刻天空尚亮，可换一个观测时段";
      else if (radiant.alt <= 0) label = "所选时刻辐射点在地平线下";
    }
    el(".gem-track-label").textContent = label;
  }
  function playbackFrame() {
    if (disposed) return;
    if (silentPlayback?.running) {
      finaleTime = Math.min(finaleLength, (performance.now() - silentPlayback.started) / 1000);
      paint();
      if (finaleTime < finaleLength) tracker = requestAnimationFrame(playbackFrame);
      else {
        silentPlayback.running = false;
        play.textContent = "重播完整模拟";
        el(".gem-status").textContent = "模拟结束。点「认方向」可从头听导览。";
      }
      return;
    }
    const { state, duration, currentTime } = voice.getState();
    if (state !== "playing") return;
    if (step === finalStep) {
      finaleTime = currentTime;
      finaleLength = duration || finaleDuration;
      paint();
      if (!reduced.matches) tracker = requestAnimationFrame(playbackFrame);
      return;
    }
    if (step !== 2) return;
    progress = reduced.matches ? 1 : clamp(currentTime / (duration || 18.756), 0, 1);
    paint();
    if (progress < 0.64) tracker = requestAnimationFrame(playbackFrame);
  }
  const voice = createVoicePlayer({
    loadingTimeout: 12000,
    onChange({ state }) {
      cancelAnimationFrame(tracker);
      if (state === "paused") look.stop();
      play.textContent = { loading: "暂停", playing: "暂停旁白", paused: "继续听", error: "重试旁白", ended: "再听完整导览" }[state] ?? "开始语音预演";
      el(".gem-status").textContent = state === "error" ? "语音暂时无法播放。可以重试，或点上方步骤继续看星图。" :
        state === "loading" ? "正在载入旁白…" : "";
      if (step === finalStep && state === "error") {
        play.textContent = "播放无声模拟";
        el(".gem-status").textContent = "旁白暂时无法播放。可以先看完整模拟，或点末步重试语音。";
      }
      if (step === finalStep && state === "ended") {
        finaleTime = finaleLength;
        paint();
        play.textContent = "重播完整模拟";
      }
      if (state === "loading" && step === 2) {
        progress = 0;
        paint();
      }
      if (state === "playing" && (step === 2 || step === finalStep)) tracker = requestAnimationFrame(playbackFrame);
    },
    onCue({ currentTime }) {
      if (step === 0 && !horizonAligned && currentTime >= 2.6) {
        horizonAligned = true;
        focus();
      }
    },
    onEnd() {
      if (step < geminidsGuide.length - 1) {
        chooseStep(step + 1);
        void voice.play(geminidsGuide[step]);
      } else {
        el(".gem-status").textContent = "模拟结束。点「认方向」可从头听导览，或切换到现场时间找方向。";
      }
    },
  });
  function pauseSilentPlayback() {
    if (!silentPlayback?.running) return;
    cancelAnimationFrame(tracker);
    silentPlayback.running = false;
    play.textContent = "继续看模拟";
  }
  play.onclick = () => {
    const { state } = voice.getState();
    if (step === finalStep && state === "error") {
      if (silentPlayback?.running) return pauseSilentPlayback();
      if (finaleTime >= finaleLength) finaleTime = 0;
      silentPlayback = { running: true, started: performance.now() - finaleTime * 1000 };
      el(".gem-status").textContent = "正在播放无声模拟。";
      play.textContent = "暂停模拟";
      playbackFrame();
      return;
    }
    if (state === "playing" || state === "loading") return voice.pause();
    if (innerWidth <= 680) el(".gem-heading").scrollIntoView({ block: "start", behavior: "instant" });
    if (state === "paused" || state === "error") return void voice.resume();
    if (state === "ended") chooseStep(step === finalStep ? finalStep : 0);
    void voice.play(geminidsGuide[step]);
    for (const clip of geminidsGuide.slice(step + 1)) void narrationSource(clip.id).catch(() => {});
  };
  el(".gem-recenter").onclick = () => focus();
  for (const button of host.querySelectorAll("[data-mode]")) {
    button.onclick = () => {
      const next = button.dataset.mode === "now";
      if (onsite === next) return;
      onsite = next;
      voice.stop();
      updateSky();
      chooseStep(onsite ? 3 : 0);
    };
  }
  updateSky();
  chooseStep(step, false);
  // Preload the first selected recording so that mobile playback keeps the tap gesture.
  void narrationSource(geminidsGuide[step].id).catch(() => {});
  const resize = new ResizeObserver(paint);
  resize.observe(stage);
  const timer = setInterval(() => {
    if (!onsite || document.hidden) return;
    updateSky();
    paint();
  }, 60000);
  const hide = () => { voice.pause(); pauseSilentPlayback(); };
  const onVisibility = () => { if (document.hidden) hide(); };
  const onMotionChange = () => {
    updateTrackLabel();
    cancelAnimationFrame(tracker);
    paint();
    playbackFrame();
  };
  reduced.addEventListener("change", onMotionChange);
  window.addEventListener("pagehide", hide);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    disposed = true;
    window.removeEventListener("pagehide", hide);
    document.removeEventListener("visibilitychange", onVisibility);
    reduced.removeEventListener("change", onMotionChange);
    clearInterval(timer);
    cancelAnimationFrame(tracker);
    resize.disconnect();
    look.stop();
    voice.dispose();
  };
}
