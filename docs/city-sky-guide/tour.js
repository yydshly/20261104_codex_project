import { cities } from "./data/cities.js";
import { chapters, observation, overviewNarration } from "./data/tour.js";
import { instant } from "./sky.js";
import { blendCamera, tourCamera, tourScene } from "./tour-visuals.js";
import { createTourObservations, solarTourStops } from "./tour-observations.js";
import { renderMoonOnTour } from "./tour-moon.js";
import { createTourStellarCloseup } from "./tour-light-scenes.js";
import { createTourSaturnSystem } from "./tour-saturn-system.js";
import { createTourSaturnRings } from "./tour-saturn-rings.js";
import { createTourGalaxyScene } from "./tour-galaxy-scene.js";
import { createTourSolarSystemScene } from "./tour-solar-system-scene.js";
import { createTourOuterPlanets } from "./tour-outer-planets.js";
import { createTourStellarDistanceScene } from "./tour-stellar-distance-scene.js";
import { cosmicStops } from "./data/cosmic-scale.js";
import { andromedaDirectionCue, cosmicPositionAt, drawCosmicScale } from "./cosmic-scale-view.js";
import { constellationsById, drawConstellationChart } from "./constellation-view.js";
import { narrationSource } from "./narration.js";
import { claimVoice, releaseVoice } from "./voice-controls.js";

const playbackLabels = {
  ready: "开始完整导览",
  playing: "暂停导览",
  paused: "继续导览",
  complete: "重看导览",
};
const discoveryPlaybackLabels = {
  ready: "开始讲解",
  playing: "暂停讲解",
  paused: "继续讲解",
  complete: "重看这段",
};
const discoveryClip = "planet-discovery";
// The excerpt uses the same time cues as the MiniMax recording it was cut from.
const discoveryOffset = 141.650;
const discoveryFirstFrame = solarTourStops.find(({ focus }) => focus === "uranus").start;
const discoveryLastFrame = solarTourStops.find(({ focus }) => focus === "kuiper").start - 0.7;
const discoveryTitle = "行星是怎么发现的";
const learnLinks = {
  "sky-overview": ["#learn/seasons", "看四季星空"],
  "constellation-patterns": ["#learn/constellations", "查 88 个星座"],
  "bright-stars": ["#learn/stars", "查亮星"],
  "cosmic-scale": ["#learn/scale/explore", "亲手拉远"],
  "moon-phases": ["#learn/solar/moon", "试试月相"],
  "night-shift": ["#calendar", "查看当地天象日历"],
};
const discoverySources = {
  galileo: ["https://brunelleschi.imss.fi.it/telescopiogalileo/etel.asp?c=50434", "查看伽利略手稿档案"],
  huygens: ["https://www.e-rara.ch/zut/content/pageview/965602", "查看惠更斯图版"],
  herschel: ["https://archive.org/details/accountofcomet7121781hers/page/n18/mode/2up", "查看赫歇尔观测报告"],
  "le-verrier": ["https://www.e-rara.ch/download/pdf/18363512.pdf#page=3", "查看预测与观测刊表"],
  bremiker: ["https://www.aip.de/en/news/175th-anniversary-of-the-discovery-of-neptune/", "查看柏林星图档案"],
  galle: ["https://www.e-rara.ch/download/pdf/18363512.pdf#page=2", "查看伽勒两夜观测记录"],
};

function archiveLink(caption, record) {
  if (record) return discoverySources[record];
  if (caption === "ringsHuygens" || caption === "ringsExplore") return discoverySources.huygens;
  if (caption.startsWith("rings")) return discoverySources.galileo;
  if (caption.startsWith("uranus")) return discoverySources.herschel;
  if (["neptuneResidual", "neptunePredict", "neptuneTry", "neptuneDirection"].includes(caption))
    return discoverySources["le-verrier"];
  if (caption === "neptuneSearch") return discoverySources.bremiker;
  if (caption === "neptuneConfirm") return discoverySources.galle;
}

