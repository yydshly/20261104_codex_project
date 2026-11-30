import test from 'node:test';
import assert from 'node:assert/strict';
import { ambientCaptionWindow, buildAmbientTimeline, splitAmbientPhrases } from '../ambient-captions.js';
import { LIBAI_TIMING } from '../data/libai-timing.generated.js';

test('ambient captions contain only elapsed clauses and keep at most three rows', () => {
  const entries = buildAmbientTimeline();
  for (const time of [0, 3, 10, 17, 28, 36, 41.328]) {
    const rows = ambientCaptionWindow(time);
    assert.ok(rows.length <= 3);
    assert.ok(rows.every(row => row.start <= time + .025));
    assert.equal(rows.at(-1).id, entries.filter(row => row.start <= time + .025).at(-1).id);
  }
  assert.equal(ambientCaptionWindow(0).length, 1);
});

test('the first clause of each sentence honors its actual measured boundary and resume pre-roll', () => {
  for (const [index, line] of LIBAI_TIMING.lines.entries()) {
    const current = ambientCaptionWindow(line.resumeAt).at(-1);
    assert.equal(current.sentenceIndex, index);
    assert.equal(current.start, line.start);
  }
});

test('backward seek reconstructs earlier context without keeping future sentences', () => {
  const late = ambientCaptionWindow(35), early = ambientCaptionWindow(6);
  assert.ok(late.at(-1).sentenceIndex > early.at(-1).sentenceIndex);
  assert.ok(early.every(row => row.start <= 6.025));
});

test('phrase splitting preserves the source text and keeps the story order', () => {
  for (const line of LIBAI_TIMING.lines) {
    const parts = splitAmbientPhrases(line.text);
    assert.equal(parts.join(''), line.text);
    assert.ok(parts.every(part => part.length > 0));
    const entries = buildAmbientTimeline([line]);
    assert.ok(entries.every((entry, index) => index === 0 || entry.start > entries[index - 1].start));
  }
});
