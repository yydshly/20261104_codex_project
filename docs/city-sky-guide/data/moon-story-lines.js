import { MOON_FEELINGS_STEPS } from './moon-feelings-story.js';

// Li Bai keeps its existing measured sentence audio. This catalog covers the
// remaining cultural stories and the four independent theme intros/outros.
export const MOON_STORY_CLIPS = MOON_FEELINGS_STEPS.filter(step =>
  step.id !== 'moon-feelings-libai' && !step.continuousNarration && (step.guideRole ||
    step.theme && ['culture', 'history'].includes(step.scene)));

export function splitMoonStorySentences(text) {
  const sentences = String(text ?? '').match(/[^。！？]+[。！？][”’」』]?|[^。！？]+$/g) ?? [];
  const result = [];
  let pending = '';
  for (const sentence of sentences) {
    pending += sentence;
    if (pending.length >= 10) { result.push(pending); pending = ''; }
  }
  if (pending) {
    if (result.length) result[result.length - 1] += pending;
    else result.push(pending);
  }
  return result;
}

export function moonStoryLines(clip) {
  return splitMoonStorySentences(clip.narration).map((text, index) => ({
    id: `${clip.id}-sentence-${String(index + 1).padStart(2, '0')}`,
    clipId: clip.id, index, beat: clip.theme, text,
    ...(clip.pronunciation ? {pronunciation: clip.pronunciation} : {}),
  }));
}
