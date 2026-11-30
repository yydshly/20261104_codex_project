import test from "node:test";
import assert from "node:assert/strict";
import { createVoicePlayer } from "../voice-controls.js";
import { libaiMoment, libaiDuration } from "../libai-experience.js";
import { LIBAI_TIMING } from "../data/libai-timing.generated.js";
import { MOON_FEELINGS_STEPS } from "../data/moon-feelings-story.js";
import { buildMoonListeningPaths } from "../data/moon-listening-paths.js";

// The audio boundary is simulated; the production player and narration loader
// remain real. Browser checks still own audible timing, rendering and gestures.
class ControlledAudio extends EventTarget {
  constructor() {
    super();
    this.currentTime = 0;
    this.duration = libaiDuration;
    this.paused = true;
    this.ended = false;
    this.error = null;
    this.playCalls = 0;
    this.sourceAssignments = 0;
    this.source = "";
  }
  get src() { return this.source; }
  set src(value) { this.source = value; this.sourceAssignments += 1; this.currentTime = 0; }
  hasAttribute(name) { return name === "src" && Boolean(this.source); }
  removeAttribute(name) { if (name === "src") this.source = ""; }
  load() { this.currentTime = 0; }
  pause() { this.paused = true; }
  async play() { this.playCalls += 1; this.paused = false; this.ended = false; }
  finish() {
    this.currentTime = this.duration;
    this.ended = true;
    this.paused = true;
    this.dispatchEvent(new Event("ended"));
  }
}

test("exploration can resume every Li Bai sentence without replacing the source or restarting the story", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => "audio-fixture" }));
  const audio = new ControlledAudio();
  const player = createVoicePlayer({ audio });
  t.after(() => player.dispose());
  const clip = MOON_FEELINGS_STEPS.find(({ id }) => id === "moon-feelings-libai");
  assert.equal(await player.play(clip), true);
  const source = audio.src;
  for (const line of LIBAI_TIMING.lines) {
    audio.currentTime = (line.start + line.end) / 2;
    const before = player.getState();
    player.pause();
    const pausedSentence = libaiMoment(before.currentTime);
    audio.currentTime = pausedSentence.resumeAt;
    // A second pause, such as pagehide after visibilitychange, cannot move it
    // farther back or discard the loaded recording.
    player.pause();
    assert.equal(await player.resume(), true);
    assert.equal(libaiMoment(audio.currentTime).id, line.id);
    assert.equal(audio.currentTime, line.resumeAt);
    assert.equal(audio.src, source);
    assert.equal(audio.sourceAssignments, 1);
  }
});

test("a disposed story cannot start playing when a late narration request resolves", async (t) => {
  let resolveSource;
  t.mock.method(globalThis, "fetch", () => new Promise((resolve) => { resolveSource = resolve; }));
  const audio = new ControlledAudio();
  const player = createVoicePlayer({ audio });
  const started = player.play({ id: "libai-late-lifecycle-fixture" });
  assert.equal(player.getState().state, "loading");
  player.dispose();
  resolveSource({ ok: true, json: async () => "late-audio-fixture" });
  assert.equal(await started, false);
  assert.equal(audio.playCalls, 0);
  assert.equal(audio.hasAttribute("src"), false);
});

test("the Li Bai playback path reaches only the local-sky return before finishing", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => "audio-fixture" }));
  const audio = new ControlledAudio();
  const paths = buildMoonListeningPaths(MOON_FEELINGS_STEPS);
  const story = paths.themes.flatMap(({ stories }) => stories).find(({ id }) => id === "moon-feelings-libai");
  const queue = story.stepIds.map((id) => MOON_FEELINGS_STEPS.find((step) => step.id === id));
  let cursor = 0, transitions = [], finished = 0, nextPlayback;
  const player = createVoicePlayer({ audio, onEnd() {
    if (cursor < queue.length - 1) {
      cursor += 1;
      transitions.push(queue[cursor]);
      nextPlayback = player.play(queue[cursor]);
    } else finished += 1;
  } });
  t.after(() => player.dispose());
  assert.equal(await player.play(queue[0]), true);
  audio.finish();
  assert.equal(await nextPlayback, true);
  assert.equal(transitions.length, 1);
  assert.equal(transitions[0].id, "moon-feelings-home-outro");
  assert.equal(transitions[0].scene, "reflection");
  assert.equal(transitions[0].returnToLife, true);
  assert.equal(transitions[0].culture, undefined);
  audio.finish();
  // Duplicate ended events from an old media state do not advance again.
  audio.dispatchEvent(new Event("ended"));
  assert.equal(finished, 1);
  assert.equal(transitions.length, 1);
  assert.equal(player.getState().state, "ended");
});
