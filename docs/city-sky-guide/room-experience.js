import { betelgeusePractice } from "./betelgeuse-observation.js";
import { roomBetelgeuse, roomCues, roomStars } from "./data/room-betelgeuse.js";
import { narrationSource } from "./narration.js";
import { createRoomView } from "./room-stars.js";
import { makeSky } from "./sky.js";
import { createVoicePlayer } from "./voice-controls.js";

export const roomBetelgeuseRoute = "room/betelgeuse";

export function renderRoomExperience(host, city) {
  const practice = betelgeusePractice(city);
  host.innerHTML = `
    <header class="room-heading">
      <a class="room-return" href="#sky/practice/betelgeuse">← 返回参宿四星图</a>
      <h1>房间星空</h1>
      <p class="room-stamp"></p>
    </header>
    <div class="room-layout">
      <figure class="room-preview" aria-label="天花板和墙面的星点模拟">
        <canvas tabindex="0" role="img" aria-label="枕头视角的三维房间星空。拖动或用方向键环视。"></canvas>
        <figcaption class="room-view-note"><span>房间模拟 · 枕头视角</span><button type="button" class="soft-button room-reset">回到猎户座</button></figcaption>
      </figure>
      <div class="room-player">
        <h2>在房间里找参宿四</h2>
        <p class="room-caption" aria-live="polite">跟着旁白看四颗星依次亮起。</p>
        <div class="room-actions">
          <button class="gold-button room-play" type="button">开始体验</button>
          <button class="soft-button room-stop" type="button" hidden>结束</button>
        </div>
        <label class="room-option"><input type="checkbox" class="room-music" checked>轻音乐</label>
        <label class="room-option room-device-option" hidden><input type="checkbox" class="room-device">联动本地灯点</label>
        <p class="room-state" role="status"></p>
        <div class="room-channels" role="group" aria-label="测试逐颗亮星"></div>
        <p class="room-device-state">当前为屏幕模拟</p>
      </div>
    </div>`;

  const find = (selector) => host.querySelector(selector);
  const preview = find(".room-preview");
  const model = createRoomView(preview.querySelector("canvas"), makeSky(practice.time, practice.city), roomStars);
  const time = new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "short", timeStyle: "short", timeZone: practice.city.timeZone ?? "Asia/Shanghai", hourCycle: "h23",
  }).format(practice.time);
  find(".room-stamp").textContent = `${practice.city.name} · ${time}${practice.example ? " · 冬夜示例" : " · 今晚观测时段"}`;
  find(".room-reset").onclick = model.reset;
  const caption = find(".room-caption");
  const play = find(".room-play");
  const stop = find(".room-stop");
  const state = find(".room-state");
  const musicToggle = find(".room-music");
  const deviceToggle = find(".room-device");
  const deviceState = find(".room-device-state");
  const music = createRoomMusic();
  const lights = createRoomLightClient((message) => { deviceState.textContent = message; });
  const buttons = new Map(roomStars.map((star) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "soft-button room-channel";
    button.setAttribute("aria-pressed", "false");
    button.textContent = star.name;
    const surface = document.createElement("small");
    surface.textContent = model.surfaceName(star.key);
    button.append(surface);
    button.onclick = () => {
      if (voice.getState().state === "playing" || voice.getState().state === "loading") voice.pause();
      clearTimeout(tail);
      music.quiet();
      lastCue = -1;
      mark(star.key);
      caption.textContent = `${star.name} · ${surface.textContent}`;
      stop.hidden = false;
    };
    find(".room-channels").append(button);
    return [star.key, button];
  }));

  let frame = 0;
  let tail = 0;
  let lastCue = -1;
  let disposed = false;
  let activeLight = "off";

  function mark(key, light = key ?? "rest") {
    preview.dataset.activeStar = key ?? "";
    model.focus(key);
    for (const [name, button] of buttons) button.setAttribute("aria-pressed", String(key === name));
    activeLight = light;
    if (deviceToggle.checked) lights.apply(light);
  }

  function sync() {
    const { state: playback, currentTime } = voice.getState();
    if (playback !== "playing") return;
    const index = roomCues.findLastIndex(({ at }) => currentTime >= at);
    if (index >= 0 && index !== lastCue) {
      lastCue = index;
      const cue = roomCues[index];
      mark(cue.key);
      caption.textContent = cue.text;
    }
    frame = requestAnimationFrame(sync);
  }

  const voice = createVoicePlayer({
    loadingTimeout: 10000,
    onChange({ state: playback }) {
      cancelAnimationFrame(frame);
      play.textContent = { loading: "暂停", playing: "暂停", paused: "继续体验", error: "重试旁白", ended: "再听一次" }[playback] ?? "开始体验";
      stop.hidden = playback === "idle";
      state.textContent = { loading: "正在载入旁白…", error: "旁白暂时无法播放。可以重试，也可以点星名试听灯光。" }[playback] ?? "";
      if (playback === "playing") {
        music.play(musicToggle.checked);
        frame = requestAnimationFrame(sync);
      } else if (playback !== "ended") music.quiet();
    },
    onEnd() {
      mark(null);
      caption.textContent = musicToggle.checked ? "旁白结束，留一会儿星光和轻音乐。" : "旁白结束，留一会儿星光。";
      tail = setTimeout(() => {
        music.quiet();
        mark(null, "off");
        state.textContent = "体验结束。";
        caption.textContent = "可以继续看星空，或再听一次。";
        stop.hidden = true;
      }, 5500);
    },
  });

  play.onclick = () => {
    const { state: playback } = voice.getState();
    if (playback === "loading" || playback === "playing") {
      voice.pause();
      return;
    }
    clearTimeout(tail);
    if (musicToggle.checked) music.prepare();
    if (playback === "paused" || playback === "error") voice.resume();
    else {
      lastCue = -1;
      music.reset();
      model.reset();
      mark(null);
      voice.play(roomBetelgeuse);
    }
  };
  function stopExperience() {
    clearTimeout(tail);
    voice.stop();
    music.quiet();
    music.reset();
    mark(null, "off");
    stop.hidden = true;
    caption.textContent = "跟着旁白看四颗星依次亮起。";
  }
  stop.onclick = stopExperience;
  musicToggle.onchange = () => {
    if (!musicToggle.checked) music.quiet();
    else if (voice.getState().state === "playing") {
      music.prepare();
      music.play(true);
    }
  };
  deviceToggle.onchange = () => {
    if (deviceToggle.checked) lights.apply(activeLight);
    else lights.apply("off");
  };
  lights.available().then((ready) => {
    if (disposed || !ready) return;
    find(".room-device-option").hidden = false;
    deviceState.textContent = "可启用本地灯点。";
  });
  void narrationSource(roomBetelgeuse.id).catch(() => {});

  const leave = () => {
    if (disposed) return;
    disposed = true;
    clearTimeout(tail);
    cancelAnimationFrame(frame);
    if (deviceToggle.checked) lights.apply("off");
    music.dispose();
    voice.dispose();
    model.dispose();
    window.removeEventListener("pagehide", stopExperience);
  };
  window.addEventListener("pagehide", stopExperience);
  return leave;
}

