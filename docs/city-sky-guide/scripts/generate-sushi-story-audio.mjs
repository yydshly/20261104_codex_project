// One uninterrupted performance. Subtitle times come from that same recording.
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SUSHI_STORY, SUSHI_STORY_SEGMENTS, SUSHI_STORY_TTS_TEXT, SUSHI_STORY_ASSET_ID } from '../data/sushi-story.js';

const args = process.argv.slice(2), verify = args.includes('--verify');
if (args.length !== 1 || !['--generate','--verify'].includes(args[0])) throw new Error('Use --generate or --verify');
const clipId = SUSHI_STORY.id, assetId = SUSHI_STORY_ASSET_ID;
const output = new URL('../assets/tour/', import.meta.url);
const audioUrl = new URL(assetId+'.mp3', output), base64Url = new URL(assetId+'.json', output);
const metaUrl = new URL(assetId+'.generation.json', output), subtitlesUrl = new URL(assetId+'.subtitles.json', output);
const timingUrl = new URL('../data/sushi-story-timing.generated.js', import.meta.url);
const request = {
  model:'speech-2.8-hd', text:SUSHI_STORY_TTS_TEXT, stream:false, language_boost:'Chinese', output_format:'hex',
  voice_setting:{voice_id:'Chinese (Mandarin)_Gentleman', speed:1, vol:1, pitch:0},
  audio_setting:{format:'mp3',sample_rate:32000,bitrate:128000,channel:1},
  pronunciation_dict:{tone:['水调歌头/(shui3)(diao4)(ge1)(tou2)','长向/(chang2)(xiang4)','婵娟/(chan2)(juan1)']},
  subtitle_enable:true, subtitle_type:'word',
};
const sha = data => createHash('sha256').update(data).digest('hex');
const fingerprint = sha(JSON.stringify(request));
const normalize = text => String(text ?? '').replace(/<#[\d.]+#>/gu,'').replace(/[\p{P}\p{Z}\s]/gu,'');
const clean = text => String(text ?? '').replace(/<#[\d.]+#>/gu,'').replace(/\s+/gu,'');
function inspect(bytes) {
  const p = spawnSync(process.env.FFPROBE_PATH || 'ffprobe',['-v','error','-show_entries','format=duration:stream=codec_name,sample_rate,channels','-of','json',fileURLToPath(audioUrl)],{encoding:'utf8',windowsHide:true});
  if (p.error || p.status !== 0) throw new Error('Audio inspection failed');
  const result = JSON.parse(p.stdout), stream = result.streams?.[0], durationSeconds = Number(result.format?.duration);
  if (stream?.codec_name !== 'mp3' || +stream.sample_rate !== 32000 || stream.channels !== 1 || !Number.isFinite(durationSeconds) || durationSeconds < 30 || durationSeconds > 300 || bytes.length < 32000) throw new Error('Unexpected story audio');
  return {durationSeconds,sampleRate:32000,bytes:bytes.length,audioSha256:sha(bytes)};
}

let metadata, audio;
try {
  metadata = JSON.parse(await readFile(metaUrl,'utf8')); audio = await readFile(audioUrl);
  if (metadata.fingerprint !== fingerprint || metadata.audioSha256 !== sha(audio)) {metadata = undefined; audio = undefined;}
} catch {metadata = undefined; audio = undefined;}
if (!metadata) {
  if (verify) throw new Error('Continuous story recording missing or stale');
  const shared = process.env.MINIMAX_ENV_FILE ? parseEnv(await readFile(process.env.MINIMAX_ENV_FILE,'utf8')) : {};
  const config = {...shared,...process.env};
  if (!config.MINIMAX_API_KEY?.trim()) throw new Error('MiniMax API key unavailable');
  const endpoint = new URL(config.MINIMAX_BASE_URL || config.MINIMAX_API_BASE || 'https://api.minimax.cn/v1');
  if (endpoint.protocol !== 'https:' || !['api.minimax.cn','api.minimaxi.chat','api.minimax.io'].includes(endpoint.hostname) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error('Expected an official MiniMax HTTPS endpoint');
  endpoint.pathname = (endpoint.pathname.replace(/\/$/,'').replace(/\/t2a_v2$/,'') || '/v1')+'/t2a_v2';
  // A timeout does not automatically repeat a possibly completed paid request.
  const response = await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),headers:{Authorization:'Bearer '+config.MINIMAX_API_KEY.trim(),'Content-Type':'application/json'},body:JSON.stringify(request)});
  if (!response.ok) throw new Error('Speech HTTP '+response.status);
  const payload = await response.json(), hex = payload?.data?.audio;
  if (payload?.base_resp?.status_code !== 0 || payload?.data?.status !== 2 || typeof hex !== 'string' || hex.length < 2000 || hex.length % 2 || !/^[\da-f]+$/i.test(hex)) throw new Error('Speech rejected ('+Number(payload?.base_resp?.status_code)+')');
  audio = Buffer.from(hex,'hex');
  await mkdir(output,{recursive:true});
  // Persist the success before subtitle download/alignment, so rerunning never
  // requests synthesis again when the recording already exists.
  metadata = {clipId,assetId,fingerprint,audioSha256:sha(audio),request,generatedAt:new Date().toISOString(),usageCharacters:payload.extra_info?.usage_characters ?? null,
    subtitleDownloadUrl:payload.data.subtitle_file ?? null,generation:'One complete TTS request; no sentence splicing; automatic emotion.'};
  await writeFile(audioUrl,audio);
  await writeFile(base64Url,JSON.stringify(audio.toString('base64')));
  await writeFile(metaUrl,JSON.stringify(metadata,null,2)+'\n');
  if (Array.isArray(payload.data.subtitles) || Array.isArray(payload.data.subtitle)) await writeFile(subtitlesUrl,JSON.stringify(payload.data.subtitles ?? payload.data.subtitle,null,2)+'\n');
  console.log(assetId,'recording cached',audio.length,'bytes');
} else console.log(assetId,'reusing successful recording');
const audioInfo = inspect(audio);

