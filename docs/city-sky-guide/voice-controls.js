import { cachedNarrationSource, narrationSource } from "./narration.js";

let activeVoice;

export function claimVoice(owner, interrupt) {
  const former = activeVoice;
  activeVoice = { owner, interrupt };
  if (former && former.owner !== owner) former.interrupt();
}

export function releaseVoice(owner) {
  if (activeVoice?.owner === owner) activeVoice = undefined;
}

export function stopActiveVoice() {
  const former = activeVoice;
  activeVoice = undefined;
  former?.interrupt();
}

export function createVoicePlayer({ audio = new Audio(), onChange, onCue, onEnd, loadingTimeout } = {}) {
  const owner = {};
  audio.preload = "none";
  let clip = null;
  let loadedId;
  let request = 0;
  let state = "idle";
  let disposed = false;
  let loadTimer;

  function getState() {
    return {
      state,
      clip,
      currentTime: audio.currentTime,
      duration: Number.isFinite(audio.duration) ? audio.duration : 0,
    };
  }

  function change(next) {
    state = next;
    const snapshot = getState();
    onChange?.(snapshot);
    return snapshot;
  }

  function clearSource() {
    loadedId = undefined;
    if (audio.hasAttribute("src")) {
      audio.removeAttribute("src");
      audio.load();
    }
  }

  function interrupt() {
    ++request;
    clearTimeout(loadTimer);
    audio.pause();
    releaseVoice(owner);
  }

  function pause() {
    if (disposed || (state !== "loading" && state !== "playing")) return;
    interrupt();
    change("paused");
  }

  function fail() {
    interrupt();
    change("error");
  }

  async function start() {
    const thisRequest = ++request;
    const id = clip.id;
    claimVoice(owner, pause);
    change("loading");
    if (thisRequest !== request) return false;
    if (loadingTimeout) loadTimer = setTimeout(() => {
      if (thisRequest === request) fail();
    }, loadingTimeout);
    try {
      if (loadedId !== id) {
        const source = cachedNarrationSource(id) ?? await narrationSource(id);
        if (thisRequest !== request) return false;
        audio.src = source;
        loadedId = id;
      }
      if (thisRequest !== request) return false;
      await audio.play();
      if (thisRequest !== request) return false;
      clearTimeout(loadTimer);
      const snapshot = change("playing");
      if (thisRequest === request) onCue?.(snapshot);
      return state === "playing";
    } catch {
      if (thisRequest === request) fail();
      return false;
    }
  }

  function play(nextClip) {
    if (disposed || !nextClip?.id) return Promise.resolve(false);
    audio.pause();
    if (nextClip.id === loadedId && !audio.error) audio.currentTime = 0;
    else clearSource();
    clip = nextClip;
    return start();
  }

  function resume() {
    if (disposed || !clip || !["paused", "error", "ended"].includes(state)) return Promise.resolve(false);
    if (audio.error) clearSource();
    return start();
  }

  function onTimeUpdate() {
    if (state === "playing") onCue?.(getState());
  }

  function onEnded() {
    if (state !== "playing" || !audio.ended) return;
    const thisRequest = ++request;
    releaseVoice(owner);
    const snapshot = change("ended");
    if (thisRequest === request) onEnd?.(snapshot);
  }

  function onMediaError() {
    if (state === "playing" && audio.error) fail();
  }

  audio.addEventListener("timeupdate", onTimeUpdate);
  audio.addEventListener("ended", onEnded);
  audio.addEventListener("error", onMediaError);

  function reset() {
    interrupt();
    clearSource();
    clip = null;
  }

  return {
    play,
    pause,
    resume,
    getState,
    stop() {
      if (disposed || state === "idle") return;
      reset();
      change("idle");
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onMediaError);
      reset();
      state = "idle";
    },
  };
}