export function createTour({ view, look, redraw, icons }) {
  const $ = (id) => document.getElementById(id);
  const audio = $("tour-audio");
  const speak = $("tour-speak");
  const status = $("tour-audio-status");
  const navigation = $("tour-chapters");
  const recenter = $("tour-recenter");
  const more = $("tour-more");
  const panel = $("tour-panel");
  const caption = $("tour-caption");
  const skyMap = $("sky-map");
  const skyMapTabIndex = skyMap.tabIndex;
  const panorama = skyMap.parentElement;
  const solar = $("tour-solar");
  const moonCanvas = $("tour-moon-canvas");
  const moonPhase = $("tour-moon-phase");
  const moonFraction = $("tour-moon-fraction");
  const cosmic = $("tour-scale");
  const cosmicCanvas = $("tour-scale-canvas");
  const cosmicLabel = $("tour-scale-label");
  const cosmicDistance = $("tour-scale-distance");
  const comparisonPanel = $("tour-comparison");
  const comparisonRows = [$("tour-compare-first"), $("tour-compare-second"), $("tour-compare-third")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const voiceOwner = {};
  let index = 0;
  let snapshot = null;
  let sampleSky = null;
  let playback = "ready";
  let voiceRequest = 0;
  let savedTime = 0;
  let savedDuration = 0;
  let planetDiscovery = false;
  let fullTourPosition;
  let motionFrame = 0;
  let lastPaint = 0;
  let detached = false;
  let exploringScene;
  let returning = null;
  let cut = null;
  let shownOverview = "";
  let shownConstellation = "";
  let stellarScene;
  let saturnSystem;
  let saturnRings;
  let galaxyScene;
  let solarSystemScene;
  let outerPlanetsScene;
  let distanceScene;
  const city = cities.find((item) => item.id === observation.cityId);

  function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }
  function showLocation({ location, comparison }) {
    setText($("tour-place"), location);
    if (comparisonPanel.hidden !== !comparison) comparisonPanel.hidden = !comparison;
    if (!comparison) return;
    const kind = comparison.kind ?? "city";
    if (comparisonPanel.dataset.kind !== kind) comparisonPanel.dataset.kind = kind;
    setText($("tour-compare-title"), comparison.title);
    [comparison.first, comparison.second, comparison.third].forEach((data, i) => {
      const row = comparisonRows[i];
      if (row.hidden !== !data) row.hidden = !data;
      if (!data) return;
      const [label, value] = data;
      setText(row.querySelector("strong"), label);
      setText(row.querySelector("small"), value);
      const active = comparison.active === i;
      if (row.hasAttribute("data-active") === active) return;
      row.toggleAttribute("data-active", active);
      if (active) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    });
  }

  function renderOpeningModels(light, space, rings) {
    if (light?.phase === "star" && light.opacity > 0) {
      stellarScene ||= createTourStellarCloseup(panorama);
      stellarScene.render(light.phase, light.seconds, reduced.matches, light);
    } else stellarScene?.render(null, 0, reduced.matches);
    if (light?.opacity > 0 && light.phase !== "star") {
      saturnSystem ||= createTourSaturnSystem(panorama, { onTake: () => takeOrbit(saturnSystem) });
      saturnSystem.render(light.phase, light.progress, reduced.matches, light);
    } else saturnSystem?.render(null, 0, reduced.matches);
    if (rings?.opacity > 0) {
      saturnRings ||= createTourSaturnRings(panorama, { onTake: () => takeOrbit(saturnRings) });
      saturnRings.render(rings.phase, rings.progress, reduced.matches, rings);
    } else saturnRings?.render(null, 0, reduced.matches);
    const discovery = space?.discovery;
    if (space) {
      // Keep the three layers in stacking order for the two crossfades.
      galaxyScene ||= createTourGalaxyScene(panorama);
      solarSystemScene ||= createTourSolarSystemScene(panorama);
      distanceScene ||= createTourStellarDistanceScene(panorama);
      galaxyScene.render(space.galaxy.phase, space.galaxy.progress, reduced.matches, space.galaxy);
      solarSystemScene.render(space.system.phase, space.system.progress, reduced.matches, space.system);
      if (discovery?.opacity > 0) {
        outerPlanetsScene ||= createTourOuterPlanets(panorama, { onTake: () => takeOrbit(outerPlanetsScene) });
        outerPlanetsScene.render(discovery.phase, discovery.progress, reduced.matches, discovery);
      } else outerPlanetsScene?.render(null, 0, reduced.matches);
      distanceScene.render(space.distance.phase, space.distance.progress, reduced.matches, space.distance);
    } else {
      galaxyScene?.render(null, 0, reduced.matches);
      solarSystemScene?.render(null, 0, reduced.matches);
      outerPlanetsScene?.render(null, 0, reduced.matches);
      distanceScene?.render(null, 0, reduced.matches);
    }
    const interactive = light?.interactive || rings?.interactive || discovery?.interactive;
    const tabIndex = interactive || planetDiscovery ? -1 : skyMapTabIndex;
    if (skyMap.tabIndex !== tabIndex) {
      skyMap.tabIndex = tabIndex;
      if (interactive && document.activeElement === skyMap)
        panorama.querySelector("[data-interactive][tabindex='0']")?.focus({ preventScroll: true });
    }
  }

  chapters.forEach((chapter, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = chapter.name;
    button.onclick = () => {
      if (i !== index) go(i);
    };
    navigation.append(button);
  });

  function setPlayback(state) {
    playback = state;
    speak.dataset.playback = state;
    speak.querySelector("span").textContent = (planetDiscovery ? discoveryPlaybackLabels : playbackLabels)[state];
    updateProgress();
  }
  function updateProgress() {
    const duration = ownsTrack() ? audio.duration : savedDuration;
    const chapterProgress = Number.isFinite(duration) && duration > 0
      ? mediaTime() / duration
      : 0;
    const progress = playback === "ready" ? 0
      : playback === "complete" ? 1
      : planetDiscovery ? chapterProgress : (index + chapterProgress) / chapters.length;
    speak.style.setProperty("--spoken", progress * 100 + "%");
  }
  const clipId = () => planetDiscovery ? discoveryClip : chapters[index].id;
  function ownsTrack() {
    return audio.dataset.chapter === clipId();
  }
  function savePosition() {
    if (!ownsTrack()) return;
    savedTime = audio.currentTime;
    savedDuration = audio.duration;
  }
  function mediaTime() {
    return ownsTrack() ? audio.currentTime : savedTime;
  }
  function cueTime() {
    if (planetDiscovery) {
      return Math.min(discoveryLastFrame, Math.max(discoveryFirstFrame, discoveryOffset + mediaTime()));
    }
    return !ownsTrack() && playback === "ready" ? null : mediaTime();
  }
  function guidedCamera() {
    const chapter = chapters[index];
    const time = cueTime();
    if (chapter.id === "sky-overview") {
      const { sky } = sampleSky(chapter, time, reduced.matches);
      return tourCamera(chapter, time, reduced.matches, sky);
    }
    return time === null ? chapter.camera : tourCamera(chapter, time, reduced.matches);
  }
  function paintMotion(now) {
    if (!detached) {
      const goal = guidedCamera();
      let camera = goal;
      if (returning) {
        const t = Math.min(1, (now - returning.started) / 800);
        camera = blendCamera(returning.view, goal, 1 - (1 - t) ** 3);
        if (t === 1) returning = null;
      }
      Object.assign(view, camera);
    }
    redraw();
  }
  function tick(now) {
    motionFrame = 0;
    if (!snapshot || playback !== "playing" || audio.paused || reduced.matches) return;
    // The media clock drives the show. Cap redundant canvas work on fast displays.
    if (now - lastPaint >= 29) {
      lastPaint = now;
      paintMotion(now);
    }
    motionFrame = requestAnimationFrame(tick);
  }
  function startMotion() {
    if (!motionFrame && !reduced.matches) motionFrame = requestAnimationFrame(tick);
  }
  function stopMotion() {
    cancelAnimationFrame(motionFrame);
    motionFrame = 0;
    returning = null;
  }
  function fadeToScene() {
    if (detached || reduced.matches) return;
    cut?.cancel();
    cut = $("tour-cut").animate([{ opacity: 0.72 }, { opacity: 0 }], {
      duration: 470,
      easing: "ease-out",
    });
  }
  function attachView() {
    detached = false;
    updateRecenter();
  }
  function updateRecenter() {
    recenter.toggleAttribute("data-detached", detached || Boolean(exploringScene));
    const label = exploringScene ? "继续讲解" : detached ? "继续跟随讲解" : "回到讲解视角";
    recenter.title = label;
    setText(recenter.querySelector("span"), label);
  }
  function takeOrbit(scene) {
    if (!snapshot || exploringScene) return;
    exploringScene = scene;
    updateRecenter();
    if (playback === "playing") pauseSpeech();
    else redraw();
  }
  function finishOrbitExploration(immediate = false) {
    if (!exploringScene) return;
    const scene = exploringScene;
    exploringScene = undefined;
    scene.resetView(immediate);
    updateRecenter();
  }
  function continueSpeech() {
    finishOrbitExploration();
    setPlayback("playing");
    playSpeech();
  }
  function resumeView() {
    if (exploringScene) {
      continueSpeech();
      return;
    }
    attachView();
    if (playback === "playing" && !audio.paused && !reduced.matches) {
      look.stop();
      returning = { view: { ...view }, started: performance.now() };
      startMotion();
    } else look.aim({ ...guidedCamera(), duration: 800 });
  }
  async function playSpeech() {
    const request = ++voiceRequest;
    const id = clipId();
    status.textContent = "正在加载旁白…";
    claimVoice(voiceOwner, pauseSpeech);
    try {
      const source = await narrationSource(id);
      if (request !== voiceRequest) return;
      if (!ownsTrack() || audio.error) {
        audio.src = source;
        audio.dataset.chapter = id;
        if (savedTime) audio.currentTime = savedTime;
      }
      await audio.play();
      if (request !== voiceRequest) return;
      status.textContent = "";
      if (!detached) look.stop();
      startMotion();
    } catch (error) {
      if (request !== voiceRequest) return;
      if (planetDiscovery && error.name === "NotAllowedError" && !mediaTime()) {
        pauseSpeech();
        setPlayback("ready");
      } else speechFailed();
    }
  }
  function speechFailed() {
    pauseSpeech();
    status.textContent = planetDiscovery ? "旁白暂时无法播放，点击「继续讲解」重试。"
      : "旁白暂时无法播放，点击「继续导览」重试。";
  }
  function pauseSpeech() {
    if (playback !== "playing") return;
    ++voiceRequest;
    releaseVoice(voiceOwner);
    savePosition();
    audio.pause();
    stopMotion();
    status.textContent = "";
    setPlayback("paused");
    if (snapshot) paintMotion(performance.now());
  }
  function start() {
    if (!snapshot) return;
    setPlayback("playing");
    go(0);
  }
  speak.onclick = () => {
    if (playback === "playing") {
      pauseSpeech();
      return;
    }
    if (playback === "paused") continueSpeech();
    else start();
  };
  audio.onended = () => {
    if (playback !== "playing" || !ownsTrack() || !audio.ended) return;
    if (!planetDiscovery && index + 1 < chapters.length) {
      go(index + 1, true);
      return;
    }
    savePosition();
    releaseVoice(voiceOwner);
    stopMotion();
    paintMotion(performance.now());
    setPlayback("complete");
    status.textContent = planetDiscovery ? "行星发现导览已看完。" : "整场导览已看完。";
  };
  audio.onerror = () => {
    if (playback === "playing" && ownsTrack() && audio.error) speechFailed();
  };
  audio.ontimeupdate = () => {
    if (!ownsTrack()) return;
    updateProgress();
    if (snapshot && reduced.matches) paintMotion(performance.now());
  };
  recenter.onclick = resumeView;
  more.addEventListener("click", () => {
    if (more.target === "_blank") pauseSpeech();
  });
  reduced.addEventListener("change", () => {
    if (!snapshot) return;
    stopMotion();
    cut?.cancel();
    look.stop();
    paintMotion(performance.now());
    if (playback === "playing" && !audio.paused) startMotion();
  });

  function go(next, preserveView = false) {
    const change = next !== index;
    finishOrbitExploration(true);
    if (!preserveView) attachView();
    index = next;
    savedTime = savedDuration = 0;
    ++voiceRequest;
    audio.pause();
    stopMotion();
    status.textContent = "";
    audio.removeAttribute("src");
    audio.load();
    delete audio.dataset.chapter;
    updateProgress();
    showChapter(change);
    if (playback === "playing") playSpeech();
  }
  function showChapter(change) {
    const chapter = chapters[index];
    narrationSource(clipId()).catch(() => {});
    const next = planetDiscovery ? null : chapters[index + 1];
    if (next) narrationSource(next.id).catch(() => {});
    $("tour-title").textContent = planetDiscovery ? discoveryTitle : chapter.title;
    panel.setAttribute("aria-label", planetDiscovery ? discoveryTitle : "星空导览");
    const opening = chapter.id === "sky-overview";
    panel.toggleAttribute("data-opening", opening);
    setText(caption, opening ? overviewNarration.horizon : chapter.narration);
    if (!opening) renderOpeningModels();
    $("tour-local").hidden = planetDiscovery || Boolean(next);
    $("tour-return-solar").hidden = !planetDiscovery;
    $("tour-calendar-link").hidden = planetDiscovery;
    const link = learnLinks[chapter.id];
    more.toggleAttribute("data-calendar-preview", link?.[0] === "#calendar");
    if (more.hasAttribute("data-calendar-preview")) more.setAttribute("aria-haspopup", "dialog");
    else more.removeAttribute("aria-haspopup");
    more.hidden = planetDiscovery || !link;
    more.removeAttribute("target");
    more.removeAttribute("rel");
    if (link) {
      more.href = link[0];
      more.textContent = link[1];
    }
    solar.hidden = chapter.id !== "moon-phases";
    cosmic.hidden = chapter.id !== "cosmic-scale";
    const diagram = !solar.hidden || !cosmic.hidden;
    $("tour-hud").hidden = diagram;
    if (diagram) comparisonPanel.hidden = true;
    shownOverview = "";
    shownConstellation = "";
    navigation.hidden = planetDiscovery;
    if (!planetDiscovery) {
      Array.from(navigation.children).forEach((button, i) => {
        if (i === index) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      });
    }
    if (!detached) {
      look.stop();
      if (change) fadeToScene();
    }
    paintMotion(performance.now());
  }
  return {
    start,
    prepare() {
      narrationSource(chapters[0].id).catch(() => {});
    },
    enter({ planetDiscovery: focused = false } = {}) {
      if (snapshot) return;
      if (focused !== planetDiscovery) {
        if (focused) fullTourPosition = { index, savedTime, savedDuration, playback };
        const position = focused ? null : fullTourPosition;
        planetDiscovery = focused;
        index = position?.index ?? 0;
        savedTime = position?.savedTime ?? 0;
        savedDuration = position?.savedDuration ?? 0;
        status.textContent = "";
        attachView();
        setPlayback(position?.playback ?? "ready");
      }
      snapshot = { ...view };
      sampleSky ||= createTourObservations(instant(observation.day, observation.minutes), city);
      $("sky").classList.add("tour-mode");
      $("tour-hud").hidden = panel.hidden = false;
      showChapter(false);
      icons();
    },
    leave() {
      if (!snapshot) return;
      pauseSpeech();
      cut?.cancel();
      look.stop();
      Object.assign(view, snapshot);
      snapshot = null;
      $("sky").classList.remove("tour-mode");
      $("tour-hud").hidden = panel.hidden = true;
      finishOrbitExploration(true);
      stellarScene?.dispose();
      stellarScene = undefined;
      saturnSystem?.dispose();
      saturnSystem = undefined;
      saturnRings?.dispose();
      saturnRings = undefined;
      skyMap.tabIndex = skyMapTabIndex;
      galaxyScene?.dispose();
      galaxyScene = undefined;
      solarSystemScene?.dispose();
      solarSystemScene = undefined;
      outerPlanetsScene?.dispose();
      outerPlanetsScene = undefined;
      distanceScene?.dispose();
      distanceScene = undefined;
      comparisonPanel.hidden = true;
      solar.hidden = true;
      cosmic.hidden = true;
    },
    pauseSpeech,
    takeView() {
      if (planetDiscovery || detached) return;
      detached = true;
      returning = null;
      updateRecenter();
    },
    render() {
      const chapter = chapters[index];
      const seconds = cueTime();
      if (!solar.hidden) {
        renderMoonOnTour(moonCanvas, moonPhase, moonFraction, seconds, reduced.matches);
        return null;
      }
      if (!cosmic.hidden) {
        if (seconds >= andromedaDirectionCue) {
          setText(cosmicLabel, "从地球看 · 仙女座");
          setText(cosmicDistance, "M31 的方向");
          drawConstellationChart(cosmicCanvas, constellationsById.get("And"));
          return null;
        }
        const position = cosmicPositionAt(seconds ?? 0, reduced.matches);
        const stage = cosmicStops[Math.round(position)];
        setText(cosmicLabel, stage.title);
        setText(cosmicDistance, stage.distanceLabel);
        drawCosmicScale(cosmicCanvas, position);
        return null;
      }
      const current = sampleSky(chapter, seconds, reduced.matches);
      if (current.constellation && current.constellation.id !== shownConstellation) {
        if (shownConstellation && current.constellation.id === "Cru") fadeToScene();
        shownConstellation = current.constellation.id;
      }
      const scene = tourScene(chapter, current, seconds, reduced.matches);
      if (current.overview) {
        const { phase, season, caption: beat } = current.overview;
        setText(caption, overviewNarration[beat]);
        const archive = archiveLink(beat, scene.spaceModel?.discovery?.record);
        const shot = (archive?.[0] ?? phase) + "/" + season.id;
        if (shot !== shownOverview) {
          if (shownOverview && (phase === "season" || phase === "patterns")) fadeToScene();
          shownOverview = shot;
          more.hidden = planetDiscovery && !archive;
          more.href = archive?.[0] ?? (phase === "season" ? "#learn/seasons/" + season.id : "#learn/seasons");
          setText(more, archive?.[1] ?? learnLinks[chapter.id][1]);
          if (archive) {
            more.target = "_blank";
            more.rel = "noopener noreferrer";
          } else {
            more.removeAttribute("target");
            more.removeAttribute("rel");
          }
        }
      }
      const light = detached ? undefined : scene.lightModel;
      const space = detached ? undefined : scene.spaceModel;
      const rings = detached ? undefined : scene.ringModel;
      renderOpeningModels(light, space, rings);
      const model = light ?? rings ?? space;
      if (model?.opacity >= 0.65) {
        showLocation({ location: exploringScene && model.interactive ? "已暂停 · 拖动查看" : model.location });
        if (model.opacity === 1 && !model.keepSky) return null;
        return scene;
      }
      showLocation(scene.comparison ? { location: current.location, comparison: scene.comparison } : current);
      return scene;
    },
  };
}