let raw;
try {raw = JSON.parse(await readFile(subtitlesUrl,'utf8'));} catch {
  if (verify) throw new Error('Actual subtitles missing');
  if (!metadata.subtitleDownloadUrl) throw new Error('Provider did not return subtitles; cached audio is preserved');
  const url = new URL(metadata.subtitleDownloadUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Expected HTTPS subtitles');
  // No credentials or other request headers are sent to the returned asset URL.
  const response = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error('Subtitle download HTTP '+response.status+'; recording is cached');
  raw = await response.json();
  await writeFile(subtitlesUrl,JSON.stringify(raw,null,2)+'\n');
}
const subtitles = Array.isArray(raw) ? raw : raw?.subtitles ?? raw?.data?.subtitles ?? raw?.data ?? raw?.subtitle;
if (!Array.isArray(subtitles) || !subtitles.length) throw new Error('Unsupported provider subtitle shape; raw response preserved');
const parts = subtitles.map((part,index) => ({
  text:clean(part.text),start:Number(part.time_begin)/1000,end:Number(part.time_end)/1000,
  words:part.timestamped_words ?? [], providerIndex:index,
})).filter(part=>normalize(part.text));
if (parts.some((part,index)=>!Number.isFinite(part.start) || !Number.isFinite(part.end) || part.start < 0 || part.end <= part.start || part.end > audioInfo.durationSeconds+.25 || index && part.start < parts[index-1].start)) throw new Error('Invalid actual subtitle boundaries');
const original = SUSHI_STORY_SEGMENTS.map(part=>part.text).join('');
const normalizedText = normalize(original), subtitleText = parts.map(part=>normalize(part.text)).join('');
if (normalizedText !== subtitleText) throw new Error('Provider subtitle text does not cover the source exactly; recording and raw subtitles are cached');

// Every atom has an actual provider timestamp. Character positions only match
// source wording to those atoms; they never interpolate a time by text length.
const atoms = []; let offset = 0;
for (const part of parts) {
  const partText = normalize(part.text), startOffset = offset;
  // Pronunciation-dictionary replacements may return one row per phoneme,
  // all pointing to the same original word range. Coalesce that range using
  // the actual first/last phoneme time; never repeat its original characters.
  const groupedWords = [];
  for (const word of part.words) {
    const text = clean(word.word ?? word.text), start = Number(word.time_begin)/1000, end = Number(word.time_end)/1000;
    const key = `${word.word_begin}:${word.word_end}:${text}`;
    const prior = groupedWords.at(-1);
    if (prior?.key === key) prior.end = end;
    else groupedWords.push({key,text,start,end});
  }
  const words = groupedWords.filter(word=>normalize(word.text));
  const validWords = words.length && words.map(word=>normalize(word.text)).join('') === partText && words.every((word,i)=>Number.isFinite(word.start) && Number.isFinite(word.end) && word.start >= part.start-.05 && word.end <= part.end+.05 && word.end > word.start && (!i || word.start >= words[i-1].start));
  if (validWords) {
    for (const word of words) {const length = normalize(word.text).length; atoms.push({...word,from:offset,to:offset+length,granularity:'word'}); offset += length;}
  } else {atoms.push({text:part.text,start:part.start,end:part.end,from:offset,to:offset+partText.length,granularity:'sentence'}); offset += partText.length;}
  part.from = startOffset; part.to = offset;
}

function sourcePhrases(value) {
  const phrases = value.match(/[^，。！？：；]+[，。！？：；]?|[，。！？：；]/gu) ?? [];
  // Keep pauses at punctuation. Very long measured units stay intact and can
  // be wrapped into simultaneous rows by the renderer without guessing times.
  const result = []; let pending = '';
  for (const phrase of phrases) {
    if (pending && [...pending+phrase].length > 18) {result.push(pending); pending = '';}
    pending += phrase;
    if ([...pending].length >= 8 || /[。！？]$/u.test(pending)) {result.push(pending);pending = '';}
  }
  if (pending) result.push(pending);
  return result;
}
let segmentFrom = 0;
const lines = [], beats = [];
for (const segment of SUSHI_STORY_SEGMENTS) {
  const length = normalize(segment.text).length, segmentTo = segmentFrom+length;
  const inSegment = atoms.filter(atom=>atom.to > segmentFrom && atom.from < segmentTo);
  if (!inSegment.length) throw new Error('Unaligned story beat: '+segment.id);
  const beat = {id:segment.id,beat:segment.beat,label:segment.label,start:inSegment[0].start,end:inSegment.at(-1).end};
  beats.push(beat);
  let sentenceFrom = segmentFrom;
  const sentences = segment.text.match(/[^。！？]+[。！？]?/gu) ?? [];
  for (const [sentenceIndex,text] of sentences.entries()) {
    const sentenceTo = sentenceFrom+normalize(text).length;
    const inSentence = inSegment.filter(atom=>atom.to > sentenceFrom && atom.from < sentenceTo);
    const start = inSentence[0].start, end = inSentence.at(-1).end;
    let phraseFrom = sentenceFrom;
    const captionChunks = sourcePhrases(text).map(text=>{
      const phraseTo = phraseFrom+normalize(text).length;
      const measured = inSentence.filter(atom=>atom.to > phraseFrom && atom.from < phraseTo);
      if (!measured.length) throw new Error('Unaligned caption in '+segment.id);
      phraseFrom = phraseTo;
      return {text,start:measured[0].start,end:measured.at(-1).end};
    });
    // Sentence-only bounds are retained exactly where no word times exist.
    const line = {id:`${clipId}-${segment.id}-${sentenceIndex+1}`,clipId,index:lines.length,beat:segment.beat,label:segment.label,text,start,end,resumeAt:Math.max(0,start-.02),pauseAfter:0,
      returnLocal:segment.beat === 'return-local',captionChunks,
      words:inSentence.filter(atom=>atom.granularity === 'word').map(({text,start,end})=>({text,start,end}))};
    if (captionChunks.map(chunk=>chunk.text).join('') !== line.text || captionChunks.some((chunk,i)=>chunk.start < start-.025 || chunk.end > end+.025 || i && chunk.start < captionChunks[i-1].start)) throw new Error('Invalid caption coverage');
    lines.push(line); sentenceFrom = sentenceTo;
  }
  segmentFrom = segmentTo;
}
for (const [index,line] of lines.entries()) line.pauseAfter = Math.max(0,(lines[index+1]?.start ?? audioInfo.durationSeconds)-line.end);
for (const [index,beat] of beats.entries()) beat.pauseAfter = Math.max(0,(beats[index+1]?.start ?? audioInfo.durationSeconds)-beat.end);
if (segmentFrom !== normalizedText.length || lines.some((line,i)=>i && line.start < lines[i-1].start)) throw new Error('Invalid beat coverage');
const timing = {clipId,assetId,fingerprint,...audioInfo,timingSource:'MiniMax subtitle_file from the same continuous recording; actual provider word/sentence timestamps (milliseconds converted to seconds). No text-length time interpolation.',
  continuous:true,subtitleGranularity:atoms.every(atom=>atom.granularity === 'word') ? 'word' : 'mixed',gapSeconds:0,beats,lines};
if (verify) {
  const generated = (await import(timingUrl.href+'?v='+Date.now())).SUSHI_STORY_TIMING;
  if (JSON.stringify(generated) !== JSON.stringify(timing)) throw new Error('Generated timeline stale');
  if (Buffer.from(JSON.parse(await readFile(base64Url,'utf8')),'base64').compare(audio)) throw new Error('Base64 recording differs from MP3');
  console.log(assetId,Math.round(timing.durationSeconds*1000),'ms verified',beats.length,'beats',lines.length,'sentences',lines.reduce((n,line)=>n+line.captionChunks.length,0),'measured caption chunks');
} else {
  await writeFile(timingUrl,'// Generated from one complete recording and its actual MiniMax subtitles.\nexport const SUSHI_STORY_TIMING = '+JSON.stringify(timing,null,2)+';\n');
  // Signed download links are only needed while recovering a partial success.
  delete metadata.subtitleDownloadUrl;
  metadata = {...metadata,...audioInfo,subtitleGranularity:timing.subtitleGranularity,subtitleSha256:sha(JSON.stringify(raw)),timingGeneratedAt:new Date().toISOString()};
  await writeFile(metaUrl,JSON.stringify(metadata,null,2)+'\n');
  console.log(assetId,Math.round(timing.durationSeconds*1000),'ms ready',beats.length,'beats',lines.length,'sentences',lines.reduce((n,line)=>n+line.captionChunks.length,0),'measured caption chunks',timing.subtitleGranularity);
}