function createRoomLightClient(report) {
  const url = new URL("./api/room-lights", location.href);
  let pending = false;
  let next;
  let last;

  async function send() {
    if (pending || next === undefined) return;
    const target = next;
    next = undefined;
    if (last === target) return;
    pending = true;
    try {
      const result = await fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }), keepalive: true,
      });
      if (!result.ok) throw new Error("Room lights unavailable");
      last = target;
      report(target === "off" ? "样板灯点已熄灭。" : "已发送到本地灯点。");
    } catch {
      last = undefined;
      report("本地灯点未响应，屏幕模拟仍可使用。");
    } finally {
      pending = false;
      void send();
    }
  }

  return {
    async available() {
      if (!["localhost", "127.0.0.1"].includes(location.hostname)) return false;
      try {
        const result = await fetch(url, { cache: "no-store" });
        return result.ok && (await result.json()).configured === true;
      } catch { return false; }
    },
    apply(target) { next = target; void send(); },
  };
}

function createRoomMusic() {
  let audio;
  let level;
  let voices = [];
  let endsAt = 0;
  return {
    prepare() {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return;
      if (!audio) {
        audio = new Audio();
        level = audio.createGain();
        level.gain.value = 0;
        level.connect(audio.destination);
      }
      void audio.resume().catch(() => {});
    },
    play(enabled) {
      if (!audio || !enabled) return;
      if (audio.currentTime >= endsAt) {
        voices = [];
        const chords = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 57, 62]];
        const start = audio.currentTime;
        endsAt = start + 39.6;
        for (let turn = 0; turn < 8; turn++) {
          for (const [index, note] of chords[turn % chords.length].entries()) {
            const at = start + turn * 4.8 + index * 0.28;
            const tone = audio.createOscillator();
            const envelope = audio.createGain();
            tone.type = "sine";
            tone.frequency.value = 440 * 2 ** ((note - 69) / 12);
            envelope.gain.setValueAtTime(0.001, at);
            envelope.gain.exponentialRampToValueAtTime(0.2 / (1 + index * 0.3), at + 0.85);
            envelope.gain.exponentialRampToValueAtTime(0.001, at + 5.1);
            tone.connect(envelope);
            envelope.connect(level);
            tone.start(at);
            tone.stop(at + 5.15);
            voices.push(tone);
          }
        }
      }
      level.gain.setTargetAtTime(0.16, audio.currentTime, 0.24);
    },
    quiet() {
      if (audio) level.gain.setTargetAtTime(0, audio.currentTime, 0.3);
    },
    reset() {
      for (const tone of voices) tone.stop();
      voices = [];
      endsAt = 0;
    },
    dispose() {
      if (audio) void audio.close().catch(() => {});
    },
  };
}
