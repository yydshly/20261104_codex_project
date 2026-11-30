import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MOON_STORY_CLIPS, moonStoryLines } from '../data/moon-story-lines.js';

const args = process.argv.slice(2), verify = args.includes('--verify');
const requested = args.filter(value => value !== '--verify');
const clips = requested.length ? MOON_STORY_CLIPS.filter(clip => requested.includes(clip.id)) : MOON_STORY_CLIPS;
if (!clips.length || requested.some(id => !clips.some(clip => clip.id === id))) throw new Error('Unknown moon story clip');
const output = new URL('../assets/tour/', import.meta.url);
const manifestUrl = new URL('moon-feelings-voice-manifest.json', output);
const timingUrl = new URL('../data/moon-story-timing.generated.js', import.meta.url);
const manifest = JSON.parse(await readFile(manifestUrl, 'utf8'));
const voice = {model: manifest.model, voice_setting: manifest.voice_setting, audio_setting: manifest.audio_setting};
const sampleRate = 32000, gapSamples = Math.round(sampleRate * .12);
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg', ffprobe = process.env.FFPROBE_PATH || 'ffprobe';
let timings = {};
try { timings = (await import(timingUrl.href + '?t=' + Date.now())).MOON_STORY_TIMING; } catch {}
const fingerprint = (text, pronunciation) => createHash('sha256').update(JSON.stringify({narration: text, ...voice,
  ...(pronunciation ? {pronunciation} : {})})).digest('hex');

