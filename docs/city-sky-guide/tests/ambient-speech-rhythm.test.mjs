import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAmbientTimeline, ambientCaptionWindow } from '../ambient-captions.js';
import { SUSHI_STORY_TIMING } from '../data/sushi-story-timing.generated.js';
import { SUSHI_STORY_NARRATION } from '../data/sushi-story.js';

test('measured narration holds through a real pause and reveals the next phrase at its spoken boundary', () => {
  const lines = [
    {id:'remember',beat:'remembering',text:'他惦记着弟弟。隔着距离，仍愿他平安。',start:0,end:8,captionChunks:[
      {text:'他惦记着弟弟。',start:0,end:2},
      {text:'隔着距离，',start:4.2,end:5.4},
      {text:'仍愿他平安。',start:5.9,end:8},
    ]},
    {id:'wish',beat:'blessing',text:'但愿人长久，千里共婵娟。',start:9.1,end:14,captionChunks:[
      {text:'但愿人长久，',start:9.1,end:10.7},
      {text:'千里共婵娟。',start:11.4,end:14},
    ]},
  ];
  const timeline = buildAmbientTimeline(lines);
  assert.equal(timeline.map(entry => entry.text).join(''), lines.map(line => line.text).join(''));
  assert.equal(ambientCaptionWindow(4.1,{entries:timeline}).at(-1).text,'他惦记着弟弟。');
  assert.equal(ambientCaptionWindow(4.2,{entries:timeline}).at(-1).text,'隔着距离，');
  assert.equal(ambientCaptionWindow(8.8,{entries:timeline}).at(-1).text,'仍愿他平安。');
  assert.equal(ambientCaptionWindow(9.1,{entries:timeline}).at(-1).beat,'blessing');
  assert.equal(ambientCaptionWindow(11.4,{entries:timeline}).at(-1).text,'千里共婵娟。');
  for (const time of [0,2,4.1,4.2,5.9,9.1,11.4,15]) {
    const window = ambientCaptionWindow(time,{entries:timeline});
    assert.ok(window.length <= 3);
    assert.ok(window.every(entry => entry.start <= time + .025));
  }
  assert.ok(timeline.every(entry => entry.timingSource === 'measured-phrase'));
  assert.equal(timeline[0].transitionMs,1800);
  assert.ok(timeline[1].transitionMs < 1700, 'a short phrase settles before the following words arrive');
});

test('real word anchors provide short readable phrases without proportional time estimates', () => {
  const text = '他独自望月，想起远方的弟弟，最后留下一句祝愿。';
  // Deliberately uneven speech, including a three-second pause after 望月.
  const tokens = [
    ['他',0,.2],['独自',.2,.8],['望月，',.8,1.4],['想起',4.4,4.9],['远方的',4.9,5.6],
    ['弟弟，',5.6,6.2],['最后',7,7.7],['留下一句',7.7,8.6],['祝愿。',8.6,9.5],
  ];
  const line = {id:'continuous',text,start:0,end:10,words:tokens.map(([text,start,end])=>({text,start,end}))};
  const timeline = buildAmbientTimeline([line]);
  assert.equal(timeline.map(entry=>entry.text).join(''),text);
  assert.ok(timeline.every(entry=>Array.from(entry.text).length <= 18));
  assert.ok(timeline.every(entry=>entry.timingSource === 'measured-word'));
  assert.ok(timeline.every(entry=>tokens.some(token=>token[1] === entry.start)));
  assert.ok(timeline.every(entry=>tokens.some(token=>token[2] === entry.end)));
  assert.ok(timeline.every(entry=>entry.start < 1.4 || entry.start >= 4.4), 'no caption boundary is invented inside the silence');
});

test('sentence-only provider chunks share one observed boundary instead of invented word timings', () => {
  const text = '这是一个只有整句时间戳的连续故事字幕，它依然应该如实保留观测到的开始时刻。';
  const timeline = buildAmbientTimeline([{id:'long-chunk',text,start:2,end:14,captionChunks:[{text,start:2,end:14}]}]);
  assert.equal(timeline.map(entry=>entry.text).join(''),text);
  assert.ok(timeline.length > 1);
  assert.ok(timeline.every(entry=>entry.start === 2 && entry.end === 14));
  assert.ok(timeline.every(entry=>Array.from(entry.text).length <= 18));
  assert.ok(timeline.every(entry=>entry.timingSource === 'measured-chunk'));
});

test('partial, mismatched or unordered provider timestamps cannot drop or reorder the original story', () => {
  const text = '先想念弟弟，再留一句祝愿。';
  for (const captionChunks of [
    [{text:'先想念弟弟，',start:0,end:3}],
    [{text:'另一个故事。',start:0,end:5}],
    [{text:'先想念弟弟，',start:4,end:5},{text:'再留一句祝愿。',start:1,end:3}],
    [{text,start:0,end:Infinity}],
    [{text,start:-2,end:5}],
  ]) {
    const timeline = buildAmbientTimeline([{id:'legacy-safe',text,start:0,end:8,captionChunks}]);
    assert.equal(timeline.map(entry=>entry.text).join(''),text);
    assert.ok(timeline.every(entry=>entry.timingSource === 'editorial-sentence'));
  }
});

test('the complete Su Shi recording uses real phrase boundaries through all five beats and each sentence resume', () => {
  const timing = SUSHI_STORY_TIMING, timeline = buildAmbientTimeline(timing.lines);
  assert.equal(timeline.map(entry=>entry.text).join(''),SUSHI_STORY_NARRATION);
  assert.ok(timeline.every(entry=>entry.timingSource === 'measured-phrase'));
  assert.ok(timeline.every((entry,index)=>!index || entry.start > timeline[index-1].start));
  assert.ok(timeline.every(entry=>entry.end <= timing.durationSeconds + .025));
  assert.equal(ambientCaptionWindow(0,{entries:timeline}).length,0);
  assert.equal(ambientCaptionWindow(timeline[0].start,{entries:timeline}).at(-1).text,'一零七六年中秋，');
  for (const line of timing.lines) {
    assert.ok(line.resumeAt >= 0 && line.resumeAt <= line.start);
    assert.ok(line.start - line.resumeAt <= .025);
    assert.equal(ambientCaptionWindow(line.resumeAt,{entries:timeline}).at(-1).sentenceId,line.id);
  }
  assert.deepEqual([...new Set(timeline.map(entry=>entry.beat))],['remembering','separation','acceptance','blessing','return-local']);
  for (const [index,beat] of timing.beats.entries()) {
    if (!index) continue;
    const previous = timing.beats[index-1];
    const midpoint = (previous.end + beat.start) / 2;
    assert.equal(ambientCaptionWindow(midpoint,{entries:timeline}).at(-1).beat,previous.beat,'keep the previous words during the actual inter-beat pause');
  }
});
