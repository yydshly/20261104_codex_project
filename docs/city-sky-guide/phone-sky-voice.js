import { claimVoice, createVoicePlayer, releaseVoice } from "./voice-controls.js";

const rad = Math.PI / 180;

export function phoneSkyDirection(az, alt, targetAz, targetAlt) {
  if (![az, alt, targetAz, targetAlt].every(Number.isFinite) ||
      Math.abs(alt) > 90 || Math.abs(targetAlt) > 90) return "";
  if (targetAlt < 0) return "目标在地平线下";

  const turn = (((targetAz - az + 180) % 360) + 360) % 360 - 180;
  const lift = targetAlt - alt;
  // Compare sight lines so a changing azimuth near the zenith does not prevent alignment.
  const separation = Math.sin(lift * rad / 2) ** 2 +
    Math.cos(alt * rad) * Math.cos(targetAlt * rad) * Math.sin(turn * rad / 2) ** 2;
  if (separation <= Math.sin(5 * rad / 2) ** 2) return "已对准目标";

  const cues = [];
  if (Math.abs(turn) > 3) cues.push(turn > 0 ? "向右转" : "向左转");
  if (Math.abs(lift) > 3) cues.push(lift > 0 ? "抬高手机" : "放低手机");
  return cues.join("，");
}

export function createPhoneSkyVoice() {
  const synth = globalThis.speechSynthesis;
  const Utterance = globalThis.SpeechSynthesisUtterance;
  const canSpeak = typeof Utterance === "function" &&
    typeof synth?.speak === "function" && typeof synth.cancel === "function";
  const canPlayClip = typeof globalThis.Audio === "function";
  const owner = {};
  let utterance;
  let recording;
  let fallback = "";

  function finish(current) {
    if (current !== utterance) return;
    utterance = undefined;
    current.onend = current.onerror = null;
    releaseVoice(owner);
  }

  function stop() {
    fallback = "";
    recording?.stop();
    if (!utterance) return;
    finish(utterance);
    synth.cancel();
  }

  function speakNative(text) {
    if (!canSpeak) return false;
    try {
      const current = new Utterance(text);
      current.lang = "zh-CN";
      current.onend = current.onerror = () => finish(current);
      utterance = current;
      claimVoice(owner, stop);
      synth.speak(current);
      return true;
    } catch {
      if (utterance) finish(utterance);
      return false;
    }
  }

  function onRecordingChange({ state }) {
    if (state === "paused" || state === "ended") fallback = "";
    if (state !== "error" || !fallback) return;
    const text = fallback;
    fallback = "";
    speakNative(text);
  }

  function speak(text, clip) {
    if (typeof text !== "string" || !text.trim()) return false;
    stop();
    const message = text.trim();
    const id = typeof clip === "string" ? clip : clip?.id;
    if (canPlayClip && typeof id === "string" && /^[a-z0-9-]+$/i.test(id)) {
      recording ??= createVoicePlayer({ onChange: onRecordingChange });
      fallback = message;
      void recording.play({ id });
      return true;
    }
    return speakNative(message);
  }

  return { speak, stop, supported: canSpeak || canPlayClip };
}
