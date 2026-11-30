import test from "node:test";
import assert from "node:assert/strict";
import { libaiMoment, libaiChoreography, libaiDuration } from "../libai-experience.js";
import { LIBAI_TIMING } from "../data/libai-timing.generated.js";

test("the four scene movements begin at measured sentence boundaries", () => {
  for (const index of [0, 2, 4, 6]) {
    const line = LIBAI_TIMING.lines[index];
    const cue = libaiMoment(line.start);
    assert.equal(cue.beat, line.beat);
    assert.equal(cue.beatProgress, 0);
    assert.equal(libaiChoreography(line.start / libaiDuration).beat, line.beat);
  }
});

test("pausing inside any sentence returns to that sentence with its first syllable preserved", () => {
  for (const line of LIBAI_TIMING.lines) {
    const during = libaiMoment((line.start + line.end) / 2);
    assert.equal(during.id, line.id);
    assert.ok(during.resumeAt <= during.start);
    assert.ok(during.start - during.resumeAt <= .020001);
    assert.equal(libaiMoment(during.resumeAt).id, line.id);
  }
});

test("gaps retain the previous sentence until the next sentence's pre-roll", () => {
  const first = LIBAI_TIMING.lines[0], second = LIBAI_TIMING.lines[1];
  assert.equal(libaiMoment(first.end + .03).id, first.id);
  assert.equal(libaiMoment(second.resumeAt).id, second.id);
});

test("seeking outside the track stays in the opening or final personal reflection", () => {
  assert.equal(libaiMoment(-20).index, 0);
  const last = libaiMoment(libaiDuration + 20);
  assert.equal(last.index, 7);
  assert.equal(last.beat, "home");
  assert.equal(last.beatProgress, 1);
});

test("head movements finish with the action sentence, leaving time to hold the gaze", () => {
  for (const index of [2, 4]) {
    const line = LIBAI_TIMING.lines[index];
    const held = libaiChoreography(line.end / libaiDuration);
    assert.equal(held.beat, line.beat);
    assert.ok(Math.abs(held.beatProgress - 1) < 1e-9);
  }
});
