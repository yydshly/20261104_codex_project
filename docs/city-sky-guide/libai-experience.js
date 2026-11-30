import { LIBAI_TIMING } from "./data/libai-timing.generated.js";

export const libaiDuration = LIBAI_TIMING.durationSeconds;

export function libaiMoment(seconds) {
  const time = Math.max(0, Math.min(libaiDuration, Number(seconds) || 0));
  const lines = LIBAI_TIMING.lines;
  // The 20 ms audio pre-roll belongs to the upcoming sentence, not the prior one.
  const index = Math.max(0, lines.findLastIndex((line) => line.start <= time + .025));
  const line = lines[index];
  const beatLines = lines.filter((item) => item.beat === line.beat);
  const start = beatLines[0].start;
  const lastIndex = lines.findLastIndex((item) => item.beat === line.beat);
  const end = lines[lastIndex + 1]?.start ?? libaiDuration;
  return { ...line, index, beatProgress: Math.max(0, Math.min(1, (time - start) / Math.max(.001, end - start))),
    beatStart: start, beatEnd: end, time };
}

export function libaiChoreography(progress) {
  const moment = libaiMoment(Math.max(0, Math.min(1, progress)) * libaiDuration);
  const first = LIBAI_TIMING.lines.find((line) => line.beat === moment.beat);
  const motion = ["look-up", "look-down"].includes(moment.beat)
    ? Math.max(0, Math.min(1, (moment.time - first.start) / (first.end - first.start)))
    : moment.beatProgress;
  return {beat: moment.beat, beatProgress: motion};
}
