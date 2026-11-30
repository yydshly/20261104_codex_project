import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { SUSHI_STORY_TIMING } from '../data/sushi-story-timing.generated.js';
import { SUSHI_STORY, SUSHI_STORY_NARRATION, SUSHI_STORY_SEGMENTS } from '../data/sushi-story.js';
import { MOON_FEELINGS_STEPS } from '../data/moon-feelings-story.js';
import { buildMoonListeningPaths } from '../data/moon-listening-paths.js';
import { moonStoryTiming, moonStoryMoment, moonStoryTimeline } from '../moon-story-narration.js';
import { ambientCaptionWindow } from '../ambient-captions.js';
import { createVoicePlayer } from '../voice-controls.js';

test('the complete Su Shi story is one bounded recording with its own local return', () => {
  const path = buildMoonListeningPaths(MOON_FEELINGS_STEPS).themes.flatMap(theme=>theme.stories).find(story=>story.id===SUSHI_STORY.id);
  assert.deepEqual(path.stepIds,[SUSHI_STORY.id]);
  assert.equal(path.returnStepId,SUSHI_STORY.id);
  assert.equal(MOON_FEELINGS_STEPS.filter(step=>step.id===SUSHI_STORY.id).length,1);
  assert.ok(!MOON_FEELINGS_STEPS.some(step=>step.id==='moon-feelings-wish'));
  assert.equal(MOON_FEELINGS_STEPS.find(step=>step.id===SUSHI_STORY.id).selfContainedReturn,true);
  assert.deepEqual(SUSHI_STORY_TIMING.beats.map(beat=>beat.beat),SUSHI_STORY_SEGMENTS.map(beat=>beat.beat));
  assert.equal(SUSHI_STORY_TIMING.beats.at(-1).beat,'return-local');
  assert.match(SUSHI_STORY.evidence,/原创解读/);
  assert.match(SUSHI_STORY.evidence,/不保证任意两地同时见月/);
});

test('actual recording and word subtitles cover every sentence, pause and semantic beat', async () => {
  const timing = moonStoryTiming(SUSHI_STORY.id), entries = moonStoryTimeline(SUSHI_STORY.id);
  assert.equal(timing,SUSHI_STORY_TIMING);
  assert.equal(timing.continuous,true);
  assert.equal(timing.subtitleGranularity,'word');
  assert.equal(timing.lines.map(line=>line.text).join(''),SUSHI_STORY_NARRATION);
  assert.equal(entries.map(entry=>entry.text).join(''),SUSHI_STORY_NARRATION);
  assert.ok(entries.every(entry=>entry.timingSource==='measured-phrase'));
  assert.ok(entries.every(entry=>Array.from(entry.text).length<=18));
  for (const [index,line] of timing.lines.entries()) {
    assert.equal(moonStoryMoment(timing.clipId,line.resumeAt).index,index);
    assert.ok(line.words.length>0);
    assert.equal(line.captionChunks.map(chunk=>chunk.text).join(''),line.text);
    assert.ok(line.captionChunks.every(chunk=>chunk.start>=line.start-.001 && chunk.end<=line.end+.001));
  }
  for (const [index,beat] of timing.beats.entries()) {
    assert.equal(moonStoryMoment(timing.clipId,beat.start).beat,beat.beat);
    if (!index) continue;
    const prior = timing.beats[index-1], silence = (prior.end+beat.start)/2;
    assert.ok(beat.start>prior.end);
    assert.equal(ambientCaptionWindow(silence,{entries}).at(-1).beat,prior.beat,'a real pause must retain the prior words');
  }
  const audio = await readFile(new URL('../assets/tour/moon-feelings-sushi-complete.mp3',import.meta.url));
  assert.equal(createHash('sha256').update(audio).digest('hex'),timing.audioSha256);
  const encoded = JSON.parse(await readFile(new URL('../assets/tour/moon-feelings-sushi-complete.json',import.meta.url),'utf8'));
  assert.ok(Buffer.from(encoded,'base64').equals(audio));
});

class StoryAudio extends EventTarget {
  constructor() {super(); this.duration=SUSHI_STORY_TIMING.durationSeconds; this.currentTime=0; this.error=null; this.ended=false; this.sourceAssignments=0; this.playCalls=0; this.source='';}
  get src() {return this.source;}
  set src(value) {this.source=value; this.sourceAssignments++; this.currentTime=0;}
  hasAttribute(name) {return name==='src' && Boolean(this.source);}
  removeAttribute(name) {if (name==='src') this.source='';}
  load() {this.currentTime=0;}
  pause() {}
  async play() {this.playCalls++; this.ended=false;}
  finish() {this.currentTime=this.duration; this.ended=true; this.dispatchEvent(new Event('ended'));}
}

test('resume and replay of a completed beat retain the same continuous audio source', async t => {
  const requests=[];
  t.mock.method(globalThis,'fetch',async url=>{requests.push(String(url)); return {ok:true,json:async()=>'audio-fixture'};});
  const audio=new StoryAudio(); let ends=0;
  const player=createVoicePlayer({audio,onEnd(){ends++;}});
  t.after(()=>player.dispose());
  assert.equal(await player.play(SUSHI_STORY),true);
  assert.equal(requests.length,1);
  assert.match(requests[0],/moon-feelings-sushi-complete\.json/);
  for (const line of SUSHI_STORY_TIMING.lines) {
    audio.currentTime=(line.start+line.end)/2;
    const sentence=moonStoryMoment(SUSHI_STORY.id,player.getState().currentTime);
    player.pause(); audio.currentTime=sentence.resumeAt;
    assert.equal(await player.resume(),true);
    assert.equal(moonStoryMoment(SUSHI_STORY.id,audio.currentTime).id,line.id);
  }
  audio.finish(); assert.equal(ends,1);
  audio.dispatchEvent(new Event('ended')); assert.equal(ends,1);
  audio.currentTime=SUSHI_STORY_TIMING.beats[1].start-.02;
  assert.equal(await player.resume(),true);
  assert.equal(moonStoryMoment(SUSHI_STORY.id,audio.currentTime).beat,'separation');
  assert.equal(audio.sourceAssignments,1);
  assert.equal(requests.length,1);
});
