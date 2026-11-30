import { LIBAI_TIMING } from './data/libai-timing.generated.js';
import { MOON_STORY_TIMING } from './data/moon-story-timing.generated.js';
import { SUSHI_STORY_TIMING } from './data/sushi-story-timing.generated.js';
import { buildAmbientTimeline } from './ambient-captions.js';

const captionTimelines = new Map();

export function moonStoryTiming(stepId) {
  if (stepId === SUSHI_STORY_TIMING.clipId) return SUSHI_STORY_TIMING;
  return stepId === LIBAI_TIMING.clipId ? LIBAI_TIMING : MOON_STORY_TIMING[stepId];
}

// Boundaries originate from actual audio subtitles or decoded sentence audio. Unknown clips return
// undefined instead of displaying another story's text or inventing timings.
export function moonStoryMoment(stepId, seconds) {
  const timing = moonStoryTiming(stepId);
  if (!timing?.lines?.length) return undefined;
  const durationSeconds = timing.durationSeconds;
  const time = Math.max(0, Math.min(durationSeconds, Number(seconds) || 0));
  const index = Math.max(0, timing.lines.findLastIndex(line => line.start <= time + .025));
  const line = timing.lines[index];
  return {...line, clipId: stepId, index, time, durationSeconds,
    beat: line.beat ?? 'story',
    sentenceProgress: Math.max(0, Math.min(1, (time - line.start) / Math.max(.001, line.end - line.start)))};
}

export function moonStoryTimeline(stepId) {
  const timing = moonStoryTiming(stepId);
  if (!timing?.lines?.length) return undefined;
  if (!captionTimelines.has(stepId)) captionTimelines.set(stepId, buildAmbientTimeline(timing.lines));
  return captionTimelines.get(stepId);
}
