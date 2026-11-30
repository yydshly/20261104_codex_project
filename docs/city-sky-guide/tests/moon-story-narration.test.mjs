import test from 'node:test';
import assert from 'node:assert/strict';
import { moonStoryTiming, moonStoryMoment, moonStoryTimeline } from '../moon-story-narration.js';
import { LIBAI_TIMING } from '../data/libai-timing.generated.js';
import { MOON_STORY_TIMING } from '../data/moon-story-timing.generated.js';
import { SUSHI_STORY_TIMING } from '../data/sushi-story-timing.generated.js';

test('unknown story timing never falls back to Li Bai or fabricated sentence times', () => {
  assert.equal(moonStoryTiming('missing-story'), undefined);
  assert.equal(moonStoryMoment('missing-story', 15), undefined);
  assert.equal(moonStoryTimeline('missing-story'), undefined);
});

test('each measured story resumes inside the same sentence and keeps its own caption IDs', () => {
  // The old sentence-assembled Su Shi timing remains as generation provenance;
  // playback uses the new uninterrupted recording and its own actual subtitles.
  for (const timing of [LIBAI_TIMING, SUSHI_STORY_TIMING, ...Object.values(MOON_STORY_TIMING).filter(item => item.clipId !== SUSHI_STORY_TIMING.clipId)]) {
    assert.equal(moonStoryTiming(timing.clipId), timing);
    assert.ok(timing.lines.length);
    assert.ok(timing.durationSeconds >= timing.lines.at(-1).end);
    for (const [index, line] of timing.lines.entries()) {
      const moment = moonStoryMoment(timing.clipId, (line.start + line.end) / 2);
      assert.equal(moment.id, line.id);
      assert.equal(moment.index, index);
      assert.equal(moment.clipId, timing.clipId);
      assert.equal(moonStoryMoment(timing.clipId, moment.resumeAt).id, line.id);
    }
    const captions = moonStoryTimeline(timing.clipId);
    assert.equal(captions.map(entry => entry.text).join(''), timing.lines.map(line => line.text).join(''));
    assert.ok(captions.every(entry => timing.lines.some(line => line.id === entry.sentenceId)));
    assert.equal(moonStoryMoment(timing.clipId, -100).index, 0);
    assert.equal(moonStoryMoment(timing.clipId, timing.durationSeconds + 100).index, timing.lines.length - 1);
  }
});
