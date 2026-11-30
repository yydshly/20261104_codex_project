import { planetFacts } from "./data/solar.js";
import { starProfiles } from "./data/star-profiles.js";
import { clamp, wrap } from "./perspective.js";
import { catalog, direction, makeSky, starAt } from "./sky.js";
import { orientationFromEvent } from "./phone-sky-orientation.js";
import { createPhoneSkyVoice, phoneSkyDirection } from "./phone-sky-voice.js";
import { drawPhoneSky, phoneSkyCandidates, phoneSkyFinding, phoneSkyObjects } from "./phone-sky-field.js";
import { renderStarInsight } from "./star-insight.js";

const profiles = new Map(starProfiles.map((profile) => [profile.id, profile]));
const shortAngle = (angle) => wrap(angle + 180) - 180;
const bodyName = (body) => body.name || "HIP " + body.id;
const skyBearing = (az) => direction(az) + " " + Math.round(az) % 360 + "°";
const clock = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
const getScreenAngle = () => window.screen.orientation?.angle ?? window.orientation ?? 0;
const voicePause = 6000;
const calibrationTiltTolerance = 5;
const calibrationMaxAltitude = 82;

export function createPhoneSky({ getCity, onPhoto, onBeforeOpen }) {
  const element = (key) => document.getElementById("phone-sky-" + key);
  const dialog = document.getElementById("phone-sky");
  const video = element("video"), canvas = element("map"), stage = element("stage");
  const candidateList = element("candidates"), markers = element("marks");
  const calibration = element("calibration"), anchor = element("anchor");
  const voice = createPhoneSkyVoice();
  const markerButtons = new Map();
  let session = 0, cameraRequest = 0, positionRequest = 0, frame = 0, timer = 0, sensorTimer = 0;
  let city, liveLocation, scene, bodies, manual, pose, raw, compassOffset, compassAccuracy, starOffset;
  let stream, cameraPending, follow, sensorSeen, absoluteEvents, selection, destination, spokenAt, lastSpoken;
  let planned, plannedBody;
  let insightId, disposeInsight;
  let candidateKey = "", anchorListKey = "", calibrationNotice = "";
  let cameraStatus = "", positionStatus = "", sensorStatus = "", voiceStatus = "";
  let drag;

  function status() {
    const daylight = scene?.sunAlt >= 0 ? "白昼星位仅供对照。" : "";
    element("status").textContent = [sensorStatus, cameraStatus, positionStatus, daylight, voiceStatus]
      .filter(Boolean).join(" ");
  }

  function refreshSky() {
    const now = new Date();
    scene = makeSky(now, city);
    bodies = phoneSkyObjects(scene);
    if (planned) {
      plannedBody = resolvePlannedBody(scene, now);
      element("plan-name").textContent = plannedName();
      element("record").disabled = !plannedBody || typeof planned.onRecord !== "function";
      element("target-pointing").hidden = !plannedBody;
      if (plannedBody) {
        const { az, alt } = plannedBody;
        element("target-bearing").textContent = "方位 " + skyBearing(az);
        element("target-elevation").textContent = (alt < 0 ? "地平线下 " : "仰角 ") + Math.round(Math.abs(alt)) + "°";
      }
    }
    element("place").textContent = (liveLocation ? "设备定位" : city.name + " · 城市坐标") +
      " · 此刻 " + clock.format(now) + "（设备时间）";
    if (!calibration.hidden) populateAnchors();
    pickFrame();
  }

  function resolvePlannedBody(sky, time) {
    const id = planned.targetId;
    return sky.byId.get(id) ?? sky.planets.find((body) => body.id === id) ??
      (catalog.has(id) ? { ...catalog.get(id), ...starAt(id, time, city), kind: "恒星" } : null);
  }

  function plannedName() {
    return planned.targetName || (plannedBody ? bodyName(plannedBody) : "所选天体");
  }

  function populateAnchors() {
    const options = scene.visible.filter(({ name }) => name).sort((a, b) =>
      Number(b.id === "Moon") - Number(a.id === "Moon") || a.mag - b.mag);
    const key = options.map(({ id }) => id).join(",");
    if (anchorListKey === key) return;
    anchorListKey = key;
    const selected = anchor.value;
    const option = (value, text) => {
      const entry = document.createElement("option");
      entry.value = value;
      entry.textContent = text;
      return entry;
    };
    anchor.replaceChildren(
      option("", options.length ? "选择天体" : "当前无可选天体"),
      ...options.map((body) => option(String(body.id), `${bodyName(body)} · ${body.kind}`)),
    );
    if (options.some(({ id }) => String(id) === selected)) anchor.value = selected;
    else calibrationNotice = "";
  }

  function calibrationBody() {
    return scene.byId.get(Number(anchor.value) || anchor.value);
  }

  function updateCalibration() {
    if (calibration.hidden) return;
    const body = calibrationBody();
    const ready = follow && raw;
    element("align").disabled = !ready || !body;
    let hint = calibrationNotice;
    if (!ready) hint = "启用朝向并稍微转动手机。收到姿态后才能确认校准。";
    else if (!body) hint = "选好后，把你在天空认出的天体移到准星中央。";
    else if (!hint) {
      const name = bodyName(body);
      hint = video.hidden ? `将手机背面对准${name}再确认。也可开启相机，用准星对准。` :
        `将${name}移到准星中央，保持手机稳定，再确认校准。`;
      hint += "校准只调整水平方向。";
    }
    if (element("align-hint").textContent !== hint) element("align-hint").textContent = hint;
  }

  function clearInsight() {
    disposeInsight?.();
    disposeInsight = undefined;
    insightId = undefined;
    element("insight").replaceChildren();
  }

  function showDetails() {
    const body = scene.byId.get(selection);
    element("detail").hidden = !body;
    if (!body) {
      if (insightId !== undefined) clearInsight();
      return;
    }
    const profile = profiles.get(body.id);
    element("name").textContent = bodyName(body);
    const position = skyBearing(body.az) + " · 仰角 " + Math.round(body.alt) + "°";
    element("meta").textContent = [body.kind, profile?.constellation, profile?.distance, position].filter(Boolean).join(" · ");
    element("intro").textContent = profile?.description ?? (body.id === "Moon"
      ? "月球反射太阳光。现在受光的月面约有 " + Math.round(scene.moonFraction * 100) + "% 从地球可见。"
      : planetFacts[body.id]?.description ?? "这是一颗星表收录的恒星。视星等约 " + body.mag.toFixed(1) + "，数值越小，看起来越亮。");
    const link = element("profile");
    link.hidden = !profile && body.kind === "恒星";
    link.textContent = profile ? "查看恒星档案" : "了解月球与行星";
    link.href = profile ? "#learn/stars/" + body.id : body.id === "Moon" ? "#learn/solar/moon" : "#learn/solar";
    if (body.id !== insightId) {
      clearInsight();
      insightId = body.id;
      disposeInsight = renderStarInsight(element("insight"), body, { source: "sky", showSummary: false });
    }
  }

  function select(id) {
    selection = id;
    showDetails();
    element("detail").scrollIntoView({ block: "nearest" });
    pickFrame();
  }

  function showCandidates(candidates) {
    const key = candidates.map(({ body }) => body.id).join(",") + ":" + selection;
    if (key === candidateKey) return;
    candidateKey = key;
    const focused = document.activeElement?.dataset.bodyId;
    candidateList.replaceChildren();
    if (!candidates.length) {
      const empty = document.createElement("p");
      empty.className = "phone-sky-empty";
      empty.textContent = !follow || pose || video.hidden
        ? "准星附近没有合适的候选。试着转向另一片天空。"
        : "取得可用朝向后，这里会显示候选。";
      candidateList.append(empty);
      return;
    }
    for (const { body } of candidates) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "phone-sky-candidate";
      button.dataset.bodyId = body.id;
      button.setAttribute("aria-pressed", String(body.id === selection));
      const title = document.createElement("strong"), label = document.createElement("small");
      title.textContent = bodyName(body);
      label.textContent = body.kind;
      button.append(title, label);
      button.onclick = () => select(body.id);
      candidateList.append(button);
      if (focused === button.dataset.bodyId) button.focus({ preventScroll: true });
    }
  }

  function showMarkers(points) {
    const visible = new Set(points.map(({ body }) => body.id));
    for (const [id, button] of markerButtons) {
      if (!visible.has(id)) {
        button.remove();
        markerButtons.delete(id);
      }
    }
    for (const { body, x, y } of points) {
      let button = markerButtons.get(body.id);
      if (!button) {
        button = document.createElement("button");
        button.className = "phone-sky-mark";
        button.type = "button";
        const name = document.createElement("span");
        name.textContent = bodyName(body);
        button.append(name);
        button.onclick = () => select(body.id);
        markerButtons.set(body.id, button);
        markers.append(button);
      }
      button.style.left = x + "%";
      button.style.top = y + "%";
      button.setAttribute("aria-pressed", String(body.id === selection));
    }
  }

  function currentPointing() {
    return follow && pose ? pose : video.hidden ? manual : null;
  }

  function guideTarget() {
    return planned ? plannedBody : scene.byId.get(destination);
  }

  function guidance(view, body) {
    if (!body) return planned ? "暂时无法计算计划目标的现场位置。" : "所选目标已低于地平线，可以另选一颗。";
    if (body.alt < 0) return `此刻在地平线下约 ${Math.round(-body.alt)}°，可以记录现场情况。`;
    if (!view || (planned && view === manual)) return "等手机取得可用朝向，再按提示转动。";
    const hint = phoneSkyDirection(view.az, view.alt, body.az, body.alt);
    if (hint === "已对准目标" && view !== manual && starOffset == null) return "接近目标的推算位置";
    return view === manual ? hint.replace("抬高手机", "抬高视角").replace("放低手机", "放低视角") : hint;
  }

  function sayDirection(body, message) {
    if (!body || !message) return;
    spokenAt = performance.now();
    lastSpoken = message;
    const name = planned ? plannedName() : bodyName(body);
    if (!voice.speak("去找" + name + "。" + message + "。")) {
      voiceStatus = "当前设备的语音不可用，可以看文字提示。";
      status();
    } else if (voiceStatus) {
      voiceStatus = "";
      status();
    }
  }

  function updateGuide(view) {
    if (!planned && destination == null) return;
    const body = guideTarget();
    const message = guidance(view, body);
    const name = planned ? plannedName() : body && bodyName(body);
    const text = (name ? name + " · " : "") + message;
    if (element("instruction").textContent !== text) {
      element("instruction").textContent = text;
      element("cue").textContent = text;
    }
    element("speak").disabled = !body || !voice.supported || Boolean(planned && (body.alt < 0 || !follow || !pose));
    if (!planned && follow && pose && performance.now() - spokenAt >= voicePause && message !== lastSpoken) {
      // Announce only materially new instructions while one destination is active.
      sayDirection(body, message);
    }
  }

  function render() {
    frame = 0;
    if (!dialog.open || !scene) return;
    const view = currentPointing();
    const active = follow && pose;
    element("heading").textContent = view
      ? (active ? "手机指向 " : "当前视角 ") + skyBearing(view.az) +
        " · " + (view.alt < 0 ? "俯角 " : "仰角 ") + Math.round(Math.abs(view.alt)) + "°"
      : "等待朝向";
    element("mode").textContent = video.hidden
      ? active ? "星图推算 · 手机跟随" : "星图推算 · 手动查看"
      : "星图推算 · 镜头位置为近似";
    updateCalibration();
    element("center").disabled = !view;
    element("next").disabled = !view;
    const candidates = view ? phoneSkyCandidates(bodies, view) : [];
    showCandidates(candidates);
    const target = guideTarget();
    const marked = [...new Set([target?.alt >= 0 ? target : null, ...candidates.map(({ body }) => body).slice(0, 3)].filter(Boolean))];
    showMarkers(drawPhoneSky(canvas, video, view, bodies, marked, scene.sunAlt));
    updateGuide(view);
  }

  function pickFrame() {
    if (!frame && dialog.open) frame = requestAnimationFrame(render);
  }

  function orientation(event) {
    if (absoluteEvents && event.type !== "deviceorientationabsolute") return;
    const angle = getScreenAngle();
    const measurement = orientationFromEvent(event, angle);
    if (!measurement) return;
    const relative = orientationFromEvent({ alpha: event.alpha, beta: event.beta, gamma: event.gamma }, angle);
    if (measurement.absolute) {
      absoluteEvents = event.type === "deviceorientationabsolute";
      // WebKit supplies the magnetic bearing. Allow for local magnetic declination.
      compassAccuracy = measurement.accuracy == null ? null : measurement.accuracy + 8;
      if (relative) compassOffset = shortAngle(measurement.az - relative.az);
    }
    raw = relative ?? measurement;
    const offset = starOffset ?? compassOffset;
    const headingAvailable = offset != null || measurement.absolute;
    if (!headingAvailable) {
      const text = "暂未取得罗盘方向。可稍微抬高手机，或打开「校准朝向」选一颗已知天体。";
      if (sensorStatus !== text) {
        sensorStatus = text;
        status();
      }
      pickFrame();
      return;
    }
    sensorSeen = true;
    clearTimeout(sensorTimer);
    const next = {
      az: offset != null && relative ? wrap(relative.az + offset) : measurement.az,
      alt: raw.alt,
      roll: raw.roll,
      accuracy: starOffset != null ? 5 : compassAccuracy,
    };
    if (pose && Math.abs(shortAngle(next.az - pose.az)) < 6 && Math.abs(next.alt - pose.alt) < 6) {
      next.az = wrap(pose.az + shortAngle(next.az - pose.az) * 0.44);
      next.alt = pose.alt + (next.alt - pose.alt) * 0.44;
      next.roll = shortAngle(pose.roll + shortAngle(next.roll - pose.roll) * 0.44);
    }
    pose = next;
    const text = starOffset != null ? "已用天体校准。请核对准星附近的候选。" :
      (next.accuracy ?? 0) >= 14 ? "手机朝向误差较大。请比较候选，或对准一颗已知天体校准。" :
        "转动手机环视，点选候选查看天体介绍。";
    if (sensorStatus !== text) {
      sensorStatus = text;
      status();
    }
    pickFrame();
  }

  function disableFollow() {
    clearTimeout(sensorTimer);
    window.removeEventListener("deviceorientationabsolute", orientation);
    window.removeEventListener("deviceorientation", orientation);
    follow = false;
    if (pose) manual = { ...pose, roll: 0, accuracy: 7 };
    element("follow").textContent = "启用朝向";
    element("follow").setAttribute("aria-pressed", "false");
  }

  async function enableFollow() {
    if (follow) {
      disableFollow();
      sensorStatus = "已暂停朝向跟随。关闭相机后可手动拖动星图。";
      status();
      pickFrame();
      return;
    }
    const sensor = window.DeviceOrientationEvent;
    if (!sensor || !window.isSecureContext) {
      sensorStatus = "此浏览环境无法读取手机朝向，可使用手动星图。";
      status();
      return;
    }
    const token = session;
    const button = element("follow");
    button.disabled = true;
    sensorStatus = "正在读取手机朝向。";
    status();
    try {
      if (typeof sensor.requestPermission === "function" && await sensor.requestPermission(true) !== "granted") {
        throw new Error("orientation denied");
      }
      if (token !== session) return;
      follow = true;
      pose = raw = compassOffset = starOffset = undefined;
      compassAccuracy = null;
      sensorSeen = false;
      absoluteEvents = false;
      window.addEventListener("deviceorientationabsolute", orientation);
      window.addEventListener("deviceorientation", orientation);
      button.textContent = "暂停朝向";
      button.setAttribute("aria-pressed", "true");
      sensorTimer = setTimeout(() => {
        if (!sensorSeen && !raw) {
          sensorStatus = "暂未收到手机朝向。可检查权限，或关闭相机后手动查看星图。";
          status();
        }
      }, 2200);
    } catch {
      if (token === session) sensorStatus = "朝向权限未开启，仍可手动查看星图。";
    } finally {
      if (token === session) {
        button.disabled = false;
        status();
        pickFrame();
      }
    }
  }

  function stopCamera() {
    ++cameraRequest;
    cameraPending = false;
    const previous = stream;
    stream = undefined;
    previous?.getTracks().forEach((track) => track.stop());
    video.pause();
    video.srcObject = null;
    video.hidden = true;
    element("camera").textContent = "开启相机";
    element("camera").setAttribute("aria-pressed", "false");
    if (dialog.open) pickFrame();
  }

  async function startCamera() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      cameraStatus = "相机需要浏览器支持和 HTTPS。";
      status();
      return;
    }
    const request = ++cameraRequest;
    const button = element("camera");
    cameraPending = true;
    cameraStatus = "正在开启后置相机。";
    button.textContent = "取消相机";
    status();
    try {
      const acquired = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { exact: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
      });
      if (request !== cameraRequest || !dialog.open) {
        acquired.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = acquired;
      video.srcObject = acquired;
      await video.play();
      if (request !== cameraRequest || !dialog.open) return;
      video.hidden = false;
      button.textContent = "关闭相机";
      button.setAttribute("aria-pressed", "true");
      cameraStatus = "";
      acquired.getVideoTracks().forEach((track) => track.addEventListener("ended", () => {
        if (stream !== acquired) return;
        stopCamera();
        cameraStatus = "相机已断开，已回到星图。";
        status();
      }, { once: true }));
    } catch (error) {
      if (request !== cameraRequest || !dialog.open) return;
      stopCamera();
      cameraStatus = error?.name === "NotAllowedError"
        ? "相机权限未开启，仍可查看星图。"
        : "无法开启后置相机，仍可查看星图。";
    } finally {
      if (request === cameraRequest) cameraPending = false;
      if (dialog.open) {
        status();
        pickFrame();
      }
    }
  }

  function usePosition() {
    if (!window.isSecureContext || !navigator.geolocation) {
      positionStatus = "当前无法定位，暂用观星台城市。";
      status();
      return;
    }
    const request = ++positionRequest;
    const button = element("position");
    button.disabled = true;
    positionStatus = "正在获取当前位置。";
    status();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== positionRequest || !dialog.open) return;
      city = {
        id: "device", name: "我的位置", lat: coords.latitude, lon: coords.longitude,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
      liveLocation = true;
      positionStatus = "";
      button.textContent = "更新定位";
      button.disabled = false;
      refreshSky();
      showDetails();
      status();
    }, () => {
      if (request !== positionRequest || !dialog.open) return;
      positionStatus = liveLocation ? "暂未更新定位，沿用上次定位。" : "暂未取得定位，使用观星台城市。";
      button.disabled = false;
      status();
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 });
  }

  function startGuide() {
    if (planned) return;
    const view = currentPointing();
    if (!view) return;
    const body = phoneSkyFinding(bodies, view, selection);
    if (!body) {
      voiceStatus = "当前地平线上没有合适的下一个目标。";
      status();
      return;
    }
    destination = body.id;
    element("guide").hidden = element("cue").hidden = false;
    sayDirection(body, guidance(view, body));
    stage.scrollIntoView({ block: "start" });
    pickFrame();
  }

  function stopGuide() {
    voice.stop();
    destination = null;
    voiceStatus = "";
    element("guide").hidden = element("cue").hidden = !planned;
    status();
    pickFrame();
  }

  function open(goal) {
    if (dialog.open) return;
    const token = ++session;
    planned = goal?.targetId != null ? { ...goal, targetId: Number(goal.targetId) || goal.targetId } : null;
    city = planned?.city ?? getCity();
    liveLocation = city.id === "device";
    selection = destination = pose = raw = undefined;
    cameraStatus = positionStatus = sensorStatus = voiceStatus = "";
    calibrationNotice = "";
    anchor.value = "";
    calibration.hidden = true;
    element("calibrate").setAttribute("aria-expanded", "false");
    candidateKey = "";
    candidateList.replaceChildren();
    showMarkers([]);
    element("position").textContent = "使用当前位置";
    element("position").disabled = element("follow").disabled = false;
    element("detail").hidden = true;
    element("plan").hidden = element("guide").hidden = element("cue").hidden = !planned;
    element("next").hidden = Boolean(planned);
    element("record").hidden = typeof planned?.onRecord !== "function";
    onBeforeOpen?.();
    dialog.showModal();
    stage.focus({ preventScroll: true });
    refreshSky();
    const first = plannedBody?.alt >= 0 ? plannedBody : scene.targets[0];
    manual = { az: first?.az ?? 0, alt: first?.alt ?? 20, roll: 0, accuracy: 7 };
    enableFollow();
    const positionBeforeCamera = positionRequest;
    startCamera().then(() => {
      if (dialog.open && session === token && positionRequest === positionBeforeCamera) usePosition();
    });
    timer = setInterval(() => {
      refreshSky();
      showDetails();
      status();
    }, 15000);
  }

  function recordGoal() {
    if (!dialog.open || typeof planned?.onRecord !== "function") return;
    const observedAt = new Date();
    const body = resolvePlannedBody(makeSky(observedAt, city), observedAt);
    if (!body) return;
    const onRecord = planned.onRecord;
    const record = {
      city: { ...city }, observedAt, targetId: body.id, targetName: plannedName(), az: body.az, alt: body.alt,
      locationSource: liveLocation ? "device" : "city",
      ...(follow && pose ? { view: { ...pose } } : {}),
    };
    close();
    onRecord(record);
  }

  function cleanup() {
    ++session;
    ++positionRequest;
    clearInterval(timer);
    cancelAnimationFrame(frame);
    frame = 0;
    drag = undefined;
    disableFollow();
    stopCamera();
    voice.stop();
    clearInsight();
    planned = plannedBody = null;
  }

  function close() {
    if (!dialog.open) return;
    dialog.close();
    cleanup();
  }

  element("close").onclick = close;
  dialog.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    if (link.hash === "#learn/photo") {
      onPhoto?.({
        city,
        targetId: planned?.targetId ?? selection,
        plan: planned,
      });
    }
    close();
  });
  element("record").onclick = recordGoal;
  element("position").onclick = usePosition;
  element("follow").onclick = enableFollow;
  element("center").onclick = () => {
    const selected = candidateList.querySelector("button");
    if (selected) selected.focus();
    else stage.focus();
  };
  element("next").onclick = startGuide;
  element("speak").onclick = () => {
    const body = guideTarget();
    sayDirection(body, guidance(currentPointing(), body));
  };
  element("stop").onclick = stopGuide;
  element("camera").onclick = () => {
    if (stream || cameraPending) {
      stopCamera();
      cameraStatus = "";
      status();
    } else startCamera();
  };
  element("calibrate").onclick = (event) => {
    calibration.hidden = !calibration.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!calibration.hidden));
    if (calibration.hidden) return;
    populateAnchors();
    updateCalibration();
    anchor.focus();
  };
  anchor.onchange = () => {
    calibrationNotice = "";
    updateCalibration();
  };
  element("align").onclick = () => {
    const body = calibrationBody();
    if (!body || !follow || !raw) return;
    if (body.alt > calibrationMaxAltitude || Math.abs(raw.alt) > calibrationMaxAltitude) {
      calibrationNotice = "手机或目标太接近天顶。请选一颗低一点的天体，再将它移到准星中央。";
      updateCalibration();
      return;
    }
    const tiltDifference = Math.abs(body.alt - raw.alt);
    if (tiltDifference > calibrationTiltTolerance) {
      calibrationNotice = `确认时仰角相差约 ${Math.round(tiltDifference)}°。请将目标移到准星中央，再确认。`;
      updateCalibration();
      return;
    }
    starOffset = shortAngle(body.az - raw.az);
    pose = { az: body.az, alt: raw.alt, roll: raw.roll, accuracy: 5 };
    selection = body.id;
    showDetails();
    calibrationNotice = `已参考${bodyName(body)}校准水平方向。可以转动手机，再回到它的位置核对。`;
    sensorStatus = "已用天体校准。请核对准星附近的候选。";
    status();
    pickFrame();
  };
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  video.addEventListener("resize", pickFrame);
  new ResizeObserver(pickFrame).observe(stage);
  window.addEventListener("pagehide", close);
  document.addEventListener("visibilitychange", () => {
    if (!dialog.open || !document.hidden) return;
    if (stream || cameraPending) {
      stopCamera();
      cameraStatus = "相机已暂停，返回后可重新开启。";
    }
    voice.stop();
    stopGuide();
  });

  function moveManual(dx, dy) {
    if (!video.hidden) return;
    if (follow) {
      disableFollow();
      sensorStatus = "已切到手动星图。";
      status();
    }
    manual.az = wrap(manual.az + dx);
    manual.alt = clamp(manual.alt + dy, -70, 89);
    pickFrame();
  }
  stage.addEventListener("pointerdown", (event) => {
    if (!video.hidden || event.button !== 0 || event.target.closest("button")) return;
    stage.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  stage.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.id) return;
    moveManual((drag.x - event.clientX) * 0.2, (event.clientY - drag.y) * 0.2);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  stage.addEventListener("lostpointercapture", () => { drag = undefined; });
  stage.addEventListener("keydown", (event) => {
    if (!video.hidden || event.target !== stage) return;
    const move = { ArrowLeft: [-7, 0], ArrowRight: [7, 0], ArrowUp: [0, 7], ArrowDown: [0, -7] }[event.key];
    if (!move) return;
    event.preventDefault();
    moveManual(...move);
  });

  return { open, close };
}