function command(binary, arguments_, input) {
  const result = spawnSync(binary, arguments_, {input, maxBuffer: 48 * 1024 * 1024, windowsHide: true});
  if (result.error || result.status !== 0) throw new Error(binary + ' failed: ' + (result.error?.message ?? result.stderr?.toString().slice(-300)));
  return result.stdout;
}
function inspectMp3(bytes) {
  let offset = 0, frames = 0, samples = 0, rate = 0;
  if (bytes.subarray(0, 3).toString() === 'ID3') {
    const size = ((bytes[6] & 127) << 21) | ((bytes[7] & 127) << 14) | ((bytes[8] & 127) << 7) | (bytes[9] & 127);
    offset = 10 + size + ((bytes[5] & 16) ? 10 : 0);
  }
  while (offset + 4 <= bytes.length) {
    const second = bytes[offset + 1], third = bytes[offset + 2];
    if (bytes[offset] !== 255 || (second & 224) !== 224) { ++offset; continue; }
    const version = second >> 3 & 3, layer = second >> 1 & 3, bitrateIndex = third >> 4 & 15, rateIndex = third >> 2 & 3;
    if (version === 1 || layer !== 1 || !bitrateIndex || bitrateIndex === 15 || rateIndex === 3) { ++offset; continue; }
    const mpeg1 = version === 3;
    const rates = mpeg1 ? [44100,48000,32000] : version === 2 ? [22050,24000,16000] : [11025,12000,8000];
    const bitrates = mpeg1 ? [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320] : [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
    const currentRate = rates[rateIndex], length = Math.floor((mpeg1 ? 144 : 72) * bitrates[bitrateIndex] * 1000 / currentRate) + (third >> 1 & 1);
    if (offset + length > bytes.length) break;
    if (rate && rate !== currentRate) throw new Error('Inconsistent MP3 sample rate');
    rate = currentRate; samples += mpeg1 ? 1152 : 576; ++frames; offset += length;
  }
  if (rate !== sampleRate || frames < 12 || samples / rate < .7 || samples / rate > 180) throw new Error('MP3 frame validation failed');
  return {bytes: bytes.length, durationMs: Math.round(samples / rate * 1000), sampleRate: rate, frames};
}

let endpoint, config, manifestWrite = Promise.resolve(), lastRequestAt = 0;
if (!verify) {
  const envPath = process.env.MINIMAX_ENV_FILE;
  const shared = envPath ? parseEnv(await readFile(envPath, 'utf8')) : {};
  config = {...shared, ...process.env};
  if (!config.MINIMAX_API_KEY?.trim()) throw new Error('MiniMax API key unavailable');
  endpoint = new URL(config.MINIMAX_BASE_URL || config.MINIMAX_API_BASE || 'https://api.minimax.cn/v1');
  if (endpoint.protocol !== 'https:' || !['api.minimax.cn','api.minimaxi.chat','api.minimax.io'].includes(endpoint.hostname) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
    throw new Error('Expected an official MiniMax HTTPS endpoint');
  endpoint.pathname = (endpoint.pathname.replace(/\/$/, '').replace(/\/t2a_v2$/, '') || '/v1') + '/t2a_v2';
  await mkdir(output, {recursive:true});
}
async function saveManifest() {
  manifestWrite = manifestWrite.then(() => writeFile(manifestUrl, JSON.stringify(manifest, null, 2) + '\n'));
  await manifestWrite;
}
async function ensureLine(line) {
  const url = new URL(line.id + '.json', output), hash = fingerprint(line.text, line.pronunciation);
  try {
    const bytes = Buffer.from(JSON.parse(await readFile(url, 'utf8')), 'base64');
    const info = inspectMp3(bytes);
    if (manifest.clips[line.id]?.fingerprint === hash) return {bytes, info};
  } catch {}
  if (verify) throw new Error('Missing or stale sentence: ' + line.id);
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      // Pace requests below the provider's per-minute speech limit. Cache
      // checks above never wait or consume another synthesis request.
      const delay = Math.max(0, 3500 - (Date.now() - lastRequestAt));
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      lastRequestAt = Date.now();
      const response = await fetch(endpoint, {method:'POST', redirect:'error', signal:AbortSignal.timeout(65000),
        headers:{Authorization:'Bearer ' + config.MINIMAX_API_KEY.trim(), 'Content-Type':'application/json'},
        body:JSON.stringify({...voice, text:line.text, stream:false, language_boost:'Chinese', output_format:'hex',
          pronunciation_dict:line.pronunciation ? {tone:line.pronunciation} : undefined})});
      if (!response.ok) throw new Error('Voice HTTP ' + response.status);
      const payload = await response.json(), hex = payload?.data?.audio;
      if (payload?.base_resp?.status_code !== 0 || payload?.data?.status !== 2 || typeof hex !== 'string' || hex.length < 2000 || hex.length % 2 || !/^[\da-f]+$/i.test(hex)) {
        const error = new Error('Voice rejected (' + Number(payload?.base_resp?.status_code) + ')');
        error.rateLimited = Number(payload?.base_resp?.status_code) === 1002;
        throw error;
      }
      const bytes = Buffer.from(hex, 'hex'), info = inspectMp3(bytes);
      await writeFile(url, JSON.stringify(bytes.toString('base64')));
      manifest.clips[line.id] = {fingerprint:hash, ...info, generatedAt:new Date().toISOString()};
      await saveManifest(); console.log(line.id, info.durationMs, 'ms generated');
      return {bytes, info};
    } catch (error) {
      console.log(line.id, 'attempt', attempt, 'failed:', error.name === 'TimeoutError' ? 'timeout' : error.message);
      if (attempt === 2) throw new Error(line.id + ' synthesis failed');
      await new Promise(resolve => setTimeout(resolve, error.rateLimited ? 45000 : 1500));
    }
  }
}
async function assemble(clip) {
  const sourceLines = moonStoryLines(clip);
  const received = new Map(); let cursor = 0;
  async function worker() { while (cursor < sourceLines.length) { const line = sourceLines[cursor++]; received.set(line.id, await ensureLine(line)); } }
  await Promise.all(Array.from({length:1}, worker));
  const chunks = [], lines = []; let totalSamples = 0;
  for (const [index, source] of sourceLines.entries()) {
    const pcm = command(ffmpeg, ['-v','error','-i','pipe:0','-f','s16le','-ac','1','-ar',String(sampleRate),'pipe:1'], received.get(source.id).bytes);
    if (!pcm.length || pcm.length % 2) throw new Error('Invalid sentence PCM: ' + source.id);
    const count = pcm.length / 2;
    lines.push({...source, start:totalSamples/sampleRate, end:(totalSamples+count)/sampleRate,
      resumeAt:Math.max(0,totalSamples/sampleRate-.02), sampleCount:count});
    chunks.push(pcm); totalSamples += count;
    if (index < sourceLines.length - 1) { chunks.push(Buffer.alloc(gapSamples*2)); totalSamples += gapSamples; }
  }
  const hash = fingerprint(clip.narration, clip.pronunciation);
  if (verify) {
    const master = Buffer.from(JSON.parse(await readFile(new URL(clip.id+'.json',output),'utf8')), 'base64');
    const info = inspectMp3(master), timing = timings[clip.id];
    if (manifest.clips[clip.id]?.fingerprint !== hash || timing?.fingerprint !== hash || !timing?.lines || timing.lines.length !== lines.length ||
      Math.abs(info.durationMs / 1000 - totalSamples / sampleRate) > .1 ||
      timing.lines.some((line,index) => line.text !== lines[index]?.text || Math.abs(line.start-lines[index].start) > 1e-8 ||
        Math.abs(line.end-lines[index].end) > 1e-8 || Math.abs(line.resumeAt-lines[index].resumeAt) > 1e-8))
      throw new Error('Stale master or timing: '+clip.id);
    console.log(clip.id, info.durationMs, 'ms verified'); return;
  }
  const mp3 = command(ffmpeg, ['-v','error','-f','s16le','-ar',String(sampleRate),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','128k','-write_xing','0','-f','mp3','pipe:1'], Buffer.concat(chunks));
  const info = inspectMp3(mp3), pcmDuration = totalSamples / sampleRate;
  if (Math.abs(info.durationMs / 1000 - pcmDuration) > .1) throw new Error('Master PCM duration mismatch');
  const mp3Url = new URL(clip.id+'.mp3',output); await writeFile(mp3Url,mp3);
  const stream = JSON.parse(command(ffprobe,['-v','error','-show_entries','stream=codec_name,sample_rate,channels','-of','json',fileURLToPath(mp3Url)]).toString()).streams?.[0];
  if (stream?.codec_name !== 'mp3' || +stream.sample_rate !== sampleRate || stream.channels !== 1) throw new Error('Master codec mismatch');
  await writeFile(new URL(clip.id+'.json',output),JSON.stringify(mp3.toString('base64')));
  manifest.clips[clip.id] = {fingerprint:hash,...info,generatedAt:new Date().toISOString(),assembly:'moon-story-sentence-pcm-v1',sentenceIds:lines.map(line=>line.id)};
  await saveManifest();
  timings[clip.id] = {clipId:clip.id,fingerprint:hash,durationSeconds:info.durationMs/1000,pcmDurationSeconds:pcmDuration,sampleRate,gapSeconds:.12,
    timingSource:'Decoded sentence PCM sample counts + 120ms gaps; 20ms pre-roll. Not ASR.',lines};
  await writeFile(timingUrl,'// Generated from actual sentence audio by scripts/generate-moon-story-audio.mjs.\nexport const MOON_STORY_TIMING = '+JSON.stringify(timings,null,2)+';\n');
  console.log(clip.id,info.durationMs,'ms assembled',lines.length,'sentences');
}
for (const clip of clips) await assemble(clip);
console.log(JSON.stringify({clips:clips.length,verified:verify,measuredClipIds:clips.map(clip=>clip.id)}));
