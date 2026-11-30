import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { LIBAI_SENTENCES, LIBAI_NARRATION } from "../data/libai-lines.js";

// Assemble already synthesized sentences only. This script performs no provider
// requests. Timings come from decoded PCM sample counts, never claimed as ASR.
const output = new URL("../assets/tour/", import.meta.url);
const manifestUrl = new URL("moon-feelings-voice-manifest.json", output);
const manifest = JSON.parse(await readFile(manifestUrl, "utf8"));
const voice = {model: manifest.model, voice_setting: manifest.voice_setting, audio_setting: manifest.audio_setting};
const sampleRate = 32000, bytesPerSample = 2, gapSamples = Math.round(sampleRate * .12);
const id = "moon-feelings-libai";
const fingerprint = createHash("sha256").update(JSON.stringify({narration: LIBAI_NARRATION, ...voice})).digest("hex");
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH || "ffprobe";

function command(binary, args, input) {
  const result = spawnSync(binary, args, {input, maxBuffer: 32 * 1024 * 1024, windowsHide: true});
  if (result.error || result.status !== 0) throw new Error(`${binary} failed: ${result.error?.message ?? result.stderr?.toString().slice(-500)}`);
  return result.stdout;
}
function inspectMp3(bytes) {
  let offset = 0, frames = 0, samples = 0, rate = 0;
  if (bytes.subarray(0, 3).toString() === "ID3") {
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
    if (rate && rate !== currentRate) throw new Error("Inconsistent MP3 sample rate");
    rate = currentRate; samples += mpeg1 ? 1152 : 576; ++frames; offset += length;
  }
  if (rate !== sampleRate || frames < 30) throw new Error("Invalid assembled MP3 frames");
  return {bytes: bytes.length, durationMs: Math.round(samples / rate * 1000), sampleRate: rate, frames};
}

const chunks = [], lines = [];
let totalSamples = 0;
for (const [index, line] of LIBAI_SENTENCES.entries()) {
  const sourceFingerprint = createHash("sha256").update(JSON.stringify({narration: line.text, ...voice})).digest("hex");
  if (manifest.clips?.[line.id]?.fingerprint !== sourceFingerprint) throw new Error(`Sentence audio is missing or stale: ${line.id}`);
  const encoded = JSON.parse(await readFile(new URL(line.id + ".json", output), "utf8"));
  const mp3 = Buffer.from(encoded, "base64");
  const pcm = command(ffmpeg, ["-v","error","-i","pipe:0","-f","s16le","-ac","1","-ar",String(sampleRate),"pipe:1"], mp3);
  if (!pcm.length || pcm.length % bytesPerSample) throw new Error(`Invalid decoded PCM: ${line.id}`);
  const count = pcm.length / bytesPerSample;
  lines.push({...line, start: totalSamples / sampleRate, end: (totalSamples + count) / sampleRate,
    resumeAt: Math.max(0, totalSamples / sampleRate - .02), sampleCount: count});
  chunks.push(pcm); totalSamples += count;
  if (index < LIBAI_SENTENCES.length - 1) {chunks.push(Buffer.alloc(gapSamples * bytesPerSample)); totalSamples += gapSamples;}
}
const pcm = Buffer.concat(chunks);
const mp3 = command(ffmpeg, ["-v","error","-f","s16le","-ar",String(sampleRate),"-ac","1","-i","pipe:0",
  "-c:a","libmp3lame","-b:a","128k","-write_xing","0","-f","mp3","pipe:1"], pcm);
const info = inspectMp3(mp3);
// A local master also makes listening/QC possible without decoding the site's
// base64 delivery artifact. File probing avoids an early-closing stdin pipe.
const masterMp3Url = new URL(id + ".mp3", output);
await writeFile(masterMp3Url, mp3);
const stream = JSON.parse(command(ffprobe, ["-v","error","-show_entries","stream=codec_name,sample_rate,channels","-of","json",fileURLToPath(masterMp3Url)]).toString()).streams?.[0];
if (stream?.codec_name !== "mp3" || +stream.sample_rate !== sampleRate || stream.channels !== 1) throw new Error("Assembled codec verification failed");
const pcmDuration = totalSamples / sampleRate;
if (Math.abs(info.durationMs / 1000 - pcmDuration) > .1) throw new Error("Assembled MP3 differs from PCM duration");

const timing = {
  clipId: id, fingerprint, durationSeconds: info.durationMs / 1000,
  pcmDurationSeconds: pcmDuration, sampleRate, gapSeconds: gapSamples / sampleRate,
  timingSource: "Decoded sentence PCM sample counts + 120ms gaps; resumeAt includes a 20ms pre-roll. Not ASR timestamps.",
  lines,
};
await writeFile(new URL(id + ".json", output), JSON.stringify(mp3.toString("base64")));
manifest.clips[id] = {fingerprint, ...info, generatedAt: new Date().toISOString(), assembly: "sentence-pcm-v1", sentenceIds: lines.map((line) => line.id)};
await writeFile(manifestUrl, JSON.stringify(manifest, null, 2) + "\n");
await writeFile(new URL("../data/libai-timing.generated.js", import.meta.url),
  "// Generated by scripts/generate-libai-experience.mjs from decoded audio samples.\n" +
  "export const LIBAI_TIMING = " + JSON.stringify(timing, null, 2) + ";\n");
console.log(JSON.stringify({id, ...info, pcmDurationSeconds: pcmDuration, lines: lines.map(({id,beat,start,end,resumeAt}) => ({id,beat,start,end,resumeAt}))}, null, 2));
