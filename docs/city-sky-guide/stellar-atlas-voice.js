import { createVoicePlayer } from "./voice-controls.js";

export function createStellarAtlasVoice() {
  let audio;
  let active;
  let disposed = false;

  function finish(run, state) {
    if (active !== run) return;
    active = undefined;
    clearTimeout(run.timeout);
    run.player.dispose();
    run.onState?.({ state });
    if (state === "ended" && !disposed && !active) run.onEnd?.();
  }

  function stop() {
    if (active) finish(active, "stopped");
  }

  function seek(seconds) {
    if (!active || !Number.isFinite(seconds)) return false;
    if (active.player.getState().state === "loading") {
      active.startAt = seconds;
      return true;
    }
    const { duration } = active.audio;
    if (!Number.isFinite(duration)) return false;
    try {
      active.audio.currentTime = Math.max(0, Math.min(seconds, duration - 0.05));
      return true;
    } catch {
      return false;
    }
  }

  function play({ clip, startAt = 0, endAt, onState, onTime, onEnd }) {
    if (disposed) return;
    stop();
    if (typeof globalThis.Audio !== "function" || !clip) {
      onState?.({ state: "unavailable" });
      return;
    }
    audio ??= new Audio();
    const run = { audio, startAt, onState, onEnd };
    run.player = createVoicePlayer({
      audio,
      onChange({ state }) {
        if (active !== run) return;
        if (state === "playing") {
          clearTimeout(run.timeout);
          if (run.startAt > 0) seek(run.startAt);
        }
        if (state === "error") finish(run, "unavailable");
        else if (state === "paused") finish(run, "stopped");
        else if (state === "loading" || state === "playing") onState?.({ state });
      },
      onCue({ currentTime }) {
        if (active !== run) return;
        if (Number.isFinite(endAt) && currentTime >= endAt) finish(run, "ended");
        else onTime?.(currentTime);
      },
      onEnd: () => finish(run, "ended"),
    });
    active = run;
    run.timeout = setTimeout(() => finish(run, "unavailable"), 24000);
    void run.player.play({ id: clip });
  }

  return {
    play,
    seek,
    stop,
    dispose() {
      disposed = true;
      stop();
    },
  };
}
