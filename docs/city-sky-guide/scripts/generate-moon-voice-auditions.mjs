// Small listening samples; never replaces the app's published narration.
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const output = new URL('../design-reviews/moon-voice-auditions-20261128/', import.meta.url);
const text = '一零七六年中秋，苏轼在密州写下水调歌头，也惦记着弟弟。<#0.55#>但愿人长久，千里共婵娟。<#0.7#>隔着距离，仍愿他平安。读到这里，挂念似乎也松了一点。<#0.8#>今晚，你想对谁轻轻问一句，最近，还好吗？';
const variants = [
  {id:'a-warm-male', label:'A · 温润男声', voice_id:'Chinese (Mandarin)_Gentleman'},
  {id:'b-story-female', label:'B · 故事女声', voice_id:'audiobook_female_1'},
];
const evidence = '1076年中秋、密州与怀念弟弟依据《水调歌头》及词序“兼怀子由”；“挂念似乎也松了一点”和生活提问是原创解读，不是苏轼的心理记录。';
const direction = '亲近、克制地讲往事；原词像送给远方人的祝愿，避免朗诵腔；由挂念慢慢舒展，最后像关心熟人。表演方向供听审参考，不作为文本传给TTS。';
const args = process.argv.slice(2);
if (!args.includes('--generate') || args.some(arg => arg !== '--generate')) throw new Error('Use --generate for these two short auditions');
const shared = process.env.MINIMAX_ENV_FILE ? parseEnv(await readFile(process.env.MINIMAX_ENV_FILE, 'utf8')) : {};
const config = {...shared, ...process.env};
if (!config.MINIMAX_API_KEY?.trim()) throw new Error('MiniMax API key unavailable');
const endpoint = new URL(config.MINIMAX_BASE_URL || config.MINIMAX_API_BASE || 'https://api.minimax.cn/v1');
if (endpoint.protocol !== 'https:' || !['api.minimax.cn','api.minimaxi.chat','api.minimax.io'].includes(endpoint.hostname) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new Error('Expected official MiniMax HTTPS endpoint');
endpoint.pathname = (endpoint.pathname.replace(/\/$/, '').replace(/\/t2a_v2$/, '') || '/v1') + '/t2a_v2';
await mkdir(output, {recursive:true});
for (const variant of variants) {
  const request = {model:'speech-2.8-hd', text, stream:false, language_boost:'Chinese', output_format:'hex',
    voice_setting:{voice_id:variant.voice_id, speed:1, vol:1, pitch:0},
    audio_setting:{format:'mp3', sample_rate:32000, bitrate:128000, channel:1}, subtitle_enable:true, subtitle_type:'sentence'};
  const fingerprint = createHash('sha256').update(JSON.stringify(request)).digest('hex');
  const metaUrl = new URL(variant.id+'.json', output), audioUrl = new URL(variant.id+'.mp3',output);
  let cached;
  try {cached = JSON.parse(await readFile(metaUrl,'utf8')); if (cached.fingerprint === fingerprint && (await readFile(audioUrl)).length > 1000) {console.log(variant.id, 'reused', cached.durationMs, 'ms'); continue;}} catch {}
  const response = await fetch(endpoint, {method:'POST', redirect:'error', signal:AbortSignal.timeout(65000),
    headers:{Authorization:'Bearer '+config.MINIMAX_API_KEY.trim(),'Content-Type':'application/json'},body:JSON.stringify(request)});
  if (!response.ok) throw new Error('Voice HTTP '+response.status);
  const payload = await response.json(), hex = payload?.data?.audio;
  if (payload?.base_resp?.status_code !== 0 || payload?.data?.status !== 2 || typeof hex !== 'string' || hex.length < 2000 || hex.length % 2 || !/^[\da-f]+$/i.test(hex)) throw new Error('Voice rejected ('+Number(payload?.base_resp?.status_code)+')');
  const audio = Buffer.from(hex,'hex');
  await writeFile(audioUrl,audio);
  const probe = spawnSync(process.env.FFPROBE_PATH || 'ffprobe',['-v','error','-show_entries','format=duration:stream=codec_name,sample_rate,channels','-of','json',fileURLToPath(audioUrl)],{windowsHide:true,encoding:'utf8'});
  if (probe.error || probe.status !== 0) throw new Error('Sample codec inspection failed');
  const info = JSON.parse(probe.stdout), durationMs = Math.round(Number(info.format?.duration)*1000), stream = info.streams?.[0];
  if (stream?.codec_name !== 'mp3' || +stream.sample_rate !== 32000 || stream.channels !== 1 || !Number.isFinite(durationMs) || durationMs < 10000 || durationMs > 60000) throw new Error('Sample audio validation failed');
  const metadata = {id:variant.id,label:variant.label,fingerprint,request,evidence,direction,generatedAt:new Date().toISOString(),durationMs,usageCharacters:payload.extra_info?.usage_characters ?? null,
    generation:'One coherent paragraph, automatic emotion (emotion parameter omitted), no sentence splicing. Listening sample only; production unchanged.'};
  await writeFile(metaUrl,JSON.stringify(metadata,null,2)+'\n');
  console.log(variant.id, durationMs, 'ms generated', metadata.usageCharacters, 'usage characters');
}
